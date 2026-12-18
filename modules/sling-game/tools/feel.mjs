// node tools/feel.mjs : mängutunde mõõdikud (tempo, andestavus, vaade, sihtimise täpsus)
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
globalThis.Matter = require('matter-js');
const Sling = require('../js/sling-engine.js');
const L = require('../js/levels.js');
const R = require('../js/sling-robot.js');
const D = Sling.DEFAULTS;

// 1) tempo: mitu sekundit viskest järgmise viskeni (roboti parimad visked)
L.forEach((lvl, li) => {
  const r = R.check(lvl);
  const g = Sling.createGame(lvl); for (let i = 0; i < 90; i++) g.step();
  const t = [];
  for (const v of r.seq) {
    if (g.state !== 'aim') break;
    g.launch(v[0], v[1]); let n = 0, fly = 0;
    while (g.state !== 'aim' && g.state !== 'won' && g.state !== 'lost' && n < 3000) { if (v[2] != null && n === v[2]) g.useAbility(); g.step(); n++; if (g.state === 'fly') fly = n; }
    t.push(`${(fly / 60).toFixed(1)}+${((n - fly) / 60).toFixed(1)}s`);
  }
  // 2) andestavus: hea mängija = roboti visked + käeviga (±3°, ±8 px, oskus ±5 sammu). Kui mäng jätkub, kordab sama plaani.
  let wins = 0, stars = [0, 0, 0, 0]; const N = 40; let seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, pm = x => (rnd() * 2 - 1) * x;
  const plan = r.seq.concat(lvl.shots.slice(r.seq.length).map((_, k) => r.seq[k % r.seq.length]));
  for (let k = 0; k < N; k++) {
    const seq = plan.map(v => {
      const len = Math.hypot(v[0], v[1]) + pm(8), a = Math.atan2(v[1], -v[0]) + pm(3) * Math.PI / 180;
      return [-Math.cos(a) * len, Math.sin(a) * len, v[2] == null ? null : Math.max(1, v[2] + Math.round(pm(5)))];
    });
    const gg = R.play(lvl, seq); if (gg.state === 'won') wins++; stars[gg.getState().stars]++;
  }
  console.log(`tase ${li + 1}: robot ${r.seq.length}/${r.shots} viset, ${r.stars}★, iga vise lend+ootus: ${t.join(', ')} | hea mängija käeveaga võidab ${Math.round(wins / N * 100)}%, tähed 0/1/2/3: ${stars.join('/')}`);
});

// 3) vaade ja sihtimine telefonis (vaate valem mootorist)
for (const [cw, ch] of [[1180, 740], [844, 390], [390, 780], [360, 640]]) {
  const ext = 1610; const s = Math.max(D.minScale, Math.min(ch / Sling.H, cw / ext)); const finger = Math.max(110, Math.min(170, Math.min(cw, ch) * D.aimFinger));
  const view = cw / s, far = Math.max(...L.map(l => Math.max(...l.targets.map(t => t.x), ...l.blocks.map(b => b.x + b.w / 2))));
  console.log(`${cw}x${ch}: sihtides näha 0..${Math.round(view)} px (kaugeim sihtmärk/plokk ${far}), täistõmme sõrmega ${Math.round(finger)} px, 1° nurga muutus = ${(finger * Math.PI / 180).toFixed(1)} px sõrme liikumist, sihtmärk ${Math.round(26 * 2 * s)} px`);
}
