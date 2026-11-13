"""ESPN's default PPR league: weekly projections and actuals for every player.

``seasons/{S}/segments/0/leaguedefaults/3?view=kona_player_info`` needs no
league ID and no login (docs/research.md, checked Nov 12). One read returns,
for every QB, RB, WR, TE, K and D/ST, ESPN's projection (``statSourceId`` 1)
and actual (0) for every week of season S. A read during a season also carries
the previous season's numbers and projections for weeks not yet played; the
parser keeps only season S and only weeks whose games are over.

Only ESPN's last projection before each game survives, not its mid-week
changes. Whether past seasons' numbers are what ESPN showed before kickoff,
or were recomputed later, is checked two ways:

- forward: ``snapshot`` saves the coming week's projections before kickoff,
  and ``rewrite_check`` compares them with what ESPN serves once the week is
  over;
- backward: close-call accuracy per season (``backtest.history``) against the
  55% measured in Luis's league. Hindsight would push it far above that.
"""

from __future__ import annotations

import json
import time
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any

import httpx
import polars as pl

from filmroom import nflverse
from filmroom.espn.parse import ACTUAL, POSITIONS, PROJECTED, SINGLE_WEEK
from filmroom.pit import LOCK_BEFORE_KICKOFF, Allowance
from filmroom.store import RawStore, Record

URL = "https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/{season}/segments/0/leaguedefaults/3"
USER_AGENT = "Mozilla/5.0 (Film Room engine)"
KIND = "espn_defaults_players"
SLOT_IDS = [0, 2, 4, 6, 16, 17]  # QB, RB, WR, TE, D/ST, K
LIMIT = 3000  # one page holds every player (1,112 in 2019); a full page means truncation
# A week counts as over once its last game kicked off this long before the read.
GAME_OVER_AFTER = timedelta(hours=6)

SCHEMA = {
    "season": pl.Int32,
    "week": pl.Int32,
    "espn_id": pl.Int64,
    "name": pl.String,
    "position": pl.String,
    "projected": pl.Float64,
    "actual": pl.Float64,
}


class DefaultsError(RuntimeError):
    """A read of ESPN's default league failed or came back incomplete."""


def player_filter(limit: int = LIMIT) -> dict[str, Any]:
    return {
        "players": {
            "limit": limit,
            "sortPercOwned": {"sortPriority": 1, "sortAsc": False},
            "filterSlotIds": {"value": SLOT_IDS},
        }
    }


@dataclass
class EspnDefaults:
    store: RawStore
    client: httpx.Client | None = None
    pause: float = 0.5

    def __post_init__(self) -> None:
        self._owned = self.client is None
        self.client = self.client or httpx.Client(
            headers={"User-Agent": USER_AGENT}, timeout=180, follow_redirects=True
        )
        self._last = 0.0

    def close(self) -> None:
        if self._owned and self.client is not None:
            self.client.close()

    def players(self, season: int, week: int, purpose: str) -> Record:
        """Store one read of every player's season; ``week`` is the scoring period asked for."""
        wait = self.pause - (time.monotonic() - self._last)
        if wait > 0:
            time.sleep(wait)
        flt = player_filter()
        try:
            resp = self.client.get(
                URL.format(season=season),
                params=[("view", "kona_player_info"), ("scoringPeriodId", str(week))],
                headers={"X-Fantasy-Filter": json.dumps(flt)},
            )
        except httpx.HTTPError as e:
            raise DefaultsError(f"{season} week {week}: {type(e).__name__}: {e}") from None
        finally:
            self._last = time.monotonic()
        rec = self.store.put(
            resp.content,
            kind=KIND,
            url=str(resp.request.url),
            status=resp.status_code,
            meta={"season": season, "week": week, "filter": flt, "purpose": purpose},
        )
        if resp.status_code != 200:
            raise DefaultsError(f"{season} week {week}: HTTP {resp.status_code}")
        n = len(resp.json().get("players", []))
        if n >= LIMIT:
            raise DefaultsError(f"{season}: {n} players fills the page; raise LIMIT")
        return rec


def player_weeks(body: dict[str, Any], season: int) -> list[dict[str, Any]]:
    """One row per player and week of ``season`` with any one-week stat; actual may be null."""
    rows = []
    seen: set[int] = set()
    for entry in body.get("players", []):
        player = entry.get("player") or {}
        pid = player.get("id")
        if pid is None or pid in seen:
            continue
        seen.add(pid)
        got: dict[tuple[int, int], float] = {}
        for s in player.get("stats", []):
            week = s.get("scoringPeriodId")
            if s.get("seasonId") != season or s.get("statSplitTypeId") != SINGLE_WEEK or not week:
                continue
            got[(week, s.get("statSourceId"))] = s.get("appliedTotal")
        for week in sorted({w for w, _ in got}):
            rows.append(
                {
                    "season": season,
                    "week": week,
                    "espn_id": pid,
                    "name": player.get("fullName"),
                    "position": POSITIONS.get(player.get("defaultPositionId"), "?"),
                    "projected": got.get((week, PROJECTED)),
                    "actual": got.get((week, ACTUAL)),
                }
            )
    return rows


def weeks_over(games: pl.DataFrame, season: int, as_of: datetime) -> set[int]:
    """Regular-season weeks of ``season`` whose last game kicked off ``GAME_OVER_AFTER``
    before ``as_of``."""
    last = (
        games.filter((pl.col("season") == season) & (pl.col("game_type") == "REG"))
        .group_by("week")
        .agg(pl.col("kickoff").max())
    )
    return {w for w, k in last.iter_rows() if k + GAME_OVER_AFTER <= as_of}


def batches(store: RawStore) -> list[list[Record]]:
    """Successful reads, oldest first, each as its list of pages.

    Reads made by ``EspnDefaults`` are one page. The first snapshot (Nov 12,
    2026, a scratch script) came in pages of 500; a page with ``offset`` > 0
    belongs to the read before it.
    """
    out: list[list[Record]] = []
    for rec in store.records(KIND, ok_only=True):
        if rec.meta.get("offset", 0) and out and out[-1][0].meta["season"] == rec.meta["season"]:
            out[-1].append(rec)
        else:
            out.append([rec])
    return out


def fetched_at(batch: list[Record]) -> datetime:
    return datetime.fromisoformat(batch[0].fetched_at.replace("Z", "+00:00"))


def read_table(
    store: RawStore, batch: list[Record], games: pl.DataFrame, *, only_over: bool = True
) -> pl.DataFrame:
    """One stored read as player-weeks.

    ``only_over`` keeps the weeks that were over when the read was taken; there,
    a projected player with no actual didn't play and scored 0. With
    ``only_over=False`` every week is kept and a missing actual stays null.
    """
    season = batch[0].meta["season"]
    rows = []
    for rec in batch:
        rows.extend(player_weeks(store.read_json(rec), season))
    df = pl.DataFrame(rows, schema=SCHEMA).unique(["week", "espn_id"], keep="first")
    df = df.sort("week", "espn_id")
    if not only_over:
        return df
    over = weeks_over(games, season, fetched_at(batch))
    return df.filter(pl.col("week").is_in(sorted(over))).with_columns(
        actual=pl.when(pl.col("actual").is_null() & pl.col("projected").is_not_null())
        .then(0.0)
        .otherwise(pl.col("actual"))
    )


def latest_reads(store: RawStore) -> dict[int, list[Record]]:
    """The newest successful read of each season."""
    return {b[0].meta["season"]: b for b in batches(store)}


def stored_player_weeks(store: RawStore, games: pl.DataFrame) -> pl.DataFrame:
    """Every finished week of every stored season, from each season's newest read."""
    frames = [read_table(store, b, games) for _, b in sorted(latest_reads(store).items())]
    return pl.concat(frames) if frames else pl.DataFrame(schema=SCHEMA)


# ESPN proTeamId -> nflverse abbreviation (espn-api's constants; checked against
# nflverse weekly rosters by ``tests`` and by ``team_map_agreement``).
PRO_TEAMS = {
    1: "ATL", 2: "BUF", 3: "CHI", 4: "CIN", 5: "CLE", 6: "DAL", 7: "DEN", 8: "DET",
    9: "GB", 10: "TEN", 11: "IND", 12: "KC", 13: "LV", 14: "LA", 15: "MIA", 16: "MIN",
    17: "NE", 18: "NO", 19: "NYG", 20: "NYJ", 21: "PHI", 22: "ARI", 23: "PIT", 24: "LAC",
    25: "SF", 26: "SEA", 27: "TB", 28: "WAS", 29: "CAR", 30: "JAX", 33: "BAL", 34: "HOU",
}  # fmt: skip

# ESPN keeps only its last projection before each game. Stamped at kickoff, it is
# used at the lock (kickoff - 60 min) through this allowance, printed with results.
PROJECTION_ALLOWANCE = Allowance(
    LOCK_BEFORE_KICKOFF,
    "ESPN's stored projection is its last before kickoff; it stands in for the one at the lock",
)


def stamped(pw: pl.DataFrame, rosters: pl.DataFrame, games: pl.DataFrame) -> pl.DataFrame:
    """Player-weeks with their NFL team, kickoff and ``available_at`` = kickoff.

    The team comes from nflverse's weekly rosters (``espn_id``); rows that don't
    match have no kickoff and are dropped, so count them before trusting a result.
    """
    from filmroom.backtest.baseline import player_games

    return (
        player_games(pw, rosters, games)
        .filter(pl.col("kickoff").is_not_null())
        .with_columns(available_at=pl.col("kickoff"))
    )


def teams_at_read(body: dict[str, Any]) -> dict[int, str]:
    """Each player's NFL team when the read was taken (free agents left out)."""
    out = {}
    for entry in body.get("players", []):
        player = entry.get("player") or {}
        team = PRO_TEAMS.get(player.get("proTeamId"))
        if team and player.get("id") is not None:
            out[player["id"]] = team
    return out


@dataclass(frozen=True)
class RewriteCheck:
    season: int
    week: int
    snapshots: list[str]  # fetched_at of each pre-kickoff read used
    after: str  # fetched_at of the read taken once the week was over
    compared: int  # players projected in both, with a snapshot before their kickoff
    identical: int
    ruled_out: int  # projection went to 0 after the snapshot (news, not hindsight)
    changed: int  # other changes
    mean_abs_change: float  # over ``changed``
    corr_with_outcome: float | None  # change vs. (actual - snapshot), over ``changed``


def rewrite_check(store: RawStore, games: pl.DataFrame, season: int, week: int) -> RewriteCheck:
    """Compare pre-kickoff snapshots of ``week`` with ESPN's numbers after the week.

    Each player is compared with the last snapshot taken before his own game. A
    projection ESPN rebuilt with hindsight would move toward what happened, so
    changes that track ``actual - snapshot`` are the warning sign; a drop to 0
    after a snapshot is a player ruled out, which is news, not hindsight.
    """
    reads = [b for b in batches(store) if b[0].meta["season"] == season]
    snaps = [
        b
        for b in reads
        if "snapshot" in b[0].meta.get("purpose", "") and b[0].meta.get("week") == week
    ]
    after = [b for b in reads if week in weeks_over(games, season, fetched_at(b))]
    if not snaps:
        raise DefaultsError(f"no snapshot of {season} week {week}; run `espn defaults snapshot`")
    if not after:
        raise DefaultsError(
            f"no read of {season} since week {week} ended; run `espn defaults pull`"
        )
    kick = {
        team: k
        for team, k in nflverse.team_games(games)
        .filter((pl.col("season") == season) & (pl.col("week") == week))
        .select("team", "kickoff")
        .iter_rows()
    }
    best: dict[int, tuple[datetime, float]] = {}  # player -> (snapshot time, projection)
    for b in snaps:
        t = fetched_at(b)
        teams: dict[int, str] = {}
        for rec in b:
            teams |= teams_at_read(store.read_json(rec))
        pre = read_table(store, b, games, only_over=False).filter(
            (pl.col("week") == week) & pl.col("projected").is_not_null()
        )
        for pid, proj in pre.select("espn_id", "projected").iter_rows():
            k = kick.get(teams.get(pid, ""))
            if k is None or t >= k:
                continue
            if pid not in best or t > best[pid][0]:
                best[pid] = (t, proj)
    post = read_table(store, after[-1], games).filter(pl.col("week") == week)
    pre = pl.DataFrame(
        [(pid, p) for pid, (_, p) in best.items()],
        schema={"espn_id": pl.Int64, "pre": pl.Float64},
        orient="row",
    )
    both = pre.join(post.select("espn_id", "projected", "actual"), on="espn_id").filter(
        pl.col("projected").is_not_null()
    )
    d = both.with_columns(change=pl.col("projected") - pl.col("pre"))
    same = d.filter(pl.col("change").abs() < 0.005)
    out = d.filter((pl.col("projected") == 0) & (pl.col("pre") > 0))
    moved = d.filter((pl.col("change").abs() >= 0.005) & ~(pl.col("projected") == 0))
    corr = None
    if moved.height >= 3:
        corr = moved.select(pl.corr("change", pl.col("actual") - pl.col("pre"))).item()
    return RewriteCheck(
        season=season,
        week=week,
        snapshots=[b[0].fetched_at for b in snaps],
        after=after[-1][0].fetched_at,
        compared=d.height,
        identical=same.height,
        ruled_out=out.height,
        changed=moved.height,
        mean_abs_change=float(moved["change"].abs().mean() or 0.0) if moved.height else 0.0,
        corr_with_outcome=corr,
    )
