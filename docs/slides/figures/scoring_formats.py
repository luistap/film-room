"""Decision 2's evidence (Luis, Dec 4: PPR scoring only, on purpose): how much the scoring format
changes a close start/sit call, and whether Luis's leagues score like the PPR league the rule was
tested on. Also draws the slide's chart.

    cd engine && with-secrets ../secrets/supabase.env -- \
        uv run python ../docs/slides/figures/scoring_formats.py \
        > ../docs/slides/figures/scoring_formats.txt

A close pair is two players at one position, both projected 5+ by ESPN and under 3 points apart
(the writer's `rule.MIN_PROJ` and `rule.MAX_GAP`). Half-PPR and standard projections are ESPN's
PPR projection minus 0.5 or 1 point per projected catch (ESPN's stat 53), as ESPN scores those
formats from the same projected stats.
- League-wide: ESPN's default PPR league, 2025 weeks 1-18, from the saved read in
  `data/raw/espn_defaults` (gitignored; `uv run filmroom espn defaults pull` rebuilds it).
- Luis's week 12: each league's final row in Supabase (`week_payloads`), its close pairs by the
  server's own `calls.close_pairs`, and ESPN's week 12 projections from the newest 2026 read.
Writes scoring_formats.json and template/formats.svg and .png (Chrome, macOS path, as
template_figures.py). Prints counts and NFL players only: no league IDs, names or managers.
"""

from __future__ import annotations

import json
import subprocess
import tempfile
from collections import defaultdict
from pathlib import Path

from filmroom.espn.defaults import KIND
from filmroom.store import RawStore
from filmroom.writer import calls
from filmroom.writer.rule import MAX_GAP, MIN_PROJ
from filmroom.writer.supabase import Supabase

HERE = Path(__file__).resolve().parent
STORE = HERE.parents[2] / "data" / "raw" / "espn_defaults"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
POSITIONS = {1: "QB", 2: "RB", 3: "WR", 4: "TE", 5: "K", 16: "D/ST"}
PURPLE, ORANGE, INK, GREY, RULE = "#543d76", "#af4d00", "#24212a", "#5f5966", "#d9d5de"
FONT = "font-family:Arial,Helvetica,sans-serif"
EXAMPLE = ("Garrett Wilson", "Jakobi Meyers")  # week 12, Luis's WR starter and a bench WR


def weekly(
    record_body: dict | list, season: int
) -> dict[tuple[str, int], tuple[str, float, float]]:
    """(ESPN id, week) -> (position, PPR projection, projected catches)."""
    players = record_body["players"] if isinstance(record_body, dict) else record_body
    out = {}
    for x in players:
        p = x.get("player") or {}
        pos = POSITIONS.get(p.get("defaultPositionId"))
        for s in p.get("stats") or []:
            if (
                pos
                and s.get("statSourceId") == 1
                and s.get("statSplitTypeId") == 1
                and s.get("seasonId") == season
                and s.get("appliedTotal") is not None
            ):
                catches = (s.get("stats") or {}).get("53", 0.0)
                out[(str(p["id"]), s["scoringPeriodId"])] = (pos, s["appliedTotal"], catches)
    return out


def flips(a: tuple[float, float], b: tuple[float, float]) -> tuple[bool, bool]:
    """Does ESPN's pick change at half-PPR, and at standard? Each side is (PPR, catches)."""
    ppr = a[0] > b[0]
    return (a[0] - a[1] / 2 > b[0] - b[1] / 2) != ppr, (a[0] - a[1] > b[0] - b[1]) != ppr


def league_wide(st: RawStore) -> dict[str, list[int]]:
    rec = [
        r
        for r in st.records(KIND, ok_only=True)
        if r.meta.get("purpose") == "history" and r.meta.get("season") == 2025
    ][-1]
    by = defaultdict(list)
    for (_, week), (pos, ppr, catches) in weekly(st.read_json(rec), 2025).items():
        if 1 <= week <= 18 and ppr >= MIN_PROJ and pos in ("QB", "RB", "WR", "TE"):
            by[(week, pos)].append((ppr, catches))
    tally = defaultdict(lambda: [0, 0, 0])  # pairs, half-PPR flips, standard flips
    for (_, pos), xs in by.items():
        for i, a in enumerate(xs):
            for b in xs[i + 1 :]:
                if a[0] != b[0] and abs(a[0] - b[0]) < MAX_GAP:
                    h, s = flips(a, b)
                    t = tally[pos]
                    t[0], t[1], t[2] = t[0] + 1, t[1] + h, t[2] + s
    return dict(tally)


def week12(st: RawStore) -> dict:
    rec = max(
        (r for r in st.records(KIND, ok_only=True) if r.meta.get("season") == 2026),
        key=lambda r: r.fetched_at,
    )
    espn = weekly(st.read_json(rec), 2026)
    rows = Supabase()._call(
        "GET",
        "/rest/v1/week_payloads",
        params={"select": "payload", "season": "eq.2026", "week": "eq.12"},
    )
    rows.sort(key=lambda r: r["payload"]["league"]["name"])  # a stable order; names not printed
    out = {
        "leagues": [],
        "pairs": 0,
        "half": 0,
        "standard": 0,
        "flipped": [],
        "same": 0,
        "seen": set(),
    }
    for r in rows:
        p = r["payload"]
        players = p["players"]
        if not isinstance(players, dict):
            players = {x["id"]: x for x in players}
        out["leagues"].append(p["league"]["scoring"])
        for a, b in calls.close_pairs(p["lineup"], players):
            pa, pb = players[a], players[b]
            ea, eb = espn[(a, 12)], espn[(b, 12)]
            for pid, e in ((a, ea), (b, eb)):
                if pid not in out["seen"]:
                    out["seen"].add(pid)
                    out["same"] += abs(players[pid]["projection"]["espn"] - e[1]) < 0.005
            h, s = flips(ea[1:], eb[1:])
            out["pairs"], out["half"], out["standard"] = (
                out["pairs"] + 1,
                out["half"] + h,
                out["standard"] + s,
            )
            if s:
                out["flipped"].append(f"{pa['position']} {pa['name']} vs {pb['name']}")
            if (pa["name"], pb["name"]) == EXAMPLE:
                out["example"] = [
                    {"name": n.split()[-1], "ppr": e[1], "catches": e[2]}
                    for n, e in zip(EXAMPLE, (ea, eb), strict=True)
                ]
    out["players"] = len(out.pop("seen"))
    return out


def chart(ex: list[dict]) -> tuple[str, int, int]:
    """The example pair's projection in PPR, half-PPR and standard: the lines cross."""
    W, H, lo, hi = 440, 276, 8.0, 15.0
    xs = [128, 238, 340]
    y = lambda v: 34 + (hi - v) / (hi - lo) * 196  # noqa: E731
    o = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" '
        f'width="{W}" height="{H}" style="{FONT}">',
        f'<rect width="{W}" height="{H}" fill="#fff"/>',
        f'<text x="6" y="16" font-size="14" fill="{GREY}">'
        "ESPN's week 12 projection, scored three ways</text>",
    ]
    for x, t in zip(xs, ("PPR", "Half PPR", "Standard"), strict=True):
        o.append(f'<line x1="{x}" y1="30" x2="{x}" y2="234" stroke="{RULE}"/>')
        o.append(
            f'<text x="{x}" y="258" font-size="15" fill="{GREY}" text-anchor="middle">{t}</text>'
        )
    for i, (p, c) in enumerate(zip(ex, (PURPLE, ORANGE), strict=True)):
        v = [p["ppr"], p["ppr"] - p["catches"] / 2, p["ppr"] - p["catches"]]
        pts = " ".join(f"{x},{y(val):.1f}" for x, val in zip(xs, v, strict=True))
        o.append(
            f'<polyline points="{pts}" fill="none" stroke="{c}" '
            'stroke-width="4" stroke-linejoin="round"/>'
        )
        o += [
            f'<circle cx="{x}" cy="{y(val):.1f}" r="6" fill="{c}" stroke="#fff" stroke-width="2"/>'
            for x, val in zip(xs, v, strict=True)
        ]
        dy = -9 if i == 0 else 19  # the first starts higher in PPR: label above, the other below
        o.append(
            f'<text x="{xs[0] - 12}" y="{y(v[0]) + dy:.1f}" font-size="16" fill="{c}" '
            'text-anchor="end">'
            f'<tspan font-weight="bold">{p["name"]}</tspan> {v[0]:.1f}</text>'
        )
        o.append(
            f'<text x="{xs[2] + 12}" y="{y(v[2]) + 6:.1f}" font-size="16" fill="{c}" '
            f'font-weight="bold">{v[2]:.1f}</text>'
        )
    return "\n".join(o) + "\n</svg>\n", W, H


def png(svg_path: Path, w: int, h: int) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        page = Path(tmp) / "p.html"
        page.write_text(
            '<!doctype html><html><body style="margin:0;background:#fff">'
            f"{svg_path.read_text()}</body></html>"
        )
        subprocess.run(
            [
                CHROME,
                "--headless=new",
                "--disable-gpu",
                "--hide-scrollbars",
                f"--window-size={w},{h}",
                "--force-device-scale-factor=3",
                f"--screenshot={svg_path.with_suffix('.png')}",
                page.as_uri(),
            ],
            check=True,
            capture_output=True,
        )


def main() -> None:
    st = RawStore(STORE)
    wide = league_wide(st)
    print("League-wide, ESPN's default PPR league, 2025 weeks 1-18: close same-position pairs")
    for pos in ("QB", "RB", "WR", "TE"):
        n, h, s = wide[pos]
        print(
            f"  {pos}: {n} pairs; ESPN's pick changes at half-PPR {h / n:.1%}, standard {s / n:.1%}"
        )
    n, h, s = (sum(wide[p][k] for p in ("RB", "WR", "TE")) for k in range(3))
    print(f"  RB/WR/TE: {n} pairs; half-PPR {h / n:.1%}, standard {s / n:.1%}")
    w = week12(st)
    print("Luis's two leagues, week 12 (final lineups)")
    print(f"  scoring: {', '.join(w['leagues'])}")
    print(
        f"  players in close pairs whose league projection equals ESPN's default PPR: "
        f"{w['same']} of {w['players']}"
    )
    print(
        f"  close pairs {w['pairs']}; ESPN's pick changes at half-PPR {w['half']}, "
        f"standard {w['standard']}"
    )
    for line in w["flipped"]:
        print(f"  changes in standard: {line}")
    ex = w["example"]
    for p in ex:
        print(
            f"  example {p['name']}: PPR {p['ppr']:.2f}, half {p['ppr'] - p['catches'] / 2:.2f}, "
            f"standard {p['ppr'] - p['catches']:.2f} ({p['catches']:.2f} catches)"
        )
    (HERE / "scoring_formats.json").write_text(
        json.dumps(
            {
                "league_wide_2025": {
                    k: dict(zip(("pairs", "half", "standard"), v, strict=True))
                    for k, v in wide.items()
                },
                "week12": {
                    k: w[k]
                    for k in ("leagues", "players", "same", "pairs", "half", "standard", "flipped")
                },
                "example": ex,
            },
            indent=1,
        )
        + "\n"
    )
    svg, width, height = chart(ex)
    path = HERE / "template" / "formats.svg"
    path.write_text(svg)
    png(path, width, height)


if __name__ == "__main__":
    main()
