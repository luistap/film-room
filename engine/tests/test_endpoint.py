"""The combined test: D/ST rows, the Questionable tag, pair-lock reading, the pooled
statistic and the freeze/confirm guards."""

import json
import random
import subprocess
from datetime import UTC, datetime, timedelta

import polars as pl
import pytest

from filmroom.backtest import endpoint
from filmroom.backtest.endpoint import Rule, Weight

SUN_1PM = datetime(2023, 10, 8, 17, tzinfo=UTC)
SUN_425 = datetime(2023, 10, 8, 20, 25, tzinfo=UTC)


def games():
    return pl.DataFrame(
        {"game_id": ["g1", "g2"], "season": [2019, 2023], "week": [5, 5],
         "game_type": ["REG", "REG"], "kickoff": [SUN_1PM, SUN_1PM],
         "home": ["OAK", "KC"], "away": ["CHI", "LV"], "spread_line": [3.0, 7.0],
         "total_line": [44.0, 48.0], "roof": ["outdoors"] * 2, "wind": [5.0, 5.0]}
    )  # fmt: skip


def test_dst_ids_map_to_nflverse_teams_with_the_raiders_moved():
    pw = pl.DataFrame(
        {"season": [2019, 2023], "week": [5, 5], "espn_id": [-16013, -16013],
         "name": ["Raiders D/ST"] * 2, "position": ["D/ST"] * 2, "projected": [6.0, 7.0],
         "actual": [3.0, 9.0]}
    )  # fmt: skip
    d = endpoint.with_dst_lines(endpoint.dst_rows(pw, games(), [2019, 2023]), games())
    rows = d.sort("season").select("season", "team", "opponent", "opp_implied").rows()
    # 2019: OAK at home, favored by 3 in a 44 total -> CHI implied 20.5
    # 2023: LV away, KC favored by 7 in a 48 total -> KC implied 27.5
    assert rows == [(2019, "OAK", "CHI", 20.5), (2023, "LV", "KC", 27.5)]


def pair_frame(q_b_at: datetime):
    """Two WRs a week: A at 1 PM, B at 4:25 PM; B is Questionable."""
    base = {"season": [2023, 2023], "week": [5, 5], "position": ["WR", "WR"],
            "espn_id": [1, 2], "projected": [10.0, 10.5], "actual": [12.0, 8.0],
            "lock": [SUN_1PM - timedelta(hours=1), SUN_425 - timedelta(hours=1)],
            "q_tag": [0.0, 1.0], "q_tag_at": [SUN_1PM - timedelta(days=1), q_b_at]}  # fmt: skip
    return pl.DataFrame(base)


W = {"WR": {"q_tag": Weight(weight=-2.0, raw=-2.0, se=0.3, mean=0.1)}}


def test_an_input_public_by_the_pair_lock_moves_the_pick():
    p = endpoint.judged(pair_frame(SUN_425 - timedelta(days=1)), W, ["WR"])
    row = p.row(0, named=True)
    assert row["pair_lock"] == SUN_1PM - timedelta(hours=1)
    assert row["b_score"] == pytest.approx(10.5 - 2.0 * (1.0 - 0.1))
    assert (row["espn_right"], row["rule_right"]) == (False, True)


def test_an_input_not_yet_public_at_the_pair_lock_counts_as_unknown():
    # B's report lands after A's lock (say a Thursday game vs a Sunday report)
    p = endpoint.judged(pair_frame(SUN_1PM), W, ["WR"])
    assert p["b_score"][0] == pytest.approx(10.5)  # mean in, mean out: no nudge
    assert p["rule_right"][0] == p["espn_right"][0]


def test_the_pooled_rate_has_a_week_cluster_interval():
    rows = []
    for wk in range(1, 11):
        for i in range(10):
            rule_right = i < (9 if wk % 2 else 3)  # 60% overall, lumpy by week
            rows.append({"season": 2023, "week": wk, "rule_right": rule_right,
                         "espn_right": not rule_right, "a_actual": 10.0,
                         "b_actual": 8.0})  # fmt: skip
    e = endpoint.endpoint(pl.DataFrame(rows), B=500)
    assert (e.n, e.weeks, e.rate) == (100, 10, pytest.approx(0.6))
    assert e.t_lo < 0.6 < e.t_hi and e.deff > 1  # weeks differ, so clustering widens it


def test_the_week_bootstrap_ignores_row_order():
    """The debugging story (slide 5). At 75aab11 the week bootstrap took the weeks in the order
    polars' group_by returned them, which polars doesn't fix, so one seed gave a different
    interval on every run (docs/slides/figures/seed_bug.json). c3433cb sorts the weeks first.
    The same rows in any order, with the same seed, must give the same interval; without the
    sort, every shuffle below moves it."""
    rnd = random.Random(1)  # seed_bug.py's made-up data: 27 weeks, 250-450 rows each
    weeks = [(2025, w) for w in range(1, 19)] + [(2026, w) for w in range(1, 10)]
    rows = [(s, w, rnd.gauss(0.7, 6)) for s, w in weeks for _ in range(rnd.randint(250, 450))]
    df = pl.DataFrame(rows, schema=["season", "week", "g"], orient="row")
    want = endpoint._week_mean_ci(df, "g", B=2000)
    for i in range(5):
        shuffled = df.sample(fraction=1.0, shuffle=True, seed=i)
        # float sums within a week may differ in the last bits; the bug moved it by ~0.002
        assert endpoint._week_mean_ci(shuffled, "g", B=2000) == pytest.approx(want, abs=1e-9)


def test_points_gained_is_the_goal_with_its_own_interval():
    rows = []
    for wk in range(1, 13):
        for i in range(10):
            right = i < 6  # 60% right every week
            # right calls win by 2 points; wrong ones lose by 5 in odd weeks, 1 in even
            loss = 5.0 if wk % 2 else 1.0
            a = 10.0 + (2.0 if right else loss)
            rows.append({"season": 2023, "week": wk, "rule_right": right,
                         "espn_right": not right, "a_actual": a, "b_actual": 10.0})  # fmt: skip
    e = endpoint.endpoint(pl.DataFrame(rows), B=500)
    assert e.pts == pytest.approx((6 * 2 - 4 * 3) / 10)  # 0.0: right more often, no points
    assert e.rate == pytest.approx(0.6) and e.passes_rate
    assert e.pts_lo <= 0 <= e.pts_hi and e.pts_t_lo <= 0 <= e.pts_t_hi
    assert not e.passes  # the decided goal is points, so this fails


def test_power_points():
    assert endpoint.power_points(0.0, 8.0, 5000) == pytest.approx(0.025, abs=0.001)
    assert endpoint.power_points(0.65, 8.0, 5000) > endpoint.power_points(0.65, 8.0, 2500)
    # z = 0.5 / (8 / sqrt(4096)) = 4, so power = Phi(4 - 1.96)
    assert endpoint.power_points(0.5, 8.0, 4096) == pytest.approx(0.9793, abs=0.001)


def test_t_quantile():
    assert endpoint.t_quantile(0.975, 17) == pytest.approx(2.1098, abs=0.002)
    assert endpoint.t_quantile(0.975, 8) == pytest.approx(2.3060, abs=0.005)


RULE = Rule("t", {"WR": ("q_tag",)})


def test_a_freeze_needs_luiss_decisions():
    with pytest.raises(ValueError, match="decisions are missing"):
        endpoint.preregistration(RULE, W, {"positions": ["WR"]}, commit="abc")


def frozen(tmp_path):
    subprocess.run(["git", "init", "-q"], cwd=tmp_path, check=True)
    for k, v in (("user.email", "t@example.com"), ("user.name", "t")):
        subprocess.run(["git", "config", k, v], cwd=tmp_path, check=True)
    pre = endpoint.preregistration(
        RULE, W, {"positions": ["WR"], "confirm_seasons": "2025", "goal": "right_more_often"},
        commit="abc",
    )  # fmt: skip
    path = tmp_path / "prereg.json"
    path.write_text(json.dumps(pre, indent=1))
    return pre, path


def commit(tmp_path):
    subprocess.run(["git", "add", "-A"], cwd=tmp_path, check=True)
    subprocess.run(["git", "commit", "-qm", "freeze"], cwd=tmp_path, check=True)


def test_confirm_refuses_an_uncommitted_freeze(tmp_path):
    _, path = frozen(tmp_path)
    with pytest.raises(PermissionError, match="not committed"):
        endpoint.check_confirm(path, tmp_path, tmp_path / "log.csv")


def test_confirm_refuses_an_edited_freeze(tmp_path):
    pre, path = frozen(tmp_path)
    pre["rule"]["WR"]["q_tag"]["weight"] = -5.0
    path.write_text(json.dumps(pre, indent=1))
    commit(tmp_path)
    with pytest.raises(PermissionError, match="hash"):
        endpoint.check_confirm(path, tmp_path, tmp_path / "log.csv")


def test_confirm_runs_once(tmp_path):
    pre, path = frozen(tmp_path)
    commit(tmp_path)
    log = tmp_path / "log.csv"
    assert endpoint.check_confirm(path, tmp_path, log)["hash"] == pre["hash"]
    endpoint.append_log(log, kind="confirm", config_hash=pre["hash"])
    with pytest.raises(PermissionError, match="runs once"):
        endpoint.check_confirm(path, tmp_path, log)


# ---------- cross-position pairs (DESIGN.md, Platform, decided Dec 9) ----------


def players(rows):
    """One week's players: (espn_id, position, projected, actual, q_tag), all at 1 PM with
    their report public the day before."""
    return pl.DataFrame(
        [(2023, 5, i, pos, proj, act, SUN_1PM - timedelta(hours=1), q,
          SUN_1PM - timedelta(days=1)) for i, pos, proj, act, q in rows],
        schema=["season", "week", "espn_id", "position", "projected", "actual", "lock", "q_tag",
                "q_tag_at"],
        orient="row",
    )  # fmt: skip


def test_cross_pairs_pair_two_different_positions_only():
    from filmroom.backtest import grade

    df = players([
        (1, "RB", 10.0, 12.0, 0.0),
        (2, "RB", 11.0, 9.0, 0.0),
        (3, "WR", 10.5, 8.0, 0.0),
        (4, "TE", 4.0, 6.0, 0.0),   # projected under 5: never paired
        (5, "WR", 15.0, 1.0, 0.0),  # more than 3 from everyone at another position
        (6, "TE", 9.5, 9.0, 0.0),   # ties RB 2's actual: that pair is dropped
        (7, "QB", 10.0, 20.0, 0.0),  # not a cross position
    ])  # fmt: skip
    p = grade.cross_pairs(df)
    got = sorted(p.select("a_espn_id", "a_position", "b_espn_id", "b_position").rows())
    # RB 1 vs RB 2 is a same-position pair, so it isn't here
    assert got == [(1, "RB", 3, "WR"), (1, "RB", 6, "TE"), (2, "RB", 3, "WR"), (3, "WR", 6, "TE")]


CROSS_W = {
    "RB": {"q_tag": Weight(weight=-0.5, raw=-0.5, se=0.1, mean=0.0)},
    "WR": {"q_tag": Weight(weight=-2.0, raw=-2.0, se=0.1, mean=0.0)},
}


def test_each_side_of_a_cross_pair_takes_its_own_positions_weights():
    # Both are Questionable. With each side's own weights the RB wins, 9.5 to 8.5. Scored
    # with one position's weights on both sides (the RB's, or the WR's), the WR would win.
    df = players([(1, "RB", 10.0, 12.0, 1.0), (2, "WR", 10.5, 8.0, 1.0)])
    row = endpoint.judged(df, CROSS_W, ["RB", "WR"], cross=True).row(0, named=True)
    assert (row["a_score"], row["b_score"]) == (pytest.approx(9.5), pytest.approx(8.5))
    assert (row["espn_right"], row["rule_right"]) == (False, True)


CROSS_DECISIONS = {"positions": ["RB", "WR"], "confirm_seasons": "2025-2026", "goal": "more_points"}


def frozen_same_position():
    rule = Rule("t", {"RB": ("q_tag",), "WR": ("q_tag",)})
    return endpoint.preregistration(rule, CROSS_W, CROSS_DECISIONS, commit="abc")


def test_a_cross_position_freeze_copies_the_frozen_rule():
    frozen = frozen_same_position()
    pre = endpoint.cross_preregistration(frozen, CROSS_DECISIONS, commit="def", source="f.json")
    assert pre["rule"] == frozen["rule"]  # copied, not refit
    assert pre["pairs"]["cross_position"] and pre["pairs"]["group"] == ["season", "week"]
    assert pre["frozen_from"] == {"path": "f.json", "name": "t", "hash": frozen["hash"]}
    assert endpoint.config_hash(pre) == pre["hash"]
    pinned = endpoint.cross_preregistration(
        frozen, CROSS_DECISIONS, commit="def", source="f.json", inputs={"ids": "abc"}
    )
    assert pinned["inputs"] == {"ids": "abc"} and pinned["hash"] != pre["hash"]


def test_a_cross_position_freeze_refuses_an_edited_rule_or_missing_decisions():
    frozen = frozen_same_position()
    with pytest.raises(ValueError, match="decisions are missing"):
        endpoint.cross_preregistration(frozen, {"positions": ["RB", "WR"]}, commit="d", source="f")
    with pytest.raises(ValueError, match="not in it"):
        endpoint.cross_preregistration(
            frozen, CROSS_DECISIONS | {"positions": ["RB", "TE"]}, commit="d", source="f"
        )
    frozen["rule"]["WR"]["q_tag"]["weight"] = -5.0
    with pytest.raises(ValueError, match="edited"):
        endpoint.cross_preregistration(frozen, CROSS_DECISIONS, commit="d", source="f")


def test_confirm_judges_the_pairs_its_freeze_names():
    df = players([(1, "RB", 10.0, 12.0, 1.0), (2, "WR", 10.5, 8.0, 1.0)])
    frozen = frozen_same_position()
    cross = endpoint.cross_preregistration(frozen, CROSS_DECISIONS, commit="d", source="f")
    assert endpoint.confirm_result(df, cross, B=50)[0].n == 1  # the RB-WR disagreement
    assert endpoint.confirm_result(df, frozen, B=50)[0].n == 0  # no same-position pair here


def test_the_explore_frame_still_refuses_held_out_seasons():
    from filmroom.backtest import explore

    with pytest.raises(ValueError, match="held out"):
        explore.player_frame(pl.DataFrame(), pl.DataFrame(), pl.DataFrame(), [2025])


def test_benjamini_hochberg_keeps_the_small_ones():
    from filmroom.backtest import coverage

    assert coverage.bh([0.001, 0.02, 0.04, 0.5], q=0.10) == [True, True, True, False]
    assert coverage.bh([0.2, 0.3], q=0.10) == [False, False]


def test_coverage_plays_score_targets_and_cells():
    from filmroom.backtest import coverage

    g = pl.DataFrame({"game_id": ["g1"], "kickoff": [SUN_1PM]})
    pbp = pl.DataFrame(
        {"game_id": ["g1"] * 2, "play_id": [1.0, 2.0], "season": [2021] * 2, "week": [3] * 2,
         "season_type": ["REG"] * 2, "posteam": ["KC"] * 2, "defteam": ["LV"] * 2,
         "pass": [1, 1], "receiver_player_id": ["WR1", None], "complete_pass": [1, 0],
         "yards_gained": [22, -7], "pass_touchdown": [1, 0], "air_yards": [18.0, None],
         "pass_location": ["left", None]}
    )  # fmt: skip
    part = pl.DataFrame(
        {"nflverse_game_id": ["g1"], "play_id": [1], "defense_man_zone_type": ["MAN_COVERAGE"],
         "defense_coverage_type": ["COVER_1"], "route": [" GO "], "was_pressure": [False]}
    )  # fmt: skip
    p = coverage.plays(pbp, part, g).sort("play_id")
    first = p.row(0, named=True)
    assert (first["ppr"], first["cell"], first["route"], first["man"]) == (
        pytest.approx(1 + 2.2 + 6),
        "left deep",
        "GO",
        1.0,
    )
    assert p.row(1, named=True)["target"] is False  # a sack: a dropback, not a target
    assert p["available_at"][0] == SUN_1PM + timedelta(days=1)
