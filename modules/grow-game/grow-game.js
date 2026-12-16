/**
 * AdModules.GrowGame: mäng "Kasva, aga ära plahvata" (8 palli, pinge ja kordaja).
 * Kasutab AdModules.Core ja AdModules.GrowEngine.
 * Liides: mount(container, options) -> { reset, destroy, forceWin, getState }.
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core;
  const Engine = AdModules.GrowEngine;
  const esc = Core ? Core.escapeHtml : function (v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  const STORAGE_KEY = 'ad_mod_grow_game_v1';
  const DEFAULT_GOALS = [
    { score: 2200, pct: 10 },
    { score: 4800, pct: 15 },
    { score: 9000, pct: 20 }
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

  function createDefaultTheme(brandLabel) {
    const label = (brandLabel || '').trim().slice(0, 12);

    return {
      ready: null,

      drawBack: function (ctx, w, h) {
        ctx.fillStyle = '#eceeed';
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = '#dfe3e1';
        ctx.fillRect(0, h - 54, w, 54);
        ctx.strokeStyle = '#c5cbc8';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, h - 53.5);
        ctx.lineTo(w, h - 53.5);
        ctx.stroke();
      },

      drawPump: function (ctx, x, y, w, h, state) {
        const st = state || {};
        const press = st.holding ? 6 : 0;
        ctx.save();
        // Otsik
        ctx.fillStyle = '#5c6663';
        ctx.fillRect(x - 7, y - h * 0.55, 14, h * 0.45);
        // Korpus
        ctx.fillStyle = '#3d4845';
        ctx.fillRect(x - w * 0.5, y - h * 0.15 + press * 0.4, w, h * 0.65 - press * 0.4);
        // Alus
        ctx.fillStyle = '#2a3330';
        ctx.fillRect(x - w * 0.65, y + h * 0.45, w * 1.3, 8);
        ctx.restore();
      },

      drawBall: function (ctx, kind, x, y, size, state) {
        const st = state || {};
        const tension = st.tension || 0;
        const time = st.time || 0;
        const calm = Boolean(st.calm);

        const maxR = Math.max(48, Math.min(x, y) * 0.72);
        const minR = 20;
        const r = minR + (Math.max(0, Math.min(100, size)) / 100) * (maxR - minR);

        // Aus hoiatus: alates 0.7 väriseb, alates 0.88 väriseb tugevalt.
        // prefers-reduced-motion: värina asemel muutub serva värv.
        let shakeX = 0;
        let shakeY = 0;
        if (!calm && tension >= Engine.WARN_TENSION) {
          const amp = tension >= Engine.DANGER_TENSION ? 7.5 : 2.8;
          const freq = tension >= Engine.DANGER_TENSION ? 58 : 34;
          shakeX = Math.sin(time * freq) * amp;
          shakeY = Math.cos(time * freq * 1.3) * amp * 0.65;
        }

        const bx = x + shakeX;
        const by = y - r + shakeY;

        let fill = '#637570';
        let stroke = '#2c3634';
        if (kind === 'kuld') {
          fill = '#dfb23b';
          stroke = '#8f690d';
        } else if (kind === 'tugev') {
          fill = '#516c8c';
          stroke = '#283c54';
        }

        if (tension >= Engine.DANGER_TENSION) {
          stroke = '#c0392b';
        } else if (tension >= Engine.WARN_TENSION) {
          stroke = '#c87d1a';
        }

        ctx.save();
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.lineWidth = tension >= Engine.DANGER_TENSION ? 5 : (tension >= Engine.WARN_TENSION ? 3.5 : 2.5);
        ctx.strokeStyle = stroke;
        ctx.stroke();

        // Suuruse number ja märgis palli keskel
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '700 ' + Math.max(16, Math.round(r * 0.42)) + 'px system-ui, sans-serif';
        ctx.fillText(String(Math.round(size)), bx, by - (kind !== 'normal' || label ? 7 : 0));

        const sub = kind === 'kuld' ? 'Kuld x3' : (kind === 'tugev' ? 'Tugev' : label);
        if (sub && r >= 32) {
          ctx.font = '600 15px system-ui, sans-serif';
          ctx.fillText(sub, bx, by + Math.max(14, r * 0.28));
        }
        ctx.restore();
      },

      drawEffect: function (ctx, name, x, y, t, info) {
        const inf = info || {};
        const p = Math.max(0, Math.min(1, t));
        const alpha = p < 0.7 ? 1 : (1 - p) / 0.3;
        const text = inf.text || '';
        if (!text) return;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = '700 19px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const fy = y - p * 38;
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.strokeText(text, x, fy);
        ctx.fillStyle = name === 'burst' ? '#b0302a' : (name === 'exact' ? '#1e6b4c' : '#1e2422');
        ctx.fillText(text, x, fy);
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
      : Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const title = opts.title || 'Kasva, aga ära plahvata';
    const brand = opts.brand ? String(opts.brand) : '';
    const prefix = opts.codePrefix || 'KASVA';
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

    let game = Engine.createGame(hasExplicitSeed ? opts.seed : undefined);
    let completed = false;
    let paused = false;
    let savedElapsed = 0;
    let startedAt = Date.now();

    let holdingInput = false;
    let activePointerId = -1;
    let keyHeld = false;

    let rafId = 0;
    let lastFrameAt = 0;
    let effects = [];

    // Ehita DOM
    let dotsHtml = '';
    for (let i = 0; i < Engine.BALL_COUNT; i += 1) {
      dotsHtml += '<span class="gr-dot" data-gr-dot="' + i + '" aria-hidden="true"></span>';
    }

    host.innerHTML =
      '<div class="gr-root' + (calm ? ' is-calm' : '') + '">' +
        '<div class="gr-layout">' +
          '<header class="gr-head">' +
            '<div class="gr-head__top">' +
              '<h3 class="gr-title">' + esc(title) + '</h3>' +
              '<div class="gr-head__btns">' +
                '<button type="button" class="gr-pause-btn" data-gr-pause aria-label="Paus" title="Paus (klahv P)">II</button>' +
                '<button type="button" class="gr-sound" data-gr-sound aria-label="Heli" title="Heli">' + soundIcon() + '</button>' +
              '</div>' +
            '</div>' +
            '<div class="gr-stats">' +
              '<span class="gr-stat gr-stat--score" aria-live="polite"><strong data-gr-score>0</strong> punkti</span>' +
              '<span class="gr-stat">Pall <strong data-gr-ball>1</strong> / ' + Engine.BALL_COUNT + '</span>' +
              '<span class="gr-stat">Kordaja <strong data-gr-mult>x1</strong></span>' +
              '<span class="gr-stat">Rekord <strong data-gr-best>' + bestScore + '</strong></span>' +
            '</div>' +
            '<div class="gr-dots" data-gr-dots aria-label="Pallide seis">' + dotsHtml + '</div>' +
            '<div class="gr-bar" data-gr-bar>' +
              '<div class="gr-bar__track"><div class="gr-bar__fill" data-gr-fill style="width:0%"></div>' + goals.map(function (g, n) {
                return n < goals.length - 1 ? '<i style="left:' + (g.score / goals[goals.length - 1].score * 100) + '%"></i>' : '';
              }).join('') + '</div>' +
              '<span class="gr-bar__label" data-gr-bar-label></span>' +
            '</div>' +
            '<button type="button" class="gr-claim" data-gr-claim hidden></button>' +
          '</header>' +
          '<div class="gr-stage" data-gr-stage>' +
            '<canvas class="gr-canvas" data-gr-canvas aria-label="Kasva mänguväli"></canvas>' +
            '<div class="gr-controls">' +
              '<button type="button" class="gr-hold-btn" data-gr-hold>Hoia all</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="gr-over" data-gr-over hidden></div>' +
      '</div>';

    const root = host.firstElementChild;
    const q = function (name) { return root.querySelector('[data-gr-' + name + ']'); };
    const canvas = q('canvas');
    const ctx = canvas.getContext('2d');
    const holdBtn = q('hold');
    const overEl = q('over');
    const scoreEl = q('score');
    const ballEl = q('ball');
    const multEl = q('mult');
    const bestEl = q('best');
    const fillEl = q('fill');
    const barLabelEl = q('bar-label');
    const claimEl = q('claim');
    const pauseBtn = q('pause');
    const dotEls = root.querySelectorAll('[data-gr-dot]');

    let cssW = 340;
    let cssH = 380;

    function syncCanvasSize() {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 20 || rect.height < 20) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cssW = rect.width;
      cssH = rect.height;
      const targetW = Math.max(1, Math.round(cssW * dpr));
      const targetH = Math.max(1, Math.round(cssH * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const resizeObserver = window.ResizeObserver ? new ResizeObserver(function () {
      syncCanvasSize();
      renderFrame(performance.now());
    }) : null;
    if (resizeObserver) resizeObserver.observe(canvas);

    function getElapsedSec() {
      if (completed) return savedElapsed;
      return savedElapsed + Math.max(0, Math.round((Date.now() - startedAt) / 1000));
    }

    function getState() {
      const sc = Engine.calcScore(game);
      const pct = calcRewardPct(sc, goals);
      return {
        module: 'grow-game',
        score: sc,
        popped: game.popped,
        exact: game.exact,
        bestStreak: game.bestStreak,
        elapsedSec: getElapsedSec(),
        completed: completed,
        rewardCode: pct ? prefix + pct : ''
      };
    }

    function persistBest() {
      const sc = Engine.calcScore(game);
      if (sc > bestScore) {
        bestScore = sc;
        writeStorage(storageKey, { bestScore: bestScore });
      }
    }

    function paintHeader() {
      const sc = Engine.calcScore(game);
      if (sc > bestScore) bestScore = sc;
      scoreEl.textContent = String(sc);
      bestEl.textContent = String(bestScore);
      ballEl.textContent = String(Math.min(Engine.BALL_COUNT, game.ballIndex + 1));
      multEl.textContent = 'x' + game.mult;

      for (let i = 0; i < dotEls.length; i += 1) {
        const rec = game.results[i];
        dotEls[i].classList.toggle('is-active', !game.over && i === game.ballIndex);
        dotEls[i].classList.toggle('is-banked', Boolean(rec && !rec.burst));
        dotEls[i].classList.toggle('is-burst', Boolean(rec && rec.burst));
        dotEls[i].classList.toggle('is-exact', Boolean(rec && rec.exact));
      }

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
      claimEl.hidden = !pct || completed;
      claimEl.textContent = 'Võta kood −' + pct + '%';
      pauseBtn.disabled = completed;
      holdBtn.disabled = completed || paused;
      holdBtn.classList.toggle('is-holding', holdingInput);
      holdBtn.textContent = holdingInput ? 'Lase lahti' : 'Hoia all';
    }

    function renderPauseCard() {
      overEl.hidden = false;
      overEl.innerHTML =
        '<div class="gr-card" role="dialog" aria-label="Paus">' +
          '<h4>Paus</h4>' +
          '<p class="gr-card__meta">Mäng on peatatud. Vajuta Jätka või klahvi P.</p>' +
          '<div class="gr-card__actions">' +
            '<button type="button" data-gr-resume>Jätka</button>' +
            '<button type="button" data-gr-again>Alusta uuesti</button>' +
          '</div>' +
        '</div>';
      const first = overEl.querySelector('button');
      if (first) first.focus({ preventScroll: true });
    }

    function renderFinalCard(isClaimPause) {
      const r = getState();
      overEl.hidden = false;
      overEl.innerHTML =
        '<div class="gr-card" role="dialog" aria-label="' + (isClaimPause ? 'Sooduskood' : 'Mäng läbi') + '">' +
          '<h4>' + (isClaimPause ? 'Kood on käes' : r.rewardCode ? 'Kena töö' : 'Mäng läbi') + '</h4>' +
          '<p class="gr-card__stat"><strong>' + r.score + '</strong> punkti</p>' +
          '<p class="gr-card__meta">' +
            (r.score >= bestScore && r.score > 0 ? 'Sinu rekord' : 'Rekord ' + bestScore) +
            ', täpseid: ' + r.exact + ', lõhkes: ' + r.popped +
          '</p>' +
          (r.rewardCode
            ? '<p class="gr-card__code">Sooduskood <strong>' + esc(r.rewardCode) + '</strong></p>'
            : '<p class="gr-card__code gr-card__code--none">Esimene kood tuleb ' + goals[0].score + ' punktiga</p>') +
          '<div class="gr-card__actions">' +
            '<button type="button" data-gr-submit>' + (r.rewardCode ? 'Saada kood endale' : 'Edetabel') + '</button>' +
            (isClaimPause ? '<button type="button" data-gr-resume>Mängi edasi</button>' : '') +
            '<button type="button" data-gr-again>Veel üks kord</button>' +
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
      if (!rafId && !dead && !paused && (!completed || effects.length > 0)) {
        lastFrameAt = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    }

    function pauseGame(isClaim) {
      if (dead || completed || paused) return;
      paused = true;
      savedElapsed = getElapsedSec();
      cancelHoldInput();
      stopLoop();
      paintHeader();
      if (isClaim) renderFinalCard(true);
      else renderPauseCard();
      renderFrame(performance.now());
    }

    function resumeGame() {
      if (dead || completed || !paused) return;
      paused = false;
      startedAt = Date.now();
      overEl.hidden = true;
      overEl.innerHTML = '';
      paintHeader();
      renderFrame(performance.now());
      if (effects.length > 0) ensureLoop();
    }

    function finishGame() {
      savedElapsed = getElapsedSec();
      completed = true;
      holdingInput = false;
      keyHeld = false;
      activePointerId = -1;
      persistBest();
      paintHeader();
      renderFinalCard(false);
      sound(calcRewardPct(Engine.calcScore(game), goals) > 0 ? 'win' : 'miss');
      emitEvent(host, 'complete', getState(), opts.onComplete);
    }

    function handleEngineEvents(evs, now) {
      const cx = cssW * 0.5;
      const cy = cssH * 0.42;

      for (let i = 0; i < evs.length; i += 1) {
        const e = evs[i];
        if (e.type === 'bank') {
          sound(e.exact ? 'win' : 'match', game.streak);
          effects.push({
            name: e.exact ? 'exact' : 'bank',
            x: cx,
            y: cy,
            start: now,
            dur: 900,
            points: e.points,
            text: '+' + e.points + (e.exact ? ' täpne' : '')
          });
          persistBest();
          emitEvent(host, 'scorechange', {
            module: 'grow-game',
            score: Engine.calcScore(game),
            delta: e.points
          }, opts.onScoreChange);
        } else if (e.type === 'burst') {
          sound('miss');
          effects.push({
            name: 'burst',
            x: cx,
            y: cy,
            start: now,
            dur: 900,
            points: e.points || 0,
            text: e.points < 0 ? ('Lõhkes −' + Math.abs(e.points)) : 'Lõhkes'
          });
          if (e.points < 0) {
            emitEvent(host, 'scorechange', {
              module: 'grow-game',
              score: Engine.calcScore(game),
              delta: e.points
            }, opts.onScoreChange);
          }
        } else if (e.type === 'tooSmall') {
          effects.push({
            name: 'info',
            x: cx,
            y: cy,
            start: now,
            dur: 650,
            points: 0,
            text: 'Liiga väike'
          });
        }
      }
    }

    function renderFrame(now) {
      if (dead) return;
      theme.drawBack(ctx, cssW, cssH, { time: game.time });

      const cx = cssW * 0.5;
      const pumpY = cssH - 42;
      theme.drawPump(ctx, cx, pumpY, 54, 42, { holding: holdingInput, time: game.time });

      const ball = game.balls[game.ballIndex];
      if (ball && !game.over) {
        theme.drawBall(ctx, ball.kind, cx, pumpY - 22, game.size, {
          tension: game.tension,
          time: game.time,
          calm: calm
        });
      }

      if (effects.length > 0) {
        const nextFx = [];
        for (let i = 0; i < effects.length; i += 1) {
          const f = effects[i];
          const p = (now - f.start) / f.dur;
          if (p >= 1) continue;
          nextFx.push(f);
          theme.drawEffect(ctx, f.name, f.x, f.y, p, { text: f.text, points: f.points });
        }
        effects = nextFx;
      }
    }

    function tick(now) {
      rafId = 0;
      if (dead || paused) return;

      const dt = Math.min(0.1, Math.max(0, (now - lastFrameAt) / 1000));
      lastFrameAt = now;

      if (!game.over && (holdingInput || game.holding || game.needRelease)) {
        const evs = Engine.step(game, { hold: holdingInput }, dt);
        if (evs.length > 0) handleEngineEvents(evs, now);
        paintHeader();
        if (game.over && !completed) {
          finishGame();
        }
      }

      renderFrame(now);

      if (!dead && !paused && (holdingInput || game.holding || effects.length > 0)) {
        rafId = window.requestAnimationFrame(tick);
      }
    }

    function startHold() {
      if (dead || completed || paused || game.over) return;
      holdingInput = true;
      paintHeader();
      ensureLoop();
    }

    function releaseHold() {
      if (dead) return;
      if (!holdingInput && !game.holding) return;
      holdingInput = false;
      activePointerId = -1;
      keyHeld = false;
      if (!paused && !game.over) {
        const now = performance.now();
        const evs = Engine.step(game, { hold: false }, Engine.DT);
        if (evs.length > 0) handleEngineEvents(evs, now);
        paintHeader();
        renderFrame(now);
        if (game.over && !completed) {
          finishGame();
        } else if (effects.length > 0) {
          ensureLoop();
        }
      }
    }

    function cancelHoldInput() {
      holdingInput = false;
      activePointerId = -1;
      keyHeld = false;
      if (game && !game.over) {
        Engine.step(game, { hold: false, cancel: true }, Engine.DT);
      }
      paintHeader();
      renderFrame(performance.now());
    }

    function onPointerDown(ev) {
      if (dead || completed || paused) return;
      if (ev.button !== 0 && ev.pointerType === 'mouse') return;
      ev.preventDefault();
      activePointerId = ev.pointerId;
      if (ev.currentTarget && ev.currentTarget.setPointerCapture) {
        try { ev.currentTarget.setPointerCapture(ev.pointerId); } catch (_) {}
      }
      startHold();
    }

    function onPointerUp(ev) {
      if (activePointerId !== ev.pointerId) return;
      ev.preventDefault();
      releaseHold();
    }

    function onPointerCancel(ev) {
      if (activePointerId !== ev.pointerId) return;
      // pointercancel ei tohi palli kirja panna ega lõhkuda
      cancelHoldInput();
    }

    function onKeyDown(ev) {
      if (dead) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const tag = ev.target && ev.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (ev.target && ev.target.isContentEditable)) return;

      if (ev.key === 'p' || ev.key === 'P') {
        if (!completed) {
          ev.preventDefault();
          if (paused) resumeGame();
          else pauseGame(false);
        }
        return;
      }

      if (paused || completed || !overEl.hidden) return;

      if (ev.key === ' ' || ev.code === 'Space' || ev.key === 'Enter') {
        if (ev.target && ev.target.tagName === 'BUTTON' && ev.target !== holdBtn) return;
        ev.preventDefault();
        if (ev.repeat || keyHeld) return;
        keyHeld = true;
        startHold();
      }
    }

    function onKeyUp(ev) {
      if (ev.key === ' ' || ev.code === 'Space' || ev.key === 'Enter') {
        if (keyHeld) {
          ev.preventDefault();
          releaseHold();
        }
      }
    }

    function onWindowBlur() {
      if (!completed && !paused) pauseGame(false);
    }

    function onVisibilityChange() {
      if (document.hidden && !completed && !paused) pauseGame(false);
    }

    function onClick(ev) {
      if (dead) return;
      if (ev.target.closest('[data-gr-sound]')) {
        if (Core && Core.Sound) Core.Sound.toggle();
        q('sound').innerHTML = soundIcon();
        return;
      }
      if (ev.target.closest('[data-gr-pause]')) {
        if (paused) resumeGame();
        else pauseGame(false);
        return;
      }
      if (ev.target.closest('[data-gr-claim]')) {
        sound('win');
        pauseGame(true);
        return;
      }
      if (ev.target.closest('[data-gr-resume]')) {
        resumeGame();
        return;
      }
      if (ev.target.closest('[data-gr-again]')) {
        reset();
        return;
      }
      if (ev.target.closest('[data-gr-submit]')) {
        if (!completed) {
          savedElapsed = getElapsedSec();
          completed = true;
          paused = false;
          stopLoop();
          persistBest();
          emitEvent(host, 'complete', getState(), opts.onComplete);
        }
        const r = getState();
        emitEvent(host, 'submit', r, opts.onSubmit);
        if (typeof opts.onContinue === 'function') opts.onContinue(r);
      }
    }

    function reset(newSeed) {
      if (dead) return;
      stopLoop();
      effects = [];
      holdingInput = false;
      activePointerId = -1;
      keyHeld = false;
      completed = false;
      paused = false;
      savedElapsed = 0;
      startedAt = Date.now();
      const seedToUse = newSeed != null ? newSeed : (hasExplicitSeed ? opts.seed : undefined);
      game = Engine.createGame(seedToUse);
      overEl.hidden = true;
      overEl.innerHTML = '';
      paintHeader();
      renderFrame(performance.now());
    }

    function forceWin() {
      if (dead || completed) return;
      stopLoop();
      effects = [];
      holdingInput = false;
      paused = false;
      const topScore = goals[goals.length - 1].score;
      const delta = Math.max(0, topScore - Engine.calcScore(game));
      if (delta > 0) {
        game.score = topScore;
        emitEvent(host, 'scorechange', {
          module: 'grow-game',
          score: Engine.calcScore(game),
          delta: delta
        }, opts.onScoreChange);
      }
      game.over = true;
      finishGame();
      renderFrame(performance.now());
    }

    function destroy() {
      if (dead) return;
      dead = true;
      stopLoop();
      effects = [];
      if (resizeObserver) resizeObserver.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerCancel);
      holdBtn.removeEventListener('pointerdown', onPointerDown);
      holdBtn.removeEventListener('pointerup', onPointerUp);
      holdBtn.removeEventListener('pointercancel', onPointerCancel);
      root.removeEventListener('click', onClick);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      host.innerHTML = '';
      emitEvent(host, 'close', { module: 'grow-game' }, opts.onClose);
    }

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
    holdBtn.addEventListener('pointerdown', onPointerDown);
    holdBtn.addEventListener('pointerup', onPointerUp);
    holdBtn.addEventListener('pointercancel', onPointerCancel);
    root.addEventListener('click', onClick);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);

    syncCanvasSize();
    paintHeader();
    renderFrame(performance.now());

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

  AdModules.GrowGame = Object.freeze({ mount: mount });
})(window);
