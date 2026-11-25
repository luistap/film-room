"""The Matchup page's numbers (writer/matchup.py) on small hand-made inputs."""

from __future__ import annotations

import polars as pl
import pytest

from filmroom.writer import matchup as m


def stats(rows: list[tuple[int, str, str, float]], position: str = "WR") -> pl.DataFrame:
    """Weekly stats rows: (week, offense, defense, the offense's WR points that game)."""
    return pl.DataFrame(
        {
            "season": [2026] * len(rows),
            "week": [r[0] for r in rows],
            "season_type": ["REG"] * len(rows),
            "position": [position] * len(rows),
            "team": [r[1] for r in rows],
            "opponent_team": [r[2] for r in rows],
            "fantasy_points_ppr": [r[3] for r in rows],
            "player_id": [f"p{i}" for i in range(len(rows))],
        }
    )


def test_points_allowed_are_against_what_that_offense_usually_scores() -> None:
    # BUF's WRs score 30 and 40 against others, 50 against MIA: 50 - (30 + 40) / 2 = 15
    a = m.allowed(stats([(1, "BUF", "NYJ", 30), (2, "BUF", "NE", 40), (3, "BUF", "MIA", 50)]), "WR")
    got = {r["opponent_team"]: r["diff"] for r in a.iter_rows(named=True)}
    assert got == {"NYJ": 30 - 45, "NE": 40 - 40, "MIA": 50 - 35}


def test_reliability_grows_with_games() -> None:
    assert m.reliability_at(0.0163, 1) == pytest.approx(0.0163)
    assert m.reliability_at(0.0163, 10) == pytest.approx(10 * 0.0163 / (1 + 9 * 0.0163))
    assert m.reliability_at(0.0163, 0) == 0.0
    assert m.t95(9) == 2.262 and m.t95(100) == 1.96


def tables() -> dict:
    cells = {f"{d}_{s}": 0 for d, s in m.CELLS}
    return {
        "season": 2026,
        "week": 12,
        "this": {
            "weeks": list(range(1, 12)),
            "allowed": {
                "WR": {"league": 34.0, "teams": {"TEN": [10.0, 12.0, 14.0], "MIA": [-2.0, -4.0]}}
            },
            "players": {
                "g1": {
                    "position": "WR",
                    "count": 40,
                    "games": 4,
                    "ppt": 1.8,
                    "cells": {**cells, "short_right": 20, "deep_left": 10},
                },
                "rb": {"position": "RB", "count": 30, "games": 6, "ppt": 1.2, "cells": cells},
            },
            "defense_cells": {
                "WR": {"TEN": {**{k: [1.5, 8] for k in cells}, "short_right": [2.0, 30]}}
            },
            "league_cells": {"WR": {k: 1.5 for k in cells}},
        },
        "last": {
            "players": {
                "g1": {"routes": {"slant": 6, "go": 4}, "man": [1.0, 20], "zone": [2.0, 30]}
            },
            "defense_routes": {"WR": {"TEN": {"slant": [2.5, 40], "go": [1.0, 12]}}},
            "league_routes": {"WR": {"slant": 1.5, "go": 2.0}},
            "man_pct": {"TEN": 50.0},
            "league_man_pct": 30.0,
            "rush": {
                "MIA": {
                    "pressure_pct": 30.0,
                    "pressure_rank": 9,
                    "blitz_pct": 25.0,
                    "blitz_rank": 6,
                },
                "TEN": {
                    "pressure_pct": 35.0,
                    "pressure_rank": 3,
                    "blitz_pct": 20.0,
                    "blitz_rank": 12,
                },
            },
        },
    }


REL = {"WR": {"one_game": 0.02}}


def test_one_receivers_page() -> None:
    out = [{"name": "A. Corner", "position": "CB", "status": "out"}]
    d = m.detail(tables(), "g1", "TEN", 15.0, out, REL)
    assert d is not None
    r = 3 * 0.02 / (1 + 2 * 0.02)
    assert d["defense"]["allowed_vs_usual"] == 12.0 and d["defense"]["games"] == 3
    assert d["defense"]["rank"] == 1  # TEN gives up the most
    assert d["defense"]["ci"] == [
        round(12 - 4.303 * 2 / 3**0.5, 1),
        round(12 + 4.303 * 2 / 3**0.5, 1),
    ]
    assert d["defense"]["reliability"] == round(r, 2)
    assert d["effect"] == round(15.0 * r * 12 / 34.0, 2)  # his projection times the shrunk edge
    assert d["basis"] == {"this_season": "2026 weeks 1–11", "last_season": "2025 season"}
    # field: half his targets short right, where TEN gives 0.5 a target over the league
    sr = next(c for c in d["field"] if (c["depth"], c["side"]) == ("short", "right"))
    assert (
        sr["share_pct"] == 50.0 and sr["defense_per_target"] == 2.0 and sr["defense_targets"] == 30
    )
    assert d["fit"]["field"] == round(0.5 * 0.5 * 10, 2)  # share x edge x 10 targets a game
    # routes are last season's: 60% slants (+1.0 a target), 40% go (-1.0)
    assert [x["route"] for x in d["routes"]] == ["slant", "go"]
    assert d["fit"]["routes"] == round((0.6 * 1.0 + 0.4 * -1.0) * 10, 2)
    # coverage: TEN plays man 50% (league 30%), and he does worse against man
    mix = lambda p: p * 1.0 + (1 - p) * 2.0  # noqa: E731
    assert d["fit"]["coverage"] == round((mix(0.5) - mix(0.3)) * 10, 2)
    assert d["pass_rush"]["pressure_rank"] == 3 and d["defense_out"] == out


def test_no_page_without_this_seasons_targets_or_the_defense() -> None:
    t = tables()
    assert m.detail(t, "nobody", "TEN", 10, [], REL) is None
    assert m.detail(t, "rb", "TEN", 10, [], REL) is None  # the page is drawn for pass catchers
    assert m.detail(t, "g1", "KC", 10, [], REL) is None  # no games on KC's defense


def test_a_rookie_without_last_season_falls_back() -> None:
    t = tables()
    del t["last"]["players"]["g1"]
    d = m.detail(t, "g1", "TEN", 15.0, [], REL)
    assert d["routes"] == [] and d["fit"]["routes"] == 0
    assert d["coverage"]["his_per_target_man"] == d["coverage"]["his_per_target_zone"] == 1.8
    assert d["fit"]["coverage"] == 0


def test_the_calls_matchup_row_leans_to_your_player() -> None:
    t = tables()
    a = m.detail(t, "g1", "TEN", 15.0, [], REL)
    b = m.detail(t, "g1", "MIA", 15.0, [], REL)
    s = m.signal(a, b, "WR")
    assert s["points"] == round(a["effect"] - b["effect"], 2) > 0
    assert (
        s["reason"] == "TEN gives WRs 12.0 a game over usual; MIA holds WRs 3.0 a game under usual."
    )
    assert s["tag"] == "context" and s["page"] == "matchup"


def test_the_frozen_reliabilities_are_there() -> None:
    rel = m.load_reliability()
    assert set(rel) == {"QB", "RB", "WR", "TE"}
    assert all(0 < r["one_game"] < 0.2 for r in rel.values())
