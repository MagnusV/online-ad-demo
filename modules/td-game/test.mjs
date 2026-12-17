import fs from 'fs';
import path from 'path';
import vm from 'vm';
import assert from 'assert';
import { fileURLToPath } from 'url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const read = function (n) { return fs.readFileSync(path.join(dir, n), 'utf8'); };
const sources = { 'td-engine.js': read('td-engine.js'), 'td-game.js': read('td-game.js'), 'td-game.css': read('td-game.css') };
const sb = { AdModules: {} };
sb.window = sb;
sb.globalThis = sb;
vm.createContext(sb);
vm.runInContext(sources['td-engine.js'], sb, { filename: 'td-engine.js' });
vm.runInContext(sources['td-game.js'], sb, { filename: 'td-game.js' });
const E = sb.AdModules.TdEngine;
const G = sb.AdModules.TdGame;

function shape(o) {
  assert.strictEqual(o.module, 'td-game');
  assert.strictEqual(typeof o.score, 'number');
  assert.ok(o.code && o.code.trim().length > 0, 'iga tulemus vajab koodi');
  assert.strictEqual(o.rewardCode, o.code);
  assert.strictEqual(typeof o.solved, 'boolean');
  assert.strictEqual(typeof o.completed, 'boolean');
  assert.ok(o.label && o.prize && typeof o.note === 'string');
}

/* 1. Laadimine */
assert.ok(E && G && Object.isFrozen(E) && Object.isFrozen(G));
assert.strictEqual(typeof G.mount, 'function');
Object.keys(sources).forEach(function (k) { assert.strictEqual(sources[k].indexOf('\u2014'), -1, k + ' ei tohi sisaldada mõttekriipsu'); });
assert.ok(sources['td-game.css'].indexOf('.td-root') !== -1 && sources['td-game.css'].indexOf('@container') !== -1);
console.log('[KORRAS] Laadimine ja leping');

/* 2. Determinism */
function script(g, seedTag) {
  const rng = E.mulberry32(seedTag);
  const spots = g.level.buildSpots;
  for (let i = 0; i < 400 && !g.completed; i += 1) {
    if (rng() < 0.2) { const s = spots[Math.floor(rng() * spots.length)]; g = E.build(g, s.x, s.y, g.level.towerTypes[Math.floor(rng() * 3)].id); }
    if (g.challenge.enabled && g.challenge.current && rng() < 0.3) { g = E.answerChallenge(g, g.challenge.current.correctIndex); }
    if (!g.waveActive) { g = E.startWave(g); }
    g = E.step(g, 10);
  }
  return g;
}
const d1 = script(E.createGame({ seed: 'abc' }), 'x');
const d2 = script(E.createGame({ seed: 'abc' }), 'x');
assert.deepStrictEqual(JSON.parse(JSON.stringify(d1)), JSON.parse(JSON.stringify(d2)), 'sama seeme ja tegevused annavad sama oleku');
assert.notDeepStrictEqual(E.createGame({ seed: 'a' }).challenge.current, E.createGame({ seed: 'b' }).challenge.current);
console.log('[KORRAS] Determinism');

/* 3. Reeglid */
let g = E.createGame({ seed: 1, challenge: { enabled: false } });
const sp = g.level.buildSpots[0];
assert.strictEqual(E.canBuild(g, 0, 0, 'rapid').ok, false, 'rajale ei saa ehitada');
assert.strictEqual(E.canBuild(g, sp.x, sp.y, 'xxx').ok, false);
const g1 = E.build(g, sp.x, sp.y, 'rapid');
assert.strictEqual(g1.towers.length, 1);
assert.strictEqual(g1.coins, g.coins - 50);
assert.strictEqual(E.build(g1, sp.x, sp.y, 'rapid'), g1, 'hõivatud koht tagastab sama oleku');
let poor = Object.assign({}, g, { coins: 10 });
assert.strictEqual(E.canBuild(poor, sp.x, sp.y, 'rapid').reason, 'not_enough_coins');
let rich = E.build(Object.assign({}, g1, { coins: 999 }), g.level.buildSpots[1].x, g.level.buildSpots[1].y, 'heavy');
const tid = rich.towers[0].id;
const up1 = E.upgrade(rich, tid);
assert.strictEqual(up1.towers[0].level, 2);
const up2 = E.upgrade(up1, tid);
assert.strictEqual(up2.towers[0].level, 3);
assert.strictEqual(E.canUpgrade(up2, tid).reason, 'max_level');
const sold = E.sell(up2, tid);
assert.strictEqual(sold.towers.length, 1);
assert.ok(sold.coins > up2.coins);
let w = E.startWave(E.createGame({ seed: 2, challenge: { enabled: false } }));
assert.strictEqual(w.waveActive, true);
let lost = w;
for (let i = 0; i < 40000 && !lost.completed; i += 1) { if (!lost.waveActive) { lost = E.startWave(lost); } lost = E.step(lost, 1); }
assert.strictEqual(lost.completed, true);
assert.strictEqual(lost.lost, true, 'ilma tornideta kaotab');
assert.strictEqual(lost.lives, 0);
shape(E.getOutcome(lost));
const fw = E.forceWin(E.createGame({ seed: 3 }));
assert.strictEqual(E.getOutcome(fw).code, 'PEAAUHIND');
console.log('[KORRAS] Mängureeglid');

/* 4. Auhinnapiirid */
const exp = { 0: 'TD5', 3: 'TD5', 4: 'TD10', 6: 'TD10', 7: 'TD15', 9: 'TD15', 10: 'PEAAUHIND' };
Object.keys(exp).forEach(function (n) {
  const o = E.getOutcome({ wavesCleared: Number(n), wavesTotal: 10, lives: 5, solved: Number(n) === 10, completed: true, seed: 'x', prizes: E.DEFAULT_PRIZES });
  shape(o);
  assert.strictEqual(o.code, exp[n], n + ' lainet');
});
[undefined, null, [], [{}], [{ min: -1, label: 'a', prize: 'b' }], 'xx'].forEach(function (bad) {
  shape(E.getOutcome({ wavesCleared: 5, wavesTotal: 10, lives: 3, completed: true, prizes: bad }, bad));
});
console.log('[KORRAS] Auhinnapiirid');

/* 5. Ülesandekiht */
const rng = E.mulberry32('ul');
for (let wave = 1; wave <= 10; wave += 1) {
  for (let i = 0; i < 200; i += 1) {
    const q = E.DEFAULT_CHALLENGE.next(rng, { wave: wave, wavesTotal: 10 });
    assert.strictEqual(q.choices.length, 4);
    assert.strictEqual(new Set(q.choices).size, 4, 'valikud peavad olema erinevad');
    assert.ok(q.correctIndex >= 0 && q.correctIndex < 4);
    const m = q.prompt.match(/^(\d+) ([+\-*]) (\d+) = \?$/);
    if (m) {
      const a = Number(m[1]); const b = Number(m[3]);
      const v = m[2] === '+' ? a + b : (m[2] === '-' ? a - b : a * b);
      assert.strictEqual(Number(q.choices[q.correctIndex]), v, q.prompt);
    }
    assert.ok(q.reward > 0);
  }
}
const off = E.createGame({ seed: 5, challenge: { enabled: false } });
assert.strictEqual(off.challenge.enabled, false);
assert.strictEqual(off.challenge.current, null);
const custom = E.createGame({ seed: 5, challenge: { id: 'viktoriin', next: function () { return { prompt: 'Kes?', choices: ['A', 'B'], correctIndex: 1, reward: 7 }; } } });
assert.strictEqual(custom.challenge.current.prompt, 'Kes?');
const ans = E.answerChallenge(custom, 1);
assert.strictEqual(ans.coins, custom.coins + 7);
const wrong = E.answerChallenge(custom, 0);
assert.strictEqual(wrong.coins, custom.coins);
assert.strictEqual(wrong.challenge.current, null);
console.log('[KORRAS] Ülesandekiht (math, väljas, oma)');

/* 6. Mitu taset */
const lv2 = JSON.parse(JSON.stringify(E.DEFAULT_LEVELS[0]));
lv2.id = 'teine'; lv2.startCoins = 200; lv2.path = [{ x: 0, y: 6 }, { x: 11, y: 6 }];
const multi = E.createGame({ seed: 1, levels: [E.DEFAULT_LEVELS[0], lv2], levelIndex: 1 });
assert.strictEqual(multi.level.id, 'teine');
assert.strictEqual(multi.coins, 200);
assert.strictEqual(E.changeLevel(multi, 0).level.id, E.DEFAULT_LEVELS[0].id);
console.log('[KORRAS] Mitu taset');

/* 7. Robotid */
function cover(level, spot) { let c = 0; for (let i = 0; i < level.path.length - 1; i += 1) { const a = level.path[i]; const b = level.path[i + 1]; for (let k = 0; k <= 20; k += 1) { const x = a.x + (b.x - a.x) * k / 20; const y = a.y + (b.y - a.y) * k / 20; if ((x - spot.x) * (x - spot.x) + (y - spot.y) * (y - spot.y) <= 6.25) { c += 1; } } } return c; }
function play(seed, bot) {
  let gm = E.createGame({ seed: seed, challenge: bot.chal ? undefined : { enabled: false } });
  const r = E.mulberry32('bot' + seed);
  const spots = gm.level.buildSpots.slice().sort(function (a, b) { return cover(gm.level, b) - cover(gm.level, a); });
  let guard = 0;
  while (!gm.completed && guard < 20000) {
    guard += 1;
    if (gm.challenge.enabled && gm.challenge.current && r() < bot.ask) {
      const cur = gm.challenge.current;
      gm = E.answerChallenge(gm, r() < bot.acc ? cur.correctIndex : (cur.correctIndex + 1) % cur.choices.length);
    }
    if (bot.kind === 'random') {
      if (r() < 0.3) { const s = gm.level.buildSpots[Math.floor(r() * gm.level.buildSpots.length)]; gm = E.build(gm, s.x, s.y, gm.level.towerTypes[Math.floor(r() * 3)].id); }
    } else {
      for (let i = 0; i < spots.length; i += 1) {
        const s = spots[i];
        if (gm.towers.some(function (t) { return t.x === s.x && t.y === s.y; })) { continue; }
        const want = gm.towers.length % 3 === 2 ? 'frost' : (gm.towers.length % 2 ? 'heavy' : 'rapid');
        if (E.canBuild(gm, s.x, s.y, want).ok) { gm = E.build(gm, s.x, s.y, want); }
        break;
      }
      gm.towers.forEach(function (t) { if (E.canUpgrade(gm, t.id).ok) { gm = E.upgrade(gm, t.id); } });
    }
    if (!gm.waveActive) { gm = E.startWave(gm); }
    gm = E.step(gm, 20);
  }
  assert.ok(gm.completed, 'robot peab mängu lõpetama');
  return gm;
}
const N = 40;
const bots = [
  { name: 'Juhuslik ehitaja, ülesanded 25%', kind: 'random', chal: true, ask: 0.2, acc: 0.25 },
  { name: 'Mõistlik ehitaja, ülesanded 70%', kind: 'smart', chal: true, ask: 0.15, acc: 0.7 },
  { name: 'Mõistlik ehitaja, ülesanded 100%', kind: 'smart', chal: true, ask: 0.4, acc: 1 },
  { name: 'Mõistlik ehitaja, ülesanded väljas', kind: 'smart', chal: false, ask: 0, acc: 0 }
];
const rep = {};
console.log('\n=== Robotite tulemused (' + N + ' mängu) ===');
bots.forEach(function (b) {
  const counts = {}; const waves = [];
  for (let i = 1; i <= N; i += 1) { const o = E.getOutcome(play(i, b)); shape(o); counts[o.code] = (counts[o.code] || 0) + 1; waves.push(o.waves); }
  waves.sort(function (a, c) { return a - c; });
  rep[b.name] = { counts: counts, median: waves[N >> 1] };
  console.log(b.name + ': lainete mediaan ' + waves[N >> 1] + ', koodid ' + JSON.stringify(counts));
});
const rnd = rep[bots[0].name]; const smart70 = rep[bots[1].name]; const smart100 = rep[bots[2].name];
assert.ok((rnd.counts.TD5 || 0) >= N * 0.7, 'juhuslik peab enamasti saama TD5');
assert.ok((smart70.counts.PEAAUHIND || 0) <= N * 0.8, 'mõistlik 70% ei tohi peaaegu alati võita');
assert.ok((smart100.counts.PEAAUHIND || 0) >= N * 0.8, 'täpne ja mõistlik mängija peab jõudma peaauhinnani');
assert.ok(smart100.median >= smart70.median && smart70.median >= rnd.median, 'robotite järjekord peab klappima');
console.log('\nKõik testid läbisid edukalt.');
