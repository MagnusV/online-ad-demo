// node tools/measure.mjs : füüsika mõõdikud
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
globalThis.Matter = require('matter-js');
const Sling = require('../js/sling-engine.js');
const LEVELS = require('../js/levels.js');
const empty = (shots = ['basic']) => ({ shots, blocks: [], targets: [{ x: 1580, y: 26 }] });

// 1) lennuaeg ja kaugus täistõmbel 45°
{
  const g = Sling.createGame(empty()); for (let i = 0; i < 90; i++) g.step();
  const p = 150 * Math.SQRT1_2; g.launch(-p, p);
  const b = g.current.body, x0 = b.position.x; let n = 0, peak = 1e9;
  while (b.position.y < Sling.GROUND_Y - 30 && n < 1000) { g.step(); n++; peak = Math.min(peak, b.position.y); }
  console.log(`lend 45° täistõmme: ${(n / 60).toFixed(2)} s, kaugus ${Math.round(b.position.x - x0)} px, tipp ${Math.round(Sling.GROUND_Y - peak)} px maast, algkiirus ${(150 * Sling.DEFAULTS.power * 60).toFixed(0)} px/s`);
}
// 2) sihtimisjoon vs päris lend
for (const ang of [20, 45, 65]) {
  const g = Sling.createGame(empty()); for (let i = 0; i < 90; i++) g.step();
  const r = ang * Math.PI / 180, px = -Math.cos(r) * 140, py = Math.sin(r) * 140;
  const pred = g.trajectory(px, py, 30, 4); g.launch(px, py);
  let maxErr = 0;
  for (let i = 1; i <= 30 * 4 && g.state === 'fly'; i++) {
    g.step();
    if (i % 4 === 0 && pred[i / 4 - 1]) { const q = pred[i / 4 - 1], b = g.current.body.position; maxErr = Math.max(maxErr, Math.hypot(q.x - b.x, q.y - b.y)); }
  }
  console.log(`sihtimisjoon ${ang}°: suurim viga ${maxErr.toFixed(1)} px`);
}
// 3) läbimine: vt tools/test.mjs (liikumatu sein)
// 4) virnade värin paigalseisus (kui palju plokid liiguvad, kui midagi ei toimu)
LEVELS.forEach((lvl, li) => {
  const g = Sling.createGame(lvl); for (let i = 0; i < 120; i++) g.step();
  const p0 = g.blocks.map(b => ({ x: b.position.x, y: b.position.y, a: b.angle }));
  let maxD = 0, maxA = 0;
  for (let i = 0; i < 600; i++) { g.step(); g.blocks.forEach((b, k) => { maxD = Math.max(maxD, Math.hypot(b.position.x - p0[k].x, b.position.y - p0[k].y)); maxA = Math.max(maxA, Math.abs(b.angle - p0[k].a)); }); }
  console.log(`tase ${li + 1}: 10 s paigal, suurim nihe ${maxD.toFixed(2)} px, pööre ${(maxA * 180 / Math.PI).toFixed(2)}°`);
});
// 5) sammu hind
{
  const lvl = LEVELS[2], g = Sling.createGame(lvl); for (let i = 0; i < 90; i++) g.step();
  g.launch(-110, 60); const t0 = performance.now(); let n = 0;
  for (; n < 300; n++) g.step();
  console.log(`samm (tase 3, kokkukukkumise ajal): ${((performance.now() - t0) / n).toFixed(3)} ms`);
}
