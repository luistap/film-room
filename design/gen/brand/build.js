// Build canvas page b1 (Brand · Logo directions): boards into look/project as B1-*.dc.html, previews
// and checks into brand/out/, and the page's layout into out/layout.json.
// Usage: node build.js [file filter]        then: node build.js --merge   (writes only b1's keys into canvas.json)
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const CORE = require('../sysgen/core');
const KIT = require('./kit');
const R = require('./rows');
const P = require('./pages');

const S = path.resolve(__dirname, '..');
const PROJ = path.join(S, 'look', 'project');
const OUT = path.join(__dirname, 'out');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
fs.mkdirSync(OUT, { recursive: true });

const PAGE = { id: 'b1', name: 'Brand · Logo directions' };
const RESEARCH_H = 2230, PICK_H = 1440;
const COLX = [480, 1150, 1820, 2490], GAP = 240;
const RANK = [
  ['endzone', 'Holds at 29 pt and in tinted as well as any row; football first, with the ▲ and the line to gain as the call rule. Nothing like it in the survey.'],
  ['board', 'The best motion, and the scoreboard you liked; static it is a quiet ▲ in a box, near Vercel’s triangle.'],
  ['tally', 'The most “ours” idea (we grade ourselves), in both hand inks; reads as habit tracking to some.'],
  ['slate', 'Film Room and Chalk Talk in one object, and the cream tile stands out; but it is the film cliché.'],
  ['lights', 'Fun and it animates; a dot grid at 20 pt, and navy is the crowded color.'],
  ['tape', 'Clever triple meaning, but a stocks zigzag once small.'],
  ['telestrator', 'Closest to the marker you love, weakest as an icon; better as the launch or verdict animation than as the logo.'],
];

function boards() {
  const out = [];
  const res = P.research();
  out.push({ file: 'B1-Research.dc.html', title: 'Brand · Research: marks, colors, words, name check, Apple’s rules', w: P.BW, h: RESEARCH_H, make: (h) => KIT.board(P.BW, h, res.body) });
  R.ROWS.forEach((d, i) => {
    const n = i + 1;
    [['A', R.colA, 'the idea'], ['B', R.colB, 'app icon'], ['C', R.colC, 'wordmark'], ['D', R.colD, 'in context']].forEach(([L, fn, what]) => {
      out.push({ file: `B1-R${String(n).padStart(2, '0')}${L}.dc.html`, title: `Row ${n} · ${d.name} — ${L.toLowerCase()}: ${what}`, w: R.W, h: R.H, body: fn(d, n), row: n, col: 'ABCD'.indexOf(L) });
    });
  });
  const pick = P.closing(RANK);
  out.push({ file: 'B1-Pick.dc.html', title: 'Brand · Recommendation: End Zone, and the brand system around it', w: P.BW, h: PICK_H, make: (h) => KIT.board(P.BW, h, pick) });
  return out;
}

// checks run inside Chrome: content past the board's edges, and overlapping top-level blocks
const CHECK = `<script>document.fonts.ready.then(() => setTimeout(() => {
  const root = document.body.firstElementChild; const rb = root.getBoundingClientRect();
  let maxB = 0, maxR = 0; const bad = [];
  root.querySelectorAll('*').forEach((el) => { const r = el.getBoundingClientRect(); if (!r.width || !r.height) return; if (el.closest('svg') && el.tagName !== 'svg') return; maxB = Math.max(maxB, r.bottom - rb.top); maxR = Math.max(maxR, r.right - rb.left); });
  const kids = [...root.children].filter((k) => getComputedStyle(k).position === 'absolute' && k.tagName === 'DIV');
  const boxes = kids.map((k) => { const r = k.getBoundingClientRect(); let b = r.top, rr2 = r.left; k.querySelectorAll('*').forEach((e) => { const q = e.getBoundingClientRect(); if (q.width && q.height && !(e.closest('svg') && e.tagName !== 'svg')) { b = Math.max(b, q.bottom); rr2 = Math.max(rr2, q.right); } }); return { t: r.top - rb.top, l: r.left - rb.left, b: Math.max(r.bottom, b) - rb.top, r: Math.max(r.right, rr2) - rb.left }; });
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i], c = boxes[j]; const ox = Math.min(a.r, c.r) - Math.max(a.l, c.l), oy = Math.min(a.b, c.b) - Math.max(a.t, c.t); if (ox > 2 && oy > 2) bad.push(i + 'x' + j + ':' + Math.round(oy)); }
  document.title = 'CHK=' + JSON.stringify({ maxB: Math.round(maxB), maxR: Math.round(maxR), W: Math.round(rb.width), H: Math.round(rb.height), overlaps: bad });
}, 400));</script>`;

function measure(b) {
  const doc = CORE.boardDoc(b.title, KIT.FAMILIES, b.make(6000), { w: b.w, h: 6000 });
  const helmet = (doc.match(/<helmet>([\s\S]*?)<\/helmet>/) || [, ''])[1];
  const inner = doc.match(/<x-dc>([\s\S]*)<\/x-dc>/)[1].replace(/<helmet>[\s\S]*?<\/helmet>/, '');
  const ph = path.join(OUT, '_measure_' + b.file.replace('.dc.html', '.html'));
  fs.writeFileSync(ph, `<!doctype html><html><head><meta charset="utf-8"><title>pending</title>${helmet}</head><body style="margin:0;background:#000">${inner}${CHECK}</body></html>`);
  const dom = execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--allow-file-access-from-files', `--window-size=${b.w},6000`, '--virtual-time-budget=8000', '--dump-dom', 'file://' + ph], { encoding: 'utf8', timeout: 90000, stdio: ['ignore', 'pipe', 'ignore'] });
  const m = dom.match(/<title>CHK=(.*?)<\/title>/);
  if (!m) throw new Error('could not measure ' + b.file);
  return Math.ceil(JSON.parse(m[1].replace(/&quot;/g, '"')).maxB + 32);
}

function build(filter) {
  const all = boards();
  for (const b of all) if (b.make) { b.h = measure(b); b.body = b.make(b.h); console.log('measured', b.file, b.h); }
  for (const b of all) {
    if (filter && !b.file.includes(filter)) continue;
    const doc = CORE.boardDoc(b.title, KIT.FAMILIES, b.body, { w: b.w, h: b.h });
    fs.writeFileSync(path.join(PROJ, b.file), doc);
    const helmet = (doc.match(/<helmet>([\s\S]*?)<\/helmet>/) || [, ''])[1];
    const inner = doc.match(/<x-dc>([\s\S]*)<\/x-dc>/)[1].replace(/<helmet>[\s\S]*?<\/helmet>/, '');
    const ph = path.join(OUT, b.file.replace('.dc.html', '.html'));
    fs.writeFileSync(ph, `<!doctype html><html><head><meta charset="utf-8"><title>pending</title>${helmet}</head><body style="margin:0;background:#000">${inner}${CHECK}</body></html>`);
    const png = path.join(OUT, b.file.replace('.dc.html', '.png'));
    let chk = '?';
    try {
      const dom = execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--allow-file-access-from-files', `--window-size=${b.w},${b.h}`, '--virtual-time-budget=8000', '--dump-dom', 'file://' + ph], { encoding: 'utf8', timeout: 90000, stdio: ['ignore', 'pipe', 'ignore'] });
      const m = dom.match(/<title>CHK=(.*?)<\/title>/); chk = m ? m[1].replace(/&quot;/g, '"') : 'no result';
      execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', `--window-size=${b.w},${b.h}`, '--virtual-time-budget=8000', `--screenshot=${png}`, 'file://' + ph], { stdio: 'ignore', timeout: 90000 });
    } catch (e) { console.log('chrome failed', b.file, e.message); }
    const opens = (doc.match(/<(div|span|a|button|svg|nav|h1|h2|h3|g|section|ul|li|p|header|b|text|tspan)\b/g) || []).length;
    const closes = (doc.match(/<\/(div|span|a|button|svg|nav|h1|h2|h3|g|section|ul|li|p|header|b|text|tspan)>/g) || []).length;
    let flag = '';
    try { const c = JSON.parse(chk); if (c.maxB > c.H + 1 || c.maxR > c.W + 1) flag += ` OVERFLOW(b${c.maxB}/${c.H}, r${c.maxR}/${c.W})`; if (c.overlaps.length) flag += ` OVERLAP ${c.overlaps.join(',')}`; flag += ` bottom ${c.maxB}/${c.H}`; } catch (e) { flag = ' check: ' + chk; }
    console.log(b.file, `${(doc.length / 1024).toFixed(1)}KB`, opens === closes ? 'balanced' : `UNBALANCED ${opens}/${closes}`, /\{\{[^}]+\}\}/.test(doc) ? 'HOLES' : '', flag);
  }
  // layout for canvas.json
  const L = { page: PAGE, boards: {}, order: [], notes: {}, noteOrder: [] };
  const y0 = all.find((b) => b.file === 'B1-Research.dc.html').h + GAP, rowStep = R.H + GAP;
  for (const b of all) {
    let x, y;
    if (b.file === 'B1-Research.dc.html') { x = COLX[0]; y = 0; }
    else if (b.file === 'B1-Pick.dc.html') { x = COLX[0]; y = y0 + R.ROWS.length * rowStep; }
    else { x = COLX[b.col]; y = y0 + (b.row - 1) * rowStep; }
    L.boards[b.file] = { x, y, w: b.w, h: b.h, title: b.title, page: PAGE.id };
    L.order.push(b.file);
  }
  const note = (key, o) => { L.notes[key] = { ...o, page: PAGE.id }; L.noteOrder.push(key); };
  note('b1howto', { x: COLX[0], y: -360, w: 2610, size: 24, fill: 'teal', text: 'How to read this page: the research board comes first. Then one logo direction per row, 1–7. Pick a row (that is the direction); the columns are not variants but the same direction applied: a · the idea and the mark, b · the app icon in iOS’s six looks and at small sizes, c · the wordmark, d · in context (Home Screen, a notification, the App Store and TestFlight). The board at the bottom ranks the rows and sketches a brand around the top one. Round 13’s icons are not repeated.' });
  note('b1research', { x: 0, y: 0, w: 400, size: 20, fill: 'gray', text: 'Research\nWhy round 13’s icons missed, 40 other app icons (what’s overused, which colors are crowded), words and objects that could carry a mark, the name check, and Apple’s icon rules. Sources are listed at the bottom of the board.' });
  R.ROWS.forEach((d, i) => note(`b1row${i + 1}`, { x: 0, y: y0 + i * rowStep, w: 400, size: 20, fill: 'blue', text: `Row ${i + 1} · ${d.name}\n${d.idea}\n\n${d.says}\n\nSurvives a rename: ${d.rename}` }));
  note('b1pick', { x: 0, y: y0 + R.ROWS.length * rowStep, w: 400, size: 20, fill: 'teal', text: `Recommendation\n${RANK.map(([k], i) => `${i + 1}. ${R.ROWS.find((r) => r.key === k).name}`).join('\n')}\n\nThen: what a brand around End Zone would include (color, type, motion, how it ties to chalk and marker).` });
  note('b1real', { x: 3170, y: 0, w: 430, size: 24, fill: 'gray', text: 'Real: the App Store facts and dates (iTunes Search API and store pages, Nov 17), the survey counts (my reading of the icons), the trademark records (Justia, not checked live), and Apple’s icon rules. Made up: every mark, wordmark and lockup on this page (drawn for it); the Home Screen neighbors and their names; wallpapers; the tint; the notification’s call; the store subtitle and the build number. The clear and tinted looks are approximations from layer opacities, not iOS renders. All fonts are open-licensed (SIL OFL; Permanent Marker is Apache 2.0); no SF in the logos.' });
  fs.writeFileSync(path.join(OUT, 'layout.json'), JSON.stringify(L, null, 1));
  return L;
}

// load-modify-write of b1's keys only; never touches other pages or launch
function merge() {
  const L = JSON.parse(fs.readFileSync(path.join(OUT, 'layout.json'), 'utf8'));
  const cp = path.join(PROJ, 'canvas.json');
  const c = JSON.parse(fs.readFileSync(cp, 'utf8'));
  if (!c.pages.find((pg) => pg.id === PAGE.id)) c.pages.push({ id: PAGE.id, name: PAGE.name });
  else c.pages.find((pg) => pg.id === PAGE.id).name = PAGE.name;
  for (const k of Object.keys(c.boards)) if (k.startsWith('B1-') && !L.boards[k]) delete c.boards[k];
  Object.assign(c.boards, L.boards);
  c.order = c.order.filter((k) => !k.startsWith('B1-') || L.boards[k]);
  for (const k of L.order) if (!c.order.includes(k)) c.order.push(k);
  for (const k of Object.keys(c.notes)) if (k.startsWith('b1') && !L.notes[k]) delete c.notes[k];
  Object.assign(c.notes, L.notes);
  c.noteOrder = c.noteOrder.filter((k) => !k.startsWith('b1') || L.notes[k]);
  for (const k of L.noteOrder) if (!c.noteOrder.includes(k)) c.noteOrder.push(k);
  fs.writeFileSync(cp, JSON.stringify(c, null, 1));
  console.log('merged b1:', Object.keys(L.boards).length, 'boards,', Object.keys(L.notes).length, 'notes; pages', c.pages.length, '; launch', JSON.stringify(c.launch));
}

if (process.argv[2] === '--merge') merge();
else build(process.argv[2]);
