// Shared parts for rounds 14 (Flows) and 15 (States and surfaces). Everything is drawn with the
// round 12 picks (Nov 17) applied: the header-menu league switcher, signal lines, color is direction
// only, Liquid Glass on chrome and cards, sheets sized to content up to 4/5, widgets show the last
// score "as of" a time, the Lock Screen set is call + 2 gauges, island compact A, minimal B, expanded
// B (who's playing now), alert A.
const fs = require('fs');
const path = require('path');
const K = require('./core');
const F = require('./c_film');
const R7 = require('./r7');
const R9 = require('./r9');
const R10 = require('./r10');
const R11 = require('./r11');
const { C, logo, blob, glassBg, closeX, FILTERS } = K;
const { T, mono } = R7;
const { cond, f1 } = R10;
const S = K.S;

const DEFS = `<svg aria-hidden="true" width="0" height="0" style="position: absolute"><defs>${FILTERS}</defs></svg>`;
const FONT = "-apple-system, system-ui, 'SF Pro Text', 'Helvetica Neue', sans-serif";
const swap = (s, a, b) => { if (!s.includes(a)) throw new Error(`not found: ${a.slice(0, 80)}`); return s.split(a).join(b); };
// a component board: film black, the variant's letter and one line on what it is
const board = (h, inner, o = {}) => `<div style="width: 430px; height: ${h}px; position: relative; overflow: hidden; background: ${o.bg || T.bg}; color: ${T.ink}; font-family: ${FONT}; font-variant-numeric: tabular-nums">${DEFS}${inner}</div>`;
const head = (v, what, top = 16) => `<div style="position: absolute; left: 20px; right: 20px; top: ${top}px; display: flex; flex-direction: column; gap: 5px; z-index: 30">${mono(v, { color: T.ink, w: 700, size: 11 })}<span style="font-size: 13.5px; line-height: 1.3; color: ${T.sub}">${what}</span></div>`;
const phone = (inner, o = {}) => R7.phoneH(`${DEFS}${inner}`, o.h || 932, { bg: o.bg || T.bg });
const text = (t, o = {}) => `<span style="font-size: ${o.size || 15}px; line-height: ${o.lh || 1.38}; font-weight: ${o.w || 400}; color: ${o.color || T.sub}; ${o.style || ''}">${t}</span>`;

// ---------- This Week with glass cards (round 12 row 4 B) ----------
const R7B = Object.fromEntries(R7.boards().map((b) => [b.file, b]));
const WEEK = swap(R7B['Mix-Week.dc.html'].body, 'height: 1380px; position: relative; overflow: hidden', 'height: 932px; position: relative; overflow: hidden');
const CARD_SOLID = 'background: #131315; border: 1px solid rgba(255,255,255,0.07)';
const GLASS_CARD = glassBg('rgba(255,255,255,0.07)');
const WEEKG = swap(WEEK, CARD_SOLID, GLASS_CARD);
const TOP = K.topBar({ tint: T.tint });
const TABS = K.tabBar(0, { tint: 'rgba(24,24,26,0.55)' });
const SEG = K.segmented(0, 110, { tint: T.tint });
const glassCard = (style, inner, o = {}) => `<div style="position: absolute; ${style}; border-radius: ${o.r || 14}px; ${GLASS_CARD}; overflow: hidden">${inner}</div>`;
const flowCard = (inner, o = {}) => `<div style="position: relative; border-radius: ${o.r || 14}px; ${GLASS_CARD}; ${o.style || ''}">${inner}</div>`;

// ---------- sheets (sized to content, up to 4/5; no grabber; X top right) ----------
const scrim = (a = 0.5) => `<div aria-hidden="true" style="position: absolute; inset: 0; background: rgba(0,0,0,${a}); z-index: 11"></div>`;
function sheet({ top, content, title = 'Sheet', glass = false, x = true, pad = '22px 20px 30px' }) {
  const H = 932 - top;
  if (top < 932 / 5 - 1) throw new Error(`sheet taller than 4/5 (${title})`);
  const bg = glass ? glassBg('rgba(30,30,34,0.42)') : `background: ${T.sheet}`;
  return `<section aria-label="${title}" style="position: absolute; left: 0; right: 0; top: ${top}px; height: ${H}px; z-index: 12; border-radius: 30px 30px 0 0; overflow: hidden; ${bg}; box-shadow: 0 -10px 40px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.12)">
  ${glass ? '' : `<svg aria-hidden="true" width="430" height="${H}" style="position: absolute; left: 0; top: 0; pointer-events: none"><rect width="430" height="${H}" filter="url(#grain)" opacity="0.09"></rect></svg>`}
  ${x ? `<div style="position: absolute; right: 16px; top: 16px; z-index: 3">${closeX({ tint: 'rgba(40,40,44,0.6)' })}</div>` : ''}
  <div style="position: relative; padding: ${pad}; display: flex; flex-direction: column; gap: 16px">${content}</div>
</section>`;
}
const sheetTitle = (t, sub) => `<div style="display: flex; flex-direction: column; gap: 4px; padding-right: 48px">${cond(t, 34)}${sub ? `<span style="font-size: 14.5px; line-height: 1.35; color: ${T.sub}; white-space: normal">${sub}</span>` : ''}</div>`;

// ---------- controls ----------
const VIOLET = 'rgba(139,124,255,0.62)';
const btn = (label, o = {}) => `<button style="display: flex; align-items: center; justify-content: center; gap: 8px; height: ${o.h || 52}px; ${o.w ? `width: ${o.w}px; flex-shrink: 0` : 'width: 100%'}; border-radius: ${(o.h || 52) / 2}px; ${glassBg(o.primary ? VIOLET : 'rgba(255,255,255,0.08)')}; font-size: ${o.size || 17}px; font-weight: 600; color: ${o.primary ? '#FFFFFF' : '#F4F4F7'}; box-sizing: border-box; white-space: nowrap">${label}</button>`;
const link = (label, o = {}) => `<a href="#" style="display: block; text-align: ${o.align || 'center'}; font-size: ${o.size || 15.5}px; font-weight: 500; color: ${o.color || '#B3A9FF'}; padding: 6px 0">${label}</a>`;
let fid = 0;
function field(label, value, o = {}) {
  const id = `f14_${fid++}`;
  return `<div style="display: flex; flex-direction: column; gap: 7px"><label for="${id}">${mono(label, { color: T.sub, w: 700 })}</label><input id="${id}" type="${o.type || 'text'}" readonly value="${value}" ${o.placeholder ? `placeholder="${o.placeholder}"` : ''} style="height: 50px; padding: 0 14px; border-radius: 14px; ${GLASS_CARD}; font: inherit; font-size: ${o.size || 15}px; color: ${T.ink}; box-sizing: border-box; width: 100%; outline: none; letter-spacing: ${o.type === 'password' ? '2px' : '0'}"></div>`;
}
const toggle = (on, label) => `<span role="switch" aria-checked="${on}" aria-label="${label}" style="width: 51px; height: 31px; border-radius: 16px; background: ${on ? C.green : 'rgba(120,120,128,0.32)'}; position: relative; flex-shrink: 0; display: inline-block"><span style="position: absolute; top: 2px; ${on ? 'right: 2px' : 'left: 2px'}; width: 27px; height: 27px; border-radius: 50%; background: #FFFFFF; box-shadow: 0 2px 4px rgba(0,0,0,0.3)"></span></span>`;
const chev = `<svg width="8" height="13" viewBox="0 0 8 13" aria-hidden="true" style="flex-shrink: 0"><path d="M1.5 1.5 L6.5 6.5 L1.5 11.5" fill="none" stroke="#6A6A70" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg>`;
const gear = (s = 19, col = 'currentColor') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${col}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink: 0"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>`;
const bellIcon = (s = 19) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"></path><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"></path></svg>`;
const backBtn = (label) => `<button style="display: flex; align-items: center; gap: 4px; height: 40px; padding: 0 14px 0 10px; border-radius: 20px; ${glassBg(T.tint)}; font-size: 15px; font-weight: 500; color: #F4F4F7"><svg width="9" height="15" viewBox="0 0 9 15" aria-hidden="true"><path d="M7.5 1.5 L1.5 7.5 L7.5 13.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"></path></svg>${label}</button>`;
const navTop = (title, back, right = '') => `<div style="position: absolute; left: 16px; right: 16px; top: 56px; display: flex; align-items: center; justify-content: space-between; z-index: 9">${back ? backBtn(back) : '<span></span>'}${right}</div>
<div style="position: absolute; left: 20px; top: 110px">${cond(title, 40)}</div>`;
// the app icon is still open (round 13 row 1), so a plain placeholder tile stands in
const appTile = (s) => `<span aria-hidden="true" style="width: ${s}px; height: ${s}px; border-radius: ${Math.round(s * 0.2237)}px; background: linear-gradient(160deg, #1C1D21, #0A0A0B); box-shadow: inset 0 0 0 1px rgba(255,255,255,0.14); display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; font-family: ${T.cond}; font-size: ${Math.round(s * 0.38)}px; font-weight: 800; color: #F2F2F0; letter-spacing: 0.5px">FR</span>`;
const otherLeague = (size) => `<span style="width: ${size}px; height: ${size}px; border-radius: 50%; background: #2B3A4A; color: #CFE3FF; display: inline-flex; align-items: center; justify-content: center; font-size: ${Math.round(size * 0.36)}px; font-weight: 800; flex-shrink: 0">2</span>`;

// ---------- the system's pieces (drawn plainly; they are Apple's, not ours) ----------
function sysAlert(title, msg, buttons, o = {}) {
  return `<div role="alertdialog" aria-label="${title}" style="width: ${o.w || 300}px; border-radius: 34px; ${glassBg('rgba(46,46,50,0.82)')}; padding: 22px 18px 16px; box-sizing: border-box; display: flex; flex-direction: column; gap: 6px; text-align: center; color: #FFFFFF; font-family: ${FONT}">
  <span style="font-size: 17px; font-weight: 600; line-height: 1.25">${title}</span>
  <span style="font-size: 13.5px; line-height: 1.35; color: rgba(255,255,255,0.82)">${msg}</span>
  <div style="display: flex; gap: 10px; margin-top: 12px">${buttons.map(([t, bold]) => `<button style="flex: 1; height: 46px; border-radius: 23px; background: rgba(255,255,255,0.13); font-size: 16px; font-weight: ${bold ? 650 : 500}; color: #FFFFFF">${t}</button>`).join('')}</div>
</div>`;
}
const NOTIF_ALERT = ['“Film Room” Would Like to Send You Notifications', 'Notifications may include alerts, sounds, and icon badges. These can be configured in Settings.'];
function notif(n, o = {}) {
  return `<div style="border-radius: 22px; ${glassBg('rgba(38,38,42,0.62)')}; padding: 12px 14px; display: grid; grid-template-columns: 38px minmax(0, 1fr); gap: 10px; align-items: start">
  ${appTile(38)}
  <span style="display: flex; flex-direction: column; gap: 2px; min-width: 0">
    <span style="display: flex; justify-content: space-between; gap: 8px"><span style="font-size: 14.5px; font-weight: 600; color: #FFFFFF; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${n.title}</span><span style="font-size: 12.5px; color: ${R10.V(0.6)}; white-space: nowrap">${n.when}</span></span>
    <span style="font-size: 14px; line-height: 1.3; color: ${R10.V(0.88)}">${n.body}</span>
    ${o.extra || ''}
  </span>
</div>`;
}
const lockClock = (date, clock) => `<div style="position: absolute; left: 0; right: 0; top: 72px; text-align: center; font-size: 20px; font-weight: 600; color: ${R10.V(0.85)}; z-index: 2">${date}</div>
<div style="position: absolute; left: 0; right: 0; top: 92px; text-align: center; font-size: 112px; font-weight: 600; letter-spacing: -3px; line-height: 1.05; color: ${R10.V(0.92)}; z-index: 2">${clock}</div>`;
const lockCorners = `<div aria-hidden="true" style="position: absolute; left: 46px; top: 836px; width: 50px; height: 50px; border-radius: 50%; background: rgba(255,255,255,0.14)"></div>
<div aria-hidden="true" style="position: absolute; right: 46px; top: 836px; width: 50px; height: 50px; border-radius: 50%; background: rgba(255,255,255,0.14)"></div>`;

// ---------- the island (round 12 picks) ----------
const { IW, IH, CAM, MINW, EW, EH, SH } = R11;
const otherApp = (s) => `<div aria-label="another app's Live Activity" style="width: ${IH * s}px; height: ${IH * s}px; border-radius: 50%; background: #000; display: flex; align-items: center; justify-content: center"><svg width="${16 * s}" height="${16 * s}" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="9" r="6" fill="none" stroke="#FF9F0A" stroke-width="2"></circle><path d="M8 9 V5.5 M6.5 1.5 h3" stroke="#FF9F0A" stroke-width="2" stroke-linecap="round"></path></svg></div>`;
const pill = (inner, s) => `<div style="display: flex; align-items: center; gap: ${7 * s}px"><div style="width: ${(MINW + CAM) * s}px; height: ${IH * s}px; border-radius: ${(IH / 2) * s}px; background: #000; display: flex; box-shadow: 0 0 0 ${s}px rgba(139,124,255,0.35)"><div style="width: ${MINW * s}px; height: 100%; display: flex; align-items: center; justify-content: center">${inner}</div></div>${otherApp(s)}</div>`;
// minimal B (picked Nov 17): your logo, ringed green ahead and red behind
function minimalB(m, s, o = {}) {
  const mg = R11.margin(m), col = R11.tone(mg);
  const ring = o.dash && mg < 0 ? `box-shadow: 0 0 0 ${2 * s}px #000; outline: ${1.6 * s}px dashed ${col}; outline-offset: ${1.2 * s}px` : `box-shadow: 0 0 0 ${2 * s}px #000, 0 0 0 ${3.5 * s}px ${col}`;
  const notch = o.notch ? `<span aria-hidden="true" style="position: absolute; right: ${-5 * s}px; bottom: ${-5 * s}px; width: ${13 * s}px; height: ${13 * s}px; border-radius: 50%; background: ${col}; color: #000; display: flex; align-items: center; justify-content: center; font-size: ${8 * s}px; font-weight: 900; line-height: 1; box-shadow: 0 0 0 ${1.5 * s}px #000">${mg >= 0 ? '▲' : '▼'}</span>` : '';
  return pill(`<span role="img" aria-label="LT ${mg >= 0 ? 'ahead' : 'behind'}" style="position: relative; display: flex">${logo('LT', 24 * s, ring)}${notch}</span>`, s);
}
// expanded B (picked Nov 17): who is playing now instead of the strip
function faceOr(p, size, style) {
  try { return `<img src="${blob(R9.headId(p.pid, p.name))}" alt="" style="width: ${size}px; height: ${size}px; border-radius: 50%; object-fit: cover; object-position: 50% 12%; background: #1C1C1F; flex-shrink: 0; ${style}">`; } catch (e) {
    return `<span style="width: ${size}px; height: ${size}px; border-radius: 50%; background: #2A2A30; display: inline-flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; color: ${T.sub}; flex-shrink: 0; ${style}">${p.name.split(' ').map((w) => w[0]).join('').slice(0, 2)}</span>`;
  }
}
function nowRow(m) {
  const live = (ab) => m.teams[ab].players.filter((p) => p.starter && p.state === 'in');
  const mine = live(R11.D.me), theirs = live(R11.D.opp);
  return `<div style="position: absolute; left: 16px; right: 16px; top: ${EH - 14 - SH}px; height: ${SH}px; display: flex; align-items: center; justify-content: space-between; border-top: 1px solid ${T.line}">
  <span style="display: flex; align-items: center; gap: 4px">${mine.map((p) => faceOr(p, 30, `box-shadow: 0 0 0 1.5px ${T.you}`)).join('')}</span>
  ${mono(mine.length + theirs.length ? 'Playing now' : 'Nobody on the field', { size: 9.5 })}
  <span style="display: flex; align-items: center; gap: 4px">${theirs.map((p) => faceOr(p, 30, 'opacity: 0.85')).join('')}</span>
</div>`;
}
const stripOf = (m) => R11.strip(m, EW - 28, SH, { style: `left: 14px; top: ${EH - 14 - SH}px` });
const expandedB = (m) => (m.event ? R11.expanded(m) : swap(R11.expanded(m), stripOf(m), nowRow(m)));

// ---------- real numbers from the week 10 live log ----------
function scoreAt(iso) {
  const want = new Date(iso).getTime();
  let best = null;
  for (const line of fs.readFileSync(path.join(S, 'r11/live/week10.jsonl'), 'utf8').split('\n')) {
    if (!line) continue;
    const r = JSON.parse(line);
    if (!r.teams) continue;
    const d = Math.abs(new Date(r.t).getTime() - want);
    if (!best || d < best.d) best = { d, r };
  }
  const tm = Object.values(best.r.teams);
  return { me: tm.find((t) => t.me).live, them: tm.find((t) => !t.me).live, t: best.r.t };
}

module.exports = {
  DEFS, FONT, swap, board, head, phone, text, R7B, WEEK, WEEKG, CARD_SOLID, GLASS_CARD, TOP, TABS, SEG, glassCard, flowCard,
  scrim, sheet, sheetTitle, VIOLET, btn, link, field, toggle, chev, gear, bellIcon, backBtn, navTop, appTile, otherLeague,
  sysAlert, NOTIF_ALERT, notif, lockClock, lockCorners, otherApp, pill, minimalB, faceOr, nowRow, stripOf, expandedB, scoreAt,
};
