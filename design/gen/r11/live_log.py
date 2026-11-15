#!/usr/bin/env python3
"""Log week 10 of 2026 live, for round 11 (the Live Activity): LT's matchup and every NFL game.

Each poll appends one JSON line with
- `games`: every week 10 NFL game from ESPN's public scoreboard (state, quarter, clock,
  score, possession, red zone);
- `teams`: LT (team 1) and this week's opponent, with ESPN's live and projected totals and
  every rostered player's slot, live points and projection.

Polls every 30 s while any game is on; otherwise it wakes 15 minutes before the next kickoff
(re-checking at least every 10 minutes). It stops 20 minutes after the week's last game ends,
or at --until.

Read-only, public endpoints, no cookies (public league). The league ID comes from the
environment and is never written to the log or printed: errors record only the exception
type and HTTP status.

Usage (from design/gen):
  with-secrets ../../secrets/espn.env -- python3 -I r11/live_log.py r11/live/week10.jsonl [--once]
"""

import datetime as dt
import json
import os
import sys
import time
import urllib.error
import urllib.request

SEASON, WEEK, ME = 2026, 10, 1
UNTIL = dt.datetime(2026, 11, 17, 6, 0, tzinfo=dt.UTC)  # after Monday night's game
UA = {"User-Agent": "Mozilla/5.0"}
FANT = (
    "https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/{s}/segments/0/leagues/{lid}"
)
SITE = "https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard"


def get(url, extra=None):
    headers = dict(UA)
    headers.update(extra or {})
    with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=20) as r:
        return json.load(r)


def scrub(ex):
    """An error description that cannot carry the URL (and so the league ID)."""
    if isinstance(ex, urllib.error.HTTPError):
        return f"HTTPError {ex.code}"
    return type(ex).__name__


def games():
    d = get(f"{SITE}?seasontype=2&week={WEEK}&dates={SEASON}")
    out = []
    for ev in d.get("events", []):
        comp = ev["competitions"][0]
        st = comp["status"]
        side = {c["homeAway"]: c for c in comp["competitors"]}
        sit = comp.get("situation") or {}
        out.append(
            {
                "id": ev["id"],
                "kick": ev["date"],
                "away": side["away"]["team"]["abbreviation"],
                "home": side["home"]["team"]["abbreviation"],
                "aid": int(side["away"]["team"]["id"]),  # ESPN team id = fantasy proTeamId
                "hid": int(side["home"]["team"]["id"]),
                "as": side["away"].get("score"),
                "hs": side["home"].get("score"),
                "state": st["type"]["state"],
                "period": st.get("period"),
                "clock": st.get("displayClock"),
                "detail": st["type"].get("shortDetail"),
                "poss": sit.get("possession"),
                "down": sit.get("shortDownDistanceText"),
                "redzone": sit.get("isRedZone"),
            }
        )
    return out


def stat(p, source):
    return next(
        (
            s.get("appliedTotal")
            for s in p.get("stats", [])
            if s.get("seasonId") == SEASON
            and s.get("scoringPeriodId") == WEEK
            and s.get("statSourceId") == source
        ),
        None,
    )


def fantasy(lid):
    flt = json.dumps({"schedule": {"filterMatchupPeriodIds": {"value": [WEEK]}}})
    url = (
        FANT.format(s=SEASON, lid=lid)
        + f"?view=mMatchupScore&view=mScoreboard&view=mRoster&scoringPeriodId={WEEK}"
    )
    d = get(url, {"X-Fantasy-Filter": flt})
    m = next(
        s
        for s in d.get("schedule", [])
        if s.get("matchupPeriodId") == WEEK
        and ME in (s.get("home", {}).get("teamId"), s.get("away", {}).get("teamId"))
    )
    totals = {}
    for side in ("home", "away"):
        t = m[side]
        totals[t["teamId"]] = {
            "live": t.get("totalPointsLive", t.get("totalPoints")),
            "proj": t.get("totalProjectedPointsLive"),
        }
    abbr = {t["id"]: t.get("abbrev") for t in d.get("teams", [])}
    teams = {}
    for t in d.get("teams", []):
        if t["id"] not in totals:
            continue
        players = []
        for e in t.get("roster", {}).get("entries", []):
            pe = e["playerPoolEntry"]
            p = pe["player"]
            players.append(
                {
                    "pid": p["id"],
                    "name": p.get("fullName"),
                    "pro": p.get("proTeamId"),
                    "pos": p.get("defaultPositionId"),
                    "slot": e.get("lineupSlotId"),
                    "pts": stat(p, 0),
                    "applied": pe.get("appliedStatTotal"),
                    "proj": stat(p, 1),
                    "inj": p.get("injuryStatus"),
                }
            )
        teams[abbr[t["id"]]] = {"me": t["id"] == ME, **totals[t["id"]], "players": players}
    return teams


def parse_until(argv):
    if "--until" in argv:
        return dt.datetime.fromisoformat(argv[argv.index("--until") + 1].replace("Z", "+00:00"))
    return UNTIL


def main():
    out = sys.argv[1]
    once = "--once" in sys.argv
    until = parse_until(sys.argv)
    lid = os.environ["ESPN_LEAGUE_ID_PUBLIC"]
    os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
    last_post = settle_until = None
    while True:
        now = dt.datetime.now(dt.UTC)
        rec: dict = {"t": now.isoformat(timespec="seconds")}
        try:
            rec["games"] = games()
        except Exception as ex:  # keep logging through transient errors
            rec["error_games"] = scrub(ex)
        try:
            rec["teams"] = fantasy(lid)
        except Exception as ex:
            rec["error_fantasy"] = scrub(ex)
        with open(out, "a") as f:
            f.write(json.dumps(rec) + "\n")
        g: list[dict] = rec.get("games") or []
        live = sum(1 for x in g if x["state"] == "in")
        print(
            f"{rec['t']} games in progress {live}, "
            f"done {sum(1 for x in g if x['state'] == 'post')}/{len(g)}"
            + "".join(f" {k}" for k in rec if k.startswith("error")),
            flush=True,
        )
        if once or now >= until:
            return
        if g and all(x["state"] == "post" for x in g):
            last_post = last_post or now
            if now - last_post > dt.timedelta(minutes=20):
                return
        if live:
            settle_until = now + dt.timedelta(
                minutes=20
            )  # fantasy points settle after the final whistle
            time.sleep(30)
            continue
        if settle_until and now < settle_until:
            time.sleep(60)
            continue
        upcoming = [
            dt.datetime.fromisoformat(x["kick"].replace("Z", "+00:00"))
            for x in g
            if x["state"] == "pre"
        ]
        wait = (
            min(upcoming) - now - dt.timedelta(minutes=15) if upcoming else dt.timedelta(minutes=10)
        )
        time.sleep(min(600, max(30, wait.total_seconds())))


if __name__ == "__main__":
    main()
