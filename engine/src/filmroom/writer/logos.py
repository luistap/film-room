"""Team logos as PNG, in Supabase Storage (bucket ``logos``; Luis, Nov 23: option 1 of 3).

ESPN serves its stock fantasy-team logos only as SVG (no PNG on its CDN, checked Nov 23),
and iOS can't draw an SVG from the network. So the writer converts each one, once:

- fetch the SVG (kept in the raw store), at most once a day per logo address;
- render it to a 256 px PNG with resvg (no system fonts, so the Mac and Railway render
  the same file; none of the logos checked draws text with a font);
- upload it as ``<sha256 of the SVG>.png`` with a year-long cache lifetime: a new drawing
  gets a new name, so a stored file never changes and the app can cache it for good;
- point the payload's ``teams.*.logo`` at the public URL.

A logo that fails anywhere keeps its SVG address, and the app draws the monogram, as
before. Uploaded logos (``CUSTOM_UPLOAD``) need an ESPN login and are already null.
"""

from __future__ import annotations

import hashlib
from collections.abc import Callable
from datetime import datetime, timedelta
from typing import Any
from urllib.parse import urlparse

import httpx
import resvg_py

from filmroom.store import RawStore
from filmroom.writer.supabase import Supabase

KIND_SVG = "team_logo_svg"
KIND_PNG = "team_logo_png"
WIDTH = 256
BUCKET = "logos"
CACHE_SECONDS = 365 * 24 * 3600
REFETCH_AFTER = timedelta(days=1)


def is_svg(url: str | None) -> bool:
    return bool(url) and urlparse(url).path.lower().endswith(".svg")  # type: ignore[arg-type]


def name_for(svg: bytes) -> str:
    return hashlib.sha256(svg).hexdigest()[:32] + ".png"


def render(svg: bytes) -> bytes:
    return bytes(
        resvg_py.svg_to_bytes(svg_string=svg.decode(), width=WIDTH, skip_system_fonts=True)
    )


class Logos:
    """Swaps SVG logo addresses for PNGs in the bucket, converting each drawing once."""

    def __init__(
        self,
        store: RawStore,
        sb: Supabase,
        now: datetime,
        fetch: Callable[[str], httpx.Response] | None = None,
    ) -> None:
        self.store, self.sb, self.now = store, sb, now
        self.fetch = fetch or (lambda u: httpx.get(u, timeout=30, follow_redirects=True))
        self.warnings: list[str] = []

    def _uploaded(self) -> tuple[dict[str, tuple[datetime, str]], set[str]]:
        """The newest PNG name per source address, and every name uploaded."""
        by_source: dict[str, tuple[datetime, str]] = {}
        names: set[str] = set()
        for rec in self.store.records(KIND_PNG, ok_only=True):
            t = datetime.fromisoformat(rec.fetched_at)
            by_source[rec.meta["source"]] = (t, rec.meta["name"])
            names.add(rec.meta["name"])
        return by_source, names

    def png_url(self, source: str) -> str:
        by_source, names = self._uploaded()
        seen = by_source.get(source)
        if seen and self.now - seen[0] < REFETCH_AFTER:
            return self.sb.public_url(BUCKET, seen[1])
        resp = self.fetch(source)
        self.store.put(resp.content, kind=KIND_SVG, url=source, status=resp.status_code)
        resp.raise_for_status()
        name = name_for(resp.content)
        if b"<text" in resp.content:
            self.warnings.append(f"logo {name} draws text; it renders without system fonts")
        if name not in names:
            self.sb.upload(BUCKET, name, render(resp.content), "image/png", CACHE_SECONDS)
        self.store.put(name.encode(), kind=KIND_PNG, url=source, status=200,
                       meta={"source": source, "name": name}, fetched_at=self.now)  # fmt: skip
        return self.sb.public_url(BUCKET, name)

    def apply(self, teams: dict[str, dict[str, Any]]) -> None:
        """Point every SVG logo in ``teams`` at its PNG, in place."""
        for t in teams.values():
            src = t.get("logo")
            if not is_svg(src):
                continue
            try:
                t["logo"] = self.png_url(src)
            except Exception as e:  # noqa: BLE001  (a logo is optional: keep the SVG, say why)
                self.warnings.append(f"logo for team {t['id']}: {type(e).__name__}")


__all__ = ["BUCKET", "Logos", "is_svg", "name_for", "render"]
