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

  // Neutraalsed, hästi eristuvad põhivärvid 5 mulliliigi jaoks
  const BUBBLE_COLORS = {
    1: { fill: '#c84b4b', rim: '#8f2e2e', hi: 'rgba(255,255,255,0.45)' },
    2: { fill: '#3c78b8', rim: '#245285', hi: 'rgba(255,255,255,0.45)' },
    3: { fill: '#3f9162', rim: '#266341', hi: 'rgba(255,255,255,0.45)' },
    4: { fill: '#d69733', rim: '#996617', hi: 'rgba(255,255,255,0.50)' },
    5: { fill: '#7f5ab3', rim: '#553780', hi: 'rgba(255,255,255,0.45)' }
  };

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

  function createDefaultTheme() {
    const theme = {
      drawBack: function (ctx, w, h) {
        ctx.fillStyle = '#eceef0';
        ctx.fillRect(0, 0, w, h);

        // Kaotusjoon 12. rea kohal
        const scale = w / Engine.BOARD_W;
        const dangerY = (Engine.RADIUS + (Engine.LOSE_ROW - 0.5) * Engine.ROW_H) * scale;
        ctx.save();
        ctx.strokeStyle = 'rgba(130, 50, 50, 0.35)';
        ctx.lineWidth = Math.max(1.5, scale * 0.05);
        ctx.setLineDash([scale * 0.22, scale * 0.16]);
        ctx.beginPath();
        ctx.moveTo(scale * 0.15, dangerY);
        ctx.lineTo(w - scale * 0.15, dangerY);
        ctx.stroke();
        ctx.restore();

        // Laskuri tsoon all
        const trayY = (Engine.SHOOTER_Y - 0.82) * scale;
        ctx.fillStyle = '#dfe3e6';
        ctx.fillRect(0, trayY, w, h - trayY);
        ctx.strokeStyle = '#c8cdd2';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, trayY);
        ctx.lineTo(w, trayY);
        ctx.stroke();
      },

      drawBubble: function (ctx, kind, x, y, r, state) {
        const pal = BUBBLE_COLORS[kind] || BUBBLE_COLORS[1];
        ctx.save();
        if (state === 'ghost') {
          ctx.globalAlpha = 0.28;
        }
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1, r - 0.8), 0, Math.PI * 2);
        ctx.fillStyle = pal.fill;
        ctx.fill();

        ctx.lineWidth = Math.max(1, r * 0.1);
        ctx.strokeStyle = pal.rim;
        ctx.stroke();

        // Kerge helk
        ctx.beginPath();
        ctx.arc(x - r * 0.28, y - r * 0.28, r * 0.24, 0, Math.PI * 2);
        ctx.fillStyle = pal.hi;
        ctx.fill();
        ctx.restore();
      },

      drawAim: function (ctx, points) {
        if (!points || points.length < 2) return;
        ctx.save();
        ctx.strokeStyle = 'rgba(43, 48, 53, 0.55)';
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.setLineDash([6, 7]);
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i += 1) {
          ctx.lineTo(points[i].x, points[i].y);
        }
        ctx.stroke();
        ctx.restore();
      },

      drawShooter: function (ctx, x, y, angle, kind, nextKind) {
        const r = ctx._bbRadius || 16;
        // Laskuri suunanool
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle + Math.PI / 2);
        ctx.fillStyle = '#555d66';
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.65);
        ctx.lineTo(-r * 0.42, -r * 0.85);
        ctx.lineTo(r * 0.42, -r * 0.85);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Alusring
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, r * 1.18, 0, Math.PI * 2);
        ctx.fillStyle = '#cfd4d9';
        ctx.fill();
        ctx.strokeStyle = '#9aa2aa';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();

        // Aktiivne mull
        if (kind) {
          theme.drawBubble(ctx, kind, x, y, r, 'shooter');
        }

        // Järgmine mull paremal kõrval
        if (nextKind) {
          const nx = x + r * 2.55;
          const ny = y + r * 0.12;
          const nr = r * 0.72;
          ctx.save();
          ctx.beginPath();
          ctx.arc(nx, ny, nr + 4, 0, Math.PI * 2);
          ctx.fillStyle = '#eceef0';
          ctx.fill();
          ctx.strokeStyle = '#b4bbc2';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.restore();
          theme.drawBubble(ctx, nextKind, nx, ny, nr, 'next');
        }
      }
    };
    return theme;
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

    const theme = createDefaultTheme();
    if (opts.theme && typeof opts.theme === 'object') {
      if (typeof opts.theme.drawBack === 'function') theme.drawBack = opts.theme.drawBack;
      if (typeof opts.theme.drawBubble === 'function') theme.drawBubble = opts.theme.drawBubble;
      if (typeof opts.theme.drawAim === 'function') theme.drawAim = opts.theme.drawAim;
      if (typeof opts.theme.drawShooter === 'function') theme.drawShooter = opts.theme.drawShooter;
    }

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

    // Loe rekord ja vajadusel pooleli mäng
    const stored = readStorage(storageKey);
    if (stored) {
      bestScore = Math.max(0, Math.floor(Number(stored.bestScore) || 0));
    }
    if (!hasExplicitSeed && stored) {
      const restored = restoreActive(stored);
      if (restored && restored.state.shots > 0) {
        game = restored.state;
        savedElapsed = restored.elapsedSec;
      }
    }
    if (!game) {
      game = Engine.createGame(hasExplicitSeed ? opts.seed : undefined);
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
            '<div class="bb-bar" data-bb-bar>' +
              '<div class="bb-bar__track"><div class="bb-bar__fill" data-bb-fill style="width:0%"></div>' + goals.map(function (g, n) {
                return n < goals.length - 1 ? '<i style="left:' + (g.score / goals[goals.length - 1].score * 100) + '%"></i>' : '';
              }).join('') + '</div>' +
              '<span class="bb-bar__label" data-bb-bar-label></span>' +
            '</div>' +
            '<button type="button" class="bb-claim" data-bb-claim hidden></button>' +
          '</header>' +
          '<div class="bb-stage" data-bb-stage>' +
            '<canvas class="bb-canvas" data-bb-canvas aria-label="Mullilaskja mängulaud"></canvas>' +
            '<div class="bb-controls">' +
              '<div class="bb-misses" aria-label="Möödalaskude loendur" title="5 möödalasku lisab uue rea">' +
                '<span class="bb-misses__label">Uus rida</span>' +
                '<span class="bb-misses__dots" data-bb-misses>' + missDotsHtml + '</span>' +
              '</div>' +
              '<button type="button" class="bb-swap" data-bb-swap title="Vaheta mull (X)">Vaheta (X)</button>' +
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
        ? (nextGoal.score - game.score) + ' punkti veel, siis -' + nextGoal.pct + '%'
        : 'Suurim soodustus on käes';

      const pct = calcRewardPct(game.score, goals);
      claimEl.hidden = !pct || game.over;
      claimEl.textContent = 'Võta kood -' + pct + '%';

      const remain = Engine.MISS_LIMIT - game.misses;
      for (let i = 0; i < dotEls.length; i += 1) {
        dotEls[i].classList.toggle('is-used', i >= remain);
      }
      swapBtn.disabled = game.over;
    }

    function renderOverCard(paused) {
      const r = getState();
      overEl.hidden = false;
      overEl.innerHTML =
        '<div class="bb-card" role="dialog" aria-label="' + (paused ? 'Sooduskood' : 'Mäng läbi') + '">' +
          '<h4>' + (paused ? 'Kood on käes' : r.rewardCode ? 'Kena töö' : 'Mullid jõudsid alla') + '</h4>' +
          '<p class="bb-card__stat"><strong>' + r.score + '</strong> punkti</p>' +
          '<p class="bb-card__meta">' + (r.score >= bestScore && r.score > 0 ? 'Sinu rekord' : 'Rekord ' + bestScore) + ', mulle kadunud: ' + r.popped + '</p>' +
          (r.rewardCode
            ? '<p class="bb-card__code">Sooduskood <strong>' + esc(r.rewardCode) + '</strong></p>'
            : '<p class="bb-card__code bb-card__code--none">Esimene kood tuleb ' + goals[0].score + ' punktiga</p>') +
          '<div class="bb-card__actions">' +
            '<button type="button" data-bb-leaderboard>' + (r.rewardCode ? 'Saada kood endale' : 'Edetabel') + '</button>' +
            (paused ? '<button type="button" data-bb-resume>Mängi edasi</button>' : '<button type="button" data-bb-again>Veel üks kord</button>') +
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
      ctx._bbRadius = rPx;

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
          theme.drawBubble(ctx, kind, pos.x * scale, pos.y * scale + rowSlideOffsetY, rPx, 'board');
        }
      }

      // Sihtimisjoon ja maandumise eelvaade
      if (!isFlying && !game.over && overEl.hidden && ((isAiming && !aimCancelled) || showKbAim)) {
        const preview = Engine.aim(game, aimAngle);
        const pxPts = preview.points.map(toPx);
        theme.drawAim(ctx, pxPts);
        if (preview.landing) {
          theme.drawBubble(
            ctx,
            game.current,
            preview.landing.x * scale,
            preview.landing.y * scale,
            rPx,
            'ghost'
          );
        }
      }

      // Lennul olev mull
      if (isFlying) {
        const t = Math.min(1, (now - anim.start) / anim.flyDur);
        const pt = samplePath(anim.path, t);
        theme.drawBubble(ctx, anim.shotKind, pt.x * scale, pt.y * scale, rPx, 'flying');
      }

      // Kaduvad ja kukkuvad mullid
      if (anim && anim.phase === 'fx') {
        const elapsed = now - anim.fxStart;
        const popDur = 210;
        const dropDur = 380;

        if (elapsed < popDur && anim.popped.length > 0) {
          const p = elapsed / popDur;
          ctx.save();
          ctx.globalAlpha = 1 - p;
          for (let i = 0; i < anim.popped.length; i += 1) {
            const b = anim.popped[i];
            const pos = Engine.cellCenter(b.row, b.col, anim.preParity);
            theme.drawBubble(ctx, b.kind, pos.x * scale, pos.y * scale, rPx * (1 + p * 0.28), 'popping');
          }
          ctx.restore();
        }

        if (elapsed < dropDur && anim.dropped.length > 0) {
          const p = elapsed / dropDur;
          const dy = p * p * 3.4 * scale;
          ctx.save();
          ctx.globalAlpha = 1 - p * 0.9;
          for (let i = 0; i < anim.dropped.length; i += 1) {
            const b = anim.dropped[i];
            const pos = Engine.cellCenter(b.row, b.col, anim.preParity);
            theme.drawBubble(ctx, b.kind, pos.x * scale, pos.y * scale + dy, rPx, 'dropping');
          }
          ctx.restore();
        }
      }

      // Laskur (lennu ajal ei näita aktiivset mulli keskel)
      const sx = Engine.SHOOTER_X * scale;
      const sy = Engine.SHOOTER_Y * scale;
      const activeKind = isFlying ? 0 : (game.over ? 0 : game.current);
      const nextKind = isFlying ? anim.preNext : (game.over ? 0 : game.next);
      theme.drawShooter(ctx, sx, sy, aimAngle, activeKind, nextKind);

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
            const hasFx = anim.popped.length > 0 || anim.dropped.length > 0 || anim.addedRow;
            if (anim.popped.length > 0) {
              sound('match', anim.combo);
            } else {
              sound('flip');
            }
            if (anim.gained > 0) {
              floaters.push({
                x: anim.landing.x,
                y: anim.landing.y,
                text: '+' + anim.gained + (anim.boardCleared ? ' tühjendus' : ''),
                start: now,
                dur: 760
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
          const maxDur = anim.dropped.length > 0 ? 380 : (anim.popped.length > 0 ? 210 : 180);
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

      if (floaters.length > 0) keepRunning = true;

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
        stopLoop();
        if (res.popped.length > 0) sound('match', res.combo);
        else sound('flip');
        renderFrame(performance.now());
        if (res.over) finishGame();
        return res;
      }

      const path = buildPathMetrics(res.points);
      const flyDur = Math.max(95, Math.min(220, Math.round(path.total * 18)));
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
      const nx = Engine.SHOOTER_X * scale + rPx * 2.55;
      const ny = Engine.SHOOTER_Y * scale + rPx * 0.12;
      return Math.hypot(pt.x - nx, pt.y - ny) <= rPx * 1.15;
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
      showKbAim = false;
      aimCancelled = false;
      if (canvas.setPointerCapture) {
        try { canvas.setPointerCapture(ev.pointerId); } catch (_) {}
      }
      updateAimFromPoint(pt);
    }

    function onPointerMove(ev) {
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
      if (ev.target.closest('[data-bb-again]')) {
        reset();
        return;
      }
      if (ev.target.closest('[data-bb-leaderboard]')) {
        if (!game.over) {
          savedElapsed = getElapsedSec();
          game.over = true;
          persist();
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
      isAiming = false;
      aimCancelled = false;
      showKbAim = false;
      aimAngle = -Math.PI / 2;
      savedElapsed = 0;
      startedAt = Date.now();
      game = Engine.createGame(newSeed != null ? newSeed : undefined);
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
