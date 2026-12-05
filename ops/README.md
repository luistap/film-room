# The snapshot job

**Where it runs:** on Railway only (below), since Nov 23. The Mac ran it under launchd
from Nov 17 and overlapped Railway Nov 20–23. Sunday Nov 22 settled it: Railway took
every lock on the quarter hour, the Mac (asleep) missed the early and late locks and the
10:00 ET lines, and where both ran the snapshots matched. The Mac's agents were removed
Nov 23 (`ops/mac/install` would bring them back). The lab host is no longer needed.

The job takes the snapshots the backtests can't get later for free:

- every game's spread and total, 0–15 minutes before each lock (kickoff − 60), which
  is after inactives;
- ESPN's default-league projections and Sleeper's projections at the same moments,
  for their rewrite checks;
- more line snapshots at 10:00, 14:00, 18:00 and 22:00 ET, for line movement (one a
  day at 10:00 until Nov 23; four since, for the game line page's chart).

On the Mac, `ops/mac/install` loads two launchd agents: `local.filmroom.tick` on the
quarter hour and `local.filmroom.lines` at 10:00 ET. On a lab host, `ops/lab/crontab`
does the same with cron.
The tick works out lock times from nflverse's games.csv (refreshed twice a day), so
Thursday, Saturday, holiday, international and flexed games are all covered. Each line
snapshot costs 2 credits. That was about 130 a month on the free plan's 500 with one
daily snapshot; with four a day it is about 310. On Nov 23 the account had 458 left, and
`--reserve 100` stops a run before the account drops under 100.

## Railway (since Nov 20)

Railway project `film-room`, service `tick`. Luis's other Railway project,
`amused-surprise`, is unrelated: never touch it.

- **What runs:** `engine/Dockerfile`, always on. `engine/railway-worker` (the start
  command) runs `engine/railway-job` at :00, :15, :30 and :45 UTC and sleeps between.
  - Every run is a tick. The runs at 10:00, 14:00, 18:00 and 22:00 ET also take a
    line snapshot (the hour is read in New York time, so the time-zone change needs
    no edit).
  - At a Sunday lock (Eastern time) the tick also reads FantasyPros' QB, RB, WR and
    TE consensus pages for the week (since Nov 28; about 25 s with the 5 s crawl
    delay), into `/data/raw/fantasypros`, before the writer runs.
  - A fresh start or restart waits for the next quarter hour; a run that outlasts
    its slot skips the marks it overran. Each run logs one line:
    `<start> run exit <status>, <seconds>s`.
  - Restart policy: always.
  - Until Nov 20 evening it was a Railway cron service. Cron's container exits after
    each 2-second run, and Railway serves volume files only from a running
    container, so the pull couldn't work; cron runs also started 10 s to 2.7 min
    late. Luis chose the always-on worker (Nov 20).
- **Data:** volume `tick-volume` (5 GB, us-east4) mounted at `/data` (`FILMROOM_DATA`).
  It holds the same `raw/` store layout as the Mac's `data/`.
- **Region:** us-east4 (Virginia), near Supabase's us-east-1. Railway now calls it
  `us-east4-eqdc4a`.
- **Secret:** `ODDS_API_KEY` is a Railway service variable. It was piped in from
  `secrets/odds-api.env`, never printed:
  `with-secrets secrets/odds-api.env -- sh -c 'printf %s "$ODDS_API_KEY" | railway variable set ODDS_API_KEY --stdin --service tick'`.
- **Deploy after engine changes:** `ops/railway/deploy` (since Nov 23). It stages
  `engine/` plus the two repo files the writer reads (the contract schema and the frozen
  rule) and runs `railway up <stage> --path-as-root --service tick --ci`. A bare
  `railway up ./engine` now fails at the Dockerfile's COPY instead of shipping a writer
  without them. The checkout is linked with `railway link`; the upload is under 1 MB.
- **The writer (since Nov 23):** each run ends with `filmroom writer run --if-due`: on
  the hour, and at any quarter hour whose tick snapshots a lock, it builds every league
  member's `WeekPayload`, checks it (`payload.problems()`), keeps a copy on the volume
  (`/data/raw/week_payloads`, which also freezes each call at its lock) and upserts it
  into Supabase's `week_payloads`. Members come from the `leagues` and
  `league_members` rows, so the league ID lives there, not in a Railway variable.
  Secrets: `SUPABASE_URL` and `SUPABASE_SECRET_KEY` (service variables, piped in from
  `secrets/supabase.env` like `ODDS_API_KEY`). A run takes about 4 s and 400 MB.
- **The Matchup page's files (since Nov 24):** the writer keeps nflverse files on the volume
  (`/data/raw/nflverse`, 39 MB at first): this season's play-by-play and stats, read again
  12 hours after each game day's kickoffs; the injury report every three hours; last
  season's play-by-play, participation and stats once. Play-by-play adds about 13 MB a
  read (about 300 MB by the end of the season, on a 4.6 GB volume). The tables it builds are
  cached there too (`matchup_tables`). A failed fetch keeps the stored files.
- **Settings outside the repo:** the restart policy, start command
  (`sh /app/railway-start` since Nov 29; was `sh /app/railway-worker`), region and volume were set through Railway's API
  (`railway api`, `serviceInstanceUpdate` and `volumeCreate`); the cron schedule was
  cleared there too. Notes:
  - `railway.json` files stop working on Dec 1, 2026, so none is used.
  - Setting `startCommand: null` does not clear a start command; set it explicitly.
    `cronSchedule: null` does clear the schedule.
  - `railway service redeploy` reuses the old deployment's settings, so deploy with
    `railway up` after a settings change.
- **See what it did:**
  - `railway logs --service tick --lines 50` (one line per run, plus whatever a
    run printed);
  - `ops/railway/pull` brings the snapshots into `data/raw/` (via `data/railway/`)
    and shows the last five runs. Volume files go over SSH from the running
    container, with the SSH key Luis registered (`railway ssh keys add`, Nov 20).
- **Try a run now:** `railway ssh --service tick -- sh /app/railway-job` (tried Nov 20,
  exit 0). It runs beside the loop. It repeats the current quarter hour's lock
  snapshots if there are any (2 credits each), and it shouldn't overlap a run at a
  mark.
- **The add-a-league endpoint (live since Nov 29 01:44 UTC, Luis's OK):** `filmroom
  serve` (`engine/src/filmroom/web.py`) at https://tick-production-c1ab6d00.up.railway.app,
  beside the worker in the same container so it shares `/data` (a volume mounts on one
  service). `engine/railway-start` starts it in a loop that restarts it 5 s after any
  exit, then becomes the worker. Service settings: start command `sh /app/railway-start`
  (through `railway api`, like the others), variable `PORT=8080`, a Railway domain on
  port 8080. Routes:
  `GET /healthz`; `POST /v1/leagues/preview`, `POST /v1/leagues`, `DELETE /v1/account`;
  ESPN sign-in (Nov 29) `POST /v1/espn/signin`, `GET` and `POST /v1/espn/leagues`; and
  since Nov 30 (deployed 22:06 UTC) `GET /v1/espn/status` and `DELETE
  /v1/espn/signin` (Sign out of ESPN). A sign-in also writes at once the user's weeks not
  written in 75 minutes. Every route but `/healthz` needs the user's Supabase access token. It logs one line per save or deletion
  (our league row's id, never ESPN's league ID). The first week's write and the
  worker's writer runs take turns on `/data/writer.lock`.
- **Cost:** the idle loop is one `sh` and one `sleep`. Check the usage page after
  a day; each run's Python process lives about 2 seconds.

## The Mac (Nov 17–23; removed, kept as a fallback)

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
   `secrets/odds-api.env` only (not `espn.env`), run `sops updatekeys`, and copy the file to
   the host (`secrets/` is gitignored since Dec 5).
4. **Luis:** push `main`.
5. **Claude:** `gh repo clone luistap/film-room ~/film-room` on the host, `uv sync`,
   `filmroom nflverse pull` for games.csv, a `tick --dry-run`, one real `odds lines`
   (2 credits), then `crontab ~/film-room/ops/lab/crontab`. Turn the Mac's agents off
   first (`ops/mac/install --remove`), or both machines spend credits.

## The app in the simulator (since Nov 24)

- **Sign in:** `ops/sim/signin` (after `ops/sim/shoot` or Xcode has installed a debug
  build). It opens a session for the demo account (user 716fc682…, no
  password; found by id, its email is Luis's Gmail since Nov 28) with the server key from `secrets/supabase.env`, then launches the app with
  the refresh token in `FR_REFRESH_TOKEN`; the app trades it for its own session and keeps
  that in the keychain. Rerun after erasing the simulator. The token is never printed, and
  `filmroom writer session` refuses to write it to a terminal.
- **Screenshots:** `ops/sim/shoot` launches with `-FRSample` (the week 11 sample the canvas
  draws); `LIVE=1 ops/sim/shoot ...` shows the week read from Supabase.
- The app saves its last read in `Library/Application Support/FilmRoom/week.json` inside
  its container.

## Running it

- See what a tick would do: `uv run filmroom tick --now 2026-11-22T16:46:00Z --dry-run`
  (prints nothing when no lock is due).
- Bring the snapshots to the Mac: `ops/lab/pull`. It rsyncs the lab store into
  `data/lab/`, merges it into `data/raw/` with `filmroom store merge`, and prints the
  log's last lines. If the newest line is old, cron has stopped.
- Log on the host: `~/film-room/data/logs/job.log`.

## Risks

- A deploy or restart stops the container for a moment, and the new one waits for
  the next quarter hour, so one landing just before a mark loses that mark's tick
  (and a deploy during a run may cut it short). On game days, deploy when no lock
  is due in the next 15 minutes: `filmroom tick --now <mark> --dry-run` shows a
  mark's locks.

- UTCS has no published rule on cron. The
  [distributed computing policy](https://www.cs.utexas.edu/facilities/policies/distributed-computing)
  targets long, CPU-heavy jobs. This job runs a few seconds every 15 minutes.
- The crontab lives on corn-flakes' local disk. It survives reboots (last reboot was
  Nov 9) but not a reimage, which `ops/lab/pull` would show as a stale log.
- The department age key sits in the NFS home with mode 600. Anyone with root on the
  host or filer could decrypt the odds key. That key is free-tier, and the same
  recipient can't open `espn.env`.
