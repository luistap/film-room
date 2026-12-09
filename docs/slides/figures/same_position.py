"""Decision 1's evidence (Luis, Dec 4): in week 12, how many close start/sit choices in Luis's
two live leagues were same-position, and so got a call, and how many were cross-position
swaps that the FLEX makes legal, which get none.

    cd engine && with-secrets ../secrets/supabase.env -- \
        uv run python ../docs/slides/figures/same_position.py \
        > ../docs/slides/figures/same_position.txt

It reads each league's final week 12 row from Supabase (`week_payloads`, last written Dec 1,
05:00 UTC, after Monday night's game).
- Same-position pairs are counted by the live server's own `calls.close_pairs`.
- A cross-position pair uses the same thresholds: both players projected 5+ by ESPN and under
  3 points apart, both with a game. It counts when the FLEX makes the swap legal: the starter is
  in the FLEX, or a FLEX starter plays his position and can move into his slot.
Prints counts and NFL players only: no league IDs, league names or managers.
"""

from __future__ import annotations

from filmroom.writer import calls, rule
from filmroom.writer.supabase import Supabase

WEEK, SEASON = 12, 2026
FLEXY = {"RB", "WR", "TE"}


def cross_pairs(lineup: list[dict], players: dict[str, dict]) -> list[str]:
    starters = [e for e in lineup if e["slot"] not in calls.BENCH]
    bench = [e for e in lineup if e["slot"] == "BE"]
    flex_positions = {players[e["player"]]["position"] for e in starters if e["slot"] == "FLEX"}
    out = []
    for s in starters:
        for b in bench:
            a, c = players[s["player"]], players[b["player"]]
            if a["position"] == c["position"] or not {a["position"], c["position"]} <= FLEXY:
                continue
            if a["game"] is None or c["game"] is None:
                continue
            x, y = a["projection"]["espn"], c["projection"]["espn"]
            if x is None or y is None or min(x, y) < rule.MIN_PROJ or abs(x - y) >= rule.MAX_GAP:
                continue
            if s["slot"] == "FLEX" or a["position"] in flex_positions:
                out.append(
                    f"{s['slot']} {a['position']} {a['name']} {x:.2f} vs bench "
                    f"{c['position']} {c['name']} {y:.2f}"
                )
    return out


def main() -> None:
    rows = Supabase()._call(
        "GET",
        "/rest/v1/week_payloads",
        params={"select": "updated_at,payload", "season": f"eq.{SEASON}", "week": f"eq.{WEEK}"},
    )
    rows.sort(key=lambda r: r["payload"]["league"]["name"])  # a stable order; names not printed
    total_same = total_cross = 0
    print(f"Week {WEEK} of {SEASON}, each league's final lineup")
    for i, r in enumerate(rows, 1):
        p = r["payload"]
        players = p["players"]
        if not isinstance(players, dict):
            players = {x["id"]: x for x in players}
        same = [  # since Dec 9 close_pairs also returns cross-position pairs; keep same-position
            (a, b) for a, b in calls.close_pairs(p["lineup"], players)
            if players[a]["position"] == players[b]["position"]
        ]
        cross = cross_pairs(p["lineup"], players)
        total_same, total_cross = total_same + len(same), total_cross + len(cross)
        print(
            f"league {i} (row written {r['updated_at'][:16]} UTC): "
            f"{len(same)} same-position, {len(cross)} cross-position"
        )
        for line in cross:
            print(f"  cross-position: {line}")
    print(
        f"both leagues: {total_same} same-position (called), {total_cross} cross-position "
        f"(no call), {total_same} of {total_same + total_cross}"
    )


if __name__ == "__main__":
    main()
