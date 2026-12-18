import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const dir = dirname(fileURLToPath(import.meta.url));
const sandbox = { Math, Array, Object, Number, String, Set, Map };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(readFileSync(join(dir, 'book-engine.js'), 'utf8'), sandbox, { filename: 'book-engine.js' });

const E = sandbox.AdModules.BookEngine;
// vm-kontekstis tehtud objektidel on teine prototüüp, seepärast võrdleme JSON-i kaudu.
const deq = (a, b) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b);

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log('  ok  ' + name);
}

function started(opts) {
  const s = E.create(opts || { seed: 7 });
  E.start(s);
  return s;
}

function symOnSpread(s, spread) {
  return s.symbols.find((x) => !x.found && E.spreadOf(x.pageIdx) === spread);
}

console.log('3D-raamatu mootori testid:');

test('mootor ei kasuta Date.now-i, Math.random-it ega DOM-i', () => {
  const src = readFileSync(join(dir, 'book-engine.js'), 'utf8');
  assert.ok(!/Date\.now|new Date|Math\.random|document\.|window\.[a-z]|THREE/.test(src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/typeof window !== 'undefined' \? window : globalThis/, '')));
});

test('paigutus: kuus eset, eri lehed, ainult peitepildilehed, piirides u ja v', () => {
  for (let seed = 1; seed <= 200; seed += 1) {
    const sy = E.layout(seed);
    assert.equal(sy.length, 6);
    deq(sy.map((x) => x.id), ['coin', 'key', 'contract', 'brooch', 'stencil', 'fern']);
    assert.equal(new Set(sy.map((x) => x.pageIdx)).size, 6);
    sy.forEach((x) => {
      assert.ok(E.SCENE_PAGES.includes(x.pageIdx));
      assert.ok(x.u >= 0.2 && x.u <= 0.8, 'u ' + x.u);
      assert.ok(x.v >= 0.3 && x.v <= 0.74, 'v ' + x.v);
      assert.equal(x.found, false);
    });
  }
});

test('sama seeme annab sama paigutuse, erinev seeme enamasti erineva', () => {
  const a = JSON.stringify(E.layout(12345));
  assert.equal(a, JSON.stringify(E.layout(12345)));
  assert.equal(JSON.stringify(E.create({ seed: 12345 }).symbols), a);
  assert.equal(E.layout('abc').length, 6);
  assert.equal(JSON.stringify(E.layout('abc')), JSON.stringify(E.layout('abc')));
  const distinct = new Set();
  for (let seed = 1; seed <= 20; seed += 1) distinct.add(JSON.stringify(E.layout(seed)));
  assert.ok(distinct.size > 15);
});

test('leidmine: +250 punkti, loendur kasvab, ainult mängu ajal', () => {
  const idle = E.create({ seed: 3 });
  assert.equal(E.collect(idle, 'coin').ok, false, 'enne algust ei leia');
  const s = started({ seed: 3 });
  const r = E.collect(s, 'coin');
  assert.equal(r.ok, true);
  assert.equal(r.delta, 250);
  assert.equal(r.timeBonus, 0);
  assert.equal(s.score, 250);
  assert.equal(s.foundCount, 1);
  assert.equal(E.collect(s, 'olematu').ok, false);
});

test('topeltleidmine ei anna punkte', () => {
  const s = started({ seed: 3 });
  E.collect(s, 'key');
  const again = E.collect(s, 'key');
  assert.equal(again.ok, false);
  assert.equal(again.delta, 0);
  assert.equal(s.score, 250);
  assert.equal(s.foundCount, 1);
});

test('ajapeale jahis annab leid +10 s ja tõstab ribapikkust', () => {
  const s = started({ seed: 3, mode: 'timed' });
  E.tick(s, 5);
  assert.equal(s.timeLeft, 70);
  const r = E.collect(s, 'coin');
  assert.equal(r.timeBonus, 10);
  assert.equal(s.timeLeft, 80);
  assert.equal(s.maxTimeForBar, 80);
  E.tick(s, 20);
  E.collect(s, 'key');
  assert.equal(s.timeLeft, 70);
  assert.equal(s.maxTimeForBar, 80);
});

test('vihje järjekord: lähim lehepaar, võrdsetest esimene, suund here/next/prev', () => {
  const s = started({ seed: 9 });
  s.symbols[0].pageIdx = 1; s.symbols[0].found = false;   // spread 0
  s.symbols[1].pageIdx = 5; s.symbols[1].found = false;   // spread 2
  s.symbols[2].pageIdx = 9; s.symbols[2].found = false;   // spread 4
  s.symbols[3].pageIdx = 13; s.symbols[3].found = false;  // spread 6
  s.symbols[4].pageIdx = 17; s.symbols[4].found = false;  // spread 8
  s.symbols[5].pageIdx = 21; s.symbols[5].found = false;  // spread 10
  let h = E.hint(s, 0);
  deq([h.dir, h.symbolId, h.pageIdx], ['here', 'coin', 1]);
  h = E.hint(s, 3); // spread 2 ja 4 on mõlemad kaugusel 1: esimene on 'key'
  deq([h.dir, h.symbolId, h.spread], ['prev', 'key', 2]);
  h = E.hint(s, 1); // spread 0 ja 2 mõlemad kaugusel 1: esimene on 'coin'
  deq([h.dir, h.symbolId], ['prev', 'coin']);
  h = E.hint(s, 11);
  deq([h.dir, h.symbolId, h.spread], ['prev', 'fern', 10]);
  E.collect(s, 'coin');
  h = E.hint(s, 0);
  deq([h.dir, h.symbolId, h.spread], ['next', 'key', 2]);
  assert.equal(E.hint(E.create({ seed: 1 }), 0), null, 'enne algust vihjet ei ole');
});

test('vihje: kõik leitud', () => {
  const s = started({ seed: 4 });
  E.SYMBOL_IDS.forEach((id) => E.collect(s, id));
  assert.equal(E.hint(s, 5).dir, 'all-found');
});

test('lõpp kuue leiuga: boonus 200 rahulikus režiimis, tulemus 20', () => {
  const s = started({ seed: 5 });
  E.SYMBOL_IDS.forEach((id) => E.collect(s, id));
  assert.equal(s.foundCount, 6);
  const r = E.finish(s, 'win');
  deq(r, { finished: true, bonus: 200 });
  assert.equal(s.phase, 'win');
  const res = E.getResult(s);
  assert.equal(res.score, 1700);
  assert.equal(res.foundCount, 6);
  assert.equal(res.completed, true);
  assert.equal(res.rewardCode, 'NOVEMBER20');
  assert.equal(res.totalSymbols, 6);
  assert.equal(res.module, 'book-3d');
  deq(E.finish(s, 'win'), { finished: false, bonus: 0 }, 'teist korda ei lõpe');
  assert.equal(s.score, 1700);
});

test('lõpp ajapeale jahis: boonus max(100, aeg*10), ei lõpe kaks korda', () => {
  const s = started({ seed: 5, mode: 'timed' });
  E.tick(s, 10);
  E.SYMBOL_IDS.forEach((id) => E.collect(s, id));
  assert.equal(s.timeLeft, 125);
  assert.equal(E.finish(s, 'win').bonus, 1250);
  const late = started({ seed: 5, mode: 'timed' });
  E.tick(late, 74.99);
  assert.equal(E.finish(late, 'win').bonus, 100);
});

test('aegumine ajapeale jahis: timeout, ilma boonuseta, aeg ei lähe alla nulli', () => {
  const s = started({ seed: 6, mode: 'timed' });
  E.collect(s, 'coin');
  assert.equal(E.tick(s, 60).timedOut, false);
  assert.equal(s.phase, 'playing');
  assert.equal(E.tick(s, 60).timedOut, true);
  assert.equal(s.phase, 'timeout');
  assert.equal(s.timeLeft, 0);
  assert.equal(s.score, 250);
  const res = E.getResult(s);
  assert.equal(res.completed, true);
  assert.equal(res.foundCount, 1);
  assert.equal(res.rewardCode, 'NOVEMBER10');
  assert.equal(res.elapsedSec, 85);
  assert.equal(E.tick(s, 5).timedOut, false);
  assert.equal(E.collect(s, 'key').ok, false, 'pärast lõppu ei leia');
  assert.equal(E.finish(s, 'win').finished, false);
});

test('rahulik režiim: aeg tõuseb, aegumist ei ole; paus peatab kella', () => {
  const s = started({ seed: 8 });
  assert.equal(E.tick(s, 100).timedOut, false);
  assert.equal(s.elapsedCalmSec, 100);
  assert.equal(s.phase, 'playing');
  E.pause(s);
  E.tick(s, 50);
  assert.equal(s.elapsedCalmSec, 100);
  E.resume(s);
  E.tick(s, 0.4);
  assert.equal(E.getResult(s).elapsedSec, 100);
  const idle = E.create({ seed: 1 });
  E.tick(idle, 10);
  assert.equal(idle.elapsedCalmSec, 0, 'enne algust kell ei käi');
});

test('režiimi saab valida ainult enne algust', () => {
  const s = E.create({ seed: 2 });
  assert.equal(E.setMode(s, 'timed'), true);
  assert.equal(s.mode, 'timed');
  E.start(s);
  assert.equal(E.setMode(s, 'calm'), false);
  assert.equal(s.mode, 'timed');
});

test('forceWin: kõik leitud, vähemalt 1500 punkti ja boonus', () => {
  const s = started({ seed: 11 });
  const r = E.forceWin(s);
  assert.equal(r.finished, true);
  assert.equal(s.foundCount, 6);
  assert.equal(s.score, 1700);
  assert.equal(E.getResult(s).rewardCode, 'NOVEMBER20');
  assert.equal(E.forceWin(s).finished, false);
  const rich = started({ seed: 11 });
  E.SYMBOL_IDS.slice(0, 2).forEach((id) => E.collect(rich, id));
  rich.score = 2000;
  E.forceWin(rich);
  assert.equal(rich.score, 2200);
});

test('lugemisnupu (read-more) lõpetab ilma boonuseta, aegumine paneb TIMEOUT', () => {
  const s = started({ seed: 12 });
  E.collect(s, 'coin');
  deq(E.finish(s, 'read-more'), { finished: true, bonus: 0 });
  assert.equal(s.phase, 'win');
  assert.equal(s.score, 250);
  const t = started({ seed: 12, mode: 'timed' });
  E.finish(t, 'timeout');
  assert.equal(t.phase, 'timeout');
});

test('reset: uus paigutus, kõik nullitud, režiim jääb', () => {
  const s = started({ seed: 20, mode: 'timed' });
  E.collect(s, 'coin');
  E.tick(s, 30);
  E.finish(s, 'win');
  E.reset(s, 21);
  assert.equal(s.phase, 'idle');
  assert.equal(s.mode, 'timed');
  assert.equal(s.score, 0);
  assert.equal(s.foundCount, 0);
  assert.equal(s.timeLeft, 75);
  assert.equal(s.maxTimeForBar, 75);
  assert.equal(s.elapsedCalmSec, 0);
  assert.equal(JSON.stringify(s.symbols), JSON.stringify(E.layout(21)));
  assert.equal(E.getResult(s).completed, false);
  assert.equal(E.collect(s, 'coin').ok, false, 'pärast reset-i tuleb uuesti alustada');
  E.start(s);
  assert.equal(E.collect(s, 'coin').ok, true);
  E.reset(s);
  assert.equal(JSON.stringify(s.symbols), JSON.stringify(E.layout(21)), 'ilma seemneta jääb eelmine');
});

test('tulemuse koodid: 0 kuni 2 leidu = 10, 3 kuni 5 = 15, 6 = 20', () => {
  const expect = { 0: 'NOVEMBER10', 1: 'NOVEMBER10', 2: 'NOVEMBER10', 3: 'NOVEMBER15', 4: 'NOVEMBER15', 5: 'NOVEMBER15', 6: 'NOVEMBER20' };
  for (let n = 0; n <= 6; n += 1) {
    const s = started({ seed: 30 });
    E.SYMBOL_IDS.slice(0, n).forEach((id) => E.collect(s, id));
    assert.equal(E.getResult(s).rewardCode, expect[n], n + ' leidu');
  }
  const custom = E.create({ seed: 1, book: { codePrefix: 'TEST' } });
  assert.equal(E.getResult(custom).rewardCode, 'TEST10');
});

test('completed: DATA_CAPTURE ehk markCaptured loeb lõpetatuks', () => {
  const s = started({ seed: 40 });
  assert.equal(E.getResult(s).completed, false);
  E.markCaptured(s);
  assert.equal(E.getResult(s).completed, true);
});

test('leidmine leheküljel: iga eset saab leida oma lehepaaril', () => {
  const s = started({ seed: 50 });
  for (let sp = 0; sp < E.TOTAL_SPREADS; sp += 1) {
    const sym = symOnSpread(s, sp);
    if (sym) assert.equal(E.collect(s, sym.id).ok, true);
  }
  assert.equal(s.foundCount, 6);
});

console.log('\nKokku ' + passed + ' testi läbis.');
