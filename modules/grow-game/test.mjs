import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const dir = dirname(fileURLToPath(import.meta.url));
const sandbox = { Date, Math, Array, Object, Number, String, Set, Map };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

vm.runInContext(readFileSync(join(dir, 'grow-engine.js'), 'utf8'), sandbox, { filename: 'grow-engine.js' });

const Engine = sandbox.AdModules.GrowEngine;

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log('  ok  ' + name);
}

console.log('Kasva mootori testid:');

test('algseis: 8 palli, piirid 45..100, kiirus kasvab iga palliga', () => {
  const g = Engine.createGame(42);
  assert.equal(g.balls.length, 8);
  assert.equal(g.ballIndex, 0);
  assert.equal(g.over, false);
  for (let i = 0; i < 8; i += 1) {
    const b = g.balls[i];
    assert.ok(b.limit >= 45 && b.limit <= 100);
    if (i < 2) assert.equal(b.kind, 'normal', 'Esimesed 2 palli peavad olema tavalised');
    if (b.kind === 'tugev') assert.ok(b.limit >= 85, 'Tugeva palli piir >= 85');
  }
  // Kontrolli, et tavaliste pallide baaskiirus tõuseb
  const normalRates = g.balls.filter((b) => b.kind === 'normal').map((b) => b.rate);
  for (let i = 1; i < normalRates.length; i += 1) {
    assert.ok(normalRates[i] > normalRates[i - 1], 'Kiirus peab tõusma');
  }
});

test('liiga väike pall (< 15) ei lähe arvesse ja jätkab samast kohast', () => {
  const g = Engine.createGame(10);
  g.balls[0].limit = 80;
  g.balls[0].rate = 30;
  // Hoia 0.3 s -> suurus = 9 (< 15)
  Engine.step(g, { hold: true }, 0.3);
  const sizeBefore = g.size;
  assert.ok(sizeBefore > 8 && sizeBefore < 15);
  const evs = Engine.step(g, { hold: false }, Engine.DT);
  assert.ok(evs.some((e) => e.type === 'tooSmall'));
  assert.equal(g.ballIndex, 0, 'Pall ei tohi vahetuda');
  assert.equal(g.score, 0);
  assert.equal(g.size, sizeBefore, 'Suurus peab jääma samaks');

  // Jätka hoidmist samast kohast üle 15
  Engine.step(g, { hold: true }, 0.4); // +12 -> ~21
  assert.ok(g.size > 20);
  const ev2 = Engine.step(g, { hold: false }, Engine.DT);
  assert.ok(ev2.some((e) => e.type === 'bank'));
  assert.equal(g.ballIndex, 1);
});

test('punktid = suurus^2 / 20 ja täpne (> 0.9) annab x2', () => {
  // Tavaline (pinge 0.5 -> pole täpne)
  const g1 = Engine.createGame(11);
  g1.balls[0].kind = 'normal';
  g1.balls[0].limit = 80;
  g1.balls[0].rate = 40;
  Engine.step(g1, { hold: true }, 1.0); // size = 40, tension = 0.5
  const ev1 = Engine.step(g1, { hold: false }, Engine.DT);
  const bank1 = ev1.find((e) => e.type === 'bank');
  assert.ok(bank1);
  assert.equal(bank1.exact, false);
  assert.equal(bank1.points, Math.round((40 * 40) / 20)); // 80

  // Täpne (pinge > 0.9 -> x2)
  const g2 = Engine.createGame(12);
  g2.balls[0].kind = 'normal';
  g2.balls[0].limit = 80;
  g2.balls[0].rate = 40;
  while (g2.tension < 0.94 && !g2.over) {
    Engine.step(g2, { hold: true }, Engine.DT);
  }
  const sizeAt94 = g2.size;
  const ev2 = Engine.step(g2, { hold: false }, Engine.DT);
  const bank2 = ev2.find((e) => e.type === 'bank');
  assert.ok(bank2);
  assert.equal(bank2.exact, true);
  assert.equal(g2.exact, 1);
  assert.equal(bank2.points, Math.round((sizeAt94 * sizeAt94) / 20) * 2);
});

test('pinge tõus 0.9..1.0 kestab 1. pallil ~260 ms ja 8. pallil ~120 ms', () => {
  function measureTopDur(ballIdx) {
    const g = Engine.createGame(500);
    g.ballIndex = ballIdx;
    g.balls[ballIdx].kind = 'normal';
    g.balls[ballIdx].limit = 80;
    let t90 = -1;
    while (g.ballIndex === ballIdx && !g.over) {
      if (t90 < 0 && g.tension >= 0.9) t90 = g.time;
      Engine.step(g, { hold: true }, Engine.DT);
    }
    return g.time - t90;
  }
  const d1 = measureTopDur(0);
  const d8 = measureTopDur(7);
  assert.ok(d1 >= 0.23 && d1 <= 0.29, `1. palli 0.9..1.0 kestus ${Math.round(d1 * 1000)} ms pole ~260 ms`);
  assert.ok(d8 >= 0.10 && d8 <= 0.145, `8. palli 0.9..1.0 kestus ${Math.round(d8 * 1000)} ms pole ~120 ms`);
  assert.ok(d1 > d8 * 1.8, '8. pall peab lõpus oluliselt kiirem olema kui 1. pall');
});

test('kordaja x1, x1.5, x2, x2.5, x3 ja lõhkemine viib tagasi x1 peale', () => {
  const g = Engine.createGame(13);
  for (let i = 0; i < 8; i += 1) {
    g.balls[i].kind = 'normal';
    g.balls[i].limit = 80;
    g.balls[i].rate = 40;
  }

  const mults = [];
  // 6 järjestikust õnnestumist
  for (let i = 0; i < 6; i += 1) {
    Engine.step(g, { hold: true }, 1.0); // size = 40 (80 baaspunkti)
    const evs = Engine.step(g, { hold: false }, Engine.DT);
    const b = evs.find((e) => e.type === 'bank');
    mults.push(b.mult);
  }
  assert.deepEqual(mults, [1, 1.5, 2, 2.5, 3, 3]);
  assert.equal(g.bestStreak, 6);

  // 7. pall lõhkeb -> kordaja tagasi x1 ja 10% kogutud punktidest kaob
  const scoreBeforeBurst = g.score;
  const expectedPenalty = Math.round(scoreBeforeBurst * 0.10);
  const burstEvs = Engine.step(g, { hold: true }, 2.5);
  assert.ok(burstEvs.some((e) => e.type === 'burst'));
  assert.equal(g.popped, 1);
  assert.equal(g.score, scoreBeforeBurst - expectedPenalty, 'Lõhkenud pall võtab 10% kogutud punktidest');
  assert.equal(g.mult, 1);
  assert.equal(g.streak, 0);

  // Vabasta nupp pärast lõhkemist, siis 8. pall annab x1
  Engine.step(g, { hold: false }, Engine.DT);
  Engine.step(g, { hold: true }, 1.0);
  const lastEvs = Engine.step(g, { hold: false }, Engine.DT);
  const lastBank = lastEvs.find((e) => e.type === 'bank');
  assert.equal(lastBank.mult, 1);
  assert.equal(g.over, true);
  assert.ok(lastEvs.some((e) => e.type === 'over'));
});

test('eripallid: kuni 2 mängus alates 3. pallist, kuld (x3, kiirem) ja tugev (piir >= 85)', () => {
  let sawKuld = false;
  let sawTugev = false;
  for (let s = 1; s <= 200; s += 1) {
    const g = Engine.createGame(s * 73 + 5);
    assert.equal(g.balls[0].kind, 'normal');
    assert.equal(g.balls[1].kind, 'normal');
    let specials = 0;
    for (let i = 2; i < 8; i += 1) {
      const b = g.balls[i];
      if (b.kind !== 'normal') {
        specials += 1;
        if (b.kind === 'kuld') {
          sawKuld = true;
          const expectedNormalRate = 24 + i * 3.2;
          assert.ok(b.rate > expectedNormalRate * 1.2, 'Kuld peab kasvama kiiremini');
        } else if (b.kind === 'tugev') {
          sawTugev = true;
          assert.ok(b.limit >= 85, 'Tugeva palli piir peab olema vähemalt 85');
        } else {
          assert.fail('Tundmatu eripall: ' + b.kind);
        }
      }
    }
    assert.ok(specials <= 2, 'Kuni 2 eripalli mängus');
  }
  assert.ok(sawKuld, 'Kuld-pall peab esinema');
  assert.ok(sawTugev, 'Tugev-pall peab esinema');

  // Kuld annab 3x punktid
  const gk = Engine.createGame(99);
  gk.balls[0].kind = 'kuld';
  gk.balls[0].limit = 80;
  gk.balls[0].rate = 40;
  Engine.step(gk, { hold: true }, 1.0); // size 40 -> base 80 -> kuld 240
  const evk = Engine.step(gk, { hold: false }, Engine.DT);
  assert.equal(evk.find((e) => e.type === 'bank').points, 240);
});

test('pointercancel ei pane palli kirja ega lõhu seda', () => {
  const g = Engine.createGame(21);
  g.balls[0].limit = 80;
  g.balls[0].rate = 40;
  Engine.step(g, { hold: true }, 1.0); // size = 40
  const sizeAtCancel = g.size;
  const evs = Engine.step(g, { hold: false, cancel: true }, Engine.DT);
  assert.equal(evs.length, 0);
  assert.equal(g.ballIndex, 0);
  assert.equal(g.popped, 0);
  assert.equal(g.score, 0);
  assert.equal(g.size, sizeAtCancel);
});

test('sama seeme annab identse mängu', () => {
  function run(seed) {
    const g = Engine.createGame(seed);
    while (!g.over) {
      if (g.needRelease) {
        Engine.step(g, { hold: false }, 1 / 60);
      } else if (g.tension < 0.78) {
        Engine.step(g, { hold: true }, 1 / 60);
      } else {
        Engine.step(g, { hold: false }, 1 / 60);
      }
    }
    return { score: Engine.calcScore(g), popped: g.popped, exact: g.exact, bestStreak: g.bestStreak, results: g.results };
  }
  assert.deepEqual(run('kasva-seeme-2026'), run('kasva-seeme-2026'));
});

test('erinev dt annab sama tulemuse', () => {
  function runWithDt(dt) {
    const g = Engine.createGame('kasva-dt-test');
    const holdSteps = Math.round(1.0 / dt);
    const relSteps = Math.round(0.2 / dt);
    let guard = 0;
    while (!g.over && guard < 100) {
      guard += 1;
      for (let i = 0; i < holdSteps && !g.over; i += 1) {
        Engine.step(g, { hold: true }, dt);
      }
      for (let i = 0; i < relSteps && !g.over; i += 1) {
        Engine.step(g, { hold: false }, dt);
      }
    }
    return { score: Engine.calcScore(g), popped: g.popped, exact: g.exact, ticks: g.ticks };
  }

  const r120 = runWithDt(1 / 120);
  const r60 = runWithDt(1 / 60);
  const r30 = runWithDt(1 / 30);
  const rBig = runWithDt(0.2);
  assert.deepEqual(r60, r120);
  assert.deepEqual(r30, r120);
  assert.deepEqual(rBig, r120);
});

// --- Neli robotit, igaüks 500 mängu ---
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function measureBallTimeToTension(ball, targetTension) {
  const probe = Engine.createGame(1);
  probe.balls[0] = Object.assign({}, ball);
  probe.ballIndex = 0;
  while (probe.ballIndex === 0 && !probe.over && probe.tension < targetTension) {
    Engine.step(probe, { hold: true }, Engine.DT);
  }
  return probe.time;
}

function playBot(targetTension, jitterSec, seed) {
  const g = Engine.createGame(seed);
  const rand = makeRng(seed * 2654435761 + 19);
  const dt = 1 / 120;
  let ballTargetTime = -1;
  let ballHeldTime = 0;

  while (!g.over) {
    if (g.needRelease) {
      ballTargetTime = -1;
      ballHeldTime = 0;
      Engine.step(g, { hold: false }, dt);
      continue;
    }

    const ball = g.balls[g.ballIndex];
    if (ballTargetTime < 0 && ball) {
      const idealTime = measureBallTimeToTension(ball, targetTension);
      // Normaaljaotusega reaktsioonihajuvus (Box-Muller), standardhälve = jitterSec
      let offset = 0;
      if (jitterSec > 0) {
        const u1 = Math.max(1e-7, rand());
        const u2 = rand();
        const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
        offset = z * jitterSec;
      }
      ballTargetTime = Math.max(0.05, idealTime + offset);
      ballHeldTime = 0;
    }

    if (ballHeldTime >= ballTargetTime) {
      ballTargetTime = -1;
      ballHeldTime = 0;
      Engine.step(g, { hold: false }, dt);
    } else {
      ballHeldTime += dt;
      const evs = Engine.step(g, { hold: true }, dt);
      if (evs.some((e) => e.type === 'burst')) {
        ballTargetTime = -1;
        ballHeldTime = 0;
      }
    }
  }

  return { score: Engine.calcScore(g), popped: g.popped, exact: g.exact };
}

function median(arr) {
  const s = arr.slice().sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}

const RUNS = 500;
const BOTS = [
  { id: 'ettevaatlik', name: 'Ettevaatlik (0.60)', tension: 0.60, jitter: 0 },
  { id: 'hea',         name: 'Hea (0.85)',         tension: 0.85, jitter: 0 },
  { id: 'osav',        name: 'Osav (0.93 ±25ms)',  tension: 0.93, jitter: 0.025 },
  { id: 'ahne',        name: 'Ahne (0.97 ±60ms)',  tension: 0.97, jitter: 0.060 }
];

console.log(`\nRobotite simulatsioon (${RUNS} mängu igaüks):`);
const stats = {};
for (const bot of BOTS) {
  const scores = [];
  let totalPopped = 0;
  let totalExact = 0;
  for (let i = 1; i <= RUNS; i += 1) {
    const r = playBot(bot.tension, bot.jitter, i * 1009 + 37);
    scores.push(r.score);
    totalPopped += r.popped;
    totalExact += r.exact;
  }
  const med = median(scores);
  const min = Math.min(...scores);
  const max = Math.max(...scores);
  const avgPopped = totalPopped / RUNS;
  const avgExact = totalExact / RUNS;
  stats[bot.id] = { med, min, max, avgPopped, avgExact };
  console.log(
    `  ${bot.name.padEnd(20)} | mediaan: ${String(med).padStart(5)} | min: ${String(min).padStart(5)} | max: ${String(max).padStart(5)} | lõhkes/mäng: ${avgPopped.toFixed(2)} | täpseid/mäng: ${avgExact.toFixed(2)}`
  );
}

const heaVsEtte = stats.hea.med / stats.ettevaatlik.med;
const ahneVsHea = stats.ahne.med / stats.hea.med;
console.log(`  Suhe Hea / Ettevaatlik: ${heaVsEtte.toFixed(2)}x`);
console.log(`  Suhe Ahne / Hea:        ${ahneVsHea.toFixed(2)}x`);

assert.ok(heaVsEtte >= 1.5, `Hea/Ettevaatlik peab olema >= 1.5x (oli ${heaVsEtte.toFixed(2)}x)`);
assert.ok(stats.ahne.avgPopped >= 2 && stats.ahne.avgPopped <= 3, `Ahne peab lõhkuma 2..3 palli mängus (oli ${stats.ahne.avgPopped.toFixed(2)})`);
assert.ok(ahneVsHea >= 1.1 && ahneVsHea <= 1.4, `Ahne/Hea mediaan peab olema 1.1..1.4x (oli ${ahneVsHea.toFixed(2)}x)`);
assert.ok(
  stats.osav.med > stats.ettevaatlik.med && stats.osav.med > stats.hea.med && stats.osav.med > stats.ahne.med,
  `Osav (${stats.osav.med}) peab olema kõigist suurim`
);

console.log(`\nKõik ${passed} testi läbisid.`);
