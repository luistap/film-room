"""The course-template deck (Luis, Dec 3): template-text.md -> film-room-template.pptx.

    uv run --with python-pptx --with pillow python docs/slides/template_deck.py COMMIT

It copies the course template's layout (Arial; title #543d76, headings #af4d00, body #5f5966;
sizes and positions read from Luis's copy of the template as a PDF): six slides with the
template's own headings and one or two lines under each, plus the two pictures from
figures/template_figures.py. COMMIT is the commit the slides describe: slide 1 shows it and
every evidence link points at it. Upload the .pptx to Google Drive to open it in Slides.
"""

from __future__ import annotations

import re
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.text import MSO_AUTO_SIZE, PP_ALIGN
from pptx.util import Pt

HERE = Path(__file__).resolve().parent
REPO = "https://github.com/luistap/film-room"
PURPLE, ORANGE, INK, BODY = "543d76", "af4d00", "24212a", "5f5966"
ARIAL = "/System/Library/Fonts/Supplemental/Arial.ttf"
LINE = 1.16  # Arial's single line height, as a multiple of its size
L, R = 55, 905  # the template's left edge and right edge (pt, on a 960 x 540 slide)
IMAGE = re.compile(r"^\[(?!phone )(.+\.png)\]$")
PHONE = re.compile(r"^\[phone (.+?\.png)(?: \| (.+))?\]$")  # a screenshot in a phone frame | caption


def parse(md: str) -> list[dict]:
    slides = []
    for chunk in re.split(r"^## ", md, flags=re.M)[1:]:
        head, *fields = re.split(r"^### ", chunk, flags=re.M)
        n, title = head.strip().split("\n")[0].split(" · ", 1)
        out = {}
        for f in fields:
            name, *lines = [x for x in f.strip().split("\n") if x.strip()]
            img = [m[1] for x in lines if (m := IMAGE.match(x))]
            ev = [x.removeprefix("Evidence: ") for x in lines if x.startswith("Evidence: ")]
            phone = [(m[1], m[2]) for x in lines if (m := PHONE.match(x))]
            body = [x for x in lines if not IMAGE.match(x) and not PHONE.match(x) and not x.startswith("Evidence: ")]
            out[name] = {"body": "\n".join(body), "image": img[0] if img else None,
                         "phone": phone[0][0] if phone else None, "phones": phone,
                         "evidence": ev[0] if ev else None}
        slides.append({"n": int(n), "title": title.strip(), "fields": out})
    return slides


def lines(text: str, size: float, width: float) -> int:
    if "\n" in text:
        return sum(lines(t, size, width) for t in text.split("\n"))
    font, n, cur = ImageFont.truetype(ARIAL, size), 1, ""
    for w in text.split(" "):  # not at no-break spaces
        t = f"{cur} {w}".strip()
        if font.getlength(t) > width and cur:
            n, cur = n + 1, w
        else:
            cur = t
    return n


def box(slide, x, y, w, h, runs, size, color, bold=False, align=PP_ALIGN.LEFT):
    """A text box with no inset; runs are (text, link or None) pairs."""
    tb = slide.shapes.add_textbox(Pt(x), Pt(y), Pt(w), Pt(h))
    tf = tb.text_frame
    tf.word_wrap, tf.auto_size = True, MSO_AUTO_SIZE.NONE
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    p = tf.paragraphs[0]
    p.alignment = align
    for text, link in runs:
        for i, part in enumerate(text.split("\n")):  # each body line is its own paragraph
            if i:
                p = tf.add_paragraph()
                p.alignment = align
            r = p.add_run()
            r.text = part
            r.font.name, r.font.size, r.font.bold = "Arial", Pt(size), bold
            r.font.color.rgb = RGBColor.from_string(color)
            if link:
                r.hyperlink.address = link
    return y + h


def field(slide, x, y, w, name, f, commit, head: float = 20.2, size: float = 21, color=BODY):
    """The template's heading, then the body under it; returns the y below what it drew."""
    box(slide, x, y, w, head * LINE, [(name, None)], head, ORANGE, bold=True)
    y += 31
    if f["body"]:
        y = box(slide, x, y, w, lines(f["body"], size, w) * size * LINE, [(f["body"], None)], size, color)
    if f["evidence"]:
        y = evidence(slide, x, y + 4, w, f["evidence"], commit)
    return y


def evidence(slide, x, y, w, paths: str, commit: str) -> float:
    """"Evidence: a · b", each path linked to the file at ``commit``."""
    runs: list[tuple[str, str | None]] = [("Evidence: ", None)]
    for i, path in enumerate(paths.split(" · ")):
        runs += [(" · ", None)] if i else []
        runs.append((path, f"{REPO}/blob/{commit}/{path.split('::')[0]}"))
    return box(slide, x, y, w, 17 * LINE, runs, 15, BODY)


def picture(slide, rel, x, y, w):
    path = HERE / "figures" / rel.removeprefix("figures/")
    with Image.open(path) as im:
        h = w * im.height / im.width
    slide.shapes.add_picture(str(path), Pt(x), Pt(y), Pt(w), Pt(h))
    return y + h


def phone(slide, rel, x, y, w, tmp: Path):
    """A screenshot in a dark phone frame with round corners (transparent outside)."""
    with Image.open(HERE / rel) as im:
        shot = im.convert("RGBA")
    sw, sh = shot.size
    bz = round(sw * 0.035)
    W2, H2 = sw + 2 * bz, sh + 2 * bz
    frame = Image.new("RGBA", (W2, H2), (0, 0, 0, 0))
    outer = Image.new("L", (W2, H2), 0)
    ImageDraw.Draw(outer).rounded_rectangle((0, 0, W2 - 1, H2 - 1), radius=round(W2 * 0.15), fill=255)
    frame.paste(Image.new("RGBA", (W2, H2), (28, 28, 31, 255)), (0, 0), outer)
    inner = Image.new("L", (sw, sh), 0)
    ImageDraw.Draw(inner).rounded_rectangle((0, 0, sw - 1, sh - 1), radius=round(sw * 0.12), fill=255)
    frame.paste(shot, (bz, bz), inner)
    out = tmp / f"phone-{Path(rel).stem}.png"
    frame.save(out)
    h = w * H2 / W2
    slide.shapes.add_picture(str(out), Pt(x), Pt(y), Pt(w), Pt(h))
    return y + h


def build(slides: list[dict], commit: str, tmp: Path) -> Presentation:
    prs = Presentation()
    prs.slide_width, prs.slide_height = Pt(960), Pt(540)
    for s in slides:
        slide = prs.slides.add_slide(prs.slide_layouts[6])
        box(slide, L, 34, 820, 34.5 * LINE, [(s["title"], None)], 34.5, PURPLE, bold=True)
        box(slide, R - 30, 40, 30, 24, [(str(s["n"]), None)], 19.5, ORANGE, align=PP_ALIGN.RIGHT)
        F, W = s["fields"], R - L
        phones = [n for n, f in F.items() if f["phone"]]
        if s["title"] == "Film Room":
            y = field(slide, L, 106, W, "What was built", F["What was built"], commit, head=24, size=25.5, color=INK)
            y = field(slide, L, max(225, y + 14), W, "Why we wanted to make it", F["Why we wanted to make it"], commit)
            field(slide, L, max(322, y + 14), W, "The demo", F["The demo"], commit)  # template spots, or lower
            box(slide, L, 451, W, 20, [(F["Names and EIDs"]["body"], None)], 17.2, BODY)
            repo, _ = F["Repository URL and commit"]["body"].split(" · ")
            box(slide, L, 472, W, 20, [(repo, REPO), ("   ", None), (f"commit {commit}", f"{REPO}/tree/{commit}")], 17.2, BODY)
        elif s["title"] == "What we contributed":
            for (name, f), (x, y) in zip(F.items(), [(L, 121), (506, 121), (L, 278), (506, 278)]):
                w = 420 if x == L else R - 506
                if f["image"]:
                    box(slide, x, y, w, 24, [(name, None)], 20.2, ORANGE, bold=True)
                    picture(slide, f["image"], x, y + 34, w)
                else:
                    field(slide, x, y, w, name, f, commit)
        elif phones and len(phones) == len(F):  # a row of screens, each with a caption
            col = W / len(F)
            pw = min(150, col - 24)
            for i, (name, f) in enumerate(F.items()):
                cx = L + i * col
                bottom = phone(slide, f["phone"], cx + (col - pw) / 2, 108, pw, tmp)
                box(slide, cx + 6, bottom + 12, col - 12, 24, [(name, None)], 18, ORANGE, bold=True, align=PP_ALIGN.CENTER)
                box(slide, cx + 6, bottom + 38, col - 12, 2 * 16 * LINE, [(f["body"], None)], 15, BODY, align=PP_ALIGN.CENTER)
        elif phones:  # the text stacked on the left, one screen or two side by side on the right
            shots = [p for f in F.values() for p in f["phones"]]
            pw, gap = (160, 0) if len(shots) == 1 else (128, 14)
            block = len(shots) * pw + (len(shots) - 1) * gap
            y = 121
            for name, f in F.items():
                y = field(slide, L, y, W - block - 34, name, f, commit) + 12
            for i, (rel, caption) in enumerate(shots):
                x = R - block + i * (pw + gap)
                bottom = phone(slide, rel, x, 108, pw, tmp)
                if caption:
                    box(slide, x - 10, bottom + 8, pw + 20, 22, [(caption, None)], 16, ORANGE,
                        bold=True, align=PP_ALIGN.CENTER)
        elif len(F) == 1 and next(iter(F.values()))["image"]:  # one figure, full width, its evidence below
            f = next(iter(F.values()))
            y = picture(slide, f["image"], L, 100, W)
            if f["evidence"]:
                evidence(slide, L, y + 8, W, f["evidence"], commit)
        elif any(f["image"] for f in F.values()):  # Decision 1: the chart on the right
            y = 121
            for name in ("Choice and alternative", "Change", "Our response"):
                y = field(slide, L, y, 465, name, F[name], commit) + 14
            ev, x = F["Evidence and result"], 545
            box(slide, x, 121, R - x, 24, [("Evidence and result", None)], 20.2, ORANGE, bold=True)
            y = picture(slide, ev["image"], x, 155, R - x) + 10
            box(slide, x, y, R - x, lines(ev["body"], 21, R - x) * 21 * LINE, [(ev["body"], None)], 21, BODY)
        else:
            ys = [133, 257, 380] if len(F) == 3 else [123, 216, 310, 403]
            for (name, f), y in zip(F.items(), ys):
                field(slide, L, y, W, name, f, commit)
    return prs


def main() -> None:
    if len(sys.argv) not in (2, 4):
        raise SystemExit("usage: template_deck.py COMMIT [TEXT.md OUT.pptx]")
    commit = sys.argv[1]
    text, out = (Path(sys.argv[2]), Path(sys.argv[3])) if len(sys.argv) == 4 else (
        HERE / "template-text.md", HERE / "film-room-template.pptx")
    with tempfile.TemporaryDirectory() as tmp:
        build(parse(text.read_text()), commit, Path(tmp)).save(out)
    print(out)


if __name__ == "__main__":
    main()
