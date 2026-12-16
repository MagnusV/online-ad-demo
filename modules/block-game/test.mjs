import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const dir = dirname(fileURLToPath(import.meta.url));
const sandbox = { Date, Math, Array, Object, Number, String, Set, Map };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

vm.runInContext(readFileSync(join(dir, 'block-engine.js'), 'utf8'), sandbox, { filename: 'block-engine.js' });

const Engine = sandbox.AdModules.BlockEngine;

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log('  ok  ' + name);
}

console.log('Täida ruudustik testid:');

test('kujundite kataloog: vähemalt 12 kujundit, 1..9 ruutu, kind 1..7', () => {
  assert.ok(Engine.PIECES.length >= 12, 'Kujundeid peab olema vähemalt 12');
  let has1 = false;
  let has9 = false;
  const kinds = new Set();
  for (const p of Engine.PIECES) {
    assert.ok(p.size >= 1 && p.size <= 9, 'Ruutude arv 1..9: ' + p.id);
    assert.ok(p.kind >= 1 && p.kind <= 7, 'Värvirühm 1..7: ' + p.id);
    if (p.size === 1) has1 = true;
    if (p.size === 9) has9 = true;
    kinds.add(p.kind);
  }
  assert.ok(has1, 'Peab leiduma 1-ruuduline kujund');
  assert.ok(has9, 'Peab leiduma 9-ruuduline kujund');
  assert.equal(kinds.size, 7, 'Kõik 7 värvirühma on kasutusel');
});

test('canPlace ja piiride kontroll', () => {
  const g = Engine.createGame(42);
  const sq2 = Engine.pieceById('sq2');
  assert.equal(Engine.canPlace(g.board, sq2, 0, 0), true);
  assert.equal(Engine.canPlace(g.board, sq2, 6, 6), true);
  assert.equal(Engine.canPlace(g.board, sq2, 7, 6), false);
  assert.equal(Engine.canPlace(g.board, sq2, 6, 7), false);
  assert.equal(Engine.canPlace(g.board, sq2, -1, 0), false);
  assert.equal(Engine.canPlace(g.board, sq2, 0, -1), false);
  g.board[1][1] = 2;
  assert.equal(Engine.canPlace(g.board, sq2, 0, 0), false);
  assert.equal(Engine.canPlace(g.board, sq2, 0, 2), true);
});

test('täis rida ja veerg kaovad, eelvaade ühtib tulemusega', () => {
  const g = Engine.createGame(101);
  // Täida rida 0 ja veerg 0, jättes ruudu (0,0) tühjaks
  for (let i = 1; i < 8; i += 1) {
    g.board[0][i] = 1;
    g.board[i][0] = 2;
  }
  const dot = Engine.pieceById('dot');
  g.tray = [dot, dot, dot];

  const preview = Engine.lineClears(g.board, dot, 0, 0);
  assert.deepEqual(Array.from(preview.rows), [0]);
  assert.deepEqual(Array.from(preview.cols), [0]);
  assert.equal(preview.count, 2);
  assert.equal(preview.cells.length, 15);

  const res = Engine.place(g, 0, 0, 0);
  assert.equal(res.ok, true);
  assert.equal(res.cleared.count, 2);
  assert.equal(g.board[0][0], 0);
  assert.equal(g.board[0][5], 0);
  assert.equal(g.board[5][0], 0);
  assert.equal(g.lines, 2);
  assert.equal(g.combo, 1);
  // 1 ruut + 2 rida (30) + tühi laud (100) = 131
  assert.equal(res.gained, 131);
});

test('mitu rida korraga ja mitu käiku järjest annavad rohkem punkte', () => {
  const dot = Engine.pieceById('dot');
  const h2 = Engine.pieceById('h2');

  // Üks rida (jätame nurka ühe klotsi, et tühja laua boonus ei segaks)
  const g1 = Engine.createGame(7);
  g1.board[7][7] = 1;
  for (let c = 1; c < 8; c += 1) g1.board[0][c] = 1;
  g1.tray = [dot, dot, dot];
  const r1 = Engine.place(g1, 0, 0, 0);

  // Kaks rida korraga -> rohkem kui 2x ühe rea boonus
  const g2 = Engine.createGame(7);
  g2.board[7][7] = 1;
  for (let c = 1; c < 8; c += 1) {
    g2.board[0][c] = 1;
    g2.board[1][c] = 1;
  }
  g2.tray = [Engine.pieceById('v2'), dot, dot];
  const r2 = Engine.place(g2, 0, 0, 0);
  assert.ok(r2.gained - 2 > (r1.gained - 1) * 2, '2 rida korraga peab andma üle 2x punktide');

  // Kaks käiku järjest (combo) -> teine käik annab rohkem punkte kui esimene
  const g3 = Engine.createGame(7);
  g3.board[7][7] = 1;
  for (let c = 1; c < 8; c += 1) {
    g3.board[0][c] = 1;
    g3.board[1][c] = 1;
  }
  g3.tray = [dot, dot, h2];
  const c1 = Engine.place(g3, 0, 0, 0);
  const c2 = Engine.place(g3, 1, 1, 0);
  assert.equal(c1.combo, 1);
  assert.equal(c2.combo, 2);
  assert.ok(c2.gained > c1.gained, 'Järjestikune tühjendus peab andma combo boonust');
  assert.equal(g3.bestCombo, 2);
});

test('uued 3 kujundit tulevad alles siis, kui kõik 3 on paigas', () => {
  const g = Engine.createGame(55);
  const dot = Engine.pieceById('dot');
  g.tray = [dot, dot, dot];

  const m1 = Engine.place(g, 0, 0, 0);
  assert.equal(m1.refilled, false);
  assert.equal(g.tray[0], null);
  assert.ok(g.tray[1] && g.tray[2]);

  const m2 = Engine.place(g, 1, 0, 1);
  assert.equal(m2.refilled, false);
  assert.equal(g.tray[1], null);

  const m3 = Engine.place(g, 2, 0, 2);
  assert.equal(m3.refilled, true);
  assert.ok(g.tray[0] && g.tray[1] && g.tray[2]);
});

test('õiglane valik: vähemalt üks uutest kujunditest mahub, kui laual on ruumi', () => {
  // Täida laud nii, et vaba on ainult 1 ruut (3,3)
  const board = Array.from({ length: 8 }, () => Array(8).fill(1));
  board[3][3] = 0;

  for (let s = 1; s <= 50; s += 1) {
    const tray = Engine.nextPieces(board, s);
    assert.equal(tray.length, 3);
    assert.equal(Engine.fitsAny(board, tray), true, 'Vähemalt üks kujund peab mahtuma (seed ' + s + ')');
  }
});

test('mäng lõpeb, kui ükski allesjäänud kujund ei mahu', () => {
  const g = Engine.createGame(12);
  // Malelaua muster: ükski 2+ ruuduline kujund ei mahu, ainult 1-ruuduline
  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      g.board[r][c] = (r + c) % 2 === 0 ? 1 : 0;
    }
  }
  const sq2 = Engine.pieceById('sq2');
  const dot = Engine.pieceById('dot');
  g.tray = [dot, sq2, sq2];
  assert.equal(Engine.fitsAny(g.board, g.tray), true);

  const res = Engine.place(g, 0, 0, 1);
  assert.equal(res.ok, true);
  assert.equal(res.over, true);
  assert.equal(g.over, true);
  assert.equal(Engine.place(g, 1, 0, 0).ok, false);
});

test('sama seeme annab identse mängu', () => {
  function playDeterministic(seed) {
    const g = Engine.createGame(seed);
    const log = [];
    while (!g.over) {
      let moved = false;
      for (let i = 0; i < 3 && !moved; i += 1) {
        const p = g.tray[i];
        if (!p) continue;
        for (let r = 0; r <= 8 - p.rows && !moved; r += 1) {
          for (let c = 0; c <= 8 - p.cols && !moved; c += 1) {
            if (Engine.canPlace(g.board, p, r, c)) {
              const res = Engine.place(g, i, r, c);
              log.push(`${i}:${p.id}@${r},${c}=${res.gained}`);
              moved = true;
            }
          }
        }
      }
      if (!moved) break;
    }
    return { score: g.score, lines: g.lines, moves: g.moves, log };
  }

  const a = playDeterministic('proov-seeme-2026');
  const b = playDeterministic('proov-seeme-2026');
  assert.deepEqual(a, b);
  assert.ok(a.moves > 0);
});

let avgScore500 = 0;
let minScore500 = Infinity;
let maxScore500 = 0;
let totalMoves500 = 0;
let totalLines500 = 0;

test('500 juhuslikku mängu lõpevad ilma veata', () => {
  const GAMES = 500;
  let totalScore = 0;

  for (let s = 1; s <= GAMES; s += 1) {
    const g = Engine.createGame(s * 7919 + 13);
    let guard = 0;
    while (!g.over) {
      guard += 1;
      assert.ok(guard < 5000, 'Liiga pikk mäng seemnega ' + s);

      // Vali käik: eelistab ridade tühjendamist, muidu esimene vaba koht (juhuslikus järjekorras)
      let bestMove = null;
      let bestVal = -1;
      for (let i = 0; i < 3; i += 1) {
        const p = g.tray[i];
        if (!p) continue;
        for (let r = 0; r <= 8 - p.rows; r += 1) {
          for (let c = 0; c <= 8 - p.cols; c += 1) {
            if (!Engine.canPlace(g.board, p, r, c)) continue;
            const cl = Engine.lineClears(g.board, p, r, c);
            const val = cl.count * 100 + p.size;
            if (val > bestVal) {
              bestVal = val;
              bestMove = { i, r, c };
            }
          }
        }
      }
      assert.ok(bestMove, 'fitsAny oli true, aga käiku ei leitud');
      const res = Engine.place(g, bestMove.i, bestMove.r, bestMove.c);
      assert.equal(res.ok, true);
    }

    assert.equal(Engine.fitsAny(g.board, g.tray), false);
    totalScore += g.score;
    totalMoves500 += g.moves;
    totalLines500 += g.lines;
    if (g.score < minScore500) minScore500 = g.score;
    if (g.score > maxScore500) maxScore500 = g.score;
  }

  avgScore500 = Math.round((totalScore / GAMES) * 10) / 10;
  console.log(
    `       500 mängu: keskmine ${avgScore500} pt (min ${minScore500}, max ${maxScore500}), ` +
    `keskmiselt ${(totalMoves500 / GAMES).toFixed(1)} käiku, ${(totalLines500 / GAMES).toFixed(1)} rida`
  );
});

function allMoves(g) {
  const out = [];
  for (let i = 0; i < 3; i += 1) {
    const p = g.tray[i];
    if (!p) continue;
    for (let r = 0; r <= 8 - p.rows; r += 1) {
      for (let c = 0; c <= 8 - p.cols; c += 1) {
        if (Engine.canPlace(g.board, p, r, c)) out.push({ i, r, c, p });
      }
    }
  }
  return out;
}

function lcg(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// algaja: juhuslik käik. tavaline: rida täitev käik, kui on, muidu juhuslik.
function botMoves(kind, games) {
  let total = 0;
  for (let s = 1; s <= games; s += 1) {
    const g = Engine.createGame(s * 104729 + 5);
    const rand = lcg(s * 31 + 7);
    let guard = 0;
    while (!g.over && guard < 3000) {
      guard += 1;
      let ms = allMoves(g);
      if (kind === 'tavaline') {
        const cl = ms.filter((m) => Engine.lineClears(g.board, m.p, m.r, m.c).count > 0);
        if (cl.length) ms = cl;
      }
      const m = ms[Math.floor(rand() * ms.length)];
      Engine.place(g, m.i, m.r, m.c);
    }
    total += g.moves;
  }
  return total / games;
}

test('raskus: algaja robot 25 kuni 40 käiku, tavaline 50 kuni 90 käiku', () => {
  const beginner = botMoves('algaja', 200);
  const normal = botMoves('tavaline', 200);
  console.log(`       algaja ${beginner.toFixed(1)} käiku, tavaline ${normal.toFixed(1)} käiku`);
  assert.ok(beginner >= 25 && beginner <= 40, 'algaja ' + beginner);
  assert.ok(normal >= 50 && normal <= 90, 'tavaline ' + normal);
});

test('esimesed 10 käiku: väikesed ja keskmised kujundid (alla 5 ruudu) on selgelt ülekaalus', () => {
  let small = 0;
  let all = 0;
  for (let s = 1; s <= 100; s += 1) {
    const board = Array.from({ length: 8 }, () => Array(8).fill(0));
    for (let n = 0; n < 5; n += 1) {
      const tray = Engine.nextPieces(board, { rng: s * 977 + n, moves: n });
      for (const p of tray) {
        all += 1;
        if (p.size <= 4) small += 1;
      }
    }
  }
  assert.ok(small / all > 0.9, 'väikeseid ' + small / all);
});

test('üle 60% täis laual tulevad rida täitvad kujundid sagedamini, kuid mitte alati', () => {
  const board = Array.from({ length: 8 }, () => Array(8).fill(0));
  // 6 täis rida (75%), kaks tühja rida all: 1x8 jooned täidavad rea, kuid mitte kõik kujundid
  for (let r = 0; r < 6; r += 1) for (let c = 0; c < 8; c += 1) board[r][c] = (c === 3 ? 0 : 1);
  const completing = (p) => {
    for (let r = 0; r <= 8 - p.rows; r += 1) {
      for (let c = 0; c <= 8 - p.cols; c += 1) {
        if (Engine.canPlace(board, p, r, c) && Engine.lineClears(board, p, r, c).count > 0) return true;
      }
    }
    return false;
  };
  const sparse = Array.from({ length: 8 }, () => Array(8).fill(0));
  sparse[0][0] = 1;
  let busy = 0;
  let calm = 0;
  let n = 0;
  for (let s = 1; s <= 300; s += 1) {
    for (const p of Engine.nextPieces(board, { rng: s * 131, moves: 60 })) {
      n += 1;
      if (completing(p)) busy += 1;
    }
    for (const p of Engine.nextPieces(sparse, { rng: s * 131, moves: 60 })) {
      if (completing(p)) calm += 1;
    }
  }
  assert.ok(busy > calm, 'täis laual ' + busy + ' vs tühjal ' + calm);
  assert.ok(busy < n, 'mitte alati');
});

test('kuni 500 mängu: pakkumises mahub alati vähemalt üks kujund', () => {
  for (let s = 1; s <= 150; s += 1) {
    const g = Engine.createGame(s * 6151);
    const rand = lcg(s);
    let guard = 0;
    while (!g.over && guard < 3000) {
      guard += 1;
      const ms = allMoves(g);
      const m = ms[Math.floor(rand() * ms.length)];
      const res = Engine.place(g, m.i, m.r, m.c);
      if (res.refilled) {
        const anyFits = Engine.PIECES.some((p) => Engine.fitsAny(g.board, p));
        if (anyFits) assert.equal(Engine.fitsAny(g.board, g.tray), true, 'seeme ' + s);
      }
    }
  }
});

console.log(`\nKõik ${passed} testi läbisid.`);
