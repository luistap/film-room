"""Build r18/r18.json for round 18 (one row per app page, remixing round 16's pieces) on Luis's week 11.

Reads r17/r17.json (the Smith-or-Jameson matchup numbers, 2024 stand-ins) and adds:
- routes for both receivers and both defenses (2024 participation, a stand-in for last season);
- the game lines of PIT@PHI and TB@DET at every stored Odds API snapshot (real, Nov 17-20);
- Sleeper's and ESPN's week 11 projections for both receivers (real);
- what the Questionable tag has meant for RBs, 2018-2024 (Rachaad White is questionable);
- the game page for PIT@PHI: everyone from the league in it (week 11 rosters, real), the week 11
  injury report (real), the Open-Meteo forecast for kickoff (real, pulled now), pace (2024 stand-in).

2025 and 2026 weeks 1-9 stay unread. League data is read from week11/raw_league.json; nothing here
prints raw league content or the league ID.

    cd design/gen && uv run --project ../../engine python -I r18/r18_data.py .
"""

from __future__ import annotations

import importlib.util
import json
import math
import statistics
import sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import httpx
import polars as pl

from filmroom import nflverse as nv
from filmroom.config import data_dir
from filmroom.store import RawStore

HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("r16_data", HERE.parent / "r16" / "r16_data.py")
assert _spec and _spec.loader
R16 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(R16)

SEASON = 2024
TUNE = list(range(2018, 2025))
ODDS = {"PHI": "Philadelphia Eagles", "PIT": "Pittsburgh Steelers", "DET": "Detroit Lions", "TB": "Tampa Bay Buccaneers"}
ESPN_TEAM = {21: "PHI", 23: "PIT"}  # ESPN proTeamId
LINC = (39.9008, -75.1675)  # Lincoln Financial Field
ET = ZoneInfo("America/New_York")
AB = {1: "LT", 2: "LLT", 3: "KTT", 4: "JST", 5: "HUZI", 6: "666", 7: "CCS", 8: "DDT", 9: "BkB", 10: "WIN"}
POS = {1: "QB", 2: "RB", 3: "WR", 4: "TE", 5: "K", 16: "D/ST"}
SLOT = {0: "QB", 2: "RB", 4: "WR", 6: "TE", 16: "D/ST", 17: "K", 20: "BE", 21: "IR", 23: "FLEX"}


def routes(st: RawStore, pairs: list[dict]) -> dict:
    ros = nv.load(st, "rosters_weekly", [SEASON], columns=["gsis_id", "full_name", "team", "position"]).unique("gsis_id")
    pos = dict(zip(ros["gsis_id"].to_list(), ros["position"].to_list()))
    pb = R16.targets(st)
    pb = pb.with_columns(fp=R16.ppr(pb), rpos=pl.col("receiver_player_id").replace_strict(pos, default=None))
    tg = pb.filter((pl.col("pass_attempt") == 1) & (pl.col("sack") == 0) & pl.col("receiver_player_id").is_not_null()
                   & (pl.col("two_point_attempt") == 0))
    wr = tg.filter(pl.col("rpos") == "WR")
    out = {}
    for p in pairs:
        gid = ros.filter((pl.col("full_name") == p["name"]) & (pl.col("team") == p["team"]))["gsis_id"][0]
        mine = tg.filter(pl.col("receiver_player_id") == gid)
        d = wr.filter(pl.col("defteam") == p["opp"])
        rows = []
        for r in R16.ROUTES:
            a, b, m = d.filter(pl.col("route") == r), wr.filter(pl.col("route") == r), mine.filter(pl.col("route") == r)
            rows.append({"route": r, "def": R16.per_target(a), "lg": R16.per_target(b), "mine": round(len(m) / len(mine) * 100, 1),
                         "mineN": len(m), "minePpt": round(m["fp"].mean(), 2) if len(m) else None})
        out[p["name"]] = rows
    return out


def lines() -> list[dict]:
    st = RawStore(data_dir() / "raw" / "odds_api")
    snaps = []
    for rec in st.records("game_odds", ok_only=True):
        body = st.read_json(rec)
        events = body["data"] if isinstance(body, dict) and "data" in body else body
        row = {"t": rec.fetched_at}
        for home, away in (("PHI", "PIT"), ("DET", "TB")):
            ev = next((e for e in events if e["home_team"] == ODDS[home] and e["away_team"] == ODDS[away]), None)
            if not ev:
                continue
            sp = [o["point"] for b in ev["bookmakers"] for m in b["markets"] if m["key"] == "spreads" for o in m["outcomes"] if o["name"] == ev["home_team"]]
            tot = [o["point"] for b in ev["bookmakers"] for m in b["markets"] if m["key"] == "totals" for o in m["outcomes"] if o["name"] == "Over"]
            s, t = statistics.median(sp), statistics.median(tot)
            row[f"{away}@{home}"] = {"spread_home": s, "total": t, "books": len(ev["bookmakers"]),
                                     "implied": {home: round(t / 2 - s / 2, 2), away: round(t / 2 + s / 2, 2)}}
        snaps.append(row)
    return snaps


def sleeper_week(names: list[str]) -> dict:
    st = RawStore(data_dir() / "raw" / "sleeper")
    rec = [r for r in st.records("sleeper_projections", ok_only=True) if r.meta.get("week") == 11 and r.meta.get("season", 2026) == 2026][-1]
    body = st.read_json(rec)
    out = {"fetched_at": rec.fetched_at}
    for row in body:
        pl_ = row.get("player") or {}
        nm = f'{pl_.get("first_name", "")} {pl_.get("last_name", "")}'.strip()
        if nm in names:
            out[nm] = round((row.get("stats") or {}).get("pts_ppr", 0.0), 2)
    return out


def q_rbs(st: RawStore) -> dict:
    """Questionable RBs, 2018-2024: share active, and actual minus ESPN's projection when active."""
    inj = nv.load(st, "injuries", TUNE, columns=["season", "week", "game_type", "gsis_id", "position", "report_status"])
    q = inj.filter((pl.col("game_type") == "REG") & (pl.col("position") == "RB") & (pl.col("report_status") == "Questionable"))
    rw = nv.load(st, "rosters_weekly", TUNE, columns=["season", "week", "gsis_id", "status"])
    key = [pl.col("season").cast(pl.Int32), pl.col("week").cast(pl.Int32)]
    q, rw = q.with_columns(key), rw.with_columns(key)
    j = q.join(rw, on=["season", "week", "gsis_id"], how="inner").filter(pl.col("status").is_in(["ACT", "INA"]))
    players = nv.load(st, "players", [None], columns=["gsis_id", "espn_id"]).drop_nulls()
    players = players.with_columns(pl.col("espn_id").cast(pl.Int64, strict=False)).drop_nulls().unique("gsis_id")
    espn = pl.read_parquet(data_dir() / "tables" / "espn_default_player_weeks.parquet").filter(pl.col("season").is_in(TUNE))
    act = j.filter(pl.col("status") == "ACT").join(players, on="gsis_id").join(
        espn.select("season", "week", "espn_id", "projected", "actual"), on=["season", "week", "espn_id"])
    act = act.filter(pl.col("projected") >= 5)  # players ESPN expects to matter
    d = (act["actual"] - act["projected"]).to_list()
    n = len(d)
    m = sum(d) / n
    # weeks are correlated; a week-clustered interval
    wk = act.with_columns(diff=pl.col("actual") - pl.col("projected")).group_by(["season", "week"]).agg(s=pl.col("diff").sum(), k=pl.len())
    S, Kk = wk["s"].to_list(), wk["k"].to_list()
    G = len(S)
    resid = [s - m * k for s, k in zip(S, Kk)]
    se = math.sqrt(G / (G - 1) * sum(r * r for r in resid)) / n
    return {"n": j.height, "active": round((j["status"] == "ACT").mean() * 100, 1), "nPlay": n, "vsEspn": round(m, 2),
            "ci": [round(m - 1.96 * se, 2), round(m + 1.96 * se, 2)]}


def forecast() -> dict:
    url = "https://api.open-meteo.com/v1/forecast"
    params = {"latitude": LINC[0], "longitude": LINC[1], "hourly": "temperature_2m,wind_speed_10m,wind_gusts_10m,precipitation_probability",
              "temperature_unit": "fahrenheit", "wind_speed_unit": "mph", "timezone": "America/New_York",
              "start_date": "2026-11-22", "end_date": "2026-11-22"}
    r = httpx.get(url, params=params, timeout=30)
    r.raise_for_status()
    h = r.json()["hourly"]
    hours = []
    for i, t in enumerate(h["time"]):
        hr = int(t[11:13])
        if 12 <= hr <= 16:
            hours.append({"t": t, "temp": round(h["temperature_2m"][i]), "wind": round(h["wind_speed_10m"][i]),
                          "gust": round(h["wind_gusts_10m"][i]), "rain": h["precipitation_probability"][i]})
    return {"pulled_at": datetime.now(ET).isoformat(timespec="minutes"), "hours": hours}


def pace(st: RawStore) -> dict:
    pb = nv.load(st, "pbp", [SEASON], columns=["game_id", "season_type", "posteam", "play_type", "pass", "xpass", "qb_dropback"])
    pb = pb.filter((pl.col("season_type") == "REG") & pl.col("play_type").is_in(["pass", "run"]))
    t = pb.group_by("posteam").agg(plays=pl.len() / pl.col("game_id").n_unique(), proe=(pl.col("pass") - pl.col("xpass")).mean() * 100)
    t = t.with_columns(r_plays=pl.col("plays").rank(descending=True, method="min"), r_proe=pl.col("proe").rank(descending=True, method="min"))
    return {r["posteam"]: {"plays": round(r["plays"], 1), "rPlays": int(r["r_plays"]), "proe": round(r["proe"], 1), "rProe": int(r["r_proe"])}
            for r in t.filter(pl.col("posteam").is_in(["PHI", "PIT"])).iter_rows(named=True)}


def league_in_game(root: Path, inj: pl.DataFrame) -> list[dict]:
    lg = json.loads((root / "week11" / "raw_league.json").read_text())
    rep = {r["full_name"]: r for r in inj.filter(pl.col("team").is_in(["PHI", "PIT"])).iter_rows(named=True)}
    out = []
    for t in lg["teams"]:
        for e in t["roster"]["entries"]:
            p = e["playerPoolEntry"]["player"]
            nfl = ESPN_TEAM.get(p.get("proTeamId"))
            if not nfl:
                continue
            row = {"name": p["fullName"], "pid": p["id"] if p["id"] > 0 else None, "pos": POS.get(p.get("defaultPositionId"), "?"), "nfl": nfl,
                   "owner": AB[t["id"]], "slot": SLOT.get(e.get("lineupSlotId"), "?"), "mine": t["id"] == 1}
            r = rep.get(p["fullName"])
            if r:
                row.update(report=r["report_status"], practice=r["practice_status"], injury=r["report_primary_injury"] or r["practice_primary_injury"])
            out.append(row)
    return sorted(out, key=lambda r: (r["nfl"] != "PHI", ["QB", "RB", "WR", "TE", "K", "D/ST"].index(r["pos"]) if r["pos"] in ("QB", "RB", "WR", "TE", "K", "D/ST") else 9, r["name"]))


def main(root: Path) -> None:
    st = RawStore(data_dir() / "raw" / "nflverse")
    r17 = json.loads((root / "r17" / "r17.json").read_text())
    pairs = [{"name": "DeVonta Smith", "team": "PHI", "opp": "PIT"}, {"name": "Jameson Williams", "team": "DET", "opp": "TB"}]
    week = json.loads((root / "week11" / "week_sample.json").read_text())
    espn = {p["name"]: p for p in week["me"]["lineup"]}
    i26 = nv.load(st, "injuries", [2026], columns=["week", "team", "full_name", "position", "report_status", "practice_status",
                                                     "report_primary_injury", "practice_primary_injury"]).filter(pl.col("week") == 11).drop("week")
    out = {
        "r17": r17,
        "routes": routes(st, pairs),
        "lines": lines(),
        "sleeper": sleeper_week(["DeVonta Smith", "Jameson Williams", "Rachaad White"]),
        "espn": {n: {k: espn[n][k] for k in ("slot", "proj", "injury", "game")} for n in ("DeVonta Smith", "Jameson Williams", "Rachaad White", "Chris Boswell", "Chuba Hubbard")},
        "myRbs": [{"name": p["name"], "slot": p["slot"], "proj": p["proj"], "injury": p["injury"], "game": p["game"]} for p in week["me"]["lineup"] if p["pos"] == "RB"],
        "qRb": q_rbs(st),
        "white": i26.filter(pl.col("full_name") == "Rachaad White").to_dicts(),
        "game": {"players": league_in_game(root, i26), "pace": pace(st), "weather": forecast(),
                 "report": i26.filter(pl.col("team").is_in(["PHI", "PIT"]) & pl.col("report_status").is_not_null()).to_dicts()},
    }
    (root / "r18").mkdir(exist_ok=True)
    (root / "r18" / "r18.json").write_text(json.dumps(out, indent=1, default=str))
    print("routes", {k: len(v) for k, v in out["routes"].items()})
    print("lines", [(s["t"], s.get("PIT@PHI", {}).get("spread_home"), s.get("PIT@PHI", {}).get("total"), s.get("TB@DET", {}).get("spread_home"), s.get("TB@DET", {}).get("total")) for s in out["lines"]])
    print("sleeper", out["sleeper"])
    print("qRb", out["qRb"])
    print("white", out["white"])
    print("game players", len(out["game"]["players"]), [(p["name"], p["owner"], p["slot"]) for p in out["game"]["players"]][:30])
    print("pace", out["game"]["pace"])
    print("weather", out["game"]["weather"])
    print("report PHI/PIT tagged", [(r["team"], r["full_name"], r["position"], r["report_status"]) for r in out["game"]["report"]])


if __name__ == "__main__":
    main(Path(sys.argv[1] if len(sys.argv) > 1 else "."))
