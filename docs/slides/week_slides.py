"""Three sketches of "A week at a glance" (Dec 4), in the course deck's look.

    uv run --with python-pptx --with pillow python week_slides.py OUT.pptx [timeline]

With "timeline", only sketch A (Luis's pick, Dec 4).

Times are week 13 of 2026 in Central time, as the app shows them, from the code:
- engine/railway-worker: the worker wakes at :00 :15 :30 :45; engine/railway-job: the tick
  every run, Vegas lines at 10a 2p 6p 10p ET (9a 1p 5p 9p CT), the writer after the tick.
- writer/run.py due(): the writer runs on the hour and at any quarter hour with a lock.
- tick.py, cli.py cmd_tick: in the quarter hour before a lock, save the lines, ESPN's
  projections and Sleeper's; at a Sunday lock also FantasyPros' consensus.
- pit.py LOCK_BEFORE_KICKOFF = 60 min; calls.freeze: a passed lock keeps the last call shown.
- run.py writer_week: the week in play until its last kickoff + 4 h (Mon 7:15p CT + 4 h ->
  the midnight run opens week 13).
- receipts.grade_at: the first Tuesday 5 PM ET (4 PM CT) after the week's last game.
- week 13 kickoffs (nflverse games.csv): Thu 7:15p; Sun 12p (7 games), 3:05p, 3:25p, 7:20p;
  Mon 7:15p CT.
"""

from __future__ import annotations

import sys

from PIL import ImageFont
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_AUTO_SIZE, PP_ALIGN
from pptx.util import Pt

PURPLE, ORANGE, INK, BODY, GREY, RULE = "543d76", "af4d00", "24212a", "5f5966", "8a8492", "d9d5de"
ARIAL = "/System/Library/Fonts/Supplemental/Arial.ttf"
ARIAL_B = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"
L, R = 55, 905
TITLE = "A week at a glance: week 13"
NUMBER = "8"


def nlines(runs, size, width) -> int:
    """Lines Arial needs for these runs at this width (bold runs measured bold)."""
    words = []
    for t, _, b in runs:
        words += [(w, b) for w in t.split(" ") if w]
    fonts = {False: ImageFont.truetype(ARIAL, size), True: ImageFont.truetype(ARIAL_B, size)}
    n, cur = 1, 0.0
    space = fonts[False].getlength(" ")
    for w, b in words:
        wl = fonts[b].getlength(w)
        if cur and cur + space + wl > width:
            n, cur = n + 1, wl
        else:
            cur = cur + space + wl if cur else wl
    return n


def box(slide, x, y, w, runs, size, align=PP_ALIGN.LEFT, spacing=1.16) -> float:
    """A text box with no inset; runs are (text, color, bold). Returns the y below it."""
    h = nlines(runs, size, w) * size * spacing
    tb = slide.shapes.add_textbox(Pt(x), Pt(y), Pt(w), Pt(h))
    tf = tb.text_frame
    tf.word_wrap, tf.auto_size = True, MSO_AUTO_SIZE.NONE
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    p = tf.paragraphs[0]
    p.alignment = align
    for t, c, b in runs:
        r = p.add_run()
        r.text = t
        r.font.name, r.font.size, r.font.bold = "Arial", Pt(size), b
        r.font.color.rgb = RGBColor.from_string(c)
    return y + h


def bar(slide, x, y, w, h=0.75, color=RULE):
    s = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Pt(x), Pt(y), Pt(w), Pt(h))
    s.fill.solid()
    s.fill.fore_color.rgb = RGBColor.from_string(color)
    s.line.fill.background()
    s.shadow.inherit = False


def dot(slide, cx, cy, d, color):
    s = slide.shapes.add_shape(MSO_SHAPE.OVAL, Pt(cx - d / 2), Pt(cy - d / 2), Pt(d), Pt(d))
    s.fill.solid()
    s.fill.fore_color.rgb = RGBColor.from_string(color)
    s.line.fill.background()
    s.shadow.inherit = False


def frame(prs, title=TITLE):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    box(s, L, 34, 820, [(title, PURPLE, True)], 34.5)
    box(s, R - 30, 40, 30, [(NUMBER, ORANGE, False)], 19.5, align=PP_ALIGN.RIGHT)
    return s


def field(s, x, y, w, head, body, hsize=20.2, bsize=21) -> float:
    box(s, x, y, w, [(head, ORANGE, True)], hsize)
    return box(s, x, y + hsize * 1.16 + 7, w, body if isinstance(body, list) else [(body, BODY, False)], bsize)


# ---------- A: a timeline, Tuesday to Tuesday ----------

DAYS = [  # label, width, [(time, text, kind)]: kind "key" gets a purple dot
    ("Tue Dec 1", 122, [("12a", "week 13 opens", ""), ("4p", "week 12 graded", "key")]),
    ("Wed", 78, []),
    ("Thu Dec 3", 104, [("6:15p", "Thursday night locks", "key")]),
    ("Fri", 78, [("", "the demo", "")]),
    ("Sat", 78, []),
    ("Sun Dec 6", 170, [("11a", "noon games lock", "key"), ("2:05p, 2:25p", "afternoon games lock", "key"),
                        ("6:20p", "Sunday night locks", "key")]),  # fmt: skip
    ("Mon Dec 7", 110, [("6:15p", "Monday night locks", "key")]),
    ("Tue Dec 8", 110, [("4p", "week 13 graded", "key")]),
]


def timeline(prs):
    s = frame(prs)
    assert sum(w for _, w, _ in DAYS) == R - L
    x, line_y = L, 140
    bar(s, L, line_y - 0.75, R - L, 1.5)
    for label, w, events in DAYS:
        box(s, x, 108, w - 6, [(label, ORANGE, True)], 15)
        dot(s, x + 4.5, line_y, 9, PURPLE if any(k == "key" for *_, k in events) else RULE)
        y = line_y + 14
        for t, text, _ in events:
            runs = ([(t + " ", INK, True)] if t else []) + [(text, BODY, False)]
            y = box(s, x, y, w - 8, runs, 13.5) + 7
        if not events:
            box(s, x, y, w - 8, [("calls update hourly", GREY, False)], 12)
        x += w
    y0 = 300
    bar(s, L, y0 - 14, R - L)
    cols = [
        ("Every hour", "The server on Railway rebuilds every league’s calls from ESPN (lineup, "
         "projections, injury tags), the newest Vegas lines and the forecast."),
        ("At each lock", "1 hour before the earlier kickoff. Just before it, the server saves the "
         "lines and ESPN’s projections, and the call freezes."),
        ("Tuesday 4 PM", "After stat corrections, last week’s frozen calls are graded on ESPN’s "
         "box score in Receipts."),
    ]  # fmt: skip
    cw, gap = 266, 26
    for i, (head, body) in enumerate(cols):
        field(s, L + i * (cw + gap), y0, cw, head, body, hsize=18, bsize=15.5)
    box(s, L, 440, R - L, [("All times Central. Vegas lines are also read at 9a, 1p, 5p and 9p every day.",
                            GREY, False)], 13)  # fmt: skip


# ---------- B: the template's own stacked fields ----------


def stacked(prs):
    s = frame(prs)
    rows = [
        ("Every 15 minutes", "A server on Railway wakes and checks for a lock in the next 15 minutes. "
         "Most checks find none and stop."),
        ("Every hour", "It rebuilds every league’s calls from ESPN, the newest Vegas lines and the "
         "forecast. The app shows the newest."),
        ("At each lock, 1 hour before the earlier kickoff", [
            ("Thu 6:15p · Sun 11a, 2:05p, 2:25p, 6:20p · Mon 6:15p CT. ", INK, True),
            ("Just before each, it saves the lines and ESPN’s projections; the call freezes.", BODY, False)]),
        ("Tuesday 4 PM CT", "Last week’s frozen calls are graded on ESPN’s box score, after stat "
         "corrections. The new week opened at midnight."),
    ]  # fmt: skip
    for (head, body), y in zip(rows, [113, 208, 303, 398], strict=True):
        field(s, L, y, R - L, head, body, bsize=19)


# ---------- C: a table, in order ----------

TABLE = [
    ("Tue Dec 1", "12a", "Week 13 opens. From here the calls update every hour.", False),
    ("Tue Dec 1", "4p", "Week 12’s frozen calls are graded on ESPN’s box score.", True),
    ("Every day", "9a, 1p, 5p, 9p", "Vegas lines read (The Odds API).", False),
    ("Thu Dec 3", "6:15p", "Thursday night’s calls lock.", True),
    ("Sun Dec 6", "11a", "Noon games lock (7 games). FantasyPros read at each Sunday lock.", True),
    ("Sun Dec 6", "2:05p, 2:25p", "Afternoon games lock.", True),
    ("Sun Dec 6", "6:20p", "Sunday night locks.", True),
    ("Mon Dec 7", "6:15p", "Monday night locks.", True),
    ("Tue Dec 8", "4p", "Week 13 graded. Week 14 opened at midnight.", True),
]


def table(prs):
    s = frame(prs)
    cols = [(L, 110), (L + 112, 130), (L + 250, R - L - 250)]
    y = 102
    for (x, w), head in zip(cols, ("Day", "Time (CT)", "What Film Room does"), strict=True):
        box(s, x, y, w, [(head, GREY, True)], 12.5)
    y += 19
    for day, t, what, key in TABLE:
        bar(s, L, y, R - L)
        box(s, cols[0][0], y + 5, cols[0][1], [(day, INK, True)], 15)
        box(s, cols[1][0], y + 5, cols[1][1], [(t, PURPLE if key else BODY, key)], 15)
        box(s, cols[2][0], y + 5, cols[2][1], [(what, BODY, False)], 15)
        y += 27
    bar(s, L, y, R - L)
    field(s, L, y + 14, R - L, "What a lock means",
          "1 hour before the earlier kickoff of the two players. In the 15 minutes before it, the server "
          "saves the lines and ESPN’s projections, and that call never changes again.", hsize=18, bsize=16)  # fmt: skip


def main() -> None:
    prs = Presentation()
    prs.slide_width, prs.slide_height = Pt(960), Pt(540)
    for build in [timeline] if sys.argv[2:] == ["timeline"] else [timeline, stacked, table]:
        build(prs)
    prs.save(sys.argv[1])
    print(sys.argv[1])


if __name__ == "__main__":
    main()
