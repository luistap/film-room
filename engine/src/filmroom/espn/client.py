"""ESPN fantasy league client.

The league ID is a secret (``ESPN_LEAGUE_ID_PUBLIC`` via ``with-secrets``). It
is never printed, never written to the manifest, and never put in an error
message: URLs are recorded with ``{league}`` in its place. Response bodies do
contain it (ESPN echoes the ``id``); they stay in the gitignored data folder.
"""

from __future__ import annotations

import contextlib
import time
from collections.abc import Iterator
from contextvars import ContextVar
from dataclasses import dataclass
from typing import Any

import httpx

from filmroom.store import RawStore

BASE = "https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/{season}/segments/0/leagues/{league}"
USER_AGENT = "Mozilla/5.0 (Film Room engine)"


# A private league reads with a member's ESPN sign-in (Nov 29): its two cookies, SWID and
# espn_s2. ``logins`` sets them per league ID for the reads inside it, so the writer's
# functions that make their own clients needn't pass them along. Cookies are never logged.
_LOGINS: ContextVar[dict[str, dict[str, str]] | None] = ContextVar("espn_logins", default=None)


@contextlib.contextmanager
def logins(cookies: dict[str, dict[str, str]]) -> Iterator[None]:
    """Inside this, an ``EspnLeague`` for a league ID in ``cookies`` sends those cookies."""
    token = _LOGINS.set({**(_LOGINS.get() or {}), **cookies})
    try:
        yield
    finally:
        _LOGINS.reset(token)


def cookie_header(cookies: dict[str, str] | None) -> dict[str, str] | None:
    """The Cookie header for a sign-in (httpx is retiring per-request ``cookies=``)."""
    return {"Cookie": "; ".join(f"{k}={v}" for k, v in cookies.items())} if cookies else None


class EspnError(RuntimeError):
    """An ESPN read failed. The message never contains the league ID. ``status`` is ESPN's
    HTTP status when it answered (401: a private league; 404: no such league that season)."""

    def __init__(self, message: str, status: int | None = None) -> None:
        super().__init__(message)
        self.status = status


@dataclass
class EspnLeague:
    league_id: str
    store: RawStore | None  # None: nothing kept (the add-a-league preview)
    client: httpx.Client | None = None
    pause: float = 0.4  # seconds between calls; ESPN has no published rate limit

    def __post_init__(self) -> None:
        if not self.league_id:
            raise EspnError("no league ID; run under with-secrets ../secrets/espn.env")
        self._owned = self.client is None
        self.cookies = (_LOGINS.get() or {}).get(self.league_id)
        self.client = self.client or httpx.Client(
            headers={"User-Agent": USER_AGENT}, timeout=30, follow_redirects=True
        )
        self._last = 0.0

    def close(self) -> None:
        if self._owned and self.client is not None:
            self.client.close()

    def redact(self, text: str) -> str:
        return text.replace(self.league_id, "{league}")

    def get(self, season: int, params: list[tuple[str, str]], kind: str, meta: dict) -> Any:
        wait = self.pause - (time.monotonic() - self._last)
        if wait > 0:
            time.sleep(wait)
        url = BASE.format(season=season, league=self.league_id)
        try:
            resp = self.client.get(url, params=params, headers=cookie_header(self.cookies))
        except httpx.HTTPError as e:  # messages can carry the URL
            raise EspnError(self.redact(f"{kind} {season}: {type(e).__name__}: {e}")) from None
        finally:
            self._last = time.monotonic()
        if self.store is not None:
            self.store.put(
                resp.content,
                kind=kind,
                url=self.redact(str(resp.request.url)),
                status=resp.status_code,
                meta={"season": season, **meta},
            )
        if resp.status_code != 200:
            raise EspnError(f"{kind} {season} {meta}: HTTP {resp.status_code}", resp.status_code)
        return resp.json()

    def settings(self, season: int) -> Any:
        """Scoring and roster settings plus the league status (current week)."""
        return self.get(season, [("view", "mSettings"), ("view", "mStatus")], "espn_settings", {})

    def boxscore(self, season: int, week: int) -> Any:
        """Every team's roster for the week, with ESPN's final projection and the actual."""
        return self.get(
            season,
            [("view", "mBoxscore"), ("scoringPeriodId", str(week))],
            "espn_boxscore",
            {"week": week},
        )


def last_completed_week(status: dict[str, Any]) -> int:
    """The last scoring period that is over, from ``status`` in an mStatus read.

    During the season ``latestScoringPeriod`` is the week in progress; once the
    season is over every week up to ``finalScoringPeriod`` is complete.
    """
    final = int(status.get("finalScoringPeriod") or 17)
    if status.get("isActive") is False:
        return final
    latest = int(status.get("latestScoringPeriod") or 0)
    return max(0, min(latest - 1, final))
