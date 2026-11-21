// Round 17 · Matchup as a full page (Nov 21). Luis's calls: full pages from This Week down (This Week
// → the Player case → each detail, ‹ to go back), Matchup only this round, and 2–3 whole pages to
// pick from instead of rows of variants. Coverage shows last season, labeled; route-by-route defense
// numbers are dropped (noise in the Nov 17 test).
// The call is real: DeVonta Smith (FLEX, PHI vs PIT) or Jameson Williams (bench, DET vs TB), week 11.
// Data: r17/r17.json (r17_data.py). Real: ESPN's projections and kickoffs, the Nov 20 game lines, the
// week 11 injury report. Every matchup number is a 2024 stand-in (2025 and 2026 weeks 1–9 stay held
// out until the backtest's confirm run).
const fs = require('fs');
const path = require('path');
const K = require('./core');
const R7 = require('./r7');
const R10 = require('./r10');
const X = require('./k14');
const Q = require('./k16');
const { C, glassBg } = K;
const { T, families, mono } = R7;
const { cond, f1 } = R10;
const { GLASS_CARD } = X;
const { sg, text, tx, tag, mod, note, backPill, face } = Q;

const D = JSON.parse(fs.readFileSync(path.join(K.S, 'r17/r17.json'), 'utf8'));
const [SM, JW] = D.pairs;
const PID = { 'DeVonta Smith': 4241478, 'Jameson Williams': 4426388 };
const SHORT = { 'DeVonta Smith': 'Smith', 'Jameson Williams': 'Jameson' };
const CITY = { PIT: 'Pittsburgh', TB: 'Tampa Bay', PHI: 'Philadelphia', DET: 'Detroit' };
const LG = D.lg;
const PRACTICE = { 'Did Not Participate In Practice': 'DNP', 'Limited Participation in Practice': 'Limited', 'Full Participation in Practice': 'Full' };
const STAND = `${D.standIn} stand-in`;
const PAD = '62px 18px 130px';

// ---------- the numbers ----------
const tpg = (p) => p.me.targets / p.me.games;
const lgMan = LG.cov.man / 100;
function derive(p) {
  const mix = p.cov.man / 100;
  const ppt = (m) => m * p.me.MAN_COVERAGE.ppt + (1 - m) * p.me.ZONE_COVERAGE.ppt;
  const covFit = (ppt(mix) - ppt(lgMan)) * tpg(p);
  const cells = Object.entries(p.grid).map(([k, c]) => {
    const [depth, side] = k.split('_');
    const lg = LG.grid[k].ppt;
    return { depth, side, mine: c.mine, mineN: c.mineN, def: c.def.ppt, n: c.def.n, lg, diff: c.def.ppt == null ? 0 : c.def.ppt - lg };
  });
  const gridFit = cells.reduce((s, c) => s + (c.mine / 100) * c.diff, 0) * tpg(p);
  const eff = (p.espn.proj * p.wr.shrunk) / LG.wr; // his share of the shrunk WR allowance
  const out = p.out.filter((r) => r.report_status);
  return { ...p, covFit, cells, gridFit, eff, outList: out, short: SHORT[p.name], city: CITY[p.opp] };
}
const A = derive(SM), B = derive(JW);
// color is direction for your pick (Smith is in your lineup): green helps him, red helps Jameson
const forPick = (x, eps = 0.05) => (Math.abs(x) < eps ? T.sub : x > 0 ? C.green : C.red);
const ordinal = (n) => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
const kick = (p) => new Date(p.espn.kickoff_ct).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Chicago' }).replace(':00', '').replace(' PM', 'p').replace(' AM', 'a');
const LINES = D.lines;
const lineFor = (p) => LINES[Object.keys(LINES).find((k) => k.includes(p.team) && k !== 'fetched_at')];
const implied = (p) => lineFor(p).implied[p.team];
const NET = A.eff - B.eff;
// the game that moves a defense's number most, and the number without it
function bigGame(p) {
  const g = p.wr.games, d = g.map((r) => r.pts - r.exp), i = d.reduce((bi, x, j) => (Math.abs(x) > Math.abs(d[bi]) ? j : bi), 0);
  const without = (d.reduce((s, x) => s + x, 0) - d[i]) / (d.length - 1);
  return { opp: g[i].opp, diff: d[i], without };
}
const outs = (p) => p.outList.filter((r) => r.report_status === 'Out' || r.report_status === 'Doubtful').length;
const OUT_LEAN = (outs(A) - outs(B)) * 0.15; // a short-handed defense helps the receiver facing it
const whoOf = (lean, eps = 0.05) => (Math.abs(lean) < eps ? 'EVEN' : (lean > 0 ? A.short : B.short).toUpperCase());
const selfTag = (p) => (p.self[0] ? `${p.short}: ${(p.self[0].report_primary_injury || p.self[0].practice_primary_injury || 'listed').toLowerCase()}, ${(PRACTICE[p.self[0].practice_status] || '—').toLowerCase()} practice` : `${p.short}: not on the report`);

// ---------- the full page ----------
function fullPage(contentH, content, o = {}) {
  const H = Math.max(932, contentH);
  const fold = H > 932 ? `<div aria-hidden="true" style="position: absolute; left: 0; right: 0; top: 932px; bottom: 0; z-index: 10; background: rgba(0,0,0,0.32); pointer-events: none"></div>
<div aria-hidden="true" style="position: absolute; left: 0; right: 0; top: 931px; z-index: 11; border-top: 2px dashed rgba(255,255,255,0.55)"></div>
<div aria-hidden="true" style="position: absolute; left: 2px; top: 836px; width: 14px; height: 92px; z-index: 11; border-radius: 4px; background: #F2F2F0; display: flex; align-items: center; justify-content: center"><span style="transform: rotate(-90deg); white-space: nowrap; color: #111; font-family: ${T.mono}; font-size: 8.5px; font-weight: 700; letter-spacing: 0.8px; text-transform: uppercase">End of screen</span></div>` : '';
  const inner = `<svg aria-hidden="true" width="430" height="${H}" style="position: absolute; left: 0; top: 0; pointer-events: none"><rect width="430" height="${H}" filter="url(#grain)" opacity="0.07"></rect></svg>
<main aria-label="${o.title || 'Page'}" style="position: relative; padding: ${PAD}; display: flex; flex-direction: column; gap: 14px">${content}</main>
<div style="position: absolute; left: 0; top: 0; width: 430px; height: 932px; z-index: 9; pointer-events: none">${K.tabBar(0, { tint: 'rgba(24,24,26,0.6)' })}</div>
${fold}`;
  return { body: R7.phoneH(`${X.DEFS}${inner}`, H), h: H };
}
const flowPage = (content, o = {}) => ({ flow: `<div style="display: flex; flex-direction: column; gap: 14px">${content}</div>`, pad: PAD, wrap: (h) => fullPage(h, content, o) });
const pageHead = (o) => `<div style="display: flex; flex-direction: column; gap: 6px">
  <div style="margin-bottom: 10px">${backPill(o.back)}</div>
  ${o.eyebrow ? mono(o.eyebrow, { size: 10.5 }) : ''}
  ${cond(o.title, o.size || 34, { lh: 0.98, style: 'white-space: normal' })}
  ${o.sub ? text(o.sub, { size: 14.5 }) : ''}
</div>`;
const standInNote = () => note(`Real: ESPN’s projections and kickoffs, the game lines (Odds API, ${LINES.fetched_at.slice(5, 10).replace('-', '/')}, median of 9 books) and the week 11 injury report (nflverse). Every matchup number is ${D.standIn}, as a stand-in: the app would show this season’s points allowed and last season’s (2025) coverage, but those seasons stay held out until the backtest’s final check.`);
const srcLine = (t) => `<span style="font-family: ${T.mono}; font-size: 10px; letter-spacing: 0.6px; line-height: 1.5; text-transform: uppercase; color: ${T.muted}">${t}</span>`;
const chevron = `<svg width="8" height="14" viewBox="0 0 9 15" aria-hidden="true" style="flex-shrink: 0"><path d="M1.5 1.5 L7.5 7.5 L1.5 13.5" fill="none" stroke="rgba(242,242,240,0.5)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg>`;

// ---------- modules, one player ----------
// a 95% interval on a −12..+12 scale, the shrunk value ticked
function intervalSvg(p, w = 362) {
  const x = (v) => 14 + ((Math.max(-12, Math.min(12, v)) + 12) / 24) * (w - 28);
  const [lo, hi] = p.wr.ci, m = p.wr.adj, s = p.wr.shrunk, col = forPick(p === A ? m : -m, 0.3);
  const ticks = [-10, -5, 0, 5, 10].map((v) => tx(x(v), 58, v === 0 ? '0' : sg(v, 0), { anchor: 'middle', size: 10 })).join('');
  return `<svg role="img" aria-label="${p.city}: ${sg(m)} a game, 95% interval ${sg(lo)} to ${sg(hi)}, shrunk ${sg(s)}" width="${w}" height="64" style="display: block; overflow: visible">
  <line x1="${x(0)}" y1="4" x2="${x(0)}" y2="44" stroke="rgba(255,255,255,0.28)" stroke-dasharray="3 3"></line>
  <line x1="${x(lo)}" y1="22" x2="${x(hi)}" y2="22" stroke="${col}" stroke-width="3" stroke-linecap="round" opacity="0.55"></line>
  <circle cx="${x(m)}" cy="22" r="7" fill="${col}"></circle>
  <path d="M${x(s)} 9 V35" stroke="${T.ink}" stroke-width="2.4"></path>
  ${tx(x(s), 6, 'SHRUNK ' + sg(s), { anchor: 'middle', size: 9.5, fill: T.ink })}
  ${ticks}
</svg>`;
}
// each 2024 game: what that offense's WRs usually score vs what they did against this defense
function gameStrip(p, w = 362, h = 92, o = {}) {
  const g = p.wr.games, bw = (w - 8) / g.length, mid = h / 2, sc = 1.1;
  const bars = g.map((r, i) => {
    const d = r.pts - r.exp, hh = Math.min(mid - 6, Math.abs(d) * sc), col = forPick(p === A ? d : -d, 0.5);
    const y = d >= 0 ? mid - hh : mid;
    return `<rect x="${(4 + i * bw + 1.5).toFixed(1)}" y="${y.toFixed(1)}" width="${(bw - 3).toFixed(1)}" height="${Math.max(1.5, hh).toFixed(1)}" rx="2" fill="${col}" opacity="0.85"></rect>${o.labels === false ? '' : tx(4 + i * bw + bw / 2, h + 10, r.opp, { anchor: 'middle', size: 7.5 })}`;
  }).join('');
  const big = g.reduce((a, r) => (Math.abs(r.pts - r.exp) > Math.abs(a.pts - a.exp) ? r : a));
  return `<svg role="img" aria-label="${p.city}'s ${D.standIn} games: WR points minus that offense's usual" width="${w}" height="${h + 14}" style="display: block; overflow: visible">
  <line x1="0" y1="${mid}" x2="${w}" y2="${mid}" stroke="rgba(255,255,255,0.25)"></line>${bars}
</svg>${text(`Above the line: that offense’s WRs scored more than usual against ${p.city}. Biggest: ${big.opp}, ${sg(big.pts - big.exp)}.`, { size: 13 })}`;
}
function allowedMod(p, o = {}) {
  return mod({
    title: o.title || 'Points allowed to WRs', tag: 'ctx', tagText: 'Context, not in the call',
    sub: `Each game, what an offense’s receivers scored against ${p.city}, minus what they score against everyone else.`,
    body: `<div style="display: flex; align-items: baseline; gap: 10px">${cond(sg(p.wr.adj), 44, { w: 800, color: forPick(p === A ? p.wr.adj : -p.wr.adj, 0.3) })}${text(`a game vs usual · ${ordinal(p.wr.rankAdj)} most of 32`, { size: 14, color: T.ink })}</div>
${intervalSvg(p)}${o.strip === false ? '' : gameStrip(p)}`,
    evidence: `${p.wr.n} games is a small sample: a defense’s number in one half-season predicts the other half only weakly (×${D.rel.toFixed(2)}), so the app shrinks ${sg(p.wr.adj)} to ${sg(p.wr.shrunk)} for all of a team’s WRs, about ${sg(p.eff)} for ${p.short}. Tested Nov 17: nudging ESPN by it won 50.4% of disagreements, no gain.`,
    source: `nflverse weekly stats · ${STAND}; the app uses this season`,
  });
}
const pctBar = (label, v, lgv, sub) => `<div style="display: grid; grid-template-columns: 92px minmax(0, 1fr) 44px; gap: 8px; align-items: center">${mono(label, { size: 10.5, color: T.ink })}<div style="position: relative; height: 14px; border-radius: 7px; background: rgba(255,255,255,0.07)"><div style="position: absolute; left: 0; top: 0; bottom: 0; width: ${v}%; border-radius: 7px; background: rgba(242,242,240,0.78)"></div><div style="position: absolute; top: -3px; bottom: -3px; left: ${lgv}%; width: 2px; background: ${T.chalk || '#EDEDE4'}"></div></div>${cond(Math.round(v) + '%', 17, { w: 700, style: 'text-align: right' })}</div>${sub ? `<div style="margin: -4px 0 0 100px">${mono(sub, { size: 9.5 })}</div>` : ''}`;
function coverageMod(p, o = {}) {
  const sh = Object.entries(p.cov.shell).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k.replace('COVER_', 'Cover ').replace('2_MAN', '2-Man')} ${Math.round(v)}%`).join(' · ');
  const man = p.me.MAN_COVERAGE, zone = p.me.ZONE_COVERAGE;
  return mod({
    title: o.title || 'Coverage · last season', tag: 'ctx', tagText: 'Context · tested',
    sub: `How often ${p.city} plays man, and how ${p.short} does against man and zone.`,
    body: `${pctBar(p.opp + ' man', p.cov.man, LG.cov.man, `league ${Math.round(LG.cov.man)}% (the tick) · ${sh}`)}
<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px">
  <div style="display: flex; flex-direction: column; gap: 2px">${mono(`${p.short} vs man`, { size: 10 })}${cond(man.ppt.toFixed(2), 26, { w: 800 })}${mono(`PPR a target · ${man.n} tgts`, { size: 9.5 })}</div>
  <div style="display: flex; flex-direction: column; gap: 2px">${mono(`${p.short} vs zone`, { size: 10 })}${cond(zone.ppt.toFixed(2), 26, { w: 800 })}${mono(`PPR a target · ${zone.n} tgts`, { size: 9.5 })}</div>
</div>
<div style="display: flex; justify-content: space-between; align-items: baseline; padding-top: 8px; border-top: 1px solid ${T.line}">${text(`Fit against ${p.city}’s mix, before shrinking`, { size: 14, color: T.ink })}${cond(sg(p.covFit) + ' a game', 20, { w: 800, color: forPick(p === A ? p.covFit : -p.covFit) })}</div>`,
    evidence: 'A defense’s man rate holds up from one half-season to the next (r 0.76), and receivers have a modest man/zone tilt. Tested Nov 17: it didn’t beat ESPN.',
    source: `NGS participation via nflverse · published after each season · last season would be 2025; ${STAND}`,
  });
}
function gridSvg(p, w = 362) {
  const cw = (w - 8) / 3, ch = 66;
  const cell = (c, i) => {
    const col = i % 3, row = c.depth === 'deep' ? 0 : 1, x = 4 + col * cw, y = 4 + row * (ch + 6);
    const tint = c.def == null ? 'rgba(255,255,255,0.04)' : forPick(p === A ? c.diff : -c.diff, 0.12) === T.sub ? 'rgba(255,255,255,0.06)' : forPick(p === A ? c.diff : -c.diff, 0.12) === C.green ? 'rgba(48,209,88,0.2)' : 'rgba(255,84,104,0.2)';
    return `<rect x="${x.toFixed(1)}" y="${y}" width="${(cw - 6).toFixed(1)}" height="${ch}" rx="10" fill="${tint}"></rect>
${tx(x + 10, y + 18, `${c.depth} ${c.side}`.toUpperCase(), { size: 9 })}
${tx(x + 10, y + 42, c.def == null ? '—' : sg(c.diff, 2), { cond: true, size: 22, fill: T.ink })}
${tx(x + 10, y + 58, `${Math.round(c.mine)}% of his · n ${c.n}`, { size: 8.5 })}`;
  };
  const order = [['deep', 'left'], ['deep', 'middle'], ['deep', 'right'], ['short', 'left'], ['short', 'middle'], ['short', 'right']].map(([d, s]) => p.cells.find((c) => c.depth === d && c.side === s));
  return `<svg role="img" aria-label="${p.city} PPR per WR target against the league by area of the field" width="${w}" height="${2 * ch + 14}" style="display: block">${order.map(cell).join('')}</svg>`;
}
function gridMod(p, o = {}) {
  return mod({
    title: o.title || 'Where the ball goes', tag: 'ctx',
    sub: `PPR a WR target that ${p.city} gave up in each area, against the league. Under each: ${p.short}’s share of his targets there.`,
    body: `${gridSvg(p)}<div style="display: flex; justify-content: space-between; align-items: baseline; padding-top: 8px; border-top: 1px solid ${T.line}">${text('Weighted by where he’s targeted, before shrinking', { size: 14, color: T.ink })}${cond(sg(p.gridFit) + ' a game', 20, { w: 800, color: forPick(p === A ? p.gridFit : -p.gridFit) })}</div>`,
    evidence: 'Deep = 15+ air yards. Per-area allowances don’t carry from one half-season to the next (r 0.02): mostly a few big plays.',
    source: `nflverse play-by-play · free in season · ${STAND}`,
  });
}
const rushRow = (label, v, lgv, rank, unit) => `<div style="display: grid; grid-template-columns: minmax(0, 1fr) 58px 92px; gap: 8px; align-items: baseline; padding: 7px 0; border-top: 1px solid ${T.line}"><span style="display: flex; flex-direction: column; gap: 1px">${text(label, { size: 14.5, color: T.ink })}${mono(unit, { size: 9.5 })}</span>${cond(v, 20, { w: 800, style: 'text-align: right' })}<span style="text-align: right">${mono(`lg ${lgv}`, { size: 10 })}<br>${mono(rank, { size: 10 })}</span></div>`;
function rushMod(p, o = {}) {
  const r = p.rush;
  return mod({
    title: o.title || 'Pass rush', tag: 'ctx',
    body: `<div>${rushRow('Pressure', `${Math.round(r.pressure.def)}%`, `${Math.round(LG.rush.pressure)}%`, `${ordinal(r.pressure.rank)} of 32`, 'of dropbacks')}${rushRow('Blitz, 5+ rushers', `${Math.round(r.blitz.def)}%`, `${Math.round(LG.rush.blitz)}%`, `${ordinal(r.blitz.rank)} of 32`, 'of dropbacks')}${rushRow('Time to throw', r.ttt.def.toFixed(2), LG.rush.ttt.toFixed(2), `${ordinal(r.ttt.rank)} of 32`, 'seconds · 1st = quickest')}</div>`,
    evidence: 'More pressure means quicker, shorter throws. Context: it didn’t move ESPN’s misses for WRs.',
    source: `pressure, time to throw: participation, after the season · blitz: FTN charting, in season · ${STAND}`,
  });
}
const STATUS = { Out: C.red, Doubtful: C.red, Questionable: '#FF9F0A' };
function outRows(p) {
  if (!p.outList.length) return text('Nobody on the defense’s report.', { size: 14 });
  return `<div>${p.outList.map((r) => `<div style="display: grid; grid-template-columns: 34px minmax(0, 1fr) auto; gap: 8px; align-items: center; padding: 7px 0; border-top: 1px solid ${T.line}">${mono(r.position, { size: 10.5, color: T.ink })}<span style="display: flex; flex-direction: column; gap: 1px">${text(r.full_name, { size: 15, color: T.ink, w: 600 })}${mono(`${r.report_primary_injury || r.practice_primary_injury || ''} · Fri ${PRACTICE[r.practice_status] || '—'}`, { size: 9.5 })}</span><span style="font-family: ${T.cond}; font-size: 15px; font-weight: 800; letter-spacing: 0.4px; text-transform: uppercase; color: ${STATUS[r.report_status] || T.sub}">${r.report_status}</span></div>`).join('')}</div>`;
}
function outMod(p, o = {}) {
  return mod({ title: o.title || `Who’s out for ${p.city}`, tag: 'ctx', body: outRows(p), evidence: 'Inactives come out 90 minutes before kickoff, before the lock; Film Room rechecks then.', source: 'nflverse injury report · week 11 · real' });
}
function sigLine(o) {
  const col = forPick(o.pts, 0.05);
  return `<div style="display: grid; grid-template-columns: 18px minmax(0, 1fr) auto; gap: 3px 8px; align-items: baseline; padding: 11px 14px; border-radius: 14px; ${GLASS_CARD}">
  <span style="font-family: ${T.cond}; font-size: 18px; font-weight: 800; color: ${col}">${Math.abs(o.pts) < 0.05 ? '●' : o.pts > 0 ? '▲' : '▼'}</span>
  <span style="display: flex; flex-direction: column; gap: 3px; min-width: 0">${cond(o.name, 19, { w: 700 })}<span style="font-size: 13.5px; line-height: 1.32; color: ${T.sub}">${o.why}</span>${mono(o.conf, { size: 10 })}</span>
  ${cond(sg(o.pts), 24, { w: 700, color: col })}
</div>`;
}
const otherSide = (p) => `<a href="#" style="display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 16px; ${GLASS_CARD}; text-decoration: none">${face(p.name, PID[p.name], 40, 'filter: grayscale(1) brightness(0.9); opacity: 0.8')}<span style="display: flex; flex-direction: column; gap: 2px; flex: 1; min-width: 0">${mono('The other side of the call', { size: 10 })}${cond(`${p.short} vs ${p.city}`, 21, { w: 700 })}${text(`${p.city} ${sg(p.wr.adj)} to WRs (${ordinal(p.wr.rankAdj)}), ${Math.round(p.cov.man)}% man`, { size: 13 })}</span>${chevron}</a>`;

// ---------- the Player case, as a full page (context, not a choice) ----------
function tapeRow(o) {
  // a bar leaning toward the player the row favors; positive = Smith
  const w = 120, lean = Math.max(-1, Math.min(1, o.lean)), col = forPick(o.lean, 0.08);
  const bar = `<svg aria-hidden="true" width="${w}" height="10" style="display: block"><line x1="${w / 2}" y1="0" x2="${w / 2}" y2="10" stroke="rgba(255,255,255,0.3)"></line><rect x="${lean >= 0 ? w / 2 - lean * (w / 2) : w / 2}" y="2" width="${Math.abs(lean) * (w / 2)}" height="6" rx="3" fill="${col}"></rect></svg>`;
  return `<a href="#" style="display: grid; grid-template-columns: 64px minmax(0, 1fr) 64px 10px; gap: 8px; align-items: center; padding: 10px 0; border-top: 1px solid ${T.line}; text-decoration: none; ${o.hi ? 'position: relative' : ''}">
  ${cond(o.a, 21, { w: 800, color: o.lean > 0.08 ? T.ink : T.sub })}
  <span style="display: flex; flex-direction: column; align-items: center; gap: 4px">${mono(o.label, { size: 10, color: T.ink })}${bar}${o.sub ? mono(o.sub, { size: 8.5 }) : ''}</span>
  ${cond(o.b, 21, { w: 800, color: o.lean < -0.08 ? T.ink : T.sub, style: 'text-align: right' })}
  ${chevron}
</a>`;
}
function caseFace(p, started) {
  const g = started ? '' : 'filter: grayscale(1) brightness(0.9); opacity: 0.8';
  return `<div style="display: flex; flex-direction: column; align-items: center; gap: 4px; text-align: center; flex: 1; min-width: 0">${face(p.name, PID[p.name], 84, g)}${cond(p.name, 20, { w: 700 })}${mono(`${p.team} ${p.espn.home ? 'vs' : '@'} ${p.opp} · ${started ? 'in your FLEX' : 'on your bench'}`, { size: 9.5 })}<span style="display: flex; align-items: baseline; gap: 4px">${cond(f1(p.espn.proj), 34, { w: 800, color: started ? T.ink : T.sub })}${mono('ESPN', { size: 9.5 })}</span></div>`;
}
function caseRows(hiMatchup) {
  const secHead = (t, r) => `<div style="display: flex; justify-content: space-between; align-items: baseline; margin-top: 10px">${mono(t, { color: T.ink, w: 700, size: 11 })}${mono(r, { size: 9.5 })}</div>`;
  return `<section style="border-radius: 16px; ${GLASS_CARD}; padding: 6px 14px 4px">
  ${secHead('Market', 'real · Nov 20 lines')}
  ${tapeRow({ label: 'Team points, implied', a: f1(implied(A)), b: f1(implied(B)), lean: (implied(A) - implied(B)) / 12, sub: `${A.team} ${sg(lineFor(A).spread_home, 1)} · ${B.team} ${sg(lineFor(B).spread_home, 1)}` })}
  ${secHead('Role', STAND)}
  ${tapeRow({ label: 'Snaps', a: A.me.snapPct + '%', b: B.me.snapPct + '%', lean: (A.me.snapPct - B.me.snapPct) / 30 })}
  ${tapeRow({ label: 'Targets a game', a: f1(tpg(A)), b: f1(tpg(B)), lean: (tpg(A) - tpg(B)) / 3 })}
  ${secHead('Matchup', STAND)}
  <div style="${hiMatchup ? 'margin: 0 -8px; padding: 0 8px; border-radius: 12px; box-shadow: inset 0 0 0 2px rgba(255,255,255,0.85)' : ''}">${tapeRow({ label: 'WR pts vs usual', a: sg(A.wr.adj), b: sg(B.wr.adj), lean: (A.wr.adj - B.wr.adj) / 8, sub: `${A.opp} ${ordinal(A.wr.rankAdj)} · ${B.opp} ${ordinal(B.wr.rankAdj)}` })}</div>
  ${secHead('Health', 'real · week 11')}
  ${tapeRow({ label: 'Injury tag', a: A.self[0]?.report_status || 'Active', b: B.self[0]?.report_status || 'Active', lean: 0, sub: selfTag(A) })}
</section>`;
}
function casePage() {
  const content = `${pageHead({ back: 'This Week', eyebrow: `Player case · FLEX · ${kick(A)} CT · locks ${kick(A).replace('12p', '11a')}`, title: 'Smith or Jameson?', sub: `ESPN starts Smith by ${f1(A.espn.proj - B.espn.proj)}. Film Room makes no call yet: its rule isn’t frozen.` })}
<div style="display: flex; gap: 12px; padding: 14px 8px; border-radius: 18px; ${GLASS_CARD}">${caseFace(A, true)}${caseFace(B, false)}</div>
${caseRows(true)}`;
  return flowPage(content, { title: 'Player case' });
}

// ---------- Matchup A · one player vs his defense ----------
function pageA() {
  const content = `${pageHead({ back: 'Case', eyebrow: `Matchup · FLEX · WR · ${kick(A)} CT`, title: `${A.short} vs ${A.city}`, sub: `${A.city}’s pass defense against wide receivers, and how ${A.short} fits it.` })}
${sigLine({ name: 'Matchup · context', pts: A.eff, why: `${A.city} holds WRs ${f1(-A.wr.adj)} a game under what offenses usually score (${ordinal(A.wr.rankAdj)} most of 32). Shrunk for the small sample, that’s about ${sg(A.eff)} for ${A.short}.`, conf: `${A.wr.n} games · shrunk ×${D.rel.toFixed(2)} · ${STAND}` })}
${allowedMod(A)}
${coverageMod(A)}
${gridMod(A)}
${rushMod(A)}
${outMod(A)}
${otherSide(B)}
${standInNote()}`;
  return flowPage(content, { title: 'Matchup A' });
}

// ---------- Matchup B · both players, side by side ----------
function duoHead() {
  const col = (p, started) => `<div style="display: flex; flex-direction: column; align-items: center; gap: 3px; flex: 1; min-width: 0; text-align: center">${face(p.name, PID[p.name], 64, started ? '' : 'filter: grayscale(1) brightness(0.9); opacity: 0.8')}${cond(p.short, 20, { w: 700 })}${mono(`vs ${p.city}`, { size: 10, color: T.ink })}</div>`;
  return `<div style="display: flex; align-items: center; gap: 8px; padding: 14px 8px; border-radius: 18px; ${GLASS_CARD}">${col(A, true)}${cond('vs', 18, { color: T.muted })}${col(B, false)}</div>`;
}
function duoRow(o) {
  const lean = Math.max(-1, Math.min(1, o.lean)), col = forPick(o.lean, 0.08), w = 140;
  const bar = `<svg aria-hidden="true" width="${w}" height="10" style="display: block"><line x1="${w / 2}" y1="0" x2="${w / 2}" y2="10" stroke="rgba(255,255,255,0.3)"></line><rect x="${lean >= 0 ? w / 2 - lean * (w / 2) : w / 2}" y="2" width="${Math.abs(lean) * (w / 2)}" height="6" rx="3" fill="${col}"></rect></svg>`;
  return `<div style="display: flex; flex-direction: column; gap: 8px; padding: 12px 0; border-top: 1px solid ${T.line}">
  <div style="display: flex; justify-content: space-between; align-items: baseline">${cond(o.label, 19, { w: 700 })}${tag(o.tag || 'ctx', o.tagText)}</div>
  <div style="display: grid; grid-template-columns: minmax(0, 1fr) ${w}px minmax(0, 1fr); gap: 8px; align-items: center">
    <span style="display: flex; flex-direction: column; gap: 1px">${cond(o.a, 24, { w: 800, color: o.lean > 0.08 ? T.ink : T.sub })}${mono(o.aSub || '', { size: 9.5 })}</span>
    <span style="display: flex; justify-content: center">${bar}</span>
    <span style="display: flex; flex-direction: column; gap: 1px; align-items: flex-end; text-align: right">${cond(o.b, 24, { w: 800, color: o.lean < -0.08 ? T.ink : T.sub })}${mono(o.bSub || '', { size: 9.5 })}</span>
  </div>
  ${o.below || ''}
  ${o.why ? text(o.why, { size: 13 }) : ''}
</div>`;
}
const miniStrip = (p) => gameStrip(p, 175, 54, { labels: false }).replace(/<span[^>]*>Above the line[\s\S]*?<\/span>$/, '');
function pageB() {
  const sumLean = NET;
  const content = `${pageHead({ back: 'Case', eyebrow: `Matchup · FLEX · WR · ${kick(A)} CT`, title: 'Each against his defense', sub: `Left: ${A.short} vs ${A.city}. Right: ${B.short} vs ${B.city}. A bar leans toward the receiver the read favors.` })}
${duoHead()}
<section style="border-radius: 16px; ${GLASS_CARD}; padding: 2px 14px 10px">
${duoRow({ label: 'WR points vs usual', tagText: 'Context', a: sg(A.wr.adj), b: sg(B.wr.adj), aSub: `${ordinal(A.wr.rankAdj)} of 32 · ${A.wr.ci.map((v) => sg(v)).join(' to ')}`, bSub: `${ordinal(B.wr.rankAdj)} of 32 · ${B.wr.ci.map((v) => sg(v)).join(' to ')}`, lean: (A.wr.adj - B.wr.adj) / 8,
    below: `<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px">${miniStrip(A)}${miniStrip(B)}</div>`,
    why: `What receivers scored against each defense in ${D.standIn}, game by game, minus their usual. ${B.city}’s number leans on one game: ${bigGame(B).opp}, ${sg(bigGame(B).diff)}; without it, ${sg(bigGame(B).without)}.` })}
${duoRow({ label: 'Man coverage · last season', tagText: 'Context · tested', a: Math.round(A.cov.man) + '%', b: Math.round(B.cov.man) + '%', aSub: `fit ${sg(A.covFit)} a game`, bSub: `fit ${sg(B.covFit)} a game`, lean: (A.covFit - B.covFit) / 1.5, why: `League ${Math.round(LG.cov.man)}%. Fit, before shrinking: each receiver’s PPR a target against man and zone, weighted by his defense’s mix, against an average defense. Jameson’s man/zone split rests on ${B.me.MAN_COVERAGE.n} man targets.` })}
${duoRow({ label: 'Where the ball goes', tagText: 'Context', a: sg(A.gridFit) + ' /g', b: sg(B.gridFit) + ' /g', aSub: `deep middle ${A.cells.find((c) => c.depth === 'deep' && c.side === 'middle').def.toFixed(2)} a tgt`, bSub: `deep middle ${B.cells.find((c) => c.depth === 'deep' && c.side === 'middle').def.toFixed(2)} a tgt`, lean: (A.gridFit - B.gridFit) / 1.5, why: 'What each defense gave up by area, weighted by where each receiver is targeted, before shrinking. Mostly a few big plays.' })}
${duoRow({ label: 'Pass rush', tagText: 'Context', a: Math.round(A.rush.pressure.def) + '%', b: Math.round(B.rush.pressure.def) + '%', aSub: `pressure · ${ordinal(A.rush.pressure.rank)}`, bSub: `pressure · ${ordinal(B.rush.pressure.rank)}`, lean: (B.rush.pressure.def - A.rush.pressure.def) / 10, why: `Blitz ${Math.round(A.rush.blitz.def)}% vs ${Math.round(B.rush.blitz.def)}% (league ${Math.round(LG.rush.blitz)}%). Tampa Bay sends five or more on more than a third of dropbacks.` })}
${duoRow({ label: 'Who’s out on defense', tagText: 'Real · week 11', a: `${outs(A)} out`, b: `${outs(B)} out`, aSub: `${A.outList.length - outs(A)} questionable`, bSub: `${B.outList.length - outs(B)} questionable`, lean: OUT_LEAN,
    below: `<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px">${[A, B].map((p) => `<div style="display: flex; flex-direction: column; gap: 3px">${p.outList.map((r) => text(`<b style="color: ${STATUS[r.report_status] || T.sub}; font-weight: 700">${r.report_status}</b> ${r.full_name}, ${r.position}`, { size: 12.5 })).join('')}</div>`).join('')}</div>` })}
</section>
${sigLine({ name: `Leans ${Math.abs(sumLean) < 0.05 ? 'neither' : sumLean > 0 ? A.short : B.short} · context`, pts: sumLean, why: `Points allowed is the only read Film Room would turn into points: ${sg(A.eff)} for ${A.short}, ${sg(B.eff)} for ${B.short} after shrinking. The rest is shown, not counted.`, conf: `not in the call · tested Nov 17 · ${STAND}` })}
${note('Tap a row to open its detail (the modules on page A, for both players).')}
${standInNote()}`;
  return flowPage(content, { title: 'Matchup B' });
}

// ---------- Matchup C · summary, then a section per read ----------
function readLine(o) {
  const col = forPick(o.lean, 0.05);
  return `<a href="#" style="display: grid; grid-template-columns: 18px minmax(0, 1fr) auto 10px; gap: 8px; align-items: baseline; padding: 10px 0; border-top: 1px solid ${T.line}; text-decoration: none">
  <span style="font-family: ${T.cond}; font-size: 17px; font-weight: 800; color: ${col}">${Math.abs(o.lean) < 0.05 ? '●' : o.lean > 0 ? '▲' : '▼'}</span>
  <span style="display: flex; flex-direction: column; gap: 2px; min-width: 0">${cond(o.title, 18, { w: 700 })}${text(o.line, { size: 13.5 })}</span>
  ${mono(o.who, { size: 10, color: col === T.sub ? T.muted : col })}
  ${chevron}
</a>`;
}
const secTitle = (t, s) => `<div style="display: flex; flex-direction: column; gap: 2px; margin-top: 10px">${cond(t, 26, { w: 800 })}${s ? text(s, { size: 13.5 }) : ''}</div>`;
function pageC() {
  const lead = NET > 0.05 ? A.short : NET < -0.05 ? B.short : 'neither';
  const summary = `<section style="border-radius: 18px; ${GLASS_CARD}; padding: 14px 14px 6px; display: flex; flex-direction: column; gap: 4px">
  <div style="display: flex; justify-content: space-between; align-items: baseline">${mono('The read', { color: T.ink, w: 700, size: 11 })}${tag('ctx', 'Context, not in the call')}</div>
  <div style="display: flex; align-items: baseline; gap: 10px; margin: 4px 0 6px">${cond(`Leans ${lead}`, 34, { w: 800, color: forPick(NET, 0.05) })}${cond(`${sg(NET)} for ${A.short}`, 22, { w: 700, color: T.sub })}</div>
  ${readLine({ title: 'Points allowed', line: `${B.city} gives WRs ${sg(B.wr.adj)} a game, ${A.city} ${sg(A.wr.adj)}. Without its ${bigGame(B).opp} game, ${B.city}’s is ${sg(bigGame(B).without)}.`, lean: (A.wr.adj - B.wr.adj) / 8, who: whoOf((A.wr.adj - B.wr.adj) / 8) })}
  ${readLine({ title: 'Coverage · last season', line: `${A.city} ${Math.round(A.cov.man)}% man, ${B.city} ${Math.round(B.cov.man)}%. Fits ${sg(A.covFit)} and ${sg(B.covFit)} a game.`, lean: (A.covFit - B.covFit) / 1.5, who: whoOf((A.covFit - B.covFit) / 1.5) })}
  ${readLine({ title: 'Where the ball goes', line: `Weighted by their targets: ${sg(A.gridFit)} for ${A.short}, ${sg(B.gridFit)} for ${B.short}.`, lean: (A.gridFit - B.gridFit) / 1.5, who: whoOf((A.gridFit - B.gridFit) / 1.5) })}
  ${readLine({ title: 'Pass rush', line: `${B.city} pressures more (${ordinal(B.rush.pressure.rank)}) and blitzes more (${ordinal(B.rush.blitz.rank)}): quicker, shorter throws.`, lean: (B.rush.pressure.def - A.rush.pressure.def) / 10, who: whoOf((B.rush.pressure.def - A.rush.pressure.def) / 10) })}
  ${readLine({ title: 'Who’s out', line: `${B.city}: ${B.outList.map((r) => `${r.full_name.split(' ').slice(-2).join(' ')} ${r.report_status.toLowerCase()}`).join(', ')}. ${A.city}: ${A.outList.map((r) => `${r.full_name.split(' ').slice(-1)} ${r.report_status.toLowerCase()}`).join(', ')}.`, lean: OUT_LEAN, who: whoOf(OUT_LEAN) })}
  ${text('Tested Nov 17: none of these reads beat ESPN’s projection, so they explain the game but don’t move the call.', { size: 13, style: 'padding: 8px 0 6px; border-top: 1px solid ' + T.line })}
</section>`;
  const content = `${pageHead({ back: 'Case', eyebrow: `Matchup · FLEX · WR · ${kick(A)} CT`, title: 'The matchups', sub: `${A.short} vs ${A.city} and ${B.short} vs ${B.city}: the short version first, then each read.` })}
${summary}
${secTitle('Points allowed to WRs', 'What receivers scored against each defense, minus their usual.')}
${allowedMod(A, { title: `${A.city} · for ${A.short}`, strip: true })}
${allowedMod(B, { title: `${B.city} · for ${B.short}`, strip: true })}
${secTitle('Coverage · last season')}
${coverageMod(A, { title: `${A.city} · for ${A.short}` })}
${coverageMod(B, { title: `${B.city} · for ${B.short}` })}
${secTitle('Where the ball goes')}
${gridMod(A, { title: `${A.city} · for ${A.short}` })}
${gridMod(B, { title: `${B.city} · for ${B.short}` })}
${secTitle('Pass rush')}
${rushMod(A, { title: A.city })}
${rushMod(B, { title: B.city })}
${secTitle('Who’s out')}
${outMod(A)}
${outMod(B)}
${standInNote()}`;
  return flowPage(content, { title: 'Matchup C' });
}

const BOARDS = [
  { file: 'P17-Case.dc.html', title: 'Round 17 · The Player case as a full page (context, not a choice)', label: 'Context, not a choice: the Player case as a full page', what: 'Round 9’s decided case keeps its look; only the frame changes: a full page with ‹ This Week instead of a sheet with ✕. Each row opens its own page; the outlined Matchup row opens A, B or C.', v: casePage() },
  { file: 'M17-A.dc.html', title: 'Round 17 · Matchup A — one player vs his defense', label: 'A · One player vs his defense', what: `${A.short} vs ${A.city}, cleaned up from round 16: the read, then a module per measure. The other player is one tap away at the bottom.`, v: pageA() },
  { file: 'M17-B.dc.html', title: 'Round 17 · Matchup B — both players side by side', label: 'B · Both, side by side', what: 'Each receiver against his own defense, row by row, like the case’s tale of the tape. A bar leans toward the receiver the read favors.', v: pageB() },
  { file: 'M17-C.dc.html', title: 'Round 17 · Matchup C — the read first, then a section each', label: 'C · The read first', what: 'A short summary (where it leans and why, one line per read), then a full section per read with both defenses.', v: pageC() },
];
const NOTES = {
  real: `What is real: the call (Smith in your FLEX, Jameson on the bench, ESPN ${f1(A.espn.proj)} vs ${f1(B.espn.proj)}), the kickoffs, the game lines (Odds API, Nov 20, median of 9 books: PHI ${sg(lineFor(A).spread_home, 1)}, total ${lineFor(A).total}; DET ${sg(lineFor(B).spread_home, 1)}, total ${lineFor(B).total}) and the week 11 injury reports.\n\nStand-ins: every matchup number is ${D.standIn} (nflverse). The app would show this season’s points allowed and last season’s (2025) coverage, but 2025 and 2026 weeks 1–9 stay held out until the backtest’s final check.\n\nMade up: nothing else; the shrinking factor (×${D.rel.toFixed(2)}) is the 2018–2024 split-half reliability.`,
};

module.exports = { BOARDS, NOTES, families };
