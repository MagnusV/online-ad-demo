// node rigperf.mjs [tase] : füüsika (game.step), rigi ja kaadri aeg suure purustuse ajal. Server: python3 -m http.server 8125 moodulikaustas. RIG=0 ilma rigita, RIG=live elav rig, vaikimisi küpsetatud; RATE protsessori aeglustus, N korduste arv
import { chromium } from 'playwright';
const lv = process.argv[2] || 10, rate = +(process.env.RATE || 4), N = +(process.env.N || 3), b = await chromium.launch(), med = a => a.sort((x, y) => x - y)[a.length >> 1], R = [];
for (let i = 0; i < N; i++) {
  const p = await b.newPage({ locale: 'et-EE', viewport: { width: 390, height: 780 }, deviceScaleFactor: 2 }), errs = []; p.on('pageerror', e => errs.push(e.message));
  if (process.env.RIG === '0') await p.route('**/sling-rig.js*', r => r.fulfill({ contentType: 'text/javascript', body: '' }));
  const cdp = await p.context().newCDPSession(p); await p.goto('http://localhost:8125/index.html?tase=' + lv + '&intro=0' + (process.env.RIG === 'live' ? '&rig=live' : '')); await p.waitForTimeout(+(process.env.WAIT || 4000)); await cdp.send('Emulation.setCPUThrottlingRate', { rate }); await p.waitForTimeout(1500);
  R.push(await p.evaluate(() => new Promise(res => {
    const g = __api.game, S = g.step, T = []; let st = 0, rg = 0, nd = 0, live = 0; g.step = function () { const t = performance.now(); try { return S.apply(this, arguments); } finally { st += performance.now() - t; } };
    if (window.SlingRig) { const D = SlingRig.draw; SlingRig.draw = function (c, k, s, x, y) { const t = performance.now(); try { return D.apply(this, arguments); } finally { rg += performance.now() - t; nd++; } }; }
    __api.launch(-110, 70); let last = performance.now(), n = 0, boom = false; const t0 = last;
    (function f(now) { T.push([now - last, st, rg, nd]); last = now; st = rg = nd = 0; n++; if (!boom && n > 12) boom = __api.useAbility(); if (now - t0 < 9000) requestAnimationFrame(f); else res(T.slice(2)); })(last);
  })).then(t => { if (errs.length) console.log('VEAD', errs.join()); return { frame: med(t.map(v => v[0])), p95: t.map(v => v[0]).sort((a, c) => a - c)[Math.floor(t.length * .95)], step: t.reduce((a, v) => a + v[1], 0) / t.length, rig: t.reduce((a, v) => a + v[2], 0) / t.length, draws: t.reduce((a, v) => a + v[3], 0) / t.length, n: t.length }; })); await p.close();
}
const avg = k => med(R.map(r => r[k])); console.log(`tase ${lv} CPU ${rate}x ${process.env.RIG === '0' ? 'ilma rigita' : process.env.RIG === 'live' ? 'elav rig' : 'küpsetatud'}: kaadri mediaan ${avg('frame').toFixed(0)} ms, p95 ${avg('p95').toFixed(0)} | kaadri kohta füüsika ${avg('step').toFixed(1)}, rig ${avg('rig').toFixed(1)} ms (${avg('draws').toFixed(1)} tegelast), ülejäänu ${(avg('frame') - avg('step') - avg('rig')).toFixed(0)} ms | kaadreid ${avg('n')}`); await b.close();
