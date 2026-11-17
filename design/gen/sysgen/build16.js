// Build round 16 (Matchup detail, market, new sheets): boards into look/project, previews into out16,
// and the page's canvas layout (rows = items, columns = variants) into out16/layout.json for merging
// into canvas.json. Same layout as build14.js, except that most boards are whole-scroll sheets laid out
// in flow: each is measured in headless Chrome first (as build9.js does), so boards in a row can differ
// in height and the row advances by the tallest.
// Usage: node build16.js [file filter]
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const K = require('./core');
const { blobMap } = require('../r5/dc.js');
const { B8 } = require('./r8');
const { B9 } = require('./r9');
const R = require('./r16');
const PROJ = path.join(K.S, 'look', 'project');
const OUT = path.join(__dirname, 'out16');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const MAP = Object.assign({}, blobMap(), K.LOCAL);
for (const [pid, id] of Object.entries(B8)) MAP[id] = 'dl_assets/heads8/' + pid + '.png';
for (const [pid, id] of Object.entries(B9)) MAP[id] = 'dl_assets/heads9/' + pid + '.png';
for (const [pid, id] of Object.entries(require('./k16').HEADS16 || {})) MAP[id] = 'dl_assets/heads16/' + pid + '.png';
const localize = (html, missing) => html.replace(/\/_blob\/([0-9a-f]{32})/g, (m, id) => { if (!MAP[id]) missing.add(id); return 'file://' + path.join(K.S, MAP[id] || 'missing.png'); });
fs.mkdirSync(OUT, { recursive: true });

const PAGE = 'r16', PREFIX = 'M16', NAME = 'Round 16 · Matchup detail, market, new sheets';
const HOWTO = 'How to read this page: rows 1–3 are the Matchup sheet that opens from the Player case’s Matchup row (row 1 is the whole layout; rows 2–3 are two of its modules drawn three ways). Rows 4–5 are the market: the game line and the player’s props over the week. Rows 6–10 are new sheets: our number, chance to outscore, injury and practice, the game, role. Pick a column per row. Every module says whether it feeds the call (●), is being tested (◐) or is context (○). Tall boards are whole scrolls; the dashed line is the end of the first screen.';
const COLX = [480, 990, 1500], STICKY_W = 400, GAP = 220;

function measure(file, v) {
  const helmet = (K.boardDoc('m', R.families, '').match(/<helmet>([\s\S]*?)<\/helmet>/) || [, ''])[1];
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>pending</title>${helmet}</head><body style="margin:0;background:#000;color:#fff">
<svg width="0" height="0" style="position:absolute"><defs>${K.FILTERS}</defs></svg>
<div id="m" style="width: 430px; padding: ${v.pad}; box-sizing: border-box; position: relative; font-family: -apple-system, system-ui, sans-serif; font-variant-numeric: tabular-nums">${localize(v.flow, new Set())}</div>
<script>document.fonts.ready.then(() => setTimeout(() => { document.title = 'H=' + document.getElementById('m').offsetHeight; }, 300));</script></body></html>`;
  const p = path.join(OUT, '_measure_' + file.replace('.dc.html', '.html'));
  fs.writeFileSync(p, html);
  const dom = execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--allow-file-access-from-files', '--virtual-time-budget=8000', '--dump-dom', 'file://' + p], { encoding: 'utf8', timeout: 90000, stdio: ['ignore', 'pipe', 'ignore'] });
  const m = dom.match(/<title>H=(\d+)<\/title>/);
  if (!m) throw new Error('could not measure ' + file);
  return Math.ceil(Number(m[1]));
}

const filter = process.argv[2];
const prev = fs.existsSync(path.join(OUT, 'layout.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, 'layout.json'), 'utf8')) : { boards: {} };
const boards = {}, order = [], notes = {};
let y = 0;
R.ROWS.forEach((row, i) => {
  const n = i + 1;
  const one = row.variants.length === 1;
  const letters = row.variants.map((v, j) => (one ? v.name : `${'ABC'[j]}: ${v.name}`));
  notes[`${PAGE}row${n}`] = { x: 0, y, w: STICKY_W, size: 20, fill: one ? 'gray' : 'blue', page: PAGE,
    text: `Row ${n} · ${row.item}\n${row.question}\n\n${row.variants.map((v, j) => `${letters[j]}${v.what ? ` — ${v.what}` : ''}`).join('\n')}${one ? '\n\nOne column: nothing to pick here.' : ''}` };
  let rowH = 0;
  row.variants.forEach((v, j) => {
    const file = `${PREFIX}-R${String(n).padStart(2, '0')}${one ? '' : 'ABC'[j]}.dc.html`;
    const title = `Row ${n} · ${row.item} — ${letters[j]}`;
    order.push(file);
    const skip = filter && !file.includes(filter);
    let body, h;
    if (skip && prev.boards[file]) { h = prev.boards[file].h; }
    else if (v.flow) { const ch = measure(file, v); ({ body, h } = v.wrap(ch)); }
    else ({ body, h } = v);
    boards[file] = { x: COLX[j], y, w: 430, h, title, page: PAGE };
    rowH = Math.max(rowH, h);
    if (skip) return;
    const doc = K.boardDoc(title, R.families, body, { w: 430, h });
    fs.writeFileSync(path.join(PROJ, file), doc);
    const helmet = (doc.match(/<helmet>([\s\S]*?)<\/helmet>/) || [, ''])[1];
    const missing = new Set();
    const local = localize(doc.match(/<x-dc>([\s\S]*)<\/x-dc>/)[1].replace(/<helmet>[\s\S]*?<\/helmet>/, ''), missing);
    const ph = path.join(OUT, file.replace('.dc.html', '.html'));
    fs.writeFileSync(ph, `<!doctype html><html><head><meta charset="utf-8">${helmet}</head><body style="margin:0;background:#000">${local}</body></html>`);
    const png = path.join(OUT, file.replace('.dc.html', '.png'));
    try { execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', `--window-size=430,${h}`, '--virtual-time-budget=5000', `--screenshot=${png}`, 'file://' + ph], { stdio: 'ignore', timeout: 90000 }); } catch (e) { console.log('chrome failed', file, e.message); }
    const opens = (doc.match(/<(div|span|a|button|svg|nav|h1|h2|h3|g|section|ul|li|p|header|b|label)\b/g) || []).length;
    const closes = (doc.match(/<\/(div|span|a|button|svg|nav|h1|h2|h3|g|section|ul|li|p|header|b|label)>/g) || []).length;
    const holes = [...new Set(doc.match(/\{\{[^}]+\}\}/g) || [])];
    const bad = [...new Set(doc.match(/NaN|undefined|Infinity/g) || [])];
    console.log(file, `h ${h}`, `${(doc.length / 1024).toFixed(1)}KB`, opens === closes ? 'balanced' : `UNBALANCED ${opens}/${closes}`, holes.length ? 'holes:' + holes.join(',') : '', missing.size ? 'nolocal:' + [...missing].join(',') : '', bad.length ? 'BAD:' + bad.join(',') : '');
  });
  y += rowH + GAP;
});
notes[`${PAGE}howto`] = { x: COLX[0], y: -340, w: 1450, size: 24, fill: 'teal', page: PAGE, text: HOWTO };
notes[`${PAGE}real`] = { x: 2010, y: 0, w: 430, size: 24, fill: 'gray', page: PAGE, text: R.NOTES.real };
notes[`${PAGE}missing`] = { x: 2010, y: 1500, w: 430, size: 24, fill: 'orange', page: PAGE, text: R.NOTES.missing };
fs.writeFileSync(path.join(OUT, 'layout.json'), JSON.stringify({ page: { id: PAGE, name: NAME }, boards, order, notes }, null, 1));
