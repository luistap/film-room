# Research notes — Nov 9, 2026

Five research passes ran on Nov 9, 2026: iOS platform, league and live data,
betting and prediction markets, matchup and weather data, and competitors and
design. Labels:

- **Checked** — confirmed against the source by the main session on Nov 9.
- **Researched** — a research agent read the cited primary source; not
  re-checked.
- **Unverified** — secondhand or inferred; test before relying on it.

## Apple platform

- iOS, macOS and watchOS 27.2.1 shipped Nov 9, 2026. Xcode 27.2 needs macOS
  Tahoe 26.6 or later. iOS 27 runs on iPhone 11 and later. *Researched* —
  https://support.apple.com/en-us/100100
- A Live Activity can be active for up to 8 hours. The system removes it from
  the Lock Screen 4 hours after it ends (or at an earlier dismissal date).
  Update and push data are capped at 4 KB combined. *Checked* —
  https://developer.apple.com/documentation/activitykit/displaying-live-data-with-live-activities
- Live Activities can't use the network. Updates come from the app or APNs.
  Priority-10 pushes have an unpublished hourly budget; priority 5 doesn't
  count. `NSSupportsLiveActivitiesFrequentUpdates` raises it, and the user can
  turn it off. *Researched*
- Push-to-start since iOS 17.2. iOS 18 adds broadcast channels (update and end
  only; enabled in the developer portal). iOS 26 adds scheduled starts
  (`startDate`, requires an `AlertConfiguration`). Starting about 10 in a short
  time fails (Apple forum). *Researched*
- Dynamic Island: iPhone 14 Pro and later, except 16e. With two activities
  running, iOS shows both in minimal form. *Unverified* (second point).
- Widgets: a frequently viewed widget gets about 40–70 reloads a day (every
  15–60 minutes). Server-pushed widget reloads exist on iOS 26+
  (`apns-push-type: widgets`) but are budgeted and opportunistic; one forum
  report of HTTP 200 with no reload. *Researched* —
  https://developer.apple.com/documentation/widgetkit/keeping-a-widget-up-to-date
- New in iOS 27: extra-large portrait widget, Live Activities in a landscape
  Dynamic Island, StandBy shows the Lock Screen activity at 200%. Lock Screen
  widgets render in grayscale. *Researched*
  - Caveat (Nov 17): Apple's HIG widget table (change log Oct 13, 2026)
    still lists extra large and extra large portrait as not supported on
    iPhone. The press says iOS 27 adds a 4×6 extra-large widget on iPhone
    that fills a Home Screen page, used by Calendar, Home, Mail, Music,
    Notes, Photos, Reminders, Shortcuts, Stocks and Weather. Apple
    publishes no iPhone point size; round 13 draws 364 × 594, derived from
    the grid (large is 364 × 382 for 4×4, each two rows add 212).
    *Conflicting* —
    https://developer.apple.com/design/human-interface-guidelines/widgets,
    https://9to5mac.com/2026/06/08/ios-27-adds-extra-large-widgets-for-your-extra-large-needs/,
    https://www.macstories.net/stories/ios-and-ipados-27-review/3/
- Widget sizes at 430 × 932 (HIG, change log Oct 13, 2026): small 170 × 170,
  medium 364 × 170, large 364 × 382; Lock Screen circular 76 × 76,
  rectangular 172 × 76, inline 257 × 26. *Checked* Nov 17
- App icons (HIG, change log Oct 28, 2026): 1024 × 1024 px layered art (a
  background plus foreground layers, built in Icon Composer), in six
  appearances: default, dark, clear light, clear dark, tinted light, tinted
  dark. The system generates any you don't provide. Text only when
  essential; layers square and unmasked. *Checked* Nov 17 —
  https://developer.apple.com/design/human-interface-guidelines/app-icons
- Live Activity sizes and behavior from Apple's HIG (Specifications, change log
  Oct 13, 2026; read Nov 14). *Checked* —
  https://developer.apple.com/design/human-interface-guidelines/live-activities
  - Sizes for a 430 × 932 iPhone (the 14 Pro Max):
    - compact: 62.33 × 36.67 on each side of the camera;
    - minimal: 36.67–45 wide, 36.67 tall;
    - expanded and Lock Screen: 408 wide, 84–160 tall;
    - limited width (the landscape island): 28 × 28.
  - The Lock Screen's standard margin is 14 pt. Only the Lock Screen
    presentation can take a custom background; the island is always black.
  - An activity that ends leaves the Dynamic Island at once. It stays on
    the Lock Screen, the Mac menu bar and the Watch Smart Stack for up to
    4 hours; the HIG suggests 15–30 minutes.
  - StandBy shows the minimal view; a tap shows the Lock Screen view at 2×,
    red-tinted in Night Mode.
  - Alerts show the expanded view.
  - With several activities, up to three appear in minimal form.
  - CarPlay and Apple Watch combine compact leading and trailing by default.
  - The HIG prefers one activity that rotates through events over several.
- The paid program ($99/yr) is required for push, WeatherKit and TestFlight.
  App Groups work on a free account; free profiles expire after 7 days.
  *Researched* —
  https://developer.apple.com/help/account/reference/supported-capabilities-ios
- APNs: HTTP/2 to `api.push.apple.com`, token auth with a .p8 key (ES256 JWT,
  refresh every 20–60 minutes), `apns-push-type: liveactivity`, topic
  `<bundle>.push-type.liveactivity`. `content-state` must match the app's
  `ContentState` with default JSON encoding. *Researched*
- Mac: iPhone widgets can sit on the Mac desktop (iOS 17+, same Apple Account,
  iPhone nearby). macOS Tahoe 26+ shows iPhone Live Activities in the menu bar;
  clicking opens iPhone Mirroring. `MenuBarExtra` (macOS 13+) is the cheapest
  native Mac view. *Researched*

## League and live data

- ESPN fantasy API base `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/`.
  The season endpoint returned 200 with `currentScoringPeriod` 9 on Nov 9.
  *Checked*
- League endpoint `/seasons/{yr}/segments/0/leagues/{id}?view=…`. Views:
  `mTeam, mRoster, mMatchup, mSettings, mStandings`; `mMatchupScore` +
  `mScoreboard` for box scores and live totals; `mDraftDetail`;
  `mTransactions2`; `kona_player_info`; `kona_playercard`. Filters go in the
  `X-Fantasy-Filter` header. *Researched* — https://github.com/cwendt94/espn-api
  (espn-api 1.0.1, Oct 9 2026)
- Private leagues return 401 `AUTH_LEAGUE_NOT_VISIBLE` without the `espn_s2`
  and `SWID` cookies, copied from the browser. Cookie lifetime is undocumented.
  Public leagues read without cookies. *Researched*
- Live team totals: `totalPointsLive`, `totalProjectedPointsLive`. Player
  actuals are `stats[]` entries with `statSourceId` 0. *Researched*
- Live freshness, measured on MNF Nov 9 (BUF @ MIN, public league, 14
  rostered players, 20 s polls of the fantasy endpoint and ESPN's game
  summary; 132 min of continuous polling, 0 errors). *Checked*
  - Fantasy points move with ESPN's box score, not behind it. Of 63 player
    point changes: 41 in the same poll, 17 one or two polls earlier than the
    box score, 5 one poll later.
  - Team `totalPointsLive` moved in the same or next poll for all 49 starter
    changes. Bench changes don't move it.
  - ESPN's play-by-play shows a play a median 50 s after its `wallclock`
    (10th–90th percentile 35–76 s, ±20 s from polling). The broadcast delay
    was not measured.
  - At kickoff every player gets a 0.0 entry before recording any stats. D/ST
    has no box-score row, so it can't be timed this way.
  - Gaps: the Mac slept from halftime to midway through the 4th quarter, so
    the second half is thin. Log and scripts are in the session scratchpad
    (`scripts/espn_live_lag.py`, `analyze_live_lag*.py`), not the project.
  - For the Live Activity: polling every 30–60 s loses nothing to ESPN's own
    delay.
- Week 10 live log (Nov 14–16, 2026; 30 s polls during games, one league
  matchup, `design/gen/r11/live_log.py`). *Measured*
  - Games ran 2.8–3.4 hours from kickoff to ESPN's final (13 games; the
    Thursday game ended before the log started). Sunday ran from the
    8:30 AM CT Munich kickoff to the SNF final at 10:25 PM.
  - The live margin changed sign once all week: at 12:54 PM Sunday, a
    0.2-point passing-yards tick moved it from −0.1 to +0.1.
  - ESPN team abbreviations can change mid-game (the opponent's did during
    MNF); key teams by ID or by the `me` flag.
  - Gaps: the Mac slept 3:02–8:32 AM Sunday, for most of 8:34–9:40 AM and
    8:40–9:47 PM, despite `caffeinate -is` (closing the lid still sleeps
    the Mac).
- Scoring settings: `scoringSettings.scoringItems[]`;
  `rosterSettings.lineupSlotCounts`. *Researched*
- Other teams' `TRADE_ACCEPT` rows come back without players; espn-api PR #704
  (Sep 2026) fills them from `kona_playercard`. Past seasons' activity often
  returns 404, and ESPN restricted historical data around Aug 2025 (fflr
  README). *Researched*
- ESPN's public site API (scoreboard, game summary with box score, injuries,
  odds, win probability) observed with `max-age` 2–7 s; some User-Agent or IP
  filtering. *Researched*
- Yahoo's API now goes through a reviewed application; not needed. Sleeper
  has documented player and trending endpoints, plus undocumented weekly stats
  and projections with `pts_ppr`. nflverse updates nightly, not live.
  *Researched*
- Injury timing for Sunday games: practice reports Wed–Fri, game status Friday
  4 PM ET, inactives 90 minutes before kickoff. Source is the 2015 policy text;
  whether it's current is *Unverified*.

### Luis's public league (read Nov 9, no cookies)

- The league endpoint returned 200 without cookies. 10 teams, head-to-head
  points. Scoring: receptions 1.0, interceptions −2, passing TD 4, passing yards
  0.04 per yard. `previousSeasons` lists 2024 and 2025. *Checked*
- Lineup slot counts: QB 1, RB 2, WR 2, TE 1, FLEX 2, D/ST 1, K 1, bench 7,
  IR 1. Raw slot IDs 0, 2, 4, 6, 23, 16, 17, 20, 21; the name mapping follows
  espn-api's constants. *Checked* (counts), *Researched* (mapping)
- `view=mMatchupScore&view=mScoreboard&view=mRoster&scoringPeriodId=9` with a
  matchup-period filter returns team `totalPointsLive` and per-player
  `appliedStatTotal`. Per-player actuals (`statSourceId` 0) were empty before
  kickoff. *Checked*
- Interceptions are −2 here vs. −1 in Kalshi's Sleeper-based markets, so the two
  can't be compared point for point. *Checked*
- ESPN keeps past weekly projections for rostered players: `view=mBoxscore`
  with `scoringPeriodId` returned a projection (`statSourceId` 1) and an
  actual for 172 of 173 rostered players in 2026 week 1, and 173 of 175 in
  2025 week 8 (`seasons/2025/...`; `leagueHistory` returned 404). Only the
  final projection survives, not its mid-week changes. *Checked* Nov 9
- Trade history without login (public league, Nov 11). *Checked*
  - `mTransactions2` per `scoringPeriodId` works for 2025 and 2026; 2024
    returns 401 on both `seasons/2024` and `leagueHistory`.
  - Completed trades show up only as `TRADE_ACCEPT` records with no player
    items, and the proposal they point to is not returned. Declines
    (`TRADE_DECLINE`) also have no items. Canceled proposals
    (`TRADE_PROPOSAL`, status `CANCELED`) do include players and teams.
    Counts: 2025 had 17 accepts, 98 declines, 73 canceled proposals; 2026
    through week 10 had 34, 71, 97.
  - Proposals between other managers are private in ESPN's app. Decided
    (Luis, Nov 11): use offers only when they involve Luis.
  - Completed trades can be rebuilt: `mBoxscore` per week keeps each team's
    roster for that week (`rosterForCurrentScoringPeriod`), and a player who
    changes teams without a waiver or free-agent add was traded. This gave
    24 trades for 2025 and 37 for 2026, a little under ESPN's own per-team
    `transactionCounter.trades` (HUZI 29 vs 21 rebuilt in 2026): two trades
    between the same teams in one week merge, and quick flips are missed.
  - `mRoster` with `scoringPeriodId` returns today's roster for every week.
    Today's roster entries carry `acquisitionType` (`DRAFT`, `ADD`, `TRADE`)
    and `acquisitionDate`; box-score roster entries don't.
  - `communication/?view=kona_league_communication` (the activity feed)
    returns 401.
- Pictures (Nov 11). *Checked*
  - Player headshots:
    `a.espncdn.com/i/headshots/nfl/players/full/{playerId}.png` (the fantasy
    player ID); the `combiner/i?img=…&w=192&h=140` resizer returns a
    transparent PNG.
  - ESPN's data has no member photos. Each team has a `logo`: 8 of 10 are
    ESPN stock SVGs on `g.espncdn.com`; 2 are custom uploads on
    `mystique-api.fantasy.espn.com`, which return 401 without login.
  - Headshots and logos belong to ESPN and the NFL; fine for personal use and
    the class demo, not for an App Store release without a license.

### Baseline: ESPN's projection on close calls (Nov 12)

One-off measurement from the stored `mBoxscore` weeks (2025 weeks 1–17,
2026 weeks 1–9), rostered players only, ESPN's final weekly projection vs.
actual points. The engine's ESPN client should reproduce it. *Checked* Nov 12

- QB/RB/WR/TE player-weeks projected at 3+ points: 3,235. Only 41% beat
  their projection (QB 48%, RB 40%, WR 40%, TE 44%); the median player
  finished 1.75 points under it. Excluding the 2.2% who scored 0 changes
  little (42%). Points are right-skewed, so a projection is beaten less than
  half the time, and "under" calls look good without any skill.
- Close calls: two RB, WR or TE on the same fantasy team and week, same
  position, both projected 5+. When the projections were under 3 points
  apart (2,034 pairs), the higher projection outscored the other 55.1% of the
  time (95% interval 52.6–57.6%, resampling whole weeks). Gap 3–5 points:
  62.9% (1,032 pairs).
- Paired against a trailing four-game average on the same 1,062 close pairs:
  ESPN 54.4%, trailing average 53.6%. They disagreed on 373 pairs and ESPN won
  191 of them, which can't be told apart from a tie.
- Engine rebuild (Nov 12, `filmroom backtest baseline`). A fresh ESPN pull
  into the raw store reproduces every number above exactly. Every RB/WR/TE
  player-week projected 5+ (2,771) matched an nflverse ID and kickoff
  through `roster_weekly`'s `espn_id`. *Checked*
- The trailing average was then rebuilt point-in-time from nflverse, using
  every game rather than only rostered weeks, as of each pair's lock:
  - 1,327 pairs where both methods pick: ESPN 54.6%, trailing average 52.4%.
  - They disagree on 497 pairs. ESPN is right on 52.9% of those (95%
    interval 48.3–57.7%, so still not distinguishable from a tie), worth
    +0.82 points per disagreement. *Checked*
- ESPN's default PPR league keeps past weekly projections for every player,
  not just rostered ones. *Checked* Nov 12
  - The call: `seasons/{S}/segments/0/leaguedefaults/3?view=kona_player_info&scoringPeriodId={W}`
    with an `X-Fantasy-Filter` header. No league ID or login needed.
  - Week 5 of 2018, 2019, 2022 and 2025: of the 400 most-owned QB/RB/WR/TE,
    396–399 have a projection (`statSourceId` 1) and an actual. This
    includes free agents.
  - 2016 and 2017 return 404.
  - 2025 week 5: all 374 players also in Luis's league read had identical
    projections, so his league's scoring matches ESPN's default PPR (that
    week).
  - Loaded Nov 12 (`filmroom espn defaults pull`): one read per season
    (`limit` 3000, slots QB/RB/WR/TE/K/D/ST) returns every player's
    projection and actual for every week, about 1,100 players and 11–25 MB.
    2018–2026 is 9 calls and 154,028 finished player-weeks in 150 weeks. A
    read during a season also carries last season's numbers and projections
    for every week still to come, so the parser keeps the read's own
    season and only weeks that were over. *Checked*
  - Every rostered player-week in Luis's league box scores (4,534 in
    2025–26) has the identical projection here, so the league-wide history
    stands in for his league's. *Checked*
- Were the 2018–2024 projections recomputed after the games? Not
  wholesale. *Checked* Nov 12 (`filmroom backtest history`):

  | Season | Close calls right (gap < 3) | Mean miss | Correlation |
  |---|---|---|---|
  | 2018 | 57.0% (56.1–57.8) | 5.66 | 0.555 |
  | 2019 | 57.1% (56.4–57.7) | 5.72 | 0.524 |
  | 2020 | 56.7% (55.9–57.4) | 5.67 | 0.540 |
  | 2021 | 57.1% (56.4–57.8) | 5.66 | 0.532 |
  | 2022 | 56.5% (55.9–57.3) | 5.54 | 0.512 |
  | 2023 | 56.0% (55.2–56.9) | 5.43 | 0.527 |
  | 2024 | 57.1% (56.4–57.6) | 5.58 | 0.521 |
  | 2025 | 57.0% (56.1–57.8) | 5.57 | 0.527 |
  | 2026 (wk 1–9) | 56.3% (55.3–57.2) | 5.60 | 0.536 |

  - League-wide pairs: same position and week, RB/WR/TE, both projected 5+,
    under 3 points apart; 36,000–44,000 pairs a season, intervals from
    resampling weeks. Miss and correlation are over QB/RB/WR/TE projected
    5+.
  - Hindsight (knowing who got hurt, who sat, who broke a long one) would
    lift the older seasons above the recent ones. None moves, and all sit
    far under the 65% alarm. Every season, 39–43% of players beat their
    projection, the same skew as in Luis's league.
  - League-wide close calls run about 2 points above his league's 55.1%.
    Pairs here can be any two players at a position, not two on one roster.
  - What this can't rule out: every season, 2025–26 included, recomputed the
    same way, or small touch-ups before kickoff. The forward check covers
    that. `filmroom espn defaults snapshot` saved week 10 of 2026 before
    Thursday's kickoff, at 23:58Z and 00:05Z on Nov 12–13, with 686 players
    projected. A Sunday-morning snapshot follows. After the week,
    `filmroom espn defaults compare --week 10` checks whether ESPN's stored
    numbers still equal the last snapshot before each player's game.
  - Forward check run Nov 17 (after a fresh `defaults pull`): 555 players
    had a snapshot before their kickoff. The 43 Thursday-night players,
    snapshotted about 70 minutes before kickoff: 40 unchanged, 1 ruled out
    (projection to 0), 2 moved by under 0.5 points, so no sign of a
    post-game rewrite. Sunday's snapshot wasn't taken, so the other 512 were
    compared with Thursday's numbers: 335 unchanged, 18 ruled out, the rest
    moved (largest 26 points), as Thursday-to-Sunday news would. Those can't
    tell news from rewriting. A Sunday snapshot is needed for that.
    *Checked* (Thursday players only)
  - **Forward check, weeks 11–13 (Dec 10, found while tracing Gibbs for Luis).** ESPN does
    change some stored projections after kickoff. The changes are small and barely track
    the result. *Checked*
    - `espn defaults compare` against the Dec 8 read, counting players with a snapshot
      before their kickoff:
      - week 11: 499 of 524 unchanged; 21 changed, averaging 0.25 points (correlation with
        actual − snapshot: −0.12);
      - week 12: 466 of 648 unchanged; 179 changed, averaging 0.30 (+0.13);
      - week 13: 495 of 574 unchanged; 75 changed, averaging 0.59 (+0.10).
    - **Clear post-game edits.** In week 12, a Sunday Nov 29 pass around 3 PM ET changed
      about 90 players whose Wednesday, Thursday or Friday games were already over. Example:
      Jahmyr Gibbs, 25.61 at Thursday's kickoff, 26.18 from that Sunday; he scored 48.2.
    - **Sunday games are ambiguous in the default reads.** Their last snapshot is 11:45 AM ET,
      so a change seen at 3 PM can be late news.
    - **The hourly payloads settle it for rostered players:** 395 player-weeks, with the last
      reading a median 59 minutes before kickoff.
      - ESPN's stored number differs in 123 of them: 47 of 65 Wednesday–Friday games in week
        12, 45 of 130 Sunday games in week 12, and 22 of 190 in week 13.
      - The edits average 0.26 points (largest 2.74), with a +0.13 correlation with the
        result. Only 53% move toward it.
    - **What it means for the backtests:**
      - the stored number they use isn't always the one shown at the lock;
      - the gap is small and mostly noise;
      - its faint lean toward the result helps ESPN's side of each comparison, so if
        anything it understates the rule's gains;
      - the live app reads ESPN before the lock and isn't affected.
  - ESPN `proTeamId` → team: espn-api's map agrees with nflverse's 2026
    weekly rosters for all 32 teams (677 of 681 players; the other 4 moved
    recently). *Checked*
- `filmroom backtest leakcheck` (Nov 12) caught both planted leaks:
  - stats stamped a day before kickoff, caught by the game-clock guard;
  - a feature built from the week's own points plus noise, which was right
    87.7% of the time, caught by the plausibility alarm. *Checked*

### Signal tests on the tuning seasons (Nov 17)

`filmroom backtest explore` (`engine/src/filmroom/backtest/explore.py`).
Player-weeks projected 5+ in ESPN's default PPR league, 2018–2024 only (2025
and 2026 weeks 1–9 stay held out): QB 3,613, RB 6,398, WR 10,394, TE 3,504,
K 3,471. Each input is read at the player's lock through `filmroom.pit`.
Slopes are points per unit with 95% intervals from resampling weeks.
Close-call tests fit their weights on 2018–2021 and are judged on
2022–2024. *Checked*

- **Game lines** (nflverse closing lines; team implied total = (total ±
  spread)/2; 60-minute allowance, since closing lines settle at kickoff):
  - Raw: each point of team implied total is worth +0.74 fantasy points for
    a QB, +0.30 WR, +0.25 RB, +0.25 TE, +0.16 K.
  - ESPN's miss, holding its projection fixed, per implied point: QB +0.45
    (0.29–0.59), WR +0.09 (0.02–0.16), RB +0.08 (0.01–0.16), TE +0.06 and K
    +0.05 (both include 0). ESPN under-reacts to the line, most for QBs. The
    spread adds nothing beyond the implied total (except K, +0.06 per point
    favored). The game total explains less than the team's share of it.
  - By implied total, ESPN's mean miss runs from −1.9 (QB) and −1.1 to
    −1.3 (RB, WR) in games under 17 implied points, to about 0 to +0.6
    above 26. ESPN over-projects players in low-scoring games.
  - Close calls, 2022–2024: ESPN's QB projection nudged by +0.47 per
    implied point wins 58.1% of the 1,569 QB pairs where it disagrees with
    ESPN (95% CI 54.5–61.6%), +1.5 points per disagreement. QB close calls
    overall go from 55.9% to 58.2%. RB/WR/TE: 51.0% on 7,141 disagreements
    (49.4–52.6), not distinguishable from ESPN. K: 53.0% (49.5–56.5).
  - Picking by implied total alone loses to ESPN (45% of disagreements).
- **Wind**, game-time (nflverse/PFR): an upper bound, because what happened
  replaces a forecast. Outdoors or open roof, 15+ mph, holding projection and
  implied total fixed: QB −1.1 (−2.2 to −0.1), TE −0.9, WR −0.6, K −0.6, each
  interval just excluding 0. About 7% of player-weeks qualify. Close calls
  with wind added: QB 57.8% of disagreements (54.1–61.2), K 53.4%
  (50.1–56.8), WR/TE 50.5%. Needs forecast data (Open-Meteo Previous Runs)
  before it counts.
- **Matchup** (PPR points the defense allowed to the position in earlier
  weeks of the season, relative to the league, shrunk by n/(n+4)), as points
  = projection × relative allowance: TE +0.21 (0.06–0.37) and RB +0.13
  (0.00–0.26) per point beyond ESPN, holding implied total fixed. WR and QB
  ≈ 0. Close calls: 50.4% of 2,545 disagreements, no gain.
- **Vacated volume** (target or carry share of teammates who played the
  team's last game and are out now): ESPN's miss ≈ 0 for QB, RB and WR; TE
  +2.5 per unit of share (0.3–4.8, noisy). Close calls: 50.8%, no gain.
  ESPN's final projection already absorbs most absences.
- **All four together** (implied, spread, matchup, vacated) on RB/WR/TE close
  calls: 50.9% of 8,515 disagreements (49.3–52.6).
- **FantasyPros weekly consensus** (DynastyProcess `db_fpecr`, weekly
  position ranks, 2020–2024; a scrape counts from the end of its day and
  only for players whose lock is later, so Friday scrapes never reach
  Thursday-night players): on close pairs where both players are ranked,
  the better consensus rank vs. ESPN's projection:
  - RB/WR/TE: 57.0% vs. 56.5%; consensus right on 51.1% of 32,088
    disagreements (49.9–52.3).
  - QB: 57.5% vs. 56.2%; 52.7% of 3,078 disagreements (50.0–55.2).
  - Expert consensus, scraped Friday, is about as good as ESPN's
    kickoff-time projection, slightly better for QBs.
  - ESPN's QB projection nudged by the line vs. FantasyPros on the same
    2022–2024 QB pairs: 59.4% vs. 58.9%; nudged ESPN right on 51.1% of 1,547
    disagreements (46.4–55.6). The line nudge catches ESPN up to the experts
    on QBs; it doesn't beat them.
- Reading: on RB/WR/TE, ESPN already prices most free public inputs. The
  clear gap is the line for QBs, which the expert consensus already closes,
  then wind (pending forecasts) and possibly matchup for TE and RB. Beating
  "the apps" in general means beating FantasyPros' consensus too, and
  nothing tested so far does. None of this has touched 2025.

### Free-data signal tests, second batch (Nov 17)

How it was run:
- Command: `filmroom backtest more --frame data/derived/pf_2018_2024.parquet`
  (`engine/src/filmroom/backtest/explore_more.py`). The frame comes from
  `backtest explore --out`.
- Same player-weeks, same rules: weights fit on 2018–2021, judged on 2022–2024
  close pairs where the nudged projection and ESPN disagree.
- Full output: `data/derived/more_2018_2024.txt`.

*Checked*

**Forecast weather, known at the lock**
- Source: Open-Meteo Previous Runs, JMA global model, the "previous day"
  forecast (a run from 24 hours before kickoff), averaged over the kickoff
  hour and the two after it. Stamped kickoff − 18 h. 395 calls cover all
  1,307 outdoor games, 2018–2024.
- The forecast tracks game-time wind at r = 0.57. It's a coarse grid, so it
  runs lower than stadium readings.
- ESPN's miss per mph of forecast wind, holding projection and implied
  total fixed:
  - QB −0.09 (−0.15 to −0.04);
  - WR −0.065 (−0.09 to −0.04);
  - K −0.06 (−0.09 to −0.03);
  - RB and TE ≈ 0.
- So a 15 mph forecast costs a WR about 1 point and a QB about 1.4 points
  beyond what ESPN already takes off.
- Rain, per mm over the first three hours: WR −0.19 (−0.33 to −0.09), K −0.15.
- Close calls, 2022–2024, the line nudge plus forecast wind:
  - K: 55.4% of 2,706 disagreements (51.7–59.3), up from 53.0% with the line
    alone;
  - QB: 57.7% (54.2–60.7), about the same as the line alone;
  - WR/TE: 51.8% (49.9–53.7), borderline.
- The forecast does as well as game-time wind or better, because it's a
  number rather than a 15 mph flag. Wind now counts as known at the lock.
  Retractable roofs still use their game-time open/closed state.

**Pace and pass rate over expected**
- Source: nflverse play-by-play, from the team's earlier games, shrunk by
  n/(n+3).
- RB/WR/TE: 49.0% of 4,641 disagreements, so no gain. The small slopes (TE
  +0.08 per expected play, WR/TE −0.05 to −0.10 per PROE point) don't carry
  over to close calls.
- QB: 58.9% of only 336 disagreements (52.8–64.8).

**Red-zone opportunities** (targets plus carries inside the 20, per game)
- RB/WR/TE: 48.6% of 1,253 disagreements. ESPN prices them in.

**Expected fantasy points** (ffverse/ffopportunity, last four games)
- RB/WR/TE: 49.5% of 2,447, so no gain. ESPN isn't fooled by lucky or
  unlucky production.
- QB: 55.3% (49.7–60.7).
- The model was trained on 2006–2020 plays, so the 2018–2020 features are
  partly in-sample for it.

**QB, adding one input at a time to the line nudge** (same rows)

| Line nudge plus | Disagreements | Nudge right | 95% CI |
|---|---|---|---|
| nothing | 1,290 | 57.9% | 54.3–61.7 |
| red-zone opportunities | 1,274 | 60.1% | 56.5–63.6 |
| expected points | — | 58.4% | — |
| pace | — | 57.7% | — |

- The red-zone result is +2.1 points per disagreement, driven by goal-line
  rushers (Hurts 3.2 red-zone carries a game, Fields, Allen, Daniels).
- That's a lead, not yet a paired win over the line alone.
- Everything free together for QBs: 60.6% of 1,202 (57.0–64.2). RB/WR/TE:
  50.8%.

**Sleeper's projections** (Rotowire's numbers, 2018–2024 archive)
- Coverage: 25,583 of 27,380 player-weeks.
- On its own it ties ESPN: 50.1% of 59,297 RB/WR/TE disagreements, QB 50.7%.
  Mean absolute error 5.48 vs ESPN's 5.40.
- So the archive doesn't look rewritten with results; a rewritten archive
  would beat ESPN easily.
- Every 2022+ row was still last modified after kickoff. The scheduled tick
  now saves Sleeper before each lock; that settles it in a week or two.

**A consensus of apps**
- Method: ESPN, Sleeper, and FantasyPros' rank turned into points (the ESPN
  projection at that rank that week).
- Rows: 2020–2024, all three known before the lock, 11,516 player-weeks.
- Averaging the three, 2022–2024:

| Group | Average of | Right vs ESPN | 95% CI | Right vs FantasyPros | 95% CI |
|---|---|---|---|---|---|
| RB/WR/TE | all three | 53.1% of 8,500 | 51.2–54.9 | 51.5% of 6,985 | 50.1–53.0 |
| QB | ESPN and FantasyPros | 59.0% of 836 | 54.5–63.4 | 53.5% | 49.0–58.3 |
| QB | all three, line-nudged | 54.6% | — | 52.1% | — |

- RB/WR/TE is the first result that beats both ESPN and FantasyPros alone.
  The gain is small (+0.6 points per disagreement): averaging similar
  forecasts cancels some of each one's noise.

**Multiple testing**
- About 40 close-call comparisons have now been judged on 2022–2024. At 95%,
  about 2 would clear 50% by chance.
- Results with intervals far above 50% hold up to that; single results near
  the line don't:
  - far above: the QB line nudge, QB with red-zone use;
  - near the line: K with wind, the RB/WR/TE consensus.
- The fix is the held-out 2025 run. Freeze a short list of rules first, then
  run 2025 once.

**Reading**
- ESPN prices usage, pace, red-zone work and expected points for RB/WR/TE.
- What beats it there, and FantasyPros' consensus too, is combining apps,
  and only slightly.
- For QBs the line, red-zone rushing and wind add up to the clearest edge.
- Next tests: practice reports and injury designations, props (paid), and
  the paired test of line + red zone vs the line alone. The edge-research
  report has the full list.

### The combined test, set up (Nov 17, evening)

`filmroom backtest endpoint dev` (`engine/src/filmroom/backtest/endpoint.py`).
Every test is logged in `docs/experiment-log.csv`: 62 rows, 50 of them
judged on 2022–2024.

**What it does**
- **One pooled score.** Close pairs at every position the rule calls, pooled
  into one number: the share of disagreements with ESPN that the rule gets
  right. The bar is the one decided Nov 12, a 95% week-bootstrap lower bound
  above 50%. A cluster-robust t interval (G − 1 df) is printed beside it.
- **D/ST is in the harness.** Teams come from the ESPN D/ST id; the
  opponent's implied total is read at the lock. 2,246 D/ST player-weeks are
  projected 5+.
- **The Questionable tag is in.** It comes from the final injury report,
  stamped kickoff − 24 h.
- **Inputs are read at the pair's lock.** A pair locks at the earlier
  kickoff − 60 (the DESIGN rule; edge-research §3.8 item 1). An input not
  public by then takes its fit-season mean, so it nudges nothing:
  - the later game's closing line counts as not yet public;
  - so does a Sunday player's Friday report in a Thursday pair.

  70% of pairs cross kickoff windows.
- **Freeze and confirm.**
  - `freeze` refits on 2018–2024, shrinks each slope by its reliability,
    and writes `docs/preregistration/endpoint-2025.json` with a hash.
  - `confirm` refuses the run unless that file is committed, unedited and
    has Luis's three decisions, and it runs once (checked against the log).
  - **Run Nov 23** (Luis: freeze now). `candidate-fp-open` frozen at commit
    c1404f6 (hash 33cead8c6aee); confirm on the held-out seasons: **PASS**,
    +0.74 points per disagreement (week bootstrap +0.37 to +1.12; cluster t +0.35 to +1.14), right on 53.5% of 9,619 disagreements (51.6–55.3%); 27 weeks (2025 and 2026 weeks 1–9), design effect 3.6. The dev estimate on 2022–2024 was +0.88; the held-out edge is a
    little smaller, as expected. Logged in `docs/experiment-log.csv`. It
    ran once; it can't be rerun.

**Results.** The candidate is fit on 2018–2021 and judged on 2022–2024. Its
inputs:
- QB: line, forecast wind, red-zone use, Q tag;
- RB/WR/TE: Q tag;
- K: line and forecast wind;
- D/ST: opponent's implied total.

| Pool or group | Right on disagreements | 95% CI | Disagreements | Design effect |
|---|---|---|---|---|
| All six positions | 53.3% | 51.2–55.4 | 9,821 | 4.4 |
| QB/RB/WR/TE only | 53.5% | 50.9–56.0 | 5,530 | 3.4 |
| QB | 55.4% | 52.1–58.4 | 2,000 | 2.0 |
| RB/WR/TE | 52.4% | 49.1–55.6 | 3,530 | 4.0 |
| K | 53.2% | 49.7–57.0 | 2,820 | 4.0 |
| D/ST | 52.6% | 48.5–56.8 | 1,471 | 2.6 |
| All six, same-lock pairs only | 55.5% | 52.8–58.0 | 2,818 | 2.0 |
| All six, closing lines allowed earlier the same day | 54.1% | 52.0–56.2 | 9,467 | 4.0 |

- **Stable by season.** Each season's model is fit on the seasons before
  it: 2021 52.9%, 2022 53.3%, 2023 53.6%, 2024 53.4%.
- **Reading at the pair lock costs the line-based rules most.** In 1 PM vs
  4:25 PM pairs, the later game's line is treated as unknown, though in
  practice a near-identical line was posted. QB drops from about 58% to
  55%. Earlier lines would recover most of it: a free archive of opening and
  closing lines (AusSportsBetting), or a lines-at-the-lock pull.
- **Power is worse than planned.** The pooled design effect is about 4, not
  2: pairs share players and weeks. At the dev rate (53.3%):
  - 2025 alone gives about 3,300 disagreements and **43% power**;
  - 2025 with 2026 weeks 1–9 gives about 59%;
  - if the edge shrinks by a third on new data (the usual winner's curse),
    power is 22% and 31%.

  Freezing now would most likely fail even if the edge is real. The rule
  needs more edge before the freeze: earlier lines, the three-app average
  once Sleeper clears the rewrite check, props.

**Which goal (Nov 17, later).** The same disagreements, scored as points
gained over ESPN instead of the share right (week-cluster t; power on
2025 + 2026 weeks 1–9, and at 2/3 of the edge):

| Pool or group | Right more often | Power | Points per disagreement | Power |
|---|---|---|---|---|
| All six positions | 53.3% (lo 51.1%), z 3.10 | 59% (31%) | +0.65 (lo +0.26), z 3.38 | 67% (36%) |
| QB/RB/WR/TE only | 53.5% (lo 51.0%), z 2.79 | 51% (26%) | +0.72 (lo +0.21), z 2.84 | 52% (27%) |
| QB | 55.4%, z 3.43 | | +1.09, z 3.24 | |
| RB/WR/TE | 52.4%, z 1.43 | | +0.52, z 1.47 | |
| K | 53.2%, z 1.70 | | +0.62, z 2.28 | |
| D/ST | 52.6%, z 1.24 | | +0.43, z 1.00 | |

- Points is a little stronger pooled, mostly through kickers; skill
  positions are even.
- Points is lumpier: the top 5% of disagreements carry 28% of the gain
  (1,768 of 6,373 points).
- Both measures were looked at on the same seasons, so the gap between
  them is partly noise; the case for points is that it is what wins a
  matchup and what a mean-based rule aims at.
- **Decided (Luis, Nov 17): more points.** `backtest endpoint dev` now
  leads with points and its week-bootstrap interval (output in
  `data/derived/endpoint_dev_2018_2024.txt`). Pooled, all six: +0.65
  (week bootstrap +0.27 to +1.03). By season: 2022 +0.55, 2023 +0.57,
  2024 +0.83. Rolling origin: 2021 +0.58, 2022 +0.55, 2023 +0.61, 2024
  +0.85. Same-day line allowance (sensitivity): +0.78. Power on the
  decided run, 2025 + 2026 weeks 1–9: 67% (36% at 2/3 of the edge); 2025
  alone would be 50% (25%).

### Coverage, routes and target location: screened (Nov 17, evening)

`filmroom backtest coverage --check` (`engine/src/filmroom/backtest/coverage.py`).

**Data.** NGS participation through nflverse gives, for 2018–2024, each
pass play's man or zone call, coverage shell, the targeted receiver's route
and pressure. Coverage is known on about 38% of plays through 2022 and 50%
after.
- The file is published after the season (the 2026 file returns 404,
  checked), so live use needs a paid charting feed.
- Pass location and depth from play-by-play are free in-season.
- **Slot vs outside alignment is in none of the free data.**

**League context, 2018–2021, PPR per target.**
- By coverage shell: Cover 0 2.67, Cover 4 1.70, Cover 1 1.69, Cover 3 1.68,
  Cover 2 1.63, Cover 6 1.60, 2-man 1.39.
- By route: wheel and post 2.37, corner 2.32, go 1.99, cross 1.87,
  slant 1.70, in 1.65, angle 1.58, screen 1.58, flat 1.56, out 1.52,
  hitch 1.49.

**Does it persist?** Weeks 1–9 vs 10–18 of the same season, 2018–2021:

| Measure | Split-half r | Units |
|---|---|---|
| Defense man rate | +0.76 | 128 defense-seasons |
| Defense pressure rate | +0.31 | 128 |
| Receiver's target share vs man minus vs zone | +0.32 | 270 receiver-seasons |
| Defense's points per target allowed on a route type | +0.02 | 1,216 defense-season-routes |
| Defense's points per target allowed in a location cell | +0.02 | 601 defense-season-cells |

- **Scheme is a real trait.** A defense's man rate in the first half
  predicts its second half well, and receivers have a modest, real man/zone
  tilt.
- **"Where a defense is vulnerable" is noise.** Points allowed by route or
  by field location don't carry over from one half-season to the next. A
  defense sees about 35 targets a game spread over a dozen routes, so a few
  big plays decide its route numbers.

**Does it beat ESPN?** ESPN's miss on each feature, holding the projection
and the team's implied total fixed. The screen used 2018–2021 only, with
Benjamini–Hochberg at q = 0.10 over 12 slopes:
- **Out:**
  - the receiver's man/zone tilt against this defense's man rate (WR +0.03
    points per SD, TE −0.16);
  - route fit (WR +0.01, TE −0.16, RB +0.23);
  - WR/TE target-location fit;
  - QB vs man rate;
  - QB vs pressure rate.
- **Passed the screen:** WR vs a man-heavy defense (+0.31 points per SD) and
  RB target location (+0.44).
- **Both failed on 2022–2024 close calls:**
  - WR man rate: 49.7% of 3,512 disagreements (47.7–51.5);
  - RB location: 46.3% of 1,606 (43.2–49.6), worse than ESPN.

**Reading.** Coverage and route data describe the game well. They don't
predict where ESPN's number is wrong. For the app this is context: show it,
label it "not in the call". The decided "Matchup location" grid (DESIGN.md,
Signals) shows the same noise, so it belongs in context too.

### Opening lines for pairs across kickoff windows (Nov 17, late)

`filmroom ausbet import | check`, `backtest endpoint transfer`,
`backtest endpoint dev --rule candidate-nov17-open`
(`engine/src/filmroom/ausbet.py`). Output in
`data/derived/endpoint_dev_open_2018_2024.txt`.

**The file.** AusSportsBetting's `nfl.xlsx`, downloaded by Luis in a browser
(the site returns 403 to scripts). *Checked*
- Opening, closing, minimum and maximum lines, totals and moneylines, with
  prices.
- Bookmakers by period (its Notes sheet):
  - Pinnacle, 2014 to Feb 2018;
  - bet365, Sep 2018 to Feb 2025;
  - Betr from Sep 2025.
- Refreshed weekly with games already played; the Nov 17 copy runs through
  MNF Nov 16.
- No kickoff time, and no stamp for when the open was taken.
- Terms: personal use only; don't republish. It stays in `data/raw`
  (gitignored) and never reaches the app.
- Every one of the 5,581 rows matches an nflverse game, on the kickoff's ET
  date and the two teams. A day's slack covers late-Saturday games and
  morning international games.
- Closing lines vs nflverse's, mean absolute difference:
  - 2022–2024: 0.17–0.26 points;
  - 2025 (Betr): 0.93 spread and 1.45 total; 2026: 1.05 and 0.77.
  - Betr's 2025–26 quotes include alternate lines at lopsided prices,
    and 2025 week 5 has no lines (research agent; the gaps checked here).

**When the open counts.** *Assumption*, kept after Luis looked (Nov 17):
- AusSportsBetting gives no fixed time. "Opening" is the first price its
  feed logs once a bookmaker opens the market (a search engine's summary
  Luis found; *Unverified*). The NFL file's Notes sheet has no timing
  convention and no kickoff time (*Checked*).
- Stamped noon ET on the Wednesday on or before kickoff. A week's markets
  normally open after the previous week's games, and the research agent
  found the open reacts to Sunday's results more than to Monday night's.
- Only 1 of 355 weeks has an open stamped after the week's first lock.
- The risk left is a market posted late (a line pulled over a QB question
  and re-posted Thursday or Friday). It matters only for pairs that lock
  on Thursday; the sensitivity that keeps opens out of Thursday locks reads
  +0.80 against +0.86.

**From open to close.** On 2018–2021 games, lines only:
- implied close = +0.28 + 0.981 × open (r 0.947);
- spread close = 1.007 × open;
- the expected close misses nflverse's by 0.99 points on average.

**Do the line slopes carry over?** ESPN's miss per unit, 2018–2021, same
player-weeks:

| Input | On the close | On the open's expected close |
|---|---|---|
| QB implied | +0.44 (0.19–0.65) | +0.28 (0.05–0.52) |
| K implied | +0.09 | +0.02 |
| K spread | +0.05 | +0.08 |
| D/ST opponent implied | −0.54 | −0.52 |

- ESPN seems to price part of the early-week line for QBs; what it misses is
  partly the later move.
- So the open gets its own slope, fit the same way, rather than the close's.
- That choice used 2018–2021 only, before any 2022–2024 run.

**The rule.** `candidate-nov17-open` is the Nov 17 candidate with one
change. In a pair across kickoff windows, the later game's close isn't
public at the pair's lock, so that game's open stands in. If the open
isn't public either, the input nudges nothing, as before.
- 25,304 of 138,743 pairs on 2022–2024 read an open.

**Result, fit 2018–2021, judged 2022–2024.** *Checked*

| | Points per disagreement (week bootstrap) | Right |
|---|---|---|
| All six, pooled | **+0.86** (+0.48 to +1.21) | 54.3% of 9,334 |
| QB/RB/WR/TE | +0.84 (+0.35 to +1.33) | 54.0% |
| QB | +1.46 (+0.68 to +2.21) | 57.0% of 1,810 |
| RB/WR/TE | +0.52 (−0.18 to +1.16) | 52.4% |
| K | +1.04 (+0.51 to +1.59) | 55.8% of 2,686 |
| D/ST | +0.55 (−0.29 to +1.35) | 52.8% |
| Against `candidate-nov17`, same pairs | +0.53 (−0.03 to +1.08) | 52.7% of 3,021 |

- Was +0.65 (+0.27 to +1.03) without opens.
- The open recovers what allowing same-day closes did: that sensitivity now
  reads +0.88.
- Keeping opens out of Thursday locks gives +0.80.
- By season: 2022 +0.69, 2023 +0.83, 2024 +1.06. Rolling origin: 2021
  +0.95, 2022 +0.69, 2023 +0.74, 2024 +1.02.
- Power on the decided run (2025 + 2026 weeks 1–9, points): **91%** at
  this edge, 60% at two thirds of it. It was 67% and 36%.
- Caveats:
  - 2022–2024 has now judged 82 rows of the experiment log (many are
    breakdowns of one run), so the point estimate is optimistic.
  - The gain over the old rule on the same pairs only just touches 0.
  - The held-out seasons' opens are Betr's, noisier than the bet365 opens
    the slopes were fit on, and 2025 week 5 has none. The line source for
    2025–26 needs deciding before the freeze. The options are Betr with
    this open-to-close map, or The Odds API's historical lines at each lock
    (about 14K credits, inside the planned $59 month).

### FantasyPros' Sunday consensus archive (Nov 17, late)

`filmroom fantasypros sunday pull | check`, `backtest endpoint screen
--input fp_gap`, `backtest endpoint dev --rule candidate-fp |
candidate-fp-open` (`engine/src/filmroom/fp_sunday.py`). Outputs in
`data/derived/`: `fp_sunday_check_*.txt`, `endpoint_dev_fp_2018_2024.txt`,
`endpoint_dev_fp_open_2018_2024.txt`.

**The archive.** *Checked*
- FantasyPros' past weekly pages: QB, PPR RB/WR/TE, K and D/ST, 2018–2024 and
  2025–2026 weeks 1–9. That's 900 pages, crawled 5 s apart after reading
  robots.txt.
- Each page embeds the consensus as JSON with one page stamp,
  `last_updated_ts`. 687 of 723 readable 2018–2024 pages are stamped on a
  Sunday, 12:41 PM to 1:01 PM ET, median 12:59.
- The page's team, opponent and kickoff fields are the player's *current*
  ones (a 2022 page has Cooper Kupp on SEA), so only the player id and rank
  fields are used.
- Stamp rule: a page counts from 60 minutes before its stamp, the allowance
  ESPN's projection gets.
  - Thursday, Saturday and morning international players get no consensus.
  - Pages edited after the week's games serve no lock: 2018 weeks 1–2 and
    some 2019–2020 pages.
  - Pages stamped a few seconds after 1 PM ET (2022–2024 have 10–13 a
    season) don't serve that week's 1 PM players.
- 15 pages came back 200 with no players at all. Refetching fixed 9; six
  2021 pages stay empty after two tries.
- 99.2–100% of ranked rows map to an ESPN id (2025–26: K 82%, because
  db_playerids lacks some new kickers).
- Independent check: Sunday ranks vs the same week's Friday scrape
  (DynastyProcess), top 40. Median Spearman 0.983 over 286 pages (2025–26:
  0.987), lowest 0.854, so no week is mislabeled.
- Experts per page grew from about 26 (2018) to about 45 (2024).

**As an input.** `fp_gap` is the consensus rank in ESPN's points (ESPN's
projection at that rank that week) minus ESPN's projection.

**Screen, 2018–2021 only.** ESPN's miss per point of `fp_gap`, holding the
candidate's inputs fixed; Benjamini–Hochberg q = 0.10 over the six
positions:

| Position | Slope (95% CI) | Per 1 SD | p | |
|---|---|---|---|---|
| QB | +0.45 (0.17–0.73) | +0.57 | 0.0015 | survives |
| RB | +0.39 (0.22–0.56) | +0.61 | <0.0001 | survives |
| WR | +0.66 (0.54–0.79) | +0.90 | <0.0001 | survives |
| TE | +0.45 (0.18–0.71) | +0.48 | 0.0010 | survives |
| K | −0.06 | | 0.64 | out |
| D/ST | +0.23 | | 0.32 | out |

The screen ran before the empty pages were refetched (about 2% of the
2018–2021 pages counted as unknown).

**Leak check, 2020–2021.** The same screen with DynastyProcess's Friday
scrape, which is stamped two days earlier, on the same player-weeks:
- Friday: QB +0.15, RB +0.22, WR +0.48, TE +0.35, each interval above 0.
- Sunday: QB +0.12, RB +0.63, WR +0.76, TE +0.33.
- The two gaps correlate 0.47 (QB) to 0.88 (WR).
- So the edge is blending the expert consensus with ESPN. Sunday adds two
  days of news.
- The earlier "FantasyPros ties ESPN" result was about *replacing* ESPN, not
  blending with it.

**Combined test, fit 2018–2021, judged 2022–2024.** Both rules were fixed
before this run, and `candidate-fp-open` was named in advance as the one
that goes forward. *Checked*

| Rule | Points per disagreement | Right | Against its base, same pairs |
|---|---|---|---|
| `candidate-nov17` (before) | +0.65 (+0.27 to +1.03) | 53.3% of 9,821 | |
| `candidate-nov17-open` | +0.86 (+0.48 to +1.21) | 54.3% of 9,334 | +0.53 vs nov17 |
| `candidate-fp` | +0.79 (+0.53 to +1.06) | 53.9% of 18,671 | +0.77 (+0.46 to +1.09) vs nov17 |
| `candidate-fp-open` | **+0.88 (+0.64 to +1.13)** | 54.4% of 18,263 | +0.75 (+0.43 to +1.06) vs nov17-open |

`candidate-fp-open` by group, season and sensitivity:
- QB +1.41 (+0.68 to +2.07);
- RB/WR/TE +0.79 (+0.44 to +1.13), 53.9% of 12,210, the first clear win
  over ESPN at those positions;
- K +1.04; D/ST +0.55 (includes 0).
- By season: 2022 +0.99, 2023 +1.00, 2024 +0.69 (+0.20 to +1.10). Rolling
  origin: 2021 +1.27, 2022 +0.99, 2023 +1.00, 2024 +0.66.
- Same-day closes: +0.90. Opens kept out of Thursday locks: +0.86.
  Same-lock pairs: +0.96.
- Plausibility: right on 57.3% of all 138,743 close pairs (ESPN 56.1%), far
  under the 65% alarm.
- Disagreements doubled (18,263, from 9,334): FantasyPros moves picks at
  RB/WR/TE, where nothing else did.
- Power on the decided run (2025 + 2026 weeks 1–9, points): about 100% at
  this edge, 90% at two thirds of it. 2025 alone: 98% and 75%.
- A freeze would use, refit 2018–2024 and shrunk:
  - `fp_gap` QB +0.44, RB +0.38, WR +0.64, TE +0.45;
  - the QB line +0.33 on the close, +0.08 on the open.

### Two questions from Luis (Dec 10)

**Does ESPN overcorrect after a bad week?** Luis: after a player underperforms, the next
projection "might overcorrect". Exploratory, on the tuning seasons only; not a judged test,
so not in `docs/experiment-log.csv`.
- Method: `data/derived/pf_2018_2024.parquet` (QB/RB/WR/TE player-weeks projected 5+). Each
  row is paired with the player's previous row in the same season, at most two weeks back:
  19,850 rows. Slopes come from `explore.ols`, holding this week's projection fixed;
  intervals resample weeks. The script was a one-off (session scratch, not committed).
- ESPN moves next week's projection by +0.07 (QB), +0.12 (RB), +0.09 (WR) and +0.09 (TE)
  points per point of last week's miss. A 10-point bust costs about a point.
- ESPN's miss this week, per point of last week's miss:

  | Position | Slope | 95% interval |
  |---|---|---|
  | QB | +0.050 | +0.010 to +0.092 |
  | RB | +0.041 | +0.015 to +0.068 |
  | WR | −0.007 | −0.029 to +0.015 |
  | TE | +0.002 | −0.035 to +0.037 |

  Overcorrection would make these negative. QB and RB under-react slightly; WR and TE
  don't move. *Checked*
- After a week 25%+ under projection, the biggest cuts aren't followed by a bounce. Below is
  the mean miss after the cut against the position's usual miss, with a rough ±2 SE (not
  week-resampled):
  - WR cuts of 2–3 points: +0.68 ± 0.78 (n = 290), the one lean toward a bounce;
  - cuts of 3+ go the other way: RB −1.08 ± 0.90 (n = 193), WR −0.82 ± 1.11 (n = 120).
- Blind spot: a player projected under 5 in either week drops out, so the steepest cuts
  are missing.
- This agrees with the trailing-average test (Nov 12) and expected points (Nov 17): ESPN
  isn't fooled by last week's luck.
- **The case behind the question: Stefon Diggs (WAS), 2026 weeks 13–14.** Sources: the
  stored ESPN default-league reads and nflverse.
  - **Week 13:** projected 12.81; he scored 6.0 (3 catches, 30 yards, 5 targets). Daniels
    left after 9 snaps and Mariota played the rest.
  - **Week 14:** projected 10.54. It was already 11.55 on Dec 1, before week 13 kicked off.
    Washington's implied total was about 21 (a home underdog to HOU). Week 13's opening
    line, at TEN, had it at 26.5.
  - **Where the 2.27 points went:** expected TDs fell from 0.47 to 0.25 (−1.3 points),
    yards from 53.7 to 47.4 (−0.6) and catches from 4.67 to 4.30 (−0.4). Projected targets
    rose, from 6.07 to 6.40.
  - **The cut after week 13** was −0.82, the same night Daniels was hurt. ESPN had him
    Questionable for week 14 but still projected him to start.
  - **His season:** projected 11.6 a game on average, scored 12.6. The four weeks with
    Washington's lowest implied totals (16 to 20.75) are four of his six lowest projections.

**Forecast wind for WRs, on top of the frozen rule.**
- The rule: `candidate-fp-open-wrwind`, registered in `2aa80dd` before the run. Command:
  `filmroom backtest endpoint dev --rule candidate-fp-open-wrwind --base candidate-fp-open
  --log`; output in `data/derived/endpoint_dev_wrwind_2018_2024.txt`.
- WR wind weight beside the Q tag and the FantasyPros gap: −0.071 a mph fit on 2018–2021,
  and −0.063 (se 0.015) refit on 2018–2024. Wind costs WRs points beyond ESPN and the
  experts. *Checked*
- Against `candidate-fp-open` on the same 2022–2024 pairs: +0.33 points per disagreement
  (week bootstrap −0.19 to +0.83), right on 53.0% of 3,839 (50.5–55.5%). **It fails the bar**
  set before the run (a lower bound above 0), so it isn't kept. The share right clears 50%
  narrowly, but the decided goal is points (Nov 17). *Checked*
- One gap stands either way: the held-out frame (2025 + 2026 weeks 1–9) has no forecast for
  any outdoor game. So QB and K wind, which are in the frozen rule, were never tested
  there on an outdoor game.

### ESPN projections before 2018, from Luis's sources (Dec 10)

Luis found three GitHub repos with ESPN projections from before 2018 and asked what can be
used, for backtests or anything else. This was exploratory: nothing here is a judged test,
and nothing touches 2025–26. Downloads and scripts stayed in session scratch; the files can
be fetched again from the commits named below.

**The sources.** *Checked*
- **`datascopeanalytics/fantasy-football-projections`** (master, last pushed Jul 2022). It
  was written for two Dec 2014 blog posts on projection accuracy.
  - `scrape-espn.py` read ESPN's old weekly projections page,
    `games.espn.go.com/ffl/tools/projections?scoringPeriodId=&seasonId=`.
  - It took the top 440 by projection, 40 rows a page, with no scoring setting.
- **`FantasyFootballAnalytics/FantasyFootballAnalyticsR`** at `3cb6238` (May 2026).
  - Files: `Data/Historical Projections/ESPN-Projections-2012/2013/2014.csv`.
  - Made by `R Scripts/Projections/ESPN Projections.R`, with `seasonTotals=true`.
- **`BenikaH/FantasyFootball`** at `a485a65`, a fork of `neeasthana/FantasyFootball` (last
  pushed Jun 2017).
  - Files: `data/projections_espn/2015/2016espnprojstats(ppr).csv`.
  - Made by scripts with `seasonTotals=true`.
- None of the three has a license. Like the AusSportsBetting file, anything kept goes in
  `data/raw` (gitignored) and never reaches the app.

| File | What it is | Use |
|---|---|---|
| datascope `projections-espn.csv` | ESPN's weekly projections, 2014 weeks 1–15: 280–346 players a week with ESPN IDs, K and D/ST included | The only weekly file; limits below |
| datascope `fantasypros-projections-*.csv` | 2014 weekly projections from 7 sources, as FantasyPros stored them (`71` = ESPN) | ESPN's copy is worse than the direct scrape, because FantasyPros re-scored the rounded stats; the other sources aren't inputs we use |
| datascope `scoring-espn.csv` | ESPN's 2014 weekly actuals, standard scoring | nflverse has the same, except D/ST and K points |
| FFA `ESPN-Projections-2012/13/14.csv` | Preseason season totals, about 320 players, standard scoring; 2012–13 have no receptions | None: one number a season, and Film Room's calls are weekly |
| BenikaH `2015/2016espnprojstats.csv` | Preseason season totals, 440 players, standard scoring | None, for the same reason |
| BenikaH `…ppr.csv` | The author's own conversion: standard points plus projected catches | None; not ESPN's PPR projection |
| The scrapers | ESPN's old site, shut down in 2018 | Can't be rerun |

FFA's other folders add nothing usable: its actual points (1986–2013) are covered by
nflverse, and its ADP and other sites' season totals aren't weekly.

**The 2014 weekly file.** *Checked*
- **Whole numbers only.**
  - Every stat is rounded to a whole number. The points are ESPN's 2014 standard scoring
    applied to those stats: 1 point per full 10 yards, nothing for a catch.
  - That rebuilds the points exactly for 99.6% of 3,941 QB/RB/WR/TE rows; the rest are QBs
    off by 1.
  - Every WR is projected for exactly 0 or 1 TD.
  - PPR is rebuilt as the points plus the rounded catches.
- **What the format costs.** Measured by showing ESPN's 2018–2024 stat projections the same
  way (stored reads; the 23,909 rows of the backtest pool):

  | Position | Shift | Spread (SD) | Off by 2+ | r with actual, as published | r, as 2014 showed it |
  |---|---|---|---|---|---|
  | QB | −1.8 | 1.5 | 49% | 0.378 | 0.345 |
  | RB | −2.2 | 1.8 | 67% | 0.534 | 0.506 |
  | WR | −1.8 | 1.4 | 54% | 0.479 | 0.451 |
  | TE | −1.8 | 1.1 | 48% | 0.410 | 0.386 |

  In same-position pairs within 3 points, the 2014 format flips ESPN's order in 5% (TE) to
  18% (QB) of pairs, and ties another 17–26%.
- **They're the final pre-game numbers.** All 5 players listed Out or Doubtful are at 0. The
  scrape ran in December, after the games.
- **Joins.**
  - 98.2% of QB/RB/WR/TE rows map to nflverse through DynastyProcess's ID map.
  - ESPN later gave 13 players new IDs, mostly 2014 rookies (Adam Thielen was 17178 and is
    16460 now). All but one are in the map under the new ID, so a name match fixes them.
  - ESPN's own 2014 actuals match nflverse PPR within 1 point 88% of the time; the gap
    comes from whole-point scoring.
- **Coverage.** The file is sorted by projection and ends in zeros, so every player ESPN
  projected is in it. That's 172 QB/RB/WR/TE projected 5+ a week (194 in 2018–2024). Weeks
  16–17 are missing.
- **It's a different ESPN.** 2014 ESPN was less accurate even allowing for the format (r with
  actual: QB 0.28, RB 0.48, WR 0.37, TE 0.26). It also reacted to a bad week about three
  times as much (next table).
- **The rule's inputs for 2014:**
  - closing lines exist (nflverse), and so do Pinnacle's openers (the AusSportsBetting
    file);
  - red-zone use exists;
  - the forecast wind doesn't: JMA's archive starts in 2018;
  - the Q tag exists but meant something else. Until 2016 the report had Probable, and
    Questionable meant about even odds to play;
  - FantasyPros' ranking pages go back. 2014 week 5's PPR WR page has 104 players from 10
    experts, stamped Sun Oct 5, 2014, about 5 AM ET. 2016 week 5 has 16 experts.
  - D/ST is the only position whose whole rule has 2014 inputs, and the file has 401 D/ST
    rows.

**The bad-week check, rerun on 2014.** Same method and pool rule as above; 2,131 rows have
last week's game in the frame. *Checked*

| Position | Next projection moves, per point of last week's miss | This week's miss, per point of last week's |
|---|---|---|
| QB | +0.23 (+0.18 to +0.28) | −0.06 (−0.16 to +0.06) |
| RB | +0.24 (+0.18 to +0.29) | +0.13 (+0.05 to +0.21) |
| WR | +0.26 (+0.24 to +0.29) | −0.04 (−0.09 to +0.02) |
| TE | +0.28 (+0.22 to +0.36) | −0.01 (−0.12 to +0.09) |

In 2018–2024 the next projection moved +0.07 to +0.12. Even reacting three times as much,
2014 ESPN didn't clearly overcorrect, and RB still under-reacted.

**Other routes to 2015–2017.** *Checked*
- **ESPN's API:** `leaguedefaults/1` and `/3` return 404 for 2015, 2016 and 2017; 2018
  returns 200.
- **The Wayback Machine:**
  - It holds 7,584 captures of the old projections page from Sep 2014 to Jan 2018.
  - A 2017 page shows decimal PPR projections, the format we use (Le'Veon Bell, week 3:
    22.6).
  - Coverage is thin. Counting captures from Saturday to Sunday 1 PM ET with no league or
    team filter, only 6 weeks of 2015–2017 have 80+ WRs (2015 weeks 2–4 and 17, 2016 week
    2, 2017 week 9). Most weeks have only the overall top 40.
  - Not worth building.
- **FantasyPros' projection pages** ignore the year and the one-source filter: 2016 week 5
  with ESPN's filter came back as this season's consensus. Its ranking pages do honor the
  year.

**What it means.**
- **Not the fair test.** A 2014 result would measure a different instrument:
  - whole-number ESPN, with no expected-TD information. The FantasyPros gap and implied
    totals partly carry that information, so they'd look better on 2014 than on today's
    ESPN;
  - a more reactive, less accurate ESPN;
  - the old Q tag;
  - no forecast wind;
  - 10 FantasyPros experts instead of 26–45.

  A pass or a fail there says little about the rule on today's ESPN.
- **No new input.** Nothing in these files tells us anything new about today's ESPN.
- **What it is good for:** checking whether an ESPN habit holds across eras, as the bad-week
  rerun did.
- **What would help, if it turns up:** ESPN's weekly projections for 2015–2017, with
  decimals, for 300+ players a week, saved before kickoff. For example, a weekend scrape of
  `games.espn.com/ffl/tools/projections?scoringPeriodId=…`.

### How ESPN's projection moves before a game (Dec 10)

Luis: "is there any way for us to look at how the projection moved", since ESPN's number
changes as the week goes on. This is descriptive only: no outcomes were joined, so no
judged data was used. *Checked*

**What exists.**
- **Hourly, rostered players:** the stored payloads (`data/raw/week_payloads`, pulled with
  `ops/railway/pull`). Each writer run keeps every rostered player's ESPN and Sleeper
  projection, about 169 per league. Coverage: weeks 12 and 13 in full (about 200 players a
  week, roughly 110 readings each), and week 14 from Dec 8 on.
- **Every player, 2–3 times a day, from Nov 12:** the ESPN default-league reads
  (`data/raw/espn_defaults`). Each read carries the upcoming weeks too, so a week's number
  can be followed from two or more weeks out.
- **Sleeper's projections:** about 25 reads a day from Nov 17 (`data/raw/sleeper`).
- **Nothing before Nov 12:** ESPN keeps only its last projection before each game, and 2026
  weeks 1–10 and every earlier season weren't captured.

**What weeks 12–13 show.**
- **Within the game week** (hourly payloads; 348 player-weeks still projected at kickoff):
  - the median player changes once;
  - the net change from first reading to kickoff is 0.09 points at the median and 0.45 on
    average;
  - 25% move 0.5+ points, 10% move 1+, and 4% move 2+;
  - 16 players went to 0 before kickoff (ruled out).
- **When the movement comes** (share of all points moved):
  - Friday 35%, the final injury reports;
  - Wednesday 20%;
  - Sunday 16%, mostly around 8 AM ET;
  - Tuesday 13%, mostly around 1 PM ET;
  - Saturday 9%;
  - Thursday 6%.
- **The biggest moves are injury news and role changes:** Emmett Johnson (KC) 7.7 → 17.6,
  Chris Rodriguez Jr. (JAX) 6.6 → 15.6, Romeo Doubs (NE) 0 → 8.2, Rachaad White (WAS)
  8.3 → 1.7.
- **Before the Tuesday rebuild** (default reads; QB/RB/WR/TE projected 5+ at the end):
  - 7–10 days before that Sunday, the number is 1.3–1.6 points from the final on average,
    and 36–46% are off by 1+;
  - after the rebuild that follows the previous week's games, the gap is 0.7–0.8 points,
    and 12–16% are off by 1+.
  - Diggs's week 14 cut (−0.82) came at that rebuild. It hasn't moved since (10.54 every
    hour from Dec 8).
- **Limits:**
  - rostered players only for the hourly trails;
  - the default reads are uneven in time (some days have none);
  - nothing here says whether the movement predicts the miss. Testing that needs outcomes,
    and these weeks are the fresh 2026 weeks a future input may be judged on.

### FFToday's weekly projections (Dec 10, Luis's find)

Luis found FFToday's weekly projection pages (`fftoday.com/rankings/playerwkproj.php?Season=
&GameWeek=&PosID=&LeagueID=`), scored in his custom FFToday league set to ESPN PPR. His
reading was that they are ESPN's final pre-kickoff projections. They aren't. *Checked*
- **They're FFToday's own projections.** The scoring is ESPN PPR, but the numbers are
  FFToday's.
  - 2026 week 12 RBs: 49 of 50 match ESPN players by name. FFToday is 1.67 points from
    ESPN's last pre-kickoff number on average, and only 3 of the 49 land within 0.05
    (correlation 0.92).
  - Jahmyr Gibbs (FFToday 25.6, ESPN 25.61) is one of those 3: a coincidence. Others: Bucky
    Irving 17.7 vs 20.97, James Cook 18.4 vs 14.18, Quinshon Judkins 11.6 vs 15.68.
  - The table is full PPR: 102 rush yards, 1.1 rush TD, 4 catches, 36 yards and 0.2 receiving
    TD give Gibbs's 25.6. No adjustment is needed.
- **Format by era** (week 5 pages sampled each season):
  - 2010–2018: everything in whole numbers, yards in steps of 5, every WR at 0 or 1 TD, and
    points in whole or half points;
  - 2019–2022: exact yards, but whole TDs;
  - 2023–2026: TDs to one decimal (Justin Jefferson 0.8, Ja'Marr Chase 0.7).
- **Pages:** QB, RB, WR, TE, K and IDP; 50 rows a page. A week has about 60 RBs and 95 WRs. The
  two RB pages for 2026 week 12 hold 50 of the 55 RBs ESPN projected 5+.
- **No IDs and no timestamps.** Players join to ESPN by name and team.
- **The archive keeps the pre-game numbers.** Wayback captures taken before kickoff,
  compared stat line by stat line with today's pages:
  - about 3–6 hours before Sunday kickoffs: 2018 week 4 RBs, 48 of 49 identical; 2018 week 5
    WRs, 50 of 50; 2026 week 10 WRs, 48 of 49;
  - 1–3 days before: 2021 week 6 RBs, 49 of 49; WRs, 48 of 48; 2026 weeks 11–12 RBs, 40 of
    47 and 45 of 49, the rest moved by mid-week news;
  - so there's no sign of edits after the games. FFToday does update until close to kickoff
    (Jay Ajayi, 2018 week 4, changed in the last 3 hours), so the time of the final number
    isn't known exactly.
- **Terms:** robots.txt is comments only (no rules, no content signals), there's no terms
  page, and the footer says "All rights reserved". Treat it like the AusSportsBetting file:
  private research only, in `data/raw`, never in the app.

**What it can and can't do.**
- **It can't replace ESPN's numbers, now or historically.** Film Room's calls adjust the
  ESPN projection Luis's league shows. FFToday's history is a different forecaster's
  history, so it can't stand in for ESPN's pre-2018 seasons.
- **It can be tested as an input,** the way the FantasyPros gap was: "FFToday's number
  minus ESPN's", per position.
  - The order: screen on 2018–2021, register the candidate with its bar, then run
    `endpoint dev` against `candidate-fp-open` on 2022–2024.
  - If it earns a weight, it becomes one more term in the rule. Nothing else in the formula
    changes.
- **Caveats for that test:**
  - through 2022 the whole-number TDs add up to ±3 points of rounding to the gap at WR and
    TE, so a gap built on yards and catches only may be cleaner;
  - the final number's time is unknown, which matters most for Thursday and Monday
    players;
  - FantasyPros' consensus may already include FFToday's view, so the two inputs may
    overlap.
- **2010–2017 adds nothing for the rule.** There are no ESPN numbers to pair with those
  seasons, apart from datascope's whole-number 2014 file.

**The screen, defined before any result (Dec 10; Luis: "yes start the download and the
screen").**
- **Data:** FFToday's QB, RB, WR and TE pages for 2018–2024, every page of each week
  (`filmroom fftoday pull`, `engine/src/filmroom/fftoday.py`). They're stored in
  `data/raw/fftoday`; the tests use made-up pages.
- **Input `fft_gap`:**
  - FFToday's stat line in ESPN's default PPR scoring, minus ESPN's projection.
  - The scoring: 0.04 a passing yard, 4 a passing TD, −2 an interception, 0.1 a rushing or
    receiving yard, 6 a rushing or receiving TD, 1 a catch.
  - Fumbles and two-point conversions are left out because FFToday doesn't project them.
  - FFToday's own points column isn't used: its PPR preset gives 0.05 a passing yard. For
    RB, WR and TE the recomputed points equal the column.
- **Timing:** known at the player's own lock and not before, as ESPN's stored projection
  is.
- **Matching:**
  - same week and team, same name (case, punctuation and Jr./II ignored); then
  - same week, team and position, with the same first initial and last name;
  - one row to one player;
  - plus a short table of renamed players, built from the coverage check, which reads no
    results.
- **Screen:**
  - `endpoint screen --rule candidate-fp-open --input fft_gap`, on 2018–2021 only;
  - per position, ESPN's miss regressed on `fft_gap`, holding ESPN's projection and the
    frozen rule's inputs fixed (`fp_gap` included);
  - Benjamini-Hochberg at q = 0.10 over QB, RB, WR and TE. FFToday has no K or D/ST pages,
    so those positions are left out of the screen.
- **If a position survives:** register `candidate-fp-open-fft`, the frozen rule plus
  `fft_gap` at the surviving positions. Judge it with `endpoint dev --rule
  candidate-fp-open-fft --base candidate-fp-open` on 2022–2024.
- **Bar for that run, set now:** the week-bootstrap 95% lower bound of points gained per
  disagreement must be above 0, the same bar as the WR wind retest. A pass only sends it on
  to a judged run on seasons it hasn't seen.
- **If nothing survives:** FFToday adds nothing beyond the current rule, and it stops
  there.
- **One input only.** A touchdown-free gap (yards and catches only) would be a second look
  at the same data, so it isn't screened.

**The download and the matching (Dec 10).**
- 773 pages, every one a normal response, none unreadable; 28,605 rows.
- The run paused 37 times, 9.1 hours in all, mostly in 2023–2024 (08:00–16:40 UTC). There
  were no refusals. Either the site stopped answering or the Mac slept.
- **Coverage:** FFToday has a number for 88–100% of the backtest's player-weeks (ESPN
  projected 5+), depending on season and position: QB 99–100%, RB 96–98%, TE 93–98%, WR
  88–95%.
  - The ESPN players left unmatched are mostly late changes FFToday didn't project: backup
    QBs (Colt McCoy, Cooper Rush) and players ruled out (Todd Gurley, 2019 week 7).
  - No unmatched row has its name on another team that week.
- **Matches:** 22,669 on the name, 102 on initial and last name. The seven pairs matched
  on initial and last name are all the same player (Gabe/Gabriel Davis, Mitch/Mitchell
  Trubisky, Will Fuller/William Fuller V and others).
- **Three renames** (`fftoday.RENAMES`): Robbie Chosen/Robby Anderson, Deonte
  Harty/Harris, Olabisi/Bisi Johnson. They were found by pairing unmatched rows with
  unmatched players on the same team, position and week.
- **FFToday against ESPN** (projections only, no results):
  - 2018–2022: 1.9–3.6 points apart on average (correlation 0.78–0.89);
  - 2023–2024, when FFToday's TDs gain a decimal: 1.3–1.7 points apart (0.83–0.92).

**The screen's result (Dec 10): QB survives; RB, WR and TE don't.**
`endpoint screen --rule candidate-fp-open --input fft_gap --log`, 2018–2021. These are
points of ESPN's miss per point of `fft_gap`, beyond the frozen rule's inputs:

| | n | Slope [95%] | Per 1 SD | p | |
|---|---|---|---|---|---|
| QB | 2,081 | +0.222 [+0.082, +0.349] | +0.56 pts | 0.0011 | survives |
| RB | 3,695 | +0.048 [−0.025, +0.118] | +0.16 | 0.19 | out |
| WR | 5,583 | +0.045 [−0.023, +0.105] | +0.18 | 0.17 | out |
| TE | 1,920 | +0.016 [−0.082, +0.112] | +0.05 | 0.75 | out |

- At RB, WR and TE, FantasyPros' consensus already in the rule seems to carry what
  FFToday knows. On Nov 17, FantasyPros' slopes there were +0.39 to +0.66.
- **Two exploratory looks at QB, after the screen** (logged; they change nothing):
  - by season: 2018 +0.20, 2019 +0.34, 2021 +0.30, and 2020 about 0 (+0.05);
  - without the 81 gaps beyond 5 points: +0.21 [+0.06, +0.36].
- **What's next, as registered:** `candidate-fp-open-fft` (the frozen rule plus `fft_gap`
  at QB), judged against `candidate-fp-open` on 2022–2024 with the bar above. Not run yet:
  that waits on Luis.
- **Two things to weigh before that run:**
  - **The format changes inside the dev seasons.** The slope is fit on whole-TD years.
    2023–2024's gaps are about a third smaller, so the weight may not carry over; the dev
    run would show it.
  - **Live use is a separate question.** The app would have to read FFToday's QB page
    before each lock. Its terms are unclear (no terms page, "All rights reserved"), so a
    pass on 2022–2024 wouldn't put it in the app without his decision on that.

**The QB run (Dec 10; Luis: "yes run the qb test"): fails its bar, not added.**
- `candidate-fp-open-fft` was registered in `4477aaa` before the run. Then: `endpoint dev
  --rule candidate-fp-open-fft --base candidate-fp-open --log`, fit on 2018–2021, judged
  on 2022–2024.
- **Against `candidate-fp-open` on the same pairs:** +0.43 points per disagreement (week
  bootstrap −0.59 to +1.48), right on 52.1% of 547 disagreements.
  - The bar was a lower bound above 0, so it fails.
  - Adding FFToday changes a QB call about 10 times a week across every close QB pair in
    the league. That's too rarely to show a reliable gain in three seasons.
- **The input itself holds up:**
  - fit on 2018–2021, the slope is +0.218;
  - refit on 2018–2024, it's +0.184 (se 0.055).
  - So FFToday does see something about QBs that ESPN, FantasyPros and the lines miss,
    including in the decimal-TD years. Picking on it just doesn't gain measurably.
  - This is the same pattern as WR wind earlier today.
- **For reference (the new rule against ESPN):**
  - pooled, +0.89 points per disagreement (+0.64 to +1.14), right on 54.4%;
  - at QB, +1.54 (+0.86 to +2.20), right on 56.9% of 2,040;
  - the frozen rule's QB on the same seasons is +1.41 (+0.68 to +2.07).
- **What stays:** the frozen rule is unchanged. The FFToday archive and `fft_gap` stay in
  the backtest. Nothing in the app reads FFToday.

### Where accuracy could still come from: free items 1–3 (Dec 10)

Luis asked for an in-depth look at what else could improve accuracy. He said "yes start the
free items 1-3": (1) a consensus for pairs that lock before the Sunday FantasyPros read,
(2) the Sleeper rewrite check and then Sleeper as an input, (3) the D/ST and first-game-back
screens.

**Two exploratory measurements behind the list.** These use 2018–2024 only, from one-off
scratch scripts that aren't committed. Nothing is logged.
- **About a fifth of close pairs lock before the Sunday read.** Of the same-position QB/RB/WR/TE
  close pairs, 26% have no FantasyPros number for either player at the lock: Thursday locks
  are 12.6% of pairs, Saturday 4.3%. The Sunday player's Q tag isn't out at a Thursday lock
  either. With `candidate-fp-open` (fit 2018–2021, 2022–2024):

  | RB/WR/TE pairs locking | Share of pairs | Rule disagrees with ESPN | Gain per disagreement |
  |---|---|---|---|
  | Sun–Tue | 79.8% | 13.3% of pairs | +0.83 (+0.45 to +1.18) |
  | Wed–Sat | 20.2% | 3.5% of pairs | +0.91 (−0.92 to +1.73) |

  So the early calls are mostly ESPN's own pick.
- **The Q penalty isn't coming from inactive players.** ESPN's average miss for
  Q-tagged players who played, against untagged players:

  | Position | Q-tagged, played | Untagged |
  |---|---|---|
  | QB | −2.53 (96) | −0.31 |
  | RB | −1.41 (366) | −0.46 |
  | WR | −1.85 (718) | −0.19 |
  | TE | −1.41 (196) | −0.09 |

  Inactive Q players almost never reach the frame (11 rows): ESPN's stored projection drops
  them under 5. So the penalty is for players who play, and the Dec 9 reading of the tag
  from before inactives is right.

**Item 2: the Sleeper rewrite check (planned Nov 24, never run).**
- Data: 2026 weeks 11–13, Sleeper's archive as served Dec 10, against our own copies.
  The tick's lock reads and the writer's reads were saved a median 1.0 hour before each
  player's kickoff. 1,132 player-weeks.
- Identical (within 0.01): 69.1%. Mean difference 0.07 points, largest 3.99. Among players
  our copy projected 5+: 62.5% identical, mean difference 0.06.
- The 345 changed rows that have a result moved toward it 48% of the time. Error against
  the result: 4.02 for our copy, 4.02 for the archive.
- **Reading:** the archive is Sleeper's last pre-game number plus small edits that don't
  follow the results, like ESPN's post-kickoff edits. It hasn't been rewritten with the
  results. Older seasons are assumed to behave the same, which this check can't show.
  Sleeper can be screened as an input.

**Item 1: an earlier consensus for early locks.**
- **FFToday can't be it.** Wayback copies taken 1–3 days before kickoff found 40 of 47 and
  45 of 49 RBs unchanged in 2026 weeks 11–12. The rest had moved on mid-week news. So
  FFToday's archived final number wasn't public at a Thursday lock; using it there would be
  lookahead. Sleeper's archive is the same kind of number. Both stay unknown at an earlier
  partner's lock, as `fftoday.py` already rules.
- **FantasyPros' mid-week scrape can, at Saturday locks.** DynastyProcess's scrapes
  (`fantasypros.load_weekly`) are Thursdays in 2020 (16) and Fridays from 2021 (15–22 a
  season), with no time of day. Nothing archived is earlier than Friday, so Thursday locks
  stay without a consensus until we save our own Thursday read.
- **Input `fp_fri`** (`endpoint.with_fp_fri`):
  - the scrape's order of `ecr` within the week's position page, as ESPN's points at that
    rank, minus ESPN's projection, read the same way as the Sunday `fp_gap`;
  - public at the end of the scrape day (UTC);
  - the scrape's pages are DynastyProcess's `weekly-*`, whose scoring format isn't stated.
- **Coverage, no results read:**
  - known at the player's own lock for 0% of QB/RB/WR/TE player-weeks in 2018–2019, 62% in
    2020, 86% in 2021, and 69–85% in 2022–2024;
  - in 2022–2024 it gives at least one player a number in 10.7% of same-position close
    pairs: 46% of Saturday-lock pairs, and 10% of Sunday pairs whose Sunday page wasn't out;
  - it reaches no Thursday pairs.
- **Registered before any result:** `candidate-fp-open-fri`. It's the frozen rule with
  `fp_fri` as `fp_gap`'s fallback when the Sunday page isn't public at a pair's lock, as
  the opening line stands in for the close.
  - The fallback gets its own weight, fit on 2018–2021 (mostly 2020–2021 rows).
  - `endpoint.fit` now fits a non-line fallback on its own, so the opening lines' weights
    are unchanged (tested).
- **Run:** `endpoint dev --rule candidate-fp-open-fri --base candidate-fp-open`.
  - **Bar, set now:** the week-bootstrap 95% lower bound of points gained per disagreement
    must be above 0.
  - A pass only sends it on to a judged run on seasons it hasn't seen.
- **Thursday:** the server would have to save a Thursday FantasyPros read from now on (a
  separate server change; it needs a deploy).

**Items 2 and 3: the screens, defined before any result.** Each is
`endpoint screen --rule candidate-fp-open --input ...` on 2018–2021. It regresses ESPN's
miss on the input, holding ESPN's projection and the frozen rule's inputs at that position
fixed.
- **`sleeper_gap`:**
  - Sleeper's archived PPR projection minus ESPN's (`endpoint.with_sleeper`);
  - known at the player's own lock;
  - screened at QB, RB, WR, TE and K, with Benjamini-Hochberg at q = 0.10 over those
    positions. Sleeper has no D/ST;
  - Sleeper's PPR counts an interception −1 against ESPN's −2. That adds noise at QB, not a
    bias the regression can't absorb;
  - known for 73% of 2018 player-weeks and 89–100% from 2019 on.
- **D/ST, three inputs on the opponent's offense** (`endpoint.with_dst_inputs`):
  - `opp_sack_rate`: sacks taken per dropback in its earlier games this season;
  - `opp_to_pg`: interceptions thrown plus fumbles lost, per game, in its earlier games this
    season;
  - both are read at the week's first lock and null before its first game;
  - `opp_qb_out`: 1 when the QB with the most attempts in its last game is listed Out or
    Doubtful on this week's final report. It's public at kickoff − 24 h. A starter moved to
    injured reserve isn't on the report and reads 0.
  - Weekly rosters were the first choice for `opp_qb_out`, but their game-day inactive
    status starts only in 2019–2020: 0.9% of 2018 D/ST weeks against 8–10% later. Changed
    before any result. On the report it's 1 in 65 of 2,109 D/ST weeks, so it's thin.
  - The three are screened as one family: Benjamini-Hochberg at q = 0.10 over the three
    (`endpoint.screen_family`).
- **`first_back`** (`endpoint.with_first_back`):
  - 1 when the player took offensive snaps for his team earlier this season but none in its
    most recent game (a bye doesn't count); 0 otherwise; null in the team's first game;
  - read at the week's first lock, from nflverse snap counts mapped to gsis ids through
    weekly rosters;
  - screened at QB, RB, WR and TE, with Benjamini-Hochberg at q = 0.10 over the four;
  - 1 for 1,014 player-weeks in 2018–2024 (QB 142, RB 298, WR 449, TE 125).
- **Injury type isn't screened.** Split by injury, the Q-tagged players who played leave
  tens per group.
- **If a position survives:** register `candidate-fp-open-<input>`, the frozen rule plus
  the input at the surviving positions. Judge it with `endpoint dev --rule ... --base
  candidate-fp-open` on 2022–2024.
  - **Bar, set now:** the week-bootstrap 95% lower bound of points gained per disagreement
    must be above 0.
  - A pass only sends it on to a judged run on seasons it hasn't seen. Where that run
    happens is Luis's open call.
- **If nothing survives:** the input stops there.
- Up to four dev runs come out of this. Each is judged on its own bar, as before, so one
  could pass by chance; the judged run is what guards against that.

**The screens' results (2018–2021, logged).**

| Input | Position | Slope per unit | p | |
|---|---|---|---|---|
| `sleeper_gap` | QB | +0.299 [+0.081, +0.500] | 0.005 | survives |
| | RB | +0.175 [+0.042, +0.314] | 0.012 | survives |
| | WR | +0.209 [+0.074, +0.343] | 0.002 | survives |
| | TE | +0.394 [+0.157, +0.603] | 0.0005 | survives |
| | K | +0.133 [−0.153, +0.393] | 0.34 | out |
| `opp_sack_rate` | D/ST | −7.7 [−25.6, +8.6] | 0.38 | out |
| `opp_to_pg` | D/ST | −0.26 [−0.84, +0.40] | 0.42 | out |
| `opp_qb_out` | D/ST | −0.45 [−2.31, +1.80] | 0.67 | out |
| `first_back` | QB | −0.18 [−1.95, +1.57] | 0.84 | out |
| | RB | +0.95 [−0.14, +2.07] | 0.09 | out |
| | WR | +0.40 [−0.63, +1.34] | 0.42 | out |
| | TE | +0.03 [−1.47, +1.70] | 0.97 | out |

- **Sleeper sees something FantasyPros and the rest don't**, at all four skill positions:
  about a fifth to two fifths of a point of ESPN's miss per point of the gap. It goes on to
  its dev run as `candidate-fp-open-sleeper` (QB, RB, WR, TE).
- **D/ST:** nothing on the opponent's offense adds to its implied total, which already
  prices it.
- **First game back:** no clear effect at any position. RB leans toward ESPN
  under-projecting returning RBs (+0.95 points of miss), but it isn't significant over four
  tests. The pinned item in `DESIGN.md` is marked as screened.

**The two dev runs on 2022–2024 (logged; output in
`data/derived/endpoint_dev_fp-open-fri_2018_2024.txt` and `..._fp-open-sleeper_...`).** Each
is judged against `candidate-fp-open` on the same pairs, with its picks in place of ESPN's.

| Rule | Points per disagreement (week bootstrap) | Right | Disagreements | Bar |
|---|---|---|---|---|
| `candidate-fp-open-fri` | +0.88 (+0.03 to +1.67; cluster t +0.04 to +1.72) | 55.2% | 1,170 | **passes** |
| `candidate-fp-open-sleeper` | +0.19 (−0.20 to +0.59) | 51.9% | 5,397 | fails |

- **The Friday fallback passes, barely.**
  - Its fitted weights are QB +0.10, RB +0.23, WR +0.41 and TE +0.37 a point, against the
    Sunday page's +0.45, +0.38, +0.65 and +0.47.
  - Against ESPN, the rule with it gains +0.89 per disagreement (+0.63 to +1.13), as
    without it: the 1,170 changed picks are under 1% of the close pairs.
  - Two dev runs were judged today. Each had its own bar, so one passing by chance is
    possible; the judged run is the check.
  - **A judged run has little power anywhere we have now.** Saturday games are mostly
    weeks 15–17, so 2026 weeks 10–14 add almost nothing. A rough count for 2025 + 2026
    weeks 1–13 is about 700 changed picks, which gives roughly a one-in-three chance of
    clearing the bar even if the +0.88 is real. Where it runs is Luis's call.
  - **To be live, the server would need a Friday or Saturday read.** The mid-week copy
    that the tick now saves at Saturday locks is that read, if Luis adopts the fallback.
- **Sleeper fails**, the same pattern as WR wind and FFToday's QB gap: a real slope, but
  the picks it changes don't gain reliably.
- **The rule is unchanged.**

### The injury itself: a cost for each kind of injury (Dec 10, defined before any result)

Luis: "not all injuries or Q designations are created equal… a qb coming off a hamstring
strain might fare a little worse than… a mild ankle sprain". The rule has one Questionable
weight for every injury. This morning's plain first-game-back flag was out at the screen.

**His answers (Dec 10, one round):**
- Test both situations: playing while Questionable, and the first game back.
- Learn each injury's cost on 2009–2017, before ESPN's projections are stored.
- Use fixed body-part groups.
- Use the last practice of the week as the severity stand-in.

**What the data allows (coverage only, no outcomes):**
- nflverse's reports for 2009–2017 name the injury on every Questionable row and the
  practice status on every row.
- **Up to 2015 there was also a "Probable" status.** Today's Questionable covers what were
  then Questionable and part of Probable, so the 2009–2015 learning set takes both, with a
  separate average cost for each status and era.
- **"Played":** an offensive snap from 2012 (snap counts start then). For 2009–2011, a
  stats row. On 2012–2017 that row is missing for 2.4% of player-games with 20+ snaps.

**The groups (fixed now).** The label's first body part, with left/right dropped:

| Group | Labels |
|---|---|
| leg muscle | hamstring, calf, groin, quadricep, thigh, hip, glute, pelvis |
| ankle/foot | ankle, foot, toe, heel, arch, achilles |
| knee/lower leg | knee, shin, fibula, tibia, lower leg |
| upper body | shoulder, back, ribs, chest, pectoral, abdomen, oblique, core, hernia, hand, finger, thumb, wrist, elbow, forearm, arm, biceps, triceps, collarbone, sternoclavicular, kidney, spleen, stomach |
| head/neck | concussion, head, neck, stinger, eye, jaw, nose, ear, face, cheek, chin, teeth |
| illness/other | illness, not injury related (rest, personal, coach's decision), covid, anything else |

**Practice:** the report's last practice status (did not practice, limited, full). A blank
status counts as the average.

**Step 1: learn the costs on 2009–2017 (regular season; QB, RB, WR and TE).**
- **Baseline:** his average PPR points in the games he played earlier that season (at least
  two). Only baselines of 5 or more points count.
- **Expected points:** baseline plus a per-position straight line in the baseline (for
  regression to the mean). It's fit on players with no game status that week who weren't
  returning.
- **The cost:** points minus expected, divided by expected (a share of the expected
  points).
- **Playing while listed** (Questionable, or Probable before 2016, and played): the cost is
  fit on a separate average for each status and era (Probable before 2016, Questionable
  before 2016, Questionable 2016–2017). Each injury group and practice level adds a
  deviation from the weighted average.
- **First game back** (as this morning: played for the team earlier this season, not in its
  last game):
  - The injury is the label on his last report row between his last game and this one.
    None found counts as "not listed" (injured reserve, suspension and the like).
  - Practice is the status on this week's report. Not on the report counts as full.
  - The model is an overall average plus group and practice deviations.
- **Shrinkage:** each deviation is shrunk like the rule's weights, by 1 − se²/deviation²
  (week bootstrap, 500 draws; floor 0).

**Step 2: the two inputs, in points, for 2018 on.**
- **`inj_q`:** for a Questionable player, (his group's deviation + his practice level's
  deviation) × ESPN's projection. 0 if he isn't Questionable; null at K and D/ST. Known with
  `q_tag` (kickoff − 24 h).
- **`inj_back`:** for a first-game-back player, the same from the first-game-back costs.
  0 otherwise. Known at the later of the week's first lock and kickoff − 24 h.
- Both measure only how much one injury differs from the average. The rule already has the
  average: `q_tag` for Questionable, and the first-back flag was null.

**The bar, as always:**
- Screen `inj_q` and `inj_back` at QB, RB, WR and TE on 2018–2021 over
  `candidate-fp-open`: eight tests in one Benjamini-Hochberg family at q = 0.10.
- Survivors are registered as `candidate-fp-open-inj` before a dev run on 2022–2024
  against `candidate-fp-open` on the same pairs. Bar: the week-bootstrap lower bound of
  points per disagreement above 0.
- A pass only sends it to a judged run, as with the Friday fallback.

**Expected power is low.**
- 2018–2021 has about 790 Questionable players who played, about 55 of them QBs. A
  QB-only effect like Luis's hamstring example can't be seen at QB alone.
- The groups are pooled across positions in step 1 for that reason.

**Live use, if it ever passes:** the app would need the body part and practice status
before each lock. nflverse's current-season reports lag (the Wednesday Q check sometimes
waits on them), so a live source would have to be found first.

**Results (Dec 10).** Learned table: `filmroom backtest endpoint injury-costs`; output in
`data/derived/injury_costs_2009_2017.txt` and `endpoint_screen_injury_2018_2021.txt`.

*Step 1, 2009–2017.* Points against expected, as a share of the expected points.
Deviations are from the average and are shown with their shrunk values.

| Playing while listed (3,748) | Deviation | Shrunk |
|---|---|---|
| average: Probable before 2016 (2,537) | −2.6% (se 1.5) | |
| average: Questionable before 2016 (790) | −10.4% (se 2.8) | |
| average: Questionable 2016–2017 (421) | −4.3% (se 3.8) | |
| leg muscle (811) | −0.3% | 0 |
| ankle/foot (953) | −0.7% | 0 |
| knee/lower leg (645) | −4.2% (se 2.3) | −2.9% |
| upper body (940) | +0.9% | 0 |
| head/neck (171) | +13.5% (se 5.2) | +11.6% |
| illness/other (228) | +1.7% | 0 |
| did not practice / limited / full | −1.0% / −1.4% / +0.9% | 0 / 0 / 0 |

| First game back (826) | Deviation | Shrunk |
|---|---|---|
| average | −21.0% (se 2.5) | |
| leg muscle (159) | +3.6% | 0 |
| ankle/foot (130) | −7.5% (se 4.6) | −4.7% |
| knee/lower leg (100) | +3.0% | 0 |
| upper body (121) | −1.3% | 0 |
| head/neck (94) | +36.8% (se 6.8) | +35.6% |
| illness/other (13) | −6.5% | 0 |
| not listed (209) | −14.9% (se 5.1) | −13.1% |
| did not practice / limited / full | ≈ 0 | 0 |

- **A hamstring doesn't cost more than an ankle**, for players who play Questionable
  (leg muscle −0.3%, ankle/foot −0.7%). Only knee leans worse.
- **Head and neck run the other way.** A concussed player who is cleared and listed
  Questionable plays like a healthy one.
  - The head/neck return number is partly an artifact of the baseline. The baseline counts
    the game he got hurt in, and a concussed player usually leaves that game early, so his
    baseline is too low. This was fixed in the definition before any result, so it stands
    as defined; it only weakens the input.
- **Returning without a listed injury** (injured reserve, suspension) costs more than the
  average return.

*Step 2, the screen on 2018–2021 over `candidate-fp-open` (logged): all eight out.*

| Input | QB | RB | WR | TE |
|---|---|---|---|---|
| `inj_q` | p = 0.99 | p = 0.88 | +2.99 (−0.70 to +5.79), p = 0.07 | p = 0.77 |
| `inj_back` | p = 0.97 | p = 0.53 | p = 0.50 | p = 0.51 |

- No survivors, so there's no dev run. The rule is unchanged.
- The inputs barely vary: after shrinkage, only head/neck and knee move `inj_q` (SD 0.06–0.08
  points).

**Looked at after the screen (descriptive, not a test).** On 2018–2021, ESPN's mean miss
for the 805 Questionable players who played:
- **By group:** leg muscle −1.2 (246), ankle/foot −1.8 (188), upper body −0.9 (177),
  knee −2.2 (124), illness/other −3.5 (36), head/neck −1.4 (34). Nothing stands apart
  given the se (0.5–1.2).
- **By last practice:** full −0.4 (134, se 0.65), limited −1.7 (585, se 0.27),
  did not practice −2.8 (75, se 0.86).
  - The gap between full and none is about 2.2 se, the one pattern that looks like
    something. But 2009–2017 doesn't back it: in 2016–2017, after Probable ended,
    Questionable players lost 4–6% at every practice level (34–275 each, se 4–16%).
  - Testing it fairly would need a new input defined now. 2018–2021 is already seen for
    it, so 2022–2024 would be its only clean test, and few picks would change (Questionable
    players are about 5% of the rows). Luis's call.

**Practice status as its own input (Dec 10, Luis: "yes test q players' status as its own
input on 22-24"). Registered before any 2022–2024 result.**
- **`q_prac`:** a Questionable player's last practice on the final report: full +1,
  limited 0, did not practice −1. A blank status and every player who isn't Questionable
  get 0; K and D/ST get null. Known with `q_tag` (kickoff − 24 h).
  - It's one number with even steps, so one weight per position. The 2018–2021 look had
    roughly even steps.
- **`candidate-fp-open-qprac`:** the frozen rule plus `q_prac` at QB, RB, WR and TE.
  - Weights are fit on 2018–2021 as usual. There's no screen, since 2018–2021 is already
    seen for this.
  - Judged on points against `candidate-fp-open` on the same 2022–2024 pairs.
  - Bar: the week-bootstrap 95% lower bound of points per disagreement above 0. A pass
    only sends it on to a judged run.
  - The log records it as defined after a look (`TUNED_AFTER_SEEING`).
- **What 2022–2024 has already seen:** on Nov 17, a related quick check on 2018–2024 (last
  practice did not practice or limited; `docs/edge-research.md` §1.2) found "nothing clear
  beyond the tag". That look was null and didn't shape this input.
- **Live use, if it passes:** the app would need each Questionable player's last practice
  before his lock (the same open question as for the injury groups).

**Result (Dec 10, logged; output in `data/derived/endpoint_dev_fp-open-qprac_2018_2024.txt`):
fails, not added.**
- Against `candidate-fp-open` on the same 2022–2024 pairs: **−0.16 points per disagreement
  (−1.26 to +0.94), right on 50.3% of 792.**
- Fit on 2018–2021, where the pattern was seen, the weights are large: QB +1.51, RB +1.84,
  WR +0.59 and TE +2.42 points a step.
- Refit on 2018–2024, the raw slopes roughly halve: QB +0.89 (se 1.53), RB +0.99 (se 0.66),
  WR +0.82 (se 0.42), TE +1.11 (se 0.84). Practice still leans the expected way at WR, but
  most of what 2018–2021 showed doesn't hold.
- It's the same pattern as WR wind, FFToday and Sleeper: a slope, but the picks it changes
  don't gain. The rule is unchanged.

### Other sources looked at (Nov 17, research agent)

*Researched* by a research agent; the xlsx facts above were re-checked here.
- **ThompsonJamesBliss/WeatherData:**
  - observed hourly weather per game, 2000–2020 (Meteostat), plus a stadium
    table with field azimuths; no license.
  - Check-only (DESIGN check 5): on 2018–2020 outdoor games, station wind
    correlates 0.68 with our JMA forecast, and precipitation 0.58.
  - The stadium table is a weak seed: 20 of 47 recent outdoor venues are
    missing, and several azimuths are placeholders.
- **fivethirtyeight/nfl-elo-game:** Elo through Feb 2021, no QB adjustment.
  Its implied spread is much further from the close than the opening line
  is (r 0.84). Skip.
- **andrew-shimshock/FantasyFootballPerformancePredictor:** preseason
  season totals for 2023–24, no license. Skip.

## Brand and name (Nov 17, brand agent)

*Researched* by a brand agent for canvas page b1; App Store results read
Nov 17.
- **"Film Room" is crowded on the App Store:**
  - The Film Room: Football IQ (NFL trivia, May 2026);
  - Catapult Film Room (Nov 9, 2026);
  - FilmRoom by StrideSports (Nov 10, 2026);
  - ClipCoach - Film Room, Friday Night Film Room, Pickleball Film Room,
    and FilmRoom (entertainment).
- **In media:** ESPN's "Coaches Film Room" on the CFP MegaCast, Yahoo's
  "Fantasy Film Room" segment, and FantasyPros podcast episodes titled
  "The Film Room".
- **Trademark:** FILM ROOM (serial 90562515, class 41, an individual) seen on
  Justia, not checked live; no software-class filing was found. A lawyer's
  search is the real check.
- **So the symbol has to carry the brand,** and should survive a rename.
  Nov 18, Luis: the name is not a problem; none of those apps is a fantasy
  app (a football-IQ quiz, video and replay tools for teams). What's left:
  App Store names must be unique, so "Film Room" may need a suffix if it
  is taken.
- **Survey of the top 28 App Store icons for "fantasy football":** about 11
  blue or navy tiles, 12 with words, 10 letter monograms, 7 shields. None
  uses a ▲, a field in perspective, chalk, a flap board or film.
- **Why round 13's icons failed:**
  - thin outlines on near-black;
  - generic play-button and video-player shapes;
  - no color of their own;
  - no wordmark or story.

## First-down markers and badges (Nov 18, for canvas page b2)

*Researched* for page b2.
- **The chain crew ("chain gang"):** two rods joined by exactly ten yards of
  chain. The rear rod marks the start of the series and the forward rod
  the line to gain; a separate box shows the down. The oldest boxes used a
  rotating triangular pointer, then flip cards, now LEDs. A clip on the
  chain marks the nearest five-yard line so the rods can be put back. The
  signals are bright orange and padded. —
  https://en.wikipedia.org/wiki/Chain_crew
- **Since 2025 the NFL measures first downs with Sony's Hawk-Eye** (six
  cameras per stadium, run from the officiating center in New York); the
  chains stay as backup. —
  https://www.npr.org/2025/04/02/nx-s1-5349328/the-nfl-turns-to-high-tech-hawk-eye-cameras-to-call-first-downs
- **Taglines:** the NFL's podcast is called *Move the Sticks*, so avoid that
  phrase. — https://www.nfl.com/podcasts/move-the-sticks
- **Badges:** 7 of the top 28 fantasy icons are shields or badges (b1's
  survey), including ESPN Fantasy, FanDuel Fantasy (a shield F) and the
  NFL's own shield. Page b2's badges avoid three combinations: navy with
  green and yellow stars (ESPN Fantasy), a navy shield with stars and a
  ball (the NFL), and a blue shield (FanDuel).
- **Orange:** Hudl, football's biggest film app, has an orange icon. So an
  orange tile is avoided; orange stays on dark or cream tiles.
- No fantasy app icon using the sticks turned up in a quick web search
  (Nov 18); not a full survey.

## Markets and expert rankings

- Kalshi fantasy-point markets (series `KXNFLFFPTS`) read with no account and
  settle on Sleeper's default full PPR (interceptions −1). *Checked* —
  https://api.elections.kalshi.com/trade-api/v2/markets?series_ticker=KXNFLFFPTS
- Kalshi also lists player yards, receptions and attempts markets; liquidity is
  thin outside primetime games and the fantasy-point markets. Polymarket lists
  props only for primetime games, with near-zero volume per market.
  *Researched*
- The Odds API: free 500 credits/mo, $30 for 20K, $59 for 100K. Historical
  props from 2023-05-03 at 10× cost on paid plans. Terms allow storage and
  in-app display. *Researched* — https://the-odds-api.com/
- Historical event odds (paid plans only): 5-minute snapshots; cost = 10 ×
  markets returned × regions; the historical events list costs 1. One
  pre-kickoff snapshot of 7 prop markets (pass yds, pass TDs, INTs, rush yds,
  receptions, rec yds, anytime TD), US region, for ~985 games (2023 season
  through 2026 week 9) ≈ 70 credits/game ≈ 69K credits: one month of the
  $59 plan. The $30 plan covers about one season. *Researched* (docs, Nov 9);
  prop coverage for early 2023 games is unverified until sampled.
- Billing counts markets returned, not requested: a live call for WAS @ NYG
  (Nov 9, 2.5 days before kickoff) asked for 8 markets, got 7 (no kicker
  points), and cost 7 credits. 5 books, 494 outcomes, 33 players with
  anytime-TD prices. *Checked* (`engine`, `filmroom odds snapshot`)
- The free tier returns player props. On Nov 9, `player_reception_yds` for
  BUF @ MIN cost 1 credit (1 market × 1 region) and came back from 6 books
  (DraftKings, FanDuel, BetOnline, BetRivers, BetMGM, Bovada) with prices.
  `/sports` and `/events` cost 0 credits. A weekly snapshot of 6 markets across
  about 15 games is about 90 credits. *Checked*
- Game lines: `/sports/americanfootball_nfl/odds` with `markets=spreads,totals`
  returns every upcoming game in one call for 2 credits (markets × regions).
  Nov 17: 13 games (week 11), 106 book quotes. *Checked*
- ESPN's core API serves DraftKings prop lines, mostly without prices; Disney's
  terms forbid automated access. *Researched*
- nflverse schedules: spread and total from 1999, moneylines and odds from
  2006 (Pro-Football-Reference closing lines). Positive `spread_line` means the
  home team is favored; ESPN's `spread` is the negative of it. Home implied
  total = (total + `spread_line`)/2; away = (total − `spread_line`)/2.
  *Researched*
- Margin removal: power or Shin beat proportional scaling (Clarke et al. 2017;
  Štrumbelj 2014). Prop lines sit near medians while yardage is right-skewed,
  so the mean needs alternate lines or ladders. *Researched*
- The only head-to-head test of props against expert projections found was
  close to a tie (average error 4.76 vs. 4.84; a vendor grading its own
  product). *Researched* —
  https://www.parlaysavant.com/insights/can-vegas-betting-lines-beat-the-best-fantasy-rankings
- No free public-betting data for props; evidence for fading the public exists
  only for spreads. *Researched*
- FantasyPros weekly consensus: DynastyProcess `files/db_fpecr_latest.csv`
  includes weekly pages (`ppr-rb`, `ppr-wr`, `ppr-te`, `qb`, `k`, `dst`),
  scraped 2026-11-06. *Checked* — https://github.com/dynastyprocess/data
- History: `files/db_fpecr.parquet` (40 MB) keeps every scrape, with
  `scrape_date`. Weekly pages have 15–20 scrape dates per season from 2020
  through 2026-11-06. Scrape time is not kickoff time. *Checked* Nov 9
- Kalshi keeps price history for settled `KXNFLFFPTS` markets: hourly
  candlesticks (bid, ask, price, volume, open interest) came back for a Nov 8
  market without an account. *Checked* Nov 9

## Matchup data

- nflverse participation `route` is the primary receiver's route type (SLANT,
  GO, …), not his alignment; there is no alignment field. *Checked* —
  https://nflreadr.nflverse.com/articles/dictionary_participation.html
- Participation data, including man/zone and coverage type, is released after
  the season (2025 file posted 2026-02-10). Usable for 2018–2025 backtests.
  *Researched*
- FTN charting is in-season with about a 48-hour lag and has no alignment or
  coverage. License CC-BY-SA 4.0, attribution "FTN Data via nflverse". Rows
  carry `date_pulled`. *Researched*
- Free in-season defensive context: snap counts, injuries, dated depth charts,
  weekly rosters, PFR defensive advanced stats. *Researched*
- Paid alignment data: PFF, Fantasy Points Data Suite (about $200), SIS.
  Razzball publishes slot/wide points allowed (last 6 games, source
  undisclosed). *Researched* —
  https://football.razzball.com/defensive-slot-vs-wide-ppg-allowed/
- Evidence on matchup strength:
  - Year-over-year correlation of points allowed: QB 0.27, RB 0.22, TE 0.16
    (4for4, 2026-06-03).
  - A defense's WR rank moves a team's WR points by about 0.09 per rank spot,
    roughly 2.8 points best to worst (Fantasy Footballers, 2021).
  - Wide windows with mild recency weighting predicted best; adjusting
    defensive EPA for opponents slightly reduced its predictive power (Open
    Source Football, 2020).
  - League-wide home advantage is about 1.4–1.5 points and declining; no
    evidence that team-specific defensive home/away splits are stable.

  *Researched*

## Weather

- NWS `api.weather.gov`: free, US only, User-Agent required; gusts only in the
  raw grid data. *Researched*
- Open-Meteo: free for non-commercial use, 10k calls/day, global. Its Previous
  Runs archive (from Jan 2024) gives forecasts as they stood before kickoff,
  for backtests. *Researched* —
  https://open-meteo.com/en/docs/previous-runs-api
- WeatherKit: 500k calls/month with the paid membership; attribution required.
  *Researched*
- Retractable roofs are decided by 90 minutes before kickoff; a closed roof
  can't reopen. *Researched*
- nflverse `temp`/`wind` come from PFR, only for outdoor or open games, with
  many gaps, including every outdoor game in weeks 5–9 of 2026 as of Nov 9.
  The play-by-play `weather` text is usually present. Some international roof
  labels are wrong (the MCG is labeled "dome"). *Researched*
- Remaining 2026 international games: week 10 Munich, week 11 Mexico City,
  both outside NWS coverage. *Researched*
- Effects: games with sustained wind of 20+ mph finished 3.7 points under the
  total on average since 2003 (Action Network). Rain moved stats by under 5%.
  Snow matters but is rare; cold-weather evidence conflicts. Wind lowers
  field-goal accuracy (Clark et al. 2013, direction only). *Researched*

## Competitors

- ESPN: IBM-powered insight categories, a trade analyzer, DraftKings odds; no
  widgets or Live Activities found.
- Yahoo: Live Activities for head-to-head matchups (auto-start), Trade Hub
  showing league-mates' weaknesses; Plus $39.99/yr.
- FantasyPros: Start/Sit Assistant, Trade Analyzer (shows other teams' needs),
  Trade Finder.
- 4for4: market-based projections in SharpStack ($79/mo), LeagueSync supports
  ESPN.
- Fantasy Points: Data Suite with alignment, coverage and route data ($200).
- RotoBot: AI start/sit, syncs ESPN. Google AI Mode: no ESPN support.
- Apple Sports: widgets and game Live Activities; no fantasy features.
- Gaps: no product puts matchup, market, weather and league behavior on the
  decision with evidence and uncertainty, and none suggests trade partners from
  league-mates' actual behavior.

*Researched*

## Design references

- Put a plain verdict sentence above the chart (Apple Weather pattern).
- Pair every color with a shape so tinted and clear widget styles still read.
- Label every signal with its freshness.
- Show uncertainty with quantile dot plots (Kay et al., CHI '16).
- Show expert vs. market rank as a dumbbell.
- Use Liquid Glass only for controls and navigation.
- Lock Screen widgets render in grayscale.
- Make the Live Activity change with the phase, like Flighty: pregame, live,
  final.
- References:
  - https://developer.apple.com/design/human-interface-guidelines/widgets
  - https://developer.apple.com/design/human-interface-guidelines/live-activities
  - https://developer.apple.com/design/human-interface-guidelines/charting-data
  - https://developer.apple.com/videos/play/wwdc2025/278/
  - https://developer.apple.com/videos/play/wwdc2026/223/

*Researched*

## Look and drawing libraries (Nov 11)

For the app-wide look (round 6) and the Playbook / chalk style. Existence
and licenses come from search results and READMEs, not from building
anything yet. *Researched*

- **Native first (iOS 26/27).** Standard tab bars, toolbars and partial-height
  sheets adopt Liquid Glass automatically. Partial sheets float inset as
  glass; a large detent turns opaque. `presentationBackground` overrides the
  glass, so avoid it unless a sheet should be the chalkboard.
  - Close button: `Button(role: .close)` draws the standard glass X.
    Availability is assumed to be iOS 26 from its sibling `.confirm` role;
    not checked.
  - Grabber: hidden with `presentationDragIndicator(.hidden)`.
  - Zoom transitions: a source view can morph into a sheet with
    `matchedTransitionSource` + `.navigationTransition(.zoom)`. Reported
    glitchy in early betas.
  - iOS 27 reports (secondary sources): a user Liquid Glass opacity slider,
    and no opt-out from Liquid Glass. Check the WWDC26 "What's new in
    SwiftUI" session before relying on it.
  - Apple's guidance keeps glass for controls and navigation, not content.
  - Sources:
    - https://nilcoalescing.com/blog/PresentingLiquidGlassSheetsInSwiftUI
    - https://nilcoalescing.com/blog/AddACloseButtonToSwiftUIModalsOnIOS26
    - https://developer.apple.com/documentation/swiftui/buttonrole/close
    - https://developer.apple.com/videos/play/wwdc2026/269
- **Native type covers three of the four round 6 systems:**
  - SF Pro Condensed and Compressed (font width);
  - New York (serif font design);
  - SF Mono.
  Only hand lettering needs a bundled font (Caveat, Kalam, Gochi Hand,
  Cabin Sketch, Permanent Marker; open licenses on Google Fonts, to
  confirm per font before bundling).
- **Shaders:** [twostraws/Inferno](https://github.com/twostraws/Inferno)
  is a set of Metal fragment shaders for SwiftUI (noise, gradients,
  transitions), copied into the project as `.metal` files. Use it for chalk
  grain and film grain. WWDC26 session 322 shows noise-driven layer effects.
  Caveat: only one image argument per shader, so generate noise in the
  shader.
- **Sketchy shapes:** [Rough.js](https://github.com/rough-stuff/rough) (MIT)
  draws hand-drawn lines, circles and hachure fills; round 6 used it to
  generate the chalk marks. On iOS:
  [onmyway133/RoughSwift](https://github.com/onmyway133/RoughSwift) (MIT,
  SwiftUI since 2.0) runs rough.js inside JavaScriptCore. Porting the few
  functions we need is likely lighter.
- **Pressure strokes:**
  [steveruizok/perfect-freehand](https://github.com/steveruizok/perfect-freehand)
  (MIT, used by tldraw) turns points into a tapered stroke outline. Round 6
  used it for the telestrator marks. There is no Swift port (Dart and React
  Native ports exist). The source is small and dependency-free, so a port is
  realistic.
- **Particles:** [twostraws/Vortex](https://github.com/twostraws/Vortex), for
  chalk dust.
- **Effects:** [EmergeTools/Pow](https://github.com/EmergeTools/Pow) (MIT,
  open-sourced by Emerge Tools) has transitions and change effects, for a
  verdict landing or a stamp.
- **Graph layout:** [SwiftGraphs/Grape](https://github.com/SwiftGraphs/Grape)
  (MIT) does force-directed layout and drawing in SwiftUI. Only useful if the
  trade map lays itself out instead of using fixed positions.
- **Play diagrams:** nothing reusable for American football X's and O's
  turned up. `chalktalk` on PyPI draws plays as SVG but wasn't checked
  further. The lineup-as-formation board in round 6 is our own layout.
- **Canvas approximations:** web Liquid Glass libraries use SVG displacement
  and work only in Chromium. Not worth it for mockups; the real check is a
  SwiftUI look lab on the phone.

## Open-source references (GitHub, Nov 9)

The `fantasyfootball` topic has 18 repos, mostly Fantasy Premier League or
inactive. The useful material is under the `fantasy-football` topic (619 repos)
and in Swift-language searches. Licenses read from the GitHub API. *Checked*

| Repo | License | Why it matters |
|---|---|---|
| [AustinWinstanley/sleeper-companion](https://github.com/AustinWinstanley/sleeper-companion) | MIT | iOS Home and Lock Screen widgets for Sleeper matchups in SwiftUI, WidgetKit and AppIntents, no dependencies. League picker through an AppIntent, a trimmed player list to stay inside widget memory, "Cached" last-good scores. Best widget architecture reference. |
| [singhprabhdeep/fantasy-football-my-roster-lab](https://github.com/singhprabhdeep/fantasy-football-my-roster-lab) | MIT | iOS app for Sleeper: start/sit with Strong/Lean/Toss-up confidence and published hit rates. Closest existing concept to Receipts; a reference for evaluation and a product to differentiate from. |
| [zanebookbinder/fantasy-football-watch](https://github.com/zanebookbinder/fantasy-football-watch) | none | watchOS ESPN live matchup. An AWS Lambda holds the ESPN cookies so they never reach the device, the same pattern as our engine. Read only. |
| [UlyssesZamora/FantasyTicker](https://github.com/UlyssesZamora/FantasyTicker) | none | macOS floating ESPN matchup window with possession and red-zone indicators for your players. Read only; idea for the Live Activity. |
| [krmisystems/fantasy-football-manager](https://github.com/krmisystems/fantasy-football-manager) | MIT | Python ESPN client with session-cookie handling and legal-lineup logic. Reference for ESPN auth and endpoints. |
| [dtcarls/fantasy_football_chat_bot](https://github.com/dtcarls/fantasy_football_chat_bot) | GPL-3.0 | ESPN to Discord/Slack/GroupMe: power rankings, trophies, matchup previews. Ideas for Luis's league newspaper; don't copy code. |
| [uberfastman/fantasy-football-metrics-weekly-report](https://github.com/uberfastman/fantasy-football-metrics-weekly-report) | GPL-3.0 | Weekly PDF league reports for ESPN and other hosts (power rankings, luck). Newspaper ideas; don't copy code. |
| [FantasyFootballAnalytics/ffanalytics](https://github.com/FantasyFootballAnalytics/ffanalytics) | not shown | R package that scrapes projections from several sites and averages them with uncertainty. A possible projection-consensus source. |
| [mkreiser/ESPN-Fantasy-Football-API](https://github.com/mkreiser/ESPN-Fantasy-Football-API) | not checked | JavaScript ESPN client; another endpoint reference. |

Reuse rules: a repo with no license is read-only for ideas. MIT code can be
reused with attribution and the commit recorded (course rule). GPL code stays
out unless this repo becomes GPL.
