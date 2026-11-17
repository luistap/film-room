"""Weather forecasts as they stood before kickoff, from Open-Meteo's Previous Runs API.

``*_previous_day1`` is the value a model predicted 24 hours before the valid time, so
it was public long before the lock (kickoff - 60 min). JMA's global model (GSM, a
0.5° grid) is the only one archived back to 2018 (most start January 2024), so it is
used throughout: coarse, but the same model every season. Its winds are smoothed over
the grid cell and run lower than a stadium's measured wind, so it is used as a
continuous number, not with the 15 mph flag.

Free for non-commercial use (open-meteo.com/en/terms); no key.
"""

from __future__ import annotations

from collections.abc import Iterable
from datetime import date, timedelta

import httpx
import polars as pl

from filmroom.store import RawStore

URL = "https://previous-runs-api.open-meteo.com/v1/forecast"
MODEL = "jma_gsm"
HOURLY = (
    "wind_speed_10m_previous_day1",
    "precipitation_previous_day1",
    "temperature_2m_previous_day1",
)
KIND = "openmeteo_previous_runs"
# Run initialised ~24-30 h before the valid time and published within hours: stamped
# 18 h before kickoff, still well before the lock.
FORECAST_LEAD = timedelta(hours=18)
GAME_HOURS = 3  # kickoff hour and the two after it

# Outdoor and open-roof venues in 2018-2026 regular seasons (nflverse stadium_id).
VENUES: dict[str, tuple[float, float]] = {
    "ATL97": (33.755, -84.401), "BAL00": (39.278, -76.623), "BOS00": (42.091, -71.264),
    "BUF00": (42.774, -78.787), "CAR00": (35.226, -80.853), "CHI98": (41.862, -87.617),
    "CIN00": (39.095, -84.516), "CLE00": (41.506, -81.700), "DAL00": (32.748, -97.093),
    "DEN00": (39.744, -105.020), "FRA00": (50.069, 8.645), "GER00": (48.219, 11.625),
    "GNB00": (44.501, -88.062), "HOU00": (29.685, -95.411), "IND00": (39.760, -86.164),
    "JAX00": (30.324, -81.637), "KAN00": (39.049, -94.484), "LAX97": (33.864, -118.261),
    "LAX99": (34.014, -118.288), "LON00": (51.556, -0.280), "LON02": (51.604, -0.066),
    "MEX00": (19.303, -99.150), "MIA00": (25.958, -80.239), "NAS00": (36.166, -86.771),
    "NYC01": (40.814, -74.074), "OAK00": (37.752, -122.201), "PHI00": (39.901, -75.168),
    "PHO00": (33.528, -112.263), "PIT00": (40.447, -80.016), "RIO00": (-22.912, -43.230),
    "SAO00": (-23.545, -46.474), "SEA00": (47.595, -122.332), "SFO01": (37.403, -121.970),
    "TAM00": (27.976, -82.503), "WAS00": (38.908, -76.864),
}  # fmt: skip
OUTSIDE = ("outdoors", "open")


def venue(stadium_id: str | None, stadium: str | None) -> tuple[float, float] | None:
    # one London game is filed under JAX00
    if stadium and "Tottenham" in stadium:
        return VENUES["LON02"]
    if stadium and "Wembley" in stadium:
        return VENUES["LON00"]
    return VENUES.get(stadium_id or "")


def outdoor_games(games: pl.DataFrame) -> pl.DataFrame:
    """Regular-season games played outside, with the venue's coordinates."""
    rows = []
    for r in games.filter(
        (pl.col("game_type") == "REG") & pl.col("roof").is_in(list(OUTSIDE))
    ).iter_rows(named=True):
        v = venue(r.get("stadium_id"), r.get("stadium"))
        if v:
            rows.append(
                {"game_id": r["game_id"], "kickoff": r["kickoff"], "lat": v[0], "lon": v[1]}
            )
    schema = {"game_id": pl.String, "kickoff": pl.Datetime("us", "UTC"), "lat": pl.Float64,
              "lon": pl.Float64}  # fmt: skip
    return pl.DataFrame(rows, schema=schema)


def fetch(store: RawStore, og: pl.DataFrame, client: httpx.Client | None = None) -> int:
    """One call per kickoff date (UTC) for every venue playing that day, skipping dates
    already stored. Returns the number of calls made."""
    have = {r.meta.get("date") for r in store.records(KIND, ok_only=True)}
    owned = client is None
    client = client or httpx.Client(timeout=60)
    calls = 0
    try:
        by_day = og.with_columns(day=pl.col("kickoff").dt.date()).group_by("day")
        for (day,), grp in sorted(by_day, key=lambda kv: kv[0][0]):
            if day.isoformat() in have:
                continue
            spots = grp.select("lat", "lon").unique().sort("lat", "lon")
            params = {
                "latitude": ",".join(f"{x:.3f}" for x in spots["lat"]),
                "longitude": ",".join(f"{x:.3f}" for x in spots["lon"]),
                "start_date": day.isoformat(),
                "end_date": (day + timedelta(days=1)).isoformat(),
                "hourly": ",".join(HOURLY),
                "models": MODEL,
                "wind_speed_unit": "mph",
                "timezone": "UTC",
            }
            resp = client.get(URL, params=params)
            store.put(
                resp.content,
                kind=KIND,
                url=str(resp.request.url),
                status=resp.status_code,
                meta={"date": day.isoformat(), "spots": spots.rows()},
            )
            resp.raise_for_status()
            calls += 1
    finally:
        if owned:
            client.close()
    return calls


def _hourly(store: RawStore) -> pl.DataFrame:
    rows = []
    for rec in store.records(KIND, ok_only=True):
        body = store.read_json(rec)
        for (lat, lon), loc in zip(
            rec.meta["spots"], body if isinstance(body, list) else [body], strict=True
        ):
            h = loc["hourly"]
            for i, t in enumerate(h["time"]):
                rows.append(
                    {
                        "lat": lat,
                        "lon": lon,
                        "hour": t,
                        "fc_wind": h["wind_speed_10m_previous_day1"][i],
                        "fc_precip": h["precipitation_previous_day1"][i],
                        "fc_temp": h["temperature_2m_previous_day1"][i],
                    }
                )
    return (
        pl.DataFrame(rows)
        .with_columns(pl.col("hour").str.to_datetime("%Y-%m-%dT%H:%M").dt.replace_time_zone("UTC"))
        .unique(["lat", "lon", "hour"], keep="last")
    )


def game_forecasts(store: RawStore, games: pl.DataFrame) -> pl.DataFrame:
    """Per game: mean forecast wind (mph) and temperature (°C) and total precipitation
    (mm) over the kickoff hour and the two after it; indoor games get wind 0, no rain.
    Stamped ``available_at`` = kickoff - 18 h."""
    og = outdoor_games(games)
    h = _hourly(store)
    hours = og.with_columns(
        hour=pl.int_ranges(0, GAME_HOURS).list.eval(
            pl.element().cast(pl.Duration("us")) * 3_600_000_000
        )
    ).explode("hour").with_columns(
        hour=pl.col("kickoff").dt.truncate("1h").dt.cast_time_unit("us") + pl.col("hour")
    )  # fmt: skip
    out = (
        hours.join(
            h.with_columns(pl.col("hour").dt.cast_time_unit("us")), on=["lat", "lon", "hour"]
        )
        .group_by("game_id")
        .agg(
            fc_wind=pl.col("fc_wind").mean(),
            fc_precip=pl.col("fc_precip").sum(),
            fc_temp=pl.col("fc_temp").mean(),
            n=pl.len(),
        )
        .filter(pl.col("n") == GAME_HOURS)
        .drop("n")
    )
    reg = games.filter(pl.col("game_type") == "REG").select("game_id", "kickoff", "roof")
    return (
        reg.join(out, on="game_id", how="left")
        .with_columns(
            outside=pl.col("roof").is_in(list(OUTSIDE)),
            available_at=pl.col("kickoff") - FORECAST_LEAD,
        )
        .with_columns(
            fc_wind=pl.when(pl.col("outside")).then(pl.col("fc_wind")).otherwise(0.0),
            fc_precip=pl.when(pl.col("outside")).then(pl.col("fc_precip")).otherwise(0.0),
        )
        .filter(pl.col("fc_wind").is_not_null())
    )


def days(games: pl.DataFrame, seasons: Iterable[int]) -> list[date]:
    og = outdoor_games(games.filter(pl.col("season").is_in(list(seasons))))
    return sorted(og["kickoff"].dt.date().unique().to_list())
