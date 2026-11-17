"""FantasyPros weekly consensus: stamping and week assignment (fantasypros.py)."""

from datetime import UTC, datetime

import polars as pl

from filmroom import fantasypros


def games():
    k = [
        datetime(2023, 9, 15, 0, 15, tzinfo=UTC),  # week 2 Thursday night
        datetime(2023, 9, 17, 17, 0, tzinfo=UTC),  # week 2 Sunday
        datetime(2023, 9, 22, 0, 15, tzinfo=UTC),  # week 3 Thursday night
    ]
    return pl.DataFrame(
        {"season": [2023] * 3, "week": [2, 2, 3], "game_type": ["REG"] * 3, "kickoff": k}
    )


def ecr(rows):
    base = {"ecr_type": "wp", "page_type": "weekly-wr", "id": "100", "ecr": 5.0}
    return pl.DataFrame([base | r for r in rows])


IDS = pl.DataFrame({"fantasypros_id": ["100"], "espn_id": ["4000"]})


def test_friday_scrape_counts_for_that_weekend_from_the_end_of_the_day():
    w = fantasypros.weekly(ecr([{"scrape_date": "2023-09-15"}]), IDS, games())
    r = w.row(0, named=True)
    assert (r["season"], r["week"], r["espn_id"], r["position"]) == (2023, 2, 4000, "WR")
    # public at the end of Friday, after Thursday night's kickoff: never usable for TNF
    assert r["available_at"] == datetime(2023, 9, 16, tzinfo=UTC)


def test_sunday_and_monday_scrapes_are_dropped_and_latest_scrape_wins():
    rows = [
        {"scrape_date": "2023-09-13", "ecr": 9.0},  # Wednesday
        {"scrape_date": "2023-09-15", "ecr": 4.0},  # Friday, same week: wins
        {"scrape_date": "2023-09-17", "ecr": 1.0},  # Sunday: dropped
        {"scrape_date": "2023-09-18", "ecr": 1.0},  # Monday: dropped
    ]
    w = fantasypros.weekly(ecr(rows), IDS, games())
    assert w.select("week", "ecr").rows() == [(2, 4.0)]
