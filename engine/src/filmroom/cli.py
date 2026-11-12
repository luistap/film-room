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
from datetime import timedelta
from pathlib import Path

import polars as pl

from filmroom import nflverse
from filmroom.config import data_dir
from filmroom.odds import backfill as bf
from filmroom.odds.api import FANTASY_MARKETS, Budget, BudgetExceeded, OddsApi, OddsApiError
from filmroom.odds.parse import stored_props
from filmroom.schedule import Game, fetch_games_csv, parse_games_csv
from filmroom.store import RawStore, utc_now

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


def cmd_nflverse_pull(args: argparse.Namespace) -> int:
    store = nflverse_store()
    seasons = parse_seasons(args.seasons)
    current = current_season()
    nflverse.fetch_games(store)
    got = nflverse.fetch(store, "players", [None], refresh=True)
    for name in ("stats_week", "snap_counts", "injuries", "rosters_weekly"):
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


def cmd_backtest_leakcheck(args: argparse.Namespace) -> int:
    from filmroom.backtest import baseline

    pw, stats, rosters, games = load_backtest_inputs(parse_seasons(args.seasons))
    ok = True
    for name, caught, msg in baseline.leakcheck(pw, stats, rosters, games):
        ok &= caught
        print(f"{'caught' if caught else 'MISSED'}: {name}\n  {msg}")
    print("leak check passed" if ok else "leak check FAILED: a planted leak got through")
    return 0 if ok else 1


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

    nv = sub.add_parser("nflverse", help="nflverse data").add_subparsers(
        dest="nflverse_cmd", required=True
    )
    sp = nv.add_parser("pull", help="store schedules, weekly stats, snaps, injuries, rosters")
    sp.add_argument("--seasons", default=NFLVERSE_SEASONS)
    sp.set_defaults(func=cmd_nflverse_pull)

    bt = sub.add_parser("backtest", help="point-in-time backtests").add_subparsers(
        dest="backtest_cmd", required=True
    )
    sp = bt.add_parser("baseline", help="ESPN projection vs. a trailing average on close calls")
    sp.add_argument("--seasons", default=f"2025-{current_season()}")
    sp.set_defaults(func=cmd_backtest_baseline)
    sp = bt.add_parser("leakcheck", help="planted leaks must trip the alarms (check 3)")
    sp.add_argument("--seasons", default=f"2025-{current_season()}")
    sp.set_defaults(func=cmd_backtest_leakcheck)
    return p


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
