# Demo script: Fri Dec 4, about 20 minutes

The live demo for the instructor and the TA. The course asks for three things:
- the core workflow run from known data, with its result;
- a test that could catch a wrong result, and where its expected value comes from;
- the two decisions, the debugging story, the contributions, the components, and one case
  Film Room can't handle.

Slides are `docs/slides/film-room-slides.pdf`, shown in any order.

**Rehearsed Dec 1 (agent, from a fresh clone of `4a732ee`):** `ops/check` passed in 31 s
(231 passed, 1 skipped; Swift 16 + 28; `confirm: +0.74`). `ops/demo` ran in 45 s with a quiet
build: 6 calls, `contract: ok`, and the app on the replayed week. Every command in "The
tests" below ran as written. **Luis still has to rehearse the live path** (section 2); week
12's grades are in (Tue Dec 1, 22:00 UTC).

**Checked again Dec 4 (agent):** on a fresh clone of `6262d1c`, `ops/check` passed in 31 s
(232 passed, 1 skipped, the League map test added; Swift 16 + 28; `confirm: +0.74`) and
`ops/demo --no-app` made the same 6 calls. The app builds in Xcode's way (`xcodebuild`, the
iPhone 14 Pro Max). On the simulator, signed in on week 13: This Week, a Player case, the
League map (week 13, the fixed counts) and Receipts (5 of 7) all load live.

## Before the demo (Thursday night, then 30 minutes before)

1. `git status -sb` in `~/film-room` shows nothing ahead of origin: what staff grade is what's on GitHub.
2. Make the staff clone and warm it up, so nothing downloads during the demo:
   `rm -rf /tmp/film-room-staff && git clone -q https://github.com/luistap/film-room.git /tmp/film-room-staff && cd /tmp/film-room-staff && ops/check && ops/demo`
3. Simulator: iPhone 14 Pro Max (iOS 26.4) booted, in **DeviceHub** (Xcode 27 has no
   Simulator.app). `ops/demo` leaves the app on the file week, so run `ops/sim/signin` from
   `~/film-room` last: it relaunches the app signed in on your live week.
4. Open the slides PDF full screen, and a terminal in `/tmp/film-room-staff` at a large font.
5. Check the server is writing: the app's This Week says how old the week is.

## The run

| Min | Part | Show | Say |
|---|---|---|---|
| 0–2 | What it is | Slide 1 | Start/sit calls for ESPN leagues, made with a rule tested against ESPN's projection, graded on the real box score. Who it's for (me first), why: ESPN gives one number and no reasons. |
| 2–7 | **Live path** | Simulator, your account | Section 2 below. End on Receipts: week 12's frozen calls graded on ESPN's box score (5 of 7 in my league, 0 of 4 in the other; ESPN agreed on all 11). |
| 7–9 | **Core workflow from known data** | Terminal: `ops/demo` | The server's writer on a committed replay of week 11 (Sat Nov 21), offline, no account. 6 calls, then `contract: ok`. Then the app opens on that file ("File payload.json · week 11"). |
| 9–12 | **A test that catches a wrong result** | Terminal: section 3 | Plant the bug from the debugging story; the regression test fails; undo it and it passes. Then where the expected values come from. |
| 12–16 | Decisions | Slides 3 and 4 | 1: same-position calls only (week 12: 19 close choices called; 4 cross-position ones not). 2: PPR scoring only (both leagues match ESPN's PPR league; scored standard, 13% of 2025's close RB/WR/TE calls flip). |
| 16–17 | Debugging story | Slide 5 | Same seed, different answers: polars' `group_by` order; the sort; the test you just watched fail. |
| 17–19 | **Can't handle** | Slide 6, then the test | An RB in your FLEX against a bench WR gets no call; section 4. |
| 19–20 | Contributions | Slide 2 | Solo; Claude Code wrote most code and tests; I made each rule and design call (`DESIGN.md`), ran the real sign-ins, approved each deploy. `git diff --stat start..HEAD`. |

Leave a few minutes for questions. If staff ask for an extra result, write down exactly what
they asked for; it has to be added before the Dec 6 edit close.

## 2. The live path (Luis rehearses this)

On your account, on both leagues (switch with the league pill):
1. **This Week:** the calls, the projected margin, the season strip.
2. **A clip → its Player case:** the reasons with their evidence; one of the five detail
   pages (Matchup, game line, props, injury, the game).
3. **League:** the trade map; tap a manager, then a line.
4. **Receipts:** week 12's frozen calls, graded: 5 of 7 in your league, 0 of 4 in the other.
   The expected answer is ESPN's box score, not a number Film Room computes. ESPN's projection
   picked the same player on all 11, so say it plainly: week 12 doesn't separate Film Room
   from ESPN; that evidence is still the held-out run (+0.74).
5. **Settings › Account** (from the pill's menu): Google, the ESPN sign-in "Encrypted on our
   server · read-only", and deletion. **Show the Delete button; never tap it on your
   account.** Deleting removes each league no other account is in, and re-adding one makes a
   new league row, so week 12's saved calls (Receipts' 5 of 7 and 0 of 4) would no longer be
   found.

**The whole first run, from sign-up on, without touching your account** (checked Dec 4 on
the simulator: both switches work in the debug build Xcode installs). Run the app from Xcode
first (FilmRoom scheme, the iPhone 14 Pro Max; its screen is in DeviceHub), then relaunch it
from a terminal, as one line:
`export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer && xcrun simctl terminate booted utcs.FilmRoom; xcrun simctl launch booted utcs.FilmRoom -FRWelcome -FROnboarding`
1. The welcome opens although you're signed in (`-FRWelcome`). Tap **Continue with
   Google**. Google is the one step not yet tried on the simulator: try it once before the
   presentation. If Google offers a passkey by QR code, choose "Try another way" and use
   your password.
2. After Google, the first run starts (`-FROnboarding`): Where do you play? → **ESPN** →
   ESPN's own sign-in page in a sheet (have your ESPN password, and email for a code) → your
   ESPN leagues, your two marked "Already on your account" → **Continue** → Your leagues →
   **Continue** → This Week. If ESPN lists another league you're in, it comes ticked and the
   button reads "Add 1 league": tap that league to untick it until the button reads
   Continue, or it joins your account. Otherwise nothing on the account changes; the server
   keeps the fresh ESPN sign-in in place of the old one.
3. To get out at any point, relaunch without the switches (same line, without
   `-FRWelcome -FROnboarding`): you're still signed in. If the session is gone,
   `ops/sim/signin` restores it.

Don't make a second Film Room account and add your own ESPN league to it on stage: two
accounts on one team share that team's saved weeks, so the second account's weeks could
become the record Sunday's calls freeze from. If you do, delete that second account (signed
in as it) before Sunday's first lock, **Sun Dec 6, 11 am CT**. It also has to be a Google
test user until the consent screen is published.

Without a network, only the sample week (welcome › "Look at a sample week first"), `ops/demo`
and the tests work.

Sign-ups are open to anyone with Google since Dec 1, but Google admits only its test users
until you publish the consent screen. If an attendee wants to try it, publish it first.

## 3. The tests (run in `/tmp/film-room-staff/engine`)

**Plant the debugging story's bug:**

```sh
sed -i '' 's/k=pl.len()).sort(WEEK)$/k=pl.len())/' src/filmroom/backtest/endpoint.py
git diff --stat                                          # one line: the sort is gone
uv run pytest -q tests/test_endpoint.py -k row_order     # 1 failed
git checkout -- src/filmroom/backtest/endpoint.py        # undo
uv run pytest -q tests/test_endpoint.py -k row_order     # 1 passed
```

The test shuffles the same rows five ways and requires the same interval with the same
seed. Without the sort, every shuffle moves it.

**Where expected values come from outside Film Room:**
- `uv run pytest -q tests/test_replay.py tests/test_leakage.py` (8 passed):
  - `test_replay.py` requires the calls, lineup and season the live server built on Nov 21
    (`contract/fixtures/week11-sat.json`), with no network and no people in the replay.
  - `test_leakage.py` plants two leaks (stats stamped before their game; a feature built from
    the answer), and both guards must trip.
- **Receipts:** graded on ESPN's box score. Week 12: 5 of 7 and 0 of 4, with ESPN agreeing on
  all 11.
- **The held-out run:** the rule and its bar were frozen and hash-checked before the one held-out
  run (`docs/preregistration/endpoint-2025.json`, the `confirm` row of
  `docs/experiment-log.csv`).

## 4. The case it can't handle

Only same-position pairs get a call; the frozen rule was tested only on those. Show
`engine/tests/test_writer.py::test_pairs_same_position_close_and_benched`: a bench RB one
point behind a WR starter gets no pair; only the two WRs do. Next step (slide 6): screen
cross-position FLEX pairs on 2018–2021 and judge them on 2022–2024, logged like every test.

## If something goes wrong

- **No network:** `ops/demo` and the tests are offline. In the app, the welcome screen's
  "Look at a sample week first" opens the bundled week.
- **The simulator shut down** (`xcodebuild test` can do that): `DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer xcrun simctl boot E0277DD5-14B4-4CFD-A50E-1BC5EBC0F460`.
- **The app lost its session:** `ops/sim/signin`.
- **The build fails in `ops/demo`:** it prints the errors and the log's path.
