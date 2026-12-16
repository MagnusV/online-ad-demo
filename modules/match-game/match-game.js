/**
 * AdModules.MatchGame: mäng "Kolm ritta" (7x8 laud, 6 liiki, 8 taset).
 * Kasutab AdModules.Core ja AdModules.MatchEngine.
 * Liides: mount(container, options) -> { reset, destroy, forceWin, getState, swap }.
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core;
  const Engine = AdModules.MatchEngine;
  const esc = Core.escapeHtml;

  const COLS = Engine.COLS;
  const ROWS = Engine.ROWS;
  const STORAGE_KEY = 'ad_mod_match_game_v1';

  const DEFAULT_NAMES = ['Maasikas', 'Apelsin', 'Sidrun', 'Õun', 'Mustikas', 'Ploom'];
  const DEFAULT_GOALS = [
    { score: 1200, pct: 10 },
    { score: 2800, pct: 15 },
    { score: 5000, pct: 20 }
  ];

  // Neutraalsed, hästi eristuvad vaikimisi värvid ja kujud 6 liigile
  const PIECE_COLORS = [
    '#555555',
    '#d9485b', // 1: punane (ring)
    '#e68a2e', // 2: oranž (ruut)
    '#d9b626', // 3: kollane (rombi)
    '#3f9e5a', // 4: roheline (kolmnurk)
    '#3b7dd8', // 5: sinine (kuusnurk)
    '#8c52b8'  // 6: lilla (tilk/ovaal)
  ];

  const SWAP_MS = 160;
  const BAD_SWAP_MS = 260;
  const POP_MS = 200;
  const FALL_MS_PER_CELL = 60;
  const BOUNCE_MS = 90;
  const HINT_DELAY_MS = 6000;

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

  function cloneBoard(board) {
    const out = new Array(ROWS);
    for (let r = 0; r < ROWS; r += 1) {
      out[r] = new Array(COLS);
      for (let c = 0; c < COLS; c += 1) {
        const p = board[r][c];
        out[r][c] = p ? { kind: p.kind, type: p.type || null } : null;
      }
    }
    return out;
  }

  function cloneJelly(jelly) {
    const out = new Array(ROWS);
    for (let r = 0; r < ROWS; r += 1) {
      out[r] = jelly[r].slice();
    }
    return out;
  }

  /**
   * Vaikimisi teema: puhas geomeetriline joonistus, iga funktsiooni saab options.theme kaudu asendada.
   */
  function createDefaultTheme() {
    function drawBack(ctx, w, h, box) {
      ctx.fillStyle = '#e5e7eb';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#d1d5db';
      const pad = 4;
      const rx = box.x - pad;
      const ry = box.y - pad;
      const rw = box.cols * box.size + pad * 2;
      const rh = box.rows * box.size + pad * 2;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(rx, ry, rw, rh, 10);
      else ctx.rect(rx, ry, rw, rh);
      ctx.fill();
    }

    function drawCell(ctx, x, y, size, info) {
      const half = size / 2;
      const inset = 1.5;
      const isAlt = (info.r + info.c) % 2 === 1;
      ctx.fillStyle = isAlt ? '#f3f4f6' : '#ffffff';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x - half + inset, y - half + inset, size - inset * 2, size - inset * 2, 6);
      else ctx.rect(x - half + inset, y - half + inset, size - inset * 2, size - inset * 2);
      ctx.fill();

      if (info.jelly > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(100, 145, 210, 0.28)';
        ctx.strokeStyle = 'rgba(70, 115, 185, 0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x - half + 2.5, y - half + 2.5, size - 5, size - 5, 6);
        else ctx.rect(x - half + 2.5, y - half + 2.5, size - 5, size - 5);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    function drawShape(ctx, kind, r) {
      ctx.beginPath();
      if (kind === 1) {
        ctx.arc(0, 0, r, 0, Math.PI * 2);
      } else if (kind === 2) {
        const s = r * 1.72;
        if (ctx.roundRect) ctx.roundRect(-s / 2, -s / 2, s, s, r * 0.32);
        else ctx.rect(-s / 2, -s / 2, s, s);
      } else if (kind === 3) {
        ctx.moveTo(0, -r * 1.08);
        ctx.lineTo(r * 1.02, 0);
        ctx.lineTo(0, r * 1.08);
        ctx.lineTo(-r * 1.02, 0);
        ctx.closePath();
      } else if (kind === 4) {
        ctx.moveTo(0, -r * 1.05);
        ctx.lineTo(r * 1.02, r * 0.85);
        ctx.lineTo(-r * 1.02, r * 0.85);
        ctx.closePath();
      } else if (kind === 5) {
        for (let i = 0; i < 6; i += 1) {
          const ang = (Math.PI / 3) * i - Math.PI / 6;
          const px = Math.cos(ang) * r * 1.02;
          const py = Math.sin(ang) * r * 1.02;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      } else {
        ctx.ellipse(0, 0, r * 0.84, r * 1.06, 0, 0, Math.PI * 2);
      }
    }

    function drawPiece(ctx, kind, type, x, y, size, state) {
      const st = state || {};
      const sc = st.scale == null ? 1 : st.scale;
      const alpha = st.alpha == null ? 1 : st.alpha;
      const r = size * 0.36;

      ctx.save();
      ctx.globalAlpha *= alpha;
      ctx.translate(x, y);
      if (st.rotation) ctx.rotate(st.rotation);
      if (sc !== 1) ctx.scale(sc, sc);

      if (st.selected) {
        ctx.strokeStyle = '#1f2937';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(-size * 0.44, -size * 0.44, size * 0.88, size * 0.88, 8);
        else ctx.rect(-size * 0.44, -size * 0.44, size * 0.88, size * 0.88);
        ctx.stroke();
      } else if (st.hint) {
        ctx.strokeStyle = 'rgba(31, 41, 55, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.43, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (type === 'rainbow') {
        const segs = 6;
        for (let i = 0; i < segs; i += 1) {
          const a0 = (i / segs) * Math.PI * 2;
          const a1 = ((i + 1) / segs) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, r * 1.06, a0, a1);
          ctx.closePath();
          ctx.fillStyle = PIECE_COLORS[i + 1];
          ctx.fill();
        }
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1f2937';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.06, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        drawShape(ctx, kind, r);
        ctx.fillStyle = PIECE_COLORS[kind] || '#6b7280';
        ctx.fill();
        ctx.strokeStyle = 'rgba(17, 24, 39, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Läige
        ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.beginPath();
        ctx.arc(-r * 0.25, -r * 0.25, r * 0.26, 0, Math.PI * 2);
        ctx.fill();

        // Erikommi tähis
        if (type === 'h' || type === 'v') {
          ctx.save();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(2, size * 0.075);
          ctx.lineCap = 'round';
          const len = r * 0.62;
          const off = r * 0.3;
          ctx.beginPath();
          if (type === 'h') {
            ctx.moveTo(-len, -off); ctx.lineTo(len, -off);
            ctx.moveTo(-len, off); ctx.lineTo(len, off);
          } else {
            ctx.moveTo(-off, -len); ctx.lineTo(-off, len);
            ctx.moveTo(off, -len); ctx.lineTo(off, len);
          }
          ctx.stroke();
          ctx.restore();
        } else if (type === 'bomb') {
          ctx.save();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(2, size * 0.08);
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      ctx.restore();
    }

    function drawEffect(ctx, name, x, y, size, t, data) {
      const p = Math.max(0, Math.min(1, t));
      const inv = 1 - p;
      ctx.save();
      ctx.globalAlpha *= inv;

      if (name === 'pop') {
        ctx.strokeStyle = (data && data.kind && PIECE_COLORS[data.kind]) || '#374151';
        ctx.lineWidth = Math.max(1.5, 3 * inv);
        ctx.beginPath();
        ctx.arc(x, y, size * (0.25 + p * 0.42), 0, Math.PI * 2);
        ctx.stroke();
      } else if (name === 'line-h') {
        const halfW = size * COLS * (0.25 + p * 0.85);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.fillRect(x - halfW, y - size * 0.22 * inv, halfW * 2, size * 0.44 * inv);
      } else if (name === 'line-v') {
        const halfH = size * ROWS * (0.25 + p * 0.85);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.fillRect(x - size * 0.22 * inv, y - halfH, size * 0.44 * inv, halfH * 2);
      } else if (name === 'bomb') {
        const rad = size * ((data && data.big ? 2.6 : 1.7) * (0.3 + p * 0.7));
        ctx.fillStyle = 'rgba(245, 158, 11, 0.35)';
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(217, 119, 6, 0.9)';
        ctx.lineWidth = 3 * inv;
        ctx.stroke();
      } else if (name === 'rainbow') {
        const rad = size * (0.4 + p * 2.4);
        ctx.strokeStyle = '#6366f1';
        ctx.lineWidth = 4 * inv;
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    }

    return {
      ready: null,
      drawBack: drawBack,
      drawCell: drawCell,
      drawPiece: drawPiece,
      drawEffect: drawEffect
    };
  }

  function restoreActive(saved) {
    if (!saved || !saved.active || typeof saved.active !== 'object') return null;
    const a = saved.active;
    const lvl = Math.floor(Number(a.level) || 0);
    if (lvl < 1 || lvl > Engine.LEVELS.length) return null;
    if (!Array.isArray(a.board) || a.board.length !== ROWS) return null;
    if (!Array.isArray(a.jelly) || a.jelly.length !== ROWS) return null;

    const board = [];
    for (let r = 0; r < ROWS; r += 1) {
      if (!Array.isArray(a.board[r]) || a.board[r].length !== COLS) return null;
      const row = [];
      for (let c = 0; c < COLS; c += 1) {
        const cell = a.board[r][c];
        if (!cell || typeof cell !== 'object') return null;
        const kind = Math.floor(Number(cell.kind) || 0);
        const type = cell.type === 'h' || cell.type === 'v' || cell.type === 'bomb' || cell.type === 'rainbow' ? cell.type : null;
        if (type !== 'rainbow' && (kind < 1 || kind > Engine.KINDS)) return null;
        row.push({ kind: type === 'rainbow' ? 0 : kind, type: type });
      }
      board.push(row);
    }

    const jelly = [];
    let jellyRemaining = 0;
    for (let r = 0; r < ROWS; r += 1) {
      if (!Array.isArray(a.jelly[r]) || a.jelly[r].length !== COLS) return null;
      const jRow = [];
      for (let c = 0; c < COLS; c += 1) {
        const jv = a.jelly[r][c] ? 1 : 0;
        if (jv) jellyRemaining += 1;
        jRow.push(jv);
      }
      jelly.push(jRow);
    }

    const base = Engine.createLevel(lvl, a.seed || 1);
    const targets = base.targets.map(function (t, i) {
      const savedRem = Array.isArray(a.targetRem) ? Math.floor(Number(a.targetRem[i])) : t.total;
      return {
        kind: t.kind,
        total: t.total,
        remaining: Math.max(0, Math.min(t.total, Number.isFinite(savedRem) ? savedRem : t.total))
      };
    });

    const state = {
      level: base.level,
      seed: (Number(a.seed) >>> 0) || base.seed,
      rng: (Number(a.rng) >>> 0) || base.rng,
      cols: COLS,
      rows: ROWS,
      moves: Math.max(0, Math.min(base.maxMoves, Math.floor(Number(a.moves) || 0))),
      maxMoves: base.maxMoves,
      score: Math.max(0, Math.floor(Number(a.levelScore) || 0)),
      bestChain: Math.max(0, Math.floor(Number(a.bestChain) || 0)),
      targets: targets,
      jelly: jelly,
      jellyTotal: base.jellyTotal,
      jellyRemaining: jellyRemaining,
      board: board
    };

    if (Engine.isWon(state) || Engine.isLost(state)) return null;
    if (!Engine.hasMoves(state)) Engine.shuffle(state);

    return {
      levelState: state,
      baseScore: Math.max(0, Math.floor(Number(a.baseScore) || 0)),
      bestChain: Math.max(state.bestChain, Math.floor(Number(a.sessionBestChain) || 0)),
      elapsedSec: Math.max(0, Math.floor(Number(a.elapsedSec) || 0))
    };
  }

  function mount(target, options) {
    const host = Core.resolveContainer(target);
    if (!host) return null;

    const opts = options || {};
    const calm = Core.prefersReducedMotion();
    const title = opts.title || 'Kolm ritta';
    const prefix = opts.codePrefix || 'KOMM';
    const names = Array.isArray(opts.names) && opts.names.length >= 6 ? opts.names : DEFAULT_NAMES;
    const goals = normalizeGoals(opts.goals);
    const storageKey = opts.storageKey || STORAGE_KEY;
    const hasExplicitSeed = opts.seed != null && opts.seed !== '';

    const defaultTheme = createDefaultTheme();
    const theme = Object.assign({}, defaultTheme, opts.theme || {});

    let dead = false;
    let bestScore = 0;
    let baseScore = 0;          // eelmiste tasemete kogusumma
    let sessionBestChain = 0;
    let completed = false;
    let savedElapsed = 0;
    let startedAt = Date.now();
    let levelState = null;

    // Valik, klaviatuur, lohistamine
    let selected = null;        // { r, c }
    let kbCursor = { r: 0, c: 0 };
    let showKbCursor = false;
    let drag = null;

    // Vihje (6 s tegevusetust)
    let hintTimer = 0;
    let activeHint = null;      // { a, b, start }

    // Animatsiooni olek ja rAF
    let rafId = 0;
    let anim = null;
    let viewBoard = null;
    let viewJelly = null;
    let floaters = [];

    // Loe localStorage
    const stored = readStorage(storageKey);
    if (stored) {
      bestScore = Math.max(0, Math.floor(Number(stored.bestScore) || 0));
    }
    if (!hasExplicitSeed && stored) {
      const restored = restoreActive(stored);
      if (restored) {
        levelState = restored.levelState;
        baseScore = restored.baseScore;
        sessionBestChain = restored.bestChain;
        savedElapsed = restored.elapsedSec;
      }
    }
    if (!levelState) {
      levelState = Engine.createLevel(1, hasExplicitSeed ? opts.seed : undefined);
    }
    viewBoard = cloneBoard(levelState.board);
    viewJelly = cloneJelly(levelState.jelly);

    // Ehita DOM
    host.innerHTML =
      '<div class="mt-root' + (calm ? ' is-calm' : '') + '">' +
        '<div class="mt-layout">' +
          '<header class="mt-head">' +
            '<div class="mt-head__top">' +
              '<h3 class="mt-title">' + esc(title) + '</h3>' +
              '<button type="button" class="mt-sound" data-mt-sound aria-label="Heli" title="Heli">' + soundIcon() + '</button>' +
            '</div>' +
            '<div class="mt-meta">' +
              '<span class="mt-pill">Tase <strong data-mt-level>1</strong> / ' + Engine.LEVELS.length + '</span>' +
              '<span class="mt-pill">Käike <strong data-mt-moves>0</strong></span>' +
              '<span class="mt-pill mt-pill--score" aria-live="polite"><strong data-mt-score>0</strong> punkti</span>' +
              '<span class="mt-pill">Rekord <strong data-mt-best>0</strong></span>' +
            '</div>' +
            '<div class="mt-targets" data-mt-targets aria-label="Taseme eesmärgid"></div>' +
            '<div class="mt-bar" data-mt-bar>' +
              '<div class="mt-bar__track"><div class="mt-bar__fill" data-mt-fill style="width:0%"></div>' + goals.map(function (g, n) {
                return n < goals.length - 1 ? '<i style="left:' + (g.score / goals[goals.length - 1].score * 100) + '%"></i>' : '';
              }).join('') + '</div>' +
              '<span class="mt-bar__label" data-mt-bar-label></span>' +
            '</div>' +
            '<button type="button" class="mt-claim" data-mt-claim hidden></button>' +
          '</header>' +
          '<div class="mt-stage" data-mt-stage>' +
            '<canvas class="mt-canvas" data-mt-canvas aria-label="Kolm ritta mängulaud"></canvas>' +
          '</div>' +
        '</div>' +
        '<div class="mt-over" data-mt-over hidden></div>' +
      '</div>';

    const root = host.firstElementChild;
    const q = function (name) { return root.querySelector('[data-mt-' + name + ']'); };
    const canvas = q('canvas');
    const ctx = canvas.getContext('2d');
    const overEl = q('over');
    const levelEl = q('level');
    const movesEl = q('moves');
    const scoreEl = q('score');
    const bestEl = q('best');
    const targetsEl = q('targets');
    const fillEl = q('fill');
    const barLabelEl = q('bar-label');
    const claimEl = q('claim');

    // Canvase mõõdud (CSS px, DPR <= 2) ja laua kast
    let cssW = 280;
    let cssH = 320;
    let box = { x: 0, y: 0, size: 40, cols: COLS, rows: ROWS };

    function syncCanvasSize() {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 20 || rect.height < 20) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cssW = rect.width;
      cssH = rect.height;
      const pad = 6;
      const cellSize = Math.floor(Math.min((cssW - pad * 2) / COLS, (cssH - pad * 2) / ROWS));
      const bw = cellSize * COLS;
      const bh = cellSize * ROWS;
      box = {
        x: Math.floor((cssW - bw) / 2),
        y: Math.floor((cssH - bh) / 2),
        size: cellSize,
        cols: COLS,
        rows: ROWS
      };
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

    function currentTotalScore() {
      return baseScore + levelState.score;
    }

    function getElapsedSec() {
      if (completed) return savedElapsed;
      return savedElapsed + Math.max(0, Math.round((Date.now() - startedAt) / 1000));
    }

    function getState() {
      const total = currentTotalScore();
      const pct = calcRewardPct(total, goals);
      return {
        module: 'match-game',
        score: total,
        level: levelState.level,
        moves: levelState.moves,
        bestChain: Math.max(sessionBestChain, levelState.bestChain),
        elapsedSec: getElapsedSec(),
        completed: completed,
        rewardCode: pct ? prefix + pct : ''
      };
    }

    function persist() {
      const total = currentTotalScore();
      if (total > bestScore) bestScore = total;
      const isActive = !completed && !Engine.isWon(levelState) && !Engine.isLost(levelState);
      const payload = {
        bestScore: bestScore,
        active: isActive ? {
          level: levelState.level,
          seed: levelState.seed,
          rng: levelState.rng,
          moves: levelState.moves,
          levelScore: levelState.score,
          bestChain: levelState.bestChain,
          sessionBestChain: Math.max(sessionBestChain, levelState.bestChain),
          baseScore: baseScore,
          targetRem: levelState.targets.map(function (t) { return t.remaining; }),
          jelly: levelState.jelly,
          board: levelState.board,
          elapsedSec: getElapsedSec()
        } : null
      };
      writeStorage(storageKey, payload);
    }

    function paintHeader() {
      const total = currentTotalScore();
      if (total > bestScore) bestScore = total;
      levelEl.textContent = String(levelState.level);
      movesEl.textContent = String(levelState.moves);
      scoreEl.textContent = String(total);
      bestEl.textContent = String(bestScore);

      // Eesmärgid
      let tHtml = '';
      for (let i = 0; i < levelState.targets.length; i += 1) {
        const t = levelState.targets[i];
        const done = t.remaining <= 0;
        const label = names[t.kind - 1] || ('Liik ' + t.kind);
        tHtml +=
          '<span class="mt-target' + (done ? ' is-done' : '') + '">' +
            '<i class="mt-swatch" style="background:' + PIECE_COLORS[t.kind] + '"></i>' +
            '<span class="mt-target__name">' + esc(label) + '</span>' +
            '<strong>' + (done ? '✓' : t.remaining) + '</strong>' +
          '</span>';
      }
      if (levelState.jellyTotal > 0) {
        const jDone = levelState.jellyRemaining <= 0;
        tHtml +=
          '<span class="mt-target mt-target--jelly' + (jDone ? ' is-done' : '') + '">' +
            '<i class="mt-swatch mt-swatch--jelly"></i>' +
            '<span class="mt-target__name">Tarretis</span>' +
            '<strong>' + (jDone ? '✓' : levelState.jellyRemaining) + '</strong>' +
          '</span>';
      }
      targetsEl.innerHTML = tHtml;

      // Soodustuse riba
      let nextGoal = null;
      for (let i = 0; i < goals.length; i += 1) {
        if (total < goals[i].score) {
          nextGoal = goals[i];
          break;
        }
      }
      const topScore = goals[goals.length - 1].score;
      const pctFill = Math.max(0, Math.min(100, Math.round((total / topScore) * 100)));
      fillEl.style.width = pctFill + '%';
      barLabelEl.textContent = nextGoal
        ? (nextGoal.score - total) + ' punkti veel, siis\u00a0−' + nextGoal.pct + '%'
        : 'Suurim soodustus on käes';

      const pct = calcRewardPct(total, goals);
      claimEl.hidden = !pct || completed;
      claimEl.textContent = 'Võta kood −' + pct + '%';
    }

    function clearHintTimer() {
      if (hintTimer) {
        clearTimeout(hintTimer);
        hintTimer = 0;
      }
      activeHint = null;
    }

    function scheduleHint() {
      clearHintTimer();
      if (dead || completed || anim || !overEl.hidden) return;
      if (Engine.isWon(levelState) || Engine.isLost(levelState)) return;
      hintTimer = setTimeout(function () {
        hintTimer = 0;
        if (dead || completed || anim || !overEl.hidden) return;
        const h = Engine.findHint(levelState);
        if (h) {
          activeHint = { a: h.a, b: h.b, start: performance.now() };
          if (calm) renderFrame(performance.now());
          else ensureLoop();
        }
      }, HINT_DELAY_MS);
    }

    function cellCenterPx(r, c) {
      return {
        x: box.x + (c + 0.5) * box.size,
        y: box.y + (r + 0.5) * box.size
      };
    }

    function cellFromPoint(px, py) {
      const c = Math.floor((px - box.x) / box.size);
      const r = Math.floor((py - box.y) / box.size);
      if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return null;
      return { r: r, c: c };
    }

    function renderLevelCard(bonus) {
      const r = getState();
      const hasNext = levelState.level < Engine.LEVELS.length;
      if (!hasNext) {
        renderFinalCard(false);
        return;
      }
      overEl.hidden = false;
      overEl.innerHTML =
        '<div class="mt-card" role="dialog" aria-label="Tase läbitud">' +
          '<h4>Tase ' + levelState.level + ' läbitud</h4>' +
          '<p class="mt-card__stat"><strong>' + r.score + '</strong> punkti</p>' +
          (bonus > 0 ? '<p class="mt-card__meta">Järelejäänud käikude lisa: +' + bonus + ' punkti</p>' : '') +
          (r.rewardCode
            ? '<p class="mt-card__code">Sooduskood <strong>' + esc(r.rewardCode) + '</strong></p>'
            : '<p class="mt-card__code mt-card__code--none">Esimene kood tuleb ' + goals[0].score + ' punktiga</p>') +
          '<div class="mt-card__actions">' +
            '<button type="button" data-mt-next>Järgmine tase</button>' +
            (r.rewardCode ? '<button type="button" data-mt-claim-card>Võta kood</button>' : '') +
          '</div>' +
        '</div>';
      const first = overEl.querySelector('button');
      if (first) first.focus({ preventScroll: true });
    }

    function renderLossCard() {
      const r = getState();
      overEl.hidden = false;
      overEl.innerHTML =
        '<div class="mt-card" role="dialog" aria-label="Käigud said otsa">' +
          '<h4>Käigud said otsa</h4>' +
          '<p class="mt-card__stat"><strong>' + r.score + '</strong> punkti</p>' +
          '<p class="mt-card__meta">Tase ' + levelState.level + ' jäi pooleli</p>' +
          (r.rewardCode
            ? '<p class="mt-card__code">Sooduskood <strong>' + esc(r.rewardCode) + '</strong></p>'
            : '<p class="mt-card__code mt-card__code--none">Esimene kood tuleb ' + goals[0].score + ' punktiga</p>') +
          '<div class="mt-card__actions">' +
            '<button type="button" data-mt-retry>Proovi uuesti</button>' +
            (r.rewardCode ? '<button type="button" data-mt-claim-card>Võta kood</button>' : '') +
          '</div>' +
        '</div>';
      const first = overEl.querySelector('button');
      if (first) first.focus({ preventScroll: true });
    }

    function renderFinalCard(paused) {
      const r = getState();
      overEl.hidden = false;
      overEl.innerHTML =
        '<div class="mt-card" role="dialog" aria-label="' + (paused ? 'Sooduskood' : 'Mäng läbi') + '">' +
          '<h4>' + (paused ? 'Kood on käes' : r.rewardCode ? 'Kena töö' : 'Mäng läbi') + '</h4>' +
          '<p class="mt-card__stat"><strong>' + r.score + '</strong> punkti</p>' +
          '<p class="mt-card__meta">' + (r.score >= bestScore && r.score > 0 ? 'Sinu rekord' : 'Rekord ' + bestScore) + ', tase ' + r.level + '</p>' +
          (r.rewardCode
            ? '<p class="mt-card__code">Sooduskood <strong>' + esc(r.rewardCode) + '</strong></p>'
            : '<p class="mt-card__code mt-card__code--none">Esimene kood tuleb ' + goals[0].score + ' punktiga</p>') +
          '<div class="mt-card__actions">' +
            '<button type="button" data-mt-submit>' + (r.rewardCode ? 'Saada kood endale' : 'Edetabel') + '</button>' +
            (paused ? '<button type="button" data-mt-resume>Mängi edasi</button>' : '') +
            '<button type="button" data-mt-again>Veel üks kord</button>' +
          '</div>' +
        '</div>';
      const first = overEl.querySelector('button');
      if (first) first.focus({ preventScroll: true });
    }

    function handleLevelEnd() {
      clearHintTimer();
      selected = null;
      if (Engine.isWon(levelState)) {
        const bonus = levelState.moves * Engine.MOVE_BONUS;
        if (bonus > 0) {
          levelState.score += bonus;
          Core.emit(host, 'scorechange', {
            module: 'match-game',
            score: currentTotalScore(),
            delta: bonus
          }, opts.onScoreChange);
        }
        if (levelState.bestChain > sessionBestChain) sessionBestChain = levelState.bestChain;
        paintHeader();
        sound('win');

        if (levelState.level >= Engine.LEVELS.length) {
          savedElapsed = getElapsedSec();
          completed = true;
          persist();
          renderFinalCard(false);
          Core.emit(host, 'complete', getState(), opts.onComplete);
        } else {
          persist();
          renderLevelCard(bonus);
        }
      } else if (Engine.isLost(levelState)) {
        persist();
        paintHeader();
        sound('miss');
        renderLossCard();
      } else {
        persist();
        scheduleHint();
      }
    }

    function startStepPhasePop(now) {
      const step = anim.steps[anim.stepIndex];
      anim.phase = 'pop';
      anim.phaseStart = now;
      anim.phaseDur = POP_MS;
      anim.removedMap = Object.create(null);
      for (let i = 0; i < step.removed.length; i += 1) {
        const rem = step.removed[i];
        anim.removedMap[rem.r * COLS + rem.c] = rem;
      }
      sound('match', step.chain);

      if (step.gained > 0 && step.removed.length > 0) {
        let sx = 0;
        let sy = 0;
        for (let i = 0; i < step.removed.length; i += 1) {
          sx += step.removed[i].c;
          sy += step.removed[i].r;
        }
        const avgC = sx / step.removed.length;
        const avgR = sy / step.removed.length;
        const pt = cellCenterPx(avgR, avgC);
        floaters.push({
          x: pt.x,
          y: pt.y,
          text: '+' + step.gained + (step.chain > 1 ? ' ×' + step.chain : ''),
          start: now,
          dur: 850
        });
      }
    }

    function startStepPhaseFall(now) {
      const step = anim.steps[anim.stepIndex];

      // Rakenda eemaldamine ja tarretise kadu vaatelauas
      for (let i = 0; i < step.removed.length; i += 1) {
        const rem = step.removed[i];
        viewBoard[rem.r][rem.c] = null;
      }
      for (let i = 0; i < step.jelly.length; i += 1) {
        const jrc = step.jelly[i];
        viewJelly[jrc[0]][jrc[1]] = 0;
      }
      for (let i = 0; i < step.created.length; i += 1) {
        const cr = step.created[i];
        viewBoard[cr.r][cr.c] = { kind: cr.kind, type: cr.type };
      }

      // Valmista kukkuvate ja uute kommide nimekiri
      let maxDist = 0;
      const moving = [];
      const destMap = Object.create(null);

      for (let i = 0; i < step.falls.length; i += 1) {
        const f = step.falls[i];
        const dist = f.to[0] - f.from[0];
        if (dist > maxDist) maxDist = dist;
        viewBoard[f.from[0]][f.from[1]] = null;
        moving.push({
          fromR: f.from[0],
          toR: f.to[0],
          c: f.to[1],
          kind: f.kind,
          type: f.type,
          dur: Math.max(90, dist * FALL_MS_PER_CELL)
        });
        destMap[f.to[0] * COLS + f.to[1]] = true;
      }

      for (let i = 0; i < step.spawns.length; i += 1) {
        const sp = step.spawns[i];
        const dist = sp.r - sp.fromRow;
        if (dist > maxDist) maxDist = dist;
        moving.push({
          fromR: sp.fromRow,
          toR: sp.r,
          c: sp.c,
          kind: sp.kind,
          type: null,
          dur: Math.max(90, dist * FALL_MS_PER_CELL)
        });
        destMap[sp.r * COLS + sp.c] = true;
      }

      anim.phase = 'fall';
      anim.phaseStart = now;
      anim.phaseDur = Math.max(90, maxDist * FALL_MS_PER_CELL) + BOUNCE_MS;
      anim.moving = moving;
      anim.destMap = destMap;
      anim.removedMap = null;
    }

    function finishStepFall() {
      const moving = anim.moving || [];
      for (let i = 0; i < moving.length; i += 1) {
        const m = moving[i];
        viewBoard[m.toR][m.c] = { kind: m.kind, type: m.type };
      }
      anim.moving = null;
      anim.destMap = null;
    }

    function renderFrame(now) {
      if (dead) return;
      theme.drawBack(ctx, cssW, cssH, box);

      // Joonista ruudustik ja tarretis
      for (let r = 0; r < ROWS; r += 1) {
        for (let c = 0; c < COLS; c += 1) {
          const pt = cellCenterPx(r, c);
          theme.drawCell(ctx, pt.x, pt.y, box.size, { r: r, c: c, jelly: viewJelly[r][c] });
        }
      }

      // Klaviatuuri kursor
      if (showKbCursor && !anim && overEl.hidden) {
        const kpt = cellCenterPx(kbCursor.r, kbCursor.c);
        ctx.save();
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(kpt.x - box.size * 0.47, kpt.y - box.size * 0.47, box.size * 0.94, box.size * 0.94);
        ctx.restore();
      }

      const isHintPiece = function (r, c) {
        if (!activeHint || anim) return false;
        return (activeHint.a.r === r && activeHint.a.c === c) || (activeHint.b.r === r && activeHint.b.c === c);
      };

      const isSelected = function (r, c) {
        return !anim && selected && selected.r === r && selected.c === c;
      };

      // Joonista kommid vastavalt animatsiooni faasile
      if (anim && (anim.phase === 'swap' || anim.phase === 'badswap')) {
        const elapsed = now - anim.phaseStart;
        const p = Math.max(0, Math.min(1, elapsed / anim.phaseDur));
        let f = p;
        if (anim.phase === 'badswap') {
          f = p < 0.5 ? p * 2 : (1 - p) * 2;
        }
        // Pehme liikumine
        const ease = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;

        const a = anim.a;
        const b = anim.b;
        for (let r = 0; r < ROWS; r += 1) {
          for (let c = 0; c < COLS; c += 1) {
            if ((r === a.r && c === a.c) || (r === b.r && c === b.c)) continue;
            const piece = viewBoard[r][c];
            if (!piece) continue;
            const pt = cellCenterPx(r, c);
            theme.drawPiece(ctx, piece.kind, piece.type, pt.x, pt.y, box.size, {});
          }
        }
        const pa = viewBoard[a.r][a.c];
        const pb = viewBoard[b.r][b.c];
        const ptA = cellCenterPx(a.r, a.c);
        const ptB = cellCenterPx(b.r, b.c);
        if (pb) {
          theme.drawPiece(ctx, pb.kind, pb.type, ptB.x + (ptA.x - ptB.x) * ease, ptB.y + (ptA.y - ptB.y) * ease, box.size, {});
        }
        if (pa) {
          theme.drawPiece(ctx, pa.kind, pa.type, ptA.x + (ptB.x - ptA.x) * ease, ptA.y + (ptB.y - ptA.y) * ease, box.size, {});
        }
      } else if (anim && anim.phase === 'pop') {
        const p = Math.max(0, Math.min(1, (now - anim.phaseStart) / anim.phaseDur));
        const step = anim.steps[anim.stepIndex];
        for (let r = 0; r < ROWS; r += 1) {
          for (let c = 0; c < COLS; c += 1) {
            const piece = viewBoard[r][c];
            if (!piece) continue;
            const pt = cellCenterPx(r, c);
            const rem = anim.removedMap && anim.removedMap[r * COLS + c];
            if (rem) {
              const sc = Math.max(0, 1 - p * 0.9);
              theme.drawPiece(ctx, piece.kind, piece.type, pt.x, pt.y, box.size, { scale: sc, alpha: 1 - p });
              theme.drawEffect(ctx, 'pop', pt.x, pt.y, box.size, p, rem);
            } else {
              theme.drawPiece(ctx, piece.kind, piece.type, pt.x, pt.y, box.size, {});
            }
          }
        }
        // Erikommi efektid
        const effs = step.effects || [];
        for (let i = 0; i < effs.length; i += 1) {
          const ef = effs[i];
          const pt = cellCenterPx(ef.r, ef.c);
          theme.drawEffect(ctx, ef.name, pt.x, pt.y, box.size, p, ef);
        }
      } else if (anim && anim.phase === 'fall') {
        const elapsed = now - anim.phaseStart;

        // Paigal olevad kommid
        for (let r = 0; r < ROWS; r += 1) {
          for (let c = 0; c < COLS; c += 1) {
            const piece = viewBoard[r][c];
            if (!piece) continue;
            const pt = cellCenterPx(r, c);
            theme.drawPiece(ctx, piece.kind, piece.type, pt.x, pt.y, box.size, {});
          }
        }

        // Kukkuvad ja uued kommid (lõigatud laua piiridesse)
        ctx.save();
        ctx.beginPath();
        ctx.rect(box.x, box.y, box.cols * box.size, box.rows * box.size);
        ctx.clip();

        const moving = anim.moving || [];
        for (let i = 0; i < moving.length; i += 1) {
          const m = moving[i];
          let rowPos;
          let scale = 1;
          if (elapsed < m.dur) {
            const t = elapsed / m.dur;
            // Raskusjõud (kiirenev kukkumine)
            rowPos = m.fromR + (m.toR - m.fromR) * (t * t);
          } else {
            const bt = Math.min(1, (elapsed - m.dur) / BOUNCE_MS);
            // Väike maandumispõrge
            const bounce = Math.sin(bt * Math.PI) * 0.14;
            rowPos = m.toR - bounce;
            scale = 1 + Math.sin(bt * Math.PI) * 0.06;
          }
          const pt = cellCenterPx(rowPos, m.c);
          theme.drawPiece(ctx, m.kind, m.type, pt.x, pt.y, box.size, { scale: scale });
        }
        ctx.restore();
      } else {
        // Rahulik laud (või vihje kõikumine)
        const hintT = activeHint && !calm ? (now - activeHint.start) / 1000 : 0;
        for (let r = 0; r < ROWS; r += 1) {
          for (let c = 0; c < COLS; c += 1) {
            const piece = viewBoard[r][c];
            if (!piece) continue;
            const pt = cellCenterPx(r, c);
            const hint = isHintPiece(r, c);
            const sel = isSelected(r, c);
            const rot = hint && !calm ? Math.sin(hintT * 7.5) * 0.14 : 0;
            const sc = sel ? 1.08 : (hint && !calm ? 1 + Math.sin(hintT * 7.5) * 0.05 : 1);
            theme.drawPiece(ctx, piece.kind, piece.type, pt.x, pt.y, box.size, {
              selected: sel,
              hint: hint,
              rotation: rot,
              scale: sc
            });
          }
        }
      }

      // Ujuvad punktisildid
      if (floaters.length > 0) {
        const nextFloaters = [];
        for (let i = 0; i < floaters.length; i += 1) {
          const f = floaters[i];
          const p = (now - f.start) / f.dur;
          if (p >= 1) continue;
          nextFloaters.push(f);
          ctx.save();
          ctx.globalAlpha = p < 0.65 ? 1 : (1 - p) / 0.35;
          ctx.font = '700 ' + Math.round(Math.max(14, box.size * 0.42)) + 'px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const fx = Math.max(36, Math.min(cssW - 36, f.x));
          const fy = f.y - p * box.size * 0.9;
          ctx.lineWidth = 4;
          ctx.strokeStyle = 'rgba(255,255,255,0.92)';
          ctx.strokeText(f.text, fx, fy);
          ctx.fillStyle = '#111827';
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
        const elapsed = now - anim.phaseStart;
        if (anim.phase === 'badswap') {
          if (elapsed >= anim.phaseDur) {
            anim = null;
            scheduleHint();
          } else {
            keepRunning = true;
          }
        } else if (anim.phase === 'swap') {
          if (elapsed >= anim.phaseDur) {
            // Vaheta vaatelauas
            const tmp = viewBoard[anim.a.r][anim.a.c];
            viewBoard[anim.a.r][anim.a.c] = viewBoard[anim.b.r][anim.b.c];
            viewBoard[anim.b.r][anim.b.c] = tmp;
            anim.stepIndex = 0;
            startStepPhasePop(now);
            keepRunning = true;
          } else {
            keepRunning = true;
          }
        } else if (anim.phase === 'pop') {
          if (elapsed >= anim.phaseDur) {
            startStepPhaseFall(now);
            keepRunning = true;
          } else {
            keepRunning = true;
          }
        } else if (anim.phase === 'fall') {
          if (elapsed >= anim.phaseDur) {
            finishStepFall();
            anim.stepIndex += 1;
            if (anim.stepIndex < anim.steps.length) {
              startStepPhasePop(now);
              keepRunning = true;
            } else {
              // Kõik sammud läbi: sünkrooni tegeliku lauaga (sh võimalik segamine)
              viewBoard = cloneBoard(levelState.board);
              viewJelly = cloneJelly(levelState.jelly);
              anim = null;
              paintHeader();
              handleLevelEnd();
            }
          } else {
            keepRunning = true;
          }
        }
      }

      renderFrame(now);

      if (floaters.length > 0 || (activeHint && !calm && !anim)) {
        keepRunning = true;
      }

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

    function commitSwap(a, b, immediate) {
      if (dead || completed || !overEl.hidden) return { ok: false, steps: [] };
      if (anim && !immediate) return { ok: false, steps: [] };
      if (!a || !b) return { ok: false, steps: [] };
      if (Math.abs(a.r - b.r) + Math.abs(a.c - b.c) !== 1) return { ok: false, steps: [] };

      clearHintTimer();
      selected = null;

      const preBoard = cloneBoard(levelState.board);
      const preJelly = cloneJelly(levelState.jelly);
      const prevScore = currentTotalScore();

      const res = Engine.swap(levelState, a, b);
      if (!res.ok) {
        sound('miss');
        if (calm || immediate) {
          renderFrame(performance.now());
          scheduleHint();
        } else {
          viewBoard = preBoard;
          viewJelly = preJelly;
          anim = {
            phase: 'badswap',
            phaseStart: performance.now(),
            phaseDur: BAD_SWAP_MS,
            a: { r: a.r, c: a.c },
            b: { r: b.r, c: b.c }
          };
          ensureLoop();
        }
        return res;
      }

      const delta = currentTotalScore() - prevScore;
      if (levelState.bestChain > sessionBestChain) sessionBestChain = levelState.bestChain;

      if (delta > 0) {
        Core.emit(host, 'scorechange', {
          module: 'match-game',
          score: currentTotalScore(),
          delta: delta
        }, opts.onScoreChange);
      }

      paintHeader();

      if (calm || immediate) {
        anim = null;
        floaters = [];
        stopLoop();
        viewBoard = cloneBoard(levelState.board);
        viewJelly = cloneJelly(levelState.jelly);
        sound('match', res.steps.length);
        renderFrame(performance.now());
        handleLevelEnd();
        return res;
      }

      viewBoard = preBoard;
      viewJelly = preJelly;
      anim = {
        phase: 'swap',
        phaseStart: performance.now(),
        phaseDur: SWAP_MS,
        a: { r: a.r, c: a.c },
        b: { r: b.r, c: b.c },
        steps: res.steps,
        stepIndex: 0
      };
      ensureLoop();
      return res;
    }

    function startLevel(lvl, seed) {
      stopLoop();
      clearHintTimer();
      anim = null;
      floaters = [];
      selected = null;
      overEl.hidden = true;
      overEl.innerHTML = '';
      levelState = Engine.createLevel(lvl, seed);
      viewBoard = cloneBoard(levelState.board);
      viewJelly = cloneJelly(levelState.jelly);
      persist();
      paintHeader();
      renderFrame(performance.now());
      scheduleHint();
    }

    // Puute- ja hiirejuhtimine (lohistamine >= pool ruutu või kaks puudutust)
    function canvasPoint(ev) {
      const rect = canvas.getBoundingClientRect();
      return { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
    }

    function onPointerDown(ev) {
      if (dead || completed || !overEl.hidden || anim) return;
      if (ev.button !== 0 && ev.pointerType === 'mouse') return;

      const pt = canvasPoint(ev);
      const cell = cellFromPoint(pt.x, pt.y);
      if (!cell) return;

      ev.preventDefault();
      showKbCursor = false;
      clearHintTimer();

      drag = {
        pointerId: ev.pointerId,
        startX: pt.x,
        startY: pt.y,
        cell: cell,
        swapped: false
      };
      if (canvas.setPointerCapture) {
        try { canvas.setPointerCapture(ev.pointerId); } catch (_) {}
      }
    }

    function onPointerMove(ev) {
      if (!drag || ev.pointerId !== drag.pointerId || drag.swapped) return;
      ev.preventDefault();
      const pt = canvasPoint(ev);
      const dx = pt.x - drag.startX;
      const dy = pt.y - drag.startY;
      const thresh = box.size * 0.5;
      if (Math.hypot(dx, dy) < thresh) return;

      let nr = drag.cell.r;
      let nc = drag.cell.c;
      if (Math.abs(dx) >= Math.abs(dy)) nc += dx > 0 ? 1 : -1;
      else nr += dy > 0 ? 1 : -1;

      drag.swapped = true;
      if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) {
        commitSwap(drag.cell, { r: nr, c: nc }, false);
      } else {
        scheduleHint();
      }
    }

    function onPointerUp(ev) {
      if (!drag || ev.pointerId !== drag.pointerId) return;
      const d = drag;
      drag = null;
      if (d.swapped) return;

      const cell = d.cell;
      if (!selected) {
        selected = cell;
        sound('flip');
        renderFrame(performance.now());
        scheduleHint();
      } else if (selected.r === cell.r && selected.c === cell.c) {
        selected = null;
        renderFrame(performance.now());
        scheduleHint();
      } else if (Math.abs(selected.r - cell.r) + Math.abs(selected.c - cell.c) === 1) {
        const a = selected;
        selected = null;
        commitSwap(a, cell, false);
      } else {
        selected = cell;
        sound('flip');
        renderFrame(performance.now());
        scheduleHint();
      }
    }

    function onPointerCancel(ev) {
      if (!drag || ev.pointerId !== drag.pointerId) return;
      drag = null;
      scheduleHint();
    }

    // Klaviatuur: nooled liigutavad kursorit, tühik valib, nool valitud kommiga vahetab
    function onKeyDown(ev) {
      if (dead || completed || !overEl.hidden || anim) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const tag = ev.target && ev.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (ev.target && ev.target.isContentEditable)) return;

      if (ev.key === 'Escape') {
        if (selected) {
          ev.preventDefault();
          selected = null;
          renderFrame(performance.now());
        }
        return;
      }

      if (ev.key === ' ' || ev.key === 'Enter') {
        if (ev.target && ev.target.tagName === 'BUTTON') return;
        ev.preventDefault();
        showKbCursor = true;
        clearHintTimer();
        if (selected && selected.r === kbCursor.r && selected.c === kbCursor.c) {
          selected = null;
        } else {
          selected = { r: kbCursor.r, c: kbCursor.c };
          sound('flip');
        }
        renderFrame(performance.now());
        scheduleHint();
        return;
      }

      let dr = 0;
      let dc = 0;
      if (ev.key === 'ArrowUp') dr = -1;
      else if (ev.key === 'ArrowDown') dr = 1;
      else if (ev.key === 'ArrowLeft') dc = -1;
      else if (ev.key === 'ArrowRight') dc = 1;
      else return;

      ev.preventDefault();
      showKbCursor = true;
      clearHintTimer();

      const nr = kbCursor.r + dr;
      const nc = kbCursor.c + dc;
      if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) {
        scheduleHint();
        return;
      }

      if (selected) {
        const a = selected;
        selected = null;
        kbCursor = { r: nr, c: nc };
        commitSwap(a, { r: nr, c: nc }, false);
      } else {
        kbCursor = { r: nr, c: nc };
        renderFrame(performance.now());
        scheduleHint();
      }
    }

    function onClick(ev) {
      if (dead) return;
      if (ev.target.closest('[data-mt-sound]')) {
        if (Core.Sound) Core.Sound.toggle();
        q('sound').innerHTML = soundIcon();
        return;
      }
      if (ev.target.closest('[data-mt-claim]')) {
        clearHintTimer();
        sound('win');
        renderFinalCard(true);
        return;
      }
      if (ev.target.closest('[data-mt-claim-card]')) {
        sound('win');
        renderFinalCard(false);
        return;
      }
      if (ev.target.closest('[data-mt-resume]')) {
        overEl.hidden = true;
        overEl.innerHTML = '';
        renderFrame(performance.now());
        scheduleHint();
        return;
      }
      if (ev.target.closest('[data-mt-next]')) {
        baseScore += levelState.score;
        startLevel(levelState.level + 1, undefined);
        return;
      }
      if (ev.target.closest('[data-mt-retry]')) {
        startLevel(levelState.level, undefined);
        return;
      }
      if (ev.target.closest('[data-mt-again]')) {
        reset();
        return;
      }
      if (ev.target.closest('[data-mt-submit]')) {
        if (!completed) {
          savedElapsed = getElapsedSec();
          completed = true;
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
      baseScore = 0;
      sessionBestChain = 0;
      completed = false;
      savedElapsed = 0;
      startedAt = Date.now();
      startLevel(1, newSeed != null ? newSeed : undefined);
    }

    function forceWin() {
      if (dead || completed) return;
      stopLoop();
      clearHintTimer();
      anim = null;
      floaters = [];
      const topScore = goals[goals.length - 1].score;
      const delta = Math.max(0, topScore - currentTotalScore());
      if (delta > 0) {
        levelState.score += delta;
        Core.emit(host, 'scorechange', {
          module: 'match-game',
          score: currentTotalScore(),
          delta: delta
        }, opts.onScoreChange);
      }
      savedElapsed = getElapsedSec();
      completed = true;
      persist();
      paintHeader();
      renderFrame(performance.now());
      sound('win');
      renderFinalCard(false);
      Core.emit(host, 'complete', getState(), opts.onComplete);
    }

    function destroy() {
      if (dead) return;
      dead = true;
      stopLoop();
      clearHintTimer();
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
      Core.emit(host, 'close', { module: 'match-game' }, opts.onClose);
    }

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
    root.addEventListener('click', onClick);
    window.addEventListener('keydown', onKeyDown);

    syncCanvasSize();
    paintHeader();
    renderFrame(performance.now());
    scheduleHint();

    if (theme.ready && typeof theme.ready.then === 'function') {
      theme.ready.then(function () {
        if (!dead) renderFrame(performance.now());
      });
    }

    return {
      reset: reset,
      destroy: destroy,
      forceWin: forceWin,
      getState: getState,
      swap: function (a, b) {
        return commitSwap(a, b, false);
      }
    };
  }

  AdModules.MatchGame = Object.freeze({ mount: mount });
})(window);
