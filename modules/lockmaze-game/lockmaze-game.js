/**
 * AdModules.LockMazeGame — iseseisev "Luku labürint (noolterada)" (5×5 / 6×6)
 * Lukuettevõtte teema: keera suunanooli, et juhtida võtme (🔑) rada avatud lukuni (🔓).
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
    }
  };

  // Suunad: 0 = üles, 1 = paremale, 2 = alla, 3 = vasakule
  const DIRS = Object.freeze([
    { dr: -1, dc: 0, deg: 0 },
    { dr: 0, dc: 1, deg: 90 },
    { dr: 1, dc: 0, deg: 180 },
    { dr: 0, dc: -1, deg: 270 }
  ]);

  const LB_KEY = 'ad_lockmaze_lb_v1';
  const DEFAULT_LB = Object.freeze([
    { name: 'Mihkel A.', score: 940, timeSec: 12 },
    { name: 'Kärt V.', score: 860, timeSec: 17 },
    { name: 'Romet K.', score: 790, timeSec: 22 },
    { name: 'Sandra L.', score: 710, timeSec: 29 },
    { name: 'Oskar T.', score: 630, timeSec: 36 }
  ]);

  function escHtml(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function loadLeaderboard() {
    try {
      const raw = window.localStorage && window.localStorage.getItem(LB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof Core.sanitizeLeaderboardRows === 'function') {
          return Core.sanitizeLeaderboardRows(parsed, DEFAULT_LB, 8);
        }
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch (_) {}
    return DEFAULT_LB.map(function (r) { return Object.assign({}, r); });
  }

  function saveLeaderboard(rows) {
    try {
      if (window.localStorage) {
        window.localStorage.setItem(LB_KEY, JSON.stringify(rows.slice(0, 8)));
      }
    } catch (_) {}
  }

  function generateMaze(size) {
    // Ehita alati lahenduv monotoonne rada (0,0) -> (size-1, size-1)
    const path = [[0, 0]];
    let r = 0;
    let c = 0;
    while (r < size - 1 || c < size - 1) {
      const canDown = r < size - 1;
      const canRight = c < size - 1;
      if (canDown && canRight) {
        if (Math.random() < 0.5) r += 1;
        else c += 1;
      } else if (canDown) {
        r += 1;
      } else {
        c += 1;
      }
      path.push([r, c]);
    }

    const onPath = {};
    const solutionDir = {};
    for (let i = 0; i < path.length; i += 1) {
      const key = path[i][0] + ':' + path[i][1];
      onPath[key] = true;
      if (i < path.length - 1) {
        const dr = path[i + 1][0] - path[i][0];
        const dc = path[i + 1][1] - path[i][1];
        solutionDir[key] = dr === 1 ? 2 : (dc === 1 ? 1 : (dr === -1 ? 0 : 3));
      }
    }

    const grid = [];
    const nonPathCells = [];
    for (let rr = 0; rr < size; rr += 1) {
      const row = [];
      for (let cc = 0; cc < size; cc += 1) {
        const key = rr + ':' + cc;
        const isStart = rr === 0 && cc === 0;
        const isGoal = rr === size - 1 && cc === size - 1;
        let dir = Math.floor(Math.random() * 4);
        if (onPath[key] && !isGoal) {
          const sol = solutionDir[key];
          // Keera rajal olevad nooled alguses vales suunas (v.a. mõni juhuslik)
          dir = isStart ? ((sol + 1) % 4) : ((sol + 1 + Math.floor(Math.random() * 3)) % 4);
        }
        if (!onPath[key]) nonPathCells.push([rr, cc]);
        row.push({
          r: rr,
          c: cc,
          dir: dir,
          solutionDir: solutionDir[key] !== undefined ? solutionDir[key] : dir,
          isStart: isStart,
          isGoal: isGoal,
          isWall: false
        });
      }
      grid.push(row);
    }

    // Lisa 3 turvaseina väljaspool lahendusrada
    for (let i = nonPathCells.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = nonPathCells[i];
      nonPathCells[i] = nonPathCells[j];
      nonPathCells[j] = tmp;
    }
    const wallCount = Math.min(size === 6 ? 5 : 3, nonPathCells.length);
    for (let w = 0; w < wallCount; w += 1) {
      const pos = nonPathCells[w];
      grid[pos[0]][pos[1]].isWall = true;
    }

    return { size: size, grid: grid, pathLen: path.length };
  }

  function tracePath(grid, size) {
    const lit = {};
    let r = 0;
    let c = 0;
    let unlocked = false;
    let steps = 0;
    const maxSteps = size * size + 2;

    while (steps < maxSteps) {
      const key = r + ':' + c;
      if (lit[key]) break;
      const cell = grid[r][c];
      if (!cell || cell.isWall) break;
      lit[key] = true;
      if (cell.isGoal) {
        unlocked = true;
        break;
      }
      const d = DIRS[cell.dir];
      const nr = r + d.dr;
      const nc = c + d.dc;
      if (nr < 0 || nr >= size || nc < 0 || nc >= size) break;
      if (grid[nr][nc].isWall) break;
      r = nr;
      c = nc;
      steps += 1;
    }
    return { lit: lit, unlocked: unlocked, litCount: Object.keys(lit).length };
  }

  function spawnConfetti(containerEl) {
    if (!containerEl || typeof window.requestAnimationFrame !== 'function') return null;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;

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

    const palette = ['#f3c46b', '#d99b38', '#1d4ed8', '#38bdf8', '#22c55e', '#fffbeb'];
    const items = [];
    for (let i = 0; i < 44; i += 1) {
      items.push({
        x: Math.random() * canvas.width,
        y: -20 - Math.random() * canvas.height * 0.4,
        vx: (Math.random() - 0.5) * 2.2,
        vy: 2.3 + Math.random() * 3.2,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.16,
        phase: Math.random() * Math.PI * 2,
        color: palette[i % palette.length]
      });
    }

    const start = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    let rafId = 0;
    let stopped = false;

    function cleanup() {
      if (stopped) return;
      stopped = true;
      if (rafId && typeof window.cancelAnimationFrame === 'function') window.cancelAnimationFrame(rafId);
      rafId = 0;
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    }

    function frame(now) {
      if (stopped) return;
      const elapsed = now - start;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = 1;
      let visible = false;
      const limit = canvas.height + 40;
      for (let i = 0; i < items.length; i += 1) {
        const p = items[i];
        p.x += p.vx + Math.sin(now * 0.004 + p.phase) * 0.6;
        p.y += p.vy;
        p.rot += p.vRot;
        if (p.y <= limit) visible = true;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        const flip = Math.max(0.25, Math.abs(Math.cos(p.rot * 1.4)));
        ctx.fillRect(-p.w / 2, (-p.h * flip) / 2, p.w, p.h * flip);
        ctx.restore();
      }
      if (visible && elapsed < 6500) rafId = window.requestAnimationFrame(frame);
      else cleanup();
    }

    rafId = window.requestAnimationFrame(frame);
    return cleanup;
  }

  function mount(target, options) {
    const containerEl = Core.resolveContainer(target);
    if (!containerEl) return null;

    const opts = options || {};
    const panelHost = containerEl.closest ? containerEl.closest('.pm-gm-panel--lockmaze') : null;
    let boardSize = Number(opts.boardSize) === 6 ? 6 : 5;
    let maze = generateMaze(boardSize);
    let score = 0;
    let displayedScore = 0;
    let moves = 0;
    let bestLit = 1;
    let roundStartTs = 0;
    let elapsedSec = 0;
    let endPhase = 'play'; // 'play' | 'win-score' | 'leaderboard'
    let savedName = '';
    let addedToBoard = false;
    let clockId = null;
    let scoreRafId = null;
    let winTimer = null;
    let stopConfettiFn = null;
    let sessionSeq = 0;
    let destroyed = false;

    function formatClock(sec) {
      const s = Math.max(0, Math.floor(sec || 0));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
    }

    function stopClock() {
      if (clockId) {
        clearInterval(clockId);
        clockId = null;
      }
    }

    function stopScoreRoll() {
      if (scoreRafId && typeof window.cancelAnimationFrame === 'function') window.cancelAnimationFrame(scoreRafId);
      scoreRafId = null;
    }

    function clearTimers() {
      stopClock();
      stopScoreRoll();
      if (winTimer) {
        clearTimeout(winTimer);
        winTimer = null;
      }
      if (typeof stopConfettiFn === 'function') {
        stopConfettiFn();
        stopConfettiFn = null;
      }
    }

    function paintClock() {
      const el = containerEl.querySelector('[data-lmz-time]');
      if (el) el.textContent = formatClock(elapsedSec);
    }

    function startClockIfNeeded() {
      if (destroyed || roundStartTs > 0) return;
      roundStartTs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      const sid = sessionSeq;
      stopClock();
      clockId = setInterval(function () {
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

    function animateScoreRoll(targetScore) {
      stopScoreRoll();
      const el = containerEl.querySelector('[data-lmz-score]');
      const startVal = displayedScore;
      const endVal = Math.max(0, Math.round(Number(targetScore) || 0));
      if (!el || startVal === endVal || typeof window.requestAnimationFrame !== 'function') {
        displayedScore = endVal;
        if (el) el.textContent = endVal + ' pt';
        return;
      }
      const sid = sessionSeq;
      const startTime = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      function step(now) {
        if (destroyed || sid !== sessionSeq) {
          scoreRafId = null;
          return;
        }
        const t = Math.min(1, Math.max(0, (now - startTime) / 280));
        const cur = Math.round(startVal + (endVal - startVal) * (1 - Math.pow(1 - t, 3)));
        displayedScore = cur;
        el.textContent = cur + ' pt';
        if (t < 1) scoreRafId = window.requestAnimationFrame(step);
        else {
          displayedScore = endVal;
          el.textContent = endVal + ' pt';
          scoreRafId = null;
        }
      }
      scoreRafId = window.requestAnimationFrame(step);
    }

    function spawnFloat(delta) {
      const wrap = containerEl.querySelector('[data-lmz-score-wrap]');
      if (!wrap || !delta) return;
      const badge = document.createElement('span');
      badge.className = 'pm-score-float ' + (delta > 0 ? 'pm-score-float--plus' : 'pm-score-float--minus');
      badge.textContent = (delta > 0 ? '+' : '') + delta;
      wrap.appendChild(badge);
      if (typeof badge.addEventListener === 'function') {
        badge.addEventListener('animationend', function () {
          if (badge.parentNode) badge.parentNode.removeChild(badge);
        }, { once: true });
      }
    }

    function buildResult() {
      const code = score >= 820 ? 'LUKK25' : (score >= 600 ? 'LUKK15' : 'LUKK10');
      return {
        module: 'lockmaze-game',
        boardSize: boardSize,
        score: score,
        moves: moves,
        elapsedSec: elapsedSec,
        completed: endPhase !== 'play',
        rewardCode: code
      };
    }

    function transitionToEnd() {
      if (destroyed) return;
      stopClock();
      const gridEl = containerEl.querySelector('[data-lmz-grid]');
      const footEl = containerEl.querySelector('[data-lmz-footer]');
      if (gridEl) gridEl.classList.add('is-exiting-to-end');
      if (footEl) footEl.classList.add('is-exiting-to-end');

      if (typeof stopConfettiFn === 'function') stopConfettiFn();
      stopConfettiFn = spawnConfetti(panelHost || containerEl);

      const sid = sessionSeq;
      if (winTimer) clearTimeout(winTimer);
      winTimer = setTimeout(function () {
        winTimer = null;
        if (destroyed || sid !== sessionSeq) return;
        if (gridEl) gridEl.classList.remove('is-exiting-to-end');
        if (footEl) footEl.classList.remove('is-exiting-to-end');
        endPhase = 'win-score';
        renderEndOverlay();
      }, 250);
    }

    function syncBoardDom() {
      const trace = tracePath(maze.grid, boardSize);
      animateScoreRoll(score);

      containerEl.querySelectorAll('[data-lmz-cell]').forEach(function (btn) {
        const parts = btn.getAttribute('data-lmz-cell').split(':');
        const r = Number(parts[0]);
        const c = Number(parts[1]);
        const cell = maze.grid[r][c];
        const key = r + ':' + c;
        btn.classList.toggle('is-lit', Boolean(trace.lit[key]));
        if (cell.isGoal) {
          btn.classList.toggle('is-unlocked', trace.unlocked);
          btn.textContent = trace.unlocked ? '🔓' : '🔒';
        } else if (!cell.isWall) {
          const arrowEl = btn.querySelector('.pm-lmz-arrow');
          if (arrowEl) {
            arrowEl.style.transform = 'rotate(' + DIRS[cell.dir].deg + 'deg)';
          }
        }
      });

      return trace;
    }

    function handleCellRotate(r, c) {
      if (destroyed || endPhase !== 'play') return;
      const cell = maze.grid[r][c];
      if (!cell || cell.isWall || cell.isGoal) return;

      startClockIfNeeded();
      cell.dir = (cell.dir + 1) % 4;
      moves += 1;

      const trace = syncBoardDom();
      if (trace.litCount > bestLit) {
        const delta = (trace.litCount - bestLit) * 40;
        bestLit = trace.litCount;
        score += delta;
        spawnFloat(delta);
        animateScoreRoll(score);
        Core.emit(containerEl, 'scorechange', { module: 'lockmaze-game', score: score, delta: delta }, opts.onScoreChange);
      }

      if (trace.unlocked) {
        stopClock();
        if (roundStartTs > 0) {
          const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
          elapsedSec = Math.max(elapsedSec, Math.floor((now - roundStartTs) / 1000));
          paintClock();
        }
        const winBonus = Math.max(250, 520 - elapsedSec * 5);
        score += winBonus;
        spawnFloat(winBonus);
        animateScoreRoll(score);
        Core.emit(containerEl, 'scorechange', { module: 'lockmaze-game', score: score, delta: winBonus }, opts.onScoreChange);
        Core.emit(containerEl, 'complete', buildResult(), opts.onComplete);
        transitionToEnd();
      }
    }

    function buildBoardRows() {
      const base = loadLeaderboard().filter(function (r) { return !r.isYou; });
      const merged = base.concat([{ name: savedName || 'Sina', score: score, timeSec: elapsedSec, isYou: true }]);
      merged.sort(function (a, b) {
        if (b.score !== a.score) return b.score - a.score;
        return (a.timeSec || 0) - (b.timeSec || 0);
      });
      return merged.slice(0, 5);
    }

    function renderEndOverlay() {
      if (destroyed) return;
      const gridEl = containerEl.querySelector('[data-lmz-grid]');
      const footEl = containerEl.querySelector('[data-lmz-footer]');
      const endStage = containerEl.querySelector('[data-lmz-end-stage]');
      if (!endStage) return;

      if (endPhase === 'play') {
        endStage.setAttribute('hidden', '');
        endStage.innerHTML = '';
        if (gridEl) gridEl.removeAttribute('hidden');
        if (footEl) footEl.removeAttribute('hidden');
        return;
      }

      if (gridEl) gridEl.setAttribute('hidden', '');
      if (footEl) footEl.setAttribute('hidden', '');
      endStage.removeAttribute('hidden');

      const res = buildResult();
      const timeStr = formatClock(elapsedSec);

      if (endPhase === 'win-score') {
        endStage.innerHTML =
          '<div class="pm-memo-end-card">' +
            '<h4 class="pm-memo-end-title">Lukk avatud! 🔓</h4>' +
            '<div class="pm-memo-end-score">' + res.score + ' pt</div>' +
            '<div class="pm-memo-end-meta">' +
              '<span class="pm-memo-end-pill">' + boardSize + '×' + boardSize + '</span>' +
              '<span class="pm-memo-end-pill">Käigud: ' + res.moves + '</span>' +
              '<span class="pm-memo-end-pill">Aeg: ' + timeStr + '</span>' +
            '</div>' +
            '<div class="pm-memo-end-actions">' +
              '<button type="button" class="pm-lmz-cta" data-lmz-to-board>Edasi üldtabelisse →</button>' +
              '<button type="button" class="pm-lmz-reset" data-lmz-end-restart>Mängi uuesti</button>' +
            '</div>' +
          '</div>';

        const toBoard = endStage.querySelector('[data-lmz-to-board]');
        if (toBoard) {
          toBoard.addEventListener('click', function () {
            endPhase = 'leaderboard';
            renderEndOverlay();
          });
        }
        const rest = endStage.querySelector('[data-lmz-end-restart]');
        if (rest) rest.addEventListener('click', reset);
        return;
      }

      const rowsHtml = buildBoardRows().map(function (r, idx) {
        return (
          '<tr class="' + (r.isYou ? 'is-you' : '') + '">' +
            '<td>#' + (idx + 1) + '</td>' +
            '<td>' + escHtml(r.name) + (r.isYou ? ' (Sina)' : '') + '</td>' +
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
            ? '<form class="pm-memo-lb-form" data-lmz-lb-form>' +
                '<input type="text" class="pm-memo-lb-input" data-lmz-lb-name value="' + escHtml(savedName) + '" placeholder="Sinu nimi" maxlength="24" aria-label="Sinu nimi" />' +
                '<button type="submit" class="pm-memo-lb-add">Lisa üldtabelisse</button>' +
              '</form>'
            : '') +
          '<table class="pm-memo-lb-table" aria-label="Üldtabel">' +
            '<thead><tr><th>Koht</th><th>Osaleja</th><th>Skoor</th><th>Aeg</th></tr></thead>' +
            '<tbody>' + rowsHtml + '</tbody>' +
          '</table>' +
          '<div class="pm-memo-end-actions">' +
            '<button type="button" class="pm-lmz-reset" data-lmz-end-restart>Mängi uuesti</button>' +
            '<button type="button" class="pm-lmz-cta" data-lmz-end-continue>Jätka andmekogumisele →</button>' +
          '</div>' +
        '</div>';

      const form = endStage.querySelector('[data-lmz-lb-form]');
      if (form) {
        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          const input = form.querySelector('[data-lmz-lb-name]');
          savedName = (input ? String(input.value || '').trim() : '') || 'Sina';
          addedToBoard = true;
          saveLeaderboard(buildBoardRows());
          renderEndOverlay();
        });
      }
      const rest = endStage.querySelector('[data-lmz-end-restart]');
      if (rest) rest.addEventListener('click', reset);
      const cont = endStage.querySelector('[data-lmz-end-continue]');
      if (cont) {
        cont.addEventListener('click', function () {
          clearTimers();
          const result = buildResult();
          if (typeof opts.onContinue === 'function') opts.onContinue(result);
          Core.emit(containerEl, 'continue', { module: 'lockmaze-game', result: result });
        });
      }
    }

    function renderShell() {
      if (destroyed) return;
      let cellsHtml = '';
      for (let r = 0; r < boardSize; r += 1) {
        for (let c = 0; c < boardSize; c += 1) {
          const cell = maze.grid[r][c];
          const cls = [
            'pm-lmz-cell',
            cell.isStart ? 'is-start' : '',
            cell.isGoal ? 'is-goal' : '',
            cell.isWall ? 'is-wall' : ''
          ].filter(Boolean).join(' ');

          let inner = '';
          if (cell.isWall) inner = '🛡️';
          else if (cell.isGoal) inner = '🔒';
          else {
            inner =
              (cell.isStart ? '<span class="pm-lmz-key-badge" aria-hidden="true">🔑</span>' : '') +
              '<span class="pm-lmz-arrow" style="transform:rotate(' + DIRS[cell.dir].deg + 'deg)">↑</span>';
          }

          cellsHtml +=
            '<button type="button" class="' + cls + '" data-lmz-cell="' + r + ':' + c + '" aria-label="Ruut ' + (r + 1) + '-' + (c + 1) + '">' +
              inner +
            '</button>';
        }
      }

      containerEl.innerHTML =
        '<div class="pm-lmz-root">' +
          '<div class="pm-lmz-hero">' +
            '<h3 class="pm-lmz-title">Luku labürint</h3>' +
            '<span class="pm-lmz-sub">Keera nooli ja juhi võti (🔑) lukuni (🔒)</span>' +
          '</div>' +
          '<div class="pm-lmz-bar">' +
            '<button type="button" class="pm-lmz-size-btn' + (boardSize === 5 ? ' is-active' : '') + '" data-lmz-size="5">5×5</button>' +
            '<button type="button" class="pm-lmz-size-btn' + (boardSize === 6 ? ' is-active' : '') + '" data-lmz-size="6">6×6</button>' +
            '<span class="pm-lmz-score">Skoor: <span class="pm-kohuke-score-wrap" data-lmz-score-wrap><strong data-lmz-score>0 pt</strong></span></span>' +
            '<span class="pm-lmz-time">⏱ <span data-lmz-time>00:00</span></span>' +
          '</div>' +
          '<div class="pm-lmz-grid" data-lmz-grid style="grid-template-columns:repeat(' + boardSize + ',minmax(0,1fr));">' +
            cellsHtml +
          '</div>' +
          '<div class="pm-memo-end-stage" data-lmz-end-stage hidden></div>' +
          '<div class="pm-lmz-footer" data-lmz-footer>' +
            '<button type="button" class="pm-lmz-cta" data-lmz-continue>Jätka andmekogumisele →</button>' +
            '<button type="button" class="pm-lmz-reset" data-lmz-restart>Mängi uuesti</button>' +
          '</div>' +
        '</div>';

      containerEl.querySelectorAll('[data-lmz-size]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const next = Number(btn.getAttribute('data-lmz-size')) === 6 ? 6 : 5;
          if (next === boardSize) return;
          boardSize = next;
          reset();
        });
      });

      containerEl.querySelectorAll('[data-lmz-cell]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const parts = btn.getAttribute('data-lmz-cell').split(':');
          handleCellRotate(Number(parts[0]), Number(parts[1]));
        });
      });

      const contBtn = containerEl.querySelector('[data-lmz-continue]');
      if (contBtn) {
        contBtn.addEventListener('click', function () {
          clearTimers();
          const res = buildResult();
          if (typeof opts.onContinue === 'function') opts.onContinue(res);
          Core.emit(containerEl, 'continue', { module: 'lockmaze-game', result: res });
        });
      }

      const restBtn = containerEl.querySelector('[data-lmz-restart]');
      if (restBtn) restBtn.addEventListener('click', reset);

      syncBoardDom();
    }

    function forceWin() {
      if (destroyed || endPhase !== 'play') return;
      clearTimers();
      for (let r = 0; r < boardSize; r += 1) {
        for (let c = 0; c < boardSize; c += 1) {
          maze.grid[r][c].dir = maze.grid[r][c].solutionDir;
        }
      }
      moves = Math.max(moves, boardSize * 2);
      elapsedSec = Math.max(elapsedSec, 14);
      score = Math.max(score, 880);
      displayedScore = score;
      paintClock();
      syncBoardDom();
      Core.emit(containerEl, 'scorechange', { module: 'lockmaze-game', score: score, delta: score }, opts.onScoreChange);
      Core.emit(containerEl, 'complete', buildResult(), opts.onComplete);
      transitionToEnd();
    }

    function reset() {
      if (destroyed) return;
      sessionSeq += 1;
      clearTimers();
      maze = generateMaze(boardSize);
      score = 0;
      displayedScore = 0;
      moves = 0;
      bestLit = 1;
      roundStartTs = 0;
      elapsedSec = 0;
      endPhase = 'play';
      addedToBoard = false;
      renderShell();
      Core.emit(containerEl, 'scorechange', { module: 'lockmaze-game', score: 0, delta: 0 }, opts.onScoreChange);
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      sessionSeq += 1;
      clearTimers();
      if (containerEl) containerEl.innerHTML = '';
      Core.emit(containerEl, 'close', { module: 'lockmaze-game' }, opts.onClose);
    }

    renderShell();

    return {
      forceWin: forceWin,
      reset: reset,
      destroy: destroy,
      getState: function () { return buildResult(); }
    };
  }

  AdModules.LockMazeGame = Object.freeze({
    mount: mount
  });
})(window);
