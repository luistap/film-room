// Brand page b2, one row per iteration: A1–A5 (the sticks) and B1–B5 (the badge). Columns: (a) the
// idea and the mark, (b) the app icon in iOS's six looks and small (b1's column, reused), (c) the
// logo: lockups on dark and light, then a notification and the store.
const M = require('./marks');
const M2 = require('./marks2');
const K = require('./kit');
const R = require('./rows');
const { T, mono, board, abs, head, p, sec, WALL } = K;
const { f, rr } = M;

const W = 600, H = 900;
const cssBg = (key) => { const b = M.PAL[key].default.bg; return `linear-gradient(165deg, ${b[0]} 0%, ${b[1]} 100%)`; };
const lightGround = (key) => ['tapeMeasure', 'downSlate', 'slateCrest'].includes(key);

const ROWS = [
  { id: 'A1', avenue: 'A', key: 'chains', name: 'The Chains', idea: 'Ten yards, measured.', panel: 'Far rod · ten yards of chain · near rod, down the sideline',
    says: 'The chain crew’s two rods seen down the sideline: the far one marks where the series started, the near one is the line to gain, with ten yards of chain between them. It says football before it says anything else.',
    fits: 'Film Room’s calls are about margins, and the chains are football’s tape measure. None of the icons in b1’s survey shows them.',
    watch: 'Two poles and a chain is also a crowd barrier; the orange tops and the perspective carry it (straight on, it read as a U magnet, see the sheet). At 20 pt it is a check mark with two orange dots.',
    builds: 'The first-down markers you asked for; the sideline view instead of b1’s end-zone view.',
    layers: ['Background: night turf #18402C → #08170F, a faint sideline', 'Layer 1: the far rod and the chain, chalk #F3EEE3', 'Layer 2: the near rod, chalk pole, chain orange #FF5B1F marker'] },
  { id: 'A2', avenue: 'A', key: 'measure', name: 'The Measure', idea: 'When it’s close, measure.', panel: 'The ball’s nose · the forward rod · the chain pulled tight',
    says: 'The moment the chains come out: the ball’s nose against the forward rod, the chain tight behind it. Film Room only makes calls on close start/sit decisions, and this is football’s picture of a close call.',
    fits: 'The ball reads as football at every size, and the measurement is what the engine does: it judges pairs within three points. In 2025 the NFL moved first-down measurement to cameras (Hawk-Eye) and kept the chains as backup. A film room measuring the close ones is the same move.',
    watch: 'A ball and a post can read as golf or a flag at a glance; the orange marker carries it. Brown is rare on a Home Screen, which helps it stand out.',
    builds: 'Your sticks, plus the close-call story from the engine (b1 had no ball in any icon).',
    layers: ['Background: night turf #18402C → #08170F', 'Layer 1: the chain and the rod, chalk; the marker, chain orange', 'Layer 2: the ball, brown #8C4A27, laces and stripes #F6F1E6'] },
  { id: 'A3', avenue: 'A', key: 'box', name: 'The Box', idea: 'First down.', panel: 'The down box · its card mid-flip · the number cut out',
    says: 'The down box: the orange sign on the sideline that shows the down. Its card is mid-flip, like b1’s split-flap Board; when a call lands it flips to 1, a fresh set of downs.',
    fits: 'The boldest silhouette here: one orange shape that holds at 20 pt and in tinted. It animates for free (the card flips 4, 3, 2, 1). The oldest down boxes had a rotating triangular pointer, so the ▲ version on the sheet is football history, not only our arrow.',
    watch: 'Out of context a 1 on an orange sign is just a number; the pole and the flip line carry it. Hudl, football’s biggest film app, has an orange icon, so this one keeps a dark tile.',
    builds: 'The Board’s flip (b1’s best motion), on the sideline object it was always close to.',
    layers: ['Background: graphite #2A2D2B → #121413', 'Layer 1: the pole and the hinge pins, #3D423F', 'Layer 2: the card, chain orange, the 1 and the flip gap cut out'] },
  { id: 'A4', avenue: 'A', key: 'tapeMeasure', name: 'The Tape', idea: 'Roll the tape to the sticks.', panel: 'Reel · game tape as the chain · forward rod',
    says: 'Your rolling-tape idea: the chain is game tape. It runs off a film reel and is pulled tight to the forward rod, like a tape measure. Film and football in one line.',
    fits: 'The most “film room” of the sticks, and at 29 pt it is still two things: a reel and an orange marker. The cream tile is the Slate’s, which you liked.',
    watch: 'The reel is the film cliché (b1’s Slate had the same note); the orange rod is what makes it football. At 20 pt the sprockets go and it is a reel with a flag.',
    builds: 'Your rolling tape; b1’s Tape strip, now with somewhere to go.',
    layers: ['Background: paper #F3EEE3 → #DCD3C2', 'Layer 1: the reel and the tape, slate #26302C, holes cut out', 'Layer 2: the rod, slate; the marker, chain orange'] },
  { id: 'A5', avenue: 'A', key: 'downSlate', name: 'The Down Slate', idea: 'Every play is a take.', panel: 'Slate on a pole = the down box · chalked 1ST & 10',
    says: 'The Slate you liked, on a pole, so it is also the down box. The clapper is orange like the sticks, and the slate is chalked the way slates are: 1ST & 10.',
    fits: 'Keeps b1’s Slate (Film Room and Chalk Talk in one object) and fixes its watch-out: with the pole, the orange and 1ST & 10 it says football first, not video app.',
    watch: 'Words in an icon: 1ST & 10 reads down to 40 pt; at 20 pt it is a striped sign. The chalk letters are a font here (Cabin Sketch); a final icon would have them hand-lettered.',
    builds: 'b1’s Slate, made into a sideline sign.',
    layers: ['Background: paper #F3EEE3 → #DCD3C2', 'Layer 1: the slate and the pole #26302C · Layer 2: the clapper, chain orange', 'Layer 3: the chalk 1ST & 10'] },
  { id: 'B1', avenue: 'B', key: 'slateCrest', name: 'Slate Crest', idea: 'The slate, as a crest.', panel: 'Clapper = the crest’s top · banner · a ball with film laces',
    says: 'The badge from your references (a silhouette, a banner with the name, a ball), drawn as a slate: the clapper is the crest’s top edge and the board comes to a shield’s point. The ball’s laces are a strip of film.',
    fits: 'Your two likes in one mark, the Slate and ESPN’s badge. The clapper gives it a silhouette no surveyed shield has.',
    watch: 'The name in the icon is about 4 pt tall at 60 pt; ESPN gets away with 4 letters, we have 9. Apple’s guidance is to keep words out of icons unless they are the brand; column c has it without the name.',
    builds: 'b1’s Slate + your ESPN Fantasy reference.',
    layers: ['Background: paper #F3EEE3 → #DCD3C2', 'Layer 1: the crest and clapper, slate #26302C', 'Layer 2: the banner, chain orange, the name #FFF8EE · Layer 3: the ball, chalk'] },
  { id: 'B2', avenue: 'B', key: 'crossed', name: 'Crossed Sticks', idea: 'Crossed sticks on a crest.', panel: 'Two rods crossed behind a shield · banner · ball',
    says: 'Two first-down rods crossed behind a shield, the way crests cross bats or hockey sticks. The shield holds the ball under the name; the three marks at the top are sprocket holes.',
    fits: 'The most classic badge here and the easiest on a hat or a sticker. The sticks give the shield its outline, so it doesn’t sit with the plain shields (ESPN Fantasy, FanDuel).',
    watch: 'Crossed sticks can read as paddles, oars or torches. A shield is still a shield: 7 of the top 28 fantasy icons are shields or badges.',
    builds: 'Your sticks + your badge layout, together.',
    layers: ['Background: slate #25302B → #0E1412', 'Layer 1: the crossed rods, chalk and chain orange', 'Layer 2: the shield, slate with a chalk rim · Layer 3: banner and ball'] },
  { id: 'B3', avenue: 'B', key: 'highlight', name: 'Highlight', idea: 'Breaks out on tape.', panel: 'The ball breaks out trailing game tape · three ▲',
    says: 'Your third reference’s energy: the ball breaks out of an orange shield trailing a strip of game tape instead of flames. Three ▲ (the app’s call mark) sit where the stars usually go.',
    fits: 'The loudest and most marketable mark on the page: it moves even standing still, and the tape trail is a highlight reel, literally.',
    watch: 'Three ▲ can read as a crown or mountains; stars are the stock choice (ESPN Fantasy uses two). Motion trails are common in sports logos; the sprockets make this one ours.',
    builds: 'Your flaming-ball reference; b1’s Tape strip as the trail.',
    layers: ['Background: black #1E1F22 → #0B0B0C', 'Layer 1: the shield, chain orange, chalk rim; three chalk ▲', 'Layer 2: the tape trail, chalk · Layer 3: the ball, brown'] },
  { id: 'B4', avenue: 'B', key: 'reel', name: 'The Reel', idea: 'A reel, as a roundel.', panel: 'Ring = a loop of film · banner · ball',
    says: 'A round badge whose ring is a loop of film, sprockets on both edges and a frame line every two holes; the ball in the middle and the name across it on a banner.',
    fits: 'A round badge fits every circle crop (podcast art, a profile picture, a sticker) as well as the icon.',
    watch: 'A ring of holes can read as a poker chip or a gear, and a chip is a gambling cue fantasy apps tend to avoid. FantasyPros already uses a ring (“fp” in a ring).',
    builds: 'b1’s Tape, closed into a loop.',
    layers: ['Background: black #17191B → #08090A', 'Layer 1: the film ring, chalk, holes cut out', 'Layer 2: the center, slate · Layer 3: banner and ball'] },
  { id: 'B5', avenue: 'B', key: 'set', name: 'The Set', idea: 'Film room, on a TV cart.', panel: 'The film-room TV · rabbit ears = two sticks · the line to gain',
    says: 'The film room as players knew it: a tape on a TV on a cart. The rabbit ears are two orange-tipped first-down sticks, and the screen shows the ball and the yellow line to gain.',
    fits: 'The friendliest one, almost a mascot. The yellow line on the screen is the broadcast first-down line, so it ties the sticks to TV.',
    watch: 'A retro TV means streaming or a TV guide in many apps; the ball has to stay big. A cream set on turf is busy at 20 pt.',
    builds: 'Your sticks; b1’s End Zone line to gain, as the TV line.',
    layers: ['Background: night turf #18402C → #08170F', 'Layer 1: the set, cream #F3EEE3; the antennas, chalk and orange', 'Layer 2: the screen, slate, with the ball and the yellow line'] },
];

const lab = (d, col, what) => `${d.id} · ${d.name.toUpperCase()} — ${col} · ${what}`;

// ---------- (a) the idea ----------
function colA(d) {
  const ink = lightGround(d.key) ? 'rgba(30,38,34,0.7)' : 'rgba(255,255,255,0.62)';
  const panel = abs(20, 100, `<div style="position: relative; width: 560px; height: 340px; border-radius: 22px; background: ${cssBg(d.key)}; display: flex; align-items: center; justify-content: center; overflow: hidden">${M.mark(d.key, 'default', 300, { label: `${d.name} mark` })}<div style="position: absolute; left: 10px; bottom: 9px; padding: 3px 7px; border-radius: 7px; background: ${lightGround(d.key) ? 'rgba(243,238,227,0.88)' : 'rgba(8,10,9,0.55)'}">${mono(d.panel, { color: ink, size: 10.5 })}</div></div>`);
  const txt = abs(20, 456, `${sec('What it says', p(d.says))}${sec('Why it fits', p(d.fits), { style: 'margin-top: 12px' })}${sec('Watch out', p(d.watch), { style: 'margin-top: 12px' })}`, { w: 560 });
  const built = abs(20, 820, `<div style="padding: 11px 14px; border-radius: 14px; background: ${T.panel}">${mono('Builds on', { size: 10 })}<span style="font-size: 14px; color: ${T.ink}; margin-left: 8px">${d.builds}</span></div>`, { w: 560 });
  return board(W, H, head(lab(d, 'a', 'the idea'), d.idea) + panel + txt + built);
}

// ---------- wordmarks ----------
const WORD = (s, h, o = {}) => `<span style="font-family: ${M2.STACK}; font-weight: 900; font-size: ${f(h * 1.36)}px; line-height: 0.8; letter-spacing: ${f(h * 0.03)}px; color: ${o.color || (s === 'dark' ? '#F3EEE3' : '#1E2622')}; white-space: nowrap">FILM ROOM</span>`;
const ink = (s) => (s === 'dark' ? '#F3EEE3' : '#26302C');
const pal = (key, s) => (s === 'dark' ? M.PAL[key].onDark || M.PAL[key].default : M.PAL[key].light);
const markFor = (key, s, size) => M.mark(key, pal(key, s), size, { label: 'Film Room mark' });
const lockup = (key, s, h) => `<div style="display: inline-flex; align-items: center; gap: ${f(h * 0.3)}px">${markFor(key, s, h * 2.5)}${WORD(s, h)}</div>`;

// "the name is the ten yards": the word between the rods, the chain (or the tape) under it; with
// o.ball the ball gets its own space after the name, its nose on the forward rod
function tenYards(s, h, o = {}) {
  const fs = h / 0.72, tw = h * 4.5, pw = h * 0.62, ph = h * 0.78, pole = Math.max(2, h * 0.13), gap = h * 0.36;
  const c = { pole: ink(s), accent: M2.COL.orange, chain: s === 'dark' ? 'rgba(243,238,227,0.9)' : 'rgba(38,48,44,0.85)', strip: ink(s), reel: ink(s) };
  const bl = h * 1.7, bh = h * 1.0;
  const lx = pw / 2, tx = pw + gap, rx = tx + tw + gap + (o.ball ? bl + gap * 0.3 : 0) + pw / 2, Wd = rx + pw / 2;
  const cy = ph + h * 1.3, base = cy - h * 0.34, bot = cy + h * 0.3;
  const sc = h / 60; // chain() and strip() are drawn at icon scale
  const stick = (x) => `<path d="${rr(x - pole / 2, ph - 2, pole, bot - ph + 2, pole / 2)}" fill="${c.pole}"></path><path d="${rr(x - pw / 2, 0, pw, ph, h * 0.12)}" fill="${c.accent}"></path>`;
  const g = (inner) => `<g transform="scale(${f(sc)})">${inner}</g>`;
  const under = o.tape
    ? g(M2.strip(c, M.nid('ty'), [lx / sc, cy / sc], [(lx + rx) / 2 / sc, cy / sc + 0.01], [rx / sc, cy / sc], h * 0.46 / sc, { step: 40, hw: 18, hh: 14, inset: 20, pad: 18 }))
    : g(M2.chain(c, [lx / sc, cy / sc], [(lx + rx) / 2 / sc, (cy + h * 0.05) / sc], [rx / sc, cy / sc], { link: h * 0.3 / sc, th: h * 0.09 / sc }));
  const left = o.tape ? `<circle cx="${f(lx)}" cy="${f(cy)}" r="${f(h * 0.5)}" fill="${c.reel}"></circle><circle cx="${f(lx)}" cy="${f(cy)}" r="${f(h * 0.14)}" fill="${s === 'dark' ? '#111113' : '#F4F3EF'}"></circle>` : stick(lx);
  const ball = o.ball ? g(M2.football(M.PAL.measure.default, M.nid('tb'), (rx - pole / 2 - bl / 2 - 1) / sc, (cy - h * 0.08 - bh / 2) / sc, bl / sc, bh / sc, 0)) : '';
  return `<svg role="img" aria-label="Film Room" width="${f(Wd)}" height="${f(bot + 2)}" viewBox="0 0 ${f(Wd)} ${f(bot + 2)}" style="display: block; overflow: visible">${under}${stick(rx)}${left}<text x="${f(tx)}" y="${f(base)}" font-family="${M2.STACK}" font-weight="900" font-size="${f(fs)}" textLength="${f(tw)}" lengthAdjust="spacingAndGlyphs" fill="${ink(s)}">FILM ROOM</text>${ball}</svg>`;
}
// the name on down-box cards
const tiles = (s, h) => `<span style="display: inline-flex; gap: ${f(h * 0.08)}px; align-items: center">${[...'FILM ROOM'].map((ch) => (ch === ' ' ? `<span style="width: ${f(h * 0.3)}px"></span>` : `<span style="position: relative; width: ${f(h * 1.02)}px; height: ${f(h * 1.42)}px; border-radius: ${f(h * 0.14)}px; background: ${M2.COL.orange}; display: inline-flex; align-items: center; justify-content: center; font-family: ${M2.STACK}; font-weight: 900; font-size: ${f(h * 1.16)}px; color: #121614; line-height: 1">${ch}<span style="position: absolute; left: 0; right: 0; top: calc(50% - ${f(Math.max(0.5, h * 0.018))}px); height: ${f(Math.max(1, h * 0.036))}px; background: ${s === 'dark' ? '#111113' : '#F4F3EF'}"></span></span>`)).join('')}</span>`;
// the name chalked on a slate bar under an orange clapper
const chalkBar = (s, h) => `<span style="display: inline-flex; flex-direction: column; border-radius: ${f(h * 0.16)}px; overflow: hidden; background: #26302C"><span style="height: ${f(h * 0.34)}px; background: repeating-linear-gradient(-60deg, ${M2.COL.orange} 0 ${f(h * 0.24)}px, #26302C ${f(h * 0.24)}px ${f(h * 0.48)}px)"></span><span style="padding: ${f(h * 0.22)}px ${f(h * 0.4)}px ${f(h * 0.26)}px; font-family: 'Cabin Sketch', cursive; font-weight: 700; font-size: ${f(h * 1.3)}px; line-height: 0.9; color: #F3F1E8; white-space: nowrap">Film Room</span></span>`;

const ALT = {
  chains: { label: 'The name is the ten yards', make: (s, h) => tenYards(s, h) },
  measure: { label: 'The name is the ten yards; the ball at the stick', make: (s, h) => tenYards(s, h, { ball: true }) },
  box: { label: 'The name on down-box cards', make: (s, h) => tiles(s, h) },
  tapeMeasure: { label: 'The name over game tape, reel to rod', make: (s, h) => tenYards(s, h, { tape: true }) },
  downSlate: { label: 'The name chalked on the slate', make: (s, h) => chalkBar(s, h) },
};

// ---------- (c) the logo ----------
function colC(d) {
  const A = d.avenue === 'A';
  let dark, light, title;
  if (A) {
    title = `Lockups: the mark and the name; ${ALT[d.key].label.toLowerCase()}`;
    dark = `<div style="position: absolute; left: 26px; top: 28px">${lockup(d.key, 'dark', 40)}</div><div style="position: absolute; left: 26px; top: 170px">${ALT[d.key].make('dark', d.key === 'downSlate' ? 30 : 34)}</div>`;
    light = `<div style="position: absolute; left: 26px; top: 18px">${lockup(d.key, 'light', 30)}</div><div style="position: absolute; left: 26px; top: 104px">${ALT[d.key].make('light', 22)}</div>`;
  } else {
    title = 'The full badge, the badge without the name, and a header';
    const plain = d.key + 'Plain';
    dark = `<div style="position: absolute; left: 14px; top: 10px">${markFor(d.key, 'dark', 290)}</div><div style="position: absolute; left: 330px; top: 34px; display: flex; flex-direction: column; gap: 10px; align-items: flex-start">${M.icon(plain, 'default', 120, { label: 'App icon without the name' })}${mono(['highlight', 'set'].includes(d.key) ? 'The icon: no name in it' : 'Icon without the name', { size: 10 })}<div style="margin-top: 14px; display: inline-flex; align-items: center; gap: 10px">${markFor(d.key, 'dark', 52)}${WORD('dark', 22)}</div>${mono('Header', { size: 10 })}</div>`;
    light = `<div style="position: absolute; left: 20px; top: 10px">${markFor(d.key, 'light', 190)}</div><div style="position: absolute; left: 240px; top: 64px; display: inline-flex; align-items: center; gap: 12px">${markFor(d.key, 'light', 74)}${WORD('light', 30)}</div>`;
  }
  const darkPanel = abs(20, 100, `<div style="height: 330px; border-radius: 20px; background: #111113; border: 1px solid ${T.line}; position: relative; overflow: hidden">${dark}<div style="position: absolute; left: 16px; bottom: 12px">${mono('On dark', { size: 10 })}</div></div>`, { w: 560 });
  const lightPanel = abs(20, 444, `<div style="height: 210px; border-radius: 20px; background: #F4F3EF; position: relative; overflow: hidden">${light}<div style="position: absolute; left: 16px; bottom: 12px">${mono('On light', { size: 10, color: '#6B6B70' })}</div></div>`, { w: 560 });
  const notif = abs(20, 668, `${mono('Notification · App Store', { size: 10.5 })}<div style="margin-top: 7px; border-radius: 20px; background: ${WALL.lock}; padding: 12px">
<div style="display: flex; gap: 12px; align-items: center; padding: 11px 14px; border-radius: 22px; background: rgba(48,52,60,0.55); border: 1px solid rgba(255,255,255,0.14)">${M.icon(d.key, 'default', 38, { shadow: false })}<div style="flex: 1; min-width: 0"><div style="display: flex; justify-content: space-between"><span style="font-size: 15px; font-weight: 600; color: #FFFFFF">Lock in 45 min</span><span style="font-size: 13px; color: rgba(255,255,255,0.6)">now</span></div><div style="font-size: 14.5px; color: rgba(255,255,255,0.88); margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">Start Jameson W. over Meyers · 3 of 4 agree</div></div></div>
<div style="margin-top: 10px; display: flex; align-items: center; gap: 14px; padding: 10px 14px; border-radius: 18px; background: #000000">${M.icon(d.key, 'default', 54, { shadow: false })}<div style="flex: 1"><div style="font-size: 16px; font-weight: 600; color: #FFFFFF">Film Room</div><div style="font-size: 13.5px; color: rgba(235,235,245,0.6); margin-top: 1px">Start/sit calls that show their work</div></div><span style="padding: 6px 18px; border-radius: 16px; background: rgba(120,120,128,0.32); color: #0A84FF; font-size: 15px; font-weight: 700">Get</span></div></div>`, { w: 560 });
  const face = abs(20, 870, p(`Type: Big Shoulders Display 900${d.key === 'downSlate' ? ', Cabin Sketch' : ''} (SIL OFL). Made up: the call and the subtitle.`, { size: 12.5, color: T.muted }), { w: 560 });
  return board(W, H, head(lab(d, 'c', 'the logo'), title) + darkPanel + lightPanel + notif + face);
}

// the badges without the name (for the icon): same art, empty banner
for (const k of ['slateCrest', 'crossed', 'reel']) {
  M.DRAW[k + 'Plain'] = (c, id) => M2.DRAW2[k](c, id, { word: '' });
  M.PAL[k + 'Plain'] = M.PAL[k];
}
M.DRAW.highlightPlain = M2.DRAW2.highlight; M.PAL.highlightPlain = M.PAL.highlight;
M.DRAW.setPlain = M2.DRAW2.set; M.PAL.setPlain = M.PAL.set;

const colB = (d) => R.colB(d, d.id);
module.exports = { ROWS, colA, colB, colC, W, H, WORD, tenYards, lockup, markFor };
