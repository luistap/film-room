"""ESPN's fan profile: who a sign-in belongs to, and the fantasy leagues they're in.

Adding an ESPN league is signing in to ESPN (Luis, Nov 29). The app reads ESPN's two sign-in
cookies from its sign-in sheet: ``SWID`` (the fan's ID, ``{UUID}``) and ``espn_s2``. ESPN's
fan API answers for any SWID; with a real sign-in its ``preferences`` include each fantasy
team the fan has, with the league (``groups``) it is in. That shape is what community
league-finders read; it's checked against a real sign-in before it's trusted
(``football_leagues`` takes nothing on faith: the league read that follows names the team
the SWID owns).

Cookies and league IDs never reach a log line or an error message.
"""

from __future__ import annotations

import re
from typing import Any

import httpx

from filmroom.espn.client import USER_AGENT, cookie_header

FAN = "https://fan.api.espn.com/apis/v2/fans/{swid}"
PARAMS = {
    "displayEvents": "false",
    "displayNow": "false",
    "displayRecs": "false",
    "context": "fantasy",
    "source": "espncom-fantasy-lm",
    "lang": "en",
    "section": "espn",
    "region": "us",
}
SWID = re.compile(
    r"^\{[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}\}$"
)
S2 = re.compile(r"^[A-Za-z0-9%+/=_.\-]{20,1000}$")
FOOTBALL = 1  # ESPN's gameId for fantasy football ("FFL")


class FanError(RuntimeError):
    """The fan API failed (``status`` when ESPN answered). No cookie in the message."""

    def __init__(self, message: str, status: int | None = None) -> None:
        super().__init__(message)
        self.status = status


def valid(swid: Any, espn_s2: Any) -> bool:
    return (
        isinstance(swid, str)
        and isinstance(espn_s2, str)
        and bool(SWID.match(swid) and S2.match(espn_s2))
    )


def cookies(swid: str, espn_s2: str) -> dict[str, str]:
    return {"SWID": swid, "espn_s2": espn_s2}


def profile(swid: str, espn_s2: str, client: httpx.Client | None = None) -> dict[str, Any]:
    """The fan's profile as ESPN sees it with this sign-in."""
    own = client is None
    client = client or httpx.Client(headers={"User-Agent": USER_AGENT}, timeout=20)
    try:
        resp = client.get(
            FAN.format(swid=swid), params=PARAMS, headers=cookie_header(cookies(swid, espn_s2))
        )
    except httpx.HTTPError as e:
        raise FanError(f"fan profile: {type(e).__name__}") from None
    finally:
        if own:
            client.close()
    if resp.status_code != 200:
        raise FanError(f"fan profile: HTTP {resp.status_code}", resp.status_code)
    try:
        return resp.json()
    except ValueError:
        raise FanError("fan profile: not JSON") from None


def signed_in(prof: dict[str, Any], swid: str) -> bool:
    """ESPN knows this fan: not an anonymous profile, and the one the SWID names."""
    return prof.get("anon") is False and str(prof.get("id", "")).upper() == swid.upper()


def football_leagues(prof: dict[str, Any], season: int) -> list[str]:
    """The fantasy football league IDs this fan has a team in this season, in ESPN's order."""
    out: list[str] = []
    for pref in prof.get("preferences") or []:
        entry = ((pref or {}).get("metaData") or {}).get("entry") or {}
        game = entry.get("gameId")
        if game != FOOTBALL and str(entry.get("abbrev", "")).upper() != "FFL":
            continue
        if entry.get("seasonId") not in (season, str(season)):
            continue
        for g in entry.get("groups") or []:
            lid = str((g or {}).get("groupId") or "")
            if lid.isdigit() and lid not in out:
                out.append(lid)
    return out


def shape(prof: dict[str, Any]) -> dict[str, Any]:
    """The profile's keys and counts, with no values: what a check against a real sign-in
    may print (no IDs, no names)."""
    prefs = prof.get("preferences") or []
    entries = [((p or {}).get("metaData") or {}).get("entry") or {} for p in prefs]
    return {
        "keys": sorted(prof),
        "anon": prof.get("anon"),
        "preferences": len(prefs),
        "entry_keys": sorted({k for e in entries for k in e}),
        "games": sorted({str(e.get("gameId")) for e in entries if e}),
        "seasons": sorted({str(e.get("seasonId")) for e in entries if e}),
        "groups_per_entry": [len(e.get("groups") or []) for e in entries if e],
    }
