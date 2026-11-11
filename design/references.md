# Design references

Screenshots Luis shared, kept locally in `design/refs/` (not in git; they are
other people's work). Each entry: what Luis said, then what we take from it.

## 01 — Social analytics dashboard, gray (`refs/01-insights-gray.png`)

Luis (Nov 10): likes that it looks gray and not too dark.

- Charcoal background, not black; cards one step lighter, large corner
  radius, no borders.
- Small gray label with an icon, then one big white number, then a short
  plain sentence with one bold phrase ("Most of the followers are from
  **USA**").
- Two-column tiles, and a horizontal row of metric cards that runs off the
  edge.
- Small green ▲ deltas under the big numbers: the same grammar as our
  signals.
- One accent (violet), used for selection and the charts only.
- Account switcher in the header (maps to our league switcher); floating pill
  tab bar.

## 02 — Fitness dashboard, dark with glow (`refs/02-fitness-glow.png`)

Luis (Nov 10): likes how the insights look modern with the dark-ish look.

- Near-black base with soft colored light behind the content; translucent
  cards with a faint edge.
- A huge hero number with a small label above it ("Steps / 6,253").
- Date strip with the current day in a pill (maps to a week strip).
- Rings and small charts inside cards.
- Caution for us: it uses pink/red and mint green as plain data colors. In
  Film Room, green and red mean favorable and unfavorable, so charts and
  accents use other hues.

## 03 — ESPN Matchup tab (`refs/03-espn-matchup.png`)

Luis (Nov 11): every fantasy app has this and Film Room needs one. ESPN shows
it all week once matchups refresh Wednesday morning, not just on game days.
The screenshot is from his private league.

- Header: both teams' pictures large, the live score huge with the
  projection under it, team name, manager and record, then win-probability
  bars.
- A row of the league's other matchups above it ("League Scores").
- One row per lineup slot: one team left, the other right, the slot label in
  a center column, projections facing the middle; each player has an NFL team
  mark, opponent and kickoff, and Q or BYE tags.
- An NFL scores drawer pinned at the bottom.
- Differences for us: ESPN draws Q and BYE in red; we keep them orange
  (heads-up) so red only means unfavorable. ESPN doesn't keep you on a fixed
  side; we always should. Add headshots and our signal glyphs on your rows.
