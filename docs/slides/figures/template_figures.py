"""The pictures in the course-template deck (Dec 3), in the template's colors: the components
diagram (slide 2), Decision 1's formula (slide 3) and its held-out chart (no longer on a slide).

    python3 docs/slides/figures/template_figures.py

The chart reads confirm.json, which confirm.py derives from docs/experiment-log.csv. It writes
template/confirm.svg, template/components.svg and template/formula.svg, then PNGs at 3x for
Google Slides (Chrome, macOS path). Measuring the formula's chips needs Pillow
(`uv run --with pillow python3 ...`).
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
        o.append(f'<text x="{x(t):.1f}" y="240" font-size="15" fill="{GREY}" text-anchor="middle">{t:+.1f}</text>')
    o.append(f'<line x1="{x(0):.1f}" y1="30" x2="{x(0):.1f}" y2="224" stroke="{INK}" stroke-width="2"/>')
    o.append(f'<text x="{x(0) + 7:.1f}" y="34" font-size="15" font-weight="bold" fill="{INK}">pass bar: low end above 0</text>')
    o.append(f'<text x="{(l + W - r) / 2:.0f}" y="266" font-size="14" fill="{GREY}" text-anchor="middle">'
             "points gained per disagreement with ESPN (95% interval)</text>")
    rows = [("dev", "Tuning seasons, 2022–24", GREY, 104), ("confirm", "Held out, run once: 2025–26", PURPLE, 188)]
    for key, label, c, y in rows:
        v = res[key]
        o.append(f'<text x="{x(0) + 7:.1f}" y="{y - 36}" font-size="16" font-weight="bold" fill="{c}">{label}</text>')
        o.append(f'<line x1="{x(v["lo"]):.1f}" y1="{y}" x2="{x(v["hi"]):.1f}" y2="{y}" stroke="{c}" stroke-width="4" stroke-linecap="round"/>')
        o.append(f'<circle cx="{x(v["pts"]):.1f}" cy="{y}" r="8" fill="{c}" stroke="#fff" stroke-width="2"/>')
        o.append(f'<text x="{x(v["pts"]):.1f}" y="{y - 14}" font-size="17" font-weight="bold" fill="{c}" text-anchor="middle">{v["pts"]:+.2f}</text>')
        for end in ("lo", "hi"):
            o.append(f'<text x="{x(v[end]):.1f}" y="{y + 21}" font-size="14" fill="{GREY}" text-anchor="middle">{v[end]:+.2f}</text>')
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


# The frozen formula (docs/preregistration/endpoint-2025.json, weights rounded) and, per position,
# the factors the experiment log and docs/research.md tested and didn't keep. Each row:
# (positions, [(weight, factor)] per position, what was tested and not kept).
ROWS = [
    (["QB"], [[("+0.33", "Vegas team points"), ("+0.68", "red-zone plays a game"), ("\u22120.08", "wind (mph)"),
               ("\u22121.31", "Questionable"), ("+0.44", "experts\u2019 gap")]],
     "point spread (fit to 0), pace, pass rate, expected points, rain, matchup, teammates out, "
     "limited practice, man coverage, pass rush, Sleeper"),
    (["RB", "WR", "TE"], [[("\u22120.52", "Questionable"), ("+0.38", "experts\u2019 gap")],
                         [("\u22121.29", "Questionable"), ("+0.64", "experts\u2019 gap")],
                         [("\u22120.84", "Questionable"), ("+0.45", "experts\u2019 gap")]],
     "Vegas line, wind, matchup, teammates out, pace, red-zone use, expected points, routes, "
     "target location, limited practice, Sleeper; at WR and TE also rain and man/zone coverage"),
    (["K"], [[("+0.07", "points favored by"), ("\u22120.07", "wind (mph)")]],
     "Vegas team points (fit to 0), rain, experts\u2019 gap"),
    (["D/ST"], [[("\u22120.46", "opponent\u2019s Vegas points")]], "experts\u2019 gap"),
]
NOTE = ("Weight: points ESPN missed by per unit of the factor, fit on 2018\u201324 and shrunk toward 0 when "
        "unsure. A factor not yet public an hour before the first kickoff counts as average. Vegas team points: what the "
        "betting line expects the team to score. Experts\u2019 gap: FantasyPros\u2019 Sunday consensus rank, in "
        "ESPN\u2019s points, minus ESPN. Questionable: 1 if tagged, else 0. Never tested (paid or no history): "
        "player props, snap share, %\u00a0started.")


def formula_svg() -> tuple[str, int, int]:
    """Film Room's number as an equation, then a table: per position, each factor's weight, and
    the factors tested and not kept."""
    from PIL import ImageFont

    sup = "/System/Library/Fonts/Supplemental/"
    reg = {n: ImageFont.truetype(sup + "Arial.ttf", n) for n in (13, 15, 16)}
    bold = {n: ImageFont.truetype(sup + "Arial Bold.ttf", n) for n in (16, 25)}
    W, X1, X2, LH = 850, 80, 492, 21  # formula column at X1, "not kept" column at X2
    esc = lambda t: t.replace("&", "&amp;")  # noqa: E731

    def wrap(words: list[str], font, width: float, sep: str = " ") -> list[list[str]]:
        lines, cur = [], []
        for w in words:
            if cur and font.getlength(sep.join([*cur, w])) > width:
                lines.append(cur)
                cur = []
            cur.append(w)
        return lines + [cur]

    o: list[str] = []
    y = 26
    o.append(f'<text x="0" y="{y}" font-size="25" font-weight="bold" fill="{INK}">'
             f'<tspan fill="{PURPLE}">Film Room</tspan> = ESPN&#8217;s projection + &#931; weight &#215; '
             '(factor &#8722; its average)</text>')
    y += 26
    o.append(f'<text x="0" y="{y}" font-size="16" fill="{GREY}">&#931; adds up the factors in the player&#8217;s '
             'row below. At a close call, start the higher number.</text>')
    y += 30
    for x, t in ((0, "Position"), (X1, "In the formula: weight \u00d7 factor"), (X2, "Tested, not kept")):
        o.append(f'<text x="{x}" y="{y}" font-size="13" font-weight="bold" fill="{GREY}">{esc(t)}</text>')
    y += 9
    for poss, formulas, dropped in ROWS:
        o.append(f'<line x1="0" y1="{y}" x2="{W}" y2="{y}" stroke="{RULE}" stroke-width="1.5"/>')
        top, ry = y, y
        for i, (pos, terms) in enumerate(zip(poss, formulas, strict=True)):
            if i:
                o.append(f'<line x1="0" y1="{ry}" x2="{X2 - 14}" y2="{ry}" stroke="{RULE}" stroke-dasharray="3 4"/>')
            lines = wrap([f"{w} \u00d7 {f}" for w, f in terms], bold[16], X2 - 14 - X1, sep="   ")
            o.append(f'<text x="0" y="{ry + 21}" font-size="16" font-weight="bold" fill="{PURPLE}">{pos}</text>')
            ly = ry + 21
            for line in lines:
                spans = []
                for j, term in enumerate(line):
                    w, f = term.split(" \u00d7 ", 1)
                    gap = "   " if j else ""
                    spans.append(f'<tspan font-weight="bold">{gap}{w}</tspan> \u00d7 {esc(f)}')
                o.append(f'<text x="{X1}" y="{ly}" font-size="16" fill="{PURPLE}" xml:space="preserve">{"".join(spans)}</text>')
                ly += LH
            ry = ly - LH + 11
        dl = wrap(dropped.split(" "), reg[15], W - X2 - 12)
        dy = top + 21
        for line in dl:
            o.append(f'<text x="{X2}" y="{dy}" font-size="15" fill="{GREY}">{esc(" ".join(line))}</text>')
            dy += 19
        y = max(ry, dy - 19 + 11)
    o.append(f'<line x1="0" y1="{y}" x2="{W}" y2="{y}" stroke="{RULE}" stroke-width="1.5"/>')
    y += 20
    for line in wrap(NOTE.split(" "), reg[13], W):
        o.append(f'<text x="0" y="{y}" font-size="13" fill="{GREY}">{esc(" ".join(line))}</text>')
        y += 17
    H = y - 10
    head = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" style="{FONT}">',
            f'<rect width="{W}" height="{H}" fill="#fff"/>']
    return "\n".join(head + o + ["</svg>"]) + "\n", W, H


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
    for name, (text, w, h) in (("confirm", confirm_svg(res)), ("components", components_svg()),
                               ("formula", formula_svg())):
        path = OUT / f"{name}.svg"
        path.write_text(text)
        png(path, w, h)
        print(path.with_suffix(".png").relative_to(HERE.parents[2]))


if __name__ == "__main__":
    main()
