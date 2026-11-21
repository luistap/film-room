// Build round 17 (Matchup as a full page): boards into look/project, previews into out17, and the
// page's canvas layout into out17/layout.json. One row: the Player case (context), then Matchup pages
// A, B and C, each a whole scroll measured in headless Chrome first (as build16.js does).
// Usage: node build17.js [file filter]      then: node build17.js --merge (writes only r17's keys)
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const K = require('./core');
const { blobMap } = require('../r5/dc.js');
const { B8 } = require('./r8');
const { B9 } = require('./r9');
const R = require('./r17');
const PROJ = path.join(K.S, 'look', 'project');
const OUT = path.join(__dirname, 'out17');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const MAP = Object.assign({}, blobMap(), K.LOCAL);
for (const [pid, id] of Object.entries(B8)) MAP[id] = 'dl_assets/heads8/' + pid + '.png';
for (const [pid, id] of Object.entries(B9)) MAP[id] = 'dl_assets/heads9/' + pid + '.png';
for (const [pid, id] of Object.entries(require('./k16').HEADS16 || {})) MAP[id] = 'dl_assets/heads16/' + pid + '.png';
const localize = (html, missing) => html.replace(/\/_blob\/([0-9a-f]{32})/g, (m, id) => { if (!MAP[id]) missing.add(id); return 'file://' + path.join(K.S, MAP[id] || 'missing.png'); });
fs.mkdirSync(OUT, { recursive: true });

const PAGE = 'r17', NAME = 'Round 17 · Matchup as a full page';
const HOWTO = 'Round 17 · Matchup as a full page (Nov 21). Your calls: full pages from This Week down, Matchup only, and a few whole pages to pick from.\n\nLeft, for context: the Player case as a full page (‹ This Week instead of a sheet). Tapping its Matchup row (outlined) opens the Matchup page. A, B and C are three complete versions of that page. Pick one, then mark what to change on it.\n\nThe call is real: DeVonta Smith (your FLEX) or Jameson Williams (bench), week 11. Color follows the call: green helps Smith (in your lineup), red helps Jameson, gray is even. Tall boards are whole scrolls; the dashed line is the end of the first screen.';
const COLX = [0, 600, 1110, 1620], GAP_NOTE = 230;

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

function build(filter) {
  const prev = fs.existsSync(path.join(OUT, 'layout.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, 'layout.json'), 'utf8')) : { boards: {} };
  const boards = {}, order = [], notes = {}, noteOrder = [];
  R.BOARDS.forEach((b, j) => {
    order.push(b.file);
    const skip = filter && !b.file.includes(filter);
    let body, h;
    if (skip && prev.boards[b.file]) h = prev.boards[b.file].h;
    else ({ body, h } = b.v.wrap(measure(b.file, b.v)));
    boards[b.file] = { x: COLX[j], y: 0, w: 430, h, title: b.title, page: PAGE };
    const nk = `${PAGE}col${j}`;
    notes[nk] = { x: COLX[j], y: -GAP_NOTE, w: 430, size: 20, fill: j === 0 ? 'gray' : 'blue', page: PAGE, text: `${b.label}${b.what ? `\n${b.what}` : ''}` };
    noteOrder.push(nk);
    if (skip) return;
    const doc = K.boardDoc(b.title, R.families, body, { w: 430, h });
    fs.writeFileSync(path.join(PROJ, b.file), doc);
    const helmet = (doc.match(/<helmet>([\s\S]*?)<\/helmet>/) || [, ''])[1];
    const missing = new Set();
    const local = localize(doc.match(/<x-dc>([\s\S]*)<\/x-dc>/)[1].replace(/<helmet>[\s\S]*?<\/helmet>/, ''), missing);
    const ph = path.join(OUT, b.file.replace('.dc.html', '.html'));
    fs.writeFileSync(ph, `<!doctype html><html><head><meta charset="utf-8">${helmet}</head><body style="margin:0;background:#000">${local}</body></html>`);
    const png = path.join(OUT, b.file.replace('.dc.html', '.png'));
    try { execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', `--window-size=430,${h}`, '--virtual-time-budget=5000', `--screenshot=${png}`, 'file://' + ph], { stdio: 'ignore', timeout: 90000 }); } catch (e) { console.log('chrome failed', b.file, e.message); }
    const opens = (doc.match(/<(div|span|a|button|svg|nav|h1|h2|h3|g|section|ul|li|p|header|b|label|main)\b/g) || []).length;
    const closes = (doc.match(/<\/(div|span|a|button|svg|nav|h1|h2|h3|g|section|ul|li|p|header|b|label|main)>/g) || []).length;
    const holes = [...new Set(doc.match(/\{\{[^}]+\}\}/g) || [])];
    const bad = [...new Set(doc.match(/NaN|undefined|Infinity|null/g) || [])];
    console.log(b.file, `h ${h}`, `${(doc.length / 1024).toFixed(1)}KB`, opens === closes ? 'balanced' : `UNBALANCED ${opens}/${closes}`, holes.length ? 'holes:' + holes.join(',') : '', missing.size ? 'nolocal:' + [...missing].join(',') : '', bad.length ? 'BAD:' + bad.join(',') : '');
  });
  notes[`${PAGE}howto`] = { x: 0, y: -GAP_NOTE - 420, w: 2050, size: 24, fill: 'teal', page: PAGE, text: HOWTO };
  notes[`${PAGE}real`] = { x: 2130, y: 0, w: 430, size: 22, fill: 'gray', page: PAGE, text: R.NOTES.real };
  noteOrder.unshift(`${PAGE}howto`);
  noteOrder.push(`${PAGE}real`);
  fs.writeFileSync(path.join(OUT, 'layout.json'), JSON.stringify({ page: { id: PAGE, name: NAME }, boards, order, notes, noteOrder }, null, 1));
}

function merge() {
  const L = JSON.parse(fs.readFileSync(path.join(OUT, 'layout.json'), 'utf8'));
  const cp = path.join(PROJ, 'canvas.json');
  const c = JSON.parse(fs.readFileSync(cp, 'utf8'));
  const own = (k) => /^(P17|M17)-/.test(k);
  if (!c.pages.find((pg) => pg.id === PAGE)) c.pages.push({ id: PAGE, name: NAME });
  else c.pages.find((pg) => pg.id === PAGE).name = NAME;
  for (const k of Object.keys(c.boards)) if (own(k) && !L.boards[k]) delete c.boards[k];
  Object.assign(c.boards, L.boards);
  c.order = c.order.filter((k) => !own(k) || L.boards[k]);
  for (const k of L.order) if (!c.order.includes(k)) c.order.push(k);
  for (const k of Object.keys(c.notes)) if (k.startsWith(PAGE) && !L.notes[k]) delete c.notes[k];
  Object.assign(c.notes, L.notes);
  c.noteOrder = (c.noteOrder || []).filter((k) => !k.startsWith(PAGE) || L.notes[k]);
  for (const k of L.noteOrder) if (!c.noteOrder.includes(k)) c.noteOrder.push(k);
  c.launch = { view: 'canvas', page: PAGE };
  fs.writeFileSync(cp, JSON.stringify(c, null, 1));
  console.log('merged r17:', Object.keys(L.boards).length, 'boards,', Object.keys(L.notes).length, 'notes; pages', c.pages.length, '; launch', JSON.stringify(c.launch));
}

if (process.argv[2] === '--merge') merge();
else build(process.argv[2]);
