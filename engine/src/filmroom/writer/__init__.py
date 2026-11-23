"""The server writer: a user's WeekPayload from live data (contract/week_payload.schema.json).

- ``league``: ESPN's league read, parsed into teams, rosters and players.
- ``lines``: the Odds API game-line snapshots, as each game's line over the week.
- ``forecast``: Open-Meteo's forecasts (the rule's wind input and the game page's hours).
- ``rule``: the frozen rule (candidate-fp-open), read as the backtest read it at a lock.
- ``calls``: close start/sit pairs and questionable players, scored with the rule.
- ``build``: everything above into one payload. Pure, so a stored week replays exactly.
- ``supabase``: the service-role REST calls (leagues, members, the week_payloads upsert).
- ``run``: fetch, build, check with ``payload.problems()``, keep a copy, upsert.
"""
