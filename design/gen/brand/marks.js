// Brand · Logo directions (canvas page b1). The seven marks, drawn as real SVG in a 1024 × 1024 icon
// space, and the app icon in iOS 26/27's six appearances (default, dark, clear light/dark, tinted
// light/dark). Every mark is built from a few filled shapes with roles (ink, sub, accent, ...) so the
// clear and tinted appearances can map each role to white or the tint at a set opacity, the way
// Icon Composer's per-layer opacity does. Holes (sprockets, the split-flap gap) are masks, so they
// stay holes over glass.
const { getStroke } = require('../sysgen/node_modules/perfect-freehand');

let uid = 0;
const nid = (p) => `${p}${uid++}`;
const f = (n) => (Math.round(n * 10) / 10).toString();

function freehand(points, o = {}) {
  const outline = getStroke(points, { size: o.size || 60, thinning: o.thinning ?? 0.35, smoothing: o.smoothing ?? 0.62, streamline: o.streamline ?? 0.45,
    simulatePressure: o.simulatePressure ?? false, start: { taper: o.taperStart ?? 0, cap: true }, end: { taper: o.taperEnd ?? 0, cap: true }, last: true });
  if (!outline.length) return '';
  const d = outline.reduce((acc, [x0, y0], i, arr) => { const [x1, y1] = arr[(i + 1) % arr.length]; acc.push(f(x0), f(y0), f((x0 + x1) / 2), f((y0 + y1) / 2)); return acc; }, ['M', f(outline[0][0]), f(outline[0][1]), 'Q']);
  return d.join(' ') + ' Z';
}
// sample a cubic bezier into pressure points
function cubic(p0, p1, p2, p3, n = 40, pr = () => 0.5) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; pts.push([u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1], pr(t)]); }
  return pts;
}
// rounded polygon path (corner radius r) through points
function roundPoly(pts, r) {
  const n = pts.length; let d = '';
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
    const va = [a[0] - p[0], a[1] - p[1]], vb = [b[0] - p[0], b[1] - p[1]];
    const la = Math.hypot(...va), lb = Math.hypot(...vb);
    const rr = Math.min(r, la / 2, lb / 2);
    const s = [p[0] + va[0] / la * rr, p[1] + va[1] / la * rr], e = [p[0] + vb[0] / lb * rr, p[1] + vb[1] / lb * rr];
    d += `${i ? 'L' : 'M'}${f(s[0])} ${f(s[1])} Q${f(p[0])} ${f(p[1])} ${f(e[0])} ${f(e[1])} `;
  }
  return d + 'Z';
}
const rr = (x, y, w, h, r) => `M${f(x + r)} ${f(y)} H${f(x + w - r)} Q${f(x + w)} ${f(y)} ${f(x + w)} ${f(y + r)} V${f(y + h - r)} Q${f(x + w)} ${f(y + h)} ${f(x + w - r)} ${f(y + h)} H${f(x + r)} Q${f(x)} ${f(y + h)} ${f(x)} ${f(y + h - r)} V${f(y + r)} Q${f(x)} ${f(y)} ${f(x + r)} ${f(y)} Z`;
// rotated rect as a polygon
function rrect(cx, cy, w, h, ang, r = 6) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const pts = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
  return roundPoly(pts, r);
}

// ---------- 1 · End Zone: the field seen from the end-zone camera; the sidelines meet in a ▲ ----------
const EZ = (() => {
  const A = [512, 176], yB = 860, half = 414;
  const tri = roundPoly([A, [512 + half, yB], [512 - half, yB]], 46);
  // yard lines in perspective: y = horizon + span / (1 + i * s); gap widths shrink the same way
  const L = [];
  for (let i = 1; i < 4; i++) { const k = 1 / (1 + i * 0.55); L.push({ y: A[1] + (yB - A[1]) * k, k }); }
  const xAt = (y) => half * (y - A[1]) / (yB - A[1]);
  return { A, yB, half, tri, L, xAt };
})();
function endzone(c, id) {
  const { tri, L, xAt } = EZ;
  const gain = L[1];
  const gap = (l, w) => `<rect x="0" y="${f(l.y - w / 2)}" width="1024" height="${f(w)}" fill="black"></rect>`;
  const gw = 56, ext = 36, gx = xAt(gain.y) + ext;
  return `<defs><mask id="${id}m" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024"><rect width="1024" height="1024" fill="white"></rect>${gap(L[0], 30)}${gap(L[2], 20)}<rect x="0" y="${f(gain.y - gw / 2 - 18)}" width="1024" height="${f(gw + 36)}" fill="black"></rect></mask></defs>
<path d="${tri}" fill="${c.ink}" mask="url(#${id}m)"></path>
<path d="${rr(512 - gx, gain.y - gw / 2, gx * 2, gw, gw / 2)}" fill="${c.accent}"></path>`;
}

// ---------- 2 · The Board: one split-flap card mid-week, showing the call ----------
function board(c, id) {
  const X = 176, Y = 150, W = 672, H = 712, gap = 18, mid = Y + H / 2;
  const tri = roundPoly([[512, 270], [714, 736], [310, 736]], 28);
  return `<defs><mask id="${id}m" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024"><rect width="1024" height="1024" fill="white"></rect><rect x="0" y="${mid - gap / 2}" width="1024" height="${gap}" fill="black"></rect></mask>
<linearGradient id="${id}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.flapTop}"></stop><stop offset="1" stop-color="${c.flapMid}"></stop></linearGradient>
<linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.flapMid2}"></stop><stop offset="1" stop-color="${c.flapBot}"></stop></linearGradient></defs>
<g mask="url(#${id}m)">
<path d="${rr(X + 22, Y + H - 40, W - 44, 64, 34)}" fill="${c.stack}"></path>
<path d="${rr(X, Y, W, H / 2 + 40, 64)}" fill="url(#${id}t)"></path>
<path d="${rr(X, mid - 40, W, H / 2 + 40, 64)}" fill="url(#${id}b)"></path>
<path d="${tri}" fill="${c.ink}"></path>
</g>
<path d="${rr(X - 30, mid - 26, 52, 52, 14)}" fill="${c.pin}"></path><path d="${rr(X + W - 22, mid - 26, 52, 52, 14)}" fill="${c.pin}"></path>`;
}

// ---------- 3 · The Tape: a strip of film that runs like a ticker ----------
const TP = (() => {
  const P = [[178, 812], [446, 532], [584, 636], [846, 262]], W = 196;
  const seg = [];
  for (let i = 0; i < P.length - 1; i++) {
    const [a, b] = [P[i], P[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-u[1], u[0]];
    seg.push({ a, b, L, u, n, ang: Math.atan2(u[1], u[0]) });
  }
  // sprocket holes along both edges of each segment
  const holes = [];
  seg.forEach((s, i) => {
    const pad = i === 1 ? 70 : 64, step = 58;
    for (let t = pad; t <= s.L - pad + 1; t += step) {
      for (const side of [-1, 1]) {
        const cx = s.a[0] + s.u[0] * t + s.n[0] * side * (W / 2 - 30), cy = s.a[1] + s.u[1] * t + s.n[1] * side * (W / 2 - 30);
        holes.push(rrect(cx, cy, 30, 24, s.ang, 7));
      }
    }
  });
  return { P, W, seg, holes };
})();
function tape(c, id) {
  const { P, W, seg, holes } = TP;
  const line = (a, b) => `M${f(a[0])} ${f(a[1])} L${f(b[0])} ${f(b[1])}`;
  // the middle segment is the back of the tape (darker), drawn over the joins
  const crease = (s1, s2, at) => {
    const bis = [s1.n[0] + s2.n[0], s1.n[1] + s2.n[1]], L = Math.hypot(...bis), h = W / 2 / Math.cos(Math.acos(Math.max(-1, Math.min(1, s1.n[0] * s2.n[0] + s1.n[1] * s2.n[1]))) / 2);
    return `M${f(at[0] - bis[0] / L * h)} ${f(at[1] - bis[1] / L * h)} L${f(at[0] + bis[0] / L * h)} ${f(at[1] + bis[1] / L * h)}`;
  };
  return `<defs><mask id="${id}m" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024"><rect width="1024" height="1024" fill="white"></rect>${holes.map((h) => `<path d="${h}" fill="black"></path>`).join('')}</mask></defs>
<g mask="url(#${id}m)">
<path d="M${P.map((p) => `${f(p[0])} ${f(p[1])}`).join(' L')}" fill="none" stroke="${c.ink}" stroke-width="${W}" stroke-linejoin="miter" stroke-miterlimit="4" stroke-linecap="butt"></path>
<path d="${line(seg[1].a, seg[1].b)}" fill="none" stroke="${c.sub}" stroke-width="${W}" stroke-linecap="butt"></path>
</g>`;
}

// ---------- 4 · Lights: a stadium light bank; lit lamps count the signals that agree ----------
function lights(c, id) {
  // four columns = four signals; three are lit, so this is a call
  const X = 206, Y = 160, W = 612, H = 470, cols = 4, rows = 3, r = 56;
  const lamps = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = X + 96 + i * ((W - 192) / (cols - 1)), y = Y + 96 + j * ((H - 192) / (rows - 1));
    lamps.push(`<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${i < 3 ? c.ink : c.off}"></circle>`);
  }
  return `<defs><linearGradient id="${id}beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.beam}" stop-opacity="1"></stop><stop offset="1" stop-color="${c.beam}" stop-opacity="0"></stop></linearGradient></defs>
<path d="M${X + 30} ${Y + H - 40} L${X + W - 150} ${Y + H - 40} L${X + W - 40} 1024 L${X - 170} 1024 Z" fill="url(#${id}beam)"></path>
<path d="${rr(X, Y, W, H, 74)}" fill="${c.housing}"></path>${lamps.join('')}
<path d="${rr(484, Y + H - 8, 56, 262, 20)}" fill="${c.housing}"></path>`;
}

// ---------- 5 · The Telestrator: circle the player, draw where he goes ----------
const TL = (() => {
  // one continuous gesture: a loop around the player, then a wheel route (out flat, then upfield)
  const pts = [];
  const cx = 330, cy = 700, r = 122;
  for (let i = 0; i <= 46; i++) { const t = -0.62 * Math.PI + (i / 46) * 1.78 * Math.PI; pts.push([cx + Math.cos(t) * r * (1 + 0.03 * Math.sin(i * 0.6)), cy + Math.sin(t) * r * 0.86, 0.6]); }
  const last = pts[pts.length - 1];
  const route = cubic(last, [560, 860], [800, 780], [784, 300], 36, (t) => 0.6 - 0.15 * t);
  const gesture = freehand(pts.concat(route.slice(1)), { size: 60, thinning: 0.22, taperStart: 70, taperEnd: 0 });
  const tip = [784, 228];
  const arrow = freehand(cubic([676, 344], [712, 304], [750, 262], tip, 12).concat(cubic(tip, [818, 262], [856, 304], [892, 344], 12).slice(1)), { size: 64, thinning: 0.18, taperStart: 34, taperEnd: 34 });
  return { gesture, arrow, cx, cy };
})();
function telestrator(c, id) {
  return `<path d="M60 980 L520 40 M300 1060 L760 120 M560 1120 L1020 180" stroke="${c.faint}" stroke-width="16" fill="none"></path>
<path d="${TL.gesture}" fill="${c.ink}"></path><path d="${TL.arrow}" fill="${c.ink}"></path>`;
}

// ---------- 6 · The Tally: four chalk strokes, closed by the marker ----------
const TY = (() => {
  const bars = [[340, 286, 330, 742], [452, 270, 448, 748], [566, 280, 560, 736], [680, 268, 682, 746]].map(([x0, y0, x1, y1], i) =>
    freehand(cubic([x0, y0], [x0 + (i % 2 ? 6 : -6), y0 + 150], [x1 + (i % 2 ? -5 : 5), y1 - 150], [x1, y1], 18), { size: 70, thinning: 0.12, taperStart: 8, taperEnd: 12 }));
  const slash = freehand(cubic([236, 660], [420, 586], [600, 470], [792, 356], 24, (t) => 0.4 + 0.5 * Math.sin(Math.PI * t)), { size: 82, thinning: 0.32, simulatePressure: false, taperStart: 30, taperEnd: 70 });
  return { bars, slash };
})();
function tally(c, id) {
  return `<defs><filter id="${id}k" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.22" numOctaves="2" seed="5" result="n"></feTurbulence><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 3.2 -0.35" result="m"></feColorMatrix><feComposite in="SourceGraphic" in2="m" operator="in"></feComposite></filter></defs>
<g ${c.chalk ? `filter="url(#${id}k)"` : ''}>${TY.bars.map((d) => `<path d="${d}" fill="${c.sub}"></path>`).join('')}</g>
<path d="${TY.slash}" fill="${c.ink}"></path>`;
}

// ---------- 7 · The Slate: the film slate was a chalkboard; the play is chalked on it ----------
function slate(c, id) {
  const X = 196, W = 632, top = 382, H = 470;
  const stripes = (y0, h, ang) => { let d = ''; for (let i = -2; i < 9; i++) { const x = X + i * 96; d += `M${x} ${y0 + h} L${x + 54} ${y0} L${x + 108} ${y0} L${x + 54} ${y0 + h} Z `; } return d; };
  const stickY = 250, stickH = 92;
  const tri = roundPoly([[512, 506], [610, 712], [414, 712]], 16);
  // in clear and tinted the stripes are cut out (holes), so they still read when everything is one ink
  if (c.mono) {
    return `<defs><mask id="${id}h" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024"><rect width="1024" height="1024" fill="white"></rect><path d="${stripes(top, 88)}" fill="black"></path></mask><mask id="${id}k" maskUnits="userSpaceOnUse" x="-200" y="0" width="1424" height="1024"><rect x="-200" width="1424" height="1024" fill="white"></rect><path d="${stripes(stickY, stickH)}" fill="black"></path></mask><clipPath id="${id}a"><path d="${rr(X, top, W, 88, 22)}"></path></clipPath></defs>
<path d="${rr(X, top, W, H, 44)}" fill="${c.board}"></path>
<g clip-path="url(#${id}a)"><rect x="${X}" y="${top}" width="${W}" height="88" fill="${c.ink}" mask="url(#${id}h)"></rect></g>
<g transform="rotate(-13 ${X + 20} ${stickY + stickH})"><path d="${rr(X, stickY, W, stickH, 22)}" fill="${c.ink}" mask="url(#${id}k)"></path></g>
`;
  }
  return `<defs><clipPath id="${id}a"><path d="${rr(X, top, W, 88, 22)}"></path></clipPath><clipPath id="${id}b"><path d="${rr(X, stickY, W, stickH, 22)}"></path></clipPath></defs>
<path d="${rr(X, top, W, H, 44)}" fill="${c.board}"></path>
<g clip-path="url(#${id}a)"><rect x="${X}" y="${top}" width="${W}" height="88" fill="${c.ink}"></rect><path d="${stripes(top, 88)}" fill="${c.board}"></path></g>
<g transform="rotate(-13 ${X + 20} ${stickY + stickH})"><path d="${rr(X, stickY, W, stickH, 22)}" fill="${c.ink}"></path><g clip-path="url(#${id}b)"><path d="${stripes(stickY, stickH)}" fill="${c.board}"></path></g></g>
`;
}
function slateRest(c, id) {
  const X = 196, W = 632, stickY = 250, stickH = 92;
  const tri = roundPoly([[512, 506], [610, 712], [414, 712]], 16);
  return `<path d="M${X + 56} 762 H${X + W - 56}" stroke="${c.chalk}" stroke-width="12" stroke-linecap="round"></path>
<path d="${tri}" fill="${c.mark}"></path>
<circle cx="${X + 26}" cy="${stickY + stickH + 6}" r="22" fill="${c.pin}"></circle>`;
}
const slateAll = (c, id) => slate(c, id) + slateRest(c, id);

const DRAW = { endzone, board, tape, lights, telestrator, tally, slate: slateAll };

// ---------- palettes: default and dark per mark; roles get an opacity for clear and tinted ----------
const PAL = {
  endzone: { default: { bg: ['#22332D', '#0D1714'], field: 'rgba(0,0,0,0.22)', ink: '#F1F0E8', accent: '#30D158' }, dark: { bg: ['#111A17', '#040706'], field: 'rgba(0,0,0,0.3)', ink: '#DCDBD2', accent: '#34D65C' }, alpha: { ink: 0.72, accent: 1, field: 0.06 } },
  board: { default: { bg: ['#34322F', '#1D1C1A'], ink: '#F4EFE4', flapTop: '#1E1F22', flapMid: '#17181A', flapMid2: '#121315', flapBot: '#0B0C0D', stack: '#0A0A0B', pin: '#5A5853' },
    dark: { bg: ['#1C1B1A', '#0A0A09'], ink: '#E6E1D6', flapTop: '#18191B', flapMid: '#121315', flapMid2: '#0F1011', flapBot: '#08090A', stack: '#050505', pin: '#45433F' },
    alpha: { ink: 1, flapTop: 0.3, flapMid: 0.26, flapMid2: 0.22, flapBot: 0.18, stack: 0.14, pin: 0.5 } },
  tape: { default: { bg: ['#211A14', '#0C0907'], ink: '#F2EBDC', sub: '#D3C8B2', shade: '#8F846F' }, dark: { bg: ['#120E0B', '#050403'], ink: '#E2DACA', sub: '#B9AE98', shade: '#6E6553' }, alpha: { ink: 1, sub: 0.62, shade: 0.3 } },
  lights: { default: { bg: ['#1A2138', '#090C16'], housing: '#323A50', ink: '#FFF4D6', off: '#464F66', beam: 'rgba(255,244,214,0.16)' }, dark: { bg: ['#0E1220', '#04050A'], housing: '#1E2333', ink: '#F4E9CC', off: '#2C3242', beam: 'rgba(244,233,204,0.10)' }, alpha: { housing: 0.24, ink: 1, off: 0.3, beam: 0.12 } },
  telestrator: { default: { bg: ['#14504F', '#082A2B'], ink: '#FFFFFF', sub: 'rgba(255,255,255,0.42)', faint: 'rgba(255,255,255,0.07)' }, dark: { bg: ['#0C2223', '#030B0B'], ink: '#F2F2EE', sub: 'rgba(242,242,238,0.38)', faint: 'rgba(255,255,255,0.05)' }, alpha: { ink: 1, sub: 0.4, faint: 0.08 } },
  tally: { default: { bg: ['#3A4842', '#1E2824'], ink: '#FFFFFF', sub: '#E7E6DC', chalk: true }, dark: { bg: ['#1C2421', '#0A0F0D'], ink: '#F2F2EE', sub: '#C9C8BE', chalk: true }, alpha: { ink: 1, sub: 0.55 } },
  slate: { default: { bg: ['#F3EEE3', '#DCD3C2'], board: '#26302C', ink: '#F3EEE3', chalk: 'rgba(240,238,228,0.5)', mark: '#F3F1E8', pin: '#9C9483' }, dark: { bg: ['#2A2723', '#12110F'], board: '#0E1311', ink: '#E8E2D5', chalk: 'rgba(232,226,213,0.4)', mark: '#ECE9DF', pin: '#6B655A' }, alpha: { board: 0.3, ink: 1, chalk: 0.45, mark: 1, pin: 0.6 } },
};

const TINT = '#3F7FD0'; // an example tint (people pick their own)
const MODES = {
  default: { label: 'Default' }, dark: { label: 'Dark' }, clearLight: { label: 'Clear light', wall: 'light' }, clearDark: { label: 'Clear dark' },
  tintedLight: { label: 'Tinted light', wall: 'light' }, tintedDark: { label: 'Tinted dark' },
};
function colorsFor(key, mode) {
  const P = PAL[key];
  if (mode === 'default' || mode === 'dark') return P[mode];
  const out = { chalk: false, mono: true };
  const white = mode === 'clearLight' ? [255, 255, 255] : mode === 'clearDark' ? [255, 255, 255] : mode === 'tintedLight' ? [255, 255, 255] : [111, 163, 232];
  const k = mode === 'clearDark' ? 0.86 : mode === 'tintedDark' ? 1 : 0.96;
  for (const [role, a] of Object.entries(P.alpha)) out[role] = `rgba(${white.join(',')},${(a * k).toFixed(2)})`;
  return out;
}
const BG = {
  clearLight: 'rgba(255,255,255,0.20)', clearDark: 'rgba(28,28,30,0.38)', tintedLight: [TINT, '#2E62A8'], tintedDark: ['#16181C', '#0B0C0E'],
};

// the app icon: a squircle-ish tile, background layer, the mark, and a soft system-style rim light
function icon(key, mode = 'default', size = 120, o = {}) {
  const id = nid('i');
  const c = colorsFor(key, mode);
  const bg = BG[mode] || PAL[key][mode].bg;
  const clear = mode.startsWith('clear');
  const fill = Array.isArray(bg) ? `url(#${id}g)` : bg;
  const grad = Array.isArray(bg) ? `<linearGradient id="${id}g" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="${bg[0]}"></stop><stop offset="1" stop-color="${bg[1]}"></stop></linearGradient>` : '';
  const R = 229; // ≈ 22.37% of 1024
  const rim = `<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity="${clear ? 0.75 : 0.32}"></stop><stop offset="0.35" stop-color="#FFFFFF" stop-opacity="0.04"></stop><stop offset="0.7" stop-color="#FFFFFF" stop-opacity="0.02"></stop><stop offset="1" stop-color="#FFFFFF" stop-opacity="${clear ? 0.45 : 0.16}"></stop></linearGradient>`;
  const label = o.label || `App icon, ${MODES[mode].label}`;
  const blur = clear ? 'backdrop-filter: blur(14px) saturate(160%); -webkit-backdrop-filter: blur(14px) saturate(160%);' : '';
  return `<svg role="img" aria-label="${label}" width="${size}" height="${size}" viewBox="0 0 1024 1024" style="display: block; flex-shrink: 0; border-radius: ${f(size * 0.2237)}px; ${blur} ${o.shadow === false ? '' : `box-shadow: 0 ${f(size * 0.03)}px ${f(size * 0.09)}px rgba(0,0,0,0.28);`}"><defs>${grad}${rim}</defs><rect width="1024" height="1024" rx="${R}" fill="${fill}"></rect>${DRAW[key](c, id)}<rect x="6" y="6" width="1012" height="1012" rx="${R - 6}" fill="none" stroke="url(#${id}r)" stroke-width="${clear ? 12 : 9}"></rect></svg>`;
}
// the mark alone (no tile), in one color scheme: on dark, on light, or a single ink
function mark(key, scheme = 'dark', size = 200, o = {}) {
  const id = nid('m');
  const P = PAL[key];
  let c;
  if (scheme === 'dark') c = { ...P.dark, ...(o.c || {}) };
  else if (scheme === 'default') c = { ...P.default };
  else if (scheme === 'light') c = { ...P.light, ...(o.c || {}) };
  else c = { ...scheme };
  const vb = o.vb || '0 0 1024 1024';
  return `<svg role="img" aria-label="${o.label || 'Mark'}" width="${size}" height="${o.h || size}" viewBox="${vb}" style="display: block; flex-shrink: 0; overflow: visible">${DRAW[key](c, id)}</svg>`;
}

const EZ_GAIN_Y = EZ.L[1].y;
module.exports = { DRAW, PAL, MODES, TINT, icon, mark, colorsFor, freehand, cubic, roundPoly, rr, nid, f, EZ, EZ_GAIN_Y, TL, TY, TP };
