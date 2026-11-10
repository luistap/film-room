"""Command line: ``uv run filmroom ...``.

Commands that call The Odds API read ODDS_API_KEY from the environment; run
them under ``with-secrets ../secrets/odds-api.env -- uv run filmroom ...``.
"""

from __future__ import annotations

import argparse
import os
import sys
from collections import Counter
from datetime import timedelta
from pathlib import Path

from filmroom.config import data_dir
from filmroom.odds import backfill as bf
from filmroom.odds.api import FANTASY_MARKETS, Budget, BudgetExceeded, OddsApi, OddsApiError
from filmroom.odds.parse import stored_props
from filmroom.schedule import Game, fetch_games_csv, parse_games_csv
from filmroom.store import RawStore, utc_now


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
    return p


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
