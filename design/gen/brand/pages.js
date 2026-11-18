// Brand page b1: the research board (first) and the recommendation board (last).
const M = require('./marks');
const K = require('./kit');
const R = require('./rows');
const { T, MONO, mono, board, abs, p, sec, WALL, WM } = K;
const { f, freehand, cubic, roundPoly, rr } = M;

const BW = 1270;
const CH = '#EDEDE4', CHS = 'rgba(237,237,228,0.55)', GRAY = 'rgba(237,237,228,0.75)';
const bigHead = (label, title, sub) => abs(24, 22, `${mono(label, { color: T.ink, size: 12 })}<div style="margin-top: 8px; font-size: 30px; line-height: 1.15; font-weight: 800; letter-spacing: -0.3px">${title}</div>${sub ? p(sub, { size: 16, style: 'margin-top: 8px; max-width: 1100px' }) : ''}`, { w: 1220 });
const h2 = (t) => `<div style="font-size: 19px; font-weight: 700; color: ${T.ink}; margin-bottom: 8px">${t}</div>`;
const li = (t, o = {}) => `<div style="display: flex; gap: 9px; font-size: ${o.size || 14.5}px; line-height: 1.38; color: ${T.sub}; margin-top: ${o.mt ?? 6}px"><span style="color: ${o.dot || T.muted}; flex-shrink: 0">${o.bullet || '•'}</span><span>${t}</span></div>`;

// ---------- the rejected round 13 icons, redrawn small so the page can point at them ----------
function r13(kind, s = 64) {
  const tile = `<rect width="120" height="120" rx="27" fill="#141416"></rect>`;
  const pieces = {
    A: `<ellipse cx="60" cy="62" rx="36" ry="29" fill="none" stroke="#FFF" stroke-width="7"></ellipse><path d="M60 51 L71 69 L49 69 Z" fill="${T.green}"></path>`,
    B: `<path d="M26 72 L44 92 M44 72 L26 92" stroke="#EDEDE4" stroke-width="6" stroke-linecap="round"></path><circle cx="84" cy="36" r="12" fill="none" stroke="#EDEDE4" stroke-width="6"></circle><path d="M44 64 Q52 38 68 40" fill="none" stroke="${T.green}" stroke-width="6" stroke-linecap="round"></path>`,
    C: `${[0, 1, 2, 3, 4].map((i) => `<rect x="${14 + i * 20}" y="14" width="12" height="9" rx="2.5" fill="#F2F2F0" opacity="0.85"></rect><rect x="${14 + i * 20}" y="97" width="12" height="9" rx="2.5" fill="#F2F2F0" opacity="0.85"></rect>`).join('')}<rect x="14" y="31" width="92" height="58" rx="8" fill="rgba(255,255,255,0.12)"></rect><path d="M60 42 L80 76 L40 76 Z" fill="${T.green}"></path>`,
  };
  return `<svg role="img" aria-label="Round 13 icon ${kind} (redrawn)" width="${s}" height="${s}" viewBox="0 0 120 120">${tile}${pieces[kind]}</svg>`;
}

// ---------- generic category sketches (not anyone's mark) ----------
const CAT = {
  shield: `<path d="M30 8 L52 14 V32 Q52 48 30 56 Q8 48 8 32 V14 Z" fill="none" stroke="${GRAY}" stroke-width="3"></path>`,
  crown: `<path d="M8 46 L12 18 L22 32 L30 12 L38 32 L48 18 L52 46 Z" fill="none" stroke="${GRAY}" stroke-width="3" stroke-linejoin="round"></path>`,
  trophy: `<path d="M18 10 H42 V26 Q42 38 30 40 Q18 38 18 26 Z M18 16 H10 Q10 28 19 30 M42 16 H50 Q50 28 41 30 M30 40 V48 M20 52 H40" fill="none" stroke="${GRAY}" stroke-width="3" stroke-linejoin="round"></path>`,
  ball: `<path d="M8 40 Q30 4 52 20 Q30 56 8 40 Z" fill="none" stroke="${GRAY}" stroke-width="3"></path><path d="M24 34 L38 24 M28 26 L31 31 M33 23 L36 28 M23 30 L26 35" stroke="${GRAY}" stroke-width="2.4"></path>`,
  letter: `<rect x="8" y="8" width="44" height="44" rx="10" fill="none" stroke="${GRAY}" stroke-width="3"></rect><text x="30" y="42" text-anchor="middle" font-family="'Barlow Condensed', sans-serif" font-weight="800" font-size="34" fill="${GRAY}">Aa</text>`,
  mascot: `<circle cx="30" cy="30" r="21" fill="none" stroke="${GRAY}" stroke-width="3"></circle><circle cx="23" cy="26" r="3" fill="${GRAY}"></circle><circle cx="37" cy="26" r="3" fill="${GRAY}"></circle><path d="M21 37 Q30 44 39 37" fill="none" stroke="${GRAY}" stroke-width="3" stroke-linecap="round"></path>`,
  swoosh: `<path d="M8 42 Q30 46 52 12 Q38 36 14 34" fill="none" stroke="${GRAY}" stroke-width="3" stroke-linejoin="round"></path>`,
  words: `<rect x="8" y="8" width="44" height="44" rx="10" fill="none" stroke="${GRAY}" stroke-width="3"></rect><path d="M14 38 H46" stroke="${GRAY}" stroke-width="7"></path><text x="30" y="30" text-anchor="middle" font-family="${MONO}" font-weight="800" font-size="10" fill="${GRAY}">WORD</text>`,
};
const strike = `<path d="M6 54 L54 6" stroke="rgba(255,84,104,0.85)" stroke-width="3" stroke-linecap="round"></path>`;

// ---------- vocabulary sketches ----------
const VOC = [
  ['Tape · sprockets', `<rect x="4" y="12" width="72" height="26" rx="2" fill="${CH}"></rect>${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${8 + i * 12}" y="15" width="6" height="4" fill="#141416"></rect><rect x="${8 + i * 12}" y="31" width="6" height="4" fill="#141416"></rect>`).join('')}`, 3],
  ['Slate', `<rect x="10" y="20" width="60" height="26" rx="3" fill="#2E3A35" stroke="${CHS}"></rect><g transform="rotate(-10 10 20)"><rect x="10" y="10" width="60" height="9" fill="${CH}"></rect>${[0, 1, 2, 3].map((i) => `<path d="M${14 + i * 15} 19 L${20 + i * 15} 10 L${26 + i * 15} 10 L${20 + i * 15} 19 Z" fill="#2E3A35"></path>`).join('')}</g>`, 7],
  ['Timecode', `<text x="40" y="32" text-anchor="middle" font-family="${MONO}" font-weight="700" font-size="12" fill="${CH}">00:12:08:14</text>`, 0],
  ['Reel', `<circle cx="40" cy="25" r="20" fill="none" stroke="${CH}" stroke-width="3"></circle>${[0, 1, 2].map((i) => { const a = i * 2.094 - 1.57; return `<circle cx="${40 + Math.cos(a) * 10}" cy="${25 + Math.sin(a) * 10}" r="5" fill="${CH}"></circle>`; }).join('')}`, 0],
  ['X’s and O’s', `<path d="M14 18 L26 32 M26 18 L14 32" stroke="${CH}" stroke-width="3" stroke-linecap="round"></path><circle cx="54" cy="25" r="8" fill="none" stroke="${CH}" stroke-width="3"></circle>`, 0],
  ['Telestrator', `<path d="${freehand(Array.from({ length: 24 }, (_, i) => { const t = -1.2 + i / 23 * 5.6; return [32 + Math.cos(t) * 12, 30 + Math.sin(t) * 9, 0.5]; }).concat(cubic([44, 34], [56, 40], [66, 30], [68, 10], 10).slice(1)), { size: 3.6, thinning: 0.2 })}" fill="#FFFFFF"></path>`, 5],
  ['End-zone view', `<path d="M8 46 L40 6 L72 46 Z M18 34 H62 M26 24 H54" fill="none" stroke="${CH}" stroke-width="2.4"></path><path d="M22 29 H58" stroke="${T.green}" stroke-width="3"></path>`, 1],
  ['Hash marks', `${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M${10 + i * 12} 16 V24 M${10 + i * 12} 30 V38" stroke="${CH}" stroke-width="3"></path>`).join('')}`, 0],
  ['Ticker ▲▼', `<text x="40" y="32" text-anchor="middle" font-family="${MONO}" font-weight="700" font-size="13" fill="${CH}"><tspan fill="${T.green}">▲1.8</tspan> <tspan fill="#FF5468">▼0.6</tspan></text>`, 3],
  ['Split-flap', `<rect x="20" y="8" width="40" height="36" rx="4" fill="#1C1D20" stroke="${CHS}"></rect><rect x="20" y="25" width="40" height="2" fill="#000"></rect><path d="M40 13 L50 36 H30 Z" fill="${CH}"></path>`, 2],
  ['Receipt · stamp', `<path d="M16 6 H64 V40 L58 44 L52 40 L46 44 L40 40 L34 44 L28 40 L22 44 L16 40 Z" fill="${CH}"></path><path d="M24 16 H56 M24 24 H48" stroke="#141416" stroke-width="2.4"></path>`, 0],
  ['Tally', `${[0, 1, 2, 3].map((i) => `<path d="M${26 + i * 8} 10 V40" stroke="${CH}" stroke-width="3" stroke-linecap="round"></path>`).join('')}<path d="M20 34 L58 16" stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round"></path>`, 6],
  ['Light bank', `<rect x="18" y="6" width="44" height="28" rx="5" fill="#2B3245"></rect>${[0, 1, 2, 3].map((i) => [0, 1].map((j) => `<circle cx="${26 + i * 9.5}" cy="${14 + j * 12}" r="3.4" fill="${i < 3 ? '#FFF0C8' : '#4A5368'}"></circle>`).join('')).join('')}<path d="M40 34 V48" stroke="#2B3245" stroke-width="4"></path>`, 4],
  ['Line to gain', `<path d="M4 38 L22 12 H58 L76 38 Z" fill="#23402F"></path><path d="M10 28 H70" stroke="#F5D547" stroke-width="3.2"></path>`, 1],
];

// ---------- the field: what the other apps' icons are (my reading of their App Store art, Nov 17) ----------
const FIELD = [
  ['ESPN Fantasy', 'E in a shield', '#1C2FCF', 'holds'],
  ['Sleeper', 'mascot, seasonal costumes', '#3A2C3F', 'detail goes to mush'],
  ['Yahoo Fantasy', 'trophy + “yahoo!”', '#7B3FF2', 'word too small'],
  ['FantasyPros', '“fp” in a ring', '#0E1E3D', 'holds'],
  ['Underdog', 'dog head with shades', '#FFE600', 'holds, loud'],
  ['PrizePicks', 'P with a swoosh', '#7A1CFF', 'holds'],
  ['DraftKings Fantasy', 'crown + D + “FANTASY”', '#0B0B0B', 'word too small'],
  ['FanDuel Fantasy', 'shield F + “FANTASY”', '#1677FF', 'word too small'],
  ['theScore', 'italic S, yellow rule', '#1736C9', 'holds'],
  ['Apple Sports', 'pitch lines from above', '#1F8A2F', 'holds'],
  ['The Athletic', 'inline serif A', '#0B0B0B', 'holds'],
  ['Hudl', 'abstract white shapes', '#FF6A13', 'holds as color'],
  ['NFL', 'the league shield', '#0B2A5B', 'busy small'],
  ['Robinhood', 'feather (an up-arrow inside)', '#C8F731', 'holds'],
  ['Public', 'two dots', '#FFFFFF', 'holds'],
  ['Bloomberg', 'B', '#FFFFFF', 'holds'],
  ['Flighty', 'plane with motion lines', '#2A2B2E', 'holds'],
  ['Halide', 'lens ring', '#B9B3AA', 'holds'],
  ['Things', 'checkbox', '#2F7BF6', 'holds'],
  ['CARROT Weather', 'robot cloud face', '#6A1FD1', 'holds'],
];
const COUNTS = [['Blue or navy tile', 11], ['Words in the icon', 12], ['Letter or monogram', 10], ['Shield or badge', 7], ['Black tile', 6], ['Mascot or character', 5], ['A ball', 5], ['Crown or trophy', 3], ['▲, field in perspective, chalk, paper, flap board, film', 0]];

const SOURCES = [
  ['Apple HIG, App icons (change log Oct 28, 2026)', 'https://developer.apple.com/design/human-interface-guidelines/app-icons'],
  ['Icon survey: Apple iTunes Search API, “fantasy football”, US, top 28, Nov 17', 'https://itunes.apple.com/search?term=fantasy+football&entity=software&country=us'],
  ['App Store pages (append the id): ESPN Fantasy 555376968 · Sleeper 987367543 · Yahoo Fantasy 328415391 · FantasyPros 1141119371 · Underdog 1514665962 · PrizePicks 1437843273 · DraftKings Fantasy 710535379 · FanDuel Fantasy 599664106 · theScore 285692706 · Apple Sports 6446788829 · The Athletic 1135216317 · Hudl 412223222 · NFL 389781154 · Robinhood 938003185 · Public 1204112719 · Bloomberg 281941097 · Flighty 1358823008 · Halide 885697368 · Things 3 904237743 · CARROT 961390574', 'https://apps.apple.com/us/app/id555376968'],
  ['The Film Room: Football IQ', 'https://apps.apple.com/us/app/the-film-room-football-iq/id6765998672'],
  ['Catapult Film Room', 'https://apps.apple.com/us/app/catapult-film-room/id6828101667'],
  ['FilmRoom by StrideSports', 'https://apps.apple.com/us/app/filmroom-by-stridesports/id6829794832'],
  ['ClipCoach - Film Room', 'https://apps.apple.com/us/app/clipcoach-film-room/id6771147240'],
  ['Friday Night Film Room', 'https://apps.apple.com/us/app/friday-night-film-room/id6759581937'],
  ['Pickleball Film Room', 'https://apps.apple.com/us/app/pickleball-film-room/id6741436896'],
  ['FilmRoom (Entertainment)', 'https://apps.apple.com/us/app/filmroom/id1645686976'],
  ['ESPN Coaches Film Room, CFP MegaCast 2026', 'https://espnpressroom.com/press-release/espn-showcases-signature-megacast-presentation-as-hurricanes-and-hoosiers-headline-at-hard-rock-stadium-for-2026-college-football-playoff-national-championship-presented-by-att/'],
  ['Yahoo Fantasy Forecast, “Fantasy Film Room”', 'https://ca.sports.yahoo.com/news/fantasy-film-room-can-we-trust-these-10-key-fantasy-players-down-the-stretch--yahoo-fantasy-forecast-050050590.html'],
  ['FantasyPros podcast, “The Film Room” episodes', 'https://chartable.com/podcasts/fantasypros-fantasy-football-podcast/episodes/167734150-draft-or-dodge-these-24-rookies-w-brett-kollmann-why-you-must-draft-ladd-mcconkey-everywhere-ep-1257'],
  ['USPTO FILM ROOM, serial 90562515 (via Justia)', 'https://trademark.justia.com/905/62/film-90562515.html'],
  ['USPTO THE FILMROOM PROJECT, 86602356 (abandoned)', 'https://trademark.justia.com/866/02/the-filmroom-86602356.html'],
  ['Sleeper: why it redrew its logo (May 31, 2024)', 'https://sleeper.com/blog/introducing-our-new-logo-a-fresh-look-for-sleeper'],
  ['Robinhood visual identity (Oct 10, 2024)', 'https://robinhood.com/us/en/newsroom/a-new-visual-identity'],
  ['ESPN Fantasy 2025 redesign', 'https://espnpressroom.com/us/press-releases/2025/08/espn-fantasy-football-30th-anniversary-new-design-new-features-all-new-fantasy-app-for-2025/'],
  ['Lux (Halide) on its iOS 26 icon', 'https://lux.camera/rewrites-and-rollouts'],
  ['MacStories, iOS 26 icon modes', 'https://www.macstories.net/stories/ios-and-ipados-26-the-macstories-review/4'],
  ['TechRadar on clear icons', 'https://www.techradar.com/phones/iphone/im-a-huge-ios-26-fan-but-liquid-glass-has-totally-ruined-one-of-the-iphones-most-important-features'],
  ['NFL: All-22 film compiles sideline and end-zone angles', 'https://edge-operations.nfl.com/rules-officiating/officiating/performance-evaluation'],
  ['Telestrator (Madden)', 'https://en.wikipedia.org/wiki/Telestrator'],
  ['1st & Ten line (Sportvision, 1998)', 'https://en.wikipedia.org/wiki/1st_%26_Ten_(graphics_system)'],
  ['Split-flap display', 'https://en.wikipedia.org/wiki/Split-flap_display'],
  ['Clapperboard (slates are chalked)', 'https://en.wikipedia.org/wiki/Clapperboard'],
  ['Fonts: Google Fonts, SIL Open Font License (Permanent Marker: Apache 2.0)', 'https://fonts.google.com'],
];

function research() {
  const CW = 586;
  const blk = (inner) => `<div>${inner}</div>`;
  // left: why round 13 missed
  const why = blk(`${h2('Why round 13’s icons missed')}<div style="display: flex; gap: 14px; align-items: center">${['A', 'B', 'C'].map((k) => `<div style="display: flex; flex-direction: column; align-items: center; gap: 4px">${r13(k, 64)}<span style="font-family: ${MONO}; font-size: 10.5px; color: ${T.muted}">${k}</span></div>`).join('')}<div style="flex: 1">${p('Marker loop, chalk play, clip frame (round 13 row 1). Redrawn small.', { size: 13.5, color: T.muted })}</div></div>
${li('<b style="color: #F2F2F0">Thin lines on near-black.</b> Apple’s guide says to avoid very thin lines, and the system gives the glass treatment only to “large, simple shapes”, not thin lines. At 29 pt, A and B were faint scribbles.')}
${li('<b style="color: #F2F2F0">Generic pictures.</b> A ring around a triangle is a record or play button; a film frame with a triangle is a video player (FilmRoom by StrideSports uses a play triangle; Friday Night Film Room, a projector). X, O and an arrow look like tic-tac-toe when small.')}
${li('<b style="color: #F2F2F0">No color of its own.</b> Black tile, white, green ▲. Black is crowded (6 of the top 28 fantasy apps), and it sinks into a dark Home Screen.')}
${li('<b style="color: #F2F2F0">Symbols, not a brand.</b> No name, no type, nothing that carries into motion, the app or the store. The placeholder “FR” tile (round 14) is a monogram, which is the most crowded kind of mark (below).')}
${li('<b style="color: #F2F2F0">Hand-drawn without control.</b> At icon size a wobble reads as sloppy, not as chalk.')}
<div style="margin-top: 12px; padding: 12px 14px; border-radius: 14px; background: ${T.panel}; font-size: 14.5px; line-height: 1.4; color: ${T.ink}">So every row on this page has: big filled shapes, a tile color of its own, a wordmark, and one idea that also works as motion and inside the app.</div>`);
  // right: overused + counts
  const cats = [['shield', 'Shields, badges'], ['crown', 'Crowns'], ['trophy', 'Trophies'], ['ball', 'A ball'], ['letter', 'Letter tiles'], ['mascot', 'Mascots'], ['swoosh', 'Swooshes'], ['words', 'Words']];
  const over = blk(`${h2('What’s overused')}<div style="display: grid; grid-template-columns: repeat(8, 1fr); gap: 6px">${cats.map(([k, l]) => `<div style="display: flex; flex-direction: column; align-items: center; gap: 4px"><svg aria-hidden="true" width="54" height="54" viewBox="0 0 60 60">${CAT[k]}${strike}</svg><span style="font-size: 11.5px; color: ${T.sub}; text-align: center; line-height: 1.2">${l}</span></div>`).join('')}</div>
<div style="margin-top: 14px">${mono('Top 28 App Store results for “fantasy football” (US, Nov 17) · my count, kinds overlap', { size: 10 })}</div>
<div style="margin-top: 8px; display: grid; grid-template-columns: 250px 1fr 28px; row-gap: 6px; column-gap: 10px; align-items: center">${COUNTS.map(([l, n]) => `<span style="font-size: 13.5px; color: ${n ? T.sub : T.ink}; ${n ? '' : 'font-weight: 700'}">${l}</span><span style="height: 12px; border-radius: 6px; background: ${n ? 'rgba(255,255,255,0.22)' : 'transparent'}; width: ${(n / 28) * 100}%; ${n ? '' : `border: 1.5px dashed ${T.green}; width: 100%; box-sizing: border-box`}"></span><span style="font-family: ${MONO}; font-size: 12.5px; color: ${n ? T.sub : T.green}; font-weight: 700">${n}</span>`).join('')}</div>
${p('The empty row is the open lane: nothing in the survey draws the broadcast view, chalk, paper, a flap board or film.', { size: 13.5, color: T.muted, style: 'margin-top: 8px' })}`);
  // left: the field table
  const table = blk(`${h2('The apps you named, and how their icons hold up')}<div style="display: grid; grid-template-columns: 128px 1fr 26px 128px; column-gap: 10px; row-gap: 5px; align-items: center">${['App', 'The mark', '', 'At 29 pt (my read)'].map((t) => mono(t, { size: 10 })).join('')}${FIELD.map(([a, m, c, s]) => `<span style="font-size: 13.5px; color: ${T.ink}; font-weight: 600">${a}</span><span style="font-size: 13.5px; color: ${T.sub}">${m}</span><span style="width: 22px; height: 22px; border-radius: 6px; background: ${c}; border: 1px solid rgba(255,255,255,0.18)"></span><span style="font-size: 13px; color: ${s === 'holds' ? T.muted : T.sub}">${s}</span>`).join('')}</div>
${p('Read from each app’s App Store icon on Nov 17 (swatches approximate). Tinted and clear modes were not tested for other apps. NFL+ and NFL Pro live inside the NFL app, so its icon stands for them. Apple’s Stocks app was left out (no store listing).', { size: 12.5, color: T.muted, style: 'margin-top: 8px' })}
${p('What holds: one bold shape and one color (Robinhood, Things, Apple Sports, theScore). What fails: words and detail (Yahoo, DraftKings, FanDuel and Sleeper at 29 pt). Sleeper redrew its logo in 2024 because the old one “looked off” in any new color or context.', { size: 14, style: 'margin-top: 8px' })}`);
  // right: color lanes + vocabulary
  const lanes = [['Crowded', [['#1C2FCF', 'blue'], ['#0E1E3D', 'navy'], ['#0B0B0B', 'black'], ['#7A1CFF', 'violet'], ['#C8F731', 'lime'], ['#FFE600', 'yellow']]], ['Open', [['#22332D', 'night slate'], ['#3A4842', 'chalkboard'], ['#F3EEE3', 'paper'], ['#34322F', 'warm graphite'], ['#14504F', 'teal'], ['#211A14', 'film brown']]]];
  const color = blk(`${h2('Color lanes')}${lanes.map(([l, cs]) => `<div style="display: flex; gap: 10px; align-items: center; margin-top: 8px"><span style="width: 72px; font-family: ${MONO}; font-size: 11px; font-weight: 700; color: ${l === 'Open' ? T.green : T.muted}; text-transform: uppercase; letter-spacing: 0.08em">${l}</span>${cs.map(([c, n]) => `<div style="display: flex; flex-direction: column; align-items: center; gap: 3px; width: 76px"><span style="width: 44px; height: 44px; border-radius: 11px; background: ${c}; border: 1px solid rgba(255,255,255,0.18)"></span><span style="font-size: 11.5px; color: ${T.sub}">${n}</span></div>`).join('')}</div>`).join('')}
${p('Film Room’s own colors stay what DESIGN.md decided: near-black, chalk, white marker, and green/red/orange only as signals. A logo color should not compete with those, and violet is already used for “you” in the app.', { size: 13.5, color: T.muted, style: 'margin-top: 10px' })}`);
  const voc = blk(`${h2('Words and objects that could carry a mark')}<div style="display: grid; grid-template-columns: repeat(7, 1fr); gap: 8px">${VOC.map(([l, s, row]) => `<div style="display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 8px 2px 6px; border-radius: 12px; background: ${row ? 'rgba(48,209,88,0.10)' : T.panel}; border: 1px solid ${row ? 'rgba(48,209,88,0.35)' : 'transparent'}"><svg aria-hidden="true" width="72" height="46" viewBox="0 0 80 50">${s}</svg><span style="font-size: 11.5px; color: ${T.sub}; text-align: center; line-height: 1.2">${l}</span>${row ? `<span style="font-family: ${MONO}; font-size: 10px; color: ${T.green}; font-weight: 700">ROW ${row}</span>` : ''}</div>`).join('')}</div>
${p('Green outline = became a row. “Tape” in football is game film, in markets the ticker, and a receipt is tape too. A slate is a board you chalk. The first-down line came to TV in 1998 (Sportvision, on ESPN).', { size: 13.5, color: T.muted, style: 'margin-top: 8px' })}`);
  const name = blk(`${h2('Name check: “Film Room” is shared')}
${li('<b style="color: #F2F2F0">On the App Store (US, Nov 17):</b> The Film Room: Football IQ (NFL trivia and picks, out May 2026; its listing claims NFL Alumni Association and USA Football backing; the icon is a photo with script lettering); Catapult Film Room (Catapult Sports, out Nov 9, 2026); FilmRoom by StrideSports (Nov 10, 2026); ClipCoach - Film Room; Friday Night Film Room; Pickleball Film Room; FilmRoom (an entertainment app, 2022).')}
${li('<b style="color: #F2F2F0">In sports media:</b> ESPN’s “Coaches Film Room” on the College Football Playoff MegaCast (back for the Jan 2026 title game); Yahoo’s “Fantasy Film Room” segment with Matt Harmon and Nate Tice (since 2024); FantasyPros podcast episodes called “The Film Room”.')}
${li('<b style="color: #F2F2F0">Trademarks (via Justia, not checked live):</b> FILM ROOM, serial 90562515, class 41 (entertainment), an individual applicant, last status an office action in 2021; THE FILMROOM PROJECT, abandoned 2016. I found no FILM ROOM filing for software (classes 9 or 42), but a lawyer’s search is the real check.')}
<div style="margin-top: 12px; padding: 12px 14px; border-radius: 14px; background: ${T.panel}; font-size: 14.5px; line-height: 1.4; color: ${T.ink}">What it means: the name is descriptive and shared, and two sports “Film Room” apps launched in the last ten days. Let the symbol carry the brand so it survives a rename. Avoid script lettering of the name (the trivia app’s icon uses it).</div>`);
  const hig = blk(`${h2('Apple’s rules the rows follow')}
${li('1024 × 1024 layered art (a background and foreground layers, built in Icon Composer); six appearances: default, dark, clear light and dark, tinted light and dark. The system makes any you don’t supply.')}
${li('“Embrace simplicity”: one idea in “a minimal number of shapes”; filled, overlapping shapes give depth.')}
${li('Avoid very thin lines and sharp corners; prefer clean-edged layers; don’t bake in highlights, shadows or glows (the system adds live ones).')}
${li('Text only when it is essential; no photos; don’t copy UI controls.')}
${li('Keep the same features in every appearance; dark and tinted icons are more muted, so the mark has to survive as shape and opacity alone.')}
${p('Every icon on this page is a symbol only, built from 2–4 filled layers whose opacities do the work in clear and tinted.', { size: 13.5, color: T.muted, style: 'margin-top: 8px' })}`);
  const src = blk(`${h2('Sources')}<div style="columns: 2; column-gap: 40px">${SOURCES.map(([t, u]) => `<div style="break-inside: avoid; font-size: 12.5px; line-height: 1.35; color: ${T.sub}; margin-bottom: 7px">${t}<br><span style="font-family: ${MONO}; font-size: 11px; color: ${T.muted}; word-break: break-all">${u}</span></div>`).join('')}</div>`);
  const grid = abs(24, 150, `<div style="display: grid; grid-template-columns: ${CW}px ${CW}px; column-gap: 50px; row-gap: 40px; align-items: start"><div style="display: flex; flex-direction: column; gap: 40px">${why}${table}${hig}</div><div style="display: flex; flex-direction: column; gap: 40px">${over}${color}${voc}${name}</div><div style="grid-column: 1 / span 2">${src}</div></div>`, { w: 1222 });
  return { body: bigHead('BRAND · LOGO DIRECTIONS — RESEARCH (NOV 17)', 'What I looked at before drawing', 'Round 13’s three icons, 40 other app icons on the App Store, the words and objects football film and markets already have, the name, and Apple’s rules. Rows 1–7 below are the directions; the board at the bottom ranks them.') + grid };
}

// ---------- the recommendation ----------
function closing(rank) {
  const blk = (inner) => `<div>${inner}</div>`;
  const rows = rank.map(([key, why], i) => {
    const d = R.ROWS.find((r) => r.key === key), n = R.ROWS.indexOf(d) + 1;
    return `<div style="display: flex; gap: 14px; align-items: center; padding: 10px 12px; border-radius: 16px; background: ${i === 0 ? 'rgba(48,209,88,0.10)' : T.panel}; border: 1px solid ${i === 0 ? 'rgba(48,209,88,0.4)' : 'transparent'}"><span style="font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 34px; width: 26px; text-align: center; color: ${i === 0 ? T.green : T.ink}">${i + 1}</span>${M.icon(key, 'default', 56, { shadow: false })}<div style="flex: 1"><div style="font-size: 16px; font-weight: 700; color: ${T.ink}">${d.name} <span style="font-family: ${MONO}; font-size: 10.5px; color: ${T.muted}; font-weight: 700; margin-left: 6px">ROW ${n}</span></div>${p(why, { size: 13.5, lh: 1.32, style: 'margin-top: 2px' })}</div></div>`;
  }).join('');
  const rankBlock = blk(`${h2('Ranked')}<div style="display: flex; flex-direction: column; gap: 8px">${rows}</div>`);

  // brand system around End Zone
  const RX = 660, CW = 586;
  const hero = blk(`${h2('A brand around End Zone: “the line to gain”')}<div style="height: 250px; border-radius: 20px; background: linear-gradient(165deg, #22332D, #0D1714); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px">${WM.endzone.lockup('dark', 44)}<span style="font-family: ${MONO}; font-size: 12px; letter-spacing: 0.14em; color: rgba(241,240,232,0.7)">A CALL ONLY WHEN IT CROSSES THE LINE</span></div>`);
  const sw = [['#22332D', 'Night slate', 'icon tile, splash'], ['#0D1714', 'Slate deep', 'gradient end'], ['#F1F0E8', 'Chalk', 'the ▲, the wordmark'], ['#30D158', 'Line green', 'the line to gain'], ['#0A0A0B', 'Film black', 'the app, unchanged']];
  const colors = blk(`${mono('Color', { size: 10.5 })}<div style="margin-top: 7px; display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px">${sw.map(([c, n, u]) => `<div><div style="height: 54px; border-radius: 12px; background: ${c}; border: 1px solid rgba(255,255,255,0.16)"></div><div style="font-size: 13px; font-weight: 600; color: ${T.ink}; margin-top: 5px">${n}</div><div style="font-family: ${MONO}; font-size: 10.5px; color: ${T.muted}">${c}</div><div style="font-size: 12px; color: ${T.sub}; line-height: 1.25; margin-top: 2px">${u}</div></div>`).join('')}</div>
${p('<b style="color: #F2F2F0">Open question:</b> the line uses the signal green. That ties the logo to the ▲ of a call, but green also means “helps your pick”. The other way is a broadcast yellow line, which keeps green for signals only but sits near the heads-up orange. My lean: green, used only in the logo and never beside signal chips.', { size: 13.5, style: 'margin-top: 10px' })}`);
  const type = blk(`${mono('Type', { size: 10.5 })}<div style="margin-top: 7px; display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px">
<div style="padding: 10px 12px; border-radius: 12px; background: ${T.panel}"><div style="font-family: 'Big Shoulders Display', sans-serif; font-weight: 900; font-size: 30px; line-height: 1">FILM ROOM</div><div style="font-size: 12px; color: ${T.sub}; margin-top: 6px">Big Shoulders Display 900: the wordmark only, outlined in the logo file</div></div>
<div style="padding: 10px 12px; border-radius: 12px; background: ${T.panel}"><div style="font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 30px; line-height: 1">START J. WILLIAMS</div><div style="font-size: 12px; color: ${T.sub}; margin-top: 6px">Barlow Condensed: the app’s type, unchanged</div></div>
<div style="padding: 10px 12px; border-radius: 12px; background: ${T.panel}"><div style="font-family: ${MONO}; font-weight: 700; font-size: 16px; line-height: 1.9; letter-spacing: 0.08em">CLIP 03 · FLEX</div><div style="font-size: 12px; color: ${T.sub}; margin-top: 6px">JetBrains Mono: labels, unchanged</div></div></div>`);

  // motion: the launch, frame by frame
  const frame = (k) => {
    const id = M.nid('fr'), { tri, L: lines } = M.EZ, gy = M.EZ_GAIN_Y;
    const reveal = [0, 0.45, 1, 1, 1][k], sweep = [0, 0, 0, 0.55, 1][k];
    const top = 860 - (860 - 176) * reveal;
    const markSvg = M.DRAW.endzone({ ink: '#F1F0E8', accent: 'transparent' }, id);
    const gx = (M.EZ.half * (gy - 176) / (860 - 176)) + 36;
    return `<svg role="img" aria-label="Launch frame ${k + 1}" width="96" height="96" viewBox="0 0 1024 1024" style="border-radius: 21px; display: block"><defs><linearGradient id="${id}g" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="#22332D"></stop><stop offset="1" stop-color="#0D1714"></stop></linearGradient><clipPath id="${id}cl"><rect x="0" y="${f(top)}" width="1024" height="1024"></rect></clipPath></defs><rect width="1024" height="1024" rx="229" fill="url(#${id}g)"></rect><g clip-path="url(#${id}cl)">${markSvg}</g>${sweep ? `<path d="${rr(512 - gx, gy - 28, gx * 2 * sweep, 56, 28)}" fill="#30D158"></path>` : ''}</svg>`;
  };
  const caps = ['Slate', 'Yard lines draw up toward the horizon', 'The field closes into ▲', 'The line to gain sweeps across', 'Settles; This Week fades in'];
  const motion = blk(`${h2('Motion: the launch, and when a call lands')}<div style="display: flex; gap: 14px; align-items: flex-start">${[0, 1, 2, 3, 4].map((k) => `<div style="width: 104px; display: flex; flex-direction: column; align-items: center; gap: 6px">${frame(k)}<span style="font-size: 12px; color: ${T.sub}; text-align: center; line-height: 1.25">${caps[k]}</span></div>`).join('')}</div>
${p('About 0.8 s, like the broadcast line being drawn. In the app the same sweep marks a verdict: when a clip gets a call, a green line runs under it. A “No call” clip keeps the line gray and dashed, short of the ▲.', { size: 14, style: 'margin-top: 10px' })}`);

  // in the app: the clip with the line, and no call
  const clip = (call) => `<div style="padding: 12px 14px; border-radius: 16px; background: #141416; border: 1px solid rgba(255,255,255,0.08)">${mono(call ? 'Clip 03 · Flex · Call' : 'Clip 02 · WR · No call', { size: 10.5 })}<div style="font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 25px; line-height: 1.05; margin-top: 4px; text-transform: uppercase">${call ? 'Start Jam. Williams' : 'Garrett Wilson'}</div><div style="margin-top: 7px; height: 5px; border-radius: 3px; ${call ? `background: ${T.green}; width: 100%` : 'width: 62%; background: repeating-linear-gradient(90deg, rgba(255,255,255,0.35) 0 9px, transparent 9px 15px)'}"></div><div style="font-size: 13px; color: ${T.sub}; margin-top: 6px">${call ? 'over Jakobi Meyers · 3 of 4 agree' : 'market Wed · settles Fri'}</div></div>`;
  const app = blk(`${h2('How it ties to the chalk and marker')}<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px">${clip(true)}${clip(false)}</div>
${li('The logo is the “type” ink: a set shape, never redrawn in chalk or marker, so the three-inks rule holds. The marker keeps pointing at what decides a screen; chalk keeps explaining.')}
${li('The ▲ in signal rows stays its own small glyph. Giving it the mark’s rounded corners would make them read as family without the logo turning into a signal.')}
${li('On chalkboard panels, the end-zone field can be the board itself (the lineup “7 of 10 set” drawn in perspective), which is where Chalk Talk and the mark meet.')}`);

  const sys = blk(`${h2('What the system would include')}<div style="display: grid; grid-template-columns: 1fr 1fr 1fr 1fr; gap: 10px">${[
    ['Logo files', 'Mark, horizontal and stacked lockups, on slate, on black and on paper; outlined SVG and PDF; clear space = 2 × the line’s height; smallest 16 px.'],
    ['App icon', 'An Icon Composer file: slate background, the ▲ layer, the line layer; default and dark tuned by hand; clear and tinted checked on your iPhone.'],
    ['Where it shows', 'Icon, launch, App Store and TestFlight art, notifications, Settings › About, a Receipts share card (a graded call with the mark), social avatar.'],
    ['Don’t', 'Letters inside the ▲; the mark as a signal glyph; the mark on green; script lettering of the name; new colors beyond slate, chalk and the line.'],
  ].map(([t, b]) => `<div style="padding: 12px 14px; border-radius: 14px; background: ${T.panel}"><div style="font-size: 15px; font-weight: 700; color: ${T.ink}">${t}</div>${p(b, { size: 13.5, lh: 1.35, style: 'margin-top: 4px' })}</div>`).join('')}</div>
${p('<b style="color: #F2F2F0">Next, if you pick a row:</b> redraw it as the real Icon Composer layers, try it on your phone in all six looks, settle the green question, and get a trademark search before the App Store listing goes live.', { size: 14.5, style: 'margin-top: 12px' })}`);

  return bigHead('BRAND · LOGO DIRECTIONS — RECOMMENDATION', 'My pick: End Zone, and what a brand around it would include', 'Ranked by: does it hold at 29 pt and in tinted, is it ours (nothing like it in the survey), does it say football first with the call and the market second, and does it carry into motion and the app.') + abs(24, 150, `<div style="display: grid; grid-template-columns: 586px 586px; column-gap: 50px; row-gap: 40px; align-items: start"><div style="display: flex; flex-direction: column; gap: 36px">${rankBlock}${motion}</div><div style="display: flex; flex-direction: column; gap: 28px">${hero}${colors}${type}${app}</div><div style="grid-column: 1 / span 2">${sys}</div></div>`, { w: 1222 });
}

module.exports = { research, closing, BW };
