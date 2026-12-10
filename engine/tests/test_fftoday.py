"""FFToday's weekly projections: parsing and ESPN PPR scoring, the polite crawler, name
matching, and how the gap enters the combined test (fftoday.py, endpoint.with_fft/screen).
Pages are built here in FFToday's markup with made-up numbers; no FFToday page is stored."""

from datetime import UTC, datetime, timedelta

import httpx
import polars as pl
import pytest

from filmroom import fftoday
from filmroom.backtest import endpoint
from filmroom.backtest.endpoint import Rule
from filmroom.store import RawStore

GROUPS = {
    "QB": [("Passing", ["Comp", "Att", "Yard", "TD", "INT"]), ("Rushing", ["Att", "Yard", "TD"])],
    "RB": [("Rushing", ["Att", "Yard", "TD"]), ("Receiving", ["Rec", "Yard", "TD"])],
    "WR": [("Receiving", ["Rec", "Yard", "TD"])],  # the 2018 WR page: receiving only
}
TITLE = {"QB": "Quarterback", "RB": "Running Back", "WR": "Wide Receiver"}


def page(pos, season, week, rows, *, page_no=0, more=False):
    """``rows``: (name, team, opp, stats..., listed points)."""
    head = (
        "<TD COLSPAN='4' ALIGN='center'>&nbsp;</TD>"
        + "".join(f'<TD COLSPAN="{len(c)}" ALIGN="center">{g}</TD>' for g, c in GROUPS[pos])
        + "<TD bgcolor='#666666' ALIGN='center'>Fantasy</TD>"
    )
    cols = ["Chg", "Player", "Team", "Opp"] + [c for _, cs in GROUPS[pos] for c in cs] + ["FPts"]
    sub = "".join(f"<TD ALIGN='center'><B>{c}</B> <div>Sort First: x</div></TD>" for c in cols)
    body = "".join(
        "<TR>" + "<TD></TD>" + "".join(f"<TD><A HREF='/p'>{v}</A></TD>" for v in r) + "</TR>"
        for r in rows
    )
    nxt = f"<A HREF='?Season={season}&cur_page={page_no + 1}'>Next</A>" if more else ""
    return (
        f"<html><head><title>{TITLE[pos]} Projections: {season} Week {week} - FF Today</title>"
        f"</head><body><TABLE><TR class='tablehdr'>{head}</TR>\n"
        f"<TR class='tableclmhdr'>{sub}</TR>{body}</TABLE>{nxt}</body></html>"
    ).encode("latin-1")


RB = page("RB", 2026, 12, [("Jahmyr Gibbs", "DET", "@CHI", 21, 102, 1.1, 4, 36, 0.2, 25.6)])


def test_the_stat_line_is_scored_as_espn_ppr():
    [r] = fftoday.page_rows(RB, 2026, 12, "RB")
    assert (r["name"], r["fft_team"], r["opp"]) == ("Jahmyr Gibbs", "DET", "CHI")
    assert r["fft_pts"] == pytest.approx(25.6)  # 10.2 + 6.6 + 4 + 3.6 + 1.2
    qb = page("QB", 2019, 5, [("Pat Q", "KC", "IND", 27, 38, 330, 3, 1, 4, 16, 0, 30.1)])
    [q] = fftoday.page_rows(qb, 2019, 5, "QB")
    # ESPN: 0.04 a passing yard, 4 a passing TD, -2 an interception (FFToday's preset differs)
    assert q["fft_pts"] == pytest.approx(13.2 + 12 - 2 + 1.6)
    assert q["fft_listed"] == 30.1


def test_a_page_without_rushing_columns_scores_receiving_only():
    wr = page("WR", 2018, 5, [("Adam T", "MIN", "@PHI", 10, 100, 1, 26.0)])
    [r] = fftoday.page_rows(wr, 2018, 5, "WR")
    assert r["rush_yds"] == 0.0 and r["fft_pts"] == pytest.approx(26.0)


def test_a_page_for_another_week_or_position_is_refused():
    with pytest.raises(ValueError, match="asked for"):
        fftoday.page_rows(RB, 2026, 13, "RB")
    with pytest.raises(ValueError, match="asked for"):
        fftoday.page_rows(RB, 2026, 12, "WR")


class Clock:
    def __init__(self):
        self.t = 0.0

    def now(self):
        return self.t

    def sleep(self, s):
        self.t += s


def run(store, pages, handler, clock=None):
    clock = clock or Clock()
    seen = []

    def h(req):
        seen.append((clock.t, str(req.url)))
        if req.url.path == "/robots.txt":
            return httpx.Response(200, text="# comments only\n")
        return handler(req)

    client = httpx.Client(transport=httpx.MockTransport(h))
    n = fftoday.fetch(store, pages, client=client, sleep=clock.sleep, clock=clock.now)
    return n, seen


def two_pages(req):
    if "cur_page=1" in str(req.url):
        return httpx.Response(200, content=page("RB", 2026, 12, [], page_no=1))
    return httpx.Response(200, content=page("RB", 2026, 12, [], more=True))


def test_the_crawl_follows_next_page_links_and_keeps_the_delay(tmp_path):
    store = RawStore(tmp_path / "fft")
    n, seen = run(store, [(2026, 12, "RB")], two_pages)
    assert n == 2
    assert [u.endswith("cur_page=1") for _, u in seen[1:]] == [False, True]
    times = [t for t, _ in seen]
    assert all(b - a >= 5.0 for a, b in zip(times, times[1:], strict=False))
    assert fftoday.stored(store) == {(2026, 12, "RB", 0), (2026, 12, "RB", 1)}
    n, seen = run(store, [(2026, 12, "RB")], lambda r: pytest.fail("refetched"))
    assert n == 0 and seen == []


def test_a_resumed_crawl_fetches_a_missing_second_page_from_the_stored_first(tmp_path):
    store = RawStore(tmp_path / "fft")
    store.put(
        page("RB", 2026, 12, [], more=True), kind=fftoday.KIND, url="u", status=200,
        meta={"season": 2026, "week": 12, "position": "RB", "page": 0},
    )  # fmt: skip
    n, seen = run(store, [(2026, 12, "RB")], two_pages)
    assert n == 1 and seen[-1][1].endswith("cur_page=1")


def test_a_rate_limit_stops_the_crawl(tmp_path):
    with pytest.raises(RuntimeError, match="429"):
        run(RawStore(tmp_path / "fft"), [(2026, 12, "RB")], lambda r: httpx.Response(429))


def fft_rows(*rows):
    blank = {s: 0.0 for s in fftoday.ESPN_PPR} | {"opp": "X", "fft_listed": 0.0, "fft_pts": 0.0}
    return pl.DataFrame(
        [blank | {"season": s, "week": 5, "position": p, "name": n, "fft_team": t}
         for s, p, n, t in rows],
        schema=fftoday.SCHEMA,
    )  # fmt: skip


def espn(*rows):
    return pl.DataFrame(
        [{"season": s, "week": 5, "espn_id": i, "name": n, "team": t, "position": p}
         for s, i, n, t, p in rows]
    )  # fmt: skip


def ids(m):
    return dict(zip(m["name"], m["espn_id"], strict=True))


def test_names_match_within_the_week_and_team():
    m = fftoday.match(
        fft_rows(
            (2018, "WR", "D.J. Moore", "CAR"),
            (2018, "WR", "Odell Beckham Jr.", "CLE"),
            (2018, "WR", "Amari Cooper", "LV"),  # 2018's Raiders, today's code
            (2018, "WR", "Mike Williams", "NYJ"),
            (2018, "WR", "Nobody Listed", "DAL"),
            (2018, "WR", "Robbie Chosen", "NYJ"),  # his later name, on 2018's page
        ),
        espn(
            (2018, 1, "DJ Moore", "CAR", "WR"),
            (2018, 2, "Odell Beckham", "CLE", "WR"),
            (2018, 3, "Amari Cooper", "OAK", "WR"),
            (2018, 4, "Mike Williams", "LAC", "WR"),
            (2018, 5, "Mike Williams", "NYJ", "WR"),
            (2018, 6, "Robby Anderson", "NYJ", "WR"),
        ),
    )
    assert ids(m) == {"D.J. Moore": 1, "Odell Beckham Jr.": 2, "Amari Cooper": 3,
                      "Mike Williams": 5, "Nobody Listed": None, "Robbie Chosen": 6}  # fmt: skip


def test_a_nickname_matches_on_initial_and_last_name_only_when_unique():
    m = fftoday.match(
        fft_rows((2021, "WR", "Gabe Davis", "BUF"), (2021, "RB", "Mike Davis", "ATL")),
        espn(
            (2021, 1, "Gabriel Davis", "BUF", "WR"),
            (2021, 2, "Michael Davis", "ATL", "RB"),
            (2021, 3, "Mitchell Davis", "ATL", "RB"),
        ),
    )
    assert ids(m) == {"Gabe Davis": 1, "Mike Davis": None}


def test_a_player_on_two_pages_takes_the_row_from_his_espn_positions_page():
    m = fftoday.match(
        fft_rows((2021, "QB", "Taysom Hill", "NO"), (2021, "TE", "Taysom Hill", "NO")),
        espn((2021, 7, "Taysom Hill", "NO", "TE")),
    )
    assert m.select("position", "espn_id").rows() == [("QB", None), ("TE", 7)]


SUN = datetime(2021, 10, 10, 17, tzinfo=UTC)


def test_the_gap_is_fftoday_minus_espn_known_at_the_players_lock():
    df = pl.DataFrame(
        {"season": [2021, 2021], "week": [5, 5], "espn_id": [1, 2], "projected": [10.0, 8.0],
         "kickoff": [SUN, SUN], "lock": [SUN - timedelta(hours=1)] * 2}
    )  # fmt: skip
    fft = pl.DataFrame({"season": [2021], "week": [5], "espn_id": [1], "fft_pts": [12.5]})
    out = endpoint.with_fft(df, fft)
    assert out["fft_gap"].to_list() == [2.5, None]
    assert (out["fft_gap_at"] == out["lock"]).all()


def test_the_screen_leaves_out_positions_the_source_never_covers():
    rows = [
        {"season": s, "week": w, "position": p, "projected": 10.0 + (i % 7),
         "fft_gap": (i % 5) - 2.0 if p == "WR" else None, "miss": float((i * 7) % 11 - 5)}
        for s in (2018, 2019) for w in range(1, 10) for p in ("WR", "K") for i in range(12)
    ]  # fmt: skip
    res = endpoint.screen(pl.DataFrame(rows), Rule("t", {"WR": (), "K": ()}), "fft_gap", B=50)
    assert [r.position for r in res] == ["WR"]


def test_the_registered_fft_rule_adds_fft_gap_at_qb_only():
    r = endpoint.RULES["candidate-fp-open-fft"]
    base = endpoint.CANDIDATE_FP_OPEN
    assert r.features["QB"] == (*base.features["QB"], "fft_gap")
    assert all(r.features[p] == base.features[p] for p in base.positions if p != "QB")
    assert r.fallback == base.fallback
