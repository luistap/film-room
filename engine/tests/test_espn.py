from __future__ import annotations

import json
from pathlib import Path

import httpx
import pytest
from conftest import fixture_json

from filmroom.espn.client import EspnError, EspnLeague, last_completed_week
from filmroom.espn.parse import player_weeks, stored_player_weeks
from filmroom.store import RawStore

LEAGUE = "424242"  # stand-in; the real ID lives only in secrets/espn.env


def test_player_weeks_reads_only_the_requested_week():
    rows = player_weeks(fixture_json("espn", "boxscore_synthetic.json"), 2026, 3)
    by_id = {r["espn_id"]: r for r in rows}
    assert set(by_id) == {101, 102, 103, -16001}
    wr = by_id[101]
    assert (wr["position"], wr["slot"], wr["projected"], wr["actual"]) == ("WR", "WR", 12.1, 18.4)
    # Projected but no actual row: didn't play, scored 0.
    assert (by_id[102]["projected"], by_id[102]["actual"]) == (9.0, 0.0)
    # No stats for the week at all (bye): both missing, not zero.
    assert (by_id[103]["projected"], by_id[103]["actual"]) == (None, None)
    assert by_id[-16001]["position"] == "D/ST"
    assert {r["team_id"] for r in rows} == {1, 2}


def test_stored_player_weeks_uses_the_newest_read(tmp_path: Path):
    store = RawStore(tmp_path / "espn")
    body = fixture_json("espn", "boxscore_synthetic.json")
    meta = {"season": 2026, "week": 3}
    store.put(json.dumps(body).encode(), kind="espn_boxscore", url="u", status=200, meta=meta)
    corrected = json.loads(json.dumps(body))
    corrected["schedule"][1]["home"]["rosterForCurrentScoringPeriod"]["entries"][0][
        "playerPoolEntry"
    ]["player"]["stats"][0]["appliedTotal"] = 19.4  # Tuesday stat correction
    store.put(json.dumps(corrected).encode(), kind="espn_boxscore", url="u", status=200, meta=meta)
    df = stored_player_weeks(store)
    assert df.height == 4
    assert df.filter(df["espn_id"] == 101)["actual"].item() == 19.4


def make_league(tmp_path: Path, handler) -> EspnLeague:
    client = httpx.Client(transport=httpx.MockTransport(handler))
    return EspnLeague(LEAGUE, RawStore(tmp_path / "espn"), client=client, pause=0)


def test_league_id_stays_out_of_manifest_and_errors(tmp_path: Path):
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.params.get("scoringPeriodId") == "4":
            return httpx.Response(404, json={"messages": ["not found"]})
        return httpx.Response(200, json={"id": int(LEAGUE), "schedule": []})

    league = make_league(tmp_path, handler)
    league.boxscore(2026, 3)
    with pytest.raises(EspnError) as err:
        league.boxscore(2026, 4)
    assert LEAGUE not in str(err.value)
    manifest = (tmp_path / "espn" / "manifest.jsonl").read_text()
    assert LEAGUE not in manifest
    assert manifest.count("{league}") == 2
    recs = list(league.store.records("espn_boxscore"))
    assert [(r.meta["week"], r.status) for r in recs] == [(3, 200), (4, 404)]


def test_transport_errors_are_redacted(tmp_path: Path):
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError(f"cannot reach {request.url}", request=request)

    league = make_league(tmp_path, handler)
    with pytest.raises(EspnError) as err:
        league.settings(2026)
    assert LEAGUE not in str(err.value)
    assert "{league}" in str(err.value)


def test_missing_league_id_is_refused(tmp_path: Path):
    with pytest.raises(EspnError):
        EspnLeague("", RawStore(tmp_path / "espn"))


def test_last_completed_week():
    assert last_completed_week({"latestScoringPeriod": 10, "finalScoringPeriod": 17}) == 9
    assert last_completed_week({"latestScoringPeriod": 1, "finalScoringPeriod": 17}) == 0
    assert last_completed_week({"isActive": False, "finalScoringPeriod": 17}) == 17
