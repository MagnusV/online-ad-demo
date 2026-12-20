// node tools/browser.mjs : avab proovilehe kolmes suuruses, teeb ühe viske hiirega, kontrollib konsooli.
import { chromium } from 'playwright';
const SIZES = [[1180, 740], [390, 780], [360, 640]];
const b = await chromium.launch();
let fail = 0;
for (const [w, h] of SIZES) {
  const p = await b.newPage({ locale: 'et-EE', viewport: { width: w, height: h } });
  const errs = [];
  p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8125/index.html?tase=3&intro=0');
  await p.waitForTimeout(1500);
  // leia ragulka ekraanil ja tõmba
  const a = await p.evaluate(() => {
    const api = window.__api, v = api.view, g = api.game;
    const q = v.toScreen(g.anchor.x, g.anchor.y); return { x: q.x, y: q.y, f: v.finger };
  });
  await p.mouse.move(a.x, a.y); await p.mouse.down();
  await p.mouse.move(a.x - 0.8 * a.f, a.y + 0.6 * a.f, { steps: 8 });
  await p.screenshot({ path: `shot-${w}x${h}-aim.png` });
  await p.mouse.up();
  await p.waitForTimeout(250);
  await p.mouse.click(w / 2, h / 2);
  await p.waitForTimeout(300);
  await p.screenshot({ path: `shot-${w}x${h}-fly.png` });
  const ab = await p.evaluate(() => (window.__ev || []).includes('ability'));
  const snd = await p.evaluate(() => (window.__ev || []).includes('pull'));
  await p.waitForTimeout(5000);
  const st = await p.evaluate(() => window.__api.getState());
  await p.screenshot({ path: `shot-${w}x${h}-end.png` });
  const good = st.shotsUsed === 1 && ab && snd && errs.length === 0;
  console.log((good ? 'OK   ' : 'VIGA ') + `${w}x${h}: vise läks lendu=${st.shotsUsed === 1}, oskus=${ab}, tõmbeheli=${snd}, olek=${st.state}, ${st.score} p, konsoolivead=${errs.length} ${errs.join(' | ')}`);
  if (!good) fail++;
  await p.close();
}
await b.close();
process.exit(fail ? 1 : 0);
