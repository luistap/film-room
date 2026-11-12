# ESPN fixtures

- `boxscore_synthetic.json` follows the shape of a real `view=mBoxscore`
  response (checked against the stored 2025–26 reads, Nov 12): `schedule[]`
  matchups, `rosterForCurrentScoringPeriod.entries[]` only on the requested
  week's matchups, and per-player `stats[]` keyed by `scoringPeriodId`,
  `statSourceId` (0 actual, 1 projected) and `statSplitTypeId` (1 = one week).
  Players, IDs and points are made up; the league `id` is 0. Real responses
  contain the league ID, so they never go in the repo.
