"""Sleeper's public weekly projections (api.sleeper.app, no key), another app to beat.

Sleeper serves past weeks too (Rotowire's numbers). Whether those are the projections
as they stood before kickoff is unproven: every 2022-2025 row checked on Nov 17 was
last modified 1-29 days after its game, and 2018-2021 rows carry no modified time. So
a backtest result from this archive is marked unverified, and the scheduled tick saves
a live copy before each lock so a forward rewrite check (as for ESPN) can settle it.

Sleeper player IDs are mapped to ESPN's through DynastyProcess's db_playerids.
"""

from __future__ import annotations

import io

import httpx
import polars as pl

from filmroom.store import RawStore

BASE = "https://api.sleeper.app/projections/nfl"
POSITIONS = ("QB", "RB", "WR", "TE", "K")
KIND = "sleeper_projections"


def url(season: int, week: int) -> str:
    pos = "&".join(f"position%5B%5D={p}" for p in POSITIONS)
    return f"{BASE}/{season}/{week}?season_type=regular&{pos}"


def fetch(
    store: RawStore,
    weeks: list[tuple[int, int]],
    *,
    purpose: str = "history",
    refresh: bool = False,
    client: httpx.Client | None = None,
) -> int:
    have = {
        (r.meta.get("season"), r.meta.get("week"))
        for r in store.records(KIND, ok_only=True)
        if r.meta.get("purpose") == "history"
    }
    owned = client is None
    client = client or httpx.Client(timeout=60, headers={"User-Agent": "film-room"})
    n = 0
    try:
        for season, week in weeks:
            if (season, week) in have and not refresh:
                continue
            resp = client.get(url(season, week))
            store.put(
                resp.content,
                kind=KIND,
                url=url(season, week),
                status=resp.status_code,
                meta={"season": season, "week": week, "purpose": purpose},
            )
            resp.raise_for_status()
            n += 1
    finally:
        if owned:
            client.close()
    return n


def player_weeks(store: RawStore, ids: pl.DataFrame, purpose: str = "history") -> pl.DataFrame:
    """One row per ESPN player and week: Sleeper's PPR projection and when the row was
    last modified (null before 2022). The newest stored copy of each week wins."""
    latest: dict[tuple[int, int], object] = {}
    for rec in store.records(KIND, ok_only=True):
        if rec.meta.get("purpose") == purpose:
            latest[(rec.meta["season"], rec.meta["week"])] = rec
    rows = []
    for (season, week), rec in latest.items():
        for r in store.read_json(rec):
            pts = (r.get("stats") or {}).get("pts_ppr")
            if pts is None:
                continue
            rows.append(
                {
                    "season": season,
                    "week": week,
                    "sleeper_id": str(r["player_id"]),
                    "sleeper": float(pts),
                    "sleeper_modified_ms": r.get("last_modified"),
                }
            )
    m = (
        ids.select("sleeper_id", espn_id=pl.col("espn_id").cast(pl.Int64, strict=False))
        .drop_nulls()
        .unique("sleeper_id", keep="first")
    )
    return (
        pl.DataFrame(rows, schema_overrides={"sleeper_modified_ms": pl.Int64})
        .join(m, on="sleeper_id")
        .unique(["season", "week", "espn_id"], keep="first")
        .with_columns(
            sleeper_modified=pl.from_epoch(
                "sleeper_modified_ms", time_unit="ms"
            ).dt.replace_time_zone("UTC")
        )
        .drop("sleeper_modified_ms")
    )


def read_ids(raw: bytes) -> pl.DataFrame:
    return pl.read_csv(io.BytesIO(raw), infer_schema_length=0)
