// Round 20 · Onboarding (Nov 25). Luis: "start looking at the onboarding screens designs ... so we can finalize the
// overall look". Round 14 (Nov 17) drew onboarding's structure in the round 12 look; none of it was picked.
// Page r20: the first run, seven screens left to right, in three looks (rows A–C), on Claude's recommended path
// through round 14's open rows: one welcome with Apple or Google (1A, with 1C's sample-week link), three platform
// cards (2A), paste an ESPN link and see the league (3A), a private league signs in to ESPN in a sheet (4A,
// decided Nov 25), the team list (7A; 7C after a private sign-in), your leagues with platform tags (8A), and a
// screen before iOS's notification alert (10A). No email anywhere (decided Nov 25).
// Page r20b: several leagues from several platforms on one account, in the app's own look (rows of choices).
const K = require('./core');
const F = require('./c_film');
const R7 = require('./r7');
const R9 = require('./r9');
const R10 = require('./r10');
const X = require('./k14');
const R14 = require('./r14');
const BM = require('../brand/marks');
require('../brand/marks2');
const { C, logo, blob, HEAD, glassBg, rPath, rLine, rEllipse, rCircle, rRect, strokePaths, arrowHead, markerLoop } = K;
const { T, mono, chalkPanel, chalkSvg, chalkAttr, ringImg } = R7;
const { cond } = R10;
const { phone, text, flowCard, sheet, btn, link, chev, scrim, field, notif } = X;
const { acctPair, PLAT, platTile, platTag, coin, check, TEAMS, LEAGUE, SL } = R14;

const families = [...R7.families, 'Big+Shoulders+Display:wght@900'];
const SYS = "-apple-system, system-ui, 'SF Pro Display', 'Helvetica Neue', sans-serif";
const REC = Object.fromEntries(Object.entries(R7.LD.M).map(([id, g]) => [R7.AB[id], g.rec]));
const STEPS = ['Sign in', 'League', 'Team', 'Alerts'];
const PRIVATE = 'Work League'; // made up: Luis's league is public
const at = (style, inner) => `<div style="position: absolute; ${style}">${inner}</div>`;
const hand = (t, size, col, style = '') => `<div style="position: absolute; font-family: ${T.hand}; font-size: ${size}px; font-weight: 700; line-height: 1.05; color: ${col}; white-space: nowrap; z-index: 14; ${style}">${t}</div>`;
const marker = (t, style, size = 19) => `<div style="position: absolute; ${style}; font-family: ${T.marker}; font-size: ${size}px; line-height: 1.05; color: #FFFFFF; white-space: nowrap; z-index: 14">${t}</div>`;
const inkSvg = (w, h, body, style) => `<svg aria-hidden="true" width="${w}" height="${h}" style="position: absolute; ${style}; pointer-events: none; overflow: visible; z-index: 14">${body}</svg>`;
const col = (inner, top = 60, gap = 14) => `<div style="position: absolute; left: 18px; right: 18px; top: ${top}px; display: flex; flex-direction: column; gap: ${gap}px">${inner}</div>`;
const foot = (inner, bottom = 40) => `<div style="position: absolute; left: 18px; right: 18px; bottom: ${bottom}px; display: flex; flex-direction: column; gap: 6px">${inner}</div>`;
const sys = (t, size, o = {}) => `<span style="font-family: ${SYS}; font-size: ${size}px; font-weight: ${o.w || 700}; line-height: ${o.lh || 1.1}; letter-spacing: ${o.ls ?? -0.4}px; color: ${o.color || T.ink}; ${o.style || ''}">${t}</span>`;

// ---------- the Slate Crest (b2 B1, Nov 18), drawn from the brand page's code ----------
let cid = 0;
function crest(w, o = {}) {
  const vb = o.vb || [140, 40, 744, 880];
  const h = Math.round((w * vb[3]) / vb[2]);
  return `<svg role="img" aria-label="Film Room" width="${w}" height="${h}" viewBox="${vb.join(' ')}" style="display: block; flex-shrink: 0; overflow: visible">${BM.DRAW.slateCrest({ ...(o.pal || BM.PAL.slateCrest.onDark) }, `cr20_${cid++}`, { word: o.word })}</svg>`;
}
const crestTile = (s) => `<span aria-hidden="true" style="width: ${s}px; height: ${s}px; border-radius: ${Math.round(s * 0.2237)}px; background: linear-gradient(165deg, #F3EEE3 0%, #DCD3C2 100%); display: inline-flex; align-items: center; justify-content: center; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.45)">${crest(Math.round(s * 0.86), { pal: BM.PAL.slateCrest.default, word: '', vb: [150, 120, 724, 800] })}</span>`;

// ---------- shared copy ----------
const PROMISES = [['▲', C.green, 'A call on every close start/sit'], ['✓', T.ink, 'Graded every Tuesday, right or wrong'], ['●', T.muted, 'Every reason shown, with its evidence']];
const WELCOME = 'Start/sit calls for your ESPN, Sleeper and Yahoo leagues, made on film and graded every week.';
const NO_EMAIL = 'No email, no password: Apple or Google signs you in. Film Room never posts to a league.';
const HOW = {
  espn: 'A link or ID. A private league signs in to ESPN.',
  sleeper: 'Your username. Every 2026 league comes with it.',
  yahoo: 'Sign in with Yahoo. Read-only.',
};
const KINDS = [
  ['clock', 'Before a lock', '1 hour to lock: Jameson W. or Meyers'],
  ['call', 'A new call', 'New call: start Walker III over Henry'],
  ['cross', 'Injuries', 'Wilson is questionable (hamstring)'],
  ['check', 'Graded weeks', 'Week 11 graded: 3 of 4 right'],
];
const kindIcon = (k, s = 20, c = 'currentColor') => {
  const p = {
    clock: '<circle cx="12" cy="12" r="8.5"></circle><path d="M12 7.5V12l3 2"></path>',
    call: '<path d="M12 4l7 13H5z"></path>',
    cross: '<path d="M12 5v14M5 12h14"></path>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"></path>',
  }[k];
  return `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink: 0">${p}</svg>`;
};

// ======================= the three looks =======================
// Each look gives the same parts: frame, head (progress + title + sub), cardTitle, primary, secondary, emph (marks
// the one thing: chalk, the white marker, or a violet outline), sel (a selected card's style) and consent.

// ---------- A · Chalk talk: every step opens on a chalkboard; the steps are a play ----------
function chalkRoute(step, w) {
  const x0 = 28, y = 28, dx = 46;
  const pts = STEPS.map((_, i) => [x0 + i * dx, y + (i % 2 ? 7 : 0)]);
  let svg = '';
  for (let i = 0; i < 3; i++) svg += strokePaths(rLine(pts[i][0] + 11, pts[i][1], pts[i + 1][0] - 11, pts[i + 1][1], { seed: 20 + i, roughness: 0.7 }), T.chalkMuted, 1.6, `${chalkAttr(0.7)} stroke-dasharray="4 5"`);
  svg += `<path d="${arrowHead(pts[3][0] + 18, pts[3][1], 0, 7)}" fill="none" stroke="${T.chalkMuted}" stroke-width="1.6" ${chalkAttr(0.6)}></path>`;
  pts.forEach(([x, yy], i) => {
    if (i < step) svg += `<circle cx="${x}" cy="${yy}" r="6.5" fill="${T.chalk}" ${chalkAttr(0.85)}></circle>`;
    else if (i === step) svg += strokePaths(rCircle(x, yy, 19, { seed: 30 + i }), T.chalk, 2.4, chalkAttr(0.95)) + strokePaths(rCircle(x, yy, 30, { seed: 40 + i, roughness: 1.7 }), T.chalk, 1.4, chalkAttr(0.55));
    else svg += strokePaths(rCircle(x, yy, 16, { seed: 30 + i }), T.chalkMuted, 1.6, chalkAttr(0.5));
  });
  return chalkSvg(w, 70, svg) + hand(`${step + 1} of 4 · ${STEPS[step].toLowerCase()}`, 19, T.chalkSub, `left: ${x0 + 3 * dx + 30}px; top: ${y - 10}px`);
}
const A = {
  key: 'A', name: 'Chalk talk',
  what: 'The coach walks you through it. Each step opens on a chalkboard with the title in Caveat, the four steps drawn as a play (done, here, to go), and chalk circling the one thing to tap. Glass cards and violet buttons below, as in the app.',
  frame: (inner) => phone(`${F.filmLayer()}${inner}`),
  head(step, title, sub, o = {}) {
    const w = 394, h = o.h || 170;
    const panel = chalkPanel('left: 0; top: 0', w, h, `${step == null ? '' : chalkRoute(step, w)}${o.art ? o.art(w, h) : ''}<div style="position: absolute; left: 18px; bottom: ${o.titleBottom ?? 14}px; right: ${o.titleRight ?? 18}px; font-family: ${T.hand}; font-size: ${o.size || 44}px; font-weight: 700; line-height: 0.95; color: ${T.chalk}">${title}</div>`, { yard: false });
    return `<div style="position: relative; height: ${h}px">${panel}</div>${sub ? text(sub, { size: 15.5 }) : ''}`;
  },
  cardTitle: (t) => cond(t, 22, { w: 700 }),
  sheetTitle: (t) => `<span style="font-family: ${T.hand}; font-size: 38px; font-weight: 700; line-height: 1; color: ${T.chalk}">${t}</span>`,
  primary: (l) => btn(l, { primary: true }),
  secondary: (l) => link(l, { color: T.sub }),
  // ring: the box to circle, relative to the wrapped block; note: [text, css]
  emph(inner, h, ring, note) {
    const pad = 16, w = ring.w + pad * 2, hh = ring.h + pad * 2;
    const loop = strokePaths(rEllipse(w / 2, hh / 2, ring.w + 20, ring.h + 14, { seed: ring.seed || 8, roughness: 1.6 }), T.chalk, 2.4, chalkAttr(0.92));
    return `<div style="position: relative; height: ${h}px">${inner}${chalkSvg(w, hh, loop, `left: ${ring.x - pad}px; top: ${ring.y - pad}px; z-index: 14`)}${note ? hand(note[0], 26, T.chalk, note[1]) : ''}</div>`;
  },
  sel: '',
  consent(w) {
    const h = 170;
    const list = (x, head, items, glyph, c) => `<div style="position: absolute; left: ${x}px; top: 12px; width: ${w / 2 - 24}px; display: flex; flex-direction: column; gap: 3px">
      <span style="font-family: ${T.hand}; font-size: 25px; font-weight: 700; color: ${T.chalk}">${head}</span>
      ${items.map((t) => `<span style="display: flex; gap: 7px; font-family: ${T.hand}; font-size: 19px; font-weight: 600; line-height: 1.05; color: ${T.chalkSub}"><span style="color: ${c}; flex-shrink: 0">${glyph}</span>${t}</span>`).join('')}</div>`;
    const divider = strokePaths(rLine(w / 2, 16, w / 2 - 2, h - 16, { seed: 3, roughness: 1 }), T.chalkMuted, 1.6, chalkAttr(0.6));
    return `<div style="position: relative; height: ${h}px">${chalkPanel('left: 0; top: 0', w, h, `${chalkSvg(w, h, divider)}${list(16, 'it keeps', ['ESPN’s two sign-in cookies', 'encrypted, on our server', 'to read your leagues'], '✓', T.chalk)}${list(w / 2 + 14, 'it never', ['sees your password', 'sets a lineup', 'posts to the league'], '✗', T.chalkMuted)}`, { yard: false })}</div>`;
  },
};

// ---------- B · Title cards: film type on film, a film strip counts the steps, the white marker ----------
function filmStrip(step, w = 394) {
  const h = 46, fw = w / 4;
  const holes = (y) => Array.from({ length: 22 }, (_, i) => `<rect x="${7 + i * 18}" y="${y}" width="9" height="5" rx="1.5" fill="#050506"></rect>`).join('');
  const frames = STEPS.map((s, i) => {
    const x = i * fw + 3, on = i === step, done = i < step;
    return `<rect x="${x}" y="10" width="${fw - 6}" height="${h - 20}" rx="2" fill="${on ? '#F2F2F0' : done ? 'rgba(242,242,240,0.16)' : 'rgba(242,242,240,0.05)'}"></rect><text x="${x + (fw - 6) / 2}" y="${h / 2 + 4}" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-size="10" font-weight="700" letter-spacing="1.2" fill="${on ? '#0A0A0B' : done ? T.sub : '#5A5A60'}">${done ? '✓ ' : ''}${s.toUpperCase()}</text>`;
  }).join('');
  return `<svg role="img" aria-label="Step ${step + 1} of 4: ${STEPS[step]}" width="${w}" height="${h}" style="display: block; flex-shrink: 0"><rect width="${w}" height="${h}" rx="4" fill="#19191C"></rect>${holes(2.5)}${holes(h - 7.5)}${frames}</svg>`;
}
const B = {
  key: 'B', name: 'Title cards',
  what: 'Each step is a title card on film: a film strip counts the four steps, the title is in film type, and the white marker circles the one thing to tap (the telestrator, as on the app’s boards). The primary button is film white. Chalk stays on the app’s own boards.',
  frame: (inner) => phone(`${F.filmLayer()}${inner}`),
  head(step, title, sub, o = {}) {
    return `${step == null ? '' : filmStrip(step)}<div style="display: flex; flex-direction: column; gap: 8px; margin-top: 8px">${o.eyebrow ? mono(o.eyebrow, { color: T.sub, w: 700 }) : ''}${cond(title, o.size || 54, { lh: 0.92, style: 'white-space: normal' })}${sub ? text(sub, { size: 15.5 }) : ''}</div>`;
  },
  cardTitle: (t) => cond(t, 23, { w: 700 }),
  sheetTitle: (t) => cond(t, 36),
  primary: (l) => `<button style="display: flex; align-items: center; justify-content: center; height: 54px; width: 100%; border-radius: 27px; background: #F2F2F0; color: #0A0A0B; font-family: ${T.cond}; font-size: 22px; font-weight: 800; letter-spacing: 0.6px; text-transform: uppercase; box-shadow: 0 8px 24px rgba(0,0,0,0.4); white-space: nowrap">${l}</button>`,
  secondary: (l) => `<a href="#" style="display: block; text-align: center; padding: 8px 0; font-family: ${T.mono}; font-size: 11px; font-weight: 700; letter-spacing: 1.2px; text-transform: uppercase; color: ${T.sub}">${l}</a>`,
  emph(inner, h, ring, note) {
    const pad = 18, w = ring.w + pad * 2, hh = ring.h + pad * 2;
    const loop = F.ink(markerLoop(w / 2, hh / 2, ring.w / 2 + 10, ring.h / 2 + 6, { seed: ring.seed || 3, size: 4.5 }));
    return `<div style="position: relative; height: ${h}px">${inner}${inkSvg(w, hh, loop, `left: ${ring.x - pad}px; top: ${ring.y - pad}px`)}${note ? marker(note[0], note[1]) : ''}</div>`;
  },
  sel: '',
  consent(w) {
    const rowsOf = (items, glyph, c) => items.map((t) => `<span style="display: flex; gap: 8px; align-items: baseline; font-size: 13.5px; line-height: 1.3; color: ${T.ink}"><span style="font-family: ${T.cond}; font-size: 16px; font-weight: 800; color: ${c}; width: 12px; flex-shrink: 0">${glyph}</span>${t}</span>`).join('');
    return `<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px; padding: 14px 16px; border-radius: 14px; background: #131315; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.08)">
      <div style="display: flex; flex-direction: column; gap: 7px">${mono('It keeps', { w: 700, color: T.sub })}${rowsOf(['ESPN’s two sign-in cookies', 'Encrypted, on Film Room’s server', 'To read your leagues and live scores'], '✓', T.ink)}</div>
      <div style="display: flex; flex-direction: column; gap: 7px">${mono('It never', { w: 700, color: T.sub })}${rowsOf(['Sees your password', 'Sets a lineup', 'Posts to the league'], '✗', T.muted)}</div>
    </div>`;
  },
};

// ---------- C · Quiet glass: closest to iOS, the violet glow, chalk only where it explains ----------
const stepBar = (step) => `<div style="display: flex; flex-direction: column; gap: 8px"><span style="font-family: ${SYS}; font-size: 13px; font-weight: 600; color: ${T.muted}">Step ${step + 1} of 4 · ${STEPS[step]}</span><div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px">${STEPS.map((_, i) => `<span style="height: 4px; border-radius: 2px; background: ${i <= step ? T.you : 'rgba(255,255,255,0.14)'}"></span>`).join('')}</div></div>`;
const glow = '<div aria-hidden="true" style="position: absolute; inset: 0; background: radial-gradient(95% 42% at 50% 0%, rgba(139,124,255,0.22) 0%, rgba(139,124,255,0) 72%)"></div>';
const Cq = {
  key: 'C', name: 'Quiet glass',
  what: 'Closest to iOS: a violet glow at the top, a plain step bar, large system titles and glass cards. What you pick gets a violet outline; nothing is hand-drawn except the consent board. The quickest of the three to build in SwiftUI, and the least “Film Room”.',
  frame: (inner) => phone(`${glow}${inner}`, { bg: '#0B0B0D' }),
  head(step, title, sub) {
    return `${step == null ? '' : stepBar(step)}<div style="display: flex; flex-direction: column; gap: 8px; margin-top: 10px">${sys(title, 34, { w: 750 })}${sub ? text(sub, { size: 16 }) : ''}</div>`;
  },
  cardTitle: (t) => sys(t, 17.5, { w: 650, ls: -0.2 }),
  sheetTitle: (t) => sys(t, 26, { w: 750 }),
  primary: (l) => btn(l, { primary: true }),
  secondary: (l) => link(l, { color: '#B3A9FF' }),
  emph: (inner, h) => `<div style="position: relative; height: ${h}px">${inner}</div>`,
  sel: `box-shadow: 0 0 0 2px ${T.you}, 0 8px 24px rgba(0,0,0,0.28)`,
  consent() {
    const row = (icon, t, sub, first) => `<div style="display: grid; grid-template-columns: 26px minmax(0, 1fr); gap: 12px; align-items: start; padding: 11px 14px; ${first ? '' : `border-top: 1px solid ${T.line}`}"><span style="color: ${T.you}; padding-top: 1px">${icon}</span><span style="display: flex; flex-direction: column; gap: 2px">${sys(t, 15, { w: 600, ls: -0.1 })}${text(sub, { size: 13, color: T.muted })}</span></div>`;
    const lock = '<svg width="18" height="20" viewBox="0 0 18 20" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><rect x="2.5" y="8.5" width="13" height="9.5" rx="2.5"></rect><path d="M5.5 8.5V6a3.5 3.5 0 0 1 7 0v2.5"></path></svg>';
    const eye = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
    const no = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M6 6l12 12"></path></svg>';
    return flowCard(`${row(lock, 'Two ESPN sign-in cookies, encrypted', 'Kept on Film Room’s server. Never your password.', true)}${row(eye, 'Read-only', 'Your leagues and live scores, nothing else.')}${row(no, 'Never sets a lineup or posts', 'Remove the sign-in any time in Settings.')}`, { r: 16 });
  },
};
const LOOKS = [A, B, Cq];

// ======================= the seven screens =======================
// 1 · Welcome: each look's own brand moment; Apple and Google, the sample week, no email
function faceOff(w, h) {
  const arrow = strokePaths(rPath(`M${w / 2 + 4} ${h - 40} Q${w / 2 - 50} ${h - 34} ${w / 2 - 66} ${h - 76}`, { seed: 4 }).concat([arrowHead(w / 2 - 67, h - 80, -1.75, 9)]), C.green, 2.2, chalkAttr(0.9));
  return `${chalkSvg(w, h, arrow)}
${at('left: 40px; top: 20px', ringImg(HEAD['Jameson Williams'], 88, C.green, { seed: 3 }))}
${at('right: 46px; top: 36px', ringImg(HEAD['Jakobi Meyers'], 64, T.chalk, { seed: 6, img: R9.GRAY }))}
${hand('Jameson', 23, T.chalk, 'left: 56px; top: 124px')}
${hand('Meyers', 20, T.chalkMuted, 'right: 58px; top: 116px')}
${hand('start him', 27, C.green, `left: ${w / 2 + 10}px; top: ${h - 54}px`)}`;
}
const promiseList = (o = {}) => `<div style="display: flex; flex-direction: column; gap: 9px">${PROMISES.map(([g, c, t]) => `<div style="display: flex; align-items: baseline; gap: 12px"><span style="width: 16px; font-family: ${T.cond}; font-size: 18px; font-weight: 800; color: ${c}">${g}</span>${text(t, { size: o.size || 15.5, color: T.ink })}</div>`).join('')}</div>`;
const welcomeFoot = (L) => foot(`${acctPair()}${L.secondary('Look at a sample week first')}${mono(NO_EMAIL, { size: 9.5, style: 'text-align: center; line-height: 1.5; margin-top: 4px; padding: 0 10px' })}`, 28);
function welcome(L) {
  if (L.key === 'A') {
    return L.frame(`${col(`<div style="display: flex; align-items: center; gap: 14px">${crest(62)}<span style="display: flex; flex-direction: column; gap: 2px">${cond('Film Room', 40)}${mono('Start/sit, on film', { color: T.sub })}</span></div>
<div style="position: relative; height: 236px">${chalkPanel('left: 0; top: 0', 394, 236, `${faceOff(394, 236)}`, { yard: false })}</div>
${text(WELCOME, { size: 16 })}${promiseList()}`, 62, 16)}
${welcomeFoot(L)}`);
  }
  if (L.key === 'B') {
    return L.frame(`${col(`<div style="display: flex; justify-content: center; margin-top: 56px">${crest(212)}</div>
<div style="display: flex; flex-direction: column; align-items: center; gap: 10px; margin-top: 8px; text-align: center">${mono('A film room for your start/sit calls', { color: T.ink, w: 700, size: 11.5 })}${text(WELCOME, { size: 15.5, style: 'text-align: center; padding: 0 8px' })}</div>
<div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 4px">${PROMISES.map(([g, c, t]) => `<div style="display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 12px 6px; border-radius: 10px; background: #131315; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.07); text-align: center"><span style="font-family: ${T.cond}; font-size: 22px; font-weight: 800; color: ${c}">${g}</span><span style="font-size: 12.5px; line-height: 1.25; color: ${T.sub}">${t}</span></div>`).join('')}</div>`, 62, 12)}
${welcomeFoot(L)}`);
  }
  return L.frame(`${col(`<div style="display: flex; justify-content: center; margin-top: 80px">${crestTile(112)}</div>
<div style="display: flex; flex-direction: column; align-items: center; gap: 10px; text-align: center; margin-top: 10px">${sys('Film Room', 40, { w: 800 })}${text(WELCOME, { size: 16, style: 'text-align: center; padding: 0 6px' })}</div>
${flowCard(PROMISES.map(([g, c, t], i) => `<div style="display: grid; grid-template-columns: 22px minmax(0, 1fr); gap: 12px; align-items: center; padding: 13px 16px; ${i ? `border-top: 1px solid ${T.line}` : ''}"><span style="font-family: ${T.cond}; font-size: 18px; font-weight: 800; color: ${c}; text-align: center">${g}</span>${sys(t, 15.5, { w: 500, ls: -0.1 })}</div>`).join(''), { r: 18, style: 'margin-top: 8px' })}`, 62, 12)}
${welcomeFoot(L)}`);
}

// 2 · Where do you play? Three platform cards (round 14 2A)
function platCard(L, k, sel) {
  return flowCard(`<div style="display: grid; grid-template-columns: 52px minmax(0, 1fr) 10px; gap: 14px; align-items: center; height: 84px; padding: 0 16px; box-sizing: border-box">${platTile(k, 52)}<span style="display: flex; flex-direction: column; gap: 4px; min-width: 0">${L.cardTitle(PLAT[k].name)}${text(HOW[k], { size: 13.5 })}</span>${chev}</div>`, { r: 18, style: sel ? L.sel : '' });
}
function where(L) {
  const art = (w) => {
    // three platforms into one account, drawn as a play: E, S, Y → one O
    const pts = [[w - 150, 74], [w - 150, 104], [w - 150, 134]], end = [w - 50, 104];
    let svg = '';
    pts.forEach(([x, y], i) => { svg += strokePaths(rPath(`M${x + 16} ${y} Q${(x + end[0]) / 2} ${y + (104 - y) * 0.2} ${end[0] - 20} ${end[1] + (y - 104) * 0.25}`, { seed: 50 + i }), T.chalkMuted, 1.6, chalkAttr(0.7)); });
    svg += strokePaths(rCircle(end[0], end[1], 34, { seed: 9 }), T.chalk, 2.4, chalkAttr(0.95));
    return `${chalkSvg(w, 170, svg)}${['E', 'S', 'Y'].map((l, i) => hand(l, 22, T.chalk, `left: ${pts[i][0] - 7}px; top: ${pts[i][1] - 13}px`)).join('')}${hand('you', 18, T.chalk, `left: ${end[0] - 14}px; top: ${end[1] - 10}px`)}`;
  };
  const cards = ['espn', 'sleeper', 'yahoo'].map((k, i) => platCard(L, k, L.key === 'C' && i === 0)).join('<div style="height: 10px"></div>');
  const ring = { x: 6, y: 6, w: 200, h: 72, seed: 5 };
  const notes = { A: ['↑ start with one; add the rest later', 'left: 24px; top: 290px; transform: rotate(-2deg)'], B: ['↑ start with one', 'left: 30px; top: 292px; transform: rotate(-2deg)'] };
  const sub = 'Pick one to start. Add leagues from the others any time: one Film Room account holds them all.';
  return L.frame(`${col(`${L.head(1, 'Where do you play?', sub, { art, titleRight: 170, eyebrow: 'Add a league' })}
${L.emph(`<div style="display: flex; flex-direction: column">${cards}</div>`, 272, ring, notes[L.key])}`)}
${foot(L.secondary('Back'))}`);
}

// 3 · Your ESPN league: paste the link, see what it found (round 14 3A)
const LINK = 'fantasy.espn.com/football/league?leagueId=1234567';
function found(L) {
  const card = flowCard(`<div style="display: flex; flex-direction: column; gap: 10px; padding: 16px">
  <div style="display: flex; justify-content: space-between; align-items: center">${mono('Found on ESPN', { w: 700, color: T.sub })}${platTag('espn')}</div>
  ${R14.logoStack(30)}
  <div style="display: flex; flex-direction: column; gap: 3px">${L.key === 'C' ? sys(LEAGUE, 24, { w: 750 }) : cond(LEAGUE, 30)}${text('10 teams · 2026 season · public, so no sign-in', { size: 14 })}</div>
</div>`, { r: 18, style: L.sel });
  const art = (w) => {
    const ring = strokePaths(rEllipse(w - 66, 74, 104, 40, { seed: 7, roughness: 1.2 }), T.chalk, 2, chalkAttr(0.85));
    return `${chalkSvg(w, 120, ring)}${hand(`…/league?leagueId=<span style="color: ${T.chalk}">1234567</span>`, 22, T.chalkSub, `right: 30px; top: 61px`)}${hand('this number is your league', 18, T.chalkMuted, 'right: 30px; top: 98px')}`;
  };
  const ringBox = { x: 12, y: 92, w: 214, h: 30, seed: 4 };
  const notes = { A: ['that’s it', 'right: 10px; top: 92px; transform: rotate(-5deg)'], B: ['that’s it', 'right: 14px; top: 92px; transform: rotate(-5deg)'] };
  return L.frame(`${col(`${L.head(1, 'Your ESPN league', 'Paste the link to any page of your league, or its ID.', { art, h: 190, eyebrow: 'ESPN' })}
${field('League link or ID', LINK, { size: 14 })}
${L.emph(card, 164, ringBox, notes[L.key])}
${text('A private league asks you to sign in to ESPN next.', { size: 13.5, color: T.muted })}`)}
${foot(`${L.primary(`Add ${LEAGUE}`)}${L.secondary('Paste a different link')}`)}`);
}

// 4 · A private league: ESPN's own sign-in in a sheet (round 14 4A, decided Nov 25)
function privateSheet(L) {
  const web = `<div style="position: relative; height: 266px; border-radius: 16px; overflow: hidden; background: #F2F2F4">
  <div style="height: 36px; background: #E4E4E8; display: flex; align-items: center; justify-content: center; gap: 6px; font-size: 13px; color: #3A3A40"><svg width="10" height="12" viewBox="0 0 12 14" aria-hidden="true"><rect x="1.5" y="6" width="9" height="7" rx="1.6" fill="#3A3A40"></rect><path d="M3.6 6 V4.2 a2.4 2.4 0 0 1 4.8 0 V6" fill="none" stroke="#3A3A40" stroke-width="1.5"></path></svg>espn.com</div>
  ${[[52, 130, 20], [86, 290, 42], [136, 290, 42], [188, 290, 40]].map(([y, w, hh], i) => `<div aria-hidden="true" style="position: absolute; left: ${(354 - w) / 2}px; top: ${y}px; width: ${w}px; height: ${hh}px; border-radius: ${i === 3 ? 20 : 8}px; background: ${i === 3 ? '#B9B9C0' : i ? '#FFFFFF' : '#D0D0D6'}; box-shadow: ${i && i < 3 ? 'inset 0 0 0 1px #CFCFD6' : 'none'}"></div>`).join('')}
  <div style="position: absolute; left: 0; right: 0; top: 240px; text-align: center">${mono('ESPN’s own sign-in page (a stand-in)', { color: '#6B6B72' })}</div>
</div>`;
  const behind = `${col(`${L.head(1, 'Your ESPN league', 'Paste the link to any page of your league, or its ID.', { h: 150, eyebrow: 'ESPN' })}${field('League link or ID', 'fantasy.espn.com/football/league?leagueId=7654321', { size: 14 })}`)}`;
  const note = L.key === 'B' ? `${marker('↑ ESPN’s page, not ours', 'left: 40px; top: 800px; transform: rotate(-2deg)', 19)}` : L.key === 'A' ? hand('↑ you sign in on ESPN’s own page', 25, T.chalk, 'left: 34px; top: 790px; transform: rotate(-2deg)') : '';
  const content = `<div style="display: flex; flex-direction: column; gap: 6px; padding-right: 48px">${L.sheetTitle('Sign in to ESPN')}${text(`${PRIVATE} is private. Sign in to ESPN once and Film Room can read it, and any other private ESPN league you’re in.`, { size: 14.5 })}</div>
  ${L.consent(354)}
  ${web}`;
  return L.frame(`${behind}${scrim(0.55)}${sheet({ top: 188, title: 'Sign in to ESPN', content, pad: '22px 20px 26px' })}${note}`);
}

// 5 · Which team is yours? (round 14 7A; after a private sign-in, 7C: "we found you")
function team(L) {
  const rows = TEAMS.map((t, i) => {
    const me = t.ab === 'LT';
    return `<div style="display: grid; grid-template-columns: 32px minmax(0, 1fr) 24px; gap: 12px; align-items: center; height: 45px; padding: 0 12px; ${i ? `border-top: 1px solid ${T.line}` : ''}; ${me && L.key === 'C' ? 'background: rgba(139,124,255,0.14)' : ''}">
    ${logo(t.ab, 30, me && L.key === 'C' ? `box-shadow: 0 0 0 2px ${T.you}` : '')}
    <span style="display: flex; align-items: baseline; gap: 8px; min-width: 0">${L.key === 'C' ? sys(t.team, 15.5, { w: 600, ls: -0.1, style: 'white-space: nowrap; overflow: hidden; text-overflow: ellipsis' }) : cond(t.team, 17.5, { w: 700, style: 'overflow: hidden; text-overflow: ellipsis' })}${mono(`${t.mgr} · ${REC[t.ab]}`, { size: 9, style: 'white-space: nowrap' })}</span>
    ${L.key === 'C' ? check(me) : `<span style="font-size: 17px; color: ${T.you}; text-align: right">${me ? '✓' : ''}</span>`}
  </div>`;
  }).join('');
  const list = flowCard(rows, { r: 16, style: 'overflow: hidden' });
  const ring = { x: 4, y: 2, w: 150, h: 42, seed: 6 };
  const notes = { A: ['you', 'left: 200px; top: 6px; transform: rotate(-6deg)'], B: ['you', 'left: 196px; top: 4px; transform: rotate(-6deg)'] };
  return L.frame(`${col(`${L.head(2, 'Which team is yours?', `${LEAGUE} is public, so ESPN doesn’t say. Pick it once; after an ESPN sign-in Film Room finds it itself.`, { h: 140, size: 40, eyebrow: LEAGUE })}
${L.emph(list, 452, ring, notes[L.key])}`)}
${foot(L.primary('That’s my team'))}`);
}

// 6 · Your leagues: every platform on one account (round 14 8A, a platform tag)
function leagues(L) {
  const row = (lg, first) => `<div style="display: grid; grid-template-columns: 40px minmax(0, 1fr) auto; gap: 12px; align-items: center; height: 76px; padding: 0 14px; ${first ? '' : `border-top: 1px solid ${T.line}`}">
  ${lg.logo}
  <span style="display: flex; flex-direction: column; gap: 3px; min-width: 0">${L.key === 'C' ? sys(lg.name, 16.5, { w: 650, ls: -0.2 }) : cond(lg.name, 20, { w: 700 })}${text(lg.sub, { size: 12.5, color: T.muted, style: 'white-space: nowrap' })}${text(lg.you, { size: 12.5, color: T.ink, style: 'white-space: nowrap' })}</span>
  ${platTag(lg.plat)}
</div>`;
  const two = [
    { logo: logo('LT', 38), name: LEAGUE, sub: '10 teams · public', you: `You: LT (${REC.LT})`, plat: 'espn' },
    { logo: coin(SL[0].c[0], 38, SL[0].c[1], SL[0].c[2]), name: SL[0].name, sub: `${SL[0].size} teams · ${SL[0].fmt}`, you: `You: ${SL[0].team} (${SL[0].rec})`, plat: 'sleeper' },
  ];
  const list = flowCard(two.map((l, i) => row(l, i === 0)).join(''), { r: 16, style: 'overflow: hidden' });
  const add = flowCard(`<div style="display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 12px; align-items: center; height: 70px; padding: 0 14px">
  <span style="display: flex; flex-direction: column; gap: 3px">${L.cardTitle('Add another league')}${text('ESPN, Sleeper or Yahoo', { size: 13, color: T.muted })}</span>
  <span style="display: flex; gap: 6px">${['espn', 'sleeper', 'yahoo'].map((k) => platTile(k, 40)).join('')}</span>
</div>`, { r: 16 });
  const ring = { x: 230, y: 10, w: 150, h: 50, seed: 2 };
  const notes = { A: ['add the rest any time', 'left: 26px; top: 76px; transform: rotate(-3deg)'], B: ['add the rest any time', 'left: 22px; top: 78px; transform: rotate(-3deg)'] };
  const art = (w) => {
    // two leagues into one account: a chalk bracket
    const svg = strokePaths(rPath(`M${w - 150} 52 Q${w - 120} 52 ${w - 112} 78 Q${w - 104} 104 ${w - 80} 104 M${w - 150} 156 Q${w - 120} 156 ${w - 112} 130 Q${w - 104} 104 ${w - 80} 104`, { seed: 12 }), T.chalk, 2, chalkAttr(0.85)) + strokePaths(rCircle(w - 52, 104, 40, { seed: 13 }), T.chalk, 2.4, chalkAttr(0.95));
    return `${chalkSvg(w, 190, svg)}${hand('E', 22, T.chalk, `left: ${w - 172}px; top: 38px`)}${hand('S', 22, T.chalk, `left: ${w - 170}px; top: 142px`)}${hand('one', 18, T.chalk, `left: ${w - 66}px; top: 94px`)}`;
  };
  return L.frame(`${col(`${L.head(2, L.key === 'A' ? 'One account.<br>Every league.' : 'Your leagues', 'Every league on one Film Room account, from any platform. Switch between them with the pill at the top of This Week.', { art, h: 190, titleRight: 190, size: 40, eyebrow: 'Team picked' })}
${list}
${L.emph(add, 70, ring, notes[L.key])}`)}
${foot(L.primary('Continue'))}`);
}

// 7 · Alerts: Film Room's own screen before iOS's alert (round 14 10A)
function alerts(L) {
  const rows = KINDS.map(([k, t, ex], i) => `<div style="display: grid; grid-template-columns: 36px minmax(0, 1fr); gap: 12px; align-items: center; height: 64px; padding: 0 14px; ${i ? `border-top: 1px solid ${T.line}` : ''}">
  <span style="width: 36px; height: 36px; border-radius: 11px; background: rgba(139,124,255,0.16); color: #C9C1FF; display: inline-flex; align-items: center; justify-content: center">${kindIcon(k, 19)}</span>
  <span style="display: flex; flex-direction: column; gap: 3px; min-width: 0">${L.cardTitle(t)}${text(ex, { size: 13, color: T.muted, style: 'white-space: nowrap; overflow: hidden; text-overflow: ellipsis' })}</span>
</div>`).join('');
  const sample = notif({ title: 'Film Room', when: 'Thu 10:00a', body: '1 hour to lock: start Jameson Williams over Jakobi Meyers?' }).replace(X.appTile(38), crestTile(38));
  const art = (w) => {
    const bell = strokePaths(rPath(`M${w - 92} 112 Q${w - 92} 62 ${w - 62} 58 Q${w - 32} 62 ${w - 32} 112 L${w - 24} 124 L${w - 100} 124 Z`, { seed: 21 }), T.chalk, 2.2, chalkAttr(0.9)) + strokePaths(rCircle(w - 62, 136, 14, { seed: 22 }), T.chalk, 2, chalkAttr(0.85));
    return `${chalkSvg(w, 170, bell)}${hand('1 hour out', 19, T.chalkSub, `left: ${w - 104}px; top: 150px`)}`;
  };
  const ring = { x: 6, y: 8, w: 150, h: 34, seed: 7 };
  const notes = { B: ['the one you’ll get most', 'left: 168px; top: 92px; transform: rotate(-2deg)'] };
  const emphSample = L.key === 'B' ? L.emph(sample, 78, ring, notes.B) : sample;
  return L.frame(`${col(`${L.head(3, L.key === 'C' ? 'Alerts' : 'Before it locks', 'Film Room tells you when a call comes in and an hour before it locks. iOS asks next; change each kind in Settings.', { art, h: 170, titleRight: 160, eyebrow: 'Alerts' })}
${emphSample}
${L.key === 'B' ? '<div style="height: 18px"></div>' : ''}${flowCard(rows, { r: 16, style: 'overflow: hidden' })}`)}
${foot(`${L.primary('Turn on alerts')}${L.secondary('Not now')}`)}`);
}

const SCREENS = [
  { key: 'welcome', name: 'Welcome', what: 'Apple or Google, the sample week, no email (1A + 1C’s link)', fn: welcome },
  { key: 'where', name: 'Where you play', what: 'three platform cards (2A)', fn: where },
  { key: 'found', name: 'Your ESPN league', what: 'paste a link, see the league (3A)', fn: found },
  { key: 'private', name: 'A private league', what: 'ESPN’s own sign-in in a sheet (4A, decided Nov 25)', fn: privateSheet },
  { key: 'team', name: 'Your team', what: 'the team list (7A)', fn: team },
  { key: 'leagues', name: 'Your leagues', what: 'every platform on one account (8A)', fn: leagues },
  { key: 'alerts', name: 'Alerts', what: 'Film Room’s screen before iOS asks (10A)', fn: alerts },
];

const PAGE1 = LOOKS.map((L) => ({
  key: `O20${L.key}`, item: `${L.key} · ${L.name}`, sub: L.what, pick: 'Pick a look: A, B or C',
  variants: SCREENS.map((s, j) => ({ name: s.name, what: s.what, v: { h: 932, body: s.fn(L) }, label: `${L.key}${j + 1}` })),
}));

// ======================= page r20b: several leagues on one account =======================
// In the app's own look (round 12 picks: glass on chrome and cards, film type, the header pill). The calls are
// made up for layout (real players, made-up pairs and edges); Group Chat Dynasty and Work League are made up.
const GC = { logo: (s) => coin(SL[0].c[0], s, SL[0].c[1], SL[0].c[2]), name: SL[0].name, plat: 'sleeper' };
const LC = { logo: (s) => logo('LT', s), name: LEAGUE, plat: 'espn' };
const CALLS = [
  { lg: LC, slot: 'FLEX', lock: 'Sun 8:30a', pick: 'Jameson Williams', other: 'Jakobi Meyers', edge: 1.2 },
  { lg: GC, slot: 'WR', lock: 'Sun 12p', pick: 'Zay Flowers', other: 'Garrett Wilson', edge: 2.1 },
  { lg: LC, slot: 'RB', lock: 'Sun 12p', pick: 'Kenneth Walker III', other: 'Javonte Williams', edge: 0.8 },
  { lg: GC, slot: 'RB', lock: 'Sun 12p', pick: 'Jonathan Taylor', other: 'Derrick Henry', edge: 1.6 },
];
const last = (n) => n.split(' ').slice(1).join(' ').replace(' III', ' III');
const lgTag = (lg) => `<span style="display: inline-flex; align-items: center; gap: 5px; height: 20px; padding: 0 7px 0 3px; border-radius: 10px; background: rgba(255,255,255,0.09); font-size: 11.5px; font-weight: 600; color: ${T.sub}; white-space: nowrap">${lg.logo(15)}${lg.name}</span>`;
function clip(c, o = {}) {
  return flowCard(`<div style="display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 10px; align-items: center; height: ${o.tag ? 98 : 84}px; padding: 0 14px">
  <span style="display: flex; flex-direction: column; gap: 4px; min-width: 0">
    ${mono(`${c.slot} · locks ${c.lock}`, { size: 9.5 })}
    ${cond(`Start ${last(c.pick)}`, 24)}
    ${text(`over ${last(c.other)} · <span style="color: ${C.green}; font-weight: 600">+${c.edge.toFixed(1)}</span> pts`, { size: 13.5 })}
    ${o.tag ? `<span style="display: flex">${lgTag(c.lg)}</span>` : ''}
  </span>
  <span style="display: flex; align-items: center">${K.head(c.pick, 46, `box-shadow: 0 0 0 2px ${T.you}`)}${K.head(c.other, 36, `margin-left: -8px; ${R9.GRAY}`)}</span>
</div>`, { r: 16 });
}
const pillTop = (inner) => K.topBar({ tint: T.tint }).replace(`${logo('LT', 30)}LA CRIB CUP v4`, inner);
const weekFrame = (pill, inner, o = {}) => phone(`${F.filmLayer()}${pillTop(pill)}${col(inner, o.top || 118, 10)}${K.tabBar(0, { tint: 'rgba(24,24,26,0.55)' })}`);
const dayHead = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; padding: 6px 4px 0">${cond(t, 21, { w: 700 })}${sub ? mono(sub, { size: 9.5 }) : ''}</div>`;
const capsule = (inner, o = {}) => `<div style="display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 8px 14px; border-radius: 24px; ${glassBg(o.tint || 'rgba(255,255,255,0.08)')}; ${o.style || ''}">${inner}</div>`;

function weekA() {
  const mine = CALLS.filter((c) => c.lg === LC);
  const nudge = capsule(`${GC.logo(26)}<span style="display: flex; flex-direction: column; gap: 1px; min-width: 0; flex: 1">${text(`<b style="color: ${T.ink}; font-weight: 600">${GC.name}</b>: 2 calls`, { size: 14 })}${mono('first locks Sun 12p', { size: 9 })}</span>${chev}`);
  return weekFrame(`${logo('LT', 30)}LA CRIB CUP v4`, `${nudge}${dayHead('Sun 8:30a', 'Munich')}${clip(mine[0])}${dayHead('Sun 12p')}${clip(mine[1])}`);
}
function weekB() {
  const pill = `<span style="width: 30px; height: 30px; border-radius: 50%; background: rgba(255,255,255,0.12); display: inline-flex; align-items: center; justify-content: center; font-family: ${T.cond}; font-size: 15px; font-weight: 800">2</span>ALL LEAGUES`;
  return weekFrame(pill, `${dayHead('Sun 8:30a', '1 call')}${clip(CALLS[0], { tag: true })}${dayHead('Sun 12p', '3 calls')}${CALLS.slice(1).map((c) => clip(c, { tag: true })).join('')}`);
}
function weekC() {
  const pill = `<span style="width: 30px; height: 30px; border-radius: 50%; background: rgba(255,255,255,0.12); display: inline-flex; align-items: center; justify-content: center; font-family: ${T.cond}; font-size: 15px; font-weight: 800">2</span>2 LEAGUES`;
  const sec = (lg) => `<div style="display: flex; align-items: center; gap: 10px; padding: 8px 4px 0">${lg.logo(26)}${cond(lg.name, 21, { w: 700 })}<span style="margin-left: auto">${platTag(lg.plat)}</span></div>${CALLS.filter((c) => c.lg === lg).map((c) => clip(c)).join('')}`;
  return weekFrame(pill, `${sec(LC)}${sec(GC)}`);
}

function account() {
  const rowA = (label, right, o = {}) => `<div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 54px; padding: 8px 16px; ${o.first ? '' : `border-top: 1px solid ${T.line}`}"><span style="display: flex; align-items: center; gap: 12px; min-width: 0">${o.icon || ''}<span style="display: flex; flex-direction: column; gap: 2px; min-width: 0">${text(label, { size: 16, color: T.ink })}${o.sub ? text(o.sub, { size: 12.5, color: T.muted }) : ''}</span></span>${right}</div>`;
  const group = (title, inner, foot) => `<div style="display: flex; flex-direction: column; gap: 7px">${title ? mono(title, { color: T.sub, w: 700, style: 'padding-left: 4px' }) : ''}${flowCard(inner, { style: 'overflow: hidden' })}${foot ? text(foot, { size: 12.5, color: T.muted, style: 'padding: 0 4px' }) : ''}</div>`;
  const purple = (t) => text(t, { size: 15, color: '#B3A9FF' });
  const appleGlyph = '<span style="width: 34px; height: 34px; border-radius: 10px; background: #FFFFFF; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0"><svg width="15" height="18" viewBox="0 0 17 20" aria-hidden="true"><path d="M13.9 10.6c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9-.7 0-1.8-.8-3-.8C4.4 5.4 3 6.3 2.2 7.7.6 10.5 1.8 14.6 3.4 16.8c.8 1.1 1.6 2.3 2.8 2.3 1.1 0 1.6-.7 2.9-.7 1.4 0 1.8.7 3 .7 1.2 0 2-1.1 2.7-2.2.9-1.3 1.2-2.5 1.2-2.6 0 0-2.3-.9-2.3-3.7zM11.7 3.8c.6-.8 1.1-1.8.9-2.8-.9 0-2 .6-2.6 1.4-.6.7-1.1 1.7-.9 2.7 1 .1 2-.5 2.6-1.3z" fill="#000"></path></svg></span>';
  return phone(`${F.filmLayer()}${X.navTop('Account', 'Settings')}
<div style="position: absolute; left: 18px; right: 18px; top: 160px; display: flex; flex-direction: column; gap: 14px">
  ${group('Signed in', rowA('Apple', '', { first: true, sub: 'k7x2m9pq4f@privaterelay.appleid.com', icon: appleGlyph }), 'The email is whatever Apple or Google shares. Film Room never asks for one.')}
  ${group('Your leagues · 3', rowA(LEAGUE, platTag('espn'), { first: true, sub: 'Public · no sign-in kept · LT', icon: logo('LT', 34) })
    + rowA(PRIVATE, platTag('espn'), { sub: 'Private · ESPN sign-in kept · The Closers', icon: X.otherLeague(34) })
    + rowA(GC.name, platTag('sleeper'), { sub: `Username ${R14.SLEEPER_USER} · Chalk Talk`, icon: GC.logo(34) })
    + `<div style="display: flex; align-items: center; gap: 12px; height: 52px; padding: 0 16px; border-top: 1px solid ${T.line}; font-size: 16px; font-weight: 600; color: #F4F4F7"><span style="width: 34px; text-align: center; font-size: 22px; font-weight: 400">+</span>Add a league</div>`)}
  ${group('Sign-ins Film Room keeps', rowA('ESPN', purple('Remove'), { first: true, sub: `For ${PRIVATE} · encrypted on our server`, icon: platTile('espn', 34) }), 'Removing it stops live scores for that league until you sign in again.')}
  ${group('', rowA('Delete account…', chev, { first: true }), 'Deletes your account, your leagues in Film Room and every sign-in it kept. Your leagues on ESPN, Sleeper and Yahoo aren’t touched.')}
</div>`);
}

// when a league needs you
function privateFound() {
  const lock = `<svg width="22" height="24" viewBox="0 0 18 20" fill="none" stroke="#C9C1FF" stroke-width="1.8" aria-hidden="true"><rect x="2.5" y="8.5" width="13" height="9.5" rx="2.5"></rect><path d="M5.5 8.5V6a3.5 3.5 0 0 1 7 0v2.5"></path></svg>`;
  const card = flowCard(`<div style="display: flex; flex-direction: column; gap: 10px; padding: 16px">
  <div style="display: flex; align-items: center; gap: 10px">${lock}${mono('Found on ESPN · private', { w: 700, color: T.sub })}</div>
  ${cond(PRIVATE, 30)}
  ${text('ESPN only shows a private league to its members. Sign in to ESPN once, on ESPN’s own page, and Film Room can read it.', { size: 14 })}
</div>`, { r: 18 });
  return phone(`${F.filmLayer()}${col(`${filmStrip(1)}<div style="display: flex; flex-direction: column; gap: 8px; margin-top: 8px">${cond('Your ESPN league', 46)}${text('Paste the link to any page of your league, or its ID.', { size: 15.5 })}</div>
${field('League link or ID', 'fantasy.espn.com/football/league?leagueId=7654321', { size: 14 })}
${card}`)}
${foot(`${btn('Sign in to ESPN', { primary: true })}${link('Paste a different link', { color: T.sub })}`)}`);
}
function signedOut() {
  const amber = C.orange;
  const notice = capsule(`<span style="width: 10px; height: 10px; border-radius: 50%; background: ${amber}; flex-shrink: 0"></span><span style="display: flex; flex-direction: column; gap: 1px; min-width: 0; flex: 1">${text(`<b style="color: ${T.ink}; font-weight: 600">ESPN signed you out</b> · scores as of 1:12p`, { size: 14 })}${mono(`${PRIVATE} · sign in again to update`, { size: 9, color: amber })}</span><span style="font-size: 15px; font-weight: 600; color: #B3A9FF; white-space: nowrap">Sign in</span>`, { tint: 'rgba(255,159,10,0.10)', style: `box-shadow: inset 0 0 0 1px rgba(255,159,10,0.35)` });
  const c1 = { lg: { ...LC, name: PRIVATE, logo: (s) => X.otherLeague(s) }, slot: 'WR', lock: 'Sun 12p', pick: 'Zay Flowers', other: 'Garrett Wilson', edge: 1.4 };
  return weekFrame(`${X.otherLeague(30)}WORK LEAGUE`, `${notice}${dayHead('Sun 12p', 'live · as of 1:12p')}${clip(c1)}${text('The calls stay; only the live scores wait for the sign-in. ESPN ends a sign-in after a while or when you change your password.', { size: 13, color: T.muted, style: 'padding: 4px 4px 0' })}`);
}
function noLeagues() {
  const empty = flowCard(`<div style="display: flex; flex-direction: column; gap: 8px; padding: 18px 16px">
  ${mono(`Sleeper · ${R14.SLEEPER_USER}`, { w: 700, color: T.sub })}
  ${cond('No 2026 leagues', 28)}
  ${text(`Sleeper has that username, but it isn’t in a 2026 league yet. Join or draft on Sleeper first, or check the spelling.`, { size: 14 })}
</div>`, { r: 18 });
  return phone(`${F.filmLayer()}${col(`${filmStrip(1)}<div style="display: flex; flex-direction: column; gap: 8px; margin-top: 8px">${cond('Your Sleeper leagues', 46)}${text('Your Sleeper username. Every 2026 league you’re in comes with it; no password.', { size: 15.5 })}</div>
${field('Sleeper username', R14.SLEEPER_USER, { size: 15 })}
${empty}`)}
${foot(`${btn('Try again', { primary: true })}${link('Pick another platform', { color: T.sub })}`)}`);
}

const PAGE2 = [
  { key: 'L20wk', item: '1 · This Week with several leagues', pick: 'Pick one: A, B or C',
    sub: 'Calls come league by league, but a Sunday has one set of locks. How does This Week show two leagues’ calls?',
    variants: [
      { label: '1A', name: 'one league at a time', what: 'As built: the pill picks the league. A capsule says what the other leagues have and when it locks first.', v: { h: 932, body: weekA() } },
      { label: '1B', name: 'all leagues in one list', what: '“All leagues” in the pill: every call by lock time, each tagged with its league.', v: { h: 932, body: weekB() } },
      { label: '1C', name: 'a section per league', what: 'One scroll, a section for each league, in your league order.', v: { h: 932, body: weekC() } },
    ] },
  { key: 'L20ac', item: '2 · Account and leagues', pick: 'As drawn: say if anything is missing',
    sub: 'Settings › Account with Nov 25’s decisions: no email asked for (Apple’s relay address, read-only), leagues from every platform in one list, and the one sign-in Film Room keeps.',
    variants: [{ label: '2', name: 'as drawn', what: 'Round 14 row 9, updated.', v: { h: 932, body: account() } }] },
  { key: 'L20tr', item: '3 · When a league needs you', pick: 'As drawn: say if anything is missing',
    sub: 'The three ways a league stops short: a pasted link is private, ESPN ends the sign-in later, a Sleeper username has no leagues. Drawn in the app’s film type; they follow the look you pick on page r20.',
    variants: [
      { label: '3A', name: 'the link is private', what: 'Found, but private: straight to ESPN’s sign-in (4A).', v: { h: 932, body: privateFound() } },
      { label: '3B', name: 'ESPN signed you out', what: 'Later, on This Week: amber means stale (the labeling rule); the calls stay.', v: { h: 932, body: signedOut() } },
      { label: '3C', name: 'no leagues for that name', what: 'A Sleeper username with no 2026 league.', v: { h: 932, body: noLeagues() } },
    ] },
];

const NOTES = {
  real1: 'Real: LA Crib Cup v4, its ten teams, managers, logos and records (ESPN, Nov 10–11 reads), the Slate Crest (b2 B1), and the players’ headshots. Made up: the league IDs 1234567 and 7654321, “Work League” (the private league in A4–C4; yours is public), Group Chat Dynasty on Sleeper (as in round 14; you have no Sleeper or Yahoo league), the alert examples and their times, ESPN’s page (a blank stand-in) and Apple’s and Google’s buttons (simplified stand-ins; the app uses their official ones). Platform names are plain type on purpose: no platform colors or logos.',
  real2: 'Real: LA Crib Cup v4 and its logo, the players and their headshots. Made up: every call (real players, made-up pairs, lock times and edges, drawn for layout), Group Chat Dynasty and Work League (and its team, The Closers), the username, the relay email, the league IDs and the 1:12p stale time. Adding a league later reuses screens 2–5 of page r20 in a sheet, from “Add a league” in the league menu (round 14’s menu) or here.',
};

module.exports = { PAGE1, PAGE2, SCREENS, LOOKS, NOTES, families, crest, crestTile, hand, marker, at, col, foot, sys, STEPS, REC, PRIVATE };
