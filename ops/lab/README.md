# The lab job (corn-flakes.cs.utexas.edu)

Cron on one UTCS lab host takes the snapshots the backtests can't get later for free:

- every game's spread and total, 0–15 minutes before each lock (kickoff − 60), which
  is after inactives;
- ESPN's default-league projections at the same moments, for the rewrite check;
- one more line snapshot a day at 10:00 ET, for line movement.

`ops/lab/crontab` runs `ops/lab/job tick` every 15 minutes and `ops/lab/job lines` daily.
The tick works out lock times from nflverse's games.csv (refreshed twice a day), so
Thursday, Saturday, holiday, international and flexed games are all covered. Each line
snapshot costs 2 credits. That is about 130 a month on the free plan's 500, and
`--reserve 100` stops a run before the account drops under 100.

## One-time setup (status: blocked on Luis, Nov 17)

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
   (2 credits), then `crontab ~/film-room/ops/lab/crontab`.

## Running it

- See what a tick would do: `uv run filmroom tick --now 2026-11-22T16:46:00Z --dry-run`
  (prints nothing when no lock is due).
- Bring the snapshots to the Mac: `ops/lab/pull`. It rsyncs the lab store into
  `data/lab/`, merges it into `data/raw/` with `filmroom store merge`, and prints the
  log's last lines. If the newest line is old, cron has stopped.
- Log on the host: `~/film-room/data/logs/job.log`.

## Risks

- UTCS has no published rule on cron. The
  [distributed computing policy](https://www.cs.utexas.edu/facilities/policies/distributed-computing)
  targets long, CPU-heavy jobs. This job runs a few seconds every 15 minutes.
- The crontab lives on corn-flakes' local disk. It survives reboots (last reboot was
  Nov 9) but not a reimage, which `ops/lab/pull` would show as a stale log.
- The department age key sits in the NFS home with mode 600. Anyone with root on the
  host or filer could decrypt the odds key. That key is free-tier, and the same
  recipient can't open `espn.env`.
