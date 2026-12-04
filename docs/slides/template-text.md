# The deck's text, in the course template (Dec 3)

Luis, Dec 3: the template's six slides as they are, each field filled with a line or two, plus
two pictures, the components diagram (slide 2) and Decision 1's chart (slide 3), both from
`figures/template_figures.py`, and app screens (`shots/`): Receipts on Decision 2, the League
map before and after its fix on the debugging story. Headings are the template's own; `[brackets]` mark a picture
or a value filled in at export.

## 1 · Film Room

### What was built
An iPhone app that makes the close start/sit calls in your ESPN fantasy lineup, shows the evidence, and grades each call on the real box score.

### Why we wanted to make it
I set my lineups in ESPN's app, which only gives one projected number and no real reasoning behind that number. On close calls, that number picks the right player only 56 to 57% of the time.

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

## 3 · Decision 1: same-position calls only

### Choice and alternative
Call only two players at the same position (WR vs WR). Rejected for now: cross-position FLEX calls (RB vs WR), which we never tested on.

### Change
I had the agent build the server's calls for same-position pairs only, and pin cross-position for a later test (Nov 23, 1c7d294).

### Evidence and result
[phone shots/this-week.png | Week 13, live]
Every clip compares two players at one position. Week 12, both my leagues: 19 close choices like these got a call; 4 cross-position ones didn't.

### Our response
Kept for now. Next: test cross-position pairs the way the rule was tested, before any becomes a call.

Evidence: engine/src/filmroom/writer/calls.py · docs/slides/figures/same_position.py · docs/slides/figures/same_position.txt

## 4 · Decision 2: a call freezes at its lock

### Choice and alternative
Freeze each call an hour before kickoff and grade it on ESPN's box score. Rejected: updating calls until kickoff, which grades with hindsight.

### Change
The server serves the last call made before the lock (1c7d294) and grades the frozen calls every Tuesday (8b40f9b).

### Evidence and result
[phone shots/receipts.png]
A test moves ESPN's projection after the lock; the call must not change. Week 12, live: 5 of 11 right; ESPN agreed on all 11.

### Our response
Kept. Receipts became the demo's independent check: ESPN's box score decides, not Film Room.
Evidence: engine/tests/test_writer.py · engine/src/filmroom/writer/receipts.py

## 5 · Debugging story: one map, two leagues

### Symptom
My two leagues' trade maps showed the same trades, and mine jumped from 45 trades to 164 overnight.

### Finding the cause
It began when I added a second league. The map took a past week's ESPN download by week, not by league.

### Fix or next diagnostic check
Use a download only if its ESPN league ID matches (27e7032, Dec 3), as Receipts already did.

### Check and result
A two-league test fails without the check. Live: 49 trades in my league (ESPN counts 56), 9 in the other (9).
[phone shots/map-bugged.png | Before]
[phone shots/map-fixed.png | After]
Evidence: engine/tests/test_writer.py · engine/src/filmroom/writer/run.py

## 6 · What remains

### A case we cannot handle
Your RB in the FLEX against a bench WR gets no call: Film Room only compares two players at the same position.

### What our checks do not establish
How a specific injury changes a player's points. The rule sees only the Questionable tag, one adjustment for every injury: a sore ankle counts the same as a strained hamstring, and nothing marks a player's first game back.

### Next test or change
Test the injury the report names (knee, ankle, hamstring…) and a first-game-back flag the way the rule was tested: screen on 2018–2021, judge once on 2022–2024. Then cross-position FLEX pairs.

Evidence: engine/src/filmroom/backtest/endpoint.py (the Questionable tag) · docs/experiment-log.csv (every injury input tested)
