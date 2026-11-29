"""The add-a-league endpoint (filmroom.web) with Supabase, ESPN and the writer faked."""

from __future__ import annotations

from typing import Any

import pytest
from starlette.testclient import TestClient

from filmroom import web
from filmroom.espn.client import EspnError
from filmroom.writer import league as wl
from filmroom.writer.run import FirstWeek
from filmroom.writer.supabase import Member, SupabaseError

LID = "424242"  # made up
GOOD = {"Authorization": "Bearer good"}


def _rec(w: int, lo: int) -> dict[str, Any]:
    return {"overall": {"wins": w, "losses": lo, "ties": 0}}


BODY = {
    "settings": {"name": "Group Chat"},
    "members": [
        {"id": "{A}", "firstName": "Ann", "lastName": "Lee"},
        {"id": "{B}", "displayName": "bo"},
    ],
    "teams": [
        {"id": 2, "name": "Bench Mob ", "abbrev": "BM", "primaryOwner": "{B}",
         "logoType": "CUSTOM_UPLOAD", "logo": "https://x/1.png", "record": _rec(7, 3)},
        {"id": 1, "name": "Chalk Talk", "abbrev": "CT", "primaryOwner": "{A}",
         "logo": "https://x/2.svg", "record": _rec(6, 4)},
    ],
}  # fmt: skip


class FakeSupabase:
    def __init__(self) -> None:
        self.leagues: dict[tuple[str, str, int], str] = {}
        self.members: dict[tuple[str, str], str] = {}
        self.deleted: list[str] = []
        self.down = False

    def user_of(self, token: str) -> str | None:
        if self.down:
            raise SupabaseError("GET /auth/v1/user: HTTP 500")
        return {"good": "user-1", "other": "user-2"}.get(token)

    def ensure_league(self, platform: str, external_id: str, season: int, name: str) -> str:
        return self.leagues.setdefault((platform, external_id, season), f"lg-{len(self.leagues)}")

    def ensure_member(self, league_id: str, user_id: str, team_id: str) -> None:
        self.members[(league_id, user_id)] = team_id

    def delete_account(self, user_id: str) -> int:
        self.deleted.append(user_id)
        return 1


@pytest.fixture
def app() -> tuple[TestClient, web.Deps, list[Any]]:
    seen: list[Any] = []
    logged: list[str] = []

    def espn(lid: str, season: int, cookies: dict[str, str] | None = None) -> dict[str, Any]:
        seen.append((lid, season))
        if lid == "401":
            raise EspnError("espn_preview 2026 {}: HTTP 401", 401)
        if lid == "404":
            raise EspnError("espn_preview 2026 {}: HTTP 404", 404)
        if lid == "400":
            raise EspnError("espn_preview 2026 {}: HTTP 400", 400)
        if lid == "500":
            raise EspnError("espn_preview 2026 {}: HTTP 500", 500)
        return BODY

    def first_week(sb: Any, m: Member) -> FirstWeek:
        seen.append(m)
        return FirstWeek(True, m.season, 13, 5, f"league {m.league_id[:8]} team {m.team_id}: ok")

    deps = web.Deps(FakeSupabase(), espn, first_week, lambda: 2026, log=logged.append)  # type: ignore[arg-type]
    seen.append(logged)
    return TestClient(web.create_app(deps)), deps, seen


@pytest.mark.parametrize(
    ("text", "want"),
    [
        ("424242", ("424242", None)),
        (" 424242 ", ("424242", None)),
        ("https://fantasy.espn.com/football/league?leagueId=424242&seasonId=1", ("424242", None)),
        ("fantasy.espn.com/football/team?leagueId=424242&teamId=3&seasonId=2026", ("424242", "3")),
        ("https://www.espn.com/fantasy/football/league?leagueId=424242", ("424242", None)),
        ("https://fantasy.espn.com/football/league?leagueId=424242&teamId=x", ("424242", None)),
        ("https://evil.example/football/league?leagueId=424242", None),
        ("https://espn.com.evil.example/?leagueId=424242", None),
        ("javascript://fantasy.espn.com/?leagueId=1", None),
        ("https://fantasy.espn.com/football/league", None),
        ("424242; drop table", None),
        ("", None),
        (None, None),
        (424242, None),
        ("1" * 13, None),
    ],
)
def test_a_link_gives_the_league_and_the_team_it_names(text: Any, want: Any) -> None:
    assert web.parse_link(text) == want


def test_the_preview_is_the_name_and_each_team() -> None:
    p = wl.preview(BODY)
    assert p["name"] == "Group Chat"
    assert [t["id"] for t in p["teams"]] == ["1", "2"]
    assert p["teams"][0] == {
        "id": "1", "name": "Chalk Talk", "abbrev": "CT", "manager": "Ann Lee",
        "logo": "https://x/2.svg", "record": {"wins": 6, "losses": 4, "ties": 0},
    }  # fmt: skip
    # an uploaded logo needs a login, so none; a manager with no name shows their ESPN name
    assert p["teams"][1]["logo"] is None and p["teams"][1]["manager"] == "bo"
    assert p["teams"][1]["name"] == "Bench Mob"


def test_every_route_but_health_needs_a_session(app: Any) -> None:
    client, _, _ = app
    assert client.get("/healthz").json() == {"ok": True}
    routes = [("post", "/v1/leagues/preview"), ("post", "/v1/leagues"), ("delete", "/v1/account")]
    for method, path in routes:
        for headers in ({}, {"Authorization": "Bearer nope"}, {"Authorization": "Basic good"}):
            kw = {"json": {}} if method == "post" else {}
            r = getattr(client, method)(path, headers=headers, **kw)
            assert r.status_code == 401 and r.json()["error"] == "signed_out", (path, headers)


def test_a_preview_names_the_league_its_teams_and_the_linked_team(app: Any) -> None:
    client, _, seen = app
    link = f"https://fantasy.espn.com/football/team?leagueId={LID}&teamId=2"
    r = client.post("/v1/leagues/preview", headers=GOOD, json={"link": link})
    assert r.status_code == 200
    got = r.json()
    assert got["name"] == "Group Chat" and got["season"] == 2026 and got["team_hint"] == "2"
    assert [t["name"] for t in got["teams"]] == ["Chalk Talk", "Bench Mob"]
    assert seen[1] == (LID, 2026)
    # a team the league doesn't have is no hint
    elsewhere = link.replace("teamId=2", "teamId=9")
    r = client.post("/v1/leagues/preview", headers=GOOD, json={"link": elsewhere})
    assert r.json()["team_hint"] is None


@pytest.mark.parametrize(
    ("link", "status", "code"),
    [
        ("401", 403, "private"),
        ("404", 404, "not_found"),
        ("400", 404, "not_found"),
        ("500", 502, "espn_down"),
        ("https://example.com/?leagueId=1", 400, "bad_link"),
    ],
)
def test_espns_answers_become_the_apps_words(app: Any, link: str, status: int, code: str) -> None:
    client, _, _ = app
    r = client.post("/v1/leagues/preview", headers=GOOD, json={"link": link})
    assert (r.status_code, r.json()["error"]) == (status, code)
    assert r.json()["message"] == web.MESSAGES[code]
    assert link not in r.text or code == "bad_link"  # no league ID echoed back


def test_a_body_that_isnt_a_json_object_is_refused(app: Any) -> None:
    client, _, _ = app
    for content in (b"[1]", b"not json", b"{" + b" " * 5000 + b"}"):
        r = client.post("/v1/leagues/preview", headers=GOOD, content=content)
        assert r.json()["error"] == "bad_request"


def test_saving_fills_both_tables_and_writes_the_first_week(app: Any) -> None:
    client, deps, seen = app
    r = client.post("/v1/leagues", headers=GOOD, json={"link": LID, "team_id": "1"})
    assert r.status_code == 200
    assert r.json() == {
        "league": {"id": "lg-0", "name": "Group Chat"}, "team_id": "1", "season": 2026,
        "week": {"written": True, "week": 13, "calls": 5},
    }  # fmt: skip
    assert deps.supabase.leagues == {("espn", LID, 2026): "lg-0"}
    assert deps.supabase.members == {("lg-0", "user-1"): "1"}
    m = seen[-1]
    got = (m.league_id, m.user_id, m.team_id, m.external_id, m.season)
    assert got == ("lg-0", "user-1", "1", LID, 2026)
    # one log line, naming our league row, never ESPN's league ID
    logged = seen[0]
    assert len(logged) == 1 and LID not in logged[0]
    # a second user in the same league shares the row; changing team updates the membership
    other = {"Authorization": "Bearer other"}
    client.post("/v1/leagues", headers=other, json={"link": LID, "team_id": "2"})
    client.post("/v1/leagues", headers=GOOD, json={"link": LID, "team_id": "2"})
    assert deps.supabase.members == {("lg-0", "user-1"): "2", ("lg-0", "user-2"): "2"}


def test_a_team_not_in_the_league_isnt_saved(app: Any) -> None:
    client, deps, _ = app
    for team in ("9", None, ""):
        r = client.post("/v1/leagues", headers=GOOD, json={"link": LID, "team_id": team})
        assert (r.status_code, r.json()["error"]) == (400, "bad_team")
    assert deps.supabase.members == {}


def test_a_first_week_that_fails_still_saves_the_league(app: Any) -> None:
    client, deps, seen = app

    def broken(sb: Any, m: Member) -> FirstWeek:
        raise TimeoutError("another writer holds the lock")

    deps.first_week = broken
    r = client.post("/v1/leagues", headers=GOOD, json={"link": LID, "team_id": "1"})
    assert r.status_code == 200 and r.json()["week"] == {"written": False, "week": None, "calls": 0}
    assert deps.supabase.members == {("lg-0", "user-1"): "1"}
    assert "first week not written (TimeoutError)" in seen[0][-1]


def test_deleting_the_account(app: Any) -> None:
    client, deps, _ = app
    r = client.delete("/v1/account", headers=GOOD)
    assert r.json() == {"deleted": True, "leagues_removed": 1}
    assert deps.supabase.deleted == ["user-1"]


def test_supabase_down_is_the_servers_problem_not_a_sign_out(app: Any) -> None:
    client, deps, _ = app
    deps.supabase.down = True
    r = client.post("/v1/leagues/preview", headers=GOOD, json={"link": LID})
    assert (r.status_code, r.json()["error"]) == (503, "server")


def test_too_many_previews_slow_you_down(app: Any) -> None:
    client, deps, _ = app
    t = [0.0]
    deps.previews = web.Limiter(2, 600, clock=lambda: t[0])

    def ask() -> int:
        return client.post("/v1/leagues/preview", headers=GOOD, json={"link": LID}).status_code

    codes = [ask() for _ in range(3)]
    assert codes == [200, 200, 429]
    # another user has their own allowance; and it comes back after the window
    assert client.post("/v1/leagues/preview", headers={"Authorization": "Bearer other"},
                       json={"link": LID}).status_code == 200  # fmt: skip
    t[0] = 601
    assert ask() == 200
