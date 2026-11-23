"""Paths shared across the engine."""

from __future__ import annotations

import os
from pathlib import Path

# src/filmroom/config.py -> parents: filmroom, src, engine, repo root. The Railway image
# has no repo around the engine; it copies the files the writer reads (the contract
# schema, the frozen rule) under FILMROOM_REPO instead (engine/Dockerfile).
REPO_ROOT = Path(os.environ.get("FILMROOM_REPO") or Path(__file__).resolve().parents[3])


def data_dir() -> Path:
    """Root for raw snapshots and derived tables. Override with FILMROOM_DATA."""
    return Path(os.environ.get("FILMROOM_DATA", REPO_ROOT / "data"))
