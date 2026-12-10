# Film Room — design decisions

Luis owns what the app claims and how those claims are judged. Labels:

- **Decided** — Luis confirmed it (date given).
- **Proposed** — drafted from the Nov 9 research; needs Luis's OK before code
  depends on it. Thresholds marked *calibrate* get fixed from backtests before
  any live week is graded, and are not changed mid-season without a `SCOPE.md`
  entry.

Facts and sources behind these choices are in `docs/research.md`.

## Product

- **Decided (Nov 9).** iPhone first: native SwiftUI app, WidgetKit widgets,
  ActivityKit Live Activity. Mac comes along through iPhone widgets on the
  desktop and iPhone Live Activities in the macOS Tahoe menu bar; a SwiftUI
  `MenuBarExtra` app can come later.
- **Decided (Nov 9).** Both start/sit and trades. The value is the why and how,
  not another ranking list.
- **Decided (Nov 10).** Trades means "who would want my player" (suitors) for
  now. A trade builder is deferred.
- **Decided (Nov 9).** A verdict appears only when the signals agree.
  Otherwise the card says "No call", shows the evidence and names what would
  settle it.
- **Proposed.** The unit of advice is a *decision*: a contested lineup slot, a
  questionable starter, or a trade. Settled starters collapse to one glyph.
- **Proposed.** Agreement rule: give a verdict when the combined estimated edge
  is at least *X* PPR points (*calibrate*) and no signal of medium or larger
  strength points the other way. Weak and neutral signals don't block a verdict
  but are shown.
- **Proposed.** Each signal carries a direction (▲ ▼ ●), a strength (estimated
  PPR points), a confidence (sample size and freshness) and a one-line reason.
  Color is always paired with a shape.
- **Decided for now (Nov 17, round 12 row 2 B; Luis will revisit).** A signal
  reads as one line: arrow, name, points, a one-line reason, and how much
  evidence (games, freshness) under it. Round 9's chips under the tape (A)
  and the tug of war (C) are kept on the canvas.
- **Decided (Nov 17, round 12 row 1 A).** A header menu (a pill at the top
  left) picks the league. The tabs stay This Week, Roster, League, Receipts.
- **Decided (Nov 11).** The second tab is your own roster, not every player.
  Dec 1 (Luis): the Roster tab, which says "Not built yet", stays in the tab bar for the
  demo; hiding it until it's built was offered and not taken for now.
  **Dec 4 (Luis): hidden until it's built** ("could we disable it so it doesnt show during
  the demo"). The tab bar is This Week, League, Receipts; the slides' Dec 3 screenshots still
  show the old four-tab bar.
- **Decided (Nov 11).** The League tab leads with a trade map (Luis's idea):
  managers as logos, trades as lines, full screen in the spirit of Snap Map.
  Tapping a manager opens their card (partners, positions moved, timing,
  history with you); suitors ("who would want my player") live on that card.
  Layout and style are still being explored on the design canvas. The
  separate timeline view is dropped.
- **Decided (Nov 11).** Declined and withdrawn trade offers are used only
  when they involve Luis; other managers' offers stay private.
- **Decided (Nov 11).** A head-to-head matchup screen like ESPN's Matchup tab,
  available all week once matchups refresh Wednesday morning and live on game
  days. It lives inside This Week behind a "Calls | Matchup" switch; tabs stay
  This Week, Roster, League, Receipts.
- **Decided (Nov 11).** The trade map fills the screen and pans and zooms. No
  peeking summary sheet and no trade feed (both dropped Nov 11). On top of the
  map: league switcher and season at the top, a "center on me" button, a week
  stepper with replay near the bottom, and the tab bar. No map-style button.
- **Decided (Nov 11).** Map style: Playbook (chalkboard, faint yard lines,
  one chalk stroke per trade, hand-lettered names). Round 3 on the design
  canvas has the other three styles for reference.
- **Decided (Nov 11).** Tapping a manager's logo: the camera zooms in on that
  manager, then a manager sheet rises to about four fifths of the screen
  with an X at its top right. Tapping the X closes the sheet and zooms back
  out to the whole league.
- **Decided (Nov 11).** Every sheet in the app: no grabber bar at the top;
  an X button closes it (top right unless a screen has a reason otherwise);
  about four fifths of the screen tall.
- **Decided (Nov 11).** The manager sheet scrolls. It leads with the
  manager's picture (ESPN team logo), team name and the manager's real name
  from ESPN, then: season (record, standing, points for and against, last
  five), history with you (head-to-head across seasons, trades with you,
  offers between you), trade habits (count, partners, positions sent and
  received, weeks). No roster section (dropped Nov 11; a roster view belongs
  elsewhere if we build one). A short drafted-players strip with headshots
  replaces it; what "most drafted" means is being explored in round 5.
  Luis liked round 5's chalk scouting notes and drawn draft habits (Nov 12);
  round 7 has two directions in the new system (a scouting file, and the
  same facts as clips).
- **Decided (Nov 12).** The manager sheet uses round 7's clips direction:
  the manager's season as a tape on top, then the facts as clips that open
  in place (trading, draft, you, suitor; the draft clip holds the drawn
  draft habits), then the first five picks.
- **Decided (Nov 12).** While a sheet is open, the map's top switchers fade
  out. The suitor line ("needs WR, your Meyers fits") stays on the manager
  sheet for now.
- **Decided (Nov 11).** Tapping a line between two managers works like a logo
  tap: zoom to the pair, then the same three-quarter sheet lists their trades
  week by week.
- **Decided (Nov 12).** A pair with one trade gets a short sheet sized to its
  content (round 7). A pair with several trades opens them all together in a
  longer sheet that scrolls.
- **Proposed (Nov 12; the height part Decided Nov 17, round 12 row 5 A).**
  One sheet rule for the app: a sheet is as tall as
  its content, up to about four fifths of the screen, and scrolls inside
  beyond that. The pair's strokes form one bundle and a tap anywhere on it
  selects the pair. A tap that lands near two bundles zooms in on that spot
  without opening a sheet, as Apple Maps does with clustered pins. Partners
  in the manager sheet's trading clip also open the pair sheet.
- **Decided (Nov 12).** Multi-trade pair sheets look like round 8's 2025
  board: capped at about four fifths, scrolling, with the contents below.
  The ambiguous-tap zoom is also decided (Luis liked both). A sheet shorter
  than the cap (one or two trades) sizes to its content, as in round 8's
  2026 board.
- **Decided (Nov 12, round 8).** The pair sheet, in order:
  1. a header: you ⇄ them, the trade count and the season;
  2. head to head that season;
  3. one card per trade, newest first, with headshots on both sides;
  4. canceled offers by week, only when the pair includes Luis.

  A season with several trades adds a chalk panel of what went each way by
  position, including players who went there and came back.
- **Decided (Nov 12, round 8).** Each trade carries a "started since"
  tally: points the players scored in each team's starting lineup after the
  trade, while they stayed, through the end of the season. A season with
  several trades shows the net, circled with the marker. When one side of a
  rebuilt trade is unknown, the card says "Not in ESPN's data" and skips the
  tally. It never guesses.
- **Decided (Nov 12, round 8).** On a tap near two bundles, the map zooms
  about 1.8× and lights the candidate bundles while dimming the rest. Glass
  chips name each candidate; tapping a bundle or a chip opens that pair.
  Past seasons' maps keep each manager's spot from the current season.
- **Decided (Nov 11).** Mockups may show league mates' real names.
- **Built Nov 23 (Luis: screen first, round 4's hand-placed spots; automatic
  placement later): the League map in SwiftUI** (`FilmRoom/FilmRoom/LeagueMapView.swift`,
  geometry in `FilmRoomKit/.../Design/MapGeometry.swift`), on the week 11 sample's
  map data. As decided: Playbook chalkboard, one chalk stroke per trade, logo rings
  sized by trades, "you" in violet; league menu and season on top, center on me;
  tap a manager or a pair to zoom and open its glass sheet (sized to content, X,
  no grabber; switchers fade); pan and pinch. **Proposed (for Luis to check):**
  - the week strip from round 6's Film Room map (a bar per week, replay), showing
    trades through the chosen week;
  - the manager sheet's clips are what the payload carries: trading (partners,
    positions in and out), you (head to head, trades together; opens the pair),
    suitor (thin positions, your bench players who'd fit). Round 7's draft clip,
    first five picks and season tape need data the payload doesn't have yet;
  - the pair sheet: head to head (pairs with you), one card per trade, newest
    first, names only (the contract's trades carry names, not ids, so no
    headshots). Not built: canceled offers, the "started since" tally, the
    multi-trade position panel, the ambiguous-tap zoom.
  - **Decided (Nov 23, Luis): team logos are converted on the server.** ESPN's
    stock logos are SVG only (no PNG on its CDN, checked), which iOS can't draw
    from the network. The writer renders each once to a 256 px PNG (resvg) in a
    public Supabase bucket, `logos`, named by the SVG's hash and cached for a year
    (`writer/logos.py`; migration `..._logos_bucket.sql`). Picked over PNGs inside
    each payload (100-200 KB more every refresh) and drawing SVG in the app (a
    library, uneven SVG support, and widgets can't download images anyway).
    Uploaded logos (KoM, WIN) need an ESPN login and stay monograms.
- **Decided (Nov 23, Luis).** The `WeekPayload` fixtures are committed with
  league mates' real team and manager names (the repo goes to the course).
- Round 4 on the design canvas is a working Playbook prototype of all this.
- **Decided (Nov 14, round 9).** Tapping a clip opens its Player case as a
  sheet over This Week (the sheet rule: 4/5 tall, X, scrolls). It uses
  layout B, a tale of the tape like Matchup: a chalk scoreboard, then one
  row per measure, with a bar leaning toward the player it favors. Luis
  picked B because it reads more easily; layout A (the case as film) had
  too much small text. Two parts of A carry over:
  - the player you are not starting is grayed out, which tells the two
    apart better than B's ring colors alone;
  - A's chalk "How they score" board (every game this season as a dot,
    ESPN's projection as a tick) replaces B's weekly bars.

  The case names the lock time and where the call gets graded. The
  decided board is `Case` on canvas page r9.
- **Decided (Nov 21, Luis): full pages, not sheets, from This Week down.**
  This Week → the Player case (a full page, ‹ Week) → each detail (a full
  page, ‹ back to the case): the standard iPhone navigation stack. This
  supersedes round 9's "case as a sheet over This Week" and round 16's
  drill-ins as pages inside the case sheet. The League map's manager and
  pair sheets weren't discussed and stay sheets.
  - Round 16's row-by-row picks are set aside. Luis found its layout
    confusing (ten features, each with variants in columns). From now on a
    round shows 2–3 complete pages and he picks one, then marks changes.
  - The new round (r17) draws Matchup only: the Player case as a full page
    for context (not a choice), then three Matchup pages on a real close
    call from his lineup. A: one player vs his defense (r16 cleaned up).
    B: both players side by side, each vs his own defense. C: a short
    summary, then a section per read. Market, our number, chance to
    outscore, injury, the game and role wait.
  - Round 17 published Nov 21 (canvas Version 64, page r17, opens there)
    on the week 11 call: DeVonta Smith (FLEX, PHI vs PIT) or Jameson
    Williams (bench, DET vs TB). Color follows the call: green helps the
    player in the lineup, red the other. Waiting on Luis's pick of A, B
    or C.
  - **Nov 21, later (Luis):** he prefers round 16's visuals to round 17's.
    Round 17 isn't picked; round 18 replaces it. Round 18 has one row per
    app page, each with 2–3 complete full-page versions and a "pick one"
    label, built from the round 16 pieces he liked:
    - Matchup: row 1 B's "where his targets go" field chart and the
      "where he wins" routes chart (row 1 C's Routes tab, row 2 C); some
      versions use row 1 C's summary-with-tabs layout, some don't;
    - the game line: row 4 A (charts with numbered news markers);
    - props: row 5 A (market points over the week, the three lines
      underneath);
    - injury: row 8 A (the practice week, what Q has meant, who can step in);
    - the game: row 9 (line, weather by hour, pace, everyone from the
      league in it).

    Routes come back as context, labeled "last season" and noisy (this
    reverses round 17's drop). The market is drawn as if on a paid Odds API
    plan (a line snapshot every 2 hours, props over the week), labeled so;
    the cost decision comes later. Every page is a full page, not a sheet.
  - Round 18 published Nov 21 (canvas Version 65, page r18, opens there).
    Rows: 1 Matchup (A the fit on one page, B summary then tabs, C both
    fits), 2 game line (A one game charted, B both games as tickers),
    3 props (A one player, B both), 4 injury on Rachaad White (A the
    practice week, B the answer first), 5 the game, Steelers at Eagles
    (A the game sheet, B your stake first).
  - **Decided (Nov 23, Luis): round 18 picks 1A, 2A, 3A, 4A, 5B**, as
    drawn, no changes asked. Each is a full page with ‹ back:
    - **Matchup: A, the fit on one page.** The field chart ("where his
      targets go") first, then the fit tape, "where he wins" (routes,
      last season), and the fit added up. One scroll, no tabs.
    - **Game line: A, one game charted.** The player's game: implied team
      totals over the week with numbered news markers, then the spread and
      total, then what moved.
    - **Props: A, one player.** His market points over the week against
      ESPN and Sleeper, then his three props.
    - **Injury: A, the practice week.** The practice cells, what a Q tag
      has meant at his position, then where he fits on your roster.
    - **The game: B, your stake first.** Your players in the game and what
      it means for each, then the line and weather by hour, everyone else
      from the league in it, and pace.

    The single-player versions won (1A, 2A, 3A); the side-by-side ones
    (1C, 2B, 3B) and round 16's tabs (1B) are out.
  - **Proposed (Nov 23; built this way in SwiftUI, for Luis to check).**
    - **The case page.** It keeps round 9 B: the chalk scoreboard, now
      with Film Room's numbers and ESPN's under them; conviction; the tale
      of the tape; How they score; the lock and grading line. It takes
      round 17's grouping (the number, market, matchup, health, the game),
      and each row opens its detail page. The signals follow as lines
      (round 12 row 2 B), each opening its page.
    - **Navigation.** A health clip (a questionable player) opens its
      injury page directly, with ‹ Week, as round 18 drew it.
    - **The "call" rail.** A verdict before the lock wasn't drawn in round
      15; its rail is solid gray with ▶.
    - **"About this data".** Every page ends with this box, from the
      payload's provenance. The market pages
    assume a paid Odds API plan.
  - **Decided (Nov 23, Luis): in the demo the market pages run on free
    data.** The game line (2A) is drawn from our own Odds API snapshots,
    with a few more line snapshots a day, still inside the free plan's
    500 credits a month. The props page (3A) shows a sample week, labeled
    as one. The $59 props month stays on hold.
  - Routes and coverage during the season: this season's file is
    published only after the season, so the page shows the defense's
    2025 coverage tendencies labeled "last season". Route-by-route
    defense numbers are dropped (noise in the Nov 17 test). Free in
    season: points allowed, where passes go, blitz and pass rush (FTN,
    about 2 days behind), injuries.
- **Decided (Nov 14, round 9).** Roster: ticker rows grouped by position.
  A chalk panel shows each position's depth against the league: every
  team's best starters' ESPN projection a week, averaged over the rest of
  the regular season, so byes count. A row carries its suitors: teams in the
  bottom three at that position whose starters he would beat by a point or
  more a week. This is need only until standings and trade history join it.
  Luis approved the suitor rule and the depth measure "for now".
- **Decided (Nov 14, round 9).** Receipts lists only the start/sit calls
  actually made: same position, one started, one benched (pairs where both
  started are left out). Each shows the
  pick, both scores and a ✓/✗ stamp with the margin, and a chalk panel
  states the grading rules. Until Film Room makes calls, ESPN's projection
  stands in as the caller.
- **Proposed (Nov 24): Receipts in SwiftUI with two callers**
  (`FilmRoom/FilmRoom/ReceiptsView.swift`, `FilmRoomKit/.../ReceiptsModel.swift`,
  `Design/ReceiptsParts.swift`). Round 9's layout, plus what it didn't draw:
  - ESPN's record leads until one of Film Room's calls is graded; from then
    Film Room's leads ("Caller · Film Room · frozen rule"), and ESPN's
    receipts stay below it under "Before week 12 · ESPN as caller".
  - Frozen calls not graded yet sit above the list as pending ("Week 12 · 8
    frozen · graded Tue 4p CT"), with "Pending" and their Tuesday in place of
    the scores, and as dashed boxes in the week strip.
  - Film Room's rows read "FR 14.5 vs 12.3" (its numbers, where round 9 had
    ESPN's) and add "ESPN said Jameson" when ESPN picked the other. Once
    Film Room leads, a line under the sentence gives those disagreements and
    Film Room's points gained a call (the Nov 17 goal).
  - "You followed N" sits under the loop's right end: beside it, as drawn,
    only fits figures narrower than "11 of 21".
  - The chalk panel ("How we grade", was "How we'll grade") keeps round 9's
    notes, but the bar is Nov 17's (more points where we disagree; passed on
    2025–26, +0.74 a call) instead of Nov 12's, and "4 of 4 must hit more
    often than 3 of 4" is dropped: Receipts don't grade conviction. Film
    Room's left-out calls get a line when there are any.
  - Rows don't open anything yet: round 9's "tap to open" needs a past
    week's case, which the week row doesn't carry.
  - With no `receipts` in the row (the writer on Railway before the new one
    is deployed), the tab says they aren't written yet.
- **Decided (Nov 14, round 10).** Widgets by size: small shows the
  matchup; medium and the Lock Screen set lead with the calls. (Its rule
  that no widget shows a score during games, only a locked state, was
  superseded Nov 17 by the next entry.)
- **Decided (Nov 17, round 12 row 6 B).** During games, a widget shows the
  score as of its last refresh, with the time it was taken ("as of 2:41p"),
  because iOS refreshes widgets only every 15–60 minutes. The live score is
  still the Live Activity's job. Drawn on the medium widget. The Lock
  Screen rectangle was settled the same day (round 15 row 8 C, below).
- **Decided (Nov 14, round 10).** Medium uses direction B: the call in
  film type beside a small chalk panel (the face-off before the lock, with
  the player you are not starting grayed out; the kickoff windows during
  games). Direction A (film type only) is kept on the canvas as the record.
- **Decided (Nov 14, round 10).** Large carries the matchup, every clip,
  and, at the bottom, the strip of your starters by kickoff window (Luis
  kept the strip).
- **Decided (Nov 16).** During games, the Lock Screen's rectangular widget
  shows who is playing now as headshots instead of names (up to five, then
  "+N"). They render gray like the rest of the Lock Screen set; VoiceOver
  still reads the names. (Extended Nov 17 by the next entry.)
- **Decided (Nov 17, round 15 row 8 C).** During games, the Lock Screen
  rectangle shows both: the last score seen ("As of 1:55p", then the two
  scores) with smaller headshots of who is playing now under it. The Live
  Activity below it still carries the live score.
- **Decided (Nov 17, round 13 row 2 A).** The extra-large widget (iOS 27,
  size unconfirmed, see `docs/research.md`) is "the week": the projected
  margin as the headline with both records, "N of 10 set" and the time to
  the first lock, then the large widget under it (matchup, every clip, the
  kickoff strip).
- **Not picked (Nov 17, round 12 row 6 A).** During games, every widget shows who
  is playing now, who is done and who is later, worked out from the kickoff
  schedule (done = 3½ hours after kickoff). Before a lock, a countdown
  replaces the lock time (still Proposed).
- **Decided (Nov 17, round 12 row 7 A).** The Lock Screen set is a
  rectangular call (during games, the last score and headshots, round 15
  row 8 C), two gauges and an inline line.
  It renders in grayscale, so ▲, pips and gauges carry every signal.
- **Decided (Nov 16, round 11).** The Lock Screen Live Activity uses
  direction A, score first: both scores with logos, the margin chip and
  projected margin, and a chalk strip with one column per kickoff window
  (a finished window shows its net for you; the one on now, or next, is
  ringed and shows starters still to play). Direction B (calls first) is
  kept on the canvas as the record.
- **Decided (Nov 17, round 12 rows 8–11).** The island:
  - compact (row 8 A): your logo and score (colored by the margin) left of
    the camera, theirs on the right;
  - minimal (row 9 B): your logo, ringed green when you're ahead and red
    when behind, with a small ▲/▼ notch at the ring's bottom right so the
    direction is a shape too (round 15 row 9 A, Nov 17);
  - expanded (row 10 B): leading and trailing keep compact's places, the
    margin chip and projected margin sit under the camera, and the bottom
    shows who is playing now (your starters on the field left, theirs
    right) in place of the chalk strip. The Lock Screen Live Activity
    keeps the strip;
  - alert (row 11 A): the bottom shows what moved the score (the player,
    the points gained, the game clock, the margin before → after).
- **Decided (Nov 17, round 15 row 1 B).** A clip's state is a rail down
  its left edge, each state with its own pattern and glyph: dashed with
  "–" for no call, hatched orange "B" for a bye, solid orange "Q" for
  questionable, solid "●" for live, solid green "✓" for a right call. The
  state still reads in the label line too. This Week's empty and stale
  states follow the same rail (dotted for stale). Drawn on the clip and
  This Week only; Matchup, Roster, League and Receipts states are not
  drawn yet.
- **Decided (Nov 17, round 15 row 2 A).** When ESPN or the network fails,
  the screen keeps its data and says how old it is: a glass capsule above
  the tab bar reads "Offline · showing 11:42a" with a Retry button, and
  This Week carries an orange "As of 11:42a" stamp.
- **Decided for now (Nov 17, round 13 row 3 A).** Settings is one grouped
  list: leagues (with "Add a league" and a private league's sign-in state),
  notifications, Live Activity, About. Where it opens from is round 14 row
  6 (not picked yet).
- **Decided for now (Nov 17, round 13 row 4 B).** Notifications carry a
  picture: the player's headshot beside the text (lock reminder, new call,
  injury, graded week).
- **Skipped (Nov 17, round 13 row 1).** The app icon: Luis will design a
  logo himself later. None of the three drawn symbols is picked.

## Visual design

- **Decided (Nov 10).** Dark first. Light mode is supported but designed
  second.
- **Decided (Nov 17, round 15 row 4 C).** Light mode is "whiteboard":
  everything goes light, the chalkboard becomes a whiteboard with blue ink
  (`#1F3A8A`), and the marker is red (`#C62828`). Open problem: that marker
  red is almost the signal red for light mode (`#C8102E`, "hurts your
  pick"), so a marker mark could read as bad news. Proposed: change the
  marker's light-mode color before light mode is built (Luis to pick).
  Drawn on This Week and the medium widget only.
- **Decided (Nov 11).** The Glass look: a dark base with soft light behind
  translucent cards, big rounded numbers, a week strip. Superseded Nov 12 by
  the Film Room system below; glass stays for chrome (and for cards too
  since Nov 17, see Liquid Glass below).
- **Decided (Nov 11).** Photos are part of the look: player headshots
  everywhere a player appears, and manager pictures (ESPN team logos, since
  ESPN has no member photos).
- **Decided (Nov 10).** Signal colors follow ESPN's habit: favorable is green,
  unfavorable is red (a true red, not the orange-leaning coral of the Nov 9
  concept page).
- **Decided (Nov 10).** The middle has no color, as on ESPN.
- **Decided for now (Nov 17, round 12 row 3 B; Luis will revisit).** Color
  is direction only: green helps your pick, red hurts it, at every strength.
  Strength is the number. (Replaces the Proposed rule that strong signals
  get a filled chip, moderate ones colored text and weak ones gray.) Orange
  is used only for heads-up states (questionable tag, bye, moved line,
  stale data) and never means "a bit bad". Values: green `#30D158`, red
  `#FF5468` (a true red that still passes 4.5:1 on the card gray), orange
  `#FF9F0A`.
- Round 1 of the look (Slate, Glass, Ledger) is on the design canvas:
  https://claude.ai/artifact/EwWsMgkkx5CRz34yRMYkxt. References and what we
  take from them: `design/references.md`.
- **Decided (Nov 12).** The app-wide system is Film Room with some Chalk
  Talk (picked from the four round 6 candidates). Film Room is the base:
  near-black with grain, condensed broadcast type, the season scrubber, and
  calls as "clips to review" (kept as round 6 drew them). From Chalk Talk:
  the lineup drawn on the board ("7 of 10 set"), chalk arrows and
  annotations, and the symmetrical scoreboard with big pictures at the top
  of Matchup. Matchup below the scoreboard is Film Room's tale of the tape.
  Both chalk and the white telestrator marker are used. Round 7 on the
  canvas shows This Week, Matchup and a kit in this system.
- **Decided (Nov 12).** A little of the stocks feel: player rows and clips
  get small trend lines and ▲▼ changes like a ticker, and calls read like
  analyst calls with a conviction level. Football stays the main feel.
- **Decided (Nov 12).** This Week and Matchup as drawn in round 7, and the
  round 7 kit, which includes the two rules below.
- **Decided (Nov 12, with the kit).** Three inks keep the mix from getting
  busy. Type for every number, name and label. Chalk explains (plays,
  formations, arrows between things, tallies, habits) and appears only on
  chalkboard panels and the league map. The marker points at the one thing
  that decides a screen (one or two marks, five words at most) and appears
  only on film surfaces.
- **Decided (Nov 12, with the kit).** Trend line: the player's last five
  weeks of actual points, dashed to this week's projection; byes and outs
  are hollow dots on the baseline. ▲▼ compares the projection with the five-week average.
  Conviction: how many signals agree, shown as filled pips (3 of 4).
- **Decided (Nov 17, round 12 row 4 B).** Liquid Glass everywhere: the
  chrome (tab bar, switchers, X, segmented controls) and the cards are glass.
  This replaces the Proposed "chrome only" rule. Caveats to design around:
  - Apple's guidance keeps glass for controls and navigation, not content
    (`docs/research.md`);
  - over the near-black film base, glass cards look almost like solid ones
    (round 12's own drawing shows it);
  - Reduce Transparency turns glass solid (settled below).
- **Decided (Nov 17, round 15 row 7 B).** Sheets are glass over the screen
  behind them; chalkboard panels stay slate, as the three-inks rule
  describes.
- **Decided (Nov 17, round 15 row 3 A).** With Reduce Transparency on, glass
  becomes what iOS does to its own glass: an opaque gray (`#1C1C1E`), no
  edge.
- **Decided (Nov 17, round 15 rows 5–6).** The component gallery and the
  checks on other surfaces (StandBy, Watch Smart Stack, Mac menu bar,
  CarPlay, the landscape island) are approved as drawn.
- **Decided (Nov 18, Luis): the logo is the Slate Crest** (canvas page b2,
  row B1; Luis called it "the slate crest in b1"). "This is the direction
  we're going to move in", and details may still change. As drawn:
  - a crest whose top edge is a film slate's striped clapper, with the board
    coming to a shield's point;
  - a chain-orange banner across it with FILM ROOM (Big Shoulders Display
    900);
  - a chalk football below, its laces drawn as a strip of film;
  - on a paper tile (`#F3EEE3` → `#DCD3C2`) in slate `#26302C`, chain
    orange `#FF5B1F` and chalk `#F3EEE3`.

  **Proposed (details for Luis):**
  - the app icon: the crest without the name (b2, B1 column c), because the
    name is about 4 pt tall at 60 pt, or The Measure (A2) as a separate
    icon in the same family;
  - what goes on top: the clapper alone, or stars, ▲ or sprockets;
  - real lettering instead of a font, and the 1024 px file for Icon
    Composer.

  Chain orange is brand only, never a signal (the app's amber `#FF9F0A`
  means stale). Supersedes b1's recommendation (End Zone).
- **Decided (Dec 10, Luis): the back button**, ideas 2, 5 and 6 on the design canvas's
  "Back button" page (https://claude.ai/artifact/Pg6mUUs54MPHJpnzZt4x5Z, private). It
  replaces the `BackPill` capsule ("‹ Week").
  - At rest (2): a 44 pt glass circle with the chevron, and beside it the trail in mono labels
    (WEEK / CASE / GAME LINE), the page you're on in ink. Each crumb is tappable, and the
    trail takes the eyebrow's place.
  - Scrolled (5): the big title folds into one floating glass bar: back on the left, the
    page's short name in the middle (a mono label over the condensed name), an action on the
    right. Back never scrolls away.
  - On hold (6): press and hold back for the trail as a menu ("Player case · 1 back", "This
    Week · 2 back").
  - Pressed: 92%, brighter glass, the chevron nudges left, a light haptic. Edge swipe stays.
  - Rejected for now: today's capsule (1); the previous page's face in the pill (3, the
    runner-up); the rewind key on a film strip (4), whose motion could come back as the
    press feedback.
  - Open: the bar's right-hand action on each page (the drawing shows Share).
  - Built (Dec 10, on `cross-position`): `BackCircle`, `BackPill` and `PageBar` in
    `PageParts.swift`; the trail comes from This Week's stack (`Route.crumb`). Where it
    differs from the drawing:
    - The eyebrow stays under the trail ("MARKET · THE GAME LINE"): eyebrows carry facts the
      trail doesn't, and the Main artboard drew both.
    - The bar's right-hand place is empty until that action is decided.
    - The press is Liquid Glass's own (interactive glass) plus the haptic; the chevron's
      nudge isn't built.
    - Past three crumbs the trail shows "…" and the last two. Settings and Account, outside
      This Week's stack, show "THIS WEEK / SETTINGS" with no hold menu.
  - **Approved as built (Dec 10, Luis):** "they looked fine. leave them as they are for
    now" (the back button and the league pill, after trying the build on the simulator).
- **Pinned (Dec 10, Luis): the market graphs**, to revisit. The canvas's "Market graphs"
  page holds the proposal, drawn on week 12's real SEA at SF lines: the game line as one card
  with three tabs (team totals, spread, total), end values tagged at the right, dots only where
  the line moved, a real time axis, NOW, the lock and a hatched future, a scrubber with a
  readout, moves biggest first, built on Swift Charts. Two more ideas there: tiles (B) and
  the props gap shaded against ESPN (C). Nothing is decided; the pages stay as round 18 drew
  them.

## Leagues and access

- **Decided (Nov 9).** ESPN's unofficial fantasy API for rosters, lineups,
  scoring settings, live points and history. ~~No Yahoo API.~~
- **Decided (Nov 17, Luis).** Leagues from ESPN, Sleeper and Yahoo. Each
  platform is imported into one common league model; calls and signals don't
  change. Supersedes "No Yahoo API" (`SCOPE.md`, Nov 17). How it works is
  Proposed: an adapter per platform, players mapped through DynastyProcess's
  ID table (ESPN, Sleeper and Yahoo IDs), scoring read from each league's
  settings. Yahoo needs API access approved first.
- **Decided (Nov 17, Luis).** Accounts: sign up with Apple or with Google; no
  email-and-password accounts.
  - **Decided (Nov 25, Luis).** Onboarding asks for no email: no email field,
    no emailed code and no recap email. The account's email is whatever Apple
    or Google shares (Apple may give a private relay address), shown read-only
    in Settings › Account.
  - **Decided (Nov 25, Luis).** Onboarding is redrawn in today's look (round 20):
    the whole first run in two or three visual directions, on Claude's
    recommended path through round 14's open rows, plus a page for several
    leagues from several platforms on one account. Round 14's rows stay
    unpicked; picking round 20 settles them.
  - **Proposed (Nov 25, round 20; canvas Version 70).** Page r20 draws the first
    run as seven screens: welcome (Apple or Google, a sample-week link, "no
    email, no password"), where you play (three platform cards), your ESPN
    league (paste a link, see the league), a private league (ESPN's sign-in in
    a sheet, under what Film Room keeps and never does), your team (the
    list), your leagues (platform tags, "Add another league") and alerts (Film
    Room's screen before iOS asks). Three looks, one per row: A Chalk talk (a
    chalkboard opens each step, Caveat titles, the four steps drawn as a play,
    chalk circles the one thing to tap), B Title cards (a film strip counts
    the steps, film-type titles, the white marker, a film-white primary
    button), C Quiet glass (closest to iOS: violet glow, a step bar, system
    titles, a violet outline on what you pick). The welcome carries the Slate
    Crest in each. Page r20b, after onboarding: This Week with two leagues'
    calls (A one league at a time with a capsule for the others, B "All
    leagues" in one list by lock, C a section per league), Settings › Account
    (the Apple relay email read-only, every league in one list, the one
    sign-in kept), and three trouble states (a pasted link is private, ESPN
    signed you out later, a Sleeper username with no 2026 league). Waiting
    on Luis's pick.
  - **Decided (Nov 28, Luis): onboarding is round 20's B, Title cards**, as
    drawn on page r20 (canvas Version 73 marks it): a film strip counts the
    four steps (sign in, league, team, alerts), titles in film type, the
    white marker circles the one thing to tap, a film-white primary button,
    the Slate Crest large on the welcome. The pick comes with the path it is
    drawn on, which settles round 14's rows 1 (A, plus 1C's sample-week
    link), 2 (A), 3 (A), 4 (A), 7 (A; C after a private sign-in), 8 (A) and
    10 (A). Still open: page r20b (row 1, This Week with several leagues;
    rows 2–3 as drawn), round 14's Sleeper (5) and Yahoo (6) rows, and its
    rows 11–13 (where Settings opens, the Sunday Live Activity handover,
    trade suitors).
  - **Decided (Nov 29, Luis): adding an ESPN league is signing in to ESPN, only.**
    No link or league ID to paste. The ESPN card opens ESPN's own sign-in page in
    a sheet; ESPN's two sign-in cookies (`SWID`, `espn_s2`) go to Film Room's
    server, which finds every ESPN league you're in, public or private, with your
    team in each, and you add them from that list. Rejected: sign-in first with a
    pasted link as a backup, and the link first as drawn in r20 B (signing in only
    for a private league). Built straight into the app in the B look, not drawn
    first (Luis, Nov 29). The sign-in is kept as one ESPN login per user in Vault
    (a new table; Luis OK'd the live database change Nov 29). Needs checking with
    a real sign-in: that ESPN's fan profile lists the leagues and teams.
    Built Nov 29: `espn_logins` (applied to the live project; 40 database checks
    pass), the server's `/v1/espn/signin`, `/v1/espn/leagues` (list, add), the
    writer reading a league with a member's sign-in, and in the app "Sign in to
    ESPN" (the keeps/never board), ESPN's page in a sheet (`ESPNSignInSheet`: a
    fresh in-memory web store; it hands back `SWID` and `espn_s2` once ESPN sets
    `espn_s2`) and "Your ESPN leagues" (each with your team, the new ones picked).
    The link and team-pick steps are gone from the app; the server's link routes
    stay. Deployed Nov 29 02:31 UTC (Luis's OK) and tried end to end by Luis in
    the simulator at 02:32: ESPN's sign-in in the sheet worked, ESPN's fan
    profile listed his two football leagues (LA Crib Cup already on the account),
    he added the other and its first week was written (10 calls), then alerts
    and This Week. His ESPN sign-in is kept in Vault.
  - **Decided (Nov 29, Luis): r20b row 1 is A**, one league at a time: the
    league pill at the top of This Week, Receipts and the League map opens a
    menu of your leagues (a check on the one shown) and "Add a league"; the
    tabs follow the pick, remembered on the phone. Rejected: B, every league's
    calls in one list by lock; C, a section per league. Built Nov 29
    (`LeaguePill.swift`, `WeekModel`): each read fetches every league's newest
    week and keeps a copy of each, so switching is instant; "Add a league" runs
    the first run's steps with a way back to This Week, and shows the league
    added. `LeaguePillUITests` switches his two leagues. r20b rows 2–3 (Settings ›
    Account, the trouble states) stay open.
  - **Decided (Dec 10, Luis): the league pill and its menu** (the design canvas's "League
    switcher" page, https://claude.ai/artifact/Pg6mUUs54MPHJpnzZt4x5Z, private).
    - Before the tap: B + C with D's dot (my pick). Two lines: the league's name in condensed
      type, your week under it in mono ("WK 14 · 8-5 · 2ND"), and iOS's up-down chevron. The
      other leagues' marks peek out behind yours (one league: one mark; three: two marks and
      "+1"). An orange dot on your mark, with a line under the pill, only while a league you
      aren't looking at has a call locking within a day. That adds a heads-up to orange's
      list (Visual design, Nov 17: questionable tag, bye, moved line, stale data).
    - After the tap: A. The pill's glass grows into a card (a Liquid Glass morph). Your
      leagues are rows: the mark, record and rank, clips to review (or, in orange, calls
      locking soon), and this week's projected margin in the signal colors, with a check on
      the one shown. Then "Add a league" (ESPN now, Sleeper and Yahoo soon), and Settings at
      the bottom, as today.
    - With the pick: a light haptic on tap, long-press on the pill jumps back to the last
      league, and This Week cross-fades when you switch.
    - Rejected: today's pill (A), swiping the pill (E; maybe later, as an extra gesture),
      and the sheet of league cards (B after the tap).
    - Built (Dec 10, on `cross-position`): `LeaguePill` and `LeagueCard` in `LeaguePill.swift`,
      each league's line from `LeagueSummary` (FilmRoomKit). Where it differs: the card grows
      out of the pill's corner (scale and fade), not a glass morph; VoiceOver stays in the
      card while it's open. "Locking within a day" means a call whose lock is in the next 24
      hours. The long press goes to the league shown before the last switch.
    - **Approved as built (Dec 10, Luis):** left as it is for now, with the back button.
  - **Decided (Nov 30, Luis): r20b row 2 and row 3B as drawn**, adapted to what is
    built: the Google account in place of Apple's, the kept sign-in's "Remove" reads
    "Sign out of ESPN", and 3A (a pasted link is private) and 3C (a Sleeper username
    with no league) are dropped, since there is no link step and no Sleeper. Settings
    opens from the league pill's menu, under your leagues (round 14 row 11 A). Rejected:
    a button with your team's logo at the top right (row 11 B); redrawing first.
  - **Decided (Nov 30, Luis): the onboarding copy as built** (the "Proposed with it"
    list below, as it stands after the Nov 29 sign-in change): Google only on the
    welcome and "your ESPN league"; Sleeper and Yahoo dimmed with a SOON tag; "ESPN
    now; Sleeper and Yahoo soon"; Your leagues says when the week is ready. Plus r20's
    pill line comes back on Your leagues ("Switch between them with the pill at the top
    of This Week"), true since the pill was built Nov 29. The link-era items are moot.
  - **Decided (Nov 30, Luis): the alerts step says alerts are coming**, until APNs
    works (it needs the Apple Developer Program). The step and the four-frame strip
    stay; the line no longer promises an alert that won't come, and the button still
    asks iOS. Rejected: skipping the step; keeping the copy.
  - **Decided (Nov 30, Luis): demo attendees can sign up, anyone with Google.**
    Supabase sign-ups on and its email provider off (hosted settings), and Luis
    publishes Google's consent screen (openid, email and profile). Order: Settings ›
    Account with in-app deletion is built and deployed first, with the writer change in
    Data rules (Nov 30), then the two Supabase settings and the database checks.
    Supersedes "New sign-ups are off" (Nov 24, below). Rejected: the demo on his
    account only; named attendees as Google test users.
    **Done Dec 1, 15:18 UTC (Luis's OK that morning):** pushed alone from a config file
    declaring only `[auth] enable_signup = true` and `[auth.email] enabled = false`
    (`supabase config diff` showed just those two; the 13 undeclared differences, Google
    among them, were left as they were); `supabase/config.toml` agrees. Checked after:
    `/auth/v1/settings` reads sign-ups on, email off, Google on; the 43 database checks
    pass; the demo account's admin magic-link session (`ops/sim/signin`) still works.
    Left: Luis publishes Google's consent screen (until then Google admits only its test
    users).
  - Built Nov 30; the server part deployed Nov 30 22:06 UTC (Luis's "deploy"):
    - **Settings** opens from the league pill's menu (below "Add a league") as a full page
      over the tabs: one grouped list whose one row is Account (`SettingsView.swift`).
    - **Account**, as r20b row 2 with the changes above: Google and the email
      (read-only); your leagues with your team, and "+ Add a league"; the ESPN sign-in
      ("Encrypted on our server · read-only", "Sign out of ESPN" behind a confirm; "ESPN
      signed you out" and "Sign in" when ESPN ended it; "None kept" and "Sign in to
      ESPN" after signing out); "Delete account…" behind a confirm, which calls the
      server, forgets the session and this phone's saved weeks, and lands on the welcome.
    - **ESPN signed you out** on This Week, under the league pill, as r20b 3B: shown
      when the league's week hasn't been written for 75 minutes (the writer writes
      hourly) and the server says ESPN no longer takes the kept sign-in, or none is kept
      ("Not signed in to ESPN"). A public league keeps updating without one, so it never
      shows the notice. "Sign in" opens ESPN's page; the server keeps the new sign-in
      and writes at once each of your weeks that stopped. The drawn note "only the live
      scores wait for the sign-in" isn't true here (the whole week stops updating), so
      the note says the week is as of a time and updates again after you sign in.
    - Server: `GET /v1/espn/status`, `DELETE /v1/espn/signin` (the row's trigger deletes
      the Vault secret), and the stale-week write on `POST /v1/espn/signin`.
    - **Proposed (Claude, Nov 30), not drawn:** an "Account and settings" link at the
      foot of the first run's first step, for an account with no league yet. Without it
      that account has no league pill and no way to reach deletion.
  - Built Nov 28–29 (`WelcomeView.swift`, `OnboardingView.swift`,
    `OnboardingModel.swift`): the welcome, then, for a signed-in account with no
    league, where you play, your ESPN league (paste a link or ID; it looks itself
    up), your team, your leagues and alerts, then This Week, which the save has
    already written. A UI test walks it on the live endpoint
    (`OnboardingFlowUITests`, given a league link). **Proposed with it** (Claude,
    where the drawn copy promises what isn't built): Google only on the welcome;
    "your ESPN league" in its copy; Sleeper and Yahoo cards dimmed with a SOON
    tag; "Public leagues for now" on the ESPN card and under the link field; a
    private league's answer says signing in to ESPN comes next; the team step's
    line drops "after an ESPN sign-in Film Room finds it itself"; the leagues
    step drops the This Week pill line (not built) and says when the week is
    ready; "Add another league" says "ESPN now; Sleeper and Yahoo soon". Not
    yet: the private-league sheet, push alerts themselves (the alerts step only
    asks iOS), Settings with account deletion (the endpoint has it), and This
    Week with several leagues (r20b row 1, open).
  - **Decided (Nov 24, Luis).** Until Apple and Google sign-in exist, the demo
    uses a demo-only account made by hand: the writer's test user, which owns
    his league's week rows and has no password. The Mac signs the simulator in
    (`ops/sim/signin`): it opens a session with the server key and hands the
    refresh token to a debug build, which keeps its own session in the keychain.
    New sign-ups are off on the hosted project until Apple and Google sign-in.
    (Superseded Nov 30: sign-ups open to anyone with Google once in-app deletion
    ships; above.)
  - Built Nov 24 (`FilmRoomLive`, `WeekModel.swift`): the app opens on its saved
    copy of the last read, then reads its newest `week_payloads` row on launch,
    on returning to the foreground and every five minutes. When the screen
    isn't a fresh read (the week 11 sample, or a saved week it couldn't
    refresh), an orange notice at the top of each tab says which and why
    (the labeling rule). The notice isn't drawn on the canvas yet.
  - Release path: TestFlight first, then the App Store, so security is built
    to pass review from the start: in-app account deletion, a privacy
    policy, credentials encrypted at rest, and nothing secret in the app.
    Dec 1 (Luis): publishing waits on renewing the Apple Developer Program; the README
    says so, with Sleeper and Yahoo, cross-position calls and more live grading as
    what's next. ESPN only for now.
  - **Decided (Nov 20, Luis).** The privacy policy (and the App Store's
    privacy labels) is written when the App Store submission gets close,
    not before TestFlight.
  - **Proposed (Nov 20).** In-app account deletion removes the user's rows,
    stored league logins and push tokens, and revokes their Sign in with
    Apple tokens through Apple's REST API (check whether Supabase Auth does
    this itself).
  - Luis will apply for Yahoo API access.
  - He has no Sleeper or Yahoo leagues to test with yet.
  - **Decided (Nov 28, Luis).** Onboarding is in the demo (~Dec 5). ESPN
    alone is fine for it: Sleeper and Yahoo don't have to work by then, and
    each platform's full implementation isn't the priority. The screens
    still show all three (round 20 B).
- **Decided (Nov 20, Luis).** Storage and accounts: Supabase, free plan
  (Postgres, sign-in with Apple and Google, row-level security). Firebase
  and Neon were compared Nov 17. Free projects pause after about a week of
  low activity: in season the server writes every 15 minutes, so only the
  offseason is at risk (unpause from the dashboard; data is kept). Move to
  Pro ($25 a month) if pausing gets in the way.
- **Decided (Nov 20, Luis).** League logins are stored on the server,
  encrypted: ESPN private leagues' `espn_s2` and `SWID` (the user's whole
  ESPN session) and Yahoo's OAuth refresh tokens. The server needs them to
  poll live scores while the phone sleeps (Live Activity, lead-change
  alerts). Plain consent text when a league is connected; deleted when the
  league or the account is. **Proposed:** encrypted with Supabase Vault,
  readable only by the server's service role, never sent back to the app.
  Built this way Nov 20 (`supabase/migrations/…_core_schema.sql`, tested).
  Sleeper and public ESPN leagues need only an ID.
  - **Decided (Nov 25, Luis; round 14 row 4 A).** A private ESPN league
    connects through ESPN's own sign-in page in a sheet. After sign-in the app
    reads `espn_s2` and `SWID` from the sheet's cookies, sends them to the
    server (stored as above) and doesn't keep them. Nobody pastes cookies.
    Check before building that ESPN's sign-in works inside a web view.
- **Decided (Nov 9).** Multiple leagues. Public leagues read without login.
  Private leagues need `espn_s2` and `SWID`, stored only as SOPS-encrypted files
  under `secrets/` and read through `with-secrets`. (That is Luis's own
  league in the engine; app users' logins: Nov 20 above.) Dec 5 (Luis): `secrets/` is
  gitignored and untracked, so the encrypted files live only on his Mac, not on GitHub.
- **Proposed.** Score from each league's own `scoringSettings` rather than a
  hand-copied table. Keep a dated copy of ESPN's default PPR table only as a
  test fixture.
- **Decided (Dec 4, Luis): PPR only, on purpose.** "I deliberately left out other scoring
  formats." The backtest, the frozen rule and its held-out test use ESPN's default PPR league
  and FantasyPros' PPR rankings; both his leagues score exactly like it. Live, ESPN's projection
  and Receipts follow each league's own scoring, but the rule's adjustments are PPR points. The
  server labels each league PPR, Half PPR or Standard (`writer/league.py`) and nothing acts on
  it yet. Half-PPR and standard would each need their own test: on 2025's close RB/WR/TE pairs,
  re-scoring changes ESPN's own pick in 5.6% (half-PPR) and 13.2% (standard). It is slide 4,
  Decision 2, with option A's chart (`docs/slides/figures/scoring_formats.py`).
- **Proposed.** Pull each league's history (drafts, transactions, trades) once
  and keep our own append-only copy.
- **Proposed.** Poll ESPN live scoring only while games involving a rostered
  starter are in progress, every 30–60 s, with backoff on errors. (Nov 20:
  the same for Sleeper and Yahoo; one poll per league, shared by every user
  in it.)

## Signals

| Signal | Proposed method | Display |
|---|---|---|
| Role | Snap share, route participation, target share, carries, red-zone usage from nflverse; recent trend against the season | Trend arrow with games counted |
| Matchup | Points allowed minus what those same opponents usually score (baseline from nflverse expected fantasy points). Shrink toward the league mean using split-half reliability measured on 2016–2025. Prior from season so far plus last season, mild recency decay. WR/TE shrunk harder than QB/RB. | Adjusted number with n and an interval; raw rank shown only next to the adjusted rank |
| Matchup location | **Decided (Nov 9):** free target-location splits first (pass location × depth). Slot vs. outside deferred. **Proposed (Nov 17): context only, not in the call.** A defense's points allowed by location cell or by route type don't carry over from weeks 1–9 to 10–18 (r = 0.02), and fit features built from them don't beat ESPN (`docs/research.md`, "Coverage, routes and target location"). | Left/middle/right × deep/short grid |
| Market | Props → expected PPR: power or Shin margin removal, alternate lines or ladders to estimate the mean, anytime-TD odds → λ = −ln(1−p), rescaled to team implied TDs. Kalshi fantasy-point markets as a cross-check where volume is meaningful. | Market rank vs. FantasyPros consensus and ESPN projection (dumbbell) |
| Game environment | Team implied total from the game's spread and total (closing lines until at-the-lock lines are collected). Nudges ESPN's projection by a per-position weight fit on the tuning seasons. | Implied total next to the league average, ▲/▼ |
| Weather | Flag sustained wind ≥ 15 mph, strong at ≥ 20 mph, and measurable snow. Rain and cold are minor notes. Retractable roof shown as a probability until 90 minutes before kickoff. The backtest uses Open-Meteo day-ahead forecasts (JMA, 2018+), as known at the lock (Nov 17). | Flag glyph plus forecast time |
| Health | Practice participation, game status, inactives at T−90 | Status chip |
| League behavior (trades) | Roster need (lineup slots, byes, injuries), standings (buyer/seller), history (trade count, positions acquired, draft tendencies). With little history, need dominates and the card says so. | Suitor list with likelihood and reasons |

Not used: home/away defensive splits, public betting percentages, ADP.

- **Proposed (Nov 17, evening). Coverage is context, not a call input, for
  now.**
  - Screened on 2018–2021 and checked on 2022–2024: man/zone fit, route fit,
    location fit, man rate and pressure. None beat ESPN on close calls.
  - Defense scheme is a stable trait (man rate r = 0.76 half to half), and
    receivers have a modest man/zone tilt (r = 0.32). Both are worth
    showing on the matchup sheet, labeled "not in the call".
  - Live coverage data is paid (the free file is published after the
    season). Slot vs outside isn't in any free data.

- **Proposed (Nov 17).** First evidence from `filmroom backtest explore`
  (2018–2024 only; details in `docs/research.md`): ESPN under-reacts to the
  game line, most for QBs (+0.45 points per implied point beyond its
  projection). Nudging ESPN's QB projection by the implied total won 58% of
  QB close-call disagreements in 2022–2024 (95% CI 54.5–61.6%). On RB/WR/TE,
  lines, matchup and vacated volume did not beat ESPN. Wind looks real but
  was tested on game-time weather, so it waits for forecasts. FantasyPros'
  weekly consensus is about as good as ESPN on close calls, and on QBs it
  matches the line-nudged ESPN, so beating "the apps" will take more than
  these inputs. Nothing here has touched 2025.
- **Proposed (Nov 17, second batch; `filmroom backtest more`, details in
  `docs/research.md`).**
  - Wind can now be measured as known at the lock, from Open-Meteo's
    day-ahead forecasts. ESPN under-adjusts by about −0.09 points per mph
    for QBs and −0.065 for WRs.
  - Pace, pass rate over expected, red-zone use and expected fantasy points
    don't beat ESPN on RB/WR/TE.
  - What does, slightly: averaging ESPN, Sleeper and FantasyPros. It won
    53.1% of disagreements with ESPN and 51.5% with FantasyPros, 2022–2024,
    both intervals above 50%.
  - For QBs, the line nudge plus red-zone rushing reached 60%.
  - Candidate rule for the one 2025 run:
    - RB/WR/TE: the three-app average;
    - QB: the three-app average nudged by implied total, red-zone rushing
      and forecast wind;
    - K: nudged by the line and forecast wind.

    Freeze it before 2025 is touched. (Superseded Nov 17, late: the forward
    candidate is `candidate-fp-open`, under Evaluation.)
- **Proposed (Nov 17, late). FantasyPros' Sunday consensus is a call input
  at QB, RB, WR and TE.**
  - Source: FantasyPros' own past weekly pages, stamped about 1 PM ET Sunday
    (`docs/research.md`, "FantasyPros' Sunday consensus archive").
  - It nudges ESPN's projection toward the consensus rank, read as ESPN
    points. A freeze would move ESPN about 40% of the way at RB, about 45%
    at QB and TE, and about 65% at WR.
  - It survived the 2018–2021 screen at those four positions, not at K or
    D/ST.
  - Friday scrapes show the same pattern (leak check), so it is the gain
    from blending forecasts.
  - For the app: "the experts' consensus" is a signal with a direction and
    points, like the line.
  - **Built Nov 28 (Luis: "build the fantasypros sunday read tonight"),
    not deployed yet.** At each Sunday lock the tick reads this week's QB,
    RB, WR and TE pages (robots.txt first, 5 s apart, stop on 403/429;
    about 25 s), and the writer computes `fp_gap` from the newest pages and
    ESPN's default-league projections from the same lock, exactly as the
    backtest did (`fp_sunday.gaps`; identical on 2026 wk 9, 2025 wk 14 and
    2024 wk 7). Before Sunday's first lock the gap is unknown and adds 0, so
    Thursday, Friday, Saturday and morning international calls never use it,
    as in the backtest. Monday's players use Sunday's last read.
- **Tested (Dec 10, Luis's two questions; `docs/research.md`, "Two questions from Luis").**
  - **Forecast wind at WR, on top of the frozen rule: not added.** Luis: "retest for WR
    only on top of the current rule". `candidate-fp-open-wrwind` was registered before
    the run (`2aa80dd`; bar: the week-bootstrap lower bound of points per disagreement
    against `candidate-fp-open` above 0). On the same 2022–2024 pairs: +0.33 points per
    disagreement (−0.19 to +0.83), right on 53.0% of 3,839. It fails the bar. Wind does
    cost WRs points beyond ESPN and the experts (−0.063 a mph, se 0.015), but picking on
    it doesn't gain reliably. The app keeps wind as context at WR.
  - **ESPN after a bad week: no overcorrection found** (exploratory, 2018–2024). ESPN moves
    the next projection 0.07–0.12 points per point of the miss. Players don't beat the
    lowered number afterwards: QB and RB do slightly worse, WR and TE about the same. No
    input proposed.
- **Screened (Dec 10, Luis's find; `docs/research.md`, "FFToday's weekly projections").**
  FFToday publishes its own weekly projections, not ESPN's. Luis: "yes start the download
  and the screen".
  - The input `fft_gap`: FFToday's stat line in ESPN PPR points minus ESPN's projection.
  - It was screened on 2018–2021 on top of `candidate-fp-open`, defined in `9a2815a`
    before any result.
  - **QB survives:** +0.22 points of ESPN's miss per point of the gap (+0.08 to +0.35).
    RB, WR and TE are out, which suggests FantasyPros already carries FFToday's view there.
  - **QB run on 2022–2024 (Luis: "yes run the qb test"): fails its bar, not added.**
    - `candidate-fp-open-fft` was registered in `4477aaa` before the run. The bar was the
      week-bootstrap lower bound of points per disagreement against `candidate-fp-open`
      above 0.
    - On the same pairs: +0.43 points per disagreement (−0.59 to +1.48), right on 52.1% of
      547.
    - The QB slope holds (refit on 2018–2024: +0.18, se 0.055), but the picks it changes
      are too few to gain reliably.
    - The rule is unchanged, and nothing in the app reads FFToday.
- **Free items 1–3 (Dec 10, Luis: "yes start the free items 1-3"; `docs/research.md`,
  "Where accuracy could still come from").** Each input and bar was written down
  (`edc0d75`) before any result.
  - **Sleeper's archive passes the rewrite check.** On 2026 weeks 11–13 it matches our own
    pre-kickoff copies on 69% of 1,132 player-weeks. The rest moved 0.07 points on average,
    toward the result only 48% of the time.
  - **Sleeper on top of the frozen rule: not added.**
    - The 2018–2021 screen keeps QB, RB, WR and TE (+0.18 to +0.39 a point of the gap);
      K is out.
    - `candidate-fp-open-sleeper` (`4eb27a9`) against `candidate-fp-open` on the same
      2022–2024 pairs: +0.19 points per disagreement (−0.20 to +0.59), right on 51.9% of
      5,397. It fails the bar, the same pattern as WR wind and FFToday.
  - **FantasyPros' mid-week scrape as `fp_gap`'s fallback: passes its dev bar, barely.**
    - `candidate-fp-open-fri`: when the Sunday page isn't public at a pair's lock, the
      Friday scrape (`fp_fri`) stands in with its own weight. It reaches Saturday locks
      and Sunday pairs without a Sunday page, not Thursday locks.
    - Against `candidate-fp-open` on the same 2022–2024 pairs: +0.88 points per
      disagreement (week bootstrap +0.03 to +1.67; cluster t +0.04 to +1.72), right on
      55.2% of 1,170.
    - Not in the live rule: a pass only sends it on to a judged run on seasons it hasn't
      seen, and where that run happens is Luis's call.
  - **FFToday can't stand in at Thursday locks.** Its final number moved on mid-week news,
    so nothing archived is public that early. The tick saves a mid-week FantasyPros copy at
    Thursday, Friday and Saturday locks from now on, for a later fit. It's stored apart, so
    the live rule doesn't read it.
  - **D/ST on the opponent's offense (sacks taken per dropback, giveaways per game, last
    starting QB Out or Doubtful): out.** None adds to the opponent's implied total.

## Evaluation

- **Decided (Nov 24, Luis).** Receipts are in the demo ("I do want them"),
  reversing the Nov 23 scope that left them for if time was left. Graded live
  calls are the demo's independent check: the expected result (who outscored
  whom) comes from the real games, not from Film Room. Widgets and the Live
  Activity stay optional.
- **Decided (Dec 2, Luis).** The live result is reported for both of his leagues, not
  only his own: slide 4, the README and the demo script give week 12 as 5 of 7 and 0 of 4
  (5 of 11 graded; found Dec 3: the other league's 5 Thanksgiving calls were made after their
  lock, since he added that league Nov 29, so Receipts skips them, and its left-out count
  has no line for that), say that ESPN's projection picked the same player on all 11,
  and give the stand-in for weeks 1–11 as 14 of 29 and 29 of 51. Why: one league alone
  could read as picking the better result.
- **Proposed.** Receipts: every call is saved with its inputs and timestamps
  before its game's kickoff and graded after Tuesday stat corrections. Report
  by signal and by position.
- **Proposed (Nov 24): how Receipts are graded** (built in
  `engine/src/filmroom/writer/receipts.py`; round 9's rule, Decided Nov 14,
  made exact).
  - Film Room's receipts are its frozen start/sit calls with a pick: the last
    call the writer showed before each lock. A call made after its lock (the
    writer wasn't running before it), a No call and a health call aren't
    graded.
  - "Made" is read from ESPN's box score, the week's final lineup: one of the
    two started and the other sat on the bench. Both started, both benched,
    one moved to IR, one off the roster, and ties are left out. Film Room's
    left-out calls are counted by reason, so none disappear silently.
  - Right: the pick outscored the other, in the league's own points from that
    box score. The margin is the pick's points minus the other's. A player who
    didn't play scores 0, as ESPN scores him.
  - When: from the box score read on or after the Tuesday after the week's last
    game, 5 PM ET (4p CT); the writer reads each week once after that time.
    Until then a frozen call is pending ("graded Tuesday"). Assumption, not
    checked: ESPN has applied the week's stat corrections by then. Week 11's
    points read Tuesday 8:24a ET and 10:41p ET matched for all 178 rostered
    players; whether ESPN corrects later in the week is unknown.
  - The stand-in: before Film Room's first week, ESPN's projection is the
    caller on the same close pairs the writer calls (all six positions, both
    projected 5+, under 3 apart, a starter and a bench player). Round 9
    counted RB/WR/TE only, from before the Nov 17 decision to pool all six,
    so weeks 1–9 read ESPN right on 11 of 21 instead of 7 of 15 (the RB/WR/TE
    part is still 7 of 15). With weeks 10–11, ESPN is right on 14 of 29 and
    Luis started its pick on 27.
  - Film Room's first week for a user: the first week that starts after the
    rule was frozen (Nov 23, so week 12), and no earlier than the first week
    the writer kept a payload for them. Railway kept week 11 payloads on the
    evening of Nov 23; that doesn't make week 11 a Film Room week.
- **Proposed (Nov 24): Receipts ride in the week row.** The `WeekPayload`
  gets an optional `receipts`: the graded history, the frozen calls still
  pending, and the left-out counts, rebuilt on every writer run from its kept
  payloads and the stored box scores. Why: the app already reads that one row
  under row-level security ("read your week rows"), so there's no new table,
  policy, migration or read path, and a season is about 40 rows. Adding an
  optional field keeps contract version 1, so the app and the writer can ship
  in either order: an older app ignores it, and the new app says Receipts
  aren't written yet when it's missing. The cost: each week row repeats the
  season's receipts.
- **Proposed.** Baselines: ESPN projection, FantasyPros weekly consensus, and
  the player's trailing average. Market vs. experts is graded on disagreements
  of at least *N* ranks (*calibrate*).
- **Proposed.** Backtests on 2018–2025 rebuild each week from data that existed
  then (FTN `date_pulled`, dated depth charts, Open-Meteo Previous Runs). A
  deliberately leaky backtest must fail the check.
- **Proposed.** Paired comparisons on the same inputs; choose the bar before
  running (course measurement practice).
- **Proposed (Nov 17, `docs/edge-research.md` §3.6–3.7).** Power decides the
  held-out test, more than ideas do.
  - A QB-only rule gets about 520 disagreements a season. Overlapping pairs
    halve the effective sample, so a true 56% would pass 2025 only about
    half the time.
  - So: one pre-registered, pooled endpoint (every position the rule calls,
    e.g. QB + D/ST + K + RB/WR/TE), a frozen config, an experiment log, and
    a cluster bootstrap by week.
  - New signals get screened on 2018–2021 only, since 2022–2024 has now
    judged about 40 tests.
  - **Decided (Nov 17, Luis).** K and D/ST pairs count: the test pools all
    six positions (`freeze --positions QB,RB,WR,TE,K,D/ST`). So Film Room
    makes kicker and defense calls; with one of each on a roster those are
    streaming suggestions (a pickup from waivers), not yet designed.
  - **Decided (Nov 17, Luis).** The goal is **more points**: on the
    disagreements, our picks' actual points minus ESPN's picks', averaged.
    The held-out run passes if its 95% week-bootstrap lower bound is above
    0 (`freeze --goal more_points`). The share right is reported alongside
    and stays the Receipts number. This replaces the Nov 12 bar (below).
    The case, on 2022–2024, all six positions, same calls:
    - right more often: 53.3%, lower bound 51.1%, z 3.1; power on 2025 +
      2026 weeks 1–9 about 59% (31% if the edge shrinks by a third);
    - more points: +0.65 a disagreement, lower bound +0.26, z 3.4; power
      about 67% (36%). The gain comes mostly from kickers (z 2.3 vs 1.7);
      QB/RB/WR/TE alone are even (52% vs 51%);
    - points is what wins a matchup, and the rule picks by nudged mean,
      which aims at points;
    - the cost: points are lumpier. The top 5% of disagreements carry 28%
      of the gain, so a few blowouts move the result more;
    - when picks can use the chance of outscoring, the pick still goes to
      the higher nudged mean; the chance is shown as conviction.
  - **Decided (Nov 17; Luis left it to the agent).** 2025 and 2026 weeks
    1–9 are one pooled test (`freeze --confirm-seasons 2025-2026`; the
    confirm run cuts 2026 at week 9). Why:
    - power: about 43% → 59% pooling all six positions, 37% → 52% for
      QB/RB/WR/TE only;
    - 27 week clusters instead of 18, so the week-clustered interval is
      steadier;
    - nothing in the rule was developed on 2026: every screen used
      2018–2024, and `check_tuning` refuses 2025 and later;
    - one look, one pass or fail. Two separate tests would either both
      have to pass (lower power) or let either pass (more false passes).
    2026 week 10 onward stays out: those weeks are watched live (the week
    10 forward check) and become the Receipts record.
- **Proposed (Nov 17, evening; set up as Luis asked).** The combined test
  exists: `filmroom backtest endpoint dev | freeze | confirm`
  (`docs/research.md`, "The combined test, set up").
  - D/ST and the Questionable tag are in the harness.
  - Every input is read at the pair's lock. An input not yet public then
    counts as unknown.
  - Every test goes in `docs/experiment-log.csv`.
  - On 2022–2024 the candidate rule gains +0.65 points per pooled
    disagreement (week bootstrap +0.27 to +1.03) and is right on 53.3% of
    9,821 (51.2–55.4).
  - Disagreements cluster by week (design effect about 4, not 2), so even
    the decided run (2025 + 2026 weeks 1–9, on points) would pass only
    about 67% of the time at that edge, 36% if it shrinks by a third.
  - Don't freeze yet. First add earlier lines (the AusSportsBetting opening
    and closing archive), the three-app average once Sleeper clears its
    rewrite check, and props.
  - `confirm` won't run without a committed freeze carrying the three
    decisions (all made Nov 17: all six positions, 2025-2026, more
    points).
- **Decided (Nov 17, Luis): build the opening-line input.** **Proposed:** how
  it works (`docs/research.md`, "Opening lines for pairs across kickoff
  windows"; rule `candidate-nov17-open`).
  - In a pair across kickoff windows, the later game's opening line stands
    in for its close, which isn't public at the pair's lock.
  - The open is read as the close it predicts (fit on 2018–2021 games), with
    its own slope fit on 2018–2021.
  - Stamp: noon ET on the Wednesday on or before kickoff. An assumption:
    AusSportsBetting gives no fixed time; "opening" is the first price its
    feed logs once the market opens (Luis, Nov 17). Opens kept out of
    Thursday locks give +0.80 instead of +0.86.
  - On 2022–2024: +0.86 points per disagreement (week bootstrap +0.48 to
    +1.21), was +0.65. Power on the decided run: about 91% at that edge,
    60% at two thirds of it.
  - **Decided (Nov 17, Luis, "for now").** The 2025–26 line source is
    Betr's opening lines from the same file, though they are noisier than
    the bet365 opens the rule was fit on, and 2025 week 5 has none (those
    pairs read no open). The Odds API's historical lines at each lock (about
    14K credits) stay the alternative.
- **Proposed (Nov 17, late). The forward candidate is `candidate-fp-open`:**
  the Nov 17 candidate, plus FantasyPros' Sunday consensus at QB/RB/WR/TE,
  plus opening lines in pairs across kickoff windows. It was named before
  its 2022–2024 run.
  - On 2022–2024: **+0.88 points per disagreement** (week bootstrap +0.64
    to +1.13), right on 54.4% of 18,263. Every season is above 0 (2024 is
    the weakest at +0.69). RB/WR/TE gain +0.79.
  - Power on the decided run is about 100% at that edge and 90% at two
    thirds of it, so power no longer holds up the freeze.
  - Line source decided (Betr, above). When to freeze is open; Luis is in
    no hurry (Nov 17). Until then nothing may read 2025–26 results.
  - Then: `freeze --rule candidate-fp-open --positions QB,RB,WR,TE,K,D/ST
    --confirm-seasons 2025-2026 --goal more_points`, commit, and run
    `confirm` once.
- **Decided (Nov 23, Luis): freeze `candidate-fp-open` now,** so week 12
  gets the first live calls and the app shows this season's numbers. Run:
  `freeze --rule candidate-fp-open --positions QB,RB,WR,TE,K,D/ST
  --confirm-seasons 2025-2026 --goal more_points`, commit the file, then
  `confirm` once. After the confirm run, this season's results may be read.
  - **Done Nov 23. PASS.** On 2025 and 2026 weeks 1–9 (never read before):
    +0.74 points per disagreement (week bootstrap +0.37 to +1.12; cluster t +0.35 to +1.14), right on 53.5% of 9,619 disagreements (51.6–55.3%); 27 weeks (2025 and 2026 weeks 1–9), design effect 3.6. The lower bound is above 0, so the decided goal is met. Film
    Room's calls use these frozen weights
    (`docs/preregistration/endpoint-2025.json`) from week 12 on; this
    season's results are no longer held out.
  - **Decided (Dec 1, Luis): a regression test pins the week bootstrap's sort** (the
    debugging story, slide 5: `75aab11` didn't sort the weeks, `c3433cb` does).
    `test_endpoint.py::test_the_week_bootstrap_ignores_row_order`: the same rows, shuffled
    five ways, must give the same interval with the same seed. It passes, and fails with
    `.sort(WEEK)` removed (the planted bug). Slide 5 cites it.
- **Decided (Nov 12).** What a call is and when it's right:
  - The graded unit is a start/sit pair: two players at the same position on
    the same fantasy team and week.
  - The pick is right if that player outscored the other. Ties are dropped.
  - Points gained per call are reported alongside. (Nov 17: points
    gained became the goal and the share right is reported alongside.)
  - "Beats his projection" calls are not graded on their own: only 41% of
    players beat ESPN's projection, so "under" looks right for free.
- **Decided (Nov 12).** Every signal locks at kickoff − 60 minutes. A pair
  locks at the earlier of its two kickoffs.
- **Decided (Nov 12; the measure and seasons replaced Nov 17, above).** The
  bar, set before running: on held-out 2025, our
  pick beats ESPN's pick on the pairs where they disagree, with the 95%
  interval (resampling whole weeks) above 50%. Since Nov 17: points gained
  above 0, on 2025 + 2026 weeks 1–9. Conviction levels must also
  rank in order (4 of 4 hits more often than 3 of 4, and so on).
- **Proposed (Nov 12).** ESPN's past projections exist for every player,
  2018–2026, through ESPN's default PPR league (`docs/research.md`). That
  makes the ESPN comparison league-wide rather than limited to Luis's
  league. For league-wide tests, a pair is two players at the same position
  in the same week, both projected 5+ and under 3 points apart; Luis's
  league stays the "would it have helped me" view. Loaded Nov 12: every
  season 2018–2026 gets 56–57% of these close calls right, with no sign of
  hindsight in the older seasons. The 2025 test therefore has about 36,600
  close pairs instead of about 1,300. ESPN's projection is stamped at
  kickoff and used at the lock through a named 60-minute allowance, like
  closing lines.
- **Decided (Nov 12).** Seasons are split three ways:
  - tune on 2018–2024 (props: 2023–24);
  - run 2025 once;
  - keep 2026 weeks 1–9 as a second untouched check, then Receipts.
- **Decided (Nov 12).** Free data first. Buy the $59 props month once the
  harness works.
- **Proposed (Nov 12).** Stamping rules for when data became public, in
  `engine/src/filmroom/nflverse.py`:

  | Data | Stamped at |
  |---|---|
  | Stats and snaps | kickoff + 1 day |
  | Final injury status | kickoff − 24 h |
  | Game-day inactives | kickoff − 90 min |
  | Closing lines | kickoff |

  Closing lines are used through a named 60-minute allowance that is
  printed with every result, as a stand-in for the line at the lock.
- **Proposed (Nov 12).** Plausibility alarm: a method right more than 65% of
  the time on 300+ close calls (projections under 3 points apart) is treated
  as a leak. ESPN gets 55% on these.
- **Proposed checks** (`check` command):
  1. Fantasy points match ESPN's totals for a sample of players and D/STs.
  2. Implied totals favor the favorite (nflverse `spread_line` positive means
     home favored; ESPN's sign is the opposite).
  3. Leakage alarm on a broken time split.
  4. Planted answers in synthetic data; no skill on pure noise.
  5. Forecasts compared with recorded game conditions.
  6. Prop-to-points conversion calibration.

## Data rules

- **Proposed.** Append-only snapshots with checksums; store raw responses; never
  overwrite.
- **Proposed.** A player with no prop line has no market signal, not a zero.
- **Decided (Nov 10).** Backtests use one prop snapshot per game at kickoff − 60
  minutes (after inactives at T−90), US books, 8 markets: passing yards,
  passing TDs, interceptions, rushing yards, receptions, receiving yards,
  anytime TD, kicker points. Changing this after the paid pull means paying
  again.
- **Proposed.** Kalshi fantasy-point markets settle on Sleeper full PPR
  (interceptions −1); compare in ranks or convert before using against ESPN
  scoring.
- **Proposed.** Maintain our own stadium table (coordinates, roof, field
  orientation, altitude); override nflverse's international roof labels.
- **Proposed.** Free data first: ESPN, nflverse, FantasyPros via DynastyProcess,
  Kalshi, NWS, Open-Meteo, The Odds API free tier. Optional paid: Odds API
  $30/mo, one $59 month for a 2023–2025 props backfill.
- **Decided (Nov 17).** FantasyPros' terms allow everything we need (Luis
  read them): the past weekly ranking pages can be read and stored for the
  Sunday consensus archive. robots.txt still applies (crawl-delay 5; no
  `/api/` or `/json/`).
- **Proposed (Nov 17).** AusSportsBetting's odds file (`nfl.xlsx`, a browser
  download by Luis) says "personal use only; do not make this data available
  on another website". It is kept only in `data/raw` (gitignored), used in
  backtests, and never shown in the app.
  - **Decided (Nov 20, Luis).** Backtests only: no call served to another
    person, TestFlight included, is computed from it. In the app, opening
    lines come from The Odds API's snapshots (its terms allow storage and
    in-app display). **Proposed:** refit the open-to-close map for the Odds
    API's first daily snapshot, since that "open" isn't bet365's.
  - **Decided (Nov 30, Luis): other accounts get no opening-line fallback.** Two
    things in the live writer were fit on this file: the open-to-close map
    (`writer/rule.py`, `OPEN_IMPLIED` and `OPEN_SPREAD`) and the frozen rule's
    opening-line fallback weights. The fallback nudges a player whose own game line
    isn't public when his pair locks; in week 12 it touched 1 of Luis's 17 calls
    across both leagues. Only Luis's account uses it. For every other account the
    fallback adds 0, as the rule does when no line is known, and that account's
    provenance says so, so no call served to another person is computed from the file.
    Rejected: reading coefficients fit on the file as outside its terms; keeping
    sign-ups off until a refit on The Odds API's snapshots (they start mid-November,
    too little before Dec 5).
- **Proposed (Dec 10): FFToday's weekly projections** (`fftoday.py`).
  - What the site shows: robots.txt holds only comments, there's no terms page, and the
    footer reads "All rights reserved".
  - So the pages stay in `data/raw` (gitignored) for backtests only; the tests use made-up
    pages. Nothing in the app reads FFToday.
  - Live use waits on Luis's decision on its terms.
  - **Decided (Dec 10, Luis):** download 2018–2024 and screen it ("yes start the download
    and the screen").
- **Proposed (Claude, Nov 30): no people in committed data** (the course guide: fixtures
  "synthetic or scrubbed, never real personal data"). In the replay (`engine/replay/`), the
  contract fixture and the app's bundled sample, each manager is "Manager <team id>" and each
  team "Team <id>"; member IDs and the league ID are made up; uploaded logos are dropped.
  Team abbreviations, ESPN's stock logos, players and NFL data stay. Team names go too because
  one carried a member's first name. The history still holds the earlier fixture (the repo
  is private). Dec 1: put to Luis; not confirmed yet, so it stays Proposed.
  **Decided (Dec 1, Luis): the history stays as is** before the professor and the TA get
  access: no rewrite, so commits before `1eb49a6` keep the old fixture's 10 names, and every
  hash the slides cite stays valid.
  **Decided (Dec 9, Luis): the repo stays public, as it is.** He made `luistap/film-room`
  public by Dec 9. Two design mockups still carry his leaguemates' real names and team names
  (`design/gen/look/project/Playbook-Live.dc.html`, `design/gen/r8/Playbook-Live-2025.dc.html`),
  and `design/gen/sysgen/r7.js` and `r14.js` carry two team names. Asked whether to scrub
  them, rewrite the history or go private again, he chose "Leave as is".
- **Noted (Nov 20).** Sleeper's API is for non-commercial use: fine for a
  free TestFlight; revisit before charging or showing ads.

## Platform

- **Decided (Dec 1, Luis): `ops/demo` keeps the app build's log in a file** and prints
  only errors on a failure, instead of the two supabase-swift deprecation warnings in
  `WeekSource.swift`. Moving to the new initializers (`logger:`) waits until after the
  demo, because it touches the live sign-in code.
- **Proposed.** Deployment target iOS 26 (widget push and scheduled Live
  Activities). Luis's iPhone 14 Pro Max runs iOS 27.
- **Proposed.** Live Activities: one per league matchup. Sunday uses two (about
  12:50–7:45 PM, then 8:10–11:45 PM) because of the 8-hour cap; Thursday and
  Monday use one each. Started by push-to-start, updated by push from the
  engine (APNs token auth). Phases: pregame, live, final. Alert only on lead
  changes. Week 10 shows the split has to move when there is an
  international morning game: Luis's Sunday runs from the 9:30 AM ET Munich
  kickoff to the end of SNF. Splitting between the early and late windows
  would keep both activities under 8 hours (round 11; not decided). The
  real week 10 log (Nov 15–16) bears this out: Sunday ran from 8:30 AM to
  10:25 PM CT, and handing over when the noon games end (3:17 PM) gives
  two activities of about 7 hours each. The week's only lead change came
  at 12:54 PM on a 0.2-point passing-yards tick (−0.1 to +0.1).
- **Decided (Nov 16).** The Live Activity alerts on every lead change, in
  either direction, however small: "a lead change is a lead change," and
  0.1 is fine (Luis).
- **Proposed (Nov 16).** A tie is not a lead change. The alert comes when
  the other team goes ahead, not when the margin reaches 0.0.
- **Proposed.** Widgets carry pregame content (iOS refreshes them every 15–60
  minutes); a widget push requests a refresh when lines or injury news change.
- ~~**Proposed.** The engine runs on Luis's Mac or the school Linux machine and
  sends pushes to Apple directly. Whether ESPN blocks cloud hosts is unknown.~~
  Superseded Nov 20:
- **Decided (Nov 20; Luis asked for the host most often used with
  Supabase).** The server runs on **Railway**: the engine's quarter-hour
  tick, game-day live polling and the push sender, in Python, as a cron job
  plus an always-on worker. Supabase's own scheduled jobs (pg_cron calling
  Edge Functions) run TypeScript only, with 256 MB of memory, so they can't
  run the engine; Supabase names no host for Python, and Railway has its own
  guides and templates for this setup (Fly.io and Render are the usual
  alternatives). The Mac stays the development machine. ~~**Check first:**
  whether ESPN's API answers from Railway's addresses (unknown).~~
  **Checked Nov 20: it does.** A throwaway Railway service (region
  us-west2) made the engine's ESPN default-projections read (no league ID,
  no cookie) three times: HTTP 200, the full 25.8 MB and 1,061 players in
  about 1.5 s each, the same as from the Mac. The service was deleted
  afterwards. Not yet tested: polling every 30–60 s for hours from one
  cloud address, a private league read with cookies, and Railway's other
  regions (Supabase is in us-east-1).
- **Decided (Nov 28, Luis).** The app hands a league to the server through a
  small web endpoint in the Python server on Railway, not a Supabase Edge
  Function: it reuses the engine's ESPN client (already reading ESPN from
  Railway every hour) to preview a league (name, teams, your team when ESPN
  knows it) and, on save, fills `leagues` and `league_members`, stores a
  private league's ESPN sign-in with `set_league_login()` (Vault) and writes
  the first week at once, so This Week fills in seconds after onboarding.
  Account deletion goes there too. **Proposed:** a second Railway service from
  the same image, so the endpoint's deploys and crashes never touch the
  quarter-hour tick; every request carries the user's Supabase session,
  checked by the endpoint; ESPN cookies never logged. Costs accepted: a public
  URL and doing that check ourselves.
  - **Decided (Nov 28, Luis): the endpoint runs inside the tick's service**, as
    a second process in the same container, not as its own service: a Railway
    volume mounts on one service, and writing the first week needs the
    writer's volume (line snapshots, ESPN projections, FantasyPros pages, past
    weeks). The endpoint restarts itself if it crashes, so the tick keeps
    going; a deploy of either restarts both (the deploy rule already covers
    it). Rejected: a separate service whose leagues the worker picks up within
    a minute, and a separate service calling the worker over Railway's private
    network.
  - **Decided (Nov 28, Luis): public ESPN leagues first**; private leagues
    next, through ESPN's own sign-in page in a sheet (round 14 row 4 A), the
    way the FantasyPros app asks for an ESPN sign-in. Built Nov 28
    (`engine/src/filmroom/web.py`): preview (a league link or ID: name, teams,
    the team the link names), save (`leagues`, `league_members`, then the first
    week written at once, about 7 s), account deletion (the user and every row
    of theirs; leagues no one else is in). Every call carries the user's
    Supabase session, which Supabase Auth checks; 30 previews and 10 saves per
    user per 10 minutes.
- **Decided (Nov 20, Luis).** The Railway job keeps its snapshots on a
  Railway volume, which `ops/railway/pull` copies into the Mac's store. The
  alternative was Supabase tables: a season of ESPN projection snapshots
  would fill much of the free plan's 500 MB. The tick runs there since
  Nov 20 (us-east4, every quarter hour; `ops/README.md`).
- **Decided (Nov 20, Luis).** The tick runs as an always-on worker that
  starts each quarter hour's run itself, not as a Railway cron job.
  Railway serves volume files only from a running container, and a cron
  container exits after each 2-second run, so the pull couldn't reach the
  snapshots; cron runs also started 10 s to 2.7 min late. Game-day live
  polling needs an always-on process anyway.
- **Decided (Nov 20).** Notifications go straight from the server to Apple
  (APNs, token auth with a `.p8` key kept under `secrets/`): alerts, Live
  Activity updates and starts, and widget pushes. No Firebase: on iOS its
  messaging only relays to APNs, and Android isn't planned (Luis, Nov 20).
- **Proposed (Nov 20).** What keeps notifications reliable:
  - every push token stored per install: the device's, each Live
    Activity's, push-to-start, and the widgets' (iOS 26); tokens Apple
    reports dead (410) are deleted;
  - builds from Xcode use Apple's sandbox push server; TestFlight and App
    Store builds use production;
  - lock reminders are time-sensitive (an entitlement); lead changes are
    normal alerts; results are passive; a changed call replaces the earlier
    alert (same collapse ID) instead of stacking;
  - widget pushes are budgeted and delivered when iOS chooses, so widgets
    keep timelines; the Live Activity is the live surface.
- **Decided (Nov 20, Luis): how the phone gets engine output** (open in
  `NOTES.md` since Nov 12, due by week 12). The server writes each user's
  week (the `WeekPayload`) to Postgres, one row per user, league and week,
  readable only by that user (row-level security). The app reads it with
  Supabase's Swift client; widgets read the copy the app keeps in its app
  group, and a widget push asks them to reload.
- **Built (Nov 23): the `WeekPayload` contract, version 1.**
  `contract/week_payload.schema.json` (JSON Schema 2020-12) is the one
  source of truth. It holds the league, the week, teams, the
  head-to-head, both lineups, every rostered player in the league, this
  week's games, This Week's calls, Q history, the League map and
  provenance labels.
  - **The engine owns the numbers; the app owns presentation.** Signed
    numbers follow the color rule: positive helps the call's first player,
    the one in your lineup now, so the app colors by sign alone.
  - **Pages hang off what they describe.** The matchup and props pages
    and the injury report live on the player; the line over the week,
    news, weather and pace on the game. A call's signals name the page
    their row opens.
  - **Checks.** `filmroom.payload.problems()` checks the schema and every
    id reference (the writer runs it before each upsert).
    `FilmRoomKit.WeekPayload.decode` refuses a schema version it doesn't
    know. Both test suites read the same fixtures in `contract/fixtures`,
    and both check the version against the schema's.
  - **The fixture.** `week11-sat.json` is Luis's league as of Sat Nov 21
    4a CT, the moment round 18 was drawn. Its matchup and pace numbers are
    2024 stand-ins and its props are a sample; the provenance list says
    which parts are which.
  - **A call's pick, for now.** The frozen rule's higher number, with no
    agreement threshold yet (*X* is still *calibrate*), so every close
    pair shows a pick until the threshold is set.
  - **Decided (Nov 23, Luis): calls only for the user's own team**, at
    least for now (no opponent-side calls).
  - **Decided (Nov 23, Luis): This Week shows every close pair** as a
    clip (9 in week 12: 8 pairs and one questionable player), not one per
    bench player or only the swaps.
  - **Decided (Nov 23, Luis): same-position pairs only for now**, the
    pairs the frozen rule was tested on. **Pinned (Luis wants it tested):**
    cross-position FLEX pairs (an RB in FLEX against a bench WR, and so
    on). Test it like any new rule: screen on 2018-2021, judge on
    2022-2024, log it in `docs/experiment-log.csv`, before any such pair
    becomes a call.
    **Decided (Dec 9, Luis): how the cross-position test runs** (it replaces the
    seasons above).
    - The rule is the frozen `candidate-fp-open` as it is. Each player gets ESPN's
      projection plus his own position's frozen nudges (the Q tag and the FantasyPros gap).
      Nothing new is fit.
    - Pairs: an RB, a WR or a TE against a player at another of those positions, in the
      same week, both projected 5+, under 3 apart, ties dropped. The thresholds are the
      same-position test's.
    - It's judged once on 2025 + 2026 weeks 1–9, on more points: the 95% week-bootstrap
      lower bound must be above 0. The share right is reported alongside.
    - Why not 2022–2024: the frozen weights were fit on 2018–2024, so those seasons are
      in-sample. The cost of 2025–26: its same-position results were read Nov 23, but
      nothing in this rule is chosen from them.
    - Rejected: per-position offsets fit on 2018–2021 (the Nov 17 quick checks found no
      gain from mean offsets), and adding 2026 weeks 10–13 (fresh pulls, including the
      opening-lines download).
    - A side effect of the frozen rule: its nudges are centered on each position's mean,
      so a WR gets about +0.12 over an RB when every input matches.
    - **Done Dec 9. PASS** (`docs/preregistration/cross-2025.json`, frozen in `61bc21c`,
      with the stored ID map pinned). On 2025 and 2026 weeks 1–9: +0.62 points per
      disagreement with ESPN (week bootstrap +0.23 to +0.99), right on 53.2% of 9,855;
      27 weeks, design effect 4.5. The 2022–2024 estimate had been +0.74, with 87% power.
      Cross-position pairs may now become calls, but the live writer doesn't make them yet.
    - **Decided (Dec 9, Luis): live cross-position calls.** A pair gets a call when the FLEX
      makes the swap legal: the starter is in the FLEX, or a FLEX starter shares the
      starter's position and can slide into his slot. This is the rule behind slide 4's count
      (`same_position.py`). In the app it's the same clip, titled by the starter's slot, with
      both positions named ("FLEX · WR vs RB"; Receipts "RB vs WR"). Rejected: the FLEX
      starter only, and a separate "Cross-position" label. Built in `f74bb98`; it goes live
      only after his "deploy".
  - **Pinned (Dec 4, Luis): the injury itself.** "Not all injuries are created the same":
    the rule knows only the Questionable tag, one weight for every injury. To test like any
    new input: the injury the NFL's report names (knee, ankle, hamstring…; nflverse's
    `report_primary_injury`, filled on every Questionable row) and a first-game-back flag
    (pinned Dec 3, after Caleb Williams' week 6). Slide 6 names it as what the checks
    don't establish.
    - **First game back, screened (Dec 10): out at every position** (2018–2021 over
      `candidate-fp-open`; RB +0.95 points of ESPN's miss, p = 0.09, not significant over
      four tests). The injury type isn't screened: split by injury, the Q-tagged players
      who played leave tens per group.
    - **Decided (Dec 10, Luis): test the injury itself after all** ("i do want to at least
      try to account for this"). His answers:
      - Both situations: playing while Questionable, and the first game back.
      - Learn each injury group's cost on 2009–2017.
      - Fixed body-part groups.
      - The last practice of the week as the severity stand-in.
      - Defined before any result (`docs/research.md`, "The injury itself"). Two inputs,
        `inj_q` and `inj_back`, measure how far one injury's cost is from the average,
        screened at QB/RB/WR/TE on 2018–2021 with the usual bar after.
      - **Result: out, nothing added.**
        - On 2009–2017, the body part barely changes the cost of playing Questionable (a
          hamstring costs no more than an ankle). Only head/neck stands out, and the other
          way: cleared concussion players play like healthy ones.
        - Practice status adds nothing there.
        - On 2018–2021, all eight screens are out (best: `inj_q` at WR, p = 0.07).
        - After the screen, ESPN's miss on 2018–2021 Questionable players does line up with
          practice (full −0.4, limited −1.7, did not practice −2.8). 2016–2017 doesn't
          back it.
      - **Decided (Dec 10, Luis): test it** ("yes test q players' status as its own input
        on 22-24"). `candidate-fp-open-qprac` adds `q_prac` (full +1, limited 0, did not
        practice −1, for Questionable players) at QB/RB/WR/TE. It's judged against
        `candidate-fp-open` on 2022–2024 with the usual bar, and registered before the run.
      - **Result: fails, not added.** −0.16 points per disagreement (−1.26 to +0.94),
        right on 50.3% of 792. The weights fit on 2018–2021 roughly halve on 2018–2024.
        Nothing in the app reads practice status.
  - **Decided (Dec 9, Luis): the live Q tag is ESPN's from before inactives.**
    - The problem: the rule was fit on the final injury report's Questionable, for players
      who then played. ESPN shows that tag until inactives (kickoff − 90 min), then clears
      it for a player who is active. The writer read ESPN after that. In weeks 12–13, 18
      report-Q players in the kept payloads played, and the tag was gone at the lock for 11
      of them. One call's pick would have changed (week 13, Tate vs Meyers).
    - Luis's reasoning: a player who goes into Sunday Questionable is banged up, active or
      not, so the nudge should stay.
    - From inactives on, the writer reads the status in its last payload kept between the
      final report and inactives (`calls.q_tag_status`); with none kept, ESPN's status now.
      Before inactives nothing changes. That status matched the report on all 305
      player-weeks checked (weeks 12–13).
    - The Health row says both: "Smith questionable on the final report, active today: the
      rule still takes 1.2 off, as the test did." The Player case's injury tag stays ESPN's
      status now.
    - A weekly check: `filmroom writer q-check --week N`, on the Mac after
      `ops/railway/pull`, compares the tag read with nflverse's final report once nflverse
      has the week. Weeks 12–13: 306 of 307 agree. Kincaid (week 12) was added to a roster
      after his Thursday inactives, so no payload had him before them.
    - Rejected: the report itself from nflverse (rebuilt about once a day, a new dependency
      on the server, ESPN-to-NFL id matching), and the report with ESPN as backup (the
      most code).
    - The Dec 3 finding (Caleb Williams, week 12, Q on ESPN but not on the report): ESPN
      tagged him at 22:00 UTC Nov 26, after his 18:00 kickoff, so no lock read it.
  - **Built Nov 23: the server writer** (`engine/src/filmroom/writer/`,
    `filmroom writer build | run | setup`).
    - Every input is read as the backtest read it at the pair's lock
      (`writer/rule.py`); mid-week the freshest value stands in for the
      one that will be known then. So a Sunday player in a pair that
      locks Thursday gets no Q-tag nudge: his final report comes after
      that lock.
    - A call is frozen at its lock: after the lock the writer reuses the
      last call it wrote before the lock (its own copies on the volume).
    - The opening line in the live app is the first Odds API snapshot of
      the week, mapped with the 2018-2021 open-to-close fit (AusSportsBetting
      bet365 opens), as the confirm run did. That map, and the frozen
      fallback weights, come from AusSportsBetting's file: fine for
      Luis's own league, but they need refitting on The Odds API's
      snapshots before anyone else gets calls (Data rules, Nov 20).
    - A retractable roof not yet announced is `retractable` in the
      contract (added Nov 23); its wind stays unknown, so it nudges
      nothing.
  - **Built Nov 24 (Luis: "start working on the matchup page / tab and
    wiring in the live data where it's easiest"):**
    - This Week's Calls | Matchup switch opens the head-to-head as round 7
      drew it (`HeadToHeadBoard`): the chalk scoreboard, then the tale of
      the tape slot by slot, the marker on the slot that swings the week
      (3+ points). Points are the engine's: the live score once a player's
      game starts, ESPN's projection before. Round 7's win chance isn't
      drawn: the engine has no win probability yet. **Proposed:** one
      from the projected margin and the spread of past margins in his
      leagues, if Luis wants the bar back.
    - **Proposed (Nov 24, round 19; Luis: "play around with the look of
      the win chance bar").** Canvas page r19 (Version 69) draws it six
      ways, each in place on the Matchup tab and through week 10 as it
      went: A the rope (round 7's line, a midfield mark and a knot),
      B field position (the ball spotted at the chance), C tally (100
      tries in chalk), D the curve (the final margin's spread, shaded
      past a tie), E the worm (the chance over points played), F the
      board is the bar (a purple wash across the slate). The chance on
      the boards is a stand-in (normal, 28-point spread at kickoff,
      shrinking with the points left). Waiting on his pick.
    - The Matchup page's numbers come from nflverse on live seasons
      (`writer/matchup.py`), split as round 17's notes planned: this
      season through last week for points allowed vs usual, targets and
      the field grid; last season (participation, published after the
      season) for routes, man coverage and the pass rush; this week's
      injury report for who's out.
    - **Proposed (Nov 24): shrinking by games played.** A defense's mean
      is multiplied by its reliability at n games, n·r/(1+(n−1)·r), with r
      the one-game reliability from 2018–2024 split halves
      (`writer/matchup_reliability.json`; WR 0.016, so ×0.14 at ten
      games). The 2024 stand-ins used the full-season reliability. The
      design table's prior from last season and recency decay aren't
      built.
    - Pages for WRs and TEs in a start/sit call only, as drawn ("pass
      defense against WRs"); RBs and QBs get none yet, and their case
      rows show a dash.

## Out of scope for now

An X/Twitter feed, public betting percentages, home/away defensive
splits, the season-long regression radar, ADP, Android.

Before the Fri Dec 4 demo (Luis, Dec 2): widgets and the Live Activity, and any other new
feature. Until the demo, `main` changes only for what his rehearsal finds.

After the course (Luis, Dec 9): keep building. New work goes on its own branch until grades
are posted, and `main` stays as graded at Canvas's Dec 6 edit close (`21ef854`). First up:
cross-position calls (Platform, "same-position pairs only for now").
