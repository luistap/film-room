// Round 13 · Not drawn yet. Screens nothing on the canvas covers so far, one row each, 2–3 variants per
// row: the app icon (symbol only), the iOS 27 extra-large widget, settings, and notifications.
// A canvas note lists every other screen still undrawn.
// Sizes: app icons are 1024 × 1024 layered art with six appearances (Apple HIG, App icons). The
// extra-large iPhone widget is a 4 × 6 grid block (9to5Mac, MacStories); Apple publishes no point size
// for iPhone, so 364 × 594 here is derived from the 430 × 932 grid (large is 364 × 382 for 4 × 4).
const K = require('./core');
const F = require('./c_film');
const R7 = require('./r7');
const R9 = require('./r9');
const R10 = require('./r10');
const { C, logo, blob, glassBg, closeX, FILTERS, ROWS, markerLoop, rCircle, rLine, rPath, strokePaths, arrowHead } = K;
const { T, families, mono, pips, chalkPanel, chalkSvg, chalkAttr, ringImg } = R7;
const { cond, body, cap, f1, V } = R10;

const DEFS = `<svg aria-hidden="true" width="0" height="0" style="position: absolute"><defs>${FILTERS}</defs></svg>`;
const FONT = "-apple-system, system-ui, 'SF Pro Text', 'Helvetica Neue', sans-serif";
const board = (h, inner, o = {}) => `<div style="width: 430px; height: ${h}px; position: relative; overflow: hidden; background: ${o.bg || T.bg}; color: ${T.ink}; font-family: ${FONT}; font-variant-numeric: tabular-nums">${DEFS}${inner}</div>`;
const head = (v, what) => `<div style="position: absolute; left: 20px; right: 20px; top: 16px; display: flex; flex-direction: column; gap: 5px">${mono(v, { color: T.ink, w: 700, size: 11 })}<span style="font-size: 13.5px; line-height: 1.3; color: ${T.sub}">${what}</span></div>`;
const phone = (inner) => R7.phoneH(`${DEFS}${inner}`, 932, { bg: '#0B0C0E' });
const PRE = R10.MOMENTS.find((m) => m.id === 'Pre');
const JW = R10.D.starters.find((s) => s.name === 'Jameson Williams');
const MEY = R10.D.meyers;

// ---------- 1 · App icon ----------
// each design draws in a 120 × 120 space; pal = { bg (svg fill or gradient id), fg, accent, mono }
const TINT = '#6E9BE8'; // an example tint; people pick their own
const DESIGNS = {
  A: { name: 'marker loop', idea: 'The telestrator circle around the one thing that decides your week; a green ▲ for the call.',
    draw: (p) => `<path d="${markerLoop(60, 62, 38, 30, { size: 7.5, seed: 3, rot: -2.5 })}" fill="${p.fg}"></path><path d="M60 50 L72 70 L48 70 Z" fill="${p.accent}"></path>` },
  B: { name: 'chalk play', idea: 'An X, an O and a chalk arrow: the playbook on the film-room wall.',
    draw: (p) => `${strokePaths(rLine(26, 70, 46, 92, { seed: 2 }).concat(rLine(46, 70, 26, 92, { seed: 4 })), p.fg, 6.5, p.chalk ? chalkAttr(0.95) : '')}${strokePaths(rCircle(84, 36, 26, { seed: 5, roughness: 1.1 }), p.fg, 6.5, p.chalk ? chalkAttr(0.95) : '')}${strokePaths(rPath('M44 64 Q52 38 68 40', { seed: 6 }).concat([arrowHead(70, 40, 0.1, 9)]), p.accent, 6, p.chalk ? chalkAttr(0.95) : '')}` },
  C: { name: 'clip frame', idea: 'A frame of game film with a ▲ in it: film you review, and a call that moves.',
    draw: (p) => `${[0, 1, 2, 3, 4].map((i) => `<rect x="${14 + i * 20}" y="14" width="12" height="9" rx="2.5" fill="${p.fg}" opacity="0.85"></rect><rect x="${14 + i * 20}" y="97" width="12" height="9" rx="2.5" fill="${p.fg}" opacity="0.85"></rect>`).join('')}<rect x="14" y="31" width="92" height="58" rx="8" fill="${p.frame}"></rect><path d="M60 42 L80 76 L40 76 Z" fill="${p.accent}"></path>` },
};
const APPEAR = {
  default: { label: 'Default', bg: { A: ['#1C1D21', '#0A0A0B'], B: ['#2C3537', '#181C1E'], C: ['#16161A', '#050506'] }, fg: { A: '#FFFFFF', B: '#EDEDE4', C: '#F2F2F0' }, accent: C.green, frame: 'rgba(255,255,255,0.12)', chalk: true, wall: 'dark' },
  dark: { label: 'Dark', bg: { A: ['#101012', '#000000'], B: ['#161B1C', '#0B0D0E'], C: ['#0B0B0D', '#000000'] }, fg: { A: '#E6E6E2', B: '#D6D6CC', C: '#D9D9D6' }, accent: '#2BBF52', frame: 'rgba(255,255,255,0.09)', chalk: true, wall: 'dark' },
  clearLight: { label: 'Clear light', bg: 'rgba(255,255,255,0.30)', fg: 'rgba(255,255,255,0.96)', accent: 'rgba(255,255,255,0.96)', frame: 'rgba(255,255,255,0.22)', wall: 'light' },
  clearDark: { label: 'Clear dark', bg: 'rgba(0,0,0,0.30)', fg: 'rgba(255,255,255,0.88)', accent: 'rgba(255,255,255,0.88)', frame: 'rgba(255,255,255,0.14)', wall: 'dark' },
  tintedLight: { label: 'Tinted light', bg: TINT, fg: '#FFFFFF', accent: '#FFFFFF', frame: 'rgba(255,255,255,0.22)', wall: 'light' },
  tintedDark: { label: 'Tinted dark', bg: ['#17181B', '#0C0D0F'], fg: TINT, accent: TINT, frame: 'rgba(110,155,232,0.18)', wall: 'dark' },
};
const WALLS = { dark: 'linear-gradient(160deg, #2B3138 0%, #14171A 70%)', light: 'linear-gradient(160deg, #B9C6D3 0%, #8796A6 70%)' };
let gid = 0;
function icon(key, ap, size) {
  const d = DESIGNS[key], a = APPEAR[ap], id = `ig${gid++}`;
  const bg = Array.isArray(a.bg) ? a.bg : typeof a.bg === 'object' ? a.bg[key] : a.bg;
  const fill = Array.isArray(bg) ? `url(#${id})` : bg;
  const grad = Array.isArray(bg) ? `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="${bg[0]}"></stop><stop offset="1" stop-color="${bg[1]}"></stop></linearGradient></defs>` : '';
  const pal = { fg: typeof a.fg === 'object' ? a.fg[key] : a.fg, accent: a.accent, frame: a.frame, chalk: a.chalk };
  const glass = ap.startsWith('clear') ? `<rect x="0.5" y="0.5" width="119" height="119" rx="26.8" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="1"></rect>` : '';
  return `<svg role="img" aria-label="App icon ${d.name}, ${a.label}" width="${size}" height="${size}" viewBox="0 0 120 120" style="display: block; flex-shrink: 0; ${ap.startsWith('clear') ? 'backdrop-filter: blur(10px);' : ''} border-radius: ${size * 0.2237}px">${grad}<rect width="120" height="120" rx="26.8" fill="${fill}"></rect>${d.draw(pal)}${glass}</svg>`;
}
function iconBoard(key, letter) {
  const d = DESIGNS[key];
  const cell = (ap) => `<div style="display: flex; flex-direction: column; align-items: center; gap: 7px; padding: 12px 0 10px; border-radius: 14px; background: ${WALLS[APPEAR[ap].wall]}">${icon(key, ap, 84)}<span style="font-size: 11.5px; font-weight: 600; color: ${APPEAR[ap].wall === 'light' ? '#10161C' : '#F2F2F0'}">${APPEAR[ap].label}</span></div>`;
  const home = `<div style="position: absolute; left: 20px; right: 20px; top: 540px; height: 104px; border-radius: 16px; background: ${WALLS.dark}; display: flex; align-items: flex-start; justify-content: space-around; padding-top: 12px">
  ${[0, 1].map(() => '<span style="display: flex; flex-direction: column; align-items: center; gap: 5px"><span style="width: 64px; height: 64px; border-radius: 15px; background: rgba(255,255,255,0.12)"></span><span style="width: 38px; height: 6px; border-radius: 3px; background: rgba(255,255,255,0.2)"></span></span>').join('')}
  <span style="display: flex; flex-direction: column; align-items: center; gap: 4px">${icon(key, 'default', 64)}<span style="font-size: 12px; font-weight: 500; color: #FFFFFF">Film Room</span></span>
  <span style="display: flex; flex-direction: column; align-items: center; gap: 5px"><span style="width: 64px; height: 64px; border-radius: 15px; background: rgba(255,255,255,0.12)"></span><span style="width: 38px; height: 6px; border-radius: 3px; background: rgba(255,255,255,0.2)"></span></span>
</div>`;
  return board(670, `${head(`${letter} · ${d.name}`, d.idea)}
<div style="position: absolute; left: 20px; top: 92px; display: flex; gap: 18px; align-items: center">${icon(key, 'default', 128)}<span style="display: flex; flex-direction: column; gap: 6px">${mono('Default · 1024 px art', { color: T.sub })}<span style="font-size: 13px; line-height: 1.35; color: ${T.sub}; max-width: 230px">Symbol only, no lettering, so it survives a rename. The system adds the glass highlights.</span></span></div>
<div style="position: absolute; left: 20px; right: 20px; top: 244px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px">${['default', 'clearLight', 'tintedLight', 'dark', 'clearDark', 'tintedDark'].map(cell).join('')}</div>
${mono('On the Home Screen · actual size', { style: 'position: absolute; left: 20px; top: 518px' })}
${home}`);
}
const row1 = {
  item: 'App icon', h: 670,
  question: 'Which symbol is the app? Six appearances each (iOS draws missing ones; the tint is an example).',
  variants: [
    { name: 'marker loop', body: iconBoard('A', 'A') },
    { name: 'chalk play', body: iconBoard('B', 'B') },
    { name: 'clip frame', body: iconBoard('C', 'C') },
  ],
};

// ---------- 2 · Extra-large widget (iOS 27, 4 × 6, one Home Screen page) ----------
const XW = 364, XH = 594;
function homeXL(inner, label) {
  return phone(`${R10.WALL}${R10.statusBar(PRE.clock)}
${R10.widget(33, 70, XW, XH, inner, { label })}
${R10.dock()}`);
}
function xlA() {
  // the week: the projected margin as the headline, then the large widget under it
  const m = PRE;
  return `<div style="position: absolute; left: 16px; right: 16px; top: 14px; display: flex; flex-direction: column; gap: 2px">
  <div style="display: flex; justify-content: space-between">${cap('Week 10 · vs BkB')}${cap(`First lock in ${m.toLock} min`, { color: T.ink, w: 700 })}</div>
  ${cap('Projected margin', { style: 'margin-top: 10px' })}
  <div style="display: flex; align-items: flex-end; justify-content: space-between">${cond(`+${f1(R10.MARGIN)}`, 78)}<span style="display: flex; flex-direction: column; align-items: flex-end; gap: 4px; padding-bottom: 8px">${cap('LT 8–1 · BkB 3–6')}${cap(`${m.set} of 10 set`, { color: T.sub })}</span></div>
</div>
<div style="position: absolute; left: 0; right: 0; top: 196px; height: 382px">${R10.large(m).replace(/<div style="display: flex; justify-content: space-between">[\s\S]*?<\/div>/, '')}</div>`;
}
function xlB() {
  // the matchup tape: every lineup slot, both teams, projections (round 7's rows, Nov 10–11 read)
  const hd = (n, gray) => `<img src="${blob(R9.headId(null, n[0]))}" alt="" style="width: 26px; height: 26px; border-radius: 7px; object-fit: ${/D\/ST/.test(n[0]) ? 'contain' : 'cover'}; object-position: 50% 15%; background: #1C1C1F; flex-shrink: 0; ${gray ? 'opacity: 0.85' : ''}">`;
  const who = (n, right, gray) => `<span style="display: flex; flex-direction: column; gap: 2px; min-width: 0; ${right ? 'align-items: flex-end; text-align: right' : ''}">${cond(n[1], 15, { w: 700, color: gray ? T.sub : T.ink, style: 'overflow: hidden; text-overflow: ellipsis; max-width: 100%' })}<span style="font-family: ${T.mono}; font-size: 8.5px; letter-spacing: 0.5px; white-space: nowrap; color: ${n[5] ? C.orange : T.muted}">${n[5] ? n[5] + ' · ' : ''}${n[2]} ${n[3].replace('Bye', '')}</span></span>`;
  const row = ([slot, a, b]) => `<div style="display: grid; grid-template-columns: 26px minmax(0, 1fr) 34px 28px 34px minmax(0, 1fr) 26px; gap: 5px; align-items: center; height: 44px; border-top: 1px solid ${T.line}">
    ${hd(a)}${who(a)}${cond(f1(a[4]), 17, { w: 700, style: 'text-align: right' })}
    <span style="text-align: center">${mono(slot, { size: 8.5 })}</span>
    ${cond(f1(b[4]), 17, { w: 700, color: T.sub })}${who(b, true, true)}${hd(b, true)}
  </div>`;
  return `<div style="position: absolute; left: 12px; right: 12px; top: 14px; display: flex; flex-direction: column">
  <div style="display: flex; justify-content: space-between; margin-bottom: 8px">${cap('Week 10 · the matchup')}${cap(`First lock in ${PRE.toLock} min`, { color: T.ink, w: 700 })}</div>
  <div style="display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; height: 58px; border-radius: 10px; background: ${T.panel}; border: 1px solid rgba(255,255,255,0.07); margin-bottom: 6px">
    <span style="display: flex; align-items: center; gap: 8px; padding-left: 10px">${logo('LT', 32, `box-shadow: 0 0 0 2px #0B0B0D, 0 0 0 3.5px ${T.you}`)}${cond(f1(R10.D.me.proj), 30)}</span>${cap('Proj')}<span style="display: flex; align-items: center; gap: 8px; padding-right: 10px; justify-content: flex-end">${cond(f1(R10.D.them.proj), 30, { color: T.sub })}${logo('BkB', 32)}</span>
  </div>
  ${ROWS.map(row).join('')}
</div>`;
}
function xlC() {
  // one call, big: the face-off on the board, then the heads-ups
  const pw = 332, ph = 260;
  const arrow = strokePaths(rPath('M150 214 Q100 216 92 180', { seed: 4 }).concat([arrowHead(91, 176, -1.7, 9)]), C.green, 2.2, chalkAttr(0.9));
  const panel = `${chalkSvg(pw, ph, arrow)}
<div style="position: absolute; left: 22px; top: 20px">${ringImg(R9.headId(JW.pid, JW.name), 112, C.green, { seed: 3 })}</div>
<div style="position: absolute; right: 26px; top: 46px">${ringImg(R9.headId(MEY.pid, 'Jakobi Meyers'), 72, T.chalk, { seed: 6, img: R9.GRAY })}</div>
<div style="position: absolute; left: 34px; top: 150px; font-family: ${T.hand}; font-size: 24px; font-weight: 700; color: ${T.chalk}">Jameson</div>
<div style="position: absolute; right: 30px; top: 136px; font-family: ${T.hand}; font-size: 21px; font-weight: 700; color: ${T.chalkMuted}">Meyers</div>
<div style="position: absolute; left: 156px; top: 200px; font-family: ${T.hand}; font-size: 28px; font-weight: 700; color: ${C.green}">start him</div>`;
  return `<div style="position: absolute; left: 16px; right: 16px; top: 14px; display: flex; justify-content: space-between">${cap('Clip 03 · FLEX · call')}${cap(`Locks in ${PRE.toLock} min`, { color: T.ink, w: 700 })}</div>
${chalkPanel('left: 16px; top: 38px', pw, ph, panel, { yard: false })}
<div style="position: absolute; left: 16px; right: 16px; top: 314px; display: flex; flex-direction: column; gap: 4px">
  ${cond('Start Jam. Williams', 40)}
  <div style="display: flex; align-items: center; gap: 10px">${body('over Meyers · 7:30a', { size: 15 })}${R10.edge()}</div>
</div>
<div style="position: absolute; left: 16px; right: 16px; top: 420px; border-top: 1px solid ${T.line}; padding-top: 10px; display: flex; flex-direction: column; gap: 6px">
  ${cap('Heads-up', { color: T.ink, w: 700 })}
  <div style="display: flex; align-items: center; gap: 8px; height: 26px">${F.chip('h', 'Bye')}${body(`<b style="color: ${T.ink}; font-weight: 600">Loveland</b> · TE still empty`, { size: 14 })}</div>
  <div style="display: flex; align-items: center; gap: 8px; height: 26px">${F.chip('h', 'Q')}${body(`<b style="color: ${T.ink}; font-weight: 600">Wilson</b> · no call · locks ${R10.ct(R10.D.lockWilson)}`, { size: 14 })}</div>
  <div style="margin-top: 8px; display: flex; justify-content: space-between">${cap(`Proj LT +${f1(R10.MARGIN)}`, { color: T.sub })}${cap('3 clips', { color: T.sub })}</div>
</div>`;
}
const row2 = {
  item: 'Extra-large widget (iOS 27)', h: 932,
  question: 'If the widget fills a whole Home Screen page, what is it for?',
  variants: [
    { name: 'the week', body: homeXL(xlA(), 'Film Room extra-large widget, the week') },
    { name: 'the matchup tape', body: homeXL(xlB(), 'Film Room extra-large widget, the matchup tape') },
    { name: 'one call, big', body: homeXL(xlC(), 'Film Room extra-large widget, one call') },
  ],
};

// ---------- 3 · Settings ----------
const toggle = (on, label) => `<span role="switch" aria-checked="${on}" aria-label="${label}" style="width: 51px; height: 31px; border-radius: 16px; background: ${on ? C.green : 'rgba(120,120,128,0.32)'}; position: relative; flex-shrink: 0"><span style="position: absolute; top: 2px; ${on ? 'right: 2px' : 'left: 2px'}; width: 27px; height: 27px; border-radius: 50%; background: #FFFFFF; box-shadow: 0 2px 4px rgba(0,0,0,0.3)"></span></span>`;
const chev = `<svg width="8" height="13" viewBox="0 0 8 13" aria-hidden="true"><path d="M1.5 1.5 L6.5 6.5 L1.5 11.5" fill="none" stroke="#6A6A70" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg>`;
const NOTIFS = [
  ['Lock reminder', '60 min before each lock'],
  ['New or flipped calls', 'When a verdict appears or changes'],
  ['Injury and inactive news', 'Your starters only'],
  ['Receipts graded', 'Tuesdays'],
];
const rowLine = (left, right, sub) => `<div style="display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 6px 14px; border-top: 1px solid ${T.line}">${left}<span style="display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1"><span style="font-size: 15.5px; color: ${T.ink}">${sub[0]}</span>${sub[1] ? `<span style="font-size: 12.5px; color: ${T.muted}">${sub[1]}</span>` : ''}</span>${right}</div>`;
const group = (title, rows, note) => `<section style="display: flex; flex-direction: column; gap: 6px"><h3 style="margin: 0 0 0 4px">${mono(title, { color: T.sub, w: 700 })}</h3><div style="border-radius: 12px; background: ${T.panel}; border: 1px solid rgba(255,255,255,0.07); overflow: hidden">${rows.join('').replace('border-top: 1px solid', 'border-top: 0 solid')}</div>${note ? `<span style="font-size: 12px; color: ${T.muted}; padding: 0 4px; line-height: 1.35">${note}</span>` : ''}</section>`;
const second = (size) => `<span style="width: ${size}px; height: ${size}px; border-radius: 50%; background: #2B3A4A; color: #CFE3FF; display: inline-flex; align-items: center; justify-content: center; font-size: ${Math.round(size * 0.36)}px; font-weight: 800; flex-shrink: 0">2</span>`;
const navTop = (title, back = 'This Week') => `<div style="position: absolute; left: 16px; right: 16px; top: 56px; display: flex; align-items: center; justify-content: space-between; z-index: 9"><button style="display: flex; align-items: center; gap: 4px; height: 40px; padding: 0 14px 0 10px; border-radius: 20px; ${glassBg(T.tint)}; font-size: 15px; font-weight: 500; color: #F4F4F7"><svg width="9" height="15" viewBox="0 0 9 15" aria-hidden="true"><path d="M7.5 1.5 L1.5 7.5 L7.5 13.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"></path></svg>${back}</button></div>
<div style="position: absolute; left: 20px; top: 110px">${cond(title, 40)}</div>`;
function settingsA() {
  return phone(`${F.filmLayer()}${navTop('Settings')}
<div style="position: absolute; left: 16px; right: 16px; top: 166px; display: flex; flex-direction: column; gap: 18px">
  ${group('Leagues', [
    rowLine(logo('LT', 30), `<span style="color: ${C.green}; font-size: 17px">✓</span>`, ['LA Crib Cup v4', 'Public · ESPN · your team LT']),
    rowLine(second(30), chev, ['League 2', `<span style="color: ${C.orange}">Private: needs your ESPN sign-in</span>`]),
    rowLine(`<span style="width: 30px; text-align: center; font-size: 22px; color: ${T.sub}">+</span>`, chev, ['Add a league', '']),
  ])}
  ${group('Notifications', NOTIFS.map(([a, b]) => rowLine('', toggle(true, a), [a, b])))}
  ${group('Live Activity', [rowLine('', toggle(true, 'Start on game days'), ['Start on game days', 'Thursday, Sunday (two), Monday']), rowLine('', toggle(true, 'Lead-change alerts'), ['Lead-change alerts', 'Every lead change, however small'])])}
  ${group('About', [rowLine('', chev, ['How calls are graded', '']), rowLine('', chev, ['Where the data comes from', ''])])}
</div>`);
}
function settingsB() {
  // per league: pick the league first; everything under it is that league's
  const lg = (inner, name, on) => `<div style="flex: 0 0 auto; width: 150px; height: 84px; border-radius: 14px; background: ${T.panel}; border: 1px solid ${on ? T.you : 'rgba(255,255,255,0.07)'}; box-shadow: ${on ? `inset 0 0 0 1px ${T.you}` : 'none'}; padding: 12px; box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between">${inner}<span style="font-size: 14px; font-weight: 600; color: ${on ? T.ink : T.sub}">${name}</span></div>`;
  return phone(`${F.filmLayer()}${navTop('Settings')}
<div style="position: absolute; left: 16px; right: 0; top: 168px; display: flex; gap: 10px; overflow: hidden">
  ${lg(logo('LT', 34), 'LA Crib Cup v4', true)}${lg(second(34), 'League 2', false)}${lg(`<span style="font-size: 28px; color: ${T.sub}; line-height: 1">+</span>`, 'Add a league', false)}
</div>
<div style="position: absolute; left: 16px; right: 16px; top: 270px; display: flex; flex-direction: column; gap: 18px">
  ${group('LA Crib Cup v4 · alerts', NOTIFS.map(([a, b]) => rowLine('', toggle(a !== 'Injury and inactive news', a), [a, b])).concat([rowLine('', toggle(true, 'Lead-change alerts'), ['Live Activity and lead changes', 'Starts on game days'])]), 'Each league keeps its own alerts. League 2 can stay quiet.')}
  ${group('LA Crib Cup v4 · league', [rowLine('', `<span style="font-size: 14px; color: ${T.muted}">LT</span>`, ['Your team', '']), rowLine('', `<span style="font-size: 14px; color: ${T.muted}">PPR · INT −2</span>`, ['Scoring', 'Read from ESPN'])])}
  ${group('App', [rowLine('', `<span style="font-size: 14px; color: ${T.muted}">Dark</span>`, ['Appearance', '']), rowLine('', chev, ['About', ''])])}
</div>`);
}
function settingsC() {
  // your week as a timeline: every alert sits where it happens, with its switch
  const ev = (day, title, sub, on, o = {}) => `<div style="display: grid; grid-template-columns: 58px 18px minmax(0, 1fr) auto; gap: 10px; align-items: center; min-height: 64px">
  <span style="text-align: right">${mono(day, { color: o.now ? T.ink : T.sub, w: 700, size: 10 })}</span>
  <span style="position: relative; height: 64px; display: flex; align-items: center; justify-content: center"><span style="position: absolute; top: 0; bottom: 0; width: 2px; background: rgba(255,255,255,0.12)"></span><span style="position: relative; width: 12px; height: 12px; border-radius: 50%; background: ${o.dot || T.ink}; box-shadow: 0 0 0 3px #0A0A0B"></span></span>
  <span style="display: flex; flex-direction: column; gap: 2px">${cond(title, 20, { w: 700 })}<span style="font-size: 12.5px; color: ${T.muted}">${sub}</span></span>
  ${on == null ? '' : toggle(on, title)}
</div>`;
  return phone(`${F.filmLayer()}${navTop('Your week')}
${mono('When Film Room taps you · LA Crib Cup v4', { style: 'position: absolute; left: 22px; top: 160px', color: T.sub })}
<div style="position: absolute; left: 6px; right: 16px; top: 188px; display: flex; flex-direction: column">
  ${ev('Wed', 'New calls', 'When this week\'s verdicts first appear', true)}
  ${ev('Wed–Sun', 'Flipped calls', 'When news changes a verdict', true)}
  ${ev('Fri–Sun', 'Injury and inactive news', 'Your starters: questionable, out, inactive', true, { dot: C.orange })}
  ${ev('Sun 7:30a', 'Lock reminder', '60 min before each lock', true)}
  ${ev('Sun–Mon', 'Live Activity', 'Starts on game days', true, { dot: T.you })}
  ${ev('Live', 'Lead changes', 'Every lead change, however small', true, { dot: T.you })}
  ${ev('Tue', 'Receipts graded', 'After Tuesday\'s stat corrections', true, { dot: C.green })}
</div>
<div style="position: absolute; left: 22px; right: 22px; top: 680px; border-top: 1px solid ${T.line}; padding-top: 12px; display: flex; flex-direction: column; gap: 10px">${mono('Leagues · app', { color: T.sub, w: 700 })}<span style="display: flex; align-items: center; gap: 10px">${logo('LT', 30)}${second(30)}<span style="width: 30px; height: 30px; border-radius: 50%; background: rgba(255,255,255,0.08); display: inline-flex; align-items: center; justify-content: center; color: ${T.sub}">+</span><span style="margin-left: auto">${mono('Appearance · About ›')}</span></span></div>`);
}
const row3 = {
  item: 'Settings', h: 932,
  question: 'How are settings organized? (Where you open them from is still open: the bell, or the league switcher.)',
  variants: [
    { name: 'one grouped list', body: settingsA() },
    { name: 'by league', body: settingsB() },
    { name: 'your week', body: settingsC() },
  ],
};

// ---------- 4 · Notifications (the four kinds together; they arrive on different days) ----------
const appIcon = (s) => icon('A', 'default', s);
const N = [
  { kind: 'lock', when: 'Sun 6:30a', title: 'Calls lock in 60 min', body: 'Clip 03: start Jameson Williams over Jakobi Meyers. Locks 7:30a, an hour before Munich.', pic: [JW.pid, JW.name] },
  { kind: 'call', when: 'Wed 9:00a', title: 'New call · Clip 03', body: 'Start Jameson Williams over Jakobi Meyers. ▲1.8, 2 of 4 signals agree.', pic: [JW.pid, JW.name] },
  { kind: 'injury', when: 'Fri 3:10p', title: 'Garrett Wilson is questionable', body: 'Your WR, NYJ v BUF Sunday 12p. Clip 02 has no call yet.', pic: [null, 'Garrett Wilson'] },
  { kind: 'receipt', when: 'Tue 9:00a', title: 'Week 10 graded: 1 of 1 right', body: 'Jameson Williams 9.0 beat Jakobi Meyers 6.4 (+2.6). In Receipts.', pic: [JW.pid, JW.name] },
];
const notif = (n, o = {}) => `<div style="border-radius: 22px; ${glassBg('rgba(38,38,42,0.62)')}; padding: 12px 14px; display: grid; grid-template-columns: 38px minmax(0, 1fr) ${o.pic ? '50px' : ''}; gap: 10px; align-items: center">
  ${appIcon(38)}
  <span style="display: flex; flex-direction: column; gap: 1px; min-width: 0">
    <span style="display: flex; justify-content: space-between; gap: 8px">${o.ts ? `<span style="font-size: 12px; font-weight: 700; color: ${C.orange}; text-transform: uppercase; letter-spacing: 0.3px">Time sensitive</span>` : ''}<span style="font-size: 14.5px; font-weight: 600; color: #FFFFFF; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${o.ts ? '' : n.title}</span><span style="font-size: 12.5px; color: ${V(0.6)}; white-space: nowrap">${n.when}</span></span>
    ${o.ts ? `<span style="font-size: 14.5px; font-weight: 600; color: #FFFFFF">${n.title}</span>` : ''}
    <span style="font-size: 14px; line-height: 1.3; color: ${V(0.88)}">${n.body}</span>
  </span>
  ${o.pic ? `<img src="${blob(R9.headId(n.pic[0], n.pic[1]))}" alt="" style="width: 50px; height: 50px; border-radius: 10px; object-fit: cover; object-position: 50% 12%; background: #2A2A30">` : ''}
</div>`;
function lockWith(inner) {
  return phone(`${R10.WALL}<div aria-hidden="true" style="position: absolute; inset: 0; background: rgba(0,0,0,0.12)"></div>
<div style="position: absolute; left: 0; right: 0; top: 72px; text-align: center; font-size: 20px; font-weight: 600; color: ${V(0.85)}">Sunday, November 15</div>
<div style="position: absolute; left: 0; right: 0; top: 92px; text-align: center; font-size: 112px; font-weight: 600; letter-spacing: -3px; line-height: 1.05; color: ${V(0.92)}">6:30</div>
<div style="position: absolute; left: 10px; right: 10px; top: 300px; display: flex; flex-direction: column; gap: 8px">${inner}</div>
<div style="position: absolute; left: 0; right: 0; top: 800px; text-align: center">${mono('The four kinds together; they arrive on different days', { color: V(0.6) })}</div>
<div aria-hidden="true" style="position: absolute; left: 46px; top: 836px; width: 50px; height: 50px; border-radius: 50%; background: rgba(255,255,255,0.14)"></div>
<div aria-hidden="true" style="position: absolute; right: 46px; top: 836px; width: 50px; height: 50px; border-radius: 50%; background: rgba(255,255,255,0.14)"></div>`);
}
function notifC() {
  // the lock reminder is time sensitive and stays on top; the rest stack up behind it
  const stack = `<div style="position: relative; height: 100px">
  <div style="position: absolute; left: 18px; right: 18px; top: 22px; height: 86px; border-radius: 20px; background: rgba(110,110,118,0.30)"></div>
  <div style="position: absolute; left: 0; right: 0; top: 0">${notif(N[1])}</div>
</div>
<div style="text-align: center; font-size: 13px; font-weight: 600; color: ${V(0.7)}">1 more from Film Room</div>`;
  const recap = `<div style="border-radius: 22px; ${glassBg('rgba(38,38,42,0.62)')}; padding: 14px; display: flex; flex-direction: column; gap: 8px">
  <div style="display: flex; align-items: center; gap: 10px">${appIcon(30)}<span style="font-size: 14.5px; font-weight: 600; color: #FFFFFF">Week 10 recap</span><span style="margin-left: auto; font-size: 12.5px; color: ${V(0.6)}">Tue 9:00a</span></div>
  <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px">${[['W +26.8', 'Final'], ['1 of 1', 'Calls right'], ['+2.6', 'Points gained']].map(([a, b]) => `<span style="display: flex; flex-direction: column; gap: 2px; padding: 8px; border-radius: 12px; background: rgba(255,255,255,0.08)">${cond(a, 22, { color: '#FFFFFF' })}<span style="font-size: 11.5px; color: ${V(0.7)}">${b}</span></span>`).join('')}</div>
</div>`;
  return lockWith(`${notif(N[0], { ts: true, pic: true })}${stack}${recap}`);
}
const row4 = {
  item: 'Notifications', h: 932,
  question: 'How do Film Room\'s notifications look on the Lock Screen?',
  variants: [
    { name: 'plain', body: lockWith(N.map((n) => notif(n)).join('')) },
    { name: 'with a picture', body: lockWith(N.map((n) => notif(n, { pic: true })).join('')) },
    { name: 'time-sensitive lock, weekly recap', body: notifC() },
  ],
};

const ROWS13 = [row1, row2, row3, row4];
const NOTES = {
  real: 'Real: the lineup, projections and records (ESPN, Nov 10–11 reads), the clip 03 lock time, Wilson questionable (Nov 10), and week 10\'s result (LT won 150.7–123.9; Jameson 9.0, Meyers 6.4, from the week 10 log). Made up: the ▲1.8 edge and pips, "League 2" (a stand-in for your private league), notification times, the icon tint, wallpapers and blank app tiles. The extra-large widget\'s 364 × 594 is derived from the Home Screen grid; Apple publishes no iPhone size.',
  missing: [
    'Still not drawn (so we don\'t forget):',
    '• First run: what Film Room is, then adding your first league (public league ID)',
    '• Adding a private league: getting your ESPN espn_s2 and SWID in',
    '• Picking your team when a league is added',
    '• The notification permission prompt (and what we say before iOS asks)',
    '• Where settings open from (the bell, the league switcher, or elsewhere)',
    '• The Sunday handover between the two Live Activities',
    '• The states round: no call, bye, questionable, live, final, empty, stale',
    '• Offline and errors: ESPN down, stale data, a league that stops loading',
    '• Light mode',
    '• The component gallery: every component in every state, light and dark, large text',
    '• Checks of existing views on StandBy, Apple Watch Smart Stack, the Mac menu bar, CarPlay and the landscape island (iOS 27)',
    '• Trade suitors beyond the suitor clip on the manager sheet',
  ].join('\n'),
};
module.exports = { ROWS: ROWS13, NOTES, families };
