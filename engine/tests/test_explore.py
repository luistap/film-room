"""Signal-test helpers (backtest/explore.py): lines, regression, matchup, vacated volume."""

from datetime import UTC, datetime, timedelta

import polars as pl
import pytest

from filmroom.backtest import explore


def games(**over):
    row = {
        "game_id": "2024_01_AAA_HHH",
        "season": 2024,
        "week": 1,
        "game_type": "REG",
        "away": "AAA",
        "home": "HHH",
        "kickoff": datetime(2024, 9, 8, 17, tzinfo=UTC),
        "spread_line": 3.0,
        "total_line": 45.0,
        "roof": "outdoors",
        "wind": 18.0,
        "temp": 60.0,
    }
    return pl.DataFrame([row | over])


def test_team_lines_split_the_total_by_the_spread():
    tl = explore.team_lines(games()).sort("team")
    home = tl.filter(pl.col("team") == "HHH").row(0, named=True)
    away = tl.filter(pl.col("team") == "AAA").row(0, named=True)
    # positive spread_line: the home team is favored by 3 in a 45-point game
    assert (home["implied"], home["spread"], home["opponent"]) == (24.0, 3.0, "AAA")
    assert (away["implied"], away["spread"], away["opponent"]) == (21.0, -3.0, "HHH")
    assert home["windy"] and home["available_at"] == home["kickoff"]


def test_wind_under_a_roof_is_not_windy():
    tl = explore.team_lines(games(roof="dome", wind=None))
    assert not tl["windy"].any()


def test_ols_recovers_a_known_slope():
    rows = [
        {"season": 2020, "week": w, "x": float(x), "y": 2.0 + 3.0 * x + (0.1 if x % 2 else -0.1)}
        for w in range(1, 11)
        for x in range(8)
    ]
    n, (const, slope) = explore.ols(pl.DataFrame(rows), "y", ["x"], B=200)
    assert n == 80
    assert const.est == pytest.approx(2.0, abs=0.1)
    assert slope.est == pytest.approx(3.0, abs=0.05)
    assert slope.lo <= slope.est <= slope.hi


def test_defense_allowed_is_relative_and_shrunk():
    # WRs scored 30 per game against D1 and 10 against D2: league mean 20
    prior = pl.DataFrame(
        {
            "opponent_team": ["D1", "D2"],
            "position": ["WR", "WR"],
            "game_id": ["g1", "g2"],
            "fantasy_points_ppr": [30.0, 10.0],
        }
    )
    d = explore.defense_allowed(prior, k=4.0).sort("defense")
    # +50% and -50%, each shrunk by 1 / (1 + 4)
    assert d["matchup_rel"].to_list() == pytest.approx([0.1, -0.1])


def shares_frame():
    t0 = datetime(2024, 9, 8, 17, tzinfo=UTC)
    rows = []
    for i, gid in enumerate(["g1", "g2", "g3"]):  # g3 is the most recent
        for pid, share, car in (("WR1", 0.3, 0), ("WR2", 0.1, 0), ("RB1", 0.05, 15)):
            rows.append(
                {
                    "team": "HHH",
                    "game_id": gid,
                    "kickoff": t0 + timedelta(days=7 * i),
                    "player_id": pid,
                    "season_type": "REG",
                    "target_share": share,
                    "carries": car,
                }
            )
    return explore.team_shares(pl.DataFrame(rows))


def test_vacated_counts_players_out_this_week_only():
    shares = shares_frame()
    status = pl.DataFrame(
        {"team": ["HHH"] * 3, "gsis_id": ["WR1", "WR2", "RB1"], "status": ["INA", "ACT", "ACT"]}
    )
    injuries = pl.DataFrame(
        {"team": ["HHH"], "gsis_id": ["RB1"], "report_status": ["Questionable"]}
    )
    v = explore.absent(shares, status, injuries).row(0, named=True)
    assert v["vac_n"] == 1
    assert v["vac_tgt"] == pytest.approx(0.3)  # WR1 inactive; RB1 questionable still plays
    assert v["vac_car"] == pytest.approx(0.0)


def test_vacated_counts_an_out_report_and_a_missing_roster_row():
    shares = shares_frame()
    status = pl.DataFrame({"team": ["HHH"], "gsis_id": ["WR2"], "status": ["ACT"]})
    injuries = pl.DataFrame({"team": ["HHH"], "gsis_id": ["WR2"], "report_status": ["Out"]})
    v = explore.absent(shares, status, injuries).row(0, named=True)
    # WR1 and RB1 have no ACT row (gone), WR2 is listed Out: all three are absent
    assert v["vac_n"] == 3
    assert v["vac_car"] == pytest.approx(1.0)


def test_held_out_seasons_are_refused():
    explore.check_tuning([2018, 2024])
    with pytest.raises(ValueError, match="held out"):
        explore.check_tuning([2024, 2025])
