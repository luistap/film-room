# Round 9 data: Player case, Roster and Receipts for LT (team 1), 2026.
# Sources (all local): the Nov 10 week 10 league read (week10/raw_league.json),
# the engine's ESPN tables (league box scores; ESPN's default league for every
# player), and nflverse 2026 stats and snaps. Prints only aggregates and public
# player names; never league identifiers.
#
# Run from design/gen with the engine's environment:
#   uv run --project ../../engine python -I r9/r9_data.py .
import json
import os
import sys
from collections import defaultdict

import polars as pl

from filmroom import nflverse
from filmroom.backtest import grade
from filmroom.cli import defaults_store, espn_store, nflverse_store
from filmroom.espn.defaults import PRO_TEAMS, latest_reads, read_table, teams_at_read
from filmroom.espn.parse import stored_player_weeks

S = sys.argv[1]
ME = 1
SEASON, WEEK = 2026, 10
ROS_WEEKS = list(range(10, 15))  # rest of the fantasy regular season (playoffs are 15-17)
START = {"QB": 1, "RB": 2, "WR": 2, "TE": 1}
POS = {1: "QB", 2: "RB", 3: "WR", 4: "TE", 5: "K", 16: "D/ST"}
SLOT = {0: "QB", 2: "RB", 4: "WR", 6: "TE", 23: "FLEX", 16: "D/ST", 17: "K", 20: "BE", 21: "IR"}

lg = json.load(open(os.path.join(S, "week10", "raw_league.json")))
abbr = {t["id"]: t["abbrev"] for t in lg["teams"]}
trades = {abbr[t["id"]]: t.get("transactionCounter", {}).get("trades", 0) for t in lg["teams"]}


def wk_stat(p, week, source):
    for s in p.get("stats", []):
        if (s.get("seasonId"), s.get("scoringPeriodId"), s.get("statSourceId"), s.get("statSplitTypeId")) == (SEASON, week, source, 1):
            return s.get("appliedTotal")
    return None


rosters = defaultdict(list)  # team abbrev -> players
for t in lg["teams"]:
    for e in t["roster"]["entries"]:
        p = e["playerPoolEntry"]["player"]
        rosters[abbr[t["id"]]].append(
            {
                "pid": p["id"],
                "name": p["fullName"],
                "pos": POS.get(p.get("defaultPositionId"), "?"),
                "nfl": PRO_TEAMS.get(p.get("proTeamId"), "FA"),
                "slot": SLOT.get(e.get("lineupSlotId"), "?"),
                "proj10": wk_stat(p, WEEK, 1),
                "injury": p.get("injuryStatus") or "ACTIVE",
            }
        )

# ESPN's default league, newest 2026 read: actuals for weeks 1-9, projections for 10-14
dstore = defaults_store()
games = nflverse.games(nflverse_store())
batch = latest_reads(dstore)[SEASON]
allw = read_table(dstore, batch, games, only_over=False)
done = read_table(dstore, batch, games)  # finished weeks, actual filled
actual = {(r["espn_id"], r["week"]): r["actual"] for r in done.iter_rows(named=True)}
proj = {(r["espn_id"], r["week"]): r["projected"] for r in allw.iter_rows(named=True)}
read_at = batch[0].fetched_at
team_now = {}
for rec in batch:
    team_now |= teams_at_read(dstore.read_json(rec))

# opponents this week
tg = nflverse.team_games(games).filter((pl.col("season") == SEASON) & (pl.col("week") == WEEK))
opp10 = {t: (o, k) for t, o, k in tg.select("team", "opponent", "kickoff").iter_rows()}
home = set(games.filter((pl.col("season") == SEASON) & (pl.col("week") == WEEK))["home"].to_list())


def last5(pid, upto=9):
    out = []
    for w in range(upto - 4, upto + 1):
        a = actual.get((pid, w))
        p = proj.get((pid, w))
        # bye or out: no projection and no points that week
        out.append(None if (a in (None, 0.0) and not p) else a)
    return out


def avg(v):
    v = [x for x in v if x is not None]
    return round(sum(v) / len(v), 1) if v else None


# ---------- depth vs. the league: best starters' ESPN projections, weeks 10-14 ----------
def depth(team, pos):
    per = []
    for w in ROS_WEEKS:
        vals = sorted((proj.get((p["pid"], w)) or 0.0 for p in rosters[team] if p["pos"] == pos), reverse=True)
        per.append(sum(vals[: START[pos]]))
    return round(sum(per) / len(per), 1)


DEPTH = {}
for pos in START:
    vals = sorted(((depth(t, pos), t) for t in rosters), reverse=True)
    DEPTH[pos] = {"order": [[t, v] for v, t in vals], "rank": [t for _, t in vals].index("LT") + 1}


def ros(pid):
    v = [proj.get((pid, w)) or 0.0 for w in ROS_WEEKS]
    return round(sum(v) / len(v), 1)


# ---------- suitors (need only): bottom three at his position, and he'd start for them ----------
def suitors(p):
    pos = p["pos"]
    if pos not in START:
        return []
    order = DEPTH[pos]["order"]
    weak = [t for t, _ in order[-3:] if t != "LT"]
    mine = ros(p["pid"])
    out = []
    for t in weak:
        starters = sorted((ros(q["pid"]) for q in rosters[t] if q["pos"] == pos), reverse=True)[: START[pos]]
        worst = starters[-1] if starters else 0.0
        if mine > worst + 1.0:
            out.append({"team": t, "gain": round(mine - worst, 1), "trades": trades.get(t, 0)})
    return sorted(out, key=lambda x: -x["gain"])


roster = []
for p in rosters["LT"]:
    l5 = last5(p["pid"])
    a5 = avg(l5)
    nfl = team_now.get(p["pid"], p["nfl"])
    o = opp10.get(nfl)
    roster.append(
        {
            **p,
            "nfl": nfl,
            "opp": (("v " if nfl in home else "@") + o[0]) if o else "BYE",
            "last5": l5,
            "avg5": a5,
            "chg": round(p["proj10"] - a5, 1) if (p["proj10"] is not None and a5 is not None) else None,
            "ros": ros(p["pid"]),
            "suitors": suitors(p),
        }
    )

# ---------- the case: Jameson Williams vs Jakobi Meyers (round 7 clip 03) ----------
st = nflverse.load(nflverse_store(), "stats_week", [SEASON]).filter(pl.col("season_type") == "REG")
snaps = nflverse.load(nflverse_store(), "snap_counts", [SEASON])
players = nflverse.load(nflverse_store(), "players", [None]).select("gsis_id", "pfr_id", espn_id=pl.col("espn_id").cast(pl.Int64, strict=False))

# WR points allowed per game, by defense, weeks 1-9
wr = st.filter(pl.col("position") == "WR").group_by("opponent_team", "week").agg(pts=pl.col("fantasy_points_ppr").sum())
allowed = wr.group_by("opponent_team").agg(ppg=pl.col("pts").mean(), g=pl.len()).sort("ppg", descending=True)
allowed_rank = {t: (i + 1, round(v, 1), g) for i, (t, v, g) in enumerate(allowed.iter_rows())}
league_ppg = round(wr["pts"].mean(), 1)


def case_side(name):
    p = next(q for q in rosters["LT"] if q["name"] == name)
    ids = players.filter(pl.col("espn_id") == p["pid"]).row(0, named=True)
    s = st.filter(pl.col("player_id") == ids["gsis_id"]).sort("week")
    sn = snaps.filter(pl.col("pfr_player_id") == ids["pfr_id"]).sort("week")
    weeks = list(range(5, 10))
    by = {r["week"]: r for r in s.iter_rows(named=True)}
    snp = {r["week"]: r["offense_pct"] for r in sn.iter_rows(named=True)}
    tm = team_now.get(p["pid"], p["nfl"])
    o = opp10.get(tm)
    return {
        "name": name,
        "pid": p["pid"],
        "nfl": tm,
        "opp": o[0] if o else None,
        "home": tm in home,
        "kick": o[1].isoformat() if o else None,
        "proj10": p["proj10"],
        "projNow": proj.get((p["pid"], WEEK)),
        "injury": p["injury"],
        "last5": last5(p["pid"]),
        "avg5": avg(last5(p["pid"])),
        "snapPct": [round(100 * snp[w]) if w in snp else None for w in weeks],
        "targets": [by[w]["targets"] if w in by else None for w in weeks],
        "tgtShare": [round(100 * by[w]["target_share"]) if w in by and by[w]["target_share"] is not None else None for w in weeks],
        "airShare": [round(100 * by[w]["air_yards_share"]) if w in by and by[w]["air_yards_share"] is not None else None for w in weeks],
        "seasonTgt": int(s["targets"].sum()),
        "games": s.height,
        "oppAllowed": allowed_rank.get(o[0]) if o else None,
    }


case = {"a": case_side("Jameson Williams"), "b": case_side("Jakobi Meyers"), "leagueWrPpg": league_ppg}
# The distributions: each player's 2026 weekly points so far (real), for a dot plot
for side in ("a", "b"):
    pid = case[side]["pid"]
    case[side]["weeks"] = [
        None if (actual.get((pid, w)) in (None, 0.0) and not proj.get((pid, w))) else actual.get((pid, w))
        for w in range(1, 10)
    ]

# ---------- receipts: ESPN as the caller on LT's close pairs, 2026 weeks 1-9 ----------
pw = stored_player_weeks(espn_store()).filter((pl.col("season") == SEASON) & (pl.col("team_id") == ME))
pairs = grade.with_pick(grade.close_pairs(pw, max_gap=3.0).filter(pl.col("gap") < 3), "espn", "projected")
rec = []
for r in pairs.sort("week").iter_rows(named=True):
    a_first = r["a_projected"] > r["b_projected"]
    pick, other = ("a", "b") if a_first else ("b", "a")
    side = lambda x: {
        "name": r[f"{x}_name"],
        "pid": r[f"{x}_espn_id"],
        "proj": r[f"{x}_projected"],
        "act": r[f"{x}_actual"],
        "started": r[f"{x}_slot"] not in ("BE", "IR"),
    }
    P, O = side(pick), side(other)
    rec.append(
        {
            "week": r["week"],
            "pos": r["position"],
            "pick": P,
            "over": O,
            "right": bool(r["espn_right"]),
            "margin": round(abs(P["act"] - O["act"]), 1),
            "followed": P["started"] and not O["started"],
            "against": O["started"] and not P["started"],
        }
    )
n_right = sum(x["right"] for x in rec)
summary = {
    "n": len(rec),
    "right": n_right,
    "followed": sum(x["followed"] for x in rec),
    "against": sum(x["against"] for x in rec),
    "againstRight": sum(x["against"] and not x["right"] for x in rec),
    "bothStarted": sum(x["pick"]["started"] and x["over"]["started"] for x in rec),
    "bothBench": sum(not x["pick"]["started"] and not x["over"]["started"] for x in rec),
}

out = {
    "readAt": read_at,
    "roster": roster,
    "depth": DEPTH,
    "trades": trades,
    "case": case,
    "receipts": rec,
    "summary": summary,
}
json.dump(out, open(os.path.join(S, "r9", "r9.json"), "w"), indent=1, default=str)

print("ESPN read", read_at, "| LT roster", len(roster))
for p in sorted(roster, key=lambda x: ("QB RB WR TE K D/ST".split().index(x["pos"]) if x["pos"] in "QB RB WR TE K D/ST".split() else 9, -(x["proj10"] or 0))):
    print(f"  {p['pos']:4} {p['name']:22} {p['slot']:4} {p['nfl']:3} {p['opp']:6} proj {p['proj10']} L5 {p['last5']} avg {p['avg5']} chg {p['chg']} ros {p['ros']} inj {p['injury']} suitors {[(s['team'], s['gain']) for s in p['suitors']]}")
for pos, d in DEPTH.items():
    print(f"depth {pos}: LT rank {d['rank']}/10 | " + ", ".join(f"{t} {v}" for t, v in d["order"]))
print("trades (ESPN counter, Nov 10):", trades)
for side in ("a", "b"):
    c = case[side]
    print(f"case {side}: {c['name']} {c['nfl']} vs {c['opp']} home={c['home']} kick {c['kick']} proj Nov10 {c['proj10']} now {c['projNow']} inj {c['injury']}")
    print(f"   L5 {c['last5']} avg {c['avg5']} snaps% {c['snapPct']} tgts {c['targets']} tgt% {c['tgtShare']} air% {c['airShare']} season tgts {c['seasonTgt']} in {c['games']} g; opp WR allowed {c['oppAllowed']} (league {league_ppg})")
    print(f"   weeks 1-9 {c['weeks']}")
print("receipts:", summary)
for x in rec:
    print(f"  wk{x['week']} {x['pos']} {x['pick']['name']} {x['pick']['proj']}->{x['pick']['act']} {'S' if x['pick']['started'] else 'b'} over {x['over']['name']} {x['over']['proj']}->{x['over']['act']} {'S' if x['over']['started'] else 'b'} {'RIGHT' if x['right'] else 'wrong'} by {x['margin']}")
