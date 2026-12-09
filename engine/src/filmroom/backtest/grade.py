"""Grade start/sit calls on close pairs (DESIGN.md, decided Nov 12).

A decision is two players at the same position on the same fantasy team and
week. A method picks the one it scores higher; the pick is right when that
player outscored the other. Ties in actual points are dropped; a method that
scores both the same makes no pick. Methods are compared on the same pairs,
and what separates them is the pairs where they disagree.

Intervals resample whole weeks, because players in the same week (and game)
move together.
"""

from __future__ import annotations

import random
from collections.abc import Sequence
from dataclasses import dataclass

import polars as pl

from filmroom.pit import LeakageError

# Close calls (projections under 3 points apart): ESPN's projection is right
# 55% of the time in Luis's league (docs/research.md, Nov 12). A method above
# this on that many pairs is treated as a leak until shown otherwise.
PLAUSIBLE_CEILING = 0.65
PLAUSIBLE_MIN_N = 300
WEEK = ("season", "week")


def close_pairs(
    pw: pl.DataFrame,
    *,
    group: Sequence[str] = ("season", "week", "team_id", "position"),
    id_col: str = "espn_id",
    proj: str = "projected",
    positions: Sequence[str] = ("RB", "WR", "TE"),
    min_proj: float = 5.0,
    max_gap: float = 3.0,
) -> pl.DataFrame:
    """Same-position pairs, both projected at ``min_proj``+, at most ``max_gap`` apart.

    Columns other than the group keys come back twice, prefixed ``a_`` and ``b_``.
    """
    base = pw.filter(
        pl.col("position").is_in(list(positions))
        & (pl.col(proj) >= min_proj)
        & pl.col("actual").is_not_null()
    )
    keys = list(group)
    other = [c for c in base.columns if c not in keys]
    a = base.rename({c: f"a_{c}" for c in other})
    b = base.rename({c: f"b_{c}" for c in other})
    return (
        a.join(b, on=keys)
        .filter(pl.col(f"a_{id_col}") < pl.col(f"b_{id_col}"))
        .with_columns(gap=(pl.col(f"a_{proj}") - pl.col(f"b_{proj}")).abs())
        .filter((pl.col("gap") <= max_gap) & (pl.col("a_actual") != pl.col("b_actual")))
    )


def cross_pairs(
    pw: pl.DataFrame,
    *,
    group: Sequence[str] = ("season", "week"),
    proj: str = "projected",
    positions: Sequence[str] = ("RB", "WR", "TE"),
    min_proj: float = 5.0,
    max_gap: float = 3.0,
) -> pl.DataFrame:
    """Cross-position pairs: two players at different ``positions`` (an RB against a WR,
    and so on), both projected at ``min_proj``+, at most ``max_gap`` apart, ties dropped.

    Each side keeps its own position (``a_position``, ``b_position``); side ``a`` is the
    position listed first in ``positions``. Columns other than the group keys come back
    twice, prefixed ``a_`` and ``b_``, as in ``close_pairs``.
    """
    if "position" in group:
        raise ValueError("cross_pairs pairs different positions; leave position out of group")
    base = pw.filter(
        pl.col("position").is_in(list(positions))
        & (pl.col(proj) >= min_proj)
        & pl.col("actual").is_not_null()
    )
    keys = list(group)
    other = [c for c in base.columns if c not in keys]
    parts = []
    for i, pa in enumerate(positions):
        for pb in positions[i + 1 :]:
            a = base.filter(pl.col("position") == pa).rename({c: f"a_{c}" for c in other})
            b = base.filter(pl.col("position") == pb).rename({c: f"b_{c}" for c in other})
            parts.append(a.join(b, on=keys))
    return (
        pl.concat(parts)
        .with_columns(gap=(pl.col(f"a_{proj}") - pl.col(f"b_{proj}")).abs())
        .filter((pl.col("gap") <= max_gap) & (pl.col("a_actual") != pl.col("b_actual")))
    )


def with_pick(pairs: pl.DataFrame, name: str, score: str) -> pl.DataFrame:
    """Add ``{name}_right``: did the player with the higher ``score`` outscore the other?

    Null when the method scores both the same or is missing a score.
    """
    a, b = pl.col(f"a_{score}"), pl.col(f"b_{score}")
    a_won = pl.col("a_actual") > pl.col("b_actual")
    return pairs.with_columns(
        pl.when(a.is_null() | b.is_null() | (a == b))
        .then(None)
        .when(a > b)
        .then(a_won)
        .otherwise(~a_won)
        .alias(f"{name}_right")
    )


@dataclass(frozen=True)
class Rate:
    n: int
    rate: float
    lo: float
    hi: float

    def __str__(self) -> str:
        return f"{self.rate:5.1%} (95% CI {self.lo:.1%}-{self.hi:.1%}, n={self.n})"


def week_bootstrap(df: pl.DataFrame, hit: pl.Expr, *, B: int = 2000, seed: int = 7) -> Rate:
    """Share of rows where ``hit`` is true, with a 95% interval from resampling weeks."""
    agg = df.group_by(WEEK).agg(hits=hit.cast(pl.Int64).sum(), n=pl.len()).sort(WEEK)
    hits, ns = agg["hits"].to_list(), agg["n"].to_list()
    total = sum(ns)
    if total == 0:
        return Rate(0, float("nan"), float("nan"), float("nan"))
    rnd = random.Random(seed)
    idx = list(range(len(ns)))
    draws = []
    for _ in range(B):
        pick = rnd.choices(idx, k=len(idx))
        n = sum(ns[i] for i in pick)
        draws.append(sum(hits[i] for i in pick) / n if n else float("nan"))
    draws.sort()
    return Rate(total, sum(hits) / total, draws[int(0.025 * B)], draws[int(0.975 * B)])


def accuracy(pairs: pl.DataFrame, name: str, **kw) -> Rate:
    col = pl.col(f"{name}_right")
    return week_bootstrap(pairs.filter(col.is_not_null()), col, **kw)


@dataclass(frozen=True)
class Paired:
    n: int  # pairs where both methods pick
    first: Rate
    second: Rate
    disagree: int
    first_wins: Rate  # share of disagreements the first method got right
    points_per_disagreement: float  # first's pick minus second's pick, actual points


def paired(pairs: pl.DataFrame, first: str, second: str, **kw) -> Paired:
    r1, r2 = pl.col(f"{first}_right"), pl.col(f"{second}_right")
    both = pairs.filter(r1.is_not_null() & r2.is_not_null())
    dis = both.filter(r1 != r2)
    margin = (pl.col("a_actual") - pl.col("b_actual")).abs()
    gained = dis.select(pl.when(r1).then(margin).otherwise(-margin).mean()).item()
    return Paired(
        n=both.height,
        first=week_bootstrap(both, r1, **kw),
        second=week_bootstrap(both, r2, **kw),
        disagree=dis.height,
        first_wins=week_bootstrap(dis, r1, **kw),
        points_per_disagreement=float(gained) if gained is not None else float("nan"),
    )


def check_plausible(
    name: str, rate: Rate, *, ceiling: float = PLAUSIBLE_CEILING, min_n: int = PLAUSIBLE_MIN_N
) -> None:
    """Raise when a method looks too good on close calls to be honest."""
    if rate.n >= min_n and rate.rate > ceiling:
        raise LeakageError(
            f"{name}: {rate.rate:.1%} right on {rate.n} close calls; ESPN's projection gets about "
            f"55%. Treat this as a leak until the inputs' stamps are checked."
        )
