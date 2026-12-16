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
  const DEFAULT_GOALS = [
    { score: 250, pct: 10 },
    { score: 500, pct: 15 },
    { score: 850, pct: 20 }
  ];

  function sound(kind, streak) {
    if (Core && Core.Sound) Core.Sound.play(kind, streak);
  }

  function soundIcon() {
    const on = !Core.Sound || Core.Sound.isEnabled();
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z' + (on ? 'M15.500 9a4.200 4.200 0 0 1 0 6M18.200 6.500a7.800 7.800 0 0 1 0 11' : 'M16 9.500l5 5M21 9.500l-5 5') + '"/></svg>';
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
          html += '<span class="bg-block" data-kind="' + piece.kind + '" data-v="' + ((r * 2 + c) % 3) + '"></span>';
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
    const Challenge = AdModules.Challenge || null;
    const ctrl = Challenge ? Challenge.connect({
      host: host,
      module: 'block-game',
      game: 'block',
      opts: opts
    }) : null;

    let dead = false;
    let bestScore = 0;
    let game = null;
    let savedElapsed = 0;
    let startedAt = Date.now();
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
    if (!hasExplicitSeed && !(ctrl && ctrl.isActive) && stored) {
      const restored = restoreActive(stored);
      if (restored && restored.state.moves > 0) {
        game = restored.state;
        savedElapsed = restored.elapsedSec;
      }
    }
    if (!game) {
      game = Engine.createGame(ctrl ? ctrl.initialSeed(hasExplicitSeed, opts.seed) : (hasExplicitSeed ? opts.seed : undefined));
    }

    // Ehita DOM
    let boardHtml = '';
    for (let r = 0; r < SIZE; r += 1) {
      for (let c = 0; c < SIZE; c += 1) {
        boardHtml += '<div class="bg-cell" role="gridcell" data-r="' + r + '" data-c="' + c + '" data-v="' + ((r * 2 + c) % 3) + '" data-state="empty"></div>';
      }
    }

    host.innerHTML =
      '<div class="bg-root' + (calm ? ' is-calm' : '') + '">' +
        '<header class="bg-head">' +
          '<h3 class="bg-title">' + esc(title) + '</h3>' +
          '<button type="button" class="bg-sound" data-bg-sound aria-label="Heli" title="Heli">' + soundIcon() + '</button>' +
          '<div class="bg-score">' +
            '<span class="bg-score__item bg-score__item--now" aria-live="polite"><strong data-bg-score>0</strong> punkti</span>' +
            '<span class="bg-score__item">Rekord <strong data-bg-best>0</strong></span>' +
          '</div>' +
          '<p class="ch-status" data-challenge-status hidden></p>' +
          '<div class="bg-bar" data-bg-bar>' +
            '<div class="bg-bar__track"><div class="bg-bar__fill" data-bg-fill style="width:0%"></div>' + goals.map(function (g, n) {
              return n < goals.length - 1 ? '<i style="left:' + (g.score / goals[goals.length - 1].score * 100) + '%"></i>' : '';
            }).join('') + '</div>' +
            '<span class="bg-bar__label" data-bg-bar-label></span>' +
          '</div>' +
          '<button type="button" class="bg-claim" data-bg-claim hidden></button>' +
        '</header>' +
        '<div class="bg-board" data-bg-board role="grid" aria-label="8 korda 8 ruudustik">' + boardHtml + '<div class="bg-fx" data-bg-fx aria-hidden="true"></div></div>' +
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
    const claimEl = q('claim');
    const fxEl = q('fx');
    const challengeStatusEl = root.querySelector('[data-challenge-status]');

    // Taustasein algab täpselt laua servast, nii et vuugid jooksevad kokku
    function alignWall() {
      root.style.setProperty('--bg-wx', boardEl.offsetLeft + 'px');
      root.style.setProperty('--bg-wy', boardEl.offsetTop + 'px');
    }
    const wallObserver = window.ResizeObserver ? new ResizeObserver(alignWall) : null;
    if (wallObserver) { wallObserver.observe(root); wallObserver.observe(boardEl); }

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
        seed: game.seed,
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
      if (ctrl && ctrl.isActive) return;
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

      barLabelEl.textContent = nextGoal
        ? (nextGoal.score - game.score) + ' punkti veel, siis\u00a0−' + nextGoal.pct + '%'
        : 'Suurim soodustus on käes';

      const pct = calcRewardPct(game.score, goals);
      claimEl.hidden = !pct || game.over;
      claimEl.textContent = 'Võta kood −' + pct + '%';
      if (ctrl) {
        ctrl.updateStatusEl(challengeStatusEl, game.score, game.moves > 0 || game.score > 0);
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

    // Valmis read: plaadid tulevad seinast lahti, alustades viimati pandud kujundist
    function dropTiles(res, before) {
      let html = '';
      const cr = res.row + (res.piece.rows - 1) / 2;
      const cc = res.col + (res.piece.cols - 1) / 2;
      res.cleared.cells.forEach(function (rc, n) {
        const d = Math.hypot(rc[0] - cr, rc[1] - cc);
        html += '<span class="bg-block" data-kind="' + (before[rc[0]][rc[1]] || res.piece.kind) + '" data-v="' + ((rc[0] * 2 + rc[1]) % 3) + '" style="left:' + (rc[1] * 12.5) + '%;top:' + (rc[0] * 12.5) + '%;--d:' + Math.round(d * 38) + 'ms;--x:' + ((rc[1] - cc) * 7).toFixed(0) + 'px;--r:' + ((n * 47) % 70 - 35) + 'deg"></span>';
      });
      const note = res.combo > 1 ? res.combo + ' korda järjest' : (res.cleared.count > 1 ? res.cleared.count + ' rida korraga' : '');
      html += '<b class="bg-gain" style="left:' + Math.max(18, Math.min(82, (cc + .5) * 12.5)) + '%;top:' + Math.max(14, Math.min(86, (cr + .5) * 12.5)) + '%">+' + res.gained + (note ? '<small>' + note + '</small>' : '') + '</b>';
      fxEl.innerHTML = html;
    }

    function renderOverCard(paused) {
      const r = getState();
      const defaultHeading = r.rewardCode ? 'Kena töö!' : 'Rohkem ei mahu';
      const heading = paused ? 'Kood on käes' : (ctrl ? ctrl.cardHeading(r.score, defaultHeading) : defaultHeading);
      overEl.hidden = false;
      overEl.innerHTML =
        '<div class="bg-card" role="dialog" aria-label="' + (paused ? 'Sooduskood' : 'Mäng läbi') + '">' +
          '<h4>' + heading + '</h4>' +
          '<p class="bg-card__stat"><strong>' + r.score + '</strong> punkti</p>' +
          '<p class="bg-card__meta">' + (r.score >= bestScore && r.score > 0 ? 'Sinu rekord' : 'Rekord ' + bestScore) + ', täis ridu: ' + r.lines + '</p>' +
          (!paused && ctrl ? ctrl.verdictHtml(r.score) : '') +
          (r.rewardCode
            ? '<p class="bg-card__code">Sooduskood <strong>' + esc(r.rewardCode) + '</strong></p>'
            : '<p class="bg-card__code bg-card__code--none">Esimene kood tuleb ' + goals[0].score + ' punktiga</p>') +
          '<div class="bg-card__actions">' +
            '<button type="button" data-bg-leaderboard>' + (r.rewardCode ? 'Saada kood endale' : 'Edetabel') + '</button>' +
            (!paused && ctrl ? ctrl.shareButtonHtml() : '') +
            (paused ? '<button type="button" data-bg-resume>Mängi edasi</button>' : '<button type="button" data-bg-again>Veel üks kord</button>') +
            (!paused && ctrl ? ctrl.fallbackHtml() : '') +
          '</div>' +
        '</div>';
      const first = overEl.querySelector('button');
      if (first) first.focus({ preventScroll: true });
    }

    function finishGame() {
      savedElapsed = getElapsedSec();
      kbSlot = -1;
      persist();
      paintAll();
      renderOverCard();
      sound(calcRewardPct(game.score, goals) > 0 ? 'win' : 'miss');
      if (ctrl) ctrl.finish(game.score);
      Core.emit(host, 'complete', getState(), opts.onComplete);
    }

    function commitPlace(slotIndex, row, col) {
      if (dead || game.over) return { ok: false };
      const before = game.board.map(function (line) { return line.slice(); });
      const res = Engine.place(game, slotIndex, row, col);
      if (!res.ok) return res;

      kbSlot = -1;
      if (res.cleared.count > 0) {
        if (calm) fxEl.innerHTML = ''; else dropTiles(res, before);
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
      const fr = (top - m.originY) / m.stepY;
      const fc = (left - m.originX) / m.stepX;

      // Lähim sobiv koht kuni ühe ruudu kaugusel: sõrm ei pea täpselt tabama
      let row = -1;
      let col = -1;
      let near = 1.05;
      for (let r = Math.floor(fr); r <= Math.floor(fr) + 1; r += 1) {
        for (let c = Math.floor(fc); c <= Math.floor(fc) + 1; c += 1) {
          const d = Math.hypot(r - fr, c - fc);
          if (d < near && Engine.canPlace(game.board, drag.piece, r, c)) {
            near = d;
            row = r;
            col = c;
          }
        }
      }
      if (row === drag.targetRow && col === drag.targetCol) return;
      drag.targetRow = row;
      drag.targetCol = col;
      paintBoard(row < 0 ? null : drag.piece, row, col);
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
      if (dead || game.over || !overEl.hidden) return;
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
      if (dead || game.over || !overEl.hidden) return;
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
      if (ev.target.closest('[data-bg-sound]')) {
        if (Core.Sound) Core.Sound.toggle();
        q('sound').innerHTML = soundIcon();
        return;
      }
      if (ev.target.closest('[data-bg-claim]')) {
        sound('win');
        renderOverCard(true);
        return;
      }
      if (ev.target.closest('[data-bg-resume]')) {
        overEl.hidden = true;
        overEl.innerHTML = '';
        return;
      }
      const shareBtn = ev.target.closest('[data-challenge-share]');
      if (shareBtn) {
        if (ctrl) ctrl.handleShareClick(shareBtn, overEl, game.seed, game.score, title);
        return;
      }
      if (ev.target.closest('[data-bg-again]')) {
        reset();
        return;
      }
      if (ev.target.closest('[data-bg-leaderboard]')) {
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
      cleanupDragEl();
      fxEl.innerHTML = '';
      kbSlot = -1;
      savedElapsed = 0;
      startedAt = Date.now();
      if (ctrl) ctrl.resetRun();
      game = Engine.createGame(ctrl ? ctrl.nextResetSeed(newSeed) : (newSeed != null ? newSeed : undefined));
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
      fxEl.innerHTML = '';
      if (wallObserver) wallObserver.disconnect();
      trayEl.removeEventListener('pointerdown', onPointerDown);
      root.removeEventListener('click', onClick);
      window.removeEventListener('keydown', onKeyDown);
      host.innerHTML = '';
      Core.emit(host, 'close', { module: 'block-game' }, opts.onClose);
    }

    trayEl.addEventListener('pointerdown', onPointerDown);
    root.addEventListener('click', onClick);
    window.addEventListener('keydown', onKeyDown);

    alignWall();
    paintAll();
    if (ctrl) ctrl.open();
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
