"""Append-only store for raw API responses.

Every fetch, successful or not, appends one JSON line to ``manifest.jsonl``.
Response bodies are saved once, gzip-compressed, under the SHA-256 of the
uncompressed bytes, and are never rewritten. Reading a body re-checks its hash.
"""

from __future__ import annotations

import gzip
import hashlib
import json
import os
from collections.abc import Iterator
from dataclasses import asdict, dataclass, field
from datetime import UTC, datetime
from pathlib import Path
from typing import Any


class ChecksumError(RuntimeError):
    """A stored body no longer matches the hash recorded for it."""


@dataclass(frozen=True)
class Record:
    fetched_at: str
    kind: str
    url: str
    status: int
    sha256: str | None
    size: int | None
    quota: dict[str, Any] = field(default_factory=dict)
    meta: dict[str, Any] = field(default_factory=dict)


def utc_now() -> datetime:
    return datetime.now(UTC)


def iso_z(t: datetime) -> str:
    """Second-precision UTC timestamp with a Z suffix, the format the APIs expect."""
    return t.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


class RawStore:
    def __init__(self, root: Path) -> None:
        self.root = root
        self.manifest = root / "manifest.jsonl"
        self.blobs = root / "blobs"

    def _blob_path(self, sha: str) -> Path:
        return self.blobs / sha[:2] / f"{sha}.json.gz"

    def put(
        self,
        body: bytes,
        *,
        kind: str,
        url: str,
        status: int,
        quota: dict[str, Any] | None = None,
        meta: dict[str, Any] | None = None,
        fetched_at: datetime | None = None,
    ) -> Record:
        sha = hashlib.sha256(body).hexdigest() if body else None
        if sha:
            path = self._blob_path(sha)
            if not path.exists():
                path.parent.mkdir(parents=True, exist_ok=True)
                tmp = path.with_name(path.name + ".tmp")
                tmp.write_bytes(gzip.compress(body, mtime=0))
                os.replace(tmp, path)
        rec = Record(
            fetched_at=iso_z(fetched_at or utc_now()),
            kind=kind,
            url=url,
            status=status,
            sha256=sha,
            size=len(body) if body else None,
            quota=quota or {},
            meta=meta or {},
        )
        self.root.mkdir(parents=True, exist_ok=True)
        with self.manifest.open("a", encoding="utf-8") as f:
            f.write(json.dumps(asdict(rec), sort_keys=True) + "\n")
            f.flush()
            os.fsync(f.fileno())
        return rec

    def records(self, kind: str | None = None, *, ok_only: bool = False) -> Iterator[Record]:
        if not self.manifest.exists():
            return
        with self.manifest.open(encoding="utf-8") as f:
            for line in f:
                if not line.strip():
                    continue
                rec = Record(**json.loads(line))
                if kind is not None and rec.kind != kind:
                    continue
                if ok_only and rec.status != 200:
                    continue
                yield rec

    def read(self, rec: Record) -> bytes:
        if rec.sha256 is None:
            return b""
        body = gzip.decompress(self._blob_path(rec.sha256).read_bytes())
        if hashlib.sha256(body).hexdigest() != rec.sha256:
            raise ChecksumError(f"blob {rec.sha256} does not match its hash")
        return body

    def read_json(self, rec: Record) -> Any:
        return json.loads(self.read(rec))
