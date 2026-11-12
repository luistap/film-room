"""Point-in-time views: what was public at a call's lock time.

A backtest rebuilds each past call from the data that existed before its lock
(kickoff - 60 minutes; DESIGN.md, decided Nov 12). Every source registered
here must carry an ``available_at`` stamp (UTC, no gaps), and features may
read a source only through ``Snapshot.view``, which drops rows stamped after
the lock.

Two guards, so one wrong stamp can't leak an answer quietly:

1. Stamps. ``view`` returns only rows with ``available_at <= lock``. A source
   may get a named ``Allowance`` past the lock (closing lines settle at
   kickoff); every use is recorded and printed with the results.
2. Game clock. A source marked ``after_game`` describes games that were
   played (stats, snaps). Its rows must come from games that kicked off
   before the lock, checked against the schedule's kickoff column and not
   against the stamp. A mis-stamped stats file trips this guard.

A third check lives with the grading (``backtest.grade.check_plausible``):
results far better than any known projection are treated as a leak until
shown otherwise.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timedelta

import polars as pl

LOCK_BEFORE_KICKOFF = timedelta(minutes=60)


class LeakageError(RuntimeError):
    """A feature tried to use data that wasn't public at the lock time."""


@dataclass(frozen=True)
class Allowance:
    after_lock: timedelta
    why: str


@dataclass
class Source:
    df: pl.DataFrame
    allowance: Allowance | None = None
    after_game: bool = False


@dataclass
class Sources:
    _by_name: dict[str, Source] = field(default_factory=dict)

    def add(
        self,
        name: str,
        df: pl.DataFrame,
        *,
        allowance: Allowance | None = None,
        after_game: bool = False,
    ) -> None:
        if "available_at" not in df.columns:
            raise LeakageError(f"{name}: no available_at column; stamp it before registering")
        dtype = df.schema["available_at"]
        if not isinstance(dtype, pl.Datetime) or dtype.time_zone != "UTC":
            raise LeakageError(f"{name}: available_at must be a UTC datetime, got {dtype}")
        if df["available_at"].null_count():
            raise LeakageError(f"{name}: {df['available_at'].null_count()} rows have no stamp")
        if after_game and "kickoff" not in df.columns:
            raise LeakageError(f"{name}: after_game sources need the game's kickoff column")
        self._by_name[name] = Source(df, allowance, after_game)

    def at(self, lock: datetime) -> Snapshot:
        if lock.tzinfo is None:
            raise ValueError("lock must be timezone-aware")
        return Snapshot(self, lock)


@dataclass
class Snapshot:
    sources: Sources
    lock: datetime
    allowances_used: dict[str, Allowance] = field(default_factory=dict)

    def view(self, name: str) -> pl.DataFrame:
        src = self.sources._by_name[name]
        cutoff = self.lock + (src.allowance.after_lock if src.allowance else timedelta(0))
        out = src.df.filter(pl.col("available_at") <= cutoff)
        if src.allowance is not None and out.filter(pl.col("available_at") > self.lock).height:
            self.allowances_used[name] = src.allowance
        if src.after_game:
            late = out.filter(pl.col("kickoff") >= self.lock)
            if late.height:
                first = late.sort("kickoff").row(0, named=True)
                t = "%Y-%m-%d %H:%MZ"
                raise LeakageError(
                    f"{name}: {late.height} rows from games that had not kicked off by the lock "
                    f"{self.lock.strftime(t)} (first: game {first.get('game_id')} at "
                    f"{first['kickoff'].strftime(t)}, stamped {first['available_at'].strftime(t)})"
                )
        return out


def lock_for(kickoff: datetime) -> datetime:
    return kickoff - LOCK_BEFORE_KICKOFF
