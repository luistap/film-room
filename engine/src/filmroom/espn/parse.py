"""Turn stored ESPN box scores into one row per rostered player and week."""

from __future__ import annotations

from typing import Any

import polars as pl

from filmroom.store import RawStore

# defaultPositionId and lineupSlotId follow espn-api's constants (DESIGN.md).
POSITIONS = {1: "QB", 2: "RB", 3: "WR", 4: "TE", 5: "K", 16: "D/ST"}
SLOTS = {0: "QB", 2: "RB", 4: "WR", 6: "TE", 23: "FLEX", 16: "D/ST", 17: "K", 20: "BE", 21: "IR"}
ACTUAL, PROJECTED = 0, 1  # statSourceId
SINGLE_WEEK = 1  # statSplitTypeId

SCHEMA = {
    "season": pl.Int32,
    "week": pl.Int32,
    "team_id": pl.Int32,
    "espn_id": pl.Int64,
    "name": pl.String,
    "position": pl.String,
    "slot": pl.String,
    "projected": pl.Float64,
    "actual": pl.Float64,
}


def player_weeks(body: dict[str, Any], season: int, week: int) -> list[dict[str, Any]]:
    rows = []
    for matchup in body.get("schedule", []):
        for side in ("home", "away"):
            team = matchup.get(side) or {}
            roster = team.get("rosterForCurrentScoringPeriod")
            if not roster:  # other weeks' matchups carry no roster
                continue
            for entry in roster.get("entries", []):
                player = entry["playerPoolEntry"]["player"]
                got: dict[int, float] = {}
                for s in player.get("stats", []):
                    if s.get("scoringPeriodId") == week and s.get("statSplitTypeId") == SINGLE_WEEK:
                        got[s.get("statSourceId")] = s.get("appliedTotal")
                rows.append(
                    {
                        "season": season,
                        "week": week,
                        "team_id": team["teamId"],
                        "espn_id": player["id"],
                        "name": player.get("fullName"),
                        "position": POSITIONS.get(player.get("defaultPositionId"), "?"),
                        "slot": SLOTS.get(
                            entry.get("lineupSlotId"), str(entry.get("lineupSlotId"))
                        ),
                        "projected": got.get(PROJECTED),
                        # No actual row means the player didn't play (bye, out).
                        "actual": got.get(ACTUAL, 0.0) if PROJECTED in got else got.get(ACTUAL),
                    }
                )
    return rows


def stored_player_weeks(store: RawStore) -> pl.DataFrame:
    """All stored box scores; the newest read of each season and week wins."""
    latest: dict[tuple[int, int], Any] = {}
    for rec in store.records("espn_boxscore", ok_only=True):
        latest[(rec.meta["season"], rec.meta["week"])] = rec
    rows = []
    for (season, week), rec in sorted(latest.items()):
        rows.extend(player_weeks(store.read_json(rec), season, week))
    return pl.DataFrame(rows, schema=SCHEMA)
