"""FantasyPros weekly expert consensus rankings (ECR), from DynastyProcess's archive.

DynastyProcess (github.com/dynastyprocess/data) keeps every scrape of FantasyPros'
ranking pages in ``db_fpecr.parquet``, with a ``scrape_date``, and maps FantasyPros IDs
to ESPN IDs in ``db_playerids.csv``. Weekly position pages (``ecr_type`` "wp") exist
from 2020; 2022-2023 were scraped on Fridays.

Stamping: the scrape time of day is unknown, so a scrape counts as public at the end
of its day (UTC), and only for players whose lock comes after that. A Friday scrape
therefore never reaches Thursday-night players. Sunday and Monday scrapes are dropped,
because it's unclear whether those pages still show the week being played.
"""

from __future__ import annotations

import io
from datetime import timedelta

import httpx
import polars as pl

from filmroom.store import RawStore

BASE = "https://github.com/dynastyprocess/data/raw/master/files/"
FILES = {"fpecr": "db_fpecr.parquet", "playerids": "db_playerids.csv"}
PAGES = {"weekly-qb": "QB", "weekly-rb": "RB", "weekly-wr": "WR", "weekly-te": "TE"}
SUNDAY, MONDAY = 7, 1  # polars weekday numbers
END_OF_DAY = timedelta(days=1)


def kind(name: str) -> str:
    return f"dynastyprocess_{name}"


def fetch(store: RawStore, client: httpx.Client | None = None) -> list[str]:
    owned = client is None
    client = client or httpx.Client(follow_redirects=True, timeout=180)
    done = []
    try:
        for name, file in FILES.items():
            resp = client.get(BASE + file)
            store.put(resp.content, kind=kind(name), url=BASE + file, status=resp.status_code)
            resp.raise_for_status()
            done.append(f"{file} ({len(resp.content):,} bytes)")
    finally:
        if owned:
            client.close()
    return done


def _latest(store: RawStore, name: str) -> bytes:
    recs = list(store.records(kind(name), ok_only=True))
    if not recs:
        raise FileNotFoundError(f"{FILES[name]} is not stored; run `filmroom fantasypros pull`")
    return store.read(recs[-1])


def weekly(ecr: pl.DataFrame, ids: pl.DataFrame, games: pl.DataFrame) -> pl.DataFrame:
    """One row per ESPN player and NFL week: position rank ``ecr`` and ``available_at``.

    ``ecr`` is db_fpecr, ``ids`` is db_playerids (string columns), ``games`` is
    ``nflverse.games``. Each scrape is assigned to the week of the first regular-season
    game kicking off after it; the latest scrape per player and week wins.
    """
    w = (
        ecr.filter((pl.col("ecr_type") == "wp") & pl.col("page_type").is_in(list(PAGES)))
        .with_columns(day=pl.col("scrape_date").cast(pl.String).str.to_date())
        .filter(~pl.col("day").dt.weekday().is_in([SUNDAY, MONDAY]))
        .with_columns(
            fp_id=pl.col("id").cast(pl.String),
            position=pl.col("page_type").replace_strict(PAGES),
            available_at=(pl.col("day").cast(pl.Datetime("us")) + END_OF_DAY).dt.replace_time_zone(
                "UTC"
            ),
        )
        .select("fp_id", "position", "ecr", "available_at")
    )  # fmt: skip
    m = (
        ids.select(fp_id="fantasypros_id", espn_id=pl.col("espn_id").cast(pl.Int64, strict=False))
        .drop_nulls()
        .unique("fp_id", keep="first")
    )
    reg = (
        games.filter(pl.col("game_type") == "REG")
        .select("season", "week", "kickoff")
        .with_columns(pl.col("kickoff").dt.cast_time_unit("us"))
        .sort("kickoff")
    )
    return (
        w.join(m, on="fp_id")
        .sort("available_at")
        .join_asof(reg, left_on="available_at", right_on="kickoff", strategy="forward")
        .drop_nulls(["season", "week"])
        .sort("available_at")
        .unique(["season", "week", "espn_id"], keep="last")
        .select("season", "week", "espn_id", "position", "ecr", "available_at")
    )


def load_weekly(store: RawStore, games: pl.DataFrame) -> pl.DataFrame:
    ecr = pl.read_parquet(io.BytesIO(_latest(store, "fpecr")))
    ids = pl.read_csv(io.BytesIO(_latest(store, "playerids")), infer_schema_length=0)
    return weekly(ecr, ids, games)
