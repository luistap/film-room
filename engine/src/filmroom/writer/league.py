"""ESPN's league read for one week, parsed into the payload's teams, rosters and players.

The read (``read_week``) uses the same views as the week 11 fixture's source
(design/gen/scripts/espn_week_sample.py), so a stored read replays through ``parse``.
The league ID never leaves ``EspnLeague`` (the raw store records the URL with
``{league}``); nothing here prints a response.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from typing import Any

from filmroom.espn.client import EspnLeague
from filmroom.espn.defaults import PRO_TEAMS

KIND = "espn_league_week"
VIEWS = ("mTeam", "mRoster", "mMatchup", "mSettings", "mStandings")

SLOTS = {
    0: "QB",
    2: "RB",
    4: "WR",
    6: "TE",
    7: "OP",
    16: "D/ST",
    17: "K",
    20: "BE",
    21: "IR",
    23: "FLEX",
}
SLOT_ORDER = ["QB", "RB", "WR", "TE", "FLEX", "OP", "D/ST", "K", "BE", "IR"]
BENCH = ("BE", "IR")
POSITIONS = {1: "QB", 2: "RB", 3: "WR", 4: "TE", 5: "K", 16: "D/ST"}
STATUS = {
    "ACTIVE": "active",
    "NORMAL": "active",
    "QUESTIONABLE": "questionable",
    "DOUBTFUL": "doubtful",
    "OUT": "out",
    "INJURY_RESERVE": "injured_reserve",
    "SUSPENSION": "suspended",
}
SUFFIXES = {"Jr.", "Sr.", "II", "III", "IV", "V"}
ACTUAL, PROJECTED = 0, 1  # statSourceId


def read_week(league: EspnLeague, season: int, week: int) -> Any:
    """Teams, members, rosters with this week's projections and points, the schedule,
    settings and standings. Stored in the league client's raw store."""
    params = [("view", v) for v in VIEWS] + [("scoringPeriodId", str(week))]
    return league.get(season, params, KIND, {"week": week})


PREVIEW_VIEWS = ("mTeam", "mSettings")


def read_preview(league: EspnLeague, season: int) -> Any:
    """The league's name and teams, for the add-a-league preview (a client with no store
    keeps nothing of a league that may never be saved)."""
    return league.get(season, [("view", v) for v in PREVIEW_VIEWS], "espn_preview", {})


def preview(body: dict[str, Any]) -> dict[str, Any]:
    """What the app shows before you save a league: its name and each team (id, name,
    abbreviation, manager, ESPN's logo unless it is an upload, record), in ESPN's order."""
    members = {
        m["id"]: f"{m.get('firstName', '')} {m.get('lastName', '')}".strip()
        or m.get("displayName", "")
        for m in body.get("members", [])
    }
    teams = []
    for t in sorted(body.get("teams", []), key=lambda t: t["id"]):
        rec = (t.get("record") or {}).get("overall") or {}
        owner = t.get("primaryOwner") or (t.get("owners") or [None])[0]
        name = t.get("name") or f"{t.get('location', '')} {t.get('nickname', '')}"
        teams.append({
            "id": str(t["id"]),
            "name": name.strip(),
            "abbrev": (t.get("abbrev") or "").strip(),
            "manager": members.get(owner, ""),
            "logo": None if t.get("logoType") == "CUSTOM_UPLOAD" else t.get("logo"),
            "record": {k: rec.get(k, 0) for k in ("wins", "losses", "ties")},
        })  # fmt: skip
    return {"name": body["settings"]["name"], "teams": teams}


def team_of(body: dict[str, Any], swid: str) -> str | None:
    """The team a signed-in fan owns in this league (ESPN lists each team's owners by
    SWID), or None when the fan has no team here."""
    me = swid.upper()
    for t in body.get("teams", []):
        owners = [str(o).upper() for o in (t.get("owners") or [])]
        if me in owners or str(t.get("primaryOwner") or "").upper() == me:
            return str(t["id"])
    return None


@dataclass
class League:
    name: str
    season: int
    week: int
    scoring: str
    regular_season_weeks: int
    playoff_weeks: int
    teams: dict[str, dict[str, Any]]
    rosters: dict[str, list[dict[str, str]]]  # team id -> slots in lineup order
    players: dict[str, dict[str, Any]]  # every rostered player, by ESPN id
    schedule: list[dict[str, Any]]
    warnings: list[str] = field(default_factory=list)

    def opponent(self, team: str) -> str:
        for m in self.schedule:
            if m["matchupPeriodId"] != self.week or "away" not in m:
                continue
            home, away = str(m["home"]["teamId"]), str(m["away"]["teamId"])
            if team in (home, away):
                return away if team == home else home
        raise LookupError(f"team {team} has no matchup in week {self.week}")

    def season_results(self, team: str) -> list[dict[str, Any]]:
        """The team's finished weeks before this one, oldest first."""
        out = []
        for m in sorted(self.schedule, key=lambda m: m["matchupPeriodId"]):
            if m["matchupPeriodId"] >= self.week or "away" not in m:
                continue
            if m.get("winner") not in ("HOME", "AWAY", "TIE"):
                continue
            sides = (m["home"], m["away"])
            if int(team) not in (s["teamId"] for s in sides):
                continue
            me, them = sides if sides[0]["teamId"] == int(team) else sides[::-1]
            out.append(
                {
                    "week": m["matchupPeriodId"],
                    "opponent": str(them["teamId"]),
                    "mine": r2(me["totalPoints"]),
                    "theirs": r2(them["totalPoints"]),
                }
            )
        return out


def r2(x: float) -> float:
    return round(float(x), 2)


def scoring_label(settings: dict[str, Any]) -> str:
    """PPR, Half PPR or Standard, from the points per reception (stat 53)."""
    items = settings.get("scoringSettings", {}).get("scoringItems", [])
    rec = next((i.get("points", 0) for i in items if i.get("statId") == 53), 0)
    return {1.0: "PPR", 0.5: "Half PPR", 0.0: "Standard"}.get(float(rec), f"{rec:g} PPR")


def _last_name(name: str) -> str:
    return next((w for w in reversed(name.split()) if w not in SUFFIXES), name)


def _results(schedule: list[dict[str, Any]], week: int) -> dict[int, list[tuple[int, str]]]:
    out: dict[int, list[tuple[int, str]]] = {}
    for m in schedule:
        if m["matchupPeriodId"] >= week or "away" not in m:
            continue
        if m.get("winner") not in ("HOME", "AWAY", "TIE"):
            continue
        for side in ("home", "away"):
            r = "T" if m["winner"] == "TIE" else ("W" if m["winner"] == side.upper() else "L")
            out.setdefault(m[side]["teamId"], []).append((m["matchupPeriodId"], r))
    return out


def parse(body: dict[str, Any], season: int, week: int) -> League:
    settings = body["settings"]
    sched = settings["scheduleSettings"]
    members = {
        m["id"]: f"{m.get('firstName', '')} {m.get('lastName', '')}".strip()
        for m in body.get("members", [])
    }
    results = _results(body["schedule"], week)
    teams: dict[str, dict[str, Any]] = {}
    rosters: dict[str, list[dict[str, str]]] = {}
    players: dict[str, dict[str, Any]] = {}
    warnings: list[str] = []
    for t in body["teams"]:
        tid = str(t["id"])
        rec = t["record"]["overall"]
        owner = t.get("primaryOwner") or (t.get("owners") or [None])[0]
        teams[tid] = {
            "id": tid,
            "name": t["name"].strip(),
            "abbrev": t["abbrev"].strip(),
            "manager": members.get(owner, ""),
            # uploaded logos need a login (401), so the app draws a monogram
            "logo": None if t.get("logoType") == "CUSTOM_UPLOAD" else t.get("logo"),
            "record": {"wins": rec["wins"], "losses": rec["losses"], "ties": rec["ties"]},
            "seed": t.get("playoffSeed") or 0,
            "points_for": r2(rec["pointsFor"]),
            "points_against": r2(rec["pointsAgainst"]),
            "last_five": "".join(r for _, r in sorted(results.get(t["id"], []))[-5:]),
        }
        entries = []
        for e in t.get("roster", {}).get("entries", []):
            p = e["playerPoolEntry"]["player"]
            pos = POSITIONS.get(p.get("defaultPositionId"))
            slot = SLOTS.get(e["lineupSlotId"])
            if pos is None or slot is None:
                warnings.append(
                    f"team {tid}: skipped a player (position id {p.get('defaultPositionId')}, "
                    f"slot id {e['lineupSlotId']})"
                )
                continue
            pid = str(p["id"])
            stats = {
                (s.get("statSourceId"), s.get("scoringPeriodId")): s.get("appliedTotal")
                for s in p.get("stats", [])
            }
            proj, score = stats.get((PROJECTED, week)), stats.get((ACTUAL, week))
            nfl = PRO_TEAMS.get(p.get("proTeamId"), "FA")
            players[pid] = {
                "id": pid,
                "name": p["fullName"],
                "short_name": "",
                "position": pos,
                "nfl_team": nfl,
                "headshot": headshot(pid, pos, nfl),
                "fantasy_team": tid,
                "fantasy_slot": slot,
                "status": STATUS.get(p.get("injuryStatus") or "ACTIVE", "active"),
                "game": None,
                "projection": {"espn": None if proj is None else r2(proj), "sleeper": None},
                "score": None if score is None else r2(score),
            }
            entries.append({"slot": slot, "player": pid})
        entries.sort(key=lambda s: SLOT_ORDER.index(s["slot"]))
        rosters[tid] = entries
        # short names: the last name, or the first name when two on this roster share it
        lasts = [_last_name(players[s["player"]]["name"]) for s in entries]
        for s in entries:
            p = players[s["player"]]
            if p["position"] == "D/ST":
                p["short_name"] = p["name"].replace(" D/ST", "")
            else:
                ln = _last_name(p["name"])
                p["short_name"] = p["name"].split()[0] if lasts.count(ln) > 1 else ln
    playoff_teams = sched.get("playoffTeamCount") or 0
    return League(
        name=settings["name"],
        season=season,
        week=week,
        scoring=scoring_label(settings),
        regular_season_weeks=sched["matchupPeriodCount"],
        playoff_weeks=(
            math.ceil(math.log2(playoff_teams)) * sched.get("playoffMatchupPeriodLength", 1)
            if playoff_teams > 1
            else 0
        ),
        teams=teams,
        rosters=rosters,
        players=players,
        schedule=body["schedule"],
        warnings=warnings,
    )


def headshot(pid: str, position: str, nfl: str) -> str | None:
    if position == "D/ST":
        if nfl == "FA":
            return None
        # nflverse codes: la.png is the Rams' full-color logo (lar.png is one-color)
        return f"https://a.espncdn.com/i/teamlogos/nfl/500/{nfl.lower()}.png"
    return f"https://a.espncdn.com/i/headshots/nfl/players/full/{pid}.png"


__all__ = ["BENCH", "KIND", "League", "SLOT_ORDER", "parse", "read_week", "scoring_label"]
