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

  const GAME_MODES = Object.freeze({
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
  });

  function suitIconSvg(suitId) {
    return '<svg class="pm-sol-suit" viewBox="0 0 32 32" aria-hidden="true"><path fill-rule="evenodd" d="' + SUIT_PATH[suitId] + '"/></svg>';
  }

  function shuffleArray(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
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

  // Mängib jagamise vihjete järgi läbi. Tõene, kui vihjeid järgides jõuab lõpuni.
  function isWinnable(dealt) {
    const st = cloneBoard(dealt);
    st.spec = dealt.spec;
    let idle = 0;
    for (let n = 0; n < 900; n += 1) {
      const h = hintFor(st);
      if (!h) return false;
      if (h.from.zone === 'stock') {
        turnPack(st, dealt.drawCount);
        idle += 1;
        if (idle > (st.stock.length + st.waste.length) / dealt.drawCount + 3) return false;
        continue;
      }
      idle = 0;
      const moved = h.from.zone === 'waste' ? [st.waste.pop()] : st.tableau[h.from.col].splice(h.from.index);
      const dst = h.to.zone === 'foundation' ? st.foundations[h.to.suit] : st.tableau[h.to.col];
      moved.forEach(function (c) { dst.push(c); });
      if (h.from.zone === 'tableau') { const left = st.tableau[h.from.col]; if (left.length) left[left.length - 1].faceUp = true; }
      if (SUITS.every(function (x) { return st.foundations[x.id].length === st.spec.topRank; })) return true;
    }
    return false;
  }

  function dealWinnable(modeId) {
    let dealt = null;
    for (let i = 0; i < 600; i += 1) { dealt = dealKlondike(modeId); if (isWinnable(dealt)) break; }
    return dealt;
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
      recycles: st.recycles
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
  const sound = function (n, v) { if (Core.Sound) Core.Sound.play(n, v); };
  const esc = Core.escapeHtml;

  function mount(target, options) {
    const container = Core.resolveContainer(target);
    if (!container) return null;
    const opts = options || {};

    let destroyed = false;
    let modeId = opts.mode && GAME_MODES[opts.mode] ? opts.mode : (window.innerWidth < 560 ? 'quick' : 'draw1');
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
    let snapBackTimer = null;
    let isBusy = false;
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

    const soundOn = !Core.Sound || Core.Sound.isEnabled();
    const btn = function (key, label, icon, extra) { return '<button type="button" class="pm-sol-btn" data-sol-' + key + (extra || '') + ' aria-label="' + label + '" title="' + label + '">' + icon + '</button>'; };
    container.innerHTML =
      '<div class="pm-sol-root" data-sol-root>' +
        '<i class="pm-sol-prop pm-sol-prop--cup"></i><i class="pm-sol-prop pm-sol-prop--bun"></i><i class="pm-sol-prop pm-sol-prop--beans"></i>' +
        '<header class="pm-sol-head">' +
          '<h3 class="pm-sol-title">' + esc(opts.title || 'Kohvipasjanss') + '</h3>' +
          '<div class="pm-sol-bill"><span><strong data-sol-score>0</strong> pt<em class="pm-sol-combo" data-sol-combo hidden>×2</em></span><span class="pm-sol-bill__moves"><span data-sol-moves>0</span> käiku</span><span data-sol-time>0:00</span></div>' +
        '</header>' +
        '<div class="pm-sol-club"><p class="pm-sol-say" data-sol-say aria-live="polite"></p><div class="pm-sol-stamps" data-sol-stamps role="img"></div></div>' +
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
          '<div class="pm-sol-modes" role="group" aria-label="Raskus">' +
            '<button type="button" class="pm-sol-mode-btn" data-sol-mode="quick">Kiire</button>' +
            '<button type="button" class="pm-sol-mode-btn" data-sol-mode="draw1">Tavaline</button>' +
            '<button type="button" class="pm-sol-mode-btn" data-sol-mode="draw3">Raske</button>' +
          '</div>' +
          '<button type="button" class="pm-sol-call" data-sol-autocomplete hidden>Lõpeta automaatselt</button>' +
          '<button type="button" class="pm-sol-call" data-sol-shuffle hidden>Sega kinnised kaardid</button>' +
          '<div class="pm-sol-actions">' + btn('undo', 'Võta käik tagasi', ICON.undo, ' disabled') + btn('hint', 'Näita käiku', ICON.hint) + btn('new', 'Jaga uued kaardid', ICON.fresh) + btn('sound', 'Heli', ICON.sound(soundOn)) + '</div>' +
        '</div>' +
        '<div class="pm-sol-win" data-sol-win hidden>' +
          '<div class="pm-sol-win-cascade" data-sol-win-cascade aria-hidden="true"></div>' +
          '<div class="pm-sol-win__card" role="dialog" aria-label="Tulemus"><div data-sol-win-meta></div>' +
            '<div class="pm-sol-win__actions"><button type="button" class="pm-sol-win__primary" data-sol-continue>Edetabel</button><button type="button" class="pm-sol-win__secondary" data-sol-play-again>Mängi uuesti</button></div>' +
          '</div>' +
        '</div>' +
      '</div>';
    if (opts.mark) container.firstElementChild.style.setProperty('--sol-mark', 'url("' + opts.mark + '")');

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
    const stampsEl = container.querySelector('[data-sol-stamps]');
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
      if (snapBackTimer) { clearTimeout(snapBackTimer); snapBackTimer = null; }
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
      x = Math.max(36, Math.min(stageRect.width - 36, x));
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
      const rewardCode = (opts.codePrefix || 'KOHV') + (score >= total * 75 ? '20' : (score >= total * 50 ? '15' : '10'));
      return {
        module: 'solitaire',
        mode: modeId,
        drawCount: state ? state.drawCount : 1,
        score: score,
        moves: state ? state.moves : 0,
        elapsedSec: state ? state.elapsedSec : 0,
        foundationsCount: fCount,
        totalCards: total,
        completed: Boolean(state && state.completed),
        rewardCode: rewardCode
      };
    }

    function updateLayoutMetrics() {
      if (destroyed || !stageEl || !state) return;
      const cols = state.spec.cols;
      const rect = stageEl.getBoundingClientRect();
      const w = Math.max(220, rect.width || 380);
      const h = Math.max(180, rect.height || 290);
      const phone = w < 560;
      const gap = phone ? Math.max(3, Math.min(6, Math.floor(w * 0.012))) : Math.min(12, Math.floor(w * 0.012));
      const across = Math.max(cols, 6); // ülemises reas on alati kuus pesa
      const availW = w - 4 - gap * (across - 1);
      const cardW = Math.max(32, Math.min(phone ? 92 : 122, Math.floor(availW / across), Math.floor((h - 14) / 3.35 / 1.417)));
      const cardH = Math.round(cardW * 1.417);
      rootEl.classList.toggle('is-small', cardW < 74);

      let maxDown = 0;
      let maxUp = 0;
      for (let c = 0; c < cols; c += 1) {
        const col = state.tableau[c];
        let d = 0;
        let u = 0;
        for (let i = 0; i < col.length - 1; i += 1) {
          if (col[i].faceUp) u += 1;
          else d += 1;
        }
        if (d > maxDown) maxDown = d;
        if (u > maxUp) maxUp = u;
      }
      const availTabH = Math.max(cardH + 20, h - cardH - 18);
      const rawStepDown = Math.round(cardH * (phone ? 0.16 : 0.11));
      const rawStepUp = Math.round(cardH * (phone ? 0.40 : 0.215));
      const neededH = cardH + maxDown * rawStepDown + maxUp * rawStepUp;
      const scale = neededH > availTabH ? (availTabH - cardH) / Math.max(1, neededH - cardH) : 1;
      const stepDown = Math.max(3, Math.floor(rawStepDown * scale));
      const stepUp = Math.max(9, Math.floor(rawStepUp * scale));
      const wasteFan = Math.round(cardW * (phone ? 0.2 : 0.3));

      stageEl.style.setProperty('--sol-cols', String(cols));
      stageEl.style.setProperty('--sol-across', String(across));
      stageEl.style.setProperty('--sol-gap', gap + 'px');
      stageEl.style.setProperty('--sol-card-w', cardW + 'px');
      stageEl.style.setProperty('--sol-card-h', cardH + 'px');
      rootEl.style.setProperty('--sol-card-w', cardW + 'px');
      rootEl.style.setProperty('--sol-card-h', cardH + 'px');
      stageEl.style.setProperty('--sol-step-up', stepUp + 'px');
      stageEl.style.setProperty('--sol-step-down', stepDown + 'px');
      stageEl.style.setProperty('--sol-waste-fan', wasteFan + 'px');
    }

    function cardHtml(card, extraCls, dataAttrs) {
      const cls = (card.faceUp ? 'is-face-up is-' + card.color : 'is-face-down') + (extraCls ? ' ' + extraCls : '') +
        (card.faceUp && animCardIds.flipped.has(card.id) ? ' is-just-flipped' : '') + (invalidCardId && invalidCardId === card.id ? ' is-invalid' : '');
      const face = card.faceUp
        ? '<i class="pm-sol-face" role="img" aria-label="' + SUIT_MAP[card.suit].name + ' ' + card.label + '" style="background-position:' + (COL.indexOf(card.label) / 12 * 100).toFixed(3) + '% ' + (ROW[card.suit] / 3 * 100).toFixed(3) + '%"></i>'
        : '<i class="pm-sol-back"></i>';
      return '<div class="pm-sol-card ' + cls + '" ' + (dataAttrs || '') + '>' + face + '</div>';
    }

    function say(text, kind) {
      if (!sayEl) return;
      sayEl.className = 'pm-sol-say' + (kind ? ' is-' + kind : '');
      if (sayEl.textContent !== text) sayEl.textContent = text;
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
      boardEl.querySelectorAll('[data-card-id]').forEach(function (e) { if (e.style.visibility !== 'hidden') m[e.dataset.cardId] = e.getBoundingClientRect(); });
      dragLayerEl.querySelectorAll('[data-ghost-id]').forEach(function (e) { m[e.dataset.ghostId] = e.getBoundingClientRect(); });
      return m;
    }
    function fly(spots, deal) {
      if (Core.prefersReducedMotion()) return;
      const from = stockEl.getBoundingClientRect();
      let n = 0;
      boardEl.querySelectorAll('[data-card-id]').forEach(function (e) {
        const a = deal ? from : (spots[e.dataset.cardId] || (e.dataset.solCard === 'waste' && animCardIds.flipped.has(e.dataset.cardId) ? from : null));
        if (!a || !e.animate) return;
        const b = e.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
        if (Math.abs(dx) + Math.abs(dy) < 2) return;
        const item = e.parentNode, z = item.style.zIndex, dist = Math.hypot(dx, dy), delay = deal ? n * 24 : 0;
        n += 1;
        item.style.zIndex = String(60 + (Number(z) || 0));
        const an = e.animate([
          { transform: 'translate(' + dx + 'px,' + dy + 'px)' },
          { transform: 'translate(' + dx * 0.4 + 'px,' + dy * 0.4 + 'px) rotate(' + (dx > 0 ? -2.5 : 2.5) + 'deg) scale(1.05)', offset: 0.45 },
          { transform: 'none' }
        ], { duration: Math.min(380, 190 + dist * 0.35), delay: delay, fill: 'backwards', easing: 'cubic-bezier(.3,.7,.3,1)' });
        an.onfinish = an.oncancel = function () { item.style.zIndex = z; };
      });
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
      sound('miss');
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
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });

      if (movesEl) movesEl.textContent = String(state.moves);
      if (timeEl) timeEl.textContent = formatClock(state.elapsedSec);
      const mult = getComboMultiplier();
      if (comboEl) {
        if (mult > 1 && !state.completed) {
          comboEl.textContent = '×' + mult;
          comboEl.hidden = false;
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

      // Varupakk (Stock)
      const stockHintCls = hintCls('stock');
      if (state.stock.length > 0) {
        stockEl.className = 'pm-sol-slot pm-sol-slot--stock has-cards' + stockHintCls;
        stockEl.innerHTML = '<div class="pm-sol-card is-face-down' + (state.stock.length > 2 ? ' is-thick' : '') + '"><i class="pm-sol-back"></i></div><span class="pm-sol-stock-count">' + state.stock.length + '</span>';
      } else {
        stockEl.className = 'pm-sol-slot pm-sol-slot--stock is-empty' + stockHintCls;
        stockEl.innerHTML = state.waste.length ? '<span class="pm-sol-recycle">' + ICON.fresh + '</span>' : '';
      }

      // Avatud pakk (Waste)
      if (state.waste.length > 0) {
        const visibleCount = state.drawCount === 3 ? Math.min(3, state.waste.length) : 1;
        const under = state.waste[state.waste.length - visibleCount - 1];
        const startIdx = state.waste.length - visibleCount;
        const fanStep = parseFloat(stageEl.style.getPropertyValue('--sol-waste-fan')) || 12;
        let wHtml = '';
        for (let wi = startIdx; wi < state.waste.length; wi += 1) {
          const card = state.waste[wi];
          const isTop = wi === state.waste.length - 1;
          const offsetX = (wi - startIdx) * fanStep;
          const isSel = isTop && Boolean(selected && selected.zone === 'waste');
          const extra = 'pm-sol-waste-card' + (isTop ? '' : ' is-waste-under') + (isSel ? ' is-selected' : '') + (isTop ? hintCls('waste') : '');
          const attrs = isTop ? ('data-sol-card="waste" data-card-id="' + card.id + '"') : 'aria-hidden="true"';
          wHtml +=
            '<div class="pm-sol-waste-item" style="transform:translate3d(' + offsetX + 'px,0,0);z-index:' + (wi - startIdx + 2) + '">' +
              cardHtml(card, extra, attrs) +
            '</div>';
        }
        // Eelmine kaart jääb lendava kaardi alla näha.
        wasteEl.innerHTML = (under ? '<div class="pm-sol-waste-item" aria-hidden="true">' + cardHtml(under, 'is-waste-under') + '</div>' : '') + wHtml;
      } else {
        wasteEl.innerHTML = '';
      }

      // 4 aluspakki (Foundations)
      foundationsEl.innerHTML = SUITS.map(function (suit) {
        const pile = state.foundations[suit.id];
        const mark = hintCls('foundation', suit.id);
        if (pile.length > 0) {
          const topCard = pile[pile.length - 1];
          const isSel = Boolean(selected && selected.zone === 'foundation' && selected.suit === suit.id);
          return (
            '<div class="pm-sol-slot pm-sol-slot--foundation is-' + suit.color + mark + '" data-sol-foundation="' + suit.id + '" aria-label="Aluspakk ' + suit.name + '">' +
              (pile.length > 1 ? '<div class="pm-sol-waste-item" aria-hidden="true">' + cardHtml(pile[pile.length - 2]) + '</div>' : '') +
              '<div class="pm-sol-waste-item" style="z-index:2">' + cardHtml(topCard, isSel ? 'is-selected' : '', 'data-sol-card="foundation" data-suit="' + suit.id + '" data-card-id="' + topCard.id + '"') + '</div>' +
            '</div>'
          );
        }
        return (
          '<div class="pm-sol-slot pm-sol-slot--foundation is-empty is-' + suit.color + mark + '" data-sol-foundation="' + suit.id + '" aria-label="Tühi aluspakk ' + suit.name + '">' +
            suitIconSvg(suit.id) +
          '</div>'
        );
      }).join('');

      // Veerud (Tableau)
      const stepDown = parseFloat(stageEl.style.getPropertyValue('--sol-step-down')) || 6;
      const stepUp = parseFloat(stageEl.style.getPropertyValue('--sol-step-up')) || 16;
      tableauEl.innerHTML = state.tableau.map(function (col, colIdx) {
        const colHintEmpty = col.length === 0 ? hintCls('tableau', colIdx, 0) : '';
        if (col.length === 0) {
          return (
            '<div class="pm-sol-col' + colHintEmpty + '" data-sol-col="' + colIdx + '">' +
              '<div class="pm-sol-slot pm-sol-slot--col-empty"><span>' + state.spec.rankLabels[state.spec.topRank] + '</span></div>' +
            '</div>'
          );
        }
        let yPx = 0;
        const cardsHtml = col.map(function (card, idx) {
          const topOffset = yPx;
          yPx += card.faceUp ? stepUp : stepDown;
          const isSel = Boolean(selected && selected.zone === 'tableau' && selected.col === colIdx && idx >= selected.index);
          const extra = 'pm-sol-card--in-col' + (isSel ? ' is-selected' : '') + hintCls('tableau', colIdx, idx);
          return (
            '<div class="pm-sol-col-item" style="transform:translate3d(0,' + topOffset + 'px,0);z-index:' + (idx + 2) + '">' +
              cardHtml(card, extra, 'data-sol-card="tableau" data-col="' + colIdx + '" data-idx="' + idx + '" data-card-id="' + card.id + '"') +
            '</div>'
          );
        }).join('');
        return '<div class="pm-sol-col" data-sol-col="' + colIdx + '">' + cardsHtml + '</div>';
      }).join('');

      const auto = canAutoComplete();
      if (autoBtn) autoBtn.hidden = !auto || Boolean(autoTimer);
      if (auto && shuffleBtn) shuffleBtn.hidden = true;
      rootEl.classList.toggle('has-call', auto || !shuffleBtn.hidden);
      stampsEl.innerHTML = stampsHtml();
      stampsEl.setAttribute('aria-label', 'Kliendikaart: ' + SUITS.filter(function (x) { return state.foundations[x.id].length === state.spec.topRank; }).length + ' templit neljast');
      if (!still) fly(spots, deal);

      if (winEl) {
        if (state.completed) {
          const payload = buildResultPayload();
          if (winMetaEl) {
            winMetaEl.innerHTML =
              '<h3 class="pm-sol-win__title">Kliendikaart on täis!</h3>' +
              '<div class="pm-sol-win__stamps">' + SUITS.map(function (x, i) { return '<span class="pm-sol-win__stamp" style="--i:' + i + '">' + suitIconSvg(x.id) + '</span>'; }).join('') + '</div>' +
              '<p class="pm-sol-win__score">' + payload.score + ' pt</p>' +
              '<p class="pm-sol-win__facts">' + formatClock(payload.elapsedSec) + ' ja ' + payload.moves + (payload.moves === 1 ? ' käik' : ' käiku') + '</p>' +
              '<p class="pm-sol-win__code">Sinu kood <strong>' + esc(payload.rewardCode) + '</strong></p>';
          }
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
        if (clockInterval) { clearInterval(clockInterval); clockInterval = null; }
        if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
        const timeBonus = Math.max(80, (modeId === 'quick' ? 360 : 520) - state.elapsedSec * 2);
        state.score += timeBonus;
        animateScoreTo(state.score);
        const payload = buildResultPayload();
        render();
        sound('win');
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
      if (!state || state.completed || isBusy) return;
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
        sound('flip');
        if (state.moves > 3) say(RULE);
        applyScoreAndNotify('draw', 0, stockEl, false);
        scheduleClearAnimFlags();
        render();
      } else if (state.waste.length > 0) {
        pushHistory();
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
        render();
      }
    }

    function useShuffleLifeline() {
      if (!state || state.completed || isBusy || state.shuffleUsed) return;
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
      const mixed = shuffleArray(pool);
      let mIdx = 0;
      for (let h = 0; h < hiddenSlots.length; h += 1) {
        const slot = hiddenSlots[h];
        const card = mixed[mIdx];
        mIdx += 1;
        card.faceUp = false;
        state.tableau[slot.col][slot.idx] = card;
      }
      while (mIdx < mixed.length) {
        const card = mixed[mIdx];
        mIdx += 1;
        card.faceUp = false;
        state.stock.push(card);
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
      say('Kinnised kaardid on segatud');
      sound('flip');
      applyScoreAndNotify('shuffle', 0, stockEl, false);
      render();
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
      if (!state || state.completed || isBusy || !src || !dst) return false;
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
        sound('match', full ? 4 : Math.min(4, state.streak));
        if (full) say(SUIT_MAP[targetSuit].full + ' koos. Tempel kirjas!', 'good');
        else if (state.streak > 1) say(state.streak + ' järjest! Punktid ×' + getComboMultiplier(), 'good');
        applyScoreAndNotify('to-foundation', bonus, anchor, true);
        scheduleClearAnimFlags();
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
        let baseBonus = src.zone === 'waste' ? 15 : (src.zone === 'foundation' ? -15 : 5);
        if (src.zone === 'waste') {
          state.waste.pop();
        } else if (src.zone === 'foundation') {
          state.foundations[src.suit].pop();
        } else if (src.zone === 'tableau') {
          state.tableau[src.col].splice(src.index, cards.length);
          flippedBonus = flipTopIfNeeded(src.col);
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
        sound('flip');
        applyScoreAndNotify('to-tableau', totalDelta, anchor, totalDelta > 0);
        scheduleClearAnimFlags();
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

    function showHint() {
      if (isBusy || !state || state.completed) return;
      if (hintTimer) { clearTimeout(hintTimer); hintTimer = null; }
      hintPair = findHint();
      if (!hintPair) { state.canRescue = true; say('Käike enam ei ole. Sega kaardid või alusta uuesti'); }
      else if (hintPair.from.zone === 'stock') say(state.stock.length ? 'Võta pakist kaart' : 'Keera pakk uuesti ringi');
      else if (hintPair.to.zone === 'foundation') say('See kaart sobib üles oma masti juurde');
      else say('Tõsta kaart märgitud kohta');
      render();
      if (hintPair) {
        hintTimer = setTimeout(function () {
          hintTimer = null;
          hintPair = null;
          render();
        }, 1600);
      }
    }

    function undoMove() {
      if (!history.length || !state || state.completed || isBusy) return;
      const prev = history.pop();
      restoreSnapshot(prev);
      state.streak = 0;
      selected = null;
      hintPair = null;
      // Väike miinus tagasivõtu eest (skoor ei lange alla 0)
      applyScoreAndNotify('undo', -10, scoreEl, false);
      render();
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
        autoTimer = setTimeout(runAutoCompleteStep, 95);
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
      history = [];
      const dealt = dealWinnable(modeId);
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
        elapsedSec: 0,
        completed: false
      };
      displayedScore = 0;
      if (scoreEl) scoreEl.textContent = '0';
      animCardIds.flipped.clear();
      animCardIds.landed.clear();
      animCardIds.dealAnim = true;
      say(RULE);
      scheduleClearAnimFlags();

      clockInterval = setInterval(function () {
        if (destroyed || !state || state.completed || document.hidden || isPanelExiting()) return;
        state.elapsedSec += 1;
        if (timeEl) timeEl.textContent = formatClock(state.elapsedSec);
      }, 1000);
      render();
      Core.emit(container, 'scorechange', { module: 'solitaire', score: 0, delta: 0 }, opts.onScoreChange);
    }

    // --- 60 fps pointer lohistamine + ühe klõpsu Smart Tap ---
    function clearDrag() {
      if (snapBackTimer) { clearTimeout(snapBackTimer); snapBackTimer = null; }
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

    function findDropTarget(clientX, clientY) {
      const fndNodes = foundationsEl.querySelectorAll('[data-sol-foundation]');
      for (let i = 0; i < fndNodes.length; i += 1) {
        const r = fndNodes[i].getBoundingClientRect();
        if (clientX >= r.left - 8 && clientX <= r.right + 8 && clientY >= r.top - 8 && clientY <= r.bottom + 8) {
          return { zone: 'foundation', suit: fndNodes[i].getAttribute('data-sol-foundation') };
        }
      }
      const colNodes = tableauEl.querySelectorAll('[data-sol-col]');
      for (let i = 0; i < colNodes.length; i += 1) {
        const r = colNodes[i].getBoundingClientRect();
        if (clientX >= r.left - 5 && clientX <= r.right + 5 && clientY >= r.top - 8 && clientY <= r.bottom + 64) {
          return { zone: 'tableau', col: Number(colNodes[i].getAttribute('data-sol-col')) };
        }
      }
      return null;
    }

    function onPointerDown(ev) {
      if (destroyed || !state || state.completed || isBusy || dragState) return;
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

    function onPointerMove(ev) {
      if (!dragState || ev.pointerId !== dragState.pointerId) return;
      const dx = ev.clientX - dragState.startX;
      const dy = ev.clientY - dragState.startY;
      if (!dragState.dragging && Math.hypot(dx, dy) > 6) {
        dragState.dragging = true;
        const cards = getSourceCards(dragState.src);
        const stepUp = parseFloat(stageEl.style.getPropertyValue('--sol-step-up')) || 16;
        const ghost = document.createElement('div');
        ghost.className = 'pm-sol-drag-ghost';
        ghost.innerHTML = cards.map(function (c, i) {
          return '<div class="pm-sol-col-item" style="transform:translate3d(0,' + (i * stepUp) + 'px,0);z-index:' + (i + 1) + '">' + cardHtml(c, 'is-dragging', 'data-ghost-id="' + c.id + '"') + '</div>';
        }).join('');
        dragLayerEl.innerHTML = '';
        dragLayerEl.appendChild(ghost);
        dragState.ghostEl = ghost;

        if (dragState.src.zone === 'waste') {
          const wCard = wasteEl.querySelector('[data-sol-card="waste"]');
          if (wCard) { wCard.style.visibility = 'hidden'; dragState.hiddenEls.push(wCard); }
        } else if (dragState.src.zone === 'foundation') {
          const fCard = foundationsEl.querySelector('[data-sol-card="foundation"][data-suit="' + dragState.src.suit + '"]');
          if (fCard) { fCard.style.visibility = 'hidden'; dragState.hiddenEls.push(fCard); }
        } else if (dragState.src.zone === 'tableau') {
          const colNode = tableauEl.querySelector('[data-sol-col="' + dragState.src.col + '"]');
          if (colNode) {
            colNode.querySelectorAll('[data-sol-card="tableau"]').forEach(function (el) {
              if (Number(el.getAttribute('data-idx')) >= dragState.src.index) {
                el.style.visibility = 'hidden';
                dragState.hiddenEls.push(el);
              }
            });
          }
        }
      }
      if (dragState.dragging && dragState.ghostEl) {
        const gx = ev.clientX - dragState.stageLeft - dragState.offsetX;
        const gy = ev.clientY - dragState.stageTop - dragState.offsetY;
        dragState.ghostEl.style.transform = 'translate3d(' + gx + 'px,' + gy + 'px,0) scale(1.04)';
      }
    }

    function onPointerUp(ev) {
      if (!dragState || ev.pointerId !== dragState.pointerId) return;
      const ds = dragState;
      const wasDragging = ds.dragging;
      const tapPos = { x: ev.clientX, y: ev.clientY };

      if (wasDragging) {
        const drop = findDropTarget(ev.clientX, ev.clientY);
        if (drop && executeMove(ds.src, drop, tapPos)) {
          clearDrag();
          return;
        }
        if (ds.ghostEl && !Core.prefersReducedMotion()) {
          isBusy = true;
          ds.ghostEl.classList.add('is-snapping-back');
          ds.ghostEl.style.transform = 'translate3d(' + ds.originX + 'px,' + ds.originY + 'px,0) scale(1)';
          snapBackTimer = setTimeout(function () {
            snapBackTimer = null;
            clearDrag();
            render();
          }, 185);
          return;
        }
        clearDrag();
        render();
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
      if (destroyed || !state || state.completed || isBusy) return;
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
      if (snd) { if (Core.Sound) snd.innerHTML = ICON.sound(Core.Sound.toggle()); return; }
      if (ev.target.closest('[data-sol-undo]')) { undoMove(); return; }
      if (ev.target.closest('[data-sol-hint]')) { showHint(); return; }
      if (ev.target.closest('[data-sol-shuffle]')) { useShuffleLifeline(); return; }
      if (ev.target.closest('[data-sol-new]') || ev.target.closest('[data-sol-play-again]')) { startNewGame(modeId); return; }
      if (ev.target.closest('[data-sol-autocomplete]')) {
        if (!autoTimer) { runAutoCompleteStep(); ev.target.closest('[data-sol-autocomplete]').hidden = true; }
        return;
      }
      if (ev.target.closest('[data-sol-continue]')) {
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
    deal: dealWinnable
  };
  AdModules.SolitaireGame = AdModules.Solitaire;
})(window);
