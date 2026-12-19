/**
 * "See või teine" kasutajaliides (pick-game.js)
 * Puhas JavaScript (ES2018, IIFE), kasutab AdModules.Core ja AdModules.PickEngine mooduleid.
 */
(function (root) {
  'use strict';

  var MODULE_NAME = 'pick-game';
  var instanceCounter = 0;

  /**
   * Tagastab Core liidese või turvalise varuvariandi, kui mõni meetod puudub.
   */
  function getCore() {
    var existing = root.AdModules && root.AdModules.Core;
    if (existing) {
      return existing;
    }

    var fallbackSoundEnabled = true;
    return {
      resolveContainer: function (target) {
        if (!target) {
          return null;
        }
        if (typeof target === 'string') {
          return document.querySelector(target);
        }
        return target;
      },
      escapeHtml: function (str) {
        return String(str === undefined || str === null ? '' : str)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');
      },
      emit: function (host, eventName, detail, callback) {
        if (host && typeof host.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
          host.dispatchEvent(new CustomEvent(eventName, { detail: detail, bubbles: true }));
        }
        if (typeof callback === 'function') {
          callback(detail);
        }
      },
      prefersReducedMotion: function () {
        if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
          return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        }
        return false;
      },
      Sound: {
        play: function () {},
        isEnabled: function () {
          return fallbackSoundEnabled;
        },
        toggle: function () {
          fallbackSoundEnabled = !fallbackSoundEnabled;
          return fallbackSoundEnabled;
        }
      }
    };
  }

  /**
   * Vormindab toote väärtuse eesti keeles (nt "3,50 €" või "210 g").
   */
  function soundSvg(on) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z' + (on ? 'M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.5a7.8 7.8 0 0 1 0 11' : 'M16 9.5l5 5M21 9.5l-5 5') + '"/></svg>';
  }

  function formatMetricValue(value, metric) {
    if (metric === 'price') {
      var fixed = Number(value).toFixed(2).replace('.', ',');
      return fixed + ' €';
    }
    return String(Math.round(Number(value))) + ' g';
  }

  /**
   * Koostab ühtse tulemusobjekti getState ja complete sündmuse jaoks.
   */
  function buildResult(Engine, game) {
    var out = Engine.outcome(game);
    return {
      module: MODULE_NAME,
      score: out.score,
      streak: out.streak,
      label: out.label,
      prize: out.prize,
      code: out.code,
      rewardCode: out.rewardCode,
      note: out.note,
      seed: out.seed,
      completed: out.completed
    };
  }

  /**
   * Paigaldab mängu etteantud konteinerisse.
   */
  function mount(container, options) {
    var Core = getCore();
    var Engine = root.AdModules && root.AdModules.PickEngine;
    if (!Engine) {
      throw new Error('AdModules.PickEngine puudub. Laadi pick-engine.js enne pick-game.js faili.');
    }

    var host = Core.resolveContainer(container);
    if (!host) {
      throw new Error('Mängu konteinerit ei leitud.');
    }

    var opts = options || {};
    var titleText = opts.title ? String(opts.title) : 'See või teine';
    instanceCounter += 1;
    var uid = 'pk-' + instanceCounter;

    var game = Engine.createGame({
      seed: opts.seed,
      prizes: opts.prizes
    });

    var destroyed = false;
    var revealing = false;
    var revealTimer = null;
    var activeSide = 'a';

    host.classList.add('pk-host');

    var reducedMotion = Boolean(Core.prefersReducedMotion());
    var soundOn = Core.Sound && typeof Core.Sound.isEnabled === 'function'
      ? Boolean(Core.Sound.isEnabled())
      : true;

    host.innerHTML =
      '<div class="pk-root' + (reducedMotion ? ' pk-reduced-motion' : '') + '" data-pk="root">' +
        '<header class="pk-header">' +
          '<div class="pk-title-wrap">' +
            '<h2 class="pk-title">' + Core.escapeHtml(titleText) + '</h2>' +
          '</div>' +
          '<div class="pk-stats" aria-label="Mängu seis">' +
            '<span class="pk-pill pk-round" data-pk="round">1 / 10</span>' +
            '<span class="pk-pill pk-streak" data-pk="streak">Seeria: 0</span>' +
            '<span class="pk-pill pk-score" data-pk="score">0 p</span>' +
          '</div>' +
          '<div class="pk-controls">' +
            '<button type="button" class="pk-ctrl-btn pk-sound-btn" data-pk="sound" ' +
              'aria-pressed="' + (soundOn ? 'true' : 'false') + '" ' +
              'aria-label="' + (soundOn ? 'Lülita heli välja' : 'Lülita heli sisse') + '">' +
              '<span class="pk-ctrl-icon" aria-hidden="true" data-pk="sound-icon">' + soundSvg(soundOn) + '</span>' +
              '<span class="pk-ctrl-text" data-pk="sound-text">' + (soundOn ? 'Heli' : 'Vaikne') + '</span>' +
            '</button>' +
            (opts.closable === true ? (
            '<button type="button" class="pk-ctrl-btn pk-close-btn" data-pk="close" aria-label="Sulge mäng">' +
              '<span class="pk-ctrl-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></span>' +
            '</button>'
            ) : '') +
          '</div>' +
        '</header>' +
        '<div class="pk-progress" role="progressbar" aria-label="Mängu edenemine" aria-valuemin="0" aria-valuemax="10" aria-valuenow="0" data-pk="progress">' +
          '<div class="pk-progress-fill" data-pk="progress-fill" style="width:0%"></div>' +
        '</div>' +
        '<main class="pk-stage">' +
          '<p class="pk-question" data-pk="question"></p>' +
          '<div class="pk-arena" role="group" aria-label="Tootevalik">' +
            '<button type="button" class="pk-card" data-pk="card-a" data-side="a" aria-keyshortcuts="1">' +
              '<span class="pk-card-badge" aria-hidden="true">1</span>' +
              '<span class="pk-card-name" data-pk="name-a"></span>' +
              '<span class="pk-card-value" data-pk="value-a">?</span>' +
              '<span class="pk-card-hint" data-pk="hint-a">Vali see</span>' +
            '</button>' +
            '<div class="pk-vs" aria-hidden="true">VÕI</div>' +
            '<button type="button" class="pk-card" data-pk="card-b" data-side="b" aria-keyshortcuts="2">' +
              '<span class="pk-card-badge" aria-hidden="true">2</span>' +
              '<span class="pk-card-name" data-pk="name-b"></span>' +
              '<span class="pk-card-value" data-pk="value-b">?</span>' +
              '<span class="pk-card-hint" data-pk="hint-b">Vali see</span>' +
            '</button>' +
          '</div>' +
          '<p class="pk-status" data-pk="status"></p>' +
        '</main>' +
        '<div class="pk-sr-live" data-pk="live" aria-live="polite" aria-atomic="true"></div>' +
        '<div class="pk-overlay" data-pk="overlay" hidden role="dialog" aria-modal="true" aria-labelledby="' + uid + '-end-title">' +
          '<div class="pk-dialog">' +
            '<p class="pk-dialog-kicker" data-pk="end-kicker"></p>' +
            '<h3 class="pk-dialog-title" id="' + uid + '-end-title" data-pk="end-title"></h3>' +
            '<p class="pk-dialog-summary" data-pk="end-summary"></p>' +
            '<div class="pk-reward">' +
              '<span class="pk-reward-badge" data-pk="end-label"></span>' +
              '<p class="pk-reward-prize" data-pk="end-prize"></p>' +
              '<div class="pk-code-box">' +
                '<span class="pk-code-caption">Sinu sooduskood</span>' +
                '<strong class="pk-code-value" data-pk="end-code"></strong>' +
              '</div>' +
              '<p class="pk-reward-note" data-pk="end-note"></p>' +
            '</div>' +
            '<div class="pk-dialog-actions">' +
              '<button type="button" class="pk-btn pk-btn-primary" data-pk="continue">Saada kood endale</button>' +
              '<button type="button" class="pk-btn pk-btn-secondary" data-pk="retry">Veel üks kord</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    var els = {
      root: host.querySelector('[data-pk="root"]'),
      round: host.querySelector('[data-pk="round"]'),
      streak: host.querySelector('[data-pk="streak"]'),
      score: host.querySelector('[data-pk="score"]'),
      soundBtn: host.querySelector('[data-pk="sound"]'),
      soundIcon: host.querySelector('[data-pk="sound-icon"]'),
      soundText: host.querySelector('[data-pk="sound-text"]'),
      closeBtn: host.querySelector('[data-pk="close"]'),
      progress: host.querySelector('[data-pk="progress"]'),
      progressFill: host.querySelector('[data-pk="progress-fill"]'),
      question: host.querySelector('[data-pk="question"]'),
      cardA: host.querySelector('[data-pk="card-a"]'),
      cardB: host.querySelector('[data-pk="card-b"]'),
      nameA: host.querySelector('[data-pk="name-a"]'),
      nameB: host.querySelector('[data-pk="name-b"]'),
      valueA: host.querySelector('[data-pk="value-a"]'),
      valueB: host.querySelector('[data-pk="value-b"]'),
      hintA: host.querySelector('[data-pk="hint-a"]'),
      hintB: host.querySelector('[data-pk="hint-b"]'),
      status: host.querySelector('[data-pk="status"]'),
      live: host.querySelector('[data-pk="live"]'),
      overlay: host.querySelector('[data-pk="overlay"]'),
      endKicker: host.querySelector('[data-pk="end-kicker"]'),
      endTitle: host.querySelector('[data-pk="end-title"]'),
      endSummary: host.querySelector('[data-pk="end-summary"]'),
      endLabel: host.querySelector('[data-pk="end-label"]'),
      endPrize: host.querySelector('[data-pk="end-prize"]'),
      endCode: host.querySelector('[data-pk="end-code"]'),
      endNote: host.querySelector('[data-pk="end-note"]'),
      continueBtn: host.querySelector('[data-pk="continue"]'),
      retryBtn: host.querySelector('[data-pk="retry"]')
    };

    function clearRevealTimer() {
      if (revealTimer !== null) {
        clearTimeout(revealTimer);
        revealTimer = null;
      }
    }

    function playSound(name) {
      if (Core.Sound && typeof Core.Sound.play === 'function') {
        Core.Sound.play(name);
      }
    }

    function announce(message) {
      if (els.live) {
        els.live.textContent = message;
      }
    }

    function getRevealDelay() {
      if (typeof opts.revealDelay === 'number' && opts.revealDelay >= 0) {
        return opts.revealDelay;
      }
      return Core.prefersReducedMotion() ? 350 : 950;
    }

    function updateHeaderAndProgress() {
      var total = game.totalRounds || 10;
      var currentRound = Math.min(game.roundIndex + 1, total);
      els.round.textContent = currentRound + ' / ' + total;
      els.streak.textContent = 'Seeria: ' + game.streak;
      els.score.textContent = game.score + ' p';

      var pct = Math.max(0, Math.min(100, Math.round((game.streak / total) * 100)));
      els.progress.setAttribute('aria-valuenow', String(game.streak));
      els.progressFill.style.width = pct + '%';
    }

    function resetCardClasses(card) {
      card.classList.remove(
        'pk-card--revealed',
        'pk-card--picked',
        'pk-card--correct',
        'pk-card--wrong',
        'pk-card--winner'
      );
      card.disabled = false;
    }

    function renderCurrentPair() {
      var isReduced = Boolean(Core.prefersReducedMotion());
      els.root.classList.toggle('pk-reduced-motion', isReduced);

      updateHeaderAndProgress();

      var pair = game.pairs[game.roundIndex];
      if (!pair) {
        return;
      }

      els.overlay.hidden = true;
      resetCardClasses(els.cardA);
      resetCardClasses(els.cardB);

      els.question.textContent = pair.question;
      els.nameA.textContent = pair.a.name;
      els.nameB.textContent = pair.b.name;
      els.valueA.textContent = '?';
      els.valueB.textContent = '?';
      els.hintA.textContent = 'Vali see';
      els.hintB.textContent = 'Vali see';
      els.status.textContent = 'Vali toode klõpsates või klahvidega 1 ja 2.';
      els.status.className = 'pk-status';

      els.cardA.setAttribute('aria-label', 'Valik 1: ' + pair.a.name + '. ' + pair.question);
      els.cardB.setAttribute('aria-label', 'Valik 2: ' + pair.b.name + '. ' + pair.question);

      announce(
        'Paar ' + pair.round + ' kümnest. ' + pair.question +
        ' Valik 1: ' + pair.a.name + '. Valik 2: ' + pair.b.name + '.'
      );
    }

    function showEndOverlay(emitComplete) {
      revealing = false;
      updateHeaderAndProgress();

      var result = buildResult(Engine, game);
      var wonAll = result.streak >= (game.totalRounds || 10);

      els.endKicker.textContent = wonAll ? 'Täiuslik seeria!' : 'Mäng on lõppenud';
      els.endTitle.textContent = wonAll ? 'Peaauhind on sinu!' : 'Sinu tulemus: ' + result.streak + ' / ' + (game.totalRounds || 10);
      els.endSummary.textContent = 'Kogusid ' + result.score + ' punkti ja jõudsid seeriani ' + result.streak + '.';
      els.endLabel.textContent = result.label;
      els.endPrize.textContent = result.prize;
      els.endCode.textContent = result.code;
      els.endNote.textContent = result.note;

      els.cardA.disabled = true;
      els.cardB.disabled = true;
      els.overlay.hidden = false;

      announce(
        els.endTitle.textContent + '. Auhind: ' + result.prize + '. Sooduskood: ' + result.code + '.'
      );

      if (els.continueBtn && typeof els.continueBtn.focus === 'function') {
        els.continueBtn.focus();
      }

      if (emitComplete) {
        Core.emit(host, 'complete', result, opts.onComplete);
      }
    }

    function chooseSide(side) {
      if (destroyed || revealing || game.over) {
        return;
      }
      if (side !== 'a' && side !== 'b') {
        return;
      }

      var pair = game.pairs[game.roundIndex];
      if (!pair) {
        return;
      }

      revealing = true;
      activeSide = side;
      playSound('flip');

      var res = Engine.answer(game, side);
      var formattedA = formatMetricValue(res.values.a, pair.metric);
      var formattedB = formatMetricValue(res.values.b, pair.metric);
      var winnerSide = res.values.a > res.values.b ? 'a' : 'b';

      els.valueA.textContent = formattedA;
      els.valueB.textContent = formattedB;

      els.cardA.classList.add('pk-card--revealed');
      els.cardB.classList.add('pk-card--revealed');
      els.cardA.disabled = true;
      els.cardB.disabled = true;

      var pickedCard = side === 'a' ? els.cardA : els.cardB;
      var winnerCard = winnerSide === 'a' ? els.cardA : els.cardB;
      pickedCard.classList.add('pk-card--picked');
      winnerCard.classList.add('pk-card--winner');

      if (res.correct) {
        pickedCard.classList.add('pk-card--correct');
        els.hintA.textContent = side === 'a' ? 'Õige!' : '';
        els.hintB.textContent = side === 'b' ? 'Õige!' : '';
        els.status.textContent = 'Õige vastus! +100 punkti';
        els.status.className = 'pk-status pk-status--ok';

        if (res.over) {
          playSound('win');
        } else {
          playSound('match');
        }

        updateHeaderAndProgress();
        Core.emit(
          host,
          'scorechange',
          { module: MODULE_NAME, score: game.score, delta: 100 },
          opts.onScoreChange
        );

        announce(
          'Õige! ' + pair.a.name + ' on ' + formattedA + ', ' +
          pair.b.name + ' on ' + formattedB + '. Seeria ' + game.streak + '.'
        );
      } else {
        pickedCard.classList.add('pk-card--wrong');
        els.hintA.textContent = side === 'a' ? 'Vale valik' : 'Suurem';
        els.hintB.textContent = side === 'b' ? 'Vale valik' : 'Suurem';
        els.status.textContent = 'Seekord läks mööda!';
        els.status.className = 'pk-status pk-status--err';
        playSound('miss');

        announce(
          'Vale vastus. ' + pair.a.name + ' on ' + formattedA + ', ' +
          pair.b.name + ' on ' + formattedB + '.'
        );
      }

      var delay = getRevealDelay();
      var proceed = function () {
        revealTimer = null;
        if (destroyed) {
          return;
        }
        if (res.over) {
          showEndOverlay(true);
        } else {
          revealing = false;
          renderCurrentPair();
          var targetCard = activeSide === 'b' ? els.cardB : els.cardA;
          if (targetCard && typeof targetCard.focus === 'function') {
            targetCard.focus();
          }
        }
      };

      if (delay === 0) {
        proceed();
      } else {
        revealTimer = setTimeout(proceed, delay);
      }
    }

    function getState() {
      return buildResult(Engine, game);
    }

    function reset(nextOptions) {
      if (destroyed) {
        return getState();
      }
      clearRevealTimer();
      revealing = false;

      var prevScore = game.score;
      var customSeed;
      if (typeof nextOptions === 'number' || typeof nextOptions === 'string') {
        customSeed = nextOptions;
      } else if (nextOptions && typeof nextOptions === 'object' && nextOptions.seed !== undefined) {
        customSeed = nextOptions.seed;
      } else {
        customSeed = opts.seed;
      }

      game = Engine.createGame({
        seed: customSeed,
        prizes: opts.prizes
      });

      if (prevScore !== 0) {
        Core.emit(
          host,
          'scorechange',
          { module: MODULE_NAME, score: 0, delta: -prevScore },
          opts.onScoreChange
        );
      }

      activeSide = 'a';
      renderCurrentPair();
      if (els.cardA && typeof els.cardA.focus === 'function') {
        els.cardA.focus();
      }
      return getState();
    }

    function forceWin() {
      if (destroyed) {
        return getState();
      }
      clearRevealTimer();
      revealing = false;

      var prevScore = game.score;
      var maxRounds = game.totalRounds || 10;
      game.streak = maxRounds;
      game.score = maxRounds * 100;
      game.roundIndex = maxRounds;
      game.over = true;
      game.completed = true;

      var delta = game.score - prevScore;
      playSound('win');

      if (delta !== 0) {
        Core.emit(
          host,
          'scorechange',
          { module: MODULE_NAME, score: game.score, delta: delta },
          opts.onScoreChange
        );
      }

      showEndOverlay(true);
      return getState();
    }

    function handleSoundToggle() {
      if (destroyed) {
        return;
      }
      var enabled = true;
      if (Core.Sound && typeof Core.Sound.toggle === 'function') {
        var toggled = Core.Sound.toggle();
        if (typeof toggled === 'boolean') {
          enabled = toggled;
        } else if (typeof Core.Sound.isEnabled === 'function') {
          enabled = Boolean(Core.Sound.isEnabled());
        }
      }
      els.soundBtn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
      els.soundBtn.setAttribute('aria-label', enabled ? 'Lülita heli välja' : 'Lülita heli sisse');
      els.soundIcon.innerHTML = soundSvg(enabled);
      els.soundText.textContent = enabled ? 'Heli' : 'Vaikne';
      announce(enabled ? 'Heli sisse lülitatud.' : 'Heli välja lülitatud.');
    }

    function handleClose() {
      if (destroyed) {
        return;
      }
      Core.emit(
        host,
        'close',
        { module: MODULE_NAME, result: getState() },
        opts.onClose
      );
    }

    function handleContinue() {
      if (destroyed) {
        return;
      }
      var result = getState();
      if (typeof opts.onContinue === 'function') {
        try { opts.onContinue(result); } catch (err) { if (window.console) console.error(err); }
      }
      Core.emit(host, 'continue', { module: MODULE_NAME, result: result });
    }

    function handleRetry() {
      if (destroyed) {
        return;
      }
      reset();
    }

    function onCardAClick() {
      chooseSide('a');
    }

    function onCardBClick() {
      chooseSide('b');
    }

    function onCardAFocus() {
      activeSide = 'a';
    }

    function onCardBFocus() {
      activeSide = 'b';
    }

    function onKeyDown(evt) {
      if (destroyed || evt.defaultPrevented || evt.altKey || evt.ctrlKey || evt.metaKey) {
        return;
      }

      var target = evt.target;
      if (target && target.tagName) {
        var tag = target.tagName.toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable) {
          return;
        }
      }

      // Kui lehel on mitu mängu, reageeri vaid siis, kui fookus pole teise mängu sees
      if (target && typeof target.closest === 'function') {
        var closestRoot = target.closest('.pk-root');
        if (closestRoot && closestRoot !== els.root) {
          return;
        }
      }

      var key = evt.key;

      // Kui lõpukaart on avatud, võimalda nooltega nuppude vahel liikuda
      if (!els.overlay.hidden) {
        if (key === 'ArrowLeft' || key === 'ArrowUp') {
          evt.preventDefault();
          els.continueBtn.focus();
        } else if (key === 'ArrowRight' || key === 'ArrowDown') {
          evt.preventDefault();
          els.retryBtn.focus();
        }
        return;
      }

      if (revealing || game.over) {
        return;
      }

      if (key === '1') {
        evt.preventDefault();
        els.cardA.focus();
        chooseSide('a');
      } else if (key === '2') {
        evt.preventDefault();
        els.cardB.focus();
        chooseSide('b');
      } else if (key === 'ArrowLeft' || key === 'ArrowUp') {
        evt.preventDefault();
        activeSide = 'a';
        els.cardA.focus();
      } else if (key === 'ArrowRight' || key === 'ArrowDown') {
        evt.preventDefault();
        activeSide = 'b';
        els.cardB.focus();
      } else if (key === 'Enter') {
        var activeEl = typeof document !== 'undefined' ? document.activeElement : null;
        if (activeEl === els.soundBtn || activeEl === els.closeBtn) {
          return;
        }
        evt.preventDefault();
        if (activeEl === els.cardB) {
          chooseSide('b');
        } else if (activeEl === els.cardA) {
          chooseSide('a');
        } else {
          chooseSide(activeSide);
        }
      }
    }

    els.cardA.addEventListener('click', onCardAClick);
    els.cardB.addEventListener('click', onCardBClick);
    els.cardA.addEventListener('focus', onCardAFocus);
    els.cardB.addEventListener('focus', onCardBFocus);
    els.soundBtn.addEventListener('click', handleSoundToggle);
    if (els.closeBtn) els.closeBtn.addEventListener('click', handleClose);
    els.continueBtn.addEventListener('click', handleContinue);
    els.retryBtn.addEventListener('click', handleRetry);

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('keydown', onKeyDown);
    }

    function destroy() {
      if (destroyed) {
        return;
      }
      destroyed = true;
      clearRevealTimer();

      if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
        window.removeEventListener('keydown', onKeyDown);
      }

      els.cardA.removeEventListener('click', onCardAClick);
      els.cardB.removeEventListener('click', onCardBClick);
      els.cardA.removeEventListener('focus', onCardAFocus);
      els.cardB.removeEventListener('focus', onCardBFocus);
      els.soundBtn.removeEventListener('click', handleSoundToggle);
      if (els.closeBtn) els.closeBtn.removeEventListener('click', handleClose);
      els.continueBtn.removeEventListener('click', handleContinue);
      els.retryBtn.removeEventListener('click', handleRetry);

      host.innerHTML = '';
      host.classList.remove('pk-host');
    }

    renderCurrentPair();

    return Object.freeze({
      reset: reset,
      destroy: destroy,
      forceWin: forceWin,
      getState: getState
    });
  }

  var AdModules = (root.AdModules = root.AdModules || {});
  AdModules.PickGame = Object.freeze({
    mount: mount
  });
})(typeof window !== 'undefined' ? window : this);
