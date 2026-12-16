/**
 * AdModules.SortEngine: mängu "Sorteeri smuutid" puhas loogika (ei puutu DOM-i).
 * Liides: createLevel(level, seed), canPour, pour, undo, addGlass, hint, isStuck, solve,
 *         calcLevelScore, isGlassDone, isWon, CAPACITY, MAX_LEVEL, LEVEL_COLORS.
 */
(function (root) {
  'use strict';

  const AdModules = (root.AdModules = root.AdModules || {});
  const CAPACITY = 4;
  const MAX_LEVEL = 12;
  const EMPTY_GLASSES = 2;

  // Värvide arv tasemete kaupa (indeks = tase - 1):
  // tase 1 = 2, 2-3 = 3, 4-5 = 4, 6-8 = 5, 9-10 = 6, 11-12 = 7
  const LEVEL_COLORS = Object.freeze([2, 3, 3, 4, 4, 5, 5, 5, 6, 6, 7, 7]);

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

  function clampLevel(level) {
    const n = Math.floor(Number(level) || 1);
    return Math.max(1, Math.min(MAX_LEVEL, n));
  }

  function isGlassDone(glass, hiddenCount) {
    if (!glass || glass.length !== CAPACITY) return false;
    if (hiddenCount > 0) return false;
    const c = glass[0];
    return c > 0 && glass[1] === c && glass[2] === c && glass[3] === c;
  }

  function isGlassMonoVisible(glass, hiddenCount) {
    if (!glass || glass.length === 0) return false;
    if (hiddenCount > 0) return false;
    const c = glass[0];
    for (let i = 1; i < glass.length; i += 1) {
      if (glass[i] !== c) return false;
    }
    return true;
  }

  function isWon(glasses, hidden) {
    for (let i = 0; i < glasses.length; i += 1) {
      const g = glasses[i];
      if (g.length === 0) continue;
      if (!isGlassDone(g, hidden ? (hidden[i] || 0) : 0)) return false;
    }
    return true;
  }

  function visibleTopRun(glass, hiddenCount) {
    const len = glass.length;
    if (len === 0) return 0;
    const top = glass[len - 1];
    const minIdx = Math.max(0, Math.min(hiddenCount || 0, len - 1));
    let count = 1;
    for (let i = len - 2; i >= minIdx; i -= 1) {
      if (glass[i] === top) count += 1;
      else break;
    }
    return count;
  }

  function canPour(state, from, to) {
    if (!state || !Array.isArray(state.glasses)) return false;
    const f = Math.floor(from);
    const t = Math.floor(to);
    if (f !== from || t !== to || f === t) return false;
    if (f < 0 || f >= state.glasses.length || t < 0 || t >= state.glasses.length) return false;
    const src = state.glasses[f];
    const dst = state.glasses[t];
    if (!src || !dst || src.length === 0 || dst.length >= CAPACITY) return false;
    if (dst.length === 0) return true;
    return src[src.length - 1] === dst[dst.length - 1];
  }

  function pour(state, from, to) {
    if (!state || state.won || !canPour(state, from, to)) {
      return { ok: false, kind: 0, count: 0, completed: false, won: false };
    }
    const src = state.glasses[from];
    const dst = state.glasses[to];
    const hidFrom = state.hidden ? (state.hidden[from] || 0) : 0;
    const kind = src[src.length - 1];
    const run = visibleTopRun(src, hidFrom);
    const space = CAPACITY - dst.length;
    const count = Math.min(run, space);

    if (!state.history) state.history = [];
    state.history.push({
      from: from,
      to: to,
      kind: kind,
      count: count,
      prevHiddenFrom: hidFrom
    });

    for (let i = 0; i < count; i += 1) {
      dst.push(src.pop());
    }

    if (state.hidden) {
      if (src.length === 0) {
        state.hidden[from] = 0;
      } else if (state.hidden[from] >= src.length) {
        state.hidden[from] = src.length - 1;
      }
    }

    state.moves = (state.moves || 0) + 1;
    const hidTo = state.hidden ? (state.hidden[to] || 0) : 0;
    const completed = isGlassDone(dst, hidTo);
    const won = isWon(state.glasses, state.hidden);
    if (won) state.won = true;

    return {
      ok: true,
      kind: kind,
      count: count,
      completed: completed,
      won: won
    };
  }

  function undo(state) {
    if (!state || state.won || !state.history || state.history.length === 0) {
      return { ok: false };
    }
    const last = state.history.pop();
    const src = state.glasses[last.from];
    const dst = state.glasses[last.to];
    for (let i = 0; i < last.count; i += 1) {
      src.push(dst.pop());
    }
    if (state.hidden) {
      state.hidden[last.from] = last.prevHiddenFrom;
    }
    state.moves = Math.max(0, (state.moves || 1) - 1);
    return {
      ok: true,
      from: last.from,
      to: last.to,
      kind: last.kind,
      count: last.count
    };
  }

  function addGlass(state) {
    if (!state || state.won || state.extraGlassUsed) {
      return { ok: false };
    }
    state.glasses.push([]);
    if (!state.hidden) state.hidden = new Array(state.glasses.length - 1).fill(0);
    state.hidden.push(0);
    state.extraGlassUsed = true;
    return { ok: true, index: state.glasses.length - 1 };
  }

  function isStuck(state) {
    if (!state || state.won || !Array.isArray(state.glasses)) return false;
    const n = state.glasses.length;
    const hid = state.hidden || [];
    for (let i = 0; i < n; i += 1) {
      const src = state.glasses[i];
      if (src.length === 0) continue;
      if (isGlassDone(src, hid[i] || 0)) continue;
      const mono = isGlassMonoVisible(src, hid[i] || 0);
      for (let j = 0; j < n; j += 1) {
        if (i === j) continue;
        const dst = state.glasses[j];
        if (dst.length >= CAPACITY) continue;
        if (dst.length === 0) {
          if (!mono) return false;
        } else if (src[src.length - 1] === dst[dst.length - 1]) {
          return false;
        }
      }
    }
    return true;
  }

  // Min-heap A* otsingu jaoks
  function MinHeap() {
    this.a = [];
  }
  MinHeap.prototype.push = function (item) {
    const a = this.a;
    a.push(item);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p].f <= a[i].f) break;
      const tmp = a[p]; a[p] = a[i]; a[i] = tmp;
      i = p;
    }
  };
  MinHeap.prototype.pop = function () {
    const a = this.a;
    if (a.length === 0) return null;
    const top = a[0];
    const last = a.pop();
    if (a.length > 0) {
      a[0] = last;
      let i = 0;
      const n = a.length;
      while (true) {
        let s = i;
        const l = i * 2 + 1;
        const r = l + 1;
        if (l < n && a[l].f < a[s].f) s = l;
        if (r < n && a[r].f < a[s].f) s = r;
        if (s === i) break;
        const tmp = a[s]; a[s] = a[i]; a[i] = tmp;
        i = s;
      }
    }
    return top;
  };

  function encodeGlass(g, h) {
    const len = g.length;
    if (len === 0) return 0;
    let v = ((h || 0) << 15) | (len << 12);
    for (let i = 0; i < len; i += 1) {
      v |= (g[i] << (i * 3));
    }
    return v;
  }

  function hashState(glasses, hidden) {
    const n = glasses.length;
    const codes = new Array(n);
    for (let i = 0; i < n; i += 1) {
      codes[i] = encodeGlass(glasses[i], hidden[i]);
    }
    // Insertion sort on small array (4..10 elements)
    for (let i = 1; i < n; i += 1) {
      const key = codes[i];
      let j = i - 1;
      while (j >= 0 && codes[j] > key) {
        codes[j + 1] = codes[j];
        j -= 1;
      }
      codes[j + 1] = key;
    }
    let key = String(codes[0]);
    for (let i = 1; i < n; i += 1) {
      key += ',' + codes[i];
    }
    return key;
  }

  // Admissible heuristic: värviüleminekud + korduvad põhjavärvid + peidetud piirid
  function heuristic(glasses, hidden) {
    let h = 0;
    let bottomMask = 0;
    for (let i = 0; i < glasses.length; i += 1) {
      const g = glasses[i];
      const len = g.length;
      if (len === 0) continue;
      const bBit = 1 << g[0];
      if (bottomMask & bBit) {
        h += 1;
      } else {
        bottomMask |= bBit;
      }
      const hid = hidden[i] || 0;
      for (let k = 1; k < len; k += 1) {
        if (g[k] !== g[k - 1] || k <= hid) {
          h += 1;
        }
      }
    }
    return h;
  }

  function cloneGlasses(glasses) {
    const out = new Array(glasses.length);
    for (let i = 0; i < glasses.length; i += 1) {
      out[i] = glasses[i].slice();
    }
    return out;
  }

  function runAStar(startGlasses, startHidden, weight, maxNodes) {
    if (isWon(startGlasses, startHidden)) return [];

    const heap = new MinHeap();
    const bestG = new Map();
    const startKey = hashState(startGlasses, startHidden);
    const h0 = heuristic(startGlasses, startHidden);
    bestG.set(startKey, 0);

    heap.push({
      g: 0,
      f: weight * h0,
      glasses: startGlasses,
      hidden: startHidden,
      parent: null,
      from: -1,
      to: -1
    });

    let expanded = 0;
    const n = startGlasses.length;

    while (heap.a.length > 0 && expanded < maxNodes) {
      const node = heap.pop();
      expanded += 1;

      const glasses = node.glasses;
      const hidden = node.hidden;

      // Leia esimene tühi klaas (kõik tühjad on samaväärsed)
      let firstEmpty = -1;
      for (let i = 0; i < n; i += 1) {
        if (glasses[i].length === 0) {
          firstEmpty = i;
          break;
        }
      }

      for (let i = 0; i < n; i += 1) {
        const src = glasses[i];
        const sLen = src.length;
        if (sLen === 0) continue;
        const hidFrom = hidden[i] || 0;
        if (isGlassDone(src, hidFrom)) continue;

        const topColor = src[sLen - 1];
        const srcMono = isGlassMonoVisible(src, hidFrom);
        const run = visibleTopRun(src, hidFrom);

        for (let j = 0; j < n; j += 1) {
          if (i === j) continue;
          const dst = glasses[j];
          const dLen = dst.length;
          if (dLen >= CAPACITY) continue;

          if (dLen === 0) {
            if (j !== firstEmpty) continue;
            if (srcMono) continue;
          } else {
            if (dst[dLen - 1] !== topColor) continue;
            // Ära vala ühevärvilisest klaasist osaliselt, kui sihtklaas ei saa täis
            if (srcMono && run > CAPACITY - dLen && dLen + (CAPACITY - dLen) < CAPACITY) continue;
          }

          const count = Math.min(run, CAPACITY - dLen);
          const nextGlasses = cloneGlasses(glasses);
          const nextHidden = hidden.slice();
          const nSrc = nextGlasses[i];
          const nDst = nextGlasses[j];
          for (let c = 0; c < count; c += 1) {
            nDst.push(nSrc.pop());
          }
          if (nSrc.length === 0) {
            nextHidden[i] = 0;
          } else if (nextHidden[i] >= nSrc.length) {
            nextHidden[i] = nSrc.length - 1;
          }

          if (isWon(nextGlasses, nextHidden)) {
            const path = [{ from: i, to: j }];
            let cur = node;
            while (cur && cur.parent) {
              path.push({ from: cur.from, to: cur.to });
              cur = cur.parent;
            }
            path.reverse();
            return path;
          }

          const nextG = node.g + 1;
          const key = hashState(nextGlasses, nextHidden);
          const prevG = bestG.get(key);
          if (prevG !== undefined && prevG <= nextG) continue;
          bestG.set(key, nextG);

          const h = heuristic(nextGlasses, nextHidden);
          heap.push({
            g: nextG,
            f: nextG + weight * h,
            glasses: nextGlasses,
            hidden: nextHidden,
            parent: node,
            from: i,
            to: j
          });
        }
      }
    }

    return null;
  }

  /**
   * Leiab lahenduse käikude loendina [{ from, to }, ...] või null, kui lahendust pole.
   */
  function solve(state) {
    if (!state || !Array.isArray(state.glasses)) return null;
    const startGlasses = cloneGlasses(state.glasses);
    const startHidden = state.hidden ? state.hidden.slice() : new Array(startGlasses.length).fill(0);
    if (isWon(startGlasses, startHidden)) return [];

    // 1. Täpne või peaaegu lühim otsing väikese kaaluga
    const colors = state.colors || Math.max(2, startGlasses.length - 2);
    const firstWeight = colors <= 4 ? 1.0 : 1.35;
    const firstBudget = colors <= 4 ? 8000 : 10000;
    let sol = runAStar(startGlasses, startHidden, firstWeight, firstBudget);
    if (sol) return sol;

    // 2. Ahnem varuotsing raskemate seisude jaoks
    sol = runAStar(startGlasses, startHidden, 2.2, 18000);
    return sol;
  }

  function hint(state) {
    if (!state || state.won) return null;
    const sol = solve(state);
    if (!sol || sol.length === 0) return null;
    state.hints = (state.hints || 0) + 1;
    return { from: sol[0].from, to: sol[0].to };
  }

  function calcLevelScore(state) {
    if (!state) return 50;
    const colors = state.colors || 2;
    const base = 100 + 20 * colors;
    const par = state.par || 0;
    const moves = state.moves || 0;
    const parPart = moves <= par ? 100 : -(moves - par) * 5;
    const hintPen = (state.hints || 0) * 30;
    const extraPen = state.extraGlassUsed ? 40 : 0;
    return Math.max(50, base + parPart - hintPen - extraPen);
  }

  function assignHidden(level, colors, glasses, holder) {
    const hidden = new Array(glasses.length).fill(0);
    if (level < 6) return hidden;

    // Alates 6. tasemest peidetakse osa alumisi kihte
    const maxHid = level <= 7 ? 1 : (level <= 10 ? 2 : 3);
    const ratio = level === 6 ? 0.5 : (level <= 8 ? 0.65 : (level <= 10 ? 0.75 : 0.85));
    let anyHidden = false;
    for (let i = 0; i < colors; i += 1) {
      if (stepRng(holder) < ratio) {
        const count = 1 + Math.floor(stepRng(holder) * maxHid);
        hidden[i] = Math.min(CAPACITY - 1, count);
        anyHidden = true;
      }
    }
    if (!anyHidden) {
      hidden[0] = 1;
    }
    return hidden;
  }

  function hasCompletedGlass(glasses) {
    for (let i = 0; i < glasses.length; i += 1) {
      if (isGlassDone(glasses[i], 0)) return true;
    }
    return false;
  }

  function createLevel(level, seed) {
    const lvl = clampLevel(level);
    const colors = LEVEL_COLORS[lvl - 1];
    const baseSeed = hashSeed(seed);
    // Sega tase seemnesse, et sama seeme annaks eri tasemetel eri lauad
    const holder = { rng: hashSeed(baseSeed + ':' + lvl) };

    const totalGlasses = colors + EMPTY_GLASSES;

    for (let attempt = 0; attempt < 80; attempt += 1) {
      const pool = [];
      for (let c = 1; c <= colors; c += 1) {
        for (let k = 0; k < CAPACITY; k += 1) {
          pool.push(c);
        }
      }
      // Fisher-Yates segamine
      for (let i = pool.length - 1; i > 0; i -= 1) {
        const j = Math.floor(stepRng(holder) * (i + 1));
        const tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
      }

      const glasses = new Array(totalGlasses);
      for (let g = 0; g < colors; g += 1) {
        glasses[g] = pool.slice(g * CAPACITY, (g + 1) * CAPACITY);
      }
      for (let g = colors; g < totalGlasses; g += 1) {
        glasses[g] = [];
      }

      if (hasCompletedGlass(glasses)) continue;

      const hidden = assignHidden(lvl, colors, glasses, holder);
      const state = {
        level: lvl,
        seed: baseSeed,
        colors: colors,
        capacity: CAPACITY,
        glasses: glasses,
        hidden: hidden,
        par: 0,
        moves: 0,
        hints: 0,
        extraGlassUsed: false,
        won: false,
        history: []
      };

      const sol = solve(state);
      if (sol && sol.length >= colors) {
        state.par = sol.length;
        return state;
      }
    }

    // Deterministlik varulaud (ei tohiks kunagi vaja minna)
    const fallbackGlasses = [];
    for (let g = 0; g < colors; g += 1) {
      const row = [];
      for (let k = 0; k < CAPACITY; k += 1) {
        row.push(((g + k) % colors) + 1);
      }
      fallbackGlasses.push(row);
    }
    for (let e = 0; e < EMPTY_GLASSES; e += 1) fallbackGlasses.push([]);
    const fallbackHidden = assignHidden(lvl, colors, fallbackGlasses, holder);
    const fb = {
      level: lvl,
      seed: baseSeed,
      colors: colors,
      capacity: CAPACITY,
      glasses: fallbackGlasses,
      hidden: fallbackHidden,
      par: 0,
      moves: 0,
      hints: 0,
      extraGlassUsed: false,
      won: false,
      history: []
    };
    const fbSol = solve(fb);
    fb.par = fbSol ? fbSol.length : colors * 3;
    return fb;
  }

  AdModules.SortEngine = Object.freeze({
    CAPACITY: CAPACITY,
    MAX_LEVEL: MAX_LEVEL,
    LEVEL_COLORS: LEVEL_COLORS,
    createLevel: createLevel,
    canPour: canPour,
    pour: pour,
    undo: undo,
    addGlass: addGlass,
    hint: hint,
    isStuck: isStuck,
    solve: solve,
    calcLevelScore: calcLevelScore,
    isGlassDone: isGlassDone,
    isWon: isWon
  });
})(typeof window !== 'undefined' ? window : globalThis);
