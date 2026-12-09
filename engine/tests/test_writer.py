"""The server writer: the frozen rule read live, pairs, freezing at the lock, results, and a
replay of week 11 against the contract fixture's real parts."""

from __future__ import annotations

import json
from datetime import UTC, datetime, timedelta
from zoneinfo import ZoneInfo

import httpx
import polars as pl
import pytest

from filmroom import payload
from filmroom.backtest import endpoint
from filmroom.config import REPO_ROOT, data_dir
from filmroom.writer import calls, forecast, lines, rule
from filmroom.writer.calls import Side
from filmroom.writer.rule import Reading
from filmroom.writer.supabase import Supabase, SupabaseError

T0 = datetime(2026, 11, 29, 18, tzinfo=UTC)  # a Sunday noon CT kickoff
FIXTURE = REPO_ROOT / "contract" / "fixtures" / "week11-sat.json"


def player(pid: str, pos: str, proj: float, *, status: str = "active", team: str = "PHI",
           game: str | None = "g1", slot: str = "BE") -> dict:  # fmt: skip
    return {"id": pid, "name": f"Player {pid}", "short_name": f"P{pid}", "position": pos,
            "nfl_team": team, "status": status, "game": game, "fantasy_slot": slot,
            "projection": {"espn": proj, "sleeper": None}, "score": None}  # fmt: skip


def game(gid: str = "g1", kickoff: datetime = T0, roof: str = "outdoors") -> dict:
    return {"id": gid, "home": "PHI", "away": "DAL", "kickoff": calls.z(kickoff), "roof": roof,
            "line_history": []}  # fmt: skip


# ---------- the rule ----------


def test_frozen_rule_is_the_committed_file() -> None:
    p = rule.frozen()
    assert p["name"] == "candidate-fp-open" and p["hash"].startswith("33cead8c")


def test_nudge_matches_the_backtest_rule() -> None:
    """calls.score and endpoint.score_pairs give the same number on the same readings."""
    lock = T0 - timedelta(hours=1)
    later = lock + timedelta(days=1)
    cases = {  # input -> (value, at) for a QB, some known, some not, one via the open
        "implied": (26.5, later), "implied_open": (24.0, lock - timedelta(days=3)),
        "spread": (3.5, later), "spread_open": (2.5, lock - timedelta(days=3)),
        "fc_wind": (14.0, lock - timedelta(hours=17)), "rz_pg": (1.4, lock),
        "q_tag": (1.0, lock - timedelta(hours=23)), "fp_gap": (1.7, lock + timedelta(hours=2)),
    }  # fmt: skip
    side = Side("1", player("1", "QB", 18.0), game(),
                {k: Reading(v, at) for k, (v, at) in cases.items()})  # fmt: skip
    mine, nudges = calls.score(side, lock)
    assert nudges["implied"][1] == "fallback" and nudges["fp_gap"][1] == "none"

    row = {"position": "QB", "pair_lock": lock, "a_projected": 18.0, "b_projected": 18.0}
    for k, (v, at) in cases.items():
        row[f"a_{k}"], row[f"a_{k}_at"] = v, at
        row[f"b_{k}"], row[f"b_{k}_at"] = None, None
    for k in ("opp_implied", "opp_implied_open"):  # D/ST's inputs: unused for a QB
        for x in ("a_", "b_"):
            row[f"{x}{k}"], row[f"{x}{k}_at"] = 20.0, lock
    df = pl.DataFrame([row])
    prereg = rule.frozen()
    theirs = endpoint.score_pairs(df, endpoint.weights_from(prereg), fallback=prereg["fallback"])
    assert mine == pytest.approx(theirs["a_score"][0], abs=1e-9)
    assert theirs["b_score"][0] == pytest.approx(18.0)  # nothing known: ESPN's number


def test_open_reads_as_the_close_it_predicts() -> None:
    assert rule.expected_close_implied(20.0) == pytest.approx(0.2788 + 0.98063 * 20, abs=1e-3)


# ---------- lines ----------


def test_line_readings_own_lock_and_open() -> None:
    hist = [
        {"at": "2026-11-24T15:00:00Z", "spread_home": -3.0, "total": 44.0, "implied_home": 23.5,
         "implied_away": 20.5, "books": 6},
        {"at": "2026-11-28T15:00:00Z", "spread_home": -4.5, "total": 45.0, "implied_home": 24.75,
         "implied_away": 20.25, "books": 6},
    ]  # fmt: skip
    g = {**game(), "line_history": hist}
    lock = T0 - timedelta(hours=1)
    r = lines.readings(g, "PHI", lock, now=datetime(2026, 11, 26, tzinfo=UTC))
    assert r["implied"] == Reading(23.5, lock) and r["spread"].value == 3.0  # favored: +
    assert r["opp_implied"].value == 20.5
    assert r["implied_open"].at == datetime(2026, 11, 24, 15, tzinfo=UTC)
    later = lines.readings(g, "DAL", lock, now=T0)
    assert later["implied"].value == 20.25 and later["spread"].value == -4.5
    # Nov 30: accounts other than Luis's get no opening line (AusSportsBetting's map)
    theirs = lines.readings(g, "PHI", lock, now=datetime(2026, 11, 26, tzinfo=UTC), opening=False)
    assert theirs["implied"] == r["implied"]
    assert not {"implied_open", "spread_open", "opp_implied_open"} & theirs.keys()


def test_opening_line_only_for_the_demo_account() -> None:
    signin = (REPO_ROOT / "ops" / "sim" / "signin").read_text()
    demo = next(ln.split("=", 1)[1] for ln in signin.splitlines() if ln.startswith("DEMO_USER="))
    assert {demo} == rule.OPENING_LINE_USERS and rule.opening_line_for(demo)
    assert not rule.opening_line_for("00000000-0000-0000-0000-000000000000")


def test_no_opening_line_says_his_line_counts_later() -> None:
    """Without the opening line, a QB whose game locks after the pair's lock counts no line
    yet, and the call says so instead of showing a number."""
    late = game("g2", T0 + timedelta(hours=3))
    a = Side("1", player("1", "QB", 18.0, slot="QB"), game(),
             {"implied": Reading(24.0, T0 - timedelta(hours=1))})  # fmt: skip
    b = Side("2", player("2", "QB", 17.5, game="g2"), late, {})
    c = calls.start_sit(12, "QB", a, b)
    reason = next(s["reason"] for s in c["signals"] if "expected to score" in s["reason"])
    assert "P2: no line counted yet (his game locks later)" in reason


def test_week_starts_tuesday_midnight_central() -> None:
    ct = ZoneInfo("America/Chicago")
    wed_game = datetime(2026, 11, 26, 1, tzinfo=UTC)  # Wed 7p CT
    assert lines.week_start(wed_game, ct) == datetime(2026, 11, 24, tzinfo=ct)
    thu_game = datetime(2026, 11, 20, 1, 15, tzinfo=UTC)
    assert lines.week_start(thu_game, ct) == datetime(2026, 11, 17, tzinfo=ct)


# ---------- calls ----------


def test_pairs_same_position_close_and_benched() -> None:
    ps = {
        "1": player("1", "WR", 12.0, slot="WR"), "2": player("2", "WR", 10.5),
        "3": player("3", "WR", 8.9), "4": player("4", "RB", 11.0),
        "5": player("5", "WR", 11.0, slot="IR"), "6": player("6", "WR", 4.0),
        "7": player("7", "WR", 11.0, game=None),
    }  # fmt: skip
    lineup = [{"slot": p["fantasy_slot"], "player": k} for k, p in ps.items()]
    assert calls.close_pairs(lineup, ps) == [("1", "2")]


def test_cross_position_pairs_only_where_the_flex_allows() -> None:
    ps = {
        "1": player("1", "RB", 12.0, slot="RB"), "2": player("2", "RB", 6.0, slot="RB"),
        "3": player("3", "WR", 12.0, slot="WR"), "4": player("4", "WR", 11.0, slot="FLEX"),
        "5": player("5", "TE", 10.0, slot="TE"), "9": player("9", "QB", 11.0, slot="QB"),
        "6": player("6", "RB", 11.5), "7": player("7", "TE", 10.5), "8": player("8", "QB", 11.2),
    }  # fmt: skip
    lineup = [{"slot": p["fantasy_slot"], "player": k} for k, p in ps.items()]
    got = set(calls.close_pairs(lineup, ps))
    same = {("1", "6"), ("5", "7"), ("9", "8")}
    # The FLEX WR against bench RB and TE; the WR-slot WR too, since the FLEX WR can slide
    # into his slot. Not the RB- or TE-slot starters (no RB or TE in the FLEX), and no QB.
    cross = {("4", "6"), ("4", "7"), ("3", "6"), ("3", "7")}
    assert got == same | cross


def test_a_cross_position_call_scores_each_side_as_the_backtest_did() -> None:
    lock = T0 - timedelta(hours=1)
    q = {"q_tag": Reading(1.0, lock - timedelta(hours=23))}  # both Questionable
    a = Side("1", player("1", "WR", 12.0, slot="FLEX", status="questionable"), game(), q)
    b = Side("2", player("2", "RB", 11.4, status="questionable"), game(), q)
    c = calls.start_sit(12, "FLEX", a, b)
    # ESPN starts the WR (12.0 vs 11.4). Each with his own position's Q weight, the RB wins:
    # 11.4 - 0.52 * 0.94 = 10.91 vs 12.0 - 1.29 * 0.93 = 10.80. The RB's weight on both, or
    # the WR's, would keep the WR.
    assert (c["position"], c["pick"], c["summary"]) == ("WR", "2", "over WR Player 1")
    q_row = next(s for s in c["signals"] if s["key"] == "q_tag")
    assert q_row["evidence"].startswith("WR -1.29, RB -0.52 for a Q tag")

    row = {"pair_lock": lock, "a_position": "WR", "b_position": "RB",
           "a_projected": 12.0, "b_projected": 11.4}  # fmt: skip
    for x in ("a_", "b_"):
        row[f"{x}q_tag"], row[f"{x}q_tag_at"] = 1.0, lock - timedelta(hours=23)
        row[f"{x}fp_gap"], row[f"{x}fp_gap_at"] = None, None
    w = {pos: ws for pos, ws in endpoint.weights_from(rule.frozen()).items() if pos in ("RB", "WR")}
    theirs = endpoint.score_pairs(pl.DataFrame([row]), w)
    assert c["film_room"] == [
        pytest.approx(theirs["a_score"][0], abs=0.01),
        pytest.approx(theirs["b_score"][0], abs=0.01),
    ]


def _pair_call(now_proj: float = 12.0) -> dict:
    a = Side("1", player("1", "WR", now_proj, slot="WR"), game(), {})
    b = Side("2", player("2", "WR", 11.0), game(), {})
    return calls.start_sit(12, "WR", a, b)


def test_start_sit_picks_the_higher_number() -> None:
    c = _pair_call()
    assert c["pick"] == "1" and c["edge"] == 1.0 and c["summary"] == "over Player 2"
    assert c["lock"] == "2026-11-29T17:00:00Z" and c["state"] == "call"


def test_calls_freeze_at_the_lock() -> None:
    before = _pair_call(12.0)
    after = _pair_call(10.0)  # ESPN moved after the lock: the call must not
    lock = calls.parse_z(before["lock"])
    prior = [(lock - timedelta(minutes=10), {"calls": [before]})]
    out, late = calls.freeze([after], prior, lock + timedelta(minutes=5))
    assert out == [before] and late == []
    out, late = calls.freeze([after], [], lock + timedelta(minutes=5))
    assert out == [after] and late == [after["id"]]
    out, _ = calls.freeze([after], prior, lock - timedelta(minutes=5))  # still open
    assert out == [after]


def test_settle_grades_once_both_games_are_over() -> None:
    c = _pair_call()
    ps = {"1": player("1", "WR", 12.0), "2": player("2", "WR", 11.0)}
    ps["1"]["score"], ps["2"]["score"] = 9.5, 14.0
    gs = {"g1": game()}
    live = calls.settle([c], ps, gs, T0 + timedelta(hours=1))[0]
    assert live["state"] == "live" and live["result"] is None
    final = calls.settle([c], ps, gs, T0 + calls.GAME_LENGTH)[0]
    assert final["state"] == "final"
    assert final["result"] == {"points": [9.5, 14.0], "right": False, "margin": 4.5}


def test_final_report_two_days_before_at_4pm_et() -> None:
    mnf = datetime(2026, 11, 24, 1, 15, tzinfo=UTC)  # Mon 8:15p ET
    assert calls.z(calls.final_report_at(mnf)) == "2026-11-21T21:00:00Z"  # the fixture's


def test_the_q_tag_is_espns_from_before_inactives() -> None:
    """ESPN clears the Q of an active player at inactives (kickoff - 90 min); the rule was
    fit on the final report's Q, so from inactives on the writer reads the last status kept
    between the report and inactives (Dec 9, Luis)."""
    report = calls.final_report_at(T0)  # Fri 4p ET
    kept = lambda at, status: (at, {"players": {"1": {"status": status}}})  # noqa: E731
    prior = [kept(report - timedelta(hours=2), "active"),  # before the report: not read
             kept(T0 - timedelta(hours=2), "questionable"),  # the last one before inactives
             kept(T0 - timedelta(minutes=80), "active")]  # fmt: skip
    after = T0 - timedelta(minutes=75)
    assert calls.q_tag_status("1", "active", T0, prior, after) == "questionable"
    assert calls.q_tag_status("1", "active", T0, prior, T0 - timedelta(hours=1, minutes=31)) == (
        "active"  # before inactives: ESPN's status now
    )
    assert calls.q_tag_status("1", "active", T0, prior[:1], after) == "active"  # none kept
    assert calls.q_tag_status("2", "active", T0, prior, after) == "active"  # not in them


def test_a_tag_cleared_at_inactives_is_said_both_ways() -> None:
    lock = T0 - timedelta(hours=1)
    q = {"q_tag": Reading(1.0, lock - timedelta(hours=23))}
    a = Side("1", player("1", "WR", 12.0, slot="WR"), game(), q)  # active now, Q on the report
    b = Side("2", player("2", "WR", 11.0, status="questionable"), game(), q)
    row = next(s for s in calls.start_sit(12, "WR", a, b)["signals"] if s["key"] == "q_tag")
    assert row["reason"] == (
        "P1 questionable on the final report, active today: the rule still takes 1.2 off, "
        "as the test did; P2 questionable: the rule takes 1.2 off."
    )


# ---------- forecast ----------


def test_game_wind_is_the_three_hour_mean() -> None:
    hours = [f"2026-11-29T{h:02d}:00" for h in range(15, 23)]
    loc = {"hourly": {"time": hours, "wind_speed_10m_previous_day1": list(range(8))}}
    assert forecast.game_wind(loc, T0 + timedelta(minutes=25)) == pytest.approx(4.0)  # 18-20Z
    assert forecast.game_wind(loc, T0 + timedelta(hours=4)) is None  # runs off the end


# ---------- Supabase ----------


def test_secret_key_goes_only_in_apikey_and_errors_hide_the_league() -> None:
    seen: list[httpx.Request] = []

    def handler(req: httpx.Request) -> httpx.Response:
        seen.append(req)
        return httpx.Response(409, text='{"message":"duplicate (external_id)=(98765)"}')

    sb = Supabase("https://example.supabase.co", "sb_secret_abc")
    sb.client = httpx.Client(base_url="https://example.supabase.co", headers=sb.client.headers,
                             transport=httpx.MockTransport(handler))  # fmt: skip
    with pytest.raises(SupabaseError) as e:
        sb.ensure_league("espn", "98765", 2026, "x")
    assert "98765" not in str(e.value) and "sb_secret" not in str(e.value)
    assert seen[0].headers["apikey"] == "sb_secret_abc" and "authorization" not in seen[0].headers


def test_demo_session_spends_the_magic_link_token_and_hides_it_on_error() -> None:
    seen: list[tuple[str, dict]] = []

    def handler(req: httpx.Request) -> httpx.Response:
        body = json.loads(req.content)
        seen.append((req.url.path, body))
        if req.url.path.endswith("/admin/generate_link"):
            return httpx.Response(200, json={"properties": {"hashed_token": "h4sh"}})
        if body["token_hash"] == "h4sh" and len(seen) == 2:
            return httpx.Response(200, json={"access_token": "a", "refresh_token": "r"})
        return httpx.Response(403, text='{"msg":"token h4sh has expired"}')

    sb = Supabase("https://example.supabase.co", "sb_secret_abc")
    sb.client = httpx.Client(base_url="https://example.supabase.co", headers=sb.client.headers,
                             transport=httpx.MockTransport(handler))  # fmt: skip
    assert sb.session_for("demo@film-room.invalid")["refresh_token"] == "r"
    assert seen[0] == ("/auth/v1/admin/generate_link",
                       {"type": "magiclink", "email": "demo@film-room.invalid"})  # fmt: skip
    assert seen[1] == ("/auth/v1/verify", {"type": "magiclink", "token_hash": "h4sh"})
    with pytest.raises(SupabaseError) as e:  # the third call finds the token spent
        sb.session_for("demo@film-room.invalid")
    assert "h4sh" not in str(e.value)


# ---------- week 11 replay ----------

RAW_LEAGUE = REPO_ROOT / "design" / "gen" / "week11" / "raw_league.json"


@pytest.mark.skipif(not RAW_LEAGUE.exists(), reason="the stored week 11 league read is local")
def test_week11_replay_matches_the_fixture() -> None:
    from filmroom import nflverse
    from filmroom.espn.defaults import stored_player_weeks
    from filmroom.store import RawStore
    from filmroom.writer import league
    from filmroom.writer.build import Inputs, build

    fx = json.loads(FIXTURE.read_text())
    lg = league.parse(json.loads(RAW_LEAGUE.read_text()), 2026, 11)
    games = nflverse.games(RawStore(data_dir() / "raw" / "nflverse"))
    now = datetime(2026, 11, 21, 10, tzinfo=UTC)
    start = lines.week_start(calls.parse_z(fx["week"]["first_kickoff"]), calls.CENTRAL)
    snaps = lines.snapshots(RawStore(data_dir() / "raw" / "odds_api"), start, now)
    pw = stored_player_weeks(RawStore(data_dir() / "raw" / "espn_defaults"), games)
    p = build(Inputs(league=lg, me="1", games=games, now=now, snaps=snaps, season_weeks=pw))

    assert payload.problems(p) == []
    for k in ("lineup", "my_season", "me"):
        assert p[k] == fx[k], k
    # logos: the fixture points at the converted PNGs; a local replay keeps ESPN's SVGs
    # logos: see below; names: the fixture's are made up since Nov 30 (no people in committed data)
    strip = lambda ts: {k: {**t, "logo": None, "name": "", "manager": ""} for k, t in ts.items()}  # noqa: E731
    assert strip(p["teams"]) == strip(fx["teams"])
    for k, t in fx["teams"].items():
        assert t["logo"] == p["teams"][k]["logo"] or "/object/public/logos/" in t["logo"]
    assert p["matchup"]["opponent_lineup"] == fx["matchup"]["opponent_lineup"]
    for k, fp in fx["players"].items():
        mine = p["players"][k]
        for f in ("name", "position", "nfl_team", "headshot", "fantasy_slot", "status", "game",
                  "score"):  # fmt: skip
            assert mine[f] == fp[f], (k, f)
        assert mine["projection"]["espn"] == fp["projection"]["espn"], k
        if "season" in fp:
            assert mine["season"] == fp["season"], k
    for gid, g in fx["games"].items():
        assert p["games"][gid]["line_history"] == g["line_history"], gid
    flex = next(c for c in p["calls"] if set(c["players"]) == {"4241478", "4426388"})
    assert flex["film_room"] == [13.36, 11.25] and flex["pick"] == "4241478"
    assert flex["edge"] == 2.11 and flex["slot"] == "FLEX"


# ---------- the weekly Q check ----------


def test_the_q_check_compares_the_tag_read_with_the_report() -> None:
    from filmroom.writer import qcheck

    wr = lambda pid, status: {**player(pid, "WR", 12.0), "status": status}  # noqa: E731

    def pay(s1: str, s2: str, calls_: list | None = None) -> dict:
        return {"players": {"1": wr("1", s1), "2": wr("2", s2), "3": wr("3", "active")},
                "games": {"g1": game()}, "calls": calls_ or []}  # fmt: skip

    call = {**_pair_call(), "players": ["2", "3"]}
    member = [(T0 - timedelta(hours=2), pay("questionable", "active")),  # before inactives
              (T0 - timedelta(minutes=75), pay("active", "active", [call]))]  # fmt: skip
    read = qcheck.tags_read([member, member[:1]])
    assert {pid: q for pid, (q, _) in read.items()} == {"1": True, "2": False, "3": False}

    report = {"1": "Questionable", "2": "Questionable", "3": None}  # "2": ESPN missed his Q
    res = qcheck.compare(read, report, [member[-1][1]])
    assert res.agree == 2 and len(res.differ) == 1 and res.differ[0].startswith("WR Player 2")
    assert res.calls == ["WR Player 2 vs WR Player 3 (lock 2026-11-29T17:00:00Z)"]
    assert qcheck.compare(read, {"1": "Questionable"}, []).unmatched == 2


# ---------- logos ----------

SVG = (
    b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">'
    b'<circle cx="5" cy="5" r="4" fill="red"/></svg>'
)


def test_logos_convert_once_and_reuse(tmp_path) -> None:
    from filmroom.store import RawStore
    from filmroom.writer.logos import Logos, name_for

    uploads: list[httpx.Request] = []

    def handler(req: httpx.Request) -> httpx.Response:
        uploads.append(req)
        return httpx.Response(200, json={"Key": "logos/x.png"})

    sb = Supabase("https://example.supabase.co", "sb_secret_abc")
    sb.client = httpx.Client(base_url="https://example.supabase.co", headers=sb.client.headers,
                             transport=httpx.MockTransport(handler))  # fmt: skip
    fetches: list[str] = []

    def fetch(u: str) -> httpx.Response:
        fetches.append(u)
        if "broken" in u:
            return httpx.Response(404, request=httpx.Request("GET", u))
        return httpx.Response(200, content=SVG, request=httpx.Request("GET", u))

    store = RawStore(tmp_path / "logos")
    teams = {
        "1": {"id": "1", "logo": "https://g.espncdn.com/a.svg"},
        "2": {"id": "2", "logo": "https://g.espncdn.com/b.svg"},  # same drawing, other address
        "3": {"id": "3", "logo": "https://g.espncdn.com/broken.svg"},
        "4": {"id": "4", "logo": None},
        "5": {"id": "5", "logo": "https://example.com/x.png"},
    }
    lg = Logos(store, sb, T0, fetch)
    lg.apply(teams)
    want = f"https://example.supabase.co/storage/v1/object/public/logos/{name_for(SVG)}"
    assert teams["1"]["logo"] == want and teams["2"]["logo"] == want
    assert teams["3"]["logo"].endswith("broken.svg") and lg.warnings  # kept, said why
    assert teams["4"]["logo"] is None and teams["5"]["logo"].endswith(".png")
    assert len(uploads) == 1  # one drawing, one upload
    up = uploads[0]
    assert up.url.path.endswith(name_for(SVG)) and up.headers["content-type"] == "image/png"
    assert up.headers["cache-control"] == "max-age=31536000" and up.content[:4] == b"\x89PNG"

    again = {"1": {"id": "1", "logo": "https://g.espncdn.com/a.svg"}}
    Logos(store, sb, T0 + timedelta(hours=3), fetch).apply(again)
    assert again["1"]["logo"] == want and fetches.count("https://g.espncdn.com/a.svg") == 1


# ---------- the League map ----------


def test_a_finished_weeks_read_is_this_leagues_own(tmp_path) -> None:
    """Found Dec 3: the ESPN store is shared by every league, and once Luis added a second
    league (Nov 29) both League maps were rebuilt from the same league's rosters. A stored
    read counts only for the league whose id ESPN echoes in it."""
    from filmroom.store import RawStore
    from filmroom.writer.run import _final

    st = RawStore(tmp_path / "espn")
    t = datetime(2026, 11, 20, tzinfo=UTC)
    meta = {"season": 2026, "week": 5}

    def put(league: int, tag: str, at: datetime) -> None:
        body = json.dumps({"id": league, "tag": tag}).encode()
        st.put(body, kind="espn_boxscore", url="u", status=200, meta=meta, fetched_at=at)

    put(111, "mine", t)
    put(111, "mine, corrected", t + timedelta(days=1))
    put(222, "theirs", t + timedelta(days=2))  # the newest read is another league's
    assert _final(st, "espn_boxscore", "111", 2026, 5, t)["tag"] == "mine, corrected"
    assert _final(st, "espn_boxscore", "222", 2026, 5, t)["tag"] == "theirs"
    assert _final(st, "espn_boxscore", "333", 2026, 5, t) is None  # never read: read it now
    assert _final(st, "espn_boxscore", "111", 2026, 5, t + timedelta(days=3)) is None


def test_trades_are_moves_without_an_add() -> None:
    from filmroom.writer import league_map as lm

    drafted = {"10": "1", "11": "2", "12": "1"}
    adds = {("12", "3", 2)}  # 12 dropped by 1, picked up by 3 in week 2: not a trade
    w1 = {"10": ("1", "Chris Godwin Jr.", "WR"), "11": ("2", "Omarion Hampton", "RB"),
          "12": ("1", "Tyler Warren", "TE")}  # fmt: skip
    w2 = {"10": ("2", "Chris Godwin Jr.", "WR"), "11": ("1", "Omarion Hampton", "RB"),
          "12": ("3", "Tyler Warren", "TE")}  # fmt: skip
    moves = lm.rebuild([(2, w2), (1, w1)], drafted, adds)
    assert {(m.pid, m.frm, m.to, m.week) for m in moves} == {
        ("10", "1", "2", 2),
        ("11", "2", "1", 2),
    }
    t = lm.trades(moves, 2026)
    assert t == [{"season": 2026, "week": 2, "teams": ["1", "2"],
                  "sent": [["C. Godwin Jr."], ["O. Hampton"]]}]  # fmt: skip


def test_head_to_head_from_my_side() -> None:
    from filmroom.writer import league_map as lm

    games = [{"matchupPeriodId": 3, "winner": "AWAY", "home": {"teamId": 5, "totalPoints": 108.2},
              "away": {"teamId": 1, "totalPoints": 146.7}},
             {"matchupPeriodId": 4, "winner": "UNDECIDED", "home": {"teamId": 1, "totalPoints": 0},
              "away": {"teamId": 5, "totalPoints": 0}}]  # fmt: skip
    h = lm.head_to_head([(2026, games)], "1", 14)
    assert lm.head_to_head([(2026, games)], "1", 2) == {}  # a playoff-period game
    assert h == {"5": [{"season": 2026, "week": 3, "result": "W", "mine": 146.7, "theirs": 108.2}]}


def test_thin_means_bottom_three_below_average() -> None:
    from filmroom.writer import league_map as lm

    rosters = {str(t): [(f"{t}a", "WR"), (f"{t}b", "WR"), (f"{t}c", "WR")] for t in range(1, 7)}
    proj = {(f"{t}{x}", w): float(t + (x == "a") * 2) for t in range(1, 7) for x in "abc"
            for w in (12, 13)}  # fmt: skip
    dep = lm.depth(rosters, proj, [12, 13], {"WR": 2})
    assert dep["WR"]["6"] == 6 + 2 + 6  # best two: 8 and 6
    assert lm.weak_positions(dep, "1") == [{"position": "WR", "gap": -5.0}]
    assert lm.weak_positions(dep, "6") == []  # top of the league
    assert lm.weak_positions(dep, "4") == []  # not bottom three


def test_spots_only_for_known_leagues() -> None:
    from filmroom.writer import league_map as lm

    known = lm.spots_for("92211cd1-add9-4dec-840d-c812bdd1a944", [str(t) for t in range(1, 11)])
    assert len(known) == 10 and known["5"] == [215, 400]
    assert lm.spots_for(None, ["1"]) == {} and lm.spots_for("other", ["1"]) == {}


# ---------- FantasyPros' gap, once a Sunday lock has read the pages (Nov 28) ----------


def test_the_writer_reads_the_gap_from_the_pages_and_the_locks_espn_projections(tmp_path):
    from pathlib import Path

    from filmroom import fp_sunday
    from filmroom.espn.defaults import KIND as DEFAULTS_KIND
    from filmroom.store import RawStore
    from filmroom.writer import run as run_

    page = Path(__file__).parent / "fixtures" / "fantasypros" / "ppr-wr_2022_w5_trimmed.html"
    fps, dfl = RawStore(tmp_path / "fp"), RawStore(tmp_path / "dfl")
    ids = pl.DataFrame(
        {"fantasypros_id": ["16433", "13981", "19236"], "espn_id": ["11", "12", "13"]}
    )
    # before Sunday's first lock: nothing read, so fp_gap stays unknown (adds 0)
    assert run_.fp_now(fps, dfl, ids, 2022, 5) == (None, None)
    fps.put(page.read_bytes(), kind=fp_sunday.KIND, url="u", status=200,
            meta={"season": 2022, "week": 5, "position": "WR"})  # fmt: skip

    def wr(pid, pts):
        return {"player": {"id": pid, "fullName": f"P{pid}", "defaultPositionId": 3, "stats": [
            {"seasonId": 2022, "statSplitTypeId": 1, "scoringPeriodId": 5, "statSourceId": 1,
             "appliedTotal": pts}]}}  # fmt: skip

    body = {"players": [wr(11, 15.0), wr(12, 21.0), wr(13, 18.0)]}
    dfl.put(json.dumps(body).encode(), kind=DEFAULTS_KIND, url="u", status=200,
            meta={"season": 2022, "week": 5, "purpose": "snapshot week 5"})  # fmt: skip
    got, warn = run_.fp_now(fps, dfl, ids, 2022, 5)
    # Kupp is the consensus WR1 (ESPN's top WR is 21.0, he's at 15.0): +6.0
    assert warn is None
    assert {k: v[0] for k, v in got.items()} == {"11": 6.0, "12": -3.0, "13": -3.0}
    assert {v[1] for v in got.values()} == {datetime(2022, 10, 9, 16, 59, 45, tzinfo=UTC)}


def test_one_writer_at_a_time(tmp_path, monkeypatch):
    """The worker's runs and the endpoint's first weeks take turns on data/writer.lock."""
    from filmroom.writer.run import writer_lock

    monkeypatch.setenv("FILMROOM_DATA", str(tmp_path))
    t = [0.0]

    def tick(s: float) -> None:
        t[0] += s

    with writer_lock():
        with pytest.raises(TimeoutError), writer_lock(wait=2, sleep=tick, clock=lambda: t[0]):
            pass
        assert t[0] > 2
    with writer_lock(wait=0):  # free again once the first is done
        pass


def test_one_bad_league_doesnt_stop_the_others(tmp_path, monkeypatch):
    """A league ESPN won't read, or a member whose build fails, is a NOT written line; the
    other leagues and members are still written."""
    from filmroom.espn.client import EspnError
    from filmroom.writer import run as run_
    from filmroom.writer.supabase import Member

    monkeypatch.setenv("FILMROOM_DATA", str(tmp_path))
    ms = [
        Member("aaaaaaaa-1", "u1", "1", "espn", "111", 2026),  # private now
        Member("bbbbbbbb-2", "u2", "1", "espn", "222", 2026),
        Member("bbbbbbbb-2", "u3", "2", "espn", "222", 2026),  # its build fails
        Member("cccccccc-3", "u4", "4", "espn", "333", 2026),
    ]

    class FakeSb:
        def members(self, season):
            return ms

        def espn_login(self, user_id):
            return None

    class Sh:
        week, season, warnings = 13, 2026, []

    def read(store, external_id, season, week):
        if external_id == "111":
            raise EspnError("espn_league_week 2026 {'week': 13}: HTTP 401", 401)
        return {"league": external_id}

    def write(sb, st, sh, m, body, logos, *, dry_run=False):
        if m.user_id == "u3":
            raise KeyError("slotCategoryId")
        return f"{run_._tag(m)}: written", {}

    monkeypatch.setattr(run_, "shared", lambda st, now, week: Sh())
    monkeypatch.setattr(run_, "read_league", read)
    monkeypatch.setattr(run_, "write_member", write)
    out = run_.run(FakeSb(), now=datetime(2026, 11, 29, tzinfo=UTC), dry_run=True)
    assert out[1:] == [
        "league aaaaaaaa team 1: NOT written, ESPN read failed "
        "(espn_league_week 2026 {'week': 13}: HTTP 401)",
        "league bbbbbbbb team 1: written",
        "league bbbbbbbb team 2: NOT written, KeyError",
        "league cccccccc team 4: written",
    ]
    assert not any(m.external_id in line for line in out for m in ms)
