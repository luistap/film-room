// Round 7 · Film Room with chalk. Film is the base; chalk lives on chalkboard panels; the white marker marks the one thing.
// Boards: This Week, Matchup, Kit, two manager sheets (+ the same sheet on a quiet manager), and a short-sheet test.
const fs = require('fs');
const path = require('path');
const K = require('./core');
const { ROWS, tier, fmt, C, logo, topBar, segmented, tabBar, freehand, quadPts, markerLoop, arrowHead, FILTERS, blob, HEAD, rCircle, rLine, rPath, strokePaths, closeX } = K;
const F = require('./c_film');
const B = require('./b_chalk');
const { load, flush, renderChunk } = require('../r5/dc.js');

const T = { ...F.T, chalk: '#EDEDE4', chalkSub: 'rgba(237,237,228,0.72)', chalkMuted: 'rgba(237,237,228,0.5)', hand: "Caveat, 'Marker Felt', cursive", sheet: '#0F0F11' };
const families = ['Barlow+Condensed:wght@500;600;700;800', 'JetBrains+Mono:wght@500;700', 'Permanent+Marker', 'Caveat:wght@500;600;700'];
const mono = F.mono;
const S = K.S;
const W26 = JSON.parse(fs.readFileSync(path.join(S, 'r7/weekly2026.json'), 'utf8'));
const RES = JSON.parse(fs.readFileSync(path.join(S, 'r7/results2026.json'), 'utf8'));
const PB = JSON.parse(fs.readFileSync(path.join(S, 'r5/pid_blob.json'), 'utf8'));
const DV = JSON.parse(fs.readFileSync(path.join(S, 'r5/draft_view.json'), 'utf8'));
const DR = JSON.parse(fs.readFileSync(path.join(S, 'r5/drafts.json'), 'utf8'));
const liveSrc = fs.readFileSync(path.join(S, 'look/project/Playbook-Live.dc.html'), 'utf8');
const LD = JSON.parse(liveSrc.match(/    const D = (\{.*\});\n/)[1]);
const AB = { 1: 'LT', 2: 'LLT', 3: 'KTT', 4: 'JST', 5: 'HUZI', 6: '666', 7: 'CCS', 8: 'DDT', 9: 'BkB', 10: 'WIN' };
const EXTRA = { Lawrence: '39687032ec971470aecff031c64138b5', Stroud: '1fafe19a256fcff7dc1cd849b14552e4', Jeanty: 'b6729b7ec3ab99ed8a8b16096db7a282' };
const ink = F.ink;

// ---------- frames ----------
function phoneH(inner, h, o = {}) {
  return `<div style="width: 430px; height: ${h}px; position: relative; overflow: hidden; background: ${o.bg || T.bg}; color: ${T.ink}; font-family: -apple-system, system-ui, 'SF Pro Text', 'Helvetica Neue', sans-serif; font-variant-numeric: tabular-nums">
${inner}
<div aria-hidden="true" style="position: absolute; top: 11px; left: 152px; width: 126px; height: 37px; border-radius: 20px; background: #000000; z-index: 20"></div>
<div aria-hidden="true" style="position: absolute; bottom: 8px; left: 145px; width: 140px; height: 5px; border-radius: 3px; background: ${T.ink}; z-index: 20"></div>
</div>`;
}
const filmLayerH = (h) => F.filmLayer().replace(/height="932"/g, `height="${h}"`).replace('width="430" height', 'width="430" height');

// chalkboard panel: slate, grain, faint yard lines
function chalkPanel(style, w, h, inner, o = {}) {
  const lines = []; for (let y = o.lineStart || 40; y < h - 6; y += 46) lines.push(`M8 ${y} H${w - 8}`);
  return `<div style="position: absolute; ${style}; width: ${w}px; height: ${h}px; border-radius: 16px; overflow: hidden; background: radial-gradient(110% 90% at 30% 15%, #283032 0%, #1C2123 65%, #181B1D 100%); box-shadow: inset 0 0 0 1px rgba(237,237,228,0.10), 0 6px 20px rgba(0,0,0,0.35)">
<svg aria-hidden="true" width="${w}" height="${h}" style="position: absolute; left: 0; top: 0; pointer-events: none"><rect width="${w}" height="${h}" filter="url(#grain)" opacity="0.10"></rect>${o.yard === false ? '' : `<path d="${lines.join(' ')}" stroke="rgba(237,237,228,0.05)" stroke-width="1.5" filter="url(#chalk)"></path>`}</svg>
${inner}
</div>`;
}
const chalkSvg = (w, h, body, style = 'left: 0; top: 0') => `<svg aria-hidden="true" width="${w}" height="${h}" style="position: absolute; ${style}; pointer-events: none; overflow: visible">${body}</svg>`;
const chalkAttr = (op = 0.9) => `filter="url(#chalk)" opacity="${op}"`;
function chalkHead(t, o = {}) {
  const w = o.w || Math.round(t.length * 11 + 16);
  return `<div style="display: flex; flex-direction: column; gap: 0"><span style="font-family: ${T.hand}; font-size: ${o.size || 27}px; font-weight: 700; color: ${T.chalk}; line-height: 1.05">${t}</span><svg aria-hidden="true" width="${w}" height="8" style="overflow: visible">${strokePaths(rLine(2, 4, w - 4, 3, { seed: t.length, roughness: 0.9 }), T.chalk, 2, chalkAttr(0.55))}</svg></div>`;
}
const chalkNote = (t) => `<div style="display: flex; gap: 10px; align-items: baseline"><span style="font-family: ${T.hand}; font-size: 22px; font-weight: 700; color: ${T.chalkMuted}">→</span><span style="font-family: ${T.hand}; font-size: 23px; font-weight: 600; line-height: 1.12; color: ${T.chalk}">${t}</span></div>`;
// photo from a blob id inside a chalk ring
function ringImg(id, size, col = T.chalk, o = {}) {
  const pad = 6, s = size + pad * 2;
  const ds = rCircle(s / 2, s / 2, size + 6, { seed: o.seed || 4, roughness: 1.3 });
  return `<span style="position: relative; width: ${s}px; height: ${s}px; flex-shrink: 0; display: inline-block"><img src="${blob(id)}" alt="" style="position: absolute; left: ${pad}px; top: ${pad}px; width: ${size}px; height: ${size}px; border-radius: 50%; object-fit: cover; object-position: 50% 12%; background: rgba(255,255,255,0.08); ${o.img || ''}"><svg aria-hidden="true" width="${s}" height="${s}" style="position: absolute; left: 0; top: 0; overflow: visible">${strokePaths(ds, col, 2, chalkAttr(0.85))}</svg></span>`;
}
function ringLogo(abbrev, size, col = T.chalk, o = {}) {
  const pad = 7, s = size + pad * 2;
  const ds = rCircle(s / 2, s / 2, size + 8, { seed: o.seed || 2, roughness: 1.4 });
  return `<span style="position: relative; width: ${s}px; height: ${s}px; flex-shrink: 0; display: inline-block"><span style="position: absolute; left: ${pad}px; top: ${pad}px">${logo(abbrev, size)}</span><svg aria-hidden="true" width="${s}" height="${s}" style="position: absolute; left: 0; top: 0; overflow: visible">${strokePaths(ds, col, o.w || 2.2, chalkAttr(0.95))}</svg></span>`;
}

// ---------- stocks, a little: sparkline + conviction ----------
// vals: last five weeks (number, or null for bye/out); proj: this week's projection (dashed), or null
function spark(vals, proj, o = {}) {
  const w = o.w || 74, h = o.h || 24, max = o.max || 30, n = vals.length + (proj != null ? 1 : 0);
  const dx = w / (n - 1), y = (v) => h - 2 - (Math.min(v, max) / max) * (h - 4);
  let d = '', prev = null; const dots = [];
  vals.forEach((v, i) => {
    // bye or out: a hollow dot on the baseline; the line carries on between played weeks, like a chart skipping a closed day
    if (v == null) { dots.push(`<circle cx="${(i * dx).toFixed(1)}" cy="${h - 2}" r="1.6" fill="none" stroke="${T.muted}" stroke-width="1"></circle>`); return; }
    d += `${prev == null ? 'M' : 'L'}${(i * dx).toFixed(1)} ${y(v).toFixed(1)} `; prev = i;
  });
  const lastI = vals.map((v, i) => (v == null ? -1 : i)).filter((i) => i >= 0).pop();
  const col = o.color || T.ink;
  let tail = '';
  if (proj != null && lastI != null) tail = `<path d="M${(lastI * dx).toFixed(1)} ${y(vals[lastI]).toFixed(1)} L${((n - 1) * dx).toFixed(1)} ${y(proj).toFixed(1)}" stroke="${col}" stroke-width="1.4" stroke-dasharray="2 2.5" fill="none" opacity="0.7"></path><circle cx="${((n - 1) * dx).toFixed(1)}" cy="${y(proj).toFixed(1)}" r="2.2" fill="none" stroke="${col}" stroke-width="1.2"></circle>`;
  const end = lastI != null ? `<circle cx="${(lastI * dx).toFixed(1)}" cy="${y(vals[lastI]).toFixed(1)}" r="2.2" fill="${col}"></circle>` : '';
  return `<svg role="img" aria-label="${o.label || 'Last five weeks'}" width="${w + 4}" height="${h + 2}" viewBox="-2 -1 ${w + 4} ${h + 2}" style="display: block; overflow: visible; flex-shrink: 0"><line x1="0" y1="${h - 2}" x2="${w}" y2="${h - 2}" stroke="rgba(255,255,255,0.10)"></line>${d ? `<path d="${d}" stroke="${col}" stroke-width="1.6" fill="none" stroke-linejoin="round" stroke-linecap="round" opacity="${o.op || 1}"></path>` : ''}${dots.join('')}${tail}${end}</svg>`;
}
const last5 = (name, wk = 9) => [wk - 4, wk - 3, wk - 2, wk - 1, wk].map((w) => { const r = (W26[name] || {})[w]; return r && r[0] != null && !(r[0] === 0 && r[1] === 0) ? r[0] : null; });
const avg = (a) => { const v = a.filter((x) => x != null); return v.reduce((s, x) => s + x, 0) / v.length; };
function pips(n, of, col = T.ink) {
  return `<span role="img" aria-label="${n} of ${of} signals agree" style="display: inline-flex; gap: 3px; align-items: center">${Array.from({ length: of }, (_, i) => `<span style="width: 9px; height: 9px; border-radius: 2px; ${i < n ? `background: ${col}` : 'box-shadow: inset 0 0 0 1.3px rgba(255,255,255,0.35)'}"></span>`).join('')}</span>`;
}

// ---------- clip card (from Film Room, now with a trend line) ----------
function clip(top, o) {
  const h = o.h || 130;
  return `<div style="position: absolute; left: 18px; right: 18px; top: ${top}px; height: ${h}px; border-radius: 12px; background: ${T.panel}; border: 1px solid rgba(255,255,255,0.07); overflow: hidden">
  <div style="position: absolute; right: 0; top: 0; width: 170px; height: ${h}px">${o.photo}</div>
  <div style="position: absolute; right: 0; top: 0; width: 170px; height: ${h}px; background: linear-gradient(90deg, ${T.panel} 0%, rgba(19,19,21,0.6) 35%, rgba(19,19,21,0) 70%)"></div>
  <div style="position: absolute; left: 14px; top: 11px; right: 120px; display: flex; flex-direction: column; gap: 3px">
    ${mono(o.label)}
    <span style="font-family: ${T.cond}; font-size: 25px; font-weight: 700; line-height: 1; text-transform: uppercase; letter-spacing: 0.2px; color: ${T.ink}; white-space: nowrap">${o.title}</span>
    <span style="font-size: 12.5px; color: ${T.sub}; white-space: nowrap">${o.reason}</span>
  </div>
  <div style="position: absolute; left: 14px; bottom: 10px; right: 14px; display: flex; gap: 5px; align-items: center">${o.chips}</div>
  ${o.trend ? `<div style="position: absolute; left: 14px; top: ${o.trendTop || 74}px; display: flex; align-items: center; gap: 8px">${o.trend}</div>` : ''}
  ${o.extra || ''}
</div>`;
}
const still = (id, o = {}) => `<img src="${blob(id)}" alt="" style="position: absolute; ${o.pos || 'right: 0; bottom: 0'}; width: ${o.w || 170}px; height: ${o.h || 124}px; object-fit: cover; object-position: 50% 20%; ${o.style || ''}">`;

// ---------- the lineup on the board (from Chalk Talk) ----------
function lineupPanel(top) {
  const w = 394, h = 300;
  const P = [
    ['Zay Flowers', 'Flowers', 34, 126, 'n'],
    ['Jameson Williams', 'Jameson W.', 98, 140, 'g'],
    ['Colston Loveland', 'Loveland', 270, 126, 'h', { dim: true, dash: true }],
    ['Garrett Wilson', 'Wilson', 358, 126, 'h'],
    ['Chuba Hubbard', 'Hubbard', 318, 192, 'g'],
    ['Josh Allen', 'Allen', 197, 168, 'sg'],
    ['Kenneth Walker III', 'Walker III', 160, 230, 'sg'],
    ['Javonte Williams', 'Javonte W.', 236, 230, 'n'],
  ];
  const sz = 40;
  const players = P.map(([n, l, x, y, k, o = {}]) => `<div style="position: absolute; left: ${x - sz / 2 - 7}px; top: ${y - sz / 2 - 7}px">${B.ringed(n, sz, k, o)}</div>`).join('');
  const tags = { Loveland: ['BYE', C.orange], Wilson: ['Q', C.orange], 'Jameson W.': ['start', C.green] };
  const labels = P.map(([n, l, x, y]) => `<div style="position: absolute; left: ${x - 45}px; top: ${y + sz / 2 + 5}px; width: 90px; text-align: center; font-family: ${T.hand}; font-size: 17px; font-weight: 700; line-height: 1; color: ${T.chalkSub}">${l}${tags[l] ? ` <span style="color: ${tags[l][1]}">${tags[l][0]}</span>` : ''}</div>`).join('');
  const linemen = [153, 175, 197, 219, 241].map((x, i) => rCircle(x, 126, 15, { seed: i + 11, roughness: 1.1 })).flat();
  const routes = [
    rPath('M34 100 L34 46', { seed: 2 }), [arrowHead(34, 44, -Math.PI / 2, 8)],
    rPath('M358 100 L358 70 L304 42', { seed: 5 }), [arrowHead(302, 41, Math.atan2(-28, -54), 8)],
    rPath('M98 114 Q100 80 118 48', { seed: 7 }), [arrowHead(119, 46, -1.1, 8)],
  ].flat();
  const special = `<div style="position: absolute; left: 12px; top: 196px; display: flex; gap: 2px">${B.ringed('Matt Gay', 28)}${B.ringed('Giants D/ST', 28)}</div>
<div style="position: absolute; left: 14px; top: 242px; font-family: ${T.hand}; font-size: 16px; font-weight: 700; color: ${T.chalkMuted}">K &amp; D/ST</div>`;
  // chalk note pointing at the empty TE spot
  const teArrow = strokePaths(rPath('M300 34 Q284 56 276 92', { seed: 9 }).concat([arrowHead(275, 95, 1.75, 8)]), T.chalk, 1.8, chalkAttr(0.75));
  const inner = `${chalkSvg(w, h, `${strokePaths(linemen, T.chalk, 1.6, chalkAttr(0.6))}${strokePaths(routes, T.chalk, 1.6, chalkAttr(0.42))}${teArrow}`)}
<div style="position: absolute; left: 0; right: 0; top: 10px; text-align: center; font-family: ${T.hand}; font-size: 24px; font-weight: 700; color: ${T.chalk}">7 of 10 set</div>
<div style="position: absolute; left: 304px; top: 12px; font-family: ${T.hand}; font-size: 18px; font-weight: 600; line-height: 1; color: ${T.chalk}; transform: rotate(-4deg)">no TE<br>on the bench</div>
${players}${labels}${special}`;
  return chalkPanel(`left: 18px; top: ${top}px`, w, h, inner);
}

// ---------- This Week ----------
function thisWeek() {
  const H = 1380;
  const loop = markerLoop(100, 292, 96, 46, { size: 4.5, seed: 2, rot: -2.6 });
  const arr = freehand(quadPts(268, 296, 236, 306, 206, 298, 14, 0.4, 5), { size: 4.5, taperStart: 4, taperEnd: 2 });
  const head1 = arrowHead(204, 297, Math.PI + 0.25, 10);
  const lv = last5('Colston Loveland'), gw = last5('Garrett Wilson'), jw = last5('Jameson Williams'), jm = last5('Jakobi Meyers');
  const trendTxt = (t, col = T.muted) => `<span style="font-family: ${T.mono}; font-size: 10px; font-weight: 500; letter-spacing: 0.8px; color: ${col}; white-space: nowrap">${t}</span>`;
  const c1 = 476, c2 = c1 + 138, c3 = c2 + 138;
  const callArrow = `<svg aria-hidden="true" width="394" height="130" style="position: absolute; left: 0; top: 0; pointer-events: none">${ink(freehand(quadPts(270, 52, 296, 18, 324, 38, 16, 0.3, 9), { size: 4, taperStart: 3, taperEnd: 2 }))}<path d="${arrowHead(326, 40, 0.75, 9)}" fill="none" stroke="#FFFFFF" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" filter="url(#glow)"></path></svg>`;
  const legendRing = (col, dash) => `<svg aria-hidden="true" width="14" height="14" style="overflow: visible">${strokePaths(rCircle(7, 7, 11, { seed: 3 }), col, 1.6, chalkAttr(0.95) + (dash ? ' stroke-dasharray="3 3"' : ''))}</svg>`;
  const inner = `${filmLayerH(H)}
${topBar({ tint: T.tint })}
${segmented(0, 110, { tint: T.tint })}
<div style="position: absolute; left: 18px; right: 18px; top: 160px; height: 52px; border-radius: 10px; background: ${T.panel}; border: 1px solid rgba(255,255,255,0.07); display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; overflow: hidden">
  <div style="display: flex; align-items: center; gap: 8px; padding-left: 10px; height: 100%; box-shadow: inset 4px 0 0 ${T.you}">${logo('LT', 32)}<span style="font-family: ${T.cond}; font-size: 24px; font-weight: 700">LT</span><span style="margin-left: auto; padding-right: 10px; font-family: ${T.cond}; font-size: 30px; font-weight: 700">138.3</span></div>
  ${mono('Proj', { style: 'padding: 0 4px' })}
  <div style="display: flex; align-items: center; gap: 8px; padding-right: 10px; flex-direction: row-reverse; height: 100%">${logo('BkB', 32)}<span style="font-family: ${T.cond}; font-size: 24px; font-weight: 700; color: ${T.sub}">BKB</span><span style="margin-right: auto; padding-left: 10px; font-family: ${T.cond}; font-size: 30px; font-weight: 700; color: ${T.sub}">131.8</span></div>
</div>
${mono('Projected margin', { style: 'position: absolute; left: 22px; top: 230px' })}
<div style="position: absolute; left: 18px; top: 240px; font-family: ${T.cond}; font-size: 96px; font-weight: 800; line-height: 1; letter-spacing: -1px">+6.5</div>
<svg aria-hidden="true" width="430" height="400" style="position: absolute; left: 0; top: 0; pointer-events: none">${ink(loop)}${ink(arr)}<path d="${head1}" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" filter="url(#glow)"></path></svg>
<div style="position: absolute; left: 274px; top: 270px; font-family: ${T.marker}; font-size: 19px; line-height: 1.05; color: #FFFFFF; transform: rotate(-4deg)">even with<br>no TE</div>
${F.scrubber(362)}
<div style="position: absolute; left: 22px; right: 22px; top: 452px; display: flex; justify-content: space-between">${mono('▶ 3 clips to review', { color: T.ink, w: 700 })}${mono('7 set · board ↓')}</div>
${clip(c1, { label: 'Clip 01 · TE · bye', title: 'Colston Loveland', reason: 'CHI on bye · no TE on your bench', chips: F.chip('h', 'Bye'),
    trend: spark(lv, null, { label: 'Loveland last five weeks' }) + trendTxt(`L5 avg ${avg(lv).toFixed(1)}`),
    photo: still(HEAD['Colston Loveland'], { h: 130, style: 'filter: grayscale(0.7) brightness(0.8)' }) })}
${clip(c2, { label: 'Clip 02 · WR · no call', title: 'Garrett Wilson', reason: 'vs BUF Sun 12:00 · market Wed · settles Fri', chips: F.chip('g', '▲ Role') + F.chip('b', '▼ Matchup') + F.chip('h', 'Health Q'),
    trend: spark(gw, 12.7, { label: 'Wilson last five weeks and projection' }) + trendTxt(`L5 avg ${avg(gw).toFixed(1)} · out wk 9`),
    photo: still(HEAD['Garrett Wilson'], { h: 130 }) })}
${clip(c3, { label: 'Clip 03 · FLEX · call', title: 'Start Jam. Williams', reason: 'over Jakobi Meyers', chips: F.chip('g', '▲ 1.8') + `<span style="margin-left: 4px">${pips(3, 4)}</span>` + trendTxt('3 of 4 agree', T.sub),
    trend: `<span style="position: relative; display: inline-block; width: 78px; height: 24px"><span style="position: absolute; inset: 0">${spark(jm, 12.7, { color: T.muted, op: 0.8, label: 'Meyers last five weeks' })}</span><span style="position: absolute; inset: 0">${spark(jw, 12.1, { label: 'Jameson Williams last five weeks' })}</span></span>` + trendTxt(`L5 ${avg(jw).toFixed(1)} vs ${avg(jm).toFixed(1)}`),
    photo: still(HEAD['Jakobi Meyers'], { pos: 'left: 0; bottom: 0', w: 86, h: 80, style: 'filter: grayscale(1) brightness(0.95); opacity: 0.8' }) + still(HEAD['Jameson Williams'], { pos: 'right: -6px; bottom: 0', w: 104, h: 104 }),
    extra: callArrow })}
<div style="position: absolute; left: 22px; right: 22px; top: ${c3 + 152}px; display: flex; justify-content: space-between">${mono('▶ The board', { color: T.ink, w: 700 })}${mono('Tap a player')}</div>
${lineupPanel(c3 + 174)}
<div style="position: absolute; left: 22px; top: ${c3 + 486}px; display: flex; gap: 14px; align-items: center">
  <span style="display: flex; gap: 5px; align-items: center">${legendRing(T.chalk)}${mono('Set')}</span>
  <span style="display: flex; gap: 5px; align-items: center">${legendRing(C.green)}${mono('Start / strong')}</span>
  <span style="display: flex; gap: 5px; align-items: center">${legendRing(C.orange, true)}${mono('Heads-up')}</span>
</div>
${tabBar(0, { tint: 'rgba(24,24,26,0.55)' })}`;
  return { body: phoneH(inner, H), h: H };
}

// ---------- Matchup: chalk scoreboard on top, film tale of the tape ----------
function matchup() {
  const sq = (n) => `<img src="${blob(HEAD[n])}" alt="" style="width: 34px; height: 34px; border-radius: 8px; object-fit: ${/D\/ST/.test(n) ? 'contain' : 'cover'}; object-position: 50% 15%; background: #1C1C1F; flex-shrink: 0; display: block; ${/D\/ST/.test(n) ? 'padding: 4px; box-sizing: border-box' : ''}">`;
  const RH = 48, R0 = 352;
  const rows = ROWS.map(([slot, m, t]) => {
    const e = +(m[4] - t[4]).toFixed(1); const k = tier(e); const col = k === 'n' ? '#5A5A60' : { sg: C.green, g: C.green, b: C.red, sb: C.red }[k];
    const len = Math.min(1, Math.abs(e) / 12) * 150;
    return `<div style="position: relative; display: grid; grid-template-columns: minmax(0,1fr) 54px minmax(0,1fr); align-items: center; height: ${RH}px">
  <div style="display: flex; align-items: center; gap: 8px; min-width: 0">${sq(m[0])}<div style="display: flex; flex-direction: column; min-width: 0; flex-grow: 1"><span style="font-family: ${T.cond}; font-size: 18px; font-weight: 700; line-height: 1.05; text-transform: uppercase; white-space: nowrap">${m[1]}${m[5] ? ` <span style="padding: 0 4px; border-radius: 3px; background: rgba(255,159,10,0.16); color: ${C.orange}; font-size: 13px">${m[5]}</span>` : ''}</span><span style="font-family: ${T.cond}; font-size: 13px; font-weight: 500; color: ${T.muted}; white-space: nowrap">${m[3]}</span></div><span style="font-family: ${T.cond}; font-size: 22px; font-weight: 700; ${m[4] === 0 ? `color: ${T.muted}` : ''}">${m[4].toFixed(1)}</span></div>
  <div style="display: flex; flex-direction: column; align-items: center; gap: 2px"><span style="padding: 2px 0; width: 44px; text-align: center; border-radius: 5px; background: #1B1B1E; font-family: ${T.mono}; font-size: 10px; font-weight: 700; letter-spacing: 0.8px; color: ${T.sub}">${slot}</span><span style="font-family: ${T.cond}; font-size: 14px; font-weight: 700; color: ${k === 'n' ? T.muted : col}">${fmt(e)}</span></div>
  <div style="display: flex; align-items: center; gap: 8px; min-width: 0; flex-direction: row-reverse; text-align: right">${sq(t[0])}<div style="display: flex; flex-direction: column; min-width: 0; flex-grow: 1"><span style="font-family: ${T.cond}; font-size: 18px; font-weight: 700; line-height: 1.05; text-transform: uppercase; white-space: nowrap; color: ${T.sub}">${t[1]}</span><span style="font-family: ${T.cond}; font-size: 13px; font-weight: 500; color: ${T.muted}; white-space: nowrap">${t[3]}</span></div><span style="font-family: ${T.cond}; font-size: 22px; font-weight: 700; color: ${T.sub}">${t[4].toFixed(1)}</span></div>
  <span style="position: absolute; left: 0; right: 0; bottom: 0; height: 2px; background: rgba(255,255,255,0.05)"></span>
  <span style="position: absolute; bottom: 0; height: 2px; ${e >= 0 ? 'right: 50%' : 'left: 50%'}; width: ${len.toFixed(0)}px; background: ${col}"></span>
</div>`;
  }).join('');
  const teLoop = markerLoop(215, R0 + 5 * RH + 24, 206, 29, { size: 4.2, seed: 5, rot: -2.9, turns: 1.08 });
  // scoreboard on a chalkboard panel
  const w = 394, h = 158;
  const barMe = rLine(18, 118, 18 + (w - 36) * 0.59, 118, { seed: 3, roughness: 0.8 });
  const barThem = rLine(18 + (w - 36) * 0.59 + 6, 118, w - 18, 118, { seed: 4, roughness: 0.8 });
  const sb = `${chalkSvg(w, h, `${strokePaths(barMe, T.you, 5, chalkAttr(0.95))}${strokePaths(barThem, T.chalk, 5, chalkAttr(0.35))}`)}
<div style="position: absolute; left: 10px; top: 10px">${ringLogo('LT', 58, T.you, { seed: 2, w: 2.6 })}</div>
<div style="position: absolute; right: 10px; top: 10px">${ringLogo('BkB', 58, T.chalk, { seed: 6 })}</div>
<div style="position: absolute; left: 88px; right: 88px; top: 24px; display: grid; grid-template-columns: 1fr auto 1fr; align-items: baseline">
  <span style="font-family: ${T.cond}; font-size: 40px; font-weight: 800; line-height: 1; letter-spacing: -0.5px">138.3</span>
  <span style="font-family: ${T.hand}; font-size: 24px; font-weight: 700; color: ${T.chalkMuted}; padding: 0 4px">vs</span>
  <span style="font-family: ${T.cond}; font-size: 40px; font-weight: 800; line-height: 1; letter-spacing: -0.5px; color: ${T.sub}; text-align: right">131.8</span>
</div>
<div style="position: absolute; left: 90px; right: 90px; top: 70px; display: flex; justify-content: space-between">${mono('Proj', { size: 9.5 })}${mono('Wk 10 · Thu–Mon', { size: 9.5 })}</div>
<div style="position: absolute; left: 14px; top: 88px; font-family: ${T.hand}; font-size: 18px; font-weight: 700; color: #B3A9FF">you · 8-1</div>
<div style="position: absolute; right: 14px; top: 88px; font-family: ${T.hand}; font-size: 18px; font-weight: 700; color: ${T.chalkSub}">BkB · 3-6</div>
<div style="position: absolute; left: 18px; top: 128px; font-family: ${T.hand}; font-size: 20px; font-weight: 700; color: ${T.chalk}">59% to win</div>
<div style="position: absolute; right: 18px; top: 132px">${mono(`You lead ${ROWS.filter(([, m, t]) => m[4] > t[4]).length} of 10 slots`, { size: 9.5 })}</div>`;
  const inner = `${F.filmLayer()}
${topBar({ tint: T.tint })}
${segmented(1, 110, { tint: T.tint })}
${chalkPanel('left: 18px; top: 160px', w, h, sb, { yard: false })}
${mono('Tale of the tape', { style: `position: absolute; left: 22px; top: ${R0 - 22}px`, color: T.ink, w: 700 })}
<div style="position: absolute; right: 22px; top: ${R0 - 30}px; font-family: ${T.marker}; font-size: 17px; color: #FFFFFF; transform: rotate(-3deg)">TE bye = the swing</div>
<div style="position: absolute; left: 14px; right: 14px; top: ${R0}px">${rows}</div>
<svg aria-hidden="true" width="430" height="932" style="position: absolute; left: 0; top: 0; pointer-events: none">${ink(teLoop)}</svg>
${tabBar(0, { tint: 'rgba(24,24,26,0.55)' })}`;
  return { body: phoneH(inner, 932), h: 932 };
}

// ---------- manager sheets ----------
const live = load(path.join(S, 'look/project/Playbook-Live.dc.html'));
function mapStrip(state) {
  const c = new live.Component();
  c.props = { accent: '#8B7CFF' };
  if (state.focus) { c.renderVals()['n' + state.focus].pick(); flush(); }
  if (state.pair) { Object.assign(c.state, { pair: state.pair, focus: 0, meZoom: false, phase: 'open' }); }
  const v = Object.assign(c.renderVals(), { hits: [] });
  const a = live.markup.indexOf('  <div style="position: absolute; left: 0; top: 0; width: 430px; height: 932px; transform-origin');
  const b = live.markup.indexOf('  <div aria-hidden="true" style="position: absolute; top: 11px; left: 152px;');
  return { html: renderChunk(live.markup.slice(a, b), v).replace(/<button /g, '<span ').replace(/<\/button>/g, '</span>').replace(/ aria-label="[^"]*"/g, '').replace(/; transition: [^;"]*/g, ''), v, c };
}
const pidImg = (pid) => PB[String(pid)];
const M = LD.M;
const tradesOf = (id) => LD.T.filter((t) => t[1] === id || t[2] === id);
function partnerCounts(id) {
  const p = {}; tradesOf(id).forEach((t) => { const o = t[1] === id ? t[2] : t[1]; p[o] = (p[o] || 0) + 1; });
  return Object.keys(p).map(Number).sort((a, b) => p[b] - p[a] || a - b).map((o) => [o, p[o]]);
}
const ord = (n) => n + ((n % 10 === 1 && n !== 11) ? 'st' : (n % 10 === 2 && n !== 12) ? 'nd' : (n % 10 === 3 && n !== 13) ? 'rd' : 'th');

function sheetFrame({ title, strip, content, contentH, sheetTop = 186 }) {
  // eslint-disable-next-line no-param-reassign
  const H = Math.max(932, sheetTop + contentH);
  // the map strip brings its own #chalk/#grain; the sheet uses its own copies under mx- ids
  const mx = (s) => s.replace(/url\(#(chalk2?|grain|glow|stamp)\)/g, 'url(#mx-$1)').replace(/id="(chalk2?|grain|glow|stamp)"/g, 'id="mx-$1"');
  content = mx(content);
  const inner = `<svg aria-hidden="true" width="0" height="0" style="position: absolute"><defs>${mx(FILTERS)}</defs></svg>
${strip}
<section aria-label="${title}" style="position: absolute; left: 0; right: 0; top: ${sheetTop}px; height: ${H - sheetTop}px; z-index: 7; border-radius: 30px 30px 0 0; overflow: hidden; background: ${T.sheet}; box-shadow: 0 -10px 40px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.12)">
  <svg aria-hidden="true" width="430" height="${H - sheetTop}" style="position: absolute; left: 0; top: 0; pointer-events: none"><rect width="430" height="${H - sheetTop}" filter="url(#mx-grain)" opacity="0.09"></rect></svg>
  <div style="position: absolute; right: 16px; top: 16px; z-index: 3">${closeX({ tint: 'rgba(40,40,44,0.6)' })}</div>
  <div style="position: relative; padding: 20px 18px 40px">${content}</div>
</section>`;
  return { body: phoneH(inner, H, { bg: '#181B1D' }), h: H };
}
function sheetHeader(id, sub) {
  const g = M[id];
  return `<div style="display: flex; align-items: center; gap: 14px; padding-right: 48px">
  ${ringLogo(AB[id], 62, T.chalk, { seed: 3 })}
  <div style="display: flex; flex-direction: column; gap: 3px; min-width: 0">
    <span style="font-family: ${T.cond}; font-size: 38px; font-weight: 800; line-height: 0.9; text-transform: uppercase; letter-spacing: 0.2px">${g.team}</span>
    <span style="font-size: 15px; font-weight: 600; color: ${T.sub}">${g.mgr}</span>
    ${mono(sub, { size: 10 })}
  </div>
</div>`;
}
// draft habits drawn on the board: R1 pick photo, then rounds 1-8 as chalk circles; the habit position is filled
function draftHabits(team, hl, note, noteTop = 10) {
  const yrs = [['2025', DV[team].p25.slice(0, 8)], ['2026', DV[team].p26.slice(0, 8)]];
  const cell = (pos, i, yi) => {
    const on = pos === hl;
    const ring = rCircle(17, 17, 32, { seed: 20 + i + yi * 9, roughness: 1.2 });
    return `<span style="position: relative; width: 34px; height: 34px; display: flex; align-items: center; justify-content: center">${on ? `<span style="position: absolute; inset: 2px; border-radius: 50%; background: rgba(237,237,228,0.86)"></span>` : ''}<svg aria-hidden="true" width="34" height="34" style="position: absolute; left: 0; top: 0; overflow: visible">${strokePaths(ring, T.chalk, 1.5, chalkAttr(on ? 0.9 : 0.45))}</svg><span style="position: relative; font-family: ${T.hand}; font-size: 17px; font-weight: 700; color: ${on ? '#191C1E' : 'rgba(237,237,228,0.78)'}">${pos === 'D/ST' ? 'D' : pos}</span></span>`;
  };
  const row = ([yr, list], yi) => `<div style="display: grid; grid-template-columns: 50px repeat(8, 34px); align-items: center; column-gap: 7px">
  <span style="display: flex; flex-direction: column; align-items: center; gap: 0">${ringImg(pidImg(DR[yr][team][0].pid), 38, T.chalk, { seed: 7 + yi })}<span style="font-family: ${T.hand}; font-size: 15px; font-weight: 700; color: ${T.chalkMuted}; line-height: 1">’${yr.slice(2)}</span></span>
  ${list.map((p, i) => cell(p, i, yi)).join('')}
</div>`;
  return `<div style="display: flex; flex-direction: column; gap: 8px">
  <div style="display: grid; grid-template-columns: 50px repeat(8, 34px); column-gap: 7px; font-family: ${T.hand}; font-size: 16px; font-weight: 700; color: ${T.chalkMuted}; text-align: center"><span>R1 pick</span>${[1, 2, 3, 4, 5, 6, 7, 8].map((r) => `<span>R${r}</span>`).join('')}</div>
  ${yrs.map(row).join('')}
  <div style="position: relative; padding: ${noteTop + 14}px 0 0 96px">
    <svg aria-hidden="true" width="60" height="30" style="position: absolute; left: 62px; top: -2px; overflow: visible">${strokePaths(rPath('M34 30 C22 26 14 18 12 4', { seed: 4 }).concat([arrowHead(12, 2, -1.6, 7)]), T.chalk, 1.9, chalkAttr(0.75))}</svg>
    <span style="display: block; font-family: ${T.hand}; font-size: 22px; font-weight: 600; line-height: 1.12; color: ${T.chalk}">${note}</span>
  </div>
</div>`;
}
function tallies(id, n = 4) {
  return `<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 14px">${partnerCounts(id).slice(0, n).map(([o, c]) => {
    const you = o === 1, col = you ? T.you : T.chalk;
    const marks = []; for (let i = 0; i < Math.min(c, 4); i++) marks.push(...rLine(4 + i * 8, 4, 3 + i * 8, 24, { seed: o * 7 + i, roughness: 0.9 }));
    if (c >= 5) marks.push(...rLine(-2, 19, 34, 7, { seed: o + 40, roughness: 0.9 }));
    return `<div style="display: flex; align-items: center; gap: 10px">${logo(AB[o], 30, `box-shadow: 0 0 0 1.5px ${you ? T.you : 'rgba(237,237,228,0.55)'}`)}<span style="font-family: ${T.hand}; font-size: 20px; font-weight: 700; width: 40px; color: ${you ? '#B3A9FF' : T.chalk}">${you ? 'you' : AB[o]}</span><svg role="img" aria-label="${c} trades" width="40" height="28" style="overflow: visible">${strokePaths(marks, col, 2.1, chalkAttr(0.9))}</svg></div>`;
  }).join('')}</div>`;
}
function firstFive(team, size = 58) {
  const t = DV[team];
  return `<div style="display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px">${t.top.map((x) => {
    const gone = x.nowId !== Number(team);
    const badge = gone ? `<span style="position: absolute; right: -6px; bottom: -4px; border-radius: 13px; box-shadow: 0 0 0 2.5px ${T.sheet}; display: flex">${x.nowId ? logo(AB[x.nowId], 24) : ''}</span>` : '';
    const sub = 'R' + x.rd + (!gone ? ' · kept' : x.nowId === 1 ? ' → you' : ' → ' + AB[x.nowId]);
    return `<div style="display: flex; flex-direction: column; align-items: center; gap: 2px; min-width: 0">
    <span style="position: relative; width: ${size}px; height: ${size}px; margin-bottom: 4px"><img src="${blob(pidImg(x.pid))}" alt="" style="width: ${size}px; height: ${size}px; border-radius: 10px; object-fit: cover; object-position: 50% 12%; background: #1C1C1F; display: block; ${gone ? 'filter: grayscale(0.5) brightness(0.85)' : ''}">${badge}</span>
    <span style="max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: ${T.cond}; font-size: 16px; font-weight: 700; text-transform: uppercase">${x.last}</span>
    ${mono(sub, { size: 9.5, color: gone && x.nowId === 1 ? '#B3A9FF' : T.muted, style: 'white-space: nowrap; letter-spacing: 0.6px' })}
  </div>`;
  }).join('')}</div>`;
}
const secLabel = (l, r = '') => `<div style="display: flex; justify-content: space-between; align-items: baseline">${mono(l, { color: T.ink, w: 700 })}${r ? mono(r) : ''}</div>`;
function suitorClip(o = {}) {
  const loop = markerLoop(330, 52, 50, 44, { size: 4, seed: 8, rot: -2.4 });
  return `<div style="position: relative; height: 112px; border-radius: 12px; background: ${T.panel}; border: 1px solid rgba(255,255,255,0.07); overflow: hidden">
  <img src="${blob(HEAD['Jakobi Meyers'])}" alt="" style="position: absolute; right: 18px; bottom: 0; width: 120px; height: 104px; object-fit: cover; object-position: 50% 15%">
  <div style="position: absolute; right: 0; top: 0; width: 200px; height: 112px; background: linear-gradient(90deg, ${T.panel} 0%, rgba(19,19,21,0.55) 40%, rgba(19,19,21,0) 75%)"></div>
  <div style="position: absolute; left: 14px; top: 11px; right: 130px; display: flex; flex-direction: column; gap: 3px">
    ${mono(o.label || 'Suitor · week 10')}
    <span style="font-family: ${T.cond}; font-size: 25px; font-weight: 700; line-height: 1; text-transform: uppercase; white-space: nowrap">${o.title || 'Thin at WR and QB'}</span>
    <span style="font-size: 12.5px; color: ${T.sub}">${o.reason || 'Your Meyers, Lawrence or Stroud would fit'}</span>
  </div>
  <div style="position: absolute; left: 14px; bottom: 10px; display: flex; align-items: center; gap: 6px">
    <span style="display: flex">${['Lawrence', 'Stroud'].map((n, i) => `<img src="${blob(EXTRA[n])}" alt="" style="width: 26px; height: 26px; border-radius: 13px; object-fit: cover; object-position: 50% 12%; background: #23262A; box-shadow: 0 0 0 2px ${T.panel}; ${i ? 'margin-left: -8px;' : ''}">`).join('')}</span>
    ${mono('+ 2 QBs on your bench', { size: 9.5 })}
  </div>
  <svg aria-hidden="true" width="394" height="112" style="position: absolute; left: 0; top: 0; pointer-events: none">${ink(loop)}</svg>
  <div style="position: absolute; left: 216px; top: 8px; font-family: ${T.marker}; font-size: 15px; color: #FFFFFF; transform: rotate(-6deg)">your guy</div>
</div>`;
}

// V1 · Scouting file: identity, then the board (notes + draft habits + partners), then their top picks, then what they need from you
function sheetScout(id, cfg) {
  const strip = mapStrip({ focus: id }).html;
  const content = `<div style="display: flex; flex-direction: column; gap: 18px">
  ${sheetHeader(id, cfg.sub)}
  <div style="position: relative; height: ${cfg.boardH}px">${chalkPanel('left: -4px; top: 0', 402, cfg.boardH, `<div style="position: absolute; left: 16px; right: 14px; top: 14px; display: flex; flex-direction: column; gap: 14px">
    <div style="display: flex; flex-direction: column; gap: 6px">${chalkHead('Scouting notes')}${cfg.notes.map(chalkNote).join('')}</div>
    <div style="display: flex; flex-direction: column; gap: 8px">${chalkHead('Draft habits')}${draftHabits(String(id), cfg.hl, cfg.habitNote)}</div>
    <div style="display: flex; flex-direction: column; gap: 8px">${chalkHead(cfg.partnersTitle || 'Favorite partners · 2026', { w: 230 })}${tallies(id)}</div>
  </div>`, { yard: false })}</div>
  <div style="display: flex; flex-direction: column; gap: 12px">${secLabel('First five picks · 2026', cfg.fiveNote)}${firstFive(String(id))}</div>
  ${cfg.suitor === false ? '' : `<div style="display: flex; flex-direction: column; gap: 10px">${secLabel('What they need from you')}${suitorClip(cfg.suitor || {})}</div>`}
</div>`;
  return sheetFrame({ title: 'Manager', strip, content, contentH: cfg.contentH });
}

// V2 · Clips: the same facts as clips you can open, with their season as a tape
function seasonTape(abbrev, w = 394) {
  const res = RES[abbrev]; const n = 17, sw = w / n, mid = 34, max = 58.3, hmax = 22;
  const bars = res.map(([wk, opp, m]) => {
    const h = Math.max(3, (Math.abs(m) / max) * hmax), x = (wk - 1) * sw + 4, col = m > 0 ? C.green : C.red;
    const you = opp === 'LT';
    return `<rect x="${x.toFixed(1)}" y="${(m > 0 ? mid - h : mid).toFixed(1)}" width="${(sw - 8).toFixed(1)}" height="${h.toFixed(1)}" rx="1.5" fill="${col}" ${you ? `stroke="${T.you}" stroke-width="2"` : ''}></rect>`;
  }).join('');
  const ticks = Array.from({ length: n }, (_, i) => `<text x="${(i * sw + sw / 2).toFixed(1)}" y="70" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="8.5" fill="${i > 13 ? '#5A5A60' : T.muted}">${i < 14 ? i + 1 : 'P' + (i - 13)}</text>`).join('');
  return `<svg role="img" aria-label="${abbrev} 2026 weekly results" width="${w}" height="76" style="display: block; overflow: visible"><line x1="0" y1="${mid}" x2="${w}" y2="${mid}" stroke="${T.line}"></line><rect x="${14 * sw}" y="10" width="${3 * sw}" height="46" fill="rgba(255,255,255,0.03)"></rect>${bars}${ticks}</svg>`;
}
function sheetClips() {
  const id = 5;
  const strip = mapStrip({ focus: id }).html;
  const pc = partnerCounts(id);
  const weeksActive = new Set(tradesOf(id).map((t) => t[0])).size;
  const logosStack = `<div style="position: absolute; right: 12px; top: 18px; display: grid; grid-template-columns: repeat(2, 40px); gap: 6px">${pc.slice(0, 4).map(([o, c]) => `<span style="position: relative">${logo(AB[o], 40, o === 1 ? `box-shadow: 0 0 0 2px ${T.you}` : '')}<span style="position: absolute; right: -4px; bottom: -4px; min-width: 18px; height: 18px; border-radius: 9px; background: ${T.ink}; color: #111; font-family: ${T.cond}; font-size: 13px; font-weight: 800; display: flex; align-items: center; justify-content: center">${c}</span></span>`).join('')}</div>`;
  const lamb = DV['5'].top[0];
  const card = (o) => `<div style="position: relative; height: ${o.h || 112}px; border-radius: 12px; background: ${T.panel}; border: 1px solid rgba(255,255,255,0.07); overflow: hidden">
  ${o.right || ''}
  <div style="position: absolute; left: 14px; top: 11px; right: ${o.rightW || 130}px; display: flex; flex-direction: column; gap: 3px">${mono(o.label)}<span style="font-family: ${T.cond}; font-size: 25px; font-weight: 700; line-height: 1; text-transform: uppercase; white-space: nowrap">${o.title}</span><span style="font-size: 12.5px; color: ${T.sub}; line-height: 1.3">${o.reason}</span></div>
  ${o.bottom ? `<div style="position: absolute; left: 14px; bottom: 10px; display: flex; gap: 6px; align-items: center">${o.bottom}</div>` : ''}
  ${o.body || ''}
</div>`;
  const draftOpen = `<div style="position: absolute; left: 0; right: 0; top: 96px; bottom: 0">${chalkPanel('left: 8px; top: 0', 376, 264, `<div style="position: absolute; left: 10px; top: 12px">${draftHabits('5', 'WR', 'WR, WR in rounds 1–2 both years. No QB before round 4.', 2).replace(/grid-template-columns: 50px repeat\(8, 34px\); (align-items: center; )?column-gap: 7px/g, (m) => m.replace('50px', '46px').replace('column-gap: 7px', 'column-gap: 4px'))}</div>`, { yard: false })}</div>`;
  const content = `<div style="display: flex; flex-direction: column; gap: 14px">
  ${sheetHeader(id, '3-6 · 8th · won 2025')}
  <div style="display: flex; flex-direction: column; gap: 4px">${secLabel('Season · 3–6', 'Last 5 · W L L L L')}${seasonTape('HUZI')}</div>
  <div style="display: flex; justify-content: space-between">${mono('▶ 4 clips on Huzzi', { color: T.ink, w: 700 })}${mono('tap to open')}</div>
  ${card({ label: 'Clip 01 · Trading', title: '21 deals, most in league', reason: `Traded in ${weeksActive} of 9 weeks. 18 deals in 2025.`, right: logosStack, rightW: 110, bottom: mono('Top partners · 2026', { size: 9.5 }) })}
  ${card({ label: 'Clip 02 · Draft · open', title: 'WR early, QB late', reason: 'First five 2026 picks: all traded.', h: 372,
    right: `<img src="${blob(pidImg(lamb.pid))}" alt="" style="position: absolute; right: 0; top: 0; width: 140px; height: 96px; object-fit: cover; object-position: 50% 15%"><div style="position: absolute; right: 0; top: 0; width: 140px; height: 96px; background: linear-gradient(90deg, ${T.panel} 0%, rgba(19,19,21,0) 60%)"></div>`, body: draftOpen })}
  ${card({ label: 'Clip 03 · You', title: '1–1, 7 trades together', reason: '’25 lost by 11.5 · ’26 won by 22.8', right: `<div style="position: absolute; right: 14px; top: 26px; display: flex; align-items: center; gap: 6px">${logo('LT', 44, `box-shadow: 0 0 0 2px ${T.you}`)}<span style="font-family: ${T.hand}; font-size: 20px; color: ${T.muted}">vs</span>${logo('HUZI', 44)}</div>`, rightW: 132, bottom: mono('5 trades in 2025 · 2 in 2026 · 23 offers withdrawn', { size: 9.5 }) })}
  <div style="display: flex; flex-direction: column; gap: 10px">${suitorClip({ label: 'Clip 04 · Suitor · week 10' })}</div>
  <div style="display: flex; flex-direction: column; gap: 12px; margin-top: 4px">${secLabel('First five picks · 2026', 'All five traded away')}${firstFive('5')}</div>
</div>`;
  return sheetFrame({ title: 'Manager', strip, content, contentH: 1190 });
}

// short sheet test: a pair with one trade, at 4/5 and sized to content
function pairSheet(fit) {
  let strip = mapStrip({ pair: '8-9' }).html;
  if (fit) {
    // refit the camera to the taller strip of map above a short sheet (same rule as the prototype, y 52 to sheet top - 6)
    const P = LD.P, r = 30, ids = [8, 9], top = 932 - 320;
    const x0 = Math.min(...ids.map((i) => P[i][0] - r)), x1 = Math.max(...ids.map((i) => P[i][0] + r));
    const y0 = Math.min(...ids.map((i) => P[i][1] - r)), y1 = Math.max(...ids.map((i) => P[i][1] + r + 24));
    const z = Math.max(0.3, Math.min(1.6, 380 / (x1 - x0), (top - 58) / (y1 - y0)));
    const cam = `translate(${(215 - z * (x0 + x1) / 2).toFixed(1)}px, ${((52 + top - 6) / 2 - z * (y0 + y1) / 2).toFixed(1)}px) scale(${z.toFixed(3)})`;
    const n0 = strip.length;
    strip = strip.replace(/translate\([-\d.]+px, [-\d.]+px\) scale\([\d.]+\)/, cam);
    if (strip.length === n0 && !strip.includes(cam)) throw new Error('camera not found');
  }
  const side = (abbrev, got, imgs) => `<div style="display: flex; flex-direction: column; gap: 8px; min-width: 0">
    <div style="display: flex; align-items: center; gap: 8px">${logo(abbrev, 28)}${mono(abbrev + ' got', { color: T.ink, w: 700 })}</div>
    <div style="display: flex; align-items: center; gap: 10px">${imgs}<span style="font-family: ${T.cond}; font-size: 22px; font-weight: 700; text-transform: uppercase; line-height: 1">${got}</span></div>
  </div>`;
  const pimg = (id) => `<img src="${blob(id)}" alt="" style="width: 54px; height: 54px; border-radius: 10px; object-fit: cover; object-position: 50% 15%; background: #1C1C1F; flex-shrink: 0">`;
  const swap = freehand(quadPts(196, 30, 215, 4, 236, 28, 14, 0.3, 4), { size: 3.4, taperStart: 3, taperEnd: 2 });
  const content = `<div style="display: flex; flex-direction: column; gap: 16px">
  <div style="display: flex; align-items: center; gap: 10px; padding-right: 48px">${logo('DDT', 40)}<span style="font-family: ${T.hand}; font-size: 22px; color: ${T.muted}">⇄</span>${logo('BkB', 40)}<div style="display: flex; flex-direction: column; margin-left: 4px"><span style="font-family: ${T.cond}; font-size: 28px; font-weight: 800; line-height: 1; text-transform: uppercase">DDT ⇄ BkB</span>${mono('1 trade · 2026', { size: 10 })}</div></div>
  <div style="position: relative; border-radius: 12px; background: ${T.panel}; border: 1px solid rgba(255,255,255,0.07); padding: 12px 14px 14px; display: flex; flex-direction: column; gap: 12px">
    ${mono('Week 3', { color: T.sub })}
    <div style="display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px">${side('DDT', 'Jeanty', pimg(EXTRA.Jeanty))}${side('BkB', 'Henry', pimg(HEAD['Derrick Henry']))}</div>
  </div>
  ${mono('Their only trade with each other this season.', { size: 9.5, style: 'text-transform: none; letter-spacing: 0.3px' })}
</div>`;
  const top = fit ? 932 - 320 : 186;
  return sheetFrame({ title: 'Trades between two managers', strip, content, contentH: 932 - top, sheetTop: top });
}

// ---------- kit ----------
function kit() {
  const H = 2660;
  const sec = (title, body) => `<section style="display: flex; flex-direction: column; gap: 10px"><h3 style="margin: 0">${mono(title, { color: T.sub, w: 700, size: 11 })}</h3>${body}</section>`;
  const sw = (n, bg, note, o = {}) => `<div style="display: flex; flex-direction: column; gap: 4px"><span style="height: 40px; border-radius: 6px; background: ${bg}; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.14)"></span><span style="font-size: 12px; font-weight: 600">${n}</span><span style="font-family: ${T.mono}; font-size: 10px; color: ${T.muted}">${note}</span></div>`;
  const loop = markerLoop(60, 28, 52, 22, { size: 4, seed: 3, rot: -2.7 });
  const chalkArrow = strokePaths(rPath('M20 30 Q70 4 130 24', { seed: 3 }).concat([arrowHead(132, 25, 0.35, 8)]), T.chalk, 2, chalkAttr(0.85));
  const jw = last5('Jameson Williams');
  const tick = (name, short, pos, proj, chg) => `<div style="display: grid; grid-template-columns: 40px minmax(0,1fr) 84px 54px; gap: 10px; align-items: center; padding: 8px 10px 8px 8px; border-radius: 10px; background: ${T.panel}; border: 1px solid rgba(255,255,255,0.07)">
  <img src="${blob(HEAD[name])}" alt="" style="width: 40px; height: 40px; border-radius: 8px; object-fit: cover; object-position: 50% 15%; background: #1C1C1F">
  <span style="display: flex; flex-direction: column; min-width: 0"><span style="font-family: ${T.cond}; font-size: 19px; font-weight: 700; text-transform: uppercase; line-height: 1; white-space: nowrap">${short}</span>${mono(pos, { size: 9.5 })}</span>
  ${spark(last5(name), proj, { w: 80 })}
  <span style="display: flex; flex-direction: column; align-items: flex-end"><span style="font-family: ${T.cond}; font-size: 22px; font-weight: 700; line-height: 1">${proj.toFixed(1)}</span><span style="font-family: ${T.cond}; font-size: 13px; font-weight: 700; color: ${chg > 0 ? C.green : chg < 0 ? C.red : T.muted}">${chg > 0 ? '▲' : '▼'} ${Math.abs(chg).toFixed(1)}</span></span>
</div>`;
  const ch = (n) => +(n).toFixed(1);
  const wAvg = avg(last5('Kenneth Walker III')), jAvg = avg(jw);
  const inner = `${filmLayerH(H)}
<div style="position: relative; padding: 36px 22px 30px; display: flex; flex-direction: column; gap: 24px">
  <header style="display: flex; flex-direction: column; gap: 8px"><h1 style="margin: 0; font-family: ${T.cond}; font-size: 52px; font-weight: 800; line-height: 0.95; text-transform: uppercase">Film Room<br><span style="color: ${T.sub}">with chalk</span></h1><p style="margin: 0; font-size: 14.5px; line-height: 1.4; color: ${T.sub}">The app is game film: near-black, grain, condensed broadcast type, clips to review, a season you scrub like a tape. The coach's chalkboard hangs on the film-room wall, so the lineup, the scoreboard, draft habits and the league map are drawn in chalk. The white marker circles the one thing that decides a screen.</p></header>
  ${sec('Three inks · the rule that keeps it from getting busy', `<div style="display: flex; flex-direction: column; gap: 10px">
    <div style="display: grid; grid-template-columns: 120px minmax(0,1fr); gap: 12px; align-items: center"><span style="font-family: ${T.cond}; font-size: 30px; font-weight: 800; line-height: 1">138.3</span><span style="font-size: 13px; line-height: 1.35; color: ${T.sub}"><b style="color: ${T.ink}">Type</b> for every number, name and label. Condensed for headlines and numbers, mono for labels.</span></div>
    <div style="position: relative; display: grid; grid-template-columns: 120px minmax(0,1fr); gap: 12px; align-items: center"><span style="position: relative; height: 56px">${chalkPanel('left: 0; top: 0', 120, 56, `${chalkSvg(120, 56, chalkArrow, 'left: -8px; top: 14px')}<span style="position: absolute; left: 12px; top: 2px; font-family: ${T.hand}; font-size: 19px; font-weight: 700; color: ${T.chalk}">WR, WR</span>`, { yard: false })}</span><span style="font-size: 13px; line-height: 1.35; color: ${T.sub}"><b style="color: ${T.ink}">Chalk</b> explains: plays, formations, arrows between things, tallies, habits. It lives only on chalkboard panels and the map.</span></div>
    <div style="display: grid; grid-template-columns: 120px minmax(0,1fr); gap: 12px; align-items: center"><svg role="img" aria-label="Marker loop" width="120" height="56" style="overflow: visible"><text x="60" y="38" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="30" font-weight="800" fill="${T.ink}">+6.5</text>${ink(loop)}</svg><span style="font-size: 13px; line-height: 1.35; color: ${T.sub}"><b style="color: ${T.ink}">Marker</b> points: one or two marks per screen on the thing that decides it, plus five words at most. It lives only on film.</span></div>
  </div>`)}
  ${sec('Surfaces', `<div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px 8px">${sw('Film', T.bg, '#0A0A0B + grain')}${sw('Panel', T.panel, '#131315')}${sw('Sheet', T.sheet, '#0F0F11')}${sw('Board', 'radial-gradient(110% 90% at 30% 15%, #283032 0%, #1C2123 65%)', 'slate + chalk')}</div>`)}
  ${sec('Color', `<div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px 8px">${sw('Good', C.green, '#30D158')}${sw('Bad', C.red, '#FF5468')}${sw('Heads-up', C.orange, '#FF9F0A')}${sw('You', T.you, '#8B7CFF')}${sw('Ink', T.ink, '#F2F2F0')}${sw('Muted', T.muted, '#8A8A90')}${sw('Chalk', T.chalk, '#EDEDE4')}${sw('Marker', '#FFFFFF', '#FFF + glow')}</div>`)}
  ${sec('Type', `<div style="display: flex; flex-direction: column; gap: 8px">
    <div style="display: flex; align-items: baseline; gap: 12px"><span style="font-family: ${T.cond}; font-size: 64px; font-weight: 800; line-height: 0.9">+6.5</span><span style="font-size: 12px; color: ${T.muted}">SF Pro Condensed (Barlow here)</span></div>
    <div>${mono('Clip 02 · WR · no call', { color: T.sub })} <span style="font-size: 12px; color: ${T.muted}">SF Mono (JetBrains here)</span></div>
    <div style="display: flex; align-items: baseline; gap: 12px"><span style="font-family: ${T.hand}; font-size: 24px; font-weight: 700; color: ${T.chalk}">7 of 10 set</span><span style="font-size: 12px; color: ${T.muted}">Caveat · chalk only</span></div>
    <div style="display: flex; align-items: baseline; gap: 12px"><span style="font-family: ${T.marker}; font-size: 20px">even with no TE</span><span style="font-size: 12px; color: ${T.muted}">Permanent Marker · marker only</span></div>
  </div>`)}
  ${sec('Signals · on film, and in chalk on the board', `<div style="display: flex; flex-wrap: wrap; gap: 8px; align-items: center">${[['sg', '▲ 7.9'], ['g', '▲ 1.9'], ['n', '● 0.5'], ['b', '▼ 3.0'], ['sb', '▼ 9.6'], ['h', 'BYE']].map(([k, l]) => F.chip(k, l)).join('')}</div>
  <div style="position: relative; height: 70px">${chalkPanel('left: 0; top: 0', 386, 70, `<div style="position: absolute; left: 12px; top: 6px; display: flex; gap: 14px; align-items: center">${B.ringed('Josh Allen', 36, 'sg')}${B.ringed('Jameson Williams', 36, 'g')}${B.ringed('Zay Flowers', 36, 'n')}${B.ringed('Garrett Wilson', 36, 'h')}${B.ringed('Colston Loveland', 36, 'h', { dim: true, dash: true })}</div>`, { yard: false })}</div>`)}
  ${sec('Calls · like an analyst call, with conviction', `<div style="display: flex; flex-direction: column; gap: 8px">
    <div style="display: flex; align-items: center; gap: 10px">${F.chip('sg', 'Start')}${pips(4, 4)}${mono('4 of 4 agree', { color: T.sub })}</div>
    <div style="display: flex; align-items: center; gap: 10px">${F.chip('g', '▲ 1.8')}${pips(3, 4)}${mono('3 of 4 agree', { color: T.sub })}</div>
    <div style="display: flex; align-items: center; gap: 10px">${F.chip('n', 'No call')}${pips(2, 4, T.muted)}${mono('split · names what settles it', { color: T.sub })}</div>
  </div>`)}
  ${sec('Ticker row · Roster tab and player lists', `<div style="display: flex; flex-direction: column; gap: 6px">${tick('Kenneth Walker III', 'Walker III', 'RB · KC · @ATL', 26.1, ch(26.1 - wAvg))}${tick('Jameson Williams', 'Jameson W.', 'WR · DET · @NE', 12.1, ch(12.1 - jAvg))}</div>
  <span style="font-size: 12.5px; color: ${T.muted}; line-height: 1.35">Line: last five weeks (real). Dashed: this week's projection. ▲▼: projection against his five-week average. Hollow dot: bye or out.</span>`)}
  ${sec('Clip · a call or a heads-up', `<div style="position: relative; height: 130px; margin: 0 -18px">${clip(0, { label: 'Clip 03 · FLEX · call', title: 'Start Jam. Williams', reason: 'over Jakobi Meyers', chips: F.chip('g', '▲ 1.8') + `<span style="margin-left: 4px">${pips(3, 4)}</span>`, trend: spark(jw, 12.1) + `<span style="font-family: ${T.mono}; font-size: 10px; color: ${T.muted}">L5 avg ${jAvg.toFixed(1)}</span>`, photo: still(HEAD['Jameson Williams'], { pos: 'right: -6px; bottom: 0', w: 104, h: 104 }) })}</div>`)}
  ${sec('Season tape', `<div style="margin: 0 -4px">${seasonTape('LT', 394)}</div>`)}
  ${sec('Sheet · no grabber, X top right, about 4/5 tall', `<div style="position: relative; height: 120px; border-radius: 30px 30px 0 0; background: ${T.sheet}; box-shadow: inset 0 1px 0 rgba(255,255,255,0.12); padding: 16px 16px 0; overflow: hidden">
    <div style="position: absolute; right: 14px; top: 14px">${closeX({ tint: 'rgba(40,40,44,0.6)' })}</div>
    ${sheetHeader(5, '3-6 · 8th · won 2025')}
  </div>
  <span style="font-size: 12.5px; color: ${T.muted}; line-height: 1.35">Short sheets: page 7 shows a one-trade pair at 4/5 and sized to its content, side by side.</span>`)}
  ${sec('Motion', `<ul style="margin: 0; padding-left: 16px; display: flex; flex-direction: column; gap: 5px; font-size: 13px; line-height: 1.35; color: ${T.sub}"><li>Marker strokes draw on like a pen (about 0.4 s), after the screen settles.</li><li>Chalk appears with a short dust fade; it never animates on its own.</li><li>Weeks scrub like a tape: hard cuts, not fades. Clips open in place.</li><li>While a sheet is open, the top switchers fade out (decided).</li></ul>`)}
  ${sec('In SwiftUI', `<ul style="margin: 0; padding-left: 16px; display: flex; flex-direction: column; gap: 5px; font-size: 13px; line-height: 1.35; color: ${T.sub}"><li>Chrome is native Liquid Glass: tab bar, switchers, Button(role: .close).</li><li>Type: SF Pro Condensed via font width, SF Mono. Bundled: a chalk hand and a marker face.</li><li>Marker: small Swift port of perfect-freehand, drawn with a trimmed path.</li><li>Chalk: RoughSwift (or a port of the few Rough.js shapes) plus a grain shader (Inferno-style).</li><li>Sparklines and the season tape: Swift Charts.</li></ul>`)}
</div>`;
  return { body: `<div style="width: 430px; height: ${H}px; position: relative; overflow: hidden; background: ${T.bg}; color: ${T.ink}; font-family: -apple-system, system-ui, 'SF Pro Text', sans-serif; font-variant-numeric: tabular-nums">${inner}</div>`, h: H };
}

// ---------- boards ----------
function boards() {
  const huzi = {
    sub: '3-6 · 8th · won 2025',
    notes: [`Traded in ${new Set(tradesOf(5).map((t) => t[0])).size} of 9 weeks. ${tradesOf(5).length} deals, most in the league.`, 'Won the whole thing in 2025.', 'You: 1–1 head to head, 7 trades together.'],
    hl: 'WR', habitNote: 'WR, WR in rounds 1–2 both years. No QB before round 4.', fiveNote: 'All five traded away', boardH: 618, contentH: 1076,
  };
  const winTrades = tradesOf(10);
  const win = {
    sub: '3-6 · 6th',
    notes: ['You’re 6–0 against them, by 37 a game.', `${winTrades.length} trades this season, one with you: Javonte Williams, week 2.`, 'Kept 9 of 17 picks. Their top three are still there.'],
    hl: 'RB', habitNote: 'RB heavy: 3 of their first 5 picks in 2025, 4 in 2026. QB waits until round 8 or later.', fiveNote: '4 of 5 kept', boardH: 666, contentH: 966,
    partnersTitle: 'Partners · 2026', suitor: false,
  };
  return [
    { file: 'Mix-Week.dc.html', title: 'Film Room + chalk · This Week', ...thisWeek() },
    { file: 'Mix-Matchup.dc.html', title: 'Film Room + chalk · Matchup', ...matchup() },
    { file: 'Mix-Kit.dc.html', title: 'Film Room + chalk · Kit', ...kit() },
    { file: 'Mix-Sheet-Scout.dc.html', title: 'Manager sheet · Scouting file (Huzzi)', ...sheetScout(5, huzi) },
    { file: 'Mix-Sheet-Clips.dc.html', title: 'Manager sheet · Clips (Huzzi)', ...sheetClips() },
    { file: 'Mix-Sheet-Quiet.dc.html', title: 'Manager sheet · Scouting file (Winner)', ...sheetScout(10, win) },
    { file: 'Mix-Pair-Tall.dc.html', title: 'Short sheet · 4/5', ...pairSheet(false) },
    { file: 'Mix-Pair-Fit.dc.html', title: 'Short sheet · sized to content', ...pairSheet(true) },
  ].map((b) => ({ ...b, families, w: 430 }));
}

module.exports = { boards, last5, avg, spark, T, families, mono, phoneH, chalkPanel, chalkSvg, chalkAttr, chalkHead, chalkNote, ringLogo, ringImg, pips, secLabel, sheetFrame, mapStrip, live, LD, AB, EXTRA, PB, ink, still, clip, seasonTape };
