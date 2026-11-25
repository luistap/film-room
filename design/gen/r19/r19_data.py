"""Round 19 data: week 10's win chance, Thursday to Monday night, for the win-chance boards.

Sources: Thursday's projections are round 7's (ESPN, pulled Nov 10-11, in sysgen/core.js);
everything after is the live log written by r11/live_log.py (r11/live/week10.jsonl), which
starts Saturday evening, after Thursday's game.

The chance is a stand-in, not the engine's: a normal on ESPN's projected margin (the live
projection once games start), with a spread of SIGMA points before kickoff that shrinks with
the square root of the projected points still to be played (both lineups). SIGMA is picked so
round 7's Thursday number (59%) stands; the engine would fit it on past weeks.

The x axis of the worm is "points played": the share of both lineups' projected points whose
games are over, so the flat Friday and Saturday take no room.

Prints only aggregates and public player names; never league identifiers.

Run from design/gen:
  python3 -I r19/r19_data.py .
"""

import datetime as dt
import json
import math
import sys
from pathlib import Path

S = Path(sys.argv[1])
LOG = S / "r11" / "live" / "week10.jsonl"
SIGMA = 28.0
BENCH = {20, 21}
ME, OPP = "LT", "BkB"
THU = {"t": "2026-11-13T01:00:00Z", "me": 138.3, "opp": 131.8}  # round 7, before Thursday's kickoff
MOMENTS = [
    ("thu", "2026-11-13T01:00:00Z", "Thu 7:00p · before kickoff"),
    ("low", "2026-11-15T16:36:32Z", "Sun 10:36a · St. Brown in Munich"),
    ("flip", "2026-11-15T18:54:27Z", "Sun 12:54p · lead changes"),
    ("late", "2026-11-15T23:30:00Z", "Sun 5:30p · late games on"),
    ("final", "2026-11-17T04:45:00Z", "Mon 10:45p · final"),
]
# game windows on the worm's axis: label, first kickoff of the window (UTC)
WINDOWS = [
    ("Thu", "THU", "2026-11-13T01:15:00Z"),
    ("Munich", "MUN", "2026-11-15T14:30:00Z"),
    ("1p", "1P", "2026-11-15T18:00:00Z"),
    ("4p", "4P", "2026-11-15T21:05:00Z"),
    ("SNF", "SNF", "2026-11-16T01:20:00Z"),
    ("MNF", "MNF", "2026-11-17T01:15:00Z"),
]


def ts(s):
    return dt.datetime.fromisoformat(s.replace("Z", "+00:00"))


def phi(z):
    return 0.5 * (1 + math.erf(z / math.sqrt(2)))


def left(g):
    """Share of a game still to play, from its quarter and clock."""
    if g is None or g["state"] == "post":
        return 0.0
    if g["state"] == "pre":
        return 1.0
    q = int(g.get("period") or 1)
    if q > 4:
        return 0.02
    m, s = (g.get("clock") or "15:00").split(":")
    played = (q - 1) * 15 + (15 - int(m) - int(s) / 60)
    return max(0.0, min(1.0, 1 - played / 60))


def record(r):
    games = {}
    for g in r["games"]:
        games[g["aid"]] = g
        games[g["hid"]] = g
    out = {}
    total = rem = 0.0
    # the opponent renamed their team (BkB to "KoM ") on Monday; take whichever team isn't LT
    them = next(k for k, v in r["teams"].items() if not v.get("me"))
    for k, src in ((ME, ME), (OPP, them)):
        t = r["teams"][src]
        starters = [p for p in t["players"] if p["slot"] not in BENCH]
        played = sum(1 for p in starters if games.get(p["pro"], {}).get("state") in ("in", "post"))
        out[k] = {"live": round(t["live"], 1), "proj": round(t["proj"], 1), "played": played, "of": len(starters)}
        for p in starters:
            total += p["proj"]
            rem += p["proj"] * left(games.get(p["pro"]))
    share = rem / total if total else 0.0
    margin = out[ME]["proj"] - out[OPP]["proj"]
    if share < 1e-4:
        chance = 1.0 if margin > 0 else 0.0
    else:
        chance = phi(margin / (SIGMA * math.sqrt(share)))
    return {
        "t": r["t"],
        "me": out[ME],
        "opp": out[OPP],
        "share_left": round(share, 4),
        "margin": round(margin, 1),
        "chance": round(chance, 4),
    }


def main():
    recs = [json.loads(x) for x in LOG.read_text().splitlines() if x.strip()]
    rows = [record(r) for r in recs if "games" in r]  # one record logged a games error
    thu_chance = phi((THU["me"] - THU["opp"]) / SIGMA)
    thu = {
        "t": THU["t"],
        "me": {"live": 0.0, "proj": THU["me"], "played": 0, "of": 10},
        "opp": {"live": 0.0, "proj": THU["opp"], "played": 0, "of": 10},
        "share_left": 1.0,
        "margin": round(THU["me"] - THU["opp"], 1),
        "chance": round(thu_chance, 4),
    }

    def at(t):
        if t == THU["t"]:
            return thu
        want = ts(t)
        return min(rows, key=lambda r: abs((ts(r["t"]) - want).total_seconds()))

    # the worm: Thursday, then a point every 10 minutes while anything changes
    worm, last = [thu], None
    for r in rows:
        key = (r["chance"], r["share_left"])
        if last and key == last[0] and (ts(r["t"]) - ts(last[1])).total_seconds() < 6 * 3600:
            continue
        if worm[-1] is not thu and (ts(r["t"]) - ts(worm[-1]["t"])).total_seconds() < 600 and r is not rows[-1]:
            continue
        worm.append(r)
        last = (key, r["t"])
    if worm[-1] is not rows[-1]:
        worm.append(rows[-1])
    lo = min(rows, key=lambda r: r["chance"])
    hi = max(rows, key=lambda r: r["chance"] if r["share_left"] > 0 else 0)
    # keep the low and every moment on the worm, so its dots match the scoreboards
    keep = {r["t"] for r in worm} | {lo["t"]} | {at(t)["t"] for _, t, _ in MOMENTS}
    worm = [thu] + [r for r in rows if r["t"] in keep]
    windows = []
    for label, short, kick in WINDOWS:
        if label == "Thu":
            windows.append({"label": label, "short": short, "x": 0.0})
            continue
        r = next(r for r in rows if ts(r["t"]) >= ts(kick))
        windows.append({"label": label, "short": short, "x": round(1 - r["share_left"], 4)})
    moments = [{"id": i, "title": title, **at(t)} for i, t, title in MOMENTS]
    lead_changes = sum(
        1
        for a, b in zip(rows, rows[1:])
        if (a["me"]["live"] - a["opp"]["live"]) * (b["me"]["live"] - b["opp"]["live"]) < 0
    )
    out = {
        "sigma": SIGMA,
        "moments": moments,
        "worm": [{"x": round(1 - r["share_left"], 4), "c": r["chance"], "t": r["t"]} for r in worm],
        "windows": windows,
        "low": {"c": lo["chance"], "t": lo["t"]},
        "high": {"c": hi["chance"], "t": hi["t"]},
        "lead_changes": lead_changes,
        "final": {"me": rows[-1]["me"]["live"], "opp": rows[-1]["opp"]["live"]},
    }
    (S / "r19" / "r19.json").write_text(json.dumps(out, indent=1))
    for m in moments:
        print(
            f"{m['title']:<34} {m['me']['live']:6.1f}-{m['opp']['live']:6.1f}  proj {m['me']['proj']:6.1f}-{m['opp']['proj']:6.1f}"
            f"  left {m['share_left']:.2f}  chance {m['chance'] * 100:5.1f}%"
        )
    print("worm points", len(worm), "windows", windows, "low", lo["chance"], lo["t"], "lead changes", lead_changes)


main()
