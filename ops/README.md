# The snapshot job

**Where it runs (Nov 20):** on Railway (below) and, for a few days of overlap, still on
Luis's Mac under launchd (`ops/mac/install`). Once a Sunday's snapshots match, turn the
Mac's agents off (`ops/mac/install --remove`). The lab host is no longer needed.

The job takes the snapshots the backtests can't get later for free:

- every game's spread and total, 0–15 minutes before each lock (kickoff − 60), which
  is after inactives;
- ESPN's default-league projections and Sleeper's projections at the same moments,
  for their rewrite checks;
- one more line snapshot a day at 10:00 ET, for line movement.

On the Mac, `ops/mac/install` loads two launchd agents: `local.filmroom.tick` on the
quarter hour and `local.filmroom.lines` at 10:00 ET. On a lab host, `ops/lab/crontab`
does the same with cron.
The tick works out lock times from nflverse's games.csv (refreshed twice a day), so
Thursday, Saturday, holiday, international and flexed games are all covered. Each line
snapshot costs 2 credits. That is about 130 a month on the free plan's 500, and
`--reserve 100` stops a run before the account drops under 100.

## Railway (since Nov 20)

Railway project `film-room`, service `tick`. Luis's other Railway project,
`amused-surprise`, is unrelated: never touch it.

- **What runs:** `engine/Dockerfile` with `engine/railway-job` as a cron service.
  - The schedule is `*/15 * * * *` in UTC.
  - Every run is a tick. The run at 10:00 ET also takes the daily line snapshot, so
    the time-zone change needs no edit.
  - Railway skips a run while the last one is still going.
  - Restart policy: never.
- **Data:** volume `tick-volume` (5 GB, us-east4) mounted at `/data` (`FILMROOM_DATA`).
  It holds the same `raw/` store layout as the Mac's `data/`.
- **Region:** us-east4 (Virginia), near Supabase's us-east-1. Railway now calls it
  `us-east4-eqdc4a`.
- **Secret:** `ODDS_API_KEY` is a Railway service variable. It was piped in from
  `secrets/odds-api.env`, never printed:
  `with-secrets secrets/odds-api.env -- sh -c 'printf %s "$ODDS_API_KEY" | railway variable set ODDS_API_KEY --stdin --service tick'`.
- **Deploy after engine changes:** `railway up ./engine --path-as-root --service tick --ci`,
  run from the repo root. The checkout is linked with `railway link`. The upload is
  about 130 kB; `.venv` stays home.
- **Settings outside the repo:** the schedule, restart policy, start command
  (`sh /app/railway-job`), region and volume were set through Railway's API (`railway api`,
  `serviceInstanceUpdate` and `volumeCreate`). Notes:
  - `railway.json` files stop working on Dec 1, 2026, so none is used.
  - Setting `startCommand: null` does not clear a start command; set it explicitly.
  - A deploy runs the job once right away. `railway service redeploy` reuses the old
    deployment's settings, so deploy with `railway up` after a settings change.
- **See what it did:**
  - `railway cron list --service tick` (runs);
  - `railway logs --service tick` (output; idle ticks print nothing);
  - `ops/railway/pull` (bring snapshots into `data/raw/`). Reading volume files goes
    over SSH, so it needs one of Luis's SSH keys registered first: `railway ssh keys add`
    (his call; not done as of Nov 20).
- **Try a run now:** `railway cron run --service tick --yes`.

## The Mac (running since Nov 17)

- Install or reinstall: `ops/mac/install`. Remove: `ops/mac/install --remove`.
- Log: `data/logs/job.log` (launchd's own errors: `data/logs/launchd.err`).
- A Mac that's asleep misses its ticks. launchd runs one tick on waking, but a lock
  that passed during sleep isn't snapshotted. Keep the Mac awake and on power on
  game days. Waking it on a schedule needs `sudo pmset`, which isn't set up.

## Lab host setup (pinned Nov 17; was blocked on Luis)

1. **Luis:** `ssh luistap@corn-flakes.cs.utexas.edu`, then `gh auth login` (interactive).
   The film-room repo is private, so the host needs GitHub auth to clone it.
2. **Luis says go, or does it himself:** install the course dotfiles on the department
   home. `gh repo clone utac-f26/dotfiles-luistap ~/dotfiles && ~/dotfiles/setup` puts sops,
   age and `with-secrets` in `~/.local` and `~/bin` and creates the department age key.
   The department home is shared by every lab host.
3. **Claude, on the Mac:** add the department key's *public* recipient for
   `secrets/odds-api.env` only (not `espn.env`), run `sops updatekeys`, and commit.
4. **Luis:** push `main`.
5. **Claude:** `gh repo clone luistap/film-room ~/film-room` on the host, `uv sync`,
   `filmroom nflverse pull` for games.csv, a `tick --dry-run`, one real `odds lines`
   (2 credits), then `crontab ~/film-room/ops/lab/crontab`. Turn the Mac's agents off
   first (`ops/mac/install --remove`), or both machines spend credits.

## Running it

- See what a tick would do: `uv run filmroom tick --now 2026-11-22T16:46:00Z --dry-run`
  (prints nothing when no lock is due).
- Bring the snapshots to the Mac: `ops/lab/pull`. It rsyncs the lab store into
  `data/lab/`, merges it into `data/raw/` with `filmroom store merge`, and prints the
  log's last lines. If the newest line is old, cron has stopped.
- Log on the host: `~/film-room/data/logs/job.log`.

## Risks

- Railway's cron starts late. The first scheduled run (16:45 UTC, Nov 20) began at
  16:47:44. A tick snapshots the locks in its own 15-minute slot, so a start more than
  15 minutes late would skip that slot's locks. A few minutes only shortens the lead,
  e.g. 12 minutes before the lock instead of 15. Sunday Nov 22 (Mac and Railway both
  running) shows the real delay at lock times.

- UTCS has no published rule on cron. The
  [distributed computing policy](https://www.cs.utexas.edu/facilities/policies/distributed-computing)
  targets long, CPU-heavy jobs. This job runs a few seconds every 15 minutes.
- The crontab lives on corn-flakes' local disk. It survives reboots (last reboot was
  Nov 9) but not a reimage, which `ops/lab/pull` would show as a stale log.
- The department age key sits in the NFS home with mode 600. Anyone with root on the
  host or filer could decrypt the odds key. That key is free-tier, and the same
  recipient can't open `espn.env`.
