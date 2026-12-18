/**
 * AdModules.BookEngine: mängu "3D-raamat" puhas loogika (ei puutu DOM-i, THREE-t, kella ega Math.random-it).
 * Joonistuskiht (book-3d.js) kutsub neid funktsioone ja ainult joonistab.
 *
 * Liides:
 *   create({ seed, mode, book })  -> state
 *   setMode(state, mode)          (ainult enne algust)
 *   start(state) / pause(state) / resume(state)
 *   tick(state, dtSec)            -> { timedOut }
 *   collect(state, symbolId)      -> { ok, delta, timeBonus, final }
 *   hint(state, currentSpread)    -> { dir, symbolId, pageIdx, spread } | null
 *   finish(state, reason)         -> { finished, bonus }
 *   completeAll(state)            (kõik leitud, skoor vähemalt 1500, mäng jätkub)
 *   forceWin(state)               -> { finished, bonus }
 *   markCaptured(state)
 *   getResult(state)              -> { module, score, foundCount, totalSymbols, elapsedSec, completed, rewardCode }
 *   reset(state, seed)
 *   layout(seed)                  -> [{ id, pageIdx, u, v, found }]
 * Kõik funktsioonid muudavad ainult neile antud olekuobjekti.
 */
(function (root) {
  'use strict';

  const AdModules = (root.AdModules = root.AdModules || {});

  const TOTAL_PAGES = 24;
  const TOTAL_SPREADS = 12;
  const TIMED_SECONDS = 75;
  const FIND_TIME_BONUS = 10;
  const FIND_POINTS = 250;
  const CALM_FINISH_BONUS = 200;
  const MIN_TIMED_BONUS = 100;
  const FORCE_WIN_MIN_SCORE = 1500;
  const DEFAULT_CODE_PREFIX = 'NOVEMBER';

  const SYMBOL_IDS = Object.freeze(['coin', 'key', 'contract', 'brooch', 'stencil', 'fern']);
  // Lehed, millele peitepildi gravüür joonistatakse.
  const SCENE_PAGES = Object.freeze([1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21]);
  const ZONES = Object.freeze([
    { u: 0.72, v: 0.62 },
    { u: 0.28, v: 0.36 },
    { u: 0.68, v: 0.38 },
    { u: 0.30, v: 0.66 },
    { u: 0.52, v: 0.56 },
    { u: 0.24, v: 0.50 },
    { u: 0.76, v: 0.50 }
  ]);
  const U_RANGE = Object.freeze([0.20, 0.80]);
  const V_RANGE = Object.freeze([0.30, 0.74]);
  const JITTER = 0.06;

  const FINISH_REASONS = Object.freeze(['win', 'timeout', 'force-win', 'read-more']);

  // --- seemnega juhuarvugeneraator (mulberry32) ---
  function seedToInt(seed) {
    if (typeof seed === 'number' && isFinite(seed)) return (Math.floor(seed) >>> 0);
    if (typeof seed === 'string' && seed.length) {
      let h = 2166136261;
      for (let i = 0; i < seed.length; i += 1) {
        h ^= seed.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return h >>> 0;
    }
    return 1;
  }

  function makeRng(seed) {
    let a = seedToInt(seed);
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(arr, rng) {
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  // Iga ese satub eri lehele ja eri tsooni. Sama seeme annab sama paigutuse.
  function layout(seed) {
    const rng = makeRng(seed);
    const pages = shuffle(SCENE_PAGES.slice(), rng);
    const zones = shuffle(ZONES.slice(), rng);
    return SYMBOL_IDS.map(function (id, idx) {
      const z = zones[idx % zones.length];
      return {
        id: id,
        pageIdx: pages[idx],
        u: clamp(z.u + (rng() - 0.5) * JITTER, U_RANGE[0], U_RANGE[1]),
        v: clamp(z.v + (rng() - 0.5) * JITTER, V_RANGE[0], V_RANGE[1]),
        found: false
      };
    });
  }

  function normMode(mode) {
    return mode === 'timed' ? 'timed' : 'calm';
  }

  function spreadOf(pageIdx) {
    return Math.floor(pageIdx / 2);
  }

  function create(options) {
    const o = options || {};
    const book = o.book || {};
    const state = {
      seed: seedToInt(o.seed),
      mode: normMode(o.mode),
      codePrefix: typeof book.codePrefix === 'string' && book.codePrefix ? book.codePrefix : DEFAULT_CODE_PREFIX,
      phase: 'idle', // idle | playing | win | timeout
      paused: false,
      captured: false,
      finishReason: null,
      symbols: [],
      score: 0,
      foundCount: 0,
      elapsedCalmSec: 0,
      timeLeft: TIMED_SECONDS,
      maxTimeForBar: TIMED_SECONDS
    };
    return resetState(state, state.seed);
  }

  function resetState(state, seed) {
    state.seed = seedToInt(seed);
    state.phase = 'idle';
    state.paused = false;
    state.captured = false;
    state.finishReason = null;
    state.symbols = layout(state.seed);
    state.score = 0;
    state.foundCount = 0;
    state.elapsedCalmSec = 0;
    state.timeLeft = TIMED_SECONDS;
    state.maxTimeForBar = TIMED_SECONDS;
    return state;
  }

  function reset(state, seed) {
    return resetState(state, seed === undefined ? state.seed : seed);
  }

  function setMode(state, mode) {
    if (state.phase !== 'idle') return false;
    state.mode = normMode(mode);
    return true;
  }

  function start(state) {
    if (state.phase !== 'idle') return false;
    state.phase = 'playing';
    state.paused = false;
    return true;
  }

  function pause(state) {
    if (state.phase !== 'playing') return false;
    state.paused = true;
    return true;
  }

  function resume(state) {
    if (state.phase !== 'playing') return false;
    state.paused = false;
    return true;
  }

  function tick(state, dtSec) {
    const out = { timedOut: false };
    const dt = Number(dtSec);
    if (state.phase !== 'playing' || state.paused || !(dt > 0)) return out;
    if (state.mode === 'calm') {
      state.elapsedCalmSec += dt;
    } else {
      state.timeLeft = Math.max(0, state.timeLeft - dt);
      if (state.timeLeft <= 0) {
        finish(state, 'timeout');
        out.timedOut = true;
      }
    }
    return out;
  }

  function findSymbol(state, symbolId) {
    for (let i = 0; i < state.symbols.length; i += 1) {
      if (state.symbols[i].id === symbolId) return state.symbols[i];
    }
    return null;
  }

  function collect(state, symbolId) {
    const out = { ok: false, delta: 0, timeBonus: 0, final: false };
    const sym = findSymbol(state, symbolId);
    if (!sym || sym.found || state.phase !== 'playing') return out;
    sym.found = true;
    state.foundCount += 1;
    out.ok = true;
    out.delta = FIND_POINTS;
    state.score += FIND_POINTS;
    if (state.mode === 'timed') {
      state.timeLeft += FIND_TIME_BONUS;
      state.maxTimeForBar = Math.max(state.maxTimeForBar, state.timeLeft);
      out.timeBonus = FIND_TIME_BONUS;
    }
    out.final = state.foundCount >= state.symbols.length;
    return out;
  }

  // Vihje: leidmata eseme lähim lehepaar. Võrdsete seas esimene (eseme järjekorras).
  function hint(state, currentSpread) {
    if (state.phase !== 'playing') return null;
    let nearest = null;
    let best = Infinity;
    for (let i = 0; i < state.symbols.length; i += 1) {
      const s = state.symbols[i];
      if (s.found) continue;
      const d = Math.abs(spreadOf(s.pageIdx) - currentSpread);
      if (d < best) { best = d; nearest = s; }
    }
    if (!nearest) return { dir: 'all-found', symbolId: null, pageIdx: -1, spread: -1 };
    const sp = spreadOf(nearest.pageIdx);
    return {
      dir: sp === currentSpread ? 'here' : (sp > currentSpread ? 'next' : 'prev'),
      symbolId: nearest.id,
      pageIdx: nearest.pageIdx,
      spread: sp
    };
  }

  function finish(state, reason) {
    const out = { finished: false, bonus: 0 };
    if (state.phase === 'win' || state.phase === 'timeout') return out;
    const why = FINISH_REASONS.indexOf(reason) >= 0 ? reason : 'read-more';
    if (why === 'win' || why === 'force-win') {
      out.bonus = state.mode === 'timed'
        ? Math.max(MIN_TIMED_BONUS, Math.round(state.timeLeft * 10))
        : CALM_FINISH_BONUS;
      state.score += out.bonus;
    }
    state.phase = why === 'timeout' ? 'timeout' : 'win';
    state.paused = false;
    state.finishReason = why;
    out.finished = true;
    return out;
  }

  // Märgib kõik esemed leituks ja tõstab skoori vähemalt 1500-ni (ei lõpeta mängu).
  function completeAll(state) {
    if (state.phase === 'win' || state.phase === 'timeout') return false;
    for (let i = 0; i < state.symbols.length; i += 1) state.symbols[i].found = true;
    state.foundCount = state.symbols.length;
    if (state.score < FORCE_WIN_MIN_SCORE) state.score = FORCE_WIN_MIN_SCORE;
    return true;
  }

  function forceWin(state) {
    if (!completeAll(state)) return { finished: false, bonus: 0 };
    return finish(state, 'force-win');
  }

  function markCaptured(state) {
    state.captured = true;
  }

  function getResult(state) {
    const total = state.symbols.length;
    const code = state.codePrefix + (state.foundCount >= total ? '20' : (state.foundCount >= 3 ? '15' : '10'));
    return {
      module: 'book-3d',
      score: state.score,
      foundCount: state.foundCount,
      totalSymbols: total,
      elapsedSec: Math.round(state.mode === 'calm'
        ? state.elapsedCalmSec
        : (state.maxTimeForBar - Math.max(0, state.timeLeft))),
      completed: state.phase === 'win' || state.phase === 'timeout' || state.captured,
      rewardCode: code
    };
  }

  AdModules.BookEngine = Object.freeze({
    TOTAL_PAGES: TOTAL_PAGES,
    TOTAL_SPREADS: TOTAL_SPREADS,
    TIMED_SECONDS: TIMED_SECONDS,
    FIND_TIME_BONUS: FIND_TIME_BONUS,
    FIND_POINTS: FIND_POINTS,
    SYMBOL_IDS: SYMBOL_IDS,
    SCENE_PAGES: SCENE_PAGES,
    spreadOf: spreadOf,
    layout: layout,
    create: create,
    reset: reset,
    setMode: setMode,
    start: start,
    pause: pause,
    resume: resume,
    tick: tick,
    collect: collect,
    hint: hint,
    finish: finish,
    completeAll: completeAll,
    forceWin: forceWin,
    markCaptured: markCaptured,
    getResult: getResult
  });
})(typeof window !== 'undefined' ? window : globalThis);
