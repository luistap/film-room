const fs = require('fs'); const path = require('path');
const { load, toHtml, S } = require('./dc.js');
for (const f of process.argv.slice(2)) {
  const b = load(path.join(S, 'look/project', f));
  const c = new b.Component();
  const r = toHtml(b, c.renderVals());
  if (r.missing.length || r.unknown.length) console.log(f, 'missing', r.missing, 'unknown', r.unknown);
  fs.writeFileSync(path.join(S, 'r5/prev', f + '.html'), r.html);
  fs.writeFileSync(path.join(S, 'r5/prev', f + '.scrolled.html'), r.html.replace('</body>', '<script>document.querySelector("section > div").scrollTop = 99999;</script></body>'));
}
