// node tools/stress.mjs [ringe] : mälu ja püsivus. Mängib kõik 26 taset järjest läbi (lask, kõik lõbusad tükid katki, võit, järgmine tase), siis 60 kiiret taaskäivitust ja akna suuruse muutmist.
// Vaatab, et vigu ei tule, mälu ega DOM ei kasva ringist ringi ja mäng vastab lõpus sama kiiresti (server pordil 8125).
import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--js-flags=--expose-gc'] }), p = await b.newPage({ locale: 'et-EE', viewport: { width: 390, height: 780 } }), er = []; let fail = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'VIGA ') + m); if (!c) fail++; };
p.on('pageerror', e => er.push(e.message)); p.on('console', m => m.type() === 'error' && er.push(m.text()));
await p.goto('http://localhost:8125/index.html?koik=1&test=1&intro=0&pidu=1&tase=1'); await p.waitForTimeout(1500);
const cdp = await p.context().newCDPSession(p), N = +(process.argv[2] || 3), M = [];
const mem = async () => { await p.evaluate(() => { gc(); gc(); }); const h = await cdp.send('Runtime.getHeapUsage'), d = await cdp.send('Memory.getDOMCounters'); return [+(h.usedSize / 1e6).toFixed(1), d.nodes, d.jsEventListeners]; };
const speed = () => p.evaluate(() => new Promise(r => { const T = []; let l = performance.now(); (function f() { requestAnimationFrame(() => { const t = performance.now(); T.push(t - l); l = t; if (T.length < 90) f(); else r(+T.sort((a, b) => a - b)[45].toFixed(1)); }); })(); }));
await p.evaluate(() => __api.loadLevel(0)); await p.waitForTimeout(1200); const s0 = await speed(); let won = 0;
for (let n = 0; n < N; n++) {
  for (let i = 0; i < 26; i++) {
    await p.evaluate(i => __api.loadLevel(i), i); await p.waitForTimeout(260);
    await p.evaluate(() => { __api.launch(-150, 42); const f = __api.game.fun; f.awake = 60; f.items.forEach(b => { b.sl.hit = true; }); }); await p.waitForTimeout(500);
    await p.evaluate(() => __api.winNow()); await p.waitForFunction(() => /won/.test(__api.game.state), null, { timeout: 15000 }).then(() => won++, () => console.log('tase', i + 1, 'jäi pooleli')); await p.waitForTimeout(250);
  }
  await p.evaluate(() => __api.loadLevel(0)); await p.waitForTimeout(1500); M.push(await mem()); console.log('ring', n + 1, 'mälu MB, DOM, kuulajad:', M[n].join(', '));
}
ok(won === 26 * N, `kõik tasemed võidetud ${won} / ${26 * N}`); const a = M[Math.min(1, N - 1)], z = M[N - 1]; ok(z[0] < a[0] * 1.12 + 2 && z[1] < a[1] * 1.1 + 60 && z[2] < a[2] * 1.1 + 20, 'mälu ei kasva ringist ringi');
const V = [[1180, 740], [390, 780], [780, 360], [360, 640], [820, 1180], [1920, 1080]];
for (let i = 0; i < 60; i++) { if (i % 5 === 0) await p.setViewportSize({ width: V[i / 5 % 6][0], height: V[i / 5 % 6][1] }); await p.evaluate(i => { __api.loadLevel(i * 7 % 26); __api.launch(-100, 20 + i); }, i); await p.waitForTimeout(90); }
await p.setViewportSize({ width: 390, height: 780 }); await p.evaluate(() => __api.loadLevel(0)); await p.waitForTimeout(1500); const q = await mem(), s1 = await speed();
ok(q[0] < z[0] * 1.15 + 3, `pärast 60 taaskäivitust ja pööramist mälu ${q[0]} MB`); ok(s1 < s0 * 1.4 + 3, `kaadriaeg alguses ${s0} ms, lõpus ${s1} ms`); ok(!er.length, 'konsoolivead ' + er.length + ' ' + er.slice(0, 3).join(' | '));
await b.close(); process.exit(fail ? 1 : 0);
