// Round 12 · Decide. Every drawn item still marked Proposed in DESIGN.md that is a visual choice, one
// row per item; the columns are the variants, A is what is drawn now ("current"), B and C are new.
// Luis reads a row left to right, picks one, and moves to the next row.
// Reuses rounds 7 (This Week, the pair sheets), 10 (widgets) and 11 (the Live Activity and island).
// Data: real league data already on disk (r7, r10, r11 JSON, the week 10 log); see the page's notes.
const fs = require('fs');
const path = require('path');
const K = require('./core');
const F = require('./c_film');
const R7 = require('./r7');
const R9 = require('./r9');
const R10 = require('./r10');
const R11 = require('./r11');
const { C, logo, blob, glassBg, tabBar, topBar, segmented, markerLoop, FILTERS } = K;
const { T, families, mono, pips, chalkPanel, chalkSvg } = R7;
const { cond, body, cap, f1 } = R10;
const S = K.S;

const DEFS = `<svg aria-hidden="true" width="0" height="0" style="position: absolute"><defs>${FILTERS}</defs></svg>`;
const FONT = "-apple-system, system-ui, 'SF Pro Text', 'Helvetica Neue', sans-serif";
// a component board: film black, the variant's letter and one line on what it is
function board(h, inner, o = {}) {
  return `<div style="width: 430px; height: ${h}px; position: relative; overflow: hidden; background: ${o.bg || T.bg}; color: ${T.ink}; font-family: ${FONT}; font-variant-numeric: tabular-nums">${DEFS}${inner}</div>`;
}
const head = (v, what) => `<div style="position: absolute; left: 20px; right: 20px; top: 16px; display: flex; flex-direction: column; gap: 5px">${mono(v, { color: T.ink, w: 700, size: 11 })}<span style="font-size: 13.5px; line-height: 1.3; color: ${T.sub}">${what}</span></div>`;
const swap = (s, a, b) => { if (!s.includes(a)) throw new Error(`not found: ${a.slice(0, 80)}`); return s.split(a).join(b); };
const R7B = Object.fromEntries(R7.boards().map((b) => [b.file, b]));

// ---------- 1 · League switcher (and the four tabs) ----------
const WEEK = swap(R7B['Mix-Week.dc.html'].body, 'height: 1380px; position: relative; overflow: hidden', 'height: 932px; position: relative; overflow: hidden');
const TOP = topBar({ tint: T.tint });
const TABS = tabBar(0, { tint: 'rgba(24,24,26,0.55)' });
const SEG = segmented(0, 110, { tint: T.tint });
const bell = `<button aria-label="Alerts" style="width: 42px; height: 42px; border-radius: 21px; ${glassBg(T.tint)}; display: flex; align-items: center; justify-content: center; color: #F4F4F7; flex-shrink: 0"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"></path><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"></path></svg></button>`;
const other = (label, size) => `<span style="width: ${size}px; height: ${size}px; border-radius: 50%; background: #2B3A4A; color: #CFE3FF; display: inline-flex; align-items: center; justify-content: center; font-size: ${Math.round(size * 0.34)}px; font-weight: 800; flex-shrink: 0">${label}</span>`;
function switcherB() {
  // every league as a chip across the top; the one you're in is ringed (the second league is a placeholder)
  return `<div style="position: absolute; left: 16px; right: 16px; top: 56px; display: flex; align-items: center; gap: 8px; z-index: 9; font-family: ${FONT}">
  <button aria-label="LA Crib Cup v4, current league" style="display: flex; align-items: center; gap: 8px; height: 42px; padding: 0 14px 0 6px; border-radius: 21px; ${glassBg(T.tint)}; box-shadow: inset 0 0 0 1.5px ${T.you}; font-size: 15px; font-weight: 600; color: #F4F4F7">${logo('LT', 30)}LA Crib Cup</button>
  <button aria-label="Your private league" style="display: flex; align-items: center; gap: 8px; height: 42px; padding: 0 12px 0 6px; border-radius: 21px; ${glassBg(T.tint)}; font-size: 15px; font-weight: 500; color: #B4B4BC">${other('2', 30)}League 2</button>
  <button aria-label="Add a league" style="width: 42px; height: 42px; border-radius: 21px; ${glassBg(T.tint)}; display: flex; align-items: center; justify-content: center; color: #F4F4F7; font-size: 22px; font-weight: 400">+</button>
  <span style="margin-left: auto">${bell}</span>
</div>`;
}
function switcherC(body) {
  // the league lives in the tab bar as its own glass button; the top keeps only the bell
  const top = `<div style="position: absolute; left: 22px; right: 16px; top: 56px; display: flex; align-items: center; justify-content: space-between; z-index: 9">${mono('LA Crib Cup v4 · week 10', { color: T.sub, w: 700 })}${bell}</div>`;
  const tabs = swap(TABS, 'left: 20px; right: 20px; bottom: 24px', 'left: 92px; right: 20px; bottom: 24px');
  const btn = `<button aria-label="Switch league" style="position: absolute; left: 20px; bottom: 24px; width: 64px; height: 64px; border-radius: 32px; ${glassBg('rgba(24,24,26,0.55)')}; display: flex; align-items: center; justify-content: center; z-index: 10">${logo('LT', 40)}<span aria-hidden="true" style="position: absolute; right: 2px; bottom: 2px; width: 20px; height: 20px; border-radius: 10px; background: #2C2C30; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 0 2px #0A0A0B"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#F4F4F7" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4"></path></svg></span></button>`;
  return swap(swap(body, TOP, top), TABS, tabs + btn);
}
const row1 = {
  item: 'League switcher and tabs', h: 932,
  question: 'How do you switch leagues? (The four tabs stay: This Week, Roster, League, Receipts.)',
  variants: [
    { name: 'header menu', what: 'A pill at the top left opens a menu of your leagues.', body: WEEK },
    { name: 'league chips', what: 'Every league is a chip across the top; tap one to switch.', body: swap(WEEK, TOP, switcherB()) },
    { name: 'in the tab bar', what: 'Your league logo is its own glass button beside the tabs.', body: switcherC(WEEK) },
  ],
};

// ---------- 2 · How a signal reads ----------
// Clip 03's three signals as round 9 drew them (made up until the engine computes signals)
const SIG = [
  { name: 'Role', dir: 1, pts: 1.4, k: 'g', why: 'Snaps 85% vs 71%, air yards 43% vs 24%', conf: 'last 5 games · Fri' },
  { name: 'Market', dir: 1, pts: 0.9, k: 'g', why: 'Props 13.6 vs 11.9', conf: '6 books · Sun 7:10a' },
  { name: 'Matchup', dir: -1, pts: 0.5, k: 'n', why: 'NE allows 38.4 to WRs, TEN 40.7', conf: '9 games · shrunk' },
];
const arrow = (d) => (d > 0 ? '▲' : d < 0 ? '▼' : '●');
const card = (inner, h) => `<div style="position: absolute; left: 20px; right: 20px; top: 96px; height: ${h}px; border-radius: 12px; background: ${T.panel}; border: 1px solid rgba(255,255,255,0.07); overflow: hidden">${inner}</div>`;
function signalsA() {
  // round 9: one chip per signal under the tape (arrow, name, points); the reason is the tape row itself
  return `${head('A · current', 'Round 9: one chip per signal (arrow, name, points). The reason is the tape row it sits under.')}
${card(`<div style="padding: 16px 14px; display: flex; flex-direction: column; gap: 14px">
  <div style="display: flex; align-items: center; gap: 10px">${F.chip('g', '▲ 1.8')}${pips(2, 4)}${mono('2 of 4 for him · none strong against', { color: T.sub })}</div>
  <div style="display: flex; flex-wrap: wrap; gap: 6px">${SIG.map((s) => F.chip(s.k === 'n' ? 'n' : s.k, `${arrow(s.dir)} ${s.name} ${s.dir > 0 ? '+' : '−'}${f1(s.pts)}`)).join('')}</div>
  <div style="display: grid; grid-template-columns: 1fr auto 1fr; gap: 6px; align-items: center; border-top: 1px solid ${T.line}; padding-top: 12px">${cond('85%', 26, { w: 700, style: 'text-align: right' })}<span style="display: flex; flex-direction: column; align-items: center">${mono('Snaps', { color: T.ink, w: 700 })}${mono('Role', { size: 9.5 })}</span>${cond('71%', 26, { w: 700 })}</div>
</div>`, 180)}`;
}
function signalsB() {
  // one line per signal: arrow, name, points, the reason, and how much evidence (games, freshness)
  const line = (s) => `<div style="display: grid; grid-template-columns: 18px minmax(0, 1fr) auto; gap: 4px 10px; align-items: baseline; padding: 10px 0; border-top: 1px solid ${T.line}">
  <span style="font-family: ${T.cond}; font-size: 18px; font-weight: 800; color: ${s.dir > 0 ? C.green : C.red}">${arrow(s.dir)}</span>
  <span style="display: flex; flex-direction: column; gap: 3px; min-width: 0">${cond(s.name, 19, { w: 700 })}<span style="font-size: 12.5px; color: ${T.sub}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${s.why}</span>${mono(s.conf, { size: 9.5 })}</span>
  ${cond(`${s.dir > 0 ? '+' : '−'}${f1(s.pts)}`, 22, { w: 700, color: s.dir > 0 ? C.green : T.sub })}
</div>`;
  return `${head('B · signal lines', 'One line per signal: arrow, name, points, a one-line reason, and how much evidence (games, freshness).')}
${card(`<div style="padding: 4px 14px 0">${SIG.map(line).join('')}</div>`, 228)}`;
}
function signalsC() {
  // a bar from the middle: right helps your pick, left hurts it; length is points, opacity is evidence
  const max = 2;
  const bar = (s) => {
    const w = (s.pts / max) * 120, right = s.dir > 0, col = right ? C.green : C.red;
    return `<div style="display: grid; grid-template-columns: 76px 260px; gap: 8px; align-items: center; height: 40px">
  <span style="display: flex; flex-direction: column; gap: 2px">${cond(s.name, 18, { w: 700 })}${mono(s.conf.split(' · ')[0], { size: 9 })}</span>
  <span style="position: relative; height: 22px"><span style="position: absolute; left: 130px; top: -4px; bottom: -4px; width: 1px; background: rgba(255,255,255,0.25)"></span><span style="position: absolute; ${right ? 'left: 131px' : `left: ${131 - w}px`}; top: 3px; width: ${w}px; height: 16px; border-radius: 3px; background: ${col}; opacity: ${s.name === 'Matchup' ? 0.55 : 0.9}"></span><span style="position: absolute; ${right ? `left: ${136 + w}px` : `left: ${126 - w - 34}px`}; top: 1px; font-family: ${T.cond}; font-size: 16px; font-weight: 700; color: ${T.ink}">${right ? '+' : '−'}${f1(s.pts)}</span></span>
</div>`;
  };
  return `${head('C · tug of war', 'A bar from the middle: right helps your pick, left hurts it. Length is points; fainter means less evidence.')}
${card(`<div style="padding: 12px 14px; display: flex; flex-direction: column; gap: 4px">
  <div style="display: grid; grid-template-columns: 76px 260px; gap: 8px">${'<span></span>'}<span style="display: flex; justify-content: space-between">${mono('◀ Meyers', { size: 9.5 })}${mono('Jameson ▶', { size: 9.5 })}</span></div>
  ${SIG.map(bar).join('')}
  <span style="font-size: 12.5px; color: ${T.sub}; border-top: 1px solid ${T.line}; padding-top: 8px">Reasons open on tap.</span>
</div>`, 228)}`;
}
const row2 = {
  item: 'How a signal reads', h: 360,
  question: 'What does one signal show at a glance: direction, points, reason, evidence?',
  variants: [
    { name: 'chips under the tape', body: board(360, signalsA()) },
    { name: 'signal lines', body: board(360, signalsB()) },
    { name: 'tug of war', body: board(360, signalsC()) },
  ],
};

// ---------- 3 · How strength shows ----------
const tierRow = (label, inner) => `<div style="display: grid; grid-template-columns: 92px minmax(0, 1fr); gap: 10px; align-items: center; height: 34px">${mono(label, { size: 10 })}<span style="display: flex; gap: 8px; align-items: center">${inner}</span></div>`;
const plain = (txt, col) => `<span style="font-family: ${T.cond}; font-size: 16px; font-weight: 700; letter-spacing: 0.4px; text-transform: uppercase; color: ${col}">${txt}</span>`;
function strengthA() {
  return `${head('A · current', 'Strong is a filled chip, moderate is colored, weak stays gray. Orange only means heads-up.')}
${card(`<div style="padding: 10px 14px; display: flex; flex-direction: column">
  ${tierRow('Strong', F.chip('sg', '▲ Role +3.1') + F.chip('sb', '▼ Health −4.0'))}
  ${tierRow('Moderate', F.chip('g', '▲ Market +0.9') + F.chip('b', '▼ Matchup −1.2'))}
  ${tierRow('Weak', F.chip('n', '● Weather 0.2'))}
  ${tierRow('Heads-up', F.chip('h', 'Q') + F.chip('h', 'Bye') + F.chip('h', 'Line moved'))}
</div>`, 170)}`;
}
function strengthB() {
  // color is direction only; strength is the number
  return `${head('B · color is direction only', 'Every signal is the same chip; green or red says which way. Strength is just the number.')}
${card(`<div style="padding: 10px 14px; display: flex; flex-direction: column">
  ${tierRow('Strong', F.chip('g', '▲ Role +3.1') + F.chip('b', '▼ Health −4.0'))}
  ${tierRow('Moderate', F.chip('g', '▲ Market +0.9') + F.chip('b', '▼ Matchup −1.2'))}
  ${tierRow('Weak', F.chip('g', '▲ Weather +0.2'))}
  ${tierRow('Heads-up', F.chip('h', 'Q') + F.chip('h', 'Bye') + F.chip('h', 'Line moved'))}
</div>`, 170)}`;
}
function strengthC() {
  // strength as arrow count, no chips: ▲▲▲ strong, ▲▲ moderate, ▲ weak
  const t = (n, d, label, pts) => plain(`${(d > 0 ? '▲' : '▼').repeat(n)} ${label} ${pts}`, d > 0 ? C.green : C.red);
  return `${head('C · arrows count strength', 'No chips. Three arrows strong, two moderate, one weak; gray when it barely matters.')}
${card(`<div style="padding: 10px 14px; display: flex; flex-direction: column">
  ${tierRow('Strong', t(3, 1, 'Role', '+3.1') + t(3, -1, 'Health', '−4.0'))}
  ${tierRow('Moderate', t(2, 1, 'Market', '+0.9') + t(2, -1, 'Matchup', '−1.2'))}
  ${tierRow('Weak', plain('▲ Weather +0.2', T.muted))}
  ${tierRow('Heads-up', F.chip('h', 'Q') + F.chip('h', 'Bye') + F.chip('h', 'Line moved'))}
</div>`, 170)}`;
}
const row3 = {
  item: 'How strength shows', h: 300,
  question: 'How does a strong signal look different from a weak one?',
  variants: [
    { name: 'fill by strength', body: board(300, strengthA()) },
    { name: 'color is direction only', body: board(300, strengthB()) },
    { name: 'arrows count strength', body: board(300, strengthC()) },
  ],
};

// ---------- 4 · Liquid Glass ----------
const glassCard = glassBg('rgba(255,255,255,0.07)');
const solid = (s) => s.replace(/backdrop-filter: blur\(24px\) saturate\(180%\); -webkit-backdrop-filter: blur\(24px\) saturate\(180%\); /g, '').replace(/background: rgba\(2[24],2[24],2[46],0\.55\)/g, 'background: #1B1B1E').replace(/background: rgba\(40,40,46,0\.50\)/g, 'background: #1B1B1E');
const row4 = {
  item: 'Liquid Glass', h: 932,
  question: 'Where does glass go: chrome only, everywhere, or nowhere?',
  variants: [
    { name: 'chrome only', what: 'Glass on the tab bar, switchers and X; cards are plain film.', body: WEEK },
    { name: 'everywhere', what: 'Cards are glass too.', body: swap(WEEK, 'background: #131315; border: 1px solid rgba(255,255,255,0.07)', glassCard) },
    { name: 'no glass', what: 'Solid chrome. iOS 27 reportedly removes the opt-out, so this may not be buildable.', body: swap(swap(swap(WEEK, TOP, solid(TOP)), SEG, solid(SEG)), TABS, solid(TABS)) },
  ],
};

// ---------- 5 · The one sheet rule ----------
const FIT = R7B['Mix-Pair-Fit.dc.html'].body, TALL = R7B['Mix-Pair-Tall.dc.html'].body;
let HALF = swap(FIT, 'top: 612px; height: 320px', 'top: 466px; height: 466px');
HALF = swap(HALF, 'width="430" height="320"', 'width="430" height="466"');
const row5 = {
  item: 'Sheet height', h: 932,
  question: 'App-wide, how tall is a sheet with little in it?',
  variants: [
    { name: 'sized to content', what: 'As tall as its content, up to 4/5, then it scrolls inside.', body: FIT },
    { name: 'always 4/5', what: 'Every sheet opens to 4/5, however little it holds.', body: TALL },
    { name: 'half, then 4/5', what: 'iOS-style heights: half, or 4/5 when the content needs it.', body: HALF },
  ],
};

// ---------- 6 · Widgets during games (medium, Sunday 1:20p) ----------
const LIVE = R10.MOMENTS.find((m) => m.id === 'Live');
// the real score nearest 1:05p in the week 10 log (a widget refreshed then, still showing at 1:20p)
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
const AT105 = scoreAt('2026-11-15T19:05:00Z');
const homeStrip = (inner) => board(250, `<div style="position: absolute; inset: 0">${R10.WALL.split('height="932"').join('height="250"')}</div>${inner}`);
function widgetB() {
  const panel = R10.mediumB(LIVE);
  const right = `<div style="position: absolute; left: 172px; right: 14px; top: 14px; bottom: 14px; display: flex; flex-direction: column; gap: 2px">
  ${cap('As of 1:05p', { color: C.orange, w: 700 })}
  <div style="display: flex; align-items: baseline; gap: 8px; margin-top: 6px">${cond(f1(AT105.me), 34)}${cond('LT', 18, { w: 700, color: T.sub })}</div>
  <div style="display: flex; align-items: baseline; gap: 8px">${cond(f1(AT105.them), 34, { color: T.sub })}${cond('BkB', 18, { w: 700, color: T.muted })}</div>
  <div style="margin-top: auto">${cap('Live: Lock Screen', { color: T.sub })}</div>
</div>`;
  // keep B's chalk panel, swap the right column for the last score the widget saw
  return panel.replace(/<div style="position: absolute; left: 172px; right: 14px; top: 14px; bottom: 14px;[\s\S]*$/, right);
}
function widgetC() {
  return `<div style="position: absolute; left: 16px; right: 16px; top: 14px; bottom: 14px; display: flex; flex-direction: column; gap: 4px">
  ${cap('Week 10 · Sunday', { color: T.muted })}
  <div style="display: flex; align-items: center; gap: 8px; margin-top: 4px">${R10.lockGlyph(16)}${cond('Calls locked', 32)}</div>
  ${body('Jam. Williams over Meyers · graded Tuesday', { size: 13.5 })}
  <div style="margin-top: auto; display: flex; justify-content: space-between">${cap('Score: Lock Screen', { color: T.sub })}${cap('Updated 1:05p', { color: T.muted })}</div>
</div>`;
}
const W6 = (inner, label) => homeStrip(R10.widget(33, 30, 364, 170, inner, { label }));
const row6 = {
  item: 'Widgets during games', h: 250,
  question: 'During games, what does a widget show, given iOS refreshes it only every 15–60 min?',
  variants: [
    { name: 'from the schedule', what: 'Who is playing, done, later, worked out from kickoff times.', body: W6(R10.mediumB(LIVE), 'Medium widget, during games, from the schedule') },
    { name: 'last score seen', what: 'The score at its last refresh, with the time it was taken.', body: W6(widgetB(), 'Medium widget, during games, last score seen') },
    { name: 'locked, nothing live', what: 'Says the calls are locked and sends you to the Live Activity.', body: W6(widgetC(), 'Medium widget, during games, nothing live') },
  ],
};

// ---------- 7 · The Lock Screen widget set (7:00a before the lock, 1:20p during games) ----------
const PRE = R10.MOMENTS.find((m) => m.id === 'Pre');
const V = R10.V;
function lockCrop(m, widgets, label) {
  return `<div style="position: relative; height: 280px; overflow: hidden; border-bottom: 1px solid ${T.line}">
  <div style="position: absolute; inset: 0; top: -40px">${R10.WALL}</div>
  <div style="position: absolute; left: 0; right: 0; top: 30px; display: flex; justify-content: center; align-items: center; gap: 8px; font-size: 20px; font-weight: 600; color: ${V(0.85)}"><span>${m.dateShort}</span><span style="display: inline-flex; align-items: center; gap: 5px">${R10.inline(m)}</span></div>
  <div style="position: absolute; left: 0; right: 0; top: 50px; text-align: center; font-size: 112px; font-weight: 600; letter-spacing: -3px; line-height: 1.05; color: ${V(0.92)}">${m.clock}</div>
  <div style="position: absolute; left: 0; right: 0; top: 190px; display: flex; gap: 12px; justify-content: center; align-items: center">${widgets}</div>
  <div style="position: absolute; left: 16px; top: 10px">${mono(label, { color: T.sub, w: 700 })}</div>
</div>`;
}
const circ = R10.circular;
function rect2(lines, extra = '') {
  return `<div role="img" aria-label="${lines.join(', ')}" style="width: 172px; height: 76px; display: flex; flex-direction: column; justify-content: center; gap: 2px; flex-shrink: 0">
  <span style="font-family: ${T.mono}; font-size: 11px; font-weight: 700; letter-spacing: 0.8px; text-transform: uppercase; color: ${V(0.75)}; white-space: nowrap">${lines[0]}</span>
  ${cond(lines[1], 22, { w: 800, color: V(1) })}
  ${extra || `<span style="font-size: 13.5px; font-weight: 600; color: ${V(0.85)}; white-space: nowrap">${lines[2]}</span>`}
</div>`;
}
const setA = (m) => R10.rectangular(m) + (m.id === 'Pre' ? circ(`${m.toLock}m`, 'lock', 1 - m.toLock / 60, `${m.toLock} minutes to the first lock`) + circ(`+${f1(R10.MARGIN)}`, 'proj', null, 'Projected margin') : circ(String(m.g.playing.length), 'now', (m.g.done.length + m.g.playing.length) / 10, 'playing now') + circ(`${m.g.done.length}/10`, 'done', m.g.done.length / 10, 'done'));
const setB = (m) => R10.rectangular(m) + (m.id === 'Pre'
  ? rect2(['Wk 10 · vs BkB', `Proj +${f1(R10.MARGIN)}`, `${f1(R10.D.me.proj)} – ${f1(R10.D.them.proj)} · ${m.set}/10 set`])
  : rect2(['Wk 10 · vs BkB', `${m.g.done.length} done · ${m.g.later.length} later`, `Score: Live Activity`]));
const setC = (m) => (m.id === 'Pre'
  ? circ(`${m.toLock}m`, 'lock', 1 - m.toLock / 60, 'to the first lock') + circ(`${m.set}/10`, 'set', m.set / 10, 'set') + circ(`+${f1(R10.MARGIN)}`, 'proj', null, 'projected margin') + circ('3', 'clips', null, 'clips')
  : circ(String(m.g.playing.length), 'now', (m.g.done.length + m.g.playing.length) / 10, 'playing now') + circ(`${m.g.done.length}/10`, 'done', m.g.done.length / 10, 'done') + circ(String(m.g.later.length), 'later', null, 'later') + circ('✓', 'locked', 1, 'calls locked'));
const lockBoard = (fn, what) => board(640, `${head(what[0], what[1])}<div style="position: absolute; left: 0; right: 0; top: 66px">${lockCrop(PRE, fn(PRE), '7:00a · before the first lock')}${lockCrop(LIVE, fn(LIVE), '1:20p · during games')}</div>`);
const row7 = {
  item: 'Lock Screen widget set', h: 640,
  question: 'Which widgets sit under the clock? (They render gray.)',
  variants: [
    { name: 'call + 2 gauges', body: lockBoard(setA, ['A · current', 'A rectangular call (headshots during games) and two gauges.']) },
    { name: 'two rectangles', body: lockBoard(setB, ['B · two rectangles', 'The call, plus the matchup as text.']) },
    { name: 'four gauges', body: lockBoard(setC, ['C · four gauges', 'Numbers only; the call lives in the app.']) },
  ],
};

// ---------- 8–11 · The island (real week 10 numbers) ----------
const LM = Object.fromEntries(R11.MOMENTS.map((m) => [m.id, m]));
const islandRows = (fn, ids = ['Pre', 'Early']) => ids.map((id) => {
  const m = LM[id], mg = R11.margin(m);
  return `<div style="display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 14px 0 10px; border-top: 1px solid ${T.line}">
  <div style="align-self: stretch; padding: 0 20px; display: flex; justify-content: space-between">${mono(`${m.when} · ${mg >= 0 ? 'LT ahead' : 'BkB ahead'}`, { color: T.ink, w: 700 })}${mono('1.5×')}</div>
  ${fn(m, 1.5)}
</div>`;
}).join('');
const islandBoard = (h, v, what, fn) => board(h, `${head(v, what)}<div style="position: absolute; left: 0; right: 0; top: 76px">${islandRows(fn)}</div>`);
const { IW, IH, CAM, MINW } = R11;
const num = (x, s, col, size = 18) => `<span style="font-family: ${T.cond}; font-size: ${size * s}px; font-weight: 800; line-height: 1; color: ${col}">${x}</span>`;
function compactB(m, s) {
  const mg = R11.margin(m);
  return `<div role="img" aria-label="LT ${f1(m.teams[R11.D.me].total)}, BkB ${f1(m.teams[R11.D.opp].total)}" style="position: relative; width: ${(2 * IW + CAM) * s}px; height: ${IH * s}px; border-radius: ${(IH / 2) * s}px; background: #000; box-shadow: 0 0 0 ${s}px rgba(139,124,255,0.35)">
  <div style="position: absolute; left: ${10 * s}px; top: 0; height: 100%; display: flex; align-items: center">${num(f1(m.teams[R11.D.me].total), s, R11.tone(mg), 21)}</div>
  <div style="position: absolute; right: ${10 * s}px; top: 0; height: 100%; display: flex; align-items: center">${num(f1(m.teams[R11.D.opp].total), s, T.ink, 21)}</div>
</div>`;
}
function compactC(m, s) {
  const mg = R11.margin(m);
  const status = m.phase === 'pre' ? '8:30a' : `${m.teams[R11.D.me].players.filter((p) => p.starter && p.state === 'in').length} live`;
  return `<div role="img" aria-label="Margin ${f1(mg)}" style="position: relative; width: ${(2 * IW + CAM) * s}px; height: ${IH * s}px; border-radius: ${(IH / 2) * s}px; background: #000; box-shadow: 0 0 0 ${s}px rgba(139,124,255,0.35)">
  <div style="position: absolute; left: ${7 * s}px; top: 0; width: ${(IW - 7) * s}px; height: 100%; display: flex; align-items: center; gap: ${4 * s}px">${logo('LT', 20 * s)}${num(`${mg >= 0 ? '▲' : '▼'}${Math.round(Math.abs(mg))}`, s, R11.tone(mg), 17)}</div>
  <div style="position: absolute; right: ${8 * s}px; top: 0; width: ${(IW - 8) * s}px; height: 100%; display: flex; align-items: center; justify-content: flex-end">${num(status.toUpperCase(), s, T.sub, 14)}</div>
</div>`;
}
const otherApp = (s) => `<div aria-label="another app's Live Activity" style="width: ${IH * s}px; height: ${IH * s}px; border-radius: 50%; background: #000; display: flex; align-items: center; justify-content: center"><svg width="${16 * s}" height="${16 * s}" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="9" r="6" fill="none" stroke="#FF9F0A" stroke-width="2"></circle><path d="M8 9 V5.5 M6.5 1.5 h3" stroke="#FF9F0A" stroke-width="2" stroke-linecap="round"></path></svg></div>`;
const pill = (inner, s) => `<div style="display: flex; align-items: center; gap: ${7 * s}px"><div style="width: ${(MINW + CAM) * s}px; height: ${IH * s}px; border-radius: ${(IH / 2) * s}px; background: #000; display: flex; box-shadow: 0 0 0 ${s}px rgba(139,124,255,0.35)"><div style="width: ${MINW * s}px; height: 100%; display: flex; align-items: center; justify-content: center">${inner}</div></div>${otherApp(s)}</div>`;
function minimalB(m, s) {
  const mg = R11.margin(m), col = R11.tone(mg);
  return pill(`<span role="img" aria-label="LT ${mg >= 0 ? 'ahead' : 'behind'}" style="display: flex">${logo('LT', 24 * s, `box-shadow: 0 0 0 ${2 * s}px #000, 0 0 0 ${3.5 * s}px ${col}`)}</span>`, s);
}
function minimalC(m, s) {
  const mg = R11.margin(m), col = R11.tone(mg);
  return pill(`<span role="img" aria-label="Margin ${Math.round(mg)}" style="width: ${28 * s}px; height: ${28 * s}px; border-radius: 50%; background: ${col}; color: #0A0A0B; display: flex; align-items: center; justify-content: center; font-family: ${T.cond}; font-size: ${15 * s}px; font-weight: 800">${Math.round(Math.abs(mg))}</span>`, s);
}
const row8 = {
  item: 'Island · compact', h: 330,
  question: 'What sits either side of the camera while one activity runs?',
  variants: [
    { name: 'logos and scores', body: islandBoard(330, 'A · current', 'Your logo and score left (colored by the margin), theirs right.', R11.compact) },
    { name: 'scores only', body: islandBoard(330, 'B · scores only', 'Bigger numbers, no logos.', compactB) },
    { name: 'margin and status', body: islandBoard(330, 'C · margin and status', 'Your logo and the margin left; kickoff or players live right.', compactC) },
  ],
};
const row9 = {
  item: 'Island · minimal', h: 330,
  question: 'When another app shares the island, what is your one small circle?',
  variants: [
    { name: 'arrow and margin', body: islandBoard(330, 'A · current', '▲ or ▼ and the whole margin, colored.', R11.minimal) },
    { name: 'logo with a ring', body: islandBoard(330, 'B · logo with a ring', 'Your logo, ringed green when ahead, red when behind.', minimalB) },
    { name: 'colored disk', body: islandBoard(330, 'C · colored disk', 'The margin in a green or red disk.', minimalC) },
  ],
};

// expanded: one moment (2:10p), at actual size
const EARLY = LM.Early;
const { EW, EH, SH } = R11;
const stripOf = (m) => R11.strip(m, EW - 28, SH, { style: `left: 14px; top: ${EH - 14 - SH}px` });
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
  ${mono('Playing now', { size: 9.5 })}
  <span style="display: flex; align-items: center; gap: 4px">${theirs.map((p) => faceOr(p, 30, 'opacity: 0.85')).join('')}</span>
</div>`;
}
const expBoard = (v, what, html, h = 260) => board(h, `${head(v, what)}<div style="position: absolute; left: 11px; top: 76px">${html}</div>`);
const expShort = swap(swap(R11.expanded(EARLY), stripOf(EARLY), ''), `height: ${EH}px; border-radius: ${R11.ER}px`, `height: 84px; border-radius: 42px`);
const row10 = {
  item: 'Island · expanded', h: 260,
  question: 'On a long press (and every alert), what fills the bottom?',
  variants: [
    { name: 'kickoff-window strip', body: expBoard('A · current', 'Scores and margin, and A\'s chalk strip of kickoff windows. 2:10p, real.', R11.expanded(EARLY)) },
    { name: 'who is playing now', body: expBoard('B · who is playing now', 'Your starters on the field (left) and theirs (right) instead of the strip.', swap(R11.expanded(EARLY), stripOf(EARLY), nowRow(EARLY))) },
    { name: 'scores only, short', body: expBoard('C · scores only', 'The shortest height (84 pt): scores and margin, nothing under.', expShort) },
  ],
};

// alert: the week's one lead change (12:54p, real)
const FLIP = R11.ALERTS[0];
const quiet = { ...FLIP, event: undefined };
function alertB() {
  // the strip stays; the marker circles the new margin
  const loop = markerLoop(60, 22, 48, 18, { size: 3.2, seed: 6, rot: -2.4 });
  return `<div style="position: relative">${R11.expanded(quiet)}<svg aria-hidden="true" width="120" height="44" style="position: absolute; left: ${EW / 2 - 60}px; top: 29px; overflow: visible; pointer-events: none">${F.ink(loop)}</svg></div>`;
}
function alertC() {
  // the outcome first: one big line, the play underneath in small type
  const top = FLIP.event.movers[0];
  const bottom = `<div style="position: absolute; left: 16px; right: 16px; top: ${EH - 14 - SH}px; height: ${SH}px; display: flex; flex-direction: column; justify-content: center; gap: 4px; border-top: 1px solid ${T.line}">${cond('LT takes the lead', 26)}${mono(`${top.name} +${f1(top.delta)} · ${FLIP.when} · −0.1 → +0.1`, { size: 9.5, color: T.sub })}</div>`;
  return swap(R11.expanded(quiet), stripOf(quiet), bottom);
}
const row11 = {
  item: 'Island · lead-change alert', h: 260,
  question: 'When the lead changes (12:54p, real), what does the alert show?',
  variants: [
    { name: 'who moved it', body: expBoard('A · current', 'The player who moved it, his points, the game clock, the margin before → after.', R11.expanded(FLIP)) },
    { name: 'marker on the margin', body: expBoard('B · marker on the margin', 'Nothing new to read: the strip stays and the marker circles the new margin.', alertB()) },
    { name: 'the outcome, big', body: expBoard('C · the outcome, big', 'One big line says what happened; the play is small type under it.', alertC()) },
  ],
};

const ROWS = [row1, row2, row3, row4, row5, row6, row7, row8, row9, row10, row11];
const NOTES = {
  real: 'Real: This Week and the pair sheet (round 7, Nov 10–11 ESPN read), the widgets (round 10, Nov 10 read), the 1:05p score in row 6 B (the week 10 log), and every island number (the week 10 log, Nov 15–16). Made up: the signal values, reasons and evidence in rows 2–3 (no engine signals yet), the ▲1.8 edge and pips, the second league in row 1, the other app\'s timer in row 9, wallpapers.',
};
module.exports = { ROWS, NOTES, families };
