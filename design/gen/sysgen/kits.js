// One kit board per system: the tokens and components every screen is built from.
const K = require('./core');
const { C, head, logo, glassBg, closeX, segmented, FILTERS, rCircle, rLine, rPath, rRect, strokePaths, markerLoop, freehand, quadPts, arrowHead } = K;
const A = require('./a_sideline');
const B = require('./b_chalk');
const Cf = require('./c_film');
const D = require('./d_scout');

let H = 1960;
const HEIGHTS = { A: 1690, B: 2020, C: 1900, D: 1650 };
function frame(bg, ink, inner, font = "-apple-system, system-ui, 'SF Pro Text', sans-serif") {
  return `<div style="width: 430px; height: ${H}px; position: relative; overflow: hidden; background: ${bg}; color: ${ink}; font-family: ${font}; font-variant-numeric: tabular-nums">${inner}</div>`;
}
const swatches = (list, o) => `<div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px 8px">${list.map(([n, hex, note]) => `<div style="display: flex; flex-direction: column; gap: 4px"><span style="height: 40px; border-radius: ${o.r ?? 10}px; background: ${hex}; border: 1px solid rgba(255,255,255,0.14)"></span><span style="font-size: 12px; font-weight: 600">${n}</span><span style="font-size: 10.5px; color: ${o.muted}; font-family: ui-monospace, 'SF Mono', Menlo, monospace">${note || hex}</span></div>`).join('')}</div>`;
const rowsOf = (items, gap = 8) => `<div style="display: flex; flex-wrap: wrap; gap: ${gap}px; align-items: center">${items.join('')}</div>`;
const bullets = (items, color) => `<ul style="margin: 0; padding-left: 16px; display: flex; flex-direction: column; gap: 5px; font-size: 13px; line-height: 1.35; color: ${color}">${items.map((t) => `<li>${t}</li>`).join('')}</ul>`;

function kit(cfg) {
  const sec = (title, body) => `<section style="display: flex; flex-direction: column; gap: 10px">${cfg.label(title)}${body}</section>`;
  const inner = `${cfg.layer || ''}
<div style="position: relative; padding: 36px 22px 30px; display: flex; flex-direction: column; gap: 24px">
  <header style="display: flex; flex-direction: column; gap: 8px">${cfg.title}<p style="margin: 0; font-size: 14.5px; line-height: 1.4; color: ${cfg.sub}">${cfg.principle}</p></header>
  ${sec('Color', swatches(cfg.colors, { muted: cfg.muted, r: cfg.swatchR }))}
  ${sec('Type', cfg.type)}
  ${sec('Signals · strong, moderate, neutral, heads-up', rowsOf(cfg.signals))}
  ${sec('Verdicts', rowsOf(cfg.verdicts, 12))}
  ${sec('Player row', cfg.row)}
  ${sec('Controls', cfg.controls)}
  ${sec('Sheet · no grabber, X to close, about 4/5 tall', cfg.sheet)}
  ${sec('Marks', cfg.marks)}
  ${sec('Motion', bullets(cfg.motion, cfg.sub))}
  ${sec('In SwiftUI', bullets(cfg.swift, cfg.sub))}
</div>`;
  return frame(cfg.bg, cfg.ink, inner, cfg.font);
}

const sigLabels = [['sg', '▲ 7.9'], ['g', '▲ 1.9'], ['n', '● 0.5'], ['b', '▼ 3.0'], ['sb', '▼ 9.6'], ['h', 'BYE']];
const colorsBase = (base, surface, ink, muted) => [['Base', base], ['Surface', surface.hex, surface.note], ['Ink', ink], ['Muted', muted], ['You', C.violet], ['Good', C.green], ['Bad', C.red], ['Heads-up', C.orange]];

// ---------- A · Sideline ----------
function kitA() {
  const T = A.T;
  const chalkUnder = strokePaths(rLine(4, 10, 120, 7, { seed: 5, roughness: 1.4 }), T.chalk, 2.2, 'filter="url(#chalk)"');
  return kit({
    bg: T.bg, ink: T.ink, sub: T.sub, muted: T.muted, swatchR: 12,
    layer: `<svg width="0" height="0" style="position: absolute" aria-hidden="true"><defs>${FILTERS}</defs></svg>`,
    label: (t) => `<h3 style="margin: 0; font-size: 13px; font-weight: 600; color: ${T.muted}; letter-spacing: 0.2px">${t}</h3>`,
    title: `<h1 style="margin: 0; font-size: 34px; font-weight: 700; letter-spacing: -0.5px">A · Sideline</h1>`,
    principle: 'The Glass look you picked, kept native and calm. Translucent cards on a dark base whose glow follows your week. Chalk shows up only as the coach\'s note: at most one hand-drawn mark per screen, on the thing that matters.',
    colors: colorsBase('#0E0F12', { hex: 'rgba(255,255,255,0.06)', note: 'white 6%' }, T.ink, T.muted),
    type: `<div style="display: flex; flex-direction: column; gap: 8px">
  <div style="display: flex; align-items: baseline; gap: 12px"><span style="font-family: ${T.round}; font-size: 56px; font-weight: 600; letter-spacing: -1.4px; line-height: 1">+6.5</span><span style="font-size: 12px; color: ${T.muted}">SF Pro Rounded · numbers</span></div>
  <div style="display: flex; align-items: baseline; gap: 12px"><span style="font-size: 20px; font-weight: 700">Needs a look</span><span style="font-size: 12px; color: ${T.muted}">SF Pro · titles, body</span></div>
  <div style="font-size: 14px; color: ${T.sub}">CHI on bye · no TE on your bench</div>
  <div style="display: flex; align-items: baseline; gap: 12px"><span style="position: relative; font-family: ${T.hand}; font-size: 26px; font-weight: 700; color: ${T.chalk}">even with no TE<svg aria-hidden="true" width="130" height="14" style="position: absolute; left: 0; bottom: -8px; overflow: visible">${chalkUnder}</svg></span><span style="font-size: 12px; color: ${T.muted}">Caveat · coach's note only</span></div>
</div>`,
    signals: sigLabels.map(([k, l]) => A.chip(k, l)),
    verdicts: [`<span style="padding: 6px 14px; border-radius: 999px; background: ${C.green}; color: #04210E; font-weight: 700; font-size: 14px">Start</span>`, `<span style="padding: 6px 14px; border-radius: 999px; background: ${C.red}; color: #2B0309; font-weight: 700; font-size: 14px">Sit</span>`, `<span style="padding: 5px 13px; border-radius: 999px; border: 1.5px solid rgba(255,255,255,0.35); font-weight: 600; font-size: 14px">No call</span>`],
    row: `<div style="display: flex; align-items: center; gap: 12px; border-radius: 22px; ${T.card}; padding: 10px 14px 10px 10px">${head('Garrett Wilson', 48)}<span style="display: flex; flex-direction: column; flex-grow: 1"><span style="font-size: 16px; font-weight: 600">Garrett Wilson ${A.chip('h', 'Q', { style: 'padding: 0 6px; border-radius: 6px; font-size: 11px' })}</span><span style="font-size: 13px; color: ${T.muted}">WR · vs BUF · proj 12.7</span></span><span style="font-family: ${T.round}; font-size: 17px; font-weight: 700; color: ${C.green}">▲ 1.9</span></div>`,
    controls: `<div style="position: relative; height: 38px">${segmented(1, 0, {}).replace('left: 16px; right: 16px;', 'left: 0; right: 0;')}</div>
<div style="display: flex; gap: 10px; align-items: center">${closeX()}<span style="display: inline-flex; align-items: center; gap: 12px; height: 40px; padding: 0 14px; border-radius: 20px; ${glassBg()}; font-size: 15px; font-weight: 600">‹ Week 10 ›</span><span style="height: 40px; padding: 0 16px; border-radius: 20px; background: ${C.violet}; color: #fff; font-size: 15px; font-weight: 600; display: inline-flex; align-items: center">See trades</span></div>`,
    sheet: `<div style="position: relative; height: 150px; border-radius: 34px 34px 0 0; background: rgba(36,36,42,0.72); backdrop-filter: blur(30px); -webkit-backdrop-filter: blur(30px); border: 1px solid rgba(255,255,255,0.12); border-bottom: 0; padding: 18px 18px 0">
  <div style="display: flex; align-items: center; gap: 12px">${head('Garrett Wilson', 52)}<div style="display: flex; flex-direction: column; flex-grow: 1"><span style="font-size: 20px; font-weight: 700">Garrett Wilson</span><span style="font-size: 13px; color: ${T.muted}">WR · NYJ · Questionable</span></div>${closeX()}</div>
  <div style="margin-top: 14px; display: flex; gap: 6px">${A.chip('g', '▲ Role')}${A.chip('b', '▼ Matchup')}${A.chip('n', 'Market Wed')}</div>
</div>`,
    marks: `<div style="font-size: 13px; color: ${T.sub}; line-height: 1.4">One chalk mark per screen, never on chrome: a loop around the number that matters, an underline, or a short arrow to a note. The map is the only place chalk takes over.</div>`,
    motion: ['Sheets rise after the camera settles; X reverses it.', 'Numbers roll when they change (native numeric text transition).', 'The glow behind the screen shifts green or red as your projection moves.'],
    swift: ['Chrome (tab bar, switchers, X, segmented control): native Liquid Glass. On iOS 27 this is no longer optional anyway.', 'Cards are content, so they use plain translucent fills, not glass (Apple keeps glass for the control layer).', 'Chalk note: a Path with a small noise shader; Caveat bundled (open license).'],
  });
}

// ---------- B · Chalk Talk ----------
function kitB() {
  const T = B.T;
  const startO = (w) => `<span style="position: relative; display: inline-flex; align-items: center; justify-content: center; width: ${w}px; height: 40px; font-family: ${T.hand}; font-size: 24px; font-weight: 700; color: ${C.green}"><svg aria-hidden="true" width="${w}" height="40" style="position: absolute; left: 0; top: 0; overflow: visible">${strokePaths(K.rEllipse(w / 2, 20, w - 4, 36, { seed: 3, roughness: 1.4 }), C.green, 2.2, 'filter="url(#chalk)"')}</svg><span style="position: relative">start</span></span>`;
  const sitX = `<span style="display: inline-flex; align-items: center; gap: 6px; font-family: ${T.hand}; font-size: 24px; font-weight: 700; color: ${C.red}"><svg aria-hidden="true" width="30" height="30" style="overflow: visible">${strokePaths(rLine(4, 4, 26, 26, { seed: 2 }).concat(rLine(26, 4, 4, 26, { seed: 6 })), C.red, 2.6, 'filter="url(#chalk)"')}</svg>sit</span>`;
  const noCall = `<span style="display: inline-flex; align-items: center; gap: 6px; font-family: ${T.hand}; font-size: 24px; font-weight: 700; color: ${T.sub}"><span style="position: relative; width: 32px; height: 32px; display: inline-flex; align-items: center; justify-content: center"><svg aria-hidden="true" width="32" height="32" style="position: absolute; left: 0; top: 0; overflow: visible">${strokePaths(rCircle(16, 16, 28, { seed: 4 }), T.ink, 1.8, 'filter="url(#chalk)" opacity="0.6"')}</svg>?</span>no call</span>`;
  const fontRow = (f, n) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 10px"><span style="font-family: '${f}', cursive; font-size: 26px; color: ${T.ink}">Needs a look · HUZI 21</span><span style="font-size: 11px; color: ${T.muted}">${n}</span></div>`;
  const loop = strokePaths(K.rEllipse(64, 26, 112, 40, { seed: 9 }), T.ink, 2, 'filter="url(#chalk)"');
  const arrow = strokePaths(rPath('M150 26 Q190 8 232 24', { seed: 3 }).concat([arrowHead(234, 25, 0.35, 9)]), T.ink, 2, 'filter="url(#chalk)"');
  const dust = strokePaths(rLine(250, 26, 380, 22, { seed: 12, roughness: 1.6 }), C.green, 3, 'filter="url(#chalk2)"');
  return kit({
    bg: T.bg, ink: T.ink, sub: T.sub, muted: T.muted, swatchR: 4,
    layer: B.board().replace('height="932"', `height="${H}"`).replace('<rect width="430" height="932"', `<rect width="430" height="${H}"`),
    label: (t) => `<h3 style="margin: 0; font-family: ${T.hand}; font-size: 24px; font-weight: 700; color: ${T.sub}">${t}</h3>`,
    title: `<h1 style="margin: 0; font-family: ${T.hand}; font-size: 52px; font-weight: 700; line-height: 1">B · Chalk Talk</h1>`,
    principle: 'The whole app is the coach\'s board. No cards: things are written on the board and grouped by chalk lines. Your lineup is drawn as a play. Starters are O\'s, sits are X\'s. Numbers stay in a clean face so they read at a glance.',
    colors: colorsBase('#1A1D1F', { hex: '#262C2E', note: 'board light' }, T.ink, '#9C9C95'),
    type: `<div style="display: flex; flex-direction: column; gap: 10px">
  <div style="display: flex; align-items: baseline; gap: 12px"><span style="font-family: ${T.round}; font-size: 56px; font-weight: 600; letter-spacing: -1.4px; line-height: 1">+6.5</span><span style="font-size: 12px; color: ${T.muted}">SF Pro Rounded · numbers</span></div>
  ${fontRow('Caveat', 'Caveat · current')}${fontRow('Kalam', 'Kalam · alt')}${fontRow('Gochi Hand', 'Gochi Hand · alt')}${fontRow('Cabin Sketch', 'Cabin Sketch · alt')}
  <div style="font-size: 14px; color: ${T.sub}">Body stays SF Pro: CHI on bye · no TE on your bench</div>
</div>`,
    signals: sigLabels.map(([k, l]) => B.chip(k, l, { w: k === 'h' ? 46 : 58 })),
    verdicts: [startO(80), sitX, noCall],
    row: `<div style="display: flex; align-items: center; gap: 10px">${B.ringed('Garrett Wilson', 44, 'h')}<span style="display: flex; flex-direction: column; flex-grow: 1"><span style="font-size: 16px; font-weight: 600">Garrett Wilson <span style="font-family: ${T.hand}; font-size: 19px; color: ${C.orange}">Q</span></span><span style="font-size: 13px; color: ${T.muted}">WR · vs BUF · proj 12.7</span></span><span style="font-family: ${T.round}; font-size: 17px; font-weight: 700; color: ${C.green}">▲ 1.9</span></div>`,
    controls: `<div style="position: relative; height: 38px">${segmented(1, 0, { tint: T.tint }).replace('left: 16px; right: 16px;', 'left: 0; right: 0;')}</div>
<div style="display: flex; gap: 14px; align-items: center; font-family: ${T.hand}; font-size: 26px; font-weight: 700"><span style="color: ${T.muted}">‹ 9</span><span>Week 10</span><span style="color: ${T.muted}">11 ›</span><span style="margin-left: auto; font-family: -apple-system, system-ui, sans-serif; font-size: 12px; color: ${T.muted}">chrome stays native glass</span></div>`,
    sheet: `<div style="position: relative; height: 150px; border-radius: 34px 34px 0 0; background: radial-gradient(90% 80% at 50% 0%, #2A3033 0%, #1E2224 100%); border: 1px solid rgba(237,237,228,0.14); border-bottom: 0; padding: 18px 18px 0; overflow: hidden">
  <div style="display: flex; align-items: center; gap: 10px">${B.ringed('Garrett Wilson', 46, 'h')}<div style="display: flex; flex-direction: column; flex-grow: 1"><span style="font-family: ${T.hand}; font-size: 30px; font-weight: 700; line-height: 1">Garrett Wilson</span><span style="font-size: 13px; color: ${T.muted}">WR · NYJ · Questionable</span></div>${closeX({ tint: T.tint })}</div>
  <div style="margin-top: 14px; display: flex; gap: 6px">${B.chip('g', '▲ Role')}${B.chip('b', '▼ Matchup')}${B.chip('n', 'Market Wed', { w: 86 })}</div>
</div>`,
    marks: `<svg role="img" aria-label="Chalk loop, arrow and a colored chalk stroke" width="386" height="54" style="overflow: visible">${loop}<text x="64" y="33" text-anchor="middle" font-family="ui-rounded, -apple-system, sans-serif" font-size="22" font-weight="600" fill="${T.ink}">+6.5</text>${arrow}${dust}</svg>
<div style="font-size: 13px; color: ${T.sub}; line-height: 1.4">Two chalks: a clean one for lines and loops, and a dusty one (right) for strong signals and the map's own strokes. Strokes come from Rough.js-style shapes, so every mark is a little different.</div>`,
    motion: ['Lines and loops draw themselves in, like chalk on a board (about 0.4 s).', 'Changing weeks wipes the board with an eraser pass, then redraws.', 'A tiny puff of chalk dust when a verdict lands (optional).'],
    swift: ['Board: one background view with a grain shader (Metal, via SwiftUI layer effects; Inferno has ready-made noise).', 'Chalk shapes: port the few Rough.js functions we use, or RoughSwift; draw-in with the path trim animation.', 'Dust: Vortex particles. Hand font bundled (open license). Chrome stays native glass.'],
  });
}

// ---------- C · Film Room ----------
function kitC() {
  const T = Cf.T; const mono = Cf.mono;
  const block = (bg, fg, t, border) => `<span style="display: inline-flex; align-items: center; height: 32px; padding: 0 14px; border-radius: 5px; background: ${bg}; color: ${fg}; ${border ? `border: 1.5px solid ${border}; box-sizing: border-box` : ''}; font-family: ${T.cond}; font-size: 19px; font-weight: 800; letter-spacing: 0.6px">${t}</span>`;
  const loop = markerLoop(60, 28, 52, 22, { size: 4, seed: 3, rot: -2.7 });
  const arr = freehand(quadPts(130, 30, 170, 6, 214, 26, 14, 0.3, 4), { size: 4, taperStart: 3, taperEnd: 2 });
  return kit({
    bg: T.bg, ink: T.ink, sub: T.sub, muted: T.muted, swatchR: 4,
    layer: Cf.filmLayer().replace(/height="932"/g, `height="${H}"`),
    label: (t) => `<h3 style="margin: 0">${mono(t, { color: T.sub, w: 700, size: 11 })}</h3>`,
    title: `<h1 style="margin: 0; font-family: ${T.cond}; font-size: 52px; font-weight: 800; line-height: 0.95; text-transform: uppercase">C · Film Room</h1>`,
    principle: 'The app as game film. Near-black, film grain, condensed broadcast type, score bugs, and a season you can scrub like a tape. Calls are clips to review. Telestrator marks (white marker, like a broadcast replay) point at the one thing that matters.',
    colors: colorsBase('#0A0A0B', { hex: '#131315', note: 'panel' }, T.ink, T.muted).map((c) => (c[0] === 'You' ? [...c.slice(0, 2), '#8B7CFF bar'] : c)),
    type: `<div style="display: flex; flex-direction: column; gap: 8px">
  <div style="display: flex; align-items: baseline; gap: 12px"><span style="font-family: ${T.cond}; font-size: 72px; font-weight: 800; line-height: 0.9">+6.5</span><span style="font-size: 12px; color: ${T.muted}">SF Pro Condensed (Barlow here)</span></div>
  <div style="font-family: ${T.cond}; font-size: 26px; font-weight: 700; text-transform: uppercase">Garrett Wilson</div>
  <div>${mono('Clip 02 · WR · no call', { color: T.sub })} <span style="font-size: 12px; color: ${T.muted}">SF Mono (JetBrains here)</span></div>
  <div style="display: flex; align-items: baseline; gap: 12px"><span style="font-family: ${T.marker}; font-size: 22px">even with no TE</span><span style="font-size: 12px; color: ${T.muted}">Permanent Marker · telestrator only</span></div>
</div>`,
    signals: sigLabels.map(([k, l]) => Cf.chip(k, l)),
    verdicts: [block(C.green, '#04210E', 'START'), block(C.red, '#2B0309', 'SIT'), block('transparent', T.ink, 'NO CALL', 'rgba(255,255,255,0.4)')],
    row: `<div style="display: flex; align-items: center; gap: 10px; border-radius: 10px; background: ${T.panel}; border: 1px solid rgba(255,255,255,0.07); padding: 8px 12px 8px 8px"><img src="${K.blob(K.HEAD['Garrett Wilson'])}" alt="" style="width: 44px; height: 44px; border-radius: 8px; object-fit: cover; object-position: 50% 15%; background: #1C1C1F"><span style="display: flex; flex-direction: column; flex-grow: 1"><span style="font-family: ${T.cond}; font-size: 21px; font-weight: 700; text-transform: uppercase; line-height: 1">Garrett Wilson <span style="padding: 0 4px; border-radius: 3px; background: rgba(255,159,10,0.16); color: ${C.orange}; font-size: 15px">Q</span></span>${mono('WR · vs BUF · proj 12.7', { size: 9.5 })}</span><span style="font-family: ${T.cond}; font-size: 22px; font-weight: 700; color: ${C.green}">▲ 1.9</span></div>`,
    controls: `<div style="position: relative; height: 38px">${segmented(1, 0, { tint: T.tint }).replace('left: 16px; right: 16px;', 'left: 0; right: 0;')}</div>
<div style="position: relative; height: 92px; margin: 0 -22px">${Cf.scrubber(16)}</div>`,
    sheet: `<div style="position: relative; height: 150px; border-radius: 30px 30px 0 0; background: #141416; border: 1px solid rgba(255,255,255,0.10); border-bottom: 0; padding: 16px 16px 0; overflow: hidden">
  <img src="${K.blob(K.HEAD['Garrett Wilson'])}" alt="" style="position: absolute; right: 0; top: 0; width: 200px; height: 146px; object-fit: cover; object-position: 50% 15%; opacity: 0.85">
  <div style="position: absolute; right: 0; top: 0; width: 200px; height: 150px; background: linear-gradient(90deg, #141416 0%, rgba(20,20,22,0) 70%)"></div>
  <div style="position: relative; display: flex; justify-content: space-between; align-items: flex-start"><div style="display: flex; flex-direction: column; gap: 4px">${mono('Clip 02 · WR')}<span style="font-family: ${T.cond}; font-size: 34px; font-weight: 800; line-height: 0.95; text-transform: uppercase">Garrett<br>Wilson</span></div>${closeX({ tint: T.tint })}</div>
  <div style="position: relative; margin-top: 10px; display: flex; gap: 5px">${Cf.chip('g', '▲ Role')}${Cf.chip('b', '▼ Matchup')}</div>
</div>`,
    marks: `<svg role="img" aria-label="Telestrator loop and arrow" width="386" height="60" style="overflow: visible"><defs>${FILTERS}</defs><text x="60" y="38" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="30" font-weight="800" fill="${T.ink}">+6.5</text>${Cf.ink(loop)}${Cf.ink(arr)}<path d="${arrowHead(216, 27, 0.4, 9)}" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" filter="url(#glow)"></path><text x="232" y="34" font-family="Permanent Marker, cursive" font-size="18" fill="#fff">the swing</text></svg>
<div style="font-size: 13px; color: ${T.sub}; line-height: 1.4">White marker with a slight glow, drawn over content the way a replay analyst would. Strokes are pressure-shaped (perfect-freehand). Yours are violet.</div>`,
    motion: ['Telestrator marks draw on in real time, like a pen.', 'Weeks scrub like a tape; hard cuts between weeks, not fades.', 'The score bug ticks live on game days.'],
    swift: ['Display type is native: SF Pro Condensed or Compressed via font width, SF Mono for labels. Only the marker font is bundled.', 'Telestrator: a small Swift port of perfect-freehand (about 200 lines, no dependencies) + path trim to draw on.', 'Grain: a noise shader (Inferno). Scrubber: Swift Charts bars.'],
  });
}

// ---------- D · Scouting Report ----------
function kitD() {
  const T = D.T; const mono = D.mono;
  return kit({
    bg: T.bg, ink: T.ink, sub: T.sub, muted: T.muted, swatchR: 2,
    layer: D.paper().replace(/height="932"/g, `height="${H}"`),
    label: (t) => `<h3 style="margin: 0; display: flex; align-items: center; gap: 10px">${mono(t, { color: T.ink, w: 700, ls: 1.6, size: 10 })}<span style="flex-grow: 1; height: 1px; background: ${T.rule}"></span></h3>`,
    title: `<h1 style="margin: 0; font-family: ${T.serif}; font-size: 46px; font-weight: 500; line-height: 1; letter-spacing: -0.5px">D · Scouting Report</h1>`,
    principle: 'A printed report on dark paper. Serif headlines that say the story in a sentence, mono stats, hairline rules instead of cards, and verdicts as rubber stamps. The most editorial option, and the one with the most natural light mode (paper).',
    colors: colorsBase('#1B1A17', { hex: '#24221E', note: 'paper light' }, T.ink, T.muted).map((c) => (c[0] === 'You' ? ['You', T.you, 'violet ink'] : c)),
    type: `<div style="display: flex; flex-direction: column; gap: 8px">
  <div style="display: flex; align-items: baseline; gap: 12px"><span style="font-family: ${T.serif}; font-size: 60px; font-weight: 500; line-height: 1; letter-spacing: -1px">138.3</span><span style="font-size: 12px; color: ${T.muted}">New York (Newsreader here)</span></div>
  <div style="font-family: ${T.serif}; font-size: 24px; font-weight: 500; line-height: 1.15">Favored by 6.5, even with a hole at tight end.</div>
  <div style="font-family: ${T.serif}; font-style: italic; font-size: 16px; color: ${T.sub}">Friday's practice report settles it.</div>
  <div>${mono('WR · vs BUF Sun · proj 12.7', { size: 11, ls: 0.6, case: 'none' })} <span style="font-size: 12px; color: ${T.muted}">SF Mono (Plex here)</span></div>
</div>`,
    signals: sigLabels.map(([k, l]) => { const col = { sg: C.green, g: C.green, n: T.muted, b: C.red, sb: C.red, h: C.orange }[k]; const strong = k === 'sg' || k === 'sb'; return `<span style="font-family: ${T.mono}; font-size: 13px; font-weight: 600; ${strong ? `background: ${col}; color: ${k === 'sg' ? '#04210E' : '#2B0309'}; padding: 1px 6px; border-radius: 2px` : `color: ${col}; padding: 1px 2px; border-bottom: 1px solid ${col}`}">${l}</span>`; }),
    verdicts: [D.stamp('START', C.green, { rot: -6 }), D.stamp('SIT', C.red, { rot: 4 }), D.stamp('NO CALL', T.muted, { rot: -3, fs: 12, w: 96 })],
    row: `<div style="display: grid; grid-template-columns: 50px minmax(0,1fr) auto; gap: 10px; align-items: center; padding: 8px 0; border-top: 1px solid ${T.rule}; border-bottom: 1px solid ${T.rule}">${D.photo('Garrett Wilson', 50)}<span style="display: flex; flex-direction: column; gap: 2px"><span style="font-family: ${T.serif}; font-size: 20px; font-weight: 600">Garrett Wilson <span style="font-family: ${T.mono}; font-size: 11px; font-weight: 700; color: ${C.orange}">Q</span></span>${mono('WR · vs BUF Sun · proj 12.7', { size: 10, ls: 0.6, case: 'none' })}</span><span style="font-family: ${T.mono}; font-size: 15px; font-weight: 600; color: ${C.green}">▲ 1.9</span></div>`,
    controls: `<div style="position: relative; height: 38px">${segmented(1, 0, { tint: T.tint, ink: T.ink }).replace('left: 16px; right: 16px;', 'left: 0; right: 0;')}</div>
<div style="display: flex; align-items: center; gap: 10px">${closeX({ tint: T.tint, ink: T.ink })}<span style="font-family: ${T.serif}; font-size: 18px">‹ Week 10 ›</span>${mono('masthead + double rule heads every page', { size: 9.5, ls: 0.4, case: 'none', style: 'margin-left: auto' })}</div>`,
    sheet: `<div style="position: relative; height: 150px; border-radius: 30px 30px 0 0; background: #24221E; border: 1px solid ${T.rule}; border-bottom: 0; padding: 16px 18px 0">
  <div style="display: flex; justify-content: space-between; align-items: center">${mono('Player file · WR', { color: T.ink, w: 600, ls: 2 })}${closeX({ tint: T.tint, ink: T.ink })}</div>
  <div style="margin-top: 6px; height: 3px; border-top: 1.5px solid ${T.ruleStrong}; border-bottom: 1px solid ${T.ruleStrong}"></div>
  <div style="margin-top: 10px; display: flex; gap: 12px; align-items: center">${D.photo('Garrett Wilson', 52)}<div style="display: flex; flex-direction: column"><span style="font-family: ${T.serif}; font-size: 24px; font-weight: 600">Garrett Wilson</span><span style="font-family: ${T.serif}; font-style: italic; font-size: 14px; color: ${T.sub}">Questionable. Friday decides it.</span></div></div>
</div>`,
    marks: `<div style="display: flex; align-items: center; gap: 14px">${D.stamp('FAVORED +6.5', C.green, { rot: -7, fs: 11, w: 112, h: 28 })}<span style="font-size: 13px; color: ${T.sub}; line-height: 1.4">Emphasis is a stamp or a rule, never a glow. One stamp per item; the rest is typography.</span></div>`,
    motion: ['Stamps thump down with a light haptic.', 'Rules draw left to right as a section loads.', 'Otherwise still, like paper.'],
    swift: ['All type is native: New York serif and SF Mono through font design; no bundled fonts.', 'Stamps: a rough rectangle plus a worn-ink mask shader.', 'Box scores and tables: plain grids with hairlines; Swift Charts for small graphs.'],
  });
}

const wrap = (k, f) => () => { H = HEIGHTS[k]; return { body: f(), h: H }; };
module.exports = { kitA: wrap('A', kitA), kitB: wrap('B', kitB), kitC: wrap('C', kitC), kitD: wrap('D', kitD) };
