import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const dir = dirname(fileURLToPath(import.meta.url));
const sandbox = { Date, Math, Array, Object, Number, String, Set, Map };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

vm.runInContext(readFileSync(join(dir, 'tray-engine.js'), 'utf8'), sandbox, { filename: 'tray-engine.js' });

const Engine = sandbox.AdModules.TrayEngine;

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log('  ok  ' + name);
}

function makeItem(kind, x, y, vy = 4) {
  return {
    id: 999,
    kind,
    x,
    y,
    vy,
    w: Engine.ITEM_W,
    h: Engine.ITEM_H,
    rot: 0
  };
}

console.log('Püüa mootori testid:');

test('püüdmine serval ja mööda', () => {
  // Püüdmine täpselt kandiku serva sees
  const g1 = Engine.createGame(1, 12);
  g1.spawnTimer = 999;
  const edgeX = g1.trayX + g1.trayW * 0.5 - 0.02;
  g1.items.push(makeItem('mark', edgeX, g1.trayY - Engine.ITEM_H * 0.5 - 0.05, 4));
  const ev1 = Engine.step(g1, null, 0.05);
  assert.ok(ev1.some((e) => e.type === 'catch' && e.kind === 'mark' && e.points === 10));
  assert.equal(g1.stack.length, 1);
  assert.equal(g1.caught, 1);
  assert.ok(Math.abs(g1.stack[0].offset - (edgeX - g1.trayX)) < 1e-6, 'Nihe peab säilima');

  // Napilt mööda kandiku servast -> kukub põrandale, elu ei võta, seeria nullitakse
  const g2 = Engine.createGame(2, 12);
  g2.spawnTimer = 999;
  g2.streak = 5;
  const missX = g2.trayX + g2.trayW * 0.5 + 0.05;
  g2.items.push(makeItem('mark', missX, g2.trayY - Engine.ITEM_H * 0.5 - 0.05, 4));
  const ev2 = Engine.step(g2, null, 0.5);
  assert.ok(ev2.some((e) => e.type === 'miss' && e.kind === 'mark'));
  assert.equal(g2.stack.length, 0);
  assert.equal(g2.lives, 3, 'Möödalask ei tohi elu võtta');
  assert.equal(g2.streak, 0, 'Möödalask peab katkestama seeria');
});

test('virna nihe säilib ja liigne nihe ajab ülemise osa ümber (-5 pt iga asi)', () => {
  const g = Engine.createGame(3, 14);
  g.spawnTimer = 999;
  // Püüa esimene keskele
  g.items.push(makeItem('mark', 5.0, g.trayY - Engine.ITEM_H * 0.5 - 0.05, 4));
  Engine.step(g, { x: 5.0 }, 0.05);
  assert.equal(g.stack.length, 1);

  // Püüa teine nihkega +0.30 paremale
  const topY1 = g.trayY - Engine.ITEM_H;
  g.items.push(makeItem('mark', 5.30, topY1 - Engine.ITEM_H * 0.5 - 0.05, 4));
  Engine.step(g, { x: 5.0 }, 0.05);
  assert.equal(g.stack.length, 2);
  assert.ok(Math.abs(g.stack[1].offset - 0.30) < 0.02, 'Teise asja nihe peab säilima');

  // Püüa kolmas veel nihkega +0.25 paremale
  const topY2 = g.trayY - 2 * Engine.ITEM_H;
  g.items.push(makeItem('gold', g.stack[1].x + 0.25, topY2 - Engine.ITEM_H * 0.5 - 0.05, 4));
  Engine.step(g, { x: 5.0 }, 0.05);
  assert.equal(g.stack.length, 3);
  const scoreBefore = g.score;

  // Järsu edasi-tagasi liigutamisega läheb nihe üle poole asja laiusest
  let dropEvents = [];
  for (let i = 0; i < 6; i += 1) {
    dropEvents.push(...Engine.step(g, { dir: i % 2 === 0 ? -1 : 1 }, 0.12));
  }
  assert.ok(dropEvents.some((e) => e.type === 'drop'), 'Virna ülemine osa peab maha kukkuma');
  const droppedCount = dropEvents.filter((e) => e.type === 'drop').length;
  assert.equal(g.stack.length, 3 - droppedCount);
  assert.equal(g.score, Math.max(0, scoreBefore - droppedCount * 5), 'Iga kukkunud asi võtab 5 punkti');
});

test('üleandmine letis: 5+ asja, boonus n*n*2 ja virn tühjeneb', () => {
  const g = Engine.createGame(10, 14);
  g.spawnTimer = 999;

  // Lao 6 asja täpselt keskele
  for (let i = 0; i < 6; i += 1) {
    const surfY = g.trayY - i * Engine.ITEM_H;
    g.items.push(makeItem('mark', 5.0, surfY - Engine.ITEM_H * 0.5 - 0.02, 4));
    Engine.step(g, { x: 5.0 }, 0.05);
  }
  assert.equal(g.stack.length, 6);
  assert.ok(g.counter !== null, '5+ asjaga peab ilmuma lett');
  assert.ok(g.counter.side === 'left' || g.counter.side === 'right');

  const scoreBefore = g.score;
  const targetX = g.counter.side === 'left' ? 1.0 : 9.0;
  // Liigu rahulikult leti juurde (aeglaste sammudega, et virn ei kõiguks maha)
  let deliverEv = null;
  let curX = g.trayX;
  for (let stepIdx = 0; stepIdx < 160 && !deliverEv; stepIdx += 1) {
    const dx = targetX - curX;
    curX += Math.sign(dx) * Math.min(Math.abs(dx), 0.12);
    const evs = Engine.step(g, { x: curX }, 0.025);
    const d = evs.find((e) => e.type === 'deliver');
    if (d) deliverEv = d;
  }
  assert.ok(deliverEv !== null, 'Leti juurde jõudes peab virn üle antama');
  assert.equal(deliverEv.points, 6 * 6 * 2, 'Boonus peab olema n*n*2 = 72');
  assert.equal(g.score, scoreBefore + 72);
  assert.equal(g.stack.length, 0);
  assert.equal(g.delivered, 6);
  assert.equal(g.counter, null);
});

test('vale asi võtab elu ja virna pealmise ära, 0 elu lõpetab mängu', () => {
  const g = Engine.createGame(20, 14);
  g.spawnTimer = 999;
  g.items.push(makeItem('mark', 5.0, g.trayY - Engine.ITEM_H * 0.5 - 0.02, 4));
  Engine.step(g, { x: 5.0 }, 0.05);
  assert.equal(g.stack.length, 1);

  // 1. vale asi
  const surfY = g.trayY - Engine.ITEM_H;
  g.items.push(makeItem('wrong', 5.0, surfY - Engine.ITEM_H * 0.5 - 0.02, 4));
  const ev1 = Engine.step(g, { x: 5.0 }, 0.05);
  assert.ok(ev1.some((e) => e.type === 'wrong'));
  assert.equal(g.lives, 2);
  assert.equal(g.stack.length, 0, 'Vale asi võtab virna pealmise ära');
  assert.equal(g.streak, 0);

  // 2. ja 3. vale asi -> mäng läbi
  g.items.push(makeItem('wrong', 5.0, g.trayY - Engine.ITEM_H * 0.5 - 0.02, 4));
  Engine.step(g, { x: 5.0 }, 0.05);
  assert.equal(g.lives, 1);
  assert.equal(g.over, false);

  g.items.push(makeItem('wrong', 5.0, g.trayY - Engine.ITEM_H * 0.5 - 0.02, 4));
  const ev3 = Engine.step(g, { x: 5.0 }, 0.05);
  assert.equal(g.lives, 0);
  assert.equal(g.over, true);
  assert.ok(ev3.some((e) => e.type === 'over'));
});

test('kordaja kasvab iga 10 järjest püütud asjaga kuni x4', () => {
  const g = Engine.createGame(30, 18);
  g.spawnTimer = 999;
  const mults = [];
  let comboEvents = 0;

  for (let i = 1; i <= 35; i += 1) {
    // Hoia virn madalana, et mahuks väljakule
    if (g.stack.length > 4) g.stack.length = 4;
    const surfY = g.trayY - g.stack.length * Engine.ITEM_H;
    g.items.push(makeItem('mark', 5.0, surfY - Engine.ITEM_H * 0.5 - 0.02, 4));
    const evs = Engine.step(g, { x: 5.0 }, 0.05);
    if (evs.some((e) => e.type === 'combo')) comboEvents += 1;
    mults.push(g.mult);
  }

  assert.equal(mults[8], 1, '9. püüdmisel x1');
  assert.equal(mults[9], 2, '10. püüdmisel x2');
  assert.equal(mults[19], 3, '20. püüdmisel x3');
  assert.equal(mults[29], 4, '30. püüdmisel x4');
  assert.equal(mults[34], 4, 'Üle x4 ei kasva');
  assert.equal(comboEvents, 3, '3 kordaja tõusu (x2, x3, x4)');
});

test('jää (6 s aeglasem kukkumine) ja magnet (5 s tõmbab häid asju)', () => {
  // Jää
  const g1 = Engine.createGame(40, 14);
  g1.spawnTimer = 999;
  g1.items.push(makeItem('ice', 5.0, g1.trayY - Engine.ITEM_H * 0.5 - 0.02, 4));
  const evIce = Engine.step(g1, { x: 5.0 }, 0.05);
  assert.ok(evIce.some((e) => e.type === 'power' && e.kind === 'ice'));
  assert.ok(g1.iceTimer > 5.9 && g1.iceTimer <= 6.0);

  const testItem = makeItem('mark', 2.0, 2.0, 4.0);
  g1.items.push(testItem);
  const yStart = testItem.y;
  Engine.step(g1, { x: 5.0 }, 1.0);
  const dyIce = testItem.y - yStart;
  assert.ok(dyIce < 3.0, 'Jää ajal peab asi kukkuma oluliselt aeglasemalt kui 4 ühikut/s');

  // 5+ sekundit veel -> jää saab läbi
  Engine.step(g1, { x: 5.0 }, 5.2);
  assert.equal(g1.iceTimer, 0);

  // Magnet
  const g2 = Engine.createGame(41, 14);
  g2.spawnTimer = 999;
  g2.items.push(makeItem('magnet', 5.0, g2.trayY - Engine.ITEM_H * 0.5 - 0.02, 4));
  const evMag = Engine.step(g2, { x: 5.0 }, 0.05);
  assert.ok(evMag.some((e) => e.type === 'power' && e.kind === 'magnet'));
  assert.ok(g2.magnetTimer > 4.9 && g2.magnetTimer <= 5.0);

  const farGood = makeItem('mark', 2.0, 2.0, 2.5);
  const farWrong = makeItem('wrong', 8.0, 2.0, 2.5);
  g2.items.push(farGood, farWrong);
  Engine.step(g2, { x: 5.0 }, 0.5);
  assert.ok(farGood.x > 3.5, 'Magnet peab tõmbama head asja kandiku poole');
  assert.equal(farWrong.x, 8.0, 'Magnet ei tohi tõmmata valet asja');
});

test('iga hea asi on kandiku maksimaalse kiirusega saavutatav', () => {
  for (let seed = 1; seed <= 25; seed += 1) {
    const g = Engine.createGame(seed * 97, 14);
    const seen = new Set();
    const goodLandings = [];

    while (!g.over) {
      Engine.step(g, null, 1 / 60);
      for (let i = 0; i < g.items.length; i += 1) {
        const it = g.items[i];
        if (seen.has(it.id)) continue;
        seen.add(it.id);
        if (it.kind !== 'wrong') {
          const rem = Math.max(0, g.trayY - (it.y + Engine.ITEM_H * 0.5));
          goodLandings.push({ x: it.x, t: g.time + rem / it.vy });
        }
      }
    }

    goodLandings.sort((a, b) => a.t - b.t);
    let prevX = Engine.WIDTH * 0.5;
    let prevT = 0;
    for (const gl of goodLandings) {
      const dt = Math.max(0, gl.t - prevT);
      const dist = Math.abs(gl.x - prevX);
      assert.ok(
        dist <= dt * Engine.MAX_SPEED + 0.05,
        `Seeme ${seed}: hea asi (${gl.x.toFixed(2)} @ ${gl.t.toFixed(2)}s) pole saavutatav eelmisest (${prevX.toFixed(2)} @ ${prevT.toFixed(2)}s)`
      );
      prevX = gl.x;
      prevT = gl.t;
    }
  }
});

test('sama seeme ja sisend annavad identse mängu', () => {
  function run(seed) {
    const g = Engine.createGame(seed, 14);
    const evCount = { catch: 0, miss: 0, wrong: 0, drop: 0, deliver: 0 };
    let stepN = 0;
    while (!g.over) {
      const dir = (Math.floor(stepN / 25) % 3) - 1;
      const evs = Engine.step(g, { dir }, 1 / 60);
      for (const e of evs) {
        if (evCount[e.type] != null) evCount[e.type] += 1;
      }
      stepN += 1;
    }
    return {
      score: Engine.calcScore(g),
      caught: g.caught,
      delivered: g.delivered,
      lives: g.lives,
      bestStack: g.bestStack,
      bestCombo: g.bestCombo,
      evCount
    };
  }

  const a = run('pyya-determinism-2026');
  const b = run('pyya-determinism-2026');
  assert.deepEqual(a, b);
});

test('erinev dt annab sama tulemuse', () => {
  function runWithDt(dt) {
    const g = Engine.createGame('pyya-dt-test', 14);
    // Konstantne sisend, mis ei sõltu kaadrisagedusest
    while (!g.over) {
      Engine.step(g, { x: 5.0 }, dt);
    }
    return {
      score: Engine.calcScore(g),
      caught: g.caught,
      lives: g.lives,
      ticks: g.ticks,
      time: g.time
    };
  }

  const r120 = runWithDt(1 / 120);
  const r60 = runWithDt(1 / 60);
  const r30 = runWithDt(1 / 30);
  const rBig = runWithDt(0.25);
  assert.deepEqual(r60, r120);
  assert.deepEqual(r30, r120);
  assert.deepEqual(rBig, r120);
});

// --- Kolm robotit (nõrk, keskmine, tugev), igaühega 100 mängu ---
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function playBot(profile, seed) {
  const g = Engine.createGame(seed, 14);
  const rand = makeRng(seed * 1337 + 17);
  const dt = 1 / 60;
  let aimX = g.trayX;
  let thinkTimer = 0;

  while (!g.over) {
    thinkTimer -= dt;
    if (thinkTimer <= 0) {
      thinkTimer = profile.reactSec;
      const surfY = g.trayY - g.stack.length * Engine.ITEM_H;

      // Kas läheme leti juurde üle andma?
      const wantDeliver = g.counter && g.stack.length >= profile.deliverAt;
      if (wantDeliver) {
        aimX = g.counter.side === 'left' ? 1.0 : 9.0;
      } else {
        // Otsi järgmine hea asi, mis jõuab kõige varem pinnani
        let best = null;
        let bestT = Infinity;
        for (let i = 0; i < g.items.length; i += 1) {
          const it = g.items[i];
          if (it.kind === 'wrong') continue;
          const rem = surfY - (it.y + Engine.ITEM_H * 0.5);
          if (rem < -0.1) continue;
          const t = rem / Math.max(0.5, it.vy);
          const priority = it.kind === 'gold' ? t * 0.85 : t;
          if (priority < bestT) {
            bestT = priority;
            best = it;
          }
        }
        if (best) {
          // Arvesta virna ülemise asja nihkega tugeval robotil
          const stackShift = g.stack.length > 0 ? (g.stack[g.stack.length - 1].x - g.trayX) : 0;
          const comp = profile.compensateStack ? stackShift : 0;
          const noise = (rand() - 0.5) * 2 * profile.aimNoise;
          aimX = best.x - comp + noise;
        }
      }

      // Valede vältimine
      for (let i = 0; i < g.items.length; i += 1) {
        const it = g.items[i];
        if (it.kind !== 'wrong') continue;
        const rem = surfY - (it.y + Engine.ITEM_H * 0.5);
        if (rem >= -0.05 && rem < profile.dodgeDist) {
          const topX = g.stack.length > 0 ? g.stack[g.stack.length - 1].x : g.trayX;
          if (Math.abs(it.x - topX) < 1.15 && rand() < profile.dodgeProb) {
            aimX = it.x < 5 ? it.x + 1.8 : it.x - 1.8;
          }
        }
      }
    }

    // Kiiruse piirang (nõrk liigub aeglasemalt / kohmakamalt, tugev sujuvalt et virna mitte ümber ajada)
    const maxStep = profile.speedCap * dt;
    const dx = aimX - g.trayX;
    const nextX = Math.abs(dx) <= maxStep ? aimX : g.trayX + Math.sign(dx) * maxStep;
    Engine.step(g, { x: nextX }, dt);
  }

  return Engine.calcScore(g);
}

function median(arr) {
  const s = arr.slice().sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}

const BOTS = [
  { name: 'Nõrk',     reactSec: 0.24, aimNoise: 0.72, speedCap: 5.5,  deliverAt: 99, dodgeDist: 1.4, dodgeProb: 0.35, compensateStack: false },
  { name: 'Keskmine', reactSec: 0.10, aimNoise: 0.24, speedCap: 7.2,  deliverAt: 6,  dodgeDist: 2.4, dodgeProb: 0.85, compensateStack: true },
  { name: 'Tugev',    reactSec: 0.03, aimNoise: 0.04, speedCap: 8.2,  deliverAt: 7,  dodgeDist: 3.0, dodgeProb: 1.00, compensateStack: true }
];

const GOALS = [
  { score: 250, pct: 10 },
  { score: 550, pct: 15 },
  { score: 900, pct: 20 }
];

console.log('\nRobotite simulatsioon (100 mängu igaüks):');
const results = {};
for (const bot of BOTS) {
  const scores = [];
  for (let i = 1; i <= 100; i += 1) {
    scores.push(playBot(bot, i * 101 + 7));
  }
  const med = median(scores);
  const min = Math.min(...scores);
  const max = Math.max(...scores);
  const g1Pct = scores.filter((s) => s >= GOALS[0].score).length;
  const g2Pct = scores.filter((s) => s >= GOALS[1].score).length;
  const g3Pct = scores.filter((s) => s >= GOALS[2].score).length;
  results[bot.name] = { med, min, max, g1Pct, g2Pct, g3Pct };
  console.log(
    `  ${bot.name.padEnd(9)} | mediaan: ${String(med).padStart(4)} | min: ${String(min).padStart(4)} | max: ${String(max).padStart(4)} | >=${GOALS[0].score}: ${String(g1Pct).padStart(3)}% | >=${GOALS[1].score}: ${String(g2Pct).padStart(3)}% | >=${GOALS[2].score}: ${String(g3Pct).padStart(3)}%`
  );
}

assert.ok(results['Nõrk'].g1Pct >= 50, 'Nõrk robot peab saama vähemalt pooltel kordadel esimese koodi');
assert.ok(results['Tugev'].g3Pct >= 50, 'Tugev robot peab saama vähemalt pooltel kordadel viimase koodi');

console.log(`\nKõik ${passed} testi läbisid.`);
