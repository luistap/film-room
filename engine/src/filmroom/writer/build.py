"""One user's WeekPayload from stored data. Pure: every input is passed in, so a stored
week replays exactly (tests/test_writer.py replays week 11 against the fixture)."""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import Any

import polars as pl

from filmroom.payload import schema_version
from filmroom.writer import calls as calls_
from filmroom.writer import forecast, lines, matchup
from filmroom.writer import receipts as receipts_
from filmroom.writer.calls import Side, ct, z
from filmroom.writer.league import League
from filmroom.writer.rule import Q_TAG_LEAD, WIND_LEAD, Reading

ALL_TEAMS = [
    "ARI",
    "ATL",
    "BAL",
    "BUF",
    "CAR",
    "CHI",
    "CIN",
    "CLE",
    "DAL",
    "DEN",
    "DET",
    "GB",
    "HOU",
    "IND",
    "JAX",
    "KC",
    "LA",
    "LAC",
    "LV",
    "MIA",
    "MIN",
    "NE",
    "NO",
    "NYG",
    "NYJ",
    "PHI",
    "PIT",
    "SEA",
    "SF",
    "TB",
    "TEN",
    "WAS",
]
ROOFS = {"outdoors": "outdoors", "open": "open", "closed": "closed", "dome": "dome"}


@dataclass
class Inputs:
    league: League
    me: str  # the user's team id
    games: pl.DataFrame  # nflverse games.csv (filmroom.nflverse.games)
    now: datetime
    snaps: list[tuple[datetime, list]]  # Odds API line snapshots this week
    weather: Mapping[str, Any] = field(default_factory=dict)  # forecast.fetch output
    venues: list[forecast.Venue] = field(default_factory=list)
    rz_pg: Mapping[str, float] | None = None  # ESPN id -> red-zone chances a game (QBs)
    fp: Mapping[str, tuple[float, datetime]] | None = None  # ESPN id -> (fp_gap, stamp)
    sleeper: Mapping[str, float] | None = None  # ESPN id -> Sleeper's PPR projection
    season_weeks: pl.DataFrame | None = None  # espn.defaults.stored_player_weeks
    prior: list[tuple[datetime, dict[str, Any]]] = field(default_factory=list)
    league_map: dict[str, Any] | None = None  # run.map_inputs (with its "_counts")
    matchup: dict[str, Any] | None = None  # run.matchup_inputs: tables, out, reliability, gsis
    receipts: dict[str, Any] | None = None  # run.receipt_inputs: first_live, items, left_out
    # the opening-line fallback: Luis's account only (rule.opening_line_for, Nov 30)
    opening_line: bool = True


def _week_games(inp: Inputs) -> list[dict[str, Any]]:
    lg = inp.league
    wk = inp.games.filter(
        (pl.col("season") == lg.season)
        & (pl.col("week") == lg.week)
        & (pl.col("game_type") == "REG")
    ).sort("kickoff", "game_id")
    return list(wk.iter_rows(named=True))


def _game(g: dict[str, Any], hist: list[dict[str, Any]], weather: dict | None) -> dict[str, Any]:
    return {
        "id": g["game_id"],
        "home": g["home"],
        "away": g["away"],
        "kickoff": z(g["kickoff"]),
        "venue": g["stadium"] or "",
        "roof": ROOFS.get(g["roof"] or "", "retractable"),
        "line": hist[-1] if hist else None,
        "line_history": hist,
        "news": [],
        "weather": weather,
        "pace": None,
        "score": None,
    }


def _season_dots(inp: Inputs, pid: str, team: str) -> list[dict[str, Any]] | None:
    """Every week before this one: points and ESPN's projection, null when he didn't play
    (ESPN marks a week he sat out as 0 on a 0 projection) or on his bye."""
    if inp.season_weeks is None or team == "FA":
        return None
    lg = inp.league
    pw = inp.season_weeks.filter(
        (pl.col("season") == lg.season)
        & (pl.col("week") < lg.week)
        & (pl.col("espn_id") == int(pid))
    )
    rows = {r["week"]: r for r in pw.iter_rows(named=True)}
    g = inp.games.filter(
        (pl.col("season") == lg.season)
        & (pl.col("week") < lg.week)
        & (pl.col("game_type") == "REG")
        & ((pl.col("home") == team) | (pl.col("away") == team))
    )
    by_week = {r["week"]: r for r in g.iter_rows(named=True)}
    # only weeks ESPN's read counts as over; a week still in play isn't "didn't play"
    over = set(inp.season_weeks.filter(pl.col("season") == lg.season)["week"].unique().to_list())
    dots = []
    for w in range(1, lg.week):
        if w not in over:
            continue
        gg = by_week.get(w)
        if gg is None:
            dots.append({"week": w, "opponent": None, "points": None, "projection": None})
            continue
        r = rows.get(w)
        out = r is None or r["actual"] is None or (not r["actual"] and not r["projected"])
        dots.append(
            {
                "week": w,
                "opponent": gg["away"] if gg["home"] == team else gg["home"],
                "points": None if out else round(r["actual"], 2),
                "projection": None if out or r["projected"] is None else round(r["projected"], 2),
            }
        )
    return dots


def build(inp: Inputs) -> dict[str, Any]:
    lg, me = inp.league, inp.me
    opp = lg.opponent(me)
    week_games = _week_games(inp)
    if not week_games:
        raise LookupError(f"no regular-season games in week {lg.week} of {lg.season}")
    by_team = {}
    for g in week_games:
        by_team[g["home"]] = by_team[g["away"]] = g
    players = {pid: dict(p) for pid, p in lg.players.items()}
    for p in players.values():
        p["projection"] = dict(p["projection"])
        g = by_team.get(p["nfl_team"])
        p["game"] = g["game_id"] if g else None
        if inp.sleeper is not None:
            p["projection"]["sleeper"] = inp.sleeper.get(p["id"])

    # games: every game a rostered player is in, with lines and the forecast
    first_kick = min(g["kickoff"] for g in week_games)
    used = {p["game"] for p in players.values() if p["game"]}
    winds: dict[str, float | None] = {}
    hours: dict[str, list | None] = {}
    for i, v in enumerate(inp.venues):
        if i < len(inp.weather.get("wind", [])):
            winds[v.game_id] = forecast.game_wind(inp.weather["wind"][i], v.kickoff)
        if i < len(inp.weather.get("page", [])):
            hours[v.game_id] = forecast.game_hours(inp.weather["page"][i], v.kickoff)
    pulled = inp.weather.get("pulled_at")
    games = {}
    for g in week_games:
        if g["game_id"] not in used:
            continue
        h = hours.get(g["game_id"])
        wx = {"pulled_at": z(pulled), "hours": h} if h and pulled else None
        games[g["game_id"]] = _game(g, lines.history(inp.snaps, g["home"], g["away"]), wx)

    # the rule's inputs for each player
    first_lock = first_kick - timedelta(hours=1)

    def side(pid: str) -> Side:
        p = players[pid]
        g = games[p["game"]]
        kick = calls_.parse_z(g["kickoff"])
        own_lock = kick - timedelta(hours=1)
        r: dict[str, Reading] = dict(
            lines.readings(g, p["nfl_team"], own_lock, inp.now, opening=inp.opening_line)
        )
        # the final report's tag, as ESPN showed it before inactives (calls.q_tag_status)
        status = calls_.q_tag_status(pid, p["status"], kick, inp.prior, inp.now)
        r["q_tag"] = Reading(1.0 if status == "questionable" else 0.0, kick - Q_TAG_LEAD)
        # indoors the backtest read 0; a retractable roof not yet announced stays unknown
        if g["roof"] in ("dome", "closed"):
            r["fc_wind"] = Reading(0.0, kick - WIND_LEAD)
        elif g["roof"] in ("outdoors", "open") and winds.get(g["id"]) is not None:
            r["fc_wind"] = Reading(winds[g["id"]], kick - WIND_LEAD)
        if inp.rz_pg is not None:
            r["rz_pg"] = Reading(inp.rz_pg.get(pid, 0.0), first_lock)
        if inp.fp is not None and pid in inp.fp:
            gap, stamp = inp.fp[pid]
            r["fp_gap"] = Reading(gap, stamp - timedelta(hours=1))
        return Side(pid, p, g, r)

    made = calls_.make(lg.week, lg.rosters[me], players, side)
    pages = _matchup_pages(inp, made, players, games)
    calls, late = calls_.freeze(made, inp.prior, inp.now)
    calls = calls_.settle(calls, players, games, inp.now)

    # players in a call get their season
    in_calls = {pid for c in calls for pid in c["players"]}
    for pid in in_calls:
        if pid in players:
            dots = _season_dots(inp, pid, players[pid]["nfl_team"])
            if dots is not None:
                players[pid]["season"] = dots
            if pages.get(pid):
                players[pid]["matchup"] = pages[pid]

    starters = lambda tid: [s for s in lg.rosters[tid] if s["slot"] not in ("BE", "IR")]  # noqa: E731

    def projected(tid: str) -> float:
        return round(sum(players[s["player"]]["projection"]["espn"] or 0 for s in starters(tid)), 2)

    def scored(tid: str) -> float:
        return round(sum(players[s["player"]]["score"] or 0 for s in starters(tid)), 2)

    last_kick = max(g["kickoff"] for g in week_games)
    if inp.now < first_kick:
        phase = "upcoming"
    elif inp.now >= last_kick + calls_.GAME_LENGTH:
        phase = "final"
    else:
        phase = "in_progress"
    playing = {g["home"] for g in week_games} | {g["away"] for g in week_games}

    payload = {
        "schema_version": schema_version(),
        "generated_at": z(inp.now),
        "league": {
            "provider": "espn",
            "name": lg.name,
            "season": lg.season,
            "scoring": lg.scoring,
            "team_count": len(lg.teams),
            "regular_season_weeks": lg.regular_season_weeks,
            "playoff_weeks": lg.playoff_weeks,
        },
        "week": {
            "season": lg.season,
            "week": lg.week,
            "first_kickoff": z(first_kick),
            "last_kickoff": z(last_kick),
            "phase": phase,
            "byes": sorted(t for t in ALL_TEAMS if t not in playing),
        },
        "me": me,
        "teams": lg.teams,
        "matchup": {
            "opponent": opp,
            "my_projected": projected(me),
            "their_projected": projected(opp),
            "my_score": None if phase == "upcoming" else scored(me),
            "their_score": None if phase == "upcoming" else scored(opp),
            "note": None,
            "opponent_lineup": lg.rosters[opp],
        },
        "my_season": lg.season_results(me),
        "lineup": lg.rosters[me],
        "players": players,
        "games": games,
        "calls": calls,
        "history": {"questionable": {}},
        "league_map": {k: v for k, v in inp.league_map.items() if not k.startswith("_")}
        if inp.league_map
        else {"seasons": [lg.season], "spots": {}, "trades": [], "managers": {}},
        "provenance": provenance(inp, late),
    }
    if inp.receipts is not None:
        payload["receipts"] = _receipts(inp, calls, late, players, last_kick)
    return payload


def _receipts(inp: Inputs, calls: list[dict[str, Any]], late: list[str],
              players: dict[str, Any], last_kick: datetime) -> dict[str, Any]:  # fmt: skip
    """Finished weeks' receipts plus this week's frozen calls, pending until it's graded."""
    rc = inp.receipts or {}
    first, items = rc["first_live"], list(rc["items"])
    lg = inp.league
    if lg.week >= first:
        when = receipts_.grade_at(last_kick)
        for c in calls:
            if (c["kind"] != "start_sit" or c["pick"] is None or c["id"] in late
                    or calls_.parse_z(c["lock"]) > inp.now):  # fmt: skip
                continue
            r = receipts_.pending_call(c, players, lg.week, lg.rosters[inp.me], when)
            if r:
                items.append(r)
    return receipts_.assemble(first, items, rc["left_out"])


def _matchup_pages(
    inp: Inputs, made: list[dict[str, Any]], players: dict[str, Any], games: dict[str, Any]
) -> dict[str, dict[str, Any] | None]:
    """The Matchup page for each receiver in a start/sit call, and the call's Matchup row
    (context) when both sides have one. Added before the freeze, so a locked call keeps the
    row it had at its lock."""
    mt = inp.matchup
    pages: dict[str, dict[str, Any] | None] = {}
    if not mt:
        return pages
    for c in made:
        if c["kind"] != "start_sit":
            continue
        for pid in c["players"]:
            p, g = players[pid], games.get(players[pid]["game"] or "")
            if pid in pages or g is None or mt["gsis"].get(pid) is None:
                continue
            opp = g["away"] if g["home"] == p["nfl_team"] else g["home"]
            pages[pid] = matchup.detail(mt["tables"], mt["gsis"][pid], opp,
                                        p["projection"]["espn"], mt["out"].get(opp, []),
                                        mt["reliability"])  # fmt: skip
        a, b = (pages.get(x) for x in c["players"])
        if a and b:
            c["signals"].append(matchup.signal(a, b, c["position"]))
    return pages


def provenance(inp: Inputs, late: list[str]) -> list[dict[str, str]]:
    read = ct(inp.now, "%a %b %-d %-I:%M%p")
    pngs = any("/object/public/logos/" in (t["logo"] or "") for t in inp.league.teams.values())
    logos = " Team logos: ESPN's SVGs, converted to PNG in our logos bucket." if pngs else ""
    out = [
        {
            "about": "teams, lineup, matchup, players",
            "kind": "real",
            "text": f"ESPN league read {read} CT: rosters, slots, records, projections, injury "
            "tags, points so far." + logos,
        },
        {
            "about": "games.*.line, games.*.line_history",
            "kind": "real",
            "text": "The Odds API snapshots our job takes four times a day and before each lock "
            "(median of the books), since Tuesday.",
        },
        {
            "about": "calls.*.film_room",
            "kind": "real",
            "text": "The frozen rule (candidate-fp-open, Nov 23), read at each call's lock with "
            "what is known now. Health uses ESPN's current tag until the final report; "
            + (
                "the opening line is our first snapshot of the week, mapped with the "
                "2018-2021 open-to-close fit."
                if inp.opening_line
                else "the opening line isn't used for this account, so a player whose game "
                "locks after the call's lock counts no line until his own lock."
            ),
        },
    ]
    if inp.weather.get("pulled_at"):
        out.append(
            {
                "about": "games.*.weather",
                "kind": "real",
                "text": f"Open-Meteo forecast, pulled {ct(inp.weather['pulled_at'])} CT.",
            }
        )
    if inp.season_weeks is not None:
        out.append(
            {
                "about": "players.*.season",
                "kind": "real",
                "text": "ESPN default-league projections and points, earlier weeks.",
            }
        )
    if inp.sleeper is not None:
        out.append(
            {
                "about": "players.*.projection.sleeper",
                "kind": "real",
                "text": "Sleeper's weekly projections, mapped through DynastyProcess ids.",
            }
        )
    if inp.matchup:
        t = inp.matchup["tables"]
        w = t["this"]["weeks"]
        span = f"{t['season']} weeks {w[0]}-{w[-1]}" if w else str(t["season"])
        out.append({
            "about": "players.*.matchup", "kind": "real",
            "text": f"nflverse. Points allowed vs usual, targets and where they go: {span} "
                    "(play-by-play and weekly stats), shrunk by 2018-2024 reliability. Routes, "
                    f"man coverage and the pass rush: {t['season'] - 1} (participation, published "
                    "after the season). Who's out: this week's injury report, from Wednesday. "
                    "Context only: none of it moves a call.",
        })  # fmt: skip
    if inp.rz_pg is None:
        out.append(
            {
                "about": "calls.*.signals (red_zone)",
                "kind": "stand_in",
                "text": "Red-zone use isn't loaded yet, so it adds nothing to QB calls.",
            }
        )
    if inp.fp is None:
        out.append(
            {
                "about": "calls.*.signals (fp_gap)",
                "kind": "stand_in",
                "text": "FantasyPros' Sunday consensus isn't read yet, so it adds nothing.",
            }
        )
    if inp.league_map:
        n = inp.league_map.get("_counts", {})
        w = n.get("ros_weeks") or [inp.league.week]
        out.append({
            "about": "league_map", "kind": "real",
            "text": f"ESPN, read {read} CT. Trades rebuilt from weekly rosters and transactions: "
                    f"{n.get('rebuilt')} this season; ESPN counts {n.get('espn')} (two trades "
                    "between the same teams in a week merge, and a player flipped or dropped "
                    "before the next roster is missed). Head to head: 2025-26 regular seasons. "
                    "Thin positions (QB, RB, WR, TE): "
                    f"starters' ESPN projections over weeks {w[0]}-{w[-1]}, bottom three.",
        })  # fmt: skip
    if inp.receipts is not None:
        first = inp.receipts["first_live"]
        out.append({
            "about": "receipts", "kind": "real",
            "text": "Points: your league's, from ESPN's box score read after Tuesday 4p CT each "
                    "week (after stat corrections). Film Room's calls as frozen at their lock, "
                    f"from week {first}.",
        })  # fmt: skip
        if first > 1:
            out.append({
                "about": "receipts.items (caller espn)", "kind": "stand_in",
                "text": f"Weeks 1-{first - 1}: ESPN's projection stands in as the caller, on the "
                        "same close pairs Film Room calls.",
            })  # fmt: skip
    if late:
        out.append(
            {
                "about": "calls: " + ", ".join(late),
                "kind": "stand_in",
                "text": "Made after their lock (the writer wasn't running before it).",
            }
        )
    return out


__all__ = ["Inputs", "build"]
