// Build round 20 (onboarding): boards into look/project, previews into out20, and both pages' canvas layout into
// out20/layout.json. Page r20: three looks as rows (A–C), the seven first-run screens as columns. Page r20b: several
// leagues on one account, one row per question, options as columns (round 18's layout).
// Usage: node build20.js [file filter]      then: node build20.js --merge (writes only round 20's keys)
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const K = require('./core');
const { blobMap } = require('../r5/dc.js');
const R = require('./r20');
const PROJ = path.join(K.S, 'look', 'project');
const OUT = path.join(__dirname, 'out20');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const MAP = Object.assign({}, blobMap(), K.LOCAL);
const localize = (html, missing) => html.replace(/\/_blob\/([0-9a-f]{32})/g, (m, id) => { if (!MAP[id]) missing.add(id); return 'file://' + path.join(K.S, MAP[id] || 'missing.png'); });
fs.mkdirSync(OUT, { recursive: true });

const LABEL_W = 440, GAP = 300, LETTER_H = 150;
const COLX = Array.from({ length: 7 }, (_, j) => 520 + j * 510);
const OWN = /^(O20|L20)/;
const PAGES = [
  { id: 'r20', name: 'Round 20 · Onboarding look', rows: R.PAGE1, picks: {}, pickedOn: 'Nov 28', pickedRow: 'O20B',
    pickedText: 'B, Title cards, as drawn, with the path it is drawn on (round 14’s 1A with 1C’s sample-week link, 2A, 3A, 4A, 7A, 8A, 10A).',
    howto: 'Round 20 · Onboarding (Nov 25). The first run, start to finish, in today’s look, so we can settle how onboarding looks. Each row is one look; left to right are the seven screens between installing Film Room and This Week.\n\nThe path is my recommendation through round 14’s open rows (1A with 1C’s sample-week link, 2A, 3A, 4A, 7A, 8A, 10A), so round 14’s questions are answered here too. Decided Nov 25: no email anywhere (Apple or Google only), and a private ESPN league signs in on ESPN’s own page (4A).\n\nPick a row: A, B or C. Mixing is fine (for example A’s welcome with C’s steps); say which screens.',
    real: R.NOTES.real1 },
  { id: 'r20b', name: 'Round 20 · Leagues on one account', rows: R.PAGE2, picks: {}, pickedOn: '',
    howto: 'Round 20, page 2 · Several leagues on one account (Nov 25). One Film Room account holds leagues from ESPN, Sleeper and Yahoo (decided Nov 17). This page is what that changes after onboarding: This Week when two leagues have calls (pick A, B or C), Settings › Account with every league and the one sign-in Film Room keeps, and the three ways a league can need you.\n\nDrawn in the app’s own look (glass, film type, the league pill). The screens on page r20 follow whichever look you pick there.',
    real: R.NOTES.real2 },
];

function build(filter) {
  const prev = fs.existsSync(path.join(OUT, 'layout.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, 'layout.json'), 'utf8')) : { boards: {} };
  const boards = {}, order = [], notes = {}, noteOrder = [], pages = [];
  for (const P of PAGES) {
    pages.push({ id: P.id, name: P.name });
    let y = 0, maxCols = 0;
    P.rows.forEach((row, ri) => {
      const n = ri + 1;
      const rk = `${P.id}row${n}`;
      const picked = P.picks[row.key];
      const rowPick = P.pickedRow ? (P.pickedRow === row.key ? 'yes' : 'no') : null; // a page whose rows are the choice
      notes[rk] = { x: 0, y, w: LABEL_W, size: 30, fill: 'teal', page: P.id,
        text: `${row.item.toUpperCase()}\n${picked || rowPick === 'yes' ? `✓ Picked (${P.pickedOn})` : rowPick === 'no' ? 'Not picked' : row.pick || ''}\n\n${row.sub}${row.list ? `\n\n${row.list}` : ''}` };
      noteOrder.push(rk);
      let rowH = 0;
      maxCols = Math.max(maxCols, row.variants.length);
      row.variants.forEach((v, j) => {
        const file = `${row.key}-${j + 1}.dc.html`;
        const title = `Round 20 · ${v.label} · ${v.name}`;
        order.push(file);
        const skip = filter && !file.includes(filter);
        const h = skip && prev.boards[file] ? prev.boards[file].h : v.v.h;
        boards[file] = { x: COLX[j], y: y + LETTER_H, w: 430, h, title, page: P.id };
        const lk = `${P.id}r${n}c${j + 1}`;
        notes[lk] = { x: COLX[j], y, w: 430, size: 24, fill: (picked && picked !== v.label) || rowPick === 'no' ? 'gray' : 'blue', page: P.id, text: `${v.label} · ${v.name}${v.what ? `\n${v.what}` : ''}` };
        noteOrder.push(lk);
        rowH = Math.max(rowH, LETTER_H + h);
        if (skip) return;
        const doc = K.boardDoc(title, R.families, v.v.body, { w: 430, h });
        fs.writeFileSync(path.join(PROJ, file), doc);
        const helmet = (doc.match(/<helmet>([\s\S]*?)<\/helmet>/) || [, ''])[1];
        const missing = new Set();
        const local = localize(doc.match(/<x-dc>([\s\S]*)<\/x-dc>/)[1].replace(/<helmet>[\s\S]*?<\/helmet>/, ''), missing);
        const ph = path.join(OUT, file.replace('.dc.html', '.html'));
        fs.writeFileSync(ph, `<!doctype html><html><head><meta charset="utf-8">${helmet}</head><body style="margin:0;background:#000">${local}</body></html>`);
        const png = path.join(OUT, file.replace('.dc.html', '.png'));
        try { execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', `--window-size=430,${h}`, '--virtual-time-budget=5000', `--screenshot=${png}`, 'file://' + ph], { stdio: 'ignore', timeout: 90000 }); } catch (e) { console.log('chrome failed', file, e.message); }
        const opens = (doc.match(/<(div|span|a|button|svg|nav|h1|h2|h3|g|section|ul|li|p|header|b|label|main)\b/g) || []).length;
        const closes = (doc.match(/<\/(div|span|a|button|svg|nav|h1|h2|h3|g|section|ul|li|p|header|b|label|main)>/g) || []).length;
        const holes = [...new Set(doc.match(/\{\{[^}]+\}\}/g) || [])];
        const bad = [...new Set(doc.match(/NaN|undefined|Infinity|null/g) || [])];
        console.log(file, `h ${h}`, `${(doc.length / 1024).toFixed(1)}KB`, opens === closes ? 'balanced' : `UNBALANCED ${opens}/${closes}`, holes.length ? 'holes:' + holes.join(',') : '', missing.size ? 'nolocal:' + [...missing].join(',') : '', bad.length ? 'BAD:' + bad.join(',') : '');
      });
      y += rowH + GAP;
    });
    const right = COLX[maxCols - 1] + 430 + 80;
    const picks = Object.entries(P.picks).map(([k, l]) => `${k}: ${l}`).join(', ');
    notes[`${P.id}howto`] = { x: 0, y: -620, w: right - 80, size: 26, fill: 'teal', page: P.id, text: picks ? `${P.howto}\n\nPicked ${P.pickedOn}: ${picks}.` : P.pickedRow ? `${P.howto}\n\nPicked ${P.pickedOn}: ${P.pickedText}` : P.howto };
    notes[`${P.id}real`] = { x: right, y: 0, w: 430, size: 22, fill: 'gray', page: P.id, text: P.real };
    noteOrder.unshift(`${P.id}howto`);
    noteOrder.push(`${P.id}real`);
  }
  fs.writeFileSync(path.join(OUT, 'layout.json'), JSON.stringify({ pages, boards, order, notes, noteOrder }, null, 1));
}

function merge() {
  const L = JSON.parse(fs.readFileSync(path.join(OUT, 'layout.json'), 'utf8'));
  const cp = path.join(PROJ, 'canvas.json');
  const c = JSON.parse(fs.readFileSync(cp, 'utf8'));
  const mine = (k) => /^r20/.test(k); // round 20's notes: r20… and r20b…
  for (const pg of L.pages) {
    const have = c.pages.find((x) => x.id === pg.id);
    if (have) have.name = pg.name; else c.pages.push(pg);
  }
  for (const k of Object.keys(c.boards)) if (OWN.test(k) && !L.boards[k]) delete c.boards[k];
  Object.assign(c.boards, L.boards);
  c.order = c.order.filter((k) => !OWN.test(k) || L.boards[k]);
  for (const k of L.order) if (!c.order.includes(k)) c.order.push(k);
  for (const k of Object.keys(c.notes)) if (mine(k) && !L.notes[k]) delete c.notes[k];
  Object.assign(c.notes, L.notes);
  c.noteOrder = (c.noteOrder || []).filter((k) => !mine(k) || L.notes[k]);
  for (const k of L.noteOrder) if (!c.noteOrder.includes(k)) c.noteOrder.push(k);
  c.launch = { view: 'canvas', page: L.pages[0].id };
  fs.writeFileSync(cp, JSON.stringify(c, null, 1));
  console.log('merged round 20:', Object.keys(L.boards).length, 'boards,', Object.keys(L.notes).length, 'notes; pages', c.pages.length, '; launch', JSON.stringify(c.launch));
}

if (process.argv[2] === '--merge') merge();
else build(process.argv[2]);
