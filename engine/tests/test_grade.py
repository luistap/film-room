from __future__ import annotations

import random

import polars as pl
import pytest

from filmroom.backtest import grade
from filmroom.pit import LeakageError


def pw(rows: list[tuple]) -> pl.DataFrame:
    cols = ["season", "week", "team_id", "espn_id", "position", "projected", "actual"]
    return pl.DataFrame(rows, schema=cols, orient="row")


def test_close_pairs_rules():
    df = pw(
        [
            (2026, 1, 1, 10, "WR", 12.0, 15.0),
            (2026, 1, 1, 11, "WR", 10.0, 9.0),  # pairs with 10 (gap 2)
            (2026, 1, 1, 12, "WR", 4.0, 20.0),  # projected under 5: never paired
            (2026, 1, 1, 13, "WR", 16.0, 9.0),  # gap 4 from 10, 6 from 11
            (2026, 1, 1, 14, "RB", 11.0, 9.0),  # other position
            (2026, 1, 2, 15, "WR", 11.0, 30.0),  # other fantasy team
            (2026, 1, 1, 16, "WR", 11.5, 9.0),  # same actual as 11: tie dropped
        ]
    )
    p = grade.close_pairs(df, max_gap=3.0)
    got = sorted(zip(p["a_espn_id"].to_list(), p["b_espn_id"].to_list(), strict=True))
    assert got == [(10, 11), (10, 16)]


def test_with_pick_handles_ties_in_the_score():
    df = pw([(2026, 1, 1, 1, "WR", 10.0, 12.0), (2026, 1, 1, 2, "WR", 10.0, 8.0)])
    p = grade.with_pick(grade.close_pairs(df), "espn", "projected")
    assert p["espn_right"].to_list() == [None]


def synthetic(n_weeks: int, noise: float, seed: int) -> pl.DataFrame:
    rnd = random.Random(seed)
    rows = []
    for w in range(1, n_weeks + 1):
        for team in range(10):
            for k in range(4):
                truth = rnd.uniform(8, 14)
                actual = truth + rnd.gauss(0, 6)
                rows.append(
                    (2025, w, team, team * 10 + k, "WR", truth + rnd.gauss(0, noise), actual)
                )
    return pw(rows)


def test_planted_answer_is_found_and_noise_is_not():
    df = synthetic(17, noise=0.0, seed=1)
    oracle = df.with_columns(projected=pl.col("actual"))  # projection = the answer
    p = grade.with_pick(grade.close_pairs(oracle, min_proj=-99, max_gap=99), "o", "projected")
    assert grade.accuracy(p, "o").rate == 1.0

    rnd = random.Random(2)
    noise = df.with_columns(projected=pl.Series([rnd.random() for _ in range(df.height)]))
    p = grade.with_pick(grade.close_pairs(noise, min_proj=-99, max_gap=99), "n", "projected")
    r = grade.accuracy(p, "n")
    assert r.lo < 0.5 < r.hi


def test_paired_counts_disagreements_and_points():
    df = pw(
        [
            (2026, 1, 1, 1, "WR", 10.0, 20.0),
            (2026, 1, 1, 2, "WR", 9.0, 10.0),
        ]
    ).with_columns(other=pl.Series([1.0, 2.0]))
    p = grade.close_pairs(df)
    p = grade.with_pick(grade.with_pick(p, "espn", "projected"), "other", "other")
    r = grade.paired(p, "espn", "other", B=50)
    assert (r.n, r.disagree, r.first_wins.rate, r.points_per_disagreement) == (1, 1, 1.0, 10.0)


def test_bootstrap_is_repeatable_and_brackets_the_estimate():
    df = synthetic(17, noise=2.0, seed=3)
    p = grade.with_pick(grade.close_pairs(df, min_proj=-99, max_gap=99), "m", "projected")
    a, b = grade.accuracy(p, "m"), grade.accuracy(p, "m")
    assert a == b
    assert a.lo <= a.rate <= a.hi


def test_plausibility_alarm():
    grade.check_plausible("espn", grade.Rate(2000, 0.55, 0.52, 0.58))
    grade.check_plausible("small sample", grade.Rate(40, 0.80, 0.6, 0.9))
    with pytest.raises(LeakageError, match="leak"):
        grade.check_plausible("too good", grade.Rate(600, 0.70, 0.66, 0.74))
