# Round 10 data: the widgets for LT (team 1), week 10 of 2026.
# Sources (all local): round 9's roster (r9/r9.json, from the Nov 10 league read),
# the Nov 10 league read itself (week10/raw_league.json) for the opponent and his
# lineup, the 2026 weekly results (r7/results2026.json), and nflverse kickoffs.
# Prints only aggregates and public player names; never league identifiers.
#
# Run from design/gen with the engine's environment:
#   uv run --project ../../engine python -I r10/r10_data.py .
import json
import os
import sys
from datetime import timedelta

import polars as pl

from filmroom import nflverse
from filmroom.cli import nflverse_store

S = sys.argv[1]
ME = 1
SEASON, WEEK = 2026, 10
LOCK = timedelta(minutes=60)
STARTING = {"QB", "RB", "WR", "TE", "FLEX", "D/ST", "K"}
SLOT = {0: "QB", 2: "RB", 4: "WR", 6: "TE", 23: "FLEX", 16: "D/ST", 17: "K", 20: "BE", 21: "IR"}

r9 = json.load(open(os.path.join(S, "r9", "r9.json")))
lg = json.load(open(os.path.join(S, "week10", "raw_league.json")))
res = json.load(open(os.path.join(S, "r7", "results2026.json")))
abbr = {t["id"]: t["abbrev"] for t in lg["teams"]}


def wk_proj(p):
    for s in p.get("stats", []):
        if (s.get("seasonId"), s.get("scoringPeriodId"), s.get("statSourceId"), s.get("statSplitTypeId")) == (SEASON, WEEK, 1, 1):
            return s.get("appliedTotal") or 0.0
    return 0.0


# this week's opponent, from the league schedule
m = next(s for s in lg["schedule"] if s["matchupPeriodId"] == WEEK and ME in (s["home"]["teamId"], s["away"]["teamId"]))
opp_id = m["away"]["teamId"] if m["home"]["teamId"] == ME else m["home"]["teamId"]
OPP = abbr[opp_id]
opp_team = next(t for t in lg["teams"] if t["id"] == opp_id)
opp_proj = sum(wk_proj(e["playerPoolEntry"]["player"]) for e in opp_team["roster"]["entries"] if SLOT.get(e.get("lineupSlotId")) in STARTING)


def record(team, upto):
    w = sum(1 for r in res[team] if r[0] <= upto and r[2] > 0)
    lost = sum(1 for r in res[team] if r[0] <= upto and r[2] < 0)
    return f"{w}–{lost}"


last = next(r for r in res["LT"] if r[0] == WEEK - 1)

# kickoffs (UTC) this week, by team
games = nflverse.games(nflverse_store())
tg = nflverse.team_games(games).filter((pl.col("season") == SEASON) & (pl.col("week") == WEEK))
kick = {t: k for t, k in tg.select("team", "kickoff").iter_rows()}

starters = []
for p in r9["roster"]:
    if p["slot"] not in STARTING:
        continue
    k = kick.get(p["nfl"])
    starters.append(
        {
            "name": p["name"],
            "pid": p["pid"],
            "slot": p["slot"],
            "pos": p["pos"],
            "nfl": p["nfl"],
            "opp": p["opp"],
            "proj10": round(p["proj10"] or 0.0, 1),
            "injury": p["injury"],
            "kick": k.strftime("%Y-%m-%dT%H:%M:%SZ") if k else None,
        }
    )
starters.sort(key=lambda s: (s["kick"] or "9999", s["slot"]))

me_proj = sum(p["proj10"] or 0.0 for p in r9["roster"] if p["slot"] in STARTING)
bench = {p["name"]: p for p in r9["roster"] if p["slot"] not in STARTING}
meyers = bench["Jakobi Meyers"]
out = {
    "readAt": "2026-11-10",
    "opp": OPP,
    "me": {"proj": round(me_proj, 1), "record": record("LT", WEEK - 1)},
    "them": {"proj": round(opp_proj, 1), "record": record(OPP, WEEK - 1)},
    "lastWeek": {"week": last[0], "opp": last[1], "me": round(last[3], 1), "them": round(last[4], 1), "margin": round(last[2], 1)},
    "starters": starters,
    "meyers": {"pid": meyers["pid"], "proj10": round(meyers["proj10"], 1), "kick": kick[meyers["nfl"]].strftime("%Y-%m-%dT%H:%M:%SZ"), "opp": meyers["opp"]},
    "lockClip03": (kick["DET"] - LOCK).strftime("%Y-%m-%dT%H:%M:%SZ"),
    "lockWilson": (kick["NYJ"] - LOCK).strftime("%Y-%m-%dT%H:%M:%SZ"),
}
json.dump(out, open(os.path.join(S, "r10", "r10.json"), "w"), indent=1)

print(f"week {WEEK}: LT {out['me']['proj']} ({out['me']['record']}) vs {OPP} {out['them']['proj']} ({out['them']['record']})")
print(f"last week: wk {last[0]} vs {last[1]} {out['lastWeek']['me']}–{out['lastWeek']['them']} ({last[2]:+.1f})")
for s in starters:
    print(f"  {s['slot']:4} {s['name']:20} {s['nfl']:3} {s['opp']:6} {s['proj10']:5} {s['injury']:12} {s['kick']}")
print("Meyers", out["meyers"], "lock clip 03", out["lockClip03"], "lock Wilson", out["lockWilson"])
