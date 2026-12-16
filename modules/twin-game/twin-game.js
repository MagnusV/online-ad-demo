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

  /* Sõõrikud on valmis renderdatud: assets/mangud/soorikud/<id>.webp, 4 varianti × 2 valgust.
     Variant 0 on põhi. vars[n] ütleb, mille poolest variant n põhjast erineb; hard = need, mida on raske märgata. */
  const DONUTS = Object.freeze([
    { id: 'kreem', vars: ['', 'kirss', 'vaarikas kirsi asemel', 'roosa kreem'], hard: [1, 2] },
    { id: 'maasikas', vars: ['', 'suhkrusüda', 'puiste värv', 'tumedam tainas'], hard: [1, 3] },
    { id: 'marmor', vars: ['', 'lainete kuju', 'karamellitriibud', 'kuldpärlid'], hard: [1, 3] },
    { id: 'pistaatsia', vars: ['', 'vaarikate arv', 'valged triibud', 'mustikas vaarikate seas'], hard: [1, 3] },
    { id: 'galaktika', vars: ['', 'hõbedased tähed', 'tähtede arv', 'rohekas glasuur'], hard: [1, 2] },
    { id: 'vanill', vars: ['', 'roosad triibud', 'pähklid', 'ristuvad triibud'], hard: [2, 3] },
    { id: 'muhu', vars: ['', 'alumise lille värv', 'lillede värvid', 'lehtede arv'], hard: [1, 3] },
    { id: 'karamell', vars: ['', 'valged triibud', 'pekanid', 'pekanite arv'], hard: [1, 3] },
    { id: 'leopard', vars: ['', 'roosa muster', 'tumedam tainas', 'kuldpärlid'], hard: [2, 3] },
    { id: 'suda', vars: ['', 'kuldpärlid', 'glasuuri muster', 'tumedam tainas'], hard: [1, 3] },
    { id: 'tapid', vars: ['', 'roosa glasuur', 'täppide arv', 'mustikate arv'], hard: [2, 3] },
    { id: 'kupsis', vars: ['', 'küpsiste arv', 'triibud', 'triipude värv'], hard: [1, 3] }
  ]);
  const DIR = 'assets/mangud/soorikud/';
  // Valmis (alla laetud ja dekodeeritud) sõõrikud. Paari valitakse ainult nende seast.
  const loaded = [];
  const FIRST_BATCH = 3;      // alguses laetakse ainult esimeste voorude pildid
  let restAllowed = false;    // ülejäänud tulevad alles mängu ajal
  let pendingFrom = -1;
  let firstWaiters = [];

  function markReady(i) {
    if (loaded.indexOf(i) < 0) loaded.push(i);
    const els = document.querySelectorAll('[data-tw-img="' + DONUTS[i].id + '"]');
    for (let k = 0; k < els.length; k += 1) els[k].style.visibility = '';
    if (firstWaiters.length) {
      const w = firstWaiters;
      firstWaiters = [];
      w.forEach(function (fn) { fn(); });
    }
  }

  function loadNext(i) {
    if (i >= DONUTS.length) return;
    if (i >= FIRST_BATCH && !restAllowed) { pendingFrom = i; return; }
    const img = new Image();
    let moved = false;
    function ok() { if (moved) return; moved = true; markReady(i); loadNext(i + 1); }
    img.onload = function () {
      if (img.decode) img.decode().then(ok, ok); else ok();
    };
    img.onerror = function () { if (moved) return; moved = true; loadNext(i + 1); };
    img.src = DIR + DONUTS[i].id + '.webp';
  }

  // Üksteise järel, et mäng avaneks kohe ja telefon ei jääks kinni.
  function loadDonuts() {
    if (loadDonuts.done) return;
    loadDonuts.done = true;
    loadNext(0);
  }

  // Mäng algas: ülejäänud pildid tulevad mängu ajal.
  function loadRest() {
    restAllowed = true;
    if (pendingFrom >= 0) {
      const i = pendingFrom;
      pendingFrom = -1;
      loadNext(i);
    }
  }

  function donutReady(id) {
    for (let k = 0; k < loaded.length; k += 1) if (DONUTS[loaded[k]].id === id) return true;
    return false;
  }

  // Taldriku serva muster kliendi värvides. Iga tase toob uue mustri.
  function rimSvg(level) {
    const n = [0, 28, 20, 24][level], ring = function (d, cls) { let o = ''; for (let i = 0; i < n; i += 1) o += '<g transform="rotate(' + (i * 360 / n).toFixed(2) + ')"><path class="' + (cls || 'm') + '" d="' + d + '"/></g>'; return o; };
    const dots = function (r, s, cls, off) { let o = ''; for (let i = 0; i < n; i += 1) { const a = (i + (off || 0)) / n * Math.PI * 2; o += '<circle class="' + cls + '" cx="' + (Math.sin(a) * r).toFixed(1) + '" cy="' + (-Math.cos(a) * r).toFixed(1) + '" r="' + s + '"/>'; } return o; };
    const art = level === 1 ? '<circle class="l" r="219"/>' + ring('M-27-272Q0-212 27-272', 'l') + dots(255, 6, 'a', 0) + dots(268, 4, 'm', 0.5)
      : level === 2 ? '<circle class="l" r="217"/>' + ring('M0-232C-15-240-17-257 0-268C17-257 15-240 0-232ZM-21-246C-30-250-34-258-31-266C-22-263-18-254-21-246ZM21-246C30-250 34-258 31-266C22-263 18-254 21-246Z') + dots(228, 4, 'a', 0.5)
      : '<circle class="l" r="218"/>' + ring('M0-236C-5-246-18-246-18-257C-18-266-5-268 0-259C5-268 18-266 18-257C18-246 5-246 0-236Z', 'a') + ring('M-36-264L-29-250L-22-264', 'l') + dots(230, 4, 'm', 0.5);
    return '<svg class="tw-rim" viewBox="0 0 640 640" aria-hidden="true"><g transform="translate(320 314) scale(1 .866)"><circle class="l" r="277"/>' + art + '</g></svg>';
  }

  function plateHtml(level) { return '<i class="tw-plate"></i><i class="tw-plate tw-plate--b"></i>' + rimSvg(level) + '<span class="tw-donut"></span>'; }
  function donutHtml(spec) {
    const st = (donutReady(spec.id) ? '' : 'visibility:hidden;') + 'background-image:url(' + DIR + spec.id + '.webp);background-position:' + (spec.v / 3 * 100).toFixed(2) + '% ';
    const at = ' data-tw-img="' + spec.id + '" style="' + st;
    return '<i' + at + '0"></i><i' + at + '100%"></i>';
  }
  function diffText(pair) {
    if (pair.isMatch) return 'Need olid samad';
    if (pair.left.id !== pair.right.id) return 'Need olid erinevad';
    const d = DONUTS.find(function (x) { return x.id === pair.left.id; });
    return 'Erinevus: ' + [pair.left.v, pair.right.v].filter(Boolean).map(function (v) { return d.vars[v]; }).join(' ja ');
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
    if (score >= 3600) return { title: 'Sõõrikumeister', code: 'DONUT25' };
    if (score >= 2200) return { title: 'Terav glasuuri-pilk', code: 'DONUT15' };
    if (score >= 1000) return { title: 'Kiire võrdleja', code: 'DONUT10' };
    return { title: 'Magus algus!', code: 'DONUT5' };
  }

  let lastDonut = -1;
  function generatePair(level, forceMatch) {
    const isMatch = typeof forceMatch === 'boolean' ? forceMatch : (Math.random() < 0.5);
    const pool = loaded.length > 1 ? loaded.filter(function (i) { return i !== lastDonut; }) : (loaded.length ? loaded : [0]);
    const idx = pool[randomInt(pool.length)], d = DONUTS[idx];
    lastDonut = idx;
    const base = { id: d.id, v: level === 1 ? 0 : randomInt(4) };
    if (isMatch) return { left: base, right: Object.assign({}, base), isMatch: true, isNearMiss: false, level: level };

    // Tase 1: teine sõõrik või suur erinevus. Tase 2: sama sõõrik, üks erinevus. Tase 3: ainult raskesti märgatavad.
    const others = pool.filter(function (i) { return i !== idx; });
    let right;
    if (level === 1 && others.length && Math.random() < 0.6) right = { id: DONUTS[others[randomInt(others.length)]].id, v: 0 };
    else {
      const easy = [1, 2, 3].filter(function (v) { return d.hard.indexOf(v) < 0; });
      const set = level === 1 ? (easy.length ? easy : [2]) : level === 2 ? [1, 2, 3] : d.hard;
      base.v = 0;
      right = { id: d.id, v: set[randomInt(set.length)] };
    }
    const flip = Math.random() < 0.5;
    return { left: flip ? right : base, right: flip ? base : right, isMatch: false, isNearMiss: right.id === d.id && level > 1, level: level };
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
        if (deckEl && isOk) deckEl.classList.remove('is-hit', 'is-miss');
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
        streakEl.textContent = mult > 1 ? '×' + mult : '';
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
      [[leftSlot, currentPair.left], [rightSlot, currentPair.right]].forEach(function (x) {
        if (!x[0]) return;
        if (x[0].dataset.level !== String(currentPair.level)) { x[0].innerHTML = plateHtml(currentPair.level); x[0].dataset.level = currentPair.level; }
        x[0].querySelector('.tw-donut').outerHTML = '<span class="tw-donut is-new">' + donutHtml(x[1]) + '</span>';
      });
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

    let showingAnswer = false, nextPairTimer = 0;

    function handleAnswer(userSaysMatch) {
      if (phase !== 'playing' || destroyed || showingAnswer) return;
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
        if (streak >= 3 && reactionMs < 950 && timeBonusCount < 8) { // kokku kõige rohkem 5 sekundit juurde
          const bonusMs = 600;
          endTimestamp = Math.min(now + durationMs, endTimestamp + bonusMs);
          remainingMs = Math.max(0, endTimestamp - now);
          timeBonusCount += 1;
          timeMsg = ', aega juurde';
        }

        if (Core.Sound) Core.Sound.play('match', streak);
        const tag = currentPair.isNearMiss ? 'Terav silm! ' : '';
        flashFeedback(true, tag + '+' + delta + timeMsg);
      } else {
        wrong += 1;
        streak = 0;
        delta = -Math.min(score, 40);
        score = Math.max(0, score - 40);
        endTimestamp += 1000; // vaatamise aeg ei kulu mängu ajast
        if (Core.Sound) Core.Sound.play('miss');
        flashFeedback(false, diffText(currentPair));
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
      updateHudDom();
      // Vastus jääb hetkeks sama paari juurde: vea korral kauem, et erinevust jõuaks näha.
      showingAnswer = true;
      clearTimeout(nextPairTimer);
      nextPairTimer = setTimeout(function () {
        showingAnswer = false;
        if (destroyed || phase !== 'playing') return;
        currentPair = generatePair(nextLevel);
        pairStartTs = performance.now();
        paintCurrentPair();
        const deck = rootEl.querySelector('[data-tw-deck]'), fb = rootEl.querySelector('[data-tw-fb]');
        if (deck) deck.classList.remove('is-hit', 'is-miss');
        if (fb) { fb.classList.remove('is-hit', 'is-miss'); fb.textContent = 'Kas need on samad?'; }
      }, isCorrect ? 260 : 1500);
    }

    let waitingStart = false;

    function start() {
      if (destroyed) return;
      loadRest();
      if (!loaded.length) {
        // Esimene pilt pole veel valmis: alustame kohe, kui see on olemas.
        if (!waitingStart) {
          waitingStart = true;
          firstWaiters.push(function () {
            if (!waitingStart || destroyed) return;
            waitingStart = false;
            if (phase !== 'playing') start();
          });
        }
        return;
      }
      waitingStart = false;
      stopTimers();
      clearTimeout(nextPairTimer);
      showingAnswer = false;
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

      let hiddenAt = 0;
      function tick(ts) {
        if (destroyed || phase !== 'playing') {
          rafId = null;
          return;
        }
        if (document.hidden) {
          if (!hiddenAt) hiddenAt = ts;
          rafId = requestAnimationFrame(tick);
          return;
        }
        if (hiddenAt) {
          const paused = ts - hiddenAt;
          endTimestamp += paused;
          pairStartTs += paused;
          hiddenAt = 0;
        }
        remainingMs = Math.max(0, endTimestamp - ts);
        updateHudDom();
        if (remainingMs <= 0) {
          finishGame();
          return;
        }
        rafId = requestAnimationFrame(tick);
      }
      onVisPause = function () {
        if (destroyed || phase !== 'playing') return;
        const nowTs = performance.now();
        if (document.hidden) {
          if (!hiddenAt) hiddenAt = nowTs;
        } else if (hiddenAt) {
          const paused = nowTs - hiddenAt;
          endTimestamp += paused;
          pairStartTs += paused;
          hiddenAt = 0;
        }
      };

      rafId = requestAnimationFrame(tick);
    }

    function render() {
      if (destroyed) return;

      if (phase === 'ready') {
        rootEl.innerHTML =
          '<div class="ad-twin__card ad-twin__card--intro">' +
            '<div class="gu-head"><h3 class="gu-title">' + Core.escapeHtml(opts.title || 'Leia samad') + '</h3></div>' +
            '<h4 class="ad-twin__brand-title">Kas sõõrikud on samad?</h4>' +
            '<div class="ad-twin__deck" aria-hidden="true">' +
              '<div class="ad-twin__slot">' + plateHtml(1).replace('</span>', donutHtml({ id: 'kreem', v: 0 }) + '</span>') + '</div>' +
              '<div class="ad-twin__slot">' + plateHtml(1).replace('</span>', donutHtml({ id: 'kreem', v: 1 }) + '</span>') + '</div>' +
            '</div>' +
            '<p class="ad-twin__intro-text">Siin on erinevus kirsis. Aega on ' + durationSec + ' sekundit, kiire seeria annab juurde.</p>' +
            '<button type="button" class="gu-primary" data-tw-start>Alusta</button>' +
          '</div>';

        const startBtn = rootEl.querySelector('[data-tw-start]');
        if (startBtn) startBtn.addEventListener('click', start);
        return;
      }

      if (phase === 'summary') {
        const res = getSummaryResult();
        const awardIdx = loaded.length ? loaded[randomInt(loaded.length)] : 0;
        rootEl.innerHTML =
          '<div class="ad-twin__card ad-twin__card--summary">' +
            '<div class="qg-card"><div class="tw-award">' + plateHtml(3).replace('</span>', donutHtml({ id: DONUTS[awardIdx].id, v: 0 }) + '</span>') + '</div><p>' + Core.escapeHtml(res.tierTitle) + '</p><strong>' + res.score + ' pt</strong>' +
            '<p class="qg-card__text">' + res.accuracyPct + '% õigeid. Pikim seeria ' + res.bestStreak + '.</p>' +
            '<div class="qg-code"><span>Sinu kood</span><b>' + Core.escapeHtml(res.rewardCode) + '</b></div>' +
            '<button type="button" class="gu-primary" data-tw-continue>Võta kood</button><button type="button" class="gu-link" data-tw-restart>Mängi uuesti</button></div>' +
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
          '<div class="gu-head"><h3 class="gu-title">' + Core.escapeHtml(opts.title || 'Leia samad') + '</h3><span class="gu-stat"><b class="ad-twin__combo" data-tw-streak></b><strong data-tw-score>' + score + ' pt</strong></span></div>' +
          '<div class="ad-twin__timer-rail" aria-hidden="true">' +
            '<div class="ad-twin__timer-fill" data-tw-bar style="transform:scaleX(1)"></div>' +
          '</div>' +
          '<div class="ad-twin__deck" data-tw-deck><div class="ad-twin__slot" data-tw-left></div><div class="ad-twin__slot" data-tw-right></div></div>' +
          '<div class="ad-twin__fb" data-tw-fb aria-live="polite">Kas need on samad?</div>' +
          '<div class="ad-twin__actions">' +
            '<button type="button" class="ad-twin__btn ad-twin__btn--same" data-tw-same>' +
              '<span class="tw-sign" aria-hidden="true"><i></i><i></i></span>' +
              '<span class="ad-twin__btn-label">Samad</span>' +
            '</button>' +
            '<button type="button" class="ad-twin__btn ad-twin__btn--diff" data-tw-diff><span class="tw-sign tw-sign--no" aria-hidden="true"><i></i><i></i><i></i></span>' +
              '<span class="ad-twin__btn-label">Erinevad</span>' +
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
        sameBtn.addEventListener('click', function (ev) { if (ev.detail === 0) handleAnswer(true); });
      }
      if (diffBtn) {
        diffBtn.addEventListener('pointerdown', function (ev) {
          ev.preventDefault();
          handleAnswer(false);
        });
        diffBtn.addEventListener('click', function (ev) { if (ev.detail === 0) handleAnswer(false); });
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
      } else if ((phase === 'ready' || phase === 'summary') && ((ev.code === 'Space' || ev.key === ' ') && tag !== 'button')) {
        ev.preventDefault();
        start();
      }
    }

    window.addEventListener('keydown', onKeyDown);
    // Pehme valgus liigub kursoriga: kaks renderit, muutub ainult ülemise läbipaistvus.
    let lightRaf = 0, lightX = 0.5;
    function onLight(ev) {
      if (ev.pointerType === 'touch') return;
      lightX = ev.clientX / Math.max(1, window.innerWidth);
      if (!lightRaf) lightRaf = requestAnimationFrame(function () { lightRaf = 0; rootEl.style.setProperty('--gx', lightX.toFixed(3)); });
    }
    let onVisPause = null;
    function onVisibilityChange() { if (onVisPause) onVisPause(); }
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pointermove', onLight, { passive: true });
    loadDonuts();

    function reset() {
      waitingStart = false;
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
      window.removeEventListener('pointermove', onLight);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      clearTimeout(nextPairTimer);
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
      score = Math.max(score, 3700);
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
