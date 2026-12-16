/**
 * AdModules.TrayGame: mäng "Püüa" (kandikuga püüdmine ja virna ladumine).
 * Kasutab AdModules.Core ja AdModules.TrayEngine.
 * Liides: mount(container, options) -> { reset, destroy, forceWin, getState }.
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core;
  const Engine = AdModules.TrayEngine;
  const esc = Core ? Core.escapeHtml : function (v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  const STORAGE_KEY = 'ad_mod_tray_game_v1';
  const TOUCH_LIFT_PX = 70;
  const COUNTDOWN_STEP_MS = 750;
  const DEFAULT_GOALS = [
    { score: 250, pct: 10 },
    { score: 550, pct: 15 },
    { score: 900, pct: 20 }
  ];

  function sound(kind, streak) {
    if (Core && Core.Sound) Core.Sound.play(kind, streak);
  }

  function soundIcon() {
    const on = !Core || !Core.Sound || Core.Sound.isEnabled();
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z' +
      (on ? 'M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.5a7.8 7.8 0 0 1 0 11' : 'M16 9.5l5 5M21 9.5l-5 5') +
      '"/></svg>';
  }

  function normalizeGoals(raw) {
    const src = Array.isArray(raw) && raw.length ? raw : DEFAULT_GOALS;
    const out = [];
    for (let i = 0; i < src.length; i += 1) {
      const g = src[i];
      if (!g) continue;
      const sc = Math.max(1, Math.floor(Number(g.score) || 0));
      const pct = Math.max(0, Math.floor(Number(g.pct) || 0));
      if (sc > 0) out.push({ score: sc, pct: pct });
    }
    out.sort(function (a, b) { return a.score - b.score; });
    return out.length ? out : DEFAULT_GOALS.slice();
  }

  function calcRewardPct(score, goals) {
    let best = 0;
    for (let i = 0; i < goals.length; i += 1) {
      if (score >= goals[i].score && goals[i].pct > best) {
        best = goals[i].pct;
      }
    }
    return best;
  }

  function readStorage(key) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return null;
      const data = JSON.parse(raw);
      return data && typeof data === 'object' ? data : null;
    } catch (_) {
      return null;
    }
  }

  function writeStorage(key, data) {
    try {
      window.localStorage.setItem(key, JSON.stringify(data));
    } catch (_) {}
  }

  function emitEvent(host, name, detail, cb) {
    if (Core && typeof Core.emit === 'function') {
      Core.emit(host, name, detail, cb);
      return;
    }
    if (typeof cb === 'function') {
      try { cb(detail); } catch (_) {}
    }
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function createDefaultTheme(brandLabel) {
    const initial = (brandLabel || 'M').trim().slice(0, 2).toUpperCase();

    return {
      drawBack: function (ctx, w, h, info) {
        ctx.fillStyle = '#eceeed';
        ctx.fillRect(0, 0, w, h);

        // Põrandajoon
        const fy = info && info.floorY ? info.floorY : h - 36;
        ctx.fillStyle = '#dfe3e1';
        ctx.fillRect(0, fy, w, h - fy);
        ctx.strokeStyle = '#c5cbc8';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, fy + 0.5);
        ctx.lineTo(w, fy + 0.5);
        ctx.stroke();
      },

      drawItem: function (ctx, kind, x, y, w, h, state) {
        const st = state || {};
        ctx.save();
        ctx.globalAlpha = st.alpha == null ? 1 : st.alpha;
        ctx.translate(x, y);
        if (st.rotation) ctx.rotate(st.rotation);

        const hw = w * 0.5;
        const hh = h * 0.5;

        if (kind === 'mark' || kind === 'gold' || kind === 'wrong') {
          const fill = kind === 'gold' ? '#e5b842' : (kind === 'wrong' ? '#b84a48' : '#4a5d59');
          const stroke = kind === 'gold' ? '#9e7415' : (kind === 'wrong' ? '#7a2826' : '#2c3a37');
          // Kergelt kooniline tops
          ctx.beginPath();
          ctx.moveTo(-hw * 0.92, -hh);
          ctx.lineTo(hw * 0.92, -hh);
          ctx.lineTo(hw * 0.74, hh);
          ctx.lineTo(-hw * 0.74, hh);
          ctx.closePath();
          ctx.fillStyle = fill;
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = stroke;
          ctx.stroke();

          // Kaas / ülemine serv
          roundRectPath(ctx, -hw * 0.98, -hh - 2, w * 0.98, Math.max(4, h * 0.16), 2);
          ctx.fillStyle = stroke;
          ctx.fill();

          // Märgis
          ctx.fillStyle = '#ffffff';
          ctx.font = '700 ' + Math.max(10, Math.round(h * 0.42)) + 'px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const sym = kind === 'gold' ? '★' : (kind === 'wrong' ? '✕' : initial);
          ctx.fillText(sym, 0, h * 0.06);
        } else if (kind === 'ice') {
          const r = Math.min(hw, hh);
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fillStyle = '#4e9bc2';
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = '#2a6b8c';
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.font = '700 ' + Math.max(11, Math.round(r * 1.15)) + 'px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('❄', 0, 1);
        } else if (kind === 'magnet') {
          const r = Math.min(hw, hh);
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fillStyle = '#7558a8';
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = '#4c3575';
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.font = '700 ' + Math.max(11, Math.round(r * 1.1)) + 'px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('U', 0, 1);
        }

        ctx.restore();
      },

      drawTray: function (ctx, x, y, w, state) {
        const st = state || {};
        const h = Math.max(10, Math.round(w * 0.16));
        ctx.save();
        ctx.translate(x, y + h * 0.45);
        if (st.tilt) ctx.rotate(st.tilt);
        roundRectPath(ctx, -w * 0.5, -h * 0.5, w, h, 4);
        ctx.fillStyle = '#333938';
        ctx.fill();
        ctx.fillStyle = '#5a6361';
        ctx.fillRect(-w * 0.46, -h * 0.5, w * 0.92, Math.max(2, h * 0.28));
        ctx.restore();
      },

      drawCounter: function (ctx, side, w, h, state) {
        const st = state || {};
        const progress = Math.max(0, Math.min(1, st.progress || 0));
        const cw = Math.max(44, Math.min(w * 0.17, 74));
        const ch = Math.max(66, Math.min(h * 0.24, 120));
        const x = side === 'left' ? 0 : w - cw;
        const y = h - ch;

        ctx.save();
        ctx.fillStyle = '#d3dbd7';
        ctx.fillRect(x, y, cw, ch);
        if (progress > 0) {
          ctx.fillStyle = '#4a7c66';
          ctx.fillRect(x, y + ch * (1 - progress), cw, ch * progress);
        }
        ctx.strokeStyle = '#5c6965';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, cw - 2, ch - 2);

        ctx.fillStyle = progress > 0.5 ? '#ffffff' : '#1f2624';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Lett', x + cw * 0.5, y + ch * 0.44);
        ctx.font = '600 11px system-ui, sans-serif';
        ctx.fillText(side === 'left' ? '←' : '→', x + cw * 0.5, y + ch * 0.68);
        ctx.restore();
      },

      drawEffect: function (ctx, name, x, y, t, info) {
        const inf = info || {};
        const p = Math.max(0, Math.min(1, t));
        const alpha = p < 0.7 ? 1 : (1 - p) / 0.3;
        const label = inf.text || (inf.points > 0 ? '+' + inf.points : (inf.points < 0 ? String(inf.points) : ''));
        if (!label) return;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const fy = y - p * 34;
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.strokeText(label, x, fy);
        ctx.fillStyle = name === 'wrong' || name === 'drop' ? '#a63331' : (name === 'deliver' || name === 'combo' ? '#1e6b4c' : '#222826');
        ctx.fillText(label, x, fy);
        ctx.restore();
      }
    };
  }

  function mount(target, options) {
    const host = Core ? Core.resolveContainer(target) : (typeof target === 'string' ? document.querySelector(target) : target);
    if (!host) return null;

    const opts = options || {};
    const calm = Core && typeof Core.prefersReducedMotion === 'function'
      ? Core.prefersReducedMotion()
      : (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const title = opts.title || 'Püüa';
    const brand = opts.brand ? String(opts.brand) : '';
    const prefix = opts.codePrefix || 'PYYA';
    const goals = normalizeGoals(opts.goals);
    const storageKey = opts.storageKey || STORAGE_KEY;
    const hasExplicitSeed = opts.seed != null && opts.seed !== '';

    const theme = Object.assign({}, createDefaultTheme(brand), opts.theme || {});

    let dead = false;
    let bestScore = 0;
    const stored = readStorage(storageKey);
    if (stored) {
      bestScore = Math.max(0, Math.floor(Number(stored.bestScore) || 0));
    }

    // Ehita DOM
    let livesHtml = '';
    for (let i = 0; i < Engine.MAX_LIVES; i += 1) {
      livesHtml += '<span class="tr-life" data-tr-life="' + i + '" aria-hidden="true"></span>';
    }

    host.innerHTML =
      '<div class="tr-root' + (calm ? ' is-calm' : '') + '">' +
        '<div class="tr-layout">' +
          '<header class="tr-head">' +
            '<div class="tr-head__top">' +
              '<h3 class="tr-title">' + esc(title) + '</h3>' +
              '<div class="tr-head__btns">' +
                '<button type="button" class="tr-pause-btn" data-tr-pause aria-label="Paus" title="Paus (klahv P)">II</button>' +
                '<button type="button" class="tr-sound" data-tr-sound aria-label="Heli" title="Heli">' + soundIcon() + '</button>' +
              '</div>' +
            '</div>' +
            '<div class="tr-stats">' +
              '<span class="tr-stat tr-stat--score" aria-live="polite"><strong data-tr-score>0</strong> punkti</span>' +
              '<span class="tr-stat">Aeg <strong data-tr-time>60</strong> s</span>' +
              '<span class="tr-stat">Kordaja <strong data-tr-mult>x1</strong></span>' +
              '<span class="tr-lives" data-tr-lives aria-label="Elud">' + livesHtml + '</span>' +
            '</div>' +
            '<div class="tr-meta">' +
              '<span class="tr-best">Rekord <strong data-tr-best>' + bestScore + '</strong></span>' +
              '<span class="tr-powers" data-tr-powers></span>' +
            '</div>' +
            '<div class="tr-bar" data-tr-bar>' +
              '<div class="tr-bar__track"><div class="tr-bar__fill" data-tr-fill style="width:0%"></div>' + goals.map(function (g, n) {
                return n < goals.length - 1 ? '<i style="left:' + (g.score / goals[goals.length - 1].score * 100) + '%"></i>' : '';
              }).join('') + '</div>' +
              '<span class="tr-bar__label" data-tr-bar-label></span>' +
            '</div>' +
            '<button type="button" class="tr-claim" data-tr-claim hidden></button>' +
          '</header>' +
          '<div class="tr-stage" data-tr-stage>' +
            '<canvas class="tr-canvas" data-tr-canvas aria-label="Mänguväli"></canvas>' +
            '<div class="tr-countdown" data-tr-countdown hidden aria-live="assertive"></div>' +
          '</div>' +
        '</div>' +
        '<div class="tr-over" data-tr-over hidden></div>' +
      '</div>';

    const root = host.firstElementChild;
    const q = function (name) { return root.querySelector('[data-tr-' + name + ']'); };
    const canvas = q('canvas');
    const ctx = canvas.getContext('2d');
    const overEl = q('over');
    const countdownEl = q('countdown');
    const scoreEl = q('score');
    const timeEl = q('time');
    const multEl = q('mult');
    const bestEl = q('best');
    const powersEl = q('powers');
    const fillEl = q('fill');
    const barLabelEl = q('bar-label');
    const claimEl = q('claim');
    const pauseBtn = q('pause');
    const lifeEls = root.querySelectorAll('[data-tr-life]');

    // Mõõdud CSS-pikslites
    let cssW = 360;
    let cssH = 480;
    let unit = cssW / Engine.WIDTH;
    let touchMode = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

    // Mängu olek
    let game = null;
    let phase = 'countdown'; // 'countdown' | 'play' | 'paused' | 'claim' | 'over'
    let countdownLeft = 3;
    let countdownAt = 0;
    let rafId = 0;
    let lastFrameAt = 0;
    let effects = [];
    let droppedVisuals = [];

    // Sisend
    const keys = { left: false, right: false };
    let pointerActive = false;
    let pointerId = -1;
    let pointerX = null;

    function calcFieldHeight() {
      const u = Math.max(12, cssW / Engine.WIDTH);
      const rawH = cssH / u;
      return Math.max(Engine.MIN_HEIGHT, Math.min(Engine.MAX_HEIGHT, rawH));
    }

    function applyTrayLift() {
      if (!game) return;
      const liftUnits = touchMode ? Math.min(game.height * 0.28, TOUCH_LIFT_PX / Math.max(12, unit)) : 0;
      game.trayY = Math.max(game.height * 0.55, game.height - 0.9 - liftUnits);
    }

    function syncCanvasSize() {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 20 || rect.height < 20) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cssW = rect.width;
      cssH = rect.height;
      unit = cssW / Engine.WIDTH;
      const targetW = Math.max(1, Math.round(cssW * dpr));
      const targetH = Math.max(1, Math.round(cssH * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (game && game.ticks === 0) {
        game.height = calcFieldHeight();
      }
      applyTrayLift();
    }

    function yToPx(uy) {
      if (!game || game.height <= 0) return uy * unit;
      return (uy / game.height) * cssH;
    }

    function hToPx(uh) {
      if (!game || game.height <= 0) return uh * unit;
      return (uh / game.height) * cssH;
    }

    function getState() {
      const sc = game ? Engine.calcScore(game) : 0;
      const pct = calcRewardPct(sc, goals);
      return {
        module: 'tray-game',
        score: sc,
        caught: game ? game.caught : 0,
        delivered: game ? game.delivered : 0,
        bestStack: game ? game.bestStack : 0,
        bestCombo: game ? game.bestCombo : 0,
        elapsedSec: game ? Math.round(game.time) : 0,
        completed: Boolean(game && game.over),
        rewardCode: pct ? prefix + pct : ''
      };
    }

    function persistBest() {
      const sc = game ? Engine.calcScore(game) : 0;
      if (sc > bestScore) {
        bestScore = sc;
        writeStorage(storageKey, { bestScore: bestScore });
      }
    }

    function paintHeader() {
      if (!game) return;
      const sc = Engine.calcScore(game);
      if (sc > bestScore) bestScore = sc;
      scoreEl.textContent = String(sc);
      bestEl.textContent = String(bestScore);
      timeEl.textContent = String(Math.max(0, Math.ceil(game.duration - game.time)));
      multEl.textContent = 'x' + game.mult;

      for (let i = 0; i < lifeEls.length; i += 1) {
        lifeEls[i].classList.toggle('is-lost', i >= game.lives);
      }

      const activePowers = [];
      if (game.iceTimer > 0) activePowers.push('Jää ' + Math.ceil(game.iceTimer) + ' s');
      if (game.magnetTimer > 0) activePowers.push('Magnet ' + Math.ceil(game.magnetTimer) + ' s');
      powersEl.textContent = activePowers.join(' · ');

      let nextGoal = null;
      for (let i = 0; i < goals.length; i += 1) {
        if (sc < goals[i].score) {
          nextGoal = goals[i];
          break;
        }
      }
      const topScore = goals[goals.length - 1].score;
      const pctFill = Math.max(0, Math.min(100, Math.round((sc / topScore) * 100)));
      fillEl.style.width = pctFill + '%';

      barLabelEl.textContent = nextGoal
        ? (nextGoal.score - sc) + ' punkti veel, siis\u00a0−' + nextGoal.pct + '%'
        : 'Suurim soodustus on käes';

      const pct = calcRewardPct(sc, goals);
      claimEl.hidden = !pct || game.over;
      claimEl.textContent = 'Võta kood −' + pct + '%';
      pauseBtn.disabled = game.over || phase === 'countdown';
    }

    function renderPauseCard() {
      overEl.hidden = false;
      overEl.innerHTML =
        '<div class="tr-card" role="dialog" aria-label="Paus">' +
          '<h4>Paus</h4>' +
          '<p class="tr-card__meta">Mäng on peatatud. Vajuta Jätka või klahvi P.</p>' +
          '<div class="tr-card__actions">' +
            '<button type="button" data-tr-resume>Jätka</button>' +
            '<button type="button" data-tr-again>Alusta uuesti</button>' +
          '</div>' +
        '</div>';
      const first = overEl.querySelector('button');
      if (first) first.focus({ preventScroll: true });
    }

    function renderOverCard(isClaimPause) {
      const r = getState();
      overEl.hidden = false;
      const heading = isClaimPause
        ? 'Kood on käes'
        : (r.rewardCode ? 'Kena töö' : (game.lives <= 0 ? 'Elud said otsa' : 'Aeg sai täis'));
      overEl.innerHTML =
        '<div class="tr-card" role="dialog" aria-label="' + (isClaimPause ? 'Sooduskood' : 'Mäng läbi') + '">' +
          '<h4>' + heading + '</h4>' +
          '<p class="tr-card__stat"><strong>' + r.score + '</strong> punkti</p>' +
          '<p class="tr-card__meta">' +
            (r.score >= bestScore && r.score > 0 ? 'Sinu rekord' : 'Rekord ' + bestScore) +
            ', püütud: ' + r.caught + ', üle antud: ' + r.delivered +
          '</p>' +
          (r.rewardCode
            ? '<p class="tr-card__code">Sooduskood <strong>' + esc(r.rewardCode) + '</strong></p>'
            : '<p class="tr-card__code tr-card__code--none">Esimene kood tuleb ' + goals[0].score + ' punktiga</p>') +
          '<div class="tr-card__actions">' +
            '<button type="button" data-tr-leaderboard>' + (r.rewardCode ? 'Saada kood endale' : 'Edetabel') + '</button>' +
            (isClaimPause
              ? '<button type="button" data-tr-resume>Mängi edasi</button>'
              : '<button type="button" data-tr-again>Veel üks kord</button>') +
          '</div>' +
        '</div>';
      const first = overEl.querySelector('button');
      if (first) first.focus({ preventScroll: true });
    }

    function stopLoop() {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    function ensureLoop() {
      if (!rafId && !dead && (phase === 'countdown' || phase === 'play')) {
        lastFrameAt = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    }

    function pauseGame(mode) {
      if (dead || !game || game.over) return;
      if (phase !== 'play' && phase !== 'countdown') return;
      phase = mode || 'paused';
      stopLoop();
      countdownEl.hidden = true;
      pointerActive = false;
      pointerId = -1;
      keys.left = false;
      keys.right = false;
      if (phase === 'claim') {
        renderOverCard(true);
      } else {
        renderPauseCard();
      }
      renderFrame(performance.now());
    }

    function resumeGame() {
      if (dead || !game || game.over) return;
      if (phase !== 'paused' && phase !== 'claim') return;
      overEl.hidden = true;
      overEl.innerHTML = '';
      phase = 'play';
      paintHeader();
      ensureLoop();
    }

    function finishGame() {
      phase = 'over';
      stopLoop();
      countdownEl.hidden = true;
      persistBest();
      paintHeader();
      renderFrame(performance.now());
      renderOverCard(false);
      sound(calcRewardPct(Engine.calcScore(game), goals) > 0 ? 'win' : 'miss');
      emitEvent(host, 'complete', getState(), opts.onComplete);
    }

    function handleEngineEvents(evs, now) {
      let scoreDelta = 0;
      for (let i = 0; i < evs.length; i += 1) {
        const e = evs[i];
        const px = e.x * unit;
        const py = yToPx(e.y);
        if (e.points) scoreDelta += e.points;

        if (e.type === 'catch') {
          sound(e.kind === 'gold' ? 'match' : 'flip', game.mult);
          effects.push({ name: 'catch', x: px, y: py, start: now, dur: 650, points: e.points, text: '+' + e.points });
        } else if (e.type === 'combo') {
          sound('match', game.mult + 1);
          effects.push({ name: 'combo', x: px, y: py - 24, start: now, dur: 900, points: 0, text: 'x' + game.mult });
        } else if (e.type === 'power') {
          sound('match', 2);
          effects.push({ name: 'power', x: px, y: py, start: now, dur: 850, points: 0, text: e.kind === 'ice' ? 'Jää' : 'Magnet' });
        } else if (e.type === 'wrong') {
          sound('miss');
          effects.push({ name: 'wrong', x: px, y: py, start: now, dur: 800, points: 0, text: 'Vale' });
        } else if (e.type === 'drop') {
          sound('miss');
          effects.push({ name: 'drop', x: px, y: py, start: now, dur: 750, points: -5, text: '−5' });
          if (!calm) {
            droppedVisuals.push({
              kind: e.kind,
              x: px,
              y: py,
              vx: (e.x >= game.trayX ? 1 : -1) * 55,
              vy: -40,
              rot: 0,
              start: now,
              dur: 550
            });
          }
        } else if (e.type === 'deliver') {
          sound('win');
          effects.push({ name: 'deliver', x: px, y: py - 20, start: now, dur: 1000, points: e.points, text: '+' + e.points });
        }
      }

      if (scoreDelta !== 0) {
        persistBest();
        emitEvent(host, 'scorechange', {
          module: 'tray-game',
          score: Engine.calcScore(game),
          delta: scoreDelta
        }, opts.onScoreChange);
      }
    }

    function renderFrame(now) {
      if (dead || !game) return;
      const floorY = yToPx(game.trayY);
      const itemWpx = game.itemW * unit;
      const itemHpx = hToPx(game.itemH);

      theme.drawBack(ctx, cssW, cssH, {
        unit: unit,
        floorY: floorY,
        time: game.time
      });

      if (game.counter) {
        theme.drawCounter(ctx, game.counter.side, cssW, cssH, {
          progress: game.counter.progress
        });
      }

      // Kukkuvad asjad
      for (let i = 0; i < game.items.length; i += 1) {
        const it = game.items[i];
        theme.drawItem(ctx, it.kind, it.x * unit, yToPx(it.y), itemWpx, itemHpx, {
          rotation: calm ? 0 : it.rot,
          alpha: 1,
          inStack: false
        });
      }

      // Virnas olevad asjad (prefers-reduced-motion: virn ei kõigu, reeglid jäävad samaks)
      let calmX = game.trayX;
      for (let i = 0; i < game.stack.length; i += 1) {
        const s = game.stack[i];
        calmX += s.offset;
        const drawX = (calm ? calmX : s.x) * unit;
        const drawY = yToPx(game.trayY - (i + 0.5) * game.itemH);
        theme.drawItem(ctx, s.kind, drawX, drawY, itemWpx, itemHpx, {
          rotation: calm ? 0 : s.angle,
          alpha: 1,
          inStack: true
        });
      }

      // Maha kukkunud visuaalid
      if (droppedVisuals.length > 0) {
        const nextDrops = [];
        for (let i = 0; i < droppedVisuals.length; i += 1) {
          const d = droppedVisuals[i];
          const dt = (now - d.start) / 1000;
          const p = (now - d.start) / d.dur;
          if (p >= 1) continue;
          nextDrops.push(d);
          const dx = d.x + d.vx * dt;
          const dy = d.y + d.vy * dt + 420 * dt * dt;
          theme.drawItem(ctx, d.kind, dx, dy, itemWpx, itemHpx, {
            rotation: dt * 4,
            alpha: 1 - p,
            inStack: false
          });
        }
        droppedVisuals = nextDrops;
      }

      // Kandik
      theme.drawTray(ctx, game.trayX * unit, floorY, game.trayW * unit, {
        tilt: calm ? 0 : game.trayTilt,
        speed: game.trayVx
      });

      // Efektid
      if (effects.length > 0) {
        const nextFx = [];
        for (let i = 0; i < effects.length; i += 1) {
          const f = effects[i];
          const p = (now - f.start) / f.dur;
          if (p >= 1) continue;
          nextFx.push(f);
          theme.drawEffect(ctx, f.name, f.x, f.y, p, {
            text: f.text,
            points: f.points
          });
        }
        effects = nextFx;
      }
    }

    function currentInput() {
      const kbDir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      if (kbDir !== 0) return { dir: kbDir };
      if (pointerX != null) return { x: pointerX };
      return null;
    }

    function tick(now) {
      rafId = 0;
      if (dead) return;

      if (phase === 'countdown') {
        const elapsed = now - countdownAt;
        const stepIdx = Math.floor(elapsed / COUNTDOWN_STEP_MS);
        const left = 3 - stepIdx;
        if (left <= 0) {
          phase = 'play';
          countdownEl.hidden = true;
          lastFrameAt = now;
          paintHeader();
        } else if (left !== countdownLeft) {
          countdownLeft = left;
          countdownEl.textContent = String(countdownLeft);
          sound('flip');
        }
        renderFrame(now);
        if (phase === 'countdown' || phase === 'play') {
          rafId = window.requestAnimationFrame(tick);
        }
        return;
      }

      if (phase !== 'play') return;

      const dt = Math.min(0.1, Math.max(0, (now - lastFrameAt) / 1000));
      lastFrameAt = now;

      const evs = Engine.step(game, currentInput(), dt);
      if (evs.length > 0) {
        handleEngineEvents(evs, now);
      }

      paintHeader();
      renderFrame(now);

      if (game.over) {
        finishGame();
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    }

    function updatePointerFromEvent(ev) {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0) return;
      const px = ev.clientX - rect.left;
      pointerX = px / unit;
    }

    function onPointerDown(ev) {
      if (dead || phase !== 'play') return;
      if (ev.button !== 0 && ev.pointerType === 'mouse') return;
      if (ev.pointerType !== 'mouse' && !touchMode) {
        touchMode = true;
        applyTrayLift();
      }
      ev.preventDefault();
      pointerActive = true;
      pointerId = ev.pointerId;
      if (canvas.setPointerCapture) {
        try { canvas.setPointerCapture(ev.pointerId); } catch (_) {}
      }
      updatePointerFromEvent(ev);
    }

    function onPointerMove(ev) {
      if (dead || phase !== 'play') return;
      if (ev.pointerType === 'mouse') {
        updatePointerFromEvent(ev);
        return;
      }
      if (!pointerActive || ev.pointerId !== pointerId) return;
      ev.preventDefault();
      updatePointerFromEvent(ev);
    }

    function onPointerUp(ev) {
      if (!pointerActive || ev.pointerId !== pointerId) return;
      pointerActive = false;
      pointerId = -1;
    }

    function onKeyDown(ev) {
      if (dead) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const tag = ev.target && ev.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (ev.target && ev.target.isContentEditable)) return;

      if (ev.key === 'p' || ev.key === 'P') {
        if (phase === 'play') {
          ev.preventDefault();
          pauseGame('paused');
        } else if (phase === 'paused') {
          ev.preventDefault();
          resumeGame();
        }
        return;
      }

      if (phase !== 'play') return;

      if (ev.key === 'ArrowLeft' || ev.key === 'a' || ev.key === 'A') {
        ev.preventDefault();
        keys.left = true;
        pointerX = null;
      } else if (ev.key === 'ArrowRight' || ev.key === 'd' || ev.key === 'D') {
        ev.preventDefault();
        keys.right = true;
        pointerX = null;
      }
    }

    function onKeyUp(ev) {
      if (ev.key === 'ArrowLeft' || ev.key === 'a' || ev.key === 'A') keys.left = false;
      else if (ev.key === 'ArrowRight' || ev.key === 'd' || ev.key === 'D') keys.right = false;
    }

    function onWindowBlur() {
      if (phase === 'play') pauseGame('paused');
    }

    function onVisibilityChange() {
      if (document.hidden && phase === 'play') pauseGame('paused');
    }

    function onClick(ev) {
      if (dead) return;
      if (ev.target.closest('[data-tr-sound]')) {
        if (Core && Core.Sound) Core.Sound.toggle();
        q('sound').innerHTML = soundIcon();
        return;
      }
      if (ev.target.closest('[data-tr-pause]')) {
        if (phase === 'play') pauseGame('paused');
        else if (phase === 'paused') resumeGame();
        return;
      }
      if (ev.target.closest('[data-tr-claim]')) {
        sound('win');
        pauseGame('claim');
        return;
      }
      if (ev.target.closest('[data-tr-resume]')) {
        resumeGame();
        return;
      }
      if (ev.target.closest('[data-tr-again]')) {
        reset();
        return;
      }
      if (ev.target.closest('[data-tr-leaderboard]')) {
        if (game && !game.over) {
          game.over = true;
          phase = 'over';
          stopLoop();
          persistBest();
          emitEvent(host, 'complete', getState(), opts.onComplete);
        }
        const r = getState();
        emitEvent(host, 'submit', r, opts.onSubmit);
        if (typeof opts.onContinue === 'function') opts.onContinue(r);
      }
    }

    function startCountdown() {
      phase = 'countdown';
      countdownLeft = 3;
      countdownAt = performance.now();
      countdownEl.textContent = '3';
      countdownEl.hidden = false;
      overEl.hidden = true;
      overEl.innerHTML = '';
      paintHeader();
      renderFrame(countdownAt);
      ensureLoop();
    }

    function reset(newSeed) {
      if (dead) return;
      stopLoop();
      effects = [];
      droppedVisuals = [];
      keys.left = false;
      keys.right = false;
      pointerActive = false;
      pointerId = -1;
      pointerX = null;

      syncCanvasSize();
      const seedToUse = newSeed != null ? newSeed : (hasExplicitSeed ? opts.seed : undefined);
      game = Engine.createGame(seedToUse, calcFieldHeight());
      applyTrayLift();
      startCountdown();
    }

    function forceWin() {
      if (dead || !game || game.over) return;
      stopLoop();
      const targetScore = goals[goals.length - 1].score;
      const delta = Math.max(0, targetScore - game.score);
      if (delta > 0) {
        game.score = targetScore;
        emitEvent(host, 'scorechange', {
          module: 'tray-game',
          score: Engine.calcScore(game),
          delta: delta
        }, opts.onScoreChange);
      }
      game.over = true;
      finishGame();
    }

    function destroy() {
      if (dead) return;
      dead = true;
      stopLoop();
      if (resizeObserver) resizeObserver.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      root.removeEventListener('click', onClick);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      host.innerHTML = '';
      emitEvent(host, 'close', { module: 'tray-game' }, opts.onClose);
    }

    const resizeObserver = window.ResizeObserver ? new ResizeObserver(function () {
      syncCanvasSize();
      renderFrame(performance.now());
    }) : null;
    if (resizeObserver) resizeObserver.observe(canvas);

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    root.addEventListener('click', onClick);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);

    syncCanvasSize();
    game = Engine.createGame(hasExplicitSeed ? opts.seed : undefined, calcFieldHeight());
    applyTrayLift();
    startCountdown();

    if (theme.ready && typeof theme.ready.then === 'function') {
      theme.ready.then(function () {
        if (!dead) renderFrame(performance.now());
      });
    }

    return {
      reset: reset,
      destroy: destroy,
      forceWin: forceWin,
      getState: getState
    };
  }

  AdModules.TrayGame = Object.freeze({ mount: mount });
})(window);
