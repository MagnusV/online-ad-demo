// node tools/boss-test.mjs : boss (tase 26) kaotab elud, propaganda ehitab juurde, lisakuulid, lõpuks kukub. Pildid /tmp/boss-*.png
import { chromium } from 'playwright';
const b = await chromium.launch();
let fail = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'VIGA ') + m); if (!c) fail++; };
for (const [w, h] of [[1180, 740], [390, 780], [360, 640]]) {
  const p = await b.newPage({ locale: 'et-EE', viewport: { width: w, height: h } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto('http://localhost:8125/index.html?tase=26&intro=0'); await p.waitForTimeout(1500);
  const s0 = await p.evaluate(() => { const g = window.__api.game, bs = g.targets.find(t => t.sl.type === 'boss'); return { lives: bs.sl.lives, blocks: g.blocks.length, shots: g.queue.length }; });
  ok(s0.lives === 4, `${w}x${h}: bossil 4 elu`);
  for (let k = 1; k <= 3; k++) {
    await p.evaluate(() => { const g = window.__api.game, bs = g.targets.find(t => t.sl.type === 'boss'), l = bs.sl.lives; for (let i = 0; i < 5 && bs.sl.lives === l; i++) g.hurt(bs, 999); });
    await p.waitForTimeout(250); if (w === 1180) await p.screenshot({ path: `/tmp/boss-${k}a.png` });
    await p.waitForTimeout(1500); if (w === 1180) await p.screenshot({ path: `/tmp/boss-${k}b.png` });
    const s = await p.evaluate(() => { const g = window.__api.game, bs = g.targets.find(t => t.sl.type === 'boss'); return { lives: bs && bs.sl.lives, dead: !bs || bs.sl.dead, built: (window.__ev || []).filter(e => e === 'bossBuild').length, shots: g.queue.length }; });
    ok(s.lives === 4 - k && !s.dead && s.built === 2 * k && s.shots === s0.shots + k, `${w}x${h}: elu ${k} kadus, elusid ${s.lives}, ehitatud ${s.built}, kuule +${s.shots - s0.shots}`);
  }
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const g = window.__api.game, bs = g.targets.find(t => t.sl.type === 'boss'); for (let i = 0; i < 5 && !bs.sl.dead; i++) g.hurt(bs, 999); });
  await p.waitForTimeout(400);
  const dead = await p.evaluate(() => !window.__api.game.targets.some(t => t.sl.type === 'boss' && !t.sl.dead));
  ok(dead, `${w}x${h}: neljas elu: boss kukub`);
  ok(!errs.length, `${w}x${h}: konsoolivead ${errs.length} ${errs.slice(0, 2).join(' | ')}`);
  await p.close();
}
await b.close();
process.exit(fail ? 1 : 0);
