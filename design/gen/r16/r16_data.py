"""Build r16/r16.json for round 16's matchup sheets: real 2024 numbers, shown as an example.

New England's 2024 pass defense against wide receivers, Tennessee's (Meyers's side of the call),
and Jameson Williams's 2024 targets, from nflverse play-by-play, participation (coverage, the
targeted receiver's route, pressure) and weekly stats. Plus the questionable-tag history at WR
(2018-2024) and the two week 10 2026 injury rows the boards show.

Only 2018-2024 is read for numbers, and week 10 of 2026 for injury rows: 2025 and 2026
weeks 1-9 are held out.

    cd design/gen && uv run --project ../../engine python -I r16/r16_data.py .
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import polars as pl

from filmroom import nflverse as nv
from filmroom.config import data_dir
from filmroom.store import RawStore

SEASON = 2024
DEF, OTHER = "NE", "TEN"
PLAYER = "Jameson Williams"
TUNE = list(range(2018, 2025))
ROUTES = ["QUICK OUT", "HITCH/CURL", "SLANT", "IN/DIG", "SHALLOW CROSS/DRAG", "DEEP OUT", "GO", "POST", "CORNER", "SCREEN", "SWING", "WHEEL"]
SHELLS = ["COVER_0", "COVER_1", "2_MAN", "COVER_2", "COVER_3", "COVER_4", "COVER_6"]


def ppr(df: pl.DataFrame) -> pl.Expr:
    """Receiving PPR on a target: catch 1, 0.1 a yard, 6 for a touchdown."""
    return (
        pl.col("complete_pass").fill_null(0)
        + 0.1 * pl.col("receiving_yards").fill_null(0)
        + 6 * ((pl.col("pass_touchdown") == 1) & (pl.col("td_player_id") == pl.col("receiver_player_id"))).cast(pl.Int8)
    )


def targets(st: RawStore) -> pl.DataFrame:
    cols = ["game_id", "play_id", "season_type", "week", "posteam", "defteam", "pass_attempt", "sack", "qb_dropback",
            "receiver_player_id", "complete_pass", "receiving_yards", "pass_touchdown", "td_player_id",
            "pass_location", "pass_length", "air_yards", "two_point_attempt"]
    pb = nv.load(st, "pbp", [SEASON], columns=cols).filter(pl.col("season_type") == "REG")
    pa = nv.load(st, "participation", [SEASON], columns=[
        "nflverse_game_id", "play_id", "route", "defense_man_zone_type", "defense_coverage_type", "offense_players",
        "was_pressure", "time_to_throw", "number_of_pass_rushers"]).rename({"nflverse_game_id": "game_id"})
    pb = pb.join(pa, on=["game_id", "play_id"], how="left")
    return pb


def wr_allowed(st: RawStore, seasons: list[int]) -> pl.DataFrame:
    """WR PPR per team-game: what each offense's WRs scored, and against whom."""
    s = nv.load(st, "stats_week", seasons, columns=["season", "week", "season_type", "position", "team", "opponent_team", "fantasy_points_ppr"])
    s = s.filter((pl.col("season_type") == "REG") & (pl.col("position") == "WR"))
    return s.group_by(["season", "week", "team", "opponent_team"]).agg(pts=pl.col("fantasy_points_ppr").sum())


def adjusted(g: pl.DataFrame) -> pl.DataFrame:
    """Each game: WR points allowed vs what that offense's WRs score in their other games."""
    tot = g.group_by(["season", "team"]).agg(s=pl.col("pts").sum(), n=pl.len())
    g = g.join(tot, on=["season", "team"])
    return g.with_columns(exp=(pl.col("s") - pl.col("pts")) / (pl.col("n") - 1)).with_columns(diff=pl.col("pts") - pl.col("exp"))


def reliability(adj: pl.DataFrame) -> tuple[float, int]:
    """Split-half (odd vs even weeks) correlation of a defense's adjusted WR allowance, 2018-2024,
    stepped up to a full season with Spearman-Brown."""
    h = adj.with_columns(half=(pl.col("week") % 2)).group_by(["season", "opponent_team", "half"]).agg(d=pl.col("diff").mean())
    w = h.pivot(on="half", index=["season", "opponent_team"], values="d").drop_nulls()
    a, b = w["0"].to_list(), w["1"].to_list()
    n = len(a)
    ma, mb = sum(a) / n, sum(b) / n
    cov = sum((x - ma) * (y - mb) for x, y in zip(a, b)) / n
    r = cov / math.sqrt(sum((x - ma) ** 2 for x in a) / n * sum((y - mb) ** 2 for y in b) / n)
    return (2 * r / (1 + r)), n


def defense_wr(adj: pl.DataFrame, team: str, rel: float) -> dict:
    a = adj.filter(pl.col("season") == SEASON)
    lg = a["pts"].mean()
    by = a.group_by("opponent_team").agg(raw=pl.col("pts").mean(), adj=pl.col("diff").mean())
    by = by.with_columns(rr=pl.col("raw").rank(descending=True, method="min"), ra=pl.col("adj").rank(descending=True, method="min"))
    me = by.filter(pl.col("opponent_team") == team).row(0, named=True)
    games = a.filter(pl.col("opponent_team") == team).sort("week")
    d = games["diff"].to_list()
    n = len(d)
    m = sum(d) / n
    sd = math.sqrt(sum((x - m) ** 2 for x in d) / (n - 1))
    se = sd / math.sqrt(n)
    t = 2.12  # t, 16 df, 95%
    return {
        "lg": round(lg, 1), "raw": round(me["raw"], 1), "exp": round(games["exp"].mean(), 1), "adj": round(m, 1),
        "ci": [round(m - t * se, 1), round(m + t * se, 1)], "n": n, "rankRaw": int(me["rr"]), "rankAdj": int(me["ra"]),
        "rel": round(rel, 2), "shrunk": round(rel * m, 1),
        "games": [{"wk": r["week"], "opp": r["team"], "pts": round(r["pts"], 1), "exp": round(r["exp"], 1)} for r in games.iter_rows(named=True)],
    }


def per_target(df: pl.DataFrame) -> dict:
    return {"ppt": round(df["fp"].mean(), 2) if len(df) else None, "n": len(df)}


def main(root: Path) -> None:
    st = RawStore(data_dir() / "raw" / "nflverse")
    ros = nv.load(st, "rosters_weekly", [SEASON], columns=["gsis_id", "full_name", "team", "position"]).unique("gsis_id")
    pos = dict(zip(ros["gsis_id"].to_list(), ros["position"].to_list()))
    jw = ros.filter((pl.col("full_name") == PLAYER) & (pl.col("team") == "DET"))["gsis_id"][0]

    pb = targets(st)
    pb = pb.with_columns(fp=ppr(pb), rpos=pl.col("receiver_player_id").replace_strict(pos, default=None))
    tg = pb.filter((pl.col("pass_attempt") == 1) & (pl.col("sack") == 0) & pl.col("receiver_player_id").is_not_null() & (pl.col("two_point_attempt") == 0))
    wr = tg.filter(pl.col("rpos") == "WR")
    ne = wr.filter(pl.col("defteam") == DEF)

    # 1 · points allowed to WRs, opponent-adjusted, shrunk by split-half reliability
    adj = adjusted(wr_allowed(st, TUNE))
    rel, nrel = reliability(adj)
    out = {"season": SEASON, "def": DEF, "player": PLAYER, "relN": nrel}
    out["wr"] = defense_wr(adj, DEF, rel)
    out["other"] = defense_wr(adj, OTHER, rel)
    out["other"].pop("games")
    a24 = adj.filter(pl.col("season") == SEASON).group_by("opponent_team").agg(
        m=pl.col("diff").mean(), sd=pl.col("diff").std(), n=pl.len())
    out["league"] = sorted(
        [{"team": r["opponent_team"], "adj": round(r["m"], 1), "lo": round(r["m"] - 2.12 * r["sd"] / math.sqrt(r["n"]), 1),
          "hi": round(r["m"] + 2.12 * r["sd"] / math.sqrt(r["n"]), 1)} for r in a24.iter_rows(named=True)],
        key=lambda r: -r["adj"])

    # 2 · coverage: man/zone and the shell, on WR targets' plays and on every dropback
    db = pb.filter((pl.col("qb_dropback") == 1) & pl.col("defense_man_zone_type").is_in(["MAN_COVERAGE", "ZONE_COVERAGE"]))
    def shell(df):
        n = len(df)
        mz = df["defense_man_zone_type"].value_counts()
        man = mz.filter(pl.col("defense_man_zone_type") == "MAN_COVERAGE")["count"].sum() / n
        ct = df["defense_coverage_type"].value_counts()
        sh = {s: round(ct.filter(pl.col("defense_coverage_type") == s)["count"].sum() / n * 100, 1) for s in SHELLS}
        return {"n": n, "man": round(man * 100, 1), "shell": sh}
    out["cov"] = {"ne": shell(db.filter(pl.col("defteam") == DEF)), "lg": shell(db)}
    for k in ("MAN_COVERAGE", "ZONE_COVERAGE"):
        out["cov"]["ne"][k] = per_target(ne.filter(pl.col("defense_man_zone_type") == k))
        out["cov"]["lg"][k] = per_target(wr.filter(pl.col("defense_man_zone_type") == k))

    # the player against man and zone: target share on plays he was on the field, PPR per target
    det = tg.filter((pl.col("posteam") == "DET") & pl.col("offense_players").str.contains(jw, literal=True))
    pl_ = {}
    for k in ("MAN_COVERAGE", "ZONE_COVERAGE"):
        d = det.filter(pl.col("defense_man_zone_type") == k)
        mine = d.filter(pl.col("receiver_player_id") == jw)
        pl_[k] = {"share": round(len(mine) / len(d) * 100, 1), "ppt": round(mine["fp"].mean(), 2), "n": len(mine)}
    mine = tg.filter(pl.col("receiver_player_id") == jw)
    pl_["targets"] = len(mine)
    pl_["games"] = mine["game_id"].n_unique()
    pl_["ppt"] = round(mine["fp"].mean(), 2)
    out["me"] = pl_

    # 3 · routes: NE's PPR per WR target by the targeted route vs the league; his target mix
    rts = []
    for r in ROUTES:
        a, b = ne.filter(pl.col("route") == r), wr.filter(pl.col("route") == r)
        m = mine.filter(pl.col("route") == r)
        rts.append({"route": r, "ne": per_target(a), "lg": per_target(b), "mine": round(len(m) / len(mine) * 100, 1), "mineN": len(m), "minePpt": round(m["fp"].mean(), 2) if len(m) else None})
    out["routes"] = rts

    # 4 · location: left/middle/right x short/deep (deep = 15+ air yards, nflverse's split)
    grid = {}
    for depth in ("short", "deep"):
        for side in ("left", "middle", "right"):
            f = (pl.col("pass_length") == depth) & (pl.col("pass_location") == side)
            m = mine.filter(f)
            grid[f"{depth}_{side}"] = {"ne": per_target(ne.filter(f)), "lg": per_target(wr.filter(f)), "mine": round(len(m) / len(mine) * 100, 1), "mineN": len(m)}
    out["grid"] = grid

    # 5 · pass rush on dropbacks: pressure rate, 5+ rushers, time to throw; rank among 32
    dbs = pb.filter((pl.col("qb_dropback") == 1) & pl.col("was_pressure").is_not_null() & (pl.col("number_of_pass_rushers") > 0) & (pl.col("number_of_pass_rushers") < 12))
    t = dbs.group_by("defteam").agg(pressure=pl.col("was_pressure").mean() * 100, blitz=(pl.col("number_of_pass_rushers") >= 5).mean() * 100, ttt=pl.col("time_to_throw").mean())
    # rank 1 = most pressure, most blitzing, quickest throws forced
    for k, desc in (("pressure", True), ("blitz", True), ("ttt", False)):
        t = t.with_columns(pl.col(k).rank(descending=desc, method="min").alias(f"r_{k}"))
    row = t.filter(pl.col("defteam") == DEF).row(0, named=True)
    lg = {"pressure": dbs["was_pressure"].mean() * 100, "blitz": (dbs["number_of_pass_rushers"] >= 5).mean() * 100, "ttt": dbs["time_to_throw"].mean()}
    rush = {k: {"ne": round(row[k], 2 if k == "ttt" else 1), "lg": round(lg[k], 2 if k == "ttt" else 1), "rank": int(row[f"r_{k}"])} for k in lg}
    rush["n"] = dbs.filter(pl.col("defteam") == DEF).height
    out["rush"] = rush

    # questionable WRs who were active that week, 2018-2024 (weekly rosters: ACT vs INA)
    inj = nv.load(st, "injuries", TUNE, columns=["season", "week", "game_type", "gsis_id", "position", "report_status"])
    q = inj.filter((pl.col("game_type") == "REG") & (pl.col("position") == "WR") & (pl.col("report_status") == "Questionable"))
    rw = nv.load(st, "rosters_weekly", TUNE, columns=["season", "week", "gsis_id", "status"])
    key = [pl.col("season").cast(pl.Int32), pl.col("week").cast(pl.Int32)]
    q, rw = q.with_columns(key), rw.with_columns(key)
    j = q.join(rw, on=["season", "week", "gsis_id"], how="inner").filter(pl.col("status").is_in(["ACT", "INA"]))
    out["qWr"] = {"n": j.height, "active": round((j["status"] == "ACT").mean() * 100, 1)}

    # week 10 of 2026 only: New England's defensive backs on the report, and Garrett Wilson
    i26 = nv.load(st, "injuries", [2026], columns=["week", "team", "full_name", "position", "report_status", "practice_status", "report_primary_injury", "practice_primary_injury"])
    w10 = i26.filter(pl.col("week") == 10)
    out["neDb"] = w10.filter((pl.col("team") == DEF) & pl.col("position").is_in(["CB", "S", "LB"])).drop("week").to_dicts()
    out["wilson"] = w10.filter(pl.col("full_name") == "Garrett Wilson").drop("week").to_dicts()

    # the game sheet: league-rostered players in DET-NE (owner from round 7's derived weekly file,
    # NFL team and ESPN id from week 10's roster)
    w26 = json.loads((root / "r7" / "weekly2026.json").read_text())
    r26 = nv.load(st, "rosters_weekly", [2026], columns=["week", "team", "full_name", "position", "espn_id", "status"])
    r26 = r26.filter((pl.col("week") == 10) & pl.col("team").is_in(["DET", "NE"])).unique("full_name")
    game = []
    for r in r26.iter_rows(named=True):
        wk = w26.get(r["full_name"], {})
        last = wk.get("9") or wk.get("8")
        if last:
            game.append({"name": r["full_name"], "nfl": r["team"], "pos": r["position"], "pid": int(r["espn_id"]) if r["espn_id"] else None, "owner": last[2], "slot": last[3], "status": r["status"]})
    for dst, nfl in (("Lions D/ST", "DET"), ("Patriots D/ST", "NE")):
        last = (w26.get(dst) or {}).get("9")
        if last:
            game.append({"name": dst, "nfl": nfl, "pos": "D/ST", "pid": None, "owner": last[2], "slot": last[3], "status": "ACT"})
    inj = {r["full_name"]: r for r in w10.filter(pl.col("team").is_in(["DET", "NE"])).iter_rows(named=True)}
    for g in game:
        r = inj.get(g["name"])
        if r:
            g["report"] = r["report_status"]
            g["practice"] = r["practice_status"]
            g["injury"] = r["report_primary_injury"] or r["practice_primary_injury"]
    out["game"] = sorted(game, key=lambda g: (g["nfl"], g["pos"], g["name"]))

    (root / "r16").mkdir(exist_ok=True)
    (root / "r16" / "r16.json").write_text(json.dumps(out, indent=1))
    print(json.dumps({k: out[k] for k in ("wr", "other", "cov", "rush", "qWr")}, indent=None)[:3000])


if __name__ == "__main__":
    main(Path(sys.argv[1] if len(sys.argv) > 1 else "."))
