// Round 8 · Multi-trade pair (You ⇄ HUZI). Tap a bundle of chalk strokes, get every trade between the two.
// Boards: 2026 (2 trades, sheet sized to content), 2025 (5 trades, sheet capped at 4/5 and scrolling; whole scroll drawn),
// and the ambiguous tap (a tap near two bundles zooms in first, no sheet).
const fs = require('fs');
const path = require('path');
const K = require('./core');
const F = require('./c_film');
const R7 = require('./r7');
const { C, logo, blob, rPath, strokePaths, arrowHead, markerLoop, closeX, FILTERS, rCircle } = K;
const { T, families, mono, chalkPanel, chalkSvg, chalkAttr, ringLogo, LD, PB, ink } = R7;
const { load, flush, renderChunk } = require('../r5/dc.js');
const S = K.S;
const PD = JSON.parse(fs.readFileSync(path.join(S, 'r8/pair.json'), 'utf8'));

// headshots uploaded for round 8 (fantasy player id -> canvas blob id)
const B8 = {
  3116165: '2919f075dad4fe15354fe131c3bc5218', 4036133: 'c2000d9818848f91269a4c556fa322ee', 4259545: '6a6e398a1865af3f918014fdf0a2c4a5',
  4361529: '698b2ae8185a5d2f8a0a1c27075bcd32', 4429022: '142d7d1f90adeda7095df66e6a5af5ba', 4431611: '1012582d5050f540931e5edf759ad9a6',
  4432710: '40f6ede656264f6aa348fe5e3539fd4a', 4635008: 'e3aad465806be4f58773a17f6100d718', 4883647: 'bfa48dadd2e5a141ede5f5f648b1d30a',
};
const headOf = (pid) => B8[pid] || PB[String(pid)];
const LAST = { 'Caleb Williams': 'C. Williams', 'Kyren Williams': 'K. Williams', 'Javonte Williams': 'Javonte W.', "D'Andre Swift": 'Swift', 'T.J. Hockenson': 'Hockenson' };
const lastName = (n) => LAST[n] || n.replace(/ (Jr\.|III|II)$/, '').split(' ').slice(1).join(' ');
const f1 = (x) => x.toFixed(1);

// ---------- map ----------
const live26 = R7.live;
// 2025 uses the same spots on the board (managers keep their place across seasons) with 2025's trades.
function live2025() {
  const src = fs.readFileSync(path.join(S, 'look/project/Playbook-Live.dc.html'), 'utf8');
  const D = JSON.parse(src.match(/    const D = (\{.*\});\n/)[1]);
  const key = (a, b) => Math.min(a, b) + '-' + Math.max(a, b);
  const have = new Set(D.E.map((e) => key(e[0], e[1])));
  PD.t25.forEach((t) => {
    const k = key(t[1], t[2]); if (have.has(k)) return; have.add(k);
    const [a, b] = [t[1], t[2]], p = D.P[a], q = D.P[b];
    const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy);
    // same bend as the 2026 edges: control point 0.16 x length off the midpoint
    const cx = (p[0] + q[0]) / 2 + (-dy / len) * 0.16 * len, cy = (p[1] + q[1]) / 2 + (dx / len) * 0.16 * len;
    D.E.push([a, b, p[0], p[1], +f1(cx), +f1(cy), q[0], q[1]]);
  });
  D.T = PD.t25;
  const file = path.join(S, 'r8/Playbook-Live-2025.dc.html');
  fs.writeFileSync(file, src.replace(/    const D = \{.*\};\n/, () => `    const D = ${JSON.stringify(D)};\n`));
  return load(file);
}
const live25 = live2025();

function mapLayer(lv, state, full = false, mutate = null) {
  const c = new lv.Component();
  c.props = { accent: '#8B7CFF' };
  Object.assign(c.state, state);
  const v = Object.assign(c.renderVals(), { hits: [] });
  if (mutate) mutate(v);
  let html;
  if (full) html = renderChunk(lv.markup, v);
  else {
    const a = lv.markup.indexOf('  <div style="position: absolute; left: 0; top: 0; width: 430px; height: 932px; transform-origin');
    const b = lv.markup.indexOf('  <div aria-hidden="true" style="position: absolute; top: 11px; left: 152px;');
    html = renderChunk(lv.markup.slice(a, b), v);
  }
  return html.replace(/<button /g, '<span ').replace(/<\/button>/g, '</span>').replace(/ aria-label="[^"]*"/g, '').replace(/; transition: [^;"]*/g, '');
}
const setCam = (html, cam) => {
  const out = html.replace(/translate\([-\d.]+px, [-\d.]+px\) scale\([\d.]+\)/, cam);
  if (out === html && !html.includes(cam)) throw new Error('camera not found');
  return out;
};
// fit two managers (with name labels) into y 52 .. top - 6, same rule as the prototype
function fitCam(ids, top) {
  const P = LD.P, r = 30;
  const x0 = Math.min(...ids.map((i) => P[i][0] - r)), x1 = Math.max(...ids.map((i) => P[i][0] + r));
  const y0 = Math.min(...ids.map((i) => P[i][1] - r)), y1 = Math.max(...ids.map((i) => P[i][1] + r + 24));
  const z = Math.max(0.3, Math.min(1.6, 380 / (x1 - x0), (top - 58) / (y1 - y0)));
  return `translate(${f1(215 - z * (x0 + x1) / 2)}px, ${f1((52 + top - 6) / 2 - z * (y0 + y1) / 2)}px) scale(${z.toFixed(3)})`;
}

// ---------- frame ----------
// sheet over the map; the sheet's filters get mx- ids so they don't clash with the map's own #chalk/#grain
function frame({ title, strip, content, contentH, sheetTop, fold }) {
  const H = Math.max(932, sheetTop + contentH);
  const mx = (s) => s.replace(/url\(#(chalk2?|grain|glow|stamp)\)/g, 'url(#mx-$1)').replace(/id="(chalk2?|grain|glow|stamp)"/g, 'id="mx-$1"');
  const foldMark = fold ? `<div aria-hidden="true" style="position: absolute; left: 0; right: 0; top: 932px; bottom: 0; z-index: 8; background: rgba(0,0,0,0.38); pointer-events: none"></div>
<div aria-hidden="true" style="position: absolute; left: 0; right: 0; top: 931px; z-index: 9; border-top: 2px dashed rgba(255,255,255,0.55)"></div>
<div aria-hidden="true" style="position: absolute; left: 2px; top: 836px; width: 14px; height: 92px; z-index: 9; border-radius: 4px; background: #F2F2F0; display: flex; align-items: center; justify-content: center"><span style="transform: rotate(-90deg); white-space: nowrap; color: #111; font-family: ${T.mono}; font-size: 8.5px; font-weight: 700; letter-spacing: 0.8px; text-transform: uppercase">End of screen</span></div>` : '';
  const home = H - 13;
  const inner = `<svg aria-hidden="true" width="0" height="0" style="position: absolute"><defs>${mx(FILTERS)}</defs></svg>
${strip}
<section aria-label="${title}" style="position: absolute; left: 0; right: 0; top: ${sheetTop}px; height: ${H - sheetTop}px; z-index: 7; border-radius: 30px 30px 0 0; overflow: hidden; background: ${T.sheet}; box-shadow: 0 -10px 40px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.12)">
  <svg aria-hidden="true" width="430" height="${H - sheetTop}" style="position: absolute; left: 0; top: 0; pointer-events: none"><rect width="430" height="${H - sheetTop}" filter="url(#mx-grain)" opacity="0.09"></rect></svg>
  <div style="position: absolute; right: 16px; top: 16px; z-index: 3">${closeX({ tint: 'rgba(40,40,44,0.6)' })}</div>
  <div style="position: relative; padding: 20px 18px 40px">${mx(content)}</div>
</section>
${foldMark}`;
  const body = `<div style="width: 430px; height: ${H}px; position: relative; overflow: hidden; background: #181B1D; color: ${T.ink}; font-family: -apple-system, system-ui, 'SF Pro Text', 'Helvetica Neue', sans-serif; font-variant-numeric: tabular-nums">
${inner}
<div aria-hidden="true" style="position: absolute; top: 11px; left: 152px; width: 126px; height: 37px; border-radius: 20px; background: #000000; z-index: 20"></div>
<div aria-hidden="true" style="position: absolute; top: ${home}px; left: 145px; width: 140px; height: 5px; border-radius: 3px; background: ${T.ink}; z-index: 20"></div>
</div>`;
  return { body, h: H };
}

// ---------- sheet parts (fixed heights so the sheet can be sized to its content) ----------
const youRing = `box-shadow: 0 0 0 2px ${T.you}`;
function header(n, season) {
  return { h: 48, html: `<div style="height: 48px; display: flex; align-items: center; gap: 10px; padding-right: 48px">
  ${logo('LT', 40, youRing)}<span style="font-family: ${T.hand}; font-size: 22px; color: ${T.muted}">⇄</span>${logo('HUZI', 40)}
  <div style="display: flex; flex-direction: column; gap: 2px; margin-left: 4px"><span style="font-family: ${T.cond}; font-size: 28px; font-weight: 800; line-height: 1; text-transform: uppercase">You ⇄ HUZI</span>${mono(`${n} trades · ${season}`, { size: 10 })}</div>
</div>` };
}
function h2hLine(season) {
  const g = PD.h2h.find((x) => x.season === season);
  const won = g.lt > g.huzi;
  return { h: 16, html: `<div style="height: 16px; display: flex; align-items: center; gap: 8px">${mono('Head to head', { size: 9.5 })}${mono(`${won ? 'Beat them' : 'Lost to them'} wk ${g.week}, ${f1(g.lt)}–${f1(g.huzi)}`, { size: 9.5, color: won ? C.green : C.red, w: 700 })}</div>` };
}
function side(list, who) {
  const you = who === 'you';
  const head = `<div style="height: 22px; display: flex; align-items: center; gap: 7px">${logo(you ? 'LT' : 'HUZI', 22, you ? youRing : '')}${mono(you ? 'You got' : 'HUZI got', { color: T.ink, w: 700, size: 10 })}</div>`;
  const cw = list.length >= 3 ? 55 : 76;
  const fs = (n) => Math.min(13.5, +(cw / (lastName(n).length * 0.5)).toFixed(1));
  const body = list.length ? `<div style="display: flex; gap: 6px">${list.map((p) => `<div style="width: ${cw}px; display: flex; flex-direction: column; align-items: center; gap: 2px">
    <img src="${blob(headOf(p.pid))}" alt="" style="width: 48px; height: 48px; border-radius: 9px; object-fit: cover; object-position: 50% 15%; background: #1C1C1F">
    <span style="max-width: ${cw + 4}px; height: 15px; display: flex; align-items: center; overflow: hidden; white-space: nowrap; font-family: ${T.cond}; font-size: ${fs(p.name)}px; font-weight: 700; text-transform: uppercase; line-height: 1">${lastName(p.name)}</span>
    ${mono(p.pos, { size: 8.5, style: 'letter-spacing: 0.8px' })}
  </div>`).join('')}</div>`
    : `<div style="display: flex; gap: 9px; align-items: flex-start"><span style="width: 48px; height: 48px; border-radius: 9px; flex-shrink: 0; box-shadow: inset 0 0 0 1.5px rgba(255,255,255,0.22); background-image: repeating-linear-gradient(135deg, rgba(255,255,255,0.05) 0 6px, transparent 6px 12px); display: flex; align-items: center; justify-content: center; font-family: ${T.cond}; font-size: 22px; font-weight: 700; color: ${T.muted}">?</span><span style="font-size: 12px; line-height: 1.3; color: ${T.muted}; padding-top: 3px">Not in ESPN’s data</span></div>`;
  return `<div style="display: flex; flex-direction: column; gap: 6px; min-width: 0">${head}<div style="height: 76px">${body}</div></div>`;
}
function tradeCard(t) {
  const both = t.toLT.length && t.toHUZI.length;
  const d = t.ptsLT - t.ptsHUZI;
  const ledger = both ? `<div style="height: 26px; margin-top: 10px; padding-top: 8px; border-top: 1px solid ${T.line}; display: flex; align-items: center; justify-content: space-between; gap: 8px">
    ${mono('Started since', { size: 9.5 })}
    <span style="display: flex; align-items: center; gap: 10px"><span style="font-family: ${T.cond}; font-size: 16px; font-weight: 700; color: ${T.sub}"><span style="color: #B3A9FF">you ${f1(t.ptsLT)}</span> · HUZI ${f1(t.ptsHUZI)}</span>${F.chip(d >= 0 ? 'g' : 'b', `${d >= 0 ? '▲' : '▼'} ${f1(Math.abs(d))}`)}</span>
  </div>` : '';
  const h = both ? 190 : 154;
  return { h, html: `<div style="height: ${h}px; box-sizing: border-box; border-radius: 12px; background: ${T.panel}; border: 1px solid rgba(255,255,255,0.07); padding: 12px 14px">
  <div style="height: 16px; display: flex; justify-content: space-between; align-items: center">${mono(`Week ${t.week}`, { color: T.sub, w: 700 })}${both ? mono(`${t.toLT.length + t.toHUZI.length} players`, { size: 9.5 }) : ''}</div>
  <div style="margin-top: 10px; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px">${side(t.toLT, 'you')}${side(t.toHUZI, 'huzi')}</div>
  ${ledger}
</div>` };
}
function offers(season, lastWeek) {
  const c = PD.offers[season] || {}, n = Object.values(c).reduce((s, x) => s + x, 0);
  const lo = PD.latestOffer[season];
  const W = 366, bw = W / lastWeek, max = Math.max(...Object.values(c));
  const bars = Array.from({ length: lastWeek }, (_, i) => {
    const k = c[i + 1] || 0, h = k ? Math.max(3, (k / max) * 22) : 0;
    return `${k ? `<rect x="${f1(i * bw + bw * 0.22)}" y="${f1(34 - h)}" width="${f1(bw * 0.56)}" height="${f1(h)}" rx="1" fill="${T.sub}"></rect>` : ''}<text x="${f1(i * bw + bw / 2)}" y="46" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="8.5" fill="${T.muted}">${i + 1}</text>${k > 1 ? `<text x="${f1(i * bw + bw / 2)}" y="${f1(30 - h)}" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="8.5" font-weight="700" fill="${T.ink}">${k}</text>` : ''}`;
  }).join('');
  const names = (a) => a.map((x) => lastName(x)).join(', ');
  const latest = `Latest, week ${lo.period}: you get ${names(lo.toLT)}; HUZI gets ${names(lo.toHUZI)}.`.replace(/\.\.$/, '.');
  const oh = latest.length > 58 ? 134 : 118;
  return { h: oh, html: `<div style="height: ${oh}px; box-sizing: border-box; border-radius: 12px; background: ${T.panel}; border: 1px solid rgba(255,255,255,0.07); padding: 11px 14px">
  <div style="display: flex; justify-content: space-between; align-items: baseline">${mono(`Canceled offers · ${n}`, { color: T.ink, w: 700 })}${mono('by week', { size: 9.5 })}</div>
  <svg role="img" aria-label="${n} canceled offers between you and HUZI in ${season}, by week" width="${W}" height="48" style="display: block; margin-top: 4px; overflow: visible"><line x1="0" y1="34" x2="${W}" y2="34" stroke="${T.line}"></line>${bars}</svg>
  <div style="margin-top: 4px; font-size: 12px; line-height: 1.3; color: ${T.sub}">${latest}</div>
</div>` };
}
const foot = (text, h) => ({ h, html: `<div style="height: ${h}px; font-family: ${T.mono}; font-size: 9.5px; line-height: 1.45; letter-spacing: 0.3px; color: ${T.muted}">${text}</div>` });
const label = (l, r) => ({ h: 14, html: `<div style="height: 14px; display: flex; justify-content: space-between; align-items: center">${mono(l, { color: T.ink, w: 700 })}${r ? mono(r, { size: 9.5 }) : ''}</div>` });

// net across the season's trades, with the marker on it (the one thing on this sheet)
function netRow(list, season) {
  const a = list.reduce((s, t) => s + t.ptsLT, 0), b = list.reduce((s, t) => s + t.ptsHUZI, 0), d = a - b;
  const loop = markerLoop(70, 28, 70, 24, { size: 4, seed: 5, rot: -2.5 });
  return { h: 56, html: `<div style="position: relative; height: 56px; display: flex; align-items: center; gap: 16px; padding-left: 8px">
  <span style="font-family: ${T.cond}; font-size: 36px; font-weight: 800; line-height: 1; white-space: nowrap; color: ${d >= 0 ? C.green : C.red}; width: 124px; flex-shrink: 0; text-align: center">${d >= 0 ? '▲' : '▼'} ${f1(Math.abs(d))}</span>
  <span style="display: flex; flex-direction: column; gap: 3px"><span style="font-size: 13px; line-height: 1.3; color: ${T.sub}">Started points since, across all ${list.length}: <b style="color: #B3A9FF">you ${f1(a)}</b>, HUZI ${f1(b)}</span></span>
  <svg aria-hidden="true" width="150" height="56" style="position: absolute; left: 0; top: 0; overflow: visible; pointer-events: none">${ink(loop)}</svg>
</div>` };
}

// chalk: what went each way this season, and the two who went there and back
function boardPanel(list) {
  const to = (k) => list.flatMap((t) => t[k]);
  const sum = (ps) => { const c = {}; ps.forEach((p) => { c[p.pos] = (c[p.pos] || 0) + 1; }); return Object.entries(c).sort((x, y) => y[1] - x[1]).map(([p, n]) => (n > 1 ? `${n} ${p}` : p)).join(', '); };
  const sent = to('toHUZI'), got = to('toLT');
  const back = got.filter((p) => sent.some((q) => q.pid === p.pid)).map((p) => lastName(p.name));
  const wksOf = (nm) => list.filter((t) => t.toLT.concat(t.toHUZI).some((p) => lastName(p.name) === nm)).map((t) => t.week).sort((x, y) => x - y);
  const w = 394, h = 200;
  const arcs = strokePaths(rPath('M84 64 Q197 20 312 64', { seed: 3 }).concat([arrowHead(314, 65, 0.36, 9)]), T.chalk, 2, chalkAttr(0.85))
    + strokePaths(rPath('M310 86 Q197 130 82 86', { seed: 6 }).concat([arrowHead(80, 85, -2.78, 9)]), T.chalk, 2, chalkAttr(0.85));
  const wk = wksOf(back[0]);
  const inner = `${chalkSvg(w, h, arcs)}
<div style="position: absolute; left: 16px; top: 44px">${ringLogo('LT', 46, T.you, { seed: 4 })}</div>
<div style="position: absolute; right: 16px; top: 44px">${ringLogo('HUZI', 46, T.chalk, { seed: 7 })}</div>
<div style="position: absolute; left: 0; right: 0; top: 6px; text-align: center; font-family: ${T.hand}; font-size: 21px; font-weight: 700; line-height: 1; color: ${T.chalk}">${sent.length} to them: ${sum(sent)}</div>
<div style="position: absolute; left: 0; right: 0; top: 112px; text-align: center; font-family: ${T.hand}; font-size: 21px; font-weight: 700; line-height: 1; color: #C9C2FF">${got.length} to you: ${sum(got)}</div>
<div style="position: absolute; left: 18px; right: 14px; top: 144px; font-family: ${T.hand}; font-size: 22px; font-weight: 600; line-height: 1.1; color: ${T.chalk}">→ ${back.join(' and ')} switched sides in week ${wk[0]} and switched back in week ${wk[wk.length - 1]}.</div>`;
  return { h, html: `<div style="position: relative; height: ${h}px">${chalkPanel('left: 0; top: 0', w, h, inner, { yard: false })}</div>` };
}

function stack(parts, gap = 14) {
  const h = parts.reduce((s, p) => s + p.h, 0) + gap * (parts.length - 1);
  return { h: h + 60, html: `<div style="display: flex; flex-direction: column; gap: ${gap}px">${parts.map((p) => p.html).join('\n')}</div>` };
}

// ---------- boards ----------
function pair2026() {
  const list = PD.pair.filter((t) => t.season === 2026).sort((a, b) => b.week - a.week);
  const st = stack([header(list.length, 2026), h2hLine(2026), ...list.map(tradeCard), offers(2026, 10),
    foot('What you got in these two isn’t in ESPN’s data: trade records carry no players, and none of them showed up on your weekly roster.', 42)]);
  const top = 932 - st.h;
  const strip = setCam(mapLayer(live26, { pair: '1-5', focus: 0, meZoom: false, phase: 'open', week: 10 }), fitCam([1, 5], top));
  return { ...frame({ title: 'Trades between you and HUZI, 2026', strip, content: st.html, contentH: st.h, sheetTop: top }), sheetTop: top, contentH: st.h };
}
function pair2025() {
  const list = PD.pair.filter((t) => t.season === 2025).sort((a, b) => b.week - a.week);
  const st = stack([header(list.length, 2025), h2hLine(2025), netRow(list, 2025), boardPanel(list), label('The trades', 'Newest first'), ...list.map(tradeCard), offers(2025, 17),
    foot('Started since: points those players scored in each team’s starting lineup after the trade, while they stayed, through week 17.', 42)]);
  const strip = mapLayer(live25, { pair: '1-5', focus: 0, meZoom: false, phase: 'open', week: 18 });
  return { ...frame({ title: 'Trades between you and HUZI, 2025', strip, content: st.html, contentH: st.h, sheetTop: 186, fold: true }), contentH: st.h };
}

// a tap near two bundles: zoom in on that spot, label the bundles under the finger, no sheet yet.
// Example: KTT ⇄ HUZI (4 trades) crosses JST ⇄ DDT (1) away from any logo.
function ambiguous() {
  const E = LD.E, get = (a, b) => E.find((e) => e[0] === a && e[1] === b);
  const e1 = get(3, 5), e2 = get(4, 8);
  const q = (e, t) => [(1 - t) ** 2 * e[2] + 2 * (1 - t) * t * e[4] + t * t * e[6], (1 - t) ** 2 * e[3] + 2 * (1 - t) * t * e[5] + t * t * e[7]];
  let best = [1e9];
  for (let i = 0; i <= 200; i++) for (let j = 0; j <= 200; j++) { const a = q(e1, i / 200), b = q(e2, j / 200), d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d < best[0]) best = [d, a, i / 200, j / 200]; }
  const [, X, t1, t2] = best;
  const s = 1.8, sx = 215, sy = 430, tx = sx - s * X[0], ty = sy - s * X[1];
  const scr = (p) => [tx + s * p[0], ty + s * p[1]];
  // the two bundles under the finger go bright and their four managers stay lit; everything else dims, as in the pair view
  const key = (a, b) => Math.min(a, b) + '-' + Math.max(a, b);
  const cand = new Set(['3-5', '4-8']);
  const pc = {}; LD.T.filter((t) => t[0] <= 10).forEach((t) => { const k = key(t[1], t[2]); pc[k] = (pc[k] || 0) + 1; });
  const mutate = (v) => {
    const paths = { dim: '', base: '', bright: '', mine: '' };
    LD.E.forEach((e) => {
      const k = key(e[0], e[1]), n = pc[k] || 0; if (!n) return;
      const [x0, y0, cx, cy, x1, y1] = e.slice(2), len = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
      const g = cand.has(k) ? 'bright' : 'dim';
      for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 4.5; paths[g] += `M${f1(x0 + nx * o)} ${f1(y0 + ny * o)} Q${f1(cx + nx * o)} ${f1(cy + ny * o)} ${f1(x1 + nx * o)} ${f1(y1 + ny * o)} `; }
    });
    Object.keys(paths).forEach((g) => { if (!paths[g]) paths[g] = 'M0 0'; });
    v.paths = paths;
    for (let i = 1; i <= 10; i++) v['n' + i].op = [3, 4, 5, 8].includes(i) ? 1 : 0.28;
  };
  let html = mapLayer(live26, { phase: 'idle', focus: 0, pair: '', meZoom: false, week: 10 }, true, mutate);
  html = setCam(html, `translate(${f1(tx)}px, ${f1(ty)}px) scale(${s})`);
  const chipRow = (a, b, n) => `<div style="height: 46px; padding: 0 14px 0 6px; border-radius: 23px; display: flex; align-items: center; gap: 8px; background: rgba(26,30,32,0.72); backdrop-filter: blur(20px) saturate(160%); -webkit-backdrop-filter: blur(20px) saturate(160%); border: 1px solid rgba(255,255,255,0.14)">
    <span style="display: flex">${logo(a, 34)}<span style="margin-left: -8px; display: flex; border-radius: 50%; box-shadow: 0 0 0 2px #1A1E20">${logo(b, 34)}</span></span>
    <span style="font-size: 15px; font-weight: 600; color: ${T.ink}">${a} ⇄ ${b}</span><span style="font-size: 14px; color: ${T.muted}">${n} trade${n === 1 ? '' : 's'}</span>
  </div>`;
  const overlay = `<div aria-hidden="true" style="position: absolute; left: ${sx - 22}px; top: ${sy - 22}px; width: 44px; height: 44px; z-index: 5; border-radius: 22px; background: rgba(255,255,255,0.16); box-shadow: 0 0 0 1.5px rgba(255,255,255,0.6); pointer-events: none"></div>
<div style="position: absolute; left: 16px; top: 620px; z-index: 6; display: flex; flex-direction: column; align-items: flex-start; gap: 8px">
  <span style="padding: 4px 10px; border-radius: 10px; background: rgba(26,30,32,0.72); backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px); font-size: 13px; font-weight: 600; color: ${T.sub}">2 trade lines here. Tap one on the map, or:</span>
  ${chipRow('KTT', 'HUZI', pc['3-5'])}
  ${chipRow('JST', 'DDT', pc['4-8'])}
</div>`;
  const A = scr(q(e1, t1)).map(Math.round), Bp = scr(q(e2, t2)).map(Math.round);
  const body = html.replace(/<\/div>\s*$/, `${overlay}\n</div>`);
  return { body, h: 932, cross: X.map(Math.round), A: A.map(Math.round), B: Bp.map(Math.round) };
}

function boards() {
  return [
    { file: 'Pair8-2026.dc.html', title: 'You ⇄ HUZI · 2026 · sized to content', ...pair2026() },
    { file: 'Pair8-2025.dc.html', title: 'You ⇄ HUZI · 2025 · capped at 4/5, scrolls', ...pair2025() },
    { file: 'Pair8-Tap.dc.html', title: 'A tap near two lines', ...ambiguous() },
  ].map((b) => ({ ...b, families, w: 430 }));
}
module.exports = { boards, B8 };
