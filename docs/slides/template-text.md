# The deck's text, in the course template (Dec 3)

Luis, Dec 3: the template's six slides as they are, each field filled with a line or two, plus
two pictures: the components diagram (slide 2) and Decision 1's chart (slide 3), both from
`figures/template_figures.py`. Headings are the template's own; `[brackets]` mark a picture
or a value filled in at export.

## 1 · Film Room

### What was built
An iPhone app that makes the close start/sit calls in your ESPN fantasy lineup, shows the evidence, and grades each call on the real box score.

### Why we wanted to make it
I set my lineups in ESPN's app, which only gives one projected number and no real reasoning behind that number. On close calls, that number picks the right player only 56–57% of the time.

### The demo
Sign in with Google and ESPN, add my league, then open This Week: each close call with its evidence, and Receipts grading last week's calls.

### Names and EIDs
Luis Tapia · UT EID lmt2897

### Repository URL and commit
github.com/luistap/film-room · commit [sha]

## 2 · What we contributed

### Starting point
No starting code: tag start (59ce1b0) holds planning docs only.
Libraries: supabase-swift 2.55, polars 2.1, httpx 0.28, starlette 1.10.

### Our changes
Everything after start (git diff start..HEAD): the backtest and frozen rule, the server, the database and the iPhone app.

### Major components
[figures/template/components.png]

### Who did what
Solo. I made every product, rule and design call, and checked results in the app and against ESPN. Claude Code wrote most of the code and tests.

## 3 · Decision 1: freeze the rule, test it once

### Choice and alternative
Freeze the rule and its pass bar, then test it once on 2025–26 weeks it never saw. Rejected: tuning on all seasons, nothing held out.

### Change
I asked the agent for a freeze-then-confirm harness that refuses a rule that was edited or already ran (edf2957, 13de11c).

### Evidence and result
[figures/template/confirm.png]
PASS: +0.74 points per disagreement with ESPN, on 9,619 held-out disagreements.

### Our response
Kept the rule exactly as frozen. The live server refuses any rule whose hash doesn't match.
Evidence: docs/experiment-log.csv

## 4 · Decision 2: a call freezes at its lock

### Choice and alternative
Freeze each call an hour before kickoff and grade it on ESPN's box score. Rejected: updating calls until kickoff, which grades with hindsight.

### Change
The server serves the last call made before the lock (1c7d294) and grades the frozen calls every Tuesday (8b40f9b).

### Evidence and result
A test moves ESPN's projection after the lock, and the call must not change. Week 12, live: 5 of 11 right; ESPN made the same pick on all 11.

### Our response
Kept. Receipts became the demo's independent check: ESPN's box score decides, not a number Film Room computes.
Evidence: engine/tests/test_writer.py · engine/src/filmroom/writer/receipts.py

## 5 · Debugging story: same seed, different answers

### Symptom
The backtest's pass/fail check gave a slightly different answer every run, even with the same random seed.

### Finding the cause
The seed picked the same row numbers each run, but polars returned the weeks in a different order, so row 3 was a different week.

### Fix or next diagnostic check
Sort the weeks before sampling: one added .sort(WEEK) (c3433cb, Nov 17, before the official run). The agent wrote both the bug and the fix.

### Check and result
Five runs, seed 7: before the fix, five answers (+0.6345 to +0.6398); after, +0.6362 every time. A regression test now pins it.
Evidence: engine/tests/test_endpoint.py::test_the_week_bootstrap_ignores_row_order

## 6 · What remains

### A case we cannot handle
Your RB in the FLEX against a bench WR gets no call: Film Room only compares two players at the same position.

### What our checks do not establish
That Film Room beats ESPN live. The pass is a backtest; week 12 is the only live week graded by Dec 6, and ESPN agreed on all 11 calls.

### Next test or change
Keep grading live weeks against ESPN, and test cross-position FLEX pairs the same way: screen on 2018–2021, judge once on 2022–2024.
