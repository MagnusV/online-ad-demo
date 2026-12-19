// Ühenda paarid: läbimängimine (skoori jaotus) ja seadete kontrollid. Käivitus: node tools/test-uhenda-paarid.mjs
// Vajab Playwrighti. Otsib selle projektist, siis keskkonnamuutujast PLAYWRIGHT_DIR, siis teisest kaustast.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
function loadPlaywright() {
  const tries = [process.env.PLAYWRIGHT_DIR, 'playwright', path.resolve(root, '../kadripaloveer_com/node_modules/playwright')].filter(Boolean);
  for (const t of tries) { try { return require(t); } catch (_) { /* proovi järgmist */ } }
  throw new Error('Playwrighti ei leitud. Määra PLAYWRIGHT_DIR.');
}
const { chromium } = loadPlaywright();

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };
const TEST_PAGE = '<!DOCTYPE html><meta charset="utf-8"><base href="/"><link rel="stylesheet" href="modules/core/core.css"><link rel="stylesheet" href="modules/memory-game/memory-game.css"><link rel="stylesheet" href="modules/connect-game/connect-game.css"><link rel="stylesheet" href="modules/game/game-theme.css"><link rel="stylesheet" href="modules/game/game.css"><link rel="stylesheet" href="css/site.css"><link rel="stylesheet" href="css/game-ui.css"><link rel="stylesheet" href="modules/connect-game/kino.css"><body><div id="h" class="game game--connect pm-gm-panel--connect" style="width:420px;height:640px"></div><script src="modules/core/core.js"></script><script src="modules/connect-game/connect-game.js"></script>';
const server = http.createServer(function (req, res) {
  const u = decodeURIComponent(req.url.split('?')[0]);
  if (u === '/__t.html') { res.writeHead(200, { 'content-type': MIME['.html'] }); res.end(TEST_PAGE); return; }
  const f = path.join(root, u === '/' ? 'index.html' : u);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise(function (r) { server.listen(0, r); });
const base = 'http://localhost:' + server.address().port;

let fails = 0;
const ok = function (name, cond, info) { if (!cond) fails += 1; console.log((cond ? '  ok   ' : '  VIGA ') + name + (info !== undefined ? '  ' + info : '')); };

const browser = await chromium.launch();

// ---------- A. läbimängimine ----------
async function playthrough(label, errAt) {
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 740 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', function (e) { errs.push(String(e)); });
  page.on('console', function (m) { if (m.type() === 'error') errs.push(m.text()); });
  await page.addInitScript(function () { document.addEventListener('ad-mod:complete', function (e) { window.__res = e.detail; }, true); window.__wrong = []; document.addEventListener('ad-mod:wrong', function (e) { window.__wrong.push(e.detail); }, true); });
  await page.goto(base + '/mangud/uhenda-paarid.html?ainult=mang');
  await page.waitForSelector('[data-cn-node]');
  const click = async function (side, id) { const b = await page.locator('[data-cn-node="' + side + ':' + id + '"]').boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
  let done = 0; const pending = errAt.slice();   // vooru viimasel paaril viga ei saa teha, siis lükkub järgmisele
  for (let round = 0; round < 5; round += 1) {
    await page.waitForFunction(function (r) { return document.querySelector('[data-cn-lvl="' + r + '"]').classList.contains('is-active'); }, round, { timeout: 5000 });
    await page.waitForTimeout(450);
    const ids = await page.$$eval('[data-cn-node^="left:"]', function (n) { return n.map(function (x) { return x.dataset.cnNode.slice(5); }); });
    const left = ids.slice();
    for (let i = 0; i < ids.length; i += 1) {
      const id = ids[i];
      if (pending.length && pending[0] <= done && left.length >= 2) {
        pending.shift();
        const other = left.filter(function (x) { return x !== id; })[0];
        await click('left', id); await click('right', other); await page.waitForTimeout(80);
      }
      await click('left', id); await click('right', id); await page.waitForTimeout(60);
      left.splice(left.indexOf(id), 1); done += 1;
    }
    if (round < 4) await page.waitForTimeout(1100);
  }
  await page.waitForFunction(function () { return window.__res; }, null, { timeout: 5000 });
  const res = await page.evaluate(function () { return { r: window.__res, w: window.__wrong.length }; });
  await ctx.close();
  return { label: label, res: res.r, wrongEvents: res.w, errs: errs };
}

console.log('\nA. Läbimängimine (1180x740)');
const cases = [
  ['0 viga', []],
  ['1 viga', [12]],
  ['2 viga (hajusalt)', [6, 17]],
  ['5 viga (hajusalt)', [3, 8, 13, 18, 23]],
  ['5 viga (kuhjas)', [10, 11, 12, 13, 14]],
  ['10 viga (hajusalt)', [1, 4, 6, 9, 11, 14, 16, 19, 21, 23]],
  ['10 viga (kuhjas)', [5, 6, 7, 8, 9, 10, 11, 12, 13, 14]]
];
const times = [20, 45, 75, 120];
const bonus = function (t) { return Math.max(200, 480 - t * 4); };
const rows = [];
for (const c of cases) {
  const r = await playthrough(c[0], c[1]);
  const expectedWrong = c[1].length;
  ok(r.label + ': vigu ' + r.res.mistakes + ', sündmusi ' + r.wrongEvents + ', paare ' + r.res.matches, r.res.mistakes === expectedWrong && r.wrongEvents === expectedWrong && r.res.matches === 25);
  ok(r.label + ': wrongPairs summa', r.res.wrongPairs.reduce(function (n, x) { return n + x.wrong; }, 0) === expectedWrong);
  ok(r.label + ': konsoolis vigu pole', r.errs.length === 0, r.errs.join(' | '));
  const base0 = r.res.score - bonus(r.res.elapsedSec);   // skoor ilma ajapreemiata
  rows.push({ label: r.label, played: r.res.score, sec: r.res.elapsedSec, noBonus: base0, code: r.res.rewardCode, byTime: times.map(function (t) { return base0 + bonus(t); }) });
}
console.log('\nSkoori jaotus (lävendid: 2600 ja 4200). Aja lõpuprämia sõltub ajast: max(200, 480 - 4*sek).');
console.log('juhtum'.padEnd(22) + 'mängitud(sek)'.padEnd(16) + 'kood'.padEnd(8) + times.map(function (t) { return ('@' + t + 's').padStart(8); }).join(''));
rows.forEach(function (r) {
  console.log(r.label.padEnd(22) + (r.played + ' (' + r.sec + ')').padEnd(16) + r.code.padEnd(8) + r.byTime.map(function (v) { return String(v + (v >= 4200 ? '*' : '')).padStart(8); }).join(''));
});
console.log('* = 4200 või rohkem. 2600 on kõigil juhtumitel ületatud: ' + rows.every(function (r) { return r.byTime.every(function (v) { return v >= 2600; }); }));

// ---------- B. seaded ----------
console.log('\nB. Seaded (mount otse)');
const ctx = await browser.newContext({ viewport: { width: 1180, height: 740 } });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', function (e) { errs.push(String(e)); });
page.on('console', function (m) { if (m.type() === 'error') errs.push(m.text()); });
let dialogs = 0;
page.on('dialog', function (d) { dialogs += 1; d.dismiss(); });
async function mountWith(opts, raw) {
  await page.goto(base + '/__t.html');
  await page.evaluate(function (a) { window.__inst = window.AdModules.ConnectGame.mount('#h', a.raw ? eval('(' + a.o + ')') : a.o); }, { o: raw ? opts : opts, raw: Boolean(raw) });
  await page.waitForSelector('[data-cn-node]');
  return page.evaluate(function () {
    return { nodes: document.querySelectorAll('[data-cn-node^="left:"]').length, lvls: document.querySelectorAll('[data-cn-lvl]').length, text: document.querySelector('.pm-cn-board').innerText, html: document.querySelector('.pm-cn-board').innerHTML, sub: document.querySelector('[data-cn-sub]').textContent };
  });
}
const defaults = await mountWith(undefined);
ok('ilma opts\'ita: 5 vooru, 3 paari esimeses', defaults.lvls === 5 && defaults.nodes === 3, defaults.lvls + '/' + defaults.nodes);
const defCode = await page.evaluate(function () { return window.__inst.getState().rewardCode; });
ok('ilma opts\'ita: kood KINO10', defCode === 'KINO10', defCode);

const bad = {
  'tühi massiiv': '[]',
  'üks paar voorus': "[{sub:'a',pairs:[{id:'a',leftLabel:'A',rightLabel:'B'}]}]",
  'topelt id': "[{sub:'a',pairs:[{id:'a',leftLabel:'A',rightLabel:'B'},{id:'a',leftLabel:'C',rightLabel:'D'}]}]",
  'seitse vooru': 'Array.from({length:7},function(_,i){return {sub:"v",pairs:[{id:"a"+i,leftLabel:"A",rightLabel:"B"},{id:"b"+i,leftLabel:"C",rightLabel:"D"}]};})',
  'üheksa paari': '[{sub:"a",pairs:Array.from({length:9},function(_,i){return {id:"p"+i,leftLabel:"A"+i,rightLabel:"B"+i};})}]',
  'id sisaldab koolonit': "[{sub:'a',pairs:[{id:'a:b',leftLabel:'A',rightLabel:'B'},{id:'c',leftLabel:'C',rightLabel:'D'}]}]",
  'tühi silt': "[{sub:'a',pairs:[{id:'a',leftLabel:'',rightLabel:'B'},{id:'c',leftLabel:'C',rightLabel:'D'}]}]",
  'ei ole massiiv': "'tere'"
};
for (const k of Object.keys(bad)) {
  const r = await mountWith('{ rounds: ' + bad[k] + ' }', true);
  ok('vigane rounds (' + k + ') annab vaikeväärtuse', r.lvls === 5 && r.nodes === 3);
}

const xss = "<img src=x onerror=alert(1)>";
const rx = await mountWith('{ rounds: [{ sub: "<b>x</b>", pairs: [{ id: "a", leftLabel: ' + JSON.stringify(xss) + ', rightLabel: "<i>B</i>" }, { id: "b", leftLabel: "C", rightLabel: "D" }] }] }', true);
const imgCount = await page.evaluate(function () { return document.querySelectorAll('.pm-cn-board img, .gu-hint b, .pm-cn-board i').length; });
await page.waitForTimeout(300);
ok('XSS: kuvatakse tekstina, elemente ei teki, alert ei käivitu', imgCount === 0 && dialogs === 0 && rx.text.indexOf('<img src=x onerror') >= 0, 'dialoge ' + dialogs + ', tekst: ' + JSON.stringify(rx.text.split('\n')[0]));
ok('XSS: pikk silt lõigati 24 märgini', rx.text.indexOf('alert(1)') < 0);

const custom = await mountWith('{ rounds: [{ sub: "Esimene", pairs: [{ id: "a", leftLabel: "Kohv", rightLabel: "Tass", leftIcon: "puudub-ikoon-ei-ole-lubatud!" }, { id: "b", leftLabel: "Tee", rightLabel: "Kann" }] }, { pairs: [{ id: "c", leftLabel: "X", rightLabel: "Y" }, { id: "d", leftLabel: "Z", rightLabel: "W" }, { id: "e", leftLabel: "Q", rightLabel: "R" }] }] }', true);
ok('oma voorud: 2 vooru, 2 paari, sub', custom.lvls === 2 && custom.nodes === 2 && custom.sub === 'Esimene');
ok('puuduv ikoon annab tekstikaardi', custom.html.indexOf('pm-cn-ico') === -1);
const evs = await page.evaluate(function () {
  const out = []; document.getElementById('h').addEventListener('ad-mod:wrong', function (e) { out.push(e.detail); });
  const l = document.querySelector('[data-cn-node^="left:a"]'), r = document.querySelector('[data-cn-node="right:b"]');
  function pd(el) { const b = el.getBoundingClientRect(); el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: b.x + 5, clientY: b.y + 5, button: 0 })); }
  pd(l); pd(r); return out;
});
ok('wrong-sündmus: moodul ja idA/idB', evs.length === 1 && evs[0].module === 'connect-game' && evs[0].idA === 'a' && evs[0].idB === 'b', JSON.stringify(evs));
const stat = await page.evaluate(function () { return JSON.parse(localStorage.getItem('ad_connect_stats_v1')); });
ok('statistika salvestub (ad_connect_stats_v1)', stat && stat.pairs['a:b'] && stat.pairs['a:b'].n >= 1, JSON.stringify(stat));
await page.evaluate(function () { window.__inst.forceWin(); });
await page.waitForSelector('.pm-cn-hard', { timeout: 3000 });
const hard = await page.locator('.pm-cn-hard').innerText();
ok('tulemuskaardil "Kõige raskem paar"', /Kõige raskem paar: Kohv ja Kann/.test(hard) && /koondina kliendi vaates/.test(hard), JSON.stringify(hard));

async function code(goals, score) {
  await mountWith('{ codePrefix: "T", goals: ' + goals + ', rounds: [{ sub: "x", pairs: [{ id: "a", leftLabel: "A", rightLabel: "B" }, { id: "b", leftLabel: "C", rightLabel: "D" }] }] }', true);
  await page.evaluate(function (s) { window.__inst.forceWin(); }, score);
  return page.evaluate(function () { const st = window.__inst.getState(); return st.rewardCode + ' @' + st.score; });
}
const gOrdered = await code('[{score:100,pct:12},{score:300,pct:30}]');
ok('oma piirid: forceWin ületab madalama piiri, kood T12', /^T12 /.test(gOrdered), gOrdered);
const gReversed = await code('[{score:300,pct:30},{score:100,pct:12}]');
ok('piirid vales järjekorras sorditakse, kood T12', /^T12 /.test(gReversed), gReversed);
const gBad = await code('[{score:"x",pct:5}]');
ok('vigased piirid annavad vaikepiirid (T15)', /^T15 /.test(gBad), gBad);
ok('konsoolis vigu pole (B)', errs.length === 0, errs.join(' | '));
await ctx.close();

// ---------- C. suurused ----------
console.log('\nC. Suurused (vaikemäng, mahtumine)');
for (const vp of [[1180, 740], [390, 780], [360, 640]]) {
  const c = await browser.newContext({ viewport: { width: vp[0], height: vp[1] } });
  const p = await c.newPage();
  const e = [];
  p.on('pageerror', function (x) { e.push(String(x)); });
  p.on('console', function (m) { if (m.type() === 'error') e.push(m.text()); });
  await p.goto(base + '/mangud/uhenda-paarid.html?ainult=mang');
  await p.waitForSelector('[data-cn-node]');
  await p.waitForTimeout(500);
  const m = await p.evaluate(function () {
    const de = document.documentElement; const bad = [];
    document.querySelectorAll('.pm-cn-lbl').forEach(function (n) { if (n.scrollWidth > n.clientWidth + 1) bad.push(n.textContent); });
    return { hScroll: de.scrollWidth > de.clientWidth + 1, clipped: bad };
  });
  await p.evaluate(function () { return null; });
  ok(vp.join('x') + ': ei ole külgskrolli, silte ei lõigata, vigu pole', !m.hScroll && m.clipped.length === 0 && e.length === 0, JSON.stringify(m) + ' ' + e.join('|'));
  await c.close();
}

await browser.close();
server.close();
console.log('\n' + (fails ? fails + ' VIGA' : 'Kõik korras'));
process.exit(fails ? 1 : 0);
