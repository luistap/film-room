// Round 14 · Flows. The screens between installing Film Room and a normal week, one row per item,
// 2–3 variants each (A, B, C are all new; none is current): first run, adding a public league, a
// private league's sign-in, picking your team, the notification permission prompt, where settings
// opens from, the Sunday Live Activity handover, and trade suitors beyond the suitor clip.
// Drawn with the round 12 picks applied (k14.js). Data: the round 7, 9, 10 and 11 files already on disk.
const K = require('./core');
const F = require('./c_film');
const R7 = require('./r7');
const R9 = require('./r9');
const R10 = require('./r10');
const R11 = require('./r11');
const X = require('./k14');
const D9 = require('../r9/r9.json');
const { C, logo, blob, HEAD, glassBg, rPath, rLine, rEllipse, strokePaths, arrowHead, markerLoop, tabBar, topBar, segmented } = K;
const { T, families, mono, pips, chalkPanel, chalkSvg, chalkAttr, ringImg, ringLogo, chalkHead, EXTRA, LD, AB, spark, last5, avg } = R7;
const { cond, cap, f1, V } = R10;
const { board, head, phone, text, swap, WEEKG, TOP, TABS, glassCard, flowCard, scrim, sheet, sheetTitle, btn, link, field, toggle, chev, gear, bellIcon, navTop, appTile, otherLeague, sysAlert, NOTIF_ALERT, notif, lockClock, lockCorners, GLASS_CARD } = X;

const TEAMS = Object.entries(LD.M).map(([id, g]) => ({ id: Number(id), ab: AB[id], team: g.team, mgr: g.mgr }));
const hand = (t, size, col, style = '') => `<div style="position: absolute; font-family: ${T.hand}; font-size: ${size}px; font-weight: 700; line-height: 1.05; color: ${col}; white-space: nowrap; ${style}">${t}</div>`;
const marker = (t, style, size = 18) => `<div style="position: absolute; ${style}; font-family: ${T.marker}; font-size: ${size}px; line-height: 1.05; color: #FFFFFF; white-space: nowrap; z-index: 14">${t}</div>`;
const markerSvg = (w, h, d, style) => `<svg aria-hidden="true" width="${w}" height="${h}" style="position: absolute; ${style}; pointer-events: none; overflow: visible; z-index: 14">${F.ink(d)}</svg>`;
const film = () => F.filmLayer();
const at = (style, inner) => `<div style="position: absolute; ${style}">${inner}</div>`;
const LEAGUE = 'LA Crib Cup v4';
const logoStack = (size = 26) => `<span style="display: flex">${TEAMS.map((t, i) => `<span style="${i ? `margin-left: -${Math.round(size * 0.3)}px;` : ''} display: flex">${logo(t.ab, size, `box-shadow: 0 0 0 2px #121214`)}</span>`).join('')}</span>`;

// ---------- Nov 17 redraw: any platform (ESPN, Sleeper, Yahoo), and an account with Apple or Google ----------
// Platform names are plain type in neutral glass: no platform colors (green, red and orange mean
// signals) and no third-party logos. Apple's and Google's buttons are simplified stand-ins.
const PLAT = {
  espn: { name: 'ESPN', how: 'Your league’s link or ID. A private league also signs in to ESPN.' },
  sleeper: { name: 'Sleeper', how: 'Your Sleeper username. No password.' },
  yahoo: { name: 'Yahoo', how: 'Sign in with Yahoo. Read-only: it can’t change your lineup.' },
};
const platTile = (k, s = 46) => `<span aria-hidden="true" style="width: ${s}px; height: ${s}px; border-radius: ${Math.round(s * 0.26)}px; ${glassBg('rgba(255,255,255,0.11)')}; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.14); display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; font-family: ${T.cond}; font-size: ${Math.round(s * (PLAT[k].name.length > 5 ? 0.24 : 0.32))}px; font-weight: 800; letter-spacing: 0.3px; color: #F2F2F0">${PLAT[k].name.toUpperCase()}</span>`;
const platTag = (k) => `<span style="font-family: ${T.mono || 'JetBrains Mono, monospace'}; font-size: 10px; font-weight: 700; letter-spacing: 0.6px; padding: 3px 7px; border-radius: 7px; background: rgba(255,255,255,0.10); color: ${T.sub}; white-space: nowrap">${PLAT[k].name.toUpperCase()}</span>`;
const coin = (letter, size, bg = '#2B3A4A', fg = '#CFE3FF') => `<span style="width: ${size}px; height: ${size}px; border-radius: 50%; background: ${bg}; color: ${fg}; display: inline-flex; align-items: center; justify-content: center; font-size: ${Math.round(size * 0.36)}px; font-weight: 800; flex-shrink: 0">${letter}</span>`;
// made-up Sleeper and Yahoo leagues: Luis has none (Nov 17)
const SLEEPER_USER = 'chalktalk22';
const SL = [
  { name: 'Group Chat Dynasty', size: 12, fmt: 'Half PPR · Superflex', team: 'Chalk Talk', rec: '6–4', c: ['GC', '#33424F', '#D6E6F2'] },
  { name: 'Sunday Scaries', size: 10, fmt: 'PPR', team: 'Bench Mob', rec: '7–3', c: ['SS', '#3F3A2E', '#F0E3C4'] },
];
const YH = [
  { name: 'Office League 2026', size: 12, fmt: 'PPR', team: 'Spreadsheet Sammy', rec: '5–5', c: ['OL', '#36304A', '#E2DCF5'] },
];
const acctBtn = (who, o = {}) => {
  const apple = who === 'apple';
  const glyph = apple
    ? `<svg width="17" height="20" viewBox="0 0 17 20" aria-hidden="true"><path d="M13.9 10.6c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9-.7 0-1.8-.8-3-.8C4.4 5.4 3 6.3 2.2 7.7.6 10.5 1.8 14.6 3.4 16.8c.8 1.1 1.6 2.3 2.8 2.3 1.1 0 1.6-.7 2.9-.7 1.4 0 1.8.7 3 .7 1.2 0 2-1.1 2.7-2.2.9-1.3 1.2-2.5 1.2-2.6 0 0-2.3-.9-2.3-3.7zM11.7 3.8c.6-.8 1.1-1.8.9-2.8-.9 0-2 .6-2.6 1.4-.6.7-1.1 1.7-.9 2.7 1 .1 2-.5 2.6-1.3z" fill="#000"></path></svg>`
    : `<span aria-hidden="true" style="width: 22px; height: 22px; border-radius: 50%; background: #FFFFFF; color: #1F1F1F; display: inline-flex; align-items: center; justify-content: center; font-family: Arial, Helvetica, sans-serif; font-size: 15px; font-weight: 700">G</span>`;
  const look = apple ? 'background: #FFFFFF; color: #000000' : 'background: #131314; color: #E3E3E3; box-shadow: inset 0 0 0 1px #8E918F';
  return `<button style="display: flex; align-items: center; justify-content: center; gap: 10px; height: ${o.h || 52}px; width: 100%; border-radius: ${(o.h || 52) / 2}px; ${look}; font-size: 17px; font-weight: 600; box-sizing: border-box; white-space: nowrap">${glyph}Continue with ${apple ? 'Apple' : 'Google'}</button>`;
};
const acctPair = (o = {}) => `<div style="display: flex; flex-direction: column; gap: 10px">${acctBtn('apple', o)}${acctBtn('google', o)}</div>`;
const check = (on) => `<span aria-hidden="true" style="width: 24px; height: 24px; border-radius: 50%; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; ${on ? `background: ${T.you}; color: #FFFFFF` : 'box-shadow: inset 0 0 0 1.6px rgba(255,255,255,0.35)'}; font-size: 13px; font-weight: 800">${on ? '✓' : ''}</span>`;
const leagueRow = (l, o = {}) => `<div style="display: grid; grid-template-columns: 40px minmax(0, 1fr) auto; gap: 12px; align-items: center; min-height: 66px; padding: 8px 14px; ${o.first ? '' : `border-top: 1px solid ${T.line}`}">
  ${coin(l.c[0], 38, l.c[1], l.c[2])}
  <span style="display: flex; flex-direction: column; gap: 2px; min-width: 0">${cond(l.name, 19, { w: 700, style: 'overflow: hidden; text-overflow: ellipsis' })}${text(`${l.size} teams · ${l.fmt}`, { size: 12.5, color: T.muted, style: 'white-space: nowrap' })}${text(`You: ${l.team} (${l.rec})`, { size: 12.5, color: T.ink, style: 'white-space: nowrap' })}</span>
  ${o.check === undefined ? (o.right || '') : check(o.check)}
</div>`;

// ---------- 1 · First run ----------
function faceOffPanel(w, h) {
  const arrow = strokePaths(rPath(`M${w / 2} ${h - 46} Q${w / 2 - 60} ${h - 40} ${w / 2 - 74} ${h - 86}`, { seed: 4 }).concat([arrowHead(w / 2 - 75, h - 90, -1.75, 9)]), C.green, 2.2, chalkAttr(0.9));
  return chalkPanel('left: 18px; top: 0', w, h, `${chalkSvg(w, h, arrow)}
${at('left: 46px; top: 24px', ringImg(HEAD['Jameson Williams'], 100, C.green, { seed: 3 }))}
${at('right: 54px; top: 46px', ringImg(HEAD['Jakobi Meyers'], 70, T.chalk, { seed: 6, img: R9.GRAY }))}
${hand('Jameson', 24, T.chalk, 'left: 66px; top: 144px')}
${hand('Meyers', 21, T.chalkMuted, 'right: 64px; top: 136px')}
${hand('start him', 28, C.green, `left: ${w / 2 + 6}px; top: ${h - 62}px`)}`, { yard: false });
}
function firstA() {
  return phone(`${film()}
<div style="position: absolute; left: 0; right: 0; top: 86px; height: 250px">${faceOffPanel(394, 250)}</div>
<div style="position: absolute; left: 24px; right: 24px; top: 362px; display: flex; flex-direction: column; gap: 12px">
  ${cond('Film Room', 62)}
  ${text('Start and sit calls for your ESPN, Sleeper or Yahoo league. A call appears only when the signals agree, it shows its reasons, and it gets graded every Tuesday.', { size: 16.5 })}
  <div style="display: flex; flex-direction: column; gap: 9px; margin-top: 6px">
    ${[['▲', C.green, 'A call only when the signals agree'], ['✓', T.ink, 'Every call graded, right or wrong'], ['●', T.muted, 'Every reason shown, with its evidence']].map(([g, c, t]) => `<div style="display: flex; align-items: baseline; gap: 12px"><span style="width: 16px; font-family: ${T.cond}; font-size: 18px; font-weight: 800; color: ${c}">${g}</span>${text(t, { size: 15.5, color: T.ink })}</div>`).join('')}
  </div>
</div>
<div style="position: absolute; left: 24px; right: 24px; top: 668px; display: flex; flex-direction: column; gap: 8px">
  ${acctPair()}
  ${link('Look at a sample week first')}
</div>
${mono('Your account keeps your leagues on every device. Film Room never posts to a league.', { style: 'position: absolute; left: 0; right: 0; top: 862px; text-align: center; font-size: 9.5px' })}`);
}
const SIG = [
  { name: 'Role', dir: 1, pts: 1.4, why: 'Snaps 85% vs 71%, air yards 43% vs 24%', conf: 'last 5 games · Fri' },
  { name: 'Market', dir: 1, pts: 0.9, why: 'Props 13.6 vs 11.9', conf: '6 books · Sun 7:10a' },
  { name: 'Matchup', dir: -1, pts: 0.5, why: 'NE allows 38.4 to WRs, TEN 40.7', conf: '9 games · shrunk' },
];
// round 12 row 2 B (signal lines) with row 3 B (color is direction only: points against are red)
const sigLine = (s, first) => `<div style="display: grid; grid-template-columns: 18px minmax(0, 1fr) auto; gap: 4px 10px; align-items: baseline; padding: 10px 0; ${first ? '' : `border-top: 1px solid ${T.line}`}">
  <span style="font-family: ${T.cond}; font-size: 18px; font-weight: 800; color: ${s.dir > 0 ? C.green : C.red}">${s.dir > 0 ? '▲' : '▼'}</span>
  <span style="display: flex; flex-direction: column; gap: 3px; min-width: 0">${cond(s.name, 19, { w: 700 })}<span style="font-size: 12.5px; color: ${T.sub}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${s.why}</span>${mono(s.conf, { size: 9.5 })}</span>
  ${cond(`${s.dir > 0 ? '+' : '−'}${f1(s.pts)}`, 22, { w: 700, color: s.dir > 0 ? C.green : C.red })}
</div>`;
const sigCard = (style) => glassCard(style, `<div style="padding: 4px 14px 0">${SIG.map((s, i) => sigLine(s, i === 0)).join('')}</div>`);
const dots = (n, on) => `<div role="img" aria-label="Page ${on + 1} of ${n}" style="display: flex; gap: 8px; justify-content: center">${Array.from({ length: n }, (_, i) => `<span style="width: ${i === on ? 22 : 8}px; height: 8px; border-radius: 4px; background: ${i === on ? T.ink : 'rgba(255,255,255,0.3)'}"></span>`).join('')}</div>`;
function firstB() {
  // page 3 of 3 (pages 1 and 2: what a call is, how it is graded; round 14's first draw had page 1)
  const tiles = ['espn', 'sleeper', 'yahoo'].map((k) => `<span style="display: flex; flex-direction: column; align-items: center; gap: 8px">${platTile(k, 64)}${text(PLAT[k].name, { size: 14, color: T.ink, w: 600 })}</span>`).join('');
  return phone(`${film()}
<div style="position: absolute; left: 24px; right: 24px; top: 92px; display: flex; flex-direction: column; gap: 10px">
  ${mono('3 of 3', { color: T.sub, w: 700 })}
  ${cond('Your leagues,<br>wherever they are', 44, { lh: 0.98, style: 'white-space: normal' })}
  ${text('Add leagues from ESPN, Sleeper and Yahoo. One account keeps them together, on this phone and the next one.', { size: 15.5 })}
</div>
<div style="position: absolute; left: 24px; right: 24px; top: 316px; display: flex; justify-content: space-around">${tiles}</div>
<div style="position: absolute; left: 24px; right: 24px; top: 446px; display: flex; flex-direction: column; gap: 9px">
  ${[['●', T.muted, 'Reads your league. Never posts to it.'], ['●', T.muted, 'Sign-ins Film Room keeps are encrypted.'], ['●', T.muted, 'Delete your account any time, in Settings.']].map(([g, c, t]) => `<div style="display: flex; align-items: baseline; gap: 12px"><span style="width: 16px; font-size: 12px; color: ${c}">${g}</span>${text(t, { size: 15, color: T.ink })}</div>`).join('')}
</div>
<div style="position: absolute; left: 0; right: 0; top: 620px">${dots(3, 2)}</div>
<div style="position: absolute; left: 24px; right: 24px; top: 660px; display: flex; flex-direction: column; gap: 8px">${acctPair()}${link('Back', { color: T.sub })}</div>`);
}
function firstC() {
  const pillOld = `${logo('LT', 30)}LA CRIB CUP v4`;
  const pillNew = `<span style="width: 30px; height: 30px; border-radius: 50%; background: rgba(255,255,255,0.12); display: inline-flex; align-items: center; justify-content: center; font-size: 13px">▶</span>SAMPLE · WEEK 10`;
  const body = swap(WEEKG, pillOld, pillNew);
  const banner = glassCard('left: 14px; right: 14px; top: 740px; height: 92px; z-index: 12', `<div style="position: absolute; left: 16px; top: 13px; right: 150px; display: flex; flex-direction: column; gap: 4px">${cond('A sample week', 21, { w: 700 })}<span style="font-size: 13px; line-height: 1.3; color: ${T.sub}">A real week 10. You sign up when you add yours.</span></div><div style="position: absolute; right: 12px; top: 20px">${btn('Add yours', { w: 128, h: 50, primary: true, size: 16 })}</div>`, { r: 22 });
  return body.replace(/<nav aria-label="Tabs"/, `${banner}<nav aria-label="Tabs"`);
}
const row1 = {
  item: 'First run and your account', h: 932,
  question: 'What do you see the first time you open Film Room, and when do you sign up (Apple or Google)?',
  variants: [
    { name: 'one welcome, sign up on it', what: 'One screen says what Film Room is; Apple or Google right there.', body: firstA() },
    { name: 'three short pages', what: 'What a call is, how it is graded, then sign up on page 3 (drawn).', body: firstB() },
    { name: 'a sample week first', what: 'Open straight into a sample week; sign up only when you add your league.', body: firstC() },
  ],
};

// ---------- 2 · Choosing a platform ----------
const platCard = (k) => flowCard(`<div style="padding: 14px; display: grid; grid-template-columns: 56px minmax(0, 1fr) 12px; gap: 14px; align-items: center">${platTile(k, 56)}<span style="display: flex; flex-direction: column; gap: 3px">${cond(PLAT[k].name, 26)}${text(PLAT[k].how, { size: 13.5, lh: 1.3 })}</span>${chev}</div>`);
function platA() {
  return phone(`${film()}${navTop('Add a league', '')}
<div style="position: absolute; left: 20px; right: 20px; top: 166px; display: flex; flex-direction: column; gap: 12px">
  ${text('Where is your league?', { size: 16, color: T.ink })}
  ${platCard('espn')}${platCard('sleeper')}${platCard('yahoo')}
  ${text('More than one? Add the rest after this one, or later from the league menu.', { size: 13.5, color: T.muted })}
</div>
${mono('Signed in with Google · you@gmail.com', { style: 'position: absolute; left: 0; right: 0; top: 858px; text-align: center' })}`);
}
function platB() {
  const found = flowCard(`<div style="padding: 14px; display: flex; flex-direction: column; gap: 8px">
  <div style="display: flex; justify-content: space-between; align-items: center">${mono('Found · Sleeper league', { color: C.green, w: 700 })}${platTag('sleeper')}</div>
  ${cond(SL[0].name, 26)}
  ${text(`${SL[0].size} teams · ${SL[0].fmt} · 2026`, { size: 14 })}
</div>`);
  const or = `<div style="display: flex; align-items: center; gap: 12px">${'<span style="flex: 1; height: 1px; background: rgba(255,255,255,0.12)"></span>'}${mono('or', { color: T.muted })}${'<span style="flex: 1; height: 1px; background: rgba(255,255,255,0.12)"></span>'}</div>`;
  return phone(`${film()}${navTop('Add a league', '')}
<div style="position: absolute; left: 20px; right: 20px; top: 166px; display: flex; flex-direction: column; gap: 14px">
  ${field('Paste a league link (ESPN, Sleeper or Yahoo)', 'sleeper.com/leagues/1180000000000000000')}
  ${found}
  ${btn(`Add ${SL[0].name}`, { primary: true })}
  ${or}
  ${btn('Find my Sleeper leagues by username')}
  ${btn('Sign in with Yahoo')}
</div>
${mono('The link tells Film Room which platform it is', { style: 'position: absolute; left: 0; right: 0; top: 858px; text-align: center' })}`);
}
function platC() {
  const opt = (k, on) => flowCard(`<div style="padding: 12px 14px; display: grid; grid-template-columns: 46px minmax(0, 1fr) 24px; gap: 14px; align-items: center; ${on ? `box-shadow: inset 0 0 0 1.5px ${T.you}; border-radius: 14px` : ''}">${platTile(k, 46)}${cond(PLAT[k].name, 24)}${check(on)}</div>`);
  const w = 390, h = 150;
  const arr = strokePaths(rPath('M40 112 Q150 140 300 104', { seed: 8 }).concat([arrowHead(303, 103, -0.25, 9)]), T.chalk, 1.8, chalkAttr(0.8));
  const guide = chalkPanel('left: 0; top: 0', w, h, `${chalkSvg(w, h, arr)}${hand('1  ESPN   then   2  Sleeper', 24, T.chalk, 'left: 22px; top: 22px')}${hand('one at a time, then you’re in', 21, T.chalkMuted, 'left: 22px; top: 62px')}`, { yard: false });
  return phone(`${film()}${navTop('Where do you play?', '')}
<div style="position: absolute; left: 20px; right: 20px; top: 166px; display: flex; flex-direction: column; gap: 12px">
  ${text('Pick every platform you have a league on.', { size: 16, color: T.ink })}
  ${opt('espn', true)}${opt('sleeper', true)}${opt('yahoo', false)}
  <div style="position: relative; height: ${h}px; margin-top: 6px">${guide}</div>
</div>
<div style="position: absolute; left: 20px; right: 20px; top: 760px">${btn('Continue with 2', { primary: true })}</div>`);
}
const rowPlat = {
  item: 'Choosing a platform', h: 932,
  question: 'After you sign up, how do you say where your league is?',
  variants: [
    { name: 'three cards', what: 'ESPN, Sleeper or Yahoo, each with what it will ask for.', body: platA() },
    { name: 'paste any link', what: 'One box takes a league link from any of the three; buttons for the rest.', body: platB() },
    { name: 'where do you play?', what: 'Check every platform, then go through each one in turn.', body: platC() },
  ],
};

// ---------- 2 · Adding a league (public) ----------
const withSheet = (base, sh) => swap(base, '\n<div aria-hidden="true" style="position: absolute; top: 11px; left: 152px;', `${scrim(0.5)}${sh}\n<div aria-hidden="true" style="position: absolute; top: 11px; left: 152px;`);
const found = () => flowCard(`<div style="padding: 14px; display: flex; flex-direction: column; gap: 8px">
  <div style="display: flex; justify-content: space-between">${mono('Found · public league', { color: C.green, w: 700 })}${mono('ESPN')}</div>
  ${cond(LEAGUE, 26)}
  <div style="display: flex; align-items: center; justify-content: space-between">${text('10 teams · PPR · 2026', { size: 14 })}${logoStack(24)}</div>
</div>`);
function addA() {
  return withSheet(firstA(), sheet({ top: 442, title: 'Add a league', content: `
  ${sheetTitle('Add a league', 'Paste your league’s link from ESPN, or just its number.')}
  ${field('ESPN league link or ID', 'fantasy.espn.com/football/league?leagueId=1234567')}
  ${found()}
  ${btn(`Add ${LEAGUE}`, { primary: true })}` }));
}
function addB() {
  // the iOS share sheet over a league page in a browser: Film Room is one of the targets (blank tiles are other apps)
  const page = `<div style="position: absolute; inset: 0; background: #111113"></div>
<div style="position: absolute; left: 16px; right: 16px; top: 58px; height: 44px; border-radius: 22px; background: rgba(255,255,255,0.10); display: flex; align-items: center; justify-content: center; gap: 6px; font-size: 15px; color: ${T.sub}"><svg width="11" height="13" viewBox="0 0 12 14" aria-hidden="true"><rect x="1.5" y="6" width="9" height="7" rx="1.6" fill="${T.sub}"></rect><path d="M3.6 6 V4.2 a2.4 2.4 0 0 1 4.8 0 V6" fill="none" stroke="${T.sub}" stroke-width="1.5"></path></svg>fantasy.espn.com</div>
${[0, 1, 2, 3].map((i) => `<div aria-hidden="true" style="position: absolute; left: 20px; right: ${i % 2 ? 120 : 40}px; top: ${130 + i * 46}px; height: 24px; border-radius: 6px; background: rgba(255,255,255,0.07)"></div>`).join('')}
${mono('your league’s page in a browser (theirs)', { style: 'position: absolute; left: 20px; top: 306px' })}`;
  const target = (inner, name, on) => `<span style="display: flex; flex-direction: column; align-items: center; gap: 6px; width: 70px">${on ? `<span style="border-radius: 16px; box-shadow: 0 0 0 3px ${T.you}">${inner}</span>` : inner}<span style="font-size: 11.5px; color: ${on ? T.ink : T.muted}; white-space: nowrap">${name}</span></span>`;
  const blank = `<span style="width: 62px; height: 62px; border-radius: 15px; background: rgba(255,255,255,0.12); display: block"></span>`;
  const share = `<section aria-label="Share sheet" style="position: absolute; left: 0; right: 0; top: 452px; bottom: 0; z-index: 12; border-radius: 34px 34px 0 0; ${glassBg('rgba(34,34,38,0.86)')}; padding: 18px 18px 0">
  <div style="display: flex; align-items: center; gap: 12px; padding-bottom: 14px; border-bottom: 1px solid ${T.line}"><span style="width: 46px; height: 46px; border-radius: 10px; background: rgba(255,255,255,0.12)"></span><span style="display: flex; flex-direction: column; gap: 2px">${text(LEAGUE, { size: 15.5, w: 600, color: T.ink })}${text('fantasy.espn.com', { size: 13, color: T.muted })}</span><span style="margin-left: auto">${K.closeX({ tint: 'rgba(60,60,66,0.6)' })}</span></div>
  <div style="display: flex; justify-content: space-between; padding: 18px 2px 14px">${target(appTile(62), 'Film Room', true)}${target(blank, '', false)}${target(blank, '', false)}${target(blank, '', false)}${target(blank, '', false)}</div>
  <div style="border-radius: 14px; background: rgba(255,255,255,0.08)">${['Copy', 'Add to Reading List', 'Add Bookmark'].map((t, i) => `<div style="height: 48px; padding: 0 16px; display: flex; align-items: center; ${i ? `border-top: 1px solid ${T.line}` : ''}; font-size: 16px; color: ${T.ink}">${t}</div>`).join('')}</div>
</section>
${marker('Film Room opens with it filled in', 'left: 22px; top: 372px; transform: rotate(-3deg)', 19)}`;
  return phone(`${page}${scrim(0.25)}${share}`, { bg: '#111113' });
}
function addC() {
  const w = 390, h = 168;
  const url = `<div style="position: absolute; left: 14px; top: 26px; font-family: ${T.hand}; font-size: 24px; font-weight: 600; color: ${T.chalkSub}; white-space: nowrap">…/football/league?leagueId=<span style="color: ${T.chalk}; font-weight: 700">1234567</span></div>`;
  const ring = strokePaths(rEllipse(318, 40, 108, 44, { seed: 7, roughness: 1.2 }), T.chalk, 2, chalkAttr(0.85));
  const arr = strokePaths(rPath('M300 128 Q296 96 310 66', { seed: 5 }).concat([arrowHead(311, 62, -1.3, 8)]), T.chalk, 1.8, chalkAttr(0.8));
  const guide = chalkPanel('left: 0; top: 0', w, h, `${chalkSvg(w, h, ring + arr)}${url}${hand('this number is your league', 22, T.chalk, 'left: 40px; top: 118px')}`, { yard: false });
  const paste = `<button style="display: flex; align-items: center; gap: 8px; height: 46px; padding: 0 18px; border-radius: 23px; ${glassBg('rgba(255,255,255,0.10)')}; font-size: 16px; font-weight: 600; color: #FFFFFF"><svg width="16" height="18" viewBox="0 0 16 18" aria-hidden="true"><rect x="2" y="3" width="12" height="14" rx="2" fill="none" stroke="#FFF" stroke-width="1.6"></rect><rect x="5" y="1" width="6" height="4" rx="1.2" fill="#FFF"></rect></svg>Paste</button>`;
  return withSheet(firstA(), sheet({ top: 412, title: 'Add a league', content: `
  ${sheetTitle('Add a league', 'Copy your league’s link from ESPN (any page of the league works), then paste it here.')}
  <div style="display: flex; align-items: center; gap: 12px">${paste}${text('Nothing pasted yet', { size: 14, color: T.muted })}</div>
  <div style="position: relative; height: ${h}px">${guide}</div>
  ${text('A private league asks for your ESPN sign-in next.', { size: 13.5, color: T.muted })}` }));
}
const row2 = {
  item: 'ESPN · a public league', h: 932,
  question: 'After you pick ESPN: how do you add a public ESPN league? (As first drawn; the welcome behind the sheets is now the new one.)',
  variants: [
    { name: 'paste the link', what: 'Paste the link or ID; Film Room shows the league it found before you add it.', body: addA() },
    { name: 'share from ESPN', what: 'Share the league page to Film Room (a share extension); nothing to copy.', body: addB() },
    { name: 'paste, with a chalk guide', what: 'A paste button, and the board shows which part of the link matters.', body: addC() },
  ],
};

// ---------- 3 · A private league's sign-in ----------
function privA() {
  const web = `<div style="position: relative; height: 420px; border-radius: 16px; overflow: hidden; background: #F2F2F4; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.12)">
  <div style="height: 40px; background: #E4E4E8; display: flex; align-items: center; justify-content: center; gap: 6px; font-size: 13.5px; color: #3A3A40"><svg width="10" height="12" viewBox="0 0 12 14" aria-hidden="true"><rect x="1.5" y="6" width="9" height="7" rx="1.6" fill="#3A3A40"></rect><path d="M3.6 6 V4.2 a2.4 2.4 0 0 1 4.8 0 V6" fill="none" stroke="#3A3A40" stroke-width="1.5"></path></svg>espn.com</div>
  ${[[60, 150], [120, 300], [176, 300], [244, 300]].map(([y, w], i) => `<div aria-hidden="true" style="position: absolute; left: ${(390 - 40 - w) / 2}px; top: ${y}px; width: ${w}px; height: ${i === 3 ? 46 : i ? 46 : 22}px; border-radius: ${i === 3 ? 23 : 8}px; background: ${i === 3 ? '#B9B9C0' : i ? '#FFFFFF' : '#D0D0D6'}; box-shadow: ${i && i < 3 ? 'inset 0 0 0 1px #CFCFD6' : 'none'}"></div>`).join('')}
  <div style="position: absolute; left: 0; right: 0; top: 330px; text-align: center">${mono('ESPN’s own sign-in page', { color: '#6B6B72' })}</div>
</div>`;
  return withSheet(WEEKG, sheet({ top: 188, title: 'Sign in to ESPN', content: `
  ${sheetTitle('Sign in to ESPN', 'League 2 is private. Sign in once; Film Room keeps only ESPN’s two sign-in cookies, in this phone’s Keychain.')}
  ${web}
  ${mono('Kept: espn_s2 and SWID · not your password', { color: T.sub })}` }));
}
function privB() {
  const w = 390, h = 210;
  const steps = ['On a computer, sign in at espn.com', 'Open the developer tools, then Cookies', 'Copy espn_s2 and SWID'];
  const guide = chalkPanel('left: 0; top: 0', w, h, `${hand('Where they are', 25, T.chalk, 'left: 16px; top: 12px')}${steps.map((s, i) => `<div style="position: absolute; left: 16px; right: 12px; top: ${54 + i * 48}px; display: flex; gap: 10px; align-items: baseline; font-family: ${T.hand}; font-size: 21px; font-weight: 600; color: ${T.chalk}"><span style="font-weight: 700; color: ${T.chalkMuted}">${i + 1}</span>${s}</div>`).join('')}`, { yard: false });
  return phone(`${film()}${navTop('League 2', 'Leagues')}
<div style="position: absolute; left: 20px; right: 20px; top: 166px; display: flex; flex-direction: column; gap: 16px">
  ${text('This league is private. ESPN lets an app read it with two cookies from your signed-in browser.', { size: 15.5 })}
  ${field('espn_s2', 'AEBxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', { type: 'password' })}
  ${field('SWID', '{XXXXXXXX-XXXX-XXXX-XXXX}', { type: 'password' })}
  <div style="position: relative; height: ${h}px">${guide}</div>
  ${btn('Check and add', { primary: true })}
</div>`);
}
function privC() {
  const bubble = `<div style="align-self: flex-end; max-width: 300px; padding: 10px 14px; border-radius: 20px 20px 6px 20px; background: #2C6BED; font-size: 14.5px; line-height: 1.35; color: #FFFFFF">Could you make our league viewable to the public in ESPN’s league settings? Then Film Room can read it without anyone signing in.</div>`;
  return phone(`${film()}${navTop('League 2', 'Leagues')}
<div style="position: absolute; left: 20px; right: 20px; top: 166px; display: flex; flex-direction: column; gap: 16px">
  ${text('This league is private. Pick one way in:', { size: 15.5 })}
  ${flowCard(`<div style="padding: 16px; display: flex; flex-direction: column; gap: 10px">${mono('1 · You', { color: T.sub, w: 700 })}${cond('Sign in with ESPN', 26)}${text('Once, on this phone. Film Room keeps two sign-in cookies, not your password.', { size: 14 })}${btn('Sign in', { primary: true, h: 48 })}</div>`)}
  ${flowCard(`<div style="padding: 16px; display: flex; flex-direction: column; gap: 10px">${mono('2 · Your commissioner', { color: T.sub, w: 700 })}${cond('Ask to open it up', 26)}${text('If the league is viewable to the public, nobody signs in. Everyone in it gets the same view.', { size: 14 })}${bubble}${btn('Send this message', { h: 48 })}</div>`)}
</div>`);
}
const row3 = {
  item: 'ESPN · a private league', h: 932,
  question: 'How does a private ESPN league get your ESPN sign-in (espn_s2 and SWID)? Film Room’s server keeps them encrypted (they are your whole ESPN sign-in).',
  variants: [
    { name: 'sign in with ESPN', what: 'ESPN’s page in a sheet; Film Room keeps the two cookies in the Keychain.', body: privA() },
    { name: 'paste the two cookies', what: 'Two fields and a chalk guide to finding them on a computer.', body: privB() },
    { name: 'sign in, or ask the commissioner', what: 'Two ways in, including one where nobody hands over a sign-in.', body: privC() },
  ],
};

// ---------- 4 · Picking your team ----------
function pickA() {
  const rows = TEAMS.map((t) => {
    const me = t.ab === 'LT';
    return `<div style="display: grid; grid-template-columns: 36px minmax(0, 1fr) 24px; gap: 12px; align-items: center; height: 50px; padding: 0 12px; border-top: 1px solid ${T.line}; ${me ? `background: rgba(139,124,255,0.14)` : ''}">
    ${logo(t.ab, 34, me ? `box-shadow: 0 0 0 2px ${T.you}` : '')}
    <span style="display: flex; flex-direction: column; gap: 1px; min-width: 0">${cond(t.team, 18, { w: 700, style: 'overflow: hidden; text-overflow: ellipsis' })}${text(t.mgr, { size: 12.5, color: T.muted })}</span>
    <span style="font-size: 18px; color: ${T.you}; text-align: right">${me ? '✓' : ''}</span>
  </div>`;
  }).join('').replace('border-top: 1px solid', 'border-top: 0 solid');
  return withSheet(firstA(), sheet({ top: 216, title: 'Which team is yours?', content: `
  ${sheetTitle('Which team is yours?', `${LEAGUE} · 10 teams`)}
  ${flowCard(rows, { style: 'overflow: hidden' })}
  ${btn('That’s me', { primary: true })}` }));
}
function pickB() {
  const w = 394, h = 470, cx = w / 2, cy = 236;
  const spots = TEAMS.map((t, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / TEAMS.length;
    return { ...t, x: cx + Math.cos(a) * 148, y: cy + Math.sin(a) * 168 };
  });
  const huddle = strokePaths(rEllipse(cx, cy, 200, 236, { seed: 4, roughness: 1.4 }), T.chalk, 1.4, chalkAttr(0.3));
  const meSpot = spots.find((s) => s.ab === 'LT');
  const arr = strokePaths(rPath(`M${cx + 6} ${cy - 18} Q${cx + 20} ${meSpot.y + 70} ${meSpot.x + 18} ${meSpot.y + 40}`, { seed: 6 }).concat([arrowHead(meSpot.x + 16, meSpot.y + 37, -2.2, 8)]), T.chalk, 1.8, chalkAttr(0.8));
  const nodes = spots.map((s) => {
    const me = s.ab === 'LT', size = me ? 52 : 44;
    return `${at(`left: ${(s.x - size / 2 - 7).toFixed(1)}px; top: ${(s.y - size / 2 - 7).toFixed(1)}px`, ringLogo(s.ab, size, me ? T.you : 'rgba(237,237,228,0.55)', { seed: s.id + 2, w: me ? 2.6 : 1.6 }))}${hand(s.ab, 17, me ? '#B3A9FF' : T.chalkMuted, `left: ${(s.x - 30).toFixed(1)}px; width: 60px; text-align: center; top: ${(s.y + size / 2 + 6).toFixed(1)}px`)}`;
  }).join('');
  const panel = chalkPanel('left: 18px; top: 0', w, h, `${chalkSvg(w, h, huddle + arr)}${nodes}${hand('which one<br>is you?', 26, T.chalk, `left: ${cx - 56}px; top: ${cy - 40}px; text-align: center; width: 112px`)}`, { yard: false });
  return phone(`${film()}${navTop('Pick your team', 'Back')}
<div style="position: absolute; left: 0; right: 0; top: 170px; height: ${h}px">${panel}</div>
<div style="position: absolute; left: 18px; right: 18px; top: 660px; display: flex; flex-direction: column; gap: 12px">
  ${flowCard(`<div style="padding: 12px 14px; display: flex; align-items: center; gap: 12px">${logo('LT', 40, `box-shadow: 0 0 0 2px ${T.you}`)}<span style="display: flex; flex-direction: column; gap: 2px">${cond('LT', 22)}${text('Luis Tapia · 8–1 · 1st', { size: 13.5 })}</span><span style="margin-left: auto; color: ${T.you}; font-size: 20px">✓</span></div>`)}
  ${btn('That’s me', { primary: true })}
</div>`);
}
function pickC() {
  return phone(`${film()}
<div style="position: absolute; left: 24px; right: 24px; top: 104px; display: flex; flex-direction: column; gap: 8px">${mono('Matched from your ESPN sign-in', { color: T.sub, w: 700 })}${cond('Is this you?', 52)}</div>
<div style="position: absolute; left: 0; right: 0; top: 250px; display: flex; flex-direction: column; align-items: center; gap: 14px">
  ${ringLogo('LT', 132, T.you, { seed: 5, w: 3 })}
  ${cond('LT', 40)}
  ${text(`Luis Tapia · 8–1 · 1st in ${LEAGUE}`, { size: 15.5 })}
</div>
<div style="position: absolute; left: 24px; right: 24px; top: 690px; display: flex; flex-direction: column; gap: 6px">${btn('Yes, that’s me', { primary: true })}${link('Pick a different team')}</div>
${mono('Public leagues have no sign-in, so they use A or B', { style: 'position: absolute; left: 0; right: 0; top: 858px; text-align: center' })}`);
}
const row4 = {
  item: 'Picking your team (ESPN)', h: 932,
  question: 'Sleeper and Yahoo already know your team from your username or sign-in. For an ESPN league, how do you say which team is yours?',
  variants: [
    { name: 'a list', what: 'Every team with its manager; check yours.', body: pickA() },
    { name: 'the huddle board', what: 'Every logo on the chalkboard; tap yours.', body: pickB() },
    { name: 'we found you', what: 'After a private sign-in ESPN knows your team, so just confirm it.', body: pickC() },
  ],
};

// ---------- Sleeper ----------
function sleepA() {
  const user = flowCard(`<div style="padding: 12px 14px; display: flex; align-items: center; gap: 12px">${coin('C', 40, '#2E3B33', '#D3F0DD')}<span style="display: flex; flex-direction: column; gap: 2px">${cond(SLEEPER_USER, 21)}${text('Found · 2 leagues in 2026', { size: 13.5 })}</span></div>`);
  const list = flowCard(SL.map((l, i) => leagueRow(l, { first: i === 0, check: true })).join(''), { style: 'overflow: hidden' });
  return phone(`${film()}${navTop('Sleeper', 'Back')}
<div style="position: absolute; left: 20px; right: 20px; top: 166px; display: flex; flex-direction: column; gap: 14px">
  ${field('Your Sleeper username', SLEEPER_USER)}
  ${user}
  ${list}
  ${text('Sleeper knows which team is yours, so there’s nothing else to pick.', { size: 13.5, color: T.muted })}
  ${btn('Add 2 leagues', { primary: true })}
</div>
${mono('Sleeper needs no password', { style: 'position: absolute; left: 0; right: 0; top: 858px; text-align: center' })}`);
}
function sleepB() {
  const l = SL[0];
  return phone(`${film()}${navTop('Sleeper', 'Back')}
<div style="position: absolute; left: 20px; right: 20px; top: 166px; display: flex; flex-direction: column; gap: 14px">
  ${text('Paste the league’s link from the Sleeper app (League · Settings · Share), or its number.', { size: 15.5 })}
  ${field('Sleeper league link or ID', 'sleeper.com/leagues/1180000000000000000')}
  ${flowCard(`<div style="padding: 14px; display: flex; flex-direction: column; gap: 8px"><div style="display: flex; justify-content: space-between; align-items: center">${mono('Found', { color: C.green, w: 700 })}${platTag('sleeper')}</div>${cond(l.name, 26)}${text(`${l.size} teams · ${l.fmt} · 2026`, { size: 14 })}</div>`)}
  ${text('A link alone doesn’t say who you are, so the next screen asks which team is yours (row 7).', { size: 13.5, color: T.muted })}
  ${btn(`Add ${l.name}`, { primary: true })}
</div>`);
}
const sleepC = () => swap(swap(swap(addB(), 'fantasy.espn.com', 'sleeper.com'), 'your league’s page in a browser (theirs)', 'your league in the Sleeper app (theirs)'), LEAGUE, SL[0].name);
const rowSleeper = {
  item: 'Sleeper', h: 932,
  question: 'After you pick Sleeper: how do you add your Sleeper leagues?',
  variants: [
    { name: 'your username', what: 'Type your username; every 2026 league shows up, with your team already known.', body: sleepA() },
    { name: 'paste a league link', what: 'One league at a time from its link; then pick your team.', body: sleepB() },
    { name: 'share from the Sleeper app', what: 'Share the league to Film Room from Sleeper (a share extension).', body: sleepC() },
  ],
};

// ---------- Yahoo ----------
const yahooWeb = (h) => `<div style="position: relative; height: ${h}px; border-radius: 16px; overflow: hidden; background: #F2F2F4; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.12)">
  <div style="height: 40px; background: #E4E4E8; display: flex; align-items: center; justify-content: center; gap: 6px; font-size: 13.5px; color: #3A3A40"><svg width="10" height="12" viewBox="0 0 12 14" aria-hidden="true"><rect x="1.5" y="6" width="9" height="7" rx="1.6" fill="#3A3A40"></rect><path d="M3.6 6 V4.2 a2.4 2.4 0 0 1 4.8 0 V6" fill="none" stroke="#3A3A40" stroke-width="1.5"></path></svg>login.yahoo.com</div>
  ${[[64, 150, 22], [120, 300, 46], [180, 300, 46]].map(([y, w, hh], i) => `<div aria-hidden="true" style="position: absolute; left: ${(390 - 40 - w) / 2}px; top: ${y}px; width: ${w}px; height: ${hh}px; border-radius: ${i ? 8 : 6}px; background: ${i ? '#FFFFFF' : '#D0D0D6'}; box-shadow: ${i ? 'inset 0 0 0 1px #CFCFD6' : 'none'}"></div>`).join('')}
  <div style="position: absolute; left: 20px; right: 20px; top: 246px; border-radius: 10px; background: #FFFFFF; box-shadow: inset 0 0 0 1px #CFCFD6; padding: 12px 14px; font-size: 13px; line-height: 1.4; color: #3A3A40">Film Room would like to <b>read</b> your Fantasy Sports info.</div>
  <div style="position: absolute; left: 20px; right: 20px; top: 318px; display: flex; gap: 10px"><span style="flex: 1; height: 44px; border-radius: 22px; background: #D0D0D6"></span><span style="flex: 1; height: 44px; border-radius: 22px; background: #B9B9C0"></span></div>
  <div style="position: absolute; left: 0; right: 0; bottom: 14px; text-align: center">${mono('Yahoo’s own sign-in page', { color: '#6B6B72' })}</div>
</div>`;
function yahooA() {
  return withSheet(platA(), sheet({ top: 188, title: 'Sign in with Yahoo', content: `
  ${sheetTitle('Sign in with Yahoo', 'Yahoo asks you to let Film Room read your leagues. It can’t set your lineup, trade or post.')}
  ${yahooWeb(410)}
  ${mono('Then: your Yahoo leagues, each with your team already picked', { color: T.sub })}` }));
}
function yahooB() {
  const w = 390, h = 236;
  const col = (x, title, items, c) => `${hand(title, 25, c, `left: ${x}px; top: 16px`)}${items.map((t, i) => hand(t, 20, T.chalk, `left: ${x}px; top: ${60 + i * 40}px`)).join('')}`;
  const line = strokePaths(rPath('M196 22 L196 214', { seed: 9 }), T.chalk, 1.4, chalkAttr(0.5));
  const guide = chalkPanel('left: 0; top: 0', w, h, `${chalkSvg(w, h, line)}${col(18, 'Film Room sees', ['your leagues', 'rosters, lineups', 'matchups, trades', 'scoring rules'], T.chalk)}${col(212, 'It can’t', ['set your lineup', 'make a trade', 'post to the league', 'see your password'], T.chalkMuted)}`, { yard: false });
  const list = flowCard(leagueRow(YH[0], { first: true, check: true }), { style: 'overflow: hidden' });
  return phone(`${film()}${navTop('Yahoo', 'Back')}
<div style="position: absolute; left: 20px; right: 20px; top: 166px; display: flex; flex-direction: column; gap: 14px">
  <div style="position: relative; height: ${h}px">${guide}</div>
  ${btn('Sign in with Yahoo', { primary: true })}
  ${mono('After you sign in', { color: T.sub, w: 700, style: 'margin-top: 8px' })}
  ${list}
  ${btn('Add 1 league')}
</div>`);
}
const rowYahoo = {
  item: 'Yahoo', h: 932,
  question: 'After you pick Yahoo: how does the sign-in look? (Yahoo leagues all need one; it is read-only.)',
  variants: [
    { name: 'straight to Yahoo’s sign-in', what: 'Yahoo’s page in a sheet; your leagues come back after.', body: yahooA() },
    { name: 'say what it can see first', what: 'A chalk board of what Film Room sees and can’t do, then sign in.', body: yahooB() },
  ],
};

// ---------- your leagues, every platform (the header menu, open) ----------
const MENU = [
  { name: LEAGUE, k: 'espn', you: 'LT · 8–1', icon: (s) => logo('LT', s), on: true },
  { name: 'League 2', k: 'espn', you: 'private · signed in', icon: (s) => otherLeague(s) },
  { name: SL[0].name, k: 'sleeper', you: `${SL[0].team} · ${SL[0].rec}`, icon: (s) => coin(SL[0].c[0], s, SL[0].c[1], SL[0].c[2]) },
  { name: SL[1].name, k: 'sleeper', you: `${SL[1].team} · ${SL[1].rec}`, icon: (s) => coin(SL[1].c[0], s, SL[1].c[1], SL[1].c[2]) },
  { name: YH[0].name, k: 'yahoo', you: `${YH[0].team} · ${YH[0].rec}`, icon: (s) => coin(YH[0].c[0], s, YH[0].c[1], YH[0].c[2]) },
];
const badge = (k) => `<span aria-hidden="true" style="position: absolute; right: -4px; bottom: -4px; width: 17px; height: 17px; border-radius: 6px; background: #2A2A2F; box-shadow: 0 0 0 2px #1B1B1E; display: flex; align-items: center; justify-content: center; font-family: ${T.cond}; font-size: 10.5px; font-weight: 800; color: #F2F2F0">${PLAT[k].name[0]}</span>`;
function menuItem14(m, how, first) {
  const icon = how === 'C' ? `<span style="position: relative; display: inline-flex">${m.icon(34)}${badge(m.k)}</span>` : m.icon(34);
  return `<div style="display: grid; grid-template-columns: 36px minmax(0, 1fr) auto; gap: 12px; align-items: center; height: 56px; padding: 0 14px; ${first ? '' : `border-top: 1px solid ${T.line}`}; ${m.on ? 'background: rgba(139,124,255,0.14)' : ''}">
  ${icon}
  <span style="display: flex; flex-direction: column; gap: 1px; min-width: 0">${cond(m.name, 18, { w: 700, style: 'overflow: hidden; text-overflow: ellipsis' })}${text(m.you, { size: 12, color: T.muted, style: 'white-space: nowrap' })}</span>
  <span style="display: flex; align-items: center; gap: 8px">${how === 'A' ? platTag(m.k) : ''}${m.on ? `<span style="color: ${T.you}; font-size: 17px">✓</span>` : ''}</span>
</div>`;
}
function leagueMenu(how) {
  let items;
  if (how === 'B') {
    items = ['espn', 'sleeper', 'yahoo'].map((k) => `<div style="padding: 10px 14px 4px">${mono(PLAT[k].name, { color: T.sub, w: 700 })}</div>${MENU.filter((m) => m.k === k).map((m, i) => menuItem14(m, how, i === 0)).join('')}`).join(`<div style="height: 1px; background: rgba(255,255,255,0.16)"></div>`);
  } else {
    items = MENU.map((m, i) => menuItem14(m, how, i === 0)).join('');
  }
  const add = `<div style="display: flex; align-items: center; gap: 12px; height: 52px; padding: 0 14px; border-top: 1px solid rgba(255,255,255,0.16); font-size: 16px; font-weight: 600; color: #F4F4F7"><span style="width: 34px; text-align: center; font-size: 22px; font-weight: 400">+</span>Add a league</div>`;
  const menu = `<section aria-label="Your leagues" style="position: absolute; left: 14px; width: 330px; top: 106px; z-index: 13; border-radius: 22px; overflow: hidden; ${glassBg('rgba(34,34,38,0.84)')}; box-shadow: 0 18px 50px rgba(0,0,0,0.6), inset 0 0 0 1px rgba(255,255,255,0.10)">${items}${add}</section>`;
  return WEEKG.replace(/<nav aria-label="Tabs"/, `${scrim(0.35)}${menu}<nav aria-label="Tabs"`);
}
const rowMenu = {
  item: 'Your leagues, every platform', h: 932,
  question: 'In the league menu (round 12 row 1 A, opened), how does each league show where it lives?',
  variants: [
    { name: 'a platform tag', what: 'The platform’s name in small type at the right of each league.', body: leagueMenu('A') },
    { name: 'grouped by platform', what: 'ESPN, Sleeper and Yahoo as sections.', body: leagueMenu('B') },
    { name: 'a corner badge', what: 'A small E, S or Y on the corner of the league’s picture.', body: leagueMenu('C') },
  ],
};

// ---------- your account (App Store: account deletion in the app) ----------
function account() {
  const rowA = (label, right, o = {}) => `<div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 52px; padding: 8px 16px; ${o.first ? '' : `border-top: 1px solid ${T.line}`}"><span style="display: flex; align-items: center; gap: 12px; min-width: 0">${o.icon || ''}<span style="display: flex; flex-direction: column; gap: 2px; min-width: 0">${text(label, { size: 16, color: T.ink })}${o.sub ? text(o.sub, { size: 12.5, color: T.muted }) : ''}</span></span>${right}</div>`;
  const group = (title, inner) => `<div style="display: flex; flex-direction: column; gap: 7px">${mono(title, { color: T.sub, w: 700, style: 'padding-left: 4px' })}${flowCard(inner, { style: 'overflow: hidden' })}</div>`;
  const base = phone(`${film()}${navTop('Account', 'Settings')}
<div style="position: absolute; left: 18px; right: 18px; top: 166px; display: flex; flex-direction: column; gap: 18px">
  ${group('Signed in', rowA('Google', text('you@gmail.com', { size: 14, color: T.muted }), { first: true, sub: 'Your account is this Google sign-in' }))}
  ${group('Sign-ins Film Room keeps', rowA('ESPN · League 2', text('Remove', { size: 15, color: '#B3A9FF' }), { first: true, sub: 'Private league · encrypted on our server', icon: platTile('espn', 34) }) + rowA('Yahoo', text('Disconnect', { size: 15, color: '#B3A9FF' }), { sub: 'Read-only · 1 league', icon: platTile('yahoo', 34) }) + rowA('Sleeper', text('No sign-in', { size: 14, color: T.muted }), { sub: `Username ${SLEEPER_USER} · 2 leagues`, icon: platTile('sleeper', 34) }))}
  ${group('', rowA('Delete account…', chev, { first: true }))}
</div>`);
  return withSheet(base, sheet({ top: 560, title: 'Delete your account?', content: `
  ${sheetTitle('Delete your account?', 'This deletes your account, your leagues in Film Room and the sign-ins it kept (ESPN, Yahoo). Your leagues on ESPN, Sleeper and Yahoo aren’t touched.')}
  ${btn('Delete my account', { primary: false })}
  ${link('Keep it', { color: T.sub })}` }));
}
const rowAccount = {
  item: 'Your account', h: 932,
  question: 'Settings › Account: who you’re signed in as, the sign-ins Film Room keeps, and deleting your account (the App Store requires it in the app).',
  variants: [{ name: 'as drawn', what: 'One column: say if anything is missing or wrong.', body: account() }],
};

// ---------- 5 · The notification permission prompt ----------
const KINDS = [
  ['◷', 'Lock reminder', '60 min before each lock'],
  ['▲', 'New or flipped calls', 'When a verdict appears or changes'],
  ['Q', 'Injury and inactive news', 'Your starters only'],
  ['✓', 'Receipts graded', 'Tuesdays'],
];
function thenBoard(phoneHtml, then) {
  return `<div style="width: 430px; height: 1252px; position: relative; overflow: hidden; background: ${T.bg}; color: ${T.ink}; font-family: ${X.FONT}">
  <div style="position: absolute; left: 0; top: 0">${phoneHtml}</div>
  <div style="position: absolute; left: 0; right: 0; top: 932px; height: 320px; border-top: 1px solid ${T.line}">
    ${R10.WALL.replace('height="932"', 'height="320"')}
    <div style="position: absolute; left: 20px; top: 16px">${mono(then.label, { color: T.ink, w: 700 })}</div>
    <div style="position: absolute; left: 0; right: 0; top: 52px; display: flex; justify-content: center">${then.body}</div>
  </div>
</div>`;
}
const sysThen = { label: 'Then iOS asks (its alert, its words)', body: sysAlert(NOTIF_ALERT[0], NOTIF_ALERT[1], [['Don’t Allow'], ['Allow', true]]) };
function permA() {
  const rows = KINDS.map(([g, a, b], i) => `<div style="display: grid; grid-template-columns: 34px minmax(0, 1fr); gap: 12px; align-items: center; padding: 10px 0; ${i ? `border-top: 1px solid ${T.line}` : ''}"><span style="width: 34px; height: 34px; border-radius: 10px; background: rgba(255,255,255,0.08); display: flex; align-items: center; justify-content: center; font-family: ${T.cond}; font-size: 18px; font-weight: 800; color: ${g === 'Q' ? C.orange : g === '▲' ? C.green : T.ink}">${g}</span><span style="display: flex; flex-direction: column; gap: 2px">${text(a, { size: 16, w: 600, color: T.ink })}${text(b, { size: 13.5, color: T.muted })}</span></div>`).join('');
  return thenBoard(withSheet(WEEKG, sheet({ top: 404, title: 'Alerts', content: `
  ${sheetTitle('Get a tap when it matters', 'Four kinds. Change them any time in Settings.')}
  ${flowCard(`<div style="padding: 2px 14px">${rows}</div>`)}
  <div style="display: flex; align-items: center; gap: 12px">${btn('Not now', { w: 130 })}${btn('Continue', { primary: true })}</div>` })), sysThen);
}
function permB() {
  const mask = `<div aria-hidden="true" style="position: absolute; left: 0; right: 0; top: 350px; height: 96px; background: ${T.bg}; z-index: 5"></div>`;
  const ask = glassCard('left: 18px; right: 18px; top: 350px; height: 94px; z-index: 6', `<div style="position: absolute; left: 14px; top: 12px; right: 14px; display: flex; flex-direction: column; gap: 3px">${mono('Clip 03 locks Sun 7:30a', { color: T.ink, w: 700 })}${text('Want a tap 60 minutes before each lock?', { size: 15, color: T.ink })}</div><div style="position: absolute; left: 14px; right: 14px; bottom: 10px; display: flex; gap: 10px; justify-content: flex-end">${btn('Not now', { w: 110, h: 34, size: 15 })}${btn('Remind me', { w: 132, h: 34, size: 15, primary: true })}</div>`);
  const mark = `${markerSvg(200, 56, markerLoop(100, 28, 92, 24, { size: 4, seed: 4, rot: -2.6 }), 'left: 236px; top: 400px')}`;
  return thenBoard(WEEKG.replace(/<nav aria-label="Tabs"/, `${mask}${ask}${mark}<nav aria-label="Tabs"`), sysThen);
}
function permC() {
  const keep = `<div style="display: flex; gap: 8px; margin-top: 8px">${['Keep…', 'Turn Off…'].map((t) => `<button style="flex: 1; height: 34px; border-radius: 17px; background: rgba(255,255,255,0.14); font-size: 14px; font-weight: 600; color: #FFFFFF">${t}</button>`).join('')}</div>`;
  const ph = phone(`${R10.WALL}<div aria-hidden="true" style="position: absolute; inset: 0; background: rgba(0,0,0,0.25)"></div>
${lockClock('Sunday, November 15', '6:30')}
<div style="position: absolute; left: 0; right: 0; top: 300px; text-align: center">${mono('Notification Center', { color: V(0.7), w: 700 })}</div>
<div style="position: absolute; left: 10px; right: 10px; top: 330px; display: flex; flex-direction: column; gap: 8px">
  ${notif({ title: 'Calls lock in 60 min', when: '6:30a', body: 'Clip 03: start Jameson Williams over Jakobi Meyers. Locks 7:30a.' }, { extra: keep })}
</div>
<div style="position: absolute; left: 30px; right: 30px; top: 520px; text-align: center; font-size: 14px; line-height: 1.4; color: ${V(0.75)}">Delivered quietly: no sound, no banner, no prompt first. You decide after seeing a real one.</div>
${lockCorners}`, { bg: '#0B0C0E' });
  const menu = `<div style="width: 300px; border-radius: 22px; ${glassBg('rgba(46,46,50,0.85)')}; overflow: hidden">${['Deliver Immediately', 'Deliver in Scheduled Summary'].map((t, i) => `<div style="height: 50px; padding: 0 18px; display: flex; align-items: center; ${i ? `border-top: 1px solid ${T.line}` : ''}; font-size: 16px; color: #FFFFFF">${t}</div>`).join('')}</div>`;
  return thenBoard(ph, { label: 'Then, if you tap Keep… (iOS offers)', body: menu });
}
const row5 = {
  item: 'Notification permission', h: 1252,
  question: 'How do we ask before iOS’s own prompt? (Its alert is the bottom part of each board.)',
  variants: [
    { name: 'a sheet first', what: 'A short sheet lists the four kinds; Continue brings up iOS’s alert.', body: permA() },
    { name: 'in context, on a clip', what: 'Ask the first time a call has a lock coming, right on This Week.', body: permB() },
    { name: 'quiet trial (provisional)', what: 'No prompt: the first alerts arrive quietly, with Keep and Turn Off.', body: permC() },
  ],
};

// ---------- 6 · Where settings opens from ----------
function menuItem(icon, label, o = {}) {
  return `<div style="height: 48px; padding: 0 16px; display: flex; align-items: center; gap: 12px; ${o.top ? `border-top: 1px solid ${T.line}` : ''}; font-size: 16px; color: ${o.color || T.ink}"><span style="width: 30px; display: flex; justify-content: center">${icon}</span><span style="flex: 1">${label}</span>${o.right || ''}</div>`;
}
function setA() {
  const menu = `<div role="menu" style="position: absolute; left: 16px; top: 106px; width: 290px; z-index: 13; border-radius: 22px; ${glassBg('rgba(36,36,40,0.80)')}; overflow: hidden">
  ${menuItem(logo('LT', 28), LEAGUE, { right: `<span style="color: ${T.you}">✓</span>` })}
  ${menuItem(otherLeague(28), 'League 2', { top: true, right: mono('private') })}
  ${menuItem(`<span style="font-size: 22px; color: ${T.sub}">+</span>`, 'Add a league', { top: true })}
  <div style="height: 6px; background: rgba(0,0,0,0.25)"></div>
  ${menuItem(gear(20, T.ink), 'Settings')}
  ${menuItem(`<span style="font-family: ${T.cond}; font-weight: 800; font-size: 18px">✓</span>`, 'How calls are graded', { top: true })}
</div>`;
  return WEEKG.replace(/<nav aria-label="Tabs"/, `${scrim(0.35)}${menu}<nav aria-label="Tabs"`);
}
function setB() {
  const avatar = `<button aria-label="You and settings" style="width: 42px; height: 42px; border-radius: 21px; ${glassBg(T.tint)}; display: flex; align-items: center; justify-content: center">${logo('LT', 32, `box-shadow: 0 0 0 1.5px ${T.you}`)}</button>`;
  const top = `<div style="position: absolute; left: 16px; right: 16px; top: 56px; display: flex; align-items: center; gap: 8px; z-index: 9; font-family: -apple-system, system-ui, sans-serif">
  <button aria-label="Switch league" style="display: flex; align-items: center; gap: 8px; height: 42px; padding: 0 14px 0 6px; border-radius: 21px; ${glassBg(T.tint)}; font-size: 15px; font-weight: 600; color: #F4F4F7">${logo('LT', 30)}LA CRIB CUP v4<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-opacity="0.7" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"></path></svg></button>
  <span style="margin-left: auto"></span>
  <button aria-label="Alerts" style="width: 42px; height: 42px; border-radius: 21px; ${glassBg(T.tint)}; display: flex; align-items: center; justify-content: center; color: #F4F4F7">${bellIcon()}</button>
  ${avatar}
</div>`;
  const mark = markerSvg(80, 70, markerLoop(40, 34, 32, 30, { size: 4, seed: 7, rot: -2.4 }), 'left: 346px; top: 42px');
  return swap(WEEKG, TOP, top).replace(/<nav aria-label="Tabs"/, `${mark}<nav aria-label="Tabs"`);
}
function setC() {
  const N = [
    ['Tue 9:00a', 'Week 10 graded: 1 of 1 right', 'Jameson Williams 9.0 beat Jakobi Meyers 6.4 (+2.6).'],
    ['Sun 12:54p', 'LT takes the lead', 'Josh Allen +0.2 · −0.1 → +0.1'],
    ['Sun 6:30a', 'Calls lock in 60 min', 'Clip 03: start Jameson Williams over Jakobi Meyers.'],
    ['Fri 3:10p', 'Garrett Wilson is questionable', 'Your WR, NYJ v BUF Sunday 12p.'],
  ];
  const gearBtn = `<button aria-label="Notification settings" style="width: 42px; height: 42px; border-radius: 21px; ${glassBg(T.tint)}; display: flex; align-items: center; justify-content: center; color: #F4F4F7">${gear(20)}</button>`;
  const rows = N.map(([w, t, b], i) => `<div style="padding: 12px 14px; display: flex; flex-direction: column; gap: 3px; ${i ? `border-top: 1px solid ${T.line}` : ''}"><div style="display: flex; justify-content: space-between; gap: 8px">${text(t, { size: 15.5, w: 600, color: T.ink })}${mono(w)}</div>${text(b, { size: 13.5 })}</div>`).join('');
  return phone(`${film()}${navTop('Alerts', 'This Week', gearBtn)}
<div style="position: absolute; left: 18px; right: 18px; top: 172px; display: flex; flex-direction: column; gap: 14px">
  ${flowCard(`<div style="height: 54px; padding: 0 14px; display: flex; align-items: center; gap: 12px">${gear(20, T.ink)}${text('Settings', { size: 16, w: 600, color: T.ink })}<span style="margin-left: auto; display: flex; align-items: center; gap: 8px">${mono('4 kinds on')}${chev}</span></div>`)}
  ${mono('This week', { color: T.sub, w: 700 })}
  ${flowCard(rows)}
</div>
${markerSvg(90, 70, markerLoop(45, 34, 38, 28, { size: 4, seed: 3, rot: -2.4 }), 'left: 330px; top: 42px')}`);
}
const row6 = {
  item: 'Where settings opens from', h: 932,
  question: 'Where do you open Settings?',
  variants: [
    { name: 'the league menu', what: 'The league pill (picked in round 12) opens a menu; Settings is in it.', body: setA() },
    { name: 'your logo, top right', what: 'A button with your team’s logo next to the bell.', body: setB() },
    { name: 'inside the bell', what: 'The bell opens Alerts; Settings is the first row and the gear.', body: setC() },
  ],
};

// ---------- 7 · The Sunday Live Activity handover (an activity lasts at most 8 hours) ----------
const LM = Object.fromEntries(R11.MOMENTS.map((m) => [m.id, m]));
const H0 = 7, H1 = 24, TX0 = 34, TX1 = 380; // the timeline: 7a to midnight, Central time (as the app shows)
const tx = (h) => TX0 + ((h - H0) / (H1 - H0)) * (TX1 - TX0);
const KICKS = [['Munich', 8.5, 11.75], ['12p', 12, 15.25], ['3p', 15.08, 18.5], ['SNF', 19.33, 22.75]];
function timeline(acts, note) {
  const w = 394, h = 300;
  const hours = [7, 9, 11, 13, 15, 17, 19, 21, 23].map((x) => `${hand(x === 12 ? '12p' : `${x > 12 ? x - 12 : x}${x >= 12 ? 'p' : 'a'}`, 15, T.chalkMuted, `left: ${tx(x) - 12}px; top: 268px; width: 24px; text-align: center`)}`).join('');
  let svg = strokePaths(rLine(TX0, 258, TX1, 258, { seed: 3, roughness: 0.6 }), T.chalk, 1.3, chalkAttr(0.4));
  let html = `${hand('Sunday', 25, T.chalk, 'left: 16px; top: 10px')}${hand('kickoff windows', 16, T.chalkMuted, 'left: 16px; top: 52px')}${hand('activities', 16, T.chalkMuted, 'left: 16px; top: 132px')}`;
  KICKS.forEach(([n, a, b], i) => {
    svg += strokePaths(rLine(tx(a), 86 + (i % 2) * 18, tx(b), 86 + (i % 2) * 18, { seed: 20 + i, roughness: 0.8 }), T.chalk, 5, chalkAttr(0.7));
    html += hand(n, 14, T.chalkSub, `left: ${tx(a)}px; top: ${66 + (i % 2) * 18 - (i % 2 ? -26 : 0)}px`);
  });
  acts.forEach((a, i) => {
    const y = 162 + (a.row || 0) * 30;
    svg += strokePaths(K.rRect(tx(a.from), y, tx(a.to) - tx(a.from), 20, { seed: 30 + i, roughness: 0.9 }), a.col || T.chalk, 1.8, chalkAttr(0.85));
    html += hand(a.label, 15, a.col || T.chalk, `left: ${tx(a.from) + 5}px; top: ${y + 2}px`);
  });
  html += hand(note, 16, T.chalk, 'left: 16px; top: 226px');
  return chalkPanel('left: 18px; top: 0', w, h, `${chalkSvg(w, h, svg)}${html}${hours}`, { yard: false });
}
const BW = 408, BH = 160, SC = 0.86;
const bannerAt = (m) => `<div style="position: relative; width: ${BW * SC}px; height: ${BH * SC}px"><div style="position: absolute; left: 0; top: 0; width: ${BW}px; height: ${BH}px; transform: scale(${SC}); transform-origin: top left">${swap(R11.lockA(m), `left: 11px; top: ${818 - BH}px`, 'left: 0; top: 0')}</div></div>`;
const moment = (caption, inner) => `<div style="display: flex; flex-direction: column; gap: 8px; align-items: flex-start">${mono(caption, { color: T.ink, w: 700 })}${inner}</div>`;
function handA() {
  return board(932, `${head('A · day and night', 'Two activities. The second is started by a push at 3:00p (push-to-start), so nobody has to open the app.')}
<div style="position: absolute; left: 0; right: 0; top: 92px; height: 300px">${timeline([{ from: 8, to: 15, label: '1 · 7 h' }, { from: 15, to: 23, label: '2 · 8 h, the cap', row: 1 }], 'one hands over to two at 3p')}</div>
<div style="position: absolute; left: 40px; right: 20px; top: 414px; display: flex; flex-direction: column; gap: 18px">
  ${moment('8:20a · activity 1 · real', bannerAt(LM.Pre))}
  ${moment('5:30p · activity 2 · real', bannerAt(LM.Late))}
  ${text('Ends 30 min after the SNF final; its final score stays on the Lock Screen up to 4 hours. Monday is one activity.', { size: 13.5, style: 'max-width: 350px' })}
</div>`);
}
function handB() {
  return board(932, `${head('B · one per kickoff window', 'An activity for each window, started 30 min before it and ended when its games end. Four starts on Sunday.')}
<div style="position: absolute; left: 0; right: 0; top: 92px; height: 300px">${timeline([{ from: 8, to: 11.9, label: '1' }, { from: 11.5, to: 15.4, label: '2', row: 1 }, { from: 14.6, to: 18.7, label: '3' }, { from: 18.8, to: 22.9, label: '4', row: 1 }], 'each one is short: never near the cap')}</div>
<div style="position: absolute; left: 40px; right: 20px; top: 414px; display: flex; flex-direction: column; gap: 18px">
  ${moment('2:10p · the 12p window’s activity · real', bannerAt(LM.Early))}
  ${moment('10:35p · the SNF activity · real', bannerAt(LM.SunEnd))}
  ${text('The strip still shows every window; only the activity behind it changes. Each start can be a silent push.', { size: 13.5, style: 'max-width: 350px' })}
</div>`);
}
function handC() {
  const night = X.scoreAt('2026-11-16T03:40:00Z');
  const widget = `<div style="width: ${BW * SC}px; height: 110px; border-radius: 20px; background: #0B0B0D; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.08); position: relative; overflow: hidden">
  <div style="position: absolute; left: 14px; top: 12px; right: 14px; display: flex; justify-content: space-between">${cap('Medium widget · Sunday night')}${cap('As of 9:40p', { color: C.orange, w: 700 })}</div>
  <div style="position: absolute; left: 14px; top: 40px; display: flex; align-items: center; gap: 10px">${logo('LT', 34, `box-shadow: 0 0 0 2px #0B0B0D, 0 0 0 3.5px ${T.you}`)}${cond(f1(night.me), 36)}<span style="color: ${T.muted}">–</span>${cond(f1(night.them), 36, { color: T.sub })}${logo('BkB', 34)}</div>
</div>`;
  return board(932, `${head('C · the main slate only', 'One activity, 11:30a to 7:30p (the cap). Munich and SNF get the widget’s last score and the alerts instead.')}
<div style="position: absolute; left: 0; right: 0; top: 92px; height: 300px">${timeline([{ from: 11.5, to: 19.5, label: '1 · 8 h, the cap' }], 'no activity for Munich or SNF')}</div>
<div style="position: absolute; left: 40px; right: 20px; top: 414px; display: flex; flex-direction: column; gap: 18px">
  ${moment('2:10p · the one activity · real', bannerAt(LM.Early))}
  ${moment('9:40p · no activity; the widget, as of its last refresh · real score', widget)}
  ${text('Simplest to build, but the 8:30a Munich game had two of LT’s starters this week.', { size: 13.5, style: 'max-width: 350px' })}
</div>`);
}
const row7 = {
  item: 'The Sunday Live Activity handover', h: 932,
  question: 'An activity lasts at most 8 hours and Sunday runs 8:30a to about 11p. How do we cover it?',
  variants: [
    { name: 'day and night', what: 'Two activities, handed over at 3p by a push.', body: handA() },
    { name: 'one per kickoff window', what: 'Four short activities, one per window.', body: handB() },
    { name: 'the main slate only', what: 'One activity for 12p and 3p; the rest on the widget and alerts.', body: handC() },
  ],
};

// ---------- 8 · Trade suitors beyond the suitor clip (real suitors from round 9) ----------
const rankAt = (pos, team) => [...D9.depth[pos].order].sort((a, b) => b[1] - a[1]).findIndex(([t]) => t === team) + 1;
const ord = (n) => n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
const byName = (n) => D9.roster.find((p) => p.name === n);
const teamOf = (ab) => TEAMS.find((t) => t.ab === ab);
function suitA() {
  const p = byName('Kenneth Walker III');
  const rows = p.suitors.map((s, i) => {
    const t = teamOf(s.team);
    return `<div style="display: grid; grid-template-columns: 40px minmax(0, 1fr) auto; gap: 12px; align-items: center; padding: 12px 14px; ${i ? `border-top: 1px solid ${T.line}` : ''}">
    ${logo(s.team, 40)}
    <span style="display: flex; flex-direction: column; gap: 2px; min-width: 0">${cond(t.team, 18, { w: 700, style: 'overflow: hidden; text-overflow: ellipsis' })}${text(t.mgr, { size: 12.5, color: T.muted })}${mono(`RB ${ord(rankAt('RB', s.team))} · WR ${ord(rankAt('WR', s.team))} · ${s.trades} trade${s.trades === 1 ? '' : 's'}`, { size: 9.5 })}</span>
    <span style="display: flex; flex-direction: column; align-items: flex-end; gap: 2px">${cond(`+${f1(s.gain)}`, 26, { color: C.green })}${mono('a week')}</span>
  </div>`;
  }).join('');
  const roster = `${film()}${TOP}
<div style="position: absolute; left: 18px; top: 112px">${cond('Roster', 40)}</div>
${['Kenneth Walker III', 'Josh Allen', 'Chuba Hubbard'].map((n, i) => glassCard(`left: 18px; right: 18px; top: ${170 + i * 66}px; height: 58px`, `<div style="position: absolute; left: 8px; top: 8px; display: flex; align-items: center; gap: 10px">${X.faceOr({ pid: byName(n).pid, name: n }, 40, 'border-radius: 8px')}${cond(n.split(' ').slice(1).join(' '), 19, { w: 700 })}</div>`)).join('')}
${K.tabBar(1, { tint: 'rgba(24,24,26,0.55)' })}`;
  return phone(`${roster}${scrim(0.5)}${sheet({ top: 352, title: 'Suitors', content: `
  <div style="display: flex; align-items: center; gap: 14px; padding-right: 48px">${X.faceOr({ pid: p.pid, name: p.name }, 58, 'border-radius: 12px')}<span style="display: flex; flex-direction: column; gap: 3px">${cond('Who’d want Walker III', 28)}${text(`RB · KC · ${f1(p.proj10)} this week · your RBs: ${ord(D9.depth.RB.rank)} of 10`, { size: 13.5 })}</span></div>
  ${flowCard(rows)}
  ${text(`Need only, for now: teams in the bottom three at RB whose starters he would beat by a point or more a week. Their WR rank is what they could send back (yours is ${ord(D9.depth.WR.rank)}).`, { size: 13, color: T.muted })}` })}`);
}
function suitB() {
  const w = 394, h = 600;
  const mine = [['Kenneth Walker III', 72], ['Josh Allen', 196], ['Chuba Hubbard', 320], ['Trevor Lawrence', 444]];
  const teams = { LLT: 110, KTT: 250, HUZI: 390, BkB: 500 };
  let svg = '', html = '';
  mine.forEach(([n, y], i) => {
    const p = byName(n);
    html += at(`left: 20px; top: ${y - 34}px`, ringImg(R9.headId(p.pid, n), 54, T.chalk, { seed: 3 + i }));
    html += hand(n.split(' ').slice(-1)[0].replace('III', 'Walker'), 16, T.chalkSub, `left: 18px; top: ${y + 30}px; width: 80px; text-align: center`);
    p.suitors.slice(0, 2).forEach((s, j) => {
      const ty = teams[s.team];
      svg += strokePaths(rLine(96, y, 300, ty, { seed: 40 + i * 3 + j, roughness: 0.9 }), T.chalk, 1.6, `${chalkAttr(0.6)} stroke-dasharray="6 6"`);
      const mx = 96 + (300 - 96) * (j ? 0.62 : 0.4), my = y + (ty - y) * (j ? 0.62 : 0.4);
      html += hand(`+${f1(s.gain)}`, 16, T.chalk, `left: ${mx - 18}px; top: ${my - 22}px`);
    });
  });
  Object.entries(teams).forEach(([ab, y], i) => {
    html += at(`left: 300px; top: ${y - 30}px`, ringLogo(ab, 46, 'rgba(237,237,228,0.6)', { seed: 9 + i }));
    html += hand(ab, 16, T.chalkMuted, `left: 300px; top: ${y + 30}px; width: 60px; text-align: center`);
  });
  const panel = chalkPanel('left: 18px; top: 0', w, h, `${chalkSvg(w, h, svg)}${hand('who wants your guys', 25, T.chalk, 'left: 110px; top: 12px')}${html}${hand('points a week their starters gain', 16, T.chalkMuted, `left: 16px; top: ${h - 30}px`)}`, { yard: false });
  return phone(`${film()}${TOP}
<div style="position: absolute; left: 18px; right: 18px; top: 112px; display: flex; justify-content: space-between; align-items: center">${cond('Suitors', 34)}${mono('League tab · map ⇄ suitors')}</div>
<div style="position: absolute; left: 0; right: 0; top: 162px; height: ${h}px">${panel}</div>
${K.tabBar(2, { tint: 'rgba(24,24,26,0.55)' })}`);
}
function suitC() {
  const glassClip = (top, o) => swap(R7.clip(top, o), `background: ${T.panel}; border: 1px solid rgba(255,255,255,0.07)`, X.GLASS_CARD);
  const trend = (t) => `<span style="font-family: ${T.mono}; font-size: 10px; letter-spacing: 0.8px; color: ${T.muted}; white-space: nowrap">${t}</span>`;
  const law = byName('Trevor Lawrence'), huzi = law.suitors.find((s) => s.team === 'HUZI');
  const scoreRow = `<div style="position: absolute; left: 18px; right: 18px; top: 160px; height: 52px; border-radius: 10px; ${X.GLASS_CARD}; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; overflow: hidden">
  <div style="display: flex; align-items: center; gap: 8px; padding-left: 10px; height: 100%; box-shadow: inset 4px 0 0 ${T.you}">${logo('LT', 32)}${cond('LT', 24, { w: 700 })}<span style="margin-left: auto; padding-right: 10px">${cond('138.3', 30, { w: 700 })}</span></div>
  ${mono('Proj', { style: 'padding: 0 4px' })}
  <div style="display: flex; align-items: center; gap: 8px; padding-right: 10px; flex-direction: row-reverse; height: 100%">${logo('BkB', 32)}${cond('BKB', 24, { w: 700, color: T.sub })}<span style="margin-right: auto; padding-left: 10px">${cond('131.8', 30, { w: 700, color: T.sub })}</span></div>
</div>`;
  const jw = last5('Jameson Williams'), gw = last5('Garrett Wilson');
  const clips = [
    glassClip(256, { label: 'Clip 01 · TE · bye', title: 'Colston Loveland', reason: 'CHI on bye · no TE on your bench', chips: F.chip('h', 'Bye'), photo: R7.still(HEAD['Colston Loveland'], { h: 130, style: 'filter: grayscale(0.7) brightness(0.8)' }) }),
    glassClip(394, { label: 'Clip 02 · WR · no call', title: 'Garrett Wilson', reason: 'vs BUF Sun 12:00 · settles Fri', chips: F.chip('g', '▲ Role') + F.chip('b', '▼ Matchup') + F.chip('h', 'Q'), trend: spark(gw, 12.7) + trend(`L5 avg ${avg(gw).toFixed(1)}`), photo: R7.still(HEAD['Garrett Wilson'], { h: 130 }) }),
    glassClip(532, { label: 'Clip 03 · FLEX · call', title: 'Start Jam. Williams', reason: 'over Jakobi Meyers', chips: F.chip('g', '▲ 1.8') + `<span style="margin-left: 4px">${pips(2, 3)}</span>`, trend: spark(jw, 12.1) + trend(`L5 ${avg(jw).toFixed(1)}`), photo: R7.still(HEAD['Jameson Williams'], { pos: 'right: -6px; bottom: 0', w: 104, h: 104 }) }),
    glassClip(670, { label: 'Clip 04 · trade · Tuesday', title: 'Huzzi needs a QB', reason: `Your Lawrence adds ${f1(huzi.gain)} a week to their starters`, chips: F.chip('n', 'Trade idea') + mono(`${huzi.trades} trades this season`, { size: 9.5, style: 'margin-left: 6px' }), photo: R7.still(EXTRA.Lawrence, { pos: 'right: 0; bottom: 0', w: 120, h: 112 }) + `<span style="position: absolute; right: 10px; top: 10px">${logo('HUZI', 30, 'box-shadow: 0 0 0 2px #0A0A0B')}</span>` }),
  ].join('');
  return phone(`${film()}${TOP}${K.segmented(0, 110, { tint: T.tint })}${scoreRow}
<div style="position: absolute; left: 22px; right: 22px; top: 230px; display: flex; justify-content: space-between">${mono('▶ 4 clips to review', { color: T.ink, w: 700 })}${mono('7 set')}</div>
${clips}
${markerSvg(130, 50, markerLoop(64, 24, 58, 17, { size: 3.6, seed: 5, rot: -2.6 }), 'left: 18px; top: 758px')}
${TABS}`);
}
const row8 = {
  item: 'Trade suitors', h: 932,
  question: 'Beyond the suitor clip on a manager’s sheet, where do suitors show up?',
  variants: [
    { name: 'a sheet from a Roster row', what: 'Tap a player on Roster: who would want him, and what they have that you need.', body: suitA() },
    { name: 'the League tab, as a board', what: 'Your players and the teams that need them, drawn in chalk.', body: suitB() },
    { name: 'a trade clip on This Week', what: 'On Tuesdays the best fit shows up as a clip with the calls.', body: suitC() },
  ],
};

// Nov 17 redraw: rows 1-9 are onboarding for any platform; rows 10-13 are the first draw's rows 5-8, unchanged.
const ROWS = [row1, rowPlat, row2, row3, rowSleeper, rowYahoo, row4, rowMenu, rowAccount, row5, row6, row7, row8];
const NOTES = {
  real: 'Real: league and team names, managers, records, logos and headshots (ESPN, Nov 10–11 reads); the Live Activity banners and the 9:40p score in row 7 (the week 10 log); Walker III’s, Allen’s, Hubbard’s and Lawrence’s suitors, gains and trade counts, and every depth rank in row 8 (round 9’s data). Made up (Nov 17 redraw): every Sleeper and Yahoo league, team, record and username (Luis has none), the email, the Sleeper league ID, Yahoo’s page (a blank stand-in), and Apple’s and Google’s buttons (simplified stand-ins; the app uses their official ones). Platform names are plain type on purpose. Made up (first draw): the league ID 1234567 and the cookie values, "League 2", the share sheet’s other targets, the browser and ESPN pages (blank stand-ins), the signal values in row 1 B, notification times, the message to the commissioner, the "FR" icon tile (round 13 picks the icon), and the violet tint on primary buttons. Sunday times are Central, as the app shows them.',
};
module.exports = { ROWS, NOTES, families, acctBtn, acctPair, PLAT, platTile, platTag, coin, check, TEAMS, LEAGUE, SL, YH, SLEEPER_USER, logoStack }; // the rest for round 20
