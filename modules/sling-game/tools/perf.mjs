// node tools/perf.mjs : kaadriajad telefonivaates kokkukukkumise ajal (CPU 1x ja 4x aeglasem)
import { chromium } from 'playwright';
const b = await chromium.launch();
for (const rate of [1, 4]) {
  const p = await b.newPage({ locale: 'et-EE', viewport: { width: 390, height: 780 }, deviceScaleFactor: 2 });
  if (process.env.NOART) await p.addInitScript(() => { window.SLING_SHELL = { materialArt: false }; });
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  await p.goto('http://localhost:8125/index.html?tase=' + (process.env.TASE || 10) + '&intro=0');
  await p.waitForTimeout(1200);
  const r = await p.evaluate(() => new Promise(res => {
    const api = window.__api, times = [];
    api.launch(-110, 70);
    let last = performance.now(), n = 0, boomed = false;
    (function f(now) {
      times.push(now - last); last = now; n++;
      if (!boomed && n > 40) { boomed = api.useAbility(); }
      if (n < 240) requestAnimationFrame(f); else res(times.slice(2));
    })(performance.now());
  }));
  r.sort((a, c) => a - c);
  const avg = r.reduce((a, c) => a + c, 0) / r.length, p95 = r[Math.floor(r.length * 0.95)], over = r.filter(t => t > 20).length;
  console.log(`CPU ${rate}x: keskmine ${avg.toFixed(1)} ms (${(1000 / avg).toFixed(0)} fps), p95 ${p95.toFixed(1)} ms, kaadreid üle 20 ms: ${over}/${r.length}`);
  await p.close();
}
await b.close();
