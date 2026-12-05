"""The Caleb Williams example (Luis, Dec 4; the final deck's page 9): the frozen formula applied to
his 2026 week 12 game, factor by factor.

    cd engine && uv run python ../docs/slides/figures/caleb_example.py \
        > ../docs/slides/figures/caleb_example.txt

The inputs are read the way the held-out test read them (`filmroom backtest endpoint confirm`):
- ESPN's projection and actual points from ESPN's default PPR league;
- the nflverse closing line, Open-Meteo's forecast (a dome counts as 0 mph), red-zone plays a
  game from nflverse play-by-play, the NFL's final injury report;
- each input counts only if it was known by the lock, an hour before kickoff.
The weights and averages are the frozen rule's, from docs/preregistration/endpoint-2025.json.
It reads the gitignored data/ store, which `uv run filmroom nflverse pull` and `uv run filmroom
espn defaults pull` rebuild (README, "What the repository can't rerun"). Week 12 needs nflverse's
weekly rosters through week 12 (pulled Dec 5 with `--seasons 2026`). NFL data only.
"""

from __future__ import annotations

import json
from pathlib import Path

import polars as pl

from filmroom import cli, nflverse
from filmroom.backtest import explore
from filmroom.espn.defaults import stored_player_weeks

PRE = Path(__file__).resolve().parents[3] / "docs/preregistration/endpoint-2025.json"
CALEB = "4431611"  # ESPN's player ID for Caleb Williams
SEASON, WEEK = 2026, 12


def main() -> None:
    rule = json.loads(PRE.read_text())["rule"]["QB"]
    store = cli.nflverse_store()
    games = nflverse.games(store)
    pw = stored_player_weeks(cli.defaults_store(), games)
    pf, _ = explore.player_frame(
        pw, nflverse.load(store, "rosters_weekly", [SEASON]), games, [SEASON], held_out=True
    )
    df = cli.with_line_inputs(cli.with_fp_inputs(cli.endpoint_frame(pf, [SEASON])))
    (r,) = df.filter(
        (pl.col("espn_id").cast(pl.Utf8) == CALEB) & (pl.col("week") == WEEK)
    ).iter_rows(named=True)
    print(f"{SEASON} week {WEEK}: {r['team']} at {r['opponent']}, kickoff {r['kickoff']}", end="")
    print(f", lock {r['lock']}")
    print(f"ESPN projection {r['projected']:.2f}, actual {r['actual']:.2f}")
    total = 0.0
    for factor, w in rule.items():
        x, at = r[factor], r.get(f"{factor}_at")
        known = x is not None and at is not None and at <= r["lock"]  # as the confirm run
        nudge = (x - w["mean"]) * w["weight"] if known else 0.0
        total += nudge
        print(
            f"  {factor:8} this week {x!s:>8}  known by the lock {known!s:5}  "
            f"weight {w['weight']:+.3f} x (this week - {w['mean']:.4f}) = {nudge:+.2f}"
        )
    film_room = r["projected"] + total
    print(f"total {total:+.2f}; Film Room {r['projected']:.2f} {total:+.2f} = {film_room:.2f}")
    espn_miss, film_room_miss = abs(r["actual"] - r["projected"]), abs(r["actual"] - film_room)
    print(f"missed by: ESPN {espn_miss:.1f}, Film Room {film_room_miss:.1f}")


if __name__ == "__main__":
    main()
