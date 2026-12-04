/**
 * AdModules.BookQuoteGame — iseseisvalt eksporditav raamatupoe minimäng
 * "Pealkirja ja tsitaadi kokkupanek" (5 järjest keerukamat vooru: 3 -> 7 kaarti).
 * Liides: mount(container, options) -> { reset, destroy, forceWin, getState }.
 * Tagasikutsed: onScoreChange, onComplete, onContinue, onSubmit, onClose.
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

  const ROUNDS = Object.freeze([
    {
      round: 1,
      level: 'Väga lihtne',
      timeLimit: 24,
      words: ['Tõde', 'ja', 'õigus'],
      author: 'A. H. Tammsaare',
      rec: 'Eesti kirjanduse nurgakivi — nüüd pidulikus juubeliköites.'
    },
    {
      round: 2,
      level: 'Lihtne',
      timeLimit: 26,
      words: ['Kevade:', 'kui', 'Arno', 'jõudis'],
      author: 'Oskar Luts',
      rec: 'Ajatu kooliaja lugu, mis sobib kingituseks igale põlvkonnale.'
    },
    {
      round: 3,
      level: 'Keskmine',
      timeLimit: 28,
      words: ['Ainult', 'südamega', 'näed', 'sa', 'hästi'],
      author: 'Antoine de Saint-Exupéry, „Väike prints“',
      rec: 'Kõige olulisem on silmale nähtamatu — lugejate igavene lemmik.'
    },
    {
      round: 4,
      level: 'Keerukam',
      timeLimit: 30,
      words: ['Raamat', 'on', 'unistus,', 'mida', 'hoiad', 'käes'],
      author: 'Neil Gaiman',
      rec: 'Avasta kuu raamatusoovitused ja lugemisklubi valik -20%.'
    },
    {
      round: 5,
      level: 'Meistritase',
      timeLimit: 25,
      words: ['Kes', 'loeb', 'raamatuid,', 'elab', 'tuhat', 'elu', 'enne surma'],
      author: 'George R. R. Martin',
      rec: 'Lugeja elab tuhat elu — leia oma järgmine suur seiklus riiulist.'
    }
  ]);

  function shuffleNonIdentity(words) {
    const items = words.map(function (text, idx) {
      return { id: 'w-' + idx, text: text, targetIdx: idx };
    });
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const a = items.slice();
      for (let i = a.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = a[i];
        a[i] = a[j];
        a[j] = tmp;
      }
      const same = a.every(function (it, idx) { return it.targetIdx === idx; });
      if (!same) return a;
    }
    // Tagavara-nihutus, kui juhuslik segamine andis algjärjestuse
    const shifted = items.slice(1).concat(items[0]);
    return shifted;
  }

  function mount(target, options) {
    const container = Core.resolveContainer(target);
    if (!container) return null;
    const opts = options || {};

    let destroyed = false;
    let roundIdx = 0;
    let phase = 'play'; // 'play' | 'between' | 'win'
    let bank = [];      // [{ id, text, targetIdx }]
    let slots = [];     // [card | null, ...]
    let score = 0;
    let displayedScore = 0;
    let streak = 0;
    let bestStreak = 0;
    let mistakes = 0;
    let totalSpeedBonus = 0;
    let elapsedTotal = 0;
    let timeLeft = ROUNDS[0].timeLimit;
    let lastRoundGain = { base: 0, speed: 0, mult: 1, total: 0 };
    let wrongSlotIndices = new Set();
    let correctSlotIndices = new Set();
    let feedbackTimer = null;
    let clockInterval = null;
    let scoreRafId = null;
    let dragState = null;
    let panelExitObs = null;

    container.innerHTML =
      '<div class="pm-bq-root" data-bq-root>' +
        '<div class="pm-bq-header">' +
          '<div class="pm-bq-brand">' +
            '<span class="pm-bq-bookmark" aria-hidden="true">🔖</span>' +
            '<div class="pm-bq-brand__txt">' +
              '<span class="pm-bq-brand__title">Pealkirja &amp; tsitaadi kokkupanek</span>' +
              '<span class="pm-bq-brand__sub" data-bq-level>Voor 1/5 • Väga lihtne</span>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="pm-bq-hud">' +
          '<div class="pm-bq-dots" data-bq-dots aria-label="Voorude edenemine"></div>' +
          '<div class="pm-bq-stats">' +
            '<span class="pm-bq-pill">Skoor: <strong data-bq-score>0</strong><em class="pm-bq-combo" data-bq-combo hidden>×2</em></span>' +
            '<span class="pm-bq-pill pm-bq-pill--time">⏱ <strong data-bq-time>24s</strong></span>' +
          '</div>' +
        '</div>' +
        '<div class="pm-bq-timer-track"><div class="pm-bq-timer-bar" data-bq-timer-bar></div></div>' +
        '<div class="pm-bq-stage" data-bq-stage>' +
          '<div class="pm-bq-play" data-bq-play>' +
            '<div class="pm-bq-prompt">Pane sõnakaardid õigesse järjekorda (klõpsa või lohista):</div>' +
            '<div class="pm-bq-slots" data-bq-slots aria-label="Lausealus"></div>' +
            '<div class="pm-bq-feedback" data-bq-feedback aria-live="polite"></div>' +
            '<div class="pm-bq-bank" data-bq-bank aria-label="Segamini sõnakaardid"></div>' +
            '<div class="pm-bq-controls">' +
              '<button type="button" class="pm-bq-btn" data-bq-undo disabled>↶ Tagasi</button>' +
              '<button type="button" class="pm-bq-btn" data-bq-clear disabled>↻ Tühjenda</button>' +
            '</div>' +
          '</div>' +
          '<div class="pm-bq-between" data-bq-between hidden>' +
            '<div class="pm-bq-rec-card">' +
              '<span class="pm-bq-rec-badge" data-bq-rec-badge>✓ Voor 1/5 lahendatud!</span>' +
              '<blockquote class="pm-bq-quote" data-bq-rec-quote></blockquote>' +
              '<cite class="pm-bq-author" data-bq-rec-author></cite>' +
              '<p class="pm-bq-rec-text" data-bq-rec-text></p>' +
              '<div class="pm-bq-rec-gain" data-bq-rec-gain></div>' +
              '<button type="button" class="pm-bq-primary" data-bq-next>Järgmine voor →</button>' +
            '</div>' +
          '</div>' +
          '<div class="pm-bq-win" data-bq-win hidden>' +
            '<div class="pm-bq-win-card">' +
              '<span class="pm-bq-rec-badge">📚 Kõik 5 vooru lahendatud!</span>' +
              '<h3 class="pm-bq-win-title">Tõeline raamatusõber!</h3>' +
              '<p class="pm-bq-win-meta" data-bq-win-meta></p>' +
              '<div class="pm-bq-win-actions">' +
                '<button type="button" class="pm-bq-primary" data-bq-continue>Jätka andmekogumisele →</button>' +
                '<button type="button" class="pm-bq-secondary" data-bq-restart>Mängi uuesti</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="pm-bq-drag-layer" data-bq-drag-layer aria-hidden="true"></div>' +
        '</div>' +
      '</div>';

    const rootEl = container.querySelector('[data-bq-root]');
    const stageEl = container.querySelector('[data-bq-stage]');
    const levelEl = container.querySelector('[data-bq-level]');
    const dotsEl = container.querySelector('[data-bq-dots]');
    const scoreEl = container.querySelector('[data-bq-score]');
    const comboEl = container.querySelector('[data-bq-combo]');
    const timeEl = container.querySelector('[data-bq-time]');
    const timerBarEl = container.querySelector('[data-bq-timer-bar]');
    const playEl = container.querySelector('[data-bq-play]');
    const slotsEl = container.querySelector('[data-bq-slots]');
    const feedbackEl = container.querySelector('[data-bq-feedback]');
    const bankEl = container.querySelector('[data-bq-bank]');
    const undoBtn = container.querySelector('[data-bq-undo]');
    const clearBtn = container.querySelector('[data-bq-clear]');
    const betweenEl = container.querySelector('[data-bq-between]');
    const recBadgeEl = container.querySelector('[data-bq-rec-badge]');
    const recQuoteEl = container.querySelector('[data-bq-rec-quote]');
    const recAuthorEl = container.querySelector('[data-bq-rec-author]');
    const recTextEl = container.querySelector('[data-bq-rec-text]');
    const recGainEl = container.querySelector('[data-bq-rec-gain]');
    const winEl = container.querySelector('[data-bq-win]');
    const winMetaEl = container.querySelector('[data-bq-win-meta]');
    const dragLayerEl = container.querySelector('[data-bq-drag-layer]');

    function isPanelExiting() {
      const panel = container.closest('.ad-mod-gm-panel');
      return Boolean(panel && panel.classList.contains('is-exiting'));
    }

    function clearTimers() {
      if (feedbackTimer) { clearTimeout(feedbackTimer); feedbackTimer = null; }
      if (clockInterval) { clearInterval(clockInterval); clockInterval = null; }
      if (scoreRafId && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(scoreRafId);
        scoreRafId = null;
      }
    }

    function clearDrag() {
      if (dragState && dragState.ghostEl) dragState.ghostEl.remove();
      if (dragState && dragState.originEl) dragState.originEl.style.visibility = '';
      dragState = null;
      if (dragLayerEl) dragLayerEl.innerHTML = '';
    }

    function getComboMult() {
      if (streak >= 4) return 3;
      if (streak >= 2) return 2;
      return 1;
    }

    function buildResultPayload() {
      const rewardCode = score >= 1400 ? 'RAAMAT20' : (score >= 900 ? 'RAAMAT15' : 'RAAMAT10');
      return {
        module: 'bookquote-game',
        score: score,
        roundsCompleted: phase === 'win' ? ROUNDS.length : roundIdx,
        totalRounds: ROUNDS.length,
        bestStreak: bestStreak,
        mistakes: mistakes,
        speedBonus: totalSpeedBonus,
        elapsedSec: elapsedTotal,
        completed: phase === 'win',
        rewardCode: rewardCode
      };
    }

    function animateScoreTo(targetScore) {
      if (destroyed || !scoreEl) return;
      if (Core.prefersReducedMotion() || isPanelExiting()) {
        displayedScore = targetScore;
        scoreEl.textContent = String(Math.round(targetScore));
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
      function step(ts) {
        if (destroyed || isPanelExiting()) { scoreRafId = null; return; }
        if (!startTs) startTs = ts;
        const t = Math.min(1, (ts - startTs) / 280);
        const eased = 1 - Math.pow(1 - t, 3);
        displayedScore = startVal + diff * eased;
        scoreEl.textContent = String(Math.round(displayedScore));
        if (t < 1) scoreRafId = window.requestAnimationFrame(step);
        else {
          displayedScore = targetScore;
          scoreEl.textContent = String(Math.round(targetScore));
          scoreRafId = null;
        }
      }
      scoreRafId = window.requestAnimationFrame(step);
    }

    function updateTimerUi() {
      const spec = ROUNDS[roundIdx] || ROUNDS[0];
      if (timeEl) timeEl.textContent = Math.max(0, timeLeft) + 's';
      if (timerBarEl) {
        const pct = Math.max(0, Math.min(100, (timeLeft / spec.timeLimit) * 100));
        timerBarEl.style.transform = 'scaleX(' + (pct / 100).toFixed(3) + ')';
        timerBarEl.classList.toggle('is-low', timeLeft <= 6);
      }
    }

    function render() {
      if (destroyed) return;
      const spec = ROUNDS[roundIdx] || ROUNDS[ROUNDS.length - 1];

      if (levelEl) {
        levelEl.textContent = 'Voor ' + spec.round + '/' + ROUNDS.length + ' • ' + spec.level;
      }
      if (dotsEl) {
        dotsEl.innerHTML = ROUNDS.map(function (r, idx) {
          const done = phase === 'win' || idx < roundIdx || (phase === 'between' && idx === roundIdx);
          const curr = phase === 'play' && idx === roundIdx;
          return '<span class="pm-bq-dot' + (done ? ' is-done' : '') + (curr ? ' is-current' : '') + '">' + r.round + '</span>';
        }).join('');
      }
      const mult = getComboMult();
      if (comboEl) {
        if (mult > 1 && phase !== 'win') {
          comboEl.textContent = '×' + mult;
          comboEl.hidden = false;
        } else {
          comboEl.hidden = true;
        }
      }
      updateTimerUi();

      if (playEl) playEl.hidden = phase !== 'play';
      if (betweenEl) betweenEl.hidden = phase !== 'between';
      if (winEl) winEl.hidden = phase !== 'win';

      if (phase === 'play') {
        const placedCount = slots.filter(Boolean).length;
        if (undoBtn) undoBtn.disabled = placedCount === 0;
        if (clearBtn) clearBtn.disabled = placedCount === 0;

        slotsEl.innerHTML = slots.map(function (card, idx) {
          if (card) {
            const cls = 'pm-bq-word pm-bq-word--placed' +
              (wrongSlotIndices.has(idx) ? ' is-wrong' : '') +
              (correctSlotIndices.has(idx) ? ' is-right' : '');
            return (
              '<div class="pm-bq-slot has-card" data-bq-slot="' + idx + '">' +
                '<button type="button" class="' + cls + '" data-bq-card="slot" data-slot-idx="' + idx + '" data-card-id="' + card.id + '">' +
                  Core.escapeHtml(card.text) +
                '</button>' +
              '</div>'
            );
          }
          return (
            '<div class="pm-bq-slot is-empty" data-bq-slot="' + idx + '">' +
              '<span class="pm-bq-slot__num">' + (idx + 1) + '</span>' +
            '</div>'
          );
        }).join('');

        bankEl.innerHTML = bank.map(function (card) {
          return (
            '<button type="button" class="pm-bq-word pm-bq-word--bank" data-bq-card="bank" data-card-id="' + card.id + '">' +
              Core.escapeHtml(card.text) +
            '</button>'
          );
        }).join('');
      } else if (phase === 'between') {
        if (recBadgeEl) recBadgeEl.textContent = '✓ Voor ' + spec.round + '/' + ROUNDS.length + ' lahendatud!';
        if (recQuoteEl) recQuoteEl.textContent = '„' + spec.words.join(' ') + '“';
        if (recAuthorEl) recAuthorEl.textContent = '— ' + spec.author;
        if (recTextEl) recTextEl.textContent = spec.rec;
        if (recGainEl) {
          recGainEl.innerHTML =
            '<span>+' + lastRoundGain.base + ' pt</span>' +
            (lastRoundGain.speed > 0 ? '<span>⚡ Kiirus +' + lastRoundGain.speed + '</span>' : '') +
            (lastRoundGain.mult > 1 ? '<span class="is-combo">Seeria ×' + lastRoundGain.mult + '</span>' : '');
        }
      } else if (phase === 'win') {
        const res = buildResultPayload();
        if (winMetaEl) {
          winMetaEl.innerHTML =
            'Koguskoor <strong>' + res.score + ' pt</strong> • parim seeria <strong>×' + Math.max(1, res.bestStreak >= 4 ? 3 : (res.bestStreak >= 2 ? 2 : 1)) + '</strong> • ' +
            'kiirusboonus <strong>+' + res.speedBonus + ' pt</strong> • sooduskood <strong>' + Core.escapeHtml(res.rewardCode) + '</strong>';
        }
      }
    }

    function startClock() {
      if (clockInterval) clearInterval(clockInterval);
      clockInterval = setInterval(function () {
        if (destroyed || phase !== 'play' || document.hidden || isPanelExiting()) return;
        elapsedTotal += 1;
        if (timeLeft > 0) {
          timeLeft -= 1;
          updateTimerUi();
        }
      }, 1000);
    }

    function loadRound(idx) {
      roundIdx = idx;
      const spec = ROUNDS[roundIdx];
      phase = 'play';
      timeLeft = spec.timeLimit;
      bank = shuffleNonIdentity(spec.words);
      slots = new Array(spec.words.length).fill(null);
      wrongSlotIndices.clear();
      correctSlotIndices.clear();
      if (feedbackEl) feedbackEl.textContent = '';
      render();
      startClock();
    }

    function checkRoundCompletion() {
      if (phase !== 'play') return;
      const allFilled = slots.every(Boolean);
      if (!allFilled) return;

      const spec = ROUNDS[roundIdx];
      wrongSlotIndices.clear();
      correctSlotIndices.clear();
      let allCorrect = true;
      for (let i = 0; i < slots.length; i += 1) {
        if (slots[i].text === spec.words[i]) {
          correctSlotIndices.add(i);
        } else {
          wrongSlotIndices.add(i);
          allCorrect = false;
        }
      }

      if (!allCorrect) {
        mistakes += 1;
        streak = 0;
        if (feedbackEl) {
          feedbackEl.textContent = 'Peaaegu! Rohelised sõnad on õigel kohal — vaheta ülejäänud ümber.';
        }
        render();
        if (feedbackTimer) clearTimeout(feedbackTimer);
        feedbackTimer = setTimeout(function () {
          feedbackTimer = null;
          wrongSlotIndices.clear();
          render();
        }, 620);
        return;
      }

      // Voor õigesti lahendatud!
      if (clockInterval) { clearInterval(clockInterval); clockInterval = null; }
      streak += 1;
      if (streak > bestStreak) bestStreak = streak;
      const mult = getComboMult();
      const basePts = 120 + roundIdx * 40;
      const speedPts = Math.max(0, timeLeft * 6);
      const gained = Math.round((basePts + speedPts) * mult);
      totalSpeedBonus += speedPts;
      score += gained;
      lastRoundGain = { base: basePts, speed: speedPts, mult: mult, total: gained };
      animateScoreTo(score);
      Core.emit(container, 'scorechange', { module: 'bookquote-game', score: score, delta: gained }, opts.onScoreChange);

      if (roundIdx + 1 >= ROUNDS.length) {
        phase = 'win';
        render();
        Core.emit(container, 'complete', buildResultPayload(), opts.onComplete);
      } else {
        phase = 'between';
        render();
      }
    }

    function placeBankCardToSlot(cardId, targetSlotIdx) {
      const bIdx = bank.findIndex(function (c) { return c.id === cardId; });
      if (bIdx === -1) return;
      let dst = typeof targetSlotIdx === 'number' ? targetSlotIdx : slots.indexOf(null);
      if (dst < 0 || dst >= slots.length) return;
      const card = bank.splice(bIdx, 1)[0];
      if (slots[dst]) {
        // Asenda olemasolev kaart -> tagasi panka
        bank.push(slots[dst]);
      }
      slots[dst] = card;
      wrongSlotIndices.clear();
      correctSlotIndices.clear();
      if (feedbackEl) feedbackEl.textContent = '';
      render();
      checkRoundCompletion();
    }

    function removeSlotCard(slotIdx) {
      if (slotIdx < 0 || slotIdx >= slots.length || !slots[slotIdx]) return;
      const card = slots[slotIdx];
      slots[slotIdx] = null;
      bank.push(card);
      wrongSlotIndices.clear();
      correctSlotIndices.clear();
      if (feedbackEl) feedbackEl.textContent = '';
      render();
    }

    function swapSlots(idxA, idxB) {
      if (idxA === idxB || idxA < 0 || idxB < 0 || idxA >= slots.length || idxB >= slots.length) return;
      const tmp = slots[idxA];
      slots[idxA] = slots[idxB];
      slots[idxB] = tmp;
      wrongSlotIndices.clear();
      correctSlotIndices.clear();
      if (feedbackEl) feedbackEl.textContent = '';
      render();
      checkRoundCompletion();
    }

    function undoLastPlaced() {
      for (let i = slots.length - 1; i >= 0; i -= 1) {
        if (slots[i]) {
          removeSlotCard(i);
          return;
        }
      }
    }

    function clearAllSlots() {
      let changed = false;
      for (let i = 0; i < slots.length; i += 1) {
        if (slots[i]) {
          bank.push(slots[i]);
          slots[i] = null;
          changed = true;
        }
      }
      if (changed) {
        wrongSlotIndices.clear();
        correctSlotIndices.clear();
        if (feedbackEl) feedbackEl.textContent = '';
        render();
      }
    }

    function forceWin() {
      if (destroyed) return;
      clearTimers();
      clearDrag();
      roundIdx = ROUNDS.length - 1;
      phase = 'win';
      if (score < 1280) score = 1280;
      if (bestStreak < 4) bestStreak = 4;
      if (totalSpeedBonus < 240) totalSpeedBonus = 240;
      animateScoreTo(score);
      render();
      const payload = buildResultPayload();
      Core.emit(container, 'scorechange', { module: 'bookquote-game', score: payload.score, delta: payload.score }, opts.onScoreChange);
      Core.emit(container, 'complete', payload, opts.onComplete);
    }

    function reset() {
      if (destroyed) return;
      clearTimers();
      clearDrag();
      score = 0;
      displayedScore = 0;
      streak = 0;
      bestStreak = 0;
      mistakes = 0;
      totalSpeedBonus = 0;
      elapsedTotal = 0;
      if (scoreEl) scoreEl.textContent = '0';
      loadRound(0);
      Core.emit(container, 'scorechange', { module: 'bookquote-game', score: 0, delta: 0 }, opts.onScoreChange);
    }

    // --- 60 fps Pointer Drag-and-Drop + klõps/puudutus ---
    function onPointerDown(ev) {
      if (destroyed || phase !== 'play' || dragState) return;
      if (ev.button !== undefined && ev.button !== 0) return;
      const cardEl = ev.target.closest('[data-bq-card]');
      if (!cardEl || !stageEl.contains(cardEl)) return;
      const fromZone = cardEl.getAttribute('data-bq-card');
      const cardId = cardEl.getAttribute('data-card-id');
      const slotIdx = fromZone === 'slot' ? Number(cardEl.getAttribute('data-slot-idx')) : -1;
      const rect = cardEl.getBoundingClientRect();
      const stageRect = stageEl.getBoundingClientRect();
      dragState = {
        fromZone: fromZone,
        cardId: cardId,
        slotIdx: slotIdx,
        text: cardEl.textContent,
        pointerId: ev.pointerId,
        startX: ev.clientX,
        startY: ev.clientY,
        offsetX: ev.clientX - rect.left,
        offsetY: ev.clientY - rect.top,
        stageLeft: stageRect.left,
        stageTop: stageRect.top,
        originEl: cardEl,
        dragging: false,
        ghostEl: null
      };
    }

    function onPointerMove(ev) {
      if (!dragState || ev.pointerId !== dragState.pointerId) return;
      const dx = ev.clientX - dragState.startX;
      const dy = ev.clientY - dragState.startY;
      if (!dragState.dragging && Math.hypot(dx, dy) > 6) {
        dragState.dragging = true;
        const ghost = document.createElement('div');
        ghost.className = 'pm-bq-word pm-bq-word--ghost';
        ghost.textContent = dragState.text;
        dragLayerEl.innerHTML = '';
        dragLayerEl.appendChild(ghost);
        dragState.ghostEl = ghost;
        if (dragState.originEl) dragState.originEl.style.visibility = 'hidden';
      }
      if (dragState.dragging && dragState.ghostEl) {
        const gx = ev.clientX - dragState.stageLeft - dragState.offsetX;
        const gy = ev.clientY - dragState.stageTop - dragState.offsetY;
        dragState.ghostEl.style.transform = 'translate3d(' + gx + 'px,' + gy + 'px,0) scale(1.06)';
      }
    }

    function onPointerUp(ev) {
      if (!dragState || ev.pointerId !== dragState.pointerId) return;
      const ds = dragState;
      const wasDragging = ds.dragging;
      clearDrag();

      if (wasDragging) {
        // Leia sihtpesa
        const slotNodes = slotsEl.querySelectorAll('[data-bq-slot]');
        for (let i = 0; i < slotNodes.length; i += 1) {
          const r = slotNodes[i].getBoundingClientRect();
          if (ev.clientX >= r.left - 8 && ev.clientX <= r.right + 8 && ev.clientY >= r.top - 10 && ev.clientY <= r.bottom + 10) {
            const targetIdx = Number(slotNodes[i].getAttribute('data-bq-slot'));
            if (ds.fromZone === 'bank') {
              placeBankCardToSlot(ds.cardId, targetIdx);
            } else {
              swapSlots(ds.slotIdx, targetIdx);
            }
            return;
          }
        }
        // Kui lohistati lausealuselt tagasi panka
        if (ds.fromZone === 'slot') {
          const br = bankEl.getBoundingClientRect();
          if (ev.clientY >= br.top - 12) {
            removeSlotCard(ds.slotIdx);
            return;
          }
        }
        render();
        return;
      }

      // Klõps / puudutus
      if (ds.fromZone === 'bank') {
        placeBankCardToSlot(ds.cardId);
      } else if (ds.fromZone === 'slot') {
        removeSlotCard(ds.slotIdx);
      }
    }

    function onRootClick(ev) {
      if (destroyed) return;
      if (ev.target.closest('[data-bq-undo]')) { undoLastPlaced(); return; }
      if (ev.target.closest('[data-bq-clear]')) { clearAllSlots(); return; }
      if (ev.target.closest('[data-bq-next]')) {
        if (roundIdx + 1 < ROUNDS.length) loadRound(roundIdx + 1);
        return;
      }
      if (ev.target.closest('[data-bq-restart]')) { reset(); return; }
      if (ev.target.closest('[data-bq-continue]')) {
        const payload = buildResultPayload();
        Core.emit(container, 'submit', payload, opts.onSubmit);
        if (typeof opts.onContinue === 'function') {
          try { opts.onContinue(payload); } catch (_) {}
        }
      }
    }

    rootEl.addEventListener('click', onRootClick);
    stageEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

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

    loadRound(0);

    return {
      reset: reset,
      forceWin: forceWin,
      getState: buildResultPayload,
      destroy: function () {
        if (destroyed) return;
        destroyed = true;
        clearTimers();
        clearDrag();
        if (panelExitObs) {
          try { panelExitObs.disconnect(); } catch (_) {}
          panelExitObs = null;
        }
        rootEl.removeEventListener('click', onRootClick);
        stageEl.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
        container.innerHTML = '';
        Core.emit(container, 'close', { module: 'bookquote-game' }, opts.onClose);
      }
    };
  }

  AdModules.BookQuoteGame = Object.freeze({
    mount: mount,
    ROUNDS: ROUNDS
  });
})(window);
