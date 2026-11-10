from datetime import UTC, datetime

from conftest import FIXTURES

from filmroom.schedule import parse_games_csv


def games():
    return {
        g.game_id: g for g in parse_games_csv((FIXTURES / "nflverse/games_sample.csv").read_text())
    }


def test_eastern_daylight_time():
    # 20:20 EDT on Sep 7 2023
    assert games()["2023_01_DET_KC"].kickoff == datetime(2023, 9, 8, 0, 20, tzinfo=UTC)


def test_eastern_standard_time_matches_odds_api():
    g = games()
    # The Odds API listed these at 01:15Z (MNF, actual start 01:16:32Z) and 14:30Z (Munich).
    assert g["2026_09_BUF_MIN"].kickoff == datetime(2026, 11, 10, 1, 15, tzinfo=UTC)
    assert g["2026_10_NE_DET"].kickoff == datetime(2026, 11, 15, 14, 30, tzinfo=UTC)


def test_fields():
    g = games()["2023_22_SF_KC"]
    assert (g.season, g.game_type, g.week, g.away, g.home) == (2023, "SB", 22, "SF", "KC")
