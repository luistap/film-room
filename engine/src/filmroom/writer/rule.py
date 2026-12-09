"""The frozen rule, live: ``candidate-fp-open`` (docs/preregistration/endpoint-2025.json).

A player's Film Room number is ESPN's projection plus, for each input the rule has at his
position, (value - fit mean) x weight. Inputs are read as the backtest read them at the
pair's lock (the earlier kickoff - 60 min, ``endpoint.score_pairs``):

- an input public by the lock nudges with its own weight;
- otherwise its fallback (the opening line, read as the close it predicts) nudges with
  the fallback's weight, if that was public by the lock;
- otherwise it adds 0.

Each input carries the time it is public (``Reading.at``), stamped as the backtest stamped
it, so a call shown mid-week is the call the rule will make at the lock with what is
known now:

- the team's line (``implied``, ``spread``, ``opp_implied``): his own lock; the latest
  snapshot stands in for the close until then;
- the opening line: the first snapshot of the week, when it was taken;
- ``q_tag``: kickoff - 24 h (the final report); ESPN's current tag stands in until then;
- ``fc_wind``: kickoff - 18 h; 0 indoors, as in the backtest;
- ``rz_pg``: the week's first lock;
- ``fp_gap``: the FantasyPros page's stamp - 60 min.

``endpoint._nudge`` is the same rule in polars; tests/test_writer.py checks they agree.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import datetime, timedelta
from functools import cache
from typing import Any

from filmroom.backtest.endpoint import config_hash
from filmroom.config import REPO_ROOT

PREREG = REPO_ROOT / "docs" / "preregistration" / "endpoint-2025.json"
MIN_PROJ = 5.0  # both players projected this much or more ...
MAX_GAP = 3.0  # ... and under this far apart (endpoint.MAX_GAP, explore.MIN_PROJ)
LOCK_BEFORE = timedelta(hours=1)
Q_TAG_LEAD = timedelta(hours=24)  # nflverse.INJURY_LEAD
INACTIVES_BEFORE = timedelta(minutes=90)  # inactives: ESPN clears the Q of an active player
WIND_LEAD = timedelta(hours=18)  # openmeteo.FORECAST_LEAD
FP_ALLOWANCE = timedelta(hours=1)  # fp_sunday.ALLOWANCE

# The opening line as the close it predicts: close = a + b x open, fit on 2018-2021
# (AusSportsBetting's bet365 opens), the map the confirm run used (cli.open_lines,
# printed Nov 23). The live open is The Odds API's first snapshot of the week, so this map
# is a stand-in until it is refit on those snapshots (DESIGN.md Data rules).
OPEN_IMPLIED = (0.2788057223157594, 0.9806269188306102)
OPEN_SPREAD = (0.0, 1.00661980146062)

# Who gets the opening-line fallback (Nov 30, Luis; DESIGN.md Data rules). The map above and
# the frozen rule's fallback weights were fit on AusSportsBetting's personal-use file, so
# only Luis's own account (the demo account, ops/sim/signin) is served calls made with
# them. For every other account the fallback adds 0, as it does when no line is known.
OPENING_LINE_USERS = frozenset({"716fc682-78b5-4132-b9cc-548b601084f1"})


def opening_line_for(user_id: str) -> bool:
    return user_id in OPENING_LINE_USERS


class RuleError(RuntimeError):
    """The frozen rule file is missing or was edited."""


@dataclass(frozen=True)
class Reading:
    value: float | None
    at: datetime | None  # when it is public (None: never, as far as we know)

    def known(self, lock: datetime) -> bool:
        return self.value is not None and self.at is not None and self.at <= lock


UNKNOWN = Reading(None, None)


@cache
def frozen() -> dict[str, Any]:
    p = json.loads(PREREG.read_text())
    if config_hash(p) != p["hash"]:
        raise RuleError(f"{PREREG.name} doesn't match its hash; the frozen rule was edited")
    return p


def inputs(position: str) -> tuple[str, ...]:
    return tuple(frozen()["rule"].get(position, {}))


def fallback_of(f: str) -> str | None:
    return frozen()["fallback"].get(f)


def weight(position: str, f: str) -> dict[str, Any]:
    return frozen()["rule"][position][f]


def nudge(
    position: str, f: str, x: Reading, fb: Reading | None, lock: datetime
) -> tuple[float, str]:
    """One input's nudge at ``lock`` and which reading made it ("own", "fallback", "none")."""
    w = weight(position, f)
    if x.known(lock):
        return (x.value - w["mean"]) * w["weight"], "own"  # type: ignore[operator]
    if fb is not None and fb.known(lock):
        fw = w["weight"] if w["fb_weight"] is None else w["fb_weight"]
        fm = w["mean"] if w["fb_mean"] is None else w["fb_mean"]
        return (fb.value - fm) * fw, "fallback"  # type: ignore[operator]
    return 0.0, "none"


def expected_close_implied(open_implied: float) -> float:
    a, b = OPEN_IMPLIED
    return a + b * open_implied


def expected_close_spread(open_spread: float) -> float:
    a, b = OPEN_SPREAD
    return a + b * open_spread


__all__ = [
    "MAX_GAP",
    "MIN_PROJ",
    "Reading",
    "RuleError",
    "UNKNOWN",
    "expected_close_implied",
    "expected_close_spread",
    "fallback_of",
    "frozen",
    "inputs",
    "nudge",
    "opening_line_for",
    "weight",
]
