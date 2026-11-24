# Scope log

The course guide says: "Scope can change. Record what changed and why."
Newest entry first.

## 2026-11-24 — The demo: Receipts in; widgets and the Live Activity if time is left

**Before.** The Nov 9 demo plan: This Week, a player case and a Live Activity
replaying a recorded game, with Receipts as the independent check. On Nov 23
the demo's must-haves were narrowed to This Week with the Player case and its
five detail pages, on real week data, and the League map. Receipts, widgets
and the Live Activity were left for if time was left; the market pages run
on free data, with props from a labeled sample week.

**After (Luis, Nov 24).** Receipts are a must-have again. Widgets and the Live
Activity stay optional.

**Why.** The course asks for a check whose expected result comes from an
independent source. Graded live calls are that check: who outscored whom comes
from the real games, not from Film Room. Week 12 (Nov 25–30) has the first
frozen live calls, so the demo can show at least one or two graded weeks.

**Also Nov 24.** The demo signs in as a demo-only account (no password; the Mac
signs the simulator in), since Sign in with Apple waits on the Developer Program.

## 2026-11-17 — Leagues from Sleeper and Yahoo, not only ESPN

**Before.** ESPN only (Nov 9): ESPN's unofficial API for rosters, scoring,
live points and history; the Yahoo API was out of scope because it needs an
approved developer application.

**After (Luis, Nov 17).** A user can add ESPN, Sleeper and Yahoo leagues.
Each platform's roster, league and matchup data is imported into one common
league model. The calls, signals, backtest and screens stay as they are; the
onboarding flows (round 14) and anything that names ESPN change.

**Why.** Luis and his league mates play on more than one platform, and the
calls don't depend on where the league lives: every call is built from
ESPN's league-wide projections plus the signals, with players mapped across
platforms by DynastyProcess's ID table.

**Open.** Yahoo's API access needs an application, a signed agreement and
Yahoo's approval (Luis applies). Sleeper's API terms allow non-commercial use
only. How users and their leagues are stored is not decided yet.

## 2026-11-09 — Pivot from Regression Radar to Film Room

**Before.** Regression Radar (`docs/proposal.md`, Oct 15, 2026): a local
Streamlit app that predicts season-to-season regression and bounce-back for
fantasy players, compares its calls with betting lines, FantasyPros consensus
and ADP, and scores them on past seasons in a "time machine" demo.

**After.** Film Room (working name): an iPhone app (SwiftUI, widgets, Live
Activity) for Luis's ESPN leagues. It explains weekly start/sit and trade calls
with evidence (role, matchup, betting market, weather, health, league-mate
behavior), gives a verdict only when the signals agree, and grades its own
calls in a Receipts tab. A Python engine computes the signals, freezes calls
before kickoff, grades them after and runs the checks.

**Why.**

- The original scope read as separate features (season radar, market layer,
  weekly mode) rather than one product.
- The season-to-season radar pays off mainly at draft time. The decisions Luis
  faces during the season are weekly lineups and trades.
- Luis sets lineups and follows fantasy news on his phone. A phone app with
  widgets and a Live Activity is what he would actually use, and the course
  asks for a project with personal meaning.
- Research on Nov 9 found no product that puts matchup, market, weather and
  league behavior on the decision with evidence and uncertainty, and ESPN's own
  app has no widgets or Live Activities (`docs/research.md`).

**Carried over.**

- Freeze calls before kickoff and grade them after. This is now the Receipts
  tab and the demo's independent check.
- Market vs. expert comparison, implied team totals and the spread sign check.
- Fantasy points checked against ESPN's posted totals, a leakage alarm in
  backtests, and planted-answer tests on synthetic data.
- A `uv`-managed Python engine with a checksummed data snapshot so the checks
  run offline.

**Dropped or changed.**

- Season-to-season regression radar: dropped for now; may return as a
  draft-season feature.
- ADP: dropped (a draft-time signal).
- Streamlit UI: replaced by the iOS app.
- ESPN unofficial API and cookies: previously rejected; now accepted for
  read-only league access, which rosters, live scoring and league history need.
- Home/away defensive splits and public betting percentages: dropped for lack
  of evidence and data.
- Slot vs. outside splits: deferred. Free target-location splits ship first.

**Demo implications.**

- Working path: the app in the iOS Simulator on a recorded week, showing This
  Week, a player case and a Live Activity replaying a recorded game.
- Staff run the engine and `check` on any machine; the app needs a Mac with
  Xcode for the Simulator.
- Independent checks: Receipts graded against real results; fantasy points
  matched to ESPN's totals.
- Fixtures: recorded ESPN, odds, Kalshi and weather responses.
- Cases it can't handle (candidates): slot vs. outside matchups, players with
  no prop lines, mid-week team changes.
