// Round 19 · Win chance (Nov 24). Round 7 drew "59% to win" under the chalk scoreboard; the app left it
// out (the engine has no win probability yet). Six ways to draw it, all in the kit we have (chalk panel,
// Caveat hand, film type, mono labels, LT purple), each shown two ways:
//   row 1: in place on the Matchup tab, Thursday before kickoff (round 7's board, week 10);
//   row 2: through week 10 as it really went (the round 11 live log): 59% Thursday, 16% when St. Brown
//          scored 25.8 in Munich, a lead change at 12:54p, >99% by 5:30p, won 150.7–123.9.
// The chance is a stand-in (r19/r19_data.py): normal on the projected margin, spread 28 points before
// kickoff, shrinking with the square root of the projected points left to play.
const fs = require('fs');
const path = require('path');
const K = require('./core');
const { ROWS, tier, fmt, C, topBar, segmented, tabBar, markerLoop, rLine, rCircle, rEllipse, rRect, strokePaths, blob, HEAD, FILTERS } = K;
const F = require('./c_film');
const { T, families, mono, phoneH, chalkPanel, chalkSvg, chalkAttr, ringLogo, ink } = require('./r7');

const D = JSON.parse(fs.readFileSync(path.join(K.S, 'r19/r19.json'), 'utf8'));
const M = Object.fromEntries(D.moments.map((m) => [m.id, m]));
const W = 394;
const YOU_HAND = '#B3A9FF';
const f1 = (x) => x.toFixed(1);
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
const isPre = (m) => m.share_left >= 0.999 && m.me.live === 0;
const isFinal = (m) => m.share_left === 0;
const LEAD = ROWS.filter(([, a, b]) => a[4] > b[4]).length; // slots you lead on Thursday's projections
function pct(m) {
  if (isFinal(m)) return m.chance >= 0.5 ? 'won' : 'lost';
  if (m.chance >= 0.995) return '>99%';
  if (m.chance <= 0.005) return '<1%';
  return `${Math.round(m.chance * 100)}%`;
}
const finalWords = (m) => `${m.chance >= 0.5 ? 'won' : 'lost'} by ${f1(Math.abs(m.me.live - m.opp.live))}`;
const hand = (t, style, o = {}) => `<span style="position: absolute; ${style}; font-family: ${T.hand}; font-size: ${o.size || 20}px; font-weight: 700; color: ${o.color || T.chalk}; white-space: nowrap; line-height: 1">${t}</span>`;
const at = (style, html) => `<div style="position: absolute; ${style}">${html}</div>`;

// ---------- the scoreboard's top half, as round 7 drew it ----------
function top(m) {
  const pre = isPre(m), fin = isFinal(m);
  const a = pre ? m.me.proj : m.me.live, b = pre ? m.opp.proj : m.opp.live;
  const state = pre ? mono('Proj', { size: 9.5 }) : fin ? mono('Final', { size: 9.5 }) : mono('Live', { size: 9.5, color: C.red });
  const right = pre || fin ? mono('Wk 10 · Thu–Mon', { size: 9.5 }) : mono(`proj ${f1(m.me.proj)}–${f1(m.opp.proj)}`, { size: 9.5 });
  return `${at('left: 10px; top: 10px', ringLogo('LT', 58, T.you, { seed: 2, w: 2.6 }))}
${at('right: 10px; top: 10px', ringLogo('BkB', 58, T.chalk, { seed: 6 }))}
<div style="position: absolute; left: 88px; right: 88px; top: 24px; display: grid; grid-template-columns: 1fr auto 1fr; align-items: baseline">
  <span style="font-family: ${T.cond}; font-size: 40px; font-weight: 800; line-height: 1; letter-spacing: -0.5px">${f1(a)}</span>
  <span style="font-family: ${T.hand}; font-size: 24px; font-weight: 700; color: ${T.chalkMuted}; padding: 0 4px">vs</span>
  <span style="font-family: ${T.cond}; font-size: 40px; font-weight: 800; line-height: 1; letter-spacing: -0.5px; color: ${T.sub}; text-align: right">${f1(b)}</span>
</div>
<div style="position: absolute; left: 90px; right: 90px; top: 70px; display: flex; justify-content: space-between">${state}${right}</div>
${hand('you · 8-1', 'left: 14px; top: 90px', { size: 18, color: YOU_HAND })}
${hand('BkB · 3-6', 'right: 14px; top: 90px', { size: 18, color: T.chalkSub })}`;
}
// bottom-right note: Thursday, the slots you lead; live, how many of yours have played
const corner = (m, y) => (isPre(m) ? at(`right: 18px; top: ${y}px`, mono(`You lead ${LEAD} of 10 slots`, { size: 9.5 }))
  : isFinal(m) ? '' : at(`right: 18px; top: ${y}px`, mono(`${m.me.played} of 10 yours played`, { size: 9.5 })));

// ---------- A · the rope (round 7, with a midfield mark and a knot) ----------
function ropeA(m, s = 1) {
  const x0 = 18, x1 = W - 18, y = 120, c = isFinal(m) ? (m.chance >= 0.5 ? 1 : 0) : m.chance;
  const xs = x0 + (x1 - x0) * c;
  let svg = '';
  if (c > 0.01) svg += strokePaths(rLine(x0, y, xs - (c < 0.99 ? 3 : 0), y, { seed: 3 + s, roughness: 0.8 }), T.you, 5, chalkAttr(0.95));
  if (c < 0.99) svg += strokePaths(rLine(xs + 5, y, x1, y, { seed: 4 + s, roughness: 0.8 }), T.chalk, 5, chalkAttr(0.33));
  svg += strokePaths(rLine(W / 2, y - 11, W / 2, y + 11, { seed: 9, roughness: 0.6 }), T.chalk, 1.6, chalkAttr(0.5));
  if (!isFinal(m)) svg += strokePaths(rCircle(xs, y, 13, { seed: 5 + s, roughness: 1.1 }), T.chalk, 2, chalkAttr(0.9));
  const label = isFinal(m) ? finalWords(m) : `${pct(m)} to win`;
  return `${chalkSvg(W, 158, svg)}
${hand(label, 'left: 18px; top: 132px')}
${corner(m, 136)}`;
}

// ---------- B · field position: your end zone to theirs, the ball spotted at your chance ----------
function fieldB(m, s = 1) {
  const fy = 112, fh = 28, ez = 24, gx0 = 18 + ez, gx1 = W - 18 - ez, GL = gx1 - gx0, cy = fy + fh / 2;
  const fin = isFinal(m), won = m.chance >= 0.5;
  const c = fin ? (won ? 1 : 0) : m.chance;
  const xb = fin ? (won ? (gx1 + W - 18) / 2 : (18 + gx0) / 2) : gx0 + GL * c;
  let svg = `<rect x="18" y="${fy}" width="${ez}" height="${fh}" fill="${rgba(T.you, 0.30)}"></rect><rect x="${gx1}" y="${fy}" width="${ez}" height="${fh}" fill="rgba(237,237,228,0.09)"></rect>`;
  svg += strokePaths(rRect(18, fy, W - 36, fh, { seed: 21, roughness: 0.7 }), T.chalk, 1.5, chalkAttr(0.55));
  for (const gx of [gx0, gx1]) svg += strokePaths(rLine(gx, fy, gx, fy + fh, { seed: 22, roughness: 0.5 }), T.chalk, 2, chalkAttr(0.8));
  let nums = '';
  for (let yd = 10; yd <= 90; yd += 10) {
    const x = gx0 + (GL * yd) / 100;
    svg += strokePaths(rLine(x, fy + 2, x, fy + fh - 2, { seed: 30 + yd, roughness: 0.4 }), T.chalk, 1, chalkAttr(yd === 50 ? 0.5 : 0.25));
    nums += `<text x="${(x + 4).toFixed(1)}" y="${fy + fh - 4}" font-family="Caveat, cursive" font-size="10.5" font-weight="700" fill="rgba(237,237,228,0.42)">${yd <= 50 ? yd : 100 - yd}</text>`;
  }
  if (xb > gx0 + 1) svg += strokePaths(rLine(gx0, cy, xb - 7, cy, { seed: 40 + s, roughness: 0.7 }), T.you, 4, chalkAttr(0.9));
  svg += `<ellipse cx="${xb.toFixed(1)}" cy="${cy}" rx="7.5" ry="4.6" fill="#EDEDE4" opacity="0.92" filter="url(#chalk)"></ellipse><path d="M${(xb - 2.5).toFixed(1)} ${cy} H${(xb + 2.5).toFixed(1)}" stroke="#1C2123" stroke-width="1.1"></path>`;
  const ez1 = `<text x="${18 + ez / 2}" y="${cy + 4}" text-anchor="middle" font-family="Caveat, cursive" font-size="13" font-weight="700" fill="${YOU_HAND}">LT</text>`;
  const ez2 = `<text x="${gx1 + ez / 2}" y="${cy + 4}" text-anchor="middle" font-family="Caveat, cursive" font-size="11" font-weight="700" fill="rgba(237,237,228,0.6)">BkB</text>`;
  const yd = Math.round(c * 100);
  const spot = fin ? (won ? `Touchdown · ${finalWords(m)}` : `Turnover · ${finalWords(m)}`)
    : c >= 0.995 ? 'first and goal' : yd > 50 ? `ball on their ${100 - yd}` : yd < 50 ? `ball on your ${yd}` : 'ball at midfield';
  const label = fin ? hand(spot, 'left: 18px; top: 148px')
    : `${hand(pct(m), 'left: 18px; top: 146px', { size: 22 })}${hand(`· ${spot}`, `left: ${18 + pct(m).length * 10 + 8}px; top: 149px`, { size: 18, color: T.chalkSub })}`;
  return `${chalkSvg(W, 172, svg + nums + ez1 + ez2)}
${label}
${corner(m, 153)}`;
}

// ---------- C · tally: the week played 100 times, counted the chalkboard way ----------
// One block of 100 tallies (two rows of ten fives): your wins first in purple, then theirs in chalk.
function tallyC(m) {
  const fin = isFinal(m);
  const n = fin ? (m.chance >= 0.5 ? 100 : 0) : Math.round(m.chance * 100);
  const mine = [], theirs = [];
  for (let i = 0; i < 100; i++) {
    const row = Math.floor(i / 50), g = Math.floor((i % 50) / 5), k = i % 5, gx = 18 + g * 27, y = 114 + row * 30;
    const seg = k < 4 ? rLine(gx + k * 4.2, y, gx + k * 4.2 + 0.5, y + 21, { seed: 100 + i, roughness: 0.5, bowing: 0.6 })
      : rLine(gx - 3, y + 17, gx + 16, y + 4, { seed: 100 + i, roughness: 0.5, bowing: 0.6 });
    (i < n ? mine : theirs).push(...seg);
  }
  const svg = strokePaths(mine, T.you, 2.1, chalkAttr(0.95)) + strokePaths(theirs, T.chalk, 1.9, chalkAttr(0.42));
  const cap = isPre(m) ? 'If this week were played 100 times' : fin ? `Played once · ${finalWords(m)}` : 'The rest of the week, played 100 times';
  return `${chalkSvg(W, 186, svg)}
${hand(String(n), 'right: 46px; top: 114px', { size: 24, color: YOU_HAND })}${hand('you', 'right: 18px; top: 120px', { size: 15, color: YOU_HAND })}
${hand(String(100 - n), 'right: 46px; top: 143px', { size: 24, color: T.chalkSub })}${hand('BkB', 'right: 14px; top: 149px', { size: 15, color: T.chalkSub })}
${at('left: 18px; top: 170px', mono(cap, { size: 9.5 }))}`;
}

// ---------- D · the curve: every way the week can end, the part above a tie shaded yours ----------
function curveD(m, s = 1) {
  const base = 166, cx = W / 2, k = (W / 2 - 18) / 70, xm = (v) => cx + v * k, H = 48;
  const sig = D.sigma * Math.sqrt(m.share_left), mu = m.margin;
  let svg = strokePaths(rLine(18, base, W - 18, base, { seed: 50, roughness: 0.5 }), T.chalk, 1.2, chalkAttr(0.4));
  svg += `<path d="M${cx} ${base} V${base - 56}" stroke="${T.chalk}" stroke-width="1.4" stroke-dasharray="3 4" opacity="0.5"></path>`;
  let label;
  if (sig < 0.5) {
    const x = Math.max(24, Math.min(W - 24, xm(mu)));
    svg += strokePaths(rLine(x, base, x, base - H, { seed: 51, roughness: 0.6 }), m.chance >= 0.5 ? T.you : T.chalk, 4, chalkAttr(0.95));
    label = hand(finalWords(m), `left: ${Math.min(W - 130, x + 10)}px; top: ${base - 46}px`);
  } else {
    const peak = Math.min(H, 40 * (D.sigma / sig));
    const pts = [];
    for (let x = 18; x <= W - 18; x += 2) { const v = (x - cx) / k; pts.push([x, base - peak * Math.exp(-((v - mu) ** 2) / (2 * sig * sig))]); }
    const side = (keep) => { const p = pts.filter(([x]) => keep(x)); if (!p.length) return ''; return `M${p[0][0]} ${base} ${p.map(([x, y]) => `L${x} ${y.toFixed(1)}`).join(' ')} L${p[p.length - 1][0]} ${base} Z`; };
    svg += `<path d="${side((x) => x >= cx)}" fill="${rgba(T.you, 0.42)}" filter="url(#chalk)"></path><path d="${side((x) => x <= cx)}" fill="rgba(237,237,228,0.10)" filter="url(#chalk)"></path>`;
    svg += `<path d="${pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y.toFixed(1)}`).join(' ')}" fill="none" stroke="${T.chalk}" stroke-width="1.8" stroke-linejoin="round" filter="url(#chalk)" opacity="0.85"></path>`;
    const lx = mu >= 0 ? Math.min(W - 86, xm(mu) + sig * k * 0.7 + 6) : cx + 14;
    label = `${hand(pct(m), `left: ${lx}px; top: ${base - 40}px`, { size: 22 })}${hand('yours', `left: ${lx}px; top: ${base - 20}px`, { size: 14, color: YOU_HAND })}`;
  }
  const ax = `${at(`left: 18px; top: ${base + 6}px`, mono('BkB by 70', { size: 8 }))}${at(`left: ${cx - 9}px; top: ${base + 6}px`, mono('tie', { size: 8 }))}${at(`right: 18px; top: ${base + 6}px`, mono('you by 70', { size: 8 }))}`;
  return `${chalkSvg(W, 190, svg)}
${label}
${ax}`;
}

// ---------- E · the worm: the chance through the week, on an axis of points played ----------
function wormE(m, s = 1) {
  const x0 = 36, x1 = W - 16, yT = 114, yB = 172, X = (x) => x0 + (x1 - x0) * x, Y = (c) => yB - (yB - yT) * c, y50 = Y(0.5);
  const upto = D.worm.filter((p) => p.t <= m.t || p === D.worm[0]);
  let svg = strokePaths(rLine(x0, yB, x1, yB, { seed: 60, roughness: 0.5 }), T.chalk, 1.2, chalkAttr(0.4));
  svg += `<path d="M${x0} ${y50.toFixed(1)} H${x1}" stroke="${T.chalk}" stroke-width="1.2" stroke-dasharray="3 4" opacity="0.4"></path>`;
  const ticks = D.windows.map((w) => `<path d="M${X(w.x).toFixed(1)} ${yB} v4" stroke="${T.chalk}" stroke-width="1.2" opacity="0.5"></path><text x="${(X(w.x) + 2).toFixed(1)}" y="${yB + 14}" font-family="JetBrains Mono, monospace" font-size="7.5" letter-spacing="0.6" fill="${T.muted}">${w.short}</text>`).join('');
  const d = upto.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)} ${Y(p.c).toFixed(1)}`).join(' ');
  const id = `w19${m.id}${s}`;
  // purple while you're favored, chalk while you're not
  svg += `<clipPath id="${id}a"><rect x="0" y="0" width="${W}" height="${y50.toFixed(1)}"></rect></clipPath><clipPath id="${id}b"><rect x="0" y="${y50.toFixed(1)}" width="${W}" height="100"></rect></clipPath>`;
  if (upto.length > 1) svg += `<g filter="url(#chalk)"><path d="${d}" clip-path="url(#${id}a)" fill="none" stroke="${T.you}" stroke-width="2.6" stroke-linejoin="round"></path><path d="${d}" clip-path="url(#${id}b)" fill="none" stroke="${T.chalk}" stroke-width="2" stroke-linejoin="round" opacity="0.8"></path></g>`;
  const last = upto[upto.length - 1], lx = X(last.x), ly = Y(last.c);
  if (!isFinal(m)) svg += `<path d="M${lx.toFixed(1)} ${ly.toFixed(1)} H${x1}" stroke="${T.chalk}" stroke-width="1.4" stroke-dasharray="1.5 4" stroke-linecap="round" opacity="0.45"></path>`;
  svg += `<circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="4.2" fill="${last.c >= 0.5 ? T.you : T.chalk}"></circle>`;
  const axis = `<text x="${x0 - 6}" y="${yT + 3}" text-anchor="end" font-family="JetBrains Mono, monospace" font-size="7.5" fill="${T.muted}">100</text><text x="${x0 - 6}" y="${(y50 + 3).toFixed(1)}" text-anchor="end" font-family="JetBrains Mono, monospace" font-size="7.5" fill="${T.muted}">50</text><text x="${x0 - 6}" y="${yB + 3}" text-anchor="end" font-family="JetBrains Mono, monospace" font-size="7.5" fill="${T.muted}">0</text>`;
  const label = isFinal(m) ? finalWords(m) : pct(m);
  const lw = label.length * 10;
  const tx = Math.max(x0 + 4, Math.min(x1 - lw, lx + (lx + 12 + lw > x1 ? -lw - 10 : 10)));
  const ty = last.c > 0.7 ? ly + 6 : ly - 26;
  const low = D.low, lowP = D.worm.find((p) => p.t === low.t);
  if (lowP && low.t < m.t) svg += strokePaths(rCircle(X(lowP.x), Y(low.c), 13, { seed: 61, roughness: 1 }), T.chalk, 1.4, chalkAttr(0.55));
  const wait = isPre(m) ? hand('draws itself as the games go', `left: 120px; top: ${yB - 22}px`, { size: 15, color: T.chalkMuted }) : '';
  return `${chalkSvg(W, 206, svg + ticks + axis)}
${hand(label, `left: ${tx}px; top: ${ty}px`, { size: 20 })}
${wait}`;
}

// ---------- F · the board is the bar: your purple washes across the slate up to your chance ----------
function washF(m, s = 1) {
  const h = 158, fin = isFinal(m), c = fin ? (m.chance >= 0.5 ? 1 : 0) : m.chance, xs = W * c, id = `f19${m.id}${s}`;
  let svg = `<defs><linearGradient id="${id}" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="${T.you}" stop-opacity="0.10"></stop><stop offset="1" stop-color="${T.you}" stop-opacity="0.30"></stop></linearGradient></defs>`;
  if (xs > 1) svg += `<rect x="0" y="0" width="${xs.toFixed(1)}" height="${h}" fill="url(#${id})" filter="url(#chalk)"></rect>`;
  if (!fin) svg += strokePaths(rLine(xs, -6, xs, h + 6, { seed: 70 + s, roughness: 1.6, bowing: 3 }), T.you, 2.2, chalkAttr(0.6));
  for (const [a, b] of [[0, 8], [h - 8, h]]) svg += strokePaths(rLine(W / 2, a, W / 2, b, { seed: 71, roughness: 0.4 }), T.chalk, 1.6, chalkAttr(0.55));
  const label = fin ? finalWords(m) : `${pct(m)} to win`, lw = label.length * 9.2;
  const lx = fin ? 18 : xs > lw + 30 ? xs - lw - 12 : xs + 12;
  const cornerOk = isPre(m) ? lx + lw < W - 170 : lx + lw < W - 150;
  return { under: chalkSvg(W, h, svg), over: `${hand(label, `left: ${lx.toFixed(0)}px; top: 128px`, { size: 21 })}${cornerOk ? corner(m, 134) : ''}` };
}

const IDEAS = [
  { key: 'A', name: 'the rope', h: 158, what: 'Round 7’s chalk line, kept: your purple from the left, theirs faint from the right. Adds a midfield mark (so 56% reads as barely ahead) and a chalk knot where they meet.', band: ropeA },
  { key: 'B', name: 'field position', h: 172, what: 'The bar is a field, your end zone to theirs, and the ball is spotted at your chance: 59% is “ball on their 41”, a sure thing is first and goal, a win is a touchdown.', band: fieldB },
  { key: 'C', name: 'tally', h: 186, what: 'Play the week 100 times and count the wins in chalk tallies, fives struck through: you 59, them 41. Round 16’s “100 weeks”, done as a chalkboard count.', band: tallyC },
  { key: 'D', name: 'the curve', h: 190, what: 'Every way the week can end, as one chalk curve of the final margin; the part right of a tie is shaded yours. Through the week the curve narrows to a spike: the uncertainty itself, shrinking.', band: curveD },
  { key: 'E', name: 'the worm', h: 206, what: 'The chance as a line through the week, purple while you’re favored, chalk while you’re not. The axis is points played, so Friday and Saturday take no room; ticks mark the game windows.', band: wormE },
  { key: 'F', name: 'the board is the bar', h: 158, what: 'No bar: your purple washes across the slate up to your chance, with a smudged chalk edge and a midfield mark. Keeps round 7’s panel size; the number rides the edge.', band: washF },
];

function panel(idea, m, s = 1) {
  const b = idea.band(m, s);
  const inner = typeof b === 'string' ? `${top(m)}\n${b}` : `${b.under}\n${top(m)}\n${b.over}`;
  return { inner, h: idea.h };
}

// ---------- row 1: in place on the Matchup tab (round 7's board, Thursday) ----------
function screen(idea) {
  const m = M.thu, { inner: sbInner, h } = panel(idea, m);
  const R0 = 160 + h + 34, RH = Math.min(48, Math.floor((846 - R0) / 10));
  const sq = (n) => `<img src="${blob(HEAD[n])}" alt="" style="width: 34px; height: 34px; border-radius: 8px; object-fit: ${/D\/ST/.test(n) ? 'contain' : 'cover'}; object-position: 50% 15%; background: #1C1C1F; flex-shrink: 0; display: block; ${/D\/ST/.test(n) ? 'padding: 4px; box-sizing: border-box' : ''}">`;
  const rows = ROWS.map(([slot, a, t]) => {
    const e = +(a[4] - t[4]).toFixed(1), k = tier(e), col = k === 'n' ? '#5A5A60' : { sg: C.green, g: C.green, b: C.red, sb: C.red }[k];
    const len = Math.min(1, Math.abs(e) / 12) * 150;
    return `<div style="position: relative; display: grid; grid-template-columns: minmax(0,1fr) 54px minmax(0,1fr); align-items: center; height: ${RH}px">
  <div style="display: flex; align-items: center; gap: 8px; min-width: 0">${sq(a[0])}<div style="display: flex; flex-direction: column; min-width: 0; flex-grow: 1"><span style="font-family: ${T.cond}; font-size: 18px; font-weight: 700; line-height: 1.05; text-transform: uppercase; white-space: nowrap">${a[1]}${a[5] ? ` <span style="padding: 0 4px; border-radius: 3px; background: rgba(255,159,10,0.16); color: ${C.orange}; font-size: 13px">${a[5]}</span>` : ''}</span><span style="font-family: ${T.cond}; font-size: 13px; font-weight: 500; color: ${T.muted}; white-space: nowrap">${a[3]}</span></div><span style="font-family: ${T.cond}; font-size: 22px; font-weight: 700; ${a[4] === 0 ? `color: ${T.muted}` : ''}">${a[4].toFixed(1)}</span></div>
  <div style="display: flex; flex-direction: column; align-items: center; gap: 2px"><span style="padding: 2px 0; width: 44px; text-align: center; border-radius: 5px; background: #1B1B1E; font-family: ${T.mono}; font-size: 10px; font-weight: 700; letter-spacing: 0.8px; color: ${T.sub}">${slot}</span><span style="font-family: ${T.cond}; font-size: 14px; font-weight: 700; color: ${k === 'n' ? T.muted : col}">${fmt(e)}</span></div>
  <div style="display: flex; align-items: center; gap: 8px; min-width: 0; flex-direction: row-reverse; text-align: right">${sq(t[0])}<div style="display: flex; flex-direction: column; min-width: 0; flex-grow: 1"><span style="font-family: ${T.cond}; font-size: 18px; font-weight: 700; line-height: 1.05; text-transform: uppercase; white-space: nowrap; color: ${T.sub}">${t[1]}</span><span style="font-family: ${T.cond}; font-size: 13px; font-weight: 500; color: ${T.muted}; white-space: nowrap">${t[3]}</span></div><span style="font-family: ${T.cond}; font-size: 22px; font-weight: 700; color: ${T.sub}">${t[4].toFixed(1)}</span></div>
  <span style="position: absolute; left: 0; right: 0; bottom: 0; height: 2px; background: rgba(255,255,255,0.05)"></span>
  <span style="position: absolute; bottom: 0; height: 2px; ${e >= 0 ? 'right: 50%' : 'left: 50%'}; width: ${len.toFixed(0)}px; background: ${col}"></span>
</div>`;
  }).join('');
  const teLoop = markerLoop(215, R0 + 5 * RH + RH / 2, 206, RH * 0.6, { size: 4.2, seed: 5, rot: -2.9, turns: 1.08 });
  const inner = `${F.filmLayer()}
${topBar({ tint: T.tint })}
${segmented(1, 110, { tint: T.tint })}
${chalkPanel('left: 18px; top: 160px', W, h, sbInner, { yard: false })}
${mono('Tale of the tape', { style: `position: absolute; left: 22px; top: ${R0 - 22}px`, color: T.ink, w: 700 })}
<div style="position: absolute; right: 22px; top: ${R0 - 30}px; font-family: ${T.marker}; font-size: 17px; color: #FFFFFF; transform: rotate(-3deg)">TE bye = the swing</div>
<div style="position: absolute; left: 14px; right: 14px; top: ${R0}px">${rows}</div>
<svg aria-hidden="true" width="430" height="932" style="position: absolute; left: 0; top: 0; pointer-events: none">${ink(teLoop)}</svg>
${tabBar(0, { tint: 'rgba(24,24,26,0.55)' })}`;
  return { body: phoneH(inner, 932), h: 932 };
}

// ---------- row 2: the same scoreboard at five moments of week 10 ----------
function week(idea) {
  const GAP = 22, HEAD_H = 26, PAD = 26;
  let y = PAD, html = '';
  D.moments.forEach((m, i) => {
    const { inner, h } = panel(idea, m, i + 1);
    const c = isFinal(m) ? '' : ` · ${pct(m)}`;
    html += `${at(`left: 22px; top: ${y}px`, mono(`${m.title}${c}`, { size: 10.5, color: T.sub, w: 700 }))}
${chalkPanel(`left: 18px; top: ${y + HEAD_H}px`, W, h, inner, { yard: false })}`;
    y += HEAD_H + h + GAP;
  });
  const H = y + 52;
  const foot = `<div style="position: absolute; left: 22px; right: 22px; top: ${y + 2}px; font-size: 12.5px; line-height: 1.35; color: ${T.muted}">Week 10 as logged: ${D.lead_changes} lead change, a low of ${Math.round(D.low.c * 100)}% Sunday morning. The chance is a stand-in (spread ${D.sigma} points at kickoff).</div>`;
  const body = `<div style="width: 430px; height: ${H}px; position: relative; overflow: hidden; background: ${T.bg}; color: ${T.ink}; font-family: -apple-system, system-ui, 'SF Pro Text', 'Helvetica Neue', sans-serif; font-variant-numeric: tabular-nums">
<svg aria-hidden="true" width="430" height="${H}" style="position: absolute; left: 0; top: 0; pointer-events: none"><defs>${FILTERS}</defs><rect width="430" height="${H}" filter="url(#grain)" opacity="0.10"></rect></svg>
${html}
${foot}
</div>`;
  return { body, h: H };
}

const ROWS19 = [
  { item: 'In place, Thursday', key: 'W19', sub: 'The Matchup tab as round 7 drew it (week 10, before Thursday’s kickoff: 138.3 vs 131.8, 59%), with only the scoreboard’s bar changed.', variants: IDEAS.map((i) => ({ name: i.name, what: i.what, v: screen(i) })) },
  { item: 'Through week 10', key: 'W19wk', sub: 'The same scoreboard at five real moments of week 10: Thursday 59%; Sunday 10:44a, 16% after St. Brown’s 25.8 in Munich; the lead change at 12:54p; >99% at 5:30p; final, won 150.7–123.9.', variants: IDEAS.map((i) => ({ name: i.name, what: '', v: week(i) })) },
];

const NOTES = {
  real: `Real: week 10’s lineups, ESPN’s projections (Thursday’s from round 7’s pull; from Sunday on, ESPN’s live projections) and every score, from round 11’s live log. BkB renamed itself “KoM” on Monday; the boards keep BkB.\n\nStand-in: the chance itself. A normal on the projected margin, spread ${D.sigma} points before kickoff, shrinking with the square root of the projected points left to play. ${D.sigma} is picked so round 7’s 59% stands. Proposed: the engine fits the spread on past weeks of your league (how far real margins strayed from ESPN’s), so 59% means you win about 59 of 100 such weeks; Receipts can check it.\n\nLeft out on purpose: pips (they already mean conviction) and the white marker (it marks the one thing; here, the swing).`,
};

module.exports = { ROWS: ROWS19, IDEAS, NOTES, families };
