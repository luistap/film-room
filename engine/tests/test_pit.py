from __future__ import annotations

from datetime import UTC, datetime, timedelta

import polars as pl
import pytest

from filmroom.pit import Allowance, LeakageError, Sources, lock_for

KICK = datetime(2026, 11, 15, 18, 0, tzinfo=UTC)
LOCK = lock_for(KICK)


def frame(**cols) -> pl.DataFrame:
    df = pl.DataFrame(cols)
    for c in ("available_at", "kickoff"):
        if c in df.columns:
            df = df.with_columns(pl.col(c).dt.replace_time_zone("UTC"))
    return df


def naive(*ts: datetime) -> list[datetime]:
    return [t.replace(tzinfo=None) for t in ts]


def test_lock_is_an_hour_before_kickoff():
    assert timedelta(minutes=60) == KICK - LOCK


def test_registration_needs_utc_stamps_on_every_row():
    s = Sources()
    with pytest.raises(LeakageError, match="no available_at"):
        s.add("x", pl.DataFrame({"v": [1]}))
    with pytest.raises(LeakageError, match="UTC"):
        s.add("x", pl.DataFrame({"v": [1], "available_at": naive(KICK)}))
    with pytest.raises(LeakageError, match="no stamp"):
        s.add("x", frame(v=[1, 2], available_at=[naive(KICK)[0], None]))
    with pytest.raises(LeakageError, match="kickoff"):
        s.add("x", frame(v=[1], available_at=naive(KICK)), after_game=True)


def test_view_drops_rows_stamped_after_the_lock():
    s = Sources()
    s.add(
        "inj",
        frame(v=[1, 2], available_at=naive(LOCK - timedelta(hours=1), LOCK + timedelta(seconds=1))),
    )
    assert s.at(LOCK).view("inj")["v"].to_list() == [1]


def test_allowance_is_explicit_and_recorded():
    lines = frame(v=[3.5], available_at=naive(KICK))
    strict = Sources()
    strict.add("lines", lines)
    assert strict.at(LOCK).view("lines").is_empty()

    loose = Sources()
    allow = Allowance(timedelta(minutes=60), "closing line stands in for the line at the lock")
    loose.add("lines", lines, allowance=allow)
    snap = loose.at(LOCK)
    assert snap.view("lines")["v"].to_list() == [3.5]
    assert snap.allowances_used == {"lines": allow}


def test_game_clock_guard_catches_a_wrong_stamp():
    # Stats from a game that kicks off after the lock, stamped (wrongly) the day before.
    stats = frame(
        game_id=["2026_11_A_B"],
        v=[30.0],
        kickoff=naive(KICK),
        available_at=naive(KICK - timedelta(days=1)),
    )
    s = Sources()
    s.add("stats", stats, after_game=True)
    with pytest.raises(LeakageError, match="had not kicked off"):
        s.at(LOCK).view("stats")


def test_lock_must_be_timezone_aware():
    with pytest.raises(ValueError):
        Sources().at(naive(LOCK)[0])
