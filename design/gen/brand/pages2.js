// Brand page b2: the intro (first), the two sheets (all the stick layouts; all the badge silhouettes),
// the lineup (every iteration at icon sizes) and the closing board.
const M = require('./marks');
const M2 = require('./marks2');
const K = require('./kit');
const R2 = require('./rows2');
const { T, MONO, mono, board, abs, p, WALL, neighbor, appCell } = K;
const { f, rr, roundPoly } = M;
const { COL, stick, chain, football, strip, heater, banner, sprocketRow, STACK } = M2;

const BW = 1270;
const O = COL.orange, CH = '#F3EEE3', SL = '#26302C';
const bigHead = (label, title, sub) => abs(24, 22, `${mono(label, { color: T.ink, size: 12 })}<div style="margin-top: 8px; font-size: 30px; line-height: 1.15; font-weight: 800; letter-spacing: -0.3px">${title}</div>${sub ? p(sub, { size: 16, style: 'margin-top: 8px; max-width: 1180px' }) : ''}`, { w: 1220 });
const h2 = (t) => `<div style="font-size: 19px; font-weight: 700; color: ${T.ink}; margin-bottom: 8px">${t}</div>`;
const li = (t, o = {}) => `<div style="display: flex; gap: 9px; font-size: ${o.size || 14.5}px; line-height: 1.4; color: ${T.sub}; margin-top: ${o.mt ?? 6}px"><span style="color: ${o.dot || T.muted}; flex-shrink: 0">${o.bullet || '•'}</span><span>${t}</span></div>`;
const card = (inner, o = {}) => `<div style="padding: 18px 20px; border-radius: 18px; background: ${T.panel}; ${o.style || ''}">${inner}</div>`;
const swatch = (hex, name, note) => `<div style="display: flex; gap: 10px; align-items: center; margin-top: 8px"><span style="width: 34px; height: 34px; border-radius: 9px; background: ${hex}; border: 1px solid rgba(255,255,255,0.14); flex-shrink: 0"></span><div><div style="font-size: 14px; font-weight: 600; color: ${T.ink}">${name} <span style="font-family: ${MONO}; font-size: 12px; color: ${T.muted}; font-weight: 500">${hex}</span></div><div style="font-size: 13px; color: ${T.sub}; line-height: 1.3">${note}</div></div></div>`;

// ---------- intro ----------
const SOURCES = [
  ['Chain crew: rods, ten yards of chain, the box, the clip, orange signals; the old triangular pointer', 'https://en.wikipedia.org/wiki/Chain_crew'],
  ['NFL moves first-down measurement to Hawk-Eye cameras, chains kept as backup (NPR, Apr 2, 2025)', 'https://www.npr.org/2025/04/02/nx-s1-5349328/the-nfl-turns-to-high-tech-hawk-eye-cameras-to-call-first-downs'],
  ['ESPN on the Hawk-Eye system (six cameras per stadium, run from the officiating center in New York)', 'https://global.espn.com/nfl/story/_/id/44493002/nfl-implementing-hawk-eye-system-measure-first-downs'],
  ['Icon survey and shield count: b1’s research board (iTunes Search API, “fantasy football”, top 28, Nov 17)', 'https://itunes.apple.com/search?term=fantasy+football&entity=software&country=us'],
  ['1st & Ten line (Sportvision, 1998)', 'https://en.wikipedia.org/wiki/1st_%26_Ten_(graphics_system)'],
  ['Apple HIG, App icons (words in icons, the six appearances)', 'https://developer.apple.com/design/human-interface-guidelines/app-icons'],
  ['NFL Move the Sticks podcast (a name to steer clear of in taglines)', 'https://www.nfl.com/podcasts/move-the-sticks'],
];
function intro() {
  const ask = card(`${h2('What you asked for (Nov 18)')}
${li('First-down markers, in the film-room vibe: the ways the sticks can be laid out, maybe a rolling tape.')}
${li('A badge like ESPN Fantasy’s: a shield (or any silhouette) with the ball. Your three references: a stock “Fantasy Football” shield, ESPN Fantasy, and a shield with a flaming ball under three stars.')}
${li('Keep what worked: the Slate. Drop what didn’t: marks with no football in them, or not marketable (the Telestrator).')}
${li('Several iterations of each, on one page.')}`);
  const kept = card(`${h2('What carries over from b1')}
${li('<b style="color:#F2F2F0">The Slate</b> → A5 (on a pole, as the down box) and B1 (the slate as a crest).')}
${li('<b style="color:#F2F2F0">The Tape</b> → A4 (the chain is tape), B3 (the tape as a trail) and B4 (the tape as a ring).')}
${li('<b style="color:#F2F2F0">The Board’s flip</b> → A3 (the down box’s card flips).')}
${li('<b style="color:#F2F2F0">The ▲ and the line to gain</b> → the ▲ card on the sheet, B3’s three ▲, B5’s yellow line.')}
${li('Colors: chalk and slate from the Slate; chain orange is new.')}
${li('Dropped: Lights, Tally, Telestrator; End Zone appears once, on the sheet, with a stick.')}`);
  const chains = card(`${h2('The chains, briefly')}
${li('Two rods joined by exactly ten yards of chain. The rear rod marks where the series started, the forward rod is the line to gain.')}
${li('The box shows the down. The oldest boxes used a rotating triangular pointer, then flip cards, now LEDs.')}
${li('A clip on the chain marks the nearest five-yard line, so the crew can put the rods back exactly.')}
${li('The signals are bright orange and padded.')}
${li('Since 2025 the NFL measures first downs with Hawk-Eye cameras (six per stadium); the chains stay on the sideline as backup. A film room measuring the close ones is the same move, which is the story for A2.')}`);
  const badges = card(`${h2('Badges, briefly')}
${li('The layout: a silhouette, a banner with the name across it, the ball, and something on top (usually stars).')}
${li('7 of the top 28 fantasy icons are shields or badges (b1’s survey): ESPN Fantasy, FanDuel Fantasy (a shield F), the NFL’s own shield.')}
${li('So none of these badges uses navy with green and yellow stars (ESPN Fantasy), a navy shield with stars and a ball (the NFL), or a blue shield (FanDuel).')}
${li('Each badge here takes its outline from an object (the slate, the crossed sticks, a reel, a TV), so it isn’t just another shield.')}`);
  const color = card(`${h2('Colors on this page')}
${swatch(O, 'Chain orange', 'The sticks and the box. Redder than the app’s amber (#FF9F0A means stale), and never used as a signal.')}
${swatch(CH, 'Chalk', 'From the Slate.')}
${swatch(SL, 'Slate', 'From the Slate.')}
${swatch('#18402C', 'Night turf', 'The field after dark; deeper than Apple Sports’ green.')}
${swatch(COL.brown, 'Ball brown', 'Rare on a Home Screen.')}
${swatch(COL.yellow, 'Line yellow', 'The broadcast first-down line.')}
${p('Watch out: Hudl, football’s biggest film app, has an orange icon, so orange stays on dark or cream tiles here.', { size: 13.5, style: 'margin-top: 10px' })}`);
  const name = card(`${h2('The name: you’re right')}
${p('The three football “Film Room” apps aren’t fantasy apps: one is a football-IQ quiz, the others are video and replay tools for teams. The two limits that remain:')}
${li('App Store names have to be unique. If “Film Room” is taken, the store name needs a suffix (say “Film Room: Fantasy Calls”). You can check by reserving it in App Store Connect.')}
${li('Nine letters is long for an icon, so the badges are shown with the name and without it.')}
${li('NFL’s podcast is called <i>Move the Sticks</i>, so that phrase stays out of taglines.')}`);
  const src = `<div style="margin-top: 4px">${mono('Sources', { size: 10.5 })}${SOURCES.map(([t, u]) => `<div style="font-size: 12.5px; line-height: 1.35; color: ${T.muted}; margin-top: 4px">${t} — <span style="font-family: ${MONO}; font-size: 11px">${u}</span></div>`).join('')}</div>`;
  const body = bigHead('BRAND · B2 · INTRO', 'Sticks and badges: two avenues, five iterations each', 'Section A draws the first-down markers (A1–A5), section B the badge (B1–B5). Each section opens with a sheet of every layout tried, including the ones that didn’t make a row and why. Then one row per iteration, the same three columns each time, and at the end every icon side by side and a recommendation.') +
    abs(24, 168, `<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px">${ask}${kept}${chains}${badges}${color}${name}</div>${src}`, { w: 1222 });
  return body;
}

// ---------- the sheets: small drawings in the 1024 space ----------
const svg = (inner, bg, size = 196) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 1024 1024" style="display: block; border-radius: ${f(size * 0.2)}px; flex-shrink: 0"><rect width="1024" height="1024" fill="${bg}"></rect>${inner}</svg>`;
const TURF = '#123222', CREAM = '#ECE6D8', BLK = '#151617';
const cStick = { pole: CH, accent: O, chain: 'rgba(243,238,227,0.9)', field: 'rgba(243,238,227,0.12)' };
const cBall = { ball: COL.brown, lace: '#F6F1E6', stripe: '#F6F1E6', shine: 'rgba(255,255,255,0.12)' };
const nid = M.nid;

const SHEET_A = [
  { t: 'Straight on, chain sagging', v: 'No: reads as a U magnet or a crowd barrier.', no: true,
    d: () => svg(`${stick(cStick, 268, 168, 836, { pw: 168, ph: 196 })}${stick(cStick, 756, 168, 836, { pw: 168, ph: 196 })}${chain(cStick, [268, 818], [512, 906], [756, 818], { link: 50, th: 16 })}`, TURF) },
  { t: 'Down the sideline', v: 'Row A1.', row: 'A1', d: () => svg(M.DRAW.chains(M.PAL.chains.default, nid('sa')), TURF) },
  { t: 'Taut on the ground', v: 'No: an H, or a goalpost upside down.', no: true,
    d: () => svg(`<path d="M80 860 H944" stroke="rgba(243,238,227,0.14)" stroke-width="10"></path>${stick(cStick, 250, 200, 850, { pw: 150, ph: 180 })}${stick(cStick, 774, 200, 850, { pw: 150, ph: 180 })}${chain(cStick, [250, 830], [512, 831], [774, 830], { link: 50, th: 16 })}`, TURF) },
  { t: 'Pause ‖', v: 'Clever (pause the tape), but a video-player glyph, round 13’s problem.', no: true,
    d: () => svg(`${stick(cStick, 404, 170, 860, { pw: 150, ph: 300, w: 150, r: 40 })}${stick(cStick, 620, 170, 860, { pw: 150, ph: 300, w: 150, r: 40 })}`, TURF) },
  { t: 'The whole crew: rod, box, rod', v: 'The most accurate, but three orange tops is busy at 29 pt.', no: true,
    d: () => svg(`${stick(cStick, 196, 260, 840, { pw: 120, ph: 150 })}${stick(cStick, 828, 260, 840, { pw: 120, ph: 150 })}${chain(cStick, [196, 826], [512, 860], [828, 826], { link: 42, th: 14 })}<path d="${rr(490, 380, 44, 470, 12)}" fill="${CH}"></path><path d="${rr(372, 170, 280, 240, 34)}" fill="${O}"></path><text x="512" y="372" text-anchor="middle" font-family="${STACK}" font-weight="900" font-size="230" fill="${TURF}">1</text>`, TURF) },
  { t: 'Crossed, like bats', v: 'Row B2, behind a shield.', row: 'B2',
    d: () => svg(`<g transform="rotate(-30 512 560)">${stick(cStick, 512, 110, 1000, { pw: 150, ph: 180, w: 34 })}</g><g transform="rotate(30 512 560)">${stick(cStick, 512, 110, 1000, { pw: 150, ph: 180, w: 34 })}</g>`, TURF) },
  { t: 'The ball at the stick', v: 'Row A2.', row: 'A2', d: () => svg(M.DRAW.measure(M.PAL.measure.default, nid('sa')), TURF) },
  { t: 'From above: the line to gain', v: 'No: a field, like Apple Sports’ icon; from above the stick is a dot.', no: true,
    d: () => svg(`${[180, 380, 580, 780].map((x) => `<path d="M${x} 90 V934" stroke="rgba(243,238,227,0.35)" stroke-width="12"></path>`).join('')}<path d="M0 90 H1024 M0 934 H1024" stroke="rgba(243,238,227,0.6)" stroke-width="16"></path><path d="M676 90 V934" stroke="${COL.yellow}" stroke-width="30"></path><circle cx="676" cy="62" r="40" fill="${O}"></circle>${football(cBall, nid('sa'), 520, 512, 300, 176, 0)}`, '#1B4A31') },
  { t: 'The box, with a 1', v: 'Row A3.', row: 'A3', d: () => svg(M.DRAW.box(M.PAL.box.default, nid('sa')), '#1C1E1D') },
  { t: 'The box, with the ▲ pointer', v: 'The old boxes had a triangle pointer. Could be the flip’s last card.', d: () => svg(M.DRAW.box({ ...M.PAL.box.default, glyph: '▲' }, nid('sa')), '#1C1E1D') },
  { t: 'Reel to stick', v: 'Row A4.', row: 'A4', d: () => svg(M.DRAW.tapeMeasure(M.PAL.tapeMeasure.default, nid('sa')), CREAM) },
  { t: 'Slate on a pole', v: 'Row A5.', row: 'A5', d: () => svg(M.DRAW.downSlate(M.PAL.downSlate.default, nid('sa')), CREAM) },
  { t: 'b1’s End Zone, with a stick', v: 'No: the ▲ still reads as a pyramid, and the stick adds little.', no: true,
    d: () => svg(`<g transform="translate(-40 0)">${M.DRAW.endzone({ ink: CH, accent: COL.yellow }, nid('sa'))}</g>${stick(cStick, 888, 300, 650, { pw: 96, ph: 116, w: 22 })}`, TURF) },
  { t: 'Two sticks, game tape between', v: 'Close to A4; the reel version says “rolling” better.', no: true,
    d: () => svg(`${stick(cStick, 196, 200, 860, { pw: 140, ph: 170 })}${stick(cStick, 828, 200, 860, { pw: 140, ph: 170 })}${strip({ strip: CH }, nid('sa'), [196, 560], [512, 610], [828, 560], 150, { step: 52, hw: 26, hh: 20, inset: 30, frames: 156, frameW: 9 })}`, TURF) },
  { t: 'The clip on the chain', v: 'True to the crew, but only a referee knows the clip.', no: true,
    d: () => svg(`${chain(cStick, [80, 560], [512, 560], [944, 560], { link: 70, th: 22 })}<path d="${rr(452, 380, 120, 330, 30)}" fill="${O}"></path><text x="512" y="602" text-anchor="middle" font-family="${STACK}" font-weight="900" font-size="150" fill="${TURF}">5</text>`, TURF) },
];

const COLORWAYS = [
  ['Night turf', TURF, M.PAL.measure.default, 'The default: football after dark.'],
  ['Slate', '#1F2824', { ...M.PAL.measure.default }, 'The Slate’s board color; less “field”.'],
  ['Paper', CREAM, M.PAL.measure.light, 'The Slate’s cream tile; stands out among dark icons.'],
  ['Orange tile', O, { ...M.PAL.measure.default, accent: '#121614', pole: '#121614', chain: 'rgba(18,22,20,0.8)', field: 'rgba(18,22,20,0.12)' }, 'Loudest, but it is Hudl’s color, football’s film app.'],
];

function sheetCell(it) {
  const tag = it.row ? `<span style="padding: 2px 8px; border-radius: 8px; background: rgba(48,209,88,0.16); color: #5EE07F; font-family: ${MONO}; font-size: 11px; font-weight: 700">ROW ${it.row}</span>` : it.no ? `<span style="padding: 2px 8px; border-radius: 8px; background: rgba(255,255,255,0.07); color: ${T.muted}; font-family: ${MONO}; font-size: 11px; font-weight: 700">SHEET ONLY</span>` : `<span style="padding: 2px 8px; border-radius: 8px; background: rgba(255,159,10,0.16); color: #FFB340; font-family: ${MONO}; font-size: 11px; font-weight: 700">OPTION</span>`;
  return `<div style="display: flex; flex-direction: column; gap: 8px; width: 222px">${it.d()}<div style="display: flex; gap: 6px; align-items: center">${tag}</div><div style="font-size: 15px; font-weight: 700; color: ${T.ink}; line-height: 1.25">${it.t}</div><div style="font-size: 13px; color: ${T.sub}; line-height: 1.35">${it.v}</div></div>`;
}
function sheetA() {
  const grid = `<div style="display: grid; grid-template-columns: repeat(5, 222px); column-gap: 22px; row-gap: 26px">${SHEET_A.map(sheetCell).join('')}</div>`;
  const cw = `<div style="margin-top: 30px">${h2('One mark, four grounds (A2)')}<div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 22px">${COLORWAYS.map(([n, bg, c, note]) => `<div style="display: flex; gap: 12px; align-items: center">${svg(M.DRAW.measure(c, nid('cw')), bg, 112)}<div><div style="font-size: 15px; font-weight: 700; color: ${T.ink}">${n}</div><div style="font-size: 13px; color: ${T.sub}; line-height: 1.35; margin-top: 2px">${note}</div></div></div>`).join('')}</div></div>`;
  return bigHead('A · THE STICKS · SHEET', 'Every way of laying out the sticks I tried', 'Fifteen layouts, drawn at one size so you can compare them. Six have rows (green: A1–A5, and the crossed sticks went to B2), one is an option for a row (orange), and the rest stay here with the reason.') + abs(24, 150, grid + cw, { w: 1222 });
}

// ---------- sheet B: silhouettes, ornaments, laces ----------
const cBadge = { board: SL, banner: O, bannerDk: COL.orangeDk, word: '#FFF8EE', ...cBall, rim: CH, dots: CH, pole: CH, accent: O };
const stockShield = () => svg(`<path d="${heater(512, 230, 600, 560, 900, 30)}" fill="${SL}" stroke="${CH}" stroke-width="22"></path>${football(cBall, nid('sb'), 512, 720, 300, 176, 0)}${banner(cBadge, 512, 470, 680, 124, 'FILM ROOM', { len: 590 })}`, BLK);
const boxBadge = () => svg(`<path d="${rr(484, 760, 56, 300, 14)}" fill="#3D423F"></path><path d="${rr(190, 190, 644, 600, 70)}" fill="${O}"></path><path d="${rr(190, 490, 644, 10, 0)}" fill="#C8410E"></path>${football({ ...cBall, ball: '#121614', stripe: null }, nid('sb'), 512, 660, 300, 176, 0)}${banner({ ...cBadge, banner: '#121614', bannerDk: '#000' }, 512, 380, 700, 124, 'FILM ROOM', { len: 600 })}`, BLK);
const pennant = () => svg(`<path d="M150 250 L900 512 L150 774 Z" fill="${O}"></path><path d="M150 250 V774" stroke="${CH}" stroke-width="40"></path><path d="M150 250 L270 292 V732 L150 774 Z" fill="${SL}"></path><text x="560" y="548" text-anchor="middle" font-family="${STACK}" font-weight="900" font-size="104" fill="#FFF8EE" textLength="420" lengthAdjust="spacingAndGlyphs">FILM ROOM</text>`, BLK);
const ticket = () => { const k = nid('tk'); return svg(`<defs><mask id="${k}" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024"><rect width="1024" height="1024" fill="white"></rect><circle cx="130" cy="512" r="64" fill="black"></circle><circle cx="894" cy="512" r="64" fill="black"></circle>${Array.from({ length: 9 }, (_, i) => `<circle cx="680" cy="${300 + i * 53}" r="12" fill="black"></circle>`).join('')}</mask></defs><path d="${rr(130, 270, 764, 484, 40)}" fill="${CH}" mask="url(#${k})"></path>${football(cBall, nid('sb'), 420, 590, 280, 166, 0)}<text x="420" y="440" text-anchor="middle" font-family="${STACK}" font-weight="900" font-size="112" fill="${SL}" textLength="400" lengthAdjust="spacingAndGlyphs">FILM ROOM</text><text x="788" y="530" text-anchor="middle" font-family="${MONO}" font-weight="800" font-size="56" fill="${O}" transform="rotate(-90 788 512)">WK 11</text>`, BLK); };
const patch = () => svg(`<path d="${roundPoly([[512, 150], [850, 330], [850, 694], [512, 874], [174, 694], [174, 330]], 50)}" fill="${SL}" stroke="${O}" stroke-width="30"></path>${football(cBall, nid('sb'), 512, 690, 300, 176, 0)}${banner(cBadge, 512, 470, 700, 124, 'FILM ROOM', { len: 600 })}${sprocketRow(CH, 512, 300, 3, 54, 40, 34)}`, BLK);

const SHEET_B = [
  { t: 'The stock shield', v: 'No: what 7 of the top 28 fantasy icons already are.', no: true, d: stockShield },
  { t: 'Slate crest', v: 'Row B1.', row: 'B1', d: () => svg(M.DRAW.slateCrest(M.PAL.slateCrest.default, nid('sb')), CREAM) },
  { t: 'Shield on crossed sticks', v: 'Row B2.', row: 'B2', d: () => svg(M.DRAW.crossed(M.PAL.crossed.default, nid('sb')), '#1F2824') },
  { t: 'Breakout shield', v: 'Row B3.', row: 'B3', d: () => svg(M.DRAW.highlight(M.PAL.highlight.default, nid('sb')), BLK) },
  { t: 'Film roundel', v: 'Row B4.', row: 'B4', d: () => svg(M.DRAW.reel(M.PAL.reel.default, nid('sb')), BLK) },
  { t: 'TV set', v: 'Row B5.', row: 'B5', d: () => svg(M.DRAW.set(M.PAL.set.default, nid('sb')), TURF) },
  { t: 'The down box as a badge', v: 'A sign, not a crest: loses the badge feel you liked. A3 does the box better.', no: true, d: boxBadge },
  { t: 'Pennant', v: 'College, not fantasy; the name runs out of room.', no: true, d: pennant },
  { t: 'Game ticket', v: 'Reads as an events or tickets app.', no: true, d: ticket },
  { t: 'Jersey patch', v: 'Fine, but a hexagon is generic; could be the merch version of B2.', d: patch },
];
const ORN = [
  ['Three stars', (c) => [0, 1, 2].map((i) => { const cx = 352 + i * 160, cy = i === 1 ? 470 : 512, r = i === 1 ? 120 : 92; const pts = []; for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + j * Math.PI / 5, rr2 = j % 2 ? r * 0.42 : r; pts.push([cx + Math.cos(a) * rr2, cy + Math.sin(a) * rr2]); } return `<path d="${roundPoly(pts, 6)}" fill="${c}"></path>`; }).join(''), 'Stock; ESPN Fantasy has two.'],
  ['Three ▲', (c) => [0, 1, 2].map((i) => `<path d="${roundPoly([[352 + i * 160, i === 1 ? 330 : 380], [352 + i * 160 + 84, 600], [352 + i * 160 - 84, 600]], 14)}" fill="${c}"></path>`).join(''), 'The app’s call mark; can read as a crown.'],
  ['Three sprockets', (c) => sprocketRow(c, 512, 512, 3, 150, 112, 70), 'Film; quiet. Used on B2.'],
  ['Clapper stripes', (c) => `<path d="${rr(150, 420, 724, 184, 30)}" fill="${c}"></path>${Array.from({ length: 6 }, (_, i) => `<path d="M${180 + i * 124} 604 L${250 + i * 124} 420 L${310 + i * 124} 420 L${240 + i * 124} 604 Z" fill="${BLK}"></path>`).join('')}`, 'The slate; used on B1.'],
];
const LACES = [
  ['Laces', football(cBall, nid('lc'), 512, 512, 760, 450, 0, { laces: 'plain' }), 'Reads as a ball at any size.'],
  ['Film laces', football({ ...cBall, ball: CH, lace: SL, stripe: null }, nid('lc'), 512, 512, 760, 450, 0, { laces: 'sprocket', stripes: false }), 'The seam is a strip of film (B1). Up close only.'],
];
function sheetB() {
  const grid = `<div style="display: grid; grid-template-columns: repeat(5, 222px); column-gap: 22px; row-gap: 26px">${SHEET_B.map(sheetCell).join('')}</div>`;
  const orn = `<div style="margin-top: 30px; display: grid; grid-template-columns: 1fr 1fr; gap: 30px"><div>${h2('What sits on top')}<div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px">${ORN.map(([n, d, note]) => `<div>${svg(d(CH), BLK, 120)}<div style="font-size: 14px; font-weight: 700; color: ${T.ink}; margin-top: 6px">${n}</div><div style="font-size: 12.5px; color: ${T.sub}; line-height: 1.3">${note}</div></div>`).join('')}</div></div>
<div>${h2('What the ball wears')}<div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px">${LACES.map(([n, d, note]) => `<div style="display: flex; gap: 12px; align-items: center">${svg(d, BLK, 120)}<div><div style="font-size: 14px; font-weight: 700; color: ${T.ink}">${n}</div><div style="font-size: 12.5px; color: ${T.sub}; line-height: 1.3; margin-top: 2px">${note}</div></div></div>`).join('')}</div>${p('The ball is drawn the same way everywhere on this page: two arcs tip to tip, so it stays a football and not a lemon at 20 pt.', { size: 13, style: 'margin-top: 12px' })}</div></div>`;
  return bigHead('B · THE BADGE · SHEET', 'Every silhouette I tried for the badge', 'The layout stays the same (a silhouette, a banner with the name, the ball); the outline changes. Five became rows; the patch is an option; the rest stay here with the reason.') + abs(24, 150, grid + orn, { w: 1222 });
}

// ---------- lineup: every iteration at icon sizes ----------
function lineup() {
  const row = (d) => `<div style="display: grid; grid-template-columns: 210px 120px 1fr 260px; gap: 18px; align-items: center; padding: 12px 0; border-top: 1px solid ${T.line}">
<div><div style="font-family: ${MONO}; font-size: 12px; font-weight: 700; color: ${T.muted}">${d.id}</div><div style="font-size: 17px; font-weight: 700; color: ${T.ink}; margin-top: 2px">${d.name}</div><div style="font-size: 13px; color: ${T.sub}; margin-top: 2px">${d.idea}</div></div>
${M.icon(d.key, 'default', 112)}
<div style="display: flex; align-items: flex-end; gap: 22px; padding: 14px 18px; border-radius: 16px; background: ${WALL.dark}">${[60, 40, 29, 20].map((s) => `<div style="display: flex; flex-direction: column; align-items: center; gap: 5px">${M.icon(d.key, 'default', s)}<span style="font-size: 11px; color: #F2F2F0">${s}</span></div>`).join('')}<div style="width: 1px; height: 54px; background: rgba(255,255,255,0.15)"></div>${M.icon(d.key, 'tintedDark', 60)}${M.icon(d.key, 'clearDark', 60)}</div>
<div style="display: flex; align-items: flex-end; gap: 16px; padding: 14px 18px; border-radius: 16px; background: ${WALL.light}">${[60, 29, 20].map((s) => M.icon(d.key, 'default', s)).join('')}${M.icon(d.key, 'tintedLight', 60)}</div></div>`;
  const home = (keys, label) => `<div>${mono(label, { size: 10.5 })}<div style="margin-top: 7px; border-radius: 20px; background: ${WALL.dark}; padding: 16px 20px 12px; display: grid; grid-template-columns: repeat(6, 1fr); row-gap: 14px; justify-items: center">${keys.map(([k, n]) => appCell(k ? M.icon(k, 'default', 60) : neighbor(n), k ? 'Film Room' : n)).join('')}</div></div>`;
  const A = R2.ROWS.filter((d) => d.avenue === 'A'), B = R2.ROWS.filter((d) => d.avenue === 'B');
  const homes = `<div style="margin-top: 24px; display: grid; grid-template-columns: 1fr 1fr; gap: 18px">${home([['', 'Scores'], [A[0].key], [A[1].key], ['', 'Ledger'], [A[2].key], ['', 'Radio'], [A[3].key], ['', 'Atlas'], [A[4].key], ['', 'Daily'], ['', 'Pace'], ['', 'Stack']], 'Home Screen · the sticks among made-up apps')}${home([['', 'Scores'], [B[0].key], [B[1].key], ['', 'Ledger'], [B[2].key], ['', 'Radio'], [B[3].key], ['', 'Atlas'], [B[4].key], ['', 'Daily'], ['', 'Pace'], ['', 'Stack']], 'Home Screen · the badges among made-up apps')}</div>`;
  return bigHead('B2 · LINEUP', 'All ten, side by side, at the sizes iOS uses', 'Left to right: 112 pt; Home 60, Spotlight 40, Settings 29, notification 20, then tinted and clear (dark); then on a light wallpaper. This is the board to pick from: what survives 29 and 20 pt is what people will see most.') +
    abs(24, 150, `${mono('A · the sticks', { size: 11, color: T.ink })}${A.map(row).join('')}<div style="height: 20px"></div>${mono('B · the badge', { size: 11, color: T.ink })}${B.map(row).join('')}${homes}`, { w: 1222 });
}

// ---------- closing ----------
const RANK = [
  ['A2', 'The Measure', 'Football at every size, a close-call story that is literally what the engine does, and a color (brown, orange) no neighbor has. The strongest app icon on the page.'],
  ['B1', 'Slate Crest', 'Your two likes in one badge. The best primary logo: hats, stickers, the splash, the store’s screenshots.'],
  ['A4', 'The Tape', 'The most film room: your rolling tape. Holds at 29 pt; the reel is the only cliché in it.'],
  ['B3', 'Highlight', 'The most energy and the most “sports logo”. Strong for merch and social; busier as an icon.'],
  ['A5', 'The Down Slate', 'Fun and clearly football; the words in it limit it below 40 pt.'],
  ['B2', 'Crossed Sticks', 'The classic crest; the sticks can read as paddles.'],
  ['A3', 'The Box', 'The boldest shape and the best motion (the flip), but a 1 on a sign needs context.'],
  ['A1', 'The Chains', 'Fixed from the U, but still thinner than A2 and A4.'],
  ['B5', 'The Set', 'Friendly and readable, but it says “TV” before “football”.'],
  ['B4', 'The Reel', 'Reads as a poker chip or a gear.'],
];
function pick() {
  const list = RANK.map(([id, n, why], i) => `<div style="display: grid; grid-template-columns: 34px 72px 1fr; gap: 14px; align-items: center; padding: 9px 0; border-top: 1px solid ${T.line}"><div style="font-size: 22px; font-weight: 800; color: ${i < 2 ? T.ink : T.muted}">${i + 1}</div>${M.icon(R2.ROWS.find((r) => r.id === id).key, 'default', 64)}<div><div style="font-size: 16px; font-weight: 700; color: ${T.ink}">${id} · ${n}</div><div style="font-size: 14px; color: ${T.sub}; line-height: 1.35; margin-top: 2px">${why}</div></div></div>`).join('');
  const sys = card(`${h2('What I’d build: a crest and an icon, one family')}
${p('Sports brands carry two marks: a full crest for places with room (hats, stickers, a splash screen, store art) and a simple mark where there isn’t (the app icon, a notification). ESPN Fantasy uses one shield for both, and its name fits because it is four letters. Ours is nine.')}
<div style="display: flex; gap: 22px; align-items: center; margin: 16px 0 6px"><div style="display: flex; flex-direction: column; align-items: center; gap: 6px">${R2.markFor('slateCrest', 'dark', 200)}${mono('Primary · B1', { size: 10 })}</div><div style="display: flex; flex-direction: column; align-items: center; gap: 6px">${M.icon('measure', 'default', 120)}${mono('App icon · A2', { size: 10 })}</div><div style="display: flex; flex-direction: column; gap: 14px">${R2.tenYards('dark', 30, { ball: true })}${mono('Wordmark: the name is the ten yards', { size: 10 })}</div></div>
${li('Shared: chain orange, chalk, slate, the same ball, the same type (Big Shoulders 900).')}
${li('Swap either half: A4 for the icon if you want more film, B3 for the crest if you want more noise.')}
${li('If you’d rather have one mark for everything (like ESPN), B1 without the name is the icon, and A2 becomes the launch animation: the ball creeps to the stick, the chain snaps tight.')}`);
  const ask = card(`${h2('To decide')}
${li('1. Which avenue: the sticks, the badge, or one of each (my pick: B1 crest + A2 icon)?')}
${li('2. Within it, which iteration, or which two to merge?')}
${li('3. On top of the badge: stars, ▲, or sprockets?')}
${li('4. Ground: night turf, slate, or paper? (sheet A, bottom row)')}
${p('Once you pick, I redraw it properly: real lettering instead of fonts, the 1024 px icon file for Icon Composer, and the launch animation.', { size: 13.5, style: 'margin-top: 10px' })}`);
  return bigHead('B2 · RECOMMENDATION', 'A2 as the app icon, B1 as the crest', 'My ranking of all ten, judged mostly on what survives 29 and 20 pt and on whether it says football before film.') +
    abs(24, 150, `<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 22px"><div>${list}</div><div style="display: flex; flex-direction: column; gap: 16px">${sys}${ask}</div></div>`, { w: 1222 });
}

module.exports = { BW, intro, sheetA, sheetB, lineup, pick, RANK };
