// Round 11: the Live Activity, for LT vs BkB in week 10 of 2026.
// Five moments (Sunday pregame, two live moments, Sunday's end, the final), each drawn on the
// Lock Screen two ways: A leads with the score, B leads with the calls (Luis picked A, Nov 16).
// One board shows the Dynamic Island's compact and minimal views, which both directions share;
// two more show A's expanded view: on a long press, and on the week's one alert (a lead change).
// Data: r11/r11.json (r11_data.py): `real` mode takes every number from the week 10 live log;
// `made-up` mode (Version 42) made up Sunday and Monday.
// Sizes: Apple's HIG for a 430 x 932 iPhone (Lock Screen and expanded 408 x 84-160 with 14 pt
// margins, compact 62.33 x 36.67 a side, minimal 36.67-45 x 36.67).
const fs = require('fs');
const path = require('path');
const K = require('./core');
const F = require('./c_film');
const R7 = require('./r7');
const R9 = require('./r9');
const R10 = require('./r10');
const { C, logo, blob, rEllipse, rPath, strokePaths, arrowHead, markerLoop, FILTERS } = K;
const { T, families, mono, chalkPanel, chalkSvg, chalkAttr, ringImg, pips } = R7;
const { headId, GRAY, CASE } = R9;
const { cond, body, cap, face, WALL, phone, ct, f1 } = R10;
const S = K.S;
const D = JSON.parse(fs.readFileSync(path.join(S, 'r11/r11.json'), 'utf8'));
const ME = D.me, OPP = D.opp;

// ---------- data ----------
const sgn = (x) => (x >= 0 ? '+' : '−') + f1(Math.abs(x));
const clockOf = (iso) => ct(iso).replace(/[ap]$/, '');
const starters = (m, ab) => m.teams[ab].players.filter((p) => p.starter);
const who = (m, ab, name) => m.teams[ab].players.find((p) => p.name === name);
const margin = (m) => m.teams[ME].total - m.teams[OPP].total;
const projMargin = (m) => m.teams[ME].proj - m.teams[OPP].proj;
const tone = (x) => (x > 0.05 ? C.green : x < -0.05 ? C.red : T.ink);
// kickoff windows for both teams' starters
const WIN = [
  { key: 'thu', label: 'Thu', has: (k) => k < '2026-11-14' },
  { key: 'mun', label: '8:30a', has: (k) => k === '2026-11-15T14:30:00Z' },
  { key: 'noon', label: '12p', has: (k) => k === '2026-11-15T18:00:00Z' },
  { key: 'late', label: '3p', has: (k) => k >= '2026-11-15T21:00:00Z' && k < '2026-11-16T00:00:00Z' },
  { key: 'snf', label: 'SNF', has: (k) => k >= '2026-11-16T00:00:00Z' && k < '2026-11-16T12:00:00Z' },
  { key: 'mon', label: 'Mon', has: (k) => k >= '2026-11-17T00:00:00Z' },
];
function windows(m) {
  const all = [ME, OPP].flatMap((ab) => starters(m, ab).map((p) => ({ ...p, ab })));
  const placed = all.filter((p) => p.kick && WIN.some((w) => w.has(p.kick)));
  if (placed.length !== all.length) throw new Error('a starter falls outside the kickoff windows');
  const ws = WIN.map((w) => {
    const ps = all.filter((p) => w.has(p.kick));
    const state = ps.every((p) => p.state === 'post') ? 'done' : ps.some((p) => p.state === 'in' || p.state === 'post') ? 'now' : 'later';
    const sum = (ab) => ps.filter((p) => p.ab === ab).reduce((s, p) => s + (p.pts || 0), 0);
    const left = (ab) => ps.filter((p) => p.ab === ab && p.state !== 'post').length;
    return { ...w, state, net: sum(ME) - sum(OPP), me: left(ME), them: left(OPP) };
  });
  const nowI = ws.findIndex((w) => w.state === 'now');
  const ring = nowI >= 0 ? nowI : ws.findIndex((w) => w.state === 'later');
  return { ws, ring };
}
const prep = (m) => {
  const t = new Date(m.now).getTime();
  const sunday = new Date(t - 6 * 3600e3).getUTCDay() === 0;
  return {
    ...m,
    t,
    clock: clockOf(m.now),
    when: ct(m.now),
    date: sunday ? 'Sunday, November 15' : 'Monday, November 16',
    dateShort: sunday ? 'Sun 15' : 'Mon 16',
    W: windows(m),
    jw: who(m, ME, D.clip03.a),
    jm: who(m, ME, D.clip03.b),
  };
};
const MOMENTS = D.moments.map(prep);
const ALERTS = (D.alerts || []).map(prep);
const LOCK3 = ct(D.clip03.lock);
const later = (m, ab) => starters(m, ab).filter((p) => p.state === 'pre');
const firstKick = (m) => Math.min(...[ME, OPP].flatMap((ab) => later(m, ab).map((p) => new Date(p.kick).getTime())));
const minsTo = (m) => Math.round((firstKick(m) - m.t) / 60e3);
const record = (ab, m) => {
  if (m.id !== 'Final') return D.records[ab];
  const [w, l] = D.records[ab].split('–').map(Number);
  const won = ab === ME ? margin(m) > 0 : margin(m) < 0;
  return `${w + (won ? 1 : 0)}–${l + (won ? 0 : 1)}`;
};

// ---------- small parts ----------
const short = (n) => ({ 'Jameson Williams': 'Jam. Williams', 'Jakobi Meyers': 'Meyers' })[n] || n;
const status = (p) => (p.state === 'post' ? 'final' : p.state === 'in' ? p.detail : `${ct(p.kick)}`);
const stamp = (ok, t) => `<span style="display: inline-flex; align-items: center; gap: 5px; height: 26px; padding: 0 9px; border-radius: 5px; border: 2px solid ${ok ? C.green : C.red}; color: ${ok ? C.green : C.red}; font-family: ${T.cond}; font-size: 18px; font-weight: 800; letter-spacing: 0.6px; text-transform: uppercase; white-space: nowrap; transform: rotate(-3deg)">${ok ? '✓' : '✗'} ${t}</span>`;
const youRing = (size) => `box-shadow: 0 0 0 2px #0B0B0D, 0 0 0 ${size > 30 ? 4 : 3.5}px ${T.you}`;
const DEFS = `<svg aria-hidden="true" width="0" height="0" style="position: absolute"><defs>${FILTERS}</defs></svg>`;
const markerSvg = (w, h, d, style) => `<svg aria-hidden="true" width="${w}" height="${h}" style="position: absolute; ${style}; pointer-events: none; overflow: visible; z-index: 4">${F.ink(d)}</svg>`;

// the Lock Screen activity: film black with grain (the island can't take a background; this can)
const BW = 408, BH = 160, PAD = 14;
function banner(inner, label) {
  return `<section aria-label="${label}" style="position: absolute; left: 11px; top: ${818 - BH}px; width: ${BW}px; height: ${BH}px; border-radius: 24px; overflow: hidden; background: #0B0B0D; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.08), 0 10px 30px rgba(0,0,0,0.4); color: ${T.ink}; z-index: 3">
  <svg aria-hidden="true" width="${BW}" height="${BH}" style="position: absolute; left: 0; top: 0; pointer-events: none"><rect width="${BW}" height="${BH}" filter="url(#grain)" opacity="0.10"></rect></svg>
  ${inner}
</section>`;
}

// the kickoff windows in chalk: done windows carry the net, the one on now (or next) is ringed
function strip(m, w, h, o = {}) {
  const { ws, ring } = m.W, cw = (w - 16) / ws.length;
  const cells = ws.map((x, i) => {
    const cx = 8 + i * cw;
    const value = x.state === 'done'
      ? cond(x.net === 0 ? '0' : sgn(x.net).replace('.0', ''), 19, { w: 700, color: tone(x.net) })
      : cond(`${x.me}<span style="color: ${T.muted}; font-weight: 600; font-size: 14px"> v </span>${x.them}`, 19, { w: 700, color: x.state === 'now' ? T.ink : T.sub });
    return `<div style="position: absolute; left: ${cx.toFixed(1)}px; width: ${cw.toFixed(1)}px; top: 0; height: ${h}px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px">
    <span style="font-family: ${T.hand}; font-size: 17px; font-weight: 700; line-height: 1; color: ${x.state === 'done' ? T.chalkMuted : T.chalk}">${x.label}${x.state === 'done' ? ' ✓' : ''}</span>
    ${value}
  </div>`;
  }).join('');
  const r = ring < 0 ? '' : strokePaths(rEllipse(8 + ring * cw + cw / 2, h / 2, cw + 4, h - 6, { seed: 5 + ring, roughness: 1.1 }), T.chalk, 1.8, chalkAttr(0.75));
  return chalkPanel(o.style || 'left: 0; top: 0', w, h, `${chalkSvg(w, h, r)}${cells}`, { yard: false });
}

// ---------- A: score first ----------
function scoreboard(m, top) {
  const mg = margin(m), final = m.id === 'Final';
  const side = (ab, mine) => {
    const tm = m.teams[ab];
    const num = cond(f1(tm.total), 42, { w: 700, color: mine ? T.ink : T.sub });
    const pic = logo(ab, 40, mine ? youRing(40) : '');
    return `<div style="display: flex; align-items: center; gap: 10px; ${mine ? '' : 'flex-direction: row-reverse'}">${pic}<span style="display: flex; flex-direction: column; align-items: ${mine ? 'flex-start' : 'flex-end'}; gap: 3px">${num}${cap(`${ab} · ${record(ab, m)}`, { color: T.muted })}</span></div>`;
  };
  const chip = final ? F.chip(mg > 0 ? 'sg' : 'sb', `${mg > 0 ? 'W' : 'L'} ${sgn(mg)}`) : F.chip(mg > 0.05 ? 'g' : mg < -0.05 ? 'b' : 'n', `${mg >= 0 ? '▲' : '▼'} ${f1(Math.abs(mg))}`);
  const sub = final ? '' : `Proj ${sgn(projMargin(m))}`;
  return `<div style="position: absolute; left: ${PAD}px; right: ${PAD}px; top: ${top}px; height: 60px; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center">
  ${side(ME, true)}
  <div style="display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 0 4px">${chip}${sub ? cap(sub, { color: T.sub }) : ''}</div>
  <div style="justify-self: end">${side(OPP, false)}</div>
</div>`;
}
function topLine(m) {
  const left = m.id === 'Final' ? `Wk 10 · Final` : `Wk 10 · ${ME} v ${OPP}`;
  const right = m.phase === 'pre' ? `Kickoff 8:30a · ${minsTo(m)} min`
    : m.id === 'SunEnd' ? `Monday: ${later(m, ME).length} v ${later(m, OPP).length} left`
      : m.id === 'Final' ? `Mon ${m.when}` : `Live · ${m.when}`;
  return `<div style="position: absolute; left: ${PAD}px; right: ${PAD}px; top: 12px; display: flex; justify-content: space-between; align-items: baseline">${cap(left, { color: T.muted })}${cap(right, { color: m.phase === 'pre' || m.id === 'SunEnd' ? T.ink : T.sub, w: m.phase === 'pre' || m.id === 'SunEnd' ? 700 : 500 })}</div>`;
}
function lockA(m) {
  const mark = m.id === 'Final' && margin(m) > 0 ? markerSvg(120, 56, markerLoop(60, 28, 43, 19, { size: 3.2, seed: 4, rot: -2.4 }), `left: ${BW / 2 - 60}px; top: 34px`) : '';
  return banner(`${topLine(m)}
  ${scoreboard(m, 32)}
  ${mark}
  ${strip(m, BW - 2 * PAD, 52, { style: `left: ${PAD}px; top: ${BH - PAD - 52}px` })}`, `Film Room Live Activity, direction A: ${ME} ${f1(m.teams[ME].total)}, ${OPP} ${f1(m.teams[OPP].total)}`);
}

// ---------- B: calls first ----------
function scoreBar(m) {
  const mg = margin(m), final = m.id === 'Final';
  const chip = final ? F.chip(mg > 0 ? 'sg' : 'sb', `${mg > 0 ? 'W' : 'L'} ${sgn(mg)}`) : F.chip(mg > 0.05 ? 'g' : mg < -0.05 ? 'b' : 'n', `${mg >= 0 ? '▲' : '▼'} ${f1(Math.abs(mg))}`);
  const right = m.phase === 'pre' ? `8:30a · ${minsTo(m)} min` : m.id === 'SunEnd' ? `Mon: ${later(m, ME).length} v ${later(m, OPP).length} left` : m.id === 'Final' ? 'Final' : `Live · ${m.when}`;
  return `<div style="position: absolute; left: ${PAD}px; right: ${PAD}px; top: 12px; height: 28px; display: flex; align-items: center; gap: 7px">
  ${logo(ME, 26, youRing(26))}${cond(f1(m.teams[ME].total), 24, { w: 700 })}
  ${chip}
  ${cond(f1(m.teams[OPP].total), 24, { w: 700, color: T.sub })}${logo(OPP, 26)}
  <span style="margin-left: auto">${cap(right, { color: m.phase === 'pre' || m.id === 'SunEnd' ? T.ink : T.sub, w: m.phase === 'pre' || m.id === 'SunEnd' ? 700 : 500 })}</span>
</div>`;
}
function faceOff(m, w, h) {
  // two columns: the player you started (ringed) and the one you benched (grayed), points under each
  const a = m.jw, b = m.jm;
  const lead = (a.pts || 0) - (b.pts || 0), started = a.state !== 'pre' || b.state !== 'pre';
  const ringCol = !started || lead >= 0 ? C.green : C.red;
  const pts = (p, col, cx) => p.pts == null ? '' : `<div style="position: absolute; left: ${cx - 30}px; width: 60px; top: 62px; text-align: center; font-family: ${T.cond}; font-size: 21px; font-weight: 700; line-height: 1; color: ${col}">${f1(p.pts)}</div>`;
  const note = !started
    ? `<div style="position: absolute; left: 52px; top: ${h - 29}px; font-family: ${T.hand}; font-size: 21px; font-weight: 700; color: ${C.green}; white-space: nowrap">start him</div>`
    : `<div style="position: absolute; left: 70px; top: 26px; width: 30px; text-align: center; font-family: ${T.hand}; font-size: 26px; font-weight: 700; color: ${T.chalkMuted}">v</div>`;
  const arrow = !started ? strokePaths(rPath(`M50 ${h - 17} Q34 ${h - 17} 33 ${h - 30}`, { seed: 4 }).concat([arrowHead(33, h - 33, -1.65, 7)]), C.green, 1.8, chalkAttr(0.9)) : '';
  return `${chalkSvg(w, h, arrow)}
<div style="position: absolute; left: 9px; top: 3px">${ringImg(headId(a.pid, a.name), 44, ringCol, { seed: 3 })}</div>
${pts(a, T.ink, 37)}
<div style="position: absolute; right: 13px; top: 6px">${ringImg(headId(b.pid, b.name), 34, T.chalk, { seed: 6, img: GRAY })}</div>
${pts(b, T.sub, w - 36)}
${note}`;
}
function lockB(m) {
  const a = m.jw, b = m.jm, settled = a.state === 'post' && b.state === 'post', started = a.state !== 'pre' || b.state !== 'pre';
  const lead = (a.pts || 0) - (b.pts || 0);
  const pw = 164, ph = BH - 2 * PAD - 36;
  const head = !started ? `Clip 03 · locked ${LOCK3}` : settled ? 'Clip 03 · settled' : 'Clip 03 · live';
  const verdict = !started
    ? `<div style="display: flex; align-items: center; gap: 10px">${F.chip('g', '▲ ' + f1(CASE.edge))}${pips(2, 4)}</div>`
    : settled
      ? `<div style="display: flex; align-items: center; gap: 10px">${stamp(lead > 0, sgn(lead))}<span style="display: flex; flex-direction: column; gap: 2px">${cap(lead > 0 ? 'Right' : 'Wrong', { color: T.ink, w: 700 })}${cap('Graded Tue', { color: T.sub })}</span></div>`
      : `<div style="display: flex; align-items: center; gap: 8px">${F.chip(lead >= 0 ? 'g' : 'b', `${lead >= 0 ? '▲' : '▼'} ${f1(Math.abs(lead))}`)}${body(`Meyers ${status(b)}`, { size: 13.5 })}</div>`;
  return banner(`${scoreBar(m)}
  ${chalkPanel(`left: ${PAD - 4}px; top: ${BH - PAD + 4 - ph}px`, pw, ph, faceOff(m, pw, ph), { yard: false })}
  <div style="position: absolute; left: ${PAD + pw + 6}px; right: ${PAD}px; top: ${BH - PAD - ph + 4}px; height: ${ph - 4}px; display: flex; flex-direction: column; gap: 3px">
    ${cap(head, { color: started && !settled ? T.ink : T.muted, w: started && !settled ? 700 : 500 })}
    ${cond('Start ' + short(a.name), 25, { style: 'margin-top: 2px' })}
    ${body(`over Meyers${started ? '' : ' · 8:30a Munich'}`, { size: 14 })}
    <div style="margin-top: auto">${verdict}</div>
  </div>`, `Film Room Live Activity, direction B: clip 03, ${short(a.name)} over Meyers`);
}

// ---------- the Lock Screen ----------
const V = (a) => `rgba(255,255,255,${a})`;
function lockScreen(m, inner) {
  return phone(`${DEFS}${WALL}
<div aria-hidden="true" style="position: absolute; inset: 0; background: rgba(0,0,0,0.12)"></div>
<div style="position: absolute; left: 0; right: 0; top: 72px; text-align: center; font-size: 20px; font-weight: 600; color: ${V(0.85)}; z-index: 2">${m.date}</div>
<div style="position: absolute; left: 0; right: 0; top: 92px; text-align: center; font-size: 112px; font-weight: 600; letter-spacing: -3px; line-height: 1.05; color: ${V(0.92)}; z-index: 2">${m.clock}</div>
${inner}
<div aria-hidden="true" style="position: absolute; left: 46px; top: 836px; width: 50px; height: 50px; border-radius: 50%; background: rgba(255,255,255,0.14)"></div>
<div aria-hidden="true" style="position: absolute; right: 46px; top: 836px; width: 50px; height: 50px; border-radius: 50%; background: rgba(255,255,255,0.14)"></div>`);
}

// ---------- the Dynamic Island: compact and minimal, shared by A and B ----------
const IW = 62.33, IH = 36.67, CAM = 126, MINW = 45;
function compact(m, s) {
  const mg = margin(m);
  const n = (x, col) => `<span style="font-family: ${T.cond}; font-size: ${18 * s}px; font-weight: 800; line-height: 1; color: ${col}; letter-spacing: 0.2px">${f1(x)}</span>`;
  return `<div role="img" aria-label="${ME} ${f1(m.teams[ME].total)}, ${OPP} ${f1(m.teams[OPP].total)}" style="position: relative; width: ${(2 * IW + CAM) * s}px; height: ${IH * s}px; border-radius: ${(IH / 2) * s}px; background: #000000; box-shadow: 0 0 0 ${s}px rgba(139,124,255,0.35)">
  <div style="position: absolute; left: ${7 * s}px; top: 0; width: ${(IW - 7) * s}px; height: 100%; display: flex; align-items: center; justify-content: space-between">${logo(ME, 22 * s)}${n(m.teams[ME].total, tone(mg))}</div>
  <div style="position: absolute; right: ${7 * s}px; top: 0; width: ${(IW - 7) * s}px; height: 100%; display: flex; align-items: center; justify-content: space-between">${n(m.teams[OPP].total, T.ink)}${logo(OPP, 22 * s)}</div>
</div>`;
}
function minimal(m, s) {
  const mg = margin(m), whole = Math.round(Math.abs(mg));
  const ours = `<div style="width: ${MINW * s}px; height: 100%; display: flex; align-items: center; justify-content: center"><span style="font-family: ${T.cond}; font-size: ${18 * s}px; font-weight: 800; line-height: 1; color: ${tone(mg)}">${mg >= 0 ? '▲' : '▼'}${whole}</span></div>`;
  // another app's activity, detached: a blank glyph, not a real app
  const other = `<div aria-label="another app's Live Activity" style="width: ${IH * s}px; height: ${IH * s}px; border-radius: 50%; background: #000000; display: flex; align-items: center; justify-content: center"><svg width="${16 * s}" height="${16 * s}" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="9" r="6" fill="none" stroke="#FF9F0A" stroke-width="2"></circle><path d="M8 9 V5.5 M6.5 1.5 h3" stroke="#FF9F0A" stroke-width="2" stroke-linecap="round"></path></svg></div>`;
  return `<div role="img" aria-label="Minimal: ${mg >= 0 ? 'up' : 'down'} ${whole}" style="display: flex; align-items: center; gap: ${7 * s}px">
  <div style="width: ${(MINW + CAM) * s}px; height: ${IH * s}px; border-radius: ${(IH / 2) * s}px; background: #000000; display: flex; box-shadow: 0 0 0 ${s}px rgba(139,124,255,0.35)">${ours}</div>
  ${other}
</div>`;
}
const ISLAND_IDS = ['Pre', 'Early', 'Late'];
function islandBoard() {
  const s = 1.5, ctx = MOMENTS.find((m) => m.id === 'Early');
  const ctxH = 150;
  const context = `<div style="position: relative; width: 430px; height: ${ctxH}px; overflow: hidden; border-radius: 0 0 28px 28px">
  ${WALL.replace('height="932"', `height="${ctxH}"`)}
  <span style="position: absolute; left: 50px; top: 19px; font-size: 17px; font-weight: 600; color: #FFFFFF">${ctx.clock}</span>
  <svg aria-hidden="true" width="30" height="14" style="position: absolute; right: 30px; top: 21px"><rect x="0" y="1" width="25" height="12" rx="3.5" fill="none" stroke="rgba(255,255,255,0.5)" stroke-width="1"></rect><rect x="2" y="3" width="17" height="8" rx="2" fill="#FFFFFF"></rect><rect x="26.5" y="5" width="1.8" height="4" rx="0.9" fill="rgba(255,255,255,0.5)"></rect></svg>
  <div style="position: absolute; left: ${(430 - (2 * IW + CAM)) / 2}px; top: 11px">${compact(ctx, 1)}</div>
  <div style="position: absolute; left: 33px; top: 76px; display: flex; gap: 36px">${[0, 1, 2, 3].map(() => '<div style="width: 64px; height: 64px; border-radius: 15px; background: rgba(255,255,255,0.10)"></div>').join('')}</div>
  <div style="position: absolute; left: 16px; bottom: 10px">${mono(`Home Screen · ${ctx.when} · actual size`, { color: T.sub })}</div>
</div>`;
  const rows = ISLAND_IDS.map((id) => {
    const m = MOMENTS.find((x) => x.id === id);
    const what = m.phase === 'pre' ? 'pregame' : 'live';
    return `<div style="display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 18px 0 6px; border-top: 1px solid ${T.line}">
    <div style="align-self: stretch; padding: 0 22px; display: flex; justify-content: space-between">${mono(`${m.when} · ${what}`, { color: T.ink, w: 700 })}${mono('1.5×', { color: T.muted })}</div>
    ${mono('Compact', { color: T.muted, style: 'align-self: flex-start; padding-left: 22px' })}
    ${compact(m, s)}
    ${mono('Minimal · with another app’s activity', { color: T.muted, style: 'align-self: flex-start; padding-left: 22px; margin-top: 4px' })}
    ${minimal(m, s)}
  </div>`;
  }).join('');
  const inner = `${DEFS}<div style="position: absolute; inset: 0; background: ${T.bg}"></div>
<div style="position: relative; display: flex; flex-direction: column; gap: 14px">${context}<div style="display: flex; flex-direction: column; gap: 8px">${rows}</div>
<div style="padding: 6px 22px 0">${mono('Shared by directions A and B', { color: T.muted })}</div></div>`;
  return `<div style="width: 430px; height: ${ISLAND_H}px; position: relative; overflow: hidden; background: ${T.bg}; color: ${T.ink}; font-family: -apple-system, system-ui, 'SF Pro Text', 'Helvetica Neue', sans-serif; font-variant-numeric: tabular-nums">${inner}</div>`;
}
const ISLAND_H = 900;

// ---------- the Dynamic Island, expanded (direction A): on a long press, and on every alert ----------
// The island is always black. The camera sits top center; leading and trailing flank it, the
// center region sits under it, the bottom spans the width. Corner radius is approximate.
const EW = 408, EH = 160, ER = 44, CAMX = (EW - CAM) / 2, SH = 46;
function eventRow(m, ev) {
  const top = ev.movers[0], p = who(m, top.team, top.name);
  const whose = top.team === ME ? `Your ${p.pos}` : `${OPP}'s ${p.pos}`;
  return `<div style="position: absolute; left: 16px; right: 16px; top: ${EH - 14 - SH}px; height: ${SH}px; display: flex; align-items: center; gap: 10px; border-top: 1px solid ${T.line}">
  ${face(p, 34, top.team === ME ? youRing(34) : '')}
  <span style="display: flex; flex-direction: column; gap: 3px; min-width: 0">${cond(`${p.name} ${top.delta > 0 ? '+' : '−'}${f1(Math.abs(top.delta))}`, 20, { w: 700 })}${body(`${whose} · ${p.nfl} · ${p.detail}`, { size: 12.5 })}</span>
  <span style="margin-left: auto; display: flex; flex-direction: column; align-items: flex-end; gap: 4px">${cap(`${sgn(ev.before)} → ${sgn(ev.after)}`, { color: T.ink, w: 700 })}${cap(m.when, { color: T.sub })}</span>
</div>`;
}
function expanded(m, o = {}) {
  const mg = margin(m), ev = m.event;
  const side = (ab, mine) => `<div style="position: absolute; ${mine ? 'left' : 'right'}: 18px; top: 13px; display: flex; align-items: center; gap: 9px; ${mine ? '' : 'flex-direction: row-reverse'}">
    ${logo(ab, 34, mine ? youRing(34) : '')}
    <span style="display: flex; flex-direction: column; align-items: ${mine ? 'flex-start' : 'flex-end'}; gap: 3px">${cond(f1(m.teams[ab].total), 32, { w: 700, color: mine ? T.ink : T.sub })}${cap(`${ab} · ${record(ab, m)}`, { color: T.muted })}</span>
  </div>`;
  const chip = F.chip(mg > 0.05 ? 'g' : mg < -0.05 ? 'b' : 'n', `${mg >= 0 ? '▲' : '▼'} ${f1(Math.abs(mg))}`);
  const lines = ev ? [cap('Lead change', { color: T.ink, w: 700 })]
    : m.phase === 'pre' ? [cap(`Proj ${sgn(projMargin(m))}`, { color: T.sub }), cap(`Kick in ${minsTo(m)} min`, { color: T.ink, w: 700 })]
      : [cap(`Proj ${sgn(projMargin(m))}`, { color: T.sub })];
  const center = `<div style="position: absolute; left: ${CAMX}px; width: ${CAM}px; top: ${IH + 3}px; display: flex; flex-direction: column; align-items: center; gap: 3px">${chip}${lines.join('')}</div>`;
  const bottom = ev ? eventRow(m, ev) : strip(m, EW - 28, SH, { style: `left: 14px; top: ${EH - 14 - SH}px` });
  return `<section aria-label="Film Room Live Activity, expanded: ${ME} ${f1(m.teams[ME].total)}, ${OPP} ${f1(m.teams[OPP].total)}${ev ? ', lead change' : ''}" style="position: relative; width: ${EW}px; height: ${EH}px; border-radius: ${ER}px; background: #000000; overflow: hidden; color: ${T.ink}">
  ${o.cam ? `<div aria-hidden="true" style="position: absolute; left: ${CAMX}px; top: 0; width: ${CAM}px; height: ${IH}px; border-radius: ${IH / 2}px; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.16)"></div>` : ''}
  ${side(ME, true)}${side(OPP, false)}${center}${bottom}
</section>`;
}
const EXP_IDS = ['Pre', 'Early', 'Late'];
function expandedBoard() {
  const rows = EXP_IDS.map((id) => {
    const m = MOMENTS.find((x) => x.id === id);
    return `<div style="display: flex; flex-direction: column; gap: 12px; padding: 18px 0 10px; border-top: 1px solid ${T.line}">
    <div style="padding: 0 22px; display: flex; justify-content: space-between">${mono(`${m.when} · ${m.phase === 'pre' ? 'pregame' : 'live'} · long press`, { color: T.ink, w: 700 })}${mono('1×', { color: T.muted })}</div>
    <div style="padding-left: 11px">${expanded(m, { cam: true })}</div>
  </div>`;
  }).join('');
  const inner = `${DEFS}<div style="position: absolute; inset: 0; background: ${T.bg}"></div>
<div style="position: relative; display: flex; flex-direction: column; padding-top: 10px">${rows}
<div style="padding: 10px 22px 0; display: flex; flex-direction: column; gap: 6px">${mono('Direction A · the island is always black', { color: T.muted })}${mono('Outlined: where the camera sits', { color: T.muted })}</div></div>`;
  return `<div style="width: 430px; height: ${EXP_H}px; position: relative; overflow: hidden; background: ${T.bg}; color: ${T.ink}; font-family: -apple-system, system-ui, 'SF Pro Text', 'Helvetica Neue', sans-serif; font-variant-numeric: tabular-nums">${inner}</div>`;
}
const EXP_H = 720;
// the alert, as it lands on the Home Screen: the island opens to the expanded view (blank tiles: no real apps)
function alertBoard(m) {
  const tile = (x, y) => `<div aria-hidden="true" style="position: absolute; left: ${x}px; top: ${y}px; width: 64px; height: 64px; border-radius: 15px; background: rgba(255,255,255,0.10)"></div>`;
  const tiles = [0, 1, 2, 3, 4].flatMap((r) => [33, 133, 233, 333].map((x) => tile(x, 210 + r * 100))).join('');
  const dock = `<div aria-hidden="true" style="position: absolute; left: 14px; right: 14px; top: 812px; height: 92px; border-radius: 34px; background: rgba(255,255,255,0.10)"></div>${[33, 133, 233, 333].map((x) => tile(x, 826)).join('')}`;
  return phone(`${DEFS}${WALL}${tiles}${dock}<div style="position: absolute; left: 11px; top: 11px; z-index: 19; box-shadow: 0 12px 40px rgba(0,0,0,0.55); border-radius: ${ER}px">${expanded(m)}</div>`);
}

function boards() {
  const out = MOMENTS.flatMap((m) => [
    { file: `LA-${m.id}-A.dc.html`, title: `${m.title} · Lock Screen, A: score first`, body: lockScreen(m, lockA(m)), h: 932 },
    { file: `LA-${m.id}-B.dc.html`, title: `${m.title} · Lock Screen, B: calls first`, body: lockScreen(m, lockB(m)), h: 932 },
  ]);
  out.push({ file: 'LA-Island.dc.html', title: 'Dynamic Island · compact and minimal (shared by A and B)', body: islandBoard(), h: ISLAND_H });
  out.push({ file: 'LA-Expanded.dc.html', title: 'Dynamic Island · expanded, A: on a long press', body: expandedBoard(), h: EXP_H });
  ALERTS.forEach((m) => out.push({ file: `LA-${m.id}-Alert.dc.html`, title: `${m.when} · alert: lead change, expanded over the Home Screen`, body: alertBoard(m), h: 932 }));
  return out.map((b) => ({ ...b, families }));
}

module.exports = { boards, MOMENTS, ALERTS, D, DEFS, compact, minimal, expanded, eventRow, strip, margin, projMargin, tone, sgn, record, minsTo, youRing, lockScreen, lockA, IW, IH, CAM, MINW, EW, EH, ER, SH };
