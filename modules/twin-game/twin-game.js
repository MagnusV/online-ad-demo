/**
 * AdModules.TwinGame — iseseisev "Kaksikmärk" (Match or Mismatch) rütmi- ja võrdlusmäng.
 *
 * Omadused:
 * - Kiire võrdlus: "Samad" (← / A) vs "Erinevad" (→ / D)
 * - Täpne performance.now() ajadelta reaktsiooniaja ja 60 fps taimeri jaoks
 * - Seeriakordaja (x1–x4), kiirusboonus ja ajaboonus (+0.6 s kiire seeria puhul)
 * - Kõrgematel tasemetel "near-miss" paarid (sama värv ja põhikuju, peen erinevus detailis)
 * - Ühtne liides: mount(container, options), start(), reset(), destroy(), getState()
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core || {
    escapeHtml: function (v) {
      return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    },
    clamp: function (v, min, max) { return Math.max(min, Math.min(max, v)); },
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
    prefersReducedMotion: function () {
      return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }
  };

  const GLAZES = Object.freeze([
    { id: 'strawberry', main: '#fb7185', mid: '#f43f5e', light: '#fce7f3', dark: '#9f1239', altDrizzle: '#fff1f2', label: 'Maasikaroosa' },
    { id: 'chocolate', main: '#78350f', mid: '#5c280b', light: '#d99a5b', dark: '#2d1205', altDrizzle: '#fef3c7', label: 'Šokolaad' },
    { id: 'vanilla', main: '#fff8e1', mid: '#fde68a', light: '#ffffff', dark: '#c29555', altDrizzle: '#f43f5e', label: 'Vanillikreem' },
    { id: 'pistachio', main: '#4ade80', mid: '#22c55e', light: '#dcfce7', dark: '#166534', altDrizzle: '#ffffff', label: 'Pistaatsia' },
    { id: 'caramel', main: '#f59e0b', mid: '#d97706', light: '#fef3c7', dark: '#92400e', altDrizzle: '#fffbeb', label: 'Soolakaramell' },
    { id: 'berry', main: '#c084fc', mid: '#9333ea', light: '#f3e8ff', dark: '#581c87', altDrizzle: '#fbcfe8', label: 'Marjane' }
  ]);

  const TOPPINGS = Object.freeze(['rainbow', 'drizzle', 'pearls', 'choco', 'stars']);
  const GARNISHES = Object.freeze(['none', 'cherry', 'leaf', 'heart']);
  let donutSvgUid = 0;

  function buildDonutSvg(spec) {
    donutSvgUid += 1;
    const uid = 'dn' + donutSvgUid;
    const glaze = GLAZES[(spec.glazeIdx || 0) % GLAZES.length];
    const topping = spec.topping || 'rainbow';
    const isCocoa = spec.dough === 'cocoa';
    const dough = isCocoa
      ? { hi: '#8c5530', base: '#5e3318', deep: '#3b1d0c', rim: '#291206', band: '#a16b45' }
      : { hi: '#f6cb8e', base: '#e29e52', deep: '#b86c25', rim: '#8f4f15', band: '#fde2b8' };
    const hole = spec.hole === 'filled' ? 'filled' : 'ring';
    const garnish = spec.garnish || 'none';
    const alt = Boolean(spec.altTopping);

    const defs =
      '<defs>' +
        '<radialGradient id="' + uid + '-d" cx="38%" cy="32%" r="68%">' +
          '<stop offset="0%" stop-color="' + dough.hi + '"/>' +
          '<stop offset="58%" stop-color="' + dough.base + '"/>' +
          '<stop offset="100%" stop-color="' + dough.deep + '"/>' +
        '</radialGradient>' +
        '<radialGradient id="' + uid + '-g" cx="34%" cy="28%" r="72%">' +
          '<stop offset="0%" stop-color="' + glaze.light + '" stop-opacity="0.95"/>' +
          '<stop offset="28%" stop-color="' + glaze.main + '"/>' +
          '<stop offset="82%" stop-color="' + glaze.mid + '"/>' +
          '<stop offset="100%" stop-color="' + glaze.dark + '"/>' +
        '</radialGradient>' +
      '</defs>';

    // Kihiline kuldpruun/kakao sõõrikutainas (kohev rõngas + pehme vari taldrikul)
    const baseRing =
      '<ellipse cx="60" cy="67" rx="45" ry="42" fill="rgba(69, 26, 3, 0.18)"/>' +
      '<circle cx="60" cy="60" r="45" fill="url(#' + uid + '-d)" stroke="' + dough.rim + '" stroke-width="2.4"/>' +
      '<circle cx="60" cy="60" r="41" fill="none" stroke="' + dough.band + '" stroke-width="2.4" opacity="0.55"/>' +
      '<path d="M22 52 A39 39 0 0 1 95 46" stroke="' + dough.hi + '" stroke-width="3.6" stroke-linecap="round" opacity="0.62"/>';

    // Paks, lainetav ja läikiv glasuurikate koos pehme valgusläikega
    const glazeShape =
      '<path d="M60 18 C72 18 83 22 91 30 C98 37 103 47 101 58 C100 66 95 70 93 77 C90 85 83 94 74 97 C67 99 62 94 55 97 C46 99 35 95 28 87 C21 79 18 68 19 56 C20 44 26 33 34 26 C42 20 50 18 60 18 Z" ' +
        'fill="url(#' + uid + '-g)" stroke="' + glaze.dark + '" stroke-width="2"/>' +
      '<path d="M33 41 C40 28 55 23 72 26" stroke="#ffffff" stroke-width="6" stroke-linecap="round" opacity="0.52"/>' +
      '<path d="M28 55 C28 51 29 48 31 45" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.46"/>' +
      '<circle cx="81" cy="31" r="3" fill="#ffffff" opacity="0.72"/>';

    // Keskosa: sügav sõõrikuauk taldriku tooniga või kreemitäidisega spiraal
    let centerPart = '';
    if (hole === 'filled') {
      centerPart =
        '<circle cx="60" cy="60" r="16.5" fill="#fffdf7" stroke="' + glaze.dark + '" stroke-width="2"/>' +
        '<path d="M60 49 C67 49 69.5 57.5 64.5 63 C59.5 68 51 64.5 53.5 57.5 C55.5 53 60.5 53.5 61.2 58" stroke="#f59e0b" stroke-width="3" stroke-linecap="round" fill="none"/>' +
        '<circle cx="56" cy="54" r="2.2" fill="#ffffff" opacity="0.9"/>';
    } else {
      centerPart =
        '<circle cx="60" cy="60" r="15.5" fill="#f7ebd8" stroke="' + dough.rim + '" stroke-width="2.6"/>' +
        '<path d="M47 56 A13.5 13.5 0 0 1 73 56" stroke="rgba(69, 26, 3, 0.24)" stroke-width="3.2" stroke-linecap="round" fill="none"/>';
    }

    // Selged ja detailsemad puisted / glasuuritriibud
    let topHtml = '';
    if (topping === 'rainbow') {
      const cols = alt
        ? ['#0f172a', '#ffffff', '#0f172a', '#ffffff', '#0f172a', '#ffffff', '#0f172a', '#ffffff', '#0f172a']
        : ['#facc15', '#38bdf8', '#ffffff', '#f43f5e', '#4ade80', '#c084fc', '#fb923c', '#ffffff', '#facc15'];
      const pts = [
        [41, 33, -28], [61, 28, 18], [80, 36, 42], [89, 55, -15],
        [83, 79, 30], [61, 89, -12], [38, 82, 48], [29, 59, -38], [48, 86, 22]
      ];
      topHtml = pts.map(function (p, i) {
        return '<rect x="' + (p[0] - 5.4) + '" y="' + (p[1] - 2.2) + '" width="10.8" height="4.4" rx="2.2" fill="' + cols[i % cols.length] + '" stroke="rgba(0,0,0,0.16)" stroke-width="0.6" transform="rotate(' + p[2] + ' ' + p[0] + ' ' + p[1] + ')"/>';
      }).join('');
    } else if (topping === 'drizzle') {
      const dCol = alt ? '#1e1b4b' : glaze.altDrizzle;
      topHtml =
        '<path d="M27 47 Q37 37 47 47 T68 45 T91 49" stroke="rgba(0,0,0,0.16)" stroke-width="4.8" stroke-linecap="round" fill="none" transform="translate(0 1.8)"/>' +
        '<path d="M27 47 Q37 37 47 47 T68 45 T91 49" stroke="' + dCol + '" stroke-width="4.2" stroke-linecap="round" fill="none"/>' +
        '<path d="M24 67 Q36 57 46 68 T70 68 T93 65" stroke="rgba(0,0,0,0.16)" stroke-width="4.8" stroke-linecap="round" fill="none" transform="translate(0 1.8)"/>' +
        '<path d="M24 67 Q36 57 46 68 T70 68 T93 65" stroke="' + dCol + '" stroke-width="4.2" stroke-linecap="round" fill="none"/>' +
        '<path d="M35 84 Q48 77 60 85 T85 81" stroke="' + dCol + '" stroke-width="3.8" stroke-linecap="round" fill="none"/>';
    } else if (topping === 'pearls') {
      const pCol = alt ? '#f43f5e' : '#ffffff';
      const pStroke = alt ? '#881337' : '#cbd5e1';
      const pts = [[43, 31], [65, 27], [84, 38], [91, 61], [80, 82], [59, 90], [36, 80], [28, 56]];
      topHtml = pts.map(function (p) {
        return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4.4" fill="' + pCol + '" stroke="' + pStroke + '" stroke-width="1.1"/><circle cx="' + (p[0] - 1.3) + '" cy="' + (p[1] - 1.3) + '" r="1.4" fill="#ffffff" opacity="0.85"/>';
      }).join('');
    } else if (topping === 'choco') {
      const cCol = alt ? '#fef3c7' : '#3b1f0d';
      const pts = [[42, 33, 14], [67, 29, -22], [87, 47, 35], [82, 78, -14], [56, 89, 20], [32, 71, -30], [31, 48, 10]];
      topHtml = pts.map(function (p) {
        return '<rect x="' + (p[0] - 4.6) + '" y="' + (p[1] - 3.8) + '" width="9.2" height="7.6" rx="2" fill="' + cCol + '" stroke="rgba(0,0,0,0.22)" stroke-width="0.7" transform="rotate(' + p[2] + ' ' + p[0] + ' ' + p[1] + ')"/>';
      }).join('');
    } else if (topping === 'stars') {
      const sCol = alt ? '#38bdf8' : '#fef08a';
      const sStroke = alt ? '#0369a1' : '#b45309';
      const pts = [[44, 31], [79, 34], [90, 65], [65, 89], [33, 75], [31, 47]];
      topHtml = pts.map(function (p) {
        return '<path d="M' + p[0] + ' ' + (p[1] - 5.8) + ' L' + (p[0] + 2) + ' ' + (p[1] - 1.8) + ' L' + (p[0] + 6.2) + ' ' + (p[1] - 1.3) + ' L' + (p[0] + 2.8) + ' ' + (p[1] + 1.8) + ' L' + (p[0] + 3.8) + ' ' + (p[1] + 6) + ' L' + p[0] + ' ' + (p[1] + 3.6) + ' L' + (p[0] - 3.8) + ' ' + (p[1] + 6) + ' L' + (p[0] - 2.8) + ' ' + (p[1] + 1.8) + ' L' + (p[0] - 6.2) + ' ' + (p[1] - 1.3) + ' L' + (p[0] - 2) + ' ' + (p[1] - 1.8) + ' Z" fill="' + sCol + '" stroke="' + sStroke + '" stroke-width="1"/>';
      }).join('');
    }

    // Lisand paremal ülanurgas (läikiv kirss, värske mündileht või suhkrusüda — near-miss detail!)
    let garnishHtml = '';
    if (garnish === 'cherry') {
      garnishHtml =
        '<path d="M86 24 C89 15 96 13 102 15" stroke="#16a34a" stroke-width="2.8" stroke-linecap="round" fill="none"/>' +
        '<circle cx="85" cy="29" r="9" fill="#dc2626" stroke="#7f1d1d" stroke-width="1.8"/>' +
        '<circle cx="82" cy="25.8" r="2.6" fill="#fecaca"/>';
    } else if (garnish === 'leaf') {
      garnishHtml =
        '<path d="M79 33 C80 20 93 14 104 20 C101 31 90 36 79 33 Z" fill="#22c55e" stroke="#14532d" stroke-width="1.8"/>' +
        '<path d="M82 31 L97 22" stroke="#bbf7d0" stroke-width="1.8" stroke-linecap="round"/>';
    } else if (garnish === 'heart') {
      garnishHtml =
        '<path d="M87 35 C87 35 77 28.5 77 22.8 C77 19.2 79.8 17 82.8 17 C84.9 17 86.3 18.2 87 19.8 C87.7 18.2 89.1 17 91.2 17 C94.2 17 97 19.2 97 22.8 C97 28.5 87 35 87 35 Z" fill="#ec4899" stroke="#831843" stroke-width="1.6"/>' +
        '<circle cx="83" cy="21.5" r="1.8" fill="#fbcfe8"/>';
    }

    return (
      '<svg class="ad-twin__svg" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        defs + baseRing + glazeShape + topHtml + centerPart + garnishHtml +
      '</svg>'
    );
  }

  function randomInt(max) {
    return Math.floor(Math.random() * max);
  }

  function pickDifferent(current, total) {
    if (total <= 1) return 0;
    const offset = 1 + randomInt(total - 1);
    return (current + offset) % total;
  }

  function getLevelForCorrect(correctCount) {
    if (correctCount >= 8) return 3;
    if (correctCount >= 4) return 2;
    return 1;
  }

  function getMultiplierForStreak(streak) {
    if (streak >= 10) return 4;
    if (streak >= 6) return 3;
    if (streak >= 3) return 2;
    return 1;
  }

  function getTierForScore(score) {
    if (score >= 2800) return { title: 'Sõõrikumeister', code: 'DONUT25' };
    if (score >= 1600) return { title: 'Terav glasuuri-pilk', code: 'DONUT15' };
    if (score >= 800) return { title: 'Kiire võrdleja', code: 'DONUT10' };
    return { title: 'Magus algus!', code: 'DONUT5' };
  }

  function generatePair(level, forceMatch) {
    const isMatch = typeof forceMatch === 'boolean' ? forceMatch : (Math.random() < 0.5);
    const glazeIdx = randomInt(GLAZES.length);
    const toppingIdx = randomInt(TOPPINGS.length);
    const garnishIdx = level >= 2 && Math.random() < 0.45 ? (1 + randomInt(GARNISHES.length - 1)) : 0;

    const base = {
      glazeIdx: glazeIdx,
      topping: TOPPINGS[toppingIdx],
      dough: (level >= 2 && Math.random() < 0.35) ? 'cocoa' : 'golden',
      hole: (level >= 2 && Math.random() < 0.3) ? 'filled' : 'ring',
      garnish: GARNISHES[garnishIdx],
      altTopping: false
    };

    if (isMatch) {
      return {
        left: Object.assign({}, base),
        right: Object.assign({}, base),
        isMatch: true,
        isNearMiss: false,
        level: level
      };
    }

    const right = Object.assign({}, base);
    let isNearMiss = false;

    if (level === 1) {
      // Tase 1: selgelt erinev glasuuri toon ja tihti ka erinev puiste
      right.glazeIdx = pickDifferent(glazeIdx, GLAZES.length);
      if (Math.random() < 0.7) {
        right.topping = TOPPINGS[pickDifferent(toppingIdx, TOPPINGS.length)];
      }
    } else if (level === 2) {
      // Tase 2: sama glasuur, aga teine puiste või lisand (near-miss)
      if (Math.random() < 0.55) {
        right.topping = TOPPINGS[pickDifferent(toppingIdx, TOPPINGS.length)];
        isNearMiss = true;
      } else {
        right.garnish = GARNISHES[pickDifferent(garnishIdx, GARNISHES.length)];
        isNearMiss = true;
      }
    } else {
      // Tase 3+: kõrgema tempo "near-miss" paarid — sama glasuur ja sama puiste, peen detailierinevus
      isNearMiss = true;
      const trick = randomInt(4);
      if (trick === 0) {
        right.garnish = GARNISHES[pickDifferent(garnishIdx, GARNISHES.length)];
      } else if (trick === 1) {
        right.hole = base.hole === 'ring' ? 'filled' : 'ring';
      } else if (trick === 2) {
        right.altTopping = !base.altTopping;
      } else {
        right.dough = base.dough === 'golden' ? 'cocoa' : 'golden';
      }
    }

    return {
      left: base,
      right: right,
      isMatch: false,
      isNearMiss: isNearMiss,
      level: level
    };
  }

  function mount(target, options) {
    const container = Core.resolveContainer(target);
    if (!container) return null;

    const opts = options || {};
    const durationSec = Core.clamp(Number(opts.durationSec) || 20, 8, 60);
    const durationMs = durationSec * 1000;

    const rootEl = document.createElement('div');
    rootEl.className = 'ad-twin-root';

    let phase = 'ready'; // 'ready' | 'playing' | 'summary'
    let score = 0;
    let streak = 0;
    let bestStreak = 0;
    let correct = 0;
    let wrong = 0;
    let nearMissSolved = 0;
    let totalReactionMs = 0;
    let lastReactionMs = null;
    let timeBonusCount = 0;
    let remainingMs = durationMs;
    let endTimestamp = 0;
    let pairStartTs = 0;
    let currentPair = generatePair(1, true);
    let rafId = null;
    let feedbackTimer = null;
    let destroyed = false;

    function stopTimers() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (feedbackTimer) {
        clearTimeout(feedbackTimer);
        feedbackTimer = null;
      }
    }

    function getSummaryResult() {
      const total = correct + wrong;
      const accuracyPct = total > 0 ? Math.round((correct / total) * 100) : 0;
      const avgReactionMs = correct > 0 ? Math.round(totalReactionMs / correct) : 0;
      const tier = getTierForScore(score);
      return {
        score: score,
        correct: correct,
        wrong: wrong,
        totalPairs: total,
        accuracyPct: accuracyPct,
        bestStreak: bestStreak,
        avgReactionMs: avgReactionMs,
        nearMissSolved: nearMissSolved,
        timeBonusCount: timeBonusCount,
        tierTitle: tier.title,
        rewardCode: tier.code
      };
    }

    function emitState() {
      Core.emit(container, 'statechange', {
        module: 'twin-game',
        phase: phase,
        score: score,
        streak: streak,
        level: getLevelForCorrect(correct),
        remainingMs: Math.max(0, Math.round(remainingMs))
      }, opts.onStateChange);
    }

    function spawnSprinkleBurst(deckEl) {
      if (!deckEl || (Core.prefersReducedMotion && Core.prefersReducedMotion())) return;
      const colors = ['#fb7185', '#facc15', '#4ade80', '#fffbeb', '#f472b6', '#38bdf8'];
      const burst = document.createElement('span');
      burst.className = 'ad-twin__sprinkle-burst';
      burst.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < 8; i += 1) {
        const angle = (Math.PI * 2 * i) / 8 + (Math.random() - 0.5) * 0.35;
        const dist = 34 + Math.random() * 26;
        const dx = Math.round(Math.cos(angle) * dist);
        const dy = Math.round(Math.sin(angle) * dist);
        const rot = Math.round(Math.random() * 180);
        const dot = document.createElement('span');
        dot.className = 'ad-twin__sprinkle';
        dot.style.cssText =
          '--dx:' + dx + 'px;--dy:' + dy + 'px;--rot:' + rot + 'deg;background:' + colors[i % colors.length] + ';';
        burst.appendChild(dot);
      }
      deckEl.appendChild(burst);
      burst.addEventListener('animationend', function () {
        if (burst.parentNode) burst.parentNode.removeChild(burst);
      }, { once: true });
    }

    function flashFeedback(isOk, text) {
      const deckEl = rootEl.querySelector('[data-tw-deck]');
      const fbEl = rootEl.querySelector('[data-tw-fb]');
      if (deckEl) {
        deckEl.classList.remove('is-hit', 'is-miss');
        void deckEl.offsetWidth;
        deckEl.classList.add(isOk ? 'is-hit' : 'is-miss');
        if (isOk) spawnSprinkleBurst(deckEl);
      }
      if (fbEl) {
        fbEl.textContent = text;
        fbEl.className = 'ad-twin__fb ' + (isOk ? 'is-hit' : 'is-miss');
      }
      if (feedbackTimer) clearTimeout(feedbackTimer);
      feedbackTimer = setTimeout(function () {
        feedbackTimer = null;
        if (deckEl) deckEl.classList.remove('is-hit', 'is-miss');
      }, 280);
    }

    function setNumText(el, val, fast) {
      if (!el) return;
      if (typeof Core.setRollText === 'function') {
        Core.setRollText(el, val, { fast: Boolean(fast) });
      } else {
        el.textContent = String(val);
      }
    }

    function updateHudDom() {
      const scoreEl = rootEl.querySelector('[data-tw-score]');
      const streakEl = rootEl.querySelector('[data-tw-streak]');
      const levelEl = rootEl.querySelector('[data-tw-level]');
      const timeEl = rootEl.querySelector('[data-tw-time]');
      const barEl = rootEl.querySelector('[data-tw-bar]');
      const reactEl = rootEl.querySelector('[data-tw-react]');

      const level = getLevelForCorrect(correct);
      const mult = getMultiplierForStreak(streak);
      const sec = Math.max(0, remainingMs / 1000);
      const ratio = Core.clamp(remainingMs / durationMs, 0, 1);

      setNumText(scoreEl, score + ' pt', true);
      if (streakEl) {
        setNumText(streakEl, 'Seeria ' + streak + ' (×' + mult + ')', true);
        streakEl.classList.toggle('is-hot', streak >= 3);
      }
      if (levelEl) {
        levelEl.textContent = level >= 3 ? 'Tase 3 • Väga sarnased' : ('Tase ' + level);
        levelEl.classList.toggle('is-nearmiss', level >= 3);
      }
      if (timeEl) {
        timeEl.textContent = sec.toFixed(1) + ' s';
        timeEl.classList.toggle('is-low', sec <= 5);
      }
      if (barEl) {
        barEl.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
        barEl.classList.toggle('is-low', sec <= 5);
      }
      if (reactEl && lastReactionMs !== null) {
        reactEl.textContent = lastReactionMs + ' ms';
      }
    }

    function paintCurrentPair() {
      const leftSlot = rootEl.querySelector('[data-tw-left]');
      const rightSlot = rootEl.querySelector('[data-tw-right]');
      const badgeEl = rootEl.querySelector('[data-tw-pair-tag]');
      if (leftSlot) leftSlot.innerHTML = buildDonutSvg(currentPair.left);
      if (rightSlot) rightSlot.innerHTML = buildDonutSvg(currentPair.right);
      if (badgeEl) {
        badgeEl.textContent = currentPair.level >= 3 ? '⚡ Väga sarnased' : ('Tase ' + currentPair.level);
        badgeEl.classList.toggle('is-nearmiss', currentPair.level >= 3);
      }
    }

    function finishGame() {
      stopTimers();
      phase = 'summary';
      remainingMs = 0;
      if (Core.Sound) Core.Sound.play('win');
      render();
      const result = getSummaryResult();
      Core.emit(container, 'complete', { module: 'twin-game', result: result }, opts.onComplete);
      emitState();
    }

    function handleAnswer(userSaysMatch) {
      if (phase !== 'playing' || destroyed) return;
      const now = performance.now();
      const reactionMs = Math.max(80, Math.round(now - pairStartTs));
      lastReactionMs = reactionMs;

      const isCorrect = Boolean(userSaysMatch) === currentPair.isMatch;
      let delta = 0;

      if (isCorrect) {
        correct += 1;
        streak += 1;
        if (streak > bestStreak) bestStreak = streak;
        totalReactionMs += reactionMs;
        if (currentPair.isNearMiss) nearMissSolved += 1;

        const mult = getMultiplierForStreak(streak);
        const speedBonus = reactionMs < 650 ? 80 : (reactionMs < 1100 ? 45 : (reactionMs < 1600 ? 20 : 0));
        const nearMissBonus = currentPair.isNearMiss ? 50 : 0;
        delta = (100 * mult) + speedBonus + nearMissBonus;
        score += delta;

        let timeMsg = '';
        if (streak >= 3 && reactionMs < 950) {
          const bonusMs = 600;
          endTimestamp = Math.min(now + durationMs, endTimestamp + bonusMs);
          remainingMs = Math.max(0, endTimestamp - now);
          timeBonusCount += 1;
          timeMsg = ' • +0.6 s';
        }

        if (Core.Sound) Core.Sound.play('match', streak);
        const tag = currentPair.isNearMiss ? '⚡ Terav silm! ' : '';
        flashFeedback(true, tag + '+' + delta + ' pt (' + reactionMs + ' ms)' + timeMsg);
      } else {
        wrong += 1;
        streak = 0;
        delta = -Math.min(score, 40);
        score = Math.max(0, score - 40);
        if (Core.Sound) Core.Sound.play('miss');
        flashFeedback(false, currentPair.isMatch ? 'Olid samad sõõrikud! (' + delta + ' pt)' : 'Olid erinevad sõõrikud! (' + delta + ' pt)');
      }

      Core.emit(container, 'scorechange', {
        module: 'twin-game',
        score: score,
        delta: delta,
        streak: streak,
        multiplier: getMultiplierForStreak(streak),
        reactionMs: reactionMs,
        correct: isCorrect
      }, opts.onScoreChange);

      const nextLevel = getLevelForCorrect(correct);
      currentPair = generatePair(nextLevel);
      pairStartTs = performance.now();
      paintCurrentPair();
      updateHudDom();
    }

    function start() {
      if (destroyed) return;
      stopTimers();
      phase = 'playing';
      score = 0;
      streak = 0;
      bestStreak = 0;
      correct = 0;
      wrong = 0;
      nearMissSolved = 0;
      totalReactionMs = 0;
      lastReactionMs = null;
      timeBonusCount = 0;
      remainingMs = durationMs;
      currentPair = generatePair(1);

      const now = performance.now();
      endTimestamp = now + durationMs;
      pairStartTs = now;

      render();
      Core.emit(container, 'start', { module: 'twin-game', durationSec: durationSec }, opts.onStart);
      emitState();

      function tick(ts) {
        if (destroyed || phase !== 'playing') {
          rafId = null;
          return;
        }
        remainingMs = Math.max(0, endTimestamp - ts);
        updateHudDom();
        if (remainingMs <= 0) {
          finishGame();
          return;
        }
        rafId = requestAnimationFrame(tick);
      }

      rafId = requestAnimationFrame(tick);
    }

    function render() {
      if (destroyed) return;

      if (phase === 'ready') {
        rootEl.innerHTML =
          '<div class="ad-twin__card ad-twin__card--intro">' +
            '<div class="ad-twin__head">' +
              '<span class="ad-twin__chip">' + Core.escapeHtml(opts.chipText || '🍩 APOLLO KLUBI × KRISPY KREME') + '</span>' +
              '<span class="ad-twin__chip ad-twin__chip--accent">' + durationSec + ' s • Samad vs. Erinevad</span>' +
            '</div>' +
            '<h4 class="ad-twin__brand-title">Leia samad sõõrikud!</h4>' +
            '<div class="ad-twin__preview" aria-hidden="true">' +
              '<div class="ad-twin__slot">' + buildDonutSvg({ glazeIdx: 0, topping: 'rainbow', dough: 'golden', hole: 'ring', garnish: 'cherry' }) + '</div>' +
              '<span class="ad-twin__vs">VS</span>' +
              '<div class="ad-twin__slot">' + buildDonutSvg({ glazeIdx: 0, topping: 'rainbow', dough: 'golden', hole: 'ring', garnish: 'none' }) + '</div>' +
            '</div>' +
            '<p class="ad-twin__intro-text">Võrdle kahte glasuuritud sõõrikut ja vali <strong>Samad</strong> (← / A) või <strong>Erinevad</strong> (→ / D). Kiired seeriad annavad kordaja ja +0.6 s ajaboonuse; kõrgemal tempol ilmuvad petlikult sarnased paarid!</p>' +
            '<button type="button" class="ad-twin__start-btn" data-tw-start>Alusta sõõrikumängu →</button>' +
          '</div>';

        const startBtn = rootEl.querySelector('[data-tw-start]');
        if (startBtn) startBtn.addEventListener('click', start);
        return;
      }

      if (phase === 'summary') {
        const res = getSummaryResult();
        rootEl.innerHTML =
          '<div class="ad-twin__card ad-twin__card--summary">' +
            '<div class="ad-twin__head">' +
              '<span class="ad-twin__chip ad-twin__chip--win">✓ ' + Core.escapeHtml(res.tierTitle) + '</span>' +
              '<span class="ad-twin__chip">Kood: ' + Core.escapeHtml(res.rewardCode) + '</span>' +
            '</div>' +
            '<div class="ad-twin__final-score" data-roll-number>' + res.score + ' pt</div>' +
            '<div class="ad-twin__metrics">' +
              '<span>Täpsus <strong>' + res.accuracyPct + '%</strong></span>' +
              '<span>Keskm. <strong>' + (res.avgReactionMs ? (res.avgReactionMs + ' ms') : '–') + '</strong></span>' +
              '<span>Seeria <strong>' + res.bestStreak + '×</strong></span>' +
              '<span>Sarnased paarid <strong>' + res.nearMissSolved + '</strong></span>' +
            '</div>' +
            '<div class="ad-twin__summary-actions">' +
              '<button type="button" class="ad-twin__start-btn" data-tw-continue>Jätka →</button>' +
              '<button type="button" class="ad-twin__ghost-btn" data-tw-restart>Mängi uuesti</button>' +
            '</div>' +
          '</div>';

        const contBtn = rootEl.querySelector('[data-tw-continue]');
        const restartBtn = rootEl.querySelector('[data-tw-restart]');
        if (contBtn) {
          contBtn.addEventListener('click', function () {
            if (typeof opts.onContinue === 'function') {
              opts.onContinue(res);
            }
            Core.emit(container, 'continue', { module: 'twin-game', result: res });
          });
        }
        if (restartBtn) restartBtn.addEventListener('click', start);
        if (typeof Core.animateNumbers === 'function') Core.animateNumbers(rootEl);
        return;
      }

      // phase === 'playing'
      rootEl.innerHTML =
        '<div class="ad-twin__card">' +
          '<div class="ad-twin__hud">' +
            '<span class="ad-twin__hud-score" data-tw-score data-roll-number="fast">' + score + ' pt</span>' +
            '<span class="ad-twin__hud-streak" data-tw-streak data-roll-number="fast">Seeria ' + streak + ' (×1)</span>' +
            '<span class="ad-twin__hud-time" data-tw-time>' + durationSec.toFixed(1) + ' s</span>' +
            '<button type="button" class="ad-twin__sound-btn" data-tw-sound title="Lülita heli sisse/välja" aria-label="Heli">' + (Core.Sound && !Core.Sound.isEnabled() ? '🔇' : '🔊') + '</button>' +
          '</div>' +
          '<div class="ad-twin__timer-rail" aria-hidden="true">' +
            '<div class="ad-twin__timer-fill" data-tw-bar style="transform:scaleX(1)"></div>' +
          '</div>' +
          '<div class="ad-twin__subhud">' +
            '<span class="ad-twin__level" data-tw-level>Tase 1</span>' +
            '<span class="ad-twin__react" data-tw-react>– ms</span>' +
          '</div>' +
          '<div class="ad-twin__deck" data-tw-deck>' +
            '<div class="ad-twin__slot" data-tw-left></div>' +
            '<div class="ad-twin__mid">' +
              '<span class="ad-twin__vs">VS</span>' +
              '<span class="ad-twin__pair-tag" data-tw-pair-tag>Tase 1</span>' +
            '</div>' +
            '<div class="ad-twin__slot" data-tw-right></div>' +
          '</div>' +
          '<div class="ad-twin__fb" data-tw-fb aria-live="polite">Võrdle sõõrikuid!</div>' +
          '<div class="ad-twin__actions">' +
            '<button type="button" class="ad-twin__btn ad-twin__btn--same" data-tw-same>' +
              '<kbd class="ad-twin__key" aria-hidden="true">A</kbd>' +
              '<span class="ad-twin__btn-label">← SAMAD</span>' +
            '</button>' +
            '<button type="button" class="ad-twin__btn ad-twin__btn--diff" data-tw-diff>' +
              '<span class="ad-twin__btn-label">ERINEVAD →</span>' +
              '<kbd class="ad-twin__key" aria-hidden="true">D</kbd>' +
            '</button>' +
          '</div>' +
        '</div>';

      paintCurrentPair();
      updateHudDom();

      const soundBtn = rootEl.querySelector('[data-tw-sound]');
      if (soundBtn && Core.Sound) {
        soundBtn.addEventListener('click', function () {
          const on = Core.Sound.toggle();
          soundBtn.textContent = on ? '🔊' : '🔇';
          soundBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
      }

      const sameBtn = rootEl.querySelector('[data-tw-same]');
      const diffBtn = rootEl.querySelector('[data-tw-diff]');
      if (sameBtn) {
        sameBtn.addEventListener('pointerdown', function (ev) {
          ev.preventDefault();
          handleAnswer(true);
        });
      }
      if (diffBtn) {
        diffBtn.addEventListener('pointerdown', function (ev) {
          ev.preventDefault();
          handleAnswer(false);
        });
      }
    }

    function onKeyDown(ev) {
      if (destroyed) return;
      const tag = ev.target && ev.target.tagName ? ev.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if (phase === 'playing') {
        if (ev.key === 'ArrowLeft' || ev.code === 'KeyA' || ev.key === 'a' || ev.key === 'A') {
          ev.preventDefault();
          handleAnswer(true);
        } else if (ev.key === 'ArrowRight' || ev.code === 'KeyD' || ev.key === 'd' || ev.key === 'D') {
          ev.preventDefault();
          handleAnswer(false);
        }
      } else if ((phase === 'ready' || phase === 'summary') && (ev.code === 'Space' || ev.key === ' ')) {
        ev.preventDefault();
        start();
      }
    }

    window.addEventListener('keydown', onKeyDown);

    function reset() {
      stopTimers();
      phase = 'ready';
      score = 0;
      streak = 0;
      bestStreak = 0;
      correct = 0;
      wrong = 0;
      nearMissSolved = 0;
      totalReactionMs = 0;
      lastReactionMs = null;
      timeBonusCount = 0;
      remainingMs = durationMs;
      currentPair = generatePair(1, true);
      render();
      emitState();
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      stopTimers();
      window.removeEventListener('keydown', onKeyDown);
      if (rootEl.parentNode) rootEl.parentNode.removeChild(rootEl);
      Core.emit(container, 'close', { module: 'twin-game' }, opts.onClose);
    }

    container.innerHTML = '';
    container.appendChild(rootEl);
    render();
    emitState();

    if (opts.autoStart) {
      start();
    }

    function forceWin() {
      if (destroyed) return;
      score = Math.max(score, 2900);
      correct = Math.max(correct, 16);
      bestStreak = Math.max(bestStreak, 7);
      finishGame();
    }

    return {
      start: start,
      forceWin: forceWin,
      reset: reset,
      destroy: destroy,
      getState: function () {
        return {
          phase: phase,
          score: score,
          streak: streak,
          bestStreak: bestStreak,
          correct: correct,
          wrong: wrong,
          level: getLevelForCorrect(correct),
          remainingMs: Math.max(0, Math.round(remainingMs))
        };
      }
    };
  }

  AdModules.TwinGame = Object.freeze({
    mount: mount,
    _generatePair: generatePair
  });
})(window);
