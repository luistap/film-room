// Build canvas page b2 (Brand · Sticks and badges): boards into look/project as B2-*.dc.html, previews
// and checks into brand/out2/, and the page's layout into out2/layout.json.
// Usage: node build2.js [file filter]        then: node build2.js --merge   (writes only b2's keys into canvas.json)
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const CORE = require('../sysgen/core');
const KIT = require('./kit');
const R = require('./rows2');
const P = require('./pages2');

const S = path.resolve(__dirname, '..');
const PROJ = path.join(S, 'look', 'project');
const OUT = path.join(__dirname, 'out2');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
fs.mkdirSync(OUT, { recursive: true });

const PAGE = { id: 'b2', name: 'Brand · Sticks and badges' };
const FAMILIES = KIT.FAMILIES;
const COLX = [480, 1150, 1820], GAP = 240;

function boards() {
  const out = [];
  const wide = (file, title, make) => out.push({ file, title, w: P.BW, make: (h) => KIT.board(P.BW, h, make()) });
  wide('B2-Intro.dc.html', 'Brand b2 · Intro: what you asked, what carries over, the chains, badges, colors, the name', P.intro);
  wide('B2-SheetA.dc.html', 'A · The sticks — every layout tried', P.sheetA);
  for (const d of R.ROWS.filter((r) => r.avenue === 'A')) rowBoards(out, d);
  wide('B2-SheetB.dc.html', 'B · The badge — every silhouette tried', P.sheetB);
  for (const d of R.ROWS.filter((r) => r.avenue === 'B')) rowBoards(out, d);
  wide('B2-Lineup.dc.html', 'B2 · Lineup: all ten at icon sizes', P.lineup);
  wide('B2-Pick.dc.html', 'B2 · Recommendation: A2 as the app icon, B1 as the crest', P.pick);
  return out;
}
function rowBoards(out, d) {
  [['a', R.colA, 'the idea'], ['b', R.colB, 'app icon'], ['c', R.colC, 'the logo']].forEach(([L, fn, what], col) => {
    out.push({ file: `B2-${d.id}-${L}.dc.html`, title: `${d.id} · ${d.name} — ${L} · ${what}`, w: R.W, h: R.H, body: fn(d), row: d.id, col });
  });
}

const CHECK = `<script>document.fonts.ready.then(() => setTimeout(() => {
  const root = document.body.firstElementChild; const rb = root.getBoundingClientRect();
  let maxB = 0, maxR = 0; const bad = [];
  root.querySelectorAll('*').forEach((el) => { const r = el.getBoundingClientRect(); if (!r.width || !r.height) return; if (el.closest('svg') && el.tagName !== 'svg') return; maxB = Math.max(maxB, r.bottom - rb.top); maxR = Math.max(maxR, r.right - rb.left); });
  const kids = [...root.children].filter((k) => getComputedStyle(k).position === 'absolute' && k.tagName === 'DIV');
  const boxes = kids.map((k) => { const r = k.getBoundingClientRect(); let b = r.top, rr2 = r.left; k.querySelectorAll('*').forEach((e) => { const q = e.getBoundingClientRect(); if (q.width && q.height && !(e.closest('svg') && e.tagName !== 'svg')) { b = Math.max(b, q.bottom); rr2 = Math.max(rr2, q.right); } }); return { t: r.top - rb.top, l: r.left - rb.left, b: Math.max(r.bottom, b) - rb.top, r: Math.max(r.right, rr2) - rb.left }; });
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i], c = boxes[j]; const ox = Math.min(a.r, c.r) - Math.max(a.l, c.l), oy = Math.min(a.b, c.b) - Math.max(a.t, c.t); if (ox > 2 && oy > 2) bad.push(i + 'x' + j + ':' + Math.round(oy)); }
  document.title = 'CHK=' + JSON.stringify({ maxB: Math.round(maxB), maxR: Math.round(maxR), W: Math.round(rb.width), H: Math.round(rb.height), overlaps: bad });
}, 400));</script>`;
const parts = (doc) => ({ helmet: (doc.match(/<helmet>([\s\S]*?)<\/helmet>/) || [, ''])[1], inner: doc.match(/<x-dc>([\s\S]*)<\/x-dc>/)[1].replace(/<helmet>[\s\S]*?<\/helmet>/, '') });
const page = (doc) => { const { helmet, inner } = parts(doc); return `<!doctype html><html><head><meta charset="utf-8"><title>pending</title>${helmet}</head><body style="margin:0;background:#000">${inner}${CHECK}</body></html>`; };
const chk = (file, w, h) => { const dom = execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--allow-file-access-from-files', `--window-size=${w},${h}`, '--virtual-time-budget=8000', '--dump-dom', 'file://' + file], { encoding: 'utf8', timeout: 90000, stdio: ['ignore', 'pipe', 'ignore'] }); const m = dom.match(/<title>CHK=(.*?)<\/title>/); return m ? JSON.parse(m[1].replace(/&quot;/g, '"')) : null; };

function measure(b) {
  const ph = path.join(OUT, '_measure_' + b.file.replace('.dc.html', '.html'));
  fs.writeFileSync(ph, page(CORE.boardDoc(b.title, FAMILIES, b.make(6000), { w: b.w, h: 6000 })));
  const c = chk(ph, b.w, 6000);
  if (!c) throw new Error('could not measure ' + b.file);
  return Math.ceil(c.maxB + 32);
}

function build(filter) {
  const all = boards();
  for (const b of all) if (b.make && (!filter || b.file.includes(filter) || !fs.existsSync(path.join(OUT, 'layout.json')))) { b.h = measure(b); b.body = b.make(b.h); console.log('measured', b.file, b.h); }
  if (filter && fs.existsSync(path.join(OUT, 'layout.json'))) { const L0 = JSON.parse(fs.readFileSync(path.join(OUT, 'layout.json'), 'utf8')); for (const b of all) if (b.make && !b.h) { b.h = L0.boards[b.file].h; b.body = b.make(b.h); } }
  for (const b of all) {
    if (filter && !b.file.includes(filter)) continue;
    const doc = CORE.boardDoc(b.title, FAMILIES, b.body, { w: b.w, h: b.h });
    fs.writeFileSync(path.join(PROJ, b.file), doc);
    const ph = path.join(OUT, b.file.replace('.dc.html', '.html'));
    fs.writeFileSync(ph, page(doc));
    const png = path.join(OUT, b.file.replace('.dc.html', '.png'));
    let flag = '';
    try {
      const c = chk(ph, b.w, b.h);
      execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', `--window-size=${b.w},${b.h}`, '--virtual-time-budget=8000', `--screenshot=${png}`, 'file://' + ph], { stdio: 'ignore', timeout: 90000 });
      if (!c) flag = ' check: no result';
      else { if (c.maxB > c.H + 1 || c.maxR > c.W + 1) flag += ` OVERFLOW(b${c.maxB}/${c.H}, r${c.maxR}/${c.W})`; if (c.overlaps.length) flag += ` OVERLAP ${c.overlaps.join(',')}`; flag += ` bottom ${c.maxB}/${c.H}`; }
    } catch (e) { flag = ' chrome failed ' + e.message; }
    const opens = (doc.match(/<(div|span|a|button|svg|nav|h1|h2|h3|g|section|ul|li|p|header|b|i|text|tspan)\b/g) || []).length;
    const closes = (doc.match(/<\/(div|span|a|button|svg|nav|h1|h2|h3|g|section|ul|li|p|header|b|i|text|tspan)>/g) || []).length;
    console.log(b.file, `${(doc.length / 1024).toFixed(1)}KB`, opens === closes ? 'balanced' : `UNBALANCED ${opens}/${closes}`, /\{\{[^}]+\}\}/.test(doc) ? 'HOLES' : '', flag);
  }
  // layout: intro, then each section's sheet and its rows, then the lineup and the pick
  const L = { page: PAGE, boards: {}, order: [], notes: {}, noteOrder: [] };
  const note = (key, o) => { L.notes[key] = { ...o, page: PAGE.id }; L.noteOrder.push(key); };
  const put = (b, x, y) => { L.boards[b.file] = { x, y, w: b.w, h: b.h, title: b.title, page: PAGE.id }; L.order.push(b.file); };
  let y = 0;
  const wideAt = (file) => { const b = all.find((q) => q.file === file); put(b, COLX[0], y); const y0 = y; y += b.h + GAP; return y0; };
  wideAt('B2-Intro.dc.html');
  for (const av of ['A', 'B']) {
    const ys = wideAt(`B2-Sheet${av}.dc.html`);
    note(`b2sheet${av}`, { x: 0, y: ys, w: 400, size: 20, fill: 'teal', text: av === 'A' ? 'A · The sticks\nThe first-down markers: two rods, ten yards of chain, the down box. The sheet has every layout tried; rows A1–A5 follow.' : 'B · The badge\nA silhouette, a banner with the name, the ball (your ESPN Fantasy reference), in outlines that aren’t a plain shield. The sheet has every silhouette tried; rows B1–B5 follow.' });
    for (const d of R.ROWS.filter((r) => r.avenue === av)) {
      for (const b of all.filter((q) => q.row === d.id)) put(b, COLX[b.col], y);
      note(`b2row${d.id}`, { x: 0, y, w: 400, size: 20, fill: 'blue', text: `${d.id} · ${d.name}\n${d.idea}\n\n${d.says}\n\nBuilds on: ${d.builds}` });
      y += R.H + GAP;
    }
  }
  const yl = wideAt('B2-Lineup.dc.html');
  note('b2lineup', { x: 0, y: yl, w: 400, size: 20, fill: 'teal', text: 'Lineup\nAll ten at the sizes iOS uses, and two Home Screens. Pick from here: what holds at 29 and 20 pt is what people see most.' });
  const yp = wideAt('B2-Pick.dc.html');
  note('b2pick', { x: 0, y: yp, w: 400, size: 20, fill: 'teal', text: `Recommendation\n${P.RANK.map(([id, n], i) => `${i + 1}. ${id} ${n}`).join('\n')}` });
  note('b2howto', { x: COLX[0], y: -330, w: 1940, size: 24, fill: 'teal', text: 'How to read this page: the intro first. Then section A (the first-down sticks) and section B (the badge). Each opens with a sheet of every layout tried, then one row per iteration: a · the idea, b · the app icon in iOS’s six looks and small, c · the logo (lockups, then a notification and the store). Pick a row. The lineup at the bottom puts all ten side by side; the last board is my recommendation.' });
  note('b2real', { x: 2490, y: 0, w: 430, size: 24, fill: 'gray', text: 'Real: the chain-crew and Hawk-Eye facts (sources on the intro), the shield count (b1’s survey, Nov 17), Apple’s icon rules. Made up: every mark, wordmark and lockup here (drawn for this page), the Home Screen neighbors, wallpapers, the tint, the notification’s call and the store subtitle. Clear and tinted are approximations from layer opacities, not iOS renders. Fonts: Big Shoulders Display, Cabin Sketch (SIL OFL). Nothing here copies ESPN Fantasy, the NFL shield or FanDuel; the references set the layout only.' });
  fs.writeFileSync(path.join(OUT, 'layout.json'), JSON.stringify(L, null, 1));
  return L;
}

// load-modify-write of b2's keys only; sets launch to b2
function merge() {
  const L = JSON.parse(fs.readFileSync(path.join(OUT, 'layout.json'), 'utf8'));
  const cp = path.join(PROJ, 'canvas.json');
  const c = JSON.parse(fs.readFileSync(cp, 'utf8'));
  if (!c.pages.find((pg) => pg.id === PAGE.id)) c.pages.push({ id: PAGE.id, name: PAGE.name });
  else c.pages.find((pg) => pg.id === PAGE.id).name = PAGE.name;
  for (const k of Object.keys(c.boards)) if (k.startsWith('B2-') && !L.boards[k]) delete c.boards[k];
  Object.assign(c.boards, L.boards);
  c.order = c.order.filter((k) => !k.startsWith('B2-') || L.boards[k]);
  for (const k of L.order) if (!c.order.includes(k)) c.order.push(k);
  for (const k of Object.keys(c.notes)) if (k.startsWith('b2') && !L.notes[k]) delete c.notes[k];
  Object.assign(c.notes, L.notes);
  c.noteOrder = c.noteOrder.filter((k) => !k.startsWith('b2') || L.notes[k]);
  for (const k of L.noteOrder) if (!c.noteOrder.includes(k)) c.noteOrder.push(k);
  c.launch = { view: 'canvas', page: PAGE.id };
  fs.writeFileSync(cp, JSON.stringify(c, null, 1));
  console.log('merged b2:', Object.keys(L.boards).length, 'boards,', Object.keys(L.notes).length, 'notes; pages', c.pages.length, '; launch', JSON.stringify(c.launch));
}

if (process.argv[2] === '--merge') merge();
else build(process.argv[2]);
