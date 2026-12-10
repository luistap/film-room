"""The injury itself (Dec 10; docs/research.md, "The injury itself"): a cost for each kind of
injury, learned on 2009-2017, and the two inputs it gives from 2018 on.

- ``inj_q``: a Questionable player's injury group and last practice, as their cost's
  distance from the average Questionable cost, times ESPN's projection.
- ``inj_back``: the same for a player's first game back, from the injury that kept him out.

Both measure only how far one injury is from the average: the rule already has ``q_tag``,
and the plain first-game-back flag was out at its screen (Dec 10).
"""

from __future__ import annotations

import random
import re
from collections.abc import Sequence
from dataclasses import dataclass

import polars as pl

from filmroom import nflverse
from filmroom.backtest.explore import WEEK, _solve

LEARN = tuple(range(2009, 2018))
SNAPS_FROM = 2012  # nflverse snap counts start here; before it a stats row means "played"
SKILL = ("QB", "RB", "WR", "TE")
MIN_BASELINE = 5.0
MIN_GAMES = 2
LISTED = ("Questionable", "Probable", "Doubtful", "Out")

OTHER = "illness/other"
NOT_LISTED = "not listed"
GROUPS = ("leg muscle", "ankle/foot", "knee/lower leg", "upper body", "head/neck", OTHER)
PRACTICE = ("did not practice", "limited", "full")
_WORDS = {
    "leg muscle": {"hamstring", "calf", "groin", "quadricep", "quad", "thigh", "hip", "glute",
                   "pelvis"},
    "ankle/foot": {"ankle", "foot", "feet", "toe", "heel", "arch", "achilles"},
    "knee/lower leg": {"knee", "shin", "fibula", "tibia", "leg"},
    "upper body": {"shoulder", "back", "rib", "chest", "pectoral", "abdomen", "abdominal",
                   "oblique", "qblique", "core", "hernia", "hand", "finger", "thumb", "wrist",
                   "elbow", "forearm", "arm", "bicep", "tricep", "collarbone",
                   "sternoclavicular", "kidney", "spleen", "stomach"},
    "head/neck": {"concussion", "head", "neck", "stinger", "eye", "lid", "jaw", "nose", "ear",
                  "face", "facial", "cheek", "chin", "teeth", "tooth"},
}  # fmt: skip
_SIDES = {"left", "right", "l", "r", "rt", "both", "low", "lower", "upper"}


def injury_group(label: str | None) -> str:
    """The label's first body part (before any "/" or ","), left/right dropped."""
    s = (label or "").lower().strip()
    if not s or s.startswith("not injury") or "illness" in s or "covid" in s:
        return OTHER
    first = re.split(r"[/,]", s, maxsplit=1)[0]
    for tok in re.findall(r"[a-z]+", first):
        if tok in _SIDES:
            continue
        for cand in (tok, tok[:-1] if tok.endswith("s") else tok):
            for group, words in _WORDS.items():
                if cand in words:
                    return group
    return OTHER


def practice_level(status: str | None) -> str | None:
    s = (status or "").strip().lower()
    if s.startswith("did not"):
        return "did not practice"
    if s.startswith("limited"):
        return "limited"
    if s.startswith("full"):
        return "full"
    return None


def _mapped(df: pl.DataFrame, col: str, fn, out: str) -> pl.DataFrame:
    vals = df[col].unique().to_list()
    m = pl.DataFrame(
        {col: vals, out: [fn(v) for v in vals]},
        schema={col: df.schema[col], out: pl.String},
    )
    return df.join(m, on=col, how="left", nulls_equal=True)


def report(injuries: pl.DataFrame) -> pl.DataFrame:
    """One row per regular-season (season, week, gsis_id) on the report: ``status``, the
    injury ``label``, its ``group`` (null without a label) and ``practice``."""
    r = (
        injuries.filter((pl.col("game_type") == "REG") & pl.col("gsis_id").is_not_null())
        .with_columns(pl.col("season").cast(pl.Int64), pl.col("week").cast(pl.Int64))
        .sort("date_modified", nulls_last=False)
        .unique(["season", "week", "gsis_id"], keep="last")
        .select("season", "week", "gsis_id", status="report_status",
                label="report_primary_injury", practice_raw="practice_status")
    )  # fmt: skip
    r = _mapped(r, "label", injury_group, "group")
    r = _mapped(r, "practice_raw", practice_level, "practice").drop("practice_raw")
    blank = pl.col("label").is_null() | (pl.col("label").str.strip_chars() == "")
    return r.with_columns(group=pl.when(blank).then(None).otherwise(pl.col("group")))


def played_table(stats: pl.DataFrame, snaps: pl.DataFrame | None) -> pl.DataFrame:
    """One row per regular-season game a QB/RB/WR/TE played: season, week, game_id, team,
    gsis_id, position and PPR ``pts`` (0 with snaps and no stats row). Played = an offensive
    snap from 2012 (``snaps``: game_id, team, gsis_id, position), a stats row before."""
    st = stats.filter(pl.col("season_type") == "REG").select(
        pl.col("season").cast(pl.Int64), pl.col("week").cast(pl.Int64), "game_id", "team",
        gsis_id="player_id", position="position",
        pts=pl.col("fantasy_points_ppr").cast(pl.Float64).fill_null(0.0),
    )  # fmt: skip
    early = st.filter(pl.col("season") < SNAPS_FROM)
    parts = [early]
    if snaps is not None:
        late = (
            snaps.select("game_id", "team", "gsis_id", snap_pos="position")
            .unique(["game_id", "gsis_id"])
            .join(st.select("game_id", "gsis_id", "season", "week", "position", "pts"),
                  on=["game_id", "gsis_id"], how="left")
            .with_columns(
                pl.col("game_id").str.slice(0, 4).cast(pl.Int64).alias("season_g"),
                pl.col("game_id").str.slice(5, 2).cast(pl.Int64).alias("week_g"),
            )
            .select(
                season=pl.coalesce("season", "season_g"), week=pl.coalesce("week", "week_g"),
                game_id="game_id", team="team", gsis_id="gsis_id",
                position=pl.coalesce("position", "snap_pos"), pts=pl.col("pts").fill_null(0.0),
            )
            .filter(pl.col("season") >= SNAPS_FROM)
        )  # fmt: skip
        parts.append(late)
    return (
        pl.concat(parts, how="vertical_relaxed")
        .filter(pl.col("position").is_in(SKILL))
        .unique(["season", "week", "gsis_id"], keep="first")
    )


def with_history(played: pl.DataFrame, g: pl.DataFrame) -> pl.DataFrame:
    """``base`` (his average points in his earlier games this season, at least two),
    ``last_week`` (his previous game this season) and ``first_back`` (played for the team
    earlier this season, not in its last game; null in the team's first game)."""
    tg = (
        nflverse.team_games(g.filter(pl.col("game_type") == "REG"))
        .select(pl.col("season").cast(pl.Int64), pl.col("week").cast(pl.Int64), "game_id", "team")
        .sort("season", "team", "week")
        .with_columns(prev_game=pl.col("game_id").shift(1).over(["season", "team"]))
    )
    by = ["season", "gsis_id"]
    p = played.sort(*by, "week").with_columns(
        n_prior=pl.int_range(pl.len()).over(by),
        prior_sum=pl.col("pts").cum_sum().over(by) - pl.col("pts"),
        last_week=pl.col("week").shift(1).over(by),
        n_team_prior=pl.int_range(pl.len()).over([*by, "team"]),
    )
    in_last = played.select(prev_game="game_id", team="team", gsis_id="gsis_id", in_last=pl.lit(1))
    p = p.join(tg.select("game_id", "team", "prev_game"), on=["game_id", "team"], how="left")
    p = p.join(in_last, on=["prev_game", "team", "gsis_id"], how="left")
    return p.with_columns(
        base=pl.when(pl.col("n_prior") >= MIN_GAMES).then(pl.col("prior_sum") / pl.col("n_prior")),
        first_back=pl.when(pl.col("prev_game").is_null()).then(None)
        .when(pl.col("in_last").is_not_null()).then(0.0)
        .when(pl.col("n_team_prior") > 0).then(1.0)
        .otherwise(0.0),
    ).drop("prior_sum", "n_team_prior", "in_last", "prev_game")  # fmt: skip


def back_injury(rows: pl.DataFrame, rep: pl.DataFrame, played: pl.DataFrame) -> pl.DataFrame:
    """For each row (season, week, gsis_id): ``back_group``, the group on his last report row
    between his previous game this season (in ``played``) and this week (``not listed`` if
    none), and ``back_practice``, this week's practice (``full`` when he isn't on the
    report)."""
    keys = ["season", "week", "gsis_id"]
    r = rows.select(keys).unique()
    prev = (
        r.join(played.select("season", "gsis_id", pw="week"), on=["season", "gsis_id"])
        .filter(pl.col("pw") < pl.col("week"))
        .group_by(keys)
        .agg(last_week=pl.col("pw").max())
    )
    r = r.join(prev, on=keys, how="left")
    cand = (
        r.join(rep.filter(pl.col("group").is_not_null())
               .select("season", "gsis_id", rep_week="week", g="group"),
               on=["season", "gsis_id"])
        .filter((pl.col("rep_week") < pl.col("week"))
                & (pl.col("rep_week") > pl.col("last_week").fill_null(0)))
        .sort("rep_week")
        .group_by("season", "week", "gsis_id")
        .agg(back_group=pl.col("g").last())
    )  # fmt: skip
    this = rep.select("season", "week", "gsis_id", on_rep=pl.lit(1), p="practice")
    out = (
        r.join(cand, on=["season", "week", "gsis_id"], how="left")
        .join(this, on=["season", "week", "gsis_id"], how="left")
        .select(
            "season", "week", "gsis_id",
            back_group=pl.col("back_group").fill_null(NOT_LISTED),
            back_practice=pl.when(pl.col("on_rep").is_null()).then(pl.lit("full"))
            .otherwise(pl.col("p")),
        )
    )  # fmt: skip
    return out


# ---------- learning the costs on 2009-2017 ----------


@dataclass(frozen=True)
class Level:
    factor: str  # "average", "group" or "practice"
    level: str
    n: int
    est: float
    se: float

    @property
    def shrunk(self) -> float:
        if self.factor == "average" or self.est == 0:
            return self.est
        return self.est * max(0.0, 1.0 - (self.se / self.est) ** 2)


@dataclass(frozen=True)
class Costs:
    """One situation's learned costs, as shares of the expected points."""

    situation: str
    levels: tuple[Level, ...]

    def deviation(self, group: str | None, practice: str | None) -> float:
        d = 0.0
        for lv in self.levels:
            if (lv.factor == "group" and lv.level == group) or (
                lv.factor == "practice" and lv.level == practice
            ):
                d += lv.shrunk
        return d


def expected_lines(rows: pl.DataFrame) -> dict[str, tuple[float, float]]:
    """Per position, points - base = a + b * base on players with no game status who
    weren't returning: expected points = base + a + b * base."""
    out = {}
    for (pos,), d in rows.group_by(["position"]):
        x, y = d["base"].to_list(), (d["pts"] - d["base"]).to_list()
        n = len(x)
        mx, my = sum(x) / n, sum(y) / n
        sxx = sum((xi - mx) ** 2 for xi in x)
        b = sum((xi - mx) * (yi - my) for xi, yi in zip(x, y, strict=True)) / sxx
        out[str(pos)] = (my - b * mx, b)
    return out


def with_expected(rows: pl.DataFrame, lines: dict[str, tuple[float, float]]) -> pl.DataFrame:
    a = pl.col("position").replace_strict({k: v[0] for k, v in lines.items()}, default=None)
    b = pl.col("position").replace_strict({k: v[1] for k, v in lines.items()}, default=None)
    return rows.with_columns(expected=pl.col("base") + a + b * pl.col("base")).with_columns(
        y=(pl.col("pts") - pl.col("expected")) / pl.col("expected")
    )


def _effect_columns(d: pl.DataFrame, col: str, levels: Sequence[str], tag: str):
    """Weighted effect coding: each coefficient is a level's distance from the weighted
    average (rows with the factor null sit at the average). Returns (exprs, names, counts)."""
    counts = dict(d.group_by(col).len().iter_rows())
    present = [lv for lv in levels if counts.get(lv, 0) > 0]
    ref = present[-1]
    exprs, names = [], []
    for lv in present[:-1]:
        w = counts[lv] / counts[ref]
        exprs.append(
            (pl.col(col) == lv).cast(pl.Float64).fill_null(0.0)
            - w * (pl.col(col) == ref).cast(pl.Float64).fill_null(0.0)
        )
        names.append(f"{tag}:{lv}")
    return exprs, names, {lv: counts[lv] for lv in present}


def fit_costs(
    d: pl.DataFrame,
    situation: str,
    classes: Sequence[str],
    groups: Sequence[str],
    *,
    B: int = 500,
    seed: int = 7,
) -> Costs:
    """``y`` on an average per ``cls`` plus group and practice deviations (weighted effect
    coding), with week-bootstrap standard errors."""
    ce = [(pl.col("cls") == c).cast(pl.Float64) for c in classes]
    ge, gn, gc = _effect_columns(d, "group", groups, "group")
    pe, pn, pc = _effect_columns(d, "practice", PRACTICE, "practice")
    xs = [*ce, *ge, *pe]
    k = len(xs)
    x = d.select(*WEEK, "y", *(e.alias(f"x{i}") for i, e in enumerate(xs)))
    aggs = []
    for i in range(k):
        for j in range(i, k):
            aggs.append((pl.col(f"x{i}") * pl.col(f"x{j}")).sum().alias(f"a{i}_{j}"))
        aggs.append((pl.col(f"x{i}") * pl.col("y")).sum().alias(f"b{i}"))
    rows = x.group_by(list(WEEK)).agg(*aggs).sort(list(WEEK)).to_dicts()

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

    def levels(beta: list[float]) -> list[tuple[str, str, float]]:
        out = [("average", c, beta[i]) for i, c in enumerate(classes)]
        off = len(classes)
        for factor, counts, n_cols in (("group", gc, len(gn)), ("practice", pc, len(pn))):
            names = list(counts)
            bs = beta[off : off + n_cols]
            ref = -sum(counts[lv] * b for lv, b in zip(names[:-1], bs, strict=True))
            out += [(factor, lv, b) for lv, b in zip(names[:-1], bs, strict=True)]
            out.append((factor, names[-1], ref / counts[names[-1]]))
            off += n_cols
        return out

    est = levels(fit(rows))
    rnd = random.Random(seed)
    draws = []
    for _ in range(B):
        try:
            draws.append(levels(fit(rnd.choices(rows, k=len(rows)))))
        except ValueError:
            continue
    n_of = {
        **{("average", c): d.filter(pl.col("cls") == c).height for c in classes},
        **{("group", lv): n for lv, n in gc.items()},
        **{("practice", lv): n for lv, n in pc.items()},
    }
    out = []
    for i, (factor, lv, e) in enumerate(est):
        v = [dr[i][2] for dr in draws]
        m = sum(v) / len(v)
        se = (sum((t - m) ** 2 for t in v) / (len(v) - 1)) ** 0.5
        out.append(Level(factor, lv, n_of[(factor, lv)], e, se))
    return Costs(situation, tuple(out))


Q_CLASSES = ("Probable before 2016", "Questionable before 2016", "Questionable 2016-2017")


def learning_rows(played: pl.DataFrame, g: pl.DataFrame, rep: pl.DataFrame):
    """The 2009-2017 learning sets: (listed and played, first game back), each with
    ``expected`` and ``y``, plus the expected-points lines."""
    hist = with_history(played.filter(pl.col("season").is_in(list(LEARN))), g)
    h = hist.join(rep, on=["season", "week", "gsis_id"], how="left").filter(
        pl.col("base") >= MIN_BASELINE
    )
    listed = pl.col("status").is_in(list(LISTED)).fill_null(False)
    lines = expected_lines(h.filter(~listed & (pl.col("first_back") != 1.0)))
    h = with_expected(h, lines).filter(pl.col("expected") >= 1.0)
    q = h.filter(pl.col("status").is_in(["Questionable", "Probable"])).with_columns(
        cls=pl.when(pl.col("status") == "Probable").then(pl.lit(Q_CLASSES[0]))
        .when(pl.col("season") < 2016).then(pl.lit(Q_CLASSES[1]))
        .otherwise(pl.lit(Q_CLASSES[2])),
        group=pl.col("group").fill_null(OTHER),
    )  # fmt: skip
    back = h.filter(pl.col("first_back") == 1.0)
    back = (
        back.drop("group", "practice")
        .join(back_injury(back, rep, hist), on=["season", "week", "gsis_id"])
        .rename({"back_group": "group", "back_practice": "practice"})
        .with_columns(cls=pl.lit("first game back"))
    )
    return q, back, lines


def learn(played: pl.DataFrame, g: pl.DataFrame, rep: pl.DataFrame, *, B: int = 500):
    """(Costs for playing while listed, Costs for the first game back), from 2009-2017."""
    q, back, _ = learning_rows(played, g, rep)
    cq = fit_costs(q, "q", Q_CLASSES, GROUPS, B=B)
    cb = fit_costs(back, "back", ("first game back",), (*GROUPS, NOT_LISTED), B=B)
    return cq, cb


# ---------- the inputs, 2018 on ----------


def with_injury_inputs(
    df: pl.DataFrame, rep: pl.DataFrame, played: pl.DataFrame, cq: Costs, cb: Costs
) -> pl.DataFrame:
    """``inj_q`` and ``inj_back`` (points) with their ``_at`` stamps; null at K and D/ST.
    Needs ``q_tag``/``q_tag_at`` and ``first_back``/``first_back_at`` already on ``df``."""
    keys = ["season", "week", "gsis_id"]
    base = df.drop("inj_q", "inj_q_at", "inj_back", "inj_back_at", strict=False)
    skill = pl.col("position").is_in(list(SKILL)) & pl.col("gsis_id").is_not_null()
    d, rest = base.filter(skill), base.filter(~skill)
    d = d.with_columns(pl.col("season").cast(pl.Int64), pl.col("week").cast(pl.Int64))
    this = rep.select(*keys, q_group=pl.col("group").fill_null(OTHER), q_practice="practice")
    bk = back_injury(d.filter(pl.col("first_back") == 1.0), rep, played)
    d = d.join(this, on=keys, how="left").join(bk, on=keys, how="left")
    dq = [
        cq.deviation(gr, pr)
        for gr, pr in zip(d["q_group"].to_list(), d["q_practice"].to_list(), strict=True)
    ]
    db = [
        cb.deviation(gr, pr)
        for gr, pr in zip(d["back_group"].to_list(), d["back_practice"].to_list(), strict=True)
    ]
    d = d.with_columns(pl.Series("_dq", dq), pl.Series("_db", db)).with_columns(
        inj_q=pl.when(pl.col("q_tag") == 1.0).then(pl.col("_dq") * pl.col("projected"))
        .otherwise(0.0),
        inj_q_at=pl.col("q_tag_at"),
        inj_back=pl.when(pl.col("first_back").is_null()).then(None)
        .when(pl.col("first_back") == 1.0).then(pl.col("_db") * pl.col("projected"))
        .otherwise(0.0),
        inj_back_at=pl.max_horizontal(
            "first_back_at", pl.col("kickoff") - nflverse.INJURY_LEAD
        ),
    ).drop("q_group", "q_practice", "back_group", "back_practice", "_dq", "_db")  # fmt: skip
    return pl.concat(
        [d, rest.with_columns(inj_q=pl.lit(None, pl.Float64), inj_back=pl.lit(None, pl.Float64))],
        how="diagonal_relaxed",
    )


PRACTICE_SCORE = {"full": 1.0, "limited": 0.0, "did not practice": -1.0}


def with_q_prac(df: pl.DataFrame, rep: pl.DataFrame) -> pl.DataFrame:
    """``q_prac`` (registered Dec 10, endpoint.CANDIDATE_FP_OPEN_QPRAC): a Questionable
    player's last practice on the final report, full +1, limited 0, did not practice -1; 0
    for a blank status and for players not Questionable; null at K and D/ST. Known with
    ``q_tag`` (kickoff - 24 h)."""
    keys = ["season", "week", "gsis_id"]
    base = df.drop("q_prac", "q_prac_at", strict=False)
    skill = pl.col("position").is_in(list(SKILL)) & pl.col("gsis_id").is_not_null()
    d, rest = base.filter(skill), base.filter(~skill)
    d = d.with_columns(pl.col("season").cast(pl.Int64), pl.col("week").cast(pl.Int64))
    score = pl.col("practice").replace_strict(PRACTICE_SCORE, default=0.0, return_dtype=pl.Float64)
    d = (
        d.join(rep.select(*keys, _s=score), on=keys, how="left")
        .with_columns(
            q_prac=pl.when(pl.col("q_tag") == 1.0).then(pl.col("_s").fill_null(0.0)).otherwise(0.0),
            q_prac_at=pl.col("q_tag_at"),
        )
        .drop("_s")
    )
    return pl.concat(
        [d, rest.with_columns(q_prac=pl.lit(None, pl.Float64))], how="diagonal_relaxed"
    )
