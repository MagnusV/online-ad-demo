(function (root) {
  'use strict';

  var host = root || {};
  host.AdModules = host.AdModules || {};

  var MODULE_ID = 'aare-game';
  var LONG_PRESS_MS = 460;
  var MOVE_CANCEL_PX = 12;
  var instanceCounter = 0;

  /* Inline SVG ikoonid (ilma väliste piltide ja emojideta) */
  var ICONS = Object.freeze({
    treasure: (
      '<svg class="aare-svg" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">' +
        '<path fill="currentColor" d="M6.2 3h11.6l4.2 5.4L12 21 2 8.4 6.2 3zm1.1 2L4.7 8.3h4.2L7.3 5zm9.4 0l-1.6 3.3h4.2L16.7 5zM9.4 5l1.4 3.3h2.4L14.6 5H9.4zM4.9 10.3L10.7 17l-1.6-6.7H4.9zm6.2 0l.9 6.9.9-6.9h-1.8zm3.8 0L13.3 17l5.8-6.7h-4.2z"/>' +
      '</svg>'
    ),
    trap: (
      '<svg class="aare-svg" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">' +
        '<path fill="currentColor" d="M11 2h2l.8 3.3a7.1 7.1 0 0 1 2.5 1l2.9-1.7 1.4 1.4-1.7 2.9c.5.8.8 1.6 1 2.5L23 12v2l-3.1.6a7.1 7.1 0 0 1-1 2.5l1.7 2.9-1.4 1.4-2.9-1.7a7.1 7.1 0 0 1-2.5 1L13 24h-2l-.8-3.3a7.1 7.1 0 0 1-2.5-1l-2.9 1.7-1.4-1.4 1.7-2.9a7.1 7.1 0 0 1-1-2.5L1 14v-2l3.1-.6c.2-.9.5-1.7 1-2.5L3.4 6l1.4-1.4 2.9 1.7c.8-.5 1.6-.8 2.5-1L11 2zm1 6.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zm0 2.2a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.6z"/>' +
      '</svg>'
    ),
    flag: (
      '<svg class="aare-svg" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">' +
        '<path fill="currentColor" d="M5 3h2v2h11.5l-2.6 4.5 2.6 4.5H7v7H5V3z"/>' +
      '</svg>'
    ),
    heart: (
      '<svg class="aare-svg" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">' +
        '<path fill="currentColor" d="M12 21.2l-1.4-1.3C5.4 15.2 2 12.1 2 8.3 2 5.2 4.4 3 7.4 3c1.8 0 3.5.8 4.6 2.1C13.1 3.8 14.8 3 16.6 3 19.6 3 22 5.2 22 8.3c0 3.8-3.4 6.9-8.6 11.6L12 21.2z"/>' +
      '</svg>'
    ),
    soundOn: (
      '<svg class="aare-svg" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">' +
        '<path fill="currentColor" d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.8-1-3.3-2.5-4v8c1.5-.7 2.5-2.2 2.5-4zM14 3.2v2.1c2.9.9 5 3.5 5 6.7s-2.1 5.8-5 6.7v2.1c4-.9 7-4.5 7-8.8s-3-7.9-7-8.8z"/>' +
      '</svg>'
    ),
    soundOff: (
      '<svg class="aare-svg" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">' +
        '<path fill="currentColor" d="M16.5 12c0-1.8-1-3.3-2.5-4v2.2l2.4 2.4c.1-.2.1-.4.1-.6zM19 12c0 .9-.2 1.8-.5 2.6l1.5 1.5c.6-1.2 1-2.6 1-4.1 0-4.3-3-7.9-7-8.8v2.1c2.9.9 5 3.5 5 6.7zM4.3 3L3 4.3 7.7 9H3v6h4l5 5v-6.7l4.2 4.2c-.7.5-1.4.9-2.2 1.2v2.1c1.4-.3 2.6-.9 3.7-1.8l2 2 1.3-1.3L4.3 3zM12 4L9.9 6.1 12 8.2V4z"/>' +
      '</svg>'
    ),
    close: (
      '<svg class="aare-svg" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">' +
        '<path fill="currentColor" d="M18.3 5.7L12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7 2.9 18.3 9.2 12 2.9 5.7 4.3 4.3l6.3 6.3 6.3-6.3 1.4 1.4z"/>' +
      '</svg>'
    ),
    award: (
      '<svg class="aare-svg" viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" focusable="false">' +
        '<path fill="currentColor" d="M12 2l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 16.8 6.2 19.9l1.1-6.5-4.7-4.6 6.5-.9L12 2z"/>' +
      '</svg>'
    )
  });

  /* Vahendab window.AdModules.Core kutseid koos turvalise varuvariandiga */
  function createCoreBridge() {
    var fallbackSound = true;

    function rawCore() {
      return host.AdModules && host.AdModules.Core ? host.AdModules.Core : null;
    }

    return {
      resolveContainer: function (target) {
        var c = rawCore();
        if (c && typeof c.resolveContainer === 'function') {
          return c.resolveContainer(target);
        }
        if (typeof target === 'string' && typeof document !== 'undefined') {
          return document.querySelector(target);
        }
        return target || null;
      },
      escapeHtml: function (value) {
        var str = String(value === undefined || value === null ? '' : value);
        var c = rawCore();
        if (c && typeof c.escapeHtml === 'function') {
          return c.escapeHtml(str);
        }
        return str
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');
      },
      emit: function (targetEl, eventName, detail, callback) {
        var c = rawCore();
        if (c && typeof c.emit === 'function') {
          return c.emit(targetEl, eventName, detail, callback);
        }
        if (targetEl && typeof targetEl.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
          targetEl.dispatchEvent(new CustomEvent(eventName, { detail: detail, bubbles: true }));
        }
        if (typeof callback === 'function') {
          callback(detail);
        }
        return undefined;
      },
      prefersReducedMotion: function () {
        var c = rawCore();
        if (c && typeof c.prefersReducedMotion === 'function') {
          return Boolean(c.prefersReducedMotion());
        }
        if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
          return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        }
        return false;
      },
      playSound: function (name) {
        var c = rawCore();
        if (c && c.Sound && typeof c.Sound.play === 'function') {
          c.Sound.play(name);
        }
      },
      isSoundEnabled: function () {
        var c = rawCore();
        if (c && c.Sound && typeof c.Sound.isEnabled === 'function') {
          return Boolean(c.Sound.isEnabled());
        }
        return fallbackSound;
      },
      toggleSound: function () {
        var c = rawCore();
        if (c && c.Sound && typeof c.Sound.toggle === 'function') {
          var result = c.Sound.toggle();
          if (typeof result === 'boolean') {
            return result;
          }
          if (typeof c.Sound.isEnabled === 'function') {
            return Boolean(c.Sound.isEnabled());
          }
        }
        fallbackSound = !fallbackSound;
        return fallbackSound;
      }
    };
  }

  /* Koostab lõksude arvu eestikeelse käändevormi */
  function formatTrapPhrase(count) {
    if (count === 1) {
      return '1 lõks';
    }
    return count + ' lõksu';
  }

  /* Koostab allesjäänud elude eestikeelse teate */
  function formatLivesPhrase(lives) {
    if (lives === 1) {
      return '1 elu';
    }
    return lives + ' elu';
  }

  /* Paigaldab aardejahi kasutajaliidese etteantud konteinerisse */
  function mount(container, options) {
    var Engine = host.AdModules && host.AdModules.AareEngine;
    if (!Engine) {
      throw new Error('AareEngine puudub: lae aare-engine.js enne aare-game.js faili.');
    }

    var core = createCoreBridge();
    var hostEl = core.resolveContainer(container);
    if (!hostEl) {
      throw new Error('AareGame konteinerit ei leitud.');
    }

    var opts = options && typeof options === 'object' ? options : {};
    var titleText = typeof opts.title === 'string' && opts.title.trim().length > 0
      ? opts.title.trim()
      : 'Aardejaht';

    instanceCounter += 1;
    var uid = 'aare-' + instanceCounter;
    var endTitleId = uid + '-end-title';

    var destroyed = false;
    var flagMode = false;
    var activeRow = 0;
    var activeCol = 0;
    var completeEmitted = false;
    var pressState = null;
    var lastLongPressAt = 0;
    var suppressClickKey = null;
    var suppressClickTimer = null;

    var game = Engine.createGame({
      seed: opts.seed,
      prizes: opts.prizes
    });

    /* Ehitab esialgse DOM struktuuri (kõik klassid aare- eesliitega) */
    var reducedClass = core.prefersReducedMotion() ? ' aare-root--reduced-motion' : '';
    hostEl.innerHTML = (
      '<div class="aare-root' + reducedClass + '">' +
        '<div class="aare-layout">' +
          '<div class="aare-panel">' +
            '<header class="aare-header">' +
              '<h2 class="aare-title">' + core.escapeHtml(titleText) + '</h2>' +
              '<div class="aare-top-actions">' +
                '<button type="button" class="aare-icon-btn aare-sound-btn" data-action="sound" aria-label="Heli"></button>' +
                (opts.closable === true
                  ? '<button type="button" class="aare-icon-btn aare-close-btn" data-action="close" aria-label="Sulge mäng" title="Sulge mäng">' + ICONS.close + '</button>'
                  : '') +
              '</div>' +
            '</header>' +
            '<div class="aare-hud">' +
              '<div class="aare-stat aare-stat--treasures" data-role="treasures-box">' +
                '<span class="aare-stat-icon">' + ICONS.treasure + '</span>' +
                '<span class="aare-stat-label">Aarded</span>' +
                '<strong class="aare-stat-value" data-role="treasures-val">0/3</strong>' +
              '</div>' +
              '<div class="aare-stat aare-stat--lives" data-role="lives-box">' +
                '<span class="aare-hearts" data-role="hearts"></span>' +
                '<strong class="aare-stat-value" data-role="lives-val">3/3</strong>' +
              '</div>' +
              '<button type="button" class="aare-flag-toggle" data-action="toggle-flag" aria-pressed="false">' +
                '<span class="aare-flag-toggle-icon">' + ICONS.flag + '</span>' +
                '<span class="aare-flag-toggle-text">Märgi</span>' +
              '</button>' +
            '</div>' +
            '<p class="aare-status" role="status" aria-live="polite" aria-atomic="true" data-role="status">' +
              'Ava ruut alustamiseks. Esimene puudutus on alati turvaline.' +
            '</p>' +
          '</div>' +
          '<div class="aare-board-stage">' +
            '<div class="aare-board" role="group" aria-label="Mänguruudustik, 6 rida ja 8 veergu" data-role="board"></div>' +
          '</div>' +
        '</div>' +
        '<div class="aare-overlay" role="dialog" aria-modal="true" aria-labelledby="' + endTitleId + '" data-role="overlay" hidden>' +
          '<div class="aare-endcard" data-role="endcard"></div>' +
        '</div>' +
      '</div>'
    );

    var rootEl = hostEl.querySelector('.aare-root');
    var soundBtn = rootEl.querySelector('[data-action="sound"]');
    var closeBtn = rootEl.querySelector('[data-action="close"]');
    var flagToggleBtn = rootEl.querySelector('[data-action="toggle-flag"]');
    var treasuresBox = rootEl.querySelector('[data-role="treasures-box"]');
    var treasuresVal = rootEl.querySelector('[data-role="treasures-val"]');
    var livesBox = rootEl.querySelector('[data-role="lives-box"]');
    var heartsEl = rootEl.querySelector('[data-role="hearts"]');
    var livesVal = rootEl.querySelector('[data-role="lives-val"]');
    var statusEl = rootEl.querySelector('[data-role="status"]');
    var boardEl = rootEl.querySelector('[data-role="board"]');
    var overlayEl = rootEl.querySelector('[data-role="overlay"]');
    var endcardEl = rootEl.querySelector('[data-role="endcard"]');

    /* Loob 6x8 ruudustiku nupud ühe korra, et klaviatuurifookus säiliks */
    var cellButtons = [];
    for (var r = 0; r < game.rows; r += 1) {
      var rowButtons = [];
      for (var c = 0; c < game.cols; c += 1) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'aare-cell aare-cell--closed';
        btn.setAttribute('data-row', String(r));
        btn.setAttribute('data-col', String(c));
        btn.innerHTML = '<span class="aare-cell-inner"></span>';
        boardEl.appendChild(btn);
        rowButtons.push(btn);
      }
      cellButtons.push(rowButtons);
    }

    function clearLongPressTimer() {
      if (pressState && pressState.timerId) {
        clearTimeout(pressState.timerId);
      }
      pressState = null;
    }

    function clearSuppressTimer() {
      if (suppressClickTimer) {
        clearTimeout(suppressClickTimer);
        suppressClickTimer = null;
      }
      suppressClickKey = null;
    }

    function setStatus(message) {
      statusEl.textContent = message;
    }

    function syncSoundButton() {
      var enabled = core.isSoundEnabled();
      soundBtn.innerHTML = enabled ? ICONS.soundOn : ICONS.soundOff;
      soundBtn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
      soundBtn.setAttribute('aria-label', enabled ? 'Lülita heli välja' : 'Lülita heli sisse');
      soundBtn.setAttribute('title', enabled ? 'Heli sees' : 'Heli väljas');
    }

    function syncHud() {
      treasuresVal.textContent = game.score + '/' + game.totalTreasures;
      treasuresBox.setAttribute(
        'aria-label',
        'Leitud aarded: ' + game.score + ' kolmest'
      );

      var heartsHtml = '';
      for (var i = 0; i < game.maxLives; i += 1) {
        var heartClass = i < game.lives
          ? 'aare-heart aare-heart--active'
          : 'aare-heart aare-heart--lost';
        heartsHtml += '<span class="' + heartClass + '">' + ICONS.heart + '</span>';
      }
      heartsEl.innerHTML = heartsHtml;
      livesVal.textContent = game.lives + '/' + game.maxLives;
      livesBox.setAttribute(
        'aria-label',
        'Allesjäänud elud: ' + game.lives + ' kolmest'
      );

      flagToggleBtn.setAttribute('aria-pressed', flagMode ? 'true' : 'false');
      if (flagMode) {
        flagToggleBtn.classList.add('aare-flag-toggle--active');
        rootEl.classList.add('aare-root--flag-mode');
      } else {
        flagToggleBtn.classList.remove('aare-flag-toggle--active');
        rootEl.classList.remove('aare-root--flag-mode');
      }
    }

    function syncBoard() {
      var reduced = core.prefersReducedMotion();
      if (reduced) {
        rootEl.classList.add('aare-root--reduced-motion');
      } else {
        rootEl.classList.remove('aare-root--reduced-motion');
      }

      for (var row = 0; row < game.rows; row += 1) {
        for (var col = 0; col < game.cols; col += 1) {
          var cell = game.grid[row][col];
          var button = cellButtons[row][col];
          var inner = button.firstChild;
          var coordLabel = 'Rida ' + (row + 1) + ', veerg ' + (col + 1);
          var classes = ['aare-cell'];
          var isFocusedSlot = row === activeRow && col === activeCol;

          button.tabIndex = game.completed ? -1 : (isFocusedSlot ? 0 : -1);

          if (cell.revealed) {
            classes.push('aare-cell--open');
            button.setAttribute('aria-disabled', 'true');

            if (cell.content === Engine.CELL_TYPES.TREASURE) {
              classes.push('aare-cell--treasure');
              inner.innerHTML = '<span class="aare-cell-icon">' + ICONS.treasure + '</span>';
              button.setAttribute('aria-label', coordLabel + ', leitud aare');
            } else if (cell.content === Engine.CELL_TYPES.TRAP) {
              classes.push('aare-cell--trap');
              inner.innerHTML = '<span class="aare-cell-icon">' + ICONS.trap + '</span>';
              button.setAttribute('aria-label', coordLabel + ', lõks');
            } else {
              classes.push('aare-cell--empty');
              classes.push('aare-cell--num-' + cell.adjacentTraps);
              inner.innerHTML = '<span class="aare-cell-num">' + cell.adjacentTraps + '</span>';
              button.setAttribute(
                'aria-label',
                coordLabel + ', tühi, kõrval ' + formatTrapPhrase(cell.adjacentTraps)
              );
            }
          } else if (cell.flagged) {
            classes.push('aare-cell--flagged');
            button.setAttribute('aria-disabled', game.completed ? 'true' : 'false');
            inner.innerHTML = '<span class="aare-cell-icon">' + ICONS.flag + '</span>';
            button.setAttribute('aria-label', coordLabel + ', märgitud lipuga');
          } else if (game.completed && game.initialized && cell.content === Engine.CELL_TYPES.TREASURE) {
            classes.push('aare-cell--closed', 'aare-cell--peek-treasure');
            button.setAttribute('aria-disabled', 'true');
            inner.innerHTML = '<span class="aare-cell-icon">' + ICONS.treasure + '</span>';
            button.setAttribute('aria-label', coordLabel + ', peidetud aare');
          } else if (game.completed && game.initialized && cell.content === Engine.CELL_TYPES.TRAP) {
            classes.push('aare-cell--closed', 'aare-cell--peek-trap');
            button.setAttribute('aria-disabled', 'true');
            inner.innerHTML = '<span class="aare-cell-icon">' + ICONS.trap + '</span>';
            button.setAttribute('aria-label', coordLabel + ', peidetud lõks');
          } else {
            classes.push('aare-cell--closed');
            button.setAttribute('aria-disabled', game.completed ? 'true' : 'false');
            inner.innerHTML = '';
            button.setAttribute('aria-label', coordLabel + ', avamata');
          }

          button.className = classes.join(' ');
        }
      }
    }

    function renderEndCard(result) {
      var kickerText = game.status === 'won'
        ? 'Kõik aarded leitud!'
        : 'Mäng lõppenud';

      endcardEl.innerHTML = (
        '<div class="aare-endcard-header">' +
          '<span class="aare-endcard-badge">' + ICONS.award + '</span>' +
          '<div class="aare-endcard-headings">' +
            '<p class="aare-endcard-kicker">' + core.escapeHtml(kickerText) + '</p>' +
            '<h3 class="aare-endcard-title" id="' + endTitleId + '">' +
              core.escapeHtml(result.label) +
            '</h3>' +
          '</div>' +
        '</div>' +
        '<p class="aare-endcard-score">' +
          'Leitud aarded: <strong>' + result.score + ' / ' + game.totalTreasures + '</strong>' +
        '</p>' +
        '<p class="aare-endcard-prize">' + core.escapeHtml(result.prize) + '</p>' +
        '<div class="aare-endcard-code-box">' +
          '<span class="aare-endcard-code-label">Sooduskood</span>' +
          '<strong class="aare-endcard-code">' + core.escapeHtml(result.code) + '</strong>' +
        '</div>' +
        '<p class="aare-endcard-note">' + core.escapeHtml(result.note) + '</p>' +
        '<div class="aare-endcard-actions">' +
          '<button type="button" class="aare-btn aare-btn--primary" data-action="continue">' +
            'Saada kood endale' +
          '</button>' +
          '<button type="button" class="aare-btn aare-btn--secondary" data-action="reset">' +
            'Veel üks kord' +
          '</button>' +
        '</div>'
      );

      overlayEl.hidden = false;
      overlayEl.classList.add('aare-overlay--visible');
      rootEl.classList.add('aare-root--completed');

      var continueBtn = endcardEl.querySelector('[data-action="continue"]');
      if (continueBtn && typeof continueBtn.focus === 'function') {
        continueBtn.focus();
      }
    }

    function hideEndCard() {
      overlayEl.hidden = true;
      overlayEl.classList.remove('aare-overlay--visible');
      endcardEl.innerHTML = '';
      rootEl.classList.remove('aare-root--completed');
    }

    function finalizeGame() {
      var result = Engine.outcome(game);
      syncHud();
      syncBoard();
      renderEndCard(result);

      if (game.status === 'won') {
        setStatus(
          'Kõik aarded leitud! Auhind: ' + result.prize + '. Kood: ' + result.code + '.'
        );
      } else {
        setStatus(
          'Elud said otsa! Leidsid ' + result.score + ' / ' + game.totalTreasures +
          ' aaret. Kood: ' + result.code + '.'
        );
      }

      if (!completeEmitted) {
        completeEmitted = true;
        core.emit(hostEl, 'complete', result, opts.onComplete);
      }
      return result;
    }

    function handleFlagCell(row, col) {
      if (destroyed || game.completed) {
        return;
      }
      activeRow = row;
      activeCol = col;

      var res = Engine.flag(game, row, col);
      if (!res.changed) {
        if (res.reason === 'already-open') {
          setStatus('Avatud ruutu ei saa lipuga märkida.');
        }
        return;
      }

      core.playSound('flip');
      syncBoard();
      setStatus(
        res.flagged
          ? 'Rida ' + (row + 1) + ', veerg ' + (col + 1) + ' märgitud lipuga.'
          : 'Lipp eemaldatud ruudult rida ' + (row + 1) + ', veerg ' + (col + 1) + '.'
      );
    }

    function handleOpenCell(row, col) {
      if (destroyed || game.completed) {
        return;
      }
      activeRow = row;
      activeCol = col;

      var res = Engine.open(game, row, col);
      if (!res.changed) {
        if (res.reason === 'flagged') {
          setStatus('See ruut on lipuga märgitud. Avamiseks eemalda esmalt lipp.');
        }
        return;
      }

      if (res.delta !== 0) {
        core.emit(
          hostEl,
          'scorechange',
          { module: MODULE_ID, score: res.score, delta: res.delta },
          opts.onScoreChange
        );
      }

      if (res.content === Engine.CELL_TYPES.TREASURE) {
        core.playSound('match');
        if (res.completed && res.status === 'won') {
          core.playSound('win');
        }
      } else if (res.content === Engine.CELL_TYPES.TRAP) {
        core.playSound('miss');
      } else {
        core.playSound('flip');
      }

      if (res.completed) {
        finalizeGame();
        return;
      }

      syncHud();
      syncBoard();

      if (res.content === Engine.CELL_TYPES.TREASURE) {
        setStatus(
          'Leidsid aarde! Leitud ' + res.score + ' / ' + game.totalTreasures + '.'
        );
      } else if (res.content === Engine.CELL_TYPES.TRAP) {
        setStatus(
          'Sattusid lõksu! Alles on ' + formatLivesPhrase(res.lives) + '.'
        );
      } else if (res.adjacentTraps === 0) {
        setStatus('Tühi ruut: kõrval on 0 lõksu. Kõik naaberruudud on lõksuta.');
      } else {
        setStatus(
          'Tühi ruut: kõrval on ' + formatTrapPhrase(res.adjacentTraps) + '.'
        );
      }
    }

    function moveFocusToCell(row, col) {
      var clampedRow = Math.max(0, Math.min(game.rows - 1, row));
      var clampedCol = Math.max(0, Math.min(game.cols - 1, col));
      activeRow = clampedRow;
      activeCol = clampedCol;

      for (var r = 0; r < game.rows; r += 1) {
        for (var c = 0; c < game.cols; c += 1) {
          cellButtons[r][c].tabIndex = (r === activeRow && c === activeCol && !game.completed) ? 0 : -1;
        }
      }

      var target = cellButtons[activeRow][activeCol];
      if (target && typeof target.focus === 'function') {
        target.focus();
      }
    }

    function findCellFromEvent(event) {
      var el = event.target;
      while (el && el !== boardEl) {
        if (el.classList && el.classList.contains('aare-cell')) {
          var row = parseInt(el.getAttribute('data-row'), 10);
          var col = parseInt(el.getAttribute('data-col'), 10);
          if (!Number.isNaN(row) && !Number.isNaN(col)) {
            return { el: el, row: row, col: col };
          }
        }
        el = el.parentNode;
      }
      return null;
    }

    /* Sündmuste kuulajad */
    function onSoundClick() {
      if (destroyed) {
        return;
      }
      var enabled = core.toggleSound();
      syncSoundButton();
      setStatus(enabled ? 'Heli sisse lülitatud.' : 'Heli välja lülitatud.');
    }

    function onCloseClick() {
      if (destroyed) {
        return;
      }
      core.emit(hostEl, 'close', { module: MODULE_ID }, opts.onClose);
    }

    function onFlagToggleClick() {
      if (destroyed || game.completed) {
        return;
      }
      flagMode = !flagMode;
      syncHud();
      setStatus(
        flagMode
          ? 'Märkimisrežiim sees: vali ruut lipu lisamiseks või eemaldamiseks.'
          : 'Avamisrežiim sees: vali ruut avamiseks.'
      );
    }

    function onBoardPointerDown(event) {
      if (destroyed || game.completed) {
        return;
      }
      if (typeof event.button === 'number' && event.button !== 0) {
        return;
      }
      var hit = findCellFromEvent(event);
      if (!hit) {
        return;
      }

      activeRow = hit.row;
      activeCol = hit.col;
      clearLongPressTimer();

      var cell = game.grid[hit.row][hit.col];
      if (cell.revealed) {
        return;
      }

      var startX = typeof event.clientX === 'number' ? event.clientX : 0;
      var startY = typeof event.clientY === 'number' ? event.clientY : 0;
      var pointerId = event.pointerId;

      pressState = {
        row: hit.row,
        col: hit.col,
        pointerId: pointerId,
        startX: startX,
        startY: startY,
        triggered: false,
        timerId: setTimeout(function () {
          if (!pressState || destroyed || game.completed) {
            return;
          }
          pressState.triggered = true;
          lastLongPressAt = Date.now();
          clearSuppressTimer();
          suppressClickKey = hit.row + ':' + hit.col;
          suppressClickTimer = setTimeout(function () {
            suppressClickKey = null;
            suppressClickTimer = null;
          }, 800);
          handleFlagCell(hit.row, hit.col);
        }, LONG_PRESS_MS)
      };
    }

    function onBoardPointerMove(event) {
      if (!pressState || pressState.triggered) {
        return;
      }
      if (pressState.pointerId !== undefined && event.pointerId !== pressState.pointerId) {
        return;
      }
      var dx = (typeof event.clientX === 'number' ? event.clientX : 0) - pressState.startX;
      var dy = (typeof event.clientY === 'number' ? event.clientY : 0) - pressState.startY;
      if ((dx * dx) + (dy * dy) > MOVE_CANCEL_PX * MOVE_CANCEL_PX) {
        clearLongPressTimer();
      }
    }

    function onBoardPointerUp() {
      clearLongPressTimer();
    }

    function onBoardClick(event) {
      if (destroyed || game.completed) {
        return;
      }
      var hit = findCellFromEvent(event);
      if (!hit) {
        return;
      }
      var key = hit.row + ':' + hit.col;
      if (suppressClickKey === key) {
        clearSuppressTimer();
        event.preventDefault();
        return;
      }
      if (flagMode) {
        handleFlagCell(hit.row, hit.col);
      } else {
        handleOpenCell(hit.row, hit.col);
      }
    }

    function onBoardContextMenu(event) {
      var hit = findCellFromEvent(event);
      if (!hit) {
        return;
      }
      event.preventDefault();
      if (destroyed || game.completed) {
        return;
      }
      if (Date.now() - lastLongPressAt < 700) {
        return;
      }
      handleFlagCell(hit.row, hit.col);
    }

    function onBoardKeyDown(event) {
      if (destroyed || game.completed) {
        return;
      }
      var hit = findCellFromEvent(event);
      if (!hit) {
        return;
      }

      var key = event.key;
      if (key === 'ArrowRight') {
        event.preventDefault();
        moveFocusToCell(hit.row, hit.col + 1);
      } else if (key === 'ArrowLeft') {
        event.preventDefault();
        moveFocusToCell(hit.row, hit.col - 1);
      } else if (key === 'ArrowDown') {
        event.preventDefault();
        moveFocusToCell(hit.row + 1, hit.col);
      } else if (key === 'ArrowUp') {
        event.preventDefault();
        moveFocusToCell(hit.row - 1, hit.col);
      } else if (key === 'Home') {
        event.preventDefault();
        moveFocusToCell(hit.row, 0);
      } else if (key === 'End') {
        event.preventDefault();
        moveFocusToCell(hit.row, game.cols - 1);
      } else if (key === 'f' || key === 'F' || key === 'm' || key === 'M') {
        event.preventDefault();
        handleFlagCell(hit.row, hit.col);
      }
    }

    function onOverlayClick(event) {
      if (destroyed) {
        return;
      }
      var target = event.target;
      while (target && target !== overlayEl) {
        if (target.getAttribute) {
          var action = target.getAttribute('data-action');
          if (action === 'continue') {
            var currentResult = Engine.outcome(game);
            if (typeof opts.onContinue === 'function') {
              opts.onContinue(currentResult);
            }
            core.emit(hostEl, 'continue', { module: MODULE_ID, result: currentResult });
            return;
          }
          if (action === 'reset') {
            reset();
            return;
          }
        }
        target = target.parentNode;
      }
    }

    /* Avaliku lepingu meetodid */
    function getState() {
      return Engine.outcome(game);
    }

    function reset(overrideOptions) {
      if (destroyed) {
        return getState();
      }
      clearLongPressTimer();
      clearSuppressTimer();

      var nextSeed = opts.seed;
      if (overrideOptions && typeof overrideOptions === 'object' && overrideOptions.seed !== undefined) {
        nextSeed = overrideOptions.seed;
      }

      flagMode = false;
      activeRow = 0;
      activeCol = 0;
      completeEmitted = false;

      game = Engine.createGame({
        seed: nextSeed,
        prizes: opts.prizes
      });

      hideEndCard();
      syncSoundButton();
      syncHud();
      syncBoard();
      setStatus('Ava ruut alustamiseks. Esimene puudutus on alati turvaline.');

      var firstCell = cellButtons[0][0];
      if (firstCell && typeof firstCell.focus === 'function') {
        firstCell.focus();
      }

      return getState();
    }

    function forceWin() {
      if (destroyed) {
        return getState();
      }
      clearLongPressTimer();
      clearSuppressTimer();

      var previousScore = game.score;
      var wasAlreadyWon = game.completed && game.status === 'won';
      var result = Engine.forceWin(game);
      var delta = game.score - previousScore;

      if (delta !== 0) {
        core.emit(
          hostEl,
          'scorechange',
          { module: MODULE_ID, score: game.score, delta: delta },
          opts.onScoreChange
        );
      }

      core.playSound('win');

      if (wasAlreadyWon && completeEmitted) {
        syncHud();
        syncBoard();
        renderEndCard(result);
        return result;
      }

      completeEmitted = false;
      return finalizeGame();
    }

    function destroy() {
      if (destroyed) {
        return;
      }
      destroyed = true;
      clearLongPressTimer();
      clearSuppressTimer();

      soundBtn.removeEventListener('click', onSoundClick);
      if (closeBtn) { closeBtn.removeEventListener('click', onCloseClick); }
      flagToggleBtn.removeEventListener('click', onFlagToggleClick);
      boardEl.removeEventListener('pointerdown', onBoardPointerDown);
      boardEl.removeEventListener('pointermove', onBoardPointerMove);
      boardEl.removeEventListener('pointerup', onBoardPointerUp);
      boardEl.removeEventListener('pointercancel', onBoardPointerUp);
      boardEl.removeEventListener('click', onBoardClick);
      boardEl.removeEventListener('contextmenu', onBoardContextMenu);
      boardEl.removeEventListener('keydown', onBoardKeyDown);
      overlayEl.removeEventListener('click', onOverlayClick);

      hostEl.innerHTML = '';
    }

    soundBtn.addEventListener('click', onSoundClick);
    if (closeBtn) { closeBtn.addEventListener('click', onCloseClick); }
    flagToggleBtn.addEventListener('click', onFlagToggleClick);
    boardEl.addEventListener('pointerdown', onBoardPointerDown);
    boardEl.addEventListener('pointermove', onBoardPointerMove);
    boardEl.addEventListener('pointerup', onBoardPointerUp);
    boardEl.addEventListener('pointercancel', onBoardPointerUp);
    boardEl.addEventListener('click', onBoardClick);
    boardEl.addEventListener('contextmenu', onBoardContextMenu);
    boardEl.addEventListener('keydown', onBoardKeyDown);
    overlayEl.addEventListener('click', onOverlayClick);

    syncSoundButton();
    syncHud();
    syncBoard();

    return Object.freeze({
      reset: reset,
      destroy: destroy,
      forceWin: forceWin,
      getState: getState
    });
  }

  host.AdModules.AareGame = Object.freeze({
    mount: mount
  });
})(typeof window !== 'undefined' ? window : this);
