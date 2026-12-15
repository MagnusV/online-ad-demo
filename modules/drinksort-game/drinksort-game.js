/**
 * AdModules.DrinkSortGame — iseseisev "Joogi sorteerimine / valamine" minimäng
 * Kihilised joogipudelid: vali pudel ja vala sama maitsega kihid ühte anumasse.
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
    }
  };

  const CAPACITY = 4;
  const FLAVORS = Object.freeze([
    { id: 'mango', label: 'Mango', hex: '#ffa51f' },
    { id: 'berry', label: 'Mustikas', hex: '#5a48c8' },
    { id: 'mint', label: 'Laim-münt', hex: '#7cc43f' },
    { id: 'cherry', label: 'Kirss', hex: '#e8325d' }
  ]);

  const LB_KEY = 'ad_drinksort_lb_v1';
  const DEFAULT_LB = Object.freeze([
    { name: 'Sandra L.', score: 960, timeSec: 18 },
    { name: 'Romet K.', score: 880, timeSec: 24 },
    { name: 'Kärt V.', score: 810, timeSec: 31 },
    { name: 'Mihkel A.', score: 730, timeSec: 39 },
    { name: 'Oskar T.', score: 650, timeSec: 47 }
  ]);

  function escHtml(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function loadLeaderboard() {
    try {
      const raw = window.localStorage && window.localStorage.getItem(LB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof Core.sanitizeLeaderboardRows === 'function') {
          return Core.sanitizeLeaderboardRows(parsed, DEFAULT_LB, 8);
        }
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch (_) {}
    return DEFAULT_LB.map(function (r) { return Object.assign({}, r); });
  }

  function saveLeaderboard(rows) {
    try {
      if (window.localStorage) {
        window.localStorage.setItem(LB_KEY, JSON.stringify(rows.slice(0, 8)));
      }
    } catch (_) {}
  }

  function isBottleComplete(bottle) {
    if (!bottle || bottle.length !== CAPACITY) return false;
    const first = bottle[0];
    for (let i = 1; i < bottle.length; i += 1) {
      if (bottle[i] !== first) return false;
    }
    return true;
  }

  function isPuzzleSolved(bottles) {
    for (let i = 0; i < bottles.length; i += 1) {
      const b = bottles[i];
      if (b.length > 0 && !isBottleComplete(b)) return false;
    }
    return true;
  }

  function generateBottles(flavorCount) {
    const count = flavorCount === 4 ? 4 : 3;
    const activeFlavors = FLAVORS.slice(0, count);
    const pool = [];
    for (let i = 0; i < activeFlavors.length; i += 1) {
      for (let k = 0; k < CAPACITY; k += 1) {
        pool.push(activeFlavors[i].id);
      }
    }

    let bottles = [];
    for (let attempt = 0; attempt < 24; attempt += 1) {
      for (let i = pool.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = pool[i];
        pool[i] = pool[j];
        pool[j] = tmp;
      }
      bottles = [];
      let anySolved = false;
      for (let b = 0; b < count; b += 1) {
        const slice = pool.slice(b * CAPACITY, (b + 1) * CAPACITY);
        if (isBottleComplete(slice)) anySolved = true;
        bottles.push(slice);
      }
      if (!anySolved) break;
    }

    // 2 tühja anumat garanteerivad alati lahenduvuse
    bottles.push([]);
    bottles.push([]);
    return bottles;
  }

  function canPour(bottles, fromIdx, toIdx) {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return false;
    const src = bottles[fromIdx];
    const dst = bottles[toIdx];
    if (!src || !dst || src.length === 0 || dst.length >= CAPACITY) return false;
    if (dst.length === 0) return true;
    return src[src.length - 1] === dst[dst.length - 1];
  }

  function spawnConfetti(containerEl) {
    if (!containerEl || typeof window.requestAnimationFrame !== 'function') return null;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;

    const canvas = document.createElement('canvas');
    canvas.className = 'pm-kohuke-confetti';
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:30;';
    containerEl.appendChild(canvas);

    const ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) {
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      return null;
    }

    const rect = containerEl.getBoundingClientRect ? containerEl.getBoundingClientRect() : { width: 320, height: 320 };
    canvas.width = Math.max(1, rect.width || 320);
    canvas.height = Math.max(1, rect.height || 320);

    const palette = ['#f59e0b', '#1d4ed8', '#16a34a', '#dc2626', '#38bdf8', '#fffbeb'];
    const items = [];
    for (let i = 0; i < 46; i += 1) {
      items.push({
        x: Math.random() * canvas.width,
        y: -20 - Math.random() * canvas.height * 0.4,
        vx: (Math.random() - 0.5) * 2.2,
        vy: 2.3 + Math.random() * 3.3,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.16,
        phase: Math.random() * Math.PI * 2,
        color: palette[i % palette.length]
      });
    }

    const start = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    let rafId = 0;
    let stopped = false;

    function cleanup() {
      if (stopped) return;
      stopped = true;
      if (rafId && typeof window.cancelAnimationFrame === 'function') window.cancelAnimationFrame(rafId);
      rafId = 0;
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    }

    function frame(now) {
      if (stopped) return;
      const elapsed = now - start;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = 1;
      let visible = false;
      const limit = canvas.height + 40;
      for (let i = 0; i < items.length; i += 1) {
        const p = items[i];
        p.x += p.vx + Math.sin(now * 0.004 + p.phase) * 0.6;
        p.y += p.vy;
        p.rot += p.vRot;
        if (p.y <= limit) visible = true;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        const flip = Math.max(0.25, Math.abs(Math.cos(p.rot * 1.4)));
        ctx.fillRect(-p.w / 2, (-p.h * flip) / 2, p.w, p.h * flip);
        ctx.restore();
      }
      if (visible && elapsed < 6500) rafId = window.requestAnimationFrame(frame);
      else cleanup();
    }

    rafId = window.requestAnimationFrame(frame);
    return cleanup;
  }

  function mount(target, options) {
    const containerEl = Core.resolveContainer(target);
    if (!containerEl) return null;

    const opts = options || {};
    const panelHost = containerEl.closest ? containerEl.closest('.pm-gm-panel--drinksort') : null;
    let flavorCount = Number(opts.flavorCount) === 4 ? 4 : 3;
    let bottles = generateBottles(flavorCount);
    let selectedIdx = -1;
    let pouringFrom = -1;
    let pouringDir = '';
    let receivingIdx = -1;
    let freshCount = 0;
    let invalidIdx = -1;
    let history = [];
    let awardedFlavors = {};
    let score = 0;
    let displayedScore = 0;
    let moves = 0;
    let roundStartTs = 0;
    let elapsedSec = 0;
    let endPhase = 'play'; // 'play' | 'win-score' | 'leaderboard'
    let savedName = '';
    let addedToBoard = false;
    let clockId = null;
    let scoreRafId = null;
    let pourTimer = null;
    let invalidTimer = null;
    let winTimer = null;
    let stopConfettiFn = null;
    let sessionSeq = 0;
    let destroyed = false;

    function formatClock(sec) {
      const s = Math.max(0, Math.floor(sec || 0));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
    }

    function stopClock() {
      if (clockId) {
        clearInterval(clockId);
        clockId = null;
      }
    }

    function stopScoreRoll() {
      if (scoreRafId && typeof window.cancelAnimationFrame === 'function') window.cancelAnimationFrame(scoreRafId);
      scoreRafId = null;
    }

    function clearTimers() {
      stopClock();
      stopScoreRoll();
      if (pourTimer) {
        clearTimeout(pourTimer);
        pourTimer = null;
      }
      if (invalidTimer) {
        clearTimeout(invalidTimer);
        invalidTimer = null;
      }
      if (winTimer) {
        clearTimeout(winTimer);
        winTimer = null;
      }
      if (typeof stopConfettiFn === 'function') {
        stopConfettiFn();
        stopConfettiFn = null;
      }
    }

    function paintClock() {
      const el = containerEl.querySelector('[data-ds-time]');
      if (el) el.textContent = formatClock(elapsedSec);
    }

    function startClockIfNeeded() {
      if (destroyed || roundStartTs > 0) return;
      roundStartTs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      const sid = sessionSeq;
      stopClock();
      clockId = setInterval(function () {
        if (destroyed || sid !== sessionSeq) {
          stopClock();
          return;
        }
        const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        const nextSec = Math.floor((now - roundStartTs) / 1000);
        if (nextSec !== elapsedSec) {
          elapsedSec = nextSec;
          paintClock();
        }
      }, 250);
    }

    function animateScoreRoll(targetScore) {
      stopScoreRoll();
      const el = containerEl.querySelector('[data-ds-score]');
      const startVal = displayedScore;
      const endVal = Math.max(0, Math.round(Number(targetScore) || 0));
      if (!el || startVal === endVal || typeof window.requestAnimationFrame !== 'function') {
        displayedScore = endVal;
        if (el) el.textContent = endVal + ' pt';
        return;
      }
      const sid = sessionSeq;
      const startTime = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      function step(now) {
        if (destroyed || sid !== sessionSeq) {
          scoreRafId = null;
          return;
        }
        const t = Math.min(1, Math.max(0, (now - startTime) / 280));
        const cur = Math.round(startVal + (endVal - startVal) * (1 - Math.pow(1 - t, 3)));
        displayedScore = cur;
        el.textContent = cur + ' pt';
        if (t < 1) scoreRafId = window.requestAnimationFrame(step);
        else {
          displayedScore = endVal;
          el.textContent = endVal + ' pt';
          scoreRafId = null;
        }
      }
      scoreRafId = window.requestAnimationFrame(step);
    }

    function spawnFloat(delta) {
      const wrap = containerEl.querySelector('[data-ds-score-wrap]');
      if (!wrap || !delta) return;
      const badge = document.createElement('span');
      badge.className = 'pm-score-float ' + (delta > 0 ? 'pm-score-float--plus' : 'pm-score-float--minus');
      badge.textContent = (delta > 0 ? '+' : '') + delta;
      wrap.appendChild(badge);
      if (typeof badge.addEventListener === 'function') {
        badge.addEventListener('animationend', function () {
          if (badge.parentNode) badge.parentNode.removeChild(badge);
        }, { once: true });
      }
    }

    function buildResult() {
      const code = score >= 850 ? 'JOOK25' : (score >= 620 ? 'JOOK15' : 'JOOK10');
      return {
        module: 'drinksort-game',
        flavorCount: flavorCount,
        score: score,
        moves: moves,
        elapsedSec: elapsedSec,
        completed: endPhase !== 'play',
        rewardCode: code
      };
    }

    function transitionToEnd() {
      if (destroyed) return;
      stopClock();
      const stageEl = containerEl.querySelector('[data-ds-stage]');
      const footEl = containerEl.querySelector('[data-ds-footer]');
      if (stageEl) stageEl.classList.add('is-exiting-to-end');
      if (footEl) footEl.classList.add('is-exiting-to-end');

      if (typeof stopConfettiFn === 'function') stopConfettiFn();
      stopConfettiFn = spawnConfetti(panelHost || containerEl);

      const sid = sessionSeq;
      if (winTimer) clearTimeout(winTimer);
      winTimer = setTimeout(function () {
        winTimer = null;
        if (destroyed || sid !== sessionSeq) return;
        if (stageEl) stageEl.classList.remove('is-exiting-to-end');
        if (footEl) footEl.classList.remove('is-exiting-to-end');
        endPhase = 'win-score';
        renderEndOverlay();
      }, 250);
    }

    function renderBottles() {
      const host = containerEl.querySelector('[data-ds-bottles]');
      if (!host) return;

      const html = bottles.map(function (bottle, idx) {
        const complete = isBottleComplete(bottle);
        const isSelected = idx === selectedIdx;
        const isPouring = idx === pouringFrom;
        const isReceiving = idx === receivingIdx;
        const isInvalid = idx === invalidIdx;
        const isTargetHint = selectedIdx !== -1 && idx !== selectedIdx && canPour(bottles, selectedIdx, idx);

        const cls = [
          'pm-ds-bottle-btn',
          isSelected ? 'is-selected' : '',
          isPouring && pouringDir ? ('is-pouring-' + pouringDir) : '',
          isReceiving ? 'is-receiving' : '',
          isInvalid ? 'is-invalid' : '',
          isTargetHint ? 'is-target-hint' : '',
          complete ? 'is-complete' : ''
        ].filter(Boolean).join(' ');

        const layersHtml = bottle.map(function (flavorId, lIdx) {
          const isFresh = isReceiving && lIdx >= bottle.length - freshCount;
          return '<span class="pm-ds-layer pm-ds-layer--' + flavorId + (isFresh ? ' is-fresh' : '') + '"></span>';
        }).join('');

        return (
          '<button type="button" class="' + cls + '" data-ds-bottle="' + idx + '" aria-label="Tops ' + (idx + 1) + '">' +
            (complete ? '<span class="pm-ds-complete-badge" aria-hidden="true">✓</span>' : '') +
            '<span class="pm-ds-neck" aria-hidden="true"></span>' +
            '<span class="pm-ds-glass">' + layersHtml + '</span>' +
          '</button>'
        );
      }).join('');

      host.innerHTML = html;

      host.querySelectorAll('[data-ds-bottle]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          handleBottleClick(Number(btn.getAttribute('data-ds-bottle')));
        });
      });

      const undoBtn = containerEl.querySelector('[data-ds-undo]');
      if (undoBtn) undoBtn.disabled = history.length === 0 || endPhase !== 'play';
    }

    function executePour(fromIdx, toIdx) {
      const src = bottles[fromIdx];
      const dst = bottles[toIdx];
      const color = src[src.length - 1];
      let moved = 0;

      const prevBottles = bottles.map(function (b) { return b.slice(); });
      const prevAwarded = Object.assign({}, awardedFlavors);
      const prevScore = score;

      while (src.length > 0 && src[src.length - 1] === color && dst.length < CAPACITY) {
        dst.push(src.pop());
        moved += 1;
      }

      if (moved === 0) return;

      moves += 1;
      let delta = dst.length > moved ? 25 : 10;
      if (isBottleComplete(dst) && !awardedFlavors[color]) {
        awardedFlavors[color] = true;
        delta += 120;
      }

      history.push({
        bottles: prevBottles,
        awardedFlavors: prevAwarded,
        score: prevScore
      });

      score += delta;
      selectedIdx = -1;
      pouringFrom = fromIdx;
      pouringDir = toIdx >= fromIdx ? 'right' : 'left';
      receivingIdx = toIdx;
      freshCount = moved;

      renderBottles();
      animateScoreRoll(score);
      spawnFloat(delta);
      Core.emit(containerEl, 'scorechange', { module: 'drinksort-game', score: score, delta: delta }, opts.onScoreChange);

      const sid = sessionSeq;
      if (pourTimer) clearTimeout(pourTimer);
      pourTimer = setTimeout(function () {
        pourTimer = null;
        if (destroyed || sid !== sessionSeq) return;
        pouringFrom = -1;
        pouringDir = '';
        receivingIdx = -1;
        freshCount = 0;
        renderBottles();
      }, 220);

      if (isPuzzleSolved(bottles)) {
        stopClock();
        if (roundStartTs > 0) {
          const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
          elapsedSec = Math.max(elapsedSec, Math.floor((now - roundStartTs) / 1000));
          paintClock();
        }
        const winBonus = Math.max(200, 500 - elapsedSec * 4);
        score += winBonus;
        spawnFloat(winBonus);
        animateScoreRoll(score);
        Core.emit(containerEl, 'scorechange', { module: 'drinksort-game', score: score, delta: winBonus }, opts.onScoreChange);
        Core.emit(containerEl, 'complete', buildResult(), opts.onComplete);
        transitionToEnd();
      }
    }

    function handleBottleClick(idx) {
      if (destroyed || endPhase !== 'play') return;
      if (idx < 0 || idx >= bottles.length) return;

      startClockIfNeeded();

      if (selectedIdx === -1) {
        if (bottles[idx].length === 0 || isBottleComplete(bottles[idx])) return;
        selectedIdx = idx;
        renderBottles();
        return;
      }

      if (selectedIdx === idx) {
        selectedIdx = -1;
        renderBottles();
        return;
      }

      if (canPour(bottles, selectedIdx, idx)) {
        executePour(selectedIdx, idx);
        return;
      }

      // Vale sihtpudel: kiire raputus + kui sihtpudelis on jooki, vali hoopis see
      invalidIdx = idx;
      selectedIdx = -1;
      renderBottles();
      const sid = sessionSeq;
      if (invalidTimer) clearTimeout(invalidTimer);
      invalidTimer = setTimeout(function () {
        invalidTimer = null;
        if (destroyed || sid !== sessionSeq) return;
        invalidIdx = -1;
        renderBottles();
      }, 230);
    }

    function handleUndo() {
      if (destroyed || endPhase !== 'play' || history.length === 0) return;
      const prev = history.pop();
      bottles = prev.bottles;
      awardedFlavors = prev.awardedFlavors;
      const delta = prev.score - score;
      score = prev.score;
      selectedIdx = -1;
      pouringFrom = -1;
      receivingIdx = -1;
      freshCount = 0;
      renderBottles();
      animateScoreRoll(score);
      if (delta !== 0) {
        Core.emit(containerEl, 'scorechange', { module: 'drinksort-game', score: score, delta: delta }, opts.onScoreChange);
      }
    }

    function buildBoardRows() {
      const base = loadLeaderboard().filter(function (r) { return !r.isYou; });
      const merged = base.concat([{ name: savedName || 'Sina', score: score, timeSec: elapsedSec, isYou: true }]);
      merged.sort(function (a, b) {
        if (b.score !== a.score) return b.score - a.score;
        return (a.timeSec || 0) - (b.timeSec || 0);
      });
      return merged.slice(0, 5);
    }

    function renderEndOverlay() {
      if (destroyed) return;
      const stageEl = containerEl.querySelector('[data-ds-stage]');
      const footEl = containerEl.querySelector('[data-ds-footer]');
      const endStage = containerEl.querySelector('[data-ds-end-stage]');
      if (!endStage) return;

      if (endPhase === 'play') {
        endStage.setAttribute('hidden', '');
        endStage.innerHTML = '';
        if (stageEl) stageEl.removeAttribute('hidden');
        if (footEl) footEl.removeAttribute('hidden');
        return;
      }

      if (stageEl) stageEl.setAttribute('hidden', '');
      if (footEl) footEl.setAttribute('hidden', '');
      endStage.removeAttribute('hidden');

      const res = buildResult();
      const timeStr = formatClock(elapsedSec);

      if (endPhase === 'win-score') {
        endStage.innerHTML =
          '<div class="pm-memo-end-card">' +
            '<h4 class="pm-memo-end-title">Joogid sorteeritud!</h4>' +
            '<div class="pm-memo-end-score">' + res.score + ' pt</div>' +
            '<div class="pm-memo-end-meta">' +
              '<span class="pm-memo-end-pill">' + flavorCount + ' maitset</span>' +
              '<span class="pm-memo-end-pill">Valamisi: ' + res.moves + '</span>' +
              '<span class="pm-memo-end-pill">Aeg: ' + timeStr + '</span>' +
            '</div>' +
            '<div class="pm-memo-end-actions">' +
              '<button type="button" class="pm-ds-cta" data-ds-to-board>Edetabel</button>' +
              '<button type="button" class="pm-ds-reset" data-ds-end-restart>Mängi uuesti</button>' +
            '</div>' +
          '</div>';

        const toBoard = endStage.querySelector('[data-ds-to-board]');
        if (toBoard) {
          toBoard.addEventListener('click', function () {
            endPhase = 'leaderboard';
            renderEndOverlay();
          });
        }
        const rest = endStage.querySelector('[data-ds-end-restart]');
        if (rest) rest.addEventListener('click', reset);
        return;
      }

      const rowsHtml = buildBoardRows().map(function (r, idx) {
        return (
          '<tr class="' + (r.isYou ? 'is-you' : '') + '">' +
            '<td>#' + (idx + 1) + '</td>' +
            '<td>' + escHtml(r.name) + (r.isYou ? ' (Sina)' : '') + '</td>' +
            '<td>' + r.score + ' pt</td>' +
            '<td>' + formatClock(r.timeSec) + '</td>' +
          '</tr>'
        );
      }).join('');

      endStage.innerHTML =
        '<div class="pm-memo-end-card">' +
          '<h4 class="pm-memo-end-title">Võitsid!</h4>' +
          '<div class="pm-memo-end-meta">' +
            '<span class="pm-memo-end-pill">' + res.score + ' pt</span>' +
            '<span class="pm-memo-end-pill">Aeg: ' + timeStr + '</span>' +
            '<span class="pm-memo-end-pill">Kood: ' + res.rewardCode + '</span>' +
          '</div>' +
          (!addedToBoard
            ? '<form class="pm-memo-lb-form" data-ds-lb-form>' +
                '<input type="text" class="pm-memo-lb-input" data-ds-lb-name value="' + escHtml(savedName) + '" placeholder="Sinu nimi" maxlength="24" aria-label="Sinu nimi" />' +
                '<button type="submit" class="pm-memo-lb-add">Lisa edetabelisse</button>' +
              '</form>'
            : '') +
          '<table class="pm-memo-lb-table" aria-label="Edetabel">' +
            '<thead><tr><th>Koht</th><th>Osaleja</th><th>Skoor</th><th>Aeg</th></tr></thead>' +
            '<tbody>' + rowsHtml + '</tbody>' +
          '</table>' +
          '<div class="pm-memo-end-actions">' +
            '<button type="button" class="pm-ds-reset" data-ds-end-restart>Mängi uuesti</button>' +
            '<button type="button" class="pm-ds-cta" data-ds-end-continue>Jätka</button>' +
          '</div>' +
        '</div>';

      const form = endStage.querySelector('[data-ds-lb-form]');
      if (form) {
        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          const input = form.querySelector('[data-ds-lb-name]');
          savedName = (input ? String(input.value || '').trim() : '') || 'Sina';
          addedToBoard = true;
          saveLeaderboard(buildBoardRows());
          renderEndOverlay();
        });
      }
      const rest = endStage.querySelector('[data-ds-end-restart]');
      if (rest) rest.addEventListener('click', reset);
      const cont = endStage.querySelector('[data-ds-end-continue]');
      if (cont) {
        cont.addEventListener('click', function () {
          clearTimers();
          const result = buildResult();
          if (typeof opts.onContinue === 'function') opts.onContinue(result);
          Core.emit(containerEl, 'continue', { module: 'drinksort-game', result: result });
        });
      }
    }

    function renderShell() {
      if (destroyed) return;
      const legendHtml = FLAVORS.slice(0, flavorCount).map(function (fl) {
        return (
          '<span class="pm-ds-legend-pill">' +
            '<i class="pm-ds-legend-dot" style="background:' + fl.hex + ';"></i>' +
            fl.label +
          '</span>'
        );
      }).join('');

      containerEl.innerHTML =
        '<div class="pm-ds-root">' +
          '<div class="gu-head">' +
            '<h3 class="gu-title">' + (opts.title || 'Sorteeri smuutid') + '</h3>' +
            '<span class="gu-stat"><span class="pm-kohuke-score-wrap" data-ds-score-wrap><strong data-ds-score>0 pt</strong></span><span data-ds-time>00:00</span></span>' +
          '</div>' +
          '<p class="gu-hint">Vala nii, et igas topsis oleks üks maitse</p>' +
          '<div class="pm-ds-stage" data-ds-stage>' +
            '<div class="pm-ds-bottles" data-ds-bottles></div>' +
            '<div class="pm-ds-legend">' + legendHtml + '</div>' +
          '</div>' +
          '<div class="pm-memo-end-stage" data-ds-end-stage hidden></div>' +
          '<div class="pm-ds-foot" data-ds-footer>' +
            '<div class="gu-bar">' +
              '<div class="gu-seg" role="group" aria-label="Raskus">' +
                '<button type="button" class="' + (flavorCount === 3 ? 'is-active' : '') + '" data-ds-flavors="3">3 maitset</button>' +
                '<button type="button" class="' + (flavorCount === 4 ? 'is-active' : '') + '" data-ds-flavors="4">4 maitset</button>' +
              '</div>' +
              '<button type="button" class="gu-btn" data-ds-undo disabled>Tagasi</button>' +
              '<button type="button" class="gu-btn" data-ds-restart title="Uus mäng" aria-label="Uus mäng"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.500 12a7.500 7.500 0 1 1-2.200-5.300L19.500 9M19.500 4.500V9H15"/></svg></button>' +
            '</div>' +
            '<div class="gu-foot"><button type="button" class="gu-link" data-ds-continue>Vaata vormi</button></div>' +
          '</div>' +
        '</div>';

      containerEl.querySelectorAll('[data-ds-flavors]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const next = Number(btn.getAttribute('data-ds-flavors')) === 4 ? 4 : 3;
          if (next === flavorCount) return;
          flavorCount = next;
          reset();
        });
      });

      const undoBtn = containerEl.querySelector('[data-ds-undo]');
      if (undoBtn) undoBtn.addEventListener('click', handleUndo);

      const contBtn = containerEl.querySelector('[data-ds-continue]');
      if (contBtn) {
        contBtn.addEventListener('click', function () {
          clearTimers();
          const res = buildResult();
          if (typeof opts.onContinue === 'function') opts.onContinue(res);
          Core.emit(containerEl, 'continue', { module: 'drinksort-game', result: res });
        });
      }

      const restBtn = containerEl.querySelector('[data-ds-restart]');
      if (restBtn) restBtn.addEventListener('click', reset);

      renderBottles();
    }

    function forceWin() {
      if (destroyed || endPhase !== 'play') return;
      clearTimers();
      const solved = [];
      for (let i = 0; i < flavorCount; i += 1) {
        const fid = FLAVORS[i].id;
        solved.push([fid, fid, fid, fid]);
        awardedFlavors[fid] = true;
      }
      solved.push([]);
      solved.push([]);
      bottles = solved;
      selectedIdx = -1;
      pouringFrom = -1;
      receivingIdx = -1;
      moves = Math.max(moves, flavorCount * 3);
      elapsedSec = Math.max(elapsedSec, 19);
      score = Math.max(score, 910);
      displayedScore = score;
      paintClock();
      renderBottles();
      animateScoreRoll(score);
      Core.emit(containerEl, 'scorechange', { module: 'drinksort-game', score: score, delta: score }, opts.onScoreChange);
      Core.emit(containerEl, 'complete', buildResult(), opts.onComplete);
      transitionToEnd();
    }

    function reset() {
      if (destroyed) return;
      sessionSeq += 1;
      clearTimers();
      bottles = generateBottles(flavorCount);
      selectedIdx = -1;
      pouringFrom = -1;
      pouringDir = '';
      receivingIdx = -1;
      freshCount = 0;
      invalidIdx = -1;
      history = [];
      awardedFlavors = {};
      score = 0;
      displayedScore = 0;
      moves = 0;
      roundStartTs = 0;
      elapsedSec = 0;
      endPhase = 'play';
      addedToBoard = false;
      renderShell();
      Core.emit(containerEl, 'scorechange', { module: 'drinksort-game', score: 0, delta: 0 }, opts.onScoreChange);
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      sessionSeq += 1;
      clearTimers();
      if (containerEl) containerEl.innerHTML = '';
      Core.emit(containerEl, 'close', { module: 'drinksort-game' }, opts.onClose);
    }

    renderShell();

    return {
      forceWin: forceWin,
      reset: reset,
      destroy: destroy,
      getState: function () { return buildResult(); }
    };
  }

  AdModules.DrinkSortGame = Object.freeze({
    mount: mount
  });
})(window);
