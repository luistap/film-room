// Trade map in the Film Room and Scouting Report systems (Sideline and Chalk Talk use the Playbook map from round 4).
const fs = require('fs');
const path = require('path');
const K = require('./core');
const { C, logo, phone, tabBar, glassBg, freehand, FILTERS } = K;
const Cf = require('./c_film');
const D = require('./d_scout');

const live = JSON.parse(fs.readFileSync(path.join(K.S, 'geo', 'live_data.json'), 'utf8'));
const AB = { 1: 'LT', 2: 'LLT', 3: 'KTT', 4: 'JST', 5: 'HUZI', 6: '666', 7: 'CCS', 8: 'DDT', 9: 'BkB', 10: 'WIN' };
const count = {}; const perWeek = Array(10).fill(0); const pair = {};
for (const [wk, a, b] of live.T) { count[a] = (count[a] || 0) + 1; count[b] = (count[b] || 0) + 1; perWeek[wk] = (perWeek[wk] || 0) + 1; const k = [a, b].sort((x, y) => x - y).join('-'); (pair[k] = pair[k] || []).push(wk); }
const total = live.T.length;
const radius = (id) => { const c = count[id] || 0; return c ? Math.min(36, 14 + 4.5 * Math.sqrt(c)) : 12; };

// one stroke per trade, offset along the curve normal
function strokes(e, n, fn) {
  const [a, b, x0, y0, cx, cy, x1, y1] = e; const out = [];
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 4.6; out.push(fn(x0 + nx * o, y0 + ny * o, cx + nx * o * 1.6, cy + ny * o * 1.6, x1 + nx * o, y1 + ny * o, i, a, b)); }
  return out.join('');
}
function quadPoints(x0, y0, cx, cy, x1, y1, n, seed) {
  let s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; };
  return Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [(1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1 + rnd() * 0.8, (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1 + rnd() * 0.8, 0.5]; });
}

function filmMap() {
  const T = Cf.T; const mono = Cf.mono;
  const yard = []; for (let y = 130; y <= 650; y += 52) yard.push(`<line x1="16" y1="${y}" x2="414" y2="${y}" stroke="rgba(255,255,255,${y === 390 ? 0.16 : 0.08})" stroke-width="${y === 390 ? 2 : 1.2}"></line>`);
  const hashes = []; for (let y = 130; y <= 650; y += 10.4) hashes.push(`M150 ${y.toFixed(1)} h8 M272 ${y.toFixed(1)} h8`);
  const nums = [10, 20, 30, 40, 50, 40, 30, 20, 10].map((n, i) => `<text x="0" y="0" transform="translate(30 ${182 + i * 52 + 8}) rotate(-90)" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="22" font-weight="700" fill="rgba(255,255,255,0.10)">${n}</text>`).join('');
  const lines = live.E.map((e) => {
    const k = [e[0], e[1]].sort((x, y) => x - y).join('-'); const n = (pair[k] || []).length; const mine = e[0] === 1 || e[1] === 1;
    return strokes(e, n, (x0, y0, cx, cy, x1, y1, i) => `<path d="${freehand(quadPoints(x0, y0, cx, cy, x1, y1, 26, i * 13 + n * 7 + 3), { size: mine ? 3.6 : 2.6, thinning: 0.4, simulatePressure: false, taperStart: 30, taperEnd: 30 })}" fill="${mine ? T.you : '#FFFFFF'}" opacity="${mine ? 0.95 : 0.5}" ${mine ? 'filter="url(#glow)"' : ''}></path>`);
  }).join('');
  const nodes = Object.entries(live.P).map(([id, [x, y]]) => {
    const r = radius(+id), ab = AB[id], me = +id === 1;
    return `<button aria-label="${ab}, ${count[id] || 0} trades" style="position: absolute; left: ${x - r}px; top: ${y - r}px; width: ${2 * r}px; height: ${2 * r}px; border-radius: 50%; box-shadow: 0 0 0 2px ${me ? T.you : 'rgba(255,255,255,0.9)'}, 0 6px 18px rgba(0,0,0,0.6); overflow: hidden">${logo(ab, 2 * r)}</button>
<span style="position: absolute; left: ${x - 40}px; top: ${y + r + 5}px; width: 80px; display: flex; justify-content: center"><span style="display: inline-flex; align-items: center; gap: 5px; padding: 1px 6px; border-radius: 4px; background: rgba(0,0,0,0.78); ${me ? `box-shadow: inset 3px 0 0 ${T.you}` : ''}"><span style="font-family: ${T.cond}; font-size: 15px; font-weight: 700; letter-spacing: 0.4px; color: ${me ? '#C9C1FF' : T.ink}">${me ? 'YOU' : ab.toUpperCase()}</span><span style="font-family: ${T.mono}; font-size: 9px; color: ${T.muted}">${count[id] || 0}</span></span></span>`;
  }).join('');
  const maxW = Math.max(...perWeek);
  const sx = 96, sw = 252 / 9;
  const wkBars = perWeek.slice(1).map((c, i) => `<rect x="${(sx + i * sw + 3).toFixed(1)}" y="${(30 - (c / maxW) * 18).toFixed(1)}" width="${(sw - 6).toFixed(1)}" height="${((c / maxW) * 18).toFixed(1)}" rx="1.5" fill="${i === 8 ? '#FFFFFF' : 'rgba(255,255,255,0.35)'}"></rect><text x="${(sx + i * sw + sw / 2).toFixed(1)}" y="44" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="8.5" fill="${i === 8 ? '#FFFFFF' : T.muted}">${i + 1}</text>`).join('');
  const inner = `<svg aria-hidden="true" width="430" height="932" style="position: absolute; left: 0; top: 0"><defs>${FILTERS}</defs>
<rect width="430" height="932" filter="url(#grain)" opacity="0.10"></rect>
${yard.join('')}<path d="${hashes.join(' ')}" stroke="rgba(255,255,255,0.10)" stroke-width="1"></path>${nums}
${lines}
</svg>
<div aria-hidden="true" style="position: absolute; inset: 0; background: radial-gradient(110% 70% at 50% 42%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.6) 100%); pointer-events: none"></div>
${nodes}
<div style="position: absolute; left: 16px; right: 16px; top: 56px; display: flex; align-items: center; justify-content: space-between; z-index: 9">
  <button style="display: flex; align-items: center; gap: 8px; height: 42px; padding: 0 14px 0 6px; border-radius: 21px; ${glassBg(T.tint)}; font-size: 15px; font-weight: 600; color: ${T.ink}">${logo('LT', 30)}LA CRIB CUP v4<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-opacity="0.7" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"></path></svg></button>
  <button style="height: 42px; padding: 0 14px; border-radius: 21px; ${glassBg(T.tint)}; font-size: 15px; font-weight: 600; color: ${T.ink}">2026</button>
</div>
<button aria-label="Center on me" style="position: absolute; right: 16px; top: 110px; width: 42px; height: 42px; border-radius: 21px; ${glassBg(T.tint)}; display: flex; align-items: center; justify-content: center; color: ${T.ink}; z-index: 9"><svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21 3L3 10.5l7.5 2.6L13 21z"></path></svg></button>
${mono(`All-22 · ${total} trades · 1 line = 1 trade`, { style: 'position: absolute; left: 22px; top: 118px', size: 9.5 })}
<div style="position: absolute; left: 16px; right: 16px; bottom: 102px; height: 58px; border-radius: 16px; ${glassBg('rgba(22,22,24,0.6)')}; z-index: 9">
  <button aria-label="Play" style="position: absolute; left: 10px; top: 10px; width: 38px; height: 38px; border-radius: 19px; background: rgba(255,255,255,0.12); display: flex; align-items: center; justify-content: center; color: ${T.ink}"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4l13 8-13 8z"></path></svg></button>
  <div style="position: absolute; left: 58px; top: 9px; display: flex; flex-direction: column"><span style="font-family: ${T.cond}; font-size: 17px; font-weight: 700; line-height: 1">WK 9</span>${mono(perWeek[9] + ' trades', { size: 8.5, ls: 0.8 })}</div>
  <svg aria-hidden="true" width="398" height="58" style="position: absolute; left: 0; top: 0">${wkBars}<line x1="${sx + 8 * sw + sw / 2}" y1="6" x2="${sx + 8 * sw + sw / 2}" y2="34" stroke="#FFFFFF" stroke-width="1.5"></line></svg>
</div>
${tabBar(2, { tint: 'rgba(24,24,26,0.55)' })}`;
  return phone(inner, { bg: '#0B0C0C', ink: T.ink });
}

function scoutMap() {
  const T = D.T; const mono = D.mono;
  const lines = live.E.map((e) => {
    const k = [e[0], e[1]].sort((x, y) => x - y).join('-'); const n = (pair[k] || []).length; const mine = e[0] === 1 || e[1] === 1;
    return strokes(e, n, (x0, y0, cx, cy, x1, y1) => `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="${mine ? T.you : T.ink}" stroke-width="${mine ? 1.6 : 1}" opacity="${mine ? 0.95 : 0.5}"></path>`);
  }).join('');
  const nodes = Object.entries(live.P).map(([id, [x, y0]]) => {
    let y = y0;
    const r = radius(+id), ab = AB[id], me = +id === 1; y += 30;
    return `<button aria-label="${ab}, ${count[id] || 0} trades" style="position: absolute; left: ${x - r}px; top: ${y - r}px; width: ${2 * r}px; height: ${2 * r}px; border-radius: 50%; background: ${T.bg}; box-shadow: 0 0 0 1.5px ${me ? T.you : T.ink}, 0 0 0 5px ${T.bg}; overflow: hidden">${logo(ab, 2 * r, 'filter: saturate(0.85)')}</button>
<span style="position: absolute; left: ${x - 50}px; top: ${y + r + 7}px; width: 100px; text-align: center; font-family: ${T.mono}; font-size: 10px; font-weight: 600; letter-spacing: 1.4px; color: ${me ? T.you : T.ink}; text-shadow: 0 0 4px ${T.bg}, 0 0 4px ${T.bg}">${me ? 'YOU' : ab.toUpperCase()} <span style="font-family: ${T.serif}; font-style: italic; font-size: 13px; font-weight: 400; letter-spacing: 0; color: ${T.muted}">${count[id] || 0}</span></span>`;
  }).join('');
  const inner = `${D.paper()}
<div style="position: absolute; left: 18px; right: 18px; top: 112px; display: flex; justify-content: space-between; align-items: baseline">${mono('Fig. 1', { color: T.ink, w: 700, ls: 2 })}${mono('2026 · weeks 1–9', { ls: 1.2 })}</div>
<div style="position: absolute; left: 18px; right: 18px; top: 130px; height: 1px; background: ${T.ruleStrong}"></div>
<div style="position: absolute; left: 18px; right: 18px; top: 138px; font-family: ${T.serif}; font-size: 24px; font-weight: 500; line-height: 1.1">Who trades with whom</div>
<svg aria-hidden="true" width="430" height="932" style="position: absolute; left: 0; top: 0"><g transform="translate(0 30)">${lines}</g></svg>
${nodes}
<div style="position: absolute; left: 18px; top: 726px; width: 180px; padding: 8px 10px; border: 1px solid ${T.rule}; display: flex; flex-direction: column; gap: 4px; background: rgba(27,26,23,0.85)">
  <span style="display: flex; align-items: center; gap: 8px"><svg width="26" height="8" aria-hidden="true"><path d="M1 4 H25" stroke="${T.ink}" stroke-width="1" opacity="0.6"></path></svg>${mono('one trade', { size: 9.5, ls: 0.6, case: 'none' })}</span>
  <span style="display: flex; align-items: center; gap: 8px"><svg width="26" height="8" aria-hidden="true"><path d="M1 4 H25" stroke="${T.you}" stroke-width="1.6"></path></svg>${mono('yours', { size: 9.5, ls: 0.6, case: 'none' })}</span>
  <span style="font-family: ${T.serif}; font-style: italic; font-size: 12.5px; color: ${T.muted}">Circle size = trades this season</span>
</div>
<div style="position: absolute; right: 18px; top: 726px; width: 180px; font-family: ${T.serif}; font-style: italic; font-size: 13px; line-height: 1.3; color: ${T.sub}; text-align: right">${total} trades so far. HUZI is in ${count[5]} of them; you're in ${count[1]}.</div>
<div style="position: absolute; left: 16px; right: 16px; top: 56px; display: flex; align-items: center; justify-content: space-between; z-index: 9">
  <button style="display: flex; align-items: center; gap: 8px; height: 42px; padding: 0 14px 0 6px; border-radius: 21px; ${glassBg(T.tint)}; font-size: 15px; font-weight: 600; color: ${T.ink}">${logo('LT', 30)}LA CRIB CUP v4<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-opacity="0.7" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"></path></svg></button>
  <button style="height: 42px; padding: 0 14px; border-radius: 21px; ${glassBg(T.tint)}; font-size: 15px; font-weight: 600; color: ${T.ink}">2026</button>
</div>
<div style="position: absolute; right: 16px; bottom: 104px; display: flex; gap: 8px; z-index: 9">
  <button aria-label="Center on me" style="width: 44px; height: 44px; border-radius: 22px; ${glassBg(T.tint)}; display: flex; align-items: center; justify-content: center; color: ${T.ink}"><svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21 3L3 10.5l7.5 2.6L13 21z"></path></svg></button>
  <button aria-label="Play" style="width: 44px; height: 44px; border-radius: 22px; ${glassBg(T.tint)}; display: flex; align-items: center; justify-content: center; color: ${T.ink}"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4l13 8-13 8z"></path></svg></button>
  <div style="display: flex; align-items: center; gap: 12px; height: 44px; padding: 0 14px; border-radius: 22px; ${glassBg(T.tint)}; color: ${T.ink}; font-size: 15px; font-weight: 600"><span style="opacity: 0.6">‹</span>Week 9<span style="opacity: 0.3">›</span></div>
</div>
${tabBar(2, { tint: 'rgba(44,41,36,0.6)', ink: T.ink })}`;
  return phone(inner, { bg: T.bg, ink: T.ink });
}

module.exports = { filmMap, scoutMap, total, count, perWeek };
