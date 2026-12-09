# Film Room engine

Python 3.12, managed with `uv`. Run commands from this folder.

```sh
uv sync                                   # create .venv
uv run pytest                             # tests; no network, no credits
uv run ruff format && uv run ruff check   # formatter and linter
```

Data goes to `../data/` (ignored by git); set `FILMROOM_DATA` to put it
elsewhere. Raw responses are kept append-only: `raw/<source>/manifest.jsonl`
logs every fetch, and bodies are stored once under their SHA-256 in
`raw/<source>/blobs/`.

## Odds (The Odds API)

Commands that call the API read `ODDS_API_KEY` through `with-secrets`. The key
is never written to disk or printed.

```sh
uv run filmroom odds plan        # games and credits for the 2023→now prop history; no API calls

S=../secrets/odds-api.env
with-secrets $S -- uv run filmroom odds snapshot --dry-run --days 4      # upcoming games, 0 credits
with-secrets $S -- uv run filmroom odds snapshot --days 4 --max-credits 120

# History is on paid plans only. Sample a few games before the full pull:
with-secrets $S -- uv run filmroom odds backfill --game 2023_01_DET_KC --game 2023_01_CAR_ATL --max-credits 200
with-secrets $S -- uv run filmroom odds backfill --max-credits 85000

uv run filmroom odds export      # all stored props -> ../data/tables/props.parquet
```

`--max-credits` caps one run; `--reserve` stops before the account drops below
that many credits. Backfill is resumable: games already stored with the same
snapshot time, markets and regions are skipped.

## ESPN league

`ESPN_LEAGUE_ID_PUBLIC` comes from `../secrets/espn.env`. The ID is never
printed or written to the manifest (URLs are stored with `{league}`); the raw
bodies contain it and stay in `../data/`.

```sh
with-secrets ../secrets/espn.env -- uv run filmroom espn pull   # box scores, every completed week (2025-now)
uv run filmroom espn export                                     # -> ../data/tables/espn_player_weeks.parquet
```

### ESPN's default league (every player, 2018 on)

No league ID or login: ESPN's default PPR league keeps every player's weekly
projection and actual. One read per season.

```sh
uv run filmroom espn defaults pull              # 2018-now; past seasons once, the current one each run
uv run filmroom espn defaults export            # -> ../data/tables/espn_default_player_weeks.parquet
uv run filmroom espn defaults snapshot          # the coming week's projections, before kickoff
uv run filmroom espn defaults compare --week 10 # snapshots vs. ESPN's numbers once the week is over
```

`snapshot` and `compare` are the forward check that ESPN doesn't rewrite a
projection after the game. Take a snapshot shortly before each kickoff window
(Thursday evening, Sunday about 10:30 AM CT), run `pull` after Monday's
game, then `compare`.

## nflverse

```sh
uv run filmroom nflverse pull    # games.csv, players, and per season 2018-2026: weekly stats, snaps, injuries, weekly rosters
```

Completed seasons are fetched once; the current season is re-fetched each run
and kept as a new version.

## FantasyPros' Sunday archive

FantasyPros' own past weekly ranking pages (QB, PPR RB/WR/TE, K, D/ST), each
stamped at its last update, usually about 1 PM ET Sunday. Luis cleared the
terms Nov 17. The crawler reads robots.txt first, keeps its 5-second crawl
delay, never touches `/api/` or `/json/`, and stops on 403 or 429. Pages go
to `../data/raw/fantasypros/`; a rerun fetches only what's missing.

```sh
uv run filmroom fantasypros sunday pull --seasons 2018-2024        # ~740 pages, about an hour
uv run filmroom fantasypros sunday pull --seasons 2025-2026 --last-week 9
uv run filmroom fantasypros sunday check   # pages, stamps vs each week's locks, experts, ID matches
uv run filmroom fantasypros sunday pull --seasons 2018-2026 --last-week 9 --refetch-empty
```

A page counts from 60 minutes before its stamp (the allowance ESPN's
projection gets), so Thursday, Saturday and morning international players
have no consensus, and pages edited after the games serve no lock.

## AusSportsBetting opening lines

Luis downloads `nfl.xlsx` from aussportsbetting.com/data in a browser (the
site refuses scripts). Terms: personal use only, so it stays in
`../data/raw/aussportsbetting/` and never reaches the app.

```sh
uv run filmroom ausbet import ~/Downloads/nfl.xlsx   # append-only; refresh weekly
uv run filmroom ausbet check                          # match to nflverse, open vs close (lines only)
```

The open is stamped noon ET on the Wednesday on or before kickoff (an
assumption; the site gives no time) and read as the close it predicts.

## Backtests

Calls are rebuilt from what was public before their lock (kickoff - 60
minutes; a pair locks at the earlier kickoff). Every source carries an
`available_at` stamp, features read it only through `filmroom.pit`, and
stats are also checked against the game clock.

```sh
uv run filmroom backtest baseline    # ESPN projection on close calls; vs. a point-in-time trailing average
uv run filmroom backtest leakcheck   # planted leaks must trip the alarms (DESIGN.md check 3)
uv run filmroom backtest history     # ESPN's projection league-wide, per season, 2018 on
uv run filmroom backtest endpoint screen --input fp_gap --log   # a new input, 2018-2021 only
uv run filmroom backtest endpoint transfer --log                 # line slopes: close vs open
uv run filmroom backtest endpoint dev [--rule NAME] [--base NAME] [--log]  # fit 2018-21, judge 2022-24
uv run filmroom backtest endpoint cross-dev [--log]   # the frozen rule on cross-position pairs, 2018-2024
uv run filmroom backtest endpoint cross-freeze --positions RB,WR,TE --confirm-seasons 2025-2026 --goal more_points
uv run filmroom backtest endpoint confirm --prereg ../docs/preregistration/cross-2025.json   # once, after committing
```

Cross-position pairs (an RB against a WR, and so on) reuse the frozen rule as it is: each
side takes its own position's weights (`DESIGN.md`, Platform, decided Dec 9). `cross-freeze`
copies those weights from `endpoint-2025.json` without refitting them. It also pins the stored
DynastyProcess ID map by hash, so the one run reads that map and no newer one.

## The server writer: the weekly Q check

```sh
../ops/railway/pull                                  # the server's kept payloads, to data/raw
uv run filmroom nflverse pull --seasons 2026         # the NFL's injury reports
uv run filmroom writer q-check --week 14             # exit 1 if a tag differs, 2 if nothing to check
```

The writer reads a player's Questionable tag from ESPN as it stood before inactives
(`writer/calls.py`, `q_tag_status`; `DESIGN.md`, Platform, decided Dec 9). `q-check` compares
that tag, for every player with a game in the kept payloads, with nflverse's final injury
report (the source the rule was fit on), and lists any call a difference touched. nflverse
has the week's report a day or so after the games.

## Layout

- `src/filmroom/store.py`: append-only raw store with checksums
- `src/filmroom/schedule.py`: nflverse schedule and kickoff times (UTC)
- `src/filmroom/odds/`: API client and credit budget, history backfill, parser
- `src/filmroom/espn/`: league client (raw store, redacted URLs) and box-score parser;
  `defaults.py` reads ESPN's default league (every player) and runs the rewrite check
- `src/filmroom/nflverse.py`: release-file loaders and the `available_at` stamping rules
- `src/filmroom/pit.py`: point-in-time views, allowances, the game-clock guard
- `src/filmroom/backtest/`: close-pair grading with week-resampled intervals, the
  plausibility alarm, the league baseline, and the league-wide history
- `tests/fixtures/`: small local copies of each service's responses (see the
  README in each folder for which are real and which follow the docs)
