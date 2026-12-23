// node tools/rig-audit.mjs : iga vastase kihtanimatsioon igas olekus (vead, joonistusaeg, joonistatud pea suurus raadiuse suhtes)
import { chromium } from 'playwright';
const b = await chromium.launch(); const p = await b.newPage({ locale: 'et-EE', viewport: { width: 800, height: 600 } });
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
await p.goto('http://localhost:8125/index.html?tase=1&intro=0');
await p.waitForFunction(() => window.SlingRig && Object.keys(SlingRig.rigs).every(k => SlingRig.rigs[k].lv), null, { timeout: 30000 });
const res = await p.evaluate(() => {
  const out = [], cv = document.createElement('canvas'); cv.width = cv.height = 240; const ctx = cv.getContext('2d');
  const STATES = ['idle', 'smug', 'scared', 'hit', 'hurt', 'angry', 'ko'];
  for (const key of Object.keys(SlingRig.rigs)) {
    const row = { key, ms: 0, ok: [], fail: [], w: 0, h: 0, r: 26 };
    for (const stn of STATES) {
      let drew = true; const t0 = performance.now();
      try {
        for (let s = 0; s < 60; s++) {
          ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, 240, 240);
          const st = { state: stn, t: s, hp: stn === 'hurt' ? 0.4 : 1, look: { x: 1, y: 0 }, r: 26, id: key + stn };
          ctx.save(); ctx.translate(120, 130); drew = SlingRig.draw(ctx, key, st, 120, 130, 0, s) && drew; ctx.restore();
        }
      } catch (e) { drew = false; row.fail.push(stn + ': ' + e.message); }
      row.ms += (performance.now() - t0) / 60;
      if (drew) row.ok.push(stn); else if (!row.fail.some(f => f.startsWith(stn))) row.fail.push(stn);
      if (stn === 'idle') { const d = ctx.getImageData(0, 0, 240, 240).data; let x0 = 240, x1 = 0, y0 = 240, y1 = 0;
        for (let y = 0; y < 240; y++) for (let x = 0; x < 240; x++) if (d[(y * 240 + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        row.w = x1 - x0; row.h = y1 - y0; row.cy = (y0 + y1) / 2 - 130; }
    }
    row.ms = Math.round(row.ms / STATES.length * 100) / 100; out.push(row);
  }
  return out;
});
let fail = 0;
for (const r of res) {
  const k = r.w / (2 * r.r);
  const bad = r.fail.length || k < 0.8 || k > 2.6;
  if (bad) fail++;
  console.log(`${bad ? 'VIGA' : 'OK  '} ${r.key.padEnd(14)} olekud ${r.ok.length}/7 ${r.fail.join(' ')}  ${r.ms} ms/joonistus  pea ${r.w}x${r.h} px (laius ${k.toFixed(2)} x läbimõõt), kese ${Math.round(r.cy)} px`);
}
console.log('konsooli vead:', errs.length ? errs.join(' | ') : 'pole');
await b.close(); process.exit(fail || errs.length ? 1 : 0);
