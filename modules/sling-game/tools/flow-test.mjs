// node tools/flow-test.mjs : mänguvoog (avaekraan, tasemed, lukud, paus, võit, järgmine) ja kaamera intro.
import { chromium } from 'playwright';
const b = await chromium.launch();
let fail = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'VIGA ') + m); if (!c) fail++; };
const on = (p, id) => p.evaluate(id => document.getElementById(id).classList.contains('on'), id);
for (const [w, h] of [[1180, 740], [390, 780], [360, 640]]) {
  const p = await b.newPage({ locale: 'et-EE', viewport: { width: w, height: h } });
  const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto('http://localhost:8125/index.html');
  await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(300);
  ok(await on(p, 'title') && await p.evaluate(() => window.__api.isPaused()), `${w}x${h}: avaekraan, mäng seisab`);
  await p.click('#startB');
  ok(await on(p, 'select'), `${w}x${h}: tasemete valik`);
  const locked = await p.evaluate(() => [...document.querySelectorAll('#levels button')].map(b => b.disabled));
  ok(locked[0] === false && locked.slice(1).every(Boolean), `${w}x${h}: ainult esimene tase lahti`);
  await p.click('#levels button:nth-of-type(1)');
  // tutvustuskaart tuleb 400 ms pärast ja paneb mängu ise seisma: aeglases masinas võib see juba ees olla, seega loeb kas mäng käib või kaart on ees
  ok(await p.evaluate(() => !document.querySelector('.screen.on') && (!window.__api.isPaused() || document.getElementById('tip').classList.contains('on'))), `${w}x${h}: tase käib`);
  // paus enne kaarte või nende ajal: järjekord jääb alles
  await p.click('#pauseB');
  ok(await on(p, 'pause') && await p.evaluate(() => window.__api.isPaused()), `${w}x${h}: paus`);
  await p.click('#resumeB');
  ok(!(await on(p, 'pause')), `${w}x${h}: jätka`);
  // tegelase tutvustus: esimesel tasemel NAFO, mäng ootab Selge vajutust
  await p.waitForFunction(() => document.getElementById('tip').classList.contains('on'), null, { timeout: 8000 }).catch(() => {});
  const tipT = await p.evaluate(() => document.getElementById('tip').classList.contains('on') ? document.getElementById('tipT').textContent : '');
  ok(tipT === 'Peatükk 1: Kremli müür' && await p.evaluate(() => window.__api.isPaused()), `${w}x${h}: peatüki avakaart (${tipT})`);
  await p.click('#tipB'); await p.waitForTimeout(150);
  const tip2 = await p.evaluate(() => document.getElementById('tipT').textContent);
  ok(tip2 === 'NAFO', `${w}x${h}: seejärel tegelase tutvustus (${tip2})`);
  // esimesel tasemel võib tulla mitu kaarti järjest (tegelane, sõdur): Selge iga kord
  for (let k = 0; k < 4 && await p.evaluate(() => document.getElementById('tip').classList.contains('on')); k++) { await p.click('#tipB'); await p.waitForTimeout(150); }
  ok(!(await p.evaluate(() => window.__api.isPaused())), `${w}x${h}: Selge jätkab mängu`);
  // võit: lase, eemalda sihtmärgid
  await p.waitForTimeout(1000);
  await p.evaluate(() => { window.__api.launch(-100, 50); window.__api.game.targets.length = 0; });
  await p.waitForFunction(() => document.getElementById('end').classList.contains('on'), null, { timeout: 15000 });
  const t = await p.innerText('#endT');
  ok(t === 'Tase läbitud', `${w}x${h}: võiduaken (${t})`);
  await p.waitForTimeout(1300);
  await p.screenshot({ path: `shot-flow-${w}x${h}.png` });
  await p.click('#nextB');
  ok(await p.evaluate(() => window.__api.getState().level) === 1, `${w}x${h}: järgmine tase`);
  await p.click('#pauseB'); await p.click('#toSelect1');
  const locked2 = await p.evaluate(() => [...document.querySelectorAll('#levels button')].map(b => b.disabled));
  ok(locked2[1] === false && locked2[2] === true, `${w}x${h}: teine tase avanes`);
  ok(errs.length === 0, `${w}x${h}: konsoolivead ${errs.length} ${errs.join(' | ')}`);
  await p.close();
}
await b.close();
process.exit(fail ? 1 : 0);
