"""Client for The Odds API v4 with a hard credit budget.

Costs (docs, checked 2026-11-09):
- events: 0 credits; historical events: 1 (0 if none found)
- event odds: markets returned x regions
- historical event odds: 10 x markets returned x regions (paid plans only)

The API key travels only in the request. It is removed from every URL, body
and error message before anything is stored or raised.
"""

from __future__ import annotations

import json
import logging
import time
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from datetime import datetime
from typing import Any
from urllib.parse import urlencode

import httpx

from filmroom.store import RawStore, Record, iso_z

BASE_URL = "https://api.the-odds-api.com/v4"
SPORT = "americanfootball_nfl"

# Player props that map to ESPN fantasy scoring, plus kicker points.
FANTASY_MARKETS: tuple[str, ...] = (
    "player_pass_yds",
    "player_pass_tds",
    "player_pass_interceptions",
    "player_rush_yds",
    "player_receptions",
    "player_reception_yds",
    "player_anytime_td",
    "player_kicking_points",
)

HISTORICAL_MULTIPLIER = 10
RETRY_STATUSES = {429, 500, 502, 503, 504}

# httpx logs full request URLs (with the key) at INFO.
logging.getLogger("httpx").setLevel(logging.WARNING)


class OddsApiError(RuntimeError):
    def __init__(self, message: str, status: int | None = None) -> None:
        super().__init__(message)
        self.status = status


class BudgetExceeded(RuntimeError):
    pass


@dataclass(frozen=True)
class Quota:
    remaining: int | None
    used: int | None
    last: int | None

    @classmethod
    def from_headers(cls, headers: httpx.Headers) -> Quota:
        def num(name: str) -> int | None:
            v = headers.get(name)
            try:
                return int(float(v)) if v is not None else None
            except ValueError:
                return None

        return cls(num("x-requests-remaining"), num("x-requests-used"), num("x-requests-last"))

    def as_dict(self) -> dict[str, int | None]:
        return {"remaining": self.remaining, "used": self.used, "last": self.last}


@dataclass
class Budget:
    """Stops spending at ``max_credits`` this run, or when the account would drop below
    ``reserve`` credits."""

    max_credits: int
    reserve: int = 0
    spent: int = 0
    server_remaining: int | None = None

    def check(self, estimate: int) -> None:
        if self.spent + estimate > self.max_credits:
            raise BudgetExceeded(
                f"next call (~{estimate} credits) would pass this run's cap of "
                f"{self.max_credits} (spent {self.spent})"
            )
        if self.server_remaining is not None and self.server_remaining - estimate < self.reserve:
            raise BudgetExceeded(
                f"next call (~{estimate} credits) would leave fewer than {self.reserve} "
                f"credits on the account ({self.server_remaining} left)"
            )

    def charge(self, quota: Quota, estimate: int) -> None:
        self.spent += quota.last if quota.last is not None else estimate
        if quota.remaining is not None:
            self.server_remaining = quota.remaining


class OddsApi:
    def __init__(
        self,
        api_key: str,
        store: RawStore,
        *,
        budget: Budget | None = None,
        client: httpx.Client | None = None,
        pause: float = 0.25,
        sleep: Callable[[float], None] = time.sleep,
    ) -> None:
        if not api_key:
            raise ValueError("empty API key")
        self._key = api_key
        self.store = store
        self.budget = budget
        self.client = client or httpx.Client(timeout=30)
        self.pause = pause
        self.sleep = sleep

    def redact(self, text: str) -> str:
        return text.replace(self._key, "***")

    def _get(
        self, path: str, params: dict[str, Any], *, kind: str, meta: dict[str, Any], estimate: int
    ) -> tuple[Any, Record]:
        if self.budget is not None:
            self.budget.check(estimate)
        public_url = f"{BASE_URL}{path}?{urlencode(params)}"
        resp: httpx.Response | None = None
        for attempt in range(3):
            try:
                resp = self.client.get(f"{BASE_URL}{path}", params={**params, "apiKey": self._key})
            except httpx.TransportError as e:
                if attempt == 2:
                    raise OddsApiError(f"{kind}: {self.redact(repr(e))}") from None
                self.sleep(2**attempt)
                continue
            if resp.status_code not in RETRY_STATUSES or attempt == 2:
                break
            self._record(resp, kind=kind, url=public_url, meta={**meta, "retry": attempt})
            self.sleep(2 ** (attempt + 1))
        assert resp is not None
        rec, body, quota = self._record(resp, kind=kind, url=public_url, meta=meta)
        if self.budget is not None:
            self.budget.charge(quota, estimate if resp.status_code == 200 else 0)
        if resp.status_code != 200:
            raise OddsApiError(
                f"{kind} HTTP {resp.status_code}: {body[:300].decode(errors='replace')}",
                status=resp.status_code,
            )
        if self.pause:
            self.sleep(self.pause)
        return json.loads(body), rec

    def _record(
        self, resp: httpx.Response, *, kind: str, url: str, meta: dict[str, Any]
    ) -> tuple[Record, bytes, Quota]:
        body = resp.content.replace(self._key.encode(), b"***")
        quota = Quota.from_headers(resp.headers)
        rec = self.store.put(
            body, kind=kind, url=url, status=resp.status_code, quota=quota.as_dict(), meta=meta
        )
        return rec, body, quota

    # Live endpoints -----------------------------------------------------------------

    def events(
        self, *, commence_from: datetime | None = None, commence_to: datetime | None = None
    ) -> list[dict[str, Any]]:
        params: dict[str, Any] = {"dateFormat": "iso"}
        if commence_from:
            params["commenceTimeFrom"] = iso_z(commence_from)
        if commence_to:
            params["commenceTimeTo"] = iso_z(commence_to)
        data, _ = self._get(f"/sports/{SPORT}/events", params, kind="events", meta={}, estimate=0)
        return data

    def event_odds(
        self,
        event_id: str,
        markets: Sequence[str],
        regions: Sequence[str] = ("us",),
        meta: dict[str, Any] | None = None,
    ) -> tuple[dict[str, Any], Record]:
        params = {
            "regions": ",".join(regions),
            "markets": ",".join(markets),
            "oddsFormat": "american",
            "dateFormat": "iso",
        }
        return self._get(
            f"/sports/{SPORT}/events/{event_id}/odds",
            params,
            kind="event_odds",
            meta={"event_id": event_id, "markets": list(markets), "regions": list(regions)}
            | (meta or {}),
            estimate=len(markets) * len(regions),
        )

    def game_odds(
        self,
        markets: Sequence[str] = ("spreads", "totals"),
        regions: Sequence[str] = ("us",),
        meta: dict[str, Any] | None = None,
    ) -> tuple[list[dict[str, Any]], Record]:
        """Every upcoming game's featured markets (spreads, totals, h2h) in one call.
        Costs markets x regions credits however many games come back."""
        params = {
            "regions": ",".join(regions),
            "markets": ",".join(markets),
            "oddsFormat": "american",
            "dateFormat": "iso",
        }
        return self._get(
            f"/sports/{SPORT}/odds",
            params,
            kind="game_odds",
            meta={"markets": list(markets), "regions": list(regions)} | (meta or {}),
            estimate=len(markets) * len(regions),
        )

    # Historical endpoints (paid plans) ----------------------------------------------

    def historical_events(
        self,
        date: datetime,
        *,
        commence_from: datetime | None = None,
        commence_to: datetime | None = None,
        meta: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        params: dict[str, Any] = {"date": iso_z(date), "dateFormat": "iso"}
        if commence_from:
            params["commenceTimeFrom"] = iso_z(commence_from)
        if commence_to:
            params["commenceTimeTo"] = iso_z(commence_to)
        data, _ = self._get(
            f"/historical/sports/{SPORT}/events",
            params,
            kind="historical_events",
            meta=meta or {},
            estimate=1,
        )
        return data

    def historical_event_odds(
        self,
        event_id: str,
        date: datetime,
        markets: Sequence[str],
        regions: Sequence[str] = ("us",),
        meta: dict[str, Any] | None = None,
    ) -> tuple[dict[str, Any], Record]:
        params = {
            "date": iso_z(date),
            "regions": ",".join(regions),
            "markets": ",".join(markets),
            "oddsFormat": "american",
            "dateFormat": "iso",
        }
        return self._get(
            f"/historical/sports/{SPORT}/events/{event_id}/odds",
            params,
            kind="historical_event_odds",
            meta={"event_id": event_id, "markets": list(markets), "regions": list(regions)}
            | (meta or {}),
            estimate=HISTORICAL_MULTIPLIER * len(markets) * len(regions),
        )
