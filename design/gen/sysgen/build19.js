// Build round 19 (win chance): boards into look/project, previews into out19, and the page's canvas
// layout into out19/layout.json. Two rows (in place on the Matchup tab; through week 10), six ideas as
// columns A–F, a letter sticky above each, as round 18 laid out its rows.
// Needs r19/r19.json (python3 -I r19/r19_data.py . from design/gen).
// Usage: node build19.js [file filter]      then: node build19.js --merge (writes only r19's keys)
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const K = require('./core');
const { blobMap } = require('../r5/dc.js');
const R = require('./r19');
const PROJ = path.join(K.S, 'look', 'project');
const OUT = path.join(__dirname, 'out19');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const MAP = Object.assign({}, blobMap(), K.LOCAL);
const localize = (html, missing) => html.replace(/\/_blob\/([0-9a-f]{32})/g, (m, id) => { if (!MAP[id]) missing.add(id); return 'file://' + path.join(K.S, MAP[id] || 'missing.png'); });
fs.mkdirSync(OUT, { recursive: true });

const PAGE = 'r19', NAME = 'Round 19 · Win chance';
const LETTERS = 'ABCDEF';
const HOWTO = 'Round 19 · Win chance (Nov 24). Round 7 drew “59% to win” under the chalk scoreboard; the app leaves it out until the engine has a win probability. Six ways to draw it, all from the kit we already have: the chalk panel, Caveat hand, film type, mono labels and your purple.\n\nRow 1 puts each one on the Matchup tab before Thursday’s kickoff (round 7’s board, week 10, 59%). Row 2 runs the same scoreboard through week 10 as it really went: 59% Thursday, 15% when St. Brown scored 25.8 in Munich, the lead change at 12:54p, >99% by 5:30p, won 150.7–123.9.\n\nPick a letter, or mix (for example B on the scoreboard and E on a tap).';
const COLX = LETTERS.split('').map((_, j) => 520 + j * 510), LABEL_W = 440, GAP = 300, LETTER_H = 150;
const PICKS = {}, PICKED_ON = '';

function build(filter) {
  const prev = fs.existsSync(path.join(OUT, 'layout.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, 'layout.json'), 'utf8')) : { boards: {} };
  const boards = {}, order = [], notes = {}, noteOrder = [];
  let y = 0;
  R.ROWS.forEach((row, ri) => {
    const n = ri + 1;
    const rk = `${PAGE}row${n}`;
    const list = ri === 0 ? `\n\n${row.variants.map((v, j) => `${LETTERS[j]} · ${v.name}: ${v.what}`).join('\n\n')}` : '\n\nSame letters as row 1.';
    notes[rk] = { x: 0, y, w: LABEL_W, size: 30, fill: 'teal', page: PAGE,
      text: `${n} · ${row.item.toUpperCase()}\n${PICKS[n] ? `✓ Picked: ${PICKS[n]} (${PICKED_ON})` : `Pick one: ${LETTERS.slice(0, row.variants.length).split('').join(', ').replace(/, ([^,]*)$/, ' or $1')}`}\n\n${row.sub}${list}` };
    noteOrder.push(rk);
    let rowH = 0;
    row.variants.forEach((v, j) => {
      const file = `${row.key}-${LETTERS[j]}.dc.html`;
      const title = `Round 19 · ${n} ${row.item} — ${LETTERS[j]}: ${v.name}`;
      order.push(file);
      const skip = filter && !file.includes(filter);
      const h = skip && prev.boards[file] ? prev.boards[file].h : v.v.h;
      boards[file] = { x: COLX[j], y: y + LETTER_H, w: 430, h, title, page: PAGE };
      const lk = `${PAGE}r${n}${'abcdef'[j]}`;
      const picked = PICKS[n] === LETTERS[j];
      notes[lk] = { x: COLX[j], y, w: 430, size: 24, fill: !PICKS[n] || picked ? 'blue' : 'gray', page: PAGE, text: `${picked ? '✓ PICKED · ' : ''}${n}${LETTERS[j]} · ${v.name}` };
      noteOrder.push(lk);
      rowH = Math.max(rowH, LETTER_H + h);
      if (skip) return;
      const doc = K.boardDoc(title, R.families, v.v.body, { w: 430, h });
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
  const right = COLX[COLX.length - 1] + 430 + 80;
  notes[`${PAGE}howto`] = { x: 0, y: -560, w: right - 80, size: 26, fill: 'teal', page: PAGE, text: picks ? `${HOWTO}\n\nPicked ${PICKED_ON}: ${picks}, as drawn.` : HOWTO };
  notes[`${PAGE}real`] = { x: right, y: 0, w: 430, size: 22, fill: 'gray', page: PAGE, text: R.NOTES.real };
  noteOrder.unshift(`${PAGE}howto`);
  noteOrder.push(`${PAGE}real`);
  fs.writeFileSync(path.join(OUT, 'layout.json'), JSON.stringify({ page: { id: PAGE, name: NAME }, boards, order, notes, noteOrder }, null, 1));
}

function merge() {
  const L = JSON.parse(fs.readFileSync(path.join(OUT, 'layout.json'), 'utf8'));
  const cp = path.join(PROJ, 'canvas.json');
  const c = JSON.parse(fs.readFileSync(cp, 'utf8'));
  const own = (k) => /^W19/.test(k);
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
  console.log('merged r19:', Object.keys(L.boards).length, 'boards,', Object.keys(L.notes).length, 'notes; pages', c.pages.length, '; launch', JSON.stringify(c.launch));
}

if (process.argv[2] === '--merge') merge();
else build(process.argv[2]);
