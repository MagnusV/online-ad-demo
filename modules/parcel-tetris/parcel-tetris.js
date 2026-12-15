/**
 * AdModules.ParcelTetris — iseseisvalt eksporditav 60 fps minimäng "Pakiladu".
 * Kompaktne 8×12 pakiladu, 30 s kiirvoor (või 8 puhastatud rida), Ghost Piece, Hard Drop,
 * Lock Delay (~300 ms), Hoia pakki (Hold: C / Shift / nupp), Next eelvaade, kombo + kuldne Ekspresspakk.
 * Liides: mount(container, options) -> { reset, destroy, forceWin, getState }.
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

  const COLS = 10;
  const ROWS = 18;
  const BEST_STORAGE_KEY = 'ad_mod_parcel_tetris_best';
  const LOCK_DELAY = 0.3;      // 300 ms andestav lukustusviive
  const MAX_LOCK_RESETS = 6;
  const DAS_DELAY = 0.13;      // ~130 ms kohene esimene samm + ühtlane libisemine
  const ARR_RATE = 0.04;

  function loadBestScore() {
    try {
      return Math.max(0, Number(window.localStorage.getItem(BEST_STORAGE_KEY)) || 0);
    } catch (_) {
      return 0;
    }
  }

  function saveBestScore(val) {
    try {
      window.localStorage.setItem(BEST_STORAGE_KEY, String(Math.max(0, Math.round(val))));
    } catch (_) {}
  }

  const PIECES = Object.freeze([
    { id: 'I', shape: [[1, 1, 1, 1]], fill: '#d99b52', dark: '#9b6224', light: '#f4cf99', tape: '#fef3c7', label: 'TORU' },
    { id: 'O', shape: [[1, 1], [1, 1]], fill: '#c88340', dark: '#864d19', light: '#ebb882', tape: '#e0f2fe', label: 'KARP' },
    { id: 'T', shape: [[0, 1, 0], [1, 1, 1]], fill: '#3b82f6', dark: '#1d4ed8', light: '#93c5fd', tape: '#fef08a', label: 'PRIOR' },
    { id: 'S', shape: [[0, 1, 1], [1, 1, 0]], fill: '#10b981', dark: '#047857', light: '#6ee7b7', tape: '#ecfdf5', label: 'ÖKO' },
    { id: 'Z', shape: [[1, 1, 0], [0, 1, 1]], fill: '#ef4444', dark: '#b91c1c', light: '#fca5a5', tape: '#fee2e2', label: 'ÕRN' },
    { id: 'J', shape: [[1, 0, 0], [1, 1, 1]], fill: '#8b5cf6', dark: '#5b21b6', light: '#c4b5fd', tape: '#ede9fe', label: 'VIP' },
    { id: 'L', shape: [[0, 0, 1], [1, 1, 1]], fill: '#0ea5e9', dark: '#0369a1', light: '#7dd3fc', tape: '#e0f2fe', label: 'POST' }
  ]);

  const EXPRESS_STYLE = Object.freeze({
    fill: '#f59e0b',
    dark: '#b45309',
    light: '#fef08a',
    tape: '#ffffff',
    label: '⚡'
  });

  function rotateMatrixCW(m) {
    const h = m.length;
    const w = m[0].length;
    const out = [];
    for (let x = 0; x < w; x += 1) {
      const row = [];
      for (let y = h - 1; y >= 0; y -= 1) {
        row.push(m[y][x]);
      }
      out.push(row);
    }
    return out;
  }

  function createEmptyGrid() {
    const g = [];
    for (let r = 0; r < ROWS; r += 1) {
      g.push(new Array(COLS).fill(null));
    }
    return g;
  }

  function mount(target, options) {
    const container = Core.resolveContainer(target);
    if (!container) return null;
    const opts = options || {};

    let destroyed = false;
    let grid = createEmptyGrid();
    let current = null;
    let nextPiece = null;
    let heldPiece = null;
    let holdUsedThisTurn = false;
    let pieceCounter = 0;
    let bag = [];
    let score = 0;
    let displayedScore = 0;
    let bestScore = loadBestScore();
    let recordBrokenThisRun = false;
    let lines = 0;
    let level = 1;
    let combo = 0;
    let bestCombo = 0;
    let expressCleared = 0;
    let elapsedSec = 0;
    let dropAccum = 0;
    let lockAccum = 0;
    let lockResets = 0;
    let animClock = 0;
    let finished = false;
    let endReason = '';
    let boardBounceY = 0;
    let boardBounceVel = 0;
    let visualX = 0;
    let visualY = 0;
    let dropTrails = []; // [{ x, y1, y2, w, color, alpha }]
    let flashRows = [];
    let floaters = [];
    let sparks = [];
    let confetti = [];
    let rafId = null;
    let lastTs = 0;
    let resizeObs = null;
    let panelExitObs = null;
    let swipeState = null;

    // Kerge nupust lülitatav Web Audio API mikro-helitagasiside (vabastatakse destroy() korral)
    let soundOn = true;
    let audioCtx = null;

    function playSfx(kind) {
      if (!soundOn || destroyed || document.hidden || isPanelExiting()) return;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      try {
        if (!audioCtx) audioCtx = new Ctx();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        if (kind === 'rotate') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(520, now);
          osc.frequency.exponentialRampToValueAtTime(680, now + 0.045);
          gain.gain.setValueAtTime(0.055, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
          osc.start(now);
          osc.stop(now + 0.055);
        } else if (kind === 'lock') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(160, now);
          osc.frequency.exponentialRampToValueAtTime(76, now + 0.065);
          gain.gain.setValueAtTime(0.075, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
          osc.start(now);
          osc.stop(now + 0.075);
        } else if (kind === 'clear') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(523, now);
          osc.frequency.setValueAtTime(659, now + 0.05);
          osc.frequency.setValueAtTime(880, now + 0.1);
          gain.gain.setValueAtTime(0.08, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
          osc.start(now);
          osc.stop(now + 0.19);
        } else if (kind === 'levelup') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(660, now);
          osc.frequency.setValueAtTime(990, now + 0.08);
          gain.gain.setValueAtTime(0.08, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
          osc.start(now);
          osc.stop(now + 0.23);
        } else if (kind === 'gameover') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(280, now);
          osc.frequency.exponentialRampToValueAtTime(130, now + 0.24);
          gain.gain.setValueAtTime(0.07, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
          osc.start(now);
          osc.stop(now + 0.26);
        }
      } catch (_) {}
    }

    function closeAudio() {
      if (audioCtx) {
        try { audioCtx.close(); } catch (_) {}
        audioCtx = null;
      }
    }

    // Sujuv DAS/ARR kordus hoitud suunaklahvidele/nuppudele
    let heldDir = 0; // -1 | 0 | 1
    let dasAccum = 0;
    let arrAccum = 0;
    let softDropHeld = false;

    container.innerHTML =
      '<div class="pm-pt-root" data-pt-root>' +
        '<div class="pm-pt-top">' +
          '<div class="pm-pt-brand">' +
            '<span class="pm-pt-brand__icon" aria-hidden="true">' + (opts.markSrc ? '<img src="' + Core.escapeHtml(opts.markSrc) + '" alt="" width="26" height="26">' : '📦') + '</span>' +
            '<div class="pm-pt-brand__txt">' +
              '<span class="pm-pt-brand__title">' + Core.escapeHtml(opts.title || 'Pakiladu') + '</span>' +
              '<span class="pm-pt-brand__sub">Lao pakid ritta • ⚡ Ekspress = 2× • C/Shift = Hoia</span>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="pm-pt-hud">' +
          '<button type="button" class="pm-pt-hold-wrap" data-pt-hold-btn title="Hoia pakki (C / Shift)">' +
            '<span class="pm-pt-next-lbl">HOIA</span>' +
            '<canvas class="pm-pt-next-cv" data-pt-hold width="54" height="34"></canvas>' +
          '</button>' +
          '<span class="pm-pt-pill">Skoor: <strong data-pt-score>0</strong><em class="pm-pt-combo" data-pt-combo hidden>×2</em></span>' +
          '<span class="pm-pt-pill">Ridu: <strong data-pt-lines>0</strong></span>' +
          '<span class="pm-pt-pill pm-pt-pill--time">⚡ Tase <strong data-pt-level>1</strong></span>' +
          '<button type="button" class="pm-pt-sound-btn" data-pt-sound aria-label="Lülita heli sisse või välja" title="Heli sisse/välja">🔊</button>' +
          '<div class="pm-pt-next-wrap" title="Järgmine pakk">' +
            '<span class="pm-pt-next-lbl">JÄRGM.</span>' +
            '<canvas class="pm-pt-next-cv" data-pt-next width="54" height="34"></canvas>' +
          '</div>' +
        '</div>' +
        '<div class="pm-pt-stage" data-pt-stage>' +
          '<canvas class="pm-pt-canvas" data-pt-canvas></canvas>' +
          '<div class="pm-pt-win" data-pt-win hidden>' +
            '<div class="pm-pt-win__card">' +
              '<span class="pm-pt-win__badge" data-pt-win-badge>📦 Pakiautomaat täidetud!</span>' +
              '<h3 class="pm-pt-win__title" data-pt-win-title>Suurepärane pakkimine!</h3>' +
              '<p class="pm-pt-win__meta" data-pt-win-meta></p>' +
              '<div class="pm-pt-win__lb" data-pt-win-lb></div>' +
              '<div class="pm-pt-win__actions">' +
                '<button type="button" class="pm-pt-primary" data-pt-continue>Jätka →</button>' +
                '<button type="button" class="pm-pt-secondary" data-pt-restart>Mängi uuesti</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="pm-pt-controls" data-pt-controls>' +
          '<button type="button" class="pm-pt-ctrl" data-pt-act="left" aria-label="Vasakule">◀</button>' +
          '<button type="button" class="pm-pt-ctrl" data-pt-act="rotate" aria-label="Pööra (↑ / X)">↻ Pööra</button>' +
          '<button type="button" class="pm-pt-ctrl" data-pt-act="right" aria-label="Paremale">▶</button>' +
          '<button type="button" class="pm-pt-ctrl pm-pt-ctrl--down" data-pt-act="down" aria-label="Kiiremini alla (↓)">↓ Alla</button>' +
          '<button type="button" class="pm-pt-ctrl pm-pt-ctrl--hold" data-pt-act="hold" aria-label="Hoia pakki (C / Shift)">⇄ Hoia</button>' +
          '<button type="button" class="pm-pt-ctrl pm-pt-ctrl--drop" data-pt-act="drop" aria-label="Kukuta kohe (Space)">⬇ Kukuta</button>' +
        '</div>' +
        '<div class="pm-pt-keyhint" aria-label="Juhtklahvid">' +
          '<span><kbd>←</kbd><kbd>→</kbd> Liiguta</span>' +
          '<span><kbd>↑</kbd>/<kbd>X</kbd> Pööra</span>' +
          '<span><kbd>↓</kbd> Kiiremini alla</span>' +
          '<span><kbd>Space</kbd> Kukuta</span>' +
          '<span><kbd>C</kbd>/<kbd>Shift</kbd> Hoia</span>' +
        '</div>' +
      '</div>';

    const rootEl = container.querySelector('[data-pt-root]');
    const stageEl = container.querySelector('[data-pt-stage]');
    const canvas = container.querySelector('[data-pt-canvas]');
    const ctx = canvas.getContext('2d');
    const nextCanvas = container.querySelector('[data-pt-next]');
    const nextCtx = nextCanvas.getContext('2d');
    const holdCanvas = container.querySelector('[data-pt-hold]');
    const holdCtx = holdCanvas.getContext('2d');
    const holdBtnWrap = container.querySelector('[data-pt-hold-btn]');
    const holdCtrlBtn = container.querySelector('[data-pt-act="hold"]');
    const scoreEl = container.querySelector('[data-pt-score]');
    const comboEl = container.querySelector('[data-pt-combo]');
    const linesEl = container.querySelector('[data-pt-lines]');
    const levelEl = container.querySelector('[data-pt-level]');
    const winEl = container.querySelector('[data-pt-win]');
    const winBadgeEl = container.querySelector('[data-pt-win-badge]');
    const winTitleEl = container.querySelector('[data-pt-win-title]');
    const winMetaEl = container.querySelector('[data-pt-win-meta]');
    const winLbEl = container.querySelector('[data-pt-win-lb]');
    const soundBtnEl = container.querySelector('[data-pt-sound]');

    let cw = 240;
    let ch = 360;
    let cellSize = 24;
    let boardX = 0;
    let boardY = 0;

    function isPanelExiting() {
      const panel = container.closest('.ad-mod-gm-panel');
      return Boolean(panel && panel.classList.contains('is-exiting'));
    }

    function stopLoop() {
      if (rafId && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTs = 0;
      heldDir = 0;
      softDropHeld = false;
    }

    function buildResultPayload() {
      const rewardCode = score >= 1500 ? 'PAKK20' : (score >= 850 ? 'PAKK15' : 'PAKK10');
      return {
        module: 'parcel-tetris',
        score: score,
        lines: lines,
        level: level,
        bestCombo: bestCombo,
        expressCleared: expressCleared,
        elapsedSec: Math.round(elapsedSec),
        completed: finished,
        endReason: endReason,
        rewardCode: rewardCode
      };
    }

    function refillBag() {
      const idx = [0, 1, 2, 3, 4, 5, 6];
      for (let i = idx.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = idx[i]; idx[i] = idx[j]; idx[j] = t;
      }
      bag = bag.concat(idx);
    }

    function makePieceFromSpec(spec, isExpress) {
      const shape = spec.shape.map(function (r) { return r.slice(); });
      return {
        spec: spec,
        id: spec.id,
        shape: shape,
        x: Math.floor((COLS - shape[0].length) / 2),
        y: 0,
        isExpress: Boolean(isExpress),
        style: isExpress ? EXPRESS_STYLE : ((opts.pieceStyles && opts.pieceStyles[spec.id]) || spec)
      };
    }

    function createNextPieceObj() {
      if (bag.length === 0) refillBag();
      const spec = PIECES[bag.shift()];
      pieceCounter += 1;
      return makePieceFromSpec(spec, pieceCounter % 4 === 0);
    }

    function collides(piece, nx, ny, shapeOverride) {
      const sh = shapeOverride || piece.shape;
      for (let r = 0; r < sh.length; r += 1) {
        for (let c = 0; c < sh[r].length; c += 1) {
          if (!sh[r][c]) continue;
          const gx = nx + c;
          const gy = ny + r;
          if (gx < 0 || gx >= COLS || gy >= ROWS) return true;
          if (gy >= 0 && grid[gy][gx]) return true;
        }
      }
      return false;
    }

    function isGrounded(piece) {
      return Boolean(piece && collides(piece, piece.x, piece.y + 1));
    }

    function getGhostY(piece) {
      if (!piece) return 0;
      let gy = piece.y;
      while (!collides(piece, piece.x, gy + 1)) {
        gy += 1;
      }
      return gy;
    }

    function bumpLockReset() {
      if (current && isGrounded(current) && lockResets < MAX_LOCK_RESETS) {
        lockAccum = 0;
        lockResets += 1;
      }
    }

    function addScore(delta, fxX, fxY, labelOverride) {
      if (!delta) return;
      score = Math.max(0, score + delta);
      if (bestScore > 0 && score > bestScore && !recordBrokenThisRun) {
        recordBrokenThisRun = true;
        playSfx('levelup');
        if (!Core.prefersReducedMotion()) {
          floaters.push({
            x: boardX + COLS * cellSize * 0.5,
            y: boardY + cellSize * 3.4,
            text: '★ UUS REKORD!',
            color: '#fde047',
            life: 0,
            maxLife: 1.15
          });
        }
      }
      if (score > bestScore) {
        bestScore = score;
        saveBestScore(bestScore);
      }
      if (!Core.prefersReducedMotion()) {
        floaters.push({
          x: Math.max(44, Math.min(cw - 44, fxX)),
          y: Math.max(24, fxY),
          text: labelOverride || ('+' + delta),
          color: labelOverride && (labelOverride.indexOf('⚡') !== -1 || labelOverride.indexOf('KOMBO') !== -1 || labelOverride.indexOf('COMBO') !== -1) ? '#fde047' : '#fffbeb',
          life: 0,
          maxLife: 0.85
        });
      }
      Core.emit(container, 'scorechange', { module: 'parcel-tetris', score: score, delta: delta }, opts.onScoreChange);
    }

    function spawnSparks(px, py, color, count) {
      if (Core.prefersReducedMotion()) return;
      for (let i = 0; i < count; i += 1) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * 115;
        sparks.push({
          x: px,
          y: py,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35,
          size: 2.5 + Math.random() * 3.5,
          color: color,
          life: 0,
          maxLife: 0.42 + Math.random() * 0.22
        });
      }
    }

    function spawnConfetti() {
      if (Core.prefersReducedMotion()) return;
      const palette = ['#fbbf24', '#38bdf8', '#34d399', '#f472b6', '#ffffff', '#f97316'];
      confetti = [];
      for (let i = 0; i < 42; i += 1) {
        confetti.push({
          x: Math.random() * cw,
          y: -12 - Math.random() * ch * 0.35,
          vx: (Math.random() - 0.5) * 70,
          vy: 75 + Math.random() * 95,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 7,
          w: 5 + Math.random() * 5,
          h: 3 + Math.random() * 4,
          color: palette[i % palette.length]
        });
      }
    }

    function finishGame(reason) {
      if (finished) return;
      finished = true;
      endReason = reason;
      heldDir = 0;
      softDropHeld = false;
      if (score > bestScore) {
        bestScore = score;
        saveBestScore(bestScore);
      }
      if (reason === 'force-win') {
        spawnConfetti();
        playSfx('clear');
      } else {
        playSfx('gameover');
      }
      updateHudDom();
      if (winEl) {
        const res = buildResultPayload();
        const isForceWin = reason === 'force-win';
        if (winBadgeEl) {
          winBadgeEl.textContent = isForceWin ? '🏆 Võidutest läbitud!' : '📦 Mäng läbi • Kaotus';
        }
        if (winTitleEl) {
          winTitleEl.textContent = isForceWin ? 'Meisterpakendaja!' : 'Pakiladu sai täis!';
        }
        if (winMetaEl) {
          winMetaEl.innerHTML =
            'Skoor <strong>' + res.score + ' pt</strong> • <strong>' + res.lines + ' rida</strong> • ' +
            'Tase <strong>' + res.level + '</strong> • Rekord <strong>' + bestScore + ' pt</strong> • kood <strong>' + Core.escapeHtml(res.rewardCode) + '</strong>';
        }
        if (winLbEl) {
          const rows = [
            { name: 'Romet K.', score: 1920 },
            { name: 'Kärt V.', score: 1460 },
            { name: 'Sandra L.', score: 980 },
            { name: 'Sina', score: res.score, isYou: true }
          ].sort(function (a, b) { return b.score - a.score; }).slice(0, 4);
          winLbEl.innerHTML = rows.map(function (r, idx) {
            return '<div class="pm-pt-lb-row' + (r.isYou ? ' is-you' : '') + '"><span>' + (idx + 1) + '. ' + Core.escapeHtml(r.name) + '</span><strong>' + r.score + ' pt</strong></div>';
          }).join('');
        }
        winEl.hidden = false;
      }
      const payload = buildResultPayload();
      Core.emit(container, 'scorechange', { module: 'parcel-tetris', score: payload.score, delta: 0 }, opts.onScoreChange);
      Core.emit(container, 'complete', payload, opts.onComplete);
    }

    function drawMiniPreview(targetCtx, targetCanvas, piece) {
      if (!targetCtx || !targetCanvas) return;
      const w = targetCanvas.width;
      const h = targetCanvas.height;
      targetCtx.clearRect(0, 0, w, h);
      if (!piece) return;
      const sh = piece.spec ? piece.spec.shape : piece.shape;
      const pw = sh[0].length;
      const ph = sh.length;
      const sz = Math.min(Math.floor((w - 6) / pw), Math.floor((h - 4) / ph), 13);
      const ox = Math.floor((w - pw * sz) * 0.5);
      const oy = Math.floor((h - ph * sz) * 0.5);
      for (let r = 0; r < ph; r += 1) {
        for (let c = 0; c < pw; c += 1) {
          if (sh[r][c]) {
            drawParcelCell(targetCtx, ox + c * sz, oy + r * sz, sz, piece.style, piece.isExpress, false, 0);
          }
        }
      }
    }

    function syncHoldAvailabilityUi() {
      const used = Boolean(holdUsedThisTurn);
      if (holdBtnWrap) {
        holdBtnWrap.classList.toggle('is-used', used);
        holdBtnWrap.classList.toggle('is-ready', !used);
        holdBtnWrap.setAttribute('aria-disabled', used ? 'true' : 'false');
      }
      if (holdCtrlBtn) {
        holdCtrlBtn.classList.toggle('is-used', used);
        holdCtrlBtn.setAttribute('aria-disabled', used ? 'true' : 'false');
      }
    }

    function spawnNextPiece() {
      current = nextPiece || createNextPieceObj();
      nextPiece = createNextPieceObj();
      visualX = current.x;
      visualY = current.y;
      holdUsedThisTurn = false;
      lockAccum = 0;
      lockResets = 0;
      dropAccum = 0;
      drawMiniPreview(nextCtx, nextCanvas, nextPiece);
      drawMiniPreview(holdCtx, holdCanvas, heldPiece);
      syncHoldAvailabilityUi();
      if (collides(current, current.x, current.y)) {
        finishGame('topout');
      }
    }

    function holdCurrentPiece() {
      if (!current || finished || holdUsedThisTurn) return;
      const prevCurrent = makePieceFromSpec(current.spec, current.isExpress);
      if (heldPiece) {
        current = makePieceFromSpec(heldPiece.spec, heldPiece.isExpress);
        heldPiece = prevCurrent;
      } else {
        heldPiece = prevCurrent;
        current = nextPiece || createNextPieceObj();
        nextPiece = createNextPieceObj();
        drawMiniPreview(nextCtx, nextCanvas, nextPiece);
      }
      visualX = current.x;
      visualY = current.y;
      holdUsedThisTurn = true;
      lockAccum = 0;
      lockResets = 0;
      dropAccum = 0;
      drawMiniPreview(holdCtx, holdCanvas, heldPiece);
      syncHoldAvailabilityUi();
      playSfx('rotate');
      if (collides(current, current.x, current.y)) {
        finishGame('topout');
      }
    }

    function lockCurrentPiece(hardDroppedDist) {
      if (!current || finished) return;
      const p = current;
      for (let r = 0; r < p.shape.length; r += 1) {
        for (let c = 0; c < p.shape[r].length; c += 1) {
          if (!p.shape[r][c]) continue;
          const gy = p.y + r;
          const gx = p.x + c;
          if (gy >= 0 && gy < ROWS && gx >= 0 && gx < COLS) {
            grid[gy][gx] = { style: p.style, isExpress: p.isExpress };
          }
        }
      }

      if (!Core.prefersReducedMotion()) {
        boardBounceVel = hardDroppedDist > 1 ? 68 : 30;
      }

      const cx = boardX + (p.x + p.shape[0].length * 0.5) * cellSize;
      const cy = boardY + (p.y + p.shape.length * 0.5) * cellSize;
      const dropPts = (15 + (hardDroppedDist || 0) * 3) * (p.isExpress ? 2 : 1);
      addScore(dropPts, cx, cy, p.isExpress ? ('⚡ +' + dropPts) : ('+' + dropPts));

      // Kontrolli täitunud ridu
      const fullRows = [];
      let hadExpressInRow = false;
      for (let r = ROWS - 1; r >= 0; r -= 1) {
        if (grid[r].every(Boolean)) {
          fullRows.push(r);
          if (grid[r].some(function (cell) { return cell && cell.isExpress; })) {
            hadExpressInRow = true;
          }
        }
      }

      if (fullRows.length > 0) {
        const topClearedRow = fullRows[fullRows.length - 1];
        combo += 1;
        if (combo > bestCombo) bestCombo = combo;
        if (hadExpressInRow) expressCleared += 1;
        for (let i = 0; i < fullRows.length; i += 1) {
          const ry = fullRows[i];
          flashRows.push({ y: ry, alpha: 1 });
          spawnSparks(boardX + (COLS * cellSize) * 0.5, boardY + (ry + 0.5) * cellSize, hadExpressInRow ? '#fde047' : '#f59e0b', 14);
        }
        for (let i = 0; i < fullRows.length; i += 1) {
          grid.splice(fullRows[i], 1);
          grid.unshift(new Array(COLS).fill(null));
          for (let k = i + 1; k < fullRows.length; k += 1) {
            fullRows[k] += 1;
          }
        }
        lines += fullRows.length;
        const mult = Math.min(4, Math.max(1, combo) + (fullRows.length > 1 ? fullRows.length - 1 : 0));
        const baseClear = fullRows.length === 1 ? 120 : (fullRows.length === 2 ? 280 : 480);
        const expressMult = hadExpressInRow ? 2 : 1;
        const clearPts = baseClear * mult * expressMult;
        const tag = (hadExpressInRow ? '⚡ EKSPRESS ' : '') + (mult > 1 ? ('COMBO ×' + mult + ' ') : 'PAKK TÄIS! ') + '+' + clearPts;
        playSfx('clear');
        // Kuva kombo ja punktid täpselt puhastatud rea kohal
        addScore(clearPts, boardX + COLS * cellSize * 0.5, boardY + Math.max(0.5, topClearedRow) * cellSize, tag);
        updateLevelProgress();
      } else {
        playSfx('lock');
        combo = 0;
      }

      updateHudDom();
      spawnNextPiece();
    }

    function movePiece(dx) {
      if (!current || finished) return false;
      if (!collides(current, current.x + dx, current.y)) {
        current.x += dx;
        bumpLockReset();
        return true;
      }
      return false;
    }

    function rotatePiece() {
      if (!current || finished) return false;
      const rotated = rotateMatrixCW(current.shape);
      // 2D wall-kick & floor-kick nihutuskontroll, et pööramine serva või teiste pakkide ääres ei takerduks
      const kicks = [
        [0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0],
        [0, -1], [-1, -1], [1, -1], [0, -2]
      ];
      for (let i = 0; i < kicks.length; i += 1) {
        const kx = kicks[i][0];
        const ky = kicks[i][1];
        if (!collides(current, current.x + kx, current.y + ky, rotated)) {
          current.shape = rotated;
          current.x += kx;
          current.y += ky;
          bumpLockReset();
          playSfx('rotate');
          return true;
        }
      }
      return false;
    }

    function softDropStep(fromPlayer) {
      if (!current || finished) return false;
      if (!collides(current, current.x, current.y + 1)) {
        current.y += 1;
        dropAccum = 0;
        lockAccum = 0;
        if (fromPlayer) {
          score += 1;
          Core.emit(container, 'scorechange', { module: 'parcel-tetris', score: score, delta: 1 }, opts.onScoreChange);
        }
        return true;
      }
      return false;
    }

    function hardDrop() {
      if (!current || finished) return;
      const startY = current.y;
      const gy = getGhostY(current);
      const dist = Math.max(0, gy - startY);
      if (dist > 1 && !Core.prefersReducedMotion()) {
        dropTrails.push({
          x: boardX + current.x * cellSize,
          y1: boardY + startY * cellSize,
          y2: boardY + (gy + current.shape.length) * cellSize,
          w: current.shape[0].length * cellSize,
          color: current.isExpress ? '253, 224, 71' : '248, 250, 252',
          alpha: 0.34
        });
      }
      current.y = gy;
      visualX = current.x;
      visualY = current.y;
      dropAccum = 0;
      lockAccum = 0;
      lockCurrentPiece(dist);
    }

    function drawParcelCell(targetCtx, x, y, size, style, isExpress, isGhost, shimmerPhase) {
      const pad = Math.max(1, Math.floor(size * 0.06));
      const bx = x + pad;
      const by = y + pad;
      const bw = size - pad * 2;
      const bh = size - pad * 2;
      const rad = Math.max(2, Math.floor(size * 0.14));

      targetCtx.save();
      targetCtx.beginPath();
      if (targetCtx.roundRect) targetCtx.roundRect(bx, by, bw, bh, rad);
      else targetCtx.rect(bx, by, bw, bh);

      if (isGhost) {
        targetCtx.fillStyle = isExpress ? 'rgba(251, 191, 36, 0.2)' : 'rgba(226, 232, 240, 0.14)';
        targetCtx.fill();
        targetCtx.setLineDash([4, 3]);
        targetCtx.strokeStyle = isExpress ? 'rgba(253, 224, 71, 0.88)' : 'rgba(248, 250, 252, 0.65)';
        targetCtx.lineWidth = 1.6;
        targetCtx.stroke();
        targetCtx.restore();
        return;
      }

      const grad = targetCtx.createLinearGradient(bx, by, bx, by + bh);
      grad.addColorStop(0, style.light);
      grad.addColorStop(0.22, style.fill);
      grad.addColorStop(1, style.dark);
      targetCtx.fillStyle = grad;
      targetCtx.fill();

      const tapeH = Math.max(3, Math.round(bh * 0.22));
      targetCtx.fillStyle = style.tape;
      targetCtx.globalAlpha = isExpress ? 0.92 : 0.68;
      targetCtx.fillRect(bx + 1, by + Math.round((bh - tapeH) * 0.5), bw - 2, tapeH);
      targetCtx.globalAlpha = 1;

      if (isExpress && shimmerPhase) {
        const glow = 0.16 + 0.16 * Math.sin(shimmerPhase);
        targetCtx.fillStyle = 'rgba(255, 251, 235, ' + glow.toFixed(2) + ')';
        targetCtx.fill();
      }

      if (bw >= 15) {
        if (isExpress) {
          targetCtx.fillStyle = '#78350f';
          targetCtx.font = 'bold ' + Math.max(9, Math.round(bw * 0.44)) + 'px sans-serif';
          targetCtx.textAlign = 'center';
          targetCtx.textBaseline = 'middle';
          targetCtx.fillText('⚡', bx + bw * 0.5, by + bh * 0.52);
        } else if (style.mark && bw >= 20) {
          targetCtx.fillStyle = style.ink;
          targetCtx.font = '900 ' + Math.round(bw * 0.4) + 'px Nunito, sans-serif';
          targetCtx.textAlign = 'center';
          targetCtx.textBaseline = 'middle';
          targetCtx.fillText(style.mark, bx + bw * 0.5, by + bh * 0.54);
        } else {
          targetCtx.fillStyle = 'rgba(15, 23, 42, 0.45)';
          const barY = by + bh - Math.max(4, Math.round(bh * 0.24));
          targetCtx.fillRect(bx + 3, barY, Math.max(2, Math.round(bw * 0.1)), 2.5);
          targetCtx.fillRect(bx + 6, barY, Math.max(1.5, Math.round(bw * 0.06)), 2.5);
          targetCtx.fillRect(bx + 9, barY, Math.max(2, Math.round(bw * 0.12)), 2.5);
        }
      }

      targetCtx.strokeStyle = isExpress ? '#fef08a' : 'rgba(255, 255, 255, 0.36)';
      targetCtx.lineWidth = isExpress ? 1.8 : 1;
      targetCtx.stroke();
      targetCtx.restore();
    }

    function updateLevelProgress() {
      const nextLevel = 1 + Math.floor(lines / 4) + Math.floor(elapsedSec / 40);
      if (nextLevel > level) {
        level = nextLevel;
        playSfx('levelup');
        if (!Core.prefersReducedMotion()) {
          floaters.push({
            x: boardX + COLS * cellSize * 0.5,
            y: boardY + cellSize * 2.4,
            text: 'Kiirus ↑ Tase ' + level,
            color: '#38bdf8',
            life: 0,
            maxLife: 1.05
          });
        }
        updateHudDom();
      }
    }

    function updateHudDom() {
      if (linesEl) linesEl.textContent = String(lines);
      if (levelEl) levelEl.textContent = String(level);
      if (comboEl) {
        if (combo >= 2 && !finished) {
          comboEl.textContent = '×' + Math.min(4, combo);
          comboEl.hidden = false;
        } else {
          comboEl.hidden = true;
        }
      }
    }

    function resizeCanvas() {
      if (destroyed || !stageEl) return;
      const rect = stageEl.getBoundingClientRect();
      cw = Math.max(180, Math.floor(rect.width || 240));
      ch = Math.max(160, Math.floor(rect.height || 280));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(cw * dpr);
      canvas.height = Math.floor(ch * dpr);
      canvas.style.width = cw + 'px';
      canvas.style.height = ch + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      cellSize = Math.max(12, Math.floor(Math.min((cw - 12) / COLS, (ch - 12) / ROWS)));
      boardX = Math.floor((cw - cellSize * COLS) * 0.5);
      boardY = Math.floor((ch - cellSize * ROWS) * 0.5);
    }

    function renderFrame(dt) {
      ctx.clearRect(0, 0, cw, ch);

      if (Math.abs(boardBounceY) > 0.05 || Math.abs(boardBounceVel) > 0.05) {
        boardBounceVel += (-boardBounceY * 220 - boardBounceVel * 16) * dt;
        boardBounceY += boardBounceVel * dt;
      } else {
        boardBounceY = 0;
        boardBounceVel = 0;
      }

      const bx = boardX;
      const by = boardY + boardBounceY;
      const bw = COLS * cellSize;
      const bh = ROWS * cellSize;
      const shimmer = Core.prefersReducedMotion() ? 0 : animClock * 5.2;

      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.74)';
      if (ctx.roundRect) {
        ctx.beginPath();
        ctx.roundRect(bx - 4, by - 4, bw + 8, bh + 8, 8);
        ctx.fill();
        ctx.strokeStyle = opts.frameColor || 'rgba(245, 158, 11, 0.44)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else {
        ctx.fillRect(bx - 4, by - 4, bw + 8, bh + 8);
      }

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 1;
      for (let c = 1; c < COLS; c += 1) {
        ctx.beginPath();
        ctx.moveTo(bx + c * cellSize, by);
        ctx.lineTo(bx + c * cellSize, by + bh);
        ctx.stroke();
      }
      for (let r = 1; r < ROWS; r += 1) {
        ctx.beginPath();
        ctx.moveTo(bx, by + r * cellSize);
        ctx.lineTo(bx + bw, by + r * cellSize);
        ctx.stroke();
      }

      // Ohukõrguse hoiatushelk ülemisel piiril, kui torn kerkib tipu 3 rea sisse
      let inDanger = false;
      for (let dr = 0; dr < 3 && !inDanger; dr += 1) {
        for (let dc = 0; dc < COLS; dc += 1) {
          if (grid[dr][dc]) { inDanger = true; break; }
        }
      }
      if (inDanger && !finished) {
        const pulse = Core.prefersReducedMotion() ? 0.32 : (0.18 + 0.22 * (0.5 + 0.5 * Math.sin(animClock * 7.2)));
        const dGrad = ctx.createLinearGradient(bx, by, bx, by + cellSize * 2.6);
        dGrad.addColorStop(0, 'rgba(239, 68, 68, ' + pulse.toFixed(2) + ')');
        dGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = dGrad;
        ctx.fillRect(bx, by, bw, cellSize * 2.6);
      }

      for (let r = 0; r < ROWS; r += 1) {
        for (let c = 0; c < COLS; c += 1) {
          const cell = grid[r][c];
          if (cell) {
            drawParcelCell(ctx, bx + c * cellSize, by + r * cellSize, cellSize, cell.style, cell.isExpress, false, shimmer);
          }
        }
      }

      // Hard Drop liikumisjälg (60 fps sujuv hajumine)
      for (let i = dropTrails.length - 1; i >= 0; i -= 1) {
        const tr = dropTrails[i];
        tr.alpha -= dt * 2.4;
        if (tr.alpha <= 0) { dropTrails.splice(i, 1); continue; }
        const tGrad = ctx.createLinearGradient(tr.x, tr.y1, tr.x, tr.y2);
        tGrad.addColorStop(0, 'rgba(' + tr.color + ', 0)');
        tGrad.addColorStop(1, 'rgba(' + tr.color + ', ' + tr.alpha.toFixed(2) + ')');
        ctx.fillStyle = tGrad;
        ctx.fillRect(tr.x, tr.y1, tr.w, Math.max(0, tr.y2 - tr.y1));
      }

      if (current && !finished) {
        const lerpX = Core.prefersReducedMotion() ? 1 : Math.min(1, dt * 26);
        const lerpY = Core.prefersReducedMotion() ? 1 : Math.min(1, dt * 22);
        visualX += (current.x - visualX) * lerpX;
        visualY += (current.y - visualY) * lerpY;

        const gy = getGhostY(current);
        if (gy > current.y) {
          for (let r = 0; r < current.shape.length; r += 1) {
            for (let c = 0; c < current.shape[r].length; c += 1) {
              if (!current.shape[r][c]) continue;
              if (gy + r >= 0) {
                drawParcelCell(ctx, bx + (current.x + c) * cellSize, by + (gy + r) * cellSize, cellSize, current.style, current.isExpress, true, 0);
              }
            }
          }
        }
        const lockGlow = isGrounded(current) && lockAccum > 0 ? Math.min(1, lockAccum / LOCK_DELAY) : 0;
        for (let r = 0; r < current.shape.length; r += 1) {
          for (let c = 0; c < current.shape[r].length; c += 1) {
            if (!current.shape[r][c]) continue;
            if (current.y + r >= 0) {
              const cx = bx + (visualX + c) * cellSize;
              const cy = by + (visualY + r) * cellSize;
              drawParcelCell(ctx, cx, cy, cellSize, current.style, current.isExpress, false, shimmer);
              if (lockGlow > 0.04) {
                // Peen lukustusviive toonimuutus + alumine kahanev lukustusjoon
                ctx.fillStyle = 'rgba(254, 243, 199, ' + (lockGlow * 0.24).toFixed(2) + ')';
                ctx.fillRect(cx + 2, cy + 2, cellSize - 4, cellSize - 4);
                const barW = Math.max(2, (cellSize - 4) * (1 - lockGlow));
                ctx.fillStyle = '#fbbf24';
                ctx.fillRect(cx + (cellSize - barW) * 0.5, cy + cellSize - 3.5, barW, 2.5);
              }
            }
          }
        }
      }

      for (let i = flashRows.length - 1; i >= 0; i -= 1) {
        const fr = flashRows[i];
        fr.alpha -= dt * 3.8;
        if (fr.alpha <= 0) { flashRows.splice(i, 1); continue; }
        ctx.fillStyle = 'rgba(254, 240, 138, ' + (fr.alpha * 0.85).toFixed(2) + ')';
        ctx.fillRect(bx, by + fr.y * cellSize, bw, cellSize);
      }

      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        const sp = sparks[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) { sparks.splice(i, 1); continue; }
        sp.vy += 260 * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        ctx.globalAlpha = 1 - sp.life / sp.maxLife;
        ctx.fillStyle = sp.color;
        ctx.fillRect(sp.x, sp.y, sp.size, sp.size);
      }
      ctx.globalAlpha = 1;

      for (let i = floaters.length - 1; i >= 0; i -= 1) {
        const fl = floaters[i];
        fl.life += dt;
        if (fl.life >= fl.maxLife) { floaters.splice(i, 1); continue; }
        const p = fl.life / fl.maxLife;
        ctx.globalAlpha = p < 0.18 ? p / 0.18 : (1 - (p - 0.18) / 0.82);
        ctx.font = '900 13px Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#0f172a';
        ctx.fillText(fl.text, fl.x + 1, fl.y - p * 38 + 1);
        ctx.fillStyle = fl.color;
        ctx.fillText(fl.text, fl.x, fl.y - p * 38);
      }
      ctx.globalAlpha = 1;

      for (let i = 0; i < confetti.length; i += 1) {
        const cf = confetti[i];
        cf.x += cf.vx * dt;
        cf.y += cf.vy * dt;
        cf.rot += cf.vrot * dt;
        if (cf.y > ch + 16) {
          cf.y = -10;
          cf.x = Math.random() * cw;
        }
        ctx.save();
        ctx.translate(cf.x, cf.y);
        ctx.rotate(cf.rot);
        ctx.fillStyle = cf.color;
        ctx.fillRect(-cf.w * 0.5, -cf.h * 0.5, cf.w, cf.h);
        ctx.restore();
      }
      ctx.restore();
    }

    function tick(ts) {
      if (destroyed || isPanelExiting()) {
        rafId = null;
        return;
      }
      if (document.hidden) {
        lastTs = ts;
        rafId = window.requestAnimationFrame(tick);
        return;
      }
      const dt = lastTs ? Math.min(0.05, Math.max(0, (ts - lastTs) * 0.001)) : 0.016;
      lastTs = ts;
      animClock += dt;

      if (!finished) {
        // Sujuv DAS/ARR horisontaalne liikumine
        if (heldDir !== 0) {
          dasAccum += dt;
          if (dasAccum >= DAS_DELAY) {
            arrAccum += dt;
            while (arrAccum >= ARR_RATE) {
              arrAccum -= ARR_RATE;
              movePiece(heldDir);
            }
          }
        }

        elapsedSec += dt;
        updateLevelProgress();
        if (current) {
          // Algul rahulik (0.72 s), kiireneb astmeliselt/sujuvalt iga taseme ja rea järel kuni pingelise temponi (0.11 s)
          const baseInterval = Math.max(0.11, 0.72 * Math.pow(0.84, level - 1));
          const dropInterval = softDropHeld ? Math.min(0.055, baseInterval * 0.22) : baseInterval;
          if (isGrounded(current)) {
            lockAccum += dt;
            if (lockAccum >= LOCK_DELAY) {
              lockCurrentPiece(0);
            }
          } else {
            lockAccum = 0;
            dropAccum += dt;
            if (dropAccum >= dropInterval) {
              dropAccum -= dropInterval;
              softDropStep(softDropHeld);
            }
          }
        }
      }

      if (Math.abs(score - displayedScore) > 0.5) {
        displayedScore += (score - displayedScore) * Math.min(1, dt * 12);
        if (scoreEl) scoreEl.textContent = String(Math.round(displayedScore));
      } else if (displayedScore !== score) {
        displayedScore = score;
        if (scoreEl) scoreEl.textContent = String(Math.round(score));
      }

      renderFrame(dt);
      rafId = window.requestAnimationFrame(tick);
    }

    function forceWin() {
      if (destroyed) return;
      lines = Math.max(lines, 8);
      level = Math.max(level, 3);
      bestCombo = Math.max(bestCombo, 3);
      if (score < 1260) score = 1260;
      finishGame('force-win');
    }

    function reset() {
      if (destroyed) return;
      stopLoop();
      grid = createEmptyGrid();
      bag = [];
      pieceCounter = 0;
      heldPiece = null;
      holdUsedThisTurn = false;
      score = 0;
      displayedScore = 0;
      bestScore = loadBestScore();
      recordBrokenThisRun = false;
      lines = 0;
      level = 1;
      combo = 0;
      bestCombo = 0;
      expressCleared = 0;
      elapsedSec = 0;
      dropAccum = 0;
      lockAccum = 0;
      lockResets = 0;
      animClock = 0;
      finished = false;
      endReason = '';
      boardBounceY = 0;
      boardBounceVel = 0;
      dropTrails = [];
      flashRows = [];
      floaters = [];
      sparks = [];
      confetti = [];
      if (winEl) winEl.hidden = true;
      if (scoreEl) scoreEl.textContent = '0';
      resizeCanvas();
      nextPiece = createNextPieceObj();
      spawnNextPiece();
      updateHudDom();
      Core.emit(container, 'scorechange', { module: 'parcel-tetris', score: 0, delta: 0 }, opts.onScoreChange);
      rafId = window.requestAnimationFrame(tick);
    }

    function onKeyDown(ev) {
      if (destroyed || finished || isPanelExiting()) return;
      const tag = ev.target && ev.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (ev.key === 'ArrowLeft' || ev.key === 'a' || ev.key === 'A') {
        ev.preventDefault();
        if (!ev.repeat) {
          movePiece(-1);
          heldDir = -1;
          dasAccum = 0;
          arrAccum = 0;
        }
      } else if (ev.key === 'ArrowRight' || ev.key === 'd' || ev.key === 'D') {
        ev.preventDefault();
        if (!ev.repeat) {
          movePiece(1);
          heldDir = 1;
          dasAccum = 0;
          arrAccum = 0;
        }
      } else if (ev.key === 'ArrowUp' || ev.key === 'w' || ev.key === 'W' || ev.key === 'x' || ev.key === 'X') {
        ev.preventDefault();
        if (!ev.repeat) rotatePiece();
      } else if (ev.key === 'ArrowDown' || ev.key === 's' || ev.key === 'S') {
        ev.preventDefault();
        softDropHeld = true;
        if (!ev.repeat) softDropStep(true);
      } else if (ev.key === ' ') {
        ev.preventDefault();
        if (!ev.repeat) hardDrop();
      } else if (ev.key === 'c' || ev.key === 'C' || ev.key === 'Shift') {
        ev.preventDefault();
        if (!ev.repeat) holdCurrentPiece();
      }
    }

    function onKeyUp(ev) {
      if (ev.key === 'ArrowLeft' || ev.key === 'a' || ev.key === 'A') {
        if (heldDir === -1) heldDir = 0;
      } else if (ev.key === 'ArrowRight' || ev.key === 'd' || ev.key === 'D') {
        if (heldDir === 1) heldDir = 0;
      } else if (ev.key === 'ArrowDown' || ev.key === 's' || ev.key === 'S') {
        softDropHeld = false;
      }
    }

    function onCanvasPointerDown(ev) {
      if (destroyed || finished) return;
      swipeState = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, lastStepX: ev.clientX, moved: false };
    }

    function onCanvasPointerMove(ev) {
      if (!swipeState || ev.pointerId !== swipeState.id || finished) return;
      const dxStep = ev.clientX - swipeState.lastStepX;
      const stepPx = Math.max(16, cellSize * 0.82);
      if (Math.abs(dxStep) >= stepPx) {
        movePiece(dxStep > 0 ? 1 : -1);
        swipeState.lastStepX = ev.clientX;
        swipeState.moved = true;
      }
    }

    function onCanvasPointerUp(ev) {
      if (heldDir !== 0 && !ev.key) heldDir = 0;
      softDropHeld = false;
      if (!swipeState || ev.pointerId !== swipeState.id) return;
      const dy = ev.clientY - swipeState.y;
      const dx = ev.clientX - swipeState.x;
      const moved = swipeState.moved;
      swipeState = null;
      if (!moved && dy > 32 && Math.abs(dy) > Math.abs(dx)) {
        hardDrop();
      } else if (!moved && Math.hypot(dx, dy) < 12) {
        rotatePiece();
      }
    }

    // Viivituseta pointerdown juhtimine nuppudele (vasak/parem toetab ka allhoidmist!)
    function onRootPointerDown(ev) {
      if (destroyed || finished) return;
      if (ev.target.closest('[data-pt-hold-btn]')) {
        ev.preventDefault();
        holdCurrentPiece();
        return;
      }
      const actBtn = ev.target.closest('[data-pt-act]');
      if (!actBtn) return;
      ev.preventDefault();
      const act = actBtn.getAttribute('data-pt-act');
      if (act === 'left') {
        movePiece(-1);
        heldDir = -1;
        dasAccum = 0;
        arrAccum = 0;
      } else if (act === 'right') {
        movePiece(1);
        heldDir = 1;
        dasAccum = 0;
        arrAccum = 0;
      } else if (act === 'rotate') {
        rotatePiece();
      } else if (act === 'down') {
        softDropHeld = true;
        softDropStep(true);
      } else if (act === 'hold') {
        holdCurrentPiece();
      } else if (act === 'drop') {
        hardDrop();
      }
    }

    function onRootClick(ev) {
      if (destroyed) return;
      if (ev.target.closest('[data-pt-sound]')) {
        soundOn = !soundOn;
        if (soundBtnEl) soundBtnEl.textContent = soundOn ? '🔊' : '🔇';
        return;
      }
      if (ev.target.closest('[data-pt-restart]')) { reset(); return; }
      if (ev.target.closest('[data-pt-continue]')) {
        const payload = buildResultPayload();
        Core.emit(container, 'submit', payload, opts.onSubmit);
        if (typeof opts.onContinue === 'function') {
          try { opts.onContinue(payload); } catch (_) {}
        }
      }
    }

    rootEl.addEventListener('pointerdown', onRootPointerDown);
    rootEl.addEventListener('click', onRootClick);
    canvas.addEventListener('pointerdown', onCanvasPointerDown);
    window.addEventListener('pointermove', onCanvasPointerMove);
    window.addEventListener('pointerup', onCanvasPointerUp);
    window.addEventListener('pointercancel', onCanvasPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    if (typeof window.ResizeObserver === 'function') {
      resizeObs = new window.ResizeObserver(function () {
        if (!destroyed && !isPanelExiting()) resizeCanvas();
      });
      resizeObs.observe(stageEl);
    }

    const parentPanel = container.closest('.ad-mod-gm-panel');
    if (parentPanel && typeof window.MutationObserver === 'function') {
      panelExitObs = new window.MutationObserver(function () {
        if (parentPanel.classList.contains('is-exiting')) {
          stopLoop();
        }
      });
      panelExitObs.observe(parentPanel, { attributes: true, attributeFilter: ['class'] });
    }

    reset();

    return {
      reset: reset,
      forceWin: forceWin,
      getState: buildResultPayload,
      destroy: function () {
        if (destroyed) return;
        destroyed = true;
        stopLoop();
        closeAudio();
        if (resizeObs) {
          try { resizeObs.disconnect(); } catch (_) {}
          resizeObs = null;
        }
        if (panelExitObs) {
          try { panelExitObs.disconnect(); } catch (_) {}
          panelExitObs = null;
        }
        rootEl.removeEventListener('pointerdown', onRootPointerDown);
        rootEl.removeEventListener('click', onRootClick);
        canvas.removeEventListener('pointerdown', onCanvasPointerDown);
        window.removeEventListener('pointermove', onCanvasPointerMove);
        window.removeEventListener('pointerup', onCanvasPointerUp);
        window.removeEventListener('pointercancel', onCanvasPointerUp);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        container.innerHTML = '';
        Core.emit(container, 'close', { module: 'parcel-tetris' }, opts.onClose);
      }
    };
  }

  AdModules.ParcelTetris = Object.freeze({
    mount: mount,
    COLS: COLS,
    ROWS: ROWS
  });
})(window);
