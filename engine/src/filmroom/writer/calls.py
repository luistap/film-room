"""This Week's clips for one team: close start/sit pairs and questionable players.

Decided Nov 23 (Luis): calls only for the user's own team, and only same-position pairs
(the pairs the frozen rule was tested on). A pair is a starter and a bench player at the
same position, both projected 5+ by ESPN and under 3 points apart. Its number for each
player is the frozen rule's (``rule``), read at the pair's lock. No agreement threshold
yet (*X* is *calibrate* in DESIGN.md), so every pair gets a pick.

Once a pair's lock passes, its call is the one the writer showed last before the lock:
``freeze`` takes it from the earlier payloads this week, so news after the lock never
changes a call. Only its state and, once both games are over, its result move.
"""

from __future__ import annotations

from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any
from zoneinfo import ZoneInfo

from filmroom.writer import rule
from filmroom.writer.league import BENCH, SLOT_ORDER
from filmroom.writer.rule import Reading

CENTRAL = ZoneInfo("America/Chicago")
GAME_LENGTH = timedelta(hours=4)  # kickoff to final, with room for overtime (2.8-3.4 h seen)
FINAL_REPORT_HOUR_ET = 16  # the final injury report, two days before the game, 4 PM ET
EASTERN = ZoneInfo("America/New_York")

# What each input is called on a clip, and the page its row opens.
NAMES = {
    "q_tag": "Health",
    "fp_gap": "FantasyPros consensus",
    "implied": "Game line",
    "fc_wind": "Wind",
    "rz_pg": "Red-zone use",
}
KEYS = {
    "q_tag": "q_tag",
    "fp_gap": "fp_gap",
    "implied": "implied",
    "spread": "implied",
    "opp_implied": "implied",
    "fc_wind": "weather",
    "rz_pg": "red_zone",
}
PAGES = {"implied": "game_line", "weather": "game"}


@dataclass(frozen=True)
class Side:
    """One player in a call, with everything the rule reads for him."""

    pid: str
    player: dict[str, Any]
    game: dict[str, Any] | None
    readings: Mapping[str, Reading]

    @property
    def kickoff(self) -> datetime:
        return parse_z(self.game["kickoff"])  # type: ignore[index]

    @property
    def lock(self) -> datetime:
        return self.kickoff - timedelta(hours=1)


def parse_z(s: str) -> datetime:
    return datetime.fromisoformat(s.replace("Z", "+00:00"))


def z(t: datetime) -> str:
    return t.astimezone(ZoneInfo("UTC")).strftime("%Y-%m-%dT%H:%M:%SZ")


def r2(x: float) -> float:
    return round(x + 0.0, 2)


def ct(t: datetime, fmt: str = "%a %-I:%M%p") -> str:
    """Central time as the app labels it (Sun 12:00p)."""
    return t.astimezone(CENTRAL).strftime(fmt).replace("AM", "a").replace("PM", "p")


# ---------- the rule on one player ----------


def score(side: Side, lock: datetime) -> tuple[float, dict[str, tuple[float, str]]]:
    """ESPN's projection plus each input's nudge at ``lock``; the nudges by input."""
    pos = side.player["position"]
    nudges = {}
    for f in rule.inputs(pos):
        fb_name = rule.fallback_of(f)
        fb = side.readings.get(fb_name) if fb_name else None
        nudges[f] = rule.nudge(pos, f, side.readings.get(f, rule.UNKNOWN), fb, lock)
    base = side.player["projection"]["espn"]
    return base + sum(n for n, _ in nudges.values()), nudges


# ---------- signals ----------


def _team_line(side: Side, key: str) -> float | None:
    r = side.readings.get(key)
    return None if r is None else r.value


def _q_words(s: Side) -> str:
    """A tagged player's Health words, with his own position's weight. A tag ESPN cleared at
    inactives (q_tag_status) is said as both: the final report's Q and today's status."""
    w = rule.weight(s.player["position"], "q_tag")
    off = abs((1 - w["mean"]) * w["weight"])
    name, now = s.player["short_name"], s.player["status"]
    if now == "questionable":
        return f"{name} questionable: the rule takes {off:.1f} off"
    return (
        f"{name} questionable on the final report, {now.replace('_', ' ')} today: the rule "
        f"still takes {off:.1f} off, as the test did"
    )


def _signal_reason(f: str, a: Side, b: Side, na: tuple, nb: tuple, lock: datetime) -> str:
    sa, sb = a.player["short_name"], b.player["short_name"]
    if f == "q_tag":
        tagged = [s for s in (a, b) if s.readings.get("q_tag", rule.UNKNOWN).value == 1.0]
        late = [s for s, n in ((a, na), (b, nb)) if n[1] == "none"]
        if late:
            names = " and ".join(s.player["short_name"] for s in late)
            return f"{names}'s final report comes after this lock, so it doesn't count yet."
        if not tagged:
            return "Neither is tagged."
        return "; ".join(_q_words(s) for s in tagged) + "."
    if f == "fp_gap":
        if na[1] == "none" and nb[1] == "none":
            if lock.astimezone(EASTERN).weekday() != 6:
                return "Not used: the consensus is read Sunday, after this lock."
            return "Not out yet: read Sunday before the lock."
        return (
            f"The experts' ranks, in ESPN's points, move {sa} {na[0]:+.1f} and {sb} {nb[0]:+.1f}."
        )
    if f in ("implied", "opp_implied"):
        parts = []
        for s, n in ((a, na), (b, nb)):
            key = "implied" if f == "implied" else "opp_implied"
            v = _team_line(s, key) if n[1] == "own" else _team_line(s, f"{key}_open")
            if v is None:
                # no opening snapshot yet, or none for this account (Nov 30): his own line
                # counts at his own lock
                later = " (his game locks later)" if n[1] == "none" and s.lock > lock else ""
                parts.append(f"{s.player['short_name']}: no line counted yet{later}")
                continue
            whose = s.player["nfl_team"] if f == "implied" else "their opponent"
            note = " (opening line; his game locks later)" if n[1] == "fallback" else ""
            parts.append(f"{whose} expected to score {v:.1f}{note}")
        return "; ".join(parts) + "."
    if f == "fc_wind":
        parts = []
        for s, n in ((a, na), (b, nb)):
            r = s.readings.get("fc_wind")
            if n[1] == "none" and r is not None and r.value is not None:
                parts.append(f"{s.player['short_name']}: forecast not in the call until a day out")
            else:
                parts.append(f"{s.player['short_name']}: {_wind_words(s, r)}")
        return "; ".join(parts) + "."
    if f == "rz_pg":
        parts = []
        for s in (a, b):
            r = s.readings.get("rz_pg")
            v = None if r is None else r.value
            label = "not loaded" if v is None else f"{v:.1f} red-zone chances a game"
            parts.append(f"{s.player['short_name']}: {label}")
        return "; ".join(parts) + "."
    return ""


def _evidence(positions: tuple[str, ...], f: str) -> str:
    """The input's frozen weight; each position's when the pair crosses positions."""
    unit = {
        "q_tag": "for a Q tag",
        "fp_gap": "a point of gap",
        "implied": "a point of total",
        "opp_implied": "a point of their total",
        "fc_wind": "a mph",
        "rz_pg": "a chance a game",
    }.get(f, "a unit")
    if len(set(positions)) == 1:
        each = f"{rule.weight(positions[0], f)['weight']:+.2f}"
    else:
        each = ", ".join(f"{p} {rule.weight(p, f)['weight']:+.2f}" for p in positions)
    return f"{each} {unit} · fit 2018-2024, frozen Nov 23"


def signals(a: Side, b: Side, lock: datetime, na: dict, nb: dict) -> list[dict[str, Any]]:
    """The call's rows: every input the rule has at the position (in-call), then the game
    line and weather as context where the rule doesn't use them. In a cross-position pair
    (two of RB/WR/TE, which share their inputs) each side's nudge is his own position's."""
    pos = a.player["position"]
    positions = (pos, b.player["position"])
    at = pos if positions[0] == positions[1] else " or ".join(positions)
    out = []
    seen: set[str] = set()
    for f in rule.inputs(pos):
        key = KEYS[f]
        if key in seen:
            continue
        seen.add(key)
        group = [g for g in rule.inputs(pos) if KEYS[g] == key]  # implied + spread together
        pa = sum(na[g][0] for g in group)
        pb = sum(nb[g][0] for g in group)
        unknown = all(na[g][1] == "none" and nb[g][1] == "none" for g in group)
        main = "opp_implied" if "opp_implied" in group else group[0]
        out.append(
            {
                "key": key,
                "name": NAMES.get(main, NAMES.get(key, key)),
                "tag": "in_call",
                "points": None if unknown else r2(pa - pb),
                "reason": _signal_reason(main, a, b, na[main], nb[main], lock),
                "evidence": _evidence(positions, main),
                "page": PAGES.get(key),
            }
        )
    if "implied" not in seen and a.game and b.game:
        ia, ib = _team_line(a, "implied"), _team_line(b, "implied")
        if ia is not None and ib is not None:
            out.append(
                {
                    "key": "implied",
                    "name": "Game line",
                    "tag": "context",
                    "points": None,
                    "reason": f"{a.player['nfl_team']} expected to score {ia:.1f}, "
                    f"{b.player['nfl_team']} {ib:.1f}.",
                    "evidence": f"Tested: no gain over ESPN at {at} (2022-24)",
                    "page": "game_line",
                }
            )
    if "weather" not in seen:
        winds = [(s, s.readings.get("fc_wind")) for s in (a, b)]
        if any(r is not None and r.value for _, r in winds):
            parts = [f"{s.player['short_name']}: {_wind_words(s, r)}" for s, r in winds]
            out.append(
                {
                    "key": "weather",
                    "name": "Weather",
                    "tag": "context",
                    "points": None,
                    "reason": "; ".join(parts) + ".",
                    "evidence": f"Open-Meteo; wind isn't in the rule at {at}",
                    "page": "game",
                }
            )
    return out


def _wind_words(s: Side, r: Reading | None) -> str:
    roof = (s.game or {}).get("roof")
    if r is not None and r.value:
        return f"{r.value:.0f} mph forecast"
    if roof in ("dome", "closed"):
        return "under a roof"
    if roof == "retractable":
        return "roof not announced yet"
    return "no forecast yet"


# ---------- the calls ----------


# Positions the FLEX takes. Cross-position calls are made only among these: the frozen rule
# passed its cross-position test on RB/WR/TE pairs (DESIGN.md, Platform, Dec 9).
FLEX_POSITIONS = ("RB", "WR", "TE")


def close_pairs(lineup: list[dict[str, str]], players: Mapping[str, dict]) -> list[tuple[str, str]]:
    """(starter, bench player), both projected 5+, under 3 apart: at the same position, or
    at two of RB/WR/TE when the FLEX makes the swap legal (the starter is in the FLEX, or a
    FLEX starter plays the starter's position and can slide into his slot)."""

    def proj(pid: str) -> float | None:
        return players[pid]["projection"]["espn"]

    starters = [s for s in lineup if s["slot"] not in BENCH]
    bench = [s for s in lineup if s["slot"] == "BE"]
    in_flex = {players[s["player"]]["position"] for s in starters if s["slot"] == "FLEX"}

    def legal(s: dict[str, str], ps: dict, pb: dict) -> bool:
        if ps["position"] == pb["position"]:
            return True
        if not {ps["position"], pb["position"]} <= set(FLEX_POSITIONS):
            return False
        return s["slot"] == "FLEX" or ps["position"] in in_flex

    out = []
    for s in starters:
        for b in bench:
            ps, pb = players[s["player"]], players[b["player"]]
            if not legal(s, ps, pb) or ps["game"] is None or pb["game"] is None:
                continue
            a_, b_ = proj(s["player"]), proj(b["player"])
            if a_ is None or b_ is None or min(a_, b_) < rule.MIN_PROJ:
                continue
            if abs(a_ - b_) < rule.MAX_GAP:
                out.append((s["player"], b["player"]))
    return out


def call_id(week: int, kind: str, pids: list[str], position: str) -> str:
    tail = "-".join(sorted(pids, key=int))
    return f"w{week}-{kind if kind == 'health' else position.lower().replace('/', '')}-{tail}"


def _named(s: Side, a: Side, b: Side) -> str:
    """His name, after his position when the pair crosses positions (over WR Jameson
    Williams)."""
    cross = a.player["position"] != b.player["position"]
    return f"{s.player['position']} {s.player['name']}" if cross else s.player["name"]


def start_sit(week: int, slot: str, a: Side, b: Side) -> dict[str, Any]:
    lock = min(a.lock, b.lock)
    sa, na = score(a, lock)
    sb, nb = score(b, lock)
    pick, other = (a, b) if sa >= sb else (b, a)
    return {
        "id": call_id(week, "start_sit", [a.pid, b.pid], a.player["position"]),
        "kind": "start_sit",
        "slot": slot,
        "position": a.player["position"],
        "players": [a.pid, b.pid],
        "lock": z(lock),
        "state": "call",
        "summary": f"over {_named(other, a, b)}",
        "espn": [a.player["projection"]["espn"], b.player["projection"]["espn"]],
        "film_room": [r2(sa), r2(sb)],
        "pick": pick.pid,
        "edge": r2(abs(sa - sb)),
        "settle": None,
        "signals": signals(a, b, lock, na, nb),
        "result": None,
    }


def final_report_at(kickoff: datetime) -> datetime:
    """The final injury report: 4 PM ET two days before the game (Friday for Sunday)."""
    day = (kickoff.astimezone(EASTERN) - timedelta(days=2)).date()
    return datetime(day.year, day.month, day.day, FINAL_REPORT_HOUR_ET, tzinfo=EASTERN)


def q_tag_status(
    pid: str,
    status_now: str,
    kickoff: datetime,
    prior: Sequence[tuple[datetime, Mapping[str, Any]]],
    now: datetime,
) -> str:
    """ESPN's status as the Q tag reads it. The rule was fit on the final injury report's
    Questionable, which ESPN shows until inactives (kickoff - 90 min); there it clears the
    tag of a player who is active. So from inactives on, the status is the one in the last
    payload kept between the final report and inactives (``prior``: this week's earlier
    payloads), or the status now when there is none (Dec 9, Luis: ESPN before inactives)."""
    cut = kickoff - rule.INACTIVES_BEFORE
    if now < cut:
        return status_now
    start = final_report_at(kickoff)
    kept = [(at, p) for at, p in prior if start <= at < cut and pid in p["players"]]
    if not kept:
        return status_now
    return max(kept, key=lambda x: x[0])[1]["players"][pid]["status"]


def health(week: int, slot: str, s: Side) -> dict[str, Any]:
    lock = s.lock
    total, nudges = score(s, lock)
    pos = s.player["position"]
    sig = []
    if "q_tag" in nudges:
        n, _ = nudges["q_tag"]
        w = rule.weight(pos, "q_tag")
        sig.append(
            {
                "key": "q_tag",
                "name": "Questionable",
                "tag": "in_call",
                "points": r2(n),
                "reason": f"The rule takes {abs((1 - w['mean']) * w['weight']):.1f} off a "
                f"questionable {pos}'s ESPN projection.",
                "evidence": _evidence((pos,), "q_tag"),
                "page": "injury" if "report" in s.player else None,
            }
        )
    report = final_report_at(s.kickoff)
    inactives = s.kickoff - rule.INACTIVES_BEFORE
    return {
        "id": call_id(week, "health", [s.pid], pos),
        "kind": "health",
        "slot": slot,
        "position": pos,
        "players": [s.pid],
        "lock": z(lock),
        "state": "questionable",
        "summary": f"Questionable · plays {ct(s.kickoff)} CT",
        "espn": [s.player["projection"]["espn"]],
        "film_room": [r2(total)],
        "pick": None,
        "edge": None,
        "settle": f"His final report comes {ct(report, '%a %-I:%M%p')} CT; "
        f"inactives {ct(inactives)} CT.",
        "signals": sig,
        "result": None,
    }


def make(
    week: int,
    lineup: list[dict[str, str]],
    players: Mapping[str, dict[str, Any]],
    side: Callable[[str], Side],
) -> list[dict[str, Any]]:
    """Every call for the lineup as of now, in display order (lock, then slot)."""
    slot_of = {s["player"]: s["slot"] for s in lineup}
    out = [start_sit(week, slot_of[a], side(a), side(b)) for a, b in close_pairs(lineup, players)]
    for s in lineup:
        p = players[s["player"]]
        if s["slot"] == "IR" or p["status"] != "questionable" or p["game"] is None:
            continue
        proj = p["projection"]["espn"]
        if s["slot"] == "BE" and (proj is None or proj < rule.MIN_PROJ):
            continue
        if proj is None:
            continue
        out.append(health(week, s["slot"], side(s["player"])))
    return order(out)


def order(calls: list[dict[str, Any]]) -> list[dict[str, Any]]:
    def key(c: dict[str, Any]) -> tuple:
        slot = SLOT_ORDER.index(c["slot"]) if c["slot"] in SLOT_ORDER else 99
        return (c["lock"], c["kind"] != "start_sit", slot, c["id"])

    return sorted(calls, key=key)


# ---------- after the lock ----------


def freeze(
    calls: list[dict[str, Any]],
    prior: list[tuple[datetime, dict[str, Any]]],
    now: datetime,
) -> tuple[list[dict[str, Any]], list[str]]:
    """Calls whose lock has passed are replaced by the last ones shown before their lock
    (``prior``: this week's earlier payloads, oldest first). Calls shown then that are
    gone now (a lineup change after the lock) are kept. Returns the calls and the ids of
    passed calls no earlier payload had (made after their lock)."""
    open_calls = [c for c in calls if parse_z(c["lock"]) > now]
    locks = sorted(
        {c["lock"] for c in calls if parse_z(c["lock"]) <= now}
        | {c["lock"] for _, p in prior for c in p["calls"] if parse_z(c["lock"]) <= now}
    )
    frozen, late = [], []
    for lk in locks:
        t = parse_z(lk)
        before = [p for at, p in prior if at < t]
        if before:
            frozen += [c for c in before[-1]["calls"] if c["lock"] == lk]
        else:
            made = [c for c in calls if c["lock"] == lk]
            frozen += made
            late += [c["id"] for c in made]
    return order(open_calls + frozen), late


def settle(
    calls: list[dict[str, Any]],
    players: Mapping[str, dict],
    games: Mapping[str, dict],
    now: datetime,
) -> list[dict[str, Any]]:
    """State and result from the clock and ESPN's points: live from the first kickoff,
    final once every game in the call is over (``GAME_LENGTH`` after kickoff)."""
    out = []
    for c in calls:
        c = dict(c)
        kicks = []
        for pid in c["players"]:
            g = games.get(players.get(pid, {}).get("game") or "")
            if g:
                kicks.append(parse_z(g["kickoff"]))
        if kicks and now >= min(kicks):
            done = now >= max(kicks) + GAME_LENGTH
            c["state"] = "final" if done else "live"
            if done and c["kind"] == "start_sit":
                pts = [players.get(p, {}).get("score") for p in c["players"]]
                if None not in pts:
                    a, b = pts
                    right = None
                    if c["pick"] is not None and a != b:
                        mine = a if c["pick"] == c["players"][0] else b
                        right = mine == max(a, b)
                    c["result"] = {"points": pts, "right": right, "margin": r2(abs(a - b))}
        out.append(c)
    return out


__all__ = [
    "Side",
    "close_pairs",
    "final_report_at",
    "freeze",
    "make",
    "order",
    "score",
    "settle",
    "signals",
]
