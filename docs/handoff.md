# Session handoff

**A fresh session starts with `/pickup`**, which reads "Start here" below, then the files it
lists under "Read first". Agents keep "Start here" current at the end of every turn that
commits, deploys, changes a hosted setting or records a decision (Luis, Dec 1; the rule is
in `~/dotfiles/AGENTS.md`, "Handoffs", and a Stop hook enforces it).

Sessions so far:
- Dec 9: after the course. Cross-position calls tested (PASS), built, deployed; work on the
  branch `cross-position`. Then the live Q tag's source, with a weekly check (not deployed).
- Dec 2 (afternoon): pushed; the signed-out start tested up to Google; no features
  before the demo.
- Dec 2 (early): slide 4 with week 12's grades for both leagues; the deck rebuilt.
- Dec 1 (morning): sign-ups on, the bug story's regression test (slide 5 and the PDF
  rebuilt), `ops/demo`'s quiet build, the demo script, the handoff automation.
- Nov 30: Settings › Account and deletion, the slide deck, `README.md`, `ops/check`,
  `ops/demo`, the scrubbed week 11 replay.
- Nov 24–29: the Receipts writer, FantasyPros' read, the add-a-league endpoint, ESPN
  sign-in, onboarding and the league pill.
- Nov 18–23: the writer, the freeze and confirm (PASS), the contract, the app's pages.
- Nov 12–18: rounds 9–16 and the signal tests.

This file doesn't repeat what other docs hold:
- the project, plan, calendar and course rules: `NOTES.md`;
- every decision, Decided vs Proposed: `DESIGN.md`;
- facts and sources: `docs/research.md`;
- the server and its settings: `ops/README.md`;
- setup, the check, the demo and the slides' evidence: `README.md`;
- why the scope changed: `SCOPE.md`.

It carries what they don't: where scratch work lives, how the canvas is built and
published, how Luis likes to work, slips not to repeat, and the state of work in flight.

## Start here

Updated Thu Dec 10, 20:30 UTC (Thu Dec 10, 2:30 pm CT).

### Read first

`NOTES.md`, then `README.md`. Look up `DESIGN.md` and `docs/demo-script.md` when a step
needs them.

### Standing rules (Luis)

- Commit locally; push only when Luis says "push".
- Deploy only after Luis says "deploy", with no lock due at the next two quarter-hour marks
  (`cd engine && uv run filmroom tick --now <mark> --dry-run`; silence means none).
- Hosted Supabase or Railway setting changes need his OK at the time.
- Never print ESPN league IDs, ESPN cookies, secrets, or his leaguemates' names.
- Record his decisions in `DESIGN.md` and `NOTES.md` in the same turn.
- Questions for him go in one round.
- New work goes on a branch until grades post (now `cross-position`); `main` stays as graded at
  the Dec 6 edit close (`21ef854`) (Luis, Dec 9).

### Where things stand

- **Dec 9: the course is over.** Luis resubmitted the final PDF before the Dec 6 close, and
  the demo turned up nothing to fix. The repo is **public**, with the leaguemates' names left
  in two mockups and the history (his call: `DESIGN.md` Data rules). He's keeping Film Room
  going, on the branch `cross-position` (`NOTES.md`, "After the edit close").
- **Cross-position calls (Dec 9; `DESIGN.md` Platform, under "same-position pairs only for
  now").**
  - His picks: the frozen rule as it is (each side gets its own position's weights), judged
    once on 2025 + 2026 weeks 1–9, on more points.
  - Dev (2018–2024, `2cd99e4`): +0.74 out of sample, power 87%.
  - Frozen in `61bc21c` (`docs/preregistration/cross-2025.json`): the weights are copied, not
    refit, and the stored DynastyProcess ID map is pinned by hash.
  - **PASS** (`52c98c6`): +0.62 points per disagreement (+0.23 to +1.0), right on 53.2% of
    9,855.
  - Live: any swap the FLEX allows, shown as the same clip with both positions named. Built
    in `f74bb98` (writer, contract, app); the README is updated (`740cea7`).
  - **Deployed** Dec 9, 22:36 UTC (his "deploy"; no lock at 22:45 or 23:00). Checked after the 23:00 UTC run:
    both week 14 rows were rewritten with 0 contract problems. The second league has 2
    cross-position calls (Diggs and Wilson, WR, each vs bench RB Croskey-Merritt; Film Room
    keeps the WR as ESPN does; locks Sun Dec 13 17:00 UTC). `/healthz` is 200.
  - The branch is **pushed** (his "push the branch"). `main` on GitHub is untouched.
- **The live Q tag's source (Dec 9, his pick "A"; `DESIGN.md` Platform, after "the injury
  itself").**
  - The problem: ESPN clears Questionable at inactives (kickoff − 90 min) for a player who is
    active, but the rule was fit on the final report's Q. In weeks 12–13 the tag was gone at
    the lock for 11 of the 18 report-Q players who played. One pick would have changed (week
    13, Tate vs Meyers).
  - Now the writer reads ESPN's status from its last payload kept between the final report
    and inactives (`calls.q_tag_status`). The Health row says both ("questionable on the
    final report, active today"), his pick.
  - The weekly check: `filmroom writer q-check --week N` (`writer/qcheck.py`, engine README).
    Weeks 12–13: 306 of 307 agree. The one miss, Kincaid, was added to a roster after his
    inactives.
  - Built in `4fb76bd`. Fresh clone: `ops/check` passes, 243 passed + 1 skipped, Swift
    16 + 31.
  - **Deployed** Dec 10, 01:49 UTC (his "deploy"; no lock at 02:00 or 02:15). The 02:00 run
    rewrote both week 14 rows with 0 contract problems and the same calls, cross-position
    ones included: nothing changes before a game's inactives. `/healthz` 200. **Pushed**
    (his "push"): `cross-position` on GitHub is at `3b229cb`.
- **Design canvas (Dec 10, his request):** ideas for the market graphs, the league switcher
  (before and after the tap) and the back button, in the app's look:
  https://claude.ai/artifact/Pg6mUUs54MPHJpnzZt4x5Z (private; not in the repo). The game
  line artboard is live (tabs, scrubber) on week 12's real SEA at SF lines. **His picks
  (Dec 10):** the back button 2 + 5 + 6 and the league pill B + C with D's dot, menu A
  (`DESIGN.md` Visual design, Leagues and access); the market graphs are **pinned**.
  **Built Dec 10** (his "start building"), **pushed** (his "push"): `cross-position` on
  GitHub is at `6a62f6c`. The app is running on the simulator for him (DeviceHub open):
  - Back: a glass circle, the trail beside it (WEEK / CASE / GAME LINE, each crumb goes back
    there), hold for the stack as a menu, and a floating bar once a page scrolls past its
    header (`PageParts.swift`, `Navigation.swift`'s `FullPage` and `Route.crumb`).
  - The pill: two lines (name; "WK 14 · 11–2 · 1ST"), the other league's mark peeking out,
    the orange dot and line while another league has a call locking within 24 h; a tap
    opens the card over the tabs (rows with standing, clips, projected margin; Add a league;
    Settings); a long press goes back to the last league; the tabs cross-fade on a switch
    (`LeaguePill.swift`, `LeagueSummary.swift`, `WeekModel.leagueChoice`).
  - Where it differs from the drawings (eyebrow kept, the bar's right side empty, no
    chevron nudge, no glass morph): `DESIGN.md`, the two "Built (Dec 10)" bullets.
  - Checked: `ops/check` passes (244 locally, Swift 16 + 34); `LeaguePillUITests` passes
    (card, then a switch, run twice); simulator screenshots of the trail, the scrolled bar,
    the pill on all three tabs and the card, on his live weeks. Not seen on screen: the
    orange heads-up (no league had a call within 24 h at build; unit-tested), the hold
    menu and the long press.
  - **He tried it (Dec 10): approved as built**, "leave them as they are for now"
    (`DESIGN.md`, both "Built (Dec 10)" bullets).
- **Accuracy review and free items 1–3 (Dec 10, his request, then "yes start the free items
  1-3"): one input passes its dev bar, nothing live changes.** Details: `docs/research.md`,
  "Where accuracy could still come from"; `DESIGN.md` Signals, "Free items 1–3".
  - The review (in chat): football stats are priced into ESPN; consensus, market prices
    and late news are what beat it. A fifth of close pairs lock Wed–Sat, before the Sunday
    FantasyPros read, so those RB/WR/TE calls are mostly ESPN's own pick. The Q penalty is
    for players who play, so the Dec 9 Q fix stands.
  - Sleeper's archive passes the rewrite check (69% identical to our pre-kickoff copies).
    Sleeper on top of the rule **fails** (+0.19, −0.20 to +0.59, 5,397).
  - **`candidate-fp-open-fri` passes its dev bar, barely**: FantasyPros' Friday scrape
    standing in for the Sunday page at early locks, +0.88 (+0.03 to +1.67) on 1,170 changed
    picks against the frozen rule. Not live. A judged run on unseen seasons comes first,
    and it has little power anywhere we have now (about one in three on 2025 + 2026
    weeks 1–13).
  - D/ST inputs on the opponent's offense and the first game back are **out** at the screen.
  - FFToday can't serve Thursday locks (lookahead). The tick now saves a **mid-week
    FantasyPros copy** at Thursday, Friday and Saturday locks, stored apart so the live
    rule can't read it (`668da0e`). **Deployed** Dec 10, 20:01 UTC (his "deploy"; no lock at
    20:15 or 20:30); `/healthz` 200. The first copy is due at tonight's 00:15 UTC lock (MIN at
    NE). He asked whether I recommend it: yes, because the copies can't be collected later
    and it can't change a call. The 20:15 UTC run on the new code exited 0.
  - Commits `edc0d75`, `3d8901f`, `4eb27a9`, `4682ffc`, `668da0e`; `ops/check` passes (269,
    Swift 16 + 34).
- **The injury itself (Dec 10, his request: "not all injuries or Q designations are created
  equal"): tested, out, nothing added.** Details: `docs/research.md`, "The injury itself";
  `DESIGN.md`, the pinned injury item. His answers: both situations (playing Questionable,
  first game back), costs learned on 2009–2017, six body-part groups, practice as severity.
  - Defined before any result (`a41e998`), built in `backtest/injury.py` (`8691f30`, 27
    tests), and run (`2add256`, logged). nflverse 2009–2017 stats, injuries, rosters and
    2012–2017 snaps are now in the raw store.
  - On 2009–2017, a hamstring costs no more than an ankle for players who play Questionable.
    Only head/neck stands out, and it runs the other way. Practice adds nothing.
  - The 2018–2021 screen of `inj_q` and `inj_back` at QB/RB/WR/TE: all eight out (best:
    `inj_q` WR, p = 0.07). No dev run.
  - Seen after the screen (descriptive): ESPN's miss on 2018–2021 Questionable players
    lines up with practice (full −0.4, limited −1.7, did not practice −2.8). 2016–2017
    doesn't back it.
  - **Practice status as its own input (his "yes test q players' status as its own input
    on 22-24"): fails.** `candidate-fp-open-qprac` was registered before the run (`1efc209`;
    logged as defined after a look). Against the frozen rule on 2022–2024: −0.16 points per
    disagreement (−1.26 to +0.94), right on 50.3% of 792 (`257f73f`). The rule is
    unchanged; nothing in the app reads practice status.
- **Two accuracy questions (Dec 10, his request): both answered, nothing added to the rule.**
  Details: `docs/research.md`, "Two questions from Luis (Dec 10)"; `DESIGN.md` Signals,
  "Tested (Dec 10)".
  - *ESPN after a bad week:* no overcorrection on 2018–2024 (exploratory; one-off scratch
    script, not committed). ESPN moves the next projection 0.07–0.12 points per point of
    the miss. Afterwards QB and RB do slightly worse than the lowered number, and WR and TE
    about the same. Blind spot: players projected under 5 drop out.
  - *His example, Stefon Diggs:* week 13 projected 12.81, scored 6.0 (Daniels left after 9
    snaps). Week 14 is 10.54, but it was already 11.55 on Dec 1, before week 13 kicked off:
    Washington's implied total is about 21 as a home underdog to HOU. Most of the drop is
    expected TDs (0.47 to 0.25). The cut after week 13 was −0.82, the night Daniels was hurt
    (ESPN: Questionable). Sleeper has Diggs at 11.97, Film Room at 10.63. He's in five
    close WR calls in the second league; FantasyPros' Sunday read can still move them.
  - *Forecast wind at WR on top of the frozen rule* (his "yes"): `candidate-fp-open-wrwind`
    was registered with its bar before the run (`2aa80dd`). It **fails**: +0.33 points per
    disagreement against `candidate-fp-open` (−0.19 to +0.83), right on 53.0% of 3,839.
    13 rows are in `docs/experiment-log.csv`; the output is in
    `data/derived/endpoint_dev_wrwind_2018_2024.txt`. `ops/check` passes (244, Swift
    16 + 34).
  - *Where a future input is judged* (his question; nothing needs it now):
    - 2026 weeks 10–13 are fresh, and grow each week.
    - 2025 + 2026 weeks 1–9 were judged twice already, so a third look there is weaker
      evidence.
    - ESPN's past projections start in 2018 (2016–17 return 404), so there's no older ESPN
      data to source. The pre-2018 files Luis found don't change that (next bullet).
    - Any wind test on 2025–26 needs that season's outdoor forecasts pulled first.
- **ESPN projections before 2018, from Luis's GitHub finds (Dec 10, his request): checked;
  none can be the fair test.** Details: `docs/research.md`, "ESPN projections before 2018,
  from Luis's sources (Dec 10)". Nothing was added to the repo's data or code.
  - Only datascope's file is weekly: 2014 weeks 1–15. The FFA (2012–14) and BenikaH
    (2015–16) files are preseason season totals; BenikaH's "ppr" file is standard points
    plus catches.
  - The 2014 file is ESPN's final pre-game numbers, but in whole numbers (0 or 1 TD for
    every WR). On 2018–2024, showing ESPN that way moves 48–67% of projections by 2+ points.
  - 2014 ESPN was also less accurate (WR r 0.37 vs 0.45 in the same format), and it reacted
    to a bad week three times as much (+0.26 vs +0.09 a point at WR). The Q tag meant
    something else before 2016, and there's no forecast wind.
  - Its one use so far: the bad-week check rerun on 2014 again shows no clear overcorrection.
  - 2015–2017 checked: ESPN's API returns 404; the Wayback Machine has only 6 weeks with 80+
    WRs saved before kickoff; FantasyPros' projection pages ignore the year.
    FantasyPros' ranking pages do go back (2014: 10 experts).
- **How ESPN's projection moves before a game (Dec 10, his question):** we have it from Nov
  12 on, from our own captures. Details: `docs/research.md`, "How ESPN's projection moves
  before a game (Dec 10)".
  - Sources: hourly payloads (rostered players, weeks 12–14); default reads (every player,
    2–3 a day, upcoming weeks included); Sleeper reads. Nothing exists before Nov 12, because
    ESPN keeps only the final number.
  - Within the week, little moves: 10% of players move 1+ point. Most of the movement comes
    Friday (injury reports), then Wednesday and Sunday morning.
  - A week or more out, the number is about 1.5 points from the final; the Tuesday rebuild
    after the previous week's games halves that.
  - Descriptive only: no outcomes were joined, so the fresh 2026 weeks stay unused.
  - His example, Jahmyr Gibbs, week 12 (Thanksgiving vs CHI):
    - 23.23 two weeks out (Nov 12), 24.32 (Nov 17);
    - 25.59 after his week 11 game (Mon Nov 23);
    - flat through kickoff: 25.61 at 1 PM ET Thu Nov 26.
  - **Found on the way: ESPN edits some stored projections after kickoff.** Gibbs went to
    26.18 three days after his game (he scored 48.2).
    - Rostered players, last hourly reading vs the stored number: 123 of 395 changed,
      averaging 0.26 points, toward the result only 53% of the time.
    - The backtests use the stored numbers, so they carry this small noise. If anything it
      understates the rule's gains. Live calls aren't affected.
    - `docs/research.md`, "Forward check, weeks 11–13".
- **FFToday's weekly projections (Dec 10, his find): FFToday's own numbers, not ESPN's.**
  Details: `docs/research.md`, "FFToday's weekly projections (Dec 10)".
  - The scoring is ESPN PPR, but the numbers are FFToday's: week 12 RBs average 1.67 points
    from ESPN's pre-kickoff number. Gibbs's match (25.6 vs 25.61) is a coincidence.
  - Format: whole numbers 2010–2018, whole TDs 2019–2022, decimal TDs from 2023.
  - The archive keeps its pre-game numbers (Wayback captures match today's pages).
  - Use: not a replacement for ESPN's history. It can be tested as a new input ("FFToday
    minus ESPN"), screened on 2018–2021 and run against `candidate-fp-open`.
  - **His go-ahead (Dec 10): "yes start the download and the screen".**
    - The crawler and the input `fft_gap` are in `9a2815a` (`filmroom fftoday pull/check`).
      The screen and the bar for any dev run were written down before any result.
    - The download is complete: 773 pages from 2018–2024 in `data/raw/fftoday`. FFToday
      has a number for 88–100% of the backtest's player-weeks; three renames are in
      `fftoday.RENAMES`.
    - **Screen (2018–2021, over `candidate-fp-open`): QB survives** (+0.22 [+0.08, +0.35]);
      RB, WR and TE are out.
    - **QB run (his "yes run the qb test"): fails its bar, not added.**
      `candidate-fp-open-fft` was registered in `4477aaa`. Against `candidate-fp-open` on
      2022–2024: +0.43 points per disagreement (−0.59 to +1.48), 547 disagreements. The
      rule is unchanged, and nothing in the app reads FFToday.
- **`ops/railway/pull` fixed** (`b90daf8`): from Dec 3 on, each download nested a second
  copy that the merge never read. The fixed pull brought in 176 odds, 20 ESPN-defaults,
  426 Sleeper and 262 payload records.
- **Deadlines (all past)** (`NOTES.md`, "The demo and code item"):
  - the repo URL and the slide PDF are due **Tue Dec 1, 3 pm CT (21:00 UTC)**;
  - commits and a resubmitted PDF count until **Dec 6** (the edit close);
  - the demo is **Fri Dec 4** (about 20 minutes): `docs/demo-script.md`.
- **All pushed** (Dec 4, ~23:22 CT, by Luis): origin = `abb5397`, his own "gitignore update"
  commit. That commit also took in the formula-slide code (`template_figures.py`,
  `figures/template/formula.png`/`.svg`, `template_deck.py`'s full-width branch), added
  `secrets/` to `.gitignore` (`espn.env` and `odds-api.env` stay tracked; `supabase.env` is
  now ignored), and by accident a gitlink: `.claude/worktrees/agent-a0fb086a87800ae66`, a
  Nov 24 agent worktree whose branch is merged into `main`. GitHub shows it as a broken
  submodule. **Fixed locally in `bd73a38`** (Luis, Dec 5: "the secrets dir ... is still
  showing on github"): `secrets/` untracked (the files stay on his Mac and still decrypt), the
  gitlink untracked and `.claude/worktrees/` ignored. The worktree folder itself is left in
  place. History keeps the encrypted files.
- **Pushed Dec 5, ~18:40 UTC** (Luis: "commit and push"): `main` on GitHub has everything through
  this handoff, including the secrets fix, the final deck and the slide scripts.
- **On GitHub** (Luis: "push", Dec 1 ~15:46 UTC): `main` and the tag `start` (= `59ce1b0`).
  Later pushes are `git push origin main`, only when he asks. Nothing is final until the
  Dec 6 edit close: the default branch then is what's graded.
- **Also pushed** (Luis: "push"): the README's "What's next" section (publishing after the
  Apple Developer renewal, Sleeper and Yahoo, cross-position calls, more live grading) and
  "ESPN leagues only for now" in its intro. The slides aren't changed for it.
- **Submitted** (Luis, before 3 pm CT Dec 1): the repo URL and `docs/slides/film-room-slides.pdf`
  (it describes `dc6e780`; slide 5 cites the regression test). The history stays as is (his
  call, Dec 1); he adds the professor and the TA himself.
- **Week 12 graded** (the 22:00 UTC writer run, Dec 1; read again Dec 2 from `week_payloads`,
  week 13's `receipts`): my league 5 of 7 right, the other league 0 of 4. ESPN's projection
  agreed with all 11 calls (`espn_agreed`), so week 12 doesn't separate Film Room from ESPN.
  No ties or both-started pairs, but found Dec 3: the other league had 9 calls and 4 graded.
  Its 5 Thanksgiving calls were made after their lock (league added Nov 29, 02:32 UTC), and
  Receipts skips those without counting them (`receipts.film_room_calls`). Weeks 1–11 (ESPN's stand-in): 14 of 29
  and **29 of 51** (the Dec 1 handoff's "29 of 44" was a slip). The Railway log has no grading
  line; the payload is the record.
- **Slide 4 redone** (Luis, Dec 2: both leagues; `DESIGN.md` Evaluation): the text, a fresh
  live Receipts screenshot (slide 1 shows it too), `README.md` and `docs/demo-script.md`.
  Sources `5326593`, deck and PDF `2d14963`; every preview checked. **Pushed** Dec 2 (Luis:
  "push"; origin = `dad58e7`). Later commits are local until he says "push" again.
- **No new features before the demo** (Luis, Dec 2; `DESIGN.md` Out of scope): no widgets or
  Live Activity; `main` changes only for what his rehearsal finds.
- **The signed-out start, tested Dec 2 up to Google** (a throwaway UI test, not committed, on
  the wiped simulator): the welcome, "Look at a sample week first" (the sample, labeled), and a
  relaunch back on the welcome. The demo script's `xcrun simctl` lines now set Xcode's path.
  The simulator is signed back in (`ops/sim/signin`) on the live week 13.
- **Data map** for Luis: a private claude.ai page (Dec 1) drawn from the code at `ef91f84`:
  the server's sources, the phone's calls, the Supabase tables, the payload's parts, the
  schedule and five user flows. Not in the repo. Dec 3 (Luis: "dumb it down"): a **Simple
  version** view added; it opens first (four parts, three things to remember, five flows in
  plain steps, a glossary), and the original is "Full detail" (`#full`). Not in the repo.
- **Sign-ups are on** (Dec 1, 15:18 UTC, his OK): anyone with Google; the email provider
  is off. Google admits only its test users until Luis publishes the consent screen.
  Checks after the change: `/auth/v1/settings`; the 43 database checks pass; the demo
  account's session still works.
- **Rehearsed from a clean start** (a fresh clone of `4a732ee`): `ops/check` passed in 31 s
  (231 + 1 skipped, Swift 16 + 28, confirm +0.74). `ops/demo` ran in 45 s, quiet build, 6
  calls, `contract: ok`, and the app on the file week. The script's test commands ran as
  written, the planted bug included.
- **Live:** both leagues are written hourly. Week 12's first real grades come from the
  **22:00 UTC writer run today** (4 pm CT), an hour after the PDF deadline.

### Next, in order

Now (Dec 9, on `cross-position`):

1. **Done Dec 10:** both accuracy questions (nothing added to the rule), his approval of
   the build, and his pre-2018 sources (none usable for the fair test). The orange heads-up first shows Sat Dec 12, 11 am CT: no week 14 call is in
   Thursday's game. A new input follows the same order: register it with its bar, run
   `endpoint dev` against `candidate-fp-open`, and choose the judged data before any judged
   run (Where things stand).
2. **Thursday's MIN at NE is the first game read the new way** (inactives 23:45 UTC Dec 10,
   lock 00:15 UTC Dec 11). Nothing to do unless a call has a Q player on those teams; then
   check his Health row says "questionable on the final report, active today". As of the
   17:00 UTC Dec 10 rows, no week 14 call (5 in one league, 13 in the other, 2 of them
   cross-position) has a MIN or NE player.
2a. **Check the first mid-week FantasyPros copy** after tonight's 00:15 UTC lock: the
   Railway log should show "FantasyPros mid-week copy (not used by the rule) saved (4 of 4
   pages)", and the week 14 rows' calls must be unchanged by it. Saturday copies start with
   week 15's Saturday games.
3. **Every Wednesday, the Q check** for the week just graded: `ops/railway/pull`, `cd engine
   && uv run filmroom nflverse pull --seasons 2026`, then `uv run filmroom writer q-check
   --week N`. Exit 2 means nflverse doesn't have the report yet. Any tag that differs goes to
   Luis (NFL players only).
4. **Watch week 14's cross-position calls.** They freeze at their locks; the first grades
   come Tue Dec 15, 22:00 UTC. Read them from `week_payloads` (counts and NFL players only;
   Gotchas, "Reading grades"). The simulator (iPhone 14 Pro Max) runs the branch's build
   (installed Dec 10 02:45 UTC with the Dec 10 picks, his session kept), so it shows "FLEX ·
   WR vs RB".
5. **After grades post** (Luis says when): merge `cross-position` into `main` and push, only
   on his word.
6. Then his pick of what's next: README "What's next" (publishing after the Apple renewal,
   Sleeper and Yahoo), widgets and the Live Activity (his Dec 2 order), or the pinned injury
   inputs (`DESIGN.md` Platform: injury type, first game back).

The course items below (Dec 1–6) are done or expired; kept for history.

1. ~~Before 3 pm CT~~ done: submitted. Luis adds the professor and the TA.
2. ~~Slide 4 with week 12~~ done and pushed Dec 2. Left for Luis: resubmit
   `docs/slides/film-room-slides.pdf` on Canvas (by Dec 6).
3. **The deck redone in the template** (Luis, Dec 3; `NOTES.md` "Deck"), for the Dec 4 demo:
   `docs/slides/film-room-template.pptx`, built by `template_deck.py 89aab55` from
   `template-text.md` and `figures/template/`. Seen rendered through Keynote's PDF export
   (`osascript`, Dec 3): every slide fits after three fixes (slide 5's title box, the chart's
   label sizes, slide 2's library line). Keynote's first export hung on a dialog only Luis
   could see; wrap osascript in `timeout`. Luis put it in Google Slides and downloaded a PDF
   (Dec 3, `~/Downloads/FILM ROOM SLIDES.pdf`); his one edit (slide 1's "why") is synced into
   `template-text.md`. He then asked for a simpler debugging story and app screens: the
   builder now takes `[phone shots/X.png]` (a screen beside the text, or a row of four), and
   a private page shows the preview (https://claude.ai/artifact/22NkttvioJGzUgYJqoUfKH).
   His picks (Dec 3): Decision 2 gets the Receipts screen; no demo-screens slide; none of
   the first four stories. The page now has two new ones from week 12's live calls (read
   from `week_payloads`): "the missing receipts" (recommended; the other league's 5
   Thanksgiving calls) and "did the rule even run?" (no live disagreement with ESPN; 9 of 16
   calls locked before Sunday's FantasyPros read). Their text is on the page; the preview's
   source is in the session scratchpad, so rebuild from the page if it's lost. He then
   picked the trade-counter bug (Dec 3, evening). Digging found a live bug, now fixed:
   - **The League map mixed his two leagues** (`27e7032`; deployed Dec 3 21:34 UTC with
     his "deploy", then one `railway ssh --service tick -- filmroom writer run`). The ESPN
     store is shared, and `run._final` picked a saved box score, transaction or last-season
     read by season and week only. Kept payloads (`ops/railway/pull`) show his map right
     on Nov 24–26 (44, then 45 trades), the second league added Nov 29 02:32 UTC, and his
     map at 164 by 03:00 (44 "trades" in week 1). Now a read counts only if ESPN's echoed
     id is the league's; `test_a_finished_weeks_read_is_this_leagues_own` fails without it.
     Live after the run: 49 trades in his league (ESPN's counter 56, the known undercount)
     and 9 in the other (ESPN 9); before, 169 and 126. The old "44 vs 50" was the correct
     Nov 24 map against ESPN's counter, so the undercount stands.
   - **The deck** (Luis's picks, Dec 3): slide 5 is this bug, with live screenshots of the
     map before and after (`shots/map-bugged.png`, `shots/map-fixed.png`); Decision 2 has
     the Receipts screen; no demo-screens slide; no speaker notes. `film-room-template.pptx`
     describes `2e59056` (`7daf4e0`); every page checked in Keynote. The ideas page now
     shows the final deck and the story in plain words (link above).
   - **Proposed, waiting on Luis (Dec 3, 22:20 UTC; he asked for the formula's math and
     every factor considered):** a new slide 3, "Film Room's formula" (the equation, each
     position's weights from `endpoint-2025.json`, and per position the factors tested and
     not kept, from `docs/experiment-log.csv` and `docs/research.md`), and Decision 1 as
     slide 4, "which factors go in", keeping the held-out chart. That makes 7 slides (the
     guide allows adding). Committed by Luis in `abb5397` (Dec 4): `template_figures.py` draws
     `figures/template/formula.png` (`uv run --with pillow`); `template_deck.py` has a
     full-width figure branch. The preview text is
     `/private/tmp/claude-501/s/261245867396/scratchpad/ideas/d1b/text.md`. If he says
     yes: copy it into `template-text.md`, rebuild, commit. If no: drop those changes.
     Overtaken: his deck now has a page with the equation alone (page 8), cropped from
     `formula.png`, before the Caleb example; `template-text.md` doesn't have it.
   - **Found Dec 3, 23:10 UTC, not fixed, not yet on any slide:** the held-out test
     (2025 + 2026 wks 1–9) had no wind forecast for any outdoor game (0 of 552 QB
     rows; 2018–24 has all). There, wind only nudged indoor games (0 mph, +0.42 for a
     QB). The live server does fetch outdoor forecasts. Rerunning the test would be a
     second look at held-out data, so that's Luis's call. The worked example for his
     slide (Caleb Williams vs Jameis Winston, 2026 wk 6, +10.02) is on the ideas page;
     scripts in `/private/tmp/claude-501/s/261245867396/scratchpad/ex/` (`heldout2.py`
     rebuilds the Nov 23 run and reproduces +0.74 on 9,619 exactly). Any number he puts
     on a slide needs its script committed first.
   - **Pinned (Luis, Dec 3), not tested:** a "first game back from injury" factor. Week
     6 he started Kirk Cousins over Caleb Williams, who was back from a grade 2
     hamstring after missing wks 3–5. The formula only took the Q tag (−1.28). Already
     on edge-research's list ("add first game back"), never tested.
   - **Found Dec 3; fixed Dec 9 in `4fb76bd`, not deployed (Where things stand):** the live server's Q tag comes from ESPN's player status
     (`writer/build.py`), but the formula was fit and tested on the NFL's final injury
     report. They can disagree: Caleb wk 12 was "questionable" on ESPN but not on the
     report. His example slide (scratch `ex/slide/caleb_slide.py`, Film Room 18.41 vs
     ESPN 15.90, actual 25.3) uses the report, as the test did.
   - **Slides 7 and 8 (Luis, Dec 4; `NOTES.md` "Deck"):** he imports them into his Google
     Slides deck himself, from `~/Downloads/film-room-deck-with-example.pptx` (the committed
     6 + the Caleb example as 7) and `~/Downloads/film-room-week-at-a-glance.pptx` (week 13's
     timeline, Central time). Builders: scratch `ex/slide/caleb_slide.py` and
     `ex/week/week_slides.py timeline`; the week slide's times come from committed code
     (`railway-job`, `writer/run.py`, `tick.py`, `receipts.grade_at`). Not committed: those
     builders, and a script that computes 18.41. 25.3 stays (Luis, Dec 4: he misread his
     25.9). Slide 8 went after slide 2 (his deck, Dec 4). Still waiting on Luis: whether to
     commit the scripts (the course's evidence rule needs them if 7 and 8 are submitted).
     They're still in that scratchpad: `ex/slide/caleb_slide.py`, `ex/w12caleb.py`,
     `ex/w12calc.py`, `ex/week/week_slides.py`.
   - **His Google Slides PDF, reviewed Dec 5 05:30 UTC:** `~/Downloads/FILM ROOM (1).pdf`
     (Dec 4 23:18 CT, 9 pages: 1, 2, week at a glance, D1, D2, the bug, what remains, the
     equation, Caleb). Every link resolves at its own commit, and all of those commits are
     on origin. Off:
     - **Slide 1 says `commit 2e59056`**, but slides 3–4 cite `same_position.py` and
       `scoring_formats.py`, which were added later. The described commit must contain
       every cited file.
     - Slides 7–8 have no committed script behind their numbers.
     - Cosmetic: the page numbers are out of order (the week page shows 8, D1's 3 is under
       the phone, the equation page has none, Caleb shows 7). The equation page shows the
       cut-off top of a second line. D2's "change the call significantly" has no test
       behind it; the measured figures are 13.2% of close RB/WR/TE pairs at standard and
       5.6% at half-PPR (2025, `scoring_formats.py`'s league-wide figures in `NOTES.md`).
   **Done Dec 5 (`4e36d8a`):** Luis: "that new pdf is my final deck". It's committed as
   `docs/slides/film-room-slides.pdf`. `README.md` "The slides" replaces "Rebuilding the
   slides" and lists each page's evidence; every path in it is tracked. It warns that
   `build.py` writes over that PDF. He made it final without changing slide 1's commit
   (`2e59056`, which lacks `same_position.py` and `scoring_formats.py`).
   **Scripts committed** (`de61c89`, Luis: "yes commit"): `figures/week13_times.py` (page 3)
   and `figures/caleb_example.py` (page 9), each with its `.txt`. Both reproduce their page
   exactly; the Caleb run reads the held-out test's own frame, and needed `uv run filmroom
   nflverse pull --seasons 2026` (Dec 5; local `data/` only) for week 12's weekly rosters.
   The builders `caleb_slide.py` and `week_slides.py` are committed as they ran. The README's
   slide table cites all four.
   Not changed: `docs/demo-script.md`'s run table still has the old slide numbers and
   debugging story.
   **Next:** he resubmits that PDF on Canvas (by Dec 6).
4. **Luis rehearses the live path** (`docs/demo-script.md`, section 2). Dec 4 (Luis): he
   also walks through the app in his presentation today, from Xcode and the simulator, maybe
   from sign-up on. Checked Dec 4, 16:00–16:25 UTC: a fresh clone of `6262d1c` passes
   `ops/check` (232 + 1 skipped) and `ops/demo --no-app`; the app builds for the iPhone 14 Pro
   Max (now in Xcode's DerivedData, so Run is quick); live on week 13, This Week, a Player
   case, the map and Receipts load; `-FRWelcome -FROnboarding` (one line in section 2) shows
   the welcome and then the whole first run on his own account. Untested: Google on the
   simulator (he must try it once) and ESPN's sheet. Warned in the script: never tap Delete
   on his account (week 12's saved calls would be orphaned); no second account on his own
   team (shared saved weeks; delete before Sun 11 am CT if he makes one); untick any third
   league in the ESPN list. The simulator is booted with the app on his live week. Fix the
   script and the app with what he finds; nothing else changes on `main` before the demo.
   His first finding (Dec 4): the Roster tab only said "Not built yet", so it's hidden until
   built (`9b43ee1`; `DESIGN.md`); rebuilt and installed on the simulator, the tab bar is This
   Week, League, Receipts. Slide 6's "What our checks do not establish" is now his pick:
   specific injuries (the rule knows only the Questionable tag), with "Next test or change"
   and an evidence line to match, in `template-text.md`; he pastes it into Google Slides.
   `DESIGN.md` pins injury type and first game back as inputs to test. The .pptx isn't
   rebuilt (the PDF comes from his Google Slides deck).
   Decision 1 is now "same-position calls only" with option E, the live This Week screen
   (Luis, Dec 4; `NOTES.md` Deck): slide 3 built alone as `~/Downloads/film-room-slide3-decision1.pptx`
   (`template_deck.py f060ff4`, checked in Keynote) for him to import; its count comes from
   `docs/slides/figures/same_position.py`. Its evidence links work once he pushes.
   Decision 2 is now "PPR scoring only" with option A, Wilson vs Meyers across formats (Luis,
   Dec 4; `DESIGN.md`, `NOTES.md` Deck): slide 4 built alone as
   `~/Downloads/film-room-slide4-decision2.pptx` (`template_deck.py 8209d87`, checked in Keynote)
   for him to import; every number comes from `docs/slides/figures/scoring_formats.py` (its
   `.txt`). The demo script's run table names both new decisions. Slide 6's case (RB in FLEX vs a
   bench WR) still repeats Decision 1: his call.
5. ~~Before the demo: push~~ done (Luis pushed, origin = `abb5397`). How the demo went, and
   any extra result the staff asked for, isn't recorded yet.
6. After the demo (Luis, Dec 2): widgets, then the Live Activity, only if he still wants them
   before Dec 6.

### Waiting on Luis

- **Open (Dec 10):**
  - A standing OK for deploys, if he wants one. He asked why each deploy needs his word:
    it's his standing rule here, and the global one for actions others see. He was confused
    by "deploy" (Dec 10) and got a plain explanation: the server's quarter-hour job runs every
    game; only the FantasyPros read is Sunday-only, and Monday night uses Sunday's read. He
    said "yes deploy" for the mid-week copy (done), but gave no standing OK.
  - `candidate-fp-open-fri` passed its dev bar: whether and where to judge it. Little power
    anywhere now; 2027 would be the clean test.
  - The props month ($59) and testing the next inputs as one bundle (asked Dec 10, not
    answered).
  - where a future input gets judged, if one passes on the tuning seasons; nothing needs it
    now. His idea: 2025 + 2026 weeks 1–13, or data he sources. The pre-2018 files he found
    (Dec 10) can't serve: only 2014 is weekly, in whole numbers, from a different ESPN.
    What would help: ESPN's weekly 2015–2017 projections with decimals, 300+ players a
    week, saved before kickoff.
  - the market graphs, pinned.
  - **Pushed** Dec 10, ~20:05 UTC (his "push but dont merge"): `cross-position` on GitHub is
    at `f4b99c8`; `main` is untouched at `21ef854`. Later commits are local until his next
    "push": the push note `69320d0`, the injury work (`a41e998`, `8691f30`, `2add256`),
    the practice test (`1efc209`, `257f73f`) and their handoff notes. The merge waits for
    grades.
  - Whether to capture ESPN's whole pool on a schedule (a server change and a deploy), and
    whether to look at the trails as a graph (Dec 10 offer).
- **Dec 10, answered:** his pre-2018 ESPN sources (three GitHub repos), all checked: only
  2014 is weekly, and it can't be the fair test (`docs/research.md`).
- **Dec 10, answered:** the bad week, his example Diggs (traced); "yes retest for WR only on
  top of the current rule" (done: it fails).
- **Dec 10, answered:** the back button and the league pill look fine; leave them as built.
- **Dec 10, answered:** his picks from the design canvas (back button 2 + 5 + 6; league
  pill B + C with D's dot, menu A; market graphs pinned).
- **Dec 10, answered:** "deploy" and "push" for the Q tag fix (done, `3b229cb`).
- **Dec 9, answered:** the PDF was resubmitted; the demo turned up nothing; the repo stays public
  as it is (no scrub, no rewrite); cross-position calls built, deployed and the branch pushed.
  The items below about going public, the Dec 5 questions, repo access and the resubmission
  are settled.
- **Making the repo public** (Luis, Dec 5: "i plan on making the repo public for the prof and
  ta"). Checked Dec 5 before he does, printing counts only:
  - no plaintext key or league ID anywhere in the history (`ODDS_API_KEY`,
    `ESPN_LEAGUE_ID_PUBLIC`, `SUPABASE_SECRET_KEY`: 0 hits). `SUPABASE_URL` appears, as
    designed. The second league's ID isn't scanned (no local copy).
  - **Leaguemates' real names are in the current tree**: all nine, with their team names, in
    `design/gen/look/project/Playbook-Live.dc.html` and `design/gen/r8/Playbook-Live-2025.dc.html`.
    Two team names also appear in `design/gen/sysgen/r7.js`, `r14.js` and this file. The other
    hits are NFL players who share a name with a leaguemate.
  - **The history keeps those names** whatever the tree does: the old fixture before `1eb49a6`
    and those mockups. Only a history rewrite removes them, and that changes every SHA the
    slides and the submitted PDF cite.
  - Also public: his UT EID and school email (`NOTES.md`). The slide screenshots show
    leaguemates' team logos.
  - Recommended: stay private and add the two as collaborators (his to do, or `gh api` with
    their usernames and his go). If public anyway: scrub the two mockups first.
- **Asked Dec 5, 05:40 UTC, in one round** (answered: the PDF is final; the secrets and the
  gitlink fixed in `bd73a38`). Still open:
  - did the demo turn up anything that needs fixing on `main`?
  - what time on Dec 6 does Canvas close?
- **Repo access** for the professor and the TA: he adds them. **Still not done** (Dec 5,
  05:25 UTC: GitHub shows no collaborator besides him and no pending invitation), though the
  URL is submitted. The history stays as is (Dec 1, his call): commits before `1eb49a6` keep
  the old fixture's 10 real names.
- **Resubmit the PDF** on Canvas: `docs/slides/film-room-slides.pdf` (= his
  `~/Downloads/FILM ROOM (1).pdf`), pushed Dec 5.
- **Publish Google's consent screen** (openid, email, profile), so attendees can sign up.
  Not done as of Dec 2.
- **Secrets** (open since Nov 28; Dec 5: `secrets/` stays off the repository, so nothing is
  committed): create `secrets/google-oauth.env` on the Mac. Steps, from the repo root:
  1. Encrypt the downloaded client file into `secrets/google-oauth.env` (it's in
     `~/Downloads`, named `client_secret_407552720367-….json`):
     `python3 -c 'import json,sys; w=json.load(open(sys.argv[1]))["web"];
     print("SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID="+w["client_id"]);
     print("SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET="+w["client_secret"])' <file> |
     sops encrypt --filename-override secrets/google-oauth.env --input-type dotenv
     --output-type dotenv /dev/stdin > secrets/google-oauth.env`
  2. Check both files are encrypted:
     `grep -c 'ENC\[' secrets/google-oauth.env secrets/supabase.env`.
  3. Move the download to the Trash.
- **Picks still open:**
  - "No people in committed data" (`DESIGN.md` Data rules): put to him Dec 1, not
    confirmed, still Proposed;
  - hiding the Roster tab: Dec 1, not now;
  - after the demo: the supabase-swift initializers in `WeekSource.swift` (then re-check
    his sign-in);
  - r19 win chance A–F; the Receipts Proposed choices; the app icon's form, light mode's
    marker color, the Slate Crest's details.
- **Unanswered:** the Apple Developer Program (renewed last), and Sleeper and Yahoo
  (deprioritized).

### Verification

- **Dec 1:**
  - the fresh-clone rehearsal (above);
  - `cd engine && uv run ruff check src tests && uv run pytest -q`: 232 passed locally (the
    week 11 local-data test runs too);
  - the regression test fails with `.sort(WEEK)` removed and passes with it;
  - `PATH="/Applications/Docker.app/Contents/Resources/bin:$PATH" supabase test db --remote --yes`:
    43 checks pass (Docker must be running).
- **Nov 30:**
  - the UI tests (opt-in by environment: `FR_UITEST_PILL`, `FR_UITEST_SETTINGS`,
    `FR_UITEST_DELETE` with `FR_DELETE_TOKEN` on a throwaway `@film-room.invalid` user);
  - live after the deploy (`/healthz` 200; the new routes 401 without a session);
  - no course homework material anywhere in the history.

### Gotchas

- **`swift test` needs Xcode's toolchain** (Dec 10): FilmRoomKit now uses SwiftUI's macros
  (`@Entry`, `@State` in `PageParts.swift`), which the Command Line Tools can't expand. Run
  it as `ops/check` does: `DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer swift
  test`. UI tests: pass `-parallel-testing-enabled NO`, or they run on a clone of the
  simulator.
- **The Q check reads the local store.** Run `ops/railway/pull` first. Before `b90daf8` the pull
  merged nothing new after its first run; an empty-looking week means the pull didn't land.

- **The FantasyPros input's ID map moves** (found Dec 9). `with_fp_inputs` reads the newest
  stored DynastyProcess `db_playerids`. Only the Nov 17 copy (`b84b8310`) reproduces
  `endpoint-2025.json`'s RB `fp_gap` weight; the Nov 23 and Dec 3 copies give +0.3777 against
  +0.3789. A new pre-registration pins its map (`cross_preregistration(inputs=...)`), and
  `confirm` reads that one.
- **Switching the simulator's league without tapping** (Dec 9): the app keeps its pick in
  `FRLeagueID`. `simctl spawn … defaults write utcs.FilmRoom …` doesn't reach the app. With the
  app terminated, write to its container's file instead: `defaults write
  "<data container>/Library/Preferences/utcs.FilmRoom" FRLeagueID -string <id>`, run via
  `simctl spawn`. Take the id from the other file in `Library/Application Support/FilmRoom/weeks/`,
  through a shell variable: it may be the ESPN league ID, so never print it.
- **Two `confirm` rows** in `docs/experiment-log.csv` since Dec 9. `confirm.py` (ops/check
  step 3) selects Decision 1's by its hypothesis. `same_position.py` keeps only same-position
  pairs, since `calls.close_pairs` now returns cross-position ones too. Both still reproduce
  their committed output.
- **`xcrun simctl` needs `DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer`**:
  `xcode-select` points at the Command Line Tools. `xcodebuild test` runs UI tests on a clone
  of the simulator unless `-parallel-testing-enabled NO`, and leaves the simulator shut down.
  The welcome's sample button's label is "LOOK AT A SAMPLE WEEK FIRST" (`monoLabel` capitals).
- **Xcode 27.1 has no Simulator.app.** Simulator screens live in **DeviceHub**
  (`/Applications/Xcode.app/Contents/Applications/DeviceHub.app`, bundle
  `com.apple.dt.Devices`); pick the booted iPhone in its sidebar. `xcrun simctl io <udid>
  screenshot` works without it. `ops/demo` opens DeviceHub.
- **Slides** (`docs/slides/`; `README.md` "Rebuilding the slides"):
  - Every slide cites only tracked files. Check with
    `git ls-files --error-unmatch PATH`.
  - The build is two commits: commit the sources, rebuild with `COMMIT=<that sha>`, then
    commit `deck.html` and the PDF. Look at every `--shots` PNG at full size before
    committing.
  - `figures/seed_bug.py` gives new "before" numbers on every run (that is the bug). Don't
    rerun it casually; `--svg-only` redraws from the committed JSON.
  - Charts: palette validated with the dataviz skill (`#e76624`, `#338ced` on `#131315`);
    text uses text colors, never series colors.
- **The replay** (`engine/replay/week11-sat`; `writer/replay.py`):
  - Re-capture with `cd engine && with-secrets ../secrets/espn.env -- uv run python
    ../ops/replay/capture.py`. It needs `data/raw` and `design/gen/week11/raw_league.json`
    (both local only).
  - The capture refuses to keep a replay that builds a different week (names aside) or
    still holds the league ID, a member ID or a name. It caught three leaks on Nov 30:
    players' first and last names, rosters inside the schedule, and a team name with a
    member's first name.
  - Diagnose the scan by key path and length; never print the strings.
- **Privacy:** committed data has made-up managers and teams. History before `1eb49a6` still
  holds the old fixture's names; Luis decided Dec 1 to leave it (no rewrite).
- **Reading grades:** query `week_payloads` (the newest week's `payload->receipts`) under
  `with-secrets ../secrets/supabase.env`, printing counts and NFL players only; the tick
  log shows writes, not grades.
- **`ops/check` and `ops/demo`:**
  - Capture each step's own exit status: `swift test | grep` hid failures until fixed.
  - `-FRPayloadFile` (debug builds) shows a payload with a "File … · week N" notice.
  - `FILE=<payload> ops/sim/shoot <dd> <out> "case:0 map:0 receipts:0"` screenshots it.
- **Deploys:** each needs Luis's explicit "deploy". Before deploying, check that no lock is
  due at the next two quarter-hour marks
  (`cd engine && uv run filmroom tick --now <mark> --dry-run`; silence means none).
- **Railway:**
  - The start command is a service setting (`sh /app/railway-start`).
  - `--lines 1500` returned nothing; 1200 works.
- **Shell commands for Luis:**
  - Paste them as one line; he runs them with `!`.
  - He can say "relaunch" and the agent launches the simulator itself.
  - `xcodebuild test` can shut the simulator down; `xcrun simctl boot E0277DD5-…` brings
    it back.
- **ESPN sign-in:**
  - ESPN sets `SWID` for every visitor, so the sheet waits for `espn_s2`.
  - Logs carry counts only.
- **Hosted Supabase settings** (Dec 1): CLI 3.2's `config push` writes only the properties
  the file declares. Preview with `supabase config diff`. For a one-setting change, push from
  a scratch `--workdir` whose `supabase/config.toml` declares only that change, with
  `--remote="$(cat supabase/.temp/project-ref)"`. Never push the repo's full config: its
  Google secret comes from an env var that isn't set.
- **Email provider off** doesn't affect `ops/sim/signin`. The server's admin magic link
  still makes the demo account's session (checked Dec 1).
- **`secrets/` can't be read directly** (permissions deny it). Run consumers through
  `with-secrets`, and never print what they hold.

## Earlier to-do lists (Nov 23–29; history and details)

### To do (Nov 23, updated through Nov 29)

The current list, in three parts: what waits on Luis, the backend and the
UI. Each item's history and details are further down ("Next, in order" for
the tracks, "Open questions for Luis").

### Waiting on Luis

Ask again whatever is still open; he sometimes misses one.

1. ~~Apple Developer Program~~ Answered Nov 21: his membership expired;
   he renews it when notifications are the last thing left. Until then:
   no APNs key, Sign in with Apple, device App Group or TestFlight, so
   those go last. Google sign-in and everything in the simulator don't
   need it.
2. ~~His picks on round 18~~ Answered Nov 23: 1A, 2A, 3A, 4A, 5B, as
   drawn (`DESIGN.md`). Round 17 wasn't picked. Still open: **r14**
   (flows, 13 rows).
3. **The Slate Crest's details:** the app icon's form (the crest without the
   name, or The Measure as a sibling icon), what sits on top (the clapper
   alone, stars, ▲ or sprockets), the ground. Ask before drawing.
4. **Light mode's marker color** (`#C62828` is almost the signal red
   `#C8102E`).
5. ~~When to freeze `candidate-fp-open`~~ Answered Nov 23: now.
   Also Nov 23: the demo must show This Week with the Player case (and
   round 18's five pages) and the League map; Receipts, widgets and the
   Live Activity only if time is left (Nov 24: Receipts are back in, below). The market pages run on free data
   (more line snapshots a day inside the 500 credits; props from a
   labeled sample week).
6. **The shared league model and a Sleeper adapter:** start the engine side
   now? (Asked Nov 17.)
7. **Yahoo API access:** he applies; I offered to draft the form text.
8. ~~How the app hands a league to the server~~ Answered Nov 28: a small
   web endpoint in the Python server on Railway (`DESIGN.md` Platform), not
   a Supabase Edge Function. Also Nov 28: onboarding is in the demo, ESPN
   alone is fine.
9. On hold by his choice: the Odds API props month ($59). Nov 23: still
   on hold; the demo's props page uses a labeled sample week.
10. The demo is about two weeks away (Luis, Nov 21: around Dec 5; exact
    date not recorded). Still unknown: the course repo's name and org.
11. ~~How the app signs in for the demo~~ Answered Nov 24: a demo-only
    account, signed in from the Mac (`ops/sim/signin`; no password). Was: rows are readable
    only by their owner, so the app needs a signed-in user to read its
    week. Sign in with Apple needs the Developer Program (renewed last), so
    the candidates are:
    - Google sign-in now (an OAuth client in Google Cloud plus the Supabase
      provider);
    - a demo-only account made by hand (a Supabase user, his league bound to
      it with a `league_members` row).

    Ask when the app starts reading Supabase (UI app step 6). The writer
    itself doesn't need the answer: it writes with the service role.

### Backend

Server and data (Supabase project `film-room`, Railway project
`film-room`; `ops/README.md` "Railway"):

1. ~~Monday Nov 23: pull, compare, remove the Mac's agents~~ Done Nov 23.
   Railway took Sunday's four lock snapshots (16:45, 20:00, 20:15 and
   00:15 UTC) and the 10:00 ET lines on the quarter hour; two Odds API
   502s were retried. The Mac (asleep) missed the early and late locks
   and Sunday's lines. Where both ran, they matched: Monday's lines
   identical, SNF's lock identical (lines and 838 ESPN projections), the
   rest only market moves in the minutes between. The Mac's agents are
   removed; Railway is the only snapshotter. `ops/railway/pull` had a bug
   (the volume listing prints names in columns, so every store read as
   missing); fixed. Pull after each game week.
   Also Nov 23 (Luis: market pages on free data): the worker takes line
   snapshots at 10:00, 14:00, 18:00 and 22:00 ET instead of once a day
   (about 310 credits a month with the locks; 458 left Nov 23), deployed.
2. Railway's usage page after a day of the worker (expected: well under
   $1 a month of the $5 plan).
3. ~~The `WeekPayload` contract and fixtures~~ Done Nov 23 (`contract/`,
   `filmroom.payload`, `FilmRoomKit` `WeekPayload.swift`; `DESIGN.md`
   Platform). Rebuild the fixture with
   `cd engine && uv run python -I ../contract/build_week11_fixture.py`
   (reads local design data; byte-identical on rerun). Checks:
   `uv run pytest tests/test_contract.py` and `swift test` in
   `FilmRoomKit/`.
4. **The payload writer: built and running on Railway (Nov 23).** Commits
   1c7d294, 29af168; deployed Nov 23 ~20:34 UTC with `ops/railway/deploy`.
   - Supabase (Luis OK'd the hosted changes): test user
     716fc682… (no password; its email was a made-up address until Nov 28, now
     Luis's Gmail, so his Google sign-in lands on it),
     league row 92211cd1… (his public league, 2026), membership team 1 (LT).
     First row: week 12, written from the Mac 20:33 UTC and read back.
   - Secrets: `secrets/supabase.env` (`SUPABASE_URL`, `SUPABASE_SECRET_KEY`,
     the `railway_writer` secret key; Supabase doesn't allow dashes in key
     names). Railway has both as service variables. A bare `sops` on the Mac
     can't edit secrets files: it needs
     `SOPS_AGE_KEY_FILE=~/.config/sops/age/keys.txt` (`with-secrets` sets it).
   - The worker runs `filmroom writer run --if-due` after every tick: hourly,
     and at each lock. It writes the week in play (week 11 until MNF ends).
   - Week 12's first lock is **Wed Nov 25, 6:00 PM CT** (GB at LA); Luis's
     first call locks Thu 11:00 AM CT.
   - FantasyPros' Sunday read: built Nov 28 (a2cbdb3; the tick reads the pages at
     each Sunday lock, the writer computes `fp_gap`). Deployed Nov 29 00:35 UTC
     (Luis's OK); a read from inside the container saved all four week 12 pages
     (479 rows) to a scratch folder. First real read: Sun Nov 29, 16:45 UTC.
     Next: red-zone use for QB pairs, then the pages (matchup, Q history, injury, pace,
     League map). Decided Nov 23 (Luis): every close pair is a clip.
   Brief below, "The next session: the server writer".
5. **Sign-in:** turn on Supabase Auth's Apple and Google providers. Apple's
   needs the Developer Program; Google's needs an OAuth client from Google
   Cloud. No email-and-password accounts. Google: on since Nov 28 (Luis made
   the Google Cloud project and web client; `supabase/config.toml` records
   the client ID), and the app has Continue with Google on its welcome screen
   (round 20 B). Sign-ups are still off, so a Google account gets in only if
   it is tied to an existing user. Nov 28 (Luis's OK): the demo account's
   email is now his Gmail, and his first Google sign-in (Nov 29 01:26 UTC, in
   the simulator) attached to it with sign-ups off: the account has email and
   google identities, and the project still has one user. `ops/sim/signin`
   finds the account by id (`writer session --user`). Simulator snag: Google
   offers a passkey by QR code, which needs Bluetooth the simulator lacks;
   "Try another way" → password or phone prompt works. Until then (Nov 24): new sign-ups are
   off on the hosted project (`enable_signup = false`, pushed alone with a
   config file that declares only that; `supabase/config.toml` agrees), and
   the demo account's sessions come from `filmroom writer session`. Turn
   sign-ups back on with the providers.
6. **Adding a league** (Railway web endpoint, decided Nov 28): validate the
   league, then fill `leagues` and `league_members`, and store a private
   league's login with `set_league_login()` (Vault). Built Nov 28 for public
   ESPN leagues (`filmroom.web`; Luis: inside the tick's service, public
   first): preview, save plus the first week written at once, account
   deletion. Checked from the Mac against the hosted project and ESPN (no
   saves): sessions checked, his league previews (10 teams, the linked team),
   a private league answers `private`, made-up IDs `not_found`. Deployed Nov 29
   01:44 UTC (Luis's OK; start command, `PORT`, domain in `ops/README.md`).
   Live checks through the public URL: his league saved as his account (week 12
   written, 7 calls); a throwaway user saved his league as team 2, then deleted
   its account: the user, its membership, week row and a league only it was in
   went, his rows stayed, its session was refused after. (Its team 2 payload
   copies stay in the volume's append-only store; nothing reads them.)
   Deployed Nov 29 01:48 UTC (Luis's OK): the writer run no longer stops at
   one league ESPN won't read or one member whose build fails (32fb7f0).
   The app's first run calls it (UI app item 5, built Nov 29). Next: the app's onboarding screens (round 20 B) calling
   it, then private leagues (the ESPN sign-in sheet, Vault, the writer
   reading with cookies).
7. **Live polling on game days:** one poll per league every 30–60 s while
   its starters play, with backoff, inside the Railway worker. Not yet
   tested from Railway: hours of polling from one address, and a private
   league read with cookies.
8. **The APNs sender** (Python, HTTP/2, `.p8` token auth): alerts, Live
   Activity start and update, widget pushes; tokens Apple reports dead are
   deleted. Needs the Developer Program (Waiting on Luis, item 1).
9. **Account deletion:** delete the user's rows, logins and tokens; revoke
   Sign in with Apple tokens (check whether Supabase Auth does it). Also
   not built: deleting leagues left with no members.
10. **Opening lines for the live app** from the Odds API snapshots (refit
    the open-to-close map for them); AusSportsBetting stays backtest-only.
11. The shared league model and adapters for ESPN, Sleeper and Yahoo, if
    Luis says go (Waiting on Luis, item 6).
12. Later: the privacy policy and privacy labels, near the App Store
    submission. In the offseason, Supabase's free plan pauses after about a
    week of low activity.

Engine (the calls; `NOTES.md` "Plan", engine steps 4–8):

1. **Tuesday Nov 24:** the Sleeper rewrite check. Compare the week 11 lock
   snapshots with Sleeper's archive, then decide whether the three-app
   average becomes the baseline.
2. ~~Freeze and confirm~~ Done Nov 23: frozen (edf2957), confirm
   **PASS**, +0.74 points per disagreement (week bootstrap +0.37 to +1.12; cluster t +0.35 to +1.14), right on 53.5% of 9,619 disagreements (51.6–55.3%); 27 weeks (2025 and 2026 weeks 1–9), design effect 3.6. The hold-out is over: this season's data may be read
   (2025–26 pbp pulled). Live calls from week 12 use the frozen weights.
3. Tune the agreement rule and conviction on 2018–2024 and write the
   thresholds into `DESIGN.md` (marked *calibrate* there).
4. Refresh AusSportsBetting's xlsx weekly (`ausbet import`) for the
   Receipts weeks.
5. ESPN league client leftovers: scoring from `scoringSettings` with check 1;
   archiving drafts and transactions.
6. Loaders not built: Kalshi and depth charts; the check on ESPN
   projections for unrostered players.
7. First frozen live calls, week 12 (Nov 26–Dec 1): the writer makes
   them (brief below). Grading them for Receipts: in the demo again (Luis,
   Nov 24), as its independent check.
   - **Built Nov 24, deployed Nov 25** (`writer/receipts.py`, `run.receipt_inputs`;
     rules in `DESIGN.md` Evaluation, Proposed). Every writer run rebuilds the
     week row's optional `receipts`: weeks 1–11 with ESPN's projection as the
     stand-in caller, Film Room's frozen calls from week 12 (pending until the
     Tuesday 4p CT box-score read, then graded). The writer reads each week's
     box score once after that time. Checked on copies of the Mac's stores
     with the real league (Nov 25 03:41 UTC): ESPN right on 14 of 29 through
     week 11; week 11's read came in on that run.
   - Live since Nov 25: Luis OK'd it; `ops/railway/deploy` at 23:46 UTC, just after the
     23:45 lock run (GB@LA). The 00:00 UTC run wrote week 12 with receipts, and
     `LIVE=1 ops/sim/shoot` shows them from Supabase (14 of 29, you followed 27). No
     Supabase change. Week 12's calls appear as pending once each passes its lock
     (Luis's first: Thu 11:00 AM CT).
   - First real grades: Tue Dec 1, the first hourly run after 4p CT.
8. Trade suitors.
9. The props month and the market signal, when Luis lifts the hold.

### UI

Design (the canvas, Version 73; "Next, in order", design track):

0. r20, onboarding (Nov 25; Luis: "finalize the overall look"): page r20,
   the first run (seven screens) in three looks as rows A–C, on the
   recommended path through r14 (1A with 1C's link, 2A, 3A, 4A, 7A, 8A,
   10A); page r20b, several leagues on one account (This Week A–C,
   Account, three trouble states). **Picked Nov 28: B (Title cards), as
   drawn**, marked on the canvas (`build20.js` `pickedRow`); it settles r14's
   rows 1–4, 7, 8 and 10. Still open: r20b row 1 (and rows 2–3 as drawn). `design/gen/sysgen/r20.js`, `build20.js`
   (round 14's account and platform pieces are exported from `r14.js`);
   previews in `sysgen/out20`. No data script: real data comes from the
   round 7 files already on disk.
0. r19, the win chance (Nov 24; Luis asked to play with its look): six
   versions A–F, two rows (in place; through week 10). Waiting on his
   pick. `design/gen/sysgen/r19.js`, `build19.js`, data from
   `design/gen/r19/r19_data.py` (week 10's live log; the chance is a
   stand-in); previews in `sysgen/out19`.
1. r18 picks recorded Nov 23 (1A 2A 3A 4A 5B; marked on the canvas).
   Record r14's when he sends them (`DESIGN.md`, `NOTES.md` and here, the
   same turn; mark the pick on the canvas).
   r17: `design/gen/sysgen/r17.js`, `build17.js`, data from
   `design/gen/r17/r17_data.py` (2024 numbers as stand-ins; the week 11
   lines and injury report real); previews in `sysgen/out17`. r18:
   `r18.js`, `build18.js`, `design/gen/r18/r18_data.py`; previews in
   `sysgen/out18`.
2. Develop the Slate Crest once he answers: real lettering instead of Big
   Shoulders Display, the 1024 px icon file for Icon Composer, and the icon
   in the boards that show the "FR" placeholder (r14, r15).
3. Draw what's still missing (the orange note on r15):
   - Matchup, Roster, League and Receipts in each state;
   - light mode beyond This Week (after the marker color);
   - Dynamic Type and VoiceOver passes;
   - the Player case and Matchup with round 12's picks;
   - the Monday and Thursday handovers;
   - playoffs, bye week and offseason;
   - iPad and Mac;
   - the K and D/ST streaming call;
   - trade suitors beyond the suitor clip.
4. The states: No call, bye, questionable, live, final, empty, stale.
5. Revisit r12 rows 2 and 3 (how a signal reads, how strength shows); r13's
   settings and notifications were picked "for now".
6. Fix the round 7 nits (three wrong numbers; "Known nits" below).

App (SwiftUI in `FilmRoom/` and `FilmRoomKit/`; `NOTES.md` "Plan", app
steps 3–7). Demo scope (Luis, Nov 23): This Week with the Player case and
round 18's five pages, and the League map; the rest only if time is left.
Nov 24 (Luis): Receipts are back in.
Started Nov 23: the design system and This Week (below).

1. The SwiftUI look lab, only when Luis asks.
2. ~~`WeekPayload` fixtures and Swift decode tests~~ Done Nov 23
   (7 Swift tests; the app builds on the 14 Pro Max simulator).
3. The design system: started Nov 23 in `FilmRoomKit/.../Design/`.
   - `Theme.swift`: the canvas's colors (`c_film.js`, `core.js`) and the
     four bundled fonts (Barlow Condensed, JetBrains Mono, Permanent
     Marker, Caveat; their licenses sit beside them).
   - `Strokes.swift`: seeded chalk rings and lines, the marker loop.
   - `Components.swift`: film base, chips, pips, the trend line, the state
     rail, headshots, team marks.
   - `ThisWeekParts.swift`: the scoreboard bar, the margin under the
     marker, the season strip, a clip, the lineup board.

   Still to build: the gallery screen, light mode, large text.
   - Team logos that are SVGs (most ESPN ones) show the monogram, because
     iOS can't decode SVG from the network. The server should convert them
     to PNG.
   - The "call" state (a verdict before the lock) wasn't drawn in round 15;
     its rail is solid gray with ▶ for now.
4. Screens: This Week built Nov 23 (`FilmRoom/FilmRoom/ThisWeekView.swift`)
   on the bundled week 11 sample (`WeekPayload.week11Sample`, kept identical
   to the contract fixture by a test). Calls | Matchup: Matchup isn't built.
   Tabs other than This Week are placeholders.
   - **Built Nov 23 (Luis: "build the player case page and the five round 18
     pages"):** the Player case as a full page (`PlayerCaseView.swift`:
     round 9's chalk scoreboard, conviction, the tale of the tape grouped as
     round 17 drew it, each row opening its page; the signals as lines; How
     they score; lock and grading), and round 18's picks: Matchup 1A
     (`MatchupPage.swift`), game line 2A and props 3A (`MarketPages.swift`),
     injury 4A and the game 5B (`HealthAndGamePages.swift`). Routing:
     `Navigation.swift` (`Route`; full pages with a ‹ back pill; a health
     clip opens its injury page directly, as round 18 drew it).
   - Charts in `FilmRoomKit/.../Design/Charts.swift` (the week's step chart,
     the chalk field, the routes quadrant, How they score); page parts in
     `PageParts.swift`; team names and Central-time labels in
     `Football.swift`.
   - Each page ends with "About this data" from the payload's provenance
     (real, stand-in, sample), so the app keeps Luis's labeling rule.
   - Screenshot loop: build with `-derivedDataPath`, then
     `ops/sim/shoot` (or by hand: `simctl install`, `launch` with
     `-FRRoute case|matchup|line|props|injury|game` and `-FRPageY <pt>`;
     `-FRScroll board` on This Week), then `simctl io ... screenshot`.
   - **Built Nov 23: the League map** (`LeagueMapView.swift`, `MapGeometry.swift`;
     `DESIGN.md` Product). Screenshots: `ops/sim/shoot DD OUT "map:0 map-5:0
     map-1-5:0 map-me:0 map-w3:0"` (`-FRRoute map`, `map-<team>`,
     `map-<a>-<b>`, `map-me`, `map-w<week>`). Pan, pinch and taps can't be
     driven from simctl, so they're unchecked until Luis tries them.
   - Found Nov 23: the week 11 fixture had every trade backwards (geo's
     `[week, a, b, to_a, to_b]` copied into `sent`); fixed in the builder,
     fixture and bundled sample regenerated (only `sent` order changed).
   - Done Nov 23: team logos as PNGs in the public `logos` bucket (Luis's
     option 1; the writer converts, the week 11 sample points there too).
   - Done Nov 24: the writer's live `league_map` (`writer/league_map.py`):
     trades rebuilt from the draft, weekly box scores and the live roster minus
     adds (matches round 4's 37 for weeks 1-9 exactly; 44 through week 11 vs
     ESPN's counter 50, stated in provenance); regular-season head to head
     2025-26 (playoff-period games left out: the read doesn't tell the winners'
     bracket from consolation); round 9's thin positions (QB/RB/WR/TE only);
     round 4's spots from `writer/spots.json` (by Supabase league id). Live on
     Railway since Nov 24 13:26 UTC; the live payload decodes in Swift.
   - Done Nov 24: the app reads its week from Supabase (`FilmRoomKit`'s
     `FilmRoomLive` library on supabase-swift 2.55.8, Auth and PostgREST only;
     `FilmRoom/FilmRoom/WeekModel.swift`). Sign the simulator in with
     `ops/sim/signin`; `ops/sim/shoot` stays on the sample (`-FRSample`) unless
     `LIVE=1`. Checked in the simulator: signed out (sample plus notice), signed
     in (week 12, no notice), and a reinstall keeps the session. Not checked:
     the offline notice.
   - Done Nov 24: Receipts back in the demo (Luis). This Week's Matchup
     view (round 7, live data, `ops/sim/shoot ... h2h:0`). The Matchup page
     on live data: `writer/matchup.py` (nflverse 2026 through last week,
     2025 participation, this week's injury report), cached tables in the
     nflverse store; Railway fetches the files itself. WRs and TEs only.
   - **Built Nov 24: the Receipts tab** (`ReceiptsView.swift`, FilmRoomKit's
     `ReceiptsModel.swift` and `Design/ReceiptsParts.swift`; `DESIGN.md`
     Proposed Nov 24). Round 9's board on the row's `receipts`: ESPN's
     stand-in leads until a Film Room call is graded, pending calls above the
     list, the chalk panel last. Screenshots: `ops/sim/shoot DD OUT
     "receipts:0 receipts:800"`; `FILE=payload.json` (debug builds,
     `-FRPayloadFile`) shows a payload the server hasn't written, with a
     "File …" notice. Checked Nov 24 on the sample (weeks 1–9, 11 of 21),
     on the Nov 23 week 12 row with the new writer's receipts (weeks 1–11, 14
     of 29), with week 12's calls pending, with made-up week 12 grades (layout
     only), and `LIVE=1` (the deployed writer's row: "not written yet"). Not
     checked: VoiceOver, large text, light mode.
   - Still empty on live weeks: the injury page's practice report and Q
     history, the game page's pace and news, props (labeled sample, not
     wired). FantasyPros' Sunday read: built Nov 28 (see Backend).
5. Onboarding, round 20 B (picked Nov 28). Built Nov 28: the welcome screen
   (`WelcomeView`, shown when no one is signed in; `-FRWelcome` forces it) with
   Continue with Google and the sample-week link. Built Nov 29: the first run
   after sign-in for an account with no league (`OnboardingView`;
   `-FROnboarding` forces it): where you play, your ESPN league, your team,
   your leagues, alerts, through `LeagueServer` (FilmRoomLive) to the Railway
   endpoint. Nov 29 (Luis): the ESPN steps are signing in to ESPN, only:
   "Sign in to ESPN" → ESPN's page in a sheet (`ESPNSignInSheet`) → "Your ESPN
   leagues" → add; no link, no team pick. `OnboardingFlowUITests` walks it up
   to ESPN's sign-in form (`FR_UITEST_ONBOARDING=1`); the real sign-in is a
   person's. Server: `/v1/espn/*` and `espn_logins` (Vault), deployed Nov 29
   02:31 UTC; Luis signed in to ESPN in the simulator at 02:32, the fan profile
   listed his two leagues, and he added the second (first week written). His
   account now has two leagues: r20b row 1 decided A (Nov 29) and built, the
   league pill switches (`LeaguePill`). Proposed copy changes in
   `DESIGN.md` (Leagues and access). Not yet: Settings with account deletion,
   the ESPN signed-out state (r20b rows 2–3). Proposed with it, not yet
   decided by Luis: Google only until Apple is set up; the copy says "your
   ESPN league" (r20 says ESPN, Sleeper and Yahoo). Was (r14): sign in with Apple or Google, add a league
   (ESPN public or private, Sleeper, Yahoo), pick your team, the
   notification ask; then settings and in-app account deletion.
6. Supabase in the app: the Swift client reads its `week_payloads` rows (done
   Nov 24, as the demo account);
   push tokens go through `register_push_token()`; an App Group copy for
   the widgets.
7. Widgets (small, medium B, large, Lock Screen, extra-large), then the Live
   Activity and Dynamic Island, replaying the week 10 log in the simulator.
8. On the phone: the App Group, the APNs key, pushes from the server, then
   TestFlight.

### Against the calendar

The demo is about Dec 5 (Luis, Nov 21). Its must-haves (Luis, Nov 23):
- This Week, the Player case and round 18's five pages, on real week data
  from Supabase;
- the League map;
- Receipts (Luis, Nov 24): graded live calls, the independent check.
  Built Nov 24 (grading in the writer, the tab in the app); live once the
  writer is deployed; first real grades Tue Dec 1.

Status on Nov 23:
- **Built:** the pages, on the week 11 sample.
- **Built and frozen:** the rule (confirm PASS).
- **Missing:**
  1. the writer (next);
  2. the app reading Supabase (sign-in question above);
  3. the League map.

The course also wants a working path, a test, a fixture or replay, and an
independent check (`NOTES.md` "Course rules"). The bundled sample and
`ops/sim/shoot` cover the fixture and replay. Week 12's first lock is Thu
Nov 26, 11:00 CT (Bears at Lions, noon CT).

## Done Nov 23–25: the server writer (the brief, kept for reference)

**Goal:** Luis's league gets a real week 12 payload in Supabase before Thu
Nov 26's first lock (11:00 CT), and keeps getting fresh ones through the
week. It's the same shape as `contract/fixtures/week11-sat.json`, from live
data, written by the Railway worker.

**What it has to produce:** every field in `contract/week_payload.schema.json`.
`contract/build_week11_fixture.py` shows how each one maps from data. That
builder reads round 16–18 design files, though; the writer reads the stores
and live APIs, and moves the design scripts' math into engine modules:
- `design/gen/r16/r16_data.py` and `r17/r17_data.py`: defense vs WR with
  shrinkage, coverage, the field grid, pass rush, who's out;
- `r18/r18_data.py`: routes, Q history, pace, the forecast, league players
  in a game;
- `design/gen/geo/geo.py`: League map spots and trades.

**Where each part comes from:**
- **League:** `filmroom.espn.client.EspnLeague` with
  `secrets/espn.env` (`ESPN_LEAGUE_ID_PUBLIC`; never print it or raw
  league responses). It gives:
  - teams, members, records and the schedule (`my_season`, `matchup`);
  - rosters with slots, injury tags, and this week's projections and
    scores.

  `design/gen/scripts/espn_week_sample.py` shows the views and the
  parsing. Team abbreviations are trimmed; a `CUSTOM_UPLOAD` logo
  becomes null.
- **Games:** nflverse `games.csv` (ids, kickoff, stadium, roof). Lines
  over the week come from the Odds API `game_odds` snapshots on the
  Railway volume: the median across books, as in the builder's
  `line_of`.
- **Weather:** `filmroom.openmeteo`, for outdoor games.
- **Season dots:** `espn.defaults.stored_player_weeks`. A week with
  0 points on a 0 projection counts as "didn't play".
- **Sleeper projections:** the `sleeper` store, but its ids aren't
  ESPN's. Map them through DynastyProcess's id table, as
  `fp_sunday` does for FantasyPros.
- **The calls:**
  - **Close pairs:** a starter against a bench player at a position he
    can fill, with both projections 5 or more and less than 3 apart
    (`endpoint.MIN_PROJ`, `MAX_GAP`).
  - **Film Room's number:** ESPN plus (value − fit mean) × weight for
    each input known by the lock, from
    `docs/preregistration/endpoint-2025.json`. This is
    `endpoint._nudge`; an unknown input adds 0.
  - **The pick:** the higher number. No agreement threshold yet (*X* is
    *calibrate*).
  - **Inputs by position:**
    - QB: implied total, spread, forecast wind, red-zone use, Q tag,
      FantasyPros gap;
    - RB/WR/TE: Q tag and FantasyPros gap;
    - K: implied total, spread, wind;
    - D/ST: the opponent's implied total.
  - **FantasyPros:** the gap needs the Sunday consensus. `fp_sunday`'s
    week page works for the current week; read it at each Sunday lock
    (robots.txt, a 5 s delay, 6 pages). Before then it's unknown.
  - **Opening lines** for cross-window pairs: the first Odds API snapshot
    of the week, standing in for AusSportsBetting's opens (`ausbet` is
    backtest-only).
- **Matchup pages:**
  - This season (2026, weeks so far) for points allowed, the field and
    pass rush.
  - Last season (2025) for routes and coverage. Participation is published
    after each season.
  - Label each in `basis`. Both are readable now that the hold-out is over.
- **Q history:** per position from nflverse injuries plus ESPN projections,
  2018–2024. The RB numbers are in `r18_data.py`'s `q_rbs()`.
- **Props:** none until the props month is bought. Leave `props` off
  players. The page's sample is only in the fixture.
- **League map:** spots plus 2026 trades. Trades need ESPN transactions,
  which aren't archived yet (engine item 5). Until they are, the map's
  trades can come from `geo/live_data.json` and be labeled in provenance.
- **Provenance:** every part labeled real, stand-in or sample, as the
  fixture does.

**Writing it:**
1. Check with `filmroom.payload.problems(payload)` (it must be empty).
2. Upsert into `public.week_payloads` (league, user, season, week,
   `schema_version`, payload) with the service-role key.
   - The key goes in a SOPS file under `secrets/` (Luis creates it; never
     print it) and a Railway variable, piped in like `ODDS_API_KEY`
     (`ops/README.md`).
   - The table needs a `leagues` row and a `league_members` row for Luis's
     user. There's no signed-in user yet (Waiting on Luis, item 11), so
     the first test write can target a test user, or wait. Ask.
   - Hosted Supabase changes need Luis's OK.
3. Run it from the Railway worker: hourly through the week, plus at each
   lock slot (after `tick`) and after the injury report times.
   - Mind the image: `engine/Dockerfile` builds from `engine/` only, so
     `contract/week_payload.schema.json` has to get into it (build from the
     repo root, or copy the schema into the package).
   - Deploy only when no lock is due in the next 15 minutes.

**Tests:** unit tests for each part on stored data. One writer run on week
11's stored data, compared with the fixture's real parts (lineup, lines,
the FLEX call: Smith 13.36, Jameson 11.25). `payload.problems()` empty on
the output.

**Ask Luis first:**
- the test user for the first write (item 11);
- creating the service-role key's SOPS file;
- whether the writer should also fill opponent-side calls (no; only his
  team's calls, unless he says otherwise).

## Where things stood (Nov 23; history)

- **Design phase.** Rounds 1–7 are on the canvas. Luis approved round 7:
  - This Week, Matchup and the kit, which brings the three-inks rule and the
    trend-line and conviction definitions;
  - the clips manager sheet;
  - a short sheet for one-trade pairs.
- **Round 8 is decided** (the multi-trade pair sheet, `DESIGN.md`).
- **Round 9 is decided (Nov 14)** (page r9, canvas Version 38): Player case
  uses layout B with A's gray-out and "How they score"; Roster and
  Receipts as drawn (`DESIGN.md`).
- **Round 10 is decided (Nov 14)** (page r10, canvas Version 41): the
  widgets. Medium uses direction B (chalk panel); the large widget keeps
  the kickoff-window strip. The during-games rule and the Lock Screen set
  are still Proposed (`DESIGN.md`).
- **Round 11 is decided (Nov 16)** (page r11, canvas Version 47): the Lock
  Screen Live Activity uses direction A (score first), redrawn on the real
  week 10 numbers. The island's compact, minimal and expanded views are
  Proposed (`DESIGN.md`).
- **The logo is decided (Nov 18): the Slate Crest** (canvas page b2, row
  B1; Luis called it "the slate crest in b1", meaning row B1). "This is the
  direction we're going to move in"; details may still change. As drawn,
  and the open details: `DESIGN.md` Visual design. The canvas is at
  Version 62 and opens on b2. Pages b1 (seven directions, Nov 17) and b2
  (ten iterations, Nov 18) stay on the canvas as history.
- **Rounds 12, 13 and 15 are decided (Nov 17); rounds 14 and 16 wait on
  Luis** (canvas Version 57, opens on r16). r12 picks by
  row: 1 A, 2 B (revisit), 3 B (revisit), 4 B (glass everywhere), 5 A,
  6 B, 7 A, 8 A, 9 B, 10 B, 11 A. r13: 1 skipped (Luis will design a logo
  later), 2 A, 3 A (for now), 4 B (for now). r15: 1 B, 2 A, 3 A, 4 C,
  5 and 6 approved as drawn, 7 B, 8 C, 9 A; rows 7–9 settled r12's three
  follow-ups. `DESIGN.md` and `NOTES.md` have each in words. Still open:
  - every row of r14 (13 rows, redrawn Nov 17) and r16 (10 rows);
  - the app icon: it comes from the Slate Crest (Nov 18); its form is open;
  - light mode C's marker red (`#C62828`) is almost its signal red
    (`#C8102E`); the marker needs another color before light mode is built.

  Canvas Version 50 marks each r12 pick on its row sticky (teal) and adds
  a summary sticky `r12picked`; Version 57 does the same for r13 and r15
  (`r13picked`, `r15picked`; the skipped icon row is gray). Luis asked for every open UI choice laid out
  as rows (one item each) and columns (variants A, B, C; A is the current
  one), so he picks left to right, row by row.
  - r12 "Decide", 11 rows of drawn-but-Proposed items: league switcher,
    how a signal reads, how strength shows, Liquid Glass, sheet height,
    widgets during games, the Lock Screen widget set, island compact,
    minimal and expanded, the lead-change alert. Boards `D12-R01A` …
    `D12-R11C`.
  - r13 "Not drawn yet", 4 rows: app icon (all six appearances), the
    iOS 27 extra-large widget (size unconfirmed, see `docs/research.md`),
    settings, notifications. Boards `N13-R01A` … `N13-R04C`. An orange note
    lists what is still not drawn:
    - first run, adding a league, a private league's espn_s2 and SWID,
      picking your team, the notification permission prompt;
    - where settings opens from;
    - the Sunday Live Activity handover;
    - the states round, offline and errors, light mode, the component
      gallery;
    - checks on StandBy, Watch Smart Stack, the Mac menu bar, CarPlay and
      the landscape island;
    - trade suitors beyond the suitor clip.
  - Generator: `S/sysgen/r12.js`, `r13.js`, `build12.js` (drawn by a
    forked agent; previews in `out12`, `out13`). Made up: signal values and
    reasons in rows 2–3, the ▲1.8 edge, "League 2", notification times,
    icon tint. One BkB player in r12 row 10 B has no headshot on disk and
    shows initials.
- **Engine: the combined test is built and decided, not frozen (Nov 17).**
  - ESPN's past projections for every player, 2018–2026, are loaded; ESPN's
    higher projection wins 55–57% of close calls every season.
  - `filmroom backtest endpoint dev` scores the candidate rule (fit
    2018–2021, judged 2022–2024): +0.65 points per disagreement with ESPN
    (week bootstrap +0.27 to +1.03), right on 53.3% of 9,821.
  - Luis's three decisions (Nov 17): all six positions count (K and D/ST
    too); 2025 + 2026 weeks 1–9 are one test; the goal is more points
    (lower bound above 0).
  - Not frozen: power is about 67% at the dev edge, 36% if it shrinks by
    a third. Next is more edge (Next, in order: engine item 5).
  - **Later Nov 17: more edge found.** The forward candidate is now
    `candidate-fp-open`: +0.88 points per disagreement on 2022–2024 (week
    bootstrap +0.64 to +1.13), power about 100%. It adds two inputs:
    - FantasyPros' Sunday consensus archive, at QB, RB, WR and TE;
    - AusSportsBetting's opening lines, for the later game in pairs across
      kickoff windows.

    **Frozen Nov 23 and confirmed: PASS** (+0.74 points per disagreement
    on 2025 and 2026 weeks 1–9, 95% +0.37 to +1.12). The hold-out is over.
  - Coverage, routes and location were screened and don't beat ESPN; they
    are context in the app, not call inputs.
  - The snapshot job runs on Railway since Nov 20 (an always-on worker,
    `ops/README.md`); the Mac's launchd agents were removed Nov 23.
    The lab host isn't needed.
  - 130 engine tests pass (Nov 23).
- **Backend:**
  - The Supabase schema is applied and tested (31 checks, Nov 20); nothing
    writes to it yet.
  - The `WeekPayload` contract (`contract/`) is built and checked on both
    sides (Nov 23).
  - The writer is next.
- **App code (Nov 23):** the design system plus This Week, the Player case
  and round 18's five pages, on the bundled week 11 sample. 13 Swift tests
  pass. The other tabs are placeholders. Details: To do, UI app.
- **Git:** `main`, pushed to `origin` through `ccffc7e` (Nov 23, at
  Luis's request; the Player case and round 18's pages). Agents commit locally; push only when Luis asks after
  seeing the content.

### Decided Nov 12 (backtests) — recorded in `DESIGN.md`

Luis said yes to all five recommendations:

1. **What gets graded:** start/sit pairs. "Start A over B" is right if A
   outscores B. Points gained vs. following ESPN are reported alongside.
   (Nov 17: points gained became the goal; the share right is reported
   alongside.)
2. **Lock time:** kickoff − 60 minutes for every signal, matching the Nov 10
   props rule. Calls therefore see inactives.
3. **The bar, set before running:**
   - On held-out 2025, our pick beats ESPN's pick on the pairs where they
     disagree, with the 95% interval above 50%. Replaced Nov 17: points
     gained per disagreement above 0, on 2025 + 2026 weeks 1–9, all six
     positions.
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

**Power caveat: resolved Nov 12.** His league alone gave 2025 about 1,300
close pairs, too few to see a small edge. ESPN's default league has every
player's projection from 2018 on, which gives 2025 about 36,600.

## In flight (Nov 23; history)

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
  - 94 tests pass (Nov 17). See `engine/README.md` and `docs/research.md`.
  - Still to do: FantasyPros, Kalshi, Open-Meteo and depth-chart loaders,
    and the check on ESPN projections for unrostered players.
- **ESPN's default league: every player's projections, 2018–2026 (done Nov 12).**
  - `filmroom espn defaults pull | export | snapshot | compare` and
    `filmroom backtest history`; 58 tests pass. Results are in
    `docs/research.md`.
  - The week 10 forward check was done Nov 17 (Next, in order: engine
    item 1). The scheduled job now snapshots ESPN before every lock.
- **Round 11, the Live Activity (published Nov 14, page r11; decided Nov 16, canvas Version 47).**
  - What Luis asked for (Nov 14): the Lock Screen activity plus the
    island's compact and minimal views; pregame, live and final; two Lock
    Screen directions (A leads with the score, B with the calls); compact
    and minimal shared by both; no Sunday handover drawn; draw on made-up
    numbers, log the real week, then redraw.
  - Nov 16: Luis picked A ("A overall"), asked for the expanded view, and
    asked for round 10's missing filters to be fixed (done; see round 10).
  - Boards: `LA-<moment>-A` and `LA-<moment>-B` for Pre (Sun 8:20a),
    Early (2:10p), Late (5:30p), SunEnd and Final; `LA-Island` (compact and
    minimal at Pre, Early and Late); `LA-Expanded` (A's expanded view on a
    long press at the same three moments, the camera outlined); and
    `LA-Flip1-Alert` (the week's one alert, expanded over the Home Screen).
    The final rows have no island: an ended activity leaves it at once.
  - Generator: `S/sysgen/r11.js` and `build11.js`, with data from
    `S/r11/r11_data.py` (`python -I r11/r11_data.py . real`, using the
    engine's Python 3.12), giving `r11/r11.json`. `real` takes every number
    from the log record nearest each moment, moves the final moments to
    10 minutes after the last game, and adds one alert per lead change
    with the starters whose points moved. `made-up` rebuilds Version 42.
    It reuses round 10's helpers (exported from `r10.js`).
  - Real (since Version 46): every score, clock, lineup and record. LT won
    150.7–123.9; Jameson beat Meyers 9.0 to 6.4. Made up: the ▲1.8 edge and
    pips, the wallpaper, the blank app tiles. The expanded view's corner
    radius is a guess.
  - **The logger** (`S/r11/live_log.py`) finished on its own at 10:45 PM
    Monday: 1,817 records in `S/r11/live/week10.jsonl` (gitignored). The
    Mac slept despite `caffeinate -is`: no reads 3:02–8:32 AM Sunday, most
    of 8:34–9:40 AM (the Munich game) and 8:40–9:47 PM (SNF). The 8:20a row
    uses the 8:32a read, when ESPN still showed Munich as pregame. No other
    drawn moment falls in a gap. For a logger that must not miss a game,
    keep the lid open or run it on the school Linux machine.
  - The opponent renamed their team abbreviation from BkB to "KoM " at
    9:24 PM Monday. `r11_data.py` now finds teams by the `me` flag, not the
    abbreviation; the boards keep BkB.
  - What the real week showed (in `DESIGN.md` Platform and
    `docs/research.md`): one lead change, at 12:54 PM, on a 0.2-point
    passing-yards tick (Josh Allen; −0.1 to +0.1); LT never trailed again.
    Games ran 2.8–3.4 hours; Sunday ran 8:30 AM–10:25 PM CT.
- **Round 10, the widgets (published Nov 14, page r10; decided Nov 14, canvas Version 41).**
  Nine boards in three rows (Wednesday 9:00a, Sunday 7:00a before the first
  lock, Sunday 1:20p during games), each row with `W-<moment>-Home`
  (medium A, medium B, small), `W-<moment>-Large` and `W-<moment>-Lock`.
  - Generator: `S/sysgen/r10.js` and `build10.js`, with data from
    `S/r10/r10_data.py`, giving `r10.json` (the Nov 10 lineup and
    projections, records, week 9's result, kickoffs).
  - Made up: the ▲1.8 edge and pips, the three moments, the wallpaper and
    the blank app tiles.
  - iOS 27's extra-large portrait widget is not drawn; its exact size is
    not in `docs/research.md`.
  - Luis picked medium B (the middle widget on the Home boards) and kept
    the large widget's kickoff strip. A canvas note records it.
  - Nov 16: the boards now carry the SVG grain and chalk filter definitions.
    Until Version 46 they referenced filters that weren't on the page, so
    the canvas drew them without texture. Nothing else changed.
  - Nov 16 (Version 48): `W-Live-Lock` shows who is playing as grayscale
    headshots instead of names (Luis asked; `playingFaces` in `r10.js`).
- **Round 9 (published Nov 12, page r9; decided Nov 14, canvas Version 38).**
  Five boards: `Case-Film` (A) and `Case-Tape` (B) for clip 03, `Roster`,
  `Receipts`, and `Case`, the decided case (B with A's gray-out and
  "How they score").
  - Generator: `S/sysgen/r9.js` and `build9.js`, with data from
    `S/r9/r9_data.py`, giving `r9.json`. Uses the engine's tables (run with
    `uv run --project ../../engine`).
  - Made up: the ▲1.8 edge, each signal's points, the props, and
    conviction. Everything else is ESPN or nflverse.
  - With the real role and matchup inputs, clip 03 is "2 of 4"
    (round 7 said 3 of 4).
  - Receipts: ESPN as the stand-in caller on the 15 start/sit calls Luis
    made in weeks 1–9. ESPN was right on 7, and he started its pick 14
    times.
- **Round 8, the multi-trade pair sheet (published Nov 12, page r8, canvas Version 32; decided).**
  Three boards:
  - `Pair8-2026`: You ⇄ HUZI 2026, 2 trades, sized to content (about 73%).
  - `Pair8-2025`: 2025, 5 trades, capped at 4/5. The whole scroll is drawn
    with the screen edge marked.
  - `Pair8-Tap`: the ambiguous-tap zoom on KTT ⇄ HUZI crossing JST ⇄ DDT.

  Luis decided it Nov 12 (`DESIGN.md`).
  - Generator: `S/sysgen/r8.js` and `build8.js`, with data from
    `S/r8/pair_data.py`, giving `pair.json`.
  - All facts come from ESPN data. The one exception: the 2025 map reuses
    the 2026 manager spots.
  - In both 2026 trades, Luis's side reads "Not in ESPN's data". The trade
    records carry no players, and nothing Huzzi sent appeared on his weekly
    roster.
- **Known nits, not fixed:**
  - Round 7's manager sheet, clip 03, says "’25 lost by 11.5". The
    unrounded margin is 11.56, so it should read 11.6.
  - Round 7's This Week clip 03 draws Meyers's projection as 12.7; ESPN had
    11.6.
  - Round 7's This Week shows LT's projected total as 138.3 (margin +6.5).
    ESPN's player projections add up to 138.2 (+6.4), which round 10 uses.

## Next, in order (Nov 23; the tracks' history)

History and details per track. The current list is **To do** at the top.

Design track:

1. r12, r13 and r15 picked Nov 17. Luis picks a variant per row on r14
   and r16 (he said he will send them in a later message); record each
   pick in `DESIGN.md`, `NOTES.md` and here the same turn, and mark it on
   the row's sticky as for r12.
   - Rounds 14 and 15 were drawn Nov 17 by a forked agent: generator
     `S/sysgen/k14.js`, `r14.js`, `r15.js`, `build14.js`; previews in
     `S/sysgen/out14`, `out15`.
   - Made up: the league ID, the cookie values, the ESPN and browser pages,
     the error copy and times, the light-mode colors, the surroundings of
     the Watch, CarPlay and Mac surfaces, the landscape island, the "FR"
     icon tile, and a violet button tint.
   - Round 16 was drawn Nov 17 by a background agent, at Luis's request:
     - Generator: `S/sysgen/k16.js`, `r16.js`, `build16.js`;
       `S/r16/r16_data.py` builds `r16.json` from 2024 nflverse data,
       labeled as an example. Previews are in `S/sysgen/out16`.
     - Version 54 is the main session's relabel. Points allowed, coverage,
       routes and location are context, not in the call (the Nov 17 tests).
       The Q tag is in the candidate rule. Chance-to-outscore conviction is
       planned, not built.
     - The agent's own choices:
       - drill-ins open as a page inside the case sheet (‹ Case);
       - status tags are shapes (● ◐ ○, a lock for paid data);
       - D/ST and K cases were dropped (one of each on the roster, so no
         call);
       - the frame stays week 10 (clip 03).
     - Made up: the case's signals, Film Room numbers, lines before the
       close, all props, the consensus, Kalshi, the Sleeper and FantasyPros
       numbers, the wind and pace, the practice split, red-zone targets, and
       the alert copy.
     - The Munich roof description is from the agent's own knowledge,
       unverified.
   - Still not drawn (orange sticky on r15):
     - Matchup, Roster, League and Receipts in each state;
     - light mode beyond This Week;
     - Dynamic Type and VoiceOver passes;
     - the Player case and Matchup with round 12's picks;
     - the Monday and Thursday handovers;
     - playoffs, bye week and offseason;
     - iPad and Mac;
     - the K and D/ST streaming call (Luis counted K and D/ST in the
       test Nov 17; with one of each on the roster, the call is a pickup).
2. Brand: develop the Slate Crest (decided Nov 18; `DESIGN.md` Visual
   design). Ask Luis before drawing which details to change. Open:
   - the app icon: the crest without the name (b2, B1 column c) or The
     Measure (A2) as a sibling icon;
   - what sits on top of the crest (the clapper alone, stars, ▲ or
     sprockets);
   - the ground (paper is the drawn one).

   Then real lettering instead of the font (Big Shoulders Display 900),
   the 1024 px icon file for Icon Composer, and the icon put into the boards
   that show a placeholder (the "FR" tile in r14 and r15). Generator:
   `S/brand/marks2.js` (`slateCrest`, `slateCrestPlain` in `rows2.js`),
   `node build2.js` then `node build2.js --merge`.
3. Then the screens on r13's "still not drawn" list, then the states: No call, bye, questionable, live, final, empty, stale.
4. Then light mode.
5. The SwiftUI look lab, only when Luis asks.

Engine track (`NOTES.md` "Plan" has the full list):

1. Done Nov 17: the week 10 forward check. Thursday-night players show no
   post-game rewrite; Sunday players need a Sunday snapshot, which wasn't
   taken (`docs/research.md`). Take Thursday and Sunday snapshots every
   week from now on, ideally from the scheduled job in item 3.
2. Done Nov 17: first signal tests, `filmroom backtest explore` (2018–2024
   only). ESPN under-reacts to the game line for QBs (58% of QB close-call
   disagreements, 2022–2024). RB/WR/TE: lines, matchup and vacated volume
   don't beat ESPN. Wind looks real on game-time weather. FantasyPros'
   consensus (`filmroom fantasypros pull`) ties ESPN on close calls and
   ties the line-nudged ESPN on QBs. Results in `docs/research.md`,
   evidence note in `DESIGN.md` Signals.
3. Done Nov 17, free data (`filmroom backtest more`; `docs/research.md`
   "Free-data signal tests, second batch"):
   - forecast wind (Open-Meteo, JMA day-ahead) is real and known at the lock;
   - pace, PROE, red zone and expected points don't beat ESPN on RB/WR/TE;
   - averaging ESPN, Sleeper and FantasyPros does, slightly (53.1% vs ESPN,
     51.5% vs FantasyPros);
   - QB: the line plus red-zone rushing reached 60%;
   - Sleeper's archive ties ESPN, so it doesn't look rewritten. The tick now
     snapshots Sleeper before each lock for the forward check.
   - the scheduled job: running on the Mac since Nov 17 (launchd,
     `ops/mac/install`). Luis pinned the lab host (`corn-flakes`) for
     later and said to hold off on buying an Odds API month.
     - `filmroom tick` runs on the quarter hour. Before each lock (0–15
       min ahead) it saves every game's spread and total (2 credits),
       ESPN's default-league projections and Sleeper's projections.
     - `odds lines` also runs once a day at 10:00 ET. The first launchd
       run, Nov 17 10:13Z: 13 games, 106 book quotes, 488 credits left.
     - That's about 130 credits a month of the free 500.
     - A sleeping Mac misses ticks; the log shows the gaps. `ops/README.md`
       has the details and the pinned lab setup.
4. Done Nov 17 (evening), following `docs/edge-research.md` §4:
   - **The combined test.** `filmroom backtest endpoint dev | freeze |
     confirm` (`backtest/endpoint.py`):
     - D/ST and the Questionable tag are in the harness;
     - inputs are read at the pair's lock; unknown inputs nudge nothing.
   - **Pooled result, 2022–2024.** +0.65 points per disagreement (week
     bootstrap +0.27 to +1.03); right on 53.3% of 9,821 (51.2–55.4);
     design effect 4.4. The decided run would have about 67% power, so
     don't freeze yet.
   - **Experiment log.** Every test since Nov 17 is in
     `docs/experiment-log.csv` (62 rows, 50 judged on 2022–2024). Append a
     row for every new look.
   - **Coverage, route and location matchups.** Screened
     (`backtest coverage --check`); none beat ESPN.
   - **Not run:** `freeze` and `confirm`. `confirm` refuses to run without
     a committed freeze carrying the three decisions (`DESIGN.md`
     Evaluation). Decided Nov 17: 2025 and 2026 weeks 1–9 are one pooled
     test (`--confirm-seasons 2025-2026`), and (Luis) K and D/ST count, so
     all six positions, and (Luis) the goal is more points: the run passes
     if points gained per disagreement has a lower bound above 0. All three
     decisions are made; `freeze --positions QB,RB,WR,TE,K,D/ST
     --confirm-seasons 2025-2026 --goal more_points` would write the file.
     `dev_report` leads with points (`data/derived/endpoint_dev_2018_2024.txt`).
     Still don't freeze: power is about 67% at the dev edge, 36% if it
     shrinks by a third.
5. Next: raise the edge before any freeze.
   - Earlier lines for cross-window pairs. AusSportsBetting's opening and
     closing xlsx needs a browser download by Luis.
   - The three-app average as the RB/WR/TE and QB baseline, after the
     Sleeper rewrite check (week 11 lock snapshots vs the archive).
   - FantasyPros' Sunday archive (Luis read the terms Nov 17: allowed;
     keep robots.txt's crawl-delay 5).
   - P(A>B) picks.
   - Screen new signals on 2018–2021 only.

   - The Sleeper check can run once week 11's games are over (Tuesday
     Nov 24): compare the week 11 lock snapshots with Sleeper's archive.
   - Re-run `uv run filmroom backtest endpoint dev` after each new input;
     log every look in `docs/experiment-log.csv`.

   **Done later Nov 17 (Luis: build the FantasyPros archive, then the
   opening lines):**
   - FantasyPros' Sunday archive: `filmroom fantasypros sunday pull |
     check` (`fp_sunday.py`).
     - 900 pages, 2018 to 2026 week 9, in `data/raw/fantasypros`. Six 2021
       pages stay empty after two refetches.
     - Screen on 2018–2021: QB, RB, WR and TE survive; K and D/ST don't.
     - The Friday-scrape leak check agrees.
   - Opening lines: `filmroom ausbet import | check` (`ausbet.py`), from
     Luis's `~/Downloads/nfl.xlsx`.
     - The open is stamped noon ET on the Wednesday on or before kickoff.
       That's an assumption: the site gives no time.
     - Each open is read as the close it predicts, with its own fitted
       slope (`endpoint transfer`).
   - Rules (`endpoint.RULES`; `dev --rule X --base Y`):

     | Rule | Points per disagreement, 2022–2024 |
     |---|---|
     | `candidate-nov17` | +0.65 |
     | `candidate-nov17-open` | +0.86 |
     | `candidate-fp` | +0.79 |
     | `candidate-fp-open` (forward, named before its run) | +0.88 |
   - 118 log rows, 82 judged on 2022–2024. Details in `docs/research.md`
     (the three sections after "Coverage, routes and target location").
   - A research agent assessed WeatherData, nfl-elo-game and the
     FantasyFootballPerformancePredictor repo: check-only or skip.
     `docs/research.md`, "Other sources looked at".

   Next, once Luis decides (Open questions, item 4):
   - freeze `candidate-fp-open` (`freeze --rule candidate-fp-open
     --positions QB,RB,WR,TE,K,D/ST --confirm-seasons 2025-2026 --goal
     more_points`), commit the file, and run `confirm` once;
   - refresh the xlsx weekly (`ausbet import`) for the Receipts weeks. Tune the agreement rule and conviction on
   2018–2024 and write the thresholds into `DESIGN.md` (marked
   *calibrate* there).
6. Buy the props month (on hold, Luis Nov 17), backfill per the Nov 10
   rule, add the market signal.
7. The `WeekPayload` contract, fixtures and writer.
8. First frozen live calls (Receipts), targeted for week 12 (Nov 24–30).
9. Trade suitors.

Backend track (decided Nov 20; `DESIGN.md` Platform). Accounts as of Nov 20:
- **Supabase:** project `film-room` (us-east-1, free plan) created by Luis.
  The repo is linked to it (`supabase/`; the project ref sits in the
  ignored `supabase/.temp`).
- **Railway:** project `film-room` on Luis's Hobby plan; service `tick`.
  **amused-surprise** is another app of his: never touch it.
- **Apple Developer Program:** still unanswered.
1. Done Nov 20: the schema, `supabase/migrations/20261120161443_core_schema.sql`,
   applied to the project.
   - Tables: leagues (shared, one row per league and season), league_members,
     league_logins (Vault), week_payloads (jsonb plus schema_version),
     push_tokens.
   - The app reads only its own rows. Writes come from the server
     (service_role), except that the app can leave a league, remove its
     own tokens and call `register_push_token()`.
   - No profile table: nothing to put in one yet.
   - Tests: `supabase/tests/database/core_schema.test.sql`, 31 checks, pass
     against the live project. Run `supabase test db --remote --yes`.
     - It needs Docker Desktop running, plus
       `PATH="/Applications/Docker.app/Contents/Resources/bin:$PATH"` for
       its credential helper.
     - Everything rolls back.
   - The advisor's one warning (signed-in users can call the owner-rights
     `register_push_token`) is intended: the token must be able to move to
     a new account when someone else signs in on the phone.
   - Not yet built: deleting leagues left with no members; Apple token
     revocation on account deletion.
2. The APNs sender in the engine (Python, HTTP/2, `.p8` token auth): alerts,
   Live Activity start and update, widget pushes; dead tokens deleted.
   Needs the Apple Developer Program for the key.
3. Running on Railway since Nov 20. ESPN answers from Railway (checked
   Nov 20, see `DESIGN.md` Platform). Luis chose a Railway volume for the
   snapshots (Nov 20). Setup and commands: `ops/README.md` "Railway".
   - Service `tick`: an always-on worker (`engine/railway-worker`) runs the
     job at every quarter hour, plus the 10:00 ET line snapshot. It was a
     cron service until Nov 20 evening; Luis chose the worker so the volume
     can be read (Railway reads volume files only from a running
     container). Volume `tick-volume` at `/data`, us-east4. `ODDS_API_KEY`
     is a service variable.
   - Verified: the image builds and runs; games.csv persists on the volume
     between runs; a dry run finds Sunday's 12:00 ET lock.
   - (Done Nov 23: compared and the Mac's agents removed; see To do.)
   - Overlap: the Mac's launchd agents still run, so Sunday Nov 22's locks
     are snapshotted twice (and spend Odds API credits twice).
   - After Sunday: pull with `ops/railway/pull`, compare with the Mac's
     snapshots and each lock's run time, then `ops/mac/install --remove`.
   - Check Railway's usage page after a day of the worker (expected:
     well under $1 a month).
4. Opening lines for the live app from The Odds API snapshots (the
   open-to-close map refit for them); AusSportsBetting stays backtest-only.
5. The shared league model and adapters (asked Nov 17; not answered).

App track: after design. `NOTES.md` "App" steps 3–7.

## Open questions for Luis

History of each question. The current list is To do, Waiting on Luis.

1. **Scratch work:** settled Nov 12. It moved to `design/gen/` (see "Where
   things live").
   - Every new round goes onto the same canvas as a new page; Luis wants
     every design kept.
   - `design/gen/` will also be pushed to the course repo once that remote
     exists. League mates' names in the generator code and boards would go
     with it, so check with Luis first.
2. **The Odds API key:** settled. It was pasted into the Nov 9 chat. Luis
   chose not to rotate it (Nov 12). Don't raise it again.
3. **The pair-sheet rule** (after round 8), and everything else still marked
   Proposed in `DESIGN.md`:
   - the agreement-rule threshold;
   - the signal thresholds;
   - the grading rules;
   - the tabs.

   Liquid Glass was settled Nov 17: everywhere (round 12 row 4 B).
4. **Waiting on Luis (Nov 17):**
   - picks on r14 (13 rows, redrawn Nov 17) and r16 (10 rows); he will send them;
   - ~~the logo~~ Decided Nov 18: the Slate Crest (b2 row B1). Open: the
     icon's form and the details (Next, in order: design item 2);
   - light mode's marker color (its red clashes with the signal red);
   - ~~the AusSportsBetting xlsx~~ Done Nov 17 (`~/Downloads/nfl.xlsx`,
     imported). "Opening" has no fixed time; the stamp stays an
     assumption.
   - 2025–26 line source: decided Nov 17, Betr (for now). When to freeze:
     open, no hurry (Luis).
   - Round 14 redrawn Nov 17 (canvas Version 59, opens on r14), 13 rows:
     1. first run and your account (Apple or Google);
     2. choosing a platform;
     3–4. ESPN public and private (first draw, relabeled);
     5. Sleeper; 6. Yahoo (two columns);
     7. picking your team (ESPN only);
     8. the league menu across platforms;
     9. your account and deletion (one column);
     10–13. the first draw's rows 5–8, unchanged.

     Generator: `S/sysgen/r14.js`. Made up: every Sleeper and Yahoo
     league, team and username (Luis has none), the email, Yahoo's page,
     and Apple's and Google's buttons (simplified stand-ins).
     Platform names are plain type: no platform colors, no third-party
     logos.
   - Brand page `b1`, "Brand · Logo directions" (canvas Version 60, by a
     brand agent; generator `S/brand/`, run `node build.js` then
     `node build.js --merge`):
     - a research board, then seven directions as rows: End Zone, The
       Board, The Tape, Lights, The Telestrator, The Tally, The Slate;
     - columns per row: the mark, the icon in six looks and small sizes,
       wordmark lockups, in context;
     - a recommendation board.

     The agent ranks End Zone first. Open for Luis: green or broadcast
     yellow for its "line to gain". Made up: every mark, the neighbor apps,
     wallpapers, the store copy. Clear and tinted looks are
     approximations, not iOS renders.
     Nov 18, Luis: not satisfied with b1 ("no football vibe", "not
     marketable"; he liked the Slate). He asked for two avenues instead.
   - Brand page `b2`, "Brand · Sticks and badges" (canvas Version 62,
     launch page; generator `S/brand/marks2.js`, `rows2.js`, `pages2.js`,
     run `node build2.js` then `node build2.js --merge`):
     - A · the first-down sticks: A1 The Chains, A2 The Measure (the
       ball's nose at the forward rod), A3 The Box (the down box), A4 The
       Tape (game tape from a reel to the rod, his "rolling tape"), A5 The
       Down Slate (b1's Slate on a pole, chalked 1ST & 10);
     - B · the badge (his ESPN Fantasy reference, not a plain shield): B1
       Slate Crest, B2 Crossed Sticks, B3 Highlight (the ball breaking out
       trailing tape), B4 The Reel (roundel), B5 The Set (a TV whose
       rabbit ears are two sticks);
     - an intro, one sheet per avenue with every layout tried (15 stick
       layouts, 10 badge silhouettes, why each was dropped), three columns
       per row (idea, icon in six looks, logo and context), a lineup of
       all ten at icon sizes, and a recommendation.

     My pick was A2 as the app icon and B1 as the crest, one family.
     **Luis picked B1, the Slate Crest (Nov 18).** Chain orange `#FF5B1F`
     is brand only, never a signal (the app's amber `#FF9F0A` means
     stale). Made up: every mark, the neighbors, the call and the store
     copy.
   - **Backend decided Nov 20 (Luis)**, all in `DESIGN.md` ("Leagues and
     access", "Platform", "Data rules"):
     - Supabase, free plan, for accounts and data;
     - the server on Railway (Luis asked for the host most used with
       Supabase; Supabase's own functions can't run Python);
     - pushes straight to APNs, no Firebase; Android not planned;
     - each user's week as a Postgres row only they can read;
     - ESPN cookies and Yahoo tokens stored on the server, encrypted;
     - AusSportsBetting backtest-only; the app's opening lines from The
       Odds API;
     - the privacy policy when the App Store submission is close.
   - **Asked, no answer yet:**
     - Whether Luis is in the Apple Developer Program ($99 a year; push
       and TestFlight need it).
     - ~~Luis creates the Supabase project and the Railway account~~ Done
       Nov 20 (Backend track above). The Yahoo redirect URL is set when
       the Yahoo flow is built.
     - ~~Where the Railway tick keeps its snapshots~~ Decided Nov 20: a
       Railway volume.
     - ~~Registering an SSH key with Railway~~ Done Nov 20 (Luis).
     - Whether to start the engine side of multi-platform leagues: one
       league model shared by ESPN, Sleeper and Yahoo, the ESPN client
       moved onto it, and a Sleeper adapter built against Sleeper's
       documented responses (Luis has no Sleeper or Yahoo league).
     - Luis applies for Yahoo API access himself; I offered to draft the
       form text.
   - **New Nov 17 (late):** Sleeper and Yahoo leagues (decided, `SCOPE.md`).
     Yahoo needs Luis to request API access. Storage and notifications were
     decided Nov 20 (above).
5. **Still open from `NOTES.md`:**
   - the exact demo date;
   - the course repo name and org;
   - the working name (Luis, Nov 18: keep it; check it is free when
     reserving the App Store name);
   - ~~how the phone gets engine output~~ decided Nov 20 (Supabase rows);
   - ~~cookies for the private league~~ decided Nov 20 (stored on the
     server, encrypted).

## Where things live

| What | Where |
|---|---|
| Repo | `~/film-room` (GitHub `luistap/film-room`, private) |
| Design canvas | https://claude.ai/artifact/EwWsMgkkx5CRz34yRMYkxt (Design type; pages r1–r18, b1, b2; opens on r18; Version 67, picks marked Nov 23) |
| Scheduled snapshots | Railway service `tick` (`engine/railway-worker`, `engine/railway-job`: the tick every quarter hour, lines at 10a/2p/6p/10p ET; pull with `ops/railway/pull`); the Mac's `ops/job` and `ops/mac/install` (removed Nov 23, kept as a fallback); `ops/lab/` (not needed); `ops/README.md` |
| The contract | `contract/week_payload.schema.json`, `contract/fixtures/week11-sat.json` (and its builder); Python check `engine/src/filmroom/payload.py`; Swift models `FilmRoomKit/Sources/FilmRoomKit/WeekPayload.swift` |
| The frozen rule | `docs/preregistration/endpoint-2025.json` (Nov 23; confirm logged in `docs/experiment-log.csv`) |
| App | `FilmRoom/` (Xcode project: app, widgets; pages in `FilmRoom/FilmRoom/`), `FilmRoomKit/` (models, design system, fonts, the bundled sample); simulator screenshots with `ops/sim/shoot` |
| Supabase | `supabase/` (migration, tests); project `film-room`, ref in the ignored `supabase/.temp` |
| Concept page (Nov 9) | https://claude.ai/artifact/CqjLcmHNxPGuRZjjY6YZkT |
| Secrets | `secrets/odds-api.env`, `secrets/espn.env` (SOPS); run with `with-secrets FILE -- CMD` |
| Engine data | `data/` (gitignored): `raw/<source>/` append-only plus `tables/`; `raw/fantasypros/` (900 pages), `raw/aussportsbetting/` (Luis's xlsx); dev outputs in `derived/` |
| Design reference screenshots | `design/refs/` (gitignored); notes in `design/references.md` |

### The design generator (moved out of scratch Nov 12)

- **Code:** in git under `design/gen/`. Its README covers the layout,
  setup, build and publish steps.
- **Data:** the generator's data (ESPN pulls, images, derived JSON, the
  canvas working copy) sits beside the code in `design/gen/`, gitignored
  there. The raw transaction files hold other managers' private offers and
  must never be committed.
- **The original scratchpad**
  (`/private/tmp/claude-501/-Users-luis-regression-radar/321b916c-cbaf-4845-9d23-a2abdab9bd7a/scratchpad`)
  is now only a leftover, and a reboot wipes it.
- **Not moved:** `scripts/`, `bt/` and `probe/` (one-off probes, superseded
  by the engine). `S` in the section below now means `design/gen/`.

## How the canvas is built and published

- **The canvas.** It is an Artifact made from the Design type
  (`https://claude.ai/artifact/QKN21svewxgyPb6SYRqWnd`). Our files live
  under `project/`.
- **`canvas.json`** holds:
  - `pages` (r1–r16);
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
  - Run `cd S/sysgen && node build10.js [filter]` (or the round's own build).
  - It writes boards to `look/project/` and previews to `outN/`: headless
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
  - **Local renders only.** The agent's checks are local Chrome renders, so
    say so in reports. Luis reviews on the live canvas; his comments and
    screenshots are the real check.
  - **The watch drops.** The session's live watch on the canvas can lose
    its connection. Publishes still go through, and a publish over a newer
    `canvas.json` is refused, so on refusal read and merge.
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
| 8 | Multi-trade pair sheet, ambiguous tap | Decided as drawn |
| 9 | Player case (A film, B tape), Roster, Receipts | B, with A's gray-out and "How they score"; bigger labels; Roster and Receipts as drawn |
| 10 | Widgets: small, medium (A film type, B chalk panel), large, Lock Screen; three moments | Medium B; large keeps the kickoff strip |
| 11 | Live Activity: Lock Screen A (score first) and B (calls first) at five moments; island compact and minimal; expanded and the alert (Nov 16) | A |
| 12 | Decide: every drawn-but-Proposed UI item as a row of variants | 1 A, 2 B, 3 B, 4 B, 5 A, 6 B, 7 A, 8 A, 9 B, 10 B, 11 A (2 and 3 to revisit) |
| 13 | Not drawn yet: app icon, extra-large widget, settings, notifications | Icon skipped (Luis's own logo later); 2 A, 3 A, 4 B (3 and 4 for now) |
| 14 | Flows: first run, adding a league, private sign-in, picking your team, notification ask, settings entry, Sunday handover, trade suitors | Pending |
| 15 | States and surfaces: clip/This Week states, offline and errors, Reduce Transparency, light mode, gallery, other surfaces, round 12 follow-ups (a)–(c) | 1 B, 2 A, 3 A, 4 C, 5–6 approved, 7 B, 8 C, 9 A |
| 16 | Matchup sheet (3 layouts; points allowed and routes 3 ways each), market (game line, props), our number, chance to outscore, injury, game sheet, role | Pending |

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
  - text big enough to read: he picked round 9's B over A because A had a
    lot of small text, and asked for B's 9 px labels to be bumped;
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
  so say which source a number comes from, or use ESPN's counter. Dec 3, after the
  `_final` fix: 49 rebuilt vs. ESPN's 56 in his league, 9 vs. 9 in the other.
- **Saved ESPN reads are shared by every league** (`data/raw/espn`; a read's meta has no
  league). Match a stored read on the league ID ESPN echoes in its body
  (`receipts.graded_boxes`, `run._final`); found Dec 3, when it mixed his two leagues' maps.
- **Assumptions stated as fact (Nov 9–10):**
  - claiming most data sources overwrite their history (only prop lines
    do);
  - flagging the `utcs` bundle prefix as a problem (it wasn't).
  - Check before claiming.
- **Overlap and cut-off boards.** Fix them before publishing: look at every
  preview PNG, at full height.
- **Unsorted bootstrap groups (found Nov 17).** The old points check
  resampled weeks from a polars `group_by` without sorting, and polars
  doesn't keep group order, so the same seed could give different
  intervals. Sort the groups before resampling (`grade.week_bootstrap` and
  `endpoint._week_mean_ci` do).
- **A crash reported as success (Nov 17).** The first FantasyPros crawl
  died on a dropped connection at page 266. The background command ended
  with `; echo exit $?`, so it reported exit 0. Capture each step's status
  and exit with it, as the resumed run did. The crawler now retries
  dropped connections.
- **Empty 200s (Nov 17).** 15 FantasyPros pages came back 200 with no
  players and were silently skipped until `check` counted rows per page.
  Check row counts after any crawl, not just status codes.
- **Decisions asked in jargon (Nov 17).** "Do K and D/ST pairs count?" needed
  a second message to explain. Ask Luis what changes for him, with the
  numbers either way.
