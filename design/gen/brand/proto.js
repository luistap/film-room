// quick contact sheet of every mark in every appearance (local check only)
const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const M = require('./marks');
const keys = Object.keys(M.DRAW);
const modes = Object.keys(M.MODES);
const wall = (m) => (M.MODES[m].wall === 'light' ? 'linear-gradient(150deg,#C9D6E4,#8EA3BA)' : 'linear-gradient(150deg,#2F3A46,#12161B)');
let h = `<html><body style="margin:0;background:#000;font:13px -apple-system">`;
for (const k of keys) {
  h += `<div style="display:flex;gap:14px;align-items:center;padding:12px;background:#1a1a1a;border-bottom:1px solid #333"><div style="width:90px;color:#fff">${k}</div>${M.icon(k, 'default', 220)}`;
  h += modes.map((m) => `<div style="padding:10px;border-radius:12px;background:${wall(m)}">${M.icon(k, m, 96)}</div>`).join('');
  h += `<div style="padding:10px;border-radius:12px;background:${wall('default')};display:flex;gap:10px;align-items:center">${M.icon(k, 'default', 60)}${M.icon(k, 'default', 40)}${M.icon(k, 'default', 29)}${M.icon(k, 'default', 20)}</div></div>`;
}
h += '</body></html>';
fs.writeFileSync('out/proto.html', h);
execFileSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--window-size=1500,' + (keys.length * 245), '--screenshot=' + path.resolve('out/proto.png'), 'file://' + path.resolve('out/proto.html')], { stdio: 'ignore' });
