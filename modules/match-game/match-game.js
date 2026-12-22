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

  const DEFAULT_NAMES = ['Maasikas', 'Apelsin', 'Sidrun', 'Õun', 'Mustikas', 'Ploom', 'Lagrits', 'Hapu mari'];
  // Kõik nähtavad tekstid. Teise keele või kliendi sõnastuse annab opts.texts (js/site/game-options.js).
  const TEXTS = {
    sound: 'Heli', level: 'Tase', moves: 'Käike', points: 'punkti', best: 'Rekord', foil: 'Kuldpaber', kind: 'Liik {n}',
    goals: 'Taseme eesmärgid', board: 'Kolm ritta mängulaud', pct: '−{n}%',
    toNext: '{n} punkti veel, siis\u00a0{p}', allDone: 'Suurim soodustus on käes', take: 'Võta kood {p}',
    code: 'Sooduskood', noCode: 'Esimene kood tuleb {n} punktiga', copy: 'Kopeeri', copied: 'Kopeeritud', copyFail: 'Vali kood käsitsi', shop: 'Kasuta poes',
    levelDone: 'Tase {n} läbitud', bonus: 'Järelejäänud käikude lisa: +{n} punkti', next: 'Järgmine tase', claim: 'Võta kood',
    lost: 'Käigud said otsa', missing: 'Tasemel {n} jäi puudu: {list}', extra: 'Veel {n} käiku', retry: 'Proovi uuesti',
    good: 'Kena töö', over: 'Mäng läbi', gotCode: 'Kood on käes', newBest: 'Sinu rekord, tase {n}', bestIs: 'Rekord {b}, tase {n}',
    submit: 'Saada kood endale', toBoard: 'Edetabel', resume: 'Mängi edasi', again: 'Veel üks kord',
    shuffled: 'Segasin laua ümber', finale: 'Järelejäänud käigud', tip: 'Tee rida kuldpaberi peal, siis paber kaob',
    newLagrits: 'Uus komm: lagrits. Iga rida annab ühe käigu juurde', newHapu: 'Uus komm: hapu mari. Iga rida annab topeltpunktid',
    plusMove: 'Käike +{n}'
  };

  const DEFAULT_GOALS = [
    { score: 2500, pct: 10 },
    { score: 8000, pct: 15 },
    { score: 16000, pct: 20 }
  ];

  const SWAP_MS = 160;
  const BAD_SWAP_MS = 260;
  const POP_MS = 230;
  const BURST_MS = 640;         // puru ja tilgad lendavad edasi ka siis, kui uued kommid juba kukuvad
  const FALL_MS_PER_CELL = 60;
  const BOUNCE_MS = 90;
  const CONVERT_MS = 110;       // üks järelejäänud käik muutub triibuliseks
  const FINALE_SPEED = 0.72;    // lõpuplahvatused käivad kiiremini kui tavaline käik
  const HINT_DELAY_MS = 6000;
  const EXTRA_MOVES = 5;        // lisakäigud, üks kord mängu jooksul

  // Kommi materjal: w = võnke kiirus, z = summutus, amp = kui palju vajub, bend = kui tugevalt külgsuunas reageerib.
  // Külgliikumine jaguneb: flex = paindub, rock = kiigub või veereb. pulse = kui palju keha paisub, push = kui kergelt naaber nihutab.
  const HARD = { w: 46, z: 0.4, amp: 0.1, bend: 0.1, flex: 0, rock: 0, pulse: 0, push: 0.5 };
  const MATERIALS = [
    HARD,                                                                              // vahvel
    { w: 24, z: 0.3, amp: 0.1, bend: 0.5, flex: 0, rock: 1.1, pulse: 0, push: 0.9 },   // piparmünt: kõva, veereb paigal
    { w: 52, z: 0.5, amp: 0.07, bend: 0, flex: 0, rock: 0, pulse: 0, push: 0.35 },     // šokolaad: peaaegu ei liigu
    { w: 31, z: 0.24, amp: 0.2, bend: 0.4, flex: 0.35, rock: 0.9, pulse: 0, push: 1 }, // pralinee: paber lehvib
    { w: 27, z: 0.27, amp: 0.5, bend: 0.3, flex: 0.8, rock: 0.2, pulse: 1.3, push: 0.8 },  // iiris: sitke, pulseerib
    { w: 20, z: 0.24, amp: 0.36, bend: 0.5, flex: 0.45, rock: 0.75, pulse: 0.5, push: 0.9 }, // apelsinilõik: kiigub kaarel
    { w: 18, z: 0.19, amp: 0.6, bend: 0.62, flex: 1, rock: 0, pulse: 0.8, push: 0.8 }, // pirn: kõige pehmem, õõtsub
    { w: 30, z: 0.34, amp: 0.32, bend: 0.45, flex: 0.25, rock: 0.9, pulse: 0, push: 0.7 }, // lagrits: sitke rull, veereb
    { w: 34, z: 0.15, amp: 0.38, bend: 0.3, flex: 0.6, rock: 0.4, pulse: 0.9, push: 0.8 } // vaarikas: pehme tarretis, väriseb
  ];
  // Põrge maandumisel: kõva komm põrkab, sitke karamell jääb kleepuma
  const HOP = [0.6, 0.9, 0.5, 0.7, 0.25, 0.5, 0.6, 0.5, 0.75];
  const SOFT_AXES = ['sq', 'be', 'ox', 'oy'];
  const SOFT_MAX = { sq: 0.42, be: 0.34, ox: 0.5, oy: 0.5 };

  /**
   * Pehmed kommid: igal ruudul on neli vedru (sq = venimine, be = paindumine, ox ja oy = nihe ruutudes).
   */
  function createSoft() {
    const cells = new Array(ROWS * COLS);
    const fresh = function () {
      return { on: false, mat: HARD, sq: 0, be: 0, ox: 0, oy: 0, vsq: 0, vbe: 0, vox: 0, voy: 0 };
    };
    const clear = function () { for (let i = 0; i < cells.length; i += 1) cells[i] = fresh(); };
    clear();
    return {
      at: function (r, c) { return cells[r * COLS + c]; },
      clear: clear,
      reset: function (r, c) { cells[r * COLS + c] = fresh(); },
      swap: function (a, b) {
        const i = a.r * COLS + a.c;
        const j = b.r * COLS + b.c;
        const tmp = cells[i];
        cells[i] = cells[j];
        cells[j] = tmp;
      },
      // Tõuge: size on soovitud hälve, kiirus arvutatakse materjali järgi
      kick: function (r, c, piece, axis, size) {
        if (!piece || r < 0 || r >= ROWS || c < 0 || c >= COLS) return;
        const s = cells[r * COLS + c];
        s.mat = MATERIALS[piece.kind] || HARD;
        const k = axis === 'sq' ? s.mat.amp : axis === 'be' ? s.mat.bend : s.mat.push * 0.7;
        s['v' + axis] += size * k * s.mat.w;
        s.on = true;
      },
      step: function (dt) {
        let any = false;
        const n = Math.max(1, Math.ceil(dt / 0.005));
        const h = dt / n;
        for (let i = 0; i < cells.length; i += 1) {
          const s = cells[i];
          if (!s.on) continue;
          let energy = 0;
          for (let a = 0; a < SOFT_AXES.length; a += 1) {
            const k = SOFT_AXES[a];
            const move = a > 1;
            const w = move ? 30 : s.mat.w;
            const z = move ? 0.42 : s.mat.z;
            for (let j = 0; j < n; j += 1) {
              s['v' + k] += (-w * w * s[k] - 2 * z * w * s['v' + k]) * h;
              s[k] += s['v' + k] * h;
            }
            if (Math.abs(s[k]) > SOFT_MAX[k]) {
              s[k] = Math.sign(s[k]) * SOFT_MAX[k];
              s['v' + k] *= 0.4;
            }
            energy += Math.abs(s[k]) + Math.abs(s['v' + k]) / w;
          }
          if (energy < 0.006) cells[i] = fresh();
          else any = true;
        }
        return any;
      }
    };
  }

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

  // Tulemuskaardi ajal salvestatud koht: tase, kust pärast lehe uuesti avamist jätkata
  function restoreResume(saved, levels) {
    const a = saved && saved.resume;
    if (!a || typeof a !== 'object') return null;
    const num = function (v) { return Math.max(0, Math.floor(Number(v) || 0)); };
    const lvl = num(a.level);
    if (lvl < 1 || lvl > levels.length) return null;
    const state = Engine.createLevel(lvl, undefined, levels);
    return {
      levelState: state,
      initialSeed: lvl === 1 ? state.seed : (num(a.initialSeed) || state.seed),
      level1Score: lvl === 1 ? 0 : num(a.level1Score),
      baseScore: num(a.baseScore),
      bestChain: num(a.sessionBestChain),
      elapsedSec: num(a.elapsedSec)
    };
  }

  function restoreActive(saved, levels) {
    if (!saved || !saved.active || typeof saved.active !== 'object') return null;
    const a = saved.active;
    const lvl = Math.floor(Number(a.level) || 0);
    if (lvl < 1 || lvl > levels.length) return null;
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

    const base = Engine.createLevel(lvl, a.seed || 1, levels);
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
      kinds: base.kinds,
      seed: (Number(a.seed) >>> 0) || base.seed,
      rng: (Number(a.rng) >>> 0) || base.rng,
      cols: COLS,
      rows: ROWS,
      moves: Math.max(0, Math.min(99, Math.floor(Number(a.moves) || 0))),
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
      initialSeed: (Number(a.initialSeed) >>> 0) || state.seed,
      level1Score: a.level1Score != null ? Math.max(0, Math.floor(Number(a.level1Score) || 0)) : null,
      baseScore: Math.max(0, Math.floor(Number(a.baseScore) || 0)),
      bestChain: Math.max(state.bestChain, Math.floor(Number(a.sessionBestChain) || 0)),
      elapsedSec: Math.max(0, Math.floor(Number(a.elapsedSec) || 0))
    };
  }

  function mount(target, options) {
    const host = Core.resolveContainer(target);
    if (!host) return null;

    const opts = options || {};
    const texts = Object.assign({}, TEXTS, opts.texts);
    const tx = function (key, vars) {
      return String(texts[key]).replace(/\{(\w+)\}/g, function (m, k) { return vars && vars[k] != null ? vars[k] : m; });
    };
    const pctText = function (n) { return tx('pct', { n: n }); };
    const short = opts.length === 'short';
    const levels = short ? Engine.SHORT_LEVELS : Engine.LEVELS;
    const calm = Core.prefersReducedMotion();
    const title = opts.title || 'Kolm ritta';
    const prefix = opts.codePrefix || 'KOMM';
    const names = Array.isArray(opts.names) && opts.names.length >= 6 ? opts.names : DEFAULT_NAMES;
    const goals = normalizeGoals(opts.goals);
    const storageKey = opts.storageKey || (STORAGE_KEY + (short ? '_short' : ''));
    const hasExplicitSeed = opts.seed != null && opts.seed !== '';
    const Challenge = AdModules.Challenge || null;
    const ctrl = Challenge ? Challenge.connect({
      host: host,
      module: 'match-game',
      game: 'match',
      opts: opts
    }) : null;

    const theme = Object.assign({}, AdModules.MatchThemeKomm.create({ base: opts.assetBase, sheet: opts.sheet }), opts.theme || {});

    let dead = false;
    let bestScore = 0;
    let baseScore = 0;          // eelmiste tasemete kogusumma
    let sessionBestChain = 0;
    let completed = false;
    let savedElapsed = 0;
    let startedAt = Date.now();
    let levelState = null;
    let initialSeed = 1;
    let level1Score = 0;
    let level1Locked = false;   // lisakäigud ei lähe sõbrale saadetava väljakutse tulemusse
    let earnedPct = 0;          // kord teenitud soodustus jääb alles ka taset uuesti proovides
    let extraUsed = false;
    let started = false;
    let claimPending = false;
    let shown = null;           // päise arvud animatsiooni ajal, muidu null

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
    let bursts = [];            // laiali lendav puru: { x, y, kind, start }
    const soft = createSoft();
    let softAt = 0;
    let softOn = false;
    let idleTimer = 0;
    let themeReady = false;

    // Loe localStorage
    const stored = readStorage(storageKey);
    if (stored) {
      bestScore = Math.max(0, Math.floor(Number(stored.bestScore) || 0));
    }
    if (!hasExplicitSeed && !(ctrl && ctrl.isActive) && stored) {
      const restored = restoreActive(stored, levels) || restoreResume(stored, levels);
      if (restored) {
        const from = stored.active || stored.resume;
        const pct = Math.floor(Number(from.earnedPct) || 0);
        if (goals.some(function (g) { return g.pct === pct; })) earnedPct = pct;
        extraUsed = from.extraUsed === true;
        level1Locked = from.level1Locked === true && restored.levelState.level === 1;
        started = true;
        levelState = restored.levelState;
        initialSeed = restored.initialSeed || levelState.seed;
        level1Score = restored.level1Score != null
          ? restored.level1Score
          : (levelState.level === 1 ? levelState.score : restored.baseScore);
        baseScore = restored.baseScore;
        sessionBestChain = restored.bestChain;
        savedElapsed = restored.elapsedSec;
      }
    }
    if (!levelState) {
      levelState = Engine.createLevel(1, ctrl ? ctrl.initialSeed(hasExplicitSeed, opts.seed) : (hasExplicitSeed ? opts.seed : undefined), levels);
      initialSeed = levelState.seed;
      level1Score = 0;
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
              '<button type="button" class="mt-sound" data-mt-sound aria-label="' + esc(tx('sound')) + '" title="' + esc(tx('sound')) + '">' + soundIcon() + '</button>' +
            '</div>' +
            '<div class="mt-meta">' +
              '<span class="mt-pill">' + esc(tx('level')) + ' <strong data-mt-level>1</strong> / ' + (ctrl && ctrl.isActive ? 1 : levels.length) + '</span>' +
              '<span class="mt-pill">' + esc(tx('moves')) + ' <strong data-mt-moves>0</strong></span>' +
              '<span class="mt-pill mt-pill--score" aria-live="polite"><strong data-mt-score>0</strong> ' + esc(tx('points')) + '</span>' +
              '<p class="ch-status" data-challenge-status hidden></p>' +
              '<span class="mt-pill">' + esc(tx('best')) + ' <strong data-mt-best>0</strong></span>' +
            '</div>' +
            '<div class="mt-targets" data-mt-targets aria-label="' + esc(tx('goals')) + '"></div>' +
            '<div class="mt-bar" data-mt-bar>' +
              '<div class="mt-bar__track"><div class="mt-bar__fill" data-mt-fill style="width:0%"></div>' + goals.map(function (g, n) {
                return n < goals.length - 1 ? '<i style="left:' + (g.score / goals[goals.length - 1].score * 100) + '%"></i>' : '';
              }).join('') + '</div>' +
              '<span class="mt-bar__label" data-mt-bar-label></span>' +
            '</div>' +
            '<button type="button" class="mt-claim" data-mt-claim hidden></button>' +
          '</header>' +
          '<div class="mt-stage" data-mt-stage>' +
            '<canvas class="mt-canvas" data-mt-canvas aria-label="' + esc(tx('board')) + '"></canvas>' +
            '<p class="mt-tip" data-mt-tip role="status" hidden></p>' +
          '</div>' +
        '</div>' +
        '<div class="mt-over" data-mt-over hidden></div>' +
      '</div>';

    const root = host.firstElementChild;
    const paintSheet = function () { if (theme.sheetUrl) root.style.setProperty('--sheet', 'url("' + theme.sheetUrl + '")'); };
    paintSheet();
    const q = function (name) { return root.querySelector('[data-mt-' + name + ']'); };
    const canvas = q('canvas');
    const tipEl = q('tip');
    const tipSeen = Object.create(null);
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
    const challengeStatusEl = root.querySelector('[data-challenge-status]');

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

    function currentChallengeScore() {
      return levelState.level === 1 && !level1Locked ? levelState.score : level1Score;
    }

    function syncLevel1() {
      if (levelState.level === 1 && !level1Locked) level1Score = levelState.score;
    }

    function updateEarned() {
      const pct = calcRewardPct(currentTotalScore(), goals);
      if (pct <= earnedPct) return;
      earnedPct = pct;
      Core.emit(host, 'code', {
        module: 'match-game',
        rewardCode: prefix + pct,
        score: currentTotalScore(),
        level: levelState.level
      }, opts.onCode);
    }

    function getState() {
      const total = currentTotalScore();
      const pct = Math.max(earnedPct, calcRewardPct(total, goals));
      return {
        module: 'match-game',
        seed: initialSeed,
        score: total,
        challengeScore: currentChallengeScore(),
        level: levelState.level,
        moves: levelState.moves,
        bestChain: Math.max(sessionBestChain, levelState.bestChain),
        elapsedSec: getElapsedSec(),
        completed: completed,
        rewardCode: pct ? prefix + pct : ''
      };
    }

    function persist() {
      syncLevel1();
      const total = currentTotalScore();
      if (total > bestScore) bestScore = total;
      if (ctrl && ctrl.isActive) return;
      const won = Engine.isWon(levelState);
      const isActive = !completed && !won && !Engine.isLost(levelState);
      const payload = {
        bestScore: bestScore,
        active: isActive ? {
          level: levelState.level,
          seed: levelState.seed,
          initialSeed: initialSeed,
          level1Score: level1Score,
          rng: levelState.rng,
          moves: levelState.moves,
          levelScore: levelState.score,
          bestChain: levelState.bestChain,
          sessionBestChain: Math.max(sessionBestChain, levelState.bestChain),
          baseScore: baseScore,
          targetRem: levelState.targets.map(function (t) { return t.remaining; }),
          jelly: levelState.jelly,
          board: levelState.board,
          earnedPct: earnedPct,
          extraUsed: extraUsed,
          level1Locked: level1Locked,
          elapsedSec: getElapsedSec()
        } : null,
        resume: !isActive && !completed ? {
          level: levelState.level + (won ? 1 : 0),
          baseScore: baseScore + (won ? levelState.score : 0),
          initialSeed: initialSeed,
          level1Score: level1Score,
          sessionBestChain: Math.max(sessionBestChain, levelState.bestChain),
          earnedPct: earnedPct,
          extraUsed: extraUsed,
          elapsedSec: getElapsedSec()
        } : null
      };
      writeStorage(storageKey, payload);
    }

    function paintHeader() {
      const total = shown ? shown.score : currentTotalScore();
      const targets = shown ? shown.targets : levelState.targets;
      const jellyLeft = shown ? shown.jelly : levelState.jellyRemaining;
      if (total > bestScore) bestScore = total;
      levelEl.textContent = String(levelState.level);
      movesEl.textContent = String(shown && shown.moves != null ? shown.moves : levelState.moves);
      scoreEl.textContent = String(total);
      bestEl.textContent = String(bestScore);

      // Eesmärgid
      let tHtml = '';
      for (let i = 0; i < targets.length; i += 1) {
        const t = targets[i];
        const done = t.remaining <= 0;
        const label = names[t.kind - 1] || tx('kind', { n: t.kind });
        tHtml +=
          '<span class="mt-target' + (done ? ' is-done' : '') + '">' +
            '<i class="mt-swatch" data-k="' + t.kind + '"></i>' +
            '<span class="mt-target__name">' + esc(label) + '</span>' +
            '<strong>' + (done ? '✓' : t.remaining) + '</strong>' +
          '</span>';
      }
      if (levelState.jellyTotal > 0) {
        const jDone = jellyLeft <= 0;
        tHtml +=
          '<span class="mt-target mt-target--jelly' + (jDone ? ' is-done' : '') + '">' +
            '<i class="mt-swatch mt-swatch--jelly"></i>' +
            '<span class="mt-target__name">' + esc(tx('foil')) + '</span>' +
            '<strong>' + (jDone ? '✓' : jellyLeft) + '</strong>' +
          '</span>';
      }
      targetsEl.innerHTML = tHtml;

      // Soodustuse riba
      let nextGoal = null;
      for (let i = 0; i < goals.length; i += 1) {
        if (total < goals[i].score && goals[i].pct > (shown ? shown.pct : earnedPct)) {
          nextGoal = goals[i];
          break;
        }
      }
      const topScore = goals[goals.length - 1].score;
      const pctFill = Math.max(0, Math.min(100, Math.round((total / topScore) * 100)));
      fillEl.style.width = pctFill + '%';
      barLabelEl.textContent = nextGoal
        ? tx('toNext', { n: nextGoal.score - total, p: pctText(nextGoal.pct) })
        : tx('allDone');

      // Animatsiooni ajal ei näita nupp koodi enne, kui punktid on päises käes
      const pct = shown ? Math.max(shown.pct, calcRewardPct(total, goals)) : Math.max(earnedPct, calcRewardPct(total, goals));
      claimEl.hidden = !pct || completed;
      claimEl.textContent = tx('take', { p: pctText(pct) });
      syncLevel1();
      if (ctrl) {
        const hasMoved = levelState.moves < levelState.maxMoves || total > 0;
        ctrl.updateStatusEl(challengeStatusEl, total, hasMoved);
      }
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

    function codeHtml(code) {
      if (!code) return '<p class="mt-card__code mt-card__code--none">' + esc(tx('noCode', { n: goals[0].score })) + '</p>';
      return '<p class="mt-card__code">' + esc(tx('code')) + ' <strong>' + esc(code) + '</strong>' +
        '<button type="button" class="mt-copy" data-mt-copy>' + esc(tx('copy')) + '</button></p>' +
        (opts.shopUrl ? '<a class="mt-shop" data-mt-shop href="' + esc(opts.shopUrl) + '" target="_blank" rel="noopener">' + esc(tx('shop')) + '</a>' : '');
    }

    function missingText() {
      const out = levelState.targets.filter(function (t) { return t.remaining > 0; }).map(function (t) {
        return (names[t.kind - 1] || tx('kind', { n: t.kind })) + ' ' + t.remaining;
      });
      if (levelState.jellyRemaining > 0) out.push(tx('foil') + ' ' + levelState.jellyRemaining);
      return out.join(', ');
    }

    function focusMain() {
      const first = overEl.querySelector('.mt-card__actions button');
      if (first) first.focus({ preventScroll: true });
    }

    function renderLevelCard(bonus) {
      const r = getState();
      const hasNext = levelState.level < levels.length;
      if (!hasNext) {
        renderFinalCard(false);
        return;
      }
      overEl.hidden = false;
      overEl.innerHTML =
        '<div class="mt-card" role="dialog" aria-label="' + esc(tx('levelDone', { n: levelState.level })) + '">' +
          '<h4>' + esc(tx('levelDone', { n: levelState.level })) + '</h4>' +
          '<p class="mt-card__stat"><strong>' + r.score + '</strong> ' + esc(tx('points')) + '</p>' +
          (bonus > 0 ? '<p class="mt-card__meta">' + esc(tx('bonus', { n: bonus })) + '</p>' : '') +
          codeHtml(r.rewardCode) +
          '<div class="mt-card__actions">' +
            '<button type="button" data-mt-next>' + esc(tx('next')) + '</button>' +
            (r.rewardCode ? '<button type="button" data-mt-claim-card>' + esc(tx('claim')) + '</button>' : '') +
          '</div>' +
        '</div>';
      focusMain();
    }

    function renderLossCard() {
      const r = getState();
      overEl.hidden = false;
      overEl.innerHTML =
        '<div class="mt-card" role="dialog" aria-label="' + esc(tx('lost')) + '">' +
          '<h4>' + esc(tx('lost')) + '</h4>' +
          '<p class="mt-card__stat"><strong>' + r.score + '</strong> ' + esc(tx('points')) + '</p>' +
          '<p class="mt-card__meta">' + esc(tx('missing', { n: levelState.level, list: missingText() })) + '</p>' +
          codeHtml(r.rewardCode) +
          '<div class="mt-card__actions">' +
            (extraUsed ? '' : '<button type="button" data-mt-extra>' + esc(tx('extra', { n: EXTRA_MOVES })) + '</button>') +
            (r.rewardCode ? '<button type="button" data-mt-claim-card>' + esc(tx('claim')) + '</button>' : '') +
            (ctrl ? ctrl.shareButtonHtml() : '') +
            '<button type="button" data-mt-retry>' + esc(tx('retry')) + '</button>' +
            (ctrl ? ctrl.fallbackHtml() : '') +
          '</div>' +
        '</div>';
      focusMain();
    }

    function renderFinalCard(paused) {
      const r = getState();
      const defaultHeading = r.rewardCode ? tx('good') : tx('over');
      const heading = paused ? tx('gotCode') : (ctrl ? ctrl.cardHeading(r.score, defaultHeading) : defaultHeading);
      overEl.hidden = false;
      overEl.innerHTML =
        '<div class="mt-card" role="dialog" aria-label="' + esc(paused ? tx('code') : tx('over')) + '">' +
          '<h4>' + esc(heading) + '</h4>' +
          '<p class="mt-card__stat"><strong>' + r.score + '</strong> ' + esc(tx('points')) + '</p>' +
          '<p class="mt-card__meta">' + esc(r.score >= bestScore && r.score > 0 ? tx('newBest', { n: r.level }) : tx('bestIs', { b: bestScore, n: r.level })) + '</p>' +
          (!paused && ctrl ? ctrl.verdictHtml(r.score) : '') +
          codeHtml(r.rewardCode) +
          '<div class="mt-card__actions">' +
            '<button type="button" data-mt-submit>' + esc(r.rewardCode ? tx('submit') : tx('toBoard')) + '</button>' +
            (!paused && ctrl ? ctrl.shareButtonHtml() : '') +
            (paused ? '<button type="button" data-mt-resume>' + esc(tx('resume')) + '</button>' : '') +
            '<button type="button" data-mt-again>' + esc(tx('again')) + '</button>' +
            (!paused && ctrl ? ctrl.fallbackHtml() : '') +
          '</div>' +
        '</div>';
      focusMain();
    }

    function finishWin(bonus) {
      anim = null;
      bursts = [];
      shown = null;
      claimPending = false;
      viewBoard = cloneBoard(levelState.board);
      viewJelly = cloneJelly(levelState.jelly);
      renderFrame(performance.now());
      paintHeader();
      sound('win');

      if ((ctrl && ctrl.isActive) || levelState.level >= levels.length) {
        savedElapsed = getElapsedSec();
        completed = true;
        persist();
        if (ctrl) ctrl.finish(currentTotalScore());
        renderFinalCard(false);
        Core.emit(host, 'complete', getState(), opts.onComplete);
      } else {
        persist();
        renderLevelCard(bonus);
      }
    }

    // Järelejäänud käigud muutuvad triibulisteks kommideks ja plahvatavad ükshaaval. Puudutus jätab vahele.
    function playFinale(fin, before) {
      shown = before;
      paintHeader();
      claimEl.hidden = true;
      const now = performance.now();
      floaters.push({ x: cssW / 2, y: box.y + box.size * ROWS / 2, text: tx('finale'), start: now, dur: 1300 });
      anim = {
        phase: 'convert', phaseStart: now, phaseDur: CONVERT_MS,
        finale: true, bonus: fin.bonus, converted: fin.converted, convertedCount: 0,
        steps: fin.steps, stepIndex: 0
      };
      ensureLoop();
    }

    function handleLevelEnd(immediate) {
      clearHintTimer();
      selected = null;
      if (Engine.isWon(levelState)) {
        const left = levelState.moves;
        const before = { score: currentTotalScore(), moves: left, pct: earnedPct, jelly: 0, targets: levelState.targets.slice() };
        const fin = Engine.finale(levelState);
        const bonus = fin.bonus;
        if (bonus > 0) {
          syncLevel1();
          Core.emit(host, 'scorechange', {
            module: 'match-game',
            score: currentTotalScore(),
            delta: bonus
          }, opts.onScoreChange);
        }
        if (levelState.bestChain > sessionBestChain) sessionBestChain = levelState.bestChain;
        updateEarned();
        // Salvestan enne animatsiooni, et lehe sulgemine järgmist taset ei kaotaks
        persist();
        if (fin.steps.length && !calm && !immediate) playFinale(fin, before);
        else finishWin(bonus);
      } else if (Engine.isLost(levelState)) {
        if (ctrl && ctrl.isActive) {
          savedElapsed = getElapsedSec();
          completed = true;
          persist();
          paintHeader();
          sound('miss');
          ctrl.finish(currentTotalScore());
          renderFinalCard(false);
          Core.emit(host, 'complete', getState(), opts.onComplete);
        } else {
          persist();
          paintHeader();
          sound('miss');
          renderLossCard();
        }
      } else {
        persist();
        if (claimPending) renderFinalCard(true);
        else scheduleHint();
      }
      claimPending = false;
    }

    // Punktid on seda värvi, mida kadus kõige rohkem
    function mainKind(removed) {
      const n = new Array(Engine.KINDS + 1).fill(0);
      let best = 0;
      for (let i = 0; i < removed.length; i += 1) {
        const k = removed[i].kind;
        n[k] += 1;
        if (k && n[k] > n[best]) best = k;
      }
      return best;
    }

    function startStepPhasePop(now) {
      const step = anim.steps[anim.stepIndex];
      anim.phase = 'pop';
      anim.phaseStart = now;
      anim.phaseDur = POP_MS * (anim.finale ? FINALE_SPEED : 1);
      anim.removedMap = Object.create(null);
      for (let i = 0; i < step.removed.length; i += 1) {
        const rem = step.removed[i];
        anim.removedMap[rem.r * COLS + rem.c] = rem;
      }
      sound('match', anim.finale ? Math.min(8, anim.stepIndex + 1) : step.chain);

      shown.score += step.gained;
      for (let i = 0; i < step.removed.length; i += 1) {
        for (let j = 0; j < shown.targets.length; j += 1) {
          const t = shown.targets[j];
          if (t.kind === step.removed[i].kind && t.remaining > 0) t.remaining -= 1;
        }
      }
      shown.jelly -= step.jelly.length;
      if (step.extraMoves) shown.moves += step.extraMoves;
      paintHeader();

      if (!calm) {
        for (let i = 0; i < step.removed.length; i += 1) {
          const rem = step.removed[i];
          const at = cellCenterPx(rem.r, rem.c);
          bursts.push({ x: at.x, y: at.y, kind: rem.kind, start: now + POP_MS * 0.25 });
          shove(rem.r, rem.c, 0.13, 1);
        }
        for (let i = 0; i < (step.effects || []).length; i += 1) {
          const ef = step.effects[i];
          if (ef.name === 'bomb') shove(ef.r, ef.c, 0.5, 3);
        }
      }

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
          kind: mainKind(step.removed),
          text: '+' + step.gained + (step.chain > 1 ? ' ×' + step.chain : ''),
          start: now,
          dur: 1050
        });
        if (step.extraMoves) {
          // Lagrits: käik juurde. Tekst tuleb punktide alla veidi hiljem
          floaters.push({
            x: pt.x,
            y: Math.min(box.y + box.size * (ROWS - 0.3), pt.y + box.size * 0.75),
            kind: Engine.LAGRITS,
            size: 0.72,
            text: tx('plusMove', { n: step.extraMoves }),
            start: now + 160,
            dur: 1350
          });
        }
      }
    }

    // Veerud hakkavad kukkuma veidi eri ajal, nii ei liigu laud ühe plokina
    function colDelay(c) {
      return calm || anim && anim.finale ? 0 : ((c * 5 + 2) % 7) * 11;
    }

    function startStepPhaseFall(now) {
      const step = anim.steps[anim.stepIndex];

      // Rakenda eemaldamine ja tarretise kadu vaatelauas
      for (let i = 0; i < step.removed.length; i += 1) {
        const rem = step.removed[i];
        viewBoard[rem.r][rem.c] = null;
        soft.reset(rem.r, rem.c);
      }
      for (let i = 0; i < step.jelly.length; i += 1) {
        const jrc = step.jelly[i];
        viewJelly[jrc[0]][jrc[1]] = 0;
      }
      for (let i = 0; i < step.created.length; i += 1) {
        const cr = step.created[i];
        viewBoard[cr.r][cr.c] = { kind: cr.kind, type: cr.type };
        kick(cr.r, cr.c, 'sq', 0.3);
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
        soft.reset(f.from[0], f.from[1]);
        moving.push({
          fromR: f.from[0],
          toR: f.to[0],
          c: f.to[1],
          kind: f.kind,
          type: f.type,
          delay: colDelay(f.to[1]),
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
          delay: colDelay(sp.c),
          dur: Math.max(90, dist * FALL_MS_PER_CELL)
        });
        destMap[sp.r * COLS + sp.c] = true;
      }

      anim.phase = 'fall';
      anim.phaseStart = now;
      let maxEnd = Math.max(90, maxDist * FALL_MS_PER_CELL);
      for (let i = 0; i < moving.length; i += 1) maxEnd = Math.max(maxEnd, moving[i].dur + moving[i].delay);
      anim.phaseDur = (maxEnd + BOUNCE_MS) * (anim.finale ? FINALE_SPEED : 1);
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

    // Laud ja ruudud muutuvad harva: hoian neid eraldi lõuendil ja joonistan uuesti ainult siis, kui kuldpaber kaob või mõõt muutub
    let boardCanvas = null;
    let boardKey = '';
    function paintBoard(target) {
      theme.drawBack(target, cssW, cssH, box);
      for (let r = 0; r < ROWS; r += 1) {
        for (let c = 0; c < COLS; c += 1) {
          const pt = cellCenterPx(r, c);
          theme.drawCell(target, pt.x, pt.y, box.size, { r: r, c: c, jelly: viewJelly[r][c] });
        }
      }
    }
    function drawBoard() {
      const t = ctx.getTransform ? ctx.getTransform() : null;
      if (!t || !themeReady) {
        paintBoard(ctx);
        return;
      }
      const key = [canvas.width, canvas.height, box.x, box.y, box.size, viewJelly.join('|')].join(';');
      if (key !== boardKey) {
        boardKey = key;
        boardCanvas = boardCanvas || document.createElement('canvas');
        boardCanvas.width = canvas.width;
        boardCanvas.height = canvas.height;
        const bctx = boardCanvas.getContext('2d');
        bctx.setTransform(t.a, 0, 0, t.d, 0, 0);
        paintBoard(bctx);
      }
      ctx._mtScale = t.a;
      ctx.clearRect(0, 0, cssW, cssH);
      ctx.drawImage(boardCanvas, 0, 0, cssW, cssH);
    }

    function stepSoft(now) {
      const dt = softAt ? Math.min(0.034, Math.max(0, (now - softAt) / 1000)) : 0;
      softAt = now;
      softOn = calm ? false : soft.step(dt);
    }

    function kick(r, c, axis, size) {
      if (calm || r < 0 || r >= ROWS || c < 0 || c >= COLS) return;
      soft.kick(r, c, viewBoard[r][c], axis, size);
      softOn = true;
    }

    // Plahvatus lükkab naabreid endast eemale
    function shove(r, c, power, reach) {
      for (let dr = -reach; dr <= reach; dr += 1) {
        for (let dc = -reach; dc <= reach; dc += 1) {
          const d = Math.hypot(dr, dc);
          if (!d || d > reach + 0.3) continue;
          const f = power / d;
          kick(r + dr, c + dc, 'be', dc / d * f);
          kick(r + dr, c + dc, 'ox', dc / d * f * 0.45);
          kick(r + dr, c + dc, 'oy', dr / d * f * 0.45);
          kick(r + dr, c + dc, 'sq', (Math.abs(dc) > Math.abs(dr) ? 1 : -1) * f * 0.6);
        }
      }
    }

    function drawAt(piece, r, c, x, y, extra) {
      const s = soft.at(r, c);
      const st = {
        sq: s.sq,
        bend: s.be * s.mat.flex,
        bulge: s.on ? Math.max(-0.1, Math.min(0.1, s.vsq / s.mat.w * 0.3 * s.mat.pulse)) : 0,
        rotation: s.be * s.mat.rock + (extra && extra.rotation || 0)
      };
      theme.drawPiece(ctx, piece.kind, piece.type, x + s.ox * box.size, y + s.oy * box.size, box.size, extra ? Object.assign({}, extra, st, extra.sq != null ? { sq: extra.sq } : null) : st);
    }

    function renderFrame(now) {
      if (dead) return;
      drawBoard();

      // Klaviatuuri kursor
      if (showKbCursor && !anim && overEl.hidden) {
        const kpt = cellCenterPx(kbCursor.r, kbCursor.c);
        ctx.save();
        ctx.strokeStyle = '#fff';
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
        // Pehme liikumine, lõpus ületab sihtkohta veidi ja settib tagasi
        const xb = f - 1;
        const ease = calm ? f : 1 + 2.2 * xb * xb * xb + 1.2 * xb * xb;
        const arc = calm ? 0 : Math.sin(Math.PI * f) * box.size * 0.13;

        const a = anim.a;
        const b = anim.b;
        for (let r = 0; r < ROWS; r += 1) {
          for (let c = 0; c < COLS; c += 1) {
            if ((r === a.r && c === a.c) || (r === b.r && c === b.c)) continue;
            const piece = viewBoard[r][c];
            if (!piece) continue;
            const pt = cellCenterPx(r, c);
            drawAt(piece, r, c, pt.x, pt.y);
          }
        }
        const pa = viewBoard[a.r][a.c];
        const pb = viewBoard[b.r][b.c];
        const ptA = cellCenterPx(a.r, a.c);
        const ptB = cellCenterPx(b.r, b.c);
        // Liikumise ajal venib komm suuna järgi ja jääb ülaosaga maha
        const speed = calm ? 0 : Math.sin(Math.PI * p) * (anim.phase === 'badswap' && p > 0.5 ? -1 : 1);
        const dx = b.c - a.c;
        const dy = b.r - a.r;
        const lead = anim.lead || 0;
        const along = function (piece, sign) {
          const m = MATERIALS[piece.kind] || HARD;
          const lag = -sign * dx * speed * 0.24 * m.bend;
          return { sq: (dy ? 0.2 : -0.17) * Math.abs(speed) * m.amp, bend: lag * m.flex, rotation: lag * m.rock, bulge: 0 };
        };
        // Üks komm läheb teisest ümber: ühe kaar on üles, teisel alla
        const horiz = dy === 0;
        if (pb) {
          theme.drawPiece(ctx, pb.kind, pb.type, ptB.x + (ptA.x - ptB.x) * ease + (horiz ? 0 : -arc), ptB.y + (ptA.y - ptB.y) * ease + (horiz ? arc : 0), box.size, along(pb, -1));
        }
        if (pa) {
          // Lohistatud komm jätkab sealt, kuhu sõrm ta viis
          const go = anim.phase === 'badswap' && p >= 0.5 ? ease : lead + (1 - lead) * ease;
          theme.drawPiece(ctx, pa.kind, pa.type, ptA.x + (ptB.x - ptA.x) * go + (horiz ? 0 : arc), ptA.y + (ptB.y - ptA.y) * go + (horiz ? -arc : 0), box.size, along(pa, 1));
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
              // Komm tõmbub hetkeks kokku, paisub ja lõhkeb. Pehme komm läheb lapikuks, kõva kaob kiiremini.
              const m = MATERIALS[piece.kind] || HARD;
              const q = Math.max(0, (p - 0.3) / 0.7);
              const sc = p < 0.3 ? 1 + Math.sin(p / 0.3 * Math.PI) * 0.16 : Math.max(0, 1 - q * (0.5 + 0.45 * (1 - m.amp)));
              drawAt(piece, r, c, pt.x, pt.y, { scale: sc, alpha: 1 - q * q, sq: p < 0.3 ? 0.22 * m.amp * Math.sin(p / 0.3 * Math.PI * 2) : -0.5 * q * m.amp });
            } else {
              drawAt(piece, r, c, pt.x, pt.y);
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
            drawAt(piece, r, c, pt.x, pt.y);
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
          const m2 = MATERIALS[m.kind] || HARD;
          const el = elapsed - (m.delay || 0);
          const dist = m.toR - m.fromR;
          if (el < 0) {
            const p0 = cellCenterPx(m.fromR, m.c);
            theme.drawPiece(ctx, m.kind, m.type, p0.x, p0.y, box.size, {});
          } else if (el < m.dur) {
            const t = el / m.dur;
            // Raskusjõud (kiirenev kukkumine): kiirus kasvab, komm venib pikemaks, pehme rohkem
            const pt = cellCenterPx(m.fromR + dist * (t * t), m.c);
            theme.drawPiece(ctx, m.kind, m.type, pt.x, pt.y, box.size, calm ? {} : { sq: (0.05 + 0.16 * m2.amp) * Math.min(1, dist / 2.5) * t });
          } else {
            if (!m.landed) {
              m.landed = true;
              soft.reset(m.toR, m.c);
              if (!calm) {
                const hit = Math.min(1, 0.45 + dist * 0.12);
                soft.kick(m.toR, m.c, m, 'sq', -0.36 * hit);
                soft.kick(m.toR, m.c, m, 'be', ((m.c * 7 + m.toR * 3) % 5 - 2) * 0.05 * hit);
                // Põrge üles: vedru viib kommi tagasi kohale
                soft.kick(m.toR, m.c, m, 'oy', -0.5 * hit * (HOP[m.kind] || 0.6));
                // Maandumine müksab ka seda, kelle peale kukutakse
                kick(m.toR + 1, m.c, 'sq', -0.1 * hit);
                softOn = true;
              }
            }
            const pt = cellCenterPx(m.toR, m.c);
            drawAt(m, m.toR, m.c, pt.x, pt.y);
          }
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
            const held = drag && drag.follow && drag.cell.r === r && drag.cell.c === c;
            if (held) continue;
            drawAt(piece, r, c, pt.x, pt.y, { selected: sel, hint: hint, rotation: rot, scale: sc });
          }
        }
      }

      // Sõrme all olev komm on kõige peal
      if (!anim && drag && drag.follow && viewBoard[drag.cell.r][drag.cell.c]) {
        const pt = cellCenterPx(drag.cell.r, drag.cell.c);
        drawAt(viewBoard[drag.cell.r][drag.cell.c], drag.cell.r, drag.cell.c, pt.x, pt.y, { scale: 1.06 });
      }

      // Puru ja tilgad
      if (bursts.length > 0) {
        bursts = bursts.filter(function (b) { return now - b.start < BURST_MS; });
        for (let i = 0; i < bursts.length; i += 1) {
          const b = bursts[i];
          if (now >= b.start) theme.drawEffect(ctx, 'pop', b.x, b.y, box.size, (now - b.start) / BURST_MS, b);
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
          if (f.kind != null && theme.drawNumber) {
            const big = f.size || Math.min(1.5, 1 + Math.max(0, f.text.length - 3) * 0.06);
            const half = f.text.length * box.size * 0.2 * big;
            theme.drawNumber(ctx, f.text, Math.max(half + 6, Math.min(cssW - half - 6, f.x)), f.y - (1 - Math.pow(1 - p, 2)) * box.size * 0.75, box.size * 0.5 * big, p, f.kind, calm);
            continue;
          }
          ctx.save();
          ctx.globalAlpha = p < 0.65 ? 1 : (1 - p) / 0.35;
          ctx.font = '700 ' + Math.round(Math.max(14, box.size * 0.42)) + 'px Gabarito, sans-serif';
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
      stepSoft(now);

      if (anim) {
        const elapsed = now - anim.phaseStart;
        if (anim.phase === 'convert') {
          keepRunning = true;
          if (elapsed >= anim.phaseDur) {
            const cv = anim.converted[anim.convertedCount];
            if (cv) {
              viewBoard[cv.r][cv.c] = { kind: cv.kind, type: cv.type };
              kick(cv.r, cv.c, 'sq', 0.34);
              anim.convertedCount += 1;
              anim.phaseStart = now;
              shown.moves = Math.max(0, shown.moves - 1);
              movesEl.textContent = String(shown.moves);
              sound('flip');
              if (anim.convertedCount === anim.converted.length) anim.phaseDur = 420;
            } else {
              shown.moves = 0;
              startStepPhasePop(now);
            }
          }
        } else if (anim.phase === 'badswap') {
          if (elapsed >= anim.phaseDur) {
            const a = anim.a;
            const b = anim.b;
            anim = null;
            // Ei sobinud: mõlemad jäävad koju võnkuma
            kick(a.r, a.c, 'be', (b.c - a.c) * 0.3);
            kick(b.r, b.c, 'be', (a.c - b.c) * 0.2);
            kick(a.r, a.c, b.r !== a.r ? 'oy' : 'ox', (b.r - a.r || b.c - a.c) * 0.3);
            kick(b.r, b.c, b.r !== a.r ? 'oy' : 'ox', -(b.r - a.r || b.c - a.c) * 0.2);
            kick(a.r, a.c, 'sq', b.r !== a.r ? -0.26 : 0.16);
            kick(b.r, b.c, 'sq', b.r !== a.r ? -0.18 : 0.12);
            keepRunning = true;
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
            soft.reset(anim.a.r, anim.a.c);
            soft.reset(anim.b.r, anim.b.c);
            const dx = anim.b.c - anim.a.c;
            const dy = anim.b.r - anim.a.r;
            kick(anim.b.r, anim.b.c, 'be', dx * 0.34);
            kick(anim.a.r, anim.a.c, 'be', -dx * 0.34);
            kick(anim.b.r, anim.b.c, 'sq', dy ? -0.3 : 0.2);
            kick(anim.a.r, anim.a.c, 'sq', dy ? -0.3 : 0.2);
            // Järgmine komm samas suunas saab samuti müksu
            kick(anim.b.r + dy, anim.b.c + dx, 'be', dx * 0.16);
            kick(anim.b.r + dy, anim.b.c + dx, 'sq', dy ? -0.12 : 0.08);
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
            } else if (anim.finale) {
              finishWin(anim.bonus);
            } else {
              // Kõik sammud läbi: sünkrooni tegeliku lauaga (sh võimalik segamine)
              viewBoard = cloneBoard(levelState.board);
              viewJelly = cloneJelly(levelState.jelly);
              if (anim.shuffled) {
                floaters.push({ x: cssW / 2, y: box.y + box.size * ROWS / 2, text: tx('shuffled'), start: now, dur: 1700 });
              }
              anim = null;
              shown = null;
              paintHeader();
              handleLevelEnd();
            }
          } else {
            keepRunning = true;
          }
        }
      }

      renderFrame(now);

      if (softOn || bursts.length > 0 || floaters.length > 0 || (activeHint && !calm && !anim)) {
        keepRunning = true;
      }

      if (!keepRunning) softAt = 0;
      if (keepRunning && !dead) {
        rafId = window.requestAnimationFrame(tick);
      }
    }

    // Seisev laud ei jää külmunuks: aeg-ajalt väriseb mõni komm. Kõva komm peaaegu ei liigu, pehme rohkem.
    function idleWiggle() {
      idleTimer = 0;
      if (dead) return;
      idleTimer = setTimeout(idleWiggle, 1800 + Math.random() * 2200);
      if (calm || anim || drag || !overEl.hidden || document.hidden || !viewBoard) return;
      const rc = canvas.getBoundingClientRect();
      if (rc.bottom < 0 || rc.top > (window.innerHeight || 0)) return;
      for (let i = 0; i < 2; i += 1) {
        const r = Math.floor(Math.random() * ROWS);
        const c = Math.floor(Math.random() * COLS);
        const piece = viewBoard[r][c];
        if (!piece) continue;
        const dir = Math.random() < 0.5 ? -1 : 1;
        kick(r, c, 'sq', 0.16 * dir);
        kick(r, c, 'be', 0.14 * dir);
      }
      ensureLoop();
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

    function commitSwap(a, b, immediate, lead) {
      if (dead || completed || !overEl.hidden) return { ok: false, steps: [] };
      if (anim && !immediate) return { ok: false, steps: [] };
      if (!a || !b) return { ok: false, steps: [] };
      if (Math.abs(a.r - b.r) + Math.abs(a.c - b.c) !== 1) return { ok: false, steps: [] };

      clearHintTimer();
      tipEl.hidden = true;
      selected = null;

      const preBoard = cloneBoard(levelState.board);
      const preJelly = cloneJelly(levelState.jelly);
      const prevScore = currentTotalScore();
      const before = {
        moves: levelState.moves - 1,
        score: prevScore,
        pct: earnedPct,
        jelly: levelState.jellyRemaining,
        targets: levelState.targets.map(function (t) { return { kind: t.kind, remaining: t.remaining }; })
      };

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
            b: { r: b.r, c: b.c },
            lead: lead || 0
          };
          ensureLoop();
        }
        return res;
      }

      if (!started) {
        started = true;
        Core.emit(host, 'start', { module: 'match-game' }, opts.onStart);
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
      updateEarned();

      shown = calm || immediate ? null : before;
      paintHeader();

      if (calm || immediate) {
        anim = null;
        floaters = [];
        stopLoop();
        viewBoard = cloneBoard(levelState.board);
        viewJelly = cloneJelly(levelState.jelly);
        sound('match', res.steps.length);
        renderFrame(performance.now());
        handleLevelEnd(true);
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
        lead: lead || 0,
        steps: res.steps,
        shuffled: res.shuffled,
        stepIndex: 0
      };
      ensureLoop();
      return res;
    }

    // Uue kommi või kuldpaberi selgitus: igaüks korra mängu jooksul, kaob esimese puudutuse või klahviga
    function showTip() {
      if (!overEl.hidden) return;
      const has = function (kind) { return levelState.kinds.indexOf(kind) !== -1; };
      const list = [
        { key: 'newLagrits', on: has(Engine.LAGRITS), icon: 'data-k="' + Engine.LAGRITS + '"' },
        { key: 'newHapu', on: has(Engine.HAPU), icon: 'data-k="' + Engine.HAPU + '"' },
        { key: 'tip', on: levelState.jellyRemaining > 0, icon: '' }
      ];
      const next = list.find(function (t) { return t.on && !tipSeen[t.key]; });
      if (!next) return;
      tipSeen[next.key] = true;
      tipEl.innerHTML = '<span class="mt-swatch' + (next.icon ? '' : ' mt-swatch--jelly') + '" ' + next.icon + '></span><span>' + esc(tx(next.key)) + '</span>';
      tipEl.hidden = false;
    }

    // Uue laua tervitus: kommid vajuvad veidi ja võnguvad paigale
    function wakeBoard() {
      if (calm) return;
      for (let r = 0; r < ROWS; r += 1) {
        for (let c = 0; c < COLS; c += 1) {
          kick(r, c, 'sq', -0.16 - ((r * 5 + c * 3) % 4) * 0.04);
          kick(r, c, 'be', ((r + c) % 2 ? 1 : -1) * 0.07);
        }
      }
      ensureLoop();
    }

    function startLevel(lvl, seed) {
      stopLoop();
      if (!idleTimer) idleTimer = setTimeout(idleWiggle, 2500);
      clearHintTimer();
      anim = null;
      shown = null;
      claimPending = false;
      bursts = [];
      drag = null;
      soft.clear();
      floaters = [];
      selected = null;
      overEl.hidden = true;
      overEl.innerHTML = '';
      const resolvedSeed = seed != null ? seed : (Challenge ? Challenge.createSeed() : undefined);
      levelState = Engine.createLevel(lvl, resolvedSeed, levels);
      if (lvl === 1) {
        initialSeed = levelState.seed;
        level1Score = 0;
        level1Locked = false;
      }
      viewBoard = cloneBoard(levelState.board);
      viewJelly = cloneJelly(levelState.jelly);
      persist();
      paintHeader();
      renderFrame(performance.now());
      scheduleHint();
      tipEl.hidden = true;
      showTip();
      wakeBoard();
    }

    function addMoves() {
      if (extraUsed || !Engine.isLost(levelState) || (ctrl && ctrl.isActive)) return;
      extraUsed = true;
      if (levelState.level === 1) {
        syncLevel1();
        level1Locked = true;
      }
      levelState.moves += EXTRA_MOVES;
      if (!Engine.hasMoves(levelState)) Engine.shuffle(levelState);
      viewBoard = cloneBoard(levelState.board);
      overEl.hidden = true;
      overEl.innerHTML = '';
      persist();
      paintHeader();
      renderFrame(performance.now());
      scheduleHint();
    }

    function copyCode(btn) {
      const code = getState().rewardCode;
      const ok = function () {
        btn.textContent = tx('copied');
        setTimeout(function () { btn.textContent = tx('copy'); }, 1800);
        Core.emit(host, 'codecopy', { module: 'match-game', rewardCode: code }, opts.onCodeCopy);
      };
      const fallback = function () {
        const area = document.createElement('textarea');
        area.value = code;
        area.style.cssText = 'position:fixed;opacity:0';
        document.body.appendChild(area);
        area.select();
        let done = false;
        try { done = document.execCommand('copy'); } catch (_) {}
        area.remove();
        if (done) ok();
        else btn.textContent = tx('copyFail');
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(ok, fallback);
      else fallback();
    }

    // Puute- ja hiirejuhtimine (lohistamine >= pool ruutu või kaks puudutust)
    function canvasPoint(ev) {
      const rect = canvas.getBoundingClientRect();
      return { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
    }

    function onPointerDown(ev) {
      if (!dead && anim && anim.finale) {
        ev.preventDefault();
        floaters = [];
        finishWin(anim.bonus);
        return;
      }
      if (dead || completed || !overEl.hidden || anim) return;
      if (ev.button !== 0 && ev.pointerType === 'mouse') return;

      const pt = canvasPoint(ev);
      const cell = cellFromPoint(pt.x, pt.y);
      if (!cell) return;

      ev.preventDefault();
      tipEl.hidden = true;
      showKbCursor = false;
      clearHintTimer();

      drag = {
        pointerId: ev.pointerId,
        startX: pt.x,
        startY: pt.y,
        cell: cell,
        swapped: false,
        follow: false
      };
      // Vajutus surub kommi kokku
      kick(cell.r, cell.c, 'sq', -0.2);
      if (softOn) ensureLoop();
      if (canvas.setPointerCapture) {
        try { canvas.setPointerCapture(ev.pointerId); } catch (_) {}
      }
    }

    // Komm läheb sõrmega kaasa, venib suuna järgi ja surub naabrit
    function followDrag(x, y) {
      if (calm || anim || !viewBoard[drag.cell.r][drag.cell.c]) return;
      const r = drag.cell.r;
      const c = drag.cell.c;
      const side = Math.abs(x) >= Math.abs(y);
      const d = side ? x : y;
      const nr = r + (side ? 0 : Math.sign(y));
      const nc = c + (side ? Math.sign(x) : 0);
      const open = nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS;
      const s = soft.at(r, c);
      const m = MATERIALS[viewBoard[r][c].kind] || HARD;
      const pull = open ? d : d * 0.35;
      const last = drag.pull || 0;
      drag.follow = Math.abs(d) > 0.04 || drag.follow;
      drag.pull = d;
      s.mat = m;
      s.on = true;
      s.ox = side ? pull : 0;
      s.oy = side ? 0 : pull;
      s.vox = s.voy = 0;
      s.be = side ? -d * 0.62 * m.bend : s.be * 0.6;
      s.sq = (side ? -0.35 : 0.5) * Math.abs(d) * m.amp;
      s.vbe = s.vsq = 0;
      if (open) {
        const push = Math.min(0.3, Math.abs(d - last) * 1.6);
        kick(nr, nc, 'be', side ? Math.sign(x) * push * 0.6 : 0);
        kick(nr, nc, 'sq', (side ? 1 : -1) * push * 0.6);
      }
      softOn = true;
      ensureLoop();
    }

    // Lahti lastud komm lendab koju tagasi ja võngub
    function letGo(cell) {
      const s = soft.at(cell.r, cell.c);
      if (calm || !s.on) return;
      s.vbe -= s.ox * 9;
      s.vsq -= Math.abs(s.oy) * 5;
      softOn = true;
      ensureLoop();
    }

    function onPointerMove(ev) {
      if (!drag || ev.pointerId !== drag.pointerId || drag.swapped) return;
      ev.preventDefault();
      const pt = canvasPoint(ev);
      const dx = pt.x - drag.startX;
      const dy = pt.y - drag.startY;
      const thresh = box.size * 0.42;
      if (Math.hypot(dx, dy) < thresh) {
        followDrag(dx / box.size, dy / box.size);
        return;
      }

      let nr = drag.cell.r;
      let nc = drag.cell.c;
      if (Math.abs(dx) >= Math.abs(dy)) nc += dx > 0 ? 1 : -1;
      else nr += dy > 0 ? 1 : -1;

      const lead = drag.follow ? Math.min(0.42, Math.max(Math.abs(dx), Math.abs(dy)) / box.size) : 0;
      drag.swapped = true;
      drag.follow = false;
      if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) {
        soft.reset(drag.cell.r, drag.cell.c);
        commitSwap(drag.cell, { r: nr, c: nc }, false, lead);
      } else {
        letGo(drag.cell);
        scheduleHint();
      }
    }

    function onPointerUp(ev) {
      if (!drag || ev.pointerId !== drag.pointerId) return;
      const d = drag;
      drag = null;
      if (d.swapped) return;
      if (d.follow) {
        letGo(d.cell);
        scheduleHint();
        return;
      }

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
      if (drag.follow) letGo(drag.cell);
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
      const copyBtn = ev.target.closest('[data-mt-copy]');
      if (copyBtn) {
        copyCode(copyBtn);
        return;
      }
      if (ev.target.closest('[data-mt-shop]')) {
        Core.emit(host, 'shopclick', { module: 'match-game', rewardCode: getState().rewardCode }, opts.onShopClick);
        return;
      }
      if (ev.target.closest('[data-mt-extra]')) {
        addMoves();
        return;
      }
      if (ev.target.closest('[data-mt-claim]')) {
        if (anim) {
          // Kaart avaneb, kui käik on lõpuni mängitud
          claimPending = true;
          return;
        }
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
      const shareBtn = ev.target.closest('[data-challenge-share]');
      if (shareBtn) {
        if (ctrl) ctrl.handleShareClick(shareBtn, overEl, initialSeed, currentChallengeScore(), title);
        return;
      }
      if (ev.target.closest('[data-mt-next]')) {
        syncLevel1();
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
          if (ctrl) ctrl.finish(currentTotalScore());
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
      earnedPct = 0;
      extraUsed = false;
      started = false;
      sessionBestChain = 0;
      completed = false;
      savedElapsed = 0;
      startedAt = Date.now();
      if (ctrl) ctrl.resetRun();
      startLevel(1, ctrl ? ctrl.nextResetSeed(newSeed) : (newSeed != null ? newSeed : undefined));
    }

    function forceWin() {
      if (dead || completed) return;
      stopLoop();
      clearHintTimer();
      anim = null;
      floaters = [];
      shown = null;
      claimPending = false;
      const topScore = goals[goals.length - 1].score;
      const delta = Math.max(0, topScore - currentTotalScore());
      if (delta > 0) {
        levelState.score += delta;
        syncLevel1();
        Core.emit(host, 'scorechange', {
          module: 'match-game',
          score: currentTotalScore(),
          delta: delta
        }, opts.onScoreChange);
      }
      updateEarned();
      savedElapsed = getElapsedSec();
      completed = true;
      persist();
      paintHeader();
      renderFrame(performance.now());
      sound('win');
      if (ctrl) ctrl.finish(currentTotalScore());
      renderFinalCard(false);
      Core.emit(host, 'complete', getState(), opts.onComplete);
    }

    function destroy() {
      if (dead) return;
      dead = true;
      stopLoop();
      if (idleTimer) clearTimeout(idleTimer);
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
    showTip();
    if (ctrl) ctrl.open();

    if (theme.ready && typeof theme.ready.then === 'function') {
      theme.ready.then(function (url) {
        if (dead) return;
        if (typeof url === 'string') theme.sheetUrl = url;
        themeReady = true;
        paintSheet();
        renderFrame(performance.now());
        if (!anim && overEl.hidden) wakeBoard();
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
