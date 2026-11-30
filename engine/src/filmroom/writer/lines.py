"""Each game's line over the week, from the Odds API snapshots the scheduled job takes.

The job (``filmroom odds lines`` four times a day, plus every game's line 0-15 minutes
before its lock) saves every upcoming game's spreads and totals. A line is the median
across books, as the week 11 fixture's builder took it.
"""

from __future__ import annotations

import statistics
from datetime import datetime, timedelta
from typing import Any

from filmroom.store import RawStore, iso_z
from filmroom.teams import ODDS_API_NAMES
from filmroom.writer.rule import Reading, expected_close_implied, expected_close_spread

KIND = "game_odds"


def snapshots(store: RawStore, start: datetime, end: datetime) -> list[tuple[datetime, list]]:
    """Stored game-line snapshots taken in [start, end], oldest first."""
    out = []
    for rec in store.records(KIND, ok_only=True):
        t = datetime.fromisoformat(rec.fetched_at.replace("Z", "+00:00"))
        if start <= t <= end:
            body = store.read_json(rec)
            out.append((t, body["data"] if isinstance(body, dict) and "data" in body else body))
    return sorted(out, key=lambda x: x[0])


def line_of(t: datetime, events: list, home: str, away: str) -> dict[str, Any] | None:
    """The median spread (home; negative = home favored) and total across books."""
    ev = next(
        (
            e
            for e in events
            if e.get("home_team") == ODDS_API_NAMES.get(home)
            and e.get("away_team") == ODDS_API_NAMES.get(away)
        ),
        None,
    )
    if ev is None or not ev.get("bookmakers"):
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
    return {
        "at": iso_z(t),
        "spread_home": sp,
        "total": tot,
        "implied_home": round(tot / 2 - sp / 2, 2),
        "implied_away": round(tot / 2 + sp / 2, 2),
        "books": len(ev["bookmakers"]),
    }


def history(snaps: list[tuple[datetime, list]], home: str, away: str) -> list[dict[str, Any]]:
    return [x for x in (line_of(t, ev, home, away) for t, ev in snaps) if x]


def _at(line: dict[str, Any]) -> datetime:
    return datetime.fromisoformat(line["at"].replace("Z", "+00:00"))


def team_side(line: dict[str, Any], game: dict[str, Any], team: str) -> dict[str, float]:
    """The team's implied total, spread (positive = favored, as ``explore.team_lines``) and
    its opponent's implied total."""
    home = game["home"] == team
    return {
        "implied": line["implied_home"] if home else line["implied_away"],
        "spread": -line["spread_home"] if home else line["spread_home"],
        "opp_implied": line["implied_away"] if home else line["implied_home"],
    }


def readings(
    game: dict[str, Any], team: str, own_lock: datetime, now: datetime, *, opening: bool = True
) -> dict[str, Reading]:
    """The rule's line inputs for a player of ``team``: the line as of his own lock (the
    newest snapshot at or before it, or before now if earlier), public at that lock; and
    the opening line (the week's first snapshot) as the close it predicts, public when it
    was taken. ``opening=False`` leaves the opening line out (accounts other than Luis's,
    Nov 30: its map was fit on AusSportsBetting's personal-use file)."""
    hist = game["line_history"]
    cut = min(now, own_lock)
    before = [ln for ln in hist if _at(ln) <= cut]
    out: dict[str, Reading] = {}
    if before:
        side = team_side(before[-1], game, team)
        out.update({k: Reading(v, own_lock) for k, v in side.items()})
    if hist and opening:
        first = hist[0]
        side = team_side(first, game, team)
        t = _at(first)
        out["implied_open"] = Reading(expected_close_implied(side["implied"]), t)
        out["spread_open"] = Reading(expected_close_spread(side["spread"]), t)
        out["opp_implied_open"] = Reading(expected_close_implied(side["opp_implied"]), t)
    return out


def week_start(first_kickoff: datetime, tz) -> datetime:
    """Midnight local time on the Tuesday on or before the week's first kickoff (the line
    page's hour 0 in round 18)."""
    local = first_kickoff.astimezone(tz)
    days_back = (local.weekday() - 1) % 7  # Monday 0, Tuesday 1
    day = (local - timedelta(days=days_back)).date()
    return datetime(day.year, day.month, day.day, tzinfo=tz)


__all__ = ["KIND", "history", "line_of", "readings", "snapshots", "team_side", "week_start"]
