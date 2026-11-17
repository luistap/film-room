// Build rounds 12 (Decide) and 13 (Not drawn yet): boards into look/project, previews into out12/out13,
// and each page's canvas layout (rows = items, columns = variants) into outNN/layout.json for merging.
// Usage: node build12.js [r12|r13] [file filter]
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
  r12: { mod: './r12', prefix: 'D12', out: 'out12', name: 'Round 12 · Decide', current: true,
    howto: 'How to read this page: one row per thing still waiting on your OK. Go left to right and pick a column (A, B or C), then go down to the next row. Column A is what is drawn now and is marked "current". The sticky at the left of each row names the item and the one question to answer.' },
  r13: { mod: './r13', prefix: 'N13', out: 'out13', name: 'Round 13 · Not drawn yet', current: false,
    howto: 'How to read this page: screens nothing on the canvas covered yet, one row each. Go left to right and pick a column, then the next row. None of these is current; A, B and C are all new. The list on the right is everything still not drawn.' },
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
    const letters = row.variants.map((v, j) => `${'ABC'[j]}${P.current && j === 0 ? ' (current)' : ''}: ${v.name}`);
    notes[`${page}row${n}`] = { x: 0, y, w: STICKY_W, size: 20, fill: 'blue', page,
      text: `Row ${n} · ${row.item}\n${row.question}\n\n${row.variants.map((v, j) => `${letters[j]}${v.what ? ` — ${v.what}` : ''}`).join('\n')}` };
    row.variants.forEach((v, j) => {
      const file = `${P.prefix}-R${String(n).padStart(2, '0')}${'ABC'[j]}.dc.html`;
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
      const opens = (doc.match(/<(div|span|a|button|svg|nav|h1|h2|h3|g|section|ul|li|p|header|b)\b/g) || []).length;
      const closes = (doc.match(/<\/(div|span|a|button|svg|nav|h1|h2|h3|g|section|ul|li|p|header|b)>/g) || []).length;
      const holes = [...new Set(doc.match(/\{\{[^}]+\}\}/g) || [])];
      console.log(file, `${(doc.length / 1024).toFixed(1)}KB`, opens === closes ? 'balanced' : `UNBALANCED ${opens}/${closes}`, holes.length ? 'holes:' + holes.join(',') : '', missing.size ? 'nolocal:' + [...missing].join(',') : '');
    });
    y += row.h + GAP;
  });
  notes[`${page}howto`] = { x: COLX[0], y: -300, w: 1450, size: 24, fill: 'teal', page, text: P.howto };
  notes[`${page}real`] = { x: 2010, y: 0, w: 430, size: 24, fill: 'gray', page, text: R.NOTES.real };
  if (R.NOTES.missing) notes[`${page}missing`] = { x: 2010, y: 700, w: 430, size: 24, fill: 'orange', page, text: R.NOTES.missing };
  fs.writeFileSync(path.join(OUT, 'layout.json'), JSON.stringify({ page: { id: page, name: P.name }, boards, order, notes }, null, 1));
}
