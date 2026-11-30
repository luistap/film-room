"""Build the final-project slides: deck.src.html → deck.html → film-room-slides.pdf.

    python3 docs/slides/build.py                 # inline figures, stamp the commit, print the PDF
    python3 docs/slides/build.py --shots DIR     # also a PNG of each slide, for checking layout
    COMMIT=abc1234 python3 docs/slides/build.py  # stamp a given commit (default: HEAD)

The figures are made first, from committed sources:
    python3 docs/slides/figures/confirm.py                              # docs/experiment-log.csv
    cd engine && uv run python ../docs/slides/figures/seed_bug.py       # made-up data, 5 runs
seed_bug.py is not rerun here: its "before" numbers change on every run (that is the bug), so
the committed seed_bug.json is the run the slide shows. Chrome prints the PDF (macOS path).
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
SLIDES = 6


def commit() -> str:
    if os.environ.get("COMMIT"):
        return os.environ["COMMIT"]
    return subprocess.run(["git", "-C", str(ROOT), "rev-parse", "--short", "HEAD"],
                          capture_output=True, text=True, check=True).stdout.strip()  # fmt: skip


def render() -> Path:
    html = (HERE / "deck.src.html").read_text()
    for fig in ("components", "confirm", "seed_bug"):
        svg = (HERE / "figures" / f"{fig}.svg").read_text()
        html = html.replace(f"<!--FIG:{fig}-->", svg)
    seed = json.loads((HERE / "figures" / "seed_bug.json").read_text())
    old, fixed = seed["old_75aab11"], seed["fixed_c3433cb"]
    if len({round(v, 6) for v in fixed}) != 1:
        raise SystemExit("seed_bug.json: the fixed runs differ; rerun the figure and look")
    html = html.replace("__SEED_OLD__", f"{min(old):+.4f} to {max(old):+.4f}")
    html = html.replace("__SEED_FIXED__", f"{fixed[0]:+.4f}")
    html = html.replace("__COMMIT__", commit())
    left = [tok for tok in ("<!--FIG:", "__SEED", "__COMMIT__") if tok in html]
    if left:
        raise SystemExit(f"unfilled placeholders: {left}")
    out = HERE / "deck.html"
    out.write_text(html)
    return out


def chrome(*args: str) -> None:
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars",
                    "--allow-file-access-from-files", "--virtual-time-budget=8000", *args],
                   check=True, capture_output=True)  # fmt: skip


def main() -> None:
    subprocess.run([sys.executable, str(HERE / "figures" / "confirm.py")], check=True)
    deck = render()
    pdf = HERE / "film-room-slides.pdf"
    chrome("--no-pdf-header-footer", f"--print-to-pdf={pdf}", deck.as_uri())
    print(f"{pdf.relative_to(ROOT)}: commit {commit()}")
    if "--shots" in sys.argv:
        shots = Path(sys.argv[sys.argv.index("--shots") + 1])
        shots.mkdir(parents=True, exist_ok=True)
        for i in range(1, SLIDES + 1):
            chrome("--window-size=1920,1080", f"--screenshot={shots / f's{i}.png'}", f"{deck.as_uri()}?s={i}")
        print(f"previews in {shots}")


if __name__ == "__main__":
    main()
