"""FantasyPros' Sunday archive: parsing, the polite crawler, ID mapping, the stamp rule,
and how the consensus enters the combined test (fp_sunday.py, endpoint.with_fp/screen)."""

import random
from datetime import UTC, datetime, timedelta
from pathlib import Path

import httpx
import polars as pl
import pytest

from filmroom import fp_sunday
from filmroom.backtest import endpoint
from filmroom.backtest.endpoint import Rule, Weight
from filmroom.store import RawStore

FIXTURE = Path(__file__).parent / "fixtures" / "fantasypros" / "ppr-wr_2022_w5_trimmed.html"
STAMP = datetime(2022, 10, 9, 16, 59, 45, tzinfo=UTC)  # Sun 12:59:45 PM ET
SUN_1PM = datetime(2022, 10, 9, 17, tzinfo=UTC)
SUN_425 = datetime(2022, 10, 9, 20, 25, tzinfo=UTC)
THU = datetime(2022, 10, 7, 0, 15, tzinfo=UTC)


def test_the_page_json_and_its_stamp_are_read():
    rows = fp_sunday.page_rows(fp_sunday.parse(FIXTURE.read_bytes()), 2022, 5, "WR")
    assert [(r["name"], r["rank_ecr"]) for r in rows] == [
        ("Cooper Kupp", 1),
        ("Stefon Diggs", 2),
        ("Justin Jefferson", 3),
    ]
    r = rows[0]
    assert (r["fp_id"], r["rank_ave"], r["rank_std"], r["experts"]) == ("16433", 1.23, 0.52, 42)
    assert r["fp_stamp"] == STAMP


def test_a_page_with_no_rankings_is_unreadable_not_a_crash():
    # 2020 week 13 QB came back 200 with ``var ecrData = [];``
    with pytest.raises(ValueError, match="no rankings"):
        fp_sunday.parse(b"<script>var ecrData = [];\n</script>")


def test_an_empty_page_is_unreadable_and_can_be_refetched(tmp_path):
    empty = (b'<script>var ecrData = {"year": "2021", "week": "5", "position_id": "RB", '
             b'"count": 0, "total_experts": 0, "players": []};\n</script>')  # fmt: skip
    with pytest.raises(ValueError, match="no players"):
        fp_sunday.page_rows(fp_sunday.parse(empty), 2021, 5, "RB")
    store = RawStore(tmp_path / "fp")
    pg = (2022, 5, "WR")
    store.put(empty, kind=fp_sunday.KIND, url="u", status=200,
              meta={"season": 2022, "week": 5, "position": "WR"})  # fmt: skip
    assert fp_sunday.unreadable(store) == {pg}
    client = httpx.Client(transport=httpx.MockTransport(
        lambda r: httpx.Response(200, content=FIXTURE.read_bytes())))  # fmt: skip
    assert fp_sunday.fetch(store, [pg], client=client, delay=0, refetch={pg}) == 1
    assert fp_sunday.unreadable(store) == set()


def test_a_page_for_another_week_is_refused():
    with pytest.raises(ValueError, match="page is"):
        fp_sunday.page_rows(fp_sunday.parse(FIXTURE.read_bytes()), 2022, 6, "WR")


ROBOTS = "User-agent: *\nDisallow: /api/\nDisallow: /json/\nCrawl-delay: 5\n"


class Clock:
    def __init__(self):
        self.t = 0.0
        self.sleeps = []

    def now(self):
        return self.t

    def sleep(self, s):
        self.sleeps.append(s)
        self.t += s


def crawl(tmp_path, pages, handler):
    clock = Clock()
    seen = []

    def h(req):
        seen.append((clock.t, req.url.path))
        if req.url.path == "/robots.txt":
            return httpx.Response(200, text=ROBOTS)
        return handler(req)

    store = RawStore(tmp_path / "fp")
    client = httpx.Client(transport=httpx.MockTransport(h))
    n = fp_sunday.fetch(store, pages, client=client, sleep=clock.sleep, clock=clock.now)
    return store, n, seen


def test_requests_keep_the_crawl_delay_and_a_rerun_skips_stored_pages(tmp_path):
    pages = [(2022, 5, "WR"), (2022, 5, "TE")]
    ok = lambda req: httpx.Response(200, content=FIXTURE.read_bytes())  # noqa: E731
    store, n, seen = crawl(tmp_path, pages, ok)
    assert n == 2
    times = [t for t, _ in seen]
    assert all(b - a >= 5.0 for a, b in zip(times, times[1:], strict=False))
    assert [p for _, p in seen][1:] == ["/nfl/rankings/ppr-wr.php", "/nfl/rankings/ppr-te.php"]
    assert fp_sunday.stored(store) == set(pages)
    client = httpx.Client(transport=httpx.MockTransport(lambda r: pytest.fail("refetched")))
    assert fp_sunday.fetch(store, pages, client=client, sleep=lambda s: None) == 0


def test_a_dropped_connection_is_retried_after_a_wait(tmp_path):
    calls = []

    def flaky(req):
        calls.append(req.url.path)
        if len(calls) == 1:
            raise httpx.RemoteProtocolError("Server disconnected", request=req)
        return httpx.Response(200, content=FIXTURE.read_bytes())

    store, n, _ = crawl(tmp_path, [(2022, 5, "WR")], flaky)
    assert n == 1 and len(calls) == 2


def test_a_rate_limit_stops_the_crawl(tmp_path):
    with pytest.raises(RuntimeError, match="429"):
        crawl(tmp_path, [(2022, 5, "WR"), (2022, 5, "TE")], lambda r: httpx.Response(429))


def test_a_disallowed_path_is_never_requested(tmp_path):
    def h(req):
        if req.url.path == "/robots.txt":
            return httpx.Response(200, text="User-agent: *\nDisallow: /nfl/\n")
        pytest.fail("requested a disallowed page")

    client = httpx.Client(transport=httpx.MockTransport(h))
    with pytest.raises(PermissionError):
        fp_sunday.fetch(RawStore(tmp_path / "fp"), [(2022, 5, "WR")], client=client)


def ranked(rows):
    base = {"season": 2022, "week": 5, "name": None, "rank_ave": None, "rank_std": None,
            "r2p_pts": None, "experts": 40, "fp_stamp": STAMP}  # fmt: skip
    return pl.DataFrame([base | r for r in rows], schema=fp_sunday.SCHEMA)


def test_ids_map_through_db_playerids_and_dst_through_its_team():
    r = ranked([
        {"position": "WR", "fp_id": "100", "team_now": "SEA", "rank_ecr": 1},
        {"position": "WR", "fp_id": "200", "team_now": "SEA", "rank_ecr": 2},  # ambiguous
        {"position": "D/ST", "fp_id": "8000", "team_now": "JAC", "rank_ecr": 1},
        {"position": "D/ST", "fp_id": "8001", "team_now": "LAR", "rank_ecr": 2},
    ])  # fmt: skip
    ids = pl.DataFrame(
        {"fantasypros_id": ["100", "200", "200"], "espn_id": ["4000", "5000", "5001"]}
    )
    got = fp_sunday.with_espn_ids(r, ids).select("fp_id", "espn_id").rows()
    assert got == [("100", 4000), ("200", None), ("8000", -16030), ("8001", -16014)]


def test_a_page_counts_from_60_minutes_before_its_stamp():
    r = ranked([{"position": "WR", "fp_id": "100", "team_now": "SEA", "rank_ecr": 1}])
    c = fp_sunday.consensus(r.with_columns(espn_id=pl.lit(4000, pl.Int64)))
    assert c["fp_at"][0] == STAMP - timedelta(minutes=60)


def espn_week():
    """ESPN's WR projections that week: ranks 1-4 are 20, 14.5, 12, 9.5 points."""
    return pl.DataFrame(
        {"season": [2022] * 4, "week": [5] * 4, "espn_id": [1, 2, 3, 4],
         "position": ["WR"] * 4, "projected": [20.0, 14.5, 12.0, 9.5]}
    )  # fmt: skip


def frame():
    """Player 2 (1 PM), 3 (4:25 PM), 4 (Thursday night); all 5+, all WRs."""
    return pl.DataFrame(
        {"season": [2022] * 3, "week": [5] * 3, "espn_id": [2, 3, 4], "position": ["WR"] * 3,
         "projected": [14.5, 12.0, 9.5], "actual": [10.0, 14.0, 9.0], "miss": [-4.5, 2.0, -0.5],
         "lock": [SUN_1PM - timedelta(hours=1), SUN_425 - timedelta(hours=1),
                  THU - timedelta(hours=1)]}
    )  # fmt: skip


def consensus(ranks):
    return pl.DataFrame(
        {"season": [2022] * 3, "week": [5] * 3, "espn_id": [2, 3, 4], "position": ["WR"] * 3,
         "rank_ecr": ranks, "fp_at": [STAMP - timedelta(minutes=60)] * 3}
    )  # fmt: skip


def test_fp_gap_is_espn_points_at_the_consensus_rank_minus_espn():
    d = endpoint.with_fp(frame(), consensus([3, 2, 1]), espn_week()).sort("espn_id")
    # player 2: consensus rank 3 -> 12.0 pts vs ESPN 14.5; player 3: rank 2 -> 14.5 vs 12
    assert d["fp_gap"].to_list()[:2] == [-2.5, 2.5]
    # Thursday night locks days before the Sunday stamp: unknown, not a value
    assert d["fp_gap"][2] is None


def test_a_rank_from_another_positions_page_is_not_used():
    c = consensus([3, 2, 1]).with_columns(position=pl.lit("TE"))
    assert endpoint.with_fp(frame(), c, espn_week())["fp_gap"].null_count() == 3


W = {"WR": {"fp_gap": Weight(weight=0.8, raw=0.8, se=0.1, mean=0.0)}}


def test_the_sunday_consensus_moves_a_1pm_vs_425_pair():
    d = endpoint.with_fp(frame(), consensus([3, 2, 1]), espn_week())
    # pair 2 vs 3: ESPN picks 2 (14.5 vs 12); FantasyPros has them the other way round,
    # and 0.8 of the gap flips the pick: 14.5 - 2.0 = 12.5 vs 12 + 2.0 = 14.0
    p = endpoint.judged(d.filter(pl.col("espn_id") < 4), W, ["WR"])
    row = p.row(0, named=True)
    assert (row["a_score"], row["b_score"]) == (pytest.approx(12.5), pytest.approx(14.0))
    assert (row["espn_right"], row["rule_right"]) == (False, True)


def test_a_pair_with_a_thursday_player_locks_before_the_page():
    d = endpoint.with_fp(frame(), consensus([1, 2, 3]), espn_week())
    # make the Thursday player's own value known, to show the pair lock still masks it
    d = d.with_columns(fp_gap=pl.when(pl.col("espn_id") == 4).then(5.0).otherwise(pl.col("fp_gap")))
    pair = d.filter(pl.col("espn_id").is_in([3, 4]))
    row = endpoint.judged(pair, W, ["WR"]).row(0, named=True)
    assert row["pair_lock"] == THU - timedelta(hours=1)
    assert (row["a_score"], row["b_score"]) == (12.0, 9.5)  # no nudge on either side


def synthetic(slope: float, seed: int = 3) -> pl.DataFrame:
    rnd = random.Random(seed)
    rows = []
    for season in (2018, 2019, 2020, 2021):
        for week in range(1, 18):
            for _ in range(30):
                g = rnd.gauss(0, 2)
                rows.append({"season": season, "week": week, "position": "WR",
                             "projected": 10 + rnd.gauss(0, 3), "fp_gap": g,
                             "noise": rnd.gauss(0, 2),
                             "miss": slope * g + rnd.gauss(0, 6)})  # fmt: skip
    return pl.DataFrame(rows)


def test_the_screen_finds_a_planted_input_and_passes_on_noise():
    rule = Rule("t", {"WR": ()})
    [hit] = endpoint.screen(synthetic(0.6), rule, "fp_gap", B=200)
    assert hit.survives and hit.slope.lo > 0
    [miss] = endpoint.screen(synthetic(0.6), rule, "noise", B=200)
    assert not miss.survives


def test_the_screen_reads_2018_2021_only():
    with pytest.raises(ValueError, match="2018-2021 only"):
        endpoint.screen(synthetic(0.0), Rule("t", {"WR": ()}), "fp_gap", (2021, 2022))


def test_an_input_with_no_known_values_is_reported_missing():
    d = frame().with_columns(fp_gap=pl.lit(None, pl.Float64))
    assert endpoint.missing_inputs(d, W) == ["WR fp_gap"]
    assert endpoint.missing_inputs(d.with_columns(fp_gap=pl.lit(1.0)), W) == []


def test_with_input_adds_the_feature_only_at_survivor_positions():
    r = endpoint.with_input(endpoint.CANDIDATE, "fp_gap", ("QB", "K"), "x")
    assert r.features["QB"][-1] == "fp_gap" and r.features["K"][-1] == "fp_gap"
    assert "fp_gap" not in r.features["WR"]


def test_the_registered_fp_rules_add_fp_gap_at_the_screen_survivors_only():
    for r in (endpoint.CANDIDATE_FP, endpoint.CANDIDATE_FP_OPEN):
        assert [p for p, fs in r.features.items() if "fp_gap" in fs] == ["QB", "RB", "WR", "TE"]
    assert endpoint.CANDIDATE_FP_OPEN.fallback == endpoint.OPEN_LINES
    assert not endpoint.CANDIDATE_FP.fallback


# ---------- live: the pages read at each Sunday lock (Nov 28) ----------


def test_the_live_gap_is_the_backtests():
    wr = lambda fp, rank: {"position": "WR", "fp_id": fp, "team_now": "SEA", "rank_ecr": rank}  # noqa: E731
    ids = pl.DataFrame({"fantasypros_id": ["100", "200", "300"], "espn_id": ["2", "3", "4"]})
    # fp 100 -> ESPN 2 (rank 3), 200 -> 3 (rank 2), 300 -> 4 (rank 1); 400 isn't in the id table
    got = fp_sunday.gaps(ranked([wr("100", 3), wr("200", 2), wr("300", 1), wr("400", 4)]), ids,
                         espn_week())  # fmt: skip
    # the numbers endpoint.with_fp gives: rank 3 -> 12.0 vs 14.5, rank 2 -> 14.5 vs 12.0
    assert got == {"2": (-2.5, STAMP), "3": (2.5, STAMP), "4": (10.5, STAMP)}
    # ranked past the end of ESPN's four WRs, or only on another position's page: no gap
    assert fp_sunday.gaps(ranked([wr("100", 9)]), ids, espn_week()) == {}
    te = ranked([wr("100", 3) | {"position": "TE"}])
    assert fp_sunday.gaps(te, ids, espn_week()) == {}


def test_only_sunday_locks_read_the_pages():
    assert fp_sunday.is_sunday(datetime(2026, 11, 29, 17, tzinfo=UTC))  # noon ET
    assert fp_sunday.is_sunday(datetime(2026, 11, 30, 0, 20, tzinfo=UTC))  # 7:20 PM ET Sunday
    assert not fp_sunday.is_sunday(datetime(2026, 11, 27, 1, 15, tzinfo=UTC))  # Thursday night
    assert not fp_sunday.is_sunday(datetime(2026, 12, 1, 0, 15, tzinfo=UTC))  # Monday night


def test_each_sunday_lock_reads_the_four_pages_again(tmp_path):
    clock, seen = Clock(), []

    def h(req):
        seen.append(req.url.path)
        if req.url.path == "/robots.txt":
            return httpx.Response(200, text=ROBOTS)
        return httpx.Response(200, content=FIXTURE.read_bytes())

    store = RawStore(tmp_path / "fp")
    client = httpx.Client(transport=httpx.MockTransport(h))
    for _ in range(2):  # noon, then 3:05 PM: a new copy each time
        n = fp_sunday.read_now(store, 2022, 5, client=client, sleep=clock.sleep, clock=clock.now)
        assert n == 4
    pages = [p for p in seen if p != "/robots.txt"]
    assert pages == ["/nfl/rankings/qb.php", "/nfl/rankings/ppr-rb.php",
                     "/nfl/rankings/ppr-wr.php", "/nfl/rankings/ppr-te.php"] * 2  # fmt: skip
    assert all(s >= 5 for s in clock.sleeps)
    # the WR page (the fixture is a WR page) reads; the newest copy of each wins
    rows, bad = fp_sunday.week_pages(store, 2022, 5)
    assert rows["position"].unique().to_list() == ["WR"] and len(bad) == 3
    assert fp_sunday.week_pages(store, 2022, 6)[0].is_empty()


def test_thursday_friday_and_saturday_locks_save_a_midweek_copy():
    assert fp_sunday.is_midweek(datetime(2026, 11, 27, 0, 15, tzinfo=UTC))  # Thursday 7:15 PM ET
    assert fp_sunday.is_midweek(datetime(2026, 12, 19, 20, 30, tzinfo=UTC))  # Saturday
    assert not fp_sunday.is_midweek(datetime(2026, 11, 29, 17, tzinfo=UTC))  # Sunday noon ET
    assert not fp_sunday.is_midweek(datetime(2026, 12, 1, 0, 15, tzinfo=UTC))  # Monday night


def test_a_midweek_copy_is_never_read_as_the_sunday_page(tmp_path):
    clock = Clock()

    def h(req):
        if req.url.path == "/robots.txt":
            return httpx.Response(200, text=ROBOTS)
        return httpx.Response(200, content=FIXTURE.read_bytes())

    store = RawStore(tmp_path / "fp")
    client = httpx.Client(transport=httpx.MockTransport(h))
    n = fp_sunday.read_midweek(store, 2022, 5, client=client, sleep=clock.sleep, clock=clock.now)
    assert n == 4
    assert len(list(store.records(fp_sunday.MIDWEEK_KIND, ok_only=True))) == 4
    # the writer's read sees nothing, so fp_gap stays unknown until the Sunday read
    assert fp_sunday.week_pages(store, 2022, 5)[0].is_empty()
    assert fp_sunday.stored(store) == set()
