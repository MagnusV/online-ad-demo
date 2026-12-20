/**
 * AdModules.MatchEngine: mängu "Kolm ritta" (match-3) puhas loogika (ei puutu DOM-i).
 * Laud: 7 veergu x 8 rida, 8 liiki (kind 1..8), laual korraga 6. Erikommid (h, v, bomb, rainbow), 12 taset.
 * Kaks liiki teevad rohkem: LAGRITS (7) annab reaga ühe käigu juurde, HAPU (8) annab topeltpunktid.
 * Liides: createLevel(level, seed, levels), swap, finale, findHint, hasMoves, isWon, isLost, calcLevelScore, shuffle.
 */
(function (root) {
  'use strict';

  const AdModules = (root.AdModules = root.AdModules || {});

  const COLS = 7;
  const ROWS = 8;
  const KINDS = 8;
  const BASE_KINDS = Object.freeze([1, 2, 3, 4, 5, 6]);
  const LAGRITS = 7;
  const HAPU = 8;
  const MOVE_BONUS = 50;

  // 12 taset: eesmärgid (1..3 liiki), alates 5. tasemest kuldpaberi ruudud (jelly).
  // kinds = millised kommid sellel tasemel laual on (vaikimisi 1..6). Lagrits tuleb 3. ja hapu mari 4. tasemel.
  const LEVELS = Object.freeze([
    Object.freeze({
      level: 1,
      moves: 18,
      targets: Object.freeze([{ kind: 1, count: 12 }]),
      jelly: Object.freeze([])
    }),
    Object.freeze({
      level: 2,
      moves: 23,
      targets: Object.freeze([{ kind: 2, count: 14 }, { kind: 3, count: 14 }]),
      jelly: Object.freeze([])
    }),
    Object.freeze({
      level: 3,
      moves: 19,
      kinds: Object.freeze([1, 2, 3, 5, 6, 7]),
      targets: Object.freeze([{ kind: 7, count: 12 }, { kind: 5, count: 16 }]),
      jelly: Object.freeze([])
    }),
    Object.freeze({
      level: 4,
      moves: 20,
      kinds: Object.freeze([1, 2, 4, 6, 7, 8]),
      targets: Object.freeze([{ kind: 8, count: 18 }, { kind: 4, count: 18 }]),
      jelly: Object.freeze([])
    }),
    Object.freeze({
      level: 5,
      moves: 20,
      kinds: Object.freeze([1, 2, 3, 5, 7, 8]),
      targets: Object.freeze([{ kind: 2, count: 18 }, { kind: 5, count: 18 }]),
      jelly: Object.freeze([[3, 2], [3, 3], [3, 4], [4, 2], [4, 3], [4, 4]])
    }),
    Object.freeze({
      level: 6,
      moves: 18,
      kinds: Object.freeze([1, 3, 4, 6, 7, 8]),
      targets: Object.freeze([{ kind: 1, count: 18 }, { kind: 4, count: 18 }]),
      jelly: Object.freeze([[2, 2], [2, 3], [2, 4], [3, 2], [3, 4], [4, 2], [4, 4], [5, 2], [5, 3], [5, 4]])
    }),
    Object.freeze({
      level: 7,
      moves: 18,
      kinds: Object.freeze([2, 3, 5, 6, 7, 8]),
      targets: Object.freeze([{ kind: 3, count: 18 }, { kind: 6, count: 18 }, { kind: 8, count: 14 }]),
      jelly: Object.freeze([[2, 1], [2, 2], [2, 4], [2, 5], [3, 2], [3, 3], [3, 4], [4, 2], [4, 3], [4, 4], [5, 1], [5, 2], [5, 4], [5, 5]])
    }),
    Object.freeze({
      level: 8,
      moves: 19,
      kinds: Object.freeze([1, 2, 4, 5, 7, 8]),
      targets: Object.freeze([{ kind: 7, count: 18 }, { kind: 8, count: 20 }, { kind: 1, count: 20 }]),
      jelly: Object.freeze([[3, 1], [4, 1], [3, 3], [4, 3], [3, 5], [4, 5]])
    }),
    Object.freeze({
      level: 9,
      moves: 19,
      kinds: Object.freeze([1, 3, 4, 5, 6, 7]),
      targets: Object.freeze([{ kind: 4, count: 20 }, { kind: 5, count: 20 }]),
      jelly: Object.freeze([[2, 3], [3, 2], [3, 3], [3, 4], [4, 1], [4, 2], [4, 3], [4, 4], [4, 5], [5, 2], [5, 3], [5, 4], [6, 3]])
    }),
    Object.freeze({
      level: 10,
      moves: 20,
      kinds: Object.freeze([2, 3, 4, 6, 7, 8]),
      targets: Object.freeze([{ kind: 2, count: 20 }, { kind: 8, count: 20 }]),
      jelly: Object.freeze([[1, 1], [1, 2], [1, 4], [1, 5], [2, 1], [2, 5], [4, 3], [5, 1], [5, 5], [6, 1], [6, 2], [6, 4], [6, 5]])
    }),
    Object.freeze({
      level: 11,
      moves: 22,
      kinds: Object.freeze([1, 2, 5, 6, 7, 8]),
      targets: Object.freeze([{ kind: 1, count: 20 }, { kind: 6, count: 20 }, { kind: 7, count: 14 }]),
      jelly: Object.freeze([[2, 0], [2, 1], [2, 2], [2, 3], [2, 4], [2, 5], [2, 6], [5, 0], [5, 1], [5, 2], [5, 3], [5, 4], [5, 5], [5, 6]])
    }),
    Object.freeze({
      level: 12,
      moves: 21,
      kinds: Object.freeze([1, 2, 3, 4, 7, 8]),
      targets: Object.freeze([{ kind: 2, count: 22 }, { kind: 3, count: 20 }, { kind: 8, count: 18 }]),
      jelly: Object.freeze([[1, 2], [1, 3], [1, 4], [2, 1], [2, 2], [2, 3], [2, 4], [2, 5], [3, 1], [3, 5], [4, 1], [4, 5], [5, 1], [5, 2], [5, 3], [5, 4], [5, 5], [6, 2], [6, 3], [6, 4]])
    })
  ]);

  // Lühike kampaania: kolm taset, kuldpaber juba teisel.
  const SHORT_LEVELS = Object.freeze([
    Object.freeze({
      level: 1,
      kinds: Object.freeze([1, 2, 3, 5, 6, 7]),
      moves: 14,
      targets: Object.freeze([{ kind: 2, count: 8 }]),
      jelly: Object.freeze([])
    }),
    Object.freeze({
      level: 2,
      kinds: Object.freeze([1, 2, 4, 5, 6, 7]),
      moves: 17,
      targets: Object.freeze([{ kind: 2, count: 10 }]),
      jelly: Object.freeze([
        [3, 2], [3, 3], [3, 4],
        [4, 2], [4, 3], [4, 4]
      ])
    }),
    Object.freeze({
      level: 3,
      kinds: Object.freeze([1, 2, 3, 6, 7, 8]),
      moves: 18,
      targets: Object.freeze([{ kind: 2, count: 12 }, { kind: 3, count: 12 }]),
      jelly: Object.freeze([
        [3, 1], [3, 2], [3, 3], [3, 4], [3, 5],
        [4, 2], [4, 3], [4, 4]
      ])
    })
  ]);

  function hashSeed(seed) {
    if (seed == null || seed === '') {
      return ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 1;
    }
    if (typeof seed === 'number' && Number.isFinite(seed)) {
      return (Math.floor(seed) >>> 0) || 1;
    }
    const str = String(seed);
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h || 1;
  }

  function stepRng(holder) {
    holder.rng = (holder.rng + 0x6D2B79F5) >>> 0;
    let t = Math.imul(holder.rng ^ (holder.rng >>> 15), 1 | holder.rng);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function randInt(state, max) {
    return Math.floor(stepRng(state) * max);
  }

  function randomKind(state) {
    const kinds = state.kinds || BASE_KINDS;
    return kinds[randInt(state, kinds.length)];
  }

  function inBounds(r, c) {
    return r >= 0 && r < ROWS && c >= 0 && c < COLS;
  }

  function cellKey(r, c) {
    return r * COLS + c;
  }

  function makePiece(kind, type) {
    return { kind: kind, type: type || null };
  }

  function clonePiece(p) {
    return p ? { kind: p.kind, type: p.type || null } : null;
  }

  function isAdjacent(a, b) {
    if (!a || !b) return false;
    if (!inBounds(a.r, a.c) || !inBounds(b.r, b.c)) return false;
    return Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1;
  }

  function getLevelConfig(level, levels) {
    const list = Array.isArray(levels) && levels.length ? levels : LEVELS;
    const idx = Math.max(0, Math.min(list.length - 1, (Math.floor(Number(level)) || 1) - 1));
    return list[idx];
  }

  /**
   * Leiab kõik horisontaalsed ja vertikaalsed >= 3 sama liigi (kind >= 1) read.
   */
  function findRuns(board) {
    const hRuns = [];
    const vRuns = [];

    for (let r = 0; r < ROWS; r += 1) {
      let c = 0;
      while (c < COLS) {
        const p = board[r][c];
        if (!p || p.kind < 1) { c += 1; continue; }
        let end = c + 1;
        while (end < COLS && board[r][end] && board[r][end].kind === p.kind) {
          end += 1;
        }
        const len = end - c;
        if (len >= 3) {
          const cells = [];
          for (let k = c; k < end; k += 1) cells.push([r, k]);
          hRuns.push({ dir: 'h', kind: p.kind, len: len, cells: cells });
        }
        c = end;
      }
    }

    for (let c = 0; c < COLS; c += 1) {
      let r = 0;
      while (r < ROWS) {
        const p = board[r][c];
        if (!p || p.kind < 1) { r += 1; continue; }
        let end = r + 1;
        while (end < ROWS && board[end][c] && board[end][c].kind === p.kind) {
          end += 1;
        }
        const len = end - r;
        if (len >= 3) {
          const cells = [];
          for (let k = r; k < end; k += 1) cells.push([k, c]);
          vRuns.push({ dir: 'v', kind: p.kind, len: len, cells: cells });
        }
        r = end;
      }
    }

    return { hRuns: hRuns, vRuns: vRuns };
  }

  function hasMatches(board) {
    const runs = findRuns(board);
    return runs.hRuns.length > 0 || runs.vRuns.length > 0;
  }

  /**
   * Ühendab lõikuvad sama liigi read klastriteks ja määrab tekkivad erikommid.
   */
  function findMatchClusters(board, preferredCells) {
    const runs = findRuns(board);
    const all = runs.hRuns.concat(runs.vRuns);
    if (!all.length) return [];

    // Kaardista iga ruut seda katvatele ridadele
    const cellToRuns = Object.create(null);
    for (let i = 0; i < all.length; i += 1) {
      const cells = all[i].cells;
      for (let j = 0; j < cells.length; j += 1) {
        const key = cellKey(cells[j][0], cells[j][1]);
        if (!cellToRuns[key]) cellToRuns[key] = [];
        cellToRuns[key].push(i);
      }
    }

    const visited = new Array(all.length).fill(false);
    const clusters = [];

    for (let i = 0; i < all.length; i += 1) {
      if (visited[i]) continue;
      const queue = [i];
      visited[i] = true;
      const groupRuns = [];
      const kind = all[i].kind;

      while (queue.length > 0) {
        const idx = queue.shift();
        const run = all[idx];
        groupRuns.push(run);
        for (let j = 0; j < run.cells.length; j += 1) {
          const key = cellKey(run.cells[j][0], run.cells[j][1]);
          const linked = cellToRuns[key];
          for (let k = 0; k < linked.length; k += 1) {
            const ni = linked[k];
            if (!visited[ni] && all[ni].kind === kind) {
              visited[ni] = true;
              queue.push(ni);
            }
          }
        }
      }

      const cellMap = Object.create(null);
      const cellList = [];
      let maxH = 0;
      let maxV = 0;
      let hasH = false;
      let hasV = false;
      const hSet = Object.create(null);
      let intersectCell = null;

      for (let g = 0; g < groupRuns.length; g += 1) {
        const gr = groupRuns[g];
        if (gr.dir === 'h') {
          hasH = true;
          if (gr.len > maxH) maxH = gr.len;
          for (let j = 0; j < gr.cells.length; j += 1) {
            hSet[cellKey(gr.cells[j][0], gr.cells[j][1])] = true;
          }
        } else {
          hasV = true;
          if (gr.len > maxV) maxV = gr.len;
        }
        for (let j = 0; j < gr.cells.length; j += 1) {
          const rc = gr.cells[j];
          const key = cellKey(rc[0], rc[1]);
          if (!cellMap[key]) {
            cellMap[key] = true;
            cellList.push(rc);
          }
        }
      }

      if (hasH && hasV) {
        for (let g = 0; g < groupRuns.length && !intersectCell; g += 1) {
          if (groupRuns[g].dir !== 'v') continue;
          const vc = groupRuns[g].cells;
          for (let j = 0; j < vc.length; j += 1) {
            if (hSet[cellKey(vc[j][0], vc[j][1])]) {
              intersectCell = vc[j];
              break;
            }
          }
        }
      }

      let special = null;
      if (maxH >= 5 || maxV >= 5) {
        special = { kind: 0, type: 'rainbow' };
      } else if (hasH && hasV) {
        special = { kind: kind, type: 'bomb' };
      } else if (maxH === 4) {
        special = { kind: kind, type: 'h' };
      } else if (maxV === 4) {
        special = { kind: kind, type: 'v' };
      }

      let spawnPos = null;
      if (special) {
        if (preferredCells && preferredCells.length) {
          for (let p = 0; p < preferredCells.length; p += 1) {
            const pc = preferredCells[p];
            if (cellMap[cellKey(pc.r, pc.c)]) {
              spawnPos = [pc.r, pc.c];
              break;
            }
          }
        }
        if (!spawnPos && intersectCell) {
          spawnPos = [intersectCell[0], intersectCell[1]];
        }
        if (!spawnPos) {
          const mid = cellList[Math.floor(cellList.length / 2)];
          spawnPos = [mid[0], mid[1]];
        }
      }

      const maxLen = Math.max(maxH, maxV);
      let baseScore = 30;
      if (maxLen >= 5 || cellList.length >= 5) baseScore = 100;
      else if (maxLen === 4 || cellList.length === 4) baseScore = 60;

      clusters.push({
        kind: kind,
        cells: cellList,
        special: special ? { r: spawnPos[0], c: spawnPos[1], kind: special.kind, type: special.type } : null,
        baseScore: baseScore
      });
    }

    return clusters;
  }

  /**
   * Kontrollib, kas kahe kõrvuti ruudu vahetus on lubatud käik.
   */
  function isValidSwapOnBoard(board, r1, c1, r2, c2) {
    const p1 = board[r1][c1];
    const p2 = board[r2][c2];
    if (!p1 || !p2) return false;
    if (p1.type && p2.type) return true;
    if (p1.type === 'rainbow' || p2.type === 'rainbow') return true;
    if (p1.kind === p2.kind) return false;

    board[r1][c1] = p2;
    board[r2][c2] = p1;
    const ok = hasMatches(board);
    board[r1][c1] = p1;
    board[r2][c2] = p2;
    return ok;
  }

  /**
   * Leiab ühe lubatud käigu: { a: { r, c }, b: { r, c } } või null.
   */
  function findHint(state) {
    if (!state || !state.board) return null;
    const b = state.board;
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        if (c + 1 < COLS && isValidSwapOnBoard(b, r, c, r, c + 1)) {
          return { a: { r: r, c: c }, b: { r: r, c: c + 1 } };
        }
        if (r + 1 < ROWS && isValidSwapOnBoard(b, r, c, r + 1, c)) {
          return { a: { r: r, c: c }, b: { r: r + 1, c: c } };
        }
      }
    }
    return null;
  }

  function hasMoves(state) {
    return findHint(state) !== null;
  }

  function isWon(state) {
    if (!state) return false;
    for (let i = 0; i < state.targets.length; i += 1) {
      if (state.targets[i].remaining > 0) return false;
    }
    if (state.jellyRemaining > 0) return false;
    return true;
  }

  function isLost(state) {
    if (!state) return false;
    return !isWon(state) && state.moves <= 0;
  }

  function calcLevelScore(state) {
    if (!state) return 0;
    return state.score + (isWon(state) ? state.moves * MOVE_BONUS : 0);
  }

  /**
   * Täidab laua algseisu ilma valmis ridadeta ja tagab vähemalt ühe käigu.
   */
  function fillInitialBoard(state) {
    for (let attempt = 0; attempt < 200; attempt += 1) {
      const board = new Array(ROWS);
      for (let r = 0; r < ROWS; r += 1) {
        board[r] = new Array(COLS);
        for (let c = 0; c < COLS; c += 1) {
          const forbidden = [];
          if (c >= 2 && board[r][c - 1].kind === board[r][c - 2].kind) {
            forbidden.push(board[r][c - 1].kind);
          }
          if (r >= 2 && board[r - 1][c].kind === board[r - 2][c].kind) {
            forbidden.push(board[r - 1][c].kind);
          }
          const choices = [];
          for (let i = 0; i < state.kinds.length; i += 1) {
            if (forbidden.indexOf(state.kinds[i]) === -1) choices.push(state.kinds[i]);
          }
          const kind = choices[randInt(state, choices.length)];
          board[r][c] = makePiece(kind, null);
        }
      }
      state.board = board;
      if (!hasMatches(board) && hasMoves(state)) {
        return;
      }
    }

    // Tagavaravariant: loo kindel üks käik ilma valmis reata
    const b = state.board;
    const k = b[0][0].kind;
    const other = state.kinds[(state.kinds.indexOf(k) + 1) % state.kinds.length];
    b[0][1] = makePiece(k, null);
    b[0][2] = makePiece(other, null);
    b[1][2] = makePiece(k, null);
  }

  /**
   * Segab laual olevad kommid ümber nii, et valmis ridu ei teki ja vähemalt üks käik on olemas.
   */
  function shuffle(state) {
    const pieces = [];
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        if (state.board[r][c]) pieces.push(state.board[r][c]);
      }
    }

    for (let attempt = 0; attempt < 250; attempt += 1) {
      // Fisher-Yates segamine
      for (let i = pieces.length - 1; i > 0; i -= 1) {
        const j = randInt(state, i + 1);
        const tmp = pieces[i];
        pieces[i] = pieces[j];
        pieces[j] = tmp;
      }
      let idx = 0;
      for (let r = 0; r < ROWS; r += 1) {
        for (let c = 0; c < COLS; c += 1) {
          state.board[r][c] = pieces[idx++];
        }
      }
      if (!hasMatches(state.board) && hasMoves(state)) {
        return true;
      }
    }

    // Kui olemasolevate liikide jaotus ei anna puhast seisu, taastäida tavakommid säilitades erikommid
    const specials = [];
    for (let i = 0; i < pieces.length; i += 1) {
      if (pieces[i].type) specials.push(pieces[i]);
    }
    fillInitialBoard(state);
    for (let i = 0; i < specials.length && i < ROWS * COLS; i += 1) {
      const r = Math.floor(i / COLS);
      const c = i % COLS;
      state.board[r][c] = specials[i];
    }
    if (hasMatches(state.board) || !hasMoves(state)) {
      fillInitialBoard(state);
    }
    return true;
  }

  function createLevel(level, seed, levels) {
    const cfg = getLevelConfig(level, levels);
    const seedNum = hashSeed(seed);
    const jelly = new Array(ROWS);
    for (let r = 0; r < ROWS; r += 1) {
      jelly[r] = new Array(COLS).fill(0);
    }
    let jellyTotal = 0;
    for (let i = 0; i < cfg.jelly.length; i += 1) {
      const rc = cfg.jelly[i];
      if (inBounds(rc[0], rc[1]) && jelly[rc[0]][rc[1]] === 0) {
        jelly[rc[0]][rc[1]] = 1;
        jellyTotal += 1;
      }
    }

    const targets = cfg.targets.map(function (t) {
      return { kind: t.kind, total: t.count, remaining: t.count };
    });

    const state = {
      level: cfg.level,
      kinds: cfg.kinds || BASE_KINDS,
      seed: seedNum,
      rng: seedNum,
      cols: COLS,
      rows: ROWS,
      moves: cfg.moves,
      maxMoves: cfg.moves,
      score: 0,
      bestChain: 0,
      targets: targets,
      jelly: jelly,
      jellyTotal: jellyTotal,
      jellyRemaining: jellyTotal,
      board: null
    };

    fillInitialBoard(state);
    return state;
  }

  function mostCommonKind(board, state) {
    const counts = new Array(KINDS + 1).fill(0);
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        const p = board[r][c];
        if (p && p.kind >= 1 && p.kind <= KINDS) counts[p.kind] += 1;
      }
    }
    let bestKind = 1;
    let bestCount = -1;
    for (let k = 1; k <= KINDS; k += 1) {
      if (counts[k] > bestCount) {
        bestCount = counts[k];
        bestKind = k;
      }
    }
    return bestCount > 0 ? bestKind : randomKind(state);
  }

  /**
   * Laiendab eemaldatavate ruutude hulka erikommide ahelplahvatustega.
   */
  function expandSpecials(state, removeSet, effects, extraTriggered) {
    const b = state.board;
    const triggered = Object.create(null);
    const queue = [];
    let specialsFired = extraTriggered || 0;

    for (const k in removeSet) {
      const idx = Number(k);
      const r = Math.floor(idx / COLS);
      const c = idx % COLS;
      const p = b[r][c];
      if (p && p.type) {
        queue.push([r, c, p.type, p.kind]);
        triggered[idx] = true;
      }
    }

    function mark(r, c) {
      if (!inBounds(r, c)) return;
      const p = b[r][c];
      if (!p) return;
      const key = cellKey(r, c);
      if (!removeSet[key]) {
        removeSet[key] = true;
        if (p.type && !triggered[key]) {
          triggered[key] = true;
          queue.push([r, c, p.type, p.kind]);
        }
      }
    }

    while (queue.length > 0) {
      const item = queue.shift();
      const r = item[0];
      const c = item[1];
      const type = item[2];
      specialsFired += 1;

      if (type === 'h') {
        effects.push({ name: 'line-h', r: r, c: c });
        for (let cc = 0; cc < COLS; cc += 1) mark(r, cc);
      } else if (type === 'v') {
        effects.push({ name: 'line-v', r: r, c: c });
        for (let rr = 0; rr < ROWS; rr += 1) mark(rr, c);
      } else if (type === 'bomb') {
        effects.push({ name: 'bomb', r: r, c: c });
        for (let dr = -1; dr <= 1; dr += 1) {
          for (let dc = -1; dc <= 1; dc += 1) {
            mark(r + dr, c + dc);
          }
        }
      } else if (type === 'rainbow') {
        const targetKind = mostCommonKind(b, state);
        effects.push({ name: 'rainbow', r: r, c: c, targetKind: targetKind });
        for (let rr = 0; rr < ROWS; rr += 1) {
          for (let cc = 0; cc < COLS; cc += 1) {
            if (b[rr][cc] && b[rr][cc].kind === targetKind) mark(rr, cc);
          }
        }
      }
    }

    return specialsFired;
  }

  /**
   * Rakendab eemaldamise, loomise, tarretise, gravitatsiooni ja uued kommid ühes sammus.
   */
  function applyStep(state, removeSet, createdList, baseScore, chain, effects) {
    const b = state.board;
    const removed = [];
    const jellyCleared = [];

    // Kogu eemaldatud kommid kindlas järjekorras (rida, veerg)
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        const key = cellKey(r, c);
        if (!removeSet[key]) continue;
        const p = b[r][c];
        if (!p) continue;

        removed.push({ r: r, c: c, kind: p.kind, type: p.type });

        // Uuenda eesmärke
        if (p.kind >= 1) {
          for (let i = 0; i < state.targets.length; i += 1) {
            if (state.targets[i].kind === p.kind && state.targets[i].remaining > 0) {
              state.targets[i].remaining -= 1;
            }
          }
        }

        // Tarretis
        if (state.jelly[r][c] > 0) {
          state.jelly[r][c] = 0;
          state.jellyRemaining -= 1;
          jellyCleared.push([r, c]);
        }

        b[r][c] = null;
      }
    }

    // Aseta äsja loodud erikommid
    const created = [];
    for (let i = 0; i < createdList.length; i += 1) {
      const cr = createdList[i];
      b[cr.r][cr.c] = makePiece(cr.kind, cr.type);
      created.push({ r: cr.r, c: cr.c, kind: cr.kind, type: cr.type });
    }

    // Gravitatsioon: kommid kukuvad alla
    const falls = [];
    const spawns = [];
    for (let c = 0; c < COLS; c += 1) {
      let writeRow = ROWS - 1;
      for (let r = ROWS - 1; r >= 0; r -= 1) {
        const p = b[r][c];
        if (p) {
          if (writeRow !== r) {
            b[writeRow][c] = p;
            b[r][c] = null;
            falls.push({
              from: [r, c],
              to: [writeRow, c],
              kind: p.kind,
              type: p.type
            });
          }
          writeRow -= 1;
        }
      }

      // Täida tühjad ülemised ruudud uute kommidega
      const emptyCount = writeRow + 1;
      for (let r = writeRow; r >= 0; r -= 1) {
        const kind = randomKind(state);
        b[r][c] = makePiece(kind, null);
        spawns.push({
          r: r,
          c: c,
          kind: kind,
          fromRow: r - emptyCount
        });
      }
    }

    const gained = baseScore * chain;
    state.score += gained;
    if (chain > state.bestChain) state.bestChain = chain;

    return {
      removed: removed,
      created: created,
      falls: falls,
      spawns: spawns,
      jelly: jellyCleared,
      gained: gained,
      chain: chain,
      effects: effects
    };
  }

  /**
   * Käsitleb erikommide vahetuse esimese sammu (kaks erikommi või vikerkaar + tavaline).
   */
  function resolveSpecialSwap(state, a, b) {
    const board = state.board;
    // Pärast vahetust on a ja b juba kohad vahetanud: board[a.r][a.c] ja board[b.r][b.c]
    const pa = board[a.r][a.c];
    const pb = board[b.r][b.c];
    const removeSet = Object.create(null);
    const effects = [];

    removeSet[cellKey(a.r, a.c)] = true;
    removeSet[cellKey(b.r, b.c)] = true;

    const isLine = function (t) { return t === 'h' || t === 'v'; };
    const ta = pa.type;
    const tb = pb.type;
    let extraTriggered = 0;

    // Ajutiselt nullime a ja b tüübi pärast kombinatsiooni märkimist, et expandSpecials ei topelt-plahvataks neid
    const origA = clonePiece(pa);
    const origB = clonePiece(pb);

    function markCell(r, c) {
      if (!inBounds(r, c) || !board[r][c]) return;
      removeSet[cellKey(r, c)] = true;
    }

    if (ta === 'rainbow' && tb === 'rainbow') {
      // Kaks vikerkaart: kogu laud tühjaks
      extraTriggered = 2;
      effects.push({ name: 'rainbow', r: b.r, c: b.c, all: true });
      for (let r = 0; r < ROWS; r += 1) {
        for (let c = 0; c < COLS; c += 1) markCell(r, c);
      }
    } else if (ta === 'rainbow' || tb === 'rainbow') {
      const other = ta === 'rainbow' ? pb : pa;
      const rPos = ta === 'rainbow' ? a : b;
      const targetKind = other.kind >= 1 ? other.kind : mostCommonKind(board, state);
      extraTriggered = other.type ? 2 : 1;
      effects.push({ name: 'rainbow', r: rPos.r, c: rPos.c, targetKind: targetKind });

      const targets = [];
      for (let r = 0; r < ROWS; r += 1) {
        for (let c = 0; c < COLS; c += 1) {
          const p = board[r][c];
          if (p && p.kind === targetKind) targets.push([r, c]);
        }
      }

      if (isLine(other.type)) {
        // Vikerkaar + triibuline: kõik seda liiki kommid tühjendavad rea või veeru
        for (let i = 0; i < targets.length; i += 1) {
          const tr = targets[i][0];
          const tc = targets[i][1];
          const dir = (i % 2 === 0) ? 'h' : 'v';
          effects.push({ name: dir === 'h' ? 'line-h' : 'line-v', r: tr, c: tc });
          if (dir === 'h') {
            for (let cc = 0; cc < COLS; cc += 1) markCell(tr, cc);
          } else {
            for (let rr = 0; rr < ROWS; rr += 1) markCell(rr, tc);
          }
        }
      } else if (other.type === 'bomb') {
        // Vikerkaar + pomm: 3x3 plahvatus iga seda liiki kommi juures
        for (let i = 0; i < targets.length; i += 1) {
          const tr = targets[i][0];
          const tc = targets[i][1];
          effects.push({ name: 'bomb', r: tr, c: tc });
          for (let dr = -1; dr <= 1; dr += 1) {
            for (let dc = -1; dc <= 1; dc += 1) markCell(tr + dr, tc + dc);
          }
        }
      } else {
        // Vikerkaar + tavaline komm
        for (let i = 0; i < targets.length; i += 1) {
          markCell(targets[i][0], targets[i][1]);
        }
      }
    } else if (isLine(ta) && isLine(tb)) {
      // Kaks triibulist: kogu rida JA veerg (rist)
      extraTriggered = 2;
      effects.push({ name: 'line-h', r: b.r, c: b.c });
      effects.push({ name: 'line-v', r: b.r, c: b.c });
      for (let cc = 0; cc < COLS; cc += 1) markCell(b.r, cc);
      for (let rr = 0; rr < ROWS; rr += 1) markCell(rr, b.c);
    } else if ((isLine(ta) && tb === 'bomb') || (ta === 'bomb' && isLine(tb))) {
      // Triibuline + pomm: 3 rida ja 3 veergu
      extraTriggered = 2;
      for (let d = -1; d <= 1; d += 1) {
        if (inBounds(b.r + d, b.c)) {
          effects.push({ name: 'line-h', r: b.r + d, c: b.c });
          for (let cc = 0; cc < COLS; cc += 1) markCell(b.r + d, cc);
        }
        if (inBounds(b.r, b.c + d)) {
          effects.push({ name: 'line-v', r: b.r, c: b.c + d });
          for (let rr = 0; rr < ROWS; rr += 1) markCell(rr, b.c + d);
        }
      }
    } else if (ta === 'bomb' && tb === 'bomb') {
      // Kaks pommi: 5x5 plahvatus
      extraTriggered = 2;
      effects.push({ name: 'bomb', r: b.r, c: b.c, big: true });
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) markCell(b.r + dr, b.c + dc);
      }
    }

    // Eemalda ajutiselt a ja b tüübid, et expandSpecials käivitaks ainult muud tabatud erikommid
    board[a.r][a.c] = makePiece(origA.kind, null);
    board[b.r][b.c] = makePiece(origB.kind, null);
    const specialsFired = expandSpecials(state, removeSet, effects, extraTriggered);
    // Taasta a ja b tüübid, et removed kajastaks tegelikult eemaldatud erikomme
    board[a.r][a.c] = origA;
    board[b.r][b.c] = origB;

    const totalRemoved = Object.keys(removeSet).length;
    const baseScore = totalRemoved * 10 + specialsFired * 40;
    return applyStep(state, removeSet, [], baseScore, 1, effects);
  }

  /**
   * Teeb käigu: vahetab a ({r,c}) ja b ({r,c}).
   * Tagastab { ok, steps, shuffled }.
   */
  function swap(state, a, b) {
    if (!state || !state.board || isWon(state) || isLost(state)) {
      return { ok: false, steps: [], shuffled: false };
    }
    if (!isAdjacent(a, b)) {
      return { ok: false, steps: [], shuffled: false };
    }

    const board = state.board;
    const p1 = board[a.r][a.c];
    const p2 = board[b.r][b.c];
    if (!p1 || !p2) {
      return { ok: false, steps: [], shuffled: false };
    }

    // Vaheta kohad
    board[a.r][a.c] = p2;
    board[b.r][b.c] = p1;

    const isSpecialCombo = (p1.type && p2.type) || p1.type === 'rainbow' || p2.type === 'rainbow';
    const steps = [];
    let chain = 0;

    if (isSpecialCombo) {
      chain = 1;
      steps.push(resolveSpecialSwap(state, a, b));
    } else {
      const firstClusters = findMatchClusters(board, [b, a]);
      if (!firstClusters.length) {
        // Vale vahetus: taasta seis, käiku ei kulu
        board[a.r][a.c] = p1;
        board[b.r][b.c] = p2;
        return { ok: false, steps: [], shuffled: false };
      }
      chain = 1;
      steps.push(resolveClustersStep(state, firstClusters, chain));
    }

    // Käik õnnestus
    state.moves -= 1;

    // Ahelreaktsioonid kuni laud on rahulik
    let guard = 0;
    while (guard < 60) {
      guard += 1;
      const clusters = findMatchClusters(board, null);
      if (!clusters.length) break;
      chain += 1;
      steps.push(resolveClustersStep(state, clusters, chain));
    }

    // Kui mäng pole läbi ja käike pole, sega laud ümber
    let shuffled = false;
    if (!isWon(state) && !isLost(state) && !hasMoves(state)) {
      shuffle(state);
      shuffled = true;
    }

    return { ok: true, steps: steps, shuffled: shuffled };
  }

  function resolveClustersStep(state, clusters, chain) {
    const removeSet = Object.create(null);
    const createdList = [];
    const effects = [];
    let baseScore = 0;
    let extraMoves = 0;

    for (let i = 0; i < clusters.length; i += 1) {
      const cl = clusters[i];
      baseScore += cl.baseScore * (cl.kind === HAPU ? 2 : 1);
      if (cl.kind === LAGRITS) extraMoves += 1;
      for (let j = 0; j < cl.cells.length; j += 1) {
        removeSet[cellKey(cl.cells[j][0], cl.cells[j][1])] = true;
      }
      if (cl.special) {
        createdList.push(cl.special);
      }
    }

    const matchCellCount = Object.keys(removeSet).length;
    const specialsFired = expandSpecials(state, removeSet, effects, 0);
    const extraCleared = Math.max(0, Object.keys(removeSet).length - matchCellCount);
    baseScore += specialsFired * 40 + extraCleared * 10;

    const step = applyStep(state, removeSet, createdList, baseScore, chain, effects);
    state.moves += extraMoves;
    step.extraMoves = extraMoves;
    return step;
  }

  /**
   * Võidetud taseme lõpp: iga alles jäänud käik muudab ühe kommi triibuliseks ja need plahvatavad ükshaaval.
   * Punkte tuleb täpselt MOVE_BONUS käigu kohta, sammude kuju on sama mis swap() omadel.
   * Tagastab { converted: [{ r, c, kind, type }], steps, bonus }.
   */
  function finale(state) {
    const out = { converted: [], steps: [], bonus: 0 };
    if (!state || !isWon(state) || state.moves <= 0) return out;
    const b = state.board;

    const plain = [];
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        if (b[r][c] && !b[r][c].type) plain.push([r, c]);
      }
    }
    const count = Math.min(state.moves, plain.length);
    for (let i = 0; i < count; i += 1) {
      const rc = plain.splice(randInt(state, plain.length), 1)[0];
      const piece = makePiece(b[rc[0]][rc[1]].kind, randInt(state, 2) ? 'h' : 'v');
      piece.bonus = true;
      b[rc[0]][rc[1]] = piece;
      out.converted.push({ r: rc[0], c: rc[1], kind: piece.kind, type: piece.type });
    }
    // Kui käike on rohkem kui komme, läheb ülejääk esimese plahvatuse punktidesse
    let extra = (state.moves - count) * MOVE_BONUS;
    state.moves = 0;

    const bestChain = state.bestChain;
    function pay(removeSet) {
      let sum = extra;
      extra = 0;
      for (const k in removeSet) {
        const p = b[Math.floor(Number(k) / COLS)][Number(k) % COLS];
        if (p && p.bonus) sum += MOVE_BONUS;
      }
      out.bonus += sum;
      return sum;
    }

    for (let guard = 0; guard < 200; guard += 1) {
      let at = null;
      for (let r = 0; r < ROWS && !at; r += 1) {
        for (let c = 0; c < COLS && !at; c += 1) {
          if (b[r][c] && b[r][c].bonus) at = [r, c];
        }
      }
      if (!at) break;
      const removeSet = Object.create(null);
      const effects = [];
      removeSet[cellKey(at[0], at[1])] = true;
      expandSpecials(state, removeSet, effects, 0);
      out.steps.push(applyStep(state, removeSet, [], pay(removeSet), 1, effects));
    }
    state.bestChain = bestChain;
    return out;
  }

  AdModules.MatchEngine = Object.freeze({
    COLS: COLS,
    ROWS: ROWS,
    KINDS: KINDS,
    LAGRITS: LAGRITS,
    HAPU: HAPU,
    MOVE_BONUS: MOVE_BONUS,
    LEVELS: LEVELS,
    SHORT_LEVELS: SHORT_LEVELS,
    finale: finale,
    createLevel: createLevel,
    swap: swap,
    findHint: findHint,
    hasMoves: hasMoves,
    isWon: isWon,
    isLost: isLost,
    calcLevelScore: calcLevelScore,
    shuffle: shuffle
  });
})(typeof window !== 'undefined' ? window : globalThis);
