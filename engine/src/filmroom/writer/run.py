"""Fetch, build, check, keep a copy, upsert: one writer run for every member of every league.

On Railway the worker calls ``filmroom writer run --if-due`` after each tick: at the top
of every hour, and at any quarter hour whose tick snapshots a lock (so each call is
written from the lines taken 0-15 minutes before its lock, and frozen there).

Every payload written is also kept in the raw store (``data/raw/week_payloads``,
append-only). Those copies are how a call stays as it was at its lock (``calls.freeze``)
and are the record Receipts grades: each finished week's last copy holds its frozen calls,
graded once ESPN's box score is read after Tuesday's stat corrections
(``receipt_inputs``, ``writer/receipts.py``).
"""

from __future__ import annotations

import contextlib
import fcntl
import json
import time
from collections.abc import Callable, Iterable, Iterator
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx
import polars as pl

from filmroom import fp_sunday, nflverse, payload, sleeper
from filmroom.config import data_dir
from filmroom.espn.client import EspnError, EspnLeague, logins
from filmroom.espn.defaults import KIND as DEFAULTS_KIND
from filmroom.espn.defaults import SCHEMA as DEFAULTS_SCHEMA
from filmroom.espn.defaults import (
    EspnDefaults,
    fetched_at,
    latest_reads,
    player_weeks,
    read_table,
    stored_player_weeks,
    weeks_over,
)
from filmroom.fantasypros import BASE as DP_BASE
from filmroom.store import RawStore, iso_z
from filmroom.tick import locks_due
from filmroom.writer import forecast, league, league_map, lines, matchup, receipts, rule
from filmroom.writer.build import Inputs, build
from filmroom.writer.calls import CENTRAL, GAME_LENGTH
from filmroom.writer.logos import Logos
from filmroom.writer.supabase import Member, Supabase, SupabaseError

KIND = "week_payload"
IDS_KIND = "dynastyprocess_playerids"
IDS_MAX_AGE = timedelta(days=1)


def stores() -> dict[str, RawStore]:
    raw = data_dir() / "raw"
    names = ("espn", "espn_defaults", "nflverse", "odds_api", "sleeper", "dynastyprocess",
             "openmeteo_live", "week_payloads", "logos", "fantasypros")  # fmt: skip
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


def espn_week(st: RawStore, season: int, week: int) -> pl.DataFrame:
    """ESPN's default-league projections for ``week`` from the newest read that asked for it
    (the tick's snapshot at each lock, or the writer's season read): espn_id, position,
    projected."""
    recs = [
        r for r in st.records(DEFAULTS_KIND, ok_only=True)
        if (r.meta.get("season"), r.meta.get("week")) == (season, week)
    ]  # fmt: skip
    body = st.read_json(recs[-1]) if recs else {}
    rows = [x for x in player_weeks(body, season) if x["week"] == week]
    return pl.DataFrame(rows, schema=DEFAULTS_SCHEMA).select("espn_id", "position", "projected")


def fp_now(
    fp_store: RawStore, defaults: RawStore, ids: pl.DataFrame, season: int, week: int
) -> tuple[dict[str, tuple[float, datetime]] | None, str | None]:
    """The rule's ``fp_gap`` for this week once a Sunday lock has read FantasyPros' pages
    (the tick, ``fp_sunday.read_now``); None before that, so it adds 0. Also a warning, if
    any."""
    r, bad = fp_sunday.week_pages(fp_store, season, week)
    warn = f"FantasyPros pages not read: {'; '.join(bad)}"[:200] if bad else None
    if r.is_empty():
        return None, warn
    espn = espn_week(defaults, season, week)
    if espn.is_empty():
        return None, "FantasyPros: no ESPN projections stored for this week"
    return fp_sunday.gaps(r, ids, espn), warn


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
    fp: dict[str, tuple[float, datetime]] | None = None  # build.Inputs.fp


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
    mt = fp = None
    if ids is not None:
        try:
            mt = matchup_inputs(st["nflverse"], ids, games, season, week, now)
        except Exception as e:  # noqa: BLE001  (the Matchup page is optional; say why it's missing)
            warnings.append(f"Matchup page: {type(e).__name__}: {e}"[:200])
        try:
            fp, w = fp_now(st["fantasypros"], st["espn_defaults"], ids, season, week)
            if w:
                warnings.append(w)
        except Exception as e:  # noqa: BLE001  (without it fp_gap adds 0, as before Sunday)
            warnings.append(f"FantasyPros: {type(e).__name__}: {e}"[:200])
    try:
        sw = season_weeks(st["espn_defaults"], games, season, week)
    except Exception as e:  # noqa: BLE001  (season dots are optional; say why they're missing)
        sw = None
        warnings.append(f"ESPN season read: {type(e).__name__}")
    return Shared(now, season, week, games, snaps, vs, weather, slp, sw, warnings, mt, fp)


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
    receipts_past: dict[str, Any] | None = None,
    opening_line: bool = True,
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
            receipts=receipts_past,
            fp=sh.fp,
            opening_line=opening_line,
        )
    )


# ---------- Receipts' inputs ----------

BOX_KIND = "espn_boxscore"


def graded_boxes(store: RawStore, league_id: str, season: int,
                 after: dict[int, datetime]) -> dict[int, tuple[Any, datetime]]:  # fmt: skip
    """The newest stored box score of each week read at or after ``after[week]`` (its
    grading time), with when it was read; only this league's (ESPN echoes its id)."""
    best: dict[int, Any] = {}
    for rec in store.records(BOX_KIND, ok_only=True):
        w = rec.meta.get("week")
        if (rec.meta.get("season") == season and w in after
                and datetime.fromisoformat(rec.fetched_at) >= after[w]):  # fmt: skip
            best.setdefault(w, []).append(rec)
    out = {}
    for w, recs in best.items():
        for rec in reversed(recs):
            body = store.read_json(rec)
            if str(body.get("id", league_id)) == str(league_id):
                out[w] = (body, datetime.fromisoformat(rec.fetched_at))
                break
    return out


def kept_weeks(st: RawStore, league_key: str, team: str, season: int) -> dict[int, list]:
    """This member's kept payloads by week, oldest first."""
    out: dict[int, list] = {}
    for rec in st.records(KIND, ok_only=True):
        m = rec.meta
        if (m.get("league"), m.get("team"), m.get("season")) == (league_key, team, season):
            out.setdefault(int(m["week"]), []).append(rec)
    return out


def receipt_inputs(espn: RawStore, kept: RawStore, league_id: str, league_key: str | None,
                   team: str, sh: Shared) -> dict[str, Any]:  # fmt: skip
    """Every finished week's receipts for one member (``build`` adds the week in play's
    frozen calls): ESPN's stand-in before Film Room's first week, then Film Room's frozen
    calls from the kept payloads, graded on the box score read after each week's
    ``grade_at``. A week past its grading time with no such read is read now, once."""
    reg = sh.games.filter((pl.col("season") == sh.season) & (pl.col("game_type") == "REG"))
    kicks = reg.group_by("week").agg(first=pl.col("kickoff").min(), last=pl.col("kickoff").max())
    first_kick = {int(w): f for w, f, _ in kicks.iter_rows()}
    at = {int(w): receipts.grade_at(lk) for w, _, lk in kicks.iter_rows() if w < sh.week}
    weeks = kept_weeks(kept, league_key, team, sh.season) if league_key else {}
    frozen_at = datetime.fromisoformat(rule.frozen()["created"])
    first = receipts.first_live_week(first_kick, frozen_at, weeks, sh.week)

    due = {w: t for w, t in at.items() if sh.now >= t}
    boxes = graded_boxes(espn, league_id, sh.season, due)
    missing = sorted(set(due) - set(boxes))
    if missing:
        client = EspnLeague(league_id, espn)
        try:
            for w in missing:
                try:
                    boxes[w] = (client.boxscore(sh.season, w), sh.now)
                except EspnError as e:
                    sh.warnings.append(f"Receipts: week {w} box score: {e}"[:200])
        finally:
            client.close()

    items: list[dict[str, Any]] = []
    left: dict[str, int] = {}
    for w in sorted(at):
        box = boxes.get(w)
        rows = receipts.box_rows(box[0], w, team) if box else None
        if w < first:
            if box and rows is not None:
                items += receipts.stand_in(w, rows, box[1])
            continue
        recs = weeks.get(w)
        if not recs:
            continue
        last = kept.read_json(recs[-1])
        first_kept = datetime.fromisoformat(recs[0].fetched_at)
        for c in receipts.film_room_calls(last, first_kept):
            if box and rows is not None:
                r, why = receipts.grade_call(c, last["players"], w, rows, box[1])
                if why:
                    left[why] = left.get(why, 0) + 1
            else:
                r = receipts.pending_call(c, last["players"], w, last["lineup"], at[w])
            if r:
                items.append(r)
    return {"first_live": first, "items": items, "left_out": left}


def receipts_or_none(st: dict[str, RawStore], league_id: str, league_key: str | None,
                     team: str, sh: Shared) -> dict[str, Any] | None:  # fmt: skip
    """Receipts' inputs, or None (and a warning) if they fail: the week is still written."""
    try:
        return receipt_inputs(st["espn"], st["week_payloads"], league_id, league_key, team, sh)
    except Exception as e:  # noqa: BLE001  (Receipts are one tab; say why they're missing)
        sh.warnings.append(f"Receipts: {type(e).__name__}: {e}"[:200])
        return None


# ---------- the League map's inputs ----------

TX_KIND = "espn_transactions"
SEASON_KIND = "espn_league_season"


def _final(store: RawStore, kind: str, league_id: str, season: int, week: int,
           after: datetime) -> Any | None:  # fmt: skip
    """This league's newest stored read of (season, week) taken after ``after``, or None.

    The store is shared by every league and a read's meta doesn't say whose it is, so the
    league is the id ESPN echoes in the body. Found Dec 3: without this check, once Luis
    added a second league (Nov 29), each League map was rebuilt from whichever league's
    rosters were read last, and both maps listed the same trades."""
    for rec in reversed(list(store.records(kind, ok_only=True))):
        m = rec.meta
        if (
            m.get("season") == season
            and m.get("week") == week
            and datetime.fromisoformat(rec.fetched_at) >= after
        ):
            body = store.read_json(rec)
            if str(body.get("id")) == str(league_id):
                return body
    return None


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
            box = _final(st, BOX_KIND, league_id, season, w, settled)
            box = box or client.boxscore(season, w)
            timeline.append((w, league_map.box_owners(box, w)))
        timeline.append((week, league_map.league_owners(body)))
        txs = []
        for w in range(1, week + 1):
            settled = last_kick.get(w, sh.now) + timedelta(days=2)
            tx = _final(st, TX_KIND, league_id, season, w, settled) if settled <= sh.now else None
            if tx is None:
                params = [("view", "mTransactions2"), ("scoringPeriodId", str(w))]
                tx = client.get(season, params, TX_KIND, {"week": w})
            txs.append(tx)
        schedules = [(season, body["schedule"])]
        prev = _final(st, SEASON_KIND, league_id, season - 1, 0, datetime(season, 3, 1, tzinfo=UTC))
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
    with writer_lock():
        return _run(sb, now=now, week=week, dry_run=dry_run)


def _run(sb: Supabase, *, now: datetime | None, week: int | None,
         dry_run: bool) -> list[str]:  # fmt: skip
    st = stores()
    now = now or datetime.now(UTC).replace(microsecond=0)
    sh = shared(st, now, week)
    out = [f"week {sh.week} as of {iso_z(now)}" + "".join(f"; {w}" for w in sh.warnings)]
    logos = None if dry_run else Logos(st["logos"], sb, now)  # a dry run uploads nothing
    by_league: dict[str, list[Member]] = {}
    for m in sb.members(sh.season):
        by_league.setdefault(m.league_id, []).append(m)
    # One league or member that fails (a league turned private, settings the parser
    # doesn't know) is a NOT written line, never the end of everyone's run (Nov 28: users
    # add their own leagues now). Messages are ESPN's redacted ones or the error's type.
    with logins(league_logins(sb, by_league.values())):
        for ms in by_league.values():
            try:
                body = read_league(st["espn"], ms[0].external_id, sh.season, sh.week)
            except (EspnError, ValueError) as e:
                out.extend(f"{_tag(m)}: NOT written, ESPN read failed ({e})" for m in ms)
                continue
            for m in ms:
                try:
                    out.append(write_member(sb, st, sh, m, body, logos, dry_run=dry_run)[0])
                except Exception as e:  # noqa: BLE001 (isolate one member; logged, exit 1)
                    out.append(f"{_tag(m)}: NOT written, {type(e).__name__}")
    out.extend(f"warning: {w}" for w in (logos.warnings if logos else []))
    return out


def write_member(sb: Supabase, st: dict[str, RawStore], sh: Shared, m: Member,
                 body: dict[str, Any], logos: Logos | None, *,
                 dry_run: bool = False) -> tuple[str, dict[str, Any] | None]:  # fmt: skip
    """One member's payload: built, checked, kept and upserted. Returns the log line (no
    league ID) and the payload, or None when it failed its checks."""
    prior = prior_payloads(st["week_payloads"], m.league_id, m.team_id, sh.season, sh.week)
    md = map_inputs(
        st["espn"], st["espn_defaults"], m.external_id, body, sh, m.league_id, m.team_id
    )
    rc = receipts_or_none(st, m.external_id, m.league_id, m.team_id, sh)
    p = build_for(sh, body, m.team_id, prior, logos, md, rc, rule.opening_line_for(m.user_id))
    bad = payload.problems(p)
    tag = _tag(m)
    if bad:
        return f"{tag}: NOT written, {len(bad)} problems: {'; '.join(bad[:3])}", None
    if dry_run:
        return f"{tag}: ok (dry run), {len(p['calls'])} calls", p
    keep(st["week_payloads"], m.league_id, m.team_id, p)
    sb.upsert_week(m, sh.season, sh.week, p)
    calls = ", ".join(
        f"{c['state']} {c['position']}" for c in p["calls"] if c["kind"] == "start_sit"
    )
    return f"{tag}: written, {len(p['calls'])} calls ({calls or 'no pairs'})", p


def league_logins(sb: Supabase, leagues: Iterable[list[Member]]) -> dict[str, dict[str, str]]:
    """Each league's ESPN sign-in: the first member's who has one (Nov 29: a private league
    reads with it; a public one reads the same either way). Leagues with none read without."""
    out: dict[str, dict[str, str]] = {}
    seen: dict[str, dict[str, str] | None] = {}
    for ms in leagues:
        for m in ms:
            if m.user_id not in seen:
                try:
                    seen[m.user_id] = sb.espn_login(m.user_id)
                except SupabaseError:
                    seen[m.user_id] = None
            if seen[m.user_id]:
                out[m.external_id] = seen[m.user_id]
                break
    return out


def _tag(m: Member) -> str:
    return f"league {m.league_id[:8]} team {m.team_id}"


@dataclass
class FirstWeek:
    written: bool
    season: int
    week: int
    calls: int
    line: str  # for the log; no league ID


def first_week(sb: Supabase, m: Member, *, now: datetime | None = None) -> FirstWeek:
    """A new member's week, written at once (the add-a-league endpoint, Nov 28), so This
    Week fills in seconds instead of at the next hourly run. The same build as ``run``."""
    st = stores()
    now = now or datetime.now(UTC).replace(microsecond=0)
    with writer_lock(), logins(league_logins(sb, [[m]])):
        sh = shared(st, now)
        logos = Logos(st["logos"], sb, now)
        body = read_league(st["espn"], m.external_id, sh.season, sh.week)
        line, p = write_member(sb, st, sh, m, body, logos)
    return FirstWeek(p is not None, sh.season, sh.week, len(p["calls"]) if p else 0, line)


# ---------- one writer at a time ----------

LOCK_WAIT = 180.0  # seconds; a writer run takes about 7 s on Railway (Nov 28)


@contextlib.contextmanager
def writer_lock(wait: float = LOCK_WAIT, *, sleep: Callable[[float], None] = time.sleep,
                clock: Callable[[], float] = time.monotonic) -> Iterator[None]:  # fmt: skip
    """The worker's runs and the endpoint's first weeks both keep payload copies and upsert
    rows from one data folder, so they take turns (``flock`` on ``data/writer.lock``).
    Raises TimeoutError after ``wait`` seconds."""
    path = data_dir() / "writer.lock"
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a") as f:
        start = clock()
        while True:
            try:
                fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
                break
            except BlockingIOError:
                if clock() - start > wait:
                    raise TimeoutError("another writer holds the lock") from None
                sleep(0.5)
        try:
            yield
        finally:
            fcntl.flock(f, fcntl.LOCK_UN)


def local(league_id: str, team: str, *, now: datetime | None = None,
          week: int | None = None) -> dict[str, Any]:  # fmt: skip
    """A payload for one team without Supabase (nothing kept, nothing frozen)."""
    st = stores()
    now = now or datetime.now(UTC).replace(microsecond=0)
    sh = shared(st, now, week)
    body = read_league(st["espn"], league_id, sh.season, sh.week)
    md = map_inputs(st["espn"], st["espn_defaults"], league_id, body, sh, None, team)
    rc = receipts_or_none(st, league_id, None, team, sh)
    p = build_for(sh, body, team, [], None, md, rc)
    for w in sh.warnings:
        print(f"warning: {w}")
    return p


__all__ = ["FirstWeek", "due", "first_week", "keep", "local", "prior_payloads", "receipt_inputs",
           "run", "season_of", "shared", "write_member", "writer_lock", "writer_week"]  # fmt: skip
