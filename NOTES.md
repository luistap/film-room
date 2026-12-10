# Film Room — project notes

Start a new agent session with `/pickup` (Dec 1): it reads `docs/handoff.md` "Start here",
which agents keep current, then this file and `README.md`. (`SCOPE.md` records
why the scope changed.) The project is **Film Room** (working name);
it started as Regression Radar (see `SCOPE.md`). The folder was renamed from
`~/regression-radar` to `~/film-room` on Nov 9, 2026.

## Status (Nov 9, 2026)

- Direction settled Nov 9: an iPhone app for Luis's ESPN leagues that explains
  weekly start/sit and trade calls with evidence, gives a verdict only when the
  signals agree, and grades its own calls.
- Concept page (mockups, data plan, decisions), private to Luis:
  https://claude.ai/artifact/CqjLcmHNxPGuRZjjY6YZkT
- Research from Nov 9, with verification labels and sources: `docs/research.md`.
- Design decisions and proposed rules: `DESIGN.md`. Items marked *Proposed*
  need Luis's OK before code depends on them.
- `docs/proposal.md` is the original Regression Radar proposal (rev 8 export of
  the Oct 15 Claude Doc), kept unchanged as the record of the original scope.
  The course does not ask for a revised proposal; `SCOPE.md` records the change.
- Python engine started Nov 9 in `engine/` (see `engine/README.md`): raw
  store, schedule, Odds API client with a credit cap, prop-history backfill,
  live snapshot, parser. 24 tests. Data lives in `data/` (gitignored).
- Git repo, pushed Nov 10 to the private GitHub repo `luistap/film-room`.
  Agents commit locally; Luis pushes or asks for a push. When the course repo
  exists, add it as a second remote.
- Secrets (SOPS + age, rules in `.sops.yaml`): `secrets/odds-api.env`
  (`ODDS_API_KEY`) and `secrets/espn.env` (`ESPN_LEAGUE_ID_PUBLIC`). Run
  consumers with `with-secrets FILE... -- COMMAND`.
- Solo project. Luis Tapia, EID lmt2897, luis.tapia@utexas.edu.
- Calendar: NFL week 9 ends with MNF on Nov 9. Week 10 starts Thursday Nov 12.
  Final demo is due a little over a month out (exact date not recorded).
  Nov 21, Luis: the demo is about two weeks away (around Dec 5; exact date
  still not recorded).

## About Luis's setup

- Sets lineups in the ESPN iPhone app; follows fantasy news on the phone.
- iPhone 14 Pro Max (Dynamic Island; runs iOS 27).
- Apple Developer Program (Nov 21, Luis): his membership expired not long
  ago. He renews it when notifications are the last thing left; until then
  no pushes, Sign in with Apple, device App Group or TestFlight.
- Has shipped an App Store app built in SwiftUI. Will get a paid Apple
  Developer account ($99/yr).
- Plays in multiple ESPN leagues. Work starts with the public one (ID in
  `secrets/espn.env`): 10 teams, head-to-head points, PPR (INT −2), lineup
  QB/2 RB/2 WR/TE/2 FLEX/D/ST/K, on ESPN since 2024. The private league comes
  later and needs `espn_s2` + `SWID` cookies.

## Open questions

1. ~~Exact final demo date.~~ Nov 30 (Luis): the demo and code and the slide PDF are due
   **Tue Dec 1, 3 pm**. Changes are allowed until **Dec 6** (Canvas's edit close: commits and
   a resubmitted PDF count until then).
2. How many seasons each league has on ESPN and how active trading is. The
   engine can count this once it has league access.
3. Slot vs. outside data source. Luis is researching this on his own.
4. The proposed rules in `DESIGN.md` (verdict threshold, signal thresholds,
   grading rules).
5. Working name. The folder is named after it; rename again if it changes.
   Nov 17: several App Store apps are called Film Room (`docs/research.md`,
   "Brand and name"). Nov 18, Luis: not a problem; none of them is a
   fantasy app (a football-IQ quiz, video and replay tools for teams). Left:
   App Store names must be unique, so check "Film Room" when reserving it
   in App Store Connect (a suffix if taken).
6. ~~Course repo name, and whether it lives in the `utac-f26` org.~~ Nov 30 (Luis): the
   repo stays `luistap/film-room` on his own account (the guide asks for that), **private**.
   Luis gives the professor and the TA access himself. **Public since Dec 5–9** (his call; no
   collaborators needed).
7. Accounts, storage and the server. Decided Nov 17–20 (`DESIGN.md`,
   "Leagues and access" and "Platform"):
   - sign up with Apple or Google; TestFlight first, then the App Store;
   - Supabase (free plan) for accounts and data;
   - the server on Railway (engine tick, live polling, push sender);
   - pushes straight to Apple (APNs), no Firebase; no Android;
   - each user's week as a Postgres row only they can read;
   - league logins (ESPN cookies, Yahoo tokens) stored on the server,
     encrypted;
   - AusSportsBetting stays backtest-only; the app's opening lines come
     from The Odds API;
   - the privacy policy when the App Store submission is close.

   Luis applies for Yahoo API access. He has no Sleeper or Yahoo leagues to
   test with.

## Course rules that constrain this project

From `~/Downloads/948_final_project_guide-slides.pdf`:

- **No homework material in the repo or its history**: no starter code,
  solutions (including our own), tests, data or handouts from tm-compute,
  mindex or the concurrent index.
- Originality not required. Reuse non-homework code and data, cite version
  or commit.
- One GitHub repo. Deliverables: working demo + ~6-slide PDF deck (what you
  built, your contribution, two design/evaluation decisions with evidence, a
  debugging story, what remains / a limitation).
- Demo needs: one working path with a visible result, a test that could catch
  a wrong result, a specific case it can't handle, runnable code and setup,
  known starting data, a local fixture or replay for external services, and a
  check whose expected result comes from an independent source. Staff must be
  able to run the documented demo and check.
- "Scope can change. Record what changed and why." → `SCOPE.md`.
- Measurement practice (`082_measurement-slides.pdf`): paired A/B on the same
  inputs, choose the bar before running, report per class (here: per position
  and per signal).

### The demo and code item (Luis pasted the Canvas text, Nov 30)

- **Submit:** only the repository URL, due with the slide PDF. No commit ID and no freeze.
  **Graded:** the default branch on GitHub at the edit close (Dec 6), the last slide PDF and
  the live demo. Work pushed to `main` until then counts; so does anything left broken there.
- The private repo needs the instructor and TA added before the URL goes in.
- **The demo:** Luis booked his slot for **Fri Dec 4** (Nov 30). About 20 minutes, on the sign-up sheet;
  the instructor and TA both attend. Be ready to:
  - run the core workflow from known data and show its result;
  - show a test that could catch a wrong result, and where its expected value comes from;
  - explain the two decisions, the debugging story, the contributions, the components, and
    one case Film Room can't handle.
  Rehearse from a clean start. Staff may ask for an extra result, to be added before the edit
  close.
- **External services:** provide local fixture data, a mock or a replay, so staff can run the
  core workflow without private credentials, paid services or production data.
- The README keeps the setup and demo/check commands, required versions and configuration.
  The tests, inputs and results cited stay with the code.
- Checked Nov 30: no course homework material anywhere in the history (the only mention is the
  rule above, in this file).
- **After the edit close (Luis, Dec 9):**
  - he resubmitted the final nine-page PDF on Canvas before Dec 6;
  - the Dec 4 demo turned up nothing to fix, and the staff asked for no extra result;
  - the repo is public, names and all (`DESIGN.md` Data rules);
  - he's keeping Film Room going. New work stays on a branch until grades post, and `main`
    stays as graded (`21ef854`). First up is cross-position calls (`DESIGN.md` Platform).
    Their frozen test passed on Dec 9: +0.62 points per disagreement (+0.23 to +0.99) on
    2025 + 2026 weeks 1–9. They're live since Dec 9 (on the branch).
  - Next (Dec 9): the live Q tag. ESPN clears it at inactives, so the writer now reads
    ESPN's status from before them. A weekly check compares that with the NFL's final
    report (`DESIGN.md` Platform).
  - Dec 10, from the design canvas: the back button (2 at rest, 5 when scrolled, 6 on
    hold) and the league pill (B + C with D's dot) with its menu (A) are decided; the market
    graphs are pinned to revisit (`DESIGN.md` Visual design, Leagues and access). The back
    button and the pill are built (Dec 10, on the branch). He tried them on the simulator
    the same night: "they looked fine. leave them as they are for now".
  - Dec 10, his two accuracy questions (`DESIGN.md` Signals, "Tested (Dec 10)"):
    - Does ESPN overcorrect after a bad week? Not on 2018–2024. His example, Diggs, mostly
      reflects Washington's lower team total.
    - "retest for WR only on top of the current rule": forecast wind at WR fails the bar it
      was registered with, so the rule is unchanged.
  - Dec 10, his FFToday find (`DESIGN.md` Signals, "Screened (Dec 10)"):
    - These are FFToday's own projections in ESPN PPR scoring, not ESPN's, so they can't
      replace ESPN's history.
    - He said "yes start the download and the screen". The 2018–2021 screen keeps QB
      (+0.22 a point of the gap), not RB, WR or TE.
    - "yes run the qb test": against the frozen rule on 2022–2024, +0.43 points per
      disagreement (−0.59 to +1.48). That fails the bar, so the rule is unchanged.
  - Dec 10, his request for an in-depth look at accuracy, then "yes start the free items
    1-3" (`DESIGN.md` Signals, "Free items 1–3"):
    - Sleeper's archive isn't rewritten. Sleeper on top of the rule fails its bar (+0.19,
      −0.20 to +0.59).
    - FantasyPros' Friday scrape, standing in when the Sunday page isn't out at a pair's
      lock, passes its dev bar barely (+0.88, +0.03 to +1.67, on 1,170 changed picks). It
      isn't live; a judged run comes first.
    - D/ST inputs on the opponent's offense and the first game back are out.
    - The tick now saves a mid-week FantasyPros copy at Thursday, Friday and Saturday locks
      (the live rule doesn't read it). Deployed Dec 10, 20:01 UTC (his "yes deploy").
  - Dec 10, "not all injuries or Q designations are created equal… i do want to at least
    try to account for this": he chose both situations (Q and first game back), costs
    learned on 2009–2017, fixed body-part groups, and practice status as severity
    (`DESIGN.md`, the pinned injury item).
    - Result: out at the screen; the rule is unchanged. A hamstring costs no more than an
      ankle for players who play Questionable; head/neck players do better than average.
      One pattern after the screen (ESPN misses more for Questionable players who didn't
      practice) is his call to test.
    - "yes test q players' status as its own input on 22-24": `candidate-fp-open-qprac`,
      registered before the run. It fails: −0.16 points per disagreement (−1.26 to +0.94)
      against the frozen rule. The rule is unchanged.

### The final writeup: a slide deck (Luis, Nov 30)

Sources:
- the Canvas instructions Luis pasted Nov 30;
- the template: Luis's copy is a Google Slides deck, downloaded as
  `~/Downloads/Copy of Final project writeup template.pdf`; it already has the title
  Film Room;
- the updated guide, `~/Downloads/948_final_project_guide-slides (2).pdf` (18 pages,
  Nov 30; it replaces the 19-page copy cited above).

What the deck is:
- The writeup is the slide deck, submitted as one PDF. There is no other report.
- It is due with the demo and code (no late window). The PDF can be resubmitted until
  Canvas's edit close; the last PDF and the default branch at that date are graded.
- It also supports the live demo (about 20 minutes; slides in any order). Visual
  polish, line counts and token counts aren't scored.

The template's six slides (combine or add when clearer; our own layout is allowed):
1. **What you built:** who it is for, why Luis wanted it, and what the demo shows. Title,
   names and UT EIDs, repository URL, and the commit the slides describe.
2. **What you contributed:**
   - starting code and libraries, with versions or commits, and the tagged start commit
     (code written before the project counts as starting code);
   - what was reused vs. added or changed, with the diff from that tag;
   - the major components;
   - roles, including agent help and what was checked;
   - why it matters: a case the starting point gets wrong or can't do, and a check that
     fails there and passes on this version.
3. **Decision 1** and 4. **Decision 2**, each a design or evaluation choice (a list of
   tests that ran isn't a decision):
   - the choice and the alternative;
   - what changed and what the agent was asked, linked to the commit;
   - the check (input, command, actual result);
   - the response (kept, revised, cut).
5. **Debugging story:** a real symptom, how the cause was narrowed down (and what was
   ruled out), the fix commit, and the check. An unresolved bug counts if it says what
   is known, what is suspected and the next check. It may share a slide with a decision.
6. **What remains:** a specific case it can't handle, what the checks don't establish,
   and the next test or change.

Evidence rules:
- Important claims and results go on the slides, not only in speaker notes. Use short
  text, figures or real output, linked to the repository.
- Every file a slide links to or cites must be committed at the commit the slides
  describe, including the script behind each number and the log shown. For a large
  generated file, commit its generator plus the exact command and seed. Before
  submitting, run `git ls-files --error-unmatch PATH` on each cited path (a gitignored
  `data/` file fails it).
- Setup and demo or check commands live in the README, not the slides.

From the guide, for the repository:
- Use our own GitHub repository; a private one needs the instructor and TA given access.
- Tag the start commit, and link the diff from it.
- Commit often.
- Fixtures must be synthetic or scrubbed, never real personal data.
- The README has setup and one demo or check command that work from a fresh clone, plus
  the scope change.
- Tests have expected values from an outside source; a planted bug must make one fail.
- Recorded responses for paid APIs; no credentials in the repository.
- A local fixture or replay for external services, run live.

Luis's picks (Nov 30):
- **Decision 1:** proving the calls beat ESPN. The rule and its bar were frozen before
  the held-out run, judged on points gained per disagreement (`edf2957`, `13de11c`).
- **Deck:** our own, built in the repo (`docs/slides/`) in Film Room's look, exported to
  PDF with Chrome. Not a fill-in of the Google Slides template.
  **Changed Dec 3 (Luis):** "we might've done a little too much with the slides". Redo it
  in the template as it is: fill in its fields, maybe add a couple of things, much less
  text per slide. His picks the same day: a .pptx that copies the template, which he opens in
  Google Slides (no Slides connector here); two pictures, the components diagram and
  Decision 1's chart; the same Decision 1, Decision 2, bug and case; and it's the deck for the
  Dec 4 demo. Text: `docs/slides/template-text.md`; pictures: `figures/template_figures.py`;
  deck: `docs/slides/template_deck.py COMMIT` (describes `89aab55`). The submitted PDF stays
  until he resubmits the new one.
  **Dec 3, later (Luis):** app screens as in the first deck, but only where they help:
  Decision 2 with the Receipts screen ("i like the new decision 2 slide"); no slide of demo
  screens ("i'm going to go through the demo myself on the simulator").
  **Dec 4 (Luis):** two slides he imports into Google Slides after slide 6, each built as its
  own .pptx in the session scratchpad (not by `template_deck.py`): 7, "An example: Caleb
  Williams" (week 12, the frozen formula line by line: ESPN 15.90, Film Room 18.41, actual
  25.3 per ESPN's record; he remembered 25.9, and on Dec 4 said he misread it, so 25.3
  stays; the bottom lists where each number comes from); 8, "A week at a glance: week 13", a Tuesday-to-Tuesday timeline (his pick of
  three sketches: hourly rebuilds, each lock, Tuesday 4 pm grading). "central time is fine":
  slide times are Central, as the app shows them. The 56–57% on slide 1 is our own
  measurement (`backtest history`, `96c8e3b`, `docs/research.md`: RB/WR/TE close pairs).
- **Decision 2:** a call freezes at its lock and is graded on ESPN's Tuesday box score
  (Receipts; `8b40f9b`). Week 12's first grades land Tue 4 pm CT, after the 3 pm
  deadline, so the first PDF shows them pending and a resubmission adds them.
- **Debugging story:** "same seed, different answers". The old points bootstrap
  (`75aab11`) didn't sort its weeks; the fix sorts them (`c3433cb`, Nov 17, before the
  Nov 23 freeze and confirm). Reproduced Nov 30 on made-up data: with the same seed, the
  old code's lower bound changed every run (+0.632 to +0.640) and the fixed one didn't
  (+0.6362). A regression test will pin it. Luis wants it explained plainly on the slide.
  **Changing Dec 3 (Luis):** "i still have no idea what we're even talking about there".
  He turned down the backwards trades, empty pages and 44-vs-50 options too, and noted
  that the guidelines allow an unresolved bug, or one that explains a decision. Two new
  options come from week 12's live calls, and his pick is pending (handoff, item 3).
  **Decided Dec 3, evening (Luis):** the debugging story is the League map bug found that
  night (both leagues' maps were rebuilt from the same league's saved ESPN reads, since
  he added the second league Nov 29). "fix the actual bug" and "deploy": fixed (`27e7032`)
  and deployed 21:34 UTC. The slide shows the live map before and after the fix ("take a
  screenshot of the league map BUGGED version and then ... the fixed version"). No speaker
  notes.

Built Nov 30 (v1): `docs/slides/film-room-slides.pdf` (6 slides), from `deck.src.html` by
`python3 docs/slides/build.py`. It describes `4649486`; the local tag `start` = `59ce1b0` (not
pushed). Before the 3 pm PDF:
- Luis reads every claim;
- ~~the README~~ done Nov 30: `README.md` and `ops/check`, which passes from a fresh clone (225 + 1 skipped,
  Swift 16 + 28, Decision 1's numbers);
- ~~a regression test for the bug~~ done Dec 1 (`test_the_week_bootstrap_ignores_row_order`; slide 5 cites it);
- ~~the push~~ done Dec 1 (`main` and the `start` tag);
- ~~submit~~ done Dec 1 before 3 pm CT: the URL and the PDF (it describes `dc6e780`).
After Tue 4 pm CT: rebuild with week 12's grades and resubmit (by Dec 6). Week 12 was
graded at 22:00 UTC Dec 1: my league 5 of 7, the other 0 of 4, and ESPN's projection
agreed with all 11 calls, so this week doesn't separate Film Room from ESPN.

Built Nov 30 (Luis: "build the replay and ops/demo"), for "a local fixture, mock or replay"
so staff can run the core workflow:
- `engine/replay/week11-sat/` (about 1.5 MB), captured by `ops/replay/capture.py`. It is
  checked to build the same week as the original read, names aside, and to hold no league
  ID, member ID or name.
- `filmroom writer replay`; `ops/demo` (the week, then the app in a simulator);
  `engine/tests/test_replay.py`.
- The contract fixture and the app sample's names are scrubbed (`DESIGN.md` Data rules,
  Proposed Nov 30).
- Luis's demo slot: Fri Dec 4.

Found Nov 30, against these rules (not fixed yet):
- There is no top-level README.
- ~~`contract/fixtures/week11-sat.json` and the app's bundled sample carry league members'
  real names (`manager`).~~ Scrubbed Nov 30.
- The backtest numbers are computed from gitignored `data/`, including AusSportsBetting's
  personal-use file, which can't be committed.

## Data history

Checked Nov 9; details in `docs/research.md`. Game lines
(nflverse), ESPN weekly projections, FantasyPros weekly consensus
(DynastyProcess archive), Kalshi prices and weather forecasts (Open-Meteo
Previous Runs) all keep their own history. Prop lines don't, except on The
Odds API's paid plans. The standalone weekly collector is dropped: the engine
saves what it fetches each week, and Receipts start the first week it makes
calls.

## Plan (Nov 9)

Current focus (Nov 10, Luis): the app's UI and design, done carefully;
Luis expects to use the app himself if it turns out well. Nov 12: Luis also
wants to start backtesting signals and calls now (engine steps 4–6). First
baseline (ESPN's projection on close calls in his league) is in
`docs/research.md`.

Two tracks meet at one contract: the engine writes a `WeekPayload` JSON per
league and week, and the app, widgets and Live Activity render it. UI work
starts on fixture payloads, so it doesn't wait for signals.

Engine (`engine/`):

1. Done Nov 9: store, schedule, Odds API client and credit cap, prop-history
   backfill, live snapshot, parser; one real snapshot (WAS @ NYG, 7 credits).
2. Prop history: rule decided Nov 10 (`DESIGN.md`). Purchase on hold (Luis,
   Nov 10): UI comes first. When bought: sample 2–3 games from 2023 week 1,
   then the full pull (≤79K credits, likely ~70K), then back to free.
3. Done Nov 10: ESPN live delay measured on MNF; fantasy points keep pace with
   ESPN's box score (`docs/research.md`).
4. ESPN league client: rosters, matchups, scoring settings. Score from the
   league's settings and match ESPN's totals (check 1). Archive each league's
   drafts, transactions and trades once. Started Nov 12: box scores for
   every completed week (2025–26) go into the raw store, with the league ID
   kept out of the manifest and errors. Still to do: settings-based
   scoring with check 1, plus drafts and transactions.
5. History loaders (nflverse stats, participation and injuries; ESPN past
   projections; FantasyPros archive; Kalshi candles; Open-Meteo Previous
   Runs) and a point-in-time backtest harness with the leakage alarm.
   Started Nov 12. The nflverse loaders (stats, snaps, injuries, weekly
   rosters, players; 2018–2026) carry `available_at` stamps, and
   `filmroom.pit` adds views, allowances and the game-clock guard. Close-pair
   grading uses week-resampled intervals, and the plausibility alarm,
   `backtest baseline` and `backtest leakcheck` (check 3) are in. Still to
   do: FantasyPros, Kalshi, Open-Meteo and depth charts. ESPN's past
   projections for every player, 2018–2026, loaded Nov 12 from ESPN's
   default PPR league (`filmroom espn defaults pull`, `backtest history`):
   56–57% on close calls every season, no sign of hindsight. Forward check
   on 2026 week 10 (Nov 17): no rewrite for Thursday-night players; Sunday
   needs a Sunday snapshot. Nov 17: `backtest explore` tests game lines,
   wind, matchup and vacated volume against ESPN on 2018–2024. The game
   line for QBs is the first input that beats ESPN on close calls; RB/WR/TE
   don't move yet.
   Nov 17 (evening): the combined test is set up (`backtest endpoint dev |
   freeze | confirm`), with D/ST and the Questionable tag in the harness
   and inputs read at each pair's lock. Pooled on 2022–2024 it wins 53.3%
   of 9,821 disagreements; power for a 2025-only run at that rate is about
   43%, so the freeze waits for more edge. Coverage, route and location
   matchups were screened (`backtest coverage`) and none beat ESPN. Every
   test is logged in `docs/experiment-log.csv`. Later Nov 17: the confirm
   run pools 2025 and 2026 weeks 1–9 into one test (Luis left it to the
   agent; power about 59%); FantasyPros' terms allow the Sunday archive
   (Luis read them). Luis: K and D/ST count, so the test pools all six
   positions (and Film Room will make K and D/ST streaming calls). The
   goal is more points (Luis, Nov 17; power about 67% vs 59% for the share
   right): the run passes if points gained per
   disagreement has a lower bound above 0. All three decisions are made;
   the dev report leads with points. The freeze still waits for more edge.
   Nov 17 (late): two new inputs.
   - FantasyPros' Sunday consensus archive (2018–2026 week 9, stamped
     about 1 PM ET Sunday) passed the 2018–2021 screen at QB/RB/WR/TE.
   - AusSportsBetting's opening lines (Luis's download) stand in for the
     later game's close in pairs across kickoff windows.
   - The forward candidate, `candidate-fp-open`, gains +0.88 points per
     disagreement on 2022–2024 (week bootstrap +0.64 to +1.13), with
     power about 100% for the decided run.
   - Not frozen. 2025–26 lines: Betr (Luis, Nov 17). When to freeze is
     open.
   Nov 17 (late): Luis added Sleeper and Yahoo leagues (`SCOPE.md`).
6. Signals v1 (role, matchup with shrinkage, market, weather, health).
   Calibrate the agreement rule on 2023–24, confirm on held-out 2025. Then the
   `WeekPayload` writer.
7. First frozen live calls (Receipts), graded after Tuesday stat corrections.
8. Trade suitors.

App (`FilmRoom/`, created by Luis in Xcode 27.1 with folder sync, so new
files need no project-file edits; `xcode-select` points at the Command Line
Tools, so CLI builds use `DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer`.
Simulator "iPhone 14 Pro Max" on iOS 26.4 matches Luis's phone; the iOS 27.1
runtime doesn't offer that model. Its runtime is 26.4.1, so `OS=26.4` doesn't
match: build with `-destination 'id=E0277DD5-14B4-4CFD-A50E-1BC5EBC0F460'`;
`swift test` in `FilmRoomKit/` runs the package tests on the Mac):

1. Project: done Nov 10. Targets FilmRoom (`utcs.FilmRoom`), FilmRoomWidgets
   (widgets + Live Activity, `utcs.FilmRoom.FilmRoomWidgets`), unit and UI
   tests. iOS 26.0, iPhone only, `NSSupportsLiveActivities` and
   `...FrequentUpdates` on. Builds and runs on the 14 Pro Max simulator.
   Local package `FilmRoomKit` (models, decoding, design system) is linked to
   the app and widget targets.
2. Design concepts before app code (Luis, Nov 10): pick a look, then 2–3
   proposals per screen on real league data, then glance surfaces, flows and
   states. Choices go into `DESIGN.md`. Round 1 (look: Slate, Glass,
   Ledger) built Nov 10 on real week 10 league data; Luis picked Glass
   (Nov 11). Round 2 (Nov 11, page 2 of the canvas): This Week with
   headshots and logos, and League trade-map concepts on real 2025–26
   trades. Round 3 (Nov 11, page 3): the full-screen trade map in four
   styles, plus zoom-into-a-pair and the trade feed; Luis picked Playbook.
   Round 4 (Nov 11, page 4): a working Playbook prototype (tap a manager or a
   line to zoom and open the sheet, X to zoom out, week replay); updated
   Nov 11 to the new sheet rules (no grabber, 4/5 tall, no roster section).
   Round 5 (Nov 11, page 5): four manager-sheet directions and three
   readings of "most drafted". Round 6 (Nov 11, page 6): the whole look as
   four complete systems (Sideline, Chalk Talk, Film Room, Scouting
   Report), each on This Week, Matchup and the map, plus a kit board, so
   later screens follow a chosen system instead of being designed one by
   one. Boards are generated from one component set (scratch generator,
   not in git). Nov 12: Luis picked Film Room with some Chalk Talk.
   Round 7 (page 7): This Week, Matchup and a kit in that mix, two
   manager-sheet directions (plus one on a quiet manager), and a short
   sheet at 4/5 vs sized to content. Nov 12: Luis approved This Week,
   Matchup and the kit, picked the clips manager sheet, and kept the short
   sheet for one-trade pairs (several trades: a longer scrolling sheet).
   Round 8 (page 8, Nov 12): the multi-trade pair sheet, decided the same
   day. Round 9 (page 9, Nov 12): Player case in two layouts, Roster and
   Receipts, on real league data. Nov 14: Luis picked case layout B with
   two parts of A, and approved Roster and Receipts. Round 10 (page 10,
   Nov 14): home and Lock Screen widgets at three moments of the week;
   Nov 14: Luis picked medium B (chalk panel) and kept the large widget's
   kickoff strip; Nov 16: the Lock Screen widget shows headshots, not
   names, during games. Round 11 (page 11, Nov 14): the Live Activity on the
   Lock Screen in two directions (A score first, B calls first) at five
   moments of week 10, plus the island's compact and minimal views.
   Nov 16: redrawn on the real week 10 numbers from the logger; Luis
   picked A; the expanded view (long press, and the week's one
   lead-change alert) added in A. Round 12 (page 12, Nov 17): every
   drawn-but-Proposed UI item as a row of variants to pick from; round 13
   (page 13): the app icon, the iOS 27 extra-large widget, settings and
   notifications, plus a list of what is still not drawn. Nov 17, Luis's
   round 12 picks, by row:

   | Row | Item | Pick |
   |---|---|---|
   | 1 | League switcher | A, header menu |
   | 2 | How a signal reads | B, signal lines (revisit) |
   | 3 | How strength shows | B, color is direction only (revisit) |
   | 4 | Liquid Glass | B, everywhere |
   | 5 | Sheet height | A, sized to content |
   | 6 | Widgets during games | B, last score seen |
   | 7 | Lock Screen set | A, call + 2 gauges |
   | 8 | Island compact | A, logos and scores |
   | 9 | Island minimal | B, logo with a ring |
   | 10 | Island expanded | B, who is playing now |
   | 11 | Lead-change alert | A, who moved it |

   Details are in `DESIGN.md`. Rounds 14 (page 14, "Flows") and 15 (page
   15, "States and surfaces"), Nov 17, draw the rest of r13's not-drawn
   list in the same rows-and-columns layout, with round 12's picks applied.
   r15 rows 7–9 answer round 12's follow-ups: glass on chalkboards and
   sheets, the Lock Screen rectangle during games, and the minimal ring's
   shape. Round 16 (page r16, Nov 17, at Luis's request) draws:
   - the Matchup sheet, opened from the Player case, in three layouts;
   - points allowed and routes, three ways each;
   - the market: game line and props over the week;
   - five new sheets: our number, chance to outscore, injury and practice,
     the game, role.

   Every module is tagged in the call, being tested, or context. Coverage,
   routes, location and points allowed are context, per the Nov 17 tests.

   Nov 17, Luis's round 13 and 15 picks:

   | Round · row | Item | Pick |
   |---|---|---|
   | 13 · 1 | App icon | Skipped; Nov 18 the logo is the Slate Crest (b2 B1), icon form open |
   | 13 · 2 | Extra-large widget | A, the week |
   | 13 · 3 | Settings | A, one grouped list (for now) |
   | 13 · 4 | Notifications | B, with a picture (for now) |
   | 15 · 1 | Clip and This Week states | B, an edge rail |
   | 15 · 2 | Offline and errors | A, keep the data, say how old |
   | 15 · 3 | Reduce Transparency | A, the system's gray |
   | 15 · 4 | Light mode | C, whiteboard (marker red clashes with signal red; open) |
   | 15 · 5 | Component gallery | Approved as drawn |
   | 15 · 6 | Other surfaces | Approved as drawn |
   | 15 · 7 | Chalkboards and sheets | B, glass sheets, chalk boards |
   | 15 · 8 | Lock Screen rectangle in games | C, score and faces |
   | 15 · 9 | Island minimal shape | A, a ▲/▼ notch |

   Nov 17 (late): r14 redrawn for ESPN, Sleeper and Yahoo and sign-up
   with Apple or Google (canvas Version 59, 13 rows: 1–9 onboarding,
   10–13 the first draw's rows 5–8).
   Nov 18: the logo is the Slate Crest (canvas page b2, row B1; Luis: "this
   is the direction we're going to move in", details may change; `DESIGN.md`
   Visual design). The app icon comes from it; which form is still open.
   Still waiting on Luis: every row of r14 (flows, 13 rows) and r16 (matchup
   detail, market, new sheets, 10 rows). The SwiftUI look lab waits until Luis asks (Nov 12).
   Engine work continues in parallel (Luis, Nov 10).
3. Done Nov 23: the `WeekPayload` contract (`contract/`, version 1), a
   real week 11 fixture, Python checks (`filmroom.payload`) and Swift
   models with decode tests (`FilmRoomKit/.../WeekPayload.swift`); both
   read the same files (`DESIGN.md` Platform).
4. (Started Nov 23: the design system and This Week on the week 11 sample;
   handoff, UI app.) Design system plus a gallery screen: every component in every state,
   light and dark, large text.
5. Screens: This Week → Player case → Matchup → League → Receipts.
6. Widgets (home small/medium, Lock Screen), then Live Activity and Dynamic
   Island, replaying the MNF log in the simulator.
7. On the phone: paid Apple account, App Group, APNs key, pushes from the
   engine.

Loop: Claude builds, runs the simulator and checks screenshots; Luis reviews
in the simulator or Xcode previews and makes the taste calls.

Nov 23, Luis's round 18 picks (one per app page, all full pages, as
drawn): Matchup A (the fit on one page), game line A (one game charted),
props A (one player), injury A (the practice week), the game B (your
stake first). Details in `DESIGN.md`. Round 14 is still unpicked.

Nov 21 (Luis): Swift starts now, in parallel with design: the
`WeekPayload` contract, then This Week and the Player case on sample data.
Navigation is full pages (This Week → case → details; `DESIGN.md`).

Nov 23 (Luis): the demo must show **This Week with the Player case** (and
the five round 18 pages under it, on real week data) **and the League map**.
Receipts and the widgets and Live Activity aren't required for the demo;
build them only if time is left, in that order. The market pages run on
free data (`DESIGN.md`). `candidate-fp-open` was frozen Nov 23 and passed
its one held-out run (+0.74 points per disagreement with ESPN, 95% +0.37 to
+1.12, on 2025 and 2026 weeks 1–9), so week 12 gets the first live calls and
this season's data is open.
Nov 23, built: the `WeekPayload` contract (`contract/`), and in SwiftUI the design
system, This Week, the Player case and round 18's five pages on the week 11 sample.
Next (Luis, Nov 23): the server writer, so the app shows week 12 from live data
(brief in `docs/handoff.md`, "The next session: the server writer").
Nov 23, later: the writer is built (`engine/src/filmroom/writer/`, `filmroom writer`;
`DESIGN.md` Evaluation). Luis: calls only for his own team, same-position pairs only
for now, and test cross-position pairs later (pinned in `DESIGN.md`). Week 12's first
lock is **Wed Nov 25, 6:00 PM CT** (GB at LA, a Wednesday game per nflverse and ESPN),
not Thursday. Deployed on Railway Nov 23 (~20:34 UTC); the first week 12 row is in Supabase for a test user tied to his team (`docs/handoff.md`, Backend item 4).
Nov 24: the live League map data is on Railway, and the app reads its week from
Supabase. Luis chose a demo-only account (the test user, no password) that the Mac
signs the simulator into (`ops/sim/signin`); new sign-ups are off (`DESIGN.md`,
Platform, Accounts).
Nov 24 (Luis): **Receipts are back in the demo**, as its independent check (graded
live calls; `DESIGN.md` Evaluation, `SCOPE.md`). Widgets and the Live Activity stay
optional. Next (Luis): the Matchup tab and page, with live data where it's easiest.
Nov 24, later: the writer grades Receipts (`writer/receipts.py`): Film Room's frozen
calls from week 12, ESPN's projection as the stand-in before it, on the league's box
score read Tuesday 4p CT; they ride in the week row as an optional `receipts`
(proposals in `DESIGN.md` Evaluation). Deployed Nov 25 (Luis's OK) at 23:46 UTC, after the 23:45 lock run; the 00:00 UTC run wrote them and the app shows ESPN's 14 of 29 from Supabase.
The Receipts tab is built in SwiftUI as round 9 drew it, with ESPN's stand-in leading
until a Film Room call is graded and week 12's frozen calls shown as pending (`DESIGN.md`,
Proposed Nov 24); the sample shows weeks 1-9.

Nov 24 (Luis: "play around with the look of the win chance bar"): round 19 on
the canvas (page r19, Version 69), six looks for the win chance, each on the
Matchup tab and through week 10's real swing (59% Thursday, 15% Sunday
morning, won 150.7–123.9). The number is a stand-in until the engine fits one.

Nov 25 (Luis): deploy the Receipts writer to Railway. Onboarding asks for no
email (Apple or Google only, as decided Nov 17); a private ESPN league connects
through ESPN's sign-in in a sheet (round 14 row 4 A). Round 20 redraws onboarding
in today's look: the first run in a few visual directions, and several leagues
from several platforms on one account (`DESIGN.md` Leagues and access). On the
canvas Nov 25 (Version 70): page r20 (seven screens in three looks, A Chalk
talk, B Title cards, C Quiet glass) and page r20b (This Week with two leagues
A–C, Account, three trouble states). Nov 28 (Luis): onboarding is B, Title cards,
as drawn (settles round 14's onboarding rows 1–4, 7, 8 and 10); r20b still open.
Nov 28 (Luis): onboarding is in the demo, ESPN alone is fine for it, and each
platform's full implementation isn't the priority. FantasyPros' Sunday read
built the same night (`DESIGN.md` Signals); it needs a deploy before Sunday's
11:45 AM ET mark to count for week 12. Also Nov 28: adding a league goes through
a small web endpoint in the Python server on Railway (`DESIGN.md` Platform).
Nov 28 (Luis): the FantasyPros read is OK to deploy (deployed that night). He set
up Google Cloud (project Film Room, a web client) and turned on Supabase's Google
provider; the app's welcome (round 20 B) has Continue with Google. With his OK the
demo account took his Gmail, and his first Google sign-in landed on his week (Nov 28).
Nov 28 (Luis): the add-a-league endpoint runs inside the tick's service (a volume mounts
on one service); public ESPN leagues first, private ones next through ESPN's sign-in in a
sheet, as the FantasyPros app does. Built that night (`DESIGN.md` Platform).
Nov 29 (Luis): deploy the endpoint and the writer fix (done), run the deletion test
(passed), then the onboarding screens: built that night in round 20 B and walked
end to end on the live endpoint by a UI test.
Nov 29 (Luis): adding an ESPN league is signing in to ESPN, only (no link to paste):
Film Room lists every league you're in, with your team. Built straight in B; one
ESPN login per user in Vault (he OK'd the database change). `DESIGN.md` Leagues and
access. Deployed with his OK; he signed in to ESPN and added his second league (it works).
Nov 29 (Luis): several leagues are one at a time, the league pill switches (r20b row 1 A);
built that night.
Nov 30 (Luis), the demo-readiness picks (`DESIGN.md` Leagues and access, Data rules):
- the alerts step stays and says alerts are coming (no alert is sent before APNs);
- the onboarding copy as built is approved, with r20's pill line back on Your leagues;
- r20b row 2 (Settings › Account) and 3B (ESPN signed you out) as drawn, with Google
  for Apple and "Sign out of ESPN"; 3A and 3C dropped; Settings opens from the league
  pill's menu (round 14 row 11 A);
- demo attendees can sign up, anyone with Google. First in-app deletion ships, then
  sign-ups go on with the email provider off (hosted Supabase settings), and Luis
  publishes Google's consent screen;
- other accounts get no opening-line fallback, the one part of the live rule fit on
  AusSportsBetting's personal-use file (Nov 20 rule; 1 of his 17 week 12 calls used it).

Built Nov 30: the writer change, Settings › Account with deletion and Sign out of ESPN,
the ESPN signed-out notice, and the server's `/v1/espn/status` and `DELETE
/v1/espn/signin` (`DESIGN.md` Leagues and access). Deployed Nov 30 22:06 UTC (Luis:
"deploy"). Next: the two Supabase settings for sign-ups (with his OK at the time) and his
publishing Google's consent screen.

Dec 1 (Luis), the open items from the handoff, in one round (`DESIGN.md` for each):
- a regression test for the bug story: yes. Built: `test_endpoint.py::
  test_the_week_bootstrap_ignores_row_order` passes and fails with the sort removed; slide 5
  cites it, and the PDF was rebuilt before the 3 pm deadline;
- the Roster tab ("Not built yet") stays visible for now;
- `ops/demo`'s build warnings: quiet the output (the log goes to a file); the supabase-swift
  initializers wait until after the demo, since they touch the live sign-in;
- "no people in committed data" (`DESIGN.md` Data rules): not confirmed yet, still Proposed;
- sign-ups: on now, with his OK. Done 15:18 UTC: sign-ups on, the email provider off
  (database checks pass; the demo account's session still works). Left: he publishes
  Google's consent screen.
- Agent workflow (dotfiles, not this repo): agents keep `docs/handoff.md` "Start here"
  current at the end of every turn that commits, deploys or records a decision (a rule in
  the global AGENTS.md, enforced by a Stop hook), and a new session starts with `/pickup`,
  whose opening prompt never changes. The standing rules live in the handoff's "Start here".
- README (Luis): a "What's next" section. Publishing (TestFlight, then the App Store) once he
  renews the Apple Developer Program; Sleeper and Yahoo; cross-position calls, coming soon;
  more live grading. "ESPN leagues only for now" is in the intro. The slides aren't changed
  for it: slide 6 already names Sleeper and Yahoo, the Apple membership, cross-position
  pairs and weeks 12–14 live.
- The old fixture in the history (10 real names before `1eb49a6`): leave it, no rewrite.
  He adds the professor and the TA. He submitted the URL and the PDF before 3 pm CT.
- Demo rehearsal (agent, from a fresh clone): `ops/check` and `ops/demo` pass, written down
  as `docs/demo-script.md`; Luis rehearses its live path after week 12's grades.

Dec 2 (Luis): slide 4, the README and the demo script report week 12 for **both leagues**
(`DESIGN.md` Evaluation): 5 of 7 and 0 of 4, ESPN agreeing on all 11. Read again from
`week_payloads` (the week 13 rows, 06:00 UTC): the other league's stand-in for weeks 1–11 is
29 of 51, not the 29 of 44 the Dec 1 handoff gave (a slip; 44 is the map's trade count).
He hasn't yet added the professor and the TA (GitHub shows no collaborator or invitation at
06:40 UTC) or published Google's consent screen.
Dec 2, later (Luis): pushed (`main` = `dad58e7` on GitHub); he resubmits the PDF on Canvas.
No widgets or Live Activity before the demo: no new features until after Fri Dec 4, only
fixes from his rehearsal (`DESIGN.md`, Out of scope). The signed-out start was tested on the
simulator up to Google (a throwaway UI test, not committed): a fresh install opens on the
welcome, the sample week opens, a relaunch is back on the welcome. The demo script's
`xcrun simctl` lines now set Xcode's path. At 19:05 UTC GitHub still showed no collaborator
besides him.

Dec 4 (Luis): besides the teaching team's demo, he walks through the app in his
presentation today, from Xcode and the simulator, maybe from sign-up on (not decided). Checked
that morning (`docs/demo-script.md`, section 2): the build and the live screens, and a way to
show the whole first run on his own account (`-FRWelcome -FROnboarding`) without a second
account or deleting his. Google on the simulator is the one step he still has to try.
Dec 4, later (Luis): the Roster tab is hidden until it's built (`DESIGN.md`); it only said
"Not built yet". Slide 6's "What our checks do not establish" gets a new topic, no formulas:
his pick is specific injuries ("we have a broad questionable tag but havent looked deeper into
how specific injuries (hamstring, knee, etc.) affect future play"). Checked: the rule reads only
the report's status, the report names the injury on every Questionable row, and no logged test
used it. `template-text.md` updated, with "Next test or change" to match and an evidence line;
`DESIGN.md` pins it. He pastes the text into his Google Slides deck.
Dec 4, later (Luis): Decision 1 becomes "same-position calls only" (cross-position FLEX pairs the
alternative), "more interesting and easier to talk about"; he already retitled slide 3 and filled
its choice and change in Google Slides. The held-out chart is out ("the graph is confusing"); a
private page shows six evidence options as his slide 3
(https://claude.ai/artifact/SmQSX3pa8uRAYa3v4b9LuQ), his pick pending. Counted from the final
week 12 rows: 19 close same-position choices and 4 cross-position ones the FLEX makes legal (all
in one league, three of them bench RB Rodriguez); on the box score the starter was the better pick
in 3 of the 4. Week 13 so far: 13 and 3. (A first count said 1; it missed FLEX shuffles.) Any
number that goes on the slide needs its script committed first.
Dec 4, later (Luis): Decision 1's evidence is option E, the live This Week screen. Built as its
own slide for him to import (`~/Downloads/film-room-slide3-decision1.pptx`, from
`template-text.md` by `template_deck.py f060ff4`; checked in Keynote): the screen (week 13, his
main league, QB/RB/WR clips, three tabs) and "Week 12, my leagues: 19 close choices got a call; 4
cross-position ones didn't", from `docs/slides/figures/same_position.py` (the server's own
`close_pairs`; output in `same_position.txt`).
Dec 4 (Luis asked what Film Room does with scoring formats; he floated it for Decision 2):
- Everything tested is PPR. The backtest, the rule's weights and the held-out +0.74 use ESPN's
  default PPR league's projections and actual points, FantasyPros' PPR pages for RB/WR/TE, and
  the default league's rank-to-points curve. Sleeper's projection is PPR too.
- Live, the starting number is ESPN's projection in the league's own scoring, and Receipts grade
  on the league's own box score, so those follow any format. The rule's adjustments are PPR
  points, added unchanged.
- The server reads points per reception and labels each league PPR, Half PPR or Standard
  (`writer/league.py` `scoring_label`). Nothing uses the label: no other weights, no warning, no
  refusal. `DESIGN.md`'s "score from each league's own scoringSettings" is still Proposed.
- Both his leagues are PPR. For all 18 players in week 12's 19 close pairs, each league's ESPN
  projection equals ESPN's default PPR league's, as on Nov 12 (2025 week 5, 374 players,
  `docs/research.md`).
- Format changes close calls: re-scored with ESPN's projected receptions, ESPN's own pick changes
  in 3 of those 19 pairs at half-PPR and 6 of 19 at standard (scratch `flips.py`, not committed).
Dec 4, later (Luis): Decision 2 is "PPR scoring only", replacing the freeze-at-lock decision: "we
dont need to have the independence check or whatever for decision 2. its just a decision that i
made ... i deliberately left out other scoring formats" (`DESIGN.md`, Leagues and access). League-
wide, 2025 weeks 1-18 (ESPN's default PPR league, scratch `flips2025.py`): of 37,074 close RB/WR/TE
pairs, re-scoring changes ESPN's own pick in 5.6% at half-PPR and 13.2% at standard (RB 17.4%, WR
12.1%, TE 12.3%; QB 0% of 4,073). Five slide-4 options on a private page
(https://claude.ai/artifact/3ECzbniMnX2HSNwDEK3E6E). He picked A, one pair across formats (Wilson
14.3 vs Meyers 14.0 in PPR; 8.9 vs 10.1 in standard). Built from `docs/slides/figures/
scoring_formats.py` (committed; it reproduces every number above and draws `template/formats.png`).
The slide's Change says the agent tested on ESPN's default PPR league after the Nov 12 check (374
of 374 players identical, `docs/research.md`): the record shows that check, not a request from
him to use PPR only, so the slide doesn't claim one. Demo script's run table now names both new
decisions.

Dec 5 (Luis): `secrets/` comes off GitHub. His `abb5397` gitignored it; the two tracked files
are now untracked, and the encrypted files stay on his Mac (`DESIGN.md`, Leagues and access). The
accidental `.claude/worktrees/` gitlink from the same commit is untracked and ignored. He plans to
make the repo public for the professor and the TA. Checked first, counts only:
- no plaintext key or league ID appears anywhere in the 200 commits' history;
- two committed design mockups still hold all nine leaguemates' real names and team names;
- the history keeps those names regardless.
His call is pending (handoff, "Waiting on Luis").
Dec 5 (Luis): his Google Slides export of Dec 4 (`~/Downloads/FILM ROOM (1).pdf`, nine pages) is
the final deck, committed as `docs/slides/film-room-slides.pdf`. The README's "The slides" lists
each page's evidence. Slide 1 still names `2e59056`, and the Caleb example's script isn't committed.
Dec 5, later (Luis: "commit and push"): the scripts behind pages 3 and 9 are committed. `figures/
week13_times.py` prints week 13's kickoffs, locks and grading in Central time. `figures/caleb_example.py`
runs the frozen rule on the held-out test's own frame and prints every number on the Caleb page
(15.90, +2.51, 18.41, 25.3), after a `nflverse pull --seasons 2026` brought the weekly rosters
through week 12. The Dec 3 scratch script never had a week 12 row. The page builders
(`caleb_slide.py`, `week_slides.py`) are committed as they ran.

Rough calendar (demo about mid-December; Nov 21: about two weeks out, around
Dec 5, so this calendar is out of date; the Nov 23 scope above replaces it):

- Week 10 (Nov 10–16): engine 2–4; app 1–3.
- Week 11 (Nov 17–23): engine 5; This Week and Player case.
- Week 12 (Nov 24–30): engine 6–7, first live calls; widgets.
- Week 13 (Dec 1–7): Live Activity, League, Receipts screen; engine 8.
- Week 14 (Dec 8–14): demo hardening (replay mode, `check`, setup steps for
  staff) and slides.

Receipts get only 2–3 graded live weeks before the demo, so the backtest
carries the accuracy evidence. If time runs short, cut in this order: the
history-based part of trade suitors (keep roster need), the Kalshi
cross-check, the Mac menu bar app.

Decided Nov 20: the phone gets the engine's output from Supabase (each
user's week as a Postgres row only they can read), written by the server on
Railway; private-league cookies are stored on the server, encrypted
(`DESIGN.md` Platform, Leagues and access).
