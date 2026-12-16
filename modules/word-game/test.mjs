import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const dir = dirname(fileURLToPath(import.meta.url));
const sandbox = { Intl, Date, Math, Array, Object, Number, String, RegExp, Set, Map };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

vm.runInContext(readFileSync(join(dir, 'word-engine.js'), 'utf8'), sandbox, { filename: 'word-engine.js' });
vm.runInContext(readFileSync(join(dir, 'word-list.js'), 'utf8'), sandbox, { filename: 'word-list.js' });

const Engine = sandbox.AdModules.WordEngine;
const WordList = sandbox.AdModules.WordList;

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log('  ok  ' + name);
}

console.log('Päeva sõna testid:');

test('score põhiproovid', () => {
  assert.deepEqual(Engine.score('OOKEO', 'KOOLI'), [1, 2, 1, 0, 0]);
  assert.deepEqual(Engine.score('LLLLL', 'PALJU'), [0, 0, 2, 0, 0]);
});

test('score korduvad tähed ja erijuhud', () => {
  assert.deepEqual(Engine.score('KATUS', 'KATUS'), [2, 2, 2, 2, 2]);
  assert.deepEqual(Engine.score('ÕUNAD', 'KIIVI'), [0, 0, 0, 0, 0]);
  // Kaks A-d pakkumises, üks vastuses (teine on õiges kohas -> esimene peab olema 0)
  assert.deepEqual(Engine.score('AARDE', 'KATUS'), [0, 2, 0, 0, 0]);
  // Kaks A-d pakkumises, kaks vastuses (teine on õiges kohas -> esimene on 1)
  assert.deepEqual(Engine.score('AARDE', 'RATAS'), [1, 2, 1, 0, 0]);
  // Kolm O-d pakkumises, kaks vastuses (KROON): O(0)->1, O(1)->0? Ei: O(2)=2, O(3)=2, seega 0 jääb üle!
  assert.deepEqual(Engine.score('OOOOP', 'KROON'), [0, 0, 2, 2, 0]);
  // Väiketähed ja täpitähed
  assert.deepEqual(Engine.score('õigus', 'ÕIGUS'), [2, 2, 2, 2, 2]);
  assert.deepEqual(Engine.score('ööbik', 'ÖÖBIK'), [2, 2, 2, 2, 2]);
});

test('dayIndex tavaline päevavahetus Tallinna aja järgi', () => {
  const d1 = Engine.dayIndex(new Date('2027-01-15T21:59:59Z')); // 23:59:59 EET
  const d2 = Engine.dayIndex(new Date('2027-01-15T22:00:00Z')); // 00:00:00 EET (16.01)
  assert.equal(d2 - d1, 1);
});

test('dayIndex suveajale üleminek 28.03.2027 (23-tunnine päev)', () => {
  const mar27End = Engine.dayIndex(new Date('2027-03-27T21:59:59Z')); // 27.03 23:59:59 EET
  const mar28Start = Engine.dayIndex(new Date('2027-03-27T22:00:00Z')); // 28.03 00:00:00 EET
  const mar28Noon = Engine.dayIndex(new Date('2027-03-28T09:00:00Z')); // 28.03 12:00:00 EEST
  const mar28End = Engine.dayIndex(new Date('2027-03-28T20:59:59Z')); // 28.03 23:59:59 EEST
  const mar29Start = Engine.dayIndex(new Date('2027-03-28T21:00:00Z')); // 29.03 00:00:00 EEST

  assert.equal(mar28Start - mar27End, 1);
  assert.equal(mar28Noon, mar28Start);
  assert.equal(mar28End, mar28Start);
  assert.equal(mar29Start - mar28End, 1);

  // 28.03 kell 01:00 EET -> järgmise päevani on 22 tundi (mitte 23)
  const rem = Engine.msUntilNextDay(new Date('2027-03-27T23:00:00Z'));
  assert.equal(rem, 22 * 3600 * 1000);
});

test('dayIndex talveajale üleminek 31.10.2027 (25-tunnine päev)', () => {
  const oct30End = Engine.dayIndex(new Date('2027-10-30T20:59:59Z')); // 30.10 23:59:59 EEST
  const oct31Start = Engine.dayIndex(new Date('2027-10-30T21:00:00Z')); // 31.10 00:00:00 EEST
  const oct31Noon = Engine.dayIndex(new Date('2027-10-31T10:00:00Z')); // 31.10 12:00:00 EET
  const oct31End = Engine.dayIndex(new Date('2027-10-31T21:59:59Z')); // 31.10 23:59:59 EET
  const nov01Start = Engine.dayIndex(new Date('2027-10-31T22:00:00Z')); // 01.11 00:00:00 EET

  assert.equal(oct31Start - oct30End, 1);
  assert.equal(oct31Noon, oct31Start);
  assert.equal(oct31End, oct31Start);
  assert.equal(nov01Start - oct31End, 1);

  // 31.10 kell 01:00 EEST -> järgmise päevani on 24 tundi (mitte 23)
  const rem = Engine.msUntilNextDay(new Date('2027-10-30T22:00:00Z'));
  assert.equal(rem, 24 * 3600 * 1000);
});

test('wordForDay deterministlik ja ei kordu enne nimekirja lõppu', () => {
  const n = WordList.length;
  const start = 20500;
  assert.equal(Engine.wordForDay(start, WordList), Engine.wordForDay(start, WordList));

  const seen = new Set();
  for (let i = 0; i < n; i += 1) {
    const w = Engine.wordForDay(start + i, WordList);
    assert.ok(!seen.has(w), 'Sõna kordus enne nimekirja lõppu: ' + w);
    seen.add(w);
  }
  assert.equal(seen.size, n);
});

test('keyStates tagastab iga tähe parima seisu', () => {
  const st = Engine.keyStates(['OOKEO', 'KOOLI'], 'KOOLI');
  assert.equal(st.K, 2);
  assert.equal(st.O, 2);
  assert.equal(st.L, 2);
  assert.equal(st.I, 2);
  assert.equal(st.E, 0);

  const st2 = Engine.keyStates(['KATUS', 'AATOM'], 'KATUS');
  assert.equal(st2.A, 2);
  assert.equal(st2.T, 2);
  assert.equal(st2.O, 0);
  assert.equal(st2.M, 0);
});

test('WordList maht, pikkus, lubatud tähed, täishäälik ja kordusteta', () => {
  assert.ok(Array.isArray(WordList), 'WordList peab olema massiiv');
  assert.ok(WordList.length >= 150, 'Sõnu peab olema vähemalt 150, praegu: ' + WordList.length);

  const allowedRe = /^[ABDEFGHIJKLMNOPRSTUVÕÄÖÜ]{5}$/;
  const seen = new Set();
  for (let i = 0; i < WordList.length; i += 1) {
    const w = WordList[i];
    assert.equal(typeof w, 'string', 'Sõna peab olema string: ' + w);
    assert.equal(w.length, 5, 'Sõna pikkus peab olema 5: ' + w);
    assert.ok(allowedRe.test(w), 'Keelatud täht või vorming sõnas: ' + w);
    assert.ok(Engine.hasVowel(w), 'Sõnas peab olema täishäälik: ' + w);
    assert.ok(!seen.has(w), 'Korduv sõna nimekirjas: ' + w);
    seen.add(w);
  }
});

console.log(`\nKõik ${passed} testi läbisid (${WordList.length} sõna).`);
