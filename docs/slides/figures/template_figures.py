"""The two pictures in the course-template deck (Dec 3), in the template's colors: Decision 1's
chart (slide 3) and the components diagram (slide 2).

    python3 docs/slides/figures/template_figures.py

The chart reads confirm.json, which confirm.py derives from docs/experiment-log.csv. It writes
template/confirm.svg and template/components.svg, then PNGs at 3x for Google Slides (Chrome,
macOS path).
"""

from __future__ import annotations

import json
import subprocess
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE / "template"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

# The template's own colors (read from its PDF): title purple, heading orange, body text.
PURPLE, ORANGE, INK, GREY = "#543d76", "#af4d00", "#24212a", "#5f5966"
RULE, BOX = "#d9d5de", "#f7f5fa"
FONT = "font-family:Arial,Helvetica,sans-serif"


def confirm_svg(res: dict) -> tuple[str, int, int]:
    """Points gained per disagreement with ESPN, 95% interval: the tuning seasons and the
    held-out run, against the pass bar at 0."""
    W, H, l, r = 440, 276, 24, 20
    lo, hi = -0.1, 1.3
    x = lambda v: l + (v - lo) / (hi - lo) * (W - l - r)  # noqa: E731
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" style="{FONT}">',
         f'<rect width="{W}" height="{H}" fill="#fff"/>']
    for t in (0.4, 0.8, 1.2):
        o.append(f'<line x1="{x(t):.1f}" y1="44" x2="{x(t):.1f}" y2="222" stroke="{RULE}"/>')
    for t in (0.0, 0.4, 0.8, 1.2):
        o.append(f'<text x="{x(t):.1f}" y="240" font-size="13" fill="{GREY}" text-anchor="middle">{t:+.1f}</text>')
    o.append(f'<line x1="{x(0):.1f}" y1="30" x2="{x(0):.1f}" y2="224" stroke="{INK}" stroke-width="2"/>')
    o.append(f'<text x="{x(0) + 7:.1f}" y="34" font-size="13" font-weight="bold" fill="{INK}">pass bar: low end above 0</text>')
    o.append(f'<text x="{(l + W - r) / 2:.0f}" y="266" font-size="13" fill="{GREY}" text-anchor="middle">'
             "points gained per disagreement with ESPN (95% interval)</text>")
    rows = [("dev", "Tuning seasons, 2022–24", GREY, 104), ("confirm", "Held out, run once: 2025–26", PURPLE, 188)]
    for key, label, c, y in rows:
        v = res[key]
        o.append(f'<text x="{x(0) + 7:.1f}" y="{y - 36}" font-size="14" font-weight="bold" fill="{c}">{label}</text>')
        o.append(f'<line x1="{x(v["lo"]):.1f}" y1="{y}" x2="{x(v["hi"]):.1f}" y2="{y}" stroke="{c}" stroke-width="4" stroke-linecap="round"/>')
        o.append(f'<circle cx="{x(v["pts"]):.1f}" cy="{y}" r="8" fill="{c}" stroke="#fff" stroke-width="2"/>')
        o.append(f'<text x="{x(v["pts"]):.1f}" y="{y - 14}" font-size="15" font-weight="bold" fill="{c}" text-anchor="middle">{v["pts"]:+.2f}</text>')
        for end in ("lo", "hi"):
            o.append(f'<text x="{x(v[end]):.1f}" y="{y + 20}" font-size="12" fill="{GREY}" text-anchor="middle">{v[end]:+.2f}</text>')
    o.append("</svg>")
    return "\n".join(o) + "\n", W, H


def components_svg() -> tuple[str, int, int]:
    """Four parts, two rows: the backtest hands the frozen rule to the server, the server writes
    each user's week to Supabase, the app reads it."""
    W, H, bw, bh = 460, 190, 176, 52
    xs, ys = (8, W - 8 - bw), (40, 128)
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" style="{FONT}">',
         f'<rect width="{W}" height="{H}" fill="#fff"/>',
         '<defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">'
         f'<path d="M0,0 L10,5 L0,10 z" fill="{GREY}"/></marker></defs>']
    boxes = [(0, 0, "Backtest", "Python · 2018–2026 data"),
             (1, 0, "Server", "Python on Railway · hourly"),
             (1, 1, "Supabase", "database · Google sign-in"),
             (0, 1, "iPhone app", "SwiftUI · This Week, Receipts")]
    for cx, cy, t, s in boxes:
        bx, by = xs[cx], ys[cy]
        o.append(f'<rect x="{bx}" y="{by}" width="{bw}" height="{bh}" rx="8" fill="{BOX}" stroke="{RULE}" stroke-width="1.5"/>')
        o.append(f'<text x="{bx + 12}" y="{by + 22}" font-size="15" font-weight="bold" fill="{PURPLE}">{t}</text>')
        o.append(f'<text x="{bx + 12}" y="{by + 40}" font-size="12" fill="{GREY}">{s}</text>')
    o.append(f'<text x="{W / 2:.0f}" y="14" font-size="12" fill="{GREY}" text-anchor="middle">data: ESPN · nflverse · The Odds API · FantasyPros</text>')
    for bx in (xs[0] + bw / 2, xs[1] + bw / 2):
        o.append(f'<path d="M{bx:.0f},20 V{ys[0] - 2}" stroke="{GREY}" stroke-width="1.5" marker-end="url(#a)"/>')
    mid = (xs[0] + bw + xs[1]) / 2

    def arrow(x1: float, y1: float, x2: float, y2: float, label: str, lx: float, ly: float, anchor: str = "middle") -> None:
        o.append(f'<path d="M{x1:.0f},{y1:.0f} L{x2:.0f},{y2:.0f}" stroke="{GREY}" stroke-width="1.5" marker-end="url(#a)"/>')
        o.append(f'<text x="{lx:.0f}" y="{ly:.0f}" font-size="12" font-weight="bold" fill="{ORANGE}" text-anchor="{anchor}">{label}</text>')

    arrow(xs[0] + bw + 2, ys[0] + bh / 2, xs[1] - 2, ys[0] + bh / 2, "frozen rule", mid, ys[0] + bh / 2 - 7)
    sx = xs[1] + bw / 2
    arrow(sx, ys[0] + bh + 2, sx, ys[1] - 2, "each user's week", sx - 8, (ys[0] + bh + ys[1]) / 2 + 4, "end")
    arrow(xs[1] - 2, ys[1] + bh / 2, xs[0] + bw + 2, ys[1] + bh / 2, "your week", mid, ys[1] + bh / 2 - 7)
    o.append("</svg>")
    return "\n".join(o) + "\n", W, H


def png(svg_path: Path, w: int, h: int) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        page = Path(tmp) / "p.html"
        page.write_text(f'<!doctype html><html><body style="margin:0;background:#fff">{svg_path.read_text()}</body></html>')
        subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", f"--window-size={w},{h}",
                        "--force-device-scale-factor=3", f"--screenshot={svg_path.with_suffix('.png')}", page.as_uri()],
                       check=True, capture_output=True)  # fmt: skip


def main() -> None:
    OUT.mkdir(exist_ok=True)
    res = json.loads((HERE / "confirm.json").read_text())
    for name, (text, w, h) in (("confirm", confirm_svg(res)), ("components", components_svg())):
        path = OUT / f"{name}.svg"
        path.write_text(text)
        png(path, w, h)
        print(path.with_suffix(".png").relative_to(HERE.parents[2]))


if __name__ == "__main__":
    main()
