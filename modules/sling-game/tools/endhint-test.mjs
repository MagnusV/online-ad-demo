// node tools/endhint-test.mjs : lõpukaardi vihje kaotusel (võtmetegelase tase ja tavaline tase) ning HUD tähepiirid.
import { chromium } from 'playwright';
const b = await chromium.launch();
let fail = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'VIGA ') + m); if (!c) fail++; };
for (const [w, h] of [[1180, 740], [390, 780], [360, 640]]) {
  const p = await b.newPage({ locale: 'et-EE', viewport: { width: w, height: h } });
  const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto('http://localhost:8125/index.html');
  await p.evaluate(() => { localStorage.clear(); }); await p.reload(); await p.waitForTimeout(300);
  for (const [lv, want] of [[4, 'Traktorist'], [0, 'Vastaseid jäi alles']]) {
    await p.evaluate(lv => { window.__api.loadLevel(lv); window.__api.pause(false); }, lv);
    await p.evaluate(() => { document.querySelectorAll('.screen.on').forEach(s => s.classList.remove('on')); });
    await p.waitForTimeout(300);
    await p.evaluate(() => { const g = window.__api.game; g.queue.length = 0; window.__api.launch(-30, 10); });
    await p.waitForFunction(() => document.getElementById('end').classList.contains('on'), null, { timeout: 30000 }).catch(() => {});
    const t = await p.evaluate(() => document.getElementById('endH').textContent);
    ok(t.includes(want), `${w}x${h}: tase ${lv + 1} kaotuse vihje (${t.slice(0, 50)})`);
  }
  const hud = await p.evaluate(() => { const g = window.__api.game; return typeof g.score; });
  ok(hud === 'number', `${w}x${h}: HUD`);
  ok(!errs.length, `${w}x${h}: konsoolivead ${errs.length} ${errs.join(' | ')}`);
  await p.close();
}
await b.close();
process.exit(fail ? 1 : 0);
