// C · Film Room — game film and broadcast: condensed type, score bugs, a season scrubber, telestrator marks.
const K = require('./core');
const { ROWS, SEASON, tier, fmt, C, head, logo, phone, topBar, segmented, tabBar, freehand, quadPts, markerLoop, arrowHead, FILTERS, blob, HEAD } = K;

const T = {
  bg: '#0A0A0B', ink: '#F2F2F0', sub: '#C9C9CC', muted: '#8A8A90', line: 'rgba(255,255,255,0.10)', panel: '#131315',
  cond: "'Barlow Condensed', 'SF Pro Condensed', 'Arial Narrow', sans-serif",
  mono: "'JetBrains Mono', ui-monospace, 'SF Mono', Menlo, monospace",
  marker: "'Permanent Marker', 'Marker Felt', cursive",
  tint: 'rgba(22,22,24,0.55)', you: '#8B7CFF',
};
const families = ['Barlow+Condensed:wght@500;600;700;800', 'JetBrains+Mono:wght@500;700', 'Permanent+Marker'];
const mono = (t, o = {}) => `<span style="font-family: ${T.mono}; font-size: ${o.size || 10.5}px; font-weight: ${o.w || 500}; letter-spacing: 1.2px; text-transform: uppercase; color: ${o.color || T.muted}; ${o.style || ''}">${t}</span>`;
const COL = { sg: C.green, g: C.green, n: T.muted, b: C.red, sb: C.red, h: C.orange };
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };

function chip(kind, label, o = {}) {
  const col = COL[kind];
  const s = kind === 'sg' || kind === 'sb' ? `background: ${col}; color: ${kind === 'sg' ? '#04210E' : '#2B0309'}`
    : kind === 'n' ? `background: rgba(255,255,255,0.06); color: ${T.muted}; box-shadow: inset 3px 0 0 rgba(255,255,255,0.25)`
    : `background: ${rgba(col, 0.13)}; color: ${col}; box-shadow: inset 3px 0 0 ${col}`;
  return `<span style="display: inline-flex; align-items: center; height: 22px; padding: 0 8px 0 ${kind === 'sg' || kind === 'sb' ? 8 : 10}px; border-radius: 4px; font-family: ${T.cond}; font-size: 15px; font-weight: 700; letter-spacing: 0.4px; text-transform: uppercase; white-space: nowrap; ${s}; ${o.style || ''}">${label}</span>`;
}

function filmLayer() {
  return `<svg aria-hidden="true" width="430" height="932" style="position: absolute; left: 0; top: 0; pointer-events: none"><defs>${FILTERS}</defs><rect width="430" height="932" filter="url(#grain)" opacity="0.10"></rect></svg>
<div aria-hidden="true" style="position: absolute; inset: 0; background: radial-gradient(120% 80% at 50% 40%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%); pointer-events: none"></div>`;
}
const ink = (d, color = '#FFFFFF', op = 0.95) => `<path d="${d}" fill="${color}" opacity="${op}" filter="url(#glow)"></path>`;

function scrubber(top) {
  const x0 = 22, w = 386, n = 17, sw = w / n, mid = top + 34, max = 58.3, hmax = 24;
  const bars = SEASON.map(([wk, opp, m]) => {
    const h = Math.max(3, (Math.abs(m) / max) * hmax), x = x0 + (wk - 1) * sw + 4, col = m > 0 ? (m < 7 ? rgba(C.green, 0.55) : C.green) : C.red;
    return `<rect x="${x.toFixed(1)}" y="${(m > 0 ? mid - h : mid).toFixed(1)}" width="${(sw - 8).toFixed(1)}" height="${h.toFixed(1)}" rx="1.5" fill="${col}"></rect>`;
  }).join('');
  const px = x0 + 9 * sw + 4, ph = (6.5 / max) * hmax;
  const proj = `<rect x="${px.toFixed(1)}" y="${(mid - ph).toFixed(1)}" width="${(sw - 8).toFixed(1)}" height="${ph.toFixed(1)}" rx="1.5" fill="none" stroke="${C.green}" stroke-width="1.2" stroke-dasharray="2 2"></rect>`;
  const ticks = Array.from({ length: n }, (_, i) => `<text x="${(x0 + i * sw + sw / 2).toFixed(1)}" y="${top + 72}" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="8.5" fill="${i === 9 ? T.ink : i > 13 ? '#5A5A60' : T.muted}">${i < 14 ? i + 1 : 'P' + (i - 13)}</text>`).join('');
  const head = x0 + 9 * sw + sw / 2;
  return `${mono('Season · 8–1', { style: `position: absolute; left: 22px; top: ${top - 4}px` })}${mono('Week 10 · Nov 12–16', { color: T.ink, style: `position: absolute; right: 22px; top: ${top - 4}px` })}
<svg aria-hidden="true" width="430" height="${top + 80}" style="position: absolute; left: 0; top: 0; pointer-events: none">
  <line x1="${x0}" y1="${mid}" x2="${x0 + w}" y2="${mid}" stroke="${T.line}" stroke-width="1"></line>
  <rect x="${x0 + 14 * sw}" y="${top + 12}" width="${3 * sw}" height="46" fill="rgba(255,255,255,0.03)"></rect>
  ${bars}${proj}
  <line x1="${head}" y1="${top + 10}" x2="${head}" y2="${top + 60}" stroke="${T.ink}" stroke-width="1.5"></line>
  <path d="M${head - 5} ${top + 8} L${head + 5} ${top + 8} L${head} ${top + 14} Z" fill="${T.ink}"></path>
  ${ticks}
</svg>`;
}

function clip(top, label, title, reason, chips, photo, o = {}) {
  return `<div style="position: absolute; left: 18px; right: 18px; top: ${top}px; height: 108px; border-radius: 12px; background: ${T.panel}; border: 1px solid rgba(255,255,255,0.07); overflow: hidden">
  <div style="position: absolute; right: 0; top: 0; width: 170px; height: 108px">${photo}</div>
  <div style="position: absolute; right: 0; top: 0; width: 170px; height: 108px; background: linear-gradient(90deg, ${T.panel} 0%, rgba(19,19,21,0.6) 35%, rgba(19,19,21,0) 70%)"></div>
  <div style="position: absolute; left: 14px; top: 11px; right: 120px; display: flex; flex-direction: column; gap: 3px">
    ${mono(label)}
    <span style="font-family: ${T.cond}; font-size: 25px; font-weight: 700; line-height: 1; text-transform: uppercase; letter-spacing: 0.2px; color: ${T.ink}; white-space: nowrap">${title}</span>
    <span style="font-size: 12.5px; color: ${T.sub}; white-space: nowrap">${reason}</span>
  </div>
  <div style="position: absolute; left: 14px; bottom: 10px; display: flex; gap: 5px">${chips}</div>
  ${o.extra || ''}
</div>`;
}
const still = (name, o = {}) => `<img src="${blob(HEAD[name])}" alt="" style="position: absolute; ${o.pos || 'right: 0; bottom: 0'}; width: ${o.w || 170}px; height: ${o.h || 124}px; object-fit: cover; object-position: 50% 20%; ${o.style || ''}">`;

function thisWeek() {
  const loop = markerLoop(100, 292, 96, 46, { size: 4.5, seed: 2, rot: -2.6 });
  const arr = freehand(quadPts(268, 296, 236, 306, 206, 298, 14, 0.4, 5), { size: 4.5, taperStart: 4, taperEnd: 2 });
  const head1 = arrowHead(204, 297, Math.PI + 0.25, 10);
  // clip 3 arrow Meyers -> Jameson
  const cTop = 696;
  const arr3 = freehand(quadPts(296, cTop + 34, 318, cTop + 10, 344, cTop + 26, 16, 0.3, 9), { size: 4, taperStart: 3, taperEnd: 2 });
  const head3 = arrowHead(346, cTop + 28, 0.6, 9);
  const inner = `${filmLayer()}
${topBar({ tint: T.tint })}
${segmented(0, 110, { tint: T.tint })}
<div style="position: absolute; left: 18px; right: 18px; top: 160px; height: 52px; border-radius: 10px; background: ${T.panel}; border: 1px solid rgba(255,255,255,0.07); display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; overflow: hidden">
  <div style="display: flex; align-items: center; gap: 8px; padding-left: 10px; height: 100%; box-shadow: inset 4px 0 0 ${T.you}">${logo('LT', 32)}<span style="font-family: ${T.cond}; font-size: 24px; font-weight: 700">LT</span><span style="margin-left: auto; padding-right: 10px; font-family: ${T.cond}; font-size: 30px; font-weight: 700">138.3</span></div>
  ${mono('Proj', { style: 'padding: 0 4px' })}
  <div style="display: flex; align-items: center; gap: 8px; padding-right: 10px; flex-direction: row-reverse; height: 100%">${logo('BkB', 32)}<span style="font-family: ${T.cond}; font-size: 24px; font-weight: 700; color: ${T.sub}">BKB</span><span style="margin-right: auto; padding-left: 10px; font-family: ${T.cond}; font-size: 30px; font-weight: 700; color: ${T.sub}">131.8</span></div>
</div>
${mono('Projected margin', { style: 'position: absolute; left: 22px; top: 230px' })}
<div style="position: absolute; left: 18px; top: 240px; font-family: ${T.cond}; font-size: 96px; font-weight: 800; line-height: 1; letter-spacing: -1px">+6.5</div>
<svg aria-hidden="true" width="430" height="932" style="position: absolute; left: 0; top: 0; pointer-events: none">${ink(loop)}${ink(arr)}<path d="${head1}" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" filter="url(#glow)"></path></svg>
<div style="position: absolute; left: 274px; top: 270px; font-family: ${T.marker}; font-size: 19px; line-height: 1.05; color: #FFFFFF; transform: rotate(-4deg)">even with<br>no TE</div>
${scrubber(362)}
<div style="position: absolute; left: 22px; right: 22px; top: 450px; display: flex; justify-content: space-between">${mono('▶ 3 clips to review', { color: T.ink, w: 700 })}${mono('7 set')}</div>
${clip(472, 'Clip 01 · TE · bye', 'Colston Loveland', 'CHI on bye · no TE on your bench', chip('h', 'Bye'), still('Colston Loveland', { style: 'filter: grayscale(0.7) brightness(0.8)' }))}
${clip(584, 'Clip 02 · WR · no call', 'Garrett Wilson', 'vs BUF Sun 12:00 · market Wed · settles Fri', chip('g', '▲ Role') + chip('b', '▼ Matchup') + chip('h', 'Health Q'), still('Garrett Wilson'))}
${clip(cTop, 'Clip 03 · FLEX · call', 'Start Jam. Williams', 'over Jakobi Meyers · 3 of 4 agree', chip('g', '▲ 1.8'),
    still('Jakobi Meyers', { pos: 'left: 0; bottom: 0', w: 86, h: 80, style: 'filter: grayscale(1) brightness(0.95); opacity: 0.8' }) + still('Jameson Williams', { pos: 'right: -6px; bottom: 0', w: 104, h: 104 }),
    { extra: `<svg aria-hidden="true" width="394" height="108" style="position: absolute; left: 0; top: 0; pointer-events: none">${ink(freehand(quadPts(270, 52, 296, 18, 324, 38, 16, 0.3, 9), { size: 4, taperStart: 3, taperEnd: 2 }))}<path d="${arrowHead(326, 40, 0.75, 9)}" fill="none" stroke="#FFFFFF" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" filter="url(#glow)"></path></svg>` })}
${tabBar(0, { tint: 'rgba(24,24,26,0.55)' })}`;
  return phone(inner, { bg: T.bg, ink: T.ink });
}

function matchup() {
  const rows = ROWS.map(([slot, m, t], i) => {
    const e = +(m[4] - t[4]).toFixed(1); const k = tier(e); const col = k === 'n' ? '#5A5A60' : COL[k];
    const len = Math.min(1, Math.abs(e) / 12) * 150;
    const sq = (n) => `<img src="${blob(HEAD[n])}" alt="" style="width: 34px; height: 34px; border-radius: 8px; object-fit: ${/D\/ST/.test(n) ? 'contain' : 'cover'}; object-position: 50% 15%; background: #1C1C1F; flex-shrink: 0; display: block; ${/D\/ST/.test(n) ? 'padding: 4px; box-sizing: border-box' : ''}">`;
    return `<div style="position: relative; display: grid; grid-template-columns: minmax(0,1fr) 54px minmax(0,1fr); align-items: center; height: 49px">
  <div style="display: flex; align-items: center; gap: 8px; min-width: 0">${sq(m[0])}<div style="display: flex; flex-direction: column; min-width: 0; flex-grow: 1"><span style="font-family: ${T.cond}; font-size: 18px; font-weight: 700; line-height: 1.05; text-transform: uppercase; white-space: nowrap">${m[1]}${m[5] ? ` <span style="padding: 0 4px; border-radius: 3px; background: rgba(255,159,10,0.16); color: ${C.orange}; font-size: 13px">${m[5]}</span>` : ''}</span><span style="font-family: ${T.cond}; font-size: 13px; font-weight: 500; color: ${T.muted}; white-space: nowrap">${m[3]}</span></div><span style="font-family: ${T.cond}; font-size: 22px; font-weight: 700; ${m[4] === 0 ? `color: ${T.muted}` : ''}">${m[4].toFixed(1)}</span></div>
  <div style="display: flex; flex-direction: column; align-items: center; gap: 2px"><span style="padding: 2px 0; width: 44px; text-align: center; border-radius: 5px; background: #1B1B1E; font-family: ${T.mono}; font-size: 10px; font-weight: 700; letter-spacing: 0.8px; color: ${T.sub}">${slot}</span><span style="font-family: ${T.cond}; font-size: 14px; font-weight: 700; color: ${k === 'n' ? T.muted : col}">${fmt(e)}</span></div>
  <div style="display: flex; align-items: center; gap: 8px; min-width: 0; flex-direction: row-reverse; text-align: right">${sq(t[0])}<div style="display: flex; flex-direction: column; min-width: 0; flex-grow: 1"><span style="font-family: ${T.cond}; font-size: 18px; font-weight: 700; line-height: 1.05; text-transform: uppercase; white-space: nowrap; color: ${T.sub}">${t[1]}</span><span style="font-family: ${T.cond}; font-size: 13px; font-weight: 500; color: ${T.muted}; white-space: nowrap">${t[3]}</span></div><span style="font-family: ${T.cond}; font-size: 22px; font-weight: 700; color: ${T.sub}">${t[4].toFixed(1)}</span></div>
  <span style="position: absolute; left: 0; right: 0; bottom: 0; height: 2px; background: rgba(255,255,255,0.05)"></span>
  <span style="position: absolute; bottom: 0; height: 2px; ${e >= 0 ? `right: 50%` : `left: 50%`}; width: ${len.toFixed(0)}px; background: ${col}"></span>
</div>`;
  }).join('');
  const teLoop = markerLoop(215, 336 + 5 * 49 + 24, 206, 30, { size: 4.2, seed: 5, rot: -2.9, turns: 1.08 });
  const inner = `${filmLayer()}
${topBar({ tint: T.tint })}
${segmented(1, 110, { tint: T.tint })}
<div style="position: absolute; left: 18px; right: 18px; top: 160px; display: grid; grid-template-columns: 1fr 1fr; gap: 6px">
  <div style="height: 98px; border-radius: 10px; background: ${T.panel}; border: 1px solid rgba(255,255,255,0.07); box-shadow: inset 0 3px 0 ${T.you}; padding: 12px; box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between">
    <div style="display: flex; align-items: center; gap: 8px">${logo('LT', 34)}<div style="display: flex; flex-direction: column"><span style="font-family: ${T.cond}; font-size: 22px; font-weight: 700; line-height: 1">LT</span>${mono('8-1 · 1st', { size: 9 })}</div></div>
    <span style="font-family: ${T.cond}; font-size: 40px; font-weight: 800; line-height: 0.9; align-self: flex-end">138.3</span>
  </div>
  <div style="height: 98px; border-radius: 10px; background: ${T.panel}; border: 1px solid rgba(255,255,255,0.07); box-shadow: inset 0 3px 0 #4A4458; padding: 12px; box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between">
    <div style="display: flex; align-items: center; gap: 8px; flex-direction: row-reverse; text-align: right">${logo('BkB', 34)}<div style="display: flex; flex-direction: column"><span style="font-family: ${T.cond}; font-size: 22px; font-weight: 700; line-height: 1">BKB</span>${mono('3-6 · 9th', { size: 9 })}</div></div>
    <span style="font-family: ${T.cond}; font-size: 40px; font-weight: 800; line-height: 0.9; color: ${T.sub}">131.8</span>
  </div>
</div>
<div style="position: absolute; left: 18px; right: 18px; top: 268px; height: 4px; border-radius: 2px; background: rgba(255,255,255,0.10); overflow: hidden"><span style="display: block; width: 59%; height: 100%; background: ${T.you}"></span></div>
<div style="position: absolute; left: 18px; right: 18px; top: 280px; display: flex; justify-content: space-between">${mono('Win chance 59%', { color: T.sub })}${mono('Proj · Wk 10')}</div>
${mono('Tale of the tape', { style: 'position: absolute; left: 22px; top: 312px', color: T.ink, w: 700 })}
<div style="position: absolute; left: 14px; right: 14px; top: 336px">${rows}</div>
<svg aria-hidden="true" width="430" height="932" style="position: absolute; left: 0; top: 0; pointer-events: none">${ink(teLoop)}</svg>
<div style="position: absolute; right: 22px; top: 304px; font-family: ${T.marker}; font-size: 17px; color: #FFFFFF; transform: rotate(-3deg)">TE bye = the swing</div>
${tabBar(0, { tint: 'rgba(24,24,26,0.55)' })}`;
  return phone(inner, { bg: T.bg, ink: T.ink });
}

module.exports = { T, families, chip, mono, filmLayer, ink, scrubber, thisWeek, matchup };
