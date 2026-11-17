"""The scheduled job: snapshot game lines and ESPN's projections just before each lock.

Cron runs ``filmroom tick`` every 15 minutes (``ops/lab/crontab``). A tick owns the
window (start, start + 15 min], where start is the time rounded down to the quarter
hour, so each lock (kickoff - 60 min) falls in exactly one tick and is snapshotted
0-15 minutes before it, which is after inactives come out (kickoff - 90 min). An idle
tick prints nothing and calls nothing except, twice a day, the games.csv refresh
that keeps kickoff times current after flexes.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

import httpx
import polars as pl

from filmroom import nflverse
from filmroom.pit import LOCK_BEFORE_KICKOFF
from filmroom.schedule import EASTERN
from filmroom.store import RawStore

STEP = timedelta(minutes=15)
GAMES_MAX_AGE = timedelta(hours=12)
_EPOCH = datetime(2000, 1, 1, tzinfo=UTC)


def window(now: datetime, step: timedelta = STEP) -> tuple[datetime, datetime]:
    start = now - (now - _EPOCH) % step
    return start, start + step


def locks_due(games: pl.DataFrame, now: datetime, step: timedelta = STEP) -> pl.DataFrame:
    """Regular-season games whose lock falls in this tick's window: lock, game_id."""
    start, end = window(now, step)
    return (
        games.filter(pl.col("game_type") == "REG")
        .with_columns(lock=pl.col("kickoff") - LOCK_BEFORE_KICKOFF)
        .filter((pl.col("lock") > start) & (pl.col("lock") <= end))
        .select("lock", "game_id", "away", "home")
        .sort("lock", "game_id")
    )


def fresh_games(store: RawStore, now: datetime) -> tuple[pl.DataFrame, str | None]:
    """games.csv from the store, re-downloaded when the newest copy is over 12 hours old.

    A failed refresh falls back to the stored copy and returns a warning instead.
    """
    recs = list(store.records("nflverse_games_csv", ok_only=True))
    stale = not recs or now - datetime.fromisoformat(recs[-1].fetched_at) > GAMES_MAX_AGE
    warning = None
    if stale:
        try:
            nflverse.fetch_games(store)
        except httpx.HTTPError as e:
            if not recs:
                raise
            warning = f"games.csv refresh failed ({e}); using the copy from {recs[-1].fetched_at}"
    return nflverse.games(store), warning


def describe(due: pl.DataFrame) -> str:
    parts = []
    for (lock,), g in due.group_by("lock", maintain_order=True):
        et = (
            lock.astimezone(EASTERN)
            .strftime("%a %-I:%M%p ET")
            .replace("AM", "a")
            .replace("PM", "p")
        )
        games = ", ".join(f"{a}@{h}" for a, h in g.select("away", "home").iter_rows())
        parts.append(f"lock {et}: {games}")
    return "; ".join(parts)
