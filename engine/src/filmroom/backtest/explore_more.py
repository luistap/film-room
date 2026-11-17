"""Second batch of signal tests (Nov 17), free data only, same questions as explore.py.

Each input gets ESPN's miss regressed on it (holding the projection, and where it
matters the implied team total, fixed), then a close-call test: slopes fit on
2018-2021, ESPN nudged by them, judged on 2022-2024 close pairs where the nudged
projection and ESPN pick differently.

Inputs and their stamps:

- Forecast weather: Open-Meteo previous-day JMA forecasts (``openmeteo``), stamped
  kickoff - 18 h, so known at the lock. Roof open/closed for retractable roofs is still
  the game-time state (nflverse).
- Pace and pass rate over expected: nflverse play-by-play from the team's earlier games
  this season, read through the game-clock guard (stamped kickoff + 1 day).
- Red-zone opportunities: targets plus carries inside the 20 per team game, same source.
- Expected fantasy points (ffverse/ffopportunity, a model on nflverse play-by-play):
  the player's last four games' expected points, and actual minus expected ("luck").
  The model was trained on 2006-2020 plays, so 2018-2020 features are partly in-sample
  for the model; the 2022-2024 check seasons are not.
- Sleeper's projections (``sleeper``): another app's number. Its archive rows were last
  modified after the games (2022+), so a good result is a suspected leak until a live
  snapshot shows the archive isn't rewritten.
"""

from __future__ import annotations

from collections.abc import Sequence

import polars as pl

from filmroom import nflverse
from filmroom.backtest import grade
from filmroom.backtest.explore import (
    CHECK,
    _close,
    _slopes,
    close_pairs,
    miss_slopes,
    nudge_test,
    nudged,
    with_consensus,
)
from filmroom.pit import Sources

PBP_COLS = [
    "game_id", "season", "week", "season_type", "posteam", "defteam", "pass", "rush",
    "pass_oe", "wp", "down", "half_seconds_remaining", "yardline_100",
    "receiver_player_id", "rusher_player_id",
]  # fmt: skip
SHRINK = 3.0  # team rates count n / (n + 3) of the way from the league mean
XFP_GAMES = 4
MIN_GAMES = 2


# ---------- inputs ----------


def with_forecast(pf: pl.DataFrame, fc: pl.DataFrame) -> pl.DataFrame:
    """Attach each game's forecast as read at the player's lock."""
    src = Sources()
    src.add("forecast", fc.select("game_id", "available_at", "fc_wind", "fc_precip", "fc_temp"))
    parts = []
    for (lock,), grp in pf.group_by(["lock"], maintain_order=True):
        view = src.at(lock).view("forecast").drop("available_at")
        parts.append(grp.join(view, on="game_id", how="inner"))
    return pl.concat(parts, how="vertical_relaxed")


def pbp_tables(pbp: pl.DataFrame, g: pl.DataFrame) -> tuple[pl.DataFrame, pl.DataFrame]:
    """Per team-game (plays, neutral pass-rate-over-expected sum and count, plays faced
    by its defense) and per player-game red-zone opportunities, stamped like stats."""
    p = pbp.filter((pl.col("season_type") == "REG") & pl.col("posteam").is_not_null())
    plays = p.filter((pl.col("pass") == 1) | (pl.col("rush") == 1))
    neutral = (
        pl.col("down").cast(pl.Int64).is_in([1, 2, 3])
        & pl.col("wp").is_between(0.2, 0.8)
        & (pl.col("half_seconds_remaining") > 120)
        & pl.col("pass_oe").is_not_null()
    )
    off = plays.group_by("game_id", "season", "week", team="posteam").agg(
        plays=pl.len(),
        n_neutral=neutral.sum(),
        oe_sum=pl.col("pass_oe").filter(neutral).sum(),
    )
    dfn = plays.group_by("game_id", team="defteam").agg(faced=pl.len())
    team = off.join(dfn, on=["game_id", "team"], how="left")
    rz = plays.filter(pl.col("yardline_100") <= 20)
    keys = ["game_id", "season", "week"]
    player = (
        pl.concat(
            [
                rz.select(*keys, team="posteam", player_id="receiver_player_id"),
                rz.select(*keys, team="posteam", player_id="rusher_player_id"),
            ]
        )
        .drop_nulls("player_id")
        .group_by(*keys, "team", "player_id")
        .agg(rz=pl.len())
    )
    ints = [pl.col("season").cast(pl.Int64), pl.col("week").cast(pl.Int64)]
    team, player = team.with_columns(ints), player.with_columns(ints)
    return nflverse.stamp_stats(team, g), nflverse.stamp_stats(player, g)


def xfp_table(ep: pl.DataFrame, g: pl.DataFrame) -> pl.DataFrame:
    """Per player-game expected and actual PPR points (ffopportunity), stamped like stats."""
    tg = nflverse.team_games(g).select("season", "week", "team", "game_id")
    e = (
        ep.select(
            season=pl.col("season").cast(pl.Int64),
            week=pl.col("week").cast(pl.Int64),
            team="posteam",
            player_id="player_id",
            xfp="total_fantasy_points_exp",
            fp="total_fantasy_points",
        )
        .drop_nulls("player_id")
        .join(tg, on=["season", "week", "team"])
    )
    return nflverse.stamp_stats(e, g)


def _shrunk(x: pl.Expr, n: pl.Expr) -> pl.Expr:
    return x * n / (n + SHRINK)


def add_usage(
    pf: pl.DataFrame, team: pl.DataFrame, player: pl.DataFrame, xfp: pl.DataFrame
) -> pl.DataFrame:
    """Pace, pass rate over expected, red-zone opportunities and expected points for
    every player-week, from the season's earlier games known at the week's first lock."""
    src = Sources()
    src.add("team", team, after_game=True)
    src.add("player", player, after_game=True)
    src.add("xfp", xfp, after_game=True)
    parts = []
    for (season, week), wk in pf.group_by(["season", "week"], maintain_order=True):
        snap = src.at(wk["lock"].min())
        before = (pl.col("season") == season) & (pl.col("week") < week)
        t = snap.view("team").filter(before)
        if t.is_empty():
            continue
        lg_plays = t["plays"].mean()
        lg_faced = t["faced"].mean()
        off = t.group_by("team").agg(
            n=pl.len(),
            plays=pl.col("plays").mean(),
            proe=pl.col("oe_sum").sum() / pl.col("n_neutral").sum(),
        )
        off = off.select(
            "team",
            "n",
            plays_rel=_shrunk(pl.col("plays") - lg_plays, pl.col("n")),
            proe=_shrunk(pl.col("proe"), pl.col("n")),
        )
        dfn = t.group_by("team").agg(dn=pl.len(), faced=pl.col("faced").mean())
        dfn = dfn.select(
            opponent="team", faced_rel=_shrunk(pl.col("faced") - lg_faced, pl.col("dn"))
        )
        rz = (
            snap.view("player")
            .filter(before)
            .group_by("team", "player_id")
            .agg(rz_total=pl.col("rz").sum())
        )
        x = (
            snap.view("xfp")
            .filter(before)
            .sort("week", descending=True)
            .group_by("player_id")
            .agg(
                xfp_l4=pl.col("xfp").head(XFP_GAMES).mean(),
                luck_l4=(pl.col("fp") - pl.col("xfp")).head(XFP_GAMES).mean(),
                xn=pl.len(),
            )
            .filter(pl.col("xn") >= MIN_GAMES)
            .drop("xn")
        )
        parts.append(
            wk.join(off, on="team", how="inner")
            .join(dfn, on="opponent", how="left")
            .join(rz, left_on=["team", "gsis_id"], right_on=["team", "player_id"], how="left")
            .join(x, left_on="gsis_id", right_on="player_id", how="left")
            .filter(pl.col("n") >= MIN_GAMES)
            .with_columns(
                exp_plays=pl.col("plays_rel") + pl.col("faced_rel").fill_null(0.0),
                rz_pg=pl.col("rz_total").fill_null(0) / pl.col("n"),
            )
        )
    return pl.concat(parts, how="vertical_relaxed")


def with_sleeper(pf: pl.DataFrame, sl: pl.DataFrame) -> pl.DataFrame:
    return pf.join(
        sl.select("season", "week", "espn_id", "sleeper", "sleeper_modified"),
        on=["season", "week", "espn_id"],
    )


# ---------- the report ----------


def _nudges(title: str, df: pl.DataFrame, features: Sequence[str], groups) -> list[str]:
    out = [title]
    for pos in groups:
        cc = nudge_test(df, list(features), pos)
        out.append(_close("/".join(pos), cc.check))
        out.append("    weights: " + ", ".join(f"{k} {v:+.3f}" for k, v in cc.weights.items()))
    return out


def sleeper_lines(pf: pl.DataFrame, positions: Sequence[str], label: str) -> list[str]:
    out = []
    for seasons, name in ((None, "2018-2024"), (CHECK, "2022-2024")):
        d = pf if seasons is None else pf.filter(pl.col("season").is_in(list(seasons)))
        pairs = grade.with_pick(close_pairs(d, positions), "sleeper", "sleeper")
        r = grade.paired(pairs, "sleeper", "espn")
        out.append(_close(f"{label} {name}, Sleeper's higher projection", r))
        blend = d.with_columns(blend=(pl.col("projected") + pl.col("sleeper")) / 2)
        pairs = grade.with_pick(close_pairs(blend, positions), "blend", "blend")
        out.append(
            _close(
                f"{label} {name}, mean of ESPN and Sleeper", grade.paired(pairs, "blend", "espn")
            )
        )
    return out


GROUPS = (("RB", "WR", "TE"), ("QB",))


def rank_points(pf: pl.DataFrame) -> pl.DataFrame:
    """ESPN's projection at each rank, per week and position: turns a FantasyPros rank
    into points on ESPN's scale (rank 3 = the third-highest ESPN projection)."""
    return pf.with_columns(
        rk=pl.col("projected").rank("ordinal", descending=True).over("season", "week", "position")
    ).select("season", "week", "position", rk=pl.col("rk").cast(pl.Int64), fp_pts="projected")


def consensus_frame(pf: pl.DataFrame, sl: pl.DataFrame, ecr: pl.DataFrame) -> pl.DataFrame:
    """Rows with all three apps known before the lock, and their averages."""
    d = with_consensus(with_sleeper(pf, sl), ecr)
    return (
        d.with_columns(rk=pl.col("ecr").round().cast(pl.Int64))
        .join(rank_points(pf), on=["season", "week", "position", "rk"], how="left")
        .filter(pl.col("fp_pts").is_not_null())
        .with_columns(
            espn_fp=(pl.col("projected") + pl.col("fp_pts")) / 2,
            blend3=(pl.col("projected") + pl.col("sleeper") + pl.col("fp_pts")) / 3,
        )
    )


def consensus_lines(c: pl.DataFrame) -> list[str]:
    out = []
    for pos in GROUPS:
        for seasons, name in ((None, "2020-2024"), (CHECK, "2022-2024")):
            d = c if seasons is None else c.filter(pl.col("season").is_in(list(seasons)))
            for col, label in (("espn_fp", "ESPN + FantasyPros"), ("blend3", "all three")):
                pairs = grade.with_pick(close_pairs(d, pos), col, col)
                out.append(
                    _close(
                        f"{'/'.join(pos)} {name}, {label} vs ESPN", grade.paired(pairs, col, "espn")
                    )
                )
                pairs = grade.with_pick(pairs, "fp", "neg_ecr")
                r = grade.paired(pairs, col, "fp")
                out.append(
                    f"    vs FantasyPros alone: right on {r.first_wins} of their disagreements"
                )
    out += qb_line_on_blend(c)
    return out


def qb_line_on_blend(c: pl.DataFrame) -> list[str]:
    """QB: the three-way average nudged by the line (weights fit on 2020-2021, the FIT
    seasons that have FantasyPros), judged on 2022-2024 against ESPN and FantasyPros."""
    q = c.filter(pl.col("position") == "QB").with_columns(
        espn_proj=pl.col("projected"),
        projected=pl.col("blend3"),
        miss=pl.col("actual") - pl.col("blend3"),
    )
    chk, w = nudged(q, ["implied", "spread"], ("QB",))
    chk = chk.with_columns(blend_line=pl.col("nudged"), projected=pl.col("espn_proj"))
    pairs = grade.with_pick(close_pairs(chk, ("QB",)), "bl", "blend_line")
    out = [
        _close(
            "QB 2022-2024, all three nudged by the line, vs ESPN", grade.paired(pairs, "bl", "espn")
        )
    ]
    r = grade.paired(grade.with_pick(pairs, "fp", "neg_ecr"), "bl", "fp")
    out.append(f"    vs FantasyPros alone: right on {r.first_wins} of their disagreements")
    out.append("    weights: " + ", ".join(f"{k} {v:+.3f}" for k, v in w.items()))
    return out


def report(
    pf: pl.DataFrame,
    fc: pl.DataFrame | None,
    usage: pl.DataFrame | None,
    sl: pl.DataFrame | None,
    ecr: pl.DataFrame | None = None,
) -> list[str]:
    out = []
    if fc is not None:
        w = with_forecast(pf, fc)
        outside = w.filter(
            pl.col("roof").is_in(["outdoors", "open"]) & pl.col("wind").is_not_null()
        )
        corr = outside.select(pl.corr("fc_wind", "wind")).item()
        out.append("A. FORECAST WEATHER (JMA, issued a day ahead; known at the lock)")
        out.append(
            f"  player-weeks with a forecast: {w.height} of {pf.height}; outdoor games' forecast "
            f"wind vs game-time wind (PFR): r = {corr:.2f}"
        )
        q = (
            w.filter(pl.col("season") <= 2021)
            .filter(pl.col("fc_wind") > 0)["fc_wind"]
            .quantile(0.9)
        )
        w = w.with_columns(fc_windy=pl.col("fc_wind") >= q)
        out.append(
            f"  windy = forecast wind at or over the 2018-2021 outdoor 90th percentile, {q:.1f} mph"
        )
        out += _slopes(
            "ESPN's miss per mph of forecast wind (projection and implied total fixed):",
            miss_slopes(w, ["implied", "fc_wind"], ("QB", "RB", "WR", "TE", "K")),
            skip=4,
        )
        out += _slopes(
            "ESPN's miss when windy (forecast):",
            miss_slopes(w, ["implied", "fc_windy"], ("QB", "WR", "TE", "K")),
            skip=4,
        )
        out += _slopes(
            "ESPN's miss per mm of forecast rain over the game's first three hours:",
            miss_slopes(w, ["implied", "fc_precip"], ("QB", "RB", "WR", "TE", "K")),
            skip=4,
        )
        out += _nudges(
            "close calls 2022-2024, ESPN nudged by implied, spread and forecast wind:",
            w,
            ["implied", "spread", "fc_wind"],
            (("WR", "TE"), ("QB",), ("K",)),
        )
        out += _nudges(
            "same pairs, game-time windy instead (the upper bound):",
            w,
            ["implied", "spread", "windy"],
            (("WR", "TE"), ("QB",), ("K",)),
        )
    if usage is not None:
        u = usage
        out.append("\nB. PACE AND PASS RATE OVER EXPECTED (team's earlier games, shrunk)")
        out.append(f"  player-weeks with two or more prior team games: {u.height}")
        out += _slopes(
            "ESPN's miss on expected plays (team pace + opponent's plays faced, vs league) "
            "and neutral PROE (points per play / per PROE point), implied fixed:",
            miss_slopes(u, ["implied", "exp_plays", "proe"]),
            skip=4,
        )
        out += _nudges(
            "close calls 2022-2024, nudged by pace and PROE:", u, ["exp_plays", "proe"], GROUPS
        )
        out.append("\nC. RED-ZONE OPPORTUNITIES (targets + carries inside the 20, per team game)")
        out += _slopes(
            "ESPN's miss per red-zone opportunity a game:",
            miss_slopes(u, ["rz_pg"], ("RB", "WR", "TE")),
            skip=3,
        )
        out += _nudges(
            "close calls 2022-2024, nudged by red-zone use:", u, ["rz_pg"], (("RB", "WR", "TE"),)
        )
        x = u.filter(pl.col("xfp_l4").is_not_null())
        out.append("\nD. EXPECTED FANTASY POINTS (ffopportunity; last four games)")
        out.append(f"  player-weeks with two or more prior games: {x.height}")
        out += _slopes(
            "ESPN's miss on expected points and on luck (actual - expected), projection fixed:",
            miss_slopes(x, ["xfp_l4", "luck_l4"]),
            skip=3,
        )
        out += _nudges("close calls 2022-2024, nudged by expected points and luck:", x,
                       ["xfp_l4", "luck_l4"], GROUPS)  # fmt: skip
        out.append(
            "\nE. EVERYTHING FREE TOGETHER (implied, spread, pace, PROE, red zone, xFP, luck)"
        )
        allf = ["implied", "spread", "exp_plays", "proe", "rz_pg", "xfp_l4", "luck_l4"]
        out += _nudges("close calls 2022-2024:", x, allf, GROUPS)
        out.append("  QB, one addition at a time to the line nudge (implied, spread):")
        for extra in ("rz_pg", "exp_plays", "xfp_l4"):
            cc = nudge_test(x, ["implied", "spread", extra], ("QB",))
            out.append(_close(f"  + {extra}", cc.check))
        cc = nudge_test(x, ["implied", "spread"], ("QB",))
        out.append(_close("  line nudge alone, same rows", cc.check))
    if sl is not None:
        s = with_sleeper(pf, sl)
        late = s.filter(pl.col("sleeper_modified") > pl.col("kickoff")).height
        dated = s.filter(pl.col("sleeper_modified").is_not_null()).height
        out.append("\nF. SLEEPER'S PROJECTIONS (archive; unverified as known before kickoff)")
        out.append(
            f"  matched player-weeks: {s.height} of {pf.height}; with a modified time: {dated}, "
            f"of which modified after kickoff: {late}"
        )
        mae = s.select(
            espn=(pl.col("actual") - pl.col("projected")).abs().mean(),
            sleeper=(pl.col("actual") - pl.col("sleeper")).abs().mean(),
        ).row(0)
        out.append(
            f"  mean absolute error, same player-weeks: ESPN {mae[0]:.2f}, Sleeper {mae[1]:.2f}"
        )
        for pos in GROUPS:
            out += sleeper_lines(s, pos, "/".join(pos))
    if sl is not None and ecr is not None:
        out.append("\nG. CONSENSUS OF APPS (ESPN, Sleeper, FantasyPros rank as ESPN-scale points)")
        c = consensus_frame(pf, sl, ecr)
        out.append(f"  player-weeks with all three known before the lock: {c.height} (2020-2024)")
        out += consensus_lines(c)
    return out
