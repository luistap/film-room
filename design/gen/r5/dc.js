// Minimal x-dc runner for local checks: loads a .dc.html board's logic class with a DCLogic stub,
// renders its markup (holes, sc-for, sc-if) for a given state, and maps /_blob/ ids to local files.
const fs = require('fs');
const path = require('path');
const S = path.resolve(__dirname, '..');

const timers = [];
global.setTimeout = (fn, ms) => { timers.push({ fn, ms }); return timers.length; };
global.clearTimeout = () => {};
global.setInterval = (fn, ms) => { timers.push({ fn, ms, every: true }); return timers.length; };
global.clearInterval = () => {};
function flush() { while (timers.length) { const t = timers.shift(); if (!t.every) t.fn(); } }

class DCLogic { constructor() { this.props = {}; this.state = {}; } setState(s) { Object.assign(this.state, s); } }

function load(file) {
  const src = fs.readFileSync(file, 'utf8');
  const js = src.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/)[1];
  const Component = new Function('DCLogic', js + '\n;return Component;')(DCLogic);
  const body = src.match(/<x-dc>([\s\S]*)<\/x-dc>/)[1];
  const helmet = (body.match(/<helmet>([\s\S]*?)<\/helmet>/) || [, ''])[1];
  return { Component, markup: body.replace(/<helmet>[\s\S]*?<\/helmet>/, ''), helmet };
}

function get(scope, expr) {
  expr = expr.trim();
  if (expr === 'true') return true;
  if (expr === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(expr)) return Number(expr);
  let v = scope;
  for (const k of expr.split('.')) { if (v == null) return undefined; v = v[k]; }
  return v;
}

// Parse into a tree of text / sc-for / sc-if nodes.
function parse(s) {
  const re = /<(\/?)(sc-for|sc-if)([^>]*)>/g;
  const root = { kids: [] }; const stack = [root]; let last = 0, m;
  while ((m = re.exec(s))) {
    stack[stack.length - 1].kids.push(s.slice(last, m.index));
    last = re.lastIndex;
    if (m[1]) { const n = stack.pop(); if (n.tag !== m[2]) throw new Error('mismatched ' + m[2]); }
    else {
      const attrs = {}; m[3].replace(/([\w-]+)="([^"]*)"/g, (_, k, v) => { attrs[k] = v; });
      const n = { tag: m[2], attrs, kids: [] };
      stack[stack.length - 1].kids.push(n); stack.push(n);
    }
  }
  stack[0].kids.push(s.slice(last));
  if (stack.length !== 1) throw new Error('unclosed ' + stack[stack.length - 1].tag);
  return root;
}
const unhole = (v) => v.replace(/^\{\{|\}\}$/g, '');
function render(node, scope, missing) {
  return node.kids.map((k) => {
    if (typeof k === 'string') {
      return k.replace(/\s(on[A-Z]\w*)="\{\{[^}]*\}\}"/g, '').replace(/\{\{([^}]+)\}\}/g, (_, e) => {
        const v = get(scope, e);
        if (v === undefined) missing.add(e.trim());
        return v === undefined ? '' : String(v);
      });
    }
    if (k.tag === 'sc-if') return get(scope, unhole(k.attrs.value)) ? render(k, scope, missing) : '';
    const list = get(scope, unhole(k.attrs.list)) || [];
    if (!Array.isArray(list)) throw new Error('sc-for list not an array: ' + k.attrs.list);
    return list.map((it) => render(k, Object.assign(Object.create(scope), { [k.attrs.as]: it }), missing)).join('');
  }).join('');
}

function blobMap() {
  const map = {};
  const pv = fs.readFileSync(path.join(S, 'geo/preview_board.py'), 'utf8');
  for (const m of pv.matchAll(/'([0-9a-f]{32})':'([^']+)'/g)) map[m[1]] = m[2];
  for (const m of pv.matchAll(/\('(\w+)','([0-9a-f]{32})'\)/g)) map[m[2]] = 'dl_assets/heads2/' + m[1] + '.png';
  const extra = { '454568f0c3d0d51c60102056603ddd14': 'dl_assets/heads/Kenneth_Walker_III.png', '5c53b8d1b3d63d221554c5dd8ed79c62': 'dl_assets/heads/Josh_Allen.png', '8ff984f288dca9cd5116b658b71fb84a': 'dl_assets/heads/Garrett_Wilson.png', 'f5e8786bbf8d208ef1a9b99b6df60ac3': 'dl_assets/heads/Colston_Loveland.png', '36d0c0bc7a40e5c73a888393c8852eda': 'dl_assets/heads/Jameson_Williams.png', '5b3870c2924abc53ef339b9b13b3843d': 'dl_assets/heads/Chuba_Hubbard.png', '0fdad55fccc6828c4f8186c693cd363a': 'dl_assets/heads/Javonte_Williams.png', '785c0971404b1a37cffc0f455d224ac2': 'dl_assets/heads/Jakobi_Meyers.png', '57f1871d0dcb568c84179c8179ae87fb': 'dl_assets/heads3/Likely.png', '4e726b566c0e3a059dbc573d68b2144f': 'dl_assets/heads3/Aubrey.png', '39687032ec971470aecff031c64138b5': 'dl_assets/heads3/Lawrence.png', '1fafe19a256fcff7dc1cd849b14552e4': 'dl_assets/heads3/Stroud.png' };
  Object.assign(map, extra);
  const pb = JSON.parse(fs.readFileSync(path.join(S, 'r5/pid_blob.json'), 'utf8'));
  for (const [pid, b] of Object.entries(pb)) if (!map[b]) map[b] = 'r5/heads_dl/' + pid + '.png';
  return map;
}

function toHtml(board, vals) {
  const missing = new Set();
  let html = render(parse(board.markup), vals, missing);
  const bm = blobMap(); const unknown = new Set();
  html = html.replace(/\/_blob\/([0-9a-f]{32})/g, (_, id) => { if (!bm[id]) unknown.add(id); return 'file://' + path.join(S, bm[id] || 'missing.png'); });
  return { html: `<!doctype html><html><head><meta charset="utf-8">${board.helmet}</head><body style="margin:0;background:#000">${html}</body></html>`, missing: [...missing], unknown: [...unknown] };
}

function renderChunk(markup, vals) {
  const missing = new Set();
  const html = render(parse(markup), vals, missing);
  if (missing.size) throw new Error('unresolved holes: ' + [...missing]);
  return html;
}

module.exports = { load, toHtml, flush, parse, renderChunk, S, blobMap };
