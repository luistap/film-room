"""Open-Meteo forecasts for this week's outdoor games: the rule's wind and the game page.

Two reads per run, every venue in one call each (free, no key; open-meteo.com/en/terms):

- the rule's ``fc_wind``: JMA's global model through the Previous Runs API,
  ``wind_speed_10m_previous_day1``, averaged over the kickoff hour and the two after it,
  as ``openmeteo.game_forecasts`` built it for the backtest. For a valid time more than a
  day ahead that variable is the newest run; by the lock it is the run from a day
  before, the one the rule was fit on.
- the game page: Open-Meteo's default forecast, hourly temperature, wind, gusts and
  chance of rain from an hour before kickoff to three after (round 18's five hours).
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx

from filmroom.openmeteo import GAME_HOURS, MODEL, venue
from filmroom.openmeteo import URL as PREVIOUS_RUNS_URL
from filmroom.store import RawStore

FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
KIND_WIND = "openmeteo_live_wind"
KIND_PAGE = "openmeteo_live_hours"
OUTSIDE = ("outdoors", "open")
PAGE_HOURS = range(-1, 4)


@dataclass(frozen=True)
class Venue:
    game_id: str
    kickoff: datetime
    lat: float
    lon: float


def venues(games: list[dict[str, Any]]) -> list[Venue]:
    """Games not under a fixed roof, with coordinates (retractable roofs included: open or
    closed is decided about 90 minutes before kickoff)."""
    out = []
    for g in games:
        if g["roof"] in ("dome", "closed"):
            continue
        v = venue(g.get("stadium_id"), g.get("stadium"))
        if v:
            out.append(Venue(g["game_id"], g["kickoff"], v[0], v[1]))
    return out


def _get(client: httpx.Client, store: RawStore, url: str, params: dict, kind: str) -> Any:
    resp = client.get(url, params=params)
    store.put(
        resp.content,
        kind=kind,
        url=str(resp.request.url),
        status=resp.status_code,
        meta={"spots": params["latitude"]},
    )
    resp.raise_for_status()
    body = resp.json()
    return body if isinstance(body, list) else [body]


def fetch(store: RawStore, vs: list[Venue], client: httpx.Client | None = None) -> dict:
    """Both reads for ``vs``; returns {"wind": [...], "page": [...], "pulled_at": t}, one
    location per venue in order. Empty when there are no outdoor games."""
    if not vs:
        return {"wind": [], "page": [], "pulled_at": None}
    owned = client is None
    client = client or httpx.Client(timeout=60)
    lat = ",".join(f"{v.lat:.3f}" for v in vs)
    lon = ",".join(f"{v.lon:.3f}" for v in vs)
    days = [v.kickoff.date() for v in vs]
    try:
        pulled = datetime.now(UTC)
        wind = _get(
            client,
            store,
            PREVIOUS_RUNS_URL,
            {
                "latitude": lat,
                "longitude": lon,
                "models": MODEL,
                "wind_speed_unit": "mph",
                "hourly": "wind_speed_10m_previous_day1",
                "timezone": "UTC",
                "start_date": min(days).isoformat(),
                "end_date": (max(days) + timedelta(days=1)).isoformat(),
            },
            KIND_WIND,
        )
        page = _get(
            client,
            store,
            FORECAST_URL,
            {
                "latitude": lat,
                "longitude": lon,
                "temperature_unit": "fahrenheit",
                "wind_speed_unit": "mph",
                "timezone": "UTC",
                "forecast_days": 16,
                "hourly": "temperature_2m,wind_speed_10m,wind_gusts_10m,precipitation_probability",
            },
            KIND_PAGE,
        )
    finally:
        if owned:
            client.close()
    return {"wind": wind, "page": page, "pulled_at": pulled}


def _series(loc: dict[str, Any], var: str) -> dict[datetime, float | None]:
    h = loc["hourly"]
    return {
        datetime.fromisoformat(t).replace(tzinfo=UTC): v
        for t, v in zip(h["time"], h[var], strict=True)
    }


def _hour(t: datetime) -> datetime:
    return t.replace(minute=0, second=0, microsecond=0)


def game_wind(loc: dict[str, Any], kickoff: datetime) -> float | None:
    """Mean forecast wind (mph) over the kickoff hour and the two after it; None if any
    hour is missing."""
    s = _series(loc, "wind_speed_10m_previous_day1")
    vals = [s.get(_hour(kickoff) + timedelta(hours=i)) for i in range(GAME_HOURS)]
    if any(v is None for v in vals):
        return None
    return sum(vals) / len(vals)  # type: ignore[arg-type]


def game_hours(loc: dict[str, Any], kickoff: datetime) -> list[dict[str, Any]] | None:
    """The game page's hours, rounded as round 18 drew them; None if any is missing."""
    h = loc["hourly"]
    idx = {datetime.fromisoformat(t).replace(tzinfo=UTC): i for i, t in enumerate(h["time"])}
    out = []
    for d in PAGE_HOURS:
        t = _hour(kickoff) + timedelta(hours=d)
        i = idx.get(t)
        if i is None:
            return None
        row = [
            h[k][i]
            for k in (
                "temperature_2m",
                "wind_speed_10m",
                "wind_gusts_10m",
                "precipitation_probability",
            )
        ]
        if any(v is None for v in row):
            return None
        temp, wind, gust, rain = row
        out.append(
            {
                "at": t.strftime("%Y-%m-%dT%H:%M:%SZ"),
                "temp_f": round(temp),
                "wind_mph": round(wind),
                "gust_mph": round(gust),
                "precip_pct": round(rain),
            }
        )
    return out


__all__ = ["Venue", "fetch", "game_hours", "game_wind", "venues"]
