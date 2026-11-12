// Build round 6 boards into look/project and local previews into sysgen/out.
// usage: node build.js [filter]
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const K = require('./core');

const OUT = path.join(__dirname, 'out');
const PROJ = path.join(K.S, 'look', 'project');
fs.mkdirSync(OUT, { recursive: true });

const boards = require('./boards');
const filter = process.argv[2];
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

for (const b of boards) {
  if (filter && !b.file.includes(filter)) continue;
  const doc = K.boardDoc(b.title, b.families || [], b.body, { w: b.w || 430, h: b.h || 932, props: b.props || {}, vals: b.vals || {} });
  fs.writeFileSync(path.join(PROJ, b.file), doc);
  // preview: helmet into head, holes resolved with defaults, blobs to local files
  const helmet = (doc.match(/<helmet>([\s\S]*?)<\/helmet>/) || [, ''])[1];
  let body = doc.match(/<x-dc>([\s\S]*)<\/x-dc>/)[1].replace(/<helmet>[\s\S]*?<\/helmet>/, '');
  for (const [k, v] of Object.entries(b.defaults || {})) body = body.split('{{' + k + '}}').join(v);
  const left = [...new Set(body.match(/\{\{[^}]+\}\}/g) || [])];
  body = body.replace(/\/_blob\/([0-9a-f]{32})/g, (m, id) => 'file://' + path.join(K.S, K.LOCAL[id] || 'missing.png'));
  const missing = [...new Set((doc.match(/\/_blob\/([0-9a-f]{32})/g) || []).map((s) => s.slice(7)).filter((id) => !K.LOCAL[id]))];
  const html = `<!doctype html><html><head><meta charset="utf-8">${helmet}</head><body style="margin:0;background:#000">${body}</body></html>`;
  const ph = path.join(OUT, b.file.replace('.dc.html', '.preview.html'));
  fs.writeFileSync(ph, html);
  const png = path.join(OUT, b.file.replace('.dc.html', '.png'));
  try {
    execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', `--window-size=${b.w || 430},${b.h || 932}`, '--virtual-time-budget=4000', `--screenshot=${png}`, 'file://' + ph], { stdio: 'ignore', timeout: 60000 });
  } catch (e) { console.log('chrome failed', b.file, e.message); }
  // markup balance check
  const opens = (doc.match(/<(div|span|a|button|svg|nav|h2|g)\b/g) || []).length;
  const closes = (doc.match(/<\/(div|span|a|button|svg|nav|h2|g)>/g) || []).length;
  console.log(b.file, `${(doc.length / 1024).toFixed(1)}KB`, opens === closes ? 'balanced' : `UNBALANCED ${opens}/${closes}`, left.length ? 'holes:' + left.join(',') : '', missing.length ? 'nolocal:' + missing.join(',') : '');
}
