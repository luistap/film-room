"""Fetch, build, check, keep a copy, upsert: one writer run for every member of every league.

On Railway the worker calls ``filmroom writer run --if-due`` after each tick: at the top
of every hour, and at any quarter hour whose tick snapshots a lock (so each call is
written from the lines taken 0-15 minutes before its lock, and frozen there).

Every payload written is also kept in the raw store (``data/raw/week_payloads``,
append-only). Those copies are how a call stays as it was at its lock (``calls.freeze``)
and are the record Receipts will grade.
"""

from __future__ import annotations

import contextlib
import json
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx
import polars as pl

from filmroom import nflverse, payload, sleeper
from filmroom.config import data_dir
from filmroom.espn.client import EspnLeague
from filmroom.espn.defaults import (
    EspnDefaults,
    fetched_at,
    latest_reads,
    read_table,
    stored_player_weeks,
    weeks_over,
)
from filmroom.fantasypros import BASE as DP_BASE
from filmroom.store import RawStore, iso_z
from filmroom.tick import locks_due
from filmroom.writer import forecast, league, league_map, lines, matchup
from filmroom.writer.build import Inputs, build
from filmroom.writer.calls import CENTRAL, GAME_LENGTH
from filmroom.writer.logos import Logos
from filmroom.writer.supabase import Member, Supabase

KIND = "week_payload"
IDS_KIND = "dynastyprocess_playerids"
IDS_MAX_AGE = timedelta(days=1)


def stores() -> dict[str, RawStore]:
    raw = data_dir() / "raw"
    names = ("espn", "espn_defaults", "nflverse", "odds_api", "sleeper", "dynastyprocess",
             "openmeteo_live", "week_payloads", "logos")  # fmt: skip
    return {n: RawStore(raw / n) for n in names}


def writer_week(games: pl.DataFrame, season: int, now: datetime) -> int:
    """The week in play: the first regular-season week whose last game isn't over."""
    reg = games.filter((pl.col("season") == season) & (pl.col("game_type") == "REG"))
    ends = reg.group_by("week").agg(last=pl.col("kickoff").max()).sort("week")
    for w, last in ends.iter_rows():
        if now < last + GAME_LENGTH:
            return int(w)
    raise LookupError(f"the {season} regular season is over")


def season_of(now: datetime) -> int:
    return now.year if now.month >= 3 else now.year - 1


def due(games: pl.DataFrame, now: datetime) -> str | None:
    """Why the writer should run at this quarter hour, or None."""
    if now.minute < 15:
        return "hourly"
    if not locks_due(games, now).is_empty():
        return "lock"
    return None


# ---------- inputs ----------


def player_ids(st: RawStore, now: datetime) -> pl.DataFrame:
    """DynastyProcess's id table (Sleeper and FantasyPros ids to ESPN's), refreshed daily."""
    recs = list(st.records(IDS_KIND, ok_only=True))
    if not recs or now - datetime.fromisoformat(recs[-1].fetched_at) > IDS_MAX_AGE:
        url = DP_BASE + "db_playerids.csv"
        try:
            resp = httpx.get(url, follow_redirects=True, timeout=120)
            st.put(resp.content, kind=IDS_KIND, url=url, status=resp.status_code)
            resp.raise_for_status()
            recs = list(st.records(IDS_KIND, ok_only=True))
        except httpx.HTTPError:
            if not recs:
                raise
    return sleeper.read_ids(st.read(recs[-1]))


def sleeper_now(st: RawStore, ids: pl.DataFrame, season: int, week: int) -> dict[str, float]:
    sleeper.fetch(st, [(season, week)], purpose="writer", refresh=True)
    pw = sleeper.player_weeks(st, ids, purpose="writer").filter(
        (pl.col("season") == season) & (pl.col("week") == week)
    )
    return {str(r["espn_id"]): round(r["sleeper"], 2) for r in pw.iter_rows(named=True)}


def season_weeks(st: RawStore, games: pl.DataFrame, season: int, week: int) -> pl.DataFrame:
    """ESPN's default-league weeks, reading the season again when the newest read was
    taken before last week was over (else last week would read as "didn't play")."""
    have = latest_reads(st).get(season)
    stale = have is None or week - 1 not in weeks_over(games, season, fetched_at(have))
    # read again only when a new read would count last week as over
    if week > 1 and stale and week - 1 in weeks_over(games, season, datetime.now(UTC)):
        d = EspnDefaults(st)
        try:
            d.players(season, week, purpose="writer")
        finally:
            d.close()
    return stored_player_weeks(st, games)


def prior_payloads(
    st: RawStore, league_key: str, team: str, season: int, week: int
) -> list[tuple[datetime, dict[str, Any]]]:
    out = []
    for rec in st.records(KIND, ok_only=True):
        m = rec.meta
        if (m.get("league"), m.get("team"), m.get("season"), m.get("week")) == (
            league_key, team, season, week,
        ):  # fmt: skip
            out.append((datetime.fromisoformat(rec.fetched_at), st.read_json(rec)))
    return out


def keep(st: RawStore, league_key: str, team: str, p: dict[str, Any]) -> None:
    body = json.dumps(p, ensure_ascii=False, separators=(",", ":")).encode()
    st.put(body, kind=KIND, url=f"writer://{league_key}/{team}", status=200,
           meta={"league": league_key, "team": team, "season": p["week"]["season"],
                 "week": p["week"]["week"]},
           fetched_at=datetime.fromisoformat(p["generated_at"].replace("Z", "+00:00")))  # fmt: skip


@dataclass
class Shared:
    """What every league's build this run shares."""

    now: datetime
    season: int
    week: int
    games: pl.DataFrame
    snaps: list[tuple[datetime, list]]
    venues: list[forecast.Venue]
    weather: dict[str, Any]
    sleeper: dict[str, float] | None
    season_weeks: pl.DataFrame | None
    warnings: list[str]
    matchup: dict[str, Any] | None = None  # build.Inputs.matchup


def shared(st: dict[str, RawStore], now: datetime, week: int | None = None) -> Shared:
    warnings: list[str] = []
    games = nflverse.games(st["nflverse"])
    season = season_of(now)
    week = week or writer_week(games, season, now)
    wk = games.filter(
        (pl.col("season") == season) & (pl.col("week") == week) & (pl.col("game_type") == "REG")
    )
    first = wk["kickoff"].min()
    start = lines.week_start(first, CENTRAL)
    snaps = lines.snapshots(st["odds_api"], start, now)
    if not snaps:
        warnings.append("no line snapshots this week yet")
    vs = forecast.venues(
        [
            {**r, "roof": r["roof"] or "retractable"}
            for r in wk.filter(pl.col("kickoff") > now - GAME_LENGTH).iter_rows(named=True)
        ]
    )
    try:
        weather = forecast.fetch(st["openmeteo_live"], vs)
    except httpx.HTTPError as e:
        weather = {}
        warnings.append(f"Open-Meteo: {type(e).__name__}")
    ids = None
    try:
        ids = player_ids(st["dynastyprocess"], now)
        slp = sleeper_now(st["sleeper"], ids, season, week)
    except httpx.HTTPError as e:
        slp = None
        warnings.append(f"Sleeper: {type(e).__name__}")
    mt = None
    if ids is not None:
        try:
            mt = matchup_inputs(st["nflverse"], ids, games, season, week, now)
        except Exception as e:  # noqa: BLE001  (the Matchup page is optional; say why it's missing)
            warnings.append(f"Matchup page: {type(e).__name__}: {e}"[:200])
    try:
        sw = season_weeks(st["espn_defaults"], games, season, week)
    except Exception as e:  # noqa: BLE001  (season dots are optional; say why they're missing)
        sw = None
        warnings.append(f"ESPN season read: {type(e).__name__}")
    return Shared(now, season, week, games, snaps, vs, weather, slp, sw, warnings, mt)


def matchup_inputs(
    store: RawStore, ids: pl.DataFrame, games: pl.DataFrame, season: int, week: int, now: datetime
) -> dict[str, Any]:
    """The Matchup page's tables (fetching what's stale from nflverse), this week's injury
    report by defense, the frozen reliabilities and ESPN-to-nflverse player ids."""
    # stale or missing nflverse files; on a failed fetch, the stored ones do
    with contextlib.suppress(httpx.HTTPError):
        matchup.refresh(store, season, games, now)
    gsis = {
        str(r["espn_id"]): str(r["gsis_id"])
        for r in ids.select(["espn_id", "gsis_id"]).drop_nulls().iter_rows(named=True)
    }
    return {
        "tables": matchup.tables(store, season, week),
        "out": matchup.defense_out(store, season, week),
        "reliability": matchup.load_reliability(),
        "gsis": gsis,
    }


def build_for(
    sh: Shared,
    body: dict[str, Any],
    team: str,
    prior: list[tuple[datetime, dict]],
    logos: Logos | None = None,
    map_data: dict[str, Any] | None = None,
) -> dict[str, Any]:
    lg = league.parse(body, sh.season, sh.week)
    sh.warnings.extend(lg.warnings)
    if logos is not None:  # SVG logos to PNGs in the bucket (local builds keep the SVGs)
        logos.apply(lg.teams)
    return build(
        Inputs(
            league=lg,
            me=team,
            games=sh.games,
            now=sh.now,
            snaps=sh.snaps,
            weather=sh.weather,
            venues=sh.venues,
            sleeper=sh.sleeper,
            season_weeks=sh.season_weeks,
            prior=prior,
            league_map=map_data,
            matchup=sh.matchup,
        )
    )


# ---------- the League map's inputs ----------

TX_KIND = "espn_transactions"
SEASON_KIND = "espn_league_season"


def _final(store: RawStore, kind: str, season: int, week: int, after: datetime) -> Any | None:
    """The newest stored read of (season, week) taken after ``after``, or None."""
    best = None
    for rec in store.records(kind, ok_only=True):
        m = rec.meta
        if (
            m.get("season") == season
            and m.get("week") == week
            and (datetime.fromisoformat(rec.fetched_at) >= after)
        ):
            best = rec
    return None if best is None else store.read_json(best)


def map_inputs(
    st: RawStore, defaults: RawStore, league_id: str, body: dict[str, Any], sh: Shared,
    league_key: str | None, me: str,
) -> dict[str, Any]:  # fmt: skip
    """This season's trades rebuilt, head to head over 2025-26 and round 9's depth, as the
    contract's league_map. Finished weeks' rosters and transactions are read once and
    kept; the week in play is read on every run."""
    games, season, week = sh.games, sh.season, sh.week
    reg = games.filter((pl.col("season") == season) & (pl.col("game_type") == "REG"))
    last_kick = dict(reg.group_by("week").agg(pl.col("kickoff").max()).iter_rows())
    over = weeks_over(games, season, sh.now)
    client = EspnLeague(league_id, st)
    try:
        timeline = []
        for w in sorted(x for x in over if x < week):
            settled = last_kick[w] + timedelta(hours=6)
            box = _final(st, "espn_boxscore", season, w, settled) or client.boxscore(season, w)
            timeline.append((w, league_map.box_owners(box, w)))
        timeline.append((week, league_map.league_owners(body)))
        txs = []
        for w in range(1, week + 1):
            settled = last_kick.get(w, sh.now) + timedelta(days=2)
            tx = _final(st, TX_KIND, season, w, settled) if settled <= sh.now else None
            if tx is None:
                params = [("view", "mTransactions2"), ("scoringPeriodId", str(w))]
                tx = client.get(season, params, TX_KIND, {"week": w})
            txs.append(tx)
        schedules = [(season, body["schedule"])]
        prev = _final(st, SEASON_KIND, season - 1, 0, datetime(season, 3, 1, tzinfo=UTC))
        if prev is None:
            try:
                prev = client.get(season - 1, [("view", "mMatchup")], SEASON_KIND, {"week": 0})
            except Exception:  # noqa: BLE001  (last season is extra; head to head then has this season only)
                prev = None
                sh.warnings.append(f"no {season - 1} schedule for head to head")
        if prev is not None:
            schedules.insert(0, (season - 1, prev.get("schedule", [])))
    finally:
        client.close()
    drafted, adds = league_map.draft_and_adds(txs)
    moves = league_map.rebuild(timeline, drafted, adds)
    season_trades = league_map.trades(moves, season)

    # round 9's depth over the rest of the regular season, from ESPN's weekly projections
    rosters: dict[str, list[tuple[str, str]]] = {}
    for pid, (team, _, pos) in league_map.league_owners(body).items():
        rosters.setdefault(team, []).append((pid, pos))
    proj: dict[tuple[str, int], float] = {}
    read = latest_reads(defaults).get(season)
    if read is not None:
        for r in read_table(defaults, read, games, only_over=False).iter_rows(named=True):
            if r["projected"] is not None:
                proj[(str(r["espn_id"]), r["week"])] = r["projected"]
    last_reg = int(body["settings"]["scheduleSettings"]["matchupPeriodCount"])
    ros_weeks = list(range(week, last_reg + 1)) or [week]
    dep = league_map.depth(rosters, proj, ros_weeks,
                           league_map.starters_per_position(body["settings"]))  # fmt: skip
    teams = [str(t["id"]) for t in body["teams"]]
    espn_count = (
        sum(int(t.get("transactionCounter", {}).get("trades", 0)) for t in body["teams"]) // 2
    )
    out = league_map.build_map(
        season=season, me=me, teams=teams, season_trades=season_trades, moves=moves,
        h2h=league_map.head_to_head(schedules, me, last_reg), dep=dep, league_key=league_key,
    )  # fmt: skip
    out["_counts"] = {"rebuilt": len(season_trades), "espn": espn_count, "ros_weeks": ros_weeks}
    return out


def read_league(st: RawStore, league_id: str, season: int, week: int) -> dict[str, Any]:
    client = EspnLeague(league_id, st)
    try:
        return league.read_week(client, season, week)
    finally:
        client.close()


# ---------- the run ----------


def run(sb: Supabase, *, now: datetime | None = None, week: int | None = None,
        dry_run: bool = False) -> list[str]:  # fmt: skip
    """One payload per member; returns one line per member (no league IDs)."""
    st = stores()
    now = now or datetime.now(UTC).replace(microsecond=0)
    sh = shared(st, now, week)
    out = [f"week {sh.week} as of {iso_z(now)}" + "".join(f"; {w}" for w in sh.warnings)]
    logos = None if dry_run else Logos(st["logos"], sb, now)  # a dry run uploads nothing
    by_league: dict[str, list[Member]] = {}
    for m in sb.members(sh.season):
        by_league.setdefault(m.league_id, []).append(m)
    for league_key, ms in by_league.items():
        body = read_league(st["espn"], ms[0].external_id, sh.season, sh.week)
        for m in ms:
            prior = prior_payloads(st["week_payloads"], league_key, m.team_id, sh.season, sh.week)
            md = map_inputs(
                st["espn"], st["espn_defaults"], m.external_id, body, sh, league_key, m.team_id
            )
            p = build_for(sh, body, m.team_id, prior, logos, md)
            bad = payload.problems(p)
            tag = f"league {league_key[:8]} team {m.team_id}"
            if bad:
                out.append(f"{tag}: NOT written, {len(bad)} problems: {'; '.join(bad[:3])}")
                continue
            if dry_run:
                out.append(f"{tag}: ok (dry run), {len(p['calls'])} calls")
                continue
            keep(st["week_payloads"], league_key, m.team_id, p)
            sb.upsert_week(m, sh.season, sh.week, p)
            calls = ", ".join(
                f"{c['state']} {c['position']}" for c in p["calls"] if c["kind"] == "start_sit"
            )
            out.append(f"{tag}: written, {len(p['calls'])} calls ({calls or 'no pairs'})")
    out.extend(f"warning: {w}" for w in (logos.warnings if logos else []))
    return out


def local(league_id: str, team: str, *, now: datetime | None = None,
          week: int | None = None) -> dict[str, Any]:  # fmt: skip
    """A payload for one team without Supabase (nothing kept, nothing frozen)."""
    st = stores()
    now = now or datetime.now(UTC).replace(microsecond=0)
    sh = shared(st, now, week)
    body = read_league(st["espn"], league_id, sh.season, sh.week)
    md = map_inputs(st["espn"], st["espn_defaults"], league_id, body, sh, None, team)
    p = build_for(sh, body, team, [], None, md)
    for w in sh.warnings:
        print(f"warning: {w}")
    return p


__all__ = ["due", "keep", "local", "prior_payloads", "run", "shared", "writer_week"]
