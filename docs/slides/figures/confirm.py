"""Decision 1's evidence: the frozen rule's points gained per disagreement with ESPN, on the
tuning seasons and on the held-out run, read from docs/experiment-log.csv (committed).

    python3 docs/slides/figures/confirm.py

It writes confirm.json and confirm.svg next to this file. Rows used:
- the held-out run: kind "confirm" (Nov 23, commit 13de11c);
- the tuning run: kind "endpoint-dev", candidate-fp-open pooled on 2022-2024, n 18263 (Nov 17),
  the dev result the freeze was based on.
"""

from __future__ import annotations

import csv
import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
LOG = HERE.parents[1] / "experiment-log.csv"
PTS = re.compile(r"([+-]\d+\.\d+) pts per disagreement \(week bootstrap ([+-]\d+\.\d+) to ([+-]\d+\.\d+)")
RIGHT = re.compile(r"right on (\d+\.\d+)% of (\d+)")


def parse(row: dict) -> dict:
    m, r = PTS.search(row["result"]), RIGHT.search(row["result"])
    if not m or not r:
        raise SystemExit(f"can't read the result on {row['date']} {row['kind']}")
    return {"date": row["date"], "kind": row["kind"], "seasons": row["judged_seasons"],
            "pts": float(m[1]), "lo": float(m[2]), "hi": float(m[3]),
            "right": float(r[1]), "n": int(r[2])}  # fmt: skip


def main() -> None:
    rows = list(csv.DictReader(LOG.open()))
    # the same-position rule's run; the cross-position test (Dec 9) has its own confirm row
    confirm = [r for r in rows if r["kind"] == "confirm"
               and r["hypothesis"] == "candidate-fp-open beats ESPN on pooled disagreements"]
    dev = [r for r in rows if r["kind"] == "endpoint-dev" and r["hypothesis"].startswith("candidate-fp-open pooled")
           and r["n"] == "18263"]  # fmt: skip
    if len(confirm) != 1 or len(dev) != 1:
        raise SystemExit(f"expected one confirm row and one dev row, found {len(confirm)} and {len(dev)}")
    res = {"dev": parse(dev[0]), "confirm": parse(confirm[0])}
    (HERE / "confirm.json").write_text(json.dumps(res, indent=2) + "\n")
    (HERE / "confirm.svg").write_text(svg(res))
    for k, v in res.items():
        print(f"{k}: {v['pts']:+.2f} ({v['lo']:+.2f} to {v['hi']:+.2f}), right on {v['right']}% of {v['n']}")


def svg(res: dict) -> str:
    """One interval per run against the pass bar at 0 (a single series: no legend)."""
    W, H, left, right = 900, 330, 250, 50
    lo, hi = -0.2, 1.4
    x = lambda v: left + (v - lo) / (hi - lo) * (W - left - right)  # noqa: E731
    green = "#30D158"
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" '
           'aria-label="Points gained per disagreement with ESPN, with 95% intervals: tuning seasons +0.88, held-out run +0.74; both above 0.">']
    for t in (0.0, 0.4, 0.8, 1.2):
        out.append(f'<line x1="{x(t):.1f}" y1="40" x2="{x(t):.1f}" y2="250" stroke="#2a2a2e" stroke-width="1"/>')
        out.append(f'<text x="{x(t):.1f}" y="278" text-anchor="middle" class="tick">{t:+.1f}</text>')
    # the pass bar
    out.append(f'<line x1="{x(0):.1f}" y1="30" x2="{x(0):.1f}" y2="255" stroke="#F2F2F0" stroke-width="2"/>')
    out.append(f'<text x="{x(0) + 10:.1f}" y="34" class="bar">PASS BAR: LOWER BOUND ABOVE 0</text>')
    out.append(f'<text x="{(left + W - right) / 2:.0f}" y="318" text-anchor="middle" class="axis">'
               'POINTS GAINED PER DISAGREEMENT WITH ESPN · 95% WEEK BOOTSTRAP</text>')
    rows = [("dev", "Tuning seasons", "2022–2024 · Nov 17", 105), ("confirm", "Held out, run once", "2025 + 2026 wk 1–9 · Nov 23", 200)]
    for key, label, sub, y in rows:
        r = res[key]
        out.append(f'<text x="0" y="{y - 6}" class="row">{label}</text>')
        out.append(f'<text x="0" y="{y + 20}" class="commit">{sub}</text>')
        out.append(f'<line x1="{x(r["lo"]):.1f}" y1="{y}" x2="{x(r["hi"]):.1f}" y2="{y}" stroke="{green}" '
                   'stroke-width="4" stroke-linecap="round"/>')
        out.append(f'<circle cx="{x(r["pts"]):.1f}" cy="{y}" r="11" fill="{green}" stroke="#131315" stroke-width="3"/>')
        out.append(f'<text x="{x(r["pts"]):.1f}" y="{y - 22}" text-anchor="middle" class="val">{r["pts"]:+.2f}</text>')
        out.append(f'<text x="{x(r["lo"]):.1f}" y="{y + 32}" text-anchor="middle" class="end">{r["lo"]:+.2f}</text>')
        out.append(f'<text x="{x(r["hi"]):.1f}" y="{y + 32}" text-anchor="middle" class="end">{r["hi"]:+.2f}</text>')
    out.append("</svg>")
    return "\n".join(out) + "\n"


if __name__ == "__main__":
    main()
