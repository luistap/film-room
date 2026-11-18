// local check: several previews side by side in one PNG (out2/_montage.png)
const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const files = process.argv.slice(2), sc = 0.62, w = 600 * sc;
const h = `<html><body style="margin:0;background:#333;display:flex;gap:8px;padding:8px">${files.map((f) => `<img src="file://${path.resolve('out2', f)}" style="width:${w}px">`).join('')}</body></html>`;
fs.writeFileSync('out2/_montage.html', h);
execFileSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', `--window-size=${Math.ceil(files.length * (w + 8) + 8)},${Math.ceil(900 * sc + 16)}`, '--screenshot=' + path.resolve('out2/_montage.png'), 'file://' + path.resolve('out2/_montage.html')], { stdio: 'ignore' });
