// node tools/world.mjs : maailma füüsika mõõdikud
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
globalThis.Matter = require('matter-js');
const Sling = require('../js/sling-engine.js');
const G = Sling.GROUND_Y;
const mk = (lvl) => { const g = Sling.createGame({ shots: ['basic'], targets: [{ x: 1580, y: 26 }], blocks: [], ...lvl }); return g; };

// 1) veeremine: kuul maandub ja veereb, kui kaugele
{
  const g = mk({}); for (let i = 0; i < 90; i++) g.step();
  g.launch(-120, 40); const b = g.current.body; let land = null, n = 0;
  while (n++ < 900) { g.step(); if (land == null && b.position.y > G - b.sl.r - 2) land = b.position.x; }
  console.log(`veeremine: kuul veeres pärast maandumist ${Math.round(b.position.x - land)} px, lõppkiirus ${b.speed.toFixed(2)}, nurkkiirus ${b.angularVelocity.toFixed(3)}`);
}
// 2) sihtmärk maas lükatuna: kui kaugele veereb
{
  const g = mk({ targets: [{ x: 800, y: 26 }, { x: 1580, y: 26 }] }); for (let i = 0; i < 90; i++) g.step();
  const t = g.targets[0]; Matter.Body.setVelocity(t, { x: 6, y: 0 }); const x0 = t.position.x;
  for (let i = 0; i < 600; i++) g.step();
  console.log(`sihtmärk lükatud 6 px/samm: veeres ${Math.round(t.position.x - x0)} px`);
}
// 3) kõrge post ümber: kas kukub pöördudes või libiseb
{
  const g = mk({ blocks: [{ x: 900, y: 100, w: 24, h: 200, mat: 'wood' }] }); for (let i = 0; i < 90; i++) g.step();
  const b = g.blocks[0]; Matter.Body.setVelocity(b, { x: 0, y: 0 }); Matter.Body.setAngularVelocity(b, 0.02); const x0 = b.position.x;
  for (let i = 0; i < 300; i++) g.step();
  console.log(`post tõugatud: pööre ${Math.round(b.angle * 180 / Math.PI)}°, nihe ${Math.round(b.position.x - x0)} px, alles=${g.blocks.length}`);
}
// 4) virn: 8 kuubikut üksteise peal, sisse vajumine ja värin
{
  const blocks = []; for (let i = 0; i < 8; i++) blocks.push({ x: 900, y: 25 + i * 50, w: 50, h: 50, mat: 'wood' });
  const g = mk({ blocks }); for (let i = 0; i < 600; i++) g.step();
  const top = g.blocks[7], exp = G - (25 + 7 * 50);
  console.log(`virn 8 kuubikut 10 s: ülemine vajus ${(top.position.y - exp).toFixed(1)} px (kattumine), nihkus küljele ${(top.position.x - 900).toFixed(1)} px, alles ${g.blocks.length}/8`);
}
// 5) põrge: klaas, puit, kivi kukuvad 300 px kõrguselt
for (const mat of ['glass', 'wood', 'stone']) {
  const g = mk({ blocks: [{ x: 900, y: 300, w: 60, h: 30, mat }] }); g.steps = 100;
  const b = g.blocks[0]; let maxUp = 0, landed = false, low = 1e9;
  for (let i = 0; i < 300; i++) { g.step(); if (!g.blocks.length) break; if (b.velocity.y > 0 && b.position.y > G - 20) landed = true; if (landed) { low = Math.min(low, b.position.y); } }
  console.log(`kukkumine 300 px, ${mat}: ${g.blocks.length ? 'terve' : 'purunes'}, põrkas üles ${landed ? Math.round(G - 15 - low) : '?'} px`);
}
// 6) purunemine: mis jääb järele
{
  const g = mk({ blocks: [{ x: 700, y: 60, w: 24, h: 120, mat: 'glass' }] }); for (let i = 0; i < 90; i++) g.step();
  g.launch(-150, 10); let n = 0; while (g.blocks.length && n++ < 300) g.step();
  const bodies = Matter.Composite.allBodies(g.engine.world).length;
  console.log(`klaasplokk purunes: maailmas järel ${bodies} keha (maa + kuul), kilde ${bodies - 3 < 0 ? 0 : bodies - 3}`);
}
// 7) plahvatus massi järgi: pomm plahvatab puitposti ja kiviposti vahel võrdsel kaugusel
{
  const g = mk({ shots: ['bomb'], blocks: [{ x: 820, y: 40, w: 24, h: 80, mat: 'wood' }, { x: 980, y: 40, w: 24, h: 80, mat: 'stone' }] });
  g.cfg.projectiles.bomb.blastDmg = 0;   // ainult tõuge
  for (let i = 0; i < 90; i++) g.step();
  g.launch(-150, 10); const bb = g.current.body;
  Matter.Body.setPosition(bb, { x: 900, y: Sling.GROUND_Y - 40 }); Matter.Body.setVelocity(bb, { x: 0, y: 0 }); g.useAbility();
  const [w, st] = g.blocks, w0 = { ...w.position }, s0 = { ...st.position };
  for (let i = 0; i < 40; i++) g.step();
  const dw = Math.hypot(w.position.x - w0.x, w.position.y - w0.y), ds = Math.hypot(st.position.x - s0.x, st.position.y - s0.y);
  console.log(`plahvatus: puitpost lendas ${Math.round(dw)} px, kivipost ${Math.round(ds)} px (kivi ${(ds / dw).toFixed(2)}x)`);
  g.cfg.projectiles.bomb.blastDmg = 130;
}
// 8) läbimurre: kuul lõhub klaasseina ja lendab edasi
{
  const g = mk({ blocks: [{ x: 700, y: 150, w: 20, h: 300, mat: 'glass' }] }); for (let i = 0; i < 90; i++) g.step();
  g.launch(-150, 20); const pb = g.current.body; let n = 0, maxX = 0;
  while (n++ < 240) { g.step(); maxX = Math.max(maxX, pb.position.x); }
  console.log(`läbimurre: klaassein ${g.blocks.length ? 'püsib' : 'purunes'}, kuul jõudis ${Math.round(maxX - 700)} px seinast kaugemale`);
}
// 9) tugevused: sama vise klaas- ja kiviseina pihta, split vs heavy
for (const sh of ['split', 'basic', 'heavy']) {
  const res = [];
  for (const mat of ['glass', 'wood', 'stone']) {
    const g = mk({ shots: [sh], blocks: [{ x: 700, y: 150, w: 30, h: 300, mat }] }); for (let i = 0; i < 90; i++) g.step();
    const b = g.blocks[0]; g.launch(-150, 20); for (let i = 0; i < 120; i++) g.step();
    res.push(`${mat} ${b.sl.dead || !g.blocks.length ? 'purunes' : Math.round(100 - b.sl.hp / b.sl.maxHp * 100) + '%'}`);
  }
  console.log(`tugevus ${sh}: ${res.join(', ')}`);
}
