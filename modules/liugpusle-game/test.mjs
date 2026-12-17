import fs from 'fs';
import path from 'path';
import vm from 'vm';
import assert from 'assert';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/*
 * Laeb mootori ja kasutajaliidese mooduli puhtasse VM konteksti ilma väliste teekideta.
 */
function loadModulesInVm() {
  const enginePath = path.join(__dirname, 'liugpusle-engine.js');
  const gamePath = path.join(__dirname, 'liugpusle-game.js');
  const cssPath = path.join(__dirname, 'liugpusle-game.css');

  const engineCode = fs.readFileSync(enginePath, 'utf8');
  const gameCode = fs.readFileSync(gamePath, 'utf8');
  const cssCode = fs.readFileSync(cssPath, 'utf8');

  const sandbox = {
    AdModules: {},
    Date: Date,
    Math: Math,
    Number: Number,
    String: String,
    Array: Array,
    Boolean: Boolean,
    Object: Object,
    Error: Error
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;

  const context = vm.createContext(sandbox);
  vm.runInContext(engineCode, context, { filename: 'liugpusle-engine.js' });
  vm.runInContext(gameCode, context, { filename: 'liugpusle-game.js' });

  return {
    Engine: sandbox.AdModules.LiugpusleEngine,
    Game: sandbox.AdModules.LiugpusleGame,
    sources: {
      engineCode: engineCode,
      gameCode: gameCode,
      cssCode: cssCode
    }
  };
}

/*
 * Sõltumatu permutatsiooni paarsuse kontroll 4x4 liugpusle jaoks.
 * Lahendatud seisus on inversioone 0 ja tühi koht (0) asub 0-põhises reas 3,
 * seega iga lahendatav seis rahuldab tingimust (inversioonid + tühiRida) % 2 === 1.
 */
function checkParitySolvable(board) {
  if (!Array.isArray(board) || board.length !== 16) {
    return false;
  }
  const seen = new Uint8Array(16);
  let emptyRow = -1;
  for (let i = 0; i < 16; i += 1) {
    const v = board[i];
    if (!Number.isInteger(v) || v < 0 || v > 15 || seen[v] === 1) {
      return false;
    }
    seen[v] = 1;
    if (v === 0) {
      emptyRow = i >> 2;
    }
  }
  let inversions = 0;
  for (let a = 0; a < 16; a += 1) {
    const va = board[a];
    if (va === 0) {
      continue;
    }
    for (let b = a + 1; b < 16; b += 1) {
      const vb = board[b];
      if (vb !== 0 && va > vb) {
        inversions += 1;
      }
    }
  }
  return ((inversions + emptyRow) & 1) === 1;
}

function verifyOutcomeShape(Engine, result) {
  assert.strictEqual(Object.isFrozen(result), true, 'Tulemusobjekt peab olema külmutatud');
  assert.strictEqual(result.module, Engine.MODULE_ID, 'Mooduli nimi peab olema liugpusle-game');
  assert.strictEqual(typeof result.score, 'number', 'Tulemuse score peab olema arv');
  assert.strictEqual(Number.isFinite(result.score) && result.score >= 0, true, 'Käikude arv peab olema mittenegatiivne');
  assert.strictEqual(typeof result.label, 'string', 'Tulemuse label peab olema sõne');
  assert.strictEqual(result.label.length > 0, true, 'Tulemuse label ei tohi olla tühi');
  assert.strictEqual(typeof result.prize, 'string', 'Tulemuse prize peab olema sõne');
  assert.strictEqual(result.prize.length > 0, true, 'Tulemuse prize ei tohi olla tühi');
  assert.strictEqual(typeof result.code, 'string', 'Sooduskood peab olema sõne');
  assert.strictEqual(result.code.trim().length > 0, true, 'Iga tulemus peab andma mittetühja koodi');
  assert.strictEqual(result.rewardCode, result.code, 'rewardCode peab võrduma code väärtusega');
  assert.strictEqual(typeof result.note, 'string', 'Tulemuse note peab olema sõne');
  assert.strictEqual(typeof result.completed, 'boolean', 'Tulemuse completed peab olema tõeväärtus');
}

function medianOf(values) {
  const sorted = values.slice().sort(function (a, b) {
    return a - b;
  });
  const len = sorted.length;
  if (len === 0) {
    return 0;
  }
  const mid = len >> 1;
  if ((len & 1) === 1) {
    return sorted[mid];
  }
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

function formatPct(count, total) {
  return ((count / total) * 100).toFixed(1) + '%';
}

/*
 * Eelarvutatud tabelid 4x4 pusle täiusliku IDA* ja ahne lahendaja jaoks.
 * Kasutame kombineeritud lubatavat (admissible) heuristikat:
 *   h(S) = max(WD_rida, ID_rida) + max(WD_veerg, ID_veerg)
 * kus WD on Walking Distance (24 964 olekut) ja ID on Inversion Distance.
 */
const SOLVED_PACK_LO = 0x87654321;
const SOLVED_PACK_HI = 0x0fedcba9;

const NEIGHBOR_LIST = (function () {
  const list = [];
  for (let i = 0; i < 16; i += 1) {
    const r = i >> 2;
    const c = i & 3;
    const adj = [];
    if (r > 0) {
      adj.push(i - 4);
    }
    if (r < 3) {
      adj.push(i + 4);
    }
    if (c > 0) {
      adj.push(i - 1);
    }
    if (c < 3) {
      adj.push(i + 1);
    }
    list.push(adj);
  }
  return list;
})();

const TRANSPOSE_IDX = new Uint8Array(16);
for (let i = 0; i < 16; i += 1) {
  TRANSPOSE_IDX[i] = ((i & 3) << 2) | (i >> 2);
}

const TILE_GOAL_ROW = new Uint8Array(16);
const TILE_GOAL_COL = new Uint8Array(16);
const COL_RANK = new Uint8Array(16);
for (let t = 1; t < 16; t += 1) {
  const gr = (t - 1) >> 2;
  const gc = (t - 1) & 3;
  TILE_GOAL_ROW[t] = gr;
  TILE_GOAL_COL[t] = gc;
  COL_RANK[t] = gc * 4 + gr;
}

const ID_TABLE = new Uint8Array(106);
for (let inv = 0; inv <= 105; inv += 1) {
  ID_TABLE[inv] = ((inv / 3) | 0) + (inv % 3);
}

function encodeWdCounts(counts, emptyLine) {
  let hi = emptyLine;
  for (let r = 0; r < 2; r += 1) {
    for (let g = 0; g < 4; g += 1) {
      hi = hi * 8 + counts[r * 4 + g];
    }
  }
  let lo = 0;
  for (let r = 2; r < 4; r += 1) {
    for (let g = 0; g < 4; g += 1) {
      lo = lo * 8 + counts[r * 4 + g];
    }
  }
  return hi * 16777216 + lo;
}

function buildWalkingDistanceTables() {
  const stateMap = new Map();
  const stateCounts = [];
  const stateEmpty = [];
  const distArr = [];
  const transitions = [];

  const startCounts = new Uint8Array([
    4, 0, 0, 0,
    0, 4, 0, 0,
    0, 0, 4, 0,
    0, 0, 0, 3
  ]);

  stateMap.set(encodeWdCounts(startCounts, 3), 0);
  stateCounts.push(startCounts);
  stateEmpty.push(3);
  distArr.push(0);
  transitions.push(new Int32Array(8).fill(-1));

  let head = 0;
  while (head < stateCounts.length) {
    const curId = head;
    head += 1;
    const curCounts = stateCounts[curId];
    const emptyLine = stateEmpty[curId];
    const curDist = distArr[curId];
    const curTrans = transitions[curId];

    for (let dir = 0; dir < 2; dir += 1) {
      const nextEmpty = dir === 0 ? emptyLine - 1 : emptyLine + 1;
      if (nextEmpty < 0 || nextEmpty > 3) {
        continue;
      }
      for (let g = 0; g < 4; g += 1) {
        const srcOffset = nextEmpty * 4 + g;
        if (curCounts[srcOffset] === 0) {
          continue;
        }
        const nextCounts = curCounts.slice();
        nextCounts[srcOffset] -= 1;
        nextCounts[emptyLine * 4 + g] += 1;

        const key = encodeWdCounts(nextCounts, nextEmpty);
        let nextId = stateMap.get(key);
        if (nextId === undefined) {
          nextId = stateCounts.length;
          stateMap.set(key, nextId);
          stateCounts.push(nextCounts);
          stateEmpty.push(nextEmpty);
          distArr.push(curDist + 1);
          transitions.push(new Int32Array(8).fill(-1));
        }
        curTrans[dir * 4 + g] = nextId;
      }
    }
  }

  const total = stateCounts.length;
  const wdDist = new Uint8Array(total);
  const wdNext = new Int32Array(total * 8);
  for (let i = 0; i < total; i += 1) {
    wdDist[i] = distArr[i];
    wdNext.set(transitions[i], i * 8);
  }

  return {
    count: total,
    stateMap: stateMap,
    wdDist: wdDist,
    wdNext: wdNext
  };
}

const WD = buildWalkingDistanceTables();

function computeBoardFeatures(board) {
  const rowCounts = new Uint8Array(16);
  const colCounts = new Uint8Array(16);
  const tBoard = new Uint8Array(16);
  let emptyIdx = -1;
  let emptyRow = 0;
  let emptyCol = 0;
  let packLo = 0;
  let packHi = 0;
  let manhattan = 0;

  for (let i = 0; i < 16; i += 1) {
    const tile = board[i];
    const r = i >> 2;
    const c = i & 3;
    tBoard[(c << 2) | r] = tile;

    if (i < 8) {
      packLo = (packLo | (tile << (i << 2))) >>> 0;
    } else {
      packHi = (packHi | (tile << ((i - 8) << 2))) >>> 0;
    }

    if (tile === 0) {
      emptyIdx = i;
      emptyRow = r;
      emptyCol = c;
    } else {
      const gr = TILE_GOAL_ROW[tile];
      const gc = TILE_GOAL_COL[tile];
      rowCounts[r * 4 + gr] += 1;
      colCounts[c * 4 + gc] += 1;
      manhattan += Math.abs(r - gr) + Math.abs(c - gc);
    }
  }

  let invRow = 0;
  let invCol = 0;
  for (let a = 0; a < 16; a += 1) {
    const va = board[a];
    if (va !== 0) {
      for (let b = a + 1; b < 16; b += 1) {
        const vb = board[b];
        if (vb !== 0 && va > vb) {
          invRow += 1;
        }
      }
    }
    const ta = tBoard[a];
    if (ta !== 0) {
      const ra = COL_RANK[ta];
      for (let b = a + 1; b < 16; b += 1) {
        const tb = tBoard[b];
        if (tb !== 0 && ra > COL_RANK[tb]) {
          invCol += 1;
        }
      }
    }
  }

  const rowState = WD.stateMap.get(encodeWdCounts(rowCounts, emptyRow));
  const colState = WD.stateMap.get(encodeWdCounts(colCounts, emptyCol));
  const hV = Math.max(WD.wdDist[rowState], ID_TABLE[invRow]);
  const hH = Math.max(WD.wdDist[colState], ID_TABLE[invCol]);

  return {
    tBoard: tBoard,
    emptyIdx: emptyIdx,
    packLo: packLo,
    packHi: packHi,
    rowState: rowState,
    colState: colState,
    invRow: invRow,
    invCol: invCol,
    manhattan: manhattan,
    heuristic: hV + hH
  };
}

/*
 * Täiuslik 4x4 liugpusle IDA* lahendaja koos täpse 64-bitise transpositsioonitabeliga.
 * Kogu 4x4 laud mahub täpselt 64 bitti (packLo + packHi), mistõttu räsipõrkeid ei teki.
 */
const TT_SIZE = 1 << 21;
const TT_MASK = TT_SIZE - 1;
const ttLo = new Uint32Array(TT_SIZE);
const ttHi = new Uint32Array(TT_SIZE);
const ttIter = new Uint32Array(TT_SIZE);
const ttBestG = new Uint8Array(TT_SIZE);
let globalIterStamp = 0;

const MAX_IDA_DEPTH = 90;
const bufNextIdx = new Uint8Array(MAX_IDA_DEPTH * 4);
const bufRowState = new Int32Array(MAX_IDA_DEPTH * 4);
const bufColState = new Int32Array(MAX_IDA_DEPTH * 4);
const bufInvRow = new Uint8Array(MAX_IDA_DEPTH * 4);
const bufInvCol = new Uint8Array(MAX_IDA_DEPTH * 4);
const bufH = new Uint8Array(MAX_IDA_DEPTH * 4);

function swapChildSlots(i, j) {
  let tmp = bufNextIdx[i];
  bufNextIdx[i] = bufNextIdx[j];
  bufNextIdx[j] = tmp;

  tmp = bufRowState[i];
  bufRowState[i] = bufRowState[j];
  bufRowState[j] = tmp;

  tmp = bufColState[i];
  bufColState[i] = bufColState[j];
  bufColState[j] = tmp;

  tmp = bufInvRow[i];
  bufInvRow[i] = bufInvRow[j];
  bufInvRow[j] = tmp;

  tmp = bufInvCol[i];
  bufInvCol[i] = bufInvCol[j];
  bufInvCol[j] = tmp;

  tmp = bufH[i];
  bufH[i] = bufH[j];
  bufH[j] = tmp;
}

function solveOptimalIDAStar(initialBoard) {
  const board = new Uint8Array(initialBoard);
  const feat = computeBoardFeatures(board);

  if (feat.packLo === SOLVED_PACK_LO && feat.packHi === SOLVED_PACK_HI) {
    return [];
  }

  const tBoard = feat.tBoard;
  const wdDist = WD.wdDist;
  const wdNext = WD.wdNext;

  let packLo = feat.packLo;
  let packHi = feat.packHi;
  let bound = feat.heuristic;
  if (((bound ^ feat.manhattan) & 1) !== 0) {
    bound += 1;
  }

  const pathMoves = new Uint8Array(MAX_IDA_DEPTH);
  let solvedDepth = -1;
  let currentIterId = 0;

  function dfs(g, curH, emptyIdx, prevEmpty, rowState, colState, invRow, invCol) {
    if (curH === 0 && packLo === SOLVED_PACK_LO && packHi === SOLVED_PACK_HI) {
      solvedDepth = g;
      return true;
    }

    let hash = (
      Math.imul(packLo ^ 0x9e3779b9, 0x85ebca6b) ^
      Math.imul(packHi ^ 0xc2b2ae35, 0xcc9e2d51)
    ) >>> 0;
    hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d) >>> 0;
    const slot = (hash ^ (hash >>> 15)) & TT_MASK;

    if (
      ttIter[slot] === currentIterId &&
      ttLo[slot] === packLo &&
      ttHi[slot] === packHi &&
      ttBestG[slot] <= g
    ) {
      return false;
    }

    ttIter[slot] = currentIterId;
    ttLo[slot] = packLo;
    ttHi[slot] = packHi;
    ttBestG[slot] = g;

    const nextG = g + 1;
    const adj = NEIGHBOR_LIST[emptyIdx];
    const base = g << 2;
    let count = 0;
    const tEmpty = TRANSPOSE_IDX[emptyIdx];

    for (let i = 0; i < adj.length; i += 1) {
      const nextIdx = adj[i];
      if (nextIdx === prevEmpty) {
        continue;
      }

      const tile = board[nextIdx];
      let nextRowState = rowState;
      let nextColState = colState;
      let nextInvRow = invRow;
      let nextInvCol = invCol;

      if (nextIdx === emptyIdx - 4) {
        nextRowState = wdNext[(rowState << 3) + TILE_GOAL_ROW[tile]];
        const b1 = board[emptyIdx - 3];
        const b2 = board[emptyIdx - 2];
        const b3 = board[emptyIdx - 1];
        nextInvRow += (b1 > tile ? 1 : -1) + (b2 > tile ? 1 : -1) + (b3 > tile ? 1 : -1);
      } else if (nextIdx === emptyIdx + 4) {
        nextRowState = wdNext[(rowState << 3) + 4 + TILE_GOAL_ROW[tile]];
        const b1 = board[emptyIdx + 1];
        const b2 = board[emptyIdx + 2];
        const b3 = board[emptyIdx + 3];
        nextInvRow += (b1 < tile ? 1 : -1) + (b2 < tile ? 1 : -1) + (b3 < tile ? 1 : -1);
      } else if (nextIdx === emptyIdx - 1) {
        nextColState = wdNext[(colState << 3) + TILE_GOAL_COL[tile]];
        const rt = COL_RANK[tile];
        const c1 = COL_RANK[tBoard[tEmpty - 3]];
        const c2 = COL_RANK[tBoard[tEmpty - 2]];
        const c3 = COL_RANK[tBoard[tEmpty - 1]];
        nextInvCol += (c1 > rt ? 1 : -1) + (c2 > rt ? 1 : -1) + (c3 > rt ? 1 : -1);
      } else {
        nextColState = wdNext[(colState << 3) + 4 + TILE_GOAL_COL[tile]];
        const rt = COL_RANK[tile];
        const c1 = COL_RANK[tBoard[tEmpty + 1]];
        const c2 = COL_RANK[tBoard[tEmpty + 2]];
        const c3 = COL_RANK[tBoard[tEmpty + 3]];
        nextInvCol += (c1 < rt ? 1 : -1) + (c2 < rt ? 1 : -1) + (c3 < rt ? 1 : -1);
      }

      const hV = wdDist[nextRowState] >= ID_TABLE[nextInvRow]
        ? wdDist[nextRowState]
        : ID_TABLE[nextInvRow];
      const hH = wdDist[nextColState] >= ID_TABLE[nextInvCol]
        ? wdDist[nextColState]
        : ID_TABLE[nextInvCol];
      const nextH = hV + hH;

      if (nextG + nextH > bound) {
        continue;
      }

      const pos = base + count;
      bufNextIdx[pos] = nextIdx;
      bufRowState[pos] = nextRowState;
      bufColState[pos] = nextColState;
      bufInvRow[pos] = nextInvRow;
      bufInvCol[pos] = nextInvCol;
      bufH[pos] = nextH;
      count += 1;
    }

    if (count === 2) {
      if (bufH[base + 1] < bufH[base]) {
        swapChildSlots(base, base + 1);
      }
    } else if (count === 3) {
      if (bufH[base + 1] < bufH[base]) {
        swapChildSlots(base, base + 1);
      }
      if (bufH[base + 2] < bufH[base + 1]) {
        swapChildSlots(base + 1, base + 2);
        if (bufH[base + 1] < bufH[base]) {
          swapChildSlots(base, base + 1);
        }
      }
    }

    const savedLo = packLo;
    const savedHi = packHi;

    for (let k = 0; k < count; k += 1) {
      const pos = base + k;
      const nextIdx = bufNextIdx[pos];
      const tile = board[nextIdx];
      const tNext = TRANSPOSE_IDX[nextIdx];

      board[emptyIdx] = tile;
      board[nextIdx] = 0;
      tBoard[tEmpty] = tile;
      tBoard[tNext] = 0;

      if (emptyIdx < 8) {
        packLo = (savedLo ^ (tile << (emptyIdx << 2))) >>> 0;
        packHi = savedHi;
      } else {
        packLo = savedLo;
        packHi = (savedHi ^ (tile << ((emptyIdx - 8) << 2))) >>> 0;
      }

      if (nextIdx < 8) {
        packLo = (packLo ^ (tile << (nextIdx << 2))) >>> 0;
      } else {
        packHi = (packHi ^ (tile << ((nextIdx - 8) << 2))) >>> 0;
      }

      pathMoves[g] = nextIdx;

      if (dfs(
        nextG,
        bufH[pos],
        nextIdx,
        emptyIdx,
        bufRowState[pos],
        bufColState[pos],
        bufInvRow[pos],
        bufInvCol[pos]
      )) {
        return true;
      }

      board[emptyIdx] = 0;
      board[nextIdx] = tile;
      tBoard[tEmpty] = 0;
      tBoard[tNext] = tile;
    }

    packLo = savedLo;
    packHi = savedHi;

    if (
      ttIter[slot] !== currentIterId ||
      ttLo[slot] !== packLo ||
      ttHi[slot] !== packHi ||
      g < ttBestG[slot]
    ) {
      ttIter[slot] = currentIterId;
      ttLo[slot] = packLo;
      ttHi[slot] = packHi;
      ttBestG[slot] = g;
    }

    return false;
  }

  while (bound <= 84) {
    globalIterStamp += 1;
    currentIterId = globalIterStamp;
    if (dfs(
      0,
      feat.heuristic,
      feat.emptyIdx,
      -1,
      feat.rowState,
      feat.colState,
      feat.invRow,
      feat.invCol
    )) {
      const result = new Array(solvedDepth);
      for (let i = 0; i < solvedDepth; i += 1) {
        result[i] = pathMoves[i];
      }
      return result;
    }
    bound += 2;
  }

  throw new Error('IDA* ei leidnud lahendust lubatud sügavuspiiris');
}

/*
 * Lühikeste seisude laiuti otsing (BFS) IDA* optimaalsuse ristkontrolliks.
 */
function solveExactBfsShort(Engine, startGame, maxDepth) {
  if (Engine.isSolved(startGame)) {
    return 0;
  }
  const visited = new Set();
  const startKey = startGame.board.join(',');
  visited.add(startKey);
  const queue = [{ game: startGame, depth: 0 }];
  let head = 0;

  while (head < queue.length) {
    const cur = queue[head];
    head += 1;
    if (cur.depth >= maxDepth) {
      continue;
    }
    const moves = Engine.getValidMoves(cur.game);
    for (let i = 0; i < moves.length; i += 1) {
      const nextGame = Engine.move(cur.game, moves[i]);
      if (Engine.isSolved(nextGame)) {
        return cur.depth + 1;
      }
      const key = nextGame.board.join(',');
      if (!visited.has(key)) {
        visited.add(key);
        queue.push({ game: nextGame, depth: cur.depth + 1 });
      }
    }
  }
  return -1;
}

/*
 * Robot 1: Juhuslik robot.
 * Valib igal sammul seemnepõhise juhuarvugeneraatoriga lubatud käigu.
 */
function playRandomBot(Engine, seed) {
  let game = Engine.createGame({ seed: seed });
  const rng = Engine.mulberry32('juhuslik-' + String(seed));

  while (!game.completed) {
    const valid = Engine.getValidMoves(game);
    const pick = valid[Math.floor(rng() * valid.length)];
    game = Engine.move(game, pick);
  }
  return game;
}

/*
 * Robot 2: Ahne robot (Manhattani kaugus).
 * Kasutab puhast ahnet parim-esimesena otsingut (Greedy Best-First Search),
 * kus eelistus sõltub Manhattani kaugusest f(n) = manhattanDistance(n).
 */
const GBFS_MAX_NODES = 40000;
const gbfsBoards = new Uint8Array(GBFS_MAX_NODES * 16);
const gbfsParent = new Int32Array(GBFS_MAX_NODES);
const gbfsMove = new Uint8Array(GBFS_MAX_NODES);
const gbfsEmpty = new Uint8Array(GBFS_MAX_NODES);
const gbfsDepth = new Uint16Array(GBFS_MAX_NODES);
const gbfsHeapNode = new Int32Array(GBFS_MAX_NODES);
const gbfsHeapScore = new Int32Array(GBFS_MAX_NODES);

const GBFS_VISITED_SIZE = 1 << 17;
const GBFS_VISITED_MASK = GBFS_VISITED_SIZE - 1;
const gbfsVisLo = new Uint32Array(GBFS_VISITED_SIZE);
const gbfsVisHi = new Uint32Array(GBFS_VISITED_SIZE);
const gbfsVisStamp = new Uint32Array(GBFS_VISITED_SIZE);
let gbfsStampCounter = 0;

function packBoard64Lo(board, offset) {
  let lo = 0;
  for (let i = 0; i < 8; i += 1) {
    lo = (lo | (board[offset + i] << (i << 2))) >>> 0;
  }
  return lo;
}

function packBoard64Hi(board, offset) {
  let hi = 0;
  for (let i = 0; i < 8; i += 1) {
    hi = (hi | (board[offset + 8 + i] << (i << 2))) >>> 0;
  }
  return hi;
}

function gbfsCheckAndMarkVisited(lo, hi, stamp) {
  let h = (Math.imul(lo ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(hi ^ 0xc2b2ae35, 0xcc9e2d51)) >>> 0;
  let slot = (h ^ (h >>> 15)) & GBFS_VISITED_MASK;
  for (let probe = 0; probe < 64; probe += 1) {
    if (gbfsVisStamp[slot] !== stamp) {
      gbfsVisStamp[slot] = stamp;
      gbfsVisLo[slot] = lo;
      gbfsVisHi[slot] = hi;
      return true;
    }
    if (gbfsVisLo[slot] === lo && gbfsVisHi[slot] === hi) {
      return false;
    }
    slot = (slot + 1) & GBFS_VISITED_MASK;
  }
  gbfsVisStamp[slot] = stamp;
  gbfsVisLo[slot] = lo;
  gbfsVisHi[slot] = hi;
  return true;
}

function findGreedyManhattanPlan(Engine, initialGame) {
  gbfsStampCounter += 1;
  const stamp = gbfsStampCounter;

  for (let i = 0; i < 16; i += 1) {
    gbfsBoards[i] = initialGame.board[i];
  }
  gbfsParent[0] = -1;
  gbfsMove[0] = 0;
  gbfsEmpty[0] = initialGame.emptyIndex;
  gbfsDepth[0] = 0;

  const startLo = packBoard64Lo(gbfsBoards, 0);
  const startHi = packBoard64Hi(gbfsBoards, 0);
  gbfsCheckAndMarkVisited(startLo, startHi, stamp);

  const startH = Engine.manhattanDistance(initialGame.board);
  if (startH === 0) {
    return [];
  }

  let nodeCount = 1;
  let heapSize = 0;

  function heapPush(nodeId, priority) {
    let idx = heapSize;
    heapSize += 1;
    gbfsHeapNode[idx] = nodeId;
    gbfsHeapScore[idx] = priority;
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (gbfsHeapScore[parent] <= priority) {
        break;
      }
      gbfsHeapNode[idx] = gbfsHeapNode[parent];
      gbfsHeapScore[idx] = gbfsHeapScore[parent];
      idx = parent;
    }
    gbfsHeapNode[idx] = nodeId;
    gbfsHeapScore[idx] = priority;
  }

  function heapPop() {
    const topNode = gbfsHeapNode[0];
    heapSize -= 1;
    if (heapSize > 0) {
      const lastNode = gbfsHeapNode[heapSize];
      const lastScore = gbfsHeapScore[heapSize];
      let idx = 0;
      const half = heapSize >> 1;
      while (idx < half) {
        let left = (idx << 1) + 1;
        const right = left + 1;
        if (right < heapSize && gbfsHeapScore[right] < gbfsHeapScore[left]) {
          left = right;
        }
        if (lastScore <= gbfsHeapScore[left]) {
          break;
        }
        gbfsHeapNode[idx] = gbfsHeapNode[left];
        gbfsHeapScore[idx] = gbfsHeapScore[left];
        idx = left;
      }
      gbfsHeapNode[idx] = lastNode;
      gbfsHeapScore[idx] = lastScore;
    }
    return topNode;
  }

  heapPush(0, (startH << 16));

  let bestNode = 0;
  let bestH = startH;
  let solvedNode = -1;

  while (heapSize > 0 && nodeCount < GBFS_MAX_NODES) {
    const curId = heapPop();
    const curOffset = curId << 4;
    const emptyIdx = gbfsEmpty[curId];
    const nextDepth = gbfsDepth[curId] + 1;
    const adj = NEIGHBOR_LIST[emptyIdx];

    for (let i = 0; i < adj.length; i += 1) {
      if (nodeCount >= GBFS_MAX_NODES) {
        break;
      }
      const nextIdx = adj[i];
      const childId = nodeCount;
      const childOffset = childId << 4;

      for (let c = 0; c < 16; c += 1) {
        gbfsBoards[childOffset + c] = gbfsBoards[curOffset + c];
      }
      const movedTile = gbfsBoards[childOffset + nextIdx];
      gbfsBoards[childOffset + emptyIdx] = movedTile;
      gbfsBoards[childOffset + nextIdx] = 0;

      const lo = packBoard64Lo(gbfsBoards, childOffset);
      const hi = packBoard64Hi(gbfsBoards, childOffset);
      if (!gbfsCheckAndMarkVisited(lo, hi, stamp)) {
        continue;
      }

      let h = 0;
      for (let c = 0; c < 16; c += 1) {
        const t = gbfsBoards[childOffset + c];
        if (t !== 0) {
          h += Math.abs((c >> 2) - TILE_GOAL_ROW[t]) + Math.abs((c & 3) - TILE_GOAL_COL[t]);
        }
      }

      gbfsParent[childId] = curId;
      gbfsMove[childId] = nextIdx;
      gbfsEmpty[childId] = nextIdx;
      gbfsDepth[childId] = nextDepth;
      nodeCount += 1;

      if (h < bestH) {
        bestH = h;
        bestNode = childId;
      }

      if (h === 0) {
        solvedNode = childId;
        break;
      }

      /* Puhas ahne Manhattani kauguse järjestus, võrdse h korral eelistame lühemat teed. */
      heapPush(childId, (h << 16) + nextDepth);
    }

    if (solvedNode !== -1) {
      break;
    }
  }

  let target = solvedNode !== -1 ? solvedNode : bestNode;
  const plan = [];
  while (target > 0) {
    plan.push(gbfsMove[target]);
    target = gbfsParent[target];
  }
  plan.reverse();
  return plan;
}

function playGreedyManhattanBot(Engine, seed) {
  let game = Engine.createGame({ seed: seed });
  const plan = findGreedyManhattanPlan(Engine, game);

  for (let i = 0; i < plan.length && !game.completed; i += 1) {
    game = Engine.move(game, plan[i]);
  }

  /* Kui otsingueelarve sai otsa enne 180 käiku, jätkame lokaalselt Manhattani kauguse järgi. */
  const visitedKeys = new Set();
  visitedKeys.add(game.board.join(','));
  while (!game.completed) {
    const valid = Engine.getValidMoves(game);
    let bestIdx = valid[0];
    let bestScore = Infinity;
    for (let j = 0; j < valid.length; j += 1) {
      const candidate = Engine.move(game, valid[j]);
      const key = candidate.board.join(',');
      const penalty = visitedKeys.has(key) ? 1000 : 0;
      const score = penalty + Engine.manhattanDistance(candidate);
      if (score < bestScore) {
        bestScore = score;
        bestIdx = valid[j];
      }
    }
    game = Engine.move(game, bestIdx);
    visitedKeys.add(game.board.join(','));
  }

  return game;
}

/*
 * Robot 3: Täiuslik robot (IDA*).
 * Leiab 4x4 laual 80 käiguga segatud seisu täpse lühima lahendustee.
 */
function playPerfectIdaBot(Engine, seed) {
  let game = Engine.createGame({ seed: seed });
  const optimalPlan = solveOptimalIDAStar(game.board);

  for (let i = 0; i < optimalPlan.length; i += 1) {
    assert.strictEqual(game.completed, false, 'Mäng ei tohi lõppeda enne optimaalse plaani lõppu');
    game = Engine.move(game, optimalPlan[i]);
  }

  assert.strictEqual(Engine.isSolved(game), true, 'IDA* plaan peab viima lahendatud seisuni');
  assert.strictEqual(game.moves, optimalPlan.length, 'Käikude arv peab klappima IDA* plaani pikkusega');
  return game;
}

/*
 * Abifunktsioon: mängib päris käikudega täpselt soovitud paarisarvulise käikude arvuni.
 * Kuna 80 käiguga segatud seisu optimaalne pikkus k on alati paarisarv (k <= 80),
 * saame teha alguses (sihtKäigud - k) / 2 edasi-tagasi sammu ja seejärel lahendada.
 */
function playToExactSolvedMoves(Engine, seed, targetMoves) {
  let game = Engine.createGame({ seed: seed });
  const optimalPlan = solveOptimalIDAStar(game.board);
  assert.strictEqual(targetMoves >= optimalPlan.length, true, 'Sihtkäikude arv peab olema vähemalt optimaalne pikkus');
  assert.strictEqual(((targetMoves - optimalPlan.length) & 1), 0, 'Käikude vahe peab olema paarisarv');

  const validStart = Engine.getValidMoves(game);
  let safeNeighbor = validStart[0];
  for (let i = 0; i < validStart.length; i += 1) {
    const probe = Engine.move(game, validStart[i]);
    if (!Engine.isSolved(probe)) {
      safeNeighbor = validStart[i];
      break;
    }
  }

  const originEmpty = game.emptyIndex;
  const extraPairs = (targetMoves - optimalPlan.length) >> 1;
  for (let p = 0; p < extraPairs; p += 1) {
    game = Engine.move(game, safeNeighbor);
    assert.strictEqual(game.completed, false, 'Vahesamm ei tohi mängu lõpetada');
    game = Engine.move(game, originEmpty);
    assert.strictEqual(game.completed, false, 'Tagasisamm ei tohi mängu lõpetada');
  }

  for (let m = 0; m < optimalPlan.length; m += 1) {
    game = Engine.move(game, optimalPlan[m]);
  }

  assert.strictEqual(game.moves, targetMoves, 'Lõplik käikude arv peab võrduma sihtväärtusega');
  assert.strictEqual(game.solved, true, 'Pusle peab olema lahendatud');
  assert.strictEqual(game.completed, true, 'Mäng peab olema lõppenud');
  return game;
}

/*
 * Käivitab kogu testikomplekti.
 */
function runAllTests() {
  console.log('=== Liugpusle 4x4 mooduli testid ===\n');

  const loaded = loadModulesInVm();
  const Engine = loaded.Engine;
  const Game = loaded.Game;

  /* 1. Mooduli leping ja vormindusreeglid */
  assert.ok(Engine, 'LiugpusleEngine peab olema registreeritud window.AdModules külge');
  assert.ok(Game, 'LiugpusleGame peab olema registreeritud window.AdModules külge');
  assert.strictEqual(Object.isFrozen(Engine), true, 'LiugpusleEngine peab olema Object.freeze abil külmutatud');
  assert.strictEqual(Object.isFrozen(Game), true, 'LiugpusleGame peab olema Object.freeze abil külmutatud');
  assert.strictEqual(typeof Game.mount, 'function', 'LiugpusleGame.mount peab olema funktsioon');

  const sourceEntries = Object.entries(loaded.sources);
  for (let i = 0; i < sourceEntries.length; i += 1) {
    const name = sourceEntries[i][0];
    const text = sourceEntries[i][1];
    assert.strictEqual(text.indexOf('\u2014'), -1, name + ' ei tohi sisaldada mõttekriipsu');
  }
  assert.strictEqual(loaded.sources.cssCode.indexOf('.lp-root') !== -1, true, 'CSS peab sisaldama .lp-root klassi');
  assert.strictEqual(loaded.sources.cssCode.indexOf('@container') !== -1, true, 'CSS peab kasutama @container päringuid');
  console.log('[KORRAS] Moodulite laadimine (fs.readFileSync + vm.runInContext) ja leping');

  /* 2. Determinism seemnega */
  const rngA = Engine.mulberry32('kampaania-2026');
  const rngB = Engine.mulberry32('kampaania-2026');
  for (let i = 0; i < 50; i += 1) {
    const valA = rngA();
    const valB = rngB();
    assert.strictEqual(valA, valB, 'mulberry32 peab sama seemnega andma täpselt sama jada');
    assert.strictEqual(valA >= 0 && valA < 1, true, 'mulberry32 väärtus peab jääma lõiku [0, 1)');
  }

  let detGame1 = Engine.createGame({ seed: 20261217 });
  let detGame2 = Engine.createGame({ seed: 20261217 });
  const detGameOther = Engine.createGame({ seed: 20261218 });
  assert.deepStrictEqual(detGame1.board, detGame2.board, 'Sama seeme peab looma identse mängulaua');
  assert.strictEqual(detGame1.emptyIndex, detGame2.emptyIndex, 'Tühja ruudu asukoht peab klappima');
  assert.notDeepStrictEqual(detGame1.board, detGameOther.board, 'Erinevad seemned peavad andma erineva seisu');

  for (let step = 0; step < 30; step += 1) {
    const moves1 = Engine.getValidMoves(detGame1);
    const moves2 = Engine.getValidMoves(detGame2);
    assert.deepStrictEqual(moves1, moves2, 'Lubatud käigud peavad igal sammul klappima');
    const chosen = moves1[step % moves1.length];
    detGame1 = Engine.move(detGame1, chosen);
    detGame2 = Engine.move(detGame2, chosen);
    assert.deepStrictEqual(detGame1.board, detGame2.board, 'Sama käigujada peab hoidma lauad identsena');
  }
  assert.deepStrictEqual(Engine.outcome(detGame1), Engine.outcome(detGame2), 'Lõpptulemus peab olema identne');
  console.log('[KORRAS] Seemne determinism (mulberry32 ja createGame)');

  /* 3. Reeglid ja oleku muutumatus */
  const ruleGame = Engine.createGame({ seed: 'reeglite-kontroll' });
  assert.strictEqual(Object.isFrozen(ruleGame), true, 'Mänguolek peab olema külmutatud');
  assert.strictEqual(Object.isFrozen(ruleGame.board), true, 'Mängulaud peab olema külmutatud');
  assert.strictEqual(ruleGame.moves, 0, 'Alguses peab käikude arv olema 0');
  assert.strictEqual(ruleGame.board[ruleGame.emptyIndex], 0, 'emptyIndex peab viitama väärtusele 0');

  assert.strictEqual(Engine.canMove(ruleGame, -1), false, 'Negatiivne indeks ei ole lubatud');
  assert.strictEqual(Engine.canMove(ruleGame, 16), false, 'Piirist väljas indeks ei ole lubatud');
  assert.strictEqual(Engine.canMove(ruleGame, 1.5), false, 'Mittetäisarvuline indeks ei ole lubatud');
  assert.strictEqual(Engine.canMove(ruleGame, ruleGame.emptyIndex), false, 'Tühja ruutu ennast ei saa liigutada');

  const unchanged = Engine.move(ruleGame, ruleGame.emptyIndex);
  assert.strictEqual(unchanged, ruleGame, 'Lubamatu käik peab tagastama sama mänguobjekti');

  const validForRule = Engine.getValidMoves(ruleGame);
  assert.strictEqual(validForRule.length >= 2 && validForRule.length <= 4, true, 'Lubatud käike peab olema 2 kuni 4');
  const firstMoveIdx = validForRule[0];
  const movedTileVal = ruleGame.board[firstMoveIdx];
  const afterOneMove = Engine.move(ruleGame, firstMoveIdx);

  assert.strictEqual(afterOneMove.moves, 1, 'Lubatud käik peab suurendama käikude arvu ühe võrra');
  assert.strictEqual(afterOneMove.emptyIndex, firstMoveIdx, 'Uus tühi ruut peab olema liigutatud plaadi kohal');
  assert.strictEqual(afterOneMove.board[ruleGame.emptyIndex], movedTileVal, 'Plaat peab liikuma endisele tühjale kohale');
  assert.strictEqual(afterOneMove.board[firstMoveIdx], 0, 'Plaadist vabanenud koht peab olema 0');
  assert.strictEqual(ruleGame.moves, 0, 'Algne mänguolek ei tohi muutuda');

  const solvedSample = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 0];
  assert.strictEqual(Engine.isSolved(solvedSample), true, 'Järjestatud laud peab olema lahendatud');
  assert.strictEqual(Engine.manhattanDistance(solvedSample), 0, 'Lahendatud laua Manhattani kaugus on 0');
  assert.strictEqual(Engine.isSolved([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 14, 0]), false);
  console.log('[KORRAS] Mängureeglid ja oleku muutumatus');

  /* 4. Äärmused, auhinnapiirid ja koodi garantii igal tulemusel */
  const exact90 = playToExactSolvedMoves(Engine, 101, 90);
  const out90 = Engine.outcome(exact90);
  verifyOutcomeShape(Engine, out90);
  assert.strictEqual(out90.code, 'PEAAUHIND', '90 käiguga lahendus peab andma peaauhinna');

  const exact92 = playToExactSolvedMoves(Engine, 101, 92);
  const out92 = Engine.outcome(exact92);
  verifyOutcomeShape(Engine, out92);
  assert.strictEqual(out92.code, 'LIUGPUSLE15', '92 käiguga lahendus peab andma −15% koodi');

  const exact130 = playToExactSolvedMoves(Engine, 102, 130);
  const out130 = Engine.outcome(exact130);
  verifyOutcomeShape(Engine, out130);
  assert.strictEqual(out130.code, 'LIUGPUSLE15', '130 käiguga lahendus peab andma −15% koodi');

  const exact132 = playToExactSolvedMoves(Engine, 102, 132);
  const out132 = Engine.outcome(exact132);
  verifyOutcomeShape(Engine, out132);
  assert.strictEqual(out132.code, 'LIUGPUSLE10', '132 käiguga lahendus peab andma −10% koodi');

  const exact180Solved = playToExactSolvedMoves(Engine, 103, 180);
  const out180Solved = Engine.outcome(exact180Solved);
  verifyOutcomeShape(Engine, out180Solved);
  assert.strictEqual(out180Solved.code, 'LIUGPUSLE10', '180. käigul lahendatud mäng peab andma −10% koodi');

  /* Mängime 180 käiku edasi-tagasi ilma lahendamata. */
  let exhaustedGame = Engine.createGame({ seed: 104 });
  const oscA = Engine.getValidMoves(exhaustedGame)[0];
  const oscB = exhaustedGame.emptyIndex;
  for (let step = 0; step < 90; step += 1) {
    exhaustedGame = Engine.move(exhaustedGame, oscA);
    exhaustedGame = Engine.move(exhaustedGame, oscB);
  }
  assert.strictEqual(exhaustedGame.moves, 180, 'Mäng peab jõudma 180 käiguni');
  assert.strictEqual(exhaustedGame.solved, false, 'Edasi-tagasi mäng ei tohi olla lahendatud');
  assert.strictEqual(exhaustedGame.completed, true, '180 käigu täitumisel peab mäng lõppema');
  assert.strictEqual(Engine.canMove(exhaustedGame, oscA), false, 'Pärast lõppu ei tohi ükski käik olla lubatud');
  assert.strictEqual(Engine.getValidMoves(exhaustedGame).length, 0, 'Pärast lõppu peab lubatud käikude loend olema tühi');
  assert.strictEqual(Engine.move(exhaustedGame, oscA), exhaustedGame, 'Käik pärast mängu lõppu ei tohi seisu muuta');

  const outExhausted = Engine.outcome(exhaustedGame);
  verifyOutcomeShape(Engine, outExhausted);
  assert.strictEqual(outExhausted.code, 'LIUGPUSLE5', 'Lahendamata 180 käiku peab andma −5% varukoodi');

  /* Kontrollime kõik täpsed piirväärtused (sh paaritud käigud ja eriseaded). */
  const boundaryCases = [
    { moves: 0, solved: true, expected: 'PEAAUHIND' },
    { moves: 1, solved: true, expected: 'PEAAUHIND' },
    { moves: 89, solved: true, expected: 'PEAAUHIND' },
    { moves: 90, solved: true, expected: 'PEAAUHIND' },
    { moves: 91, solved: true, expected: 'LIUGPUSLE15' },
    { moves: 129, solved: true, expected: 'LIUGPUSLE15' },
    { moves: 130, solved: true, expected: 'LIUGPUSLE15' },
    { moves: 131, solved: true, expected: 'LIUGPUSLE10' },
    { moves: 179, solved: true, expected: 'LIUGPUSLE10' },
    { moves: 180, solved: true, expected: 'LIUGPUSLE10' },
    { moves: 181, solved: true, expected: 'LIUGPUSLE5' },
    { moves: 40, solved: false, expected: 'LIUGPUSLE5' },
    { moves: 180, solved: false, expected: 'LIUGPUSLE5' }
  ];

  for (let i = 0; i < boundaryCases.length; i += 1) {
    const tc = boundaryCases[i];
    const res = Engine.outcome({
      board: tc.solved ? solvedSample : exhaustedGame.board,
      moves: tc.moves,
      maxMoves: 180,
      solved: tc.solved,
      completed: tc.solved || tc.moves >= 180,
      seed: 'piir-' + i,
      prizes: Engine.DEFAULT_PRIZES
    });
    verifyOutcomeShape(Engine, res);
    assert.strictEqual(res.code, tc.expected, 'Piirjuht ' + tc.moves + ' (solved=' + tc.solved + ') peab klappima');
  }

  const edgeSeeds = [undefined, null, '', 0, -42, NaN, 'õäöü-seeme'];
  for (let i = 0; i < edgeSeeds.length; i += 1) {
    const eg = Engine.createGame({
      seed: edgeSeeds[i],
      prizes: [{ min: 0, label: '', prize: '', code: '', note: '' }]
    });
    verifyOutcomeShape(Engine, Engine.outcome(eg));
    const forced = Engine.solveGame(eg);
    assert.strictEqual(Engine.isSolved(forced), true, 'solveGame peab lahendama laua');
    verifyOutcomeShape(Engine, Engine.outcome(forced));
  }
  console.log('[KORRAS] Äärmused, auhinnapiirid ja sooduskoodi garantii');

  /* 5. Lahendatavuse test 5000 seemnega (permutatsiooni paarsus) */
  const SOLVABILITY_SEEDS = 5000;
  for (let s = 0; s < SOLVABILITY_SEEDS; s += 1) {
    const seedVal = (s & 1) === 0 ? s : 'seeme-' + s;
    const g = Engine.createGame({ seed: seedVal });
    assert.strictEqual(Engine.isSolved(g), false, 'Segatud algseis ei tohi olla juba lahendatud (seeme ' + seedVal + ')');
    assert.strictEqual(Engine.isSolvable(g), true, 'Engine.isSolvable peab olema tõene (seeme ' + seedVal + ')');
    assert.strictEqual(checkParitySolvable(g.board), true, 'Permutatsiooni paarsus peab kinnitama lahendatavuse (seeme ' + seedVal + ')');
  }

  /* Kontrollime, et kahe plaadi vahetus muudab laua lahendamatuks. */
  const unsolvableBoard = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 14, 0];
  assert.strictEqual(Engine.isSolvable(unsolvableBoard), false, 'Paaritu vahetusega laud peab olema lahendamatu');
  assert.strictEqual(checkParitySolvable(unsolvableBoard), false, 'Sõltumatu paarsuskontroll peab tuvastama lahendamatu laua');
  console.log('[KORRAS] Lahendatavus kontrollitud ' + SOLVABILITY_SEEDS + ' seemnega (permutatsiooni paarsus)');

  /* 6. IDA* ja heuristika täpsuskontroll lühikeste BFS seisude vastu */
  assert.strictEqual(WD.count, 24964, 'Walking Distance tabelis peab olema täpselt 24964 olekut');
  const bfsRng = Engine.mulberry32(777);
  for (let sample = 0; sample < 20; sample += 1) {
    let shortGame = {
      board: solvedSample,
      emptyIndex: 15,
      moves: 0,
      maxMoves: 180,
      seed: sample,
      prizes: Engine.DEFAULT_PRIZES,
      solved: false,
      completed: false
    };
    const steps = 4 + (sample % 8);
    let prev = -1;
    for (let k = 0; k < steps; k += 1) {
      const valid = Engine.getValidMoves(shortGame).filter(function (idx) {
        return idx !== prev;
      });
      const pick = valid[Math.floor(bfsRng() * valid.length)];
      prev = shortGame.emptyIndex;
      shortGame = Engine.move(shortGame, pick);
    }
    if (!Engine.isSolved(shortGame)) {
      const bfsLen = solveExactBfsShort(Engine, shortGame, 12);
      const idaPlan = solveOptimalIDAStar(shortGame.board);
      assert.strictEqual(idaPlan.length, bfsLen, 'IDA* peab leidma täpselt sama lühima tee kui BFS');
    }
  }
  console.log('[KORRAS] IDA* optimaalsus kinnitatud BFS ristkontrolliga');

  /* 7. Robotite simulatsioon (200 mängu: juhuslik, ahne Manhattani kaugus, IDA* täiuslik) */
  const BOT_GAMES = 200;
  const TIER_CODES = ['PEAAUHIND', 'LIUGPUSLE15', 'LIUGPUSLE10', 'LIUGPUSLE5'];

  const bots = [
    { name: 'Juhuslik robot', fn: playRandomBot },
    { name: 'Ahne robot (Manhattani kaugus)', fn: playGreedyManhattanBot },
    { name: 'Täiuslik robot (IDA*)', fn: playPerfectIdaBot }
  ];

  const botReports = [];
  const optimalScoresBySeed = new Int32Array(BOT_GAMES);
  const greedyScoresBySeed = new Int32Array(BOT_GAMES);
  const greedySolvedBySeed = new Uint8Array(BOT_GAMES);

  console.log('\n=== Robotite tulemused (' + BOT_GAMES + ' mängu, 80 käiguga segatud 4x4 seisud) ===');

  for (let b = 0; b < bots.length; b += 1) {
    const bot = bots[b];
    const scores = [];
    let solvedCount = 0;
    const tierCounts = {
      PEAAUHIND: 0,
      LIUGPUSLE15: 0,
      LIUGPUSLE10: 0,
      LIUGPUSLE5: 0
    };

    for (let i = 0; i < BOT_GAMES; i += 1) {
      const seed = i + 1;
      const finishedGame = bot.fn(Engine, seed);
      assert.strictEqual(finishedGame.completed, true, bot.name + ' peab mängu lõpuni mängima');

      const res = Engine.outcome(finishedGame);
      verifyOutcomeShape(Engine, res);

      scores.push(res.score);
      if (finishedGame.solved) {
        solvedCount += 1;
      }
      if (Object.prototype.hasOwnProperty.call(tierCounts, res.code)) {
        tierCounts[res.code] += 1;
      }

      if (b === 1) {
        greedyScoresBySeed[i] = res.score;
        greedySolvedBySeed[i] = finishedGame.solved ? 1 : 0;
      } else if (b === 2) {
        optimalScoresBySeed[i] = res.score;
      }
    }

    const med = medianOf(scores);
    const minScore = Math.min.apply(null, scores);
    const maxScore = Math.max.apply(null, scores);

    botReports.push({
      name: bot.name,
      median: med,
      min: minScore,
      max: maxScore,
      solvedCount: solvedCount,
      tierCounts: tierCounts
    });

    console.log('\n' + bot.name + ':');
    console.log(
      '  Käikude mediaan: ' + med +
      ' (vahemik ' + minScore + ' kuni ' + maxScore +
      ', lahendatud ' + solvedCount + '/' + BOT_GAMES + ' ehk ' + formatPct(solvedCount, BOT_GAMES) + ')'
    );
    console.log('  Auhinnatasemete osakaalud:');
    for (let t = 0; t < TIER_CODES.length; t += 1) {
      const code = TIER_CODES[t];
      const cnt = tierCounts[code];
      console.log('    ' + code + ': ' + cnt + '/' + BOT_GAMES + ' (' + formatPct(cnt, BOT_GAMES) + ')');
    }
  }

  /* Kontrollime robotite loogilisi seoseid */
  const randomReport = botReports[0];
  const greedyReport = botReports[1];
  const perfectReport = botReports[2];

  assert.strictEqual(perfectReport.solvedCount, BOT_GAMES, 'Täiuslik IDA* robot peab lahendama kõik 200 mängu');
  assert.strictEqual(perfectReport.max <= Engine.SHUFFLE_STEPS, true, '80 käiguga segatud seisu optimaalne lahendus ei saa ületada 80 käiku');
  assert.strictEqual(perfectReport.tierCounts.PEAAUHIND, BOT_GAMES, 'Täiuslik robot peab saavutama 100% peaauhinna');
  assert.strictEqual(perfectReport.median < greedyReport.median, true, 'Täiusliku roboti mediaan peab olema madalam kui ahnel robotil');
  assert.strictEqual(greedyReport.solvedCount > randomReport.solvedCount, true, 'Ahne robot peab lahendama rohkem mänge kui juhuslik robot');

  for (let i = 0; i < BOT_GAMES; i += 1) {
    if (greedySolvedBySeed[i] === 1) {
      assert.strictEqual(
        optimalScoresBySeed[i] <= greedyScoresBySeed[i],
        true,
        'IDA* tulemus ei tohi ühelgi seemnel ületada ahne roboti lahenduskäikude arvu'
      );
    }
  }

  console.log('\nKõik testid läbisid edukalt.');
}

runAllTests();
