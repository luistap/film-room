"""The add-a-league endpoint (decided Nov 28, Luis: a small web endpoint in the Python server
on Railway, running inside the tick's service so it shares the writer's volume).

Every route but ``/healthz`` needs ``Authorization: Bearer <the user's Supabase access
token>``, which Supabase Auth checks (``Supabase.user_of``). JSON in and out:

- ``POST /v1/leagues/preview`` ``{"link": "<an ESPN league link or ID>"}``: the league's
  name and teams, and the team the link points at when it names one (``team_hint``).
- ``POST /v1/leagues`` ``{"link": "...", "team_id": "3"}``: saves the league and your team
  (``leagues``, ``league_members``), then writes your first week at once.
- ``DELETE /v1/account``: deletes the account and every row of it, and any of its leagues
  no one else is in.

Public ESPN leagues only, for now (Luis, Nov 28); a private one answers ``private``, and its
ESPN sign-in sheet comes next. ESPN league IDs never reach a log line or an error message.
"""

from __future__ import annotations

import json
import re
import sys
import time
from collections import deque
from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any
from urllib.parse import parse_qs, urlsplit

from starlette.applications import Starlette
from starlette.concurrency import run_in_threadpool
from starlette.requests import Request
from starlette.responses import JSONResponse, Response
from starlette.routing import Route

from filmroom.espn.client import EspnError, EspnLeague
from filmroom.store import iso_z, utc_now
from filmroom.writer import league as wl
from filmroom.writer import run as wr
from filmroom.writer.supabase import Member, Supabase, SupabaseError

BODY_MAX = 4096  # bytes
LINK_MAX = 500
ESPN_ID = re.compile(r"^\d{1,12}$")

MESSAGES = {
    "signed_out": "Sign in again.",
    "bad_request": "The app sent something the server can't read.",
    "bad_link": "That isn't an ESPN league link or league ID.",
    "not_found": "ESPN has no league with that ID this season.",
    "private": "That league is private: ESPN only shows it to its members.",
    "bad_team": "That team isn't in this league.",
    "slow_down": "Too many tries. Wait a few minutes.",
    "espn_down": "ESPN didn't answer. Try again in a minute.",
    "server": "Film Room's server had a problem. Try again in a minute.",
}


class Refusal(Exception):
    def __init__(self, status: int, code: str) -> None:
        super().__init__(code)
        self.status, self.code = status, code


def parse_link(text: Any) -> tuple[str, str | None] | None:
    """An ESPN league ID and the team it names, from a league ID or any espn.com link that
    carries ``leagueId`` (the league page, a team page, an invite). None when it's neither."""
    if not isinstance(text, str):
        return None
    text = text.strip()
    if not text or len(text) > LINK_MAX:
        return None
    if ESPN_ID.match(text):
        return text, None
    u = urlsplit(text if "://" in text else f"https://{text}")
    host = (u.hostname or "").lower()
    if u.scheme not in ("http", "https") or not (host == "espn.com" or host.endswith(".espn.com")):
        return None
    q = parse_qs(u.query)
    lid = (q.get("leagueId") or [""])[0]
    if not ESPN_ID.match(lid):
        return None
    tid = (q.get("teamId") or [""])[0]
    return lid, tid if ESPN_ID.match(tid) else None


class Limiter:
    """At most ``n`` calls per ``per`` seconds for each user (in memory: one process)."""

    def __init__(self, n: int, per: float, clock: Callable[[], float] = time.monotonic) -> None:
        self.n, self.per, self.clock = n, per, clock
        self.hits: dict[str, deque[float]] = {}

    def allow(self, key: str) -> bool:
        now = self.clock()
        q = self.hits.setdefault(key, deque())
        while q and now - q[0] > self.per:
            q.popleft()
        if len(q) >= self.n:
            return False
        q.append(now)
        return True


@dataclass
class Deps:
    """What the routes call, swappable in tests."""

    supabase: Supabase
    espn_preview: Callable[[str, int], dict[str, Any]]  # (league ID, season) -> ESPN's body
    first_week: Callable[[Supabase, Member], wr.FirstWeek]
    season: Callable[[], int]
    log: Callable[[str], None] = field(default=lambda line: print(line, flush=True))
    previews: Limiter = field(default_factory=lambda: Limiter(30, 600))
    saves: Limiter = field(default_factory=lambda: Limiter(10, 600))


def espn_preview(league_id: str, season: int) -> dict[str, Any]:
    client = EspnLeague(league_id, None)  # keeps nothing: the league may never be saved
    try:
        return wl.read_preview(client, season)
    finally:
        client.close()


def default_deps() -> Deps:
    return Deps(
        supabase=Supabase(),
        espn_preview=espn_preview,
        first_week=wr.first_week,
        season=lambda: wr.season_of(utc_now()),
    )


def create_app(deps: Deps | None = None) -> Starlette:
    deps = deps or default_deps()

    def fail(r: Refusal) -> JSONResponse:
        return JSONResponse({"error": r.code, "message": MESSAGES[r.code]}, status_code=r.status)

    async def user_of(request: Request) -> str:
        auth = request.headers.get("authorization", "")
        token = auth[7:].strip() if auth[:7].lower() == "bearer " else ""
        if not token:
            raise Refusal(401, "signed_out")
        try:
            user = await run_in_threadpool(deps.supabase.user_of, token)
        except SupabaseError:
            raise Refusal(503, "server") from None
        if not user:
            raise Refusal(401, "signed_out")
        return user

    async def body_of(request: Request) -> dict[str, Any]:
        raw = await request.body()
        if len(raw) > BODY_MAX:
            raise Refusal(413, "bad_request")
        try:
            body = json.loads(raw or b"{}")
        except ValueError:
            raise Refusal(400, "bad_request") from None
        if not isinstance(body, dict):
            raise Refusal(400, "bad_request")
        return body

    async def read_league(link: Any) -> tuple[str, str | None, int, dict[str, Any]]:
        parsed = parse_link(link)
        if parsed is None:
            raise Refusal(400, "bad_link")
        lid, hint = parsed
        season = deps.season()
        try:
            body = await run_in_threadpool(deps.espn_preview, lid, season)
            shown = wl.preview(body)
        except EspnError as e:
            if e.status == 401:
                raise Refusal(403, "private") from None
            if e.status in (400, 404):  # 400: an ID past ESPN's range ("Invalid parameter")
                raise Refusal(404, "not_found") from None
            raise Refusal(502, "espn_down") from None
        except (KeyError, TypeError, ValueError):
            raise Refusal(502, "espn_down") from None
        return lid, hint, season, shown

    async def healthz(request: Request) -> Response:
        return JSONResponse({"ok": True})

    async def preview(request: Request) -> Response:
        try:
            user = await user_of(request)
            if not deps.previews.allow(user):
                raise Refusal(429, "slow_down")
            body = await body_of(request)
            _, hint, season, shown = await read_league(body.get("link"))
        except Refusal as r:
            return fail(r)
        ids = {t["id"] for t in shown["teams"]}
        return JSONResponse({
            "platform": "espn",
            "season": season,
            "name": shown["name"],
            "teams": shown["teams"],
            "team_hint": hint if hint in ids else None,
        })  # fmt: skip

    async def save(request: Request) -> Response:
        try:
            user = await user_of(request)
            if not deps.saves.allow(user):
                raise Refusal(429, "slow_down")
            body = await body_of(request)
            lid, _, season, shown = await read_league(body.get("link"))
            team = str(body.get("team_id") or "")
            if team not in {t["id"] for t in shown["teams"]}:
                raise Refusal(400, "bad_team")
            try:
                key = await run_in_threadpool(
                    deps.supabase.ensure_league, "espn", lid, season, shown["name"]
                )
                await run_in_threadpool(deps.supabase.ensure_member, key, user, team)
            except SupabaseError:
                raise Refusal(503, "server") from None
        except Refusal as r:
            return fail(r)
        member = Member(key, user, team, "espn", lid, season)
        week: dict[str, Any] = {"written": False, "week": None, "calls": 0}
        try:
            fw = await run_in_threadpool(deps.first_week, deps.supabase, member)
            week = {"written": fw.written, "week": fw.week, "calls": fw.calls}
            deps.log(f"{iso_z(utc_now())} web: saved; {fw.line}")
        except Exception as e:  # the league is saved; the hourly writer catches up
            deps.log(
                f"{iso_z(utc_now())} web: saved league {key[:8]} team {team}; "
                f"first week not written ({type(e).__name__})"
            )
        return JSONResponse({
            "league": {"id": key, "name": shown["name"]},
            "team_id": team,
            "season": season,
            "week": week,
        })  # fmt: skip

    async def delete_account(request: Request) -> Response:
        try:
            user = await user_of(request)
            try:
                gone = await run_in_threadpool(deps.supabase.delete_account, user)
            except SupabaseError:
                raise Refusal(503, "server") from None
        except Refusal as r:
            return fail(r)
        deps.log(f"{iso_z(utc_now())} web: deleted an account and {gone} leagues")
        return JSONResponse({"deleted": True, "leagues_removed": gone})

    return Starlette(
        routes=[
            Route("/healthz", healthz, methods=["GET"]),
            Route("/v1/leagues/preview", preview, methods=["POST"]),
            Route("/v1/leagues", save, methods=["POST"]),
            Route("/v1/account", delete_account, methods=["DELETE"]),
        ]
    )


def serve(port: int) -> None:
    import uvicorn

    print(f"{iso_z(utc_now())} web: listening on {port}", file=sys.stderr, flush=True)
    uvicorn.run(
        create_app(),
        host="0.0.0.0",  # noqa: S104 (Railway's proxy reaches the container on its own network)
        port=port,
        proxy_headers=True,
        forwarded_allow_ips="*",
        server_header=False,
        log_level="warning",
    )
