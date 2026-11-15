// Build round 11 (the Live Activity) into look/project and local previews into sysgen/out11.
// Lock Screen boards are whole phone screens, 430 x 932; the island board is 430 wide.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const K = require('./core');
const { blobMap } = require('../r5/dc.js');
const OUT = path.join(__dirname, 'out11');
const PROJ = path.join(K.S, 'look', 'project');
fs.mkdirSync(OUT, { recursive: true });
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const R11 = require('./r11');
const { B8 } = require('./r8');
const { B9 } = require('./r9');
const MAP = Object.assign({}, blobMap(), K.LOCAL);
for (const [pid, id] of Object.entries(B8)) MAP[id] = 'dl_assets/heads8/' + pid + '.png';
for (const [pid, id] of Object.entries(B9)) MAP[id] = 'dl_assets/heads9/' + pid + '.png';
const filter = process.argv[2];
const localize = (html, missing) => html.replace(/\/_blob\/([0-9a-f]{32})/g, (m, id) => { if (!MAP[id]) missing.add(id); return 'file://' + path.join(K.S, MAP[id] || 'missing.png'); });

for (const b of R11.boards()) {
  if (filter && !b.file.includes(filter)) continue;
  const doc = K.boardDoc(b.title, b.families, b.body, { w: 430, h: b.h });
  fs.writeFileSync(path.join(PROJ, b.file), doc);
  const helmet = (doc.match(/<helmet>([\s\S]*?)<\/helmet>/) || [, ''])[1];
  const missing = new Set();
  const local = localize(doc.match(/<x-dc>([\s\S]*)<\/x-dc>/)[1].replace(/<helmet>[\s\S]*?<\/helmet>/, ''), missing);
  const left = [...new Set(doc.match(/\{\{[^}]+\}\}/g) || [])];
  const ph = path.join(OUT, b.file.replace('.dc.html', '.html'));
  fs.writeFileSync(ph, `<!doctype html><html><head><meta charset="utf-8">${helmet}</head><body style="margin:0;background:#000">${local}</body></html>`);
  const png = path.join(OUT, b.file.replace('.dc.html', '.png'));
  try { execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', `--window-size=430,${b.h}`, '--virtual-time-budget=5000', `--screenshot=${png}`, 'file://' + ph], { stdio: 'ignore', timeout: 90000 }); } catch (e) { console.log('chrome failed', b.file, e.message); }
  const opens = (doc.match(/<(div|span|a|button|svg|nav|h1|h2|h3|g|section|ul|li|p|header|b)\b/g) || []).length;
  const closes = (doc.match(/<\/(div|span|a|button|svg|nav|h1|h2|h3|g|section|ul|li|p|header|b)>/g) || []).length;
  console.log(b.file, `${(doc.length / 1024).toFixed(1)}KB`, opens === closes ? 'balanced' : `UNBALANCED ${opens}/${closes}`, left.length ? 'holes:' + left.join(',') : '', missing.size ? 'nolocal:' + [...missing].join(',') : '');
}
