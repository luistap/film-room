"""NFL schedule with kickoff times, from nflverse's games.csv.

``gameday`` and ``gametime`` are US Eastern local time, including international
games (2026 week 10 in Munich is listed at 09:30, which The Odds API lists as
14:30Z).
"""

from __future__ import annotations

import csv
import io
from dataclasses import dataclass
from datetime import UTC, datetime
from zoneinfo import ZoneInfo

import httpx

from filmroom.store import RawStore

GAMES_CSV_URL = "https://github.com/nflverse/nfldata/raw/master/data/games.csv"
EASTERN = ZoneInfo("America/New_York")


@dataclass(frozen=True)
class Game:
    game_id: str
    season: int
    game_type: str  # REG, WC, DIV, CON, SB
    week: int
    kickoff: datetime  # UTC
    away: str
    home: str


def parse_games_csv(text: str) -> list[Game]:
    games = []
    for row in csv.DictReader(io.StringIO(text)):
        if not row["gameday"] or not row["gametime"]:
            continue
        local = datetime.strptime(f"{row['gameday']} {row['gametime']}", "%Y-%m-%d %H:%M")
        games.append(
            Game(
                game_id=row["game_id"],
                season=int(row["season"]),
                game_type=row["game_type"],
                week=int(row["week"]),
                kickoff=local.replace(tzinfo=EASTERN).astimezone(UTC),
                away=row["away_team"],
                home=row["home_team"],
            )
        )
    return games


def fetch_games_csv(store: RawStore, client: httpx.Client | None = None) -> str:
    """Download games.csv and keep the raw copy in ``store``."""
    owned = client is None
    client = client or httpx.Client(follow_redirects=True, timeout=60)
    try:
        resp = client.get(GAMES_CSV_URL)
    finally:
        if owned:
            client.close()
    store.put(resp.content, kind="nflverse_games_csv", url=GAMES_CSV_URL, status=resp.status_code)
    resp.raise_for_status()
    return resp.text
