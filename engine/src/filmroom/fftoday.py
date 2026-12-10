"""FFToday's weekly projections: a second forecaster's stat line, scored as ESPN PPR.

fftoday.com serves each past week's projections at ``/rankings/playerwkproj.php?Season=
&GameWeek=&PosID=&LeagueID=``, 50 players a page (``cur_page=1`` is the second page).
Luis found them on Dec 10 (docs/research.md, "FFToday's weekly projections (Dec 10)").

What the numbers are. FFToday's own projections, not ESPN's: in 2026 week 12, RBs were 1.67
points from ESPN's last pre-kickoff number on average. The stat lines are the same in every
FFToday league; only the points column changes. FFToday's "PPR" preset scores a passing yard
at 0.05, ESPN at 0.04, so points are recomputed here from the stat line in ESPN's PPR scoring
(``ESPN_PPR``). FFToday projects no fumbles and no two-point conversions, so those are left
out. The format changes by era: whole numbers and yards in 5s through 2018, then exact yards
with whole TDs through 2022, then TDs to one decimal.

Point in time. A page has no stamp. Wayback captures taken hours to days before kickoff
(2018, 2021, 2026) match today's pages stat line for stat line, except a few players
updated on late news. So the archive keeps FFToday's last number before the games, with no
edits afterwards. That last number stands in for the one at the player's lock
(``ALLOWANCE``), as ESPN's stored projection does. At an earlier lock in a pair (a Thursday
partner) it is unknown.

Players carry names, not ids. A page's team is the player's team that week, written with
today's code (2018's Raiders are "LV"). Rows map to ESPN ids by name within the week
(``match``).

Terms. robots.txt holds only comments (no rules, no crawl delay). There is no terms page,
and the footer reads "All rights reserved", so this is private research only: pages stay
in ``data/raw``, never in the app. The crawler checks robots.txt, asks for one page at a
time at least 5 seconds apart, and stops on 403 or 429.
"""

from __future__ import annotations

import html
import re
import time
import unicodedata
import urllib.robotparser
from collections import deque
from collections.abc import Callable, Iterable, Sequence

import httpx
import polars as pl

from filmroom.fp_sunday import _get
from filmroom.pit import LOCK_BEFORE_KICKOFF, Allowance
from filmroom.store import RawStore, Record

SITE = "https://www.fftoday.com"
PATH = "/rankings/playerwkproj.php"
POS_IDS = {"QB": 10, "RB": 20, "WR": 30, "TE": 40}
TITLES = {"Quarterback": "QB", "Running Back": "RB", "Wide Receiver": "WR", "Tight End": "TE"}
# FFToday's public "FFToday PPR" scoring. The stat lines are the same in every league
# (checked Dec 10 against Luis's own league, 50 of 50 RBs); points are recomputed anyway.
LEAGUE = 107644
KIND = "fftoday_weekly"
CRAWL_DELAY = 5.0
USER_AGENT = "film-room"
STOP = (403, 429)

# Column (group, name) -> stat, and ESPN's default PPR scoring per unit of each.
STATS = {
    ("Passing", "Yard"): "pass_yds",
    ("Passing", "TD"): "pass_td",
    ("Passing", "INT"): "pass_int",
    ("Rushing", "Yard"): "rush_yds",
    ("Rushing", "TD"): "rush_td",
    ("Receiving", "Rec"): "rec",
    ("Receiving", "Yard"): "rec_yds",
    ("Receiving", "TD"): "rec_td",
}
ESPN_PPR = {
    "pass_yds": 0.04,
    "pass_td": 4.0,
    "pass_int": -2.0,
    "rush_yds": 0.1,
    "rush_td": 6.0,
    "rec": 1.0,
    "rec_yds": 0.1,
    "rec_td": 6.0,
}
TD_STATS = ("pass_td", "rush_td", "rec_td")

ALLOWANCE = Allowance(
    LOCK_BEFORE_KICKOFF,
    "FFToday's archived projection is its last before the games (no stamp); it stands in "
    "for the one at the lock, as ESPN's stored projection does",
)

Page = tuple[int, int, str, int]  # season, week, position, page (0 = the first)


def url(position: str, season: int, week: int, page: int = 0) -> str:
    u = f"{SITE}{PATH}?Season={season}&GameWeek={week}&PosID={POS_IDS[position]}&LeagueID={LEAGUE}"
    return u + (f"&cur_page={page}" if page else "")


def pages_for(
    games: pl.DataFrame, seasons: Iterable[int], positions: Sequence[str] = tuple(POS_IDS)
) -> list[tuple[int, int, str]]:
    """The first page of every (season, week, position) in ``games``'s regular seasons."""
    weeks = (
        games.filter((pl.col("game_type") == "REG") & pl.col("season").is_in(list(seasons)))
        .select("season", "week")
        .unique()
        .sort("season", "week")
    )
    return [(s, w, p) for s, w in weeks.iter_rows() for p in positions]


def _latest(store: RawStore) -> dict[Page, Record]:
    out: dict[Page, Record] = {}
    for rec in store.records(KIND, ok_only=True):
        m = rec.meta
        out[(m["season"], m["week"], m["position"], m["page"])] = rec
    return out


def stored(store: RawStore) -> set[Page]:
    return set(_latest(store))


def has_next(body: bytes, page: int) -> bool:
    """Whether the page links to the one after it."""
    return f"cur_page={page + 1}".encode() in body


def check_robots(client: httpx.Client, sample: Sequence[Page]) -> float:
    """Read robots.txt; refuse if any sampled page is disallowed. Returns the delay."""
    resp = client.get(f"{SITE}/robots.txt")
    resp.raise_for_status()
    rp = urllib.robotparser.RobotFileParser()
    rp.parse(resp.text.splitlines())
    for s, w, p, pg in sample:
        if not rp.can_fetch(USER_AGENT, url(p, s, w, pg)):
            raise PermissionError(f"robots.txt disallows {url(p, s, w, pg)}")
    return max(CRAWL_DELAY, float(rp.crawl_delay(USER_AGENT) or 0.0))


def fetch(
    store: RawStore,
    pages: Sequence[tuple[int, int, str]],
    *,
    client: httpx.Client | None = None,
    sleep: Callable[[float], None] = time.sleep,
    clock: Callable[[], float] = time.monotonic,
    progress: Callable[[str], None] | None = None,
) -> int:
    """Store every page of each (season, week, position) not yet stored, following each
    page's link to the next (resumable: a stored page is read back for its link).
    Requests start at least the crawl delay apart; stops on 403/429."""
    have = _latest(store)
    queue: deque[Page] = deque((s, w, p, 0) for s, w, p in pages)
    owned = client is None
    n = 0
    wait: float | None = None
    last = 0.0
    try:
        while queue:
            key = queue.popleft()
            season, week, pos, page = key
            if key in have:
                body = store.read(have[key])
            else:
                if client is None:
                    client = httpx.Client(
                        timeout=60, follow_redirects=True, headers={"User-Agent": USER_AGENT}
                    )
                if wait is None:
                    wait = check_robots(client, [key])
                    last = clock()
                gap = wait - (clock() - last)
                if gap > 0:
                    sleep(gap)
                u = url(pos, season, week, page)
                resp = _get(client, u, sleep)
                last = clock()
                store.put(
                    resp.content,
                    kind=KIND,
                    url=u,
                    status=resp.status_code,
                    meta={"season": season, "week": week, "position": pos, "page": page},
                )
                if resp.status_code in STOP:
                    raise RuntimeError(f"{resp.status_code} on {u}; stopped after {n} pages")
                if progress:
                    progress(f"{season} wk{week:>2} {pos} p{page + 1} {resp.status_code}")
                if resp.status_code != 200:
                    continue
                n += 1
                body = resp.content
            if has_next(body, page):
                queue.appendleft((season, week, pos, page + 1))
    finally:
        if owned and client is not None:
            client.close()
    return n


def _text(s: str) -> str:
    return (
        re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s))).replace("\xa0", " ").strip()
    )


_HEAD = re.compile(
    r"<TR class='tablehdr'>(.*?)</TR>\s*<TR class='tableclmhdr'>(.*?)</TR>", re.S | re.I
)
_TITLE = re.compile(r"<title>\s*([A-Za-z ]+?) Projections: (\d{4}) Week (\d+)", re.I)
_TD = re.compile(r"<TD([^>]*)>(.*?)</TD>", re.S | re.I)
_TR = re.compile(r"<tr[^>]*>(.*?)</tr>", re.S | re.I)
_TEAM = re.compile(r"^[A-Z]{2,3}$")


def columns(body: str) -> list[tuple[str, str]]:
    """The table's columns as (group, name): ("Receiving", "Yard"), ("", "Player")."""
    m = _HEAD.search(body)
    if not m:
        raise ValueError("no projections table on the page")
    groups: list[str] = []
    for attrs, cell in _TD.findall(m.group(1)):
        span = re.search(r"COLSPAN=['\"]?(\d+)", attrs, re.I)
        groups += [_text(cell)] * (int(span.group(1)) if span else 1)
    names = [_text(c).split(" Sort")[0].strip() for _, c in _TD.findall(m.group(2))]
    if len(groups) != len(names) or names[:4] != ["Chg", "Player", "Team", "Opp"]:
        raise ValueError(f"unexpected columns: {names}")
    return list(zip(groups, names, strict=True))


def page_rows(body: bytes, season: int, week: int, position: str) -> list[dict]:
    """One row per projected player, each with ``fft_pts``: the stat line in ESPN PPR
    points. Refuses a page whose own season, week or position isn't the one asked for."""
    t = body.decode("latin-1")
    m = _TITLE.search(t)
    got = (TITLES.get(m.group(1)), int(m.group(2)), int(m.group(3))) if m else None
    if got != (position, season, week):
        raise ValueError(f"page is {got}, asked for {(position, season, week)}")
    cols = columns(t)
    head = _HEAD.search(t)
    assert head is not None  # columns() found it
    stats = {i: STATS[c] for i, c in enumerate(cols) if c in STATS}
    rows = []
    for tr in _TR.findall(t[head.end() :]):
        cells = [_text(c) for _, c in _TD.findall(tr)]
        if len(cells) != len(cols) or not _TEAM.match(cells[2]):
            continue
        try:
            vals = {s: float(cells[i].replace(",", "")) for i, s in stats.items()}
            listed = float(cells[-1])
        except ValueError:
            continue
        line = {s: vals.get(s, 0.0) for s in ESPN_PPR}
        rows.append(
            {
                "season": season,
                "week": week,
                "position": position,
                "name": cells[1],
                "fft_team": cells[2],
                "opp": cells[3].lstrip("@"),
                **line,
                "fft_listed": listed,
                "fft_pts": sum(ESPN_PPR[s] * v for s, v in line.items()),
            }
        )
    return rows


SCHEMA = {
    "season": pl.Int32,
    "week": pl.Int64,
    "position": pl.String,
    "name": pl.String,
    "fft_team": pl.String,
    "opp": pl.String,
    **{s: pl.Float64 for s in ESPN_PPR},
    "fft_listed": pl.Float64,
    "fft_pts": pl.Float64,
}


def projections(store: RawStore) -> tuple[pl.DataFrame, list[str]]:
    """Every stored page's rows (the newest copy of each page wins), and the pages that
    couldn't be read, with why."""
    rows, bad = [], []
    for (season, week, pos, page), rec in sorted(_latest(store).items()):
        try:
            rows += page_rows(store.read(rec), season, week, pos)
        except ValueError as e:
            bad.append(f"{season} wk{week} {pos} p{page + 1}: {e}")
    return pl.DataFrame(rows, schema=SCHEMA), bad


# FFToday writes each franchise with today's code; nflverse with the code of that season.
def nflverse_team(team: pl.Expr, season: pl.Expr) -> pl.Expr:
    return (
        pl.when((team == "LV") & (season < 2020))
        .then(pl.lit("OAK"))
        .otherwise(team.replace({"LAR": "LA", "JAC": "JAX", "WSH": "WAS"}))
    )


_SUFFIX = r"\s+(jr|sr|ii|iii|iv|v)$"
# Players listed under another name on one side (normalized names; FFToday's and ESPN's
# both map to the right-hand one). Found Dec 10 by pairing unmatched rows with unmatched
# players on the same team, position and week; that pairing reads no results.
RENAMES = {
    "robbie chosen": "robby anderson",  # FFToday uses his later name on every season's pages
    "robbie anderson": "robby anderson",
    "deonte harty": "deonte harris",
    "olabisi johnson": "bisi johnson",
}


def norm_name(name: pl.Expr) -> pl.Expr:
    """Lowercase letters and spaces only, without a Jr./III suffix: "D.J. Moore" and
    "DJ Moore" agree, as do "Amon-Ra St. Brown" and "Amon-Ra St Brown"."""
    return (
        name.map_elements(
            lambda s: unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode(),
            return_dtype=pl.String,
        )
        .str.to_lowercase()
        .str.replace_all(r"[.'’]", "")
        .str.replace_all(r"[^a-z]+", " ")
        .str.strip_chars()
        .str.replace(_SUFFIX, "")
        .replace(RENAMES)
    )


def _initial_last(nm: pl.Expr) -> pl.Expr:
    parts = nm.str.split(" ")
    return parts.list.first().str.slice(0, 1) + " " + parts.list.last()


def _one_to_one(j: pl.DataFrame) -> pl.DataFrame:
    """Candidate pairs (row, season, week, espn_id) where neither side has another."""
    return j.filter((pl.len().over("row") == 1) & (pl.len().over("season", "week", "espn_id") == 1))


def match(fft: pl.DataFrame, players: pl.DataFrame) -> pl.DataFrame:
    """``fft`` with ``team`` (nflverse code), ``espn_id`` (null when unmatched) and ``how``.
    ``players`` is ESPN's player-weeks: season, week, espn_id, name, team (nflverse code),
    position. Every match is within one week and one team, one row to one player:

    1. ``name``: the same normalized name ("D.J. Moore" = "DJ Moore").
    2. ``initial``: for rows and players still unmatched, the same position, first initial
       and last name ("Gabe Davis" = "Gabriel Davis"). A player listed on two pages (Taysom
       Hill, QB and TE) matches here, to the row on his ESPN position's page.
    """
    f = fft.with_row_index("row").with_columns(
        nm=norm_name(pl.col("name")),
        team=nflverse_team(pl.col("fft_team"), pl.col("season")),
    )
    p = players.select(
        pl.col("season").cast(pl.Int32),
        pl.col("week").cast(pl.Int64),
        pl.col("espn_id").cast(pl.Int64),
        "team",
        "position",
        nm=norm_name(pl.col("name")),
    ).unique(["season", "week", "espn_id"])
    wk = ["season", "week"]
    on = [*wk, "team", "nm"]
    first = _one_to_one(f.select("row", *on).join(p.select(*on, "espn_id"), on=on)).select(
        "row", *wk, "espn_id", how=pl.lit("name")
    )
    on = [*wk, "team", "position", "k"]
    rest = f.join(first, on="row", how="anti").select(
        "row", *on[:-1], k=_initial_last(pl.col("nm"))
    )
    left = p.join(first, on=[*wk, "espn_id"], how="anti").select(
        *on[:-1], "espn_id", k=_initial_last(pl.col("nm"))
    )
    second = _one_to_one(rest.join(left, on=on)).select(
        "row", *wk, "espn_id", how=pl.lit("initial")
    )
    ids = pl.concat([first, second]).select("row", "espn_id", "how")
    return f.join(ids, on="row", how="left").drop("row", "nm")
