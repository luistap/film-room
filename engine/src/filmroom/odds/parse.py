"""Flatten stored event-odds responses into one row per outcome."""

from __future__ import annotations

from typing import Any

import polars as pl

from filmroom.store import RawStore

ODDS_KINDS = ("event_odds", "historical_event_odds")

SCHEMA: dict[str, Any] = {
    "source": pl.Utf8,
    "game_id": pl.Utf8,
    "event_id": pl.Utf8,
    "commence_time": pl.Utf8,
    "home_team": pl.Utf8,
    "away_team": pl.Utf8,
    "snapshot_ts": pl.Utf8,
    "bookmaker": pl.Utf8,
    "book_last_update": pl.Utf8,
    "market": pl.Utf8,
    "market_last_update": pl.Utf8,
    "player": pl.Utf8,
    "side": pl.Utf8,
    "point": pl.Float64,
    "price": pl.Int64,
}
TIME_COLUMNS = ("commence_time", "snapshot_ts", "book_last_update", "market_last_update")


def unwrap(payload: dict[str, Any]) -> tuple[dict[str, Any], str | None]:
    """Historical responses wrap the event in ``data`` with the snapshot ``timestamp``."""
    if "data" in payload and "timestamp" in payload:
        return payload["data"], payload["timestamp"]
    return payload, None


def prop_rows(payload: dict[str, Any], *, fetched_at: str | None = None) -> list[dict[str, Any]]:
    event, snapshot_ts = unwrap(payload)
    rows = []
    for book in event.get("bookmakers", []):
        for market in book.get("markets", []):
            for o in market.get("outcomes", []):
                rows.append(
                    {
                        "event_id": event.get("id"),
                        "commence_time": event.get("commence_time"),
                        "home_team": event.get("home_team"),
                        "away_team": event.get("away_team"),
                        "snapshot_ts": snapshot_ts or fetched_at,
                        "bookmaker": book.get("key"),
                        "book_last_update": book.get("last_update"),
                        "market": market.get("key"),
                        "market_last_update": market.get("last_update"),
                        "player": o.get("description"),
                        "side": o.get("name"),
                        "point": o.get("point"),
                        "price": o.get("price"),
                    }
                )
    return rows


def stored_props(store: RawStore) -> pl.DataFrame:
    rows = []
    for kind in ODDS_KINDS:
        for rec in store.records(kind, ok_only=True):
            for row in prop_rows(store.read_json(rec), fetched_at=rec.fetched_at):
                row["source"] = kind
                row["game_id"] = rec.meta.get("game_id")
                rows.append(row)
    df = pl.DataFrame(rows, schema=SCHEMA, strict=False)
    return df.with_columns(
        pl.col(c).str.to_datetime("%Y-%m-%dT%H:%M:%SZ", time_zone="UTC", strict=False)
        for c in TIME_COLUMNS
    )
