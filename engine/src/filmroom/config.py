"""Paths shared across the engine."""

from __future__ import annotations

import os
from pathlib import Path

# src/filmroom/config.py -> parents: filmroom, src, engine, repo root
REPO_ROOT = Path(__file__).resolve().parents[3]


def data_dir() -> Path:
    """Root for raw snapshots and derived tables. Override with FILMROOM_DATA."""
    return Path(os.environ.get("FILMROOM_DATA", REPO_ROOT / "data"))
