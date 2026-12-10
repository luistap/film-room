"""The injury itself (Dec 10; docs/research.md, "The injury itself"): body-part groups,
practice levels, the first game back and the injury that kept him out, the learned costs,
and the two inputs. Every frame here is made up."""

import random
from datetime import UTC, datetime, timedelta

import polars as pl
import pytest

from filmroom.backtest import injury
from filmroom.backtest.injury import Costs, Level


@pytest.mark.parametrize(
    ("label", "group"),
    [
        ("Hamstring", "leg muscle"),
        ("Right Hamstring", "leg muscle"),
        ("hamstrings", "leg muscle"),
        ("Ankle", "ankle/foot"),
        ("Achilles", "ankle/foot"),
        ("Knees", "knee/lower leg"),
        ("lower leg", "knee/lower leg"),
        ("forearm", "upper body"),  # not head/neck through "ear"
        ("low back", "upper body"),
        ("chest/rib/finger", "upper body"),
        ("ribs/ankle/toe", "upper body"),  # the first body part
        ("rt. thumb", "upper body"),
        ("Concussion", "head/neck"),
        ("other-stinger", "head/neck"),
        ("eye lid", "head/neck"),
        ("Illness", "illness/other"),
        ("non-football illness", "illness/other"),
        ("Not injury related - resting player", "illness/other"),
        ("reserve/covid activation", "illness/other"),
        ("returning from suspension", "illness/other"),
        (None, "illness/other"),
    ],
)
def test_labels_fall_into_the_fixed_groups(label, group):
    assert injury.injury_group(label) == group


def test_practice_levels():
    assert injury.practice_level("Did Not Participate In Practice") == "did not practice"
    assert injury.practice_level("Limited Participation in Practice") == "limited"
    assert injury.practice_level("Full Participation in Practice") == "full"
    assert injury.practice_level("\n    ") is None
    assert injury.practice_level(None) is None


def games():
    """Team A plays weeks 1-5 except a week 3 bye; its opponent is B."""
    k0 = datetime(2010, 9, 12, 17, tzinfo=UTC)
    weeks = [1, 2, 4, 5]
    return pl.DataFrame(
        {"season": [2010] * 4, "week": weeks, "game_type": ["REG"] * 4,
         "game_id": [f"2010_0{w}_B_A" for w in weeks], "home": ["A"] * 4, "away": ["B"] * 4,
         "kickoff": [k0 + timedelta(weeks=w - 1) for w in weeks]}
    )  # fmt: skip


def played(rows):
    """rows: (gsis_id, week, pts); everyone plays for team A."""
    return pl.DataFrame(
        {"season": [2010] * len(rows), "week": [w for _, w, _ in rows],
         "game_id": [f"2010_0{w}_B_A" for _, w, _ in rows], "team": ["A"] * len(rows),
         "gsis_id": [p for p, _, _ in rows], "position": ["WR"] * len(rows),
         "pts": [float(x) for _, _, x in rows]}
    )  # fmt: skip


def test_history_marks_the_first_game_back_across_a_bye():
    # p1 plays 1, 2, misses 4, returns 5; p2 plays every game; the week 3 bye isn't a miss
    h = injury.with_history(
        played([("p1", 1, 10), ("p1", 2, 20), ("p1", 5, 4), ("p2", 1, 6), ("p2", 2, 8),
                ("p2", 4, 10), ("p2", 5, 12)]),
        games(),
    ).sort("gsis_id", "week")  # fmt: skip
    p1 = h.filter(pl.col("gsis_id") == "p1")
    assert p1["first_back"].to_list() == [None, 0.0, 1.0]
    assert p1["base"].to_list() == [None, None, 15.0]  # two earlier games at least
    assert p1["last_week"].to_list() == [None, 1, 2]
    p2 = h.filter(pl.col("gsis_id") == "p2")
    assert p2["first_back"].to_list() == [None, 0.0, 0.0, 0.0]
    assert p2["base"].to_list() == [None, None, 7.0, 8.0]


def rep(rows):
    """rows: (gsis_id, week, status, label, practice)."""
    raw = pl.DataFrame(
        {"season": [2010.0] * len(rows), "week": [float(r[1]) for r in rows],
         "game_type": ["REG"] * len(rows), "gsis_id": [r[0] for r in rows],
         "report_status": [r[2] for r in rows], "report_primary_injury": [r[3] for r in rows],
         "practice_status": [r[4] for r in rows],
         "date_modified": [datetime(2010, 9, 10, tzinfo=UTC)] * len(rows)},
        schema_overrides={"report_status": pl.String, "report_primary_injury": pl.String,
                          "practice_status": pl.String},
    )  # fmt: skip
    return injury.report(raw)


def test_the_injury_that_kept_him_out_is_from_the_weeks_he_missed():
    r = rep([("p1", 2, "Questionable", "Ankle", "Limited Participation in Practice"),
             ("p1", 4, "Out", "Hamstring", "Did Not Participate In Practice"),
             ("p3", 2, "Questionable", "Knee", "Full Participation in Practice")])  # fmt: skip
    h = injury.with_history(
        played([("p1", 1, 10), ("p1", 2, 20), ("p1", 5, 4), ("p3", 1, 5), ("p3", 2, 5),
                ("p3", 5, 5)]),
        games(),
    )  # fmt: skip
    rows = pl.DataFrame({"season": [2010, 2010], "week": [5, 5], "gsis_id": ["p1", "p3"]})
    b = injury.back_injury(rows, r, h).sort("gsis_id")
    # p1: the week 4 hamstring, not the week 2 ankle he played through; not on the week 5
    # report, so his practice counts as full. p3: never listed while out.
    assert b["back_group"].to_list() == ["leg muscle", "not listed"]
    assert b["back_practice"].to_list() == ["full", "full"]


def test_costs_find_a_planted_group_and_the_deviations_balance():
    rnd = random.Random(3)
    groups = ["leg muscle"] * 300 + ["ankle/foot"] * 300 + ["head/neck"] * 100
    rows = []
    for i, gr in enumerate(groups):
        practice = injury.PRACTICE[i % 3]
        y = (-0.30 if gr == "head/neck" else 0.0) + rnd.gauss(0, 0.2)
        rows.append({"season": 2010 + i % 5, "week": 1 + i % 17, "cls": "c", "group": gr,
                     "practice": practice, "y": y - 0.1})  # fmt: skip
    c = injury.fit_costs(pl.DataFrame(rows), "q", ("c",), injury.GROUPS, B=100)
    lv = {(x.factor, x.level): x for x in c.levels}
    assert lv[("average", "c")].est == pytest.approx(-0.1 - 0.3 * 100 / 700, abs=0.03)
    assert lv[("group", "head/neck")].est == pytest.approx(-0.26, abs=0.05)
    assert lv[("group", "head/neck")].shrunk < -0.2
    assert abs(lv[("practice", "full")].shrunk) < 0.05
    # weighted deviations sum to zero; absent groups get no level
    assert sum(x.n * x.est for x in c.levels if x.factor == "group") == pytest.approx(0, abs=1e-9)
    assert ("group", "upper body") not in lv


def test_shrinkage_and_lookup():
    c = Costs(
        "q",
        (Level("average", "c", 10, -0.1, 0.01), Level("group", "head/neck", 10, -0.2, 0.1),
         Level("group", "ankle/foot", 10, 0.05, 0.1), Level("practice", "full", 10, 0.1, 0.05)),
    )  # fmt: skip
    assert c.levels[1].shrunk == pytest.approx(-0.2 * 0.75)
    assert c.levels[2].shrunk == 0.0  # se larger than the estimate: shrunk to nothing
    assert c.deviation("head/neck", "full") == pytest.approx(-0.15 + 0.1 * 0.75)
    assert c.deviation("knee/lower leg", None) == 0.0


def test_inputs_from_2018_on():
    k = datetime(2018, 9, 16, 17, tzinfo=UTC)
    cq = Costs("q", (Level("group", "head/neck", 1, -0.2, 0.0),
                     Level("practice", "limited", 1, -0.05, 0.0)))  # fmt: skip
    cb = Costs("back", (Level("group", "leg muscle", 1, -0.1, 0.0),))
    df = pl.DataFrame(
        {"season": [2018] * 4, "week": [2] * 4, "gsis_id": ["q1", "b1", "n1", None],
         "position": ["WR", "RB", "TE", "K"], "projected": [10.0, 20.0, 8.0, 9.0],
         "q_tag": [1.0, 0.0, 0.0, 0.0], "q_tag_at": [k - timedelta(hours=24)] * 4,
         "first_back": [0.0, 1.0, None, None], "first_back_at": [k - timedelta(days=3)] * 4,
         "kickoff": [k] * 4}
    )  # fmt: skip
    r = injury.report(
        pl.DataFrame(
            {"season": [2018.0] * 2, "week": [1.0, 2.0], "game_type": ["REG"] * 2,
             "gsis_id": ["b1", "q1"], "report_status": ["Out", "Questionable"],
             "report_primary_injury": ["Hamstring", "Concussion"],
             "practice_status": ["Did Not Participate In Practice",
                                 "Limited Participation in Practice"],
             "date_modified": [datetime(2018, 9, 8, tzinfo=UTC)] * 2}
        )
    )  # fmt: skip
    pl_ = pl.DataFrame(
        {"season": [2018], "week": [0], "game_id": ["2018_00_X_Y"], "team": ["Y"],
         "gsis_id": ["b1"], "position": ["RB"], "pts": [12.0]}
    )  # fmt: skip
    out = injury.with_injury_inputs(df, r, pl_, cq, cb).sort("position")
    got = dict(zip(out["position"].to_list(), out["inj_q"].to_list(), strict=True))
    assert got == {"WR": pytest.approx((-0.2 - 0.05) * 10), "RB": 0.0, "TE": 0.0, "K": None}
    back = dict(zip(out["position"].to_list(), out["inj_back"].to_list(), strict=True))
    # b1 missed week 1 with a hamstring; not on the week 2 report, so practice is full
    assert back == {"WR": 0.0, "RB": pytest.approx(-0.1 * 20), "TE": None, "K": None}
    wr = out.filter(pl.col("position") == "WR")
    assert wr["inj_q_at"][0] == k - timedelta(hours=24)
    assert wr["inj_back_at"][0] == k - timedelta(hours=24)  # the later of the two stamps


def test_q_prac_scores_a_questionable_players_last_practice():
    k = datetime(2022, 9, 18, 17, tzinfo=UTC)
    ids = ["full", "lim", "dnp", "blank", "notq", "k"]
    df = pl.DataFrame(
        {"season": [2022] * 6, "week": [2] * 6, "gsis_id": ids,
         "position": ["WR", "RB", "QB", "TE", "WR", "K"],
         "q_tag": [1.0, 1.0, 1.0, 1.0, 0.0, 0.0], "q_tag_at": [k - timedelta(hours=24)] * 6}
    )  # fmt: skip
    statuses = [
        "Full Participation in Practice",
        "Limited Participation in Practice",
        "Did Not Participate In Practice",
        "\n    ",
        "Did Not Participate In Practice",
    ]
    r = injury.report(
        pl.DataFrame(
            {"season": [2022.0] * 5, "week": [2.0] * 5, "game_type": ["REG"] * 5,
             "gsis_id": ids[:5], "report_status": ["Questionable"] * 4 + [None],
             "report_primary_injury": ["Knee"] * 5, "practice_status": statuses,
             "date_modified": [k - timedelta(days=2)] * 5},
            schema_overrides={"report_status": pl.String},
        )
    )  # fmt: skip
    out = injury.with_q_prac(df, r)
    got = dict(zip(out["gsis_id"].to_list(), out["q_prac"].to_list(), strict=True))
    # a DNP player who isn't Questionable gets 0: the input only splits the Q tag
    assert got == {"full": 1.0, "lim": 0.0, "dnp": -1.0, "blank": 0.0, "notq": 0.0, "k": None}
    assert out.filter(pl.col("gsis_id") == "full")["q_prac_at"][0] == k - timedelta(hours=24)


def test_the_practice_rule_adds_q_prac_at_four_positions_and_says_it_was_seen():
    from filmroom.backtest import endpoint

    r = endpoint.RULES["candidate-fp-open-qprac"]
    base = endpoint.CANDIDATE_FP_OPEN
    for pos, fs in r.features.items():
        extra = ("q_prac",) if pos in ("QB", "RB", "WR", "TE") else ()
        assert fs == (*base.features[pos], *extra)
    assert r.fallback == base.fallback
    assert endpoint.TUNED_AFTER_SEEING[r.name].startswith("yes")
