"""ESPN's projection league-wide, season by season (2018 on).

Two uses:

1. The baseline for league-wide tests (DESIGN.md, proposed Nov 12): a pair is
   two RB, WR or TE at the same position in the same week, both projected 5+
   and under 3 points apart.
2. The backward half of the "were past projections recomputed?" check. A
   projection rebuilt after the game would know who got hurt, who broke a
   long one and who sat, so its close-call accuracy, error and correlation
   would jump in the seasons where that happened. Seasons that look like
   2025-26 (55% on close calls in Luis's league) are consistent with numbers
   frozen before kickoff. This rules out wholesale hindsight; it can't rule
   out small pre-kickoff touch-ups.
"""

from __future__ import annotations

from dataclasses import dataclass

import polars as pl

from filmroom.backtest import grade

PAIR_POSITIONS = ("RB", "WR", "TE")
SKILL = ("QB", "RB", "WR", "TE")


def league_pairs(pw: pl.DataFrame, max_gap: float = 3.0) -> pl.DataFrame:
    """League-wide close pairs: same season, week and position; both projected 5+;
    gap under ``max_gap`` (strictly, as in the in-league baseline)."""
    pairs = grade.close_pairs(
        pw, group=("season", "week", "position"), positions=PAIR_POSITIONS, max_gap=max_gap
    ).filter(pl.col("gap") < max_gap)
    return grade.with_pick(pairs, "espn", "projected")


@dataclass(frozen=True)
class SeasonRow:
    season: int
    weeks: int
    players: int  # skill player-weeks projected 5+
    mae: float
    corr: float
    beat: float  # share of those who outscored their projection
    close: grade.Rate  # higher projection outscored the other, gap < 3
    wide: grade.Rate  # gap 3-5


def by_season(pw: pl.DataFrame) -> list[SeasonRow]:
    out = []
    for season in sorted(pw["season"].unique().to_list()):
        s = pw.filter(pl.col("season") == season)
        live = s.filter(pl.col("position").is_in(SKILL) & (pl.col("projected") >= 5))
        err = live.select(
            mae=(pl.col("actual") - pl.col("projected")).abs().mean(),
            corr=pl.corr("projected", "actual"),
            beat=(pl.col("actual") > pl.col("projected")).mean(),
        ).row(0, named=True)
        close = league_pairs(s)
        wide = league_pairs(s, max_gap=5.0).filter(pl.col("gap") >= 3)
        out.append(
            SeasonRow(
                season=season,
                weeks=s.select("week").n_unique(),
                players=live.height,
                mae=err["mae"],
                corr=err["corr"],
                beat=err["beat"],
                close=grade.accuracy(close, "espn"),
                wide=grade.accuracy(wide, "espn"),
            )
        )
    return out


@dataclass(frozen=True)
class Agreement:
    compared: int
    identical: int
    max_abs_diff: float


def league_agreement(defaults: pl.DataFrame, league: pl.DataFrame) -> Agreement:
    """ESPN's default-league projection vs. the one in Luis's league box scores, for the
    same player and week. Equal numbers mean the league-wide history can stand in for
    his league's (same scoring, same frozen projection)."""
    both = defaults.select("season", "week", "espn_id", d="projected").join(
        league.select("season", "week", "espn_id", l="projected").unique(),
        on=["season", "week", "espn_id"],
    )
    both = both.filter(pl.col("d").is_not_null() & pl.col("l").is_not_null())
    diff = (pl.col("d") - pl.col("l")).abs()
    return Agreement(
        compared=both.height,
        identical=both.filter(diff < 0.005).height,
        max_abs_diff=float(both.select(diff.max()).item() or 0.0),
    )
