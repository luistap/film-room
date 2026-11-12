"""End-to-end: a point-in-time feature on a synthetic schedule, and planted leaks.

Two NFL games a week: AAA @ BBB on Thursday, CCC @ DDD on Sunday. Fantasy
team 1 must choose between a Thursday WR (ESPN id 1) and a Sunday WR (id 3),
so the decision locks before Thursday's kickoff, not Sunday's.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

import polars as pl
import pytest

from filmroom.backtest import baseline, grade
from filmroom.pit import LeakageError, Sources

THURSDAY_W1 = datetime(2025, 9, 5, 0, 15, tzinfo=UTC)
PLAYERS = {1: ("g1", "AAA"), 2: ("g2", "BBB"), 3: ("g3", "CCC"), 4: ("g4", "DDD")}
FANTASY_TEAM = {1: 1, 3: 1, 2: 2, 4: 2}


def points(espn_id: int, week: int) -> float:
    # Distinct, and far apart within each fantasy team so pairs never tie.
    return {1: 10.0 + week, 3: 30.0, 2: 40.0 + week, 4: 20.0}[espn_id]


def world():
    games, stats, rosters, pw = [], [], [], []
    for w in range(1, 7):
        thu = THURSDAY_W1 + timedelta(weeks=w - 1)
        sun = thu + timedelta(days=2, hours=17)
        for gid, away, home, kick in (
            (f"2025_{w:02d}_AAA_BBB", "AAA", "BBB", thu),
            (f"2025_{w:02d}_CCC_DDD", "CCC", "DDD", sun),
        ):
            games.append(
                {
                    "game_id": gid,
                    "season": 2025,
                    "week": w,
                    "game_type": "REG",
                    "away": away,
                    "home": home,
                    "kickoff": kick,
                    "spread_line": 0.0,
                    "total_line": 44.0,
                }
            )
        for eid, (gsis, team) in PLAYERS.items():
            gid = f"2025_{w:02d}_AAA_BBB" if team in ("AAA", "BBB") else f"2025_{w:02d}_CCC_DDD"
            stats.append(
                {
                    "player_id": gsis,
                    "season": 2025,
                    "week": w,
                    "season_type": "REG",
                    "game_id": gid,
                    "fantasy_points_ppr": points(eid, w),
                }
            )
            rosters.append(
                {"season": 2025, "week": w, "team": team, "gsis_id": gsis, "espn_id": str(eid)}
            )
            pw.append(
                {
                    "season": 2025,
                    "week": w,
                    "team_id": FANTASY_TEAM[eid],
                    "espn_id": eid,
                    "position": "WR",
                    "projected": 10.0,
                    "actual": points(eid, w),
                }
            )
    g = pl.DataFrame(games).with_columns(pl.col("kickoff").dt.cast_time_unit("us"))
    return pl.DataFrame(pw), pl.DataFrame(stats), pl.DataFrame(rosters), g


def sources(stats, games, *, misstamp=False) -> Sources:
    s = Sources()
    s.add("stats", baseline.stats_source(stats, games, misstamp=misstamp), after_game=True)
    return s


def test_feature_uses_only_games_before_the_pairs_lock():
    pw, stats, rosters, games = world()
    scored, allowances = baseline.trailing_vs_espn(pw, sources(stats, games), rosters, games)
    assert allowances == set()
    wk4 = scored.filter((pl.col("week") == 4) & (pl.col("team_id") == 1)).row(0, named=True)
    assert (wk4["a_espn_id"], wk4["b_espn_id"]) == (1, 3)
    # Locked an hour before Thursday's kickoff, so player 1's week-4 game (public Friday)
    # is excluded: mean of weeks 1-3 = (11 + 12 + 13) / 3. A Sunday lock would give 12.5.
    assert wk4["a_trail"] == pytest.approx(12.0)
    assert wk4["b_trail"] == pytest.approx(30.0)
    # Weeks 1-3 have fewer than three earlier games: no trailing pick.
    early = scored.filter(pl.col("week") <= 3)
    assert early["trail_right"].null_count() == early.height


def test_misstamped_stats_trip_the_game_clock_guard():
    pw, stats, rosters, games = world()
    with pytest.raises(LeakageError, match="had not kicked off"):
        baseline.trailing_vs_espn(pw, sources(stats, games, misstamp=True), rosters, games)


def test_feature_built_from_the_answer_trips_the_plausibility_alarm():
    pw, stats, rosters, games = world()
    scored, _ = baseline.trailing_vs_espn(pw, sources(stats, games), rosters, games)
    leak = grade.accuracy(baseline.planted_leak(scored), "leak")
    assert leak.rate == 1.0
    with pytest.raises(LeakageError):
        grade.check_plausible("leak", leak, min_n=10)
