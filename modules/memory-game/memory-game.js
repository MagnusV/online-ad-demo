/* =========================================================
   KOHUKESTE MEMO-MÄNG ("Leia kohukesepaarid")
   AdModules.MemoryGame + window.mountBrandMemoryGame
   ========================================================= */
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

  const ASSET_BASE = 'assets/paarimang/';
  const ASSET_PATHS = Object.freeze({
    base: ASSET_BASE,
    bg: ASSET_BASE + 'kohuke_bg.jpg',
    cardCover: ASSET_BASE + 'kaart_front.png'
  });

  const BACK_COW_SVG =
    '<svg class="pm-memo-card__cow-svg" viewBox="0 0 44 44" fill="none" aria-hidden="true">' +
      '<ellipse cx="9.5" cy="14" rx="5.2" ry="3.1" transform="rotate(-24 9.5 14)" fill="#fffdf9" stroke="#5c3a21" stroke-width="1.3"/>' +
      '<ellipse cx="34.5" cy="14" rx="5.2" ry="3.1" transform="rotate(24 34.5 14)" fill="#fffdf9" stroke="#5c3a21" stroke-width="1.3"/>' +
      '<path d="M14.5 9.2C13.8 6.2 15.8 5.2 17.5 8" stroke="#e59a24" stroke-width="2.2" stroke-linecap="round"/>' +
      '<path d="M29.5 9.2C30.2 6.2 28.2 5.2 26.5 8" stroke="#e59a24" stroke-width="2.2" stroke-linecap="round"/>' +
      '<rect x="11.5" y="9" width="21" height="20.5" rx="9.5" fill="#fffdf9" stroke="#5c3a21" stroke-width="1.4"/>' +
      '<path d="M22.5 9.5C26.8 9.8 31 12.2 31.8 16.5C28 17.2 24.8 15.2 22.5 9.5Z" fill="#5c3a21"/>' +
      '<circle cx="17.6" cy="17.8" r="1.8" fill="#162447"/>' +
      '<circle cx="26.4" cy="17.8" r="1.8" fill="#162447"/>' +
      '<ellipse cx="22" cy="27" rx="10.8" ry="6.8" fill="#fbcfe8" stroke="#5c3a21" stroke-width="1.3"/>' +
      '<ellipse cx="18.2" cy="26.2" rx="1.6" ry="1.1" fill="#5c3a21"/>' +
      '<ellipse cx="25.8" cy="26.2" rx="1.6" ry="1.1" fill="#5c3a21"/>' +
      '<path d="M18.8 29.8C20.6 31.2 23.4 31.2 25.2 29.8" stroke="#5c3a21" stroke-width="1.3" stroke-linecap="round"/>' +
    '</svg>';

  const MEDAL_SVG =
    '<svg class="pm-pair-medal" viewBox="0 0 80 100" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      /* Vasak ja parem pruun lint */
      '<path d="M25 56L14 90L28 82L37 93L42 62Z" fill="#9c5a2b" stroke="#232738" stroke-width="2.6" stroke-linejoin="round"/>' +
      '<path d="M55 56L66 90L52 82L43 93L38 62Z" fill="#874b21" stroke="#232738" stroke-width="2.6" stroke-linejoin="round"/>' +
      /* Hammastatud kuldne/pronksjas medaliring */
      '<circle cx="40" cy="38" r="28" fill="#d98a3c" stroke="#232738" stroke-width="2.6"/>' +
      '<circle cx="40" cy="38" r="22" fill="#f3b664" stroke="#232738" stroke-width="2"/>' +
    '</svg>';

  /**
   * Loob paaride valikuriba (3 paari / 4 paari / 8 paari) koos liikuva medaljoniga.
   */
  function createPairSelector(options) {
    const opts = options || {};
    const values = Array.isArray(opts.values) && opts.values.length ? opts.values : [3, 4, 5];
    let currentPairs = values.indexOf(opts.initialPairs) !== -1 ? opts.initialPairs : 3;

    const root = document.createElement('div');
    root.className = 'pm-pair-selector';
    root.setAttribute('data-active-pairs', String(currentPairs));

    const buttonsHtml = values.map(function (count) {
      const activeClass = count === currentPairs ? ' is-active' : '';
      return (
        '<button type="button" class="pm-pair-btn' + activeClass + '" data-pair-count="' + count + '" aria-pressed="' + (count === currentPairs) + '">' +
          count + ' paari' +
        '</button>'
      );
    }).join('');

    root.innerHTML =
      MEDAL_SVG +
      '<div class="pm-pair-selector__track" role="group" aria-label="Paaride arv">' +
        buttonsHtml +
      '</div>';

    function syncActive() {
      root.setAttribute('data-active-pairs', String(currentPairs));
      root.querySelectorAll('[data-pair-count]').forEach(function (btn) {
        const isActive = Number(btn.getAttribute('data-pair-count')) === currentPairs;
        btn.classList.toggle('is-active', isActive);
        btn.setAttribute('aria-pressed', String(isActive));
      });
    }

    root.querySelectorAll('[data-pair-count]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const next = Number(btn.getAttribute('data-pair-count'));
        if (next === currentPairs) return;
        currentPairs = next;
        syncActive();
        if (typeof opts.onChange === 'function') {
          opts.onChange(currentPairs);
        }
      });
    });

    return {
      el: root,
      getValue: function () {
        return currentPairs;
      },
      setValue: function (next) {
        if (values.indexOf(next) === -1) return;
        currentPairs = next;
        syncActive();
      }
    };
  }

  /**
   * Loob skoori, paaride ja käikude loenduri koos punkti-animatsiooniga.
   */
  function createScoreCounter(initialTotalPairs) {
    let totalPairs = Number(initialTotalPairs) || 4;
    let matchedPairs = 0;
    let moves = 0;
    let score = 0;

    const el = document.createElement('div');
    el.className = 'pm-score-hud';
    el.setAttribute('aria-live', 'polite');

    function paint(bumpPoints) {
      el.innerHTML =
        '<span class="pm-score-hud__item">Paarid: <strong>' + matchedPairs + '/' + totalPairs + '</strong></span>' +
        '<span class="pm-score-hud__item">Käigud: <strong>' + moves + '</strong></span>' +
        '<span class="pm-score-hud__item pm-score-hud__points' + (bumpPoints ? ' is-bump' : '') + '"><strong>' + score + ' pt</strong></span>';
    }

    paint(false);

    return {
      el: el,
      recordMove: function (isMatch, pointsDelta, mismatchPenalty) {
        moves += 1;
        const prevScore = score;
        if (isMatch) {
          matchedPairs += 1;
          const gain = typeof pointsDelta === 'number' ? pointsDelta : 100;
          score += gain;
        } else {
          const penalty = typeof mismatchPenalty === 'number' ? mismatchPenalty : 15;
          score = Math.max(0, score - penalty);
        }
        const delta = score - prevScore;
        paint(delta > 0);
        return {
          moves: moves,
          matchedPairs: matchedPairs,
          totalPairs: totalPairs,
          score: score,
          delta: delta,
          isCompleted: matchedPairs >= totalPairs
        };
      },
      reset: function (nextTotalPairs) {
        if (typeof nextTotalPairs === 'number' && nextTotalPairs > 0) {
          totalPairs = nextTotalPairs;
        }
        matchedPairs = 0;
        moves = 0;
        score = 0;
        paint(false);
      },
      getState: function () {
        return {
          moves: moves,
          matchedPairs: matchedPairs,
          totalPairs: totalPairs,
          score: score
        };
      }
    };
  }

  window.PMKohukeHud = {
    createPairSelector: createPairSelector,
    createScoreCounter: createScoreCounter
  };

  const KOHUKE_FLAVORS = Object.freeze([
    { id: 'mango', label: 'Mango', sub: 'Kohuke', icon: '🥭', accent: '#f97316', bg: 'linear-gradient(160deg, #fff7ed 0%, #fed7aa 100%)' },
    { id: 'vanilli', label: 'Vanilli', sub: 'Kohuke', icon: '🌼', accent: '#2563eb', bg: 'linear-gradient(160deg, #eff6ff 0%, #dbeafe 100%)' },
    { id: 'kakao', label: 'Kakao', sub: 'Kohuke', icon: '🍫', accent: '#78350f', bg: 'linear-gradient(160deg, #fef3c7 0%, #e7d5c5 100%)' },
    { id: 'johvikas', label: 'Jõhvika-kaneeli', sub: 'Kohuke', icon: '🍒', accent: '#be123c', bg: 'linear-gradient(160deg, #fff1f2 0%, #fecdd3 100%)' },
    { id: 'koorekomm', label: 'Koorekommi', sub: 'Kohuke', icon: '🍮', accent: '#d97706', bg: 'linear-gradient(160deg, #fffbeb 0%, #fde68a 100%)' },
    { id: 'metsmaasikas', label: 'Metsmaasika', sub: 'Kohuke', icon: '🍓', accent: '#16a34a', bg: 'linear-gradient(160deg, #f0fdf4 0%, #bbf7d0 100%)' },
    { id: 'vaarikas', label: 'Vaarika', sub: 'Kohuke', icon: '🫐', accent: '#e11d48', bg: 'linear-gradient(160deg, #ffe4e6 0%, #fda4af 100%)' },
    { id: 'karamell', label: 'Karamelli', sub: 'Kohuke', icon: '🍯', accent: '#b45309', bg: 'linear-gradient(160deg, #fefce8 0%, #fef08a 100%)' }
  ]);

  // Loomulikud "käsitsi lauale laotud" nihked ja kaldenurgad
  const HAND_LAID_OFFSETS = Object.freeze([
    { rot: -3.2, tx: -2, ty: 2 },
    { rot: 2.4, tx: 2, ty: -2 },
    { rot: -1.8, tx: -1, ty: 1 },
    { rot: 3.1, tx: 2, ty: 2 },
    { rot: 2.1, tx: -2, ty: -1 },
    { rot: -2.8, tx: 1, ty: 2 },
    { rot: 1.6, tx: -1, ty: -2 },
    { rot: -2.2, tx: 2, ty: 1 }
  ]);

  function normalizePairs(pairCount) {
    const n = Number(pairCount);
    return (n === 3 || n === 4 || n === 5) ? n : 3;
  }

  function createMemoDeck(pairCount, flavors) {
    const count = normalizePairs(pairCount);
    const selected = (flavors || KOHUKE_FLAVORS).slice(0, count);
    const cards = [];

    selected.forEach(function (flavor) {
      cards.push({ uid: flavor.id + '-a', flavor: flavor, flipped: false, matched: false, mismatch: false });
      cards.push({ uid: flavor.id + '-b', flavor: flavor, flipped: false, matched: false, mismatch: false });
    });

    for (let i = cards.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = cards[i];
      cards[i] = cards[j];
      cards[j] = tmp;
    }

    return cards.map(function (card, idx) {
      const jitter = HAND_LAID_OFFSETS[idx % HAND_LAID_OFFSETS.length];
      card.rot = jitter.rot;
      card.tx = jitter.tx;
      card.ty = jitter.ty;
      card.delay = idx * 35;
      return card;
    });
  }

  function createMemoState(pairCount, flavors) {
    const pairs = normalizePairs(pairCount);
    return {
      pairs: pairs,
      cards: createMemoDeck(pairs, flavors),
      openedIndices: [],
      matchedPairs: 0,
      moves: 0,
      score: 0,
      locked: false
    };
  }

  function spawnScoreDelta(anchorEl, delta) {
    if (!anchorEl || typeof delta !== 'number' || delta === 0) return;

    const badge = document.createElement('span');
    const isPositive = delta > 0;
    badge.className = 'pm-score-float ' + (isPositive ? 'pm-score-float--plus' : 'pm-score-float--minus');
    badge.textContent = (isPositive ? '+' : '') + delta;

    anchorEl.appendChild(badge);

    if (typeof badge.addEventListener === 'function') {
      badge.addEventListener('animationend', function () {
        if (badge.parentNode) badge.parentNode.removeChild(badge);
      }, { once: true });
    }
  }

  const KOHUKE_LB_KEY = 'ad_kohuke_lb_v1';
  const DEFAULT_KOHUKE_LB = Object.freeze([
    { name: 'Sandra L.', score: 785, timeSec: 18 },
    { name: 'Oskar T.', score: 670, timeSec: 23 },
    { name: 'Grete M.', score: 540, timeSec: 27 },
    { name: 'Joonas P.', score: 400, timeSec: 14 },
    { name: 'Liina V.', score: 385, timeSec: 19 }
  ]);

  function loadKohukeLeaderboard() {
    try {
      const raw = Core.safeStorage
        ? Core.safeStorage.get(KOHUKE_LB_KEY)
        : (window.localStorage && window.localStorage.getItem(KOHUKE_LB_KEY));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Core.sanitizeLeaderboardRows) {
          return Core.sanitizeLeaderboardRows(parsed, DEFAULT_KOHUKE_LB, 8);
        }
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch (_) {}
    return DEFAULT_KOHUKE_LB.map(function (r) { return Object.assign({}, r); });
  }

  function saveKohukeLeaderboard(rows) {
    const data = JSON.stringify(rows.slice(0, 8));
    if (Core.safeStorage) {
      Core.safeStorage.set(KOHUKE_LB_KEY, data);
    } else {
      try {
        if (window.localStorage) window.localStorage.setItem(KOHUKE_LB_KEY, data);
      } catch (_) {}
    }
  }

  function resetKohukeLeaderboard() {
    if (Core.safeStorage) {
      Core.safeStorage.remove(KOHUKE_LB_KEY);
    } else {
      try {
        if (window.localStorage) window.localStorage.removeItem(KOHUKE_LB_KEY);
      } catch (_) {}
    }
  }

  function escHtml(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function spawnKohukeConfetti(containerEl, durationMs) {
    if (!containerEl || typeof window.requestAnimationFrame !== 'function') return null;
    if (Core.prefersReducedMotion && Core.prefersReducedMotion()) return null;

    const dur = typeof durationMs === 'number' && durationMs > 0 ? durationMs : 2600;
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

    const palette = ['#f3c46b', '#d99b38', '#8c5824', '#1d4ed8', '#38bdf8', '#fffbeb'];
    const items = [];
    for (let i = 0; i < 48; i += 1) {
      const isRibbon = i % 5 === 0;
      items.push({
        x: Math.random() * canvas.width,
        y: -20 - Math.random() * canvas.height * 0.4,
        vx: (Math.random() - 0.5) * 2.2,
        vy: 2.2 + Math.random() * 3.4,
        w: isRibbon ? 6 : 6 + Math.random() * 6,
        h: isRibbon ? 22 + Math.random() * 14 : 4 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.16,
        phase: Math.random() * Math.PI * 2,
        color: palette[i % palette.length],
        isRibbon: isRibbon
      });
    }

    const start = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    let rafId = 0;
    let stopped = false;

    function cleanup() {
      if (stopped) return;
      stopped = true;
      if (rafId && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(rafId);
      }
      rafId = 0;
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    }

    function frame(now) {
      if (stopped) return;
      const elapsed = now - start;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = 1;

      let stillVisible = false;
      const bottomLimit = canvas.height + 40;

      for (let i = 0; i < items.length; i += 1) {
        const p = items[i];
        p.x += p.vx + Math.sin(now * 0.004 + p.phase) * 0.6;
        p.y += p.vy;
        p.rot += p.vRot;

        if (p.y <= bottomLimit) {
          stillVisible = true;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;

        if (p.isRibbon) {
          ctx.beginPath();
          ctx.moveTo(-p.w / 2, -p.h / 2);
          ctx.bezierCurveTo(p.w, -p.h / 6, -p.w, p.h / 6, p.w / 2, p.h / 2);
          ctx.lineTo(-p.w / 2, p.h / 2);
          ctx.bezierCurveTo(-p.w * 1.2, p.h / 6, p.w * 1.2, -p.h / 6, p.w / 2, -p.h / 2);
          ctx.closePath();
          ctx.fill();
        } else {
          const flipScale = Math.max(0.25, Math.abs(Math.cos(p.rot * 1.4)));
          ctx.fillRect(-p.w / 2, (-p.h * flipScale) / 2, p.w, p.h * flipScale);
        }
        ctx.restore();
      }

      if (stillVisible && elapsed < 7000) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        cleanup();
      }
    }

    rafId = window.requestAnimationFrame(frame);
    return cleanup;
  }

  function mountAmbientMilkWave(hostEl) {
    if (!hostEl) return null;
    const canvas = document.createElement('canvas');
    canvas.className = 'pm-memo-milk-layer';
    canvas.setAttribute('aria-hidden', 'true');
    hostEl.appendChild(canvas);

    const ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) {
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      return null;
    }

    const reduced = Core.prefersReducedMotion ? Core.prefersReducedMotion() : false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = 320;
    let height = 110;
    let rafId = 0;
    let stopped = false;
    let phase = 0;
    let lastTs = 0;

    // Viskoosse koorese piimapinna 1D vedrusamba mudel (pehme ja tihe lainetus)
    const NODE_COUNT = 26;
    const nodeY = new Float32Array(NODE_COUNT);
    const nodeV = new Float32Array(NODE_COUNT);

    // Ainult loksuva laine seina-kokkupõrkel tekkivad juhuslikud sujuvad pinnapaisutused (C-inf sile) ja pehmed tilgad
    const wallDrops = [];
    const swells = [];
    let prevFrontTilt = 0;
    let wallCooldownL = 0;
    let wallCooldownR = 0;
    let smoothDt = 0.016;
    let winBoost = 0;

    function triggerWinSlosh() {
      if (stopped || reduced) return;
      winBoost = 1.0;
      const centers = [0.26, 0.52, 0.76];
      for (let i = 0; i < centers.length && swells.length < 7; i += 1) {
        swells.push({
          nx: centers[i] + (Math.random() - 0.5) * 0.08,
          driftVx: (i % 2 === 0 ? 1 : -1) * (0.025 + Math.random() * 0.025),
          amp: 8 + Math.random() * 6,
          sigma: 0.095 + Math.random() * 0.045,
          life: 0,
          maxLife: 1.55 + Math.random() * 0.55
        });
      }
      for (let i = 0; i < 4 && wallDrops.length < 9; i += 1) {
        const nx = 0.2 + (i / 3) * 0.6 + (Math.random() - 0.5) * 0.08;
        wallDrops.push({
          x: nx * width,
          y: height * (0.64 + Math.random() * 0.05),
          vx: (Math.random() - 0.5) * 24,
          vy: -(24 + Math.random() * 12),
          r: 2.0 + Math.random() * 1.2,
          life: 0,
          maxLife: 0.95 + Math.random() * 0.3
        });
      }
    }

    function spawnWallSplash(side) {
      const isLeft = side === 'left';

      // 1 sujuv juhuslik pinnapaisutus (C1-sile, null jõnksu)
      if (swells.length < 5) {
        const edgeNx = isLeft
          ? (0.06 + Math.random() * 0.18)
          : (0.94 - Math.random() * 0.18);
        swells.push({
          nx: edgeNx,
          driftVx: (isLeft ? 1 : -1) * (0.03 + Math.random() * 0.035),
          amp: 6 + Math.random() * 6,
          sigma: 0.085 + Math.random() * 0.05,
          life: 0,
          maxLife: 1.45 + Math.random() * 0.6
        });
      }

      // 1-2 puhast ümarat piimatilka sujuva ja loomuliku gravitatsioonikaarega
      if (wallDrops.length < 4) {
        const count = 1 + (Math.random() < 0.45 ? 1 : 0);
        for (let i = 0; i < count && wallDrops.length < 5; i += 1) {
          wallDrops.push({
            x: isLeft ? (width * (0.06 + Math.random() * 0.12)) : (width * (0.94 - Math.random() * 0.12)),
            y: height * (0.66 + Math.random() * 0.05),
            vx: (isLeft ? 1 : -1) * (10 + Math.random() * 12),
            vy: -(18 + Math.random() * 10),
            r: 1.9 + Math.random() * 1.1,
            life: 0,
            maxLife: 0.9 + Math.random() * 0.3
          });
        }
      }
    }

    function sampleSwellsOffset(nx) {
      let sum = 0;
      for (let i = 0; i < swells.length; i += 1) {
        const s = swells[i];
        const t = Math.max(0, Math.min(1, s.life / s.maxLife));
        const sinT = Math.sin(t * Math.PI);
        const env = sinT * sinT; // C1-sile (algkiirus 0 -> pehme tipp -> lõppkiirus 0, null jõnksu)
        const dx = nx - s.nx;
        sum -= s.amp * env * Math.exp(-(dx * dx) / (2 * s.sigma * s.sigma));
      }
      return sum;
    }

    function syncSize() {
      if (stopped) return;
      const rect = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : null;
      width = Math.max(1, Math.round((rect && rect.width) || (hostEl.clientWidth * 1.08) || 360));
      height = Math.max(1, Math.round((rect && rect.height) || 140));
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reduced) drawFrame(0);
    }

    function stepViscousSurface(dt) {
      if (dt <= 0) return;
      const k = 6.5;      // aeglane, pehme ja tihe vedru
      const damp = 0.95;  // tugev viskoosne sumbumine
      const spread = 0.18;
      for (let i = 0; i < NODE_COUNT; i += 1) {
        const nx = i / (NODE_COUNT - 1);
        const target =
          Math.sin(nx * Math.PI * 2.1 + phase * 0.82) * 3.0 +
          Math.sin(nx * Math.PI * 3.3 - phase * 0.48 + 0.8) * 1.5 +
          Math.cos(nx * Math.PI * 1.2 + phase * 0.95) * 1.2;
        const accel = (target - nodeY[i]) * k;
        nodeV[i] = (nodeV[i] + accel * dt) * Math.pow(damp, dt * 60);
        nodeY[i] += nodeV[i] * dt;
      }
      for (let pass = 0; pass < 2; pass += 1) {
        for (let i = 0; i < NODE_COUNT; i += 1) {
          if (i > 0) {
            const dL = spread * (nodeY[i] - nodeY[i - 1]);
            nodeV[i - 1] += dL * 3.2 * dt;
          }
          if (i < NODE_COUNT - 1) {
            const dR = spread * (nodeY[i] - nodeY[i + 1]);
            nodeV[i + 1] += dR * 3.2 * dt;
          }
        }
      }
    }

    function sampleViscousOffset(nx) {
      const clamped = Math.max(0, Math.min(1, nx));
      const pos = clamped * (NODE_COUNT - 1);
      const i0 = Math.floor(pos);
      const i1 = Math.min(NODE_COUNT - 1, i0 + 1);
      const frac = pos - i0;
      return nodeY[i0] * (1 - frac) + nodeY[i1] * frac;
    }

    function waveY(nx, yBase, amp, freq, spd, sloshTilt, viscWeight) {
      // Mitmekomponentne sujuv dünaamika: põhilaine + rulluv vastulaine + aeglane harjaliikumine
      const primary = Math.sin(nx * Math.PI * freq + phase * spd);
      const counter = Math.sin(nx * Math.PI * (freq * 1.48) - phase * (spd * 0.84) + 0.9) * 0.46;
      const rolling = Math.cos(nx * Math.PI * (freq * 0.68) + phase * (spd * 1.28) - 0.5) * 0.34;
      const visc = viscWeight ? (sampleViscousOffset(nx) * viscWeight) : 0;

      const edgeL = Math.pow(Math.max(0, 1 - Math.max(0, nx) * 3.5), 2);
      const edgeR = Math.pow(Math.max(0, 1 - Math.max(0, 1 - nx) * 3.5), 2);
      const wallSurgeL = Math.max(0, sloshTilt) * 0.62 * edgeL;
      const wallSurgeR = Math.max(0, -sloshTilt) * 0.62 * edgeR;

      const swellOff = viscWeight ? (sampleSwellsOffset(nx) * viscWeight) : 0;
      return yBase + (nx - 0.5) * sloshTilt + (primary + counter + rolling) * amp + visc + swellOff - wallSurgeL - wallSurgeR;
    }

    function drawSmoothBezierWave(yBase, amp, freq, spd, sloshTilt, viscWeight, fillStyle) {
      const pts = [];
      const count = 30;
      for (let i = 0; i <= count; i += 1) {
        const x = -24 + ((width + 48) * i) / count;
        const nx = x / Math.max(1, width);
        pts.push([x, waveY(nx, yBase, amp, freq, spd, sloshTilt, viscWeight)]);
      }

      // Täis-läbipaistmatu sile piimalaine — null halli joont ega stroke-kontuuri
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-24, height + 14);
      ctx.lineTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length - 1; i += 1) {
        const mx = (pts[i][0] + pts[i + 1][0]) * 0.5;
        const my = (pts[i][1] + pts[i + 1][1]) * 0.5;
        ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last[0], last[1]);
      ctx.lineTo(width + 24, height + 14);
      ctx.closePath();
      ctx.fillStyle = fillStyle;
      ctx.fill();
      ctx.restore();
    }

    function drawFrame(dt) {
      ctx.clearRect(0, 0, width, height);
      if (dt > 0 && winBoost > 0.001) {
        winBoost *= Math.pow(0.986, dt * 60);
        if (winBoost < 0.002) winBoost = 0;
      }
      const boostAmp = 1 + winBoost * 0.42;
      const boostSpd = 1 + winBoost * 0.38;
      phase += dt * 0.72 * boostSpd;
      stepViscousSurface(dt);

      const backTilt = Math.sin(phase * 0.6) * (7.5 * boostAmp);
      const frontTilt = Math.sin(phase * 0.74 + 0.8) * (9.5 * boostAmp);

      // Seina vastu laksamise tuvastus: sujuv rütm
      if (dt > 0) {
        wallCooldownL = Math.max(0, wallCooldownL - dt);
        wallCooldownR = Math.max(0, wallCooldownR - dt);
        if (frontTilt > 8.6 && prevFrontTilt <= 8.6 && wallCooldownL <= 0) {
          spawnWallSplash('left');
          wallCooldownL = 2.4;
        }
        if (frontTilt < -8.6 && prevFrontTilt >= -8.6 && wallCooldownR <= 0) {
          spawnWallSplash('right');
          wallCooldownR = 2.4;
        }
        prevFrontTilt = frontTilt;

        for (let i = swells.length - 1; i >= 0; i -= 1) {
          const s = swells[i];
          s.life += dt;
          s.nx += s.driftVx * dt;
          s.driftVx *= Math.pow(0.97, dt * 60);
          if (s.life >= s.maxLife) {
            swells.splice(i, 1);
          }
        }
      }

      // 1. Tagumine pehme soe kreemjas-valge piimakiht (madalamal allosas, null halli joont)
      const backMilk = ctx.createLinearGradient(0, height * 0.42, 0, height);
      backMilk.addColorStop(0, '#fffcf2');
      backMilk.addColorStop(0.38, '#f8edd6');
      backMilk.addColorStop(0.76, '#f0dfb9');
      backMilk.addColorStop(1, '#e8d2a4');
      drawSmoothBezierWave(height * 0.6, 5.6 * boostAmp, 1.95, 0.76, backTilt, 0.42, backMilk);

      // 2. Esimene säravvalge -> soe kreemjas-valge piimamass (madalamal allosas)
      const frontMilk = ctx.createLinearGradient(0, height * 0.54, 0, height);
      frontMilk.addColorStop(0, '#ffffff');
      frontMilk.addColorStop(0.22, '#fffef8');
      frontMilk.addColorStop(0.55, '#fbf2dc');
      frontMilk.addColorStop(0.84, '#f3e3c0');
      frontMilk.addColorStop(1, '#ebd6aa');
      drawSmoothBezierWave(height * 0.72, 5.2 * boostAmp, 2.25, 0.94, frontTilt, 0.68, frontMilk);

      // 3. Üksikud puhtad ümarad valged-kreemjad piimatilgad harja kohal (sujuv gravitatsioonikaar)
      for (let i = wallDrops.length - 1; i >= 0; i -= 1) {
        const d = wallDrops[i];
        if (dt > 0) {
          d.life += dt;
          d.vx *= Math.pow(0.985, dt * 60);
          d.vy += 125 * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
        }
        const surfaceY = waveY(d.x / Math.max(1, width), height * 0.74, 5.2 * boostAmp, 2.25, 0.94, frontTilt, 0.68);
        if (d.life >= d.maxLife || (d.vy > 0 && d.y > surfaceY + 3)) {
          wallDrops.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = 1;
        const dropGrad = ctx.createRadialGradient(
          d.x - d.r * 0.25, d.y - d.r * 0.25, d.r * 0.1,
          d.x, d.y, d.r
        );
        dropGrad.addColorStop(0, '#ffffff');
        dropGrad.addColorStop(0.65, '#fffcf2');
        dropGrad.addColorStop(1, '#f3e4c3');
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fillStyle = dropGrad;
        ctx.fill();
        ctx.restore();
      }
    }

    function tick(now) {
      if (stopped) return;
      if (document.hidden || (hostEl.classList && hostEl.classList.contains('is-exiting'))) {
        lastTs = now;
        rafId = window.requestAnimationFrame(tick);
        return;
      }
      const rawDt = lastTs ? Math.min(0.033, Math.max(0.001, (now - lastTs) / 1000)) : 0.016;
      lastTs = now;
      smoothDt += (rawDt - smoothDt) * 0.25;
      drawFrame(smoothDt);
      rafId = window.requestAnimationFrame(tick);
    }

    let ro = null;
    if (typeof window.ResizeObserver === 'function') {
      ro = new window.ResizeObserver(syncSize);
      ro.observe(hostEl);
    }
    window.addEventListener('resize', syncSize);
    syncSize();

    if (!reduced && typeof window.requestAnimationFrame === 'function') {
      rafId = window.requestAnimationFrame(tick);
    }

    function stopMilk() {
      if (stopped) return;
      stopped = true;
      if (rafId && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(rafId);
      }
      rafId = 0;
      window.removeEventListener('resize', syncSize);
      if (ro) {
        ro.disconnect();
        ro = null;
      }
      winBoost = 0;
      wallDrops.length = 0;
      swells.length = 0;
      nodeY.fill(0);
      nodeV.fill(0);
      canvas.width = 0;
      canvas.height = 0;
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    }

    return {
      stop: stopMilk,
      celebrate: triggerWinSlosh
    };
  }

  function mountBrandMemoryGame(target, options) {
    const containerEl = Core.resolveContainer(target);
    if (!containerEl) return null;

    const opts = options || {};
    const assetBase = opts.assetBase
      ? (String(opts.assetBase).replace(/\/+$/, '') + '/')
      : ASSET_BASE;
    const flavors = Array.isArray(opts.flavors) && opts.flavors.length >= 5 ? opts.flavors : null;
    const cardCoverSrc = opts.cardCoverSrc || (assetBase + 'kaart_front.png');
    const panelHost = containerEl.closest ? (containerEl.closest('.pm-gm-panel--memo') || containerEl.closest('.ad-mod-gm-panel')) : null;
    const mode = opts.mode === 'fullscreen' || opts.mode === 'overlay-full'
      ? 'fullscreen'
      : (opts.mode === 'standalone' || !panelHost ? 'standalone' : 'embedded');
    let activeFormat = typeof opts.format === 'string' && opts.format ? opts.format : 'auto';
    if (opts.assetBase && panelHost && panelHost.style && panelHost.style.setProperty) {
      panelHost.style.setProperty('--pm-memo-bg-image', 'url("' + assetBase + 'kohuke_bg.jpg")');
    }
    const LEVELS = [
      { level: 1, pairs: 3, label: 'Tase 1/3', desc: '3 paari' },
      { level: 2, pairs: 4, label: 'Tase 2/3', desc: '4 paari' },
      { level: 3, pairs: 5, label: 'Tase 3/3', desc: '5 paari' }
    ];
    function levelIndexForPairs(p) {
      if (Number(p) === 4) return 1;
      if (Number(p) === 5) return 2;
      return 0;
    }

    let levelIdx = levelIndexForPairs(opts.initialPairs || opts.pairCount || 3);
    let state = createMemoState(LEVELS[levelIdx].pairs, flavors);
    let cumulativeScore = 0;
    let flipTimer = null;
    let winOverlayTimer = null;
    let stopConfettiFn = null;
    let stopMilkFn = null;
    let scoreRafId = null;
    let clockIntervalId = null;
    let roundStartTs = 0;
    let elapsedSec = 0;
    let displayedScore = 0;
    let endPhase = 'play'; // 'play' | 'win-score' | 'leaderboard'
    let savedPlayerName = '';
    let addedToBoard = false;
    let streak = 0;
    let bestStreak = 0;
    let sessionSeq = 0;
    let destroyed = false;

    const scoreCounter = createScoreCounter(state.pairs);

    function formatClock(totalSec) {
      const s = Math.max(0, Math.floor(totalSec || 0));
      const m = Math.floor(s / 60);
      const rem = s % 60;
      return (m < 10 ? '0' : '') + m + ':' + (rem < 10 ? '0' : '') + rem;
    }

    function paintClock() {
      if (destroyed || !containerEl) return;
      const el = containerEl.querySelector('[data-memo-time]');
      if (el) el.textContent = formatClock(elapsedSec);
    }

    function stopClock() {
      if (clockIntervalId) {
        clearInterval(clockIntervalId);
        clockIntervalId = null;
      }
    }

    function resetClock() {
      stopClock();
      roundStartTs = 0;
      elapsedSec = 0;
      paintClock();
    }

    function startClockIfNeeded() {
      if (destroyed || roundStartTs > 0) return;
      roundStartTs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      Core.emit(containerEl, 'start', { module: 'memory-game', pairCount: state.pairs }, opts.onStart);
      const sid = sessionSeq;
      stopClock();
      clockIntervalId = setInterval(function () {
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

    function stopScoreRoll() {
      if (scoreRafId && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(scoreRafId);
      }
      scoreRafId = null;
    }

    function animateScoreRoll(targetScore) {
      stopScoreRoll();
      const barScoreEl = containerEl ? containerEl.querySelector('[data-memo-bar-score]') : null;
      const startVal = displayedScore;
      const endVal = Math.max(0, Math.round(Number(targetScore) || 0));

      if (!barScoreEl || startVal === endVal || typeof window.requestAnimationFrame !== 'function') {
        displayedScore = endVal;
        if (barScoreEl) barScoreEl.textContent = String(endVal);
        return;
      }

      const sid = sessionSeq;
      const durationMs = 280;
      const startTime = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();

      function step(now) {
        if (destroyed || sid !== sessionSeq) {
          scoreRafId = null;
          return;
        }
        const t = Math.min(1, Math.max(0, (now - startTime) / durationMs));
        const eased = 1 - Math.pow(1 - t, 3);
        const cur = Math.round(startVal + (endVal - startVal) * eased);
        displayedScore = cur;
        barScoreEl.textContent = String(cur);
        if (t < 1) {
          scoreRafId = window.requestAnimationFrame(step);
        } else {
          displayedScore = endVal;
          barScoreEl.textContent = String(endVal);
          scoreRafId = null;
        }
      }

      scoreRafId = window.requestAnimationFrame(step);
    }

    function clearMemoTimers() {
      if (flipTimer) {
        clearTimeout(flipTimer);
        flipTimer = null;
      }
      if (winOverlayTimer) {
        clearTimeout(winOverlayTimer);
        winOverlayTimer = null;
      }
      if (typeof stopConfettiFn === 'function') {
        stopConfettiFn();
        stopConfettiFn = null;
      }
      stopScoreRoll();
      stopClock();
      state.locked = false;
    }

    function buildResult() {
      const rewardCode = (opts.codePrefix || 'KOHUKE') + (state.score >= 700 ? '25' : (state.score >= 400 ? '15' : '10'));
      return {
        module: 'memory-game',
        pairCount: state.pairs,
        matchedPairs: state.matchedPairs,
        moves: state.moves,
        elapsedSec: elapsedSec,
        score: state.score,
        completed: state.matchedPairs === state.pairs,
        rewardCode: rewardCode
      };
    }

    function syncVisualState() {
      if (destroyed || !containerEl) return;
      const lvlEl = containerEl.querySelector('[data-memo-level]');
      if (lvlEl && LEVELS[levelIdx]) {
        lvlEl.textContent = LEVELS[levelIdx].label;
      }
      const progFill = containerEl.querySelector('[data-memo-progress-fill]');
      if (progFill) {
        const ratio = state.pairs > 0 ? Math.min(1, state.matchedPairs / state.pairs) : 0;
        progFill.style.transform = 'scaleX(' + ratio.toFixed(3) + ')';
      }
      const comboEl = containerEl.querySelector('[data-memo-combo]');
      if (comboEl) {
        if (streak >= 2) {
          comboEl.textContent = '🔥 ' + streak + '× seeria!';
          comboEl.removeAttribute('hidden');
        } else {
          comboEl.setAttribute('hidden', '');
        }
      }
      const hintEl = containerEl.querySelector('[data-memo-hint]');
      if (hintEl) {
        hintEl.textContent = state.matchedPairs === state.pairs
          ? 'Kõik paarid leitud! Liigu edasi või mängi uuesti.'
          : (opts.hint || 'Pööra kaks kaarti ja leia samad kohukesemaitsed');
      }
      const barScoreEl = containerEl.querySelector('[data-memo-bar-score]');
      if (barScoreEl) {
        const changed = displayedScore !== state.score;
        if (changed) {
          animateScoreRoll(state.score);
          if (state.score > 0 && barScoreEl.classList) {
            barScoreEl.classList.remove('is-bump');
            void barScoreEl.offsetWidth;
            barScoreEl.classList.add('is-bump');
          }
        } else {
          barScoreEl.textContent = String(state.score);
        }
      }

      containerEl.querySelectorAll('[data-card-idx]').forEach(function (btn) {
        const idx = Number(btn.getAttribute('data-card-idx'));
        const card = state.cards[idx];
        if (!card) return;
        btn.classList.toggle('is-flipped', card.flipped);
        btn.classList.toggle('is-matched', card.matched);
        btn.classList.toggle('is-mismatch', Boolean(card.mismatch));
        btn.classList.toggle('is-locked', Boolean(state.locked));
        btn.setAttribute('aria-pressed', (card.flipped || card.matched) ? 'true' : 'false');
      });
    }

    function transitionToEndFrame() {
      if (destroyed || !containerEl) return;
      const tableEl = containerEl.querySelector('[data-memo-table]');
      const footerEl = containerEl.querySelector('[data-memo-footer]');
      if (tableEl) tableEl.classList.add('is-exiting-to-end');
      if (footerEl) footerEl.classList.add('is-exiting-to-end');

      if (typeof stopConfettiFn === 'function') stopConfettiFn();
      const confettiHost = panelHost || containerEl;
      stopConfettiFn = spawnKohukeConfetti(confettiHost);
      if (stopMilkFn && typeof stopMilkFn.celebrate === 'function') {
        stopMilkFn.celebrate();
      }
      if (Core.Sound) Core.Sound.play('win');

      const sid = sessionSeq;
      if (winOverlayTimer) clearTimeout(winOverlayTimer);
      winOverlayTimer = setTimeout(function () {
        winOverlayTimer = null;
        if (destroyed || sid !== sessionSeq) return;
        if (tableEl) tableEl.classList.remove('is-exiting-to-end');
        if (footerEl) footerEl.classList.remove('is-exiting-to-end');
        endPhase = 'win-score';
        renderEndOverlay();
      }, 250);
    }

    function handleCardClick(idx) {
      if (destroyed || state.locked) return;
      const card = state.cards[idx];
      if (!card || card.flipped || card.matched) return;

      startClockIfNeeded();
      card.flipped = true;
      if (Core.Sound) Core.Sound.play('flip');
      state.openedIndices.push(idx);
      syncVisualState();

      if (state.openedIndices.length === 2) {
        const first = state.cards[state.openedIndices[0]];
        const second = state.cards[state.openedIndices[1]];
        const isMatch = Boolean(first && second && first.flavor.id === second.flavor.id);
        if (isMatch) {
          streak += 1;
          if (streak > bestStreak) bestStreak = streak;
        } else {
          streak = 0;
        }
        const comboBonus = isMatch && streak >= 2 ? Math.min(60, (streak - 1) * 20) : 0;
        const snap = scoreCounter.recordMove(isMatch, 100 + comboBonus, 15);
        state.moves = snap.moves;
        state.matchedPairs = snap.matchedPairs;
        state.score = cumulativeScore + snap.score;
        if (Core.Sound) Core.Sound.play(isMatch ? 'match' : 'miss', streak);

        const scoreWrapEl = containerEl.querySelector('[data-memo-score-wrap]');
        if (snap.delta !== 0 && scoreWrapEl) {
          spawnScoreDelta(scoreWrapEl, snap.delta);
        }

        if (isMatch) {
          first.matched = true;
          second.matched = true;
          state.openedIndices = [];
          syncVisualState();

          Core.emit(containerEl, 'scorechange', {
            module: 'memory-game',
            score: state.score,
            delta: snap.delta,
            matchedPairs: state.matchedPairs,
            moves: state.moves
          }, opts.onScoreChange);

          if (snap.isCompleted) {
            if (levelIdx + 1 < LEVELS.length) {
              // Tase 1/3 (3 paari) -> Tase 2/3 (4 paari) -> Tase 3/3 (5 paari) sujuv edasiliikumine
              state.locked = true;
              const nextSpec = LEVELS[levelIdx + 1];
              const hintEl = containerEl.querySelector('[data-memo-hint]');
              if (hintEl) hintEl.textContent = LEVELS[levelIdx].label + ' läbitud! Järgmine: ' + nextSpec.label + ' (' + nextSpec.desc + ')';
              const sid = sessionSeq;
              if (winOverlayTimer) clearTimeout(winOverlayTimer);
              winOverlayTimer = setTimeout(function () {
                winOverlayTimer = null;
                if (destroyed || sid !== sessionSeq) return;
                cumulativeScore = state.score;
                levelIdx = levelIdx + 1;
                state = createMemoState(nextSpec.pairs, flavors);
                state.score = cumulativeScore;
                displayedScore = cumulativeScore;
                scoreCounter.reset(nextSpec.pairs);
                if (hintEl) hintEl.textContent = opts.hint || 'Pööra kaks kaarti ja leia samad kohukesemaitsed';
                renderCards(true);
                const nextTable = containerEl.querySelector('[data-memo-table]');
                if (nextTable && !(Core.prefersReducedMotion && Core.prefersReducedMotion()) && typeof window.requestAnimationFrame === 'function') {
                  nextTable.style.transition = 'none';
                  nextTable.style.transform = 'scale(0.9)';
                  nextTable.style.opacity = '0.35';
                  window.requestAnimationFrame(function () {
                    if (destroyed || sid !== sessionSeq) return;
                    window.requestAnimationFrame(function () {
                      if (destroyed || sid !== sessionSeq) return;
                      nextTable.style.transition = 'transform 310ms cubic-bezier(0.22, 1, 0.36, 1), opacity 260ms ease';
                      nextTable.style.transform = 'scale(1)';
                      nextTable.style.opacity = '1';
                    });
                  });
                }
                animateScoreRoll(state.score);
              }, 460);
            } else {
              // Tase 3/3 (5 paari / 10 kaarti) läbitud -> kogu mäng võidetud!
              stopClock();
              if (roundStartTs > 0) {
                const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
                elapsedSec = Math.max(elapsedSec, Math.floor((now - roundStartTs) / 1000));
                paintClock();
              }
              Core.emit(containerEl, 'complete', buildResult(), opts.onComplete);
              const sid = sessionSeq;
              if (winOverlayTimer) clearTimeout(winOverlayTimer);
              winOverlayTimer = setTimeout(function () {
                winOverlayTimer = null;
                if (destroyed || sid !== sessionSeq) return;
                transitionToEndFrame();
              }, 300);
            }
          }
        } else {
          state.locked = true;
          if (first) first.mismatch = true;
          if (second) second.mismatch = true;
          syncVisualState();

          if (snap.delta !== 0) {
            Core.emit(containerEl, 'scorechange', {
              module: 'memory-game',
              score: state.score,
              delta: snap.delta,
              matchedPairs: state.matchedPairs,
              moves: state.moves
            }, opts.onScoreChange);
          }

          const sid = sessionSeq;
          if (flipTimer) clearTimeout(flipTimer);
          flipTimer = setTimeout(function () {
            flipTimer = null;
            if (destroyed || sid !== sessionSeq) return;
            if (first) {
              first.flipped = false;
              first.mismatch = false;
            }
            if (second) {
              second.flipped = false;
              second.mismatch = false;
            }
            state.openedIndices = [];
            state.locked = false;
            syncVisualState();
          }, 680);
        }
      }
    }

    function renderCards(animateDeal) {
      if (destroyed || !containerEl) return;
      const tableEl = containerEl.querySelector('[data-memo-table]');
      if (!tableEl) return;

      tableEl.setAttribute('data-pairs', String(state.pairs));
      tableEl.removeAttribute('data-grid');
      tableEl.innerHTML = state.cards.map(function (card, idx) {
        const classes = [
          'pm-memo-card',
          card.flipped ? 'is-flipped' : '',
          card.matched ? 'is-matched' : ''
        ].filter(Boolean).join(' ');

        const styleVars =
          '--rot:' + card.rot + 'deg;' +
          '--tx:' + card.tx + 'px;' +
          '--ty:' + card.ty + 'px;' +
          '--deal-delay:' + (animateDeal ? card.delay : 0) + 'ms;' +
          (animateDeal ? '' : 'animation:none;');

        return (
          '<button type="button" class="' + classes + '" data-card-idx="' + idx + '" data-flavor="' + card.flavor.id + '" style="' + styleVars + '" aria-label="Kaart ' + (idx + 1) + '" aria-pressed="' + ((card.flipped || card.matched) ? 'true' : 'false') + '">' +
            '<span class="pm-memo-card__lift">' +
              '<span class="pm-memo-card__inner">' +
                '<span class="pm-memo-card__face pm-memo-card__face--back">' +
                  '<img class="pm-memo-card__cover-img" src="' + cardCoverSrc + '" alt="" draggable="false" />' +
                  '<span class="pm-memo-card__back-pattern">' +
                    '<span class="pm-memo-card__cow" aria-hidden="true">' + BACK_COW_SVG + '</span>' +
                  '</span>' +
                '</span>' +
                '<span class="pm-memo-card__face pm-memo-card__face--front" style="--flavor-bg:' + card.flavor.bg + ';--flavor-accent:' + card.flavor.accent + ';">' +
                  '<span class="pm-memo-card__stripe"></span>' +
                  '<span class="pm-memo-card__icon" aria-hidden="true">' + card.flavor.icon + '</span>' +
                  '<span class="pm-memo-card__flavor">' + card.flavor.label + '</span>' +
                  '<span class="pm-memo-card__sub">' + card.flavor.sub + '</span>' +
                '</span>' +
              '</span>' +
            '</span>' +
          '</button>'
        );
      }).join('');

      tableEl.querySelectorAll('.pm-memo-card__cover-img').forEach(function (img) {
        img.addEventListener('error', function () {
          img.style.display = 'none';
          if (img.parentNode && img.parentNode.classList) {
            img.parentNode.classList.add('is-img-fallback');
          }
        });
      });

      tableEl.querySelectorAll('[data-card-idx]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          handleCardClick(Number(btn.getAttribute('data-card-idx')));
        });
      });

      syncVisualState();
    }

    function buildSortedBoardRows() {
      const base = loadKohukeLeaderboard().filter(function (r) { return !r.isYou; });
      const playerRow = {
        name: savedPlayerName || 'Sina',
        score: state.score,
        timeSec: elapsedSec,
        isYou: true
      };
      const merged = base.concat([playerRow]);
      merged.sort(function (a, b) {
        if (b.score !== a.score) return b.score - a.score;
        return (a.timeSec || 0) - (b.timeSec || 0);
      });
      return merged.slice(0, 5);
    }

    function renderEndOverlay() {
      if (destroyed || !containerEl) return;
      const tableEl = containerEl.querySelector('[data-memo-table]');
      const endStage = containerEl.querySelector('[data-memo-end-stage]');
      const footerEl = containerEl.querySelector('[data-memo-footer]');
      if (!endStage) return;

      if (endPhase === 'play') {
        endStage.setAttribute('hidden', '');
        endStage.innerHTML = '';
        if (tableEl) tableEl.removeAttribute('hidden');
        if (footerEl) footerEl.removeAttribute('hidden');
        return;
      }

      if (tableEl) tableEl.setAttribute('hidden', '');
      if (footerEl) footerEl.setAttribute('hidden', '');
      endStage.removeAttribute('hidden');

      const res = buildResult();
      const timeStr = formatClock(elapsedSec);

      if (endPhase === 'win-score') {
        const accPct = res.moves > 0 ? Math.min(100, Math.round((res.matchedPairs / res.moves) * 100)) : 100;
        endStage.innerHTML =
          '<div class="pm-memo-end-card">' +
            '<h4 class="pm-memo-end-title">Kõik 3 taset läbitud!</h4>' +
            '<div class="pm-memo-end-score">' + res.score + ' pt</div>' +
            '<div class="pm-memo-end-offer">🎁 Kampaaniakood: <strong>' + res.rewardCode + '</strong> • Täpsus ' + accPct + '%</div>' +
            '<div class="pm-memo-end-meta">' +
              '<span class="pm-memo-end-pill">3/3 taset (3→4→5 paari)</span>' +
              '<span class="pm-memo-end-pill">Aeg: ' + timeStr + '</span>' +
              (bestStreak >= 2 ? '<span class="pm-memo-end-pill">🔥 Seeria: ' + bestStreak + '×</span>' : '') +
            '</div>' +
            '<div class="pm-memo-end-actions">' +
              '<button type="button" class="pm-memo-cta" data-memo-to-board>Edasi üldtabelisse →</button>' +
              '<button type="button" class="pm-memo-reset" data-memo-end-restart>Mängi uuesti</button>' +
            '</div>' +
          '</div>';

        const toBoardBtn = endStage.querySelector('[data-memo-to-board]');
        if (toBoardBtn) {
          toBoardBtn.addEventListener('click', function () {
            endPhase = 'leaderboard';
            renderEndOverlay();
          });
        }
        const restBtn = endStage.querySelector('[data-memo-end-restart]');
        if (restBtn) restBtn.addEventListener('click', reset);
        return;
      }

      const rows = buildSortedBoardRows();
      const rowsHtml = rows.map(function (r, idx) {
        const label = escHtml(r.name) + (r.isYou ? ' (Sina)' : '');
        return (
          '<tr class="' + (r.isYou ? 'is-you' : '') + '">' +
            '<td>#' + (idx + 1) + '</td>' +
            '<td>' + label + '</td>' +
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
            ? '<form class="pm-memo-lb-form" data-memo-lb-form>' +
                '<input type="text" class="pm-memo-lb-input" data-memo-lb-name value="' + escHtml(savedPlayerName) + '" placeholder="Sinu nimi" maxlength="24" aria-label="Sinu nimi" />' +
                '<button type="submit" class="pm-memo-lb-add">Lisa üldtabelisse</button>' +
              '</form>'
            : '') +
          '<table class="pm-memo-lb-table" aria-label="Üldtabel">' +
            '<thead><tr><th>Koht</th><th>Osaleja</th><th>Skoor</th><th>Aeg</th></tr></thead>' +
            '<tbody>' + rowsHtml + '</tbody>' +
          '</table>' +
          '<div class="pm-memo-end-actions">' +
            '<button type="button" class="pm-memo-reset" data-memo-end-restart>Mängi uuesti</button>' +
            '<button type="button" class="pm-memo-reset" data-memo-lb-reset>Nulli edetabel</button>' +
            '<button type="button" class="pm-memo-cta" data-memo-end-continue>Jätka →</button>' +
          '</div>' +
        '</div>';

      const lbResetBtn = endStage.querySelector('[data-memo-lb-reset]');
      if (lbResetBtn) {
        lbResetBtn.addEventListener('click', function () {
          resetKohukeLeaderboard();
          addedToBoard = false;
          savedPlayerName = '';
          renderEndOverlay();
        });
      }

      const form = endStage.querySelector('[data-memo-lb-form]');
      if (form) {
        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          const input = form.querySelector('[data-memo-lb-name]');
          const val = input ? String(input.value || '').trim() : '';
          savedPlayerName = val || 'Sina';
          addedToBoard = true;
          const nextRows = buildSortedBoardRows();
          saveKohukeLeaderboard(nextRows);
          Core.emit(containerEl, 'submit', {
            module: 'memory-game',
            name: savedPlayerName,
            result: buildResult()
          }, opts.onSubmit);
          renderEndOverlay();
        });
      }

      const restBtn = endStage.querySelector('[data-memo-end-restart]');
      if (restBtn) restBtn.addEventListener('click', reset);

      const contBtn = endStage.querySelector('[data-memo-end-continue]');
      if (contBtn) {
        contBtn.addEventListener('click', function () {
          clearMemoTimers();
          const result = buildResult();
          if (typeof opts.onContinue === 'function') opts.onContinue(result);
          Core.emit(containerEl, 'continue', { module: 'memory-game', result: result });
        });
      }
    }

    function renderShell() {
      if (destroyed || !containerEl) return;

      const rootClasses = [
        'pm-memo-root',
        mode === 'fullscreen' ? 'pm-memo-root--fullscreen' : '',
        mode === 'standalone' ? 'pm-memo-root--standalone' : ''
      ].filter(Boolean).join(' ');
      const showOwnClose = mode === 'fullscreen' || (mode === 'standalone' && opts.closable);

      containerEl.innerHTML =
        '<div class="' + rootClasses + '" data-memo-root data-mode="' + mode + '" data-format="' + escHtml(activeFormat) + '">' +
          (showOwnClose
            ? '<button type="button" class="pm-memo-shell__close" data-memo-close aria-label="Sulge mäng">×</button>'
            : '') +
          '<div class="pm-memo-hero">' +
            '<h3 class="pm-memo-title">' + escHtml(opts.title || 'Leia kohukesepaarid') + '</h3>' +
            '<span class="pm-memo-hint" data-memo-hint>' + escHtml(opts.hint || 'Pööra kaks kaarti ja leia samad kohukesemaitsed') + '</span>' +
          '</div>' +
          '<div class="pm-memo-topbar">' +
            '<div class="pm-memo-bar">' +
              '<div class="pm-memo-bar__left">' +
                '<span class="pm-memo-level-pill" data-memo-level>' + LEVELS[levelIdx].label + '</span>' +
                '<span class="pm-memo-combo-pill" data-memo-combo hidden></span>' +
              '</div>' +
              '<div class="pm-score-medal pm-kohuke-score-wrap" data-memo-score-wrap aria-live="polite" aria-label="Skoor">' +
                MEDAL_SVG +
                '<span class="pm-score-medal__content">' +
                  '<span class="pm-score-medal__label">SKOOR</span>' +
                  '<strong class="pm-score-medal__value pm-score-hud__points" data-memo-bar-score>' + state.score + '</strong>' +
                  '<span class="pm-score-medal__unit">pt</span>' +
                '</span>' +
              '</div>' +
              '<div class="pm-memo-bar__right">' +
                '<span class="pm-memo-time-layer" aria-label="Mänguaeg">⏱ <span data-memo-time>00:00</span></span>' +
                '<button type="button" class="pm-memo-refresh-btn" data-memo-refresh title="Alusta uuesti 1. tasemest" aria-label="Alusta uuesti">↻</button>' +
                '<button type="button" class="pm-memo-sound-btn" data-memo-sound title="Lülita heli sisse/välja" aria-label="Heli">' + (Core.Sound && !Core.Sound.isEnabled() ? '🔇' : '🔊') + '</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="pm-memo-progress" aria-hidden="true"><span class="pm-memo-progress__fill" data-memo-progress-fill></span></div>' +
          '<div class="pm-memo-table" data-memo-table data-pairs="' + state.pairs + '"></div>' +
          '<div class="pm-memo-end-stage" data-memo-end-stage hidden></div>' +
        '</div>';

      const closeBtn = containerEl.querySelector('[data-memo-close]');
      if (closeBtn) {
        closeBtn.addEventListener('click', destroy);
      }

      const refreshBtn = containerEl.querySelector('[data-memo-refresh]');
      if (refreshBtn) {
        refreshBtn.addEventListener('click', reset);
      }

      const soundBtn = containerEl.querySelector('[data-memo-sound]');
      if (soundBtn && Core.Sound) {
        soundBtn.addEventListener('click', function () {
          const on = Core.Sound.toggle();
          soundBtn.textContent = on ? '🔊' : '🔇';
          soundBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
      }

      renderCards(true);
    }

    function setFormat(nextFormat) {
      if (destroyed || !containerEl) return;
      activeFormat = typeof nextFormat === 'string' && nextFormat ? nextFormat : 'auto';
      const rootEl = containerEl.querySelector('[data-memo-root]');
      if (rootEl) rootEl.setAttribute('data-format', activeFormat);
    }

    function setPairCount(nextPairs) {
      if (destroyed) return;
      sessionSeq += 1;
      clearMemoTimers();
      displayedScore = 0;
      cumulativeScore = 0;
      streak = 0;
      bestStreak = 0;
      endPhase = 'play';
      addedToBoard = false;
      resetClock();
      levelIdx = levelIndexForPairs(nextPairs);
      state = createMemoState(LEVELS[levelIdx].pairs, flavors);
      scoreCounter.reset(state.pairs);
      renderEndOverlay();
      renderCards(true);
      Core.emit(containerEl, 'scorechange', {
        module: 'memory-game',
        score: 0,
        delta: 0,
        matchedPairs: 0,
        moves: 0
      }, opts.onScoreChange);
      Core.emit(containerEl, 'statechange', {
        module: 'memory-game',
        pairCount: state.pairs,
        matchedPairs: 0,
        moves: 0,
        score: 0
      }, opts.onStateChange);
    }

    function reset() {
      if (destroyed) return;
      sessionSeq += 1;
      clearMemoTimers();
      if (stopMilkFn) {
        if (typeof stopMilkFn.stop === 'function') stopMilkFn.stop();
        else if (typeof stopMilkFn === 'function') stopMilkFn();
        stopMilkFn = null;
      }
      const milkHost = panelHost || containerEl.querySelector('[data-memo-root]') || containerEl;
      stopMilkFn = mountAmbientMilkWave(milkHost);
      displayedScore = 0;
      cumulativeScore = 0;
      streak = 0;
      bestStreak = 0;
      endPhase = 'play';
      addedToBoard = false;
      resetClock();
      levelIdx = 0;
      state = createMemoState(LEVELS[0].pairs, flavors);
      scoreCounter.reset(state.pairs);
      renderEndOverlay();
      renderCards(true);
      Core.emit(containerEl, 'scorechange', {
        module: 'memory-game',
        score: 0,
        delta: 0,
        matchedPairs: 0,
        moves: 0
      }, opts.onScoreChange);
    }

    function handleEscKey(ev) {
      if (ev && ev.key === 'Escape') destroy();
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      sessionSeq += 1;
      clearMemoTimers();
      if (mode === 'fullscreen') {
        window.removeEventListener('keydown', handleEscKey);
      }
      if (stopMilkFn) {
        if (typeof stopMilkFn.stop === 'function') stopMilkFn.stop();
        else if (typeof stopMilkFn === 'function') stopMilkFn();
        stopMilkFn = null;
      }
      if (Core.Sound && typeof Core.Sound.close === 'function') {
        Core.Sound.close();
      }
      if (containerEl) containerEl.innerHTML = '';
      Core.emit(containerEl, 'close', { module: 'memory-game' }, opts.onClose);
    }

    function forceWin() {
      if (destroyed) return;
      clearMemoTimers();
      levelIdx = LEVELS.length - 1;
      state = createMemoState(LEVELS[levelIdx].pairs, flavors);
      renderCards(false);
      for (let i = 0; i < state.cards.length; i += 1) {
        state.cards[i].flipped = true;
        state.cards[i].matched = true;
        state.cards[i].mismatch = false;
      }
      state.openedIndices = [];
      state.matchedPairs = state.pairs;
      state.moves = Math.max(state.moves, 12);
      state.score = Math.max(state.score, 1240);
      elapsedSec = Math.max(elapsedSec, 24);
      displayedScore = state.score;
      scoreCounter.reset(state.pairs);
      for (let i = 0; i < state.pairs; i += 1) {
        scoreCounter.recordMove(true, 100, 15);
      }
      paintClock();
      syncVisualState();
      Core.emit(containerEl, 'scorechange', {
        module: 'memory-game',
        score: state.score,
        delta: state.score,
        matchedPairs: state.matchedPairs,
        moves: state.moves
      }, opts.onScoreChange);
      Core.emit(containerEl, 'complete', buildResult(), opts.onComplete);
      transitionToEndFrame();
    }

    renderShell();
    const initialMilkHost = panelHost || containerEl.querySelector('[data-memo-root]') || containerEl;
    stopMilkFn = mountAmbientMilkWave(initialMilkHost);
    if (mode === 'fullscreen') {
      window.addEventListener('keydown', handleEscKey);
    }

    return {
      setPairCount: setPairCount,
      setFormat: setFormat,
      forceWin: forceWin,
      reset: reset,
      destroy: destroy,
      getState: function () { return buildResult(); }
    };
  }

  function mountFullscreenOverlay(options) {
    const opts = options || {};
    const hostParent = Core.resolveContainer(opts.mountTo) || document.body;
    if (!hostParent) return null;

    const overlayEl = document.createElement('div');
    overlayEl.className = 'pm-memo-overlay-shell';
    overlayEl.setAttribute('role', 'dialog');
    overlayEl.setAttribute('aria-modal', 'true');
    overlayEl.setAttribute('aria-label', 'Leia kohukesepaarid');
    hostParent.appendChild(overlayEl);

    const userOnClose = opts.onClose;
    const api = mountBrandMemoryGame(overlayEl, Object.assign({}, opts, {
      mode: 'fullscreen',
      onClose: function (detail) {
        if (overlayEl.parentNode) overlayEl.parentNode.removeChild(overlayEl);
        if (typeof userOnClose === 'function') userOnClose(detail);
      }
    }));

    return api;
  }

  window.mountBrandMemoryGame = mountBrandMemoryGame;
  AdModules.MemoryGame = Object.freeze({
    mount: mountBrandMemoryGame,
    mountOverlay: mountFullscreenOverlay,
    KOHUKE_FLAVORS: KOHUKE_FLAVORS,
    ASSET_PATHS: ASSET_PATHS
  });
})(window);
