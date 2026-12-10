"""FantasyPros' own past weekly rankings: the Sunday consensus archive.

fantasypros.com serves each past week's expert consensus (ECR) at
``/nfl/rankings/{page}.php?year=&week=`` (docs/edge-research.md §1.3). The page embeds the
consensus as JSON (``var ecrData = {...}``) with one page-level stamp,
``last_updated_ts``. For most weeks that is about 12:40-1:00 PM ET on Sunday, the
snapshot FantasyPros grades its experts on. Some pages were last updated after the week's
games (2018 week 1 D/ST was updated the next Sunday); the stamp rule below makes those
unknown at every lock rather than dropping them by hand.

Terms. Luis read FantasyPros' terms on Nov 17 (DESIGN.md, Data rules): reading and
storing the past weekly ranking pages is allowed. robots.txt allows ``/nfl/rankings/``
with a 5-second crawl delay and disallows ``/api/``, ``/json/``, ``/ajax/``. The crawler
checks robots.txt before it starts, asks only for the HTML ranking pages, one at a time,
at least the crawl delay apart, and stops on 403 or 429.

Point in time:

- Ranks (``rank_ecr``, ``rank_ave``, ``rank_std``) and ``r2p_pts`` are the page's as of its
  stamp. Team, opponent, kickoff and game status on the page are the player's *current*
  ones (a 2022 page lists Cooper Kupp on SEA), so they are never used.
- A page is public at its stamp. It is used at a lock up to 60 minutes before the stamp
  (``ALLOWANCE``), the same allowance ESPN's kickoff-stamped projection gets. Thursday,
  Saturday and morning international players lock before a Sunday stamp, so their
  consensus is unknown.

Players map to ESPN through DynastyProcess's db_playerids (``fantasypros_id`` →
``espn_id``); a D/ST maps through its team to ESPN's D/ST id, -(16000 + proTeamId).

Live (Nov 28): the tick reads this week's QB, RB, WR and TE pages at each Sunday lock
(``read_now``), and the writer turns the newest into the rule's ``fp_gap`` (``gaps``), with
ESPN's default-league projections from the same lock as the points scale. A page read at
11:45 AM ET is stamped then or earlier, so it counts at the noon lock as the backtest's
~1 PM page did (stamp - 60 min). Before Sunday's first lock the gap is unknown and adds 0.
"""

from __future__ import annotations

import json
import time
import urllib.robotparser
from collections.abc import Callable, Iterable, Sequence
from datetime import UTC, datetime

import httpx
import polars as pl

from filmroom.espn.defaults import PRO_TEAMS
from filmroom.pit import LOCK_BEFORE_KICKOFF, Allowance
from filmroom.schedule import EASTERN
from filmroom.store import RawStore

SITE = "https://www.fantasypros.com"
PAGES = {"QB": "qb", "RB": "ppr-rb", "WR": "ppr-wr", "TE": "ppr-te", "K": "k", "D/ST": "dst"}
LIVE_POSITIONS = ("QB", "RB", "WR", "TE")  # the frozen rule's fp_gap positions
PAGE_POSITION = {"QB": "QB", "RB": "RB", "WR": "WR", "TE": "TE", "K": "K", "DST": "D/ST"}
KIND = "fantasypros_weekly"
# Mid-week copies (Dec 10): saved at Thursday, Friday and Saturday locks for a future
# fallback fit (docs/research.md, "Where accuracy could still come from"). A separate kind,
# so ``week_pages`` and the writer never read them as the Sunday page.
MIDWEEK_KIND = "fantasypros_weekly_midweek"
CRAWL_DELAY = 5.0  # robots.txt, read Nov 17
USER_AGENT = "film-room"
STOP = (403, 429)
MARKER = "var ecrData = "
DST_ID_BASE = 16000
# FantasyPros team codes that differ from the ones ESPN's PRO_TEAMS map uses
TEAM_ALIASES = {"JAC": "JAX", "LAR": "LA", "OAK": "LV", "SD": "LAC", "STL": "LA", "WSH": "WAS"}

ALLOWANCE = Allowance(
    LOCK_BEFORE_KICKOFF,
    "FantasyPros' page is stamped at its last update (about 1 PM ET Sunday); it is used "
    "at a lock up to 60 minutes before that, as ESPN's kickoff-stamped projection is",
)


def url(position: str, season: int, week: int) -> str:
    return f"{SITE}/nfl/rankings/{PAGES[position]}.php?year={season}&week={week}"


def pages_for(
    games: pl.DataFrame, seasons: Iterable[int], positions: Sequence[str] = tuple(PAGES)
) -> list[tuple[int, int, str]]:
    """Every (season, week, position) page for the regular-season weeks in ``games``."""
    weeks = (
        games.filter((pl.col("game_type") == "REG") & pl.col("season").is_in(list(seasons)))
        .select("season", "week")
        .unique()
        .sort("season", "week")
    )
    return [(s, w, p) for s, w in weeks.iter_rows() for p in positions]


def stored(store: RawStore) -> set[tuple[int, int, str]]:
    return {
        (r.meta["season"], r.meta["week"], r.meta["position"])
        for r in store.records(KIND, ok_only=True)
    }


def unreadable(store: RawStore) -> set[tuple[int, int, str]]:
    """Pages whose newest stored copy can't be read (empty, or no rankings)."""
    latest = {}
    for rec in store.records(KIND, ok_only=True):
        latest[(rec.meta["season"], rec.meta["week"], rec.meta["position"])] = rec
    bad = set()
    for (season, week, pos), rec in latest.items():
        try:
            page_rows(parse(store.read(rec)), season, week, pos)
        except (ValueError, KeyError):
            bad.add((season, week, pos))
    return bad


def check_robots(client: httpx.Client, pages: list[tuple[int, int, str]]) -> float:
    """Read robots.txt; refuse if any page is disallowed. Returns the delay to keep."""
    resp = client.get(f"{SITE}/robots.txt")
    resp.raise_for_status()
    rp = urllib.robotparser.RobotFileParser()
    rp.parse(resp.text.splitlines())
    for s, w, p in pages[:1] + pages[-1:]:
        if not rp.can_fetch(USER_AGENT, url(p, s, w)):
            raise PermissionError(f"robots.txt disallows {url(p, s, w)}")
    return max(CRAWL_DELAY, float(rp.crawl_delay(USER_AGENT) or 0.0))


def fetch(
    store: RawStore,
    pages: Sequence[tuple[int, int, str]],
    *,
    client: httpx.Client | None = None,
    delay: float | None = None,
    sleep: Callable[[float], None] = time.sleep,
    clock: Callable[[], float] = time.monotonic,
    progress: Callable[[str], None] | None = None,
    refetch: Iterable[tuple[int, int, str]] = (),
    kind: str = KIND,
) -> int:
    """Store each page not yet stored (resumable), plus any in ``refetch`` (a new copy;
    the newest wins). Requests start at least ``delay`` seconds apart (the robots.txt
    crawl delay unless given). Stops on 403/429. ``kind`` is the store's record kind."""
    again = set(refetch)
    have = stored(store) - again
    todo = [pg for pg in pages if pg not in have]
    if not todo:
        return 0
    owned = client is None
    client = client or httpx.Client(
        timeout=60, follow_redirects=True, headers={"User-Agent": USER_AGENT}
    )
    n = 0
    try:
        wait = check_robots(client, todo) if delay is None else delay
        last = clock()  # the robots.txt request counts
        for season, week, pos in todo:
            gap = wait - (clock() - last)
            if gap > 0:
                sleep(gap)
            last = clock()
            u = url(pos, season, week)
            resp = _get(client, u, sleep)
            last = clock()
            store.put(
                resp.content,
                kind=kind,
                url=u,
                status=resp.status_code,
                meta={"season": season, "week": week, "position": pos},
            )
            if resp.status_code in STOP:
                raise RuntimeError(f"{resp.status_code} on {u}; stopped after {n} pages")
            if resp.status_code == 200:
                n += 1
            if progress:
                progress(f"{season} wk{week:>2} {pos:4} {resp.status_code}")
    finally:
        if owned:
            client.close()
    return n


RETRIES = (30.0, 120.0, 300.0)  # seconds to wait before each retry of a dropped request


def _get(client: httpx.Client, u: str, sleep: Callable[[float], None]) -> httpx.Response:
    """GET with a few slow retries on dropped connections and timeouts (never on an HTTP
    status: 403/429 stop the crawl)."""
    for wait in (*RETRIES, None):
        try:
            return client.get(u)
        except httpx.TransportError:
            if wait is None:
                raise
            sleep(wait)
    raise AssertionError("unreachable")


def parse(body: bytes) -> dict:
    """The page's ``ecrData`` object."""
    text = body.decode("utf-8", errors="replace")
    i = text.find(MARKER)
    if i < 0:
        raise ValueError("no ecrData on the page")
    obj, _ = json.JSONDecoder().raw_decode(text, i + len(MARKER))
    if not isinstance(obj, dict):
        raise ValueError(f"ecrData is a {type(obj).__name__} of {len(obj)}: no rankings")
    return obj


def _float(x: object) -> float | None:
    try:
        return float(x)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        return None


def page_rows(data: dict, season: int, week: int, position: str) -> list[dict]:
    """One row per ranked player. Refuses a page whose own year, week or position doesn't
    match the request (a redirect to another week would otherwise slip in)."""
    got = (int(data["year"]), int(data["week"]), PAGE_POSITION.get(str(data["position_id"])))
    if got != (season, week, position):
        raise ValueError(f"asked for {season} wk{week} {position}, page is {got}")
    if not data.get("players"):
        # 15 pages in 2020-2021 came back 200 with no players and no experts at all
        # (``last_updated`` "1/01"); the same weeks' other positions were fine
        raise ValueError(f"no players on the page (count {data.get('count')}); refetch it")
    ts = data.get("last_updated_ts")
    stamp = datetime.fromtimestamp(int(ts), UTC) if ts else None
    return [
        {
            "season": season,
            "week": week,
            "position": position,
            "fp_id": str(p["player_id"]),
            "name": p.get("player_name"),
            "team_now": p.get("player_team_id"),
            "rank_ecr": int(p["rank_ecr"]),
            "rank_ave": _float(p.get("rank_ave")),
            "rank_std": _float(p.get("rank_std")),
            "r2p_pts": _float(p.get("r2p_pts")),
            "experts": int(data.get("total_experts") or 0),
            "fp_stamp": stamp,
        }
        for p in data["players"]
        if p.get("rank_ecr") is not None
    ]


SCHEMA = {
    "season": pl.Int32,
    "week": pl.Int64,
    "position": pl.String,
    "fp_id": pl.String,
    "name": pl.String,
    "team_now": pl.String,
    "rank_ecr": pl.Int64,
    "rank_ave": pl.Float64,
    "rank_std": pl.Float64,
    "r2p_pts": pl.Float64,
    "experts": pl.Int64,
    "fp_stamp": pl.Datetime("us", "UTC"),
}


def ranks(store: RawStore) -> tuple[pl.DataFrame, list[str]]:
    """Every stored page's rows (the newest copy of each page wins), and the pages that
    couldn't be read, with why."""
    latest = {}
    for rec in store.records(KIND, ok_only=True):
        latest[(rec.meta["season"], rec.meta["week"], rec.meta["position"])] = rec
    rows, bad = [], []
    for (season, week, pos), rec in sorted(latest.items()):
        try:
            rows += page_rows(parse(store.read(rec)), season, week, pos)
        except (ValueError, KeyError) as e:
            bad.append(f"{season} wk{week} {pos}: {e}")
    return pl.DataFrame(rows, schema=SCHEMA), bad


def _dst_espn_id() -> pl.Expr:
    code = pl.col("team_now").replace(TEAM_ALIASES)
    pro = {team: pid for pid, team in PRO_TEAMS.items()}
    return -(code.replace_strict(pro, default=None, return_dtype=pl.Int64) + DST_ID_BASE)


def with_espn_ids(r: pl.DataFrame, ids: pl.DataFrame) -> pl.DataFrame:
    """``espn_id`` per row (null when unmapped). ``ids`` is db_playerids (string columns)."""
    m = (
        ids.select(fp_id="fantasypros_id", espn_map=pl.col("espn_id").cast(pl.Int64, strict=False))
        .drop_nulls()
        .unique("fp_id", keep="none")  # an FP id with two ESPN ids is ambiguous: unmapped
    )
    return (
        r.join(m, on="fp_id", how="left")
        .with_columns(
            espn_id=pl.when(pl.col("position") == "D/ST")
            .then(_dst_espn_id())
            .otherwise(pl.col("espn_map"))
        )
        .drop("espn_map")
    )


def is_sunday(lock: datetime) -> bool:
    """A lock on Sunday, Eastern time: the tick reads this week's pages at each one."""
    return lock.astimezone(EASTERN).weekday() == 6


def read_now(
    store: RawStore,
    season: int,
    week: int,
    *,
    client: httpx.Client | None = None,
    sleep: Callable[[float], None] = time.sleep,
    clock: Callable[[], float] = time.monotonic,
) -> int:
    """This week's QB, RB, WR and TE pages as they stand now, a new copy of each (the newest
    wins). The archive's manners: robots.txt first, the crawl delay apart, stop on 403/429."""
    pages = [(season, week, p) for p in LIVE_POSITIONS]
    return fetch(store, pages, client=client, sleep=sleep, clock=clock, refetch=pages)


def is_midweek(lock: datetime) -> bool:
    """A lock on Thursday, Friday or Saturday, Eastern time: the tick saves a mid-week copy."""
    return lock.astimezone(EASTERN).weekday() in (3, 4, 5)


def read_midweek(
    store: RawStore,
    season: int,
    week: int,
    *,
    client: httpx.Client | None = None,
    sleep: Callable[[float], None] = time.sleep,
    clock: Callable[[], float] = time.monotonic,
) -> int:
    """``read_now``, stored as a mid-week copy (``MIDWEEK_KIND``) that the live rule doesn't
    read. Collected so a Thursday-lock fallback can be fit later; nothing uses it yet."""
    pages = [(season, week, p) for p in LIVE_POSITIONS]
    return fetch(
        store, pages, client=client, sleep=sleep, clock=clock, refetch=pages, kind=MIDWEEK_KIND
    )


def week_pages(store: RawStore, season: int, week: int) -> tuple[pl.DataFrame, list[str]]:
    """This week's newest stored page per position, as rows, and the pages that couldn't be
    read (``ranks`` for one week, without reading the whole archive)."""
    latest = {}
    for rec in store.records(KIND, ok_only=True):
        m = rec.meta
        if (m.get("season"), m.get("week")) == (season, week):
            latest[m["position"]] = rec
    rows, bad = [], []
    for pos, rec in sorted(latest.items()):
        try:
            rows += page_rows(parse(store.read(rec)), season, week, pos)
        except (ValueError, KeyError) as e:
            bad.append(f"{pos}: {e}")
    return pl.DataFrame(rows, schema=SCHEMA), bad


def gaps(
    r: pl.DataFrame, ids: pl.DataFrame, espn: pl.DataFrame
) -> dict[str, tuple[float, datetime]]:
    """ESPN id -> (fp_gap, the page's stamp), as ``endpoint.with_fp`` computes it: the
    consensus rank on his position's page, read as ESPN points (rank 3 = the third-highest
    ESPN projection at the position this week, over every player ESPN projected), minus his
    own ESPN projection. ``espn`` is ESPN's default-league projections for the week
    (``espn_id``, ``position``, ``projected``); ``ids`` is DynastyProcess's db_playerids.
    Players unranked, unmapped, ranked on another position's page or past the end of
    ESPN's list get no gap (unknown, as in the backtest)."""
    c = consensus(with_espn_ids(r, ids)).select("espn_id", "position", "rank_ecr", "fp_stamp")
    proj = (
        espn.filter(pl.col("projected").is_not_null())
        .select(pl.col("espn_id").cast(pl.Int64), "position", pl.col("projected").cast(pl.Float64))
        .sort("espn_id")
    )
    curve = proj.select(
        "position",
        rank_ecr=pl.col("projected")
        .rank("ordinal", descending=True)
        .over("position")
        .cast(pl.Int64),
        fp_pts="projected",
    )
    out = (
        c.join(proj, on=["espn_id", "position"])
        .join(curve, on=["position", "rank_ecr"])
        .with_columns(gap=pl.col("fp_pts") - pl.col("projected"))
    )
    return {str(e): (g, s) for e, g, s in out.select("espn_id", "gap", "fp_stamp").iter_rows()}


def consensus(r: pl.DataFrame) -> pl.DataFrame:
    """One row per ESPN player and week (players ranked twice keep their best rank), with
    ``fp_at``: the earliest lock at which the page counts as public (stamp - allowance)."""
    return (
        r.drop_nulls(["espn_id", "fp_stamp"])
        .sort("rank_ecr")
        .unique(["season", "week", "espn_id"], keep="first")
        .with_columns(fp_at=pl.col("fp_stamp") - ALLOWANCE.after_lock)
        .select(
            "season",
            "week",
            "espn_id",
            "position",
            "rank_ecr",
            "rank_ave",
            "rank_std",
            "r2p_pts",
            "experts",
            "fp_stamp",
            "fp_at",
        )  # fmt: skip
    )
