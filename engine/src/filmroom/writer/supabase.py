"""Supabase over REST with the server's secret key (service role): read leagues and members,
upsert week rows, and the one-time setup of a user, a league and a membership.

The key comes from ``SUPABASE_SECRET_KEY`` (secrets/supabase.env locally, a Railway
variable on the server) and is never printed. A new-style secret key (``sb_secret_...``)
goes in the ``apikey`` header only; a legacy service_role JWT also goes in
``Authorization``.
"""

from __future__ import annotations

import json
import os
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any

import httpx

from filmroom.store import iso_z


class SupabaseError(RuntimeError):
    """A Supabase call failed. The message never carries the key."""


@dataclass(frozen=True)
class Member:
    league_id: str  # leagues.id (uuid)
    user_id: str
    team_id: str
    platform: str
    external_id: str  # the platform's league ID: never print it
    season: int


class Supabase:
    def __init__(self, url: str | None = None, key: str | None = None) -> None:
        url = url or os.environ.get("SUPABASE_URL", "")
        key = key or os.environ.get("SUPABASE_SECRET_KEY", "")
        if not url or not key:
            raise SupabaseError(
                "SUPABASE_URL and SUPABASE_SECRET_KEY are not set; "
                "run under with-secrets ../secrets/supabase.env"
            )
        headers = {"apikey": key, "Content-Type": "application/json"}
        if key.startswith("eyJ"):  # a legacy JWT key
            headers["Authorization"] = f"Bearer {key}"
        self.client = httpx.Client(base_url=url.rstrip("/"), headers=headers, timeout=30)

    def close(self) -> None:
        self.client.close()

    def _call(self, method: str, path: str, *, redact: tuple[str, ...] = (), **kw: Any) -> Any:
        try:
            resp = self.client.request(method, path, **kw)
        except httpx.HTTPError as e:
            raise SupabaseError(f"{method} {path}: {type(e).__name__}") from None
        if resp.status_code >= 300:
            text = resp.text[:300]
            for r in redact:  # an error body can echo a value back (the league ID)
                text = text.replace(r, "{redacted}")
            raise SupabaseError(f"{method} {path}: HTTP {resp.status_code} {text}")
        return resp.json() if resp.content else None

    # ---------- what the writer reads and writes ----------

    def members(
        self, season: int, platform: str = "espn", user_id: str | None = None
    ) -> list[Member]:
        """Every member with a team in this season's leagues (or one user's memberships)."""
        params = {
            "select": "league_id,user_id,team_id,leagues!inner(platform,external_id,season)",
            "leagues.season": f"eq.{season}",
            "leagues.platform": f"eq.{platform}",
        }
        if user_id is not None:
            params["user_id"] = f"eq.{user_id}"
        rows = self._call("GET", "/rest/v1/league_members", params=params)
        return [
            Member(
                r["league_id"],
                r["user_id"],
                str(r["team_id"]),
                r["leagues"]["platform"],
                r["leagues"]["external_id"],
                r["leagues"]["season"],
            )  # fmt: skip
            for r in rows
            if r["team_id"] is not None
        ]

    def members_of(self, user_id: str, season: int, platform: str = "espn") -> list[Member]:
        return self.members(season, platform, user_id)

    def upsert_week(self, m: Member, season: int, week: int, payload: dict[str, Any]) -> None:
        row = {
            "league_id": m.league_id, "user_id": m.user_id, "season": season, "week": week,
            "schema_version": payload["schema_version"], "payload": payload,
            "updated_at": iso_z(datetime.now(UTC)),
        }  # fmt: skip
        self._call(
            "POST",
            "/rest/v1/week_payloads",
            json=[row],
            headers={"Prefer": "resolution=merge-duplicates,return=minimal"},
        )

    def week_row(self, m: Member, season: int, week: int) -> dict[str, Any] | None:
        rows = self._call(
            "GET",
            "/rest/v1/week_payloads",
            params={
                "select": "season,week,schema_version,updated_at,payload->>generated_at",
                "league_id": f"eq.{m.league_id}",
                "user_id": f"eq.{m.user_id}",
                "season": f"eq.{season}",
                "week": f"eq.{week}",
            },  # fmt: skip
        )
        return rows[0] if rows else None

    def last_written(self, user_id: str) -> dict[str, datetime]:
        """When each of the user's leagues last had a week row written (leagues.id -> time)."""
        rows = self._call(
            "GET",
            "/rest/v1/week_payloads",
            params={"select": "league_id,updated_at", "user_id": f"eq.{user_id}"},
        )
        out: dict[str, datetime] = {}
        for r in rows:
            t = datetime.fromisoformat(r["updated_at"].replace("Z", "+00:00"))
            if r["league_id"] not in out or t > out[r["league_id"]]:
                out[r["league_id"]] = t
        return out

    # ---------- storage (the logos bucket) ----------

    def upload(self, bucket: str, name: str, body: bytes, content_type: str, max_age: int) -> None:
        """Put one file in a bucket, replacing any file of that name."""
        self._call(
            "POST",
            f"/storage/v1/object/{bucket}/{name}",
            content=body,
            headers={
                "Content-Type": content_type,
                "x-upsert": "true",
                "cache-control": f"max-age={max_age}",
            },  # fmt: skip
        )

    def public_url(self, bucket: str, name: str) -> str:
        return f"{str(self.client.base_url).rstrip('/')}/storage/v1/object/public/{bucket}/{name}"

    # ---------- one-time setup (hosted changes: Luis's OK, Nov 23) ----------

    def find_user(self, email: str) -> str | None:
        page = 1
        while True:
            body = self._call("GET", "/auth/v1/admin/users", params={"page": page, "per_page": 200})
            users = body.get("users", []) if isinstance(body, dict) else body
            for u in users:
                if (u.get("email") or "").lower() == email.lower():
                    return u["id"]
            if len(users) < 200:
                return None
            page += 1

    def create_user(self, email: str, note: str) -> str:
        """A user with no password and no sign-in method of its own (the app's sign-in is
        decided later); the email is confirmed so nothing is sent to it."""
        body = self._call(
            "POST",
            "/auth/v1/admin/users",
            json={"email": email, "email_confirm": True, "user_metadata": {"note": note}},
        )
        return body["id"]

    def ensure_league(self, platform: str, external_id: str, season: int, name: str) -> str:
        rows = self._call(
            "POST",
            "/rest/v1/leagues",
            params={"on_conflict": "platform,external_id,season"},
            redact=(external_id,),
            json=[
                {"platform": platform, "external_id": external_id, "season": season, "name": name}
            ],  # fmt: skip
            headers={"Prefer": "resolution=merge-duplicates,return=representation"},
        )
        return rows[0]["id"]

    def ensure_member(self, league_id: str, user_id: str, team_id: str) -> None:
        self._call(
            "POST",
            "/rest/v1/league_members",
            json=[{"league_id": league_id, "user_id": user_id, "team_id": team_id}],
            headers={"Prefer": "resolution=merge-duplicates,return=minimal"},
        )

    # ---------- the add-a-league endpoint (Nov 28) ----------

    def user_of(self, access_token: str) -> str | None:
        """The user a session belongs to, checked by Supabase Auth itself (``/auth/v1/user``
        rejects an expired, forged or signed-out token), or None."""
        try:
            resp = self.client.get(
                "/auth/v1/user", headers={"Authorization": f"Bearer {access_token}"}
            )
        except httpx.HTTPError as e:
            raise SupabaseError(f"GET /auth/v1/user: {type(e).__name__}") from None
        if resp.status_code in (401, 403):
            return None
        if resp.status_code != 200:
            raise SupabaseError(f"GET /auth/v1/user: HTTP {resp.status_code}")
        return (resp.json() or {}).get("id")

    def leagues_of(self, user_id: str) -> list[str]:
        rows = self._call(
            "GET",
            "/rest/v1/league_members",
            params={"select": "league_id", "user_id": f"eq.{user_id}"},
        )
        return [r["league_id"] for r in rows]

    def delete_account(self, user_id: str) -> int:
        """Deletes the user (their memberships, league logins, week rows and push tokens go
        with it: every table's user_id cascades), then any of their leagues no one else is
        in. Returns how many leagues went."""
        leagues = self.leagues_of(user_id)
        self._call("DELETE", f"/auth/v1/admin/users/{user_id}")
        gone = 0
        for lid in leagues:
            left = self._call(
                "GET",
                "/rest/v1/league_members",
                params={"select": "user_id", "league_id": f"eq.{lid}", "limit": "1"},
            )
            if not left:
                self._call("DELETE", "/rest/v1/leagues", params={"id": f"eq.{lid}"})
                gone += 1
        return gone

    def external_ids_of(self, user_id: str) -> set[str]:
        """The platform league IDs of the user's leagues (to mark what's already added)."""
        rows = self._call(
            "GET",
            "/rest/v1/league_members",
            params={"select": "leagues(external_id)", "user_id": f"eq.{user_id}"},
        )
        return {r["leagues"]["external_id"] for r in rows if r.get("leagues")}

    # ---------- ESPN sign-ins, one per user, in Vault (Nov 29) ----------

    def set_espn_login(self, user_id: str, swid: str, espn_s2: str) -> None:
        login = json.dumps({"SWID": swid, "espn_s2": espn_s2})
        self._call(
            "POST",
            "/rest/v1/rpc/set_espn_login",
            redact=(swid, espn_s2),
            json={"p_user_id": user_id, "p_login": login},
        )

    def espn_login(self, user_id: str) -> dict[str, str] | None:
        """The user's ESPN cookies ({"SWID", "espn_s2"}), or None. A credential: never print."""
        raw = self._call("POST", "/rest/v1/rpc/get_espn_login", json={"p_user_id": user_id})
        if not raw:
            return None
        login = json.loads(raw)
        return {"SWID": login["SWID"], "espn_s2": login["espn_s2"]}

    def delete_espn_login(self, user_id: str) -> None:
        """Sign out of ESPN (Nov 30): the row goes, and its trigger deletes the Vault secret."""
        self._call("DELETE", "/rest/v1/espn_logins", params={"user_id": f"eq.{user_id}"})

    # ---------- the demo account's sign-in (Luis, Nov 24) ----------

    def email_of(self, user_id: str) -> str:
        """A user's email, from the admin API (never printed)."""
        email = (self._call("GET", f"/auth/v1/admin/users/{user_id}") or {}).get("email")
        if not email:
            raise SupabaseError("that user has no email")
        return email

    def session_for(self, email: str) -> dict[str, Any]:
        """A new session for an existing user, without a password: the admin API makes a
        one-time magic-link token (nothing is emailed) and ``/verify`` spends it at once.
        Only for the demo account, which has no password and no sign-in of its own; the
        returned tokens are credentials, never printed. Works with sign-ups off."""
        link = self._call(
            "POST", "/auth/v1/admin/generate_link", json={"type": "magiclink", "email": email}
        )
        hashed = link.get("hashed_token") or link.get("properties", {}).get("hashed_token")
        if not hashed:
            raise SupabaseError("generate_link returned no token")
        session = self._call(
            "POST",
            "/auth/v1/verify",
            redact=(hashed,),
            json={"type": "magiclink", "token_hash": hashed},
        )
        if not (session or {}).get("refresh_token"):
            raise SupabaseError("verify returned no session")
        return session


__all__ = ["Member", "Supabase", "SupabaseError"]
