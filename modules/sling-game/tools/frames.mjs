// node tools/frames.mjs [tase] : päris kaadriajad 390x780 dsf2, RATE=4 protsessori aeglustus; näitab aeglaseid kaadreid ja DPR vahetusi (server 8125)
import { chromium } from 'playwright';
const lv = process.argv[2] || 20, b = await chromium.launch(), p = await b.newPage({ locale: 'et-EE', viewport: { width: 390, height: 780 }, deviceScaleFactor: 2 });
const cdp = await p.context().newCDPSession(p); await p.goto('http://localhost:8125/index.html?tase=' + lv + '&intro=0'); await p.waitForTimeout(4000);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: +(process.env.RATE || 4) }); await p.waitForTimeout(1500);
const r = await p.evaluate(() => new Promise(res => { const T = [], cv = [...document.querySelectorAll('canvas')].sort((a, c) => c.width - a.width)[0]; __api.launch(-110, 70); let last = performance.now(), n = 0, boom = false; const t0 = last; (function f(now) { T.push([Math.round(now - t0), Math.round(now - last), cv.width]); last = now; n++; if (!boom && n > 12) boom = __api.useAbility(); if (now - t0 < 9000) requestAnimationFrame(f); else res(T); })(last); }));
let prev = 0; const slow = r.filter(x => x[1] > 45); console.log('kaadreid', r.length, '| > 45 ms:', slow.length, '| > 70 ms:', r.filter(x => x[1] > 70).length, '| lõuendi laius algul/lõpus', r[3][2], r[r.length - 1][2]);
console.log(r.map(x => x[1]).slice(0, 120).join(' '));
const ch = r.filter((x, i) => i && x[2] !== r[i - 1][2]); console.log('DPR vahetused (ms taseme algusest, laius):', ch.map(x => x[0] + 'ms→' + x[2]).join(', '));
await b.close();
