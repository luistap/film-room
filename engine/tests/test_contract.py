"""The WeekPayload contract: the schema is valid, every fixture passes it, and the version
matches what the app understands (FilmRoomKit.payloadSchemaVersion)."""

from __future__ import annotations

import copy
import json
import re

import pytest
from jsonschema import Draft202012Validator

from filmroom import payload
from filmroom.config import REPO_ROOT


def test_schema_is_valid_2020_12() -> None:
    Draft202012Validator.check_schema(payload.schema())


def test_there_are_fixtures() -> None:
    assert payload.fixtures(), "contract/fixtures is empty"


@pytest.mark.parametrize("path", payload.fixtures(), ids=lambda p: p.name)
def test_fixture_passes(path) -> None:  # type: ignore[no-untyped-def]
    assert payload.problems(json.loads(path.read_text())) == []


def test_app_reads_the_same_version() -> None:
    swift = (REPO_ROOT / "FilmRoomKit/Sources/FilmRoomKit/FilmRoomKit.swift").read_text()
    m = re.search(r"payloadSchemaVersion\s*=\s*(\d+)", swift)
    assert m and int(m.group(1)) == payload.schema_version()


@pytest.fixture
def week() -> dict:
    return json.loads(payload.fixtures()[0].read_text())


def test_unknown_keys_are_refused(week: dict) -> None:
    week["calls"][0]["favors"] = week["calls"][0]["players"][0]
    assert any("favors" in p for p in payload.problems(week))


def test_dangling_ids_are_caught(week: dict) -> None:
    bad = copy.deepcopy(week)
    bad["lineup"][0]["player"] = "no-such-player"
    bad["calls"][0]["pick"] = "someone-else"
    found = payload.problems(bad)
    assert any("lineup[0]" in p for p in found)
    assert any("calls[0].pick" in p for p in found)


def test_times_must_be_utc(week: dict) -> None:
    week["generated_at"] = "2026-11-21T04:00:00-06:00"
    assert any(p.startswith("generated_at") for p in payload.problems(week))
