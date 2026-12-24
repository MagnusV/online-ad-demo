// node tools/vead-test.mjs : auditi vead, mis ei tohi tagasi tulla: lõpukaardi taimer, mitu sõrme, pointercancel, heli peidetud vahekaardil, rikutud salvestus.
import { chromium } from 'playwright';
const URL = 'http://localhost:8125/index.html', b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'VIGA ') + m); if (!c) fail++; };
const errs = [];
async function page(q, w = 1180, h = 740, ls = {}) {
  const p = await b.newPage({ locale: 'et-EE', viewport: { width: w, height: h } });
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.addInitScript(o => { if (!sessionStorage.ls) { sessionStorage.ls = 1; for (const k in o) localStorage.setItem(k, o[k]); } }, ls);
  await p.goto(URL + q); await p.waitForTimeout(500); return p;
}
const scr = p => p.evaluate(() => (document.querySelector('.screen.on') || {}).id || ''), state = p => p.evaluate(() => __api.game.state);
const win = p => p.evaluate(() => __api.winNow()), won = p => p.waitForFunction(() => /won|lost/.test(__api.game.state), null, { timeout: 15000 });
const lose = p => p.evaluate(() => { const g = __api.game; g.queue.length = 0; __api.launch(-30, 5); });

/* 1. lõpukaart */
{
  let p = await page('?tase=2&intro=0'); await win(p); await won(p); await p.keyboard.press('r'); await p.waitForTimeout(2300);
  ok(await scr(p) === '' && await state(p) === 'aim', '1: võit ja kohe R: kaarti ei tule, tase on värske');
  await lose(p); await p.waitForFunction(() => __api.game.state === 'lost', null, { timeout: 20000 }); await p.keyboard.press('r'); await p.waitForTimeout(2300);
  ok(await scr(p) === '' && await state(p) === 'aim', '1: kaotus ja kohe R: kaarti ei tule');
  await win(p); await won(p); await p.click('#pauseB'); await p.click('#toSelect1'); await p.waitForTimeout(2300);
  ok(await scr(p) === 'select', '1: võit, paus, Tasemed: valik jääb ette'); await p.close();
  p = await page('?tase=2&intro=0'); await win(p); await won(p); await p.click('#pauseB'); await p.waitForTimeout(2300);
  ok(await scr(p) === 'pause', '1: võit ja paus: kaart ootab'); await p.click('#resumeB'); await p.waitForTimeout(1200);
  ok(await scr(p) === 'end', '1: pärast jätkamist tuleb kaart'); await p.close();
  p = await page('?tase=26&intro=0'); await win(p); await won(p); await p.click('#pauseB'); await p.click('#toSelect1'); await p.waitForTimeout(3000);
  ok(await scr(p) === 'select', '1: tase 26 võidetud ja menüüsse: finaal ei käivitu'); await p.close();
  p = await page('?tase=26&intro=0'); await win(p); await won(p); await p.waitForTimeout(3000);
  ok(await scr(p) === 'finale', '1: tase 26 võidetud: finaal tuleb'); await p.close();
}
/* 2. mitu sõrme, 3. pointercancel */
{
  const p = await page('?tase=1&intro=0', 844, 390);
  const ev = (type, id, x, y) => p.evaluate(([type, id, x, y]) => document.querySelector('#game canvas').dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true, isPrimary: id === 5 })), [type, id, x, y]);
  const pull = () => p.evaluate(() => __api.pull ? [Math.round(__api.pull.x), Math.round(__api.pull.y)] : null);
  await p.waitForFunction(() => __api.game.state === 'aim' && !__api.loading, null, { timeout: 5000 }); await p.waitForTimeout(600);
  await ev('pointerdown', 5, 400, 200); await ev('pointermove', 5, 360, 215); const a = await pull();
  ok(a && a[0] < -20, `2: tõmme algab (${a})`);
  await ev('pointerdown', 6, 700, 100); await ev('pointermove', 6, 500, 300); ok(String(await pull()) === String(a), '2: teine sõrm ei nihuta tõmmet');
  await ev('pointerup', 6, 500, 300); ok(await state(p) === 'aim' && String(await pull()) === String(a), '2: teise sõrme tõstmine ei lase');
  await ev('pointercancel', 5, 360, 215); await p.waitForTimeout(200);
  ok(await state(p) === 'aim' && await p.evaluate(() => __api.game.shotsUsed) === 0 && await pull() === null, '3: pointercancel ei lase, tõmme kaob');
  await ev('pointerdown', 7, 400, 200); await ev('pointermove', 7, 340, 220); await ev('pointerup', 7, 340, 220); await p.waitForTimeout(100);
  ok(await p.evaluate(() => __api.game.shotsUsed) === 1, '2: pärast seda laseb üks sõrm tavaliselt'); await p.close();
}
/* 4. heli peidetud vahekaardil */
{
  const hide = (p, h) => p.evaluate(h => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, h);
  const p = await page('?test=1'), au = () => p.evaluate(() => [__audio.state(), __audio.time()]);
  await p.click('#startB'); await p.waitForFunction(() => __audio.state() === 'running', null, { timeout: 5000 });
  await hide(p, true); await p.waitForTimeout(300); const h1 = await au(); await p.waitForTimeout(500); const h2 = await au();
  ok(h1[0] === 'suspended' && h1[1] === h2[1], `4: peidetuna heli seisab (${h1[0]})`);
  await hide(p, false); await p.waitForTimeout(400); ok((await au())[0] === 'running', '4: tagasi tulles heli jätkub');
  await p.evaluate(() => __audio.setMuted(true)); await hide(p, true); await p.waitForTimeout(200); await hide(p, false); await p.waitForTimeout(300);
  ok((await au())[0] === 'suspended', '4: vaigistatuna heli ei ärka'); await p.evaluate(() => __audio.setMuted(false)); await p.waitForTimeout(300); ok((await au())[0] === 'running', '4: heli sisse lülitades jätkub');
  // finaal: pilt ja muusika koos ka pärast pausi
  await p.evaluate(() => document.getElementById('finaleB').click()); await p.waitForFunction(() => window.__fin && __fin.time > 1.5, null, { timeout: 15000 });
  const d = () => p.evaluate(() => __fin.time - __audio.time()), d0 = await d(); await hide(p, true); await p.waitForTimeout(2500); await hide(p, false); await p.waitForTimeout(900); const d1 = await d();
  ok(Math.abs(d1 - d0) < 0.09, `4: finaalis pilt ja muusika koos (nihe ${(d1 - d0).toFixed(3)} s)`); await p.close();
}
/* 5. rikutud salvestus */
for (const [n, ls] of [['best = {}', { 'angry-kremlins:best': '{}' }], ['best = 5', { 'angry-kremlins:best': '5' }], ['best sees prügi', { 'angry-kremlins:best': '["x",null,99]' }], ['seen = {}', { 'angry-kremlins:seen': '{"a":1}' }], ['stats = {}', { 'angry-kremlins:stats': '{}' }], ['stats = []', { 'angry-kremlins:stats': '[1]' }], ['stats.lv vigane', { 'angry-kremlins:stats': '{"starts":3,"lv":{"0":null,"1":7}}' }], ['mitte JSON', { 'angry-kremlins:best': '{{', 'angry-kremlins:seen': '{{', 'angry-kremlins:stats': '{{' }]]) {
  const k = errs.length, p = await page('', 1180, 740, ls); await p.click('#startB'); const s = await scr(p); await p.click('#levels button:nth-of-type(1)'); await p.waitForTimeout(700);
  ok(s === 'select' && await scr(p) === '' && errs.length === k, `5: ${n}: mäng käivitub ${errs.slice(k).join(' | ')}`); await p.close();
}
ok(!errs.length, 'konsoolivead ' + errs.length + ' ' + errs.slice(0, 3).join(' | '));
await b.close(); process.exit(fail ? 1 : 0);
