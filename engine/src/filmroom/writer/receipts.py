"""Receipts: start/sit calls graded on the league's real points (the demo's independent check).

Decided (DESIGN.md, round 9, Nov 14): Receipts lists only the start/sit calls actually made:
same position, one started, one benched; pairs where both started are left out. Each shows
the pick, both scores and right or wrong with the margin. Until Film Room makes calls,
ESPN's projection stands in as the caller.

- **Film Room's calls** are its frozen start/sit calls (``calls.freeze``): the last call the
  writer showed before each lock. A call made after its lock (the writer wasn't running
  before it) isn't a receipt, and neither is a No call.
- **The stand-in**: for the weeks before Film Room's first, the same pairs the writer calls
  (same position, both projected 5+ by ESPN, under 3 apart, a starter and a bench player),
  with ESPN's higher projection as the pick.
- **Made**: in the week's final lineup (ESPN's box score), one of the two started and the
  other sat on the bench. Both started, both benched, one moved to IR, or one off the roster:
  left out, and counted (Film Room's calls only).
- **Right**: the pick outscored the other, in the league's own points from ESPN's box score
  read after Tuesday's stat corrections (``grade_at``). A player who didn't play scored 0.
  Ties are left out (Decided Nov 12).
- **Pending**: a frozen call whose week isn't graded yet, listed while its pair is one
  started and one benched in the lineup as last read.

Pure: the reads (box scores, kept payloads) are done by ``run.receipt_inputs``.
"""

from __future__ import annotations

import copy
from collections.abc import Iterable, Mapping
from datetime import datetime, timedelta
from typing import Any

from filmroom.espn.defaults import PRO_TEAMS
from filmroom.writer import rule
from filmroom.writer.calls import EASTERN, GAME_LENGTH, parse_z, r2, z
from filmroom.writer.league import POSITIONS, SLOT_ORDER, SLOTS, SUFFIXES, headshot

TUESDAY = 1  # datetime.weekday()
GRADE_HOUR_ET = 17  # Tuesday 5 PM ET: after the day's stat corrections (an assumption)
ACTUAL, PROJECTED = 0, 1  # statSourceId
SINGLE_WEEK = 1  # statSplitTypeId
LEFT_OUT = ("both_started", "both_benched", "injured_reserve", "off_roster", "tie")


def grade_at(last_kickoff: datetime) -> datetime:
    """When a week is graded: the first Tuesday 5 PM ET after its last game is over."""
    over = last_kickoff + GAME_LENGTH
    day = over.astimezone(EASTERN).date()
    while True:
        t = datetime(day.year, day.month, day.day, GRADE_HOUR_ET, tzinfo=EASTERN)
        if day.weekday() == TUESDAY and t > over:
            return t
        day += timedelta(days=1)


def first_live_week(week_kickoffs: Mapping[int, datetime], frozen_at: datetime,
                    kept: Iterable[int], week: int) -> int:  # fmt: skip
    """Film Room's first week of calls for a member: the first week that starts after the rule
    was frozen, and no earlier than the first week the writer kept a payload for them (the
    week in play if none yet). Earlier weeks get the stand-in."""
    after = [w for w, k in sorted(week_kickoffs.items()) if k > frozen_at]
    first_rule = after[0] if after else week
    first_kept = min([*kept, week])
    return max(first_rule, first_kept)


# ---------- the box score ----------


def _last_name(name: str) -> str:
    return next((w for w in reversed(name.split()) if w not in SUFFIXES), name)


def box_rows(body: Mapping[str, Any], week: int, team: str) -> dict[str, dict[str, Any]]:
    """One team's players in an ESPN box score (``mBoxscore`` for ``week``), by id: name,
    short name, position, slot, ESPN's projection and points (0 when he didn't play)."""
    rows: dict[str, dict[str, Any]] = {}
    for m in body.get("schedule", []):
        for side in ("home", "away"):
            t = m.get(side) or {}
            roster = t.get("rosterForCurrentScoringPeriod")
            if not roster or str(t.get("teamId")) != team:
                continue
            for e in roster.get("entries", []):
                p = e["playerPoolEntry"]["player"]
                pos, slot = POSITIONS.get(p.get("defaultPositionId")), SLOTS.get(e["lineupSlotId"])
                if pos is None or slot is None:
                    continue
                got = {
                    s.get("statSourceId"): s.get("appliedTotal")
                    for s in p.get("stats", [])
                    if s.get("scoringPeriodId") == week and s.get("statSplitTypeId") == SINGLE_WEEK
                }
                pid = str(p["id"])
                nfl = PRO_TEAMS.get(p.get("proTeamId"), "FA")
                rows[pid] = {
                    "id": pid,
                    "name": p["fullName"],
                    "position": pos,
                    "slot": slot,
                    "headshot": headshot(pid, pos, nfl),
                    "projected": None if got.get(PROJECTED) is None else r2(got[PROJECTED]),
                    "points": r2(got.get(ACTUAL) or 0.0),
                }
    lasts = [_last_name(r["name"]) for r in rows.values()]
    for r in rows.values():
        if r["position"] == "D/ST":
            r["short_name"] = r["name"].replace(" D/ST", "")
        else:
            ln = _last_name(r["name"])
            r["short_name"] = r["name"].split()[0] if lasts.count(ln) > 1 else ln
    return rows


def started(slot: str | None) -> bool:
    return slot is not None and slot not in ("BE", "IR")


# ---------- receipts ----------


def _side(p: Mapping[str, Any], called: float | None, espn: float | None,
          points: float | None) -> dict[str, Any]:  # fmt: skip
    side = {
        "id": p["id"],
        "name": p["name"],
        "short_name": p["short_name"],
        "headshot": p.get("headshot"),
        "called": called,
        "espn": espn,
        "points": points,
    }
    if p.get("position"):  # optional; a cross-position call's two sides differ (RB over WR)
        side["position"] = p["position"]
    return side


def _order(r: dict[str, Any]) -> tuple:
    pos = SLOT_ORDER.index(r["position"]) if r["position"] in SLOT_ORDER else 99
    return (-r["week"], r["lock"] or "", pos, r["id"])


def stand_in(week: int, rows: Mapping[str, dict[str, Any]], graded_at: datetime) -> list[dict]:
    """ESPN's projection as the caller on the week's close pairs that were made."""
    out = []
    starters = [r for r in rows.values() if started(r["slot"])]
    bench = [r for r in rows.values() if r["slot"] == "BE"]
    for s in starters:
        for b in bench:
            if s["position"] != b["position"]:
                continue
            ps, pb = s["projected"], b["projected"]
            if ps is None or pb is None or min(ps, pb) < rule.MIN_PROJ:
                continue
            if abs(ps - pb) >= rule.MAX_GAP or ps == pb or s["points"] == b["points"]:
                continue  # not close; ESPN has no pick; a tie
            pick, other = (s, b) if ps > pb else (b, s)
            ids = sorted((s["id"], b["id"]), key=int)
            margin = r2(pick["points"] - other["points"])
            out.append({
                "id": f"espn-w{week}-{s['position'].lower().replace('/', '')}-{'-'.join(ids)}",
                "week": week,
                "caller": "espn",
                "position": s["position"],
                "lock": None,
                "pick": _side(pick, pick["projected"], pick["projected"], pick["points"]),
                "other": _side(other, other["projected"], other["projected"], other["points"]),
                "state": "graded",
                "right": margin > 0,
                "margin": margin,
                "you_started": "pick" if pick is s else "other",
                "espn_agreed": None,
                "grade_at": z(graded_at),
            })  # fmt: skip
    return sorted(out, key=_order)


def film_room_calls(last: Mapping[str, Any], first_kept: datetime) -> list[dict[str, Any]]:
    """A finished week's frozen start/sit calls with a pick, from the last payload kept that
    week: those whose lock came after the week's first kept payload (``calls.freeze`` took
    them from a payload written before the lock; the rest were made after it)."""
    return [
        c
        for c in last["calls"]
        if c["kind"] == "start_sit" and c["pick"] is not None and parse_z(c["lock"]) > first_kept
    ]


def _call_sides(c: Mapping[str, Any]) -> tuple[int, int, bool | None]:
    """(pick index, other index, whether ESPN's projection picked the same)."""
    i = c["players"].index(c["pick"])
    j = 1 - i
    ea, eb = c["espn"][i], c["espn"][j]
    agreed = None if ea is None or eb is None or ea == eb else ea > eb
    return i, j, agreed


def grade_call(c: Mapping[str, Any], players: Mapping[str, dict], week: int,
               rows: Mapping[str, dict[str, Any]], graded_at: datetime
               ) -> tuple[dict[str, Any] | None, str | None]:  # fmt: skip
    """A frozen call graded on the box score: (receipt, None) or (None, why it's left out)."""
    i, j, agreed = _call_sides(c)
    pick, other = c["players"][i], c["players"][j]
    if pick not in rows or other not in rows:
        return None, "off_roster"
    a, b = rows[pick], rows[other]
    if started(a["slot"]) and started(b["slot"]):
        return None, "both_started"
    if "IR" in (a["slot"], b["slot"]):
        return None, "injured_reserve"
    if not started(a["slot"]) and not started(b["slot"]):
        return None, "both_benched"
    if a["points"] == b["points"]:
        return None, "tie"
    margin = r2(a["points"] - b["points"])
    p, o = players.get(pick, a), players.get(other, b)
    return {
        "id": c["id"],
        "week": week,
        "caller": "film_room",
        "position": c["position"],
        "lock": c["lock"],
        "pick": _side(p, c["film_room"][i], c["espn"][i], a["points"]),
        "other": _side(o, c["film_room"][j], c["espn"][j], b["points"]),
        "state": "graded",
        "right": margin > 0,
        "margin": margin,
        "you_started": "pick" if started(a["slot"]) else "other",
        "espn_agreed": agreed,
        "grade_at": z(graded_at),
    }, None


def pending_call(c: Mapping[str, Any], players: Mapping[str, dict], week: int,
                 lineup: list[Mapping[str, str]], when: datetime
                 ) -> dict[str, Any] | None:  # fmt: skip
    """A frozen call not graded yet, while its pair is made in the lineup as last read."""
    i, j, agreed = _call_sides(c)
    pick, other = c["players"][i], c["players"][j]
    slot = {s["player"]: s["slot"] for s in lineup}
    sa, sb = slot.get(pick), slot.get(other)
    if sa is None or sb is None or pick not in players or other not in players:
        return None
    if not ((started(sa) and sb == "BE") or (started(sb) and sa == "BE")):
        return None
    return {
        "id": c["id"],
        "week": week,
        "caller": "film_room",
        "position": c["position"],
        "lock": c["lock"],
        "pick": _side(players[pick], c["film_room"][i], c["espn"][i], None),
        "other": _side(players[other], c["film_room"][j], c["espn"][j], None),
        "state": "pending",
        "right": None,
        "margin": None,
        "you_started": "pick" if started(sa) else "other",
        "espn_agreed": agreed,
        "grade_at": z(when),
    }


def assemble(first_live: int, items: list[dict[str, Any]], left_out: Mapping[str, int]) -> dict:
    """The payload's ``receipts``: newest week first. A player keeps one short name down the
    list: his first name if any week's roster needed it (Jameson, with Javonte on the team)."""
    items = copy.deepcopy(items)
    sides = [s for r in items for s in (r["pick"], r["other"])]
    first_named = {
        s["id"]: s["short_name"]
        for s in sides
        if s["short_name"] != _last_name(s["name"]) and " D/ST" not in s["name"]
    }
    for s in sides:
        s["short_name"] = first_named.get(s["id"], s["short_name"])
    return {
        "first_live_week": first_live,
        "items": sorted(items, key=_order),
        "left_out": {k: int(left_out.get(k, 0)) for k in LEFT_OUT},
    }


__all__ = [
    "LEFT_OUT",
    "assemble",
    "box_rows",
    "film_room_calls",
    "first_live_week",
    "grade_at",
    "grade_call",
    "pending_call",
    "stand_in",
    "started",
]
