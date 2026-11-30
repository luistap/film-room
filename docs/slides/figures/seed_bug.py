"""The debugging story's evidence: the points check before and after the fix, run five
times with the same seed on the same made-up data.

Before (commit 75aab11, endpoint._week_mean_lo, copied below unchanged): the weeks come from
a polars group_by that isn't sorted, so the random row numbers point at different weeks from
run to run. After (commit c3433cb, endpoint._week_mean_ci, imported from the engine): the
weeks are sorted first. Each run is a separate Python process, as a rerun would be.

Run from the repo root (the engine's environment has polars):
    cd engine && uv run python ../docs/slides/figures/seed_bug.py
It writes seed_bug.json and seed_bug.svg next to this file; `--svg-only` redraws the chart from
the committed seed_bug.json without new runs (stdlib only). The data is made up (seed 1):
the confirm run's 27 weeks (2025 weeks 1-18, 2026 weeks 1-9), 250-450 disagreements each,
points gained ~ N(0.7, 6). No real data is read.
"""

from __future__ import annotations

import json
import random
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
RUNS = 5


def made_up_data():
    import polars as pl

    rnd = random.Random(1)
    weeks = [(2025, w) for w in range(1, 19)] + [(2026, w) for w in range(1, 10)]
    rows = [(s, w, rnd.gauss(0.7, 6)) for s, w in weeks for _ in range(rnd.randint(250, 450))]
    return pl.DataFrame(rows, schema=["season", "week", "g"], orient="row")


def old_week_mean_lo(df, col, *, B, seed=7):
    """endpoint._week_mean_lo as it was at 75aab11 (WEEK is grade.WEEK, spelled out)."""
    import polars as pl

    WEEK = ("season", "week")
    agg = df.group_by(WEEK).agg(s=pl.col(col).sum(), k=pl.len())
    s, k = agg["s"].to_list(), agg["k"].to_list()
    rnd = random.Random(seed)
    draws = []
    for _ in range(B):
        idx = rnd.choices(range(len(k)), k=len(k))
        tot = sum(k[i] for i in idx)
        draws.append(sum(s[i] for i in idx) / tot if tot else float("nan"))
    draws.sort()
    return draws[int(0.025 * B)]


def once() -> dict:
    from filmroom.backtest import endpoint

    df = made_up_data()
    return {
        "old": old_week_mean_lo(df, "g", B=2000),
        "fixed": endpoint._week_mean_ci(df, "g", B=2000)[0],
    }


def main() -> None:
    if "--once" in sys.argv:
        print(json.dumps(once()))
        return
    if "--svg-only" in sys.argv:
        (HERE / "seed_bug.svg").write_text(svg(json.loads((HERE / "seed_bug.json").read_text())))
        return
    runs = []
    for _ in range(RUNS):
        out = subprocess.run([sys.executable, __file__, "--once"], capture_output=True, text=True, check=True)
        runs.append(json.loads(out.stdout))
    result = {
        "what": "lower bound of the 95% week bootstrap, seed 7, same made-up data, separate processes",
        "old_75aab11": [r["old"] for r in runs],
        "fixed_c3433cb": [r["fixed"] for r in runs],
    }
    (HERE / "seed_bug.json").write_text(json.dumps(result, indent=2) + "\n")
    (HERE / "seed_bug.svg").write_text(svg(result))
    for i, r in enumerate(runs, 1):
        print(f"run {i}: before the fix {r['old']:+.4f} | after {r['fixed']:+.4f}")


def svg(res: dict) -> str:
    """A dot strip: one row per version, one dot per run, on the lower bound's axis."""
    old, fixed = res["old_75aab11"], res["fixed_c3433cb"]
    lo = min(old + fixed) - 0.002
    hi = max(old + fixed) + 0.002
    W, H, left, right = 860, 300, 190, 250
    x = lambda v: left + (v - lo) / (hi - lo) * (W - left - right)  # noqa: E731
    rows = [("Before the fix", "75aab11", old, "#e76624", 95), ("After the fix", "c3433cb", fixed, "#338ced", 185)]
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" '
           'aria-label="Lower bound over five runs with the same seed: before the fix it changes every run; after, it is identical.">']
    # axis ticks (recessive hairlines)
    t = round(lo, 3)
    while t <= hi:
        out.append(f'<line x1="{x(t):.1f}" y1="50" x2="{x(t):.1f}" y2="230" stroke="#2a2a2e" stroke-width="1"/>')
        out.append(f'<text x="{x(t):.1f}" y="258" text-anchor="middle" class="tick">{t:+.3f}</text>')
        t = round(t + 0.002, 3)
    out.append(f'<text x="{(left + W - right) / 2:.0f}" y="292" text-anchor="middle" class="axis">'
               'LOWER BOUND, POINTS PER DISAGREEMENT · 5 RUNS, SEED 7</text>')
    for label, commit, vals, color, y in rows:
        out.append(f'<text x="0" y="{y - 6}" class="row">{label}</text>')
        out.append(f'<text x="0" y="{y + 20}" class="commit">{commit}</text>')
        distinct = sorted(set(round(v, 6) for v in vals))
        for v in vals:
            out.append(f'<circle cx="{x(v):.1f}" cy="{y}" r="9" fill="{color}" stroke="#131315" stroke-width="2.5"/>')
        label = f"{vals[0]:+.4f} × {len(vals)}" if len(distinct) == 1 else f"{min(vals):+.4f} to {max(vals):+.4f}"
        out.append(f'<text x="{W - right + 28}" y="{y + 8}" class="val">{label}</text>')
    out.append("</svg>")
    return "\n".join(out) + "\n"


if __name__ == "__main__":
    main()
