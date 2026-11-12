// B · Chalk Talk — the whole app is the board: chalk lettering, chalk rings, plays as diagrams.
const K = require('./core');
const { ROWS, tier, fmt, C, head, logo, phone, topBar, segmented, tabBar, rCircle, rEllipse, rLine, rRect, rPath, strokePaths, arrowHead, FILTERS } = K;
const rough = require('roughjs/bundled/rough.cjs.js');
const gen = rough.generator();

const T = {
  bg: 'radial-gradient(80% 50% at 45% 38%, #262C2E 0%, #1A1D1F 70%, #151719 100%)',
  ink: '#EDEDE4', sub: 'rgba(237,237,228,0.78)', muted: 'rgba(237,237,228,0.58)', faint: 'rgba(237,237,228,0.14)',
  round: "ui-rounded, 'SF Pro Rounded', -apple-system, system-ui, sans-serif",
  hand: "Caveat, 'Marker Felt', cursive",
  tint: 'rgba(38,44,46,0.55)',
};
const families = ['Caveat:wght@500;600;700'];
const chalkAttr = (op = 0.92) => `filter="url(#chalk)" opacity="${op}"`;
const COL = { sg: C.green, g: C.green, n: T.ink, b: C.red, sb: C.red, h: C.orange };

function board() {
  // grain + faint yard lines, like the map
  const lines = [];
  for (let y = 150; y < 900; y += 52) lines.push(`M10 ${y} H420`);
  return `<svg aria-hidden="true" width="430" height="932" style="position: absolute; left: 0; top: 0; pointer-events: none"><defs>${FILTERS}</defs>
<rect width="430" height="932" filter="url(#grain)" opacity="0.08"></rect>
<path d="${lines.join(' ')}" stroke="rgba(237,237,228,0.045)" stroke-width="1.5" filter="url(#chalk)"></path></svg>`;
}

// a hand-drawn capsule chip: colored chalk text in a rough outline; strong signals get a hachure fill
function chip(kind, label, o = {}) {
  const w = o.w || Math.round(label.length * 6.9 + 20), h = 24, col = COL[kind];
  const strong = kind === 'sg' || kind === 'sb';
  const outline = rRect(2, 2, w - 4, h - 4, { seed: label.length + 3, roughness: 1.1 });
  const fill = strong ? gen.toPaths(gen.rectangle(3, 3, w - 6, h - 6, { seed: 4, fill: col, fillStyle: 'hachure', hachureGap: 3.2, hachureAngle: -50, fillWeight: 1.1, stroke: 'none', roughness: 1 })).map((p) => p.d) : [];
  return `<span style="position: relative; display: inline-flex; align-items: center; justify-content: center; width: ${w}px; height: ${h}px; font-size: 13px; font-weight: 700; color: ${strong ? T.ink : col}; white-space: nowrap; flex-shrink: 0; ${o.style || ''}">
<svg aria-hidden="true" width="${w}" height="${h}" style="position: absolute; left: 0; top: 0; overflow: visible">${strokePaths(fill, col, 1.1, 'filter="url(#chalk)" opacity="0.55"')}${strokePaths(outline, col, 1.5, chalkAttr(kind === 'n' ? 0.5 : 0.85))}</svg>
<span style="position: relative">${label}</span></span>`;
}

// headshot inside a chalk ring
function ringed(name, size, kind = 'n', o = {}) {
  const pad = 7, s = size + pad * 2;
  const col = kind === 'n' ? T.ink : COL[kind];
  const ds = rCircle(s / 2, s / 2, size + 7, { seed: (name.length * 7) % 31 + 1, roughness: 1.3 });
  const ds2 = kind === 'sg' ? rCircle(s / 2, s / 2, size + 11, { seed: 3, roughness: 1.6 }) : [];
  return `<span style="position: relative; width: ${s}px; height: ${s}px; flex-shrink: 0; display: inline-block">
<span style="position: absolute; left: ${pad}px; top: ${pad}px; ${o.dim ? 'opacity: 0.4; filter: grayscale(0.6);' : ''}">${head(name, size)}</span>
<svg aria-hidden="true" width="${s}" height="${s}" style="position: absolute; left: 0; top: 0; overflow: visible">${strokePaths(ds.concat(ds2), col, kind === 'n' ? 1.6 : 2.2, chalkAttr(kind === 'n' ? 0.55 : 0.95) + (o.dash ? ' stroke-dasharray="5 5"' : ''))}</svg></span>`;
}

function hand(text, x, y, o = {}) {
  return `<div style="position: absolute; left: ${x}px; top: ${y}px; ${o.w ? `width: ${o.w}px;` : ''} font-family: ${T.hand}; font-size: ${o.size || 22}px; font-weight: ${o.weight || 700}; line-height: ${o.lh || 1}; color: ${o.color || T.ink}; ${o.rot ? `transform: rotate(${o.rot}deg);` : ''} ${o.center ? 'text-align: center;' : ''} white-space: ${o.w ? 'normal' : 'nowrap'}">${text}</div>`;
}

function thisWeek() {
  const Y0 = 312;
  // formation: [name, label, x, y, kind, opts]
  const P = [
    ['Zay Flowers', 'Flowers', 40, Y0 + 96, 'n'],
    ['Jameson Williams', 'Jameson W.', 108, Y0 + 112, 'g'],
    ['Colston Loveland', 'Loveland', 292, Y0 + 96, 'h', { dim: true, dash: true }],
    ['Garrett Wilson', 'Wilson', 392, Y0 + 96, 'h'],
    ['Chuba Hubbard', 'Hubbard', 340, Y0 + 162, 'g'],
    ['Josh Allen', 'Allen', 215, Y0 + 140, 'sg'],
    ['Kenneth Walker III', 'Walker III', 176, Y0 + 204, 'sg'],
    ['Javonte Williams', 'Javonte W.', 254, Y0 + 204, 'n'],
  ];
  const sz = 42;
  const players = P.map(([n, l, x, y, k, o = {}]) => `<div style="position: absolute; left: ${x - sz / 2 - 7}px; top: ${y - sz / 2 - 7}px">${ringed(n, sz, k, o)}</div>`).join('');
  const tags = { Loveland: ['BYE', C.orange], Wilson: ['Q', C.orange], 'Jameson W.': ['start', C.green] };
  const labels = P.map(([n, l, x, y]) => `<div style="position: absolute; left: ${x - 45}px; top: ${y + sz / 2 + 6}px; width: 90px; text-align: center; font-family: ${T.hand}; font-size: 17px; font-weight: 700; line-height: 1; color: ${T.sub}">${l}${tags[l] ? ` <span style="color: ${tags[l][1]}">${tags[l][0]}</span>` : ''}</div>`).join('');
  const linemen = [171, 193, 215, 237, 259].map((x, i) => rCircle(x, Y0 + 96, 15, { seed: i + 11, roughness: 1.1 })).flat();
  const routes = [
    rPath(`M40 ${Y0 + 70} L40 ${Y0 + 14}`, { seed: 2 }), [arrowHead(40, Y0 + 12, -Math.PI / 2, 8)],
    rPath(`M392 ${Y0 + 70} L392 ${Y0 + 40} L336 ${Y0 + 10}`, { seed: 5 }), [arrowHead(334, Y0 + 9, Math.atan2(-30, -56), 8)],
    rPath(`M108 ${Y0 + 86} Q110 ${Y0 + 50} 128 ${Y0 + 16}`, { seed: 7 }), [arrowHead(129, Y0 + 14, -1.1, 8)],
  ].flat();
  const special = `<div style="position: absolute; left: 20px; top: ${Y0 + 168}px; display: flex; gap: 2px">${ringed('Matt Gay', 30)}${ringed('Giants D/ST', 30)}</div>
${hand('K &amp; D/ST', 26, Y0 + 216, { size: 16, color: T.muted })}`;

  const heroArrow = strokePaths(rPath('M262 236 Q214 240 172 236', { seed: 2 }).concat([arrowHead(170, 236, Math.PI, 8)]), T.ink, 2, chalkAttr(0.85));
  const needsUnder = strokePaths(rLine(20, 612, 150, 608, { seed: 8 }), T.ink, 2, chalkAttr(0.7));
  const rules = [688, 784].map((y, i) => rLine(18, y, 412, y + (i ? -1 : 1), { seed: 20 + i, roughness: 0.9 })).flat();

  const inner = `${board()}
${topBar({ tint: T.tint })}
${segmented(0, 110, { tint: T.tint })}
${hand('Week 10', 20, 156, { size: 40 })}
<div style="position: absolute; left: 152px; top: 172px; font-size: 14px; color: ${T.muted}">Nov 12–16</div>
${hand('‹ 9', 330, 164, { size: 24, color: T.muted, weight: 600 })}${hand('11 ›', 372, 164, { size: 24, color: T.muted, weight: 600 })}
<svg aria-hidden="true" width="430" height="932" style="position: absolute; left: 0; top: 0; pointer-events: none">
  <text x="18" y="262" font-family="ui-rounded, 'SF Pro Rounded', -apple-system, system-ui, sans-serif" font-size="64" font-weight="600" letter-spacing="-1.5" fill="${T.ink}" filter="url(#chalk)">+6.5</text>
  ${heroArrow}
  ${strokePaths(linemen, T.ink, 1.6, chalkAttr(0.6))}
  ${strokePaths(routes, T.ink, 1.6, chalkAttr(0.42))}
  ${needsUnder}
  ${strokePaths(rules, T.ink, 1.2, chalkAttr(0.22))}
</svg>
${hand('projected, even<br>with no TE', 268, 214, { size: 22, rot: -3, lh: 0.95 })}
<div style="position: absolute; left: 20px; top: 278px; display: flex; align-items: center; gap: 7px; font-size: 13px; color: ${T.muted}">${logo('LT', 20)}<span style="color: ${T.ink}; font-weight: 600">LT 138.3</span> vs ${logo('BkB', 20)} BkB 131.8</div>
${hand('7 of 10 set', 158, Y0 + 2, { size: 21, color: T.sub })}
${players}${labels}${special}
${hand('Needs a look', 20, 576, { size: 32 })}
<div style="position: absolute; left: 14px; right: 16px; top: 624px; display: flex; flex-direction: column">
  <div style="display: flex; align-items: center; gap: 10px; height: 60px">
    ${ringed('Colston Loveland', 40, 'h', { dim: true, dash: true })}
    <div style="display: flex; flex-direction: column; flex-grow: 1; gap: 1px"><span style="font-size: 16px; font-weight: 600">Colston Loveland <span style="font-size: 12px; color: ${T.muted}; font-weight: 600">TE</span></span><span style="font-size: 13px; color: ${T.muted}">CHI on bye · no TE on your bench</span></div>
    ${chip('h', 'BYE', { w: 50 })}
  </div>
  <div style="display: flex; flex-direction: column; gap: 6px; padding: 8px 0 10px">
    <div style="display: flex; align-items: center; gap: 10px">
      ${ringed('Garrett Wilson', 40, 'h')}
      <div style="display: flex; flex-direction: column; flex-grow: 1; gap: 1px"><span style="font-size: 16px; font-weight: 600">Garrett Wilson <span style="font-size: 12px; color: ${C.orange}; font-weight: 700">Q</span></span><span style="font-size: 13px; color: ${T.muted}">vs BUF · Sun 12:00 PM · proj 12.7</span></div>
      <span style="font-family: ${T.hand}; font-size: 24px; font-weight: 700; color: ${T.sub}; padding-right: 4px">no call?</span>
    </div>
    <div style="display: flex; gap: 6px; padding-left: 56px">${chip('g', '▲ Role')}${chip('b', '▼ Matchup')}${chip('n', 'Market Wed', { w: 86 })}${chip('h', 'Health Q', { w: 72 })}</div>
    ${hand("Friday's practice report settles it", 72, 0, { size: 19, color: T.muted }).replace('position: absolute; left: 72px; top: 0px;', 'padding-left: 58px;')}
  </div>
  <div style="display: flex; align-items: center; gap: 10px; height: 58px">
    ${ringed('Jameson Williams', 40, 'g')}
    <div style="display: flex; flex-direction: column; flex-grow: 1; gap: 1px"><span style="font-size: 16px; font-weight: 600">Start Jameson Williams</span><span style="font-size: 13px; color: ${T.muted}">over Jakobi Meyers · 3 of 4 agree</span></div>
    <span style="font-family: ${T.round}; font-size: 17px; font-weight: 700; color: ${C.green}; padding-right: 4px">▲ 1.8</span>
  </div>
</div>
${tabBar(0, { tint: 'rgba(30,34,36,0.55)' })}`;
  return phone(inner, { bg: T.bg, ink: T.ink });
}

function matchup() {
  const rows = ROWS.map(([slot, m, t], i) => {
    const e = +(m[4] - t[4]).toFixed(1); const k = tier(e);
    const edge = k === 'n' ? `<span style="font-size: 12px; font-weight: 600; color: ${T.muted}">${fmt(e)}</span>` : chip(k, fmt(e), { w: 50, style: 'height: 20px; font-size: 12px' });
    const mk = m[5] ? 'h' : 'n';
    return `<div style="display: grid; grid-template-columns: minmax(0,1fr) 54px minmax(0,1fr); align-items: center; height: 50px">
  <div style="display: flex; align-items: center; gap: 6px; min-width: 0">${ringed(m[0], 28, mk, { dim: m[5] === 'BYE', dash: m[5] === 'BYE' })}<div style="display: flex; flex-direction: column; min-width: 0; flex-grow: 1"><span style="font-size: 13px; font-weight: 600; white-space: nowrap">${m[1]}${m[5] ? ` <span style="font-family: ${T.hand}; font-size: 16px; color: ${C.orange}">${m[5]}</span>` : ''}</span><span style="font-size: 10.5px; color: ${T.muted}; white-space: nowrap">${m[3]}</span></div><span style="font-family: ${T.round}; font-size: 15px; font-weight: 600; ${m[4] === 0 ? `color: ${T.muted}` : ''}">${m[4].toFixed(1)}</span></div>
  <div style="display: flex; flex-direction: column; align-items: center; gap: 0"><span style="font-family: ${T.hand}; font-size: 18px; font-weight: 700; line-height: 1; color: ${T.sub}">${slot}</span>${edge}</div>
  <div style="display: flex; align-items: center; gap: 6px; min-width: 0; flex-direction: row-reverse; text-align: right">${ringed(t[0], 28)}<div style="display: flex; flex-direction: column; min-width: 0; flex-grow: 1"><span style="font-size: 13px; font-weight: 600; white-space: nowrap">${t[1]}</span><span style="font-size: 10.5px; color: ${T.muted}; white-space: nowrap">${t[3]}</span></div><span style="font-family: ${T.round}; font-size: 15px; font-weight: 600">${t[4].toFixed(1)}</span></div>
</div>`;
  }).join('');
  const rules = []; for (let i = 1; i < 10; i++) rules.push(...rLine(20, 318 + i * 50, 410, 318 + i * 50 + (i % 2 ? 1 : -1), { seed: 40 + i, roughness: 0.8 }));
  const barMe = rLine(30, 274, 30 + 370 * 0.59, 274, { seed: 3, roughness: 0.8 });
  const barThem = rLine(30 + 370 * 0.59 + 6, 274, 400, 274, { seed: 4, roughness: 0.8 });
  const ringMe = rCircle(50, 196, 58, { seed: 2 });
  const inner = `${board()}
${topBar({ tint: T.tint })}
${segmented(1, 110, { tint: T.tint })}
<div style="position: absolute; left: 25px; top: 171px">${logo('LT', 50)}</div>
<div style="position: absolute; right: 25px; top: 171px">${logo('BkB', 50)}</div>
${hand('you · 8-1', 18, 228, { size: 19, color: '#B3A9FF' })}
${hand('BkB · 3-6', 340, 228, { size: 19, color: T.sub })}
<svg aria-hidden="true" width="430" height="932" style="position: absolute; left: 0; top: 0; pointer-events: none">
  ${strokePaths(ringMe, '#8B7CFF', 2.2, chalkAttr(0.95))}
  <text x="92" y="214" font-family="ui-rounded, 'SF Pro Rounded', -apple-system, system-ui, sans-serif" font-size="40" font-weight="600" letter-spacing="-1" fill="${T.ink}" filter="url(#chalk)">138.3</text>
  <text x="338" y="214" text-anchor="end" font-family="ui-rounded, 'SF Pro Rounded', -apple-system, system-ui, sans-serif" font-size="40" font-weight="600" letter-spacing="-1" fill="${T.sub}" filter="url(#chalk)">131.8</text>
  ${strokePaths(barMe, '#8B7CFF', 5, chalkAttr(0.9))}${strokePaths(barThem, T.ink, 5, chalkAttr(0.35))}
  ${strokePaths(rules, T.ink, 1.1, chalkAttr(0.16))}
</svg>
${hand('vs', 203, 186, { size: 24, color: T.muted })}
${hand('59% to win', 30, 284, { size: 20, color: T.sub })}
${hand('TE bye is the swing: −9.6', 196, 284, { size: 20 })}
<div style="position: absolute; left: 14px; right: 14px; top: 318px">${rows}</div>
${tabBar(0, { tint: 'rgba(30,34,36,0.55)' })}`;
  return phone(inner, { bg: T.bg, ink: T.ink });
}

module.exports = { T, families, chip, ringed, hand, board, thisWeek, matchup };
