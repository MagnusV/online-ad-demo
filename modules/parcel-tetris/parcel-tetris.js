/**
 * AdModules.ParcelTetris — iseseisvalt eksporditav 60 fps minimäng "Pakkide Tetris".
 * Kompaktne 8×12 pakiladu, 30 s kiirvoor (või 8 puhastatud rida), Ghost Piece, Hard Drop,
 * Next eelvaade, kombo-kordaja, kuldne Ekspresspakk, klaviatuur + nupud + swipe/tap.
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

  const COLS = 8;
  const ROWS = 12;
  const ROUND_SECONDS = 30;
  const TARGET_LINES = 8;

  // 7 postipaki tetrominot eri karpide värvide ja teibistiilidega
  const PIECES = Object.freeze([
    {
      id: 'I',
      shape: [[1, 1, 1, 1]],
      fill: '#d99b52',
      dark: '#9b6224',
      light: '#f4cf99',
      tape: '#fef3c7',
      label: 'TORU'
    },
    {
      id: 'O',
      shape: [[1, 1], [1, 1]],
      fill: '#c88340',
      dark: '#864d19',
      light: '#ebb882',
      tape: '#e0f2fe',
      label: 'KARP'
    },
    {
      id: 'T',
      shape: [[0, 1, 0], [1, 1, 1]],
      fill: '#3b82f6',
      dark: '#1d4ed8',
      light: '#93c5fd',
      tape: '#fef08a',
      label: 'PRIOR'
    },
    {
      id: 'S',
      shape: [[0, 1, 1], [1, 1, 0]],
      fill: '#10b981',
      dark: '#047857',
      light: '#6ee7b7',
      tape: '#ecfdf5',
      label: 'ÖKO'
    },
    {
      id: 'Z',
      shape: [[1, 1, 0], [0, 1, 1]],
      fill: '#ef4444',
      dark: '#b91c1c',
      light: '#fca5a5',
      tape: '#fee2e2',
      label: 'ÕRN'
    },
    {
      id: 'J',
      shape: [[1, 0, 0], [1, 1, 1]],
      fill: '#8b5cf6',
      dark: '#5b21b6',
      light: '#c4b5fd',
      tape: '#ede9fe',
      label: 'VIP'
    },
    {
      id: 'L',
      shape: [[0, 0, 1], [1, 1, 1]],
      fill: '#0ea5e9',
      dark: '#0369a1',
      light: '#7dd3fc',
      tape: '#e0f2fe',
      label: 'POST'
    }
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
    let pieceCounter = 0;
    let bag = [];
    let score = 0;
    let displayedScore = 0;
    let lines = 0;
    let combo = 0;
    let bestCombo = 0;
    let expressCleared = 0;
    let timeLeft = ROUND_SECONDS;
    let dropAccum = 0;
    let finished = false;
    let endReason = '';
    let boardBounceY = 0;
    let boardBounceVel = 0;
    let flashRows = []; // [{ y, alpha }]
    let floaters = [];  // [{ x, y, text, color, life, maxLife }]
    let sparks = [];    // [{ x, y, vx, vy, size, color, life, maxLife }]
    let confetti = [];  // [{ x, y, vx, vy, rot, vrot, w, h, color }]
    let rafId = null;
    let lastTs = 0;
    let resizeObs = null;
    let panelExitObs = null;
    let swipeState = null;

    container.innerHTML =
      '<div class="pm-pt-root" data-pt-root>' +
        '<div class="pm-pt-top">' +
          '<div class="pm-pt-brand">' +
            '<span class="pm-pt-brand__icon" aria-hidden="true">📦</span>' +
            '<div class="pm-pt-brand__txt">' +
              '<span class="pm-pt-brand__title">Pakkide Tetris</span>' +
              '<span class="pm-pt-brand__sub">Lao pakid ritta • ⚡ kuldne Ekspresspakk = 2× punktid</span>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="pm-pt-hud">' +
          '<span class="pm-pt-pill">Skoor: <strong data-pt-score>0</strong><em class="pm-pt-combo" data-pt-combo hidden>×2</em></span>' +
          '<span class="pm-pt-pill">Ridu: <strong data-pt-lines>0/' + TARGET_LINES + '</strong></span>' +
          '<span class="pm-pt-pill pm-pt-pill--time">⏱ <strong data-pt-time>' + ROUND_SECONDS + 's</strong></span>' +
          '<div class="pm-pt-next-wrap" title="Järgmine pakk">' +
            '<span class="pm-pt-next-lbl">JÄRGM.</span>' +
            '<canvas class="pm-pt-next-cv" data-pt-next width="64" height="40"></canvas>' +
          '</div>' +
        '</div>' +
        '<div class="pm-pt-stage" data-pt-stage>' +
          '<canvas class="pm-pt-canvas" data-pt-canvas></canvas>' +
          '<div class="pm-pt-win" data-pt-win hidden>' +
            '<div class="pm-pt-win__card">' +
              '<span class="pm-pt-win__badge" data-pt-win-badge>📦 Pakiautomaat täidetud!</span>' +
              '<h3 class="pm-pt-win__title" data-pt-win-title>Suurepärane pakkimine!</h3>' +
              '<p class="pm-pt-win__meta" data-pt-win-meta></p>' +
              '<div class="pm-pt-win__actions">' +
                '<button type="button" class="pm-pt-primary" data-pt-continue>Jätka andmekogumisele →</button>' +
                '<button type="button" class="pm-pt-secondary" data-pt-restart>Mängi uuesti</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="pm-pt-controls" data-pt-controls>' +
          '<button type="button" class="pm-pt-ctrl" data-pt-act="left" aria-label="Vasakule">◀</button>' +
          '<button type="button" class="pm-pt-ctrl" data-pt-act="rotate" aria-label="Pööra">↻ Pööra</button>' +
          '<button type="button" class="pm-pt-ctrl" data-pt-act="right" aria-label="Paremale">▶</button>' +
          '<button type="button" class="pm-pt-ctrl pm-pt-ctrl--drop" data-pt-act="drop" aria-label="Kukuta kohe">⬇ Kukuta</button>' +
        '</div>' +
      '</div>';

    const rootEl = container.querySelector('[data-pt-root]');
    const stageEl = container.querySelector('[data-pt-stage]');
    const canvas = container.querySelector('[data-pt-canvas]');
    const ctx = canvas.getContext('2d');
    const nextCanvas = container.querySelector('[data-pt-next]');
    const nextCtx = nextCanvas.getContext('2d');
    const scoreEl = container.querySelector('[data-pt-score]');
    const comboEl = container.querySelector('[data-pt-combo]');
    const linesEl = container.querySelector('[data-pt-lines]');
    const timeEl = container.querySelector('[data-pt-time]');
    const winEl = container.querySelector('[data-pt-win]');
    const winBadgeEl = container.querySelector('[data-pt-win-badge]');
    const winTitleEl = container.querySelector('[data-pt-win-title]');
    const winMetaEl = container.querySelector('[data-pt-win-meta]');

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
    }

    function buildResultPayload() {
      const rewardCode = score >= 1500 ? 'PAKK20' : (score >= 850 ? 'PAKK15' : 'PAKK10');
      return {
        module: 'parcel-tetris',
        score: score,
        lines: lines,
        bestCombo: bestCombo,
        expressCleared: expressCleared,
        elapsedSec: Math.round(ROUND_SECONDS - Math.max(0, timeLeft)),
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

    function createNextPieceObj() {
      if (bag.length === 0) refillBag();
      const spec = PIECES[bag.shift()];
      pieceCounter += 1;
      const isExpress = pieceCounter % 4 === 0;
      const shape = spec.shape.map(function (r) { return r.slice(); });
      return {
        id: spec.id,
        shape: shape,
        x: Math.floor((COLS - shape[0].length) / 2),
        y: 0,
        isExpress: isExpress,
        style: isExpress ? EXPRESS_STYLE : spec
      };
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

    function getGhostY(piece) {
      if (!piece) return 0;
      let gy = piece.y;
      while (!collides(piece, piece.x, gy + 1)) {
        gy += 1;
      }
      return gy;
    }

    function addScore(delta, fxX, fxY, labelOverride) {
      if (!delta) return;
      score = Math.max(0, score + delta);
      if (!Core.prefersReducedMotion()) {
        floaters.push({
          x: fxX,
          y: fxY,
          text: labelOverride || ('+' + delta),
          color: labelOverride && labelOverride.indexOf('⚡') !== -1 ? '#fde047' : '#fffbeb',
          life: 0,
          maxLife: 0.78
        });
      }
      Core.emit(container, 'scorechange', { module: 'parcel-tetris', score: score, delta: delta }, opts.onScoreChange);
    }

    function spawnSparks(px, py, color, count) {
      if (Core.prefersReducedMotion()) return;
      for (let i = 0; i < count; i += 1) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * 110;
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
      if (reason === 'lines' || reason === 'force-win') {
        const bonus = Math.max(120, Math.round(timeLeft * 12));
        score += bonus;
      }
      spawnConfetti();
      updateHudDom();
      if (winEl) {
        const res = buildResultPayload();
        if (winBadgeEl) {
          winBadgeEl.textContent = reason === 'lines' ? '🏆 Kõik read puhastatud!' : (reason === 'topout' ? '📦 Ladu sai täis!' : '⏱ Voor lõppenud!');
        }
        if (winTitleEl) {
          winTitleEl.textContent = res.score >= 900 ? 'Meisterpakendaja!' : 'Tubli pakkimine!';
        }
        if (winMetaEl) {
          winMetaEl.innerHTML =
            'Skoor <strong>' + res.score + ' pt</strong> • <strong>' + res.lines + ' rida</strong> • ' +
            'parim kombo <strong>×' + Math.max(1, res.bestCombo) + '</strong> • kood <strong>' + Core.escapeHtml(res.rewardCode) + '</strong>';
        }
        winEl.hidden = false;
      }
      const payload = buildResultPayload();
      Core.emit(container, 'scorechange', { module: 'parcel-tetris', score: payload.score, delta: 0 }, opts.onScoreChange);
      Core.emit(container, 'complete', payload, opts.onComplete);
    }

    function spawnNextPiece() {
      current = nextPiece || createNextPieceObj();
      nextPiece = createNextPieceObj();
      drawNextPreview();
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

      // Maandumise vetruvus
      if (!Core.prefersReducedMotion()) {
        boardBounceVel = hardDroppedDist > 1 ? 72 : 34;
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
        combo += 1;
        if (combo > bestCombo) bestCombo = combo;
        if (hadExpressInRow) expressCleared += 1;
        for (let i = 0; i < fullRows.length; i += 1) {
          const ry = fullRows[i];
          flashRows.push({ y: ry, alpha: 1 });
          spawnSparks(boardX + (COLS * cellSize) * 0.5, boardY + (ry + 0.5) * cellSize, hadExpressInRow ? '#fde047' : '#f59e0b', 14);
        }
        // Eemalda täitunud read
        for (let i = 0; i < fullRows.length; i += 1) {
          grid.splice(fullRows[i], 1);
          grid.unshift(new Array(COLS).fill(null));
          // Kuna eemaldame alt üles, nihutame ülejäänud indeksid +1
          for (let k = i + 1; k < fullRows.length; k += 1) {
            fullRows[k] += 1;
          }
        }
        lines += fullRows.length;
        const mult = Math.min(4, Math.max(1, combo) + (fullRows.length > 1 ? fullRows.length - 1 : 0));
        const baseClear = fullRows.length === 1 ? 120 : (fullRows.length === 2 ? 280 : 480);
        const expressMult = hadExpressInRow ? 2 : 1;
        const clearPts = baseClear * mult * expressMult;
        const tag = (hadExpressInRow ? '⚡ EKSPRESS ' : '') + (mult > 1 ? ('KOMBO ×' + mult + ' ') : '') + '+' + clearPts;
        addScore(clearPts, boardX + COLS * cellSize * 0.5, boardY + fullRows[0] * cellSize, tag);
        if (lines >= TARGET_LINES) {
          updateHudDom();
          finishGame('lines');
          return;
        }
      } else {
        combo = 0;
      }

      updateHudDom();
      spawnNextPiece();
    }

    function movePiece(dx) {
      if (!current || finished) return false;
      if (!collides(current, current.x + dx, current.y)) {
        current.x += dx;
        return true;
      }
      return false;
    }

    function rotatePiece() {
      if (!current || finished) return false;
      const rotated = rotateMatrixCW(current.shape);
      const kicks = [0, -1, 1, -2, 2];
      for (let i = 0; i < kicks.length; i += 1) {
        if (!collides(current, current.x + kicks[i], current.y, rotated)) {
          current.shape = rotated;
          current.x += kicks[i];
          return true;
        }
      }
      return false;
    }

    function softDrop() {
      if (!current || finished) return;
      if (!collides(current, current.x, current.y + 1)) {
        current.y += 1;
        dropAccum = 0;
      } else {
        lockCurrentPiece(0);
      }
    }

    function hardDrop() {
      if (!current || finished) return;
      const gy = getGhostY(current);
      const dist = Math.max(0, gy - current.y);
      current.y = gy;
      dropAccum = 0;
      lockCurrentPiece(dist);
    }

    function drawParcelCell(targetCtx, x, y, size, style, isExpress, isGhost) {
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
        targetCtx.fillStyle = isExpress ? 'rgba(251, 191, 36, 0.14)' : 'rgba(255, 255, 255, 0.1)';
        targetCtx.fill();
        targetCtx.setLineDash([3, 3]);
        targetCtx.strokeStyle = isExpress ? 'rgba(253, 224, 71, 0.65)' : 'rgba(255, 255, 255, 0.42)';
        targetCtx.lineWidth = 1.4;
        targetCtx.stroke();
        targetCtx.restore();
        return;
      }

      // Karbi põhitoon + pehme gradient
      const grad = targetCtx.createLinearGradient(bx, by, bx, by + bh);
      grad.addColorStop(0, style.light);
      grad.addColorStop(0.22, style.fill);
      grad.addColorStop(1, style.dark);
      targetCtx.fillStyle = grad;
      targetCtx.fill();

      // Pakketeibi riba keskel
      const tapeH = Math.max(3, Math.round(bh * 0.22));
      targetCtx.fillStyle = style.tape;
      targetCtx.globalAlpha = isExpress ? 0.88 : 0.68;
      targetCtx.fillRect(bx + 1, by + Math.round((bh - tapeH) * 0.5), bw - 2, tapeH);
      targetCtx.globalAlpha = 1;

      // Mini triipkoodi / ekspressmärgi detail
      if (bw >= 16) {
        if (isExpress) {
          targetCtx.fillStyle = '#78350f';
          targetCtx.font = 'bold ' + Math.max(9, Math.round(bw * 0.44)) + 'px sans-serif';
          targetCtx.textAlign = 'center';
          targetCtx.textBaseline = 'middle';
          targetCtx.fillText('⚡', bx + bw * 0.5, by + bh * 0.52);
        } else {
          targetCtx.fillStyle = 'rgba(15, 23, 42, 0.45)';
          const barY = by + bh - Math.max(4, Math.round(bh * 0.24));
          targetCtx.fillRect(bx + 3, barY, Math.max(2, Math.round(bw * 0.1)), 2.5);
          targetCtx.fillRect(bx + 6, barY, Math.max(1.5, Math.round(bw * 0.06)), 2.5);
          targetCtx.fillRect(bx + 9, barY, Math.max(2, Math.round(bw * 0.12)), 2.5);
        }
      }

      // Nurgahelk ja ääris
      targetCtx.strokeStyle = isExpress ? '#fef08a' : 'rgba(255, 255, 255, 0.34)';
      targetCtx.lineWidth = isExpress ? 1.6 : 1;
      targetCtx.stroke();
      targetCtx.restore();
    }

    function drawNextPreview() {
      if (!nextCtx || !nextPiece) return;
      const w = nextCanvas.width;
      const h = nextCanvas.height;
      nextCtx.clearRect(0, 0, w, h);
      const sh = nextPiece.shape;
      const pw = sh[0].length;
      const ph = sh.length;
      const sz = Math.min(Math.floor((w - 8) / pw), Math.floor((h - 6) / ph), 15);
      const ox = Math.floor((w - pw * sz) * 0.5);
      const oy = Math.floor((h - ph * sz) * 0.5);
      for (let r = 0; r < ph; r += 1) {
        for (let c = 0; c < pw; c += 1) {
          if (sh[r][c]) {
            drawParcelCell(nextCtx, ox + c * sz, oy + r * sz, sz, nextPiece.style, nextPiece.isExpress, false);
          }
        }
      }
    }

    function updateHudDom() {
      if (linesEl) linesEl.textContent = lines + '/' + TARGET_LINES;
      if (timeEl) timeEl.textContent = Math.max(0, Math.ceil(timeLeft)) + 's';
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

      // Maandumise vetruvusvedru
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

      // Pakilao taustaruudustik
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      if (ctx.roundRect) {
        ctx.beginPath();
        ctx.roundRect(bx - 4, by - 4, bw + 8, bh + 8, 8);
        ctx.fill();
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.42)';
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

      // Lukustatud pakid
      for (let r = 0; r < ROWS; r += 1) {
        for (let c = 0; c < COLS; c += 1) {
          const cell = grid[r][c];
          if (cell) {
            drawParcelCell(ctx, bx + c * cellSize, by + r * cellSize, cellSize, cell.style, cell.isExpress, false);
          }
        }
      }

      // Ghost piece + aktiivne pakk
      if (current && !finished) {
        const gy = getGhostY(current);
        for (let r = 0; r < current.shape.length; r += 1) {
          for (let c = 0; c < current.shape[r].length; c += 1) {
            if (!current.shape[r][c]) continue;
            if (gy + r >= 0) {
              drawParcelCell(ctx, bx + (current.x + c) * cellSize, by + (gy + r) * cellSize, cellSize, current.style, current.isExpress, true);
            }
          }
        }
        for (let r = 0; r < current.shape.length; r += 1) {
          for (let c = 0; c < current.shape[r].length; c += 1) {
            if (!current.shape[r][c]) continue;
            if (current.y + r >= 0) {
              drawParcelCell(ctx, bx + (current.x + c) * cellSize, by + (current.y + r) * cellSize, cellSize, current.style, current.isExpress, false);
            }
          }
        }
      }

      // Rea puhastamise sähvatus
      for (let i = flashRows.length - 1; i >= 0; i -= 1) {
        const fr = flashRows[i];
        fr.alpha -= dt * 3.8;
        if (fr.alpha <= 0) {
          flashRows.splice(i, 1);
          continue;
        }
        ctx.fillStyle = 'rgba(254, 240, 138, ' + (fr.alpha * 0.85).toFixed(2) + ')';
        ctx.fillRect(bx, by + fr.y * cellSize, bw, cellSize);
      }

      // Sädemed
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

      // Õhku lendavad +pt / kombosildid
      for (let i = floaters.length - 1; i >= 0; i -= 1) {
        const fl = floaters[i];
        fl.life += dt;
        if (fl.life >= fl.maxLife) { floaters.splice(i, 1); continue; }
        const p = fl.life / fl.maxLife;
        ctx.globalAlpha = p < 0.2 ? p / 0.2 : (1 - (p - 0.2) / 0.8);
        ctx.font = '900 13px Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#0f172a';
        ctx.fillText(fl.text, fl.x + 1, fl.y - p * 36 + 1);
        ctx.fillStyle = fl.color;
        ctx.fillText(fl.text, fl.x, fl.y - p * 36);
      }
      ctx.globalAlpha = 1;

      // Võidukonfett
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

      if (!finished) {
        const prevSec = Math.ceil(timeLeft);
        timeLeft = Math.max(0, timeLeft - dt);
        if (Math.ceil(timeLeft) !== prevSec) updateHudDom();
        if (timeLeft <= 0) {
          finishGame('timeout');
        } else {
          const dropInterval = Math.max(0.24, 0.62 - lines * 0.04);
          dropAccum += dt;
          if (dropAccum >= dropInterval) {
            dropAccum -= dropInterval;
            softDrop();
          }
        }
      }

      // Keriv skoorinumber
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
      lines = Math.max(lines, TARGET_LINES);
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
      score = 0;
      displayedScore = 0;
      lines = 0;
      combo = 0;
      bestCombo = 0;
      expressCleared = 0;
      timeLeft = ROUND_SECONDS;
      dropAccum = 0;
      finished = false;
      endReason = '';
      boardBounceY = 0;
      boardBounceVel = 0;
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

    // --- Klaviatuur + nupud + canvas swipe/tap ---
    function onKeyDown(ev) {
      if (destroyed || finished || isPanelExiting()) return;
      const tag = ev.target && ev.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (ev.key === 'ArrowLeft' || ev.key === 'a' || ev.key === 'A') {
        ev.preventDefault();
        movePiece(-1);
      } else if (ev.key === 'ArrowRight' || ev.key === 'd' || ev.key === 'D') {
        ev.preventDefault();
        movePiece(1);
      } else if (ev.key === 'ArrowUp' || ev.key === 'w' || ev.key === 'W') {
        ev.preventDefault();
        rotatePiece();
      } else if (ev.key === 'ArrowDown' || ev.key === 's' || ev.key === 'S') {
        ev.preventDefault();
        softDrop();
      } else if (ev.key === ' ') {
        ev.preventDefault();
        hardDrop();
      }
    }

    function onCanvasPointerDown(ev) {
      if (destroyed || finished) return;
      swipeState = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, lastStepX: ev.clientX, moved: false };
    }

    function onCanvasPointerMove(ev) {
      if (!swipeState || ev.pointerId !== swipeState.id || finished) return;
      const dxStep = ev.clientX - swipeState.lastStepX;
      const stepPx = Math.max(18, cellSize * 0.85);
      if (Math.abs(dxStep) >= stepPx) {
        movePiece(dxStep > 0 ? 1 : -1);
        swipeState.lastStepX = ev.clientX;
        swipeState.moved = true;
      }
    }

    function onCanvasPointerUp(ev) {
      if (!swipeState || ev.pointerId !== swipeState.id) return;
      const dy = ev.clientY - swipeState.y;
      const dx = ev.clientX - swipeState.x;
      const moved = swipeState.moved;
      swipeState = null;
      if (!moved && dy > 34 && Math.abs(dy) > Math.abs(dx)) {
        hardDrop();
      } else if (!moved && Math.hypot(dx, dy) < 12) {
        rotatePiece();
      }
    }

    function onRootClick(ev) {
      if (destroyed) return;
      const actBtn = ev.target.closest('[data-pt-act]');
      if (actBtn) {
        const act = actBtn.getAttribute('data-pt-act');
        if (act === 'left') movePiece(-1);
        else if (act === 'right') movePiece(1);
        else if (act === 'rotate') rotatePiece();
        else if (act === 'drop') hardDrop();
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

    rootEl.addEventListener('click', onRootClick);
    canvas.addEventListener('pointerdown', onCanvasPointerDown);
    window.addEventListener('pointermove', onCanvasPointerMove);
    window.addEventListener('pointerup', onCanvasPointerUp);
    window.addEventListener('pointercancel', onCanvasPointerUp);
    window.addEventListener('keydown', onKeyDown);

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
        if (resizeObs) {
          try { resizeObs.disconnect(); } catch (_) {}
          resizeObs = null;
        }
        if (panelExitObs) {
          try { panelExitObs.disconnect(); } catch (_) {}
          panelExitObs = null;
        }
        rootEl.removeEventListener('click', onRootClick);
        canvas.removeEventListener('pointerdown', onCanvasPointerDown);
        window.removeEventListener('pointermove', onCanvasPointerMove);
        window.removeEventListener('pointerup', onCanvasPointerUp);
        window.removeEventListener('pointercancel', onCanvasPointerUp);
        window.removeEventListener('keydown', onKeyDown);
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
