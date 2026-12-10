"""Command line: ``uv run filmroom ...``.

Commands that call The Odds API read ODDS_API_KEY from the environment; run
them under ``with-secrets ../secrets/odds-api.env -- uv run filmroom ...``.
``espn pull`` reads ESPN_LEAGUE_ID_PUBLIC the same way from
``../secrets/espn.env``; the ID is never printed.
"""

from __future__ import annotations

import argparse
import os
import sys
from collections import Counter
from datetime import datetime, timedelta
from pathlib import Path

import polars as pl

from filmroom import nflverse
from filmroom.config import REPO_ROOT, data_dir
from filmroom.odds import backfill as bf
from filmroom.odds.api import FANTASY_MARKETS, Budget, BudgetExceeded, OddsApi, OddsApiError
from filmroom.odds.parse import stored_props
from filmroom.schedule import Game, fetch_games_csv, parse_games_csv
from filmroom.store import RawStore, iso_z, utc_now

NFLVERSE_SEASONS = "2018-2026"


def current_season() -> int:
    now = utc_now()
    return now.year if now.month >= 3 else now.year - 1


def parse_seasons(spec: str) -> list[int]:
    out: list[int] = []
    for part in spec.split(","):
        if "-" in part:
            lo, hi = part.split("-")
            out.extend(range(int(lo), int(hi) + 1))
        else:
            out.append(int(part))
    return out


def odds_store() -> RawStore:
    return RawStore(data_dir() / "raw" / "odds_api")


def load_games(path: str | None) -> list[Game]:
    if path:
        return parse_games_csv(Path(path).read_text())
    return parse_games_csv(fetch_games_csv(RawStore(data_dir() / "raw" / "nflverse")))


def api_key() -> str:
    key = os.environ.get("ODDS_API_KEY")
    if not key:
        sys.exit("ODDS_API_KEY is not set. Run under: with-secrets ../secrets/odds-api.env -- ...")
    return key


def csv_list(s: str) -> list[str]:
    return [x for x in s.split(",") if x]


def cmd_plan(args: argparse.Namespace) -> int:
    weeks = bf.plan(
        load_games(args.schedule),
        now=utc_now(),
        seasons=parse_seasons(args.seasons),
        minutes_before=args.minutes_before,
        game_ids=args.game,
    )
    n_m, n_r = len(args.markets), len(args.regions)
    by_season = Counter()
    for w in weeks:
        by_season[w.season] += len(w.targets)
    for season, n in sorted(by_season.items()):
        print(f"{season}: {n} games")
    total = bf.estimate(weeks, n_markets=n_m, n_regions=n_r)
    print(
        f"total: {total.games} games in {total.weeks} weeks, at most {total.credits} credits "
        f"({bf.HISTORICAL_MULTIPLIER} x {n_m} markets x {n_r} region(s) per game + 1 per week)"
    )
    left = bf.estimate(
        bf.pending(weeks, odds_store(), args.markets, args.regions), n_markets=n_m, n_regions=n_r
    )
    print(f"not yet stored: {left.games} games, at most {left.credits} credits")
    return 0


def cmd_backfill(args: argparse.Namespace) -> int:
    store = odds_store()
    weeks = bf.plan(
        load_games(args.schedule),
        now=utc_now(),
        seasons=parse_seasons(args.seasons),
        minutes_before=args.minutes_before,
        game_ids=args.game,
    )
    api = OddsApi(api_key(), store, budget=Budget(args.max_credits, reserve=args.reserve))
    runner = bf.Backfill(api, store, markets=args.markets, regions=args.regions)
    try:
        report = runner.run(weeks)
    except OddsApiError as e:
        print(f"stopped: {e}", file=sys.stderr)
        return 1
    print(
        f"fetched {len(report.fetched)}, already stored {len(report.skipped)}, "
        f"unmatched {len(report.unmatched)}, failed {len(report.failed)}; "
        f"credits spent this run: {api.budget.spent if api.budget else '?'}"
    )
    if report.unmatched:
        print("unmatched:", ", ".join(report.unmatched))
    if report.stopped:
        print(f"stopped early: {report.stopped}")
    return 0 if not report.failed else 1


def cmd_snapshot(args: argparse.Namespace) -> int:
    store = odds_store()
    budget = None if args.dry_run else Budget(args.max_credits, reserve=args.reserve)
    api = OddsApi(api_key(), store, budget=budget)
    now = utc_now()
    events = api.events(commence_from=now, commence_to=now + timedelta(days=args.days))
    if args.event:
        events = [e for e in events if e["id"] in set(args.event)]
    per_event = len(args.markets) * len(args.regions)
    for e in events:
        print(f"{e['commence_time']}  {e['away_team']} @ {e['home_team']}  {e['id']}")
    print(f"{len(events)} events, at most {len(events) * per_event} credits")
    if args.dry_run:
        return 0
    try:
        for e in events:
            data, rec = api.event_odds(e["id"], args.markets, args.regions)
            print(
                f"{e['away_team']} @ {e['home_team']}: {len(data.get('bookmakers', []))} books, "
                f"cost {rec.quota.get('last')}, left {rec.quota.get('remaining')}"
            )
    except (BudgetExceeded, OddsApiError) as e:
        print(f"stopped: {e}", file=sys.stderr)
        return 1
    return 0


def cmd_lines(args: argparse.Namespace) -> int:
    """Snapshot every upcoming game's spread and total (line movement, the line at the lock)."""
    api = OddsApi(api_key(), odds_store(), budget=Budget(args.max_credits, reserve=args.reserve))
    try:
        api.events()  # free; its quota headers are what lets --reserve stop the paid call
        data, rec = api.game_odds(args.markets, args.regions)
    except (BudgetExceeded, OddsApiError) as e:
        print(f"stopped: {e}", file=sys.stderr)
        return 1
    books = sum(len(g.get("bookmakers", [])) for g in data)
    print(
        f"{rec.fetched_at}: {len(data)} games, {books} book quotes; "
        f"cost {rec.quota.get('last')}, left {rec.quota.get('remaining')}"
    )
    return 0


def cmd_export(args: argparse.Namespace) -> int:
    df = stored_props(odds_store())
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    df.write_parquet(out)
    print(
        f"{df.height} rows, {df['event_id'].n_unique()} events, "
        f"{df['bookmaker'].n_unique()} books, {df['market'].n_unique()} markets -> {out}"
    )
    return 0


def espn_store() -> RawStore:
    return RawStore(data_dir() / "raw" / "espn")


def nflverse_store() -> RawStore:
    return RawStore(data_dir() / "raw" / "nflverse")


def cmd_espn_pull(args: argparse.Namespace) -> int:
    from filmroom.espn.client import EspnError, EspnLeague, last_completed_week

    league = EspnLeague(os.environ.get("ESPN_LEAGUE_ID_PUBLIC", ""), espn_store())
    try:
        for season in parse_seasons(args.seasons):
            status = league.settings(season).get("status", {})
            last = last_completed_week(status)
            have = {
                r.meta["week"]
                for r in league.store.records("espn_boxscore", ok_only=True)
                if r.meta.get("season") == season
            }
            todo = [w for w in range(1, last + 1) if args.refresh or w not in have]
            for week in todo:
                league.boxscore(season, week)
            stored = last - len(todo)
            print(
                f"{season}: weeks 1-{last} complete; fetched {len(todo)}, already stored {stored}"
            )
    except EspnError as e:
        print(f"stopped: {e}", file=sys.stderr)
        return 1
    finally:
        league.close()
    return 0


def cmd_espn_export(args: argparse.Namespace) -> int:
    from filmroom.espn.parse import stored_player_weeks

    df = stored_player_weeks(espn_store())
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    df.write_parquet(out)
    weeks = df.select("season", "week").unique().height
    print(f"{df.height} player-weeks in {weeks} weeks -> {out}")
    return 0


def defaults_store() -> RawStore:
    return RawStore(data_dir() / "raw" / "espn_defaults")


def coming_week(games: pl.DataFrame, season: int, now) -> int:
    """The first regular-season week with a game that hasn't kicked off."""
    ahead = games.filter(
        (pl.col("season") == season) & (pl.col("game_type") == "REG") & (pl.col("kickoff") > now)
    )
    if ahead.is_empty():
        sys.exit(f"no {season} regular-season games left to snapshot")
    return int(ahead["week"].min())


def cmd_defaults_pull(args: argparse.Namespace) -> int:
    from filmroom.espn.defaults import DefaultsError, EspnDefaults, latest_reads

    espn = EspnDefaults(defaults_store())
    have = latest_reads(espn.store)
    current = current_season()
    try:
        for season in parse_seasons(args.seasons):
            if season in have and season != current and not args.refresh:
                print(f"{season}: already stored")
                continue
            rec = espn.players(season, 1, purpose="history")
            print(f"{season}: stored ({rec.size:,} bytes)")
    except DefaultsError as e:
        print(f"stopped: {e}", file=sys.stderr)
        return 1
    finally:
        espn.close()
    return 0


def cmd_defaults_snapshot(args: argparse.Namespace) -> int:
    """Save the coming week's projections before kickoff, for the rewrite check."""
    from filmroom.espn.defaults import DefaultsError, EspnDefaults, player_weeks

    now = utc_now()
    season = current_season()
    games = nflverse.games(nflverse_store())
    week = args.week or coming_week(games, season, now)
    started = games.filter(
        (pl.col("season") == season) & (pl.col("week") == week) & (pl.col("kickoff") <= now)
    ).height
    espn = EspnDefaults(defaults_store())
    try:
        rec = espn.players(season, week, purpose=f"snapshot week {week}")
    except DefaultsError as e:
        print(f"stopped: {e}", file=sys.stderr)
        return 1
    finally:
        espn.close()
    rows = player_weeks(espn.store.read_json(rec), season)
    n = sum(r["week"] == week and r["projected"] is not None for r in rows)
    print(f"{season} week {week}: {n} players with a projection, saved {rec.fetched_at}")
    if started:
        print(f"note: {started} week-{week} game(s) had already kicked off")
    return 0


def cmd_defaults_export(args: argparse.Namespace) -> int:
    from filmroom.espn.defaults import stored_player_weeks

    df = stored_player_weeks(defaults_store(), nflverse.games(nflverse_store()))
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    df.write_parquet(out)
    seasons = df["season"].unique().sort().to_list()
    weeks = df.select("season", "week").unique().height
    print(f"{df.height} player-weeks in {weeks} weeks, seasons {seasons} -> {out}")
    return 0


def cmd_defaults_compare(args: argparse.Namespace) -> int:
    """The forward half of the recomputation check (docs/research.md)."""
    from filmroom.espn.defaults import DefaultsError, rewrite_check

    season = args.season or current_season()
    try:
        r = rewrite_check(defaults_store(), nflverse.games(nflverse_store()), season, args.week)
    except DefaultsError as e:
        sys.exit(str(e))
    print(
        f"{season} week {args.week}: snapshots {', '.join(r.snapshots)}; after the week {r.after}"
    )
    print(f"  players with a snapshot before their kickoff: {r.compared}")
    print(f"  unchanged: {r.identical}")
    print(f"  ruled out after the snapshot (projection went to 0): {r.ruled_out}")
    print(f"  other changes: {r.changed}, mean size {r.mean_abs_change:.2f} pts")
    if r.corr_with_outcome is not None:
        print(
            f"  correlation of those changes with (actual - snapshot): {r.corr_with_outcome:+.2f}"
        )
    return 0


def cmd_nflverse_pull(args: argparse.Namespace) -> int:
    store = nflverse_store()
    seasons = parse_seasons(args.seasons)
    current = current_season()
    nflverse.fetch_games(store)
    got = nflverse.fetch(store, "players", [None], refresh=True)
    for name in ("stats_week", "snap_counts", "injuries", "rosters_weekly", *args.extra):
        got += nflverse.fetch(store, name, [s for s in seasons if s != current])
        if current in seasons:
            got += nflverse.fetch(store, name, [current], refresh=True)
    print(f"games.csv and {len(got)} files fetched; completed seasons already stored were skipped")
    return 0


def load_backtest_inputs(seasons: list[int]):
    from filmroom.espn.parse import stored_player_weeks

    pw = stored_player_weeks(espn_store()).filter(pl.col("season").is_in(seasons))
    store = nflverse_store()
    games = nflverse.games(store)
    stats = nflverse.load(store, "stats_week", seasons)
    rosters = nflverse.load(store, "rosters_weekly", seasons)
    return pw, stats, rosters, games


def cmd_backtest_baseline(args: argparse.Namespace) -> int:
    from filmroom.backtest import baseline, grade
    from filmroom.pit import Sources

    seasons = parse_seasons(args.seasons)
    pw, stats, rosters, games = load_backtest_inputs(seasons)
    if pw.is_empty():
        sys.exit("no ESPN box scores stored; run `filmroom espn pull` first")
    for line in baseline.league_baseline(pw):
        print(line)
    sources = Sources()
    sources.add("stats", baseline.stats_source(stats, games), after_game=True)
    scored, allowances = baseline.trailing_vs_espn(pw, sources, rosters, games)
    p = grade.paired(scored, "espn", "trail")
    print("\nESPN projection vs. trailing 4-game average (nflverse, rebuilt at each pair's lock):")
    print(f"  close pairs (gap < 3) where both pick: {p.n}")
    print(f"  ESPN projection right {p.first}")
    print(f"  trailing average right {p.second}")
    print(f"  they disagree on {p.disagree}; ESPN right on {p.first_wins}")
    pts = p.points_per_disagreement
    print(f"  ESPN's pick minus the average's pick, on disagreements: {pts:+.2f} pts")
    for name in (("espn", p.first), ("trail", p.second)):
        grade.check_plausible(*name)
    print("  allowances used: " + (", ".join(sorted(allowances)) or "none"))
    return 0


def cmd_backtest_history(args: argparse.Namespace) -> int:
    from filmroom.backtest import grade, history
    from filmroom.espn.defaults import PROJECTION_ALLOWANCE, stamped, stored_player_weeks
    from filmroom.espn.parse import stored_player_weeks as league_player_weeks
    from filmroom.pit import LeakageError

    seasons = parse_seasons(args.seasons)
    store = nflverse_store()
    games = nflverse.games(store)
    pw = stored_player_weeks(defaults_store(), games).filter(pl.col("season").is_in(seasons))
    if pw.is_empty():
        sys.exit("no ESPN default-league seasons stored; run `filmroom espn defaults pull` first")
    print("ESPN's projection, every player (default PPR league), finished weeks only")
    print("QB/RB/WR/TE projected 5+: mean miss, correlation, share beating the projection;")
    print("pairs: same position and week, RB/WR/TE, both projected 5+\n")
    print("season weeks players  miss   corr  beat  close (gap < 3)                    gap 3-5")
    alarms = []
    for r in history.by_season(pw):
        print(
            f"{r.season}  {r.weeks:5} {r.players:7}  {r.mae:4.2f}  {r.corr:5.3f}  {r.beat:4.0%}"
            f"  {r.close}  {r.wide.rate:5.1%}"
        )
        try:
            grade.check_plausible(f"{r.season} close calls", r.close)
        except LeakageError as e:
            alarms.append(str(e))
    league = league_player_weeks(espn_store())
    if not league.is_empty():
        a = history.league_agreement(pw, league)
        print(
            f"\nsame player and week in Luis's league box scores: {a.identical} of {a.compared} "
            f"projections identical (largest difference {a.max_abs_diff:.2f})"
        )
    rosters = nflverse.load(store, "rosters_weekly", seasons)
    live = pw.filter(
        pl.col("position").is_in(["QB", "RB", "WR", "TE"]) & (pl.col("projected") >= 5)
    )
    st = stamped(live, rosters, games)
    print(
        f"stamped at kickoff through nflverse rosters: {st.height} of {live.height} "
        f"QB/RB/WR/TE player-weeks projected 5+"
    )
    print(f"allowance when used as a feature: {PROJECTION_ALLOWANCE.why}")
    for msg in alarms:
        print(f"ALARM: {msg}")
    return 1 if alarms else 0


def cmd_fantasypros_pull(args: argparse.Namespace) -> int:
    from filmroom import fantasypros

    for line in fantasypros.fetch(RawStore(data_dir() / "raw" / "dynastyprocess")):
        print(f"stored {line}")
    return 0


def fp_sunday_store() -> RawStore:
    return RawStore(data_dir() / "raw" / "fantasypros")


def cmd_fp_sunday_pull(args: argparse.Namespace) -> int:
    """Crawl FantasyPros' past weekly ranking pages (robots.txt crawl delay, resumable)."""
    from filmroom import fp_sunday

    games = nflverse.games(nflverse_store())
    pages = fp_sunday.pages_for(games, parse_seasons(args.seasons), csv_list(args.positions))
    if args.last_week:
        cut = args.last_week
        pages = [pg for pg in pages if pg[0] < max(p[0] for p in pages) or pg[1] <= cut]
    store = fp_sunday_store()
    again = fp_sunday.unreadable(store) & set(pages) if args.refetch_empty else set()
    todo = len([pg for pg in pages if pg not in fp_sunday.stored(store)])
    print(f"{len(pages)} pages, {todo} not stored yet, {len(again)} to refetch", flush=True)
    n = fp_sunday.fetch(store, pages, progress=lambda m: print(m, flush=True), refetch=again)
    print(f"stored {n} pages")
    return 0


def fftoday_store() -> RawStore:
    return RawStore(data_dir() / "raw" / "fftoday")


def cmd_fftoday_pull(args: argparse.Namespace) -> int:
    """Crawl FFToday's past weekly projection pages (5 s apart, resumable)."""
    from filmroom import fftoday

    games = nflverse.games(nflverse_store())
    pages = fftoday.pages_for(games, parse_seasons(args.seasons), csv_list(args.positions))
    store = fftoday_store()
    have = {pg[:3] for pg in fftoday.stored(store) if pg[3] == 0}
    print(
        f"{len(pages)} weeks x positions, {len([p for p in pages if p not in have])} not started",
        flush=True,
    )
    n = fftoday.fetch(store, pages, progress=lambda m: print(m, flush=True))
    print(f"stored {n} pages")
    return 0


def cmd_fftoday_check(args: argparse.Namespace) -> int:
    """Pages, rows, name matches and how far FFToday sits from ESPN. Reads no results."""
    from filmroom import fftoday

    rows, bad = fftoday.projections(fftoday_store())
    seasons = parse_seasons(args.seasons)
    rows = rows.filter(pl.col("season").is_in(seasons))
    print(f"rows: {rows.height}; unreadable pages: {len(bad)}")
    for b in bad[:20]:
        print(f"  {b}")
    frame = (
        pl.read_parquet(args.endpoint_frame)
        .filter(pl.col("season").is_in(seasons) & pl.col("position").is_in(list(fftoday.POS_IDS)))
        .select("season", "week", "espn_id", "name", "team", "position", "projected")
        .join(rows.select("season", "week", "position").unique(), on=["season", "week", "position"])
    )  # weeks with that position's pages stored
    m = fftoday.match(rows, frame)
    cfg = pl.Config(tbl_rows=-1, tbl_cols=-1, tbl_width_chars=160, float_precision=2)
    with cfg:
        print("\nFFToday rows matched to a backtest player-week (ESPN projected 5+), by how:")
        print(
            m.group_by("season", "how")
            .len()
            .sort("season", "how")
            .pivot("how", index="season", values="len")
        )
        same_name = (
            m.filter(pl.col("espn_id").is_null())
            .with_columns(nm=fftoday.norm_name(pl.col("name")))
            .join(
                frame.with_columns(nm=fftoday.norm_name(pl.col("name"))).select(
                    "season", "week", "nm", f_team="team"
                ),
                on=["season", "week", "nm"],
            )
        )
        print(f"unmatched rows whose name is in the week on another team: {same_name.height}")
        print(same_name.select("season", "week", "name", "team", "f_team").head(10))
        got = frame.join(
            m.drop_nulls("espn_id").select("season", "week", "espn_id", "fft_pts"),
            on=["season", "week", "espn_id"], how="left",
        )  # fmt: skip
        print("\nbacktest player-weeks with an FFToday number, and FFToday minus ESPN:")
        print(
            got.group_by("season", "position")
            .agg(
                n=pl.len(),
                share=pl.col("fft_pts").is_not_null().mean(),
                mean_gap=(pl.col("fft_pts") - pl.col("projected")).mean(),
                mean_abs_gap=(pl.col("fft_pts") - pl.col("projected")).abs().mean(),
                corr=pl.corr("fft_pts", "projected"),
            )
            .sort("season", "position")
        )
        print("\nhighest ESPN projections with no FFToday number:")
        print(
            got.filter(pl.col("fft_pts").is_null())
            .sort("projected", descending=True)
            .select("season", "week", "name", "team", "position", "projected")
            .head(15)
        )
    return 0


def playerids_record(sha256: str | None = None):
    """DynastyProcess's db_playerids as stored: the newest, or the one with ``sha256``."""
    dp = RawStore(data_dir() / "raw" / "dynastyprocess")
    recs = list(dp.records("dynastyprocess_playerids", ok_only=True))
    if sha256 is None:
        return dp, recs[-1]
    for rec in recs:
        if rec.sha256 == sha256:
            return dp, rec
    raise LookupError(f"db_playerids {sha256[:12]} isn't in the local store")


def fp_sunday_consensus(
    games: pl.DataFrame, ids_sha256: str | None = None
) -> tuple[pl.DataFrame, pl.DataFrame, list[str]]:
    """The archive's rows with ESPN ids, its consensus per player-week, and unread pages.
    Players map through the newest stored db_playerids, or the one with ``ids_sha256``."""
    from filmroom import fp_sunday, sleeper

    dp, rec = playerids_record(ids_sha256)
    ids = sleeper.read_ids(dp.read(rec))
    r, bad = fp_sunday.ranks(fp_sunday_store())
    r = fp_sunday.with_espn_ids(r, ids)
    return r, fp_sunday.consensus(r), bad


def cmd_fp_sunday_check(args: argparse.Namespace) -> int:
    """What the archive holds and when each page was stamped. Reads no game results."""
    from filmroom import fantasypros

    games = nflverse.games(nflverse_store())
    r, cons, bad = fp_sunday_consensus(games)
    seasons = parse_seasons(args.seasons)
    r = r.filter(pl.col("season").is_in(seasons))
    pages = r.select("season", "week", "position", "fp_stamp", "experts").unique()
    print(f"pages read: {pages.height}; unreadable: {len(bad)}")
    for b in bad:
        print(f"  {b}")
    # When was each page stamped, against its week's locks? Thursday, Saturday and
    # morning international games always lock before a Sunday stamp; the main slate is
    # Sunday's 1 PM ET window and later.
    ket = pl.col("kickoff").dt.convert_time_zone("America/New_York")
    locks = games.filter(pl.col("game_type") == "REG").select(
        pl.col("season").cast(pl.Int32), pl.col("week").cast(pl.Int64),
        lock=pl.col("kickoff") - timedelta(hours=1),
        main=(ket.dt.weekday() == 7) & (ket.dt.hour() >= 13),
    )  # fmt: skip
    served = pl.col("fp_stamp") - timedelta(hours=1) <= pl.col("lock")
    usable = (
        pages.join(locks, on=["season", "week"])
        .group_by("season", "week", "position", "fp_stamp", "experts")
        .agg(
            games=pl.len(),
            ok=served.sum(),
            main=pl.col("main").sum(),
            main_missed=(pl.col("main") & ~served).sum(),
        )
        .with_columns(
            kind=pl.when(pl.col("ok") == 0)
            .then(pl.lit("none (stamped after every lock)"))
            .when(pl.col("main_missed") == 0)
            .then(pl.lit("every Sun 1PM+ game"))
            .otherwise(pl.lit("misses some Sun 1PM+ games"))
        )
    )
    print("\npages by season, by the games they serve (stamp - 60 min <= the game's lock):")
    with pl.Config(tbl_cols=-1, tbl_width_chars=140):
        print(
            usable.group_by("season", "kind").agg(pages=pl.len()).sort("season", "kind")
            .pivot(on="kind", index="season", values="pages").fill_null(0)
        )  # fmt: skip
    et = pl.col("fp_stamp").dt.convert_time_zone("America/New_York")
    st = usable.with_columns(
        day=et.dt.strftime("%a"), date=et.dt.strftime("%Y-%m-%d"), hhmm=et.dt.strftime("%H:%M")
    )
    print("\nstamp weekday (ET), all pages:")
    print(st.group_by("day").agg(pages=pl.len()).sort("pages", descending=True))
    sun = st.filter(pl.col("day") == "Sun")
    if sun.height:
        print(
            f"Sunday stamps: earliest {sun['hhmm'].min()}, "
            f"median {sun['hhmm'].sort()[sun.height // 2]}, latest {sun['hhmm'].max()} ET"
        )
    print("\npages that miss Sunday 1 PM+ games:")
    for row in (
        st.filter(pl.col("kind") != "every Sun 1PM+ game")
        .sort("season", "week", "position").iter_rows(named=True)
    ):  # fmt: skip
        print(f"  {row['season']} wk{row['week']:>2} {row['position']:4} stamped {row['day']} "
              f"{row['date']} {row['hhmm']} ET: serves {row['ok']} of {row['games']} games, "
              f"misses {row['main_missed']} of {row['main']} Sun 1PM+")  # fmt: skip
    print("\nexperts per page (median) by season and position:")
    print(
        pages.group_by("season", "position").agg(pl.col("experts").median())
        .sort("season", "position").pivot(on="position", index="season", values="experts")
    )  # fmt: skip
    m = (
        r.group_by("position")
        .agg(ranked=pl.len(), mapped=pl.col("espn_id").is_not_null().sum())
        .sort("position")
    )
    print("\nranked rows mapped to an ESPN id:")
    for row in m.iter_rows(named=True):
        print(f"  {row['position']:4} {row['mapped']:>6} of {row['ranked']:>6} "
              f"({row['mapped'] / row['ranked']:.1%})")  # fmt: skip
    # Independent check: the same week's Friday scrape (DynastyProcess), 2020 on.
    try:
        fri = fantasypros.load_weekly(RawStore(data_dir() / "raw" / "dynastyprocess"), games)
    except FileNotFoundError:
        return 0
    j = cons.join(
        fri.select(pl.col("season").cast(pl.Int32), pl.col("week").cast(pl.Int64),
                   pl.col("espn_id").cast(pl.Int64), "position", fri_ecr="ecr"),
        on=["season", "week", "espn_id", "position"],
    ).filter(pl.col("season").is_in(seasons) & (pl.col("rank_ecr") <= 40))  # fmt: skip
    rho = (
        j.group_by("season", "week", "position")
        .agg(rho=pl.corr("rank_ecr", "fri_ecr", method="spearman"), n=pl.len())
        .filter(pl.col("n") >= 10)
    )
    if rho.height == 0:
        print("\nno Friday scrapes (DynastyProcess) for these seasons; they start in 2020")
        return 0
    print(
        "\nSunday rank vs the same week's Friday scrape (DynastyProcess), top 40, per page: "
        f"{rho.height} pages, median Spearman {rho['rho'].median():.3f}, "
        f"lowest {rho['rho'].min():.3f}"
    )
    for row in rho.filter(pl.col("rho") < 0.8).sort("rho").iter_rows(named=True):
        print(f"  low: {row['season']} wk{row['week']} {row['position']} rho {row['rho']:.3f}")
    return 0


def cmd_backtest_explore(args: argparse.Namespace) -> int:
    """Signal tests on the tuning seasons: ESPN's miss and close calls (backtest/explore.py)."""
    from filmroom import fantasypros
    from filmroom.backtest import explore
    from filmroom.espn.defaults import PROJECTION_ALLOWANCE, stored_player_weeks

    seasons = parse_seasons(args.seasons)
    explore.check_tuning(seasons)
    store = nflverse_store()
    games = nflverse.games(store)
    pw = stored_player_weeks(defaults_store(), games)
    rosters = nflverse.load(store, "rosters_weekly", seasons)
    pf, used = explore.player_frame(pw, rosters, games, seasons)
    pf = explore.add_context(
        pf,
        nflverse.load(store, "stats_week", seasons),
        rosters,
        nflverse.load(store, "injuries", seasons),
        games,
    )
    if args.out:
        pf.write_parquet(args.out)
    try:
        ecr = fantasypros.load_weekly(RawStore(data_dir() / "raw" / "dynastyprocess"), games)
    except FileNotFoundError:
        ecr = None
    for line in explore.report(pf, ecr):
        print(line)
    print("\nallowances:")
    print(f"  ESPN projection: {PROJECTION_ALLOWANCE.why}")
    for name, a in used.items():
        print(f"  {name}: {a.why}")
    return 0


def cmd_backtest_more(args: argparse.Namespace) -> int:
    """Second batch of free-data signal tests (backtest/explore_more.py)."""
    from filmroom import openmeteo, sleeper
    from filmroom.backtest import explore, explore_more

    pf = pl.read_parquet(args.frame)
    seasons = sorted(pf["season"].unique().to_list())
    explore.check_tuning(seasons)
    store = nflverse_store()
    games = nflverse.games(store)
    fc = openmeteo.game_forecasts(RawStore(data_dir() / "raw" / "open_meteo"), games)
    team, player = explore_more.pbp_tables(
        nflverse.load(store, "pbp", seasons, columns=explore_more.PBP_COLS), games
    )
    xfp = explore_more.xfp_table(nflverse.load(store, "ffopportunity", seasons), games)
    usage = explore_more.add_usage(pf, team, player, xfp)
    dp = RawStore(data_dir() / "raw" / "dynastyprocess")
    ids = sleeper.read_ids(dp.read(list(dp.records("dynastyprocess_playerids", ok_only=True))[-1]))
    sl = sleeper.player_weeks(RawStore(data_dir() / "raw" / "sleeper"), ids)
    from filmroom import fantasypros

    ecr = fantasypros.load_weekly(dp, games)
    for line in explore_more.report(pf, fc, usage, sl, ecr):
        print(line)
    return 0


def endpoint_frame(pf: pl.DataFrame, seasons: list[int]) -> pl.DataFrame:
    """The combined test's inputs for ``seasons``: ``pf`` (QB/RB/WR/TE/K from
    ``explore.player_frame``) plus D/ST, the Questionable tag, forecast wind and red zone."""
    from filmroom import openmeteo
    from filmroom.backtest import endpoint, explore_more
    from filmroom.espn.defaults import stored_player_weeks

    store = nflverse_store()
    games = nflverse.games(store)
    pw = stored_player_weeks(defaults_store(), games)
    dst = endpoint.with_dst_lines(endpoint.dst_rows(pw, games, seasons), games)
    team, player = explore_more.pbp_tables(
        nflverse.load(store, "pbp", seasons, columns=explore_more.PBP_COLS), games
    )
    return endpoint.frame(
        pf,
        dst,
        nflverse.load(store, "injuries", seasons),
        openmeteo.game_forecasts(RawStore(data_dir() / "raw" / "open_meteo"), games),
        team,
        player,
        games,
    )


def with_fp_inputs(df: pl.DataFrame, ids_sha256: str | None = None) -> pl.DataFrame:
    """Add ``fp_gap`` (FantasyPros' Sunday consensus) to an endpoint frame; null when the
    archive isn't stored. ``ids_sha256`` names the ID map (``fp_sunday_consensus``)."""
    from filmroom.backtest import endpoint
    from filmroom.espn.defaults import stored_player_weeks

    games = nflverse.games(nflverse_store())
    _, cons, _ = fp_sunday_consensus(games, ids_sha256)
    return endpoint.with_fp(df, cons, stored_player_weeks(defaults_store(), games))


def with_fft_inputs(df: pl.DataFrame) -> pl.DataFrame:
    """Add ``fft_gap`` (FFToday's projection minus ESPN's) to an endpoint frame; null
    columns when no FFToday page is stored."""
    from filmroom import fftoday
    from filmroom.backtest import endpoint

    rows, _ = fftoday.projections(fftoday_store())
    if rows.height == 0:
        return df.with_columns(
            fft_gap=pl.lit(None, pl.Float64), fft_gap_at=pl.lit(None, pl.Datetime("us", "UTC"))
        )
    players = df.select("season", "week", "espn_id", "name", "team", "position")
    return endpoint.with_fft(df, fftoday.match(rows, players))


def with_fp_fri_inputs(df: pl.DataFrame) -> pl.DataFrame:
    """Add ``fp_fri`` (DynastyProcess's mid-week FantasyPros scrape as a gap to ESPN,
    ``fp_gap``'s fallback); null columns when the scrapes aren't stored."""
    from filmroom import fantasypros
    from filmroom.backtest import endpoint
    from filmroom.espn.defaults import stored_player_weeks

    games = nflverse.games(nflverse_store())
    try:
        fri = fantasypros.load_weekly(RawStore(data_dir() / "raw" / "dynastyprocess"), games)
    except FileNotFoundError:
        return df.with_columns(
            fp_fri=pl.lit(None, pl.Float64), fp_fri_at=pl.lit(None, pl.Datetime("us", "UTC"))
        )
    return endpoint.with_fp_fri(df, fri, stored_player_weeks(defaults_store(), games))


def ausbet_store() -> RawStore:
    return RawStore(data_dir() / "raw" / "aussportsbetting")


def cmd_ausbet_import(args: argparse.Namespace) -> int:
    from filmroom import ausbet

    print(ausbet.import_file(ausbet_store(), Path(args.path).expanduser()))
    return 0


def open_lines(games: pl.DataFrame):
    """Per team and game, the opening lines as the closes they predict; the open-to-close
    map (fit on 2018-2021 games); the matched file rows; file rows that matched nothing."""
    from filmroom import ausbet
    from filmroom.backtest.explore import FIT

    matched, left = ausbet.match(ausbet.rows(ausbet.read_latest(ausbet_store())), games)
    t = ausbet.team_opens(matched, games)
    om = ausbet.fit_open_map(t, FIT)
    return ausbet.expected_close(t, om), om, matched, t, left


def cmd_ausbet_check(args: argparse.Namespace) -> int:
    """How the file lines up with nflverse, how far opens sit from closes, and when the
    open is stamped against each week's locks. Lines only: no fantasy results."""
    from filmroom import ausbet

    games = nflverse.games(nflverse_store())
    _, om, matched, t, left = open_lines(games)
    reg = games.filter(pl.col("game_type") == "REG")
    print(f"file rows matched to nflverse games: {matched.height}; unmatched: {left}")
    g = reg.select("game_id", "season", "spread_line", "total_line").join(
        matched.select("game_id", "spread_open", "spread_close", "total_open", "total_close"),
        on="game_id", how="left",
    )  # fmt: skip
    by = (
        g.filter(pl.col("season") >= 2014)
        .group_by("season")
        .agg(
            games=pl.len(),
            with_open=pl.col("spread_open").is_not_null().sum(),
            spread_close_mad=(pl.col("spread_close") - pl.col("spread_line")).abs().mean(),
            total_close_mad=(pl.col("total_close") - pl.col("total_line")).abs().mean(),
            spread_move=(pl.col("spread_open") - pl.col("spread_line")).abs().mean(),
            total_move=(pl.col("total_open") - pl.col("total_line")).abs().mean(),
        )
        .sort("season")
    )
    print("\nregular season, file vs nflverse's closing line (mean absolute difference):")
    with pl.Config(tbl_cols=-1, tbl_rows=-1, tbl_width_chars=140, float_precision=2):
        print(by)
    print(f"\nopen -> expected close, fit on 2018-2021: {om}")
    fit = t.filter(pl.col("season").is_in(list(range(2018, 2022))))
    a, b = om.implied
    r = fit.select(pl.corr("implied_open", "implied_close")).item()
    mad = (a + b * fit["implied_open"] - fit["implied_close"]).abs().mean()
    print(f"  implied total: r {r:.3f}; expected close misses nflverse's by {mad:.2f} on average")
    # When is the open stamped, against the week's locks?
    lock = reg.select("game_id", "season", "week", lock=pl.col("kickoff") - timedelta(hours=1))
    w = t.join(lock, on="game_id").group_by("season", "week").agg(
        first_lock=pl.col("lock").min(), latest_open=pl.col("open_at").max(),
    )  # fmt: skip
    late = w.filter(pl.col("latest_open") > pl.col("first_lock"))
    print(
        f"\nopen stamp: {ausbet.OPEN_STAMP}. Weeks where some game's open is stamped after "
        f"the week's first lock: {late.height} of {w.height} (those opens serve later locks only)"
    )
    return 0


def with_line_inputs(df: pl.DataFrame) -> pl.DataFrame:
    """Add the opening-line stand-ins (``ausbet.py``); null columns when no file is stored."""
    from filmroom.backtest import endpoint

    try:
        opens, *_ = open_lines(nflverse.games(nflverse_store()))
    except FileNotFoundError:
        return df.with_columns(
            pl.lit(None, pl.Float64).alias(c) for c in endpoint.OPEN_LINES.values()
        ).with_columns(
            pl.lit(None, pl.Datetime("us", "UTC")).alias(f"{c}_at")
            for c in endpoint.OPEN_LINES.values()
        )
    return endpoint.with_opens(df, opens)


def _endpoint_dev_frame(args: argparse.Namespace) -> pl.DataFrame:
    """The cached combined inputs, plus FantasyPros (joined fresh, so the cache holds)."""
    from filmroom.backtest import explore

    if args.endpoint_frame and Path(args.endpoint_frame).exists():
        return with_extra_inputs(
            with_line_inputs(with_fp_inputs(pl.read_parquet(args.endpoint_frame)))
        )
    pf = pl.read_parquet(args.frame)
    seasons = sorted(pf["season"].unique().to_list())
    explore.check_tuning(seasons)
    df = endpoint_frame(pf, seasons)
    if args.endpoint_frame:
        df.write_parquet(args.endpoint_frame)
    return with_extra_inputs(with_line_inputs(with_fp_inputs(df)))


def with_extra_inputs(df: pl.DataFrame) -> pl.DataFrame:
    """Inputs screened after the freeze (Dec 10): FFToday, FantasyPros' mid-week scrape,
    Sleeper, the opponent's offense for D/ST, the first game back, and the injury itself."""
    df = with_fp_fri_inputs(with_fft_inputs(df))
    df = with_first_back_inputs(with_dst_extra_inputs(with_sleeper_inputs(df)))
    return with_injury_inputs(df)


def _injury_sources(seasons: list[int]):
    """The injury report, the games played and the costs learned on 2009-2017, for
    ``injury.with_injury_inputs`` (docs/research.md, "The injury itself")."""
    from filmroom.backtest import injury

    store = nflverse_store()
    games = nflverse.games(store)
    yrs = sorted({*injury.LEARN, *seasons})
    rep = injury.report(nflverse.load(store, "injuries", yrs))
    ids = (
        nflverse.load(store, "players", [None])
        .select(pfr_player_id="pfr_id", gsis_id="gsis_id")
        .drop_nulls()
        .unique("pfr_player_id", keep="first")
    )
    snaps = (
        nflverse.load(store, "snap_counts", [y for y in yrs if y >= injury.SNAPS_FROM])
        .filter((pl.col("game_type") == "REG") & (pl.col("offense_snaps") > 0))
        .join(ids, on="pfr_player_id")
        .select("game_id", "team", "gsis_id", "position")
    )
    cols = ["player_id", "position", "season", "week", "season_type", "game_id", "team",
            "fantasy_points_ppr"]  # fmt: skip
    played = injury.played_table(nflverse.load(store, "stats_week", yrs, columns=cols), snaps)
    cq, cb = injury.learn(played, games, rep)
    return rep, played, games, cq, cb


def with_injury_inputs(df: pl.DataFrame) -> pl.DataFrame:
    """Add ``inj_q`` and ``inj_back``: one injury's cost against the average, in points."""
    from filmroom.backtest import injury

    rep, played, _, cq, cb = _injury_sources(_frame_seasons(df))
    return injury.with_q_prac(injury.with_injury_inputs(df, rep, played, cq, cb), rep)


def cmd_endpoint_injury_costs(args: argparse.Namespace) -> int:
    """The costs ``inj_q`` and ``inj_back`` read, learned on 2009-2017."""
    from filmroom.backtest import injury

    rep, played, games, cq, cb = _injury_sources([])
    q, back, lines = injury.learning_rows(played, games, rep)
    print("Expected points = base + a + b * base, on players with no game status, 2009-2017:")
    for pos, (a, b) in sorted(lines.items()):
        print(f"  {pos:3} a={a:+.2f}  b={b:+.3f}")
    for title, c, rows in (
        ("Playing while listed (Questionable; Probable before 2016)", cq, q),
        ("First game back", cb, back),
    ):
        print(f"\n{title}: {rows.height} player-games. Points against expected, as a share;")
        print("  averages, then each level's distance from the average (week bootstrap se)")
        for lv in c.levels:
            print(
                f"  {lv.factor:8} {lv.level:26} n={lv.n:5}  {lv.est:+.3f} (se {lv.se:.3f})"
                + ("" if lv.factor == "average" else f"  shrunk {lv.shrunk:+.3f}")
            )
    return 0


def with_sleeper_inputs(df: pl.DataFrame) -> pl.DataFrame:
    """Add ``sleeper_gap`` (Sleeper's archived projection minus ESPN's)."""
    from filmroom import sleeper
    from filmroom.backtest import endpoint

    dp = RawStore(data_dir() / "raw" / "dynastyprocess")
    ids = sleeper.read_ids(dp.read(list(dp.records("dynastyprocess_playerids", ok_only=True))[-1]))
    return endpoint.with_sleeper(
        df, sleeper.player_weeks(RawStore(data_dir() / "raw" / "sleeper"), ids)
    )


def _frame_seasons(df: pl.DataFrame) -> list[int]:
    return sorted(int(s) for s in df["season"].unique().to_list())


def with_dst_extra_inputs(df: pl.DataFrame) -> pl.DataFrame:
    """Add the D/ST inputs on the opponent's offense (``endpoint.with_dst_inputs``)."""
    from filmroom.backtest import endpoint

    store = nflverse_store()
    games = nflverse.games(store)
    seasons = _frame_seasons(df)
    pbp = nflverse.load(store, "pbp", seasons, columns=endpoint.OFFENSE_PBP_COLS)
    injuries = nflverse.load(store, "injuries", seasons).select(
        "season", "week", "team", "gsis_id", "report_status"
    )
    return endpoint.with_dst_inputs(df, endpoint.offense_table(pbp, games), injuries)


def with_first_back_inputs(df: pl.DataFrame) -> pl.DataFrame:
    """Add ``first_back``: snap counts (PFR ids) mapped to gsis ids through weekly rosters."""
    from filmroom.backtest import endpoint

    store = nflverse_store()
    games = nflverse.games(store)
    seasons = _frame_seasons(df)
    ids = (
        nflverse.load(store, "rosters_weekly", seasons)
        .select(pfr_player_id="pfr_id", gsis_id="gsis_id")
        .drop_nulls()
        .unique("pfr_player_id", keep="first")
    )
    snaps = (
        nflverse.load(store, "snap_counts", seasons)
        .filter((pl.col("game_type") == "REG") & (pl.col("offense_snaps") > 0))
        .join(ids, on="pfr_player_id")
        .select("game_id", "team", "gsis_id")
    )
    return endpoint.with_first_back(df, snaps, games)


def _log_recorder(args: argparse.Namespace, **fixed):
    """Appends each judged result to docs/experiment-log.csv when ``--log`` is given."""
    from filmroom.backtest import endpoint

    if not getattr(args, "log", False):
        return None

    def record(**row) -> None:
        endpoint.append_log(REPO_ROOT / endpoint.LOG, **(fixed | row))

    return record


def cmd_endpoint_dev(args: argparse.Namespace) -> int:
    """The combined test on 2018-2024: the candidate rule, pooled, read at pair locks."""
    from filmroom.backtest import endpoint

    df = _endpoint_dev_frame(args)
    rule = endpoint.RULES[args.rule]
    record = _log_recorder(
        args,
        inputs="; ".join(f"{p} {'+'.join(fs)}" for p, fs in rule.features.items()),
        fit_seasons="2018-2021",
        judged_seasons="2022-2024",
        metric="points gained per disagreement (week bootstrap); share right alongside",
        tuned_after_seeing=endpoint.TUNED_AFTER_SEEING.get(rule.name, "no"),
        source=f"filmroom backtest endpoint dev --rule {rule.name}",
    )
    base = endpoint.RULES[args.base]
    for line in endpoint.dev_report(df, rule, base=base, record=record):
        print(line)
    return 0


def cmd_endpoint_cross_dev(args: argparse.Namespace) -> int:
    """Cross-position pairs on 2018-2024 with the frozen rule, before the cross-position
    test is frozen (DESIGN.md, Platform, decided Dec 9)."""
    import json

    from filmroom.backtest import endpoint

    df = _endpoint_dev_frame(args)
    frozen = json.loads(Path(args.frozen).read_text())
    record = _log_recorder(
        args,
        inputs="; ".join(
            f"{p} {'+'.join(frozen['rule'][p])}" for p in endpoint.CROSS
        ) + " (the frozen rule, its own position's weights on each side)",
        metric="points gained per disagreement (week bootstrap); share right alongside",
        tuned_after_seeing="no",
        source="filmroom backtest endpoint cross-dev",
    )  # fmt: skip
    for line in endpoint.cross_dev_report(df, frozen, record=record):
        print(line)
    return 0


def cmd_endpoint_cross_freeze(args: argparse.Namespace) -> int:
    """Write the cross-position test's pre-registration: the frozen rule as it is, its
    weights copied (no refit)."""
    import json
    import subprocess

    from filmroom.backtest import endpoint

    src = Path(args.frozen).resolve()
    decisions = {
        "positions": csv_list(args.positions),
        "confirm_seasons": args.confirm_seasons,
        "goal": args.goal,
    }
    commit = subprocess.run(
        ["git", "rev-parse", "HEAD"], cwd=REPO_ROOT, capture_output=True, text=True, check=True
    ).stdout.strip()
    _, ids = playerids_record()  # pinned, so the one run reads the map frozen here
    prereg = endpoint.cross_preregistration(
        json.loads(src.read_text()), decisions, commit=commit,
        source=str(src.relative_to(REPO_ROOT.resolve())),
        inputs={"dynastyprocess_playerids": ids.sha256},
    )  # fmt: skip
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(prereg, indent=1, ensure_ascii=False) + "\n")
    print(f"wrote {out} (hash {prereg['hash'][:12]}); commit it before `confirm --prereg {out}`")
    return 0


def cmd_endpoint_transfer(args: argparse.Namespace) -> int:
    """Do the line slopes fit on closes carry over to the opening lines? 2018-2021 only."""
    from filmroom.backtest import endpoint

    df = _endpoint_dev_frame(args)
    rule = endpoint.RULES[args.rule]
    print(
        f"{rule.name}: ESPN's miss per unit of each line input, 2018-2021, player-weeks with "
        "an opening line; fit on the close vs on the open's expected close (other inputs "
        "the same)"
    )
    record = _log_recorder(
        args,
        kind="screen",
        fit_seasons="2018-2021",
        judged_seasons="none (check on fit seasons)",
        metric="ESPN miss slope: closing line vs opening line's expected close",
        tuned_after_seeing="no",
        source="filmroom backtest endpoint transfer",
    )
    for pos, f, n, close, opened in endpoint.transfer_check(df, rule):
        print(f"  {pos:4} {f:12} n={n:5}  close {close}  open {opened}")
        if record:
            record(
                hypothesis="opening line stands in for the close (slopes carry over)",
                inputs=f,
                positions=pos,
                result=f"close {close}; open {opened}",
                n=n,
            )
    return 0


SCREENED = {
    "fp_gap": "FantasyPros Sunday consensus",
    "fft_gap": "FFToday's projection minus ESPN's",
    "sleeper_gap": "Sleeper's projection minus ESPN's",
    "opp_sack_rate": "D/ST: the opponent's sacks taken per dropback",
    "opp_to_pg": "D/ST: the opponent's giveaways per game",
    "opp_qb_out": "D/ST: the opponent's last starting QB listed Out or Doubtful",
    "first_back": "first game back after missing his team's last game",
    "inj_q": "Questionable: his injury group and practice, cost against the average (pts)",
    "inj_back": "first game back: the injury that kept him out, cost against the average (pts)",
    "q_prac": "Questionable: last practice full +1, limited 0, did not practice -1",
}


def cmd_endpoint_screen(args: argparse.Namespace) -> int:
    """A new input on 2018-2021 only: ESPN's miss slope per position, BH q=0.10."""
    from filmroom.backtest import endpoint

    df = _endpoint_dev_frame(args)
    base = endpoint.RULES[args.rule]
    inputs = csv_list(args.input)
    res = endpoint.screen_family(df, base, inputs)
    print(
        f"{args.input}: ESPN's miss per unit, 2018-2021 only, holding ESPN's projection and "
        f"{base.name}'s inputs at each position fixed; player-weeks with the input known "
        "at their lock; Benjamini-Hochberg q=0.10 over "
        + ("the positions" if len(inputs) == 1 else "every input and position screened")
    )
    record = _log_recorder(
        args,
        kind="screen",
        inputs=args.input,
        fit_seasons="2018-2021",
        judged_seasons="none (screen on fit seasons)",
        metric=f"ESPN miss slope beyond {base.name}'s inputs, BH q=0.10",
        tuned_after_seeing="no",
        source=f"filmroom backtest endpoint screen --input {args.input}",
    )
    for r in res:
        line = (
            f"  {r.feature + ' ' if len(inputs) > 1 else ''}"
            f"{r.position:4} n={r.n:5} ({r.share:.0%} of the position's player-weeks)  "
            f"{r.slope}  per 1 SD ({r.sd:.2f}): {r.slope.est * r.sd:+.2f} pts  p={r.p:.4f}  "
            f"{'SURVIVES' if r.survives else 'out'}"
        )
        print(line)
        if record:
            record(
                hypothesis=f"{SCREENED.get(r.feature, r.feature)} adds to {base.name}",
                inputs=r.feature,
                positions=r.position,
                result=f"{r.slope} per point; p={r.p:.4f}; "
                + ("survives" if r.survives else "out"),
                n=r.n,
            )
    for f in inputs:
        skipped = [
            p for p in base.positions if (f, p) not in {(r.feature, r.position) for r in res}
        ]
        if skipped:
            print(f"  not screened ({f} never known): {', '.join(skipped)}")
    print(
        "survivors: "
        + (
            ", ".join(
                f"{r.feature} {r.position}" if len(inputs) > 1 else r.position
                for r in res
                if r.survives
            )
            or "none"
        )
    )
    return 0


def cmd_endpoint_freeze(args: argparse.Namespace) -> int:
    """Refit the candidate on 2018-2024, shrink, and write the pre-registration."""
    import json
    import subprocess

    from filmroom.backtest import endpoint
    from filmroom.backtest.explore import TUNE

    df = _endpoint_dev_frame(args)
    decisions = {
        "positions": csv_list(args.positions),
        "confirm_seasons": args.confirm_seasons,
        "goal": args.goal,
    }
    rule = endpoint.RULES[args.rule]
    weights = endpoint.fit(df, rule, TUNE, B=500, shrink=True)
    commit = subprocess.run(
        ["git", "rev-parse", "HEAD"], cwd=REPO_ROOT, capture_output=True, text=True, check=True
    ).stdout.strip()
    prereg = endpoint.preregistration(rule, weights, decisions, commit=commit)
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(prereg, indent=1, ensure_ascii=False) + "\n")
    print(f"wrote {out} (hash {prereg['hash'][:12]}); commit it before `confirm`")
    return 0


def cmd_endpoint_confirm(args: argparse.Namespace) -> int:
    """The one held-out run, from a committed pre-registration. Refuses otherwise."""
    from filmroom.backtest import endpoint, explore

    repo = REPO_ROOT
    log = repo / endpoint.LOG
    prereg = endpoint.check_confirm(Path(args.prereg), repo, log)
    seasons = parse_seasons(prereg["decisions"]["confirm_seasons"])
    store = nflverse_store()
    games = nflverse.games(store)
    from filmroom.espn.defaults import stored_player_weeks

    pw = stored_player_weeks(defaults_store(), games)
    rosters = nflverse.load(store, "rosters_weekly", seasons)
    pf, _ = explore.player_frame(pw, rosters, games, seasons, held_out=True)
    ids_sha256 = prereg.get("inputs", {}).get("dynastyprocess_playerids")
    df = with_line_inputs(with_fp_inputs(endpoint_frame(pf, seasons), ids_sha256))
    if 2026 in seasons:
        df = df.filter((pl.col("season") < 2026) | (pl.col("week") <= 9))
    missing = endpoint.missing_inputs(df, prereg["rule"])
    if missing:
        print(f"refused: no known values for {missing}; load those sources first")
        return 1
    e, passed = endpoint.confirm_result(df, prereg)
    print(f"{prereg['name']} on {prereg['decisions']['confirm_seasons']}: {e}")
    print("PASS" if passed else "DID NOT PASS")
    endpoint.append_log(
        log,
        kind="confirm",
        hypothesis=f"{prereg['name']} beats ESPN on pooled disagreements",
        inputs="frozen",
        positions="/".join(prereg["decisions"]["positions"])
        + (" cross-position" if prereg.get("pairs", {}).get("cross_position") else ""),
        fit_seasons="2018-2024",
        judged_seasons=prereg["decisions"]["confirm_seasons"],
        metric=prereg["decisions"]["goal"],
        result=str(e),
        n=e.n,
        tuned_after_seeing="no",
        config_hash=prereg["hash"],
    )
    return 0


def cmd_backtest_coverage(args: argparse.Namespace) -> int:
    """Coverage, route and location matchups: screen on 2018-2021 only (backtest/coverage.py)."""
    from filmroom.backtest import coverage
    from filmroom.backtest.explore import CHECK, FIT

    seasons = list(FIT) + (list(CHECK) if args.check else [])
    pf = pl.read_parquet(args.frame).filter(pl.col("season").is_in(seasons))
    store = nflverse_store()
    games = nflverse.games(store)
    plays = coverage.plays(
        nflverse.load(store, "pbp", seasons, columns=coverage.PBP_COLS),
        nflverse.load(store, "participation", seasons, columns=coverage.PART_COLS),
        games,
    )
    df = coverage.add_features(pf, plays)
    screened, survivors = coverage.screen(df)
    for line in [*coverage.describe(plays), "", *coverage.split_half(plays), "", *screened]:
        print(line)
    if args.check:
        for line in ["", *coverage.check(df, survivors)]:
            print(line)
    print(f"\nallowance: {coverage.ALLOWANCE_WHY}")
    return 0


def cmd_backtest_leakcheck(args: argparse.Namespace) -> int:
    from filmroom.backtest import baseline

    pw, stats, rosters, games = load_backtest_inputs(parse_seasons(args.seasons))
    ok = True
    for name, caught, msg in baseline.leakcheck(pw, stats, rosters, games):
        ok &= caught
        print(f"{'caught' if caught else 'MISSED'}: {name}\n  {msg}")
    print("leak check passed" if ok else "leak check FAILED: a planted leak got through")
    return 0 if ok else 1


def cmd_tick(args: argparse.Namespace) -> int:
    """Cron, every 15 minutes: before each lock, save the lines and ESPN's projections."""
    from filmroom import tick

    now = datetime.fromisoformat(args.now) if args.now else utc_now()
    games, warning = tick.fresh_games(nflverse_store(), now)
    if warning:
        print(f"{iso_z(now)} {warning}", file=sys.stderr)
    due = tick.locks_due(games, now)
    if due.is_empty():
        return 0
    print(f"{iso_z(now)} {tick.describe(due)}")
    if args.dry_run:
        return 0
    rc = 0
    if os.environ.get("ODDS_API_KEY"):
        lines = argparse.Namespace(
            markets=["spreads", "totals"], regions=["us"], max_credits=4, reserve=100
        )
        rc |= cmd_lines(lines)
    else:
        print("lines skipped: ODDS_API_KEY is not set", file=sys.stderr)
        rc = 1
    rc |= cmd_defaults_snapshot(argparse.Namespace(week=None))
    rc |= sleeper_snapshot(games, now)
    rc |= fp_snapshot(due, games, now)
    return rc


def fp_snapshot(due: pl.DataFrame, games: pl.DataFrame, now) -> int:
    """At a Sunday lock: FantasyPros' consensus for the coming week as it stands now, the
    frozen rule's fp_gap (``fp_sunday.read_now``; the writer reads it after the tick). At a
    Thursday, Friday or Saturday lock: a mid-week copy, saved apart and not read by the live
    rule (``fp_sunday.read_midweek``; Dec 10)."""
    import httpx

    from filmroom import fp_sunday

    locks = list(due["lock"])
    if any(fp_sunday.is_sunday(lock) for lock in locks):
        read, label = fp_sunday.read_now, "FantasyPros consensus"
    elif any(fp_sunday.is_midweek(lock) for lock in locks):
        read, label = fp_sunday.read_midweek, "FantasyPros mid-week copy (not used by the rule)"
    else:
        return 0
    season = current_season()
    week = coming_week(games, season, now)
    try:
        n = read(fp_sunday_store(), season, week)
    except (httpx.HTTPError, RuntimeError, PermissionError) as e:
        print(f"fantasypros read failed: {e}", file=sys.stderr)
        return 1
    print(f"{season} week {week}: {label} saved ({n} of 4 pages)")
    return 0 if n == len(fp_sunday.LIVE_POSITIONS) else 1


def sleeper_snapshot(games: pl.DataFrame, now) -> int:
    """Sleeper's projections for the coming week as they stand now, for the rewrite check."""
    import httpx

    from filmroom import sleeper

    season = current_season()
    week = coming_week(games, season, now)
    try:
        sleeper.fetch(
            RawStore(data_dir() / "raw" / "sleeper"), [(season, week)], purpose="lock", refresh=True
        )
    except httpx.HTTPError as e:
        print(f"sleeper snapshot failed: {e}", file=sys.stderr)
        return 1
    print(f"{season} week {week}: Sleeper projections saved")
    return 0


def cmd_weather_pull(args: argparse.Namespace) -> int:
    from filmroom import openmeteo

    games = nflverse.games(nflverse_store())
    og = openmeteo.outdoor_games(games.filter(pl.col("season").is_in(parse_seasons(args.seasons))))
    calls = openmeteo.fetch(RawStore(data_dir() / "raw" / "open_meteo"), og)
    print(f"{og.height} outdoor games; {calls} forecast calls made (dates already stored skipped)")
    return 0


def sleeper_weeks(seasons: list[int]) -> list[tuple[int, int]]:
    return [(s, w) for s in seasons for w in range(1, 18 if s <= 2020 else 19)]


def cmd_sleeper_pull(args: argparse.Namespace) -> int:
    from filmroom import sleeper

    n = sleeper.fetch(
        RawStore(data_dir() / "raw" / "sleeper"), sleeper_weeks(parse_seasons(args.seasons))
    )
    print(f"{n} Sleeper projection weeks fetched (weeks already stored skipped)")
    return 0


def cmd_store_merge(args: argparse.Namespace) -> int:
    added = RawStore(Path(args.dst)).merge_from(RawStore(Path(args.src)))
    print(f"{args.src} -> {args.dst}: {added} new records")
    return 0


# ---------- the server writer (WeekPayload) ----------


def _league_id() -> str:
    lid = os.environ.get("ESPN_LEAGUE_ID_PUBLIC", "")
    if not lid:
        sys.exit("no ESPN_LEAGUE_ID_PUBLIC; run under with-secrets ../secrets/espn.env")
    return lid


def _describe_calls(p: dict) -> list[str]:
    players = p["players"]
    out = []
    for c in p["calls"]:
        names = [players[x]["short_name"] for x in c["players"]]
        nums = " vs ".join(f"{n} {v}" for n, v in zip(names, c["film_room"], strict=True))
        pick = players[c["pick"]]["short_name"] if c["pick"] else "no pick"
        out.append(f"  {c['kind']} {c['slot']}/{c['position']} lock {c['lock']} {c['state']}: "
                   f"{nums} -> {pick}")  # fmt: skip
    return out


def cmd_writer_build(args: argparse.Namespace) -> int:
    """One team's payload to a file, without Supabase (nothing kept or frozen)."""
    import json

    from filmroom import payload
    from filmroom.writer import run as wr

    now = datetime.fromisoformat(args.now) if args.now else None
    p = wr.local(_league_id(), args.team, now=now, week=args.week)
    bad = payload.problems(p)
    Path(args.out).write_text(json.dumps(p, indent=1, ensure_ascii=False) + "\n")
    print(f"week {p['week']['week']} ({p['week']['phase']}), {len(p['players'])} players, "
          f"{len(p['games'])} games, {len(p['calls'])} calls -> {args.out}")  # fmt: skip
    print("\n".join(_describe_calls(p)))
    for b in bad:
        print(f"problem: {b}", file=sys.stderr)
    return 1 if bad else 0


def cmd_writer_replay(args: argparse.Namespace) -> int:
    """The core workflow offline: the week built from a committed replay of the writer's
    inputs (writer/replay.py), checked against the contract and written to a file."""
    import json

    from filmroom import payload
    from filmroom.writer import replay

    folder = Path(args.folder)
    meta = replay.read_json(folder / "meta.json")
    p = replay.build_week(folder)
    bad = payload.problems(p)
    Path(args.out).write_text(json.dumps(p, indent=1, ensure_ascii=False) + "\n")
    print(f"replay: {meta['what']}")
    print(f"week {p['week']['week']} ({p['week']['phase']}) as of {p['generated_at']}: "
          f"{len(p['players'])} players, {len(p['games'])} games, {len(p['calls'])} calls, "
          f"{len((p.get('receipts') or {}).get('items', []))} receipts -> {args.out}")  # fmt: skip
    print("\n".join(_describe_calls(p)))
    print(f"contract: {'ok' if not bad else f'{len(bad)} problems'}")
    for b in bad:
        print(f"problem: {b}", file=sys.stderr)
    return 1 if bad else 0


def cmd_writer_run(args: argparse.Namespace) -> int:
    """Every member's payload, checked, kept and upserted (the Railway worker's job)."""
    from filmroom.writer import run as wr
    from filmroom.writer.supabase import Supabase, SupabaseError

    now = datetime.fromisoformat(args.now) if args.now else utc_now().replace(microsecond=0)
    if args.if_due:
        why = wr.due(nflverse.games(nflverse_store()), now)
        if why is None:
            return 0
    try:
        sb = Supabase()
    except SupabaseError as e:
        print(e, file=sys.stderr)
        return 1
    try:
        lines = wr.run(sb, now=now, week=args.week, dry_run=args.dry_run)
    finally:
        sb.close()
    print("\n".join(f"{iso_z(now)} writer: {ln}" for ln in lines))
    return 1 if any("NOT written" in ln for ln in lines) else 0


def cmd_writer_q_check(args: argparse.Namespace) -> int:
    """The weekly check on the Q tag's source (Dec 9): the tag the writer read from ESPN
    before inactives against nflverse's final report. Run after ``ops/railway/pull`` and
    ``filmroom nflverse pull``. Exit 1 when any tag differs, 2 when there is nothing to check."""
    from collections import defaultdict

    from filmroom.writer import qcheck
    from filmroom.writer import run as wr

    st = RawStore(data_dir() / "raw" / "week_payloads")
    recs = [r for r in st.records(wr.KIND, ok_only=True) if r.meta.get("week") == args.week]
    season = args.season or max((r.meta.get("season") or 0 for r in recs), default=0)
    members: dict[tuple, qcheck.Kept] = defaultdict(list)
    for r in recs:
        if r.meta.get("season") == season:
            members[(r.meta.get("league"), r.meta.get("team"))].append(
                (datetime.fromisoformat(r.fetched_at), st.read_json(r))
            )
    if not members:
        print(f"no kept payloads for week {args.week}; run ops/railway/pull first")
        return 2
    report = qcheck.final_report(nflverse_store(), season, args.week)
    if report is None:
        print(f"nflverse has no final report for {season} week {args.week} yet; "
              "run `filmroom nflverse pull` again later")  # fmt: skip
        return 2
    read = qcheck.tags_read(members.values())
    last = [max(k, key=lambda x: x[0])[1] for k in members.values()]
    res = qcheck.compare(read, report, last)
    print(f"{season} week {args.week}, {len(members)} teams' payloads: {len(read)} players "
          f"with a game; the writer's Q tag and the final report agree on {res.agree}, "
          f"differ on {len(res.differ)}; {res.unmatched} not on nflverse's rosters")  # fmt: skip
    for d in res.differ:
        print(f"  {d}")
    for c in res.calls:
        print(f"  in a call: {c}")
    return 1 if res.differ else 0


def cmd_writer_setup(args: argparse.Namespace) -> int:
    """One-time: a hand-made user, the league's row and the membership (hosted changes)."""
    from filmroom.writer import league as wl
    from filmroom.writer import run as wr
    from filmroom.writer.supabase import Supabase

    lid = _league_id()
    now = utc_now()
    season = wr.season_of(now)
    games = nflverse.games(nflverse_store())
    week = wr.writer_week(games, season, now)
    lg = wl.parse(wr.read_league(espn_store(), lid, season, week), season, week)
    if args.team not in lg.teams:
        sys.exit(f"team {args.team} isn't in the league (teams: {', '.join(sorted(lg.teams))})")
    sb = Supabase()
    try:
        uid = sb.find_user(args.email)
        made = uid is None
        if uid is None:
            uid = sb.create_user(args.email, "Film Room writer test user (Nov 23)")
        league_id = sb.ensure_league("espn", lid, season, lg.name)
        sb.ensure_member(league_id, uid, args.team)
    finally:
        sb.close()
    print(f"user {uid} ({'created' if made else 'existing'}), league row {league_id}, "
          f"team {args.team} ({lg.teams[args.team]['abbrev']}), season {season}")  # fmt: skip
    return 0


def cmd_writer_reliability(args: argparse.Namespace) -> int:
    """Freeze the Matchup page's one-game reliabilities from 2018-2024 weekly stats."""
    import json

    from filmroom.writer import matchup

    stats = nflverse.load(nflverse_store(), "stats_week", matchup.TUNE, columns=[
        "season", "week", "season_type", "position", "team", "opponent_team",
        "fantasy_points_ppr"]).filter(pl.col("season_type") == "REG")  # fmt: skip
    rel = matchup.reliability(stats)
    out = {
        "_about": "One-game reliability of a defense's points allowed vs usual, by position: "
        "odd vs even weeks over 2018-2024 regular seasons, stepped down to one game with "
        "Spearman-Brown. Made by `filmroom writer reliability`; read by writer/matchup.py.",
        "seasons": [matchup.TUNE[0], matchup.TUNE[-1]],
        "positions": rel,
    }
    matchup.RELIABILITY_FILE.write_text(json.dumps(out, indent=1) + "\n")
    for pos, r in rel.items():
        print(pos, r)
    return 0


def cmd_writer_session(args: argparse.Namespace) -> int:
    """A refresh token for the demo account, written only to a pipe (ops/sim/signin)."""
    from filmroom.writer.supabase import Supabase

    if sys.stdout.isatty():
        sys.exit("this prints a credential: pipe it into the app (ops/sim/signin), not a terminal")
    sb = Supabase()
    try:
        session = sb.session_for(args.email or sb.email_of(args.user))
    finally:
        sb.close()
    sys.stdout.write(session["refresh_token"])
    return 0


def cmd_serve(args: argparse.Namespace) -> int:
    """The add-a-league endpoint (filmroom.web); on Railway, beside the worker."""
    from filmroom import web

    web.serve(args.port)
    return 0


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="filmroom")
    sub = p.add_subparsers(dest="cmd", required=True)
    odds = sub.add_parser("odds", help="The Odds API").add_subparsers(
        dest="odds_cmd", required=True
    )

    def market_opts(sp: argparse.ArgumentParser) -> None:
        sp.add_argument("--markets", type=csv_list, default=list(FANTASY_MARKETS))
        sp.add_argument("--regions", type=csv_list, default=["us"])

    def history_opts(sp: argparse.ArgumentParser) -> None:
        sp.add_argument("--seasons", default=f"2023-{current_season()}")
        sp.add_argument("--game", action="append", help="nflverse game_id; repeatable")
        sp.add_argument("--minutes-before", type=int, default=60)
        sp.add_argument("--schedule", help="local nflverse games.csv instead of downloading")
        market_opts(sp)

    sp = odds.add_parser("plan", help="count games and credits for a history pull (no API calls)")
    history_opts(sp)
    sp.set_defaults(func=cmd_plan)

    sp = odds.add_parser("backfill", help="pull pre-kickoff prop history (paid plans)")
    history_opts(sp)
    sp.add_argument("--max-credits", type=int, required=True)
    sp.add_argument("--reserve", type=int, default=100)
    sp.set_defaults(func=cmd_backfill)

    sp = odds.add_parser("snapshot", help="save current props for upcoming games")
    sp.add_argument("--event", action="append", help="Odds API event id; repeatable")
    sp.add_argument("--days", type=float, default=8)
    sp.add_argument("--max-credits", type=int, default=0)
    sp.add_argument("--reserve", type=int, default=50)
    sp.add_argument("--dry-run", action="store_true")
    market_opts(sp)
    sp.set_defaults(func=cmd_snapshot)

    sp = odds.add_parser("lines", help="save every upcoming game's spread and total")
    sp.add_argument("--markets", type=csv_list, default=["spreads", "totals"])
    sp.add_argument("--regions", type=csv_list, default=["us"])
    sp.add_argument("--max-credits", type=int, default=4)
    sp.add_argument("--reserve", type=int, default=100)
    sp.set_defaults(func=cmd_lines)

    sp = odds.add_parser("export", help="write all stored props to a parquet table")
    sp.add_argument("--out", default=str(data_dir() / "tables" / "props.parquet"))
    sp.set_defaults(func=cmd_export)

    espn = sub.add_parser("espn", help="ESPN fantasy league").add_subparsers(
        dest="espn_cmd", required=True
    )
    sp = espn.add_parser("pull", help="store box scores for every completed week")
    sp.add_argument("--seasons", default=f"2025-{current_season()}")
    sp.add_argument("--refresh", action="store_true", help="re-read weeks already stored")
    sp.set_defaults(func=cmd_espn_pull)
    sp = espn.add_parser("export", help="write stored box scores as player-weeks")
    sp.add_argument("--out", default=str(data_dir() / "tables" / "espn_player_weeks.parquet"))
    sp.set_defaults(func=cmd_espn_export)

    df = espn.add_parser(
        "defaults", help="ESPN's default PPR league: every player's projections"
    ).add_subparsers(dest="defaults_cmd", required=True)
    sp = df.add_parser("pull", help="store each season's projections and actuals")
    sp.add_argument("--seasons", default=f"2018-{current_season()}")
    sp.add_argument("--refresh", action="store_true", help="re-read past seasons already stored")
    sp.set_defaults(func=cmd_defaults_pull)
    sp = df.add_parser("snapshot", help="save the coming week's projections before kickoff")
    sp.add_argument("--week", type=int, help="default: the first week with games to come")
    sp.set_defaults(func=cmd_defaults_snapshot)
    sp = df.add_parser("export", help="write finished weeks as player-weeks")
    sp.add_argument(
        "--out", default=str(data_dir() / "tables" / "espn_default_player_weeks.parquet")
    )
    sp.set_defaults(func=cmd_defaults_export)
    sp = df.add_parser("compare", help="pre-kickoff snapshots vs. ESPN's numbers after the week")
    sp.add_argument("--week", type=int, required=True)
    sp.add_argument("--season", type=int)
    sp.set_defaults(func=cmd_defaults_compare)

    nv = sub.add_parser("nflverse", help="nflverse data").add_subparsers(
        dest="nflverse_cmd", required=True
    )
    sp = nv.add_parser("pull", help="store schedules, weekly stats, snaps, injuries, rosters")
    sp.add_argument("--seasons", default=NFLVERSE_SEASONS)
    sp.add_argument(
        "--extra", type=csv_list, default=[], help="also: pbp, ffopportunity (comma-separated)"
    )
    sp.set_defaults(func=cmd_nflverse_pull)

    fpp = sub.add_parser("fantasypros", help="FantasyPros consensus (DynastyProcess archive)")
    fps = fpp.add_subparsers(dest="fantasypros_cmd", required=True)
    sp = fps.add_parser("pull", help="store db_fpecr.parquet and db_playerids.csv")
    sp.set_defaults(func=cmd_fantasypros_pull)
    fsun = fps.add_parser(
        "sunday", help="FantasyPros' own past weekly pages (the Sunday archive)"
    ).add_subparsers(dest="fp_sunday_cmd", required=True)
    sp = fsun.add_parser("pull", help="crawl past weekly ranking pages (5 s apart, resumable)")
    sp.add_argument("--seasons", default="2018-2024")
    sp.add_argument("--positions", default="QB,RB,WR,TE,K,D/ST")
    sp.add_argument("--last-week", type=int, help="stop the last season at this week")
    sp.add_argument(
        "--refetch-empty", action="store_true", help="re-request pages stored empty or unreadable"
    )
    sp.set_defaults(func=cmd_fp_sunday_pull)
    sp = fsun.add_parser("check", help="pages, stamps, experts, ID matches (no results read)")
    sp.add_argument("--seasons", default="2018-2026")
    sp.set_defaults(func=cmd_fp_sunday_check)

    ft = sub.add_parser("fftoday", help="FFToday's weekly projections (a second forecaster)")
    fts = ft.add_subparsers(dest="fftoday_cmd", required=True)
    sp = fts.add_parser("pull", help="crawl past weekly projection pages (5 s apart, resumable)")
    sp.add_argument("--seasons", default="2018-2024")
    sp.add_argument("--positions", default="QB,RB,WR,TE")
    sp.set_defaults(func=cmd_fftoday_pull)
    sp = fts.add_parser("check", help="rows, name matches, distance from ESPN (no results read)")
    sp.add_argument("--seasons", default="2018-2024")
    sp.add_argument(
        "--endpoint-frame", default=str(data_dir() / "derived" / "endpoint_2018_2024.parquet")
    )
    sp.set_defaults(func=cmd_fftoday_check)

    ab = sub.add_parser("ausbet", help="AusSportsBetting historical odds (browser download)")
    abs_ = ab.add_subparsers(dest="ausbet_cmd", required=True)
    sp = abs_.add_parser("import", help="store a downloaded nfl.xlsx (append-only)")
    sp.add_argument("path", nargs="?", default="~/Downloads/nfl.xlsx")
    sp.set_defaults(func=cmd_ausbet_import)
    sp = abs_.add_parser("check", help="match to nflverse, open vs close, open stamps (lines only)")
    sp.set_defaults(func=cmd_ausbet_check)

    sp = sub.add_parser("tick", help="scheduled job: lines and ESPN projections before each lock")
    sp.add_argument("--now", help="pretend it is this ISO time (UTC), for checking the schedule")
    sp.add_argument("--dry-run", action="store_true", help="say what is due, fetch nothing")
    sp.set_defaults(func=cmd_tick)

    wtr = sub.add_parser("writer", help="the WeekPayload writer (Supabase week rows)")
    wsub = wtr.add_subparsers(dest="writer_cmd", required=True)
    sp = wsub.add_parser("build", help="one team's payload to a file, no Supabase")
    sp.add_argument("--team", required=True, help="the team's ESPN id")
    sp.add_argument("--week", type=int, help="default: the week in play")
    sp.add_argument("--now", help="build as of this ISO time (UTC)")
    sp.add_argument("--out", default="week_payload.json")
    sp.set_defaults(func=cmd_writer_build)
    sp = wsub.add_parser("replay", help="build a week offline from a committed replay")
    sp.add_argument(
        "folder", nargs="?", default=str(REPO_ROOT / "engine" / "replay" / "week11-sat")
    )
    sp.add_argument("--out", default="replay_payload.json")
    sp.set_defaults(func=cmd_writer_replay)
    sp = wsub.add_parser("run", help="every member's payload, checked and upserted")
    sp.add_argument("--if-due", action="store_true", help="only on the hour or at a lock")
    sp.add_argument("--dry-run", action="store_true", help="build and check, write nothing")
    sp.add_argument("--week", type=int)
    sp.add_argument("--now", help="pretend it is this ISO time (UTC)")
    sp.set_defaults(func=cmd_writer_run)
    sp = wsub.add_parser("q-check", help="weekly: the Q tags read vs nflverse's final report")
    sp.add_argument("--week", type=int, required=True)
    sp.add_argument("--season", type=int, help="default: the newest season kept for the week")
    sp.set_defaults(func=cmd_writer_q_check)
    sp = wsub.add_parser("setup", help="one-time: test user, league row, membership")
    sp.add_argument("--email", required=True)
    sp.add_argument("--team", required=True)
    sp.set_defaults(func=cmd_writer_setup)
    sp = wsub.add_parser("reliability", help="freeze the Matchup page's shrinkage (2018-2024)")
    sp.set_defaults(func=cmd_writer_reliability)
    sp = wsub.add_parser("session", help="the demo account's refresh token, to a pipe only")
    who = sp.add_mutually_exclusive_group(required=True)
    who.add_argument("--email")
    who.add_argument("--user", help="the user's id; its email is looked up (Nov 28: Luis's Gmail)")
    sp.set_defaults(func=cmd_writer_session)

    sp = sub.add_parser("serve", help="the add-a-league endpoint (filmroom.web)")
    sp.add_argument("--port", type=int, default=int(os.environ.get("PORT") or 8080))
    sp.set_defaults(func=cmd_serve)

    wp = sub.add_parser("weather", help="Open-Meteo forecasts as known before kickoff")
    sp = wp.add_subparsers(dest="weather_cmd", required=True).add_parser(
        "pull", help="JMA previous-day forecasts for every outdoor game"
    )
    sp.add_argument("--seasons", default="2018-2024")
    sp.set_defaults(func=cmd_weather_pull)

    slp = sub.add_parser("sleeper", help="Sleeper's public projections")
    sp = slp.add_subparsers(dest="sleeper_cmd", required=True).add_parser(
        "pull", help="store past weeks' projections"
    )
    sp.add_argument("--seasons", default="2018-2024")
    sp.set_defaults(func=cmd_sleeper_pull)

    st = sub.add_parser("store", help="raw store upkeep").add_subparsers(
        dest="store_cmd", required=True
    )
    sp = st.add_parser("merge", help="add another store's records (e.g. the lab host's)")
    sp.add_argument("src")
    sp.add_argument("dst")
    sp.set_defaults(func=cmd_store_merge)

    bt = sub.add_parser("backtest", help="point-in-time backtests").add_subparsers(
        dest="backtest_cmd", required=True
    )
    sp = bt.add_parser("baseline", help="ESPN projection vs. a trailing average on close calls")
    sp.add_argument("--seasons", default=f"2025-{current_season()}")
    sp.set_defaults(func=cmd_backtest_baseline)
    sp = bt.add_parser("history", help="ESPN's projection league-wide, season by season")
    sp.add_argument("--seasons", default=f"2018-{current_season()}")
    sp.set_defaults(func=cmd_backtest_history)
    sp = bt.add_parser("explore", help="signal tests on 2018-2024: ESPN's miss and close calls")
    sp.add_argument("--seasons", default="2018-2024")
    sp.add_argument("--out", help="also write the player-week frame to this parquet file")
    sp.set_defaults(func=cmd_backtest_explore)
    sp = bt.add_parser(
        "more", help="free-data signal tests: forecasts, pace, red zone, xFP, Sleeper"
    )
    sp.add_argument("--frame", required=True, help="player-week parquet from `explore --out`")
    sp.set_defaults(func=cmd_backtest_more)
    ep = bt.add_parser(
        "endpoint", help="the combined test: pooled, pre-registered, read at pair locks"
    ).add_subparsers(dest="endpoint_cmd", required=True)
    from filmroom.backtest.endpoint import CANDIDATE, RULES

    for name, func, hlp in (
        ("screen", cmd_endpoint_screen, "a new input on 2018-2021 only (ESPN miss slope, BH)"),
        ("transfer", cmd_endpoint_transfer, "line slopes: close vs opening line, 2018-2021"),
        ("dev", cmd_endpoint_dev, "the candidate rule on 2018-2024 (fit 2018-21, judge 2022-24)"),
        ("freeze", cmd_endpoint_freeze, "refit on 2018-2024 and write the pre-registration"),
    ):
        sp = ep.add_parser(name, help=hlp)
        sp.add_argument("--frame", default=str(data_dir() / "derived" / "pf_2018_2024.parquet"))
        sp.add_argument(
            "--endpoint-frame",
            default=str(data_dir() / "derived" / "endpoint_2018_2024.parquet"),
            help="cache of the combined inputs (built from --frame when missing)",
        )
        sp.add_argument("--rule", choices=sorted(RULES), default=CANDIDATE.name)
        if name != "freeze":
            sp.add_argument("--log", action="store_true", help="append to experiment-log.csv")
        if name == "screen":
            sp.add_argument("--input", required=True, help="the new input's column, e.g. fp_gap")
        if name == "dev":
            sp.add_argument(
                "--base", choices=sorted(RULES), default=CANDIDATE.name,
                help="also judge the rule against this one on the same pairs",
            )  # fmt: skip
        sp.set_defaults(func=func)
    sp.add_argument(
        "--positions", required=True, help="Luis's decision (Nov 17): QB,RB,WR,TE,K,D/ST"
    )
    sp.add_argument(
        "--confirm-seasons", required=True, help="decided Nov 17: 2025-2026 (2026 cut at week 9)"
    )
    sp.add_argument(
        "--goal",
        required=True,
        choices=("right_more_often", "more_points"),
        help="Luis's decision (Nov 17): more_points",
    )
    sp.add_argument("--out", default=str(REPO_ROOT / "docs/preregistration/endpoint-2025.json"))
    sp = ep.add_parser("injury-costs", help="the injury costs learned on 2009-2017 (Dec 10)")
    sp.set_defaults(func=cmd_endpoint_injury_costs)
    sp = ep.add_parser("confirm", help="the one held-out run, from a committed freeze")
    sp.add_argument("--prereg", default=str(REPO_ROOT / "docs/preregistration/endpoint-2025.json"))
    sp.set_defaults(func=cmd_endpoint_confirm)
    frozen = str(REPO_ROOT / "docs/preregistration/endpoint-2025.json")
    sp = ep.add_parser(
        "cross-dev", help="cross-position pairs on 2018-2024 with the frozen rule (no refit)"
    )
    sp.add_argument("--frame", default=str(data_dir() / "derived" / "pf_2018_2024.parquet"))
    sp.add_argument(
        "--endpoint-frame",
        default=str(data_dir() / "derived" / "endpoint_2018_2024.parquet"),
        help="cache of the combined inputs (built from --frame when missing)",
    )
    sp.add_argument("--frozen", default=frozen, help="the frozen same-position rule")
    sp.add_argument("--log", action="store_true", help="append to experiment-log.csv")
    sp.set_defaults(func=cmd_endpoint_cross_dev)
    sp = ep.add_parser(
        "cross-freeze", help="pre-register the cross-position test: the frozen rule as it is"
    )
    sp.add_argument("--frozen", default=frozen, help="the frozen same-position rule")
    sp.add_argument("--positions", required=True, help="Luis's decision (Dec 9): RB,WR,TE")
    sp.add_argument(
        "--confirm-seasons", required=True, help="decided Dec 9: 2025-2026 (2026 cut at week 9)"
    )
    sp.add_argument(
        "--goal",
        required=True,
        choices=("right_more_often", "more_points"),
        help="Luis's decision (Dec 9): more_points",
    )
    sp.add_argument("--out", default=str(REPO_ROOT / "docs/preregistration/cross-2025.json"))
    sp.set_defaults(func=cmd_endpoint_cross_freeze)
    sp = bt.add_parser("coverage", help="coverage, route and location matchups: 2018-21 screen")
    sp.add_argument("--frame", default=str(data_dir() / "derived" / "pf_2018_2024.parquet"))
    sp.add_argument(
        "--check", action="store_true", help="also judge the survivors on 2022-2024 close calls"
    )
    sp.set_defaults(func=cmd_backtest_coverage)
    sp = bt.add_parser("leakcheck", help="planted leaks must trip the alarms (check 3)")
    sp.add_argument("--seasons", default=f"2025-{current_season()}")
    sp.set_defaults(func=cmd_backtest_leakcheck)
    return p


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
