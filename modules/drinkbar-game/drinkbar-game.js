/**
 * AdModules.DrinkBarGame — iseseisev "Joogibaar (Klientide tellimused)" minimäng
 * Blenderi brändist inspireeritud smuutimenüü (6 smuutit, 18 koostisosa), skoor, ajakiht ja üldtabel.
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

  const RASPBERRY_SVG =
    '<svg viewBox="0 0 16 16" aria-hidden="true">' +
      '<circle cx="6" cy="6" r="2.6" fill="#be123c"/><circle cx="10" cy="6" r="2.6" fill="#e11d48"/>' +
      '<circle cx="5" cy="9.5" r="2.6" fill="#e11d48"/><circle cx="8" cy="9.5" r="2.8" fill="#be123c"/>' +
      '<circle cx="11" cy="9.5" r="2.6" fill="#e11d48"/><circle cx="8" cy="12.5" r="2.5" fill="#9f1239"/>' +
      '<path d="M6 3.2 L8 1.4 L10 3.2" fill="none" stroke="#16a34a" stroke-width="1.6" stroke-linecap="round"/>' +
    '</svg>';

  const PITAYA_SVG =
    '<svg viewBox="0 0 16 16" aria-hidden="true">' +
      '<circle cx="8" cy="8" r="6.8" fill="#ec4899" stroke="#be185d" stroke-width="1.2"/>' +
      '<circle cx="8" cy="8" r="4.8" fill="#fbcfe8"/>' +
      '<circle cx="6.2" cy="6.6" r="0.8" fill="#1e293b"/><circle cx="9.6" cy="6.4" r="0.8" fill="#1e293b"/>' +
      '<circle cx="7.9" cy="8.4" r="0.8" fill="#1e293b"/><circle cx="6.5" cy="10" r="0.8" fill="#1e293b"/>' +
      '<circle cx="9.8" cy="9.7" r="0.8" fill="#1e293b"/>' +
    '</svg>';

  const INGREDIENTS = Object.freeze([
    { id: 'maasikas', label: 'Maasikas', hex: '#f43f5e', icon: '🍓' },
    { id: 'vaarikas', label: 'Vaarikas', hex: '#be123c', svg: RASPBERRY_SVG, icon: '●' },
    { id: 'mustikas', label: 'Mustikas', hex: '#1d4ed8', icon: '🫐' },
    { id: 'banaan', label: 'Banaan', hex: '#fde047', icon: '🍌' },
    { id: 'mango', label: 'Mango', hex: '#f59e0b', icon: '🥭' },
    { id: 'ananass', label: 'Ananass', hex: '#eab308', icon: '🍍' },
    { id: 'oun', label: 'Õun', hex: '#84cc16', icon: '🍏' },
    { id: 'sidrun', label: 'Sidrun', hex: '#facc15', icon: '🍋' },
    { id: 'apelsinimahl', label: 'Apelsinimahl', hex: '#fb923c', icon: '🍊' },
    { id: 'spinat', label: 'Spinat', hex: '#15803d', icon: '🥬' },
    { id: 'avokaado', label: 'Avokaado', hex: '#4d7c0f', icon: '🥑' },
    { id: 'munt', label: 'Münt', hex: '#10b981', icon: '🌿' },
    { id: 'kookosjook', label: 'Kookosjook', hex: '#f8fafc', icon: '🥥' },
    { id: 'kookospiim', label: 'Kookospiim', hex: '#fef9c3', icon: '🥛' },
    { id: 'kaerapiim', label: 'Kaerapiim', hex: '#fde68a', icon: '🌾' },
    { id: 'kaerahelbed', label: 'Kaerahelbed', hex: '#d6b07a', icon: '🥣' },
    { id: 'kreeka_jogurt', label: 'Kreeka jogurt', hex: '#e2e8f0', icon: '🍦' },
    { id: 'pitaya', label: 'Pitaya pulber', hex: '#ec4899', svg: PITAYA_SVG, icon: '✦' }
  ]);

  function renderIconHtml(ing) {
    if (!ing) return '';
    return '<span class="pm-db-ico" aria-hidden="true">' + (ing.svg || ing.icon || '●') + '</span>';
  }

  const ING_MAP = {};
  INGREDIENTS.forEach(function (ing) { ING_MAP[ing.id] = ing; });

  const BLENDER_LOGO_URL = 'assets/blender/logo.png';
  const ORDERS = Object.freeze([
    {
      id: 1,
      name: 'Barbie',
      accent: '#ec4899',
      image: 'assets/blender/barbie.png',
      refUrl: 'https://blenderjuice.ee/en/product/barbie/',
      ingredients: ['maasikas', 'banaan', 'apelsinimahl', 'oun', 'kookosjook', 'pitaya']
    },
    {
      id: 2,
      name: 'Coco Jumbo',
      accent: '#f59e0b',
      image: 'assets/blender/cocojumbo.png',
      refUrl: 'https://blenderjuice.ee/en/product/coco-jumbo/',
      ingredients: ['mango', 'ananass', 'banaan', 'kookospiim', 'oun']
    },
    {
      id: 3,
      name: 'Tropic Monkeys',
      accent: '#eab308',
      image: 'assets/blender/tropicmonkeys.png',
      refUrl: 'https://blenderjuice.ee/en/product/tropic-monkeys/',
      ingredients: ['mango', 'ananass', 'banaan', 'sidrun', 'oun']
    },
    {
      id: 4,
      name: 'Detox day',
      accent: '#16a34a',
      image: 'assets/blender/detoxday.png',
      refUrl: 'https://blenderjuice.ee/en/product/detox-day/',
      ingredients: ['spinat', 'avokaado', 'munt', 'sidrun', 'banaan', 'oun']
    },
    {
      id: 5,
      name: 'Morning Glory',
      accent: '#4f46e5',
      image: 'assets/blender/morningglory.png',
      refUrl: 'https://blenderjuice.ee/en/product/morning-glory/',
      ingredients: ['mustikas', 'kaerahelbed', 'kreeka_jogurt', 'banaan', 'kaerapiim']
    },
    {
      id: 6,
      name: 'Minty Hug',
      accent: '#be123c',
      image: 'assets/blender/mintyhug.png',
      refUrl: 'https://blenderjuice.ee/en/product/minty-hug/',
      ingredients: ['vaarikas', 'mustikas', 'munt', 'banaan', 'oun']
    }
  ]);

  const LB_KEY = 'ad_drinkbar_lb_v2';
  const DEFAULT_LB = Object.freeze([
    { name: 'Sandra L.', score: 1720, timeSec: 28 },
    { name: 'Kärt V.', score: 1580, timeSec: 35 },
    { name: 'Romet K.', score: 1440, timeSec: 42 },
    { name: 'Mihkel A.', score: 1310, timeSec: 51 },
    { name: 'Oskar T.', score: 1150, timeSec: 60 }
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

  function compareRecipe(pickedList, targetList) {
    let missing = 0;
    let extra = 0;
    for (let i = 0; i < targetList.length; i += 1) {
      if (pickedList.indexOf(targetList[i]) === -1) missing += 1;
    }
    for (let j = 0; j < pickedList.length; j += 1) {
      if (targetList.indexOf(pickedList[j]) === -1) extra += 1;
    }
    return { exact: missing === 0 && extra === 0, missing: missing, extra: extra };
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

    const palette = ['#ec4899', '#f59e0b', '#1d4ed8', '#10b981', '#38bdf8', '#fffbeb'];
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
    const orders = Array.isArray(opts.orders) && opts.orders.length ? opts.orders : ORDERS;
    const panelHost = containerEl.closest ? containerEl.closest('.pm-gm-panel--drinkbar') : null;

    let orderIdx = 0;
    let cupItems = [];
    let orderStartTs = 0;
    let score = 0;
    let displayedScore = 0;
    let servedCount = 0;
    let mistakes = 0;
    let roundStartTs = 0;
    let elapsedSec = 0;
    let endPhase = 'play'; // 'play' | 'win-score' | 'leaderboard'
    let savedName = '';
    let addedToBoard = false;

    let clockId = null;
    let scoreRafId = null;
    let streamTimer = null;
    let nextOrderTimer = null;
    let wrongTimer = null;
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
      if (streamTimer) {
        clearTimeout(streamTimer);
        streamTimer = null;
      }
      if (nextOrderTimer) {
        clearTimeout(nextOrderTimer);
        nextOrderTimer = null;
      }
      if (wrongTimer) {
        clearTimeout(wrongTimer);
        wrongTimer = null;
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
      const el = containerEl.querySelector('[data-db-time]');
      if (el) el.textContent = formatClock(elapsedSec);
    }

    function startClockIfNeeded() {
      if (destroyed || roundStartTs > 0) return;
      const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      roundStartTs = now;
      if (!orderStartTs) orderStartTs = now;
      const sid = sessionSeq;
      stopClock();
      clockId = setInterval(function () {
        if (destroyed || sid !== sessionSeq) {
          stopClock();
          return;
        }
        const curNow = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        const nextSec = Math.floor((curNow - roundStartTs) / 1000);
        if (nextSec !== elapsedSec) {
          elapsedSec = nextSec;
          paintClock();
        }
      }, 250);
    }

    function animateScoreRoll(targetScore) {
      stopScoreRoll();
      const el = containerEl.querySelector('[data-db-score]');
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
      const wrap = containerEl.querySelector('[data-db-score-wrap]');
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

    function setStatus(msg) {
      const el = containerEl.querySelector('[data-db-status]');
      if (el) el.textContent = msg || '';
    }

    function flashStream(colorHex) {
      const streamEl = containerEl.querySelector('[data-db-stream]');
      if (!streamEl) return;
      streamEl.style.background = colorHex;
      streamEl.classList.add('is-active');
      const sid = sessionSeq;
      if (streamTimer) clearTimeout(streamTimer);
      streamTimer = setTimeout(function () {
        streamTimer = null;
        if (destroyed || sid !== sessionSeq) return;
        streamEl.classList.remove('is-active');
      }, 190);
    }

    function renderCupLayersHtml(ids) {
      return (ids || []).map(function (id) {
        const ing = ING_MAP[id];
        const bg = ing ? ing.hex : '#38bdf8';
        return '<span class="pm-db-layer" style="background:' + bg + ';" title="' + escHtml(ing ? ing.label : id) + '">' + renderIconHtml(ing) + '</span>';
      }).join('');
    }

    function syncOrderAndCupDom() {
      const current = orders[orderIdx] || orders[0];
      const cupEl = containerEl.querySelector('[data-db-cup]');
      const targetCupEl = containerEl.querySelector('[data-db-target-cup]');
      const targetWrapEl = containerEl.querySelector('[data-db-target-wrap]');
      const targetImgEl = containerEl.querySelector('[data-db-target-img]');
      const orderCardEl = containerEl.querySelector('[data-db-order-card]');
      const orderPill = containerEl.querySelector('[data-db-order-pill]');
      const orderName = containerEl.querySelector('[data-db-order-name]');
      const reqList = containerEl.querySelector('[data-db-req-list]');

      if (orderPill) orderPill.textContent = 'Tellimus #' + current.id + '/' + orders.length;
      if (orderName) orderName.textContent = current.name;
      if (orderCardEl && current.accent) {
        orderCardEl.style.borderColor = current.accent;
      }

      if (cupEl) cupEl.innerHTML = renderCupLayersHtml(cupItems);
      if (targetCupEl) targetCupEl.innerHTML = renderCupLayersHtml(current.ingredients);
      if (targetImgEl && targetWrapEl && current.image) {
        if (targetImgEl.getAttribute('data-src-id') !== String(current.id)) {
          targetWrapEl.classList.remove('is-fallback');
          targetImgEl.classList.remove('is-hidden');
          targetImgEl.setAttribute('data-src-id', String(current.id));
          targetImgEl.src = current.image;
          targetImgEl.alt = current.name;
        }
      }

      if (reqList) {
        reqList.innerHTML = current.ingredients.map(function (id) {
          const ing = ING_MAP[id];
          const matched = cupItems.indexOf(id) !== -1;
          return (
            '<span class="pm-db-req-pill' + (matched ? ' is-matched' : '') + '">' +
              renderIconHtml(ing) +
              (matched ? '✓ ' : '') + escHtml(ing ? ing.label : id) +
            '</span>'
          );
        }).join('');
      }

      containerEl.querySelectorAll('[data-db-ing]').forEach(function (btn) {
        const id = btn.getAttribute('data-db-ing');
        btn.classList.toggle('is-picked', cupItems.indexOf(id) !== -1);
      });
    }

    function toggleIngredient(ingId) {
      if (destroyed || endPhase !== 'play') return;
      const ing = ING_MAP[ingId];
      if (!ing) return;
      startClockIfNeeded();

      const existingIdx = cupItems.indexOf(ingId);
      if (existingIdx !== -1) {
        cupItems.splice(existingIdx, 1);
        setStatus('Eemaldatud: ' + ing.label);
        syncOrderAndCupDom();
        return;
      }

      if (cupItems.length >= 7) {
        setStatus('Tops on täis — eemalda üleliigne või kinnita ✓');
        return;
      }

      cupItems.push(ingId);
      flashStream(ing.hex);
      setStatus('Lisatud: ' + ing.label + ' (' + cupItems.length + ')');
      syncOrderAndCupDom();
    }

    function undoLast() {
      if (destroyed || endPhase !== 'play' || cupItems.length === 0) return;
      const removed = cupItems.pop();
      const ing = ING_MAP[removed];
      setStatus('Tühistatud: ' + (ing ? ing.label : removed));
      syncOrderAndCupDom();
    }

    function clearCup() {
      if (destroyed || endPhase !== 'play') return;
      cupItems = [];
      setStatus('Tops tühjendatud — vali koostisosad uuesti');
      syncOrderAndCupDom();
    }

    function buildResult() {
      const prefix = opts.codePrefix || 'BLENDER';
      const code = prefix + (score >= 1450 ? '25' : (score >= 1050 ? '15' : '10'));
      return {
        module: 'drinkbar-game',
        score: score,
        ordersServed: servedCount,
        mistakes: mistakes,
        elapsedSec: elapsedSec,
        completed: endPhase !== 'play',
        rewardCode: code
      };
    }

    function transitionToEnd() {
      if (destroyed) return;
      stopClock();
      const stageEl = containerEl.querySelector('[data-db-stage]');
      const footEl = containerEl.querySelector('[data-db-footer]');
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

    function handleServe() {
      if (destroyed || endPhase !== 'play') return;
      startClockIfNeeded();

      const current = orders[orderIdx] || orders[0];
      const cupEl = containerEl.querySelector('[data-db-cup]');
      const check = compareRecipe(cupItems, current.ingredients);

      if (check.exact) {
        servedCount += 1;
        const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        const orderSec = orderStartTs ? Math.floor((now - orderStartTs) / 1000) : 8;
        const speedBonus = Math.max(20, 80 - orderSec * 5);
        const delta = 180 + speedBonus;
        score += delta;
        spawnFloat(delta);
        animateScoreRoll(score);
        Core.emit(containerEl, 'scorechange', { module: 'drinkbar-game', score: score, delta: delta }, opts.onScoreChange);
        if (cupEl) cupEl.classList.add('is-ok');
        setStatus(current.name + ' valmis! +' + delta + ' pt');

        const sid = sessionSeq;
        if (nextOrderTimer) clearTimeout(nextOrderTimer);
        nextOrderTimer = setTimeout(function () {
          nextOrderTimer = null;
          if (destroyed || sid !== sessionSeq) return;
          if (cupEl) cupEl.classList.remove('is-ok');
          if (orderIdx + 1 < orders.length) {
            orderIdx += 1;
            cupItems = [];
            orderStartTs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
            setStatus('Järgmine smuuti: ' + orders[orderIdx].name);
            syncOrderAndCupDom();
          } else {
            stopClock();
            if (roundStartTs > 0) {
              const endNow = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
              elapsedSec = Math.max(elapsedSec, Math.floor((endNow - roundStartTs) / 1000));
              paintClock();
            }
            const winBonus = Math.max(150, 360 - elapsedSec * 3);
            score += winBonus;
            spawnFloat(winBonus);
            animateScoreRoll(score);
            Core.emit(containerEl, 'scorechange', { module: 'drinkbar-game', score: score, delta: winBonus }, opts.onScoreChange);
            Core.emit(containerEl, 'complete', buildResult(), opts.onComplete);
            transitionToEnd();
          }
        }, 280);
        return;
      }

      mistakes += 1;
      const penalty = -Math.min(20, score);
      score = Math.max(0, score - 20);
      if (penalty !== 0) {
        spawnFloat(penalty);
        animateScoreRoll(score);
        Core.emit(containerEl, 'scorechange', { module: 'drinkbar-game', score: score, delta: penalty }, opts.onScoreChange);
      }
      setStatus('Kontrolli retsepti: puudu ' + check.missing + ', üle ' + check.extra);
      if (cupEl) {
        cupEl.classList.remove('is-wrong');
        void cupEl.offsetWidth;
        cupEl.classList.add('is-wrong');
      }
      const sid = sessionSeq;
      if (wrongTimer) clearTimeout(wrongTimer);
      wrongTimer = setTimeout(function () {
        wrongTimer = null;
        if (destroyed || sid !== sessionSeq) return;
        if (cupEl) cupEl.classList.remove('is-wrong');
      }, 240);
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
      const stageEl = containerEl.querySelector('[data-db-stage]');
      const footEl = containerEl.querySelector('[data-db-footer]');
      const endStage = containerEl.querySelector('[data-db-end-stage]');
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
            '<h4 class="pm-memo-end-title">Kõik smuutid valmis!</h4>' +
            '<div class="pm-memo-end-score">' + res.score + ' pt</div>' +
            '<div class="pm-memo-end-meta">' +
              '<span class="pm-memo-end-pill">' + res.ordersServed + '/' + orders.length + ' smuutit</span>' +
              '<span class="pm-memo-end-pill">Aeg: ' + timeStr + '</span>' +
            '</div>' +
            '<div class="pm-memo-end-actions">' +
              '<button type="button" class="pm-db-cta" data-db-to-board>Edasi üldtabelisse →</button>' +
              '<button type="button" class="pm-db-reset" data-db-end-restart>Mängi uuesti</button>' +
            '</div>' +
          '</div>';

        const toBoard = endStage.querySelector('[data-db-to-board]');
        if (toBoard) {
          toBoard.addEventListener('click', function () {
            endPhase = 'leaderboard';
            renderEndOverlay();
          });
        }
        const rest = endStage.querySelector('[data-db-end-restart]');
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
            ? '<form class="pm-memo-lb-form" data-db-lb-form>' +
                '<input type="text" class="pm-memo-lb-input" data-db-lb-name value="' + escHtml(savedName) + '" placeholder="Sinu nimi" maxlength="24" aria-label="Sinu nimi" />' +
                '<button type="submit" class="pm-memo-lb-add">Lisa üldtabelisse</button>' +
              '</form>'
            : '') +
          '<table class="pm-memo-lb-table" aria-label="Üldtabel">' +
            '<thead><tr><th>Koht</th><th>Osaleja</th><th>Skoor</th><th>Aeg</th></tr></thead>' +
            '<tbody>' + rowsHtml + '</tbody>' +
          '</table>' +
          '<div class="pm-memo-end-actions">' +
            '<button type="button" class="pm-db-reset" data-db-end-restart>Mängi uuesti</button>' +
            '<button type="button" class="pm-db-cta" data-db-end-continue>Jätka →</button>' +
          '</div>' +
        '</div>';

      const form = endStage.querySelector('[data-db-lb-form]');
      if (form) {
        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          const input = form.querySelector('[data-db-lb-name]');
          savedName = (input ? String(input.value || '').trim() : '') || 'Sina';
          addedToBoard = true;
          saveLeaderboard(buildBoardRows());
          renderEndOverlay();
        });
      }
      const rest = endStage.querySelector('[data-db-end-restart]');
      if (rest) rest.addEventListener('click', reset);
      const cont = endStage.querySelector('[data-db-end-continue]');
      if (cont) {
        cont.addEventListener('click', function () {
          clearTimers();
          const result = buildResult();
          if (typeof opts.onContinue === 'function') opts.onContinue(result);
          Core.emit(containerEl, 'continue', { module: 'drinkbar-game', result: result });
        });
      }
    }

    function renderShell() {
      if (destroyed) return;
      const ingHtml = INGREDIENTS.map(function (ing) {
        return (
          '<button type="button" class="pm-db-ing-btn" data-db-ing="' + ing.id + '" title="' + escHtml(ing.label) + '">' +
            renderIconHtml(ing) +
            '<span class="pm-db-ing-lbl">' + escHtml(ing.label) + '</span>' +
          '</button>'
        );
      }).join('');

      containerEl.innerHTML =
        '<div class="pm-db-root">' +
          '<div class="pm-db-hero">' +
            '<div class="pm-db-brand-ref">' +
              (opts.logoUrl === null ? '' : '<img class="pm-db-brand-logo" data-db-brand-logo src="' + escHtml(opts.logoUrl || BLENDER_LOGO_URL) + '" alt="" decoding="async" />') +
              '<h3 class="pm-db-title">Joogibaar • Smuutid</h3>' +
            '</div>' +
            '<span class="pm-db-sub">Vali retsepti koostisosad topsi ja kinnita tellimus ✓</span>' +
          '</div>' +
          '<div class="pm-db-bar">' +
            '<span class="pm-db-order-pill" data-db-order-pill>Tellimus #1/' + orders.length + '</span>' +
            '<span class="pm-db-score">Skoor: <span class="pm-kohuke-score-wrap" data-db-score-wrap><strong data-db-score>0 pt</strong></span></span>' +
            '<span class="pm-db-time">⏱ <span data-db-time>00:00</span></span>' +
          '</div>' +
          '<div class="pm-db-stage" data-db-stage>' +
            '<div class="pm-db-counter">' +
              '<div class="pm-db-station">' +
                '<span class="pm-db-nozzle" aria-hidden="true"></span>' +
                '<span class="pm-db-stream" data-db-stream aria-hidden="true"></span>' +
                '<div class="pm-db-cup-row">' +
                  '<div class="pm-db-action-col">' +
                    '<button type="button" class="pm-db-action-btn pm-db-action-btn--undo" data-db-undo title="Tühista viimane" aria-label="Tühista viimane">↶</button>' +
                    '<button type="button" class="pm-db-action-btn pm-db-action-btn--clear" data-db-clear title="Tühjenda tops" aria-label="Tühjenda tops">↺</button>' +
                  '</div>' +
                  '<div class="pm-db-cup" data-db-cup aria-label="Sinu smuutitops"></div>' +
                  '<button type="button" class="pm-db-action-btn pm-db-action-btn--serve" data-db-serve title="Kinnita tellimus" aria-label="Kinnita tellimus">✓</button>' +
                '</div>' +
              '</div>' +
              '<div class="pm-db-order-card" data-db-order-card>' +
                '<div class="pm-db-order-head">' +
                  '<span class="pm-db-order-name" data-db-order-name>' + escHtml(orders[0].name) + '</span>' +
                  '<span class="pm-db-order-tag">Sega see</span>' +
                '</div>' +
                '<div class="pm-db-order-body">' +
                  '<div class="pm-db-target-visual" data-db-target-wrap>' +
                    '<img class="pm-db-target-img" data-db-target-img src="" alt="" decoding="async" />' +
                    '<div class="pm-db-cup pm-db-cup--target" data-db-target-cup aria-label="Tellimuse visuaalne näidis"></div>' +
                  '</div>' +
                  '<div class="pm-db-req-list" data-db-req-list></div>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="pm-db-status" data-db-status>Klõpsa koostisosi lisamiseks või eemaldamiseks</div>' +
            '<div class="pm-db-console">' + ingHtml + '</div>' +
          '</div>' +
          '<div class="pm-memo-end-stage" data-db-end-stage hidden></div>' +
          '<div class="pm-db-footer" data-db-footer>' +
            '<button type="button" class="pm-db-cta" data-db-continue>Jätka →</button>' +
            '<button type="button" class="pm-db-reset" data-db-restart>Mängi uuesti</button>' +
          '</div>' +
        '</div>';

      const brandLogo = containerEl.querySelector('[data-db-brand-logo]');
      if (brandLogo) {
        brandLogo.addEventListener('error', function () {
          brandLogo.classList.add('is-hidden');
        });
      }
      const targetImg = containerEl.querySelector('[data-db-target-img]');
      const targetWrap = containerEl.querySelector('[data-db-target-wrap]');
      if (targetImg && targetWrap) {
        targetImg.addEventListener('error', function () {
          targetImg.classList.add('is-hidden');
          targetWrap.classList.add('is-fallback');
        });
      }

      containerEl.querySelectorAll('[data-db-ing]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          toggleIngredient(btn.getAttribute('data-db-ing'));
        });
      });

      const undoBtn = containerEl.querySelector('[data-db-undo]');
      if (undoBtn) undoBtn.addEventListener('click', undoLast);

      const clearBtn = containerEl.querySelector('[data-db-clear]');
      if (clearBtn) clearBtn.addEventListener('click', clearCup);

      const serveBtn = containerEl.querySelector('[data-db-serve]');
      if (serveBtn) serveBtn.addEventListener('click', handleServe);

      const contBtn = containerEl.querySelector('[data-db-continue]');
      if (contBtn) {
        contBtn.addEventListener('click', function () {
          clearTimers();
          const res = buildResult();
          if (typeof opts.onContinue === 'function') opts.onContinue(res);
          Core.emit(containerEl, 'continue', { module: 'drinkbar-game', result: res });
        });
      }

      const restBtn = containerEl.querySelector('[data-db-restart]');
      if (restBtn) restBtn.addEventListener('click', reset);

      syncOrderAndCupDom();
    }

    function forceWin() {
      if (destroyed || endPhase !== 'play') return;
      clearTimers();
      orderIdx = orders.length - 1;
      cupItems = orders[orderIdx].ingredients.slice();
      servedCount = orders.length;
      elapsedSec = Math.max(elapsedSec, 32);
      score = Math.max(score, 1640);
      displayedScore = score;
      paintClock();
      syncOrderAndCupDom();
      animateScoreRoll(score);
      Core.emit(containerEl, 'scorechange', { module: 'drinkbar-game', score: score, delta: score }, opts.onScoreChange);
      Core.emit(containerEl, 'complete', buildResult(), opts.onComplete);
      transitionToEnd();
    }

    function reset() {
      if (destroyed) return;
      sessionSeq += 1;
      clearTimers();
      orderIdx = 0;
      cupItems = [];
      orderStartTs = 0;
      score = 0;
      displayedScore = 0;
      servedCount = 0;
      mistakes = 0;
      roundStartTs = 0;
      elapsedSec = 0;
      endPhase = 'play';
      addedToBoard = false;
      renderShell();
      Core.emit(containerEl, 'scorechange', { module: 'drinkbar-game', score: 0, delta: 0 }, opts.onScoreChange);
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      sessionSeq += 1;
      clearTimers();
      if (containerEl) containerEl.innerHTML = '';
      Core.emit(containerEl, 'close', { module: 'drinkbar-game' }, opts.onClose);
    }

    renderShell();

    return {
      forceWin: forceWin,
      reset: reset,
      destroy: destroy,
      getState: function () { return buildResult(); }
    };
  }

  AdModules.DrinkBarGame = Object.freeze({
    mount: mount
  });
})(window);
