/**
 * AdModules.BlockEngine: mängu "Täida ruudustik" puhas loogika (ei puutu DOM-i).
 * Liides: createGame(seed), canPlace, place, fitsAny, lineClears, nextPieces, PIECES, SIZE.
 */
(function (root) {
  'use strict';

  const AdModules = (root.AdModules = root.AdModules || {});
  const SIZE = 8;

  // Kujundid: 1 kuni 9 ruutu, 7 värvirühma (kind: 1..7), ilma pööramiseta.
  const RAW_PIECES = [
    { id: 'dot', kind: 1, weight: 2, cells: [[0, 0]] },
    { id: 'h2', kind: 2, weight: 3, cells: [[0, 0], [0, 1]] },
    { id: 'v2', kind: 2, weight: 3, cells: [[0, 0], [1, 0]] },
    { id: 'h3', kind: 3, weight: 3, cells: [[0, 0], [0, 1], [0, 2]] },
    { id: 'v3', kind: 3, weight: 3, cells: [[0, 0], [1, 0], [2, 0]] },
    { id: 'c3a', kind: 4, weight: 2, cells: [[0, 0], [1, 0], [1, 1]] },
    { id: 'c3b', kind: 4, weight: 2, cells: [[0, 0], [0, 1], [1, 0]] },
    { id: 'c3c', kind: 4, weight: 2, cells: [[0, 0], [0, 1], [1, 1]] },
    { id: 'c3d', kind: 4, weight: 2, cells: [[0, 1], [1, 0], [1, 1]] },
    { id: 'sq2', kind: 5, weight: 3, cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
    { id: 'h4', kind: 3, weight: 2, cells: [[0, 0], [0, 1], [0, 2], [0, 3]] },
    { id: 'v4', kind: 3, weight: 2, cells: [[0, 0], [1, 0], [2, 0], [3, 0]] },
    { id: 't4', kind: 6, weight: 2, cells: [[0, 0], [0, 1], [0, 2], [1, 1]] },
    { id: 'l4a', kind: 4, weight: 2, cells: [[0, 0], [1, 0], [2, 0], [2, 1]] },
    { id: 'l4b', kind: 4, weight: 2, cells: [[0, 1], [1, 1], [2, 1], [2, 0]] },
    { id: 'z4', kind: 6, weight: 2, cells: [[0, 0], [0, 1], [1, 1], [1, 2]] },
    { id: 'h5', kind: 7, weight: 1, cells: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]] },
    { id: 'v5', kind: 7, weight: 1, cells: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]] },
    { id: 'l5', kind: 7, weight: 1, cells: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]] },
    { id: 'r23', kind: 5, weight: 1, cells: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]] },
    { id: 'sq3', kind: 1, weight: 1, cells: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]] }
  ];

  const PIECES = Object.freeze(RAW_PIECES.map(function (p) {
    let maxR = 0;
    let maxC = 0;
    const frozenCells = Object.freeze(p.cells.map(function (rc) {
      if (rc[0] > maxR) maxR = rc[0];
      if (rc[1] > maxC) maxC = rc[1];
      return Object.freeze([rc[0], rc[1]]);
    }));
    return Object.freeze({
      id: p.id,
      kind: p.kind,
      weight: p.weight,
      cells: frozenCells,
      rows: maxR + 1,
      cols: maxC + 1,
      size: frozenCells.length
    });
  }));

  const PIECE_BY_ID = Object.create(null);
  let TOTAL_WEIGHT = 0;
  for (let i = 0; i < PIECES.length; i += 1) {
    PIECE_BY_ID[PIECES[i].id] = PIECES[i];
    TOTAL_WEIGHT += PIECES[i].weight;
  }

  function hashSeed(seed) {
    if (seed == null) {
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

  /**
   * Mulberry32 samm: uuendab oleku rng väärtust ja tagastab arvu vahemikus [0, 1).
   */
  function stepRng(holder) {
    holder.rng = (holder.rng + 0x6D2B79F5) >>> 0;
    let t = Math.imul(holder.rng ^ (holder.rng >>> 15), 1 | holder.rng);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function resolveRand(rngSource) {
    if (typeof rngSource === 'function') return rngSource;
    if (rngSource && typeof rngSource === 'object' && typeof rngSource.rng === 'number') {
      return function () { return stepRng(rngSource); };
    }
    const holder = { rng: hashSeed(rngSource) };
    return function () { return stepRng(holder); };
  }

  function createEmptyBoard() {
    const b = new Array(SIZE);
    for (let r = 0; r < SIZE; r += 1) {
      b[r] = [0, 0, 0, 0, 0, 0, 0, 0];
    }
    return b;
  }

  function canPlace(board, piece, row, col) {
    if (!board || !piece || !piece.cells) return false;
    const r0 = Math.floor(row);
    const c0 = Math.floor(col);
    if (r0 !== row || c0 !== col) return false;
    const cells = piece.cells;
    for (let i = 0; i < cells.length; i += 1) {
      const r = r0 + cells[i][0];
      const c = c0 + cells[i][1];
      if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) return false;
      if (board[r][c] !== 0) return false;
    }
    return true;
  }

  function pieceFitsBoard(board, piece) {
    if (!piece) return false;
    const maxR = SIZE - piece.rows;
    const maxC = SIZE - piece.cols;
    for (let r = 0; r <= maxR; r += 1) {
      for (let c = 0; c <= maxC; c += 1) {
        if (canPlace(board, piece, r, c)) return true;
      }
    }
    return false;
  }

  /**
   * Kontrollib, kas antud kujund või vähemalt üks kujundite massiivist mahub lauale.
   */
  function fitsAny(board, pieces) {
    if (!board || !pieces) return false;
    if (!Array.isArray(pieces)) return pieceFitsBoard(board, pieces);
    for (let i = 0; i < pieces.length; i += 1) {
      if (pieces[i] && pieceFitsBoard(board, pieces[i])) return true;
    }
    return false;
  }

  /**
   * Leiab täis read ja veerud. Kui antakse ka (piece, row, col),
   * arvutab kaduvad read ja veerud kujundi asetamise eelvaate põhjal.
   */
  function lineClears(board, piece, row, col) {
    const empty = { rows: [], cols: [], cells: [], count: 0 };
    if (!board) return empty;

    let overlay = null;
    if (piece) {
      if (!canPlace(board, piece, row, col)) return empty;
      overlay = new Set();
      for (let i = 0; i < piece.cells.length; i += 1) {
        const r = row + piece.cells[i][0];
        const c = col + piece.cells[i][1];
        overlay.add(r * SIZE + c);
      }
    }

    const filled = function (r, c) {
      return board[r][c] !== 0 || (overlay !== null && overlay.has(r * SIZE + c));
    };

    const rows = [];
    const cols = [];
    for (let r = 0; r < SIZE; r += 1) {
      let full = true;
      for (let c = 0; c < SIZE; c += 1) {
        if (!filled(r, c)) {
          full = false;
          break;
        }
      }
      if (full) rows.push(r);
    }

    for (let c = 0; c < SIZE; c += 1) {
      let full = true;
      for (let r = 0; r < SIZE; r += 1) {
        if (!filled(r, c)) {
          full = false;
          break;
        }
      }
      if (full) cols.push(c);
    }

    const seen = new Set();
    const cells = [];
    for (let i = 0; i < rows.length; i += 1) {
      const r = rows[i];
      for (let c = 0; c < SIZE; c += 1) {
        const k = r * SIZE + c;
        if (!seen.has(k)) {
          seen.add(k);
          cells.push([r, c]);
        }
      }
    }
    for (let i = 0; i < cols.length; i += 1) {
      const c = cols[i];
      for (let r = 0; r < SIZE; r += 1) {
        const k = r * SIZE + c;
        if (!seen.has(k)) {
          seen.add(k);
          cells.push([r, c]);
        }
      }
    }

    return {
      rows: rows,
      cols: cols,
      cells: cells,
      count: rows.length + cols.length
    };
  }

  // Raskuse häälestus. Kõik muutub sujuvalt käikude arvu järgi (ei mingeid astmeid).
  const EASY_MOVES = 10;       // esimesed käigud: väikesed ja keskmised kujundid
  const RAMP_MOVES = 120;      // nii kaua kasvab raskus lõppväärtuseni
  const BIG_EARLY = 0.12;      // suurte (5+ ruutu) kujundite kordaja alguses
  const SIZE_K_EARLY = 2.2;    // väikeste eelistus alguses (weight / size^k)
  const SIZE_K_LATE = 1.3;     // ... ja pärast rampi
  const TAIL_MOVES = 400;      // ramp jätkub aeglasemalt, et pikk mäng lõppeks
  const SIZE_K_TAIL = 1.1;     // väikeste eelistus väheneb veel nii palju
  const FULL_AT = 0.6;         // üle selle täitumise hakkavad ridu täitvad kujundid sagenema
  const LINE_BOOST = 14;       // suurim lisakordaja ridu täitvatele kujunditele

  function fillRatio(board) {
    let n = 0;
    for (let r = 0; r < SIZE; r += 1) {
      for (let c = 0; c < SIZE; c += 1) if (board[r][c] !== 0) n += 1;
    }
    return n / (SIZE * SIZE);
  }

  function completesLine(board, piece) {
    const maxR = SIZE - piece.rows;
    const maxC = SIZE - piece.cols;
    for (let r = 0; r <= maxR; r += 1) {
      for (let c = 0; c <= maxC; c += 1) {
        if (canPlace(board, piece, r, c) && lineClears(board, piece, r, c).count > 0) return true;
      }
    }
    return false;
  }

  /**
   * Kujundite kaalud praeguse laua ja käiguarvu jaoks.
   */
  function weightedPieces(board, moves) {
    const m = Math.max(0, moves || 0);
    const ramp = Math.min(1, m / RAMP_MOVES);
    const ease = 1 - ramp;
    const early = m < EASY_MOVES ? 1 : Math.max(0, 1 - (m - EASY_MOVES) / (RAMP_MOVES - EASY_MOVES));
    const tail = Math.min(1, Math.max(0, (m - RAMP_MOVES) / TAIL_MOVES));
    const k = SIZE_K_LATE + (SIZE_K_EARLY - SIZE_K_LATE) * ease - SIZE_K_TAIL * tail;
    const fill = board ? fillRatio(board) : 0;
    const boost = fill > FULL_AT ? Math.min(1, (fill - FULL_AT) / (1 - FULL_AT)) : 0;
    const list = [];
    for (let i = 0; i < PIECES.length; i += 1) {
      const p = PIECES[i];
      let w = p.weight / Math.pow(p.size, k);
      if (p.size >= 5) w *= 1 - (1 - BIG_EARLY) * early;
      if (boost > 0 && completesLine(board, p)) w *= 1 + LINE_BOOST * boost;
      list.push({ piece: p, weight: w });
    }
    return list;
  }

  function pickWeighted(list, rand) {
    let total = 0;
    for (let i = 0; i < list.length; i += 1) total += list[i].weight;
    let target = rand() * total;
    for (let i = 0; i < list.length; i += 1) {
      target -= list[i].weight;
      if (target <= 0) return list[i];
    }
    return list[list.length - 1];
  }

  /**
   * Valib järgmised 3 kujundit. Õiglane valik: vähemalt üks kolmest
   * peab lauale mahtuma, kui mõni kujund kataloogist üldse mahub.
   */
  function nextPieces(board, rngSource) {
    const rand = resolveRand(rngSource);
    const moves = rngSource && typeof rngSource === 'object' && typeof rngSource.moves === 'number' ? rngSource.moves : 0;
    const pool = weightedPieces(board, moves);
    const tray = [
      pickWeighted(pool, rand).piece,
      pickWeighted(pool, rand).piece,
      pickWeighted(pool, rand).piece
    ];

    if (board && !fitsAny(board, tray)) {
      const fitting = [];
      for (let i = 0; i < pool.length; i += 1) {
        if (pieceFitsBoard(board, pool[i].piece)) fitting.push(pool[i]);
      }
      if (fitting.length > 0) {
        const slot = Math.floor(rand() * 3);
        tray[slot] = pickWeighted(fitting, rand).piece;
      }
    }

    return tray;
  }

  function isBoardEmpty(board) {
    for (let r = 0; r < SIZE; r += 1) {
      for (let c = 0; c < SIZE; c += 1) {
        if (board[r][c] !== 0) return false;
      }
    }
    return true;
  }

  function createGame(seed) {
    const normalizedSeed = hashSeed(seed);
    const state = {
      seed: normalizedSeed,
      rng: normalizedSeed,
      size: SIZE,
      board: createEmptyBoard(),
      tray: [],
      score: 0,
      lines: 0,
      combo: 0,
      bestCombo: 0,
      moves: 0,
      over: false
    };
    state.tray = nextPieces(state.board, state);
    state.over = !fitsAny(state.board, state.tray);
    return state;
  }

  /**
   * Asetab kujundi pesast trayIndex (0..2) kohale (row, col).
   * Uuendab olekut kohapeal ja tagastab käigu tulemuse.
   */
  function place(state, trayIndex, row, col) {
    if (!state || state.over) return { ok: false };
    const idx = Math.floor(trayIndex);
    if (idx < 0 || idx > 2) return { ok: false };
    const piece = state.tray[idx];
    if (!piece || !canPlace(state.board, piece, row, col)) {
      return { ok: false };
    }

    for (let i = 0; i < piece.cells.length; i += 1) {
      const r = row + piece.cells[i][0];
      const c = col + piece.cells[i][1];
      state.board[r][c] = piece.kind;
    }

    const cleared = lineClears(state.board);
    for (let i = 0; i < cleared.cells.length; i += 1) {
      const rc = cleared.cells[i];
      state.board[rc[0]][rc[1]] = 0;
    }

    let linePoints = 0;
    let boardBonus = 0;
    if (cleared.count > 0) {
      state.combo += 1;
      if (state.combo > state.bestCombo) state.bestCombo = state.combo;
      const baseLines = (10 * cleared.count * (cleared.count + 1)) / 2;
      linePoints = Math.round(baseLines * (1 + 0.5 * (state.combo - 1)));
      if (isBoardEmpty(state.board)) boardBonus = 100;
    } else {
      state.combo = 0;
    }

    const gained = piece.size + linePoints + boardBonus;
    state.score += gained;
    state.lines += cleared.count;
    state.moves += 1;
    state.tray[idx] = null;

    let refilled = false;
    if (!state.tray[0] && !state.tray[1] && !state.tray[2]) {
      state.tray = nextPieces(state.board, state);
      refilled = true;
    }

    state.over = !fitsAny(state.board, state.tray);

    return {
      ok: true,
      piece: piece,
      row: row,
      col: col,
      cleared: cleared,
      gained: gained,
      score: state.score,
      lines: state.lines,
      combo: state.combo,
      bestCombo: state.bestCombo,
      refilled: refilled,
      over: state.over
    };
  }

  function pieceById(id) {
    return PIECE_BY_ID[id] || null;
  }

  AdModules.BlockEngine = Object.freeze({
    SIZE: SIZE,
    PIECES: PIECES,
    pieceById: pieceById,
    createGame: createGame,
    canPlace: canPlace,
    place: place,
    fitsAny: fitsAny,
    lineClears: lineClears,
    nextPieces: nextPieces
  });
})(typeof window !== 'undefined' ? window : globalThis);
