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

## Layout

- `src/filmroom/store.py`: append-only raw store with checksums
- `src/filmroom/schedule.py`: nflverse schedule and kickoff times (UTC)
- `src/filmroom/odds/`: API client and credit budget, history backfill, parser
- `tests/fixtures/`: small local copies of each service's responses (see the
  README in each folder for which are real and which follow the docs)
