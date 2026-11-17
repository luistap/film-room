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


def _endpoint_dev_frame(args: argparse.Namespace) -> pl.DataFrame:
    from filmroom.backtest import explore

    if args.endpoint_frame and Path(args.endpoint_frame).exists():
        return pl.read_parquet(args.endpoint_frame)
    pf = pl.read_parquet(args.frame)
    seasons = sorted(pf["season"].unique().to_list())
    explore.check_tuning(seasons)
    df = endpoint_frame(pf, seasons)
    if args.endpoint_frame:
        df.write_parquet(args.endpoint_frame)
    return df


def cmd_endpoint_dev(args: argparse.Namespace) -> int:
    """The combined test on 2018-2024: the candidate rule, pooled, read at pair locks."""
    from filmroom.backtest import endpoint

    df = _endpoint_dev_frame(args)
    for line in endpoint.dev_report(df):
        print(line)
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
    rule = endpoint.CANDIDATE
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
    df = endpoint_frame(pf, seasons)
    if 2026 in seasons:
        df = df.filter((pl.col("season") < 2026) | (pl.col("week") <= 9))
    e, passed = endpoint.confirm_result(df, prereg)
    print(f"{prereg['name']} on {prereg['decisions']['confirm_seasons']}: {e}")
    print("PASS" if passed else "DID NOT PASS")
    endpoint.append_log(
        log,
        kind="confirm",
        hypothesis=f"{prereg['name']} beats ESPN on pooled disagreements",
        inputs="frozen",
        positions="/".join(prereg["decisions"]["positions"]),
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
    return rc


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

    sp = sub.add_parser("tick", help="scheduled job: lines and ESPN projections before each lock")
    sp.add_argument("--now", help="pretend it is this ISO time (UTC), for checking the schedule")
    sp.add_argument("--dry-run", action="store_true", help="say what is due, fetch nothing")
    sp.set_defaults(func=cmd_tick)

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
    for name, func, hlp in (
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
    sp = ep.add_parser("confirm", help="the one held-out run, from a committed freeze")
    sp.add_argument("--prereg", default=str(REPO_ROOT / "docs/preregistration/endpoint-2025.json"))
    sp.set_defaults(func=cmd_endpoint_confirm)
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
