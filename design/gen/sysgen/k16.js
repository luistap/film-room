// Shared parts for round 16 (Matchup detail, Market, new sheets). Built on k14.js, so the round 12
// picks apply: glass cards and chrome, signal lines, color is direction only (green helps your pick,
// red hurts it, the middle has no color), orange only for heads-up states. Sheets open over This
// Week; drill-ins from the Player case push inside the case sheet (‹ Case at the top left, X at the
// top right). Long sheets are drawn whole, with the end of the first screen marked.
const fs = require('fs');
const path = require('path');
const K = require('./core');
const R7 = require('./r7');
const R9 = require('./r9');
const R10 = require('./r10');
const X = require('./k14');
const { C, glassBg, closeX, blob, HEAD } = K;
const { T, mono } = R7;
const { cond, f1 } = R10;
const { GLASS_CARD, WEEKG } = X;

const D = JSON.parse(fs.readFileSync(path.join(K.S, 'r16/r16.json'), 'utf8'));
const PAD = '16px 18px 44px'; // sheet content padding; content is 394 wide
const sg = (x, d = 1) => (Math.abs(x) < 0.5 * 10 ** -d ? '0.' + '0'.repeat(d) : (x > 0 ? '+' : '−') + Math.abs(x).toFixed(d));
const pct = (x) => `${Math.round(x)}%`;
// direction for the pick: green helps, red hurts, nothing in the middle
const dirCol = (x, eps = 0.05) => (Math.abs(x) < eps ? T.sub : x > 0 ? C.green : C.red);
const text = (t, o = {}) => `<span style="font-size: ${o.size || 14}px; line-height: ${o.lh || 1.38}; font-weight: ${o.w || 400}; color: ${o.color || T.sub}; ${o.style || ''}">${t}</span>`;
const tx = (x, y, t, o = {}) => `<text x="${(+x).toFixed(1)}" y="${(+y).toFixed(1)}" font-family="${o.cond ? 'Barlow Condensed, sans-serif' : 'JetBrains Mono, monospace'}" font-size="${o.size || 10.5}" font-weight="${o.w || (o.cond ? 700 : 500)}" fill="${o.fill || T.muted}" text-anchor="${o.anchor || 'start'}" ${o.cond ? '' : 'letter-spacing="0.4"'}>${t}</text>`;

// ---------- the call's vocabulary: what feeds the call and what doesn't ----------
const LOCK = (s = 11, col = 'currentColor') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${col}" stroke-width="2.4" stroke-linecap="round" aria-hidden="true" style="flex-shrink: 0"><rect x="4.5" y="10.5" width="15" height="10.5" rx="2"></rect><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"></path></svg>`;
const TAGS = {
  in: { g: '●', t: 'In the call', st: `box-shadow: inset 0 0 0 1.5px ${T.ink}; color: ${T.ink}` },
  test: { g: '◐', t: 'Being tested', st: `border: 1.5px dashed rgba(242,242,240,0.6); color: ${T.ink}` },
  ctx: { g: '○', t: 'Context', st: `box-shadow: inset 0 0 0 1px rgba(255,255,255,0.2); color: ${T.sub}` },
  paid: { g: LOCK(11), t: 'Paid data', st: `background: rgba(255,255,255,0.06); color: ${T.muted}` },
  off: { g: '–', t: 'Not used', st: `color: ${T.muted}; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.12)` },
};
const tag = (k, t) => `<span style="display: inline-flex; align-items: center; gap: 5px; height: 24px; padding: 0 9px; border-radius: 12px; font-family: ${T.mono}; font-size: 10.5px; font-weight: 700; letter-spacing: 0.8px; text-transform: uppercase; white-space: nowrap; box-sizing: border-box; flex-shrink: 0; ${TAGS[k].st}">${TAGS[k].g}<span>${t || TAGS[k].t}</span></span>`;
const legend = () => `<div style="display: flex; flex-wrap: wrap; gap: 6px 8px; align-items: center">${tag('in')}${tag('test')}${tag('ctx', 'Context, not in the call')}</div>`;

// a module: title and status, the visual, then the evidence and where the data comes from
function mod(o) {
  return `<section style="position: relative; border-radius: 16px; ${GLASS_CARD}; padding: 14px 14px 12px; display: flex; flex-direction: column; gap: 11px; ${o.style || ''}">
  <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 6px 8px">${cond(o.title, 22, { w: 800 })}${o.tag ? tag(o.tag, o.tagText) : ''}</div>
  ${o.sub ? text(o.sub, { size: 14 }) : ''}
  ${o.body || ''}
  ${o.evidence ? `<div style="display: flex; flex-direction: column; gap: 3px; padding-top: 10px; border-top: 1px solid ${T.line}">${mono('Evidence', { size: 10, w: 700, color: T.sub })}<span style="font-size: 13px; line-height: 1.36; color: ${T.sub}">${o.evidence}</span></div>` : ''}
  ${o.source ? `<span style="font-family: ${T.mono}; font-size: 10px; letter-spacing: 0.6px; line-height: 1.5; text-transform: uppercase; color: ${T.muted}">${o.source}</span>` : ''}
</section>`;
}
// a design note on the board, not part of the app
const note = (t) => `<div style="border: 1.5px dashed rgba(255,255,255,0.32); border-radius: 10px; padding: 8px 10px; display: flex; flex-direction: column; gap: 3px">${mono('Board note', { size: 10, w: 700, color: T.ink })}<span style="font-size: 13px; line-height: 1.35; color: ${T.sub}">${t}</span></div>`;
const sec = (t, r = '') => `<div style="display: flex; justify-content: space-between; align-items: baseline; margin-top: 4px">${mono(t, { color: T.ink, w: 700, size: 11 })}${r ? mono(r, { size: 10.5 }) : ''}</div>`;

// ---------- sheets ----------
const backPill = (label) => `<button style="display: inline-flex; align-items: center; gap: 4px; height: 36px; padding: 0 13px 0 10px; border-radius: 18px; ${glassBg('rgba(40,40,44,0.6)')}; font-size: 15px; font-weight: 500; color: #F4F4F7; flex-shrink: 0"><svg width="8" height="14" viewBox="0 0 9 15" aria-hidden="true"><path d="M7.5 1.5 L1.5 7.5 L7.5 13.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"></path></svg>${label}</button>`;
// the sheet's top: back (if pushed), eyebrow, title, one line under it
function sheetHead(o) {
  return `<div style="display: flex; flex-direction: column; gap: 6px; padding-right: 48px">
  ${o.back ? `<div style="margin-bottom: 8px">${backPill(o.back)}</div>` : ''}
  ${o.eyebrow ? mono(o.eyebrow, { size: 10.5 }) : ''}
  ${cond(o.title, o.size || 34, { lh: 0.98, style: 'white-space: normal' })}
  ${o.sub ? text(o.sub, { size: 14.5 }) : ''}
</div>`;
}
// a whole-scroll sheet over This Week: 4/5 tall on screen, the rest drawn below a fold line
function scrollSheet(contentH, content, o = {}) {
  const top = o.top || 186;
  const H = Math.max(932, top + contentH);
  const fold = H > 932 ? `<div aria-hidden="true" style="position: absolute; left: 0; right: 0; top: 932px; bottom: 0; z-index: 10; background: rgba(0,0,0,0.32); pointer-events: none"></div>
<div aria-hidden="true" style="position: absolute; left: 0; right: 0; top: 931px; z-index: 11; border-top: 2px dashed rgba(255,255,255,0.55)"></div>
<div aria-hidden="true" style="position: absolute; left: 2px; top: 836px; width: 14px; height: 92px; z-index: 11; border-radius: 4px; background: #F2F2F0; display: flex; align-items: center; justify-content: center"><span style="transform: rotate(-90deg); white-space: nowrap; color: #111; font-family: ${T.mono}; font-size: 8.5px; font-weight: 700; letter-spacing: 0.8px; text-transform: uppercase">End of screen</span></div>` : '';
  const inner = `<div style="position: absolute; left: 0; top: 0; width: 430px; height: 932px; z-index: 0; overflow: hidden">${WEEKG}</div>
<div aria-hidden="true" style="position: absolute; inset: 0; background: rgba(0,0,0,0.5); z-index: 1"></div>
<section aria-label="${o.title || 'Sheet'}" style="position: absolute; left: 0; right: 0; top: ${top}px; height: ${H - top}px; z-index: 2; border-radius: 30px 30px 0 0; overflow: hidden; background: ${T.sheet}; box-shadow: 0 -10px 40px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.12)">
  <svg aria-hidden="true" width="430" height="${H - top}" style="position: absolute; left: 0; top: 0; pointer-events: none"><rect width="430" height="${H - top}" filter="url(#grain)" opacity="0.09"></rect></svg>
  <div style="position: absolute; right: 16px; top: 16px; z-index: 5">${closeX({ tint: 'rgba(40,40,44,0.6)' })}</div>
  <div style="position: relative; padding: ${PAD}; display: flex; flex-direction: column; gap: 14px">${content}</div>
</section>
${fold}`;
  return { body: R7.phoneH(`${X.DEFS}${inner}`, H), h: H };
}
// a component board (rows that compare one module drawn different ways)
function compBoard(contentH, content) {
  const H = contentH;
  return { body: `<div style="width: 430px; height: ${H}px; position: relative; overflow: hidden; background: ${T.bg}; color: ${T.ink}; font-family: ${X.FONT}; font-variant-numeric: tabular-nums">${X.DEFS}<div style="padding: 18px 18px 30px; display: flex; flex-direction: column; gap: 14px">${content}</div></div>`, h: H };
}
const compHead = (v, what) => `<div style="display: flex; flex-direction: column; gap: 5px; margin-bottom: 4px">${mono(v, { color: T.ink, w: 700, size: 11 })}<span style="font-size: 14px; line-height: 1.32; color: ${T.sub}">${what}</span></div>`;
// variants in flow: the build measures them, then frames them
const flowSheet = (content, o = {}) => ({ flow: `<div style="display: flex; flex-direction: column; gap: 14px">${content}</div>`, pad: PAD, wrap: (h) => scrollSheet(h, content, o) });
const flowComp = (content) => ({ flow: `<div style="display: flex; flex-direction: column; gap: 14px">${content}</div>`, pad: '18px 18px 30px', wrap: (h) => compBoard(h, content) });

// ---------- faces ----------
// headshots uploaded for round 16 (ESPN player id, or a D/ST key -> canvas blob id)
const HEADS16 = {
  3046779: '66abc401826f2962d61eaae789648b0b', 4430027: '73f93dd2ba0b15bcd7d878ded4518d41', 4569173: 'ebada4d9e23b645ee371f4d319a384f3',
  3046439: '7f8b4eb0c753abb21e77a920ee42d462', 4427095: '241d504ad922698f7577b6832f59e28e', dst_det: '2ab0d7ab50b2d706f7403715b89ca626',
};
const DST16 = { 'Lions D/ST': 'dst_det' };
function face(name, pid, size, style = '') {
  let id = HEADS16[DST16[name] || pid] || null;
  if (!id) { try { id = R9.headId(pid, name); } catch (e) { id = null; } }
  if (id) return `<img src="${blob(id)}" alt="" style="width: ${size}px; height: ${size}px; border-radius: 50%; object-fit: ${/D\/ST/.test(name) ? 'contain' : 'cover'}; object-position: 50% 12%; background: #1C1C1F; flex-shrink: 0; display: block; ${style}">`;
  return `<span style="width: ${size}px; height: ${size}px; border-radius: 50%; background: #2A2A30; display: inline-flex; align-items: center; justify-content: center; font-size: ${Math.round(size * 0.34)}px; font-weight: 700; color: ${T.sub}; flex-shrink: 0; ${style}">${name.replace(/ (Jr\.|Sr\.|III|II)$/, '').split(' ').map((w) => w[0]).join('').slice(0, 2)}</span>`;
}

module.exports = { HEADS16, D, PAD, sg, pct, dirCol, text, tx, LOCK, TAGS, tag, legend, mod, note, sec, backPill, sheetHead, scrollSheet, compBoard, compHead, flowSheet, flowComp, face };
