// node tools/tavamangija.mjs [tasemed komaga] [mänge] [levels.json või -] [tulemus.json] : kui tihti võidab tavaline mängija (sihib elusat vastast väikese veaga,
// Neljas argument: fail, kuhu iga mängu tulemus ja punktide koosseis salvestatakse (tools/tahed.mjs arvutab sellest tähepiirid).
// kasutab oskust umbes õigel hetkel, õpib möödalasust). Näitab raskust, mida täiuslik robot ei näita. Siht: 1. peatükk üle 60%, hiljem üle 30%.
import { createRequire } from 'module';
import { readFileSync, writeFileSync } from 'fs';
const require = createRequire(import.meta.url); globalThis.Matter = require('matter-js');
const Sling = require('../js/sling-engine.js'), L = process.argv[4] && process.argv[4] !== '-' ? JSON.parse(readFileSync(process.argv[4], 'utf8')) : require('../js/levels.js');
const only = process.argv[2] && process.argv[2] !== '-' ? process.argv[2].split(',').map(n => n - 1) : L.map((_, i) => i), N = +(process.argv[3] || 16);
let sd = 11; const OUT = process.argv[5] ? {} : null; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, gauss = () => (rnd() + rnd() + rnd() - 1.5) * 1.15;
function plan(g) {
  const T = g.targets.filter(t => !t.sl.dead), t = T[Math.floor(rnd() * Math.min(3, T.length))], c = [], type = g.current.type;
  const over = type === 'boost' ? 130 : 0;   // flamingo lendab üle ja muneb
  for (let an = 4; an <= 68; an += 2) for (let f = 0.55; f <= 1.001; f += 0.05) {
    const r = an * Math.PI / 180, px = -Math.cos(r) * g.cfg.maxPull * f, py = Math.sin(r) * g.cfg.maxPull * f, P = g.trajectory(px, py, 120, 2); let m = 1e9, mi = 0;
    P.forEach((q, i) => { const d = Math.hypot(q.x - t.position.x, q.y - t.position.y + over); if (d < m) { m = d; mi = i; } });
    let block = 0; for (let i = 0; i < mi - 6; i += 2) if (g.blocks.some(b => (b.isStatic || ['stone', 'concrete', 'brick'].includes(b.sl.mat)) && Math.abs(b.position.x - P[i].x) < (b.sl.w || 40) / 2 + 14 && Math.abs(b.position.y - P[i].y) < (b.sl.h || 40) / 2 + 14)) { block = 1; break; }
    if (P.slice(0, Math.max(0, mi - 4)).some(q => g.terrain.some(b => Matter.Bounds.contains(b.bounds, q) && Matter.Query.point([b], q).length))) block = 2;
    c.push({ an, f, m: m + block * 45, mi });
  }
  c.sort((a, b) => a.m - b.m); const s = c[Math.floor(rnd() * 5)], r = (s.an + gauss() * 1.6) * Math.PI / 180, f = Math.min(1, s.f * (1 + gauss() * 0.025));
  return { px: -Math.cos(r) * g.cfg.maxPull * f, py: Math.sin(r) * g.cfg.maxPull * f, t, type };
}
function play(l) {
  const g = Sling.createGame(l); let used = 0, guard = 0; for (let i = 0; i < 60; i++) g.step();
  while (guard++ < 12 && g.state === 'aim') {
    const s = plan(g); g.launch(s.px, s.py); used++; let n = 0, react = 4 + Math.floor(rnd() * 8), tap = false;
    while (g.state !== 'aim' && g.state !== 'won' && g.state !== 'lost' && n++ < 2500) {
      const b = g.state === 'fly' && g.current && g.current.body;
      if (b && !tap && !g.current.used) { const dx = s.t.position.x - b.position.x, d = Math.hypot(dx, s.t.position.y - b.position.y);
        if (s.type === 'boost' ? dx < 40 + b.velocity.x * 8 : s.type === 'split' ? dx < 330 : s.type === 'bomb' ? d < 95 : dx < 420) { if (react-- <= 0 || s.type === 'bomb') { g.useAbility(); tap = true; } } }
      g.step();
    }
  }
  const st = g.getState(), y = st.tally, won = g.state === 'won', left = won ? y.shotsLeft : 0;
  return { win: won, left: g.targets.length, stars: st.stars, used, sl: left, tg: y.targets, blk: st.score - y.targets * g.cfg.scoreTarget - left * g.cfg.scoreShotLeft, score: st.score };
}
for (const li of only) { sd = 11 + li * 7919; let w = 0, left = 0, st = 0; for (let k = 0; k < N; k++) { const r = play(L[li]); if (OUT) (OUT[li] = OUT[li] || []).push(r); w += r.win; if (!r.win) left += r.left; else st += r.stars; }
  console.log(`tase ${li + 1} ${L[li].name}: võite ${Math.round(w / N * 100)}%  tähti võidul ${(st / Math.max(1, w)).toFixed(1)}  kaotusel alles ${(left / Math.max(1, N - w)).toFixed(1)}/${L[li].targets.length}  kuule ${L[li].shots.length}`); }
if (OUT) writeFileSync(process.argv[5], JSON.stringify(OUT));
