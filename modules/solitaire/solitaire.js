/**
 * AdModules.Solitaire: kohvipasjanss (Klondike) nelja kohvikumastiga.
 * Kohv (uba, tops) käib saiakese (sarvesai, kaneelirull) peale ja vastupidi. Iga täis mast on tempel kliendikaardil.
 * Liides: mount(container, options) -> { reset, destroy, forceWin, getState }.
 * Iga jagamine on lahenduv: enne jagamist mängib arvuti laua sama vihjeloogikaga läbi.
 * Kaardipildid: assets/mangud/kohvikaardid.webp (suur) ja kohvikaardid-m.webp (telefon), 13 veergu x 4 masti.
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core || {
    resolveContainer: function (t) {
      if (!t) return null;
      return typeof t === 'string' ? document.querySelector(t) : (t instanceof Element ? t : null);
    },
    emit: function (el, name, detail, cb) {
      if (typeof cb === 'function') {
        try { cb(detail); } catch (_) {}
      }
      if (el && el.dispatchEvent) {
        el.dispatchEvent(new CustomEvent('ad-mod:' + name, { detail: detail, bubbles: true }));
      }
    },
    escapeHtml: function (s) {
      return String(s == null ? '' : s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },
    prefersReducedMotion: function () {
      return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }
  };

  const SUITS = Object.freeze([
    { id: 'bean', name: 'Kohviuba', full: 'Kohvioad', color: 'dark' },
    { id: 'croissant', name: 'Sarvesai', full: 'Sarvesaiad', color: 'light' },
    { id: 'cup', name: 'Topsikohv', full: 'Topsikohvid', color: 'dark' },
    { id: 'roll', name: 'Kaneelirull', full: 'Kaneelirullid', color: 'light' }
  ]);
  const SUIT_MAP = Object.freeze(SUITS.reduce(function (m, x) { m[x.id] = x; return m; }, {}));
  // Rida ja veerg kaardipildil.
  const ROW = Object.freeze({ bean: 0, cup: 1, croissant: 2, roll: 3 });
  const COL = Object.freeze(['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']);
  const SUIT_PATH = Object.freeze({
    bean: 'M12.1 28.6L12.0 28.8L11.9 29.0L12.0 29.2L12.2 29.4L13.3 29.5L14.7 29.4L16.0 29.1L17.1 28.8L18.2 28.3L19.2 27.7L20.0 27.2L21.0 26.4L21.7 25.8L22.6 24.8L23.4 23.8L24.2 22.6L24.7 21.8L25.4 20.5L25.9 19.3L26.2 18.3L26.6 17.0L26.8 16.0L27.0 14.7L27.1 13.7L27.1 12.4L27.0 11.2L26.7 10.0L26.5 9.1L26.1 8.0L25.8 7.2L25.2 6.3L24.7 5.6L24.0 4.8L23.3 4.2L23.2 4.2L23.0 4.3L20.9 5.7L19.6 6.7L18.9 7.4L18.3 8.0L17.6 9.1L17.3 9.9L17.1 10.7L16.9 12.1L17.0 13.6L17.5 17.6L17.6 19.4L17.5 21.2L17.2 22.4L16.9 23.4L16.6 24.0L16.1 25.0L15.7 25.5L14.9 26.4L14.0 27.2ZM8.5 27.7L8.8 27.8L9.0 27.7L11.1 26.3L12.4 25.3L13.1 24.6L13.7 23.9L14.2 23.3L14.6 22.5L14.9 21.3L15.1 19.9L15.0 18.4L14.5 14.4L14.4 12.6L14.5 10.8L14.8 9.6L14.9 9.0L15.3 8.0L16.0 6.9L16.7 6.0L17.6 5.2L18.5 4.4L20.0 3.3L20.1 3.1L20.1 2.9L20.0 2.8L19.8 2.7L19.0 2.5L17.9 2.5L17.1 2.6L16.0 2.9L15.2 3.1L14.1 3.5L13.3 4.0L12.3 4.6L11.5 5.2L10.5 6.0L9.8 6.7L9.0 7.7L8.4 8.5L7.6 9.6L7.1 10.5L6.5 11.8L6.1 12.7L5.7 14.0L5.4 15.0L5.1 16.3L5.0 17.3L4.9 18.6L4.9 19.6L5.0 20.8L5.2 21.8L5.5 22.9L5.8 23.8L6.2 24.8L6.6 25.5L7.3 26.4L7.8 27.0Z',
    cup: 'M5.1 5.0L4.8 5.2L4.6 5.5L4.6 7.6L4.6 7.8L4.7 8.0L4.9 8.1L5.1 8.2L26.8 8.2L27.0 8.2L27.2 8.1L27.3 7.9L27.4 7.7L27.4 5.6L27.3 5.3L27.1 5.1L26.9 5.0L25.2 5.0L24.9 4.8L24.7 4.6L23.9 2.2L23.7 1.9L23.4 1.8L8.5 1.8L8.3 1.9L8.1 2.2L7.3 4.6L7.1 4.8L6.8 5.0ZM7.3 9.4L7.0 9.6L6.8 9.8L6.7 10.2L7.1 14.2L24.9 14.2L25.3 10.2L25.2 9.8L25.0 9.5L24.7 9.4L24.5 9.4L7.5 9.4ZM24.7 15.6L7.3 15.6L8.1 23.0L23.9 23.0ZM8.8 29.4L8.9 29.6L9.1 29.9L9.3 30.0L9.5 30.0L22.7 30.0L23.0 29.8L23.3 29.4L23.8 24.4L8.2 24.4Z',
    croissant: 'M22.7 10.2L22.2 11.2L22.2 11.4L22.3 11.5L22.5 11.6L30.1 12.8L30.4 12.7L30.5 12.5L30.4 11.4L30.1 10.0L29.7 8.8L29.1 7.6L28.4 6.6L27.9 6.1L27.0 5.3L26.3 4.9L25.5 4.9L25.3 4.9L24.4 5.4L24.0 6.0L23.8 6.6L23.0 9.3ZM20.3 13.3L20.1 13.6L20.2 13.9L27.7 20.5L27.9 20.6L28.2 20.5L29.1 18.9L29.9 17.0L30.1 16.2L30.4 14.9L30.4 14.5L30.3 14.3L30.1 14.2L21.0 12.8L20.8 12.9ZM18.1 14.4L17.9 14.5L17.9 14.8L21.1 25.7L21.2 25.9L21.5 25.9L23.4 24.9L24.7 24.1L26.5 22.6L26.9 22.1L26.9 21.8L26.8 21.7L18.7 14.4L18.4 14.3ZM12.9 26.7L14.4 27.0L16.1 27.1L18.4 26.8L19.5 26.6L19.7 26.4L19.7 26.2L16.4 14.7L16.3 14.6L16.1 14.5L15.8 14.5L15.6 14.7L12.3 26.2L12.3 26.3L12.4 26.5ZM5.2 21.7L5.1 21.9L5.2 22.2L6.1 23.1L7.3 24.1L8.6 24.9L9.9 25.6L10.5 25.9L10.8 25.8L10.9 25.7L14.1 14.8L14.1 14.6L14.1 14.5L13.6 14.3L13.3 14.4ZM1.6 14.8L1.9 16.3L2.6 18.3L3.3 19.6L3.7 20.3L3.9 20.5L4.1 20.6L4.3 20.5L11.8 13.9L11.9 13.7L11.9 13.5L11.8 13.3L11.2 12.9L11.0 12.8L1.8 14.2L1.6 14.4ZM1.5 12.4L1.6 12.7L1.9 12.8L9.5 11.6L9.8 11.5L9.8 11.3L9.8 11.1L9.3 10.2L9.0 9.3L8.1 6.1L7.6 5.4L6.6 4.9L5.7 5.0L5.1 5.3L4.5 5.6L3.6 6.5L2.9 7.6L2.6 8.2L2.1 9.4L1.7 10.7Z',
    roll: 'M16.2 17.0L16.3 16.7L16.1 16.3L16.1 15.9L16.1 15.7L16.3 15.4L16.6 15.2L16.9 15.1L17.3 15.1L17.6 15.3L17.9 15.7L18.1 16.2L18.2 16.9L18.1 17.4L17.8 18.0L17.4 18.5L17.0 18.8L16.4 19.1L15.4 19.3L14.7 19.3L14.1 19.2L13.7 19.0L13.0 18.6L12.5 18.1L12.2 17.7L11.7 16.9L11.5 16.3L11.4 15.3L11.4 14.7L11.6 14.0L12.0 13.0L12.3 12.4L12.8 11.8L13.3 11.4L13.8 11.0L14.9 10.5L15.7 10.3L17.0 10.2L17.9 10.3L19.2 10.7L20.0 11.1L20.6 11.5L21.1 12.0L21.7 12.6L22.1 13.3L22.5 13.9L22.8 14.7L23.0 15.6L23.1 16.5L23.1 17.3L23.0 18.1L22.7 19.1L22.4 19.9L22.0 20.7L21.5 21.4L20.9 22.1L20.1 22.7L19.3 23.3L18.4 23.7L17.5 24.0L16.6 24.2L15.6 24.4L14.6 24.3L13.4 24.2L12.5 23.9L11.6 23.6L10.5 23.0L9.7 22.4L9.0 21.7L8.2 20.8L7.6 19.8L7.1 18.9L6.8 17.9L6.5 16.8L6.4 15.5L6.4 14.3L6.6 13.2L6.9 12.1L7.3 11.0L7.9 9.9L8.6 8.9L9.4 8.0L10.5 7.2L11.5 6.5L12.6 6.0L13.9 5.5L15.1 5.2L16.3 5.1L17.8 5.1L19.1 5.3L20.4 5.7L21.5 6.2L22.8 6.9L23.9 7.7L24.9 8.5L25.8 9.7L26.6 10.9L27.2 12.2L27.7 13.4L28.0 14.8L28.2 16.4L28.1 17.9L27.9 19.3L27.6 20.7L27.0 22.1L26.2 23.5L25.4 24.7L24.6 25.6L24.6 25.9L24.9 26.2L25.2 26.2L25.4 26.1L26.2 25.3L27.1 24.2L28.0 22.8L28.9 21.0L29.4 19.3L29.7 17.4L29.8 15.7L29.6 14.0L29.4 12.6L29.0 11.3L28.5 10.1L27.8 8.9L27.1 7.8L26.2 6.7L25.3 5.8L24.2 4.9L23.1 4.2L21.9 3.5L20.6 3.0L19.3 2.6L18.0 2.3L16.7 2.2L15.3 2.2L14.0 2.4L13.0 2.5L11.8 2.8L11.2 3.1L9.7 3.9L8.4 4.7L7.2 5.8L6.0 7.0L5.2 8.3L4.4 9.7L3.8 11.2L3.4 12.7L3.2 14.2L3.2 15.7L3.4 17.3L3.7 18.8L4.2 20.2L4.9 21.5L5.7 22.8L6.6 23.9L7.7 24.9L9.0 25.8L10.2 26.4L11.5 26.9L12.9 27.3L14.2 27.5L15.6 27.5L17.0 27.4L18.4 27.1L19.7 26.6L20.8 26.1L21.9 25.3L23.0 24.5L23.9 23.4L24.7 22.4L25.2 21.3L25.7 20.2L26.1 18.9L26.2 17.6L26.3 16.4L26.2 15.2L25.9 14.0L25.5 12.9L24.9 11.8L24.3 10.8L23.6 9.9L22.7 9.2L21.7 8.4L20.8 7.9L19.8 7.5L18.6 7.2L17.5 7.0L16.4 7.0L15.4 7.1L14.4 7.3L13.3 7.7L12.5 8.1L11.6 8.7L10.8 9.3L10.1 10.1L9.5 11.0L9.1 11.7L8.7 12.6L8.4 13.7L8.3 14.5L8.3 15.4L8.4 16.5L8.5 17.3L8.8 18.1L9.3 19.0L9.7 19.6L10.3 20.3L11.0 21.0L11.6 21.4L12.3 21.8L13.2 22.1L13.8 22.3L14.6 22.4L15.5 22.5L16.2 22.4L16.9 22.2L17.7 21.9L18.9 21.2L19.5 20.7L20.0 20.2L20.4 19.6L20.9 18.5L21.2 17.2L21.2 16.5L21.0 15.3L20.5 14.2L19.8 13.3L19.0 12.7L18.4 12.4L17.5 12.1L16.9 12.1L16.1 12.1L15.5 12.3L14.8 12.6L14.2 13.1L13.7 13.9L13.5 14.2L13.3 14.8L13.3 15.6L13.6 16.4L14.1 17.0L14.4 17.2L14.8 17.4L15.2 17.5L15.6 17.4L15.9 17.3Z'
  });

  const MODE_TABLE = {
    quick: {
      id: 'quick',
      label: 'Kiire',
      cols: 5,
      drawCount: 1,
      ranks: [1, 2, 3, 4, 5, 6, 7],
      rankLabels: { 1: 'A', 2: '2', 3: '3', 4: '4', 5: 'J', 6: 'Q', 7: 'K' },
      topRank: 7,
      totalCards: 28
    },
    draw1: {
      id: 'draw1',
      label: '52 • D1',
      cols: 7,
      drawCount: 1,
      ranks: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
      rankLabels: { 1: 'A', 2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10', 11: 'J', 12: 'Q', 13: 'K' },
      topRank: 13,
      totalCards: 52
    },
    draw3: {
      id: 'draw3',
      label: '52 • D3',
      cols: 7,
      drawCount: 3,
      ranks: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
      rankLabels: { 1: 'A', 2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10', 11: 'J', 12: 'Q', 13: 'K' },
      topRank: 13,
      totalCards: 52
    }
  };
  // Päeva laud: Tavalise reeglid, aga jagamine tuleb kuupäevast ja on kõigil sama.
  MODE_TABLE.daily = Object.assign({}, MODE_TABLE.draw1, { id: 'daily', label: 'Päeva laud' });
  const GAME_MODES = Object.freeze(MODE_TABLE);

  function suitIconSvg(suitId) {
    return '<svg class="pm-sol-suit" viewBox="0 0 32 32" aria-hidden="true"><path fill-rule="evenodd" d="' + SUIT_PATH[suitId] + '"/></svg>';
  }

  // Juhuslikkuse allikas jagamisel. Päeva laual arvutatakse arvud kuupäevast.
  let rng = Math.random;
  function seeded(text) {
    let a = 2166136261;
    for (let i = 0; i < text.length; i += 1) a = Math.imul(a ^ text.charCodeAt(i), 16777619);
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function dayKey(shift) {
    const d = new Date();
    d.setDate(d.getDate() + (shift || 0));
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  // Mitu päeva järjest on päeva laud mängitud. Hoitakse ainult mängija enda brauseris.
  const DAY_STORE = 'kohvipasjanss-paev';
  function readDay() { try { return JSON.parse(window.localStorage.getItem(DAY_STORE)) || {}; } catch (_) { return {}; } }
  function markDay(day) {
    const old = readDay();
    if (old.day === day) return old.run;
    const run = old.day === dayKey(-1) ? (old.run || 0) + 1 : 1;
    try { window.localStorage.setItem(DAY_STORE, JSON.stringify({ day: day, run: run })); } catch (_) {}
    return run;
  }

  function shuffleArray(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }

  function createDeckForSpec(spec) {
    const deck = [];
    for (let s = 0; s < SUITS.length; s += 1) {
      const suit = SUITS[s];
      for (let r = 0; r < spec.ranks.length; r += 1) {
        const rank = spec.ranks[r];
        deck.push({
          id: suit.id + '-' + rank,
          suit: suit.id,
          color: suit.color,
          rank: rank,
          label: spec.rankLabels[rank],
          faceUp: false
        });
      }
    }
    return deck;
  }

  function verifyDeckIntegrity(st) {
    if (!st || !st.spec) return false;
    const spec = st.spec;
    const seen = new Set();
    let count = 0;
    const addPile = function (pile) {
      if (!Array.isArray(pile)) return false;
      for (let i = 0; i < pile.length; i += 1) {
        const c = pile[i];
        if (!c || !c.id || !SUIT_MAP[c.suit] || c.rank < 1 || c.rank > spec.topRank || seen.has(c.id)) return false;
        seen.add(c.id);
        count += 1;
      }
      return true;
    };
    if (!addPile(st.stock) || !addPile(st.waste)) return false;
    for (let s = 0; s < SUITS.length; s += 1) {
      if (!addPile(st.foundations[SUITS[s].id])) return false;
    }
    if (!Array.isArray(st.tableau) || st.tableau.length !== spec.cols) return false;
    for (let col = 0; col < spec.cols; col += 1) {
      if (!addPile(st.tableau[col])) return false;
    }
    return count === spec.totalCards && seen.size === spec.totalCards;
  }

  function emptyPiles() { return { bean: [], cup: [], croissant: [], roll: [] }; }

  // Kas pakis on veel mõni kaart, mis edasi aitab? Keerab koopia ühe korra läbi.
  function packHelps(src) {
    const st = cloneBoard(src);
    st.spec = src.spec;
    for (let n = (st.stock.length + st.waste.length) * 2 + 4; n > 0; n -= 1) {
      turnPack(st, src.drawCount);
      const h = hintFor(st);
      if (h && h.from.zone !== 'stock') return true;
    }
    return false;
  }
  function turnPack(st, count) {
    if (st.stock.length) {
      for (let i = 0; i < count && st.stock.length; i += 1) { const c = st.stock.pop(); c.faceUp = true; st.waste.push(c); }
    } else {
      while (st.waste.length) { const c = st.waste.pop(); c.faceUp = false; st.stock.push(c); }
    }
  }

  // Mängib seisu vihjete järgi edasi. onMove(kaardid, siht, mitmes käik) võib tagastada false ja sellega lõpetada.
  // Tõene, kui vihjeid järgides jõuab lõpuni.
  function playOut(src, onMove) {
    const st = cloneBoard(src);
    st.spec = src.spec;
    let idle = 0, taps = 0;
    for (let n = 0; n < 900; n += 1) {
      const h = hintFor(st);
      if (!h) return false;
      taps += 1;
      if (h.from.zone === 'stock') {
        turnPack(st, src.drawCount);
        idle += 1;
        if (idle > (st.stock.length + st.waste.length) / src.drawCount + 3) return false;
        continue;
      }
      idle = 0;
      const moved = h.from.zone === 'waste' ? [st.waste.pop()] : st.tableau[h.from.col].splice(h.from.index);
      if (onMove && onMove(moved, h.to, taps) === false) return false;
      const dst = h.to.zone === 'foundation' ? st.foundations[h.to.suit] : st.tableau[h.to.col];
      moved.forEach(function (c) { dst.push(c); });
      if (h.from.zone === 'tableau') { const left = st.tableau[h.from.col]; if (left.length) left[left.length - 1].faceUp = true; }
      if (SUITS.every(function (x) { return st.foundations[x.id].length === st.spec.topRank; })) return true;
    }
    return false;
  }
  function isWinnable(src) { return playOut(src); }

  // Hea algus: üks äss on kohe lahti ja enne pakini jõudmist on vähemalt kolm käiku.
  function startsWell(dealt) {
    if (!dealt.tableau.some(function (col) { return col[col.length - 1].rank === 1; })) return false;
    let moves = 0;
    playOut(dealt, function (c, to, taps) { if (taps !== moves + 1) return false; moves += 1; return moves < 3; });
    return moves >= 3;
  }

  function dealWinnable(modeId, seed) {
    rng = seed ? seeded(seed) : Math.random;
    try { return findDeal(modeId); } finally { rng = Math.random; }
  }
  function findDeal(modeId) {
    let dealt = null, spare = null;
    for (let i = 0; i < 1500; i += 1) {
      dealt = dealKlondike(modeId);
      const good = startsWell(dealt);
      if (!good && (spare || i < 300)) continue;
      if (!isWinnable(dealt)) continue;
      if (good) return dealt;
      spare = dealt;
    }
    return spare || dealt;
  }

  function dealKlondike(modeId) {
    const spec = GAME_MODES[modeId] || GAME_MODES.draw1;
    let deck = shuffleArray(createDeckForSpec(spec));

    if (spec.id === 'quick') {
      // 28-kaardiline kiire voor (5 veergu = 15 kaarti, varupakis 13 kaarti; vähemalt 2 Ässa ja Q/K kohe nähtaval)
      const aces = deck.filter(function (c) { return c.rank === 1; });
      const royals = deck.filter(function (c) { return c.rank >= spec.topRank - 1; });
      const rest = deck.filter(function (c) { return c.rank !== 1 && c.rank < spec.topRank - 1; });
      const promoted = [];
      if (aces.length >= 2) promoted.push(aces.pop(), aces.pop());
      if (royals.length >= 2) promoted.push(royals.pop(), royals.pop());
      const pool = shuffleArray(rest.concat(aces, royals));
      const tableau = [];
      let pIdx = 0;
      for (let col = 0; col < spec.cols; col += 1) {
        const pile = [];
        for (let row = 0; row <= col; row += 1) {
          const isTop = row === col;
          let card;
          if (isTop && promoted.length > 0 && (col === 0 || col === 2 || col === 3 || col === 4)) {
            card = promoted.shift();
          } else {
            card = pool[pIdx];
            pIdx += 1;
          }
          card.faceUp = isTop;
          pile.push(card);
        }
        tableau.push(pile);
      }
      const stock = pool.slice(pIdx).concat(promoted).map(function (c) {
        c.faceUp = false;
        return c;
      });
      const dealt = {
        mode: spec.id,
        spec: spec,
        drawCount: spec.drawCount,
        stock: stock,
        waste: [],
        foundations: emptyPiles(),
        tableau: tableau
      };
      verifyDeckIntegrity(dealt);
      return dealt;
    }

    // Täispikk 52-kaardiline Klondike (7 veergu = 28 kaarti, 24 varupakis)
    const tableau = [];
    let idx = 0;
    for (let col = 0; col < spec.cols; col += 1) {
      const pile = [];
      for (let row = 0; row <= col; row += 1) {
        const card = deck[idx];
        idx += 1;
        card.faceUp = row === col;
        pile.push(card);
      }
      tableau.push(pile);
    }
    const stock = deck.slice(idx).map(function (c) {
      c.faceUp = false;
      return c;
    });
    const dealt = {
      mode: spec.id,
      spec: spec,
      drawCount: spec.drawCount,
      stock: stock,
      waste: [],
      foundations: emptyPiles(),
      tableau: tableau
    };
    verifyDeckIntegrity(dealt);
    return dealt;
  }

  function cloneBoard(st) {
    const cloneCard = function (c) {
      return { id: c.id, suit: c.suit, color: c.color, rank: c.rank, label: c.label, faceUp: c.faceUp };
    };
    return {
      stock: st.stock.map(cloneCard),
      waste: st.waste.map(cloneCard),
      foundations: SUITS.reduce(function (m, x) { m[x.id] = st.foundations[x.id].map(cloneCard); return m; }, {}),
      tableau: st.tableau.map(function (col) { return col.map(cloneCard); }),
      score: st.score,
      moves: st.moves,
      streak: st.streak,
      recycles: st.recycles,
      paid: Object.assign({}, st.paid),
      order: st.order,
      served: st.served,
      orderedProducts: Object.assign({}, st.orderedProducts),
      lastOrder: st.lastOrder,
      jokerUsed: st.jokerUsed
    };
  }

  function isValidTableauSequence(cards) {
    if (!Array.isArray(cards) || cards.length === 0) return false;
    for (let i = 0; i < cards.length; i += 1) {
      if (!cards[i] || !cards[i].faceUp) return false;
      if (i > 0) {
        const prev = cards[i - 1];
        const curr = cards[i];
        if (prev.color === curr.color || curr.rank !== prev.rank - 1) return false;
      }
    }
    return true;
  }

  function canMoveToFoundation(card, foundationPile, targetSuit) {
    if (!card || !card.faceUp || !Array.isArray(foundationPile)) return false;
    if (targetSuit && card.suit !== targetSuit) return false;
    if (foundationPile.length > 0 && foundationPile[0].suit !== card.suit) return false;
    return card.rank === foundationPile.length + 1;
  }

  function canMoveToTableau(cards, targetCol, topRank) {
    if (!isValidTableauSequence(cards) || !Array.isArray(targetCol)) return false;
    const lead = cards[0];
    if (targetCol.length === 0) {
      return lead.rank === topRank;
    }
    const topCard = targetCol[targetCol.length - 1];
    if (!topCard || !topCard.faceUp) return false;
    return topCard.color !== lead.color && lead.rank === topCard.rank - 1;
  }

  // Järgmine kasulik käik. Edasi-tagasi tõstmist ei paku: veerust tõstab ainult siis, kui see avab kaardi või vabastab veeru.
  function hintFor(st) {
    const top = st.spec.topRank, cols = st.tableau, w = st.waste[st.waste.length - 1];
    if (w && canMoveToFoundation(w, st.foundations[w.suit], w.suit)) return { from: { zone: 'waste' }, to: { zone: 'foundation', suit: w.suit } };
    for (let c = 0; c < cols.length; c += 1) {
      const k = cols[c][cols[c].length - 1];
      if (k && canMoveToFoundation(k, st.foundations[k.suit], k.suit)) return { from: { zone: 'tableau', col: c, index: cols[c].length - 1 }, to: { zone: 'foundation', suit: k.suit } };
    }
    let kingWaits = Boolean(w && w.rank === top);
    cols.forEach(function (p) { p.forEach(function (k, i) { if (i > 0 && k.faceUp && k.rank === top) kingWaits = true; }); });
    const order = cols.map(function (p, c) { return { c: c, i: p.findIndex(function (k) { return k.faceUp; }) }; }).filter(function (o) { return o.i >= 0; }).sort(function (a, b) { return b.i - a.i; });
    for (let n = 0; n < order.length; n += 1) {
      const o = order[n], run = cols[o.c].slice(o.i);
      if (o.i === 0 && (!kingWaits || run[0].rank === top)) continue;
      for (let d = 0; d < cols.length; d += 1) {
        if (d !== o.c && canMoveToTableau(run, cols[d], top)) return { from: { zone: 'tableau', col: o.c, index: o.i }, to: { zone: 'tableau', col: d, index: Math.max(0, cols[d].length - 1) } };
      }
    }
    if (w) {
      for (let d = 0; d < cols.length; d += 1) {
        if (canMoveToTableau([w], cols[d], top)) return { from: { zone: 'waste' }, to: { zone: 'tableau', col: d, index: Math.max(0, cols[d].length - 1) } };
      }
    }
    return st.stock.length || st.waste.length ? { from: { zone: 'stock' }, to: { zone: 'stock' } } : null;
  }

  const ICON = {
    undo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7 4.500 11.500 9 16M5 11.500h9a5 5 0 0 1 0 10h-2"/></svg>',
    hint: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.500 18h5M10.500 21h3M12 3a6 6 0 0 0-3.500 10.900c.6.500 1 1.200 1 2.100h5c0-.9.4-1.600 1-2.100A6 6 0 0 0 12 3z"/></svg>',
    fresh: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.500 12a7.500 7.500 0 1 1-2.200-5.300L19.500 9M19.500 4.500V9H15"/></svg>',
    sound: function (on) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z' + (on ? 'M15.500 9a4.200 4.200 0 0 1 0 6M18.200 6.500a7.800 7.800 0 0 1 0 11' : 'M16 9.500l5 5M21 9.500l-5 5') + '"/></svg>'; }
  };
  const RULE = 'Kohv käib saiakese peale, saiake kohvi peale';
  // Auhinnaastmed: done = mitu protsenti kaartidest on üleval oma masti juures, pct = soodustus.
  const GOALS = Object.freeze([{ done: 25, pct: 10 }, { done: 60, pct: 15 }, { done: 100, pct: 20 }]);
  // Tellimused. Pildikaardi nimi on sama mis pildil. many = mitu tükki tellitakse.
  const PRODUCTS = Object.freeze({
    'bean-J': 'Espresso', 'bean-Q': 'Cappuccino', 'bean-K': 'Latte', 'cup-J': 'Filtrikohv', 'cup-Q': 'Frapee', 'cup-K': 'Jäälatte',
    'croissant-J': 'Mandlisai', 'croissant-Q': 'Šokolaadisai', 'croissant-K': 'Marjasai', 'roll-J': 'Kaneelirull', 'roll-Q': 'Mustikamuffin', 'roll-K': 'Šokolaadikook'
  });
  const MANY = Object.freeze({ bean: 'pakki kohviube', cup: 'topsikohvi', croissant: 'sarvesaia', roll: 'kaneelirulli' });
  const ORDER_BONUS = 50;
  const ORDER_PATIENCE = 40; // nii mitme käigu järel tuleb uus klient
  const IDLE_HINT_SEC = 8;

  function readGoals(list) {
    const ok = (Array.isArray(list) ? list : []).map(function (g) { return { done: Math.max(1, Math.min(100, Number(g && g.done))), pct: Number(g && g.pct) }; })
      .filter(function (g) { return g.done > 0 && g.pct > 0; }).sort(function (a, b) { return a.done - b.done; });
    return ok.length ? ok : GOALS;
  }

  // Helid arvutatakse koodis, iga heli tehakse valmis esimesel kasutusel.
  // Salvestatud helid: options.sounds = { dir: 'assets/mangud/heli/', files: { slide: ['slide-1.mp3', 'slide-2.mp3'], bell: ['bell.mp3'] } }.
  // Failiga heli asendab koodis tehtud heli. Kui fail ei tule kohale, jääb koodis tehtud heli.
  // Sisse ja välja lülitab sama nupp mis teistes mängudes (Core.Sound).
  const SFX = (function () {
    const TAU = Math.PI * 2;
    // Ribafiltriga müra. cut ja width võivad ajas muutuda (t = 0..1).
    function hiss(out, sr, o) {
      const n0 = Math.floor((o.at || 0) * sr), n = Math.floor(o.len * sr);
      let low = 0, band = 0;
      for (let i = 0; i < n && n0 + i < out.length; i += 1) {
        const t = i / n, f = 2 * Math.sin(Math.PI * Math.min(0.16, o.cut(t) / sr)), q = o.width || 0.9;
        const high = (Math.random() * 2 - 1) - low - q * band;
        band += f * high; low += f * band;
        out[n0 + i] += band * o.env(t) * o.vol;
      }
    }
    // Helisev osa: sumbuvad siinused. list = [sagedus, tugevus, sumbumine sekundites]
    function ring(out, sr, at, list, vol) {
      const n0 = Math.floor(at * sr);
      list.forEach(function (p) {
        for (let i = 0; n0 + i < out.length; i += 1) {
          const t = i / sr, e = Math.exp(-t / p[2]);
          if (e < 0.0008) break;
          out[n0 + i] += Math.sin(TAU * p[0] * t) * e * Math.min(1, t * 220) * p[1] * vol;
        }
      });
    }
    const fall = function (k) { return function (t) { return Math.exp(-t * k) * (1 - t); }; };
    const swell = function (t) { return Math.pow(Math.sin(Math.PI * Math.pow(t, 0.7)), 1.5); };
    const flat = function (f) { return function () { return f; }; };
    // Paber laskub paberile või nahale: pehme õhuline sahin, ilma löögi ja klõpsuta.
    const settle = function (t) { return Math.min(1, t * 7) * Math.pow(1 - t, 2.4); };
    function pat(out, sr, at, vol) {
      const j = 0.9 + Math.random() * 0.2;
      hiss(out, sr, { at: at, len: 0.1, cut: function (t) { return (1250 - 650 * t) * j; }, env: settle, vol: 0.5 * vol, width: 1.2 });
      hiss(out, sr, { at: at + 0.004, len: 0.06, cut: flat(2500 * j), env: settle, vol: 0.13 * vol, width: 1.1 });
    }
    function bell(out, sr, at, f, vol, long) {
      ring(out, sr, at, [[f, 0.5, 0.36 * long], [f * 2.004, 0.13, 0.18 * long], [f * 2.76, 0.07, 0.09 * long]], vol);
    }
    // [pikkus sekundites, mitu varianti, joonistaja]
    const KIT = {
      slide: [0.2, 3, function (o, sr) { const a = 1300 + Math.random() * 300; hiss(o, sr, { len: 0.19, cut: function (t) { return a + t * 900; }, env: swell, vol: 0.26, width: 1.1 }); }],
      flick: [0.14, 2, function (o, sr) { hiss(o, sr, { len: 0.13, cut: function (t) { return 1500 + t * 900; }, env: swell, vol: 0.2, width: 1.1 }); }],
      place: [0.12, 4, function (o, sr) { pat(o, sr, 0, 0.9); }],
      pick: [0.09, 2, function (o, sr) { hiss(o, sr, { len: 0.085, cut: function (t) { return 1500 + t * 600; }, env: swell, vol: 0.17, width: 1.1 }); }],
      riffle: [0.72, 2, function (o, sr) { for (let i = 0, t = 0; i < 24; i += 1) { pat(o, sr, t, 0.22 + 0.2 * Math.sin(i / 24 * Math.PI)); t += 0.016 + 0.012 * Math.abs(i / 12 - 1) + Math.random() * 0.006; } }],
      up: [0.6, 1, function (o, sr) { bell(o, sr, 0.004, 1046.5, 0.2, 0.45); }],
      stamp: [1.1, 1, function (o, sr) { ring(o, sr, 0, [[92, 0.6, 0.08]], 0.6); hiss(o, sr, { len: 0.14, cut: flat(620), env: settle, vol: 0.55 }); [1046.5, 1318.5, 1568].forEach(function (f, i) { bell(o, sr, 0.1 + i * 0.075, f, 0.2, 0.8); }); }],
      bell: [1.3, 1, function (o, sr) { bell(o, sr, 0, 1568, 0.17, 0.9); bell(o, sr, 0.16, 1568, 0.2, 1.1); }],
      code: [1.3, 1, function (o, sr) { [784, 1046.5, 1318.5, 1568].forEach(function (f, i) { bell(o, sr, i * 0.085, f, 0.2, 0.9); }); }],
      miss: [0.22, 1, function (o, sr) { [0, 0.085].forEach(function (t) { hiss(o, sr, { at: t, len: 0.08, cut: flat(420), env: settle, vol: 0.6 }); }); }],
      win: [2.6, 1, function (o, sr) { [523.25, 659.25, 784, 1046.5, 1318.5, 1568, 2093].forEach(function (f, i) { bell(o, sr, i * 0.1, f, 0.2, 1.2); }); [1046.5, 1318.5, 1568].forEach(function (f) { bell(o, sr, 0.86, f, 0.17, 2); }); }]
    };
    const on = function () { return !Core.Sound || Core.Sound.isEnabled(); };

    function create(rec) {
      let ac = null, master = null, failed = false;
      const bank = {};
      function wake() {
        if (failed || !on()) return null;
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        try {
          if (!ac) {
            ac = new Ctx();
            load();
            master = ac.createGain();
            const limit = ac.createDynamicsCompressor();
            limit.threshold.value = -12; limit.ratio.value = 6; limit.attack.value = 0.002; limit.release.value = 0.12;
            const soft = ac.createBiquadFilter(); // võtab kõigilt helidelt terava ülemise otsa
            soft.type = 'lowpass'; soft.frequency.value = 5200; soft.Q.value = 0.4;
            master.connect(soft); soft.connect(limit); limit.connect(ac.destination);
          }
          if (ac.state === 'suspended') ac.resume().catch(function () {});
          master.gain.value = 0.9;
          return ac;
        } catch (_) { failed = true; return null; }
      }
      function load() {
        const files = rec && rec.files;
        if (!files || !window.fetch) return;
        Object.keys(files).forEach(function (name) {
          if (!KIT[name]) return;
          const got = [];
          [].concat(files[name]).forEach(function (f) {
            fetch((rec.dir || '') + f).then(function (x) { if (!x.ok) throw new Error(f); return x.arrayBuffer(); })
              .then(function (b) { return new Promise(function (ok, no) { if (ac) ac.decodeAudioData(b, ok, no); }); })
              .then(function (b) { got.push(b); bank[name] = got; }).catch(function () {});
          });
        });
      }
      function buffers(name) {
        if (!bank[name]) {
          const k = KIT[name];
          bank[name] = [];
          for (let v = 0; v < k[1]; v += 1) {
            const b = ac.createBuffer(1, Math.ceil(k[0] * ac.sampleRate), ac.sampleRate), d = b.getChannelData(0), tail = Math.min(d.length, Math.floor(ac.sampleRate * 0.012));
            k[2](d, ac.sampleRate);
            for (let i = 0; i < tail; i += 1) d[d.length - 1 - i] *= i / tail;
            bank[name].push(b);
          }
        }
        return bank[name];
      }
      return {
        wake: wake,
        // delayMs: millal kõlab, vol: 0..1, semi: pooltoone üles
        play: function (name, delayMs, vol, semi) {
          // Enne esimest puudet brauser heli ei luba. Siis ei jää ka midagi järjekorda.
          if (!KIT[name] || document.hidden || !ac || !wake()) return;
          try {
            const list = buffers(name), src = ac.createBufferSource(), g = ac.createGain();
            src.buffer = list[Math.floor(Math.random() * list.length)];
            src.playbackRate.value = semi === undefined ? 0.95 + Math.random() * 0.1 : Math.pow(2, semi / 12);
            g.gain.value = vol === undefined ? 1 : vol;
            src.connect(g); g.connect(master);
            src.start(ac.currentTime + (delayMs || 0) / 1000);
          } catch (_) {}
        },
        mute: function () { if (master) master.gain.value = 0; },
        close: function () { if (ac && ac.state !== 'closed') ac.close().catch(function () {}); ac = null; }
      };
    }
    return { create: create, KIT: KIT, on: on };
  })();
  // Üles viidud kaartide helirida: iga järgmine kõlab kõrgemalt.
  const STEPS = Object.freeze([0, 2, 4, 7, 9, 12, 14, 16]);
  const esc = Core.escapeHtml;

  function mount(target, options) {
    const container = Core.resolveContainer(target);
    if (!container) return null;
    const opts = options || {};
    const goals = readGoals(opts.goals);
    const orderOpts = opts.orders === false ? null : Object.assign({ bonus: ORDER_BONUS }, opts.orders);
    const products = Object.assign({}, PRODUCTS, orderOpts && orderOpts.products);
    const idleHint = opts.idleHintSec === undefined ? IDLE_HINT_SEC : Number(opts.idleHintSec) || 0;

    let destroyed = false;
    let modeId = opts.mode && GAME_MODES[opts.mode] ? opts.mode : (window.innerWidth < 560 ? 'quick' : 'daily');
    let state = null;
    let history = [];
    let selected = null;
    let hintPair = null;
    let hintTimer = null;
    let invalidTimer = null;
    let invalidCardId = null;
    let animCardIds = { flipped: new Set(), landed: new Set(), dealAnim: false };
    let animClearTimer = null;
    let clockInterval = null;
    let autoTimer = null;
    const live = new Map(); // käimasolevad kaardilennud: jätkuvad ka siis, kui laud vahepeal uuesti joonistatakse
    let isBusy = false;
    let paused = false; // koodi aken on lahti, mäng ootab
    let dragState = null;
    let resizeObs = null;
    let panelExitObs = null;
    let resizeRafId = null;
    let scoreRafId = null;
    let displayedScore = 0;
    let winRafId = null;
    let winParticles = [];
    let winLastTs = 0;
    let fxTimers = [];
    let earnedPct = 0;
    let idleSec = 0;
    const sfx = SFX.create(opts.sounds);
    let touch = false;
    const buzz = function (ms) { if (touch && SFX.on() && navigator.vibrate) { try { navigator.vibrate(ms); } catch (_) {} } };
    let thanks = false; // piletil on tänusõna, uus tellimus ootab
    let shownOrder = '';

    const soundOn = !Core.Sound || Core.Sound.isEnabled();
    const btn = function (key, label, icon, extra) { return '<button type="button" class="pm-sol-btn" data-sol-' + key + (extra || '') + ' aria-label="' + label + '" title="' + label + '">' + icon + '</button>'; };
    container.innerHTML =
      '<div class="pm-sol-root" data-sol-root>' +
        '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><linearGradient id="sol-gold" x2=".35" y2="1"><stop stop-color="#f6dba0"/><stop offset=".5" stop-color="#d3a455"/><stop offset="1" stop-color="#ecc985"/></linearGradient></svg>' +
        '<i class="pm-sol-prop pm-sol-prop--cup"></i><i class="pm-sol-prop pm-sol-prop--bun"></i><i class="pm-sol-prop pm-sol-prop--beans"></i>' +
        '<header class="pm-sol-head">' +
          '<h3 class="pm-sol-title">' + esc(opts.title || 'Kohvipasjanss') + '</h3>' +
          '<div class="pm-sol-bill"><span><strong data-sol-score>0</strong> pt<em class="pm-sol-combo" data-sol-combo hidden>×2</em></span><span class="pm-sol-bill__moves"><span data-sol-moves>0</span> <span data-sol-moves-word>käiku</span></span><span data-sol-time>0:00</span></div>' +
        '</header>' +
        '<div class="pm-sol-club"><p class="pm-sol-say" data-sol-say aria-live="polite"></p>' +
          '<div class="pm-sol-order" data-sol-order aria-live="polite" hidden></div>' +
          '<button type="button" class="pm-sol-stamps" data-sol-card-open disabled><span class="pm-sol-stamps__col"><span class="pm-sol-stamps__row" data-sol-stamps></span><span class="pm-sol-track" data-sol-track></span></span><strong class="pm-sol-stamps__code" data-sol-code hidden></strong></button></div>' +
        '<div class="pm-sol-stage" data-sol-stage>' +
          '<div class="pm-sol-board" data-sol-board>' +
            '<div class="pm-sol-upper">' +
              '<div class="pm-sol-stock-group">' +
                '<div class="pm-sol-slot pm-sol-slot--stock" data-sol-stock role="button" tabindex="0" aria-label="Võta kaart pakist"></div>' +
                '<div class="pm-sol-slot pm-sol-slot--waste" data-sol-waste></div>' +
              '</div>' +
              '<div class="pm-sol-foundations" data-sol-foundations></div>' +
            '</div>' +
            '<div class="pm-sol-tableau" data-sol-tableau></div>' +
          '</div>' +
          '<div class="pm-sol-fx-layer" data-sol-fx-layer aria-hidden="true"></div>' +
          '<div class="pm-sol-drag-layer" data-sol-drag-layer aria-hidden="true"></div>' +
        '</div>' +
        '<div class="pm-sol-bar">' +
          '<div class="pm-sol-modes" role="group" aria-label="Mängu valik">' +
            '<button type="button" class="pm-sol-mode-btn" data-sol-mode="daily">Päeva laud</button>' +
            '<button type="button" class="pm-sol-mode-btn" data-sol-mode="quick">Kiire</button>' +
            '<button type="button" class="pm-sol-mode-btn" data-sol-mode="draw1">Tavaline</button>' +
            '<button type="button" class="pm-sol-mode-btn" data-sol-mode="draw3">Raske</button>' +
          '</div>' +
          '<button type="button" class="pm-sol-call" data-sol-autocomplete hidden>Lõpeta automaatselt</button>' +
          '<button type="button" class="pm-sol-call" data-sol-shuffle hidden>Sega kinnised kaardid</button>' +
          '<button type="button" class="pm-sol-call" data-sol-finish hidden>Lõpeta mäng</button>' +
          '<button type="button" class="pm-sol-joker" data-sol-joker aria-label="Jokker toob ühe peidus kaardi otse üles"><span class="pm-sol-joker__card"><i class="pm-sol-back"></i></span><span class="pm-sol-joker__name">Jokker</span></button>' +
          '<div class="pm-sol-actions">' + btn('undo', 'Võta käik tagasi', ICON.undo, ' disabled') + btn('hint', 'Näita käiku', ICON.hint) + btn('new', 'Jaga uued kaardid', ICON.fresh) + btn('sound', 'Heli', ICON.sound(soundOn)) + '</div>' +
        '</div>' +
        '<div class="pm-sol-win" data-sol-win hidden>' +
          '<div class="pm-sol-win-cascade" data-sol-win-cascade aria-hidden="true"></div>' +
          '<div class="pm-sol-win__card" role="dialog" aria-label="Tulemus"><div data-sol-win-meta></div>' +
            '<div class="pm-sol-win__actions"><button type="button" class="pm-sol-win__primary" data-sol-continue>Võta kood</button><button type="button" class="pm-sol-win__secondary" data-sol-play-again>Mängi uuesti</button></div>' +
          '</div>' +
        '</div>' +
      '</div>';
    // Kaardi selg: kuldsed initsiaalid ornamendi keskel. Logoga klient saab initsiaalide asemel oma märgi (opts.mark).
    const brand = window.Brand && window.Brand.get ? window.Brand : null;
    const monogram = opts.monogram !== undefined ? String(opts.monogram) : brand && !brand.get().logo ? brand.initials() : '';
    if (monogram) {
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 340"><linearGradient id="g" x2=".3" y2="1"><stop stop-color="#f8dfa4"/><stop offset=".55" stop-color="#dcb063"/><stop offset="1" stop-color="#f0cf8c"/></linearGradient><text x="120" y="170" dy=".355em" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="900" font-size="' + (monogram.length > 1 ? 47 : 62) + '" fill="url(#g)">' + esc(monogram) + '</text></svg>';
      container.firstElementChild.style.setProperty('--sol-mark', 'url("data:image/svg+xml,' + encodeURIComponent(svg).replace(/'/g, '%27') + '")');
    } else if (opts.mark) {
      container.firstElementChild.style.setProperty('--sol-mark', 'url("' + opts.mark + '")');
      container.firstElementChild.classList.add('has-logo');
    }
    // Näidisbrändiga on kaardi selg kohvipruun, kliendi brändiga kliendi värvi.
    if (brand && brand.isCustom && brand.isCustom()) container.firstElementChild.classList.add('is-branded');

    const rootEl = container.querySelector('[data-sol-root]');
    const stageEl = container.querySelector('[data-sol-stage]');
    const boardEl = container.querySelector('[data-sol-board]');
    const stockEl = container.querySelector('[data-sol-stock]');
    const wasteEl = container.querySelector('[data-sol-waste]');
    const foundationsEl = container.querySelector('[data-sol-foundations]');
    const tableauEl = container.querySelector('[data-sol-tableau]');
    const movesEl = container.querySelector('[data-sol-moves]');
    const scoreEl = container.querySelector('[data-sol-score]');
    const comboEl = container.querySelector('[data-sol-combo]');
    const timeEl = container.querySelector('[data-sol-time]');
    const undoBtn = container.querySelector('[data-sol-undo]');
    const hintBtn = container.querySelector('[data-sol-hint]');
    const shuffleBtn = container.querySelector('[data-sol-shuffle]');
    const autoBtn = container.querySelector('[data-sol-autocomplete]');
    const fxLayerEl = container.querySelector('[data-sol-fx-layer]');
    const winEl = container.querySelector('[data-sol-win]');
    const winCascadeEl = container.querySelector('[data-sol-win-cascade]');
    const winMetaEl = container.querySelector('[data-sol-win-meta]');
    const sayEl = container.querySelector('[data-sol-say]');
    const orderEl = container.querySelector('[data-sol-order]');
    const stampsEl = container.querySelector('[data-sol-stamps]');
    const trackEl = container.querySelector('[data-sol-track]');
    trackEl.innerHTML = '<i class="pm-sol-track__fill"></i>' + goals.map(function (g) { return '<i class="pm-sol-track__goal" style="left:' + g.done + '%"></i>'; }).join('');
    const cardBtn = container.querySelector('[data-sol-card-open]');
    const codeEl = container.querySelector('[data-sol-code]');
    const jokerBtn = container.querySelector('[data-sol-joker]');
    if (opts.joker === false) jokerBtn.hidden = true;
    const finishBtn = container.querySelector('[data-sol-finish]');
    const continueBtn = container.querySelector('[data-sol-continue]');
    const againBtn = container.querySelector('[data-sol-play-again]');
    const dragLayerEl = container.querySelector('[data-sol-drag-layer]');

    function stopWinCascade() {
      if (winRafId && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(winRafId);
        winRafId = null;
      }
      winParticles = [];
      winLastTs = 0;
      if (winCascadeEl) winCascadeEl.innerHTML = '';
    }

    function clearFx() {
      for (let i = 0; i < fxTimers.length; i += 1) {
        clearTimeout(fxTimers[i]);
      }
      fxTimers = [];
      if (fxLayerEl) fxLayerEl.innerHTML = '';
    }

    function clearTimers() {
      if (hintTimer) { clearTimeout(hintTimer); hintTimer = null; }
      if (invalidTimer) { clearTimeout(invalidTimer); invalidTimer = null; }
      if (animClearTimer) { clearTimeout(animClearTimer); animClearTimer = null; }
      if (clockInterval) { clearInterval(clockInterval); clockInterval = null; }
      if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
      if (resizeRafId && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(resizeRafId);
        resizeRafId = null;
      }
      if (scoreRafId && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(scoreRafId);
        scoreRafId = null;
      }
      stopWinCascade();
      clearFx();
      isBusy = false;
    }

    function isPanelExiting() {
      const panel = container.closest('.ad-mod-gm-panel');
      return Boolean(panel && panel.classList.contains('is-exiting'));
    }

    function formatClock(sec) {
      const s = Math.max(0, Math.floor(sec));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return m + ':' + (r < 10 ? '0' : '') + r;
    }

    function getFoundationsCount() {
      if (!state) return 0;
      return SUITS.reduce(function (n, x) { return n + state.foundations[x.id].length; }, 0);
    }

    function cardsFor(goal) { return Math.ceil(state.spec.totalCards * goal.done / 100); }
    // Saavutatud aste loetakse parima seisu järgi: kaardi tagasi võtmine koodi ära ei võta.
    function earnedGoal() {
      if (!state) return null;
      const n = Math.max(state.bestCount || 0, getFoundationsCount());
      const got = goals.filter(function (g) { return n >= cardsFor(g); });
      return got.length ? got[got.length - 1] : (state.completed ? goals[0] : null);
    }
    function goalText() {
      const n = getFoundationsCount(), next = goals.find(function (g) { return Math.max(n, state.bestCount) < cardsFor(g); });
      if (!next) return RULE;
      const left = cardsFor(next) - n;
      return 'Veel ' + left + (left === 1 ? ' kaart' : ' kaarti') + ' üles ja kood −' + next.pct + '% on sinu';
    }
    // Uus aste käes: ütle välja. Tagastab tõese, kui teade läks ekraanile.
    function noteGoal() {
      const before = earnedPct;
      state.bestCount = Math.max(state.bestCount, getFoundationsCount());
      const g = earnedGoal();
      earnedPct = g ? g.pct : 0;
      if (!g || earnedPct === before || state.completed) return false;
      sfx.play('code', 700, 0.9);
      say('Kood −' + g.pct + '% on sinu. Vajuta kaardile', 'good');
      return true;
    }
    // Ummik: vihjeloogika ei leia ühtegi kasulikku käiku ega aita ka pakk.
    // Jokker toob üles järgmise vajaliku kaardi, mis on alles peidus: kinni veerus või paki sees.
    // Eelistab kaarti, mille järel saab mängu lõpuni mängida, siis väiksemat ja seda, mis avab veergu.
    function pickJoker() {
      if (opts.joker === false || state.jokerUsed) return null;
      let best = null;
      SUITS.forEach(function (x) {
        const rank = state.foundations[x.id].length + 1, is = function (c) { return c.suit === x.id && c.rank === rank; };
        let at = null;
        state.tableau.forEach(function (col, n) { col.forEach(function (c, i) { if (is(c) && !c.faceUp) at = { zone: 'tableau', col: n, index: i }; }); });
        state.stock.forEach(function (c, i) { if (is(c)) at = { zone: 'stock', index: i }; });
        state.waste.forEach(function (c, i) { if (is(c) && i < state.waste.length - 1) at = { zone: 'waste', index: i }; });
        if (!at) return;
        const t = cloneBoard(state);
        t.spec = state.spec;
        t.drawCount = state.drawCount;
        t.foundations[x.id].push((at.zone === 'tableau' ? t.tableau[at.col] : t[at.zone]).splice(at.index, 1)[0]);
        const worth = (isWinnable(t) ? 100 : 0) - rank * 2 + (at.zone === 'tableau' ? 1 : 0);
        if (!best || worth > best.worth) best = { at: at, suit: x.id, worth: worth };
      });
      return best;
    }
    function useJoker() {
      if (!state || state.completed || isBusy || paused || autoTimer || dragState) return;
      const pick = pickJoker();
      if (!pick) {
        sfx.play('miss');
        say(state.jokerUsed ? 'Jokker on selles mängus juba kasutatud' : 'Jokkeril pole praegu midagi tuua, kõik vajalik on nähtaval');
        return;
      }
      pushHistory();
      const at = pick.at, box = at.zone === 'tableau' ? state.tableau[at.col] : state[at.zone];
      const was = spot(at.zone === 'tableau' ? boardEl.querySelector('[data-card-id="' + box[at.index].id + '"]') : at.zone === 'stock' ? stockEl : wasteEl);
      const card = box.splice(at.index, 1)[0];
      card.faceUp = true;
      state.foundations[pick.suit].push(card);
      state.jokerUsed = true;
      state.moves += 1;
      state.streak = 0;
      state.paid[card.id] = true; // jokkeri toodud kaart punkte ei anna
      selected = null;
      hintPair = null;
      animCardIds.landed.add(card.id);
      animCardIds.joker = card.id;
      applyScoreAndNotify('joker', 0, scoreEl, false);
      if (!noteGoal()) say('Jokker tõi puuduva kaardi', 'good');
      serveOrder([card], true, true);
      orderTick();
      checkStuck();
      sfx.play('riffle', 0, 0.7);
      if (!checkWin()) render();
      burst(was, pick.suit, false);
    }

    function checkStuck() {
      if (state.completed || autoTimer) return;
      state.stuck = !findHint();
      state.jokerHelp = state.stuck && Boolean(pickJoker());
      if (!state.stuck) return;
      state.canRescue = true;
      say(state.jokerHelp ? 'Kasulikku käiku enam ei leia. Proovi jokkerit' : state.shuffleUsed ? 'Kasulikku käiku enam ei leia. Lõpeta mäng või võta käik tagasi' : 'Kasulikku käiku enam ei leia. Sega kinnised kaardid');
    }
    // Uus tellimus võetakse käikudest, mis vihjeteed pidi ees ootavad. Nii saab iga tellimuse päriselt täita.
    function nextOrder() {
      if (!orderOpts || !state || state.completed || autoTimer) return null;
      const list = [], ups = {}, first = !state.served, last = state.lastOrder;
      playOut(state, function (cards, to, taps) {
        if (taps > 26) return false;
        cards.forEach(function (c) {
          const key = c.suit + '-' + c.label;
          if (products[key] && !state.orderedProducts[key] && !list.some(function (o) { return o.id === c.id; })) list.push({ kind: 'product', id: c.id, suit: c.suit, label: c.label, need: 1, at: taps });
          if (to.zone === 'foundation' && !state.paid[c.id]) {
            const n = ups[c.suit] = (ups[c.suit] || 0) + 1;
            if (n === 2 || n === 3) list.push({ kind: 'suit', suit: c.suit, need: n, at: taps });
          }
        });
        return true;
      });
      let fit = list.filter(function (o) { return o.at >= (first ? 2 : 4) && (o.kind + o.suit) !== last; });
      if (!fit.length) fit = list;
      if (!fit.length) return null;
      // Esimese kliendi tellimus on kõige lähem, edasi valib juhus. Tooted tulevad ette sagedamini.
      if (first) fit = fit.slice().sort(function (a, b) { return a.at - b.at; }).slice(0, 1);
      else { const p = fit.filter(function (o) { return o.kind === 'product'; }); if (p.length && state.rand() < 0.65) fit = p; }
      const o = fit[Math.floor(state.rand() * fit.length)];
      return { no: (state.orderNo += 1), kind: o.kind, id: o.id || '', suit: o.suit, label: o.label || '', need: o.need, got: 0, since: state.moves };
    }
    function placeOrder() {
      state.order = nextOrder();
      if (!state.order) return;
      state.lastOrder = state.order.kind + state.order.suit;
      if (state.order.kind === 'product') state.orderedProducts[state.order.suit + '-' + state.order.label] = true;
    }
    // Kutsutakse pärast iga õnnestunud kaardikäiku. fresh = kaart läks üles esimest korda.
    function serveOrder(cards, up, fresh) {
      const o = state.order;
      if (!o) return;
      const hit = o.kind === 'product' ? cards.some(function (c) { return c.id === o.id; }) : up && fresh && cards[0].suit === o.suit;
      if (!hit) return;
      // Uus objekt, et tagasivõtt saaks vana seisu tagasi.
      state.order = Object.assign({}, o, { got: o.got + 1 });
      if (state.order.got < o.need) return;
      const bonus = Math.min(orderOpts.bonus * 2, orderOpts.bonus + state.served * 10);
      state.served += 1;
      state.score += bonus;
      animateScoreTo(state.score);
      Core.emit(container, 'scorechange', { module: 'solitaire', score: state.score, delta: bonus }, opts.onScoreChange);
      placeOrder();
      thanks = true;
      sfx.play('bell', 420, 0.8);
      orderEl.innerHTML = '<i class="pm-sol-order__pic is-done"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.500L19 7.500"/></svg></i><span class="pm-sol-order__text"><strong>Aitäh!</strong><small>+' + bonus + ' punkti</small></span>';
      orderEl.hidden = false;
      orderEl.classList.add('is-thanks');
      pop(orderEl, [{ transform: 'none' }, { transform: 'scale(1.12) rotate(-2deg)' }, { transform: 'none' }], 380);
      later(1100, function () { thanks = false; shownOrder = ''; drawOrder(); });
    }
    function orderTick() {
      if (!orderOpts || state.completed || autoTimer) return;
      if (!state.order || state.moves - state.order.since > ORDER_PATIENCE) placeOrder();
    }
    function drawOrder() {
      if (!orderEl || thanks) return;
      const o = state.completed || autoTimer ? null : state.order;
      const key = o ? o.no + ':' + o.got : '';
      orderEl.classList.remove('is-thanks');
      orderEl.hidden = !o;
      if (key === shownOrder) return;
      const isNew = !o || shownOrder.split(':')[0] !== String(o.no);
      shownOrder = key;
      if (!o) return;
      const product = o.kind === 'product', left = o.need - o.got;
      orderEl.innerHTML =
        '<i class="pm-sol-order__pic is-' + SUIT_MAP[o.suit].color + '">' + (product ? '<i class="pm-sol-face" style="' + facePos(o.suit, o.label) + '"></i>' : suitIconSvg(o.suit)) + '</i>' +
        '<span class="pm-sol-order__text"><strong>' + esc(product ? products[o.suit + '-' + o.label] : o.need + ' ' + MANY[o.suit]) + ', palun!</strong>' +
        '<small>' + (product ? 'Leia ja tõsta see kaart' : 'Vii üles ' + (o.got ? 'veel ' : '') + left + (left === 1 ? ' kaart' : ' kaarti')) + '</small></span>';
      if (isNew) pop(orderEl, [{ transform: 'translateY(-14px) rotate(-3deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], 380);
      else pop(orderEl.firstElementChild, [{ transform: 'none' }, { transform: 'scale(1.3)' }, { transform: 'none' }], 300);
    }
    function facePos(suit, label) { return 'background-position:' + (COL.indexOf(label) / 12 * 100).toFixed(3) + '% ' + (ROW[suit] / 3 * 100).toFixed(3) + '%'; }
    function orderedCls(card) { const o = state.order; return o && !thanks && o.kind === 'product' && o.id === card.id ? ' is-ordered' : ''; }

    function setPaused(on) {
      if (hintTimer) { clearTimeout(hintTimer); hintTimer = null; }
      if (invalidTimer) { clearTimeout(invalidTimer); invalidTimer = null; invalidCardId = null; }
      paused = on; selected = null; hintPair = null;
      render(true);
    }

    function getComboMultiplier() {
      if (!state) return 1;
      if (state.streak >= 4) return 3;
      if (state.streak >= 2) return 2;
      return 1;
    }

    function animateScoreTo(targetScore) {
      if (destroyed || !scoreEl) return;
      if (Core.prefersReducedMotion() || isPanelExiting()) {
        displayedScore = targetScore;
        scoreEl.textContent = String(Math.round(displayedScore));
        return;
      }
      if (scoreRafId) {
        window.cancelAnimationFrame(scoreRafId);
        scoreRafId = null;
      }
      const startVal = displayedScore;
      const diff = targetScore - startVal;
      if (Math.abs(diff) < 1) {
        displayedScore = targetScore;
        scoreEl.textContent = String(Math.round(targetScore));
        return;
      }
      let startTs = 0;
      const durMs = 260;
      function stepScore(ts) {
        if (destroyed || isPanelExiting()) {
          scoreRafId = null;
          return;
        }
        if (!startTs) startTs = ts;
        const t = Math.min(1, (ts - startTs) / durMs);
        const eased = 1 - Math.pow(1 - t, 3);
        displayedScore = startVal + diff * eased;
        scoreEl.textContent = String(Math.round(displayedScore));
        if (t < 1) {
          scoreRafId = window.requestAnimationFrame(stepScore);
        } else {
          displayedScore = targetScore;
          scoreEl.textContent = String(Math.round(targetScore));
          scoreRafId = null;
        }
      }
      scoreRafId = window.requestAnimationFrame(stepScore);
    }

    function spawnFloatScore(delta, posOrEl, mult) {
      if (destroyed || !fxLayerEl || !delta || Core.prefersReducedMotion()) return;
      const stageRect = stageEl.getBoundingClientRect();
      let x = stageRect.width * 0.5;
      let y = stageRect.height * 0.34;
      if (posOrEl && typeof posOrEl.x === 'number' && typeof posOrEl.y === 'number') {
        x = posOrEl.x - stageRect.left;
        y = posOrEl.y - stageRect.top;
      } else if (posOrEl && posOrEl.getBoundingClientRect) {
        const r = posOrEl.getBoundingClientRect();
        x = r.left - stageRect.left + r.width * 0.5;
        y = r.top - stageRect.top + r.height * 0.3;
      }
      x = Math.max(58, Math.min(stageRect.width - 58, x));
      y = Math.max(20, Math.min(stageRect.height - 28, y));

      const node = document.createElement('span');
      const isPos = delta > 0;
      node.className = 'pm-sol-float-pts ' + (isPos ? 'is-pos' : 'is-neg') + (mult && mult > 1 && isPos ? ' is-combo' : '');
      node.textContent = (isPos ? '+' : '') + delta + (mult && mult > 1 && isPos ? (' ×' + mult) : '');
      node.style.left = x.toFixed(1) + 'px';
      node.style.top = y.toFixed(1) + 'px';
      fxLayerEl.appendChild(node);

      const tid = setTimeout(function () {
        if (node.parentNode) node.parentNode.removeChild(node);
        fxTimers = fxTimers.filter(function (id) { return id !== tid; });
      }, 780);
      fxTimers.push(tid);
    }

    function buildResultPayload() {
      const fCount = getFoundationsCount();
      const score = state ? state.score : 0;
      const total = state ? state.spec.totalCards : 52;
      const goal = earnedGoal();
      const rewardCode = goal ? (opts.codePrefix || 'KOHV') + goal.pct : '';
      return {
        module: 'solitaire',
        mode: modeId,
        drawCount: state ? state.drawCount : 1,
        score: score,
        moves: state ? state.moves : 0,
        elapsedSec: state ? state.elapsedSec : 0,
        foundationsCount: fCount,
        ordersServed: state ? state.served : 0,
        totalCards: total,
        completed: Boolean(state && state.completed),
        jokerUsed: Boolean(state && state.jokerUsed),
        day: state ? state.day : '',
        rewardCode: rewardCode
      };
    }

    let lay = { ply: 1, up: 16, down: 6, upMin: 9, downMin: 3, room: 200 };
    // Kaartide kohad veerus. Pikas virnas lähenevad ülemised kaardid üksteisele, alumised jäävad vabalt loetavaks.
    function colOffsets(col) {
      const n = col.length - 1, step = [], least = [];
      for (let i = n - 1, k = 0; i >= 0; i -= 1) {
        if (col[i].faceUp) { step[i] = Math.max(lay.upMin, lay.up * (1 - Math.max(0, k - 2) * 0.1)); least[i] = lay.upMin; k += 1; }
        else { step[i] = lay.down * (n > 6 ? 0.8 : 1); least[i] = lay.downMin; }
      }
      const sum = function (a) { return a.reduce(function (x, y) { return x + y; }, 0); }, all = sum(step), low = sum(least);
      if (all > lay.room) {
        const t = all > low ? Math.max(0, (lay.room - low) / (all - low)) : 0, squeeze = low > lay.room ? lay.room / low : 1;
        for (let i = 0; i < n; i += 1) step[i] = (least[i] + (step[i] - least[i]) * t) * squeeze;
      }
      const at = [0];
      for (let i = 0; i < n; i += 1) at.push(at[i] + step[i]);
      return at.map(Math.round);
    }
    // Muutuja uuesti kirjutamine paneb brauseri kogu laua stiile arvutama, seepärast ainult muutuse korral.
    function setVar(el, name, value) { if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value); }
    // Joonistab ainult need pesad, mille sisu muutus. Ülejäänud kaardid jäävad puutumata ja nende animatsioon jookseb edasi.
    function drawParts(box, parts) {
      const old = box._parts || [];
      if (old.length !== parts.length || box.children.length !== parts.length) box.innerHTML = parts.join('');
      else {
        const was = Array.from(box.children);
        parts.forEach(function (html, n) { if (old[n] !== html) { const t = document.createElement('template'); t.innerHTML = html; was[n].replaceWith(t.content); } });
      }
      box._parts = parts;
    }
    function updateLayoutMetrics() {
      if (destroyed || !stageEl || !state) return;
      const cols = state.spec.cols;
      // Suurel ekraanil kasvavad tekst, nupud ja esemed koos kaartidega.
      const full = rootEl.getBoundingClientRect(), ui = Math.max(1, Math.min(2.4, full.width / 1250, full.height / 800));
      setVar(rootEl, '--ui', ui.toFixed(2));
      const rect = stageEl.getBoundingClientRect();
      const w = Math.max(220, rect.width || 380);
      const h = Math.max(180, rect.height || 290);
      const phone = w < 560;
      const gap = phone ? Math.max(3, Math.min(6, Math.floor(w * 0.012))) : Math.min(Math.round(12 * ui), Math.floor(w * 0.012));
      const across = Math.max(cols, 6); // ülemises reas on alati kuus pesa
      const availW = w - 4 - gap * (across - 1);
      const cardW = Math.max(32, Math.min(phone ? 92 : Math.round(156 * ui), Math.floor(availW / across), Math.floor((h - 14) / 4.884)));
      const cardH = Math.round(cardW * 1.417);
      rootEl.classList.toggle('is-small', cardW < 74);

      // Paki paksus: iga kaart on näha ühe servana.
      const ply = Math.max(0.5, Math.round(cardW * 0.0085 * 2) / 2);
      const rise = Math.max(0, Math.ceil((state.spec.totalCards - cols * (cols + 1) / 2 - 1) * ply * 0.7) - 8);
      lay = {
        ply: ply,
        up: cardH * (phone ? 0.40 : 0.25),
        down: cardH * (phone ? 0.16 : 0.12),
        upMin: cardH * (phone ? 0.25 : 0.155),
        downMin: cardH * 0.04,
        room: Math.max(20, h - rise - cardH * 2 - 18)
      };
      const wasteFan = Math.round(cardW * (phone ? 0.2 : 0.3));

      setVar(stageEl, '--sol-cols', String(cols));
      setVar(stageEl, '--sol-across', String(across));
      setVar(stageEl, '--sol-gap', gap + 'px');
      setVar(stageEl, '--sol-card-w', cardW + 'px');
      setVar(stageEl, '--sol-card-h', cardH + 'px');
      setVar(rootEl, '--sol-card-w', cardW + 'px');
      setVar(rootEl, '--sol-card-h', cardH + 'px');
      // Päis, tellimus ja nupud lõpevad samal joonel mis kaardid.
      setVar(rootEl, '--sol-board-w', (across * cardW + (across - 1) * gap) + 'px');
      setVar(stageEl, '--sol-rise', rise + 'px');
      setVar(stageEl, '--sol-waste-fan', wasteFan + 'px');
    }

    function cardHtml(card, extraCls, dataAttrs) {
      const cls = (card.faceUp ? 'is-face-up is-' + card.color + orderedCls(card) : 'is-face-down') + (extraCls ? ' ' + extraCls : '') +
        (invalidCardId && invalidCardId === card.id ? ' is-invalid' : '');
      const face = card.faceUp
        ? '<i class="pm-sol-face" role="img" aria-label="' + SUIT_MAP[card.suit].name + ' ' + card.label + '" style="background-position:' + (COL.indexOf(card.label) / 12 * 100).toFixed(3) + '% ' + (ROW[card.suit] / 3 * 100).toFixed(3) + '%"></i>'
        : '<i class="pm-sol-back"></i>';
      return '<div class="pm-sol-card ' + cls + '" ' + (dataAttrs || '') + '>' + face + '</div>';
    }

    function say(text, kind) {
      if (!sayEl) return;
      sayEl.className = 'pm-sol-say' + (kind ? ' is-' + kind : '');
      if (sayEl.textContent === text) return;
      sayEl.textContent = text;
      pop(sayEl, [{ transform: 'translateY(7px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 260);
    }

    // Kliendikaart: iga mast on üks tempel, rõngas näitab, kui palju on koos.
    function stampsHtml() {
      return SUITS.map(function (x) {
        const n = state.foundations[x.id].length, full = n === state.spec.topRank;
        return '<span class="pm-sol-stamp is-' + x.color + (full ? ' is-full' : '') + '" style="--p:' + (n / state.spec.topRank).toFixed(3) + '">' + suitIconSvg(x.id) + '</span>';
      }).join('');
    }

    // Kaardid lendavad vanast kohast uude. Asukohad loetakse enne ja pärast joonistamist.
    function readSpots() {
      const m = {};
      if (Core.prefersReducedMotion()) return m;
      boardEl.querySelectorAll('[data-card-id],[data-fly-id]').forEach(function (e) { if (e.style.visibility !== 'hidden') m[e.dataset.cardId || e.dataset.flyId] = spot(e); });
      // Käest lastud kaart alustab täpselt sealt, sama kalde ja suurusega, nagu ta käes oli.
      if (dragState && dragState.released) dragLayerEl.querySelectorAll('[data-ghost-id]').forEach(function (e) { const q = spot(e); q.drag = true; q.rot = dragState.lean; q.size = dragState.size; m[e.dataset.ghostId] = q; });
      return m;
    }
    function spot(e) { const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }
    function cssNum(name, fallback) { return parseFloat(stageEl.style.getPropertyValue(name)) || fallback; }
    function later(ms, fn) {
      const id = setTimeout(function () { fxTimers = fxTimers.filter(function (x) { return x !== id; }); if (!destroyed) fn(); }, ms);
      fxTimers.push(id);
    }
    function pop(el, frames, ms, delay) {
      if (el && el.animate && !Core.prefersReducedMotion()) el.animate(frames, { duration: ms, delay: delay || 0, easing: 'cubic-bezier(.3,1.4,.5,1)' });
    }

    // Üks kaart liigub kaarega oma kohale. o.flip: 'up' keerab selja pealt näoks, 'down' näo pealt seljaks.
    // o.flipAt: millal pööre algab (0..1), o.lift: kui kõrgele tõuseb, o.ms, o.delay, o.rot ja o.size: kalle ja suurus alguses.
    // gone: mitu ms lennust on juba möödas (jätkamisel).
    function glide(e, dx, dy, o, gone) {
      const N = 28, land = 0.8, card = [], back = [], w = cssNum('--sol-card-w', 60);
      const flipAt = o.flipAt || 0, dir = dx > 0 ? 1 : -1;
      const smooth = function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
      for (let i = 0; i <= N; i += 1) {
        const t = i / N, q = Math.min(1, t / land), go = o.flip ? smooth(q) : 1 - Math.pow(1 - q, 3), up = Math.sin(Math.PI * q);
        const settle = t > land ? Math.sin((t - land) / (1 - land) * Math.PI) : 0;
        const f = smooth(Math.max(0, Math.min(1, (q - flipAt) / (1 - flipAt))));
        const deg = o.flip === 'up' ? 180 * (1 - f) : o.flip === 'down' ? 180 * f : 0;
        card.push({ offset: t, transform: 'translate(' + (dx * (1 - go)).toFixed(1) + 'px,' + (dy * (1 - go) - up * o.lift).toFixed(1) + 'px) perspective(' + Math.round(w * 7) + 'px) rotateZ(' + (dir * -up * (o.tilt || 0) + settle * dir * 0.8 + (o.rot || 0) * (1 - go)).toFixed(2) + 'deg) rotateY(' + (dir * deg).toFixed(1) + 'deg) scale(' + (1 + up * (o.grow || 0) - settle * 0.03 + ((o.size || 1) - 1) * (1 - go)).toFixed(3) + ')' });
        back.push({ offset: t, opacity: deg > 90 ? 1 : 0 });
      }
      const time = { duration: o.ms, delay: o.delay || 0, fill: 'both' };
      if (o.flip) {
        const b = document.createElement('i');
        b.className = 'pm-sol-back pm-sol-back--turn';
        e.appendChild(b);
        const turn = b.animate(back, time);
        if (gone) turn.currentTime = gone;
      }
      const an = e.animate(card, time), id = e.dataset.cardId || e.dataset.flyId;
      if (gone) an.currentTime = gone;
      if (!o.ghost) e._fly = an;
      let rec = null;
      if (id && !o.ghost) {
        const R = stageBox || stageEl.getBoundingClientRect(), me = live.get(id);
        rec = gone && me ? me : { x: o.toX + dx - R.left, y: o.toY + dy - R.top, o: o, at: performance.now(), end: o.ms + (o.delay || 0) };
        live.set(id, rec);
      }
      an.onfinish = function () {
        if (o.ghost) { e.remove(); return; }
        if (live.get(id) === rec) live.delete(id);
        if (e._fly === an) e._fly = null;
        const b = e.querySelector('.pm-sol-back--turn');
        if (b) b.remove();
        an.cancel();
      };
      return an;
    }

    // Kaart, mida laual enam ei ole (läks tagasi pakki): lendab efektikihil.
    function ghostTo(card, from, toEl, o) {
      const R = stageEl.getBoundingClientRect(), to = spot(toEl), w = cssNum('--sol-card-w', 60), h = cssNum('--sol-card-h', 85), box = document.createElement('div');
      box.className = 'pm-sol-fly';
      box.style.cssText = 'left:' + (to.x - R.left - w / 2).toFixed(1) + 'px;top:' + (to.y - R.top - h / 2).toFixed(1) + 'px';
      box.innerHTML = cardHtml(card, '');
      fxLayerEl.appendChild(box);
      const an = glide(box.firstElementChild, from.x - to.x, from.y - to.y, Object.assign({ ghost: true }, o)), done = an.onfinish;
      an.onfinish = function () { done(); box.remove(); };
    }

    // Masti kild lendab laiali, kui kaart jõuab üles.
    function burst(at, suitId, many) {
      if (Core.prefersReducedMotion()) return;
      const R = stageEl.getBoundingClientRect(), w = cssNum('--sol-card-w', 60), ring = document.createElement('i');
      ring.className = 'pm-sol-ring';
      ring.style.left = (at.x - R.left) + 'px'; ring.style.top = (at.y - R.top) + 'px';
      fxLayerEl.appendChild(ring);
      ring.animate([{ transform: 'translate(-50%,-50%) scale(.82)', opacity: 0.95 }, { transform: 'translate(-50%,-50%) scale(' + (many ? 1.7 : 1.25) + ')', opacity: 0 }], { duration: many ? 620 : 380, easing: 'ease-out', fill: 'both' }).onfinish = function () { ring.remove(); };
      for (let i = 0, n = many ? 18 : 7; i < n; i += 1) {
        const bit = document.createElement('i'), a = (i + Math.random() * 0.7) / n * Math.PI * 2, d = w * (many ? 1 : 0.62) * (0.8 + Math.random() * 0.6);
        bit.className = 'pm-sol-bit is-' + SUIT_MAP[suitId].color;
        bit.innerHTML = suitIconSvg(suitId);
        bit.style.left = ring.style.left; bit.style.top = ring.style.top;
        fxLayerEl.appendChild(bit);
        const x = Math.cos(a) * d, y = Math.sin(a) * d, turn = (Math.random() * 360 - 180).toFixed(0);
        bit.animate([
          { transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 },
          { transform: 'translate(calc(-50% + ' + x.toFixed(0) + 'px),calc(-50% + ' + y.toFixed(0) + 'px)) rotate(' + turn + 'deg) scale(1)', opacity: 1, offset: 0.55 },
          { transform: 'translate(calc(-50% + ' + (x * 1.15).toFixed(0) + 'px),calc(-50% + ' + (y * 1.15 + w * 0.5).toFixed(0) + 'px)) rotate(' + turn * 1.6 + 'deg) scale(.5)', opacity: 0 }
        ], { duration: 560 + Math.random() * 240, easing: 'cubic-bezier(.15,.7,.4,1)', fill: 'both' }).onfinish = function () { bit.remove(); };
      }
    }

    function landUp(suit, at) {
      const full = state.foundations[suit].length === state.spec.topRank;
      if (!full) sfx.play('place', at, 0.7);
      sfx.play(full ? 'stamp' : 'up', at, full ? 1 : 0.85, full ? 0 : STEPS[Math.min(STEPS.length - 1, Math.max(0, state.streak - 1))]);
      later(at, function () { buzz(full ? [18, 40, 34] : 12); });
    }
    let stageBox = null;
    function lift(item, ms) {
      const z = item.dataset.z || item.style.zIndex;
      item.dataset.z = z;
      item.style.zIndex = String(60 + (Number(z) || 0));
      later(ms, function () { item.style.zIndex = z; });
    }
    // Laud joonistati lennu ajal uuesti: jätka samast kohast sama hooga.
    function resume(e, id, here) {
      const L = live.get(id);
      if (!L) return false;
      const gone = performance.now() - L.at;
      if (gone >= L.end - 8) { live.delete(id); return false; }
      const R = stageBox || stageEl.getBoundingClientRect();
      glide(e, L.x + R.left - here.x, L.y + R.top - here.y, L.o, Math.max(1, gone));
      lift(e.parentNode, L.end - gone);
      return true;
    }
    function resumeAll() {
      if (!live.size) return;
      boardEl.querySelectorAll('[data-card-id],[data-fly-id]').forEach(function (e) { const id = e.dataset.cardId || e.dataset.flyId; if (live.has(id) && !e._fly) resume(e, id, spot(e)); });
    }
    function fly(spots, deal) {
      if (Core.prefersReducedMotion()) {
        // Liikumiseta kõlab ainult maandumine.
        const up = foundationsEl.querySelector('[data-card-id]') && Array.from(foundationsEl.querySelectorAll('[data-card-id]')).find(function (e) { return animCardIds.landed.has(e.dataset.cardId); });
        if (up) landUp(up.dataset.suit, 0);
        else if (deal) sfx.play('riffle');
        else if (animCardIds.landed.size || animCardIds.flipped.size) sfx.play('place');
        animCardIds.flipped.clear();
        animCardIds.landed.clear();
        return;
      }
      const pack = spot(stockEl), h = cssNum('--sol-card-h', 85);
      let nDeal = 0, nDraw = 0, nRun = 0;
      const list = [];
      boardEl.querySelectorAll('[data-card-id],[data-fly-id]').forEach(function (e) {
        if (!e.animate) return;
        const id = e.dataset.cardId || e.dataset.flyId, a = spots[id], fresh = deal || animCardIds.flipped.has(id) || animCardIds.landed.has(id) || Boolean(a && a.drag);
        // See kaart on samal elemendil juba lennus: las lendab.
        if (e._fly && !fresh) return;
        if (e._fly) { e._fly.cancel(); e._fly = null; const b = e.querySelector('.pm-sol-back--turn'); if (b) b.remove(); }
        if (!fresh && !a && !live.has(id)) return;
        list.push([e, id]);
      });
      stageBox = stageEl.getBoundingClientRect();
      list.forEach(function (q) { q.push(spot(q[0])); });
      list.forEach(function (q) {
        const e = q[0], id = q[1], flipped = animCardIds.flipped.has(id), landed = animCardIds.landed.has(id);
        const inWaste = wasteEl.contains(e), here = q[2], item = e.parentNode, faceUp = e.classList.contains('is-face-up');
        const raise = function (an, ms) { lift(item, ms); };
        if (id === animCardIds.joker) {
          // Jokker lendab nupult üles ja keerdub lennul vajalikuks kaardiks.
          const from = spot(jokerBtn.firstElementChild), ms = 820;
          animCardIds.joker = null;
          raise(glide(e, from.x - here.x, from.y - here.y, { toX: here.x, toY: here.y, ms: ms, lift: h * 0.45, tilt: 12, grow: 0.3, size: 0.45, flip: 'up', flipAt: 0.2 }), ms);
          sfx.play('slide', 60, 0.7);
          landUp(e.dataset.suit, ms * 0.78);
          later(ms * 0.8, function () { burst(here, e.dataset.suit, true); });
          return;
        }
        if (deal) {
          const delay = nDeal * 30;
          nDeal += 1;
          sfx.play('place', delay + (faceUp ? 560 : 360) * 0.78, 0.28 + (faceUp ? 0.2 : 0));
          raise(glide(e, pack.x - here.x, pack.y - here.y, { toX: here.x, toY: here.y, ms: faceUp ? 560 : 360, delay: delay, lift: h * 0.12, tilt: 5, flip: faceUp ? 'up' : '', flipAt: 0.5 }), delay + (faceUp ? 560 : 360));
          return;
        }
        if (inWaste && flipped) {
          const delay = nDraw * 95;
          nDraw += 1;
          sfx.play('slide', delay, 0.8);
          sfx.play('place', delay + 365, 0.9);
          raise(glide(e, pack.x - here.x, pack.y - here.y, { toX: here.x, toY: here.y, ms: 460, delay: delay, lift: h * 0.2, tilt: 7, grow: 0.14, flip: 'up' }), delay + 460);
          // Pakk vajub maandumisel korra kokku.
          wasteEl.querySelectorAll('.pm-sol-ply').forEach(function (p) { if (p.animate) p.animate([{ translate: '0 0' }, { translate: '0 -2px' }, { translate: '0 0' }], { duration: 170, delay: delay + 350, easing: 'ease-out' }); });
          return;
        }
        if (flipped) { sfx.play('flick', 190, 0.7); sfx.play('place', 450, 0.4); raise(glide(e, 0, 0, { toX: here.x, toY: here.y, ms: 430, delay: 110, lift: h * 0.13, grow: 0.07, flip: 'up' }), 540); return; }
        const a = spots[id];
        if (!(a && a.drag) && !landed && resume(e, id, here)) return;
        if (!a) return;
        const dx = a.x - here.x, dy = a.y - here.y, dist = Math.hypot(dx, dy);
        // Käik ei sobinud: kaart liugleb käest rahulikult koju tagasi.
        if (a.drag && !landed) {
          const ms = Math.min(480, 260 + dist * 0.4), delay = nRun * 22;
          nRun += 1;
          if (nRun === 1) sfx.play('place', ms * 0.78, 0.5);
          raise(glide(e, dx, dy, { toX: here.x, toY: here.y, ms: ms, delay: delay, lift: 0, rot: a.rot, size: a.size }), ms + delay);
          return;
        }
        if (dist < 2 && !a.drag) return;
        if (!landed) { e.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.3,.7,.3,1)' }); return; }
        const ms = a.drag ? Math.min(360, 230 + dist * 0.5) : Math.min(470, 290 + dist * 0.35), delay = a.drag ? 0 : nRun * 34;
        nRun += 1;
        if (nRun === 1 && !a.drag) sfx.play('slide', 0, 0.6);
        if (e.dataset.solCard === 'foundation') landUp(e.dataset.suit, ms * 0.78);
        else if (nRun < 5) sfx.play('place', delay + ms * 0.78, nRun === 1 ? 0.85 : 0.4);
        raise(glide(e, dx, dy, { toX: here.x, toY: here.y, rot: a.rot, size: a.size, ms: ms, delay: delay, lift: a.drag ? 0 : Math.min(h * 0.3, dist * 0.16), tilt: a.drag ? 0 : 5, grow: a.drag ? 0 : 0.08 }), ms + delay);
        if (e.dataset.solCard === 'foundation') {
          const suit = e.dataset.suit, full = state.foundations[suit].length === state.spec.topRank;
          later(ms * 0.8, function () {
            burst(here, suit, full);
            const st = stampsEl.children[SUITS.findIndex(function (x) { return x.id === suit; })];
            pop(st, full ? [{ transform: 'scale(2.4) rotate(14deg)', opacity: 0 }, { transform: 'scale(.88) rotate(-9deg)', opacity: 1, offset: 0.6 }, { transform: 'rotate(-9deg)' }] : [{ transform: 'none' }, { transform: 'scale(1.28)' }, { transform: 'none' }], full ? 460 : 300);
          });
        } else if (nRun === 1 && item.previousElementSibling && item.previousElementSibling.classList.contains('pm-sol-col-item')) {
          // Alumine kaart annab maandumisel järele.
          const under = item.previousElementSibling.firstElementChild;
          if (under && under.animate) under.animate([{ transform: 'none' }, { transform: 'translateY(3px)' }, { transform: 'none' }], { duration: 170, delay: ms * 0.78, easing: 'ease-out' });
        }
      });
      stageBox = null;
      animCardIds.flipped.clear();
      animCardIds.landed.clear();
    }

    // Kaardi enda väike nihe ja pööre, et pakk ei oleks joonlauaga laotud. Sama kaart lebab alati samamoodi.
    function rest(id, k) {
      let n = 7;
      for (let i = 0; i < id.length; i += 1) n = (n * 31 + id.charCodeAt(i)) % 9973;
      return 'translate(' + (((n % 7) - 3) * 0.5 * k).toFixed(1) + 'px,' + (((n % 5) - 2) * 0.4 * k).toFixed(1) + 'px) rotate(' + (((n % 11) - 5) * 0.34 * k).toFixed(2) + 'deg)';
    }
    // Pakk: iga kaart pealmise all on eraldi kiht, nii et paksus näitab päris kaartide arvu.
    function heap(count, k, inner) {
      let out = '';
      // Telefonis on serv alla poole piksli, seal piisab igast teisest kihist: paksus jääb samaks.
      for (let i = count, by = lay.ply < 0.75 ? 2 : 1; i > 0; i -= by) out += '<i class="pm-sol-ply' + (i === count ? ' is-base' : '') + '" style="transform:translateY(' + (i * lay.ply).toFixed(1) + 'px) ' + rest('kiht' + (count - i) * 5, k) + '"></i>';
      return '<div class="pm-sol-heap" style="top:' + (-count * lay.ply * 0.7).toFixed(1) + 'px">' + out + inner + '</div>';
    }

    function scheduleClearAnimFlags() {
      if (animClearTimer) clearTimeout(animClearTimer);
      animClearTimer = setTimeout(function () {
        animClearTimer = null;
        animCardIds.flipped.clear();
        animCardIds.landed.clear();
        animCardIds.dealAnim = false;
      }, 420);
    }

    function triggerInvalidFeedback(cardId) {
      if (invalidTimer) clearTimeout(invalidTimer);
      invalidCardId = cardId || null;
      sfx.play('miss');
      const bad = boardEl.querySelector('.pm-sol-card[data-card-id="' + cardId + '"]');
      if (bad) say(bad.classList.contains('is-dark') ? 'Selle alla on vaja ühe võrra suuremat saiakest' : 'Selle alla on vaja ühe võrra suuremat kohvi');
      render();
      invalidTimer = setTimeout(function () {
        invalidTimer = null;
        invalidCardId = null;
        render();
      }, 320);
    }

    // Vihje: kaart, mida tõsta, on tugeva servaga, sihtkoht katkendliku servaga.
    function hintCls(zone, idOrCol, idx) {
      if (!hintPair) return '';
      const on = function (side) {
        if (side.zone !== zone) return false;
        if (zone === 'foundation') return side.suit === idOrCol;
        if (zone === 'tableau') return side.col === idOrCol && side.index === idx;
        return true;
      };
      return on(hintPair.from) ? ' is-hint' : on(hintPair.to) ? ' is-hint is-hint-to' : '';
    }

    function canAutoComplete() {
      if (!state || state.completed) return false;
      if (state.drawCount > 1 && (state.stock.length > 0 || state.waste.length > 1)) return false;
      for (let c = 0; c < state.spec.cols; c += 1) {
        for (let i = 0; i < state.tableau[c].length; i += 1) {
          if (!state.tableau[c][i].faceUp) return false;
        }
      }
      return getFoundationsCount() < state.spec.totalCards;
    }

    function startWinCascade() {
      stopWinCascade();
      if (destroyed || !winCascadeEl || Core.prefersReducedMotion()) return;
      const rect = rootEl.getBoundingClientRect();
      const sw = Math.max(240, rect.width || 360);
      const sh = Math.max(180, rect.height || 260);
      const cardW = parseFloat(stageEl.style.getPropertyValue('--sol-card-w')) || 52;
      const cardH = parseFloat(stageEl.style.getPropertyValue('--sol-card-h')) || 72;

      const showcase = ['K', 'Q', 'J'].reduce(function (a, l) { return a.concat(SUITS.map(function (x) { return { suit: x.id, label: l, color: x.color }; })); }, []);
      winParticles = [];
      winCascadeEl.innerHTML = '';
      for (let i = 0; i < showcase.length; i += 1) {
        const sc = showcase[i];
        const wrap = document.createElement('div');
        wrap.className = 'pm-sol-cascade-item';
        wrap.innerHTML = cardHtml({ id: 'win-' + i, suit: sc.suit, color: sc.color, rank: 13, label: sc.label, faceUp: true }, '');
        winCascadeEl.appendChild(wrap);
        winParticles.push({
          el: wrap,
          x: sw * (0.28 + (i % 4) * 0.16),
          y: 10 + (i % 3) * 8,
          vx: (i % 2 === 0 ? -1 : 1) * (58 + (i % 4) * 26),
          vy: -(40 + (i % 3) * 35),
          rot: (i % 2 === 0 ? -1 : 1) * (6 + i * 2),
          vrot: (i % 2 === 0 ? -1 : 1) * (28 + (i % 3) * 18),
          delay: i * 0.11,
          age: 0
        });
      }
      winLastTs = 0;
      function stepWin(ts) {
        if (destroyed || !state || !state.completed || isPanelExiting()) {
          winRafId = null;
          return;
        }
        if (document.hidden) {
          winLastTs = ts;
          winRafId = window.requestAnimationFrame(stepWin);
          return;
        }
        const dt = winLastTs ? Math.min(0.05, Math.max(0, (ts - winLastTs) * 0.001)) : 0.016;
        winLastTs = ts;
        for (let i = 0; i < winParticles.length; i += 1) {
          const p = winParticles[i];
          p.age += dt;
          if (p.age < p.delay) {
            p.el.style.opacity = '0';
            continue;
          }
          p.vy += 420 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rot += p.vrot * dt;
          if (p.y > sh - cardH * 0.7) {
            p.y = sh - cardH * 0.7;
            p.vy = -Math.abs(p.vy) * 0.74;
            if (Math.abs(p.vy) < 95) p.vy = -180;
          }
          if (p.x < -cardW * 0.5 || p.x > sw + cardW * 0.5) {
            p.x = sw * (0.25 + (i % 4) * 0.17);
            p.y = 8;
            p.vy = -(55 + (i % 3) * 32);
          }
          p.el.style.opacity = '1';
          p.el.style.transform = 'translate3d(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px,0) rotate(' + p.rot.toFixed(1) + 'deg)';
        }
        winRafId = window.requestAnimationFrame(stepWin);
      }
      winRafId = window.requestAnimationFrame(stepWin);
    }

    function render(still) {
      if (destroyed || !state) return;
      const spots = still ? {} : readSpots();
      const deal = animCardIds.dealAnim;
      animCardIds.dealAnim = false;
      updateLayoutMetrics();

      rootEl.querySelectorAll('[data-sol-mode]').forEach(function (btn) {
        const active = btn.getAttribute('data-sol-mode') === modeId;
        btn.classList.toggle('is-active', active);
        if (btn.getAttribute('data-sol-mode') === 'daily') btn.classList.toggle('is-new', !active && readDay().day !== dayKey());
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });

      if (movesEl) { movesEl.textContent = String(state.moves); movesEl.nextElementSibling.textContent = state.moves === 1 ? 'käik' : 'käiku'; }
      if (timeEl) timeEl.textContent = formatClock(state.elapsedSec);
      const mult = getComboMultiplier();
      if (comboEl) {
        if (mult > 1 && !state.completed) {
          const isNew = comboEl.hidden || comboEl.textContent !== '×' + mult;
          comboEl.textContent = '×' + mult;
          comboEl.hidden = false;
          if (isNew) pop(comboEl, [{ transform: 'scale(0)' }, { transform: 'scale(1.4)' }, { transform: 'none' }], 360);
        } else {
          comboEl.hidden = true;
        }
      }
      if (undoBtn) undoBtn.disabled = history.length === 0 || state.completed || isBusy;
      if (hintBtn) hintBtn.disabled = state.completed || isBusy;
      if (shuffleBtn) {
        const canShuf = !state.shuffleUsed && !state.completed && !isBusy && (state.stock.length + state.waste.length > 1 || state.tableau.some(function (c) { return c.some(function (k) { return !k.faceUp; }); }));
        shuffleBtn.disabled = !canShuf;
        // Segamist pakub alles siis, kui pakk on kaks korda läbi käidud või käiku enam ei leidu.
        if (state.recycles >= 2) state.canRescue = true;
        shuffleBtn.hidden = !state.canRescue || !canShuf;
      }
      if (state.jokerHelp) shuffleBtn.hidden = true;
      finishBtn.hidden = !state.stuck || state.jokerHelp || !shuffleBtn.hidden || state.completed;
      jokerBtn.classList.toggle('is-used', state.jokerUsed);
      jokerBtn.classList.toggle('is-help', state.jokerHelp && !state.jokerUsed);
      jokerBtn.disabled = state.completed || Boolean(autoTimer);

      // Varupakk (Stock)
      const stockHintCls = hintCls('stock');
      if (state.stock.length > 0) {
        stockEl.className = 'pm-sol-slot pm-sol-slot--stock has-cards' + stockHintCls;
        stockEl.innerHTML = heap(state.stock.length - 1, 0.35, '<div class="pm-sol-card is-face-down"><i class="pm-sol-back"></i></div>') + '<span class="pm-sol-stock-count">' + state.stock.length + '</span>';
      } else {
        stockEl.className = 'pm-sol-slot pm-sol-slot--stock is-empty' + stockHintCls;
        stockEl.innerHTML = state.waste.length ? '<span class="pm-sol-recycle">' + ICON.fresh + '</span>' : '';
      }

      // Avatud pakk (Waste)
      if (state.waste.length > 0) {
        const visibleCount = state.drawCount === 3 ? Math.min(3, state.waste.length) : 1;
        const below = state.waste.slice(0, state.waste.length - visibleCount), loose = rootEl.classList.contains('is-small') ? 0.7 : 1;
        const startIdx = state.waste.length - visibleCount;
        const fanStep = parseFloat(stageEl.style.getPropertyValue('--sol-waste-fan')) || 12;
        let wHtml = '';
        for (let wi = startIdx; wi < state.waste.length; wi += 1) {
          const card = state.waste[wi];
          const isTop = wi === state.waste.length - 1;
          const offsetX = (wi - startIdx) * fanStep;
          const isSel = isTop && Boolean(selected && selected.zone === 'waste');
          const extra = 'pm-sol-waste-card' + (isTop ? '' : ' is-waste-under') + (isSel ? ' is-selected' : '') + (isTop ? hintCls('waste') : '');
          const attrs = isTop ? ('data-sol-card="waste" data-card-id="' + card.id + '"') : 'aria-hidden="true" data-fly-id="' + card.id + '"';
          wHtml +=
            '<div class="pm-sol-waste-item" style="transform:translateX(' + offsetX + 'px) ' + rest(card.id, loose) + ';z-index:' + (wi - startIdx + 4) + '">' +
              cardHtml(card, extra, attrs) +
            '</div>';
        }
        // Eelmine kaart jääb lendava kaardi alla näha, kiirel klõpsimisel ka kõik, mis on veel õhus.
        let keep = 2;
        while (keep < 9 && keep < below.length && live.has(below[below.length - keep].id)) keep += 1;
        wasteEl.innerHTML = heap(below.length, loose * 0.8, below.slice(-keep).map(function (c) { return '<div class="pm-sol-waste-item" aria-hidden="true" style="transform:' + rest(c.id, loose) + ';z-index:1">' + cardHtml(c, 'is-waste-under', 'data-fly-id="' + c.id + '"') + '</div>'; }).join('') + wHtml);
      } else {
        wasteEl.innerHTML = '';
      }

      // 4 aluspakki (Foundations)
      drawParts(foundationsEl, SUITS.map(function (suit) {
        const pile = state.foundations[suit.id];
        const mark = hintCls('foundation', suit.id);
        if (pile.length > 0) {
          const topCard = pile[pile.length - 1];
          const isSel = Boolean(selected && selected.zone === 'foundation' && selected.suit === suit.id);
          return (
            '<div class="pm-sol-slot pm-sol-slot--foundation is-' + suit.color + mark + '" data-sol-foundation="' + suit.id + '" aria-label="Aluspakk ' + suit.name + '">' + suitIconSvg(suit.id) +
              heap(pile.length - 1, 0.5, (pile.length > 1 ? '<div class="pm-sol-waste-item" aria-hidden="true">' + cardHtml(pile[pile.length - 2], '', 'data-fly-id="' + pile[pile.length - 2].id + '"') + '</div>' : '') +
              '<div class="pm-sol-waste-item" style="z-index:2">' + cardHtml(topCard, isSel ? 'is-selected' : '', 'data-sol-card="foundation" data-suit="' + suit.id + '" data-card-id="' + topCard.id + '"') + '</div>') +
            '</div>'
          );
        }
        return (
          '<div class="pm-sol-slot pm-sol-slot--foundation is-empty is-' + suit.color + mark + '" data-sol-foundation="' + suit.id + '" aria-label="Tühi aluspakk ' + suit.name + '">' +
            suitIconSvg(suit.id) +
          '</div>'
        );
      }));

      // Veerud (Tableau)
      drawParts(tableauEl, state.tableau.map(function (col, colIdx) {
        const colHintEmpty = col.length === 0 ? hintCls('tableau', colIdx, 0) : '';
        if (col.length === 0) {
          return (
            '<div class="pm-sol-col' + colHintEmpty + '" data-sol-col="' + colIdx + '">' +
              '<div class="pm-sol-slot pm-sol-slot--col-empty"><span>' + state.spec.rankLabels[state.spec.topRank] + '</span></div>' +
            '</div>'
          );
        }
        const at = colOffsets(col);
        const cardsHtml = col.map(function (card, idx) {
          const topOffset = at[idx];
          const isSel = Boolean(selected && selected.zone === 'tableau' && selected.col === colIdx && idx >= selected.index);
          const extra = 'pm-sol-card--in-col' + (isSel ? ' is-selected' : '') + hintCls('tableau', colIdx, idx);
          return (
            '<div class="pm-sol-col-item" style="transform:translate3d(0,' + topOffset + 'px,0);z-index:' + (idx + 2) + '">' +
              cardHtml(card, extra, 'data-sol-card="tableau" data-col="' + colIdx + '" data-idx="' + idx + '" data-card-id="' + card.id + '"') +
            '</div>'
          );
        }).join('');
        // Pesa on alati kaartide all olemas: terve veeru tõstmisel jääb koht näha.
        return '<div class="pm-sol-col" data-sol-col="' + colIdx + '"><div class="pm-sol-slot pm-sol-slot--col-empty"><span>' + state.spec.rankLabels[state.spec.topRank] + '</span></div>' + cardsHtml + '</div>';
      }));

      const auto = canAutoComplete();
      if (autoBtn) autoBtn.hidden = !auto || Boolean(autoTimer);
      if (auto) { shuffleBtn.hidden = true; finishBtn.hidden = true; }
      rootEl.classList.toggle('has-call', auto || !shuffleBtn.hidden || !finishBtn.hidden);
      drawOrder();
      const stamps = stampsHtml();
      if (stampsEl._html !== stamps) stampsEl.innerHTML = stampsEl._html = stamps;
      const doneNow = Math.max(state.bestCount, getFoundationsCount());
      trackEl.firstElementChild.style.width = (doneNow / state.spec.totalCards * 100).toFixed(1) + '%';
      goals.forEach(function (g, i) { trackEl.children[i + 1].classList.toggle('is-got', doneNow >= cardsFor(g)); });
      const goal = earnedGoal();
      cardBtn.disabled = !goal || state.completed;
      codeEl.hidden = !goal;
      const codeText = goal ? '−' + goal.pct + '%' : '';
      if (codeText && codeEl.textContent !== codeText) {
        pop(codeEl, [{ transform: 'scale(0) rotate(-25deg)' }, { transform: 'scale(1.35) rotate(6deg)', offset: 0.6 }, { transform: 'none' }], 520, 260);
        pop(cardBtn, [{ transform: 'none' }, { transform: 'rotate(-2deg) scale(1.06)' }, { transform: 'rotate(2deg) scale(1.06)' }, { transform: 'none' }], 480, 380);
      }
      codeEl.textContent = codeText;
      cardBtn.setAttribute('aria-label', 'Kliendikaart: ' + SUITS.filter(function (x) { return state.foundations[x.id].length === state.spec.topRank; }).length + ' templit neljast' + (goal ? '. Võta kood −' + goal.pct + '%' : ''));
      if (!still) fly(spots, deal);
      else resumeAll();
      hideDragged();

      if (winEl) {
        if (state.completed || paused) {
          const payload = buildResultPayload(), stuck = paused && state.stuck;
          if (winMetaEl) {
            winMetaEl.innerHTML =
              '<h3 class="pm-sol-win__title">' + (state.completed ? 'Kliendikaart on täis' : stuck ? 'Mäng läbi' : 'Kood on sinu') + '</h3>' +
              '<div class="pm-sol-win__stamps">' + SUITS.map(function (x, i) { return '<span class="pm-sol-win__stamp' + (state.foundations[x.id].length === state.spec.topRank ? '' : ' is-part') + '" style="--i:' + i + '">' + suitIconSvg(x.id) + '</span>'; }).join('') + '</div>' +
              '<p class="pm-sol-win__score">' + payload.score + ' pt</p>' +
              '<p class="pm-sol-win__facts">' + formatClock(payload.elapsedSec) + ' ja ' + payload.moves + (payload.moves === 1 ? ' käik' : ' käiku') + (payload.ordersServed ? '<br>Teenindasid ' + payload.ordersServed + (payload.ordersServed === 1 ? ' kliendi' : ' klienti') : '') + (state.completed && state.day ? '<br>' + (state.dayRun > 1 ? state.dayRun + '. päev järjest. ' : '') + 'Homme ootab uus päeva laud' : '') + '</p>' +
              (payload.rewardCode ? '<p class="pm-sol-win__code">Sinu kood <strong>' + esc(payload.rewardCode) + '</strong></p>' : '<p class="pm-sol-win__code">' + goalText() + '</p>') +
              (!state.completed && !stuck && payload.rewardCode ? '<p class="pm-sol-win__more">' + goalText() + '</p>' : '');
          }
          continueBtn.hidden = !payload.rewardCode;
          againBtn.textContent = paused && !stuck ? 'Mängi edasi' : 'Mängi uuesti';
          winEl.hidden = false;
        } else {
          winEl.hidden = true;
        }
      }
    }

    function pushHistory() {
      history.push(cloneBoard(state));
      if (history.length > 60) history.shift();
    }

    function restoreSnapshot(snap) {
      state.stock = snap.stock;
      state.waste = snap.waste;
      state.foundations = snap.foundations;
      state.tableau = snap.tableau;
      state.score = snap.score;
      state.moves = snap.moves;
      state.streak = snap.streak;
      state.recycles = snap.recycles;
      state.paid = snap.paid;
      state.order = snap.order;
      state.served = snap.served;
      state.orderedProducts = snap.orderedProducts;
      state.lastOrder = snap.lastOrder;
      state.jokerUsed = snap.jokerUsed;
    }

    function applyScoreAndNotify(action, rawDelta, fxPos, useCombo) {
      const mult = useCombo ? getComboMultiplier() : 1;
      const applied = rawDelta > 0 ? Math.round(rawDelta * mult) : rawDelta;
      const prevScore = state.score;
      state.score = Math.max(0, state.score + applied);
      const actualDelta = state.score - prevScore;
      animateScoreTo(state.score);
      if (actualDelta !== 0) {
        spawnFloatScore(actualDelta, fxPos, mult);
        if (actualDelta > 0) pop(scoreEl, [{ transform: 'none' }, { transform: 'scale(1.18)' }, { transform: 'none' }], 260);
      }
      Core.emit(container, 'move', {
        module: 'solitaire',
        action: action,
        mode: modeId,
        drawCount: state.drawCount,
        moves: state.moves,
        score: state.score,
        streak: state.streak,
        multiplier: mult,
        foundationsCount: getFoundationsCount(),
        totalCards: state.spec.totalCards
      }, opts.onMove);
      Core.emit(container, 'scorechange', {
        module: 'solitaire',
        score: state.score,
        delta: actualDelta
      }, opts.onScoreChange);
    }

    function checkWin() {
      if (!state || state.completed) return false;
      if (getFoundationsCount() === state.spec.totalCards && verifyDeckIntegrity(state)) {
        state.completed = true;
        paused = false;
        state.bestCount = state.spec.totalCards;
        say('Kliendikaart on täis', 'good');
        if (clockInterval) { clearInterval(clockInterval); clockInterval = null; }
        if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
        const timeBonus = Math.max(80, (modeId === 'quick' ? 360 : 520) - state.elapsedSec * 2);
        state.score += timeBonus;
        animateScoreTo(state.score);
        if (state.day) state.dayRun = markDay(state.day);
        const payload = buildResultPayload();
        render();
        sfx.play('win', 320);
        startWinCascade();
        Core.emit(container, 'scorechange', { module: 'solitaire', score: payload.score, delta: timeBonus }, opts.onScoreChange);
        Core.emit(container, 'complete', payload, opts.onComplete);
        return true;
      }
      return false;
    }

    function flipTopIfNeeded(colIdx) {
      const col = state.tableau[colIdx];
      if (col && col.length > 0 && !col[col.length - 1].faceUp) {
        col[col.length - 1].faceUp = true;
        animCardIds.flipped.add(col[col.length - 1].id);
        return 15;
      }
      return 0;
    }

    function drawFromStock() {
      if (!state || state.completed || isBusy || paused) return;
      selected = null;
      hintPair = null;
      animCardIds.flipped.clear();
      animCardIds.landed.clear();
      const backup = cloneBoard(state);

      if (state.stock.length > 0) {
        pushHistory();
        const count = Math.min(state.drawCount, state.stock.length);
        for (let i = 0; i < count; i += 1) {
          const card = state.stock.pop();
          card.faceUp = true;
          state.waste.push(card);
          animCardIds.flipped.add(card.id);
        }
        state.moves += 1;
        state.streak = 0;
        if (!verifyDeckIntegrity(state)) {
          restoreSnapshot(backup);
          history.pop();
          return;
        }
        if (state.moves > 3) say(goalText());
        applyScoreAndNotify('draw', 0, stockEl, false);
        scheduleClearAnimFlags();
        orderTick();
        checkStuck();
        render();
      } else if (state.waste.length > 0) {
        pushHistory();
        const back = state.waste.slice(-7), from = spot(wasteEl);
        while (state.waste.length > 0) {
          const c = state.waste.pop();
          c.faceUp = false;
          state.stock.push(c);
        }
        state.moves += 1;
        state.recycles += 1;
        state.streak = 0;
        if (!verifyDeckIntegrity(state)) {
          restoreSnapshot(backup);
          history.pop();
          return;
        }
        // Väike miinus korduva varupaki lappamise eest (skoor ei lange alla 0)
        const penalty = state.recycles >= 1 ? (state.drawCount === 1 ? -15 : (state.recycles >= 2 ? -10 : 0)) : 0;
        applyScoreAndNotify('recycle', penalty, stockEl, false);
        checkStuck();
        sfx.play('riffle', 60, 0.9);
        render();
        if (!Core.prefersReducedMotion()) {
          const lift = cssNum('--sol-card-h', 85) * 0.22;
          back.reverse().forEach(function (c, i) { ghostTo(Object.assign({}, c, { faceUp: true }), from, stockEl, { flip: 'down', ms: 400, delay: i * 42, lift: lift, tilt: 6, grow: 0.06 }); });
          stockEl.querySelectorAll('.pm-sol-card, .pm-sol-ply, .pm-sol-stock-count').forEach(function (e) { e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 90, delay: 290, fill: 'backwards' }); });
        }
      }
    }

    function useShuffleLifeline() {
      if (!state || state.completed || isBusy || paused || state.shuffleUsed) return;
      selected = null;
      hintPair = null;
      pushHistory();
      const backup = cloneBoard(state);

      // Kogu varupakk, avatud pakk ja kõik kinnised veerukaardid ühisesse segatavasse pakki (säilitades avatud jadad ja aluspakid!)
      const pool = [];
      while (state.stock.length > 0) pool.push(state.stock.pop());
      while (state.waste.length > 0) {
        const w = state.waste.pop();
        w.faceUp = false;
        pool.push(w);
      }
      const hiddenSlots = [];
      for (let c = 0; c < state.spec.cols; c += 1) {
        const col = state.tableau[c];
        for (let i = 0; i < col.length; i += 1) {
          if (!col[i].faceUp) {
            hiddenSlots.push({ col: c, idx: i });
            pool.push(col[i]);
          }
        }
      }
      if (pool.length <= 1) {
        history.pop();
        return;
      }
      // Segab seni, kuni seis on jälle lahenduv (kuni 400 katset, muidu jääb viimane segu).
      pool.forEach(function (c) { c.faceUp = false; });
      for (let t = 0; t < 400; t += 1) {
        const mixed = shuffleArray(pool);
        hiddenSlots.forEach(function (slot, i) { state.tableau[slot.col][slot.idx] = mixed[i]; });
        state.stock = mixed.slice(hiddenSlots.length);
        if (isWinnable(state)) break;
      }

      if (!verifyDeckIntegrity(state)) {
        restoreSnapshot(backup);
        history.pop();
        return;
      }
      state.shuffleUsed = true;
      state.streak = 0;
      state.moves += 1;
      state.canRescue = false;
      state.stuck = false;
      history = []; // segamist tagasi ei võeta
      say('Kinnised kaardid on segatud');
      placeOrder();
      sfx.play('riffle', 0, 1);
      sfx.play('riffle', 420, 0.8);
      applyScoreAndNotify('shuffle', 0, stockEl, false);
      checkStuck();
      render();
      if (Core.prefersReducedMotion()) return;
      const pack = spot(stockEl), h = cssNum('--sol-card-h', 85);
      pop(stockEl, [{ transform: 'none' }, { transform: 'rotate(-5deg)' }, { transform: 'rotate(5deg)' }, { transform: 'rotate(-3deg)' }, { transform: 'none' }], 420);
      tableauEl.querySelectorAll('.is-face-down').forEach(function (e, i) { const me = spot(e); glide(e, pack.x - me.x, pack.y - me.y, { toX: me.x, toY: me.y, ms: 420, delay: 160 + i * 32, lift: h * 0.25, tilt: 10 }); });
    }

    function getSourceCards(src) {
      if (!src || !state) return [];
      if (src.zone === 'waste') {
        return state.waste.length ? [state.waste[state.waste.length - 1]] : [];
      }
      if (src.zone === 'foundation') {
        const pile = state.foundations[src.suit];
        return pile && pile.length ? [pile[pile.length - 1]] : [];
      }
      if (src.zone === 'tableau') {
        const col = state.tableau[src.col];
        if (!col || src.index < 0 || src.index >= col.length || !col[src.index].faceUp) return [];
        const slice = col.slice(src.index);
        return isValidTableauSequence(slice) ? slice : [];
      }
      return [];
    }

    function executeMove(src, dst, fxPos) {
      if (!state || state.completed || isBusy || paused || !src || !dst) return false;
      const cards = getSourceCards(src);
      if (cards.length === 0) return false;
      const backup = cloneBoard(state);
      animCardIds.flipped.clear();
      animCardIds.landed.clear();

      if (dst.zone === 'foundation') {
        if (cards.length !== 1) return false;
        const card = cards[0];
        const targetSuit = dst.suit || card.suit;
        if (targetSuit !== card.suit) return false;
        const pile = state.foundations[targetSuit];
        if (!canMoveToFoundation(card, pile, targetSuit)) return false;
        if (src.zone === 'foundation' && src.suit === targetSuit) return false;

        pushHistory();
        let bonus = 30;
        if (src.zone === 'waste') {
          state.waste.pop();
        } else if (src.zone === 'tableau') {
          state.tableau[src.col].pop();
          bonus += flipTopIfNeeded(src.col);
        } else {
          history.pop();
          return false;
        }
        pile.push(card);
        animCardIds.landed.add(card.id);
        state.moves += 1;
        state.streak += 1;

        if (!verifyDeckIntegrity(state)) {
          restoreSnapshot(backup);
          history.pop();
          return false;
        }
        selected = null;
        hintPair = null;
        const anchor = fxPos || foundationsEl.querySelector('[data-sol-foundation="' + targetSuit + '"]');
        const full = pile.length === state.spec.topRank;
        if (noteGoal()) { /* teade on juba ees */ }
        else if (full) say(SUIT_MAP[targetSuit].full + ' koos. Tempel kirjas!', 'good');
        else if (state.streak > 1) say(state.streak + ' järjest! Punktid ×' + getComboMultiplier(), 'good');
        else say(goalText());
        // Sama kaart annab üles tõstmise punktid ühe korra.
        const fresh = !state.paid[card.id];
        if (!fresh) bonus -= 30;
        state.paid[card.id] = true;
        applyScoreAndNotify('to-foundation', bonus, anchor, true);
        serveOrder(cards, true, fresh);
        orderTick();
        scheduleClearAnimFlags();
        checkStuck();
        if (!checkWin()) render();
        return true;
      }

      if (dst.zone === 'tableau') {
        if (typeof dst.col !== 'number' || dst.col < 0 || dst.col >= state.spec.cols) return false;
        if (src.zone === 'tableau' && src.col === dst.col) return false;
        const targetCol = state.tableau[dst.col];
        if (!canMoveToTableau(cards, targetCol, state.spec.topRank)) return false;

        pushHistory();
        let flippedBonus = 0;
        // Veerust veergu tõstmine annab punkte ainult siis, kui avaneb kaart. Muidu saaks kahe kaardiga lõputult koguda.
        let baseBonus = src.zone === 'waste' ? 15 : (src.zone === 'foundation' ? -15 : 0);
        if (src.zone === 'waste') {
          state.waste.pop();
        } else if (src.zone === 'foundation') {
          state.foundations[src.suit].pop();
        } else if (src.zone === 'tableau') {
          state.tableau[src.col].splice(src.index, cards.length);
          flippedBonus = flipTopIfNeeded(src.col);
          if (flippedBonus) baseBonus = 5;
        }
        for (let i = 0; i < cards.length; i += 1) {
          targetCol.push(cards[i]);
          animCardIds.landed.add(cards[i].id);
        }
        state.moves += 1;
        if (src.zone === 'waste' || flippedBonus > 0) {
          state.streak += 1;
        } else if (src.zone === 'foundation') {
          state.streak = 0;
        }

        if (!verifyDeckIntegrity(state)) {
          restoreSnapshot(backup);
          history.pop();
          return false;
        }
        selected = null;
        hintPair = null;
        const totalDelta = baseBonus + flippedBonus;
        const anchor = fxPos || tableauEl.querySelector('[data-sol-col="' + dst.col + '"]');
        applyScoreAndNotify('to-tableau', totalDelta, anchor, totalDelta > 0);
        serveOrder(cards, false, false);
        orderTick();
        scheduleClearAnimFlags();
        checkStuck();
        render();
        return true;
      }
      return false;
    }

    function trySmartAutoMove(src, fxPos) {
      const cards = getSourceCards(src);
      if (cards.length === 0) return false;
      // 1) Eelistatult aluspakki (kui üksik kaart)
      if (cards.length === 1 && src.zone !== 'foundation') {
        const c = cards[0];
        if (canMoveToFoundation(c, state.foundations[c.suit], c.suit)) {
          return executeMove(src, { zone: 'foundation', suit: c.suit }, fxPos);
        }
      }
      // 2) Sobivasse veergu (esmalt mitte-tühja veergu, seejärel tühja K jaoks)
      for (let pass = 0; pass < 2; pass += 1) {
        for (let col = 0; col < state.spec.cols; col += 1) {
          if (src.zone === 'tableau' && src.col === col) continue;
          const isEmpty = state.tableau[col].length === 0;
          if ((pass === 0 && isEmpty) || (pass === 1 && !isEmpty)) continue;
          // Väldi tühja K-d liigutamast ühest tühjast veerust teise
          if (pass === 1 && src.zone === 'tableau' && src.index === 0) continue;
          if (canMoveToTableau(cards, state.tableau[col], state.spec.topRank)) {
            return executeMove(src, { zone: 'tableau', col: col }, fxPos);
          }
        }
      }
      return false;
    }

    function findHint() {
      const h = state && !state.completed ? hintFor(state) : null;
      return h && h.from.zone === 'stock' && !packHelps(state) ? null : h;
    }

    function leanHint() {
      if (Core.prefersReducedMotion()) return;
      const f = hintPair.from, to = boardEl.querySelector('.is-hint-to');
      const els = f.zone === 'tableau' ? Array.from(tableauEl.querySelectorAll('[data-col="' + f.col + '"]')).filter(function (e) { return Number(e.dataset.idx) >= f.index; }) : [f.zone === 'waste' ? wasteEl.querySelector('[data-card-id]') : stockEl.querySelector('.pm-sol-card')];
      const a = els[0] && spot(els[0]), b = to ? spot(to) : (a && { x: a.x + 60, y: a.y });
      if (!a || !b) return;
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1, go = cssNum('--sol-card-w', 60) * 0.2, x = (b.x - a.x) / d * go, y = (b.y - a.y) / d * go;
      // Nõksuv kaart on kogu vihje aja teiste peal.
      if (f.zone !== 'stock') els.forEach(function (e) { lift(e.parentNode, 1440 + els.length * 25); });
      els.forEach(function (e, i) { e.animate([{ transform: 'none' }, { transform: 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) scale(1.03)' }, { transform: 'none' }], { duration: 480, iterations: 3, delay: i * 25, easing: 'ease-in-out' }); });
    }

    function showHint() {
      if (isBusy || paused || !state || state.completed) return;
      if (hintTimer) { clearTimeout(hintTimer); hintTimer = null; }
      hintPair = findHint();
      if (!hintPair) checkStuck();
      else if (hintPair.from.zone === 'stock') say(state.stock.length ? 'Võta pakist kaart' : 'Keera pakk uuesti ringi');
      else if (hintPair.to.zone === 'foundation') say('See kaart sobib üles oma masti juurde');
      else say('Tõsta kaart märgitud kohta');
      render();
      if (hintPair) leanHint();
      if (hintPair) {
        hintTimer = setTimeout(function () {
          hintTimer = null;
          hintPair = null;
          render();
        }, 1600);
      }
    }

    function undoMove() {
      if (!history.length || !state || state.completed || isBusy || paused || autoTimer) return;
      const prev = history.pop(), gone = state.waste.slice(prev.waste.length), from = spot(wasteEl);
      const unDraw = prev.stock.length > state.stock.length && gone.length > 0;
      const wasAt = {};
      SUITS.forEach(function (x) { state.foundations[x.id].forEach(function (c) { wasAt[c.id] = 'f' + x.id; }); });
      state.tableau.forEach(function (col, n) { col.forEach(function (c) { wasAt[c.id] = 't' + n; }); });
      restoreSnapshot(prev);
      state.canRescue = false;
      state.streak = 0;
      selected = null;
      hintPair = null;
      // Väike miinus tagasivõtu eest (skoor ei lange alla 0)
      applyScoreAndNotify('undo', -10, scoreEl, false);
      say(goalText());
      checkStuck();
      // Tagasi lendavad ainult need kaardid, mis vahetasid pesa.
      state.waste.forEach(function (c) { if (wasAt[c.id]) animCardIds.landed.add(c.id); });
      state.tableau.forEach(function (col, n) { col.forEach(function (c) { if (c.faceUp && wasAt[c.id] !== 't' + n) animCardIds.landed.add(c.id); }); });
      render();
      if (unDraw) sfx.play('slide', 0, 0.7);
      if (unDraw && !Core.prefersReducedMotion()) gone.reverse().forEach(function (c, i) { ghostTo(c, from, stockEl, { flip: 'down', ms: 340, delay: i * 60, lift: cssNum('--sol-card-h', 85) * 0.16, tilt: 5, grow: 0.06 }); });
    }

    function runAutoCompleteStep() {
      if (destroyed || !state || state.completed || isPanelExiting()) {
        autoTimer = null;
        return;
      }
      const h = hintFor(state);
      let moved = Boolean(h);
      if (h && h.from.zone === 'stock') drawFromStock();
      else if (h) moved = executeMove(h.from, h.to);
      if (moved && !state.completed) {
        autoTimer = setTimeout(runAutoCompleteStep, 120);
      } else {
        autoTimer = null;
      }
    }

    function forceWin() {
      if (destroyed || !state) return;
      clearTimers();
      clearDrag();
      selected = null;
      hintPair = null;
      state.stock = [];
      state.waste = [];
      for (let c = 0; c < state.spec.cols; c += 1) state.tableau[c] = [];
      SUITS.forEach(function (suit) {
        state.foundations[suit.id] = state.spec.ranks.map(function (rank) {
          return {
            id: suit.id + '-' + rank,
            suit: suit.id,
            color: suit.color,
            rank: rank,
            label: state.spec.rankLabels[rank],
            faceUp: true
          };
        });
      });
      if (state.score < 860) state.score = 860;
      if (state.moves < 18) state.moves = 18;
      checkWin();
    }

    function startNewGame(nextModeId) {
      if (nextModeId && GAME_MODES[nextModeId]) modeId = nextModeId;
      clearTimers();
      clearDrag();
      selected = null;
      hintPair = null;
      invalidCardId = null;
      paused = false;
      earnedPct = 0;
      live.clear();
      foundationsEl._parts = tableauEl._parts = null;
      history = [];
      const daily = modeId === 'daily', day = daily ? dayKey() : '';
      const dealt = dealWinnable(modeId, daily ? (opts.codePrefix || 'KOHV') + day : '');
      state = {
        mode: dealt.mode,
        spec: dealt.spec,
        drawCount: dealt.drawCount,
        stock: dealt.stock,
        waste: dealt.waste,
        foundations: dealt.foundations,
        tableau: dealt.tableau,
        score: 0,
        moves: 0,
        streak: 0,
        recycles: 0,
        shuffleUsed: false,
        stuck: false,
        bestCount: 0,
        paid: {},
        day: day,
        dayRun: 0,
        rand: daily ? seeded('tellimus' + day) : Math.random,
        jokerUsed: false,
        jokerHelp: false,
        order: null,
        orderNo: 0,
        served: 0,
        orderedProducts: {},
        lastOrder: '',
        elapsedSec: 0,
        completed: false
      };
      displayedScore = 0;
      if (scoreEl) scoreEl.textContent = '0';
      animCardIds.flipped.clear();
      animCardIds.landed.clear();
      animCardIds.dealAnim = true;
      say(daily ? 'Täna mängivad kõik sama lauda. Kohv käib saiakese peale' : RULE);
      thanks = false;
      shownOrder = '';
      idleSec = 0;
      placeOrder();
      scheduleClearAnimFlags();

      clockInterval = setInterval(function () {
        if (destroyed || !state || state.completed || paused || document.hidden || isPanelExiting()) return;
        state.elapsedSec += 1;
        idleSec += 1;
        // Üks vihje iga pausi kohta. Pärast algust annab mängijale kaks korda rohkem mõtlemisaega.
        if (idleHint && idleSec === (state.moves < 8 ? idleHint : idleHint * 2) && !dragState && !isBusy && !autoTimer && !state.stuck) showHint();
        if (timeEl) timeEl.textContent = formatClock(state.elapsedSec);
      }, 1000);
      render();
      Core.emit(container, 'scorechange', { module: 'solitaire', score: 0, delta: 0 }, opts.onScoreChange);
    }

    // --- 60 fps pointer lohistamine + ühe klõpsu Smart Tap ---
    // Käes oleva kaardi algne koht on tühi. Kehtib ka siis, kui laud lohistamise ajal uuesti joonistatakse.
    function hideDragged() {
      const ds = dragState;
      if (!ds || !ds.dragging || ds.released) return;
      ds.boxes = null; // laud joonistati uuesti, mõõda sihtkohad uuesti
      const ids = ds.cards.map(function (c) { return c.id; });
      ds.hiddenEls = Array.from(boardEl.querySelectorAll('[data-card-id]')).filter(function (e) { return ids.indexOf(e.dataset.cardId) >= 0; });
      ds.hiddenEls.forEach(function (e) { e.style.visibility = 'hidden'; });
    }

    function clearDrag() {
      if (dragState && dragState.ghostEl) {
        dragState.ghostEl.remove();
      }
      if (dragState && dragState.hiddenEls) {
        dragState.hiddenEls.forEach(function (el) { el.style.visibility = ''; });
      }
      dragState = null;
      isBusy = false;
      if (dragLayerEl) dragLayerEl.innerHTML = '';
    }

    // Sihtkoht ainult lubatud kohtade hulgast: kursor koha peal või kaart ise katab seda kõige rohkem.
    function findDropTarget(ds, clientX, clientY) {
      const cards = ds.cards, w = cssNum('--sol-card-w', 60), h = cssNum('--sol-card-h', 85), x = ds.x + ds.stageLeft, y = ds.y + ds.stageTop;
      let best = null, most = w * h * 0.12;
      const boxes = ds.boxes || (ds.boxes = new Map());
      const box = function (el) { if (!boxes.has(el)) boxes.set(el, el.getBoundingClientRect()); return boxes.get(el); };
      const look = function (el, bottom, t) {
        const b = box(el), low = b.top + bottom;
        let area = Math.max(0, Math.min(x + w, b.right) - Math.max(x, b.left)) * Math.max(0, Math.min(y + h, low) - Math.max(y, b.top));
        if (clientX >= b.left - 5 && clientX <= b.right + 5 && clientY >= b.top - 8 && clientY <= low) area += w * h;
        if (area > most) { most = area; best = t; }
      };
      if (cards.length === 1 && ds.src.zone !== 'foundation') {
        const suit = cards[0].suit;
        // Üles viimisel ei pea täpset masti tabama: kaart läheb ise õigesse pessa.
        if (canMoveToFoundation(cards[0], state.foundations[suit], suit)) foundationsEl.querySelectorAll('[data-sol-foundation]').forEach(function (el) { look(el, h, { zone: 'foundation', suit: suit }); });
      }
      state.tableau.forEach(function (col, n) {
        if ((ds.src.zone === 'tableau' && ds.src.col === n) || !canMoveToTableau(cards, col, state.spec.topRank)) return;
        const el = tableauEl.querySelector('[data-sol-col="' + n + '"]');
        const last = box(el.lastElementChild);
        look(el, last.top - box(el).top + h * 1.6, { zone: 'tableau', col: n });
      });
      return best;
    }

    function onPointerDown(ev) {
      // Eelmise lohistuse lõpp läks kaduma (sõrm või hiir lahkus aknast): alusta puhtalt.
      if (dragState && (dragState.pointerId !== ev.pointerId || !dragState.released)) { if (ev.isPrimary === false) return; dropHome(); }
      if (destroyed || !state || state.completed || isBusy || paused || autoTimer || dragState) return;
      if (ev.button !== undefined && ev.button !== 0) return;
      const cardEl = ev.target.closest('[data-sol-card]');
      if (!cardEl || !boardEl.contains(cardEl)) return;
      const zone = cardEl.getAttribute('data-sol-card');
      let src = null;
      if (zone === 'waste') {
        src = { zone: 'waste' };
      } else if (zone === 'foundation') {
        src = { zone: 'foundation', suit: cardEl.getAttribute('data-suit') };
      } else if (zone === 'tableau') {
        const col = Number(cardEl.getAttribute('data-col'));
        const idx = Number(cardEl.getAttribute('data-idx'));
        if (!state.tableau[col] || !state.tableau[col][idx] || !state.tableau[col][idx].faceUp) return;
        src = { zone: 'tableau', col: col, index: idx };
      }
      if (!src || getSourceCards(src).length === 0) return;

      const cardRect = cardEl.getBoundingClientRect();
      const stageRect = stageEl.getBoundingClientRect();
      dragState = {
        src: src,
        cardId: cardEl.getAttribute('data-card-id'),
        pointerId: ev.pointerId,
        startX: ev.clientX,
        startY: ev.clientY,
        originX: cardRect.left - stageRect.left,
        originY: cardRect.top - stageRect.top,
        offsetX: ev.clientX - cardRect.left,
        offsetY: ev.clientY - cardRect.top,
        stageLeft: stageRect.left,
        stageTop: stageRect.top,
        dragging: false,
        ghostEl: null,
        hiddenEls: []
      };
    }

    function paintDrag(ds) {
      ds.ghostEl.style.transform = 'translate3d(' + ds.x + 'px,' + ds.y + 'px,0) rotate(' + ds.lean.toFixed(2) + 'deg) scale(' + ds.size.toFixed(3) + ')';
      for (let i = 1; i < ds.ghostEl.children.length; i += 1) ds.ghostEl.children[i].style.transform = 'translate3d(' + (ds.lean * -i * 0.9).toFixed(1) + 'px,' + ds.offs[i] + 'px,0)';
    }
    function dragTick() {
      const ds = dragState;
      if (destroyed || !ds || !ds.dragging || ds.released || !ds.ghostEl || Core.prefersReducedMotion()) return;
      ds.size += (1.06 - ds.size) * 0.25;
      const v = ds.x - ds.lastX;
      ds.lastX = ds.x;
      ds.lean += (Math.max(-11, Math.min(11, v * 0.8)) - ds.lean) * 0.18;
      paintDrag(ds);
      if (ds.cx !== undefined) markDrop(findDropTarget(ds, ds.cx, ds.cy));
      window.requestAnimationFrame(dragTick);
    }
    function markDrop(t) {
      let el = null;
      if (t && t.zone === 'foundation') el = foundationsEl.querySelector('[data-sol-foundation="' + t.suit + '"]');
      else if (t) {
        const col = tableauEl.querySelector('[data-sol-col="' + t.col + '"]');
        el = col.lastElementChild.querySelector('.pm-sol-card') || col.lastElementChild;
      }
      boardEl.querySelectorAll('.is-drop').forEach(function (e) { if (e !== el) e.classList.remove('is-drop'); });
      if (el) el.classList.add('is-drop');
    }

    function onPointerMove(ev) {
      if (!dragState || ev.pointerId !== dragState.pointerId) return;
      const dx = ev.clientX - dragState.startX;
      const dy = ev.clientY - dragState.startY;
      if (!dragState.dragging && Math.hypot(dx, dy) > (ev.pointerType === 'touch' ? 9 : 6)) {
        dragState.dragging = true;
        const cards = getSourceCards(dragState.src);
        const from = dragState.src.zone === 'tableau' ? colOffsets(state.tableau[dragState.src.col]).slice(dragState.src.index) : [0];
        dragState.offs = from.map(function (y) { return y - from[0]; });
        const ghost = document.createElement('div');
        ghost.className = 'pm-sol-drag-ghost';
        ghost.innerHTML = cards.map(function (c, i) {
          return '<div class="pm-sol-col-item" style="transform:translate3d(0,' + dragState.offs[i] + 'px,0);z-index:' + (i + 1) + '">' + cardHtml(c, 'is-dragging', 'data-ghost-id="' + c.id + '"') + '</div>';
        }).join('');
        dragLayerEl.innerHTML = '';
        dragLayerEl.appendChild(ghost);
        dragState.ghostEl = ghost;
        ghost.style.width = cssNum('--sol-card-w', 60) + 'px';
        ghost.style.height = cssNum('--sol-card-h', 85) + 'px';
        dragState.cards = cards;
        dragState.lean = 0;
        dragState.size = 1;
        // Kaart jääb kätte ka siis, kui hiir või sõrm läheb mängu aknast välja.
        try { boardEl.setPointerCapture(ev.pointerId); } catch (_) {}
        sfx.play('pick', 0, 0.8);
        dragState.x = dragState.lastX = dragState.originX;
        dragState.y = dragState.originY;
        paintDrag(dragState);
        window.requestAnimationFrame(dragTick);

        hideDragged();
      }
      if (dragState.dragging && dragState.ghostEl) {
        const gx = ev.clientX - dragState.stageLeft - dragState.offsetX;
        const gy = ev.clientY - dragState.stageTop - dragState.offsetY;
        dragState.x = gx;
        dragState.y = gy;
        dragState.cx = ev.clientX;
        dragState.cy = ev.clientY;
        if (Core.prefersReducedMotion()) { paintDrag(dragState); markDrop(findDropTarget(dragState, ev.clientX, ev.clientY)); }
      }
    }

    // Laseb kaardi käest ja saadab koju. Mängu see ei lukusta, järgmise käigu saab teha kohe.
    function dropHome() {
      const ds = dragState;
      if (!ds) return;
      ds.released = true;
      if (ds.ghostEl) paintDrag(ds); // viimane koht, kuhu hiir jõudis
      boardEl.querySelectorAll('.is-drop').forEach(function (e) { e.classList.remove('is-drop'); });
      if (ds.dragging) render();
      clearDrag();
    }

    function onPointerUp(ev) {
      if (!dragState || ev.pointerId !== dragState.pointerId) return;
      const ds = dragState;
      const wasDragging = ds.dragging;
      ds.released = true;
      if (ds.ghostEl) paintDrag(ds); // viimane koht, kuhu hiir jõudis
      boardEl.querySelectorAll('.is-drop').forEach(function (e) { e.classList.remove('is-drop'); });
      const tapPos = { x: ev.clientX, y: ev.clientY };
      // Telefon katkestas puute (teade, kerimine): see ei ole käik.
      if (ev.type === 'pointercancel') { dropHome(); return; }

      if (wasDragging) {
        const drop = findDropTarget(ds, ev.clientX, ev.clientY);
        if (drop && executeMove(ds.src, drop, tapPos)) clearDrag();
        else dropHome();
        return;
      }

      clearDrag();

      // Ühe klõpsu Smart Tap: liiguta kaart kohe parimasse kehtivasse sihtkohta (aluspakk -> sobiv veerg)
      const h = hintPair;
      if (h && h.from.zone === ds.src.zone && h.from.col === ds.src.col && h.from.index === ds.src.index && executeMove(h.from, h.to, tapPos)) return;
      if (!trySmartAutoMove(ds.src, tapPos)) {
        triggerInvalidFeedback(ds.cardId);
      }
    }

    function onBoardClick(ev) {
      if (destroyed || !state || state.completed || isBusy || autoTimer) return;
      if (ev.target.closest('[data-sol-stock]')) {
        drawFromStock();
      }
    }

    function onStockKeyDown(ev) {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        drawFromStock();
      }
    }

    function onRootClick(ev) {
      if (destroyed) return;
      const modeBtn = ev.target.closest('[data-sol-mode]');
      if (modeBtn) {
        const nextM = modeBtn.getAttribute('data-sol-mode');
        if (nextM && GAME_MODES[nextM] && nextM !== modeId) {
          startNewGame(nextM);
        }
        return;
      }
      const snd = ev.target.closest('[data-sol-sound]');
      if (snd) { if (Core.Sound) { const live = Core.Sound.toggle(); snd.innerHTML = ICON.sound(live); if (live) { sfx.wake(); sfx.play('place'); } else sfx.mute(); } return; }
      if (ev.target.closest('[data-sol-undo]')) { undoMove(); return; }
      if (ev.target.closest('[data-sol-hint]')) { showHint(); return; }
      if (ev.target.closest('[data-sol-joker]')) { useJoker(); return; }
      if (ev.target.closest('[data-sol-shuffle]')) { useShuffleLifeline(); return; }
      if (ev.target.closest('[data-sol-card-open]') || ev.target.closest('[data-sol-finish]')) { if (!isBusy && !autoTimer && !state.completed) setPaused(true); return; }
      if (paused && !state.stuck && ev.target.closest('[data-sol-play-again]')) { setPaused(false); return; }
      if (ev.target.closest('[data-sol-new]') || ev.target.closest('[data-sol-play-again]')) { startNewGame(modeId); return; }
      if (ev.target.closest('[data-sol-autocomplete]')) {
        if (!autoTimer) { runAutoCompleteStep(); ev.target.closest('[data-sol-autocomplete]').hidden = true; }
        return;
      }
      if (ev.target.closest('[data-sol-continue]')) {
        if (state.day) markDay(state.day);
        const payload = buildResultPayload();
        Core.emit(container, 'submit', payload, opts.onSubmit);
        if (typeof opts.onContinue === 'function') {
          try { opts.onContinue(payload); } catch (_) {}
        }
      }
    }

    function onOver(ev) {
      const c = ev.pointerType === 'mouse' && ev.target.closest('.pm-sol-card.is-face-up');
      if (c && !c.contains(ev.relatedTarget)) c.style.setProperty('--hr', ((Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 1.3)).toFixed(2) + 'deg');
    }
    const awake = function (ev) { idleSec = 0; if (ev.pointerType) touch = ev.pointerType === 'touch'; sfx.wake(); };
    rootEl.addEventListener('pointerdown', awake);
    rootEl.addEventListener('pointerup', awake); // iPhone lubab heli alles sõrme tõstmisel
    rootEl.addEventListener('keydown', awake);
    boardEl.addEventListener('pointerover', onOver);
    rootEl.addEventListener('click', onRootClick);
    boardEl.addEventListener('click', onBoardClick);
    boardEl.addEventListener('pointerdown', onPointerDown);
    stockEl.addEventListener('keydown', onStockKeyDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    if (typeof window.ResizeObserver === 'function') {
      resizeObs = new window.ResizeObserver(function () {
        if (destroyed || isPanelExiting()) return;
        if (resizeRafId) window.cancelAnimationFrame(resizeRafId);
        resizeRafId = window.requestAnimationFrame(function () {
          resizeRafId = null;
          render(true);
        });
      });
      resizeObs.observe(stageEl);
    }

    const parentPanel = container.closest('.ad-mod-gm-panel');
    if (parentPanel && typeof window.MutationObserver === 'function') {
      panelExitObs = new window.MutationObserver(function () {
        if (parentPanel.classList.contains('is-exiting')) {
          clearTimers();
          clearDrag();
        }
      });
      panelExitObs.observe(parentPanel, { attributes: true, attributeFilter: ['class'] });
    }

    startNewGame(modeId);

    return {
      reset: function () {
        if (destroyed) return;
        startNewGame(modeId);
      },
      forceWin: forceWin,
      getState: buildResultPayload,
      destroy: function () {
        if (destroyed) return;
        destroyed = true;
        clearTimers();
        clearDrag();
        if (resizeObs) {
          try { resizeObs.disconnect(); } catch (_) {}
          resizeObs = null;
        }
        if (panelExitObs) {
          try { panelExitObs.disconnect(); } catch (_) {}
          panelExitObs = null;
        }
        rootEl.removeEventListener('click', onRootClick);
        rootEl.removeEventListener('pointerdown', awake);
        rootEl.removeEventListener('pointerup', awake);
        rootEl.removeEventListener('keydown', awake);
        sfx.close();
        boardEl.removeEventListener('click', onBoardClick);
        boardEl.removeEventListener('pointerover', onOver);
        boardEl.removeEventListener('pointerdown', onPointerDown);
        stockEl.removeEventListener('keydown', onStockKeyDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
        container.innerHTML = '';
      }
    };
  }

  AdModules.Solitaire = {
    mount: mount,
    SUITS: SUITS,
    MODES: GAME_MODES,
    SFX: SFX,
    deal: dealWinnable
  };
  AdModules.SolitaireGame = AdModules.Solitaire;
})(window);
