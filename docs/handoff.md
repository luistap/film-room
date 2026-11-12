# Session handoff — Nov 12, 2026

Written at the end of a long session that was compacted several times. To
start a fresh session, paste: "Read ~/film-room/NOTES.md, then
docs/handoff.md, then DESIGN.md and docs/research.md."

This file doesn't repeat those docs:

- **What the project is, the plan and the calendar:** `NOTES.md`.
- **Every decision, Decided vs Proposed:** `DESIGN.md`.
- **Facts and sources:** `docs/research.md`.
- **Why the scope changed:** `SCOPE.md`.

It carries what they don't:

- where the scratch work lives, and that it will disappear;
- how the design canvas is built and published;
- how Luis likes to work;
- slips not to repeat;
- the state of work that was in flight when this was written.

Once the in-flight work lands, fold the lasting parts (canvas pipeline,
working style) into `NOTES.md` and trim this file.

## Where things stand

- **Design phase.** Rounds 1–7 are on the canvas. Luis approved round 7:
  - This Week, Matchup and the kit, which brings the three-inks rule and the
    trend-line and conviction definitions;
  - the clips manager sheet;
  - a short sheet for one-trade pairs.
- **Round 8 is published:** the multi-trade pair sheet (page r8). Luis's verdict is pending.
- **Engine: backtesting has started (Nov 12).**
  - The first parts of steps 4–5 of the `NOTES.md` engine plan are done (see In flight).
  - A first baseline is in `docs/research.md` ("Baseline: ESPN's projection
    on close calls"): on close same-position pairs, ESPN's higher projection
    wins 55%.
- **App code:** only the Xcode templates and the `FilmRoomKit` skeleton.
  - The SwiftUI look lab waits until Luis asks.
  - App screens come after design.
- **Git:** `main`, 11+ commits ahead of `origin`. Luis pushes; agents commit
  locally only.

### Decided Nov 12 (backtests) — check these reached `DESIGN.md`

Luis said yes to all five recommendations:

1. **What gets graded:** start/sit pairs. "Start A over B" is right if A
   outscores B. Points gained vs. following ESPN are reported alongside.
2. **Lock time:** kickoff − 60 minutes for every signal, matching the Nov 10
   props rule. Calls therefore see inactives.
3. **The bar, set before running:**
   - On held-out 2025, our pick beats ESPN's pick on the pairs where they
     disagree, with the 95% interval above 50%.
   - Conviction levels rank in order (4 of 4 hits more often than 3 of 4,
     and so on).
4. **Data:** free data first. Buy the $59 Odds API month for props once the
   harness works.
5. **Order:** start engine steps 1–2 of the backtest plan now and design the
   next screens alongside. Those two steps are the ESPN league client and
   the nflverse loaders + point-in-time rebuild + leakage alarm, which are
   `NOTES.md` engine steps 4–5.

Other backtest guidance, agreed with Luis:

- **Split:** tune on 2018–2024 (props only exist for 2023–24), lock the
  thresholds, run 2025 once, and keep 2026 weeks 1–9 as a second untouched
  check.
- **Two datasets:**
  - every fantasy-relevant NFL player, 2018–2025, judged against
    FantasyPros consensus (2020+) and a trailing average;
  - Luis's league, 2025–26, judged against ESPN's projection.
- **What to report:**
  - hit rate on disagreements;
  - points gained;
  - coverage (calls vs. "No call");
  - conviction calibration;
  - results per signal (leave one out) and per position;
  - Luis's real lineups replayed: matchups that would have flipped.
- **Intervals:** resample whole weeks, because players in the same week and
  game are correlated.

**Power caveat (raised with Luis on Nov 12; resolved the same day, pending
the loader, because ESPN keeps past projections for every player from 2018
on):**

- ESPN's past projections exist only for players rostered in his league, and
  only for 2025 onward.
- The 2025 test against ESPN is therefore one league-season: about 1,300
  close pairs, and a few hundred where we disagree.
- That can miss a small real edge. About 800 disagreements are needed to see
  a 55–45 edge, about 200 for 60–40.
- First check whether ESPN returns past projections for non-rostered players
  (see the to-do list). If it does, the problem goes away.

## In flight

- **Engine step 4, ESPN league client (first part done Nov 12).**
  - `filmroom espn pull` and `export` work. The 2025 weeks 1–17 and 2026
    weeks 1–9 box scores are in `data/raw/espn` (4,553 player-weeks). The
    league ID is kept out of the manifest and out of error messages.
  - `filmroom backtest baseline` reproduces the Nov 12 numbers exactly.
  - Still to do: scoring from `scoringSettings` with check 1, and archiving
    drafts and transactions.
- **Engine step 5, loaders and point-in-time rebuild (first part done Nov 12).**
  - `filmroom nflverse pull` covers 2018–2026: games.csv, players, weekly
    stats, snaps, injuries and weekly rosters.
  - Every source is stamped with `available_at`. `filmroom.pit` provides
    views, named allowances and the game-clock guard.
  - `filmroom.backtest.grade` grades close pairs with week-resampled
    intervals and runs the plausibility alarm.
  - `filmroom backtest leakcheck` catches both planted leaks.
  - 49 tests pass. See `engine/README.md` and `docs/research.md`.
  - Still to do: FantasyPros, Kalshi, Open-Meteo and depth-chart loaders,
    and the check on ESPN projections for unrostered players.
- **Round 8, the multi-trade pair sheet (published Nov 12, page r8, canvas Version 32).**
  Three boards:
  - `Pair8-2026`: You ⇄ HUZI 2026, 2 trades, sized to content (about 73%).
  - `Pair8-2025`: 2025, 5 trades, capped at 4/5. The whole scroll is drawn
    with the screen edge marked.
  - `Pair8-Tap`: the ambiguous-tap zoom on KTT ⇄ HUZI crossing JST ⇄ DDT.

  Its choices are recorded as Proposed (round 8) in `DESIGN.md`. Luis's
  verdict is pending.
  - Generator: `S/sysgen/r8.js` and `build8.js`, with data from
    `S/r8/pair_data.py`, giving `pair.json`.
  - All facts come from ESPN data. The one exception: the 2025 map reuses
    the 2026 manager spots.
  - In both 2026 trades, Luis's side reads "Not in ESPN's data". The trade
    records carry no players, and nothing Huzzi sent appeared on his weekly
    roster.
- **Known nit, not fixed:** round 7 clip 03 says "’25 lost by 11.5". The
  unrounded margin is 11.56, so it should read 11.6.

## Next, in order

Design track:

1. Luis reviews round 8. Record the pair-sheet rule (it is Proposed now).
2. Next screens in the Film Room + chalk system, built from the round 7 kit:
   - Player case;
   - Roster, with ticker rows: trend line, and ▲▼ vs. the five-week
     average;
   - Receipts.
3. Then:
   - the glance surfaces: home and Lock Screen widgets, Dynamic Island and
     Live Activity phases;
   - the states: No call, bye, questionable, live, final, empty, stale;
   - light mode, which comes second.
4. The SwiftUI look lab, only when Luis asks.

Engine track (`NOTES.md` "Plan" has the full list):

1. Finish steps 4–5 (in flight).
2. Load ESPN's past projections for every player, 2018–2026, from the
   default PPR league (checked Nov 12; `docs/research.md`). Store them raw
   and stamp them at kickoff with the same allowance as closing lines.
   - First confirm that 2018–2024 close-call accuracy sits near 55%, i.e.
     that the projections weren't recomputed with hindsight.
   - This answers the power caveat: the ESPN comparison becomes
     league-wide.
3. Build signals one at a time, each tested alone against the baselines
   before it joins the agreement rule:
   - role;
   - matchup, with shrinkage;
   - game lines → implied totals;
   - health;
   - weather (2024 onward only).
4. Tune the agreement rule and conviction on 2018–2024. Write the thresholds
   into `DESIGN.md` (they are marked *calibrate* there). Run 2025 once, then
   check on 2026 weeks 1–9.
5. Buy the props month, backfill per the Nov 10 rule, add the market signal.
6. The `WeekPayload` contract, fixtures and writer.
7. First frozen live calls (Receipts), targeted for week 12 (Nov 24–30).
8. Trade suitors.

App track: after design. `NOTES.md` "App" steps 3–7.

## Open questions for Luis

1. **Where the scratch work should live.** See the next section.
   - On Nov 12 a copy into `design/gen/` was blocked by the auto-mode
     permission check: the folder holds raw league files, including other
     managers' private offers.
   - Luis's go-ahead is pending. He wants every design kept, and the canvas
     itself keeps them.
2. **The Odds API key.** Luis pasted it into the Nov 9 chat. On Nov 12 the
   current key was found 6 times in this session's transcript under
   `~/.claude/projects/` (a count only; the key wasn't printed).
   - It hasn't expired. Rotating it is optional.
   - Recommended before buying paid credits. Luis edits
     `secrets/odds-api.env` with `sops` himself.
3. **The pair-sheet rule** (after round 8), and everything else still marked
   Proposed in `DESIGN.md`:
   - the agreement-rule threshold;
   - the signal thresholds;
   - the grading rules;
   - the tabs;
   - Liquid Glass for chrome only.
4. **Still open from `NOTES.md`:**
   - the exact demo date;
   - the course repo name and org;
   - the working name;
   - how the phone gets engine output (decide by week 12);
   - cookies for the private league.

## Where things live

| What | Where |
|---|---|
| Repo | `~/film-room` (GitHub `luistap/film-room`, private) |
| Design canvas | https://claude.ai/artifact/EwWsMgkkx5CRz34yRMYkxt (Design type; pages r1–r8, opens on r8) |
| Concept page (Nov 9) | https://claude.ai/artifact/CqjLcmHNxPGuRZjjY6YZkT |
| Secrets | `secrets/odds-api.env`, `secrets/espn.env` (SOPS); run with `with-secrets FILE -- CMD` |
| Engine data | `data/` (gitignored): `raw/<source>/` append-only plus `tables/` |
| Design reference screenshots | `design/refs/` (gitignored); notes in `design/references.md` |

### Scratch work at risk

Everything below sits in this session's scratchpad (call it `S`):
`/private/tmp/claude-501/-Users-luis-regression-radar/321b916c-cbaf-4845-9d23-a2abdab9bd7a/scratchpad`.

The risks:

- A new session gets a different scratchpad. It can still read `S` by its
  absolute path while that path exists.
- `/private/tmp` is wiped on reboot.

What's there:

| Path under `S` | What it is | Can it be rebuilt? |
|---|---|---|
| `look/project/` | Local copy of every canvas file (`canvas.json` and 44 `.dc.html` boards); the publish source | Yes, from the canvas (`Artifact` read, `path: project/<file>`) |
| `sysgen/` | Round 6–7 generator: `core.js` (data, asset ids, chrome, rough.js and perfect-freehand helpers), `a_sideline`/`b_chalk`/`c_film`/`d_scout`/`kits`/`maps`/`boards` + `build.js` (round 6), `r7.js` + `build7.js` (round 7), `node_modules`, previews in `out/` and `out7/` | No. The code exists only here |
| `r5/` | Round 5 generator (`gen.js`, `build.py`); `dc.js`, a local runner for x-dc boards (renders `Playbook-Live` state, `blobMap()`); draft data; `pid_blob.json` | No |
| `geo/` | Round 3 map layout (`geo.py`, `geo.json`) | No |
| `trades/` | ESPN pulls: `box_2025_01–17`, `box_2026_01–10` (weekly rosters, projections, actuals), `raw_tx_*` (transactions, **including other managers' private offers**), drafts, teams, rebuilt trades | Box scores: yes, already re-fetched into `data/raw/espn` (Nov 12). Transactions and drafts: public endpoints for 2025–26, not yet in the engine |
| `r7/` | `weekly2026.json`, `results2026.json` (derived) | Yes |
| `r8/` | `pair_data.py` → `pair.json` (round 8 pair data), `canvas.before.json` backup | Yes, from `trades/` |
| `week10/`, `league.json`, `espn_season.json` | Raw league responses. **They contain the league ID** | Yes |
| `dl_assets/` | ESPN headshots (`heads`–`heads4`) and team logos. ESPN/NFL-owned images, for personal and demo use only | Yes; also in the canvas asset store |
| `dl/` | `db_fpecr.parquet` (FantasyPros archive), `nfldata/games.csv` | Yes |
| `bt/baseline.py` | Nov 12 baseline, scratch version | Replaced by `filmroom backtest baseline` |
| `scripts/` | One-off ESPN and Odds probes (live lag, past projections, trade rebuild) | Reference only |
| `film-room.html` | Source of the Nov 9 concept page | Yes, from the artifact |

**Proposal (Luis decides):**

- **Generator code** (`sysgen/*.js`, `r5/dc.js`, `r5/gen.js`, `geo/geo.py`,
  `package.json`) goes into git under `design/gen/`. It is reusable source,
  not one-off scratch. `node_modules/`, previews and images are ignored.
- **ESPN pulls and images** go under `data/` (already gitignored), e.g.
  `data/scratch/` and `data/assets/`.
- **The raw transaction files never go into git,** because they hold other
  managers' private offers.

## How the canvas is built and published

- **The canvas.** It is an Artifact made from the Design type
  (`https://claude.ai/artifact/QKN21svewxgyPb6SYRqWnd`). Our files live
  under `project/`.
- **`canvas.json`** holds:
  - `pages` (r1–r7);
  - `boards`, keyed by file name with `x, y, w, h, title, page`; boards with
    no `page` are on r1;
  - `order`, `notes`, and `launch: {view, page}`.
- **Boards** are `.dc.html` files: `<x-dc>` holding a `<helmet>` (fonts,
  styles) and markup. Interactive boards also have a DCLogic class
  (`Playbook-Live.dc.html` is hand-written, with tap-to-zoom, sheets and
  week replay).
- **Images** are referenced as `/_blob/<32-hex id>` and stored in the
  canvas's asset store.
  - Upload with `Artifact` publish `asset: true, file_paths: [...]`.
  - The id maps are `LOGO`/`HEAD` in `sysgen/core.js` and
    `r5/pid_blob.json`.
  - Local preview copies are in `K.LOCAL` and `blobMap()`.
- **Generate and look:**
  - Run `cd S/sysgen && node build7.js [filter]`.
  - It writes boards to `look/project/` and previews to `out7/`: headless
    Chrome screenshots at 430 × board height, plus checks for tag balance,
    unfilled `{{holes}}` and blobs with no local copy.
  - Open the PNGs with Read and fix what you see before publishing.
  - Board height in the generator must equal `h` in `canvas.json`.
- **Publish:**
  - `Artifact` publish with:
    - `url` = the canvas;
    - `root` = `S/look`;
    - `file_path` = `S/look/project/canvas.json`;
    - `files` = `{"project/canvas.json": "project/canvas.json", "project/X.dc.html": "project/X.dc.html", …}`;
    - `label` = "Round N · …".
  - Files left out are kept.
  - For a new round: add a page to `pages`, set each new board's `page`,
    add notes, and set `launch.page`.
- **Gotchas:**
  - **Refused publish.** The canvas saves itself when Luis moves things, so a
    publish can be refused with "You haven't viewed the latest version".
    Read `project/canvas.json` from the artifact, merge your changes into
    it, then publish. Never `force`.
  - **Missing `file_path`.** `files` and `root` without `file_path` publish
    nothing.
  - **Filter ids collide.** SVG filter ids are page-global. Boards that embed
    the Playbook-Live map strip prefix theirs (`mx-chalk`, `mx-grain`).
  - **Two logos have no image.** BkB and WIN have custom logos that return
    401, so they use monograms (`MONO` in `core.js`).
  - **Nobody has seen the live canvas render.** All checks so far are local
    Chrome renders, so say so in reports. Luis's screenshots are the real
    check.
- **Look ingredients:**
  - Fonts: Barlow Condensed, JetBrains Mono, Permanent Marker, Caveat.
  - Libraries: rough.js for chalk, perfect-freehand for the marker.
  - Tokens and the three-inks rule: the round 7 kit board and `DESIGN.md`
    "Visual design".

## Design history and Luis's taste

Decisions are in `DESIGN.md`. The rounds, briefly:

| Round | Shown | Outcome |
|---|---|---|
| 1 (Nov 10–11) | Slate, Glass and Ledger looks on real week 10 data | Glass picked |
| 2 | Photos added; League map, timeline and manager card | Map-first League tab; timeline dropped (hard to read) |
| 3 | Full-screen map in four styles, plus zoom and a feed | Playbook picked; feed and summary sheet dropped |
| 4 | Working Playbook prototype: tap logo or line → zoom → sheet, X zooms out, week replay | Sheet rules set: no grabber, X top right, about 4/5, no roster section |
| 5 | Four manager-sheet directions | Liked the chalk scouting notes and drawn draft habits |
| 6 | Four whole systems (Sideline, Chalk Talk, Film Room, Scouting Report) | Film Room with some Chalk Talk |
| 7 | The mix: This Week, Matchup, kit, two manager sheets, pair sheet tall vs. fit | All approved; clips sheet; fit for one-trade pairs |

What Luis has reacted to:

- **Loved:**
  - chalk arrows and annotations;
  - Film Room's "clips to review";
  - the "7 of 10 set" lineup drawn on the field;
  - the white telestrator marker;
  - Chalk's symmetrical scoreboard with big pictures.
- **Must have:**
  - photos everywhere (headshots, manager logos);
  - ESPN-style color: bright green good, true red bad, no color in the
    middle;
  - dark first.
- **Wants:**
  - the look settled as one system, so screens aren't iterated one by one;
  - the app to feel "special", because he expects to use it himself;
  - no rushing.
- **Product calls:**
  - a verdict only when the signals agree;
  - the "why and how", not just a ranking;
  - a little of the stocks feel: trend lines, ▲▼, analyst-style calls with
    conviction.

## Working with Luis

- **Questions:**
  - Ask clarifying questions after his request instead of filling in
    details.
  - He answers numbered questions at the end of a reply, or through
    AskUserQuestion.
  - He sometimes misses one, so re-ask what's left.
- **Reporting:**
  - Lead with the outcome, then the detail.
  - Mark Decided vs. Proposed.
  - For every mockup, say what is real and what is made up. Signals, calls,
    conviction and the 59% win chance are still made up.
  - Say what was verified and how.
- **Recording:** his decisions go into `DESIGN.md` and `NOTES.md` the same
  turn, committed locally. He pushes, or asks for a push after seeing the
  content.
- **Screenshots:** he sends annotated screenshots by pasting them, which
  works. Reference images stay in `design/refs/` (gitignored).
- **Agents:** he asks for parallel agents by name ("spin up another agent").
  Don't spawn them unasked, and never delegate review or verification
  (`~/.claude/AGENTS.md`).
- **Not yet, or out:**
  - the Swift test screen (until asked);
  - a roster section on the manager sheet;
  - the sheet grabber;
  - the trade timeline;
  - the trade feed;
  - Yahoo;
  - ADP;
  - public betting %;
  - home/away defensive splits.
- **Tooling:**
  - `uv` for Python; `uv run ruff format && uv run ruff check` and
    `uv run pytest` before accepting engine code.
  - Xcode CLI builds need
    `DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer`. Simulator:
    "iPhone 14 Pro Max", iOS 26.4.

## Slips not to repeat

- **League ID printed (Nov 12).** `head -c 400` on a raw league response put
  the ID into tool output. Nothing was sent anywhere.
  - Never cat, head or print raw ESPN league responses: `league.json`,
    `week10/raw_*`, and the box files, whose top-level `id` is the league.
  - Print only computed aggregates.
  - The ID lives only in `secrets/espn.env` (`ESPN_LEAGUE_ID_PUBLIC`).
- **League JSON printed by a grep (Nov 12).** `grep -rh` over the scratchpad
  matched the `.json` files and printed team names and member GUIDs. Long
  numbers were masked, so the league ID didn't print. When searching for
  code, restrict the search to code files (`--include='*.py'`, quoted) and
  never let `-h` hide which file matched.
- **Odds key in chat (Nov 9).** It was pasted into chat. Never echo or copy
  it; read it only through `with-secrets`.
- **Wrong facts on mockups, caught only by the render check (round 7):**
  - "3 of 10 slots favor you by 5+" (it was 2). Replaced with the computed
    "You lead 6 of 10 slots".
  - "Neither has traded with you" (DDT traded with LT in 2025 week 3).
  - An invented date, "Sep 23".
  - Rule: compute every caption from data; never write a plausible-sounding
    fact.
- **Trade counts undercount.** Counts rebuilt from rosters miss trades: two
  trades between the same teams in one week merge, and quick flips are lost.
  For Huzzi in 2026 that's 21 rebuilt vs. 29 on ESPN's
  `transactionCounter.trades`. The round 7 sheets show the rebuilt count,
  so say which source a number comes from, or use ESPN's counter.
- **Assumptions stated as fact (Nov 9–10):**
  - claiming most data sources overwrite their history (only prop lines
    do);
  - flagging the `utcs` bundle prefix as a problem (it wasn't).
  - Check before claiming.
- **Overlap and cut-off boards.** Fix them before publishing: look at every
  preview PNG, at full height.
