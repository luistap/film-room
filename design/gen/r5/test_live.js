const fs = require('fs');
const path = require('path');
const { load, toHtml, flush, S } = require('./dc.js');
const assert = (c, msg) => { if (!c) { console.log('FAIL', msg); process.exitCode = 1; } };

const file = path.join(S, 'look/project/Playbook-Live.dc.html');
const board = load(file);
const c = new board.Component();
c.props = { accent: '#8B7CFF' };
const P = { 5: [215, 400], 8: [338, 288], 3: [96, 286], 6: [334, 520], 1: [98, 548], 7: [226, 192], 4: [56, 414], 9: [378, 406], 10: [196, 640], 2: [98, 168] };
const camOf = (v) => { const m = v.cam.match(/translate\(([-\d.]+)px, ([-\d.]+)px\) scale\(([\d.]+)\)/); return { tx: +m[1], ty: +m[2], s: +m[3] }; };
const inStrip = (v, ids, label) => {
  const { tx, ty, s } = camOf(v);
  ids.forEach((i) => {
    const r = v['n' + i].s / 2;
    const top = ty + s * (P[i][1] - r), bot = ty + s * (P[i][1] + r + 24), l = tx + s * (P[i][0] - r), rr = tx + s * (P[i][0] + r);
    assert(top >= 50 && bot <= 186 && l >= 0 && rr <= 430, `${label}: node ${i} outside strip (top ${top.toFixed(0)}, bottom ${bot.toFixed(0)}, x ${l.toFixed(0)}–${rr.toFixed(0)}, scale ${s})`);
  });
  return s;
};
const snaps = {};
let v = c.renderVals();
let r = toHtml(board, v);
assert(!r.missing.length, 'idle missing holes ' + r.missing);
snaps.idle = r.html;

for (let i = 1; i <= 10; i++) {
  v.n10 && v['n' + i].pick();
  assert(c.state.phase === 'zoom' && c.state.focus === i, 'zoom state ' + i);
  v = c.renderVals();
  assert(v.sheetY === '105%' && v.chromeOp === 0, 'sheet hidden while zooming ' + i);
  flush();
  v = c.renderVals();
  assert(c.state.phase === 'open' && v.isMgr && !v.isPair && v.sheetY === '0%', 'open ' + i);
  assert(v.m.picks.length === 5, 'five picks ' + i);
  const s = inStrip(v, [i], 'manager ' + i);
  r = toHtml(board, v);
  assert(!r.missing.length && !r.unknown.length, `manager ${i}: missing ${r.missing} unknown blobs ${r.unknown}`);
  console.log(`mgr ${i} ${v.m.team.slice(0, 18).padEnd(18)} scale ${s.toFixed(2)} kept "${v.m.keptTxt}" picks ${v.m.picks.map((k) => k.last + ' ' + k.sub).join(' | ')}`);
  if (i === 5 || i === 10 || i === 1) snaps['mgr' + i] = r.html;
  if (i === 5) {
    // "See trades" jumps to the pair with you
    v.m.pairYou();
    flush();
    v = c.renderVals();
    assert(c.state.pair === '1-5' && v.isPair && v.pr.rows.length > 0, 'see trades -> pair 1-5');
    inStrip(v, [1, 5], 'pair 1-5 via See trades');
  }
  v.close();
  assert(c.state.phase === 'closing', 'closing ' + i);
  v = c.renderVals();
  assert(v.sheetY === '105%', 'sheet slides down ' + i);
  flush();
  v = c.renderVals();
  assert(c.state.phase === 'idle' && !c.state.focus && !c.state.pair && v.cam.includes('scale(1.000)') && v.chromeOp === 1, 'back to idle ' + i);
}

assert(v.hits.length === 21, 'hits ' + v.hits.length);
v.hits.forEach((h) => {
  h.pick();
  flush();
  const vv = c.renderVals();
  const pa = c.state.pair.split('-').map(Number);
  assert(vv.isPair && vv.pr.rows.length > 0, 'pair rows ' + c.state.pair);
  const s = inStrip(vv, pa, 'pair ' + c.state.pair);
  const rr = toHtml(board, vv);
  assert(!rr.missing.length, 'pair missing ' + rr.missing);
  if (c.state.pair === '5-8') snaps.pair58 = rr.html;
  console.log(`pair ${c.state.pair.padEnd(5)} ${vv.pr.rows.length} trades scale ${s.toFixed(2)}`);
  vv.close(); flush();
  v = c.renderVals();
});

// Week controls and center-on-me
v.prev(); v = c.renderVals(); assert(v.weekLbl === 'Week 9', 'prev ' + v.weekLbl);
v.next(); v = c.renderVals(); assert(v.weekLbl === 'Now', 'next ' + v.weekLbl);
v.play(); v = c.renderVals(); assert(v.weekLbl === 'Week 1' && v.playColor === '#8B7CFF', 'play start');
v.meTap(); v = c.renderVals(); assert(v.cam.includes('scale(1.600)') && v.meColor === '#8B7CFF', 'center on me');
v.meTap(); v = c.renderVals(); assert(v.cam.includes('scale(1.000)'), 'center off');
// Week 1: a manager with no trades yet still fits
c.setState({ week: 1 }); v = c.renderVals(); v.n7.pick(); flush(); v = c.renderVals(); inStrip(v, [7], 'week 1 CCS');

fs.mkdirSync(path.join(S, 'r5/prev'), { recursive: true });
for (const [k, h] of Object.entries(snaps)) fs.writeFileSync(path.join(S, 'r5/prev/live-' + k + '.html'), h);
console.log(process.exitCode ? 'SOME CHECKS FAILED' : 'all checks passed');
