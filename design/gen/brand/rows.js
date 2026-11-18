// Brand page b1, one row per logo direction. Columns: (a) the idea and the mark, (b) the app icon in
// iOS 26/27's six appearances and small sizes, (c) the wordmark lockups, (d) in context.
const M = require('./marks');
const K = require('./kit');
const { T, MONO, mono, board, abs, head, p, sec, WALL, neighbor, appCell, WM } = K;
const { f, freehand, cubic, rr } = M;

const W = 600, H = 900;
const CH = '#EDEDE4', CHS = 'rgba(237,237,228,0.55)';
const cssBg = (key) => { const b = M.PAL[key].default.bg; return `linear-gradient(165deg, ${b[0]} 0%, ${b[1]} 100%)`; };

// ---------- where each idea comes from: small sketches (ours, drawn for this page) ----------
const ORIGIN = {
  endzone: () => {
    const yb = 104, ys = [104, 82, 66, 55, 47, 41];
    const xl = (y) => 165 - 150 * (y - 8) / (yb - 8), xr = (y) => 165 + 150 * (y - 8) / (yb - 8);
    return `<path d="M${f(xl(41))} 41 L${f(xl(yb))} ${yb} M${f(xr(41))} 41 L${f(xr(yb))} ${yb}" stroke="${CH}" stroke-width="2.4" fill="none"></path>
<path d="M${f(xl(41))} 41 L165 8 L${f(xr(41))} 41" stroke="${CHS}" stroke-width="1.6" stroke-dasharray="4 4" fill="none"></path>
${ys.map((y, i) => `<path d="M${f(xl(y))} ${y} L${f(xr(y))} ${y}" stroke="${i === 2 ? T.green : CH}" stroke-width="${i === 2 ? 3.2 : 1.6}"></path>`).join('')}
<text x="176" y="14" font-family="${MONO}" font-size="10" fill="${CHS}">horizon</text>`;
  },
  board: () => {
    const ch = ['W', 'K', '1', '1', '', '—', '▲'];
    return ch.map((c, i) => { const x = 8 + i * 46; return `<g><rect x="${x}" y="22" width="40" height="64" rx="5" fill="#1C1D20"></rect><rect x="${x}" y="53" width="40" height="2.4" fill="#050505"></rect><text x="${x + 20}" y="68" text-anchor="middle" font-family="'Barlow Condensed', sans-serif" font-weight="700" font-size="${c === '▲' || c === '—' ? 26 : 40}" fill="${i === 6 ? T.green : '#F4EFE4'}">${c}</text></g>`; }).join('') +
      `<text x="8" y="104" font-family="${MONO}" font-size="10" fill="${CHS}">flips — then ▲ when the call lands</text>`;
  },
  tape: () => {
    const holes = (y) => Array.from({ length: 21 }, (_, i) => `<rect x="${10 + i * 15}" y="${y}" width="7" height="5" rx="1.2" fill="#0C0907"></rect>`).join('');
    const zig = Array.from({ length: 23 }, (_, i) => `${f(324 - i * 14.4)} ${i % 2 ? 100 : 106}`).join(' L');
    return `<rect x="6" y="6" width="318" height="28" rx="2" fill="#F2EBDC"></rect>${holes(9)}${holes(26)}<text x="12" y="23.5" font-family="${MONO}" font-size="9" fill="#0C0907" font-weight="700">GAME TAPE</text>
<rect x="6" y="42" width="318" height="24" rx="2" fill="#E9E1CF"></rect><text x="12" y="58" font-family="${MONO}" font-size="10.5" fill="#1B1712" font-weight="700">TICKER  ▲0.8  ▼1.2  ▲2.4  ▲0.3</text>
<path d="M6 74 H324 L${zig} L6 100 Z" fill="#FAF7F0"></path><text x="12" y="92" font-family="${MONO}" font-size="10.5" fill="#1B1712" font-weight="700">RECEIPT  ✓ +15.9</text>`;
  },
  lights: () => {
    let s = '';
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) s += `<circle cx="${40 + i * 58}" cy="${22 + j * 24}" r="9" fill="${i < 3 ? '#FFF0C8' : '#3D465C'}"></circle>`;
    return `<rect x="16" y="6" width="232" height="80" rx="12" fill="#232A3D"></rect>${s}${[0, 1, 2, 3].map((i) => `<text x="${40 + i * 58}" y="104" text-anchor="middle" font-family="${MONO}" font-size="10" fill="${i < 3 ? CH : CHS}">${i < 3 ? 'agrees' : 'no'}</text>`).join('')}<text x="262" y="50" font-family="${MONO}" font-size="11" fill="${CH}" font-weight="700">3 of 4</text>`;
  },
  telestrator: () => {
    const dots = [[70, 60], [110, 70], [150, 64], [190, 72], [230, 62], [128, 30]];
    const loop = []; for (let i = 0; i <= 30; i++) { const t = -0.4 * Math.PI + (i / 30) * 1.85 * Math.PI; loop.push([190 + Math.cos(t) * 17, 72 + Math.sin(t) * 13, 0.5]); }
    const route = cubic(loop[loop.length - 1], [214, 96], [262, 90], [272, 26], 18);
    const g = freehand(loop.concat(route.slice(1)), { size: 4.5, thinning: 0.2, taperStart: 6 });
    const a = freehand([[262, 36, 0.5], [272, 24, 0.5], [282, 36, 0.5]], { size: 4.5, thinning: 0.1 });
    return `<rect x="6" y="4" width="318" height="100" rx="6" fill="#1D2A24"></rect><path d="M60 4 L40 104 M140 4 L120 104 M220 4 L200 104 M300 4 L280 104" stroke="rgba(255,255,255,0.08)" stroke-width="2"></path>
${dots.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.5" fill="${CH}"></circle>`).join('')}<path d="${g}" fill="#FFFFFF"></path><path d="${a}" fill="#FFFFFF"></path>
<rect x="14" y="12" width="4" height="12" fill="${CH}"></rect><rect x="22" y="12" width="4" height="12" fill="${CH}"></rect>`;
  },
  tally: () => {
    const tl = (x, y, n, col) => { let s = ''; for (let i = 0; i < Math.min(n, 4); i++) s += `<path d="${freehand([[x + i * 9, y, 0.5], [x + i * 9 + 1, y + 26, 0.5]], { size: 3.4, thinning: 0.1 })}" fill="${col}"></path>`; if (n >= 5) s += `<path d="${freehand([[x - 5, y + 20, 0.5], [x + 34, y + 6, 0.5]], { size: 3.4, thinning: 0.1 })}" fill="${col}"></path>`; for (let i = 5; i < n; i++) s += `<path d="${freehand([[x + 44 + (i - 5) * 9, y, 0.5], [x + 45 + (i - 5) * 9, y + 26, 0.5]], { size: 3.4, thinning: 0.1 })}" fill="${col}"></path>`; return s; };
    return `<rect x="6" y="4" width="318" height="100" rx="8" fill="#2B3532"></rect><text x="20" y="40" font-family="Caveat, cursive" font-size="22" fill="#4CD964">right</text>${tl(90, 18, 7, '#4CD964')}<text x="20" y="84" font-family="Caveat, cursive" font-size="22" fill="#FF6B7D">wrong</text>${tl(90, 62, 8, '#FF6B7D')}<text x="200" y="58" font-family="Caveat, cursive" font-size="17" fill="${CHS}">on your 15 calls</text>`;
  },
  slate: () => `<rect x="20" y="30" width="250" height="76" rx="6" fill="#26302C"></rect><g transform="rotate(-9 20 30)"><rect x="20" y="10" width="250" height="18" rx="3" fill="${CH}"></rect>${Array.from({ length: 7 }, (_, i) => `<path d="M${30 + i * 36} 28 L${44 + i * 36} 10 L${58 + i * 36} 10 L${44 + i * 36} 28 Z" fill="#26302C"></path>`).join('')}</g>
<path d="M30 70 H260 M150 46 V104" stroke="${CHS}" stroke-width="1.4"></path><text x="36" y="64" font-family="Caveat, cursive" font-size="19" fill="${CH}">WK 11</text><text x="160" y="64" font-family="Caveat, cursive" font-size="19" fill="${CH}">CALL 03</text><text x="36" y="96" font-family="Caveat, cursive" font-size="19" fill="${CH}">TAKE: ▲ start</text>`,
};

const ROWS = [
  { key: 'endzone', name: 'End Zone', idea: 'The field is the arrow.', panel: 'Sidelines meet → ▲ · green = the line to gain',
    says: 'The field from the end-zone camera: the sidelines run to the horizon and close into the ▲ Film Room uses for a call. The green bar is the line to gain. A call shows only when the evidence crosses it.',
    ours: 'None of the 40 icons surveyed uses a ▲ or a field in perspective. Apple Sports has the field from above; this is the camera’s angle.',
    watch: 'Before you know the story, a striped ▲ can read as a pyramid. The bar uses the signal green, so the logo and “helps your pick” share a color (see the last board).',
    rename: 'Yes: no letters, and it says football and ▲, not the name.',
    origin: 'From the end-zone camera (with the sideline view, one of the two angles in All-22 film), the sidelines run to the horizon. Close them and the field is a ▲.',
    layers: ['Background: night-slate gradient #22332D → #0D1714', 'Layer 1: the ▲ with its yard-line gaps, chalk #F1F0E8', 'Layer 2, on top: the line to gain, green #30D158'] },
  { key: 'board', name: 'The Board', idea: 'The board flips to the call.', panel: 'One card · the split cuts the ▲ · pins at the hinge',
    says: 'One card of a split-flap board, the kind stations and old scoreboards use, landing on ▲. The scoreboard you liked, with a ticker’s motion.',
    ours: 'None of the 40 icons surveyed uses a flap board. The motion comes with it: cards flip through — and ▼ and land on ▲ when a call is made.',
    watch: 'Standing still it is a ▲ in a dark box, close to Vercel’s white triangle on black; the split and the motion carry it. The warm gray housing keeps it off a dark Home Screen.',
    rename: 'Yes.',
    origin: 'Split-flap boards (stations, airports, game-show scoreboards) flip one card at a time until the answer lands.',
    layers: ['Background: warm graphite housing #34322F → #1D1C1A', 'Layer 1: the two flap halves, with the gap between them', 'Layer 2: the ▲, warm white #F4EFE4 · Layer 3: hinge pins'] },
  { key: 'tape', name: 'The Tape', idea: 'The tape doesn’t lie.', panel: 'Sprockets = film · the run = a ticker',
    says: 'Game tape, ticker tape and a receipt are all one strip. This strip runs up like a chart, sprockets and all.',
    ours: 'Film and the market in one object. Cream on warm black is a color pair none of the surveyed apps uses.',
    watch: 'At 29 pt the sprockets vanish and it is a zigzag “stocks” glyph, which finance apps use a lot. It has sprockets like round 13’s film frame (C), but as a strip, with no frame and no play triangle.',
    rename: 'Yes, unless a new name drops “film”.',
    origin: 'Game tape, ticker tape and a receipt: three strips, one shape. The strip rises like a chart.',
    layers: ['Background: film black #211A14 → #0C0907', 'Layer 1: the tape, cream #F2EBDC, with the sprocket holes cut out', 'Layer 2: the middle run (the back of the tape), #D3C8B2'] },
  { key: 'lights', name: 'Lights', idea: 'Three of four lit: that’s a call.', panel: '4 columns = 4 signals · 3 lit = a call',
    says: 'A stadium light bank. Each column is one signal. Three of four are lit, so this is a call: Friday-night football, with the conviction pips as lamps.',
    ours: 'None of the 40 icons surveyed uses a light bank, and lamps animate on their own: a column lights as its signal agrees.',
    watch: 'At 20 pt it is a dot grid (keypad, dice). The navy tile sits next to the blue cluster: about 11 of the top 28 fantasy apps are blue or navy.',
    rename: 'Yes.',
    origin: 'One column per signal. A call needs them to agree; three of four lit is the conviction pips (3 of 4) as light.',
    layers: ['Background: night #1A2138 → #090C16', 'Layer 1: housing and pole #323A50 · Layer 2: nine lit lamps #FFF4D6, three dark', 'Layer 3: the beam, 16% (the system’s glass does the glow)'] },
  { key: 'telestrator', name: 'The Telestrator', idea: 'Circle him. Draw the route.', panel: 'One stroke: loop the player, then the route',
    says: 'The broadcast analyst’s move in one white marker stroke: loop the player, then draw his route, a wheel up the sideline.',
    ours: 'The white telestrator marker you liked, used as a gesture that goes somewhere. Unlike round 13’s loop (A), it is not a ring around a ▲.',
    watch: 'Hand strokes are hard to keep crisp at 29 pt and can read as a scribble. Curved arrows are close to iOS’s redo and share glyphs. Teal would be new to the app.',
    rename: 'Yes.',
    origin: 'John Madden made the telestrator part of football TV: pause the tape, circle the player, draw where he goes.',
    layers: ['Background: teal film #14504F → #082A2B', 'Layer 1: faint yard lines, 7%', 'Layer 2: the marker stroke and its arrowhead, white'] },
  { key: 'tally', name: 'The Tally', idea: 'We keep score on ourselves.', panel: 'Chalk counts four · the marker closes the five',
    says: 'Four chalk strokes closed by a white marker slash: how Receipts counts right calls, in both of the app’s hand inks.',
    ours: 'Grading its own calls is what sets Film Room apart, and no surveyed app shows anything like it. Chalk on slate is a material no other icon has.',
    watch: 'Tallies also mean habit trackers and counting days. The chalk grain is gone at small sizes; the bars still read.',
    rename: 'Yes.',
    origin: 'The Receipts chalk panel already counts right and wrong calls in tallies (round 9).',
    layers: ['Background: chalkboard #3A4842 → #1E2824', 'Layer 1: four chalk strokes #E7E6DC, with grain', 'Layer 2: the marker slash, white'] },
  { key: 'slate', name: 'The Slate', idea: 'Every take goes on the slate.', panel: 'Clapper + chalkboard · the call ▲ in chalk',
    says: 'A film slate is a small board you write on in chalk before each take: Film Room and Chalk Talk in one object, with the call (▲) chalked on it.',
    ours: 'No surveyed sports app uses a slate, and the cream tile stands out from the blue and black fantasy tiles.',
    watch: 'It is the film cliché (Final Cut Pro’s icon is a clapper too): outside sports a slate means a video app. It says “film” more than “football”, and leans on the name.',
    rename: 'Partly: it says film.',
    origin: 'A slate is a small board you chalk before each take. Here the take is the call.',
    layers: ['Background: paper #F3EEE3 → #DCD3C2', 'Layer 1: the slate body #26302C · Layer 2: the clapper and its stripes', 'Layer 3: the chalk ▲ and rule'] },
];

const lab = (dir, n, col, what) => `${n} · ${dir.name.toUpperCase()} — ${col} · ${what}`;

// ---------- (a) the idea ----------
function colA(d, n) {
  const panel = abs(20, 100, `<div style="position: relative; width: 560px; height: 340px; border-radius: 22px; background: ${cssBg(d.key)}; display: flex; align-items: center; justify-content: center; overflow: hidden">${M.mark(d.key, 'default', 292, { label: `${d.name} mark` })}<div style="position: absolute; left: 16px; bottom: 12px">${mono(d.panel, { color: d.key === 'slate' ? 'rgba(30,38,34,0.7)' : 'rgba(255,255,255,0.62)', size: 10.5 })}</div></div>`);
  const txt = abs(20, 456, `${sec('What it says', p(d.says))}${sec('Why it’s ours', p(d.ours), { style: 'margin-top: 12px' })}${sec('Watch out', p(d.watch), { style: 'margin-top: 12px' })}`, { w: 560 });
  const org = abs(20, 702, `<div style="display: flex; gap: 16px; align-items: center; padding: 12px; border-radius: 16px; background: ${T.panel}"><svg aria-hidden="true" width="290" height="97" viewBox="0 0 330 110" style="flex-shrink: 0">${ORIGIN[d.key]()}</svg><div>${mono('Where it comes from', { size: 10 })}${p(d.origin, { size: 13, lh: 1.3, style: 'margin-top: 4px' })}</div></div>`, { w: 560 });
  const ren = abs(20, 870, `${mono('Survives a rename', { size: 10.5 })} <span style="font-size: 14px; color: ${T.ink}; margin-left: 6px">${d.rename}</span>`, { w: 560 });
  return board(W, H, head(lab(d, n, 'a', 'the idea'), d.idea) + panel + txt + org + ren);
}

// ---------- (b) the app icon ----------
const wallFor = (m) => (M.MODES[m].wall === 'light' ? WALL.light : WALL.dark);
function colB(d, n) {
  const big = abs(20, 100, M.icon(d.key, 'default', 200, { label: `${d.name} app icon, default` }));
  const lay = abs(244, 104, `${mono('1024 × 1024 art · shown at 200', { color: T.ink, size: 10.5 })}<div style="margin-top: 10px">${mono('Layers for Icon Composer', { size: 10 })}</div>${d.layers.map((l) => p(l, { size: 13.5, lh: 1.3, style: 'margin-top: 5px' })).join('')}${p('The system adds the glass highlights; here they are a soft rim.', { size: 12.5, color: T.muted, style: 'margin-top: 8px' })}`, { w: 336 });
  const modes = ['default', 'dark', 'clearLight', 'clearDark', 'tintedLight', 'tintedDark'];
  const grid = abs(20, 322, `<div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px">${modes.map((m) => `<div style="display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 14px 0 11px; border-radius: 16px; background: ${wallFor(m)}">${M.icon(d.key, m, 92)}<span style="font-size: 12.5px; font-weight: 600; color: ${M.MODES[m].wall === 'light' ? '#10161C' : '#F2F2F0'}">${M.MODES[m].label}</span></div>`).join('')}</div>`, { w: 560 });
  const sizes = [[60, '60'], [40, '40'], [29, '29'], [20, '20']];
  const strip = (wall, ink) => `<div style="display: flex; align-items: flex-end; justify-content: space-around; padding: 14px 10px 10px; border-radius: 16px; background: ${wall}">${sizes.map(([s, l]) => `<div style="display: flex; flex-direction: column; align-items: center; gap: 6px">${M.icon(d.key, 'default', s)}<span style="font-size: 11.5px; font-weight: 600; color: ${ink}">${l}</span></div>`).join('')}</div>`;
  const small = abs(20, 664, `${mono('Points at 1× · Home 60 · Spotlight 40 · Settings 29 · Notification 20', { size: 10 })}<div style="margin-top: 7px; display: grid; grid-template-columns: 1fr 1fr; gap: 10px">${strip(WALL.dark, '#F2F2F0')}${strip(WALL.light, '#10161C')}</div>`, { w: 560 });
  const note = abs(20, 848, p('Tinted uses an example tint (people pick their own). Clear and tinted are drawn from each layer’s opacity; iOS renders the real ones.', { size: 12.5, color: T.muted }), { w: 560 });
  return board(W, H, head(lab(d, n, 'b', 'app icon'), 'The icon in iOS’s six looks, and small') + big + lay + grid + small + note);
}

// ---------- (c) the wordmark ----------
function colC(d, n) {
  const w = WM[d.key];
  const darkPanel = abs(20, 100, `<div style="height: 356px; border-radius: 20px; background: #111113; border: 1px solid ${T.line}; position: relative; overflow: hidden">
<div style="position: absolute; left: 26px; top: 26px">${w.lockup('dark', 40)}</div>
<div style="position: absolute; left: 0; right: 0; top: 168px; display: flex; flex-direction: column; align-items: center; gap: 14px">${d.key === 'board' ? M.mark('board', 'default', 96) : d.key === 'telestrator' ? M.mark('telestrator', { ink: '#FFFFFF', sub: 'transparent', faint: 'transparent' }, 96) : d.key === 'tally' ? M.mark('tally', { ink: '#FFFFFF', sub: '#E7E6DC', chalk: true }, 96) : M.mark(d.key, d.key === 'slate' ? { ...M.PAL.slate.default, board: '#2E3A35' } : 'default', 96)}${d.key === 'board' ? w.cut('dark', 30) : w.word('dark', 30)}</div>
<div style="position: absolute; left: 16px; bottom: 12px">${mono('On dark · horizontal and stacked', { size: 10 })}</div></div>`, { w: 560 });
  const lightPanel = abs(20, 470, `<div style="height: 232px; border-radius: 20px; background: #F4F3EF; position: relative; overflow: hidden">
<div style="position: absolute; left: 26px; top: 22px">${w.lockup('light', d.key === 'endzone' ? 32 : 36)}</div>
<div style="position: absolute; left: 26px; right: 26px; top: ${d.key === 'endzone' ? 156 : 138}px">${d.key === 'tape' ? w.edge('light', 30) : d.key === 'board' ? w.cut('light', 26) : w.word('light', 26)}</div>
<div style="position: absolute; left: 16px; bottom: 12px">${mono('On light', { size: 10, color: '#6B6B70' })}</div></div>`, { w: 560 });
  const tiny = abs(20, 718, `${mono('Small · a header or a splash', { size: 10.5 })}<div style="margin-top: 7px; display: grid; grid-template-columns: 1fr 1fr; gap: 10px"><div style="height: 74px; border-radius: 14px; background: #111113; border: 1px solid ${T.line}; display: flex; align-items: center; padding-left: 16px; overflow: hidden">${(w.small || w.lockup)('dark', 15)}</div><div style="height: 74px; border-radius: 14px; background: #F4F3EF; display: flex; align-items: center; padding-left: 16px; overflow: hidden">${(w.small || w.lockup)('light', 15)}</div></div>`, { w: 560 });
  const face = abs(20, 834, p(`Type: ${w.face}. Under the icon, iOS sets the app name itself; that label is not ours to style.`, { size: 12.5, color: T.muted }), { w: 560 });
  return board(W, H, head(lab(d, n, 'c', 'wordmark'), d.key === 'board' ? 'FILM ROOM on flap tiles; cut when small' : d.key === 'lights' ? 'The O’s in ROOM are the lamps' : d.key === 'endzone' ? 'The line to gain runs on under the name' : d.key === 'tape' ? 'The name, and the tape’s edge print' : d.key === 'telestrator' ? 'The marker underlines ROOM' : d.key === 'tally' ? 'Chalk lettering, with the tally' : 'Stencil type, like a road case') + darkPanel + lightPanel + tiny + face);
}

// ---------- (d) in context ----------
function colD(d, n) {
  const ours = M.icon(d.key, 'default', 60, { label: 'Film Room app icon' });
  const r1 = [appCell(neighbor('Scores'), 'Scores'), appCell(neighbor('Ledger'), 'Ledger'), appCell(ours, 'Film Room'), appCell(neighbor('Radio'), 'Radio')];
  const r2 = [appCell(neighbor('Atlas'), 'Atlas'), appCell(neighbor('Daily'), 'Daily'), appCell(neighbor('Pace'), 'Pace'), appCell(neighbor('Stack'), 'Stack')];
  const home = abs(20, 100, `${mono('Home Screen · dark', { size: 10.5 })}<div style="margin-top: 7px; border-radius: 20px; background: ${WALL.dark}; padding: 16px 30px 12px; display: grid; grid-template-columns: repeat(4, 1fr); row-gap: 14px; justify-items: center">${r1.join('')}${r2.join('')}</div>`, { w: 560 });
  const tinted = abs(20, 336, `${mono('Home Screen · tinted dark', { size: 10.5 })}<div style="margin-top: 7px; border-radius: 20px; background: ${WALL.dark}; padding: 14px 30px 10px; display: grid; grid-template-columns: repeat(4, 1fr); justify-items: center">${[appCell(neighbor('Ledger', 'tintedDark'), 'Ledger'), appCell(M.icon(d.key, 'tintedDark', 60), 'Film Room'), appCell(neighbor('Radio', 'tintedDark'), 'Radio'), appCell(neighbor('Stack', 'tintedDark'), 'Stack')].join('')}</div>`, { w: 560 });
  const notif = abs(20, 476, `${mono('Notification · Lock Screen', { size: 10.5 })}<div style="margin-top: 7px; border-radius: 20px; background: ${WALL.lock}; padding: 14px">
<div style="display: flex; gap: 12px; align-items: center; padding: 12px 14px; border-radius: 22px; background: rgba(48,52,60,0.55); backdrop-filter: blur(20px) saturate(160%); -webkit-backdrop-filter: blur(20px) saturate(160%); border: 1px solid rgba(255,255,255,0.14)">${M.icon(d.key, 'default', 38, { shadow: false })}<div style="flex: 1; min-width: 0"><div style="display: flex; justify-content: space-between"><span style="font-size: 15px; font-weight: 600; color: #FFFFFF">Lock in 45 min</span><span style="font-size: 13px; color: rgba(255,255,255,0.6)">now</span></div><div style="font-size: 14.5px; color: rgba(255,255,255,0.88); margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">Start Jameson W. over Meyers · 3 of 4 agree</div></div></div></div>`, { w: 560 });
  const store = abs(20, 618, `${mono('App Store · TestFlight', { size: 10.5 })}<div style="margin-top: 7px; display: grid; grid-template-columns: 1fr; gap: 10px">
<div style="display: flex; align-items: center; gap: 14px; padding: 12px 14px; border-radius: 18px; background: #000000; border: 1px solid ${T.line}">${M.icon(d.key, 'default', 64, { shadow: false })}<div style="flex: 1"><div style="font-size: 17px; font-weight: 600; color: #FFFFFF">Film Room</div><div style="font-size: 14px; color: rgba(235,235,245,0.6); margin-top: 1px">Start/sit calls that show their work</div><div style="font-size: 12.5px; color: rgba(235,235,245,0.45); margin-top: 2px">Sports</div></div><span style="padding: 6px 18px; border-radius: 16px; background: rgba(120,120,128,0.32); color: #0A84FF; font-size: 15px; font-weight: 700">Get</span></div>
<div style="display: flex; align-items: center; gap: 14px; padding: 12px 14px; border-radius: 18px; background: #F2F2F7">${M.icon(d.key, 'default', 54, { shadow: false })}<div style="flex: 1"><div style="font-size: 16px; font-weight: 600; color: #000000">Film Room</div><div style="font-size: 13px; color: rgba(60,60,67,0.6); margin-top: 1px">Version 1.0 (12) · Expires in 90 days</div></div><span style="padding: 6px 16px; border-radius: 16px; background: #007AFF; color: #FFFFFF; font-size: 15px; font-weight: 600">Install</span></div></div>`, { w: 560 });
  const note = abs(20, 856, p('Made up: the neighbor apps, wallpapers, the call in the notification, the subtitle and the build number.', { size: 12.5, color: T.muted }), { w: 560 });
  return board(W, H, head(lab(d, n, 'd', 'in context'), 'Among other apps, as a notification, in the store') + home + tinted + notif + store + note);
}

module.exports = { ROWS, colA, colB, colC, colD, W, H };
