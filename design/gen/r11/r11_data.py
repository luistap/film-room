"""Round 11 data: the Live Activity for LT (team 1) vs this week's opponent, week 10 of 2026.

Source: the live log written by r11/live_log.py (r11/live/week10.jsonl). Two modes:

- `made-up` (default, before the games): lineups, projections, kickoffs and every
  finished game's points are real (the latest record before Sunday's first kickoff).
  Points and game clocks for games not yet played are made up from the projections
  with a fixed seed, chosen so the lead changes at least once, and labeled made up.
- `real` (after Monday night): every number comes from the log record nearest each
  moment; the two final moments move to 10 minutes after the last game ends.

Prints only aggregates and public player names; never league identifiers.

Run from design/gen:
  python3 -I r11/r11_data.py . [made-up|real]
"""

import datetime as dt
import json
import math
import os
import random
import sys
from pathlib import Path

S = sys.argv[1]
MODE = sys.argv[2] if len(sys.argv) > 2 else "made-up"
LOG = os.path.join(S, "r11", "live", "week10.jsonl")
R10 = json.loads(Path(S, "r10", "r10.json").read_text())
UTC = dt.UTC
GAME_MIN = 195  # made-up games: kickoff to final whistle, minutes
POS = {1: "QB", 2: "RB", 3: "WR", 4: "TE", 5: "K", 16: "D/ST"}
SLOT = {
    0: "QB",
    2: "RB",
    4: "WR",
    6: "TE",
    23: "FLEX",
    16: "D/ST",
    17: "K",
    20: "BE",
    21: "IR",
}
BENCH = {20, 21}

MOMENTS = [
    ("Pre", "2026-11-15T14:20:00Z", "pre", "Sunday 8:20a · pregame, Munich in 10 min"),
    ("Early", "2026-11-15T20:10:00Z", "live", "Sunday 2:10p · live, noon games"),
    ("Late", "2026-11-15T23:30:00Z", "live", "Sunday 5:30p · live, late games"),
    ("SunEnd", "2026-11-16T04:45:00Z", "final", "Sunday 10:45p · Sunday's games over"),
    ("Final", "2026-11-17T04:45:00Z", "final", "Monday 10:45p · final"),
]


def ts(s):
    return dt.datetime.fromisoformat(s.replace("Z", "+00:00"))


def iso(t):
    return t.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


recs = [json.loads(line) for line in Path(LOG).read_text().splitlines()]
recs = [r for r in recs if r.get("games") and r.get("teams")]
games = {g["id"]: g for g in recs[-1]["games"]}
kick = {g["id"]: ts(g["kick"]) for g in games.values()}
first_sunday = min(k for k in kick.values() if k > ts("2026-11-14T00:00:00Z"))
base = [r for r in recs if ts(r["t"]) < first_sunday][-1]
pro_game = {}
for g in games.values():
    pro_game[g["aid"]] = g["id"]
    pro_game[g["hid"]] = g["id"]
pro_abbr = {g["aid"]: g["away"] for g in games.values()} | {
    g["hid"]: g["home"] for g in games.values()
}
ME = next(a for a, t in base["teams"].items() if t["me"])
OPP = next(a for a, t in base["teams"].items() if not t["me"])
assert R10["opp"] == OPP, (OPP, R10["opp"])


def clock_at(gid, t):
    """Made-up game state at time t: state, quarter and clock from minutes since kickoff."""
    e = (t - kick[gid]).total_seconds() / 60
    if e < 0:
        return {"state": "pre"}
    if e >= GAME_MIN:
        return {"state": "post", "detail": "Final"}
    quarters = [(0, 45, 1), (45, 95, 2), (112, 157, 3), (157, GAME_MIN, 4)]
    for a, b, q in quarters:
        if a <= e < b:
            left = 15 * (1 - (e - a) / (b - a))
            m, sec = int(left), int(round((left - int(left)) * 60)) % 60
            return {
                "state": "in",
                "period": q,
                "clock": f"{m}:{sec:02d}",
                "detail": f"Q{q} {m}:{sec:02d}",
            }
    return {"state": "in", "period": 2, "clock": "0:00", "detail": "Half"}


def players(team):
    out = []
    for p in team["players"]:
        gid = pro_game.get(p["pro"])
        out.append(
            {
                "pid": p["pid"],
                "name": p["name"],
                "pos": POS.get(p.get("pos"), "?"),
                "slot": SLOT.get(p["slot"], str(p["slot"])),
                "starter": p["slot"] not in BENCH,
                "nfl": pro_abbr.get(p["pro"], "FA"),
                "game": gid,
                "kick": iso(kick[gid]) if gid else None,
                "proj": round(p["proj"] or 0.0, 1),
                "inj": p.get("inj"),
            }
        )
    return out


def summarize(team_players, total, proj_total):
    st = [p for p in team_players if p["starter"]]
    count = {k: sum(1 for p in st if p["state"] == k) for k in ("post", "in", "pre", "bye")}
    return {
        "total": round(total, 1),
        "proj": round(proj_total, 1),
        "count": count,
        "players": team_players,
    }


def simulate(seed):
    rng = random.Random(seed)
    finals, shape = {}, {}
    for ab in (ME, OPP):
        for p in base["teams"][ab]["players"]:
            gid = pro_game.get(p["pro"])
            if p["pts"] is not None and gid and games[gid]["state"] == "post":
                finals[p["pid"]] = p["pts"]  # real: played before the base record
                continue
            proj = p["proj"] or 0.0
            sigma = 0.6 if p.get("pos") == 16 else 0.45 if p.get("pos") == 5 else 0.55
            f = proj * min(2.4, math.exp(rng.gauss(-0.12, sigma)))  # no wild made-up finals
            if rng.random() < 0.05:
                f *= 0.15
            finals[p["pid"]] = round(max(-2.0, f), 1)
            shape[p["pid"]] = rng.uniform(0.7, 1.4)
    out = []
    for mid, at, phase, title in MOMENTS:
        t = ts(at)
        teams = {}
        for ab in (ME, OPP):
            ps = players(base["teams"][ab])
            total = proj_total = 0.0
            for p in ps:
                gid = p["game"]
                real_done = gid and games[gid]["state"] == "post" and kick[gid] < first_sunday
                g = (
                    {"state": "post", "detail": "Final"}
                    if real_done
                    else clock_at(gid, t)
                    if gid
                    else {"state": "bye"}
                )
                p["state"], p["detail"] = g["state"], g.get("detail")
                if g["state"] == "post":
                    pts = finals[p["pid"]]
                elif g["state"] == "in":
                    e = (t - kick[gid]).total_seconds() / 60
                    pts = round(finals[p["pid"]] * (e / GAME_MIN) ** shape[p["pid"]], 1)
                else:
                    pts = None
                p["pts"] = pts
                if p["starter"]:
                    total += pts or 0.0
                    if g["state"] == "post":
                        proj_total += pts or 0.0
                    elif g["state"] == "in":
                        e = (t - kick[gid]).total_seconds() / 60
                        proj_total += (pts or 0.0) + p["proj"] * (1 - e / GAME_MIN)
                    elif g["state"] == "pre":
                        proj_total += p["proj"]
            teams[ab] = summarize(ps, total, proj_total)
        gm = []
        for gid, g in games.items():
            real_done = g["state"] == "post" and kick[gid] < first_sunday
            c = {"state": "post", "detail": "Final"} if real_done else clock_at(gid, t)
            gm.append(
                {
                    "id": gid,
                    "away": g["away"],
                    "home": g["home"],
                    "kick": g["kick"],
                    **c,
                }
            )
        out.append(
            {
                "id": mid,
                "now": at,
                "phase": phase,
                "title": title,
                "teams": teams,
                "games": gm,
            }
        )
    return out


def from_record(r, mid, phase, title, t):
    """One moment, every number from log record r."""
    gstate = {g["id"]: g for g in r["games"]}
    teams = {}
    for ab in (ME, OPP):
        tm = team(r, ab)
        ps = players(tm)
        for p, raw in zip(ps, tm["players"], strict=True):
            g = gstate.get(p["game"]) or {"state": "bye"}
            p["state"], p["detail"] = g["state"], g.get("detail")
            p["pts"] = raw["pts"] if g["state"] in ("in", "post") else None
        teams[ab] = summarize(ps, tm["live"] or 0.0, tm["proj"] or 0.0)
    return {
        "id": mid,
        "now": iso(t),
        "record_t": r["t"],
        "phase": phase,
        "title": title,
        "teams": teams,
        "games": list(gstate.values()),
    }


def real_moments():
    """Every number from the log record nearest each moment (finals: 10 min after the last game)."""
    sunday_last = max(
        k for k in kick.values() if k.date() <= dt.date(2026, 11, 16) and k > first_sunday
    )
    out = []
    for mid, at, phase, title in MOMENTS:
        t = ts(at)
        if mid in ("SunEnd", "Final"):
            ids = [i for i, k in kick.items() if (k <= sunday_last if mid == "SunEnd" else True)]
            done = [
                r
                for r in recs
                if all(next(g for g in r["games"] if g["id"] == i)["state"] == "post" for i in ids)
            ]
            if done:
                t = ts(done[0]["t"]) + dt.timedelta(minutes=10)
        r = min(recs, key=lambda r: abs((ts(r["t"]) - t).total_seconds()))
        out.append(from_record(r, mid, phase, title, t))
    return out


def live_margin(r):
    return (team(r, ME)["live"] or 0.0) - (team(r, OPP)["live"] or 0.0)


def movers(a, b):
    """Starters whose points changed between records a and b, biggest change first."""
    out = []
    for ab in (ME, OPP):
        before = {p["pid"]: p["pts"] or 0.0 for p in team(a, ab)["players"]}
        for p in team(b, ab)["players"]:
            d = (p["pts"] or 0.0) - before.get(p["pid"], 0.0)
            if p["slot"] not in BENCH and abs(d) >= 0.05:
                out.append(
                    {
                        "team": ab,
                        "pid": p["pid"],
                        "name": p["name"],
                        "delta": round(d, 1),
                    }
                )
    return sorted(out, key=lambda x: -abs(x["delta"]))


def lead_changes():
    """The alerts DESIGN.md proposes: each record where the live margin changes sign."""
    out, sign, prev = [], 0, None
    for r in recs:
        mg = live_margin(r)
        s = (mg > 0) - (mg < 0)
        if prev and s and sign and s != sign:
            t = ts(r["t"])
            m = from_record(r, f"Flip{len(out) + 1}", "live", f"{t:%a} alert: lead change", t)
            m["event"] = {
                "kind": "lead",
                "before": round(live_margin(prev), 1),
                "after": round(mg, 1),
                "prev_t": prev["t"],
                "movers": movers(prev, r),
            }
            out.append(m)
        if s:
            sign = s
        prev = r
    return out


def team(r, ab):
    """A record's team by side, not abbreviation: the opponent renamed theirs during MNF."""
    return next(t for t in r["teams"].values() if t["me"] == (ab == ME))


def margins(ms):
    return [m["teams"][ME]["total"] - m["teams"][OPP]["total"] for m in ms]


moments, alerts, seed = [], [], None
if MODE == "real":
    moments = real_moments()
    alerts = lead_changes()
else:
    for seed in range(1, 500):
        moments = simulate(seed)
        mg = margins(moments)
        flips = sum(1 for a, b in zip(mg, mg[1:], strict=False) if a * b < 0)
        if flips >= 1 and abs(mg[-1]) <= 20 and abs(mg[3]) < 15:
            break

out = {
    "mode": MODE,
    "seed": seed,
    "base_t": base["t"],
    "me": ME,
    "opp": OPP,
    "records": {ME: R10["me"]["record"], OPP: R10["them"]["record"]},
    "clip03": {
        "a": "Jameson Williams",
        "b": "Jakobi Meyers",
        "lock": R10["lockClip03"],
    },
    "moments": moments,
    "alerts": alerts,
}
Path(S, "r11", "r11.json").write_text(json.dumps(out, indent=1))

print(f"mode {MODE}, seed {seed}, base record {base['t']}")
for m in moments:
    a, b = m["teams"][ME], m["teams"][OPP]
    print(
        f"  {m['id']:6} {m['now']}  {ME} {a['total']:6.1f} (proj {a['proj']:6.1f}) {a['count']}"
        f"  {OPP} {b['total']:6.1f} (proj {b['proj']:6.1f}) {b['count']}"
    )
for a in alerts:
    e = a["event"]
    top = ", ".join(f"{x['name']} ({x['team']}) {x['delta']:+.1f}" for x in e["movers"][:3])
    print(
        f"  alert {a['id']} {a['now']}  margin {e['before']:+.1f} -> {e['after']:+.1f}  movers: {top}"
    )
