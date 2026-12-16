import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const dir = dirname(fileURLToPath(import.meta.url));
const sandbox = { Math, Array, Object, Number };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(readFileSync(join(dir, 'risk-engine.js'), 'utf8'), sandbox, { filename: 'risk-engine.js' });
const E = sandbox.AdModules.RiskEngine;

function seeded(seed) { let s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
// Kaartide järjekord kindlaks: ülesanne valib kaardi, mis on soovitud liiki
function find(g, kind) { return g.cards.findIndex(function (c, i) { return c === kind && !g.shown[i]; }); }

const same = (a, b) => assert.equal(JSON.stringify(a), JSON.stringify(b));
let passed = 0;
function test(name, fn) { fn(); passed += 1; console.log('  ok  ' + name); }
console.log('Võta või riski testid:');

test('pakk: 5 edasi ja 4 tagasi, kõik peidus, algus astmel 0', () => {
  const g = E.createGame({ rng: seeded(1) });
  assert.equal(g.cards.length, 9);
  same(E.counts(g), { up: 5, down: 4 });
  assert.equal(g.tier, 0);
  assert.ok(g.shown.every((s) => !s));
  assert.ok(Math.abs(E.odds(g) - 5 / 9) < 1e-9);
});

test('edasi kaart tõstab astet ja tõenäosus langeb', () => {
  const g = E.createGame({ rng: seeded(2) });
  const before = E.odds(g);
  assert.equal(E.draw(g, find(g, 'up')), 'up');
  assert.equal(g.tier, 1);
  assert.ok(E.odds(g) < before);
  same(E.counts(g), { up: 4, down: 4 });
});

test('tagasi kaart lõpetab mängu alumise auhinnaga', () => {
  const g = E.createGame({ rng: seeded(3) });
  E.draw(g, find(g, 'up'));
  E.draw(g, find(g, 'up'));
  assert.equal(g.tier, 2);
  assert.equal(E.draw(g, find(g, 'down')), 'down');
  assert.equal(g.over, true);
  same(E.finalOutcome(g), { tier: 0, how: 'fall', draws: 3, fell: true, top: false });
});

test('kolm edasi kaarti viivad ülaastmele ja mäng lõpeb ise', () => {
  const g = E.createGame({ rng: seeded(4) });
  for (let k = 0; k < 3; k += 1) E.draw(g, find(g, 'up'));
  assert.equal(g.over, true);
  same(E.finalOutcome(g), { tier: 3, how: 'top', draws: 3, fell: false, top: true });
});

test('võtmine jätab praeguse astme ja lõpetab mängu', () => {
  const g = E.createGame({ rng: seeded(5) });
  E.draw(g, find(g, 'up'));
  E.take(g);
  same(E.finalOutcome(g), { tier: 1, how: 'take', draws: 1, fell: false, top: false });
});

test('pärast lõppu ja lahtise kaardiga ei juhtu midagi', () => {
  const g = E.createGame({ rng: seeded(6) });
  const i = find(g, 'up');
  E.draw(g, i);
  assert.equal(E.draw(g, i), '');
  assert.equal(g.draws, 1);
  E.take(g);
  assert.equal(E.draw(g, find(g, 'up')), '');
  assert.equal(E.draw(g, -1), '');
  assert.equal(E.draw(g, 99), '');
  assert.equal(g.tier, 1);
});

test('edasi kaardid otsas: mäng lõpeb võtmisega', () => {
  const g = E.createGame({ rng: seeded(7), up: 2, down: 3, tiers: 5 });
  E.draw(g, find(g, 'up'));
  E.draw(g, find(g, 'up'));
  assert.equal(g.over, true);
  assert.equal(g.how, 'take');
  assert.equal(g.tier, 2);
});

test('segamine on õiglane: esimene kaart on edasi umbes 5/9 juhtudest', () => {
  let ups = 0;
  const n = 20000;
  const rng = seeded(11);
  for (let k = 0; k < n; k += 1) ups += E.createGame({ rng: rng }).cards[0] === 'up' ? 1 : 0;
  assert.ok(Math.abs(ups / n - 5 / 9) < 0.015, 'osakaal ' + (ups / n));
});

test('tulemuste jaotus: alati riskija 12% ülaaste, ettevaatlik (peatub astmel 2) 28%', () => {
  const rng = seeded(21);
  const n = 30000;
  const greedy = [0, 0, 0, 0], careful = [0, 0, 0, 0];
  for (let k = 0; k < n; k += 1) {
    const a = E.createGame({ rng: rng });
    while (!a.over) E.draw(a, a.shown.findIndex((s) => !s));
    greedy[a.tier] += 1;
    const b = E.createGame({ rng: rng });
    while (!b.over) { if (b.tier === 2) E.take(b); else E.draw(b, b.shown.findIndex((s) => !s)); }
    careful[b.tier] += 1;
  }
  assert.ok(Math.abs(greedy[3] / n - 0.119) < 0.012, 'alati riskija ülaaste ' + greedy[3] / n);
  assert.ok(Math.abs(careful[2] / n - 0.278) < 0.012, 'ettevaatlik astmel 2 ' + careful[2] / n);
  assert.equal(greedy[1] + greedy[2], 0);
});

console.log('Kõik ' + passed + ' testi läbisid.');
