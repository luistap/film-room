// Round 16 · Matchup detail, market, new sheets (Nov 17). Rows 1–3: the Matchup sheet that opens from
// the Player case's Matchup row (three layouts, then two of its modules drawn three ways). Rows 4–5:
// the market (game line and player props over the week). Rows 6–10: new sheets (our number, chance to
// outscore, injury and practice, the game, role). Drawn with round 12's picks (k14.js, k16.js).
// Data: r16/r16.json (real 2024 nflverse numbers shown as an example, plus week 10 2026 injury rows),
// the round 9 case, and week 10 closing lines from nflverse. Made-up values are listed in NOTES.real.
const K = require('./core');
const R7 = require('./r7');
const R9 = require('./r9');
const R10 = require('./r10');
const X = require('./k14');
const Q = require('./k16');
const { C, logo, glassBg, rPath, rLine, rCircle, strokePaths, arrowHead, markerLoop } = K;
const { T, families, mono, chalkPanel, chalkSvg, chalkAttr, chalkHead, ringImg, pips } = R7;
const { cond, f1 } = R10;
const { GLASS_CARD, toggle, chev } = X;
const { D, sg, dirCol, text, tx, tag, legend, mod, note, sec, sheetHead, flowSheet, flowComp, compHead, face, LOCK } = Q;
const F = require('./c_film');
const R9D = JSON.parse(require('fs').readFileSync(require('path').join(K.S, 'r9/r9.json'), 'utf8'));

const W = D.wr, O = D.other, CV = D.cov, RU = D.rush, ME = D.me;
const CASE = R9.CASE;
const TPG = ME.targets / ME.games; // his targets a game, 2024
const hand = (t, size, col, style = '') => `<div style="position: absolute; font-family: ${T.hand}; font-size: ${size}px; font-weight: 700; line-height: 1.05; color: ${col}; white-space: nowrap; ${style}">${t}</div>`;
const at = (style, inner) => `<div style="position: absolute; ${style}">${inner}</div>`;
const markerSvg = (w, h, d, style) => `<svg aria-hidden="true" width="${w}" height="${h}" style="position: absolute; ${style}; pointer-events: none; overflow: visible; z-index: 6">${F.ink(d)}</svg>`;
const marker = (t, style, size = 18) => `<div style="position: absolute; ${style}; font-family: ${T.marker}; font-size: ${size}px; line-height: 1.05; color: #FFFFFF; white-space: nowrap; z-index: 6">${t}</div>`;
const rgbaOf = (col, a) => (col === C.green ? `rgba(48,209,88,${a})` : col === C.red ? `rgba(255,84,104,${a})` : `rgba(255,255,255,${a * 0.5})`);
const ordinal = (n) => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');

// ---------- the matchup's numbers (2024 example) ----------
const shrJ = W.rel * W.adj, shrM = W.rel * O.adj;
const effJ = (CASE.projA * shrJ) / W.lg, effM = (CASE.projB * shrM) / W.lg, NET = effJ - effM;
const ROUTE_NAME = { 'QUICK OUT': 'Quick out', 'HITCH/CURL': 'Hitch / curl', SLANT: 'Slant', 'IN/DIG': 'In / dig', 'SHALLOW CROSS/DRAG': 'Crosser / drag', 'DEEP OUT': 'Deep out', GO: 'Go', POST: 'Post', CORNER: 'Corner', SCREEN: 'Screen', SWING: 'Swing', WHEEL: 'Wheel' };
const RT = D.routes.map((r) => ({ ...r, name: ROUTE_NAME[r.route], diff: r.ne.ppt - r.lg.ppt })).sort((a, b) => b.mine - a.mine);
const ROUTE_FIT = RT.reduce((s, r) => s + (r.mine / 100) * r.diff, 0) * TPG;
const COV_FIT = ((CV.ne.man - CV.lg.man) / 100) * (ME.MAN_COVERAGE.ppt - ME.ZONE_COVERAGE.ppt) * TPG;
const CELLS = [['deep', 'left'], ['deep', 'middle'], ['deep', 'right'], ['short', 'left'], ['short', 'middle'], ['short', 'right']].map(([d, s]) => {
  const c = D.grid[`${d}_${s}`];
  return { d, s, ...c, diff: c.ne.ppt - c.lg.ppt };
});
const GRID_FIT = CELLS.reduce((s, c) => s + (c.mine / 100) * c.diff, 0) * TPG;
const SHELL = [['COVER_0', 'Cover 0', 'man'], ['COVER_1', 'Cover 1', 'man'], ['2_MAN', '2-Man', 'man'], ['COVER_2', 'Cover 2', 'zone'], ['COVER_3', 'Cover 3', 'zone'], ['COVER_4', 'Cover 4', 'zone'], ['COVER_6', 'Cover 6', 'zone']];
const PRACTICE = { 'Did Not Participate In Practice': 'DNP', 'Limited Participation in Practice': 'Limited', 'Full Participation in Practice': 'Full' };

const sigLine = (s) => {
  const col = Math.abs(s.pts) < 0.05 ? T.muted : dirCol(s.pts, 0.05);
  return `<div style="display: grid; grid-template-columns: 18px minmax(0, 1fr) auto; gap: 3px 8px; align-items: baseline; padding: 11px 14px; border-radius: 14px; ${GLASS_CARD}">
  <span style="font-family: ${T.cond}; font-size: 18px; font-weight: 800; color: ${col}">${Math.abs(s.pts) < 0.05 ? '●' : s.pts > 0 ? '▲' : '▼'}</span>
  <span style="display: flex; flex-direction: column; gap: 3px; min-width: 0">${cond(s.name, 19, { w: 700 })}<span style="font-size: 13.5px; line-height: 1.32; color: ${T.sub}">${s.why}</span>${mono(s.conf, { size: 10 })}</span>
  ${cond(sg(s.pts), 24, { w: 700, color: col })}
</div>`;
};
const MATCHUP_SIG = { name: 'Matchup · context', pts: NET, why: `NE holds WRs ${f1(-W.adj)} under what offenses usually score; Meyers's TEN, ${f1(-O.adj)} under.`, conf: `${W.n} games each · shrunk ×${W.rel.toFixed(2)} · 2024 example` };
const trio = (cells) => `<div style="display: grid; grid-template-columns: repeat(${cells.length}, minmax(0, 1fr)); gap: 8px">${cells.map(([l, v, s, col]) => `<div style="display: flex; flex-direction: column; gap: 3px; min-width: 0">${mono(l, { size: 10 })}${cond(v, 26, { w: 700, color: col || T.ink })}${s ? mono(s, { size: 10, color: T.sub }) : ''}</div>`).join('')}</div>`;

// ---------- 1 · points allowed to WRs: the module that feeds the call ----------
function intervalSvg(m, lo, hi, o = {}) {
  const w = 366, x = (v) => 16 + ((Math.max(-12, Math.min(12, v)) + 12) / 24) * (w - 32);
  const ticks = [-10, -5, 0, 5, 10].map((v) => tx(x(v), 60, v === 0 ? '0' : sg(v, 0), { anchor: 'middle', size: 10.5 })).join('');
  return `<svg role="img" aria-label="Adjusted ${sg(m)}, 95% interval ${sg(lo)} to ${sg(hi)}" width="${w}" height="66" style="display: block; overflow: visible">
  <line x1="${x(-12)}" y1="30" x2="${x(12)}" y2="30" stroke="rgba(255,255,255,0.12)" stroke-width="1"></line>
  <line x1="${x(0)}" y1="8" x2="${x(0)}" y2="46" stroke="${T.ink}" stroke-width="1" stroke-dasharray="3 3" opacity="0.6"></line>
  <rect x="${x(lo).toFixed(1)}" y="24" width="${(x(hi) - x(lo)).toFixed(1)}" height="12" rx="6" fill="rgba(242,242,240,0.16)"></rect>
  <circle cx="${x(m).toFixed(1)}" cy="30" r="6.5" fill="${dirCol(m, 0.5)}" stroke="#0F0F11" stroke-width="2"></circle>
  ${o.shrunk != null ? `<circle cx="${x(o.shrunk).toFixed(1)}" cy="30" r="4" fill="none" stroke="${T.ink}" stroke-width="1.6"></circle>` : ''}
  ${tx(x(lo), 18, sg(lo), { anchor: 'middle', size: 10.5, fill: T.sub })}${tx(x(hi), 18, sg(hi), { anchor: 'middle', size: 10.5, fill: T.sub })}
  ${ticks}
</svg>`;
}
function allowedHero() {
  return `<div style="display: flex; align-items: flex-end; gap: 12px">
  ${cond(sg(W.adj), 58, { color: dirCol(W.adj, 0.5) })}
  <div style="display: flex; flex-direction: column; gap: 4px; padding-bottom: 6px; min-width: 0">${text('WR points a game, against what those offenses usually score', { size: 14, color: T.ink, lh: 1.25 })}${mono(`${W.n} games · 95%: ${sg(W.ci[0])} to ${sg(W.ci[1])}`, { size: 10.5 })}</div>
</div>
${intervalSvg(W.adj, W.ci[0], W.ci[1])}
${trio([['Raw a game', f1(W.raw), `${ordinal(W.rankRaw)} of 32`], ['Adjusted', sg(W.adj), `${ordinal(W.rankAdj)} of 32`, dirCol(W.adj, 0.5)], ['Shrunk', sg(shrJ), `×${W.rel.toFixed(2)} kept`, dirCol(shrJ, 0.5)]])}`;
}
function gameStrip() {
  const g = W.games, n = g.length, w = 366, bw = w / n, mid = 56, max = 30, hm = 46;
  const bars = g.map((r, i) => {
    const d = r.pts - r.exp, hgt = Math.max(2, (Math.min(Math.abs(d), max) / max) * hm), x = i * bw + 3;
    return `<rect x="${x.toFixed(1)}" y="${(d > 0 ? mid - hgt : mid).toFixed(1)}" width="${(bw - 6).toFixed(1)}" height="${hgt.toFixed(1)}" rx="1.5" fill="${dirCol(d, 2)}" opacity="${Math.abs(d) < 2 ? 0.5 : 0.9}"></rect>
    ${tx(x + (bw - 6) / 2, i % 2 ? 132 : 119, r.opp, { anchor: 'middle', size: 10, fill: T.muted })}`;
  }).join('');
  return `<div style="display: flex; flex-direction: column; gap: 6px">${sec('Game by game', 'vs that offense’s usual')}
<svg role="img" aria-label="WR points each game minus that offense's usual" width="${w}" height="138" style="display: block; overflow: visible">
  <line x1="0" y1="${mid}" x2="${w}" y2="${mid}" stroke="rgba(255,255,255,0.25)"></line>
  ${tx(0, 9, '+30', { size: 10 })}${tx(w, 108, '−30', { size: 10, anchor: 'end' })}
  ${bars}
</svg>${text('Up: gave up more than that offense usually scores. Swings of 20+ either way are common.', { size: 13 })}</div>`;
}
const allowedMod = (o = {}) => mod({
  title: 'Points allowed to WRs', tag: 'ctx', tagText: 'Context, not in the call', body: allowedHero() + (o.strip === false ? '' : gameStrip()),
  evidence: `Our backtest: beyond ESPN, points allowed is worth about 0 for WRs (a little for TEs and RBs), and on RB/WR/TE close calls it won 50.4% of 2,545 disagreements, 2022–24: no gain. Only ${Math.round(W.rel * 100)}% of a defense’s WR split carries from odd weeks to even (${D.relN} team-seasons, 2018–24), hence the shrink.`,
  source: 'nflverse weekly stats · free, in season, the next day',
});

// ---------- 2 · coverage ----------
function coverageBody() {
  const bar = (label, man, sub) => `<div style="display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 8px; align-items: center">${mono(label, { size: 10.5, color: sub ? T.muted : T.ink })}
  <div style="position: relative; height: 26px; border-radius: 6px; overflow: hidden; background: rgba(255,255,255,0.07); display: flex">
    <div style="width: ${man}%; background: rgba(242,242,240,${sub ? 0.32 : 0.62}); display: flex; align-items: center; padding-left: 8px; box-sizing: border-box">${cond(`Man ${Math.round(man)}%`, 16, { w: 700, color: '#0A0A0B' })}</div>
    <div style="flex: 1; display: flex; align-items: center; justify-content: flex-end; padding-right: 8px">${cond(`Zone ${100 - Math.round(man)}%`, 16, { w: 700, color: T.sub })}</div>
  </div></div>`;
  const max = 50;
  const shells = SHELL.map(([k, l, kind]) => {
    const ne = CV.ne.shell[k], lg = CV.lg.shell[k];
    return `<div style="display: grid; grid-template-columns: 66px 34px minmax(0, 1fr) 72px; gap: 6px; align-items: center; height: 22px">
    ${cond(l, 16, { w: 700 })}${mono(kind, { size: 9.5 })}
    <div style="position: relative; height: 12px"><div style="position: absolute; left: 0; top: 0; height: 12px; width: ${(ne / max) * 100}%; border-radius: 3px; background: rgba(242,242,240,0.7)"></div><div style="position: absolute; top: -3px; height: 18px; width: 2px; left: ${(lg / max) * 100}%; background: ${T.muted}"></div></div>
    <span style="text-align: right">${cond(`${ne.toFixed(0)}%`, 16, { w: 700 })}${mono(` lg ${lg.toFixed(0)}`, { size: 10 })}</span>
  </div>`;
  }).join('');
  const row = (l, s, lg) => `<div style="display: grid; grid-template-columns: 74px minmax(0, 1fr) minmax(0, 1fr); gap: 8px; align-items: center; padding: 6px 0; border-top: 1px solid ${T.line}">${cond(l, 17, { w: 700 })}<span style="display: flex; flex-direction: column">${cond(`${s.share.toFixed(0)}%`, 20, { w: 700 })}${mono('of targets', { size: 9.5 })}</span><span style="display: flex; flex-direction: column">${cond(`${s.ppt.toFixed(2)} a tgt`, 20, { w: 700 })}${mono(`${s.n} tgts · lg ${lg.toFixed(2)}`, { size: 9.5 })}</span></div>`;
  return `${bar('New England', CV.ne.man)}${bar('League', CV.lg.man, true)}
<div style="display: flex; flex-direction: column; gap: 2px">${sec('Shells, share of dropbacks', '| = league')}${shells}</div>
<div style="display: flex; flex-direction: column">${sec('Jameson, 2024', 'on the field · PPR a target')}${row('vs man', ME.MAN_COVERAGE, CV.lg.MAN_COVERAGE.ppt)}${row('vs zone', ME.ZONE_COVERAGE, CV.lg.ZONE_COVERAGE.ppt)}</div>
<div style="display: flex; gap: 10px; align-items: baseline; padding: 10px 12px; border-radius: 10px; background: rgba(255,255,255,0.05)">${cond('Fit', 18, { w: 800 })}${text(`More man than most, and he has done more against man: <b style="color: ${T.ink}">${sg(COV_FIT)}</b> a game before shrinking, about 0 after.`, { size: 13.5 })}</div>`;
}
const coverageMod = () => mod({
  title: 'Coverage', tag: 'ctx', tagText: 'Context · tested', body: coverageBody(),
  evidence: 'Tested Nov 17 (2018–24): a defense’s man rate carries over half to half (r 0.76), and receivers have a modest man/zone lean (0.32), but fitting one to the other didn’t beat ESPN. WRs against man-heavy defenses won 49.7% of 3,512 close-call disagreements. Context, not in the call.',
  source: 'nflverse participation · free only after the season · live: paid (PFF, Fantasy Points Data)',
});

// ---------- 3 · routes ----------
function diffBar(d, w = 60) {
  const c = w / 2, len = (Math.max(-1, Math.min(1, d)) * (w / 2 - 2));
  return `<svg width="${w}" height="14" aria-hidden="true" style="display: block; flex-shrink: 0"><line x1="${c}" y1="0" x2="${c}" y2="14" stroke="rgba(255,255,255,0.3)"></line><rect x="${(len < 0 ? c + len : c).toFixed(1)}" y="3" width="${Math.abs(len).toFixed(1)}" height="8" rx="2" fill="${dirCol(d, 0.1)}"></rect></svg>`;
}
function routesTable(o = {}) {
  const rows = RT.filter((r) => !o.top || r.mine >= 3).map((r) => {
    const thin = r.ne.n < 15;
    return `<div style="display: grid; grid-template-columns: 104px 78px minmax(0, 1fr) 30px; gap: 6px; align-items: center; height: 27px; border-top: 1px solid ${T.line}; ${thin ? 'opacity: 0.5' : ''}">
    ${cond(r.name, 16, { w: 700 })}
    <span style="display: flex; align-items: center; gap: 5px"><span style="width: 34px; height: 8px; border-radius: 2px; background: rgba(255,255,255,0.08); position: relative; overflow: hidden; flex-shrink: 0"><span style="position: absolute; left: 0; top: 0; bottom: 0; width: ${Math.min(100, (r.mine / 20) * 100)}%; background: ${T.ink}"></span></span>${cond(`${r.mine.toFixed(0)}%`, 16, { w: 700 })}</span>
    <span style="display: flex; align-items: center; gap: 6px">${diffBar(r.diff)}${cond(sg(r.diff, 2), 16, { w: 700, color: dirCol(r.diff, 0.1) })}</span>
    ${mono(String(r.ne.n), { size: 10, style: 'text-align: right' })}
  </div>`;
  }).join('');
  return `<div style="display: flex; flex-direction: column">
  <div style="display: grid; grid-template-columns: 104px 78px minmax(0, 1fr) 30px; gap: 6px; height: 18px">${mono('Route', { size: 9.5 })}${mono('His tgts', { size: 9.5 })}${mono('NE vs lg / tgt', { size: 9.5 })}${mono('n', { size: 9.5, style: 'text-align: right' })}</div>
  ${rows}
</div>
<div style="display: flex; gap: 10px; align-items: baseline; padding: 10px 12px; border-radius: 10px; background: rgba(255,255,255,0.05)">${cond('Fit', 18, { w: 800 })}${text(`Weighted by his routes: <b style="color: ${T.ink}">${sg(ROUTE_FIT)}</b> a game before shrinking. Faded rows: under 15 targets.`, { size: 13.5 })}</div>`;
}
const routesMod = (o = {}) => mod({
  title: 'Routes', tag: 'ctx', tagText: 'Context · tested', sub: 'His share of targets by route, and what New England gave up per WR target on it, against the league.', body: o.body || routesTable(o),
  evidence: `What a defense gives up on a route type doesn’t carry from weeks 1–9 to 10–18 (r 0.02 over 1,216 defense-season-routes, 2018–21). New England saw only 3–44 WR targets per route, so one long catch swings a row. Tested Nov 17: route fit didn’t beat ESPN. Context, not in the call.`,
  source: 'nflverse participation (the targeted route) · free only after the season · live: paid',
});

// ---------- 4 · where the ball goes (decided Nov 9: left/middle/right × short/deep) ----------
function gridBody() {
  const cell = (c) => {
    const col = dirCol(c.diff, 0.1);
    return `<div style="position: relative; border-radius: 10px; padding: 8px 9px; min-height: 84px; box-sizing: border-box; background: ${Math.abs(c.diff) < 0.1 ? 'rgba(255,255,255,0.04)' : rgbaOf(col, 0.12)}; box-shadow: inset 0 0 0 1px ${Math.abs(c.diff) < 0.1 ? 'rgba(255,255,255,0.08)' : rgbaOf(col, 0.4)}; display: flex; flex-direction: column; gap: 2px">
    ${mono(c.s, { size: 9.5 })}
    ${cond(sg(c.diff, 2), 24, { w: 800, color: col })}
    ${mono(`n ${c.ne.n}`, { size: 9.5 })}
    <span style="position: absolute; right: 8px; bottom: 8px; display: flex; flex-direction: column; align-items: flex-end">${cond(`${c.mine.toFixed(0)}%`, 17, { w: 700 })}${mono('his', { size: 9 })}</span>
  </div>`;
  };
  const rowLabel = (t) => `<div style="writing-mode: vertical-rl; transform: rotate(180deg); text-align: center">${mono(t, { size: 10, color: T.sub, w: 700 })}</div>`;
  return `<div style="display: grid; grid-template-columns: 18px repeat(3, minmax(0, 1fr)); gap: 6px">
  ${rowLabel('Deep 15+')}${CELLS.slice(0, 3).map(cell).join('')}
  ${rowLabel('Short')}${CELLS.slice(3).map(cell).join('')}
</div>
<div style="height: 2px; margin: -4px 0 0 24px; background: repeating-linear-gradient(90deg, ${T.ink} 0 8px, transparent 8px 13px); opacity: 0.6"></div>
${mono('Line of scrimmage', { size: 9.5, style: 'margin-left: 24px' })}
${text('Big number: what New England gave up per WR target there, against the league. Corner: his share of targets.', { size: 13 })}`;
}
const gridMod = () => mod({
  title: 'Where the ball goes', tag: 'ctx', body: gridBody(),
  evidence: `Tested Nov 17: a defense’s allowance by cell doesn’t carry over half to half (r 0.02); location fit didn’t beat ESPN for WRs, and for RBs it lost (46.3%). Same small samples: ${Math.min(...CELLS.map((c) => c.ne.n))}–${Math.max(...CELLS.map((c) => c.ne.n))} WR targets a cell. Weighted by where his targets go, it nets ${sg(GRID_FIT)} a game.`,
  source: 'nflverse play-by-play (pass location, air yards) · free, in season, the next day',
});

// ---------- 5 · pass rush, 6 · absences, 7 · slot (locked) ----------
function rushBody() {
  const row = (l, v, lg, rank, note) => `<div style="display: grid; grid-template-columns: minmax(0, 1fr) 70px 88px; gap: 8px; align-items: baseline; padding: 7px 0; border-top: 1px solid ${T.line}">
  <span style="display: flex; flex-direction: column; gap: 1px">${cond(l, 17, { w: 700 })}${mono(note, { size: 9.5 })}</span>${cond(v, 22, { w: 700, style: 'text-align: right' })}<span style="display: flex; flex-direction: column; align-items: flex-end">${mono(`lg ${lg}`, { size: 10, color: T.sub })}${mono(rank, { size: 10 })}</span></div>`;
  return `<div>${row('Pressure', `${RU.pressure.ne.toFixed(0)}%`, `${RU.pressure.lg.toFixed(0)}%`, `${ordinal(RU.pressure.rank)} of 32`, 'of dropbacks')}${row('Blitz, 5+ rushers', `${RU.blitz.ne.toFixed(0)}%`, `${RU.blitz.lg.toFixed(0)}%`, `${ordinal(RU.blitz.rank)} of 32`, 'of dropbacks')}${row('Time to throw', RU.ttt.ne.toFixed(2), RU.ttt.lg.toFixed(2), `${ordinal(RU.ttt.rank)} quickest`, 'seconds, average')}</div>`;
}
const rushMod = () => mod({
  title: 'Pass rush', tag: 'ctx', body: rushBody(),
  evidence: 'Pressure adds about nothing beyond the betting line for receivers (partial r −0.01; GWTTKB). It matters more for a D/ST call.',
  source: 'Pressure, time to throw: participation, after the season · blitz: FTN charting, in season (2-day lag)',
});
function absBody() {
  const st = (r) => (r.report_status ? `<span style="display: inline-flex; align-items: center; height: 22px; padding: 0 8px; border-radius: 4px; background: rgba(255,159,10,0.14); box-shadow: inset 3px 0 0 ${C.orange}; color: ${C.orange}; font-family: ${T.cond}; font-size: 15px; font-weight: 700; text-transform: uppercase">${r.report_status}</span>` : mono('no status', { size: 10 }));
  const rows = [...D.neDb].sort((a, b) => (b.report_status ? 1 : 0) - (a.report_status ? 1 : 0)).map((r) => `<div style="display: grid; grid-template-columns: 32px minmax(0, 1fr) auto; gap: 8px; align-items: center; padding: 7px 0; border-top: 1px solid ${T.line}">
    <span style="height: 22px; border-radius: 4px; background: rgba(255,255,255,0.08); display: flex; align-items: center; justify-content: center; font-family: ${T.cond}; font-size: 15px; font-weight: 700">${r.position}</span>
    <span style="display: flex; flex-direction: column; gap: 1px; min-width: 0">${cond(r.full_name, 18, { w: 700 })}${mono(`${PRACTICE[r.practice_status] || '—'} · ${(r.practice_primary_injury || '').toLowerCase()}`, { size: 10 })}</span>
    ${st(r)}
  </div>`).join('');
  return `<div>${rows}</div>${text('Inactives come out at 7:00a, 90 minutes before kickoff. Film Room rechecks then.', { size: 13.5 })}`;
}
const absMod = () => mod({
  title: 'Who’s out for New England', tag: 'ctx', body: absBody(),
  evidence: 'Not tested yet (next on the list). Reported: WRs score 1.74 PPR a target, 1.45 against top-25 corners (PFF).',
  source: 'nflverse injury report · week 10, 2026 (real) · inactives: weekly rosters, 90 min before kickoff',
});
const slotMod = () => mod({
  title: 'Slot or outside', tag: 'paid',
  body: `<div style="display: flex; gap: 12px; align-items: center; padding: 12px; border-radius: 10px; background: repeating-linear-gradient(135deg, rgba(255,255,255,0.04) 0 8px, transparent 8px 16px); box-shadow: inset 0 0 0 1px rgba(255,255,255,0.1)">
    <span style="width: 40px; height: 40px; border-radius: 20px; background: rgba(255,255,255,0.08); display: flex; align-items: center; justify-content: center; color: ${T.sub}; flex-shrink: 0">${LOCK(18)}</span>
    ${text('Where he lines up, and what New England allows to the slot and outside. No free source records alignment, so Film Room shows nothing rather than guess.', { size: 13.5 })}
  </div>`,
  source: 'Would need a paid charting source: PFF or Fantasy Points Data (about $200 a season)',
});

// ---------- the sheet's top ----------
const mHead = (title = 'Jameson vs New England') => sheetHead({ back: 'Case', eyebrow: 'Matchup · clip 03 · WR', title, sub: 'Sun 8:30a CT, Munich · New England’s pass defense against wide receivers' });
const EXAMPLE = note('2024 data, shown as an example: New England’s 2024 defense and Jameson’s 2024 targets (nflverse). The live sheet would use this season’s games. Only “Who’s out” is week 10, 2026.');
const RULE_NOTE = note('Under the Nov 17 candidate rule, WR calls use only the three-app average. If that holds, points allowed becomes Context too, and this whole sheet explains rather than decides.');
const sources = () => mono('Sources: nflverse play-by-play, participation (FTN/NGS charting), weekly stats and injuries. FTN data via nflverse.', { size: 9.5, style: 'line-height: 1.5; white-space: normal' });

// A · the scouting card: the defense's file, module by module, strongest evidence first
function sheetA() {
  return flowSheet(`${mHead()}
${EXAMPLE}
${legend()}
${sigLine(MATCHUP_SIG)}
${allowedMod()}
${coverageMod()}
${routesMod()}
${gridMod()}
${rushMod()}
${absMod()}
${slotMod()}
${RULE_NOTE}
${sources()}`, { title: 'Matchup' });
}

// B · the fit: his 2024 targets drawn on the field over New England's soft and hard spots
function rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
function fitField(o = {}) {
  const w = 394, h = 360, L = 34, R = 380, topY = 52, losY = 300, mid = 176, cw = (R - L) / 3;
  const zone = (c, i) => {
    const col = i % 3, row = i < 3 ? 0 : 1;
    const x0 = L + col * cw, y0 = row ? mid : topY, y1 = row ? losY : mid;
    const tint = Math.abs(c.diff) < 0.1 ? '' : `<rect x="${x0 + 2}" y="${y0 + 2}" width="${cw - 4}" height="${y1 - y0 - 4}" fill="${c.diff > 0 ? 'rgba(48,209,88,0.10)' : 'rgba(255,84,104,0.10)'}"></rect>`;
    const r = rng(17 + i * 7);
    const dots = Array.from({ length: c.mineN }, () => `<circle cx="${(x0 + 12 + r() * (cw - 24)).toFixed(1)}" cy="${(y0 + 40 + r() * (y1 - y0 - 52)).toFixed(1)}" r="3.1" fill="${T.chalk}" ${chalkAttr(0.85)}></circle>`).join('');
    return tint + dots;
  };
  const lines = [
    ...rLine(L, losY, R, losY, { seed: 3, roughness: 0.7 }), ...rLine(L, mid, R, mid, { seed: 4, roughness: 0.9 }),
    ...rLine(L + cw, topY, L + cw, losY, { seed: 5, roughness: 0.9 }), ...rLine(L + 2 * cw, topY, L + 2 * cw, losY, { seed: 6, roughness: 0.9 }),
  ];
  const labels = CELLS.map((c, i) => {
    const col = i % 3, row = i < 3 ? 0 : 1;
    const x0 = L + col * cw, y0 = row ? mid : topY;
    const cc = dirCol(c.diff, 0.1) === T.sub ? T.chalk : dirCol(c.diff, 0.1);
    return hand(`${sg(c.diff, 2).replace('0.', '.')}`, 24, cc, `left: ${x0 + 8}px; top: ${y0 + 4}px`) + hand(`${c.mineN}`, 17, T.chalkMuted, `left: ${x0 + cw - 30}px; top: ${y0 + 8}px; text-align: right; width: 22px`);
  }).join('');
  const qb = strokePaths(rCircle(L + 1.5 * cw, losY + 30, 32, { seed: 9 }), T.chalk, 2, chalkAttr(0.8));
  const arrow = strokePaths(rPath(`M288 334 Q250 330 236 ${mid + 72}`, { seed: 8 }).concat([arrowHead(235, mid + 68, -1.9, 9)]), T.chalk, 2, chalkAttr(0.9));
  const inner = `${chalkSvg(w, h, `<rect x="${L}" y="${topY}" width="${R - L}" height="${losY - topY}" fill="none"></rect>${CELLS.map(zone).join('')}${strokePaths(lines, T.chalk, 1.6, chalkAttr(0.5))}${qb}${arrow}`)}
<div style="position: absolute; left: 14px; top: 10px">${chalkHead('Where his targets go', { w: 200, size: 24 })}</div>
${hand('deep', 18, T.chalkMuted, `left: 2px; top: ${(topY + mid) / 2 - 10}px; transform: rotate(-90deg)`)}${hand('short', 18, T.chalkMuted, `left: -2px; top: ${(mid + losY) / 2 - 10}px; transform: rotate(-90deg)`)}
${labels}
${hand('QB', 16, T.chalkMuted, `left: ${L + 1.5 * cw - 10}px; top: ${losY + 21}px`)}
${hand('he lives here,<br>NE is soft here', 19, T.chalk, `left: 290px; top: ${losY + 8}px; line-height: 1`)}
${hand('● one 2024 target', 15, T.chalkMuted, `left: ${L}px; top: ${losY + 12}px`)}
${hand('corner: how many', 15, T.chalkMuted, `left: ${L}px; top: ${losY + 30}px`)}`;
  return `<div style="position: relative; height: ${h}px">${chalkPanel('left: 0; top: 0', w, h, inner, { yard: false })}</div>`;
}
function fitTape() {
  const rows = [
    ['Man coverage', `${ME.MAN_COVERAGE.ppt.toFixed(2)}`, 'per tgt vs man', `${Math.round(CV.ne.man)}%`, `man · lg ${Math.round(CV.lg.man)}%`, COV_FIT],
    ...['short_middle', 'deep_middle', 'deep_right'].map((k) => { const c = CELLS.find((x) => `${x.d}_${x.s}` === k); return [`${c.d === 'deep' ? 'Deep' : 'Short'} ${c.s}`, `${c.mine.toFixed(0)}%`, 'of his tgts', sg(c.diff, 2), `/ tgt vs lg · n ${c.ne.n}`, (c.mine / 100) * c.diff * TPG]; }),
    ...['HITCH/CURL', 'GO', 'POST', 'CORNER'].map((k) => { const r = RT.find((x) => x.route === k); return [r.name, `${r.mine.toFixed(0)}%`, 'of his tgts', sg(r.diff, 2), `/ tgt vs lg · n ${r.ne.n}`, (r.mine / 100) * r.diff * TPG]; }),
  ];
  const html = rows.map(([l, a, as, b, bs, fit]) => {
    const col = dirCol(fit, 0.04), len = Math.min(1, Math.abs(fit) / 0.4) * 150;
    return `<div style="position: relative; display: grid; grid-template-columns: minmax(0, 1fr) 112px minmax(0, 1fr); align-items: center; height: 50px">
    <span style="text-align: right; padding-right: 6px; display: flex; flex-direction: column; align-items: flex-end">${cond(a, 24, { w: 700 })}${mono(as, { size: 9.5 })}</span>
    <span style="text-align: center; font-family: ${T.mono}; font-size: 11.5px; font-weight: 700; letter-spacing: 0.8px; color: ${T.sub}; text-transform: uppercase; white-space: normal; line-height: 1.2">${l}</span>
    <span style="padding-left: 6px; display: flex; flex-direction: column">${cond(b, 24, { w: 700, color: T.sub })}${mono(bs, { size: 9.5 })}</span>
    <span style="position: absolute; left: 0; right: 0; bottom: 0; height: 2px; background: rgba(255,255,255,0.05)"></span>
    ${len > 2 ? `<span style="position: absolute; bottom: 0; height: 2px; ${fit > 0 ? 'right: 50%' : 'left: 50%'}; width: ${len.toFixed(0)}px; background: ${col}"></span>` : ''}
  </div>`;
  }).join('');
  return `<div style="display: flex; flex-direction: column">
  <div style="display: flex; justify-content: space-between; align-items: end; height: 22px; margin-bottom: 4px">${mono('Jameson', { color: T.ink, w: 700 })}${mono('The fit', { size: 11 })}${mono('New England', { color: T.sub, w: 700 })}</div>
  ${html}
  ${text('The bar leans left when the fit helps him, right when it hurts; length is points a game before shrinking.', { size: 13 })}
</div>`;
}
function fitSum() {
  const row = (l, v, k) => `<div style="display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: 10px; align-items: center; padding: 8px 0; border-top: 1px solid ${T.line}">${cond(l, 18, { w: 700 })}${tag(k)}${cond(sg(v), 22, { w: 700, color: dirCol(v, 0.05) })}</div>`;
  return mod({
    title: 'The fit, added up', tag: 'ctx', tagText: 'Context · tested', sub: 'Points a game for Jameson, before shrinking. The three overlap: they are the same 91 targets cut three ways.',
    body: `<div>${row('Routes', ROUTE_FIT, 'ctx')}${row('Field', GRID_FIT, 'ctx')}${row('Coverage', COV_FIT, 'ctx')}</div>`,
    evidence: 'Tested Nov 17 on 2018–2024: none of the three beat ESPN on close calls, and points allowed didn’t either. So nothing here moves the call; it explains the game.',
  });
}
const collapsed = (rows) => `<div style="border-radius: 16px; ${GLASS_CARD}; padding: 2px 14px">${rows.map(([t, k, r], i) => `<div style="display: grid; grid-template-columns: minmax(0, 1fr) auto 10px; gap: 10px; align-items: center; padding: 11px 0; ${i ? `border-top: 1px solid ${T.line}` : ''}"><span style="display: flex; flex-direction: column; gap: 2px; min-width: 0">${cond(t, 18, { w: 700 })}<span style="font-size: 13px; color: ${T.sub}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${r}</span></span>${tag(k)}${X.chev}</div>`).join('')}</div>`;
function sheetB() {
  return flowSheet(`${mHead('Jameson’s fit')}
${EXAMPLE}
${sigLine(MATCHUP_SIG)}
${fitField()}
${fitTape()}
${fitSum()}
${collapsed([['Points allowed to WRs', 'in', `${sg(W.adj)} a game vs usual · ${W.n} games`], ['Pass rush', 'ctx', `Pressure ${Math.round(RU.pressure.ne)}% (${ordinal(RU.pressure.rank)}) · blitz ${ordinal(RU.blitz.rank)}`], ['Who’s out', 'ctx', 'CB Carlton Davis III out · 3 more listed'], ['Slot or outside', 'paid', 'Needs a paid charting source']])}
${RULE_NOTE}
${sources()}`, { title: 'Matchup fit' });
}

// C · summary first, details behind tabs (two screens: the summary, then the Routes tab)
function fixedSheet(content, o = {}) {
  const top = o.top || 186;
  return Q.scrollSheet(932 - top, content, o).body;
}
const tabs = (sel) => `<div role="tablist" style="display: flex; gap: 6px; overflow: hidden; margin: 0 -18px; padding: 0 18px">${['Summary', 'Allowed', 'Coverage', 'Routes', 'Field', 'Rush', 'Out'].map((t, i) => `<button role="tab" aria-selected="${t === sel}" style="height: 34px; padding: 0 13px; border-radius: 17px; flex-shrink: 0; ${t === sel ? `${glassBg('rgba(255,255,255,0.16)')}; color: ${T.ink}; font-weight: 650` : `background: rgba(255,255,255,0.05); color: ${T.sub}; font-weight: 500`}; font-size: 14.5px">${t}</button>`).join('')}</div>`;
function summaryRows() {
  const rows = [
    ['in', 'Points allowed to WRs', `${sg(W.adj)} a game against usual, ${W.n} games`, sg((CASE.projA * W.adj) / W.lg), 'Allowed'],
    ['test', 'Coverage', `Man ${Math.round(CV.ne.man)}% (lg ${Math.round(CV.lg.man)}%); he’s better vs man`, sg(COV_FIT), 'Coverage'],
    ['test', 'Routes', 'His hitch, quick out and dig vs NE', sg(ROUTE_FIT), 'Routes'],
    ['ctx', 'Where the ball goes', 'Short middle soft (+0.25 a target)', sg(GRID_FIT), 'Field'],
    ['ctx', 'Pass rush', `Pressure ${Math.round(RU.pressure.ne)}%, ${ordinal(RU.pressure.rank)}; blitz ${ordinal(RU.blitz.rank)}`, '', 'Rush'],
    ['ctx', 'Who’s out', 'CB Carlton Davis III out', '', 'Out'],
    ['paid', 'Slot or outside', 'Needs a paid charting source', '', ''],
  ];
  return `<div style="border-radius: 16px; ${GLASS_CARD}; padding: 2px 14px">${rows.map(([k, t, r, v], i) => `<div style="display: grid; grid-template-columns: 16px minmax(0, 1fr) auto 10px; gap: 10px; align-items: center; padding: 10px 0; ${i ? `border-top: 1px solid ${T.line}` : ''}; ${k === 'paid' ? 'opacity: 0.7' : ''}">
    <span style="font-family: ${T.mono}; font-size: 13px; color: ${k === 'in' ? T.ink : T.sub}; display: flex">${k === 'paid' ? LOCK(13) : Q.TAGS[k].g}</span>
    <span style="display: flex; flex-direction: column; gap: 2px; min-width: 0">${cond(t, 18, { w: 700 })}<span style="font-size: 13px; color: ${T.sub}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${r}</span></span>
    ${v ? cond(v, 20, { w: 700, color: k === 'in' ? dirCol(parseFloat(v.replace('−', '-')), 0.05) : T.sub }) : '<span></span>'}${k === 'paid' ? '<span></span>' : X.chev}
  </div>`).join('')}</div>`;
}
function quadrant(o = {}) {
  const w = o.w || 366, h = o.h || 300, x0 = 36, x1 = w - 10, y0 = 18, y1 = h - 34;
  const X_ = (v) => x0 + (Math.min(v, 22) / 22) * (x1 - x0), Y_ = (v) => y0 + ((1 - Math.max(-1, Math.min(1, v))) / 2) * (y1 - y0);
  const OFF = { 'QUICK OUT': [8, 4], 'HITCH/CURL': [-8, -10, 'end'], SLANT: [8, 4], 'IN/DIG': [8, 14], 'SHALLOW CROSS/DRAG': [-8, -8, 'end'], 'DEEP OUT': [-9, 4, 'end'], GO: [9, 4], POST: [8, 4], CORNER: [8, 14], SCREEN: [8, -6], SWING: [8, 4], WHEEL: [8, -2] };
  const SHORT = { 'QUICK OUT': 'quick out', 'HITCH/CURL': 'hitch/curl', SLANT: 'slant', 'IN/DIG': 'dig', 'SHALLOW CROSS/DRAG': 'drag', 'DEEP OUT': 'deep out', GO: 'go', POST: 'post', CORNER: 'corner', SCREEN: 'screen', SWING: 'swing', WHEEL: 'wheel' };
  const dots = RT.map((r) => {
    const cx = X_(r.mine), cy = Y_(r.diff), rad = 3 + Math.sqrt(r.ne.n) / 1.6, col = dirCol(r.diff, 0.1);
    const [dx, dy, an] = OFF[r.route];
    return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${rad.toFixed(1)}" fill="${col === T.sub ? 'rgba(242,242,240,0.35)' : rgbaOf(col, 0.45)}" stroke="${col === T.sub ? T.ink : col}" stroke-width="1.4"></circle>${tx(cx + dx, cy + dy, SHORT[r.route] + (r.diff < -1 ? ' ↓' : ''), { anchor: an || 'start', size: 10.5, fill: T.ink })}`;
  }).join('');
  return `<svg role="img" aria-label="Routes: his share of targets against what New England gave up" width="${w}" height="${h}" style="display: block; overflow: visible">
  <rect x="${X_(10)}" y="${y0}" width="${x1 - X_(10)}" height="${Y_(0) - y0}" fill="rgba(48,209,88,0.07)"></rect>
  <rect x="${X_(10)}" y="${Y_(0)}" width="${x1 - X_(10)}" height="${y1 - Y_(0)}" fill="rgba(255,84,104,0.07)"></rect>
  <line x1="${x0}" y1="${Y_(0)}" x2="${x1}" y2="${Y_(0)}" stroke="rgba(255,255,255,0.35)"></line>
  <line x1="${X_(10)}" y1="${y0}" x2="${X_(10)}" y2="${y1}" stroke="rgba(255,255,255,0.18)" stroke-dasharray="3 3"></line>
  <line x1="${x0}" y1="${y1}" x2="${x1}" y2="${y1}" stroke="rgba(255,255,255,0.18)"></line>
  ${[0, 5, 10, 15, 20].map((v) => tx(X_(v), y1 + 16, `${v}%`, { anchor: 'middle', size: 10 })).join('')}
  ${[1, 0.5, 0, -0.5, -1].map((v) => tx(x0 - 6, Y_(v) + 4, v === 0 ? '0' : sg(v), { anchor: 'end', size: 10 })).join('')}
  ${tx(x1, y1 + 30, 'his share of targets →', { anchor: 'end', size: 10, fill: T.sub })}
  ${tx(x1 - 4, y0 + 14, 'he runs it, NE gives it up', { anchor: 'end', size: 10.5, fill: C.green })}
  ${tx(x1 - 4, y1 - 8, 'he runs it, NE takes it away', { anchor: 'end', size: 10.5, fill: C.red })}
  ${dots}
</svg>`;
}
function sheetC() {
  const s1 = fixedSheet(`${mHead()}
${tabs('Summary')}
${sigLine(MATCHUP_SIG)}
${summaryRows()}
${text('Right: points a game for Jameson, before shrinking. Only the first feeds the call.', { size: 13 })}`, { title: 'Matchup summary' });
  const s2 = fixedSheet(`${mHead()}
${tabs('Routes')}
${mod({ title: 'Routes', tag: 'ctx', tagText: 'Context · tested', body: `${quadrant()}${text('Dot size: how many WR targets NE saw on that route (more is surer). Wheel is off the chart (−2.25, 3 targets).', { size: 13 })}`, evidence: `Weighted by his routes: ${sg(ROUTE_FIT)} a game before shrinking, about 0 after. Tested Nov 17: route fit didn’t beat ESPN, so it doesn’t move the call.` })}
`, { title: 'Matchup routes' });
  const cap = (t, y) => `<div style="position: absolute; left: 0; right: 0; top: ${y}px; height: 44px; display: flex; align-items: center; padding-left: 18px; background: ${T.bg}; z-index: 30">${mono(t, { color: T.ink, w: 700, size: 11 })}</div>`;
  const H = 44 + 932 + 44 + 932;
  return { h: H, body: `<div style="width: 430px; height: ${H}px; position: relative; overflow: hidden; background: ${T.bg}; font-family: ${X.FONT}">${cap('Screen 1 · the summary (opens here)', 0)}<div style="position: absolute; left: 0; top: 44px">${s1}</div>${cap('Screen 2 · tap Routes', 976)}<div style="position: absolute; left: 0; top: ${976 + 44}px">${s2}</div></div>` };
}

const row1 = {
  item: 'Matchup sheet · the layout',
  question: 'Tapping Matchup on the Player case opens this. Which layout reads best?',
  variants: [
    { name: 'the scouting card', what: 'The defense’s file, one module at a time, each tagged: in the call, being tested, or context.', ...sheetA() },
    { name: 'the fit', what: 'His 2024 targets drawn on the field over New England’s soft and hard spots, then a fit tape.', ...sheetB() },
    { name: 'summary, then tabs', what: 'One screen of one-line reads; each opens its own tab (Routes shown).', ...sheetC() },
  ],
};

// ---------- 2 · Routes drawn three ways ----------
function routeTree() {
  // one receiver, stems shared and drawn thin; each route's break is thick (his share) and colored (NE vs league)
  const w = 394, h = 440, rx = 200, ry = 384, los = ry + 6;
  const P = {
    GO: [200, [[rx, 200], [rx, 52]]], POST: [200, [[rx, 200], [104, 96]]], CORNER: [200, [[rx, 200], [306, 104]]],
    'DEEP OUT': [232, [[rx, 232], [352, 232]]], 'IN/DIG': [256, [[rx, 256], [56, 256]]], 'HITCH/CURL': [300, [[rx, 300], [182, 320]]],
    'QUICK OUT': [342, [[rx, 342], [330, 342]]], SLANT: [352, [[rx, 352], [124, 292]]], 'SHALLOW CROSS/DRAG': [370, [[rx, 370], [40, 352]]],
    SCREEN: [ry, [[rx, ry], [256, 408]]],
  };
  const LBL = { GO: [212, 46, 'go'], POST: [22, 104, 'post'], CORNER: [292, 66, 'corner'], 'DEEP OUT': [292, 196, 'deep out'], 'IN/DIG': [40, 214, 'dig'],
    'HITCH/CURL': [212, 280, 'hitch'], 'QUICK OUT': [296, 298, 'quick out'], SLANT: [40, 296, 'slant'], 'SHALLOW CROSS/DRAG': [22, 376, 'drag'], SCREEN: [266, 392, 'screen'] };
  const stem = strokePaths(rLine(rx, ry, rx, 200, { seed: 30, roughness: 0.5 }), T.chalk, 1.4, chalkAttr(0.55));
  let paths = stem, labels = '';
  RT.filter((r) => P[r.route]).forEach((r, i) => {
    const pts = P[r.route][1], col = r.ne.n >= 15 ? dirCol(r.diff, 0.15) : T.chalk;
    const c = col === T.sub ? T.chalk : col, sw = 1.6 + (r.mine / 20) * 7;
    const [[bx, by], [ax, ay]] = pts;
    paths += strokePaths(rLine(bx, by, ax, ay, { seed: 20 + i, roughness: 0.6 }).concat([arrowHead(ax, ay, Math.atan2(ay - by, ax - bx), 10)]), c, sw, chalkAttr(0.92));
    const [lx, ly, nm] = LBL[r.route];
    labels += hand(`${nm} ${r.mine.toFixed(0)}%<br><span style="font-size: 17px; color: ${c === T.chalk ? T.chalkMuted : c}">${sg(r.diff, 2).replace('0.', '.')} a tgt</span>`, 19, T.chalk, `left: ${lx}px; top: ${ly}px; line-height: 0.95`);
  });
  const losLine = strokePaths(rLine(14, los, w - 14, los, { seed: 2, roughness: 0.6 }), T.chalk, 1.4, chalkAttr(0.4));
  const wr = `<circle cx="${rx}" cy="${ry}" r="8" fill="#1F2527"></circle>` + strokePaths(rCircle(rx, ry, 16, { seed: 5 }), T.chalk, 2.2, chalkAttr(0.95));
  const inner = `${chalkSvg(w, h, losLine + paths + wr)}
<div style="position: absolute; left: 14px; top: 10px">${chalkHead('His routes vs New England', { w: 250, size: 24 })}</div>
${labels}
${hand('Jameson', 18, T.chalk, `left: ${rx - 82}px; top: ${ry + 10}px`)}`;
  return `<div style="position: relative; height: ${h}px">${chalkPanel('left: 0; top: 0', w, h, inner, { yard: false })}</div>
${text('Thicker: more of his targets. Green: New England gave up more per target than the league; red: less; white: too few targets to say (under 15) or about even.', { size: 13 })}`;
}
const row2 = {
  item: 'Matchup · routes, three ways',
  question: 'The routes module is the most detailed part. Which drawing makes it click fastest?',
  variants: [
    { name: 'a table', what: 'One row a route: his share, New England against the league, the sample size.', ...flowComp(`${compHead('A · a table', 'Sorted by how often he is targeted on it. Rows with under 15 New England targets fade.')}${routesMod()}`) },
    { name: 'the route tree in chalk', what: 'His routes drawn from one spot: thicker = more targets, green or red = what New England gave up.', ...flowComp(`${compHead('B · the route tree in chalk', 'Drawn like a coach would: thickness is how often he gets it, color is New England against the league on that route.')}${routeTree()}${mod({ title: 'Routes', tag: 'ctx', tagText: 'Context · tested', body: text(`Swing and wheel (4% of his targets) are left off the tree. Weighted by his routes: ${sg(ROUTE_FIT)} a game before shrinking.`, { size: 13.5 }), evidence: 'Small samples (3–44 targets a route). Being tested; it doesn’t move the call.' })}`) },
    { name: 'where he wins', what: 'A chart: his share of targets across, New England against the league up and down.', ...flowComp(`${compHead('C · where he wins', 'Top right is the sweet spot: a route he runs a lot that New England gives up. Dot size is the sample.')}${mod({ title: 'Routes', tag: 'ctx', tagText: 'Context · tested', body: quadrant(), evidence: `Weighted by his routes: ${sg(ROUTE_FIT)} a game before shrinking. Being tested; it doesn’t move the call.` })}`) },
  ],
};

// ---------- 3 · Points allowed (context; tested, no gain) three ways ----------
function dumbbells() {
  const w = 366, x0 = 92, x1 = w - 8, X_ = (v) => x0 + ((v - 10) / 55) * (x1 - x0), rh = 21;
  const rows = W.games.map((g, i) => {
    const y = 14 + i * rh, d = g.pts - g.exp, col = dirCol(d, 2);
    return `${tx(0, y + 4, `wk ${g.wk}`, { size: 10 })}${tx(40, y + 4, g.opp, { size: 10.5, fill: T.ink })}
    <line x1="${X_(g.exp).toFixed(1)}" y1="${y}" x2="${X_(g.pts).toFixed(1)}" y2="${y}" stroke="${col}" stroke-width="2.4" opacity="0.85"></line>
    <circle cx="${X_(g.exp).toFixed(1)}" cy="${y}" r="4" fill="#0F0F11" stroke="${T.sub}" stroke-width="1.5"></circle>
    <circle cx="${X_(g.pts).toFixed(1)}" cy="${y}" r="4.5" fill="${col === T.sub ? T.ink : col}"></circle>`;
  }).join('');
  const H = 14 + W.games.length * rh + 22;
  const under = W.games.filter((g) => g.pts < g.exp).length;
  return `<svg role="img" aria-label="Each game: what the offense usually scores and what it scored against New England" width="${w}" height="${H}" style="display: block; overflow: visible">
  ${[20, 30, 40, 50, 60].map((v) => `<line x1="${X_(v)}" y1="4" x2="${X_(v)}" y2="${H - 18}" stroke="rgba(255,255,255,0.06)"></line>${tx(X_(v), H - 4, v, { anchor: 'middle', size: 10 })}`).join('')}
  ${rows}
</svg>
<div style="display: flex; gap: 16px">${mono('○ that offense’s usual', { size: 10 })}${mono('● vs New England', { size: 10, color: T.ink })}</div>
${trio([['Under usual', `${under} of ${W.n}`, ''], ['Average', sg(W.adj), `${sg(W.ci[0])} to ${sg(W.ci[1])}`, dirCol(W.adj, 0.5)], ['Shrunk', sg(shrJ), `×${W.rel.toFixed(2)}`]])}`;
}
function chain() {
  const step = (n, l, v, s, col, last) => `<div style="position: relative; display: grid; grid-template-columns: 26px minmax(0, 1fr) auto; gap: 10px; align-items: center; padding: 12px 14px; border-radius: 14px; ${GLASS_CARD}">
  <span style="width: 24px; height: 24px; border-radius: 12px; background: ${last ? T.ink : 'rgba(255,255,255,0.1)'}; color: ${last ? '#0A0A0B' : T.ink}; font-family: ${T.cond}; font-size: 15px; font-weight: 800; display: flex; align-items: center; justify-content: center">${n}</span>
  <span style="display: flex; flex-direction: column; gap: 2px; min-width: 0">${cond(l, 18, { w: 700 })}<span style="font-size: 13px; line-height: 1.3; color: ${T.sub}">${s}</span></span>
  ${cond(v, last ? 34 : 26, { w: 800, color: col || T.ink })}
</div>`;
  const arrow = `<div aria-hidden="true" style="height: 14px; display: flex; justify-content: center; margin: -8px 0"><svg width="14" height="14"><path d="M7 1 V12 M2.5 8 L7 12.5 L11.5 8" fill="none" stroke="${T.muted}" stroke-width="1.6" stroke-linecap="round"></path></svg></div>`;
  const loop = markerSvg(110, 64, markerLoop(55, 32, 50, 27, { size: 4, seed: 3, rot: -2.6 }), 'right: -22px; bottom: 2px');
  return `<div style="position: relative; display: flex; flex-direction: column; gap: 8px">
  ${step(1, 'Raw', f1(W.raw), `WR points a game New England allowed · ${ordinal(W.rankRaw)} most of 32 · league ${f1(W.lg)}`)}
  ${arrow}${step(2, 'Against those offenses', sg(W.adj), `They usually score ${f1(W.exp)} · 95%: ${sg(W.ci[0])} to ${sg(W.ci[1])}`, dirCol(W.adj, 0.5))}
  ${arrow}${step(3, 'Shrunk', sg(shrJ), `×${W.rel.toFixed(2)}: the part that carries over (odd vs even weeks, ${D.relN} team-seasons)`, dirCol(shrJ, 0.5))}
  ${arrow}${step(4, 'For Jameson', sg(effJ, 2), `${f1(CASE.projA)} projected × ${sg(shrJ)} ÷ ${f1(W.lg)}, a team’s usual WR points`, dirCol(effJ, 0.05))}
  ${arrow}${step(5, 'Meyers’s tougher draw', sg(-effM, 2), `TEN ${sg(O.adj)} against usual → ${sg(shrM)} shrunk → ${sg(effM, 2)} for Meyers (${f1(CASE.projB)} projected)`, dirCol(-effM, 0.05))}
  ${arrow}${step('=', 'On the case', sg(NET), 'Step 4 plus step 5: shown on the case as context; not in the call', dirCol(NET, 0.05), true)}
  ${loop}
</div>
${marker('context only', 'position: relative; align-self: flex-end; margin-top: -4px; transform: rotate(-3deg)', 19)}`;
}
function ladder() {
  const w = 366, x0 = 40, x1 = w - 6, X_ = (v) => x0 + ((Math.max(-14, Math.min(14, v)) + 14) / 28) * (x1 - x0), rh = 12.5;
  const H = D.league.length * rh + 30;
  const rows = D.league.map((r, i) => {
    const y = 10 + i * rh, hl = r.team === 'NE' || r.team === 'TEN', col = hl ? T.ink : 'rgba(242,242,240,0.4)';
    return `${tx(0, y + 4, r.team, { size: hl ? 11 : 10, fill: hl ? T.ink : T.muted, w: hl ? 700 : 500 })}
    <line x1="${X_(r.lo).toFixed(1)}" y1="${y}" x2="${X_(r.hi).toFixed(1)}" y2="${y}" stroke="${col}" stroke-width="${hl ? 2.4 : 1.4}"></line>
    <circle cx="${X_(r.adj).toFixed(1)}" cy="${y}" r="${hl ? 4.2 : 3}" fill="${col}"></circle>`;
  }).join('');
  const excl = D.league.filter((r) => r.lo > 0 || r.hi < 0).length;
  return `<svg role="img" aria-label="Every defense's adjusted WR points with a 95% interval" width="${w}" height="${H}" style="display: block; overflow: visible">
  <line x1="${X_(0)}" y1="2" x2="${X_(0)}" y2="${H - 18}" stroke="${T.ink}" stroke-dasharray="3 3" opacity="0.5"></line>
  ${rows}
  ${[-10, -5, 0, 5, 10].map((v) => tx(X_(v), H - 2, v === 0 ? '0' : sg(v, 0), { anchor: 'middle', size: 10 })).join('')}
</svg>
${text(`Each line is one defense’s 95% interval. Only ${excl} of 32 clears zero. That is why the number gets shrunk before it touches the call.`, { size: 13.5 })}`;
}
const row3 = {
  item: 'Matchup · points allowed, three ways',
  question: 'Context, not in the call: nudging ESPN by it won 50.4% of disagreements, no gain. Still the view people ask for first. How should it show its work?',
  variants: [
    { name: 'game by game', what: 'Each game: what that offense usually scores, and what it scored against New England.', ...flowComp(`${compHead('A · game by game', 'Every 2024 game as a dumbbell: hollow is the offense’s usual, filled is what it did against New England.')}${mod({ title: 'Points allowed to WRs', tag: 'ctx', tagText: 'Context, not in the call', body: dumbbells(), source: 'nflverse weekly stats · 2024, shown as an example' })}`) },
    { name: 'the steps', what: 'Raw, then adjusted, shrunk, applied to each player: the exact path to the number on the case.', ...flowComp(`${compHead('B · the steps', 'The same arithmetic, one step a card, ending at the matchup line on the case. Context: it doesn’t move the call.')}${chain()}`) },
    { name: 'the whole league', what: 'All 32 defenses with intervals; New England and Tennessee lit. Shows how noisy this is.', ...flowComp(`${compHead('C · the whole league', 'Every defense, adjusted, with its 95% interval. New England and Tennessee (Meyers’s side) are lit.')}${mod({ title: 'Points allowed to WRs', tag: 'ctx', tagText: 'Context, not in the call', body: ladder(), source: 'nflverse weekly stats · 2024, shown as an example' })}`) },
  ],
};

// ---------- 4 · Market: the game line over the week (made-up path, real close) ----------
// hours from Tue Nov 10 0:00 CT; lock Sun 7:30a = 127.5; kickoff 8:30a = 128.5
const DAYS = [['Tue', 0], ['Wed', 24], ['Thu', 48], ['Fri', 72], ['Sat', 96], ['Sun', 120]];
const LOCK_T = 127.5, KICK_T = 128.5, T0 = 9;
const SPREAD = [[9, 1.5], [62, 2.0], [85.25, 2.5], [110, 3.0], [126, 2.5]];
const TOTAL = [[9, 48.5], [50, 49.5], [86, 50.0], [104, 51.0], [124, 50.5]];
const valAt = (s, t) => s.filter(([u]) => u <= t).pop()[1];
const TIMES = [...new Set([...SPREAD, ...TOTAL].map(([t]) => t))].sort((a, b) => a - b);
const IMPL = TIMES.map((t) => [t, (valAt(TOTAL, t) + valAt(SPREAD, t)) / 2, (valAt(TOTAL, t) - valAt(SPREAD, t)) / 2]);
const EVENTS = [[39.2, '1', 'Wed 3:10p', 'NE practice: Carlton Davis III (CB) doesn’t practice, knee'], [85.25, '2', 'Fri 1:15p', 'Davis ruled out. Spread to DET −2.5'], [104, '3', 'Sat 8:00a', 'Total to 51 with no news we found'], [127, '4', 'Sun 7:00a', 'Inactives out; nothing new for DET or NE']];
function stepChart(series, o) {
  const w = 366, h = o.h || 96, x0 = 34, x1 = w - 6, X_ = (t) => x0 + ((t - T0) / (KICK_T - T0)) * (x1 - x0);
  const Y_ = (v) => 10 + (1 - (v - o.lo) / (o.hi - o.lo)) * (h - 30);
  const path = (s) => { let d = '', prev = null; s.forEach(([t, v]) => { d += prev == null ? `M${X_(t).toFixed(1)} ${Y_(v).toFixed(1)}` : ` H${X_(t).toFixed(1)} V${Y_(v).toFixed(1)}`; prev = v; }); return d + ` H${X_(LOCK_T).toFixed(1)}`; };
  const lines = series.map((s) => `<path d="${path(s.pts)}" fill="none" stroke="${s.col}" stroke-width="${s.w || 2.2}" ${s.dash ? 'stroke-dasharray="4 3"' : ''}></path><circle cx="${X_(LOCK_T).toFixed(1)}" cy="${Y_(s.pts[s.pts.length - 1][1]).toFixed(1)}" r="3.5" fill="${s.col}"></circle>`).join('');
  const days = DAYS.map(([d, t]) => `<line x1="${X_(t)}" y1="6" x2="${X_(t)}" y2="${h - 18}" stroke="rgba(255,255,255,0.06)"></line>${o.axis ? tx(X_(t) + 3, h - 4, d, { size: 10 }) : ''}`).join('');
  const ev = (o.events || []).map(([t, n]) => `<circle cx="${X_(t).toFixed(1)}" cy="${h - 22}" r="7" fill="#0F0F11" stroke="${C.orange}" stroke-width="1.4"></circle>${tx(X_(t), h - 18.5, n, { anchor: 'middle', size: 9.5, fill: C.orange, w: 700 })}`).join('');
  const labels = (o.labels || []).map(([v, t, col]) => tx(x0 - 4, Y_(v) + 4, t, { anchor: 'end', size: 10, fill: col || T.muted })).join('');
  const snaps = o.snaps ? Array.from({ length: Math.floor((LOCK_T - T0) / 2) + 1 }, (_, i) => `<line x1="${X_(T0 + i * 2).toFixed(1)}" y1="${h - 16}" x2="${X_(T0 + i * 2).toFixed(1)}" y2="${h - 13}" stroke="rgba(255,255,255,0.25)"></line>`).join('') : '';
  return `<svg role="img" aria-label="${o.label}" width="${w}" height="${h}" style="display: block; overflow: visible">
  ${days}${snaps}
  <line x1="${X_(LOCK_T)}" y1="2" x2="${X_(LOCK_T)}" y2="${h - 14}" stroke="${T.ink}" stroke-width="1.4"></line>
  ${o.lockLabel ? tx(X_(LOCK_T) - 4, 10, 'LOCK 7:30A', { anchor: 'end', size: 9.5, fill: T.ink, w: 700 }) : ''}
  ${lines}${labels}${ev}
</svg>`;
}
const lineHead = (back) => sheetHead({ back, eyebrow: 'Market · the game line', title: 'Lions vs Patriots', sub: 'Sun 8:30a CT, Munich · Jameson’s game · lock 7:30a' });
const REAL_W11 = note('Real so far: our free snapshots began Tue Nov 17 (week 11). TB @ DET, Sun Nov 22 12p: DET −6.5, total 46–46.5 across 8–9 books, at 2:12a and 4:13a. Week 10’s path drawn here is made up; its close is real (nflverse: DET −2.5, 50.5).');
function lineA() {
  const last = IMPL[IMPL.length - 1];
  const ev = EVENTS.map(([, n, when, what]) => `<div style="display: grid; grid-template-columns: 22px 78px minmax(0, 1fr); gap: 8px; align-items: baseline; padding: 6px 0; border-top: 1px solid ${T.line}"><span style="width: 18px; height: 18px; border-radius: 9px; box-shadow: inset 0 0 0 1.4px ${C.orange}; color: ${C.orange}; font-family: ${T.mono}; font-size: 10px; font-weight: 700; display: flex; align-items: center; justify-content: center">${n}</span>${mono(when, { size: 10, color: T.sub })}${text(what, { size: 13.5, color: T.ink })}</div>`).join('');
  return flowSheet(`${lineHead('Market')}
${trio([['DET implied', f1(last[1]), `▲ ${f1(last[1] - IMPL[0][1])} since Tue`, C.green], ['NE implied', f1(last[2]), `▲ ${f1(last[2] - IMPL[0][2])} since Tue`], ['Spread · total', 'DET −2.5', 'total 50.5']])}
${mod({ title: 'Implied team totals', tag: 'in', tagText: 'In the call · QB, K, D/ST', sub: 'Points each team is expected to score, from the spread and total. Jameson’s Lions in white.', body: stepChart([{ pts: IMPL.map(([t, d]) => [t, d]), col: T.ink }, { pts: IMPL.map(([t, , n]) => [t, n]), col: T.muted, dash: true }], { lo: 22, hi: 28, h: 130, axis: true, lockLabel: true, events: EVENTS, snaps: true, label: 'Implied totals over the week', labels: [[27, '27'], [25, '25'], [23, '23']] }) + `<div style="display: flex; gap: 16px">${mono('— DET', { size: 10, color: T.ink })}${mono('- - NE', { size: 10 })}${mono('| a snapshot, every 2 hours', { size: 10 })}</div>`, evidence: 'For QBs, the implied total beats ESPN (58.1% of QB disagreements, 2022–24); for a D/ST, the opponent’s (54.5–55.2%). For WRs like Jameson it added nothing, so here it is context.' })}
${mod({ title: 'Spread and total', tag: 'ctx', body: `${stepChart([{ pts: SPREAD, col: T.ink }], { lo: 1, hi: 3.5, h: 74, label: 'Spread, DET favored by', labels: [[3, '−3'], [1.5, '−1.5']], events: [] })}${mono('DET spread', { size: 10 })}${stepChart([{ pts: TOTAL, col: T.ink }], { lo: 48, hi: 51.5, h: 74, axis: true, label: 'Total', labels: [[51, '51'], [49, '49']], events: [] })}${mono('Total', { size: 10 })}` })}
<div style="display: flex; flex-direction: column">${sec('What moved, and when')}${ev}</div>
${REAL_W11}
${note('Made up: every value before the close, the event times and the "no news" call. Real: the close, Carlton Davis III’s DNP and Out (nflverse injury report).')}`, { title: 'Game line' });
}
function lineB() {
  const spark = (pts, lo, hi, col) => { const w = 92, h = 30, X_ = (t) => ((t - T0) / (LOCK_T - T0)) * w, Y_ = (v) => 3 + (1 - (v - lo) / (hi - lo)) * (h - 6); let d = '', prev = null; pts.forEach(([t, v]) => { d += prev == null ? `M${X_(t).toFixed(1)} ${Y_(v).toFixed(1)}` : ` H${X_(t).toFixed(1)} V${Y_(v).toFixed(1)}`; prev = v; }); d += ` H${w}`; return `<svg width="${w}" height="${h}" aria-hidden="true" style="display: block; overflow: visible"><path d="${d}" fill="none" stroke="${col}" stroke-width="1.8"></path><circle cx="${w}" cy="${Y_(pts[pts.length - 1][1]).toFixed(1)}" r="2.6" fill="${col}"></circle></svg>`; };
  const tick = (l, sub, v, ch, pts, lo, hi, col, colCh) => `<div style="display: grid; grid-template-columns: minmax(0, 1fr) 92px 74px; gap: 10px; align-items: center; padding: 10px 0; border-top: 1px solid ${T.line}">
  <span style="display: flex; flex-direction: column; gap: 2px">${cond(l, 19, { w: 700 })}${mono(sub, { size: 10 })}</span>${spark(pts, lo, hi, col || T.ink)}
  <span style="display: flex; flex-direction: column; align-items: flex-end">${cond(v, 26, { w: 800 })}${cond(ch, 15, { w: 700, color: colCh || T.sub })}</span></div>`;
  const last = IMPL[IMPL.length - 1];
  const moves = [...EVENTS.map(([t, , when, what]) => [t, when, what]), [9, 'Tue 9:00a', 'First line: DET −1.5, total 48.5']].sort((a, b) => b[0] - a[0]);
  return flowSheet(`${lineHead('Market')}
<div style="border-radius: 16px; ${GLASS_CARD}; padding: 2px 14px">
  ${tick('DET implied', 'Jameson’s team', f1(last[1]), `▲ ${f1(last[1] - IMPL[0][1])}`, IMPL.map(([t, d]) => [t, d]), 24.5, 27.5, T.ink, C.green)}
  ${tick('NE implied', 'opponent', f1(last[2]), `▲ ${f1(last[2] - IMPL[0][2])}`, IMPL.map(([t, , n]) => [t, n]), 23, 24.5, T.muted)}
  ${tick('Spread', 'DET favored by', '−2.5', '▲ 1.0', SPREAD, 1, 3.5, T.muted)}
  ${tick('Total', 'both teams', '50.5', '▲ 2.0', TOTAL, 48, 51.5, T.muted)}
</div>
${mono('Since Tue 9:00a · last at 7:30a, the lock · median of 9 books', { size: 10 })}
<div style="display: flex; flex-direction: column">${sec('The tape', 'newest first')}${moves.map(([t, when, what]) => `<div style="display: grid; grid-template-columns: 76px minmax(0, 1fr); gap: 10px; align-items: baseline; padding: 8px 0; border-top: 1px solid ${T.line}">${mono(when, { size: 10, color: t > 120 ? T.ink : T.sub, w: 700 })}${text(what, { size: 14, color: T.ink })}</div>`).join('')}</div>
${sigLine({ name: 'Line · context for a WR', pts: 0, why: 'DET’s implied total rose 1.5. For Jameson that is context: it didn’t beat ESPN for WRs.', conf: 'tested 2018–24 · counts for QBs and D/STs' })}
${REAL_W11}
${note('Made up: every value before the close, the event times. Real: the close (nflverse), Carlton Davis III’s DNP and Out.')}`, { title: 'Game line ticker' });
}
const row4 = {
  item: 'Market · the game line over the week',
  question: 'How should the line’s movement read: charts with what moved them, or a stock-style ticker?',
  variants: [
    { name: 'charts and events', what: 'Implied totals, spread and total from Tuesday to the lock, with numbered news markers.', ...lineA() },
    { name: 'a ticker and its tape', what: 'Four ticker rows with sparklines, then a tape of what moved, newest first.', ...lineB() },
  ],
};

// ---------- 5 · Market: player props (made up; historical props are paid) ----------
const PROPS = {
  yds: [[9, 49.5], [58, 51.5], [86, 53.5], [102, 54.5]],
  rec: [[9, 3.5], [87, 4.5]],
  td: [[9, 165], [60, 160], [86, 145], [100, 140]],
  ppr: [[9, 12.4], [58, 12.6], [86, 13.2], [102, 13.6]],
};
const FLAT = (v) => [[T0, v], [LOCK_T, v]];
function propsA() {
  const mini = (title, pts, lo, hi, fmt, lbl) => `<div style="display: flex; flex-direction: column; gap: 4px">
  <div style="display: flex; justify-content: space-between; align-items: baseline">${cond(title, 17, { w: 700 })}<span>${mono(fmt(pts[0][1]) + ' → ', { size: 10.5 })}${cond(fmt(pts[pts.length - 1][1]), 19, { w: 800 })}</span></div>
  ${stepChart([{ pts, col: T.ink }], { lo, hi, h: 62, label: title, labels: lbl, events: [] })}
</div>`;
  return flowSheet(`${sheetHead({ back: 'Case', eyebrow: 'Market · props · clip 03', title: 'Jameson’s props, all week', sub: 'Sportsbook lines turned into PPR points, next to ESPN and the experts' })}
${mod({ title: 'Market points', tag: 'test', tagText: 'Being tested · paid', sub: 'What the props add up to in your scoring, by snapshot. ESPN and the expert consensus for scale.', body: `${stepChart([{ pts: PROPS.ppr, col: T.ink, w: 2.6 }, { pts: FLAT(12.1), col: T.muted, dash: true, w: 1.6 }, { pts: FLAT(12.5), col: 'rgba(242,242,240,0.45)', dash: true, w: 1.6 }], { lo: 11.5, hi: 14, h: 140, axis: true, lockLabel: true, events: [[86, '2']], label: 'Market-implied PPR over the week', labels: [[13.6, '13.6', T.ink], [12.1, 'ESPN'], [12.6, 'cons.']] })}
<div style="display: flex; gap: 14px; flex-wrap: wrap">${mono('— market', { size: 10, color: T.ink })}${mono('- - ESPN 12.1', { size: 10 })}${mono('- - consensus 12.5', { size: 10 })}${mono('② Davis out', { size: 10, color: C.orange })}</div>`, evidence: 'Reported: closing props turned into PPR beat a 5-game average (MAE 4.96 vs 5.54) and roughly tie the experts (4.76 vs 4.84). Our own test needs the paid history, so it hasn’t run.' })}
${sec('The three lines underneath', 'median, or the odds')}
<div style="border-radius: 16px; ${GLASS_CARD}; padding: 12px 14px; display: flex; flex-direction: column; gap: 12px">
  ${mini('Receiving yards', PROPS.yds, 48, 56, (v) => v.toFixed(1), [[54.5, '54.5'], [49.5, '49.5']])}
  ${mini('Receptions', PROPS.rec, 3, 5, (v) => v.toFixed(1), [[4.5, '4.5'], [3.5, '3.5']])}
  ${mini('Anytime TD', PROPS.td.map(([t, v]) => [t, -v]), -170, -135, (v) => `+${Math.abs(v)}`, [[-140, '+140'], [-165, '+165']])}
</div>
${note('Made up: every prop, the consensus, the times. Real: ESPN’s 12.1. Props over the week need The Odds API’s paid history ($59 for one month, on hold). The only real props pull so far: WSH @ NYG, Mon Nov 9 7:23p, 5 books.')}`, { title: 'Props' });
}
function propsB() {
  const x = (v) => 96 + ((v - 10) / 5) * 262;
  const row = (n, espn, cons, mkt, kal, y, pick) => `${tx(0, y + 4, n, { size: 10.5, fill: pick ? T.ink : T.muted, w: 700 })}
  <line x1="${x(espn)}" y1="${y}" x2="${x(mkt)}" y2="${y}" stroke="${pick ? T.ink : T.muted}" stroke-width="2"></line>
  <circle cx="${x(espn)}" cy="${y}" r="5" fill="#0F0F11" stroke="${pick ? T.ink : T.muted}" stroke-width="1.6"></circle>
  <rect x="${x(cons) - 4.5}" y="${y - 4.5}" width="9" height="9" transform="rotate(45 ${x(cons)} ${y})" fill="none" stroke="${pick ? T.ink : T.muted}" stroke-width="1.5"></rect>
  <rect x="${x(kal) - 4}" y="${y + 9}" width="8" height="8" fill="${pick ? T.sub : T.muted}" opacity="0.8"></rect>
  <circle cx="${x(mkt)}" cy="${y}" r="5.5" fill="${pick ? C.green : T.muted}"></circle>`;
  const dumb = `<svg role="img" aria-label="ESPN, consensus, market and Kalshi for both players" width="366" height="104" style="display: block; overflow: visible">
  ${row('JAMESON', 12.1, 12.5, 13.6, 12.7, 20, true)}${row('MEYERS', 11.6, 11.3, 11.9, 11.5, 64, false)}
  ${[10, 11, 12, 13, 14, 15].map((v) => tx(x(v), 102, v, { anchor: 'middle', size: 10 })).join('')}
</svg><div style="display: flex; gap: 12px; flex-wrap: wrap">${mono('○ ESPN', { size: 10 })}${mono('◇ consensus', { size: 10 })}${mono('● market', { size: 10, color: T.ink })}${mono('▪ Kalshi', { size: 10 })}</div>`;
  const conv = [['Receiving yards', 'o/u 54.5', 'mean 58.9', '5.9', 'a median; ×1.08 for WRs'], ['Receptions', 'o/u 4.5 · under −125', 'mean 4.4', '4.4', 'power de-vig'], ['Anytime TD', '+140', 'p 0.39 → λ 0.49', '3.0', 'λ = −ln(1 − p), × 6'], ['Rushing', 'no line', 'his usual', '0.3', 'jet sweeps']];
  const table = conv.map(([l, line, mid, pts, how]) => `<div style="display: grid; grid-template-columns: minmax(0, 1fr) auto 44px; gap: 8px; align-items: center; padding: 8px 0; border-top: 1px solid ${T.line}"><span style="display: flex; flex-direction: column; gap: 2px; min-width: 0">${cond(l, 17, { w: 700 })}${text(how, { size: 12.5, color: T.muted })}</span><span style="display: flex; flex-direction: column; align-items: flex-end; gap: 2px">${text(line, { size: 13, color: T.sub })}${text(mid, { size: 12.5, color: T.muted })}</span>${cond(pts, 22, { w: 800, style: 'text-align: right' })}</div>`).join('');
  return flowSheet(`${sheetHead({ back: 'Case', eyebrow: 'Market · props · clip 03', title: 'What the market says', sub: 'At the lock, Sun 7:30a · median of 6 books' })}
${sigLine({ name: 'Market · being tested', pts: CASE.market, why: 'Props: Jameson 13.6, Meyers 11.9; ESPN has them 12.1 and 11.6.', conf: '6 books · Sun 7:10a · the case’s number' })}
${mod({ title: 'Four numbers, two players', tag: 'test', body: dumb, evidence: 'The signal is the market minus ESPN. The consensus and Kalshi are cross-checks; Kalshi settles on Sleeper’s PPR (interceptions −1), so it is compared in ranks.' })}
${mod({ title: 'How 13.6 is built', tag: 'test', sub: 'Each prop turned into points in your scoring, then added.', body: `<div>${table}<div style="display: grid; grid-template-columns: minmax(0, 1fr) 44px; padding: 10px 0 2px; border-top: 1.5px solid ${T.ink}">${cond('Market points', 19, { w: 800 })}${cond('13.6', 24, { w: 800, style: 'text-align: right' })}</div></div>` })}
${mod({ title: 'Kalshi', tag: 'ctx', body: `<div style="display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 10px; align-items: center">${text('“Jameson Williams 12+ fantasy points” · Yes', { size: 14, color: T.ink })}${cond('57¢', 26, { w: 800 })}</div>${mono('$3.1K traded · in line with the books', { size: 10 })}` })}
${note('Made up: every prop, the consensus, Kalshi. Real: ESPN 12.1 and 11.6. Historical props are paid (The Odds API, on hold). Live props could come from our snapshot job, but the free tier’s 500 credits a month cover only about 60 game snapshots.')}`, { title: 'Props snapshot' });
}
const row5 = {
  item: 'Market · player props',
  question: 'Props over the week as lines, or one lock-time snapshot that shows its math?',
  variants: [
    { name: 'over the week', what: 'Market points by snapshot against ESPN and the consensus, then the three props underneath.', ...propsA() },
    { name: 'the snapshot, explained', what: 'ESPN, consensus, market and Kalshi for both players, then how 13.6 is built.', ...propsB() },
  ],
};

// ---------- 6 · Our number: ESPN to Film Room, one step at a time (Josh Allen) ----------
const STEPS = [
  { k: 'in', l: 'Three-app average', v: -0.8, s: 'ESPN 24.3 · Sleeper 23.4 · FantasyPros 22.8', ev: 'Won 53.1% of RB/WR/TE disagreements with ESPN, 2022–24; joins the rule once Sleeper’s archive passes its rewrite check' },
  { k: 'in', l: 'The line', v: 1.4, s: 'BUF implied 29.5 (average 23.3)', ev: 'QBs: ESPN under-reacts, +0.47 a point. 58.1% of 1,569 QB disagreements, 2022–24' },
  { k: 'in', l: 'Red-zone rushing', v: 0.3, s: 'his share of BUF’s runs inside the 10', ev: 'With the line: 60% of QB disagreements, 2022–24' },
  { k: 'in', l: 'Forecast wind', v: -0.4, s: 'MetLife, 13 mph at 12p (day-ahead)', ev: 'ESPN under-adjusts −0.09 a mph for QBs (forecasts as known at the lock)' },
  { k: 'in', l: 'Questionable tag', v: 0, s: 'not on the report', ev: 'Q costs QBs 2.2 beyond ESPN when they play (−4.1 to −0.6)' },
  { k: 'off', l: 'Matchup', v: 0, s: 'not used for QBs', ev: 'Points allowed: no gain for QBs in our tests' },
];
const ESPN_A = 24.3, OURS = ESPN_A + STEPS.reduce((s, x) => s + x.v, 0);
function waterfall() {
  const w = 366, lo = 22, hi = 26.5;
  let run = ESPN_A;
  const sx = (v) => ((v - lo) / (hi - lo)) * (w - 62 - 12) + 6;
  let rows = `<div style="display: grid; grid-template-columns: minmax(0, 1fr) 54px; gap: 8px; align-items: center; padding: 6px 0">${cond('ESPN', 18, { w: 700 })}${cond(f1(ESPN_A), 22, { w: 800, style: 'text-align: right' })}</div>`;
  STEPS.forEach((s, i) => {
    const a = run, b = run + s.v; run = b;
    const col = s.v === 0 ? T.muted : dirCol(s.v, 0.05);
    const svg = `<svg width="${w - 62}" height="22" aria-hidden="true" style="display: block; overflow: visible"><line x1="${sx(a).toFixed(1)}" y1="0" x2="${sx(a).toFixed(1)}" y2="22" stroke="rgba(255,255,255,0.2)" stroke-dasharray="2 2"></line>${s.v ? `<rect x="${sx(Math.min(a, b)).toFixed(1)}" y="3" width="${Math.abs(sx(b) - sx(a)).toFixed(1)}" height="16" rx="3" fill="${col}"></rect>` : `<circle cx="${sx(a).toFixed(1)}" cy="11" r="3" fill="none" stroke="${T.muted}"></circle>`}</svg>`;
    rows += `<div style="display: flex; flex-direction: column; gap: 4px; padding: 9px 0; border-top: 1px solid ${T.line}; ${s.k === 'off' ? 'opacity: 0.55' : ''}">
    <div style="display: grid; grid-template-columns: minmax(0, 1fr) auto 54px; gap: 8px; align-items: center">${cond(s.l, 18, { w: 700 })}${tag(s.k)}${cond(s.v ? sg(s.v) : '0.0', 20, { w: 800, color: col, style: 'text-align: right' })}</div>
    ${svg}
    <span style="font-size: 13px; line-height: 1.3; color: ${T.sub}">${s.s}</span>
    ${text(s.ev, { size: 12.5, color: T.muted, lh: 1.32 })}
  </div>`;
  });
  rows += `<div style="display: grid; grid-template-columns: minmax(0, 1fr) 54px; gap: 8px; align-items: center; padding: 10px 0 2px; border-top: 1.5px solid ${T.ink}">${cond('Film Room', 20, { w: 800 })}${cond(f1(OURS), 26, { w: 800, style: 'text-align: right' })}</div>`;
  return rows;
}
const ourHead = () => sheetHead({ back: 'Matchup', eyebrow: 'Our number · QB · BUF @ NYJ 12p', title: 'Josh Allen', sub: `ESPN 24.3 → Film Room ${f1(OURS)}: how we get from ESPN’s projection to ours, one step at a time` });
const allenTop = () => `<div style="display: flex; align-items: center; gap: 14px">${face('Josh Allen', null, 64)}<div style="display: flex; align-items: baseline; gap: 10px">${cond('24.3', 40, { color: T.sub })}${cond('→', 26, { color: T.muted })}${cond(f1(OURS), 52)}${cond(sg(OURS - ESPN_A), 22, { w: 700, color: C.green })}</div></div>`;
const OUR_NOTE = note('Made up: the Sleeper and FantasyPros numbers, red-zone share, the wind forecast and each step’s size. Real: ESPN’s 24.3, BUF’s 29.5 implied (week 10 close, nflverse) and every evidence line (our backtests, 2018–24). The line step is +2.9 on ESPN alone; it is smaller on the app average, which already prices part of the line.');
function ourA() {
  return flowSheet(`${ourHead()}
${allenTop()}
${mod({ title: 'The steps', tag: 'in', tagText: 'Candidate · not frozen', body: waterfall() })}
${text('Only steps that beat ESPN in 2018–24 backtests count. They freeze before the one 2025 test, then don’t change mid-season.', { size: 13.5 })}
${OUR_NOTE}`, { title: 'Our number' });
}
function ourB() {
  const w = 394, h = 400;
  let y = 76;
  const lines = STEPS.filter((s) => s.k !== 'off').map((s, i) => {
    const out = `${hand(s.v ? (s.v > 0 ? '+ ' : '− ') + Math.abs(s.v).toFixed(1) : '± 0', 30, s.v ? (s.v > 0 ? C.green : C.red) : T.chalkMuted, `left: 22px; top: ${y}px; width: 76px; text-align: right`)}${hand(s.l.toLowerCase(), 25, T.chalk, `left: 112px; top: ${y + 2}px`)}${hand(s.s.split(' (')[0].replace(/^ESPN 24.3 · /, ''), 16, T.chalkMuted, `left: 114px; top: ${y + 30}px; white-space: nowrap`)}`;
    y += 56; return out;
  }).join('');
  const lineY = y + 4;
  const under = strokePaths(rLine(18, lineY, 376, lineY + 2, { seed: 4, roughness: 0.8 }), T.chalk, 2.2, chalkAttr(0.8));
  const circ = strokePaths(rCircle(64, 76 + 56 + 22, 88, { seed: 6, roughness: 1.6 }), T.chalk, 2, chalkAttr(0.85)) + strokePaths(rPath('M268 150 Q190 128 112 146', { seed: 9 }).concat([arrowHead(110, 147, Math.PI - 0.2, 8)]), T.chalk, 1.8, chalkAttr(0.8));
  const inner = `${chalkSvg(w, h, under + circ)}
<div style="position: absolute; left: 14px; top: 10px">${chalkHead('From ESPN to ours', { w: 190, size: 24 })}</div>
${hand('24.3', 30, T.chalk, 'left: 22px; top: 40px; width: 76px; text-align: right')}${hand('ESPN', 25, T.chalkSub, 'left: 112px; top: 42px')}
${lines}
${hand(f1(OURS), 44, T.chalk, `left: 14px; top: ${lineY + 8}px; width: 84px; text-align: right`)}${hand('Film Room', 30, T.chalk, `left: 112px; top: ${lineY + 16}px`)}
${hand('the line does<br>the work', 20, T.chalkSub, `left: 274px; top: 136px; line-height: 1`)}`;
  const H = lineY + 70;
  const ev = STEPS.map((s) => `<div style="display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; align-items: center; padding: 8px 0; border-top: 1px solid ${T.line}; ${s.k === 'off' ? 'opacity: 0.55' : ''}"><span style="display: flex; flex-direction: column; gap: 2px; min-width: 0">${cond(s.l, 17, { w: 700 })}<span style="font-size: 12.5px; line-height: 1.3; color: ${T.sub}">${s.ev}</span></span>${tag(s.k)}</div>`).join('');
  return flowSheet(`${ourHead()}
<div style="position: relative; height: ${H}px">${chalkPanel('left: 0; top: 0', w, H, inner, { yard: false })}</div>
${mod({ title: 'Why each step counts', body: `<div>${ev}</div>` })}
${OUR_NOTE}`, { title: 'Our number, chalk' });
}
function ourC() {
  const rows = STEPS.map((s) => `<div style="display: grid; grid-template-columns: minmax(0, 1fr) 52px 51px; gap: 10px; align-items: center; padding: 10px 0; border-top: 1px solid ${T.line}">
  <span style="display: flex; flex-direction: column; gap: 2px; min-width: 0">${cond(s.l, 18, { w: 700, color: s.k === 'in' ? T.ink : T.sub })}<span style="font-size: 12.5px; line-height: 1.3; color: ${T.sub}">${s.k === 'in' ? s.s : s.k === 'test' ? 'Being tested: can’t be turned on yet' : 'Tested, no gain for QBs'}</span></span>
  ${cond(s.v ? sg(s.v) : '0.0', 19, { w: 800, color: s.v && s.k === 'in' && s.l !== 'Forecast wind' ? dirCol(s.v, 0.05) : T.muted, style: `text-align: right; ${s.l === 'Forecast wind' ? 'text-decoration: line-through' : ''}` })}
  <span style="${s.k === 'in' ? '' : 'opacity: 0.4'}">${toggle(s.k === 'in' && s.l !== 'Forecast wind', s.l)}</span>
</div>`).join('');
  const off = STEPS.find((s) => s.l === 'Forecast wind').v;
  const yours = OURS - off + 1.0;
  const stepper = `<div style="display: flex; align-items: center; gap: 10px"><button aria-label="Less" style="width: 40px; height: 36px; border-radius: 18px; ${glassBg('rgba(255,255,255,0.08)')}; font-size: 20px; text-align: center">−</button>${cond('+1.0', 24, { w: 800, style: 'width: 60px; text-align: center' })}<button aria-label="More" style="width: 40px; height: 36px; border-radius: 18px; ${glassBg('rgba(255,255,255,0.08)')}; font-size: 20px; text-align: center">+</button></div>`;
  return flowSheet(`${ourHead()}
<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; padding: 12px 14px; border-radius: 16px; ${GLASS_CARD}">
  <div style="display: flex; flex-direction: column; gap: 2px">${mono('ESPN', { size: 10 })}${cond('24.3', 30, { color: T.sub })}</div>
  <div style="display: flex; flex-direction: column; gap: 2px">${mono('Film Room', { size: 10 })}${cond(f1(OURS), 30)}</div>
  <div style="display: flex; flex-direction: column; gap: 2px">${mono('Yours', { size: 10, color: '#B3A9FF' })}${cond(f1(yours), 30, { color: '#B3A9FF' })}</div>
</div>
${mod({ title: 'Your steps', sub: 'Turn off a step you don’t trust. Only steps that passed a backtest can be on.', body: `<div>${rows}</div>` })}
${mod({ title: 'Your own nudge', sub: 'For something you know that the data doesn’t: a beat report, a hunch.', body: `<div style="display: flex; justify-content: space-between; align-items: center">${text('Josh Allen, this week', { size: 15, color: T.ink })}${stepper}</div>${text('Receipts grades three numbers every week: ESPN’s, Film Room’s and yours. After a few weeks you’ll see whether your nudges help.', { size: 13.5 })}` })}
${note('Luis asked whether it makes sense to adjust projections to our liking. This column’s answer: yes, but yours is kept apart from Film Room’s, so the backtested number stays honest and yours gets graded too. Wind is drawn turned off as an example.')}
${OUR_NOTE}`, { title: 'Our number, your tweaks' });
}
const row6 = {
  item: 'Our number',
  question: 'Opens from any projection. How should Film Room show the way from ESPN’s number to its own?',
  variants: [
    { name: 'a waterfall', what: 'Each step a bar from the running total, its tag and its evidence under it.', ...ourA() },
    { name: 'a chalk build-up', what: 'The arithmetic written on the board, then why each step counts.', ...ourB() },
    { name: 'with your tweaks', what: 'Steps as switches and your own nudge, graded apart from ours in Receipts.', ...ourC() },
  ],
};

// ---------- 7 · Chance to outscore ----------
function gammaSampler(seed) {
  const r = rng(seed);
  const norm = () => { let u = 0, v = 0; while (u === 0) u = r(); v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  return (k, theta) => { const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d); for (;;) { let x, v; do { x = norm(); v = 1 + c * x; } while (v <= 0); v = v * v * v; const u = r(); if (u < 1 - 0.0331 * x ** 4 || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v * theta; } };
}
// made-up shapes: gamma with the measured skew (about 1 for WRs), means = Film Room's numbers
function sims(players, n = 20000) {
  const g = gammaSampler(42);
  const draws = players.map((p) => { const k = (p.mu / p.sd) ** 2, th = p.sd ** 2 / p.mu; return Array.from({ length: n }, () => g(k, th)); });
  const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(p * (s.length - 1))]; };
  const best = players.map(() => 0);
  for (let i = 0; i < n; i++) { let bi = 0; for (let j = 1; j < players.length; j++) if (draws[j][i] > draws[bi][i]) bi = j; best[bi]++; }
  return players.map((p, j) => ({ ...p, p10: q(draws[j], 0.1), p50: q(draws[j], 0.5), p90: q(draws[j], 0.9), win: best[j] / n, draws: draws[j] }));
}
const PAIR = sims([{ name: 'Jameson Williams', short: 'Jameson', mu: 12.9, sd: 7.0 }, { name: 'Jakobi Meyers', short: 'Meyers', mu: 11.1, sd: 6.2 }]);
const PWIN = Math.round(PAIR[0].win * 100);
function density(draws, w, h, flip) {
  const bins = 40, max = 40, cnt = Array(bins).fill(0);
  draws.forEach((v) => { if (v < max) cnt[Math.floor((v / max) * bins)]++; });
  const top = Math.max(...cnt);
  const pts = cnt.map((c, i) => [((i + 0.5) / bins) * w, (c / top) * h * (flip ? 1 : -1)]);
  return 'M0 0 ' + pts.map(([x, y]) => `L${x.toFixed(1)} ${y.toFixed(1)}`).join(' ') + ` L${w} 0`;
}
function curvesBoard() {
  const w = 394, h = 330, x0 = 20, pw = 360, mid = 168, X_ = (v) => x0 + (v / 40) * pw;
  const [a, b] = PAIR;
  const curve = (p, flip, col) => `<g transform="translate(${x0} ${mid + (flip ? 6 : -6)})">${strokePaths(rPath(density(p.draws, pw, 112, flip), { seed: flip ? 7 : 3, roughness: 0.5 }), col, 2.2, chalkAttr(0.9))}</g>`;
  const ticks = (p, flip) => [['floor', p.p10], ['median', p.p50], ['ceiling', p.p90]].map(([l, v], i) => `${strokePaths(rLine(X_(v), mid + (flip ? 8 : -8), X_(v), mid + (flip ? 30 : -30), { seed: 11 + i }), T.chalk, 1.6, chalkAttr(0.7))}`).join('');
  const lbl = (p, flip) => [['floor', p.p10], ['ceiling', p.p90]].map(([l, v]) => hand(`${l} ${f1(v)}`, 16, T.chalkMuted, `left: ${X_(v) - 26}px; top: ${flip ? mid + 32 : mid - 50}px`)).join('');
  const axis = strokePaths(rLine(x0, mid, x0 + pw, mid, { seed: 2, roughness: 0.5 }), T.chalk, 1.4, chalkAttr(0.5));
  const inner = `${chalkSvg(w, h, axis + curve(a, false, C.green) + curve(b, true, T.chalkSub) + ticks(a, false) + ticks(b, true))}
<div style="position: absolute; left: 14px; top: 10px">${chalkHead('Every way this week can go', { w: 250, size: 24 })}</div>
${hand('Jameson', 22, C.green, `left: ${X_(22)}px; top: ${mid - 76}px`)}${hand('Meyers', 22, T.chalkSub, `left: ${X_(22)}px; top: ${mid + 50}px`)}
${lbl(a, false)}${lbl(b, true)}
${[0, 10, 20, 30, 40].map((v) => hand(String(v), 15, T.chalkMuted, `left: ${X_(v) - 6}px; top: ${h - 26}px`)).join('')}`;
  return `<div style="position: relative; height: ${h}px">${chalkPanel('left: 0; top: 0', w, h, inner, { yard: false })}</div>`;
}
const chanceHead = (back = 'Case') => sheetHead({ back, eyebrow: 'Chance to outscore · clip 03', title: `Jameson outscores Meyers ${PWIN}% of the time`, size: 30, sub: `Film Room ${f1(PAIR[0].mu)} vs ${f1(PAIR[1].mu)}: an edge of ${f1(PAIR[0].mu - PAIR[1].mu)} isn’t a lock` });
const CH_NOTE = note(`Made up: Film Room’s ${f1(PAIR[0].mu)} and ${f1(PAIR[1].mu)} and each spread. The shape is real in kind: misses against the projection skew right (skew about 1 for RB/WR/TE; medians sit 1.3–1.8 under means, 2018–24). ${PWIN}% comes from 20,000 simulated weeks of those shapes.`);
const rangeRow = (p, pick, wd = 366) => {
  const X_ = (v) => 8 + (Math.min(v, 32) / 32) * (wd - 16);
  return `<div style="display: flex; flex-direction: column; gap: 4px; padding: 8px 0; border-top: 1px solid ${T.line}">
  <div style="display: flex; justify-content: space-between; align-items: baseline">${cond(p.short, 19, { w: 700, color: pick ? T.ink : T.sub })}<span>${mono('floor ', { size: 10 })}${cond(f1(p.p10), 18, { w: 700, color: T.sub })}${mono('  median ', { size: 10 })}${cond(f1(p.p50), 18, { w: 700 })}${mono('  ceiling ', { size: 10 })}${cond(f1(p.p90), 18, { w: 700, color: T.sub })}</span></div>
  <svg width="${wd}" height="20" aria-hidden="true" style="display: block"><line x1="${X_(0)}" y1="10" x2="${X_(32)}" y2="10" stroke="rgba(255,255,255,0.08)" stroke-width="8" stroke-linecap="round"></line><line x1="${X_(p.p10).toFixed(1)}" y1="10" x2="${X_(p.p90).toFixed(1)}" y2="10" stroke="${pick ? 'rgba(242,242,240,0.55)' : 'rgba(242,242,240,0.25)'}" stroke-width="8" stroke-linecap="round"></line><line x1="${X_(p.p50).toFixed(1)}" y1="2" x2="${X_(p.p50).toFixed(1)}" y2="18" stroke="${pick ? T.ink : T.sub}" stroke-width="2.4"></line><circle cx="${X_(p.mu).toFixed(1)}" cy="10" r="3" fill="#0F0F11" stroke="${T.ink}"></circle></svg>
</div>`;
};
function chanceA() {
  return flowSheet(`${chanceHead()}
${curvesBoard()}
${mod({ title: 'Floor and ceiling', tag: 'test', tagText: 'Planned · not built', sub: 'The middle 80% of weeks. Tick: median; ring: average.', body: `<div>${rangeRow(PAIR[0], true)}${rangeRow(PAIR[1], false)}</div>`, evidence: 'Picking by chance of outscoring, not by the average, is next on the list (P2). It matters most when one player is boom-or-bust; it is also what conviction should mean.' })}
${CH_NOTE}`, { title: 'Chance to outscore' });
}
function chanceB() {
  const cells = Array.from({ length: 100 }, (_, i) => `<span style="width: 26px; height: 26px; border-radius: 5px; ${i < PWIN ? `background: ${T.ink}` : 'box-shadow: inset 0 0 0 1.6px rgba(242,242,240,0.4)'}"></span>`).join('');
  return flowSheet(`${chanceHead()}
<div style="border-radius: 16px; ${GLASS_CARD}; padding: 16px 14px; display: flex; flex-direction: column; gap: 12px">
  ${cond('100 weeks like this one', 22, { w: 800 })}
  <div role="img" aria-label="${PWIN} of 100 weeks Jameson scores more" style="display: grid; grid-template-columns: repeat(10, 26px); gap: 9px; justify-content: space-between">${cells}</div>
  <div style="display: flex; gap: 18px; align-items: center"><span style="display: flex; align-items: center; gap: 6px"><span style="width: 14px; height: 14px; border-radius: 3px; background: ${T.ink}"></span>${text(`Jameson more: ${PWIN}`, { size: 14, color: T.ink })}</span><span style="display: flex; align-items: center; gap: 6px"><span style="width: 14px; height: 14px; border-radius: 3px; box-shadow: inset 0 0 0 1.6px rgba(242,242,240,0.4)"></span>${text(`Meyers more: ${100 - PWIN}`, { size: 14 })}</span></div>
</div>
${mod({ title: 'How sure is that?', tag: 'test', tagText: 'Planned · not built', body: `${trio([['Chance', `${PWIN}%`, 'Jameson outscores'], ['Edge', `+${f1(PAIR[0].mu - PAIR[1].mu)}`, 'points, on average'], ['Conviction', '2 of 4', 'signals agree']])}${text('Conviction should rise with this chance: a 4-of-4 call should win more often than a 3-of-4. Receipts checks that they rank in order.', { size: 13.5 })}` })}
<div style="display: flex; flex-direction: column">${sec('Floor and ceiling', 'middle 80% of weeks')}${rangeRow(PAIR[0], true, 394)}${rangeRow(PAIR[1], false, 394)}</div>
${CH_NOTE}`, { title: 'Chance, 100 weeks' });
}
const FLEX = sims([
  { name: 'Jameson Williams', short: 'Jameson · WR', pid: 4426388, mu: 12.9, sd: 7.0, when: 'Sun 8:30a' },
  { name: 'Jakobi Meyers', short: 'Meyers · WR', pid: 3916433, mu: 11.1, sd: 6.2, when: 'Sun 12p' },
  { name: 'Rachaad White', short: 'White · RB', pid: 4697815, mu: 11.4, sd: 6.6, when: 'Thu 7:15p' },
]);
function chanceC() {
  const rows = FLEX.map((p, i) => `<div style="display: grid; grid-template-columns: 46px minmax(0, 1fr) 76px; gap: 10px; align-items: center; padding: 10px 0; ${i ? `border-top: 1px solid ${T.line}` : ''}">
  ${face(p.name, p.pid, 46, i ? R9.GRAY : '')}
  <span style="display: flex; flex-direction: column; gap: 2px; min-width: 0">${cond(p.short, 19, { w: 700, color: i ? T.sub : T.ink })}${mono(`${p.when} · ours ${f1(p.mu)} · ${f1(p.p10)}–${f1(p.p90)}`, { size: 10 })}</span>
  <span style="display: flex; flex-direction: column; align-items: flex-end">${cond(`${Math.round(p.win * 100)}%`, 28, { w: 800, color: i ? T.sub : T.ink })}${mono('top score', { size: 9.5 })}</span>
</div>`).join('');
  return flowSheet(`${sheetHead({ back: 'Week', eyebrow: 'Flex · Wednesday · second FLEX spot', title: 'Who has the best shot?', size: 30, sub: 'Across positions, the question is the same: who scores the most this week' })}
<div style="border-radius: 16px; ${GLASS_CARD}; padding: 2px 14px">${rows}</div>
${mod({ title: 'Floor and ceiling', sub: 'Middle 80% of weeks. A running back’s floor and a receiver’s ceiling, on one scale.', body: `<div>${FLEX.map((p, i) => rangeRow({ ...p, short: p.short.split(' · ')[0] }, i === 0, 366)).join('')}</div>` })}
${mod({ title: 'Lock order matters', tag: 'ctx', body: text('White plays Thursday, so this call locks Thu 6:15p. Start him and the spot is settled Thursday night; bench him and you still choose between the two receivers on Sunday morning, with more news in.', { size: 14 }) })}
${note('Made up: every Film Room number, spread and chance. Real: the three players, their teams and kickoffs (ESPN, Nov 10). Flex pairs were checked in a backtest: constant position offsets gained nothing (49.4%), so the chance is what crosses positions, not a position bonus.')}`, { title: 'Flex' });
}
const row7 = {
  item: 'Chance to outscore',
  question: 'Opens from the call’s ▲ and pips. How should the chance read?',
  variants: [
    { name: 'two curves', what: 'Every way the week can go, as chalk curves, with floor and ceiling.', ...chanceA() },
    { name: '100 weeks', what: 'A grid of 100 weeks, filled when Jameson scores more. Then floor and ceiling.', ...chanceB() },
    { name: 'the flex comparer', what: 'Three players across positions: who has the best shot at the top score, and lock order.', ...chanceC() },
  ],
};

// ---------- 8 · Injury and practice (Garrett Wilson) ----------
const WIL = D.wilson[0];
const QWR = D.qWr;
const injHead = () => sheetHead({ back: 'Week', eyebrow: 'Health · clip 02 · WR', title: 'Garrett Wilson', sub: `Questionable · ${WIL.practice_primary_injury.toLowerCase()} · NYJ v BUF, Sun 12p · lock 11a` });
function practiceStrip() {
  const days = [['Wed', 'Limited', '◐'], ['Thu', 'Limited', '◐'], ['Fri', 'Final report, about 3p', '…'], ['Sun', 'Inactives 10:30a', '?']];
  return `<div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px">${days.map(([d, s, g], i) => `<div style="border-radius: 12px; padding: 10px 8px; ${i < 2 ? GLASS_CARD : 'box-shadow: inset 0 0 0 1.5px rgba(255,255,255,0.14); border: 1px dashed transparent'}; display: flex; flex-direction: column; align-items: center; gap: 4px; text-align: center; min-height: 104px; box-sizing: border-box">
  ${mono(d, { size: 10.5, color: T.ink, w: 700 })}
  <span style="width: 34px; height: 34px; border-radius: 17px; display: flex; align-items: center; justify-content: center; font-size: 20px; color: ${i < 2 ? C.orange : T.muted}; box-shadow: inset 0 0 0 2px ${i < 2 ? C.orange : 'rgba(255,255,255,0.2)'}">${g}</span>
  <span style="font-size: 12.5px; line-height: 1.2; color: ${i < 2 ? T.ink : T.sub}">${s}</span>
</div>`).join('')}</div>`;
}
const qHistory = () => mod({ title: 'What Q has meant for WRs', tag: 'in', tagText: 'In the call · candidate', body: trio([['Active', `${Math.round(QWR.active)}%`, `of ${QWR.n.toLocaleString('en-US')} Q WRs`], ['When they play', '−1.7', 'points vs ESPN', C.red], ['Range', '−2.3 to −1.2', '95%, 726 WRs']]), evidence: 'ESPN over-projects questionable WRs who play by 1.7 (2018–24). Nudging for it won 52.7% of RB/WR/TE disagreements (2022–24, interval just under 50%), so it is being tested inside the combined rule.', source: 'nflverse injury reports and weekly rosters, 2018–24' });
function injA() {
  const bench = [['Jakobi Meyers', 3916433, 'JAX @ TEN', 'Sun 12p · same window', 'Swap in until 12p'], ['DeVonta Smith', 4241478, 'PHI', 'Bye', 'Can’t help']];
  return flowSheet(`${injHead()}
<div style="display: flex; align-items: center; gap: 14px">${face('Garrett Wilson', null, 64, `box-shadow: 0 0 0 2.5px ${C.orange}`)}<div style="display: flex; flex-direction: column; align-items: flex-start; gap: 4px">${F.chip('h', 'Q · questionable')}${mono('ESPN tag since Tue · Thu 6:00p now', { size: 10 })}</div></div>
${sec('This week’s practice', 'nflverse report')}
${practiceStrip()}
${text('Concussion: he has to clear the league’s protocol to play. Friday’s report gives his game status.', { size: 14 })}
${qHistory()}
${mod({ title: 'If he’s out at 10:30a', tag: 'ctx', sub: 'Your bench WRs who haven’t played yet.', body: bench.map(([n, pid, g, w, a], i) => `<div style="display: grid; grid-template-columns: 40px minmax(0, 1fr) auto; gap: 10px; align-items: center; padding: 8px 0; ${i ? `border-top: 1px solid ${T.line}` : ''}; ${i ? 'opacity: 0.55' : ''}">${face(n, pid, 40)}<span style="display: flex; flex-direction: column; gap: 2px">${cond(n, 18, { w: 700 })}${mono(`${g} · ${w}`, { size: 10 })}</span>${mono(a, { size: 10, color: i ? T.muted : T.ink, w: 700 })}</div>`).join('') })}
${note('Made up: the Wednesday/Thursday split (nflverse keeps only the week’s last practice status: Limited, concussion) and the 6:00p time. Real: ESPN’s Q tag (Nov 10), the injury, kickoffs, the 77% and the −1.7.')}`, { title: 'Injury' });
}
function injB() {
  const w = 394, h = 520;
  const pts = [['Wed', 'limited · concussion', 60], ['Thu', 'limited', 120], ['Fri ~3p', 'final report: Q, D or out', 190], ['Sat', 'nothing scheduled', 250], ['Sun 10:30a', 'inactives', 320], ['11:00a', 'the call locks', 390], ['12:00p', 'kickoff', 450]];
  const spine = strokePaths(rLine(70, 52, 70, 462, { seed: 3, roughness: 0.6 }), T.chalk, 2, chalkAttr(0.6));
  const dots = pts.map(([, , y], i) => `<circle cx="70" cy="${y + 8}" r="11" fill="#1F2527"></circle>` + strokePaths(rCircle(70, y + 8, 22, { seed: 10 + i }), i < 2 ? C.orange : T.chalk, 2.2, chalkAttr(0.9))).join('');
  const now = strokePaths(rPath('M18 150 Q40 150 56 140', { seed: 4 }).concat([arrowHead(57, 139, -0.6, 7)]), T.chalk, 2, chalkAttr(0.85));
  const labels = pts.map(([d, s, y], i) => `${hand(d, 21, i < 2 ? C.orange : T.chalk, `left: 94px; top: ${y - 6}px`)}${hand(s, 17, T.chalkMuted, `left: 94px; top: ${y + 14}px`)}`).join('');
  const what = [[190, 'if Q: the call carries −1.7'], [320, 'if out: we ping you —<br>start Meyers (12p)'], [390, 'locked: graded Tue']].map(([y, t]) => hand(t, 17, T.chalk, `left: 238px; top: ${y - 4}px; line-height: 1.05`)).join('');
  const inner = `${chalkSvg(w, h, spine + dots + now)}
<div style="position: absolute; left: 14px; top: 10px">${chalkHead('Road to kickoff', { w: 170, size: 24 })}</div>
${hand('now', 17, T.chalkMuted, 'left: 10px; top: 152px')}
${labels}${what}`;
  return flowSheet(`${injHead()}
<div style="position: relative; height: ${h}px">${chalkPanel('left: 0; top: 0', w, h, inner, { yard: false })}</div>
${qHistory()}
${note('Made up: the Wednesday/Thursday split and the alert copy. Real: ESPN’s Q tag (Nov 10), the injury (nflverse: Limited, concussion), the 10:30a inactives and 11a lock, the 77% and −1.7.')}`, { title: 'Injury timeline' });
}
const row8 = {
  item: 'Injury and practice',
  question: 'Opens from a Q tag. Practice week first, or the road to kickoff?',
  variants: [
    { name: 'the practice week', what: 'Wed–Sun practice cells, what Q has meant for WRs, and who on your bench can step in.', ...injA() },
    { name: 'the road to kickoff', what: 'A chalk timeline from practice to kickoff, with what Film Room does at each stop.', ...injB() },
  ],
};

// ---------- 9 · The game ----------
const OWN = { 1: 'LT', 2: 'LLT', 3: 'KTT', 4: 'JST', 5: 'HUZI', 6: '666', 7: 'CCS', 8: 'DDT', 9: 'BkB', 10: 'WIN' };
function gameSheet() {
  const hours = [['7a', 41, 6, 10], ['8a', 42, 7, 10], ['9a', 43, 8, 20], ['10a', 44, 8, 20], ['11a', 45, 9, 15]];
  const wx = `<div style="display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px">${hours.map(([h, t, wd, r], i) => `<div style="border-radius: 10px; padding: 8px 4px; text-align: center; background: ${i === 1 || i === 2 ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)'}; display: flex; flex-direction: column; gap: 3px">${mono(h, { size: 10, color: i === 1 ? T.ink : T.muted, w: i === 1 ? 700 : 500 })}${cond(`${t}°`, 20, { w: 700 })}${mono(`${wd} mph`, { size: 9.5, color: T.sub })}${mono(`${r}% rain`, { size: 9.5 })}</div>`).join('')}</div>`;
  const status = (g) => (g.report ? `<span style="display: inline-flex; align-items: center; height: 20px; padding: 0 7px; border-radius: 4px; background: rgba(255,159,10,0.14); box-shadow: inset 3px 0 0 ${C.orange}; color: ${C.orange}; font-family: ${T.cond}; font-size: 14px; font-weight: 700; text-transform: uppercase">${g.report}</span>` : g.practice ? mono(`${PRACTICE[g.practice]}${g.injury ? ' · ' + g.injury.toLowerCase() : ''}`, { size: 9.5, color: T.sub }) : '');
  const ppl = (team) => D.game.filter((g) => g.nfl === team).map((g) => `<div style="display: grid; grid-template-columns: 38px minmax(0, 1fr) auto 30px; gap: 10px; align-items: center; padding: 7px 0; border-top: 1px solid ${T.line}">
    ${face(g.name, g.pid, 38, g.owner === 1 ? `box-shadow: 0 0 0 2px ${T.you}` : '')}
    <span style="display: flex; flex-direction: column; gap: 1px; min-width: 0">${cond(g.name, 18, { w: 700, color: g.owner === 1 ? T.ink : T.sub })}${mono(`${g.pos} · ${g.owner === 1 ? 'yours' : OWN[g.owner]}${g.slot === 20 ? ' · bench' : ''}`, { size: 10, color: g.owner === 1 ? '#B3A9FF' : T.muted })}</span>
    ${status(g)}${logo(OWN[g.owner], 28)}
  </div>`).join('');
  return flowSheet(`${sheetHead({ eyebrow: 'Game · week 10', title: 'Lions vs Patriots', sub: 'Sun Nov 15 · 8:30a CT · Allianz Arena, Munich' })}
${trio([['DET implied', '26.5', 'favored by 2.5', C.green], ['NE implied', '24.0', 'total 50.5'], ['Lock', '7:30a', 'for Jameson']])}
${mod({ title: 'Weather at kickoff', tag: 'in', tagText: 'In the call · QB, K', sub: 'Open to the sky over the field; the roof covers the stands. nflverse lists it as a dome; our stadium table overrides it.', body: `${wx}${mono('No flag: wind under 15 mph, no snow', { size: 10, color: T.sub })}`, evidence: 'ESPN under-adjusts for wind: −0.09 a mph for QBs, −0.065 for WRs (day-ahead forecasts, 2018–24). The candidate rule uses it for QBs and kickers.', source: 'Open-Meteo day-ahead forecast, as known at the lock' })}
${mod({ title: 'Pace', tag: 'ctx', body: trio([['DET plays', '64', 'a game, 5th'], ['NE plays', '61', 'a game, 17th'], ['Pass rate', '+3%', 'DET over expected']]), evidence: 'Pace and pass rate over expected didn’t beat ESPN for RB/WR/TE (2018–24).' })}
${mod({ title: 'Everyone in it from your league', sub: `${D.game.length} players and D/STs, who has them, and this week’s report. Yours ringed.`, body: `${sec('Lions')}<div>${ppl('DET')}</div>${sec('Patriots')}<div>${ppl('NE')}</div>` })}
${note('Real: the kickoff, DET −2.5 and 50.5 (week 10 close, nflverse), every player, who has them (ESPN through week 9; NFL teams from week 10 rosters) and the injury report (week 10). Made up: the hourly forecast and pace. Opens from any kickoff chip on This Week, Matchup or a case.')}`, { title: 'Game' });
}
const row9 = { item: 'The game', question: 'One NFL game on one sheet: the line, the weather over the kickoff window, pace, and everyone from your league in it. Anything missing?', variants: [{ name: 'the game sheet', what: 'One column on purpose: say what is missing or wrong.', ...gameSheet() }] };

// ---------- 10 · Role over the weeks ----------
function roleSheet() {
  const { a, b } = R9D.case;
  const weeks = [5, 6, 7, 8, 9];
  const RZ = { a: [0, null, 1, 1, 0], b: [1, 0, null, 0, 1] };
  const measures = [['Snaps', 'snapPct', '%', 100], ['Target share', 'tgtShare', '%', 40], ['Air-yard share', 'airShare', '%', 70], ['Targets', 'targets', '', 12], ['Red-zone targets', 'rz', '', 3]];
  const lane = (vals, max, col, y, h) => { const w = 220, dx = w / 4; let d = '', dots = ''; vals.forEach((v, i) => { const x = i * dx; if (v == null) { dots += `<circle cx="${x}" cy="${y + h}" r="2.4" fill="none" stroke="${T.muted}"></circle>`; return; } const yy = y + h - (Math.min(v, max) / max) * h; d += `${d ? 'L' : 'M'}${x} ${yy.toFixed(1)} `; dots += `<circle cx="${x}" cy="${yy.toFixed(1)}" r="3" fill="${col}"></circle>`; }); return `<path d="${d}" fill="none" stroke="${col}" stroke-width="2"></path>${dots}`; };
  const rows = measures.map(([l, k, u, max]) => {
    const va = k === 'rz' ? RZ.a : a[k], vb = k === 'rz' ? RZ.b : b[k];
    const last = (v) => v.filter((x) => x != null).pop();
    return `<div style="display: grid; grid-template-columns: minmax(0, 1fr) 228px; gap: 8px; align-items: center; padding: 8px 0; border-top: 1px solid ${T.line}">
    <span style="display: flex; flex-direction: column; gap: 2px">${cond(l, 17, { w: 700 })}<span>${cond(`${last(va)}${u}`, 20, { w: 800 })}${mono(' vs ', { size: 10 })}${cond(`${last(vb)}${u}`, 18, { w: 700, color: T.muted })}</span>${k === 'rz' ? mono('made up', { size: 9.5, color: C.orange }) : ''}</span>
    <svg width="228" height="46" aria-hidden="true" style="display: block; overflow: visible"><g transform="translate(4 0)">${lane(vb, max, 'rgba(242,242,240,0.35)', 4, 36)}${lane(va, max, T.ink, 4, 36)}</g></svg>
  </div>`;
  }).join('');
  return flowSheet(`${sheetHead({ back: 'Case', eyebrow: 'Role · clip 03 · weeks 5–9', title: 'Jameson’s role vs Meyers’s', sub: 'How much of each offense runs through them, week by week' })}
${sigLine({ name: 'Role · being tested', pts: CASE.role, why: `Snaps ${CASE.snapA}% vs ${CASE.snapB}%, air yards ${CASE.airA}% vs ${CASE.airB}% over their last 4 games`, conf: 'nflverse · thru week 9' })}
${mod({ title: 'By week', tag: 'test', sub: 'White: Jameson. Gray: Meyers. Hollow: a bye.', body: `<div style="display: grid; grid-template-columns: minmax(0, 1fr) 228px; gap: 8px">${'<span></span>'}<div style="display: flex; justify-content: space-between; padding: 0 2px 0 4px">${weeks.map((w) => mono(`wk ${w}`, { size: 9.5 })).join('')}</div></div>${rows}`, evidence: 'Reported: snap share and target share predict the next month beyond points scored (partial r about +0.2). Not yet tested against ESPN (P2).', source: 'nflverse snap counts and stats · free, in season, the next day' })}
${mod({ title: 'Routes run', tag: 'paid', body: text('Route participation (how often he runs a route when the QB drops back) is the best role number, but it’s free only after the season. Live, it needs a paid feed.', { size: 13.5 }), source: 'Free: nflverse participation, after the season · live: PFF, Fantasy Points Data' })}
${note('Real: snaps, targets, target and air-yard shares, weeks 5–9 (round 9’s data). Made up: red-zone targets, and the Role line’s +1.4.')}`, { title: 'Role' });
}
const row10 = { item: 'Role over the weeks', question: 'Opens from the Role rows on the case. Week by week, both players: is this the view?', variants: [{ name: 'the role sheet', what: 'One column on purpose: say what is missing or wrong.', ...roleSheet() }] };

const ROWS = [row1, row2, row3, row4, row5, row6, row7, row8, row9, row10];
const NOTES = {
  real: [
    'Real: New England’s and Tennessee’s 2024 WR points allowed, adjusted, with intervals; the 0.22 carry-over (224 team-seasons, 2018–24); New England’s 2024 coverage shells, man rate, routes, target grid and pass rush; Jameson’s 2024 targets by route, zone and coverage (all nflverse, 2024, shown as an example). New England’s week 10 injury rows and Garrett Wilson’s (nflverse, 2026 week 10). Week 10 closing lines (nflverse). Week 11 line snapshots (our job, Nov 17). Every evidence line (our backtests 2018–24, or a cited source). The 77% of questionable WRs active (2018–24). The league players in DET–NE and who has them.',
    'Made up: the case’s signals and Film Room numbers, every line before the close, every prop, the consensus, Kalshi, the Sleeper and FantasyPros numbers, red-zone share, forecasts and pace, the spreads behind the chance to outscore, the Wednesday/Thursday practice split, red-zone targets, and alert copy.',
  ].join('\n\n'),
  missing: [
    'Not drawn this round:',
    '• Slot vs outside: no free source has alignment. Drawn only as a locked module.',
    '• D/ST and K cases: your roster holds one D/ST and one K, so there is no D/ST or K call to make until you hold two (or we add streaming, which is a pickup feature).',
    '• Live coverage and routes: free data comes after the season, so in season these modules need a paid feed or show last season.',
    '• Props over time: paid history, on hold.',
  ].join('\n'),
};

module.exports = { ROWS, NOTES, families };
