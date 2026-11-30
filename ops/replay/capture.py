"""Capture the committed replay: the writer's inputs for Luis's league, week 11, as of Sat
Nov 21 2026 10:00 UTC (4a CT), the moment the bundled sample week and round 18 show.

Run once, on the Mac that has the local data (data/raw) and the ESPN league read
(design/gen/week11/raw_league.json, never committed):

    cd engine && with-secrets ../secrets/espn.env -- uv run python ../ops/replay/capture.py

It writes engine/replay/week11-sat/ (writer/replay.py describes the files) and checks two
things before keeping it:
1. the week built from the scrubbed replay equals the week built from the original read,
   managers' and teams' names aside;
2. no file holds the league ID, a member's ID or a member's name.
It prints counts only: never the league ID, IDs or names.
"""

# ruff: noqa: E501  (a one-off capture script; its records read best one per line)
from __future__ import annotations

import json
import os
import shutil
import sys
from datetime import UTC, datetime
from pathlib import Path

import polars as pl

from filmroom import nflverse, payload
from filmroom.espn.defaults import stored_player_weeks
from filmroom.writer import league, lines, replay
from filmroom.writer import run as wr
from filmroom.writer.build import Inputs, build
from filmroom.writer.calls import CENTRAL

REPO = Path(__file__).resolve().parents[2]
RAW = REPO / "design" / "gen" / "week11" / "raw_league.json"
OUT = REPO / "engine" / "replay" / "week11-sat"
NOW = datetime(2026, 11, 21, 10, 0, tzinfo=UTC)
SEASON, WEEK, ME = 2026, 11, "1"


def masked(p: dict) -> dict:
    """The payload with managers' and teams' names blanked (what the scrub changes)."""
    p = json.loads(json.dumps(p))
    for t in p["teams"].values():
        t["manager"] = t["name"] = ""
    return p


def main() -> int:
    lid = os.environ["ESPN_LEAGUE_ID_PUBLIC"]
    st = wr.stores()
    games = nflverse.games(st["nflverse"])
    wk = games.filter(
        (pl.col("season") == SEASON) & (pl.col("week") == WEEK) & (pl.col("game_type") == "REG")
    )
    snaps = lines.snapshots(st["odds_api"], lines.week_start(wk["kickoff"].min(), CENTRAL), NOW)
    pw = stored_player_weeks(st["espn_defaults"], games)
    body = json.loads(RAW.read_text())
    lg = league.parse(body, SEASON, WEEK)
    sh = wr.Shared(NOW, SEASON, WEEK, games, snaps, [], {}, None, pw, [], None, None)
    md = wr.map_inputs(st["espn"], st["espn_defaults"], lid, body, sh, None, ME)
    rc = wr.receipts_or_none(st, lid, None, ME, sh)
    for w in sh.warnings:
        print(f"warning: {w}")
    full = build(Inputs(league=lg, me=ME, games=games, now=NOW, snaps=snaps, season_weeks=pw,
                        league_map=md, receipts=rc))  # fmt: skip
    if payload.problems(full):
        print("the original build fails the contract", file=sys.stderr)
        return 1

    tmp = OUT.with_name(OUT.name + ".new")
    shutil.rmtree(tmp, ignore_errors=True)
    rostered = [int(pid) for pid in lg.players]
    replay.save(
        tmp,
        body=replay.scrub(body, WEEK),
        games=games.filter(pl.col("season").is_in([SEASON - 1, SEASON])),
        snaps=snaps,
        season_weeks=pw.filter(pl.col("espn_id").is_in(rostered)),
        league_map=md,
        receipts=rc,
        meta={
            "season": SEASON, "week": WEEK, "me": ME, "now": NOW,
            "what": "The project owner's ESPN league (10 teams, PPR), week 11 of 2026, as the "
                    "server would have built it at Sat Nov 21 2026 10:00 UTC (4a CT), for team 1.",
            "sources": {
                "league.json": "ESPN's league read, Nov 21 07:47 UTC, scrubbed (writer/replay.py scrub)",
                "games.parquet": "nflverse games.csv, seasons 2025-2026",
                "snaps.json": "The Odds API line snapshots taken that week, up to the moment",
                "season_weeks.parquet": "ESPN's default league, projections and points by week, rostered players",
                "league_map.json": "writer/run.py map_inputs on ESPN's box scores and transactions",
                "receipts.json": "writer/run.py receipt_inputs on ESPN's box scores, weeks 1-10",
            },
            "scrubbed": "No league ID, member IDs, managers' or teams' names: each manager is "
                        "'Manager <team id>' and each team 'Team <id>'. Abbreviations, stock logos, "
                        "players and NFL data are as ESPN had them.",
            "captured": datetime.now(UTC).replace(microsecond=0),
        },
    )  # fmt: skip

    again = replay.build_week(tmp)
    if payload.problems(again):
        print("the replay's build fails the contract", file=sys.stderr)
        return 1
    if masked(again) != masked(full):
        a, b = masked(again), masked(full)
        diff = [k for k in sorted(set(a) | set(b)) if a.get(k) != b.get(k)]
        print(f"the replay builds a different week: {diff}", file=sys.stderr)
        return 1

    private = {lid}
    for m in body.get("members", []):
        private |= {
            m.get("id") or "",
            m.get("firstName") or "",
            m.get("lastName") or "",
            m.get("displayName") or "",
        }
    private = {s for s in private if len(s) >= 3}
    # NFL players' names are public and can contain a manager's first or last name
    public = set(pw["name"].drop_nulls().unique().to_list()) | {
        p["name"] for p in lg.players.values()
    }
    forms = set()
    for p in public:
        parts = p.split()
        if p and len(parts) >= 2:  # the map's short names: "J. Allen" and "Allen"
            forms |= {p, f"{parts[0][0]}. {' '.join(parts[1:])}", parts[-1]}
        elif p:
            forms.add(p)
    public = sorted(forms, key=len, reverse=True)
    leaks = 0
    for f in sorted(tmp.iterdir()):
        if f.suffix == ".json":
            text = f.read_text()
            for p in public:
                text = text.replace(p, " ")
            leaks += sum(s in text for s in private)
        else:  # parquet: compare its string columns
            df = pl.read_parquet(f)
            for c in df.columns:
                if df[c].dtype == pl.String:
                    leaks += int(df[c].is_in(list(private)).any())
    if leaks:
        print(f"{leaks} private strings left in the replay; nothing kept", file=sys.stderr)
        return 1

    shutil.rmtree(OUT, ignore_errors=True)
    tmp.rename(OUT)
    sizes = ", ".join(f"{f.name} {f.stat().st_size // 1024} KB" for f in sorted(OUT.iterdir()))
    print(f"replay kept: {sizes}")
    print(f"same week as the original read: {len(again['calls'])} calls, {len(again['players'])} players, "
          f"{len(again['games'])} games; receipts {len((again.get('receipts') or {}).get('items', []))} items")  # fmt: skip
    return 0


if __name__ == "__main__":
    sys.exit(main())
