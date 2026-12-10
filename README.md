# Film Room

Start/sit calls for your ESPN fantasy football league, made on film and graded every week.

Film Room is an iPhone app. Each week it finds the close start/sit calls in your lineup
(two players under 3 projected points apart: at one position, or an RB, WR or TE against
another when the FLEX allows the swap). It makes each call with a
rule that was frozen and tested against ESPN's own projection, shows every reason with its
evidence, and grades every call on the league's real box score each Tuesday (the Receipts
tab). A Python server on Railway writes each user's week; the app reads it from Supabase.
For now it works with **ESPN leagues only**, and it isn't published yet ("What's next" below).

- **Final writeup:** [`docs/slides/film-room-slides.pdf`](docs/slides/film-room-slides.pdf)
  (nine slides, Dec 4; where each one comes from is under "The slides" below).
- **Author:** Luis Tapia (solo).
- **Starting point:** the tag `start` (`59ce1b0`, Nov 10, 2026: planning docs only, no code).
  Everything after it is this project: `git diff --stat start..HEAD`.

## Setup and the check (from a fresh clone)

You need macOS with:
- [`uv`](https://docs.astral.sh/uv/), which installs Python 3.12 and the engine's packages
  itself;
- Xcode 27.1 with an iOS 26 simulator, for the app and the Swift tests.

No secrets, accounts or data downloads are needed.

```sh
git clone https://github.com/luistap/film-room.git && cd film-room
ops/check
```

`ops/check` runs three things and stops at the first failure. `ops/demo` (below) runs the
core workflow itself, offline.

| Step | What it runs | Expected (Dec 9, 2026) |
|---|---|---|
| 1. The engine | `ruff check` and `pytest` in `engine/` | 243 passed, 1 skipped (one older week 11 test needs local data) |
| 2. Contract and app models | `swift test` in `FilmRoomKit/` | 16 FilmRoomLive + 34 FilmRoomKit tests pass |
| 3. Decision 1's numbers | read from `docs/experiment-log.csv` | `confirm: +0.74 (+0.37 to +1.12), right on 53.5% of 9619` |

Build the app:

```sh
DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer xcodebuild \
  -project FilmRoom/FilmRoom.xcodeproj -scheme FilmRoom \
  -destination 'generic/platform=iOS Simulator' build
```

Or open `FilmRoom/FilmRoom.xcodeproj` in Xcode, choose the **FilmRoom** scheme and an
iPhone simulator, and press Run. (The FilmRoomWidgetsExtension scheme only opens the home
screen.)

## The demo

**The core workflow, offline, from known data:**

```sh
ops/demo            # the week, then the app in an iPhone simulator (iOS 26+)
ops/demo --no-app   # the week only; no Xcode needed
```

1. **The server's writer runs offline.** The input is a committed replay of its inputs for
   the project owner's league, week 11, as of Sat Nov 21 2026 10:00 UTC
   (`engine/replay/week11-sat/`):
   - ESPN's league read, scrubbed;
   - the schedule;
   - The Odds API's line snapshots;
   - ESPN's weekly projections;
   - the League map's and Receipts' inputs.

   It runs the same parse and `build` as the server (the frozen rule, the close pairs, the
   calls, the map, Receipts), then checks the week against the contract. It prints 6 calls,
   including *FLEX: Smith 13.36 vs Jameson 11.25 → Smith*, and `contract: ok`. No account,
   credentials or network is needed.
2. **The app opens on that week** in a simulator. On Xcode 27 the simulator's screen is in
   DeviceHub, which the script opens; pick the booted iPhone in its sidebar. Its notice reads "File payload.json · week
   11". From there: This Week → a clip's Player case → League (the map) → Receipts (ESPN's
   projection graded on weeks 1–10).

`engine/tests/test_replay.py` runs the same replay in `ops/check`. Its expected values come
from the week the live build made that day (`contract/fixtures/week11-sat.json`). The replay
was captured once by `ops/replay/capture.py`, which refuses to keep it unless two checks pass:
- the scrubbed replay builds the same week as the original read, names aside;
- no file holds the league ID, a member's ID or a member's name.

**No people in committed data.** In the replay, the fixture and the app's bundled sample,
each manager is "Manager <team id>" and each team "Team <id>". Member IDs and the league ID
are made up. Team abbreviations, ESPN's stock logos, players and NFL data are as ESPN had
them.

**Without an account, in the app alone:** on the welcome screen, tap **Look at a sample week first**. It opens
the app on a bundled week: Luis's league as it stood on Sat Nov 21, 2026
(`contract/fixtures/week11-sat.json`, names scrubbed). From there:
- This Week's calls; tap a clip for its Player case and the five detail pages;
- the League map;
- Receipts.

Every page ends with "About this data", which says which parts are real, which are stand-ins
and which are a sample.

**Live, as shown in the demo** (Luis's account, his two ESPN leagues):
1. Continue with Google.
2. Sign in to ESPN, on ESPN's own page in a sheet.
3. Your ESPN leagues → add.
4. This Week → a Player case → the League map → Receipts.

The server writes each league's week every hour and at each lock. Week 12 (Nov 25–30) holds
the first frozen live calls, graded Tue Dec 1 at 4 pm CT (Receipts, below).

Anyone with a Google account can sign up (since Dec 1); there is no email sign-up. Settings ›
Account deletes the account and everything Film Room keeps for it (`DESIGN.md`, Leagues and
access).

## Checks whose answers come from outside Film Room

- **Receipts.** Each call is frozen at its lock (an hour before the pair's first kickoff) and
  graded on the league's real fantasy points from ESPN's box score: numbers Film Room doesn't
  compute.
  - Week 12, the first live week: Film Room was right on 5 of 7 calls in Luis's league and 0 of
    4 in his other league (5 of 11); none were left out. ESPN's projection picked the same
    player on all 11, so week 12 doesn't test whether Film Room beats ESPN.
  - Before week 12, ESPN's own projection is graded the same way as a stand-in, weeks 1–11:
    14 of 29 right in Luis's league and 29 of 51 in the other.
  - Code: `engine/src/filmroom/writer/calls.py` (the freeze) and `receipts.py` (the grading).
  - Tests: `engine/tests/test_writer.py::test_calls_freeze_at_the_lock` and
    `test_receipts.py` (hand-built box scores).
- **The held-out run (Decision 1).** The rule and its pass bar were frozen before the run, in
  `docs/preregistration/endpoint-2025.json` (hash-checked).
  - It ran once, on 2025 and 2026 weeks 1–9, never used in tuning, against players' actual
    fantasy points: **PASS**, +0.74 points per disagreement with ESPN (95% +0.37 to +1.12).
  - The result is the `confirm` row of `docs/experiment-log.csv`, which logs every test, kept
    and rejected.
  - `filmroom backtest endpoint confirm` refuses a pre-registration that was edited, isn't
    committed, or already ran.
- **The cross-position test (Dec 9).** The same frozen rule on cross-position pairs (an RB
  against a WR, and so on), with no refit (`docs/preregistration/cross-2025.json`). It ran
  once on the same seasons: **PASS**, +0.62 points per disagreement with ESPN (95% +0.23 to
  +0.99), right on 53.2% of 9,855. It's the second `confirm` row of
  `docs/experiment-log.csv`.
- **Planted bugs.** `engine/tests/test_leakage.py` plants two leaks: stats stamped before
  their game, and a feature built from the answer. Both must trip their guards (the game-clock
  guard and the plausibility alarm). In `test_grade.py::test_planted_answer_is_found_and_noise_is_not`,
  a projection equal to the real points must grade 100% right, and random noise must grade as
  a coin flip.
- **The replay.** `engine/tests/test_replay.py` builds week 11 offline and requires the calls,
  lineup and season strip the live build made on Nov 21 (`contract/fixtures/week11-sat.json`).
  It also requires that no network call is made and that the replay holds no people.
- **One contract, checked on both sides.** `contract/week_payload.schema.json` is the
  server-to-app format. The Python checks (`filmroom.payload`) and the Swift decoder tests read
  the same fixtures in `contract/fixtures/`.

## What the repository can't rerun

The backtest numbers (Decision 1, the ESPN baseline) are computed from data under `data/`,
which git ignores. Most of it can be rebuilt with the engine's commands (`engine/README.md`):

```sh
cd engine
uv run filmroom nflverse pull              # schedules, stats, snaps, injuries, rosters, 2018-2026
uv run filmroom espn defaults pull         # ESPN's projections and actuals for every player, 2018 on
uv run filmroom fantasypros sunday pull --seasons 2018-2026 --last-week 9   # ~1 hour, crawl delay 5 s
```

The one exception is the opening lines. They come from AusSportsBetting's `nfl.xlsx`, a
browser download that says "personal use only; do not make this data available on another
website". It is not in the repository, so the frozen run can't be reproduced from a clone. The
code, the frozen rule and the logged result are committed.

In the live app, opening lines come from The Odds API instead. Only Luis's account is served
calls that use the AusSportsBetting-fit opening-line map (`DESIGN.md`, Data rules, Nov 30).

## The slides

[`docs/slides/film-room-slides.pdf`](docs/slides/film-room-slides.pdf) is the final deck (Dec 4),
exported from Luis's Google Slides copy of the course template. That Google Slides deck isn't in
the repository. Its slides started here as `.pptx` files, built from `template-text.md` and
imported into it, then edited there:

```sh
uv run --with python-pptx --with pillow python docs/slides/template_deck.py COMMIT  # film-room-template.pptx
uv run --with pillow python3 docs/slides/figures/template_figures.py               # the components diagram and the formula
```

`COMMIT` is the commit the slides describe: slide 1 shows it, and every evidence link points at a
commit. Pages 3 and 9 were built on their own, by `week_slides.py` and `caleb_slide.py`. The
numbers come from scripts in `docs/slides/figures/`:
- `same_position.py` and `scoring_formats.py` (Decisions 1 and 2) read the live database;
- `week13_times.py` (page 3) and `caleb_example.py` (page 9) read the local `data/` store.

Each docstring has the script's command, and its output is committed beside it (`.txt`,
`.json`).

Pages are listed in the PDF's order; the number printed on a slide can differ.

| Page | Slide | Evidence |
|---|---|---|
| 1 | Film Room (what I built) | `SCOPE.md`; the commit it names, `2e59056` |
| 2 | What we contributed | tag `start` (`git diff --stat start..HEAD`), `engine/uv.lock`, `FilmRoomKit/Package.resolved`, `docs/slides/figures/template/components.png` |
| 3 | A week at a glance: week 13 | `docs/slides/figures/week13_times.py` and `.txt` (kickoffs, locks, grading), the schedule in `engine/railway-job`, `engine/src/filmroom/writer/run.py`, `engine/src/filmroom/writer/receipts.py` (`grade_at`) |
| 4 | Decision 1: same-position calls only | `engine/src/filmroom/writer/calls.py`, `docs/slides/figures/same_position.py` and `.txt`, `docs/slides/shots/this-week.png` |
| 5 | Decision 2: PPR scoring only | `engine/src/filmroom/espn/defaults.py`, `docs/slides/figures/scoring_formats.py`, `.txt` and `.json`, `docs/slides/figures/template/formats.png` |
| 6 | Debugging story: one map, two leagues | fix `27e7032`, `engine/tests/test_writer.py::test_a_finished_weeks_read_is_this_leagues_own`, `engine/src/filmroom/writer/run.py`, `docs/slides/shots/map-bugged.png`, `map-fixed.png` |
| 7 | What remains | `engine/src/filmroom/backtest/endpoint.py` (the Questionable tag), `docs/experiment-log.csv` (every input tested), `DESIGN.md` (injury type, first game back) |
| 8 | Film Room's formula | `docs/slides/figures/template/formula.png` (`template_figures.py`), the frozen rule in `docs/preregistration/endpoint-2025.json` |
| 9 | An example: Caleb Williams | `docs/slides/figures/caleb_example.py` and `.txt` (every number on the page), the frozen rule in `docs/preregistration/endpoint-2025.json` |

The first version, submitted Dec 1, was built differently: `deck.src.html` → `deck.html` →
PDF by `build.py`, with figures from `confirm.py` and `seed_bug.py`. It's in the history as
`2d14963:docs/slides/film-room-slides.pdf`. **Running `build.py` now overwrites the final
PDF.**

## What's where

| Path | What |
|---|---|
| `engine/` | Python: data loaders, the point-in-time backtest and the frozen rule, the server writer (`writer/`, with `replay.py`), the tick, and the web endpoint (`web.py`). `engine/README.md` has every command. |
| `engine/replay/week11-sat/` | The committed replay of the writer's inputs (week 11, Nov 21), scrubbed of people. |
| `FilmRoom/` | The SwiftUI app (Xcode project), its UI tests and the widget target (still Xcode's template). |
| `FilmRoomKit/` | Swift package: `FilmRoomKit` (models, design system) and `FilmRoomLive` (Supabase and the endpoint). |
| `contract/` | The `WeekPayload` JSON Schema and its fixtures. |
| `supabase/` | Database migrations (row-level security, Vault) and their pgTAP tests. |
| `ops/` | `check`, `demo`, `replay/capture.py`, Railway deploy and log helpers, simulator helpers. `ops/README.md` covers the server. |
| `design/gen/` | Generators for the design rounds (mockups). |
| `docs/` | `research.md` (facts and sources), `experiment-log.csv`, the pre-registration, `handoff.md`, the slides. |
| `DESIGN.md`, `NOTES.md`, `SCOPE.md` | Every decision (Decided vs Proposed), the project log, and the scope changes. |
| `secrets/` | Not in the repository (gitignored): the live server's SOPS-encrypted keys stay on the author's Mac. Nothing in the check needs them. |

## Built on

- **Python** (`engine/uv.lock`): polars 2.1.0, httpx 0.28.1, starlette 1.10.0,
  uvicorn 0.55.0, resvg-py 0.5.0, jsonschema, fastexcel.
- **Swift**: supabase-swift 2.55.8.
- **Hosted**: Supabase (Postgres, Auth, Vault) and Railway.
- **Data**: ESPN's fantasy API (unofficial), nflverse, The Odds API (free plan), FantasyPros'
  weekly rankings, DynastyProcess's player IDs, Open-Meteo, Sleeper's projections.
- **Fonts**: Barlow Condensed, JetBrains Mono, Permanent Marker, Caveat. Their licenses sit
  beside them in `FilmRoomKit/Sources/FilmRoomKit/Resources/Fonts/`.
- **Agent help**: Claude Code wrote most of the code and tests, ran the backtests and the
  simulator, and proposed options. Luis made the product, rule and design decisions (each is
  recorded in `DESIGN.md`), ran the real sign-ins and approved every deploy.

## Scope changes

Film Room started as **Regression Radar** (`docs/proposal.md`), a season-to-season regression
tool. On Nov 9 it became a weekly start/sit app: in-season lineup calls are the decisions
Luis actually makes, on his phone. Since then:
- Sleeper and Yahoo leagues were added to the plan (Nov 17), and are not built for the demo.
- Receipts became the demo's independent check (Nov 24).
- Widgets and the Live Activity became optional.

`SCOPE.md` has each change with its reasons.

## Known limitations

- **Cross-position calls are new** (Dec 9). They're made only among RB, WR and TE, when the
  FLEX allows the swap: no QB in an OP slot. None has been graded live yet.
- **ESPN only for now.** Sleeper and Yahoo show as SOON. Push alerts and the Live Activity
  need the Apple Developer Program.
- **Live grading has just started.** Week 12 is the first week graded live (Tue Dec 1), and
  by Dec 6 it's the only one. ESPN agreed with all 11 of its calls, so the evidence that
  Film Room beats ESPN is still the backtest. Each Tuesday adds a week.

## What's next

- **Publishing.** Film Room isn't on TestFlight or the App Store yet. The plan is to publish
  it, TestFlight first and then the App Store, once I renew my Apple Developer Program
  membership. Push alerts and the Live Activity need that membership too.
- **Sleeper and Yahoo leagues.** It works with ESPN leagues only today; Sleeper and Yahoo come
  next (their cards in the app say SOON).
- **More live grading.** Every week's calls are graded on the Tuesday after, so the live
  record grows through the season alongside the backtest.
