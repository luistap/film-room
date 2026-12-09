"""The committed replay (engine/replay/week11-sat): the server's core workflow, offline, on
known data. The writer's inputs for week 11 as of Sat Nov 21 2026 10:00 UTC go through the
same parse and build the server runs; the expected values come from the week the live build
made that day (contract/fixtures/week11-sat.json, built separately on Nov 21)."""

from __future__ import annotations

import json
import re
from dataclasses import replace
from datetime import UTC, datetime

import httpx
import pytest

from filmroom import payload
from filmroom.config import REPO_ROOT
from filmroom.writer import replay, rule
from filmroom.writer.build import build

REPLAY = REPO_ROOT / "engine" / "replay" / "week11-sat"
FIXTURE = REPO_ROOT / "contract" / "fixtures" / "week11-sat.json"


@pytest.fixture(scope="module")
def week() -> dict:
    def no_network(*args, **kwargs):  # type: ignore[no-untyped-def]
        raise AssertionError("the replay reached the network")

    mp = pytest.MonkeyPatch()
    mp.setattr(httpx.Client, "send", no_network)
    try:
        return replay.build_week(REPLAY)
    finally:
        mp.undo()


def test_the_replay_builds_a_week_that_passes_the_contract(week: dict) -> None:
    assert payload.problems(week) == []
    assert week["week"]["week"] == 11 and week["generated_at"] == "2026-11-21T10:00:00Z"
    assert len(week["calls"]) == 6 and len(week["games"]) == 13


def test_the_replay_makes_the_calls_the_live_build_made(week: dict) -> None:
    fx = json.loads(FIXTURE.read_text())
    key = lambda c: tuple(sorted(c["players"]))  # noqa: E731
    made = {key(c): c for c in week["calls"]}
    for c in fx["calls"]:
        r = made[key(c)]
        assert (r["film_room"], r["pick"], r.get("edge")) == (
            c["film_room"],
            c["pick"],
            c.get("edge"),
        )
    flex = made[("4241478", "4426388")]  # Smith over Jameson, the call round 18 drew
    assert flex["film_room"] == [13.36, 11.25] and flex["edge"] == 2.11 and flex["slot"] == "FLEX"
    assert week["lineup"] == fx["lineup"] and week["my_season"] == fx["my_season"]


def test_after_inactives_the_q_tag_comes_from_the_payload_kept_before(
    week: dict, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Sunday after inactives, ESPN shows Smith active; Saturday's kept payload had him
    questionable (as on the final report), so his call still takes the Q nudge."""
    monkeypatch.setattr(httpx.Client, "send", lambda *a, **k: pytest.fail("network"))
    inp = replay.load(REPLAY)
    sun = datetime(2026, 11, 22, 16, 35, tzinfo=UTC)  # his kickoff 18:00, inactives 16:30
    flex = {}
    for status in ("active", "questionable"):
        sat = json.loads(json.dumps(week))
        sat["players"]["4241478"]["status"] = status
        p = build(replace(inp, now=sun, prior=[(inp.now, sat)]))
        flex[status] = next(c for c in p["calls"] if set(c["players"]) == {"4241478", "4426388"})
    assert flex["questionable"]["film_room"][0] == pytest.approx(
        flex["active"]["film_room"][0] + rule.weight("WR", "q_tag")["weight"], abs=0.011
    )
    q_row = next(s for s in flex["questionable"]["signals"] if s["key"] == "q_tag")
    assert q_row["reason"].startswith("Smith questionable on the final report, active today")


def test_the_replay_grades_receipts_and_draws_the_map(week: dict) -> None:
    items = week["receipts"]["items"]
    assert items and all(i["state"] == "graded" and i["caller"] == "espn" for i in items)
    assert max(i["week"] for i in items) == 10  # weeks graded by Sat of week 11
    assert week["league_map"]["trades"]


def test_the_replay_holds_no_people() -> None:
    body = replay.read_json(REPLAY / "league.json")
    assert body["id"] == 0
    assert {m["firstName"] for m in body["members"]} == {"Manager"}
    fake = re.compile(r"^\{00000000-0000-4000-8000-\d{12}\}$")
    assert all(fake.match(m["id"]) for m in body["members"])
    for t in body["teams"]:
        assert t["name"] == f"Team {t['id']}"
        assert all(fake.match(o) for o in t["owners"])
    assert all(
        "roster" not in side
        for m in body["schedule"]
        for side in (m.get("home"), m.get("away"))
        if side
    )


def test_scrub_keeps_only_what_the_writer_reads() -> None:
    body = {
        "id": 987654, "seasonId": 2026, "scoringPeriodId": 3, "status": {"x": 1},
        "settings": {"name": "L", "size": 2, "draftSettings": {}, "scoringSettings": {"s": 1},
                     "rosterSettings": {}, "scheduleSettings": {}},
        "members": [{"id": "{AAA}", "firstName": "Ann", "lastName": "Lee", "displayName": "ann",
                     "notificationSettings": []},
                    {"id": "{BBB}", "firstName": "Bo", "lastName": "Ng", "displayName": "bo"},
                    {"id": "{CCC}", "firstName": "No", "lastName": "Team", "displayName": "x"}],
        "teams": [
            {"id": 1, "name": "Ann's Aces", "abbrev": "ANN", "owners": ["{AAA}"], "primaryOwner": "{AAA}",  # noqa: E501
             "logo": "https://x/up.png", "logoType": "CUSTOM_UPLOAD", "tradeBlock": {},
             "roster": {"entries": [{"playerId": 7, "lineupSlotId": 2, "acquisitionDate": 1,
                                     "playerPoolEntry": {"id": 7, "ratings": {}, "player": {
                                         "id": 7, "fullName": "Pat Doe", "firstName": "Pat", "outlooks": {},  # noqa: E501
                                         "stats": [{"scoringPeriodId": 3, "appliedTotal": 9.0},
                                                   {"scoringPeriodId": 2, "appliedTotal": 4.0}]}}}]}},  # noqa: E501
            {"id": 2, "name": "Bo Knows", "abbrev": "BO", "owners": ["{BBB}"], "logo": "https://espn/stock.svg",  # noqa: E501
             "logoType": "VECTOR", "roster": {"entries": []}},
        ],
        "schedule": [{"id": 1, "matchupPeriodId": 1, "winner": "HOME",
                      "home": {"teamId": 1, "totalPoints": 100.0, "rosterForCurrentScoringPeriod": {"entries": []}},  # noqa: E501
                      "away": {"teamId": 2, "totalPoints": 90.0}}],
    }  # fmt: skip
    s = replay.scrub(body, week=3)
    text = json.dumps(s)
    for private in ("987654", "{AAA}", "{BBB}", "{CCC}", "Ann", "Lee", "Bo Knows", "up.png", "No"):
        assert private not in text, private
    assert [m["lastName"] for m in s["members"]] == ["1", "2"]  # the member with no team is gone
    assert s["teams"][0]["roster"]["entries"][0]["playerPoolEntry"]["player"] == {
        "id": 7, "fullName": "Pat Doe", "stats": [{"scoringPeriodId": 3, "appliedTotal": 9.0}]}  # fmt: skip  # noqa: E501
    assert s["teams"][1]["logo"] == "https://espn/stock.svg" and s["teams"][1]["abbrev"] == "BO"
    assert s["schedule"] == [{"id": 1, "matchupPeriodId": 1, "winner": "HOME",
                              "home": {"teamId": 1, "totalPoints": 100.0},
                              "away": {"teamId": 2, "totalPoints": 90.0}}]  # fmt: skip
    assert "status" not in s and set(s["settings"]) == {"name", "size", "scoringSettings",
                                                        "rosterSettings", "scheduleSettings"}  # fmt: skip  # noqa: E501
