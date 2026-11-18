// Brand page b2 (Sticks and badges): two avenues Luis asked for on Nov 18.
//   A · the sticks: the chain crew's first-down markers (two rods, ten yards of chain, the down box)
//       crossed with the film room (game tape, the slate).
//   B · the badge: a sports emblem (silhouette, a banner with the name, a football), the layout of
//       ESPN Fantasy's shield, in a silhouette of our own.
// Same 1024 × 1024 icon space and role/opacity scheme as marks.js: every shape is filled with a role
// (ink, accent, ...) so clear and tinted can map each role to white or the tint at an opacity. The new
// marks are added to marks.js's DRAW and PAL, so M.icon and M.mark draw them too.
const M = require('./marks');
const { f, rr, roundPoly, nid } = M;

// ---------- shared pieces ----------
const COL = {
  orange: '#FF5B1F', orangeDk: '#C8410E', chalk: '#F3EEE3', cream: ['#F3EEE3', '#DCD3C2'], slate: '#26302C', slateDk: '#1A211E',
  turf: ['#18402C', '#08170F'], yellow: '#FFD23F', brown: '#8C4A27', brownHi: '#A65A31', ink: '#121614',
};
const STACK = "'Big Shoulders Display', 'Barlow Condensed', sans-serif";
const VARSITY = "'Graduate', 'Saira Condensed', serif";
const STENCIL = "'Saira Stencil One', 'Barlow Condensed', sans-serif";
const CHALK = "'Cabin Sketch', cursive";

// a football seen from the side: two circular arcs tip to tip, drawn at the origin pointing right
function ballD(L, H) {
  const r = ((L / 2) ** 2 + (H / 2) ** 2) / H;
  return `M${f(-L / 2)} 0 A${f(r)} ${f(r)} 0 0 1 ${f(L / 2)} 0 A${f(r)} ${f(r)} 0 0 1 ${f(-L / 2)} 0 Z`;
}
// the ball with laces and stripes; o.laces: 'plain' | 'sprocket' (the seam is a strip of film)
function football(c, id, cx, cy, L, H, ang = 0, o = {}) {
  const k = nid(id + 'b');
  const ball = ballD(L, H);
  const sx = L * 0.3, sw = L * 0.05, bend = L * 0.018;
  const stripe = (x, s) => `M${f(x)} ${f(-H)} Q${f(x + s * bend)} 0 ${f(x)} ${f(H)} L${f(x + s * sw)} ${f(H)} Q${f(x + s * (sw + bend))} 0 ${f(x + s * sw)} ${f(-H)} Z`;
  const stripes = o.stripes === false || !c.stripe ? '' : `<g clip-path="url(#${k}c)"><path d="${stripe(sx, 1)} ${stripe(-sx, -1)}" fill="${c.stripe}"></path></g>`;
  const lw = L * 0.34, lh = Math.max(L * 0.032, 9);
  let laces = '';
  if (o.laces === 'sprocket') {
    // the seam as a short strip of film: a bar with square holes (masked, so they stay holes over glass)
    const bw = L * 0.4, bh = H * 0.2, n = 5, hw = bw / (n * 1.9), hh = bh * 0.48;
    const holes = Array.from({ length: n }, (_, i) => `<path d="${rr(-bw / 2 + bw * (i + 0.5) / n - hw / 2, -hh / 2, hw, hh, hw * 0.22)}" fill="black"></path>`).join('');
    laces = `<mask id="${k}s" maskUnits="userSpaceOnUse" x="${f(-L)}" y="${f(-H)}" width="${f(2 * L)}" height="${f(2 * H)}"><rect x="${f(-L)}" y="${f(-H)}" width="${f(2 * L)}" height="${f(2 * H)}" fill="white"></rect>${holes}</mask><path d="${rr(-bw / 2, -bh / 2, bw, bh, bh * 0.22)}" fill="${c.lace}" mask="url(#${k}s)"></path>`;
  } else if (o.laces !== false) {
    const n = 6, th = H * 0.2, tw = Math.max(L * 0.026, 8);
    laces = `<path d="${rr(-lw / 2, -lh / 2, lw, lh, lh / 2)}" fill="${c.lace}"></path>` + Array.from({ length: n }, (_, i) => `<path d="${rr(-lw / 2 + lw * (i + 0.5) / n - tw / 2, -th / 2, tw, th, tw / 2)}" fill="${c.lace}"></path>`).join('');
  }
  const shine = c.shine ? `<g clip-path="url(#${k}c)"><path d="M${f(-L * 0.42)} ${f(-H * 0.18)} Q${f(-L * 0.1)} ${f(-H * 0.52)} ${f(L * 0.34)} ${f(-H * 0.3)}" fill="none" stroke="${c.shine}" stroke-width="${f(H * 0.07)}" stroke-linecap="round"></path></g>` : '';
  return `<g transform="translate(${f(cx)} ${f(cy)}) rotate(${f(ang)})"><defs><clipPath id="${k}c"><path d="${ball}"></path></clipPath></defs>${o.rim ? `<path d="${ball}" fill="none" stroke="${o.rim}" stroke-width="${o.rimW || 28}" stroke-linejoin="round"></path>` : ''}<path d="${ball}" fill="${c.ball}"></path>${shine}${stripes}${laces}</g>`;
}

// a first-down stick: the orange marker on top of a pole
function stick(c, x, yTop, yBot, o = {}) {
  const pw = o.pw || 150, ph = o.ph || 176, w = o.w || 30;
  const pole = `<path d="${rr(x - w / 2, yTop + ph - 10, w, yBot - yTop - ph + 10, Math.min(w / 2, 8))}" fill="${c.pole}"></path>`;
  const band = o.band && c.band ? `<path d="${rr(x - pw / 2, yTop + ph * 0.62, pw, ph * 0.12, 0)}" fill="${c.band}"></path>` : '';
  return `${pole}<path d="${rr(x - pw / 2, yTop, pw, ph, o.r ?? 22)}" fill="${c.accent}"></path>${band}`;
}

// a chain along a quadratic curve: alternating rings and edge-on links
function chain(c, p0, p1, p2, o = {}) {
  const N = 400, pts = [];
  for (let i = 0; i <= N; i++) { const t = i / N, u = 1 - t; pts.push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]); }
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = acc[acc.length - 1], link = o.link || 46, th = o.th || 15;
  const at = (s) => { let i = acc.findIndex((a) => a >= s); if (i <= 0) i = 1; const a = pts[i - 1], b = pts[i]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI }; };
  const n = Math.floor(total / (link * 0.78));
  let out = '';
  for (let i = 0; i < n; i++) {
    const s = (i + 0.5) * total / n, q = at(s);
    if (i % 2 === 0) out += `<g transform="translate(${f(q.x)} ${f(q.y)}) rotate(${f(q.ang)})"><rect x="${f(-link * 0.52)}" y="${f(-link * 0.32)}" width="${f(link * 1.04)}" height="${f(link * 0.64)}" rx="${f(link * 0.32)}" fill="none" stroke="${c.chain}" stroke-width="${th}"></rect></g>`;
    else out += `<g transform="translate(${f(q.x)} ${f(q.y)}) rotate(${f(q.ang)})"><rect x="${f(-link * 0.5)}" y="${f(-th / 2)}" width="${f(link)}" height="${f(th)}" rx="${f(th / 2)}" fill="${c.chain}"></rect></g>`;
  }
  return out;
}

// a strip of film along a quadratic curve, holes masked out on both edges
function strip(c, id, p0, p1, p2, W, o = {}) {
  const N = 300, pts = [];
  for (let i = 0; i <= N; i++) { const t = i / N, u = 1 - t; pts.push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]); }
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = acc[acc.length - 1], step = o.step || 50, hw = o.hw || 24, hh = o.hh || 19, inset = o.inset || W * 0.2;
  let holes = '', ticks = '';
  for (let s = (o.pad ?? 34); s <= total - (o.pad ?? 34); s += step) {
    let i = acc.findIndex((a) => a >= s); if (i <= 0) i = 1;
    const a = pts[i - 1], b = pts[i], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), nx = -Math.sin(ang), ny = Math.cos(ang);
    for (const side of [-1, 1]) {
      const cx = a[0] + nx * side * (W / 2 - inset), cy = a[1] + ny * side * (W / 2 - inset);
      holes += `<g transform="translate(${f(cx)} ${f(cy)}) rotate(${f(ang * 180 / Math.PI)})"><rect x="${f(-hw / 2)}" y="${f(-hh / 2)}" width="${f(hw)}" height="${f(hh)}" rx="${f(hw * 0.25)}" fill="black"></rect></g>`;
    }
  }
  if (o.frames) {
    // frame lines across the strip every few holes
    for (let s = o.frames; s < total - 10; s += o.frames) {
      let i = acc.findIndex((a) => a >= s); if (i <= 0) i = 1;
      const a = pts[i - 1], b = pts[i], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), nx = -Math.sin(ang), ny = Math.cos(ang), l = W / 2 - inset * 2 - hh / 2;
      ticks += `<path d="M${f(a[0] - nx * l)} ${f(a[1] - ny * l)} L${f(a[0] + nx * l)} ${f(a[1] + ny * l)}" stroke="black" stroke-width="${o.frameW || 10}"></path>`;
    }
  }
  const d = `M${f(p0[0])} ${f(p0[1])} Q${f(p1[0])} ${f(p1[1])} ${f(p2[0])} ${f(p2[1])}`;
  return `<defs><mask id="${id}sm" maskUnits="userSpaceOnUse" x="-200" y="-200" width="1424" height="1424"><rect x="-200" y="-200" width="1424" height="1424" fill="white"></rect>${holes}${ticks}</mask></defs><path d="${d}" fill="none" stroke="${c.strip}" stroke-width="${W}" stroke-linecap="butt" mask="url(#${id}sm)"></path>`;
}

// shields and banners for the badges
function heater(cx, top, W, sideY, tipY, r = 26) {
  const x0 = cx - W / 2, x1 = cx + W / 2, d = tipY - sideY;
  return `M${f(x0 + r)} ${f(top)} H${f(x1 - r)} Q${f(x1)} ${f(top)} ${f(x1)} ${f(top + r)} V${f(sideY)} C${f(x1)} ${f(sideY + d * 0.55)} ${f(cx + W * 0.2)} ${f(tipY - d * 0.12)} ${f(cx)} ${f(tipY)} C${f(cx - W * 0.2)} ${f(tipY - d * 0.12)} ${f(x0)} ${f(sideY + d * 0.55)} ${f(x0)} ${f(sideY)} V${f(top + r)} Q${f(x0)} ${f(top)} ${f(x0 + r)} ${f(top)} Z`;
}
// a banner across the badge; tails fold behind at each end
function banner(c, cx, cy, W, H, text, o = {}) {
  const tail = o.tail ?? H * 0.42, fold = H * 0.28, x0 = cx - W / 2, x1 = cx + W / 2;
  const tails = o.tails === false ? '' : `<path d="M${f(x0 + tail * 0.2)} ${f(cy - H / 2 + fold)} L${f(x0 - tail)} ${f(cy - H / 2 + fold)} L${f(x0 - tail * 0.55)} ${f(cy + fold * 0.5)} L${f(x0 - tail)} ${f(cy + H / 2 + fold)} L${f(x0 + tail * 0.2)} ${f(cy + H / 2 + fold)} Z M${f(x1 - tail * 0.2)} ${f(cy - H / 2 + fold)} L${f(x1 + tail)} ${f(cy - H / 2 + fold)} L${f(x1 + tail * 0.55)} ${f(cy + fold * 0.5)} L${f(x1 + tail)} ${f(cy + H / 2 + fold)} L${f(x1 - tail * 0.2)} ${f(cy + H / 2 + fold)} Z" fill="${c.bannerDk}"></path>`;
  const t = (fill) => `<text x="${f(cx)}" y="${f(cy + H * (o.base ?? 0.3))}" text-anchor="middle" font-family="${o.font || STACK}" font-weight="${o.weight || 900}" font-size="${f(H * (o.size ?? 0.86))}" letter-spacing="${f(H * (o.ls ?? 0.03))}" fill="${fill}"${o.len ? ` textLength="${f(o.len)}" lengthAdjust="spacingAndGlyphs"` : ''}>${text}</text>`;
  // in clear and tinted the name is a dark ink over the white banner (the system keeps light and dark apart)
  if (c.mono && text) return `${tails}<path d="${rr(x0, cy - H / 2, W, H, o.r ?? 10)}" fill="${c.banner}"></path>${t('rgba(0,0,0,0.5)')}`;
  const body = `<path d="${rr(x0, cy - H / 2, W, H, o.r ?? 10)}" fill="${c.banner}"></path>`;
  return tails + body + (text ? t(c.word) : '');
}
const sprocketRow = (c, cx, y, n, w, h, gap) => Array.from({ length: n }, (_, i) => `<path d="${rr(cx - (n * w + (n - 1) * gap) / 2 + i * (w + gap), y - h / 2, w, h, w * 0.22)}" fill="${c}"></path>`).join('');

// ======================= A · the sticks =======================

// A1 · The Chains: the rear and forward rods, ten yards of chain between them, seen down the sideline
// (the near rod big, the far rod small), so the pair reads as a place on the field, not a U
function chains(c, id) {
  const near = { x: 748, top: 112, base: 904, pw: 176, ph: 206, w: 34 };
  const far = { x: 262, top: 336, base: 664, pw: 108, ph: 126, w: 22 };
  const side = c.field ? `<path d="M0 ${f(near.base + 54)} L1024 ${f(near.base - 80)}" stroke="${c.field}" stroke-width="0"></path><path d="M-40 1010 L1064 ${f(far.base + 120)}" stroke="${c.field}" stroke-width="26"></path><path d="M-40 ${f(near.base + 90)} L1064 ${f(far.base - 2)}" stroke="${c.field}" stroke-width="12"></path>` : '';
  return `${side}${stick(c, far.x, far.top, far.base, far)}${chain(c, [far.x, far.base - 8], [500, far.base + 150], [near.x, near.base - 14], { link: 46, th: 15 })}${stick(c, near.x, near.top, near.base, near)}`;
}

// A2 · The Measure: the ball's nose against the forward rod. The close call, decided by inches.
function measure(c, id) {
  const px = 690, gy = 820;
  const gain = '';
  const tip = px - 15 - 6;
  return `${c.field ? `<path d="M60 ${gy + 22} H964" stroke="${c.field}" stroke-width="10" stroke-linecap="round"></path>` : ''}${gain}
${stick(c, px, 132, gy, { pw: 176, ph: 206, w: 34 })}
${chain(c, [118, gy - 6], [400, gy + 4], [px - 4, gy - 6], { link: 46, th: 15 })}
${football(c, id, tip - 246, 598, 492, 292, 0, { laces: c.sprocket ? 'sprocket' : 'plain' })}`;
}

// A3 · The Box: the down box, its card mid-flip. The number is the down; the old boxes had a ▲ pointer.
function box(c, id) {
  const X = 222, Y = 148, W = 580, H = 520, mid = Y + H / 2;
  const glyph = c.glyph || '1';
  // the number (or ▲) is cut out of the card: the ground shows through, in every appearance
  const face = glyph === '▲'
    ? `<path d="${roundPoly([[512, Y + 96], [670, Y + H - 92], [354, Y + H - 92]], 26)}" fill="black"></path>`
    : `<text x="512" y="${f(Y + H * 0.84)}" text-anchor="middle" font-family="${STACK}" font-weight="900" font-size="${f(H * 0.96)}" fill="black">${glyph}</text>`;
  return `<defs><mask id="${id}m" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024"><rect width="1024" height="1024" fill="white"></rect><rect x="0" y="${mid - 9}" width="1024" height="18" fill="black"></rect>${face}</mask></defs>
<path d="${rr(484, Y + H - 20, 56, 1024 - Y - H + 40, 14)}" fill="${c.pole}"></path>
<g mask="url(#${id}m)"><path d="${rr(X, Y, W, H, 58)}" fill="${c.accent}"></path><path d="${rr(X, mid, W, H / 2, 58)}" fill="${c.shade}"></path></g>
<path d="${rr(X - 26, mid - 24, 48, 48, 12)}" fill="${c.pin}"></path><path d="${rr(X + W - 22, mid - 24, 48, 48, 12)}" fill="${c.pin}"></path>`;
}

// A4 · The Tape: the chain is game tape. It rolls off the reel and is pulled to the forward rod.
function tapeMeasure(c, id) {
  const rx = 318, ry = 664, R = 214, sx = 770, W = 150;
  const holes = [0, 1, 2, 3, 4].map((i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / 5; return `<circle cx="${f(rx + Math.cos(a) * R * 0.56)}" cy="${f(ry + Math.sin(a) * R * 0.56)}" r="${f(R * 0.2)}" fill="black"></circle>`; }).join('');
  return `<defs><mask id="${id}rh" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024"><rect width="1024" height="1024" fill="white"></rect>${holes}<circle cx="${rx}" cy="${ry}" r="${f(R * 0.1)}" fill="black"></circle></mask></defs>
${stick(c, sx, 160, 900, { pw: 168, ph: 196, w: 32 })}
${strip(c, id, [rx + 10, ry - R + W / 2 - 6], [560, ry - R + W / 2 - 46], [sx - 16, 430], W, { step: 52, hw: 26, hh: 20, inset: 30, frames: 156, frameW: 9, pad: 30 })}
<circle cx="${rx}" cy="${ry}" r="${R}" fill="${c.reel}" mask="url(#${id}rh)"></circle>
<circle cx="${rx}" cy="${ry}" r="${f(R - 26)}" fill="none" stroke="${c.wind}" stroke-width="10" mask="url(#${id}rh)"></circle>`;
}

// A5 · The Down Slate: the slate on a pole is the down box. Every play is a take.
function downSlate(c, id) {
  const X = 196, W = 632, top = 330, H = 420, stickY = 206, stickH = 92;
  const stripes = (y0, h) => { let d = ''; for (let i = -2; i < 9; i++) { const x = X + i * 96; d += `M${x} ${y0 + h} L${x + 54} ${y0} L${x + 108} ${y0} L${x + 54} ${y0 + h} Z `; } return d; };
  const words = c.mono ? '' : '';
  const body = `<path d="${rr(X, top, W, H, 44)}" fill="${c.board}"></path>`;
  const pole = `<path d="${rr(484, top + H - 20, 56, 1024 - top - H + 40, 14)}" fill="${c.pole}"></path>`;
  const mask = `<mask id="${id}h" maskUnits="userSpaceOnUse" x="-200" y="0" width="1424" height="1024"><rect x="-200" width="1424" height="1024" fill="white"></rect><path d="${stripes(top, 84)}" fill="black"></path></mask><mask id="${id}k" maskUnits="userSpaceOnUse" x="-200" y="0" width="1424" height="1024"><rect x="-200" width="1424" height="1024" fill="white"></rect><path d="${stripes(stickY, stickH)}" fill="black"></path></mask>`;
  const text = `<text x="${X + 50}" y="${top + 294}" font-family="${CHALK}" font-weight="700" font-size="206" fill="${c.chalk}">1ST</text><text x="${X + W - 48}" y="${top + 294}" text-anchor="end" font-family="${CHALK}" font-weight="700" font-size="134" fill="${c.chalk2}">&amp; 10</text>
<path d="M${X + 60} ${top + 352} H${X + W - 60}" stroke="${c.rule}" stroke-width="12" stroke-linecap="round"></path>`;
  return `<defs>${mask}<clipPath id="${id}a"><path d="${rr(X, top, W, 84, 22)}"></path></clipPath></defs>${pole}${body}
<g clip-path="url(#${id}a)"><rect x="${X}" y="${top}" width="${W}" height="84" fill="${c.stripe}" mask="url(#${id}h)"></rect></g>
<g transform="rotate(-12 ${X + 20} ${stickY + stickH})"><path d="${rr(X, stickY, W, stickH, 22)}" fill="${c.stripe}" mask="url(#${id}k)"></path></g>
<circle cx="${X + 26}" cy="${stickY + stickH + 4}" r="22" fill="${c.pin}"></circle>${text}${words}`;
}

// ======================= B · the badge =======================

// B1 · Slate Crest: the badge is a slate. The clapper is the crest's top, the board comes to a point.
function slateCrest(c, id, o = {}) {
  const cx = 512, top = 300, W = 620, sideY = 610, tipY = 900, clapH = 96;
  const body = heater(cx, top, W, sideY, tipY, 30);
  const stripes = (x0, y0, h, w) => { let d = ''; for (let i = -2; i < 9; i++) { const x = x0 + i * 96; d += `M${x} ${y0 + h} L${x + 54} ${y0} L${x + 108} ${y0} L${x + 54} ${y0 + h} Z `; } return d; };
  const X = cx - W / 2;
  const word = o.word ?? 'FILM ROOM';
  return `<defs><clipPath id="${id}c"><path d="${body}"></path></clipPath><mask id="${id}h" maskUnits="userSpaceOnUse" x="-200" y="0" width="1424" height="1024"><rect x="-200" width="1424" height="1024" fill="white"></rect><path d="${stripes(X, 172, clapH)}" fill="black"></path></mask></defs>
<path d="${body}" fill="${c.board}"></path>
<g clip-path="url(#${id}c)"><path d="${stripes(X, top, 64)}" fill="${c.stripe2}"></path></g>
<g transform="rotate(-8 ${X + 16} ${172 + clapH})"><path d="${rr(X, 172, W, clapH, 22)}" fill="${c.stripe}" mask="url(#${id}h)"></path></g>
<circle cx="${X + 24}" cy="${172 + clapH + 2}" r="22" fill="${c.pin}"></circle>
${word === '' ? football(c, id, cx, 590, 400, 240, 0, { laces: 'plain', stripes: false }) : `${football(c, id, cx, 724, 300, 180, 0, { laces: 'sprocket', stripes: false })}
${banner(c, cx, 494, W + 70, 128, word, { font: o.font || STACK, len: word.length > 3 ? W - 10 : null, size: 0.84, base: 0.3 })}`}`;
}

// B2 · Crossed Sticks: two first-down rods crossed behind the shield, like crossed bats on a crest
function crossed(c, id, o = {}) {
  const cx = 512, top = 268, W = 520, sideY = 560, tipY = 880;
  const body = heater(cx, top, W, sideY, tipY, 28);
  const rod = (ang) => `<g transform="rotate(${ang} 512 560)">${stick(c, 512, 70, 1060, { pw: 124, ph: 150, w: 30 })}</g>`;
  const word = o.word ?? 'FILM ROOM';
  return `${rod(-34)}${rod(34)}
<path d="${body}" fill="${c.rim}" stroke="${c.rim}" stroke-width="44" stroke-linejoin="round"></path><path d="${body}" fill="${c.board}"></path>
${c.field ? `<g><path d="M${cx - 150} ${top + 70} V${tipY - 120} M${cx} ${top + 50} V${tipY - 40} M${cx + 150} ${top + 70} V${tipY - 120}" stroke="${c.field}" stroke-width="10"></path></g>` : ''}
${word === '' ? `${football(c, id, cx, 600, 370, 220, 0, { laces: 'plain' })}${sprocketRow(c.dots, cx, top + 80, 3, 54, 40, 34)}` : `${football(c, id, cx, 712, 296, 176, 0, { laces: 'plain' })}
${sprocketRow(c.dots, cx, top + 70, 3, 54, 40, 34)}
${banner(c, cx, 478, W + 120, 124, word, { font: o.font || STACK, len: word.length > 3 ? W + 20 : null, size: 0.84 })}`}`;
}

// B3 · Highlight: the ball breaks out of the shield trailing a strip of tape, like a comet
function highlight(c, id) {
  const cx = 540, top = 236, W = 560, sideY = 560, tipY = 888;
  const body = heater(cx, top, W, sideY, tipY, 30);
  return `<path d="${body}" fill="${c.board}"></path>
<path d="${body}" fill="none" stroke="${c.rim}" stroke-width="26" stroke-linejoin="round"></path>
${[0, 1, 2].map((i) => `<path d="${roundPoly([[cx - 92 + i * 92, top - 110 + (i === 1 ? -26 : 0)], [cx - 92 + i * 92 + (i === 1 ? 50 : 38), top - 30], [cx - 92 + i * 92 - (i === 1 ? 50 : 38), top - 30]], 10)}" fill="${c.mark}"></path>`).join('')}
${strip(c, id, [86, 820], [250, 520], [560, 520], 132, { step: 44, hw: 22, hh: 17, inset: 26, pad: 24 })}
${football(c, id, 600, 500, 400, 236, -24, { laces: 'plain', rim: c.knock, rimW: 30 })}`;
}

// B4 · The Reel: a roundel; its ring is a loop of film, the ball in the middle, the name on a banner
function reel(c, id, o = {}) {
  const cx = 512, cy = 520, R = 352, ring = 104;
  let holes = '';
  const n = 20;
  for (let i = 0; i < n; i++) for (const rad of [R - 24, R - ring + 24]) {
    const a = ((i + 0.5) / n) * Math.PI * 2; const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
    holes += `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(a * 180 / Math.PI + 90)})"><rect x="-17" y="-12" width="34" height="24" rx="5" fill="black"></rect></g>`;
  }
  // frame lines across the ring between every other pair of holes
  for (let i = 0; i < n; i += 2) { const a = (i / n) * Math.PI * 2; holes += `<path d="M${f(cx + Math.cos(a) * (R - ring + 44))} ${f(cy + Math.sin(a) * (R - ring + 44))} L${f(cx + Math.cos(a) * (R - 44))} ${f(cy + Math.sin(a) * (R - 44))}" stroke="black" stroke-width="8"></path>`; }
  const word = o.word ?? 'FILM ROOM';
  return `<defs><mask id="${id}rl" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024"><rect width="1024" height="1024" fill="white"></rect>${holes}<circle cx="${cx}" cy="${cy}" r="${R - ring}" fill="black"></circle></mask></defs>
<circle cx="${cx}" cy="${cy}" r="${R}" fill="${c.ring}" mask="url(#${id}rl)"></circle>
<circle cx="${cx}" cy="${cy}" r="${R - ring - 14}" fill="${c.board}"></circle>${sprocketRow(c.ring, cx, cy - 184, 3, 40, 30, 26)}
${word === '' ? football(c, id, cx, cy + 10, 380, 226, 0, { laces: 'plain' }) : football(c, id, cx, cy + 116, 330, 196, 0, { laces: 'plain' })}
${word === '' ? '' : banner(c, cx, cy - 20, 2 * R + 40, 132, word, { font: o.font || STACK, len: word.length > 3 ? 2 * R - 60 : null })}`;
}

// B5 · The Set: the film-room TV on its cart; the rabbit ears are two orange-tipped sticks
function set(c, id) {
  const X = 168, Y = 330, W = 688, H = 512;
  const ear = (ang) => `<g transform="rotate(${ang} 512 ${Y + 6})">${stick(c, 512, 88, Y + 6, { pw: 72, ph: 92, w: 20, r: 16 })}</g>`;
  const scr = rr(X + 56, Y + 58, W - 228, H - 116, 64);
  return `${ear(-28)}${ear(28)}<path d="${rr(452, Y - 28, 120, 56, 28)}" fill="${c.body2}"></path>
<path d="${rr(X, Y, W, H, 78)}" fill="${c.body}"></path>
<defs><clipPath id="${id}s"><path d="${scr}"></path></clipPath></defs>
<path d="${scr}" fill="${c.screen}"></path>
<g clip-path="url(#${id}s)">${c.gain ? `<path d="M${X + 56} ${Y + 352} L${X + W - 172} ${Y + 300}" stroke="${c.gain}" stroke-width="20"></path>` : ''}${football(c, id, X + 56 + (W - 228) / 2, Y + 232, 270, 160, -12, { laces: 'plain' })}</g>
<circle cx="${X + W - 86}" cy="${Y + 150}" r="40" fill="${c.knob}"></circle><circle cx="${X + W - 86}" cy="${Y + 270}" r="40" fill="${c.knob}"></circle>
${[0, 1, 2].map((i) => `<path d="${rr(X + W - 126, Y + 356 + i * 36, 80, 14, 7)}" fill="${c.knob}"></path>`).join('')}`;
}

const DRAW2 = { chains, measure, box, tapeMeasure, downSlate, slateCrest, crossed, highlight, reel, set };

// ---------- palettes ----------
const O = COL.orange;
const PAL2 = {
  chains: { default: { bg: COL.turf, pole: '#F3EEE3', accent: O, chain: 'rgba(243,238,227,0.92)', field: 'rgba(243,238,227,0.10)' },
    dark: { bg: ['#0C2117', '#030906'], pole: '#DCD6C9', accent: '#F2551C', chain: 'rgba(220,214,201,0.85)', field: 'rgba(243,238,227,0.07)' },
    alpha: { pole: 0.8, accent: 1, chain: 0.66, field: 0.08 } },
  measure: { default: { bg: COL.turf, pole: '#F3EEE3', accent: O, chain: 'rgba(243,238,227,0.85)', field: 'rgba(243,238,227,0.12)', ball: COL.brown, lace: '#F6F1E6', stripe: '#F6F1E6', shine: 'rgba(255,255,255,0.14)', gain: COL.yellow },
    dark: { bg: ['#0C2117', '#030906'], pole: '#DCD6C9', accent: '#F2551C', chain: 'rgba(220,214,201,0.78)', field: 'rgba(243,238,227,0.08)', ball: '#7A3F20', lace: '#E6E0D3', stripe: '#E6E0D3', shine: 'rgba(255,255,255,0.10)', gain: '#F0C531' },
    alpha: { pole: 0.8, accent: 1, chain: 0.55, field: 0.08, ball: 0.5, lace: 1, stripe: 1, gain: 0.32 } },
  box: { default: { bg: ['#2A2D2B', '#121413'], accent: O, shade: '#F0501A', num: '#121614', pin: '#3D423F', pole: '#3D423F' },
    dark: { bg: ['#161817', '#060707'], accent: '#F2551C', shade: '#E24A16', num: '#0B0D0C', pin: '#2C302E', pole: '#2C302E' },
    alpha: { accent: 1, shade: 0.9, num: 0.25, pin: 0.4, pole: 0.4 } },
  tapeMeasure: { default: { bg: ['#F3EEE3', '#DCD3C2'], pole: '#26302C', accent: O, strip: '#26302C', reel: '#26302C', wind: 'rgba(243,238,227,0.14)' },
    dark: { bg: ['#2A2723', '#12110F'], pole: '#E8E2D5', accent: '#F2551C', strip: '#E8E2D5', reel: '#E8E2D5', wind: 'rgba(18,17,15,0.22)' },
    alpha: { pole: 0.75, accent: 1, strip: 0.9, reel: 0.9, wind: 0.2 } },
  downSlate: { default: { bg: ['#F3EEE3', '#DCD3C2'], board: '#26302C', stripe: O, pin: '#9C9483', pole: '#26302C', chalk: '#F3F1E8', chalk2: 'rgba(243,241,232,0.78)', rule: 'rgba(243,241,232,0.42)' },
    dark: { bg: ['#2A2723', '#12110F'], board: '#0E1311', stripe: '#F2551C', pin: '#6B655A', pole: '#0E1311', chalk: '#ECE9DF', chalk2: 'rgba(236,233,223,0.72)', rule: 'rgba(236,233,223,0.36)' },
    alpha: { board: 0.3, stripe: 1, pin: 0.6, pole: 0.3, chalk: 1, chalk2: 0.8, rule: 0.45 } },
  slateCrest: { default: { bg: ['#F3EEE3', '#DCD3C2'], board: '#26302C', stripe: '#26302C', stripe2: 'rgba(243,238,227,0.10)', pin: '#9C9483', banner: O, bannerDk: COL.orangeDk, word: '#FFF8EE', ball: '#F3EEE3', lace: '#26302C' },
    dark: { bg: ['#2A2723', '#12110F'], board: '#0E1311', stripe: '#E8E2D5', stripe2: 'rgba(232,226,213,0.07)', pin: '#6B655A', banner: '#F2551C', bannerDk: '#A9370C', word: '#FFF8EE', ball: '#E8E2D5', lace: '#0E1311' },
    alpha: { board: 0.3, stripe: 0.9, stripe2: 0.06, pin: 0.6, banner: 1, bannerDk: 0.55, word: 0.2, ball: 0.85, lace: 0.25 } },
  crossed: { default: { bg: ['#25302B', '#0E1412'], pole: '#F3EEE3', accent: O, rim: '#F3EEE3', board: '#26302C', field: 'rgba(243,238,227,0.07)', ball: COL.brown, lace: '#F6F1E6', stripe: '#F6F1E6', shine: 'rgba(255,255,255,0.12)', dots: 'rgba(243,238,227,0.9)', banner: O, bannerDk: COL.orangeDk, word: '#FFF8EE' },
    dark: { bg: ['#121815', '#040605'], pole: '#DCD6C9', accent: '#F2551C', rim: '#DCD6C9', board: '#151B18', field: 'rgba(243,238,227,0.05)', ball: '#7A3F20', lace: '#E6E0D3', stripe: '#E6E0D3', dots: 'rgba(220,214,201,0.85)', banner: '#F2551C', bannerDk: '#A9370C', word: '#FFF8EE' },
    alpha: { pole: 0.7, accent: 1, rim: 0.8, board: 0.22, field: 0.05, ball: 0.55, lace: 1, stripe: 1, dots: 0.85, banner: 1, bannerDk: 0.55, word: 0.2 } },
  highlight: { default: { bg: ['#1E1F22', '#0B0B0C'], board: O, rim: '#F3EEE3', mark: '#F3EEE3', strip: '#F3EEE3', ball: COL.brown, lace: '#F6F1E6', stripe: '#F6F1E6', shine: 'rgba(255,255,255,0.14)', knock: '#1E1F22' },
    dark: { bg: ['#111113', '#040404'], board: '#E24A16', rim: '#E2DDD2', mark: '#E2DDD2', strip: '#E2DDD2', ball: '#7A3F20', lace: '#E6E0D3', stripe: '#E6E0D3', knock: '#111113' },
    alpha: { board: 0.45, rim: 0.9, mark: 0.9, strip: 0.9, ball: 0.55, lace: 1, stripe: 1, knock: 0.01 } },
  reel: { default: { bg: ['#17191B', '#08090A'], ring: '#F3EEE3', board: '#26302C', ball: COL.brown, lace: '#F6F1E6', stripe: '#F6F1E6', shine: 'rgba(255,255,255,0.12)', gain: COL.yellow, banner: O, bannerDk: COL.orangeDk, word: '#FFF8EE' },
    dark: { bg: ['#0D0E0F', '#030303'], ring: '#DCD6C9', board: '#151B18', ball: '#7A3F20', lace: '#E6E0D3', stripe: '#E6E0D3', gain: '#F0C531', banner: '#F2551C', bannerDk: '#A9370C', word: '#FFF8EE' },
    alpha: { ring: 0.85, board: 0.22, ball: 0.55, lace: 1, stripe: 1, gain: 0.5, banner: 1, bannerDk: 0.55, word: 0.2 } },
  set: { default: { bg: COL.turf, pole: '#F3EEE3', accent: O, body: '#F3EEE3', body2: '#D3CCBD', screen: '#1E2723', knob: '#B9B1A1', ball: COL.brown, lace: '#F6F1E6', stripe: '#F6F1E6', shine: 'rgba(255,255,255,0.12)', gain: COL.yellow },
    dark: { bg: ['#0C2117', '#030906'], pole: '#DCD6C9', accent: '#F2551C', body: '#DCD6C9', body2: '#B5AE9F', screen: '#0E1311', knob: '#9A9384', ball: '#7A3F20', lace: '#E6E0D3', stripe: '#E6E0D3', gain: '#F0C531' },
    alpha: { pole: 0.75, accent: 1, body: 0.85, body2: 0.6, screen: 0.2, knob: 0.5, ball: 0.7, lace: 0.2, stripe: 0.2, gain: 0.55 } },
};
const INK = '#26302C', INKA = (a) => `rgba(38,48,44,${a})`;
const LIGHT = {
  chains: { pole: INK, accent: O, chain: INKA(0.85), field: INKA(0.08) },
  measure: { pole: INK, accent: O, chain: INKA(0.8), field: INKA(0.12), ball: COL.brown, lace: '#F6F1E6', stripe: '#F6F1E6', shine: 'rgba(255,255,255,0.14)' },
  box: { accent: O, shade: '#F0501A', pin: INK, pole: INK },
  tapeMeasure: { ...PAL2.tapeMeasure.default },
  downSlate: { ...PAL2.downSlate.default },
  slateCrest: { ...PAL2.slateCrest.default },
  crossed: { ...PAL2.crossed.default, pole: INK, rim: INK },
  highlight: { ...PAL2.highlight.default, rim: INK, mark: INK, strip: INK, knock: '#F4F3EF' },
  reel: { ...PAL2.reel.default, ring: INK },
  set: { ...PAL2.set.default, pole: INK, body: '#2E3833', body2: '#1E2622', screen: '#121614', knob: '#6B746F' },
};
for (const [k, v] of Object.entries(LIGHT)) PAL2[k].light = v;
// marks drawn straight on a dark ground (lockups); the default palettes are for their own tiles
const ONDARK = {
  slateCrest: { ...PAL2.slateCrest.default, board: '#34413B', stripe: '#F3EEE3', stripe2: 'rgba(243,238,227,0.12)' },
  tapeMeasure: { ...PAL2.tapeMeasure.dark },
  downSlate: { ...PAL2.downSlate.default, board: '#34413B', pole: '#5B655F' },
};
for (const k of Object.keys(PAL2)) PAL2[k].onDark = ONDARK[k] || PAL2[k].default;

Object.assign(M.DRAW, DRAW2);
Object.assign(M.PAL, PAL2);

module.exports = { COL, DRAW2, PAL2, football, ballD, stick, chain, strip, heater, banner, sprocketRow, STACK, VARSITY, STENCIL, CHALK };
