"""Exploratory signal tests: does a public input know something ESPN's projection doesn't?

Tuning seasons only (2018-2024; DESIGN.md, decided Nov 12). 2025 stays held out for one
run of the finished rule, and 2026 weeks 1-9 for the second check; ``check_tuning``
refuses them.

Every input gets the same two questions:

1. ESPN's miss. Regress actual - projected on the input, by position, holding the
   projection fixed, on 2018-2024. A slope near zero means ESPN already prices it in.
2. Close calls. Fit that slope on 2018-2021 only, nudge ESPN's projection by it, and
   judge the nudged projection against ESPN alone on 2022-2024 league-wide close pairs
   (same week and position, RB/WR/TE, both projected 5+, under 3 points apart), on the
   pairs where the two pick differently.

Inputs and their stamps (``filmroom.pit``):

- Game lines: nflverse closing spread and total, stamped at kickoff and used through a
  named 60-minute allowance (closing lines settle at kickoff).
- Game-time weather: roof and wind from Pro-Football-Reference via nflverse. This is
  what happened, not a forecast, so it is an upper bound until forecasts replace it;
  named allowance.
- Matchup: points a defense allowed to a position in earlier weeks of the season,
  relative to the league, shrunk toward zero; stats read through the game-clock guard.
- Vacated volume: the target and carry shares of teammates who played the team's last
  game but are out this week (weekly roster status at kickoff - 90 minutes; injury
  report Out or Doubtful at kickoff - 24 hours).
"""

from __future__ import annotations

import random
from collections.abc import Iterable, Sequence
from dataclasses import dataclass

import polars as pl

from filmroom import nflverse
from filmroom.backtest import grade, history
from filmroom.backtest.baseline import player_games
from filmroom.pit import LOCK_BEFORE_KICKOFF, Allowance, LeakageError, Sources

TUNE = tuple(range(2018, 2025))
FIT = tuple(range(2018, 2022))
CHECK = tuple(range(2022, 2025))
HELD_OUT_FROM = 2025
POSITIONS = ("QB", "RB", "WR", "TE")
MIN_PROJ = 5.0
WEEK = ("season", "week")
SHRINK_GAMES = 4.0  # matchup: a defense's record counts n / (n + 4) of the way
SHARE_GAMES = 3  # vacated volume: shares over the team's last three games
WINDY_MPH = 15.0  # DESIGN.md weather flag

LINES = Allowance(
    LOCK_BEFORE_KICKOFF,
    "closing spread and total (nflverse) settle at kickoff; they stand in for the line at the lock",
)
WEATHER = Allowance(
    LOCK_BEFORE_KICKOFF,
    "game-time roof and wind (nflverse, from PFR) stand in for the forecast at the lock: "
    "an upper bound",
)


def check_tuning(seasons: Iterable[int]) -> None:
    held = sorted(s for s in seasons if s >= HELD_OUT_FROM)
    if held:
        raise ValueError(
            f"seasons {held} are held out (DESIGN.md, decided Nov 12); explore 2018-2024 only"
        )


# ---------- inputs ----------


def team_lines(g: pl.DataFrame) -> pl.DataFrame:
    """One row per team and game: the team's implied total and spread (positive =
    favored), the game total, and game-time roof and wind. Stamped at kickoff."""
    keep = ["game_id", "season", "week", "game_type", "kickoff", "total_line", "roof", "wind"]
    home = g.select(*keep, team="home", opponent="away", spread=pl.col("spread_line"))
    away = g.select(*keep, team="away", opponent="home", spread=-pl.col("spread_line"))
    return (
        pl.concat([home, away])
        .filter(pl.col("total_line").is_not_null() & pl.col("spread").is_not_null())
        .with_columns(
            implied=(pl.col("total_line") + pl.col("spread")) / 2,
            windy=pl.col("roof").is_in(["outdoors", "open"])
            & (pl.col("wind").fill_null(0) >= WINDY_MPH),
            available_at=pl.col("kickoff"),
        )
    )


def player_frame(
    pw: pl.DataFrame,
    rosters: pl.DataFrame,
    g: pl.DataFrame,
    seasons: Sequence[int],
    *,
    held_out: bool = False,
) -> tuple[pl.DataFrame, dict[str, Allowance]]:
    """ESPN player-weeks (QB/RB/WR/TE/K projected 5+, regular season) with team, kickoff,
    lock, and that game's line and conditions, read at each player's lock.

    ``held_out`` is for ``endpoint confirm`` only, after its guards have passed."""
    if not held_out:
        check_tuning(seasons)
    base = pw.filter(
        pl.col("season").is_in(list(seasons))
        & pl.col("position").is_in([*POSITIONS, "K"])
        & (pl.col("projected") >= MIN_PROJ)
        & pl.col("actual").is_not_null()
    )
    pg = player_games(base, rosters, g).filter(pl.col("kickoff").is_not_null())
    src = Sources()
    tl = team_lines(g.filter(pl.col("game_type") == "REG"))
    src.add("lines", tl, allowance=LINES)
    used: dict[str, Allowance] = {}
    parts = []
    cols = ["season", "week", "team", "game_id", "opponent", "total_line", "spread", "implied"]
    for (lock,), grp in pg.group_by(["lock"], maintain_order=True):
        snap = src.at(lock)
        lines = snap.view("lines").select(*cols, "roof", "wind", "windy")
        used |= snap.allowances_used
        parts.append(grp.join(lines, on=["season", "week", "team"], how="inner"))
    out = pl.concat(parts, how="vertical_relaxed")
    used["weather"] = WEATHER
    return out.with_columns(miss=pl.col("actual") - pl.col("projected")), used


def defense_allowed(prior: pl.DataFrame, k: float = SHRINK_GAMES) -> pl.DataFrame:
    """Per defense and position: PPR points allowed per game relative to the league
    (+0.10 = 10% more than average), shrunk by n / (n + k). ``prior`` is weekly stats
    from games already played."""
    s = prior.filter(pl.col("position").is_in(list(POSITIONS)))
    per_game = s.group_by("opponent_team", "position", "game_id").agg(
        pts=pl.col("fantasy_points_ppr").sum()
    )
    league = per_game.group_by("position").agg(lg=pl.col("pts").mean())
    return (
        per_game.group_by("opponent_team", "position")
        .agg(allowed=pl.col("pts").mean(), n=pl.len())
        .join(league, on="position")
        .select(
            defense="opponent_team",
            position="position",
            matchup_rel=(pl.col("allowed") / pl.col("lg") - 1) * pl.col("n") / (pl.col("n") + k),
        )
    )


def team_shares(prior: pl.DataFrame, games_back: int = SHARE_GAMES) -> pl.DataFrame:
    """Per team and player: mean target and carry share over the team's last
    ``games_back`` games, and whether he played the team's most recent game."""
    s = prior.filter(pl.col("season_type") == "REG")
    team_games = (
        s.select("team", "game_id", "kickoff")
        .unique()
        .sort("kickoff", descending=True)
        .with_columns(rank=pl.col("kickoff").rank("ordinal", descending=True).over("team"))
        .filter(pl.col("rank") <= games_back)
    )
    s = s.join(team_games.select("team", "game_id", "rank"), on=["team", "game_id"])
    team_carries = s.group_by("team", "game_id").agg(tc=pl.col("carries").fill_null(0).sum())
    s = s.join(team_carries, on=["team", "game_id"]).with_columns(
        carry_share=pl.when(pl.col("tc") > 0).then(pl.col("carries").fill_null(0) / pl.col("tc"))
    )
    return s.group_by("team", "player_id").agg(
        tgt=pl.col("target_share").fill_null(0).sum() / games_back,
        car=pl.col("carry_share").fill_null(0).sum() / games_back,
        played_last=(pl.col("rank") == 1).any(),
    )


def absent(shares: pl.DataFrame, status: pl.DataFrame, injuries: pl.DataFrame) -> pl.DataFrame:
    """Per team: summed shares of players who played the team's last game but are out
    now. Out = not ACT on this week's roster for that team (inactive, reserve, gone) or
    listed Out or Doubtful on the final injury report."""
    act = status.filter(pl.col("status") == "ACT").select("team", player_id="gsis_id").unique()
    hurt = (
        injuries.filter(pl.col("report_status").is_in(["Out", "Doubtful"]))
        .select("team", player_id="gsis_id")
        .unique()
        .with_columns(hurt=pl.lit(True))
    )
    teams = status.select("team").unique()
    return (
        shares.filter(pl.col("played_last"))
        .join(teams, on="team")
        .join(act.with_columns(act=pl.lit(True)), on=["team", "player_id"], how="left")
        .join(hurt, on=["team", "player_id"], how="left")
        .filter(pl.col("act").is_null() | pl.col("hurt").fill_null(False))
        .group_by("team")
        .agg(vac_tgt=pl.col("tgt").sum(), vac_car=pl.col("car").sum(), vac_n=pl.len())
    )


def add_context(
    pf: pl.DataFrame, stats: pl.DataFrame, rosters: pl.DataFrame, injuries: pl.DataFrame,
    g: pl.DataFrame,
) -> pl.DataFrame:  # fmt: skip
    """Matchup and vacated volume for every player-week, each read at its lock."""
    src = Sources()
    ints = [pl.col("season").cast(pl.Int64), pl.col("week").cast(pl.Int64)]
    rosters, injuries = rosters.with_columns(ints), injuries.with_columns(ints)
    src.add("stats", nflverse.stamp_stats(stats, g), after_game=True)
    src.add("rosters", nflverse.stamp_by_team_week(rosters, g, nflverse.INACTIVES_LEAD))
    src.add("injuries", nflverse.stamp_by_team_week(injuries, g, nflverse.INJURY_LEAD))
    parts = []
    for (season, week), wk in pf.group_by(list(WEEK), maintain_order=True):
        first_lock = wk["lock"].min()
        prior = (
            src.at(first_lock)
            .view("stats")
            .filter((pl.col("season") == season) & (pl.col("week") < week))
        )
        allowed = defense_allowed(prior)
        shares = team_shares(prior)
        vac = []
        for (lock,), grp in wk.group_by(["lock"], maintain_order=True):
            snap = src.at(lock)
            here = (pl.col("season") == season) & (pl.col("week") == week)
            teams = pl.col("team").is_in(grp["team"].unique().to_list())
            vac.append(
                absent(
                    shares,
                    snap.view("rosters").filter(here & teams),
                    snap.view("injuries").filter(here & teams),
                )
            )
        vac_df = pl.concat(vac, how="vertical_relaxed").unique("team")
        parts.append(
            wk.join(allowed, left_on=["opponent", "position"], right_on=["defense", "position"],
                    how="left")
            .join(vac_df, on="team", how="left")
        )  # fmt: skip
    out = pl.concat(parts, how="vertical_relaxed")
    return out.with_columns(
        pl.col("matchup_rel").fill_null(0.0),
        pl.col("vac_tgt").fill_null(0.0),
        pl.col("vac_car").fill_null(0.0),
        pl.col("vac_n").fill_null(0),
    ).with_columns(
        matchup_pts=pl.col("projected") * pl.col("matchup_rel"),
        vacated=pl.when(pl.col("position") == "RB")
        .then(pl.col("vac_car"))
        .otherwise(pl.col("vac_tgt")),
    )


# ---------- regression with week-resampled intervals ----------


@dataclass(frozen=True)
class Coef:
    name: str
    est: float
    lo: float
    hi: float

    def __str__(self) -> str:
        return f"{self.est:+.3f} [{self.lo:+.3f}, {self.hi:+.3f}]"


def _solve(a: list[list[float]], b: list[float]) -> list[float]:
    n = len(b)
    m = [row[:] + [b[i]] for i, row in enumerate(a)]
    for c in range(n):
        p = max(range(c, n), key=lambda r: abs(m[r][c]))
        if abs(m[p][c]) < 1e-9:
            raise ValueError("singular")
        m[c], m[p] = m[p], m[c]
        for r in range(n):
            if r != c:
                f = m[r][c] / m[c][c]
                for k in range(c, n + 1):
                    m[r][k] -= f * m[c][k]
    return [m[i][n] / m[i][i] for i in range(n)]


def ols(
    df: pl.DataFrame, y: str, xs: Sequence[str], *, B: int = 500, seed: int = 7
) -> tuple[int, list[Coef]]:
    """Least squares of ``y`` on a constant and ``xs``, with 95% intervals from resampling
    whole weeks (players in the same week and game move together)."""
    d = df.drop_nulls([y, *xs]).with_columns(_one=pl.lit(1.0))
    cols = ["_one", *xs]
    k = len(cols)
    aggs = []
    for i in range(k):
        for j in range(i, k):
            aggs.append(
                (pl.col(cols[i]) * pl.col(cols[j])).cast(pl.Float64).sum().alias(f"a{i}_{j}")
            )
        aggs.append((pl.col(cols[i]) * pl.col(y)).cast(pl.Float64).sum().alias(f"b{i}"))
    rows = d.group_by(list(WEEK)).agg(*aggs).sort(list(WEEK)).to_dicts()

    def fit(sel: list[dict]) -> list[float]:
        a = [[0.0] * k for _ in range(k)]
        b = [0.0] * k
        for r in sel:
            for i in range(k):
                for j in range(i, k):
                    a[i][j] += r[f"a{i}_{j}"]
                b[i] += r[f"b{i}"]
        for i in range(k):
            for j in range(i):
                a[i][j] = a[j][i]
        return _solve(a, b)

    est = fit(rows)
    rnd = random.Random(seed)
    draws = []
    for _ in range(B):
        try:
            draws.append(fit(rnd.choices(rows, k=len(rows))))
        except ValueError:
            continue
    out = []
    for i, name in enumerate(["const", *xs]):
        v = sorted(dr[i] for dr in draws)
        lo, hi = (v[int(0.025 * len(v))], v[int(0.975 * len(v)) - 1]) if v else (est[i], est[i])
        out.append(Coef(name, est[i], lo, hi))
    return d.height, out


# ---------- the two questions ----------


def centered(df: pl.DataFrame, cols: Sequence[str]) -> pl.DataFrame:
    x = {c: pl.col(c).cast(pl.Float64) for c in cols}
    return df.with_columns((x[c] - x[c].mean()).alias(f"{c}_c") for c in cols)


def miss_slopes(
    pf: pl.DataFrame, features: Sequence[str], positions: Sequence[str] = POSITIONS, **kw
) -> dict[str, tuple[int, list[Coef]]]:
    """Per position: ESPN's miss on the centered projection and ``features``."""
    out = {}
    for pos in positions:
        d = centered(pf.filter(pl.col("position") == pos), ["projected", *features])
        out[pos] = ols(d, "miss", ["projected_c", *(f"{f}_c" for f in features)], **kw)
    return out


def buckets(pf: pl.DataFrame, col: str, edges: Sequence[float]) -> pl.DataFrame:
    """Mean projection, actual and miss per position and ``col`` bucket."""
    return (
        pf.with_columns(bucket=pl.col(col).cut(list(edges), left_closed=True))
        .group_by("position", "bucket")
        .agg(
            n=pl.len(),
            lo=pl.col(col).min(),
            projected=pl.col("projected").mean(),
            actual=pl.col("actual").mean(),
            miss=pl.col("miss").mean(),
        )
        .sort("position", "lo")
    )


@dataclass(frozen=True)
class CloseCall:
    weights: dict[str, float]  # per position, fit on FIT seasons
    check: grade.Paired  # nudged ESPN vs ESPN on CHECK seasons


def close_pairs(df: pl.DataFrame, positions: Sequence[str]) -> pl.DataFrame:
    """League-wide close pairs (same week and position, both projected 5+, gap < 3),
    ESPN's pick attached. RB/WR/TE matches ``history.league_pairs``."""
    pairs = grade.close_pairs(
        df, group=("season", "week", "position"), positions=positions, max_gap=3.0
    ).filter(pl.col("gap") < 3.0)
    return grade.with_pick(pairs, "espn", "projected")


def nudged(
    pf: pl.DataFrame, features: Sequence[str], positions: Sequence[str]
) -> tuple[pl.DataFrame, dict[str, float]]:
    """CHECK-season rows of ``positions`` with ``nudged`` = ESPN's projection plus each
    position's slopes on ``features``, fit on FIT seasons only."""
    fit = pf.filter(pl.col("season").is_in(list(FIT)))
    weights: dict[str, dict[str, float]] = {}
    for pos in positions:
        d = centered(fit.filter(pl.col("position") == pos), ["projected", *features])
        _, coefs = ols(d, "miss", ["projected_c", *(f"{f}_c" for f in features)], B=0)
        weights[pos] = {f: c.est for f, c in zip(features, coefs[2:], strict=True)}
    chk = pf.filter(pl.col("season").is_in(list(CHECK)) & pl.col("position").is_in(positions))
    means = {f: fit[f].cast(pl.Float64).mean() for f in features}
    nudge = pl.lit(0.0)
    for pos, w in weights.items():
        term = sum(
            ((pl.col(f).cast(pl.Float64) - means[f]) * wf for f, wf in w.items()), pl.lit(0.0)
        )
        nudge = pl.when(pl.col("position") == pos).then(term).otherwise(nudge)
    flat = {f"{pos}:{f}": v for pos, w in weights.items() for f, v in w.items()}
    return chk.with_columns(nudged=pl.col("projected") + nudge), flat


def nudge_test(
    pf: pl.DataFrame, features: Sequence[str], positions: Sequence[str] = history.PAIR_POSITIONS
) -> CloseCall:
    """Fit each position's slopes on FIT, nudge ESPN by them, judge on CHECK close pairs."""
    chk, flat = nudged(pf, features, positions)
    pairs = grade.with_pick(close_pairs(chk, positions), "nudged", "nudged")
    result = grade.paired(pairs, "nudged", "espn")
    grade.check_plausible("nudged ESPN", result.first)
    return CloseCall(flat, result)


def tiebreak_test(pf: pl.DataFrame, col: str) -> grade.Paired:
    """On CHECK close pairs, pick by ``col`` alone (e.g. the higher implied team total)."""
    chk = pf.filter(pl.col("season").is_in(list(CHECK)))
    pairs = grade.with_pick(history.league_pairs(chk), "by", col)
    return grade.paired(pairs, "by", "espn")


def with_consensus(df: pl.DataFrame, ecr: pl.DataFrame) -> pl.DataFrame:
    """Rows whose FantasyPros weekly rank was public before the player's lock, with
    ``neg_ecr`` (higher = better) for picking."""
    return (
        df.join(
            ecr.select("season", "week", "espn_id", "ecr", ecr_at="available_at"),
            on=["season", "week", "espn_id"],
        )
        .filter(pl.col("ecr_at") <= pl.col("lock"))
        .with_columns(neg_ecr=-pl.col("ecr").cast(pl.Float64))
    )


def consensus_test(pf: pl.DataFrame, ecr: pl.DataFrame, positions: Sequence[str]) -> grade.Paired:
    """FantasyPros' weekly consensus rank vs. ESPN's projection on the same close pairs."""
    pairs = grade.with_pick(close_pairs(with_consensus(pf, ecr), positions), "fp", "neg_ecr")
    return grade.paired(pairs, "fp", "espn")


def nudged_vs_consensus(
    pf: pl.DataFrame, ecr: pl.DataFrame, features: Sequence[str], positions: Sequence[str]
) -> grade.Paired:
    """ESPN nudged by ``features`` (fit on FIT) vs. FantasyPros on CHECK close pairs."""
    chk, _ = nudged(pf, features, positions)
    pairs = close_pairs(with_consensus(chk, ecr), positions)
    pairs = grade.with_pick(grade.with_pick(pairs, "nudged", "nudged"), "fp", "neg_ecr")
    return grade.paired(pairs, "nudged", "fp")


# ---------- the printed report ----------

IMPLIED_EDGES = (17.0, 20.0, 23.0, 26.0, 29.0)


def _close(name: str, r: grade.Paired) -> str:
    return (
        f"  {name}: both pick on {r.n} pairs; ESPN {r.second.rate:.1%}, this {r.first.rate:.1%}; "
        f"they disagree on {r.disagree}, where this is right {r.first_wins} "
        f"({r.points_per_disagreement:+.2f} pts per disagreement)"
    )


def _slopes(title: str, res: dict[str, tuple[int, list[Coef]]], skip: int = 2) -> list[str]:
    lines = [title]
    for pos, (n, coefs) in res.items():
        parts = "  ".join(f"{c.name.removesuffix('_c')} {c}" for c in coefs[skip - 1 :])
        lines.append(f"  {pos:2} n={n:6}  {parts}")
    return lines


def report(pf: pl.DataFrame, ecr: pl.DataFrame | None = None) -> list[str]:
    out = []
    seasons = sorted(pf["season"].unique().to_list())
    out.append(f"seasons {seasons[0]}-{seasons[-1]}; player-weeks projected {MIN_PROJ:g}+:")
    counts = pf.group_by("position").agg(n=pl.len()).sort("position")
    out.append("  " + "  ".join(f"{r['position']} {r['n']}" for r in counts.iter_rows(named=True)))
    out.append("  slopes are points per unit, with 95% intervals from resampling weeks")

    # 1. game lines
    out.append("\n1. GAME LINES")
    raw = {}
    for pos in (*POSITIONS, "K"):
        d = centered(pf.filter(pl.col("position") == pos), ["implied"])
        raw[pos] = ols(d, "actual", ["implied_c"])
    out += _slopes("actual points per point of team implied total (no projection):", raw)
    b = buckets(pf, "implied", IMPLIED_EDGES)
    out.append("by team implied total: n, ESPN projection, actual, miss (actual - projection)")
    for pos in (*POSITIONS, "K"):
        rows = b.filter(pl.col("position") == pos).iter_rows(named=True)
        out.append(
            f"  {pos:2} "
            + " | ".join(
                f"{r['bucket']} n={r['n']} {r['projected']:.1f}/{r['actual']:.1f} {r['miss']:+.2f}"
                for r in rows
            )
        )
    out += _slopes(
        "ESPN's miss, holding the projection fixed: team implied total and spread (+ = favored)",
        miss_slopes(pf, ["implied", "spread"], (*POSITIONS, "K")),
        skip=3,
    )
    out += _slopes(
        "ESPN's miss on the game total instead of the team's share of it:",
        miss_slopes(pf, ["total_line"], (*POSITIONS, "K")),
        skip=3,
    )
    out.append("close calls, 2022-2024 (weights fit on 2018-2021):")
    out.append(_close("higher implied team total alone", tiebreak_test(pf, "implied")))
    cc = nudge_test(pf, ["implied", "spread"])
    out.append(_close("ESPN nudged by implied total and spread", cc.check))
    out.append("  weights: " + ", ".join(f"{k} {v:+.3f}" for k, v in cc.weights.items()))
    for pos in ("QB", "K"):
        cc = nudge_test(pf, ["implied", "spread"], (pos,))
        out.append(_close(f"{pos} pairs, ESPN nudged by implied total and spread", cc.check))
        out.append("  weights: " + ", ".join(f"{k} {v:+.3f}" for k, v in cc.weights.items()))

    # 2. weather
    out.append("\n2. WIND (game-time, outdoors or open roof, 15+ mph; an upper bound)")
    w = pf.group_by("position").agg(windy=pl.col("windy").sum(), n=pl.len()).sort("position")
    out.append("  windy player-weeks: " + "  ".join(
        f"{r['position']} {r['windy']}/{r['n']}" for r in w.iter_rows(named=True)
    ))  # fmt: skip
    out += _slopes(
        "ESPN's miss, holding projection and implied total fixed: windy",
        miss_slopes(pf, ["implied", "windy"], ("QB", "WR", "TE", "K")),
        skip=4,
    )
    out.append("close calls, 2022-2024, ESPN nudged by implied total, spread and wind:")
    for pos in (("WR", "TE"), ("QB",), ("K",)):
        cc = nudge_test(pf, ["implied", "spread", "windy"], pos)
        out.append(_close("/".join(pos), cc.check))

    # 3. matchup
    out.append("\n3. MATCHUP (points the defense allowed to the position, earlier weeks, shrunk)")
    out += _slopes(
        "ESPN's miss on matchup points (projection x defense's relative allowance):",
        miss_slopes(pf, ["matchup_pts"]),
        skip=3,
    )
    out += _slopes(
        "same, holding implied total fixed too:",
        miss_slopes(pf, ["implied", "matchup_pts"]),
        skip=4,
    )
    cc = nudge_test(pf, ["matchup_pts"])
    out.append(_close("ESPN nudged by matchup", cc.check))

    # 4. vacated volume
    out.append("\n4. VACATED VOLUME (shares of teammates who played last game and are out now)")
    v = pf.filter(pl.col("vacated") > 0).group_by("position").agg(n=pl.len()).sort("position")
    out.append("  player-weeks with something vacated: " + "  ".join(
        f"{r['position']} {r['n']}" for r in v.iter_rows(named=True)
    ))  # fmt: skip
    out += _slopes(
        "ESPN's miss on vacated share (RB: carries; WR/TE: targets; QB: targets):",
        miss_slopes(pf, ["vacated"]),
        skip=3,
    )
    cc = nudge_test(pf, ["vacated"])
    out.append(_close("ESPN nudged by vacated share", cc.check))

    # 5. together
    out.append("\n5. ALL OF THE ABOVE (implied, spread, matchup, vacated)")
    cc = nudge_test(pf, ["implied", "spread", "matchup_pts", "vacated"])
    out.append(_close("ESPN nudged by all four", cc.check))

    # 6. another app's call
    out.append(
        "\n6. FANTASYPROS CONSENSUS (weekly position ranks, 2020-2024; mostly Friday scrapes)"
    )
    if ecr is None:
        out.append("  not stored; run `filmroom fantasypros pull`")
        return out
    out.append("  close pairs where both are ranked; 'this' = the better consensus rank:")
    for pos in (("RB", "WR", "TE"), ("QB",)):
        out.append(_close("/".join(pos), consensus_test(pf, ecr, pos)))
    out.append("  ESPN nudged by implied total and spread vs. FantasyPros, 2022-2024, same pairs:")
    r = nudged_vs_consensus(pf, ecr, ["implied", "spread"], ("QB",))
    out.append(
        f"  QB: both pick on {r.n} pairs; FantasyPros {r.second.rate:.1%}, nudged "
        f"{r.first.rate:.1%}; they disagree on {r.disagree}, where nudged ESPN is right "
        f"{r.first_wins} ({r.points_per_disagreement:+.2f} pts per disagreement)"
    )
    return out


__all__ = [
    "CloseCall",
    "Coef",
    "LeakageError",
    "add_context",
    "buckets",
    "check_tuning",
    "consensus_test",
    "nudged_vs_consensus",
    "miss_slopes",
    "nudge_test",
    "ols",
    "player_frame",
    "report",
    "team_lines",
    "tiebreak_test",
]
