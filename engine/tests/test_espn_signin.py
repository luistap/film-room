"""Adding ESPN leagues by signing in to ESPN (Nov 29): the fan profile, the owned team, and
the endpoint's sign-in routes, with ESPN, Supabase and the writer faked."""

from __future__ import annotations

from typing import Any

import pytest
from starlette.testclient import TestClient

from filmroom import web
from filmroom.espn import fans
from filmroom.espn.client import EspnError
from filmroom.writer import league as wl
from filmroom.writer.run import FirstWeek
from filmroom.writer.supabase import Member

SWID = "{AAAAAAAA-1111-2222-3333-444444444444}"
OTHER = "{BBBBBBBB-1111-2222-3333-444444444444}"
S2 = "AEB%2Bmade-up%2Bcookie%2Bvalue%3D%3D0123456789"
GOOD = {"Authorization": "Bearer good"}


def entry(game: int, season: int, *leagues: str) -> dict[str, Any]:
    groups = [{"groupId": int(lid), "groupName": "x"} for lid in leagues]
    meta = {"entry": {"gameId": game, "abbrev": "FFL" if game == 1 else "FLB",
                      "seasonId": season, "entryId": 3, "groups": groups}}  # fmt: skip
    return {"metaData": meta}


PROFILE = {
    "id": SWID,
    "anon": False,
    "preferences": [
        entry(1, 2026, "111", "222"),  # football this season: two leagues
        entry(1, 2025, "999"),  # last season
        entry(2, 2026, "888"),  # baseball
        {"metaData": {}},  # not a fantasy entry
        entry(1, 2026, "111"),  # listed twice
    ],
}


def league(*teams: tuple[int, str, list[str]]) -> dict[str, Any]:
    return {
        "settings": {"name": "Work League"},
        "members": [],
        "teams": [
            {"id": i, "name": n, "abbrev": n[:3].upper(), "owners": o,
             "primaryOwner": o[0] if o else None,
             "record": {"overall": {"wins": 1, "losses": 2, "ties": 0}}}
            for i, n, o in teams
        ],
    }  # fmt: skip


LEAGUES = {
    "111": league((1, "Mine", [SWID.lower()]), (2, "Theirs", [OTHER])),  # private: cookies needed
    "222": league((1, "Theirs", [OTHER])),  # the fan has no team here (a co-owner left?)
}


# ---------- the fan profile ----------


def test_the_cookies_have_to_look_like_espns() -> None:
    assert fans.valid(SWID, S2)
    assert not fans.valid("AAAAAAAA-1111-2222-3333-444444444444", S2)  # no braces
    assert not fans.valid(SWID, "short")
    assert not fans.valid(SWID, S2 + "; other=1")  # no smuggled cookie
    assert not fans.valid(None, S2) and not fans.valid(SWID, 5)


def test_a_signed_in_fan_is_the_swid_and_not_anonymous() -> None:
    assert fans.signed_in(PROFILE, SWID) and fans.signed_in(PROFILE, SWID.lower())
    assert not fans.signed_in({**PROFILE, "anon": True}, SWID)
    assert not fans.signed_in(PROFILE, OTHER)


def test_this_seasons_football_leagues_once_each() -> None:
    assert fans.football_leagues(PROFILE, 2026) == ["111", "222"]
    assert fans.football_leagues(PROFILE, 2025) == ["999"]
    assert fans.football_leagues({"preferences": None}, 2026) == []


def test_the_shape_has_no_values() -> None:
    got = fans.shape(PROFILE)
    assert got["preferences"] == 5 and got["games"] == ["1", "2"] and "groups" in got["entry_keys"]
    assert "111" not in str(got) and SWID not in str(got)


def test_the_fans_team_is_the_one_they_own() -> None:
    assert wl.team_of(LEAGUES["111"], SWID) == "1"
    assert wl.team_of(LEAGUES["222"], SWID) is None


# ---------- the routes ----------


class FakeSupabase:
    def __init__(self) -> None:
        self.logins: dict[str, dict[str, str]] = {}
        self.leagues: dict[str, str] = {}
        self.members: dict[tuple[str, str], str] = {}

    def user_of(self, token: str) -> str | None:
        return {"good": "user-1"}.get(token)

    def set_espn_login(self, user_id: str, swid: str, espn_s2: str) -> None:
        self.logins[user_id] = {"SWID": swid, "espn_s2": espn_s2}

    def espn_login(self, user_id: str) -> dict[str, str] | None:
        return self.logins.get(user_id)

    def external_ids_of(self, user_id: str) -> set[str]:
        return {lid for lid, key in self.leagues.items() if (key, user_id) in self.members}

    def ensure_league(self, platform: str, external_id: str, season: int, name: str) -> str:
        return self.leagues.setdefault(external_id, f"lg-{external_id}")

    def ensure_member(self, league_id: str, user_id: str, team_id: str) -> None:
        self.members[(league_id, user_id)] = team_id


@pytest.fixture
def app() -> tuple[TestClient, web.Deps, dict[str, Any]]:
    seen: dict[str, Any] = {"reads": [], "logged": [], "weeks": []}
    prof = {"value": PROFILE}

    def espn(lid: str, season: int, cookies: dict[str, str] | None = None) -> dict[str, Any]:
        seen["reads"].append((lid, cookies))
        if lid == "111" and not cookies:
            raise EspnError("espn_preview 2026 {}: HTTP 401", 401)
        if lid == "401":
            raise EspnError("espn_preview 2026 {}: HTTP 401", 401)
        return LEAGUES[lid]

    def fan_profile(swid: str, s2: str) -> dict[str, Any]:
        if prof["value"] is None:
            raise fans.FanError("fan profile: HTTP 503", 503)
        return prof["value"]

    def first_week(sb: Any, m: Member) -> FirstWeek:
        seen["weeks"].append(m)
        return FirstWeek(True, m.season, 13, 4, f"league {m.league_id[:8]} team {m.team_id}: ok")

    deps = web.Deps(FakeSupabase(), espn, first_week, lambda: 2026, fan_profile=fan_profile,
                    log=seen["logged"].append)  # type: ignore[arg-type]  # fmt: skip
    seen["profile"] = prof
    return TestClient(web.create_app(deps)), deps, seen


def signin(client: TestClient, swid: str = SWID, s2: str = S2) -> Any:
    return client.post("/v1/espn/signin", headers=GOOD, json={"swid": swid, "espn_s2": s2})


def test_signing_in_keeps_the_login_and_lists_the_leagues(app: Any) -> None:
    client, deps, seen = app
    r = signin(client)
    assert r.status_code == 200
    got = r.json()["leagues"]
    assert [(lg["league_id"], lg["name"], lg["size"], lg["added"]) for lg in got] == [
        ("111", "Work League", 2, False),
        ("222", "Work League", 1, False),
    ]
    assert got[0]["team"]["name"] == "Mine" and got[1]["team"] is None
    assert deps.supabase.logins == {"user-1": {"SWID": SWID, "espn_s2": S2}}
    # each league is read with the sign-in, so a private one reads too
    assert all(c == {"SWID": SWID, "espn_s2": S2} for _, c in seen["reads"])
    # the log has a count, never the cookies or league IDs
    assert seen["logged"] == [seen["logged"][0]] and "2 football leagues" in seen["logged"][0]
    assert (
        SWID not in seen["logged"][0]
        and S2 not in seen["logged"][0]
        and "111" not in seen["logged"][0]
    )


def test_a_sign_in_espn_doesnt_know_is_refused_and_not_kept(app: Any) -> None:
    client, deps, seen = app
    seen["profile"]["value"] = {**PROFILE, "anon": True}
    r = signin(client)
    assert (r.status_code, r.json()["error"]) == (401, "espn_signed_out")
    assert deps.supabase.logins == {}
    for swid, s2 in ((SWID[1:-1], S2), (SWID, "x")):
        assert signin(client, swid, s2).json()["error"] == "bad_login"
    seen["profile"]["value"] = None
    assert signin(client).json()["error"] == "espn_down"
    assert deps.supabase.logins == {}


def test_adding_a_league_takes_the_team_espn_says_is_yours(app: Any) -> None:
    client, deps, seen = app
    signin(client)
    r = client.post("/v1/espn/leagues", headers=GOOD, json={"league_id": "111"})
    assert r.status_code == 200
    assert r.json()["team_id"] == "1" and r.json()["week"] == {
        "written": True,
        "week": 13,
        "calls": 4,
    }
    assert deps.supabase.members == {("lg-111", "user-1"): "1"}
    assert seen["weeks"][-1].external_id == "111"
    # listed again, it shows as added
    again = client.get("/v1/espn/leagues", headers=GOOD).json()["leagues"]
    assert [lg["added"] for lg in again] == [True, False]


def test_a_league_without_your_team_or_your_sign_in_isnt_added(app: Any) -> None:
    client, deps, _ = app
    r = client.post("/v1/espn/leagues", headers=GOOD, json={"league_id": "111"})
    assert (r.status_code, r.json()["error"]) == (404, "no_espn")
    assert client.get("/v1/espn/leagues", headers=GOOD).json()["error"] == "no_espn"
    signin(client)
    r = client.post("/v1/espn/leagues", headers=GOOD, json={"league_id": "222"})
    assert (r.status_code, r.json()["error"]) == (403, "not_your_league")
    r = client.post("/v1/espn/leagues", headers=GOOD, json={"league_id": "401"})
    assert (r.status_code, r.json()["error"]) == (401, "espn_signed_out")
    for bad in ("12a", 111, None, "1" * 13):
        assert (
            client.post("/v1/espn/leagues", headers=GOOD, json={"league_id": bad}).json()["error"]
            == "bad_link"
        )
    assert deps.supabase.members == {}


def test_the_sign_in_routes_need_a_session(app: Any) -> None:
    client, _, _ = app
    assert client.post("/v1/espn/signin", json={"swid": SWID, "espn_s2": S2}).status_code == 401
    assert client.get("/v1/espn/leagues").status_code == 401
    assert client.post("/v1/espn/leagues", json={"league_id": "111"}).status_code == 401
