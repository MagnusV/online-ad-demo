// node tools/cam-test.mjs : kaamera hoiab kõik elus vaenlased igas kaadris pildis (kõik tasemed, 3 suurust)
import { chromium } from 'playwright';
const b = await chromium.launch();
let fail = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'VIGA ') + m); if (!c) fail++; };
for (const [w, h] of [[1180, 740], [390, 780], [360, 640]]) {
  for (let lv = 1; lv <= 26; lv++) {
    const p = await b.newPage({ locale: 'et-EE', viewport: { width: w, height: h } });
    await p.goto(`http://localhost:8125/index.html?tase=${lv}&intro=0`); await p.waitForTimeout(500);
    const r = await p.evaluate(() => new Promise(res => {
      const api = window.__api; let frames = 0, bad = 0, minPx = 1e9, worst = '';
      api.launch(-140, 95);   // kõrge vise: kuul lendab ekraani ülaossa
      (function f() {
        const v = api.view, g = api.game;
        for (const t of g.targets) {
          const q = v.toScreen(t.position.x, t.position.y), r = t.sl.r * v.s;
          const inside = q.x - r >= -1 && q.x + r <= v.cw + 1 && q.y - r >= 0 && q.y + r <= v.ch + 1;
          if (!inside && frames > 50) { bad++; worst = Math.round(q.x) + ',' + Math.round(q.y); }
          minPx = Math.min(minPx, r * 2);
        }
        if (++frames < 260) requestAnimationFrame(f); else res({ frames, bad, minPx: Math.round(minPx), worst });
      })();
    }));
    ok(r.bad === 0, `${w}x${h} tase ${lv}: vaenlased pildis ${r.frames - r.bad}/${r.frames} kaadrit, väikseim vaenlane ${r.minPx} px${r.bad ? ' (väljas ' + r.worst + ')' : ''}`);
    await p.close();
  }
}
await b.close();
process.exit(fail ? 1 : 0);
