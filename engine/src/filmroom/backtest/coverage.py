"""Coverage, route and target-location matchups: a screen on the fit seasons only.

Luis asked (Nov 17) whether how a defense covers, and where it gives up points, should
move the call. Published work says matchup stats add little beyond the betting line and
that receivers' man/zone splits barely persist (docs/edge-research.md §1.11). This
screen measures both in our harness before anything spends the 2022-2024 check seasons
(edge-research §3.6 rule 2).

Data: nflverse play-by-play plus NGS participation (``defense_man_zone_type``,
``defense_coverage_type``, the targeted receiver's ``route``, ``was_pressure``).
Participation is published after the season. Stamped kickoff + 1 day here, it stands
in for a paid charting feed that would have it the day after the game (named
allowance below). Play-by-play location and depth are free in-season.

Features, each from earlier weeks of the same season, read at the week's first lock:

- ``cov_pts``: how this defense's man/zone mix changes the player's expected points
  per team dropback, from his own target share and points per target against man and
  against zone (each shrunk toward his overall rate), times his projection.
- ``route_pts``: the defense's points per target allowed on each route type, relative
  to its overall allowance, weighted by the player's own target mix by route.
- ``loc_pts``: the same over a target-location grid (left/middle/right x short/deep).
- ``man_rel``: the defense's man rate minus the league's (shrunk).
- ``press_rel``: the defense's pressure rate minus the league's (QB).

The screen: ESPN's miss on each feature, holding the projection and the team implied
total fixed, by position, 2018-2021 only, with Benjamini-Hochberg at q = 0.10 across
every slope tested. Plus split-half reliability: does a player's man-vs-zone split, or
a defense's man rate or route allowance, in weeks 1-9 predict weeks 10-18?
"""

from __future__ import annotations

import math
from collections.abc import Sequence

import polars as pl

from filmroom import nflverse
from filmroom.backtest.explore import FIT, WEEK, centered, ols
from filmroom.pit import Sources

PBP_COLS = [
    "game_id", "play_id", "season", "week", "season_type", "posteam", "defteam", "pass",
    "receiver_player_id", "complete_pass", "yards_gained", "pass_touchdown", "air_yards",
    "pass_location",
]  # fmt: skip
PART_COLS = [
    "nflverse_game_id", "play_id", "defense_man_zone_type", "defense_coverage_type", "route",
    "was_pressure",
]  # fmt: skip
DEEP = 15  # air yards
K_SHARE = 40.0  # dropbacks: a player's split share counts n / (n + 40)
K_PPT = 8.0  # targets: a player's split points per target
K_MAN = 60.0  # dropbacks: a defense's man rate
K_CELL = 15.0  # targets: a defense's allowance on one route or cell
K_ALL = 30.0  # targets: a defense's overall allowance
ALLOWANCE_WHY = (
    "NGS participation is published after the season; stamped kickoff + 1 day it stands "
    "in for a paid charting feed (FTN, PFF, Fantasy Points Data)"
)


def plays(pbp: pl.DataFrame, part: pl.DataFrame, g: pl.DataFrame) -> pl.DataFrame:
    """Regular-season dropbacks with coverage, route, location and PPR per target,
    stamped like stats (kickoff + 1 day)."""
    part = part.rename({"nflverse_game_id": "game_id"}).with_columns(
        pl.col("play_id").cast(pl.Int64)
    )
    p = (
        pbp.filter((pl.col("season_type") == "REG") & (pl.col("pass") == 1))
        .with_columns(pl.col("play_id").cast(pl.Int64))
        .join(part, on=["game_id", "play_id"], how="left")
    )
    route = pl.col("route").str.strip_chars()
    p = p.with_columns(
        pl.col("season").cast(pl.Int64),
        pl.col("week").cast(pl.Int64),
        man=pl.when(pl.col("defense_man_zone_type") == "MAN_COVERAGE")
        .then(1.0)
        .when(pl.col("defense_man_zone_type") == "ZONE_COVERAGE")
        .then(0.0),
        route=pl.when(route.str.len_chars() > 0).then(route),
        cell=pl.when(
            pl.col("pass_location").is_not_null() & pl.col("air_yards").is_not_null()
        ).then(
            pl.col("pass_location")
            + pl.when(pl.col("air_yards") >= DEEP).then(pl.lit(" deep")).otherwise(pl.lit(" short"))
        ),
        target=pl.col("receiver_player_id").is_not_null(),
        ppr=pl.col("complete_pass").fill_null(0) * (1 + 0.1 * pl.col("yards_gained").fill_null(0))
        + 6 * pl.col("pass_touchdown").fill_null(0),
        pressure=pl.col("was_pressure").cast(pl.Float64),
    )
    return nflverse.stamp_stats(p, g)


def _shrink_to(x: pl.Expr, n: pl.Expr, prior: pl.Expr, k: float) -> pl.Expr:
    return (x * n + prior * k) / (n + k)


Mix = tuple[str, pl.DataFrame, pl.DataFrame]  # (column, player mix, defense allowance)


def week_features(prior: pl.DataFrame) -> tuple[pl.DataFrame, pl.DataFrame, list[Mix], float]:
    """From earlier games: per player (coverage profile, route and cell mixes), per
    defense (man rate, pressure, route and cell allowance) and league rates."""
    lg_man = prior["man"].mean()
    lg_press = prior["pressure"].mean()
    tg = prior.filter(pl.col("target"))
    lg_ppt = tg["ppr"].mean()

    # offense dropbacks by coverage, per team-game
    team_g = prior.group_by("posteam", "game_id").agg(
        drop=pl.len(),
        drop_man=(pl.col("man") == 1).sum(),
        drop_zone=(pl.col("man") == 0).sum(),
    )
    pg = (
        tg.group_by("receiver_player_id", "posteam", "game_id")
        .agg(
            t=pl.len(),
            t_man=(pl.col("man") == 1).sum(),
            t_zone=(pl.col("man") == 0).sum(),
            p=pl.col("ppr").sum(),
            p_man=pl.col("ppr").filter(pl.col("man") == 1).sum(),
            p_zone=pl.col("ppr").filter(pl.col("man") == 0).sum(),
        )
        .join(team_g, on=["posteam", "game_id"])
    )
    pl_ = pg.group_by(player_id="receiver_player_id").agg(
        pl.all().exclude("posteam", "game_id", "receiver_player_id").sum()
    )
    share = pl.col("t") / pl.col("drop")
    ppt = pl.col("p") / pl.col("t")
    pl_ = pl_.with_columns(
        sm=_shrink_to(pl.col("t_man") / pl.col("drop_man"), pl.col("drop_man"), share, K_SHARE),
        sz=_shrink_to(pl.col("t_zone") / pl.col("drop_zone"), pl.col("drop_zone"), share, K_SHARE),
        pm=_shrink_to(pl.col("p_man") / pl.col("t_man"), pl.col("t_man"), ppt, K_PPT),
        pz=_shrink_to(pl.col("p_zone") / pl.col("t_zone"), pl.col("t_zone"), ppt, K_PPT),
    ).with_columns(
        e_man=pl.col("sm").fill_nan(None).fill_null(share)
        * pl.col("pm").fill_nan(None).fill_null(ppt),
        e_zone=pl.col("sz").fill_nan(None).fill_null(share)
        * pl.col("pz").fill_nan(None).fill_null(ppt),
    )
    player = pl_.select("player_id", "e_man", "e_zone", targets="t")

    # defense man rate and pressure
    cov = prior.filter(pl.col("man").is_not_null())
    d_man = cov.group_by(defense="defteam").agg(n=pl.len(), m=pl.col("man").mean())
    d_man = d_man.select("defense", m_d=_shrink_to(pl.col("m"), pl.col("n"), pl.lit(lg_man), K_MAN))
    pr = prior.filter(pl.col("pressure").is_not_null())
    d_pr = pr.group_by(defense="defteam").agg(n=pl.len(), r=pl.col("pressure").mean())
    d_pr = d_pr.select(
        "defense",
        press_rel=_shrink_to(pl.col("r"), pl.col("n"), pl.lit(lg_press), K_MAN) - lg_press,
    )
    d_all = tg.group_by(defense="defteam").agg(n=pl.len(), r=pl.col("ppr").mean())
    d_all = d_all.select(
        "defense", a_all=_shrink_to(pl.col("r"), pl.col("n"), pl.lit(lg_ppt), K_ALL) / lg_ppt
    )
    defense = d_man.join(d_pr, on="defense", how="full", coalesce=True).join(
        d_all, on="defense", how="full", coalesce=True
    )

    # route and cell: player mixes and defense allowances (relative to the league's rate there)
    mixes: list[Mix] = []
    for col in ("route", "cell"):
        t = tg.filter(pl.col(col).is_not_null())
        lg = t.group_by(col).agg(lg=pl.col("ppr").mean())
        allow = (
            t.group_by(pl.col("defteam").alias("defense"), col)
            .agg(n=pl.len(), r=pl.col("ppr").mean())
            .join(lg, on=col)
            .select(
                "defense",
                col,
                a=_shrink_to(pl.col("r"), pl.col("n"), pl.col("lg"), K_CELL) / pl.col("lg"),
            )
        )
        mix = (
            t.group_by(player_id="receiver_player_id")
            .agg(pl.col(col))
            .explode(col)
            .group_by("player_id", col)
            .agg(c=pl.len())
            .with_columns(pi=pl.col("c") / pl.col("c").sum().over("player_id"))
            .select("player_id", col, "pi")
        )
        mixes.append((col, mix, allow))
    return player, defense, mixes, lg_man


def add_features(pf: pl.DataFrame, pl_plays: pl.DataFrame) -> pl.DataFrame:
    """Every player-week with the coverage, route, location and pressure features."""
    src = Sources()
    src.add("plays", pl_plays, after_game=True)
    parts = []
    for (season, week), wk in pf.group_by(list(WEEK), maintain_order=True):
        if week < 3:
            continue  # two games of charting at least
        snap = src.at(wk["lock"].min())
        prior = snap.view("plays").filter((pl.col("season") == season) & (pl.col("week") < week))
        player, defense, mixes, lg_man = week_features(prior)
        w = wk.join(player, left_on="gsis_id", right_on="player_id", how="left").join(
            defense, left_on="opponent", right_on="defense", how="left"
        )
        w = w.with_columns(
            man_rel=pl.col("m_d") - lg_man,
            cov_fit=(pl.col("m_d") * pl.col("e_man") + (1 - pl.col("m_d")) * pl.col("e_zone"))
            / (lg_man * pl.col("e_man") + (1 - lg_man) * pl.col("e_zone"))
            - 1,
        )
        for col, mix, allow in mixes:
            fit = (
                wk.select("espn_id", "gsis_id", "opponent")
                .join(mix, left_on="gsis_id", right_on="player_id")
                .join(allow, left_on=["opponent", col], right_on=["defense", col], how="left")
                .group_by("espn_id")
                .agg(x=(pl.col("pi") * pl.col("a").fill_null(1.0)).sum())
            )
            w = w.join(fit.rename({"x": f"{col}_mix"}), on="espn_id", how="left")
        parts.append(w)
    out = pl.concat(parts, how="vertical_relaxed")
    return out.with_columns(
        cov_pts=(pl.col("projected") * pl.col("cov_fit")).fill_nan(None).fill_null(0.0),
        route_pts=(pl.col("projected") * (pl.col("route_mix") - pl.col("a_all"))).fill_null(0.0),
        loc_pts=(pl.col("projected") * (pl.col("cell_mix") - pl.col("a_all"))).fill_null(0.0),
        man_rel=pl.col("man_rel").fill_null(0.0),
        press_rel=pl.col("press_rel").fill_null(0.0),
    )


# ---------- the screen ----------

SCREEN = {
    "WR": ("cov_pts", "route_pts", "loc_pts", "man_rel"),
    "TE": ("cov_pts", "route_pts", "loc_pts", "man_rel"),
    "RB": ("route_pts", "loc_pts"),
    "QB": ("man_rel", "press_rel"),
}


def _p(est: float, lo: float, hi: float) -> float:
    se = (hi - lo) / 3.92
    if se <= 0:
        return float("nan")
    return math.erfc(abs(est / se) / math.sqrt(2))


def bh(pvals: Sequence[float], q: float = 0.10) -> list[bool]:
    """Benjamini-Hochberg: which hypotheses survive at false-discovery rate ``q``."""
    m = len(pvals)
    order = sorted(range(m), key=lambda i: pvals[i])
    k = 0
    for rank, i in enumerate(order, 1):
        if pvals[i] <= q * rank / m:
            k = rank
    keep = set(order[:k])
    return [i in keep for i in range(m)]


def screen(df: pl.DataFrame, *, B: int = 500) -> tuple[list[str], list[tuple[str, str]]]:
    fit = df.filter(pl.col("season").is_in(list(FIT)))
    rows = []
    for pos, feats in SCREEN.items():
        d = fit.filter(pl.col("position") == pos)
        for f in feats:
            dd = centered(d, ["projected", "implied", f])
            n, co = ols(dd, "miss", ["projected_c", "implied_c", f"{f}_c"], B=B)
            c = co[3]
            sd = float(d[f].std() or 0.0)
            rows.append((pos, f, n, c, sd, _p(c.est, c.lo, c.hi)))
    keep = bh([r[5] for r in rows])
    out = [
        "ESPN's miss per unit, holding projection and implied total fixed, 2018-2021 "
        "(BH q=0.10 over all slopes):"
    ]
    for (pos, f, n, c, sd, p), k in zip(rows, keep, strict=True):
        out.append(
            f"  {pos:2} {f:9} n={n:5}  {c}  per 1 SD ({sd:.2f}): {c.est * sd:+.2f} pts  "
            f"p={p:.3f}  {'SURVIVES' if k else 'out'}"
        )
    survivors = [(pos, f) for (pos, f, *_), k in zip(rows, keep, strict=True) if k]
    return out, survivors


def check(df: pl.DataFrame, survivors: Sequence[tuple[str, str]]) -> list[str]:
    """Survivors only: fit on 2018-2021, nudge ESPN, judge 2022-2024 close pairs."""
    from filmroom.backtest.explore import _close, nudge_test

    out = ["close calls, 2022-2024, survivors only (slope fit on 2018-2021):"]
    for pos, f in survivors:
        cc = nudge_test(df, [f], (pos,))
        out.append(_close(f"{pos} nudged by {f}", cc.check))
        out.append("    weight: " + ", ".join(f"{k} {v:+.3f}" for k, v in cc.weights.items()))
    return out


def split_half(pl_plays: pl.DataFrame) -> list[str]:
    """Weeks 1-9 vs 10-18 within a season, 2018-2021: correlation across players or
    defenses of the same measure in both halves."""
    p = pl_plays.filter(pl.col("season").is_in(list(FIT))).with_columns(
        half=pl.when(pl.col("week") <= 9).then(1).otherwise(2)
    )
    out = ["split-half reliability, 2018-2021 (weeks 1-9 vs 10-18; corr across units):"]

    def corr(df: pl.DataFrame, key: Sequence[str], val: str, label: str, n: str) -> None:
        w = df.pivot(on="half", index=list(key), values=val).drop_nulls()
        if w.height > 10:
            r = w.select(pl.corr("1", "2")).item()
            out.append(f"  {label}: r = {r:+.2f} over {w.height} {n}")

    d = p.filter(pl.col("man").is_not_null())
    dm = d.group_by("season", "defteam", "half").agg(m=pl.col("man").mean(), n=pl.len())
    corr(dm.with_columns(pl.col("half").cast(pl.String)), ("season", "defteam"), "m",
         "defense man rate", "defense-seasons")  # fmt: skip
    pr = p.filter(pl.col("pressure").is_not_null())
    dp = pr.group_by("season", "defteam", "half").agg(m=pl.col("pressure").mean())
    corr(dp.with_columns(pl.col("half").cast(pl.String)), ("season", "defteam"), "m",
         "defense pressure rate", "defense-seasons")  # fmt: skip
    tg = d.filter(pl.col("target"))
    lg = tg.group_by("season", "half", "man").agg(lg=pl.col("ppr").mean())
    team = d.group_by("season", "posteam", "half", "man").agg(drops=pl.len())
    pm = (
        tg.group_by("season", "receiver_player_id", "posteam", "half", "man")
        .agg(t=pl.len(), ppr=pl.col("ppr").sum())
        .join(team, on=["season", "posteam", "half", "man"])
        .group_by("season", "receiver_player_id", "half", "man")  # traded players: both teams
        .agg(pl.col("t").sum(), pl.col("drops").sum())
        .with_columns(share=pl.col("t") / pl.col("drops"))
    )
    wide = pm.pivot(on="man", index=["season", "receiver_player_id", "half"],
                    values=["share", "t"]).drop_nulls()  # fmt: skip
    wide = wide.filter((pl.col("t_1.0") >= 10) & (pl.col("t_0.0") >= 15)).with_columns(
        d=pl.col("share_1.0") - pl.col("share_0.0"), half=pl.col("half").cast(pl.String)
    )
    corr(wide, ("season", "receiver_player_id"), "d",
         "receiver target share vs man minus vs zone (10+ man, 15+ zone targets a half)",
         "receiver-seasons")  # fmt: skip
    t = p.filter(pl.col("target") & pl.col("route").is_not_null())
    lg = t.group_by("season", "half", "route").agg(lg=pl.col("ppr").mean())
    ra = (
        t.group_by("season", "defteam", "half", "route")
        .agg(r=pl.col("ppr").mean(), n=pl.len())
        .filter(pl.col("n") >= 8)
        .join(lg, on=["season", "half", "route"])
        .with_columns(rel=pl.col("r") / pl.col("lg"), half=pl.col("half").cast(pl.String))
    )
    corr(ra, ("season", "defteam", "route"), "rel",
         "defense points per target allowed on a route type, vs league (8+ targets a half)",
         "defense-season-routes")  # fmt: skip
    t = p.filter(pl.col("target") & pl.col("cell").is_not_null())
    lg = t.group_by("season", "half", "cell").agg(lg=pl.col("ppr").mean())
    ca = (
        t.group_by("season", "defteam", "half", "cell")
        .agg(r=pl.col("ppr").mean(), n=pl.len())
        .filter(pl.col("n") >= 15)
        .join(lg, on=["season", "half", "cell"])
        .with_columns(rel=pl.col("r") / pl.col("lg"), half=pl.col("half").cast(pl.String))
    )
    corr(ca, ("season", "defteam", "cell"), "rel",
         "defense points per target allowed in a location cell, vs league (15+ targets a half)",
         "defense-season-cells")  # fmt: skip
    return out


def describe(pl_plays: pl.DataFrame) -> list[str]:
    """League-wide context: PPR per target by coverage shell and by route, 2018-2021."""
    t = pl_plays.filter(pl.col("season").is_in(list(FIT)) & pl.col("target"))
    out = ["league PPR per target, 2018-2021:"]
    for col in ("defense_coverage_type", "route"):
        s = (
            t.filter(pl.col(col).is_not_null() & (pl.col(col).str.strip_chars() != ""))
            .group_by(col)
            .agg(n=pl.len(), ppt=pl.col("ppr").mean())
            .filter(pl.col("n") >= 300)
            .sort("ppt", descending=True)
        )
        out.append(
            f"  by {col}: "
            + ", ".join(f"{r[col]} {r['ppt']:.2f} (n={r['n']})" for r in s.iter_rows(named=True))
        )
    return out
