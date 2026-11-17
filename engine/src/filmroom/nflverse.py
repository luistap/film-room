"""nflverse loaders, each row stamped with when it became public.

Files come from the nflverse-data GitHub releases and are kept in the raw
store, so a re-download of the current season adds a version instead of
replacing one. Every loader returns a polars frame with an ``available_at``
column (UTC) set by the rules below; ``filmroom.pit`` refuses rows stamped
after a call's lock time.

Stamping rules (conservative: a row is never stamped earlier than it was
public in a live week):

- Weekly player stats and snap counts: kickoff + 1 day. nflverse rebuilds
  nightly, so a game's stats are in the next morning's files.
- Injury reports (final game status): kickoff - 24 h. The final report comes
  out Friday 4 PM ET for Sunday games (2015 policy text, unverified for 2026),
  so this is later than the truth for most games.
- Weekly roster status, including game-day inactives (``INA``): kickoff - 90
  minutes, when inactives are announced.
- Game lines: nflverse keeps only closing lines, which settle at kickoff.
  They are stamped at kickoff and used through a named allowance (see
  ``filmroom.pit``), not by pretending they existed at the lock.
"""

from __future__ import annotations

import csv
import io
from collections.abc import Iterable
from datetime import UTC, datetime, timedelta

import httpx
import polars as pl

from filmroom.schedule import EASTERN, GAMES_CSV_URL, parse_games_csv
from filmroom.store import RawStore

RELEASES = "https://github.com/nflverse/nflverse-data/releases/download"
FFOPPORTUNITY = "https://github.com/ffverse/ffopportunity/releases/download/latest-data"
FILES = {
    "stats_week": "stats_player/stats_player_week_{season}.parquet",
    "snap_counts": "snap_counts/snap_counts_{season}.parquet",
    "injuries": "injuries/injuries_{season}.parquet",
    "rosters_weekly": "weekly_rosters/roster_weekly_{season}.parquet",
    "players": "players/players.parquet",
    "pbp": "pbp/play_by_play_{season}.parquet",
    # per play: coverage (man/zone, shell), the targeted receiver's route, pass rushers;
    # published after the season, so a backtest-only source
    "participation": "pbp_participation/pbp_participation_{season}.parquet",
    # FTN charting (2022+): play action, screens, blitzers, catchable/contested balls
    "ftn": "ftn_charting/ftn_charting_{season}.parquet",
    # expected fantasy points per player-week (ffverse/ffopportunity, built on nflverse pbp)
    "ffopportunity": FFOPPORTUNITY + "/ep_weekly_{season}.parquet",
}
STATS_LAG = timedelta(days=1)
INJURY_LEAD = timedelta(hours=24)
INACTIVES_LEAD = timedelta(minutes=90)


def kind(name: str) -> str:
    return f"nflverse_{name}"


def fetch(
    store: RawStore,
    name: str,
    seasons: Iterable[int | None],
    *,
    refresh: bool = False,
    client: httpx.Client | None = None,
) -> list[str]:
    """Download release files not yet stored (or all of them with ``refresh``)."""
    have = {r.meta.get("season") for r in store.records(kind(name), ok_only=True)}
    owned = client is None
    client = client or httpx.Client(follow_redirects=True, timeout=120)
    done = []
    try:
        for season in seasons:
            if season in have and not refresh:
                continue
            path = FILES[name].format(season=season)
            url = path if path.startswith("https://") else f"{RELEASES}/{path}"
            resp = client.get(url)
            store.put(
                resp.content,
                kind=kind(name),
                url=url,
                status=resp.status_code,
                meta={"season": season},
            )
            resp.raise_for_status()
            done.append(path)
    finally:
        if owned:
            client.close()
    return done


def fetch_games(store: RawStore, client: httpx.Client | None = None) -> None:
    owned = client is None
    client = client or httpx.Client(follow_redirects=True, timeout=60)
    try:
        resp = client.get(GAMES_CSV_URL)
    finally:
        if owned:
            client.close()
    store.put(resp.content, kind="nflverse_games_csv", url=GAMES_CSV_URL, status=resp.status_code)
    resp.raise_for_status()


def _latest(store: RawStore, k: str) -> dict:
    out = {}
    for rec in store.records(k, ok_only=True):
        out[rec.meta.get("season")] = rec  # newest last
    return out


def load(
    store: RawStore, name: str, seasons: Iterable[int | None], columns: list[str] | None = None
) -> pl.DataFrame:
    """Newest stored copy of each season's file, concatenated (``columns`` only, if given)."""
    latest = _latest(store, kind(name))
    frames = []
    for season in seasons:
        if season not in latest:
            raise FileNotFoundError(f"{name} {season} is not stored; run `filmroom nflverse pull`")
        frames.append(pl.read_parquet(io.BytesIO(store.read(latest[season])), columns=columns))
    return pl.concat(frames, how="diagonal_relaxed")


def games(store: RawStore) -> pl.DataFrame:
    """One row per game: kickoff (UTC) and closing lines, from the newest games.csv."""
    recs = list(store.records("nflverse_games_csv", ok_only=True))
    if not recs:
        raise FileNotFoundError("games.csv is not stored; run `filmroom nflverse pull`")
    return games_frame(store.read(recs[-1]).decode())


def _num(row: dict[str, str], key: str) -> float | None:
    v = row.get(key)
    return float(v) if v not in (None, "", "NA") else None


def games_frame(text: str) -> pl.DataFrame:
    kickoff = {g.game_id: g.kickoff for g in parse_games_csv(text)}
    rows = []
    for r in csv.DictReader(io.StringIO(text)):
        if r["game_id"] not in kickoff:
            continue

        rows.append(
            {
                "game_id": r["game_id"],
                "season": int(r["season"]),
                "week": int(r["week"]),
                "game_type": r["game_type"],
                "away": r["away_team"],
                "home": r["home_team"],
                "kickoff": kickoff[r["game_id"]],
                "spread_line": _num(r, "spread_line"),
                "total_line": _num(r, "total_line"),
                # game-time conditions from Pro-Football-Reference: known only after kickoff
                "roof": r.get("roof") or None,
                "stadium_id": r.get("stadium_id") or None,
                "stadium": r.get("stadium") or None,
                "wind": _num(r, "wind"),
                "temp": _num(r, "temp"),
            }
        )
    return pl.DataFrame(rows).with_columns(pl.col("kickoff").dt.replace_time_zone("UTC"))


def team_games(g: pl.DataFrame) -> pl.DataFrame:
    """One row per team and game: (season, week, team) -> game_id, kickoff, opponent."""
    home = g.select("season", "week", "game_id", "kickoff", team="home", opponent="away")
    away = g.select("season", "week", "game_id", "kickoff", team="away", opponent="home")
    return pl.concat([home, away])


def stamp_stats(stats: pl.DataFrame, g: pl.DataFrame) -> pl.DataFrame:
    """Weekly player stats or snap counts (both carry ``game_id``)."""
    return stats.join(g.select("game_id", "kickoff"), on="game_id", how="inner").with_columns(
        available_at=pl.col("kickoff") + STATS_LAG
    )


def stamp_by_team_week(df: pl.DataFrame, g: pl.DataFrame, lead: timedelta) -> pl.DataFrame:
    """Injury reports and weekly rosters: stamped relative to that team's game that week."""
    tg = team_games(g).select("season", "week", "team", "game_id", "kickoff")
    return df.join(tg, on=["season", "week", "team"], how="inner").with_columns(
        available_at=pl.col("kickoff") - lead
    )


def stamp_lines(g: pl.DataFrame) -> pl.DataFrame:
    return g.with_columns(available_at=pl.col("kickoff"))


def implied_totals(g: pl.DataFrame) -> pl.DataFrame:
    """Per team and game. Positive ``spread_line`` means the home team is favored."""
    home = g.select(
        "game_id",
        "season",
        "week",
        "kickoff",
        "available_at",
        team="home",
        implied=(pl.col("total_line") + pl.col("spread_line")) / 2,
    )
    away = g.select(
        "game_id",
        "season",
        "week",
        "kickoff",
        "available_at",
        team="away",
        implied=(pl.col("total_line") - pl.col("spread_line")) / 2,
    )
    return pl.concat([home, away])


def utc(y: int, m: int, d: int, hh: int = 0, mm: int = 0) -> datetime:
    """Eastern wall-clock time to UTC (for tests and notes)."""
    return datetime(y, m, d, hh, mm, tzinfo=EASTERN).astimezone(UTC)
