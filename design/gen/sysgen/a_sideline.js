// A · Sideline — Liquid Glass cards on a dark base, chalk only for the coach's note.
const K = require('./core');
const { ROWS, tier, fmt, C, head, logo, phone, topBar, segmented, tabBar, glassBg, rEllipse, rLine, rPath, strokePaths, FILTERS } = K;

const T = {
  bg: `radial-gradient(120% 55% at 10% -8%, rgba(48,209,88,0.20) 0%, rgba(0,0,0,0) 62%), radial-gradient(90% 45% at 105% 108%, rgba(139,124,255,0.18) 0%, rgba(0,0,0,0) 60%), #0E0F12`,
  ink: '#F4F4F7', sub: '#B4B4BC', muted: '#9E9EA8', chalk: '#EDEDE4',
  card: 'background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.09)',
  round: "ui-rounded, 'SF Pro Rounded', -apple-system, system-ui, sans-serif",
  hand: "Caveat, 'Marker Felt', cursive",
};
const families = ['Caveat:wght@600;700'];

function chip(kind, label, o = {}) {
  const base = 'display: inline-flex; align-items: center; gap: 3px; padding: 3px 9px; border-radius: 999px; font-size: 13px; white-space: nowrap;';
  const s = {
    sg: `background: ${C.green}; color: #04210E; font-weight: 700`, g: `background: rgba(255,255,255,0.06); color: ${C.green}; font-weight: 600`,
    n: `background: rgba(255,255,255,0.06); color: ${T.muted}; font-weight: 500`, b: `background: rgba(255,255,255,0.06); color: ${C.red}; font-weight: 600`,
    sb: `background: ${C.red}; color: #2B0309; font-weight: 700`, h: `background: rgba(255,159,10,0.16); color: ${C.orange}; font-weight: 700`,
  }[kind];
  return `<span style="${base} ${s}; ${o.style || ''}">${label}</span>`;
}
const glyph = (k) => ({ sg: '▲', g: '▲', n: '●', b: '▼', sb: '▼' }[k] || '');

// chalk overlay drawn around an inline element
function chalkLoop(w, h, seed = 4, color = T.chalk) {
  const ds = rEllipse(w / 2 + 10, h / 2 + 8, w + 14, h + 12, { seed, roughness: 1.2 });
  return `<svg aria-hidden="true" width="${w + 20}" height="${h + 16}" style="position: absolute; left: -10px; top: -8px; overflow: visible; pointer-events: none">${strokePaths(ds, color, 1.8, 'filter="url(#chalk)" opacity="0.92"')}</svg>`;
}
const defs = `<svg width="0" height="0" style="position: absolute" aria-hidden="true"><defs>${FILTERS}</defs></svg>`;

function thisWeek() {
  const under = strokePaths(rLine(24, 300, 150, 296, { seed: 5, roughness: 1.4 }), T.chalk, 2.4, 'filter="url(#chalk)" opacity="0.85"');
  const arrow = strokePaths(rPath('M262 262 Q215 268 168 262', { seed: 2 }), T.chalk, 2, 'filter="url(#chalk)" opacity="0.85"')
    + strokePaths(rPath('M176 255 L166 262 L177 269', { seed: 3, roughness: 0.6 }), T.chalk, 2, 'filter="url(#chalk)" opacity="0.85"');
  const inner = `${defs}
${topBar()}
${segmented(0, 110)}
<nav aria-label="Weeks" style="position: absolute; left: 18px; right: 18px; top: 160px; display: flex; align-items: center; justify-content: space-between; font-size: 15px">
  <a href="#" style="color: ${T.muted}; padding: 8px 6px">7</a><a href="#" style="color: ${T.muted}; padding: 8px 6px">8</a><a href="#" style="color: ${T.muted}; padding: 8px 6px">9</a>
  <a href="#" aria-current="page" style="color: ${T.ink}; font-weight: 600; padding: 7px 16px; border-radius: 18px; ${glassBg()}">Week 10 · Nov 12–16</a>
  <a href="#" style="color: ${T.muted}; padding: 8px 6px">11</a><a href="#" style="color: ${T.muted}; padding: 8px 6px">12</a>
</nav>
<div style="position: absolute; left: 22px; top: 212px; font-size: 15px; color: ${T.sub}">Projected margin</div>
<div style="position: absolute; left: 20px; top: 228px; font-family: ${T.round}; font-size: 66px; font-weight: 600; letter-spacing: -1.5px; line-height: 1.05">+6.5</div>
<svg aria-hidden="true" width="430" height="932" style="position: absolute; left: 0; top: 0; pointer-events: none">${under}${arrow}</svg>
<div style="position: absolute; left: 268px; top: 238px; width: 150px; font-family: ${T.hand}; font-size: 23px; font-weight: 700; line-height: 0.95; color: ${T.chalk}; transform: rotate(-3deg)">even with<br>no TE this week</div>
<div style="position: absolute; left: 22px; top: 312px; display: flex; align-items: center; gap: 8px; font-size: 14px; color: ${T.sub}">${logo('LT', 24)}<span style="color: ${T.ink}; font-weight: 600">LT 138.3</span><span>vs</span>${logo('BkB', 24)}<span>Blitzkrieg Bums 131.8</span></div>

<div style="position: absolute; left: 18px; right: 18px; top: 352px; display: grid; grid-template-columns: 1fr 1fr; gap: 10px">
  <div style="height: 100px; box-sizing: border-box; border-radius: 26px; ${T.card}; padding: 10px 14px; display: flex; align-items: center; gap: 12px">
    <svg width="74" height="74" viewBox="0 0 84 84" role="img" aria-label="7 of 10 starters set"><g transform="rotate(-90 42 42)" fill="none" stroke-width="8">
      <circle cx="42" cy="42" r="34" stroke="rgba(255,255,255,0.08)"></circle><circle cx="42" cy="42" r="34" stroke="#8B7CFF" stroke-dasharray="146.5 500"></circle>
      <circle cx="42" cy="42" r="34" stroke="${C.orange}" stroke-dasharray="18.4 500" stroke-dashoffset="-149.5"></circle><circle cx="42" cy="42" r="34" stroke="#8E8E96" stroke-dasharray="18.4 500" stroke-dashoffset="-170.9"></circle>
      <circle cx="42" cy="42" r="34" stroke="${C.green}" stroke-dasharray="18.4 500" stroke-dashoffset="-192.2"></circle></g>
      <text x="42" y="47" text-anchor="middle" fill="${T.ink}" font-size="17" font-weight="600" font-family="ui-rounded, -apple-system, system-ui, sans-serif">7/10</text></svg>
    <div style="display: flex; flex-direction: column; gap: 3px; font-size: 12px; color: ${T.sub}"><span style="font-size: 13px; color: ${T.ink}; font-weight: 600">Lineup set</span><span><span style="color: ${C.orange}">■</span> 1 bye</span><span><span style="color: #8E8E96">■</span> 1 no call</span><span><span style="color: ${C.green}">■</span> 1 call</span></div>
  </div>
  <div style="height: 100px; box-sizing: border-box; border-radius: 26px; ${T.card}; padding: 12px 14px; display: flex; flex-direction: column; gap: 2px">
    <span style="font-size: 13px; color: ${T.sub}">First lock</span><span style="font-family: ${T.round}; font-size: 28px; font-weight: 600; letter-spacing: -0.5px">Thu 7:15</span><span style="margin-top: auto; font-size: 13px; color: ${T.sub}">Giants D/ST vs WSH</span>
  </div>
</div>

<h2 style="position: absolute; left: 20px; top: 466px; margin: 0; font-size: 19px; font-weight: 700">Needs a look</h2>
<div style="position: absolute; left: 18px; right: 18px; top: 500px; display: flex; flex-direction: column; gap: 10px">
  <a href="#" style="display: flex; align-items: center; gap: 12px; border-radius: 22px; ${T.card}; padding: 10px 14px 10px 10px">
    <span style="position: relative; width: 50px; height: 50px; flex-shrink: 0">${head('Colston Loveland', 50)}<span style="position: absolute; left: -2px; bottom: -3px; padding: 1px 5px; border-radius: 6px; background: #1C1C22; border: 1px solid rgba(255,255,255,0.14); font-size: 10px; font-weight: 700; color: #D8D8DE">TE</span></span>
    <span style="display: flex; flex-direction: column; gap: 1px; flex-grow: 1; min-width: 0"><span style="font-size: 16px; font-weight: 600">Colston Loveland</span><span style="font-size: 13px; color: ${T.muted}">CHI on bye · no TE on your bench</span></span>
    ${chip('h', 'BYE', { style: 'border-radius: 8px; font-size: 12px' })}
  </a>
  <a href="#" style="display: flex; flex-direction: column; gap: 9px; border-radius: 22px; ${T.card}; padding: 10px 14px 12px 10px">
    <span style="display: flex; align-items: center; gap: 12px">
      <span style="position: relative; width: 50px; height: 50px; flex-shrink: 0">${head('Garrett Wilson', 50)}<span style="position: absolute; left: -2px; bottom: -3px; padding: 1px 5px; border-radius: 6px; background: #1C1C22; border: 1px solid rgba(255,255,255,0.14); font-size: 10px; font-weight: 700; color: #D8D8DE">WR</span></span>
      <span style="display: flex; flex-direction: column; gap: 1px; flex-grow: 1; min-width: 0"><span style="display: flex; align-items: center; gap: 6px; font-size: 16px; font-weight: 600">Garrett Wilson ${chip('h', 'Q', { style: 'padding: 1px 6px; border-radius: 6px; font-size: 11px' })}</span><span style="font-size: 13px; color: ${T.muted}">vs BUF · Sun 12:00 PM · proj 12.7</span></span>
      <span style="padding: 5px 11px; border-radius: 999px; border: 1.5px solid rgba(255,255,255,0.35); font-size: 13px; font-weight: 600; flex-shrink: 0">No call</span>
    </span>
    <span style="display: flex; gap: 6px; padding-left: 62px; flex-wrap: wrap">${chip('g', '▲ Role')}${chip('b', '▼ Matchup')}${chip('n', 'Market Wed')}${chip('h', 'Health Q', { style: 'font-weight: 600' })}</span>
    <span style="padding-left: 62px; font-size: 13px; color: ${T.muted}">Settles with <span style="color: ${T.ink}; font-weight: 600">Friday's practice report</span></span>
  </a>
  <a href="#" style="display: flex; align-items: center; gap: 12px; border-radius: 22px; ${T.card}; padding: 10px 18px 10px 10px">
    <span style="position: relative; width: 64px; height: 50px; flex-shrink: 0">
      <span style="position: absolute; right: 0; top: 8px; opacity: 0.55">${head('Jakobi Meyers', 36)}</span>
      <span style="position: absolute; left: 0; top: 0">${head('Jameson Williams', 50, 'box-shadow: 0 0 0 2px #15161B; background: #24242B')}</span>
      <span style="position: absolute; left: -2px; bottom: -3px; padding: 1px 5px; border-radius: 6px; background: #1C1C22; border: 1px solid rgba(255,255,255,0.14); font-size: 10px; font-weight: 700; color: #D8D8DE">FLEX</span>
    </span>
    <span style="display: flex; flex-direction: column; gap: 1px; flex-grow: 1; min-width: 0"><span style="font-size: 16px; font-weight: 600">Start Jameson Williams</span><span style="font-size: 13px; color: ${T.muted}">over Jakobi Meyers · 3 of 4 agree</span></span>
    <span style="position: relative; font-size: 16px; font-weight: 700; color: ${C.green}; flex-shrink: 0">▲ 1.8${chalkLoop(46, 20, 6)}</span>
  </a>
</div>
<div style="position: absolute; left: 18px; top: 838px; display: flex; gap: 8px">
  ${['Josh Allen', 'Kenneth Walker III', 'Chuba Hubbard', 'Javonte Williams'].map((n) => `<div style="width: 96px; height: 90px; border-radius: 22px; ${T.card}; display: flex; flex-direction: column; align-items: center; padding-top: 10px; box-sizing: border-box">${head(n, 44)}</div>`).join('')}
</div>
${tabBar(0)}`;
  return phone(inner, { bg: T.bg });
}

function matchup() {
  const rows = ROWS.map(([slot, m, t], i) => {
    const e = +(m[4] - t[4]).toFixed(1); const k = tier(e);
    const tag = (x) => (x[5] ? ` ${chip('h', x[5], { style: 'padding: 0 5px; border-radius: 5px; font-size: 10px' })}` : '');
    const ePill = k === 'n' ? `<span style="font-size: 12px; font-weight: 600; color: ${T.muted}">${fmt(e)}</span>` : chip(k, glyph(k) + ' ' + fmt(e).replace(/^[+−]/, ''), { style: 'padding: 1px 6px; font-size: 11px' });
    return `<div style="display: grid; grid-template-columns: minmax(0,1fr) 54px minmax(0,1fr); align-items: center; height: 49px; ${i ? 'border-top: 1px solid rgba(255,255,255,0.06);' : ''}">
  <div style="display: flex; align-items: center; gap: 6px; min-width: 0">${head(m[0], 30)}<div style="display: flex; flex-direction: column; min-width: 0; flex-grow: 1"><span style="font-size: 13px; font-weight: 600; white-space: nowrap">${m[1]}${tag(m)}</span><span style="font-size: 10.5px; color: ${T.muted}; white-space: nowrap">${m[3]}</span></div><span style="font-family: ${T.round}; font-size: 15px; font-weight: 600; ${m[4] === 0 ? `color: ${T.muted}` : ''}">${m[4].toFixed(1)}</span></div>
  <div style="display: flex; flex-direction: column; align-items: center; gap: 2px"><span style="font-size: 10px; font-weight: 700; color: ${T.muted}; letter-spacing: 0.4px">${slot}</span>${ePill}</div>
  <div style="display: flex; align-items: center; gap: 6px; min-width: 0; flex-direction: row-reverse; text-align: right">${head(t[0], 30)}<div style="display: flex; flex-direction: column; min-width: 0; flex-grow: 1"><span style="font-size: 13px; font-weight: 600; white-space: nowrap">${t[1]}</span><span style="font-size: 10.5px; color: ${T.muted}; white-space: nowrap">${t[3]}</span></div><span style="font-family: ${T.round}; font-size: 15px; font-weight: 600">${t[4].toFixed(1)}</span></div>
</div>`;
  }).join('');
  const inner = `${defs}
${topBar()}
${segmented(1, 110)}
<div style="position: absolute; left: 16px; right: 16px; top: 160px; height: 148px; box-sizing: border-box; border-radius: 28px; ${T.card}; padding: 14px 16px">
  <div style="display: flex; justify-content: space-between; align-items: flex-start">
    <div style="display: flex; flex-direction: column; gap: 4px">${logo('LT', 46, 'box-shadow: 0 0 0 2.5px #8B7CFF')}<span style="font-size: 13px; font-weight: 600">LT <span style="color: ${T.muted}; font-weight: 500">8-1</span></span></div>
    <div style="display: flex; align-items: baseline; gap: 10px; margin-top: 6px; font-family: ${T.round}; font-weight: 600"><span style="font-size: 36px; letter-spacing: -0.8px">138.3</span><span style="font-size: 14px; color: ${T.muted}">proj</span><span style="font-size: 36px; letter-spacing: -0.8px; color: ${T.sub}">131.8</span></div>
    <div style="display: flex; flex-direction: column; gap: 4px; align-items: flex-end">${logo('BkB', 46)}<span style="font-size: 13px; font-weight: 600">BkB <span style="color: ${T.muted}; font-weight: 500">3-6</span></span></div>
  </div>
  <div style="margin-top: 12px; display: flex; height: 6px; border-radius: 3px; overflow: hidden; background: rgba(255,255,255,0.10)"><span style="width: 59%; background: #8B7CFF"></span></div>
  <div style="margin-top: 6px; display: flex; justify-content: space-between; font-size: 12px; color: ${T.muted}"><span><span style="color: ${T.ink}; font-weight: 600">59%</span> win chance</span><span style="font-family: ${T.hand}; font-size: 19px; font-weight: 700; color: ${T.chalk}; margin-top: -6px">TE bye is the swing: −9.6</span></div>
</div>
<div style="position: absolute; left: 16px; right: 16px; top: 322px; border-radius: 24px; ${T.card}; padding: 2px 12px">${rows}</div>
${tabBar(0)}`;
  return phone(inner, { bg: T.bg });
}

module.exports = { T, families, chip, glyph, chalkLoop, thisWeek, matchup };
