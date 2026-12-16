/**
 * AdModules.BubbleGame: mäng "Mullilaskja" (kuusnurkne ruudustik, 9 veergu).
 * Kasutab AdModules.Core ja AdModules.BubbleEngine.
 * Liides: mount(container, options) -> { reset, destroy, forceWin, getState, shoot }.
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core;
  const Engine = AdModules.BubbleEngine;
  const esc = Core.escapeHtml;

  const COLS = Engine.COLS;
  const ROWS = Engine.ROWS;
  const STORAGE_KEY = 'ad_mod_bubble_game_v1';
  const DEFAULT_GOALS = [
    { score: 300, pct: 10 },
    { score: 650, pct: 15 },
    { score: 1100, pct: 20 }
  ];

  const NEXT_X = 5;        // järgmise kuuli asukoht laskurist, raadiustes
  const NEXT_Y = 1.15;
  const G = 30;              // kukkumise kiirendus, kuuli läbimõõtu / s²

  function sound(kind, streak) {
    if (Core && Core.Sound) Core.Sound.play(kind, streak);
  }

  function soundIcon() {
    const on = !Core.Sound || Core.Sound.isEnabled();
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

  function restoreActive(saved) {
    if (!saved || !saved.active || typeof saved.active !== 'object') return null;
    const a = saved.active;
    if (!Array.isArray(a.board) || a.board.length !== ROWS) return null;
    const board = [];
    for (let r = 0; r < ROWS; r += 1) {
      if (!Array.isArray(a.board[r]) || a.board[r].length !== COLS) return null;
      const row = [];
      for (let c = 0; c < COLS; c += 1) {
        const v = Math.floor(Number(a.board[r][c]) || 0);
        row.push(v >= 0 && v <= Engine.KINDS ? v : 0);
      }
      board.push(row);
    }
    const cur = Math.floor(Number(a.current) || 0);
    const nxt = Math.floor(Number(a.next) || 0);
    if (cur < 1 || cur > Engine.KINDS || nxt < 1 || nxt > Engine.KINDS) return null;

    const state = {
      seed: (Number(a.seed) >>> 0) || 1,
      rng: (Number(a.rng) >>> 0) || 1,
      cols: COLS,
      rows: ROWS,
      loseRow: Engine.LOSE_ROW,
      rowOffset: a.rowOffset ? 1 : 0,
      board: board,
      current: cur,
      next: nxt,
      score: Math.max(0, Math.floor(Number(a.score) || 0)),
      popped: Math.max(0, Math.floor(Number(a.popped) || 0)),
      dropped: Math.max(0, Math.floor(Number(a.dropped) || 0)),
      combo: Math.max(0, Math.floor(Number(a.combo) || 0)),
      bestCombo: Math.max(0, Math.floor(Number(a.bestCombo) || 0)),
      shots: Math.max(0, Math.floor(Number(a.shots) || 0)),
      misses: Math.max(0, Math.min(Engine.MISS_LIMIT - 1, Math.floor(Number(a.misses) || 0))),
      missLimit: Engine.MISS_LIMIT,
      clears: Math.max(0, Math.floor(Number(a.clears) || 0)),
      over: false
    };
    return {
      state: state,
      elapsedSec: Math.max(0, Math.floor(Number(a.elapsedSec) || 0))
    };
  }

  function cloneBoard(board) {
    const out = new Array(board.length);
    for (let r = 0; r < board.length; r += 1) {
      out[r] = board[r].slice();
    }
    return out;
  }

  function mount(target, options) {
    const host = Core.resolveContainer(target);
    if (!host) return null;

    const opts = options || {};
    const calm = Core.prefersReducedMotion();
    const title = opts.title || 'Mullilaskja';
    const prefix = opts.codePrefix || 'MULL';
    const goals = normalizeGoals(opts.goals);
    const storageKey = opts.storageKey || STORAGE_KEY;
    const hasExplicitSeed = opts.seed != null && opts.seed !== '';
    const Challenge = AdModules.Challenge || null;
    const ctrl = Challenge ? Challenge.connect({
      host: host,
      module: 'bubble-game',
      game: 'bubble',
      opts: opts
    }) : null;

    const theme = opts.theme || AdModules.BubbleThemeJaatis.create({ base: opts.assetBase });

    let dead = false;
    let bestScore = 0;
    let game = null;
    let savedElapsed = 0;
    let startedAt = Date.now();

    // Sihtimine
    let aimAngle = -Math.PI / 2;
    let isAiming = false;
    let aimCancelled = false;
    let showKbAim = false;
    let activePointerId = -1;

    // Animatsioon ja rAF (seisab, kui midagi ei liigu)
    let rafId = 0;
    let anim = null;
    let floaters = [];
    let falls = [];

    // Loe rekord ja vajadusel pooleli mäng
    const stored = readStorage(storageKey);
    if (stored) {
      bestScore = Math.max(0, Math.floor(Number(stored.bestScore) || 0));
    }
    if (!hasExplicitSeed && !(ctrl && ctrl.isActive) && stored) {
      const restored = restoreActive(stored);
      if (restored && restored.state.shots > 0) {
        game = restored.state;
        savedElapsed = restored.elapsedSec;
      }
    }
    if (!game) {
      game = Engine.createGame(ctrl ? ctrl.initialSeed(hasExplicitSeed, opts.seed) : (hasExplicitSeed ? opts.seed : undefined));
    }

    // Ehita DOM
    let missDotsHtml = '';
    for (let i = 0; i < Engine.MISS_LIMIT; i += 1) {
      missDotsHtml += '<span class="bb-miss-dot" data-bb-dot="' + i + '"></span>';
    }

    host.innerHTML =
      '<div class="bb-root' + (calm ? ' is-calm' : '') + '">' +
        '<div class="bb-layout">' +
          '<header class="bb-head">' +
            '<h3 class="bb-title">' + esc(title) + '</h3>' +
            '<button type="button" class="bb-sound" data-bb-sound aria-label="Heli" title="Heli">' + soundIcon() + '</button>' +
            '<div class="bb-score">' +
              '<span class="bb-score__item bb-score__item--now" aria-live="polite"><strong data-bb-score>0</strong> punkti</span>' +
              '<span class="bb-score__item">Rekord <strong data-bb-best>0</strong></span>' +
            '</div>' +
            '<p class="ch-status" data-challenge-status hidden></p>' +
            '<div class="bb-bar" data-bb-bar>' +
              '<div class="bb-bar__track"><div class="bb-bar__fill" data-bb-fill style="width:0%"></div>' + goals.map(function (g, n) {
                return n < goals.length - 1 ? '<i style="left:' + (g.score / goals[goals.length - 1].score * 100) + '%"></i>' : '';
              }).join('') + '</div>' +
              '<span class="bb-bar__label" data-bb-bar-label></span>' +
            '</div>' +
            '<button type="button" class="bb-claim" data-bb-claim hidden></button>' +
          '</header>' +
          '<div class="bb-stage" data-bb-stage>' +
            '<canvas class="bb-canvas" data-bb-canvas aria-label="Mängulaud"></canvas>' +
            '<div class="bb-controls">' +
              '<div class="bb-misses" title="5 möödalasku lisab uue rea">' +
                '<span class="bb-misses__label">Uus rida</span>' +
                '<span class="bb-misses__dots" data-bb-misses>' + missDotsHtml + '</span>' +
              '</div>' +
              '<button type="button" class="bb-swap" data-bb-swap title="Vaheta kuul (klahv X)">Vaheta</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="bb-over" data-bb-over hidden></div>' +
      '</div>';

    const root = host.firstElementChild;
    const q = function (name) { return root.querySelector('[data-bb-' + name + ']'); };
    const stageEl = q('stage');
    const canvas = q('canvas');
    const ctx = canvas.getContext('2d');
    const overEl = q('over');
    const scoreEl = q('score');
    const bestEl = q('best');
    const fillEl = q('fill');
    const barLabelEl = q('bar-label');
    const claimEl = q('claim');
    const swapBtn = q('swap');
    const dotEls = root.querySelectorAll('[data-bb-dot]');
    const challengeStatusEl = root.querySelector('[data-challenge-status]');

    // Canvase mõõdud (CSS px ja DPR <= 2)
    let cssW = 300;
    let cssH = Math.round(300 * (Engine.BOARD_H / Engine.BOARD_W));
    let scale = cssW / Engine.BOARD_W;

    function syncCanvasSize() {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 20 || rect.height < 20) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cssW = rect.width;
      cssH = rect.height;
      scale = cssW / Engine.BOARD_W;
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
      if (game.over) return savedElapsed;
      return savedElapsed + Math.max(0, Math.round((Date.now() - startedAt) / 1000));
    }

    function getState() {
      const pct = calcRewardPct(game.score, goals);
      return {
        module: 'bubble-game',
        seed: game.seed,
        score: game.score,
        popped: game.popped + game.dropped,
        bestCombo: game.bestCombo,
        shots: game.shots,
        elapsedSec: getElapsedSec(),
        completed: game.over,
        rewardCode: pct ? prefix + pct : ''
      };
    }

    function persist() {
      if (game.score > bestScore) bestScore = game.score;
      if (ctrl && ctrl.isActive) return;
      const payload = {
        bestScore: bestScore,
        active: game.over ? null : {
          seed: game.seed,
          rng: game.rng,
          rowOffset: game.rowOffset,
          board: game.board,
          current: game.current,
          next: game.next,
          score: game.score,
          popped: game.popped,
          dropped: game.dropped,
          combo: game.combo,
          bestCombo: game.bestCombo,
          shots: game.shots,
          misses: game.misses,
          clears: game.clears,
          elapsedSec: getElapsedSec()
        }
      };
      writeStorage(storageKey, payload);
    }

    function paintHeaderAndControls() {
      if (game.score > bestScore) bestScore = game.score;
      scoreEl.textContent = String(game.score);
      bestEl.textContent = String(bestScore);

      let nextGoal = null;
      for (let i = 0; i < goals.length; i += 1) {
        if (game.score < goals[i].score) {
          nextGoal = goals[i];
          break;
        }
      }
      const topScore = goals[goals.length - 1].score;
      const pctFill = Math.max(0, Math.min(100, Math.round((game.score / topScore) * 100)));
      fillEl.style.width = pctFill + '%';

      barLabelEl.textContent = nextGoal
        ? (nextGoal.score - game.score) + ' punkti veel, siis\u00a0−' + nextGoal.pct + '%'
        : 'Suurim soodustus on käes';

      const pct = calcRewardPct(game.score, goals);
      claimEl.hidden = !pct || game.over;
      claimEl.textContent = 'Võta kood −' + pct + '%';
      if (ctrl) {
        ctrl.updateStatusEl(challengeStatusEl, game.score, game.shots > 0 || game.score > 0);
      }

      const remain = Engine.MISS_LIMIT - game.misses;
      for (let i = 0; i < dotEls.length; i += 1) {
        dotEls[i].classList.toggle('is-used', i >= remain);
      }
      swapBtn.disabled = game.over;
    }

    function renderOverCard(paused) {
      const r = getState();
      const defaultHeading = r.rewardCode ? 'Kena töö' : 'Vann sai täis';
      const heading = paused ? 'Kood on käes' : (ctrl ? ctrl.cardHeading(r.score, defaultHeading) : defaultHeading);
      overEl.hidden = false;
      overEl.innerHTML =
        '<div class="bb-card" role="dialog" aria-label="' + (paused ? 'Sooduskood' : 'Mäng läbi') + '">' +
          '<h4>' + heading + '</h4>' +
          '<p class="bb-card__stat"><strong>' + r.score + '</strong> punkti</p>' +
          '<p class="bb-card__meta">' + (r.score >= bestScore && r.score > 0 ? 'Sinu rekord' : 'Rekord ' + bestScore) + ', kuule vahvlisse: ' + r.popped + '</p>' +
          (!paused && ctrl ? ctrl.verdictHtml(r.score) : '') +
          (r.rewardCode
            ? '<p class="bb-card__code">Sooduskood <strong>' + esc(r.rewardCode) + '</strong></p>'
            : '<p class="bb-card__code bb-card__code--none">Esimene kood tuleb ' + goals[0].score + ' punktiga</p>') +
          '<div class="bb-card__actions">' +
            '<button type="button" data-bb-leaderboard>' + (r.rewardCode ? 'Saada kood endale' : 'Edetabel') + '</button>' +
            (!paused && ctrl ? ctrl.shareButtonHtml() : '') +
            (paused ? '<button type="button" data-bb-resume>Mängi edasi</button>' : '<button type="button" data-bb-again>Veel üks kord</button>') +
            (!paused && ctrl ? ctrl.fallbackHtml() : '') +
          '</div>' +
        '</div>';
      const first = overEl.querySelector('button');
      if (first) first.focus({ preventScroll: true });
    }

    function finishGame() {
      savedElapsed = getElapsedSec();
      isAiming = false;
      aimCancelled = false;
      showKbAim = false;
      persist();
      paintHeaderAndControls();
      renderOverCard(false);
      sound(calcRewardPct(game.score, goals) > 0 ? 'win' : 'miss');
      if (ctrl) ctrl.finish(game.score);
      Core.emit(host, 'complete', getState(), opts.onComplete);
    }

    function toPx(pt) {
      return { x: pt.x * scale, y: pt.y * scale };
    }

    function buildPathMetrics(points) {
      const segs = [];
      let total = 0;
      for (let i = 0; i < points.length - 1; i += 1) {
        const dx = points[i + 1].x - points[i].x;
        const dy = points[i + 1].y - points[i].y;
        const len = Math.hypot(dx, dy);
        segs.push({ x0: points[i].x, y0: points[i].y, dx: dx, dy: dy, len: len });
        total += len;
      }
      return { segs: segs, total: Math.max(0.001, total) };
    }

    function samplePath(metrics, t) {
      let dist = Math.max(0, Math.min(1, t)) * metrics.total;
      for (let i = 0; i < metrics.segs.length; i += 1) {
        const s = metrics.segs[i];
        if (dist <= s.len || i === metrics.segs.length - 1) {
          const f = s.len > 0 ? Math.min(1, dist / s.len) : 1;
          return { x: s.x0 + s.dx * f, y: s.y0 + s.dy * f };
        }
        dist -= s.len;
      }
      return { x: Engine.SHOOTER_X, y: Engine.SHOOTER_Y };
    }

    function renderFrame(now) {
      if (dead) return;
      const rPx = Engine.RADIUS * scale;

      theme.drawBack(ctx, cssW, cssH);

      // Millist lauda joonistame (lennu ajal eelnev seis)
      const isFlying = anim && anim.phase === 'fly';
      const drawBoard = isFlying ? anim.preBoard : game.board;
      const drawParity = isFlying ? anim.preParity : game.rowOffset;

      let rowSlideOffsetY = 0;
      if (anim && anim.phase === 'fx' && anim.addedRow) {
        const p = Math.min(1, (now - anim.fxStart) / 180);
        rowSlideOffsetY = -(1 - p) * Engine.ROW_H * scale;
      }

      // Joonista laual olevad mullid
      for (let r = 0; r < ROWS; r += 1) {
        for (let c = 0; c < COLS; c += 1) {
          const kind = drawBoard[r][c];
          if (!kind) continue;
          const pos = Engine.cellCenter(r, c, drawParity);
          theme.drawBubble(ctx, kind, pos.x * scale, pos.y * scale + rowSlideOffsetY, rPx, { col: c });
        }
      }

      // Sihtimisjoon ja maandumise eelvaade
      if (!isFlying && !game.over && overEl.hidden && ((isAiming && !aimCancelled) || showKbAim)) {
        const preview = Engine.aim(game, aimAngle);
        const pxPts = preview.points.map(toPx);
        theme.drawAim(ctx, pxPts);
        if (preview.landing) {
          theme.drawBubble(ctx, game.current, preview.landing.x * scale, preview.landing.y * scale, rPx, { alpha: 0.42 });
        }
      }

      // Lennul olev mull
      if (isFlying) {
        const t = Math.min(1, (now - anim.start) / anim.flyDur);
        const pt = samplePath(anim.path, t);
        theme.drawBubble(ctx, anim.shotKind, pt.x * scale, pt.y * scale, rPx, { rotation: t * 5 });
      }

      // Lahti tulnud kuulid hüppavad korraks üles ja kukuvad
      falls = falls.filter(function (f) {
        const t = (now - f.start) / 1000;
        if (t < 0) {
          theme.drawBubble(ctx, f.kind, f.x * scale, f.y * scale, rPx, { col: f.col });
          return true;
        }
        const y = f.y + f.vy * t + G / 2 * t * t;
        if (y > Engine.BOARD_H + 1) return false;
        theme.drawBubble(ctx, f.kind, (f.x + f.vx * t) * scale, y * scale, rPx, { col: f.col, rotation: f.spin * t, scale: 1 + Math.max(0, .12 - t) });
        return true;
      });

      // Laskur (lennu ajal ei näita aktiivset mulli keskel)
      const sx = Engine.SHOOTER_X * scale;
      const sy = Engine.SHOOTER_Y * scale;
      const activeKind = isFlying ? 0 : (game.over ? 0 : game.current);
      const nextKind = isFlying ? anim.preNext : (game.over ? 0 : game.next);
      theme.drawShooter(ctx, sx, sy, aimAngle + Math.PI / 2, activeKind, nextKind, rPx, NEXT_X * rPx, NEXT_Y * rPx);

      // Ujuvad punktisildid
      if (floaters.length > 0) {
        const nextFloaters = [];
        for (let i = 0; i < floaters.length; i += 1) {
          const f = floaters[i];
          const p = (now - f.start) / f.dur;
          if (p >= 1) continue;
          nextFloaters.push(f);
          ctx.save();
          ctx.globalAlpha = p < 0.7 ? 1 : (1 - p) / 0.3;
          ctx.font = '700 ' + Math.round(Math.max(15, rPx * 0.95)) + 'px ' + (getComputedStyle(root).fontFamily || 'system-ui, sans-serif');
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const fx = Math.max(42, Math.min(cssW - 42, f.x * scale));
          const fy = f.y * scale - p * rPx * 1.8;
          ctx.lineWidth = 4;
          ctx.strokeStyle = 'rgba(255,255,255,0.92)';
          ctx.strokeText(f.text, fx, fy);
          ctx.fillStyle = '#1f252a';
          ctx.fillText(f.text, fx, fy);
          ctx.restore();
        }
        floaters = nextFloaters;
      }
    }

    function tick(now) {
      rafId = 0;
      if (dead) return;

      let keepRunning = false;

      if (anim) {
        if (anim.phase === 'fly') {
          if (now - anim.start >= anim.flyDur) {
            const hasFx = anim.addedRow || anim.over;
            const drop = function (b, delay, up) {
              const pos = Engine.cellCenter(b.row, b.col, anim.preParity);
              falls.push({ kind: b.kind, col: b.col, x: pos.x, y: pos.y, start: now + delay, vx: (pos.x - anim.landing.x) * .9 + (Math.random() - .5) * 1.6, vy: -up * (.7 + Math.random() * .6), spin: (Math.random() - .5) * 9 });
            };
            anim.popped.forEach(function (b, i) { drop(b, Math.min(i * 28, 260), 5.5); });
            anim.dropped.forEach(function (b, i) { drop(b, 110 + Math.min(i * 22, 300), 1); });
            if (anim.popped.length > 0) {
              sound('match', anim.combo);
            } else {
              sound('flip');
            }
            if (anim.gained > 0) {
              floaters.push({
                x: anim.landing.x,
                y: anim.landing.y,
                text: '+' + anim.gained + (anim.boardCleared ? ' vann tühi!' : anim.combo > 1 ? ' (' + anim.combo + ' järjest)' : ''),
                start: now,
                dur: 1000
              });
            }
            if (hasFx) {
              anim.phase = 'fx';
              anim.fxStart = now;
              keepRunning = true;
            } else {
              const wasOver = anim.over;
              anim = null;
              if (wasOver) finishGame();
            }
          } else {
            keepRunning = true;
          }
        } else if (anim.phase === 'fx') {
          const maxDur = anim.over ? 420 : 180;
          if (now - anim.fxStart >= maxDur) {
            const wasOver = anim.over;
            anim = null;
            if (wasOver) finishGame();
          } else {
            keepRunning = true;
          }
        }
      }

      renderFrame(now);

      if (floaters.length > 0 || falls.length > 0) keepRunning = true;

      if (keepRunning && !dead) {
        rafId = window.requestAnimationFrame(tick);
      }
    }

    function ensureLoop() {
      if (!rafId && !dead) {
        rafId = window.requestAnimationFrame(tick);
      }
    }

    function stopLoop() {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    function commitShoot(angle, immediate) {
      if (dead || game.over) return { ok: false };
      if (anim && anim.phase === 'fly' && !immediate) return { ok: false };

      const preBoard = cloneBoard(game.board);
      const preParity = game.rowOffset;
      const preNext = game.next;
      const res = Engine.shoot(game, angle);
      if (!res.ok) return res;

      aimAngle = res.angle;
      persist();
      paintHeaderAndControls();

      if (res.gained > 0) {
        Core.emit(host, 'scorechange', {
          module: 'bubble-game',
          score: game.score,
          delta: res.gained
        }, opts.onScoreChange);
      }

      if (calm || immediate) {
        anim = null;
        floaters = [];
        falls = [];
        stopLoop();
        if (res.popped.length > 0) sound('match', res.combo);
        else sound('flip');
        renderFrame(performance.now());
        if (res.over) finishGame();
        return res;
      }

      const path = buildPathMetrics(res.points);
      const flyDur = Math.max(130, Math.min(460, Math.round(path.total * 27)));
      anim = {
        phase: 'fly',
        start: performance.now(),
        flyDur: flyDur,
        fxStart: 0,
        path: path,
        shotKind: res.kind,
        landing: res.landing,
        preBoard: preBoard,
        preParity: preParity,
        preNext: preNext,
        popped: res.popped,
        dropped: res.dropped,
        addedRow: res.addedRow,
        boardCleared: res.boardCleared,
        gained: res.gained,
        combo: res.combo,
        over: res.over
      };
      ensureLoop();
      return res;
    }

    function doSwap() {
      if (dead || game.over || !overEl.hidden) return;
      if (anim && anim.phase === 'fly') return;
      const res = Engine.swap(game);
      if (res.ok) {
        sound('flip');
        persist();
        renderFrame(performance.now());
      }
    }

    function canvasPointFromEvent(ev) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ev.clientX - rect.left,
        y: ev.clientY - rect.top
      };
    }

    function isNextBubbleHit(pt) {
      const rPx = Engine.RADIUS * scale;
      const nx = Engine.SHOOTER_X * scale + rPx * NEXT_X;
      const ny = Engine.SHOOTER_Y * scale + rPx * NEXT_Y;
      return Math.hypot(pt.x - nx, pt.y - ny) <= rPx * 1.35;
    }

    function updateAimFromPoint(pt) {
      const sx = Engine.SHOOTER_X * scale;
      const sy = Engine.SHOOTER_Y * scale;
      const rPx = Engine.RADIUS * scale;
      const dy = pt.y - sy;
      const dx = pt.x - sx;

      // Alla lohistades sihtimine tühistub
      if (dy > rPx * 0.35) {
        aimCancelled = true;
        renderFrame(performance.now());
        return;
      }

      aimCancelled = false;
      const rawAngle = Math.atan2(Math.min(-1, dy), dx);
      aimAngle = Math.max(Engine.MIN_ANGLE, Math.min(Engine.MAX_ANGLE, rawAngle));
      renderFrame(performance.now());
    }

    function onPointerDown(ev) {
      if (dead || game.over || !overEl.hidden) return;
      if (ev.button !== 0 && ev.pointerType === 'mouse') return;
      if (anim && anim.phase === 'fly') return;

      const pt = canvasPointFromEvent(ev);
      if (isNextBubbleHit(pt)) {
        ev.preventDefault();
        doSwap();
        return;
      }

      ev.preventDefault();
      activePointerId = ev.pointerId;
      isAiming = true;
      showKbAim = ev.pointerType === 'mouse';
      aimCancelled = false;
      if (canvas.setPointerCapture) {
        try { canvas.setPointerCapture(ev.pointerId); } catch (_) {}
      }
      updateAimFromPoint(pt);
    }

    function onPointerMove(ev) {
      // Hiirega näeb sihtimisjoont kohe, nuppu hoidmata
      if (!isAiming && ev.pointerType === 'mouse' && !game.over && overEl.hidden) {
        const pt = canvasPointFromEvent(ev);
        showKbAim = pt.y < Engine.SHOOTER_Y * scale;
        if (showKbAim) updateAimFromPoint(pt);
        else renderFrame(performance.now());
        canvas.style.cursor = isNextBubbleHit(pt) ? 'pointer' : 'crosshair';
        return;
      }
      if (!isAiming || ev.pointerId !== activePointerId) return;
      ev.preventDefault();
      updateAimFromPoint(canvasPointFromEvent(ev));
    }

    function onPointerUp(ev) {
      if (!isAiming || ev.pointerId !== activePointerId) return;
      ev.preventDefault();
      const cancelled = aimCancelled;
      isAiming = false;
      aimCancelled = false;
      activePointerId = -1;
      if (!cancelled) {
        commitShoot(aimAngle, false);
      } else {
        renderFrame(performance.now());
      }
    }

    function onPointerCancel(ev) {
      if (!isAiming || ev.pointerId !== activePointerId) return;
      isAiming = false;
      aimCancelled = false;
      activePointerId = -1;
      renderFrame(performance.now());
    }

    function onKeyDown(ev) {
      if (dead || game.over || !overEl.hidden) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const tag = ev.target && ev.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (ev.target && ev.target.isContentEditable)) return;

      if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        showKbAim = true;
        aimAngle = Math.max(Engine.MIN_ANGLE, aimAngle - 0.045);
        renderFrame(performance.now());
        return;
      }
      if (ev.key === 'ArrowRight') {
        ev.preventDefault();
        showKbAim = true;
        aimAngle = Math.min(Engine.MAX_ANGLE, aimAngle + 0.045);
        renderFrame(performance.now());
        return;
      }
      if (ev.key === 'x' || ev.key === 'X') {
        ev.preventDefault();
        doSwap();
        return;
      }
      if (ev.key === 'Enter' || ev.key === ' ') {
        if (ev.target && ev.target.tagName === 'BUTTON') return;
        ev.preventDefault();
        showKbAim = true;
        commitShoot(aimAngle, false);
      }
    }

    function onClick(ev) {
      if (dead) return;
      if (ev.target.closest('[data-bb-sound]')) {
        if (Core.Sound) Core.Sound.toggle();
        q('sound').innerHTML = soundIcon();
        return;
      }
      if (ev.target.closest('[data-bb-swap]')) {
        doSwap();
        return;
      }
      if (ev.target.closest('[data-bb-claim]')) {
        sound('win');
        renderOverCard(true);
        return;
      }
      if (ev.target.closest('[data-bb-resume]')) {
        overEl.hidden = true;
        overEl.innerHTML = '';
        renderFrame(performance.now());
        return;
      }
      const shareBtn = ev.target.closest('[data-challenge-share]');
      if (shareBtn) {
        if (ctrl) ctrl.handleShareClick(shareBtn, overEl, game.seed, game.score, title);
        return;
      }
      if (ev.target.closest('[data-bb-again]')) {
        reset();
        return;
      }
      if (ev.target.closest('[data-bb-leaderboard]')) {
        if (!game.over) {
          savedElapsed = getElapsedSec();
          game.over = true;
          persist();
          if (ctrl) ctrl.finish(game.score);
          Core.emit(host, 'complete', getState(), opts.onComplete);
        }
        const r = getState();
        Core.emit(host, 'submit', r, opts.onSubmit);
        if (typeof opts.onContinue === 'function') opts.onContinue(r);
      }
    }

    function reset(newSeed) {
      if (dead) return;
      stopLoop();
      anim = null;
      floaters = [];
      falls = [];
      isAiming = false;
      aimCancelled = false;
      showKbAim = false;
      aimAngle = -Math.PI / 2;
      savedElapsed = 0;
      startedAt = Date.now();
      if (ctrl) ctrl.resetRun();
      game = Engine.createGame(ctrl ? ctrl.nextResetSeed(newSeed) : (newSeed != null ? newSeed : undefined));
      overEl.hidden = true;
      overEl.innerHTML = '';
      persist();
      paintHeaderAndControls();
      renderFrame(performance.now());
    }

    function forceWin() {
      if (dead || game.over) return;
      stopLoop();
      anim = null;
      floaters = [];
      falls = [];
      const targetScore = goals[goals.length - 1].score;
      const delta = Math.max(0, targetScore - game.score);
      if (delta > 0) {
        game.score = targetScore;
        Core.emit(host, 'scorechange', {
          module: 'bubble-game',
          score: game.score,
          delta: delta
        }, opts.onScoreChange);
      }
      game.over = true;
      renderFrame(performance.now());
      finishGame();
    }

    function destroy() {
      if (dead) return;
      dead = true;
      stopLoop();
      anim = null;
      floaters = [];
      falls = [];
      if (resizeObserver) resizeObserver.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerCancel);
      root.removeEventListener('click', onClick);
      window.removeEventListener('keydown', onKeyDown);
      host.innerHTML = '';
      Core.emit(host, 'close', { module: 'bubble-game' }, opts.onClose);
    }

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
    root.addEventListener('click', onClick);
    window.addEventListener('keydown', onKeyDown);

    syncCanvasSize();
    paintHeaderAndControls();
    renderFrame(performance.now());
    if (ctrl) ctrl.open();
    if (theme.ready) theme.ready.then(function () { renderFrame(performance.now()); });
    if (game.over) {
      renderOverCard(false);
    }

    return {
      reset: reset,
      destroy: destroy,
      forceWin: forceWin,
      getState: getState,
      shoot: function (angle) {
        return commitShoot(angle, false);
      }
    };
  }

  AdModules.BubbleGame = Object.freeze({ mount: mount });
})(window);
