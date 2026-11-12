from __future__ import annotations

from datetime import UTC, datetime, timedelta
from pathlib import Path

import httpx
import polars as pl
from conftest import FIXTURES

from filmroom import nflverse
from filmroom.store import RawStore


def games() -> pl.DataFrame:
    return nflverse.games_frame((FIXTURES / "nflverse" / "games_sample.csv").read_text())


def test_games_frame_kickoff_and_lines():
    g = games().filter(pl.col("game_id") == "2023_01_DET_KC").row(0, named=True)
    # Thursday 20:20 Eastern (EDT) is 00:20 UTC the next day.
    assert g["kickoff"] == datetime(2023, 9, 8, 0, 20, tzinfo=UTC)
    assert (g["spread_line"], g["total_line"]) == (4.0, 53.0)


def test_implied_totals_favor_the_favorite():
    # DESIGN.md check 2: positive spread_line means the home team is favored.
    it = nflverse.implied_totals(nflverse.stamp_lines(games()))
    kc = it.filter((pl.col("game_id") == "2023_01_DET_KC") & (pl.col("team") == "KC"))["implied"]
    det = it.filter((pl.col("game_id") == "2023_01_DET_KC") & (pl.col("team") == "DET"))["implied"]
    assert (kc.item(), det.item()) == (28.5, 24.5)


def test_stamping_rules():
    g = games()
    kick = g.filter(pl.col("game_id") == "2023_01_DET_KC")["kickoff"].item()
    stats = nflverse.stamp_stats(pl.DataFrame({"game_id": ["2023_01_DET_KC"], "pts": [20.0]}), g)
    assert stats["available_at"].item() == kick + timedelta(days=1)
    inj = nflverse.stamp_by_team_week(
        pl.DataFrame({"season": [2023], "week": [1], "team": ["DET"], "report_status": ["Out"]}),
        g,
        nflverse.INJURY_LEAD,
    )
    assert inj["available_at"].item() == kick - timedelta(hours=24)
    ina = nflverse.stamp_by_team_week(
        pl.DataFrame({"season": [2023], "week": [1], "team": ["KC"], "status": ["INA"]}),
        g,
        nflverse.INACTIVES_LEAD,
    )
    assert ina["available_at"].item() == kick - timedelta(minutes=90)


def test_fetch_skips_stored_seasons_unless_refreshing(tmp_path: Path):
    calls = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(str(request.url))
        return httpx.Response(200, content=b"PAR1")

    client = httpx.Client(transport=httpx.MockTransport(handler))
    store = RawStore(tmp_path / "nflverse")
    assert nflverse.fetch(store, "injuries", [2024, 2025], client=client) == [
        "injuries/injuries_2024.parquet",
        "injuries/injuries_2025.parquet",
    ]
    assert nflverse.fetch(store, "injuries", [2024, 2025], client=client) == []
    assert nflverse.fetch(store, "injuries", [2025], refresh=True, client=client) == [
        "injuries/injuries_2025.parquet"
    ]
    assert len(calls) == 3
