"""Luis's example slide (Dec 3): Caleb Williams, week 12, the frozen formula line by line.

    uv run --with python-pptx --with pillow python caleb_slide.py DECK.pptx HEADSHOT.png OUT.pptx

DECK is the course deck (docs/slides/film-room-template.pptx); OUT is DECK with this slide added
as slide 7, in the template's places (title at 55,34 in 34.5 pt; body from 55 to 905).

Numbers: figures/caleb_example.py computes every one (its output: figures/caleb_example.txt),
from the frozen rule in docs/preregistration/endpoint-2025.json. HEADSHOT is ESPN's photo, not in
the repository. Luis then edited the page in Google Slides: the experts' gap row is gone (it is
0.00: a Thursday lock comes before Sunday's FantasyPros read) and the read time is in ET.
"""

from __future__ import annotations

import sys

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.text import MSO_AUTO_SIZE, PP_ALIGN
from pptx.util import Pt

PURPLE, ORANGE, INK, BODY, GREY = "543d76", "af4d00", "24212a", "5f5966", "8a8492"
RULE = "d9d5de"

ROWS = [  # factor, this week, weight x (this week - average), nudge
    ("Vegas team points", "29.0 (O/U 56.5)", "0.328 × (29.0 − 22.76)", "+2.05"),
    ("Wind (mph)", "0, dome", "−0.082 × (0 − 5.18)", "+0.42"),
    ("Red-zone plays a game", "0.6", "0.677 × (0.6 − 0.59)", "+0.01"),
    ("Questionable", "no, not on report", "−1.31 × (0 − 0.0266)", "+0.03"),
    ("Point spread", "CHI by 1.5", "weight ≈ 0", "0.00"),
    ("Experts’ gap", "Thursday game", "read Sunday, too late", "0.00"),
]


SOURCES = [  # what each number on the slide is read from
    ("ESPN Proj, Actual", "ESPN Fantasy projection and box score"),
    ("Vegas team points, spread", "nflverse schedule, closing line"),
    ("Wind", "Open-Meteo forecast (a dome counts as 0)"),
    ("Red-zone plays", "nflverse play-by-play, weeks 1\u201311"),
    ("Questionable", "the NFL\u2019s final injury report (nflverse)"),
    ("Experts\u2019 gap", "FantasyPros\u2019 Sunday consensus ranks"),
    ("Weights, averages", "the frozen formula, fit on 2018\u201324"),
]


def box(slide, x, y, w, h, text, size, color, bold=False, align=PP_ALIGN.LEFT, runs=None):
    tb = slide.shapes.add_textbox(Pt(x), Pt(y), Pt(w), Pt(h))
    tf = tb.text_frame
    tf.word_wrap, tf.auto_size = True, MSO_AUTO_SIZE.NONE
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    p = tf.paragraphs[0]
    p.alignment = align
    for t, c, b in runs or [(text, color, bold)]:
        r = p.add_run()
        r.text = t
        r.font.name, r.font.size, r.font.bold = "Arial", Pt(size), b
        r.font.color.rgb = RGBColor.from_string(c)
    return tb


def rule(slide, x, y, w):
    bar = slide.shapes.add_shape(1, Pt(x), Pt(y), Pt(w), Pt(0.75))  # a thin rectangle, no shadow
    bar.fill.solid()
    bar.fill.fore_color.rgb = RGBColor.from_string(RULE)
    bar.line.fill.background()
    bar.shadow.inherit = False


def main() -> None:
    deck, headshot, out = sys.argv[1:4]
    prs = Presentation(deck)
    s = prs.slides.add_slide(prs.slide_layouts[6])
    box(s, 55, 34, 820, 40, "An example: Caleb Williams (QB, Chicago Bears)", 34.5, PURPLE, bold=True)
    box(s, 875, 40, 30, 24, str(len(prs.slides)), 19.5, ORANGE, align=PP_ALIGN.RIGHT)
    s.shapes.add_picture(headshot, Pt(55), Pt(96), Pt(230))  # 600 x 436 -> 230 x 167

    X, W = 305, 600  # the right column
    box(s, X, 86, W, 26, "Week 12 formula: Thanksgiving at Detroit, read at 11 AM CT", 20.2, ORANGE, bold=True)
    box(s, X, 116, W, 24, "", 18, BODY,
        runs=[("ESPN Proj: ", BODY, False), ("15.90 pts", INK, True)])
    cols = [(X, 172, PP_ALIGN.LEFT), (X + 176, 130, PP_ALIGN.LEFT), (X + 312, 218, PP_ALIGN.LEFT),
            (X + W - 70, 70, PP_ALIGN.RIGHT)]  # fmt: skip
    y = 150
    for (cx, cw, al), head in zip(cols, ("Factor", "This week", "weight × (this week − average)", "Nudge"),
                                  strict=True):  # fmt: skip
        box(s, cx, y, cw, 16, head, 11.5, GREY, bold=True, align=al)
    y += 18
    for row in ROWS:
        rule(s, X, y, W)
        for (cx, cw, al), (i, t) in zip(cols, enumerate(row), strict=True):
            color = PURPLE if i == 3 else (INK if i == 0 else BODY)
            box(s, cx, y + 4, cw, 20, t, 14, color, bold=i in (0, 3), align=al)
        y += 24
    rule(s, X, y, W)
    box(s, X, y + 10, W, 26, "", 20, PURPLE,
        runs=[("Film Room Proj: ", PURPLE, True), ("15.90 + 2.51 = ", BODY, False), ("18.41 pts", PURPLE, True)])
    box(s, X, y + 40, W, 24, "", 18, BODY,
        runs=[("Actual: ", BODY, False), ("25.3 pts. ", INK, True),
              ("ESPN missed by 9.4, Film Room by 6.9.", BODY, False)])  # fmt: skip

    box(s, 55, 404, 850, 24, "Where the numbers come from", 20.2, ORANGE, bold=True)
    for i, (label, src) in enumerate(SOURCES):
        cx, cy = (55, 436 + 20 * i) if i < 4 else (505, 436 + 20 * (i - 4))
        box(s, cx, cy, 400, 18, "", 14, BODY, runs=[(f"{label}: ", INK, True), (src, BODY, False)])
    prs.save(out)
    print(out)


if __name__ == "__main__":
    main()
