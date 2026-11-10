# Odds API fixtures

- `historical_events_2023w1.json` and `historical_event_odds.json` follow the
  response shapes in The Odds API v4 docs (checked 2026-11-09). Event ids,
  timestamps and prices are made up. Replace them with trimmed real responses
  after the first paid pull.
- `event_odds_live_2026w10.json` is a real `event_odds` response (WAS @ NYG,
  fetched 2026-11-10 01:2x UTC, 7 credits), trimmed to DraftKings and FanDuel,
  three markets and at most four outcomes per market.
