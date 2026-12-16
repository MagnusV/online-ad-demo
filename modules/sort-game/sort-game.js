/**
 * AdModules.SortGame: mäng "Sorteeri smuutid" (12 taset, 4-kihilised klaasid).
 * Kasutab AdModules.Core ja AdModules.SortEngine.
 * Liides: mount(container, options) -> { reset, destroy, forceWin, getState, pour }.
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core;
  const Engine = AdModules.SortEngine;
  const esc = Core.escapeHtml;

  const STORAGE_KEY = 'ad_mod_sort_game_v1';
  const POUR_MS = 600;
  const DRAG_THRESHOLD = 10;

  const DEFAULT_FLAVORS = [
    { name: 'Maasikas', color: '#d9485f' },
    { name: 'Mango', color: '#f09c2b' },
    { name: 'Mustikas', color: '#4c6ef5' },
    { name: 'Kiivi', color: '#58b35a' },
    { name: 'Vaarikas', color: '#b84da0' },
    { name: 'Virsik', color: '#f0744e' },
    { name: 'Banaan', color: '#e6c83e' }
  ];

  const DEFAULT_GOALS = [
    { score: 450, pct: 10 },
    { score: 1200, pct: 15 },
    { score: 2200, pct: 20 }
  ];

  function sound(kind, streak) {
    if (Core && Core.Sound) Core.Sound.play(kind, streak);
  }

  function soundIcon() {
    const on = !Core.Sound || Core.Sound.isEnabled();
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z' +
      (on ? 'M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.5a7.8 7.8 0 0 1 0 11' : 'M16 9.5l5 5M21 9.5l-5 5') +
      '"/></svg>';
  }

  function normalizeFlavors(raw) {
    const out = [];
    for (let i = 0; i < 7; i += 1) {
      const src = Array.isArray(raw) && raw[i] ? raw[i] : DEFAULT_FLAVORS[i];
      out.push({
        name: src && src.name ? String(src.name) : DEFAULT_FLAVORS[i].name,
        color: src && src.color ? String(src.color) : DEFAULT_FLAVORS[i].color
      });
    }
    return out;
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
    const lvl = Math.floor(Number(a.level) || 0);
    if (lvl < 1 || lvl > Engine.MAX_LEVEL) return null;
    if (!Array.isArray(a.glasses) || a.glasses.length < 4 || a.glasses.length > 10) return null;

    const glasses = [];
    for (let i = 0; i < a.glasses.length; i += 1) {
      if (!Array.isArray(a.glasses[i]) || a.glasses[i].length > Engine.CAPACITY) return null;
      const g = [];
      for (let k = 0; k < a.glasses[i].length; k += 1) {
        const v = Math.floor(Number(a.glasses[i][k]) || 0);
        if (v < 1 || v > 7) return null;
        g.push(v);
      }
      glasses.push(g);
    }

    const hidden = [];
    for (let i = 0; i < glasses.length; i += 1) {
      const h = Array.isArray(a.hidden) ? Math.floor(Number(a.hidden[i]) || 0) : 0;
      const maxH = Math.max(0, glasses[i].length - 1);
      hidden.push(Math.max(0, Math.min(maxH, h)));
    }

    const history = Array.isArray(a.history) ? a.history.filter(function (m) {
      return m && typeof m === 'object' &&
        Number.isInteger(m.from) && Number.isInteger(m.to) &&
        Number.isInteger(m.kind) && Number.isInteger(m.count);
    }) : [];

    const levelState = {
      level: lvl,
      seed: Number(a.seed) >>> 0 || 1,
      colors: Engine.LEVEL_COLORS[lvl - 1],
      capacity: Engine.CAPACITY,
      glasses: glasses,
      hidden: hidden,
      par: Math.max(1, Math.floor(Number(a.par) || 10)),
      moves: Math.max(0, Math.floor(Number(a.moves) || 0)),
      hints: Math.max(0, Math.floor(Number(a.hints) || 0)),
      extraGlassUsed: Boolean(a.extraGlassUsed),
      won: Engine.isWon(glasses, hidden),
      history: history
    };

    return {
      levelState: levelState,
      score: Math.max(0, Math.floor(Number(a.score) || 0)),
      totalMoves: Math.max(0, Math.floor(Number(a.totalMoves) || 0)),
      totalHints: Math.max(0, Math.floor(Number(a.totalHints) || 0)),
      elapsedSec: Math.max(0, Math.floor(Number(a.elapsedSec) || 0))
    };
  }

  /**
   * Koondab klaasi kihid plokkideks (alt üles).
   * Peidetud kihid jäävad ükshaaval (n=1, hidden=true), nähtavad kõrvutised sama värvi kihid liidetakse üheks plokiks.
   */
  function buildLayerBlocks(glass, hiddenCount) {
    const blocks = [];
    const hid = Math.max(0, Math.min(hiddenCount || 0, Math.max(0, glass.length - 1)));
    for (let i = 0; i < hid; i += 1) {
      blocks.push({ kind: glass[i], n: 1, hidden: true });
    }
    let i = hid;
    while (i < glass.length) {
      const k = glass[i];
      let n = 1;
      while (i + n < glass.length && glass[i + n] === k) {
        n += 1;
      }
      blocks.push({ kind: k, n: n, hidden: false });
      i += n;
    }
    return blocks;
  }

  function renderGlassInnerHtml(glass, hiddenCount, flavors) {
    const blocks = buildLayerBlocks(glass, hiddenCount);
    let html = '<div class="so-liquid">';
    for (let i = 0; i < blocks.length; i += 1) {
      const b = blocks[i];
      const f = flavors[b.kind - 1] || DEFAULT_FLAVORS[0];
      if (b.hidden) {
        html += '<div class="so-layer" data-k="' + b.kind + '" data-n="1" data-hidden style="--n:1" aria-label="Peidetud kiht">?</div>';
      } else {
        html += '<div class="so-layer" data-k="' + b.kind + '" data-n="' + b.n + '" style="--n:' + b.n + '" aria-label="' + esc(f.name) + '"></div>';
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
    const title = opts.title || 'Sorteeri smuutid';
    const prefix = opts.codePrefix || 'SEGU';
    const brand = opts.brand ? String(opts.brand) : '';
    const flavors = normalizeFlavors(opts.flavors);
    const goals = normalizeGoals(opts.goals);
    const storageKey = opts.storageKey || STORAGE_KEY;
    const hasExplicitSeed = opts.seed != null && opts.seed !== '';
    const startLevel = opts.level != null ? Math.max(1, Math.min(Engine.MAX_LEVEL, Math.floor(Number(opts.level) || 1))) : 1;
    let runSeed = hasExplicitSeed ? opts.seed : ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);

    let dead = false;
    let bestScore = 0;
    let score = 0;
    let totalMoves = 0;
    let totalHints = 0;
    let savedElapsed = 0;
    let startedAt = Date.now();
    let completed = false;
    let levelState = null;

    let selected = -1;
    let hintPair = null;
    let busyGlasses = new Set();
    let activeTimers = new Set();
    let pendingFinish = false;
    let drag = null;

    // Loe rekord ja vajadusel pooleli mäng
    const stored = readStorage(storageKey);
    if (stored) {
      bestScore = Math.max(0, Math.floor(Number(stored.bestScore) || 0));
    }
    if (!hasExplicitSeed && opts.level == null && stored) {
      const restored = restoreActive(stored);
      if (restored && !restored.levelState.won && (restored.score > 0 || restored.levelState.moves > 0 || restored.levelState.level > 1)) {
        levelState = restored.levelState;
        score = restored.score;
        totalMoves = restored.totalMoves;
        totalHints = restored.totalHints;
        savedElapsed = restored.elapsedSec;
      }
    }
    if (!levelState) {
      levelState = Engine.createLevel(startLevel, runSeed);
    }

    // Ehita DOM
    let flavorVars = '';
    for (let i = 0; i < 7; i += 1) {
      flavorVars += '--so-c' + (i + 1) + ':' + flavors[i].color + ';';
    }

    host.innerHTML =
      '<div class="so-root' + (calm ? ' is-calm' : '') + '" style="' + flavorVars + '">' +
        '<header class="so-head">' +
          '<div class="so-head__top">' +
            '<h3 class="so-title">' + esc(title) + (brand ? ' <span class="so-brand">' + esc(brand) + '</span>' : '') + '</h3>' +
            '<button type="button" class="so-sound" data-so-sound aria-label="Heli" title="Heli">' + soundIcon() + '</button>' +
          '</div>' +
          '<div class="so-stats">' +
            '<span class="so-stat">Tase <strong data-so-level>1</strong>/' + Engine.MAX_LEVEL + '</span>' +
            '<span class="so-stat">Käigud <strong data-so-moves>0</strong>/<span data-so-par>0</span></span>' +
            '<span class="so-stat" aria-live="polite"><strong data-so-score>0</strong> punkti</span>' +
            '<span class="so-stat so-stat--best">Rekord <strong data-so-best>0</strong></span>' +
          '</div>' +
          '<div class="so-progress">' +
            '<div class="so-bar">' +
              '<div class="so-bar__track"><div class="so-bar__fill" data-so-fill style="width:0%"></div>' +
              goals.map(function (g, n) {
                return n < goals.length - 1 ? '<i style="left:' + (g.score / goals[goals.length - 1].score * 100) + '%"></i>' : '';
              }).join('') +
              '</div>' +
              '<span class="so-bar__label" data-so-bar-label></span>' +
            '</div>' +
            '<button type="button" class="so-claim" data-so-claim hidden></button>' +
          '</div>' +
        '</header>' +
        '<div class="so-stuck" data-so-stuck hidden role="status">' +
          '<span>Käike pole enam alles.</span>' +
          '<div class="so-stuck__actions">' +
            '<button type="button" data-so-stuck-undo>Võta tagasi</button>' +
            '<button type="button" data-so-stuck-extra>Lisaklaas</button>' +
          '</div>' +
        '</div>' +
        '<div class="so-stage" data-so-stage role="group" aria-label="Smuutiklaasid"></div>' +
        '<div class="so-controls" role="toolbar" aria-label="Mängu nupud">' +
          '<button type="button" class="so-btn" data-so-undo>Tagasi</button>' +
          '<button type="button" class="so-btn" data-so-hint>Vihje</button>' +
          '<button type="button" class="so-btn" data-so-extra>Lisaklaas</button>' +
          '<button type="button" class="so-btn" data-so-restart>Uuesti</button>' +
        '</div>' +
        '<div class="so-fx" data-so-fx aria-hidden="true"></div>' +
        '<div class="so-over" data-so-over hidden></div>' +
      '</div>';

    const root = host.firstElementChild;
    const q = function (name) { return root.querySelector('[data-so-' + name + ']'); };
    const stageEl = q('stage');
    const fxEl = q('fx');
    const overEl = q('over');
    const stuckEl = q('stuck');
    const levelEl = q('level');
    const movesEl = q('moves');
    const parEl = q('par');
    const scoreEl = q('score');
    const bestEl = q('best');
    const fillEl = q('fill');
    const barLabelEl = q('bar-label');
    const claimEl = q('claim');
    const undoBtn = q('undo');
    const hintBtn = q('hint');
    const extraBtn = q('extra');
    const stuckUndoBtn = q('stuck-undo');
    const stuckExtraBtn = q('stuck-extra');

    function scheduleTimer(fn, ms) {
      const id = window.setTimeout(function () {
        activeTimers.delete(id);
        if (!dead) fn();
      }, ms);
      activeTimers.add(id);
      return id;
    }

    function clearAllTimers() {
      activeTimers.forEach(function (id) { window.clearTimeout(id); });
      activeTimers.clear();
      busyGlasses.clear();
      pendingFinish = false;
      fxEl.innerHTML = '';
    }

    function getElapsedSec() {
      if (completed) return savedElapsed;
      return savedElapsed + Math.max(0, Math.round((Date.now() - startedAt) / 1000));
    }

    function getState() {
      const pct = calcRewardPct(score, goals);
      return {
        module: 'sort-game',
        score: score,
        level: levelState.level,
        moves: totalMoves + levelState.moves,
        hints: totalHints + levelState.hints,
        elapsedSec: getElapsedSec(),
        completed: completed,
        rewardCode: pct ? prefix + pct : ''
      };
    }

    function persist() {
      if (score > bestScore) bestScore = score;
      const payload = {
        bestScore: bestScore,
        active: completed ? null : {
          level: levelState.level,
          seed: levelState.seed,
          glasses: levelState.glasses,
          hidden: levelState.hidden,
          par: levelState.par,
          moves: levelState.moves,
          hints: levelState.hints,
          extraGlassUsed: levelState.extraGlassUsed,
          history: levelState.history,
          score: score,
          totalMoves: totalMoves,
          totalHints: totalHints,
          elapsedSec: getElapsedSec()
        }
      };
      writeStorage(storageKey, payload);
    }

    function paintHeader() {
      if (score > bestScore) bestScore = score;
      levelEl.textContent = String(levelState.level);
      movesEl.textContent = String(levelState.moves);
      parEl.textContent = String(levelState.par);
      scoreEl.textContent = String(score);
      bestEl.textContent = String(bestScore);

      let nextGoal = null;
      for (let i = 0; i < goals.length; i += 1) {
        if (score < goals[i].score) {
          nextGoal = goals[i];
          break;
        }
      }
      const topScore = goals[goals.length - 1].score;
      const pctFill = Math.max(0, Math.min(100, Math.round((score / topScore) * 100)));
      fillEl.style.width = pctFill + '%';

      const leftPts = nextGoal ? nextGoal.score - score : 0;
      barLabelEl.textContent = nextGoal
        ? leftPts + (leftPts === 1 ? ' punkt veel, siis\u00a0−' : ' punkti veel, siis\u00a0−') + nextGoal.pct + '%'
        : 'Suurim soodustus on käes';

      const pct = calcRewardPct(score, goals);
      claimEl.hidden = !pct || completed;
      claimEl.textContent = 'Võta kood −' + pct + '%';
    }

    function paintControls() {
      const locked = completed || !overEl.hidden;
      const hasHistory = levelState.history && levelState.history.length > 0;
      undoBtn.disabled = locked || !hasHistory || busyGlasses.size > 0;
      hintBtn.disabled = locked || levelState.won || busyGlasses.size > 0;
      extraBtn.disabled = locked || levelState.won || levelState.extraGlassUsed || busyGlasses.size > 0;

      const stuck = !locked && busyGlasses.size === 0 && Engine.isStuck(levelState);
      stuckEl.hidden = !stuck;
      if (stuck) {
        stuckUndoBtn.disabled = !hasHistory;
        stuckExtraBtn.hidden = levelState.extraGlassUsed;
      }
    }

    function getGlassStateAttr(idx) {
      const g = levelState.glasses[idx];
      const hid = levelState.hidden[idx] || 0;
      if (Engine.isGlassDone(g, hid)) return 'done';
      if (selected === idx) return 'selected';
      if (selected >= 0 && Engine.canPour(levelState, selected, idx)) return 'target';
      return 'idle';
    }

    function paintGlassElement(el, idx) {
      const g = levelState.glasses[idx];
      const hid = levelState.hidden[idx] || 0;
      const st = getGlassStateAttr(idx);
      el.setAttribute('data-state', st);
      el.classList.toggle('is-hint-from', Boolean(hintPair && hintPair.from === idx));
      el.classList.toggle('is-hint-to', Boolean(hintPair && hintPair.to === idx));
      el.setAttribute('aria-label', 'Klaas ' + (idx + 1) + (g.length === 0 ? ', tühi' : (st === 'done' ? ', valmis' : ', ' + g.length + ' kihti')));
      el.innerHTML = renderGlassInnerHtml(g, hid, flavors);
    }

    function paintStageFull() {
      const n = levelState.glasses.length;
      stageEl.style.setProperty('--so-count', String(n));
      stageEl.style.setProperty('--so-cols-m', String(Math.ceil(n / 2)));

      const existing = stageEl.querySelectorAll('.so-glass');
      if (existing.length !== n) {
        let html = '';
        for (let i = 0; i < n; i += 1) {
          html += '<button type="button" class="so-glass" data-g="' + i + '" data-state="idle"></button>';
        }
        stageEl.innerHTML = html;
      }

      const els = stageEl.querySelectorAll('.so-glass');
      for (let i = 0; i < n; i += 1) {
        if (!busyGlasses.has(i)) {
          paintGlassElement(els[i], i);
        }
      }
    }

    function paintGlassStatesOnly() {
      const els = stageEl.querySelectorAll('.so-glass');
      for (let i = 0; i < els.length; i += 1) {
        if (busyGlasses.has(i)) continue;
        const st = getGlassStateAttr(i);
        els[i].setAttribute('data-state', st);
        els[i].classList.toggle('is-hint-from', Boolean(hintPair && hintPair.from === i));
        els[i].classList.toggle('is-hint-to', Boolean(hintPair && hintPair.to === i));
      }
    }

    function paintAll() {
      paintHeader();
      paintStageFull();
      paintControls();
    }

    function renderOverCard(mode, levelGain) {
      const r = getState();
      overEl.hidden = false;

      if (mode === 'level') {
        overEl.innerHTML =
          '<div class="so-card" role="dialog" aria-label="Tase läbitud">' +
            '<h4>Tase ' + levelState.level + ' läbitud</h4>' +
            '<p class="so-card__stat"><strong>+' + levelGain + '</strong> punkti</p>' +
            '<p class="so-card__meta">Käike ' + levelState.moves + ' (parim ' + levelState.par + '), kokku ' + r.score + ' punkti</p>' +
            (r.rewardCode
              ? '<p class="so-card__code">Sooduskood <strong>' + esc(r.rewardCode) + '</strong></p>'
              : '<p class="so-card__code so-card__code--none">Esimene kood tuleb ' + goals[0].score + ' punktiga</p>') +
            '<div class="so-card__actions">' +
              '<button type="button" data-so-next>Järgmine tase</button>' +
              (r.rewardCode ? '<button type="button" data-so-claim-open>Võta kood</button>' : '') +
            '</div>' +
          '</div>';
      } else if (mode === 'claim') {
        overEl.innerHTML =
          '<div class="so-card" role="dialog" aria-label="Sooduskood">' +
            '<h4>Kood on käes</h4>' +
            '<p class="so-card__stat"><strong>' + r.score + '</strong> punkti</p>' +
            '<p class="so-card__meta">' + (r.score >= bestScore && r.score > 0 ? 'Sinu rekord' : 'Rekord ' + bestScore) + ', tase ' + r.level + '/' + Engine.MAX_LEVEL + '</p>' +
            '<p class="so-card__code">Sooduskood <strong>' + esc(r.rewardCode) + '</strong></p>' +
            '<div class="so-card__actions">' +
              '<button type="button" data-so-leaderboard>Saada kood endale</button>' +
              '<button type="button" data-so-resume>Mängi edasi</button>' +
            '</div>' +
          '</div>';
      } else {
        // Lõpukaart (12. tase läbitud või forceWin)
        overEl.innerHTML =
          '<div class="so-card" role="dialog" aria-label="Mäng läbi">' +
            '<h4>Kõik ' + Engine.MAX_LEVEL + ' taset läbitud</h4>' +
            '<p class="so-card__stat"><strong>' + r.score + '</strong> punkti</p>' +
            '<p class="so-card__meta">' + (r.score >= bestScore && r.score > 0 ? 'Sinu rekord' : 'Rekord ' + bestScore) + ', käike kokku ' + r.moves + '</p>' +
            (r.rewardCode
              ? '<p class="so-card__code">Sooduskood <strong>' + esc(r.rewardCode) + '</strong></p>'
              : '<p class="so-card__code so-card__code--none">Esimene kood tuleb ' + goals[0].score + ' punktiga</p>') +
            '<div class="so-card__actions">' +
              '<button type="button" data-so-leaderboard>' + (r.rewardCode ? 'Saada kood endale' : 'Edetabel') + '</button>' +
              '<button type="button" data-so-again>Veel üks kord</button>' +
            '</div>' +
          '</div>';
      }

      paintControls();
      const first = overEl.querySelector('button');
      if (first) first.focus({ preventScroll: true });
    }

    function handleLevelWon() {
      const gained = Engine.calcLevelScore(levelState);
      score += gained;
      totalMoves += levelState.moves;
      totalHints += levelState.hints;
      if (score > bestScore) bestScore = score;

      Core.emit(host, 'scorechange', {
        module: 'sort-game',
        score: score,
        delta: gained,
        level: levelState.level
      }, opts.onScoreChange);

      if (levelState.level >= Engine.MAX_LEVEL) {
        savedElapsed = getElapsedSec();
        completed = true;
        persist();
        paintHeader();
        sound('win');
        renderOverCard('final', gained);
        Core.emit(host, 'complete', getState(), opts.onComplete);
      } else {
        persist();
        paintHeader();
        sound('win');
        renderOverCard('level', gained);
      }
    }

    function advanceNextLevel() {
      clearAllTimers();
      selected = -1;
      hintPair = null;
      const nextLvl = Math.min(Engine.MAX_LEVEL, levelState.level + 1);
      levelState = Engine.createLevel(nextLvl, runSeed);
      overEl.hidden = true;
      overEl.innerHTML = '';
      persist();
      paintAll();
    }

    function animatePour(fromIdx, toIdx, res) {
      const els = stageEl.querySelectorAll('.so-glass');
      const fromEl = els[fromIdx];
      const toEl = els[toIdx];
      if (!fromEl || !toEl || calm) {
        if (fromEl) paintGlassElement(fromEl, fromIdx);
        if (toEl) paintGlassElement(toEl, toIdx);
        if (res.completed) sound('match');
        else sound('flip');
        paintHeader();
        paintControls();
        if (res.won) handleLevelWon();
        return;
      }

      busyGlasses.add(fromIdx);
      busyGlasses.add(toIdx);
      paintControls();

      const rootRect = root.getBoundingClientRect();
      const fromRect = fromEl.getBoundingClientRect();
      const toRect = toEl.getBoundingClientRect();

      const fromLeft = fromRect.left <= toRect.left;
      const tiltDeg = fromLeft ? 48 : -48;
      const offsetX = fromLeft ? -toRect.width * 0.52 : toRect.width * 0.52;
      const dx = (toRect.left + toRect.width / 2 + offsetX) - (fromRect.left + fromRect.width / 2);
      const dy = (toRect.top - fromRect.height * 0.42) - fromRect.top;

      fromEl.classList.add('is-pouring');
      fromEl.style.zIndex = '15';
      fromEl.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0) rotate(' + tiltDeg + 'deg)';

      // Juga (stream) elemendi loomine
      const streamEl = document.createElement('div');
      streamEl.className = 'so-stream';
      const fColor = (flavors[res.kind - 1] || DEFAULT_FLAVORS[0]).color;
      streamEl.style.background = fColor;
      const streamX = toRect.left - rootRect.left + toRect.width / 2;
      const streamTop = toRect.top - rootRect.top - 14;
      const fillRatio = levelState.glasses[toIdx].length / Engine.CAPACITY;
      const streamH = Math.max(24, toRect.height * (1 - fillRatio * 0.75) + 14);
      streamEl.style.left = streamX.toFixed(1) + 'px';
      streamEl.style.top = streamTop.toFixed(1) + 'px';
      streamEl.style.height = streamH.toFixed(1) + 'px';

      // Faas 2 (170 ms): valamine (vedelik langeb ühes ja tõuseb teises)
      scheduleTimer(function () {
        sound('flip');
        fxEl.appendChild(streamEl);

        // Kahanda pealmist plokki allikaklaasis
        const srcLayers = fromEl.querySelectorAll('.so-layer');
        if (srcLayers.length) {
          const topLayer = srcLayers[srcLayers.length - 1];
          const curN = Number(topLayer.getAttribute('data-n')) || 1;
          const nextN = Math.max(0, curN - res.count);
          topLayer.style.setProperty('--n', String(nextN));
          if (nextN === 0) topLayer.classList.add('is-emptying');
        }

        // Kasvata vedelikku sihtklaasis
        const dstLiquid = toEl.querySelector('.so-liquid');
        if (dstLiquid) {
          const dstLayers = dstLiquid.querySelectorAll('.so-layer');
          const topDst = dstLayers.length ? dstLayers[dstLayers.length - 1] : null;
          if (topDst && !topDst.hasAttribute('data-hidden') && Number(topDst.getAttribute('data-k')) === res.kind) {
            const curN = Number(topDst.getAttribute('data-n')) || 1;
            topDst.style.setProperty('--n', String(curN + res.count));
          } else {
            const addLayer = document.createElement('div');
            addLayer.className = 'so-layer';
            addLayer.setAttribute('data-k', String(res.kind));
            addLayer.setAttribute('data-n', String(res.count));
            addLayer.style.setProperty('--n', '0');
            dstLiquid.appendChild(addLayer);
            // Käivita CSS üleminek järgmisel kaadril
            window.requestAnimationFrame(function () {
              addLayer.style.setProperty('--n', String(res.count));
            });
          }
        }
      }, 170);

      // Faas 3 (420 ms): klaas läheb tagasi
      scheduleTimer(function () {
        if (streamEl.parentNode) streamEl.parentNode.removeChild(streamEl);
        fromEl.style.transform = '';
      }, 420);

      // Lõpp (600 ms): lõplik seis ja heli
      scheduleTimer(function () {
        fromEl.classList.remove('is-pouring');
        fromEl.style.zIndex = '';
        fromEl.style.transform = '';
        busyGlasses.delete(fromIdx);
        busyGlasses.delete(toIdx);

        paintGlassElement(fromEl, fromIdx);
        paintGlassElement(toEl, toIdx);
        paintGlassStatesOnly();
        paintHeader();
        paintControls();

        if (res.completed) {
          sound('match');
        }

        if ((res.won || pendingFinish) && busyGlasses.size === 0) {
          pendingFinish = false;
          handleLevelWon();
        }
      }, POUR_MS);
    }

    function commitPour(fromIdx, toIdx) {
      if (dead || completed || !overEl.hidden) {
        return { ok: false, kind: 0, count: 0, completed: false, won: false };
      }
      if (busyGlasses.has(fromIdx) || busyGlasses.has(toIdx)) {
        return { ok: false, kind: 0, count: 0, completed: false, won: false };
      }
      const res = Engine.pour(levelState, fromIdx, toIdx);
      if (!res.ok) return res;

      selected = -1;
      hintPair = null;
      if (res.won) pendingFinish = true;
      persist();
      paintHeader();
      paintGlassStatesOnly();
      animatePour(fromIdx, toIdx, res);
      return res;
    }

    function canSelectGlass(idx) {
      if (idx < 0 || idx >= levelState.glasses.length) return false;
      if (busyGlasses.has(idx)) return false;
      const g = levelState.glasses[idx];
      if (!g || g.length === 0) return false;
      if (Engine.isGlassDone(g, levelState.hidden[idx] || 0)) return false;
      return true;
    }

    function handleGlassTap(idx) {
      if (dead || completed || !overEl.hidden) return;
      if (busyGlasses.has(idx)) return;

      if (selected === idx) {
        selected = -1;
        paintGlassStatesOnly();
        return;
      }

      if (selected >= 0) {
        if (Engine.canPour(levelState, selected, idx)) {
          commitPour(selected, idx);
          return;
        }
        // Kui valitud klaasi ei saa siia valada, vali uus klaas kui see on valitav
        if (canSelectGlass(idx)) {
          selected = idx;
          sound('flip');
          paintGlassStatesOnly();
          return;
        }
        selected = -1;
        sound('miss');
        paintGlassStatesOnly();
        return;
      }

      if (canSelectGlass(idx)) {
        selected = idx;
        sound('flip');
        paintGlassStatesOnly();
      }
    }

    function doUndo() {
      if (dead || completed || !overEl.hidden || busyGlasses.size > 0) return;
      const res = Engine.undo(levelState);
      if (!res.ok) return;
      selected = -1;
      hintPair = null;
      sound('flip');
      persist();
      paintAll();
    }

    function doHint() {
      if (dead || completed || !overEl.hidden || busyGlasses.size > 0 || levelState.won) return;
      const h = Engine.hint(levelState);
      if (!h) {
        sound('miss');
        paintControls();
        return;
      }
      hintPair = h;
      selected = h.from;
      sound('flip');
      persist();
      paintHeader();
      paintGlassStatesOnly();
    }

    function doAddGlass() {
      if (dead || completed || !overEl.hidden || busyGlasses.size > 0 || levelState.won) return;
      const res = Engine.addGlass(levelState);
      if (!res.ok) return;
      selected = -1;
      hintPair = null;
      sound('flip');
      persist();
      paintAll();
    }

    function restartLevel() {
      if (dead || completed) return;
      clearAllTimers();
      selected = -1;
      hintPair = null;
      levelState = Engine.createLevel(levelState.level, levelState.seed);
      overEl.hidden = true;
      overEl.innerHTML = '';
      persist();
      paintAll();
    }

    // Lohistamine (pointer events)
    function cleanupDrag() {
      if (!drag) return;
      if (drag.el) {
        drag.el.classList.remove('is-dragging');
        drag.el.style.transform = '';
        drag.el.style.zIndex = '';
      }
      if (drag.hoverEl) {
        drag.hoverEl.classList.remove('is-drop');
      }
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      drag = null;
    }

    function findGlassAtPoint(x, y, excludeIdx) {
      const els = stageEl.querySelectorAll('.so-glass');
      for (let i = 0; i < els.length; i += 1) {
        if (i === excludeIdx) continue;
        const r = els[i].getBoundingClientRect();
        if (x >= r.left - 8 && x <= r.right + 8 && y >= r.top - 12 && y <= r.bottom + 12) {
          return { idx: i, el: els[i] };
        }
      }
      return null;
    }

    function onPointerDown(ev) {
      if (dead || completed || !overEl.hidden) return;
      if (ev.button !== 0 && ev.pointerType === 'mouse') return;
      const glassEl = ev.target.closest('.so-glass');
      if (!glassEl) return;
      const idx = Number(glassEl.getAttribute('data-g'));
      if (busyGlasses.has(idx)) return;

      // Kui mõni teine klaas on juba valitud ja siht on lubatud, lase tavalisel puudutusel toimida
      if (selected >= 0 && selected !== idx && Engine.canPour(levelState, selected, idx)) {
        return;
      }
      if (!canSelectGlass(idx)) return;

      drag = {
        pointerId: ev.pointerId,
        idx: idx,
        el: glassEl,
        startX: ev.clientX,
        startY: ev.clientY,
        moved: false,
        hoverIdx: -1,
        hoverEl: null
      };

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerCancel);
    }

    function onPointerMove(ev) {
      if (!drag || ev.pointerId !== drag.pointerId) return;
      const dx = ev.clientX - drag.startX;
      const dy = ev.clientY - drag.startY;
      if (!drag.moved) {
        if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
        drag.moved = true;
        selected = drag.idx;
        paintGlassStatesOnly();
        drag.el.classList.add('is-dragging');
        drag.el.style.zIndex = '16';
      }
      ev.preventDefault();
      drag.el.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,' + (dy - 14).toFixed(1) + 'px,0) scale(1.04)';

      const hit = findGlassAtPoint(ev.clientX, ev.clientY, drag.idx);
      const validHit = hit && Engine.canPour(levelState, drag.idx, hit.idx) ? hit : null;
      if (drag.hoverEl && (!validHit || validHit.el !== drag.hoverEl)) {
        drag.hoverEl.classList.remove('is-drop');
        drag.hoverEl = null;
        drag.hoverIdx = -1;
      }
      if (validHit && validHit.el !== drag.hoverEl) {
        drag.hoverEl = validHit.el;
        drag.hoverIdx = validHit.idx;
        drag.hoverEl.classList.add('is-drop');
      }
    }

    function onPointerUp(ev) {
      if (!drag || ev.pointerId !== drag.pointerId) return;
      const d = drag;
      const targetIdx = d.hoverIdx;
      const wasDrag = d.moved;
      cleanupDrag();
      if (wasDrag) {
        // Väldi järgnevat click sündmust
        d.el._soSuppressClick = Date.now();
        if (targetIdx >= 0 && Engine.canPour(levelState, d.idx, targetIdx)) {
          commitPour(d.idx, targetIdx);
        } else {
          selected = -1;
          paintGlassStatesOnly();
        }
      }
    }

    function onPointerCancel(ev) {
      if (!drag || ev.pointerId !== drag.pointerId) return;
      cleanupDrag();
      selected = -1;
      paintGlassStatesOnly();
    }

    function onClick(ev) {
      if (dead) return;
      if (ev.target.closest('[data-so-sound]')) {
        if (Core.Sound) Core.Sound.toggle();
        q('sound').innerHTML = soundIcon();
        return;
      }
      if (ev.target.closest('[data-so-undo]') || ev.target.closest('[data-so-stuck-undo]')) {
        doUndo();
        return;
      }
      if (ev.target.closest('[data-so-hint]')) {
        doHint();
        return;
      }
      if (ev.target.closest('[data-so-extra]') || ev.target.closest('[data-so-stuck-extra]')) {
        doAddGlass();
        return;
      }
      if (ev.target.closest('[data-so-restart]')) {
        restartLevel();
        return;
      }
      if (ev.target.closest('[data-so-claim]') || ev.target.closest('[data-so-claim-open]')) {
        sound('win');
        renderOverCard('claim');
        return;
      }
      if (ev.target.closest('[data-so-resume]')) {
        overEl.hidden = true;
        overEl.innerHTML = '';
        paintControls();
        return;
      }
      if (ev.target.closest('[data-so-next]')) {
        advanceNextLevel();
        return;
      }
      if (ev.target.closest('[data-so-again]')) {
        reset();
        return;
      }
      if (ev.target.closest('[data-so-leaderboard]')) {
        if (!completed) {
          savedElapsed = getElapsedSec();
          completed = true;
          persist();
          Core.emit(host, 'complete', getState(), opts.onComplete);
        }
        const r = getState();
        Core.emit(host, 'submit', r, opts.onSubmit);
        if (typeof opts.onContinue === 'function') opts.onContinue(r);
        return;
      }
      const glassEl = ev.target.closest('.so-glass');
      if (glassEl) {
        if (glassEl._soSuppressClick && Date.now() - glassEl._soSuppressClick < 250) {
          glassEl._soSuppressClick = 0;
          return;
        }
        const idx = Number(glassEl.getAttribute('data-g'));
        handleGlassTap(idx);
      }
    }

    function onKeyDown(ev) {
      if (dead || completed || !overEl.hidden) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const tag = ev.target && ev.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (ev.target && ev.target.isContentEditable)) return;

      if (ev.key >= '1' && ev.key <= '9') {
        const idx = Number(ev.key) - 1;
        if (idx < levelState.glasses.length) {
          ev.preventDefault();
          handleGlassTap(idx);
        }
        return;
      }
      if (ev.key === '0' && levelState.glasses.length >= 10) {
        ev.preventDefault();
        handleGlassTap(9);
        return;
      }
      if (ev.key === 'z' || ev.key === 'Z') {
        ev.preventDefault();
        doUndo();
        return;
      }
      if (ev.key === 'h' || ev.key === 'H') {
        ev.preventDefault();
        doHint();
        return;
      }
      if (ev.key === 'Escape' && selected >= 0) {
        ev.preventDefault();
        selected = -1;
        paintGlassStatesOnly();
      }
    }

    function reset(newSeed) {
      if (dead) return;
      cleanupDrag();
      clearAllTimers();
      selected = -1;
      hintPair = null;
      score = 0;
      totalMoves = 0;
      totalHints = 0;
      savedElapsed = 0;
      startedAt = Date.now();
      completed = false;
      levelState = Engine.createLevel(1, newSeed != null ? newSeed : (runSeed = (Math.random() * 0xffffffff) >>> 0));
      overEl.hidden = true;
      overEl.innerHTML = '';
      persist();
      paintAll();
    }

    function forceWin() {
      if (dead || completed) return;
      cleanupDrag();
      clearAllTimers();
      const targetScore = goals[goals.length - 1].score;
      const delta = Math.max(0, targetScore - score);
      if (delta > 0) {
        score = targetScore;
        Core.emit(host, 'scorechange', {
          module: 'sort-game',
          score: score,
          delta: delta,
          level: levelState.level
        }, opts.onScoreChange);
      }
      savedElapsed = getElapsedSec();
      completed = true;
      persist();
      paintHeader();
      sound('win');
      renderOverCard('final', delta);
      Core.emit(host, 'complete', getState(), opts.onComplete);
    }

    function destroy() {
      if (dead) return;
      dead = true;
      cleanupDrag();
      clearAllTimers();
      stageEl.removeEventListener('pointerdown', onPointerDown);
      root.removeEventListener('click', onClick);
      window.removeEventListener('keydown', onKeyDown);
      host.innerHTML = '';
      Core.emit(host, 'close', { module: 'sort-game' }, opts.onClose);
    }

    stageEl.addEventListener('pointerdown', onPointerDown);
    root.addEventListener('click', onClick);
    window.addEventListener('keydown', onKeyDown);

    paintAll();

    return {
      reset: reset,
      destroy: destroy,
      forceWin: forceWin,
      getState: getState,
      pour: commitPour
    };
  }

  AdModules.SortGame = Object.freeze({ mount: mount });
})(window);
