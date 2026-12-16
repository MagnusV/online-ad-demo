import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import vm from 'node:vm';

const dir = dirname(fileURLToPath(import.meta.url));
const sandbox = { Date, Math, Array, Object, Number, String, Set, Map };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

vm.runInContext(readFileSync(join(dir, 'sort-engine.js'), 'utf8'), sandbox, { filename: 'sort-engine.js' });

const Engine = sandbox.AdModules.SortEngine;

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log('  ok  ' + name);
}

console.log('Sorteeri smuutid testid:');

test('valamise reeglid: sama värv, tühi klaas, vale värv, täis klaas', () => {
  const s = {
    level: 1,
    colors: 2,
    capacity: 4,
    glasses: [[1, 2, 2], [2, 1], [1, 1, 1, 1], []],
    hidden: [0, 0, 0, 0],
    par: 5,
    moves: 0,
    hints: 0,
    extraGlassUsed: false,
    won: false,
    history: []
  };

  assert.equal(Engine.canPour(s, 0, 0), false, 'Endasse valamine keelatud');
  assert.equal(Engine.canPour(s, 3, 0), false, 'Tühjast klaasist ei saa valada');
  assert.equal(Engine.canPour(s, 0, 1), false, 'Erineva värvi peale ei saa valada');
  assert.equal(Engine.canPour(s, 1, 2), false, 'Täis klaasi ei saa valada');
  assert.equal(Engine.canPour(s, 0, 3), true, 'Tühja klaasi saab valada');

  const r1 = Engine.pour(s, 0, 3);
  assert.equal(r1.ok, true);
  assert.equal(r1.kind, 2);
  assert.equal(r1.count, 2);
  assert.equal(r1.completed, false);
  assert.equal(r1.won, false);
  assert.deepEqual(Array.from(s.glasses[0]), [1]);
  assert.deepEqual(Array.from(s.glasses[3]), [2, 2]);
  assert.equal(s.moves, 1);

  // Nüüd saab klaasist 1 valada klaasi 0 (sama värv 1)
  assert.equal(Engine.canPour(s, 1, 0), true);
  const r2 = Engine.pour(s, 1, 0);
  assert.equal(r2.ok, true);
  assert.equal(r2.kind, 1);
  assert.equal(r2.count, 1);
  assert.deepEqual(Array.from(s.glasses[0]), [1, 1]);
  assert.deepEqual(Array.from(s.glasses[1]), [2]);
});

test('osaline valamine: valatakse ainult nii palju, kui mahub', () => {
  const s = {
    level: 1,
    colors: 2,
    capacity: 4,
    glasses: [[1, 2, 2, 2], [1, 1, 2], []],
    hidden: [0, 0, 0],
    par: 5,
    moves: 0,
    hints: 0,
    extraGlassUsed: false,
    won: false,
    history: []
  };

  const res = Engine.pour(s, 0, 1);
  assert.equal(res.ok, true);
  assert.equal(res.kind, 2);
  assert.equal(res.count, 1, 'Sihtklaasi mahtus ainult 1 kiht');
  assert.deepEqual(Array.from(s.glasses[0]), [1, 2, 2]);
  assert.deepEqual(Array.from(s.glasses[1]), [1, 1, 2, 2]);
});

test('tagasivõtmine taastab klaasid, peidetud kihid ja käikude arvu', () => {
  const s = {
    level: 6,
    colors: 2,
    capacity: 4,
    glasses: [[1, 2, 2], [2], []],
    hidden: [1, 0, 0],
    par: 4,
    moves: 0,
    hints: 0,
    extraGlassUsed: false,
    won: false,
    history: []
  };

  const p = Engine.pour(s, 0, 1);
  assert.equal(p.ok, true);
  assert.equal(p.count, 2);
  assert.equal(s.hidden[0], 0, 'Alumine kiht avanes');
  assert.equal(s.moves, 1);

  const u = Engine.undo(s);
  assert.equal(u.ok, true);
  assert.deepEqual(Array.from(s.glasses[0]), [1, 2, 2]);
  assert.deepEqual(Array.from(s.glasses[1]), [2]);
  assert.equal(s.hidden[0], 1, 'Peidetud kiht taastati');
  assert.equal(s.moves, 0);

  assert.equal(Engine.undo(s).ok, false, 'Tühja ajalooga ei saa tagasi võtta');
});

test('peidetud kihid: alates 6. tasemest, ei valata peidetud kihti korraga', () => {
  for (let lvl = 1; lvl <= 5; lvl += 1) {
    const s = Engine.createLevel(lvl, 123);
    assert.equal(s.hidden.every((h) => h === 0), true, 'Tase ' + lvl + ' ei tohi sisaldada peidetud kihte');
  }
  for (let lvl = 6; lvl <= 12; lvl += 1) {
    const s = Engine.createLevel(lvl, 123);
    assert.equal(s.hidden.some((h) => h > 0), true, 'Tase ' + lvl + ' peab sisaldama peidetud kihte');
  }

  // Sama värvi peidetud kiht ei valata koos pealmise nähtavaga
  const s = {
    level: 6,
    colors: 2,
    capacity: 4,
    glasses: [[1, 2, 2, 2], []],
    hidden: [2, 0], // indeksid 0 ja 1 on peidus, 2 ja 3 nähtavad (kaks 2-e)
    par: 4,
    moves: 0,
    hints: 0,
    extraGlassUsed: false,
    won: false,
    history: []
  };
  const r = Engine.pour(s, 0, 1);
  assert.equal(r.ok, true);
  assert.equal(r.count, 2, 'Valatakse ainult 2 nähtavat kihti');
  assert.deepEqual(Array.from(s.glasses[0]), [1, 2]);
  assert.equal(s.hidden[0], 1, 'Indeks 1 avanes, indeks 0 jäi peitu');
});

test('lisaklaas: lisab ühe tühja klaasi, korduv lisamine keelatud', () => {
  const s = Engine.createLevel(2, 77);
  const initialCount = s.glasses.length;
  assert.equal(initialCount, 5);

  const a1 = Engine.addGlass(s);
  assert.equal(a1.ok, true);
  assert.equal(s.glasses.length, initialCount + 1);
  assert.deepEqual(Array.from(s.glasses[s.glasses.length - 1]), []);
  assert.equal(s.extraGlassUsed, true);

  const a2 = Engine.addGlass(s);
  assert.equal(a2.ok, false, 'Teist lisaklaasi ei tohi lubada');
  assert.equal(s.glasses.length, initialCount + 1);
});

test('ummiku tuvastamine ja võidu tuvastamine', () => {
  // Täielik ummik: ühtegi lubatud käiku pole
  const stuck = {
    level: 2,
    colors: 3,
    capacity: 4,
    glasses: [[1, 2, 3, 1], [2, 3, 1, 2], [3, 1, 2, 3]],
    hidden: [0, 0, 0],
    par: 10,
    moves: 5,
    hints: 0,
    extraGlassUsed: false,
    won: false,
    history: []
  };
  assert.equal(Engine.isStuck(stuck), true);
  assert.equal(Engine.solve(stuck), null);

  // Üks valamine lõpetab klaasi ja võidab taseme
  const almost = {
    level: 1,
    colors: 2,
    capacity: 4,
    glasses: [[1, 1, 1], [1], [2, 2, 2, 2], []],
    hidden: [0, 0, 0, 0],
    par: 2,
    moves: 1,
    hints: 0,
    extraGlassUsed: false,
    won: false,
    history: []
  };
  assert.equal(Engine.isStuck(almost), false);
  const winRes = Engine.pour(almost, 1, 0);
  assert.equal(winRes.ok, true);
  assert.equal(winRes.completed, true);
  assert.equal(winRes.won, true);
  assert.equal(almost.won, true);
  assert.equal(Engine.isStuck(almost), false);
});

test('punktide arvestus vastab valemile', () => {
  // Tase 1 (2 värvi): baas 140, par'i piires +100 = 240
  const s1 = { colors: 2, par: 6, moves: 6, hints: 0, extraGlassUsed: false };
  assert.equal(Engine.calcLevelScore(s1), 240);

  // 4 käiku üle par'i (-20), 1 vihje (-30), lisaklaas (-40): 140 - 20 - 30 - 40 = 50
  const s2 = { colors: 2, par: 6, moves: 10, hints: 1, extraGlassUsed: true };
  assert.equal(Engine.calcLevelScore(s2), 50);

  // Ei lange alla 50
  const s3 = { colors: 2, par: 6, moves: 50, hints: 5, extraGlassUsed: true };
  assert.equal(Engine.calcLevelScore(s3), 50);

  // Tase 12 (7 värvi), par'i piires: 100 + 140 + 100 = 340
  const s4 = { colors: 7, par: 20, moves: 19, hints: 0, extraGlassUsed: false };
  assert.equal(Engine.calcLevelScore(s4), 340);
});

test('sama seeme annab sama laua', () => {
  for (let lvl = 1; lvl <= 12; lvl += 1) {
    const a = Engine.createLevel(lvl, 'smuuti-2026');
    const b = Engine.createLevel(lvl, 'smuuti-2026');
    assert.deepEqual(a.glasses, b.glasses, 'Klaasid peavad ühtima tasemel ' + lvl);
    assert.deepEqual(a.hidden, b.hidden, 'Peidetud kihid peavad ühtima tasemel ' + lvl);
    assert.equal(a.par, b.par, 'Par peab ühtima tasemel ' + lvl);
  }
});

test('vihje viib alati lahenduseni (tasemed 1..12)', () => {
  for (let lvl = 1; lvl <= 12; lvl += 1) {
    const s = Engine.createLevel(lvl, 900 + lvl);
    let guard = 0;
    while (!s.won) {
      guard += 1;
      assert.ok(guard < 80, 'Vihjed ei viinud võiduni tasemel ' + lvl);
      const h = Engine.hint(s);
      assert.ok(h, 'Vihje puudus tasemel ' + lvl + ' käigul ' + guard);
      const r = Engine.pour(s, h.from, h.to);
      assert.equal(r.ok, true, 'Vihje andis lubamatu käigu tasemel ' + lvl);
    }
    assert.equal(s.won, true);
  }
});

const stats = [];
test('kõik 12 taset 50 seemnega on lahendatavad ja genereerimine < 150 ms', () => {
  const SEEDS = 50;
  const expectedColors = [2, 3, 3, 4, 4, 5, 5, 5, 6, 6, 7, 7];

  for (let lvl = 1; lvl <= 12; lvl += 1) {
    let totalPar = 0;
    let totalMs = 0;
    let maxMs = 0;

    for (let i = 1; i <= SEEDS; i += 1) {
      const t0 = performance.now();
      const s = Engine.createLevel(lvl, i * 1009 + 37);
      const dt = performance.now() - t0;

      assert.equal(s.colors, expectedColors[lvl - 1]);
      assert.equal(s.glasses.length, expectedColors[lvl - 1] + 2);
      const sol = Engine.solve(s);
      assert.ok(sol && sol.length > 0, `Tase ${lvl} seeme ${i} ei ole lahendatav`);

      // Kontrolli, et lahendus päriselt võidab
      for (const mv of sol) {
        const res = Engine.pour(s, mv.from, mv.to);
        assert.equal(res.ok, true, `Vigane lahenduse käik tasemel ${lvl} seemnega ${i}`);
      }
      assert.equal(s.won, true, `Lahendus ei võitnud taset ${lvl} seemnega ${i}`);

      totalPar += s.par;
      totalMs += dt;
      if (dt > maxMs) maxMs = dt;
    }

    const avgPar = totalPar / SEEDS;
    const avgMs = totalMs / SEEDS;
    stats.push({ lvl, colors: expectedColors[lvl - 1], avgPar, avgMs, maxMs });
    assert.ok(avgMs < 150, `Tase ${lvl} keskmine genereerimine liiga aeglane: ${avgMs.toFixed(1)} ms`);
  }
});

console.log('\nTasemete statistika (50 seemet taseme kohta):');
console.log('Tase | Värve | Keskmine par | Keskmine aeg | Max aeg');
console.log('-----+-------+--------------+--------------+--------');
for (const r of stats) {
  console.log(
    String(r.lvl).padStart(4) + ' | ' +
    String(r.colors).padStart(5) + ' | ' +
    r.avgPar.toFixed(1).padStart(12) + ' | ' +
    (r.avgMs.toFixed(1) + ' ms').padStart(12) + ' | ' +
    (r.maxMs.toFixed(1) + ' ms').padStart(7)
  );
}

console.log(`\nKõik ${passed} testi läbisid.`);
