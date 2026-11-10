"""Pull pre-kickoff player-prop snapshots for past games from The Odds API history.

Plan: one snapshot per game at ``kickoff - minutes_before`` (default 60, after
inactives at T-90). Event IDs come from one historical events call per NFL
week (1 credit). Odds calls cost 10 x markets x regions. Runs are resumable:
games already stored with the same snapshot time, markets and regions are
skipped, and a week's event list is fetched only once.
"""

from __future__ import annotations

from collections.abc import Callable, Iterable, Sequence
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from itertools import groupby
from typing import Any

from filmroom.odds.api import HISTORICAL_MULTIPLIER, BudgetExceeded, OddsApi, OddsApiError
from filmroom.schedule import Game
from filmroom.store import RawStore, iso_z
from filmroom.teams import ODDS_API_NAMES

# Player props and other additional markets have history from this time on.
PROPS_HISTORY_START = datetime(2023, 5, 3, 5, 30, tzinfo=UTC)
GAME_LENGTH = timedelta(hours=4)
MATCH_TOLERANCE = timedelta(hours=36)


@dataclass(frozen=True)
class Target:
    game: Game
    snapshot_at: datetime


@dataclass(frozen=True)
class Week:
    season: int
    game_type: str
    week: int
    targets: tuple[Target, ...]

    @property
    def key(self) -> str:
        return f"{self.season}-{self.game_type}-{self.week:02d}"

    @property
    def events_date(self) -> datetime:
        return min(t.snapshot_at for t in self.targets)

    @property
    def window(self) -> tuple[datetime, datetime]:
        kicks = [t.game.kickoff for t in self.targets]
        return min(kicks) - timedelta(hours=12), max(kicks) + timedelta(hours=12)


@dataclass(frozen=True)
class Estimate:
    weeks: int
    games: int
    credits: int  # upper bound: the API charges only for markets it returns


def plan(
    games: Iterable[Game],
    *,
    now: datetime,
    seasons: Sequence[int],
    minutes_before: int = 60,
    game_ids: Sequence[str] | None = None,
) -> list[Week]:
    """Completed games in ``seasons`` (or exactly ``game_ids``), grouped by NFL week."""
    wanted = set(game_ids) if game_ids else None
    targets = []
    for g in games:
        if wanted is not None and g.game_id not in wanted:
            continue
        if wanted is None and g.season not in seasons:
            continue
        snap = g.kickoff - timedelta(minutes=minutes_before)
        if g.kickoff + GAME_LENGTH > now or snap < PROPS_HISTORY_START:
            continue
        targets.append(Target(g, snap))
    targets.sort(key=lambda t: (t.game.season, t.game.week, t.game.kickoff, t.game.game_id))
    weeks = []
    for (season, week), grp in groupby(targets, key=lambda t: (t.game.season, t.game.week)):
        grp = tuple(grp)
        weeks.append(Week(season, grp[0].game.game_type, week, grp))
    return weeks


def estimate(weeks: Sequence[Week], *, n_markets: int, n_regions: int = 1) -> Estimate:
    games = sum(len(w.targets) for w in weeks)
    per_game = HISTORICAL_MULTIPLIER * n_markets * n_regions
    return Estimate(weeks=len(weeks), games=games, credits=len(weeks) + games * per_game)


def match_event(game: Game, events: Sequence[dict[str, Any]]) -> dict[str, Any] | None:
    """The listed event for ``game``: same teams, start within 36 h. Prefers the same
    home/away orientation (neutral-site games can be listed either way)."""
    home, away = ODDS_API_NAMES[game.home], ODDS_API_NAMES[game.away]
    best: tuple[int, timedelta, dict[str, Any]] | None = None
    for e in events:
        if {e.get("home_team"), e.get("away_team")} != {home, away}:
            continue
        start = datetime.fromisoformat(e["commence_time"].replace("Z", "+00:00"))
        gap = abs(start - game.kickoff)
        if gap > MATCH_TOLERANCE:
            continue
        rank = (0 if e["home_team"] == home else 1, gap, e)
        if best is None or rank[:2] < best[:2]:
            best = rank
    return best[2] if best else None


@dataclass
class Report:
    fetched: list[str] = field(default_factory=list)
    skipped: list[str] = field(default_factory=list)
    unmatched: list[str] = field(default_factory=list)
    failed: list[tuple[str, str]] = field(default_factory=list)
    stopped: str | None = None


def _odds_key(game_id: str, snapshot_at: str, markets: Sequence[str], regions: Sequence[str]):
    return (game_id, snapshot_at, tuple(markets), tuple(regions))


def stored_keys(store: RawStore) -> set[tuple]:
    return {
        _odds_key(r.meta["game_id"], r.meta["snapshot_at"], r.meta["markets"], r.meta["regions"])
        for r in store.records("historical_event_odds", ok_only=True)
        if "game_id" in r.meta
    }


def pending(
    weeks: Sequence[Week], store: RawStore, markets: Sequence[str], regions: Sequence[str]
) -> list[Week]:
    """``weeks`` minus games already stored with this snapshot time, markets and regions."""
    done = stored_keys(store)
    out = []
    for w in weeks:
        left = tuple(
            t
            for t in w.targets
            if _odds_key(t.game.game_id, iso_z(t.snapshot_at), markets, regions) not in done
        )
        if left:
            out.append(Week(w.season, w.game_type, w.week, left))
    return out


class Backfill:
    def __init__(
        self,
        api: OddsApi,
        store: RawStore,
        *,
        markets: Sequence[str],
        regions: Sequence[str] = ("us",),
        log: Callable[[str], None] = print,
    ) -> None:
        self.api = api
        self.store = store
        self.markets = tuple(markets)
        self.regions = tuple(regions)
        self.log = log

    def _stored_week_events(self) -> dict[str, list[dict[str, Any]]]:
        out: dict[str, list[dict[str, Any]]] = {}
        for r in self.store.records("historical_events", ok_only=True):
            if r.meta.get("week_key") and not r.meta.get("game_id"):
                out[r.meta["week_key"]] = self.store.read_json(r)["data"]
        return out

    def run(self, weeks: Sequence[Week]) -> Report:
        report = Report()
        done = stored_keys(self.store)
        week_events = self._stored_week_events()
        try:
            for w in weeks:
                todo = []
                for t in w.targets:
                    key = _odds_key(
                        t.game.game_id, iso_z(t.snapshot_at), self.markets, self.regions
                    )
                    if key in done:
                        report.skipped.append(t.game.game_id)
                    else:
                        todo.append(t)
                if not todo:
                    continue
                if w.key not in week_events:
                    lo, hi = w.window
                    resp = self.api.historical_events(
                        w.events_date, commence_from=lo, commence_to=hi, meta={"week_key": w.key}
                    )
                    week_events[w.key] = resp["data"]
                for t in todo:
                    self._one(t, w, week_events[w.key], report)
        except BudgetExceeded as e:
            report.stopped = str(e)
        return report

    def _one(self, t: Target, w: Week, events: list[dict[str, Any]], report: Report) -> None:
        g = t.game
        event = match_event(g, events)
        if event is None:
            resp = self.api.historical_events(
                t.snapshot_at,
                commence_from=g.kickoff - timedelta(hours=12),
                commence_to=g.kickoff + timedelta(hours=12),
                meta={"week_key": w.key, "game_id": g.game_id},
            )
            event = match_event(g, resp["data"])
        if event is None:
            report.unmatched.append(g.game_id)
            self.log(f"{g.game_id}: no Odds API event found")
            return
        meta = {
            "game_id": g.game_id,
            "season": g.season,
            "week": g.week,
            "kickoff": iso_z(g.kickoff),
            "snapshot_at": iso_z(t.snapshot_at),
        }
        try:
            data, rec = self.api.historical_event_odds(
                event["id"], t.snapshot_at, self.markets, self.regions, meta=meta
            )
        except OddsApiError as e:
            if e.status in (401, 403):  # bad key or plan without history: stop the run
                raise
            report.failed.append((g.game_id, str(e)))
            self.log(f"{g.game_id}: {e}")
            return
        books = len(data.get("data", {}).get("bookmakers", []))
        report.fetched.append(g.game_id)
        self.log(
            f"{g.game_id}: snapshot {data.get('timestamp')} | {books} books | "
            f"cost {rec.quota.get('last')} | left {rec.quota.get('remaining')}"
        )
