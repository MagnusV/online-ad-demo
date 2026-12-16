/**
 * AdModules.BlockGame: mäng "Täida ruudustik" (8x8 laud, 3 kujundit korraga).
 * Kasutab AdModules.Core ja AdModules.BlockEngine.
 * Liides: mount(container, options) -> { reset, destroy, forceWin, getState, place }.
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core;
  const Engine = AdModules.BlockEngine;
  const esc = Core.escapeHtml;

  const SIZE = Engine.SIZE;
  const STORAGE_KEY = 'ad_mod_block_game_v1';
  const TOUCH_OFFSET_Y = 70;
  const RETURN_MS = 180;
  const CLEAR_FLASH_MS = 220;
  const DEFAULT_GOALS = [
    { score: 250, pct: 10 },
    { score: 500, pct: 15 },
    { score: 850, pct: 20 }
  ];

  function sound(kind, streak) {
    if (Core && Core.Sound) Core.Sound.play(kind, streak);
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
    if (!Array.isArray(a.board) || a.board.length !== SIZE) return null;
    const board = [];
    for (let r = 0; r < SIZE; r += 1) {
      if (!Array.isArray(a.board[r]) || a.board[r].length !== SIZE) return null;
      const row = [];
      for (let c = 0; c < SIZE; c += 1) {
        const v = Math.floor(Number(a.board[r][c]) || 0);
        row.push(v >= 0 && v <= 7 ? v : 0);
      }
      board.push(row);
    }
    if (!Array.isArray(a.trayIds) || a.trayIds.length !== 3) return null;
    const tray = [];
    let anyPiece = false;
    for (let i = 0; i < 3; i += 1) {
      if (a.trayIds[i] == null) {
        tray.push(null);
      } else {
        const p = Engine.pieceById(String(a.trayIds[i]));
        if (!p) return null;
        tray.push(p);
        anyPiece = true;
      }
    }
    if (!anyPiece || !Engine.fitsAny(board, tray)) return null;
    const state = {
      seed: Number(a.seed) >>> 0 || 1,
      rng: Number(a.rng) >>> 0 || 1,
      size: SIZE,
      board: board,
      tray: tray,
      score: Math.max(0, Math.floor(Number(a.score) || 0)),
      lines: Math.max(0, Math.floor(Number(a.lines) || 0)),
      combo: Math.max(0, Math.floor(Number(a.combo) || 0)),
      bestCombo: Math.max(0, Math.floor(Number(a.bestCombo) || 0)),
      moves: Math.max(0, Math.floor(Number(a.moves) || 0)),
      over: false
    };
    return {
      state: state,
      elapsedSec: Math.max(0, Math.floor(Number(a.elapsedSec) || 0))
    };
  }

  function buildPieceGridHtml(piece) {
    if (!piece) return '';
    const map = Object.create(null);
    for (let i = 0; i < piece.cells.length; i += 1) {
      map[piece.cells[i][0] + ',' + piece.cells[i][1]] = true;
    }
    let html = '<div class="bg-piece__grid" style="grid-template-columns:repeat(' + piece.cols + ',var(--bg-pcell));grid-template-rows:repeat(' + piece.rows + ',var(--bg-pcell))">';
    for (let r = 0; r < piece.rows; r += 1) {
      for (let c = 0; c < piece.cols; c += 1) {
        if (map[r + ',' + c]) {
          html += '<span class="bg-block" data-kind="' + piece.kind + '"></span>';
        } else {
          html += '<span class="bg-block bg-block--gap" aria-hidden="true"></span>';
        }
      }
    }
    html += '</div>';
    return html;
  }

  function mount(target, options) {
    const host = Core.resolveContainer(target);
    if (!host) return null;

    const opts = options || {};
    const calm = Core.prefersReducedMotion();
    const title = opts.title || 'Täida ruudustik';
    const brand = opts.brand ? String(opts.brand) : '';
    const prefix = opts.codePrefix || 'RUUT';
    const goals = normalizeGoals(opts.goals);
    const storageKey = opts.storageKey || STORAGE_KEY;
    const hasExplicitSeed = opts.seed != null && opts.seed !== '';

    let dead = false;
    let bestScore = 0;
    let game = null;
    let savedElapsed = 0;
    let startedAt = Date.now();
    let flashTimer = 0;
    let flashKeys = null;
    let returnTimer = 0;

    // Klaviatuuri olek
    let kbSlot = -1;
    let kbRow = 0;
    let kbCol = 0;

    // Lohistamise olek
    let drag = null;

    // Loe rekord ja vajadusel pooleli mäng
    const stored = readStorage(storageKey);
    if (stored) {
      bestScore = Math.max(0, Math.floor(Number(stored.bestScore) || 0));
    }
    if (!hasExplicitSeed && stored) {
      const restored = restoreActive(stored);
      if (restored && restored.state.moves > 0) {
        game = restored.state;
        savedElapsed = restored.elapsedSec;
      }
    }
    if (!game) {
      game = Engine.createGame(hasExplicitSeed ? opts.seed : undefined);
    }

    // Ehita DOM
    let boardHtml = '';
    for (let r = 0; r < SIZE; r += 1) {
      for (let c = 0; c < SIZE; c += 1) {
        boardHtml += '<div class="bg-cell" role="gridcell" data-r="' + r + '" data-c="' + c + '" data-state="empty"></div>';
      }
    }

    host.innerHTML =
      '<div class="bg-root' + (calm ? ' is-calm' : '') + '">' +
        '<header class="bg-head">' +
          '<div class="bg-head__left">' +
            '<h3 class="bg-title">' + esc(title) + '</h3>' +
            (brand ? '<span class="bg-brand">' + esc(brand) + '</span>' : '') +
          '</div>' +
          '<div class="bg-score" aria-live="polite">' +
            '<span class="bg-score__item">Punktid <strong data-bg-score>0</strong></span>' +
            '<span class="bg-score__item">Rekord <strong data-bg-best>0</strong></span>' +
          '</div>' +
        '</header>' +
        '<div class="bg-bar" data-bg-bar>' +
          '<div class="bg-bar__track"><div class="bg-bar__fill" data-bg-fill style="width:0%"></div></div>' +
          '<span class="bg-bar__label" data-bg-bar-label></span>' +
        '</div>' +
        '<div class="bg-board" data-bg-board role="grid" aria-label="8 korda 8 ruudustik">' + boardHtml + '</div>' +
        '<div class="bg-tray" data-bg-tray role="group" aria-label="Valitavad kujundid">' +
          '<div class="bg-piece" data-bg-slot="0" tabindex="0" role="button" aria-label="Kujund 1"></div>' +
          '<div class="bg-piece" data-bg-slot="1" tabindex="0" role="button" aria-label="Kujund 2"></div>' +
          '<div class="bg-piece" data-bg-slot="2" tabindex="0" role="button" aria-label="Kujund 3"></div>' +
        '</div>' +
        '<div class="bg-over" data-bg-over hidden></div>' +
      '</div>';

    const root = host.firstElementChild;
    const q = function (name) { return root.querySelector('[data-bg-' + name + ']'); };
    const boardEl = q('board');
    const trayEl = q('tray');
    const overEl = q('over');
    const scoreEl = q('score');
    const bestEl = q('best');
    const fillEl = q('fill');
    const barLabelEl = q('bar-label');

    const cells = [];
    for (let r = 0; r < SIZE; r += 1) {
      cells[r] = [];
      for (let c = 0; c < SIZE; c += 1) {
        cells[r][c] = boardEl.querySelector('.bg-cell[data-r="' + r + '"][data-c="' + c + '"]');
      }
    }
    const slotEls = [
      trayEl.querySelector('[data-bg-slot="0"]'),
      trayEl.querySelector('[data-bg-slot="1"]'),
      trayEl.querySelector('[data-bg-slot="2"]')
    ];

    function getElapsedSec() {
      if (game.over) return savedElapsed;
      return savedElapsed + Math.max(0, Math.round((Date.now() - startedAt) / 1000));
    }

    function getState() {
      const pct = calcRewardPct(game.score, goals);
      return {
        module: 'block-game',
        score: game.score,
        lines: game.lines,
        bestCombo: game.bestCombo,
        moves: game.moves,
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
          board: game.board,
          trayIds: game.tray.map(function (p) { return p ? p.id : null; }),
          score: game.score,
          lines: game.lines,
          combo: game.combo,
          bestCombo: game.bestCombo,
          moves: game.moves,
          elapsedSec: getElapsedSec()
        }
      };
      writeStorage(storageKey, payload);
    }

    function paintHeaderAndBar() {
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

      if (nextGoal) {
        barLabelEl.textContent = 'Eesmärk ' + nextGoal.score + ' pt (-' + nextGoal.pct + '%)';
      } else {
        const top = goals[goals.length - 1];
        barLabelEl.textContent = 'Kõrgeim tase käes (-' + top.pct + '%)';
      }
    }

    function paintTray() {
      for (let i = 0; i < 3; i += 1) {
        const el = slotEls[i];
        const p = game.tray[i];
        const isDraggingThis = drag && drag.slot === i;
        const isSelected = kbSlot === i && !drag;
        el.classList.toggle('is-empty', !p);
        el.classList.toggle('is-dragging', Boolean(isDraggingThis));
        el.classList.toggle('is-selected', Boolean(isSelected));
        if (p) {
          const fits = Engine.fitsAny(game.board, p);
          el.classList.toggle('is-unfit', !fits);
          el.setAttribute('aria-disabled', fits ? 'false' : 'true');
          el.setAttribute('aria-label', 'Kujund ' + (i + 1) + ', ' + p.size + ' ruutu');
          el.innerHTML = buildPieceGridHtml(p);
        } else {
          el.classList.remove('is-unfit');
          el.setAttribute('aria-disabled', 'true');
          el.setAttribute('aria-label', 'Tühi pesa ' + (i + 1));
          el.innerHTML = '';
        }
      }
    }

    function paintBoard(previewPiece, previewRow, previewCol) {
      const ghostMap = Object.create(null);
      const clearingMap = Object.create(null);

      if (previewPiece && Engine.canPlace(game.board, previewPiece, previewRow, previewCol)) {
        for (let i = 0; i < previewPiece.cells.length; i += 1) {
          const r = previewRow + previewPiece.cells[i][0];
          const c = previewCol + previewPiece.cells[i][1];
          ghostMap[r * SIZE + c] = previewPiece.kind;
        }
        const cl = Engine.lineClears(game.board, previewPiece, previewRow, previewCol);
        for (let i = 0; i < cl.cells.length; i += 1) {
          clearingMap[cl.cells[i][0] * SIZE + cl.cells[i][1]] = true;
        }
      }

      for (let r = 0; r < SIZE; r += 1) {
        for (let c = 0; c < SIZE; c += 1) {
          const cell = cells[r][c];
          const k = r * SIZE + c;
          const v = game.board[r][c];
          if (clearingMap[k]) {
            cell.setAttribute('data-state', 'clearing');
            cell.setAttribute('data-kind', String(v || ghostMap[k] || 1));
          } else if (ghostMap[k]) {
            cell.setAttribute('data-state', 'ghost');
            cell.setAttribute('data-kind', String(ghostMap[k]));
          } else if (v > 0) {
            cell.setAttribute('data-state', 'filled');
            cell.setAttribute('data-kind', String(v));
          } else if (flashKeys && flashKeys.has(k)) {
            cell.setAttribute('data-state', 'clearing');
            cell.removeAttribute('data-kind');
          } else {
            cell.setAttribute('data-state', 'empty');
            cell.removeAttribute('data-kind');
          }
        }
      }
    }

    function paintAll() {
      paintHeaderAndBar();
      paintTray();
      if (kbSlot >= 0 && game.tray[kbSlot]) {
        paintBoard(game.tray[kbSlot], kbRow, kbCol);
      } else {
        paintBoard(null, -1, -1);
      }
    }

    function renderOverCard() {
      const r = getState();
      const codeHtml = r.rewardCode
        ? '<p class="bg-card__code">Sooduskood: <strong>' + esc(r.rewardCode) + '</strong></p>'
        : '<p class="bg-card__code">Seekord koodi ei tulnud</p>';

      overEl.hidden = false;
      overEl.innerHTML =
        '<div class="bg-card" role="dialog" aria-label="Mäng läbi">' +
          '<h4>Mäng läbi</h4>' +
          '<p class="bg-card__stat">Punktid: <strong>' + r.score + '</strong></p>' +
          '<p class="bg-card__stat">Rekord: <strong>' + bestScore + '</strong></p>' +
          '<p class="bg-card__meta">' + r.lines + ' rida, ' + r.moves + ' käiku</p>' +
          codeHtml +
          '<div class="bg-card__actions">' +
            '<button type="button" data-bg-again>Veel üks kord</button>' +
            '<button type="button" data-bg-leaderboard>Edetabel</button>' +
          '</div>' +
        '</div>';
    }

    function finishGame() {
      savedElapsed = getElapsedSec();
      kbSlot = -1;
      persist();
      paintAll();
      renderOverCard();
      sound(calcRewardPct(game.score, goals) > 0 ? 'win' : 'miss');
      Core.emit(host, 'complete', getState(), opts.onComplete);
    }

    function commitPlace(slotIndex, row, col) {
      if (dead || game.over) return { ok: false };
      const res = Engine.place(game, slotIndex, row, col);
      if (!res.ok) return res;

      kbSlot = -1;
      if (flashTimer) {
        clearTimeout(flashTimer);
        flashTimer = 0;
        flashKeys = null;
      }

      if (res.cleared.count > 0 && !calm) {
        flashKeys = new Set();
        for (let i = 0; i < res.cleared.cells.length; i += 1) {
          const rc = res.cleared.cells[i];
          flashKeys.add(rc[0] * SIZE + rc[1]);
        }
        flashTimer = setTimeout(function () {
          flashTimer = 0;
          flashKeys = null;
          if (!dead) paintBoard(kbSlot >= 0 ? game.tray[kbSlot] : null, kbRow, kbCol);
        }, CLEAR_FLASH_MS);
        sound('match', res.combo);
      } else {
        sound('flip');
      }

      persist();
      Core.emit(host, 'scorechange', {
        module: 'block-game',
        score: game.score,
        delta: res.gained
      }, opts.onScoreChange);

      if (game.over) {
        finishGame();
      } else {
        paintAll();
      }
      return res;
    }

    function cleanupDragEl() {
      if (returnTimer) {
        clearTimeout(returnTimer);
        returnTimer = 0;
      }
      if (drag && drag.el && drag.el.parentNode) {
        drag.el.parentNode.removeChild(drag.el);
      }
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      drag = null;
    }

    function getBoardMetrics() {
      const rect = boardEl.getBoundingClientRect();
      const firstRect = cells[0][0].getBoundingClientRect();
      const lastRect = cells[SIZE - 1][SIZE - 1].getBoundingClientRect();
      const stepX = (lastRect.left - firstRect.left) / (SIZE - 1);
      const stepY = (lastRect.top - firstRect.top) / (SIZE - 1);
      return {
        originX: firstRect.left,
        originY: firstRect.top,
        cellW: firstRect.width,
        cellH: firstRect.height,
        stepX: stepX || (rect.width / SIZE),
        stepY: stepY || (rect.height / SIZE)
      };
    }

    function updateDragPosition(clientX, clientY) {
      if (!drag) return;
      const offsetY = drag.isTouch ? TOUCH_OFFSET_Y : 0;
      const cx = clientX;
      const cy = clientY - offsetY;
      const left = cx - drag.width / 2;
      const top = cy - drag.height / 2;
      drag.el.style.transform = 'translate3d(' + left + 'px,' + top + 'px,0)';

      const m = drag.metrics;
      const row = Math.round((top - m.originY) / m.stepY);
      const col = Math.round((left - m.originX) / m.stepX);

      if (Engine.canPlace(game.board, drag.piece, row, col)) {
        drag.targetRow = row;
        drag.targetCol = col;
        paintBoard(drag.piece, row, col);
      } else {
        drag.targetRow = -1;
        drag.targetCol = -1;
        paintBoard(null, -1, -1);
      }
    }

    function animateReturnAndClear() {
      if (!drag) return;
      const d = drag;
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      paintBoard(null, -1, -1);

      if (calm) {
        cleanupDragEl();
        paintTray();
        return;
      }

      const slotRect = slotEls[d.slot].getBoundingClientRect();
      const targetLeft = slotRect.left + (slotRect.width - d.width) / 2;
      const targetTop = slotRect.top + (slotRect.height - d.height) / 2;
      d.el.classList.add('is-returning');
      d.el.style.transform = 'translate3d(' + targetLeft + 'px,' + targetTop + 'px,0) scale(0.65)';
      d.el.style.opacity = '0.35';

      returnTimer = setTimeout(function () {
        returnTimer = 0;
        if (d.el && d.el.parentNode) d.el.parentNode.removeChild(d.el);
        if (drag === d) drag = null;
        if (!dead) paintTray();
      }, RETURN_MS);
    }

    function onPointerDown(ev) {
      if (dead || game.over) return;
      if (ev.button !== 0 && ev.pointerType === 'mouse') return;
      const slotEl = ev.target.closest('[data-bg-slot]');
      if (!slotEl) return;
      const slot = Number(slotEl.getAttribute('data-bg-slot'));
      const piece = game.tray[slot];
      if (!piece) return;

      ev.preventDefault();
      if (drag) cleanupDragEl();
      kbSlot = -1;

      const m = getBoardMetrics();
      const gap = Math.max(0, m.stepX - m.cellW);
      const dragEl = document.createElement('div');
      dragEl.className = 'bg-drag';
      dragEl.style.setProperty('--bg-pcell', m.cellW + 'px');
      dragEl.style.setProperty('--bg-pgap', gap + 'px');
      dragEl.innerHTML = buildPieceGridHtml(piece);
      document.body.appendChild(dragEl);

      const width = piece.cols * m.cellW + Math.max(0, piece.cols - 1) * gap;
      const height = piece.rows * m.cellH + Math.max(0, piece.rows - 1) * gap;

      drag = {
        pointerId: ev.pointerId,
        slot: slot,
        piece: piece,
        el: dragEl,
        isTouch: ev.pointerType !== 'mouse',
        width: width,
        height: height,
        metrics: m,
        targetRow: -1,
        targetCol: -1
      };

      paintTray();
      updateDragPosition(ev.clientX, ev.clientY);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerCancel);
    }

    function onPointerMove(ev) {
      if (!drag || ev.pointerId !== drag.pointerId) return;
      ev.preventDefault();
      updateDragPosition(ev.clientX, ev.clientY);
    }

    function onPointerUp(ev) {
      if (!drag || ev.pointerId !== drag.pointerId) return;
      const slot = drag.slot;
      const tr = drag.targetRow;
      const tc = drag.targetCol;
      if (tr >= 0 && tc >= 0) {
        cleanupDragEl();
        commitPlace(slot, tr, tc);
      } else {
        sound('miss');
        animateReturnAndClear();
      }
    }

    function onPointerCancel(ev) {
      if (!drag || ev.pointerId !== drag.pointerId) return;
      animateReturnAndClear();
    }

    function findFirstValidPos(piece) {
      for (let r = 0; r <= SIZE - piece.rows; r += 1) {
        for (let c = 0; c <= SIZE - piece.cols; c += 1) {
          if (Engine.canPlace(game.board, piece, r, c)) {
            return { r: r, c: c };
          }
        }
      }
      return { r: 0, c: 0 };
    }

    function selectSlotByKeyboard(slot) {
      const piece = game.tray[slot];
      if (!piece) return;
      kbSlot = slot;
      const pos = findFirstValidPos(piece);
      kbRow = pos.r;
      kbCol = pos.c;
      paintAll();
    }

    function onKeyDown(ev) {
      if (dead || game.over) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const tag = ev.target && ev.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (ev.target && ev.target.isContentEditable)) return;

      if (ev.key === '1' || ev.key === '2' || ev.key === '3') {
        ev.preventDefault();
        selectSlotByKeyboard(Number(ev.key) - 1);
        return;
      }

      if (ev.key === 'Escape') {
        if (kbSlot >= 0) {
          ev.preventDefault();
          kbSlot = -1;
          paintAll();
        }
        return;
      }

      if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown' || ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
        ev.preventDefault();
        if (kbSlot < 0 || !game.tray[kbSlot]) {
          for (let i = 0; i < 3; i += 1) {
            if (game.tray[i]) {
              selectSlotByKeyboard(i);
              return;
            }
          }
          return;
        }
        const p = game.tray[kbSlot];
        if (ev.key === 'ArrowUp') kbRow = Math.max(0, kbRow - 1);
        else if (ev.key === 'ArrowDown') kbRow = Math.min(SIZE - p.rows, kbRow + 1);
        else if (ev.key === 'ArrowLeft') kbCol = Math.max(0, kbCol - 1);
        else if (ev.key === 'ArrowRight') kbCol = Math.min(SIZE - p.cols, kbCol + 1);
        paintBoard(p, kbRow, kbCol);
        return;
      }

      if (ev.key === 'Enter' || ev.key === ' ') {
        if (kbSlot >= 0 && game.tray[kbSlot]) {
          ev.preventDefault();
          const res = commitPlace(kbSlot, kbRow, kbCol);
          if (!res.ok) sound('miss');
        }
      }
    }

    function onClick(ev) {
      if (dead) return;
      if (ev.target.closest('[data-bg-again]')) {
        reset();
        return;
      }
      if (ev.target.closest('[data-bg-leaderboard]')) {
        const r = getState();
        Core.emit(host, 'submit', r, opts.onSubmit);
        if (typeof opts.onContinue === 'function') opts.onContinue(r);
      }
    }

    function reset(newSeed) {
      if (dead) return;
      cleanupDragEl();
      if (flashTimer) {
        clearTimeout(flashTimer);
        flashTimer = 0;
        flashKeys = null;
      }
      kbSlot = -1;
      savedElapsed = 0;
      startedAt = Date.now();
      game = Engine.createGame(newSeed != null ? newSeed : undefined);
      overEl.hidden = true;
      overEl.innerHTML = '';
      persist();
      paintAll();
    }

    function forceWin() {
      if (dead || game.over) return;
      cleanupDragEl();
      const targetScore = goals[goals.length - 1].score;
      const delta = Math.max(0, targetScore - game.score);
      if (delta > 0) {
        game.score = targetScore;
        Core.emit(host, 'scorechange', {
          module: 'block-game',
          score: game.score,
          delta: delta
        }, opts.onScoreChange);
      }
      game.over = true;
      finishGame();
    }

    function destroy() {
      if (dead) return;
      dead = true;
      cleanupDragEl();
      if (flashTimer) {
        clearTimeout(flashTimer);
        flashTimer = 0;
        flashKeys = null;
      }
      trayEl.removeEventListener('pointerdown', onPointerDown);
      root.removeEventListener('click', onClick);
      window.removeEventListener('keydown', onKeyDown);
      host.innerHTML = '';
      Core.emit(host, 'close', { module: 'block-game' }, opts.onClose);
    }

    trayEl.addEventListener('pointerdown', onPointerDown);
    root.addEventListener('click', onClick);
    window.addEventListener('keydown', onKeyDown);

    paintAll();
    if (game.over) {
      renderOverCard();
    }

    return {
      reset: reset,
      destroy: destroy,
      forceWin: forceWin,
      getState: getState,
      place: commitPlace
    };
  }

  AdModules.BlockGame = Object.freeze({ mount: mount });
})(window);
