"""The weekly check on the Q tag's source (Dec 9, Luis).

The writer reads the final injury report's Questionable as ESPN showed it before inactives
(``calls.q_tag_status``). Once nflverse has the week, this compares that tag, for every
player with a game in the kept payloads, against the report itself: nflverse's injuries, the
source the rule was fit on. A difference means ESPN and the report disagreed on a tag the
live calls used. Run by ``filmroom writer q-check`` on the Mac, after ``ops/railway/pull``.
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any

import polars as pl

from filmroom import nflverse
from filmroom.store import RawStore
from filmroom.writer import calls, rule

Kept = list[tuple[datetime, dict[str, Any]]]  # one member's payloads for the week


def tags_read(members: Iterable[Kept]) -> dict[str, tuple[bool, dict[str, Any]]]:
    """Each player's Q tag as the writer read it in the payload frozen for his lock (the
    last one kept before it), by ESPN id, with the player. Only positions whose rule reads
    the tag; a player in several members' payloads is read once."""
    out: dict[str, tuple[bool, dict[str, Any]]] = {}
    for member in members:
        kept = sorted(member, key=lambda x: x[0])
        if not kept:
            continue
        last = kept[-1][1]
        for pid, p in last["players"].items():
            g = last["games"].get(p.get("game") or "")
            if pid in out or g is None or "q_tag" not in rule.inputs(p["position"]):
                continue
            kick = calls.parse_z(g["kickoff"])
            shown = [i for i, (at, _) in enumerate(kept) if at < kick - rule.LOCK_BEFORE]
            if not shown:
                continue
            at, frozen = kept[shown[-1]]
            if pid not in frozen["players"]:
                continue
            status = frozen["players"][pid]["status"]
            tag = calls.q_tag_status(pid, status, kick, kept[: shown[-1]], at)
            out[pid] = (tag == "questionable", p)
    return out


def final_report(nv: RawStore, season: int, week: int) -> dict[str, str | None] | None:
    """ESPN id -> the final report's status (None: not on it) for every player on an NFL
    roster that week, or None while nflverse has no report for the week."""
    inj = nflverse.load(nv, "injuries", [season]).filter(pl.col("week") == week)
    if inj.filter(pl.col("report_status").is_not_null()).is_empty():
        return None
    ros = (
        nflverse.load(nv, "rosters_weekly", [season])
        .filter(pl.col("week") == week)
        .select("gsis_id", espn_id=pl.col("espn_id").cast(pl.String))
        .drop_nulls()
        .unique()
    )
    joined = ros.join(inj.select("gsis_id", "report_status").unique(), on="gsis_id", how="left")
    return {r["espn_id"]: r["report_status"] for r in joined.iter_rows(named=True)}


@dataclass
class Result:
    agree: int = 0
    unmatched: int = 0  # not on nflverse's rosters under this ESPN id
    differ: list[str] = field(default_factory=list)
    calls: list[str] = field(default_factory=list)  # start/sit calls with a side that differs


def compare(
    read: Mapping[str, tuple[bool, dict[str, Any]]],
    report: Mapping[str, str | None],
    last_payloads: Iterable[dict[str, Any]],
) -> Result:
    res = Result()
    off = set()
    for pid, (q, p) in sorted(read.items(), key=lambda x: x[1][1]["name"]):
        if pid not in report:
            res.unmatched += 1
            continue
        if q == (report[pid] == "Questionable"):
            res.agree += 1
            continue
        off.add(pid)
        said = report[pid] or "nothing"
        res.differ.append(f"{p['position']} {p['name']} ({p['nfl_team']}): the writer read "
                          f"{'Q' if q else 'no Q'}, the report says {said}")  # fmt: skip
    seen = set()
    for pay in last_payloads:
        for c in pay["calls"]:
            if c["kind"] != "start_sit" or c["id"] in seen or not off & set(c["players"]):
                continue
            seen.add(c["id"])
            names = " vs ".join(f"{pay['players'][x]['position']} {pay['players'][x]['name']}"
                                for x in c["players"])  # fmt: skip
            res.calls.append(f"{names} (lock {c['lock']})")
    return res
