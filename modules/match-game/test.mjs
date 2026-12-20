import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const dir = dirname(fileURLToPath(import.meta.url));
const sandbox = { Date, Math, Array, Object, Number, String, Set, Map };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

vm.runInContext(readFileSync(join(dir, 'match-engine.js'), 'utf8'), sandbox, { filename: 'match-engine.js' });

const Engine = sandbox.AdModules.MatchEngine;

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log('  ok  ' + name);
}

function makeGrid(pattern) {
  // pattern: 8 rida, igas 7 numbrit (1..6)
  const board = [];
  for (let r = 0; r < Engine.ROWS; r += 1) {
    const row = [];
    for (let c = 0; c < Engine.COLS; c += 1) {
      row.push({ kind: pattern[r][c], type: null });
    }
    board.push(row);
  }
  return board;
}

function basePattern() {
  // Mustril pole ühtegi valmis 3-rida ega 3-veergu
  return [
    [1, 2, 3, 4, 5, 6, 1],
    [2, 3, 4, 5, 6, 1, 2],
    [3, 4, 5, 6, 1, 2, 3],
    [4, 5, 6, 1, 2, 3, 4],
    [5, 6, 1, 2, 3, 4, 5],
    [6, 1, 2, 3, 4, 5, 6],
    [1, 2, 3, 4, 5, 6, 1],
    [2, 3, 4, 5, 6, 1, 2]
  ];
}

function cloneBoard(board) {
  return board.map((row) => row.map((cell) => (cell ? { kind: cell.kind, type: cell.type } : null)));
}

function hasAnyMatch(board) {
  for (let r = 0; r < Engine.ROWS; r += 1) {
    for (let c = 0; c < Engine.COLS - 2; c += 1) {
      const k = board[r][c]?.kind;
      if (k >= 1 && board[r][c + 1]?.kind === k && board[r][c + 2]?.kind === k) return true;
    }
  }
  for (let c = 0; c < Engine.COLS; c += 1) {
    for (let r = 0; r < Engine.ROWS - 2; r += 1) {
      const k = board[r][c]?.kind;
      if (k >= 1 && board[r + 1][c]?.kind === k && board[r + 2][c]?.kind === k) return true;
    }
  }
  return false;
}

/**
 * Taastab laua algseisust ainult swap(a, b) tagastatud sammude põhjal.
 */
function replaySteps(initialBoard, a, b, steps) {
  const board = cloneBoard(initialBoard);
  const tmp = board[a.r][a.c];
  board[a.r][a.c] = board[b.r][b.c];
  board[b.r][b.c] = tmp;

  for (const step of steps) {
    // 1. Eemalda removed
    for (const rem of step.removed) {
      assert.ok(board[rem.r][rem.c] !== null, `Eemaldatav ruut (${rem.r},${rem.c}) ei tohi olla tühi`);
      assert.equal(board[rem.r][rem.c].kind, rem.kind);
      assert.equal(board[rem.r][rem.c].type, rem.type);
      board[rem.r][rem.c] = null;
    }

    // 2. Lisa created erikommid
    for (const cr of step.created) {
      board[cr.r][cr.c] = { kind: cr.kind, type: cr.type };
    }

    // 3. Kukkumised (falls)
    const moved = [];
    for (const f of step.falls) {
      const piece = board[f.from[0]][f.from[1]];
      assert.ok(piece !== null, `Kukkuv ruut (${f.from[0]},${f.from[1]}) peab olema olemas`);
      assert.equal(piece.kind, f.kind);
      assert.equal(piece.type, f.type);
      board[f.from[0]][f.from[1]] = null;
      moved.push({ to: f.to, piece });
    }
    for (const m of moved) {
      board[m.to[0]][m.to[1]] = m.piece;
    }

    // 4. Uued kommid (spawns)
    for (const sp of step.spawns) {
      assert.equal(board[sp.r][sp.c], null, `Uue kommi koht (${sp.r},${sp.c}) peab olema tühi`);
      assert.ok(sp.fromRow < 0, 'Uus komm peab kukkuma ülevalt (fromRow < 0)');
      board[sp.r][sp.c] = { kind: sp.kind, type: null };
    }
  }
  return board;
}

console.log('Kolm ritta testid:');

test('alglaud: 7x8, liigid taseme valikust, pole valmis ridu ja käik on olemas', () => {
  for (let lvl = 1; lvl <= 8; lvl += 1) {
    const st = Engine.createLevel(lvl, 100 + lvl);
    assert.equal(st.cols, 7);
    assert.equal(st.rows, 8);
    assert.equal(st.board.length, 8);
    for (let r = 0; r < 8; r += 1) {
      assert.equal(st.board[r].length, 7);
      for (let c = 0; c < 7; c += 1) {
        const p = st.board[r][c];
        assert.ok(p && st.kinds.includes(p.kind) && p.type === null);
      }
    }
    assert.equal(hasAnyMatch(st.board), false, `Tase ${lvl} alglaual ei tohi olla valmis ridu`);
    assert.equal(Engine.hasMoves(st), true, `Tase ${lvl} alglaual peab olema käik`);
    const hint = Engine.findHint(st);
    assert.ok(hint && hint.a && hint.b);
    if (lvl >= 5) {
      assert.ok(st.jellyTotal > 0, `Tase ${lvl} peab sisaldama tarretist`);
    } else {
      assert.equal(st.jellyTotal, 0, `Tase ${lvl} ei tohi sisaldada tarretist`);
    }
  }
});

test('vale vahetus: tühistub ja käiku ei kulu', () => {
  const st = Engine.createLevel(1, 1);
  st.board = makeGrid(basePattern());
  const beforeMoves = st.moves;
  const beforeBoard = cloneBoard(st.board);

  const res = Engine.swap(st, { r: 0, c: 0 }, { r: 0, c: 1 });
  assert.equal(res.ok, false);
  assert.equal(res.steps.length, 0);
  assert.equal(st.moves, beforeMoves);
  assert.deepEqual(st.board, beforeBoard);

  // Mitte-kõrvuti ruudud
  const resFar = Engine.swap(st, { r: 0, c: 0 }, { r: 2, c: 2 });
  assert.equal(resFar.ok, false);
  assert.equal(st.moves, beforeMoves);
});

test('3 reas annab 30 punkti, 4 reas 60 + triibuline, 5 reas 100 + vikerkaar', () => {
  // 3 reas
  const st3 = Engine.createLevel(1, 10);
  st3.board = makeGrid(basePattern());
  st3.board[3][1].kind = 1;
  st3.board[3][2].kind = 1;
  st3.board[3][3].kind = 2;
  st3.board[3][4].kind = 1;
  const r3 = Engine.swap(st3, { r: 3, c: 3 }, { r: 3, c: 4 });
  assert.equal(r3.ok, true);
  assert.equal(r3.steps[0].removed.length, 3);
  assert.equal(r3.steps[0].created.length, 0);
  assert.equal(r3.steps[0].gained, 30);

  // 4 reas (horisontaalne -> type 'h')
  const st4 = Engine.createLevel(1, 11);
  st4.board = makeGrid(basePattern());
  st4.board[4][0].kind = 6;
  st4.board[4][1].kind = 2;
  st4.board[4][2].kind = 2;
  st4.board[4][3].kind = 5;
  st4.board[4][4].kind = 2;
  st4.board[4][5].kind = 6;
  st4.board[3][3].kind = 2;
  const r4 = Engine.swap(st4, { r: 3, c: 3 }, { r: 4, c: 3 });
  assert.equal(r4.ok, true);
  assert.equal(r4.steps[0].removed.length, 4);
  assert.equal(r4.steps[0].created.length, 1);
  assert.equal(r4.steps[0].created[0].type, 'h');
  assert.equal(r4.steps[0].created[0].kind, 2);
  assert.equal(r4.steps[0].gained, 60);

  // 4 veerus (vertikaalne -> type 'v')
  const st4v = Engine.createLevel(1, 12);
  st4v.board = makeGrid(basePattern());
  st4v.board[0][3].kind = 5;
  st4v.board[1][3].kind = 3;
  st4v.board[2][3].kind = 3;
  st4v.board[3][3].kind = 6;
  st4v.board[4][3].kind = 3;
  st4v.board[5][3].kind = 5;
  st4v.board[3][2].kind = 3;
  const r4v = Engine.swap(st4v, { r: 3, c: 2 }, { r: 3, c: 3 });
  assert.equal(r4v.ok, true);
  assert.equal(r4v.steps[0].created.length, 1);
  assert.equal(r4v.steps[0].created[0].type, 'v');
  assert.equal(r4v.steps[0].gained, 60);

  // 5 reas -> vikerkaar
  const st5 = Engine.createLevel(1, 13);
  st5.board = makeGrid(basePattern());
  st5.board[5][1].kind = 4;
  st5.board[5][2].kind = 4;
  st5.board[5][3].kind = 1;
  st5.board[5][4].kind = 4;
  st5.board[5][5].kind = 4;
  st5.board[4][3].kind = 4;
  const r5 = Engine.swap(st5, { r: 4, c: 3 }, { r: 5, c: 3 });
  assert.equal(r5.ok, true);
  assert.equal(r5.steps[0].removed.length, 5);
  assert.equal(r5.steps[0].created.length, 1);
  assert.equal(r5.steps[0].created[0].type, 'rainbow');
  assert.equal(r5.steps[0].gained, 100);
});

test('L-kuju loob pommi ja annab 100 punkti', () => {
  const st = Engine.createLevel(1, 14);
  st.board = makeGrid(basePattern());
  // L-kuju nurgaga (4, 3): horisontaal (4,3),(4,4),(4,5) ja vertikaal (2,3),(3,3),(4,3)
  st.board[4][3].kind = 6;
  st.board[4][4].kind = 1;
  st.board[4][5].kind = 1;
  st.board[2][3].kind = 1;
  st.board[3][3].kind = 1;
  st.board[4][2].kind = 1;
  const res = Engine.swap(st, { r: 4, c: 2 }, { r: 4, c: 3 });
  assert.equal(res.ok, true);
  assert.equal(res.steps[0].created.length, 1);
  assert.equal(res.steps[0].created[0].type, 'bomb');
  assert.equal(res.steps[0].created[0].kind, 1);
  assert.equal(res.steps[0].gained, 100);
});

test('iga erikommi mõju: h, v, bomb, rainbow', () => {
  // Triibuline 'h' tühjendab kogu rea
  const sth = Engine.createLevel(1, 20);
  sth.board = makeGrid(basePattern());
  sth.board[3][1] = { kind: 1, type: 'h' };
  sth.board[3][2] = { kind: 1, type: null };
  sth.board[3][3] = { kind: 5, type: null };
  sth.board[3][4] = { kind: 1, type: null };
  const rh = Engine.swap(sth, { r: 3, c: 3 }, { r: 3, c: 4 });
  assert.equal(rh.ok, true);
  const removedRow3 = rh.steps[0].removed.filter((x) => x.r === 3);
  assert.equal(removedRow3.length, 7, 'Triibuline h peab tühjendama kogu 7-ruudulise rea');

  // Triibuline 'v' tühjendab kogu veeru
  const stv = Engine.createLevel(1, 21);
  stv.board = makeGrid(basePattern());
  stv.board[3][2] = { kind: 2, type: 'v' };
  stv.board[3][3] = { kind: 2, type: null };
  stv.board[3][4] = { kind: 6, type: null };
  stv.board[3][5] = { kind: 2, type: null };
  const rv = Engine.swap(stv, { r: 3, c: 4 }, { r: 3, c: 5 });
  assert.equal(rv.ok, true);
  const removedCol2 = rv.steps[0].removed.filter((x) => x.c === 2);
  assert.equal(removedCol2.length, 8, 'Triibuline v peab tühjendama kogu 8-ruudulise veeru');

  // Pomm tühjendab 3x3
  const stb = Engine.createLevel(1, 22);
  stb.board = makeGrid(basePattern());
  stb.board[4][3] = { kind: 3, type: 'bomb' };
  stb.board[4][4] = { kind: 3, type: null };
  stb.board[4][5] = { kind: 1, type: null };
  stb.board[4][6] = { kind: 3, type: null };
  const rb = Engine.swap(stb, { r: 4, c: 5 }, { r: 4, c: 6 });
  assert.equal(rb.ok, true);
  // 3x3 ümber (4,3) on 9 ruutu + (4,5) = 10 ruutu
  assert.equal(rb.steps[0].removed.length, 10);

  // Vikerkaar + tavaline eemaldab kõik seda liiki
  const str = Engine.createLevel(1, 23);
  str.board = makeGrid(basePattern());
  str.board[2][2] = { kind: 0, type: 'rainbow' };
  const targetKind = str.board[2][3].kind;
  let expectedCount = 1; // vikerkaar ise
  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 7; c += 1) {
      if (str.board[r][c].kind === targetKind) expectedCount += 1;
    }
  }
  const rr = Engine.swap(str, { r: 2, c: 2 }, { r: 2, c: 3 });
  assert.equal(rr.ok, true);
  assert.equal(rr.steps[0].removed.length, expectedCount);
});

test('kahe erikommi ühendamine', () => {
  // h + v -> rist (rida + veerg = 7 + 8 - 1 = 14)
  const s1 = Engine.createLevel(1, 30);
  s1.board = makeGrid(basePattern());
  s1.board[3][2] = { kind: 1, type: 'h' };
  s1.board[3][3] = { kind: 2, type: 'v' };
  const r1 = Engine.swap(s1, { r: 3, c: 2 }, { r: 3, c: 3 });
  assert.equal(r1.ok, true);
  assert.equal(r1.steps[0].removed.length, 14);

  // triibuline + pomm -> 3 rida ja 3 veergu (3*7 + 3*8 - 9 = 36)
  const s2 = Engine.createLevel(1, 31);
  s2.board = makeGrid(basePattern());
  s2.board[3][2] = { kind: 1, type: 'h' };
  s2.board[3][3] = { kind: 2, type: 'bomb' };
  const r2 = Engine.swap(s2, { r: 3, c: 2 }, { r: 3, c: 3 });
  assert.equal(r2.ok, true);
  assert.equal(r2.steps[0].removed.length, 36);

  // pomm + pomm -> 5x5 = 25
  const s3 = Engine.createLevel(1, 32);
  s3.board = makeGrid(basePattern());
  s3.board[4][2] = { kind: 1, type: 'bomb' };
  s3.board[4][3] = { kind: 2, type: 'bomb' };
  const r3 = Engine.swap(s3, { r: 4, c: 2 }, { r: 4, c: 3 });
  assert.equal(r3.ok, true);
  assert.equal(r3.steps[0].removed.length, 25);

  // vikerkaar + vikerkaar -> kogu laud 56
  const s4 = Engine.createLevel(1, 33);
  s4.board = makeGrid(basePattern());
  s4.board[3][2] = { kind: 0, type: 'rainbow' };
  s4.board[3][3] = { kind: 0, type: 'rainbow' };
  const r4 = Engine.swap(s4, { r: 3, c: 2 }, { r: 3, c: 3 });
  assert.equal(r4.ok, true);
  assert.equal(r4.steps[0].removed.length, 56);

  // vikerkaar + pomm -> plahvatab iga sihtliigi juures
  const s5 = Engine.createLevel(1, 34);
  s5.board = makeGrid(basePattern());
  s5.board[3][2] = { kind: 0, type: 'rainbow' };
  s5.board[3][3] = { kind: 4, type: 'bomb' };
  const r5 = Engine.swap(s5, { r: 3, c: 2 }, { r: 3, c: 3 });
  assert.equal(r5.ok, true);
  assert.ok(r5.steps[0].removed.length > 20);
});

test('ahelreaktsioon ja kordaja (n-s samm korrutab n-ga)', () => {
  const st = Engine.createLevel(1, 40);
  st.board = makeGrid(basePattern());
  // Alumine rida 7: (7,2)=1, (7,3)=1, (7,4)=5, (7,5)=1 -> kaovad (7,2),(7,3),(7,4)
  // Nende peal: (6,2)=6, (6,3)=6, (6,4)=6 -> kukuvad ritta 7 ja moodustavad 2. sammu (chain=2, 30*2=60)
  st.board[7][2].kind = 1;
  st.board[7][3].kind = 1;
  st.board[7][4].kind = 5;
  st.board[7][5].kind = 1;
  st.board[6][2].kind = 6;
  st.board[6][3].kind = 6;
  st.board[6][4].kind = 3; // et algul rida 6 poleks valmis
  st.board[5][4].kind = 6; // kukub (6,4) kohale? Ei, (7,4) kaob, nii et (6,4) kukub (7,4)!
  // Teeme nii, et (6,2)=6, (6,3)=6 ja (7,1)=6 -> pärast (7,2) ja (7,3) kadumist kukuvad (6,2),(6,3) ritta 7 -> (7,1),(7,2),(7,3) on 6!
  st.board[7][1].kind = 6;
  st.board[6][2].kind = 6;
  st.board[6][3].kind = 6;
  st.board[6][4].kind = 2;

  const res = Engine.swap(st, { r: 7, c: 4 }, { r: 7, c: 5 });
  assert.equal(res.ok, true);
  assert.ok(res.steps.length >= 2, 'Peab tekkima vähemalt 2-sammuline ahel');
  assert.equal(res.steps[0].chain, 1);
  assert.equal(res.steps[0].gained, 30);
  assert.equal(res.steps[1].chain, 2);
  assert.equal(res.steps[1].gained, 60);
  assert.ok(st.bestChain >= 2);
});

test('sammude järgi taastatud laud võrdub tegeliku lauaga', () => {
  let verifiedSwaps = 0;
  for (let seed = 1; seed <= 12; seed += 1) {
    const st = Engine.createLevel(((seed - 1) % 8) + 1, seed * 97);
    for (let turn = 0; turn < 15 && !Engine.isWon(st) && !Engine.isLost(st); turn += 1) {
      const hint = Engine.findHint(st);
      if (!hint) break;
      const before = cloneBoard(st.board);
      const res = Engine.swap(st, hint.a, hint.b);
      assert.equal(res.ok, true);
      if (!res.shuffled) {
        const replayed = replaySteps(before, hint.a, hint.b, res.steps);
        assert.deepEqual(replayed, cloneBoard(st.board), `Seeme ${seed}, käik ${turn}: taastatud laud ei klapi`);
        verifiedSwaps += 1;
      }
    }
  }
  assert.ok(verifiedSwaps >= 100, `Kontrolliti liiga vähe käike: ${verifiedSwaps}`);
});

test('segamine: käikudeta laud segatakse ilma valmis ridadeta ja käik tekib', () => {
  const st = Engine.createLevel(1, 55);
  // Muster, kus pole ei valmis ridu ega ühtegi lubatud käiku
  const deadPattern = [
    [1, 2, 3, 4, 5, 6, 1],
    [4, 5, 6, 1, 2, 3, 4],
    [1, 2, 3, 4, 5, 6, 1],
    [4, 5, 6, 1, 2, 3, 4],
    [1, 2, 3, 4, 5, 6, 1],
    [4, 5, 6, 1, 2, 3, 4],
    [1, 2, 3, 4, 5, 6, 1],
    [4, 5, 6, 1, 2, 3, 4]
  ];
  st.board = makeGrid(deadPattern);
  assert.equal(hasAnyMatch(st.board), false);
  assert.equal(Engine.hasMoves(st), false, 'Kontroll-laual ei tohi olla käike');

  Engine.shuffle(st);
  assert.equal(hasAnyMatch(st.board), false, 'Pärast segamist ei tohi olla valmis ridu');
  assert.equal(Engine.hasMoves(st), true, 'Pärast segamist peab olema vähemalt üks käik');
});

test('tarretis kaob, kui selle peal toimub kadumine, ja on osa eesmärgist', () => {
  const st = Engine.createLevel(5, 60);
  st.board = makeGrid(basePattern());
  const beforeJelly = st.jellyRemaining;
  assert.ok(beforeJelly > 0);
  // Tase 5 tarretis on (3,2),(3,3),(3,4),(4,2),(4,3),(4,4)
  assert.equal(st.jelly[3][2], 1);
  assert.equal(st.jelly[3][3], 1);
  assert.equal(st.jelly[3][4], 1);

  st.board[3][2].kind = 2;
  st.board[3][3].kind = 2;
  st.board[3][4].kind = 5;
  st.board[3][5].kind = 2;
  const res = Engine.swap(st, { r: 3, c: 4 }, { r: 3, c: 5 });
  assert.equal(res.ok, true);
  assert.equal(st.jelly[3][2], 0);
  assert.equal(st.jelly[3][3], 0);
  assert.equal(st.jelly[3][4], 0);
  assert.equal(res.steps[0].jelly.length, 3);
  assert.equal(st.jellyRemaining, beforeJelly - 3);

  // Kui kommi eesmärgid on 0, aga tarretis alles, pole tase veel võidetud
  for (const t of st.targets) t.remaining = 0;
  assert.equal(Engine.isWon(st), false);
  st.jellyRemaining = 0;
  assert.equal(Engine.isWon(st), true);
  assert.equal(Engine.calcLevelScore(st), st.score + st.moves * 50);
});

test('sama seeme annab identse mängu', () => {
  function run(seed) {
    const st = Engine.createLevel(5, seed);
    const log = [];
    for (let i = 0; i < 15 && !Engine.isWon(st) && !Engine.isLost(st); i += 1) {
      const h = Engine.findHint(st);
      if (!h) break;
      const res = Engine.swap(st, h.a, h.b);
      log.push(`${h.a.r},${h.a.c}-${h.b.r},${h.b.c}:${res.steps.length}:${st.score}`);
    }
    return { score: st.score, moves: st.moves, jellyRemaining: st.jellyRemaining, log };
  }
  const a = run('komm-seeme-2026');
  const b = run('komm-seeme-2026');
  assert.deepEqual(a, b);
  assert.ok(a.log.length > 0);
});

// Ahne roboti simulatsioon: 200 mängu iga taseme kohta
function cloneStateForSim(st) {
  return {
    level: st.level,
    seed: st.seed,
    rng: st.rng,
    cols: st.cols,
    rows: st.rows,
    moves: st.moves,
    maxMoves: st.maxMoves,
    score: st.score,
    bestChain: st.bestChain,
    targets: st.targets.map((t) => ({ kind: t.kind, total: t.total, remaining: t.remaining })),
    jelly: st.jelly.map((row) => row.slice()),
    jellyTotal: st.jellyTotal,
    jellyRemaining: st.jellyRemaining,
    board: cloneBoard(st.board)
  };
}

function greedyMove(st) {
  const b = st.board;
  const needKind = new Array(Engine.KINDS + 1).fill(0);
  for (const t of st.targets) {
    if (t.remaining > 0) needKind[t.kind] = t.remaining;
  }

  let best = null;
  let bestVal = -1;

  for (let r = 0; r < Engine.ROWS; r += 1) {
    for (let c = 0; c < Engine.COLS; c += 1) {
      const dirs = [];
      if (c + 1 < Engine.COLS) dirs.push([r, c + 1]);
      if (r + 1 < Engine.ROWS) dirs.push([r + 1, c]);

      for (const [nr, nc] of dirs) {
        const p1 = b[r][c];
        const p2 = b[nr][nc];
        if (!p1 || !p2) continue;

        // Kiire eelkontroll enne simuleerimist
        const isSpec = (p1.type && p2.type) || p1.type === 'rainbow' || p2.type === 'rainbow';
        if (!isSpec) {
          if (p1.kind === p2.kind) continue;
          b[r][c] = p2;
          b[nr][nc] = p1;
          const ok = hasAnyMatch(b);
          b[r][c] = p1;
          b[nr][nc] = p2;
          if (!ok) continue;
        }

        // Hinda esimest sammu koopial (ilma tuleviku juhuslikke kukkumisi "piilumata")
        const sim = cloneStateForSim(st);
        const res = Engine.swap(sim, { r, c }, { r: nr, c: nc });
        if (!res.ok) continue;

        const step0 = res.steps[0];
        let val = 0;
        // Tarretise puhastamine on kõrgeima prioriteediga
        val += step0.jelly.length * 45;
        // Vajalike kommide kogumine
        for (const rem of step0.removed) {
          if (rem.kind >= 1 && needKind[rem.kind] > 0) {
            val += 18;
          } else {
            val += 1;
          }
        }
        // Erikommide loomine ja käivitamine
        for (const cr of step0.created) {
          val += cr.type === 'rainbow' ? 50 : cr.type === 'bomb' ? 32 : 22;
        }
        if (isSpec) val += 25;
        // Eelistame alumisi käike (tekitavad rohkem ahelreaktsioone)
        val += r * 0.5;

        if (val > bestVal) {
          bestVal = val;
          best = { a: { r, c }, b: { r: nr, c: nc } };
        }
      }
    }
  }
  return best;
}

test('lõpuvaatemäng: iga käik annab 50 punkti, käigud saavad otsa ja laud jääb täis', () => {
  for (let seed = 1; seed <= 300; seed += 1) {
    const st = Engine.createLevel(1 + (seed % 8), seed);
    assert.equal(Engine.finale(st).steps.length, 0, 'Võitmata tasemel lõppu ei ole');
    st.targets.forEach((t) => { t.remaining = 0; });
    st.jellyRemaining = 0;
    st.jelly.forEach((row) => row.fill(0));
    st.moves = seed % 23;
    const before = st.score;
    const moves = st.moves;
    const fin = Engine.finale(st);
    assert.equal(fin.converted.length, moves);
    assert.equal(fin.bonus, moves * Engine.MOVE_BONUS);
    assert.equal(st.score - before, moves * Engine.MOVE_BONUS);
    assert.equal(fin.steps.reduce((a, x) => a + x.gained, 0), moves * Engine.MOVE_BONUS);
    assert.ok(fin.steps.length <= moves);
    assert.equal(st.moves, 0);
    assert.ok(Engine.isWon(st) && !Engine.isLost(st));
    st.board.forEach((row) => row.forEach((p) => assert.ok(p && !p.bonus)));
  }
});

test('lagrits annab käigu juurde, hapu mari topeltpunktid, uued kommid tulevad taseme valikust', () => {
  let lag = 0;
  let hapu = 0;
  for (let lvl = 1; lvl <= Engine.LEVELS.length; lvl += 1) {
    for (let seed = 1; seed <= 25; seed += 1) {
      const st = Engine.createLevel(lvl, seed);
      while (!Engine.isWon(st) && !Engine.isLost(st)) {
        const hint = Engine.findHint(st);
        const board = st.board.map((row) => row.map((p) => ({ ...p })));
        const moves = st.moves;
        const res = Engine.swap(st, hint.a, hint.b);
        assert.equal(st.moves, moves - 1 + res.steps.reduce((a, s) => a + (s.extraMoves || 0), 0));
        st.board.forEach((row) => row.forEach((p) => assert.ok(p.type === 'rainbow' || st.kinds.includes(p.kind))));
        const first = res.steps[0];
        const plain = first.removed.length === 3 && first.removed.every((p) => p.kind === first.removed[0].kind && !p.type);
        if (plain && !board[hint.a.r][hint.a.c].type && !board[hint.b.r][hint.b.c].type) {
          const k = first.removed[0].kind;
          assert.equal(first.gained, k === Engine.HAPU ? 60 : 30);
          assert.equal(first.extraMoves, k === Engine.LAGRITS ? 1 : 0);
          if (k === Engine.LAGRITS) lag += 1;
          if (k === Engine.HAPU) hapu += 1;
        }
      }
    }
  }
  assert.ok(lag > 20 && hapu > 20);
  assert.equal(Engine.LEVELS.length, 12);
});

test('lühike kampaania: kolm taset, kuldpaber teisel', () => {
  assert.equal(Engine.SHORT_LEVELS.length, 3);
  Engine.SHORT_LEVELS.forEach((cfg, i) => {
    const st = Engine.createLevel(i + 1, 5, Engine.SHORT_LEVELS);
    assert.equal(st.level, i + 1);
    assert.equal(st.moves, cfg.moves);
    assert.equal(st.jellyTotal > 0, i > 0);
  });
});

test('ahne robot 200 mängu taseme kohta: võiduprotsendid õiges vahemikus', () => {
  const RUNS = 200;
  const rows = [];
  for (let lvl = 1; lvl <= 8; lvl += 1) {
    let wins = 0;
    let totalMovesUsed = 0;
    for (let s = 1; s <= RUNS; s += 1) {
      const st = Engine.createLevel(lvl, lvl * 10000 + s * 37);
      let guard = 0;
      while (!Engine.isWon(st) && !Engine.isLost(st) && guard < 100) {
        guard += 1;
        const move = greedyMove(st);
        if (!move) break;
        const res = Engine.swap(st, move.a, move.b);
        assert.equal(res.ok, true);
      }
      if (Engine.isWon(st)) wins += 1;
      totalMovesUsed += st.maxMoves - st.moves;
    }
    const pct = (wins / RUNS) * 100;
    const cfg = Engine.LEVELS[lvl - 1];
    rows.push({ level: lvl, moves: cfg.moves, pct, avgUsed: totalMovesUsed / RUNS });
  }

  console.log('\n       Tase | Käike | Võidu % | Keskm. käike');
  console.log('       -----+-------+---------+-------------');
  for (const row of rows) {
    console.log(
      `       ${String(row.level).padStart(4)} | ${String(row.moves).padStart(5)} | ${row.pct.toFixed(1).padStart(6)}% | ${row.avgUsed.toFixed(1).padStart(12)}`
    );
  }
  console.log('');

  for (const row of rows) {
    if (row.level <= 2) {
      assert.ok(row.pct > 90, `Tase ${row.level}: võidu% ${row.pct.toFixed(1)}% peab olema > 90%`);
    } else if (row.level <= 5) {
      assert.ok(row.pct > 65, `Tase ${row.level}: võidu% ${row.pct.toFixed(1)}% peab olema > 65%`);
    } else {
      assert.ok(
        row.pct >= 45 && row.pct <= 95,
        `Tase ${row.level}: võidu% ${row.pct.toFixed(1)}% peab olema 45-95%`
      );
    }
  }
});

console.log(`\nKõik ${passed} testi läbisid.`);
