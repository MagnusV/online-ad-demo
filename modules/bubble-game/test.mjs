import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const dir = dirname(fileURLToPath(import.meta.url));
const sandbox = { Date, Math, Array, Object, Number, String, Set, Map };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

vm.runInContext(readFileSync(join(dir, 'bubble-engine.js'), 'utf8'), sandbox, { filename: 'bubble-engine.js' });

const Engine = sandbox.AdModules.BubbleEngine;

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log('  ok  ' + name);
}

function clearBoard(g) {
  for (let r = 0; r < Engine.ROWS; r += 1) {
    for (let c = 0; c < Engine.COLS; c += 1) {
      g.board[r][c] = 0;
    }
  }
  g.rowOffset = 0;
}

console.log('Mullilaskja testid:');

test('algseis: 5 rida täis, 9 veergu, liigid 1..5', () => {
  const g = Engine.createGame(42);
  assert.equal(g.cols, 9);
  assert.equal(g.rows, 12);
  assert.equal(g.loseRow, 11);
  for (let r = 0; r < 5; r += 1) {
    for (let c = 0; c < 9; c += 1) {
      assert.ok(g.board[r][c] >= 1 && g.board[r][c] <= 5, `Rida ${r}, veerg ${c}`);
    }
  }
  for (let r = 5; r < 12; r += 1) {
    for (let c = 0; c < 9; c += 1) {
      assert.equal(g.board[r][c], 0, `Rida ${r}, veerg ${c} peab olema tühi`);
    }
  }
  assert.ok(g.current >= 1 && g.current <= 5);
  assert.ok(g.next >= 1 && g.next <= 5);
  assert.equal(g.over, false);
});

test('naabrid paaris ja paaritus reas', () => {
  const sortPairs = (arr) => Array.from(arr, (p) => [p[0], p[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);

  // Paaris rida (r=2, c=4): nihe 0 -> ülemised/alumised (c-1, c)
  const evenN = sortPairs(Engine.neighbors(2, 4));
  assert.deepEqual(evenN, [
    [1, 3], [1, 4],
    [2, 3], [2, 5],
    [3, 3], [3, 4]
  ]);

  // Paaritu rida (r=3, c=4): nihe +0.5 -> ülemised/alumised (c, c+1)
  const oddN = sortPairs(Engine.neighbors(3, 4));
  assert.deepEqual(oddN, [
    [2, 4], [2, 5],
    [3, 3], [3, 5],
    [4, 4], [4, 5]
  ]);

  // Servad: (0,0) paaris reas -> ainult (0,1) ja (1,0)
  const corner = sortPairs(Engine.neighbors(0, 0));
  assert.deepEqual(corner, [[0, 1], [1, 0]]);

  // Parem serv paaritus reas (1,8) -> (0,8), (1,7), (2,8)
  const rightOdd = sortPairs(Engine.neighbors(1, 8));
  assert.deepEqual(rightOdd, [[0, 8], [1, 7], [2, 8]]);
});

test('põrge külgseinast', () => {
  const g = Engine.createGame(7);
  clearBoard(g);
  // Lask terava nurga all paremale seina poole
  const res = Engine.aim(g, -0.45);
  assert.ok(res.bounces >= 1, 'Peab põrkama külgseinast');
  assert.ok(res.points.length >= 3, 'Trajektooril peab olema algus, põrge ja lõpp');
  assert.ok(res.landing !== null);
  assert.equal(res.landing.row, 0, 'Tühjal laual jõuab lakke');
});

test('kinnitumine lähimasse vabasse kohta', () => {
  const g = Engine.createGame(10);
  clearBoard(g);
  g.board[0][4] = 2;
  g.current = 1;
  g.next = 2;

  // Lask otse üles keskmise mulli (0,4) suunas
  const res = Engine.shoot(g, -Math.PI / 2);
  assert.equal(res.ok, true);
  assert.equal(res.popped.length, 0);
  assert.equal(res.landing.row, 1, 'Peab kinnituma rea 0 alla ritta 1');
  assert.ok(res.landing.col === 3 || res.landing.col === 4, 'Peab olema (0,4) naaber');
  assert.equal(g.board[res.landing.row][res.landing.col], 1);
});

test('3 või rohkem sama liiki kaovad, punktid ja järjestikune lisa', () => {
  const g = Engine.createGame(11);
  clearBoard(g);
  // Pane lakke kaks 1-liiki mulli ja üks 2-liiki mull (et laud ei tühjeneks)
  g.board[0][4] = 1;
  g.board[0][5] = 1;
  g.board[0][0] = 2;
  g.board[0][1] = 2;
  g.current = 1;
  g.next = 2;

  const target1 = Engine.cellCenter(1, 4, 0);
  const angle1 = Math.atan2(target1.y - Engine.SHOOTER_Y, target1.x - Engine.SHOOTER_X);
  const r1 = Engine.shoot(g, angle1);
  assert.equal(r1.ok, true);
  assert.equal(r1.popped.length, 3);
  assert.equal(r1.dropped.length, 0);
  assert.equal(r1.gained, 30);
  assert.equal(r1.combo, 1);

  // Teine tabamus järjest: 2-liiki mullid (0,0) ja (0,1)
  g.current = 2;
  g.board[0][8] = 3; // hoia laud mittetühi
  const target2 = Engine.cellCenter(1, 0, 0);
  const angle2 = Math.atan2(target2.y - Engine.SHOOTER_Y, target2.x - Engine.SHOOTER_X);
  const r2 = Engine.shoot(g, angle2);
  assert.equal(r2.ok, true);
  assert.equal(r2.popped.length, 3);
  assert.equal(r2.combo, 2);
  assert.ok(r2.gained > 30, 'Järjestikune tabamus peab andma lisapunkte');
  assert.equal(g.bestCombo, 2);
});

test('laest lahti jäänud mullid kukuvad (20 punkti igaüks)', () => {
  const g = Engine.createGame(12);
  clearBoard(g);
  // Ülemine rida: kaks 1-liiki mulli (0,4) ja (0,5), mujal nurgas üks ankurdatud 4-liiki mull
  g.board[0][4] = 1;
  g.board[0][5] = 1;
  g.board[0][0] = 4;
  // Rippuva mulli ahel (0,4)-(0,5) all: (1,4) on liigist 3, (2,4) on liigist 2
  g.board[1][4] = 3;
  g.board[2][4] = 2;
  g.current = 1;
  g.next = 4;

  // Sihi kohta (1,5), mis on (0,5) all ja puudutab (0,5) -> tekib 3x liik 1
  // Pärast 1-liiki mullide kadumist jäävad (1,4) ja (2,4) laest lahti ning kukuvad
  const target = Engine.cellCenter(1, 5, 0);
  const angle = Math.atan2(target.y - Engine.SHOOTER_Y, target.x - Engine.SHOOTER_X);
  const res = Engine.shoot(g, angle);
  assert.equal(res.ok, true);
  assert.equal(res.popped.length, 3);
  assert.equal(res.dropped.length, 2);
  // 3 * 10 + 2 * 20 = 70
  assert.equal(res.gained, 70);
  assert.equal(g.board[1][4], 0);
  assert.equal(g.board[2][4], 0);
  assert.equal(g.board[0][0], 4);
});

test('tühi laud annab 200 lisapunkti ja uued 5 rida', () => {
  const g = Engine.createGame(13);
  clearBoard(g);
  g.board[0][4] = 1;
  g.board[0][5] = 1;
  g.current = 1;
  g.next = 1;

  const target = Engine.cellCenter(1, 4, 0);
  const angle = Math.atan2(target.y - Engine.SHOOTER_Y, target.x - Engine.SHOOTER_X);
  const res = Engine.shoot(g, angle);
  assert.equal(res.ok, true);
  assert.equal(res.boardCleared, true);
  assert.equal(res.gained, 30 + 200);
  // Uued 5 rida täidetud
  let countTop5 = 0;
  for (let r = 0; r < 5; r += 1) {
    for (let c = 0; c < 9; c += 1) {
      if (g.board[r][c] > 0) countTop5 += 1;
    }
  }
  assert.equal(countTop5, 45);
});

test('5 möödalasku järjest lisab üles uue rea', () => {
  const g = Engine.createGame(14);
  clearBoard(g);
  // Pane keskele üks 5-liiki mull
  g.board[0][4] = 5;
  g.current = 1;
  g.next = 2;

  let addedOnShot = -1;
  for (let i = 1; i <= 5; i += 1) {
    // Hoia liigid sellised, et 3 kokku ei saaks
    g.current = ((i - 1) % 4) + 1;
    g.next = (i % 4) + 1;
    const angle = -Math.PI / 2 + (i - 3) * 0.18;
    const res = Engine.shoot(g, angle);
    assert.equal(res.ok, true);
    assert.equal(res.popped.length, 0);
    if (res.addedRow) addedOnShot = i;
  }
  assert.equal(addedOnShot, 5, 'Uus rida peab lisanduma täpselt 5. möödalasul');
  assert.equal(g.misses, 0);
  // Ülemine rida peab olema täis (9 mulli)
  let topCount = 0;
  for (let c = 0; c < 9; c += 1) {
    if (g.board[0][c] > 0) topCount += 1;
  }
  assert.equal(topCount, 9);
});

test('järgmine mull tuleb ainult laual alles olevatest liikidest ja swap vahetab', () => {
  const g = Engine.createGame(15);
  clearBoard(g);
  g.board[0][2] = 3;
  g.board[0][6] = 5;
  g.current = 3;
  g.next = 5;

  const sw = Engine.swap(g);
  assert.equal(sw.ok, true);
  assert.equal(g.current, 5);
  assert.equal(g.next, 3);

  const res = Engine.shoot(g, -Math.PI / 2);
  assert.equal(res.ok, true);
  assert.ok(g.current === 3 || g.current === 5, 'Aktiivne mull peab olema laual olemas');
  assert.ok(g.next === 3 || g.next === 5, 'Järgmine mull peab olema laual olemas');
});

test('kaotus 12. reas (indeks 11)', () => {
  const g = Engine.createGame(16);
  clearBoard(g);
  // Ehita sammas ridadest 0 kuni 10
  for (let r = 0; r <= 10; r += 1) {
    g.board[r][4] = (r % 2) + 1;
  }
  g.current = 3;
  g.next = 1;

  // Lask otse üles kinnitub reale 11 (12. rida) -> mäng läbi
  const res = Engine.shoot(g, -Math.PI / 2);
  assert.equal(res.ok, true);
  assert.equal(res.landing.row, 11);
  assert.equal(res.over, true);
  assert.equal(g.over, true);
  assert.equal(Engine.shoot(g, -Math.PI / 2).ok, false);
});

test('sama seeme annab identse mängu', () => {
  function runSeed(seed) {
    const g = Engine.createGame(seed);
    const angles = [-1.57, -1.2, -1.9, -0.8, -2.3, -1.4, -1.7];
    const log = [];
    let i = 0;
    while (!g.over && i < 60) {
      if (i % 5 === 0) Engine.swap(g);
      const res = Engine.shoot(g, angles[i % angles.length]);
      log.push(`${res.landing.row},${res.landing.col}:${res.gained}:${res.addedRow ? 1 : 0}`);
      i += 1;
    }
    return { score: g.score, popped: g.popped, dropped: g.dropped, shots: g.shots, over: g.over, log };
  }

  const a = runSeed('mull-seeme-2026');
  const b = runSeed('mull-seeme-2026');
  assert.deepEqual(a, b);
  assert.ok(a.shots > 0);
});

test('300 juhuslikku mängu lõpevad veata', () => {
  const GAMES = 300;
  let totalScore = 0;
  let totalShots = 0;
  let totalPopped = 0;
  let minScore = Infinity;
  let maxScore = 0;

  for (let s = 1; s <= GAMES; s += 1) {
    const g = Engine.createGame(s * 7919 + 31);
    // Lihtne seemnega RNG test-mängija jaoks
    let prng = (s * 2654435761) >>> 0;
    const rand = () => {
      prng = (prng + 0x6D2B79F5) >>> 0;
      let t = Math.imul(prng ^ (prng >>> 15), 1 | prng);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    let guard = 0;
    while (!g.over) {
      guard += 1;
      assert.ok(guard < 2000, 'Liiga pikk mäng seemnega ' + s);

      // Juhuslik suund kogu laskeulatuses
      const angle = Engine.MIN_ANGLE + rand() * (Engine.MAX_ANGLE - Engine.MIN_ANGLE);
      const res = Engine.shoot(g, angle);
      assert.equal(res.ok, true);
    }

    totalScore += g.score;
    totalShots += g.shots;
    totalPopped += g.popped + g.dropped;
    if (g.score < minScore) minScore = g.score;
    if (g.score > maxScore) maxScore = g.score;
  }

  const avgScore = Math.round((totalScore / GAMES) * 10) / 10;
  console.log(
    `       300 mängu: keskmine ${avgScore} pt (min ${minScore}, max ${maxScore}), ` +
    `keskmiselt ${(totalShots / GAMES).toFixed(1)} lasku, ${(totalPopped / GAMES).toFixed(1)} mulli`
  );
});

console.log(`\nKõik ${passed} testi läbisid.`);
