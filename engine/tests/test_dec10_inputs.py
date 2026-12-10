"""The inputs registered Dec 10 (docs/research.md, "Free items 1-3"): FantasyPros' mid-week
scrape as fp_gap's fallback, Sleeper's gap, the D/ST inputs on the opponent's offense, the
first game back, and one Benjamini-Hochberg family over several screened inputs. Every frame
here is made up."""

import random
from datetime import UTC, datetime, timedelta

import polars as pl
import pytest

from filmroom.backtest import endpoint
from filmroom.backtest.endpoint import Rule, Weight

SAT = datetime(2022, 12, 17, 21, 30, tzinfo=UTC)  # a Saturday 4:30 PM ET kickoff
SUN = datetime(2022, 12, 18, 18, 0, tzinfo=UTC)  # Sunday 1 PM ET
FRI_SCRAPE = datetime(2022, 12, 17, 0, 0, tzinfo=UTC)  # end of Friday Dec 16 (UTC)
H = timedelta(hours=1)


def espn_week():
    """ESPN's WR projections that week: ranks 1-4 are 20, 14.5, 12, 9.5 points."""
    return pl.DataFrame(
        {"season": [2022] * 4, "week": [15] * 4, "espn_id": [1, 2, 3, 4],
         "position": ["WR"] * 4, "projected": [20.0, 14.5, 12.0, 9.5]}
    )  # fmt: skip


def frame():
    """Player 2 plays Saturday, 3 Sunday; both WRs."""
    return pl.DataFrame(
        {"season": [2022] * 2, "week": [15] * 2, "espn_id": [2, 3], "position": ["WR"] * 2,
         "projected": [14.5, 12.0], "actual": [8.0, 15.0], "miss": [-6.5, 3.0],
         "lock": [SAT - H, SUN - H]}
    )  # fmt: skip


def scrape(ecr, at=FRI_SCRAPE):
    return pl.DataFrame(
        {"season": [2022] * 3, "week": [15] * 3, "espn_id": [2, 3, 9],
         "position": ["WR"] * 3, "ecr": ecr, "available_at": [at] * 3}
    )  # fmt: skip


def test_fp_fri_reads_the_scrapes_order_as_espn_points():
    # ecr 3.4, 1.2, 2.0 -> ranks 3, 1, 2 -> ESPN's 12.0, 20.0, 14.5 points
    d = endpoint.with_fp_fri(frame(), scrape([3.4, 1.2, 2.0]), espn_week()).sort("espn_id")
    assert d["fp_fri"].to_list() == [12.0 - 14.5, 20.0 - 12.0]
    assert d["fp_fri_at"][0] == FRI_SCRAPE


def test_a_scrape_after_the_players_own_lock_is_unknown():
    d = endpoint.with_fp_fri(frame(), scrape([3.4, 1.2, 2.0], at=SUN), espn_week())
    assert d["fp_fri"].null_count() == 2


W = {"WR": {"fp_gap": Weight(0.8, 0.8, 0.1, 0.0, fb_weight=0.5, fb_raw=0.5, fb_se=0.1,
                             fb_mean=0.0)}}  # fmt: skip


def test_the_friday_scrape_stands_in_when_the_sunday_page_isnt_out_at_the_pair_lock():
    d = endpoint.with_fp_fri(frame(), scrape([3.4, 1.2, 2.0]), espn_week()).with_columns(
        fp_gap=pl.lit(None, pl.Float64), fp_gap_at=pl.lit(None, pl.Datetime("us", "UTC"))
    )
    p = endpoint.judged(d, W, ["WR"], fallback={"fp_gap": "fp_fri"})
    row = p.row(0, named=True)
    assert row["pair_lock"] == SAT - H
    # the fallback's own weight: 14.5 + 0.5 x -2.5 vs 12 + 0.5 x 8
    assert (row["a_score"], row["b_score"]) == (pytest.approx(13.25), pytest.approx(16.0))
    # without the fallback nothing nudges
    q = endpoint.judged(d, W, ["WR"]).row(0, named=True)
    assert (q["a_score"], q["b_score"]) == (14.5, 12.0)


def test_the_sunday_page_wins_over_the_scrape_when_both_are_known():
    d = endpoint.with_fp_fri(frame(), scrape([3.4, 1.2, 2.0]), espn_week()).with_columns(
        fp_gap=pl.lit(1.0), fp_gap_at=pl.lit(FRI_SCRAPE)
    )
    row = endpoint.judged(d, W, ["WR"], fallback={"fp_gap": "fp_fri"}).row(0, named=True)
    assert (row["a_score"], row["b_score"]) == (pytest.approx(15.3), pytest.approx(12.8))


def test_the_registered_fri_rule_only_adds_the_fallback():
    r = endpoint.CANDIDATE_FP_OPEN_FRI
    assert r.features == endpoint.CANDIDATE_FP_OPEN.features
    assert r.fallback == {**endpoint.OPEN_LINES, "fp_gap": "fp_fri"}
    assert endpoint.RULES["candidate-fp-open-fri"] is r


def qb_rows(seed=5):
    rnd = random.Random(seed)
    rows = []
    for season in (2018, 2019, 2020, 2021):
        for week in range(1, 18):
            for _ in range(20):
                imp, fp = 22 + rnd.gauss(0, 3), rnd.gauss(0, 2)
                rows.append({
                    "season": season, "week": week, "position": "QB",
                    "projected": 17 + rnd.gauss(0, 3), "implied": imp, "fp_gap": fp,
                    "implied_open": imp + rnd.gauss(0, 1),
                    "fp_fri": fp + rnd.gauss(0, 1) if rnd.random() < 0.5 else None,
                    "miss": 0.3 * (imp - 22) + 0.5 * fp + rnd.gauss(0, 6),
                })  # fmt: skip
    return pl.DataFrame(rows)


def test_a_new_fallback_leaves_the_opening_lines_weights_as_they_were():
    d = qb_rows()
    lines = Rule("t", {"QB": ("implied", "fp_gap")}, fallback={"implied": "implied_open"})
    both = Rule("t", {"QB": ("implied", "fp_gap")},
                fallback={"implied": "implied_open", "fp_gap": "fp_fri"})  # fmt: skip
    a, b = (
        endpoint.fit(d, lines, (2018, 2019, 2020, 2021)),
        endpoint.fit(d, both, (2018, 2019, 2020, 2021)),
    )
    fields = ("weight", "raw", "mean", "fb_weight", "fb_raw", "fb_mean")  # se is nan at B=0
    assert [getattr(b["QB"]["implied"], f) for f in fields] == [
        getattr(a["QB"]["implied"], f) for f in fields
    ]
    assert a["QB"]["fp_gap"].fb_weight is None
    assert b["QB"]["fp_gap"].fb_weight == pytest.approx(0.5, abs=0.2)


def synthetic(seed=7):
    rnd = random.Random(seed)
    rows = []
    for season in (2018, 2019, 2020, 2021):
        for week in range(1, 18):
            for _ in range(30):
                g = rnd.gauss(0, 2)
                rows.append({"season": season, "week": week, "position": "WR",
                             "projected": 10 + rnd.gauss(0, 3), "planted": g,
                             "noise": rnd.gauss(0, 2), "noise2": rnd.gauss(0, 2),
                             "miss": 0.6 * g + rnd.gauss(0, 6)})  # fmt: skip
    return pl.DataFrame(rows)


def test_a_family_screen_corrects_over_every_input_and_keeps_the_planted_one():
    res = endpoint.screen_family(
        synthetic(), Rule("t", {"WR": ()}), ["planted", "noise", "noise2"], B=200
    )
    assert [(r.feature, r.survives) for r in res] == [
        ("planted", True), ("noise", False), ("noise2", False)
    ]  # fmt: skip
    [one] = endpoint.screen(synthetic(), Rule("t", {"WR": ()}), "planted", B=200)
    # the same slope as a one-input screen (to rounding: polars may sum in another order)
    a, b = one.slope, res[0].slope
    assert (a.est, a.lo, a.hi) == pytest.approx((b.est, b.lo, b.hi))


def test_sleepers_gap_is_known_at_the_players_own_lock():
    sl = pl.DataFrame({"season": [2022, 2022], "week": [15, 15], "espn_id": [2, 3],
                       "sleeper": [16.0, 11.0]})  # fmt: skip
    d = endpoint.with_sleeper(frame(), sl).sort("espn_id")
    assert d["sleeper_gap"].to_list() == [1.5, -1.0]
    assert d["sleeper_gap_at"].to_list() == frame()["lock"].to_list()


def games():
    """BUF plays weeks 1, 2 and 4 (bye in 3); its opponent each week is NYJ."""
    k = [datetime(2022, 9, 11, 17, tzinfo=UTC) + timedelta(weeks=w - 1) for w in (1, 2, 3, 4)]
    return pl.DataFrame(
        {"game_id": ["g1", "g2", "g4"], "season": [2022] * 3, "week": [1, 2, 4],
         "game_type": ["REG"] * 3, "home": ["BUF"] * 3, "away": ["NYJ"] * 3,
         "kickoff": [k[0], k[1], k[3]]}
    )  # fmt: skip


def pbp():
    rows = []
    for gid, week, starter, sacks, ints in (("g1", 1, "qbA", 2, 1), ("g2", 2, "qbB", 4, 0)):
        for i in range(10):  # 10 NYJ dropbacks a game
            passer = starter if i < 7 else "qbC"
            rows.append({"game_id": gid, "season": 2022, "week": week, "season_type": "REG",
                         "posteam": "NYJ", "qb_dropback": 1.0, "sack": float(i < sacks),
                         "interception": float(i < ints), "fumble_lost": 0.0,
                         "pass_attempt": float(i >= sacks),
                         "passer_player_id": passer})  # fmt: skip
    return pl.DataFrame(rows)


def dst_frame():
    k = games()["kickoff"].to_list()
    return pl.DataFrame(
        {"season": [2022] * 3, "week": [1, 2, 4], "espn_id": [-16002] * 3,
         "position": ["D/ST"] * 3, "team": ["BUF"] * 3, "opponent": ["NYJ"] * 3,
         "kickoff": k, "lock": [x - H for x in k]}
    )  # fmt: skip


def test_dst_inputs_read_only_the_opponents_earlier_games():
    off = endpoint.offense_table(pbp(), games())
    assert off.filter(pl.col("game_id") == "g2")["starter"][0] == "qbB"
    inj = pl.DataFrame({"season": [2022], "week": [4], "team": ["NYJ"], "gsis_id": ["qbB"],
                        "report_status": ["Doubtful"]})  # fmt: skip
    d = endpoint.with_dst_inputs(dst_frame(), off, inj).sort("week")
    # week 1: no earlier game; week 2: game 1 only; week 4: games 1 and 2
    assert d["opp_sack_rate"].to_list() == [None, 0.2, pytest.approx(0.3)]
    assert d["opp_to_pg"].to_list() == [None, 1.0, 0.5]
    # week 4's report lists week 2's starter (qbB) as Doubtful; week 2's starter qbA wasn't listed
    assert d["opp_qb_out"].to_list() == [None, 0.0, 1.0]
    assert d["opp_qb_out_at"][2] == games()["kickoff"][2] - timedelta(hours=24)


def test_first_back_counts_the_teams_last_game_not_the_last_week():
    k = games()["kickoff"].to_list()
    df = pl.DataFrame(
        {"season": [2022] * 4, "week": [1, 4, 4, 4], "espn_id": [1, 1, 2, 3],
         "position": ["WR"] * 4, "team": ["BUF"] * 4, "gsis_id": ["p1", "p1", "p2", "p3"],
         "lock": [k[0] - H, k[2] - H, k[2] - H, k[2] - H]}
    )  # fmt: skip
    snaps = pl.DataFrame(
        {"game_id": ["g1", "g1", "g2"], "team": ["BUF"] * 3, "gsis_id": ["p1", "p2", "p2"]}
    )
    d = endpoint.with_first_back(df, snaps, games()).sort("week", "espn_id")
    # week 1: the team's first game; week 4 (after a bye): p1 missed week 2's game, p2
    # played it, p3 never played
    assert d["first_back"].to_list() == [None, 1.0, 0.0, 0.0]


def test_the_registered_sleeper_rule_adds_the_gap_at_the_screen_survivors_only():
    r = endpoint.RULES["candidate-fp-open-sleeper"]
    for pos in ("QB", "RB", "WR", "TE"):
        assert r.features[pos] == (*endpoint.CANDIDATE_FP_OPEN.features[pos], "sleeper_gap")
    for pos in ("K", "D/ST"):
        assert r.features[pos] == endpoint.CANDIDATE_FP_OPEN.features[pos]
    assert r.fallback == endpoint.CANDIDATE_FP_OPEN.fallback
