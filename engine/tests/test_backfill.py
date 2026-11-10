import json
from datetime import UTC, datetime, timedelta

import httpx
import pytest
from conftest import FIXTURES, fixture_json, quota_headers

from filmroom.odds import backfill as bf
from filmroom.odds.api import FANTASY_MARKETS, Budget, OddsApiError
from filmroom.schedule import Game, parse_games_csv

NOW = datetime(2026, 11, 9, 23, 0, tzinfo=UTC)
WEEK1 = ["2023_01_DET_KC", "2023_01_CAR_ATL", "2023_01_HOU_BAL"]
HOU_BAL_EVENT = {
    "id": "evt_hou_bal",
    "commence_time": "2023-09-10T17:00:00Z",
    "home_team": "Baltimore Ravens",
    "away_team": "Houston Texans",
}


def sample_games() -> list[Game]:
    return parse_games_csv((FIXTURES / "nflverse/games_sample.csv").read_text())


def test_plan_completed_games_in_seasons():
    weeks = bf.plan(sample_games(), now=NOW, seasons=[2023])
    assert [(w.season, w.week) for w in weeks] == [(2023, 1), (2023, 22)]
    assert [t.game.game_id for t in weeks[0].targets] == WEEK1
    det_kc = weeks[0].targets[0]
    assert det_kc.snapshot_at == det_kc.game.kickoff - timedelta(minutes=60)
    # Tonight's game hasn't finished, so it is not history yet.
    later = bf.plan(sample_games(), now=NOW, seasons=[2026])
    assert [t.game.game_id for w in later for t in w.targets] == []


def test_plan_explicit_game_ids_and_estimate():
    weeks = bf.plan(sample_games(), now=NOW, seasons=[], game_ids=["2023_22_SF_KC"])
    assert [t.game.game_id for w in weeks for t in w.targets] == ["2023_22_SF_KC"]
    est = bf.estimate(bf.plan(sample_games(), now=NOW, seasons=[2023]), n_markets=8)
    assert (est.weeks, est.games, est.credits) == (2, 4, 2 + 4 * 80)


def test_match_event_orientation_and_tolerance():
    g = next(g for g in sample_games() if g.game_id == "2024_01_GB_PHI")  # Sao Paulo
    listed = {"id": "x", "commence_time": "2024-09-07T00:15:00Z"}
    exact = listed | {"home_team": "Philadelphia Eagles", "away_team": "Green Bay Packers"}
    swapped = listed | {
        "id": "y",
        "home_team": "Green Bay Packers",
        "away_team": "Philadelphia Eagles",
    }
    assert bf.match_event(g, [swapped])["id"] == "y"
    assert bf.match_event(g, [swapped, exact])["id"] == "x"
    far = exact | {"commence_time": "2024-09-09T00:15:00Z"}
    assert bf.match_event(g, [far]) is None


def history_handler(odds_status: int = 200):
    week = fixture_json("odds", "historical_events_2023w1.json")
    odds = fixture_json("odds", "historical_event_odds.json")

    def handler(req: httpx.Request) -> httpx.Response:
        path = req.url.path
        if path.endswith("/historical/sports/americanfootball_nfl/events"):
            if req.url.params["date"] == "2023-09-07T23:20:00Z":  # week call: DET_KC at T-60
                return httpx.Response(200, json=week, headers=quota_headers(99_000, 1))
            return httpx.Response(  # per-game fallback
                200,
                json={"timestamp": "t", "data": [HOU_BAL_EVENT]},
                headers=quota_headers(99_000, 1),
            )
        if path.endswith("/odds"):
            event_id = path.split("/")[-2]
            body = json.loads(json.dumps(odds))
            body["data"]["id"] = event_id
            return httpx.Response(odds_status, json=body, headers=quota_headers(99_000, 80))
        raise AssertionError(f"unexpected {req.url}")

    return handler


def week1():
    return bf.plan(sample_games(), now=NOW, seasons=[], game_ids=WEEK1)


def test_run_fetches_falls_back_and_resumes(make_api, store):
    api, calls = make_api(history_handler())
    runner = bf.Backfill(api, store, markets=FANTASY_MARKETS, log=lambda s: None)
    report = runner.run(week1())
    assert sorted(report.fetched) == sorted(WEEK1)
    assert report.unmatched == [] and report.failed == []
    assert len(calls) == 5  # week events, HOU_BAL fallback, 3 odds
    odds_calls = [c for c in calls if c.url.path.endswith("/odds")]
    assert odds_calls[0].url.params["date"] == "2023-09-07T23:20:00Z"
    assert odds_calls[0].url.params["markets"] == ",".join(FANTASY_MARKETS)
    stored = list(store.records("historical_event_odds", ok_only=True))
    assert {r.meta["game_id"] for r in stored} == set(WEEK1)

    report2 = runner.run(week1())
    assert len(calls) == 5  # nothing new requested
    assert sorted(report2.skipped) == sorted(WEEK1)
    assert bf.pending(week1(), store, FANTASY_MARKETS, ["us"]) == []
    # Different markets are a different pull.
    assert len(bf.pending(week1(), store, ["player_pass_yds"], ["us"])) == 1


def test_run_stops_at_budget(make_api, store):
    api, calls = make_api(history_handler(), budget=Budget(max_credits=100))
    report = bf.Backfill(api, store, markets=FANTASY_MARKETS, log=lambda s: None).run(week1())
    assert report.fetched == ["2023_01_DET_KC"]
    assert report.stopped and "cap of 100" in report.stopped


def test_run_stops_on_auth_error(make_api, store):
    api, calls = make_api(history_handler(odds_status=401))
    with pytest.raises(OddsApiError):
        bf.Backfill(api, store, markets=FANTASY_MARKETS, log=lambda s: None).run(week1())
    assert len([c for c in calls if c.url.path.endswith("/odds")]) == 1
