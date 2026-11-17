"""The scheduled job's timing (tick.py) and pulling another host's store in."""

import json
from datetime import UTC, datetime, timedelta

import polars as pl
from conftest import FIXTURES

from filmroom import tick
from filmroom.cli import main
from filmroom.store import RawStore


def games(*kickoffs: datetime, game_type: str = "REG") -> pl.DataFrame:
    return pl.DataFrame(
        {
            "game_id": [f"g{i}" for i in range(len(kickoffs))],
            "game_type": [game_type] * len(kickoffs),
            "away": ["AAA"] * len(kickoffs),
            "home": ["HHH"] * len(kickoffs),
            "kickoff": list(kickoffs),
        }
    )


def test_window_rounds_down_to_the_quarter_hour():
    start, end = tick.window(datetime(2026, 11, 22, 16, 47, 3, tzinfo=UTC))
    assert (start.minute, end.minute) == (45, 0)


def test_every_lock_is_due_in_exactly_one_tick():
    # 1:00p, 4:05p, 4:25p, 8:20p ET kickoffs; locks an hour earlier
    t = datetime(2026, 11, 22, tzinfo=UTC)
    kicks = [t + timedelta(hours=18), t + timedelta(hours=21, minutes=5),
             t + timedelta(hours=21, minutes=25), t + timedelta(hours=25, minutes=20)]  # fmt: skip
    g = games(*kicks)
    hits: dict[str, list[datetime]] = {}
    now = t + timedelta(seconds=4)  # cron starts a few seconds late
    while now < t + timedelta(days=2):
        for gid in tick.locks_due(g, now)["game_id"]:
            hits.setdefault(gid, []).append(now)
        now += tick.STEP
    assert sorted(hits) == ["g0", "g1", "g2", "g3"]
    for gid, kick in zip(["g0", "g1", "g2", "g3"], kicks, strict=True):
        (when,) = hits[gid]  # once
        lock = kick - timedelta(minutes=60)
        assert timedelta(0) <= lock - when <= tick.STEP


def test_only_regular_season_games_are_due():
    kick = datetime(2027, 2, 14, 23, 30, tzinfo=UTC)
    assert tick.locks_due(games(kick, game_type="SB"), kick - timedelta(minutes=70)).is_empty()


def test_tick_dry_run_names_the_lock(tmp_path, monkeypatch, capsys):
    monkeypatch.setenv("FILMROOM_DATA", str(tmp_path))
    csv = (FIXTURES / "nflverse/games_sample.csv").read_bytes()
    url = "https://example/games.csv"
    RawStore(tmp_path / "raw" / "nflverse").put(csv, kind="nflverse_games_csv", url=url, status=200)
    # NE@DET kicks off 9:30a ET on Nov 15 2026; its lock is 8:30a ET (13:30Z)
    assert main(["tick", "--now", "2026-11-15T13:16:00Z", "--dry-run"]) == 0
    assert "lock Sun 8:30a ET: NE@DET" in capsys.readouterr().out
    assert main(["tick", "--now", "2026-11-15T13:31:00Z", "--dry-run"]) == 0
    assert capsys.readouterr().out == ""  # idle ticks are silent


def put_at(store: RawStore, body: bytes, when: str) -> None:
    store.put(body, kind="k", url="u", status=200, fetched_at=datetime.fromisoformat(when))


def test_merge_adds_missing_records_in_fetch_order(tmp_path):
    mac, lab = RawStore(tmp_path / "mac"), RawStore(tmp_path / "lab")
    put_at(mac, b'{"a": 1}', "2026-11-17T10:00:00Z")
    put_at(mac, b'{"c": 3}', "2026-11-19T10:00:00Z")
    put_at(lab, b'{"b": 2}', "2026-11-18T10:00:00Z")
    assert mac.merge_from(lab) == 1
    assert [mac.read_json(r) for r in mac.records()] == [{"a": 1}, {"b": 2}, {"c": 3}]
    assert mac.merge_from(lab) == 0  # idempotent
    lines = mac.manifest.read_text().splitlines()
    assert [json.loads(ln)["fetched_at"][:10] for ln in lines] == [
        "2026-11-17",
        "2026-11-18",
        "2026-11-19",
    ]
