// node tools/editor-test.mjs : redaktori suitsutest kolmes suuruses.
import { chromium } from 'playwright';
const b = await chromium.launch();
let fail = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'VIGA ') + m); if (!c) fail++; };
for (const [w, h] of [[1180, 740], [390, 780], [360, 640]]) {
  const p = await b.newPage({ locale: 'et-EE', viewport: { width: w, height: h } });
  const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto('http://localhost:8125/editor.html');
  await p.evaluate(() => localStorage.clear());
  await p.reload(); await p.waitForTimeout(400);
  const n0 = await p.evaluate(() => window.__editor.level.blocks.length);
  // vali "Post" ja klõpsa väljakule
  await p.click('#tools button:nth-child(2)');
  const r = await p.locator('#cv').boundingBox();
  const sx = r.width / 1600;
  await p.mouse.click(r.x + 700 * sx, r.y + (820 - 60) * sx);
  const n1 = await p.evaluate(() => window.__editor.level.blocks.length);
  ok(n1 === n0 + 1, `${w}x${h}: klõps lisab posti`);
  // lohista 100 px paremale
  await p.click('#tools button:nth-child(1)');
  await p.mouse.move(r.x + 700 * sx, r.y + 760 * sx); await p.mouse.down();
  await p.mouse.move(r.x + 800 * sx, r.y + 760 * sx, { steps: 5 }); await p.mouse.up();
  const bx = await p.evaluate(() => { const l = window.__editor.level.blocks; return l[l.length - 1].x; });
  ok(bx === 800, `${w}x${h}: lohistamine (x=${bx})`);
  await p.keyboard.press('r');
  const ang = await p.evaluate(() => { const l = window.__editor.level.blocks; return l[l.length - 1].angle; });
  ok(ang === 15, `${w}x${h}: R pöörab (${ang})`);
  await p.keyboard.press('Control+z');
  const ang2 = await p.evaluate(() => { const l = window.__editor.level.blocks; return l[l.length - 1].angle || 0; });
  ok(ang2 === 0, `${w}x${h}: tagasivõtmine`);
  const txt = await p.inputValue('#out');
  ok(/x: 800/.test(txt) && /mat: 'wood'/.test(txt), `${w}x${h}: tekstiväljund`);
  // tekst -> sisse
  await p.fill('#out', txt.replace("name: \"Värav\"", "name: 'Imp'"));
  await p.click('#import');
  ok(await p.evaluate(() => window.__editor.level.name) === 'Imp', `${w}x${h}: sisselugemine`);
  if (w === 1180) {
    await p.selectOption('#load', '0');
    await p.click('#robot-b');
    await p.waitForSelector('#status .ok, #status .bad', { timeout: 60000 });
    await p.waitForFunction(() => document.querySelectorAll('#status div').length >= 3, null, { timeout: 60000 });
    const st = await p.innerText('#status');
    ok(/Läbitav/.test(st), `robot Workeris: ${st.split('\n').join(' | ')}`);
    await p.screenshot({ path: 'shot-editor.png' });
    await p.click('#play-b'); await p.waitForTimeout(800);
    ok(await p.evaluate(() => !!document.querySelector('#playGame canvas')), 'mängi avab taseme');
    await p.screenshot({ path: 'shot-editor-play.png' });
    await p.click('#playClose');
    ok(await p.evaluate(() => !document.querySelector('#playGame canvas')), 'mängu sulgemine koristab');
  }
  ok(errs.length === 0, `${w}x${h}: konsoolivead ${errs.length} ${errs.join(' | ')}`);
  await p.close();
}
await b.close();
process.exit(fail ? 1 : 0);
