"""The Matchup page's numbers (round 18 1A) for the receivers in a call, from nflverse.

What the design scripts drew on 2024 stand-ins (design/gen/r16/r16_data.py, r17/r17_data.py),
on live seasons, as their notes said the app would show them:

- this season, through last week (play-by-play and weekly stats): what the opposing defense
  allows to the position against what those same offenses usually score, shrunk for the small
  sample; the player's targets; where they go (the field grid);
- last season (participation, which nflverse publishes after the season): his routes and the
  defense's per-route numbers, man coverage, and the pass rush;
- this week's injury report for the opposing defense.

All of it is context: tested Nov 17, none of it beats ESPN on close calls, so nothing here
moves a call (DESIGN.md, "Matchup location").

Shrinking: a defense's mean over n games is multiplied by its reliability at n games,
n·r / (1 + (n-1)·r), where r is the one-game reliability from 2018-2024's split halves
(``matchup_reliability.json``, made by ``filmroom writer reliability``). The fixture's
2024 stand-ins used the full-season reliability instead.

The tables are computed only when a source file changes and are kept in the nflverse store
(``matchup_tables``), so the hourly run reads one JSON record.
"""

from __future__ import annotations

import hashlib
import io
import json
from collections.abc import Iterable, Mapping
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

import polars as pl

from filmroom import nflverse as nv
from filmroom.store import RawStore

RELIABILITY_FILE = Path(__file__).with_name("matchup_reliability.json")
TABLES_KIND = "matchup_tables"
TABLES_VERSION = 1
ALLOWED_POSITIONS = ("QB", "RB", "WR", "TE")
RECEIVERS = ("WR", "TE")  # the page is drawn for pass catchers
CELLS = [(d, s) for d in ("deep", "short") for s in ("left", "middle", "right")]
ROUTES = {  # participation's route names -> the page's
    "QUICK OUT": "quick out",
    "HITCH/CURL": "hitch/curl",
    "SLANT": "slant",
    "IN/DIG": "dig",
    "SHALLOW CROSS/DRAG": "drag",
    "DEEP OUT": "deep out",
    "GO": "go",
    "POST": "post",
    "CORNER": "corner",
    "SCREEN": "screen",
    "SWING": "swing",
    "WHEEL": "wheel",
    "TEXAS/ANGLE": "angle",
}
DEF_POS = {"CB", "S", "FS", "SS", "DB", "LB", "ILB", "OLB", "MLB", "DE", "DT", "NT", "DL", "EDGE"}
OUT_STATUS = {"Out": "out", "Doubtful": "doubtful", "Questionable": "questionable"}
TUNE = list(range(2018, 2025))
# when to read nflverse again: play-by-play and stats some hours after a game ends
AFTER_GAME = timedelta(hours=4 + 8)
INJURIES_MAX_AGE = timedelta(hours=3)
# two-sided 95% t, by degrees of freedom (1-30; 1.96 past that)
T95 = [
    12.706,
    4.303,
    3.182,
    2.776,
    2.571,
    2.447,
    2.365,
    2.306,
    2.262,
    2.228,
    2.201,
    2.179,
    2.160,
    2.145,
    2.131,
    2.120,
    2.110,
    2.101,
    2.093,
    2.086,
    2.080,
    2.074,
    2.069,
    2.064,
    2.060,
    2.056,
    2.052,
    2.048,
    2.045,
    2.042,
]


def t95(df: int) -> float:
    return T95[df - 1] if 1 <= df <= len(T95) else 1.96


def r2(x: float) -> float:
    return round(x, 2)


# ---------- points allowed vs usual ----------


def allowed(stats: pl.DataFrame, position: str) -> pl.DataFrame:
    """One row per game a defense played: the position's PPR points against it (``pts``) and
    ``diff``, that minus what the same offense's players at the position scored a game in
    its other games. ``stats``: nflverse weekly stats, regular season."""
    g = (
        stats.filter(pl.col("position") == position)
        .group_by(["season", "week", "team", "opponent_team"])
        .agg(pts=pl.col("fantasy_points_ppr").sum())
    )
    tot = g.group_by(["season", "team"]).agg(s=pl.col("pts").sum(), n=pl.len())
    return (
        g.join(tot, on=["season", "team"])
        .filter(pl.col("n") > 1)
        .with_columns(diff=pl.col("pts") - (pl.col("s") - pl.col("pts")) / (pl.col("n") - 1))
    )


def reliability(stats: pl.DataFrame) -> dict[str, dict[str, float]]:
    """One-game reliability of a defense's ``diff`` at each position: the odd-week vs
    even-week correlation over seasons and defenses, stepped down from a half season to one
    game with Spearman-Brown."""
    out = {}
    for pos in ALLOWED_POSITIONS:
        h = (
            allowed(stats, pos)
            .with_columns(half=pl.col("week") % 2)
            .group_by(["season", "opponent_team", "half"])
            .agg(d=pl.col("diff").mean(), k=pl.len())
        )
        w = h.pivot(on="half", index=["season", "opponent_team"], values=["d", "k"]).drop_nulls()
        r = float(w.select(pl.corr("d_0", "d_1")).item())
        k = float((w["k_0"].mean() + w["k_1"].mean()) / 2)  # type: ignore[operator]
        out[pos] = {
            "one_game": round(r / (k - (k - 1) * r), 4),
            "split_half": round(r, 4),
            "games_per_half": round(k, 2),
            "defense_seasons": w.height,
        }
    return out


def reliability_at(one_game: float, n: int) -> float:
    return n * one_game / (1 + (n - 1) * one_game) if n > 0 else 0.0


def load_reliability() -> dict[str, dict[str, Any]]:
    return json.loads(RELIABILITY_FILE.read_text())["positions"]


# ---------- the tables ----------


def _ppr(df: pl.DataFrame) -> pl.DataFrame:
    """Receiving PPR on each target: a catch 1, 0.1 a yard, 6 for his touchdown."""
    return df.with_columns(
        fp=pl.col("complete_pass").fill_null(0)
        + 0.1 * pl.col("receiving_yards").fill_null(0)
        + 6
        * (
            (pl.col("pass_touchdown") == 1)
            & (pl.col("td_player_id") == pl.col("receiver_player_id"))
        ).cast(pl.Int8)
    )


PBP_COLS = [
    "game_id",
    "play_id",
    "season_type",
    "week",
    "posteam",
    "defteam",
    "pass_attempt",
    "sack",
    "qb_dropback",
    "receiver_player_id",
    "complete_pass",
    "receiving_yards",
    "pass_touchdown",
    "td_player_id",
    "pass_location",
    "pass_length",
    "two_point_attempt",
]


def targets(pbp: pl.DataFrame, positions: Mapping[str, str]) -> pl.DataFrame:
    """Regular-season targets with PPR and the receiver's position."""
    t = pbp.filter(
        (pl.col("season_type") == "REG")
        & (pl.col("pass_attempt") == 1)
        & (pl.col("sack") == 0)
        & pl.col("receiver_player_id").is_not_null()
        & (pl.col("two_point_attempt") == 0)
    )
    return _ppr(t).with_columns(
        rpos=pl.col("receiver_player_id").replace_strict(dict(positions), default=None)
    )


def _ppt(df: pl.DataFrame) -> list[float | int | None]:
    return [r2(df["fp"].mean()) if df.height else None, df.height]  # type: ignore[arg-type]


def this_season(pbp: pl.DataFrame, stats: pl.DataFrame, before: int) -> dict[str, Any]:
    """Weeks before ``before``: points allowed by position, targets, the field grid."""
    stats = stats.filter((pl.col("season_type") == "REG") & (pl.col("week") < before))
    positions = dict(zip(stats["player_id"].to_list(), stats["position"].to_list(), strict=True))
    tg = targets(pbp.filter(pl.col("week") < before), positions)
    out: dict[str, Any] = {
        "weeks": sorted(stats["week"].unique().to_list()),
        "allowed": {},
        "players": {},
        "defense_cells": {},
        "league_cells": {},
    }
    for pos in ALLOWED_POSITIONS:
        a = allowed(stats, pos)
        teams = {}
        for (team,), grp in a.group_by("opponent_team"):
            teams[str(team)] = [r2(x) for x in grp.sort("week")["diff"].to_list()]
        out["allowed"][pos] = {"league": r2(a["pts"].mean()), "teams": teams}  # type: ignore[arg-type]
    for pos in RECEIVERS:
        p = tg.filter(pl.col("rpos") == pos)
        cell = lambda d, s: (pl.col("pass_length") == d) & (pl.col("pass_location") == s)  # noqa: E731
        out["league_cells"][pos] = {f"{d}_{s}": _ppt(p.filter(cell(d, s)))[0] for d, s in CELLS}
        out["defense_cells"][pos] = {
            str(team): {f"{d}_{s}": _ppt(g.filter(cell(d, s))) for d, s in CELLS}
            for (team,), g in p.group_by("defteam")
        }
        for (pid,), g in p.group_by("receiver_player_id"):
            out["players"][str(pid)] = {
                "position": pos,
                "count": g.height,
                "games": g["game_id"].n_unique(),
                "ppt": r2(g["fp"].mean()),  # type: ignore[arg-type]
                "cells": {f"{d}_{s}": g.filter(cell(d, s)).height for d, s in CELLS},
            }
    return out


def last_season(pbp: pl.DataFrame, part: pl.DataFrame, stats: pl.DataFrame) -> dict[str, Any]:
    """Routes, man coverage and the pass rush from a finished season's participation."""
    stats = stats.filter(pl.col("season_type") == "REG")
    positions = dict(zip(stats["player_id"].to_list(), stats["position"].to_list(), strict=True))
    part = part.rename({"nflverse_game_id": "game_id"}).select(
        [
            "game_id",
            "play_id",
            "route",
            "defense_man_zone_type",
            "was_pressure",
            "number_of_pass_rushers",
        ]
    )
    pb = pbp.filter(pl.col("season_type") == "REG").join(
        part, on=["game_id", "play_id"], how="left"
    )
    tg = targets(pb, positions).with_columns(
        route=pl.col("route").replace_strict(ROUTES, default=None)
    )
    out: dict[str, Any] = {"players": {}, "defense_routes": {}, "league_routes": {}}
    for pos in RECEIVERS:
        p = tg.filter(pl.col("rpos") == pos)
        r = p.filter(pl.col("route").is_not_null())
        out["league_routes"][pos] = {k: _ppt(g)[0] for (k,), g in r.group_by("route")}
        out["defense_routes"][pos] = {
            str(team): {k: _ppt(g) for (k,), g in gt.group_by("route")}
            for (team,), gt in r.group_by("defteam")
        }
    for (pid,), g in tg.filter(pl.col("rpos").is_in(RECEIVERS)).group_by("receiver_player_id"):
        r = g.filter(pl.col("route").is_not_null())
        out["players"][str(pid)] = {
            "routes": {k: gg.height for (k,), gg in r.group_by("route")},
            "man": _ppt(g.filter(pl.col("defense_man_zone_type") == "MAN_COVERAGE")),
            "zone": _ppt(g.filter(pl.col("defense_man_zone_type") == "ZONE_COVERAGE")),
        }
    db = pb.filter(
        (pl.col("qb_dropback") == 1)
        & pl.col("defense_man_zone_type").is_in(["MAN_COVERAGE", "ZONE_COVERAGE"])
    )
    man = db.group_by("defteam").agg(m=(pl.col("defense_man_zone_type") == "MAN_COVERAGE").mean())
    out["man_pct"] = {str(r["defteam"]): round(r["m"] * 100, 1) for r in man.iter_rows(named=True)}
    out["league_man_pct"] = round(
        float((db["defense_man_zone_type"] == "MAN_COVERAGE").mean()) * 100, 1
    )
    rush = pb.filter(
        (pl.col("qb_dropback") == 1)
        & pl.col("was_pressure").is_not_null()
        & (pl.col("number_of_pass_rushers") > 0)
        & (pl.col("number_of_pass_rushers") < 12)
    )
    t = (
        rush.group_by("defteam")
        .agg(
            pressure=pl.col("was_pressure").cast(pl.Float64).mean() * 100,
            blitz=(pl.col("number_of_pass_rushers") >= 5).mean() * 100,
        )
        .with_columns(
            pr=pl.col("pressure").rank(descending=True, method="min"),
            br=pl.col("blitz").rank(descending=True, method="min"),
        )
    )
    out["rush"] = {
        str(r["defteam"]): {
            "pressure_pct": round(r["pressure"], 1),
            "pressure_rank": int(r["pr"]),
            "blitz_pct": round(r["blitz"], 1),
            "blitz_rank": int(r["br"]),
        }
        for r in t.iter_rows(named=True)
    }
    return out


# ---------- reading nflverse, and the cache ----------


def _latest(store: RawStore, name: str, season: int) -> Any:
    rec = None
    for r in store.records(nv.kind(name), ok_only=True):
        if r.meta.get("season") == season:
            rec = r
    return rec


def refresh(store: RawStore, season: int, games: pl.DataFrame, now: datetime) -> list[str]:
    """Fetch what's missing or stale: this season's play-by-play and stats some hours after
    each game ends, the injury report every few hours, last season's files once."""
    done: list[str] = []
    ended = games.filter((pl.col("season") == season) & (pl.col("kickoff") + AFTER_GAME <= now))[
        "kickoff"
    ].max()
    for name in ("pbp", "stats_week", "injuries"):
        rec = _latest(store, name, season)
        got = datetime.fromisoformat(rec.fetched_at) if rec else None
        if name == "injuries":
            stale = got is None or now - got > INJURIES_MAX_AGE
        else:
            stale = got is None or (ended is not None and got < ended + AFTER_GAME)  # type: ignore[operator]
        if stale:
            done += nv.fetch(store, name, [season], refresh=True)
    for name in ("pbp", "participation", "stats_week"):
        done += nv.fetch(store, name, [season - 1])
    return done


def _sources(store: RawStore, season: int) -> dict[str, Any]:
    want = {
        f"pbp_{season}": ("pbp", season),
        f"stats_{season}": ("stats_week", season),
        f"pbp_{season - 1}": ("pbp", season - 1),
        f"stats_{season - 1}": ("stats_week", season - 1),
        f"participation_{season - 1}": ("participation", season - 1),
    }
    return {k: _latest(store, n, s) for k, (n, s) in want.items()}


def tables(store: RawStore, season: int, week: int) -> dict[str, Any]:
    """This week's tables, from the cache when no source file has changed."""
    src = _sources(store, season)
    missing = [k for k, r in src.items() if r is None]
    if missing:
        raise FileNotFoundError(f"nflverse files not stored: {', '.join(missing)}")
    key = hashlib.sha256(
        json.dumps([TABLES_VERSION, week, sorted((k, r.sha256) for k, r in src.items())]).encode()
    ).hexdigest()[:24]
    for r in store.records(TABLES_KIND, ok_only=True):
        if r.meta.get("key") == key:
            return store.read_json(r)

    def read(k: str, cols: list[str] | None = None) -> pl.DataFrame:
        return pl.read_parquet(io.BytesIO(store.read(src[k])), columns=cols)

    stats_cols = [
        "season",
        "week",
        "season_type",
        "position",
        "team",
        "opponent_team",
        "fantasy_points_ppr",
        "player_id",
    ]
    t = {
        "season": season,
        "week": week,
        "this": this_season(
            read(f"pbp_{season}", PBP_COLS), read(f"stats_{season}", stats_cols), week
        ),
        "last": last_season(
            read(f"pbp_{season - 1}", PBP_COLS),
            read(f"participation_{season - 1}"),
            read(f"stats_{season - 1}", stats_cols),
        ),
    }
    store.put(
        json.dumps(t).encode(),
        kind=TABLES_KIND,
        url=f"derived:{key}",
        status=200,
        meta={"key": key, "season": season, "week": week},
    )
    return t


def defense_out(store: RawStore, season: int, week: int) -> dict[str, list[dict[str, str]]]:
    """This week's injury report for each defense: players listed out, doubtful or
    questionable. Empty before Wednesday's first report."""
    rec = _latest(store, "injuries", season)
    if rec is None:
        return {}
    inj = pl.read_parquet(
        io.BytesIO(store.read(rec)),
        columns=["week", "team", "full_name", "position", "report_status"],
    )
    rows = inj.filter(
        (pl.col("week") == week)
        & pl.col("position").is_in(list(DEF_POS))
        & pl.col("report_status").is_in(list(OUT_STATUS))
    )
    out: dict[str, list[dict[str, str]]] = {}
    for r in rows.sort(["team", "report_status", "full_name"]).iter_rows(named=True):
        out.setdefault(r["team"], []).append(
            {
                "name": r["full_name"],
                "position": r["position"],
                "status": OUT_STATUS[r["report_status"]],
            }
        )
    return out


# ---------- one player's page ----------


def detail(
    t: Mapping[str, Any],
    gsis: str,
    opponent: str,
    espn_projection: float | None,
    out: Iterable[dict[str, str]],
    rel: Mapping[str, Mapping[str, Any]],
) -> dict[str, Any] | None:
    """The contract's ``matchup_detail`` for one receiver, or None when this season has no
    targets for him or nothing on the defense."""
    me = t["this"]["players"].get(gsis)
    if me is None or me["position"] not in RECEIVERS:
        return None
    pos = me["position"]
    diffs = t["this"]["allowed"][pos]["teams"].get(opponent)
    if not diffs:
        return None
    n = len(diffs)
    mean = sum(diffs) / n
    sd = (sum((x - mean) ** 2 for x in diffs) / (n - 1)) ** 0.5 if n > 1 else 0.0
    half = t95(n - 1) * sd / n**0.5 if n > 1 else 0.0
    means = {k: sum(v) / len(v) for k, v in t["this"]["allowed"][pos]["teams"].items() if v}
    rank = 1 + sum(1 for v in means.values() if v > mean)
    r = reliability_at(rel[pos]["one_game"], n)
    shrunk = r * mean
    league = t["this"]["allowed"][pos]["league"]
    tpg = me["count"] / max(1, me["games"])
    weeks = t["this"]["weeks"]

    cells_d = t["this"]["defense_cells"][pos].get(opponent, {})
    field = []
    for d, s in CELLS:
        k = f"{d}_{s}"
        dp, dn = cells_d.get(k, [None, 0])
        field.append(
            {
                "depth": d,
                "side": s,
                "share_pct": round(me["cells"][k] / me["count"] * 100, 1),
                "targets": me["cells"][k],
                "defense_per_target": dp,
                "league_per_target": t["this"]["league_cells"][pos][k] or 0.0,
                "defense_targets": dn,
            }
        )

    last = t["last"]["players"].get(gsis, {"routes": {}, "man": [None, 0], "zone": [None, 0]})
    known = sum(last["routes"].values())
    routes_d = t["last"]["defense_routes"][pos].get(opponent, {})
    routes = []
    for name in ROUTES.values():
        k = last["routes"].get(name, 0)
        if not k:
            continue
        dp, dn = routes_d.get(name, [None, 0])
        routes.append(
            {
                "route": name,
                "share_pct": round(k / known * 100, 1),
                "targets": k,
                "defense_per_target": dp,
                "league_per_target": t["last"]["league_routes"][pos].get(name) or 0.0,
                "defense_targets": dn,
            }
        )
    man = last["man"][0] if last["man"][0] is not None else me["ppt"]
    zone = last["zone"][0] if last["zone"][0] is not None else me["ppt"]
    man_pct = t["last"]["man_pct"].get(opponent, t["last"]["league_man_pct"])
    lg_man = t["last"]["league_man_pct"]

    def mix(m: float) -> float:
        return m / 100 * man + (1 - m / 100) * zone

    def fit(rows: list[dict[str, Any]]) -> float:
        return r2(
            sum(
                x["share_pct"] / 100 * (x["defense_per_target"] - x["league_per_target"])
                for x in rows
                if x["defense_per_target"] is not None
            )
            * tpg
        )

    rush = t["last"]["rush"].get(opponent)
    if rush is None:
        return None
    return {
        "opponent": opponent,
        "basis": {
            "this_season": f"{t['season']} weeks {weeks[0]}–{weeks[-1]}"
            if weeks
            else str(t["season"]),
            "last_season": f"{t['season'] - 1} season",
        },
        "effect": r2((espn_projection or 0.0) * shrunk / league) if league else 0.0,
        "defense": {
            "allowed_vs_usual": round(mean, 1),
            "rank": rank,
            "ci": [round(mean - half, 1), round(mean + half, 1)],
            "games": n,
            "reliability": r2(r),
            "shrunk": r2(shrunk),
        },
        "targets": {"count": me["count"], "games": me["games"], "per_target": me["ppt"]},
        "field": field,
        "routes": routes,
        "coverage": {
            "man_pct": man_pct,
            "league_man_pct": lg_man,
            "his_per_target_man": man,
            "his_per_target_zone": zone,
        },
        "fit": {
            "routes": fit(routes),
            "field": fit(field),
            "coverage": r2((mix(man_pct) - mix(lg_man)) * tpg),
        },
        "pass_rush": dict(rush),
        "defense_out": list(out),
    }


def signal(a: Mapping[str, Any], b: Mapping[str, Any], pos: str) -> dict[str, Any]:
    """The call's Matchup row (context): the two effects' difference, positive for the
    player in your lineup."""

    def words(m: Mapping[str, Any]) -> str:
        v = m["defense"]["allowed_vs_usual"]
        return (
            f"{m['opponent']} gives {pos}s {v:.1f} a game over usual"
            if v >= 0
            else f"{m['opponent']} holds {pos}s {-v:.1f} a game under usual"
        )

    d, basis = a["defense"], a["basis"]["this_season"]
    return {
        "key": "matchup",
        "name": "Matchup",
        "tag": "context",
        "points": r2(a["effect"] - b["effect"]),
        "reason": f"{words(a)}; {words(b)}.",
        "evidence": f"{d['games']} games · shrunk ×{d['reliability']:.2f} · {basis}",
        "page": "matchup",
    }


__all__ = [
    "RECEIVERS",
    "allowed",
    "defense_out",
    "detail",
    "last_season",
    "load_reliability",
    "refresh",
    "reliability",
    "reliability_at",
    "signal",
    "tables",
    "this_season",
]
