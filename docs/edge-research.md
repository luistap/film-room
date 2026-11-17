# Edge research: where the apps' projections leave value (Nov 17, 2026)

What could make Film Room's start/sit calls beat ESPN's projection (and
Yahoo's, Sleeper's and FantasyPros'), and how to measure it honestly. It
builds on `docs/research.md` (baseline, signal tests) and `DESIGN.md`
(Signals, Evaluation) and doesn't repeat them.

**The score.** On close calls (same position and week, both projected 5+,
under 3 points apart), take the pairs where our pick and ESPN's higher
projection disagree. Our pick must be right more than 50% of the time, with
the 95% interval (resampling weeks) above 50%, on held-out 2025. We tune on
2018–2024, fitting on 2018–2021 and checking on 2022–2024. 2026 weeks 1–9
are a second check.

**Labels on every claim.**

- **Measured**: computed from this repo's data. "Harness" means
  `filmroom backtest explore`, already in `docs/research.md`. "Quick check"
  means a scratch script run for this note on 2018–2024 only. Those scripts
  are not in the harness yet; the appendix describes them so they can be
  rebuilt there. "Checked" means a data source was confirmed on Nov 17 with
  a direct request (status code, field or timestamp).
- **Reported**: a cited source says so; not re-checked here.
- **Estimate**: our reasoning, with no data behind it yet.

**Already in progress elsewhere** (in `backtest/explore_more.py` as of
Nov 17), and covered only briefly here:

- Open-Meteo forecast wind, precipitation and temperature;
- play-by-play pace, pass rate over expected and red-zone share;
- expected fantasy points (xFP) and "luck";
- Sleeper's projections;
- ESPN + FantasyPros + Sleeper blends.

Nothing here touched 2025 or 2026.

## Ranked summary

| # | Candidate | Evidence | Data, cost, history | Expected effect | Priority / next step |
|---|---|---|---|---|---|
| 1 | **Evaluation plan before more tests:** pre-register the 2025 run, plan power, enforce the pair lock | Measured: a QB-only rule gives about 520 disagreements a season with a design effect of about 2, so **power is about 47% if the true rate is 56%** (§3.7). Each player-week sits in a median of 25 close pairs. | None | Decides whether a real edge can pass the bar at all | **P1, now.** One pooled primary endpoint, refit on 2018–2024, a frozen config, an experiment log (§3.6). |
| 2 | **D/ST: opponent's implied total** | Measured, quick check: ESPN's D/ST miss is **−0.54 pts per opponent implied point** (−0.63 to −0.43), negative in all 7 seasons. Nudged ESPN wins **55.2% of 2,207 D/ST disagreements** on 2022–24 (51.9–58.8). | nflverse closing lines (have); free; 1999+ | Clears the bar on the check seasons; about +2–5 points of win rate on D/ST disagreements | **P1.** Add D/ST to `explore.py`; try opponent sack and turnover rates on top. |
| 3 | **Injury report:** questionable tag, practice participation | Measured, quick check: ESPN over-projects players who play while Questionable by **1.0 (RB) to 2.2 (QB) pts**, every interval excluding 0. RB/WR/TE close calls: 52.7% of 3,723 (49.5–55.8). QB: 61.7% of 141. | nflverse injuries (have); free; 2009+; one row per player-week | Small on its own; useful inside a combined rule | **P1.** Into the harness; add first game back and teammates' tags. |
| 4 | **Other apps' numbers as inputs** (blends, stacking) | Reported: averages beat single sources in 63% of position-seasons of weekly comparisons ([FFA](https://fantasyfootballanalytics.net/which-dfs-projections-are-most-accurate)). Measured (harness): FantasyPros ties ESPN on close calls. | FantasyPros ranks (have; Friday scrapes). **fantasypros.com serves past weekly ranks frozen about Sunday 12:58 ET, 2018+** (checked). Sleeper (in progress). | +1–2 points on disagreements (estimate) | **P1, in progress.** Swap in FantasyPros' Sunday snapshot; check each week's timestamp. |
| 5 | **Pick by chance of outscoring, not by mean** (distributional) | Measured: residual skew is about 1.0 for RB/WR/TE and 0.25 for QB; medians sit 1.3–1.8 pts below means. Quick check on flex pairs: no significant gain from position offsets (52.1%, 49.8–54.5). | Free (residual history) | Small alone; needed so conviction levels rank in order | **P2.** Build P(A>B) from conditional residual quantiles (§3.4). |
| 6 | **Role change:** snap share trend, route participation, TPRR | Reported: snap share predicts next-4-week PPR beyond scoring (partial r WR +0.17, RB +0.20; [GWTTKB](https://www.gwttkb.com/research/what-actually-predicts-fantasy-football.html)). Untested against ESPN. | Snaps free in-season (2012+). Routes free only after the season (nflverse participation through 2025; 2026 file 404, checked). Live routes are paid. | Unknown; plausible for TE and RB | **P2.** Backtest on free data first; buy live routes only if it passes. |
| 7 | xFP/luck, pace, PROE, red zone, forecast wind, Sleeper | (in progress) | free | n/a | In progress. |
| 8 | **Player props, anytime-TD odds** | Reported: market-implied PPR beats a trailing 5-game average (MAE 4.96 vs 5.54; GWTTKB). Roughly ties experts (4.76 vs 4.84 MAE, 13 weeks; [Parlay Savant](https://www.parlaysavant.com/insights/can-vegas-betting-lines-beat-the-best-fantasy-rankings)). | Odds API month, $59; props from May 2023 | Likely largest on TDs; tuning sample is thin (2023–24) | **P2, paid.** Buy together with lines at the lock (#9). |
| 9 | Game lines at the lock, line movement | Estimate: ESPN may lag late moves. No study found. | Odds API spreads and totals from Jun 2020 (about 5K credits); AusSportsBetting xlsx (free, browser download) | Small | P3. Also removes the 60-minute closing-line allowance. |
| 10 | Absences on the other side: opposing defenders, own OL | No study found (estimate) | Free: weekly rosters (inactives at T−90), snaps | Small; QB, TE | P3 |
| 11 | QB change (backup starts) | Reported, mixed: pass catchers −1% overall, −21% for one team ([Fantasy Points](https://fantasypoints.com/nfl/articles/2023/injury-impact-review-qb)) | Free (pbp, rosters, depth charts) | Event-sized, rare | P3 |
| 12 | Kickers: line, wind, dome, altitude | Measured (harness): K 53.0% (49.5–56.5). Reported: altitude helps and wind, cold and rain hurt FG odds ([Clark et al. 2013](https://sloansportsconference.com/research-papers/going-for-three)). | Free | Small | P3, after forecast wind lands |
| 13 | Multi-source projection archive (Yahoo, CBS, NFL, numberFire, FFToday) | Reported: FFA Insider holds weekly projections by source from 2015 ([FFA FAQ](https://fantasyfootballanalytics.net/about-the-site/faq)) | Paid; price not published | Benchmarks against "the apps"; stacking gain small | P3, paid |
| 14 | Coverage scheme (man/zone), CB matchups | Reported weak: man-coverage splits don't persist (WR split-half 0.08; GWTTKB). QB split-half about 0 ([PFF](https://www.pff.com/news/nfl-pff-data-study-passing-performance-against-man-and-zone-coverage)). | Paid live; free after the season | About 0 | P4 |
| 15 | Pass rush / OL matchups | Reported weak: pressure rate partial r −0.010 (GWTTKB). Pass-block grade vs QB fantasy r about 0.15 ([DraftSharks](https://www.draftsharks.com/article/offensive-line-performance-fantasy-production)). | Paid or ESPN pages | About 0 beyond the line | P4 |
| 16 | Rest, travel, TNF, altitude (non-K), surface, coaching changes | Reported: TNF scoring −0.2 pts a game ([FanDuel Research](https://www.fanduel.com/research/thursday-night-football-nfl-betting-trends-historical-spread-over-under-analysis)). Game-level effects are priced into lines. | Free | About 0 beyond the line | P4 |
| 17 | Flex calibration (constant per-position offsets) | Measured, quick check: mean offsets 49.4% of 4,652 disagreements (no gain) | Free | None as constants | P4, folded into #5 |
| 18 | Crowd and market odds-and-ends: ESPN % started, Sleeper trending, Kalshi, DFS salaries | No history: RotoGuru DK/FD salaries stop after 2021 (checked); start % isn't archived | Forward-collect only | Unknown | P4. Add to the snapshot job. |

Three facts frame everything below:

1. **ESPN is near the noise floor on close calls.** On 286,711 RB/WR/TE
   close pairs in 2018–2024, ESPN is right 56.8% of the time. Suppose ESPN's
   number were each player's true mean, with normal noise of the size we
   measure. It would then be right 55.6% of the time. Most of what's left is
   noise that no projection can remove. The realistic target is a few points
   on the pairs where we disagree, not a higher overall close-call rate.
   *Measured, quick check.*
2. **Power is the binding constraint, not ideas.** A QB-only rule is close
   to a coin flip to clear the 2025 bar even if it is real (§3.7). Pooling
   the signals that pass (QB line, D/ST, injuries) into one pre-registered
   endpoint raises power to about 0.9 if the pooled rate is 54.5%.
   *Estimate.*
3. **Within a position, only signals that vary across players can change a
   pick.** Any monotone recalibration of ESPN (shrinking high projections,
   adding a constant) leaves every same-position pick unchanged. Calibration
   matters only for flex pairs and for stated probabilities. *By
   construction.*

## Checked by the main session (Nov 17)

- **D/ST reproduced independently.** ESPN team IDs were mapped to nflverse
  teams; 3,710 of 3,716 D/ST player-weeks matched.
  - Slope −0.543 (−0.630 to −0.427), negative in every season 2018–2024
    (−0.32 to −0.68).
  - Under the standard pair rule (both projected 5+): 54.5% of 1,230
    disagreements (50.0–59.1).
  - This note's 55.2% used 3+, which keeps more D/ST pairs. The edge is real
    but borderline under the 5+ rule, so the D/ST pair rule needs a decision.
- **Pair-lock sensitivity (§3.8 item 1).** The main results rerun on pairs
  whose two players share a lock, where no timing mismatch is possible:

  | Result | Share of pairs | Right | 95% CI |
  |---|---|---|---|
  | QB line nudge | 29% | 61.4% of 490 | 56.1–66.1 |
  | Three-app average vs ESPN | 34% | 54.4% of 2,865 | 51.8–56.9 |
  | Three-app average vs FantasyPros | 34% | 52.4% of 2,424 | 50.0–54.8 |

  The timing mismatch doesn't inflate these. It could still matter for
  signals built on inactives.
- Section 1.5's "in progress" items finished the same day. Results are in
  `docs/research.md`, "Free-data signal tests, second batch".

## 1. Edge sources

Each entry gives the evidence, the data (point-in-time status, cost, history,
format and terms), the test in our harness, the expected effect and a
priority. "Nudge test" means the `explore.py` recipe:

1. regress ESPN's miss on the feature, holding the projection fixed;
2. fit the slope on 2018–2021;
3. nudge ESPN by it;
4. judge the nudged projection on 2022–2024 close-pair disagreements.

### 1.1 D/ST: opponent implied total [P1]

- **Evidence.** *Measured (quick check)* on 3,678 ESPN D/ST player-weeks,
  2018–2024, with closing lines from nflverse:
  - Actual D/ST points fall 0.60 per point of the opponent's implied total.
  - Holding ESPN's projection fixed, ESPN's miss falls 0.54 per point
    (−0.63 to −0.43). By season the slope runs −0.32 to −0.68, and every
    season's interval excludes 0.
  - ESPN projects 7.7 against opponents implied under 17 points; they scored
    10.1 (n=270). Against opponents implied at 26+, ESPN projects 3.8; they
    scored 2.5 (n=788).
  - ESPN's own projection adds little beyond the line: its slope on the miss
    is −0.82.
  - Nudge test, weight −0.54 fit on 2018–2021, on 2022–2024 D/ST pairs (both
    projected 3+, gap < 3): ESPN is right on 58.6% of 17,361 pairs. The
    nudged pick is right on **55.2% of 2,207 disagreements (95% CI
    51.9–58.8)**. Picking by the lower opponent implied total alone beats
    ESPN overall (60.1% vs 58.8%).
  - *Reported:* D/ST DFS points correlate −0.30 with the opponent implied
    total ([4for4](https://www.4for4.com/2021/preseason/nfl-dfs-playbook-defense-and-special-teams-strategy-guide)).
    Sacks correlate +0.58 to +0.69 with D/ST scoring, an outcome rather than
    a pre-game input ([DraftSharks](https://www.draftsharks.com/article/2022-team-defense-strategy-guide)).
    D/ST is more predictable than K
    ([Subvertadown](https://subvertadown.com/article/final-accuracy-report-2025)).
- **Data.** nflverse closing spread and total, stamped at kickoff, used
  through the existing 60-minute allowance. Free. The 2022+ check seasons
  are unaffected by one gap: "Washington D/ST" in 2020–21 didn't map in the
  quick check.
- **Test.**
  1. Add D/ST to `player_frame`. ESPN lists each D/ST by team name
     ("Bears D/ST"); map nicknames to nflverse teams (Raiders = OAK before
     2020; Washington's 2020–21 name).
  2. Feature: the opponent's implied total, plus the spread.
  3. Second step: the opponent's sack rate and turnover rate from earlier
     games (pbp, through the game-clock guard), and dome or forecast wind.
  4. Grade on D/ST pairs. Decide the minimum projection: D/ST projections
     cluster at 3–8, so 5+ throws away most pairs.
- **Expected effect.** 54–56% on D/ST disagreements, about 700 a season.
  *Estimate, from the check seasons.*
- **Why ESPN misses it.** Unknown. ESPN's D/ST number may lean on season
  form more than on the week's opponent. *Estimate.*

### 1.2 Injury report: questionable tag and practice participation [P1]

- **Evidence.** *Measured (quick check)*, 2018–2024, players projected 5+
  who played. Final game status comes from nflverse injuries (stamped
  kickoff − 24 h) and joins through weekly rosters (97.7% matched).
  - Players listed Questionable who played: QB 96, RB 368, WR 726, TE 197.
  - ESPN's miss for a Questionable tag, holding the projection fixed: QB
    −2.17 (−4.10 to −0.58), RB −0.97 (−1.75 to −0.33), WR −1.74 (−2.26 to
    −1.22), TE −1.35 (−2.27 to −0.44).
  - Being on the report at all costs RB −0.72, WR −0.92 and TE −0.85 (all
    exclude 0); QB −0.37 (includes 0).
  - Limited practice adds nothing clear beyond the tag.
  - Nudge test on 2022–2024: RB/WR/TE 52.7% of 3,723 disagreements
    (49.5–55.8), +0.61 points per disagreement. QB 61.7% of 141 (51.1–74.2).
  - *Reported:* players listed Q or D score 18.6% below their healthy average
    (QB −8%, RB −16%, WR −22%, TE −18%; 1,048 cases, 2017–21). Calf strains
    and MCL sprains cost 33–54% in the first week back
    ([4for4 Injury Index](https://www.4for4.com/2022/preseason/4for4-fantasy-football-injury-index-how-do-injuries-affect-player-performance)).
    That baseline is the healthy average, not a projection; our check is the
    part ESPN doesn't price. A peer-reviewed study found a −0.5 PPG decline
    the season after time-loss injuries
    ([PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC12804431)).
- **Data.** nflverse injuries: one row per player-week, the final practice
  status (DNP, limited or full) and the game status (*measured*). The
  Wednesday-to-Friday trajectory isn't kept, so collect it forward (§5).
  Free, 2009+, in-season.
- **Test.**
  1. Features: Q tag; on the report; last practice DNP or limited; first
     game after missing one or more games (no snaps last team game); share
     of the injury types 4for4 flags (hamstring, calf, knee, ankle).
  2. Teammate-side feature: the target or carry share of teammates who are
     Questionable but active, the partial version of vacated volume.
  3. Run the nudge test by position, then inside the combined rule.
- **Expected effect.** 52–54% on RB/WR/TE disagreements. Valuable mostly
  because it adds disagreements to the pooled endpoint. *Estimate.*

### 1.3 Other apps' numbers as inputs [P1, in progress]

- **Evidence.**
  - *Reported:* in FFA's weekly study (2015–2025), the equal-weight average
    beat individual sources in 63% of head-to-head comparisons. Differences
    between sources are 1–3% of MAE
    ([FFA weekly](https://fantasyfootballanalytics.net/which-dfs-projections-are-most-accurate)).
  - *Reported:* equal weights do as well as fitted weights because source
    accuracy doesn't persist from year to year
    ([FFA seasonal](https://fantasyfootballanalytics.net/2026/08/we-analyzed-12-seasons-of-fantasy-football-projections-heres-what-we-found.html)).
    This is the forecast-combination puzzle
    ([Smith & Wallis 2009](https://doi.org/10.1111/j.1468-0084.2008.00541.x);
    [Clemen 1989](https://doi.org/10.1016/0169-2070(89)90012-5)).
  - *Reported:* averaging helps only as much as sources bracket the truth.
    Sources that copy each other add little
    ([Petersen, ch. 26](https://isaactpetersen.github.io/Fantasy-Football-Analytics-Textbook/decision-making.html)).
  - *Measured (harness):* FantasyPros ties ESPN on close calls (51.1% of
    32,088 RB/WR/TE disagreements).
- **New data point.** *Checked Nov 17:* fantasypros.com serves past weekly
  rankings by `?year=&week=`. For PPR WR week 5:

  | Season | Experts | Last updated (ET) |
  |---|---|---|
  | 2018 | 27 | Sun 12:58 |
  | 2020 | 34 | Wed after the games |
  | 2022 | 42 | Sun 12:59 |
  | 2024 | 43 | Sun 12:59 |
  | 2025 | 43 | Sun 12:59 |

  Each expert has an update stamp.
  - This matches FantasyPros' own accuracy snapshots, taken at the Thursday
    kickoff and the Sunday 1 PM kickoff
    ([methodology](https://fantasypros.com/about/faq/football-inseason-accuracy-methodology)).
  - It is a later, stronger baseline than the Friday DynastyProcess scrapes.
    A 12:58 PM ET stamp is 58 minutes after the 1 PM lock, within the same
    allowance ESPN's kickoff stamp uses.
  - Weeks updated after the games, like 2020 week 5, must be dropped by
    their stamp.
  - robots.txt allows the rankings pages (crawl-delay 5) and disallows
    `/api/` and `/json/`. Read the terms of service before bulk use (Luis read them Nov 17:
    they allow it).
  - The ffverse `ffpros` package scrapes these pages
    ([ffsimulator](https://rdrr.io/github/ffverse/ffsimulator/man/fp_rankings_history_week.html)).
- **Test.** Already in `explore_more.py`, which maps ranks to points and
  blends ESPN, FantasyPros and Sleeper. Additions:
  1. Use the Sunday archive with per-week stamp checks.
  2. Treat agreement between sources as conviction: when ESPN and the
     consensus agree, abstain; act only where they split.
  3. Try a selected-expert consensus: the experts who were most accurate in
     earlier seasons, chosen before the check season.
- **Expected effect.** 51–53% on disagreements. *Estimate:* ESPN and
  FantasyPros are highly correlated.

### 1.4 Role change: snaps, routes, targets [P2]

- **Evidence.**
  - *Reported:* controlling for the player's current scoring, these predict
    next-4-week PPR: WR target share +0.22, WR snap share +0.17, TE target
    share +0.34, RB snap share +0.20. Receiving TDs and yards per target
    predict a fade (−0.11 to −0.18)
    ([GWTTKB](https://www.gwttkb.com/research/what-actually-predicts-fantasy-football.html);
    vendor analysis, 2021–25, with a replication bar).
  - *Reported:* TPRR is sticky year to year (r about 0.65; Fantasy Points via
    [SportsLine](https://www.sportsline.com/insiders/fantasy-football-2022-how-targets-per-route-run-can-help-identify-potential-breakouts-in-the-passing-game/)).
  - *Reported:* after a production shock, prices react about r=0.41 in the
    first week, then 0.16 and 0.08
    ([GWTTKB](https://www.gwttkb.com/research/what-actually-predicts-fantasy-football.html)).
    If ESPN's projection reacts the same way, a role change shows up in
    ESPN's miss for two or three weeks. *Estimate.*
  - Nothing found tests these against ESPN's weekly projection.
- **Data.**
  - nflverse snap counts: free, in-season, next day, 2012+.
  - nflverse participation (`offense_players` per play): route participation
    can be built as the share of team dropbacks with the player on the field
    (2025 file checked). It is published only after the season: the 2026 file
    returns 404 (*checked*). Fine for backtests, not for live calls.
  - Live routes need a paid source (§5).
- **Test.**
  1. Features: last-game snap share minus the mean of the prior three
     (shrunk); route participation and its trend (backtest only); TPRR
     shrunk toward the position's prior (beta-binomial).
  2. Run the nudge test by position, and on its own for TE and RB, where
     snaps and routes diverge most.
  3. If routes beat snaps on 2022–2024, a live routes source is worth
     buying.
- **Expected effect.** Unknown. The best case is TE and RB role changes
  that ESPN catches a week late. *Estimate.*

### 1.5 Already in progress: xFP and luck, pace, PROE, red zone, forecast weather, Sleeper

Two pointers only:

- **ffopportunity's xFP model was trained on 2006–2020 plays**
  ([ffopportunity](https://ffopportunity.ffverse.com/)), so its 2018–2020
  values are in-sample. `explore_more.py` already notes this.
- **Weather history.** Open-Meteo's Historical Forecast API stitches the
  first hours of each run: HRRR from 2018-01-01, ECMWF IFS 9 km from 2017.
  Its Previous Runs API gives fixed leads: JMA from 2018, GFS from 2021-03
  ([Open-Meteo](https://open-meteo.com/en/docs/historical-forecast-api)).
  HRRR's hourly runs give a forecast about 1–2 hours old at the lock, closer
  to the T−60 decision than the T−18 h JMA run `explore_more` uses.
  Retractable roofs stay game-time.

### 1.6 Player props and anytime-TD odds [P2, paid]

- **Evidence.**
  - *Reported:* consensus closing props turned into implied PPR beat the
    player's trailing 5-game average at every position (MAE 4.96 vs 5.54;
    about 7,000 player-weeks). Teams beat their implied totals 51–53% of
    the time ([GWTTKB](https://www.gwttkb.com/research/what-actually-predicts-fantasy-football.html)).
  - *Reported:* a 13-week 2025 head-to-head against expert rankings came out
    MAE 4.76 vs 4.84 and tied on start/sit
    ([Parlay Savant](https://www.parlaysavant.com/insights/can-vegas-betting-lines-beat-the-best-fantasy-rankings)).
  - *Reported:* betting odds and prediction markets beat expert tipsters on
    accuracy in soccer
    ([Spann & Skiera 2009](https://doi.org/10.1002/for.1091)).
  - No academic study of NFL prop efficiency turned up.
  - *Estimate:* TDs carry most of the weekly variance and are where ESPN is
    weakest (xFP "luck" is being tested in `explore_more`). The
    anytime-TD price is the market's most direct read on TD probability.
- **Data.** The Odds API historical event odds (*reported*,
  [docs](https://the-odds-api.com/historical-odds-data/)):
  - props from 2023-05-03, 5-minute snapshots;
  - 10 credits per market per region per event;
  - the Nov 10 rule (8 markets at T−60) is about 70K credits, inside one
    $59 month;
  - terms allow storage (`docs/research.md`).
- **Test.**
  1. Convert: de-vig with power or Shin. Anytime TD → λ = −ln(1 − p),
     rescaled to the team's implied TDs. Yardage lines are medians, so
     convert to means with position-specific mean/median ratios measured on
     nflverse yards. Receptions likewise.
  2. Score with Luis's scoring (INT −2).
  3. Don't fit weights: 2023 is too short to fit and check. Pre-specify a
     50/50 blend with ESPN (or a 0.5 nudge toward the market). Run it on
     2023–2024 as a single dev look, then 2025.
- **Expected effect.** 52–55% on disagreements, mostly WR/TE/RB TD
  spots. *Estimate.*

### 1.7 Game lines at the lock and line movement [P3]

- **Evidence.**
  - None found that line movement predicts beyond the closing line; closing
    lines are the efficient benchmark.
  - The question for us is different: does ESPN's projection reflect lines
    set after ESPN last refreshed? The harness finding that ESPN under-reacts
    to the implied total for QBs suggests it may not fully.
  - *Reported:* implied totals mean-revert season to season (r −0.37), and
    offenses whose implied totals rose 2.5+ points lost about 1.1 PPG the next
    month ([GWTTKB](https://www.gwttkb.com/research/what-actually-predicts-fantasy-football.html)).
- **Data.**
  - The Odds API featured markets (spreads, totals) from 2020-06-06, 10
    credits per market per region per snapshot for all games
    ([docs](https://the-odds-api.com/historical-odds-data/)). Two snapshots
    a week (Tuesday and the Sunday lock) for 2020–2026 is about 230 calls ×
    20 credits ≈ 5K credits. *Estimate.*
  - Free alternatives: the AusSportsBetting NFL xlsx with opening and closing
    lines (*reported* via
    [an R package's docs](https://rdrr.io/github/Habet/CSE270/src/R/nfl.R);
    our automated fetch got 403; download in a browser:
    [page](https://www.aussportsbetting.com/data/historical-nfl-results-and-odds-data/)).
    The Princeton DSS odds database, 2009–2023, has opens and closes
    ([catalog](https://dss.princeton.edu/catalog/resource6741)); access
    terms unverified.
- **Test.** Two parts:
  1. Replace the closing line with the line at the lock, which removes the
     60-minute allowance.
  2. Feature: implied total at the lock minus Tuesday's. Check ESPN's miss
     slope on it.
- **Expected effect.** Small. The value is mostly a cleaner stamp on the QB
  and D/ST signals. *Estimate.*

### 1.8 Absences on the other side: opposing defenders and own OL [P3]

- **Evidence.**
  - No study found.
  - *Reported:* WR fantasy points per target drop from 1.74 to 1.45 against
    top-25-graded corners
    ([PFF](https://www.pff.com/news/fantasy-football-the-effect-of-opposing-cornerbacks-on-a-receivers-fantasy-stats)),
    so losing a top corner should matter somewhat.
  - *Estimate:* ESPN adjusts for a player's own teammates' absences (vacated
    volume measured ≈ 0 in the harness) more reliably than for the
    opponent's. Lines move on QB news, much less on CB or OL news.
- **Data.** Free:
  - nflverse weekly rosters (inactives, stamped T−90);
  - snap counts to weight each absentee (last 3 games' defensive or offensive
    snap share);
  - positions from rosters.
- **Test.** Features:
  - opposing DB snap share absent → WR/TE;
  - opposing front-seven snap share absent → RB/QB;
  - own OL snap share absent → QB, RB.

  Then the nudge test.
- **Expected effect.** Small; maybe QB and TE. *Estimate.*

### 1.9 QB changes [P3]

- **Evidence.**
  - *Reported, mixed:* across 12 teams in 2023, pass catchers changed about
    −1% without their starter; one team dropped 21%; backfields rose about
    14% ([Fantasy Points](https://fantasypoints.com/nfl/articles/2023/injury-impact-review-qb)).
  - Lines move on QB changes, and ESPN re-projects.
- **Data.** Free:
  - pbp (the QB with the most dropbacks in the team's last game);
  - weekly rosters (that QB inactive at T−90);
  - depth charts, timestamped (`dt`) from 2025
    ([dictionary](https://cloud.r-project.org/web/packages/nflreadr/vignettes/dictionary_depth_charts.html)).
- **Test.** Flag "last game's QB is out". Check ESPN's miss for teammates by
  position, and the interaction with the backup's prior target concentration.
- **Expected effect.** Rare events, about 15–30 team-weeks a season. Probably
  priced. *Estimate.*

### 1.10 Kickers [P3]

- **Evidence.**
  - *Measured (harness):* the implied total and spread nudge gives K 53.0%
    (49.5–56.5); wind with it 53.4%.
  - *Reported:* in field-goal success models, altitude and artificial turf
    raise make odds; cold, wind and precipitation lower them
    ([Clark, Johnson & Stimpson 2013](https://sloansportsconference.com/research-papers/going-for-three)).
  - *Reported:* kicker scoring is the least predictable fantasy position
    ([Subvertadown](https://subvertadown.com/article/final-accuracy-report-2025)).
  - *Measured, quick check:* ESPN's K residual SD is 4.5 points.
- **Data.** Free: lines, forecasts (in progress), our stadium table (altitude
  is in the Proposed table in `DESIGN.md`).
- **Test.** Add Denver home, dome, forecast wind and temperature, and the
  spread (ESPN under-reacts by +0.06 per point favored, *measured*). Use K
  pairs.
- **Expected effect.** 52–54%. *Estimate.*

### 1.11 Coverage scheme and CB matchups [P4]

- **Evidence.** *Reported:*
  - a receiver's man-coverage advantage doesn't persist from one half of the
    sample to the other (WR +0.08, TE −0.13, QB −0.42; GWTTKB);
  - QB man-vs-zone split-half correlation is about 0
    ([PFF](https://www.pff.com/news/nfl-pff-data-study-passing-performance-against-man-and-zone-coverage));
  - a defense's man rate has partial r −0.04 to +0.04, and opponent PPR
    allowed is the only matchup survivor (+0.02 to +0.08; GWTTKB);
  - against that, success rate vs man correlates better with future scoring
    than vs zone ([Reception Perception](https://receptionperception.com/assessing-the-effect-of-reception-perception-success-rates-and-alignment-on-statistical-production/)),
    but that is a talent signal, not a weekly matchup.
- **Data.**
  - Backtests: free post-season participation (`defense_man_zone_type`,
    `defense_coverage_type`;
    [dictionary](https://nflreadr.nflverse.com/articles/dictionary_participation.html)).
  - Live: paid (Fantasy Points Data, PFF).
- **Test.** Only if cheap. The harness matchup test (points allowed, shrunk)
  already shows no gain.
- **Expected effect.** About 0.
- **Tested Nov 17 (evening), `filmroom backtest coverage --check`.**
  - None beat ESPN: man/zone fit, route fit and location fit; WR vs
    man-heavy defenses (49.7% of 3,512 disagreements); RB location (46.3%).
  - The defense's route and location allowances don't persist half to half
    (r = 0.02).
  - Man rate does (0.76), and so does a receiver's man/zone target-share
    tilt (0.32).
  - Details in `docs/research.md`.

### 1.12 Pass rush and OL matchups [P4]

- **Evidence.** *Reported:*
  - pressure rate has partial r −0.010 (GWTTKB);
  - PFF pass-block grade vs QB fantasy points r about 0.15, near zero for WR
    ([DraftSharks](https://www.draftsharks.com/article/offensive-line-performance-fantasy-production)).
  - Pressure is largely QB-driven and already in the line.
- **Data.** Free in pbp and PFR advanced stats (2018+; *checked* the files
  exist); ESPN win rates on ESPN pages.
- **Expected effect.** About 0 beyond the line, except as a D/ST input
  (§1.1).

### 1.13 Rest, travel, TNF, altitude, surface [P4]

- **Evidence.** *Reported:*
  - TNF games score about 0.2 points less ([FanDuel Research](https://www.fanduel.com/research/thursday-night-football-nfl-betting-trends-historical-spread-over-under-analysis));
  - West Coast teams covered 66% in night games, 1970–2011, with nothing in
    day games ([AASM summary of Smith et al.](https://aasm.org/circadian-timing-may-give-edge-to-west-coast-nfl-teams-in-night-games/));
  - no usable scoring evidence on turf vs grass, only injury rates.
- **Reasoning.** All of these act on the game, so the spread and total
  already carry them. Our tests found the line's information mostly priced
  for RB/WR/TE. *Estimate.*
- **Priority.** Skip, except altitude for K (§1.10).

### 1.14 Coaching and play-caller changes [P4]

- Rare (a few per season), hard to stamp, and partly visible in pace and
  PROE (in progress).
- Log them as events for the Player case's "why" text. Don't test.

### 1.15 Crowd and market odds-and-ends [P4, forward-collect]

- **ESPN % started and % owned, Sleeper trending adds.**
  - A crowd signal, but no archive exists, and no study tests start % against
    points (search found only descriptive pieces).
  - Snapshot both forward with `filmroom tick`; usable for 2027.
- **Kalshi fantasy-point markets.** History only from launch (2025+); thin
  outside primetime (`docs/research.md`). A 2026 forward check at most.
- **DFS salaries.** RotoGuru serves DK and FD salaries with points for
  2018–2021, and nothing for 2022–2026 (*checked*). That misses the check
  seasons. Skip.

## 2. Competing projections

| Source | How it's built | Weekly accuracy | Known systematic misses | Archive for backtests |
|---|---|---|---|---|
| ESPN | Mike Clay's projections: "a mixture of statistical calculations and subjective inputs"; Clay says they are not automated (*reported*: [ESPN, 2022](https://africa.espn.com/fantasy/football/insider/story/_/id/33621386/mike-clay-learned-doing-2022-fantasy-football-projections), quoted in [Jayanti 2026](https://wsb.wharton.upenn.edu/wp-content/uploads/2026/05/Beyond-the-Expert_-An-Algorithmic-Approach-to-Correcting-Expert-Bias-in-Fantasy-Football-Projections_Jayanti.pdf)). Updated through Sunday; ruled-out players go to 0 (*measured*, forward check). | Close calls 56–57% every season (*measured*). FFA weekly MAE 2015–25: QB 6.38 (worst of 6 shown), RB 5.23, WR 5.05, TE 3.85 (best) (*reported*, [FFA](https://fantasyfootballanalytics.net/which-dfs-projections-are-most-accurate)). Recent TE consistency is the worst (CV 35.5%). | *Measured:* under-reacts to the line for QBs (+0.45 per implied point); over-projects low-total games; **D/ST under-reacts to the opponent's total (−0.54 per point)**; over-projects Questionable players who play (−1 to −2 pts); right skew (41% beat their projection). | **Yes.** Default PPR league, 2018–2026, every player, final projection only; no hindsight rewrite found (*measured*). |
| FantasyPros | ECR: a consensus of 27–43 experts' weekly ranks (*checked*). Consensus projections average a variable number of sources, e.g. "Consensus of 4 Sources" (*reported*). | FFA weekly MAE: QB 6.20 (best over 2015–25), WR 4.95 (4.84 in 2023–25, best) (*reported*). Ties ESPN on close calls (*measured*). | Ranks, not points, so a rank-to-points mapping is needed. | DynastyProcess scrapes, 2020+ (have). **fantasypros.com by year and week, 2018+, frozen at Sunday 1 PM ET; some weeks updated after games** (*checked*). |
| Yahoo | A consensus of FTN, THE BLITZ (Derek Carty), the BAKER Prediction Engine and RotoWire; Plus subscribers pick one, with weekly floor and ceiling ([Yahoo help](https://help.yahoo.com/kb/SLN37135.html), *reported*). | Not published. FFA excluded Yahoo (only 4 seasons of data). | Unknown | No public archive. The Yahoo API needs a reviewed app (out of scope). FFA has about 4 seasons (*reported*). |
| Sleeper | RotoWire-based projections in the API (`docs/handoff.md`). | Unknown (in progress) | Archive rows were modified after games (2022+), so suspect a leak until a live snapshot shows the archive isn't rewritten (`explore_more.py`). | API by season and week: 200 for 2022 week 5 (*checked*). |
| NFL.com | Folded into ESPN for 2026: NFL Fantasy sold to ESPN; leagues import into ESPN (*reported*: [Cord Cutters News](https://cordcuttersnews.com/the-nfl-is-phasing-out-its-fantasy-app-and-handing-fantasy-football-to-espn-heres-what-players-need-to-know/), [SVG](https://www.sportsvideo.org/2026/02/01/expansive-espn-nfl-deal-approved-by-regulators/)). | FFA: NFL best at seasonal QB in 2023–25 | n/a | `api.fantasy.nfl.com` projections return 404 (*checked*). FFA history only. |
| numberFire (FanDuel Research) | Model-based | FFA weekly: WR 4.95; best RB in 2025 (5.27); best WR and TE R² (*reported*) | n/a | FFA history only |
| CBS, FFToday, FantasySharks | Expert or model | FFA weekly: CBS best recent QB (6.13) (*reported*) | n/a | FFA history only |
| Markets (props) | Sportsbook lines | §1.6 | Lines sit near medians, not means | Odds API, 2023-05+ (paid) |

What is common to all sources:

- **Spread is overstated.** High projections run too high and low ones too
  low: calibration slopes under 1 (FFA weekly TE 0.72; Petersen's
  "overextremity", *reported*). Within a position this can't change a pick
  (§3.1). It matters for flex pairs and stated probabilities.
- **Accuracy differences are tiny and don't persist.** Weekly MAE differs by
  1–3% across sources, and the leader changes year to year (*reported*,
  FFA). "Beating Yahoo" in general will look the same as beating ESPN: the
  edge must come from inputs they under-weight, not from a better general
  model.
- **They share inputs.** All of them see the injury report, lines and depth
  charts. Where ESPN under-prices something (the line for QB and D/ST, the Q
  tag), FantasyPros' experts may not. The harness found the consensus
  already closes the QB line gap. Every new signal needs a check against
  FantasyPros as well as ESPN before it counts as an edge over "the apps".

## 3. Methodology

### 3.1 What close calls can and can't reward

- **Noise floor.** *Measured, quick check*, ESPN residuals for projected
  5+, 2018–2024:

  | Position | Mean miss | Median miss | Residual SD | Skew | Beat projection |
  |---|---|---|---|---|---|
  | QB | −0.41 | −0.65 | 7.6 | 0.25 | 45.9% |
  | RB | −0.53 | −1.80 | 7.1 | 0.95 | 39.8% |
  | WR | −0.31 | −1.72 | 7.3 | 0.97 | 40.7% |
  | TE | −0.16 | −1.27 | 6.3 | 1.01 | 41.6% |
  | K | +0.09 | −0.38 | 4.5 | 0.54 | 47.1% |
  | D/ST | +0.63 | −0.05 | 6.5 | 0.49 | 49.5% |

  With residual SD σ, a pair's difference has SD about σ√2 ≈ 10. A 1.5-point
  gap is then a 56/44 call at best. That's why every source sits at 55–58%,
  and why small MAE gains barely move overall close-call accuracy: a 2% MAE
  cut is worth about +0.1 point (*estimate*). Gains show up only on the pairs
  where a signal flips the order. **Judge signals on disagreements, as the
  bar does.**
- **Monotone transforms change nothing within a position.** A nudge only
  changes a same-position pick if it differs across the two players. Global
  calibration fixes matter only for cross-position (flex) pairs and for
  probabilities.
- **Mean vs chance of outscoring.** The pair is graded on who outscored
  whom. That is P(A > B), set by the median of A − B, not the difference of
  means. With right-skewed points (skew about 1 for RB/WR/TE), a boom-or-bust
  player's mean overstates his chance of winning a head-to-head pair.
  - Optimizing the pairwise bar can therefore favor steadier players, and
    lose expected points.
  - Luis's matchup outcome depends on summed points, where means dominate.
  - **Decision for Luis:** is the product goal "right more often" or "more
    points"? Keep both metrics; the pick rule should follow the goal.
- **Flex pairs are not graded.** With 2 FLEX slots, cross-position calls are
  a large share of real decisions.
  - *Measured (quick check):* constant per-position offsets don't help
    (summary table, #17).
  - Add cross-position pairs to the harness anyway: once a distributional
    model exists (§3.4), flex is where it matters most.

### 3.2 Metrics to report alongside the pairwise win rate

1. **Disagreement win rate and points per disagreement.** Keep as is (the
   bar).
2. **Effective sample size.** Each player-week appears in a median of 25
   close pairs (*measured*), so pairs aren't independent. The week bootstrap
   catches this: the design effect is 2.7 on ESPN's overall rate (*measured*)
   and about 2 on disagreements (QB 2.1, RB/WR/TE 1.9, implied by the
   harness intervals). Print n/deff next to n.
3. **Brier score and log loss on P(A > B) over all close pairs**
   ([Gneiting & Raftery 2007](https://doi.org/10.1198/016214506000001437)).
   This uses every pair, not only disagreements, so it has more power. It
   also directly tests the "conviction ranks in order" rule: bin by
   conviction, plot hit rate against stated probability, and check the bins
   are monotone. If probabilities come from a model, recalibrate with
   isotonic regression fit on dev seasons only
   ([Niculescu-Mizil & Caruana 2005](https://doi.org/10.1145/1102351.1102430)).
4. **Per-player-week squared and absolute error, compared with the
   Diebold–Mariano test** on the loss difference, with week-clustered
   standard errors
   ([Diebold & Mariano 1995](https://doi.org/10.1080/07350015.1995.10524599)).
   Use this as the cheap, powerful screen; the pairwise test confirms.
5. **Spearman correlation within position-week.** An all-pairs version of
   the pairwise metric, less sensitive to the 3-point window.
6. **Accuracy against coverage.** As the agreement threshold X rises,
   coverage falls and the hit rate should rise (selective prediction;
   [El-Yaniv & Wiener 2010](https://www.jmlr.org/papers/v11/el-yaniv10a.html)).
   Pick X on dev seasons where the lower confidence bound peaks, not where
   the hit rate peaks.
7. **Per season.** Report every number by season: stability is the best
   overfitting check (§3.6).

### 3.3 Ensembling and stacking

- **Start with equal weights.** ESPN, FantasyPros points (rank mapped to
  points by position-week, as `explore_more` does) and Sleeper. Weight
  estimation error usually costs more than unequal weights gain (Smith &
  Wallis 2009).
- **Then stack residual signals on the ensemble.** Fit actual − ensemble on
  the signals, by position, with ridge or partial pooling (§3.5). That's
  `nudge_test` with the ensemble in place of ESPN. Keep the stack small,
  about one weight per signal per position group, because the fit sample is
  4 seasons
  ([Breiman 1996](https://doi.org/10.1007/BF00117832) on constrained
  stacking).
- **Use disagreement as information.** The spread among sources is a
  conviction input: abstain when sources agree with ESPN, act when signals
  and consensus point the same way against ESPN. This is what the agreement
  rule in `DESIGN.md` wants. Tune it on dev seasons with the coverage curve.
- **Grade against FantasyPros too.** Not only against ESPN, or "beats the
  apps" is unproven.

### 3.4 Distributional projections

- **What to model.** The conditional quantiles of the residual (actual −
  projection) by position and features, not the points themselves:
  - Features: projection level; TD dependence (the share of the player's
    recent points from TDs); aDOT and air-yards share (deep threats are
    skewed); target share; implied total; Q tag.
  - Methods: quantile regression
    ([Koenker & Bassett 1978](https://doi.org/10.2307/1913643)), or
    empirical residual distributions per bucket.
- **What it gives.**
  1. P(A > B) for each pair, by simulation. Treat teammates as correlated:
     estimate the correlation from same-team residuals.
  2. Floor and ceiling for the Player case.
  3. Probabilities to grade with Brier, and conviction from probabilities
     rather than pip counts.
- **Score the quantiles** with pinball loss or CRPS on dev seasons.
- **Expected effect.** Small on same-position pairs; larger on flex pairs
  and for calibrated conviction. *Estimate.* The quick check (summary table, #5) found
  median offsets on TE–WR flex disagreements right 53.6% of 3,643, a hint
  that skew differences by player type are worth modeling.

### 3.5 Shrinkage

- **Player rates** (TPRR, target share, snap trends, matchup allowance):
  beta-binomial or normal empirical Bayes toward a position prior
  ([Efron & Morris 1975](https://doi.org/10.1080/01621459.1975.10479864)).
  The harness already shrinks matchup by n/(n+4). Fit each prior's strength
  from split-half reliability, as `DESIGN.md`'s matchup row proposes.
- **Nudge weights.**
  - Pool RB/WR/TE slopes hierarchically (one shared slope plus position
    deviations), rather than three free fits.
  - Shrink each slope toward 0 by its reliability, 1 − SE²/estimate²:
    - QB line: 0.97, barely any shrinkage;
    - WR line: about 0.84 (*estimate*, from the harness intervals).
  - This also offsets the winner's curse from choosing the best of many
    tests.
- **Refit before the holdout.** Fit final weights on all of 2018–2024
  before running 2025. Write that into the pre-registration.

### 3.6 Multiple testing and overfitting

What has happened so far:

- 2022–2024 has now judged more than 20 close-call tests: about 13 in
  `explore.py`, 8 in this note's quick checks, and more in `explore_more.py`.
  **It is a dev set now, not a clean check.**
- The QB result would survive any correction: p < 10⁻⁵ (z ≈ 4.5). The
  D/ST nudge has p ≈ 0.003 (z ≈ 3.0). That survives Benjamini–Hochberg for
  20–30 tests and is borderline under Bonferroni. Its 7-of-7 seasons of
  negative slope is the stronger evidence. The injury close-call result
  (p ≈ 0.09) does not survive.

Rules from here:

1. **Keep an experiment log** (a CSV or markdown table in `docs/`). One row
   per test: date, hypothesis, feature definition, positions, seasons
   touched, metric, result, and whether anything was tuned after seeing it.
   A family's size is then a count, not a guess.
2. **Screen on fit seasons, confirm on dev seasons.** Screen with miss
   slopes or Diebold–Mariano on 2018–2021 only, under Benjamini–Hochberg at
   q = 0.10 ([BH 1995](https://doi.org/10.1111/j.2517-6161.1995.tb02031.x)).
   Only survivors go to the 2022–2024 close-call test. That stops every idea
   from spending the dev set.
3. **Report stability.** Use rolling-origin evaluation: fit through season
   s − 1, test season s, for s = 2021…2024. Report every season. A signal
   whose sign flips between seasons is out, whatever its pooled p-value.
4. **One frozen, pre-registered primary endpoint for 2025.**
   - The final rule (all positions pooled), its weights, thresholds and
     config hash are committed before the run.
   - The test is our pick against ESPN's on disagreements, CI above 50%.
   - Per-signal and per-position 2025 numbers are secondary and descriptive.
   - Run it once (`DESIGN.md`).
   - When choosing the final rule among many candidates on dev data, use
     White's Reality Check or Hansen's SPA to test "best of N vs ESPN"
     ([White 2000](https://doi.org/10.1111/1468-0262.00152);
     [Hansen 2005](https://doi.org/10.1198/073500105000000063)).
   - The reusable holdout
     ([Dwork et al. 2015](https://doi.org/10.1126/science.aaa9375)) exists
     for repeated looks, but 2025's 18 weeks leave no budget. Don't peek.
5. **Expect shrinkage on 2025.** Dev results were chosen as winners
   (winner's curse; [Harvey, Liu & Zhu 2016](https://doi.org/10.1093/rfs/hhv059)
   on t > 3 hurdles). [Gelman & Loken](http://www.stat.columbia.edu/~gelman/research/unpublished/forking.pdf)
   explain why implicit analyst choices count as tests. Plan power for an
   effect half to two thirds of the dev estimate (§3.7).
6. **Keep the plausibility alarm** (65% on 300+ close calls) and the planted
   leak tests.
7. **Probability of backtest overfitting.** If the agreement threshold and
   conviction cut-offs are tuned over a grid, estimate it with combinatorial
   cross-validation over seasons
   ([Bailey et al. 2017](https://doi.org/10.21314/JCF.2016.322)).

### 3.7 Power and sample size

Disagreements needed for the 95% lower bound to clear 50% with 80% power.
"Independent" is the textbook count; ×2 applies the measured design effect:

| True win rate on disagreements | Independent | × design effect 2 |
|---|---|---|
| 51% | 19,620 | 39,240 |
| 52% | 4,903 | 9,806 |
| 53% | 2,178 | 4,356 |
| 55% | 783 | 1,565 |
| 58% | 304 | 608 |

What one season (2025) supplies (*estimate*, from the 2022–24 counts):

- **QB line rule alone.** About 520 disagreements, deff about 2.1. Power is
  0.72 if the true rate is 58%, **0.47 at 56%** and 0.35 at 55%. The 95% CI
  half-width is about ±6 points.
- **Pooled rule** (QB line + D/ST + injuries + whatever else passes). About
  2,500 disagreements. Power is about 0.9 if the pooled true rate is 54.5%,
  and about 0.55 at 53%.
- **RB/WR/TE alone** (about 2,400 disagreements a season): power about 0.5
  at a true 53%, about 0.9 at 55%.
- **2026 weeks 1–9** has half a season's disagreements and about 9 week
  clusters. As a second check it can only catch a large failure.
- **Luis's league alone** (about 1,300 close pairs a season) can't confirm
  anything. Keep it as the "would it have helped me" view.

Two more points:

- **Few clusters.** A percentile bootstrap over 18 (2025) or 9 (2026) weeks
  undercovers. Use a wild cluster bootstrap or a cluster-robust t interval
  with G − 1 degrees of freedom
  ([Cameron, Gelbach & Miller 2008](https://doi.org/10.1162/rest.90.3.414)),
  and check coverage by simulation on 2018–2024.
- **Decision for Luis.** Two separate underpowered checks are weaker than
  one adequately powered one. Options:
  - pool all positions into the primary endpoint (needs his OK that K and
    D/ST pairs count; league-wide pairs are RB/WR/TE today);
  - make 2025 + 2026 weeks 1–9 a single confirmatory test.

  Either keeps the one-run rule.

### 3.8 Harness fixes worth making first

1. **Pair lock.** `DESIGN.md` says a pair locks at the earlier of its two
   kickoffs, but `explore.py` reads each player's features at his own lock
   and pairs across kickoff windows. Take a 1 PM player against a 4:25 PM
   player: the decision is due before 1 PM, so the 4:25 game's inactives
   (about 2:55 PM ET) and its later weather and lines weren't known.
   - ESPN's own number has the same issue: only its final projection
     survives.
   - Read both players' features at the pair lock, and run a same-window-only
     sensitivity check. Inactives-based signals (vacated volume, opponent
     absences, the Q tag combined with inactives) are the ones it would
     inflate.
2. **Cross-position (flex) pairs** in `grade.close_pairs`, reported
   separately.
3. **Print n/deff and per-season results** in every `_close` line.
4. **Write the final rule's refit on 2018–2024 into the 2025 runner**,
   with the config hash printed.

## 4. Roadmap (in order)

1. **Evaluation plan (§3.6–3.8), before any new signal.** It is free and
   decides whether any edge can pass:
   - pair-lock fix;
   - experiment log;
   - n/deff and per-season output;
   - Luis's decisions on the pooled endpoint and on combining 2025 with
     2026.
2. **D/ST into the harness.** It is the strongest new lead. Free data is
   already loaded, the slope is stable every season, and it adds about 700
   disagreements a season to a pooled endpoint.
3. **Injury report into the harness.** Free and loaded, with a significant
   ESPN miss. Add first-game-back and teammates' tags; it adds disagreements
   at RB/WR/TE.
4. **Finish the in-progress batch.** Forecast wind, pbp, xFP, Sleeper and
   blends. Switch FantasyPros to the Sunday-snapshot archive with per-week
   stamp checks, which raises the bar the rule must beat.
5. **P(A > B) model with residual quantiles.** Gives calibrated conviction,
   needed for the "conviction ranks in order" requirement, plus flex
   handling.
6. **Role change** (snap trend free; route participation backtest free). If
   routes pass on 2022–2024, buy a live routes source.
7. **Props + lines at the lock** (one $59 Odds API month, both in one pull).
   The strongest untested input, but paid, with a thin tuning window: use a
   pre-specified blend, no fitting.
8. **Combine** the survivors into one stacked, shrunk rule. Tune the
   agreement threshold on the coverage curve. Pre-register. Run 2025 once.
9. **Smaller free tests**, if time allows: opponent and OL absences, QB
   change, K with weather and altitude.
10. **Optional paid benchmark:** FFA Insider's multi-source archive, to state
    "beats Yahoo/CBS/NFL" with evidence. Skip coverage and pressure matchups,
    rest and travel, surface and coaching changes (§1.11–1.14).

## 5. Sourcing for Luis

Items that need his account, money, a browser or an operational OK. In order:

| # | Item | Where | Cost | Format, history | Why |
|---|---|---|---|---|---|
| 1 | ~~Lab cron unblocked~~ Superseded Nov 17: Luis pinned the lab host; the Mac runs the snapshot job under launchd (`ops/README.md`) | — | Free | n/a | The Mac already takes ESPN, Sleeper and line snapshots before every lock. Still to add to the tick: ESPN % started, daily practice reports, Kalshi. The Mac must be awake at lock times. |
| 2 | The Odds API, one month on the $59 plan (100K credits) | [the-odds-api.com](https://the-odds-api.com/historical-odds-data/) | $59 once | JSON. Props from 2023-05-03 (8 markets at T−60, about 70K credits). **Add spreads and totals from 2020-06-06 at Tuesday and lock times (about 5K credits).** | Market signal (§1.6); lines at the lock replace the 60-minute allowance (§1.7). Already decided: buy once the harness works (on hold). Sample 2–3 early-2023 games first (`NOTES.md`). |
| 3 | AusSportsBetting NFL historical odds xlsx | [aussportsbetting.com](https://www.aussportsbetting.com/data/historical-nfl-results-and-odds-data/), browser download (automated fetch got 403) | Free (reported) | xlsx; opening and closing lines (reported); confirm seasons and columns | Free line-movement test across 2018–2024 (§1.7) |
| 4 | ~~Read FantasyPros' terms of service on reading past ranking pages~~ Done Nov 17: Luis read them; they allow what we need | [fantasypros.com](https://www.fantasypros.com/nfl/rankings/ppr-wr.php) | Free | HTML with embedded JSON; 2018+; per-expert stamps | A Sunday-1 PM consensus baseline instead of Friday scrapes (§1.3). robots.txt allows the pages with a 5 s crawl delay; the terms weren't read. |
| 5 | FFA Insider (or API) | [fantasyfootballanalytics.net](https://fantasyfootballanalytics.net/about-the-site/faq) | Price not published; ask | CSV; weekly projections from 2015 by source, "raw projections" per analyst; Yahoo about 4 seasons | The only archive found of the other apps' weekly projections. Needed to claim "beats Yahoo/CBS/NFL" and for a multi-source stack. Check reuse terms. Optional. |
| 6 | Live route data, **only if** §1.4's free backtest passes | [Fantasy Points Data Suite](https://fantasypointsdata.com/), about $200/yr ([reported](https://x.com/FantasyPtsData/status/2097322085311775224)), with export; or [PFF+](https://www.pff.com/subscribe), $80–100/yr on promotion (reported), export unverified | $80–200/yr | Weekly, in-season | nflverse participation is post-season only (2026 file 404); live route share and TPRR need a paid feed. Confirm export and terms before buying. |

Not worth sourcing:

- historical DFS salaries (RotoGuru stops after 2021);
- other prop archives: none found cheaper or deeper than The Odds API for
  2023+, and none free for 2020–22
  ([survey](https://the-odds-api.com/historical-odds-data/));
- paid coverage or pressure data, for lack of evidence (§1.11–1.12).

## Appendix: quick checks run for this note

Scratch scripts, not committed; all read only 2018–2024. Each fits in an
`explore.py` function:

1. **ESPN residuals and the noise floor.**
   - Data: `espn_default_player_weeks`, projected 5+, by position.
   - Close pairs: RB/WR/TE, same week and position, gap 0 < g < 3, ties
     dropped.
   - Design effect: week-bootstrap variance over binomial variance.
   - Floor: mean of Φ(gap / (σ_pos √2)).
2. **Flex offsets.**
   - Cross-position RB/WR/TE pairs in 2022–2024.
   - Per-position mean or median miss fit on 2018–2021, added to ESPN.
   - Disagreement win rate with a week bootstrap.
3. **D/ST.**
   - ESPN D/ST names mapped to nflverse teams by nickname (Raiders = OAK
     before 2020). Joined to `explore.team_lines` on the opponent.
   - `explore.ols` of the miss on the centered projection and the opponent
     implied total.
   - Nudge fit on 2018–2021, D/ST pairs projected 3+ with gap < 3 in
     2022–2024.
4. **Injuries.**
   - ESPN → gsis through `rosters_weekly.espn_id`; nflverse injuries joined
     on season, week and gsis.
   - Q tag = `report_status == "Questionable"` (nulls as false);
     `explore.miss_slopes` and `explore.nudge_test`.
5. **Source checks (Nov 17).** HTTP status and sizes for:
   - `api.fantasy.nfl.com` (404) and Sleeper's projections (200);
   - nflverse and ffverse release files (participation 2025: 200, 2026:
     404; ffopportunity, FTN, PFR advanced, pbp and depth charts 2026: 200);
   - RotoGuru week-5 salary rows by season;
   - FantasyPros past weekly pages: `last_updated_ts` and `total_experts`,
     plus robots.txt.

   The 2025–26 source checks read only availability metadata (status codes,
   row counts, timestamps), no results.
