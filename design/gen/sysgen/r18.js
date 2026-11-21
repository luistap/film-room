// Round 18 · One row per page (Nov 21). Luis liked round 16's visuals better than round 17's, so this
// round remixes the pieces he named, one row per app page, 2–3 complete full-page versions each:
//   1 Matchup    row 1 B's field chart ("where his targets go"), the "where he wins" routes chart
//                (row 1 C's Routes tab, row 2 C), row 1 C's summary-with-tabs layout in one version;
//   2 Game line  row 4 A (charts with numbered news markers);
//   3 Props      row 5 A (market points over the week, the lines underneath);
//   4 Injury     row 8 A (the practice week, what Q has meant, where he fits);
//   5 The game   row 9 (line, weather by hour, pace, everyone from the league in it).
// Every page is a full page (‹ back, tab bar), not a sheet. Routes are back as context, labeled last
// season and noisy. The market is drawn as if on a paid Odds API plan (a snapshot every 2 hours,
// props), anchored on the real free-plan snapshots.
// Data: r18/r18.json (r18_data.py) with r17/r17.json inside. Real: the week 11 call (Smith in the
// FLEX, Jameson on the bench), ESPN's and Sleeper's projections, the seven stored line snapshots,
// the week 11 injury reports, the league's rosters, the Philadelphia forecast. 2024 stand-ins: every
// matchup number and pace. Made up: line steps between and after the real snapshots, every prop,
// the practice-day split.
const fs = require('fs');
const path = require('path');
const K = require('./core');
const R7 = require('./r7');
const R10 = require('./r10');
const X = require('./k14');
const Q = require('./k16');
const F = require('./c_film');
const { C, glassBg, rPath, rLine, rCircle, strokePaths, arrowHead, logo } = K;
const { T, families, mono, chalkPanel, chalkSvg, chalkAttr, chalkHead } = R7;
const { cond, f1 } = R10;
const { GLASS_CARD } = X;
const { sg, text, tx, tag, mod, note, backPill } = Q;

const D = JSON.parse(fs.readFileSync(path.join(K.S, 'r18/r18.json'), 'utf8'));
const R17 = D.r17, LG = R17.lg;
const PAD = '62px 18px 130px';
const STAND = `${R17.standIn} stand-in`;
const ordinal = (n) => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
const chevron = `<svg width="8" height="14" viewBox="0 0 9 15" aria-hidden="true" style="flex-shrink: 0"><path d="M1.5 1.5 L7.5 7.5 L1.5 13.5" fill="none" stroke="rgba(242,242,240,0.5)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg>`;
const hand = (t, size, col, style = '') => `<div style="position: absolute; font-family: ${T.hand}; font-size: ${size}px; font-weight: 700; line-height: 1.05; color: ${col}; white-space: nowrap; ${style}">${t}</div>`;
const sec = (t, r = '') => `<div style="display: flex; justify-content: space-between; align-items: baseline; margin-top: 4px">${mono(t, { color: T.ink, w: 700, size: 11 })}${r ? mono(r, { size: 10 }) : ''}</div>`;
const trio = (cells) => `<div style="display: grid; grid-template-columns: repeat(${cells.length}, minmax(0, 1fr)); gap: 8px">${cells.map(([l, v, s, col]) => `<div style="display: flex; flex-direction: column; gap: 3px; min-width: 0">${mono(l, { size: 10 })}${cond(v, 26, { w: 700, color: col || T.ink })}${s ? mono(s, { size: 10, color: T.sub }) : ''}</div>`).join('')}</div>`;

// ---------- faces (round 18's uploads first) ----------
const HEADS18 = {
  4428850: '142c21b68eb3007ca4bada9aef444093', 4870795: '9c7e590334776de47194eb8719ebfd22', 3121023: 'af844381762b833afaaae1c174674f8e',
  4569987: '0063db2bdce4e7e620e3d17811e804e4', 4038815: '9edf847355bcc8621198a86db4d889bc', 4047650: 'd06c33885fdfd8d09680ffd128c0160f',
  4685261: 'b20b4aee11643e907a0938ace47a30fe', 17372: '8f1ad1109ffcea689ea85f5c23c6dcae', dst_pit: 'cef6eea02cc89f52609010e32fb15253',
};
const PID = { 'DeVonta Smith': 4241478, 'Jameson Williams': 4426388, 'Rachaad White': 4697815, 'Chuba Hubbard': 4241416, 'Emmett Johnson': 4832955, 'Javonte Williams': 4361579, 'Kenneth Walker III': 4567048, 'Chris Boswell': 17372 };
function face(name, pid, size, style = '') {
  pid = pid || PID[name];
  const id = name === 'Steelers D/ST' ? HEADS18.dst_pit : HEADS18[pid];
  if (id) return `<img src="${K.blob(id)}" alt="" style="width: ${size}px; height: ${size}px; border-radius: 50%; object-fit: ${/D\/ST/.test(name) ? 'contain' : 'cover'}; object-position: 50% 12%; background: #1C1C1F; flex-shrink: 0; display: block; ${/D\/ST/.test(name) ? `padding: ${Math.round(size * 0.12)}px; box-sizing: border-box;` : ''} ${style}">`;
  return Q.face(name, pid, size, style);
}
const GRAY = 'filter: grayscale(1) brightness(0.9); opacity: 0.8';

// ---------- the two receivers ----------
const ROUTE_NAME = { 'QUICK OUT': 'quick out', 'HITCH/CURL': 'hitch/curl', SLANT: 'slant', 'IN/DIG': 'dig', 'SHALLOW CROSS/DRAG': 'drag', 'DEEP OUT': 'deep out', GO: 'go', POST: 'post', CORNER: 'corner', SCREEN: 'screen', SWING: 'swing', WHEEL: 'wheel' };
const CITY = { PIT: 'Pittsburgh', TB: 'Tampa Bay', PHI: 'Philadelphia', DET: 'Detroit' };
const lgMan = LG.cov.man / 100;
function derive(p, i) {
  const tpg = p.me.targets / p.me.games;
  const mix = p.cov.man / 100, ppt = (m) => m * p.me.MAN_COVERAGE.ppt + (1 - m) * p.me.ZONE_COVERAGE.ppt;
  const cells = ['deep_left', 'deep_middle', 'deep_right', 'short_left', 'short_middle', 'short_right'].map((k) => {
    const c = p.grid[k], [depth, side] = k.split('_'), lg = LG.grid[k].ppt;
    return { k, depth, side, mine: c.mine, mineN: c.mineN, def: c.def.ppt, n: c.def.n, lg, diff: c.def.ppt == null ? 0 : c.def.ppt - lg };
  });
  const routes = D.routes[p.name].map((r) => ({ ...r, name: ROUTE_NAME[r.route], diff: r.def.ppt == null ? 0 : r.def.ppt - r.lg.ppt }));
  const o = {
    ...p, i, tpg, cells, routes, short: p.name === 'DeVonta Smith' ? 'Smith' : 'Jameson', city: CITY[p.opp],
    covFit: (ppt(mix) - ppt(lgMan)) * tpg,
    gridFit: cells.reduce((s, c) => s + (c.mine / 100) * c.diff, 0) * tpg,
    routeFit: routes.reduce((s, r) => s + (r.mine / 100) * r.diff, 0) * tpg,
    eff: (p.espn.proj * p.wr.shrunk) / LG.wr,
    outList: p.out.filter((r) => r.report_status),
    sleeper: D.sleeper[p.name],
  };
  return o;
}
const A = derive(R17.pairs[0], 0), B = derive(R17.pairs[1], 1);
// color follows your lineup: green helps Smith (in your FLEX), red helps Jameson
const forPick = (x, eps = 0.05) => (Math.abs(x) < eps ? T.sub : x > 0 ? C.green : C.red);
const helps = (p, v) => (p === A ? v : -v); // a number good for p, as seen from your lineup
const tint = (col, a) => (col === C.green ? `rgba(48,209,88,${a})` : col === C.red ? `rgba(255,84,104,${a})` : `rgba(255,255,255,${a * 0.5})`);
const kickCT = '12p', LOCK_CT = '11a';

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
// several fixed screens of one page, captioned, in one board (tab layouts)
function screens(list) {
  const cap = (t, y) => `<div style="position: absolute; left: 0; right: 0; top: ${y}px; height: 44px; display: flex; align-items: center; padding-left: 18px; background: ${T.bg}; z-index: 30">${mono(t, { color: T.ink, w: 700, size: 11 })}</div>`;
  const H = list.length * (44 + 932);
  const body = list.map(([t, content], i) => `${cap(t, i * 976)}<div style="position: absolute; left: 0; top: ${i * 976 + 44}px; width: 430px; height: 932px; overflow: hidden">${fullPage(932, content).body}</div>`).join('');
  return { h: H, body: `<div style="width: 430px; height: ${H}px; position: relative; overflow: hidden; background: ${T.bg}; font-family: ${X.FONT}">${body}</div>` };
}
const pageHead = (o) => `<div style="display: flex; flex-direction: column; gap: 6px">
  <div style="margin-bottom: 10px">${backPill(o.back)}</div>
  ${o.eyebrow ? mono(o.eyebrow, { size: 10.5 }) : ''}
  ${cond(o.title, o.size || 34, { lh: 0.98, style: 'white-space: normal' })}
  ${o.sub ? text(o.sub, { size: 14.5 }) : ''}
</div>`;
function sigLine(o) {
  const col = forPick(o.pts, 0.05);
  return `<div style="display: grid; grid-template-columns: 18px minmax(0, 1fr) auto; gap: 3px 8px; align-items: baseline; padding: 11px 14px; border-radius: 14px; ${GLASS_CARD}">
  <span style="font-family: ${T.cond}; font-size: 18px; font-weight: 800; color: ${col}">${Math.abs(o.pts) < 0.05 ? '●' : o.pts > 0 ? '▲' : '▼'}</span>
  <span style="display: flex; flex-direction: column; gap: 3px; min-width: 0">${cond(o.name, 19, { w: 700 })}<span style="font-size: 13.5px; line-height: 1.32; color: ${T.sub}">${o.why}</span>${mono(o.conf, { size: 10 })}</span>
  ${cond(sg(o.pts), 24, { w: 700, color: col })}
</div>`;
}
const matchupSig = (p) => sigLine({ name: 'Matchup · context', pts: helps(p, Math.abs(p.eff) < 0.05 ? 0 : p.eff),
  why: `${p.city} ${p.wr.adj >= 0 ? 'gives WRs' : 'holds WRs'} ${f1(Math.abs(p.wr.adj))} a game ${p.wr.adj >= 0 ? 'over' : 'under'} what offenses usually score (${ordinal(p.wr.rankAdj)} most). Shrunk for the small sample: about ${sg(p.eff)} for ${p.short}.`,
  conf: `${p.wr.n} games · shrunk ×${R17.rel.toFixed(2)} · ${STAND}` });

// ---------- 1 · the field chart: where his targets go (round 16 row 1 B) ----------
function rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
function fitField(p, o = {}) {
  const w = 394, h = 372, L = 34, R = 380, topY = 52, losY = 300, mid = 176, cw = (R - L) / 3;
  const order = p.cells; // deep l/m/r, short l/m/r
  const zone = (c, i) => {
    const col = i % 3, row = i < 3 ? 0 : 1, x0 = L + col * cw, y0 = row ? mid : topY, y1 = row ? losY : mid;
    const cc = forPick(helps(p, c.diff), 0.1);
    const fill = cc === T.sub ? '' : `<rect x="${x0 + 2}" y="${y0 + 2}" width="${cw - 4}" height="${y1 - y0 - 4}" fill="${tint(cc, 0.1)}"></rect>`;
    const r = rng(17 + i * 7 + p.i * 31);
    const dots = Array.from({ length: c.mineN }, () => `<circle cx="${(x0 + 12 + r() * (cw - 24)).toFixed(1)}" cy="${(y0 + 40 + r() * (y1 - y0 - 52)).toFixed(1)}" r="3.1" fill="${T.chalk}" ${chalkAttr(0.85)}></circle>`).join('');
    return fill + dots;
  };
  const lines = [...rLine(L, losY, R, losY, { seed: 3, roughness: 0.7 }), ...rLine(L, mid, R, mid, { seed: 4, roughness: 0.9 }),
    ...rLine(L + cw, topY, L + cw, losY, { seed: 5, roughness: 0.9 }), ...rLine(L + 2 * cw, topY, L + 2 * cw, losY, { seed: 6, roughness: 0.9 })];
  const labels = order.map((c, i) => {
    const col = i % 3, row = i < 3 ? 0 : 1, x0 = L + col * cw, y0 = row ? mid : topY;
    const cc = forPick(helps(p, c.diff), 0.1);
    return hand(sg(c.diff, 2).replace('0.', '.'), 24, cc === T.sub ? T.chalk : cc, `left: ${x0 + 8}px; top: ${y0 + 4}px`) + hand(`${c.mineN}`, 17, T.chalkMuted, `left: ${x0 + cw - 30}px; top: ${y0 + 8}px; text-align: right; width: 22px`);
  }).join('');
  // the cell he lives in, and what the defense does there
  const top = order.reduce((a, c) => (c.mine > a.mine ? c : a));
  const ti = order.indexOf(top), tcx = L + ((ti % 3) + 0.5) * cw, tcy = ti < 3 ? (topY + mid) / 2 : mid + 70;
  const verdict = top.diff > 0.1 ? `${p.opp} is soft there` : top.diff < -0.1 ? `${p.opp} is tough there` : `${p.opp} is average there`;
  const left = ti % 3 === 0; // annotate on the side of his busiest area; the legend goes opposite
  const ax = left ? L : 290;
  const sx = left ? L + 58 : ax - 6, sy = losY + 10, ex = tcx + (left ? 14 : -4), ey = ti < 3 ? mid - 16 : losY - 16;
  const arrow = strokePaths(rPath(`M${sx} ${sy} Q${(sx + ex) / 2 + (left ? 10 : -10)} ${(sy + ey) / 2 + 6} ${ex} ${ey}`, { seed: 8 }).concat([arrowHead(ex, ey, Math.atan2(ey - sy, ex - sx), 9)]), T.chalk, 2, chalkAttr(0.9));
  const qb = strokePaths(rCircle(L + 1.5 * cw, losY + 26, 26, { seed: 9 }), T.chalk, 2, chalkAttr(0.8));
  const inner = `${chalkSvg(w, h, `${order.map(zone).join('')}${strokePaths(lines, T.chalk, 1.6, chalkAttr(0.5))}${qb}${arrow}`)}
<div style="position: absolute; left: 14px; top: 10px">${chalkHead(o.title || 'Where his targets go', { w: 200, size: 24 })}</div>
${hand(`${p.short} · vs ${p.opp}`, 17, T.chalkMuted, 'right: 14px; top: 16px')}
${hand('deep', 18, T.chalkMuted, `left: 2px; top: ${(topY + mid) / 2 - 10}px; transform: rotate(-90deg)`)}${hand('short', 18, T.chalkMuted, `left: -2px; top: ${(mid + losY) / 2 - 10}px; transform: rotate(-90deg)`)}
${labels}
${hand('QB', 15, T.chalkMuted, `left: ${L + 1.5 * cw - 9}px; top: ${losY + 18}px`)}
${hand(`he lives here,<br>${verdict}`, 18, T.chalk, `left: ${ax}px; top: ${losY + 22}px; line-height: 1`)}
${[`● one ${R17.standIn} target`, 'number: PPR a target vs league', 'corner: his targets'].map((t, k) => hand(t, 15, T.chalkMuted, `${left ? 'right: 14px; text-align: right' : `left: ${L}px`}; top: ${losY + 12 + k * 18}px`)).join('')}`;
  return `<div style="position: relative; height: ${h}px">${chalkPanel('left: 0; top: 0', w, h, inner, { yard: false })}</div>`;
}
// the fit tape (round 16 row 1 B): his number left, the defense's right, a bar for the fit
function fitTape(p) {
  const pick = (arr, n) => [...arr].sort((a, b) => Math.abs(b.fit) - Math.abs(a.fit)).slice(0, n);
  const cellRows = pick(p.cells.map((c) => ({ l: `${c.depth} ${c.side}`, a: `${Math.round(c.mine)}%`, as: 'of his tgts', b: sg(c.diff, 2), bs: `/ tgt vs lg · n ${c.n}`, fit: (c.mine / 100) * c.diff * p.tpg })), 3);
  const routeRows = pick(p.routes.filter((r) => r.mineN >= 4).map((r) => ({ l: r.name, a: `${Math.round(r.mine)}%`, as: 'of his tgts', b: sg(r.diff, 2), bs: `/ tgt vs lg · n ${r.def.n}`, fit: (r.mine / 100) * r.diff * p.tpg })), 4);
  const rows = [{ l: 'Man coverage', a: p.me.MAN_COVERAGE.ppt.toFixed(2), as: 'per tgt vs man', b: `${Math.round(p.cov.man)}%`, bs: `man · lg ${Math.round(LG.cov.man)}%`, fit: p.covFit }, ...cellRows, ...routeRows];
  const html = rows.map((r) => {
    const col = forPick(helps(p, r.fit), 0.04), len = Math.min(1, Math.abs(r.fit) / 0.4) * 150;
    return `<div style="position: relative; display: grid; grid-template-columns: minmax(0, 1fr) 112px minmax(0, 1fr); align-items: center; height: 50px">
    <span style="text-align: right; padding-right: 6px; display: flex; flex-direction: column; align-items: flex-end">${cond(r.a, 24, { w: 700 })}${mono(r.as, { size: 9.5 })}</span>
    <span style="text-align: center; font-family: ${T.mono}; font-size: 11.5px; font-weight: 700; letter-spacing: 0.8px; color: ${T.sub}; text-transform: uppercase; white-space: normal; line-height: 1.2">${r.l}</span>
    <span style="padding-left: 6px; display: flex; flex-direction: column">${cond(r.b, 24, { w: 700, color: T.sub })}${mono(r.bs, { size: 9.5 })}</span>
    <span style="position: absolute; left: 0; right: 0; bottom: 0; height: 2px; background: rgba(255,255,255,0.05)"></span>
    ${len > 2 ? `<span style="position: absolute; bottom: 0; height: 2px; ${r.fit > 0 ? 'right: 50%' : 'left: 50%'}; width: ${len.toFixed(0)}px; background: ${col}"></span>` : ''}
  </div>`;
  }).join('');
  return `<div style="display: flex; flex-direction: column">
  <div style="display: flex; justify-content: space-between; align-items: end; height: 22px; margin-bottom: 4px">${mono(p.short, { color: T.ink, w: 700 })}${mono('The fit', { size: 11 })}${mono(p.city, { color: T.sub, w: 700 })}</div>
  ${html}
  ${text('The bar leans left when the fit helps him, right when it hurts; length is points a game before shrinking. Routes and coverage are last season’s.', { size: 13 })}
</div>`;
}
// ---------- 2 · where he wins (round 16 row 2 C) ----------
function quadrant(series, o = {}) {
  const w = o.w || 366, h = o.h || 330, x0 = 36, x1 = w - 10, y0 = 24, y1 = h - 54;
  const xmax = Math.max(20, Math.ceil(Math.max(...series.flatMap((s) => s.p.routes.map((r) => r.mine))) / 5) * 5);
  const X_ = (v) => x0 + (Math.min(v, xmax) / xmax) * (x1 - x0), Y_ = (v) => y0 + ((1 - Math.max(-1, Math.min(1, v))) / 2) * (y1 - y0);
  const mid = xmax / 2;
  const two = series.length > 1;
  const dots = series.map((s) => s.p.routes.filter((r) => r.mineN > 0).map((r) => {
    const cx = X_(r.mine), cy = Y_(r.diff), rad = 3 + Math.sqrt(r.def.n) / 1.7;
    let fill, stroke;
    if (two) { fill = s.p === A ? 'rgba(242,242,240,0.75)' : 'rgba(242,242,240,0.06)'; stroke = s.p === A ? T.ink : T.sub; }
    else { const col = forPick(helps(s.p, r.diff), 0.1); fill = col === T.sub ? 'rgba(242,242,240,0.35)' : tint(col, 0.45); stroke = col === T.sub ? T.ink : col; }
    const top3 = [...s.p.routes].sort((a, b) => b.mine - a.mine).slice(0, 3);
    const showLabel = !two || top3.includes(r);
    const name = r.name + (Math.abs(r.diff) > 1 ? (r.diff > 0 ? ' ↑' : ' ↓') : '');
    const flip = cx + rad + 6 + name.length * 6.6 > x1 + 8;
    const lbl = showLabel ? tx(flip ? cx - rad - 4 : cx + rad + 4, cy + 4, name, { size: 10.5, anchor: flip ? 'end' : 'start', fill: two && s.p !== A ? T.sub : T.ink }) : '';
    return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${rad.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="1.4"></circle>${lbl}`;
  }).join('')).join('');
  const topTxt = two ? 'his defense gives it up' : `he runs it, ${series[0].p.opp} gives it up`, botTxt = two ? 'his defense takes it away' : `he runs it, ${series[0].p.opp} takes it away`;
  const gTint = two ? 'rgba(255,255,255,0.035)' : (forPick(helps(series[0].p, 1)) === C.green ? 'rgba(48,209,88,0.07)' : 'rgba(255,84,104,0.07)');
  const rTint = two ? 'rgba(255,255,255,0.015)' : (forPick(helps(series[0].p, -1)) === C.green ? 'rgba(48,209,88,0.07)' : 'rgba(255,84,104,0.07)');
  const topCol = two ? T.sub : forPick(helps(series[0].p, 1)), botCol = two ? T.sub : forPick(helps(series[0].p, -1));
  return `<svg role="img" aria-label="Routes: his share of targets against what his defense gave up on each" width="${w}" height="${h}" style="display: block; overflow: visible">
  <rect x="${X_(mid)}" y="${y0}" width="${x1 - X_(mid)}" height="${Y_(0) - y0}" fill="${gTint}"></rect>
  <rect x="${X_(mid)}" y="${Y_(0)}" width="${x1 - X_(mid)}" height="${y1 - Y_(0)}" fill="${rTint}"></rect>
  <line x1="${x0}" y1="${Y_(0)}" x2="${x1}" y2="${Y_(0)}" stroke="rgba(255,255,255,0.35)"></line>
  <line x1="${X_(mid)}" y1="${y0}" x2="${X_(mid)}" y2="${y1}" stroke="rgba(255,255,255,0.18)" stroke-dasharray="3 3"></line>
  <line x1="${x0}" y1="${y1}" x2="${x1}" y2="${y1}" stroke="rgba(255,255,255,0.18)"></line>
  ${Array.from({ length: xmax / 5 + 1 }, (_, i) => tx(X_(i * 5), y1 + 16, `${i * 5}%`, { anchor: 'middle', size: 10 })).join('')}
  ${[1, 0.5, 0, -0.5, -1].map((v) => tx(x0 - 6, Y_(v) + 4, v === 0 ? '0' : sg(v), { anchor: 'end', size: 10 })).join('')}
  ${tx(x1, y1 + 30, 'his share of targets →', { anchor: 'end', size: 10, fill: T.sub })}
  ${tx(x1, y0 - 10, `▲ ${topTxt}`, { anchor: 'end', size: 10.5, fill: topCol })}
  ${tx(x0, y1 + 46, `▼ ${botTxt}`, { anchor: 'start', size: 10.5, fill: botCol })}
  ${dots}
</svg>`;
}
const routesMod = (p, o = {}) => mod({
  title: o.title || 'Where he wins', tag: 'ctx', tagText: 'Context · last season',
  sub: `Each of ${p.short}’s routes: how often he’s targeted on it, against what ${p.city} gave up on it per WR target.`,
  body: `${quadrant([{ p }])}${text(`Top right is the sweet spot. Dot size: how many WR targets ${p.city} saw on that route (more is surer).`, { size: 13 })}`,
  evidence: `Weighted by his routes: ${sg(p.routeFit)} a game before shrinking. Noisy: a defense’s per-route numbers don’t carry from one half-season to the next (r 0.02). Tested Nov 17: route fit didn’t beat ESPN, so it doesn’t move the call.`,
  source: `NGS participation via nflverse · published after the season · last season would be 2025; ${STAND}`,
});
function fitSum(p) {
  const row = (l, v) => `<div style="display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: 10px; align-items: center; padding: 8px 0; border-top: 1px solid ${T.line}">${cond(l, 18, { w: 700 })}${tag('ctx')}${cond(sg(v), 22, { w: 700, color: forPick(helps(p, v)) })}</div>`;
  return mod({ title: 'The fit, added up', tag: 'ctx', tagText: 'Context · tested', sub: `Points a game for ${p.short}, before shrinking. The three overlap: they are the same ${p.me.targets} targets cut three ways.`,
    body: `<div>${row('Routes', p.routeFit)}${row('Field', p.gridFit)}${row('Coverage', p.covFit)}</div>`,
    evidence: 'Tested Nov 17 on 2018–2024: none of the three beat ESPN on close calls, and points allowed didn’t either. Nothing here moves the call; it explains the game.' });
}
const STATUS_COL = { Out: C.red, Doubtful: C.red, Questionable: C.orange };
const collapsed = (rows) => `<div style="border-radius: 16px; ${GLASS_CARD}; padding: 2px 14px">${rows.map(([t, k, r], i) => `<div style="display: grid; grid-template-columns: minmax(0, 1fr) auto 10px; gap: 10px; align-items: center; padding: 11px 0; ${i ? `border-top: 1px solid ${T.line}` : ''}"><span style="display: flex; flex-direction: column; gap: 2px; min-width: 0">${cond(t, 18, { w: 700 })}<span style="font-size: 13px; color: ${T.sub}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${r}</span></span>${tag(k)}${chevron}</div>`).join('')}</div>`;
const outLine = (p) => (p.outList.length ? p.outList.map((r) => `${r.position} ${r.full_name.split(' ').slice(-1)[0]} ${r.report_status.toLowerCase()}`).join(' · ') : 'nobody tagged');
const restRows = (p) => collapsed([['Points allowed to WRs', 'ctx', `${sg(p.wr.adj)} a game vs usual · ${ordinal(p.wr.rankAdj)} of 32 · ${p.wr.n} games`], ['Pass rush', 'ctx', `Pressure ${Math.round(p.rush.pressure.def)}% (${ordinal(p.rush.pressure.rank)}) · blitz ${ordinal(p.rush.blitz.rank)}`], ['Who’s out', 'ctx', outLine(p)]]);
const standNote = () => note(`Real: ESPN’s and Sleeper’s projections, kickoffs, lines and the week 11 injury report. Matchup numbers are ${R17.standIn} stand-ins: this season (and last season’s routes and coverage) stay held out until the backtest’s final check.`);
const otherSide = (p) => `<a href="#" style="display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 16px; ${GLASS_CARD}; text-decoration: none">${face(p.name, null, 40, GRAY)}<span style="display: flex; flex-direction: column; gap: 2px; flex: 1; min-width: 0">${mono('The other side of the call', { size: 10 })}${cond(`${p.short} vs ${p.city}`, 21, { w: 700 })}${text(`fit ${sg(p.routeFit)} routes · ${sg(p.gridFit)} field · ${sg(p.covFit)} coverage`, { size: 13 })}</span>${chevron}</a>`;
const mEyebrow = `Matchup · FLEX · WR · Sun ${kickCT} CT`;

// Matchup A: one page, the field first, then where he wins
function matchupA() {
  const p = A;
  return flowPage(`${pageHead({ back: 'Case', eyebrow: mEyebrow, title: `${p.short}’s fit`, sub: `${p.city}’s pass defense against wide receivers, drawn on where ${p.short} gets the ball.` })}
${matchupSig(p)}
${fitField(p)}
${fitTape(p)}
${routesMod(p)}
${fitSum(p)}
${restRows(p)}
${otherSide(B)}
${standNote()}`, { title: 'Matchup A' });
}
// Matchup B: summary with tabs (round 16 row 1 C), three screens
const TABS = ['Summary', 'Field', 'Routes', 'Allowed', 'Rush', 'Out'];
const tabs = (sel) => `<div role="tablist" style="display: flex; gap: 6px; overflow: hidden; margin: 0 -18px; padding: 0 18px">${TABS.map((t) => `<button role="tab" aria-selected="${t === sel}" style="height: 34px; padding: 0 13px; border-radius: 17px; flex-shrink: 0; ${t === sel ? `${glassBg('rgba(255,255,255,0.16)')}; color: ${T.ink}; font-weight: 650` : `background: rgba(255,255,255,0.05); color: ${T.sub}; font-weight: 500`}; font-size: 14.5px">${t}</button>`).join('')}</div>`;
function summaryRows(p) {
  const rows = [
    ['Where his targets go', `${Math.round(p.cells.reduce((a, c) => (c.mine > a.mine ? c : a)).mine)}% go ${p.cells.reduce((a, c) => (c.mine > a.mine ? c : a)).depth} ${p.cells.reduce((a, c) => (c.mine > a.mine ? c : a)).side}`, p.gridFit, 'Field'],
    ['Where he wins · last season', (() => { const best = [...p.routes].filter((r) => r.mine >= 8).sort((a, b) => b.diff - a.diff)[0]; return best ? `Best: his ${best.name} (${Math.round(best.mine)}% of targets), ${sg(best.diff, 2)} a target` : 'no route with 8%+'; })(), p.routeFit, 'Routes'],
    ['Coverage · last season', `Man ${Math.round(p.cov.man)}% (lg ${Math.round(LG.cov.man)}%); he’s ${p.me.MAN_COVERAGE.ppt > p.me.ZONE_COVERAGE.ppt ? 'better vs man' : 'better vs zone'}`, p.covFit, ''],
    ['Points allowed to WRs', `${sg(p.wr.adj)} a game vs usual, ${ordinal(p.wr.rankAdj)} of 32`, null, 'Allowed'],
    ['Pass rush', `Pressure ${Math.round(p.rush.pressure.def)}%, ${ordinal(p.rush.pressure.rank)}; blitz ${ordinal(p.rush.blitz.rank)}`, null, 'Rush'],
    ['Who’s out', outLine(p), null, 'Out'],
  ];
  return `<div style="border-radius: 16px; ${GLASS_CARD}; padding: 2px 14px">${rows.map(([t, r, v], i) => `<div style="display: grid; grid-template-columns: minmax(0, 1fr) auto 10px; gap: 10px; align-items: center; padding: 10px 0; ${i ? `border-top: 1px solid ${T.line}` : ''}">
    <span style="display: flex; flex-direction: column; gap: 2px; min-width: 0">${cond(t, 18, { w: 700 })}<span style="font-size: 13px; color: ${T.sub}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${r}</span></span>
    ${v == null ? '<span></span>' : cond(sg(v), 20, { w: 700, color: forPick(helps(p, v)) })}${chevron}
  </div>`).join('')}</div>`;
}
function matchupB() {
  const p = A;
  const head = pageHead({ back: 'Case', eyebrow: mEyebrow, title: `${p.short} vs ${p.city}`, sub: `${p.city}’s pass defense against wide receivers` });
  return screens([
    ['Screen 1 · Summary (opens here)', `${head}${tabs('Summary')}${matchupSig(p)}${summaryRows(p)}${text('Right: points a game for him, before shrinking. Tap a row or a tab.', { size: 13 })}`],
    ['Screen 2 · tap Field', `${head}${tabs('Field')}${fitField(p)}${text(`Weighted by where he’s targeted: ${sg(p.gridFit)} a game before shrinking.`, { size: 13.5, color: T.ink })}`],
    ['Screen 3 · tap Routes', `${head}${tabs('Routes')}${routesMod(p)}`],
  ]);
}
// Matchup C: both receivers on the same charts
function bothTape() {
  const row = (l, a, b, lean, as, bs) => {
    const w = 130, ln = Math.max(-1, Math.min(1, lean)), col = forPick(lean, 0.05);
    return `<div style="display: grid; grid-template-columns: minmax(0, 1fr) ${w}px minmax(0, 1fr); gap: 8px; align-items: center; padding: 10px 0; border-top: 1px solid ${T.line}">
    <span style="display: flex; flex-direction: column">${cond(a, 22, { w: 800, color: lean > 0.05 ? T.ink : T.sub })}${mono(as || '', { size: 9 })}</span>
    <span style="display: flex; flex-direction: column; align-items: center; gap: 4px">${mono(l, { size: 10, color: T.ink })}<svg aria-hidden="true" width="${w}" height="8"><line x1="${w / 2}" y1="0" x2="${w / 2}" y2="8" stroke="rgba(255,255,255,0.3)"></line><rect x="${ln >= 0 ? w / 2 - ln * (w / 2) : w / 2}" y="1" width="${Math.abs(ln) * (w / 2)}" height="6" rx="3" fill="${col}"></rect></svg></span>
    <span style="display: flex; flex-direction: column; align-items: flex-end">${cond(b, 22, { w: 800, color: lean < -0.05 ? T.ink : T.sub })}${mono(bs || '', { size: 9 })}</span>
  </div>`;
  };
  return `<section style="border-radius: 16px; ${GLASS_CARD}; padding: 10px 14px 4px">
  <div style="display: flex; justify-content: space-between; align-items: center">${mono(`${A.short} vs ${A.opp}`, { color: T.ink, w: 700 })}${mono('The fit, a game', { size: 10 })}${mono(`${B.short} vs ${B.opp}`, { color: T.sub, w: 700 })}</div>
  ${row('Routes', sg(A.routeFit), sg(B.routeFit), (A.routeFit - B.routeFit) / 1.5, 'last season', 'last season')}
  ${row('Field', sg(A.gridFit), sg(B.gridFit), (A.gridFit - B.gridFit) / 1.5, 'where he’s targeted', 'where he’s targeted')}
  ${row('Coverage', sg(A.covFit), sg(B.covFit), (A.covFit - B.covFit) / 1.5, `${Math.round(A.cov.man)}% man`, `${Math.round(B.cov.man)}% man`)}
  ${row('WR pts vs usual', sg(A.wr.adj), sg(B.wr.adj), (A.wr.adj - B.wr.adj) / 8, `${ordinal(A.wr.rankAdj)} of 32`, `${ordinal(B.wr.rankAdj)} of 32`)}
  ${text('Before shrinking. The bar leans toward the receiver the read favors.', { size: 12.5, style: 'padding: 6px 0 8px' })}
</section>`;
}
function matchupC() {
  return flowPage(`${pageHead({ back: 'Case', eyebrow: mEyebrow, title: 'Both fits', sub: `${A.short} against ${A.city} and ${B.short} against ${B.city}, on the same charts.` })}
<div style="display: flex; align-items: center; gap: 8px; padding: 12px 8px; border-radius: 18px; ${GLASS_CARD}">${[A, B].map((p) => `<div style="display: flex; flex-direction: column; align-items: center; gap: 3px; flex: 1; text-align: center">${face(p.name, null, 58, p === A ? '' : GRAY)}${cond(p.short, 19, { w: 700 })}${mono(`vs ${p.city}`, { size: 10, color: T.ink })}</div>`).join(cond('vs', 18, { color: T.muted }))}</div>
${bothTape()}
${mod({ title: 'Where they win', tag: 'ctx', tagText: 'Context · last season', sub: `Each receiver’s routes against his own defense. Filled: ${A.short} vs ${A.opp}. Ring: ${B.short} vs ${B.opp}. Labeled when 9%+ of his targets.`,
    body: quadrant([{ p: A }, { p: B }]), evidence: 'Noisy: per-route numbers don’t carry from one half-season to the next (r 0.02). Tested Nov 17: route fit didn’t beat ESPN.', source: `NGS participation via nflverse · ${STAND}` })}
${fitField(A, { title: 'Smith’s targets' })}
${fitField(B, { title: 'Jameson’s targets' })}
${text('Colors follow your lineup: green helps Smith, red helps Jameson.', { size: 13 })}
${collapsed([['Points allowed to WRs', 'ctx', `${A.opp} ${sg(A.wr.adj)} (${ordinal(A.wr.rankAdj)}) · ${B.opp} ${sg(B.wr.adj)} (${ordinal(B.wr.rankAdj)})`], ['Pass rush', 'ctx', `pressure ${A.opp} ${Math.round(A.rush.pressure.def)}% · ${B.opp} ${Math.round(B.rush.pressure.def)}%`], ['Who’s out', 'ctx', `${A.opp}: ${A.outList.length} tagged · ${B.opp}: ${B.outList.length} tagged`]])}
${standNote()}`, { title: 'Matchup C' });
}

// ---------- 3 · the game line over the week (round 16 row 4 A), as if paid ----------
// hours from Tue Nov 17 0:00 CT; lock Sun 11:00a = 131; kickoff 12:00p = 132
const DAYS = [['Tue', 0], ['Wed', 24], ['Thu', 48], ['Fri', 72], ['Sat', 96], ['Sun', 120]];
const T0 = 2, LOCK_T = 131, KICK_T = 132;
const hoursOf = (iso) => (Date.parse(iso) - Date.parse('2026-11-17T06:00:00Z')) / 3.6e6;
const REAL = D.lines.map((s) => ({ ...s, t: hoursOf(s.t) }));
const LAST_REAL = REAL[REAL.length - 1].t;
// made up: where each move landed between real snapshots, and the path after the last one (Fri 9a)
const MOVES = {
  'PIT@PHI': { spread: [[52, 4.5], [104, 4.0]], total: [[45, 37.5], [61, 38.0], [100, 37.5], [118, 37.0]] },
  'TB@DET': { spread: [[20, -7.0], [63, -6.5], [79, -6.0], [110, -6.5]], total: [[8, 45.5], [22, 44.0], [64, 45.5], [112, 46.0]] },
};
function series(game, key) {
  const first = REAL[0][game][key === 'spread' ? 'spread_home' : 'total'];
  const pts = [[T0, first], ...MOVES[game][key]];
  return pts.sort((a, b) => a[0] - b[0]);
}
const valAt = (s, t) => s.filter(([u]) => u <= t).pop()[1];
// check the made-up path agrees with every real snapshot
for (const g of Object.keys(MOVES)) for (const r of REAL) for (const k of ['spread', 'total']) {
  const want = r[g][k === 'spread' ? 'spread_home' : 'total'], got = valAt(series(g, k), r.t);
  if (Math.abs(want - got) > 1e-9) throw new Error(`${g} ${k} at ${r.t.toFixed(1)}h: path ${got}, real ${want}`);
}
function implied(game, home, away) {
  const S = series(game, 'spread'), Tt = series(game, 'total');
  const times = [...new Set([...S, ...Tt].map(([t]) => t))].sort((a, b) => a - b);
  return times.map((t) => [t, valAt(Tt, t) / 2 - valAt(S, t) / 2, valAt(Tt, t) / 2 + valAt(S, t) / 2]);
}
function stepChart(sers, o) {
  const w = o.w || 366, h = o.h || 96, x0 = 34, x1 = w - 6, X_ = (t) => x0 + ((t - T0) / (KICK_T - T0)) * (x1 - x0);
  const Y_ = (v) => 10 + (1 - (v - o.lo) / (o.hi - o.lo)) * (h - 30);
  const path = (s) => { let d = '', prev = null; s.forEach(([t, v]) => { d += prev == null ? `M${X_(t).toFixed(1)} ${Y_(v).toFixed(1)}` : ` H${X_(t).toFixed(1)} V${Y_(v).toFixed(1)}`; prev = v; }); return d + ` H${X_(LOCK_T).toFixed(1)}`; };
  const lines = sers.map((s) => `<path d="${path(s.pts)}" fill="none" stroke="${s.col}" stroke-width="${s.w || 2.2}" ${s.dash ? 'stroke-dasharray="4 3"' : ''}></path><circle cx="${X_(LOCK_T).toFixed(1)}" cy="${Y_(s.pts[s.pts.length - 1][1]).toFixed(1)}" r="3.5" fill="${s.col}"></circle>${(s.real || []).map(([t, v]) => `<circle cx="${X_(t).toFixed(1)}" cy="${Y_(v).toFixed(1)}" r="3.4" fill="#0F0F11" stroke="${s.col}" stroke-width="1.6"></circle>`).join('')}`).join('');
  const days = DAYS.map(([d, t]) => `<line x1="${X_(t)}" y1="6" x2="${X_(t)}" y2="${h - 18}" stroke="rgba(255,255,255,0.06)"></line>${o.axis ? tx(X_(t) + 3, h - 4, d, { size: 10 }) : ''}`).join('');
  const ev = (o.events || []).map(([t, n]) => `<circle cx="${X_(t).toFixed(1)}" cy="${h - 22}" r="7" fill="#0F0F11" stroke="${C.orange}" stroke-width="1.4"></circle>${tx(X_(t), h - 18.5, n, { anchor: 'middle', size: 9.5, fill: C.orange, w: 700 })}`).join('');
  const labels = (o.labels || []).map(([v, t, col]) => tx(x0 - 4, Y_(v) + 4, t, { anchor: 'end', size: 10, fill: col || T.muted })).join('');
  const snaps = o.snaps ? Array.from({ length: Math.floor((LOCK_T - T0) / 2) + 1 }, (_, i) => `<line x1="${X_(T0 + i * 2).toFixed(1)}" y1="${h - 16}" x2="${X_(T0 + i * 2).toFixed(1)}" y2="${h - 13}" stroke="rgba(255,255,255,0.25)"></line>`).join('') : '';
  const nowX = X_(o.now || 0);
  return `<svg role="img" aria-label="${o.label}" width="${w}" height="${h}" style="display: block; overflow: visible">
  ${days}${snaps}
  ${o.now ? `<rect x="${nowX.toFixed(1)}" y="2" width="${(X_(LOCK_T) - nowX).toFixed(1)}" height="${h - 18}" fill="rgba(255,255,255,0.025)"></rect>` : ''}
  <line x1="${X_(LOCK_T)}" y1="2" x2="${X_(LOCK_T)}" y2="${h - 14}" stroke="${T.ink}" stroke-width="1.4"></line>
  ${o.lockLabel ? tx(X_(LOCK_T) - 4, 10, `LOCK ${LOCK_CT.toUpperCase()}`, { anchor: 'end', size: 9.5, fill: T.ink, w: 700 }) : ''}
  ${lines}${labels}${ev}
</svg>`;
}
const realPts = (game, fn) => REAL.map((r) => [r.t, fn(r[game])]);
// the week's news for these games: the real week 11 reports (the hour each landed is made up)
const NEWS = {
  'PIT@PHI': [[44, '1', 'Wed 8p', `PIT LB Nick Herbig doesn’t practice (hip); later questionable`], [56, '2', 'Thu 8a', 'PHI WR Dontayvion Wicks ruled out'], [86, '3', 'Fri 2p', 'Final report: PIT lists 6 questionable, PHI LB Zack Baun out'], [98, '4', 'Sat 2a', 'Forecast: rain likely from 1p CT Sunday']],
  'TB@DET': [[20, '1', 'Tue 8p', 'TB S Antoine Winfield Jr. doesn’t practice (ankle)'], [63, '2', 'Thu 3p', 'Winfield ruled out; DET back to −6.5'], [79, '3', 'Fri 7a', 'TB CB Josh Hayes ruled out (knee)'], [110, '4', 'Sat 2p', 'Total to 46 with no news we found']],
};
const GAMES = { 'PIT@PHI': { home: 'PHI', away: 'PIT', title: 'Steelers at Eagles', who: 'Smith’s game', mine: A }, 'TB@DET': { home: 'DET', away: 'TB', title: 'Buccaneers at Lions', who: 'Jameson’s game', mine: B } };
function newsList(game) {
  return `<div style="display: flex; flex-direction: column">${sec('What moved, and when')}${NEWS[game].map(([, n, when, what]) => `<div style="display: grid; grid-template-columns: 22px 64px minmax(0, 1fr); gap: 8px; align-items: baseline; padding: 6px 0; border-top: 1px solid ${T.line}"><span style="width: 18px; height: 18px; border-radius: 9px; box-shadow: inset 0 0 0 1.4px ${C.orange}; color: ${C.orange}; font-family: ${T.mono}; font-size: 10px; font-weight: 700; display: flex; align-items: center; justify-content: center">${n}</span>${mono(when, { size: 10, color: T.sub })}${text(what, { size: 13.5, color: T.ink })}</div>`).join('')}</div>`;
}
const NOW_T = hoursOf('2026-11-21T10:00:00Z'); // Sat 4a CT, when this round was drawn
function impliedChart(game, o = {}) {
  const g = GAMES[game], IM = implied(game);
  const vals = IM.flatMap(([, a, b]) => [a, b]), lo = Math.floor(Math.min(...vals) - 1), hi = Math.ceil(Math.max(...vals) + 1);
  const homeMine = g.home === g.mine.team;
  const mineIdx = homeMine ? 1 : 2, oppIdx = homeMine ? 2 : 1;
  const realMine = realPts(game, (x) => x.implied[g.mine.team]), realOpp = realPts(game, (x) => x.implied[g.mine.team === g.home ? g.away : g.home]);
  const last = IM[IM.length - 1];
  return stepChart([{ pts: IM.map((r) => [r[0], r[mineIdx]]), col: T.ink, real: realMine }, { pts: IM.map((r) => [r[0], r[oppIdx]]), col: T.muted, dash: true, real: realOpp }],
    { lo, hi, h: o.h || 132, axis: true, lockLabel: true, events: o.events === false ? [] : NEWS[game], snaps: true, now: NOW_T, label: `Implied totals over the week, ${g.title}`, labels: [[last[mineIdx], f1(last[mineIdx]), T.ink], [last[oppIdx], f1(last[oppIdx])]] });
}
const legendLine = (g) => `<div style="display: flex; gap: 14px; flex-wrap: wrap">${mono(`— ${g.mine.team}`, { size: 10, color: T.ink })}${mono(`- - ${g.mine.team === g.home ? g.away : g.home}`, { size: 10 })}${mono('○ a real snapshot', { size: 10 })}${mono('| every 2 hours (paid)', { size: 10 })}${mono('shaded: still to come', { size: 10 })}</div>`;
function lineTop(game) {
  const g = GAMES[game], IM = implied(game), first = IM[0], last = IM[IM.length - 1];
  const mi = g.home === g.mine.team ? 1 : 2, oi = 3 - mi, opp = g.mine.team === g.home ? g.away : g.home;
  const sp = valAt(series(game, 'spread'), LOCK_T), tot = valAt(series(game, 'total'), LOCK_T);
  const ch = (a, b) => `${a - b >= 0 ? '▲' : '▼'} ${f1(Math.abs(a - b))} since Tue`;
  return trio([[`${g.mine.team} implied`, f1(last[mi]), ch(last[mi], first[mi]), last[mi] < last[oi] ? C.red : T.ink], [`${opp} implied`, f1(last[oi]), ch(last[oi], first[oi])], ['Spread · total', `${g.home} ${sg(sp, 1)}`, `total ${tot}`]]);
}
const PAID_NOTE = note(`As if on a paid plan: a snapshot every 2 hours. Real: the 7 snapshots our free job took (○, Tue 2a to Fri 9a, median of 8–9 books) and the week 11 injury reports. Made up: the steps between real snapshots, everything after Fri 9a, and the hour each news item landed.`);
function lineA() {
  const game = 'PIT@PHI', g = GAMES[game];
  return flowPage(`${pageHead({ back: 'Case', eyebrow: 'Market · the game line', title: g.title, sub: `Sun Nov 22 · ${kickCT} CT · Lincoln Financial Field · ${g.who} · lock ${LOCK_CT}` })}
${lineTop(game)}
${mod({ title: 'Implied team totals', tag: 'in', tagText: 'In the call · QB, K, D/ST', sub: `Points each team is expected to score, from the spread and total. ${g.mine.short}’s Eagles in white.`, body: impliedChart(game) + legendLine(g), evidence: 'For QBs the implied total beats ESPN (58.1% of QB disagreements, 2022–24); for a D/ST, the opponent’s (54.5–55.2%). For WRs it added nothing, so for Smith it is context. For your kicker Boswell it counts.' })}
${mod({ title: 'Spread and total', tag: 'ctx', body: `${stepChart([{ pts: series(game, 'spread'), col: T.ink, real: realPts(game, (x) => x.spread_home) }], { lo: 3.5, hi: 5, h: 74, now: NOW_T, label: 'Spread, PHI', labels: [[4.5, '+4.5'], [4.0, '+4']] })}${mono('PHI spread (an underdog at home)', { size: 10 })}${stepChart([{ pts: series(game, 'total'), col: T.ink, real: realPts(game, (x) => x.total) }], { lo: 36.5, hi: 39, h: 74, axis: true, now: NOW_T, label: 'Total', labels: [[38.5, '38.5'], [37, '37']] })}${mono('Total', { size: 10 })}` })}
${newsList(game)}
${PAID_NOTE}`, { title: 'Game line A' });
}
// B: both games of the call on one page, as tickers with sparklines
function lineB() {
  const spark = (pts, lo, hi, col) => { const w = 92, h = 30, X_ = (t) => ((t - T0) / (LOCK_T - T0)) * w, Y_ = (v) => 3 + (1 - (v - lo) / (hi - lo || 1)) * (h - 6); let d = '', prev = null; pts.forEach(([t, v]) => { d += prev == null ? `M${X_(t).toFixed(1)} ${Y_(v).toFixed(1)}` : ` H${X_(t).toFixed(1)} V${Y_(v).toFixed(1)}`; prev = v; }); d += ` H${w}`; return `<svg width="${w}" height="${h}" aria-hidden="true" style="display: block; overflow: visible"><path d="${d}" fill="none" stroke="${col}" stroke-width="1.8"></path><circle cx="${w}" cy="${Y_(pts[pts.length - 1][1]).toFixed(1)}" r="2.6" fill="${col}"></circle></svg>`; };
  const tick = (l, sub, pts, col, fmt, good) => {
    const a = pts[0][1], b = pts[pts.length - 1][1], vals = pts.map(([, v]) => v), d = b - a;
    return `<div style="display: grid; grid-template-columns: minmax(0, 1fr) 92px 74px; gap: 10px; align-items: center; padding: 10px 0; border-top: 1px solid ${T.line}">
  <span style="display: flex; flex-direction: column; gap: 2px">${cond(l, 19, { w: 700 })}${mono(sub, { size: 10 })}</span>${spark(pts, Math.min(...vals) - 0.25, Math.max(...vals) + 0.25, col)}
  <span style="display: flex; flex-direction: column; align-items: flex-end">${cond(fmt(b), 26, { w: 800 })}${cond(Math.abs(d) < 0.05 ? '—' : `${d > 0 ? '▲' : '▼'} ${f1(Math.abs(d))}`, 15, { w: 700, color: good == null || Math.abs(d) < 0.05 ? T.sub : forPick(good * d) })}</span></div>`;
  };
  const block = (game) => {
    const g = GAMES[game], IM = implied(game), mi = g.home === g.mine.team ? 1 : 2, oi = 3 - mi, opp = g.mine.team === g.home ? g.away : g.home;
    const sign = g.mine === A ? 1 : -1; // a rise in Smith's team total helps your lineup; in Jameson's, it helps Jameson
    return `<section style="border-radius: 16px; ${GLASS_CARD}; padding: 10px 14px 4px">
  <div style="display: flex; align-items: center; gap: 10px; padding-bottom: 8px">${face(g.mine.name, null, 34, g.mine === A ? '' : GRAY)}<span style="display: flex; flex-direction: column">${cond(g.title, 20, { w: 800 })}${mono(`${g.who} · ${g.home} ${sg(valAt(series(game, 'spread'), LOCK_T), 1)} · total ${valAt(series(game, 'total'), LOCK_T)}`, { size: 10 })}</span></div>
  ${tick(`${g.mine.team} implied`, `${g.mine.short}’s team`, IM.map((r) => [r[0], r[mi]]), T.ink, f1, sign)}
  ${tick(`${opp} implied`, 'opponent', IM.map((r) => [r[0], r[oi]]), T.muted, f1, null)}
  ${tick('Total', 'both teams', series(game, 'total'), T.muted, (v) => `${v}`, null)}
</section>`;
  };
  const all = Object.keys(NEWS).flatMap((game) => NEWS[game].map(([t, , when, what]) => [t, when, `${GAMES[game].home}: ${what}`])).sort((a, b) => b[0] - a[0]);
  return flowPage(`${pageHead({ back: 'Case', eyebrow: 'Market · both games of the call', title: 'The lines, all week', sub: `Smith’s game and Jameson’s, Tue to the ${LOCK_CT} lock. The arrows: since Tuesday.` })}
${block('PIT@PHI')}
${block('TB@DET')}
${sigLine({ name: 'Market · context for WRs', pts: 0, why: `Detroit is expected to score ${f1(implied('TB@DET').slice(-1)[0][1] - implied('PIT@PHI').slice(-1)[0][1])} more than Philadelphia. For WRs the implied total didn’t beat ESPN, so it doesn’t move this call.`, conf: 'tested 2018–24 · counts for QBs, K and D/ST' })}
<div style="display: flex; flex-direction: column">${sec('The tape', 'newest first')}${all.map(([t, when, what]) => `<div style="display: grid; grid-template-columns: 64px minmax(0, 1fr); gap: 10px; align-items: baseline; padding: 8px 0; border-top: 1px solid ${T.line}">${mono(when, { size: 10, color: t > NOW_T ? T.muted : T.ink, w: 700 })}${text(what, { size: 14, color: t > NOW_T ? T.sub : T.ink })}</div>`).join('')}</div>
${PAID_NOTE}`, { title: 'Game line B' });
}

// ---------- 4 · props over the week (round 16 row 5 A), as if paid ----------
// made up: each prop by snapshot; market points are computed from them in your scoring (PPR)
const PROPS = {
  'DeVonta Smith': { yds: [[T0, 52.5], [40, 51.5], [88, 49.5], [104, 48.5]], rec: [[T0, 4.5]], td: [[T0, 205], [66, 215], [102, 230]] },
  'Jameson Williams': { yds: [[T0, 46.5], [30, 48.5], [80, 50.5], [114, 51.5]], rec: [[T0, 3.5], [82, 4.0]], td: [[T0, 190], [64, 175], [110, 165]] },
};
const pTD = (odds) => 100 / (odds + 100); // American +odds to a probability (vig left in)
const lambda = (p) => -Math.log(1 - p);
const marketPts = (yds, rec, td) => rec + 0.1 * yds * 1.08 + 6 * lambda(pTD(td));
function marketSeries(name) {
  const P = PROPS[name], times = [...new Set([...P.yds, ...P.rec, ...P.td].map(([t]) => t))].sort((a, b) => a - b);
  return times.map((t) => [t, marketPts(valAt(P.yds, t), valAt(P.rec, t), valAt(P.td, t))]);
}
const FLAT = (v) => [[T0, v], [LOCK_T, v]];
function propsA() {
  const p = A, P = PROPS[p.name], M = marketSeries(p.name), last = M[M.length - 1][1];
  const lo = Math.floor(Math.min(...M.map(([, v]) => v), p.espn.proj, p.sleeper) - 0.5), hi = Math.ceil(Math.max(...M.map(([, v]) => v), p.espn.proj, p.sleeper) + 0.5);
  const mini = (title, pts, l, h, fmt, lbl) => `<div style="display: flex; flex-direction: column; gap: 4px">
  <div style="display: flex; justify-content: space-between; align-items: baseline">${cond(title, 17, { w: 700 })}<span>${mono(fmt(pts[0][1]) + ' → ', { size: 10.5 })}${cond(fmt(pts[pts.length - 1][1]), 19, { w: 800 })}</span></div>
  ${stepChart([{ pts, col: T.ink }], { lo: l, hi: h, h: 62, now: NOW_T, label: title, labels: lbl, events: [] })}
</div>`;
  return flowPage(`${pageHead({ back: 'Case', eyebrow: 'Market · props · FLEX', title: `${p.short}’s props, all week`, sub: 'Sportsbook lines turned into your league’s PPR points, next to ESPN and Sleeper.' })}
${mod({ title: 'Market points', tag: 'test', tagText: 'Being tested · paid', sub: 'What his props add up to in your scoring, by snapshot.', body: `${stepChart([{ pts: M, col: T.ink, w: 2.6 }, { pts: FLAT(p.espn.proj), col: T.muted, dash: true, w: 1.6 }, { pts: FLAT(p.sleeper), col: 'rgba(242,242,240,0.45)', dash: true, w: 1.6 }], { lo, hi, h: 140, axis: true, lockLabel: true, now: NOW_T, events: [[100, '1']], label: 'Market-implied PPR over the week', labels: [[last, f1(last), T.ink], [p.espn.proj, 'ESPN'], [p.sleeper, 'Slpr']] })}
<div style="display: flex; gap: 14px; flex-wrap: wrap">${mono('— market', { size: 10, color: T.ink })}${mono(`- - ESPN ${f1(p.espn.proj)}`, { size: 10 })}${mono(`- - Sleeper ${f1(p.sleeper)}`, { size: 10 })}${mono('① rain in the forecast', { size: 10, color: C.orange })}</div>`,
    evidence: 'Reported: closing props turned into PPR beat a 5-game average (MAE 4.96 vs 5.54) and roughly tie the experts (4.76 vs 4.84). Our own test needs the paid history, so it hasn’t run.' })}
${sigLine({ name: 'Market vs ESPN', pts: last - p.espn.proj, why: `The books have ${p.short} at ${f1(last)}, ESPN at ${f1(p.espn.proj)}, Sleeper at ${f1(p.sleeper)}.`, conf: 'being tested · would feed the call once the paid history is tested' })}
${sec('The three lines underneath', 'median, or the odds')}
<div style="border-radius: 16px; ${GLASS_CARD}; padding: 12px 14px; display: flex; flex-direction: column; gap: 12px">
  ${mini('Receiving yards', P.yds, 47, 54, (v) => v.toFixed(1), [[52.5, '52.5'], [48.5, '48.5']])}
  ${mini('Receptions', P.rec.concat([[LOCK_T, P.rec[P.rec.length - 1][1]]]), 4, 5, (v) => v.toFixed(1), [[4.5, '4.5']])}
  ${mini('Anytime TD', P.td.map(([t, v]) => [t, -v]), -235, -200, (v) => `+${Math.abs(v)}`, [[-205, '+205'], [-230, '+230']])}
</div>
${note(`Made up: every prop and its times (as if on a paid plan). Computed from them: market points (receptions + yards × 0.1 × 1.08 for a WR’s median-to-mean + 6 × the touchdown rate). Real: ESPN’s ${f1(p.espn.proj)} and Sleeper’s ${f1(p.sleeper)} (Thu night).`)}`, { title: 'Props A' });
}
function propsB() {
  const MA = marketSeries(A.name), MB = marketSeries(B.name), la = MA[MA.length - 1][1], lb = MB[MB.length - 1][1];
  const vals = [...MA, ...MB].map(([, v]) => v).concat([A.espn.proj, B.espn.proj]);
  const lo = Math.floor(Math.min(...vals) - 0.5), hi = Math.ceil(Math.max(...vals) + 0.5);
  const conv = (p) => { const P = PROPS[p.name], y = valAt(P.yds, LOCK_T), r = valAt(P.rec, LOCK_T), td = valAt(P.td, LOCK_T); return [[`Yards o/u ${y}`, f1(0.1 * y * 1.08)], [`Catches o/u ${r}`, f1(r)], [`TD +${td}`, f1(6 * lambda(pTD(td)))]]; };
  const col = (p, m) => `<div style="display: flex; flex-direction: column; gap: 2px; flex: 1; min-width: 0">${conv(p).map(([l, v]) => `<div style="display: flex; justify-content: space-between; padding: 6px 0; border-top: 1px solid ${T.line}">${text(l, { size: 13, color: T.sub })}${cond(v, 17, { w: 700 })}</div>`).join('')}<div style="display: flex; justify-content: space-between; padding: 8px 0 2px; border-top: 1.5px solid ${T.ink}">${cond('Market', 17, { w: 800 })}${cond(f1(m), 21, { w: 800 })}</div></div>`;
  return flowPage(`${pageHead({ back: 'Case', eyebrow: 'Market · props · both', title: 'What the books say', sub: 'Both receivers’ props in your scoring, all week. Smith solid, Jameson dashed.' })}
${sigLine({ name: `Market · ${la >= lb ? A.short : B.short} by ${f1(Math.abs(la - lb))}`, pts: la - lb, why: `Books ${f1(la)} vs ${f1(lb)}; ESPN ${f1(A.espn.proj)} vs ${f1(B.espn.proj)}; Sleeper ${f1(A.sleeper)} vs ${f1(B.sleeper)}.`, conf: 'being tested · paid' })}
${mod({ title: 'Market points, both', tag: 'test', tagText: 'Being tested · paid', body: `${stepChart([{ pts: MA, col: T.ink, w: 2.6 }, { pts: MB, col: T.sub, w: 2.2, dash: true }, { pts: FLAT(A.espn.proj), col: 'rgba(242,242,240,0.3)', w: 1.2 }, { pts: FLAT(B.espn.proj), col: 'rgba(242,242,240,0.3)', w: 1.2, dash: true }], { lo, hi, h: 150, axis: true, lockLabel: true, now: NOW_T, events: [], label: 'Both receivers’ market points over the week', labels: [[la, f1(la), T.ink], [lb, f1(lb), T.sub]] })}
<div style="display: flex; gap: 14px; flex-wrap: wrap">${mono('— Smith', { size: 10, color: T.ink })}${mono('- - Jameson', { size: 10 })}${mono('thin: ESPN for each', { size: 10 })}</div>`,
    evidence: 'The signal would be the market minus ESPN for each player; it needs the paid history to be tested.' })}
${mod({ title: 'How each is built', tag: 'test', sub: 'At the lock: each prop turned into points, then added.', body: `<div style="display: flex; gap: 16px"><div style="flex: 1; min-width: 0">${mono('Smith', { color: T.ink, w: 700 })}${col(A, la)}</div><div style="flex: 1; min-width: 0">${mono('Jameson', { color: T.sub, w: 700 })}${col(B, lb)}</div></div>` })}
${note('Made up: every prop (as if on a paid plan). Computed: market points. Real: ESPN’s and Sleeper’s projections.')}`, { title: 'Props B' });
}

// ---------- 5 · injury and practice (round 16 row 8 A): Rachaad White ----------
const WH = D.espn['Rachaad White'], WR_ = D.white[0] || {}, QR = D.qRb;
const MON = 'Mon 7:15p', INACT = 'Mon 5:45p';
const myRbs = D.myRbs.filter((r) => r.name !== 'Rachaad White');
const starters = myRbs.filter((r) => ['RB', 'FLEX'].includes(r.slot));
const lowStarter = starters.reduce((a, r) => (r.proj < a.proj ? r : a));
function practiceStrip() {
  const days = [['Thu', 'Limited', '◐', true], ['Fri', `Limited · ${String(WR_.practice_primary_injury || 'heel').toLowerCase()}`, '◐', true], ['Sat', 'Final report: Q, D, out or clear', '…', false], ['Mon', `Inactives ${INACT.slice(4)}`, '?', false]];
  return `<div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px">${days.map(([d, s, g, done]) => `<div style="border-radius: 12px; padding: 10px 8px; ${done ? GLASS_CARD : 'box-shadow: inset 0 0 0 1.5px rgba(255,255,255,0.14)'}; display: flex; flex-direction: column; align-items: center; gap: 4px; text-align: center; min-height: 108px; box-sizing: border-box">
  ${mono(d, { size: 10.5, color: T.ink, w: 700 })}
  <span style="width: 34px; height: 34px; border-radius: 17px; display: flex; align-items: center; justify-content: center; font-size: 20px; color: ${done ? C.orange : T.muted}; box-shadow: inset 0 0 0 2px ${done ? C.orange : 'rgba(255,255,255,0.2)'}">${g}</span>
  <span style="font-size: 12.5px; line-height: 1.2; color: ${done ? T.ink : T.sub}">${s}</span>
</div>`).join('')}</div>`;
}
const qHistory = () => mod({ title: 'What Q has meant for RBs', tag: 'in', tagText: 'In the call · candidate', body: trio([['Active', `${Math.round(QR.active)}%`, `of ${QR.n.toLocaleString('en-US')} Q RBs`], ['When they play', sg(QR.vsEspn), 'points vs ESPN', C.red], ['Range', `${sg(QR.ci[0])} to ${sg(QR.ci[1])}`, `95%, ${QR.nPlay} RBs`]]),
  evidence: `ESPN over-projects questionable RBs who play by ${f1(-QR.vsEspn)} (RBs ESPN had at 5+, 2018–24). The Q tag is in the candidate rule for RB/WR/TE.`, source: 'nflverse injury reports and weekly rosters · ESPN projections · 2018–24' });
const whiteHead = () => pageHead({ back: 'Week', eyebrow: `Health · bench · RB · WSH vs CIN, ${MON} CT`, title: 'Rachaad White', sub: `ESPN: questionable. NFL report so far: limited practice, ${String(WR_.practice_primary_injury || 'heel').toLowerCase()}. Monday games get their final report Saturday.` });
function injA() {
  return flowPage(`${whiteHead()}
<div style="display: flex; align-items: center; gap: 14px">${face('Rachaad White', null, 64, `box-shadow: 0 0 0 2.5px ${C.orange}`)}<div style="display: flex; flex-direction: column; align-items: flex-start; gap: 4px">${F.chip('h', 'Q · questionable')}${mono('ESPN tag · NFL game status Sat', { size: 10 })}</div></div>
${sec('This week’s practice', 'nflverse report')}
${practiceStrip()}
${qHistory()}
${mod({ title: 'Where he fits', tag: 'ctx', sub: 'He’s on your bench. Your running backs this week:', body: D.myRbs.map((r, i) => `<div style="display: grid; grid-template-columns: 40px minmax(0, 1fr) auto; gap: 10px; align-items: center; padding: 8px 0; ${i ? `border-top: 1px solid ${T.line}` : ''}; ${['RB', 'FLEX'].includes(r.slot) ? '' : 'opacity: 0.6'}">${face(r.name, null, 40, r.name === 'Rachaad White' ? `box-shadow: 0 0 0 2px ${C.orange}` : '')}<span style="display: flex; flex-direction: column; gap: 2px">${cond(r.name, 18, { w: 700 })}${mono(`${r.slot === 'BE' ? 'bench' : r.slot} · ${r.injury === 'ACTIVE' ? 'no tag' : r.injury.toLowerCase()}`, { size: 10 })}</span>${cond(f1(r.proj), 20, { w: 800, color: r.name === 'Rachaad White' ? C.orange : T.ink })}</div>`).join(''),
    evidence: `Your lowest RB/FLEX starter is ${lowStarter.name} at ${f1(lowStarter.proj)}; White is at ${f1(WH.proj)} before the Q discount. Nothing to swap.` })}
${note('Made up: the Thursday/Friday split (nflverse keeps only the week’s last practice status: Limited, heel). Real: ESPN’s Q tag, his report, kickoffs, your roster and projections, the 70% and the −1.4.')}`, { title: 'Injury A' });
}
// B: the answer first, then the week
function injB() {
  const adj = WH.proj + QR.vsEspn;
  return flowPage(`${whiteHead()}
<section style="border-radius: 18px; ${GLASS_CARD}; padding: 16px; display: flex; flex-direction: column; gap: 10px">
  <div style="display: flex; align-items: center; gap: 14px">${face('Rachaad White', null, 72, `box-shadow: 0 0 0 2.5px ${C.orange}`)}<div style="display: flex; flex-direction: column; gap: 2px">${mono('Will he play?', { size: 10.5, color: T.ink, w: 700 })}${cond(`${Math.round(QR.active)} in 100`, 40, { w: 800 })}${text('questionable RBs like him suited up, 2018–24', { size: 13 })}</div></div>
  <div style="display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 8px; padding-top: 10px; border-top: 1px solid ${T.line}">
    <span style="display: flex; flex-direction: column; gap: 2px">${mono('ESPN', { size: 10 })}${cond(f1(WH.proj), 30, { w: 800, color: T.sub })}</span>${cond('→', 24, { color: T.muted })}
    <span style="display: flex; flex-direction: column; gap: 2px; align-items: flex-end">${mono('If he plays, about', { size: 10 })}${cond(f1(adj), 30, { w: 800 })}</span>
  </div>
  ${text(`On your bench either way: your lowest RB/FLEX starter, ${lowStarter.name}, is at ${f1(lowStarter.proj)}.`, { size: 13.5, color: T.ink })}
</section>
${sec('Road to Monday', 'what happens when')}
<div style="border-radius: 16px; ${GLASS_CARD}; padding: 2px 14px">${[['Thu–Fri', 'Limited in practice (heel)', true], ['Sat afternoon', 'Final report: questionable, doubtful, out, or no tag', false], ['Sun 12p', 'Your other players lock and kick off', false], [INACT, 'Inactives: Film Room checks and pings you if it matters', false], ['Mon 6:15p', 'His lock (kickoff − 60)', false]].map(([w, s, done], i) => `<div style="display: grid; grid-template-columns: 14px 92px minmax(0, 1fr); gap: 10px; align-items: baseline; padding: 9px 0; ${i ? `border-top: 1px solid ${T.line}` : ''}"><span style="width: 9px; height: 9px; border-radius: 5px; background: ${done ? C.orange : 'transparent'}; box-shadow: inset 0 0 0 1.5px ${done ? C.orange : T.muted}"></span>${mono(w, { size: 10, color: done ? T.ink : T.sub, w: 700 })}${text(s, { size: 14, color: done ? T.ink : T.sub })}</div>`).join('')}</div>
${qHistory()}
${note('Made up: the Thursday/Friday split. Real: ESPN’s Q tag, his practice status and injury, the Monday times, your roster, the 70% and −1.4. The “if he plays” number is ESPN plus the average Q-RB miss.')}`, { title: 'Injury B' });
}

// ---------- 6 · the game (round 16 row 9): Steelers at Eagles ----------
const G = D.game, WX = G.weather.hours;
const ctHour = (iso) => { const h = (+iso.slice(11, 13) - 1 + 24) % 24; return `${h % 12 || 12}${h < 12 ? 'a' : 'p'}`; };
const PRACTICE = { 'Did Not Participate In Practice': 'DNP', 'Limited Participation in Practice': 'Limited', 'Full Participation in Practice': 'Full' };
function weatherStrip() {
  return `<div style="display: grid; grid-template-columns: repeat(${WX.length}, minmax(0, 1fr)); gap: 6px">${WX.map((h) => { const kick = ctHour(h.t) === kickCT, wet = h.rain >= 50; return `<div style="border-radius: 10px; padding: 8px 4px; text-align: center; background: ${kick ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.03)'}; ${kick ? `box-shadow: inset 0 0 0 1.5px ${T.ink}` : ''}; display: flex; flex-direction: column; gap: 3px">${mono(ctHour(h.t) + (kick ? ' kick' : ''), { size: 10, color: kick ? T.ink : T.muted, w: kick ? 700 : 500 })}${cond(`${h.temp}°`, 20, { w: 700 })}${mono(`${h.wind} mph`, { size: 9.5, color: T.sub })}${mono(`gust ${h.gust}`, { size: 9, color: T.muted })}${mono(`${h.rain}% rain`, { size: 9.5, color: wet ? C.orange : T.muted, w: wet ? 700 : 500 })}</div>`; }).join('')}</div>`;
}
const wetFrom = WX.find((h) => h.rain >= 50);
const maxWind = Math.max(...WX.map((h) => h.wind)), maxGust = Math.max(...WX.map((h) => h.gust));
const IMP_PHI = implied('PIT@PHI').slice(-1)[0];
function gameTop() {
  return trio([['PHI implied', f1(IMP_PHI[1]), `${A.team} +${valAt(series('PIT@PHI', 'spread'), LOCK_T)} at home`, C.red], ['PIT implied', f1(IMP_PHI[2]), `total ${valAt(series('PIT@PHI', 'total'), LOCK_T)}`], ['Lock', LOCK_CT, 'Smith and Boswell']]);
}
const weatherMod = () => mod({ title: 'Weather at kickoff', tag: 'in', tagText: 'In the call · QB, K', sub: `Open air. ${wetFrom ? `Rain likely from ${ctHour(wetFrom.t)} CT (${wetFrom.rain}%).` : 'Rain unlikely.'} Wind up to ${maxWind} mph, gusts ${maxGust}.`,
  body: `${weatherStrip()}${mono(`No wind flag: under 15 mph${wetFrom ? ' · rain isn’t in the call' : ''}`, { size: 10, color: T.sub })}`,
  evidence: 'ESPN under-adjusts for wind: −0.09 a mph for QBs, −0.065 for WRs (day-ahead forecasts, 2018–24). The candidate rule uses it for QBs and kickers.', source: `Open-Meteo forecast, pulled ${G.weather.pulled_at.slice(5, 10).replace('-', '/')} ${G.weather.pulled_at.slice(11, 16)} ET · the call reads the forecast known at the lock` });
const paceMod = () => mod({ title: 'Pace', tag: 'ctx', body: trio([['PHI plays', f1(G.pace.PHI.plays), `a game, ${ordinal(G.pace.PHI.rPlays)}`], ['PIT plays', f1(G.pace.PIT.plays), `a game, ${ordinal(G.pace.PIT.rPlays)}`], ['PHI pass rate', `${sg(G.pace.PHI.proe, 0)}%`, `vs expected, ${ordinal(G.pace.PHI.rProe)}`]]),
  evidence: 'Pace and pass rate over expected didn’t beat ESPN for RB/WR/TE (2018–24).', source: `nflverse play-by-play · ${STAND}` });
const status = (g) => (g.report ? `<span style="display: inline-flex; align-items: center; height: 20px; padding: 0 7px; border-radius: 4px; background: ${g.report === 'Out' ? 'rgba(255,84,104,0.14)' : 'rgba(255,159,10,0.14)'}; box-shadow: inset 3px 0 0 ${STATUS_COL[g.report] || C.orange}; color: ${STATUS_COL[g.report] || C.orange}; font-family: ${T.cond}; font-size: 14px; font-weight: 700; text-transform: uppercase">${g.report}</span>` : g.practice && g.practice !== 'Full Participation in Practice' ? mono(`${PRACTICE[g.practice]}${g.injury ? ' · ' + g.injury.toLowerCase() : ''}`, { size: 9.5, color: T.sub }) : '');
function personRow(g) {
  const slot = g.slot === 'BE' ? ' · bench' : g.slot === 'IR' ? ' · IR' : '';
  return `<div style="display: grid; grid-template-columns: 38px minmax(0, 1fr) auto 30px; gap: 10px; align-items: center; padding: 7px 0; border-top: 1px solid ${T.line}">
    ${face(g.name, g.pid, 38, g.mine ? `box-shadow: 0 0 0 2px ${T.you}` : '')}
    <span style="display: flex; flex-direction: column; gap: 1px; min-width: 0">${cond(g.name, 18, { w: 700, color: g.mine ? T.ink : T.sub })}${mono(`${g.pos} · ${g.mine ? 'yours' : g.owner}${slot}`, { size: 10, color: g.mine ? '#B3A9FF' : T.muted })}</span>
    ${status(g)}${logo(g.owner, 28)}
  </div>`;
}
const everyone = (filter = () => true) => `${sec('Eagles')}<div>${G.players.filter((g) => g.nfl === 'PHI' && filter(g)).map(personRow).join('')}</div>${sec('Steelers')}<div>${G.players.filter((g) => g.nfl === 'PIT' && filter(g)).map(personRow).join('')}</div>`;
const GAME_NOTE = note(`Real: the kickoff, the line (Odds API, Fri 9a; drawn to the lock as if paid), the forecast (Open-Meteo), every player and who has them (ESPN, week 11), and the week 11 injury report. ${R17.standIn} stand-in: pace. Opens from any kickoff chip on This Week, Matchup or a case.`);
function gameA() {
  return flowPage(`${pageHead({ back: 'Week', eyebrow: 'Game · week 11', title: 'Steelers at Eagles', sub: `Sun Nov 22 · ${kickCT} CT · Lincoln Financial Field, Philadelphia` })}
${gameTop()}
${weatherMod()}
${paceMod()}
${mod({ title: 'Everyone in it from your league', sub: `${G.players.length} players and D/STs, who has them, and this week’s report. Yours ringed.`, body: everyone() })}
${GAME_NOTE}`, { title: 'Game A' });
}
// B: your stake first
function gameB() {
  const mine = G.players.filter((g) => g.mine);
  const stake = (g) => {
    const e = D.espn[g.name] || {};
    const what = g.pos === 'K' ? `Wind is light (up to ${maxWind} mph, gusts ${maxGust})${wetFrom ? `; rain likely from ${ctHour(wetFrom.t)}` : ''}. Pittsburgh is expected to score ${f1(IMP_PHI[2])}.` : `Philadelphia is expected to score just ${f1(IMP_PHI[1])} and throws less than expected (${ordinal(G.pace.PHI.rProe)} of 32, 2024).`;
    return `<div style="display: grid; grid-template-columns: 52px minmax(0, 1fr) auto; gap: 12px; align-items: center; padding: 12px 0; border-top: 1px solid ${T.line}">${face(g.name, g.pid, 52, `box-shadow: 0 0 0 2px ${T.you}`)}<span style="display: flex; flex-direction: column; gap: 3px">${cond(g.name, 20, { w: 800 })}${mono(`${g.pos} · your ${g.slot}`, { size: 10, color: '#B3A9FF' })}${text(what, { size: 13 })}</span><span style="display: flex; flex-direction: column; align-items: flex-end">${cond(f1(e.proj), 26, { w: 800 })}${mono('ESPN', { size: 9.5 })}</span></div>`;
  };
  return flowPage(`${pageHead({ back: 'Week', eyebrow: 'Game · week 11', title: 'Steelers at Eagles', sub: `Sun ${kickCT} CT · Philadelphia · you have ${mine.length} in it` })}
<section style="border-radius: 16px; ${GLASS_CARD}; padding: 4px 14px 2px">${mono('Your stake', { color: T.ink, w: 700, size: 11, style: 'display: block; padding-top: 10px' })}${mine.map(stake).join('')}</section>
${gameTop()}
${weatherMod()}
${mod({ title: 'Everyone else in it', sub: `${G.players.length - mine.length} more from your league, and who has them.`, body: everyone((g) => !g.mine) })}
${paceMod()}
${GAME_NOTE}`, { title: 'Game B' });
}

// ---------- the rows ----------
const ROWS = [
  { key: 'M18', item: 'Matchup page', built: 'Round 16: row 1 B (the field chart, the fit tape), row 2 C (where he wins), row 1 C (tabs)', variants: [
    { name: 'The fit, one page', what: 'Smith vs Pittsburgh: the field chart first, then the fit tape, where he wins, the fit added up. One scroll, no tabs.', v: matchupA() },
    { name: 'Summary, then tabs', what: 'Round 16 row 1 C’s layout as a full page: a summary with tabs along the top. Shown: the summary, then the Field and Routes tabs.', v: matchupB() },
    { name: 'Both fits', what: 'Smith and Jameson on the same charts: the fit side by side, both receivers’ routes on one “where they win”, then both fields.', v: matchupC() },
  ] },
  { key: 'L18', item: 'Game line page', built: 'Round 16: row 4 A (charts and news markers), row 4 B’s ticker for the second version', variants: [
    { name: 'One game, charted', what: 'Smith’s game (Steelers at Eagles): implied totals with numbered news, then spread and total, then what moved.', v: lineA() },
    { name: 'Both games, as tickers', what: 'Both games of the call on one page: ticker rows with sparklines, then one tape of the week’s news.', v: lineB() },
  ] },
  { key: 'P18', item: 'Props page', built: 'Round 16: row 5 A (market points over the week, the lines underneath)', variants: [
    { name: 'One player, all week', what: 'Smith’s market points against ESPN and Sleeper over the week, then his three props.', v: propsA() },
    { name: 'Both players', what: 'Both receivers’ market points on one chart, then how each number is built.', v: propsB() },
  ] },
  { key: 'I18', item: 'Injury page', built: 'Round 16: row 8 A (the practice week, what Q has meant, who can step in)', variants: [
    { name: 'The practice week', what: 'Rachaad White (Q, your bench): practice cells, what Q has meant for RBs, where he fits on your roster.', v: injA() },
    { name: 'The answer first', what: 'Will he play and what he’d score, then the road to Monday night, then the history.', v: injB() },
  ] },
  { key: 'G18', item: 'Game page', built: 'Round 16: row 9 (line, weather by hour, pace, everyone from your league)', variants: [
    { name: 'The game sheet', what: 'Round 16’s game page as a full page: the line, weather by hour, pace, everyone from your league in it.', v: gameA() },
    { name: 'Your stake first', what: 'Your two players in this game (Smith, Boswell) and what the game means for each, then the rest.', v: gameB() },
  ] },
];
const NOTES = {
  real: `What is real: the week 11 call (Smith in your FLEX, Jameson on the bench), ESPN’s and Sleeper’s projections, the 7 line snapshots our free job took (Tue–Fri), the week 11 injury reports, everyone’s rosters, the Philadelphia forecast (pulled ${G.weather.pulled_at.slice(11, 16)} ET Sat).\n\n${R17.standIn} stand-ins: every matchup number, routes and coverage (they’d be last season’s) and pace. 2025 and 2026 weeks 1–9 stay held out until the backtest’s final check.\n\nAs if paid: the line every 2 hours and every prop (made up, anchored on the real snapshots). Also made up: the hour each news item landed, the Thursday/Friday practice split.`,
};

module.exports = { ROWS, NOTES, families, HEADS18 };
