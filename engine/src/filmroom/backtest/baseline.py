"""Baselines in Luis's league: ESPN's projection vs. a point-in-time trailing average.

``league_baseline`` reproduces the Nov 12 numbers in docs/research.md from the
engine's own ESPN store. ``trailing_vs_espn`` rebuilds a trailing four-game
average for each close pair at that pair's lock time (the earlier of the two
players' kickoffs, minus 60 minutes), reading nflverse stats only through
``filmroom.pit``.
"""

from __future__ import annotations

from datetime import timedelta

import polars as pl

from filmroom import nflverse
from filmroom.backtest import grade
from filmroom.pit import LeakageError, Sources

SKILL = ("QB", "RB", "WR", "TE")
GAP_BUCKETS = ((0, 1), (1, 2), (2, 3), (3, 5))


def beat_projection(pw: pl.DataFrame, min_proj: float = 3.0) -> pl.DataFrame:
    live = pw.filter(pl.col("position").is_in(SKILL) & (pl.col("projected") >= min_proj))
    diff = pl.col("actual") - pl.col("projected")
    by_pos = live.group_by("position").agg(
        n=pl.len(), beat=(diff > 0).mean(), mean_diff=diff.mean(), median_diff=diff.median()
    )
    total = live.select(
        position=pl.lit("ALL"),
        n=pl.len(),
        beat=(diff > 0).mean(),
        mean_diff=diff.mean(),
        median_diff=diff.median(),
    )
    order = {p: i for i, p in enumerate((*SKILL, "ALL"))}
    out = pl.concat([by_pos, total], how="vertical_relaxed")
    return out.sort(pl.col("position").replace_strict(order, return_dtype=pl.Int32))


def league_baseline(pw: pl.DataFrame) -> list[str]:
    lines = []
    weeks = pw.select("season", "week").unique().height
    bp = beat_projection(pw)
    lines.append(
        f"player-weeks projected 3+: {bp.filter(pl.col('position') == 'ALL')['n'][0]} "
        f"({weeks} weeks)"
    )
    for r in bp.iter_rows(named=True):
        lines.append(
            f"  {r['position']:3} n={r['n']:5}  beat projection {r['beat']:5.1%}  "
            f"mean actual-proj {r['mean_diff']:+5.2f}  median {r['median_diff']:+5.2f}"
        )
    pairs = grade.with_pick(grade.close_pairs(pw, max_gap=5.0), "espn", "projected")
    lines.append("close same-position pairs (RB/WR/TE, both projected 5+, same team and week):")
    for lo, hi in (*GAP_BUCKETS, (0, 3)):
        top = (pl.col("gap") <= hi) if hi == 5 else (pl.col("gap") < hi)
        sel = pairs.filter((pl.col("gap") >= lo) & top)
        lines.append(
            f"  gap {lo}-{hi}: higher ESPN projection outscored {grade.accuracy(sel, 'espn')}"
        )
    return lines


def player_games(pw: pl.DataFrame, rosters: pl.DataFrame, games: pl.DataFrame) -> pl.DataFrame:
    """Attach the nflverse player ID, NFL team, kickoff and lock to ESPN player-weeks."""
    ids = (
        rosters.select(
            "season",
            "week",
            "team",
            "gsis_id",
            espn_id=pl.col("espn_id").cast(pl.Int64, strict=False),
        )
        .filter(pl.col("espn_id").is_not_null())
        .unique(["season", "week", "espn_id"])
    )
    tg = nflverse.team_games(games).select("season", "week", "team", "kickoff")
    return (
        pw.join(ids, on=["season", "week", "espn_id"], how="left")
        .join(tg, on=["season", "week", "team"], how="left")
        .with_columns(lock=pl.col("kickoff") - timedelta(minutes=60))
    )


def trailing_average(
    stats: pl.DataFrame, season: int, n: int = 4, min_games: int = 3
) -> pl.DataFrame:
    """Mean PPR points over each player's last ``n`` regular-season games this season."""
    return (
        stats.filter((pl.col("season") == season) & (pl.col("season_type") == "REG"))
        .sort("kickoff", descending=True)
        .group_by("player_id")
        .agg(pl.col("fantasy_points_ppr").head(n).alias("pts"))
        .filter(pl.col("pts").list.len() >= min_games)
        .select(gsis_id="player_id", trail=pl.col("pts").list.mean())
    )


def trailing_vs_espn(
    pw: pl.DataFrame, sources: Sources, rosters: pl.DataFrame, games: pl.DataFrame
) -> tuple[pl.DataFrame, set[str]]:
    """Close pairs (gap < 3) scored by ESPN and by the trailing average at each pair's lock."""
    pg = player_games(pw, rosters, games)
    pairs = grade.close_pairs(pg, max_gap=3.0).filter(
        (pl.col("gap") < 3)
        & pl.col("a_lock").is_not_null()
        & pl.col("b_lock").is_not_null()
        & pl.col("a_gsis_id").is_not_null()
        & pl.col("b_gsis_id").is_not_null()
    )
    pairs = pairs.with_columns(lock=pl.min_horizontal("a_lock", "b_lock"))
    parts, allowances = [], set()
    for (lock,), grp in pairs.group_by(["lock"], maintain_order=True):
        snap = sources.at(lock)
        stats = snap.view("stats")
        allowances |= set(snap.allowances_used)
        for season in grp["season"].unique().to_list():
            t = trailing_average(stats, season)
            g = grp.filter(pl.col("season") == season)
            g = g.join(
                t.rename({"gsis_id": "a_gsis_id", "trail": "a_trail"}), on="a_gsis_id", how="left"
            )
            g = g.join(
                t.rename({"gsis_id": "b_gsis_id", "trail": "b_trail"}), on="b_gsis_id", how="left"
            )
            parts.append(g)
    scored = pl.concat(parts, how="vertical_relaxed") if parts else pairs
    scored = grade.with_pick(scored, "espn", "projected")
    scored = grade.with_pick(scored, "trail", "trail")
    return scored, allowances


def stats_source(
    stats: pl.DataFrame, games: pl.DataFrame, *, misstamp: bool = False
) -> pl.DataFrame:
    """Stamped stats. ``misstamp`` reproduces a classic bug (stamping a game's stats a day
    before kickoff, as if they were a preview) for the leakage check."""
    df = nflverse.stamp_stats(stats, games)
    if misstamp:
        df = df.with_columns(available_at=pl.col("kickoff") - timedelta(days=1))
    return df


def planted_leak(scored: pl.DataFrame, noise: float = 3.0, seed: int = 11) -> pl.DataFrame:
    """A feature built from this week's actual points plus noise: a leak by construction."""
    rng = pl.Series(range(scored.height)).shuffle(seed=seed)
    jitter = ((rng.cast(pl.Float64) / max(scored.height - 1, 1)) - 0.5) * 2 * noise
    return grade.with_pick(
        scored.with_columns(a_leak=pl.col("a_actual") + jitter, b_leak=pl.col("b_actual") - jitter),
        "leak",
        "leak",
    )


def leakcheck(
    pw: pl.DataFrame, stats: pl.DataFrame, rosters: pl.DataFrame, games: pl.DataFrame
) -> list[tuple[str, bool, str]]:
    """DESIGN.md check 3: deliberately leaky backtests must be caught.

    Returns (name, caught, message) for each planted leak.
    """
    out = []
    bad = Sources()
    bad.add("stats", stats_source(stats, games, misstamp=True), after_game=True)
    try:
        trailing_vs_espn(pw, bad, rosters, games)
        out.append(("stats stamped before kickoff", False, "no alarm"))
    except LeakageError as e:
        out.append(("stats stamped before kickoff", True, str(e)))

    good = Sources()
    good.add("stats", stats_source(stats, games), after_game=True)
    scored, _ = trailing_vs_espn(pw, good, rosters, games)
    leak = planted_leak(scored)
    try:
        grade.check_plausible("this week's points + noise", grade.accuracy(leak, "leak"))
        out.append(("feature built from this week's points", False, "no alarm"))
    except LeakageError as e:
        out.append(("feature built from this week's points", True, str(e)))
    return out
