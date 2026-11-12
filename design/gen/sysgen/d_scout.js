// D · Scouting Report — a printed report: serif headlines, mono stats, hairline rules, rubber-stamp verdicts.
const K = require('./core');
const { ROWS, tier, fmt, C, head, logo, phone, topBar, segmented, tabBar, rRect, strokePaths, FILTERS, blob, HEAD } = K;

const T = {
  bg: '#1B1A17', ink: '#ECE4D3', sub: '#CFC7B6', muted: '#A39B8A', rule: 'rgba(236,228,211,0.16)', ruleStrong: 'rgba(236,228,211,0.55)',
  serif: "'Newsreader', 'New York', Georgia, serif",
  mono: "'IBM Plex Mono', ui-monospace, 'SF Mono', monospace",
  tint: 'rgba(44,41,36,0.55)', you: '#A99CFF',
};
const families = ['Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,400;1,6..72,500', 'IBM+Plex+Mono:wght@400;500;600;700'];
const COL = { sg: C.green, g: C.green, n: T.muted, b: C.red, sb: C.red, h: C.orange };
const mono = (t, o = {}) => `<span style="font-family: ${T.mono}; font-size: ${o.size || 10.5}px; font-weight: ${o.w || 500}; letter-spacing: ${o.ls ?? 1.4}px; text-transform: ${o.case || 'uppercase'}; color: ${o.color || T.muted}; ${o.style || ''}">${t}</span>`;

function paper() {
  return `<svg aria-hidden="true" width="430" height="932" style="position: absolute; left: 0; top: 0; pointer-events: none"><defs>${FILTERS}</defs><rect width="430" height="932" filter="url(#grain)" opacity="0.09"></rect></svg>
<div aria-hidden="true" style="position: absolute; inset: 0; background: radial-gradient(120% 70% at 50% 30%, rgba(255,240,210,0.035) 0%, rgba(0,0,0,0) 60%); pointer-events: none"></div>`;
}

// rubber stamp rendered fully in SVG so the worn-ink filter applies to text and border
function stamp(label, color, o = {}) {
  const w = o.w || Math.round(label.length * 9.6 + 26), h = o.h || 30, rot = o.rot ?? -6;
  const r1 = rRect(2, 2, w - 4, h - 4, { seed: label.length, roughness: 0.7 });
  const r2 = rRect(5, 5, w - 10, h - 10, { seed: label.length + 5, roughness: 0.6 });
  return `<svg role="img" aria-label="${label}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="transform: rotate(${rot}deg); flex-shrink: 0; overflow: visible; ${o.style || ''}"><g filter="url(#stamp)" opacity="0.92">${strokePaths(r1, color, 2)}${strokePaths(r2, color, 1)}<text x="${w / 2}" y="${h / 2 + 5}" text-anchor="middle" font-family="IBM Plex Mono, ui-monospace, monospace" font-size="${o.fs || 14}" font-weight="700" letter-spacing="2.2" fill="${color}">${label}</text></g></svg>`;
}
const photo = (name, size, o = {}) => `<img src="${blob(HEAD[name])}" alt="" style="width: ${size}px; height: ${size}px; border-radius: 3px; object-fit: ${/D\/ST/.test(name) ? 'contain' : 'cover'}; object-position: 50% 15%; background: #2A2823; border: 1px solid rgba(236,228,211,0.25); box-sizing: border-box; filter: saturate(0.82) contrast(1.04); flex-shrink: 0; display: block; ${o.style || ''}">`;

function masthead(left, right, top = 160) {
  return `<div style="position: absolute; left: 18px; right: 18px; top: ${top}px; display: flex; justify-content: space-between; align-items: baseline">${mono(left, { color: T.ink, w: 600, ls: 2.2 })}${mono(right, { ls: 1.6 })}</div>
<div style="position: absolute; left: 18px; right: 18px; top: ${top + 20}px; height: 4px; border-top: 1.5px solid ${T.ruleStrong}; border-bottom: 1px solid ${T.ruleStrong}"></div>`;
}
function section(title, count, top) {
  return `<div style="position: absolute; left: 18px; right: 18px; top: ${top}px; display: flex; align-items: center; gap: 10px">${mono(title, { color: T.ink, w: 700, ls: 2 })}${count ? mono(count) : ''}<span style="flex-grow: 1; height: 1px; background: ${T.rule}"></span></div>`;
}

function thisWeek() {
  const entry = (n, top, h, name, title, meta, body, st) => `<div style="position: absolute; left: 18px; right: 18px; top: ${top}px; min-height: ${h}px; display: grid; grid-template-columns: 26px 50px minmax(0,1fr); column-gap: 10px; align-items: start; padding-bottom: 10px; border-bottom: 1px solid ${T.rule}">
  <span style="font-family: ${T.serif}; font-style: italic; font-size: 30px; line-height: 1; color: ${T.muted}">${n}</span>
  ${photo(name, 50)}
  <div style="display: flex; flex-direction: column; gap: 3px; min-width: 0"><span style="font-family: ${T.serif}; font-size: 20px; font-weight: 600; line-height: 1.1; padding-right: 92px">${title}</span>${mono(meta, { size: 10, ls: 0.8, case: 'none' })}${body}</div>
  <div style="position: absolute; right: 0; top: 2px">${st}</div>
</div>`;
  const sig = (k, a, b) => `<span style="display: inline-flex; gap: 5px; padding: 2px 0">${mono(a, { size: 9.5, ls: 1 })}${mono(b, { size: 10, w: 600, ls: 0.5, color: COL[k] })}</span>`;
  const lineup = ROWS.slice(0, 7).map(([slot, m]) => `<div style="display: grid; grid-template-columns: 44px minmax(0,1fr) 92px 44px; align-items: center; height: 26px; border-bottom: 1px solid ${T.rule}">${mono(slot, { size: 10, ls: 1 })}<span style="font-family: ${T.serif}; font-size: 15px">${m[0]}${m[5] ? ` <span style="font-family: ${T.mono}; font-size: 10px; font-weight: 700; color: ${C.orange}">${m[5]}</span>` : ''}</span>${mono(m[3], { size: 9.5, ls: 0.4, case: 'none' })}<span style="font-family: ${T.mono}; font-size: 13px; font-weight: 500; text-align: right">${m[4].toFixed(1)}</span></div>`).join('');
  const inner = `${paper()}
${topBar({ tint: T.tint, ink: T.ink })}
${segmented(0, 110, { tint: T.tint, ink: T.ink })}
${masthead('The Film Room Report', 'Wk 10 · Nov 12–16')}
<div style="position: absolute; left: 18px; right: 18px; top: 194px; font-family: ${T.serif}; font-size: 31px; font-weight: 500; line-height: 1.12; letter-spacing: -0.3px">Favored by <span style="font-weight: 600">6.5</span>, even with a hole at tight end.</div>
<div style="position: absolute; left: 18px; right: 18px; top: 272px">${mono('LT 138.3 — BkB 131.8 · first lock Thu 7:15 PM', { size: 10.5, ls: 0.6, case: 'none' })}</div>
${section('The calls', '3', 304)}
${entry('1', 326, 66, 'Colston Loveland', 'Colston Loveland', 'TE · CHI · bye week', `<span style="font-family: ${T.serif}; font-style: italic; font-size: 15px; color: ${T.sub}">No tight end on your bench.</span>`, stamp('BYE', C.orange, { rot: -5 }))}
${entry('2', 412, 100, 'Garrett Wilson', 'Garrett Wilson', 'WR · vs BUF Sun · proj 12.7', `<div style="display: flex; flex-wrap: wrap; column-gap: 12px; row-gap: 2px; margin-top: 2px">${sig('g', 'Role', '▲')}${sig('b', 'Matchup', '▼')}${sig('n', 'Market', 'Wed')}${sig('h', 'Health', 'Q')}</div><span style="font-family: ${T.serif}; font-style: italic; font-size: 15px; color: ${T.sub}; margin-top: 3px">Friday's practice report settles it.</span>`, stamp('NO CALL', T.muted, { rot: 4, fs: 12, w: 96 }))}
${entry('3', 532, 66, 'Jameson Williams', 'Start Jameson Williams', 'FLEX · over Meyers · 3 of 4 agree', `<span style="font-family: ${T.serif}; font-size: 15px; color: ${T.sub}">Edge <span style="font-family: ${T.mono}; font-weight: 600; color: ${C.green}">▲ +1.8</span></span>`, stamp('START', C.green, { rot: -7 }))}
${section('The lineup', '7 of 10 set', 628)}
<div style="position: absolute; left: 18px; right: 18px; top: 650px">${lineup}</div>
${tabBar(0, { tint: 'rgba(44,41,36,0.6)', ink: T.ink })}`;
  return phone(inner, { bg: T.bg, ink: T.ink });
}

function matchup() {
  const rows = ROWS.map(([slot, m, t]) => {
    const e = +(m[4] - t[4]).toFixed(1); const k = tier(e);
    const strong = k === 'sg' || k === 'sb';
    const edge = `<span style="font-family: ${T.mono}; font-size: 11px; font-weight: 600; ${strong ? `background: ${COL[k]}; color: ${k === 'sg' ? '#04210E' : '#2B0309'}; padding: 0 4px; border-radius: 2px` : `color: ${COL[k]}`}">${fmt(e)}</span>`;
    return `<div style="display: grid; grid-template-columns: minmax(0,1fr) 58px minmax(0,1fr); align-items: center; height: 47px; border-bottom: 1px solid ${T.rule}">
  <div style="display: flex; align-items: center; gap: 8px; min-width: 0">${photo(m[0], 32)}<div style="display: flex; flex-direction: column; min-width: 0; flex-grow: 1"><span style="font-family: ${T.serif}; font-size: 15.5px; font-weight: 500; line-height: 1.15; white-space: nowrap">${m[1]}${m[5] ? ` <span style="font-family: ${T.mono}; font-size: 10px; font-weight: 700; color: ${C.orange}">${m[5]}</span>` : ''}</span>${mono(m[3], { size: 9.5, ls: 0.3, case: 'none' })}</div><span style="font-family: ${T.mono}; font-size: 14px; font-weight: 500; ${m[4] === 0 ? `color: ${T.muted}` : ''}">${m[4].toFixed(1)}</span></div>
  <div style="display: flex; flex-direction: column; align-items: center; gap: 2px">${mono(slot, { size: 9.5, ls: 1.2 })}${edge}</div>
  <div style="display: flex; align-items: center; gap: 8px; min-width: 0; flex-direction: row-reverse; text-align: right">${photo(t[0], 32)}<div style="display: flex; flex-direction: column; min-width: 0; flex-grow: 1"><span style="font-family: ${T.serif}; font-size: 15.5px; font-weight: 500; line-height: 1.15; white-space: nowrap; color: ${T.sub}">${t[1]}</span>${mono(t[3], { size: 9.5, ls: 0.3, case: 'none' })}</div><span style="font-family: ${T.mono}; font-size: 14px; font-weight: 500; color: ${T.sub}">${t[4].toFixed(1)}</span></div>
</div>`;
  }).join('');
  const inner = `${paper()}
${topBar({ tint: T.tint, ink: T.ink })}
${segmented(1, 110, { tint: T.tint, ink: T.ink })}
${masthead('Box score · projected', 'Week 10')}
<div style="position: absolute; left: 18px; top: 196px; display: flex; align-items: center; gap: 8px">${logo('LT', 30, `box-shadow: 0 0 0 2px ${T.you}`)}<div style="display: flex; flex-direction: column"><span style="font-family: ${T.serif}; font-size: 19px; font-weight: 600; line-height: 1.05">LT</span>${mono('Luis Tapia · 8–1', { size: 9.5, ls: 0.6, case: 'none' })}</div></div>
<div style="position: absolute; right: 18px; top: 196px; display: flex; align-items: center; gap: 8px; flex-direction: row-reverse; text-align: right">${logo('BkB', 30)}<div style="display: flex; flex-direction: column"><span style="font-family: ${T.serif}; font-size: 19px; font-weight: 600; line-height: 1.05">Blitzkrieg Bums</span>${mono('BkB · 3–6', { size: 9.5, ls: 0.6, case: 'none' })}</div></div>
<div style="position: absolute; left: 16px; top: 238px; font-family: ${T.serif}; font-size: 48px; font-weight: 500; line-height: 1; letter-spacing: -1px">138.3</div>
<div style="position: absolute; right: 16px; top: 238px; font-family: ${T.serif}; font-size: 48px; font-weight: 400; line-height: 1; letter-spacing: -1px; color: ${T.sub}">131.8</div>
<div style="position: absolute; left: 163px; top: 244px">${stamp('FAVORED +6.5', C.green, { rot: -7, fs: 10.5, w: 104, h: 28 })}</div>
<div style="position: absolute; left: 18px; right: 18px; top: 298px; display: flex; justify-content: space-between">${mono('Win chance 59%', { size: 10, ls: 0.8, case: 'none', color: T.sub })}<span style="font-family: ${T.serif}; font-style: italic; font-size: 14px; color: ${T.sub}">The swing: tight end, −9.6 on a bye.</span></div>
<div style="position: absolute; left: 14px; right: 14px; top: 322px; border-top: 1.5px solid ${T.ruleStrong}">${rows}</div>
${tabBar(0, { tint: 'rgba(44,41,36,0.6)', ink: T.ink })}`;
  return phone(inner, { bg: T.bg, ink: T.ink });
}

module.exports = { T, families, stamp, photo, mono, paper, masthead, section, thisWeek, matchup };
