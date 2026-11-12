// Shared data, helpers and Liquid Glass chrome for the round 6 look-system boards.
const rough = require('roughjs/bundled/rough.cjs.js');
const { getStroke } = require('perfect-freehand');
const path = require('path');

const S = path.resolve(__dirname, '..');
const gen = rough.generator();

// ---------- assets ----------
const LOGO = {
  LT: '50e7579f4d68623ff876545a99f796dc', LLT: 'c6ed15b11d00c6476d0c84df1fc0cb15', KTT: '41211c6ebea0ddf09c49c99735741385',
  JST: 'd95c961895298325f7fb167e14500adc', HUZI: 'f7018c1547630abb80d4044610caead0', '666': '1ddaba06fb5cc47a8a1e5e1efc202b24',
  CCS: 'cd9a881f2bf197ddd280d93635de0c11', DDT: 'be333be78248ad2bf771a79b31d9689b',
};
const MONO = { BkB: ['#3A3346', '#E4DDF5'], WIN: ['#2F3A36', '#DDF0E8'] };
const HEAD = {
  'Josh Allen': '5c53b8d1b3d63d221554c5dd8ed79c62', 'Kenneth Walker III': '454568f0c3d0d51c60102056603ddd14',
  'Javonte Williams': '0fdad55fccc6828c4f8186c693cd363a', 'Zay Flowers': '49903b7f636a550389940644a570727c',
  'Garrett Wilson': '8ff984f288dca9cd5116b658b71fb84a', 'Colston Loveland': 'f5e8786bbf8d208ef1a9b99b6df60ac3',
  'Chuba Hubbard': '5b3870c2924abc53ef339b9b13b3843d', 'Jameson Williams': '36d0c0bc7a40e5c73a888393c8852eda',
  'Giants D/ST': '3027bf370c04d8f76fa2f19f43d96104', 'Matt Gay': 'c87c9aa9b15530762d74e6b2dc8f8c04',
  'Jakobi Meyers': '785c0971404b1a37cffc0f455d224ac2',
  'Michael Penix Jr.': 'b3771aacd725a00e797455c055668389', 'Derrick Henry': '25c6ad3e4926b913cdfc84579fb30f5a',
  'Jonathan Taylor': '02e26e539aca79b8634c228f40382976', 'Amon-Ra St. Brown': '4b551408285924f7d26f7d4ce2eba97d',
  'Stefon Diggs': '7516af4ad3e677493d821ec9c4e0b921', 'Brenton Strange': '1c3fda782efd7318cccaa92cbbf65102',
  'Kyren Williams': '7bb044fbbb6d36962e7d0434a81289f5', 'Denzel Boston': 'b022b689d0c32fc83957cea6f6c460fa',
  'Falcons D/ST': '694857a8f5232a47c41728edf1bdcdbf', 'Chad Ryland': 'f10ffe87a65cbcb819cfc5abdaf5e328',
};
// local files for previews
const LOCAL = {
  [LOGO.LT]: 'render/png/1-LT.png', [LOGO.LLT]: 'render/png/2-LLT.png', [LOGO.KTT]: 'render/png/3-KTT.png', [LOGO.JST]: 'render/png/4-JST.png',
  [LOGO.HUZI]: 'render/png/5-HUZI.png', [LOGO['666']]: 'render/png/6-666.png', [LOGO.CCS]: 'render/png/7-CCS.png', [LOGO.DDT]: 'render/png/8-DDT.png',
};
const h1 = { 'Josh Allen': 'Josh_Allen', 'Kenneth Walker III': 'Kenneth_Walker_III', 'Javonte Williams': 'Javonte_Williams', 'Garrett Wilson': 'Garrett_Wilson',
  'Colston Loveland': 'Colston_Loveland', 'Chuba Hubbard': 'Chuba_Hubbard', 'Jameson Williams': 'Jameson_Williams', 'Jakobi Meyers': 'Jakobi_Meyers' };
for (const [n, f] of Object.entries(h1)) LOCAL[HEAD[n]] = `dl_assets/heads/${f}.png`;
const h4 = { 'Zay Flowers': 'Zay_Flowers', 'Matt Gay': 'Matt_Gay', 'Giants D/ST': 'dst_nyg', 'Michael Penix Jr.': 'Michael_Penix_Jr', 'Derrick Henry': 'Derrick_Henry',
  'Jonathan Taylor': 'Jonathan_Taylor', 'Amon-Ra St. Brown': 'Amon_Ra_St_Brown', 'Stefon Diggs': 'Stefon_Diggs', 'Brenton Strange': 'Brenton_Strange',
  'Kyren Williams': 'Kyren_Williams', 'Denzel Boston': 'Denzel_Boston', 'Falcons D/ST': 'dst_atl', 'Chad Ryland': 'Chad_Ryland' };
for (const [n, f] of Object.entries(h4)) LOCAL[HEAD[n]] = `dl_assets/heads4/${f}.png`;

const blob = (id) => `/_blob/${id}`;

// ---------- data (ESPN, pulled Nov 10–11) ----------
const ME = { abbrev: 'LT', name: 'LT', manager: 'Luis Tapia', record: '8-1', seed: 1, proj: 138.3 };
const OPP = { abbrev: 'BkB', name: 'Blitzkrieg Bums', record: '3-6', seed: 9, proj: 131.8 };
// slot, mine [name, short, team, opp/time, proj, tag], theirs [...]
const ROWS = [
  ['QB', ['Josh Allen', 'Allen', 'BUF', '@NYJ 12p', 24.3], ['Michael Penix Jr.', 'Penix Jr.', 'ATL', 'v KC 12p', 12.9]],
  ['RB', ['Kenneth Walker III', 'Walker III', 'KC', '@ATL 12p', 26.1], ['Derrick Henry', 'Henry', 'BAL', 'v LAC Mon 7:15p', 18.2]],
  ['RB', ['Javonte Williams', 'Javonte W.', 'DAL', 'v SF 3:25p', 14.8], ['Jonathan Taylor', 'Taylor', 'IND', '@MIA 12p', 17.8]],
  ['WR', ['Zay Flowers', 'Flowers', 'BAL', 'v LAC Mon 7:15p', 14.6], ['Amon-Ra St. Brown', 'St. Brown', 'DET', '@NE 8:30a', 20.4]],
  ['WR', ['Garrett Wilson', 'Wilson', 'NYJ', 'v BUF 12p', 12.7, 'Q'], ['Stefon Diggs', 'Diggs', 'WSH', '@NYG Thu 7:15p', 10.8]],
  ['TE', ['Colston Loveland', 'Loveland', 'CHI', 'Bye', 0.0, 'BYE'], ['Brenton Strange', 'Strange', 'JAX', 'v TEN 12p', 9.6]],
  ['FLEX', ['Chuba Hubbard', 'Hubbard', 'CAR', '@NO 12p', 20.0], ['Kyren Williams', 'K. Williams', 'LAR', '@ARI 3:05p', 18.7]],
  ['FLEX', ['Jameson Williams', 'Jameson W.', 'DET', '@NE 8:30a', 12.1], ['Denzel Boston', 'Boston', 'CLE', '@HOU 12p', 12.7]],
  ['D/ST', ['Giants D/ST', 'Giants', 'NYG', 'v WSH Thu 7:15p', 5.3], ['Falcons D/ST', 'Falcons', 'ATL', 'v KC 12p', 3.0]],
  ['K', ['Matt Gay', 'Gay', 'LV', '@SEA 3:05p', 8.3], ['Chad Ryland', 'Ryland', 'ARI', 'v LAR 3:05p', 7.8]],
];
// LT 2026 results, weeks 1-9 (margin), week 10 projected
const SEASON = [
  [1, 'DDT', 1.0], [2, 'JST', 42.5], [3, 'LLT', 38.4], [4, 'WIN', 4.2], [5, 'CCS', -58.3],
  [6, 'KTT', 55.9], [7, '666', 6.0], [8, 'WIN', 50.8], [9, 'HUZI', 22.8],
];

// signal tiers: |edge| < 1.5 neutral, 1.5-5 colored text, >= 5 filled chip
const tier = (e) => (Math.abs(e) < 1.5 ? 'n' : e > 0 ? (e >= 5 ? 'sg' : 'g') : e <= -5 ? 'sb' : 'b');
const fmt = (x) => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(1);

const C = { green: '#30D158', red: '#FF5468', orange: '#FF9F0A', violet: '#8B7CFF' };

// ---------- drawing helpers ----------
const pathsOf = (drawable) => gen.toPaths(drawable).map((p) => p.d);
function rCircle(cx, cy, d, o = {}) { return pathsOf(gen.circle(cx, cy, d, { roughness: 1.4, bowing: 1, seed: o.seed || 7, ...o })); }
function rEllipse(cx, cy, w, h, o = {}) { return pathsOf(gen.ellipse(cx, cy, w, h, { roughness: 1.3, seed: o.seed || 5, ...o })); }
function rLine(x1, y1, x2, y2, o = {}) { return pathsOf(gen.line(x1, y1, x2, y2, { roughness: 1.1, bowing: 1.5, seed: o.seed || 3, ...o })); }
function rRect(x, y, w, h, o = {}) { return pathsOf(gen.rectangle(x, y, w, h, { roughness: 1.2, seed: o.seed || 9, ...o })); }
function rPath(d, o = {}) { return pathsOf(gen.path(d, { roughness: 1.0, seed: o.seed || 11, ...o })); }
const strokePaths = (ds, stroke, w = 2, extra = '') => ds.map((d) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}></path>`).join('');

// perfect-freehand marker stroke along a polyline / quadratic curve
function freehand(points, o = {}) {
  const outline = getStroke(points, { size: o.size || 6, thinning: o.thinning ?? 0.55, smoothing: 0.6, streamline: 0.4, simulatePressure: o.simulatePressure ?? true,
    start: { taper: o.taperStart ?? 8 }, end: { taper: o.taperEnd ?? 14 }, last: true });
  if (!outline.length) return '';
  const d = outline.reduce((acc, [x0, y0], i, arr) => { const [x1, y1] = arr[(i + 1) % arr.length]; acc.push(x0.toFixed(1), y0.toFixed(1), ((x0 + x1) / 2).toFixed(1), ((y0 + y1) / 2).toFixed(1)); return acc; }, ['M', ...outline[0].map((v) => v.toFixed(1)), 'Q']);
  return d.join(' ') + ' Z';
}
function quadPts(x0, y0, cx, cy, x1, y1, n = 24, jitter = 0.6, seed = 1) {
  let s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return (s / 2147483647) - 0.5; };
  const pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n; const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1; const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1; pts.push([x + rnd() * jitter, y + rnd() * jitter, 0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, t * 1.1))]); }
  return pts;
}
// marker loop (telestrator circle) as a freehand stroke around an ellipse, slightly overshooting
function markerLoop(cx, cy, rx, ry, o = {}) {
  const pts = []; const turns = o.turns || 1.12; const n = 48; const rot = o.rot || -0.4;
  for (let i = 0; i <= n; i++) { const t = (i / n) * turns * Math.PI * 2 + rot; const wob = 1 + 0.04 * Math.sin(i * 0.7 + (o.seed || 1)); pts.push([cx + Math.cos(t) * rx * wob, cy + Math.sin(t) * ry * wob, 0.5 + 0.5 * Math.sin(Math.PI * (i / n))]); }
  return freehand(pts, { size: o.size || 5, thinning: 0.5, simulatePressure: false, taperStart: 10, taperEnd: 20 });
}
function arrowHead(x, y, ang, len = 10) {
  const a1 = ang + Math.PI * 0.82, a2 = ang - Math.PI * 0.82;
  return `M${(x + Math.cos(a1) * len).toFixed(1)} ${(y + Math.sin(a1) * len).toFixed(1)} L${x.toFixed(1)} ${y.toFixed(1)} L${(x + Math.cos(a2) * len).toFixed(1)} ${(y + Math.sin(a2) * len).toFixed(1)}`;
}

// ---------- chalk + grain filters ----------
const FILTERS = `
<filter id="chalk" x="-10%" y="-10%" width="120%" height="120%">
  <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" result="n"></feTurbulence>
  <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" xChannelSelector="R" yChannelSelector="G"></feDisplacementMap>
</filter>
<filter id="chalk2" x="-10%" y="-10%" width="120%" height="120%">
  <feTurbulence type="fractalNoise" baseFrequency="1.35" numOctaves="2" seed="8" result="n"></feTurbulence>
  <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 3.4 -1.15" result="m"></feColorMatrix>
  <feComposite in="SourceGraphic" in2="m" operator="in" result="g"></feComposite>
  <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="2" result="w"></feTurbulence>
  <feDisplacementMap in="g" in2="w" scale="2" xChannelSelector="R" yChannelSelector="G"></feDisplacementMap>
</filter>
<filter id="grain" x="0" y="0" width="100%" height="100%">
  <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" stitchTiles="stitch"></feTurbulence>
  <feColorMatrix type="saturate" values="0"></feColorMatrix>
</filter>
<filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
  <feGaussianBlur stdDeviation="2.2" result="b"></feGaussianBlur>
  <feMerge><feMergeNode in="b"></feMergeNode><feMergeNode in="SourceGraphic"></feMergeNode></feMerge>
</filter>
<filter id="stamp" x="-5%" y="-5%" width="110%" height="110%">
  <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="4" result="n"></feTurbulence>
  <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 4 -1.3" result="m"></feColorMatrix>
  <feComposite in="SourceGraphic" in2="m" operator="in"></feComposite>
</filter>`;

// ---------- Liquid Glass chrome (approximation of native iOS 26/27 glass) ----------
const glassBg = (tint = 'rgba(255,255,255,0.08)') => `background: ${tint}; backdrop-filter: blur(24px) saturate(180%); -webkit-backdrop-filter: blur(24px) saturate(180%); border: 1px solid rgba(255,255,255,0.16); box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), inset 0 -1px 0 rgba(0,0,0,0.25), 0 8px 24px rgba(0,0,0,0.28)`;

function logo(abbrev, size, ring = '') {
  if (MONO[abbrev]) {
    const [bg, fg] = MONO[abbrev];
    return `<span style="width: ${size}px; height: ${size}px; border-radius: 50%; background: ${bg}; color: ${fg}; display: inline-flex; align-items: center; justify-content: center; font-size: ${Math.round(size * 0.36)}px; font-weight: 800; flex-shrink: 0; ${ring}">${abbrev}</span>`;
  }
  return `<img src="${blob(LOGO[abbrev])}" alt="" style="width: ${size}px; height: ${size}px; border-radius: 50%; background: #2A2A30; object-fit: cover; flex-shrink: 0; display: block; ${ring}">`;
}
function head(name, size, style = '') {
  const id = HEAD[name];
  const isDst = /D\/ST/.test(name);
  return `<img src="${blob(id)}" alt="" style="width: ${size}px; height: ${size}px; border-radius: 50%; object-fit: ${isDst ? 'contain' : 'cover'}; object-position: 50% 15%; background: rgba(255,255,255,0.08); display: block; flex-shrink: 0; ${isDst ? 'padding: ' + Math.round(size * 0.14) + 'px; box-sizing: border-box;' : ''} ${style}">`;
}

const ICONS = {
  week: '<rect x="3" y="4" width="18" height="17" rx="3"></rect><path d="M16 2v4M8 2v4M3 10h18"></path>',
  roster: '<circle cx="12" cy="8" r="4"></circle><path d="M4 21a8 8 0 0 1 16 0"></path>',
  league: '<circle cx="9" cy="8" r="3.5"></circle><path d="M2.5 20a6.5 6.5 0 0 1 13 0"></path><path d="M16 4.5a3.5 3.5 0 0 1 0 7"></path><path d="M18 14.5a6.5 6.5 0 0 1 3.5 5.5"></path>',
  receipts: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"></path><path d="M9 8h6M9 12h6"></path>',
};
function tabBar(active = 0, o = {}) {
  const tabs = [['This Week', 'week'], ['Roster', 'roster'], ['League', 'league'], ['Receipts', 'receipts']];
  const ink = o.ink || '#F4F4F7', dim = o.dim || '#B4B4BC';
  return `<nav aria-label="Tabs" style="position: absolute; left: 20px; right: 20px; bottom: 24px; height: 64px; border-radius: 32px; ${glassBg(o.tint || 'rgba(40,40,46,0.50)')}; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); padding: 5px; box-sizing: border-box; z-index: 10; font-family: -apple-system, system-ui, sans-serif">
${tabs.map(([t, ic], i) => `<a href="#" ${i === active ? 'aria-current="page"' : ''} style="border-radius: 27px; ${i === active ? `background: rgba(255,255,255,0.13); color: ${o.activeInk || ink}; font-weight: 600` : `color: ${dim}; font-weight: 500`}; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; font-size: 10px; text-decoration: none"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[ic]}</svg>${t}</a>`).join('')}
</nav>`;
}
function topBar(o = {}) {
  const ink = o.ink || '#F4F4F7';
  return `<div style="position: absolute; left: 16px; right: 16px; top: 56px; display: flex; align-items: center; justify-content: space-between; z-index: 9; font-family: -apple-system, system-ui, sans-serif">
  <button aria-label="Switch league" style="display: flex; align-items: center; gap: 8px; height: 42px; padding: 0 14px 0 6px; border-radius: 21px; ${glassBg(o.tint)}; font-size: 15px; font-weight: 600; color: ${ink}">${logo('LT', 30)}LA CRIB CUP v4<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-opacity="0.7" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"></path></svg></button>
  <button aria-label="Alerts" style="width: 42px; height: 42px; border-radius: 21px; ${glassBg(o.tint)}; display: flex; align-items: center; justify-content: center; color: ${ink}"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"></path><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"></path></svg></button>
</div>`;
}
function segmented(sel = 0, top = 110, o = {}) {
  const ink = o.ink || '#F4F4F7', dim = o.dim || '#B4B4BC';
  return `<div role="tablist" style="position: absolute; left: 16px; right: 16px; top: ${top}px; height: 38px; border-radius: 19px; ${glassBg(o.tint)}; display: grid; grid-template-columns: 1fr 1fr; padding: 3px; box-sizing: border-box; z-index: 9; font-family: -apple-system, system-ui, sans-serif">
  ${['Calls', 'Matchup'].map((t, i) => `<button role="tab" aria-selected="${i === sel}" style="border-radius: 16px; font-size: 14px; ${i === sel ? `background: rgba(255,255,255,0.16); color: ${ink}; font-weight: 600; box-shadow: inset 0 1px 0 rgba(255,255,255,0.2)` : `color: ${dim}; font-weight: 500`}; text-align: center">${t}</button>`).join('')}
</div>`;
}
function closeX(o = {}) {
  return `<button aria-label="Close" style="width: 36px; height: 36px; border-radius: 18px; ${glassBg(o.tint)}; display: flex; align-items: center; justify-content: center; color: ${o.ink || '#F4F4F7'}; flex-shrink: 0"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg></button>`;
}

function phone(inner, { bg, ink = '#F4F4F7', font = "-apple-system, system-ui, 'SF Pro Text', 'Helvetica Neue', sans-serif" } = {}) {
  return `<div style="width: 430px; height: 932px; position: relative; overflow: hidden; background: ${bg}; color: ${ink}; font-family: ${font}; font-variant-numeric: tabular-nums">
${inner}
<div aria-hidden="true" style="position: absolute; top: 11px; left: 152px; width: 126px; height: 37px; border-radius: 20px; background: #000000; z-index: 20"></div>
<div aria-hidden="true" style="position: absolute; bottom: 8px; left: 145px; width: 140px; height: 5px; border-radius: 3px; background: ${ink}; z-index: 20"></div>
</div>`;
}

const FONT_LINK = (families) => `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous">
<link href="https://fonts.googleapis.com/css2?${families.map((f) => 'family=' + f).join('&amp;')}&amp;display=swap" rel="stylesheet">`;

function boardDoc(title, families, body, { w = 430, h = 932, props = {}, vals = {} } = {}) {
  const dp = JSON.stringify({ ...props, $preview: { width: w, height: h } }).replace(/'/g, '&#39;');
  const valsJs = Object.entries(vals).map(([k, v]) => `      ${JSON.stringify(k)}: ${v}`).join(',\n');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
${families.length ? FONT_LINK(families) : ''}
<style>
body{margin:0}
a{color:inherit;text-decoration:none}
button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;text-align:inherit;cursor:pointer}
</style>
</helmet>
${body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='${dp}'>
class Component extends DCLogic {
  renderVals() {
    const p = this.props;
    return {
${valsJs}
    };
  }
}
</script>
</body>
</html>
`;
}

module.exports = { S, LOGO, MONO, HEAD, LOCAL, blob, ME, OPP, ROWS, SEASON, tier, fmt, C, rCircle, rEllipse, rLine, rRect, rPath, strokePaths, freehand, quadPts, markerLoop, arrowHead, FILTERS, glassBg, logo, head, tabBar, topBar, segmented, closeX, phone, boardDoc };
