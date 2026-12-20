// node tools/strap-test.mjs : rihma koormustest (kiired ja äärmuslikud tõmbed, lasud, paus, tasemevahetus, pikk ootus)
import { chromium } from 'playwright';
const URL = process.env.URL || 'http://localhost:8125/index.html';
const b = await chromium.launch(); const p = await b.newPage({ locale: 'et-EE', viewport: { width: 1180, height: 740 } });
const errs = []; p.on('pageerror', e => errs.push(e.message));
let bad = 0, worst = { len: 0, maxSeg: 0 };
const check = async (tag) => {
  const r = await p.evaluate(() => window.__api.rope);
  if (!r) return;
  for (const k of ['B', 'F']) {
    const x = r[k];
    worst.len = Math.max(worst.len, x.len); worst.maxSeg = Math.max(worst.maxSeg, x.maxSeg);
    if (!x.finite || x.lowY > 820 || x.len > 12) { bad++; console.log('VIGA', tag, k, JSON.stringify(x)); }
  }
};
await p.goto(URL + '?tase=1&intro=0'); await p.waitForTimeout(1200);
const anchor = async () => p.evaluate(() => { const v = window.__api.view; return v.toScreen(v.band.x, v.band.y); });
// 1. kiire raputamine sihtimise ajal
let a = await anchor(); await p.mouse.move(a.x, a.y); await p.mouse.down();
for (let i = 0; i < 60; i++) { await p.mouse.move(a.x - 40 - (i % 7) * 25, a.y + ((i * 37) % 160) - 80); if (i % 6 === 0) await check('raputus'); }
// 2. äärmuslik tõmme ekraani servani
await p.mouse.move(5, 735, { steps: 3 }); await p.waitForTimeout(200); await check('äärmus');
await p.mouse.move(a.x - 1, a.y, { steps: 2 }); await p.mouse.up(); await p.waitForTimeout(300); await check('nõrk lask');
await p.waitForTimeout(3000);
// 3. täislask ja lehvimine, kontroll iga 100 ms
a = await anchor(); await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(a.x - 150, a.y + 60, { steps: 6 }); await p.mouse.up();
for (let i = 0; i < 20; i++) { await p.waitForTimeout(100); await check('lehvib'); }
// 4. paus kesk lehvimist, taseme vahetus, aken väiksemaks
await p.evaluate(() => window.__api.pause(true)); await p.waitForTimeout(300); await p.evaluate(() => window.__api.pause(false)); await check('paus');
await p.evaluate(() => window.__api.loadLevel(9)); await p.waitForTimeout(500); await check('tase 10');
await p.setViewportSize({ width: 360, height: 640 }); await p.waitForTimeout(500); await check('väike aken');
// 5. aeglane seade: 4x CPU
const cdp = await p.context().newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
a = await anchor(); await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(a.x - 90, a.y + 30, { steps: 4 }); await p.mouse.up();
for (let i = 0; i < 10; i++) { await p.waitForTimeout(150); await check('aeglane'); }
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
// 6. pikk ootus: kas rahuneb (lõtv, ei värise)
await p.waitForTimeout(6000);
const r1 = await p.evaluate(() => window.__api.rope); await p.waitForTimeout(500); const r2 = await p.evaluate(() => window.__api.rope);
const still = Math.abs(r1.B.len - r2.B.len) < 0.002 && Math.abs(r1.F.len - r2.F.len) < 0.002;
console.log((bad || errs.length || !still ? 'VIGA' : 'OK  ') + ` rihm: vigu ${bad}, lehe vigu ${errs.length}, pikim venitus ${worst.len.toFixed(2)}x, pikim lüli ${worst.maxSeg.toFixed(2)}x, rahus ${still} (lõtvus ${r2.B.len.toFixed(2)}/${r2.F.len.toFixed(2)}, lühim lüli ${r2.B.minSeg.toFixed(2)})`);
await b.close();
