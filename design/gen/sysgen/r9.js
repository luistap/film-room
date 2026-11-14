// Round 9 · the next screens in the Film Room + chalk system, built from the round 7 kit:
// Player case in two layouts (a sheet over This Week), Roster (ticker rows, depth vs. the league, suitors),
// and Receipts (ESPN's projection as a stand-in caller on Luis's real 2026 start/sit calls, plus how we'll grade).
// Data: r9/r9.json from r9/r9_data.py. Every number on these boards comes from it except the ones marked MADE UP.
const fs = require('fs');
const path = require('path');
const K = require('./core');
const F = require('./c_film');
const R7 = require('./r7');
const { B8 } = require('./r8');
const { C, logo, blob, HEAD, rPath, rLine, rCircle, strokePaths, arrowHead, markerLoop, closeX, freehand, quadPts, topBar, segmented, tabBar } = K;
const { T, families, mono, chalkPanel, chalkSvg, chalkAttr, chalkHead, chalkNote, ringLogo, ringImg, pips, spark, phoneH, PB, EXTRA, ink } = R7;
const S = K.S;
const D = JSON.parse(fs.readFileSync(path.join(S, 'r9/r9.json'), 'utf8'));

// headshots uploaded for round 9 (fantasy player id -> canvas blob id)
const B9 = {
  4697815: 'f3230f11462c78c5d360c177aabbdeed', 3126486: 'c8d5fd3792336b735ee32f3e026e76ee', 4832955: '37c9715261e5ac11349dba5eb11975ec',
  4241555: '01a4e8dd9e64fc58c4f6c21686be7a82', 3117256: 'f4a75949e342d355552e2bc036720eff', 2576925: '70e013d13ec1a6cd13adf9d817297309',
  4361411: '2c73459c1fb5eb945b60837b4cf6395d',
};
function headId(pid, name) {
  const id = B9[pid] || B8[pid] || PB[String(pid)] || HEAD[name] || EXTRA[(name || '').split(' ').slice(-1)[0]];
  if (!id) throw new Error(`no headshot for ${name} (${pid})`);
  return id;
}
const SHORT = { 'Giants D/ST': 'Giants', 'Kenneth Walker III': 'Walker III', 'Javonte Williams': 'Javonte W.', 'Jameson Williams': 'Jameson W.', 'Deebo Samuel Sr.': 'Samuel', 'Omarion Hampton': 'Hampton' };
const short = (n) => SHORT[n] || n.replace(/ (Jr\.|Sr\.|III|II)$/, '').split(' ').slice(1).join(' ') || n;
const f1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
const avgOf = (a) => { const v = a.filter((x) => x != null); return v.reduce((s, x) => s + x, 0) / v.length; };
const ordinal = (n) => n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
const filmLayerH = (h) => F.filmLayer().replace(/height="932"/g, `height="${h}"`);
const sq = (pid, name, size = 40, style = '') => `<img src="${blob(headId(pid, name))}" alt="" style="width: ${size}px; height: ${size}px; border-radius: ${Math.round(size / 5)}px; object-fit: ${/D\/ST/.test(name) ? 'contain' : 'cover'}; object-position: 50% 15%; background: #1C1C1F; flex-shrink: 0; display: block; ${/D\/ST/.test(name) ? `padding: ${Math.round(size * 0.1)}px; box-sizing: border-box;` : ''} ${style}">`;
const card = (inner, style = '') => `<div style="position: relative; border-radius: 12px; background: ${T.panel}; border: 1px solid rgba(255,255,255,0.07); ${style}">${inner}</div>`;
const label = (l, r = '', o = {}) => `<div style="display: flex; justify-content: space-between; align-items: baseline; ${o.style || ''}">${mono(l, { color: T.ink, w: 700 })}${r ? mono(r, o.r || {}) : ''}</div>`;
const markerNote = (t, style, size = 17) => `<div style="position: absolute; ${style}; font-family: ${T.marker}; font-size: ${size}px; line-height: 1.05; color: #FFFFFF; white-space: nowrap; z-index: 4">${t}</div>`;
const markerSvg = (w, h, d, style = 'left: 0; top: 0') => `<svg aria-hidden="true" width="${w}" height="${h}" style="position: absolute; ${style}; pointer-events: none; overflow: visible; z-index: 4">${ink(d)}</svg>`;
// a chalk panel that takes part in the flow
const board = (h, inner, o = {}) => `<div style="position: relative; height: ${h}px; margin: 0 ${o.bleed ? -4 : 0}px">${chalkPanel('left: 0; top: 0', o.w || 394, h, inner, { yard: o.yard ?? false })}</div>`;

// ---------- the case: Jameson Williams over Jakobi Meyers (round 7's clip 03) ----------
const A = D.case.a, Bm = D.case.b;
const pct = (a) => Math.round(avgOf(a));
const per = (a) => avgOf(a);
const CASE = {
  snapA: pct(A.snapPct), snapB: pct(Bm.snapPct), airA: pct(A.airShare), airB: pct(Bm.airShare),
  tgA: per(A.targets), tgB: per(Bm.targets), gA: A.targets.filter((x) => x != null).length, gB: Bm.targets.filter((x) => x != null).length,
  projA: A.proj10, projB: Bm.proj10, l5A: A.avg5, l5B: Bm.avg5,
  oppA: A.oppAllowed, oppB: Bm.oppAllowed, lg: D.case.leagueWrPpg,
  over15A: A.weeks.filter((x) => x != null && x > 15).length, gamesA: A.weeks.filter((x) => x != null).length,
  over15B: Bm.weeks.filter((x) => x != null && x > 15).length, gamesB: Bm.weeks.filter((x) => x != null).length,
  // MADE UP until the signals exist: the edge, each signal's strength, the market numbers
  edge: 1.8, role: 1.4, market: 0.9, matchup: -0.5, mktA: 13.6, mktB: 11.9,
};
if (CASE.gA !== 4 || CASE.gB !== 4) throw new Error('role window: expected four games each');
// kickoffs (UTC in the data) as Central time, the way the app shows them
const ct = (iso) => { const d = new Date(iso); const h = (d.getUTCHours() + 24 - 6) % 24; const m = d.getUTCMinutes(); return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ':00'}${h < 12 ? 'a' : 'p'}`; };
const lockCT = (() => { const d = new Date(A.kick); d.setUTCMinutes(d.getUTCMinutes() - 60); return ct(d.toISOString()); })();
const kickA = ct(A.kick), kickB = ct(Bm.kick);
if (new Date(A.kick) >= new Date(Bm.kick)) throw new Error('lock assumes Williams kicks off first');

function caseHeader() {
  return `<div style="display: flex; flex-direction: column; gap: 4px; padding-right: 48px">
  ${mono('Clip 03 · FLEX · call')}
  <span style="font-family: ${T.cond}; font-size: 38px; font-weight: 800; line-height: 0.95; text-transform: uppercase">Start Jam. Williams</span>
  <span style="font-size: 14px; color: ${T.sub}">over Jakobi Meyers · locks Sun ${lockCT} CT</span>
</div>`;
}
const callLine = () => `<div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap">${F.chip('g', '▲ ' + f1(CASE.edge))}${pips(2, 4)}${mono('2 of 4 for him · none strong against', { color: T.sub })}</div>`;
function caseFooter() {
  return `<div style="display: flex; flex-direction: column; gap: 4px; padding-top: 12px; border-top: 1px solid ${T.line}">
  ${mono(`Locks Sun ${lockCT} CT · the Munich kickoff − 60 min`, { color: T.sub })}
  ${mono('Graded Tuesday after stat corrections · in Receipts')}
</div>`;
}

const GRAY = 'filter: grayscale(1) brightness(0.9); opacity: 0.8'; // the player you are not starting

// A · the case as film: face-off, then the evidence strongest first, then how they score on the board
function faceoff() {
  const side = (s, pick) => `<div style="display: flex; flex-direction: column; gap: 6px; min-width: 0">
    <div style="position: relative; height: 118px; border-radius: 10px; overflow: hidden; background: #1A1A1D; ${pick ? `box-shadow: inset 0 3px 0 ${C.green}` : ''}">
      <img src="${blob(headId(s.pid, s.name))}" alt="" style="position: absolute; left: 50%; bottom: 0; transform: translateX(-50%); width: 168px; height: 122px; object-fit: cover; object-position: 50% 10%; ${pick ? '' : GRAY}">
    </div>
    <span style="font-family: ${T.cond}; font-size: 24px; font-weight: 800; line-height: 1; text-transform: uppercase; ${pick ? '' : `color: ${T.sub}`}">${short(s.name)}</span>
    <span style="display: flex; flex-direction: column; gap: 1px">${mono(`${s.nfl} ${s.name === A.name ? 'vs' : s.home ? 'v' : '@'} ${s.opp}`, { size: 9.5 })}${mono(`Sun ${s.name === A.name ? kickA + ' · Munich' : kickB}`, { size: 9.5 })}</span>
    <span style="display: flex; align-items: baseline; gap: 6px"><span style="font-family: ${T.cond}; font-size: 30px; font-weight: 800; line-height: 1; ${pick ? '' : `color: ${T.sub}`}">${f1(s.proj10)}</span>${mono('ESPN proj', { size: 9 })}</span>
  </div>`;
  return `<div style="display: grid; grid-template-columns: minmax(0, 1fr) 38px minmax(0, 1fr); gap: 8px; align-items: start">
  ${side(A, true)}
  <div style="height: 118px; display: flex; align-items: center; justify-content: center; font-family: ${T.cond}; font-size: 18px; font-weight: 700; color: ${T.muted}">over</div>
  ${side(Bm, false)}
</div>`;
}
function signalCard(o) {
  const col = o.k === 'n' ? T.muted : o.k === 'g' || o.k === 'sg' ? C.green : C.red;
  return card(`<div style="padding: 12px 14px 11px; display: flex; flex-direction: column; gap: 8px">
  <div style="display: flex; align-items: center; gap: 8px">${F.chip(o.k, o.chip)}${o.tag ? mono(o.tag, { size: 9.5 }) : ''}<span style="margin-left: auto; font-family: ${T.cond}; font-size: 22px; font-weight: 700; color: ${col}">${o.pts}</span></div>
  <div style="font-size: 13.5px; line-height: 1.38; color: ${T.sub}">${o.reason}</div>
  ${o.viz || ''}
  <div style="display: flex; justify-content: space-between; gap: 8px">${mono(o.src, { size: 9 })}${mono(o.fresh, { size: 9 })}</div>
</div>`);
}
function roleTable(withMarker) {
  const row = (l, a, b, mark) => `<div style="display: grid; grid-template-columns: 1fr 74px 74px; align-items: baseline; height: 26px; border-top: 1px solid ${T.line}">
    ${mono(l, { size: 9.5 })}<span style="position: relative; font-family: ${T.cond}; font-size: 20px; font-weight: 700; text-align: right">${a}${mark || ''}</span><span style="font-family: ${T.cond}; font-size: 20px; font-weight: 700; text-align: right; color: ${T.muted}">${b}</span>
  </div>`;
  const loop = withMarker ? markerSvg(80, 44, markerLoop(40, 22, 30, 17, { size: 3.6, seed: 4, rot: -2.5 }), 'left: 20px; top: -9px') + markerNote('the deep role', 'right: 66px; top: 0px; transform: rotate(-4deg)') : '';
  return `<div style="display: flex; flex-direction: column">
  <div style="display: grid; grid-template-columns: 1fr 74px 74px; height: 18px">${mono('Last 4 games', { size: 9 })}${mono('Jameson W.', { size: 9, color: T.sub, style: 'text-align: right' })}${mono('Meyers', { size: 9, style: 'text-align: right' })}</div>
  ${row('Snaps', CASE.snapA + '%', CASE.snapB + '%')}
  ${row('Air yards', CASE.airA + '%', CASE.airB + '%', loop)}
  ${row('Targets a game', f1(CASE.tgA), f1(CASE.tgB))}
</div>`;
}
function dumbbell() {
  const x = (v) => 10 + ((v - 8) / 8) * 280;
  const row = (n, espn, mkt, y, dim) => `<text x="0" y="${y + 4}" font-family="JetBrains Mono, monospace" font-size="9" fill="${T.muted}" letter-spacing="0.8">${n}</text>
    <line x1="${x(espn) + 60}" y1="${y}" x2="${x(mkt) + 60}" y2="${y}" stroke="${dim ? T.muted : T.ink}" stroke-width="2"></line>
    <circle cx="${x(espn) + 60}" cy="${y}" r="4" fill="${T.panel}" stroke="${dim ? T.muted : T.ink}" stroke-width="1.6"></circle>
    <circle cx="${x(mkt) + 60}" cy="${y}" r="4.5" fill="${dim ? T.muted : C.green}"></circle>`;
  return `<svg role="img" aria-label="ESPN projection and market estimate for both players" width="366" height="58" style="display: block; overflow: visible">
  ${row('JAMESON W.', CASE.projA, CASE.mktA, 14, false)}${row('MEYERS', CASE.projB, CASE.mktB, 36, true)}
  ${[10, 12, 14, 16].map((v) => `<text x="${x(v) + 60}" y="56" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="8.5" fill="#5A5A60">${v}</text>`).join('')}
</svg><div style="display: flex; gap: 14px; margin-top: -2px">${mono('○ ESPN', { size: 9 })}${mono('● Market', { size: 9 })}</div>`;
}
function allowedBars() {
  const max = 45, w = 230;
  const row = (t, v, rank, y, mine) => `<text x="0" y="${y + 4}" font-family="JetBrains Mono, monospace" font-size="9" fill="${T.muted}" letter-spacing="0.8">${t}</text>
    <rect x="96" y="${y - 6}" width="${((v / max) * w).toFixed(1)}" height="12" rx="2" fill="${mine ? 'rgba(242,242,240,0.55)' : 'rgba(242,242,240,0.28)'}"></rect>
    <text x="${(96 + (v / max) * w + 6).toFixed(1)}" y="${y + 4}" font-family="Barlow Condensed, sans-serif" font-size="15" font-weight="700" fill="${T.ink}">${f1(v)} · ${ordinal(rank)}</text>`;
  const lx = 96 + (CASE.lg / max) * w;
  return `<svg role="img" aria-label="WR points allowed per game" width="366" height="62" style="display: block; overflow: visible">
  ${row('NE (HIS)', CASE.oppA[1], CASE.oppA[0], 12, true)}${row('TEN (MEYERS)', CASE.oppB[1], CASE.oppB[0], 34, false)}
  <line x1="${lx.toFixed(1)}" y1="0" x2="${lx.toFixed(1)}" y2="44" stroke="${T.ink}" stroke-width="1" stroke-dasharray="2 2" opacity="0.6"></line>
  <text x="${lx.toFixed(1)}" y="58" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="8.5" fill="${T.muted}">LEAGUE ${f1(CASE.lg)}</text>
</svg>`;
}
function scoreBoard() {
  // chalk dot plot: each 2026 game as a dot on 0-30, ESPN's week 10 projection as a tick
  const w = 394, h = 206, x0 = 92, x1 = 372, x = (v) => x0 + (Math.min(v, 30) / 30) * (x1 - x0);
  const lane = (s, y, col, seed) => {
    const dots = s.weeks.map((v, i) => (v == null ? '' : `<circle cx="${x(v).toFixed(1)}" cy="${(y + ((i % 3) - 1) * 6).toFixed(1)}" r="4.2" fill="${col}" ${chalkAttr(0.85)}></circle>`)).join('');
    const tick = strokePaths(rLine(x(s.proj10), y - 16, x(s.proj10), y + 16, { seed, roughness: 0.8 }), T.chalk, 2, chalkAttr(0.9));
    const axis = strokePaths(rLine(x0, y, x1, y, { seed: seed + 3, roughness: 0.6 }), T.chalk, 1.2, chalkAttr(0.3));
    return axis + tick + dots;
  };
  const yA = 80, yB = 146;
  const ticks = [0, 10, 20, 30].map((v) => `<div style="position: absolute; left: ${x(v) - 12}px; top: 174px; width: 24px; text-align: center; font-family: ${T.hand}; font-size: 15px; font-weight: 700; color: ${T.chalkMuted}">${v}</div>`).join('');
  const inner = `${chalkSvg(w, h, lane(A, yA, T.chalk, 3) + lane(Bm, yB, 'rgba(237,237,228,0.55)', 7))}
<div style="position: absolute; left: 14px; top: 10px">${chalkHead('How they score · 2026', { w: 210, size: 24 })}</div>
<div style="position: absolute; left: 14px; top: ${yA - 12}px; font-family: ${T.hand}; font-size: 20px; font-weight: 700; color: ${T.chalk}">Jameson</div>
<div style="position: absolute; left: 14px; top: ${yB - 12}px; font-family: ${T.hand}; font-size: 20px; font-weight: 700; color: ${T.chalkSub}">Meyers</div>
<div style="position: absolute; left: ${x(A.proj10) - 30}px; top: ${yA - 36}px; font-family: ${T.hand}; font-size: 15px; font-weight: 600; color: ${T.chalkMuted}">ESPN ${f1(A.proj10)}</div>
<div style="position: absolute; left: ${x(22) - 6}px; top: ${yA + 12}px; font-family: ${T.hand}; font-size: 17px; font-weight: 600; color: ${T.chalk}">${CASE.over15A} of ${CASE.gamesA} over 15</div>
<div style="position: absolute; left: ${x(22) - 6}px; top: ${yB + 12}px; font-family: ${T.hand}; font-size: 17px; font-weight: 600; color: ${T.chalkSub}">${CASE.over15B} of ${CASE.gamesB} over 15</div>
${ticks}`;
  return board(h, inner);
}
function caseFilm() {
  const roleReason = `Plays ${CASE.snapA}% of snaps to Meyers's ${CASE.snapB}%, and draws ${CASE.airA}% of Detroit's air yards. Targets are even.`;
  const content = `<div style="display: flex; flex-direction: column; gap: 16px">
  ${caseHeader()}
  ${faceoff()}
  ${callLine()}
  <div style="position: relative">${label('▶ The evidence · strongest first', 'freshness')}</div>
  ${signalCard({ k: 'g', chip: '▲ Role', pts: '+' + f1(CASE.role), reason: roleReason, viz: roleTable(true), src: 'nflverse snaps + targets', fresh: 'thru wk 9 · Tue' })}
  ${signalCard({ k: 'g', chip: '▲ Market', pts: '+' + f1(CASE.market), reason: `Props put him at ${f1(CASE.mktA)}, Meyers at ${f1(CASE.mktB)}. Both above ESPN.`, viz: dumbbell(), src: 'props · 6 books', fresh: 'Sat 9:14p' })}
  ${signalCard({ k: 'n', chip: '▼ Matchup', tag: 'weak · doesn’t block', pts: '−' + f1(-CASE.matchup), reason: `Both draw soft WR defenses. Tennessee gives up the most WR points, New England the ${ordinal(CASE.oppA[0])} most.`, viz: allowedBars(), src: 'nflverse · wks 1–9', fresh: 'not yet opponent-adjusted' })}
  ${signalCard({ k: 'n', chip: '● Health', pts: '0.0', reason: 'Both active. No injury tag on either.', src: 'ESPN', fresh: 'Tue' })}
  ${scoreBoard()}
  ${caseFooter()}
</div>`;
  return content;
}

// B · the case as a tale of the tape: chalk scoreboard, then rows that lean toward whoever they favor
function tapeScore(o = {}) {
  const w = 394, h = 168, cap = o.big ? 11.5 : 9.5;
  const inner = `<div style="position: absolute; left: 10px; top: 12px">${ringImg(headId(A.pid, A.name), 64, C.green, { seed: 3 })}</div>
<div style="position: absolute; right: 10px; top: 12px">${ringImg(headId(Bm.pid, Bm.name), 64, T.chalk, { seed: 6, img: o.gray ? GRAY : '' })}</div>
<div style="position: absolute; left: 94px; right: 94px; top: 18px; display: grid; grid-template-columns: 1fr auto 1fr; align-items: baseline">
  <span style="font-family: ${T.cond}; font-size: 38px; font-weight: 800; line-height: 1">${f1(A.proj10)}</span>
  <span style="font-family: ${T.hand}; font-size: 22px; font-weight: 700; color: ${T.chalkMuted}; padding: 0 4px">vs</span>
  <span style="font-family: ${T.cond}; font-size: 38px; font-weight: 800; line-height: 1; color: ${T.sub}; text-align: right">${f1(Bm.proj10)}</span>
</div>
<div style="position: absolute; left: 96px; right: 96px; top: 62px; display: flex; justify-content: center">${mono('ESPN proj · wk 10', { size: cap })}</div>
<div style="position: absolute; left: 12px; top: 98px; font-family: ${T.hand}; font-size: 19px; font-weight: 700; color: ${T.chalk}; line-height: 1.05">Jameson<br><span style="font-size: 16px; color: ${T.chalkMuted}">Munich · ${kickA}</span></div>
<div style="position: absolute; right: 12px; top: 98px; font-family: ${T.hand}; font-size: 19px; font-weight: 700; color: ${T.chalkSub}; line-height: 1.05; text-align: right">Meyers<br><span style="font-size: 16px; color: ${T.chalkMuted}">@ TEN · ${kickB}</span></div>
${chalkSvg(w, h, strokePaths(rPath('M150 118 Q130 128 112 120', { seed: 5 }).concat([arrowHead(110, 119, Math.PI + 0.3, 8)]), C.green, 2, chalkAttr(0.9)))}
<div style="position: absolute; left: 152px; right: 120px; top: 104px; text-align: center; font-family: ${T.hand}; font-size: 22px; font-weight: 700; color: ${C.green}">start him</div>`;
  return board(h, inner);
}
// o.big: the decided case's larger labels (Luis, Nov 14); without it, round 9's B as proposed
function tapeRows(o = {}) {
  const z = o.big ? { row: 12.5, sig: 11, sigCol: T.muted, rank: 11.5, head: 11.5 } : { row: 10, sig: 8.5, sigCol: '#5A5A60', rank: 9, head: 9.5 };
  const rows = [
    ['ESPN proj', 'wk 10', f1(A.proj10), f1(Bm.proj10), A.proj10, Bm.proj10],
    ['Last 5 avg', 'trend', f1(A.avg5), f1(Bm.avg5), A.avg5, Bm.avg5],
    ['Snaps', 'role', CASE.snapA + '%', CASE.snapB + '%', CASE.snapA, CASE.snapB],
    ['Air yards', 'role', CASE.airA + '%', CASE.airB + '%', CASE.airA, CASE.airB],
    ['Targets / g', 'role', f1(CASE.tgA), f1(CASE.tgB), CASE.tgA, CASE.tgB],
    ['Opp WR pts', 'matchup', `${f1(CASE.oppA[1])}`, `${f1(CASE.oppB[1])}`, CASE.oppA[1], CASE.oppB[1], ordinal(CASE.oppA[0]), ordinal(CASE.oppB[0])],
    ['Props', 'market', f1(CASE.mktA), f1(CASE.mktB), CASE.mktA, CASE.mktB],
    ['Health', 'health', 'Active', 'Active', 0, 0],
  ];
  const RH = 46;
  const html = rows.map(([l, sig, a, b, va, vb, ra, rb]) => {
    const rel = va === vb ? 0 : (va - vb) / Math.max(va, vb);
    const strong = Math.abs(rel) >= 0.15;
    const col = !strong ? '#5A5A60' : rel > 0 ? C.green : C.red;
    const len = Math.min(1, Math.abs(rel) / 0.5) * 150;
    return `<div style="position: relative; display: grid; grid-template-columns: minmax(0,1fr) 104px minmax(0,1fr); align-items: center; height: ${RH}px">
  <span style="text-align: right; padding-right: 6px"><span style="font-family: ${T.cond}; font-size: 24px; font-weight: 700">${a}</span>${ra ? mono(' ' + ra, { size: z.rank }) : ''}</span>
  <span style="display: flex; flex-direction: column; align-items: center; gap: 1px"><span style="font-family: ${T.mono}; font-size: ${z.row}px; font-weight: 700; letter-spacing: 0.8px; color: ${T.sub}; text-transform: uppercase; white-space: nowrap">${l}</span>${mono(sig, { size: z.sig, color: z.sigCol })}</span>
  <span style="padding-left: 6px"><span style="font-family: ${T.cond}; font-size: 24px; font-weight: 700; color: ${T.sub}">${b}</span>${rb ? mono(' ' + rb, { size: z.rank }) : ''}</span>
  <span style="position: absolute; left: 0; right: 0; bottom: 0; height: 2px; background: rgba(255,255,255,0.05)"></span>
  ${len ? `<span style="position: absolute; bottom: 0; height: 2px; ${rel > 0 ? 'right: 50%' : 'left: 50%'}; width: ${len.toFixed(0)}px; background: ${col}"></span>` : ''}
</div>`;
  }).join('');
  // marker: the two role rows that decide it
  const loop = markerSvg(394, 2 * RH + 20, markerLoop(197, RH + 4, 196, RH - 2, { size: 4, seed: 6, rot: -2.8, turns: 1.08 }), `left: 0; top: ${2 * RH - 4}px`);
  return `<div style="position: relative">
  <div style="display: flex; justify-content: space-between; align-items: end; height: 22px; margin-bottom: 6px">${mono('Jameson W.', { color: T.ink, w: 700 })}${mono('Tale of the tape', { size: z.head })}${mono('Meyers', { color: T.sub, w: 700 })}</div>
  <div style="position: relative">${html}${loop}</div>
  ${markerNote('the deep role', `right: -10px; top: ${4 * RH + 46}px; transform: rotate(-4deg)`, 16)}
</div>`;
}
function weeklyTape() {
  const w = 394, sw = (w - 84) / 10, base = 34, max = 30, hmax = 28;
  const lane = (s, y, col) => s.weeks.map((v, i) => {
    const x = 84 + i * sw + 3;
    if (v == null) return `<circle cx="${(x + (sw - 6) / 2).toFixed(1)}" cy="${y + base - 2}" r="2" fill="none" stroke="${T.muted}" stroke-width="1"></circle>`;
    const h = Math.max(2, (Math.min(v, max) / max) * hmax);
    return `<rect x="${x.toFixed(1)}" y="${(y + base - h).toFixed(1)}" width="${(sw - 6).toFixed(1)}" height="${h.toFixed(1)}" rx="1.5" fill="${col}"></rect>`;
  }).join('') + (() => { const x = 84 + 9 * sw + 3, h = (s.proj10 / max) * hmax; return `<rect x="${x.toFixed(1)}" y="${(y + base - h).toFixed(1)}" width="${(sw - 6).toFixed(1)}" height="${h.toFixed(1)}" rx="1.5" fill="none" stroke="${col}" stroke-width="1.2" stroke-dasharray="2 2"></rect>`; })();
  const names = (y, n, col) => `<text x="0" y="${y + base - 4}" font-family="Barlow Condensed, sans-serif" font-size="17" font-weight="700" fill="${col}">${n}</text>`;
  const ticks = Array.from({ length: 10 }, (_, i) => `<text x="${(84 + i * sw + sw / 2).toFixed(1)}" y="${2 * 44 + 8}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="8.5" fill="${i === 9 ? T.ink : T.muted}">${i + 1}</text>`).join('');
  return `<div style="display: flex; flex-direction: column; gap: 8px">${label('Weekly points · 2026', 'dashed: wk 10 ESPN')}
<svg role="img" aria-label="Weekly fantasy points, weeks 1 to 9, with week 10 projections" width="${w}" height="100" style="display: block; overflow: visible">
  <line x1="84" y1="${base}" x2="${w}" y2="${base}" stroke="${T.line}"></line><line x1="84" y1="${44 + base}" x2="${w}" y2="${44 + base}" stroke="${T.line}"></line>
  ${names(0, 'JAMESON W.', T.ink)}${lane(A, 0, T.ink)}${names(44, 'MEYERS', T.sub)}${lane(Bm, 44, T.muted)}${ticks}
</svg></div>`;
}
function caseTape() {
  return `<div style="display: flex; flex-direction: column; gap: 16px">
  ${caseHeader()}
  ${tapeScore()}
  ${callLine()}
  ${tapeRows()}
  <div style="display: flex; flex-wrap: wrap; gap: 6px">${F.chip('g', '▲ Role +' + f1(CASE.role))}${F.chip('g', '▲ Market +' + f1(CASE.market))}${F.chip('n', '▼ Matchup −' + f1(-CASE.matchup))}</div>
  ${weeklyTape()}
  ${caseFooter()}
</div>`;
}

// Decided (Nov 14): B, with A's gray-out of the other player and A's "How they score" board
// in place of B's weekly bars (same games, drawn as A's chalk dot plot)
function caseDecided() {
  return `<div style="display: flex; flex-direction: column; gap: 16px">
  ${caseHeader()}
  ${tapeScore({ gray: true, big: true })}
  ${callLine()}
  ${tapeRows({ big: true })}
  <div style="display: flex; flex-wrap: wrap; gap: 6px">${F.chip('g', '▲ Role +' + f1(CASE.role))}${F.chip('g', '▲ Market +' + f1(CASE.market))}${F.chip('n', '▼ Matchup −' + f1(-CASE.matchup))}</div>
  ${scoreBoard()}
  ${caseFooter()}
</div>`;
}

// the case opens as a sheet over This Week (sheet rule: 4/5 tall, X top right, scrolls; whole scroll drawn)
function weekBackdrop(H) {
  return `${filmLayerH(H)}
${topBar({ tint: T.tint })}
${segmented(0, 110, { tint: T.tint })}
<div style="position: absolute; left: 18px; right: 18px; top: 160px; height: 52px; border-radius: 10px; background: ${T.panel}; border: 1px solid rgba(255,255,255,0.07); display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; overflow: hidden">
  <div style="display: flex; align-items: center; gap: 8px; padding-left: 10px; height: 100%; box-shadow: inset 4px 0 0 ${T.you}">${logo('LT', 32)}<span style="font-family: ${T.cond}; font-size: 24px; font-weight: 700">LT</span><span style="margin-left: auto; padding-right: 10px; font-family: ${T.cond}; font-size: 30px; font-weight: 700">138.3</span></div>
  ${mono('Proj', { style: 'padding: 0 4px' })}
  <div style="display: flex; align-items: center; gap: 8px; padding-right: 10px; flex-direction: row-reverse; height: 100%">${logo('BkB', 32)}<span style="font-family: ${T.cond}; font-size: 24px; font-weight: 700; color: ${T.sub}">BKB</span><span style="margin-right: auto; padding-left: 10px; font-family: ${T.cond}; font-size: 30px; font-weight: 700; color: ${T.sub}">131.8</span></div>
</div>
<div aria-hidden="true" style="position: absolute; inset: 0; background: rgba(0,0,0,0.45); z-index: 8"></div>`;
}
function sheetWrap(title, contentH, content, sheetTop = 186) {
  const H = Math.max(932, sheetTop + contentH);
  const fold = H > 932 ? `<div aria-hidden="true" style="position: absolute; left: 0; right: 0; top: 932px; bottom: 0; z-index: 10; background: rgba(0,0,0,0.38); pointer-events: none"></div>
<div aria-hidden="true" style="position: absolute; left: 0; right: 0; top: 931px; z-index: 11; border-top: 2px dashed rgba(255,255,255,0.55)"></div>
<div aria-hidden="true" style="position: absolute; left: 2px; top: 836px; width: 14px; height: 92px; z-index: 11; border-radius: 4px; background: #F2F2F0; display: flex; align-items: center; justify-content: center"><span style="transform: rotate(-90deg); white-space: nowrap; color: #111; font-family: ${T.mono}; font-size: 8.5px; font-weight: 700; letter-spacing: 0.8px; text-transform: uppercase">End of screen</span></div>` : '';
  const inner = `${weekBackdrop(H)}
<section aria-label="${title}" style="position: absolute; left: 0; right: 0; top: ${sheetTop}px; height: ${H - sheetTop}px; z-index: 9; border-radius: 30px 30px 0 0; overflow: hidden; background: ${T.sheet}; box-shadow: 0 -10px 40px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.12)">
  <svg aria-hidden="true" width="430" height="${H - sheetTop}" style="position: absolute; left: 0; top: 0; pointer-events: none"><rect width="430" height="${H - sheetTop}" filter="url(#grain)" opacity="0.09"></rect></svg>
  <div style="position: absolute; right: 16px; top: 16px; z-index: 5">${closeX({ tint: 'rgba(40,40,44,0.6)' })}</div>
  <div style="position: relative; padding: 20px 18px 40px">${content}</div>
</section>
${fold}`;
  return { body: phoneH(inner, H), h: H };
}

// ---------- Roster: ticker rows by position, each position's depth against the league in chalk, suitors on the row ----------
const POS_ORDER = ['QB', 'RB', 'WR', 'TE', 'K', 'D/ST'];
const SLOT_ORDER = { QB: 0, RB: 0, WR: 0, TE: 0, FLEX: 0, 'D/ST': 0, K: 0, BE: 1, IR: 2 };
const NEED = { QB: 'QB', RB: 'RB', WR: 'WR', TE: 'TE' };
function depthPanel() {
  const w = 394, laneH = 60, top = 52, h = top + 4 * laneH + 34;
  const x0 = 64, x1 = 334;
  let svg = '', html = '';
  ['QB', 'RB', 'WR', 'TE'].forEach((pos, li) => {
    const d = D.depth[pos], vals = d.order.map(([, v]) => v), lo = Math.min(...vals), hi = Math.max(...vals);
    const y = top + li * laneH + laneH / 2;
    svg += strokePaths(rLine(x0 - 6, y, x1 + 6, y, { seed: 11 + li, roughness: 0.7 }), T.chalk, 1.3, chalkAttr(0.35));
    html += `<div style="position: absolute; left: 14px; top: ${y - 14}px; font-family: ${T.hand}; font-size: 24px; font-weight: 700; color: ${T.chalk}">${pos}</div>`;
    // place logos along the line; nudge up/down when they would overlap
    const placed = [];
    const xOf = (v) => x0 + ((v - lo) / (hi - lo || 1)) * (x1 - x0);
    const order = [...d.order].sort((a, b) => (a[0] === 'LT' ? -1 : b[0] === 'LT' ? 1 : a[1] - b[1]));
    order.forEach(([t, v]) => {
      const me = t === 'LT', size = me ? 30 : 20;
      const x = xOf(v);
      const gap = (dy) => Math.min(99, ...placed.filter((p) => p.dy === dy || p.me).map((p) => Math.abs(p.x - x) - (p.me ? 14 : 0)));
      let dy = 0;
      if (!me) { const free = [0, -13, 13].find((c) => gap(c) >= 21); dy = free ?? [0, -13, 13].sort((a, b) => gap(b) - gap(a))[0]; }
      placed.push({ x, dy, me });
      html += me
        ? `<div style="position: absolute; left: ${(x - size / 2 - 7).toFixed(1)}px; top: ${(y - size / 2 - 7).toFixed(1)}px; z-index: 2">${ringLogo('LT', size, T.you, { seed: 3 + li, w: 2.4 })}</div>`
        : `<div style="position: absolute; left: ${(x - size / 2).toFixed(1)}px; top: ${(y + dy - size / 2).toFixed(1)}px; opacity: 0.88">${logo(t, size, 'box-shadow: 0 0 0 1.5px rgba(237,237,228,0.45)')}</div>`;
    });
    const thin = d.rank >= 8;
    html += `<div style="position: absolute; right: 12px; top: ${y - 14}px; font-family: ${T.hand}; font-size: 24px; font-weight: 700; color: ${thin ? C.orange : T.chalk}">${ordinal(d.rank)}</div>`;
  });
  html += `<div style="position: absolute; left: 14px; top: 10px">${chalkHead('Depth vs. the league', { w: 220, size: 25 })}</div>
<div style="position: absolute; right: 12px; top: 16px; font-family: ${T.hand}; font-size: 16px; font-weight: 600; color: ${T.chalkMuted}">thin ← → deep</div>
<div style="position: absolute; left: 14px; right: 12px; top: ${top + 4 * laneH + 4}px; font-family: ${T.hand}; font-size: 17px; font-weight: 600; color: ${T.chalkMuted}">your best starters a week, ESPN wks 10–14</div>`;
  return board(h, chalkSvg(w, h, svg) + html);
}
function suitorLine(p) {
  if (!p.suitors.length) return '';
  const ts = p.suitors.slice(0, 3);
  return `<span style="display: flex; align-items: center; gap: 6px; margin-top: 3px"><span style="display: flex">${ts.map((s, i) => `<span style="position: relative; ${i ? 'margin-left: -5px;' : ''}">${logo(s.team, 20, `box-shadow: 0 0 0 1.5px ${T.bg}`)}</span>`).join('')}</span>${mono(`need ${NEED[p.pos]}`, { size: 9, color: T.sub })}</span>`;
}
function tickerRow(p) {
  const bye = p.opp === 'BYE' || !p.proj10;
  const tag = p.injury === 'QUESTIONABLE' ? 'Q' : p.injury === 'OUT' ? 'OUT' : p.injury === 'DOUBTFUL' ? 'D' : bye ? 'BYE' : '';
  const chg = bye || p.chg == null ? null : p.chg;
  const chgCol = chg == null ? T.muted : Math.abs(chg) < 1.5 ? T.muted : chg > 0 ? C.green : C.red;
  const meta = `${p.pos} · ${p.nfl} · ${bye ? 'bye' : p.opp}${p.slot === 'BE' ? ' · bench' : p.slot === 'IR' ? ' · IR' : ''}`;
  return `<div style="display: grid; grid-template-columns: 40px minmax(0,1fr) 84px 56px; gap: 10px; align-items: center; padding: 8px 10px 8px 8px; border-radius: 10px; background: ${T.panel}; border: 1px solid rgba(255,255,255,0.06); ${p.slot === 'BE' || p.slot === 'IR' ? 'opacity: 0.92' : ''}">
  ${sq(p.pid, p.name, 40)}
  <span style="display: flex; flex-direction: column; min-width: 0"><span style="font-family: ${T.cond}; font-size: 19px; font-weight: 700; text-transform: uppercase; line-height: 1.05; white-space: nowrap">${short(p.name)}${tag ? ` <span style="padding: 0 4px; border-radius: 3px; background: rgba(255,159,10,0.16); color: ${C.orange}; font-size: 13px">${tag}</span>` : ''}</span>${mono(meta, { size: 9.5, style: 'white-space: nowrap' })}${suitorLine(p)}</span>
  ${spark(p.last5, bye ? null : p.proj10, { w: 80, label: `${p.name} last five weeks` })}
  <span style="display: flex; flex-direction: column; align-items: flex-end"><span style="font-family: ${T.cond}; font-size: 22px; font-weight: 700; line-height: 1; ${bye ? `color: ${T.muted}` : ''}">${bye ? '—' : f1(p.proj10)}</span><span style="font-family: ${T.cond}; font-size: 13px; font-weight: 700; color: ${chgCol}">${chg == null ? 'L5 ' + (p.avg5 == null ? '—' : f1(p.avg5)) : (chg > 0 ? '▲ ' : chg < 0 ? '▼ ' : '● ') + f1(Math.abs(chg))}</span></span>
</div>`;
}
function rosterFlow() {
  const R = D.roster;
  const deep = ['QB', 'RB', 'WR', 'TE'].filter((p) => D.depth[p].rank <= 3);
  const thin = ['QB', 'RB', 'WR', 'TE'].filter((p) => D.depth[p].rank >= 8);
  const groups = POS_ORDER.map((pos) => {
    const ps = R.filter((p) => p.pos === pos).sort((a, b) => SLOT_ORDER[a.slot] - SLOT_ORDER[b.slot] || (b.proj10 || 0) - (a.proj10 || 0));
    if (!ps.length) return '';
    const d = D.depth[pos];
    const right = d ? `${ordinal(d.rank)} of 10` : '';
    const hole = d && d.rank === Math.max(...['QB', 'RB', 'WR', 'TE'].map((p) => D.depth[p].rank));
    const mark = hole ? `${markerSvg(110, 40, markerLoop(55, 18, 50, 15, { size: 3.6, seed: 9, rot: -2.6 }), 'right: -12px; top: -12px')}${markerNote('the hole', 'right: 108px; top: -10px; transform: rotate(-4deg)')}` : '';
    return `<div style="display: flex; flex-direction: column; gap: 6px">
  <div style="position: relative">${label(pos === 'K' ? 'K · D/ST' : pos, right, { r: { color: hole ? T.ink : T.muted, w: hole ? 700 : 500 } })}${mark}</div>
  ${ps.map(tickerRow).join('')}
</div>`;
  });
  // K and D/ST share a group
  const kd = R.filter((p) => p.pos === 'K' || p.pos === 'D/ST');
  const kdGroup = `<div style="display: flex; flex-direction: column; gap: 6px">${label('K · D/ST')}${kd.map(tickerRow).join('')}</div>`;
  return `<div style="display: flex; flex-direction: column; gap: 16px">
  <div style="display: flex; align-items: baseline; justify-content: space-between"><span style="font-family: ${T.cond}; font-size: 40px; font-weight: 800; line-height: 1; text-transform: uppercase">Roster</span>${mono(`Wk 10 · ${R.length} players`)}</div>
  <span style="font-size: 15px; line-height: 1.35; color: ${T.sub}">Deep at ${deep.join(' and ')}. Thin at ${thin.join(' and ')}. Teams that need what you have show on the row.</span>
  ${depthPanel()}
  ${groups.slice(0, 4).join('')}
  ${kdGroup}
</div>`;
}
function tabWrap(tab, contentH, content) {
  const top = 112, H = top + contentH + 100;
  const inner = `${filmLayerH(H)}
${topBar({ tint: T.tint })}
<div style="position: absolute; left: 18px; right: 18px; top: ${top}px">${content}</div>
${tabBar(tab, { tint: 'rgba(24,24,26,0.55)' })}`;
  return { body: phoneH(inner, H), h: H };
}

// ---------- Receipts: ESPN's projection as the caller on the start/sit calls Luis really made ----------
const REC = D.receipts.filter((x) => x.pick.started !== x.over.started).sort((a, b) => b.week - a.week);
const RIGHT = REC.filter((x) => x.right).length, FOLLOWED = REC.filter((x) => x.followed).length;
function weekStrip() {
  const w = 394, sw = w / 9, sz = 12;
  const cols = Array.from({ length: 9 }, (_, i) => {
    const wk = i + 1, xs = REC.filter((x) => x.week === wk).sort((a, b) => b.right - a.right);
    const boxes = xs.map((x, j) => `<rect x="${(i * sw + (sw - sz) / 2).toFixed(1)}" y="${48 - (j + 1) * (sz + 3)}" width="${sz}" height="${sz}" rx="2" fill="${x.right ? C.green : C.red}"></rect>`).join('');
    return boxes + `<text x="${(i * sw + sw / 2).toFixed(1)}" y="64" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="8.5" fill="${T.muted}">${wk}</text>`;
  }).join('');
  return `<svg role="img" aria-label="Right and wrong calls by week" width="${w}" height="68" style="display: block; overflow: visible"><line x1="0" y1="50" x2="${w}" y2="50" stroke="${T.line}"></line>${cols}</svg>`;
}
function receiptRow(x) {
  const P = x.pick, O = x.over;
  const stamp = x.right
    ? `<span style="display: inline-flex; align-items: center; height: 22px; padding: 0 8px; border-radius: 4px; background: ${C.green}; color: #04210E; font-family: ${T.cond}; font-size: 15px; font-weight: 800; letter-spacing: 0.4px">✓ +${f1(x.margin)}</span>`
    : `<span style="display: inline-flex; align-items: center; height: 22px; padding: 0 8px; border-radius: 4px; background: ${C.red}; color: #2B0309; font-family: ${T.cond}; font-size: 15px; font-weight: 800; letter-spacing: 0.4px">✗ −${f1(x.margin)}</span>`;
  const you = x.followed ? mono(`you started ${short(P.name)}`, { size: 9 }) : mono(`you started ${short(O.name)}`, { size: 9, color: '#B3A9FF', w: 700 });
  return `<div style="display: grid; grid-template-columns: 62px minmax(0,1fr) 78px; gap: 10px; align-items: center; padding: 10px 12px 10px 10px; border-radius: 12px; background: ${T.panel}; border: 1px solid rgba(255,255,255,0.06)">
  <span style="position: relative; width: 62px; height: 48px">
    <span style="position: absolute; right: 0; top: 0">${sq(O.pid, O.name, 34, 'filter: grayscale(1) brightness(0.85); opacity: 0.75')}</span>
    <span style="position: absolute; left: 0; bottom: 0">${sq(P.pid, P.name, 40, `box-shadow: 0 0 0 2px ${T.panel}`)}</span>
  </span>
  <span style="display: flex; flex-direction: column; gap: 2px; min-width: 0">
    ${mono(`Wk ${x.week} · ${x.pos} · ESPN ${f1(P.proj)} vs ${f1(O.proj)}`, { size: 9 })}
    <span style="font-family: ${T.cond}; font-size: 19px; font-weight: 700; line-height: 1.05; text-transform: uppercase; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${short(P.name)} <span style="color: ${T.muted}; font-weight: 600">over</span> ${short(O.name)}</span>
    ${you}
  </span>
  <span style="display: flex; flex-direction: column; align-items: flex-end; gap: 4px"><span style="font-family: ${T.cond}; font-size: 18px; font-weight: 700; white-space: nowrap">${f1(P.act)}<span style="color: ${T.muted}"> – ${f1(O.act)}</span></span>${stamp}</span>
</div>`;
}
function gradePanel() {
  const w = 394, h = 404;
  const tally = (n, x, y, col, seed) => {
    const ds = [];
    for (let g = 0; g < Math.ceil(n / 5); g++) {
      const k = Math.min(5, n - g * 5), gx = x + g * 46;
      for (let i = 0; i < Math.min(k, 4); i++) ds.push(...rLine(gx + i * 8, y, gx + i * 8 - 1, y + 26, { seed: seed + g * 7 + i, roughness: 0.9 }));
      if (k === 5) ds.push(...rLine(gx - 6, y + 20, gx + 32, y + 6, { seed: seed + 40 + g, roughness: 0.9 }));
    }
    return strokePaths(ds, col, 2.2, chalkAttr(0.9));
  };
  const lgLo = 56, lgHi = 57; // ESPN's close-call accuracy, every season 2018-2026, league-wide (docs/research.md)
  const notes = [
    'Every call freezes at kickoff − 60 min.',
    'Graded Tuesday, after stat corrections.',
    'Right = your pick outscored the other.',
    'The bar, set Nov 12: beat ESPN where we disagree, on 2025, 95% sure.',
    '4 of 4 must hit more often than 3 of 4.',
    `ESPN gets ${lgLo}–${lgHi}% of close calls, every season since 2018.`,
  ];
  const inner = `${chalkSvg(w, h, tally(RIGHT, 92, 62, C.green, 3) + tally(REC.length - RIGHT, 92, 104, C.red, 9))}
<div style="position: absolute; left: 14px; top: 10px">${chalkHead('How we’ll grade', { w: 170, size: 26 })}</div>
<div style="position: absolute; left: 14px; top: 62px; font-family: ${T.hand}; font-size: 22px; font-weight: 700; color: ${C.green}">right</div>
<div style="position: absolute; left: 14px; top: 104px; font-family: ${T.hand}; font-size: 22px; font-weight: 700; color: ${C.red}">wrong</div>
<div style="position: absolute; left: 214px; top: 80px; width: 170px; font-family: ${T.hand}; font-size: 19px; font-weight: 600; line-height: 1.1; color: ${T.chalkSub}">ESPN, on your ${REC.length} calls</div>
<div style="position: absolute; left: 14px; right: 12px; top: 146px; display: flex; flex-direction: column; gap: 4px">${notes.map(chalkNote).join('')}</div>`;
  return board(h, inner);
}
function receiptsFlow() {
  const loop = markerLoop(110, 58, 122, 50, { size: 4.4, seed: 3, rot: -2.6 });
  return `<div style="display: flex; flex-direction: column; gap: 16px">
  <div style="display: flex; align-items: baseline; justify-content: space-between"><span style="font-family: ${T.cond}; font-size: 40px; font-weight: 800; line-height: 1; text-transform: uppercase">Receipts</span>${mono('2026 · wks 1–9')}</div>
  <div style="display: flex; align-items: center; gap: 8px; height: 30px; padding: 0 12px; align-self: flex-start; border-radius: 15px; ${K.glassBg('rgba(40,40,44,0.5)')}">${mono('Caller · ESPN projection · stand-in', { color: T.sub, size: 9.5 })}</div>
  ${mono('ESPN’s pick was right', { style: 'margin-bottom: -10px' })}
  <div style="position: relative; height: 120px">
    <div style="position: absolute; left: 4px; top: 14px; font-family: ${T.cond}; font-size: 88px; font-weight: 800; line-height: 1; letter-spacing: -1px">${RIGHT} of ${REC.length}</div>
    ${markerSvg(430, 130, loop, 'left: 0; top: 0')}
    ${markerNote(`you followed ${FOLLOWED}`, 'left: 252px; top: 74px; transform: rotate(-5deg)')}
  </div>
  <span style="font-size: 14px; line-height: 1.38; color: ${T.sub}">The start/sit calls you made: two players at one position, one started and one sat, ESPN under 3 points apart.</span>
  ${weekStrip()}
  ${label(`▶ ${REC.length} receipts · newest first`, 'tap to open')}
  <div style="display: flex; flex-direction: column; gap: 6px">${REC.map(receiptRow).join('')}</div>
  ${gradePanel()}
</div>`;
}

// ---------- boards ----------
function boards() {
  return [
    { file: 'Case-Film.dc.html', title: 'Player case · A · the case as film', flow: caseFilm(), wrap: (h, c) => sheetWrap('Player case', h, c), pad: '20px 18px 40px' },
    { file: 'Case-Tape.dc.html', title: 'Player case · B · tale of the tape', flow: caseTape(), wrap: (h, c) => sheetWrap('Player case', h, c), pad: '20px 18px 40px' },
    { file: 'Case.dc.html', title: 'Player case · decided · B with A’s gray-out and How they score', flow: caseDecided(), wrap: (h, c) => sheetWrap('Player case', h, c), pad: '20px 18px 40px' },
    { file: 'Roster.dc.html', title: 'Roster', flow: rosterFlow(), wrap: (h, c) => tabWrap(1, h, c), pad: '0', width: 394 },
    { file: 'Receipts.dc.html', title: 'Receipts', flow: receiptsFlow(), wrap: (h, c) => tabWrap(3, h, c), pad: '0', width: 394 },
  ].map((b) => ({ ...b, families }));
}

module.exports = { boards, B9, REC, CASE, headId, GRAY };
