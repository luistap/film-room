"""Receipts: which calls count (only start/sit pairs actually made), how they're graded
(right, margin, ties, a player who didn't play), and when (pending until Tuesday)."""

from __future__ import annotations

import copy
import json
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace

import polars as pl
import pytest

from filmroom import payload
from filmroom.store import RawStore
from filmroom.writer import build, receipts, run
from filmroom.writer.calls import z

MNF = datetime(2026, 12, 1, 1, 15, tzinfo=UTC)  # week 12's last game, Mon Nov 30 8:15p ET
TUE = datetime(2026, 12, 1, 22, 0, tzinfo=UTC)  # the Tuesday after, 5 PM ET
POS_ID = {"QB": 1, "RB": 2, "WR": 3, "TE": 4}
SLOT_ID = {"QB": 0, "RB": 2, "WR": 4, "TE": 6, "FLEX": 23, "BE": 20, "IR": 21}


def entry(pid: int, pos: str, slot: str, proj: float | None, pts: float | None,
          week: int = 12) -> dict:  # fmt: skip
    stats = []
    if pts is not None:
        stats.append({"scoringPeriodId": week, "statSplitTypeId": 1, "statSourceId": 0,
                      "appliedTotal": pts})  # fmt: skip
    if proj is not None:
        stats.append({"scoringPeriodId": week, "statSplitTypeId": 1, "statSourceId": 1,
                      "appliedTotal": proj})  # fmt: skip
    return {"lineupSlotId": SLOT_ID[slot],
            "playerPoolEntry": {"player": {"id": pid, "fullName": f"Player Name{pid}",
                                           "defaultPositionId": POS_ID[pos], "proTeamId": 21,
                                           "stats": stats}}}  # fmt: skip


def box(entries: list[dict], team: int = 1, league: int = 99) -> dict:
    return {"id": league, "schedule": [
        {"home": {"teamId": team, "rosterForCurrentScoringPeriod": {"entries": entries}},
         "away": {"teamId": 2, "rosterForCurrentScoringPeriod": {"entries": []}}},
    ]}  # fmt: skip


def call(a: str, b: str, pick: str, lock: datetime = MNF - timedelta(hours=1),
         espn: tuple[float, float] = (12.0, 11.0), fr: tuple[float, float] = (12.5, 11.2),
         kind: str = "start_sit") -> dict:  # fmt: skip
    return {"id": f"w12-wr-{a}-{b}", "kind": kind, "slot": "WR", "position": "WR",
            "players": [a, b], "lock": z(lock), "state": "final", "summary": "",
            "espn": list(espn), "film_room": list(fr), "pick": pick,
            "edge": None if pick is None else 1.3, "settle": None, "signals": [],
            "result": None}  # fmt: skip


def players(*ids: str) -> dict:
    return {i: {"id": i, "name": f"Player Name{i}", "short_name": f"Name{i}",
                "headshot": None} for i in ids}  # fmt: skip


# ---------- when ----------


def test_graded_tuesday_5pm_et_after_the_last_game() -> None:
    assert receipts.grade_at(MNF) == TUE
    sunday_night = datetime(2026, 11, 30, 1, 20, tzinfo=UTC)  # SNF ends the week
    assert receipts.grade_at(sunday_night) == TUE
    # a Tuesday game waits for the next Tuesday: corrections come after it
    tuesday = datetime(2026, 12, 1, 23, 0, tzinfo=UTC)
    assert receipts.grade_at(tuesday) == TUE + timedelta(days=7)


def test_first_live_week_follows_the_freeze_and_the_first_kept_payload() -> None:
    kicks = {11: datetime(2026, 11, 20, 1, tzinfo=UTC), 12: datetime(2026, 11, 26, 0, tzinfo=UTC),
             13: datetime(2026, 12, 4, 1, tzinfo=UTC)}  # fmt: skip
    frozen = datetime(2026, 11, 23, 17, tzinfo=UTC)
    assert receipts.first_live_week(kicks, frozen, [], 12) == 12
    # a week 11 payload kept Monday night (after the freeze) doesn't make week 11 live
    assert receipts.first_live_week(kicks, frozen, [11, 12], 13) == 12
    # a member who joined in week 13 gets the stand-in before it
    assert receipts.first_live_week(kicks, frozen, [13], 13) == 13


# ---------- the stand-in ----------


def test_stand_in_counts_only_pairs_made() -> None:
    rows = receipts.box_rows(box([
        entry(1, "WR", "WR", 12.0, 5.3),     # started
        entry(2, "WR", "BE", 10.6, 10.5),    # benched, 1.4 under: made, ESPN wrong
        entry(3, "WR", "FLEX", 11.5, 20.0),  # started too: 1 and 3 both started, left out
        entry(4, "WR", "BE", 8.0, 3.0),      # 4.0 under 1, 3.5 under 3: not close
        entry(5, "WR", "IR", 11.0, 9.0),     # on IR: not a start/sit choice
        entry(6, "RB", "BE", 11.9, 30.0),    # another position
        entry(7, "WR", "BE", 4.5, 2.0),      # projected under 5
        entry(8, "WR", "BE", None, None),    # on a bye: no projection
        entry(9, "WR", "BE", 12.4, 20.0),    # ties player 3 on points
    ]), 12, "1")  # fmt: skip
    got = {(r["pick"]["id"], r["other"]["id"]): r for r in receipts.stand_in(12, rows, TUE)}
    assert set(got) == {("1", "2"), ("3", "2"), ("9", "1")}
    r = got[("1", "2")]
    assert r["caller"] == "espn" and r["state"] == "graded" and r["lock"] is None
    assert r["right"] is False and r["margin"] == -5.2 and r["you_started"] == "pick"
    assert r["pick"]["called"] == 12.0 and r["other"]["points"] == 10.5
    assert got[("9", "1")]["you_started"] == "other" and got[("9", "1")]["right"] is True
    assert r["grade_at"] == "2026-12-01T22:00:00Z"


def test_stand_in_leaves_ties_out() -> None:
    rows = receipts.box_rows(box([entry(1, "WR", "WR", 12.0, 8.0),
                                  entry(2, "WR", "BE", 11.0, 8.0)]), 12, "1")  # fmt: skip
    assert receipts.stand_in(12, rows, TUE) == []


def test_box_rows_reads_one_team_and_zero_for_no_game() -> None:
    rows = receipts.box_rows(box([entry(1, "WR", "WR", 12.0, None)]), 12, "1")
    assert rows["1"]["points"] == 0.0 and rows["1"]["slot"] == "WR"
    assert rows["1"]["short_name"] == "Name1"
    assert receipts.box_rows(box([entry(1, "WR", "WR", 12.0, 3.0)]), 12, "2") == {}


# ---------- Film Room's calls ----------


def test_a_made_call_is_graded_on_the_box_score() -> None:
    rows = receipts.box_rows(box([entry(1, "WR", "WR", 12.0, 4.0),
                                  entry(2, "WR", "BE", 11.0, 9.5)]), 12, "1")  # fmt: skip
    r, why = receipts.grade_call(call("1", "2", pick="2", espn=(12.0, 11.0)), players("1", "2"),
                                 12, rows, TUE)  # fmt: skip
    assert why is None and r is not None
    assert r["pick"]["id"] == "2" and r["right"] is True and r["margin"] == 5.5
    assert r["you_started"] == "other"  # you started 1; Film Room said 2
    assert r["espn_agreed"] is False  # ESPN had 1 higher
    assert r["pick"]["called"] == 11.2 and r["pick"]["espn"] == 11.0


@pytest.mark.parametrize(
    ("slots", "why"),
    [
        (("WR", "FLEX"), "both_started"),
        (("BE", "BE"), "both_benched"),
        (("WR", "IR"), "injured_reserve"),
    ],
)
def test_calls_not_made_are_left_out(slots: tuple[str, str], why: str) -> None:
    rows = receipts.box_rows(box([entry(1, "WR", slots[0], 12.0, 4.0),
                                  entry(2, "WR", slots[1], 11.0, 9.5)]), 12, "1")  # fmt: skip
    assert receipts.grade_call(call("1", "2", pick="1"), players("1", "2"), 12, rows,
                               TUE) == (None, why)  # fmt: skip


def test_a_dropped_player_or_a_tie_is_left_out() -> None:
    rows = receipts.box_rows(box([entry(1, "WR", "WR", 12.0, 4.0)]), 12, "1")
    assert receipts.grade_call(call("1", "2", pick="1"), players("1", "2"), 12, rows,
                               TUE)[1] == "off_roster"  # fmt: skip
    rows = receipts.box_rows(box([entry(1, "WR", "WR", 12.0, 6.0),
                                  entry(2, "WR", "BE", 11.0, 6.0)]), 12, "1")  # fmt: skip
    assert receipts.grade_call(call("1", "2", pick="1"), players("1", "2"), 12, rows,
                               TUE)[1] == "tie"  # fmt: skip


def test_a_pick_who_didnt_play_scores_zero() -> None:
    """Ruled out after the lock and started anyway: the call is graded on his 0."""
    rows = receipts.box_rows(box([entry(1, "WR", "WR", 12.0, None),
                                  entry(2, "WR", "BE", 11.0, 2.5)]), 12, "1")  # fmt: skip
    r, _ = receipts.grade_call(call("1", "2", pick="1"), players("1", "2"), 12, rows, TUE)
    assert r is not None and r["pick"]["points"] == 0.0 and r["right"] is False
    assert r["margin"] == -2.5


def test_pending_until_graded_while_the_pair_is_made() -> None:
    c = call("1", "2", pick="1")
    lineup = [{"slot": "WR", "player": "1"}, {"slot": "BE", "player": "2"}]
    r = receipts.pending_call(c, players("1", "2"), 12, lineup, TUE)
    assert r is not None and r["state"] == "pending" and r["right"] is None
    assert r["margin"] is None and r["pick"]["points"] is None
    assert r["grade_at"] == "2026-12-01T22:00:00Z" and r["you_started"] == "pick"
    both = [{"slot": "WR", "player": "1"}, {"slot": "FLEX", "player": "2"}]
    assert receipts.pending_call(c, players("1", "2"), 12, both, TUE) is None


def test_this_weeks_locked_calls_are_pending() -> None:
    """The week in play: calls past their lock are pending; open and late ones aren't."""
    lock = MNF - timedelta(hours=1)
    frozen = call("1", "2", pick="1", lock=lock - timedelta(days=1))
    still_open = call("3", "4", pick="3", lock=lock)
    late = call("5", "6", pick="5", lock=lock - timedelta(days=2))
    lineup = [{"slot": "WR", "player": p} for p in "135"] + [
        {"slot": "BE", "player": p} for p in "246"
    ]
    inp = SimpleNamespace(
        receipts={"first_live": 12, "items": [], "left_out": {}},
        league=SimpleNamespace(week=12, rosters={"1": lineup}),
        me="1",
        now=lock - timedelta(hours=2),
    )
    ps = players(*"123456")
    got = build._receipts(inp, [frozen, still_open, late], [late["id"]], ps, MNF)  # type: ignore[arg-type]
    assert [(r["id"], r["state"], r["grade_at"]) for r in got["items"]] == [
        (frozen["id"], "pending", "2026-12-01T22:00:00Z")
    ]
    inp.league.week = 11  # before Film Room's first week: nothing of its own
    assert build._receipts(inp, [frozen], [], ps, MNF)["items"] == []  # type: ignore[arg-type]


def test_only_frozen_picks_before_their_lock_count() -> None:
    first_kept = datetime(2026, 11, 26, 12, tzinfo=UTC)
    on_time = call("1", "2", pick="1")
    late = call("3", "4", pick="3", lock=first_kept - timedelta(hours=1))
    no_call = call("5", "6", pick=None)
    health = call("7", "8", pick="7", kind="health")
    got = receipts.film_room_calls({"calls": [on_time, late, no_call, health]}, first_kept)
    assert got == [on_time]


# ---------- from the stores ----------


def _games() -> pl.DataFrame:
    rows = []
    for w, last in ((11, datetime(2026, 11, 24, 1, 15, tzinfo=UTC)), (12, MNF),
                    (13, datetime(2026, 12, 8, 1, 15, tzinfo=UTC))):  # fmt: skip
        rows.append({"season": 2026, "game_type": "REG", "week": w,
                     "kickoff": last - timedelta(days=4)})  # fmt: skip
        rows.append({"season": 2026, "game_type": "REG", "week": w, "kickoff": last})
    return pl.DataFrame(rows)


def _shared(now: datetime, week: int) -> run.Shared:
    return run.Shared(now=now, season=2026, week=week, games=_games(), snaps=[], venues=[],
                      weather={}, sleeper=None, season_weeks=None, warnings=[])  # fmt: skip


def _keep(st: RawStore, at: datetime, week: int, calls: list[dict], lineup: list[dict]) -> None:
    body = {"week": {"season": 2026, "week": week}, "generated_at": z(at), "calls": calls,
            "lineup": lineup, "players": players("1", "2")}  # fmt: skip
    meta = {"league": "L", "team": "1", "season": 2026, "week": week}
    st.put(json.dumps(body).encode(), kind=run.KIND, url="writer://L/1", status=200, meta=meta,
           fetched_at=at)  # fmt: skip


def _box_read(st: RawStore, week: int, at: datetime, pts: tuple[float, float]) -> None:
    body = box([entry(1, "WR", "WR", 12.0, pts[0], week), entry(2, "WR", "BE", 11.0, pts[1], week)])
    st.put(json.dumps(body).encode(), kind=run.BOX_KIND, url="espn://{league}", status=200,
           meta={"season": 2026, "week": week}, fetched_at=at)  # fmt: skip


def test_receipt_inputs_from_kept_payloads_and_box_scores(tmp_path) -> None:  # type: ignore[no-untyped-def]
    espn, kept = RawStore(tmp_path / "espn"), RawStore(tmp_path / "wp")
    lineup = [{"slot": "WR", "player": "1"}, {"slot": "BE", "player": "2"}]
    _keep(kept, datetime(2026, 11, 26, 12, tzinfo=UTC), 12, [], lineup)
    _keep(kept, datetime(2026, 12, 1, 3, tzinfo=UTC), 12, [call("1", "2", pick="1")], lineup)
    week11_tue = datetime(2026, 11, 24, 22, tzinfo=UTC)
    _box_read(espn, 11, week11_tue + timedelta(hours=1), (7.0, 3.0))  # stand-in: ESPN right
    _box_read(espn, 12, MNF + timedelta(hours=6), (9.0, 15.0))  # before Tuesday: not final

    # Tuesday morning: week 12 pending, week 11's stand-in graded
    out = run.receipt_inputs(espn, kept, "99", "L", "1", _shared(TUE - timedelta(hours=8), 13))
    assert out["first_live"] == 12
    by = {(r["week"], r["caller"]): r for r in out["items"]}
    assert by[(11, "espn")]["right"] is True and by[(11, "espn")]["margin"] == 4.0
    assert by[(12, "film_room")]["state"] == "pending"

    # after Tuesday's read (corrections moved player 2 from 15.0 to 10.0): graded on it
    _box_read(espn, 12, TUE + timedelta(minutes=5), (9.0, 10.0))
    out = run.receipt_inputs(espn, kept, "99", "L", "1", _shared(TUE + timedelta(hours=1), 13))
    r = next(r for r in out["items"] if r["caller"] == "film_room")
    assert r["state"] == "graded" and r["right"] is False and r["margin"] == -1.0
    assert r["grade_at"] == "2026-12-01T22:05:00Z" and out["left_out"] == {}


def test_another_leagues_box_score_isnt_used(tmp_path) -> None:  # type: ignore[no-untyped-def]
    espn = RawStore(tmp_path / "espn")
    body = box([entry(1, "WR", "WR", 12.0, 7.0, 11)], league=12345)
    espn.put(
        json.dumps(body).encode(),
        kind=run.BOX_KIND,
        url="espn://{league}",
        status=200,
        meta={"season": 2026, "week": 11},
        fetched_at=datetime(2026, 11, 25, tzinfo=UTC),
    )
    after = {11: datetime(2026, 11, 24, 22, tzinfo=UTC)}
    assert run.graded_boxes(espn, "99", 2026, after) == {}
    assert set(run.graded_boxes(espn, "12345", 2026, after)) == {11}


# ---------- the contract ----------


def test_receipts_pass_the_contract() -> None:
    week = json.loads(payload.fixtures()[0].read_text())
    rows = receipts.box_rows(box([entry(1, "WR", "WR", 12.0, 4.0),
                                  entry(2, "WR", "BE", 11.0, 9.5)]), 12, "1")  # fmt: skip
    graded, _ = receipts.grade_call(call("1", "2", pick="1"), players("1", "2"), 12, rows, TUE)
    lineup = [{"slot": "WR", "player": "1"}, {"slot": "BE", "player": "2"}]
    pending = receipts.pending_call(call("1", "2", pick="1"), players("1", "2"), 13, lineup, TUE)
    week["receipts"] = receipts.assemble(12, [graded, pending, *receipts.stand_in(12, rows, TUE)],
                                         {"both_started": 1})  # fmt: skip
    assert payload.problems(week) == []
    assert [r["week"] for r in week["receipts"]["items"]] == [13, 12, 12]
    bad = copy.deepcopy(week)
    bad["receipts"]["items"][0]["right"] = True  # a pending call can't be right yet
    assert any("pending" in p for p in payload.problems(bad))
    del week["receipts"]
    assert payload.problems(week) == []  # optional: an older writer's payload still passes


def test_one_short_name_per_player_down_the_list() -> None:
    """Week 1 had one Williams on the roster, week 2 two: he reads Jameson in both."""
    side = {"id": "7", "name": "Jameson Williams", "headshot": None, "called": 12.0,
            "espn": 12.0, "points": 8.0}  # fmt: skip
    other = {**side, "id": "8", "name": "Jakobi Meyers", "short_name": "Meyers"}
    items = [{"week": w, "lock": None, "position": "WR", "id": f"x{w}",
              "pick": {**side, "short_name": short}, "other": other}
             for w, short in ((1, "Williams"), (2, "Jameson"))]  # fmt: skip
    got = receipts.assemble(12, items, {})["items"]
    assert [r["pick"]["short_name"] for r in got] == ["Jameson", "Jameson"]
    assert items[0]["pick"]["short_name"] == "Williams"  # the inputs are left alone
