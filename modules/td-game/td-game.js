(function (root) {
  'use strict';

  var MODULE_ID = 'td-game';

  function getEngine() {
    if (root.AdModules && root.AdModules.TdEngine) {
      return root.AdModules.TdEngine;
    }
    throw new Error('TdGame: AdModules.TdEngine ei ole laetud.');
  }

  function getCore() {
    return (root.AdModules && root.AdModules.Core) ? root.AdModules.Core : null;
  }

  function fallbackEscapeHtml(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escapeHtml(str) {
    var core = getCore();
    if (core && typeof core.escapeHtml === 'function') {
      return core.escapeHtml(str);
    }
    return fallbackEscapeHtml(str);
  }

  function resolveContainer(target) {
    var core = getCore();
    var el = null;
    if (core && typeof core.resolveContainer === 'function') {
      el = core.resolveContainer(target);
      if (el) {
        return el;
      }
    }
    if (typeof target === 'string' && root.document && typeof root.document.querySelector === 'function') {
      return root.document.querySelector(target);
    }
    if (target && typeof target === 'object' && target.nodeType === 1) {
      return target;
    }
    return null;
  }

  function prefersReducedMotion() {
    var core = getCore();
    if (core && typeof core.prefersReducedMotion === 'function') {
      try {
        return Boolean(core.prefersReducedMotion());
      } catch (e) {
        return false;
      }
    }
    if (root.matchMedia && typeof root.matchMedia === 'function') {
      try {
        return Boolean(root.matchMedia('(prefers-reduced-motion: reduce)').matches);
      } catch (e2) {
        return false;
      }
    }
    return false;
  }

  function dispatchCustomEvent(host, name, detail) {
    var evt;
    var doc = (host && host.ownerDocument) ? host.ownerDocument : root.document;
    if (!host || typeof host.dispatchEvent !== 'function') {
      return;
    }
    try {
      if (typeof root.CustomEvent === 'function') {
        evt = new root.CustomEvent(name, {
          bubbles: false,
          cancelable: false,
          detail: detail
        });
      } else if (doc && typeof doc.createEvent === 'function') {
        evt = doc.createEvent('CustomEvent');
        evt.initCustomEvent(name, false, false, detail);
      }
      if (evt) {
        host.dispatchEvent(evt);
      }
    } catch (e) {
      /* Vaikne taandumine piiratud keskkonnas */
    }
  }

  /*
   * Tagab lepingu:
   * - CustomEvent detail on { module: 'td-game', result: payload, ... }
   * - Kasutaja callback (onContinue, onComplete, onClose, onScoreChange) saab payload'i OTSE
   */
  function emitEvent(host, name, payload, callback, extraDetail) {
    var core = getCore();
    var eventDetail = {
      module: MODULE_ID,
      result: payload
    };
    var keys, i;
    if (extraDetail && typeof extraDetail === 'object') {
      keys = Object.keys(extraDetail);
      for (i = 0; i < keys.length; i += 1) {
        eventDetail[keys[i]] = extraDetail[keys[i]];
      }
    }

    var wrappedCallback = typeof callback === 'function'
      ? function () {
          callback(payload);
        }
      : undefined;

    if (core && typeof core.emit === 'function') {
      core.emit(host, name, eventDetail, wrappedCallback);
    } else {
      dispatchCustomEvent(host, name, eventDetail);
      if (wrappedCallback) {
        wrappedCallback();
      }
    }
  }

  function createFallbackSound() {
    var enabled = true;
    var audioCtx = null;

    function ensureContext() {
      var Ctx = root.AudioContext || root.webkitAudioContext;
      if (!Ctx) {
        return null;
      }
      if (!audioCtx) {
        try {
          audioCtx = new Ctx();
        } catch (e) {
          audioCtx = null;
        }
      }
      if (audioCtx && audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
        try {
          audioCtx.resume();
        } catch (e2) {
          /* Eirame */
        }
      }
      return audioCtx;
    }

    function beep(freq, durSec, type, vol) {
      var ctx, osc, gain, now;
      if (!enabled) {
        return;
      }
      ctx = ensureContext();
      if (!ctx) {
        return;
      }
      try {
        now = ctx.currentTime;
        osc = ctx.createOscillator();
        gain = ctx.createGain();
        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(vol || 0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + durSec);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + durSec);
      } catch (e) {
        /* Eirame helivigu */
      }
    }

    return {
      isEnabled: function () {
        var core = getCore();
        if (core && core.Sound && typeof core.Sound.isEnabled === 'function') {
          try {
            return Boolean(core.Sound.isEnabled());
          } catch (e) {
            return enabled;
          }
        }
        return enabled;
      },
      toggle: function () {
        var core = getCore();
        if (core && core.Sound && typeof core.Sound.toggle === 'function') {
          try {
            return Boolean(core.Sound.toggle());
          } catch (e) {
            enabled = !enabled;
            return enabled;
          }
        }
        enabled = !enabled;
        return enabled;
      },
      play: function (cue) {
        var core = getCore();
        if (core && core.Sound && typeof core.Sound.play === 'function') {
          try {
            core.Sound.play(cue);
            return;
          } catch (e) {
            /* Kasutame varuheli */
          }
        }
        if (!enabled) {
          return;
        }
        if (cue === 'build' || cue === 'click') {
          beep(520, 0.08, 'triangle', 0.05);
        } else if (cue === 'upgrade' || cue === 'correct' || cue === 'achievement') {
          beep(660, 0.11, 'sine', 0.06);
        } else if (cue === 'sell') {
          beep(380, 0.09, 'triangle', 0.05);
        } else if (cue === 'wrong' || cue === 'error') {
          beep(210, 0.14, 'sawtooth', 0.05);
        } else if (cue === 'wave') {
          beep(440, 0.12, 'sine', 0.05);
        } else if (cue === 'win') {
          beep(784, 0.22, 'triangle', 0.07);
        } else if (cue === 'lose') {
          beep(175, 0.25, 'sawtooth', 0.06);
        }
      }
    };
  }

  function mergeTheme(baseTheme, customTheme) {
    var out = {
      name: baseTheme.name,
      colors: {},
      towerNames: {},
      enemyNames: {},
      icons: {}
    };
    var sections = ['colors', 'towerNames', 'enemyNames', 'icons'];
    var s, sec, keys, i;

    for (s = 0; s < sections.length; s += 1) {
      sec = sections[s];
      if (baseTheme[sec] && typeof baseTheme[sec] === 'object') {
        keys = Object.keys(baseTheme[sec]);
        for (i = 0; i < keys.length; i += 1) {
          out[sec][keys[i]] = baseTheme[sec][keys[i]];
        }
      }
    }

    if (customTheme && typeof customTheme === 'object') {
      if (typeof customTheme.name === 'string' && customTheme.name.trim()) {
        out.name = customTheme.name.trim();
      }
      for (s = 0; s < sections.length; s += 1) {
        sec = sections[s];
        if (customTheme[sec] && typeof customTheme[sec] === 'object') {
          keys = Object.keys(customTheme[sec]);
          for (i = 0; i < keys.length; i += 1) {
            out[sec][keys[i]] = customTheme[sec][keys[i]];
          }
        }
      }
    }

    return out;
  }

  function getTowerDisplayName(theme, towerTypeObj) {
    if (theme && theme.towerNames && theme.towerNames[towerTypeObj.id]) {
      return theme.towerNames[towerTypeObj.id];
    }
    return towerTypeObj.name || towerTypeObj.id;
  }

  function getTowerIconSvg(theme, typeId) {
    if (theme && theme.icons && typeof theme.icons[typeId] === 'string') {
      return theme.icons[typeId];
    }
    return '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="currentColor"/></svg>';
  }

  function getTowerColor(theme, typeId, index) {
    var fallbackPalette = ['#6ec6ff', '#f4a261', '#80ed99', '#c77dff', '#aacc00', '#ff758f'];
    if (theme && theme.colors && theme.colors[typeId]) {
      return theme.colors[typeId];
    }
    return fallbackPalette[(index || 0) % fallbackPalette.length];
  }

  function getEnemyColor(theme, typeId, index) {
    var fallbackPalette = ['#e76f51', '#ffd166', '#b5838d', '#90a4ae', '#2ec4b6', '#e0fbfc'];
    if (theme && theme.colors && theme.colors[typeId]) {
      return theme.colors[typeId];
    }
    return fallbackPalette[(index || 0) % fallbackPalette.length];
  }

  function findTowerById(game, towerId) {
    var i;
    if (!game || !towerId) {
      return null;
    }
    for (i = 0; i < game.towers.length; i += 1) {
      if (game.towers[i].id === towerId) {
        return game.towers[i];
      }
    }
    return null;
  }

  function findTowerAt(game, x, y) {
    var i;
    for (i = 0; i < game.towers.length; i += 1) {
      if (game.towers[i].x === x && game.towers[i].y === y) {
        return game.towers[i];
      }
    }
    return null;
  }

  function isSpotBuildable(level, x, y) {
    var i;
    for (i = 0; i < level.buildSpots.length; i += 1) {
      if (level.buildSpots[i].x === x && level.buildSpots[i].y === y) {
        return true;
      }
    }
    return false;
  }

  function copyTextToClipboard(doc, text, done) {
    var nav = root.navigator;
    var ta;
    if (nav && nav.clipboard && typeof nav.clipboard.writeText === 'function') {
      try {
        nav.clipboard.writeText(text).then(function () {
          done(true);
        }, function () {
          done(fallbackCopy());
        });
        return;
      } catch (e) {
        /* Proovime varukoopiat */
      }
    }

    function fallbackCopy() {
      var ok = false;
      if (!doc || !doc.body || typeof doc.createElement !== 'function') {
        return false;
      }
      try {
        ta = doc.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', 'readonly');
        ta.style.position = 'fixed';
        ta.style.top = '-9999px';
        ta.style.opacity = '0';
        doc.body.appendChild(ta);
        ta.select();
        ok = Boolean(doc.execCommand && doc.execCommand('copy'));
        doc.body.removeChild(ta);
      } catch (err) {
        ok = false;
      }
      return ok;
    }

    done(fallbackCopy());
  }

  function getLevelPathsList(level) {
    if (level && Array.isArray(level.paths) && level.paths.length > 0) {
      return level.paths;
    }
    if (level && Array.isArray(level.path) && level.path.length >= 2) {
      return [level.path];
    }
    return [];
  }

  function formatDifficultyStars(diffValue) {
    var d = (typeof diffValue === 'number' && isFinite(diffValue))
      ? Math.max(1, Math.min(5, Math.floor(diffValue)))
      : 1;
    var out = '';
    var i;
    for (i = 0; i < 5; i += 1) {
      out += i < d ? '\u2605' : '\u2606';
    }
    return out;
  }

  function mount(containerInput, optionsInput) {
    var Engine = getEngine();
    var host = resolveContainer(containerInput);
    if (!host) {
      throw new Error('TdGame.mount: konteinerit ei leitud.');
    }

    var doc = host.ownerDocument || root.document;
    var opts = (optionsInput && typeof optionsInput === 'object') ? optionsInput : {};
    var titleText = (typeof opts.title === 'string' && opts.title.trim()) ? opts.title.trim() : 'Kaitseliin';
    var closable = opts.closable === true;
    var theme = mergeTheme(Engine.DEFAULT_THEME, opts.theme);
    var sound = createFallbackSound();
    var reducedMotion = prefersReducedMotion();

    var hasExplicitLevelIndex = opts.levelIndex !== undefined && opts.levelIndex !== null && opts.levelIndex !== '';
    var sessionCompletedLevels = Array.isArray(opts.completedLevels) ? opts.completedLevels.slice() : [];

    var game = Engine.createGame({
      seed: opts.seed,
      levels: opts.levels,
      levelIndex: hasExplicitLevelIndex ? Number(opts.levelIndex) : 0,
      completedLevels: sessionCompletedLevels,
      prizes: opts.prizes,
      challenge: opts.challenge,
      snapshot: opts.snapshot
    });

    if (Array.isArray(game.completedLevels)) {
      for (var clIdx = 0; clIdx < game.completedLevels.length; clIdx += 1) {
        if (sessionCompletedLevels.indexOf(game.completedLevels[clIdx]) === -1) {
          sessionCompletedLevels.push(game.completedLevels[clIdx]);
        }
      }
    }

    var hasMultipleLevels = Array.isArray(game.levels) && game.levels.length > 1;
    var showLevelSelectOnStart = hasMultipleLevels && !hasExplicitLevelIndex && !opts.snapshot;

    var selectedTowerType = game.level.towerTypes.length > 0 ? game.level.towerTypes[0].id : null;
    var selectedTowerId = null;
    var cursorX = game.level.buildSpots.length > 0 ? game.level.buildSpots[0].x : 0;
    var cursorY = game.level.buildSpots.length > 0 ? game.level.buildSpots[0].y : 0;
    var boardHasFocus = false;
    var speedMultiplier = 1;
    var paused = false;
    var levelSelectOpen = false;
    var destroyed = false;
    var completionEmitted = false;
    var lastReportedScore = -1;
    var lastReportedLives = -1;

    var rafId = null;
    var fallbackTimerId = null;
    var copyFeedbackTimer = null;
    var achievementToastTimer = null;
    var resizeObserver = null;
    var lastFrameTime = 0;
    var accumulatorMs = 0;
    var listeners = [];
    var towerButtons = [];
    var challengeChoiceButtons = [];
    var branchButtons = [];
    var levelCardButtons = [];
    var renderedChallengeRef = null;
    var renderedCooldownBucket = -1;
    var renderedBranchTowerKey = '';
    var seenAchievements = {};
    var achievementToastQueue = [];
    var toastActive = false;

    function listen(target, eventName, handler, capture) {
      if (!target || typeof target.addEventListener !== 'function') {
        return;
      }
      target.addEventListener(eventName, handler, Boolean(capture));
      listeners.push({
        target: target,
        eventName: eventName,
        handler: handler,
        capture: Boolean(capture)
      });
    }

    function el(tag, className, text) {
      var node = doc.createElement(tag);
      if (className) {
        node.className = className;
      }
      if (text !== undefined && text !== null) {
        node.textContent = String(text);
      }
      return node;
    }

    function syncSessionCompletedFromGame() {
      var i, cid;
      if (!game || !Array.isArray(game.completedLevels)) {
        return;
      }
      for (i = 0; i < game.completedLevels.length; i += 1) {
        cid = game.completedLevels[i];
        if (sessionCompletedLevels.indexOf(cid) === -1) {
          sessionCompletedLevels.push(cid);
        }
      }
    }

    function isLevelUnlockedInSession(levelIndexOrId) {
      if (typeof Engine.isLevelUnlocked === 'function') {
        return Engine.isLevelUnlocked(game.levels, levelIndexOrId, sessionCompletedLevels);
      }
      return true;
    }

    function findLevelNameById(levelId) {
      var i;
      if (!levelId || !Array.isArray(game.levels)) {
        return '';
      }
      for (i = 0; i < game.levels.length; i += 1) {
        if (game.levels[i].id === levelId) {
          return game.levels[i].name || levelId;
        }
      }
      return levelId;
    }

    /* Juurelement ja paigutus */
    host.innerHTML = '';
    var rootEl = el('div', 'td-root' + (reducedMotion ? ' td-reduced-motion' : ''));
    if (theme.colors && theme.colors.bg) {
      rootEl.style.setProperty('--qg-bg', theme.colors.bg);
    }

    var shellEl = el('div', 'td-shell');

    /* Päis */
    var headerEl = el('header', 'td-header');
    var titleWrapEl = el('div', 'td-title-wrap');
    var titleEl = el('h1', 'td-title', titleText);
    var levelBadgeEl = el('span', 'td-level-badge', game.level.name || '');
    titleWrapEl.appendChild(titleEl);
    if (hasMultipleLevels) {
      titleWrapEl.appendChild(levelBadgeEl);
    }

    var statsBarEl = el('div', 'td-stats');
    statsBarEl.setAttribute('aria-label', 'Mängu seis');

    var livesStatEl = el('div', 'td-stat td-stat-lives');
    var livesLabelEl = el('span', 'td-stat-label', 'Elud');
    var livesValueEl = el('strong', 'td-stat-value', String(game.lives));
    livesStatEl.appendChild(livesLabelEl);
    livesStatEl.appendChild(livesValueEl);

    var coinsStatEl = el('div', 'td-stat td-stat-coins');
    var coinsLabelEl = el('span', 'td-stat-label', 'Mündid');
    var coinsValueEl = el('strong', 'td-stat-value', String(game.coins));
    coinsStatEl.appendChild(coinsLabelEl);
    coinsStatEl.appendChild(coinsValueEl);

    var waveStatEl = el('div', 'td-stat td-stat-wave');
    var waveLabelEl = el('span', 'td-stat-label', 'Laine');
    var waveValueEl = el('strong', 'td-stat-value', '0/' + String(game.wavesTotal));
    waveStatEl.appendChild(waveLabelEl);
    waveStatEl.appendChild(waveValueEl);

    statsBarEl.appendChild(livesStatEl);
    statsBarEl.appendChild(coinsStatEl);
    statsBarEl.appendChild(waveStatEl);

    var headerActionsEl = el('div', 'td-header-actions');

    var levelsNavBtn = null;
    if (hasMultipleLevels) {
      levelsNavBtn = el('button', 'td-btn td-btn-icon td-btn-levels', 'Tasemed');
      levelsNavBtn.type = 'button';
      levelsNavBtn.setAttribute('aria-label', 'Ava tasemevalik');
      headerActionsEl.appendChild(levelsNavBtn);
    }

    var speedBtn = el('button', 'td-btn td-btn-icon td-btn-speed', 'x1');
    speedBtn.type = 'button';
    speedBtn.setAttribute('aria-pressed', 'false');
    speedBtn.setAttribute('aria-label', 'Kiirendus x1 või x2');

    var pauseBtn = el('button', 'td-btn td-btn-icon td-btn-pause', 'Paus');
    pauseBtn.type = 'button';
    pauseBtn.setAttribute('aria-pressed', 'false');
    pauseBtn.setAttribute('aria-label', 'Peata või jätka mängu');

    var soundBtn = el('button', 'td-btn td-btn-icon td-btn-sound', sound.isEnabled() ? 'Heli' : 'Vaikne');
    soundBtn.type = 'button';
    soundBtn.setAttribute('aria-pressed', sound.isEnabled() ? 'true' : 'false');
    soundBtn.setAttribute('aria-label', 'Lülita heli sisse või välja');

    var resetBtn = el('button', 'td-btn td-btn-icon td-btn-reset', 'Uuesti');
    resetBtn.type = 'button';
    resetBtn.setAttribute('aria-label', 'Alusta mängu algusest');

    headerActionsEl.appendChild(speedBtn);
    headerActionsEl.appendChild(pauseBtn);
    headerActionsEl.appendChild(soundBtn);
    headerActionsEl.appendChild(resetBtn);

    var closeBtn = null;
    if (closable) {
      closeBtn = el('button', 'td-btn td-btn-icon td-btn-close', 'Sulge');
      closeBtn.type = 'button';
      closeBtn.setAttribute('aria-label', 'Sulge mäng');
      headerActionsEl.appendChild(closeBtn);
    }

    headerEl.appendChild(titleWrapEl);
    headerEl.appendChild(statsBarEl);
    headerEl.appendChild(headerActionsEl);

    /* Põhiosa: mängulaud + juhtpaneel */
    var mainEl = el('div', 'td-main');

    var boardStageEl = el('div', 'td-board-stage');
    var canvasEl = el('canvas', 'td-canvas');
    canvasEl.setAttribute('tabindex', '0');
    canvasEl.setAttribute('role', 'application');
    canvasEl.setAttribute(
      'aria-label',
      'Kaitseliini mängulaud. Liigu nooleklahvidega, Enter ehitab või valib torni, Escape tühistab.'
    );
    boardStageEl.appendChild(canvasEl);

    /* Saavutuse teade (toast) mängulaua kohal */
    var achToastEl = el('div', 'td-ach-toast');
    achToastEl.hidden = true;
    achToastEl.setAttribute('role', 'status');
    var achToastTagEl = el('span', 'td-ach-toast-tag', 'Saavutus avatud');
    var achToastTitleEl = el('strong', 'td-ach-toast-title', '');
    var achToastDescEl = el('span', 'td-ach-toast-desc', '');
    achToastEl.appendChild(achToastTagEl);
    achToastEl.appendChild(achToastTitleEl);
    achToastEl.appendChild(achToastDescEl);
    boardStageEl.appendChild(achToastEl);

    var panelEl = el('aside', 'td-panel');
    panelEl.setAttribute('aria-label', 'Juhtpaneel');

    /* Laine käivitamise rida */
    var waveRowEl = el('div', 'td-wave-row');
    var startWaveBtn = el('button', 'td-btn td-btn-primary td-btn-wave', 'Alusta lainet');
    startWaveBtn.type = 'button';
    waveRowEl.appendChild(startWaveBtn);
    panelEl.appendChild(waveRowEl);

    /* Tornivaliku plokk */
    var towersSectionEl = el('section', 'td-section td-towers-section');
    var towersHeadingEl = el('h2', 'td-section-title', 'Tornid');
    var towerListEl = el('div', 'td-tower-list');
    towerListEl.setAttribute('role', 'group');
    towerListEl.setAttribute('aria-label', 'Vali ehitatav torn');
    towersSectionEl.appendChild(towersHeadingEl);
    towersSectionEl.appendChild(towerListEl);
    panelEl.appendChild(towersSectionEl);

    /* Valitud torni täiendus, haruvalik (tier2) ja müük */
    var inspectorEl = el('section', 'td-section td-inspector');
    var inspectorInfoEl = el('div', 'td-inspector-info', 'Vali ehitusplats laual või klõpsa ehitatud tornil.');

    var branchBoxEl = el('div', 'td-branch-box');
    branchBoxEl.hidden = true;
    var branchTitleEl = el('div', 'td-branch-heading', 'Vali eriharu (tase 4)');
    var branchListEl = el('div', 'td-branch-list');
    branchBoxEl.appendChild(branchTitleEl);
    branchBoxEl.appendChild(branchListEl);

    var inspectorActionsEl = el('div', 'td-inspector-actions');

    var upgradeBtn = el('button', 'td-btn td-btn-secondary td-btn-upgrade', 'Täienda');
    upgradeBtn.type = 'button';
    upgradeBtn.disabled = true;

    var sellBtn = el('button', 'td-btn td-btn-danger td-btn-sell', 'Müü');
    sellBtn.type = 'button';
    sellBtn.disabled = true;

    inspectorActionsEl.appendChild(upgradeBtn);
    inspectorActionsEl.appendChild(sellBtn);
    inspectorEl.appendChild(inspectorInfoEl);
    inspectorEl.appendChild(branchBoxEl);
    inspectorEl.appendChild(inspectorActionsEl);
    panelEl.appendChild(inspectorEl);

    /* Lisaülesande kaart */
    var challengeCardEl = el('section', 'td-section td-challenge-card');
    var challengeHeaderEl = el('div', 'td-challenge-header');
    var challengeTitleEl = el('h2', 'td-section-title', 'Lisaülesanne');
    var challengeRewardEl = el('span', 'td-challenge-reward', '');
    challengeHeaderEl.appendChild(challengeTitleEl);
    challengeHeaderEl.appendChild(challengeRewardEl);

    var challengePromptEl = el('div', 'td-challenge-prompt', '');
    var challengeChoicesEl = el('div', 'td-challenge-choices');
    challengeCardEl.appendChild(challengeHeaderEl);
    challengeCardEl.appendChild(challengePromptEl);
    challengeCardEl.appendChild(challengeChoicesEl);

    if (!game.challenge || !game.challenge.enabled) {
      challengeCardEl.hidden = true;
    }
    panelEl.appendChild(challengeCardEl);

    /* Ekraanilugeja teavitused */
    var liveEl = el('div', 'td-sr-only');
    liveEl.setAttribute('aria-live', 'polite');
    liveEl.setAttribute('aria-atomic', 'true');

    mainEl.appendChild(boardStageEl);
    mainEl.appendChild(panelEl);

    /* Tasemevaliku ekraan (ehitatakse kui tasemeid on rohkem kui üks) */
    var levelOverlayEl = el('div', 'td-overlay td-level-overlay');
    levelOverlayEl.hidden = true;
    levelOverlayEl.setAttribute('role', 'dialog');
    levelOverlayEl.setAttribute('aria-modal', 'true');
    levelOverlayEl.setAttribute('aria-labelledby', 'td-level-select-title');

    var levelCardShellEl = el('div', 'td-level-shell');
    var levelHeaderRowEl = el('div', 'td-level-header');
    var levelHeadingWrapEl = el('div', 'td-level-heading-wrap');
    var levelSelectTitleEl = el('h2', 'td-level-title', titleText + ': vali tase');
    levelSelectTitleEl.id = 'td-level-select-title';
    var levelSelectSubEl = el('p', 'td-level-subtitle', 'Uued kaardid avanevad eelmise taseme läbimisel.');
    levelHeadingWrapEl.appendChild(levelSelectTitleEl);
    levelHeadingWrapEl.appendChild(levelSelectSubEl);
    levelHeaderRowEl.appendChild(levelHeadingWrapEl);

    var levelCloseBtn = null;
    if (closable) {
      levelCloseBtn = el('button', 'td-btn td-btn-ghost td-btn-level-close', 'Sulge');
      levelCloseBtn.type = 'button';
      levelCloseBtn.setAttribute('aria-label', 'Sulge mäng');
      levelHeaderRowEl.appendChild(levelCloseBtn);
    }

    var levelGridEl = el('div', 'td-level-grid');
    levelCardShellEl.appendChild(levelHeaderRowEl);
    levelCardShellEl.appendChild(levelGridEl);
    levelOverlayEl.appendChild(levelCardShellEl);

    /* Lõpukaart (peidetud kuni mängu lõpuni) */
    var overlayEl = el('div', 'td-overlay td-end-overlay');
    overlayEl.hidden = true;
    overlayEl.setAttribute('role', 'dialog');
    overlayEl.setAttribute('aria-modal', 'true');
    overlayEl.setAttribute('aria-labelledby', 'td-end-title');

    var endCardEl = el('div', 'td-end-card');
    var endBadgeEl = el('div', 'td-end-badge', '');
    var endTitleEl = el('h2', 'td-end-title', '');
    endTitleEl.id = 'td-end-title';
    var endSummaryEl = el('p', 'td-end-summary', '');
    var endPrizeBoxEl = el('div', 'td-end-prize-box');
    var endPrizeValueEl = el('div', 'td-end-prize-value', '');
    var endPrizeNoteEl = el('p', 'td-end-prize-note', '');
    endPrizeBoxEl.appendChild(endPrizeValueEl);
    endPrizeBoxEl.appendChild(endPrizeNoteEl);

    var endAchBoxEl = el('div', 'td-end-achievements');
    endAchBoxEl.hidden = true;
    var endAchHeadingEl = el('div', 'td-end-ach-heading', 'Avatud saavutused');
    var endAchListEl = el('ul', 'td-end-ach-list');
    endAchBoxEl.appendChild(endAchHeadingEl);
    endAchBoxEl.appendChild(endAchListEl);

    var codeRowEl = el('div', 'td-code-row');
    var codeValueEl = el('code', 'td-code-value', '');
    var copyCodeBtn = el('button', 'td-btn td-btn-secondary td-btn-copy', 'Kopeeri kood');
    copyCodeBtn.type = 'button';
    codeRowEl.appendChild(codeValueEl);
    codeRowEl.appendChild(copyCodeBtn);

    var endActionsEl = el('div', 'td-end-actions');
    var continueBtn = el('button', 'td-btn td-btn-primary td-btn-continue', 'Saada kood endale');
    continueBtn.type = 'button';
    var againBtn = el('button', 'td-btn td-btn-secondary td-btn-again', 'Veel üks kord');
    againBtn.type = 'button';
    endActionsEl.appendChild(continueBtn);
    endActionsEl.appendChild(againBtn);

    var endLevelsBtn = null;
    if (hasMultipleLevels) {
      endLevelsBtn = el('button', 'td-btn td-btn-secondary td-btn-end-levels', 'Tasemed');
      endLevelsBtn.type = 'button';
      endActionsEl.appendChild(endLevelsBtn);
    }

    var endCloseBtn = null;
    if (closable) {
      endCloseBtn = el('button', 'td-btn td-btn-ghost td-btn-end-close', 'Sulge');
      endCloseBtn.type = 'button';
      endActionsEl.appendChild(endCloseBtn);
    }

    endCardEl.appendChild(endBadgeEl);
    endCardEl.appendChild(endTitleEl);
    endCardEl.appendChild(endSummaryEl);
    endCardEl.appendChild(endPrizeBoxEl);
    endCardEl.appendChild(endAchBoxEl);
    endCardEl.appendChild(codeRowEl);
    endCardEl.appendChild(endActionsEl);
    overlayEl.appendChild(endCardEl);

    shellEl.appendChild(headerEl);
    shellEl.appendChild(mainEl);
    shellEl.appendChild(liveEl);
    rootEl.appendChild(shellEl);
    rootEl.appendChild(levelOverlayEl);
    rootEl.appendChild(overlayEl);
    host.appendChild(rootEl);

    function announce(message) {
      if (!message) {
        return;
      }
      liveEl.textContent = '';
      liveEl.textContent = message;
    }

    /* Saavutuste kontroll ja toast-järjekord */
    function resetAchievementTracking() {
      var list, i;
      seenAchievements = {};
      achievementToastQueue = [];
      toastActive = false;
      if (achievementToastTimer) {
        clearTimeout(achievementToastTimer);
        achievementToastTimer = null;
      }
      achToastEl.hidden = true;
      if (typeof Engine.getAchievements === 'function') {
        list = Engine.getAchievements(game);
        for (i = 0; i < list.length; i += 1) {
          if (list[i].unlocked) {
            seenAchievements[list[i].id] = true;
          }
        }
      }
    }

    function showNextAchievementToast() {
      var item;
      if (destroyed) {
        return;
      }
      if (achievementToastQueue.length === 0) {
        toastActive = false;
        achToastEl.hidden = true;
        return;
      }
      toastActive = true;
      item = achievementToastQueue.shift();
      achToastTitleEl.textContent = item.name;
      achToastDescEl.textContent = item.description;
      achToastEl.hidden = false;
      sound.play('achievement');
      announce('Saavutus avatud: ' + item.name + '. ' + item.description);

      if (achievementToastTimer) {
        clearTimeout(achievementToastTimer);
      }
      achievementToastTimer = setTimeout(function () {
        achievementToastTimer = null;
        showNextAchievementToast();
      }, 3000);
    }

    function checkNewAchievements() {
      var list, i, item;
      if (typeof Engine.getAchievements !== 'function') {
        return;
      }
      list = Engine.getAchievements(game);
      for (i = 0; i < list.length; i += 1) {
        item = list[i];
        if (item.unlocked && !seenAchievements[item.id]) {
          seenAchievements[item.id] = true;
          achievementToastQueue.push(item);
        }
      }
      if (!toastActive && achievementToastQueue.length > 0) {
        showNextAchievementToast();
      }
    }

    /* Tasemevaliku kaartide joonistamine */
    function renderLevelSelect() {
      var i, lv, unlocked, completed, card, topRow, numEl, diffEl, nameEl, statusEl, reqName;
      if (!hasMultipleLevels) {
        return;
      }
      levelGridEl.innerHTML = '';
      levelCardButtons = [];

      for (i = 0; i < game.levels.length; i += 1) {
        lv = game.levels[i];
        unlocked = isLevelUnlockedInSession(i);
        completed = sessionCompletedLevels.indexOf(lv.id) !== -1;

        card = el('button', 'td-btn td-level-card' + (unlocked ? '' : ' td-level-locked') + (completed ? ' td-level-done' : ''));
        card.type = 'button';
        card.disabled = !unlocked;
        card.setAttribute('data-level-index', String(i));

        topRow = el('div', 'td-level-card-top');
        numEl = el('span', 'td-level-num', 'Tase ' + String(i + 1));
        diffEl = el('span', 'td-level-diff', formatDifficultyStars(lv.difficulty || (i + 1)));
        diffEl.setAttribute('aria-label', 'Raskus ' + String(lv.difficulty || (i + 1)) + ' viiest');
        topRow.appendChild(numEl);
        topRow.appendChild(diffEl);

        nameEl = el('strong', 'td-level-name', lv.name || ('Tase ' + String(i + 1)));

        if (!unlocked) {
          reqName = findLevelNameById(lv.unlockAfter);
          statusEl = el('span', 'td-level-status', 'Lukus: läbi ' + reqName);
        } else if (completed) {
          statusEl = el('span', 'td-level-status td-status-done', 'Läbitud');
        } else {
          statusEl = el('span', 'td-level-status td-status-open', 'Avatud');
        }

        card.appendChild(topRow);
        card.appendChild(nameEl);
        card.appendChild(statusEl);

        (function (targetIdx, targetName) {
          listen(card, 'click', function () {
            if (!isLevelUnlockedInSession(targetIdx)) {
              sound.play('error');
              return;
            }
            sound.play('click');
            startSelectedLevel(targetIdx);
            announce('Valitud tase: ' + targetName);
          });
        })(i, lv.name || ('Tase ' + String(i + 1)));

        levelGridEl.appendChild(card);
        levelCardButtons.push(card);
      }
    }

    function openLevelSelect() {
      if (!hasMultipleLevels) {
        return;
      }
      syncSessionCompletedFromGame();
      levelSelectOpen = true;
      paused = true;
      overlayEl.hidden = true;
      renderLevelSelect();
      levelOverlayEl.hidden = false;
      syncUi();
      if (levelCardButtons.length > 0) {
        try {
          levelCardButtons[0].focus();
        } catch (e) {
          /* Eirame fookusviga */
        }
      }
    }

    function closeLevelSelectOverlay() {
      levelSelectOpen = false;
      levelOverlayEl.hidden = true;
    }

    function startSelectedLevel(levelIdx) {
      closeLevelSelectOverlay();
      apiReset({ levelIndex: levelIdx });
    }

    function buildTowerPickerButtons() {
      var i, tt, btn, iconSpan, nameSpan, costSpan;
      for (i = 0; i < towerButtons.length; i += 1) {
        if (towerButtons[i].btn.parentNode) {
          towerButtons[i].btn.parentNode.removeChild(towerButtons[i].btn);
        }
      }
      towerButtons = [];
      towerListEl.innerHTML = '';

      for (i = 0; i < game.level.towerTypes.length; i += 1) {
        tt = game.level.towerTypes[i];
        btn = el('button', 'td-btn td-tower-btn');
        btn.type = 'button';
        btn.setAttribute('data-tower-id', tt.id);
        btn.style.setProperty('--td-tower-accent', getTowerColor(theme, tt.id, i));

        iconSpan = el('span', 'td-tower-icon');
        iconSpan.innerHTML = getTowerIconSvg(theme, tt.id);

        nameSpan = el('span', 'td-tower-name', getTowerDisplayName(theme, tt));
        costSpan = el('span', 'td-tower-cost', String(tt.cost));

        btn.appendChild(iconSpan);
        btn.appendChild(nameSpan);
        btn.appendChild(costSpan);

        (function (typeId, displayName) {
          listen(btn, 'click', function () {
            if (game.completed) {
              return;
            }
            selectedTowerType = typeId;
            selectedTowerId = null;
            sound.play('click');
            announce('Valitud torn: ' + displayName);
            syncUi();
            drawBoard();
          });
        })(tt.id, getTowerDisplayName(theme, tt));

        towerListEl.appendChild(btn);
        towerButtons.push({
          id: tt.id,
          cost: tt.cost,
          name: getTowerDisplayName(theme, tt),
          btn: btn
        });
      }
    }

    function buildChallengeChoiceButtons() {
      var i, btn;
      challengeChoicesEl.innerHTML = '';
      challengeChoiceButtons = [];
      for (i = 0; i < 4; i += 1) {
        btn = el('button', 'td-btn td-btn-choice', '');
        btn.type = 'button';
        (function (choiceIndex) {
          listen(btn, 'click', function () {
            handleChallengeAnswer(choiceIndex);
          });
        })(i);
        challengeChoicesEl.appendChild(btn);
        challengeChoiceButtons.push(btn);
      }
    }

    buildTowerPickerButtons();
    buildChallengeChoiceButtons();

    function maybeEmitScoreChange(forceEmit) {
      if (!forceEmit && game.score === lastReportedScore && game.lives === lastReportedLives) {
        return;
      }
      lastReportedScore = game.score;
      lastReportedLives = game.lives;
      var payload = {
        module: MODULE_ID,
        score: game.score,
        waves: game.wavesCleared,
        wave: game.wave,
        wavesTotal: game.wavesTotal,
        lives: game.lives,
        coins: game.coins
      };
      emitEvent(host, 'scorechange', payload, opts.onScoreChange, {
        score: game.score,
        waves: game.wavesCleared,
        wave: game.wave,
        wavesTotal: game.wavesTotal,
        lives: game.lives,
        coins: game.coins
      });
    }

    function renderEndCardAchievements() {
      var allAch, unlocked, i, li, titleStrong, descSpan;
      endAchListEl.innerHTML = '';
      if (typeof Engine.getAchievements !== 'function') {
        endAchBoxEl.hidden = true;
        return;
      }
      allAch = Engine.getAchievements(game);
      unlocked = [];
      for (i = 0; i < allAch.length; i += 1) {
        if (allAch[i].unlocked) {
          unlocked.push(allAch[i]);
        }
      }
      if (unlocked.length === 0) {
        endAchBoxEl.hidden = true;
        return;
      }
      endAchHeadingEl.textContent = 'Avatud saavutused (' + String(unlocked.length) + ')';
      for (i = 0; i < unlocked.length; i += 1) {
        li = el('li', 'td-end-ach-item');
        titleStrong = el('strong', 'td-end-ach-name', unlocked[i].name);
        descSpan = el('span', 'td-end-ach-desc', unlocked[i].description);
        li.appendChild(titleStrong);
        li.appendChild(descSpan);
        endAchListEl.appendChild(li);
      }
      endAchBoxEl.hidden = false;
    }

    function triggerCompletionIfNeeded() {
      if (!game.completed || completionEmitted) {
        return;
      }
      completionEmitted = true;
      syncSessionCompletedFromGame();
      checkNewAchievements();
      maybeEmitScoreChange(true);
      var outcome = Engine.getOutcome(game);
      sound.play(game.won ? 'win' : 'lose');
      renderEndCard(outcome);
      announce(
        (game.won ? 'Võit! ' : 'Mäng läbi! ') +
        'Kaitstud lained: ' + String(outcome.waves) + ' / ' + String(outcome.wavesTotal) +
        '. Auhind: ' + outcome.label + ' ' + outcome.prize + ', kood ' + outcome.code + '.'
      );
      emitEvent(host, 'complete', outcome, opts.onComplete);
    }

    function renderEndCard(outcome) {
      closeLevelSelectOverlay();
      endBadgeEl.textContent = outcome.label;
      endTitleEl.textContent = outcome.solved ? 'Kõik lained kaitstud!' : 'Kaitseliin murti läbi';
      endSummaryEl.textContent =
        (game.level.name ? (game.level.name + ' | ') : '') +
        'Kaitstud lained: ' + String(outcome.waves) + ' / ' + String(outcome.wavesTotal) +
        ' | Elud: ' + String(outcome.lives);
      endPrizeValueEl.textContent = outcome.prize;
      endPrizeNoteEl.textContent = outcome.note;
      codeValueEl.textContent = outcome.code;
      copyCodeBtn.textContent = 'Kopeeri kood';
      renderEndCardAchievements();
      overlayEl.hidden = false;
      try {
        continueBtn.focus();
      } catch (e) {
        /* Eirame fookusviga */
      }
    }

    function syncChallengeUi() {
      var ch = game.challenge;
      var cur, i, btn, secsLeft;
      if (!ch || !ch.enabled) {
        challengeCardEl.hidden = true;
        return;
      }
      challengeCardEl.hidden = false;
      cur = ch.current;

      if (cur) {
        renderedCooldownBucket = -1;
        if (renderedChallengeRef !== cur) {
          renderedChallengeRef = cur;
          challengeRewardEl.textContent = '+' + String(cur.reward) + ' münti';
          challengePromptEl.textContent = cur.prompt;
          if (cur.choices.length !== challengeChoiceButtons.length) {
            challengeChoicesEl.innerHTML = '';
            challengeChoiceButtons = [];
            for (i = 0; i < cur.choices.length; i += 1) {
              btn = el('button', 'td-btn td-btn-choice', '');
              btn.type = 'button';
              (function (idx) {
                listen(btn, 'click', function () {
                  handleChallengeAnswer(idx);
                });
              })(i);
              challengeChoicesEl.appendChild(btn);
              challengeChoiceButtons.push(btn);
            }
          }
          for (i = 0; i < challengeChoiceButtons.length; i += 1) {
            btn = challengeChoiceButtons[i];
            if (i < cur.choices.length) {
              btn.hidden = false;
              btn.disabled = Boolean(game.completed);
              btn.textContent = cur.choices[i];
            } else {
              btn.hidden = true;
            }
          }
        } else {
          for (i = 0; i < challengeChoiceButtons.length; i += 1) {
            challengeChoiceButtons[i].disabled = Boolean(game.completed);
          }
        }
      } else {
        renderedChallengeRef = null;
        secsLeft = Math.max(1, Math.ceil((ch.cooldownMs || 0) / 1000));
        if (renderedCooldownBucket !== secsLeft) {
          renderedCooldownBucket = secsLeft;
          challengeRewardEl.textContent = 'Oota ' + String(secsLeft) + ' s';
          challengePromptEl.textContent = 'Vale vastus. Uus ülesanne saabub ' + String(secsLeft) + ' s pärast.';
        }
        for (i = 0; i < challengeChoiceButtons.length; i += 1) {
          challengeChoiceButtons[i].disabled = true;
        }
      }
    }

    function handleBranchClick(towerId, branchId) {
      var check, updatedTower;
      if (!towerId || !branchId || game.completed || typeof Engine.canBranch !== 'function') {
        return;
      }
      check = Engine.canBranch(game, towerId, branchId);
      if (!check.ok) {
        sound.play('error');
        if (check.reason === 'not_enough_coins') {
          announce('Eriharu valimiseks napib münte.');
        }
        return;
      }
      game = Engine.branch(game, towerId, branchId);
      updatedTower = findTowerById(game, towerId);
      renderedBranchTowerKey = '';
      sound.play('upgrade');
      announce('Valitud eriharu: ' + (updatedTower && updatedTower.branchName ? updatedTower.branchName : branchId) + '.');
      checkNewAchievements();
      syncUi();
      drawBoard();
    }

    function syncBranchUi(selectedTower) {
      var branchCheck, branches, key, i, br, btn, topLine, nameSpan, costSpan, descSpan, itemCheck;
      if (!selectedTower || typeof Engine.canBranch !== 'function') {
        branchBoxEl.hidden = true;
        renderedBranchTowerKey = '';
        return;
      }
      branchCheck = Engine.canBranch(game, selectedTower.id);
      branches = (branchCheck && Array.isArray(branchCheck.branches)) ? branchCheck.branches : [];

      if (branches.length === 0 || (!branchCheck.ok && branchCheck.reason !== 'not_enough_coins')) {
        branchBoxEl.hidden = true;
        renderedBranchTowerKey = '';
        return;
      }

      branchBoxEl.hidden = false;
      key = selectedTower.id + ':' + String(selectedTower.level) + ':' + String(branches.length);

      if (renderedBranchTowerKey !== key) {
        renderedBranchTowerKey = key;
        branchListEl.innerHTML = '';
        branchButtons = [];
        for (i = 0; i < branches.length; i += 1) {
          br = branches[i];
          btn = el('button', 'td-btn td-branch-btn');
          btn.type = 'button';
          btn.setAttribute('data-branch-id', br.id);

          topLine = el('span', 'td-branch-top');
          nameSpan = el('strong', 'td-branch-name', (br.slot ? (br.slot + ': ') : '') + br.name);
          costSpan = el('span', 'td-branch-cost', String(br.cost));
          topLine.appendChild(nameSpan);
          topLine.appendChild(costSpan);

          descSpan = el('span', 'td-branch-desc', br.description || '');
          btn.appendChild(topLine);
          if (br.description) {
            btn.appendChild(descSpan);
          }

          (function (tid, bid) {
            listen(btn, 'click', function () {
              handleBranchClick(tid, bid);
            });
          })(selectedTower.id, br.id);

          branchListEl.appendChild(btn);
          branchButtons.push({
            id: br.id,
            btn: btn
          });
        }
      }

      for (i = 0; i < branchButtons.length; i += 1) {
        itemCheck = Engine.canBranch(game, selectedTower.id, branchButtons[i].id);
        branchButtons[i].btn.disabled = !itemCheck.ok;
      }
    }

    function syncInspectorUi() {
      var selectedTower = findTowerById(game, selectedTowerId);
      var upgCheck, branchCheck, refund, towerTypeObj, towerTitle, activeTypeObj, i, j, hasBranchesReady;

      if (selectedTower) {
        towerTypeObj = null;
        for (i = 0; i < game.level.towerTypes.length; i += 1) {
          if (game.level.towerTypes[i].id === selectedTower.type) {
            towerTypeObj = game.level.towerTypes[i];
            break;
          }
        }
        towerTitle = selectedTower.branchName
          ? selectedTower.branchName
          : (towerTypeObj ? getTowerDisplayName(theme, towerTypeObj) : selectedTower.name);
        upgCheck = Engine.canUpgrade(game, selectedTower.id);
        branchCheck = (typeof Engine.canBranch === 'function')
          ? Engine.canBranch(game, selectedTower.id)
          : { ok: false, branches: [] };
        hasBranchesReady = Boolean(
          branchCheck &&
          Array.isArray(branchCheck.branches) &&
          branchCheck.branches.length > 0 &&
          (branchCheck.ok || branchCheck.reason === 'not_enough_coins')
        );
        refund = Engine.getSellRefund(game, selectedTower.id);

        inspectorInfoEl.textContent =
          towerTitle + ' (tase ' + String(selectedTower.level) +
          (selectedTower.branchSlot ? (', haru ' + selectedTower.branchSlot) : ('/' + String(selectedTower.maxLevel))) +
          ') | Kahju ' + String(selectedTower.damage) + ' | Ulatus ' + String(selectedTower.range);

        syncBranchUi(selectedTower);

        if (hasBranchesReady) {
          upgradeBtn.hidden = true;
        } else {
          upgradeBtn.hidden = false;
          if (upgCheck.reason === 'max_level') {
            upgradeBtn.textContent = 'Maksimum';
            upgradeBtn.disabled = true;
          } else {
            upgradeBtn.textContent = 'Täienda (' + String(upgCheck.cost) + ')';
            upgradeBtn.disabled = !upgCheck.ok;
          }
        }

        sellBtn.textContent = 'Müü (+' + String(refund) + ')';
        sellBtn.disabled = Boolean(game.completed);
        return;
      }

      selectedTowerId = null;
      syncBranchUi(null);
      upgradeBtn.hidden = false;
      upgradeBtn.textContent = 'Täienda';
      upgradeBtn.disabled = true;
      sellBtn.textContent = 'Müü';
      sellBtn.disabled = true;

      activeTypeObj = null;
      for (j = 0; j < game.level.towerTypes.length; j += 1) {
        if (game.level.towerTypes[j].id === selectedTowerType) {
          activeTypeObj = game.level.towerTypes[j];
          break;
        }
      }

      if (activeTypeObj) {
        inspectorInfoEl.textContent =
          'Ehitamiseks: ' + getTowerDisplayName(theme, activeTypeObj) +
          ' (' + String(activeTypeObj.cost) + ' münti). ' +
          (activeTypeObj.description || 'Klõpsa rohelisel platsil.');
      } else {
        inspectorInfoEl.textContent = 'Vali torn või klõpsa ehitatud tornil täiendamiseks.';
      }
    }

    function syncUi() {
      var i, item, shownWave;
      livesValueEl.textContent = String(game.lives);
      coinsValueEl.textContent = String(game.coins);
      shownWave = game.waveActive ? game.wave : game.wavesCleared;
      waveValueEl.textContent = String(shownWave) + '/' + String(game.wavesTotal);
      if (hasMultipleLevels) {
        levelBadgeEl.textContent = game.level.name || '';
      }

      if (game.completed) {
        startWaveBtn.textContent = 'Mäng lõppenud';
        startWaveBtn.disabled = true;
      } else if (game.waveActive) {
        startWaveBtn.textContent = 'Laine ' + String(game.wave) + ' käib';
        startWaveBtn.disabled = true;
      } else {
        startWaveBtn.textContent = 'Alusta lainet';
        startWaveBtn.disabled = false;
      }

      speedBtn.textContent = speedMultiplier === 2 ? 'x2' : 'x1';
      speedBtn.setAttribute('aria-pressed', speedMultiplier === 2 ? 'true' : 'false');

      pauseBtn.textContent = paused ? 'Jätka' : 'Paus';
      pauseBtn.setAttribute('aria-pressed', paused ? 'true' : 'false');

      var sndOn = sound.isEnabled();
      soundBtn.textContent = sndOn ? 'Heli' : 'Vaikne';
      soundBtn.setAttribute('aria-pressed', sndOn ? 'true' : 'false');

      for (i = 0; i < towerButtons.length; i += 1) {
        item = towerButtons[i];
        var isSelected = (!selectedTowerId && selectedTowerType === item.id);
        var canAfford = game.coins >= item.cost;
        if (isSelected) {
          item.btn.classList.add('td-is-selected');
        } else {
          item.btn.classList.remove('td-is-selected');
        }
        if (!canAfford) {
          item.btn.classList.add('td-is-unaffordable');
        } else {
          item.btn.classList.remove('td-is-unaffordable');
        }
        item.btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
        item.btn.disabled = Boolean(game.completed);
      }

      syncInspectorUi();
      syncChallengeUi();
    }

    /* Mängulaua joonistamine Canvas'ele */
    var canvasMetrics = {
      cssW: 360,
      cssH: 240,
      dpr: 1,
      cellSize: 30
    };

    function resizeCanvas() {
      var rect;
      if (!boardStageEl || typeof boardStageEl.getBoundingClientRect !== 'function') {
        return;
      }
      rect = boardStageEl.getBoundingClientRect();
      var availW = Math.max(120, Math.floor(rect.width - 4));
      var availH = Math.max(80, Math.floor(rect.height - 4));
      var gridW = game.level.grid.w;
      var gridH = game.level.grid.h;
      var aspect = gridW / gridH;

      var targetW = availW;
      var targetH = Math.floor(targetW / aspect);
      if (targetH > availH) {
        targetH = availH;
        targetW = Math.floor(targetH * aspect);
      }

      targetW = Math.max(gridW * 10, targetW);
      targetH = Math.max(gridH * 10, targetH);

      var dpr = (typeof root.devicePixelRatio === 'number' && root.devicePixelRatio > 0)
        ? Math.min(2, root.devicePixelRatio)
        : 1;

      canvasEl.style.width = String(targetW) + 'px';
      canvasEl.style.height = String(targetH) + 'px';
      canvasEl.width = Math.round(targetW * dpr);
      canvasEl.height = Math.round(targetH * dpr);

      canvasMetrics.cssW = targetW;
      canvasMetrics.cssH = targetH;
      canvasMetrics.dpr = dpr;
      canvasMetrics.cellSize = targetW / gridW;
      drawBoard();
    }

    function drawTowerGlyph(ctx, tower, tx, ty, cs, tColor, tIndex) {
      ctx.fillStyle = tColor;
      if (tower.type === 'rapid' || (!tower.type && tIndex % 6 === 0)) {
        ctx.beginPath();
        ctx.moveTo(tx, ty - cs * 0.24);
        ctx.lineTo(tx + cs * 0.21, ty + cs * 0.18);
        ctx.lineTo(tx, ty + cs * 0.10);
        ctx.lineTo(tx - cs * 0.21, ty + cs * 0.18);
        ctx.closePath();
        ctx.fill();
      } else if (tower.type === 'heavy') {
        ctx.fillRect(tx - cs * 0.20, ty - cs * 0.10, cs * 0.40, cs * 0.26);
        ctx.fillRect(tx - cs * 0.08, ty - cs * 0.27, cs * 0.16, cs * 0.20);
      } else if (tower.type === 'frost') {
        ctx.beginPath();
        ctx.moveTo(tx, ty - cs * 0.25);
        ctx.lineTo(tx + cs * 0.25, ty);
        ctx.lineTo(tx, ty + cs * 0.25);
        ctx.lineTo(tx - cs * 0.25, ty);
        ctx.closePath();
        ctx.fill();
      } else if (tower.type === 'arc') {
        ctx.beginPath();
        ctx.moveTo(tx + cs * 0.04, ty - cs * 0.26);
        ctx.lineTo(tx - cs * 0.18, ty + cs * 0.03);
        ctx.lineTo(tx - cs * 0.01, ty + cs * 0.03);
        ctx.lineTo(tx - cs * 0.06, ty + cs * 0.26);
        ctx.lineTo(tx + cs * 0.18, ty - cs * 0.04);
        ctx.lineTo(tx + cs * 0.01, ty - cs * 0.04);
        ctx.closePath();
        ctx.fill();
      } else if (tower.type === 'toxin') {
        ctx.beginPath();
        ctx.arc(tx, ty + cs * 0.05, cs * 0.17, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(tx, ty - cs * 0.24);
        ctx.lineTo(tx + cs * 0.15, ty + cs * 0.02);
        ctx.lineTo(tx - cs * 0.15, ty + cs * 0.02);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#0f1f33';
        ctx.beginPath();
        ctx.arc(tx - cs * 0.05, ty + cs * 0.07, cs * 0.045, 0, Math.PI * 2);
        ctx.arc(tx + cs * 0.06, ty + cs * 0.03, cs * 0.035, 0, Math.PI * 2);
        ctx.fill();
      } else if (tower.type === 'lance') {
        ctx.beginPath();
        ctx.moveTo(tx, ty - cs * 0.29);
        ctx.lineTo(tx + cs * 0.14, ty - cs * 0.05);
        ctx.lineTo(tx + cs * 0.06, ty - cs * 0.05);
        ctx.lineTo(tx + cs * 0.06, ty + cs * 0.24);
        ctx.lineTo(tx - cs * 0.06, ty + cs * 0.24);
        ctx.lineTo(tx - cs * 0.06, ty - cs * 0.05);
        ctx.lineTo(tx - cs * 0.14, ty - cs * 0.05);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(tx, ty, cs * 0.20, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function drawShotEffect(ctx, shot, cs, colors) {
      var fx = (shot.fromX + 0.5) * cs;
      var fy = (shot.fromY + 0.5) * cs;
      var tx = (shot.toX + 0.5) * cs;
      var ty = (shot.toY + 0.5) * cs;
      var baseColor = getTowerColor(theme, shot.type, 0);
      var k, p0, p1, mx, my, dx, dy, len, nx, ny, jitter;

      if (shot.effect === 'chain' && Array.isArray(shot.points) && shot.points.length >= 2) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(199, 125, 255, 0.45)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        for (k = 0; k < shot.points.length - 1; k += 1) {
          p0 = shot.points[k];
          p1 = shot.points[k + 1];
          dx = (p1.x - p0.x) * cs;
          dy = (p1.y - p0.y) * cs;
          len = Math.sqrt(dx * dx + dy * dy) || 1;
          nx = -dy / len;
          ny = dx / len;
          jitter = ((k % 2 === 0) ? 1 : -1) * cs * 0.14;
          mx = ((p0.x + p1.x) * 0.5 + 0.5) * cs + nx * jitter;
          my = ((p0.y + p1.y) * 0.5 + 0.5) * cs + ny * jitter;
          if (k === 0) {
            ctx.moveTo((p0.x + 0.5) * cs, (p0.y + 0.5) * cs);
          }
          ctx.lineTo(mx, my);
          ctx.lineTo((p1.x + 0.5) * cs, (p1.y + 0.5) * cs);
        }
        ctx.stroke();

        ctx.strokeStyle = '#f3d9ff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      } else if (shot.effect === 'poison') {
        ctx.save();
        ctx.strokeStyle = 'rgba(170, 204, 0, 0.65)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(tx, ty);
        ctx.stroke();

        ctx.fillStyle = 'rgba(130, 210, 40, 0.34)';
        ctx.beginPath();
        ctx.arc(tx, ty, cs * 0.38, 0, Math.PI * 2);
        ctx.arc(tx - cs * 0.16, ty + cs * 0.10, cs * 0.24, 0, Math.PI * 2);
        ctx.arc(tx + cs * 0.18, ty - cs * 0.08, cs * 0.22, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(190, 245, 70, 0.75)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(tx, ty, cs * 0.34, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (shot.effect === 'pierce') {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(255, 117, 143, 0.42)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(tx, ty);
        ctx.stroke();

        ctx.strokeStyle = '#ffe5ec';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.save();
        ctx.strokeStyle = baseColor;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(tx, ty);
        ctx.stroke();

        if (shot.effect === 'splash') {
          ctx.strokeStyle = colors.rangeStroke || 'rgba(255, 209, 102, 0.65)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(tx, ty, cs * 0.36, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    function drawSingleEnemy(ctx, enemy, cs, colors) {
      var ex = (enemy.x + 0.5) * cs;
      var baseEy = (enemy.y + 0.5) * cs;
      var isFlying = enemy.flying === true;
      var ey = isFlying ? (baseEy - cs * 0.16) : baseEy;
      var eIndex = 0;
      var j, eColor, isSlowed, isPoisoned, isStunned, isBoss, rSize, barW, barH, barX, barY, hpRatio;

      for (j = 0; j < game.level.enemyTypes.length; j += 1) {
        if (game.level.enemyTypes[j].id === enemy.type) {
          eIndex = j;
          break;
        }
      }
      eColor = getEnemyColor(theme, enemy.type, eIndex);

      isSlowed = false;
      isPoisoned = false;
      isStunned = false;
      for (j = 0; j < enemy.effects.length; j += 1) {
        if (enemy.effects[j].type === 'slow') {
          isSlowed = true;
        } else if (enemy.effects[j].type === 'poison') {
          isPoisoned = true;
        } else if (enemy.effects[j].type === 'stun') {
          isStunned = true;
        }
      }

      /* Lendava vaenlase vari maapinnal */
      if (isFlying) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
        ctx.beginPath();
        ctx.ellipse(ex, baseEy + cs * 0.16, cs * 0.24, cs * 0.11, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      if (isPoisoned) {
        ctx.fillStyle = 'rgba(130, 215, 40, 0.32)';
        ctx.beginPath();
        ctx.arc(ex, ey, cs * 0.31, 0, Math.PI * 2);
        ctx.fill();
      }
      if (isSlowed) {
        ctx.strokeStyle = '#80ed99';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ex, ey, cs * 0.28, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (isStunned) {
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ex, ey, cs * 0.33, 0, Math.PI * 2);
        ctx.stroke();
      }

      isBoss = enemy.maxHp >= 1500;
      ctx.fillStyle = eColor;
      ctx.strokeStyle = isBoss ? '#ffd166' : '#101d2e';
      ctx.lineWidth = isBoss ? 2.5 : 1.5;

      if (isFlying || enemy.type === 'glider') {
        ctx.beginPath();
        ctx.moveTo(ex + cs * 0.26, ey);
        ctx.lineTo(ex - cs * 0.16, ey - cs * 0.24);
        ctx.lineTo(ex - cs * 0.06, ey);
        ctx.lineTo(ex - cs * 0.16, ey + cs * 0.24);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (enemy.type === 'plated' || enemy.armor > 0) {
        ctx.beginPath();
        ctx.moveTo(ex, ey - cs * 0.24);
        ctx.lineTo(ex + cs * 0.22, ey - cs * 0.10);
        ctx.lineTo(ex + cs * 0.20, ey + cs * 0.14);
        ctx.lineTo(ex, ey + cs * 0.25);
        ctx.lineTo(ex - cs * 0.20, ey + cs * 0.14);
        ctx.lineTo(ex - cs * 0.22, ey - cs * 0.10);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#e2edf5';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (enemy.type === 'mender' || enemy.regen > 0) {
        ctx.beginPath();
        ctx.arc(ex, ey, cs * 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(ex - cs * 0.04, ey - cs * 0.13, cs * 0.08, cs * 0.26);
        ctx.fillRect(ex - cs * 0.13, ey - cs * 0.04, cs * 0.26, cs * 0.08);
      } else if (enemy.type === 'scout') {
        ctx.beginPath();
        ctx.moveTo(ex, ey - cs * 0.21);
        ctx.lineTo(ex + cs * 0.21, ey);
        ctx.lineTo(ex, ey + cs * 0.21);
        ctx.lineTo(ex - cs * 0.21, ey);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (enemy.type === 'tank') {
        rSize = isBoss ? (cs * 0.58) : (cs * 0.44);
        ctx.fillRect(ex - rSize / 2, ey - rSize / 2, rSize, rSize);
        ctx.strokeRect(ex - rSize / 2, ey - rSize / 2, rSize, rSize);
      } else {
        ctx.beginPath();
        ctx.arc(ex, ey, cs * 0.21, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      barW = isBoss ? (cs * 0.78) : (cs * 0.56);
      barH = Math.max(3, cs * (isBoss ? 0.12 : 0.09));
      barX = ex - barW / 2;
      barY = ey - cs * (isBoss ? 0.44 : 0.36);
      hpRatio = enemy.maxHp > 0 ? Math.max(0, Math.min(1, enemy.hp / enemy.maxHp)) : 0;

      ctx.fillStyle = colors.hpBg || '#2b1924';
      ctx.fillRect(barX, barY, barW, barH);
      ctx.fillStyle = hpRatio > 0.35 ? (colors.hpFill || '#5ad18a') : (colors.hpLow || '#ef6461');
      ctx.fillRect(barX, barY, barW * hpRatio, barH);
    }

    function drawBoard() {
      if (!canvasEl || typeof canvasEl.getContext !== 'function') {
        return;
      }
      var ctx = canvasEl.getContext('2d');
      if (!ctx) {
        return;
      }

      var w = canvasMetrics.cssW;
      var h = canvasMetrics.cssH;
      var dpr = canvasMetrics.dpr;
      var cs = canvasMetrics.cellSize;
      var gridW = game.level.grid.w;
      var gridH = game.level.grid.h;
      var colors = theme.colors;
      var i, j, p, pathsList, path, spot, tower, shot;
      var startMarkers, endMarkers, keyStr, groundEnemies, flyingEnemies;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      /* Taust */
      ctx.fillStyle = colors.boardBg || '#182c47';
      ctx.fillRect(0, 0, w, h);

      /* Ruudustik */
      ctx.strokeStyle = colors.gridLine || 'rgba(255, 255, 255, 0.07)';
      ctx.lineWidth = 1;
      for (i = 1; i < gridW; i += 1) {
        ctx.beginPath();
        ctx.moveTo(i * cs, 0);
        ctx.lineTo(i * cs, h);
        ctx.stroke();
      }
      for (j = 1; j < gridH; j += 1) {
        ctx.beginPath();
        ctx.moveTo(0, j * cs);
        ctx.lineTo(w, j * cs);
        ctx.stroke();
      }

      /* Kõik rajad (ühe- ja mitmerajalised tasemed) */
      pathsList = getLevelPathsList(game.level);
      if (pathsList.length > 0) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.strokeStyle = colors.pathOuter || '#354f6e';
        ctx.lineWidth = cs * 0.72;
        for (p = 0; p < pathsList.length; p += 1) {
          path = pathsList[p];
          if (path.length < 2) { continue; }
          ctx.beginPath();
          ctx.moveTo((path[0].x + 0.5) * cs, (path[0].y + 0.5) * cs);
          for (i = 1; i < path.length; i += 1) {
            ctx.lineTo((path[i].x + 0.5) * cs, (path[i].y + 0.5) * cs);
          }
          ctx.stroke();
        }

        ctx.strokeStyle = colors.pathInner || '#4b6b8f';
        ctx.lineWidth = cs * 0.52;
        for (p = 0; p < pathsList.length; p += 1) {
          path = pathsList[p];
          if (path.length < 2) { continue; }
          ctx.beginPath();
          ctx.moveTo((path[0].x + 0.5) * cs, (path[0].y + 0.5) * cs);
          for (i = 1; i < path.length; i += 1) {
            ctx.lineTo((path[i].x + 0.5) * cs, (path[i].y + 0.5) * cs);
          }
          ctx.stroke();
        }

        startMarkers = {};
        endMarkers = {};
        for (p = 0; p < pathsList.length; p += 1) {
          path = pathsList[p];
          if (path.length < 2) { continue; }
          keyStr = String(path[0].x) + ',' + String(path[0].y);
          if (!startMarkers[keyStr]) {
            startMarkers[keyStr] = true;
            ctx.fillStyle = '#5ad18a';
            ctx.beginPath();
            ctx.arc((path[0].x + 0.5) * cs, (path[0].y + 0.5) * cs, cs * 0.24, 0, Math.PI * 2);
            ctx.fill();
          }
          var endPt = path[path.length - 1];
          keyStr = String(endPt.x) + ',' + String(endPt.y);
          if (!endMarkers[keyStr]) {
            endMarkers[keyStr] = true;
            var endX = (endPt.x + 0.5) * cs;
            var endY = (endPt.y + 0.5) * cs;
            ctx.fillStyle = '#ffd166';
            ctx.beginPath();
            ctx.moveTo(endX, endY - cs * 0.28);
            ctx.lineTo(endX + cs * 0.24, endY - cs * 0.12);
            ctx.lineTo(endX + cs * 0.18, endY + cs * 0.22);
            ctx.lineTo(endX, endY + cs * 0.30);
            ctx.lineTo(endX - cs * 0.18, endY + cs * 0.22);
            ctx.lineTo(endX - cs * 0.24, endY - cs * 0.12);
            ctx.closePath();
            ctx.fill();
          }
        }
      }

      /* Ehitusplatsid */
      var pad = cs * 0.12;
      for (i = 0; i < game.level.buildSpots.length; i += 1) {
        spot = game.level.buildSpots[i];
        var sx = spot.x * cs + pad;
        var sy = spot.y * cs + pad;
        var sw = cs - pad * 2;
        ctx.fillStyle = colors.spotFill || 'rgba(120, 194, 164, 0.18)';
        ctx.strokeStyle = colors.spotStroke || '#78c2a4';
        ctx.lineWidth = 1.5;
        ctx.fillRect(sx, sy, sw, sw);
        ctx.strokeRect(sx, sy, sw, sw);

        if (!findTowerAt(game, spot.x, spot.y)) {
          var cx = (spot.x + 0.5) * cs;
          var cy = (spot.y + 0.5) * cs;
          ctx.strokeStyle = 'rgba(120, 194, 164, 0.6)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(cx - cs * 0.12, cy);
          ctx.lineTo(cx + cs * 0.12, cy);
          ctx.moveTo(cx, cy - cs * 0.12);
          ctx.lineTo(cx, cy + cs * 0.12);
          ctx.stroke();
        }
      }

      /* Laskeulatuse ring */
      var activeTower = findTowerById(game, selectedTowerId);
      var previewRange = 0;
      var rangeCenterX = 0;
      var rangeCenterY = 0;

      if (activeTower) {
        previewRange = activeTower.range;
        rangeCenterX = (activeTower.x + 0.5) * cs;
        rangeCenterY = (activeTower.y + 0.5) * cs;
      } else if (boardHasFocus && selectedTowerType && isSpotBuildable(game.level, cursorX, cursorY)) {
        for (i = 0; i < game.level.towerTypes.length; i += 1) {
          if (game.level.towerTypes[i].id === selectedTowerType) {
            previewRange = game.level.towerTypes[i].range;
            break;
          }
        }
        rangeCenterX = (cursorX + 0.5) * cs;
        rangeCenterY = (cursorY + 0.5) * cs;
      }

      if (previewRange > 0) {
        ctx.fillStyle = colors.rangeFill || 'rgba(255, 209, 102, 0.14)';
        ctx.strokeStyle = colors.rangeStroke || 'rgba(255, 209, 102, 0.65)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(rangeCenterX, rangeCenterY, previewRange * cs, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      /* Tornid */
      for (i = 0; i < game.towers.length; i += 1) {
        tower = game.towers[i];
        var tx = (tower.x + 0.5) * cs;
        var ty = (tower.y + 0.5) * cs;
        var tIndex = 0;
        for (j = 0; j < game.level.towerTypes.length; j += 1) {
          if (game.level.towerTypes[j].id === tower.type) {
            tIndex = j;
            break;
          }
        }
        var tColor = getTowerColor(theme, tower.type, tIndex);

        ctx.fillStyle = tower.branch ? '#162c47' : '#0f1f33';
        ctx.beginPath();
        ctx.arc(tx, ty, cs * 0.37, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = (selectedTowerId === tower.id)
          ? (colors.spotFocus || '#ffd166')
          : (tower.branch ? '#ffd166' : tColor);
        ctx.lineWidth = (selectedTowerId === tower.id || tower.branch) ? 2.5 : 1.5;
        ctx.stroke();

        drawTowerGlyph(ctx, tower, tx, ty, cs, tColor, tIndex);

        for (j = 0; j < tower.level; j += 1) {
          var pipX = tx - ((tower.level - 1) * cs * 0.11) / 2 + j * cs * 0.11;
          var pipY = ty + cs * 0.30;
          ctx.fillStyle = (j >= 3) ? '#ffd166' : '#ffffff';
          ctx.beginPath();
          ctx.arc(pipX, pipY, Math.max(1.8, cs * 0.042), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      /* Maapealsed ja lendavad vaenlased eraldi kihtidena */
      groundEnemies = [];
      flyingEnemies = [];
      for (i = 0; i < game.enemies.length; i += 1) {
        if (game.enemies[i].flying) {
          flyingEnemies.push(game.enemies[i]);
        } else {
          groundEnemies.push(game.enemies[i]);
        }
      }

      for (i = 0; i < groundEnemies.length; i += 1) {
        drawSingleEnemy(ctx, groundEnemies[i], cs, colors);
      }

      if (!reducedMotion) {
        for (i = 0; i < game.shots.length; i += 1) {
          shot = game.shots[i];
          drawShotEffect(ctx, shot, cs, colors);
        }
      }

      for (i = 0; i < flyingEnemies.length; i += 1) {
        drawSingleEnemy(ctx, flyingEnemies[i], cs, colors);
      }

      if (boardHasFocus) {
        ctx.strokeStyle = colors.spotFocus || '#ffd166';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(cursorX * cs + 2, cursorY * cs + 2, cs - 4, cs - 4);
      }

      ctx.restore();
    }

    /* Mängija tegevused */
    function interactWithCell(gx, gy) {
      if (game.completed || levelSelectOpen) {
        return;
      }
      cursorX = gx;
      cursorY = gy;

      var existing = findTowerAt(game, gx, gy);
      if (existing) {
        selectedTowerId = existing.id;
        sound.play('click');
        announce('Valitud torn ' + (existing.branchName || existing.name) + ', tase ' + String(existing.level));
        syncUi();
        drawBoard();
        return;
      }

      if (!isSpotBuildable(game.level, gx, gy)) {
        selectedTowerId = null;
        syncUi();
        drawBoard();
        return;
      }

      if (!selectedTowerType && game.level.towerTypes.length > 0) {
        selectedTowerType = game.level.towerTypes[0].id;
      }

      var check = Engine.canBuild(game, gx, gy, selectedTowerType);
      if (!check.ok) {
        selectedTowerId = null;
        sound.play('error');
        if (check.reason === 'not_enough_coins') {
          announce('Pole piisavalt münte torni ehitamiseks. Vaja on ' + String(check.cost) + ' münti.');
        } else {
          announce('Siia ei saa torni ehitada.');
        }
        syncUi();
        drawBoard();
        return;
      }

      game = Engine.build(game, gx, gy, selectedTowerType);
      var built = findTowerAt(game, gx, gy);
      selectedTowerId = built ? built.id : null;
      sound.play('build');
      announce('Ehitati ' + (built ? getTowerDisplayName(theme, check.towerType) : 'torn') + '.');
      checkNewAchievements();
      syncUi();
      drawBoard();
    }

    function handleUpgradeClick() {
      if (!selectedTowerId || game.completed) {
        return;
      }
      var check = Engine.canUpgrade(game, selectedTowerId);
      if (!check.ok) {
        sound.play('error');
        if (check.reason === 'not_enough_coins') {
          announce('Täiendamiseks napib münte.');
        }
        return;
      }
      game = Engine.upgrade(game, selectedTowerId);
      var upgTower = findTowerById(game, selectedTowerId);
      sound.play('upgrade');
      announce('Torn täiendatud tasemele ' + String(upgTower ? upgTower.level : '') + '.');
      checkNewAchievements();
      syncUi();
      drawBoard();
    }

    function handleSellClick() {
      if (!selectedTowerId || game.completed) {
        return;
      }
      var refund = Engine.getSellRefund(game, selectedTowerId);
      game = Engine.sell(game, selectedTowerId);
      selectedTowerId = null;
      renderedBranchTowerKey = '';
      sound.play('sell');
      announce('Torn müüdud, tagastati ' + String(refund) + ' münti.');
      syncUi();
      drawBoard();
    }

    function handleStartWave() {
      if (game.completed || game.waveActive || levelSelectOpen) {
        return;
      }
      if (paused) {
        paused = false;
      }
      game = Engine.startWave(game);
      sound.play('wave');
      announce('Algas laine ' + String(game.wave) + '.');
      syncUi();
      drawBoard();
    }

    function handleChallengeAnswer(choiceIndex) {
      if (game.completed || levelSelectOpen || !game.challenge || !game.challenge.enabled || !game.challenge.current) {
        return;
      }
      var prevCorrect = game.challenge.answeredCorrect;
      var reward = game.challenge.current.reward;
      game = Engine.answerChallenge(game, choiceIndex);
      if (game.challenge.answeredCorrect > prevCorrect) {
        sound.play('correct');
        announce('Õige vastus! Lisandus ' + String(reward) + ' münti.');
      } else {
        sound.play('wrong');
        announce('Vale vastus. Uus ülesanne kolme sekundi pärast.');
      }
      checkNewAchievements();
      syncUi();
    }

    /* Sündmuste kuulajad */
    listen(canvasEl, 'focus', function () {
      boardHasFocus = true;
      drawBoard();
    });

    listen(canvasEl, 'blur', function () {
      boardHasFocus = false;
      drawBoard();
    });

    listen(canvasEl, 'click', function (evt) {
      var rect = canvasEl.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) {
        return;
      }
      var gx = Math.floor(((evt.clientX - rect.left) / rect.width) * game.level.grid.w);
      var gy = Math.floor(((evt.clientY - rect.top) / rect.height) * game.level.grid.h);
      gx = Math.max(0, Math.min(game.level.grid.w - 1, gx));
      gy = Math.max(0, Math.min(game.level.grid.h - 1, gy));
      interactWithCell(gx, gy);
    });

    listen(canvasEl, 'keydown', function (evt) {
      var key = evt.key;
      var moved = false;
      if (key === 'ArrowLeft') {
        cursorX = Math.max(0, cursorX - 1);
        moved = true;
      } else if (key === 'ArrowRight') {
        cursorX = Math.min(game.level.grid.w - 1, cursorX + 1);
        moved = true;
      } else if (key === 'ArrowUp') {
        cursorY = Math.max(0, cursorY - 1);
        moved = true;
      } else if (key === 'ArrowDown') {
        cursorY = Math.min(game.level.grid.h - 1, cursorY + 1);
        moved = true;
      } else if (key === 'Enter' || key === ' ') {
        evt.preventDefault();
        interactWithCell(cursorX, cursorY);
        return;
      } else if (key === 'Escape') {
        evt.preventDefault();
        selectedTowerId = null;
        announce('Valik tühistatud.');
        syncUi();
        drawBoard();
        return;
      }

      if (moved) {
        evt.preventDefault();
        var tAt = findTowerAt(game, cursorX, cursorY);
        if (tAt) {
          announce('Ruut ' + String(cursorX + 1) + ', ' + String(cursorY + 1) + ': ' + (tAt.branchName || tAt.name));
        } else if (isSpotBuildable(game.level, cursorX, cursorY)) {
          announce('Ruut ' + String(cursorX + 1) + ', ' + String(cursorY + 1) + ': vaba ehitusplats');
        }
        drawBoard();
      }
    });

    listen(rootEl, 'keydown', function (evt) {
      if (evt.key === 'Escape' && !game.completed && !levelSelectOpen) {
        selectedTowerId = null;
        syncUi();
        drawBoard();
      }
    });

    listen(startWaveBtn, 'click', handleStartWave);
    listen(upgradeBtn, 'click', handleUpgradeClick);
    listen(sellBtn, 'click', handleSellClick);

    if (levelsNavBtn) {
      listen(levelsNavBtn, 'click', function () {
        sound.play('click');
        openLevelSelect();
      });
    }

    if (endLevelsBtn) {
      listen(endLevelsBtn, 'click', function () {
        sound.play('click');
        openLevelSelect();
      });
    }

    listen(speedBtn, 'click', function () {
      speedMultiplier = speedMultiplier === 1 ? 2 : 1;
      sound.play('click');
      announce('Mängu kiirus x' + String(speedMultiplier));
      syncUi();
    });

    listen(pauseBtn, 'click', function () {
      if (game.completed || levelSelectOpen) {
        return;
      }
      paused = !paused;
      sound.play('click');
      announce(paused ? 'Mäng peatatud.' : 'Mäng jätkub.');
      syncUi();
    });

    listen(soundBtn, 'click', function () {
      var nowEnabled = sound.toggle();
      if (nowEnabled) {
        sound.play('click');
      }
      announce(nowEnabled ? 'Heli sisse lülitatud.' : 'Heli välja lülitatud.');
      syncUi();
    });

    listen(resetBtn, 'click', function () {
      sound.play('click');
      apiReset();
    });

    listen(againBtn, 'click', function () {
      sound.play('click');
      apiReset();
    });

    listen(copyCodeBtn, 'click', function () {
      var outcome = Engine.getOutcome(game);
      copyTextToClipboard(doc, outcome.code, function (copied) {
        copyCodeBtn.textContent = copied ? 'Kopeeritud!' : outcome.code;
        announce('Sooduskood ' + outcome.code + ' kopeeritud.');
        if (copyFeedbackTimer) {
          clearTimeout(copyFeedbackTimer);
        }
        copyFeedbackTimer = setTimeout(function () {
          if (!destroyed) {
            copyCodeBtn.textContent = 'Kopeeri kood';
          }
        }, 2000);
      });
    });

    listen(continueBtn, 'click', function () {
      var outcome = Engine.getOutcome(game);
      sound.play('click');
      emitEvent(host, 'continue', outcome, opts.onContinue);
    });

    function handleCloseAction() {
      var outcome = Engine.getOutcome(game);
      sound.play('click');
      emitEvent(host, 'close', outcome, opts.onClose);
    }

    if (closeBtn) {
      listen(closeBtn, 'click', handleCloseAction);
    }
    if (endCloseBtn) {
      listen(endCloseBtn, 'click', handleCloseAction);
    }
    if (levelCloseBtn) {
      listen(levelCloseBtn, 'click', handleCloseAction);
    }

    listen(root, 'resize', resizeCanvas);
    if (typeof root.ResizeObserver === 'function') {
      try {
        resizeObserver = new root.ResizeObserver(function () {
          if (!destroyed) {
            resizeCanvas();
          }
        });
        resizeObserver.observe(boardStageEl);
      } catch (e) {
        resizeObserver = null;
      }
    }

    /* Fikseeritud ajasammuga simulatsioonitsükkel */
    function scheduleNextFrame(cb) {
      if (typeof root.requestAnimationFrame === 'function') {
        rafId = root.requestAnimationFrame(cb);
      } else {
        fallbackTimerId = setTimeout(function () {
          cb(Date.now());
        }, Engine.TICK_MS);
      }
    }

    function cancelScheduledFrame() {
      if (rafId !== null && typeof root.cancelAnimationFrame === 'function') {
        root.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (fallbackTimerId !== null) {
        clearTimeout(fallbackTimerId);
        fallbackTimerId = null;
      }
    }

    function shouldTickSimulation() {
      if (paused || levelSelectOpen || game.completed) {
        return false;
      }
      if (game.waveActive) {
        return true;
      }
      if (game.shots && game.shots.length > 0) {
        return true;
      }
      if (game.challenge && game.challenge.enabled && !game.challenge.current && game.challenge.cooldownMs > 0) {
        return true;
      }
      return false;
    }

    function onAnimationFrame(timestamp) {
      if (destroyed) {
        return;
      }
      if (!lastFrameTime) {
        lastFrameTime = timestamp;
      }
      var deltaMs = Math.min(250, Math.max(0, timestamp - lastFrameTime));
      lastFrameTime = timestamp;

      if (shouldTickSimulation()) {
        var effectiveDelta = game.waveActive ? (deltaMs * speedMultiplier) : deltaMs;
        accumulatorMs += effectiveDelta;
        var steps = 0;
        var prevWavesCleared = game.wavesCleared;

        while (accumulatorMs >= Engine.TICK_MS && steps < 12 && shouldTickSimulation()) {
          game = Engine.step(game, 1);
          accumulatorMs -= Engine.TICK_MS;
          steps += 1;
        }

        if (steps > 0) {
          if (game.wavesCleared > prevWavesCleared && !game.completed) {
            announce('Laine ' + String(game.wavesCleared) + ' edukalt kaitstud!');
          }
          checkNewAchievements();
          maybeEmitScoreChange(false);
          syncUi();
          drawBoard();
          triggerCompletionIfNeeded();
        }
      } else {
        accumulatorMs = 0;
      }

      scheduleNextFrame(onAnimationFrame);
    }

    /* Avalik API */
    function apiReset(resetOptions) {
      if (destroyed) {
        return;
      }
      var rOpts = (resetOptions && typeof resetOptions === 'object') ? resetOptions : {};
      var targetLevelIndex = rOpts.levelIndex !== undefined
        ? rOpts.levelIndex
        : game.levelIndex;

      syncSessionCompletedFromGame();

      game = Engine.createGame({
        seed: rOpts.seed !== undefined ? rOpts.seed : opts.seed,
        levels: rOpts.levels !== undefined ? rOpts.levels : opts.levels,
        levelIndex: targetLevelIndex,
        completedLevels: sessionCompletedLevels,
        prizes: rOpts.prizes !== undefined ? rOpts.prizes : opts.prizes,
        challenge: rOpts.challenge !== undefined ? rOpts.challenge : opts.challenge
      });

      selectedTowerType = game.level.towerTypes.length > 0 ? game.level.towerTypes[0].id : null;
      selectedTowerId = null;
      cursorX = game.level.buildSpots.length > 0 ? game.level.buildSpots[0].x : 0;
      cursorY = game.level.buildSpots.length > 0 ? game.level.buildSpots[0].y : 0;
      paused = false;
      completionEmitted = false;
      accumulatorMs = 0;
      renderedChallengeRef = null;
      renderedCooldownBucket = -1;
      renderedBranchTowerKey = '';
      overlayEl.hidden = true;
      closeLevelSelectOverlay();
      resetAchievementTracking();

      buildTowerPickerButtons();
      syncUi();
      resizeCanvas();
      maybeEmitScoreChange(true);
      announce('Mäng lähtestatud.');
    }

    function apiForceWin() {
      if (destroyed) {
        return Engine.getOutcome(game);
      }
      closeLevelSelectOverlay();
      game = Engine.forceWin(game);
      syncSessionCompletedFromGame();
      paused = false;
      syncUi();
      drawBoard();
      triggerCompletionIfNeeded();
      return Engine.getOutcome(game);
    }

    function apiGetState() {
      return Engine.serialize(game);
    }

    function apiDestroy() {
      var i, item;
      if (destroyed) {
        return;
      }
      destroyed = true;
      cancelScheduledFrame();
      if (copyFeedbackTimer) {
        clearTimeout(copyFeedbackTimer);
        copyFeedbackTimer = null;
      }
      if (achievementToastTimer) {
        clearTimeout(achievementToastTimer);
        achievementToastTimer = null;
      }
      if (resizeObserver) {
        try {
          resizeObserver.disconnect();
        } catch (e) {
          /* Eirame */
        }
        resizeObserver = null;
      }
      for (i = 0; i < listeners.length; i += 1) {
        item = listeners[i];
        try {
          item.target.removeEventListener(item.eventName, item.handler, item.capture);
        } catch (e2) {
          /* Eirame */
        }
      }
      listeners = [];
      host.innerHTML = '';
    }

    /* Algkäivitus */
    resetAchievementTracking();
    syncUi();
    resizeCanvas();
    maybeEmitScoreChange(true);
    if (game.completed) {
      triggerCompletionIfNeeded();
    } else if (showLevelSelectOnStart) {
      openLevelSelect();
    }
    scheduleNextFrame(onAnimationFrame);

    return Object.freeze({
      reset: apiReset,
      destroy: apiDestroy,
      forceWin: apiForceWin,
      getState: apiGetState
    });
  }

  var TdGame = Object.freeze({
    MODULE_ID: MODULE_ID,
    mount: mount
  });

  root.AdModules = root.AdModules || {};
  root.AdModules.TdGame = TdGame;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
