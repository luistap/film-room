// Generates the Round 5 manager-sheet variants (Sheet-*.dc.html) from the same data as Playbook-Live,
// with the map strip rendered from Playbook-Live's own logic so it matches the live board.
const fs = require('fs');
const path = require('path');
const { load, flush, renderChunk, S } = require('./dc.js');

const live = load(path.join(S, 'look/project/Playbook-Live.dc.html'));
const src = fs.readFileSync(path.join(S, 'look/project/Playbook-Live.dc.html'), 'utf8');
const D = JSON.parse(src.match(/    const D = (\{.*\});\n/)[1]);
const M = D.M, L = D.L;
const pb = JSON.parse(fs.readFileSync(path.join(S, 'r5/pid_blob.json'), 'utf8'));
const drafts = JSON.parse(fs.readFileSync(path.join(S, 'r5/drafts.json'), 'utf8'));
const dview = JSON.parse(fs.readFileSync(path.join(S, 'r5/draft_view.json'), 'utf8'));
const OUT = path.join(S, 'look/project');

// ---------- map strip, rendered from Playbook-Live for a focused manager ----------
function mapStrip(focus) {
  const c = new live.Component();
  c.props = { accent: '#8B7CFF' };
  c.renderVals()['n' + focus].pick();
  flush();
  const v = Object.assign(c.renderVals(), { hits: [] });
  const a = live.markup.indexOf('  <div style="position: absolute; left: 0; top: 0; width: 430px; height: 932px; transform-origin');
  const b = live.markup.indexOf('  <div aria-hidden="true" style="position: absolute; top: 11px; left: 152px;');
  const chunk = live.markup.slice(a, b);
  return renderChunk(chunk, v).replace(/<button /g, '<span ').replace(/<\/button>/g, '</span>').replace(/ aria-label="[^"]*"/g, '').replace(/; transition: [^;"]*/g, '');
}

// ---------- shared bits ----------
const C = { text: '#F4F4F7', dim: '#9E9EA8', mid: '#B4B4BC', chalk: '#EDEDE4', accent: '#8B7CFF', green: '#30D158', red: '#FF5468' };
const mono = { 9: ['#3A3346', '#E4DDF5'], 10: ['#2F3A36', '#DDF0E8'] };
const ord = (n) => n + ((n % 10 === 1 && n !== 11) ? 'st' : (n % 10 === 2 && n !== 12) ? 'nd' : (n % 10 === 3 && n !== 13) ? 'rd' : 'th');
function avatar(id, size, ring, extra = '') {
  const shadow = ring ? `box-shadow: 0 0 0 ${ring};` : '';
  if (L[id]) return `<img src="${L[id]}" alt="${M[id].ab}" style="width: ${size}px; height: ${size}px; flex-shrink: 0; border-radius: 50%; background: #2A2E31; ${shadow} display: block; ${extra}">`;
  const [bg, fg] = mono[id] || ['#2A2E31', C.chalk];
  return `<span role="img" aria-label="${M[id].ab}" style="width: ${size}px; height: ${size}px; flex-shrink: 0; border-radius: 50%; background: ${bg}; color: ${fg}; ${shadow} display: flex; align-items: center; justify-content: center; font-family: Caveat, 'Marker Felt', cursive; font-size: ${Math.round(size * 0.36)}px; font-weight: 700; ${extra}">${M[id].ab}</span>`;
}
const head = (pid) => '/_blob/' + pb[String(pid)];
function photo(pid, size, ring = 'rgba(237,237,228,0.85)', extra = '') {
  return `<img src="${head(pid)}" alt="" style="width: ${size}px; height: ${size}px; border-radius: 50%; object-fit: cover; object-position: 50% 12%; background: rgba(255,255,255,0.08); box-shadow: 0 0 0 1.5px ${ring}; display: block; ${extra}">`;
}
const label = (t, color = C.dim) => `<h3 style="margin: 0; font-size: 12px; font-weight: 700; letter-spacing: 0.7px; color: ${color}">${t}</h3>`;
const rounded = "ui-rounded, 'SF Pro Rounded', -apple-system, system-ui, sans-serif";
const caveat = "Caveat, 'Marker Felt', cursive";
const closeBtn = (bg = 'rgba(255,255,255,0.12)', stroke = C.text) => `<button aria-label="Close" style="position: absolute; right: 16px; top: 16px; width: 34px; height: 34px; border-radius: 17px; background: ${bg}; display: flex; align-items: center; justify-content: center; z-index: 2">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="2.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg>
    </button>`;

// first five picks with "where are they now" badges
function picksStrip(team, size = 60) {
  const t = dview[team];
  return `<div style="display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px">` + t.top.map((x) => {
    const gone = x.nowId !== Number(team);
    let badge = '';
    if (gone) {
      const inner = x.nowId ? avatar(x.nowId, 26, '', '') : `<span style="width: 26px; height: 26px; border-radius: 13px; background: #3A3D40; color: #D8D8DE; display: flex; align-items: center; justify-content: center; font-size: 8px; font-weight: 800">FA</span>`;
      badge = `<span style="position: absolute; right: -5px; bottom: -3px; border-radius: 13px; box-shadow: 0 0 0 2.5px #15181A; display: flex">${inner}</span>`;
    }
    const sub = 'R' + x.rd + (!gone ? ' · kept' : x.nowId === 1 ? ' → you' : x.nowId ? ' → ' + M[x.nowId].ab : ' · dropped');
    const subColor = gone && x.nowId === 1 ? C.accent : C.dim;
    return `<div style="display: flex; flex-direction: column; align-items: center; gap: 3px; min-width: 0">
            <span style="position: relative; width: ${size}px; height: ${size}px; margin-bottom: 3px">${photo(x.pid, size, gone ? 'rgba(237,237,228,0.25)' : 'rgba(237,237,228,0.85)')}${badge}</span>
            <span style="max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; font-weight: 600">${x.last}</span>
            <span style="font-size: 11px; font-weight: 600; color: ${subColor}; white-space: nowrap">${sub}</span>
          </div>`;
  }).join('') + `</div>`;
}

function partnerCounts(id) {
  const p = {};
  D.T.forEach((t) => { if (t[1] === id || t[2] === id) { const o = t[1] === id ? t[2] : t[1]; p[o] = (p[o] || 0) + 1; } });
  return Object.keys(p).map(Number).sort((a, b) => p[b] - p[a]).map((o) => [o, p[o]]);
}
const tradeCount = (id) => D.T.filter((t) => t[1] === id || t[2] === id).length;

// ---------- board wrapper ----------
function board({ title, focus, sheetStyle, sheetExtra = '', content, closeBg, closeStroke }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous">
<link href="https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&amp;display=swap" rel="stylesheet">
<style>
body{margin:0}
a{color:#B7ADFF;text-decoration:none}a:hover{color:#D4CDFF}
button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;text-align:inherit;cursor:pointer}
</style>
</helmet>
<div style="width: 430px; height: 932px; position: relative; overflow: hidden; background: #181B1D; color: ${C.text}; font-family: -apple-system, system-ui, 'SF Pro Text', 'Helvetica Neue', sans-serif; font-variant-numeric: tabular-nums">
${mapStrip(focus)}
  <div aria-hidden="true" style="position: absolute; top: 11px; left: 152px; width: 126px; height: 37px; border-radius: 20px; background: #000000; z-index: 9"></div>

  <section aria-label="Manager" style="position: absolute; left: 0; right: 0; top: 186px; height: 746px; z-index: 7; border-radius: 30px 30px 0 0; overflow: hidden; ${sheetStyle}">
    ${sheetExtra}
    ${closeBtn(closeBg, closeStroke)}
    <div style="position: relative; height: 746px; overflow-y: auto; box-sizing: border-box; padding: 20px 20px 60px; display: flex; flex-direction: column; gap: 20px">
${content}
    </div>
  </section>

  <div aria-hidden="true" style="position: absolute; bottom: 8px; left: 145px; width: 140px; height: 5px; border-radius: 3px; background: #F4F4F7; z-index: 9"></div>
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":430,"height":932}}'>
class Component extends DCLogic {
  renderVals() {
    return {};
  }
}
</script>
</body>
</html>
`;
}
const glassSheet = 'background: rgba(21,24,26,0.97); backdrop-filter: blur(30px); -webkit-backdrop-filter: blur(30px); border-top: 1px solid rgba(255,255,255,0.14); box-shadow: 0 -10px 40px rgba(0,0,0,0.5)';
const tile = 'border-radius: 16px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.08)';

// ================= A · Scouting report (Glass) =================
function variantA() {
  const id = 5, g = M[id];
  const partners = partnerCounts(id);
  const fits = [['J. Meyers', '785c0971404b1a37cffc0f455d224ac2'], ['T. Lawrence', '39687032ec971470aecff031c64138b5'], ['C.J. Stroud', '1fafe19a256fcff7dc1cd849b14552e4']];
  const content = `
      <div style="display: flex; align-items: center; gap: 14px; padding-right: 44px">
        ${avatar(id, 64, '2.5px rgba(237,237,228,0.85)')}
        <div style="display: flex; flex-direction: column; gap: 1px; min-width: 0">
          <span style="font-family: ${caveat}; font-size: 30px; font-weight: 700; line-height: 1.05; color: ${C.chalk}">${g.team}</span>
          <span style="font-size: 15px; font-weight: 600">${g.mgr}</span>
          <span style="font-size: 13px; color: ${C.dim}">${g.rec} · ${ord(g.seed)} · won 2025</span>
        </div>
      </div>

      <p style="margin: 0; font-size: 21px; font-weight: 600; line-height: 1.3; letter-spacing: -0.2px">The league’s trade hub. <span style="color: ${C.mid}">${tradeCount(id)} trades this season, the most of anyone, a year after winning the title.</span></p>

      <div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px">
        <div style="${tile}; padding: 10px 12px; display: flex; flex-direction: column; gap: 2px"><span style="font-family: ${rounded}; font-size: 28px; font-weight: 600">1–1</span><span style="font-size: 12px; color: ${C.dim}">series with you</span></div>
        <div style="${tile}; padding: 10px 12px; display: flex; flex-direction: column; gap: 2px"><span style="font-family: ${rounded}; font-size: 28px; font-weight: 600">7</span><span style="font-size: 12px; color: ${C.dim}">trades with you</span></div>
        <div style="${tile}; padding: 10px 12px; display: flex; flex-direction: column; gap: 2px"><span style="font-family: ${rounded}; font-size: 28px; font-weight: 600">23</span><span style="font-size: 12px; color: ${C.dim}">offers withdrawn</span></div>
      </div>

      <div style="display: flex; flex-direction: column; gap: 10px">
        ${label('TRADES WITH · 2026')}
        <div style="display: grid; grid-template-columns: repeat(9, minmax(0, 1fr)); gap: 4px">
          ${partners.map(([o, n]) => `<div style="display: flex; flex-direction: column; align-items: center; gap: 4px">${avatar(o, 36, o === 1 ? '2px ' + C.accent : '1.5px rgba(237,237,228,0.5)')}<span style="font-size: 12px; font-weight: 700; color: ${o === 1 ? C.accent : C.text}">${n}</span></div>`).join('')}
        </div>
      </div>

      <div style="display: flex; flex-direction: column; gap: 12px">
        <div style="display: flex; align-items: baseline; justify-content: space-between; gap: 10px">${label('FIRST FIVE PICKS · 2026')}<span style="font-size: 12px; color: ${C.dim}">all five traded away</span></div>
        ${picksStrip('5', 62)}
      </div>

      <div style="display: flex; align-items: center; gap: 12px; padding: 12px; border-radius: 16px; background: rgba(139,124,255,0.10); border: 1px solid rgba(139,124,255,0.28)">
        <span style="display: flex; flex-shrink: 0">${fits.map(([, b], i) => `<img src="/_blob/${b}" alt="" style="width: 36px; height: 36px; border-radius: 18px; object-fit: cover; object-position: 50% 12%; background: #23262A; box-shadow: 0 0 0 2px #1C1D27; ${i ? 'margin-left: -10px;' : ''}">`).join('')}</span>
        <span style="display: flex; flex-direction: column; gap: 1px; min-width: 0"><span style="font-size: 14px; font-weight: 600">Thin at WR and QB this week</span><span style="font-size: 12px; color: ${C.mid}">Your Meyers, Lawrence or Stroud would fit</span></span>
      </div>`;
  return board({ title: 'Manager sheet — A · Scouting report', focus: id, sheetStyle: glassSheet, content });
}

// ================= B · Trading card (Glass) =================
function variantB() {
  const id = 5, g = M[id];
  const rep = dview['5'].rep;
  const stat = (k, v) => `<div style="display: flex; flex-direction: column; align-items: center; gap: 1px; padding: 8px 0"><span style="font-size: 10px; font-weight: 700; letter-spacing: 0.8px; color: ${C.dim}">${k}</span><span style="font-family: ${rounded}; font-size: 19px; font-weight: 600">${v}</span></div>`;
  const games = g.games.slice().reverse().map((x) => `<span style="display: flex; align-items: center; gap: 8px; padding: 6px 10px; border-radius: 12px; background: rgba(255,255,255,0.05); font-size: 13px"><span style="color: ${C.dim}">’${String(x[0]).slice(2)} · Wk ${x[1]}</span><span style="font-weight: 600">${x[3].toFixed(1)}–${x[4].toFixed(1)}</span><span style="font-weight: 800; color: ${x[2] === 'W' ? C.green : C.red}">${x[2]}</span></span>`).join('');
  const content = `
      <div style="position: relative; flex-shrink: 0; border-radius: 24px; overflow: hidden; background: linear-gradient(155deg, #2D2745 0%, #1C2125 52%, #1F2D29 100%); border: 1px solid rgba(255,255,255,0.16); box-shadow: 0 12px 30px rgba(0,0,0,0.35)">
        <div aria-hidden="true" style="position: absolute; inset: 0; background: linear-gradient(115deg, rgba(255,255,255,0) 28%, rgba(255,255,255,0.07) 44%, rgba(255,255,255,0) 60%)"></div>
        <div style="position: relative; display: flex; justify-content: space-between; align-items: center; padding: 14px 16px 0 16px; margin-right: 40px">
          <span style="font-size: 10px; font-weight: 700; letter-spacing: 1.2px; color: ${C.mid}">LA CRIB CUP v4 · 2026</span>
          <span style="padding: 3px 9px; border-radius: 10px; background: rgba(237,237,228,0.92); color: #15171A; font-size: 11px; font-weight: 800">2025 CHAMPION</span>
        </div>
        <div style="position: relative; display: flex; align-items: center; gap: 16px; padding: 16px 16px 14px">
          ${avatar(id, 104, '3px rgba(237,237,228,0.9)')}
          <div style="display: flex; flex-direction: column; gap: 2px; min-width: 0">
            <span style="font-family: ${caveat}; font-size: 44px; font-weight: 700; line-height: 0.95; color: ${C.chalk}">${g.team}</span>
            <span style="font-size: 16px; font-weight: 600">${g.mgr}</span>
            <span style="font-size: 13px; color: ${C.mid}">Last five: ${g.l5.split('').join(' ')}</span>
          </div>
        </div>
        <div style="position: relative; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); border-top: 1px solid rgba(255,255,255,0.12); background: rgba(0,0,0,0.18)">
          ${stat('RECORD', g.rec.replace('-', '–'))}${stat('SEED', ord(g.seed))}${stat('PTS FOR', Math.round(g.pf))}${stat('TRADES', tradeCount(id))}
        </div>
      </div>

      <div style="display: flex; flex-direction: column; gap: 12px">
        ${label('YOU VS ' + g.team.toUpperCase())}
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 16px; ${tile}">
          <span style="display: flex; flex-direction: column; align-items: center; gap: 4px">${avatar(1, 44, '2px ' + C.accent)}<span style="font-size: 12px; font-weight: 600; color: ${C.accent}">You</span></span>
          <span style="display: flex; flex-direction: column; align-items: center; gap: 2px"><span style="font-family: ${rounded}; font-size: 40px; font-weight: 600; line-height: 1">1 – 1</span><span style="font-size: 12px; color: ${C.dim}">series even</span></span>
          <span style="display: flex; flex-direction: column; align-items: center; gap: 4px">${avatar(id, 44, '1.5px rgba(237,237,228,0.85)')}<span style="font-size: 12px; font-weight: 600">${g.ab}</span></span>
        </div>
        <div style="display: flex; flex-wrap: wrap; gap: 6px">${games}</div>
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px">
          <span style="font-size: 13px; color: ${C.mid}">7 trades together · 23 offers withdrawn</span>
          <button style="flex-shrink: 0; padding: 7px 12px; border-radius: 14px; background: rgba(255,255,255,0.10); font-size: 13px; font-weight: 600">See trades</button>
        </div>
      </div>

      <div style="display: flex; flex-direction: column; gap: 12px">
        <div style="display: flex; flex-direction: column; gap: 3px">${label('THEIR GUYS · DRAFTED IN 2025 AND 2026')}<span style="font-size: 12px; color: ${C.dim}">The only players they took in both drafts. 2024 needs your ESPN login.</span></div>
        <div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px">
          ${rep.map((x) => `<div style="display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 12px 6px 10px; ${tile}">${photo(x.pid, 64)}<span style="margin-top: 4px; font-size: 13px; font-weight: 600">${x.last}</span><span style="font-size: 11px; color: ${C.dim}">R${x.r25} → R${x.r26}</span></div>`).join('')}
        </div>
      </div>`;
  return board({ title: 'Manager sheet — B · Trading card', focus: id, sheetStyle: glassSheet, content });
}

// ================= C · Chalk sheet (Playbook surface) =================
function variantC() {
  const id = 5, g = M[id];
  const p25 = dview['5'].p25.slice(0, 8), p26 = dview['5'].p26.slice(0, 8);
  const weeksActive = new Set(D.T.filter((t) => t[1] === id || t[2] === id).map((t) => t[0])).size;
  const r1 = { 2025: drafts['2025']['5'][0], 2026: drafts['2026']['5'][0] };
  const chalkH = (t) => `<div style="display: flex; flex-direction: column; gap: 0"><span style="font-family: ${caveat}; font-size: 27px; font-weight: 700; color: ${C.chalk}; line-height: 1.1">${t}</span><svg width="150" height="8" viewBox="0 0 150 8" aria-hidden="true" style="overflow: visible"><path d="M2 5 C40 2, 90 7, 146 3" stroke="rgba(237,237,228,0.55)" stroke-width="2" fill="none" stroke-linecap="round" filter="url(#chalk)"></path></svg></div>`;
  const note = (t) => `<div style="display: flex; gap: 10px; align-items: baseline"><span style="font-family: ${caveat}; font-size: 22px; font-weight: 700; color: rgba(237,237,228,0.6)">→</span><span style="font-family: ${caveat}; font-size: 23px; font-weight: 600; line-height: 1.15; color: ${C.chalk}">${t}</span></div>`;
  const cell = (pos) => {
    const wr = pos === 'WR';
    return `<span style="width: 34px; height: 34px; border-radius: 17px; display: flex; align-items: center; justify-content: center; font-family: ${caveat}; font-size: 17px; font-weight: 700; ${wr ? 'background: rgba(237,237,228,0.88); color: #191C1E;' : 'border: 1.5px solid rgba(237,237,228,0.4); color: rgba(237,237,228,0.75);'}">${pos}</span>`;
  };
  const row = (yr, list) => `<div style="display: grid; grid-template-columns: 50px repeat(8, 34px); align-items: center; column-gap: 8px">
          <span style="display: flex; flex-direction: column; align-items: center; gap: 2px">${photo(r1[yr].pid, 44, 'rgba(237,237,228,0.7)')}<span style="font-family: ${caveat}; font-size: 16px; font-weight: 700; color: rgba(237,237,228,0.7)">’${String(yr).slice(2)}</span></span>
          ${list.map(cell).join('')}
        </div>`;
  const tallies = partnerCounts(id).slice(0, 4).map(([o, n]) => `<div style="display: flex; align-items: center; gap: 12px">${avatar(o, 32, o === 1 ? '2px ' + C.accent : '1.5px rgba(237,237,228,0.6)')}<span style="font-family: ${caveat}; font-size: 20px; font-weight: 700; width: 44px; color: ${o === 1 ? C.accent : C.chalk}">${o === 1 ? 'you' : M[o].ab}</span><svg width="${n * 9 + 6}" height="26" viewBox="0 0 ${n * 9 + 6} 26" aria-label="${n} trades" style="overflow: visible"><g stroke="${o === 1 ? C.accent : 'rgba(237,237,228,0.85)'}" stroke-width="2.2" stroke-linecap="round" filter="url(#chalk)">${Array.from({ length: Math.min(n, 4) }, (_, i) => `<path d="M${4 + i * 9} 3 L${3 + i * 9} 23"></path>`).join('')}${n >= 5 ? '<path d="M-1 18 L38 6"></path>' : ''}</g></svg></div>`).join('');
  const content = `
      <div style="display: flex; align-items: center; gap: 14px; padding-right: 44px">
        <span style="position: relative; width: 68px; height: 68px; flex-shrink: 0">${avatar(id, 64, '', 'position: absolute; left: 2px; top: 2px')}<svg width="76" height="76" viewBox="0 0 76 76" aria-hidden="true" style="position: absolute; left: -4px; top: -4px; overflow: visible"><path d="M38 3 C58 2, 74 18, 73 38 C72 58, 57 73, 37 73 C17 72, 3 57, 3 37 C4 19, 18 5, 40 4" stroke="rgba(237,237,228,0.9)" stroke-width="2.4" fill="none" stroke-linecap="round" filter="url(#chalk)"></path></svg></span>
        <div style="display: flex; flex-direction: column; gap: 0; min-width: 0">
          <span style="font-family: ${caveat}; font-size: 42px; font-weight: 700; line-height: 0.95; color: ${C.chalk}">${g.team}</span>
          <span style="font-size: 14px; color: ${C.mid}">${g.mgr} · ${g.rec} · ${ord(g.seed)}</span>
        </div>
      </div>

      <div style="display: flex; flex-direction: column; gap: 8px">
        ${chalkH('Scouting notes')}
        ${note('Traded in ' + weeksActive + ' of 9 weeks. ' + tradeCount(id) + ' deals, most in the league.')}
        ${note('Won the whole thing in 2025.')}
        ${note('You: 1–1 head to head, 7 trades together.')}
      </div>

      <div style="display: flex; flex-direction: column; gap: 10px">
        ${chalkH('Draft habits')}
        <div style="display: grid; grid-template-columns: 50px repeat(8, 34px); column-gap: 8px; font-family: ${caveat}; font-size: 16px; font-weight: 700; color: rgba(237,237,228,0.55); text-align: center">
          <span>R1 pick</span>${[1, 2, 3, 4, 5, 6, 7, 8].map((r) => `<span>R${r}</span>`).join('')}
        </div>
        ${row(2025, p25)}
        ${row(2026, p26)}
        <div style="position: relative; padding-left: 58px">
          <svg width="90" height="30" viewBox="0 0 90 30" aria-hidden="true" style="position: absolute; left: 76px; top: -6px; overflow: visible"><path d="M58 28 C40 24, 26 18, 22 4 M16 11 L22 3 L28 10" stroke="rgba(237,237,228,0.75)" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" filter="url(#chalk)"></path></svg>
          <span style="display: block; padding: 18px 0 0 78px; font-family: ${caveat}; font-size: 22px; font-weight: 600; line-height: 1.15; color: ${C.chalk}">WR, WR in rounds 1–2 both years. No QB before round 4.</span>
        </div>
      </div>

      <div style="display: flex; flex-direction: column; gap: 10px">
        ${chalkH('Favorite partners')}
        ${tallies}
      </div>`;
  const chalkSheet = 'background: radial-gradient(120% 70% at 30% 0%, #272D2F 0%, #191C1E 70%); box-shadow: 0 -10px 40px rgba(0,0,0,0.55)';
  const extra = `<svg aria-hidden="true" width="430" height="746" style="position: absolute; left: 0; top: 0; pointer-events: none"><rect width="430" height="746" filter="url(#grain)" opacity="0.08"></rect><path d="M24 1.5 H406" stroke="rgba(237,237,228,0.7)" stroke-width="2" filter="url(#chalk)"></path></svg>`;
  return board({ title: 'Manager sheet — C · Chalk', focus: id, sheetStyle: chalkSheet, sheetExtra: extra, content, closeBg: 'rgba(237,237,228,0.10)', closeStroke: C.chalk });
}

// ================= D · Fewer, bigger facts (WIN) =================
function variantD() {
  const id = 10, g = M[id];
  const fact = (num, color, title, sub) => `<div style="display: grid; grid-template-columns: 112px minmax(0, 1fr); align-items: center; gap: 14px; padding: 14px 0; border-top: 1px solid rgba(255,255,255,0.08)">
          <span style="font-family: ${rounded}; font-size: 46px; font-weight: 600; line-height: 1; letter-spacing: -1px; color: ${color}">${num}</span>
          <span style="display: flex; flex-direction: column; gap: 2px"><span style="font-size: 16px; font-weight: 600">${title}</span><span style="font-size: 13px; color: ${C.dim}">${sub}</span></span>
        </div>`;
  const content = `
      <div style="display: flex; align-items: center; gap: 12px; padding-right: 44px">
        ${avatar(id, 52, '2.5px rgba(237,237,228,0.85)')}
        <div style="display: flex; flex-direction: column; gap: 1px">
          <span style="font-family: ${caveat}; font-size: 28px; font-weight: 700; line-height: 1; color: ${C.chalk}">${g.team}</span>
          <span style="font-size: 14px; color: ${C.mid}">${g.mgr} · ${g.rec} · ${ord(g.seed)}</span>
        </div>
      </div>

      <div style="display: flex; flex-direction: column">
        ${fact(g.h2h.replace('-', '–'), C.green, 'You’ve won every game against them', '2025 and 2026, by ' + Math.round(g.games.reduce((a, x) => a + x[3] - x[4], 0) / g.games.length) + ' points on average')}
        ${fact(String(tradeCount(id)), C.text, 'Trades this season', 'One with you: Javonte Williams, week 2')}
        ${fact('9<span style="font-size: 24px; color: ' + C.dim + '">/17</span>', C.text, 'Draft picks still on the team', 'Kept their top three picks')}
      </div>

      <div style="display: flex; flex-direction: column; gap: 12px">
        ${label('FIRST FIVE PICKS · 2026')}
        ${picksStrip('10', 62)}
      </div>`;
  return board({ title: 'Manager sheet — D · Big facts', focus: id, sheetStyle: glassSheet, content });
}

const out = { 'Sheet-A-Scouting.dc.html': variantA(), 'Sheet-B-Card.dc.html': variantB(), 'Sheet-C-Chalk.dc.html': variantC(), 'Sheet-D-Facts.dc.html': variantD() };
for (const [f, h] of Object.entries(out)) { fs.writeFileSync(path.join(OUT, f), h); console.log('wrote', f, h.length); }
