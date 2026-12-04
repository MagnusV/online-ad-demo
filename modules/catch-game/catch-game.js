/**
 * AdModules.CatchGame — iseseisev "Püüa brändimärk" (Catch / Reflex & Combo) minimäng.
 *
 * Avalik API:
 *   const game = AdModules.CatchGame.mount('#slot', {
 *     durationSec: 15,
 *     targets: [...],
 *     theme: { accent, bonus, danger },
 *     onScoreChange: (state) => {},
 *     onComplete: (result) => {},
 *     onContinue: (result) => {},
 *     onLeadSubmit: (payload) => {},
 *     onClose: () => {}
 *   });
 *   game.start(); game.reset(); game.destroy();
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
      if (typeof cb === 'function') cb(detail);
      if (el && el.dispatchEvent) el.dispatchEvent(new CustomEvent('ad-mod:' + name, { detail: detail, bubbles: true }));
    }
  };

  const CUP_W = 76;
  const CUP_H = 92;

  // Normaliseeritud sümbolite punktid [-1..1] silindriliseks 3D-projektsiooniks kohvitopsi ümbrisele
  const CUP_SYMBOLS = Object.freeze({
    brand: [
      [0, -0.78], [0.22, -0.22], [0.80, -0.18], [0.34, 0.18], [0.48, 0.74],
      [0, 0.40], [-0.48, 0.74], [-0.34, 0.18], [-0.80, -0.18], [-0.22, -0.22]
    ],
    bonus: [
      [0, -0.82], [0.24, -0.22], [0.84, -0.18], [0.36, 0.18], [0.50, 0.78],
      [0, 0.42], [-0.50, 0.78], [-0.36, 0.18], [-0.84, -0.18], [-0.24, -0.22]
    ],
    'wrong-moon': [
      [0.36, -0.72], [-0.08, -0.66], [-0.46, -0.36], [-0.58, 0.06], [-0.44, 0.48],
      [-0.06, 0.72], [0.40, 0.66], [0.06, 0.48], [-0.14, 0.12], [-0.08, -0.30], [0.20, -0.56]
    ],
    'wrong-bolt': [
      [0.18, -0.80], [-0.56, 0.08], [-0.04, 0.08], [-0.24, 0.82], [0.58, -0.12], [0.06, -0.12]
    ],
    'wrong-tri': [
      [0, -0.74], [0.74, 0.64], [-0.74, 0.64]
    ]
  });

  /**
   * Joonistab tõelise 3D silindrilise-koonilise kohvitopsi mudeli antud pöördenurgaga `rotY` (rad).
   * `rotY = Math.PI` → topsi tagakülg (paberi õmblusjoon); `rotY = 0` → esikülg (kumerale pinnale projitseeritud sümbol + kaane joogiava).
   */
  function drawCoffeeCup3D(ctx, kind, rotY, timeSec, scaleVal, alphaVal) {
    if (!ctx) return;
    ctx.clearRect(0, 0, CUP_W, CUP_H);
    if (alphaVal <= 0.01 || scaleVal <= 0.05) return;

    const isBonus = kind === 'bonus';
    const isBrand = kind === 'brand' || isBonus;
    const cx = CUP_W * 0.5;
    const tiltX = 0.28;
    const sinT = Math.sin(tiltX);

    const yBot = 78;
    const rBot = 15.5;
    const yTop = 27;
    const rTop = 22.8;
    const ySlvTop = 38;
    const ySlvBot = 62;
    const yRimTop = 22;
    const yRimBot = 27.5;
    const rRim = 24.8;
    const yLidTop = 16.5;
    const rLidTop = 20.6;

    function radiusAtY(y) {
      const t = Core.clamp((y - yTop) / (yBot - yTop), 0, 1);
      return rTop + (rBot - rTop) * t;
    }

    const rSlvTop = radiusAtY(ySlvTop) + 1.0;
    const rSlvBot = radiusAtY(ySlvBot) + 1.0;

    function traceSleevePath() {
      ctx.beginPath();
      ctx.ellipse(cx, ySlvTop, rSlvTop, rSlvTop * sinT, 0, 0, Math.PI, false);
      ctx.lineTo(cx - rSlvBot, ySlvBot);
      ctx.ellipse(cx, ySlvBot, rSlvBot, rSlvBot * sinT, 0, Math.PI, 0, true);
      ctx.closePath();
    }

    ctx.save();
    ctx.globalAlpha = Core.clamp(alphaVal, 0, 1);
    const bob = Math.sin(timeSec * 4.2) * 1.4;
    ctx.translate(cx, CUP_H * 0.54 + bob);
    ctx.scale(scaleVal, scaleVal);
    ctx.translate(-cx, -CUP_H * 0.54);

    // 1. Pehme ruumiline vari topsi all
    const shGrad = ctx.createRadialGradient(cx, 84, 2, cx, 84, 21);
    shGrad.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
    shGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.ellipse(cx, 84, 21, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Õrn liikuv aur 3D kaane kohal
    ctx.save();
    ctx.strokeStyle = isBonus ? 'rgba(254, 240, 138, 0.48)' : 'rgba(226, 232, 240, 0.36)';
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    for (let s = -1; s <= 1; s += 1) {
      const sx = cx + s * 7.5;
      const sway = Math.sin(timeSec * 3.6 + s * 1.4) * 2.2;
      ctx.beginPath();
      ctx.moveTo(sx, 12.5);
      ctx.quadraticCurveTo(sx + sway, 8, sx - sway * 0.6, 3.5);
      ctx.stroke();
    }
    ctx.restore();

    // 3. Kooniline 3D topsi korpus (stuudiovalgustusega silindriline gradient)
    ctx.beginPath();
    ctx.moveTo(cx - rTop, yTop);
    ctx.lineTo(cx - rBot, yBot);
    ctx.ellipse(cx, yBot, rBot, rBot * sinT, 0, Math.PI, 0, true);
    ctx.lineTo(cx + rTop, yTop);
    ctx.closePath();

    const bodyGrad = ctx.createLinearGradient(cx - rTop, 0, cx + rTop, 0);
    if (isBonus) {
      bodyGrad.addColorStop(0, '#a16207');
      bodyGrad.addColorStop(0.28, '#fef9c3');
      bodyGrad.addColorStop(0.58, '#facc15');
      bodyGrad.addColorStop(0.88, '#854d0e');
      bodyGrad.addColorStop(1, '#fde047');
    } else {
      bodyGrad.addColorStop(0, '#94a3b8');
      bodyGrad.addColorStop(0.28, '#ffffff');
      bodyGrad.addColorStop(0.58, '#e2e8f0');
      bodyGrad.addColorStop(0.88, '#64748b');
      bodyGrad.addColorStop(1, '#cbd5e1');
    }
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    // 4. Tagakülje paberiõmblusjoon (nähtav kui tops keerab tagakülge!)
    const backTheta = rotY + Math.PI;
    const backCos = Math.cos(backTheta);
    if (backCos > 0.08) {
      const sx1 = cx + rTop * Math.sin(backTheta);
      const sy1 = yTop + rTop * backCos * sinT;
      const sx2 = cx + rBot * Math.sin(backTheta);
      const sy2 = yBot + rBot * backCos * sinT;
      ctx.save();
      ctx.strokeStyle = isBonus
        ? 'rgba(113, 63, 18, ' + (0.35 * backCos).toFixed(2) + ')'
        : 'rgba(51, 65, 85, ' + (0.34 * backCos).toFixed(2) + ')';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(sx1, sy1);
      ctx.lineTo(sx2, sy2);
      ctx.stroke();
      ctx.restore();
    }

    // 5. 3D paberkrae / ümbris (sleeve) ümber topsi keskosa
    traceSleevePath();
    const slvGrad = ctx.createLinearGradient(cx - rSlvTop, 0, cx + rSlvTop, 0);
    if (isBonus) {
      slvGrad.addColorStop(0, '#451a03');
      slvGrad.addColorStop(0.30, '#d97706');
      slvGrad.addColorStop(0.60, '#92400e');
      slvGrad.addColorStop(0.88, '#290f02');
      slvGrad.addColorStop(1, '#b45309');
    } else if (isBrand) {
      slvGrad.addColorStop(0, '#041a28');
      slvGrad.addColorStop(0.30, '#0e4c66');
      slvGrad.addColorStop(0.60, '#082f49');
      slvGrad.addColorStop(0.88, '#02101a');
      slvGrad.addColorStop(1, '#155e75');
    } else {
      slvGrad.addColorStop(0, '#0f172a');
      slvGrad.addColorStop(0.30, '#334155');
      slvGrad.addColorStop(0.60, '#1e293b');
      slvGrad.addColorStop(0.88, '#090e18');
      slvGrad.addColorStop(1, '#334155');
    }
    ctx.fillStyle = slvGrad;
    ctx.fill();

    // Krae ülemine ja alumine 3D servajoon
    ctx.strokeStyle = isBonus ? 'rgba(254, 240, 138, 0.65)' : (isBrand ? 'rgba(56, 189, 248, 0.55)' : 'rgba(148, 163, 184, 0.4)');
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(cx, ySlvTop, rSlvTop, rSlvTop * sinT, 0, 0, Math.PI, false);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx, ySlvBot, rSlvBot, rSlvBot * sinT, 0, 0, Math.PI, false);
    ctx.stroke();

    // 6. Tõeline 3D kumerale silindrile projitseeritud esikülje embleem ja sümbol
    const frontCos = Math.cos(rotY);
    if (frontCos > -0.22) {
      ctx.save();
      traceSleevePath();
      ctx.clip();

      const yCenter = 50.5;
      const angSpan = 0.52;
      const vSpan = 9.4;
      const lightBoost = Core.clamp(0.45 + 0.55 * Math.max(0, frontCos), 0.35, 1);

      // Embleemi ümar taustaketas silindri pinnal (28 punkti)
      ctx.beginPath();
      let started = false;
      for (let i = 0; i <= 28; i += 1) {
        const a = (i / 28) * Math.PI * 2;
        const theta = rotY + Math.cos(a) * angSpan;
        const py = yCenter + Math.sin(a) * vSpan;
        const r = radiusAtY(py) + 1.1;
        const px = cx + r * Math.sin(theta);
        const ppy = py + r * Math.cos(theta) * sinT;
        if (!started) { ctx.moveTo(px, ppy); started = true; }
        else ctx.lineTo(px, ppy);
      }
      ctx.closePath();
      ctx.fillStyle = isBonus ? '#3b1502' : '#06111c';
      ctx.globalAlpha = Core.clamp(alphaVal * lightBoost, 0, 1);
      ctx.fill();
      ctx.strokeStyle = isBonus ? '#fde047' : (isBrand ? '#38bdf8' : '#cbd5e1');
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Projitseeri sümboli polügoon kumerale pinnale
      const pts = CUP_SYMBOLS[kind] || CUP_SYMBOLS.brand;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i += 1) {
        const theta = rotY + pts[i][0] * (angSpan * 0.78);
        const py = yCenter + pts[i][1] * (vSpan * 0.80);
        const r = radiusAtY(py) + 1.15;
        const px = cx + r * Math.sin(theta);
        const ppy = py + r * Math.cos(theta) * sinT;
        if (i === 0) ctx.moveTo(px, ppy);
        else ctx.lineTo(px, ppy);
      }
      ctx.closePath();
      if (kind === 'wrong-tri') {
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 2.1;
        ctx.lineJoin = 'round';
        ctx.stroke();
      } else {
        ctx.fillStyle = isBonus ? '#fef08a' : (isBrand ? '#38bdf8' : '#f8fafc');
        ctx.fill();
      }
      ctx.restore();
    }

    // 7. 3D kaane serv (overhang rim)
    ctx.beginPath();
    ctx.moveTo(cx - rRim, yRimTop);
    ctx.lineTo(cx - rRim, yRimBot);
    ctx.ellipse(cx, yRimBot, rRim, rRim * sinT, 0, Math.PI, 0, true);
    ctx.lineTo(cx + rRim, yRimTop);
    ctx.closePath();

    const lidGrad = ctx.createLinearGradient(cx - rRim, 0, cx + rRim, 0);
    if (isBonus) {
      lidGrad.addColorStop(0, '#b45309');
      lidGrad.addColorStop(0.30, '#fef9c3');
      lidGrad.addColorStop(0.62, '#eab308');
      lidGrad.addColorStop(0.90, '#854d0e');
      lidGrad.addColorStop(1, '#fde047');
    } else {
      lidGrad.addColorStop(0, '#94a3b8');
      lidGrad.addColorStop(0.30, '#ffffff');
      lidGrad.addColorStop(0.62, '#e2e8f0');
      lidGrad.addColorStop(0.90, '#64748b');
      lidGrad.addColorStop(1, '#cbd5e1');
    }
    ctx.fillStyle = lidGrad;
    ctx.fill();

    // 8. 3D kõrgendatud kaas (dome) + kaanega kaasa pöörlev joogiava (sip hole)
    ctx.beginPath();
    ctx.moveTo(cx - rLidTop, yLidTop);
    ctx.lineTo(cx - rRim + 1.2, yRimTop);
    ctx.ellipse(cx, yRimTop, rRim - 1.2, (rRim - 1.2) * sinT, 0, Math.PI, 0, true);
    ctx.lineTo(cx + rLidTop, yLidTop);
    ctx.closePath();
    ctx.fillStyle = lidGrad;
    ctx.fill();

    // Kaane pealmine ellips
    ctx.beginPath();
    ctx.ellipse(cx, yLidTop, rLidTop, rLidTop * sinT, 0, 0, Math.PI * 2);
    ctx.fillStyle = isBonus ? '#fef08a' : '#f8fafc';
    ctx.fill();
    ctx.strokeStyle = isBonus ? '#ca8a04' : '#94a3b8';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Kaane sisering
    ctx.beginPath();
    ctx.ellipse(cx, yLidTop, rLidTop * 0.72, rLidTop * 0.72 * sinT, 0, 0, Math.PI * 2);
    ctx.strokeStyle = isBonus ? 'rgba(161, 98, 7, 0.35)' : 'rgba(100, 116, 139, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Pöörlev 3D joogiava (sip hole) kaane serval sünkroonis esikülje sümboliga
    const sipX = cx + rLidTop * 0.80 * Math.sin(rotY);
    const sipY = yLidTop + rLidTop * 0.80 * Math.cos(rotY) * sinT;
    ctx.fillStyle = isBonus ? '#451a03' : '#1e293b';
    ctx.beginPath();
    ctx.ellipse(sipX, sipY, 3.2, 1.35, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  const DEFAULT_TARGETS = Object.freeze([
    {
      id: 'brand',
      type: 'normal',
      cupKind: 'brand',
      label: 'Õige brändimärk (★)',
      points: 100,
      comboDelta: 1,
      weight: 50
    },
    {
      id: 'bonus',
      type: 'bonus',
      cupKind: 'bonus',
      label: 'Kuldne bränditops (★)',
      points: 250,
      comboDelta: 2,
      weight: 16
    },
    {
      id: 'decoy-moon',
      type: 'decoy',
      cupKind: 'wrong-moon',
      label: 'Vale sümbol (kuu)',
      points: -150,
      comboDelta: 0,
      weight: 12
    },
    {
      id: 'decoy-bolt',
      type: 'decoy',
      cupKind: 'wrong-bolt',
      label: 'Vale sümbol (välk)',
      points: -150,
      comboDelta: 0,
      weight: 11
    },
    {
      id: 'decoy-tri',
      type: 'decoy',
      cupKind: 'wrong-tri',
      label: 'Vale sümbol (kolmnurk)',
      points: -150,
      comboDelta: 0,
      weight: 11
    }
  ]);

  function getMultiplierForStreak(streak) {
    if (streak >= 10) return 4;
    if (streak >= 6) return 3;
    if (streak >= 3) return 2;
    return 1;
  }

  function getRankForScore(score) {
    if (score >= 2200) return { title: 'Kiire reflekside meister', code: 'REFLEKS25' };
    if (score >= 1200) return { title: 'Terav brändipüüdja', code: 'REFLEKS15' };
    if (score >= 500) return { title: 'Osav reaktsioon', code: 'REFLEKS10' };
    return { title: 'Hea algus!', code: 'REFLEKS5' };
  }

  function pickTarget(targets) {
    let total = 0;
    for (let i = 0; i < targets.length; i += 1) {
      total += Math.max(0, Number(targets[i].weight) || 1);
    }
    let roll = Math.random() * total;
    for (let i = 0; i < targets.length; i += 1) {
      roll -= Math.max(0, Number(targets[i].weight) || 1);
      if (roll <= 0) return targets[i];
    }
    return targets[0];
  }

  function randomBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  function mount(target, options) {
    const container = Core.resolveContainer(target);
    if (!container) return null;

    const opts = options || {};
    const durationSec = Math.max(3, Number(opts.durationSec) || 15);
    const durationMs = durationSec * 1000;
    const spawnMinMs = Number(opts.spawnMinMs) || 640;
    const spawnMaxMs = Number(opts.spawnMaxMs) || 980;
    const lifetimeMinMs = Number(opts.lifetimeMinMs) || 1750;
    const lifetimeMaxMs = Number(opts.lifetimeMaxMs) || 2400;
    const targets = Array.isArray(opts.targets) && opts.targets.length ? opts.targets : DEFAULT_TARGETS;
    const showFooterActions = opts.showFooterActions !== false;

    const rootEl = document.createElement('div');
    rootEl.className = 'ad-catch-root';

    if (opts.theme && typeof opts.theme === 'object') {
      if (opts.theme.accent) rootEl.style.setProperty('--ad-catch-accent', opts.theme.accent);
      if (opts.theme.bonus) rootEl.style.setProperty('--ad-catch-bonus', opts.theme.bonus);
      if (opts.theme.danger) rootEl.style.setProperty('--ad-catch-danger', opts.theme.danger);
      if (opts.theme.bg) rootEl.style.setProperty('--ad-catch-bg', opts.theme.bg);
    }

    let phase = 'ready'; // 'ready' | 'playing' | 'finished'
    let score = 0;
    let streak = 0;
    let multiplier = 1;
    let maxCombo = 0;
    let maxMultiplier = 1;
    let goodHits = 0;
    let decoyHits = 0;
    let missedGood = 0;
    let remainingMs = durationMs;
    let startTs = 0;
    let rafId = null;
    let spawnTimer = null;
    let activeTimers = [];
    let activeTargets = [];
    let destroyed = false;
    let lastTimeText = '';

    let arenaEl = null;
    let scoreEl = null;
    let comboPillEl = null;
    let comboEl = null;
    let timeEl = null;
    let fillEl = null;
    let footerEl = null;

    function registerTimeout(fn, delay) {
      const id = setTimeout(function () {
        const idx = activeTimers.indexOf(id);
        if (idx !== -1) activeTimers.splice(idx, 1);
        fn();
      }, delay);
      activeTimers.push(id);
      return id;
    }

    function clearAllTimers() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (spawnTimer) {
        clearTimeout(spawnTimer);
        spawnTimer = null;
      }
      for (let i = 0; i < activeTimers.length; i += 1) {
        clearTimeout(activeTimers[i]);
      }
      activeTimers = [];
      activeTargets = [];
    }

    function buildSummaryResult() {
      const totalAttempts = goodHits + decoyHits + missedGood;
      const accuracyPct = totalAttempts > 0 ? Math.round((goodHits / totalAttempts) * 100) : 0;
      const rank = getRankForScore(score);
      return {
        module: 'catch-game',
        score: score,
        hits: goodHits,
        goodHits: goodHits,
        decoyHits: decoyHits,
        misses: missedGood,
        accuracyPct: accuracyPct,
        maxCombo: maxCombo,
        maxMultiplier: maxMultiplier,
        tierTitle: rank.title,
        rewardCode: rank.code,
        durationSec: durationSec
      };
    }

    function setNumText(el, val, fast) {
      if (!el) return;
      if (typeof Core.setRollText === 'function') {
        Core.setRollText(el, val, { fast: Boolean(fast) });
      } else {
        el.textContent = String(val);
      }
    }

    function updateHud() {
      setNumText(scoreEl, String(score), true);
      setNumText(comboEl, 'x' + multiplier, true);
      if (comboPillEl) comboPillEl.classList.toggle('is-hot', multiplier >= 2);
      const secText = (Math.max(0, remainingMs) / 1000).toFixed(1) + ' s';
      if (secText !== lastTimeText) {
        lastTimeText = secText;
        if (timeEl) timeEl.textContent = secText;
      }
      if (fillEl) {
        fillEl.style.transform = 'scaleX(' + Core.clamp(remainingMs / durationMs, 0, 1).toFixed(4) + ')';
      }
    }

    function spawnPopup(xPct, yPct, text, type) {
      if (!arenaEl || destroyed) return;
      const pop = document.createElement('span');
      pop.className = 'ad-catch-popup ad-catch-popup--' + type;
      pop.style.left = xPct.toFixed(1) + '%';
      pop.style.top = yPct.toFixed(1) + '%';
      pop.textContent = text;
      arenaEl.appendChild(pop);
      registerTimeout(function () {
        if (pop.parentNode) pop.parentNode.removeChild(pop);
      }, 700);
    }

    function spawnSparks(xPct, yPct, type) {
      if (!arenaEl || destroyed) return;
      const colors = type === 'bonus'
        ? ['#fef08a', '#facc15', '#ffffff']
        : (type === 'decoy' ? ['#fda4af', '#f43f5e'] : ['#e9d5ff', '#c084fc', '#ffffff']);
      const count = type === 'bonus' ? 8 : 6;
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const dist = 20 + Math.random() * 22;
        const spark = document.createElement('span');
        spark.className = 'ad-catch-spark';
        spark.style.left = xPct.toFixed(1) + '%';
        spark.style.top = yPct.toFixed(1) + '%';
        spark.style.background = colors[i % colors.length];
        spark.style.setProperty('--sx', (Math.cos(angle) * dist).toFixed(1) + 'px');
        spark.style.setProperty('--sy', (Math.sin(angle) * dist).toFixed(1) + 'px');
        arenaEl.appendChild(spark);
        registerTimeout(function () {
          if (spark.parentNode) spark.parentNode.removeChild(spark);
        }, 440);
      }
    }

    function pickSafeCoords() {
      for (let attempt = 0; attempt < 12; attempt += 1) {
        const x = randomBetween(11, 89);
        const y = randomBetween(16, 84);
        let overlaps = false;
        for (let i = 0; i < activeTargets.length; i += 1) {
          const dx = activeTargets[i].x - x;
          const dy = activeTargets[i].y - y;
          if (Math.sqrt(dx * dx + dy * dy) < 20) {
            overlaps = true;
            break;
          }
        }
        if (!overlaps) return { x: x, y: y };
      }
      return { x: randomBetween(12, 88), y: randomBetween(18, 82) };
    }

    function spawnOneTarget() {
      if (destroyed || phase !== 'playing' || !arenaEl) return;
      const spec = pickTarget(targets);
      const pos = pickSafeCoords();
      const lifetime = randomBetween(lifetimeMinMs, lifetimeMaxMs);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ad-catch-target ad-catch-target--' + spec.type + (spec.cupKind ? ' ad-catch-target--3d' : '');
      btn.style.left = pos.x.toFixed(1) + '%';
      btn.style.top = pos.y.toFixed(1) + '%';
      btn.setAttribute('aria-label', spec.label);

      let cupCtx = null;
      if (spec.cupKind) {
        const cvs = document.createElement('canvas');
        cvs.className = 'ad-catch-cup-canvas';
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        cvs.width = Math.round(CUP_W * dpr);
        cvs.height = Math.round(CUP_H * dpr);
        cupCtx = cvs.getContext ? cvs.getContext('2d') : null;
        if (cupCtx && dpr !== 1) cupCtx.scale(dpr, dpr);
        btn.appendChild(cvs);
      } else {
        btn.innerHTML = spec.svg || '';
      }

      const spawnTs = performance.now();
      const record = {
        x: pos.x,
        y: pos.y,
        el: btn,
        cupKind: spec.cupKind || null,
        cupCtx: cupCtx,
        spawnTs: spawnTs,
        lifetime: lifetime,
        spinDir: Math.random() < 0.5 ? 1 : -1,
        rotY: Math.PI,
        handled: false
      };
      activeTargets.push(record);

      if (cupCtx) {
        const reduced = typeof Core.prefersReducedMotion === 'function' && Core.prefersReducedMotion();
        drawCoffeeCup3D(cupCtx, spec.cupKind, reduced ? 0 : record.spinDir * Math.PI, spawnTs / 1000, reduced ? 1 : 0.42, 1);
      }

      function removeRecord() {
        const idx = activeTargets.indexOf(record);
        if (idx !== -1) activeTargets.splice(idx, 1);
      }

      btn.addEventListener('pointerdown', function (ev) {
        ev.preventDefault();
        if (record.handled || phase !== 'playing' || destroyed) return;
        record.handled = true;
        removeRecord();
        btn.classList.add('is-hit');

        let delta = 0;
        if (spec.type === 'decoy') {
          decoyHits += 1;
          streak = 0;
          multiplier = 1;
          delta = Number(spec.points) || -150;
          score = Math.max(0, score + delta);
          btn.classList.add('is-wrong-hit');
          spawnPopup(pos.x, pos.y, 'Vale sümbol! ' + delta + ' pt', 'decoy');
          spawnSparks(pos.x, pos.y, 'decoy');
        } else {
          goodHits += 1;
          streak += Math.max(1, Number(spec.comboDelta) || 1);
          if (streak > maxCombo) maxCombo = streak;
          multiplier = getMultiplierForStreak(streak);
          if (multiplier > maxMultiplier) maxMultiplier = multiplier;
          delta = (Number(spec.points) || 100) * multiplier;
          score += delta;
          const multTag = multiplier > 1 ? ' (x' + multiplier + ')' : '';
          spawnPopup(pos.x, pos.y, '+' + delta + ' pt' + multTag, spec.type);
          spawnSparks(pos.x, pos.y, spec.type);
        }

        updateHud();
        Core.emit(container, 'scorechange', {
          module: 'catch-game',
          score: score,
          delta: delta,
          streak: streak,
          multiplier: multiplier,
          targetType: spec.type
        }, opts.onScoreChange);

        registerTimeout(function () {
          if (btn.parentNode) btn.parentNode.removeChild(btn);
        }, 250);
      });

      arenaEl.appendChild(btn);

      registerTimeout(function () {
        if (record.handled || destroyed) return;
        record.handled = true;
        removeRecord();
        if (spec.type !== 'decoy' && phase === 'playing') {
          missedGood += 1;
        }
        if (btn.parentNode) btn.parentNode.removeChild(btn);
      }, lifetime);
    }

    function updateCups3D(now) {
      const reduced = typeof Core.prefersReducedMotion === 'function' && Core.prefersReducedMotion();
      const timeSec = now / 1000;
      for (let i = 0; i < activeTargets.length; i += 1) {
        const rec = activeTargets[i];
        if (!rec.cupCtx || !rec.cupKind || rec.handled) continue;
        const age = Math.max(0, now - rec.spawnTs);
        const turnInMs = 580;
        const turnOutMs = 380;
        let rotY = 0;
        let scaleVal = 1;
        let alphaVal = 1;

        if (!reduced) {
          if (age < turnInMs) {
            // Sisse tulek: tagaküljelt (180°) keerab 3D mudel ennast esiküljega ette (0°)
            const u = age / turnInMs;
            const c1 = 1.35;
            const c3 = c1 + 1;
            const easeBack = 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
            rotY = rec.spinDir * Math.PI * (1 - easeBack);
            scaleVal = 0.36 + 0.64 * Math.min(1.06, easeBack);
            alphaVal = Core.clamp(u * 2.6, 0, 1);
          } else if (age > rec.lifetime - turnOutMs) {
            // Lahkumine: keerab ennast uuesti ümber (0° → 180°) ja kaob
            const v = Core.clamp((age - (rec.lifetime - turnOutMs)) / turnOutMs, 0, 1);
            const easeIn = v * v;
            rotY = -rec.spinDir * Math.PI * easeIn;
            scaleVal = 1 - 0.56 * easeIn;
            alphaVal = 1 - Math.pow(v, 1.8);
          } else {
            // Esikülg ees: kerge elav 3D-õõtsumine
            rotY = Math.sin((age - turnInMs) * 0.0046) * 0.16;
            scaleVal = 1;
            alphaVal = 1;
          }
        }
        rec.rotY = rotY;
        drawCoffeeCup3D(rec.cupCtx, rec.cupKind, rotY, timeSec, scaleVal, alphaVal);
      }
    }

    function scheduleNextSpawn() {
      if (destroyed || phase !== 'playing') return;
      const delay = randomBetween(spawnMinMs, spawnMaxMs);
      spawnTimer = setTimeout(function () {
        spawnTimer = null;
        if (phase !== 'playing' || destroyed) return;
        spawnOneTarget();
        scheduleNextSpawn();
      }, delay);
    }

    function renderOverlay() {
      if (!arenaEl) return;
      const prev = arenaEl.querySelector('[data-catch-overlay]');
      if (prev) prev.remove();

      if (phase === 'ready') {
        const ov = document.createElement('div');
        ov.className = 'ad-catch-overlay';
        ov.setAttribute('data-catch-overlay', '');
        ov.innerHTML =
          '<span class="ad-catch-overlay__badge">' + durationSec + ' sekundit • Õige sümbol: ★</span>' +
          '<h4 class="ad-catch-overlay__title">Püüa õige sümboliga kohvitopsid!</h4>' +
          '<p class="ad-catch-overlay__sub">Keerlevate kohvitopside peal on erinevad märgid. Klõpsa ainult <strong>★ tähega</strong> topse (+100 / kuldne +250) ja väldi muid sümboleid (☾ ⚡ ▲ = vale sümbol).</p>' +
          '<button type="button" class="ad-catch-btn ad-catch-btn--gold" data-catch-start style="flex:0 0 auto;min-width:168px;">Alusta mängu</button>';
        arenaEl.appendChild(ov);
        const startBtn = ov.querySelector('[data-catch-start]');
        if (startBtn) startBtn.addEventListener('click', start);
        return;
      }

      if (phase === 'finished') {
        const res = buildSummaryResult();
        const ov = document.createElement('div');
        ov.className = 'ad-catch-overlay';
        ov.setAttribute('data-catch-overlay', '');
        ov.innerHTML =
          '<span class="ad-catch-overlay__badge">' + Core.escapeHtml(res.tierTitle) + '</span>' +
          '<h4 class="ad-catch-overlay__title">Aeg läbi! Kogusid ' + res.score + ' pt</h4>' +
          '<div class="ad-catch-summary-grid">' +
            '<div class="ad-catch-summary-card"><span>Skoor</span><strong data-roll-number>' + res.score + '</strong></div>' +
            '<div class="ad-catch-summary-card"><span>Täpsus</span><strong>' + res.accuracyPct + '%</strong></div>' +
            '<div class="ad-catch-summary-card"><span>Kõrgeim kombo</span><strong>x' + res.maxMultiplier + '</strong></div>' +
          '</div>' +
          '<p class="ad-catch-overlay__sub">Sooduskood: <strong>' + Core.escapeHtml(res.rewardCode) + '</strong></p>';
        arenaEl.appendChild(ov);
        if (typeof Core.animateNumbers === 'function') Core.animateNumbers(ov);
      }
    }

    function renderFooter() {
      if (!footerEl) return;
      if (!showFooterActions) {
        footerEl.innerHTML = '';
        return;
      }
      if (phase === 'finished') {
        const res = buildSummaryResult();
        footerEl.innerHTML =
          '<button type="button" class="ad-catch-btn ad-catch-btn--primary" data-catch-continue>Jätka andmekogumisele →</button>' +
          '<button type="button" class="ad-catch-btn ad-catch-btn--secondary" data-catch-restart>Mängi uuesti</button>';
        const contBtn = footerEl.querySelector('[data-catch-continue]');
        const restBtn = footerEl.querySelector('[data-catch-restart]');
        if (contBtn) {
          contBtn.addEventListener('click', function () {
            Core.emit(container, 'continue', res, opts.onContinue);
          });
        }
        if (restBtn) restBtn.addEventListener('click', start);
      } else if (phase === 'playing') {
        footerEl.innerHTML =
          '<button type="button" class="ad-catch-btn ad-catch-btn--secondary" data-catch-restart style="flex:1 1 auto;">Alusta otsast</button>' +
          '<button type="button" class="ad-catch-btn ad-catch-btn--secondary" data-catch-skip>Vormile →</button>';
        const restBtn = footerEl.querySelector('[data-catch-restart]');
        const skipBtn = footerEl.querySelector('[data-catch-skip]');
        if (restBtn) restBtn.addEventListener('click', start);
        if (skipBtn) {
          skipBtn.addEventListener('click', function () {
            clearAllTimers();
            phase = 'finished';
            Core.emit(container, 'continue', buildSummaryResult(), opts.onContinue);
          });
        }
      } else {
        footerEl.innerHTML =
          '<button type="button" class="ad-catch-btn ad-catch-btn--gold" data-catch-start>Alusta mängu</button>' +
          '<button type="button" class="ad-catch-btn ad-catch-btn--secondary" data-catch-skip>Vormile →</button>';
        const startBtn = footerEl.querySelector('[data-catch-start]');
        const skipBtn = footerEl.querySelector('[data-catch-skip]');
        if (startBtn) startBtn.addEventListener('click', start);
        if (skipBtn) {
          skipBtn.addEventListener('click', function () {
            Core.emit(container, 'continue', buildSummaryResult(), opts.onContinue);
          });
        }
      }
    }

    function finishGame() {
      clearAllTimers();
      phase = 'finished';
      remainingMs = 0;
      if (arenaEl) {
        arenaEl.querySelectorAll('.ad-catch-target').forEach(function (el) { el.remove(); });
      }
      updateHud();
      renderOverlay();
      renderFooter();
      const result = buildSummaryResult();
      Core.emit(container, 'complete', result, opts.onComplete);
      Core.emit(container, 'statechange', { module: 'catch-game', phase: 'finished', result: result }, opts.onStateChange);
    }

    function start() {
      if (destroyed) return;
      clearAllTimers();
      phase = 'playing';
      score = 0;
      streak = 0;
      multiplier = 1;
      maxCombo = 0;
      maxMultiplier = 1;
      goodHits = 0;
      decoyHits = 0;
      missedGood = 0;
      remainingMs = durationMs;
      lastTimeText = '';

      if (arenaEl) arenaEl.innerHTML = '';
      updateHud();
      renderFooter();

      startTs = performance.now();
      spawnOneTarget();
      scheduleNextSpawn();

      function tick(now) {
        if (destroyed || phase !== 'playing') {
          rafId = null;
          return;
        }
        const elapsed = Math.max(0, now - startTs);
        remainingMs = Math.max(0, durationMs - elapsed);
        updateCups3D(now);
        updateHud();
        if (remainingMs <= 0) {
          finishGame();
          return;
        }
        rafId = requestAnimationFrame(tick);
      }

      rafId = requestAnimationFrame(tick);
      Core.emit(container, 'statechange', { module: 'catch-game', phase: 'playing' }, opts.onStateChange);
    }

    function renderBase() {
      rootEl.innerHTML =
        '<div class="ad-catch-hud">' +
          '<div class="ad-catch-stats">' +
            '<span class="ad-catch-pill">Skoor: <strong data-catch-score data-roll-number="fast">0</strong></span>' +
            '<span class="ad-catch-pill ad-catch-pill--combo" data-catch-combo-pill>Kombo: <strong data-catch-combo data-roll-number="fast">x1</strong></span>' +
          '</div>' +
          '<span class="ad-catch-pill">Aeg: <strong data-catch-time>' + durationSec.toFixed(1) + ' s</strong></span>' +
        '</div>' +
        '<div class="ad-catch-timer-bar" aria-hidden="true">' +
          '<div class="ad-catch-timer-fill" data-catch-fill></div>' +
        '</div>' +
        '<div class="ad-catch-arena" data-catch-arena role="region" aria-label="Püüa brändimärk mänguala"></div>' +
        '<div class="ad-catch-legend" aria-hidden="true">' +
          '<span class="ad-catch-legend__item"><i class="ad-catch-legend__dot ad-catch-legend__dot--normal"></i>★ Õige sümbol +100</span>' +
          '<span class="ad-catch-legend__item"><i class="ad-catch-legend__dot ad-catch-legend__dot--bonus"></i>★ Kuldne tops +250</span>' +
          '<span class="ad-catch-legend__item"><i class="ad-catch-legend__dot ad-catch-legend__dot--decoy"></i>☾ ⚡ ▲ Vale sümbol -150</span>' +
        '</div>' +
        '<div class="ad-catch-actions" data-catch-footer></div>';

      arenaEl = rootEl.querySelector('[data-catch-arena]');
      scoreEl = rootEl.querySelector('[data-catch-score]');
      comboPillEl = rootEl.querySelector('[data-catch-combo-pill]');
      comboEl = rootEl.querySelector('[data-catch-combo]');
      timeEl = rootEl.querySelector('[data-catch-time]');
      fillEl = rootEl.querySelector('[data-catch-fill]');
      footerEl = rootEl.querySelector('[data-catch-footer]');
    }

    function reset() {
      if (destroyed) return;
      clearAllTimers();
      phase = 'ready';
      score = 0;
      streak = 0;
      multiplier = 1;
      maxCombo = 0;
      maxMultiplier = 1;
      goodHits = 0;
      decoyHits = 0;
      missedGood = 0;
      remainingMs = durationMs;
      lastTimeText = '';
      if (arenaEl) arenaEl.innerHTML = '';
      updateHud();
      renderOverlay();
      renderFooter();
      Core.emit(container, 'statechange', { module: 'catch-game', phase: 'ready' }, opts.onStateChange);
    }

    function destroy() {
      destroyed = true;
      clearAllTimers();
      if (rootEl.parentNode) rootEl.parentNode.removeChild(rootEl);
      Core.emit(container, 'close', { module: 'catch-game' }, opts.onClose);
    }

    container.innerHTML = '';
    container.appendChild(rootEl);
    renderBase();

    if (opts.autoStart) {
      start();
    } else {
      renderOverlay();
      renderFooter();
    }

    function forceWin() {
      if (destroyed) return;
      score = Math.max(score, 2400);
      goodHits = Math.max(goodHits, 14);
      maxCombo = Math.max(maxCombo, 6);
      maxMultiplier = Math.max(maxMultiplier, 4);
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
          multiplier: multiplier,
          maxCombo: maxCombo,
          maxMultiplier: maxMultiplier,
          goodHits: goodHits,
          decoyHits: decoyHits,
          missedGood: missedGood,
          remainingMs: remainingMs,
          summary: buildSummaryResult()
        };
      }
    };
  }

  AdModules.CatchGame = Object.freeze({
    DEFAULT_TARGETS: DEFAULT_TARGETS,
    getMultiplierForStreak: getMultiplierForStreak,
    mount: mount
  });
})(window);
