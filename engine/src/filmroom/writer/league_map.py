"""The League map from ESPN: this season's trades, and what each manager sheet shows.

Trades. ESPN's public reads hide what a completed trade moved (``TRADE_ACCEPT`` carries no
players; docs/research.md, Nov 11), so trades are rebuilt the way round 4's were: a player
whose fantasy team changes between one roster and the next, without a free-agent or waiver
add by the new team in between, was traded. The rosters are the draft (the season's
``DRAFT`` transactions), each finished week's box score, and the live read for the week in
play; a trade's week is the first week the player shows up on his new team. Moves between
the same two teams in the same week are one trade. Known undercount (handoff, "Trade counts
undercount"): two trades between the same teams in one week merge, and a player flipped or
dropped before the next roster is missed; ESPN's own counter is reported beside it.

Other managers' offers (``TRADE_PROPOSAL``, ``TRADE_DECLINE``) are private (Luis, Nov 11):
nothing here reads them.

Managers. For each team but the user's: the head-to-head with the user (every finished
game in the schedules given), trades this season, positions received and sent in them, and
round 9's suitor need: positions where the team ranks in the league's bottom three by
depth (its best starters' ESPN projections, averaged over the rest of the regular season,
so byes count), with the gap to the league average in points a week.

Spots: round 4's hand-placed spots for Luis's league (``spots.json``, keyed by the
Supabase league id, never the ESPN one); other leagues get none and the app lays them out.
"""

from __future__ import annotations

import json
from collections import Counter, defaultdict
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from functools import cache
from pathlib import Path
from typing import Any

from filmroom.writer.league import POSITIONS

SPOTS_FILE = Path(__file__).with_name("spots.json")
# round 9's depth (r9_data.py START): the skill positions only; K and D/ST aren't traded for
START_SLOTS = {0: "QB", 2: "RB", 4: "WR", 6: "TE"}
ADD_TYPES = ("FREEAGENT", "WAIVER")


@dataclass(frozen=True)
class Move:
    week: int
    pid: str
    name: str
    position: str
    frm: str
    to: str


def short_name(full: str) -> str:
    """'Chris Godwin Jr.' -> 'C. Godwin Jr.'; a D/ST keeps its name."""
    parts = full.split()
    if full.endswith("D/ST") or len(parts) < 2:
        return full
    return f"{parts[0][0]}. {' '.join(parts[1:])}"


# ---------- rosters ----------

Owners = dict[str, tuple[str, str, str]]  # player id -> (team id, name, position)


def _entry(e: dict[str, Any]) -> tuple[str, str, str] | None:
    p = e.get("playerPoolEntry", {}).get("player", {})
    pos = POSITIONS.get(p.get("defaultPositionId"))
    if pos is None:
        return None
    return str(e.get("playerId") or p.get("id")), p.get("fullName", ""), pos


def box_owners(body: Mapping[str, Any], week: int) -> Owners:
    """Each team's roster that week, from an mBoxscore read."""
    out: Owners = {}
    for m in body.get("schedule", []):
        if m.get("matchupPeriodId") != week:
            continue
        for side in ("home", "away"):
            s = m.get(side) or {}
            for e in (s.get("rosterForCurrentScoringPeriod") or {}).get("entries", []):
                x = _entry(e)
                if x:
                    out[x[0]] = (str(s["teamId"]), x[1], x[2])
    return out


def league_owners(body: Mapping[str, Any]) -> Owners:
    """Rosters now, from the live league read (mRoster)."""
    out: Owners = {}
    for t in body.get("teams", []):
        for e in t.get("roster", {}).get("entries", []):
            x = _entry(e)
            if x:
                out[x[0]] = (str(t["id"]), x[1], x[2])
    return out


def draft_and_adds(tx_bodies: Iterable[Mapping[str, Any]]) -> tuple[dict[str, str], set[tuple]]:
    """Who drafted each player, and every executed add as (player, team, period)."""
    drafted: dict[str, str] = {}
    adds: set[tuple[str, str, int]] = set()
    for body in tx_bodies:
        for tx in body.get("transactions", []):
            if tx.get("status") != "EXECUTED":
                continue
            kind, period = tx.get("type"), int(tx.get("scoringPeriodId") or 0)
            for it in tx.get("items", []):
                pid, to = str(it.get("playerId")), str(it.get("toTeamId"))
                if kind == "DRAFT" and it.get("type") == "DRAFT":
                    drafted[pid] = to
                elif kind in ADD_TYPES and it.get("type") == "ADD":
                    adds.add((pid, to, period))
    return drafted, adds


def rebuild(
    timeline: list[tuple[int, Owners]], drafted: Mapping[str, str], adds: set[tuple]
) -> list[Move]:
    """Trade moves from rosters in week order (week 0: the draft)."""
    moves: list[Move] = []
    last: dict[str, tuple[int, str]] = {pid: (0, t) for pid, t in drafted.items()}
    for week, owners in sorted(timeline, key=lambda x: x[0]):
        for pid, (team, name, pos) in owners.items():
            prev = last.get(pid)
            last[pid] = (week, team)
            if prev is None or prev[1] == team:
                continue
            since, frm = prev
            if any((pid, team, p) in adds for p in range(since, week + 1)):
                continue  # picked up, not traded
            moves.append(Move(week, pid, short_name(name), pos, frm, team))
    return moves


def _num(t: str) -> tuple[int, str]:
    return (int(t), t) if t.lstrip("-").isdigit() else (1 << 30, t)


def trades(moves: Iterable[Move], season: int) -> list[dict[str, Any]]:
    """One trade per week and pair of teams, in the contract's shape (``sent``: what each
    side sent, same order as ``teams``)."""
    groups: dict[tuple[int, str, str], list[Move]] = defaultdict(list)
    for m in moves:
        a, b = sorted((m.frm, m.to), key=_num)
        groups[(m.week, a, b)].append(m)
    out = []
    for (week, a, b), ms in sorted(
        groups.items(), key=lambda kv: (kv[0][0], _num(kv[0][1]), _num(kv[0][2]))
    ):
        sent = [[m.name for m in ms if m.frm == a], [m.name for m in ms if m.frm == b]]
        out.append({"season": season, "week": week, "teams": [a, b], "sent": sent})
    return out


# ---------- managers ----------


def head_to_head(
    schedules: Iterable[tuple[int, list[dict[str, Any]]]], me: str, last_regular: int
) -> dict[str, list[dict[str, Any]]]:
    """Every decided regular-season game between the user and each team, oldest first.
    Playoff-period games are left out: the schedule read doesn't say which are the
    winners' bracket and which are consolation games."""
    out: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for season, schedule in schedules:
        for m in schedule:
            if m.get("winner") not in ("HOME", "AWAY", "TIE") or "away" not in m:
                continue
            if m["matchupPeriodId"] > last_regular:
                continue
            h, a = m["home"], m["away"]
            ids = (str(h["teamId"]), str(a["teamId"]))
            if me not in ids:
                continue
            mine, theirs = (h, a) if ids[0] == me else (a, h)
            won = m["winner"] == ("HOME" if mine is h else "AWAY")
            result = "T" if m["winner"] == "TIE" else ("W" if won else "L")
            out[str(theirs["teamId"])].append({
                "season": season, "week": m["matchupPeriodId"], "result": result,
                "mine": round(float(mine["totalPoints"]), 2),
                "theirs": round(float(theirs["totalPoints"]), 2),
            })  # fmt: skip
    for games in out.values():
        games.sort(key=lambda g: (g["season"], g["week"]))
    return out


def starters_per_position(settings: Mapping[str, Any]) -> dict[str, int]:
    counts = settings.get("rosterSettings", {}).get("lineupSlotCounts", {})
    return {pos: int(counts.get(str(slot), 0)) for slot, pos in START_SLOTS.items()
            if int(counts.get(str(slot), 0)) > 0}  # fmt: skip


def depth(
    rosters: Mapping[str, list[tuple[str, str]]],
    proj: Mapping[tuple[str, int], float],
    weeks: list[int],
    start: Mapping[str, int],
) -> dict[str, dict[str, float]]:
    """Round 9's depth: per position, each team's best ``start[pos]`` players' ESPN
    projections summed each week and averaged over ``weeks``. ``rosters``: team ->
    [(player id, position)]."""
    out: dict[str, dict[str, float]] = {}
    for pos, n in start.items():
        out[pos] = {}
        for team, players in rosters.items():
            per = []
            for w in weeks:
                vals = sorted(
                    (proj.get((pid, w), 0.0) for pid, p in players if p == pos), reverse=True
                )
                per.append(sum(vals[:n]))
            out[pos][team] = sum(per) / len(per) if per else 0.0
    return out


def weak_positions(dep: Mapping[str, Mapping[str, float]], team: str) -> list[dict[str, Any]]:
    """Positions where ``team`` is in the bottom three, with its gap to the league average."""
    out = []
    for pos, by_team in dep.items():
        order = sorted(by_team, key=lambda t: (by_team[t], _num(t)))
        if team in order[:3]:
            gap = by_team[team] - sum(by_team.values()) / len(by_team)
            if gap < 0:
                out.append({"position": pos, "gap": round(gap, 1)})
    return sorted(out, key=lambda w: w["gap"])


# ---------- the map ----------


@cache
def _spots() -> dict[str, dict[str, list[float]]]:
    data = json.loads(SPOTS_FILE.read_text())
    return {k: v for k, v in data.items() if not k.startswith("_")}


def spots_for(league_key: str | None, teams: Iterable[str]) -> dict[str, list[float]]:
    given = _spots().get(league_key or "", {})
    return {t: given[t] for t in teams if t in given}


def build_map(
    *,
    season: int,
    me: str,
    teams: Iterable[str],
    season_trades: list[dict[str, Any]],
    moves: list[Move],
    h2h: Mapping[str, list[dict[str, Any]]],
    dep: Mapping[str, Mapping[str, float]],
    league_key: str | None,
) -> dict[str, Any]:
    teams = list(teams)
    count = Counter(t for tr in season_trades for t in tr["teams"])
    pos_in: dict[str, Counter] = defaultdict(Counter)
    pos_out: dict[str, Counter] = defaultdict(Counter)
    for m in moves:
        pos_in[m.to][m.position] += 1
        pos_out[m.frm][m.position] += 1
    managers = {}
    for t in teams:
        if t == me:
            continue
        games = h2h.get(t, [])
        rec = Counter(g["result"] for g in games)
        managers[t] = {
            "vs_me": {"wins": rec["W"], "losses": rec["L"], "ties": rec["T"]},
            "games_vs_me": games,
            "trades": count[t],
            "positions_in": dict(pos_in[t]),
            "positions_out": dict(pos_out[t]),
            "weak_positions": weak_positions(dep, t),
        }
    return {"seasons": [season], "spots": spots_for(league_key, teams), "trades": season_trades,
            "managers": managers}  # fmt: skip


__all__ = [
    "Move", "box_owners", "build_map", "depth", "draft_and_adds", "head_to_head",
    "league_owners", "rebuild", "short_name", "spots_for", "starters_per_position", "trades",
    "weak_positions",
]  # fmt: skip
