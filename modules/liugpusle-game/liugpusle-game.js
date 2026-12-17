(function (root) {
  'use strict';

  var globalObj = typeof window !== 'undefined' ? window : root;
  var AdModules = globalObj.AdModules || (globalObj.AdModules = {});

  var instanceSequence = 0;
  var fallbackSoundEnabled = true;

  var SVG_SOUND_ON =
    '<svg class="lp-svg" width="20" height="20" viewBox="0 0 24 24" fill="none" ' +
    'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ' +
    'aria-hidden="true" focusable="false">' +
    '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>' +
    '<path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>' +
    '<path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>' +
    '</svg>';

  var SVG_SOUND_OFF =
    '<svg class="lp-svg" width="20" height="20" viewBox="0 0 24 24" fill="none" ' +
    'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ' +
    'aria-hidden="true" focusable="false">' +
    '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>' +
    '<line x1="23" y1="9" x2="17" y2="15"></line>' +
    '<line x1="17" y1="9" x2="23" y2="15"></line>' +
    '</svg>';

  var SVG_RESET =
    '<svg class="lp-svg" width="20" height="20" viewBox="0 0 24 24" fill="none" ' +
    'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ' +
    'aria-hidden="true" focusable="false">' +
    '<polyline points="1 4 1 10 7 10"></polyline>' +
    '<path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>' +
    '</svg>';

  var SVG_CLOSE =
    '<svg class="lp-svg" width="20" height="20" viewBox="0 0 24 24" fill="none" ' +
    'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ' +
    'aria-hidden="true" focusable="false">' +
    '<line x1="18" y1="6" x2="6" y2="18"></line>' +
    '<line x1="6" y1="6" x2="18" y2="18"></line>' +
    '</svg>';

  var SVG_AWARD =
    '<svg class="lp-svg" width="28" height="28" viewBox="0 0 24 24" fill="none" ' +
    'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ' +
    'aria-hidden="true" focusable="false">' +
    '<circle cx="12" cy="8" r="6"></circle>' +
    '<path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11"></path>' +
    '</svg>';

  var SVG_COPY =
    '<svg class="lp-svg" width="18" height="18" viewBox="0 0 24 24" fill="none" ' +
    'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ' +
    'aria-hidden="true" focusable="false">' +
    '<rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>' +
    '<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>' +
    '</svg>';

  var SVG_CHECK =
    '<svg class="lp-svg" width="18" height="18" viewBox="0 0 24 24" fill="none" ' +
    'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ' +
    'aria-hidden="true" focusable="false">' +
    '<polyline points="20 6 9 17 4 12"></polyline>' +
    '</svg>';

  function getCore() {
    return AdModules.Core || null;
  }

  function resolveContainer(target) {
    var core = getCore();
    if (core && typeof core.resolveContainer === 'function') {
      return core.resolveContainer(target);
    }
    if (typeof target === 'string' && typeof document !== 'undefined') {
      return document.querySelector(target);
    }
    if (target && typeof target === 'object' && target.nodeType === 1) {
      return target;
    }
    return null;
  }

  function escapeHtml(value) {
    var text = value === undefined || value === null ? '' : String(value);
    var core = getCore();
    if (core && typeof core.escapeHtml === 'function') {
      return core.escapeHtml(text);
    }
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function emitEvent(host, eventName, detail, callback) {
    var core = getCore();
    if (core && typeof core.emit === 'function') {
      core.emit(host, eventName, detail, callback);
      return;
    }
    if (host && typeof host.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      host.dispatchEvent(new CustomEvent(eventName, {
        detail: detail,
        bubbles: true
      }));
    }
    if (typeof callback === 'function') {
      callback(detail);
    }
  }

  function prefersReducedMotion() {
    var core = getCore();
    if (core && typeof core.prefersReducedMotion === 'function') {
      return Boolean(core.prefersReducedMotion());
    }
    if (typeof globalObj.matchMedia === 'function') {
      var mq = globalObj.matchMedia('(prefers-reduced-motion: reduce)');
      return Boolean(mq && mq.matches);
    }
    return false;
  }

  function playSound(soundName) {
    var core = getCore();
    if (core && core.Sound && typeof core.Sound.play === 'function') {
      core.Sound.play(soundName);
    }
  }

  function isSoundEnabled() {
    var core = getCore();
    if (core && core.Sound && typeof core.Sound.isEnabled === 'function') {
      return Boolean(core.Sound.isEnabled());
    }
    return fallbackSoundEnabled;
  }

  function toggleSound() {
    var core = getCore();
    if (core && core.Sound && typeof core.Sound.toggle === 'function') {
      core.Sound.toggle();
      return isSoundEnabled();
    }
    fallbackSoundEnabled = !fallbackSoundEnabled;
    return fallbackSoundEnabled;
  }

  function formatMovesText(moves) {
    return moves === 1 ? '1 käik' : moves + ' käiku';
  }

  function sanitizeCssUrl(rawUrl) {
    return String(rawUrl).replace(/["\\()\r\n]/g, function (ch) {
      return '\\' + ch;
    });
  }

  function computeImageCropMetrics(naturalWidth, naturalHeight, gridSize) {
    if (
      !naturalWidth ||
      !naturalHeight ||
      naturalWidth <= 0 ||
      naturalHeight <= 0
    ) {
      return {
        scaleX: gridSize,
        scaleY: gridSize
      };
    }
    var ratio = naturalWidth / naturalHeight;
    if (ratio >= 1) {
      return {
        scaleX: gridSize * ratio,
        scaleY: gridSize
      };
    }
    return {
      scaleX: gridSize,
      scaleY: gridSize / ratio
    };
  }

  function computeSliceAxisPercent(index, gridSize, scale) {
    if (scale <= 1) {
      return 0;
    }
    var margin = (scale - gridSize) / 2;
    return (((margin + index) / (scale - 1)) * 100);
  }

  function mount(container, options) {
    var Engine = AdModules.LiugpusleEngine;
    if (!Engine) {
      throw new Error('LiugpusleEngine puudub. Lae liugpusle-engine.js enne liugpusle-game.js faili.');
    }

    var host = resolveContainer(container);
    if (!host) {
      throw new Error('Liugpusle konteinerit ei leitud.');
    }

    var opts = options && typeof options === 'object' ? options : {};
    var gridSize = Engine.GRID_SIZE;
    var cellCount = Engine.CELL_COUNT;
    var moduleId = Engine.MODULE_ID;

    instanceSequence += 1;
    var uid = 'lp-' + instanceSequence;

    var hasLockedSeed =
      opts.seed !== undefined &&
      opts.seed !== null &&
      opts.seed !== '';

    var resetCounter = 0;
    var destroyed = false;
    var completionEmitted = false;
    var copyFeedbackTimer = null;
    var shakeTimer = null;
    var activeShakingBtn = null;

    var imageUrl = typeof opts.image === 'string' && opts.image.trim() ? opts.image.trim() : '';
    var imageActive = Boolean(imageUrl);
    var imageMetrics = {
      scaleX: gridSize,
      scaleY: gridSize
    };
    var preloadImg = null;

    var titleText = typeof opts.title === 'string' && opts.title.trim()
      ? opts.title.trim()
      : 'Liugpusle';

    function nextGameSeed(overrideSeed) {
      if (overrideSeed !== undefined && overrideSeed !== null && overrideSeed !== '') {
        return overrideSeed;
      }
      if (hasLockedSeed) {
        return opts.seed;
      }
      resetCounter += 1;
      return ((Date.now() >>> 0) + Math.imul(resetCounter, 0x9E3779B9)) >>> 0;
    }

    var game = Engine.createGame({
      seed: nextGameSeed(),
      prizes: opts.prizes
    });

    /* Ehitame mooduli juurelemendi ilma hosti stiile muutmata. */
    var rootEl = document.createElement('div');
    rootEl.className = 'lp-root';
    if (prefersReducedMotion()) {
      rootEl.classList.add('lp-root--reduced-motion');
    }
    if (imageActive) {
      rootEl.classList.add('lp-root--has-image');
    }

    var hintMessage = imageActive
      ? 'Libista pildi plaadid õigesse järjekorda 1 kuni 15.'
      : 'Libista plaadid järjekorda 1 kuni 15.';

    rootEl.innerHTML =
      '<div class="lp-layout">' +
        '<header class="lp-panel">' +
          '<div class="lp-topbar">' +
            '<h2 class="lp-title" id="' + uid + '-title">' + escapeHtml(titleText) + '</h2>' +
            '<div class="lp-actions">' +
              '<button type="button" class="lp-icon-btn" data-lp-action="sound" aria-label="Heli sees" aria-pressed="true">' +
                SVG_SOUND_ON +
              '</button>' +
              '<button type="button" class="lp-icon-btn" data-lp-action="reset" aria-label="Alusta uuesti" title="Alusta uuesti">' +
                SVG_RESET +
              '</button>' +
              '<button type="button" class="lp-icon-btn" data-lp-action="close" aria-label="Sulge mäng" title="Sulge mäng">' +
                SVG_CLOSE +
              '</button>' +
            '</div>' +
          '</div>' +
          '<div class="lp-stats" aria-label="Mängu seis">' +
            '<div class="lp-stat">' +
              '<span class="lp-stat-label">Käigud</span>' +
              '<span class="lp-stat-value" data-lp-el="moves">0 / ' + game.maxMoves + '</span>' +
            '</div>' +
            '<div class="lp-stat">' +
              '<span class="lp-stat-label">Auhinnatase</span>' +
              '<span class="lp-stat-value lp-stat-value--accent" data-lp-el="tier"></span>' +
            '</div>' +
          '</div>' +
          '<p class="lp-hint" id="' + uid + '-hint">' + escapeHtml(hintMessage) + '</p>' +
        '</header>' +
        '<div class="lp-stage">' +
          '<div class="lp-board-wrap">' +
            '<div class="lp-board" data-lp-el="board" role="group" ' +
              'aria-labelledby="' + uid + '-title" aria-describedby="' + uid + '-hint">' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="lp-overlay" data-lp-el="overlay" role="dialog" aria-modal="true" ' +
        'aria-labelledby="' + uid + '-end-title" hidden>' +
        '<div class="lp-modal">' +
          '<button type="button" class="lp-icon-btn lp-modal-close" data-lp-action="close" aria-label="Sulge mäng">' +
            SVG_CLOSE +
          '</button>' +
          '<div class="lp-modal-badge">' + SVG_AWARD + '</div>' +
          '<p class="lp-modal-eyebrow" data-lp-el="end-eyebrow"></p>' +
          '<h3 class="lp-modal-title" id="' + uid + '-end-title" data-lp-el="end-title"></h3>' +
          '<div class="lp-modal-summary">' +
            '<div class="lp-modal-metric">' +
              '<span class="lp-modal-metric-label">Tulemus</span>' +
              '<span class="lp-modal-metric-value" data-lp-el="end-score"></span>' +
            '</div>' +
            '<div class="lp-modal-metric">' +
              '<span class="lp-modal-metric-label">Auhind</span>' +
              '<span class="lp-modal-metric-value lp-stat-value--accent" data-lp-el="end-prize"></span>' +
            '</div>' +
          '</div>' +
          '<div class="lp-code-wrap">' +
            '<span class="lp-code-label">Sooduskood</span>' +
            '<div class="lp-code-box">' +
              '<strong class="lp-code-value" data-lp-el="end-code"></strong>' +
              '<button type="button" class="lp-icon-btn lp-copy-btn" data-lp-action="copy" aria-label="Kopeeri sooduskood" title="Kopeeri sooduskood">' +
                SVG_COPY +
              '</button>' +
            '</div>' +
          '</div>' +
          '<p class="lp-modal-note" data-lp-el="end-note"></p>' +
          '<div class="lp-modal-actions">' +
            '<button type="button" class="lp-btn lp-btn--primary" data-lp-action="continue">Saada kood endale</button>' +
            '<button type="button" class="lp-btn lp-btn--secondary" data-lp-action="reset">Veel üks kord</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="lp-sr-only" aria-live="polite" aria-atomic="true" data-lp-el="live"></div>';

    if (opts.closable !== true) {
      var closeNodes = rootEl.querySelectorAll('[data-lp-action="close"]');
      for (var ci = 0; ci < closeNodes.length; ci += 1) {
        closeNodes[ci].parentNode.removeChild(closeNodes[ci]);
      }
    }

    var boardEl = rootEl.querySelector('[data-lp-el="board"]');
    var movesEl = rootEl.querySelector('[data-lp-el="moves"]');
    var tierEl = rootEl.querySelector('[data-lp-el="tier"]');
    var overlayEl = rootEl.querySelector('[data-lp-el="overlay"]');
    var endEyebrowEl = rootEl.querySelector('[data-lp-el="end-eyebrow"]');
    var endTitleEl = rootEl.querySelector('[data-lp-el="end-title"]');
    var endScoreEl = rootEl.querySelector('[data-lp-el="end-score"]');
    var endPrizeEl = rootEl.querySelector('[data-lp-el="end-prize"]');
    var endCodeEl = rootEl.querySelector('[data-lp-el="end-code"]');
    var endNoteEl = rootEl.querySelector('[data-lp-el="end-note"]');
    var liveEl = rootEl.querySelector('[data-lp-el="live"]');
    var soundBtn = rootEl.querySelector('[data-lp-action="sound"]');
    var copyBtn = rootEl.querySelector('[data-lp-action="copy"]');
    var continueBtn = rootEl.querySelector('[data-lp-action="continue"]');

    /* Loome 16 taustapesa ja 15 püsivat plaadinuppu, et fookus ei kaoks. */
    var cellBgEls = [];
    for (var cellIdx = 0; cellIdx < cellCount; cellIdx += 1) {
      var bgCell = document.createElement('div');
      var bgRow = ((cellIdx / gridSize) | 0) + 1;
      var bgCol = (cellIdx % gridSize) + 1;
      bgCell.className = 'lp-cell-bg';
      bgCell.setAttribute('aria-hidden', 'true');
      bgCell.style.gridRow = String(bgRow);
      bgCell.style.gridColumn = String(bgCol);
      boardEl.appendChild(bgCell);
      cellBgEls.push(bgCell);
    }

    var tileButtons = {};
    for (var tileVal = 1; tileVal < cellCount; tileVal += 1) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lp-tile';
      btn.setAttribute('data-lp-tile', String(tileVal));
      btn.innerHTML = '<span class="lp-tile-num">' + tileVal + '</span>';
      boardEl.appendChild(btn);
      tileButtons[tileVal] = btn;
    }

    function applyImageSlices() {
      var safeCssUrl = imageActive ? 'url("' + sanitizeCssUrl(imageUrl) + '")' : '';
      var sizeText = (imageMetrics.scaleX * 100).toFixed(4) + '% ' + (imageMetrics.scaleY * 100).toFixed(4) + '%';

      for (var val = 1; val < cellCount; val += 1) {
        var tileEl = tileButtons[val];
        if (!imageActive) {
          tileEl.style.backgroundImage = '';
          tileEl.style.backgroundSize = '';
          tileEl.style.backgroundPosition = '';
          continue;
        }
        var targetIdx = val - 1;
        var targetRow = (targetIdx / gridSize) | 0;
        var targetCol = targetIdx % gridSize;
        var posX = computeSliceAxisPercent(targetCol, gridSize, imageMetrics.scaleX);
        var posY = computeSliceAxisPercent(targetRow, gridSize, imageMetrics.scaleY);

        tileEl.style.backgroundImage = safeCssUrl;
        tileEl.style.backgroundSize = sizeText;
        tileEl.style.backgroundPosition = posX.toFixed(4) + '% ' + posY.toFixed(4) + '%';
      }
    }

    if (imageActive) {
      applyImageSlices();
      if (typeof Image === 'function') {
        preloadImg = new Image();
        preloadImg.onload = function () {
          if (destroyed || !preloadImg) {
            return;
          }
          imageMetrics = computeImageCropMetrics(
            preloadImg.naturalWidth,
            preloadImg.naturalHeight,
            gridSize
          );
          applyImageSlices();
        };
        preloadImg.onerror = function () {
          if (destroyed) {
            return;
          }
          imageActive = false;
          rootEl.classList.remove('lp-root--has-image');
          applyImageSlices();
        };
        preloadImg.src = imageUrl;
      }
    }

    function announce(message) {
      if (!liveEl) {
        return;
      }
      liveEl.textContent = '';
      liveEl.textContent = message;
    }

    function syncSoundButton() {
      var enabled = isSoundEnabled();
      soundBtn.innerHTML = enabled ? SVG_SOUND_ON : SVG_SOUND_OFF;
      soundBtn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
      soundBtn.setAttribute('aria-label', enabled ? 'Heli sees' : 'Heli väljas');
      soundBtn.setAttribute('title', enabled ? 'Heli sees' : 'Heli väljas');
    }

    function syncReducedMotionClass() {
      if (prefersReducedMotion()) {
        rootEl.classList.add('lp-root--reduced-motion');
      } else {
        rootEl.classList.remove('lp-root--reduced-motion');
      }
    }

    function renderStats() {
      movesEl.textContent = game.moves + ' / ' + game.maxMoves;
      var activeTier = Engine.previewPrize(game);
      tierEl.textContent = activeTier.prize;
    }

    function renderBoard() {
      var board = game.board;
      var emptyIdx = game.emptyIndex;

      for (var c = 0; c < cellCount; c += 1) {
        if (c === emptyIdx) {
          cellBgEls[c].classList.add('lp-cell-bg--empty');
        } else {
          cellBgEls[c].classList.remove('lp-cell-bg--empty');
        }
      }

      for (var idx = 0; idx < cellCount; idx += 1) {
        var val = board[idx];
        if (val === 0) {
          continue;
        }
        var tileEl = tileButtons[val];
        var row = (idx / gridSize) | 0;
        var col = idx % gridSize;
        var movable = Engine.canMove(game, idx);
        var inPlace = val === idx + 1;

        tileEl.style.gridRow = String(row + 1);
        tileEl.style.gridColumn = String(col + 1);
        tileEl.setAttribute('data-lp-index', String(idx));

        if (movable) {
          tileEl.classList.add('lp-tile--movable');
        } else {
          tileEl.classList.remove('lp-tile--movable');
        }

        if (inPlace) {
          tileEl.classList.add('lp-tile--correct');
        } else {
          tileEl.classList.remove('lp-tile--correct');
        }

        var labelParts = [
          'Plaat ' + val,
          'rida ' + (row + 1),
          'veerg ' + (col + 1)
        ];
        if (inPlace) {
          labelParts.push('õigel kohal');
        }
        if (movable) {
          labelParts.push('liigutatav');
        }
        tileEl.setAttribute('aria-label', labelParts.join(', '));
      }
    }

    function hideEndOverlay() {
      rootEl.classList.remove('lp-root--completed');
      overlayEl.classList.remove('lp-overlay--visible');
      overlayEl.hidden = true;
    }

    function showEndOverlay(result) {
      rootEl.classList.add('lp-root--completed');
      endEyebrowEl.textContent = game.solved ? 'Pusle lahendatud!' : 'Käikude piir täis';
      endTitleEl.textContent = result.label;
      endScoreEl.textContent = formatMovesText(result.score);
      endPrizeEl.textContent = result.prize;
      endCodeEl.textContent = result.code;

      if (result.note) {
        endNoteEl.textContent = result.note;
        endNoteEl.hidden = false;
      } else {
        endNoteEl.textContent = '';
        endNoteEl.hidden = true;
      }

      copyBtn.innerHTML = SVG_COPY;
      copyBtn.setAttribute('aria-label', 'Kopeeri sooduskood');

      overlayEl.hidden = false;
      overlayEl.classList.add('lp-overlay--visible');

      if (continueBtn && typeof continueBtn.focus === 'function') {
        continueBtn.focus();
      }
    }

    function triggerMissFeedback(tileEl) {
      playSound('miss');
      if (!tileEl || prefersReducedMotion()) {
        return;
      }
      if (shakeTimer) {
        clearTimeout(shakeTimer);
        shakeTimer = null;
      }
      if (activeShakingBtn) {
        activeShakingBtn.classList.remove('lp-tile--shake');
      }
      activeShakingBtn = tileEl;
      tileEl.classList.remove('lp-tile--shake');
      void tileEl.offsetWidth;
      tileEl.classList.add('lp-tile--shake');
      shakeTimer = setTimeout(function () {
        if (activeShakingBtn) {
          activeShakingBtn.classList.remove('lp-tile--shake');
          activeShakingBtn = null;
        }
        shakeTimer = null;
      }, 260);
    }

    function animateTileTransition(tileEl, prevRect, targetRect) {
      if (!tileEl) {
        return;
      }
      syncReducedMotionClass();
      if (
        prefersReducedMotion() ||
        !prevRect ||
        !targetRect ||
        (targetRect.width === 0 && targetRect.height === 0)
      ) {
        tileEl.style.transition = '';
        tileEl.style.transform = '';
        return;
      }

      var deltaX = prevRect.left - targetRect.left;
      var deltaY = prevRect.top - targetRect.top;
      if (Math.abs(deltaX) < 0.5 && Math.abs(deltaY) < 0.5) {
        tileEl.style.transition = '';
        tileEl.style.transform = '';
        return;
      }

      tileEl.style.transition = 'none';
      tileEl.style.transform = 'translate3d(' + deltaX.toFixed(2) + 'px, ' + deltaY.toFixed(2) + 'px, 0)';
      void tileEl.offsetWidth;
      tileEl.style.transition = '';
      tileEl.style.transform = 'translate3d(0, 0, 0)';
    }

    function snapTileBack(tileEl) {
      if (!tileEl) {
        return;
      }
      syncReducedMotionClass();
      if (prefersReducedMotion()) {
        tileEl.style.transition = '';
        tileEl.style.transform = '';
        return;
      }
      tileEl.style.transition = '';
      tileEl.style.transform = 'translate3d(0, 0, 0)';
    }

    function finalizeCompletionIfNeeded() {
      if (!game.completed || completionEmitted) {
        return;
      }
      completionEmitted = true;
      var finalOutcome = Engine.outcome(game);
      showEndOverlay(finalOutcome);

      var summaryAnnouncement = (game.solved ? 'Pusle lahendatud! ' : 'Mäng lõppenud. ') +
        'Tulemus ' + formatMovesText(finalOutcome.score) +
        ', auhind ' + finalOutcome.prize +
        ', sooduskood ' + finalOutcome.code + '.';
      announce(summaryAnnouncement);
      emitEvent(host, 'complete', finalOutcome, opts.onComplete);
    }

    function executeMove(tileIndex, focusMovedTile) {
      if (destroyed || game.completed) {
        return false;
      }
      if (!Engine.canMove(game, tileIndex)) {
        return false;
      }

      var movingVal = game.board[tileIndex];
      var movingBtn = tileButtons[movingVal];
      var emptyBgEl = cellBgEls[game.emptyIndex];

      var prevVisualRect = movingBtn ? movingBtn.getBoundingClientRect() : null;
      var targetCellRect = emptyBgEl ? emptyBgEl.getBoundingClientRect() : null;

      var prevMoves = game.moves;
      game = Engine.move(game, tileIndex);
      var delta = game.moves - prevMoves;

      renderBoard();
      renderStats();
      animateTileTransition(movingBtn, prevVisualRect, targetCellRect);

      if (focusMovedTile && movingBtn && !game.completed && typeof movingBtn.focus === 'function') {
        movingBtn.focus();
      }

      emitEvent(host, 'scorechange', {
        module: moduleId,
        score: game.moves,
        delta: delta
      }, opts.onScoreChange);

      if (game.solved) {
        playSound('win');
      } else if (game.completed) {
        playSound('miss');
      } else if (game.lastMovedTile === game.lastToIndex + 1) {
        playSound('match');
        announce('Plaat ' + movingVal + ' liikus õigele kohale. ' + formatMovesText(game.moves) + '.');
      } else {
        playSound('flip');
      }

      if (game.completed) {
        finalizeCompletionIfNeeded();
      }

      return true;
    }

    /* Lohista, puuduta ja kliki tugi plaatidel. */
    var dragSession = null;
    var suppressNextClick = false;

    function findTileButtonFromTarget(target) {
      var node = target;
      while (node && node !== boardEl) {
        if (node.nodeType === 1 && node.hasAttribute('data-lp-tile')) {
          return node;
        }
        node = node.parentNode;
      }
      return null;
    }

    function onBoardPointerDown(event) {
      if (destroyed || game.completed) {
        return;
      }
      if (typeof event.button === 'number' && event.button !== 0) {
        return;
      }
      suppressNextClick = false;

      var tileBtn = findTileButtonFromTarget(event.target);
      if (!tileBtn) {
        return;
      }

      var tileVal = Number(tileBtn.getAttribute('data-lp-tile'));
      var tileIndex = game.board.indexOf(tileVal);
      if (tileIndex < 0) {
        return;
      }

      var movable = Engine.canMove(game, tileIndex);
      var ux = 0;
      var uy = 0;
      var stepPx = 0;

      if (movable) {
        var tileRect = tileBtn.getBoundingClientRect();
        var emptyRect = cellBgEls[game.emptyIndex].getBoundingClientRect();
        var rawTargetX = emptyRect.left - tileRect.left;
        var rawTargetY = emptyRect.top - tileRect.top;
        stepPx = Math.hypot(rawTargetX, rawTargetY);
        if (stepPx > 0) {
          ux = rawTargetX / stepPx;
          uy = rawTargetY / stepPx;
        }
      }

      dragSession = {
        pointerId: event.pointerId,
        tileBtn: tileBtn,
        tileIndex: tileIndex,
        movable: movable,
        startX: event.clientX,
        startY: event.clientY,
        ux: ux,
        uy: uy,
        stepPx: stepPx,
        movedPx: 0,
        progress: 0
      };

      if (movable) {
        tileBtn.classList.add('lp-tile--dragging');
      }

      if (typeof tileBtn.setPointerCapture === 'function' && event.pointerId !== undefined) {
        try {
          tileBtn.setPointerCapture(event.pointerId);
        } catch (err) {
          /* Mõnes testikeskkonnas ei ole aktiivset pointerit registreeritud. */
        }
      }
    }

    function onBoardPointerMove(event) {
      if (!dragSession || event.pointerId !== dragSession.pointerId) {
        return;
      }
      var dx = event.clientX - dragSession.startX;
      var dy = event.clientY - dragSession.startY;
      var dist = Math.hypot(dx, dy);
      if (dist > dragSession.movedPx) {
        dragSession.movedPx = dist;
      }

      if (!dragSession.movable || dragSession.stepPx <= 0) {
        return;
      }

      var projected = dx * dragSession.ux + dy * dragSession.uy;
      var clamped = Math.max(0, Math.min(dragSession.stepPx, projected));
      dragSession.progress = clamped / dragSession.stepPx;

      var moveX = dragSession.ux * clamped;
      var moveY = dragSession.uy * clamped;

      dragSession.tileBtn.style.transition = 'none';
      dragSession.tileBtn.style.transform =
        'translate3d(' + moveX.toFixed(2) + 'px, ' + moveY.toFixed(2) + 'px, 0)';
    }

    function finishPointerSession(event, cancelled) {
      if (!dragSession || (event && event.pointerId !== dragSession.pointerId)) {
        return;
      }
      var session = dragSession;
      dragSession = null;

      session.tileBtn.classList.remove('lp-tile--dragging');

      if (
        event &&
        typeof session.tileBtn.releasePointerCapture === 'function' &&
        event.pointerId !== undefined
      ) {
        try {
          if (
            typeof session.tileBtn.hasPointerCapture !== 'function' ||
            session.tileBtn.hasPointerCapture(event.pointerId)
          ) {
            session.tileBtn.releasePointerCapture(event.pointerId);
          }
        } catch (err) {
          /* Ignoreerime vabastamise vea sünteetiliste sündmuste puhul. */
        }
      }

      if (cancelled) {
        snapTileBack(session.tileBtn);
        return;
      }

      suppressNextClick = true;

      if (session.movable) {
        if (session.movedPx < 8 || session.progress >= 0.28) {
          executeMove(session.tileIndex, false);
        } else {
          snapTileBack(session.tileBtn);
        }
      } else if (session.movedPx < 10) {
        triggerMissFeedback(session.tileBtn);
      }
    }

    function onBoardPointerUp(event) {
      finishPointerSession(event, false);
    }

    function onBoardPointerCancel(event) {
      finishPointerSession(event, true);
    }

    function onBoardClick(event) {
      if (destroyed || game.completed) {
        return;
      }
      if (suppressNextClick) {
        suppressNextClick = false;
        return;
      }
      var tileBtn = findTileButtonFromTarget(event.target);
      if (!tileBtn) {
        return;
      }
      var tileVal = Number(tileBtn.getAttribute('data-lp-tile'));
      var tileIndex = game.board.indexOf(tileVal);
      if (tileIndex < 0) {
        return;
      }
      if (Engine.canMove(game, tileIndex)) {
        executeMove(tileIndex, false);
      } else {
        triggerMissFeedback(tileBtn);
      }
    }

    function onRootKeyDown(event) {
      if (destroyed) {
        return;
      }
      if (event.ctrlKey || event.altKey || event.metaKey) {
        return;
      }

      var key = event.key;
      if (game.completed) {
        if (key === 'Escape') {
          event.preventDefault();
          handleClose();
        }
        return;
      }

      var emptyIdx = game.emptyIndex;
      var emptyRow = (emptyIdx / gridSize) | 0;
      var emptyCol = emptyIdx % gridSize;
      var targetIdx = -1;

      if (key === 'ArrowLeft') {
        targetIdx = emptyCol < gridSize - 1 ? emptyIdx + 1 : -1;
      } else if (key === 'ArrowRight') {
        targetIdx = emptyCol > 0 ? emptyIdx - 1 : -1;
      } else if (key === 'ArrowUp') {
        targetIdx = emptyRow < gridSize - 1 ? emptyIdx + gridSize : -1;
      } else if (key === 'ArrowDown') {
        targetIdx = emptyRow > 0 ? emptyIdx - gridSize : -1;
      } else {
        return;
      }

      event.preventDefault();
      var focusInsideBoard = boardEl.contains(document.activeElement);

      if (targetIdx >= 0 && Engine.canMove(game, targetIdx)) {
        executeMove(targetIdx, focusInsideBoard);
      } else {
        playSound('miss');
      }
    }

    function copyDiscountCode() {
      var currentResult = Engine.outcome(game);
      var codeText = currentResult.code;
      if (!codeText) {
        return;
      }

      function showCopiedFeedback() {
        copyBtn.innerHTML = SVG_CHECK;
        copyBtn.setAttribute('aria-label', 'Sooduskood kopeeritud');
        announce('Sooduskood ' + codeText + ' kopeeritud.');
        if (copyFeedbackTimer) {
          clearTimeout(copyFeedbackTimer);
        }
        copyFeedbackTimer = setTimeout(function () {
          if (!destroyed && copyBtn) {
            copyBtn.innerHTML = SVG_COPY;
            copyBtn.setAttribute('aria-label', 'Kopeeri sooduskood');
          }
          copyFeedbackTimer = null;
        }, 1800);
      }

      if (
        typeof navigator !== 'undefined' &&
        navigator.clipboard &&
        typeof navigator.clipboard.writeText === 'function'
      ) {
        navigator.clipboard.writeText(codeText).then(showCopiedFeedback, function () {
          showCopiedFeedback();
        });
        return;
      }

      try {
        var tempInput = document.createElement('textarea');
        tempInput.value = codeText;
        tempInput.setAttribute('readonly', 'readonly');
        tempInput.className = 'lp-sr-only';
        rootEl.appendChild(tempInput);
        tempInput.select();
        if (typeof document.execCommand === 'function') {
          document.execCommand('copy');
        }
        rootEl.removeChild(tempInput);
      } catch (err) {
        /* Kui lõikelaud pole saadaval, on kood endiselt ekraanil nähtav. */
      }
      showCopiedFeedback();
    }

    function handleContinue() {
      if (destroyed) {
        return;
      }
      var currentResult = Engine.outcome(game);
      if (typeof opts.onContinue === 'function') {
        opts.onContinue(currentResult);
      }
      emitEvent(host, 'continue', {
        module: moduleId,
        result: currentResult
      });
    }

    function handleClose() {
      if (destroyed) {
        return;
      }
      var currentResult = Engine.outcome(game);
      emitEvent(host, 'close', {
        module: moduleId,
        result: currentResult
      }, opts.onClose);
    }

    function onRootActionClick(event) {
      if (destroyed) {
        return;
      }
      var node = event.target;
      var actionBtn = null;
      while (node && node !== rootEl) {
        if (node.nodeType === 1 && node.hasAttribute('data-lp-action')) {
          actionBtn = node;
          break;
        }
        node = node.parentNode;
      }
      if (!actionBtn) {
        return;
      }

      var action = actionBtn.getAttribute('data-lp-action');
      if (action === 'sound') {
        toggleSound();
        syncSoundButton();
        announce(isSoundEnabled() ? 'Heli sisse lülitatud.' : 'Heli välja lülitatud.');
      } else if (action === 'reset') {
        reset();
      } else if (action === 'continue') {
        handleContinue();
      } else if (action === 'close') {
        handleClose();
      } else if (action === 'copy') {
        copyDiscountCode();
      }
    }

    function reset(customSeed) {
      if (destroyed) {
        return getState();
      }
      dragSession = null;
      suppressNextClick = false;
      completionEmitted = false;

      var prevMoves = game.moves;
      game = Engine.createGame({
        seed: nextGameSeed(customSeed),
        prizes: opts.prizes
      });

      for (var val = 1; val < cellCount; val += 1) {
        tileButtons[val].style.transition = '';
        tileButtons[val].style.transform = '';
        tileButtons[val].classList.remove('lp-tile--dragging');
        tileButtons[val].classList.remove('lp-tile--shake');
      }

      hideEndOverlay();
      syncReducedMotionClass();
      renderBoard();
      renderStats();

      if (prevMoves !== 0) {
        emitEvent(host, 'scorechange', {
          module: moduleId,
          score: 0,
          delta: -prevMoves
        }, opts.onScoreChange);
      }

      announce('Uus mäng alustatud.');
      return getState();
    }

    function forceWin() {
      if (destroyed) {
        return getState();
      }
      dragSession = null;
      suppressNextClick = false;

      var prevMoves = game.moves;
      var wasCompleted = completionEmitted;
      game = Engine.solveGame(game);

      for (var val = 1; val < cellCount; val += 1) {
        tileButtons[val].style.transition = '';
        tileButtons[val].style.transform = '';
        tileButtons[val].classList.remove('lp-tile--dragging');
      }

      renderBoard();
      renderStats();

      if (game.moves !== prevMoves) {
        emitEvent(host, 'scorechange', {
          module: moduleId,
          score: game.moves,
          delta: game.moves - prevMoves
        }, opts.onScoreChange);
      }

      playSound('win');

      if (wasCompleted) {
        completionEmitted = false;
      }
      finalizeCompletionIfNeeded();
      return getState();
    }

    function getState() {
      return Engine.outcome(game);
    }

    function destroy() {
      if (destroyed) {
        return;
      }
      destroyed = true;
      dragSession = null;

      if (copyFeedbackTimer) {
        clearTimeout(copyFeedbackTimer);
        copyFeedbackTimer = null;
      }
      if (shakeTimer) {
        clearTimeout(shakeTimer);
        shakeTimer = null;
      }
      if (preloadImg) {
        preloadImg.onload = null;
        preloadImg.onerror = null;
        preloadImg = null;
      }

      boardEl.removeEventListener('pointerdown', onBoardPointerDown);
      boardEl.removeEventListener('pointermove', onBoardPointerMove);
      boardEl.removeEventListener('pointerup', onBoardPointerUp);
      boardEl.removeEventListener('pointercancel', onBoardPointerCancel);
      boardEl.removeEventListener('click', onBoardClick);
      rootEl.removeEventListener('click', onRootActionClick);
      rootEl.removeEventListener('keydown', onRootKeyDown);

      if (rootEl.parentNode === host) {
        host.removeChild(rootEl);
      }
    }

    boardEl.addEventListener('pointerdown', onBoardPointerDown);
    boardEl.addEventListener('pointermove', onBoardPointerMove);
    boardEl.addEventListener('pointerup', onBoardPointerUp);
    boardEl.addEventListener('pointercancel', onBoardPointerCancel);
    boardEl.addEventListener('click', onBoardClick);
    rootEl.addEventListener('click', onRootActionClick);
    rootEl.addEventListener('keydown', onRootKeyDown);

    syncSoundButton();
    renderBoard();
    renderStats();

    host.innerHTML = '';
    host.appendChild(rootEl);

    if (game.completed) {
      finalizeCompletionIfNeeded();
    }

    return Object.freeze({
      reset: reset,
      destroy: destroy,
      forceWin: forceWin,
      getState: getState
    });
  }

  AdModules.LiugpusleGame = Object.freeze({
    mount: mount
  });
})(typeof window !== 'undefined' ? window : this);
