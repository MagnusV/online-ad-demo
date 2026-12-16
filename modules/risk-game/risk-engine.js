/**
 * AdModules.RiskEngine: mängu "Võta või riski" puhas loogika (ei puutu DOM-i).
 * Pakis on `up` kaarti "edasi" ja `down` kaarti "tagasi". Mängija seisab auhinnatrepi alumisel astmel.
 * Kaart "edasi" viib ühe astme võrra üles. Kaart "tagasi" lõpetab mängu ja jätab alumise auhinna.
 * Ülemisel astmel lõpeb mäng ise. Võtta võib alati.
 * Liides: createGame(opts), odds, take, draw, finalOutcome, DEFAULT_DECK.
 */
(function (root) {
  'use strict';

  const AdModules = (root.AdModules = root.AdModules || {});
  const DEFAULT_DECK = Object.freeze({ up: 5, down: 4 });

  function shuffle(list, rng) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  // opts: { tiers (astmete arv, vähemalt 2), up, down, rng }
  function createGame(opts) {
    const o = opts || {};
    const rng = typeof o.rng === 'function' ? o.rng : Math.random;
    const up = Math.max(1, Math.floor(Number(o.up) || DEFAULT_DECK.up));
    const down = Math.max(1, Math.floor(Number(o.down) || DEFAULT_DECK.down));
    const tiers = Math.max(2, Math.floor(Number(o.tiers) || 4));
    const cards = shuffle(Array.from({ length: up }, function () { return 'up'; }).concat(Array.from({ length: down }, function () { return 'down'; })), rng);
    return {
      tiers: tiers,
      cards: cards,              // kaartide järjekord laual, mängija ei näe seda
      shown: cards.map(function () { return false; }),
      tier: 0,
      draws: 0,
      over: false,
      how: '',                   // 'take' | 'fall' | 'top'
      fell: false
    };
  }

  function left(g, kind) {
    let n = 0;
    for (let i = 0; i < g.cards.length; i += 1) if (!g.shown[i] && g.cards[i] === kind) n += 1;
    return n;
  }

  // Järgmise kaardi tõenäosus olla "edasi" (0..1), 0 kui võtta pole midagi
  function odds(g) {
    const u = left(g, 'up'), d = left(g, 'down');
    return u + d ? u / (u + d) : 0;
  }

  function counts(g) { return { up: left(g, 'up'), down: left(g, 'down') }; }

  function take(g) {
    if (g.over) return g;
    g.over = true;
    g.how = 'take';
    return g;
  }

  // Keera kaart numbriga i. Tagastab 'up', 'down' või '' (kui kaart on juba lahti või mäng läbi).
  function draw(g, i) {
    if (g.over || i < 0 || i >= g.cards.length || g.shown[i]) return '';
    g.shown[i] = true;
    g.draws += 1;
    const kind = g.cards[i];
    if (kind === 'up') {
      g.tier += 1;
      if (g.tier >= g.tiers - 1) { g.over = true; g.how = 'top'; }
      else if (left(g, 'up') === 0) { g.over = true; g.how = 'take'; }   // edasi kaarte enam pole
    } else {
      g.tier = 0;
      g.fell = true;
      g.over = true;
      g.how = 'fall';
    }
    return kind;
  }

  function finalOutcome(g) {
    return { tier: g.tier, how: g.how, draws: g.draws, fell: g.fell, top: g.tier === g.tiers - 1 };
  }

  AdModules.RiskEngine = Object.freeze({
    DEFAULT_DECK: DEFAULT_DECK,
    createGame: createGame,
    odds: odds,
    counts: counts,
    take: take,
    draw: draw,
    finalOutcome: finalOutcome
  });
})(typeof window !== 'undefined' ? window : globalThis);
