"""A replay of the writer's inputs at one moment, so the core workflow runs offline (Nov 30:
the course asks that staff can run it without private credentials, paid services or
production data).

A replay folder holds what ``build`` is handed, after every network read:

- ``league.json``: ESPN's league read, cut to the fields the writer reads and scrubbed
  (``scrub``: no league ID, member IDs or managers' names);
- ``games.parquet``: nflverse's schedule for the seasons involved;
- ``snaps.json``: The Odds API line snapshots taken that week, up to the moment;
- ``season_weeks.parquet``: ESPN's projections and points by week, rostered players only;
- ``league_map.json`` and ``receipts.json``: the League map's and Receipts' inputs;
- ``meta.json``: the moment, the team, and where each part came from.

``build_week`` parses the league read and runs the same ``build`` the server runs: the frozen
rule, the pairs, the calls, the League map and Receipts. ``ops/replay/capture.py`` made the
committed replay; ``filmroom writer replay`` and ``ops/demo`` run it.
"""

from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path
from typing import Any

import polars as pl

from filmroom.writer import league
from filmroom.writer.build import Inputs, build

FILES = ("league.json", "games.parquet", "snaps.json", "season_weeks.parquet",
         "league_map.json", "receipts.json", "meta.json")  # fmt: skip

# the league read's fields the writer uses (league.parse); everything else is dropped
TEAM_KEYS = ("abbrev", "id", "logo", "logoType", "name", "owners", "primaryOwner",
             "playoffSeed", "points", "record", "roster")  # fmt: skip
ENTRY_KEYS = ("injuryStatus", "lineupSlotId", "playerId", "playerPoolEntry", "status")
PLAYER_KEYS = ("active", "defaultPositionId", "eligibleSlots", "fullName", "id", "injured",
               "injuryStatus", "proTeamId", "stats")  # fmt: skip
SETTINGS_KEYS = ("name", "rosterSettings", "scheduleSettings", "scoringSettings", "size")
SIDE_KEYS = ("teamId", "totalPoints", "totalProjectedPoints")  # a matchup's sides, no rosters


# ---------- JSON with datetimes ----------


def _enc(x: Any) -> Any:
    if isinstance(x, datetime):
        return {"$dt": x.isoformat()}
    if isinstance(x, dict):
        return {k: _enc(v) for k, v in x.items()}
    if isinstance(x, (list, tuple)):
        return [_enc(v) for v in x]
    return x


def _dec(x: Any) -> Any:
    if isinstance(x, dict):
        if set(x) == {"$dt"}:
            return datetime.fromisoformat(x["$dt"])
        return {k: _dec(v) for k, v in x.items()}
    if isinstance(x, list):
        return [_dec(v) for v in x]
    return x


def write_json(path: Path, obj: Any) -> None:
    path.write_text(json.dumps(_enc(obj), ensure_ascii=False, indent=1, sort_keys=True) + "\n")


def read_json(path: Path) -> Any:
    return _dec(json.loads(path.read_text()))


# ---------- the scrub ----------


def fake_member(team_id: int) -> str:
    return f"{{00000000-0000-4000-8000-{team_id:012d}}}"


def scrub(body: dict[str, Any], week: int) -> dict[str, Any]:
    """ESPN's league read with only the fields the writer reads. The league ID becomes 0;
    each member becomes "Manager <team id>" with a made-up ID, owners mapped to match, and each
    team "Team <id>" (a team's name can carry a person's); uploaded logos are dropped and player
    stats keep this week's entries only. Abbreviations, stock logos, players and NFL data stay."""
    owner_of = {}
    for t in body["teams"]:
        o = t.get("primaryOwner") or (t.get("owners") or [None])[0]
        if o:
            owner_of[o] = t["id"]
    fake = {m: fake_member(tid) for m, tid in owner_of.items()}
    members = []
    for m in body.get("members", []):
        tid = owner_of.get(m["id"])
        if tid is None:
            continue  # a member with no team: not needed, not kept
        members.append({"id": fake[m["id"]], "firstName": "Manager", "lastName": str(tid),
                        "displayName": f"manager{tid}"})  # fmt: skip
    teams = []
    for t in body["teams"]:
        t2 = {k: t[k] for k in TEAM_KEYS if k in t}
        t2["name"] = f"Team {t['id']}"
        t2["owners"] = [fake[o] for o in t.get("owners") or [] if o in fake]
        if t.get("primaryOwner") in fake:
            t2["primaryOwner"] = fake[t["primaryOwner"]]
        if t.get("logoType") == "CUSTOM_UPLOAD":
            t2["logo"] = None  # an uploaded picture: the writer draws a monogram anyway
        entries = []
        for e in (t.get("roster") or {}).get("entries", []):
            e2 = {k: e[k] for k in ENTRY_KEYS if k in e}
            ppe = e.get("playerPoolEntry") or {}
            p = ppe.get("player") or {}
            p2 = {k: p[k] for k in PLAYER_KEYS if k in p}
            p2["stats"] = [s for s in p.get("stats") or [] if s.get("scoringPeriodId") == week]
            e2["playerPoolEntry"] = {"id": ppe.get("id"), "player": p2}
            entries.append(e2)
        t2["roster"] = {"entries": entries}
        teams.append(t2)
    settings = {k: body["settings"][k] for k in SETTINGS_KEYS if k in body.get("settings", {})}
    return {
        "id": 0,
        "seasonId": body.get("seasonId"),
        "scoringPeriodId": body.get("scoringPeriodId"),
        "settings": settings,
        "schedule": [
            {
                "id": m.get("id"),
                "matchupPeriodId": m["matchupPeriodId"],
                "winner": m.get("winner"),
                **{
                    side: {k: m[side][k] for k in SIDE_KEYS if k in m[side]}
                    for side in ("home", "away")
                    if side in m
                },
            }
            for m in body.get("schedule", [])
        ],  # fmt: skip
        "teams": teams,
        "members": members,
    }


# ---------- save, load, build ----------


def save(folder: Path, *, body: dict[str, Any], games: pl.DataFrame,
         snaps: list[tuple[datetime, list]], season_weeks: pl.DataFrame | None,
         league_map: dict[str, Any] | None, receipts: dict[str, Any] | None,
         meta: dict[str, Any]) -> None:  # fmt: skip
    folder.mkdir(parents=True, exist_ok=True)
    write_json(folder / "league.json", body)
    games.write_parquet(folder / "games.parquet")
    write_json(folder / "snaps.json", [[t, events] for t, events in snaps])
    if season_weeks is not None:
        season_weeks.write_parquet(folder / "season_weeks.parquet")
    write_json(folder / "league_map.json", league_map)
    write_json(folder / "receipts.json", receipts)
    write_json(folder / "meta.json", meta)


def load(folder: Path) -> Inputs:
    """The replay as ``build``'s inputs, the league read parsed as the server parses it."""
    meta = read_json(folder / "meta.json")
    body = read_json(folder / "league.json")
    lg = league.parse(body, meta["season"], meta["week"])
    sw = folder / "season_weeks.parquet"
    return Inputs(
        league=lg,
        me=meta["me"],
        games=pl.read_parquet(folder / "games.parquet"),
        now=meta["now"],
        snaps=[(t, events) for t, events in read_json(folder / "snaps.json")],
        season_weeks=pl.read_parquet(sw) if sw.exists() else None,
        league_map=read_json(folder / "league_map.json"),
        receipts=read_json(folder / "receipts.json"),
    )


def build_week(folder: Path) -> dict[str, Any]:
    """The week the server would have written at the replay's moment."""
    return build(load(folder))


__all__ = ["FILES", "build_week", "fake_member", "load", "read_json", "save", "scrub", "write_json"]
