from __future__ import annotations

import json
from collections.abc import Callable
from pathlib import Path

import httpx
import pytest

from filmroom.odds.api import Budget, OddsApi
from filmroom.store import RawStore

FIXTURES = Path(__file__).parent / "fixtures"
FAKE_KEY = "k3y-that-must-never-be-stored-0123456789"


def fixture_json(*parts: str):
    return json.loads(FIXTURES.joinpath(*parts).read_text())


def quota_headers(remaining: int, last: int) -> dict[str, str]:
    return {
        "x-requests-remaining": str(remaining),
        "x-requests-used": str(100_000 - remaining),
        "x-requests-last": str(last),
    }


@pytest.fixture
def store(tmp_path: Path) -> RawStore:
    return RawStore(tmp_path / "odds_api")


@pytest.fixture
def make_api(store: RawStore) -> Callable[..., tuple[OddsApi, list[httpx.Request]]]:
    """Build an OddsApi whose HTTP calls go to ``handler`` instead of the network."""

    def build(
        handler: Callable[[httpx.Request], httpx.Response], budget: Budget | None = None
    ) -> tuple[OddsApi, list[httpx.Request]]:
        calls: list[httpx.Request] = []

        def record(request: httpx.Request) -> httpx.Response:
            calls.append(request)
            return handler(request)

        client = httpx.Client(transport=httpx.MockTransport(record))
        api = OddsApi(FAKE_KEY, store, budget=budget, client=client, pause=0, sleep=lambda s: None)
        return api, calls

    return build
