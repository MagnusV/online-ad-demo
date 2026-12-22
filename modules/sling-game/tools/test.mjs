// node tools/test.mjs : robot kontrollib, et tasemed seisavad paigal, on võidetavad ja mootor on deterministlik.
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
globalThis.Matter = require('matter-js');
const Sling = require('../js/sling-engine.js');
const LEVELS = require('../js/levels.js');
const SlingRobot = require('../js/sling-robot.js');

let fail = 0;
const ok = (c, msg) => { console.log((c ? 'OK   ' : 'VIGA ') + msg); if (!c) fail++; };


// --- oskused eraldi ---
{
  const lvl = { shots: ['boost'], blocks: [], targets: [{ x: 1500, y: 26 }] };
  const g = Sling.createGame(lvl); for (let i = 0; i < 90; i++) g.step();
  g.launch(-120, 60); for (let i = 0; i < 10; i++) g.step();
  const v0 = g.current.body.speed, y0 = g.current.body.velocity.y; g.useAbility(); g.step();
  ok(g.current.body.speed > v0 * 1.3, `flamingo sööstab pärast munemist (${v0.toFixed(1)} -> ${g.current.body.speed.toFixed(1)})`);
  ok(g.current.extra.length === 1 && g.current.extra[0].sl.egg, 'muna on maailmas');
  ok(g.useAbility() === false, 'oskus käivitub ainult korra');
  const blasts = []; g.on && g.on('blast', e => blasts.push(e));
  for (let i = 0; i < 200 && g.current.extra.length; i++) g.step();
  ok(g.current.extra.length === 0, 'muna plahvatas maandudes ja kadus');
}
{
  const lvl = { shots: ['split'], blocks: [], targets: [{ x: 1500, y: 26 }] };
  const g = Sling.createGame(lvl); for (let i = 0; i < 90; i++) g.step();
  g.launch(-120, 60); for (let i = 0; i < 10; i++) g.step(); g.useAbility();
  ok(g.current.extra.length === 2, 'split teeb kolm kuuli');
}
{
  const lvl = { shots: ['bomb'], blocks: [{ x: 700, y: 30, w: 40, h: 60, mat: 'wood' }], targets: [{ x: 1500, y: 26 }] };
  const g = Sling.createGame(lvl); for (let i = 0; i < 90; i++) g.step();
  g.launch(-150, 10); let n = 0;
  while (g.state === 'fly' && n++ < 400) { const b = g.current.body; if (Math.hypot(b.position.x - 700, b.position.y - 790) < 90) { g.useAbility(); break; } g.step(); }
  for (let i = 0; i < 5; i++) g.step();
  ok(g.blocks.length === 0, 'bomb lõhub lähedal oleva puitploki');
}
{
  const lvl = { shots: ['bomb'], blocks: [{ x: 800, y: 60, w: 40, h: 120, mat: 'glass' }], targets: [{ x: 1500, y: 26 }] };
  const g = Sling.createGame(lvl); for (let i = 0; i < 90; i++) g.step();
  g.launch(-150, 15); let n = 0;
  while (g.state === 'fly' && n++ < 600) g.step();
  ok(g.current == null || g.current.exploded, 'bomb plahvatab löögist ise');
}

// --- füüsika ---
{
  // kiire kuul ei tohi minna läbi liikumatu seina
  let through = 0, N = 0;
  for (const [type, ab] of [['basic', null], ['boost', 8], ['split', 6]]) for (let ang = 0; ang <= 40; ang += 4) for (const dist of [600, 900, 1200]) {
    N++;
    const g = Sling.createGame({ shots: [type], blocks: [{ x: dist, y: 800, w: 16, h: 1600, mat: 'fixed' }], targets: [{ x: 1580, y: 26 }] });
    for (let i = 0; i < 90; i++) g.step();
    const r = ang * Math.PI / 180; g.launch(-Math.cos(r) * 150, Math.sin(r) * 150);
    let hit = false;
    for (let i = 0; i < 300 && g.state === 'fly'; i++) {
      if (i === ab) g.useAbility(); g.step();
      for (const b of [g.current.body].concat(g.current.extra)) if (b.position.x > dist + 15) hit = true;
    }
    if (hit) through++;
  }
  ok(through === 0, `kiire kuul ei lähe läbi 16 px seina (õhem kui ükski taseme liikumatu plokk, väikseim on 40 px) (${through}/${N})`);
  // sihtimisjoon kattub lennuga
  let maxErr = 0;
  for (const ang of [15, 45, 70]) {
    const g = Sling.createGame({ shots: ['basic'], blocks: [], targets: [{ x: 1580, y: 26 }] });
    for (let i = 0; i < 90; i++) g.step();
    const r = ang * Math.PI / 180, px = -Math.cos(r) * 140, py = Math.sin(r) * 140, pred = g.trajectory(px, py, 30, 4);
    g.launch(px, py);
    for (let i = 1; i <= 120 && g.state === 'fly'; i++) { g.step(); const q = pred[i / 4 - 1]; if (i % 4 === 0 && q && q.y < Sling.GROUND_Y - 40) maxErr = Math.max(maxErr, Math.hypot(q.x - g.current.body.position.x, q.y - g.current.body.position.y)); }
  }
  ok(maxErr < 2, `sihtimisjoon kattub lennuga (suurim viga ${maxErr.toFixed(2)} px)`);
}

// --- tasemed ---
LEVELS.forEach((level, li) => {
  const r = SlingRobot.check(level);
  ok(r.stable, `tase ${li + 1} "${level.name}" seisab paigal`);
  ok(r.won, `tase ${li + 1} on võidetav (${r.seq.length}/${r.shots} viset, ${r.score} p, ${r.stars} tähte)`);
  ok(r.deterministic, `tase ${li + 1} annab samade visetega sama tulemuse`);
  ok(r.weakLoses, `tase ${li + 1}: nõrgad visked lõpevad kaotusega`);
});
process.exit(fail ? 1 : 0);
