import json

import polars as pl
from conftest import fixture_json

from filmroom.odds.parse import prop_rows, stored_props


def test_historical_rows_use_snapshot_timestamp():
    rows = prop_rows(fixture_json("odds", "historical_event_odds.json"), fetched_at="ignored")
    assert len(rows) == 5
    assert {r["snapshot_ts"] for r in rows} == {"2023-09-07T23:15:00Z"}
    td = next(r for r in rows if r["market"] == "player_anytime_td")
    assert (td["player"], td["side"], td["point"], td["price"]) == (
        "Amon-Ra St. Brown",
        "Yes",
        None,
        110,
    )


def test_live_rows_use_fetch_time():
    live = fixture_json("odds", "historical_event_odds.json")["data"]
    rows = prop_rows(live, fetched_at="2026-11-09T20:00:00Z")
    assert {r["snapshot_ts"] for r in rows} == {"2026-11-09T20:00:00Z"}


def test_stored_props_table(store):
    body = json.dumps(fixture_json("odds", "historical_event_odds.json")).encode()
    store.put(
        body, kind="historical_event_odds", url="u", status=200, meta={"game_id": "2023_01_DET_KC"}
    )
    store.put(b'{"message": "x"}', kind="historical_event_odds", url="u", status=422)
    df = stored_props(store)
    assert df.height == 5
    assert df["game_id"].unique().to_list() == ["2023_01_DET_KC"]
    assert df.schema["price"] == pl.Int64
    assert df.schema["snapshot_ts"] == pl.Datetime("us", "UTC")
    goff = df.filter((pl.col("bookmaker") == "fanduel") & (pl.col("side") == "Over"))
    assert goff["point"].to_list() == [252.5]


def test_real_live_response():
    rows = prop_rows(fixture_json("odds", "event_odds_live_2026w10.json"), fetched_at="t")
    assert len(rows) == 20
    assert {r["home_team"] for r in rows} == {"New York Giants"}
    ints = [r for r in rows if r["market"] == "player_pass_interceptions"]
    assert sorted((r["player"], r["side"], r["point"]) for r in ints) == [
        ("J.J. McCarthy", "Over", 0.5),
        ("J.J. McCarthy", "Under", 0.5),
        ("Jayden Daniels", "Over", 0.5),
        ("Jayden Daniels", "Under", 0.5),
    ]
    # Anytime TD has no line, only a price, and no "No" side at these books.
    tds = [r for r in rows if r["market"] == "player_anytime_td"]
    assert all(r["point"] is None and r["side"] == "Yes" for r in tds)
