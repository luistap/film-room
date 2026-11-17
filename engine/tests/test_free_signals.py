"""Nov 17 free-data inputs: forecasts known before kickoff, play-by-play tables, Sleeper."""

import json
from datetime import UTC, datetime, timedelta

import polars as pl
import pytest

from filmroom import openmeteo, sleeper
from filmroom.backtest import explore_more
from filmroom.store import RawStore

KICK = datetime(2024, 12, 1, 18, tzinfo=UTC)  # 1:00p ET


def games(roof="outdoors", stadium_id="BUF00"):
    return pl.DataFrame(
        [{"game_id": "g1", "season": 2024, "week": 13, "game_type": "REG", "kickoff": KICK,
          "roof": roof, "stadium_id": stadium_id, "stadium": "Highmark Stadium"}]
    )  # fmt: skip


def store_forecast(store: RawStore, winds: list[float]) -> None:
    lat, lon = openmeteo.VENUES["BUF00"]
    hours = [f"2024-12-01T{h:02d}:00" for h in range(24)]
    body = {
        "hourly": {
            "time": hours,
            "wind_speed_10m_previous_day1": winds,
            "precipitation_previous_day1": [0.5] * 24,
            "temperature_2m_previous_day1": [-2.0] * 24,
        }
    }
    store.put(json.dumps(body).encode(), kind=openmeteo.KIND, url="u", status=200,
              meta={"date": "2024-12-01", "spots": [[lat, lon]]})  # fmt: skip


def test_forecast_averages_the_game_window_and_is_stamped_before_the_lock(tmp_path):
    store = RawStore(tmp_path)
    store_forecast(store, [float(h) for h in range(24)])  # wind = the hour, for checking
    fc = openmeteo.game_forecasts(store, games()).row(0, named=True)
    assert fc["fc_wind"] == pytest.approx((18 + 19 + 20) / 3)
    assert fc["fc_precip"] == pytest.approx(1.5)
    assert fc["available_at"] == KICK - timedelta(hours=18)


def test_indoor_games_get_no_wind(tmp_path):
    store = RawStore(tmp_path)
    store_forecast(store, [30.0] * 24)
    fc = openmeteo.game_forecasts(store, games(roof="dome", stadium_id="DET00")).row(0, named=True)
    assert (fc["fc_wind"], fc["fc_precip"]) == (0.0, 0.0)


def test_a_forecast_stamped_after_the_lock_is_refused():
    pf = pl.DataFrame({"game_id": ["g1"], "lock": [KICK - timedelta(minutes=60)]})
    fc = pl.DataFrame(
        {"game_id": ["g1"], "available_at": [KICK], "fc_wind": [20.0],
         "fc_precip": [0.0], "fc_temp": [0.0]}
    )  # fmt: skip
    assert explore_more.with_forecast(pf, fc).is_empty()  # not visible at the lock


def test_pbp_tables_count_plays_neutral_oe_and_red_zone():
    g = games().with_columns(away=pl.lit("NE"), home=pl.lit("BUF"))
    rows = [
        # BUF: a neutral pass (+40 over expected), a red-zone run, a late pass outside neutral
        {"posteam": "BUF", "defteam": "NE", "pass": 1, "rush": 0, "pass_oe": 40.0, "wp": 0.5,
         "down": 1, "half_seconds_remaining": 900, "yardline_100": 60,
         "receiver_player_id": "WR1", "rusher_player_id": None},
        {"posteam": "BUF", "defteam": "NE", "pass": 0, "rush": 1, "pass_oe": -30.0, "wp": 0.5,
         "down": 2, "half_seconds_remaining": 800, "yardline_100": 8,
         "receiver_player_id": None, "rusher_player_id": "RB1"},
        {"posteam": "BUF", "defteam": "NE", "pass": 1, "rush": 0, "pass_oe": 90.0, "wp": 0.95,
         "down": 3, "half_seconds_remaining": 60, "yardline_100": 15,
         "receiver_player_id": "WR1", "rusher_player_id": None},
    ]  # fmt: skip
    pbp = pl.DataFrame(
        [r | {"game_id": "g1", "season": 2024, "week": 13, "season_type": "REG"} for r in rows]
    )
    team, player = explore_more.pbp_tables(pbp, g)
    t = team.filter(pl.col("team") == "BUF").row(0, named=True)
    assert (t["plays"], t["n_neutral"]) == (3, 2)
    assert t["oe_sum"] == pytest.approx(10.0)
    rz = dict(player.select("player_id", "rz").iter_rows())
    assert rz == {"RB1": 1, "WR1": 1}
    assert team["available_at"][0] == KICK + timedelta(days=1)


def test_sleeper_rows_map_to_espn_ids(tmp_path):
    store = RawStore(tmp_path)
    body = [
        {"player_id": "4984", "stats": {"pts_ppr": 21.5}, "last_modified": 1700000000000},
        {"player_id": "9999", "stats": {"pts_ppr": 3.0}, "last_modified": None},
        {"player_id": "4984x", "stats": {}, "last_modified": None},
    ]
    store.put(json.dumps(body).encode(), kind=sleeper.KIND, url="u", status=200,
              meta={"season": 2023, "week": 5, "purpose": "history"})  # fmt: skip
    ids = pl.DataFrame({"sleeper_id": ["4984"], "espn_id": ["3916387"]})
    pw = sleeper.player_weeks(store, ids)
    assert pw.select("espn_id", "sleeper").rows() == [(3916387, 21.5)]
    assert pw["sleeper_modified"][0] == datetime.fromtimestamp(1_700_000_000, UTC)


def test_a_fantasypros_rank_becomes_espn_scale_points():
    pf = pl.DataFrame(
        {"season": [2023] * 3, "week": [5] * 3, "position": ["WR"] * 3,
         "projected": [18.0, 12.5, 9.0]}
    )  # fmt: skip
    ladder = dict(explore_more.rank_points(pf).select("rk", "fp_pts").iter_rows())
    assert ladder == {1: 18.0, 2: 12.5, 3: 9.0}
