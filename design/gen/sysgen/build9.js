// Build round 9 boards into look/project and local previews into sysgen/out9.
// Content is laid out in normal flow, so each board's height is measured first in headless Chrome
// (fonts loaded), then the board is framed at that height.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const K = require('./core');
const { blobMap } = require('../r5/dc.js');
const OUT = path.join(__dirname, 'out9');
const PROJ = path.join(K.S, 'look', 'project');
fs.mkdirSync(OUT, { recursive: true });
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const R9 = require('./r9');
const { B8 } = require('./r8');
const MAP = Object.assign({}, blobMap(), K.LOCAL);
for (const [pid, id] of Object.entries(B8)) MAP[id] = 'dl_assets/heads8/' + pid + '.png';
for (const [pid, id] of Object.entries(R9.B9)) MAP[id] = 'dl_assets/heads9/' + pid + '.png';
const filter = process.argv[2];
const localize = (html, missing) => html.replace(/\/_blob\/([0-9a-f]{32})/g, (m, id) => { if (!MAP[id]) missing.add(id); return 'file://' + path.join(K.S, MAP[id] || 'missing.png'); });

function measure(b) {
  const helmet = (K.boardDoc('m', b.families, '').match(/<helmet>([\s\S]*?)<\/helmet>/) || [, ''])[1];
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>pending</title>${helmet}</head><body style="margin:0;background:#000;color:#fff">
<svg width="0" height="0" style="position:absolute"><defs>${K.FILTERS}</defs></svg>
<div id="m" style="width: ${b.width || 430}px; padding: ${b.pad}; box-sizing: border-box; position: relative; font-family: -apple-system, system-ui, sans-serif; font-variant-numeric: tabular-nums">${localize(b.flow, new Set())}</div>
<script>document.fonts.ready.then(() => setTimeout(() => { document.title = 'H=' + document.getElementById('m').offsetHeight; }, 300));</script></body></html>`;
  const p = path.join(OUT, '_measure_' + b.file.replace('.dc.html', '.html'));
  fs.writeFileSync(p, html);
  const dom = execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--allow-file-access-from-files', '--virtual-time-budget=8000', '--dump-dom', 'file://' + p], { encoding: 'utf8', timeout: 90000, stdio: ['ignore', 'pipe', 'ignore'] });
  const m = dom.match(/<title>H=(\d+)<\/title>/);
  if (!m) throw new Error('could not measure ' + b.file);
  return Math.ceil(Number(m[1]));
}

for (const b of R9.boards()) {
  if (filter && !b.file.includes(filter)) continue;
  const contentH = measure(b);
  const { body, h } = b.wrap(contentH, b.flow);
  const doc = K.boardDoc(b.title, b.families, body, { w: 430, h });
  fs.writeFileSync(path.join(PROJ, b.file), doc);
  const helmet = (doc.match(/<helmet>([\s\S]*?)<\/helmet>/) || [, ''])[1];
  const missing = new Set();
  const local = localize(doc.match(/<x-dc>([\s\S]*)<\/x-dc>/)[1].replace(/<helmet>[\s\S]*?<\/helmet>/, ''), missing);
  const left = [...new Set(doc.match(/\{\{[^}]+\}\}/g) || [])];
  const ph = path.join(OUT, b.file.replace('.dc.html', '.html'));
  fs.writeFileSync(ph, `<!doctype html><html><head><meta charset="utf-8">${helmet}</head><body style="margin:0;background:#000">${local}</body></html>`);
  const png = path.join(OUT, b.file.replace('.dc.html', '.png'));
  try { execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', `--window-size=430,${h}`, '--virtual-time-budget=5000', `--screenshot=${png}`, 'file://' + ph], { stdio: 'ignore', timeout: 90000 }); } catch (e) { console.log('chrome failed', b.file, e.message); }
  const opens = (doc.match(/<(div|span|a|button|svg|nav|h1|h2|h3|g|section|ul|li|p|header)\b/g) || []).length;
  const closes = (doc.match(/<\/(div|span|a|button|svg|nav|h1|h2|h3|g|section|ul|li|p|header)>/g) || []).length;
  console.log(b.file, `content ${contentH}`, `board ${h}`, `${(doc.length / 1024).toFixed(1)}KB`, opens === closes ? 'balanced' : `UNBALANCED ${opens}/${closes}`, left.length ? 'holes:' + left.join(',') : '', missing.size ? 'nolocal:' + [...missing].join(',') : '');
}
