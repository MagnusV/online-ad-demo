// node tools/audit.mjs : füüsika audit ilma brauserita (gravitatsioon, sihtimine, põrked, elud, stabiilsus, geomeetria). Väljund: tabelid + VIGA read.
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
globalThis.Matter = require('matter-js');
const Sling = require('../js/sling-engine.js');
const LEVELS = require('../js/levels.js');
const M = Matter, D = Sling.DEFAULTS, GY = Sling.GROUND_Y;
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'VIGA ') + m); if (!c) fails++; };
const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100;
const empty = extra => Object.assign({ shots: ['basic'], blocks: [], targets: [{ x: 1580, y: 26 }] }, extra || {});
const settle = (g, n) => { for (let i = 0; i < (n || 90); i++) g.step(); };

// 1. Gravitatsioon: vaba langemine 2.8 m (100 px = 1 m), päris maailmas 0.756 s ja 7.41 m/s
{
  const g = Sling.createGame(empty({ targets: [{ x: 700, y: 26 + 280 }, { x: 1580, y: 26 }] }));
  const t = g.targets[0], y0 = t.position.y; let n = 0, v = 0;
  while (t.position.y < y0 + 279 && n < 400) { g.step(); n++; v = Math.max(v, M.Body.getVelocity(t).y); }   // suurim kiirus enne maad
  const sec = n / 60, ms = v * 60 / 100;
  console.log(`\n# Gravitatsioon\nlangemine 2.8 m: ${r2(sec)} s, ${r1(ms)} m/s (päris 0.76 s, 7.4 m/s)`);
  ok(Math.abs(sec - 0.756) < 0.06 && Math.abs(ms - 7.41) < 0.6, 'vaba langemine vastab päris gravitatsioonile');
}
// 2. Sihtimine: ennustatud joon vs päris lend (enne esimest puudet)
{
  let worst = 0;
  for (const [px, py] of [[-150, 40], [-120, 90], [-90, 10], [-160, 120]]) {
    const g = Sling.createGame(empty()); settle(g);
    const pred = g.trajectory(px, py, 12, 4); g.launch(px, py);
    // nagu test.mjs: ainult enne esimest puudet ja maapinnast eemal
    for (let i = 1; i <= 48 && g.state === 'fly' && !g.current.hitAt; i++) { g.step(); const q = pred[i / 4 - 1]; if (i % 4 === 0 && q && q.y < GY - 40) worst = Math.max(worst, Math.hypot(q.x - g.current.body.position.x, q.y - g.current.body.position.y)); }
  }
  console.log(`\n# Sihtimine\nennustuse suurim viga 48 sammu jooksul: ${r1(worst)} px`);
  ok(worst < 3, 'sihtimisjoon klapib lennuga');
}
// 3. Põrked: plokk ja kuul kukuvad 2 m kõrguselt, põrge ja paigale jäämise aeg
console.log('\n# Põrked (kukkumine 2 m)\nmaterjal      põrge %   paigal s');
const MATS = Object.keys(D.materials).filter(m => !D.materials[m].fixed && !D.materials[m].frame && !['sign', 'facade', 'wire'].includes(m));
for (const m of MATS) {
  const g = Sling.createGame(empty({ blocks: [{ x: 700, y: 212, w: 100, h: 24, mat: m }] }));
  const b = g.blocks[0], y0 = b.position.y; let hit = false, top = 1e9, n = 0, still = 0, restAt = null;
  for (let k = 0; k < D.graceSteps + 5; k++) { M.Body.setPosition(b, { x: 700, y: y0 }); M.Body.setVelocity(b, { x: 0, y: 0 }); g.step(); }   // esimesel sekundil kokkupõrkeid ei loeta
  for (n = 0; n < 600; n++) {
    g.step(); const v = M.Body.getVelocity(b);
    if (!hit && v.y < 0) hit = true;
    if (hit && b.position.y < top) top = b.position.y;
    if (hit && Math.abs(v.x) + Math.abs(v.y) < 0.05) { if (++still > 10 && restAt == null) restAt = n; } else still = 0;
    if (b.sl.dead) break;
  }
  const floorY = GY - 12, bounce = hit ? Math.max(0, (floorY - top) / (floorY - y0)) * 100 : 0;
  console.log(`${m.padEnd(13)} ${String(Math.round(bounce)).padStart(5)}    ${restAt == null ? (b.sl.dead ? 'purunes' : '> 10') : r2(restAt / 60)}`);
  ok(bounce < 35, `${m}: ei põrka liiga (${Math.round(bounce)}%)`);
  if (m === 'wood') ok(bounce >= 3 && bounce <= 15, `puit põrkab veidi (${Math.round(bounce)}%, oodatud 3 kuni 15)`);
}
for (const p of Object.keys(D.projectiles)) {
  const g = Sling.createGame(empty({ shots: [p] })); settle(g);
  const body = M.Bodies.circle(700, GY - 200, D.projectiles[p].r, { density: D.projectiles[p].density, friction: 0.6, restitution: 0.3, frictionAir: 0 });
  M.Composite.add(g.engine.world, body); let hit = false, top = 1e9;
  for (let n = 0; n < 240; n++) { g.step(); const v = M.Body.getVelocity(body); if (!hit && v.y < 0) hit = true; if (hit) top = Math.min(top, body.position.y); }
  const fl = GY - D.projectiles[p].r, bounce = Math.max(0, (fl - top) / (fl - (GY - 200))) * 100;
  ok(bounce < 30, `kuul ${p}: põrge ${Math.round(bounce)}% (alla 30%)`);
}
// 4. Elud: kuul tabab püstist plokki 12 px/samm (keskmine vise), mitu tabamust kulub
console.log('\n# Elud: tabamusi purustamiseks (kuul 14 px/samm, plokk 24x100 püsti)');
const PROJ = Object.keys(D.projectiles), HM = ['glass', 'wood', 'stone', 'brick', 'concrete', 'tv', 'speaker'].filter(m => D.materials[m]);
console.log('materjal    ' + PROJ.map(p => p.padStart(7)).join(''));
const hitsTo = (mat, p, speed) => {
  for (let k = 1; k <= 12; k++) {
    const g = Sling.createGame(empty({ shots: Array(k).fill(p), blocks: [{ x: 900, y: 50, w: 24, h: 100, mat }] })); settle(g, 60);
    const b = g.blocks[0];
    for (let s = 0; s < k; s++) {
      if (b.sl.dead) break;
      const d = D.projectiles[p], pb = M.Bodies.circle(800, GY - 50, d.r, { density: d.density, friction: 0.6, restitution: 0.3, frictionAir: 0, collisionFilter: { category: 8, mask: 1 | 4 | 8 } });
      pb.sl = { kind: 'projectile', type: p, r: d.r, power: d.power || 1, vs: d.vs || null }; M.Composite.add(g.engine.world, pb);
      M.Body.setVelocity(pb, { x: speed, y: 0 });   // Matter 0.20: setVelocity on täissammu (1/60 s) kohta
      for (let i = 0; i < 40; i++) g.step(); M.Composite.remove(g.engine.world, pb);
      if (!b.sl.dead) { M.Body.setPosition(b, { x: 900, y: GY - 50 }); M.Body.setAngle(b, 0); M.Body.setVelocity(b, { x: 0, y: 0 }); M.Body.setAngularVelocity(b, 0); }
    }
    if (b.sl.dead) return k;
  }
  return '>12';
};
const HT = {};
for (const m of HM) { HT[m] = PROJ.map(p => hitsTo(m, p, 14)); console.log(m.padEnd(12) + HT[m].map(x => String(x).padStart(7)).join('')); }
ok(HT.glass.every(x => x !== '>12' && x <= 2), 'klaas puruneb 1 kuni 2 tabamusega');
ok(HT.concrete && HT.concrete[PROJ.indexOf('heavy')] !== '>12', 'betoon on raskele kuulile murtav');
ok(HT.stone[PROJ.indexOf('heavy')] <= HT.stone[PROJ.indexOf('split')] || HT.stone[PROJ.indexOf('split')] === '>12', 'kivi: raske on parem kui seeme');
// 5. Vastased: tabamusi kukutamiseks
console.log('\n# Vastased: tabamusi kukutamiseks (NAFO 14 px/samm)');
for (const tp of Object.keys(D.targets)) {
  let k;
  for (k = 1; k <= 10; k++) {
    const g = Sling.createGame(empty({ targets: [{ x: 900, y: D.targets[tp].r, type: tp }, { x: 1580, y: 26 }] })); settle(g, 60);
    const t = g.targets[0];
    for (let s = 0; s < k && !t.sl.dead; s++) {
      const d = D.projectiles.basic, pb = M.Bodies.circle(800, t.position.y, d.r, { density: d.density, restitution: 0.3, frictionAir: 0, collisionFilter: { category: 8, mask: 1 | 4 | 8 } });
      pb.sl = { kind: 'projectile', type: 'basic', r: d.r, power: 1 }; M.Composite.add(g.engine.world, pb); M.Body.setVelocity(pb, { x: 14, y: 0 });
      for (let i = 0; i < 40; i++) g.step(); M.Composite.remove(g.engine.world, pb);
      if (!t.sl.dead) { M.Body.setPosition(t, { x: 900, y: GY - D.targets[tp].r }); M.Body.setVelocity(t, { x: 0, y: 0 }); }
    }
    if (t.sl.dead) break;
  }
  console.log(`${tp.padEnd(8)} r ${D.targets[tp].r}  elu ${D.targets[tp].hp}  tabamusi ${k > 10 ? '>10' : k}`);
  if (tp === 'soldier') ok(k === 1, 'sõdur kukub ühest tabamusest');
  if (tp === 'tough') ok(k >= 2, 'kindral vajab mitu tabamust');
}
// 6. Stabiilsus: kõik tasemed 10 s ilma visketa, suurim nihe ja keegi ei sure
console.log('\n# Stabiilsus (10 s ilma visketa)');
let worstMove = 0, worstLv = '';
LEVELS.forEach((l, i) => {
  const g = Sling.createGame(l); const p0 = g.blocks.concat(g.targets).map(b => ({ b, x: b.position.x, y: b.position.y }));
  for (let s = 0; s < 600; s++) g.step();
  let mv = 0; p0.forEach(o => { mv = Math.max(mv, Math.hypot(o.b.position.x - o.x, o.b.position.y - o.y)); });
  const dead = g.targets.filter(t => t.sl.dead).length + g.blocks.filter(b => b.sl.dead).length;
  if (mv > worstMove) { worstMove = mv; worstLv = (i + 1) + ' ' + l.name; }
  if (mv > 10 || dead) ok(false, `tase ${i + 1} ${l.name}: nihe ${r1(mv)} px, kukkunud ${dead}`);
});
ok(worstMove <= 10, `kõik tasemed seisavad (alguses vajumine alla 10 px) (suurim nihe ${r1(worstMove)} px, ${worstLv})`);
// 7. Geomeetria: kujud kumerad, mass mõistlik, sihtmärgid ja kuulid joonistuse mõõdus
console.log('\n# Geomeetria');
const convex = v => { let s = 0; for (let i = 0; i < v.length; i++) { const a = v[i], b = v[(i + 1) % v.length], c = v[(i + 2) % v.length], z = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x); if (z) { if (s && Math.sign(z) !== s) return false; s = Math.sign(z); } } return true; };
ok(convex(Sling.onionVerts(70, 90)), 'sibulkuppel on kumer');
for (const sh of ['tri', 'wedge', 'onion']) {
  const g = Sling.createGame(empty({ blocks: [{ x: 700, y: 60, w: 80, h: 100, mat: 'wood', shape: sh }] })); const b = g.blocks[0];
  ok(b.mass > 0 && isFinite(b.mass) && Math.abs(b.position.x - 700) < 30, `${sh}: mass ${r2(b.mass)}, keskpunkt paigas`);
}
ok(D.targets.soldier.r <= D.targets.basic.r * 0.8 && D.targets.soldier.r >= D.targets.basic.r * 0.7, `sõduri raadius ${D.targets.soldier.r} on umbes 3/4 tavalisest (${D.targets.basic.r})`);
// 8. Läbitungimine: kiire kuul vs õhuke sein
{
  let through = 0;
  for (let k = 0; k < 30; k++) {
    const g = Sling.createGame(empty({ blocks: [{ x: 1000, y: 100, w: 12, h: 200, mat: 'fixed' }] })); settle(g, 30);
    const d = D.projectiles.boost, pb = M.Bodies.circle(800, GY - 100 + k, d.r, { density: d.density, restitution: 0.3, frictionAir: 0, collisionFilter: { category: 8, mask: 1 | 4 | 8 } });
    pb.sl = { kind: 'projectile', type: 'boost', r: d.r, power: 1 }; M.Composite.add(g.engine.world, pb); M.Body.setVelocity(pb, { x: 32, y: 0 });
    for (let i = 0; i < 30; i++) g.step(); if (pb.position.x > 1007) through++;   // liikumatu sein: keskpunkt ei tohi teisele poole jõuda
  }
  ok(through === 0, `kiire kuul (32 px/samm, flamingo pärast sööstu) ei lähe läbi 12 px liikumatu seina (${through}/30)`);
}
// 9. Arvud: NaN ja võimatud kiirused ühe täisviske jooksul igal tasemel
{
  let bad = 0;
  LEVELS.forEach(l => { const g = Sling.createGame(l); settle(g, 30); g.launch(-150, 60);
    for (let s = 0; s < 500; s++) { g.step(); for (const b of g.engine.world.bodies) { const v = M.Body.getVelocity(b); if (!isFinite(b.position.x) || !isFinite(v.x) || Math.hypot(v.x, v.y) > 120) bad++; } } });
  ok(bad === 0, `NaN ja üle 120 px/samm kiirusi pole (${bad})`);
}
console.log(fails ? `\n${fails} VIGA` : '\nkõik korras');
process.exit(fails ? 1 : 0);
