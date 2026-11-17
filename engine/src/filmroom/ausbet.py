"""AusSportsBetting's NFL historical odds: opening and closing spreads and totals.

The file (``nfl.xlsx``, from aussportsbetting.com/data) comes from a browser download
by Luis; the site returns 403 to scripts. ``import_file`` keeps each download in the raw
store, append-only, so a weekly refresh adds a version.

Terms (the file's Notes sheet): personal use only; don't make the data available on
another website. It stays in ``../data/raw`` (gitignored), feeds backtests only, and its
numbers never appear in the app.

Sources (Notes sheet): Pinnacle 2014 to Feb 2018, bet365 Sep 2018 to Feb 2025, Betr
from Sep 2025. Betr's quotes are noisier (some alternate lines at lopsided prices, totals
low) and 2025 week 5 has no lines; which line source the held-out run uses is a decision
for before the freeze.

Point in time. The close settles at kickoff; nflverse already has it. The site gives no
fixed time for the open: it is the first price its feed logs once the bookmaker opens
the market (Luis, Nov 17), and the file has no timestamp. It sits about a point from the
close on average and responds less to Monday-night results than to Sunday's, so it is
recorded early in game week (research agent, Nov 17). Stamp, an assumption: public at
noon ET on the Wednesday on or before kickoff (``OPEN_STAMP``). A market posted late
(a line pulled over a QB question) could open after that; ``endpoint dev`` reports a
sensitivity that keeps the open out of Thursday locks.

The rule's weights are fit on closing lines, so an open stands in for the close it
predicts: ``close ~ a + b * open``, fit on 2018-2021 games (lines only; no fantasy
results), for implied totals and spreads (``OpenMap``).
"""

from __future__ import annotations

import io
from dataclasses import dataclass
from datetime import datetime, timedelta
from pathlib import Path

import polars as pl

from filmroom.store import RawStore

KIND = "aussportsbetting_nfl_xlsx"
ET = "America/New_York"
WEDNESDAY = 3  # polars weekday numbers: Monday 1 ... Sunday 7
OPEN_HOUR = 12
OPEN_STAMP = "noon ET on the Wednesday on or before kickoff"

# Full names -> nflverse codes, by franchise (nflverse renames OAK/SD/STL by season)
TEAMS = {
    "Arizona Cardinals": "ARI", "Atlanta Falcons": "ATL", "Baltimore Ravens": "BAL",
    "Buffalo Bills": "BUF", "Carolina Panthers": "CAR", "Chicago Bears": "CHI",
    "Cincinnati Bengals": "CIN", "Cleveland Browns": "CLE", "Dallas Cowboys": "DAL",
    "Denver Broncos": "DEN", "Detroit Lions": "DET", "Green Bay Packers": "GB",
    "Houston Texans": "HOU", "Indianapolis Colts": "IND", "Jacksonville Jaguars": "JAX",
    "Kansas City Chiefs": "KC", "Las Vegas Raiders": "LV", "Oakland Raiders": "LV",
    "Los Angeles Chargers": "LAC", "San Diego Chargers": "LAC", "Los Angeles Rams": "LA",
    "St. Louis Rams": "LA", "Miami Dolphins": "MIA", "Minnesota Vikings": "MIN",
    "New England Patriots": "NE", "New Orleans Saints": "NO", "New York Giants": "NYG",
    "New York Jets": "NYJ", "Philadelphia Eagles": "PHI", "Pittsburgh Steelers": "PIT",
    "San Francisco 49ers": "SF", "Seattle Seahawks": "SEA", "Tampa Bay Buccaneers": "TB",
    "Tennessee Titans": "TEN", "Washington Commanders": "WAS",
    "Washington Football Team": "WAS", "Washington Redskins": "WAS",
}  # fmt: skip
FRANCHISE = {"OAK": "LV", "SD": "LAC", "STL": "LA"}


def import_file(store: RawStore, path: Path) -> str:
    body = path.read_bytes()
    mtime = datetime.fromtimestamp(path.stat().st_mtime).astimezone().isoformat()
    rec = store.put(
        body,
        kind=KIND,
        url="browser download: https://www.aussportsbetting.com/data/",
        status=200,
        meta={"file": path.name, "file_modified": mtime},
    )
    return f"{path.name} ({len(body):,} bytes, modified {mtime}) -> {(rec.sha256 or '')[:12]}"


def read_latest(store: RawStore) -> pl.DataFrame:
    recs = list(store.records(KIND, ok_only=True))
    if not recs:
        raise FileNotFoundError("no AusSportsBetting file stored; run `filmroom ausbet import`")
    return pl.read_excel(io.BytesIO(store.read(recs[-1])), sheet_name="Data", infer_schema_length=0)


def _num(c: str) -> pl.Expr:
    return pl.col(c).cast(pl.Float64, strict=False)


def rows(raw: pl.DataFrame) -> pl.DataFrame:
    """One row per game in the file: ET date, franchise codes, and the lines in
    nflverse's sign (``spread`` positive = home favored)."""
    unknown = set(raw["Home Team"]) | set(raw["Away Team"])
    unknown -= set(TEAMS)
    if unknown:
        raise ValueError(f"unknown team names: {sorted(unknown)}")
    return raw.select(
        date=pl.col("Date").str.slice(0, 10).str.to_date(),
        home=pl.col("Home Team").replace_strict(TEAMS),
        away=pl.col("Away Team").replace_strict(TEAMS),
        spread_open=-_num("Home Line Open"),
        spread_close=-_num("Home Line Close"),
        total_open=_num("Total Score Open"),
        total_close=_num("Total Score Close"),
    )


def match(file_rows: pl.DataFrame, games: pl.DataFrame) -> tuple[pl.DataFrame, int]:
    """File rows matched to nflverse ``game_id`` on the kickoff's ET date and the two
    teams (either way round, lines flipped when home and away are). Rows off by a day
    (late Saturday games, morning international games) match on the next pass. Returns
    the matched rows and how many file rows matched nothing."""
    fr = pl.col
    g = games.select(
        "game_id", "season", "week", "kickoff",
        date=fr("kickoff").dt.convert_time_zone(ET).dt.date(),
        g_home=fr("home").replace(FRANCHISE), g_away=fr("away").replace(FRANCHISE),
    )  # fmt: skip
    f = file_rows.with_row_index("row").with_columns(
        a=pl.min_horizontal("home", "away"), b=pl.max_horizontal("home", "away")
    )
    g = g.with_columns(
        a=pl.min_horizontal("g_home", "g_away"), b=pl.max_horizontal("g_home", "g_away")
    )
    out, left = [], f
    for shift in (0, 1, -1):
        m = left.with_columns(date=fr("date") + timedelta(days=shift)).join(
            g, on=["date", "a", "b"], how="inner"
        )
        out.append(m)
        left = left.join(m.select("row"), on="row", how="anti")
    m = pl.concat(out).unique("game_id", keep="first")
    flip = fr("home") != fr("g_home")
    m = m.with_columns(
        spread_open=pl.when(flip).then(-fr("spread_open")).otherwise(fr("spread_open")),
        spread_close=pl.when(flip).then(-fr("spread_close")).otherwise(fr("spread_close")),
    )
    cols = ["game_id", "season", "week", "kickoff", "spread_open", "spread_close",
            "total_open", "total_close"]  # fmt: skip
    return m.select(cols), left.height


def open_stamp(kickoff: pl.Expr) -> pl.Expr:
    """Noon ET on the Wednesday on or before the kickoff's ET date, in UTC."""
    k = kickoff.dt.convert_time_zone(ET)
    back = (k.dt.weekday() - WEDNESDAY) % 7
    day = k.dt.date() - pl.duration(days=back)
    return (
        (day.cast(pl.Datetime("us")) + timedelta(hours=OPEN_HOUR))
        .dt.replace_time_zone(ET)
        .dt.convert_time_zone("UTC")
    )


@dataclass(frozen=True)
class OpenMap:
    """close ~ a + b * open, per line (team implied total, team spread)."""

    implied: tuple[float, float]
    spread: tuple[float, float]
    n: int

    def __str__(self) -> str:
        (ai, bi), (as_, bs) = self.implied, self.spread
        return (
            f"implied close = {ai:+.2f} + {bi:.3f} x open; spread close = {as_:+.2f} + "
            f"{bs:.3f} x open ({self.n} team-games)"
        )


def team_opens(matched: pl.DataFrame, games: pl.DataFrame) -> pl.DataFrame:
    """One row per team and game: the open (implied total and spread, positive =
    favored), nflverse's close, and ``open_at``."""
    g = games.select("game_id", "home", "away", "spread_line", "total_line")
    m = matched.join(g, on="game_id")
    keep = ["game_id", "season", "week", "kickoff", "total_open", "total_line"]
    home = m.select(*keep, team="home", opponent="away", s_open="spread_open",
                    s_close="spread_line")  # fmt: skip
    away = m.select(*keep, team="away", opponent="home", s_open=-pl.col("spread_open"),
                    s_close=-pl.col("spread_line"))  # fmt: skip
    return pl.concat([home, away]).select(
        "game_id", "season", "week", "team", "opponent",
        implied_open=(pl.col("total_open") + pl.col("s_open")) / 2,
        spread_open="s_open",
        implied_close=(pl.col("total_line") + pl.col("s_close")) / 2,
        spread_close="s_close",
        open_at=open_stamp(pl.col("kickoff")),
    )  # fmt: skip


def _line(df: pl.DataFrame, x: str, y: str) -> tuple[float, float]:
    d = df.drop_nulls([x, y])
    b = d.select(pl.cov(x, y) / pl.col(x).var()).item()
    a = d[y].mean() - b * d[x].mean()
    return float(a), float(b)


def fit_open_map(t: pl.DataFrame, seasons) -> OpenMap:
    d = t.filter(pl.col("season").is_in(list(seasons)))
    return OpenMap(
        _line(d, "implied_open", "implied_close"),
        _line(d, "spread_open", "spread_close"),
        d.drop_nulls(["implied_open", "implied_close"]).height,
    )


def expected_close(t: pl.DataFrame, om: OpenMap) -> pl.DataFrame:
    """``implied_open``, ``spread_open`` and ``opp_implied_open`` as the close each
    predicts (``OpenMap``), per team and game, with ``open_at``."""
    (ai, bi), (as_, bs) = om.implied, om.spread
    t = t.with_columns(
        implied_open=ai + bi * pl.col("implied_open"), spread_open=as_ + bs * pl.col("spread_open")
    )
    opp = t.select("game_id", team="opponent", opp_implied_open="implied_open")
    return t.join(opp, on=["game_id", "team"], how="left").select(
        "game_id", "team", "implied_open", "spread_open", "opp_implied_open", "open_at"
    )
