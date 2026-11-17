"""AusSportsBetting opening lines: reading the file's columns, matching games, the open
stamp, the open-to-close map, and the fallback at the pair lock (ausbet.py, endpoint)."""

from datetime import UTC, datetime, timedelta

import polars as pl
import pytest

from filmroom import ausbet
from filmroom.backtest import endpoint
from filmroom.backtest.endpoint import Weight

SUN_1PM = datetime(2023, 10, 8, 17, tzinfo=UTC)  # 1 PM EDT
SUN_425 = datetime(2023, 10, 8, 20, 25, tzinfo=UTC)
THU = datetime(2023, 10, 6, 0, 15, tzinfo=UTC)  # Thu Oct 5, 8:15 PM EDT


def raw(rows):
    cols = ["Date", "Home Team", "Away Team", "Home Line Open", "Home Line Close",
            "Total Score Open", "Total Score Close"]  # fmt: skip
    return pl.DataFrame([dict(zip(cols, r, strict=True)) for r in rows], schema=dict.fromkeys(
        cols, pl.String))  # fmt: skip


def games():
    return pl.DataFrame(
        {"game_id": ["2019_05_CHI_OAK", "2023_05_LV_KC", "2023_05_X"], "season": [2019, 2023, 2023],
         "week": [5, 5, 5], "game_type": ["REG"] * 3,
         "kickoff": [datetime(2019, 10, 6, 13, 30, tzinfo=UTC), SUN_1PM, SUN_425],
         "home": ["OAK", "KC", "DAL"], "away": ["CHI", "LV", "SF"],
         "spread_line": [-1.0, 7.0, 3.0], "total_line": [40.0, 48.0, 45.0]}
    )  # fmt: skip


def test_rows_use_nflverse_sign_and_franchise_codes():
    r = ausbet.rows(raw([["2023-10-08 00:00:00", "Kansas City Chiefs", "Las Vegas Raiders",
                          "-6.5", "-7", "47.5", "48"]]))  # fmt: skip
    row = r.row(0, named=True)
    assert (row["home"], row["away"], row["spread_open"], row["spread_close"]) == (
        "KC", "LV", 6.5, 7.0)  # fmt: skip


def test_an_unknown_team_name_is_refused():
    with pytest.raises(ValueError, match="unknown team"):
        ausbet.rows(raw([["2023-10-08", "London Monarchs", "Kansas City Chiefs", "1", "1",
                          "40", "40"]]))  # fmt: skip


def test_games_match_a_day_off_and_either_way_round():
    r = ausbet.rows(raw([
        # London game dated the day before (as the file does for morning games), and
        # with home and away swapped against nflverse: the lines flip
        ["2019-10-05", "Chicago Bears", "Oakland Raiders", "-1.5", "-1", "41", "40"],
        ["2023-10-08", "Kansas City Chiefs", "Las Vegas Raiders", "-6.5", "-7", "47.5", "48"],
    ]))  # fmt: skip
    m, left = ausbet.match(r, games())
    assert left == 0
    got = dict(m.select("game_id", "spread_open").iter_rows())
    assert got == {"2019_05_CHI_OAK": -1.5, "2023_05_LV_KC": 6.5}


def test_the_open_is_stamped_noon_et_on_the_wednesday_on_or_before_kickoff():
    k = pl.DataFrame({"k": [SUN_1PM, THU, datetime(2024, 12, 25, 18, tzinfo=UTC)]})
    got = k.select(ausbet.open_stamp(pl.col("k")))["k"].to_list()
    assert got == [
        datetime(2023, 10, 4, 16, tzinfo=UTC),  # Wed Oct 4, noon EDT
        datetime(2023, 10, 4, 16, tzinfo=UTC),  # Thursday night: the day before
        datetime(2024, 12, 25, 17, tzinfo=UTC),  # a Wednesday game: that noon (EST)
    ]


def test_opens_become_the_close_they_predict_per_team():
    r = ausbet.rows(raw([["2023-10-08", "Kansas City Chiefs", "Las Vegas Raiders", "-6.5", "-7",
                          "47.5", "48"]]))  # fmt: skip
    m, _ = ausbet.match(r, games())
    t = ausbet.team_opens(m, games())
    om = ausbet.OpenMap(implied=(1.0, 0.5), spread=(0.0, 1.0), n=1)
    e = ausbet.expected_close(t, om).sort("team")
    # KC open implied (47.5 + 6.5) / 2 = 27 -> 1 + 0.5 * 27 = 14.5; LV 20.5 -> 11.25
    assert e.select("team", "implied_open", "opp_implied_open").rows() == [
        ("KC", 14.5, 11.25), ("LV", 11.25, 14.5)]  # fmt: skip


W = {"QB": {"implied": Weight(weight=1.0, raw=1.0, se=0.1, mean=22.0)}}


def qb_pair():
    """A at 1 PM, B at 4:25 PM; B's close (30) isn't public at the 12 PM pair lock."""
    lock_a, lock_b = SUN_1PM - timedelta(hours=1), SUN_425 - timedelta(hours=1)
    return pl.DataFrame(
        {"season": [2023] * 2, "week": [5] * 2, "position": ["QB"] * 2, "espn_id": [1, 2],
         "projected": [20.0, 18.0], "actual": [15.0, 25.0], "lock": [lock_a, lock_b],
         "implied": [22.0, 30.0], "implied_at": [lock_a, lock_b],
         "implied_open": [22.0, 27.0],
         "implied_open_at": [datetime(2023, 10, 4, 16, tzinfo=UTC)] * 2}
    )  # fmt: skip


def test_the_later_games_open_stands_in_for_its_close_at_the_pair_lock():
    without = endpoint.judged(qb_pair(), W, ["QB"]).row(0, named=True)
    assert without["b_score"] == 18.0  # unknown: no nudge
    fb = endpoint.with_open_lines(endpoint.CANDIDATE, "t").fallback
    row = endpoint.judged(qb_pair(), W, ["QB"], fallback=fb).row(0, named=True)
    assert (row["a_score"], row["b_score"]) == (20.0, 18.0 + (27.0 - 22.0))
    assert (row["espn_right"], row["rule_right"]) == (False, True)
    assert endpoint.opener_used(endpoint.judged(qb_pair(), W, ["QB"], fallback=fb)) == 1


def test_the_thursday_sensitivity_keeps_the_open_out_of_a_thursday_lock():
    d = qb_pair().with_columns(
        lock=pl.Series([THU - timedelta(hours=1), SUN_425 - timedelta(hours=1)]),
        implied_at=pl.Series([THU - timedelta(hours=1), SUN_425 - timedelta(hours=1)]),
    )
    fb = dict(endpoint.OPEN_LINES)
    assert endpoint.judged(d, W, ["QB"], fallback=fb)["b_score"][0] == 23.0
    late = endpoint.judged(d, W, ["QB"], endpoint.NO_THURSDAY_OPEN, fb)
    assert late["b_score"][0] == 18.0


def test_the_registered_open_rule_keeps_the_candidates_inputs():
    assert endpoint.CANDIDATE_OPEN.features == endpoint.CANDIDATE.features
    assert endpoint.CANDIDATE_OPEN.fallback == endpoint.OPEN_LINES


def test_an_open_read_in_place_of_the_close_uses_its_own_weight():
    w = {"QB": {"implied": Weight(1.0, 1.0, 0.1, 22.0, fb_weight=0.5, fb_mean=21.0)}}
    fb = dict(endpoint.OPEN_LINES)
    row = endpoint.judged(qb_pair(), w, ["QB"], fallback=fb).row(0, named=True)
    assert row["b_score"] == 18.0 + (27.0 - 21.0) * 0.5


def test_fit_gives_the_fallback_its_own_slope():
    import random

    rnd = random.Random(5)
    rows = []
    for season in (2018, 2019, 2020, 2021):
        for week in range(1, 18):
            for _ in range(20):
                close = rnd.gauss(22, 4)
                opened = close + rnd.gauss(0, 3)  # the open is a noisy early read
                rows.append({"season": season, "week": week, "position": "QB",
                             "projected": 18 + rnd.gauss(0, 3), "implied": close,
                             "implied_open": opened, "miss": 0.5 * (close - 22)
                             + rnd.gauss(0, 4)})  # fmt: skip
    rule = endpoint.Rule("t", {"QB": ("implied",)}, fallback={"implied": "implied_open"})
    w = endpoint.fit(pl.DataFrame(rows), rule, (2018, 2019, 2020, 2021))["QB"]["implied"]
    assert w.weight == pytest.approx(0.5, abs=0.1)
    # regression dilution: var(close) / (var(close) + var(noise)) = 16 / 25 of the slope
    assert w.fb_weight == pytest.approx(0.5 * 16 / 25, abs=0.1)
