// Round 10: the widgets, in the Film Room + chalk system, for week 10 of 2026.
// Three moments of the week (Wednesday, Sunday before the first lock, Sunday during games), each
// drawn three ways: a home screen with medium A (film type), medium B (a chalk panel) and small
// (the matchup); a home screen with the large widget; and the Lock Screen set, in grayscale.
// Data: r10/r10.json (r10_data.py) and round 9's case. Sizes are an iPhone 14 Pro Max's (430 × 932).
const fs = require('fs');
const path = require('path');
const K = require('./core');
const F = require('./c_film');
const R7 = require('./r7');
const R9 = require('./r9');
const { C, logo, blob, rEllipse, rPath, strokePaths, arrowHead, FILTERS } = K;
const { T, families, mono, chalkPanel, chalkSvg, chalkAttr, ringImg, pips } = R7;
const { headId, GRAY, CASE } = R9;
const S = K.S;
const D = JSON.parse(fs.readFileSync(path.join(S, 'r10/r10.json'), 'utf8'));

// ---------- data ----------
const f1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
const ct = (iso) => { const d = new Date(iso); const h = (d.getUTCHours() + 24 - 6) % 24; const m = d.getUTCMinutes(); return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''}${h < 12 ? 'a' : 'p'}`; };
const SHORT = { 'Kenneth Walker III': 'Walker', 'Javonte Williams': 'Javonte W.', 'Jameson Williams': 'Jameson W.', 'Giants D/ST': 'Giants D/ST', 'Josh Allen': 'Allen', 'Chuba Hubbard': 'Hubbard', 'Garrett Wilson': 'Wilson', 'Matt Gay': 'Gay', 'Zay Flowers': 'Flowers', 'Colston Loveland': 'Loveland' };
const short = (n) => SHORT[n] || n;
const by = (n) => D.starters.find((s) => s.name === n);
const JW = by('Jameson Williams'), GW = by('Garrett Wilson'), LV = by('Colston Loveland');
const MARGIN = D.me.proj - D.them.proj;
const LOCK3 = ct(D.lockClip03), LOCKW = ct(D.lockWilson);
const dayCT = (iso) => new Date(new Date(iso).getTime() - 6 * 3600e3).getUTCDay();
const GAME = 3.5 * 3600e3; // a game window, kickoff to final, for "done" on the schedule (no live data)
// kickoff windows for your starters: Thursday, Munich, Sunday early and late, Monday
const WINDOWS = [
  { key: 'thu', label: 'Thu', at: '2026-11-13T01:15:00Z' },
  { key: 'mun', label: 'Sun 8:30a', at: '2026-11-15T14:30:00Z' },
  { key: 'noon', label: 'Sun 12p', at: '2026-11-15T18:00:00Z' },
  { key: 'late', label: 'Sun 3p', at: ['2026-11-15T21:05:00Z', '2026-11-15T21:25:00Z'] },
  { key: 'mon', label: 'Mon', at: '2026-11-17T01:15:00Z' },
].map((w) => ({ ...w, players: D.starters.filter((s) => s.kick && [].concat(w.at).includes(s.kick)) }));
if (WINDOWS.reduce((n, w) => n + w.players.length, 0) !== D.starters.filter((s) => s.kick).length) throw new Error('a starter falls outside the kickoff windows');

const MOMENTS = [
  { id: 'Mid', now: '2026-11-11T15:00:00Z', clock: '9:00', date: 'Wednesday, November 11', dateShort: 'Wed 11', title: 'Wednesday 9:00a · midweek' },
  { id: 'Pre', now: '2026-11-15T13:00:00Z', clock: '7:00', date: 'Sunday, November 15', dateShort: 'Sun 15', title: 'Sunday 7:00a · before the first lock' },
  { id: 'Live', now: '2026-11-15T19:20:00Z', clock: '1:20', date: 'Sunday, November 15', dateShort: 'Sun 15', title: 'Sunday 1:20p · during games' },
].map((m) => {
  const t = new Date(m.now).getTime();
  const st = (s) => (!s.kick ? 'bye' : t >= new Date(s.kick).getTime() + GAME ? 'done' : t >= new Date(s.kick).getTime() ? 'playing' : 'later');
  const g = { done: [], playing: [], later: [], bye: [] };
  D.starters.forEach((s) => g[st(s)].push(s));
  return { ...m, t, g, toLock: Math.round((new Date(D.lockClip03).getTime() - t) / 60e3), locked: t >= new Date(D.lockClip03).getTime(), set: D.starters.length - 3 };
});

// ---------- small parts ----------
const cond = (t, size, o = {}) => `<span style="font-family: ${T.cond}; font-size: ${size}px; font-weight: ${o.w || 800}; line-height: ${o.lh || 1}; text-transform: uppercase; letter-spacing: 0.2px; color: ${o.color || T.ink}; white-space: nowrap; ${o.style || ''}">${t}</span>`;
const body = (t, o = {}) => `<span style="font-size: ${o.size || 13.5}px; line-height: 1.25; color: ${o.color || T.sub}; white-space: nowrap; ${o.style || ''}">${t}</span>`;
const cap = (t, o = {}) => mono(t, { size: 11, ...o });
const sq = (s, size, style = '') => `<img src="${blob(headId(s.pid, s.name))}" alt="" style="width: ${size}px; height: ${size}px; border-radius: ${Math.round(size / 4)}px; object-fit: ${/D\/ST/.test(s.name) ? 'contain' : 'cover'}; object-position: 50% 15%; background: #1C1C1F; flex-shrink: 0; display: block; ${style}">`;
const face = (s, size, style = '') => `<img src="${blob(headId(s.pid, s.name))}" alt="" style="width: ${size}px; height: ${size}px; border-radius: 50%; object-fit: cover; object-position: 50% 12%; background: #1C1C1F; flex-shrink: 0; display: block; ${style}">`;
const lockGlyph = (size = 13, col = T.ink) => `<svg aria-hidden="true" width="${size}" height="${size + 2}" viewBox="0 0 12 14" style="display: inline-block; flex-shrink: 0"><rect x="1.5" y="6" width="9" height="7" rx="1.6" fill="${col}"></rect><path d="M3.6 6 V4.2 a2.4 2.4 0 0 1 4.8 0 V6" fill="none" stroke="${col}" stroke-width="1.5"></path></svg>`;

// the call line: edge chip and conviction (made up until the engine makes calls)
const edge = () => `<span style="display: inline-flex; align-items: center; gap: 7px">${F.chip('g', '▲ ' + f1(CASE.edge))}${pips(2, 4)}</span>`;

// a widget on the home screen: film ground with grain, the app's name under it
const WR = 22;
function widget(x, y, w, h, inner, o = {}) {
  return `<section aria-label="${o.label}" style="position: absolute; left: ${x}px; top: ${y}px; width: ${w}px; height: ${h}px; border-radius: ${WR}px; overflow: hidden; background: #0B0B0D; box-shadow: 0 10px 28px rgba(0,0,0,0.38), inset 0 0 0 1px rgba(255,255,255,0.07); color: ${T.ink}">
  <svg aria-hidden="true" width="${w}" height="${h}" style="position: absolute; left: 0; top: 0; pointer-events: none"><rect width="${w}" height="${h}" filter="url(#grain)" opacity="0.10"></rect></svg>
  ${inner}
</section>
<div aria-hidden="true" style="position: absolute; left: ${x}px; top: ${y + h + 6}px; width: ${w}px; text-align: center; font-size: 12px; font-weight: 500; color: rgba(255,255,255,0.85); text-shadow: 0 1px 2px rgba(0,0,0,0.4)">Film Room</div>`;
}
const at = (x, y, inner, style = '') => `<div style="position: absolute; left: ${x}px; top: ${y}px; ${style}">${inner}</div>`;

// ---------- small: the matchup ----------
function small(m) {
  const head = `<div style="display: flex; align-items: center; gap: 6px">${logo('LT', 26, `box-shadow: 0 0 0 1.5px ${T.you}`)}${body('vs', { size: 12, color: T.muted })}${logo(D.opp, 26)}<span style="margin-left: auto">${cap('Wk 10')}</span></div>`;
  if (m.id === 'Live') {
    return `<div style="position: absolute; inset: 14px 14px 14px 14px; display: flex; flex-direction: column; gap: 4px">
  ${head}
  <div style="margin-top: 8px; display: flex; align-items: baseline; gap: 6px">${cond(String(m.g.playing.length), 54)}${cond('playing', 20, { w: 700, color: T.sub })}</div>
  ${body(`${m.g.done.length} done · ${m.g.later.length} later`, { size: 13 })}
  <div style="margin-top: auto">${cap('Score: Lock Screen', { color: T.sub })}</div>
</div>`;
  }
  return `<div style="position: absolute; inset: 14px; display: flex; flex-direction: column; gap: 2px">
  ${head}
  <div style="margin-top: 8px">${cap('Projected margin')}</div>
  ${cond((MARGIN >= 0 ? '+' : '−') + f1(Math.abs(MARGIN)), 50)}
  ${body(`${f1(D.me.proj)} – ${f1(D.them.proj)}`, { size: 13 })}
  <div style="margin-top: auto">${cap(m.id === 'Mid' ? `Last wk W +${f1(D.lastWeek.margin)}` : `First lock ${LOCK3}`, { color: T.sub })}</div>
</div>`;
}

// ---------- medium A: film type only ----------
function headsUps(m) {
  const row = (chipK, chipT, who, what) => `<div style="display: flex; align-items: center; gap: 8px; height: 24px">${F.chip(chipK, chipT)}${body(`<b style="color: ${T.ink}; font-weight: 600">${who}</b> · ${what}`, { size: 13 })}</div>`;
  return row('h', 'Bye', 'Loveland', m.id === 'Mid' ? 'no TE on your bench' : 'TE still empty')
    + row('h', 'Q', 'Wilson', m.id === 'Mid' ? 'no call yet · settles Fri' : `no call · locks ${LOCKW}`);
}
function mediumA(m) {
  if (m.id === 'Live') {
    const faces = m.g.playing.map((s, i) => `<span style="position: relative; ${i ? 'margin-left: -10px;' : ''}">${face(s, 40, `box-shadow: 0 0 0 2px #0B0B0D`)}</span>`).join('');
    return `<div style="position: absolute; left: 16px; top: 14px; right: 16px; display: flex; flex-direction: column; gap: 3px">
  <div style="display: flex; justify-content: space-between">${cap(`Wk 10 · ${m.clock}p`)}${cap('Calls locked', { color: T.sub })}</div>
  <div style="display: flex; align-items: center; justify-content: space-between; margin-top: 2px">${cond(`${m.g.playing.length} playing now`, 30)}<span style="display: flex">${faces}</span></div>
  ${body(m.g.playing.map((s) => short(s.name)).join(' · '))}
</div>
<div style="position: absolute; left: 16px; right: 16px; top: 96px; border-top: 1px solid ${T.line}"></div>
<div style="position: absolute; left: 16px; right: 16px; top: 104px; display: flex; flex-direction: column">
  <div style="display: flex; align-items: center; gap: 8px; height: 26px">${lockGlyph(12)}${body(`<b style="color: ${T.ink}; font-weight: 600">Jameson W.</b> over Meyers · graded Tue`, { size: 13 })}</div>
  <div style="display: flex; align-items: center; gap: 8px; height: 26px">${cap('Later', { color: T.ink, w: 700 })}${body(m.g.later.map((s) => `${short(s.name)} ${dayCT(s.kick) === 1 ? 'Mon' : ct(s.kick)}`).join(' · '), { size: 13 })}</div>
</div>`;
  }
  return `<div style="position: absolute; right: 0; top: 0; width: 150px; height: 100px">${`<img src="${blob(headId(JW.pid, JW.name))}" alt="" style="position: absolute; right: -4px; bottom: 0; width: 112px; height: 100px; object-fit: cover; object-position: 50% 12%">`}<div style="position: absolute; inset: 0; background: linear-gradient(90deg, #0B0B0D 0%, rgba(11,11,13,0.55) 40%, rgba(11,11,13,0) 75%)"></div></div>
<div style="position: absolute; left: 16px; top: 14px; right: 16px; display: flex; flex-direction: column; gap: 3px">
  ${cap(m.id === 'Pre' ? `Wk 10 · locks in ${m.toLock} min` : 'Wk 10 · 3 clips · calls lock Sun', { color: m.id === 'Pre' ? T.ink : T.muted, w: m.id === 'Pre' ? 700 : 500 })}
  ${cond('Start Jam. Williams', 30, { style: 'margin-top: 2px' })}
  <div style="display: flex; align-items: center; gap: 10px">${body(m.id === 'Pre' ? 'over Meyers' : `over Meyers · ${LOCK3}`)}${edge()}</div>
</div>
<div style="position: absolute; left: 16px; right: 16px; top: 98px; border-top: 1px solid ${T.line}"></div>
<div style="position: absolute; left: 16px; right: 16px; top: 106px; display: flex; flex-direction: column; gap: 2px">${headsUps(m)}</div>`;
}

// ---------- medium B: a chalk panel beside the call ----------
function mediumB(m) {
  const pw = 150, ph = 154;
  let panel;
  if (m.id === 'Live') {
    // the kickoff windows in chalk: done ones ticked, the one on now ringed
    const rows = WINDOWS.map((w, i) => {
      const t0 = new Date([].concat(w.at)[0]).getTime();
      const done = m.t >= Math.max(...[].concat(w.at).map((a) => new Date(a).getTime())) + GAME;
      const now = !done && m.t >= t0;
      return `<div style="position: absolute; left: 14px; right: 12px; top: ${12 + i * 24}px; display: flex; align-items: baseline; justify-content: space-between; font-family: ${T.hand}; font-weight: 700; font-size: ${now ? 21 : 18}px; line-height: 1; color: ${done ? T.chalkMuted : T.chalk}"><span>${w.label}</span><span>${done ? '✓' : w.players.length}</span></div>`;
    }).join('');
    const nowI = WINDOWS.findIndex((w) => { const a = [].concat(w.at).map((x) => new Date(x).getTime()); return m.t >= a[0] && m.t < Math.max(...a) + GAME; });
    const ring = nowI < 0 ? '' : strokePaths(rEllipse(50, 12 + nowI * 24 + 11, 92, 30, { seed: 5, roughness: 1.1 }), T.chalk, 1.8, chalkAttr(0.75));
    panel = `${chalkSvg(pw, ph, ring)}${rows}<div style="position: absolute; left: 14px; bottom: 6px; font-family: ${T.hand}; font-size: 15px; font-weight: 600; color: ${T.chalkMuted}">your starters</div>`;
  } else {
    const arrow = strokePaths(rPath('M50 128 Q30 128 28 110', { seed: 4 }).concat([arrowHead(28, 107, -1.65, 7)]), C.green, 1.8, chalkAttr(0.9));
    panel = `${chalkSvg(pw, ph, arrow)}
<div style="position: absolute; left: 6px; top: 10px">${ringImg(headId(JW.pid, JW.name), 60, C.green, { seed: 3 })}</div>
<div style="position: absolute; right: 8px; top: 30px">${ringImg(headId(D.meyers.pid, 'Jakobi Meyers'), 40, T.chalk, { seed: 6, img: GRAY })}</div>
<div style="position: absolute; left: 12px; top: 84px; font-family: ${T.hand}; font-size: 18px; font-weight: 700; color: ${T.chalk}">Jameson</div>
<div style="position: absolute; right: 10px; top: 84px; font-family: ${T.hand}; font-size: 16px; font-weight: 700; color: ${T.chalkMuted}">Meyers</div>
<div style="position: absolute; left: 56px; top: 114px; font-family: ${T.hand}; font-size: 22px; font-weight: 700; color: ${C.green}; white-space: nowrap">start him</div>`;
  }
  const right = m.id === 'Live'
    ? `${cap(`Locked · ${m.clock}p`, { color: T.sub })}
  ${cond(`${m.g.playing.length} playing`, 30, { style: 'margin-top: 4px' })}
  ${cond('now', 30, { color: T.sub })}
  ${body(m.g.playing.map((s) => short(s.name)).join(', '), { size: 13, style: 'white-space: normal; margin-top: 4px' })}
  <div style="margin-top: auto">${cap('Score: Lock Screen', { color: T.sub })}</div>`
    : `${cap(m.id === 'Pre' ? `Locks in ${m.toLock} min` : `Clip 03 · locks ${LOCK3}`, { color: m.id === 'Pre' ? T.ink : T.muted, w: m.id === 'Pre' ? 700 : 500 })}
  ${cond('Start', 26, { style: 'margin-top: 4px' })}
  ${cond('Jam. Williams', 26)}
  ${body('over Meyers', { size: 13 })}
  <div style="margin-top: 6px">${edge()}</div>
  <div style="margin-top: auto">${cap('+2 heads-up', { color: T.sub })}</div>`;
  return `${chalkPanel(`left: 8px; top: 8px`, pw, ph, panel, { yard: false })}
<div style="position: absolute; left: ${pw + 22}px; right: 14px; top: 14px; bottom: 14px; display: flex; flex-direction: column; gap: 1px">
  ${right}
</div>`;
}

// ---------- large: the matchup on top, every clip under it, the kickoff windows ----------
function large(m) {
  const status = m.id === 'Mid' ? `Last wk W +${f1(D.lastWeek.margin)}` : m.id === 'Pre' ? `First lock in ${m.toLock} min` : `Calls locked · ${m.clock}p`;
  const scoreRow = `<div style="height: 50px; border-radius: 10px; background: ${T.panel}; border: 1px solid rgba(255,255,255,0.07); display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; overflow: hidden">
  <div style="display: flex; align-items: center; gap: 8px; padding-left: 10px; height: 100%; box-shadow: inset 4px 0 0 ${T.you}">${logo('LT', 28)}${cond('LT', 22, { w: 700 })}<span style="margin-left: auto; padding-right: 8px">${cond(f1(D.me.proj), 28, { w: 700 })}</span></div>
  ${cap(m.id === 'Live' ? 'Proj at lock' : 'Proj', { style: 'padding: 0 2px; text-align: center' })}
  <div style="display: flex; align-items: center; gap: 8px; padding-right: 10px; flex-direction: row-reverse; height: 100%">${logo(D.opp, 28)}${cond(D.opp, 22, { w: 700, color: T.sub })}<span style="margin-right: auto; padding-left: 8px">${cond(f1(D.them.proj), 28, { w: 700, color: T.sub })}</span></div>
</div>`;
  const clipRow = (s, label, title, right, o = {}) => `<div style="display: grid; grid-template-columns: 40px minmax(0, 1fr) auto; gap: 10px; align-items: center; height: 50px; border-top: 1px solid ${T.line}">
  ${sq(s, 40, o.gray ? GRAY : '')}
  <span style="display: flex; flex-direction: column; gap: 2px; min-width: 0">${cap(label)}${cond(title, 20, { w: 700, color: o.dim ? T.sub : T.ink })}</span>
  <span style="display: flex; align-items: center; gap: 6px">${right}</span>
</div>`;
  const live = m.id === 'Live';
  const clips = [
    clipRow(JW, live ? `Clip 03 · locked ${LOCK3}` : `Clip 03 · locks ${LOCK3}`, 'Start Jam. Williams', live ? lockGlyph(13) + cap('Graded Tue') : edge()),
    clipRow(GW, live ? 'Clip 02 · WR · no call' : `Clip 02 · WR · ${m.id === 'Mid' ? 'settles Fri' : 'locks ' + LOCKW}`, live ? 'Wilson · playing now' : 'Garrett Wilson', F.chip('h', 'Q')),
    clipRow(LV, 'Clip 01 · TE · bye', 'Loveland · no TE', F.chip('h', 'Bye'), { gray: true, dim: true }),
  ].join('');
  const cols = WINDOWS.map((w) => {
    const last = Math.max(...[].concat(w.at).map((a) => new Date(a).getTime()));
    const first = new Date([].concat(w.at)[0]).getTime();
    const done = m.t >= last + GAME, now = !done && m.t >= first;
    return `<div style="display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 6px 0 5px; border-radius: 8px; ${now ? `background: rgba(255,255,255,0.10); box-shadow: inset 0 0 0 1px rgba(255,255,255,0.35)` : ''}">
    ${cond(done ? '✓' : String(w.players.length), 24, { w: 700, color: done ? T.muted : T.ink })}
    ${cap(w.label, { color: now ? T.ink : T.muted, style: 'letter-spacing: 0.4px' })}
  </div>`;
  }).join('');
  return `<div style="position: absolute; left: 16px; right: 16px; top: 14px; display: flex; flex-direction: column; gap: 8px">
  <div style="display: flex; justify-content: space-between">${cap(`Wk 10 · vs ${D.opp}`)}${cap(status, { color: m.id === 'Pre' ? T.ink : T.sub, w: m.id === 'Pre' ? 700 : 500 })}</div>
  ${scoreRow}
  <div style="display: flex; justify-content: space-between; margin-top: 4px">${cap('▶ 3 clips', { color: T.ink, w: 700 })}${cap(`${m.set} of 10 set`)}</div>
  <div style="display: flex; flex-direction: column">${clips}</div>
  <div style="border-top: 1px solid ${T.line}; padding-top: 8px; display: flex; flex-direction: column; gap: 6px">
    ${cap('Your starters by kickoff')}
    <div style="display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px">${cols}</div>
  </div>
</div>`;
}

// ---------- the Lock Screen set: rendered in grayscale, so shape carries every signal ----------
const V = (a) => `rgba(255,255,255,${a})`;
function gauge(frac, size = 76) {
  const r = size / 2 - 6, c = 2 * Math.PI * r, arc = 0.75;
  const base = `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${V(0.25)}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(c * arc).toFixed(1)} ${c.toFixed(1)}" transform="rotate(135 ${size / 2} ${size / 2})"></circle>`;
  const val = frac == null ? '' : `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${V(1)}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(c * arc * frac).toFixed(1)} ${c.toFixed(1)}" transform="rotate(135 ${size / 2} ${size / 2})"></circle>`;
  return `<svg aria-hidden="true" width="${size}" height="${size}" style="position: absolute; left: 0; top: 0">${base}${val}</svg>`;
}
function circular(big, small, frac, label) {
  return `<div role="img" aria-label="${label}" style="position: relative; width: 76px; height: 76px; border-radius: 50%; background: ${V(0.14)}; flex-shrink: 0">${gauge(frac)}
  <div style="position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; padding-top: 4px">${cond(big, 25, { w: 800, color: V(1) })}<span style="font-family: ${T.mono}; font-size: 10.5px; font-weight: 700; letter-spacing: 0.8px; color: ${V(0.75)}; text-transform: uppercase">${small}</span></div>
</div>`;
}
// who is playing now, as headshots (Luis, Nov 16: faces read faster than names). The Lock Screen
// renders widgets in grayscale, so the faces are gray too; VoiceOver still reads the names.
const MAXF = 5;
function playingFaces(m) {
  const ps = m.g.playing, shown = ps.slice(0, ps.length > MAXF ? MAXF - 1 : MAXF);
  const more = ps.length - shown.length;
  return `<span aria-hidden="true" style="display: flex; align-items: center; gap: 6px; margin-top: 3px">${shown.map((s) => face(s, 28, `filter: grayscale(1) contrast(1.08); background: ${V(0.16)}; box-shadow: 0 0 0 1.5px ${V(0.45)}`)).join('')}${more > 0 ? `<span style="font-size: 13px; font-weight: 700; color: ${V(0.85)}">+${more}</span>` : ''}</span>`;
}
function rectangular(m) {
  const lines = m.id === 'Live'
    ? [`Locked · ${m.clock}p`, `${m.g.playing.length} playing now`, m.g.playing.map((s) => short(s.name)).join(', ')]
    : [m.id === 'Pre' ? `Locks in ${m.toLock} min` : `Clip 03 · Sun ${LOCK3}`, 'Start J. Williams', `over Meyers ▲${f1(CASE.edge)}`];
  return `<div role="img" aria-label="${lines.join(', ')}" style="width: 172px; height: 76px; display: flex; flex-direction: column; justify-content: center; gap: 2px; flex-shrink: 0">
  <span style="font-family: ${T.mono}; font-size: 11px; font-weight: 700; letter-spacing: 0.8px; text-transform: uppercase; color: ${V(0.75)}; white-space: nowrap">${lines[0]}</span>
  ${cond(lines[1], 22, { w: 800, color: V(1) })}
  ${m.id === 'Live' ? playingFaces(m) : `<span style="display: flex; align-items: center; gap: 8px; font-size: 13.5px; font-weight: 600; color: ${V(0.85)}; white-space: nowrap">${lines[2]}${pips(2, 4, V(1))}</span>`}
</div>`;
}
const inline = (m) => (m.id === 'Mid' ? `▲ ${f1(MARGIN)} vs ${D.opp}` : m.id === 'Pre' ? `${lockGlyph(12, V(0.9))} ${LOCK3} · J. Williams` : `▶ ${m.g.playing.length} playing · ${m.g.done.length} done`);

// ---------- screens ----------
const WALL = `<div aria-hidden="true" style="position: absolute; inset: 0; background: radial-gradient(120% 70% at 18% 8%, #2B3138 0%, #171A1E 50%, #0B0C0E 100%)"></div>
<svg aria-hidden="true" width="430" height="932" style="position: absolute; left: 0; top: 0"><rect width="430" height="932" filter="url(#grain)" opacity="0.08"></rect></svg>`;
function statusBar(clock) {
  return `<div aria-hidden="true" style="position: absolute; left: 0; right: 0; top: 0; height: 54px; z-index: 15">
  <span style="position: absolute; left: 50px; top: 17px; font-size: 17px; font-weight: 600; color: #FFFFFF">${clock}</span>
  <svg width="78" height="14" style="position: absolute; right: 30px; top: 21px"><g fill="#FFFFFF"><rect x="0" y="9" width="3" height="4" rx="1"></rect><rect x="5" y="6" width="3" height="7" rx="1"></rect><rect x="10" y="3" width="3" height="10" rx="1"></rect><rect x="15" y="0" width="3" height="13" rx="1"></rect></g><path d="M28 5.5 a9 9 0 0 1 12 0 M30.6 8.4 a5 5 0 0 1 6.8 0" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round"></path><circle cx="34" cy="11.4" r="1.6" fill="#FFFFFF"></circle><rect x="48" y="1" width="25" height="12" rx="3.5" fill="none" stroke="rgba(255,255,255,0.5)" stroke-width="1"></rect><rect x="50" y="3" width="17" height="8" rx="2" fill="#FFFFFF"></rect><rect x="74.5" y="5" width="1.8" height="4" rx="0.9" fill="rgba(255,255,255,0.5)"></rect></svg>
</div>`;
}
// app icons are blank tiles: nothing here is another company's app
const tile = (x, y) => `<div aria-hidden="true" style="position: absolute; left: ${x}px; top: ${y}px; width: 64px; height: 64px; border-radius: 15px; background: rgba(255,255,255,0.10); box-shadow: inset 0 0 0 1px rgba(255,255,255,0.06)"></div><div aria-hidden="true" style="position: absolute; left: ${x + 12}px; top: ${y + 72}px; width: 40px; height: 6px; border-radius: 3px; background: rgba(255,255,255,0.18)"></div>`;
const COLS = [33, 133, 233, 333];
function dock() {
  return `<div aria-hidden="true" style="position: absolute; left: 14px; right: 14px; top: 812px; height: 92px; border-radius: 34px; background: rgba(255,255,255,0.10); box-shadow: inset 0 0 0 1px rgba(255,255,255,0.08)"></div>
${COLS.map((x) => `<div aria-hidden="true" style="position: absolute; left: ${x}px; top: 826px; width: 64px; height: 64px; border-radius: 15px; background: rgba(255,255,255,0.13)"></div>`).join('')}
<div aria-hidden="true" style="position: absolute; left: 0; right: 0; top: 786px; display: flex; justify-content: center; gap: 8px">${[1, 0, 0].map((on) => `<span style="width: 7px; height: 7px; border-radius: 50%; background: rgba(255,255,255,${on ? 0.9 : 0.35})"></span>`).join('')}</div>`;
}
const phone = (inner) => R7.phoneH(inner, 932, { bg: '#0B0C0E' });
// the grain and chalk filters every screen here uses (missing until Nov 16, so the boards drew without texture)
const DEFS = `<svg aria-hidden="true" width="0" height="0" style="position: absolute"><defs>${FILTERS}</defs></svg>`;

function homeSmallMedium(m) {
  return phone(`${DEFS}${WALL}${statusBar(m.clock)}
${widget(33, 70, 364, 170, mediumA(m), { label: 'Film Room medium widget, direction A' })}
${widget(33, 276, 364, 170, mediumB(m), { label: 'Film Room medium widget, direction B' })}
${widget(33, 482, 170, 170, small(m), { label: 'Film Room small widget' })}
${tile(233, 482)}${tile(333, 482)}${tile(233, 578)}${tile(333, 578)}
${tile(33, 688)}${tile(133, 688)}${tile(233, 688)}${tile(333, 688)}
${dock()}`);
}
function homeLarge(m) {
  return phone(`${DEFS}${WALL}${statusBar(m.clock)}
${widget(33, 70, 364, 382, large(m), { label: 'Film Room large widget' })}
${tile(33, 488)}${tile(133, 488)}${tile(233, 488)}${tile(333, 488)}
${tile(33, 588)}${tile(133, 588)}${tile(233, 588)}${tile(333, 588)}
${tile(33, 688)}${tile(133, 688)}
${dock()}`);
}
function lockScreen(m) {
  const c1 = m.id === 'Mid' ? circular(`${m.set}/10`, 'set', m.set / 10, `${m.set} of 10 lineup spots set`)
    : m.id === 'Pre' ? circular(`${m.toLock}m`, 'lock', 1 - m.toLock / 60, `${m.toLock} minutes to the first lock`)
      : circular(String(m.g.playing.length), 'now', (m.g.done.length + m.g.playing.length) / 10, `${m.g.playing.length} starters playing now`);
  const c2 = m.id === 'Live' ? circular(`${m.g.done.length}/10`, 'done', m.g.done.length / 10, `${m.g.done.length} of 10 starters done`)
    : circular(`+${f1(MARGIN)}`, 'proj', null, `Projected margin plus ${f1(MARGIN)}`);
  return phone(`${DEFS}${WALL}
<div aria-hidden="true" style="position: absolute; inset: 0; background: rgba(0,0,0,0.12)"></div>
${statusBar('')}
<div style="position: absolute; left: 0; right: 0; top: 72px; display: flex; justify-content: center; align-items: center; gap: 8px; font-size: 20px; font-weight: 600; color: ${V(0.85)}; z-index: 2"><span>${m.dateShort}</span><span style="display: inline-flex; align-items: center; gap: 5px">${inline(m)}</span></div>
<div style="position: absolute; left: 0; right: 0; top: 92px; text-align: center; font-size: 112px; font-weight: 600; letter-spacing: -3px; line-height: 1.05; color: ${V(0.92)}; z-index: 2">${m.clock}</div>
<div style="position: absolute; left: 41px; top: 236px; display: flex; gap: 12px; align-items: center; z-index: 2">${rectangular(m)}${c1}${c2}</div>
<div aria-hidden="true" style="position: absolute; left: 46px; top: 836px; width: 50px; height: 50px; border-radius: 50%; background: rgba(255,255,255,0.14)"></div>
<div aria-hidden="true" style="position: absolute; right: 46px; top: 836px; width: 50px; height: 50px; border-radius: 50%; background: rgba(255,255,255,0.14)"></div>`);
}

function boards() {
  return MOMENTS.flatMap((m) => [
    { file: `W-${m.id}-Home.dc.html`, title: `${m.title} · home: medium A, medium B, small`, body: homeSmallMedium(m) },
    { file: `W-${m.id}-Large.dc.html`, title: `${m.title} · home: large`, body: homeLarge(m) },
    { file: `W-${m.id}-Lock.dc.html`, title: `${m.title} · Lock Screen (grayscale)`, body: lockScreen(m) },
  ]).map((b) => ({ ...b, families, h: 932 }));
}

module.exports = { boards, MOMENTS, WINDOWS, D, cond, body, cap, face, lockGlyph, WALL, statusBar, phone, ct, f1, DEFS, V, MARGIN, LOCK3, short, edge, widget, small, mediumA, mediumB, large, rectangular, circular, gauge, inline, playingFaces, tile, dock };
