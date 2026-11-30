"""Build contract/fixtures/week11-sat.json: Luis's league, week 11, as of Sat Nov 21 4a CT.

The moment round 18 was drawn, so the app can be checked against the boards Luis picked
(1A, 2A, 3A, 4A, 5B). Built once from local, uncommitted inputs:

- design/gen/week11/raw_league.json and raw_pro.json: the ESPN league read Nov 21 07:47Z
  (design/gen/scripts/espn_week_sample.py). The league ID in it is never written out.
- design/gen/r17/r17.json and r18/r18.json: the matchup, routes, Q history, weather and
  pace behind rounds 17-18 (r17_data.py, r18_data.py).
- design/gen/geo/live_data.json: the Playbook map behind round 4 (Nov 12).
- data/raw: the Odds API game lines, ESPN's default-league weeks, nflverse games, and
  the league's box scores (Receipts).
- docs/preregistration/endpoint-2025.json: the frozen rule's weights.

Made-up parts (props, the hour each news item landed) are listed in the payload's
provenance. The server's writer will produce the same shape from live data.

    cd engine && uv run --quiet python -I ../contract/build_week11_fixture.py
"""

# ruff: noqa: E501, E731  (a one-off data assembly script; records read best one per line)
from __future__ import annotations

import json
import math
import os
import statistics
from datetime import UTC, datetime, timedelta
from pathlib import Path

import polars as pl

from filmroom import nflverse
from filmroom.config import data_dir
from filmroom.espn.defaults import stored_player_weeks
from filmroom.store import RawStore
from filmroom.teams import ODDS_API_NAMES
from filmroom.writer import receipts

REPO = Path(__file__).resolve().parent.parent
GEN = REPO / "design" / "gen"
OUT = REPO / "contract" / "fixtures" / "week11-sat.json"

SEASON, WEEK, MY_TEAM = 2026, 11, 1
AS_OF = datetime(2026, 11, 21, 10, 0, tzinfo=UTC)  # Sat 4a CT, round 18's "now"
WEEK_START = datetime(2026, 11, 17, 6, 0, tzinfo=UTC)  # Tue 12a CT, round 18's hour 0
SLOTS = {0: "QB", 2: "RB", 4: "WR", 6: "TE", 16: "D/ST", 17: "K", 20: "BE", 21: "IR", 23: "FLEX"}
SLOT_ORDER = ["QB", "RB", "WR", "TE", "FLEX", "OP", "D/ST", "K", "BE", "IR"]
POS = {1: "QB", 2: "RB", 3: "WR", 4: "TE", 5: "K", 16: "D/ST"}
ESPN_TO_NFLVERSE = {"LAR": "LA", "WSH": "WAS"}
STATUS = {"ACTIVE": "active", "QUESTIONABLE": "questionable", "DOUBTFUL": "doubtful", "OUT": "out",
          "INJURY_RESERVE": "injured_reserve", "SUSPENSION": "suspended"}  # fmt: skip
SUFFIXES = {"Jr.", "Sr.", "II", "III", "IV", "V"}
ROUTE_NAME = {"QUICK OUT": "quick out", "HITCH/CURL": "hitch/curl", "SLANT": "slant", "IN/DIG": "dig",
              "SHALLOW CROSS/DRAG": "drag", "DEEP OUT": "deep out", "GO": "go", "POST": "post",
              "CORNER": "corner", "SCREEN": "screen", "SWING": "swing", "WHEEL": "wheel"}  # fmt: skip
SMITH, JAMESON, WHITE = "4241478", "4426388", "4697815"


def z(t: datetime) -> str:
    return t.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def hours(h: float) -> str:
    """Round 18's chart clock (hours since Tue 12a CT) as a time."""
    return z(WEEK_START + timedelta(hours=h))


def r2(x: float) -> float:
    return round(x, 2)


def load(path: Path) -> dict:
    return json.loads(path.read_text())


# ---------- the league (ESPN) ----------


def league_parts(league: dict, pro: dict) -> tuple[dict, dict, dict, list, dict, dict]:
    pro_abbr = {
        t["id"]: ESPN_TO_NFLVERSE.get(t["abbrev"].upper(), t["abbrev"].upper())
        for t in pro["settings"]["proTeams"]
    }
    byes = sorted(
        a
        for i, a in pro_abbr.items()
        if a != "FA"
        and next(t for t in pro["settings"]["proTeams"] if t["id"] == i).get("byeWeek") == WEEK
    )
    members = {
        m["id"]: f"{m.get('firstName', '')} {m.get('lastName', '')}".strip()
        for m in league["members"]
    }

    results: dict[int, list[tuple[int, str]]] = {}
    for m in league["schedule"]:
        if m["matchupPeriodId"] >= WEEK or m.get("winner") not in ("HOME", "AWAY", "TIE"):
            continue
        for side in ("home", "away"):
            tid = m[side]["teamId"]
            r = "T" if m["winner"] == "TIE" else ("W" if m["winner"] == side.upper() else "L")
            results.setdefault(tid, []).append((m["matchupPeriodId"], r))

    teams, players, rosters = {}, {}, {}
    for t in league["teams"]:
        rec = t["record"]["overall"]
        tid = str(t["id"])
        teams[tid] = {
            "id": tid,
            # no people in committed data (Nov 30, the course guide): names are made up, as in
            # the replay (engine/src/filmroom/writer/replay.py scrub)
            "name": f"Team {tid}",
            "abbrev": t["abbrev"].strip(),
            "manager": f"Manager {tid}",
            "logo": None
            if t.get("logoType") == "CUSTOM_UPLOAD"
            else t.get("logo"),  # uploads return 401 (MONO in core.js)
            "record": {"wins": rec["wins"], "losses": rec["losses"], "ties": rec["ties"]},
            "seed": t["playoffSeed"],
            "points_for": r2(rec["pointsFor"]),
            "points_against": r2(rec["pointsAgainst"]),
            "last_five": "".join(r for _, r in sorted(results.get(t["id"], []))[-5:]),
        }
        entries = []
        for e in t["roster"]["entries"]:
            pl_ = e["playerPoolEntry"]["player"]
            pid = str(pl_["id"])
            pos = POS[pl_["defaultPositionId"]]
            stats = {
                (s.get("statSourceId"), s.get("scoringPeriodId")): s.get("appliedTotal")
                for s in pl_.get("stats", [])
            }
            proj = stats.get((1, WEEK))
            score = stats.get((0, WEEK))
            name = pl_["fullName"]
            team_abbr = pro_abbr[pl_["proTeamId"]]
            players[pid] = {
                "id": pid,
                "name": name,
                "short_name": "",
                "position": pos,
                "nfl_team": team_abbr,
                "headshot": (f"https://a.espncdn.com/i/teamlogos/nfl/500/{team_abbr.lower()}.png" if pos == "D/ST"
                             else f"https://a.espncdn.com/i/headshots/nfl/players/full/{pid}.png"),
                "fantasy_team": tid,
                "status": STATUS.get(pl_.get("injuryStatus") or "ACTIVE", "active"),  # the entry-level tag lags
                "game": None,
                "projection": {"espn": None if proj is None else r2(proj), "sleeper": None},
                "score": None if score is None else r2(score),
            }  # fmt: skip
            entries.append({"slot": SLOTS[e["lineupSlotId"]], "player": pid})
        entries.sort(key=lambda s: SLOT_ORDER.index(s["slot"]))
        for s in entries:
            players[s["player"]]["fantasy_slot"] = s["slot"]
        rosters[tid] = entries
        # short names: the last name, or the first name when two on this roster share it
        last = lambda n: next(w for w in reversed(n.split()) if w not in SUFFIXES)  # noqa: E731
        lasts = [last(players[s["player"]]["name"]) for s in entries]
        for s in entries:
            p = players[s["player"]]
            if p["position"] == "D/ST":
                p["short_name"] = p["name"].replace(" D/ST", "")
            else:
                ln = last(p["name"])
                p["short_name"] = p["name"].split()[0] if lasts.count(ln) > 1 else ln

    mine = next(
        m
        for m in league["schedule"]
        if m["matchupPeriodId"] == WEEK and MY_TEAM in (m["home"]["teamId"], m["away"]["teamId"])
    )
    opp = str(
        mine["away"]["teamId"] if mine["home"]["teamId"] == MY_TEAM else mine["home"]["teamId"]
    )
    season = []
    for m in sorted(league["schedule"], key=lambda m: m["matchupPeriodId"]):
        if m["matchupPeriodId"] >= WEEK or MY_TEAM not in (
            m["home"]["teamId"],
            m["away"]["teamId"],
        ):
            continue
        me_, them = (
            (m["home"], m["away"]) if m["home"]["teamId"] == MY_TEAM else (m["away"], m["home"])
        )
        season.append(
            {
                "week": m["matchupPeriodId"],
                "opponent": str(them["teamId"]),
                "mine": r2(me_["totalPoints"]),
                "theirs": r2(them["totalPoints"]),
            }
        )
    return teams, players, rosters, byes, {"opponent": opp, "season": season}, pro_abbr


# ---------- NFL games, lines ----------


def odds_events(store: RawStore) -> list[tuple[datetime, list]]:
    out = []
    for rec in store.records("game_odds", ok_only=True):
        t = datetime.fromisoformat(rec.fetched_at.replace("Z", "+00:00"))
        if WEEK_START <= t <= AS_OF:
            body = store.read_json(rec)
            out.append((t, body["data"] if isinstance(body, dict) and "data" in body else body))
    return out


def line_of(t: datetime, events: list, home: str, away: str) -> dict | None:
    ev = next(
        (
            e
            for e in events
            if e["home_team"] == ODDS_API_NAMES[home] and e["away_team"] == ODDS_API_NAMES[away]
        ),
        None,
    )
    if ev is None or not ev["bookmakers"]:
        return None
    spreads, totals = [], []
    for b in ev["bookmakers"]:
        for m in b["markets"]:
            if m["key"] == "spreads":
                spreads += [o["point"] for o in m["outcomes"] if o["name"] == ev["home_team"]]
            if m["key"] == "totals":
                totals += [o["point"] for o in m["outcomes"] if o["name"] == "Over"]
    if not spreads or not totals:
        return None
    sp, tot = statistics.median(spreads), statistics.median(totals)
    return {"at": z(t), "spread_home": sp, "total": tot, "implied_home": r2(tot / 2 - sp / 2),
            "implied_away": r2(tot / 2 + sp / 2), "books": len(ev["bookmakers"])}  # fmt: skip


# ---------- the round 17-18 pages ----------


def matchup_detail(p: dict, routes: list, r17: dict) -> dict:
    lg = r17["lg"]
    me = p["me"]
    tpg = me["targets"] / me["games"]
    field = []
    for k in (
        "deep_left",
        "deep_middle",
        "deep_right",
        "short_left",
        "short_middle",
        "short_right",
    ):
        c, (depth, side) = p["grid"][k], k.split("_")
        field.append({"depth": depth, "side": side, "share_pct": c["mine"], "targets": c["mineN"],
                      "defense_per_target": c["def"]["ppt"], "league_per_target": lg["grid"][k]["ppt"],
                      "defense_targets": c["def"]["n"]})  # fmt: skip
    rts = [{"route": ROUTE_NAME[r["route"]], "share_pct": r["mine"], "targets": r["mineN"], "defense_per_target": r["def"]["ppt"],
            "league_per_target": r["lg"]["ppt"], "defense_targets": r["def"]["n"]} for r in routes]  # fmt: skip
    man, zone = me["MAN_COVERAGE"]["ppt"], me["ZONE_COVERAGE"]["ppt"]
    ppt = lambda m: m * man + (1 - m) * zone  # noqa: E731
    diff = lambda d, lg_: 0.0 if d is None else d - lg_  # noqa: E731
    return {
        "opponent": p["opp"],
        "basis": {"this_season": "2024 stand-in", "last_season": "2024 stand-in"},
        "effect": r2(p["espn"]["proj"] * p["wr"]["shrunk"] / lg["wr"]),
        "defense": {"allowed_vs_usual": p["wr"]["adj"], "rank": p["wr"]["rankAdj"], "ci": p["wr"]["ci"], "games": p["wr"]["n"],
                    "reliability": r17["rel"], "shrunk": p["wr"]["shrunk"]},
        "targets": {"count": me["targets"], "games": me["games"], "per_target": me["ppt"]},
        "field": field,
        "routes": rts,
        "coverage": {"man_pct": p["cov"]["man"], "league_man_pct": lg["cov"]["man"], "his_per_target_man": man, "his_per_target_zone": zone},
        "fit": {
            "routes": r2(sum(r["share_pct"] / 100 * diff(r["defense_per_target"], r["league_per_target"]) for r in rts) * tpg),
            "field": r2(sum(c["share_pct"] / 100 * diff(c["defense_per_target"], c["league_per_target"]) for c in field) * tpg),
            "coverage": r2((ppt(p["cov"]["man"] / 100) - ppt(lg["cov"]["man"] / 100)) * tpg),
        },
        "pass_rush": {"pressure_pct": p["rush"]["pressure"]["def"], "pressure_rank": p["rush"]["pressure"]["rank"],
                      "blitz_pct": p["rush"]["blitz"]["def"], "blitz_rank": p["rush"]["blitz"]["rank"]},
        "defense_out": [{"name": r["full_name"], "position": r["position"], "status": r["report_status"].lower()}
                        for r in p["out"] if r["report_status"]],
    }  # fmt: skip


# Round 18's made-up props (as if on a paid plan), by chart hour; prices are made up too.
PROPS = {
    SMITH: {"receiving_yards": [(2, 52.5), (40, 51.5), (88, 49.5), (104, 48.5)], "receptions": [(2, 4.5)],
            "anytime_td": [(2, 205), (66, 215), (102, 230)]},
    JAMESON: {"receiving_yards": [(2, 46.5), (30, 48.5), (80, 50.5), (114, 51.5)], "receptions": [(2, 3.5), (82, 4.0)],
              "anytime_td": [(2, 190), (64, 175), (110, 165)]},
}  # fmt: skip
NOW_H = (AS_OF - WEEK_START).total_seconds() / 3600


def props(pid: str) -> dict:
    P = {k: [(h, v) for h, v in s if h <= NOW_H] for k, s in PROPS[pid].items()}
    at = lambda s, h: [v for u, v in s if u <= h][-1]  # noqa: E731
    lam = lambda odds: -math.log(1 - 100 / (odds + 100))  # noqa: E731
    times = sorted({h for s in P.values() for h, _ in s})
    pts = [{"at": hours(h), "value": r2(at(P["receptions"], h) + 0.1 * at(P["receiving_yards"], h) * 1.08 + 6 * lam(at(P["anytime_td"], h)))}
           for h in times]  # fmt: skip
    lines = [{"market": m, "history": [{"at": hours(h), "line": None if m == "anytime_td" else v, "price": int(v) if m == "anytime_td" else -110}
                                       for h, v in P[m]]} for m in ("receptions", "receiving_yards", "anytime_td")]  # fmt: skip
    return {"market_points": pts, "lines": lines}


NEWS = {  # round 18: the real week 11 reports; the hour each landed is made up
    "2026_11_PIT_PHI": [(44, "PIT", "LB Nick Herbig doesn't practice (hip); later questionable"),
                        (56, "PHI", "WR Dontayvion Wicks ruled out"),
                        (86, None, "Final report: PIT lists 6 questionable; PHI LB Zack Baun out"),
                        (98, None, "Forecast: rain likely from 1p CT Sunday")],
    "2026_11_TB_DET": [(20, "TB", "S Antoine Winfield Jr. doesn't practice (ankle)"),
                       (63, "TB", "Winfield ruled out; DET back to -6.5"),
                       (79, "TB", "CB Josh Hayes ruled out (knee)")],
}  # fmt: skip


def main() -> None:
    league = load(GEN / "week11" / "raw_league.json")
    pro = load(GEN / "week11" / "raw_pro.json")
    r17, r18 = load(GEN / "r17" / "r17.json"), load(GEN / "r18" / "r18.json")
    geo = load(GEN / "geo" / "live_data.json")
    prereg = load(REPO / "docs" / "preregistration" / "endpoint-2025.json")

    teams, players, rosters, byes, mu, _ = league_parts(league, pro)
    # ESPN's SVG logos -> the PNGs the writer converted into the logos bucket (its record of
    # each conversion is in data/raw/logos); unset SUPABASE_URL keeps the SVGs
    base = os.environ.get("SUPABASE_URL", "").rstrip("/")
    png = {r.meta["source"]: r.meta["name"]
           for r in RawStore(data_dir() / "raw" / "logos").records("team_logo_png", ok_only=True)}
    converted = 0
    for t in teams.values():
        if base and t["logo"] in png:
            t["logo"] = f"{base}/storage/v1/object/public/logos/{png[t['logo']]}"
            converted += 1
    me, opp = str(MY_TEAM), mu["opponent"]

    nv = RawStore(data_dir() / "raw" / "nflverse")
    games_df = nflverse.games(nv)
    wk = games_df.filter((pl.col("season") == SEASON) & (pl.col("week") == WEEK))
    by_team = {}
    for g in wk.iter_rows(named=True):
        by_team[g["home"]] = by_team[g["away"]] = g
    for p in players.values():
        g = by_team.get(p["nfl_team"])
        p["game"] = g["game_id"] if g else None

    snaps = odds_events(RawStore(data_dir() / "raw" / "odds_api"))
    games = {}
    used = {p["game"] for p in players.values() if p["game"]}
    for g in wk.iter_rows(named=True):
        if g["game_id"] not in used:
            continue
        hist = [x for x in (line_of(t, ev, g["home"], g["away"]) for t, ev in snaps) if x]
        games[g["game_id"]] = {
            "id": g["game_id"], "home": g["home"], "away": g["away"], "kickoff": z(g["kickoff"]),
            "venue": g["stadium"], "roof": g["roof"], "line": hist[-1] if hist else None, "line_history": hist,
            "news": [{"at": hours(h), "team": t, "text": x} for h, t, x in NEWS.get(g["game_id"], []) if h <= NOW_H],
            "weather": None, "pace": None, "score": None,
        }  # fmt: skip

    # the game page (5B): Steelers at Eagles
    G = r18["game"]
    wx = G["weather"]
    et = lambda s: datetime.fromisoformat(s).replace(tzinfo=None)  # noqa: E731
    games["2026_11_PIT_PHI"]["weather"] = {
        "pulled_at": z(datetime.fromisoformat(wx["pulled_at"])),
        "hours": [{"at": z(et(h["t"]).replace(tzinfo=UTC) + timedelta(hours=5)), "temp_f": h["temp"], "wind_mph": h["wind"],
                   "gust_mph": h["gust"], "precip_pct": h["rain"]} for h in wx["hours"]],
    }  # fmt: skip
    games["2026_11_PIT_PHI"]["pace"] = {
        "basis": "2024 stand-in",
        "teams": {t: {"plays": v["plays"], "plays_rank": v["rPlays"], "pass_over_expected": v["proe"], "pass_over_expected_rank": v["rProe"]}
                  for t, v in G["pace"].items()},
    }  # fmt: skip

    # the three players the pages are about
    for name, pid in (
        ("DeVonta Smith", SMITH),
        ("Jameson Williams", JAMESON),
        ("Rachaad White", WHITE),
    ):
        players[pid]["projection"]["sleeper"] = r18["sleeper"][name]
    pw = stored_player_weeks(RawStore(data_dir() / "raw" / "espn_defaults"), games_df).filter(
        (pl.col("season") == SEASON) & (pl.col("week") < WEEK)
    )
    season_games = games_df.filter((pl.col("season") == SEASON) & (pl.col("week") < WEEK))
    for pid in (SMITH, JAMESON, WHITE):
        team = players[pid]["nfl_team"]
        rows = {
            r["week"]: r for r in pw.filter(pl.col("espn_id") == int(pid)).iter_rows(named=True)
        }
        dots = []
        for w in range(1, WEEK):
            g = season_games.filter(
                (pl.col("week") == w) & ((pl.col("home") == team) | (pl.col("away") == team))
            )
            r = rows.get(w)
            if g.height == 0:
                dots.append({"week": w, "opponent": None, "points": None, "projection": None})
                continue
            gg = g.row(0, named=True)
            # ESPN marks a week he sat out (injured, inactive) as 0 points on a 0 projection:
            # that's "didn't play" (null), as round 7's trend line read it, not a zero
            out = r is None or r["actual"] is None or (not r["actual"] and not r["projected"])
            dots.append({"week": w, "opponent": gg["away"] if gg["home"] == team else gg["home"],
                         "points": None if out else r2(r["actual"]),
                         "projection": None if out or r["projected"] is None else r2(r["projected"])})  # fmt: skip
        players[pid]["season"] = dots
    for p17, pid in zip(r17["pairs"], (SMITH, JAMESON), strict=True):
        players[pid]["matchup"] = matchup_detail(p17, r18["routes"][p17["name"]], r17)
        players[pid]["props"] = props(pid)
    wr_ = r18["white"][0] if r18["white"] else {}
    players[WHITE]["report"] = {
        "injury": wr_.get("practice_primary_injury"),
        "practice": [{"day": "2026-11-20", "status": {"Limited Participation in Practice": "limited", "Full Participation in Practice": "full",
                                                       "Did Not Participate In Practice": "dnp"}.get(wr_.get("practice_status"), "none")}],
        "game_status": None,
        "final_report_at": "2026-11-21T21:00:00Z",
    }  # fmt: skip

    # the calls, scored with the frozen rule: ESPN + (input - fit mean) x weight for each known input
    rule = prereg["rule"]
    nudge = lambda pos, f, x: (
        0.0 if x is None else (x - rule[pos][f]["mean"]) * rule[pos][f]["weight"]
    )  # noqa: E731
    q = lambda pid: 1.0 if players[pid]["status"] in ("questionable", "doubtful") else 0.0  # noqa: E731
    fr = lambda pid, pos: r2(
        players[pid]["projection"]["espn"]
        + nudge(pos, "q_tag", q(pid))
        + nudge(pos, "fp_gap", None)
    )  # noqa: E731
    lock = lambda *pids: z(
        min(
            datetime.fromisoformat(games[players[p]["game"]]["kickoff"].replace("Z", "+00:00"))
            for p in pids
        )
        - timedelta(hours=1)
    )  # noqa: E731

    sm, jw = players[SMITH]["matchup"], players[JAMESON]["matchup"]
    imp = lambda gid, team: (
        lambda ln: ln["implied_home"] if games[gid]["home"] == team else ln["implied_away"]
    )(games[gid]["line"])  # noqa: E731
    phi, det = imp("2026_11_PIT_PHI", "PHI"), imp("2026_11_TB_DET", "DET")
    mkt = lambda pid: players[pid]["props"]["market_points"][-1]["value"]  # noqa: E731
    flex = {
        "id": "w11-flex-smith-jameson", "kind": "start_sit", "slot": "FLEX", "position": "WR", "players": [SMITH, JAMESON],
        "lock": lock(SMITH, JAMESON), "state": "call", "summary": "over Jameson Williams",
        "espn": [players[SMITH]["projection"]["espn"], players[JAMESON]["projection"]["espn"]],
        "film_room": [fr(SMITH, "WR"), fr(JAMESON, "WR")], "pick": None, "edge": None, "settle": None,
        "signals": [
            {"key": "q_tag", "name": "Health", "tag": "in_call", "points": 0.0, "reason": "Neither is tagged; both practiced in full by Friday.",
             "evidence": "Week 11 reports · final Friday", "page": None},
            {"key": "fp_gap", "name": "FantasyPros consensus", "tag": "in_call", "points": None,
             "reason": "Not out yet: read Sunday about 1p ET, before the lock.", "evidence": f"{rule['WR']['fp_gap']['weight']:.2f} a point of gap · fit 2018-2024", "page": None},
            {"key": "matchup", "name": "Matchup", "tag": "context", "points": r2(sm["effect"] - jw["effect"]),
             "reason": f"Pittsburgh holds WRs {abs(sm['defense']['allowed_vs_usual'])} a game under usual; Tampa Bay gives up {jw['defense']['allowed_vs_usual']} over.",
             "evidence": f"{sm['defense']['games']} games · shrunk ×{sm['defense']['reliability']} · 2024 stand-in", "page": "matchup"},
            {"key": "implied", "name": "Game line", "tag": "context", "points": None,
             "reason": f"Detroit is expected to score {det:.1f}, Philadelphia {phi:.1f}.", "evidence": "Tested: added nothing for WRs (2022-24)", "page": "game_line"},
            {"key": "props", "name": "Props", "tag": "tested", "points": r2(mkt(SMITH) - mkt(JAMESON)),
             "reason": f"The books' lines add up to {mkt(SMITH):.1f} for Smith and {mkt(JAMESON):.1f} for Jameson.", "evidence": "Sample week · props not bought", "page": "props"},
            {"key": "weather", "name": "Weather", "tag": "context", "points": None,
             "reason": "Rain likely in Philadelphia from 1p CT, light wind; Detroit plays under a roof.", "evidence": "Open-Meteo, pulled Sat 2:28a CT", "page": "game"},
        ],
        "result": None,
    }  # fmt: skip
    a, b = flex["film_room"]
    flex["pick"], flex["edge"] = (SMITH if a >= b else JAMESON), r2(abs(a - b))
    white = {
        "id": "w11-health-white", "kind": "health", "slot": "BE", "position": "RB", "players": [WHITE], "lock": lock(WHITE),
        "state": "questionable", "summary": "Limited Friday (heel) · plays Monday night",
        "espn": [players[WHITE]["projection"]["espn"]], "film_room": [fr(WHITE, "RB")],
        "pick": None, "edge": None, "settle": "His final report comes Saturday afternoon (a Monday game); inactives Monday 5:45p CT.",
        "signals": [
            {"key": "q_tag", "name": "Questionable", "tag": "in_call", "points": r2(nudge("RB", "q_tag", 1.0)),
             "reason": f"Q-tagged RBs played {r18['qRb']['active']:.0f}% of the time and scored {abs(r18['qRb']['vsEspn']):.1f} under ESPN when they did.",
             "evidence": f"{r18['qRb']['n']} Q RBs, 2018-2024", "page": "injury"},
        ],
        "result": None,
    }  # fmt: skip

    starters = lambda tid: [s for s in rosters[tid] if s["slot"] not in ("BE", "IR")]  # noqa: E731
    proj = lambda tid: r2(
        sum(players[s["player"]]["projection"]["espn"] or 0 for s in starters(tid))
    )  # noqa: E731
    first = min(g["kickoff"] for g in wk.iter_rows(named=True))
    last = max(g["kickoff"] for g in wk.iter_rows(named=True))

    M = geo["M"]
    # geo's trades are [week, a, b, to_a, to_b] (what each side received, as Playbook-Live
    # reads them); the contract's ``sent`` is what each side sent, so a sent what b got
    trades = [
        {"season": SEASON, "week": t[0], "teams": [str(t[1]), str(t[2])], "sent": [t[4], t[3]]}
        for t in geo["T"]
    ]
    managers = {}
    for tid, m in M.items():
        w, l_ = (int(x) for x in m["h2h"].split("-"))
        managers[tid] = {
            "vs_me": {"wins": w, "losses": l_, "ties": 0},
            "games_vs_me": [{"season": g[0], "week": g[1], "result": g[2], "mine": g[3], "theirs": g[4]} for g in m["games"]],
            "trades": sum(1 for t in trades if tid in t["teams"]),
            "positions_in": m["in"], "positions_out": m["out"],
            "weak_positions": [{"position": pos, "gap": gap} for pos, gap in m["weak"]],
        }  # fmt: skip
    managers.pop(me, None)

    # Receipts as the writer makes them (writer/receipts.py): Film Room's first live week is
    # 12, so this week shows ESPN's projection as the stand-in caller, on the box scores read
    # after each week's Tuesday grading and before Saturday (weeks 1-9, read Nov 12)
    espn = RawStore(data_dir() / "raw" / "espn")
    reg = games_df.filter((pl.col("season") == SEASON) & (pl.col("game_type") == "REG"))
    kicks = reg.group_by("week").agg(first=pl.col("kickoff").min(), last=pl.col("kickoff").max())
    first_kick = {w: f for w, f, _ in kicks.iter_rows()}
    last_kick = {w: lk for w, _, lk in kicks.iter_rows()}
    boxes = {}
    for rec in espn.records("espn_boxscore", ok_only=True):
        w, t = rec.meta.get("week"), datetime.fromisoformat(rec.fetched_at)
        if rec.meta.get("season") == SEASON and w < WEEK and receipts.grade_at(last_kick[w]) <= t <= AS_OF:
            boxes[w] = rec
    graded = [r for w, rec in sorted(boxes.items())
              for r in receipts.stand_in(w, receipts.box_rows(espn.read_json(rec), w, me), datetime.fromisoformat(rec.fetched_at))]  # fmt: skip
    first_live = receipts.first_live_week(first_kick, datetime.fromisoformat(prereg["created"]), [], WEEK)
    receipts_block = receipts.assemble(first_live, graded, {})
    rweeks = sorted(boxes)

    named = {s["player"] for tid in rosters for s in rosters[tid]}
    payload = {
        "schema_version": 1,
        "generated_at": z(AS_OF),
        "league": {"provider": "espn", "name": league["settings"]["name"], "season": SEASON, "scoring": "PPR", "team_count": len(teams),
                   "regular_season_weeks": league["settings"]["scheduleSettings"]["matchupPeriodCount"],
                   "playoff_weeks": math.ceil(math.log2(league["settings"]["scheduleSettings"]["playoffTeamCount"])) * league["settings"]["scheduleSettings"]["playoffMatchupPeriodLength"]},
        "week": {"season": SEASON, "week": WEEK, "first_kickoff": z(first), "last_kickoff": z(last), "phase": "in_progress", "byes": byes},
        "me": me,
        "teams": teams,
        "matchup": {"opponent": opp, "my_projected": proj(me), "their_projected": proj(opp), "my_score": None, "their_score": None, "note": None,
                    "opponent_lineup": rosters[opp]},
        "my_season": mu["season"],
        "lineup": rosters[me],
        "players": {pid: p for pid, p in players.items() if pid in named},
        "games": games,
        "calls": [flex, white],
        "history": {"questionable": {"RB": {"seasons": "2018-2024", "tagged": r18["qRb"]["n"], "active_pct": r18["qRb"]["active"],
                                            "played": r18["qRb"]["nPlay"], "vs_espn": r18["qRb"]["vsEspn"], "vs_espn_ci": r18["qRb"]["ci"]}}},
        "league_map": {"seasons": [SEASON], "spots": {k: v for k, v in geo["P"].items()}, "trades": trades, "managers": managers},
        "receipts": receipts_block,
        "provenance": [
            {"about": "teams, lineup, matchup, players", "kind": "real", "text": "ESPN league read Sat Nov 21 1:47a CT: rosters, slots, records, projections, injury tags, Thursday's scores."
                                                                                  + (" Team logos: ESPN's SVGs, converted to PNG in our logos bucket." if converted else "")},
            {"about": "games.*.line, games.*.line_history", "kind": "real", "text": "The free Odds API snapshots our job took Tue-Fri (median of the books)."},
            {"about": "games.2026_11_PIT_PHI.weather", "kind": "real", "text": "Open-Meteo forecast for Lincoln Financial Field, pulled Sat 2:28a CT."},
            {"about": "players.*.season", "kind": "real", "text": "ESPN default-league projections and points, weeks 1-10."},
            {"about": "players.*.projection.sleeper", "kind": "real", "text": "Sleeper, Thu night; only for Smith, Jameson and White."},
            {"about": "history.questionable", "kind": "real", "text": "nflverse injury reports and ESPN projections, 2018-2024."},
            {"about": "calls.*.film_room", "kind": "real", "text": "The frozen rule (candidate-fp-open, Nov 23); FantasyPros' Sunday consensus isn't known Saturday, so it adds nothing yet."},
            {"about": "players.*.matchup, games.*.pace", "kind": "stand_in", "text": "2024 numbers: built while this season was held out. The writer uses this season's (2026) and last season's routes and coverage (2025)."},
            {"about": "players.*.props", "kind": "sample", "text": "Made up, as if on a paid plan; market points are computed from them in your scoring."},
            {"about": "games.*.news", "kind": "sample", "text": "The reports are real; the hour each one landed is made up."},
            {"about": "players.4697815.report.practice", "kind": "sample", "text": "nflverse keeps only the week's last practice status (Limited); the day is assumed."},
            {"about": "league_map", "kind": "real", "text": "ESPN league as of Nov 12: trades through week 9, records then."},
            {"about": "receipts", "kind": "real", "text": f"Points: your league's, from ESPN's box scores read Nov 12 (weeks {rweeks[0]}-{rweeks[-1]}); "
                                                          f"week 10's wasn't read again after its Tuesday grading by Saturday. Film Room's calls start in week {first_live}."},
            {"about": "receipts.items (caller espn)", "kind": "stand_in", "text": f"Weeks 1-{first_live - 1}: ESPN's projection stands in as the caller, on the same close pairs Film Room calls."},
        ],
    }  # fmt: skip
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, indent=1, ensure_ascii=False) + "\n")
    print(f"wrote {OUT.relative_to(REPO)}: {len(payload['players'])} players, {len(games)} games, {len(payload['calls'])} calls, "
          f"{len(trades)} trades; FLEX {flex['film_room']} pick {players[flex['pick']]['short_name']} by {flex['edge']}; "
          f"receipts weeks {rweeks}: ESPN right on {sum(r['right'] for r in graded)} of {len(graded)}")  # fmt: skip


if __name__ == "__main__":
    main()
