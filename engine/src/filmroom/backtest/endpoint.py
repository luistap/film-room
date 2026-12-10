"""The combined test: one pooled, pre-registered endpoint for the held-out run.

DESIGN.md (Evaluation, proposed Nov 17) and docs/edge-research.md §3.6-3.8.

The rule. Per position, ESPN's projection plus slopes on inputs, fit on past seasons.
In a close pair the rule picks the player with the higher score.

The endpoint. Close pairs (same season, week and position; both projected 5+ by ESPN;
under 3 points apart; actual points differ) at every position the rule calls, pooled.
On the pairs where the rule and ESPN pick differently, two measures, each with a 95%
interval from resampling whole weeks and a cluster-robust t interval (G - 1 degrees of
freedom) beside it as a check for few weeks (edge-research §3.7):

- points gained per disagreement (the rule's pick's actual points minus ESPN's pick's);
  Luis's goal, decided Nov 17: the test passes if the lower bound is above 0;
- the share the rule gets right (the Nov 12 bar, now reported alongside).

Pair lock. A pair locks at the earlier of its two kickoffs, minus 60 minutes (decided
Nov 12). Every input carries the time it became public (``{input}_at``). An input that
wasn't public by the pair's lock counts as unknown: it takes its fit-season mean, which
nudges nothing. ESPN's projection and the closing lines keep their named 60-minute
allowances, which cover a player's own lock only, so in a pair across kickoff windows
the later game's line is unknown at the earlier lock.

Inputs and stamps:

- ``implied``, ``spread``: the team's closing line (kickoff; 60-minute allowance).
- ``opp_implied``: the opponent's implied total, for D/ST (same stamp).
- ``q_tag``: the final injury report lists him Questionable (kickoff - 24 h).
- ``fc_wind``: Open-Meteo's day-ahead forecast for the game window (kickoff - 18 h).
- ``rz_pg``: his red-zone targets plus carries per team game in earlier weeks of the
  season (play-by-play, kickoff + 1 day; known by the week's first lock).
- ``fp_gap``: FantasyPros' Sunday consensus as points (ESPN's projection at the player's
  consensus rank that week) minus ESPN's projection (``fp_sunday.py``; the page's stamp,
  used up to 60 minutes before it, as ESPN's projection is).

The held-out run happens once, from a frozen pre-registration file (``freeze``), and
``check_confirm`` refuses it unless that file is committed, unchanged, has Luis's
decisions filled in and hasn't been run.
"""

from __future__ import annotations

import csv
import hashlib
import json
import math
import random
import subprocess
from collections.abc import Callable, Iterable, Mapping, Sequence
from dataclasses import dataclass, field, replace
from datetime import UTC, datetime, timedelta
from pathlib import Path

import polars as pl

from filmroom import nflverse
from filmroom.backtest import grade
from filmroom.backtest.explore import (
    CHECK,
    FIT,
    LINES,
    MIN_PROJ,
    TUNE,
    WEEK,
    centered,
    ols,
    team_lines,
)
from filmroom.espn.defaults import PRO_TEAMS
from filmroom.pit import LOCK_BEFORE_KICKOFF, Sources

POSITIONS = ("QB", "RB", "WR", "TE", "K", "D/ST")
SKILL = ("QB", "RB", "WR", "TE")
MAX_GAP = 3.0
DST_ID_BASE = 16000  # ESPN's D/ST player id is -(16000 + proTeamId)


@dataclass(frozen=True)
class Rule:
    """Which inputs nudge ESPN's projection, per position."""

    name: str
    features: Mapping[str, tuple[str, ...]]
    # input -> a stand-in read when the input isn't public at the pair's lock (e.g. the
    # later game's opening line for its close); see ``score_pairs``
    fallback: Mapping[str, str] = field(default_factory=dict)

    @property
    def positions(self) -> tuple[str, ...]:
        return tuple(self.features)


# The Nov 17 candidate: every input whose ESPN-miss slope held up on 2018-2024 and whose
# data is free and stamped. Not frozen; the three-app average joins once the Sleeper
# rewrite check and the FantasyPros terms are settled (edge-research §4).
CANDIDATE = Rule(
    "candidate-nov17",
    {
        "QB": ("implied", "spread", "fc_wind", "rz_pg", "q_tag"),
        "RB": ("q_tag",),
        "WR": ("q_tag",),
        "TE": ("q_tag",),
        "K": ("implied", "spread", "fc_wind"),
        "D/ST": ("opp_implied",),
    },
)


def with_input(rule: Rule, feature: str, positions: Sequence[str], name: str) -> Rule:
    """``rule`` with ``feature`` added at ``positions`` (the screen's survivors)."""
    return replace(
        rule,
        name=name,
        features={p: (*fs, feature) if p in positions else fs for p, fs in rule.features.items()},
    )


# When a closing line isn't public at the pair's lock (the later game in a pair across
# kickoff windows), read that game's opening line as the close it predicts (ausbet.py).
OPEN_LINES = {"implied": "implied_open", "spread": "spread_open", "opp_implied": "opp_implied_open"}


def with_open_lines(rule: Rule, name: str) -> Rule:
    return replace(rule, name=name, fallback=dict(OPEN_LINES))


# Registered before any 2022-2024 result (Nov 17): the Nov 17 candidate, reading the later
# game's opening line in pairs across kickoff windows. The opening line gets its own
# slopes, fit on 2018-2021 like the rest: the transfer check (2018-2021) showed ESPN's QB
# miss on the open's expected close is +0.28 a point, against +0.44 on the close.
CANDIDATE_OPEN = with_open_lines(CANDIDATE, "candidate-nov17-open")


# Registered Nov 17 from the 2018-2021 screen (`endpoint screen --input fp_gap`, BH q=0.10):
# FantasyPros' Sunday consensus survived at QB, RB, WR and TE, not K or D/ST. Both rules
# were set before any 2022-2024 run; candidate-fp-open goes forward whatever those runs show.
FP_POSITIONS = ("QB", "RB", "WR", "TE")
CANDIDATE_FP = with_input(CANDIDATE, "fp_gap", FP_POSITIONS, "candidate-fp")
CANDIDATE_FP_OPEN = with_open_lines(CANDIDATE_FP, "candidate-fp-open")

# Registered Dec 10, before any 2022-2024 result (Luis: "retest for WR only on top of the
# current rule"): the frozen rule plus the day-ahead forecast wind at WR. On Nov 17 wind was
# judged for WR and TE pooled, beside the line, on the share right (51.8%, not kept). Here
# it is judged on points against candidate-fp-open on the same 2022-2024 pairs (`endpoint
# dev --rule candidate-fp-open-wrwind --base candidate-fp-open`). Bar, set before the run:
# the week-bootstrap 95% lower bound of points gained per disagreement above 0. A pass only
# sends it on to a judged run on seasons it hasn't seen.
CANDIDATE_FP_OPEN_WRWIND = with_input(
    CANDIDATE_FP_OPEN, "fc_wind", ("WR",), "candidate-fp-open-wrwind"
)

# Registered Dec 10, before any 2022-2024 result (Luis: "yes run the qb test"): the frozen
# rule plus FFToday's projection minus ESPN's at QB, the one position that survived the
# 2018-2021 screen over candidate-fp-open (+0.222 [+0.082, +0.349] a point; RB, WR and TE
# out). It is judged on points against candidate-fp-open on the same 2022-2024 pairs (`endpoint
# dev --rule candidate-fp-open-fft --base candidate-fp-open`). Bar, set Dec 10 before the
# screen (docs/research.md, "The screen, defined before any result"): the week-bootstrap 95%
# lower bound of points gained per disagreement above 0. A pass only sends it on to a judged
# run on seasons it hasn't seen.
CANDIDATE_FP_OPEN_FFT = with_input(CANDIDATE_FP_OPEN, "fft_gap", ("QB",), "candidate-fp-open-fft")

# Registered Dec 10, before any result (Luis: "yes start the free items 1-3"): the frozen rule,
# with FantasyPros' mid-week consensus (DynastyProcess's scrape, ``fp_fri``) standing in for
# the Sunday page when that isn't public at a pair's lock, as the opening line stands in for
# the close. Its own weight is fit on 2018-2021 like the rest. It reaches Saturday locks and
# Sunday pairs without a Sunday page, not Thursday locks (no scrape is that early). Judged on
# points against candidate-fp-open on the same 2022-2024 pairs (`endpoint dev --rule
# candidate-fp-open-fri --base candidate-fp-open`). Bar, set before the run: the
# week-bootstrap 95% lower bound of points gained per disagreement above 0. A pass only sends
# it on to a judged run on seasons it hasn't seen.
CANDIDATE_FP_OPEN_FRI = replace(
    CANDIDATE_FP_OPEN,
    name="candidate-fp-open-fri",
    fallback={**CANDIDATE_FP_OPEN.fallback, "fp_gap": "fp_fri"},
)

# Registered Dec 10, after the 2018-2021 screen and before any 2022-2024 result (Luis: "yes
# start the free items 1-3"): the frozen rule plus Sleeper's projection minus ESPN's at QB,
# RB, WR and TE, the screen's survivors (+0.299, +0.175, +0.209, +0.394 a point; K out).
# Judged on points against candidate-fp-open on the same 2022-2024 pairs (`endpoint dev
# --rule candidate-fp-open-sleeper --base candidate-fp-open`). Bar, set before the screen
# (docs/research.md, "Where accuracy could still come from"): the week-bootstrap 95% lower
# bound of points gained per disagreement above 0. A pass only sends it on to a judged run
# on seasons it hasn't seen.
CANDIDATE_FP_OPEN_SLEEPER = with_input(
    CANDIDATE_FP_OPEN, "sleeper_gap", FP_POSITIONS, "candidate-fp-open-sleeper"
)

# Registered Dec 10, before any 2022-2024 result (Luis: "yes test q players' status as its own
# input on 22-24"): the frozen rule plus ``q_prac`` at QB, RB, WR and TE (a Questionable
# player's last practice: full +1, limited 0, did not practice -1; 0 otherwise;
# backtest/injury.py). Defined after a descriptive look at 2018-2021 (ESPN's miss on
# Questionable players: full -0.4, limited -1.7, did not practice -2.8), so no screen: its
# weights are fit on 2018-2021 as usual and 2022-2024 is the test. A related feature (last
# practice DNP or limited) was looked at on 2018-2024 on Nov 17 and added nothing clear.
# Judged on points against candidate-fp-open on the same 2022-2024 pairs (`endpoint dev
# --rule candidate-fp-open-qprac --base candidate-fp-open`). Bar, set before the run: the
# week-bootstrap 95% lower bound of points gained per disagreement above 0. A pass only
# sends it on to a judged run on seasons it hasn't seen.
CANDIDATE_FP_OPEN_QPRAC = with_input(
    CANDIDATE_FP_OPEN, "q_prac", FP_POSITIONS, "candidate-fp-open-qprac"
)
# Rules defined after a look at their tuning seasons: the experiment log says so.
TUNED_AFTER_SEEING = {
    "candidate-fp-open-qprac": "yes: defined after a descriptive look at 2018-2021 (Dec 10)",
}

RULES = {
    r.name: r
    for r in (
        CANDIDATE,
        CANDIDATE_OPEN,
        CANDIDATE_FP,
        CANDIDATE_FP_OPEN,
        CANDIDATE_FP_OPEN_WRWIND,
        CANDIDATE_FP_OPEN_FFT,
        CANDIDATE_FP_OPEN_FRI,
        CANDIDATE_FP_OPEN_SLEEPER,
        CANDIDATE_FP_OPEN_QPRAC,
    )
}


# ---------- inputs ----------


def dst_rows(pw: pl.DataFrame, g: pl.DataFrame, seasons: Sequence[int]) -> pl.DataFrame:
    """ESPN's D/ST player-weeks with their NFL team (from the D/ST id), kickoff and lock."""
    team = (
        (-pl.col("espn_id") - DST_ID_BASE)
        .cast(pl.Int64)
        .replace_strict(PRO_TEAMS, default=None, return_dtype=pl.String)
    )
    # nflverse writes the Raiders as OAK through 2019
    team = pl.when((team == "LV") & (pl.col("season") <= 2019)).then(pl.lit("OAK")).otherwise(team)
    tg = nflverse.team_games(g.filter(pl.col("game_type") == "REG")).select(
        "season", "week", "team", "kickoff"
    )
    return (
        pw.filter(
            (pl.col("position") == "D/ST")
            & pl.col("season").is_in(list(seasons))
            & (pl.col("projected") >= MIN_PROJ)
            & pl.col("actual").is_not_null()
        )
        .with_columns(
            pl.col("season").cast(pl.Int32),
            pl.col("week").cast(pl.Int64),
            pl.col("espn_id").cast(pl.Int64),
            team=team,
        )
        .join(tg.with_columns(pl.col("season").cast(pl.Int32)), on=["season", "week", "team"])
        .with_columns(lock=pl.col("kickoff") - LOCK_BEFORE_KICKOFF)
    )


def with_dst_lines(dst: pl.DataFrame, g: pl.DataFrame) -> pl.DataFrame:
    """The D/ST's game and its opponent's implied total, read at the lock."""
    src = Sources()
    src.add("lines", team_lines(g.filter(pl.col("game_type") == "REG")), allowance=LINES)
    cols = ["season", "week", "team", "game_id", "opponent", "implied", "spread", "total_line"]
    parts = []
    for (lock,), grp in dst.group_by(["lock"], maintain_order=True):
        view = src.at(lock).view("lines").select(*cols, "roof", "wind", "windy")
        mine = view.select(
            "season", "week", "team", "game_id", "opponent", "implied", "spread", "roof", "wind"
        )
        theirs = view.select("season", "week", team="opponent", opp_implied="implied")
        parts.append(
            grp.join(mine, on=["season", "week", "team"]).join(
                theirs, on=["season", "week", "team"]
            )
        )
    return pl.concat(parts, how="vertical_relaxed").with_columns(
        miss=pl.col("actual") - pl.col("projected")
    )


def with_q_tag(pf: pl.DataFrame, injuries: pl.DataFrame, g: pl.DataFrame) -> pl.DataFrame:
    """``q_tag`` (1 = Questionable on the final report) and ``q_tag_at``, read at each
    player's lock. Players not on the report get 0, known from the report's stamp."""
    ints = [pl.col("season").cast(pl.Int64), pl.col("week").cast(pl.Int64)]
    rep = nflverse.stamp_by_team_week(injuries.with_columns(ints), g, nflverse.INJURY_LEAD)
    src = Sources()
    src.add("injuries", rep.select("season", "week", "gsis_id", "report_status", "available_at"))
    parts = []
    for (lock,), grp in pf.group_by(["lock"], maintain_order=True):
        view = (
            src.at(lock)
            .view("injuries")
            .filter(pl.col("report_status") == "Questionable")
            .select("season", "week", "gsis_id", q=pl.lit(1.0))
            .unique()
        )
        parts.append(grp.join(view, on=["season", "week", "gsis_id"], how="left"))
    out = pl.concat(parts, how="vertical_relaxed")
    return out.with_columns(
        q_tag=pl.col("q").fill_null(0.0), q_tag_at=pl.col("kickoff") - nflverse.INJURY_LEAD
    ).drop("q")


def with_forecast_wind(pf: pl.DataFrame, fc: pl.DataFrame) -> pl.DataFrame:
    """``fc_wind`` and ``fc_wind_at`` from the game's day-ahead forecast; null when no
    forecast was stored (unknown)."""
    f = fc.select("game_id", fc_wind="fc_wind", fc_wind_at="available_at")
    return pf.join(f, on="game_id", how="left")


def with_red_zone(pf: pl.DataFrame, team: pl.DataFrame, player: pl.DataFrame) -> pl.DataFrame:
    """``rz_pg``: red-zone targets plus carries per team game, earlier weeks this season,
    read at the week's first lock; null before the team has played."""
    src = Sources()
    src.add("team", team, after_game=True)
    src.add("player", player, after_game=True)
    parts = []
    for (season, week), wk in pf.group_by(list(WEEK), maintain_order=True):
        first = wk["lock"].min()
        snap = src.at(first)
        before = (pl.col("season") == season) & (pl.col("week") < week)
        n = snap.view("team").filter(before).group_by("team").agg(n_games=pl.len())
        rz = (
            snap.view("player")
            .filter(before)
            .group_by("team", "player_id")
            .agg(rz_total=pl.col("rz").sum())
        )
        parts.append(
            wk.join(n, on="team", how="left")
            .join(rz, left_on=["team", "gsis_id"], right_on=["team", "player_id"], how="left")
            .with_columns(
                rz_pg=pl.when(pl.col("n_games") > 0).then(
                    pl.col("rz_total").fill_null(0) / pl.col("n_games")
                ),
                rz_pg_at=pl.lit(first),
            )
            .drop("n_games", "rz_total")
        )
    return pl.concat(parts, how="vertical_relaxed")


def frame(
    pf: pl.DataFrame,
    dst: pl.DataFrame,
    injuries: pl.DataFrame,
    fc: pl.DataFrame,
    team: pl.DataFrame,
    player: pl.DataFrame,
    g: pl.DataFrame,
) -> pl.DataFrame:
    """Every input with its public time, for QB/RB/WR/TE/K (``pf`` from
    ``explore.player_frame``) and D/ST (``with_dst_lines``)."""
    keep = [
        "season", "week", "espn_id", "name", "position", "projected", "actual", "miss",
        "team", "gsis_id", "game_id", "opponent", "kickoff", "lock", "implied", "spread",
    ]  # fmt: skip
    skill = pf.select(keep).with_columns(opp_implied=pl.lit(None, pl.Float64))
    skill = with_q_tag(skill, injuries, g)
    d = dst.with_columns(
        name=pl.col("name") if "name" in dst.columns else pl.lit(None, pl.String),
        gsis_id=pl.lit(None, pl.String),
        q_tag=pl.lit(0.0),
        q_tag_at=pl.col("lock"),
    ).select(*keep, "opp_implied", "q_tag", "q_tag_at")
    out = pl.concat(
        [skill.select(d.columns), d.select(d.columns)], how="vertical_relaxed"
    ).with_columns(
        implied_at=pl.col("lock"),
        spread_at=pl.col("lock"),
        opp_implied_at=pl.col("lock"),
    )
    out = with_forecast_wind(out, fc)
    return with_red_zone(out, team, player)


def rank_points(pw: pl.DataFrame) -> pl.DataFrame:
    """ESPN's projection at each rank, per season, week and position, over every player
    ESPN projected that week: a FantasyPros rank in ESPN's points (rank 3 = the
    third-highest ESPN projection). The curve uses later games' projections too; it sets
    the scale only, not the order."""
    return (
        pw.filter(pl.col("projected").is_not_null())
        .with_columns(
            rank_ecr=pl.col("projected")
            .rank("ordinal", descending=True)
            .over("season", "week", "position")
            .cast(pl.Int64)
        )
        .select(
            pl.col("season").cast(pl.Int32),
            pl.col("week").cast(pl.Int64),
            "position",
            "rank_ecr",
            fp_pts=pl.col("projected").cast(pl.Float64),
        )  # fmt: skip
    )


def with_fp(df: pl.DataFrame, fp: pl.DataFrame, pw: pl.DataFrame) -> pl.DataFrame:
    """``fp_gap`` and ``fp_gap_at`` from ``fp_sunday.consensus``: the consensus rank on the
    same position's page, as ESPN points, minus ESPN's projection. ``fp_gap_at`` is the
    page stamp minus the 60-minute allowance. Null when unranked, unmapped, or not public
    by the player's own lock (at a pair's earlier lock ``score_pairs`` checks again)."""
    keys = ["season", "week", "espn_id", "position"]
    c = fp.select(
        pl.col("season").cast(pl.Int32), pl.col("week").cast(pl.Int64),
        pl.col("espn_id").cast(pl.Int64), "position", "rank_ecr", fp_gap_at="fp_at",
    )  # fmt: skip
    out = (
        df.drop("fp_gap", "fp_gap_at", strict=False)
        .with_columns(
            pl.col("season").cast(pl.Int32),
            pl.col("week").cast(pl.Int64),
            pl.col("espn_id").cast(pl.Int64),
        )  # fmt: skip
        .join(c, on=keys, how="left")
        .join(rank_points(pw), on=["season", "week", "position", "rank_ecr"], how="left")
    )
    known = pl.col("fp_gap_at") <= pl.col("lock")
    return out.with_columns(
        fp_gap=pl.when(known).then(pl.col("fp_pts") - pl.col("projected").cast(pl.Float64))
    ).drop("rank_ecr", "fp_pts")


def with_fp_fri(df: pl.DataFrame, fri: pl.DataFrame, pw: pl.DataFrame) -> pl.DataFrame:
    """``fp_fri``: FantasyPros' consensus from DynastyProcess's mid-week scrape
    (``fantasypros.load_weekly``: mostly Fridays from 2021, Thursdays in 2020), read as
    ``fp_gap`` reads the Sunday page: the scrape's order of ``ecr`` within the week's
    position page, as ESPN points at that rank (``rank_points``), minus ESPN's projection.
    ``fp_gap``'s fallback when the Sunday page isn't public at a pair's lock (Dec 10).
    ``fp_fri_at`` is the end of the scrape day (UTC; the scrape time isn't kept). Null when
    unscraped, unmapped, or not public by the player's own lock."""
    keys = ["season", "week", "espn_id", "position"]
    f = (
        fri.select(
            pl.col("season").cast(pl.Int32),
            pl.col("week").cast(pl.Int64),
            pl.col("espn_id").cast(pl.Int64),
            "position",
            "ecr",
            fp_fri_at="available_at",
        )  # fmt: skip
        .with_columns(
            rank_ecr=pl.col("ecr").rank("ordinal").over("season", "week", "position").cast(pl.Int64)
        )
        .drop("ecr")
    )
    out = (
        df.drop("fp_fri", "fp_fri_at", strict=False)
        .with_columns(
            pl.col("season").cast(pl.Int32),
            pl.col("week").cast(pl.Int64),
            pl.col("espn_id").cast(pl.Int64),
        )  # fmt: skip
        .join(f, on=keys, how="left")
        .join(rank_points(pw), on=["season", "week", "position", "rank_ecr"], how="left")
    )
    known = pl.col("fp_fri_at") <= pl.col("lock")
    return out.with_columns(
        fp_fri=pl.when(known).then(pl.col("fp_pts") - pl.col("projected").cast(pl.Float64))
    ).drop("rank_ecr", "fp_pts")


def with_fft(df: pl.DataFrame, fft: pl.DataFrame) -> pl.DataFrame:
    """``fft_gap``: FFToday's projection (its stat line in ESPN PPR points, ``fftoday.py``)
    minus ESPN's; ``fft_gap_at``: the player's lock, since FFToday's archived number is its
    last before the games and stands in for the one at the lock (``fftoday.ALLOWANCE``).
    Null when FFToday didn't list the player or the name didn't match (``fftoday.match``)."""
    from filmroom.fftoday import ALLOWANCE

    keys = ["season", "week", "espn_id"]
    f = (
        fft.drop_nulls("espn_id")
        .select(
            pl.col("season").cast(pl.Int32),
            pl.col("week").cast(pl.Int64),
            pl.col("espn_id").cast(pl.Int64),
            "fft_pts",
        )  # fmt: skip
        .unique(keys, keep="none")
    )
    out = (
        df.drop("fft_gap", "fft_gap_at", strict=False)
        .with_columns(
            pl.col("season").cast(pl.Int32),
            pl.col("week").cast(pl.Int64),
            pl.col("espn_id").cast(pl.Int64),
        )  # fmt: skip
        .join(f, on=keys, how="left")
    )
    return out.with_columns(
        fft_gap=pl.col("fft_pts") - pl.col("projected").cast(pl.Float64),
        fft_gap_at=pl.col("kickoff") - ALLOWANCE.after_lock,
    ).drop("fft_pts")


def with_sleeper(df: pl.DataFrame, sl: pl.DataFrame) -> pl.DataFrame:
    """``sleeper_gap``: Sleeper's PPR projection (Rotowire's numbers, ``sleeper.player_weeks``)
    minus ESPN's. ``sleeper_gap_at``: the player's own lock, as ESPN's stored projection and
    FFToday's archived number are read; at an earlier lock in a pair it is unknown. The Dec 10
    rewrite check found the archive keeps Sleeper's last number before the games
    (docs/research.md). Null when Sleeper has no row for the player."""
    keys = ["season", "week", "espn_id"]
    f = sl.select(
        pl.col("season").cast(pl.Int32), pl.col("week").cast(pl.Int64),
        pl.col("espn_id").cast(pl.Int64), "sleeper",
    ).unique(keys, keep="none")  # fmt: skip
    out = (
        df.drop("sleeper_gap", "sleeper_gap_at", strict=False)
        .with_columns(
            pl.col("season").cast(pl.Int32),
            pl.col("week").cast(pl.Int64),
            pl.col("espn_id").cast(pl.Int64),
        )  # fmt: skip
        .join(f, on=keys, how="left")
    )
    return out.with_columns(
        sleeper_gap=pl.col("sleeper") - pl.col("projected").cast(pl.Float64),
        sleeper_gap_at=pl.col("lock"),
    ).drop("sleeper")


# Play-by-play columns for the opponent's offense (the Dec 10 D/ST inputs).
OFFENSE_PBP_COLS = [
    "game_id", "season", "week", "season_type", "posteam", "qb_dropback", "sack",
    "interception", "fumble_lost", "pass_attempt", "passer_player_id",
]  # fmt: skip
DST_INPUTS = ("opp_sack_rate", "opp_to_pg", "opp_qb_out")


def offense_table(pbp: pl.DataFrame, g: pl.DataFrame) -> pl.DataFrame:
    """Per team-game offense: dropbacks, sacks taken, giveaways (interceptions thrown plus
    fumbles lost) and the starting QB (the passer with the most attempts; ties by id),
    stamped like stats (kickoff + 1 day)."""
    p = pbp.filter((pl.col("season_type") == "REG") & pl.col("posteam").is_not_null())
    keys = ["game_id", "season", "week"]
    num = lambda c: pl.col(c).cast(pl.Float64).fill_null(0.0)  # noqa: E731
    team = p.group_by(*keys, team="posteam").agg(
        dropbacks=num("qb_dropback").sum(),
        sacks=num("sack").sum(),
        giveaways=(num("interception") + num("fumble_lost")).sum(),
    )
    qb = (
        p.filter((num("pass_attempt") == 1) & pl.col("passer_player_id").is_not_null())
        .group_by("game_id", "posteam", "passer_player_id")
        .agg(att=pl.len())
        .sort(
            ["game_id", "posteam", "att", "passer_player_id"],
            descending=[False, False, True, False],
        )
        .group_by("game_id", "posteam", maintain_order=True)
        .first()
        .select("game_id", team="posteam", starter="passer_player_id")
    )
    team = team.join(qb, on=["game_id", "team"], how="left").with_columns(
        pl.col("season").cast(pl.Int64), pl.col("week").cast(pl.Int64)
    )
    return nflverse.stamp_stats(team, g)


def with_dst_inputs(
    df: pl.DataFrame, offense: pl.DataFrame, injuries: pl.DataFrame
) -> pl.DataFrame:
    """D/ST inputs on the opponent's offense (registered Dec 10, docs/research.md):

    - ``opp_sack_rate``: sacks taken per dropback in its earlier games this season;
    - ``opp_to_pg``: giveaways per game in its earlier games this season;
      both read at the week's first lock (stats are public at kickoff + 1 day), null
      before its first game;
    - ``opp_qb_out``: 1 when the QB who started its most recent game is listed Out or
      Doubtful on this week's final injury report, else 0; public at kickoff - 24 h (the
      report, as ``q_tag``); null before its first game. A starter moved to injured reserve
      before the report isn't on it and reads 0. (Weekly rosters were the first choice, but
      their game-day inactive status starts only in 2019-2020, so the input would mean
      different things by season.)

    ``injuries`` is nflverse's injury reports (season, week, team, gsis_id, report_status).
    Other positions get nulls."""
    cols = [*DST_INPUTS, *(f"{c}_at" for c in DST_INPUTS)]
    base = df.drop(cols, strict=False)
    d = base.filter(pl.col("position") == "D/ST")
    rest = base.filter(pl.col("position") != "D/ST")
    off = offense.select("season", "week", "team", "kickoff", "available_at", "dropbacks",
                         "sacks", "giveaways", "starter")  # fmt: skip
    out_rep = injuries.filter(pl.col("report_status").is_in(["Out", "Doubtful"])).select(
        pl.col("season").cast(pl.Int64), pl.col("week").cast(pl.Int64), "team", "gsis_id",
        listed_out=pl.lit(1),
    ).unique()  # fmt: skip
    parts = []
    for (season, week), wk in d.group_by(list(WEEK), maintain_order=True):
        first = wk["lock"].min()
        before = off.filter(
            (pl.col("season") == season)
            & (pl.col("week") < week)
            & (pl.col("available_at") <= first)
        )
        agg = before.group_by("team").agg(
            n_games=pl.len(), db=pl.col("dropbacks").sum(), sk=pl.col("sacks").sum(),
            gv=pl.col("giveaways").sum(),
        )  # fmt: skip
        last = before.sort("kickoff").group_by("team", maintain_order=True).last()
        last = last.select("team", "starter")
        today = out_rep.filter((pl.col("season") == season) & (pl.col("week") == week)).select(
            "team", "gsis_id", "listed_out"
        )
        x = (
            wk.join(agg, left_on="opponent", right_on="team", how="left")
            .join(last, left_on="opponent", right_on="team", how="left")
            .join(today, left_on=["opponent", "starter"], right_on=["team", "gsis_id"], how="left")
        )
        parts.append(
            x.with_columns(
                opp_sack_rate=pl.when(pl.col("db") > 0).then(pl.col("sk") / pl.col("db")),
                opp_to_pg=pl.when(pl.col("n_games") > 0).then(pl.col("gv") / pl.col("n_games")),
                opp_qb_out=pl.when(pl.col("starter").is_not_null()).then(
                    pl.col("listed_out").fill_null(0).cast(pl.Float64)
                ),
                opp_sack_rate_at=pl.lit(first),
                opp_to_pg_at=pl.lit(first),
                opp_qb_out_at=pl.col("kickoff") - nflverse.INJURY_LEAD,
            ).drop("n_games", "db", "sk", "gv", "starter", "listed_out")
        )
    nulls = [pl.lit(None, pl.Float64).alias(c) for c in DST_INPUTS] + [
        pl.lit(None, pl.Datetime("us", "UTC")).alias(f"{c}_at") for c in DST_INPUTS
    ]
    return pl.concat([*parts, rest.with_columns(nulls)], how="diagonal_relaxed")


def with_first_back(df: pl.DataFrame, snaps: pl.DataFrame, g: pl.DataFrame) -> pl.DataFrame:
    """``first_back`` (QB/RB/WR/TE; registered Dec 10, docs/research.md): 1 when the player
    took offensive snaps for his team in an earlier game this season but none in its most
    recent game; 0 when he played in that game or never earlier this season; null in his
    team's first game. Read at the week's first lock (snap counts are public at kickoff + 1
    day). ``snaps``: one row per game and player who took an offensive snap (``game_id``,
    ``team``, ``gsis_id``), from nflverse snap counts mapped to gsis ids."""
    base = df.drop("first_back", "first_back_at", strict=False)
    skill = pl.col("position").is_in(list(SKILL)) & pl.col("gsis_id").is_not_null()
    d, rest = base.filter(skill), base.filter(~skill)
    tg = nflverse.team_games(g.filter(pl.col("game_type") == "REG")).with_columns(
        pl.col("season").cast(pl.Int64), pl.col("week").cast(pl.Int64),
        available_at=pl.col("kickoff") + nflverse.STATS_LAG,
    ).select("season", "week", "team", "game_id", "kickoff", "available_at")  # fmt: skip
    played = snaps.select("game_id", "team", "gsis_id").unique()
    parts = []
    for (season, week), wk in d.group_by(list(WEEK), maintain_order=True):
        first = wk["lock"].min()
        before = tg.filter(
            (pl.col("season") == season)
            & (pl.col("week") < week)
            & (pl.col("available_at") <= first)
        )
        last = (
            before.sort("kickoff")
            .group_by("team", maintain_order=True)
            .last()
            .select("team", last_game="game_id")
        )
        mine = played.join(before.select("game_id", "team"), on=["game_id", "team"])
        ever = mine.group_by("team", "gsis_id").agg(
            played_any=pl.lit(True), games=pl.col("game_id")
        )
        x = wk.join(last, on="team", how="left").join(ever, on=["team", "gsis_id"], how="left")
        in_last = pl.col("games").list.contains(pl.col("last_game")).fill_null(False)
        parts.append(
            x.with_columns(
                first_back=pl.when(pl.col("last_game").is_null()).then(None)
                .when(in_last).then(0.0)
                .when(pl.col("played_any").fill_null(False)).then(1.0)
                .otherwise(0.0),
                first_back_at=pl.lit(first),
            ).drop("last_game", "played_any", "games")
        )  # fmt: skip
    return pl.concat(
        [*parts, rest.with_columns(first_back=pl.lit(None, pl.Float64),
                                   first_back_at=pl.lit(None, pl.Datetime("us", "UTC")))],
        how="diagonal_relaxed",
    )  # fmt: skip


def with_opens(df: pl.DataFrame, opens: pl.DataFrame) -> pl.DataFrame:
    """The team's opening lines as the closes they predict (``ausbet.expected_close``),
    each stamped ``{input}_at`` = ``open_at``. Null where the file has no open."""
    o = opens.select(
        "game_id", "team", *OPEN_LINES.values(),
        *(pl.col("open_at").alias(f"{c}_at") for c in OPEN_LINES.values()),
    )  # fmt: skip
    drop = [c for c in o.columns if c not in ("game_id", "team")]
    return df.drop(drop, strict=False).join(o, on=["game_id", "team"], how="left")


def transfer_check(
    df: pl.DataFrame, rule: Rule, seasons: Sequence[int] = FIT, *, B: int = 500
) -> list[tuple[str, str, int, object, object]]:
    """Do the slopes fit on closing lines carry over to the opening line's expected
    close? Per position, on the same player-weeks (opening line known), the rule fit
    once on closes and once with each line input read from its open. Fit seasons only."""
    if not set(seasons) <= set(FIT):
        raise ValueError(f"checks read {FIT[0]}-{FIT[-1]} only; got {sorted(seasons)}")
    d0 = df.filter(pl.col("season").is_in(list(seasons)))
    out = []
    for pos, feats in rule.features.items():
        lines = [f for f in feats if f in OPEN_LINES]
        if not lines:
            continue
        d = d0.filter(
            (pl.col("position") == pos)
            & pl.all_horizontal(pl.col(OPEN_LINES[f]).is_not_null() for f in lines)
        )
        fits = []
        for use_open in (False, True):
            cols = {f: (OPEN_LINES[f] if use_open and f in OPEN_LINES else f) for f in feats}
            means = {f: float(d[c].cast(pl.Float64).mean() or 0.0) for f, c in cols.items()}
            x = d.with_columns(
                pl.col(c).cast(pl.Float64).fill_null(means[f]).alias(f"x_{f}")
                for f, c in cols.items()
            )
            x = centered(x, ["projected", *(f"x_{f}" for f in feats)])
            n, co = ols(x, "miss", ["projected_c", *(f"x_{f}_c" for f in feats)], B=B)
            fits.append((n, {f: c for f, c in zip(feats, co[2:], strict=True)}))
        for f in lines:
            out.append((pos, f, fits[0][0], fits[0][1][f], fits[1][1][f]))
    return out


@dataclass(frozen=True)
class Screened:
    position: str
    feature: str
    n: int  # player-weeks with the input known at their lock
    share: float  # of the position's player-weeks in the screen seasons
    slope: object  # explore.Coef: points of ESPN miss per unit
    sd: float
    p: float
    survives: bool


def screen(
    df: pl.DataFrame,
    rule: Rule,
    feature: str,
    seasons: Sequence[int] = FIT,
    *,
    B: int = 500,
    q: float = 0.10,
) -> list[Screened]:
    """A new input, on the fit seasons only (edge-research §3.6): per position, ESPN's
    miss on the input, holding ESPN's projection and the rule's inputs at that position
    fixed (unknown ones at their mean), on player-weeks where the input is known at the
    player's lock. Benjamini-Hochberg at ``q`` over the positions decides which survive.
    Positions where the input is never known (a source without kickers) are left out of
    the screen and of the Benjamini-Hochberg family."""
    return screen_family(df, rule, [feature], seasons, B=B, q=q)


def screen_family(
    df: pl.DataFrame,
    rule: Rule,
    features: Sequence[str],
    seasons: Sequence[int] = FIT,
    *,
    B: int = 500,
    q: float = 0.10,
) -> list[Screened]:
    """``screen`` for several inputs at once, with one Benjamini-Hochberg family over every
    (input, position) screened: the Dec 10 D/ST inputs are screened together."""
    from filmroom.backtest.coverage import _p, bh

    if not set(seasons) <= set(FIT):
        raise ValueError(f"screens read {FIT[0]}-{FIT[-1]} only; got {sorted(seasons)}")
    d0 = df.filter(pl.col("season").is_in(list(seasons)))
    rows = []
    for feature in features:
        for pos, feats in rule.features.items():
            allp = d0.filter(pl.col("position") == pos)
            d = allp.filter(pl.col(feature).is_not_null())
            if d.height == 0:
                continue
            means = {f: float(d[f].cast(pl.Float64).mean() or 0.0) for f in feats}
            d = d.with_columns(pl.col(f).cast(pl.Float64).fill_null(means[f]) for f in feats)
            d = centered(d, ["projected", *feats, feature])
            xs = ["projected_c", *(f"{f}_c" for f in feats), f"{feature}_c"]
            n, co = ols(d, "miss", xs, B=B)
            c = co[-1]
            rows.append([pos, feature, n, n / max(allp.height, 1), c,
                         float(d[feature].std() or 0.0), _p(c.est, c.lo, c.hi)])  # fmt: skip
    keep = bh([r[6] for r in rows], q)
    return [
        Screened(pos, feature, n, share, c, sd, p, k)
        for (pos, feature, n, share, c, sd, p), k in zip(rows, keep, strict=True)
    ]


def missing_inputs(df: pl.DataFrame, weights: Mapping[str, Mapping[str, object]]) -> list[str]:
    """Inputs a rule uses that have no known value at all in ``df`` (a source not loaded
    for these seasons would otherwise nudge nothing, silently)."""
    out = []
    for pos, ws in weights.items():
        d = df.filter(pl.col("position") == pos)
        for f in ws:
            if f not in d.columns or d[f].is_not_null().sum() == 0:
                out.append(f"{pos} {f}")
    return out


# ---------- fitting and scoring ----------


@dataclass(frozen=True)
class Weight:
    weight: float  # points per unit, used for scoring
    raw: float  # the fitted slope before shrinkage
    se: float  # from resampling weeks
    mean: float  # fit-season mean: the value an unknown input takes
    # the same, for the rule's fallback column (fit with the fallback in the input's place)
    fb_weight: float | None = None
    fb_raw: float | None = None
    fb_se: float | None = None
    fb_mean: float | None = None


Fitted = dict[str, dict[str, Weight]]


def fit(
    df: pl.DataFrame, rule: Rule, seasons: Iterable[int], *, B: int = 0, shrink: bool = False
) -> Fitted:
    """Per position, ESPN's miss on its centered projection and the rule's inputs. With
    ``shrink``, each slope is multiplied by its reliability, 1 - SE^2 / slope^2 (floored
    at 0; edge-research §3.5). Unknown inputs are filled with the mean before fitting."""
    d0 = df.filter(pl.col("season").is_in(list(seasons)))
    out: Fitted = {}

    def slopes(d: pl.DataFrame, cols: Mapping[str, str]) -> dict[str, tuple[float, ...]]:
        """input -> (shrunk weight, raw, se, mean), reading each input from ``cols``."""
        means = {f: float(d[c].cast(pl.Float64).mean() or 0.0) for f, c in cols.items()}
        x = d.with_columns(
            pl.col(c).cast(pl.Float64).fill_null(means[f]).alias(f"x_{f}") for f, c in cols.items()
        )
        x = centered(x, ["projected", *(f"x_{f}" for f in cols)])
        _, coefs = ols(x, "miss", ["projected_c", *(f"x_{f}_c" for f in cols)], B=B)
        res = {}
        for f, c in zip(cols, coefs[2:], strict=True):
            se = (c.hi - c.lo) / 3.92 if B else float("nan")
            rel = max(0.0, 1.0 - se**2 / c.est**2) if (shrink and c.est) else 1.0
            res[f] = (c.est * rel, c.est, se, means[f])
        return res

    for pos, feats in rule.features.items():
        d = d0.filter(pl.col("position") == pos)
        main = slopes(d, {f: f for f in feats})
        out[pos] = {f: Weight(*main[f]) for f in feats}
        fbs = [f for f in feats if f in rule.fallback]
        # The opening lines stand in together (a game's open replaces its close, implied and
        # spread at once); any other fallback is fit on its own, so adding one (fp_gap's
        # mid-week read, Dec 10) leaves the line fallbacks' weights as they were.
        groups = [[f for f in fbs if f in OPEN_LINES], *([f] for f in fbs if f not in OPEN_LINES)]
        for grp in (g for g in groups if g):
            # The fallback's own slopes: same inputs, each fallback in the group read in its
            # input's place, on player-weeks where every fallback in the group is known.
            known = pl.all_horizontal(pl.col(rule.fallback[f]).is_not_null() for f in grp)
            alt = slopes(d.filter(known), {f: rule.fallback[f] if f in grp else f for f in feats})
            for f in grp:
                w, raw, se, mean = alt[f]
                out[pos][f] = replace(out[pos][f], fb_weight=w, fb_raw=raw, fb_se=se,
                                      fb_mean=mean)  # fmt: skip
    return out


LINE_INPUTS = ("implied", "spread", "opp_implied")
# Sensitivity only: closing lines used at an earlier lock the same day. Stands in for the
# line that was posted then (an opening-and-closing archive would replace it).
SAME_DAY_LINES = {f: timedelta(hours=12) for f in LINE_INPUTS}
# Sensitivity only: an opening line must be stamped 2.5 days before the lock, so it never
# reaches a Thursday lock (in case the open is taken later in the week than assumed).
NO_THURSDAY_OPEN = {fb: -timedelta(days=2, hours=12) for fb in OPEN_LINES.values()}


def opener_used(p: pl.DataFrame) -> int:
    """Pairs where a side's close wasn't public at the pair lock but its open was."""
    if "a_implied_open_at" not in p.columns or "position" not in p.columns:
        return 0  # cross-position pairs are RB/WR/TE, which read no lines
    lock = pl.col("pair_lock")
    side = [
        (pl.col(f"{x}implied_at") > lock) & (pl.col(f"{x}implied_open_at") <= lock)
        & pl.col(f"{x}implied_open").is_not_null()
        for x in ("a_", "b_")
    ]  # fmt: skip
    return p.filter(pl.col("position").is_in(["QB", "K", "D/ST"]) & (side[0] | side[1])).height


def _nudge(
    prefix: str,
    f: str,
    w: Weight,
    lock: pl.Expr,
    allow: Mapping[str, timedelta],
    fallback: Mapping[str, str],
) -> pl.Expr:
    """One input's nudge at the pair lock: from the input if public, else from its
    fallback if that is (with the fallback's own weight and mean when fit), else 0."""
    x = pl.col(f"{prefix}{f}").cast(pl.Float64)
    known = (pl.col(f"{prefix}{f}_at") <= lock + allow.get(f, timedelta(0))) & x.is_not_null()
    out = pl.when(known).then((x - w.mean) * w.weight)
    if f in fallback:
        fb = fallback[f]
        y = pl.col(f"{prefix}{fb}").cast(pl.Float64)
        fb_known = (pl.col(f"{prefix}{fb}_at") <= lock + allow.get(fb, timedelta(0))) & (
            y.is_not_null()
        )
        fw = w.weight if w.fb_weight is None else w.fb_weight
        fm = w.mean if w.fb_mean is None else w.fb_mean
        out = out.when(fb_known).then((y - fm) * fw)
    return out.otherwise(pl.lit(0.0))


def score_pairs(
    pairs: pl.DataFrame,
    weights: Fitted,
    allow: Mapping[str, timedelta] | None = None,
    fallback: Mapping[str, str] | None = None,
) -> pl.DataFrame:
    """``a_score``/``b_score``: ESPN's projection plus the nudges, each input read at the
    pair's lock (``pair_lock``), plus any named extra ``allow`` per input. An input not
    public then reads its ``fallback`` column if that one is; otherwise it takes its
    fit-season mean. Each side takes its own position's weights: ``a_position`` and
    ``b_position`` in cross-position pairs, else the pair's ``position``."""
    allow = allow or {}
    fallback = fallback or {}
    lock = pl.col("pair_lock")
    out = {}
    for side in ("a_", "b_"):
        expr = pl.col(f"{side}projected")
        position = pl.col(f"{side}position" if f"{side}position" in pairs.columns else "position")
        for pos, ws in weights.items():
            nudge = sum(
                (_nudge(side, f, w, lock, allow, fallback) for f, w in ws.items()),
                pl.lit(0.0),
            )
            expr = pl.when(position == pos).then(pl.col(f"{side}projected") + nudge).otherwise(expr)
        out[f"{side}score"] = expr
    return pairs.with_columns(**out)


def pairs_for(df: pl.DataFrame, positions: Sequence[str], *, cross: bool = False) -> pl.DataFrame:
    """Close pairs at ``positions`` with the pair's lock and ESPN's pick: same-position
    pairs, or with ``cross`` pairs of two different ``positions`` (``grade.cross_pairs``)."""
    if cross:
        p = grade.cross_pairs(
            df, group=WEEK, positions=positions, min_proj=MIN_PROJ, max_gap=MAX_GAP
        )
    else:
        p = grade.close_pairs(
            df, group=("season", "week", "position"), positions=positions, min_proj=MIN_PROJ,
            max_gap=MAX_GAP,
        )  # fmt: skip
    p = p.filter(pl.col("gap") < MAX_GAP)
    p = p.with_columns(
        pair_lock=pl.min_horizontal("a_lock", "b_lock"),
        same_lock=pl.col("a_lock") == pl.col("b_lock"),
    )
    return grade.with_pick(p, "espn", "projected")


def judged(
    df: pl.DataFrame,
    weights: Fitted,
    positions: Sequence[str],
    allow: Mapping[str, timedelta] | None = None,
    fallback: Mapping[str, str] | None = None,
    *,
    cross: bool = False,
) -> pl.DataFrame:
    p = score_pairs(pairs_for(df, positions, cross=cross), weights, allow, fallback)
    return grade.with_pick(p, "rule", "score")


# ---------- the endpoint statistic ----------


def t_quantile(p: float, dof: int) -> float:
    """Student t quantile (Cornish-Fisher expansion; good to about 0.01 for dof >= 5)."""
    z = _norm_ppf(p)
    g1 = (z**3 + z) / 4
    g2 = (5 * z**5 + 16 * z**3 + 3 * z) / 96
    g3 = (3 * z**7 + 19 * z**5 + 17 * z**3 - 15 * z) / 384
    g4 = (79 * z**9 + 776 * z**7 + 1482 * z**5 - 1920 * z**3 - 945 * z) / 92160
    v = float(dof)
    return z + g1 / v + g2 / v**2 + g3 / v**3 + g4 / v**4


def _norm_ppf(p: float) -> float:
    lo, hi = -10.0, 10.0
    for _ in range(100):
        mid = (lo + hi) / 2
        if 0.5 * math.erfc(-mid / math.sqrt(2)) < p:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


NAN = float("nan")


@dataclass(frozen=True)
class Endpoint:
    n: int  # disagreements
    weeks: int
    pts: float  # points gained per disagreement (the goal, decided Nov 17)
    pts_lo: float  # 95% week bootstrap
    pts_hi: float
    pts_t_lo: float  # cluster-robust t interval, G - 1 dof
    pts_t_hi: float
    pts_sd: float  # per-disagreement SD with week clustering (cluster SE * sqrt(n))
    rate: float  # share right (the Nov 12 bar, reported alongside)
    boot: grade.Rate  # 95% week bootstrap
    t_lo: float  # cluster-robust t interval, G - 1 dof
    t_hi: float
    deff: float  # design effect on the share: cluster variance / independent variance
    pairs: int  # pairs where both pick

    @property
    def n_eff(self) -> float:
        return self.n / self.deff if self.deff else NAN

    @property
    def passes(self) -> bool:
        """The decided goal: more points than ESPN's picks, lower bound above 0."""
        return self.pts_lo > 0

    @property
    def passes_rate(self) -> bool:
        return self.boot.lo > 0.5

    def __str__(self) -> str:
        return (
            f"{self.pts:+.2f} pts per disagreement (week bootstrap {self.pts_lo:+.2f} to "
            f"{self.pts_hi:+.2f}; cluster t {self.pts_t_lo:+.2f} to {self.pts_t_hi:+.2f}); "
            f"right on {self.rate:.1%} of {self.n} (week bootstrap "
            f"{self.boot.lo:.1%}-{self.boot.hi:.1%}; cluster t {self.t_lo:.1%}-{self.t_hi:.1%}); "
            f"{self.weeks} weeks, deff {self.deff:.1f}, n_eff {self.n_eff:.0f}; {self.pairs} pairs"
        )


def _cluster_se(agg: pl.DataFrame, mean: float, n: int) -> float:
    """Week-clustered SE of a mean, from per-week sums ``s`` and counts ``k``."""
    G = agg.height
    resid = agg.select(((pl.col("s") - mean * pl.col("k")) ** 2).sum()).item()
    return math.sqrt(G / (G - 1) * resid / n**2)


def _week_mean_ci(df: pl.DataFrame, col: str, *, B: int, seed: int = 7) -> tuple[float, float]:
    """95% interval for the mean of ``col`` from resampling whole weeks."""
    agg = df.group_by(WEEK).agg(s=pl.col(col).sum(), k=pl.len()).sort(WEEK)
    s, k = agg["s"].to_list(), agg["k"].to_list()
    if not k:
        return NAN, NAN
    rnd = random.Random(seed)
    draws = []
    for _ in range(B):
        idx = rnd.choices(range(len(k)), k=len(k))
        tot = sum(k[i] for i in idx)
        draws.append(sum(s[i] for i in idx) / tot if tot else NAN)
    draws.sort()
    return draws[int(0.025 * B)], draws[int(0.975 * B)]


def endpoint(pairs: pl.DataFrame, *, B: int = 2000, seed: int = 7) -> Endpoint:
    r, e = pl.col("rule_right"), pl.col("espn_right")
    both = pairs.filter(r.is_not_null() & e.is_not_null())
    margin = (pl.col("a_actual") - pl.col("b_actual")).abs()
    dis = both.filter(r != e).with_columns(
        hit=r.cast(pl.Float64), gained=pl.when(r).then(margin).otherwise(-margin)
    )
    boot = grade.week_bootstrap(dis, r, B=B, seed=seed)
    pts_lo, pts_hi = _week_mean_ci(dis, "gained", B=B, seed=seed)
    G, n = dis.select(WEEK).unique().height, dis.height
    if n == 0 or G < 2:
        return Endpoint(n, G, NAN, pts_lo, pts_hi, NAN, NAN, NAN, NAN, boot, NAN, NAN, NAN,
                        both.height)  # fmt: skip
    tq = t_quantile(0.975, G - 1)
    p = dis["hit"].mean()
    se_p = _cluster_se(dis.group_by(WEEK).agg(s=pl.col("hit").sum(), k=pl.len()), p, n)
    g = dis["gained"].mean()
    se_g = _cluster_se(dis.group_by(WEEK).agg(s=pl.col("gained").sum(), k=pl.len()), g, n)
    var_i = p * (1 - p) / n
    return Endpoint(
        n=n,
        weeks=G,
        pts=g,
        pts_lo=pts_lo,
        pts_hi=pts_hi,
        pts_t_lo=g - tq * se_g,
        pts_t_hi=g + tq * se_g,
        pts_sd=se_g * math.sqrt(n),
        rate=p,
        boot=boot,
        t_lo=p - tq * se_p,
        t_hi=p + tq * se_p,
        deff=se_p**2 / var_i if var_i else NAN,
        pairs=both.height,
    )


def _phi(x: float) -> float:
    return 0.5 * math.erfc(-x / math.sqrt(2))


def power(rate: float, n: int, deff: float, z: float = 1.96) -> float:
    """Chance the 95% lower bound clears 50% if the true rate is ``rate`` on ``n``
    disagreements with design effect ``deff`` (normal approximation)."""
    se = math.sqrt(rate * (1 - rate) * deff / n)
    return _phi((rate - 0.5) / se - z)


def power_points(gain: float, sd: float, n: int, z: float = 1.96) -> float:
    """Chance the 95% lower bound on points gained clears 0 if the true gain per
    disagreement is ``gain``, with week-clustered SD ``sd`` (``Endpoint.pts_sd``)."""
    return _phi(gain / (sd / math.sqrt(n)) - z)


# ---------- dev report (2018-2024 only) ----------

GROUPS = {"QB": ("QB",), "RB/WR/TE": ("RB", "WR", "TE"), "K": ("K",), "D/ST": ("D/ST",)}
POOLS = {"all six positions": POSITIONS, "QB/RB/WR/TE only": SKILL}


def _weights_line(weights: Fitted) -> list[str]:
    out = []
    for pos, ws in weights.items():
        parts = ", ".join(
            f"{f} {w.weight:+.3f}"
            + (f" (raw {w.raw:+.3f}, se {w.se:.3f})" if not math.isnan(w.se) else "")
            + (f" [open {w.fb_weight:+.3f}]" if w.fb_weight is not None else "")
            for f, w in ws.items()
        )
        out.append(f"    {pos}: {parts}")
    return out


Recorder = Callable[..., None]


def versus(
    chk: pl.DataFrame,
    w: Fitted,
    w_base: Fitted,
    positions: Sequence[str],
    fallback: Mapping[str, str] | None = None,
    base_fallback: Mapping[str, str] | None = None,
) -> pl.DataFrame:
    """The same close pairs scored by two rules, shaped for ``endpoint``: ``rule_right``
    is the rule's pick and ``espn_right`` the base rule's, so the endpoint is the points
    the rule gains over the base rule where their picks differ."""
    p = pairs_for(chk, positions)
    p = grade.with_pick(score_pairs(p, w, fallback=fallback), "rule", "score")
    p = grade.with_pick(score_pairs(p, w_base, fallback=base_fallback), "base", "score")
    return p.with_columns(espn_right=pl.col("base_right"))


def dev_report(
    df: pl.DataFrame,
    rule: Rule = CANDIDATE,
    *,
    base: Rule = CANDIDATE,
    B: int = 2000,
    record: Recorder | None = None,
) -> list[str]:
    """The candidate rule on the tuning seasons: fit 2018-2021, judge 2022-2024; then
    each season fit on the seasons before it; then the weights a freeze would use. A rule
    other than ``base`` is also judged against ``base`` on the same pairs. ``record`` gets
    each judged result, for the experiment log."""

    def rec(
        kind: str, what: str, positions: str, e: Endpoint | str, n: int | None, **extra: str
    ) -> None:
        if record:
            record(kind=kind, hypothesis=what, positions=positions, result=str(e), n=n, **extra)

    seasons = sorted(df["season"].unique().to_list())
    if seasons and seasons[-1] >= 2025:
        raise ValueError("dev_report reads 2018-2024 only; the held-out run is `confirm`")
    out = [
        f"rule {rule.name}: " + "; ".join(f"{p} {'+'.join(fs)}" for p, fs in rule.features.items())
    ]
    counts = df.group_by("position").agg(n=pl.len()).sort("position")
    out.append("player-weeks projected 5+: " + "  ".join(
        f"{r['position']} {r['n']}" for r in counts.iter_rows(named=True)
    ))  # fmt: skip
    w = fit(df, rule, FIT)
    chk = df.filter(pl.col("season").is_in(list(CHECK)))
    out.append("\n1. FIT 2018-2021, JUDGED ON 2022-2024 (every input read at the pair's lock)")
    out += _weights_line(w)
    for name, pos in POOLS.items():
        p = judged(chk, w, [x for x in pos if x in rule.positions], fallback=rule.fallback)
        e = endpoint(p, B=B)
        out.append(f"  pooled, {name}: {e}")
        rec("endpoint-dev", f"{rule.name} pooled, inputs read at the pair lock", name, e, e.n)
        out.append(f"    same-lock pairs only: {endpoint(p.filter(pl.col('same_lock')), B=B)}")
    for name, pos in GROUPS.items():
        p = judged(chk, w, [x for x in pos if x in rule.positions], fallback=rule.fallback)
        e = endpoint(p, B=B)
        out.append(f"  {name}: {e}")
        rec("endpoint-dev", f"{rule.name}, one position group", name, e, e.n)
    if rule.name != base.name:
        wb = fit(df, base, FIT)
        out.append(f"  against {base.name} on the same pairs (its picks in place of ESPN's):")
        for name, pos in POOLS.items():
            v = versus(chk, w, wb, [x for x in pos if x in rule.positions], rule.fallback,
                       base.fallback)  # fmt: skip
            e = endpoint(v, B=B)
            out.append(f"    pooled, {name}: {e}")
            rec("endpoint-dev", f"{rule.name} vs {base.name}, same pairs", name, e, e.n)
    p = judged(chk, w, rule.positions, fallback=rule.fallback)
    every = grade.accuracy(p, "rule", B=500)
    grade.check_plausible(rule.name, every)  # raises LeakageError above 65% on 300+ pairs
    out.append(
        f"  plausibility: the rule is right on {every.rate:.1%} of all {every.n} close pairs "
        f"(ESPN {grade.accuracy(p, 'espn', B=500).rate:.1%}); the alarm is 65%"
    )
    for s in CHECK:
        out.append(f"  {s}: {endpoint(p.filter(pl.col('season') == s), B=B)}")
    masked = p.filter(~pl.col("same_lock")).height
    out.append(
        f"  pairs across kickoff windows (later player's line, report or forecast may be "
        f"unknown at the pair lock): {masked} of {p.height}"
    )
    out.append("  sensitivity, closing lines allowed at an earlier lock the same day (12 h):")
    for name, pos in POOLS.items():
        q = judged(chk, w, [x for x in pos if x in rule.positions], SAME_DAY_LINES,
                   rule.fallback)  # fmt: skip
        e = endpoint(q, B=B)
        out.append(f"    pooled, {name}: {e}")
        rec("sensitivity", f"{rule.name}, closing lines allowed same day (12 h)", name, e, e.n)
    if rule.fallback:
        used = opener_used(p)
        out.append(
            f"  pairs that read an opening line for a later game's close: {used} of {p.height}"
        )
        out.append("  sensitivity, opening lines kept out of Thursday locks (stamp + 2.5 days):")
        for name, pos in POOLS.items():
            q = judged(chk, w, [x for x in pos if x in rule.positions], NO_THURSDAY_OPEN,
                       rule.fallback)  # fmt: skip
            e = endpoint(q, B=B)
            out.append(f"    pooled, {name}: {e}")
            rec("sensitivity", f"{rule.name}, opening lines kept out of Thursday locks", name,
                e, e.n)  # fmt: skip
    e = endpoint(p, B=B)
    per = e.n / len(CHECK)
    out.append(
        "  power for the held-out run at this edge and clustering (and at 2/3 of the edge);"
        " the decided run is 2025 + 2026 weeks 1-9, judged on points:"
    )
    for label, n in (("2025 + 2026 weeks 1-9", per * 1.5), ("2025 alone", per)):
        shrunk = 0.5 + (e.rate - 0.5) * 2 / 3
        out.append(
            f"    {label}: ~{n:.0f} disagreements; points "
            f"{power_points(e.pts, e.pts_sd, int(n)):.0%} at {e.pts:+.2f}, "
            f"{power_points(e.pts * 2 / 3, e.pts_sd, int(n)):.0%} at {e.pts * 2 / 3:+.2f}; "
            f"share right {power(e.rate, int(n), e.deff):.0%} at {e.rate:.1%}, "
            f"{power(shrunk, int(n), e.deff):.0%} at {shrunk:.1%}"
        )

    out.append("\n2. ROLLING ORIGIN (fit on every season before, judge one season)")
    rolled = []
    for s in range(2021, 2025):
        ws = fit(df, rule, range(2018, s))
        p = judged(df.filter(pl.col("season") == s), ws, rule.positions, fallback=rule.fallback)
        e = endpoint(p, B=B)
        out.append(f"  {s}: {e}")
        rolled.append(f"{s} {e.pts:+.2f} pts, {e.rate:.1%}")
    rec("sensitivity", f"{rule.name}, rolling origin", "all six", "; ".join(rolled), None,
        fit_seasons="seasons before", judged_seasons="2021,2022,2023,2024")  # fmt: skip

    out.append("\n3. WHAT A FREEZE WOULD USE (refit on 2018-2024, slopes shrunk by reliability)")
    out += _weights_line(fit(df, rule, TUNE, B=500, shrink=True))
    return out


CROSS = ("RB", "WR", "TE")
CROSS_GROUPS = {"RB vs WR": ("RB", "WR"), "RB vs TE": ("RB", "TE"), "WR vs TE": ("WR", "TE")}


def _weight_drift(refit: Fitted, frozen: Fitted, positions: Sequence[str]) -> list[str]:
    """The inputs whose refit weight or mean differs from the frozen one."""
    return [
        f"{pos} {f} {refit[pos][f].weight:+.4f} (frozen {w.weight:+.4f})"
        for pos in positions
        for f, w in frozen[pos].items()
        if not (
            math.isclose(refit[pos][f].weight, w.weight, abs_tol=1e-9)
            and math.isclose(refit[pos][f].mean, w.mean, abs_tol=1e-9)
        )
    ]


def cross_dev_report(
    df: pl.DataFrame, frozen: dict, *, B: int = 2000, record: Recorder | None = None
) -> list[str]:
    """Cross-position pairs (an RB against a WR, and so on) on the tuning seasons, before
    the Dec 9 test is frozen (DESIGN.md, Platform). The rule is already chosen: the frozen
    one, as it is. This only estimates its edge, for power, and describes it:

    1. the rule refit on 2018-2021 the way it was frozen (shrunk), judged on 2022-2024's
       cross-position pairs: out of sample;
    2. the frozen weights themselves on 2018-2024: in sample, since they were fit there."""

    def rec(kind: str, what: str, positions: str, e: Endpoint, **extra: str) -> None:
        if record:
            record(kind=kind, hypothesis=what, positions=positions, result=str(e), n=e.n,
                   **extra)  # fmt: skip

    seasons = sorted(df["season"].unique().to_list())
    if seasons and seasons[-1] >= 2025:
        raise ValueError("cross_dev_report reads 2018-2024 only; the held-out run is `confirm`")
    rule = RULES[frozen["name"]]
    w_frozen = weights_from(frozen)
    name = f"{rule.name}, cross-position pairs"
    out = [
        f"rule {rule.name} as frozen ({frozen['hash'][:12]}), on cross-position pairs: "
        "two of RB/WR/TE at different positions, same week, both projected "
        f"{MIN_PROJ:g}+, under {MAX_GAP:g} apart, ties dropped",
    ]
    drift = _weight_drift(fit(df, rule, TUNE, B=500, shrink=True), w_frozen, CROSS)
    out.append(
        "  refit on 2018-2024 here gives the frozen weights: "
        + ("yes" if not drift else "no, the data changed since the freeze: " + "; ".join(drift))
    )

    w = fit(df, rule, FIT, B=500, shrink=True)
    chk = df.filter(pl.col("season").is_in(list(CHECK)))
    out.append("\n1. FIT 2018-2021 (SHRUNK, AS FROZEN), JUDGED ON 2022-2024 CROSS-POSITION PAIRS")
    out += _weights_line({pos: w[pos] for pos in CROSS})
    p = judged(chk, w, CROSS, fallback=rule.fallback, cross=True)
    e = endpoint(p, B=B)
    out.append(f"  pooled, RB/WR/TE cross-position: {e}")
    rec("endpoint-dev", f"{name}, fit 2018-2021", "RB/WR/TE cross", e,
        fit_seasons="2018-2021", judged_seasons="2022-2024")  # fmt: skip
    out.append(f"    same-lock pairs only: {endpoint(p.filter(pl.col('same_lock')), B=B)}")
    for label, pos in CROSS_GROUPS.items():
        g = endpoint(judged(chk, w, pos, fallback=rule.fallback, cross=True), B=B)
        out.append(f"  {label}: {g}")
        rec("endpoint-dev", f"{name}, one position pair, fit 2018-2021", label, g,
            fit_seasons="2018-2021", judged_seasons="2022-2024")  # fmt: skip
    for s in CHECK:
        out.append(f"  {s}: {endpoint(p.filter(pl.col('season') == s), B=B)}")
    every = grade.accuracy(p, "rule", B=500)
    grade.check_plausible(name, every)  # raises LeakageError above 65% on 300+ pairs
    out.append(
        f"  every cross-position pair: the rule is right on {every.rate:.1%} of {every.n} "
        f"(ESPN {grade.accuracy(p, 'espn', B=500).rate:.1%}); the alarm is 65%"
    )
    same = judged(chk, w, CROSS, fallback=rule.fallback)
    out.append(f"  for comparison, RB/WR/TE same-position pairs: {endpoint(same, B=B)}")
    per = e.n / len(CHECK)
    out.append(
        "  power for the decided run (2025 + 2026 weeks 1-9, more points) at this edge and "
        "clustering, and at 2/3 of it:"
    )
    n = int(per * 1.5)
    out.append(
        f"    ~{n} disagreements; {power_points(e.pts, e.pts_sd, n):.0%} at {e.pts:+.2f}, "
        f"{power_points(e.pts * 2 / 3, e.pts_sd, n):.0%} at {e.pts * 2 / 3:+.2f}"
    )

    out.append("\n2. THE FROZEN WEIGHTS ON 2018-2024 (IN SAMPLE: THEY WERE FIT ON THESE SEASONS)")
    out += _weights_line({pos: w_frozen[pos] for pos in CROSS})
    q = judged(df, w_frozen, CROSS, fallback=rule.fallback, cross=True)
    pooled = endpoint(q, B=B)
    out.append(f"  pooled 2018-2024: {pooled}")
    rec("sensitivity", f"{name}, the frozen weights in sample", "RB/WR/TE cross", pooled,
        fit_seasons="2018-2024", judged_seasons="2018-2024")  # fmt: skip
    for s in seasons:
        out.append(f"  {s}: {endpoint(q.filter(pl.col('season') == s), B=B)}")
    return out


# ---------- freeze and confirm ----------

PREREG_DIR = Path("docs/preregistration")
LOG = Path("docs/experiment-log.csv")
DECISIONS = ("positions", "confirm_seasons", "goal")
GOALS = ("right_more_often", "more_points")


def _canonical(obj: dict) -> bytes:
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()


def config_hash(prereg: dict) -> str:
    body = {k: v for k, v in prereg.items() if k != "hash"}
    return hashlib.sha256(_canonical(body)).hexdigest()


def preregistration(
    rule: Rule, weights: Fitted, decisions: Mapping[str, object], *, commit: str
) -> dict:
    """The frozen rule: what is tested, how, and what passes. Hashed."""
    _check_decisions(decisions)
    body = {
        "name": rule.name,
        "created": datetime.now(UTC).isoformat(timespec="seconds"),
        "code_commit": commit,
        "decisions": dict(decisions),
        "fit_seasons": list(TUNE),
        "pairs": {
            "group": ["season", "week", "position"],
            "min_projected": MIN_PROJ,
            "max_gap_exclusive": MAX_GAP,
            "drop_tied_actuals": True,
        },
        "lock": "a pair locks at the earlier kickoff - 60 min; inputs not public by then "
        "read their fallback if it is public, else take their fit-season mean",
        "fallback": dict(rule.fallback),
        "rule": {
            pos: {f: vars(w) for f, w in ws.items()}
            for pos, ws in weights.items()
            if pos in list(decisions["positions"])  # type: ignore[call-overload]
        },
        "endpoint": {
            "right_more_often": "share of disagreements with ESPN's pick where the rule's "
            "pick outscored the other; pass = 95% week-bootstrap lower bound > 0.50 "
            "(B=2000, seed 7)",
            "more_points": "points gained per disagreement; pass = 95% week-bootstrap lower "
            "bound > 0 (B=2000, seed 7)",
            "secondary": "per position group, per season, cluster-t interval, same-lock "
            "pairs; descriptive only",
        },
    }
    body["hash"] = config_hash(body)
    return body


def _check_decisions(decisions: Mapping[str, object]) -> None:
    missing = [k for k in DECISIONS if decisions.get(k) in (None, "", [])]
    if missing:
        raise ValueError(f"Luis's decisions are missing: {missing} (DESIGN.md, Evaluation)")
    if decisions["goal"] not in GOALS:
        raise ValueError(f"goal must be one of {GOALS}")


def cross_preregistration(
    frozen: dict,
    decisions: Mapping[str, object],
    *,
    commit: str,
    source: str,
    inputs: Mapping[str, str] | None = None,
) -> dict:
    """The cross-position test (DESIGN.md, Platform, decided Dec 9): the rule frozen in
    ``frozen`` (read from ``source``) as it is, judged on pairs of two different
    ``decisions["positions"]``. Its weights for those positions are copied unchanged:
    nothing is refit. ``inputs`` pins stored data versions the run must read (source ->
    sha256). Hashed like ``preregistration``."""
    _check_decisions(decisions)
    if config_hash(frozen) != frozen.get("hash"):
        raise ValueError(f"{source}: hash doesn't match its contents; it was edited")
    positions = list(decisions["positions"])  # type: ignore[call-overload]
    absent = [p for p in positions if p not in frozen["rule"]]
    if len(positions) < 2 or absent:
        raise ValueError(f"need two or more positions the frozen rule covers; not in it: {absent}")
    same = frozen["pairs"]
    if (same["min_projected"], same["max_gap_exclusive"]) != (MIN_PROJ, MAX_GAP):
        raise ValueError(f"{source} used other pair thresholds than this code's")
    body = {
        "name": f"{frozen['name']}-cross",
        "created": datetime.now(UTC).isoformat(timespec="seconds"),
        "code_commit": commit,
        "decisions": dict(decisions),
        "fit_seasons": frozen["fit_seasons"],
        "frozen_from": {"path": source, "name": frozen["name"], "hash": frozen["hash"]},
        "pairs": {
            "group": list(WEEK),
            "cross_position": True,
            "positions": positions,
            "min_projected": MIN_PROJ,
            "max_gap_exclusive": MAX_GAP,
            "drop_tied_actuals": True,
        },
        "lock": frozen["lock"],
        "fallback": frozen.get("fallback") or {},
        "rule": {pos: frozen["rule"][pos] for pos in positions},
        "endpoint": frozen["endpoint"],
        "inputs": dict(inputs or {}),
    }
    body["hash"] = config_hash(body)
    return body


def _git(*args: str, cwd: Path) -> str:
    return subprocess.run(
        ["git", *args], cwd=cwd, check=True, capture_output=True, text=True
    ).stdout.strip()


def check_confirm(path: Path, repo: Path, log: Path) -> dict:
    """Refuse the held-out run unless the pre-registration is committed, unchanged since,
    hash-consistent, complete, and not yet run. Returns the pre-registration."""
    prereg = json.loads(path.read_text())
    if config_hash(prereg) != prereg.get("hash"):
        raise PermissionError(f"{path}: hash doesn't match its contents; it was edited")
    missing = [k for k in DECISIONS if prereg.get("decisions", {}).get(k) in (None, "", [])]
    if missing:
        raise PermissionError(f"{path}: decisions missing {missing}")
    rel = str(path.resolve().relative_to(repo.resolve()))
    if not _git("ls-files", "--", rel, cwd=repo):
        raise PermissionError(f"{rel} is not committed; commit the freeze before the run")
    if _git("status", "--porcelain", "--", rel, cwd=repo):
        raise PermissionError(f"{rel} has uncommitted changes")
    if log.exists():
        with log.open() as fh:
            for row in csv.DictReader(fh):
                if row.get("config_hash") == prereg["hash"] and row.get("kind") == "confirm":
                    raise PermissionError(
                        f"{prereg['name']} already ran on {row.get('date')}; it runs once"
                    )
    return prereg


LOG_FIELDS = (
    "date", "kind", "hypothesis", "inputs", "positions", "fit_seasons", "judged_seasons",
    "metric", "result", "n", "tuned_after_seeing", "config_hash", "source",
)  # fmt: skip


def append_log(log: Path, **row: object) -> None:
    """One row per test in ``docs/experiment-log.csv`` (edge-research §3.6, rule 1)."""
    new = not log.exists()
    with log.open("a", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=LOG_FIELDS)
        if new:
            w.writeheader()
        w.writerow({"date": datetime.now(UTC).date().isoformat(), "source": "", **row})


def weights_from(prereg: dict) -> Fitted:
    return {pos: {f: Weight(**w) for f, w in ws.items()} for pos, ws in prereg["rule"].items()}


def confirm_result(df: pl.DataFrame, prereg: dict, *, B: int = 2000) -> tuple[Endpoint, bool]:
    """The pooled endpoint on the confirm seasons with the frozen weights (no refit), on
    same-position pairs or, for ``cross_preregistration``, cross-position ones."""
    p = judged(
        df, weights_from(prereg), prereg["decisions"]["positions"],
        fallback=prereg.get("fallback") or {},
        cross=bool(prereg.get("pairs", {}).get("cross_position")),
    )  # fmt: skip
    e = endpoint(p, B=B)
    if prereg["decisions"]["goal"] == "more_points":
        return e, e.passes
    return e, e.passes_rate


__all__ = [
    "CANDIDATE",
    "Endpoint",
    "Rule",
    "Weight",
    "check_confirm",
    "config_hash",
    "confirm_result",
    "cross_dev_report",
    "cross_preregistration",
    "dev_report",
    "dst_rows",
    "endpoint",
    "fit",
    "frame",
    "judged",
    "power",
    "power_points",
    "missing_inputs",
    "preregistration",
    "rank_points",
    "screen",
    "score_pairs",
    "t_quantile",
    "with_dst_lines",
    "with_fp",
    "versus",
    "with_input",
    "with_open_lines",
    "with_opens",
    "transfer_check",
    "with_q_tag",
]
