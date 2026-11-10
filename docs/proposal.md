# Regression Radar — Final Project Proposal

Oct 15, 2026 · @Luis T

**Luis Tapia** · UT EID lmt2897 · luis.tapia@utexas.edu · solo project

Regression Radar is a local app that predicts which fantasy football players will regress or bounce back next season. It sets each call beside the betting market, expert consensus and draft ADP, then scores every call against what actually happened.

## 1. What will you make?

I will build a local web app that flags regression and bounce-back candidates for season-long fantasy football and keeps score of its own calls. Positions are QB, RB, WR, TE, K and D/ST, all scored with ESPN's default PPR settings.

**Intended user.** Me and the other nine managers in my 10-team league, and any season-long player preparing for a draft, a trade or a waiver claim.

**Core workflow.**

1. Pick a cutoff, such as "preseason 2025." The app loads only data available before that date.
2. The radar ranks players by predicted change in PPR points per game and gives the reason for each call: TDs above or below expectation, efficiency far from the player's baseline, a 350+ touch workload, or age.
3. Each player card shows the market and the crowd beside the call: the betting line where one exists, the FantasyPros expert consensus rank, ADP, and the player's record against past lines (for example, how many seasons he went over his rushing-yards line).
4. Reveal the next season. Every card shows what happened, and a scoreboard compares the radar with "same as last year," the experts, ADP and the books.

An in-season mode applies the same idea week to week: kicker and D/ST rankings built from the books' implied team totals, plus rest-of-season sell-high lists.

**Why I care.** Fantasy football is my biggest hobby, and I put together a weekly newspaper for my league. Regression claims ("he can't repeat 15 TDs," "never trade for a back coming off 350 touches") come up every week, and nobody checks them. I also believe the books are often right where the expert consensus is wrong. I want a tool that tests both beliefs against what actually happened.

## 2. What will you show?

The demo makes the radar commit to calls for a past season, then reveals what happened and scores the calls live. It runs from a fresh clone on a committed data snapshot, so it needs no network.

**Live demo (about 6 minutes).**

1. `uv sync && uv run radar demo` starts the app on a frozen, checksummed data snapshot.
2. Set the cutoff to preseason 2024. The board lists regression and bounce-back calls, each with its reason, the market line, the expert rank and ADP.
3. Make moves. The audience picks another season or player. I drag the workload threshold and switch a design setting, such as counting missed games as zero versus scoring per game only, and the scoreboard changes.
4. Reveal 2024. Each card shows the actual result, and the scoreboard compares the radar, "same as last year," the experts, ADP and the books.
5. Show a case it cannot handle: a player who changed teams, such as Saquon Barkley's 2024 move to Philadelphia, or a rookie with no prior NFL season.
6. Show the in-season calls I froze before the games. Starting in week 7 or 8 of the 2026 season, I will commit and push each week's kicker, D/ST and sell-high calls to GitHub before kickoff, so the results cannot benefit from hindsight.

Stretch: a challenge mode where a classmate makes ten calls for 2023 against the radar before the reveal.

**Checks that could expose a wrong result.** The main check is the reveal itself. Next-season results come from the real games, not from my code, and the radar must beat "same as last year" and "shrink toward the position average" by a margin I fix before running the held-out seasons. `radar check` adds four tests:

- **Scoring against an independent source.** PPR totals for a sample of players and team D/STs must match ESPN's posted season totals under default scoring.
- **Leakage alarm.** A deliberately broken time split lets the season being predicted into training. The backtest then looks near-perfect, and this test must fail.
- **Planted answers.** On synthetic seasons where TDs are pure luck, the radar must flag the planted players. On pure noise it must show no skill, and the beat-the-line persistence test must come out near 50%.
- **Market sign check.** A favorite's implied team total must exceed the underdog's, which catches a flipped spread sign.

## 3. How will you direct agents?

I own what the tool claims and how those claims are judged. The coding agent (Claude Code) builds the pipeline and the app, and I accept its work only against evidence from outside its own code.

**Decisions I own.** I record these in `DESIGN.md` before the agent writes code, and I fix the evaluation rules before running the held-out seasons.

- The regression signals and their thresholds (TDs vs. expected, efficiency vs. baseline, workload, age).
- The prediction target: ESPN default PPR points per game, minimum games played, regular-season weeks only.
- How to treat players who miss the following season. This choice changes the measured regression, especially for heavy-workload RBs.
- The evaluation rules: the held-out seasons, the two baselines, the margin that counts as useful, and per-position reporting.
- The market rules: which line counts, whether "beat the line" uses season totals or per-game production, and how strongly records shrink toward 50%.
- The ESPN scoring table, copied from ESPN's settings page with a date.

**Work I give the agent.**

- Data loaders and a snapshot builder that downloads, trims and checksums every source.
- Player matching across nflverse, FantasyPros and the ADP data, with a report of unmatched rows.
- The ESPN PPR scoring engine, including kickers and D/ST.
- Feature computation and the season-by-season backtest.
- The Streamlit app (board, player card, reveal, scoreboard), `radar check`, and the weekly freeze script.

**How I check its output.**

- Expected values come from outside the code: ESPN's posted totals, real next-season results, and answers I plant in synthetic data.
- I break things on purpose (flip the spread sign, open the time split, remove the shrinkage). The tests must fail.
- For every join, I read the unmatched and duplicate counts per source and season, and I hand-check a sample of matched players.
- I measure each design change against the previous version on the same held-out seasons, compared player by player and reported by position.
- I commit at task boundaries and record which work the agent did, as the guide asks.

## 4. Where will you start?

I start from free public data and standard Python libraries. No course homework material, no paid API, and no ESPN login.

**Reused data and code.** Links are under Sources below.

- **nflverse via `nflreadpy`:** player stats, play-by-play, game spreads and totals, and expected fantasy points (`load_ff_opportunity`).
- **FantasyPros expert consensus:** dated snapshots from 2020 to 2025 in the DynastyProcess data repo. I downloaded the archive and confirmed about 1.5 million dated rows.
- **Fantasy Football Calculator ADP API:** PPR ADP for 12-team leagues. I confirmed 2015, 2020 and 2025.
- **Covers / SportsOddsHistory:** team season win totals from 1989 to 2026, and a "Season Props" archive for 2014 to 2026.
- **Libraries:** Polars, scikit-learn and statsmodels, Streamlit, and pytest, managed with `uv`.

**What I build.** The ESPN scoring engine, player matching across sources, the features and backtest, the market comparisons, the app, `radar check`, and the weekly freeze script.

**Main risk: player season-long betting lines.** The Season Props pages load in the browser, and I have not confirmed they hold player yardage lines. Checking that is my first task. If they don't, I will hand-enter lines for the top 60 players per season from archived articles, spot-checked against a second source, or drop to team-level market lines. Two smaller risks:

- **Player matching.** The ADP data has names only, so matching it to nflverse IDs is the likeliest source of silent errors.
- **The radar might not beat the shrink-to-average baseline.** Because I fix the margin in advance, that is still a reportable result.

**Scope.**

| Tier | Scope |
| --- | --- |
| Must | Season-to-season radar for QB, RB, WR and TE; the cutoff, reveal and scoreboard; `radar check`; a measurement of how much K and D/ST scoring carries over from year to year |
| Should | Market layer: books vs. experts vs. ADP, a disagreement index, and beat-the-line records with shrinkage and a persistence test |
| Should | Weekly calls frozen before kickoff, starting in week 7 or 8 |
| Stretch | In-season app mode with weekly K and D/ST rankings from implied totals; challenge mode |
| Fallback | RB and WR only; the cutoff and reveal; one market comparison (ADP vs. expert consensus) using team-level lines only |

I will log every scope change with its date and reason in `SCOPE.md` in the repository.

## Sources and reuse

The last column says what I reuse as is, what I change, and what I build. Data availability was checked on October 14, 2026.

| Source | What I take from it | Reuse, change or build |
| --- | --- | --- |
| [nflreadpy (nflverse)](https://github.com/nflverse/nflreadpy) | Player stats, play-by-play, expected fantasy points | Reuse as a library |
| [nflverse schedules dictionary](https://cran.nics.utk.edu/cran/web/packages/nflreadr/vignettes/dictionary_schedules.html) | Game spread, total and moneyline fields | Reuse the data; build implied team totals |
| [DynastyProcess data](https://github.com/dynastyprocess/data) (`files/db_fpecr.csv.gz`) | FantasyPros expert consensus snapshots, 2020–2025 | Reuse the data; trim to preseason redraft ranks |
| [Fantasy Football Calculator ADP API](https://fantasyfootballcalculator.com/api/v1/adp/ppr?teams=12&year=2025) | PPR ADP for 12-team leagues | Reuse the data; build name-to-ID matching |
| [Covers / SportsOddsHistory](https://www.covers.com/sportsoddshistory/nfl-odds) | Team win totals; season props if they include player lines | Reuse the data; hand-entry fallback |
| ESPN league settings page | Default PPR scoring for every position | Copy into the repo with a date; build the scoring engine |
| [Streamlit](https://streamlit.io), [Polars](https://pola.rs), [scikit-learn](https://scikit-learn.org), [statsmodels](https://www.statsmodels.org), [pytest](https://pytest.org), [uv](https://docs.astral.sh/uv/) | App, data frames, models, tests, environment | Reuse as libraries |
| Regression Radar (this project) | Scoring engine, player matching, features, backtest, market comparisons, app, checks, weekly freeze | Build |
