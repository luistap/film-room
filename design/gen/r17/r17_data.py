"""Build r17/r17.json for round 17 (Matchup as a full page) on Luis's real week 11 close call.

The call: DeVonta Smith (FLEX, PHI vs PIT) or Jameson Williams (bench, DET vs TB), both Sun Nov 22
12:00 CT. ESPN's projections, kickoffs and injury tags come from week11/week_sample.json (pulled
Nov 21 with scripts/espn_week_sample.py). The week 11 game lines come from the Odds API snapshot the
scheduled job took on Nov 20. The week 11 injury report comes from nflverse.

Every matchup number is a 2024 stand-in (nflverse play-by-play, participation, weekly stats, snap
counts): 2025 and 2026 weeks 1-9 stay held out until the backtest's confirm run, so neither last
season's coverage nor this season's points allowed is read. The app would show 2025 coverage
("last season") and 2026 points allowed. Round 16's helpers do the counting.

    cd design/gen && uv run --project ../../engine python -I r17/r17_data.py .
"""

from __future__ import annotations

import importlib.util
import json
import statistics
import sys
from pathlib import Path

import polars as pl

from filmroom import nflverse as nv
from filmroom.config import data_dir
from filmroom.store import RawStore

HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("r16_data", HERE.parent / "r16" / "r16_data.py")
R16 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(R16)

SEASON = 2024  # the stand-in season
PAIRS = [  # (player, his 2024 team, this week's team, this week's opponent)
    ("DeVonta Smith", "PHI", "PHI", "PIT"),
    ("Jameson Williams", "DET", "DET", "TB"),
]
ODDS_NAMES = {"PHI": "Philadelphia Eagles", "PIT": "Pittsburgh Steelers", "DET": "Detroit Lions", "TB": "Tampa Bay Buccaneers"}
DEF_POS = {"CB", "S", "FS", "SS", "DB", "LB", "ILB", "OLB", "MLB", "DE", "DT", "NT", "DL", "EDGE"}


def shell(df: pl.DataFrame) -> dict:
    n = len(df)
    man = (df["defense_man_zone_type"] == "MAN_COVERAGE").sum() / n
    ct = df["defense_coverage_type"].value_counts()
    sh = {s: round(ct.filter(pl.col("defense_coverage_type") == s)["count"].sum() / n * 100, 1) for s in R16.SHELLS}
    return {"n": n, "man": round(man * 100, 1), "shell": sh}


def rush_table(pb: pl.DataFrame) -> tuple[pl.DataFrame, dict]:
    dbs = pb.filter((pl.col("qb_dropback") == 1) & pl.col("was_pressure").is_not_null()
                    & (pl.col("number_of_pass_rushers") > 0) & (pl.col("number_of_pass_rushers") < 12))
    t = dbs.group_by("defteam").agg(pressure=pl.col("was_pressure").mean() * 100,
                                    blitz=(pl.col("number_of_pass_rushers") >= 5).mean() * 100,
                                    ttt=pl.col("time_to_throw").mean())
    for k, desc in (("pressure", True), ("blitz", True), ("ttt", False)):
        t = t.with_columns(pl.col(k).rank(descending=desc, method="min").alias(f"r_{k}"))
    lg = {"pressure": dbs["was_pressure"].mean() * 100, "blitz": (dbs["number_of_pass_rushers"] >= 5).mean() * 100,
          "ttt": dbs["time_to_throw"].mean()}
    return t, lg


def game_lines(root: Path) -> dict:
    """Median spread and total per game from the newest Odds API game-lines snapshot."""
    st = RawStore(data_dir() / "raw" / "odds_api")
    rec = [r for r in st.records("game_odds", ok_only=True)][-1]
    body = st.read_json(rec)
    events = body["data"] if isinstance(body, dict) and "data" in body else body
    out = {"fetched_at": rec.fetched_at}
    for home, away in (("PHI", "PIT"), ("DET", "TB")):
        ev = next(e for e in events if e["home_team"] == ODDS_NAMES[home] and e["away_team"] == ODDS_NAMES[away])
        spreads, totals = [], []
        for b in ev["bookmakers"]:
            for m in b["markets"]:
                if m["key"] == "spreads":
                    spreads += [o["point"] for o in m["outcomes"] if o["name"] == ev["home_team"]]
                if m["key"] == "totals":
                    totals += [o["point"] for o in m["outcomes"] if o["name"] == "Over"]
        sp, tot = statistics.median(spreads), statistics.median(totals)
        out[f"{away}@{home}"] = {"home": home, "away": away, "spread_home": sp, "total": tot, "books": len(ev["bookmakers"]),
                                 "implied": {home: round(tot / 2 - sp / 2, 1), away: round(tot / 2 + sp / 2, 1)}}
    return out


def main(root: Path) -> None:
    st = RawStore(data_dir() / "raw" / "nflverse")
    ros = nv.load(st, "rosters_weekly", [SEASON], columns=["gsis_id", "full_name", "team", "position"]).unique("gsis_id")
    pos = dict(zip(ros["gsis_id"].to_list(), ros["position"].to_list()))

    pb = R16.targets(st)
    pb = pb.with_columns(fp=R16.ppr(pb), rpos=pl.col("receiver_player_id").replace_strict(pos, default=None))
    tg = pb.filter((pl.col("pass_attempt") == 1) & (pl.col("sack") == 0) & pl.col("receiver_player_id").is_not_null()
                   & (pl.col("two_point_attempt") == 0))
    wr = tg.filter(pl.col("rpos") == "WR")
    adj = R16.adjusted(R16.wr_allowed(st, R16.TUNE))
    rel, nrel = R16.reliability(adj)
    db = pb.filter((pl.col("qb_dropback") == 1) & pl.col("defense_man_zone_type").is_in(["MAN_COVERAGE", "ZONE_COVERAGE"]))
    rush, rush_lg = rush_table(pb)
    snaps = nv.load(st, "snap_counts", [SEASON], columns=["player", "team", "game_type", "offense_pct"]).filter(pl.col("game_type") == "REG")

    week = json.loads((root / "week11" / "week_sample.json").read_text())
    espn = {p["name"]: p for p in week["me"]["lineup"]}

    i26 = nv.load(st, "injuries", [2026], columns=["week", "team", "full_name", "position", "report_status", "practice_status",
                                                     "report_primary_injury", "practice_primary_injury"])
    w11 = i26.filter(pl.col("week") == 11)

    out = {"standIn": SEASON, "relN": nrel, "rel": round(rel, 2), "lg": {"cov": shell(db), "rush": {k: round(v, 2 if k == "ttt" else 1) for k, v in rush_lg.items()}}}
    for k in ("MAN_COVERAGE", "ZONE_COVERAGE"):
        out["lg"]["cov"][k] = R16.per_target(wr.filter(pl.col("defense_man_zone_type") == k))
    out["lg"]["grid"] = {}
    for depth in ("short", "deep"):
        for side in ("left", "middle", "right"):
            f = (pl.col("pass_length") == depth) & (pl.col("pass_location") == side)
            out["lg"]["grid"][f"{depth}_{side}"] = R16.per_target(wr.filter(f))
    out["lg"]["wr"] = round(adj.filter(pl.col("season") == SEASON)["pts"].mean(), 1)
    out["inj11Week"] = 11 if w11.height else None

    out["pairs"] = []
    for name, team24, team, opp in PAIRS:
        gid = ros.filter((pl.col("full_name") == name) & (pl.col("team") == team24))["gsis_id"][0]
        mine = tg.filter(pl.col("receiver_player_id") == gid)
        on = tg.filter((pl.col("posteam") == team24) & pl.col("offense_players").str.contains(gid, literal=True))
        d = wr.filter(pl.col("defteam") == opp)
        p = {"name": name, "team": team, "opp": opp}
        e = espn[name]
        p["espn"] = {"slot": e["slot"], "proj": e["proj"], "injury": e["injury"], "kickoff_ct": e["game"]["kickoff_ct"], "home": e["game"]["home"]}
        p["wr"] = R16.defense_wr(adj, opp, rel)
        p["cov"] = shell(db.filter(pl.col("defteam") == opp))
        for k in ("MAN_COVERAGE", "ZONE_COVERAGE"):
            p["cov"][k] = R16.per_target(d.filter(pl.col("defense_man_zone_type") == k))
        me = {"targets": len(mine), "games": mine["game_id"].n_unique(), "ppt": round(mine["fp"].mean(), 2)}
        for k in ("MAN_COVERAGE", "ZONE_COVERAGE"):
            dd = on.filter(pl.col("defense_man_zone_type") == k)
            m = dd.filter(pl.col("receiver_player_id") == gid)
            me[k] = {"share": round(len(m) / len(dd) * 100, 1), "ppt": round(m["fp"].mean(), 2), "n": len(m)}
        sn = snaps.filter((pl.col("player") == name) & (pl.col("team") == team24))
        me["snapPct"] = round(sn["offense_pct"].mean() * 100, 0) if sn.height else None
        p["me"] = me
        grid = {}
        for depth in ("short", "deep"):
            for side in ("left", "middle", "right"):
                f = (pl.col("pass_length") == depth) & (pl.col("pass_location") == side)
                m = mine.filter(f)
                grid[f"{depth}_{side}"] = {"def": R16.per_target(d.filter(f)), "mine": round(len(m) / len(mine) * 100, 1), "mineN": len(m)}
        p["grid"] = grid
        r = rush.filter(pl.col("defteam") == opp).row(0, named=True)
        p["rush"] = {k: {"def": round(r[k], 2 if k == "ttt" else 1), "rank": int(r[f"r_{k}"])} for k in rush_lg}
        p["out"] = w11.filter((pl.col("team") == opp) & pl.col("position").is_in(list(DEF_POS))).drop("week").to_dicts()
        p["self"] = w11.filter(pl.col("full_name") == name).drop("week").to_dicts()
        out["pairs"].append(p)

    out["lines"] = game_lines(root)
    (root / "r17").mkdir(exist_ok=True)
    (root / "r17" / "r17.json").write_text(json.dumps(out, indent=1))
    for p in out["pairs"]:
        print(p["name"], "vs", p["opp"], "| ESPN", p["espn"]["proj"], "| WR adj", p["wr"]["adj"], "rank", p["wr"]["rankAdj"],
              "| man", p["cov"]["man"], "| pressure", p["rush"]["pressure"], "| out", len(p["out"]), "| me", p["me"])
    print("lines", {k: v for k, v in out["lines"].items()})
    print("league", out["lg"]["cov"]["man"], out["lg"]["rush"], "rel", out["rel"])


if __name__ == "__main__":
    main(Path(sys.argv[1] if len(sys.argv) > 1 else "."))
