// local contact sheet for page b2's marks: each icon big, in six looks and small (not published)
const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const M = require('./marks'); const M2 = require('./marks2'); const K = require('./kit'); require('./rows2');
const only = process.argv[2] ? process.argv[2].split(',') : Object.keys(M2.DRAW2);
const modes = Object.keys(M.MODES);
const wall = (m) => (M.MODES[m].wall === 'light' ? K.WALL.light : K.WALL.dark);
const fams = [...K.FAMILIES, 'Graduate'].map((x) => `family=${x}`).join('&');
let h = `<html><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?${fams}&display=block"></head><body style="margin:0;background:#000;font:13px -apple-system">`;
for (const k of only) {
  h += `<div style="display:flex;gap:14px;align-items:center;padding:12px;background:#1a1a1a;border-bottom:1px solid #333"><div style="width:80px;color:#fff">${k}</div>${M.icon(k, 'default', 240)}`;
  h += `<div style="display:grid;grid-template-columns:repeat(3,auto);gap:8px">${modes.map((m) => `<div style="padding:8px;border-radius:12px;background:${wall(m)}">${M.icon(k, m, 84)}</div>`).join('')}</div>`;
  h += `<div style="padding:10px;border-radius:12px;background:${K.WALL.dark};display:flex;gap:10px;align-items:flex-end">${M.icon(k, 'default', 60)}${M.icon(k, 'default', 40)}${M.icon(k, 'default', 29)}${M.icon(k, 'default', 20)}</div>`;
  h += `<div style="padding:10px;border-radius:12px;background:${K.WALL.light};display:flex;gap:10px;align-items:flex-end">${M.icon(k, 'default', 60)}${M.icon(k, 'default', 40)}${M.icon(k, 'default', 29)}${M.icon(k, 'default', 20)}</div></div>`;
}
h += '</body></html>';
fs.mkdirSync('out2', { recursive: true });
fs.writeFileSync('out2/proto.html', h);
execFileSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--virtual-time-budget=6000', '--window-size=1180,' + (only.length * 266), '--screenshot=' + path.resolve('out2/proto.png'), 'file://' + path.resolve('out2/proto.html')], { stdio: 'ignore' });
console.log('ok', only.length);
