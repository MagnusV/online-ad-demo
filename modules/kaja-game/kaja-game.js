(function (root) {
  'use strict';

  var host = (root && root.window) ? root.window : root;
  host.AdModules = host.AdModules || {};

  var DEFAULT_TITLE = 'Kaja mälumäng';

  /* Varuabi juhuks, kui window.AdModules.Core mõni meetod puudub */
  var fallbackSoundEnabled = true;

  function getCore() {
    return (host.AdModules && host.AdModules.Core) ? host.AdModules.Core : null;
  }

  function resolveContainer(core, target) {
    if (core && typeof core.resolveContainer === 'function') {
      return core.resolveContainer(target);
    }
    if (typeof target === 'string') {
      return host.document ? host.document.querySelector(target) : null;
    }
    if (target && target.nodeType === 1) {
      return target;
    }
    return null;
  }

  function escapeHtml(core, text) {
    var str = String(text === undefined || text === null ? '' : text);
    if (core && typeof core.escapeHtml === 'function') {
      return core.escapeHtml(str);
    }
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function emitEvent(core, hostEl, eventName, detail, callback) {
    if (core && typeof core.emit === 'function') {
      core.emit(hostEl, eventName, detail, callback);
      return;
    }
    if (hostEl && typeof hostEl.dispatchEvent === 'function' && typeof host.CustomEvent === 'function') {
      hostEl.dispatchEvent(new host.CustomEvent(eventName, {
        detail: detail,
        bubbles: true
      }));
    }
    if (typeof callback === 'function') {
      callback(detail);
    }
  }

  function isReducedMotion(core) {
    if (core && typeof core.prefersReducedMotion === 'function') {
      return Boolean(core.prefersReducedMotion());
    }
    if (host.matchMedia) {
      return Boolean(host.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }
    return false;
  }

  function isSoundEnabled(core) {
    if (core && core.Sound && typeof core.Sound.isEnabled === 'function') {
      return Boolean(core.Sound.isEnabled());
    }
    return fallbackSoundEnabled;
  }

  function toggleSoundState(core) {
    if (core && core.Sound && typeof core.Sound.toggle === 'function') {
      core.Sound.toggle();
      return isSoundEnabled(core);
    }
    fallbackSoundEnabled = !fallbackSoundEnabled;
    return fallbackSoundEnabled;
  }

  function playCoreSound(core, soundName) {
    if (!isSoundEnabled(core)) {
      return;
    }
    if (core && core.Sound && typeof core.Sound.play === 'function') {
      core.Sound.play(soundName);
    }
  }

  /* Eesti keele ainsus ja mitmus sammude kuvamisel */
  function formatSteps(count) {
    var n = Number(count) || 0;
    return n === 1 ? '1 samm' : (n + ' sammu');
  }

  /* Inline SVG ikoonid ilma väliste varadeta */
  function svgSpeakerOn() {
    return (
      '<svg class="kaja-svg-icon" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">' +
        '<path d="M11 5L6 9H3v6h3l5 4V5z" fill="currentColor"/>' +
        '<path d="M15.5 8.5a5 5 0 010 7M18.5 5.8a9 9 0 010 12.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
      '</svg>'
    );
  }

  function svgSpeakerOff() {
    return (
      '<svg class="kaja-svg-icon" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">' +
        '<path d="M11 5L6 9H3v6h3l5 4V5z" fill="currentColor"/>' +
        '<path d="M16 9l6 6M22 9l-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
      '</svg>'
    );
  }

  function svgClose() {
    return (
      '<svg class="kaja-svg-icon" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">' +
        '<path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>' +
      '</svg>'
    );
  }

  function svgAward() {
    return (
      '<svg class="kaja-svg-award" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true" focusable="false">' +
        '<circle cx="16" cy="13" r="8" fill="none" stroke="currentColor" stroke-width="2.4"/>' +
        '<path d="M12 20l-2 9 6-3.2L22 29l-2-9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>' +
      '</svg>'
    );
  }

  function svgPadShape(shape) {
    if (shape === 'circle') {
      return (
        '<svg class="kaja-pad-svg" viewBox="0 0 48 48" width="46" height="46" aria-hidden="true" focusable="false">' +
          '<circle cx="24" cy="24" r="15" fill="none" stroke="currentColor" stroke-width="4.2"/>' +
        '</svg>'
      );
    }
    if (shape === 'triangle') {
      return (
        '<svg class="kaja-pad-svg" viewBox="0 0 48 48" width="46" height="46" aria-hidden="true" focusable="false">' +
          '<polygon points="24,8 40,38 8,38" fill="none" stroke="currentColor" stroke-width="4.2" stroke-linejoin="round"/>' +
        '</svg>'
      );
    }
    if (shape === 'square') {
      return (
        '<svg class="kaja-pad-svg" viewBox="0 0 48 48" width="46" height="46" aria-hidden="true" focusable="false">' +
          '<rect x="10" y="10" width="28" height="28" rx="4" fill="none" stroke="currentColor" stroke-width="4.2"/>' +
        '</svg>'
      );
    }
    return (
      '<svg class="kaja-pad-svg" viewBox="0 0 48 48" width="46" height="46" aria-hidden="true" focusable="false">' +
        '<polygon points="24,7 41,24 24,41 7,24" fill="none" stroke="currentColor" stroke-width="4.2" stroke-linejoin="round"/>' +
      '</svg>'
    );
  }

  /* Moodulisisesed Web Audio ostsillaatorid nelja nupu toonide jaoks */
  function createToneSynth() {
    var AudioCtx = host.AudioContext || host.webkitAudioContext || null;
    var ctx = null;
    var activeNodes = [];

    function ensureContext() {
      if (!AudioCtx) {
        return null;
      }
      if (!ctx) {
        try {
          ctx = new AudioCtx();
        } catch (err) {
          ctx = null;
        }
      }
      if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        try {
          var p = ctx.resume();
          if (p && typeof p.catch === 'function') {
            p.catch(function () {});
          }
        } catch (err2) {
          /* Vaikne taandumine, kui brauser veel heli ei luba */
        }
      }
      return ctx;
    }

    function playTone(frequency, durationMs, waveType) {
      var audio = ensureContext();
      if (!audio) {
        return;
      }
      try {
        var now = audio.currentTime;
        var durSec = Math.max(0.11, Math.min(0.55, (Number(durationMs) || 260) / 1000));
        var osc = audio.createOscillator();
        var gain = audio.createGain();

        osc.type = waveType || 'triangle';
        osc.frequency.setValueAtTime(Number(frequency) || 261.63, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.18, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + durSec);

        osc.connect(gain);
        gain.connect(audio.destination);

        var entry = { osc: osc, gain: gain };
        activeNodes.push(entry);

        osc.onended = function () {
          var idx = activeNodes.indexOf(entry);
          if (idx !== -1) {
            activeNodes.splice(idx, 1);
          }
          try {
            osc.disconnect();
            gain.disconnect();
          } catch (e) {
            /* Juba lahti ühendatud */
          }
        };

        osc.start(now);
        osc.stop(now + durSec + 0.02);
      } catch (err) {
        /* Kui helisüntees ebaõnnestub, jätkub mäng visuaalselt */
      }
    }

    function stopAll() {
      var copy = activeNodes.slice();
      activeNodes.length = 0;
      for (var i = 0; i < copy.length; i += 1) {
        try {
          copy[i].osc.stop();
          copy[i].osc.disconnect();
          copy[i].gain.disconnect();
        } catch (err) {
          /* Eira juba peatatud sõlme viga */
        }
      }
    }

    function close() {
      stopAll();
      if (ctx && typeof ctx.close === 'function') {
        try {
          var p = ctx.close();
          if (p && typeof p.catch === 'function') {
            p.catch(function () {});
          }
        } catch (err) {
          /* Eira sulgemise viga */
        }
      }
      ctx = null;
    }

    return {
      unlock: ensureContext,
      playTone: playTone,
      stopAll: stopAll,
      close: close
    };
  }

  function mount(container, options) {
    var Engine = host.AdModules && host.AdModules.KajaEngine;
    if (!Engine) {
      throw new Error('KajaEngine puudub. Lae kaja-engine.js enne kaja-game.js faili.');
    }

    var core = getCore();
    var hostEl = resolveContainer(core, container);
    if (!hostEl) {
      throw new Error('KajaGame sihtkonteinerit ei leitud.');
    }

    var opts = (options && typeof options === 'object') ? options : {};
    var titleText = (typeof opts.title === 'string' && opts.title.trim().length > 0)
      ? opts.title.trim()
      : DEFAULT_TITLE;
    var hasExplicitSeed = opts.seed !== undefined && opts.seed !== null && opts.seed !== '';

    var synth = createToneSynth();
    var destroyed = false;
    var runToken = 0;
    var resetCounter = 0;
    var activeTimers = [];
    var phase = 'idle';
    var completeEmitted = false;

    function nextSeedValue(overrideSeed) {
      if (overrideSeed !== undefined && overrideSeed !== null && overrideSeed !== '') {
        return overrideSeed;
      }
      if (hasExplicitSeed) {
        return opts.seed;
      }
      resetCounter += 1;
      return ((Date.now() + resetCounter * 7919) >>> 0);
    }

    var game = Engine.createGame({
      seed: nextSeedValue(opts.seed),
      prizes: opts.prizes
    });

    /* Taimerite haldus, et ükski viivitus ei jääks pärast reset/destroy käima */
    function schedule(fn, delayMs) {
      var capturedToken = runToken;
      var id = setTimeout(function () {
        var idx = activeTimers.indexOf(id);
        if (idx !== -1) {
          activeTimers.splice(idx, 1);
        }
        if (destroyed || capturedToken !== runToken) {
          return;
        }
        fn();
      }, Math.max(0, Number(delayMs) || 0));
      activeTimers.push(id);
      return id;
    }

    function clearTimersAndVisuals() {
      runToken += 1;
      for (var i = 0; i < activeTimers.length; i += 1) {
        clearTimeout(activeTimers[i]);
      }
      activeTimers.length = 0;
      synth.stopAll();
      clearPadHighlights();
    }

    /* Ehita mängu DOM puu */
    var padsHtml = '';
    for (var b = 0; b < Engine.BUTTONS.length; b += 1) {
      var btnMeta = Engine.BUTTONS[b];
      padsHtml += (
        '<button type="button" class="kaja-pad kaja-pad-' + btnMeta.id + ' kaja-pad-locked" ' +
          'data-pad="' + btnMeta.id + '" ' +
          'aria-label="' + escapeHtml(core, btnMeta.label + ' (klahv ' + btnMeta.key + ')') + '" ' +
          'aria-disabled="true">' +
          '<span class="kaja-pad-num" aria-hidden="true">' + escapeHtml(core, btnMeta.number) + '</span>' +
          '<span class="kaja-pad-shape" aria-hidden="true">' + svgPadShape(btnMeta.shape) + '</span>' +
        '</button>'
      );
    }

    var soundOnInitial = isSoundEnabled(core);
    var reducedInitial = isReducedMotion(core);

    hostEl.innerHTML = (
      '<div class="kaja-root' + (reducedInitial ? ' kaja-reduced-motion' : '') + '">' +
        '<header class="kaja-header">' +
          '<h2 class="kaja-title">' + escapeHtml(core, titleText) + '</h2>' +
          '<div class="kaja-header-actions">' +
            '<button type="button" class="kaja-icon-btn kaja-sound-btn' + (soundOnInitial ? '' : ' kaja-sound-off') + '" ' +
              'aria-label="' + (soundOnInitial ? 'Lülita heli välja' : 'Lülita heli sisse') + '" ' +
              'aria-pressed="' + (soundOnInitial ? 'true' : 'false') + '">' +
              (soundOnInitial ? svgSpeakerOn() : svgSpeakerOff()) +
            '</button>' +
            (opts.closable === true
              ? '<button type="button" class="kaja-icon-btn kaja-close-btn" aria-label="Sulge mäng">' + svgClose() + '</button>'
              : '') +
          '</div>' +
        '</header>' +
        '<div class="kaja-main">' +
          '<section class="kaja-panel" aria-label="Mängu seis">' +
            '<div class="kaja-stats">' +
              '<div class="kaja-stat">' +
                '<span class="kaja-stat-label">Tulemus</span>' +
                '<strong class="kaja-stat-value" data-role="score">0</strong>' +
              '</div>' +
              '<div class="kaja-stat">' +
                '<span class="kaja-stat-label">Järjekord</span>' +
                '<strong class="kaja-stat-value" data-role="progress">0 / 1</strong>' +
              '</div>' +
              '<div class="kaja-stat">' +
                '<span class="kaja-stat-label">Kiirus</span>' +
                '<strong class="kaja-stat-value" data-role="speed">1x</strong>' +
              '</div>' +
            '</div>' +
            '<p class="kaja-tier-info" data-role="tier"></p>' +
            '<div class="kaja-status-wrap">' +
              '<p class="kaja-status" data-role="status" role="status" aria-live="polite" aria-atomic="true">' +
                'Vajuta Alusta mängu, jälgi süttivate nuppude järjekorda ja korda seda.' +
              '</p>' +
              '<button type="button" class="kaja-btn kaja-btn-primary kaja-start-btn" data-role="start">' +
                'Alusta mängu' +
              '</button>' +
            '</div>' +
          '</section>' +
          '<div class="kaja-board-wrap">' +
            '<div class="kaja-board" role="group" aria-label="Mängunupud 1 kuni 4">' +
              padsHtml +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="kaja-overlay kaja-hidden" data-role="overlay" role="dialog" aria-modal="true" aria-labelledby="kaja-end-title">' +
          '<div class="kaja-card">' +
            '<div class="kaja-card-head">' +
              '<span class="kaja-card-badge" aria-hidden="true">' + svgAward() + '</span>' +
              '<div class="kaja-card-titles">' +
                '<h3 class="kaja-card-title" id="kaja-end-title" data-role="end-title"></h3>' +
                '<p class="kaja-card-score" data-role="end-score"></p>' +
              '</div>' +
            '</div>' +
            '<p class="kaja-card-prize" data-role="end-prize"></p>' +
            '<div class="kaja-card-code-box">' +
              '<span class="kaja-card-code-label">Sooduskood</span>' +
              '<strong class="kaja-card-code" data-role="end-code"></strong>' +
            '</div>' +
            '<p class="kaja-card-note" data-role="end-note"></p>' +
            '<div class="kaja-card-actions">' +
              '<button type="button" class="kaja-btn kaja-btn-primary" data-role="continue-btn">' +
                'Saada kood endale' +
              '</button>' +
              '<button type="button" class="kaja-btn kaja-btn-secondary" data-role="retry-btn">' +
                'Veel üks kord' +
              '</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );

    var rootEl = hostEl.querySelector('.kaja-root');
    var soundBtn = rootEl.querySelector('.kaja-sound-btn');
    var closeBtn = rootEl.querySelector('.kaja-close-btn');
    var scoreEl = rootEl.querySelector('[data-role="score"]');
    var progressEl = rootEl.querySelector('[data-role="progress"]');
    var speedEl = rootEl.querySelector('[data-role="speed"]');
    var tierEl = rootEl.querySelector('[data-role="tier"]');
    var statusEl = rootEl.querySelector('[data-role="status"]');
    var startBtn = rootEl.querySelector('[data-role="start"]');
    var padEls = Array.prototype.slice.call(rootEl.querySelectorAll('.kaja-pad'));

    var overlayEl = rootEl.querySelector('[data-role="overlay"]');
    var endTitleEl = rootEl.querySelector('[data-role="end-title"]');
    var endScoreEl = rootEl.querySelector('[data-role="end-score"]');
    var endPrizeEl = rootEl.querySelector('[data-role="end-prize"]');
    var endCodeEl = rootEl.querySelector('[data-role="end-code"]');
    var endNoteEl = rootEl.querySelector('[data-role="end-note"]');
    var continueBtn = rootEl.querySelector('[data-role="continue-btn"]');
    var retryBtn = rootEl.querySelector('[data-role="retry-btn"]');

    function syncReducedMotionClass() {
      if (isReducedMotion(core)) {
        rootEl.classList.add('kaja-reduced-motion');
      } else {
        rootEl.classList.remove('kaja-reduced-motion');
      }
    }

    function syncSoundButton() {
      var enabled = isSoundEnabled(core);
      soundBtn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
      soundBtn.setAttribute('aria-label', enabled ? 'Lülita heli välja' : 'Lülita heli sisse');
      if (enabled) {
        soundBtn.classList.remove('kaja-sound-off');
        soundBtn.innerHTML = svgSpeakerOn();
      } else {
        soundBtn.classList.add('kaja-sound-off');
        soundBtn.innerHTML = svgSpeakerOff();
        synth.stopAll();
      }
    }

    function setPadsInteractive(interactive) {
      for (var i = 0; i < padEls.length; i += 1) {
        if (interactive) {
          padEls[i].classList.remove('kaja-pad-locked');
          padEls[i].setAttribute('aria-disabled', 'false');
        } else {
          padEls[i].classList.add('kaja-pad-locked');
          padEls[i].setAttribute('aria-disabled', 'true');
        }
      }
    }

    function clearPadHighlights() {
      if (!padEls) {
        return;
      }
      for (var i = 0; i < padEls.length; i += 1) {
        padEls[i].classList.remove('kaja-pad-lit');
        padEls[i].classList.remove('kaja-pad-wrong');
        padEls[i].classList.remove('kaja-pad-expected');
      }
    }

    function updateStatsUI(stepDone, stepTotal) {
      var timing = Engine.timingForRound(game.round);
      scoreEl.textContent = String(game.score);
      progressEl.textContent = String(stepDone) + ' / ' + String(stepTotal);
      speedEl.textContent = timing.level + 'x';

      var currentPrize = Engine.resolvePrize(game.score, game.prizes);
      var nextTier = null;
      for (var i = 0; i < game.prizes.length; i += 1) {
        if (game.prizes[i].min > game.score) {
          nextTier = game.prizes[i];
          break;
        }
      }

      if (nextTier) {
        tierEl.textContent = 'Auhind: ' + currentPrize.prize + ' (järgmine tase: ' + formatSteps(nextTier.min) + ')';
      } else {
        tierEl.textContent = 'Tippauhind käes: ' + currentPrize.prize;
      }
    }

    function setStatus(message) {
      statusEl.textContent = message;
    }

    function flashPad(padIndex, durationMs, playPadTone) {
      var pad = padEls[padIndex];
      if (!pad) {
        return;
      }
      clearPadHighlights();
      pad.classList.add('kaja-pad-lit');
      if (playPadTone && isSoundEnabled(core)) {
        var freq = Engine.BUTTONS[padIndex].frequency;
        synth.playTone(freq, durationMs, 'triangle');
      }
      schedule(function () {
        pad.classList.remove('kaja-pad-lit');
      }, durationMs);
    }

    function showEndOverlay(result) {
      endTitleEl.textContent = result.label;
      endScoreEl.textContent = 'Pikim järjekord: ' + formatSteps(result.score);
      endPrizeEl.textContent = result.prize;
      endCodeEl.textContent = result.code;

      if (result.note && result.note.length > 0) {
        endNoteEl.textContent = result.note;
        endNoteEl.classList.remove('kaja-hidden');
      } else {
        endNoteEl.textContent = '';
        endNoteEl.classList.add('kaja-hidden');
      }

      overlayEl.classList.remove('kaja-hidden');
      overlayEl.classList.add('kaja-overlay-visible');
      schedule(function () {
        if (continueBtn && typeof continueBtn.focus === 'function') {
          continueBtn.focus();
        }
      }, 30);
    }

    function hideEndOverlay() {
      overlayEl.classList.remove('kaja-overlay-visible');
      overlayEl.classList.add('kaja-hidden');
    }

    function finishGame(result, shouldPlayWinSound) {
      phase = 'ended';
      setPadsInteractive(false);
      startBtn.classList.add('kaja-hidden');

      if (shouldPlayWinSound) {
        playCoreSound(core, 'win');
      }

      if (!completeEmitted) {
        completeEmitted = true;
        emitEvent(core, hostEl, 'complete', result, opts.onComplete);
      }

      showEndOverlay(result);
    }

    /* Näitab mängijale käesoleva vooru järjekorra ette */
    function playRoundSequence() {
      if (destroyed || game.completed) {
        return;
      }
      syncReducedMotionClass();
      clearTimersAndVisuals();
      phase = 'playback';
      setPadsInteractive(false);
      startBtn.classList.add('kaja-hidden');

      var seq = Engine.sequence(game, game.round);
      var timing = Engine.timingForRound(game.round);
      updateStatsUI(0, seq.length);

      if (game.round === 8) {
        setStatus('Kiirus kasvab! Jälgi järjekorda: ' + formatSteps(seq.length) + '.');
      } else if (game.round === 14) {
        setStatus('Tippkiirus! Jälgi järjekorda: ' + formatSteps(seq.length) + '.');
      } else {
        setStatus('Jälgi järjekorda: ' + formatSteps(seq.length) + '.');
      }

      var offset = 280;
      for (var i = 0; i < seq.length; i += 1) {
        (function (stepIdx, buttonId, startDelay) {
          schedule(function () {
            updateStatsUI(stepIdx + 1, seq.length);
            flashPad(buttonId, timing.flashMs, true);
          }, startDelay);
        })(i, seq[i], offset);
        offset += timing.flashMs + timing.gapMs;
      }

      schedule(function () {
        clearPadHighlights();
        phase = 'input';
        setPadsInteractive(true);
        updateStatsUI(0, seq.length);
        setStatus('Sinu kord! Korda järjekorda (' + formatSteps(seq.length) + ').');
      }, offset + 90);
    }

    function startActivePlay() {
      if (destroyed || game.completed) {
        return;
      }
      synth.unlock();
      startBtn.classList.add('kaja-hidden');
      if (padEls[0] && host.document && host.document.activeElement === startBtn) {
        padEls[0].focus();
      }
      playRoundSequence();
    }

    /* Töötleb mängija vajutust nupule 0..3 */
    function handlePadPress(padIndex) {
      if (destroyed || phase !== 'input' || game.completed) {
        return;
      }

      synth.unlock();
      var res = Engine.check(game, padIndex);
      if (res.ignored) {
        return;
      }

      if (!res.correct) {
        phase = 'gameover';
        setPadsInteractive(false);
        clearTimersAndVisuals();

        if (padEls[padIndex]) {
          padEls[padIndex].classList.add('kaja-pad-wrong');
        }
        if (res.expected !== null && padEls[res.expected]) {
          padEls[res.expected].classList.add('kaja-pad-expected');
        }

        if (isSoundEnabled(core)) {
          synth.playTone(146.83, 280, 'sawtooth');
        }
        playCoreSound(core, 'miss');

        var expectedNumber = (res.expected !== null ? (res.expected + 1) : '?');
        setStatus('Vale nupp! Õige oli nupp ' + expectedNumber + '. Tulemus: ' + formatSteps(res.score) + '.');

        var revealDelay = isReducedMotion(core) ? 320 : 680;
        schedule(function () {
          clearPadHighlights();
          finishGame(res.outcome, res.score >= 5);
        }, revealDelay);
        return;
      }

      /* Õige nupp */
      flashPad(padIndex, 190, true);

      if (res.delta > 0) {
        emitEvent(
          core,
          hostEl,
          'scorechange',
          {
            module: Engine.MODULE_ID,
            score: res.score,
            delta: res.delta
          },
          opts.onScoreChange
        );
      }

      if (!res.roundCompleted) {
        updateStatsUI(res.stepIndex, res.round);
        return;
      }

      /* Kogu käesoleva vooru järjekord sai korratud */
      var finishedSteps = res.completedRound || res.score;
      updateStatsUI(finishedSteps, finishedSteps);

      if (res.completed) {
        phase = 'gameover';
        setPadsInteractive(false);
        setStatus('Kõik voorud läbitud! Tulemus: ' + formatSteps(res.score) + '.');
        schedule(function () {
          clearPadHighlights();
          finishGame(res.outcome, true);
        }, 360);
        return;
      }

      phase = 'between';
      setPadsInteractive(false);
      setStatus('Tubli! Järgmine voor: ' + formatSteps(res.round) + '.');

      schedule(function () {
        playCoreSound(core, 'match');
      }, 170);

      schedule(function () {
        playRoundSequence();
      }, res.timing.roundPauseMs + 220);
    }

    function resetInternal(overrideSeed, autoBegin) {
      if (destroyed) {
        return;
      }
      clearTimersAndVisuals();
      hideEndOverlay();
      syncReducedMotionClass();

      game = Engine.createGame({
        seed: nextSeedValue(overrideSeed),
        prizes: opts.prizes
      });
      completeEmitted = false;
      phase = 'idle';

      setPadsInteractive(false);
      updateStatsUI(0, 1);

      if (autoBegin || opts.autoStart === true) {
        startBtn.classList.add('kaja-hidden');
        setStatus('Uus mäng algab...');
        schedule(function () {
          playRoundSequence();
        }, 220);
      } else {
        startBtn.classList.remove('kaja-hidden');
        setStatus('Vajuta Alusta mängu, jälgi süttivate nuppude järjekorda ja korda seda.');
      }
    }

    /* Sündmuste sidumine */
    function onStartClick() {
      if (destroyed || phase !== 'idle') {
        return;
      }
      playCoreSound(core, 'flip');
      startActivePlay();
    }

    function onSoundClick() {
      if (destroyed) {
        return;
      }
      var nowEnabled = toggleSoundState(core);
      syncSoundButton();
      if (nowEnabled) {
        synth.unlock();
        playCoreSound(core, 'flip');
      }
    }

    function onCloseClick() {
      if (destroyed) {
        return;
      }
      clearTimersAndVisuals();
      emitEvent(
        core,
        hostEl,
        'close',
        {
          module: Engine.MODULE_ID,
          result: Engine.outcome(game)
        },
        opts.onClose
      );
    }

    function onContinueClick() {
      if (destroyed) {
        return;
      }
      var result = Engine.outcome(game);
      if (typeof opts.onContinue === 'function') {
        opts.onContinue(result);
      }
      emitEvent(core, hostEl, 'continue', { module: Engine.MODULE_ID, result: result });
    }

    function onRetryClick() {
      if (destroyed) {
        return;
      }
      synth.unlock();
      playCoreSound(core, 'flip');
      resetInternal(undefined, true);
      if (padEls[0] && typeof padEls[0].focus === 'function') {
        padEls[0].focus();
      }
    }

    function onBoardClick(event) {
      if (destroyed || phase !== 'input') {
        return;
      }
      var target = event.target;
      while (target && target !== rootEl) {
        if (target.hasAttribute && target.hasAttribute('data-pad')) {
          var idx = Number(target.getAttribute('data-pad'));
          if (Number.isInteger(idx)) {
            handlePadPress(idx);
          }
          return;
        }
        target = target.parentNode;
      }
    }

    function onDocumentKeyDown(event) {
      if (destroyed || !event) {
        return;
      }
      if (event.ctrlKey || event.altKey || event.metaKey) {
        return;
      }

      /* Ära sega lehe teisi tekstivälju ega teisi fookuses komponente */
      var active = host.document ? host.document.activeElement : null;
      if (active) {
        var tag = active.tagName ? active.tagName.toLowerCase() : '';
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || active.isContentEditable) {
          return;
        }
        var body = host.document.body;
        var docEl = host.document.documentElement;
        if (active !== body && active !== docEl && !hostEl.contains(active)) {
          return;
        }
      }

      var key = event.key;
      if (key === '1' || key === '2' || key === '3' || key === '4') {
        if (phase === 'input') {
          event.preventDefault();
          handlePadPress(Number(key) - 1);
        }
      }
    }

    var boardEl = rootEl.querySelector('.kaja-board');
    startBtn.addEventListener('click', onStartClick);
    soundBtn.addEventListener('click', onSoundClick);
    if (closeBtn) { closeBtn.addEventListener('click', onCloseClick); }
    continueBtn.addEventListener('click', onContinueClick);
    retryBtn.addEventListener('click', onRetryClick);
    boardEl.addEventListener('click', onBoardClick);
    if (host.document && typeof host.document.addEventListener === 'function') {
      host.document.addEventListener('keydown', onDocumentKeyDown);
    }

    /* Algseis */
    updateStatsUI(0, 1);
    if (opts.autoStart === true) {
      startBtn.classList.add('kaja-hidden');
      schedule(function () {
        playRoundSequence();
      }, 220);
    }

    /* Avalik API */
    function reset(overrideSeed) {
      resetInternal(overrideSeed, false);
    }

    function forceWin() {
      if (destroyed) {
        return Engine.outcome(game);
      }
      clearTimersAndVisuals();
      var winRes = Engine.forceWin(game);
      updateStatsUI(winRes.score, winRes.score);
      setStatus('Võit vormistatud! Tulemus: ' + formatSteps(winRes.score) + '.');

      if (winRes.delta > 0) {
        completeEmitted = false;
        emitEvent(
          core,
          hostEl,
          'scorechange',
          {
            module: Engine.MODULE_ID,
            score: winRes.score,
            delta: winRes.delta
          },
          opts.onScoreChange
        );
      }

      finishGame(winRes.outcome, true);
      return winRes.outcome;
    }

    function getState() {
      return Engine.outcome(game);
    }

    function destroy() {
      if (destroyed) {
        return;
      }
      destroyed = true;
      clearTimersAndVisuals();
      synth.close();

      startBtn.removeEventListener('click', onStartClick);
      soundBtn.removeEventListener('click', onSoundClick);
      if (closeBtn) { closeBtn.removeEventListener('click', onCloseClick); }
      continueBtn.removeEventListener('click', onContinueClick);
      retryBtn.removeEventListener('click', onRetryClick);
      boardEl.removeEventListener('click', onBoardClick);
      if (host.document && typeof host.document.removeEventListener === 'function') {
        host.document.removeEventListener('keydown', onDocumentKeyDown);
      }

      hostEl.innerHTML = '';
    }

    return Object.freeze({
      reset: reset,
      destroy: destroy,
      forceWin: forceWin,
      getState: getState
    });
  }

  host.AdModules.KajaGame = Object.freeze({
    mount: mount
  });
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
