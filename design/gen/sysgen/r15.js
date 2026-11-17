// Round 15 · States and surfaces. The clip and This Week in every state, offline and errors, Reduce
// Transparency (glass is everywhere now), light mode, the component gallery, checks of existing views
// on other surfaces, and three follow-ups from round 12's picks. Drawn with the round 12 picks applied
// (k14.js). Data: the round 7, 9, 10 and 11 files and the week 10 live log already on disk.
const K = require('./core');
const F = require('./c_film');
const R7 = require('./r7');
const R9 = require('./r9');
const R10 = require('./r10');
const R11 = require('./r11');
const X = require('./k14');
const { C, logo, blob, HEAD, glassBg, rPath, rEllipse, strokePaths, arrowHead, markerLoop, closeX } = K;
const { T, families, mono, pips, chalkPanel, chalkSvg, chalkAttr, ringImg } = R7;
const { cond, cap, f1, V } = R10;
const { board, head, phone, text, swap, WEEKG, TOP, TABS, SEG, GLASS_CARD, glassCard, flowCard, scrim, sheet, sheetTitle, btn, link, field, toggle, appTile, lockClock, lockCorners, minimalB, expandedB, scoreAt } = X;

const film = () => F.filmLayer();
const at = (style, inner) => `<div style="position: absolute; ${style}">${inner}</div>`;
const hand = (t, size, col, style = '') => `<div style="position: absolute; font-family: ${T.hand}; font-size: ${size}px; font-weight: 700; line-height: 1.05; color: ${col}; white-space: nowrap; ${style}">${t}</div>`;
const markerSvg = (w, h, d, style) => `<svg aria-hidden="true" width="${w}" height="${h}" style="position: absolute; ${style}; pointer-events: none; overflow: visible; z-index: 14">${F.ink(d)}</svg>`;
const marker = (t, style, size = 18) => `<div style="position: absolute; ${style}; font-family: ${T.marker}; font-size: ${size}px; line-height: 1.05; color: #FFFFFF; white-space: nowrap; z-index: 14">${t}</div>`;
const LM = Object.fromEntries(R11.MOMENTS.map((m) => [m.id, m]));
const FLIP = R11.ALERTS[0];
const ALLEN = FLIP.teams[R11.D.me].players.find((p) => p.name === 'Josh Allen');
const sec = (title, inner, o = {}) => `<section style="display: flex; flex-direction: column; gap: ${o.gap || 10}px"><h3 style="margin: 0">${mono(title, { color: T.ink, w: 700, size: 11 })}</h3>${inner}</section>`;

// ---------- light mode: one pass of color swaps over a dark board ----------
function lightMap(html, o = {}) {
  const map = {
    '#0A0A0B': '#F2F0EA', '#0B0B0D': '#FFFFFF', '#0B0C0E': '#E9EDF1', '#131315': '#FFFFFF', '#0F0F11': '#F7F6F2', '#1B1B1E': '#ECECEE', '#1C1C1F': '#E6E6EA',
    '#F2F2F0': '#151517', '#F4F4F7': '#151517', '#C9C9CC': '#45454B', '#B4B4BC': '#55555C', '#8A8A90': '#6B6B72', '#5A5A60': '#9A9AA0',
    '#30D158': '#1B7F3B', 'rgba(48,209,88,': 'rgba(27,127,59,', '#FF5468': '#C8102E', 'rgba(255,84,104,': 'rgba(200,16,46,', '#FF9F0A': '#A85A00', 'rgba(255,159,10,': 'rgba(168,90,0,',
    '#8B7CFF': '#5B4BDB', '#B3A9FF': '#4A3BC4', 'rgba(139,124,255,': 'rgba(91,75,219,',
    'rgba(19,19,21,': 'rgba(255,255,255,', 'rgba(11,11,13,': 'rgba(255,255,255,',
    'rgba(22,22,24,0.55)': 'rgba(255,255,255,0.62)', 'rgba(24,24,26,0.55)': 'rgba(255,255,255,0.62)', 'rgba(40,40,46,0.50)': 'rgba(255,255,255,0.62)', 'rgba(40,40,44,0.6)': 'rgba(255,255,255,0.7)',
    'rgba(255,255,255,0.16)': 'rgba(0,0,0,0.10)', 'rgba(255,255,255,0.10)': 'rgba(0,0,0,0.09)', 'rgba(255,255,255,0.07)': 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0.08)': 'rgba(0,0,0,0.05)',
    'rgba(255,255,255,0.06)': 'rgba(0,0,0,0.05)', 'rgba(255,255,255,0.12)': 'rgba(0,0,0,0.06)', 'rgba(255,255,255,0.13)': 'rgba(0,0,0,0.07)', 'rgba(255,255,255,0.05)': 'rgba(0,0,0,0.05)',
    'rgba(255,255,255,0.25)': 'rgba(0,0,0,0.25)', 'rgba(255,255,255,0.35)': 'rgba(0,0,0,0.3)', 'rgba(255,255,255,0.3)': 'rgba(0,0,0,0.25)', 'rgba(255,255,255,0.03)': 'rgba(0,0,0,0.03)',
    'rgba(0,0,0,0.55)': 'rgba(0,0,0,0.06)', '#FFFFFF': o.marker || '#151517',
  };
  if (o.board) Object.assign(map, { '#EDEDE4': '#1F3A8A', 'rgba(237,237,228,': 'rgba(31,58,138,', '#283032': '#FFFFFF', '#1C2123': '#F6F6F2', '#181B1D': '#EFEFEA' });
  const keys = Object.keys(map).sort((a, b) => b.length - a.length).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return html.replace(new RegExp(keys.join('|'), 'g'), (m) => map[m]);
}

// ---------- 1 · States on the clip and This Week ----------
const still = (id, o = {}) => `<img src="${blob(id)}" alt="" style="position: absolute; ${o.pos || 'right: 0; bottom: 0'}; width: ${o.w || 150}px; height: ${o.h || 100}px; object-fit: cover; object-position: 50% 18%; ${o.style || ''}">`;
const STATES = [
  { k: 'nocall', label: 'Clip 02 · RB · no call', title: 'Hubbard or Javonte W.', reason: '2 for, 2 against · settles Fri',
    photo: still(HEAD['Javonte Williams'], { pos: 'left: 0; bottom: 0', w: 80, h: 80, style: 'filter: grayscale(1); opacity: 0.8' }) + still(HEAD['Chuba Hubbard'], { pos: 'right: -6px; bottom: 0', w: 96, h: 96, style: 'filter: grayscale(1); opacity: 0.9' }),
    A: F.chip('n', 'No call') + `<span style="margin-left: 4px">${pips(2, 4, T.muted)}</span>`, B: ['dash', T.muted, '–'], Cs: ['No call', T.muted] },
  { k: 'bye', label: 'Clip 01 · TE · bye', title: 'Colston Loveland', reason: 'CHI on bye · no TE on your bench',
    photo: still(HEAD['Colston Loveland'], { style: 'filter: grayscale(0.7) brightness(0.8)' }), A: F.chip('h', 'Bye'), B: ['hatch', C.orange, 'B'], Cs: ['Bye', C.orange] },
  { k: 'q', label: 'Clip 02 · WR · questionable', title: 'Garrett Wilson', reason: 'In or out by 10:30a, 90 min before 12p',
    photo: still(HEAD['Garrett Wilson']), A: F.chip('h', 'Q') + F.chip('g', '▲ Role') + F.chip('b', '▼ Matchup'), B: ['solid', C.orange, 'Q'], Cs: ['Q', C.orange] },
  { k: 'live', label: 'Live · QB · BUF @ NYJ', title: `Josh Allen ${f1(ALLEN.pts)}`, reason: `${ALLEN.detail.replace(' - ', ' ')} · as of 12:54p`,
    photo: still(HEAD['Josh Allen']), A: `<span style="display: inline-flex; align-items: center; gap: 6px; height: 22px; padding: 0 8px; border-radius: 4px; box-shadow: inset 0 0 0 1.5px ${T.ink}; font-family: ${T.cond}; font-size: 15px; font-weight: 700; letter-spacing: 0.4px; color: ${T.ink}"><span style="width: 7px; height: 7px; border-radius: 50%; background: ${T.ink}"></span>LIVE</span>`, B: ['solid', T.ink, '●'], Cs: ['Live', T.ink] },
  { k: 'final', label: 'Clip 03 · FLEX · final', title: 'Jam. Williams 9.0', reason: 'over Meyers 6.4 · the call was right',
    photo: still(HEAD['Jakobi Meyers'], { pos: 'left: 0; bottom: 0', w: 76, h: 72, style: 'filter: grayscale(1) brightness(0.95); opacity: 0.8' }) + still(HEAD['Jameson Williams'], { pos: 'right: -6px; bottom: 0', w: 96, h: 96 }),
    A: F.chip('g', '✓ Right +2.6'), B: ['solid', C.green, '✓'], Cs: ['✓ +2.6', C.green] },
];
const RAIL = { dash: (c) => `repeating-linear-gradient(180deg, ${c} 0 7px, transparent 7px 12px)`, hatch: (c) => `repeating-linear-gradient(135deg, ${c} 0 3px, transparent 3px 7px)`, solid: (c) => c, dots: (c) => `radial-gradient(circle, ${c} 1.6px, transparent 2.2px) 0 0 / 8px 8px` };
const stampEl = (t, col, style) => `<span style="position: absolute; ${style}; display: inline-flex; align-items: center; height: 32px; padding: 0 10px; border-radius: 5px; border: 2.5px solid ${col}; color: ${col}; font-family: ${T.cond}; font-size: 20px; font-weight: 800; letter-spacing: 0.8px; text-transform: uppercase; white-space: nowrap; transform: rotate(-7deg); background: rgba(10,10,11,0.62); opacity: 0.95">${t}</span>`;
function sclip(v, s) {
  const left = v === 'B' ? 24 : 14;
  const rail = v === 'B' ? `<span aria-hidden="true" style="position: absolute; left: 0; top: 0; bottom: 0; width: 8px; background: ${RAIL[s.B[0]](s.B[1])}"></span><span aria-label="${s.k}" style="position: absolute; left: 0; top: 10px; width: 20px; height: 20px; border-radius: 0 10px 10px 0; background: ${s.B[1]}; color: #0A0A0B; display: flex; align-items: center; justify-content: center; font-family: ${T.cond}; font-size: 14px; font-weight: 800">${s.B[2]}</span>` : '';
  const chips = v === 'A' ? s.A : v === 'B' ? (s.k === 'q' ? F.chip('g', '▲ Role') + F.chip('b', '▼ Matchup') : '') : (s.k === 'q' ? F.chip('g', '▲ Role') + F.chip('b', '▼ Matchup') : '');
  const stamp = v === 'C' ? stampEl(s.Cs[0], s.Cs[1], 'right: 18px; top: 34px') : '';
  return `<div style="position: relative; height: 100px; border-radius: 12px; ${GLASS_CARD}; overflow: hidden">
  <div style="position: absolute; right: 0; top: 0; width: 160px; height: 100px">${s.photo}</div>
  <div style="position: absolute; right: 0; top: 0; width: 160px; height: 100px; background: linear-gradient(90deg, rgba(19,19,21,0.95) 0%, rgba(19,19,21,0.5) 35%, rgba(19,19,21,0) 70%)"></div>
  ${rail}${stamp}
  <div style="position: absolute; left: ${left}px; top: 10px; right: 120px; display: flex; flex-direction: column; gap: 3px">${mono(s.label)}<span style="font-family: ${T.cond}; font-size: 23px; font-weight: 700; line-height: 1; text-transform: uppercase; white-space: nowrap; color: ${s.k === 'bye' || s.k === 'nocall' ? T.sub : T.ink}">${s.title}</span><span style="font-size: 12.5px; color: ${T.sub}; white-space: nowrap">${s.reason}</span></div>
  <div style="position: absolute; left: ${left}px; bottom: 9px; display: flex; gap: 5px; align-items: center">${chips}</div>
</div>`;
}
function emptyCard(v) {
  const rail = v === 'B' ? `<span aria-hidden="true" style="position: absolute; left: 0; top: 0; bottom: 0; width: 8px; background: ${RAIL.dash('rgba(255,255,255,0.3)')}"></span>` : '';
  const stamp = v === 'C' ? stampEl('Tue', T.muted, 'right: 18px; top: 30px') : '';
  return `<div style="position: relative; height: 104px; border-radius: 12px; ${GLASS_CARD}; overflow: hidden">${rail}${stamp}<div style="position: absolute; left: ${v === 'B' ? 24 : 14}px; top: 12px; right: 110px; display: flex; flex-direction: column; gap: 4px">${mono('This Week · empty · Tuesday')}${cond('Nothing to review yet', 23, { w: 700 })}<span style="font-size: 12.5px; line-height: 1.3; color: ${T.sub}">Calls come Wednesday morning, when matchups refresh.</span></div></div>`;
}
function staleRow(v) {
  const flag = v === 'A' ? mono('Updated 40 min ago · ESPN slow', { color: C.orange, w: 700 })
    : v === 'B' ? `<span style="display: flex; align-items: center; gap: 8px"><span aria-hidden="true" style="width: 40px; height: 8px; background: ${RAIL.dots(C.orange)}"></span>${mono('Updated 40 min ago', { color: C.orange, w: 700 })}</span>`
      : `<span style="position: relative; height: 34px">${stampEl('As of 1:30p', C.orange, 'position: relative; display: inline-flex; left: 6px; top: 2px; transform: rotate(-3deg)')}</span>`;
  const stamp = '';
  return `<div style="display: flex; flex-direction: column; gap: 8px">
  <div style="position: relative; height: 52px; border-radius: 10px; ${GLASS_CARD}; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; overflow: hidden; ${v === 'B' ? `box-shadow: inset 0 0 0 1.5px rgba(255,159,10,0.6)` : ''}">
    <div style="display: flex; align-items: center; gap: 8px; padding-left: 10px; height: 100%; box-shadow: inset 4px 0 0 ${T.you}">${logo('LT', 30)}${cond('LT', 22, { w: 700 })}<span style="margin-left: auto; padding-right: 10px">${cond('64.2', 28, { w: 700 })}</span></div>
    ${mono('Live', { style: 'padding: 0 4px' })}
    <div style="display: flex; align-items: center; gap: 8px; padding-right: 10px; flex-direction: row-reverse; height: 100%">${logo('BkB', 30)}${cond('BKB', 22, { w: 700, color: T.sub })}<span style="margin-right: auto; padding-left: 10px">${cond('51.0', 28, { w: 700, color: T.sub })}</span></div>
    ${stamp}
  </div>
  ${flag}
</div>`;
}
function statesBoard(v, what) {
  const lbl = (t) => mono(t, { color: T.sub, w: 700 });
  return board(1010, `${head(`${v} · ${what[0]}`, what[1])}
<div style="position: absolute; left: 18px; right: 18px; top: 92px; display: flex; flex-direction: column; gap: 10px">
  ${lbl('The clip: no call, bye, questionable, live, final')}
  ${STATES.map((s) => sclip(v, s)).join('')}
  ${lbl('This Week: empty, stale')}
  ${emptyCard(v)}
  ${staleRow(v)}
</div>`);
}
const row1 = {
  item: 'States on the clip and This Week', h: 1010,
  question: 'How does a clip show no call, bye, questionable, live and final, and This Week empty and stale?',
  variants: [
    { name: 'label and chip', what: 'The state is in the clip’s label and a chip (the system as it is).', body: statesBoard('A', ['label and chip', 'The state is in the label line and a chip, as round 7 drew it. Shape and word carry it, not color alone.']) },
    { name: 'an edge rail', what: 'A rail down the left edge, with a pattern and a glyph for each state.', body: statesBoard('B', ['an edge rail', 'A rail down the left edge: dashed no call, hatched bye, solid Q, live and final; dotted stale.']) },
    { name: 'a stamp on the film', what: 'The state is stamped over the photo, like a film can label.', body: statesBoard('C', ['a stamp on the film', 'A rubber stamp over the photo says the state. Fewer chips; the stamp is the one thing to read.']) },
  ],
};

// ---------- 2 · Offline and errors ----------
const CLIPS = [476, 614, 752];
function offA() {
  const bar = `<div role="status" style="position: absolute; left: 50%; transform: translateX(-50%); top: 786px; z-index: 12; display: flex; align-items: center; gap: 10px; height: 44px; padding: 0 8px 0 16px; border-radius: 22px; ${glassBg('rgba(36,36,40,0.82)')}; white-space: nowrap"><span style="width: 8px; height: 8px; border-radius: 50%; background: ${C.orange}"></span>${X.text('Offline · showing 11:42a', { size: 15, w: 600, color: T.ink })}${btn('Retry', { w: 76, h: 32, size: 14 })}</div>`;
  const stamp = mono('As of 11:42a', { color: C.orange, w: 700, style: 'position: absolute; right: 22px; top: 232px; z-index: 6' });
  return WEEKG.replace(/<nav aria-label="Tabs"/, `${stamp}${bar}<nav aria-label="Tabs"`);
}
function offB() {
  const loop = markerLoop(198, 70, 196, 70, { size: 4.5, seed: 6, rot: -2.7 });
  const works = [['✓', 'Your 3 clips from 11:42a are saved here'], ['✓', 'Calls still lock at 7:30a and 11a'], ['→', 'Lineup changes: make them in ESPN’s app']];
  return phone(`${film()}${TOP}
<div style="position: absolute; left: 22px; right: 22px; top: 176px">${cond('ESPN isn’t<br>answering', 58, { lh: 0.95, style: 'white-space: normal' })}</div>
${markerSvg(400, 150, loop, 'left: 4px; top: 166px')}
<div style="position: absolute; left: 22px; right: 22px; top: 346px; display: flex; flex-direction: column; gap: 14px">
  ${X.text('Film Room tried 3 times since 11:50a. It isn’t your phone: other leagues load fine.', { size: 16 })}
  ${mono('What still works', { color: T.ink, w: 700 })}
  ${works.map(([g, t]) => `<div style="display: flex; gap: 12px; align-items: baseline"><span style="width: 14px; font-family: ${T.cond}; font-size: 18px; font-weight: 800; color: ${g === '✓' ? C.green : T.sub}">${g}</span>${X.text(t, { size: 15.5, color: T.ink })}</div>`).join('')}
</div>
<div style="position: absolute; left: 22px; right: 22px; top: 700px; display: flex; gap: 12px">${btn('Show saved clips', {})}${btn('Retry', { w: 120, primary: true })}</div>
${TABS}`);
}
function offC() {
  const tag = (top) => `<span style="position: absolute; right: 30px; top: ${top + 10}px; z-index: 6; display: inline-flex; align-items: center; gap: 5px; height: 22px; padding: 0 8px; border-radius: 11px; background: rgba(10,10,11,0.7); box-shadow: inset 0 0 0 1px rgba(255,159,10,0.6); font-family: ${T.mono}; font-size: 10px; font-weight: 700; letter-spacing: 0.6px; color: ${C.orange}">↻ 11:42A</span>`;
  const toast = (t, action, top) => `<div role="status" style="position: absolute; left: 16px; right: 16px; top: ${top}px; z-index: 12; display: flex; align-items: center; gap: 10px; height: 48px; padding: 0 8px 0 16px; border-radius: 24px; ${glassBg('rgba(36,36,40,0.84)')}"><span style="width: 8px; height: 8px; border-radius: 50%; background: ${C.orange}; flex-shrink: 0"></span>${X.text(t, { size: 14.5, w: 600, color: T.ink, style: 'flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis' })}${action ? btn(action, { w: 96, h: 34, size: 14, primary: true }) : ''}</div>`;
  return WEEKG.replace(/<nav aria-label="Tabs"/, `${CLIPS.map(tag).join('')}${toast('Can’t reach ESPN · retrying', '', 722)}${toast('League 2: ESPN sign-in expired', 'Sign in', 778)}<nav aria-label="Tabs"`);
}
const row2 = {
  item: 'Offline and errors', h: 932,
  question: 'When ESPN or the network fails, what does the screen do?',
  variants: [
    { name: 'keep the data, say how old', what: 'Everything stays; a capsule says offline and since when.', body: offA() },
    { name: 'one honest screen', what: 'A full screen: what broke, what still works, Retry.', body: offB() },
    { name: 'per card, plus toasts', what: 'Each card stamped with its time; toasts for ESPN and an expired sign-in.', body: offC() },
  ],
};

// ---------- 3 · Reduce Transparency ----------
const GLASS_RE = /background: ([^;]+); backdrop-filter: blur\(24px\) saturate\(180%\); -webkit-backdrop-filter: blur\(24px\) saturate\(180%\); border: 1px solid rgba\(255,255,255,0\.16\); box-shadow: inset 0 1px 0 rgba\(255,255,255,0\.18\), inset 0 -1px 0 rgba\(0,0,0,0\.25\), 0 8px 24px rgba\(0,0,0,0\.28\)/g;
const solidify = (html, bg, border) => { const out = html.replace(GLASS_RE, `background: ${bg}; border: ${border}`); if (out === html) throw new Error('no glass found'); return out; };
const rtNote = (t) => `<div style="position: absolute; left: 0; right: 0; top: 884px; text-align: center; z-index: 21">${mono(t, { color: T.sub })}</div>`;
const row3 = {
  item: 'Reduce Transparency', h: 932,
  question: 'With Reduce Transparency on, what replaces the glass (now on chrome and cards)?',
  variants: [
    { name: 'the system’s gray', what: 'What iOS does to its own glass: an opaque gray, no edge.', body: solidify(WEEKG, '#1C1C1E', '0 solid transparent') },
    { name: 'the film panel', what: 'Our panel color and its hairline edge: the look before glass went everywhere.', body: solidify(WEEKG, '#131315', '1px solid rgba(255,255,255,0.10)') },
    { name: 'film panel, high contrast', what: 'With Increase Contrast too: brighter edges and gray text.', body: lightOff(solidify(WEEKG, '#131315', '1.5px solid rgba(255,255,255,0.55)')) },
  ],
};
function lightOff(html) { return html.split('#C9C9CC').join('#E4E4E8').split('#8A8A90').join('#B4B4BC').split('#B4B4BC;').join('#D0D0D6;'); }

// ---------- 4 · Light mode ----------
const PRE = R10.MOMENTS.find((m) => m.id === 'Pre');
const lightWall = `<div aria-hidden="true" style="position: absolute; inset: 0; background: radial-gradient(120% 90% at 18% 8%, #E3E8EE 0%, #C4CED8 60%, #A9B5C2 100%)"></div>`;
const widgetStrip = (w, wall) => `<div style="position: absolute; left: 0; right: 0; top: 932px; height: 280px; border-top: 1px solid ${T.line}; overflow: hidden">${wall}<div style="position: absolute; left: 20px; top: 14px; z-index: 2">${mono('Home Screen · medium widget, 7:00a', { color: '#33363B', w: 700 })}</div><div style="position: absolute; left: 0; top: 0; width: 430px; height: 280px">${w}</div></div>`;
const widgetAt = (inner) => R10.widget(33, 44, 364, 170, inner, { label: 'Film Room medium widget' }).replace('color: rgba(255,255,255,0.85); text-shadow: 0 1px 2px rgba(0,0,0,0.4)', 'color: #1D2024');
const lightBoard = (phoneHtml, strip) => `<div style="width: 430px; height: 1212px; position: relative; overflow: hidden; background: #F2F0EA; font-family: ${X.FONT}">${X.DEFS}<div style="position: absolute; left: 0; top: 0">${phoneHtml}</div>${strip}</div>`;
function lightA() {
  return lightBoard(lightMap(WEEKG), widgetStrip(lightMap(widgetAt(R10.mediumB(PRE))), lightWall));
}
function lightB() {
  const banner = `<div style="position: absolute; left: 10px; right: 10px; top: 54px; z-index: 19; border-radius: 22px; ${glassBg('rgba(246,246,248,0.86)')}; padding: 12px 14px; display: grid; grid-template-columns: 38px minmax(0, 1fr); gap: 10px; align-items: center">${appTile(38)}<span style="display: flex; flex-direction: column; gap: 1px"><span style="display: flex; justify-content: space-between"><span style="font-size: 14.5px; font-weight: 600; color: #111">Calls lock in 60 min</span><span style="font-size: 12.5px; color: #6B6B72">now</span></span><span style="font-size: 14px; color: #2A2A30">The phone is in light mode; Film Room stays dark.</span></span></div>`;
  return lightBoard(WEEKG.replace(/<nav aria-label="Tabs"/, `${banner}<nav aria-label="Tabs"`), widgetStrip(widgetAt(R10.mediumB(PRE)), lightWall));
}
function lightC() {
  return lightBoard(lightMap(WEEKG, { board: true, marker: '#C62828' }), widgetStrip(lightMap(widgetAt(R10.mediumB(PRE)), { board: true, marker: '#C62828' }), lightWall));
}
const row4 = {
  item: 'Light mode', h: 1212,
  question: 'In light mode, what happens to the film, the chalkboard and the marker?',
  variants: [
    { name: 'daylight film', what: 'Paper-light film, dark ink, a black marker; chalkboards stay dark slate (the board on the wall).', body: lightA() },
    { name: 'stays dark', what: 'Film Room keeps its dark look; only the system around it turns light.', body: lightB() },
    { name: 'whiteboard', what: 'Everything light: the chalkboard becomes a whiteboard in blue, the marker red.', body: lightC() },
  ],
};

// ---------- 5 · The component gallery (one column: there is one gallery) ----------
const SIG = [
  { name: 'Role', dir: 1, pts: 1.4, why: 'Snaps 85% vs 71%, air yards 43% vs 24%', conf: 'last 5 games · Fri' },
  { name: 'Market', dir: 1, pts: 0.9, why: 'Props 13.6 vs 11.9', conf: '6 books · Sun 7:10a' },
  { name: 'Matchup', dir: -1, pts: 0.5, why: 'NE allows 38.4 to WRs, TEN 40.7', conf: '9 games · shrunk' },
];
const sigLine = (s, first) => `<div style="display: grid; grid-template-columns: 16px minmax(0, 1fr) auto; gap: 3px 8px; align-items: baseline; padding: 8px 0; ${first ? '' : `border-top: 1px solid ${T.line}`}"><span style="font-family: ${T.cond}; font-size: 16px; font-weight: 800; color: ${s.dir > 0 ? C.green : C.red}">${s.dir > 0 ? '▲' : '▼'}</span><span style="display: flex; flex-direction: column; gap: 2px; min-width: 0">${cond(s.name, 17, { w: 700 })}<span style="font-size: 11.5px; color: ${T.sub}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${s.why}</span>${mono(s.conf, { size: 9 })}</span>${cond(`${s.dir > 0 ? '+' : '−'}${f1(s.pts)}`, 19, { w: 700, color: s.dir > 0 ? C.green : C.red })}</div>`;
const pane = (inner, light) => { const html = `<div style="flex: 1 1 0; min-width: 0; border-radius: 14px; padding: 12px; background: ${T.bg}; box-shadow: inset 0 0 0 1px ${T.line}; display: flex; flex-direction: column; gap: 10px">${mono(light ? 'Light' : 'Dark', { size: 9.5 })}${inner}</div>`; return light ? lightMap(html, { marker: '#FFFFFF' }) : html; };
const pair = (inner, o = {}) => `<div style="display: flex; ${o.stack ? 'flex-direction: column;' : ''} gap: 10px">${pane(inner, false)}${pane(inner, true)}</div>`;
const sw = (bg, name) => `<span style="display: flex; flex-direction: column; gap: 3px"><span style="height: 26px; border-radius: 6px; background: ${bg}; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.14)"></span><span style="font-size: 10.5px; color: ${T.sub}">${name}</span></span>`;
function gallery() {
  const H = 3540;
  const colors = `<div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px">${[[T.ink, 'Ink'], [T.sub, 'Sub'], [T.muted, 'Muted'], [T.panel, 'Panel'], [C.green, 'For'], [C.red, 'Against'], [C.orange, 'Heads-up'], [T.you, 'You']].map(([c, n]) => sw(c, n)).join('')}</div>`;
  const chips = `<div style="display: flex; flex-wrap: wrap; gap: 6px; align-items: center">${F.chip('g', '▲ 1.8')}${pips(2, 3)}${F.chip('n', 'No call')}${F.chip('g', '✓ +2.6')}${F.chip('b', '✗ −3.1')}${F.chip('h', 'Q')}${F.chip('h', 'Bye')}${F.chip('h', 'Line moved')}</div>`;
  const controls = `<div style="display: flex; flex-direction: column; gap: 10px">
    <div style="display: flex; align-items: center; gap: 8px"><button style="display: flex; align-items: center; gap: 8px; height: 42px; padding: 0 14px 0 6px; border-radius: 21px; ${glassBg(T.tint)}; font-size: 15px; font-weight: 600; color: #F4F4F7; white-space: nowrap">${logo('LT', 30)}LA CRIB CUP v4 ⌄</button>${closeX({ tint: 'rgba(40,40,44,0.6)' })}</div>
    ${btn('Primary', { primary: true, h: 40, size: 14 })}${btn('Secondary', { h: 40, size: 14 })}
    <div style="display: flex; gap: 8px; align-items: center">${toggle(true, 'On')}${toggle(false, 'Off')}</div>
  </div>`;
  const live = `<div style="display: flex; flex-direction: column; gap: 14px; align-items: flex-start">
    ${mono('Island · compact (A) and minimal (B)', { size: 9.5 })}
    ${R11.compact(LM.Early, 1)}
    ${minimalB(LM.Early, 1)}
    ${mono('Island · expanded (B, who is playing now)', { size: 9.5 })}
    <div style="width: 394px; height: 155px; overflow: hidden"><div style="transform: scale(0.965); transform-origin: top left">${expandedB(LM.Early)}</div></div>
    ${mono('Island · alert (A, who moved it)', { size: 9.5 })}
    <div style="width: 394px; height: 155px; overflow: hidden"><div style="transform: scale(0.965); transform-origin: top left">${R11.expanded(FLIP)}</div></div>
  </div>`;
  const big = `<div style="position: relative; border-radius: 12px; ${GLASS_CARD}; padding: 14px; display: flex; flex-direction: column; gap: 6px">${mono('Clip 03 · FLEX · call', { size: 14 })}<span style="font-family: ${T.cond}; font-size: 40px; font-weight: 700; line-height: 1; text-transform: uppercase">Start Jam. Williams</span><span style="font-size: 22px; line-height: 1.3; color: ${T.sub}">over Jakobi Meyers</span><div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap">${F.chip('g', '▲ 1.8', { style: 'height: 30px; font-size: 21px' })}${mono('2 of 3 agree', { size: 14, color: T.sub })}</div></div>`;
  const inner = `<div style="position: relative; padding: 22px 18px; display: flex; flex-direction: column; gap: 22px">
  <header style="display: flex; flex-direction: column; gap: 6px">${cond('Component gallery', 40)}${X.text('Every component with round 12’s picks: signal lines, color for direction only, glass on chrome and cards. Dark and light side by side; largest text at the end. Light here is direction A of row 4 (pending).', { size: 14 })}</header>
  ${sec('Color', pair(colors))}
  ${sec('Signal lines · ▲ for, ▼ against; color is direction only', pair(`<div style="border-radius: 12px; ${GLASS_CARD}; padding: 2px 10px">${SIG.map((s, i) => sigLine(s, i === 0)).join('')}</div>`, { stack: true }))}
  ${sec('Calls, results, heads-ups', pair(chips))}
  ${sec('The clip in its states', `<div style="display: flex; flex-direction: column; gap: 8px">${STATES.slice(0, 5).map((s) => sclip('A', s)).join('')}</div>`)}
  ${sec('Controls · glass', pair(controls, { stack: true }))}
  ${sec('Fields', pair(field('ESPN league link or ID', 'fantasy.espn.com/football/league?leagueId=1234567'), { stack: true }))}
  ${sec('Sheet header · no grabber, X top right', `<div style="position: relative; height: 96px; border-radius: 30px 30px 0 0; background: ${T.sheet}; box-shadow: inset 0 1px 0 rgba(255,255,255,0.12); padding: 18px 18px 0; overflow: hidden"><div style="position: absolute; right: 14px; top: 14px">${closeX({ tint: 'rgba(40,40,44,0.6)' })}</div>${sheetTitle('Who’d want Walker III', 'RB · KC · 26.1 this week')}</div>`)}
  ${sec('Live', live)}
  ${sec('Largest text (Accessibility XXXL) · titles wrap, numbers never truncate', big)}
</div>`;
  return board(H, `${film().replace(/height="932"/g, `height="${H}"`)}${inner}`);
}
const row5 = {
  item: 'The component gallery', h: 3540,
  question: 'One column on purpose: the gallery is a check, not a choice. Anything here that looks wrong?',
  variants: [{ name: 'the gallery', what: 'Every component with the round 12 picks, dark and light, and largest text.', body: gallery() }],
};

// ---------- 6 · Checks of existing views on other surfaces (one column) ----------
const AS_OF = scoreAt('2026-11-15T19:55:00Z');
function smallAsOf(scale = 1) {
  return `<div style="width: 170px; height: 170px; border-radius: 22px; background: #0B0B0D; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.08); position: relative; overflow: hidden; transform: scale(${scale}); transform-origin: top left">
  <div style="position: absolute; inset: 14px; display: flex; flex-direction: column; gap: 3px">
    <div style="display: flex; align-items: center; gap: 6px">${logo('LT', 24, `box-shadow: 0 0 0 1.5px ${T.you}`)}<span style="font-size: 12px; color: ${T.muted}">vs</span>${logo('BkB', 24)}</div>
    ${cap('As of 1:55p', { color: C.orange, w: 700, style: 'margin-top: 6px' })}
    <div style="display: flex; align-items: baseline; gap: 6px">${cond(f1(AS_OF.me), 34)}${cond('LT', 15, { w: 700, color: T.sub })}</div>
    <div style="display: flex; align-items: baseline; gap: 6px">${cond(f1(AS_OF.them), 34, { color: T.sub })}${cond('BkB', 15, { w: 700, color: T.muted })}</div>
  </div>
</div>`;
}
function standby(night) {
  const s = 394 / 932;
  const inner = `<div style="position: absolute; inset: 0; background: #000"></div>
<div style="position: absolute; left: 60px; top: 40px">${smallAsOf(2.05)}</div>
<div style="position: absolute; left: 520px; top: 40px; width: 350px; height: 350px; display: flex; align-items: center; justify-content: center; font-size: 190px; font-weight: 700; letter-spacing: -6px; color: #E8E8EA">2:10</div>`;
  return `<div style="position: relative; width: 394px; height: ${430 * s}px; border-radius: 22px; overflow: hidden; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.12); ${night ? 'filter: grayscale(1) sepia(1) saturate(7) hue-rotate(-38deg) brightness(0.75)' : ''}"><div style="position: absolute; left: 0; top: 0; width: 932px; height: 430px; transform: scale(${s}); transform-origin: top left">${inner}</div></div>`;
}
function watch() {
  const m = LM.Early, mg = R11.margin(m);
  return `<div style="display: flex; gap: 16px; align-items: center">
  <div style="position: relative; width: 196px; height: 238px; border-radius: 52px; background: #000; box-shadow: 0 0 0 8px #1D1D20, 0 0 0 9px #333; overflow: hidden; flex-shrink: 0">
    <div style="position: absolute; left: 0; right: 0; top: 16px; text-align: center; font-size: 15px; font-weight: 600; color: #FFFFFF">2:10</div>
    <div style="position: absolute; left: 10px; right: 10px; top: 52px; height: 104px; border-radius: 22px; background: #1F1F22; padding: 10px 12px; box-sizing: border-box; display: flex; flex-direction: column; gap: 6px">
      <div style="display: flex; align-items: center; gap: 6px">${logo('LT', 22, `box-shadow: 0 0 0 1.5px ${T.you}`)}${cond(f1(m.teams.LT.total), 24)}<span style="margin-left: auto">${cond(f1(m.teams.BkB.total), 24, { color: T.sub })}</span>${logo('BkB', 22)}</div>
      <div style="display: flex; align-items: center; justify-content: space-between">${F.chip(mg >= 0 ? 'g' : 'b', `${mg >= 0 ? '▲' : '▼'} ${f1(Math.abs(mg))}`)}${mono('Live', { size: 9 })}</div>
    </div>
    <div style="position: absolute; left: 10px; right: 10px; top: 166px; height: 56px; border-radius: 20px; background: #161618"></div>
  </div>
  ${X.text('watchOS shows iPhone Live Activities in the Smart Stack. Without a small view of our own it uses the compact one; this is the small view we would add. Real 2:10p numbers.', { size: 13 })}
</div>`;
}
function menuBar(light) {
  const m = LM.Early;
  const ink = light ? '#1D1D1F' : '#F2F2F4';
  return `<div style="height: 28px; border-radius: 6px; background: ${light ? 'rgba(236,236,238,0.92)' : 'rgba(30,30,32,0.92)'}; display: flex; align-items: center; justify-content: flex-end; gap: 14px; padding: 0 10px; font-size: 12.5px; color: ${ink}">
  <span style="display: flex; align-items: center; gap: 5px; height: 22px; padding: 0 7px; border-radius: 11px; background: ${light ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.10)'}">${logo('LT', 16)}<b style="font-family: ${T.cond}; font-size: 15px; color: ${light ? '#1B7F3B' : C.green}">${f1(m.teams.LT.total)}</b><b style="font-family: ${T.cond}; font-size: 15px">${f1(m.teams.BkB.total)}</b>${logo('BkB', 16)}</span>
  <span aria-hidden="true" style="width: 18px; height: 10px; border-radius: 3px; box-shadow: inset 0 0 0 1px ${ink}"></span><span aria-hidden="true" style="width: 14px; height: 10px; border-radius: 7px 7px 0 0; box-shadow: inset 0 0 0 1.5px ${ink}"></span><span>Sun Nov 15  2:10 PM</span>
</div>`;
}
function carplay() {
  const m = LM.Early, mg = R11.margin(m);
  const s = 394 / 800;
  const inner = `<div style="position: absolute; inset: 0; background: #0E0F11"></div>
<div style="position: absolute; left: 70px; top: 0; width: 440px; height: 480px; background: repeating-linear-gradient(0deg, #1A1C1F 0 1px, transparent 1px 60px), repeating-linear-gradient(90deg, #1A1C1F 0 1px, transparent 1px 60px), #141518"></div>
<div style="position: absolute; left: 0; top: 0; width: 70px; height: 480px; background: #0A0A0B"></div>
<div style="position: absolute; left: 530px; top: 20px; width: 250px; height: 210px; border-radius: 26px; background: #1F1F22; padding: 20px; box-sizing: border-box; display: flex; flex-direction: column; gap: 14px">
  <div style="display: flex; align-items: center; gap: 10px">${logo('LT', 44, `box-shadow: 0 0 0 2px ${T.you}`)}${cond(f1(m.teams.LT.total), 48)}</div>
  <div style="display: flex; align-items: center; gap: 10px">${logo('BkB', 44)}${cond(f1(m.teams.BkB.total), 48, { color: T.sub })}</div>
  <div>${F.chip(mg >= 0 ? 'g' : 'b', `${mg >= 0 ? '▲' : '▼'} ${f1(Math.abs(mg))}`, { style: 'height: 30px; font-size: 21px' })}</div>
</div>
<div style="position: absolute; left: 530px; top: 250px; width: 250px; height: 210px; border-radius: 26px; background: #18181B"></div>`;
  return `<div style="position: relative; width: 394px; height: ${480 * s}px; border-radius: 18px; overflow: hidden"><div style="position: absolute; left: 0; top: 0; width: 800px; height: 480px; transform: scale(${s}); transform-origin: top left">${inner}</div></div>`;
}
function landscape() {
  const s = 394 / 932, m = LM.Early;
  const inner = `${R10.WALL.replace('width="430" height="932"', 'width="932" height="430"').replace('<rect width="430" height="932"', '<rect width="932" height="430"')}
<div style="position: absolute; left: 11px; top: ${(430 - 126) / 2 - 70}px; width: 37px; height: ${126 + 140}px; border-radius: 19px; background: #000; display: flex; flex-direction: column; align-items: center; justify-content: space-between; padding: 8px 0; box-sizing: border-box">${logo('LT', 24)}<span style="writing-mode: vertical-rl; transform: rotate(180deg); font-family: ${T.cond}; font-size: 19px; font-weight: 800; color: ${C.green}">${f1(m.teams.LT.total)}</span><span style="height: 60px"></span><span style="writing-mode: vertical-rl; transform: rotate(180deg); font-family: ${T.cond}; font-size: 19px; font-weight: 800; color: ${T.ink}">${f1(m.teams.BkB.total)}</span>${logo('BkB', 24)}</div>`;
  return `<div style="position: relative; width: 394px; height: ${430 * s}px; border-radius: 22px; overflow: hidden; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.12)"><div style="position: absolute; left: 0; top: 0; width: 932px; height: 430px; transform: scale(${s}); transform-origin: top left">${inner}</div></div>`;
}
function platforms() {
  const H = 1820;
  const inner = `<div style="position: relative; padding: 22px 18px; display: flex; flex-direction: column; gap: 24px">
  <header style="display: flex; flex-direction: column; gap: 6px">${cond('Other surfaces', 40)}${X.text('Views we already drew, placed where Apple also shows them (StandBy and the Watch since 2023–24; the Mac menu bar and CarPlay announced for iOS and macOS 26). Drawn, not checked on a device. Nothing to pick: say if one fails. The 2:10p numbers are real (week 10).', { size: 14 })}</header>
  ${sec('StandBy · the small widget (last score, as of 1:55p) beside the clock', `${standby(false)}${mono('Night mode: iOS tints it red', { size: 9.5 })}${standby(true)}`)}
  ${sec('Apple Watch · Smart Stack', watch())}
  ${sec('Mac menu bar · the compact view (macOS 26 shows iPhone activities there)', `${menuBar(true)}${menuBar(false)}${X.text('A click opens it in iPhone Mirroring.', { size: 13 })}`)}
  ${sec('CarPlay · the dashboard card (iOS 26 shows Live Activities there)', `${carplay()}${X.text('Same small view as the Watch. Only the scores and the ▲ need to read at arm’s length.', { size: 13 })}`)}
  ${sec('The island in landscape (iOS 27, reported) · a guess', `${landscape()}${X.text('Unverified: how compact views lay out in a sideways island is unknown until Apple documents it. Drawn as compact turned on its side.', { size: 13 })}`)}
</div>`;
  return board(H, `${film().replace(/height="932"/g, `height="${H}"`)}${inner}`);
}
const row6 = {
  item: 'Other surfaces', h: 1820,
  question: 'One column on purpose: these are checks of views already drawn. Does any of them fail?',
  variants: [{ name: 'the checks', what: 'StandBy, Watch Smart Stack, Mac menu bar, CarPlay, the landscape island.', body: platforms() }],
};

// ---------- 7–9 · Round 12 follow-ups ----------
// (a) chalkboard panels and sheets: glass too, or chalk and film?
function caseSheet(o) {
  const w = 390, h = 190;
  const arrow = strokePaths(rPath('M196 156 Q150 160 138 124', { seed: 4 }).concat([arrowHead(137, 120, -1.75, 8)]), C.green, 2, chalkAttr(0.9));
  const drawing = `${chalkSvg(w, h, arrow)}
${at('left: 40px; top: 18px', ringImg(HEAD['Jameson Williams'], 84, C.green, { seed: 3 }))}
${at('right: 54px; top: 34px', ringImg(HEAD['Jakobi Meyers'], 60, T.chalk, { seed: 6, img: R9.GRAY }))}
${hand('Jameson', 21, T.chalk, 'left: 52px; top: 124px')}${hand('Meyers', 19, T.chalkMuted, 'right: 60px; top: 112px')}${hand('start him', 25, C.green, 'left: 204px; top: 142px')}`;
  const panel = o.boardGlass
    ? `<div style="position: absolute; left: 0; top: 0; width: ${w}px; height: ${h}px; border-radius: 16px; overflow: hidden; ${glassBg('rgba(255,255,255,0.08)')}">${drawing}</div>`
    : chalkPanel('left: 0; top: 0', w, h, drawing, { yard: false });
  const sig = `<div style="border-radius: 14px; ${GLASS_CARD}; padding: 2px 14px">${SIG.map((s, i) => sigLine(s, i === 0)).join('')}</div>`;
  return WEEKG.replace(/<nav aria-label="Tabs"/, `${TABS.length ? '' : ''}<nav aria-label="Tabs"`).replace('\n<div aria-hidden="true" style="position: absolute; top: 11px; left: 152px;', `${scrim(o.sheetGlass ? 0.15 : 0.5)}${sheet({ top: 330, glass: o.sheetGlass, title: 'Player case', content: `${sheetTitle('Start Jam. Williams', 'over Jakobi Meyers · locks Sun 7:30a · ▲ 1.8, 2 of 3 agree')}<div style="position: relative; height: ${h}px">${panel}</div>${sig}` })}\n<div aria-hidden="true" style="position: absolute; top: 11px; left: 152px;`);
}
const row7 = {
  item: 'Follow-up (a) · chalkboards and sheets', h: 932,
  question: 'Glass is on chrome and cards. Do chalkboard panels and sheets go glass too, or stay chalk and film?',
  variants: [
    { name: 'chalk and film stay', what: 'Sheets stay film; chalkboards stay slate. Only cards and chrome are glass.', body: caseSheet({}) },
    { name: 'glass sheets, chalk boards', what: 'Sheets are glass over the screen; chalkboards stay slate.', body: caseSheet({ sheetGlass: true }) },
    { name: 'glass everything', what: 'Sheets and chalkboards are both glass; the chalk is drawn on frosted glass.', body: caseSheet({ sheetGlass: true, boardGlass: true }) },
  ],
};
// (b) the Lock Screen rectangle during games, at 2:10p with the Live Activity below it
const LIVE10 = R10.MOMENTS.find((m) => m.id === 'Live');
const T210 = new Date('2026-11-15T20:10:00Z').getTime();
const G210 = (() => { const g = { done: [], playing: [], later: [], bye: [] }; R10.D.starters.forEach((s) => { const k = s.kick ? new Date(s.kick).getTime() : null; g[!k ? 'bye' : T210 >= k + 3.5 * 3600e3 ? 'done' : T210 >= k ? 'playing' : 'later'].push(s); }); return g; })();
const M210 = { ...LIVE10, t: T210, clock: '2:10', g: G210 };
function rectScore(withFaces) {
  const faces = withFaces ? R10.playingFaces(M210).replace(/width: 28px; height: 28px/g, 'width: 22px; height: 22px') : '';
  return `<div role="img" aria-label="As of 1:55p: LT ${f1(AS_OF.me)}, BkB ${f1(AS_OF.them)}" style="width: 172px; height: 76px; display: flex; flex-direction: column; justify-content: center; gap: ${withFaces ? 1 : 2}px; flex-shrink: 0">
  <span style="font-family: ${T.mono}; font-size: 11px; font-weight: 700; letter-spacing: 0.8px; text-transform: uppercase; color: ${V(0.75)}; white-space: nowrap">As of 1:55p</span>
  ${cond(`${f1(AS_OF.me)} – ${f1(AS_OF.them)}`, withFaces ? 20 : 24, { w: 800, color: V(1) })}
  ${withFaces ? faces : `<span style="font-size: 13.5px; font-weight: 600; color: ${V(0.85)}; white-space: nowrap">LT vs BkB · live below</span>`}
</div>`;
}
function lockB(rect) {
  const g = M210.g;
  const c1 = R10.circular(String(g.playing.length), 'now', (g.done.length + g.playing.length) / 10, `${g.playing.length} starters playing now`);
  const c2 = R10.circular(`${g.done.length}/10`, 'done', g.done.length / 10, `${g.done.length} of 10 starters done`);
  return phone(`${R10.WALL}<div aria-hidden="true" style="position: absolute; inset: 0; background: rgba(0,0,0,0.12)"></div>
<div style="position: absolute; left: 0; right: 0; top: 72px; display: flex; justify-content: center; gap: 8px; font-size: 20px; font-weight: 600; color: ${V(0.85)}; z-index: 2"><span>Sun 15</span><span>▶ ${g.playing.length} playing · ${g.done.length} done</span></div>
<div style="position: absolute; left: 0; right: 0; top: 92px; text-align: center; font-size: 112px; font-weight: 600; letter-spacing: -3px; line-height: 1.05; color: ${V(0.92)}; z-index: 2">2:10</div>
<div style="position: absolute; left: 41px; top: 236px; display: flex; gap: 12px; align-items: center; z-index: 2">${rect}${c1}${c2}</div>
${R11.lockA(LM.Early)}
${lockCorners}`, { bg: '#0B0C0E' });
}
const row8 = {
  item: 'Follow-up (b) · Lock Screen rectangle in games', h: 932,
  question: 'During games, does the rectangle under the clock keep its headshots, or show the last score? (The Live Activity below already has the live score.)',
  variants: [
    { name: 'headshots (Nov 16)', what: 'Who is playing now, as faces. No score, so nothing goes stale.', body: lockB(R10.rectangular(M210)) },
    { name: 'last score seen', what: 'The score as of the last refresh (1:55p), 15 min behind the activity below.', body: lockB(rectScore(false)) },
    { name: 'score and faces', what: 'Both, smaller: the last score with the faces under it.', body: lockB(rectScore(true)) },
  ],
};
// (c) island minimal B needs a shape, not only color
const minRows = (fn, ids = ['Pre', 'Early']) => ids.map((id) => {
  const m = LM[id], mg = R11.margin(m);
  return `<div style="display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 14px 0 12px; border-top: 1px solid ${T.line}">
  <div style="align-self: stretch; padding: 0 20px; display: flex; justify-content: space-between">${mono(`${m.when} · ${mg >= 0 ? 'LT ahead' : 'BkB ahead'} · real`, { color: T.ink, w: 700 })}${mono('1.5×')}</div>
  ${fn(m)}
</div>`;
}).join('');
const minBoard = (v, what, fn) => board(560, `${head(v, what)}<div style="position: absolute; left: 0; right: 0; top: 90px">${minRows(fn)}</div>`);
const both = (m) => `<div style="display: flex; flex-direction: column; gap: 8px; align-items: center">${minimalB(m, 1.3)}${mono('Differentiate Without Color on ↓', { size: 9 })}${R11.minimal(m, 1.3)}</div>`;
const row9 = {
  item: 'Follow-up (c) · island minimal', h: 560,
  question: 'Minimal B (logo with a ring) uses color alone. Which shape goes with it?',
  variants: [
    { name: 'a ▲/▼ notch', what: 'A small badge on the ring: ▲ ahead, ▼ behind.', body: minBoard('A · a ▲/▼ notch', 'The ring keeps its color; a notch at the bottom right adds the direction as a shape.', (m) => minimalB(m, 1.5, { notch: true })) },
    { name: 'solid or dashed ring', what: 'Solid when ahead, dashed when behind.', body: minBoard('B · solid or dashed ring', 'No glyph: the ring itself changes shape, solid ahead and dashed behind.', (m) => minimalB(m, 1.5, { dash: true })) },
    { name: 'B, with a setting', what: 'B as picked; with Differentiate Without Color on, it shows A’s ▲/▼ and margin.', body: minBoard('C · B, with a setting', 'Ring by default. With Differentiate Without Color on (iOS setting), round 11’s ▲/▼ and margin.', both) },
  ],
};

const ROWS = [row1, row2, row3, row4, row5, row6, row7, row8, row9];
const NOTES = {
  real: 'Real: every Live Activity and island number (the week 10 log), the 1:55p and 1:30p-style "as of" scores (the log’s nearest record), Josh Allen’s 12:54p line, the clip 03 result (Jameson 9.0, Meyers 6.4), the lineup, projections, Wilson’s Q and Loveland’s bye (ESPN, Nov 10–11). Made up: Hubbard-or-Javonte as a no-call clip, every error and offline message and its times, the light-mode colors (picked to pass 4.5:1), the StandBy clock, the Watch face, the menu bar’s other items, the CarPlay map, and the landscape island layout (a guess). "Real" in row 6 means real numbers, not checked on a device.',
  missing: [
    'Still not drawn after rounds 14–15:',
    '• Matchup, Roster, League and Receipts in each state (row 1 covers the clip and This Week only)',
    '• Light mode for sheets, widgets beyond medium, and the Lock Screen (row 4 is This Week and one widget)',
    '• Dynamic Type for full screens (the gallery has one clip at the largest size)',
    '• VoiceOver order and labels (only noted)',
    '• The Player case and Matchup with every round 12 pick applied (rows 7–8 apply them to parts)',
    '• Monday night and Thursday handovers (row 7 of round 14 is Sunday)',
    '• Trade suitors when you are the one who needs a player (round 14 row 8 is who wants yours)',
    '• Season over: playoffs, a bye week for you, the offseason',
    '• iPad and the Mac app (only the menu bar is checked)',
  ].join('\n'),
};
module.exports = { ROWS, NOTES, families };
