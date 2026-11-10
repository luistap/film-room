from conftest import FIXTURES

from filmroom.cli import main, parse_seasons


def test_parse_seasons():
    assert parse_seasons("2023-2025") == [2023, 2024, 2025]
    assert parse_seasons("2023,2025") == [2023, 2025]


def test_plan_prints_games_and_credits(tmp_path, monkeypatch, capsys):
    monkeypatch.setenv("FILMROOM_DATA", str(tmp_path))
    schedule = str(FIXTURES / "nflverse/games_sample.csv")
    assert main(["odds", "plan", "--seasons", "2023", "--schedule", schedule]) == 0
    out = capsys.readouterr().out
    assert "2023: 4 games" in out
    assert "at most 322 credits" in out  # 2 weeks + 4 games x 10 x 8 markets
    assert "not yet stored: 4 games" in out
