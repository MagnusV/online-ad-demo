/**
 * AdModules.BubbleEngine: mängu "Mullilaskja" puhas loogika (ei puutu DOM-i).
 * Kuusnurkne ruudustik, 9 veergu, paaritutes ridades nihe pool mulli.
 * Algul 5 rida täis, kaotus 12. reas (indeks 11).
 * Liides: createGame(seed), aim(state, angle), shoot(state, angle), swap(state), neighbors(row, col, parity).
 */
(function (root) {
  'use strict';

  const AdModules = (root.AdModules = root.AdModules || {});

  const COLS = 9;
  const ROWS = 12;
  const START_ROWS = 5;
  const LOSE_ROW = 11; // 12. rida (0-indekseeritud)
  const KINDS = 5;
  const MISS_LIMIT = 5;

  // Normaliseeritud koordinaadistik: mulli läbimõõt D = 1, raadius R = 0.5
  const RADIUS = 0.5;
  const ROW_H = Math.sqrt(3) / 2;
  const BOARD_W = COLS + 0.5; // 9.5 (mahutab nihkega rea 9 veergu)
  const SHOOTER_X = BOARD_W / 2;
  const SHOOTER_Y = RADIUS + (ROWS - 1) * ROW_H + 1.4;
  const BOARD_H = SHOOTER_Y + 1.62;

  const MIN_ANGLE = -Math.PI + 0.22;
  const MAX_ANGLE = -0.22;
  const HIT_DIST = 0.88;
  const RAY_STEP = 0.06;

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

  function stepRng(holder) {
    holder.rng = (holder.rng + 0x6D2B79F5) >>> 0;
    let t = Math.imul(holder.rng ^ (holder.rng >>> 15), 1 | holder.rng);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function clampAngle(angle) {
    const a = Number(angle);
    if (!Number.isFinite(a)) return -Math.PI / 2;
    if (a < MIN_ANGLE) return MIN_ANGLE;
    if (a > MAX_ANGLE) return MAX_ANGLE;
    return a;
  }

  function isShiftedRow(row, parity) {
    return ((row + (parity ? 1 : 0)) & 1) === 1;
  }

  function cellCenter(row, col, parity) {
    const shift = isShiftedRow(row, parity) ? 0.5 : 0;
    return {
      x: RADIUS + col + shift,
      y: RADIUS + row * ROW_H
    };
  }

  /**
   * Tagastab ruudu (row, col) kuusnurksed naabrid piirides [0..ROWS-1] x [0..COLS-1].
   * Valikuline parity (0 või 1) nihutab ridade paarsust uue rea lisandumisel.
   */
  function neighbors(row, col, parity) {
    const r = Math.floor(row);
    const c = Math.floor(col);
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return [];
    const shifted = isShiftedRow(r, parity);
    const dirs = shifted
      ? [[0, -1], [0, 1], [-1, 0], [-1, 1], [1, 0], [1, 1]]
      : [[0, -1], [0, 1], [-1, -1], [-1, 0], [1, -1], [1, 0]];
    const out = [];
    for (let i = 0; i < dirs.length; i += 1) {
      const nr = r + dirs[i][0];
      const nc = c + dirs[i][1];
      if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) {
        out.push([nr, nc]);
      }
    }
    return out;
  }

  function createEmptyBoard() {
    const board = new Array(ROWS);
    for (let r = 0; r < ROWS; r += 1) {
      const row = new Array(COLS);
      for (let c = 0; c < COLS; c += 1) row[c] = 0;
      board[r] = row;
    }
    return board;
  }

  function fillStartRows(state) {
    for (let r = 0; r < START_ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        state.board[r][c] = 1 + Math.floor(stepRng(state) * KINDS);
      }
    }
  }

  function presentKinds(board) {
    const seen = [false, false, false, false, false, false];
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        const v = board[r][c];
        if (v >= 1 && v <= KINDS) seen[v] = true;
      }
    }
    const out = [];
    for (let k = 1; k <= KINDS; k += 1) {
      if (seen[k]) out.push(k);
    }
    return out;
  }

  function pickKindFromBoard(state) {
    const kinds = presentKinds(state.board);
    if (kinds.length === 0) {
      return 1 + Math.floor(stepRng(state) * KINDS);
    }
    return kinds[Math.floor(stepRng(state) * kinds.length)];
  }

  function isBoardEmpty(board) {
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        if (board[r][c] !== 0) return false;
      }
    }
    return true;
  }

  function hasBubbleInLoseRow(board) {
    for (let c = 0; c < COLS; c += 1) {
      if (board[LOSE_ROW][c] !== 0) return true;
    }
    return false;
  }

  function hasOccupiedNeighbor(board, row, col, parity) {
    const list = neighbors(row, col, parity);
    for (let i = 0; i < list.length; i += 1) {
      if (board[list[i][0]][list[i][1]] !== 0) return true;
    }
    return false;
  }

  function findLandingCell(board, parity, stopX, stopY) {
    let bestRow = -1;
    let bestCol = -1;
    let bestDist = Infinity;

    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        if (board[r][c] !== 0) continue;
        if (r > 0 && !hasOccupiedNeighbor(board, r, c, parity)) continue;
        const pos = cellCenter(r, c, parity);
        const dx = pos.x - stopX;
        const dy = pos.y - stopY;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestDist) {
          bestDist = d2;
          bestRow = r;
          bestCol = c;
        }
      }
    }

    if (bestRow < 0) {
      for (let r = 0; r < ROWS; r += 1) {
        for (let c = 0; c < COLS; c += 1) {
          if (board[r][c] !== 0) continue;
          const pos = cellCenter(r, c, parity);
          const dx = pos.x - stopX;
          const dy = pos.y - stopY;
          const d2 = dx * dx + dy * dy;
          if (d2 < bestDist) {
            bestDist = d2;
            bestRow = r;
            bestCol = c;
          }
        }
      }
    }

    if (bestRow < 0) return null;
    const center = cellCenter(bestRow, bestCol, parity);
    return {
      row: bestRow,
      col: bestCol,
      x: center.x,
      y: center.y
    };
  }

  /**
   * Arvutab lasu trajektoori (koos külgseinapõrgetega) ja maandumiskoha.
   */
  function aim(state, angle) {
    const a = clampAngle(angle);
    const board = state.board;
    const parity = state.rowOffset || 0;
    const minX = RADIUS;
    const maxX = BOARD_W - RADIUS;
    const hitDist2 = HIT_DIST * HIT_DIST;

    let x = SHOOTER_X;
    let y = SHOOTER_Y;
    let vx = Math.cos(a);
    let vy = Math.sin(a);
    let bounces = 0;

    const points = [{ x: x, y: y }];
    let hitX = x;
    let hitY = y;
    const maxSteps = 700;

    for (let step = 0; step < maxSteps; step += 1) {
      const prevX = x;
      const prevY = y;
      let nx = x + vx * RAY_STEP;
      let ny = y + vy * RAY_STEP;

      // Külgseinapõrge
      if (nx < minX) {
        const t = (minX - x) / (nx - x);
        const by = y + (ny - y) * t;
        points.push({ x: minX, y: by });
        nx = minX + (minX - nx);
        vx = -vx;
        bounces += 1;
      } else if (nx > maxX) {
        const t = (maxX - x) / (nx - x);
        const by = y + (ny - y) * t;
        points.push({ x: maxX, y: by });
        nx = maxX - (nx - maxX);
        vx = -vx;
        bounces += 1;
      }

      // Lagi
      if (ny <= RADIUS) {
        const t = (RADIUS - y) / (ny - y);
        hitX = x + (nx - x) * Math.max(0, Math.min(1, t));
        hitX = Math.max(minX, Math.min(maxX, hitX));
        hitY = RADIUS;
        break;
      }

      // Kokkupõrge olemasoleva mulliga
      let collided = false;
      const approxRow = Math.round((ny - RADIUS) / ROW_H);
      const rStart = Math.max(0, approxRow - 2);
      const rEnd = Math.min(ROWS - 1, approxRow + 2);
      for (let r = rStart; r <= rEnd && !collided; r += 1) {
        for (let c = 0; c < COLS; c += 1) {
          if (board[r][c] === 0) continue;
          const pos = cellCenter(r, c, parity);
          const dx = nx - pos.x;
          const dy = ny - pos.y;
          if (dx * dx + dy * dy <= hitDist2) {
            collided = true;
            break;
          }
        }
      }

      if (collided) {
        hitX = prevX;
        hitY = prevY;
        break;
      }

      x = nx;
      y = ny;
      hitX = x;
      hitY = y;
    }

    const landing = findLandingCell(board, parity, hitX, hitY);
    points.push({ x: hitX, y: hitY });

    return {
      angle: a,
      points: points,
      bounces: bounces,
      landing: landing
    };
  }

  function findSameKindCluster(board, parity, startRow, startCol, kind) {
    const visited = new Set();
    const queue = [[startRow, startCol]];
    const cluster = [];
    visited.add(startRow * COLS + startCol);

    let head = 0;
    while (head < queue.length) {
      const cur = queue[head];
      head += 1;
      cluster.push(cur);
      const list = neighbors(cur[0], cur[1], parity);
      for (let i = 0; i < list.length; i += 1) {
        const nr = list[i][0];
        const nc = list[i][1];
        const key = nr * COLS + nc;
        if (!visited.has(key) && board[nr][nc] === kind) {
          visited.add(key);
          queue.push([nr, nc]);
        }
      }
    }
    return cluster;
  }

  function findFloatingBubbles(board, parity) {
    const anchored = new Set();
    const queue = [];

    for (let c = 0; c < COLS; c += 1) {
      if (board[0][c] !== 0) {
        anchored.add(c);
        queue.push([0, c]);
      }
    }

    let head = 0;
    while (head < queue.length) {
      const cur = queue[head];
      head += 1;
      const list = neighbors(cur[0], cur[1], parity);
      for (let i = 0; i < list.length; i += 1) {
        const nr = list[i][0];
        const nc = list[i][1];
        const key = nr * COLS + nc;
        if (!anchored.has(key) && board[nr][nc] !== 0) {
          anchored.add(key);
          queue.push([nr, nc]);
        }
      }
    }

    const floating = [];
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        if (board[r][c] !== 0 && !anchored.has(r * COLS + c)) {
          floating.push({ row: r, col: c, kind: board[r][c] });
        }
      }
    }
    return floating;
  }

  function pushNewTopRow(state) {
    let overflow = false;
    for (let c = 0; c < COLS; c += 1) {
      if (state.board[ROWS - 1][c] !== 0) {
        overflow = true;
        break;
      }
    }

    for (let r = ROWS - 1; r >= 1; r -= 1) {
      state.board[r] = state.board[r - 1];
    }
    state.rowOffset = state.rowOffset ? 0 : 1;

    const topRow = new Array(COLS);
    for (let c = 0; c < COLS; c += 1) {
      topRow[c] = 1 + Math.floor(stepRng(state) * KINDS);
    }
    state.board[0] = topRow;
    return overflow;
  }

  function createGame(seed) {
    const normalizedSeed = hashSeed(seed);
    const state = {
      seed: normalizedSeed,
      rng: normalizedSeed,
      cols: COLS,
      rows: ROWS,
      loseRow: LOSE_ROW,
      rowOffset: 0,
      board: createEmptyBoard(),
      current: 1,
      next: 1,
      score: 0,
      popped: 0,
      dropped: 0,
      combo: 0,
      bestCombo: 0,
      shots: 0,
      misses: 0,
      missLimit: MISS_LIMIT,
      clears: 0,
      over: false
    };
    fillStartRows(state);
    state.current = pickKindFromBoard(state);
    state.next = pickKindFromBoard(state);
    return state;
  }

  function swap(state) {
    if (!state || state.over) return { ok: false };
    const tmp = state.current;
    state.current = state.next;
    state.next = tmp;
    return { ok: true, current: state.current, next: state.next };
  }

  /**
   * Laseb aktiivse mulli nurga all, kinnitab selle, eemaldab 3+ sama liiki
   * ja laest lahti jäänud mullid, arvutab punktid ning uuendab olekut.
   */
  function shoot(state, angle) {
    if (!state || state.over) return { ok: false };

    const aimRes = aim(state, angle);
    if (!aimRes.landing) {
      state.over = true;
      return { ok: false, over: true };
    }

    const landing = aimRes.landing;
    const shotKind = state.current;
    const parity = state.rowOffset || 0;

    state.board[landing.row][landing.col] = shotKind;
    state.shots += 1;

    const cluster = findSameKindCluster(state.board, parity, landing.row, landing.col, shotKind);
    const popped = [];
    let dropped = [];
    let gained = 0;
    let boardCleared = false;
    let addedRow = false;
    let overflow = false;

    if (cluster.length >= 3) {
      for (let i = 0; i < cluster.length; i += 1) {
        const r = cluster[i][0];
        const c = cluster[i][1];
        popped.push({ row: r, col: c, kind: state.board[r][c] });
        state.board[r][c] = 0;
      }

      dropped = findFloatingBubbles(state.board, parity);
      for (let i = 0; i < dropped.length; i += 1) {
        state.board[dropped[i].row][dropped[i].col] = 0;
      }

      state.combo += 1;
      if (state.combo > state.bestCombo) state.bestCombo = state.combo;
      state.misses = 0;

      const basePoints = popped.length * 10 + dropped.length * 20;
      const comboMult = 1 + 0.25 * (state.combo - 1);
      gained = Math.round(basePoints * comboMult);

      state.popped += popped.length;
      state.dropped += dropped.length;

      if (isBoardEmpty(state.board)) {
        boardCleared = true;
        state.clears += 1;
        gained += 200;
        state.rowOffset = 0;
        fillStartRows(state);
      }

      state.score += gained;
    } else {
      state.combo = 0;
      state.misses += 1;
      if (state.misses >= MISS_LIMIT) {
        state.misses = 0;
        addedRow = true;
        overflow = pushNewTopRow(state);
      }
    }

    if (overflow || hasBubbleInLoseRow(state.board)) {
      state.over = true;
    } else {
      // Järgmine mull ainult liikidest, mis laual alles on
      const kinds = presentKinds(state.board);
      state.current = state.next;
      if (kinds.length > 0 && kinds.indexOf(state.current) === -1) {
        state.current = pickKindFromBoard(state);
      }
      state.next = pickKindFromBoard(state);
    }

    return {
      ok: true,
      angle: aimRes.angle,
      points: aimRes.points,
      bounces: aimRes.bounces,
      landing: landing,
      kind: shotKind,
      popped: popped,
      dropped: dropped,
      addedRow: addedRow,
      boardCleared: boardCleared,
      gained: gained,
      score: state.score,
      combo: state.combo,
      bestCombo: state.bestCombo,
      misses: state.misses,
      over: state.over
    };
  }

  AdModules.BubbleEngine = Object.freeze({
    COLS: COLS,
    ROWS: ROWS,
    START_ROWS: START_ROWS,
    LOSE_ROW: LOSE_ROW,
    KINDS: KINDS,
    MISS_LIMIT: MISS_LIMIT,
    RADIUS: RADIUS,
    ROW_H: ROW_H,
    BOARD_W: BOARD_W,
    BOARD_H: BOARD_H,
    SHOOTER_X: SHOOTER_X,
    SHOOTER_Y: SHOOTER_Y,
    MIN_ANGLE: MIN_ANGLE,
    MAX_ANGLE: MAX_ANGLE,
    cellCenter: cellCenter,
    neighbors: neighbors,
    presentKinds: presentKinds,
    createGame: createGame,
    aim: aim,
    shoot: shoot,
    swap: swap
  });
})(typeof window !== 'undefined' ? window : globalThis);
