"""ESPN's default league: parsing, finished weeks, the rewrite check, stamping.

Bodies follow the shape of real ``leaguedefaults/3?view=kona_player_info``
reads (checked Nov 12 against the stored 2019 and 2026 reads); players, IDs
and points are made up.
"""

from __future__ import annotations

import json
from datetime import UTC, datetime, timedelta
from pathlib import Path

import httpx
import polars as pl
import pytest

from filmroom.backtest import history
from filmroom.espn import defaults as d
from filmroom.pit import Sources
from filmroom.store import RawStore

SEASON = 2026
# Week 1: one game. Week 2: KC @ BUF Thursday, DAL @ NYG Sunday.
KICK = {
    (1, "BUF"): datetime(2026, 9, 10, 0, 20, tzinfo=UTC),
    (2, "BUF"): datetime(2026, 9, 18, 0, 15, tzinfo=UTC),
    (2, "NYG"): datetime(2026, 9, 20, 17, 0, tzinfo=UTC),
}


def games() -> pl.DataFrame:
    rows = [
        ("2026_01_KC_BUF", 1, "KC", "BUF", KICK[(1, "BUF")]),
        ("2026_02_KC_BUF", 2, "KC", "BUF", KICK[(2, "BUF")]),
        ("2026_02_DAL_NYG", 2, "DAL", "NYG", KICK[(2, "NYG")]),
    ]
    return pl.DataFrame(
        [
            {
                "game_id": g,
                "season": SEASON,
                "week": w,
                "game_type": "REG",
                "away": a,
                "home": h,
                "kickoff": k,
                "spread_line": 0.0,
                "total_line": 44.0,
            }
            for g, w, a, h, k in rows
        ]
    )


def stat(week: int, source: int, pts: float, season: int = SEASON, split: int = 1) -> dict:
    return {
        "seasonId": season,
        "scoringPeriodId": week,
        "statSourceId": source,
        "statSplitTypeId": split,
        "appliedTotal": pts,
    }


def player(pid: int, name: str, pos: int, team: int, stats: list[dict]) -> dict:
    return {
        "id": pid,
        "player": {
            "id": pid,
            "fullName": name,
            "defaultPositionId": pos,
            "proTeamId": team,
            "stats": stats,
        },
    }


def body(week2: dict[int, tuple[float, float | None]]) -> dict:
    """Three players. ``week2`` maps player -> (projection, actual or None)."""

    def w2(pid: int) -> list[dict]:
        proj, act = week2[pid]
        return [stat(2, 1, proj)] + ([stat(2, 0, act)] if act is not None else [])

    return {
        "players": [
            # KC WR: plays Thursday of week 2.
            player(
                1,
                "Thursday Receiver",
                3,
                12,
                [stat(1, 1, 12.0), stat(1, 0, 15.5), *w2(1), stat(1, 1, 99.0, season=2025)],
            ),
            # DAL RB: plays Sunday. In week 1 he was projected but has no actual: sat.
            player(2, "Sunday Back", 2, 6, [stat(1, 1, 9.0), *w2(2), stat(0, 1, 150.0, split=0)]),
            # NYG TE: plays Sunday.
            player(3, "Sunday End", 4, 19, [stat(1, 1, 7.0), stat(1, 0, 4.0), *w2(3)]),
        ]
    }


def put(store: RawStore, b: dict, at: datetime, purpose: str, week: int, **meta) -> None:
    store.put(
        json.dumps(b).encode(),
        kind=d.KIND,
        url="u",
        status=200,
        fetched_at=at,
        meta={"season": SEASON, "week": week, "purpose": purpose, **meta},
    )


def test_player_weeks_keeps_only_the_season_and_single_weeks():
    rows = d.player_weeks(body({1: (11.0, None), 2: (8.0, None), 3: (6.0, None)}), SEASON)
    got = {(r["espn_id"], r["week"]): (r["projected"], r["actual"]) for r in rows}
    assert got[(1, 1)] == (12.0, 15.5)  # last season's 99.0 is ignored
    assert got[(2, 1)] == (9.0, None)
    assert (2, 0) not in got  # week 0 is the season total
    assert {r["position"] for r in rows} == {"WR", "RB", "TE"}


def test_read_table_keeps_finished_weeks_and_zeroes_players_who_sat(tmp_path: Path):
    store = RawStore(tmp_path / "d")
    # Read between week 2's Thursday and Sunday games: week 2 isn't over yet.
    put(
        store,
        body({1: (11.0, 20.0), 2: (8.0, None), 3: (6.0, None)}),
        KICK[(2, "BUF")] + timedelta(days=1),
        "history",
        1,
    )
    (batch,) = d.batches(store)
    df = d.read_table(store, batch, games())
    assert df["week"].unique().to_list() == [1]
    assert df.filter(pl.col("espn_id") == 2)["actual"].item() == 0.0  # projected, no actual
    raw = d.read_table(store, batch, games(), only_over=False)
    assert raw.filter((pl.col("espn_id") == 2) & (pl.col("week") == 2))["actual"].item() is None


def test_paged_reads_join_the_read_before_them(tmp_path: Path):
    store = RawStore(tmp_path / "d")
    t = KICK[(2, "BUF")] - timedelta(hours=3)
    b = body({1: (11.0, None), 2: (8.0, None), 3: (6.0, None)})
    first, second = {"players": b["players"][:2]}, {"players": b["players"][2:]}
    put(store, first, t, "pre-kickoff snapshot", 2, offset=0, limit=2)
    put(store, second, t + timedelta(seconds=2), "pre-kickoff snapshot", 2, offset=2, limit=2)
    put(store, b, t + timedelta(minutes=5), "snapshot week 2", 2)
    got = d.batches(store)
    assert [len(x) for x in got] == [2, 1]
    assert d.read_table(store, got[0], games(), only_over=False)["espn_id"].n_unique() == 3


def test_rewrite_check_uses_the_last_snapshot_before_each_kickoff(tmp_path: Path):
    store = RawStore(tmp_path / "d")
    thursday = KICK[(2, "BUF")] - timedelta(hours=2)
    sunday = KICK[(2, "NYG")] - timedelta(hours=2)
    put(
        store,
        body({1: (11.0, None), 2: (8.0, None), 3: (6.0, None)}),
        thursday,
        "snapshot week 2",
        2,
    )
    # Sunday: the Thursday receiver has played (his line moved; must be ignored),
    # the back was ruled out Saturday, the end's projection was trimmed.
    put(
        store, body({1: (30.0, 20.0), 2: (0.0, None), 3: (5.5, None)}), sunday, "snapshot week 2", 2
    )
    # After the week ESPN serves the last pre-kickoff numbers, except the end,
    # whose projection moved toward a big game: the warning sign.
    after = body({1: (11.0, 20.0), 2: (0.0, None), 3: (14.0, 18.0)})
    put(store, after, KICK[(2, "NYG")] + timedelta(days=2), "history", 1)
    r = d.rewrite_check(store, games(), SEASON, 2)
    assert (r.compared, r.identical, r.ruled_out, r.changed) == (3, 2, 0, 1)
    assert r.mean_abs_change == pytest.approx(8.5)


def test_rewrite_check_needs_a_read_after_the_week(tmp_path: Path):
    store = RawStore(tmp_path / "d")
    put(
        store,
        body({1: (11.0, None), 2: (8.0, None), 3: (6.0, None)}),
        KICK[(2, "BUF")] - timedelta(hours=2),
        "snapshot week 2",
        2,
    )
    with pytest.raises(d.DefaultsError, match="since week 2 ended"):
        d.rewrite_check(store, games(), SEASON, 2)


def test_client_stores_the_read_and_refuses_a_full_page(tmp_path: Path, monkeypatch):
    seen: list[httpx.Request] = []
    players = [{"id": 1, "player": {"id": 1, "stats": []}}]

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, json={"players": players})

    store = RawStore(tmp_path / "d")
    espn = d.EspnDefaults(
        store, client=httpx.Client(transport=httpx.MockTransport(handler)), pause=0
    )
    espn.players(2019, 1, purpose="history")
    flt = json.loads(seen[0].headers["X-Fantasy-Filter"])
    assert flt["players"]["filterSlotIds"]["value"] == d.SLOT_IDS
    assert "leaguedefaults/3" in str(seen[0].url) and "leagues/" not in str(seen[0].url)
    (rec,) = store.records(d.KIND)
    assert rec.meta["season"] == 2019 and rec.meta["purpose"] == "history"
    monkeypatch.setattr(d, "LIMIT", 1)
    with pytest.raises(d.DefaultsError, match="fills the page"):
        espn.players(2019, 1, purpose="history")


def test_projection_is_stamped_at_kickoff_and_used_through_the_allowance():
    pw = pl.DataFrame(
        {"season": [SEASON], "week": [2], "espn_id": [1], "projected": [11.0], "actual": [20.0]}
    )
    rosters = pl.DataFrame(
        {"season": [SEASON], "week": [2], "team": ["KC"], "gsis_id": ["00-1"], "espn_id": ["1"]}
    )
    st = d.stamped(pw, rosters, games())
    assert st["available_at"].item() == KICK[(2, "BUF")]
    src = Sources()
    src.add("espn_proj", st.drop("lock"), allowance=d.PROJECTION_ALLOWANCE)
    lock = KICK[(2, "BUF")] - timedelta(minutes=60)
    snap = src.at(lock)
    assert snap.view("espn_proj").height == 1
    assert "espn_proj" in snap.allowances_used
    assert src.at(lock - timedelta(minutes=1)).view("espn_proj").is_empty()


def test_league_pairs_group_by_week_and_position_not_team():
    pw = pl.DataFrame(
        {
            "season": [SEASON] * 4,
            "week": [1] * 4,
            "espn_id": [1, 2, 3, 4],
            "position": ["WR", "WR", "WR", "RB"],
            "projected": [12.0, 10.5, 6.0, 11.0],
            "actual": [8.0, 14.0, 3.0, 9.0],
        }
    )
    pairs = history.league_pairs(pw)
    assert pairs.select("a_espn_id", "b_espn_id").rows() == [(1, 2)]  # 1 vs 3 is 6 apart
    assert pairs["espn_right"].to_list() == [False]  # 12.0 was picked; 10.5 outscored it


def test_league_agreement_counts_identical_projections():
    a = pl.DataFrame({"season": [1, 1], "week": [1, 1], "espn_id": [1, 2], "projected": [5.0, 7.0]})
    b = pl.DataFrame({"season": [1, 1], "week": [1, 1], "espn_id": [1, 2], "projected": [5.0, 7.5]})
    got = history.league_agreement(a, b)
    assert (got.compared, got.identical, got.max_abs_diff) == (2, 1, 0.5)
