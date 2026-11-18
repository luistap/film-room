// Shared parts for the brand page: board tokens, wallpapers, made-up Home Screen neighbors, the
// wordmark for each direction, and small "where it comes from" sketches.
const M = require('./marks');
const { freehand, cubic, roundPoly, rr, f, nid } = M;

const T = { bg: '#0A0A0B', panel: '#141416', panel2: '#1B1B1E', ink: '#F2F2F0', sub: '#C9C9CC', muted: '#8E8E94', line: 'rgba(255,255,255,0.10)', chalk: '#EDEDE4', green: '#30D158' };
const SYS = "-apple-system, system-ui, 'SF Pro Text', 'Helvetica Neue', sans-serif";
const MONO = "'JetBrains Mono', ui-monospace, Menlo, monospace";
const FAMILIES = ['Barlow+Condensed:ital,wght@0,500;0,600;0,700;0,800;1,800', 'JetBrains+Mono:wght@500;700;800', 'Permanent+Marker', 'Caveat:wght@500;600;700',
  'Big+Shoulders+Display:wght@800;900', 'Archivo:wdth,wght@125,800', 'Saira+Condensed:wght@600;700;800', 'Saira+Stencil+One', 'Cabin+Sketch:wght@700'];

const mono = (t, o = {}) => `<span style="font-family: ${MONO}; font-size: ${o.size || 11}px; font-weight: ${o.w || 700}; letter-spacing: 0.08em; text-transform: uppercase; color: ${o.color || T.muted}; ${o.style || ''}">${t}</span>`;
const board = (w, h, inner, o = {}) => `<div style="width: ${w}px; height: ${h}px; position: relative; overflow: hidden; background: ${o.bg || T.bg}; color: ${T.ink}; font-family: ${SYS}">${inner}</div>`;
const abs = (x, y, inner, o = {}) => `<div style="position: absolute; left: ${x}px; top: ${y}px; ${o.w ? `width: ${o.w}px;` : ''} ${o.h ? `height: ${o.h}px;` : ''} ${o.style || ''}">${inner}</div>`;
const head = (label, title, w = 560) => abs(20, 18, `${mono(label, { color: T.ink, size: 11.5 })}<div style="margin-top: 6px; font-size: 22px; line-height: 1.2; font-weight: 700; letter-spacing: -0.2px; color: ${T.ink}">${title}</div>`, { w });
const p = (t, o = {}) => `<div style="font-size: ${o.size || 14.5}px; line-height: ${o.lh || 1.38}; color: ${o.color || T.sub}; ${o.style || ''}">${t}</div>`;
const sec = (label, inner, o = {}) => `<div style="${o.style || ''}">${mono(label, { color: o.labelColor || T.muted })}<div style="margin-top: 5px">${inner}</div></div>`;

// ---------- wallpapers (made up) ----------
const WALL = {
  dark: 'radial-gradient(120% 80% at 12% 8%, #405269 0%, rgba(64,82,105,0) 58%), radial-gradient(90% 80% at 92% 96%, #5A4330 0%, rgba(90,67,48,0) 62%), linear-gradient(165deg, #1F262F 0%, #0C0F13 100%)',
  light: 'radial-gradient(110% 90% at 8% 0%, #F7E7D3 0%, rgba(247,231,211,0) 60%), radial-gradient(100% 90% at 100% 100%, #BCD4EC 0%, rgba(188,212,236,0) 62%), linear-gradient(165deg, #EEF1F4 0%, #C6D2DE 100%)',
  lock: 'radial-gradient(100% 70% at 20% 0%, #2E4A63 0%, rgba(46,74,99,0) 60%), radial-gradient(90% 70% at 100% 100%, #3B2A44 0%, rgba(59,42,68,0) 60%), linear-gradient(170deg, #141A22 0%, #07090C 100%)',
};

// ---------- made-up Home Screen neighbors (abstract glyphs, invented names) ----------
const NB = {
  Scores: { bg: ['#FF9248', '#EE5A1E'], g: (c) => `<circle cx="512" cy="512" r="250" fill="none" stroke="${c}" stroke-width="96"></circle>` },
  Ledger: { bg: ['#4A95FF', '#1E5FE0'], g: (c) => `<path d="${rr(250, 300, 524, 88, 44)} ${rr(250, 468, 400, 88, 44)} ${rr(250, 636, 300, 88, 44)}" fill="${c}"></path>` },
  Radio: { bg: ['#FF6B95', '#DE2F68'], g: (c) => `<circle cx="512" cy="600" r="70" fill="${c}"></circle><path d="M352 470 A220 220 0 0 1 672 470 M262 380 A340 340 0 0 1 762 380" fill="none" stroke="${c}" stroke-width="70" stroke-linecap="round"></path>` },
  Atlas: { bg: ['#33CFC0', '#12978B'], g: (c) => `<path d="${roundPoly([[512, 230], [770, 512], [512, 794], [254, 512]], 40)}" fill="${c}"></path>` },
  Daily: { bg: ['#FFFFFF', '#E6E6EC'], g: (c, dark) => `<path d="${rr(270, 270, 484, 484, 70)}" fill="${dark ? c : '#16161A'}"></path><circle cx="720" cy="300" r="78" fill="${dark ? c : '#FF453A'}"></circle>` },
  Pace: { bg: ['#FFE066', '#F5B800'], g: (c, dark) => `<path d="M250 640 L420 420 L560 560 L780 330" fill="none" stroke="${dark ? c : '#1A1A1A'}" stroke-width="92" stroke-linecap="round" stroke-linejoin="round"></path>` },
  Stack: { bg: ['#34343A', '#121215'], g: (c) => `<path d="${rr(280, 300, 464, 120, 40)}" fill="${c}" opacity="0.55"></path><path d="${rr(280, 452, 464, 120, 40)}" fill="${c}" opacity="0.8"></path><path d="${rr(280, 604, 464, 120, 40)}" fill="${c}"></path>` },
};
function neighbor(name, mode = 'default', size = 60) {
  const n = NB[name], id = nid('n');
  const tinted = mode === 'tintedDark';
  const bg = tinted ? ['#17191D', '#0C0D0F'] : n.bg;
  const glyph = tinted ? 'rgba(111,163,232,0.95)' : '#FFFFFF';
  return `<svg role="img" aria-label="${name} (made-up app)" width="${size}" height="${size}" viewBox="0 0 1024 1024" style="display: block; border-radius: ${f(size * 0.2237)}px; box-shadow: 0 ${f(size * 0.03)}px ${f(size * 0.09)}px rgba(0,0,0,0.28)"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="${bg[0]}"></stop><stop offset="1" stop-color="${bg[1]}"></stop></linearGradient></defs><rect width="1024" height="1024" rx="229" fill="url(#${id})"></rect>${n.g(glyph, tinted)}</svg>`;
}
const appCell = (iconHtml, label, ink = '#FFFFFF') => `<div style="display: flex; flex-direction: column; align-items: center; gap: 5px; width: 76px">${iconHtml}<span style="font-size: 12px; font-weight: 500; color: ${ink}; white-space: nowrap; text-shadow: 0 1px 2px rgba(0,0,0,0.35)">${label}</span></div>`;

// ---------- wordmarks: one typeface and treatment per direction ----------
// scheme: 'dark' (on a dark ground) or 'light'. h = cap height in px (roughly).
const WM = {
  endzone: {
    face: 'Big Shoulders Display 900 (SIL Open Font License)',
    word: (s, h) => `<span style="font-family: 'Big Shoulders Display', 'Barlow Condensed', sans-serif; font-weight: 900; font-size: ${f(h * 1.36)}px; line-height: 0.8; letter-spacing: ${f(h * 0.02)}px; color: ${s === 'dark' ? '#F1F0E8' : '#14201B'}; white-space: nowrap">FILM ROOM</span>`,
    // horizontal lockup, one SVG: the name sits in the ▲'s shoulder, above the line to gain, and
    // the line runs from the field under the whole name (h = cap height in px)
    lockup: (s, h) => {
      const sc = h / 246, fs = 246 * sc / 0.80, tw = 4.22 * fs, tx = 735 * sc, gy = M.EZ_GAIN_Y;
      const gx = M.EZ.half * (gy - 176) / (860 - 176) + 36, x0 = (512 - gx) * sc, W = tx + tw + 4, top = 186 * sc, Hh = (866 - 186) * sc;
      const c = s === 'dark' ? { ink: '#F1F0E8', line: '#30D158' } : { ink: '#14201B', line: '#1E9E48' };
      return `<svg role="img" aria-label="Film Room" width="${f(W)}" height="${f(Hh)}" viewBox="0 ${f(top)} ${f(W)} ${f(Hh)}" style="display: block; overflow: visible"><g transform="scale(${sc})">${M.DRAW.endzone({ ink: c.ink, accent: 'transparent' }, nid('lz'))}</g><text x="${f(tx)}" y="${f(446 * sc)}" font-family="'Big Shoulders Display', sans-serif" font-weight="900" font-size="${f(fs)}" fill="${c.ink}">FILM ROOM</text><path d="${rr(x0, (gy - 28) * sc, tx + tw - x0, 56 * sc, 28 * sc)}" fill="${c.line}"></path></svg>`;
    },
  },
  board: {
    face: 'Barlow Condensed 700 on split-flap tiles (SIL OFL)',
    word: (s, h) => {
      const tile = (ch) => ch === ' ' ? `<span style="width: ${f(h * 0.32)}px"></span>` : `<span style="position: relative; width: ${f(h * 0.78)}px; height: ${f(h * 1.18)}px; border-radius: ${f(h * 0.1)}px; background: linear-gradient(180deg, #232427 0%, #1A1B1D 49%, #0D0D0E 49%, #131416 51%, #0E0F10 100%); display: inline-flex; align-items: center; justify-content: center; font-family: 'Barlow Condensed', sans-serif; font-weight: 700; font-size: ${f(h * 1.04)}px; color: #F4EFE4; line-height: 1; box-shadow: inset 0 1px 0 rgba(255,255,255,0.08)${s === 'light' ? ', 0 1px 2px rgba(0,0,0,0.25)' : ''}">${ch}<span style="position: absolute; left: 0; right: 0; top: calc(50% - ${f(Math.max(1, h * 0.03))}px); height: ${f(Math.max(1.4, h * 0.055))}px; background: #050505"></span></span>`;
      return `<span style="display: inline-flex; gap: ${f(h * 0.08)}px; align-items: center">${[...'FILM ROOM'].map(tile).join('')}</span>`;
    },
    // the same cut as a plain word, for small sizes
    cut: (s, h) => `<span style="position: relative; display: inline-block; font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: ${f(h * 1.38)}px; line-height: 0.82; letter-spacing: ${f(h * 0.03)}px; color: ${s === 'dark' ? '#F4EFE4' : '#141414'}; white-space: nowrap">FILM ROOM<span style="position: absolute; left: -2px; right: -2px; top: 49%; height: ${f(Math.max(1.2, h * 0.07))}px; background: ${s === 'dark' ? '#0A0A0B' : '#F4F3EF'}"></span></span>`,
    lockup: (s, h) => `<div style="display: inline-flex; align-items: center; gap: ${f(h * 0.35)}px">${M.mark('board', 'default', h * 1.9)}${WM.board.word(s, h)}</div>`,
    small: (s, h) => `<div style="display: inline-flex; align-items: center; gap: ${f(h * 0.3)}px">${M.mark('board', 'default', h * 2.1)}${WM.board.cut(s, h)}</div>`,
  },
  tape: {
    face: 'Archivo Expanded 800 + JetBrains Mono edge print (SIL OFL)',
    word: (s, h) => `<span style="font-family: 'Archivo', sans-serif; font-stretch: 125%; font-weight: 800; font-size: ${f(h * 1.36)}px; line-height: 0.82; letter-spacing: ${f(-h * 0.01)}px; color: ${s === 'dark' ? '#F2EBDC' : '#1B1712'}; white-space: nowrap">FILM ROOM</span>`,
    edge: (s, h, n = 3) => {
      const ink = s === 'dark' ? '#F2EBDC' : '#1B1712', bg = s === 'dark' ? '#0C0907' : '#F4F3EF';
      const holes = Array.from({ length: 22 }, () => `<span style="width: ${f(h * 0.2)}px; height: ${f(h * 0.15)}px; border-radius: 2px; background: ${bg}; flex-shrink: 0"></span>`).join('');
      return `<div style="display: inline-flex; flex-direction: column; gap: ${f(h * 0.08)}px; background: ${ink}; padding: ${f(h * 0.08)}px ${f(h * 0.12)}px; border-radius: 3px; overflow: hidden; max-width: 100%"><div style="display: flex; gap: ${f(h * 0.2)}px">${holes}</div><div style="font-family: ${MONO}; font-weight: 800; font-size: ${f(h * 0.3)}px; letter-spacing: 0.12em; color: ${bg}; white-space: nowrap">▲ FILM ROOM ▲ WK 11 ▲ FILM ROOM ▲ WK 11 ▲ FILM ROOM ▲</div><div style="display: flex; gap: ${f(h * 0.2)}px">${holes}</div></div>`;
    },
    lockup: (s, h) => `<div style="display: inline-flex; align-items: center; gap: ${f(h * 0.25)}px">${M.mark('tape', s === 'dark' ? M.PAL.tape.default : { ink: '#1B1712', sub: '#4E463B', shade: '#000' }, h * 2.4)}${WM.tape.word(s, h)}</div>`,
  },
  lights: {
    face: 'Saira Condensed 800; the O’s are the lamps (SIL OFL)',
    word: (s, h) => {
      const ink = s === 'dark' ? '#F4F1EA' : '#151A2B';
      const lamp = (on) => `<span style="display: inline-block; width: ${f(h * 0.98)}px; height: ${f(h * 0.98)}px; border-radius: 50%; background: ${on ? '#FFE9AE' : 'transparent'}; box-shadow: ${on ? `0 0 ${f(h * 0.5)}px rgba(255,214,120,${s === 'dark' ? 0.55 : 0.35})` : 'none'}; border: ${on && s === 'dark' ? '0' : `${f(h * 0.14)}px solid ${ink}`}; box-sizing: border-box; margin: 0 ${f(h * 0.05)}px; vertical-align: ${f(-h * 0.01)}px"></span>`;
      return `<span style="font-family: 'Saira Condensed', sans-serif; font-weight: 800; font-size: ${f(h * 1.38)}px; line-height: 0.8; letter-spacing: ${f(h * 0.05)}px; color: ${ink}; white-space: nowrap; display: inline-flex; align-items: center">FILM&nbsp;R${lamp(true)}${lamp(true)}M</span>`;
    },
    lockup: (s, h) => `<div style="display: inline-flex; align-items: center; gap: ${f(h * 0.3)}px">${M.mark('lights', s === 'dark' ? M.PAL.lights.default : { housing: '#1F2638', ink: '#FFF0C8', off: '#3D465C', beam: 'rgba(31,38,56,0.14)' }, h * 2.3)}${WM.lights.word(s, h)}</div>`,
  },
  telestrator: {
    face: 'Barlow Condensed 800 italic + a perfect-freehand marker stroke (SIL OFL, MIT)',
    word: (s, h) => {
      const ink = s === 'dark' ? '#FFFFFF' : '#111111';
      const fs = h / 0.70, W = 3.74 * fs, base = h * 1.02, pad = h * 0.08;
      // a plain marker underline under ROOM (straight, tapered, no arrowhead: a curved arrow under a name reads as another company's logo)
      const pts = Array.from({ length: 16 }, (_, i) => { const t = i / 15; return [W * (0.5 + 0.52 * t), base + h * (0.34 - 0.1 * t) + Math.sin(t * 9) * h * 0.012, 0.5]; });
      const d = freehand(pts, { size: h * 0.15, thinning: 0.3, taperStart: h * 0.5, taperEnd: h * 0.9 });
      return `<svg role="img" aria-label="Film Room" width="${f(W * 1.16)}" height="${f(base + h * 0.62)}" viewBox="0 0 ${f(W * 1.16)} ${f(base + h * 0.62)}" style="display: block; overflow: visible"><text x="${f(pad)}" y="${f(base)}" font-family="'Barlow Condensed', sans-serif" font-style="italic" font-weight="800" font-size="${f(fs)}" fill="${ink}">FILM ROOM</text><path d="${d}" fill="${ink}"></path></svg>`;
    },
    lockup: (s, h) => `<div style="display: inline-flex; align-items: flex-start; gap: ${f(h * 0.35)}px">${M.mark('telestrator', s === 'dark' ? { ink: '#FFFFFF', sub: 'transparent', faint: 'transparent' } : { ink: '#111111', sub: 'transparent', faint: 'transparent' }, h * 2.1, { vb: '150 150 760 760' })}<div style="padding-top: ${f(h * 0.25)}px">${WM.telestrator.word(s, h)}</div></div>`,
  },
  tally: {
    face: 'Cabin Sketch 700 (SIL OFL); the mark in chalk and marker',
    word: (s, h) => `<span style="font-family: 'Cabin Sketch', 'Barlow Condensed', cursive; font-weight: 700; font-size: ${f(h * 1.42)}px; line-height: 0.85; letter-spacing: ${f(h * 0.02)}px; color: ${s === 'dark' ? '#EDEDE4' : '#1F3A8A'}; white-space: nowrap">Film Room</span>`,
    lockup: (s, h) => `<div style="display: inline-flex; align-items: center; gap: ${f(h * 0.2)}px">${M.mark('tally', s === 'dark' ? { ink: '#FFFFFF', sub: '#E7E6DC', chalk: true } : { ink: '#1F3A8A', sub: '#1F3A8A', chalk: true }, h * 2.2)}${WM.tally.word(s, h)}</div>`,
  },
  slate: {
    face: 'Saira Stencil One (SIL OFL): stencil type, like a road case',
    word: (s, h) => `<span style="font-family: 'Saira Stencil One', 'Barlow Condensed', sans-serif; font-weight: 400; font-size: ${f(h * 1.4)}px; line-height: 0.82; letter-spacing: ${f(h * 0.04)}px; color: ${s === 'dark' ? '#F3EEE3' : '#1E2622'}; white-space: nowrap">FILM ROOM</span>`,
    lockup: (s, h) => `<div style="display: inline-flex; align-items: center; gap: ${f(h * 0.25)}px">${M.mark('slate', s === 'dark' ? { ...M.PAL.slate.default, board: '#2E3A35' } : M.PAL.slate.default, h * 2.3)}${WM.slate.word(s, h)}</div>`,
  },
};

module.exports = { T, SYS, MONO, FAMILIES, mono, board, abs, head, p, sec, WALL, NB, neighbor, appCell, WM };
