# Design generator

This code draws the boards on the design canvas:
https://claude.ai/artifact/EwWsMgkkx5CRz34yRMYkxt. The canvas is the
durable copy of every published board, with its own version history.

Only the code is in git. It came over from the Nov 12 session's scratchpad.
Rounds 1–4 were hand-written or one-off boards, so they live only on the
canvas.

This folder is the generator's root (`S` in the scripts). Paths resolve
relative to it, so the layout matters.

| Path | What | In git |
|---|---|---|
| `sysgen/` | Rounds 6–11 (see below) | yes |
| `r5/` | Round 5 `gen.js`; `dc.js`, a local runner for `<x-dc>` boards (renders Playbook-Live state, `blobMap()`); draft analysis | code only |
| `geo/` | Round 3 map layout (`geo.py`, which produces `geo.json`) | code only |
| `r8/pair_data.py` | Builds `r8/pair.json` for the pair sheets: `python3 r8/pair_data.py .` | yes |
| `r9/r9_data.py` | Builds `r9/r9.json` (case, roster, depth, suitors, receipts) from the engine's tables: `uv run --project ../../engine python -I r9/r9_data.py .` | yes |
| `r10/r10_data.py` | Builds `r10/r10.json` (lineup, matchup, kickoffs) for the widgets; needs `r9/r9.json`: `uv run --project ../../engine python -I r10/r10_data.py .` | yes |
| `r11/live_log.py` | Logs week 10 live (both matchup teams and every NFL game) to `r11/live/week10.jsonl`; run under `with-secrets ../../secrets/espn.env` | yes |
| `r11/r11_data.py` | Builds `r11/r11.json` for the Live Activity from that log: `../../engine/.venv/bin/python -I r11/r11_data.py . [made-up\|real]` | yes |
| `look/project/Playbook-Live.dc.html` | The hand-written interactive map board | yes |
| `brand/` | Page b1, Brand · Logo directions (Nov 17, a brand agent): `marks.js` (marks, six icon appearances), `kit.js`, `rows.js`, `pages.js`, `build.js` (previews in `brand/out`, then `node build.js --merge` writes only b1's keys into `canvas.json`). Page b2, Brand · Sticks and badges (Nov 18): `marks2.js` (ten marks added to `marks.js`'s), `rows2.js`, `pages2.js`, `build2.js` (previews in `brand/out2`; `node build2.js --merge` writes b2's keys and sets launch to b2); `proto2.js` and `montage2.js` are local contact sheets | code only |
| `look/project/*` (the rest) | Working copy of the canvas: `canvas.json` and generated boards; the publish source | no |
| `trades/` | ESPN pulls: box scores, transactions, drafts, names. The transactions hold **other managers' private offers**; never commit them | no |
| `dl_assets/` | ESPN headshots and team logos (ESPN/NFL-owned; personal and demo use only) | no |
| `r5/*.json`, `r7/`, `r8/pair.json`, `geo/geo.json` | Derived data | no |
| `out*/`, `node_modules/` | Previews and dependencies | no |

The `sysgen/` files:
- `core.js`: data, asset ids, chrome, and the rough.js and perfect-freehand
  helpers.
- `a_sideline.js` to `d_scout.js`, `kits.js`, `maps.js`, `boards.js` and
  `build.js`: round 6.
- `r7.js` and `build7.js`: round 7.
- `r8.js` and `build8.js`: round 8.
- `r9.js` and `build9.js`: round 9. Content is laid out in flow, and `build9.js`
  measures each board's height in headless Chrome before framing it.
- `r10.js` and `build10.js`: round 10, the widgets (fixed 430 × 932 screens).
- `r11.js` and `build11.js`: round 11, the Live Activity (Lock Screen screens, an island board, the expanded view and an alert).
- `r12.js`, `r13.js` and `build12.js`: rounds 12 (Decide: every drawn item still Proposed, one row each, variants as columns) and 13 (Not drawn yet: app icon, iOS 27 extra-large widget, settings, notifications). `node build12.js [r12|r13] [filter]` writes boards, previews (`out12`, `out13`) and each page's canvas layout (`outNN/layout.json`) to merge into `canvas.json`.
- `k14.js`, `r14.js`, `r15.js` and `build14.js`: rounds 14 (Flows) and 15 (States and surfaces), in the same row-and-column layout, drawn with round 12's picks applied (`k14.js` holds the shared parts). `node build14.js [r14|r15] [filter]` works like `build12.js`; a row with one variant gets one column.
- `k16.js`, `r16.js` and `build16.js`: round 16 (Matchup detail, market, new sheets), same layout; `node build16.js [filter]` measures each whole-scroll sheet before framing it, and needs `r16/r16.json` from `uv run --project ../../engine python -I r16/r16_data.py .` (2024 nflverse numbers shown as an example).
- `r17.js` and `build17.js`: round 17 (Matchup as a full page, Nov 21): the Player case as a full page plus three whole Matchup pages, one row. `node build17.js [filter]` measures and frames each page (`fullPage`: no sheet, ‹ back, the tab bar on the first screen), then `node build17.js --merge` writes only r17's keys into `canvas.json` and sets launch to r17. Needs `week11/week_sample.json` (`with-secrets secrets/espn.env -- uv run --project engine python -I design/gen/scripts/espn_week_sample.py design/gen/week11 11`, from the repo root) and `r17/r17.json` (`uv run --project ../../engine python -I r17/r17_data.py .`; 2024 numbers as stand-ins, the week 11 lines and injury report real).
- `r18.js` and `build18.js`: round 18 (one row per app page, Nov 21): Matchup, game line, props, injury and the game, 2–3 full-page versions each, remixing round 16's charts (field, where he wins, line charts, props, practice week, game sheet). `node build18.js [filter]`, then `node build18.js --merge`. Needs `r17/r17.json` and `r18/r18.json` (`uv run --project ../../engine python -I r18/r18_data.py .`; pulls the Open-Meteo forecast). Headshots it uploaded are in `HEADS18` (local copies in `dl_assets/heads18`). The made-up 2-hour line path is checked against every real snapshot at load.
- `r19.js` and `build19.js`: round 19 (the win chance, Nov 24): six looks for the scoreboard's win chance, as columns A–F, in two rows (in place on round 7's Matchup tab; the scoreboard at five moments of week 10). `node build19.js [filter]`, then `node build19.js --merge`. Needs `r19/r19.json` (`python3 -I r19/r19_data.py .`, from round 11's live log; the chance is a stand-in: normal on the projected margin, 28-point spread at kickoff shrinking with the points left).
- `r20.js` and `build20.js`: round 20 (onboarding, Nov 25), two pages. r20: the first run's seven screens as columns, in three looks as rows (A Chalk talk, B Title cards, C Quiet glass); each look is an object with the same parts (frame, head, emph, consent…) and each screen is a function of the look. r20b: several leagues on one account (This Week A–C, Account, three trouble states). `node build20.js [filter]`, then `node build20.js --merge` (writes both pages' keys, launch r20). No data file: the round 7 files, round 14's pieces (exported from `r14.js`) and the Slate Crest from `../brand/marks2.js`.

## Run

```sh
cd sysgen && npm ci          # rough.js and perfect-freehand, local to this folder
node build10.js [filter]     # boards -> ../look/project, previews -> out10/ (build9.js etc. for older rounds)
```

Previews are headless Chrome screenshots at 430 px wide by the board's
height. Open every PNG and fix overlaps and clipping before publishing. A
board's height in the generator must equal its `h` in `canvas.json`.

## Publish

Use the Artifact tool:
- `url`: the canvas;
- `root`: this folder's `look/`;
- `file_path`: `look/project/canvas.json`;
- `files`: `{"project/canvas.json": "project/canvas.json", "project/X.dc.html": "project/X.dc.html", …}`.

Files left out of `files` are kept. For a new round, add a page to `pages`
in `canvas.json`, set each new board's `page`, add notes and set
`launch.page`.

If the publish is refused because the canvas changed (Luis moves things on
it), read `project/canvas.json` from the artifact, merge your changes onto
it and publish again. Never force.

SVG filter ids are page-global. Boards that embed the Playbook-Live map
strip prefix theirs (`mx-chalk`, `mx-grain`).
