"""The WeekPayload contract: what the server writes to public.week_payloads and the app reads.

The schema lives in contract/week_payload.schema.json, shared with the app (FilmRoomKit's
decode tests read the same fixtures in contract/fixtures). ``problems`` is the check the
writer runs before an upsert: the schema, plus that every id the payload refers to exists
in it.
"""

from __future__ import annotations

import json
from functools import cache
from pathlib import Path
from typing import Any

from jsonschema import Draft202012Validator, FormatChecker

from filmroom.config import REPO_ROOT

CONTRACT = REPO_ROOT / "contract"
SCHEMA_PATH = CONTRACT / "week_payload.schema.json"
FIXTURES = CONTRACT / "fixtures"


@cache
def schema() -> dict[str, Any]:
    return json.loads(SCHEMA_PATH.read_text())


def schema_version() -> int:
    return int(schema()["properties"]["schema_version"]["const"])


def fixtures() -> list[Path]:
    return sorted(FIXTURES.glob("*.json"))


def _schema_problems(p: dict[str, Any]) -> list[str]:
    v = Draft202012Validator(schema(), format_checker=FormatChecker())
    return [
        f"{'/'.join(map(str, e.absolute_path)) or '(top)'}: {e.message}" for e in v.iter_errors(p)
    ]


def _reference_problems(p: dict[str, Any]) -> list[str]:
    out: list[str] = []
    teams, players, games = p["teams"], p["players"], p["games"]

    def need(kind: str, table: dict[str, Any], key: str | None, where: str) -> None:
        if key is not None and key not in table:
            out.append(f"{where}: no {kind} {key!r}")

    need("team", teams, p["me"], "me")
    need("team", teams, p["matchup"]["opponent"], "matchup.opponent")
    for k, t in teams.items():
        if t["id"] != k:
            out.append(f"teams.{k}: id is {t['id']!r}")
    for where, slots in (
        ("lineup", p["lineup"]),
        ("matchup.opponent_lineup", p["matchup"]["opponent_lineup"]),
    ):
        for i, s in enumerate(slots):
            need("player", players, s["player"], f"{where}[{i}]")
    for k, pl in players.items():
        if pl["id"] != k:
            out.append(f"players.{k}: id is {pl['id']!r}")
        need("team", teams, pl["fantasy_team"], f"players.{k}.fantasy_team")
        need("game", games, pl["game"], f"players.{k}.game")
    for k, g in games.items():
        if g["id"] != k:
            out.append(f"games.{k}: id is {g['id']!r}")
    for i, c in enumerate(p["calls"]):
        where = f"calls[{i}]"
        for pid in c["players"]:
            need("player", players, pid, f"{where}.players")
        if c["pick"] is not None and c["pick"] not in c["players"]:
            out.append(f"{where}.pick: {c['pick']!r} isn't one of its players")
        for f in ("espn", "film_room"):
            if len(c[f]) != len(c["players"]):
                out.append(f"{where}.{f}: {len(c[f])} values for {len(c['players'])} players")
        if c["kind"] == "start_sit" and len(c["players"]) != 2:
            out.append(f"{where}: a start_sit call needs two players")
        if (c["pick"] is None) != (c["edge"] is None):
            out.append(f"{where}: pick and edge must both be set or both be null")
    lm = p["league_map"]
    for k in lm["spots"]:
        need("team", teams, k, "league_map.spots")
    for k in lm["managers"]:
        need("team", teams, k, "league_map.managers")
    for i, t in enumerate(lm["trades"]):
        for k in t["teams"]:
            need("team", teams, k, f"league_map.trades[{i}]")
    for i, r in enumerate((p.get("receipts") or {}).get("items", [])):
        where = f"receipts.items[{i}]"
        pending = r["state"] == "pending"
        if pending != (r["right"] is None) or pending != (r["margin"] is None):
            out.append(f"{where}: right and margin are null exactly while pending")
        elif not pending and r["right"] != (r["margin"] > 0):
            out.append(f"{where}: right must mean a positive margin")
        if (r["caller"] == "espn") != (r["lock"] is None):
            out.append(f"{where}: only Film Room's calls have a lock")
    return out


def problems(p: dict[str, Any]) -> list[str]:
    """Everything wrong with a payload; empty when it can be written."""
    found = _schema_problems(p)
    return found or _reference_problems(p)


__all__ = ["FIXTURES", "SCHEMA_PATH", "fixtures", "problems", "schema", "schema_version"]
