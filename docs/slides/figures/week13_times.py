"""The times on "A week at a glance: week 13" (Luis, Dec 4; the final deck's page 3), in Central
time as the app shows them.

    cd engine && uv run python ../docs/slides/figures/week13_times.py \
        > ../docs/slides/figures/week13_times.txt

Kickoffs come from the nflverse schedule; each lock is an hour before its kickoff
(`pit.LOCK_BEFORE_KICKOFF`); grading is `receipts.grade_at`, the first Tuesday 4 PM CT after the
week's last game. The rest of the slide comes from the code: the hourly writer
(`writer/run.py` `due`), the worker every quarter hour and the line reads at 9a, 1p, 5p and 9p
CT (`engine/railway-job`), and week 13 opening at midnight after week 12's last game ends
(`writer/run.py`). Reads the gitignored data/ store (`uv run filmroom nflverse pull`).
"""

from __future__ import annotations

import polars as pl

from filmroom import nflverse
from filmroom.cli import nflverse_store
from filmroom.pit import LOCK_BEFORE_KICKOFF
from filmroom.writer import receipts
from filmroom.writer.calls import CENTRAL

SEASON, WEEK = 2026, 13


def main() -> None:
    games = nflverse.games(nflverse_store()).filter(
        (pl.col("season") == SEASON) & (pl.col("week") == WEEK) & (pl.col("game_type") == "REG")
    )
    print(f"{SEASON} week {WEEK}: {games.height} games, Central time")
    for kickoff, n in games.group_by("kickoff").agg(pl.len()).sort("kickoff").iter_rows():
        k = kickoff.astimezone(CENTRAL)
        lock = (kickoff - LOCK_BEFORE_KICKOFF).astimezone(CENTRAL)
        print(f"  {k:%a %b %d %-I:%M %p} kickoff ({n} game{'s' * (n != 1)}), lock {lock:%-I:%M %p}")
    graded = receipts.grade_at(games["kickoff"].max()).astimezone(CENTRAL)
    print(f"graded {graded:%a %b %d %-I:%M %p}")


if __name__ == "__main__":
    main()
