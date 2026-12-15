/**
 * AdModules.Solitaire — iseseisev kohvikustiilis Klondike Solitaire minimäng.
 * Liides: mount(container, options) -> { reset, destroy, forceWin, getState }.
 * Režiimid: "Kiire" (28 kaarti, ~30–45 s), "52 • D1" (täispikk 52 kaarti, Draw 1) ja "52 • D3" (täispikk 52 kaarti, Draw 3).
 * Sisaldab: ühe klõpsu Smart Tap, sujuv pointer-lohistamine, Auto-Complete, ×2/×3 seeriaboonus, ujuvad +/- punktid, keriv skoor, 1× Sega pääste, Undo, Hint ja Võida.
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

  // 4 kohvikumasti: 2 tumedat (kohviuba, espressotilk) vs 2 heledat (lattekeerdsus, kuldne saiake)
  const SUITS = Object.freeze([
    { id: 'bean', name: 'Kohviuba', color: 'dark' },
    { id: 'drop', name: 'Espressotilk', color: 'dark' },
    { id: 'latte', name: 'Lattekeerdsus', color: 'light' },
    { id: 'croissant', name: 'Kuldne saiake', color: 'light' }
  ]);

  const SUIT_MAP = Object.freeze({
    bean: SUITS[0],
    drop: SUITS[1],
    latte: SUITS[2],
    croissant: SUITS[3]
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

  function suitIconSvg(suitId, cls) {
    const c = cls || 'pm-sol-suit-svg';
    if (suitId === 'bean') {
      return (
        '<svg class="' + c + '" viewBox="0 0 32 32" aria-hidden="true">' +
          '<ellipse cx="16" cy="16" rx="10.2" ry="13.2" transform="rotate(-22 16 16)" fill="#2a150b"/>' +
          '<ellipse cx="13.8" cy="12.5" rx="3.4" ry="5.5" transform="rotate(-22 13.8 12.5)" fill="#4d2817" opacity="0.65"/>' +
          '<path d="M11.6 5.4 C15.8 11.4, 16.2 20.6, 20.4 26.6" stroke="#f7e7ce" stroke-width="2.3" stroke-linecap="round" fill="none"/>' +
        '</svg>'
      );
    }
    if (suitId === 'drop') {
      return (
        '<svg class="' + c + '" viewBox="0 0 32 32" aria-hidden="true">' +
          '<path d="M16 3.2 C16 3.2, 6.2 14.4, 6.2 20.2 C6.2 25.7, 10.6 29.4, 16 29.4 C21.4 29.4, 25.8 25.7, 25.8 20.2 C25.8 14.4, 16 3.2, 16 3.2 Z" fill="#23120a"/>' +
          '<path d="M11.4 18.8 C11.4 22.2, 13.4 24.8, 16.2 25.4" stroke="#d49b6a" stroke-width="2.1" stroke-linecap="round" fill="none" opacity="0.82"/>' +
          '<circle cx="12.4" cy="15.4" r="1.4" fill="#f7e7ce" opacity="0.72"/>' +
        '</svg>'
      );
    }
    if (suitId === 'latte') {
      return (
        '<svg class="' + c + '" viewBox="0 0 32 32" aria-hidden="true">' +
          '<circle cx="16" cy="16" r="13.2" fill="#d97706"/>' +
          '<circle cx="16" cy="16" r="10.8" fill="#f59e0b"/>' +
          '<path d="M16 8.2 C20.8 8.2, 23.6 11.8, 22.8 16.2 C22 20.5, 17.8 23.2, 13.6 22.4 C9.8 21.7, 8.2 18.2, 9.6 14.8 C10.8 11.8, 14.4 10.8, 17 12.6 C19.2 14.2, 18.8 17.6, 16 18.2 C14.2 18.6, 13.2 17.2, 14 15.6" stroke="#fffbf2" stroke-width="2.6" stroke-linecap="round" fill="none"/>' +
        '</svg>'
      );
    }
    return (
      '<svg class="' + c + '" viewBox="0 0 32 32" aria-hidden="true">' +
        '<path d="M4.2 21.8 C5.4 12.2, 11.4 7.2, 16 7.2 C20.6 7.2, 26.6 12.2, 27.8 21.8 C25.2 24.4, 21.6 23.8, 19.8 21.2 C18.2 22.4, 13.8 22.4, 12.2 21.2 C10.4 23.8, 6.8 24.4, 4.2 21.8 Z" fill="#d97706" stroke="#92400e" stroke-width="1.2" stroke-linejoin="round"/>' +
        '<path d="M11.4 9.6 C10.6 14.2, 11.2 18.4, 12.4 21.2 M20.6 9.6 C21.4 14.2, 20.8 18.4, 19.6 21.2" stroke="#fef3c7" stroke-width="1.9" stroke-linecap="round"/>' +
        '<path d="M13.6 11.8 C15.2 11.1, 16.8 11.1, 18.4 11.8" stroke="#fffbeb" stroke-width="1.6" stroke-linecap="round"/>' +
      '</svg>'
    );
  }

  function faceCardArtSvg(rankLabel, suitId) {
    const isLight = SUIT_MAP[suitId].color === 'light';
    const accent = isLight ? '#d97706' : '#3b1e10';
    const apron = isLight ? '#b45309' : '#2a150b';
    if (rankLabel === 'Q') {
      return (
        '<svg class="pm-sol-art-svg pm-sol-art--barista" viewBox="0 0 64 76" aria-hidden="true">' +
          '<rect x="4" y="4" width="56" height="68" rx="6" fill="rgba(217,119,6,0.09)" stroke="' + accent + '" stroke-opacity="0.22" stroke-width="1.2"/>' +
          '<circle cx="24" cy="21" r="8.2" fill="#4a2511"/>' +
          '<circle cx="24" cy="23" r="6.8" fill="#f4cba7"/>' +
          '<path d="M17.5 21 C18.5 15.8, 29.5 15.8, 30.5 21" fill="#4a2511"/>' +
          '<circle cx="21.8" cy="23.2" r="0.9" fill="#2a150b"/>' +
          '<circle cx="26.2" cy="23.2" r="0.9" fill="#2a150b"/>' +
          '<path d="M22.2 26.2 Q24 27.8 25.8 26.2" stroke="#7c3f21" stroke-width="1.1" fill="none" stroke-linecap="round"/>' +
          '<path d="M14 54 L16 33 Q24 30 32 33 L34 54 Z" fill="' + apron + '"/>' +
          '<path d="M19 33 L24 38 L29 33" fill="#fff7ed"/>' +
          '<g class="pm-sol-pour-arm">' +
            '<path d="M29 37 L41 34" stroke="#f4cba7" stroke-width="3.6" stroke-linecap="round"/>' +
            '<path d="M39 29 L48 31 L46 39 L38 37 Z" fill="#cbd5e1" stroke="#475569" stroke-width="1"/>' +
            '<path class="pm-sol-pour-stream" d="M47.5 34.5 Q50 43 48.5 52" stroke="#fff7ed" stroke-width="2.2" stroke-linecap="round" fill="none"/>' +
          '</g>' +
          '<rect x="10" y="54" width="44" height="4" rx="2" fill="#78350f" opacity="0.45"/>' +
          '<path d="M40 49 H55 L53.4 56.5 Q47.5 58 41.6 56.5 Z" fill="#fffdf8" stroke="' + accent + '" stroke-width="1.4"/>' +
          '<path d="M54.5 50.8 C57.2 50.8, 57.2 54.8, 54 54.8" fill="none" stroke="' + accent + '" stroke-width="1.4"/>' +
          '<path class="pm-sol-steam pm-sol-steam--1" d="M44 46 Q42.5 42 44.5 39" stroke="#d97706" stroke-width="1.3" stroke-linecap="round" fill="none"/>' +
          '<path class="pm-sol-steam pm-sol-steam--2" d="M49 46 Q51 42 49 38.5" stroke="#d97706" stroke-width="1.3" stroke-linecap="round" fill="none"/>' +
          '<text x="32" y="67.5" text-anchor="middle" font-size="7.4" font-weight="900" letter-spacing="0.06em" fill="' + accent + '">BARISTA</text>' +
        '</svg>'
      );
    }
    if (rankLabel === 'K') {
      return (
        '<svg class="pm-sol-art-svg pm-sol-art--baker" viewBox="0 0 64 76" aria-hidden="true">' +
          '<rect x="4" y="4" width="56" height="68" rx="6" fill="rgba(146,64,14,0.09)" stroke="' + accent + '" stroke-opacity="0.24" stroke-width="1.2"/>' +
          '<path d="M21 20 C17 17, 18 11, 23 11.5 C25 8.5, 31 8.5, 33 11.5 C38 11, 39 17, 35 20 Z" fill="#ffffff" stroke="#b45309" stroke-opacity="0.35" stroke-width="1.1"/>' +
          '<rect x="21" y="18.5" width="14" height="3.2" rx="1.2" fill="#fef3c7" stroke="#b45309" stroke-opacity="0.35" stroke-width="0.9"/>' +
          '<circle cx="28" cy="27" r="6.4" fill="#f4cba7"/>' +
          '<circle cx="25.8" cy="26.2" r="0.9" fill="#2a150b"/>' +
          '<circle cx="30.2" cy="26.2" r="0.9" fill="#2a150b"/>' +
          '<path d="M24.4 29.4 Q26.4 28 28 29.4 Q29.6 28 31.6 29.4" stroke="#5c2d16" stroke-width="1.4" stroke-linecap="round" fill="none"/>' +
          '<path d="M17 55 L19 35 Q28 32 37 35 L39 55 Z" fill="#fffdf8" stroke="' + accent + '" stroke-width="1.2"/>' +
          '<path d="M22 35 L28 40 L34 35" stroke="' + accent + '" stroke-width="1.3" fill="none"/>' +
          '<circle cx="28" cy="44" r="1.1" fill="' + accent + '"/>' +
          '<circle cx="28" cy="49" r="1.1" fill="' + accent + '"/>' +
          '<g class="pm-sol-tray-arm">' +
            '<rect x="31" y="45" width="25" height="3.6" rx="1.6" fill="#475569"/>' +
            '<path d="M33.5 45 C34.8 40, 38.2 38.6, 40.5 40.2 C42.8 38.6, 46.2 40, 47.5 45 Z" fill="#d97706" stroke="#92400e" stroke-width="0.9"/>' +
            '<path d="M44.5 45 C45.6 40.6, 48.6 39.4, 50.6 40.8 C52.4 39.4, 54.6 40.8, 55.4 45 Z" fill="#f59e0b" stroke="#92400e" stroke-width="0.9"/>' +
            '<path class="pm-sol-steam pm-sol-steam--1" d="M39 37.5 Q37.5 34 39.5 31.5" stroke="#d97706" stroke-width="1.2" stroke-linecap="round" fill="none"/>' +
            '<path class="pm-sol-steam pm-sol-steam--2" d="M50 38 Q51.5 34.5 49.5 32" stroke="#d97706" stroke-width="1.2" stroke-linecap="round" fill="none"/>' +
          '</g>' +
          '<text x="32" y="67.5" text-anchor="middle" font-size="7.4" font-weight="900" letter-spacing="0.06em" fill="' + accent + '">PAGAR</text>' +
        '</svg>'
      );
    }
    return (
      '<svg class="pm-sol-art-svg" viewBox="0 0 64 76" aria-hidden="true">' +
        '<rect x="4" y="4" width="56" height="68" rx="6" fill="rgba(120,53,15,0.07)" stroke="' + accent + '" stroke-opacity="0.2" stroke-width="1.2"/>' +
        '<circle cx="32" cy="34" r="15" fill="' + accent + '" opacity="0.14"/>' +
        '<path d="M21 31 H43 L40.5 46 Q32 49 23.5 46 Z" fill="' + accent + '"/>' +
        '<path d="M42.5 33.5 C46.8 33.5, 46.8 41.5, 41.6 41.5" fill="none" stroke="' + accent + '" stroke-width="2.4" stroke-linecap="round"/>' +
        '<path d="M27 27 Q25.5 23 28 20 M33 26.5 Q31.5 22 34 19 M38 27 Q36.5 23 39 20.5" stroke="#d97706" stroke-width="1.5" stroke-linecap="round" fill="none"/>' +
        '<text x="32" y="65.5" text-anchor="middle" font-size="7.2" font-weight="900" letter-spacing="0.06em" fill="' + accent + '">RÖSTIJA</text>' +
      '</svg>'
    );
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
        foundations: { bean: [], drop: [], latte: [], croissant: [] },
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
      foundations: { bean: [], drop: [], latte: [], croissant: [] },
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
      foundations: {
        bean: st.foundations.bean.map(cloneCard),
        drop: st.foundations.drop.map(cloneCard),
        latte: st.foundations.latte.map(cloneCard),
        croissant: st.foundations.croissant.map(cloneCard)
      },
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

  function mount(target, options) {
    const container = Core.resolveContainer(target);
    if (!container) return null;
    const opts = options || {};

    let destroyed = false;
    let modeId = opts.mode && GAME_MODES[opts.mode] ? opts.mode : (opts.drawCount === 3 ? 'draw3' : 'draw1');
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

    container.innerHTML =
      '<div class="pm-sol-root" data-sol-root>' +
        '<div class="gu-head">' +
          '<h3 class="gu-title">' + Core.escapeHtml(opts.title || 'Solitaire') + '</h3>' +
          '<span class="gu-stat"><span class="pm-sol-pill--score"><strong data-sol-score>0</strong> pt<em class="pm-sol-combo" data-sol-combo hidden>×2</em></span><span><span data-sol-moves>0</span> käiku</span><span data-sol-time>0:00</span></span>' +
        '</div>' +
        '<div class="pm-sol-stage" data-sol-stage>' +
          '<div class="pm-sol-board" data-sol-board>' +
            '<div class="pm-sol-upper">' +
              '<div class="pm-sol-stock-group">' +
                '<div class="pm-sol-slot pm-sol-slot--stock" data-sol-stock role="button" tabindex="0" aria-label="Tõmba kaart varupakist"></div>' +
                '<div class="pm-sol-slot pm-sol-slot--waste" data-sol-waste aria-label="Avatud pakk"></div>' +
              '</div>' +
              '<div class="pm-sol-foundations" data-sol-foundations></div>' +
            '</div>' +
            '<div class="pm-sol-tableau" data-sol-tableau></div>' +
          '</div>' +
          '<button type="button" class="pm-sol-autocomplete" data-sol-autocomplete hidden>✨ Lõpeta automaatselt</button>' +
          '<div class="pm-sol-fx-layer" data-sol-fx-layer aria-hidden="true"></div>' +
          '<div class="pm-sol-win" data-sol-win hidden>' +
            '<div class="pm-sol-win-cascade" data-sol-win-cascade aria-hidden="true"></div>' +
            '<div class="pm-sol-win__card">' +
              '<span class="pm-sol-win__badge">Kõik kaardid paigas</span>' +
              '<h3 class="pm-sol-win__title">Solitaire lahendatud!</h3>' +
              '<p class="pm-sol-win__meta" data-sol-win-meta></p>' +
              '<div class="pm-sol-win__actions">' +
                '<button type="button" class="pm-sol-win__primary" data-sol-continue>Jätka</button>' +
                '<button type="button" class="pm-sol-win__secondary" data-sol-play-again>Mängi uuesti</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="pm-sol-drag-layer" data-sol-drag-layer aria-hidden="true"></div>' +
        '</div>' +
        '<div class="pm-sol-bar">' +
          '<div class="pm-sol-modes" role="group" aria-label="Raskus">' +
            '<button type="button" class="pm-sol-mode-btn" data-sol-mode="quick">Kiire</button>' +
            '<button type="button" class="pm-sol-mode-btn" data-sol-mode="draw1">Tavaline</button>' +
            '<button type="button" class="pm-sol-mode-btn" data-sol-mode="draw3">Raske</button>' +
          '</div>' +
          '<div class="pm-sol-actions">' +
            '<button type="button" class="pm-sol-btn" data-sol-undo disabled title="Võta viimane käik tagasi" aria-label="Tagasi"><svg viewBox="0 0 24 24"><path d="M9 7 4.500 11.500 9 16M5 11.500h9a5 5 0 0 1 0 10h-2"/></svg><span>Tagasi</span></button>' +
            '<button type="button" class="pm-sol-btn" data-sol-hint title="Näita käiku" aria-label="Vihje"><svg viewBox="0 0 24 24"><path d="M9.500 18h5M10.500 21h3M12 3a6 6 0 0 0-3.500 10.900c.6.500 1 1.200 1 2.100h5c0-.9.4-1.600 1-2.100A6 6 0 0 0 12 3z"/></svg><span>Vihje</span></button>' +
            '<button type="button" class="pm-sol-btn pm-sol-btn--shuffle" data-sol-shuffle hidden>Sega kaardid</button>' +
            '<button type="button" class="pm-sol-btn" data-sol-new title="Jaga uued kaardid" aria-label="Uus mäng"><svg viewBox="0 0 24 24"><path d="M19.500 12a7.500 7.500 0 1 1-2.200-5.300L19.500 9M19.500 4.500V9H15"/></svg><span>Uus</span></button>' +
          '</div>' +
        '</div>' +
      '</div>';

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
      return state.foundations.bean.length +
        state.foundations.drop.length +
        state.foundations.latte.length +
        state.foundations.croissant.length;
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
      const rewardCode = score >= 1100 ? 'KOHV20' : (score >= 700 ? 'KOHV15' : 'KOHV10');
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
      const gap = Math.max(3, Math.min(8, Math.floor(w * 0.014)));
      const padX = 4;
      const availW = w - padX * 2 - gap * (cols - 1);
      const maxCardWFromW = Math.floor(availW / cols);
      const maxCardHFromH = Math.floor((h - 14) / 3.4);
      const maxCardWFromH = Math.floor(maxCardHFromH / 1.38);
      const cardW = Math.max(32, Math.min(w > 700 ? 124 : 84, maxCardWFromW, maxCardWFromH));
      const cardH = Math.round(cardW * 1.38);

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
      const rawStepDown = Math.max(4, Math.min(16, Math.round(cardH * 0.15)));
      const rawStepUp = Math.max(11, Math.min(40, Math.round(cardH * 0.34)));
      const neededH = cardH + maxDown * rawStepDown + maxUp * rawStepUp;
      const scale = neededH > availTabH ? (availTabH - cardH) / Math.max(1, neededH - cardH) : 1;
      const stepDown = Math.max(3, Math.floor(rawStepDown * scale));
      const stepUp = Math.max(9, Math.floor(rawStepUp * scale));
      const wasteFan = Math.max(8, Math.min(16, Math.round(cardW * 0.24)));

      stageEl.style.setProperty('--sol-cols', String(cols));
      stageEl.style.setProperty('--sol-gap', gap + 'px');
      stageEl.style.setProperty('--sol-card-w', cardW + 'px');
      stageEl.style.setProperty('--sol-card-h', cardH + 'px');
      stageEl.style.setProperty('--sol-step-up', stepUp + 'px');
      stageEl.style.setProperty('--sol-step-down', stepDown + 'px');
      stageEl.style.setProperty('--sol-waste-fan', wasteFan + 'px');
    }

    function cardHtml(card, extraCls, dataAttrs, styleAttr) {
      const isUp = Boolean(card.faceUp);
      let animCls = '';
      if (isUp && animCardIds.flipped.has(card.id)) animCls += ' is-just-flipped';
      if (isUp && animCardIds.landed.has(card.id)) animCls += ' is-just-landed';
      if (invalidCardId && invalidCardId === card.id) animCls += ' is-invalid';
      const cls = 'pm-sol-card ' + (isUp ? ('is-face-up is-' + card.color) : 'is-face-down') + (extraCls ? (' ' + extraCls) : '') + animCls;
      const stAttr = styleAttr ? (' style="' + styleAttr + '"') : '';
      if (!isUp) {
        return (
          '<div class="' + cls + '" ' + (dataAttrs || '') + stAttr + '>' +
            '<div class="pm-sol-card__back-pattern"><span class="pm-sol-card__back-emblem">' + suitIconSvg('bean', 'pm-sol-back-svg') + '</span></div>' +
          '</div>'
        );
      }
      const isFace = card.label === 'J' || card.label === 'Q' || card.label === 'K';
      const centerBody = isFace
        ? faceCardArtSvg(card.label, card.suit)
        : '<div class="pm-sol-card__pip">' + suitIconSvg(card.suit, 'pm-sol-pip-svg') + '</div>';
      return (
        '<div class="' + cls + '" ' + (dataAttrs || '') + stAttr + '>' +
          '<div class="pm-sol-card__corner pm-sol-card__corner--tl">' +
            '<span class="pm-sol-card__rank">' + card.label + '</span>' +
            suitIconSvg(card.suit, 'pm-sol-mini-svg') +
          '</div>' +
          '<div class="pm-sol-card__center">' + centerBody + '</div>' +
          '<div class="pm-sol-card__corner pm-sol-card__corner--br" aria-hidden="true">' +
            '<span class="pm-sol-card__rank">' + card.label + '</span>' +
            suitIconSvg(card.suit, 'pm-sol-mini-svg') +
          '</div>' +
        '</div>'
      );
    }

    function scheduleClearAnimFlags() {
      if (animClearTimer) clearTimeout(animClearTimer);
      animClearTimer = setTimeout(function () {
        animClearTimer = null;
        animCardIds.flipped.clear();
        animCardIds.landed.clear();
        animCardIds.dealAnim = false;
      }, 360);
    }

    function triggerInvalidFeedback(cardId) {
      if (invalidTimer) clearTimeout(invalidTimer);
      invalidCardId = cardId || null;
      render();
      invalidTimer = setTimeout(function () {
        invalidTimer = null;
        invalidCardId = null;
        render();
      }, 320);
    }

    function isHinted(zone, idOrCol, idx) {
      if (!hintPair) return false;
      const matchSide = function (side) {
        if (!side || side.zone !== zone) return false;
        if (zone === 'stock' || zone === 'waste') return true;
        if (zone === 'foundation') return side.suit === idOrCol;
        if (zone === 'tableau') return side.col === idOrCol && (typeof side.index !== 'number' || side.index === idx);
        return false;
      };
      return matchSide(hintPair.from) || matchSide(hintPair.to);
    }

    function canAutoComplete() {
      if (!state || state.completed) return false;
      if (state.stock.length > 0 || state.waste.length > 1) return false;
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
      const rect = stageEl.getBoundingClientRect();
      const sw = Math.max(240, rect.width || 360);
      const sh = Math.max(180, rect.height || 260);
      const cardW = parseFloat(stageEl.style.getPropertyValue('--sol-card-w')) || 52;
      const cardH = parseFloat(stageEl.style.getPropertyValue('--sol-card-h')) || 72;

      const showcase = [
        { suit: 'bean', label: 'K', color: 'dark' },
        { suit: 'latte', label: 'Q', color: 'light' },
        { suit: 'drop', label: 'K', color: 'dark' },
        { suit: 'croissant', label: 'Q', color: 'light' },
        { suit: 'bean', label: 'A', color: 'dark' },
        { suit: 'latte', label: 'A', color: 'light' },
        { suit: 'drop', label: 'A', color: 'dark' },
        { suit: 'croissant', label: 'A', color: 'light' },
        { suit: 'bean', label: 'Q', color: 'dark' },
        { suit: 'croissant', label: 'K', color: 'light' },
        { suit: 'drop', label: 'Q', color: 'dark' },
        { suit: 'latte', label: 'K', color: 'light' }
      ];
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
          p.el.style.opacity = '0.88';
          p.el.style.transform = 'translate3d(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px,0) rotate(' + p.rot.toFixed(1) + 'deg)';
        }
        winRafId = window.requestAnimationFrame(stepWin);
      }
      winRafId = window.requestAnimationFrame(stepWin);
    }

    function render() {
      if (destroyed || !state) return;
      updateLayoutMetrics();

      rootEl.querySelectorAll('[data-sol-mode]').forEach(function (btn) {
        const active = btn.getAttribute('data-sol-mode') === modeId;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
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
        // Sega ilmub alles siis, kui varupakk on korra läbi käidud või vihjet enam ei leidu.
        if (!state.stock.length) state.canRescue = true;
        shuffleBtn.hidden = !state.canRescue || !canShuf;
      }

      // Varupakk (Stock)
      const stockHintCls = isHinted('stock') ? ' is-hint' : '';
      if (state.stock.length > 0) {
        stockEl.className = 'pm-sol-slot pm-sol-slot--stock has-cards' + stockHintCls;
        stockEl.innerHTML =
          '<div class="pm-sol-card is-face-down pm-sol-card--stacked">' +
            '<div class="pm-sol-card__back-pattern">' +
              '<span class="pm-sol-card__back-emblem">' + suitIconSvg('bean', 'pm-sol-back-svg') + '</span>' +
              '<span class="pm-sol-stock-count">' + state.stock.length + '</span>' +
            '</div>' +
          '</div>';
      } else {
        stockEl.className = 'pm-sol-slot pm-sol-slot--stock is-empty' + stockHintCls;
        stockEl.innerHTML = '<span class="pm-sol-recycle" aria-hidden="true">↻</span>';
      }

      // Avatud pakk (Waste)
      if (state.waste.length > 0) {
        const visibleCount = state.drawCount === 3 ? Math.min(3, state.waste.length) : 1;
        const startIdx = state.waste.length - visibleCount;
        const fanStep = parseFloat(stageEl.style.getPropertyValue('--sol-waste-fan')) || 12;
        let wHtml = '';
        for (let wi = startIdx; wi < state.waste.length; wi += 1) {
          const card = state.waste[wi];
          const isTop = wi === state.waste.length - 1;
          const offsetX = (wi - startIdx) * fanStep;
          const isSel = isTop && Boolean(selected && selected.zone === 'waste');
          const extra = 'pm-sol-waste-card' + (isTop ? '' : ' is-waste-under') + (isSel ? ' is-selected' : '') + (isTop && isHinted('waste') ? ' is-hint' : '');
          const attrs = isTop ? ('data-sol-card="waste" data-card-id="' + card.id + '"') : 'aria-hidden="true"';
          wHtml +=
            '<div class="pm-sol-waste-item" style="transform:translate3d(' + offsetX + 'px,0,0);z-index:' + (wi - startIdx + 2) + '">' +
              cardHtml(card, extra, attrs) +
            '</div>';
        }
        wasteEl.innerHTML = wHtml;
      } else {
        wasteEl.innerHTML = '<span class="pm-sol-slot-mark" aria-hidden="true">•</span>';
      }

      // 4 aluspakki (Foundations)
      foundationsEl.innerHTML = SUITS.map(function (suit) {
        const pile = state.foundations[suit.id];
        const hintCls = isHinted('foundation', suit.id) ? ' is-hint' : '';
        if (pile.length > 0) {
          const topCard = pile[pile.length - 1];
          const isSel = Boolean(selected && selected.zone === 'foundation' && selected.suit === suit.id);
          return (
            '<div class="pm-sol-slot pm-sol-slot--foundation is-' + suit.color + hintCls + '" data-sol-foundation="' + suit.id + '" aria-label="Aluspakk ' + suit.name + '">' +
              cardHtml(topCard, isSel ? 'is-selected' : '', 'data-sol-card="foundation" data-suit="' + suit.id + '" data-card-id="' + topCard.id + '"') +
            '</div>'
          );
        }
        return (
          '<div class="pm-sol-slot pm-sol-slot--foundation is-empty is-' + suit.color + hintCls + '" data-sol-foundation="' + suit.id + '" aria-label="Tühi aluspakk ' + suit.name + '">' +
            '<span class="pm-sol-fnd-ghost">' + suitIconSvg(suit.id, 'pm-sol-fnd-svg') + '<small>A</small></span>' +
          '</div>'
        );
      }).join('');

      // Veerud (Tableau)
      const stepDown = parseFloat(stageEl.style.getPropertyValue('--sol-step-down')) || 6;
      const stepUp = parseFloat(stageEl.style.getPropertyValue('--sol-step-up')) || 16;
      let dealOrder = 0;
      tableauEl.innerHTML = state.tableau.map(function (col, colIdx) {
        const colHintEmpty = col.length === 0 && isHinted('tableau', colIdx, 0) ? ' is-hint' : '';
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
          const isH = isHinted('tableau', colIdx, idx);
          const dealCls = animCardIds.dealAnim ? ' is-dealing' : '';
          const dealStyle = animCardIds.dealAnim ? ('--deal-delay:' + (dealOrder * 18) + 'ms') : '';
          dealOrder += 1;
          const extra = 'pm-sol-card--in-col' + (isSel ? ' is-selected' : '') + (isH ? ' is-hint' : '') + dealCls;
          return (
            '<div class="pm-sol-col-item" style="transform:translate3d(0,' + topOffset + 'px,0);z-index:' + (idx + 2) + '">' +
              cardHtml(card, extra, 'data-sol-card="tableau" data-col="' + colIdx + '" data-idx="' + idx + '" data-card-id="' + card.id + '"', dealStyle) +
            '</div>'
          );
        }).join('');
        return '<div class="pm-sol-col" data-sol-col="' + colIdx + '">' + cardsHtml + '</div>';
      }).join('');

      if (autoBtn) {
        autoBtn.hidden = !canAutoComplete();
      }

      if (winEl) {
        if (state.completed) {
          const payload = buildResultPayload();
          if (winMetaEl) {
            winMetaEl.innerHTML =
              'Skoor <strong>' + payload.score + ' pt</strong> • <strong>' + payload.moves + ' käiku</strong> • ' +
              'aeg <strong>' + formatClock(payload.elapsedSec) + '</strong> • kood <strong>' + Core.escapeHtml(payload.rewardCode) + '</strong>';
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
      if (!state || state.completed) return null;
      if (state.waste.length > 0) {
        const wc = state.waste[state.waste.length - 1];
        if (canMoveToFoundation(wc, state.foundations[wc.suit], wc.suit)) {
          return { from: { zone: 'waste' }, to: { zone: 'foundation', suit: wc.suit } };
        }
      }
      for (let col = 0; col < state.spec.cols; col += 1) {
        const pile = state.tableau[col];
        if (!pile.length) continue;
        const c = pile[pile.length - 1];
        if (canMoveToFoundation(c, state.foundations[c.suit], c.suit)) {
          return { from: { zone: 'tableau', col: col, index: pile.length - 1 }, to: { zone: 'foundation', suit: c.suit } };
        }
      }
      for (let col = 0; col < state.spec.cols; col += 1) {
        const pile = state.tableau[col];
        for (let i = 0; i < pile.length; i += 1) {
          if (!pile[i].faceUp) continue;
          const slice = pile.slice(i);
          if (!isValidTableauSequence(slice)) continue;
          const revealsHidden = i > 0 && !pile[i - 1].faceUp;
          for (let dstCol = 0; dstCol < state.spec.cols; dstCol += 1) {
            if (dstCol === col) continue;
            const target = state.tableau[dstCol];
            if (i === 0 && target.length === 0) continue;
            if (!revealsHidden && i > 0 && target.length === 0) continue;
            if (canMoveToTableau(slice, target, state.spec.topRank)) {
              return {
                from: { zone: 'tableau', col: col, index: i },
                to: { zone: 'tableau', col: dstCol, index: Math.max(0, target.length - 1) }
              };
            }
          }
        }
      }
      if (state.waste.length > 0) {
        const wc = state.waste[state.waste.length - 1];
        for (let dstCol = 0; dstCol < state.spec.cols; dstCol += 1) {
          const target = state.tableau[dstCol];
          if (canMoveToTableau([wc], target, state.spec.topRank)) {
            return {
              from: { zone: 'waste' },
              to: { zone: 'tableau', col: dstCol, index: Math.max(0, target.length - 1) }
            };
          }
        }
      }
      if (state.stock.length > 0 || state.waste.length > 0) {
        return { from: { zone: 'stock' }, to: { zone: 'stock' } };
      }
      return null;
    }

    function showHint() {
      if (isBusy || !state || state.completed) return;
      if (hintTimer) { clearTimeout(hintTimer); hintTimer = null; }
      hintPair = findHint();
      if (!hintPair) state.canRescue = true;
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
      let moved = false;
      if (state.waste.length > 0) {
        const wc = state.waste[state.waste.length - 1];
        if (canMoveToFoundation(wc, state.foundations[wc.suit], wc.suit)) {
          moved = executeMove({ zone: 'waste' }, { zone: 'foundation', suit: wc.suit });
        }
      }
      if (!moved) {
        for (let col = 0; col < state.spec.cols; col += 1) {
          const pile = state.tableau[col];
          if (!pile.length) continue;
          const c = pile[pile.length - 1];
          if (canMoveToFoundation(c, state.foundations[c.suit], c.suit)) {
            moved = executeMove({ zone: 'tableau', col: col, index: pile.length - 1 }, { zone: 'foundation', suit: c.suit });
            break;
          }
        }
      }
      if (moved && !state.completed) {
        autoTimer = setTimeout(runAutoCompleteStep, 75);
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
      const dealt = dealKlondike(modeId);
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
      animCardIds.dealAnim = !Core.prefersReducedMotion();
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
          return '<div class="pm-sol-col-item" style="transform:translate3d(0,' + (i * stepUp) + 'px,0);z-index:' + (i + 1) + '">' + cardHtml(c, 'is-dragging') + '</div>';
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
      if (ev.target.closest('[data-sol-undo]')) { undoMove(); return; }
      if (ev.target.closest('[data-sol-hint]')) { showHint(); return; }
      if (ev.target.closest('[data-sol-shuffle]')) { useShuffleLifeline(); return; }
      if (ev.target.closest('[data-sol-new]') || ev.target.closest('[data-sol-play-again]')) { startNewGame(modeId); return; }
      if (ev.target.closest('[data-sol-autocomplete]')) {
        if (!autoTimer) runAutoCompleteStep();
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
          render();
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
    MODES: GAME_MODES
  };
  AdModules.SolitaireGame = AdModules.Solitaire;
})(window);
