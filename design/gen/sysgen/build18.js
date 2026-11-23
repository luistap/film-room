// Build round 18 (one row per app page): boards into look/project, previews into out18, and the page's
// canvas layout into out18/layout.json. Each row: a big label sticky (the page, "pick one", what it is
// built from), then 2–3 complete versions with a letter sticky above each. Whole scrolls are measured in
// headless Chrome first (as build16.js does); tab layouts come pre-framed.
// Usage: node build18.js [file filter]      then: node build18.js --merge (writes only r18's keys)
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const K = require('./core');
const { blobMap } = require('../r5/dc.js');
const { B8 } = require('./r8');
const { B9 } = require('./r9');
const R = require('./r18');
const PROJ = path.join(K.S, 'look', 'project');
const OUT = path.join(__dirname, 'out18');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const MAP = Object.assign({}, blobMap(), K.LOCAL);
for (const [pid, id] of Object.entries(B8)) MAP[id] = 'dl_assets/heads8/' + pid + '.png';
for (const [pid, id] of Object.entries(B9)) MAP[id] = 'dl_assets/heads9/' + pid + '.png';
for (const [pid, id] of Object.entries(require('./k16').HEADS16 || {})) MAP[id] = 'dl_assets/heads16/' + pid + '.png';
for (const [pid, id] of Object.entries(R.HEADS18)) MAP[id] = 'dl_assets/heads18/' + pid + '.png';
const localize = (html, missing) => html.replace(/\/_blob\/([0-9a-f]{32})/g, (m, id) => { if (!MAP[id]) missing.add(id); return 'file://' + path.join(K.S, MAP[id] || 'missing.png'); });
fs.mkdirSync(OUT, { recursive: true });

const PAGE = 'r18', NAME = 'Round 18 · One row per page';
const HOWTO = 'Round 18 · One row per page (Nov 21). Each row is one page of the app. Pick one version per row (A, B or C), then mark what to change on it. Every version is a complete full page (‹ back, the tab bar), not a sheet, built from the round 16 pieces you liked.\n\nThe call is real: DeVonta Smith (your FLEX, vs Pittsburgh) or Jameson Williams (bench, vs Tampa Bay), week 11. Color follows your lineup: green helps Smith, red helps Jameson, gray is even. Tall boards are whole scrolls; the dashed line is the end of the first screen.';
const COLX = [520, 1030, 1540], LABEL_W = 440, GAP = 300, LETTER_H = 150;
// Luis's picks (Nov 23): row number -> letter. A picked version's letter sticky stays blue and says so;
// the others turn gray.
const PICKS = { 1: 'A', 2: 'A', 3: 'A', 4: 'A', 5: 'B' }, PICKED_ON = 'Nov 23';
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
  let y = 0;
  R.ROWS.forEach((row, ri) => {
    const n = ri + 1;
    const rk = `${PAGE}row${n}`;
    notes[rk] = { x: 0, y, w: LABEL_W, size: 30, fill: 'teal', page: PAGE,
      text: `${n} · ${row.item.toUpperCase()}\n${PICKS[n] ? `✓ Picked: ${PICKS[n]} (${PICKED_ON})` : `Pick one: ${row.variants.map((_, j) => 'ABC'[j]).join(', ').replace(/, ([^,]*)$/, ' or $1')}`}\n\n${row.variants.map((v, j) => `${'ABC'[j]} · ${v.name}: ${v.what}`).join('\n\n')}\n\nBuilt from ${row.built}.` };
    noteOrder.push(rk);
    let rowH = 0;
    row.variants.forEach((v, j) => {
      const file = `${row.key}-${'ABC'[j]}.dc.html`;
      const title = `Round 18 · ${n} ${row.item} — ${'ABC'[j]}: ${v.name}`;
      order.push(file);
      const skip = filter && !file.includes(filter);
      let body, h;
      if (skip && prev.boards[file]) h = prev.boards[file].h;
      else if (v.v.flow) ({ body, h } = v.v.wrap(measure(file, v.v)));
      else ({ body, h } = v.v);
      boards[file] = { x: COLX[j], y: y + LETTER_H, w: 430, h, title, page: PAGE };
      const lk = `${PAGE}r${n}${'abc'[j]}`;
      const picked = PICKS[n] === 'ABC'[j];
      notes[lk] = { x: COLX[j], y, w: 430, size: 24, fill: !PICKS[n] || picked ? 'blue' : 'gray', page: PAGE, text: `${picked ? '✓ PICKED · ' : ''}${n}${'ABC'[j]} · ${v.name}` };
      noteOrder.push(lk);
      rowH = Math.max(rowH, LETTER_H + h);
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
      const opens = (doc.match(/<(div|span|a|button|svg|nav|h1|h2|h3|g|section|ul|li|p|header|b|label|main)\b/g) || []).length;
      const closes = (doc.match(/<\/(div|span|a|button|svg|nav|h1|h2|h3|g|section|ul|li|p|header|b|label|main)>/g) || []).length;
      const holes = [...new Set(doc.match(/\{\{[^}]+\}\}/g) || [])];
      const bad = [...new Set(doc.match(/NaN|undefined|Infinity|null/g) || [])];
      console.log(file, `h ${h}`, `${(doc.length / 1024).toFixed(1)}KB`, opens === closes ? 'balanced' : `UNBALANCED ${opens}/${closes}`, holes.length ? 'holes:' + holes.join(',') : '', missing.size ? 'nolocal:' + [...missing].join(',') : '', bad.length ? 'BAD:' + bad.join(',') : '');
    });
    y += rowH + GAP;
  });
  const picks = Object.entries(PICKS).map(([n, l]) => n + l).join(', ');
  notes[`${PAGE}howto`] = { x: 0, y: -520, w: 1970, size: 26, fill: 'teal', page: PAGE, text: picks ? `${HOWTO}\n\nPicked ${PICKED_ON}: ${picks}, as drawn.` : HOWTO };
  notes[`${PAGE}real`] = { x: 2050, y: 0, w: 430, size: 22, fill: 'gray', page: PAGE, text: R.NOTES.real };
  noteOrder.unshift(`${PAGE}howto`);
  noteOrder.push(`${PAGE}real`);
  fs.writeFileSync(path.join(OUT, 'layout.json'), JSON.stringify({ page: { id: PAGE, name: NAME }, boards, order, notes, noteOrder }, null, 1));
}

function merge() {
  const L = JSON.parse(fs.readFileSync(path.join(OUT, 'layout.json'), 'utf8'));
  const cp = path.join(PROJ, 'canvas.json');
  const c = JSON.parse(fs.readFileSync(cp, 'utf8'));
  const own = (k) => /^(M18|L18|P18|I18|G18)-/.test(k);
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
  console.log('merged r18:', Object.keys(L.boards).length, 'boards,', Object.keys(L.notes).length, 'notes; pages', c.pages.length, '; launch', JSON.stringify(c.launch));
}

if (process.argv[2] === '--merge') merge();
else build(process.argv[2]);
