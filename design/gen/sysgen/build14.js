// Build rounds 14 (Flows) and 15 (States and surfaces): boards into look/project, previews into
// out14/out15, and each page's canvas layout (rows = items, columns = variants) into outNN/layout.json
// for merging into canvas.json. Same layout rules as build12.js.
// Usage: node build14.js [r14|r15] [file filter]
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const K = require('./core');
const { blobMap } = require('../r5/dc.js');
const { B8 } = require('./r8');
const { B9 } = require('./r9');
const PROJ = path.join(K.S, 'look', 'project');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const MAP = Object.assign({}, blobMap(), K.LOCAL);
for (const [pid, id] of Object.entries(B8)) MAP[id] = 'dl_assets/heads8/' + pid + '.png';
for (const [pid, id] of Object.entries(B9)) MAP[id] = 'dl_assets/heads9/' + pid + '.png';
const localize = (html, missing) => html.replace(/\/_blob\/([0-9a-f]{32})/g, (m, id) => { if (!MAP[id]) missing.add(id); return 'file://' + path.join(K.S, MAP[id] || 'missing.png'); });

const PAGES = {
  r14: { mod: './r14', prefix: 'F14', out: 'out14', name: 'Round 14 · Flows',
    howto: 'How to read this page: the screens between installing Film Room and a normal week, one row each. Go left to right and pick a column (A, B or C), then the next row. Redrawn Nov 17 for ESPN, Sleeper and Yahoo leagues and sign-up with Apple or Google: rows 1–9 are onboarding (rows 3, 4 and 7 are the first draw’s ESPN rows, relabeled); rows 10–13 are the first draw’s rows 5–8, unchanged. Everything uses your round 12 picks (header menu, signal lines, color is direction only, glass on chrome and cards, sheets sized to content).' },
  r15: { mod: './r15', prefix: 'S15', out: 'out15', name: 'Round 15 · States and surfaces',
    howto: 'How to read this page: rows 1–4 are states and modes (pick a column each); rows 5–6 have one column on purpose (the component gallery and checks on other surfaces: just say if something looks wrong); rows 7–9 are the three follow-ups from your round 12 picks. The orange list on the right is what is still not drawn.' },
};
const COLX = [480, 990, 1500], STICKY_W = 400, GAP = 220;

const only = process.argv[2], filter = process.argv[3];
for (const [page, P] of Object.entries(PAGES)) {
  if (only && only !== page) continue;
  const R = require(P.mod);
  const OUT = path.join(__dirname, P.out);
  fs.mkdirSync(OUT, { recursive: true });
  const boards = {}, order = [], notes = {};
  let y = 0;
  R.ROWS.forEach((row, i) => {
    const n = i + 1;
    const one = row.variants.length === 1;
    const letters = row.variants.map((v, j) => (one ? v.name : `${'ABC'[j]}: ${v.name}`));
    notes[`${page}row${n}`] = { x: 0, y, w: STICKY_W, size: 20, fill: one ? 'gray' : 'blue', page,
      text: `Row ${n} · ${row.item}\n${row.question}\n\n${row.variants.map((v, j) => `${letters[j]}${v.what ? ` — ${v.what}` : ''}`).join('\n')}${one ? '\n\nOne column: nothing to pick here.' : ''}` };
    row.variants.forEach((v, j) => {
      const file = `${P.prefix}-R${String(n).padStart(2, '0')}${one ? '' : 'ABC'[j]}.dc.html`;
      const title = `Row ${n} · ${row.item} — ${letters[j]}`;
      boards[file] = { x: COLX[j], y, w: 430, h: row.h, title, page };
      order.push(file);
      if (filter && !file.includes(filter)) return;
      const doc = K.boardDoc(title, R.families, v.body, { w: 430, h: row.h });
      fs.writeFileSync(path.join(PROJ, file), doc);
      const helmet = (doc.match(/<helmet>([\s\S]*?)<\/helmet>/) || [, ''])[1];
      const missing = new Set();
      const local = localize(doc.match(/<x-dc>([\s\S]*)<\/x-dc>/)[1].replace(/<helmet>[\s\S]*?<\/helmet>/, ''), missing);
      const ph = path.join(OUT, file.replace('.dc.html', '.html'));
      fs.writeFileSync(ph, `<!doctype html><html><head><meta charset="utf-8">${helmet}</head><body style="margin:0;background:#000">${local}</body></html>`);
      const png = path.join(OUT, file.replace('.dc.html', '.png'));
      try { execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', `--window-size=430,${row.h}`, '--virtual-time-budget=5000', `--screenshot=${png}`, 'file://' + ph], { stdio: 'ignore', timeout: 90000 }); } catch (e) { console.log('chrome failed', file, e.message); }
      const opens = (doc.match(/<(div|span|a|button|svg|nav|h1|h2|h3|g|section|ul|li|p|header|b|label)\b/g) || []).length;
      const closes = (doc.match(/<\/(div|span|a|button|svg|nav|h1|h2|h3|g|section|ul|li|p|header|b|label)>/g) || []).length;
      const holes = [...new Set(doc.match(/\{\{[^}]+\}\}/g) || [])];
      console.log(file, `${(doc.length / 1024).toFixed(1)}KB`, opens === closes ? 'balanced' : `UNBALANCED ${opens}/${closes}`, holes.length ? 'holes:' + holes.join(',') : '', missing.size ? 'nolocal:' + [...missing].join(',') : '');
    });
    y += row.h + GAP;
  });
  notes[`${page}howto`] = { x: COLX[0], y: -300, w: 1450, size: 24, fill: 'teal', page, text: P.howto };
  notes[`${page}real`] = { x: 2010, y: 0, w: 430, size: 24, fill: 'gray', page, text: R.NOTES.real };
  if (R.NOTES.missing) notes[`${page}missing`] = { x: 2010, y: 760, w: 430, size: 24, fill: 'orange', page, text: R.NOTES.missing };
  fs.writeFileSync(path.join(OUT, 'layout.json'), JSON.stringify({ page: { id: page, name: P.name }, boards, order, notes }, null, 1));
}
