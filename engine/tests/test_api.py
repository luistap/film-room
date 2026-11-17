import json
from datetime import datetime

import httpx
import pytest
from conftest import FAKE_KEY, quota_headers

from filmroom.odds.api import Budget, BudgetExceeded, OddsApiError


def test_key_never_stored_or_raised(make_api, store):
    def handler(req: httpx.Request) -> httpx.Response:
        assert req.url.params["apiKey"] == FAKE_KEY  # the request itself carries it
        echoed = {"message": f"Invalid key {FAKE_KEY}", "error_code": "INVALID_KEY"}
        return httpx.Response(401, json=echoed, headers=quota_headers(500, 0))

    api, _ = make_api(handler)
    with pytest.raises(OddsApiError) as exc:
        api.events()
    assert FAKE_KEY not in str(exc.value)
    assert exc.value.status == 401
    assert FAKE_KEY not in store.manifest.read_text()
    for rec in store.records():
        assert FAKE_KEY.encode() not in store.read(rec)
        assert "apiKey" not in rec.url


def test_budget_blocks_before_the_request(make_api):
    api, calls = make_api(lambda req: httpx.Response(200, json={}), budget=Budget(max_credits=79))
    with pytest.raises(BudgetExceeded):
        api.historical_event_odds("e1", datetime(2024, 1, 1), ["m"] * 8)
    assert calls == []


def test_budget_charges_actual_cost_and_honors_reserve(make_api):
    def handler(req):
        return httpx.Response(
            200, json={"timestamp": "t", "data": {}}, headers=quota_headers(130, 30)
        )

    budget = Budget(max_credits=1000, reserve=100)
    api, calls = make_api(handler, budget=budget)
    api.historical_event_odds("e1", datetime(2024, 1, 1), ["a", "b", "c", "d"])  # estimate 40
    assert budget.spent == 30  # x-requests-last, not the estimate
    assert budget.server_remaining == 130
    with pytest.raises(BudgetExceeded):  # 130 - 40 < 100
        api.historical_event_odds("e2", datetime(2024, 1, 1), ["a", "b", "c", "d"])
    assert len(calls) == 1


def test_retries_rate_limit_then_succeeds(make_api, store):
    responses = iter(
        [httpx.Response(429, json={"message": "slow down"}), httpx.Response(200, json=[])]
    )
    api, calls = make_api(lambda req: next(responses))
    assert api.events() == []
    assert len(calls) == 2
    statuses = [r.status for r in store.records("events")]
    assert statuses == [429, 200]


def test_markets_and_regions_in_request(make_api):
    def handler(req):
        assert req.url.params["markets"] == "player_pass_yds,player_anytime_td"
        assert req.url.params["regions"] == "us"
        assert req.url.params["oddsFormat"] == "american"
        return httpx.Response(200, content=json.dumps({"id": "e1", "bookmakers": []}))

    api, _ = make_api(handler)
    data, rec = api.event_odds("e1", ["player_pass_yds", "player_anytime_td"])
    assert rec.meta["markets"] == ["player_pass_yds", "player_anytime_td"]


def test_game_odds_is_one_call_for_every_game(make_api, store):
    def handler(req):
        assert req.url.path.endswith("/sports/americanfootball_nfl/odds")
        assert req.url.params["markets"] == "spreads,totals"
        games = [{"id": "e1", "bookmakers": [{}, {}]}, {"id": "e2", "bookmakers": [{}]}]
        return httpx.Response(200, json=games, headers=quota_headers(498, 2))

    budget = Budget(max_credits=4, reserve=100)
    api, calls = make_api(handler, budget=budget)
    data, rec = api.game_odds()
    assert len(calls) == 1 and len(data) == 2
    assert rec.meta == {"markets": ["spreads", "totals"], "regions": ["us"]}
    assert budget.spent == 2


def test_a_free_events_call_lets_the_reserve_stop_the_paid_one(make_api):
    # what `odds lines` does: the account is down to 101, so 2 more would leave 99
    def handler(req):
        assert req.url.path.endswith("/events")
        return httpx.Response(200, json=[], headers=quota_headers(101, 0))

    budget = Budget(max_credits=4, reserve=100)
    api, calls = make_api(handler, budget=budget)
    api.events()
    with pytest.raises(BudgetExceeded, match="fewer than 100"):
        api.game_odds()
    assert len(calls) == 1 and budget.spent == 0
