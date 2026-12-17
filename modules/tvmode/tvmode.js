(function (root) {
  'use strict';

  var AdModules = root.AdModules = root.AdModules || {};

  // Puhas ajastus- ja järjekorraloogika (Node'is testitav)
  function nextIndex(currentIndex, total, direction, loop) {
    if (!total || total <= 0) {
      return -1;
    }
    var dir = direction === -1 ? -1 : 1;
    var shouldLoop = loop !== false;
    var candidate = currentIndex + dir;

    if (candidate >= total) {
      return shouldLoop ? 0 : -1;
    }
    if (candidate < 0) {
      return shouldLoop ? total - 1 : 0;
    }
    return candidate;
  }

  function parseQuery(searchStr) {
    var result = {};
    if (!searchStr || typeof searchStr !== 'string') {
      return result;
    }
    var clean = searchStr.charAt(0) === '?' ? searchStr.slice(1) : searchStr;
    if (!clean) {
      return result;
    }
    var pairs = clean.split('&');
    for (var i = 0; i < pairs.length; i++) {
      var part = pairs[i];
      if (!part) {
        continue;
      }
      var eq = part.indexOf('=');
      var k = eq === -1 ? part : part.slice(0, eq);
      var v = eq === -1 ? '' : part.slice(eq + 1);
      try {
        k = decodeURIComponent(k.replace(/\+/g, ' '));
        v = decodeURIComponent(v.replace(/\+/g, ' '));
      } catch (e) {}
      result[k] = v;
    }
    return result;
  }

  function filterItems(items, urlParams) {
    if (!Array.isArray(items)) {
      return [];
    }
    var params = typeof urlParams === 'string' ? parseQuery(urlParams) : (urlParams || {});
    var rawIds = params.items;
    if (!rawIds || typeof rawIds !== 'string') {
      return items.slice();
    }

    var wanted = rawIds.split(',');
    var lookup = {};
    for (var i = 0; i < wanted.length; i++) {
      var trimmed = wanted[i].trim();
      if (trimmed) {
        lookup[trimmed] = true;
      }
    }

    var filtered = [];
    for (var j = 0; j < items.length; j++) {
      if (items[j] && lookup[items[j].id]) {
        filtered.push(items[j]);
      }
    }
    return filtered.length ? filtered : items.slice();
  }

  function nextDelay(item, defaultDurationMs, urlParams) {
    var params = typeof urlParams === 'string' ? parseQuery(urlParams) : (urlParams || {});
    if (params.d !== undefined && params.d !== '') {
      var sec = parseFloat(params.d);
      if (isFinite(sec) && sec > 0) {
        return Math.round(sec * 1000);
      }
    }
    if (item && typeof item.durationMs === 'number' && item.durationMs > 0) {
      return item.durationMs;
    }
    if (typeof defaultDurationMs === 'number' && defaultDurationMs > 0) {
      return defaultDurationMs;
    }
    return 15000;
  }

  function resolveLoop(defaultLoop, urlParams) {
    var params = typeof urlParams === 'string' ? parseQuery(urlParams) : (urlParams || {});
    if (params.loop === '0' || params.loop === 'false') {
      return false;
    }
    if (params.loop === '1' || params.loop === 'true') {
      return true;
    }
    return defaultLoop !== false;
  }

  var logic = {
    nextIndex: nextIndex,
    filterItems: filterItems,
    nextDelay: nextDelay,
    resolveLoop: resolveLoop,
    parseQuery: parseQuery
  };

  function createEl(tag, className, text) {
    var el = document.createElement(tag);
    if (className) {
      el.className = className;
    }
    if (typeof text === 'string') {
      el.textContent = text;
    }
    return el;
  }

  function mount(container, options) {
    if (!container) {
      throw new Error('AdModules.TvMode: container on kohustuslik');
    }

    var opts = options || {};
    var searchStr = typeof opts.urlParams === 'string'
      ? opts.urlParams
      : (root.location ? root.location.search : '');
    var urlParams = parseQuery(searchStr);

    var rawItems = Array.isArray(opts.items) ? opts.items : [];
    var items = filterItems(rawItems, urlParams);
    var stageW = (opts.stage && opts.stage.w) || 1920;
    var stageH = (opts.stage && opts.stage.h) || 1080;
    var defaultDurationMs = typeof opts.defaultDurationMs === 'number' ? opts.defaultDurationMs : 15000;
    var loadTimeoutMs = typeof opts.loadTimeoutMs === 'number' ? opts.loadTimeoutMs : 8000;
    var transitionMs = 600;
    var transitionType = opts.transition === 'slide' ? 'slide' : 'fade';
    var loopEnabled = resolveLoop(opts.loop, urlParams);
    var overlayInteraction = opts.overlayInteraction !== false;
    var interactiveIdleMs = typeof opts.interactiveIdleMs === 'number' ? opts.interactiveIdleMs : 20000;
    var refreshHours = typeof opts.refreshHours === 'number' ? opts.refreshHours : 6;
    var splashTitle = typeof opts.title === 'string' ? opts.title : '';

    var state = {
      index: -1,
      id: null,
      paused: false,
      interactiveHold: false,
      helpVisible: false,
      total: items.length,
      destroyed: false
    };

    container.innerHTML = '';

    var rootEl = createEl('div', 'tv-root tv-transition-' + transitionType);
    rootEl.tabIndex = 0;

    var stageWrap = createEl('div', 'tv-stage-wrap');
    var stageEl = createEl('div', 'tv-stage');
    stageEl.style.width = stageW + 'px';
    stageEl.style.height = stageH + 'px';

    var slotA = createEl('div', 'tv-slot tv-slot-idle');
    var slotB = createEl('div', 'tv-slot tv-slot-idle');
    var iframeA = createIframe();
    var iframeB = createIframe();
    slotA.appendChild(iframeA);
    slotB.appendChild(iframeB);

    stageEl.appendChild(slotA);
    stageEl.appendChild(slotB);

    var interactShield = createEl('div', 'tv-interact-shield');
    stageEl.appendChild(interactShield);

    stageWrap.appendChild(stageEl);
    rootEl.appendChild(stageWrap);

    var titleBadge = createEl('div', 'tv-title-badge');
    var pauseBadge = createEl('div', 'tv-pause-badge', 'Paus');
    var progressWrap = createEl('div', 'tv-progress');
    var progressFill = createEl('div', 'tv-progress-fill');
    progressWrap.appendChild(progressFill);

    var helpOverlay = createEl('div', 'tv-help');
    helpOverlay.innerHTML =
      '<div class="tv-help-card">' +
        '<h3>Telerirežiimi juhtimine</h3>' +
        '<ul>' +
          '<li><strong>Vasak / Parem nool</strong>: eelmine / järgmine näidis</li>' +
          '<li><strong>Tühik / Enter</strong>: paus või jätkamine</li>' +
          '<li><strong>Backspace</strong>: eelmine näidis</li>' +
          '<li><strong>1 kuni 9</strong>: hüppa näidisele</li>' +
          '<li><strong>F</strong>: täisekraan, <strong>Esc</strong>: välju</li>' +
          '<li><strong>H</strong>: näita või peida abi</li>' +
        '</ul>' +
      '</div>';

    var splashEl = null;
    if (splashTitle) {
      splashEl = createEl('div', 'tv-splash');
      splashEl.appendChild(createEl('div', 'tv-splash-title', splashTitle));
      rootEl.appendChild(splashEl);
    }

    rootEl.appendChild(titleBadge);
    rootEl.appendChild(pauseBadge);
    rootEl.appendChild(progressWrap);
    rootEl.appendChild(helpOverlay);
    container.appendChild(rootEl);

    var slots = [
      { wrap: slotA, iframe: iframeA, itemIndex: -1, loaded: false, loadTimer: null },
      { wrap: slotB, iframe: iframeB, itemIndex: -1, loaded: false, loadTimer: null }
    ];
    var activeSlotIdx = 0;
    var elapsedMs = 0;
    var currentDurationMs = defaultDurationMs;
    var lastFramePerf = 0;
    var rafId = null;
    var titleTimer = null;
    var cursorTimer = null;
    var interactiveTimer = null;
    var refreshTimer = null;
    var splashTimer = null;
    var wakeLockSentinel = null;
    var consecutiveFailures = 0;

    function createIframe() {
      var fr = document.createElement('iframe');
      fr.className = 'tv-iframe';
        fr.setAttribute('frameborder', '0');
      fr.setAttribute('scrolling', 'no');
      fr.width = String(stageW);
      fr.height = String(stageH);
      return fr;
    }

    function updateScale() {
      if (state.destroyed) {
        return;
      }
      var cw = container.clientWidth || rootEl.clientWidth || root.innerWidth || stageW;
      var ch = container.clientHeight || rootEl.clientHeight || root.innerHeight || stageH;
      var scale = Math.min(cw / stageW, ch / stageH);
      stageEl.style.transform = 'translate(-50%, -50%) scale(' + scale.toFixed(5) + ')';
    }

    function showTitleBriefly(text) {
      if (titleTimer) {
        clearTimeout(titleTimer);
        titleTimer = null;
      }
      if (!text) {
        titleBadge.classList.remove('tv-visible');
        return;
      }
      titleBadge.textContent = text;
      titleBadge.classList.add('tv-visible');
      titleTimer = setTimeout(function () {
        titleBadge.classList.remove('tv-visible');
      }, 3000);
    }

    function resetCursorTimer() {
      rootEl.classList.remove('tv-cursor-hidden');
      if (cursorTimer) {
        clearTimeout(cursorTimer);
      }
      cursorTimer = setTimeout(function () {
        if (!state.destroyed) {
          rootEl.classList.add('tv-cursor-hidden');
        }
      }, 2000);
    }

    function updatePauseUi() {
      var isPaused = state.paused || state.interactiveHold;
      rootEl.classList.toggle('tv-paused', isPaused);
      pauseBadge.textContent = state.interactiveHold ? 'Interaktiivne paus' : 'Paus';
    }

    function updateShield() {
      var cur = items[state.index];
      var needShield = !!(overlayInteraction && cur && cur.interactive && !state.interactiveHold);
      interactShield.style.display = needShield ? 'block' : 'none';
    }

    function triggerInteractiveHold() {
      var cur = items[state.index];
      if (!cur || !cur.interactive || state.destroyed) {
        return;
      }
      state.interactiveHold = true;
      updatePauseUi();
      updateShield();

      if (interactiveTimer) {
        clearTimeout(interactiveTimer);
      }
      interactiveTimer = setTimeout(function () {
        if (state.destroyed) {
          return;
        }
        state.interactiveHold = false;
        updatePauseUi();
        updateShield();
        lastFramePerf = root.performance ? root.performance.now() : Date.now();
      }, interactiveIdleMs);
    }

    function clearSlotTimer(slot) {
      if (slot.loadTimer) {
        clearTimeout(slot.loadTimer);
        slot.loadTimer = null;
      }
    }

    function loadIntoSlot(slot, itemIndex, onReady, onFail) {
      var item = items[itemIndex];
      if (!item || !item.url) {
        if (onFail) {
          onFail('Puudub URL');
        }
        return;
      }

      clearSlotTimer(slot);
      slot.itemIndex = itemIndex;
      slot.loaded = false;

      var settled = false;
      function finishOk() {
        if (settled || state.destroyed) {
          return;
        }
        settled = true;
        clearSlotTimer(slot);
        slot.loaded = true;
        if (onReady) {
          onReady();
        }
      }

      function finishErr(reason) {
        if (settled || state.destroyed) {
          return;
        }
        settled = true;
        clearSlotTimer(slot);
        slot.loaded = false;
        if (root.console && root.console.warn) {
          root.console.warn('AdModules.TvMode: näidis jäeti vahele (' + item.id + '): ' + reason);
        }
        if (onFail) {
          onFail(reason);
        }
      }

      slot.iframe.onload = function () {
        hookActivity(slot);
        finishOk();
      };
      slot.iframe.onerror = function () {
        finishErr('iframe laadimisviga');
      };

      slot.loadTimer = setTimeout(function () {
        finishErr('ajalimiit ' + loadTimeoutMs + ' ms ületatud');
      }, loadTimeoutMs);

      try {
        slot.iframe.src = item.url;
      } catch (err) {
        finishErr(err && err.message ? err.message : 'URL viga');
      }
    }

    // Sama päritolu leht: vaataja puudutus või klahv iframe'i sees hoiab ajastuse pausil
    function hookActivity(slot) {
      var idx = slot.itemIndex;
      try {
        var d = slot.iframe.contentWindow && slot.iframe.contentWindow.document;
        if (!d) { return; }
        var fn = function () {
          if (items[state.index] && state.index === slot.itemIndex && slots[activeSlotIdx] === slot) {
            triggerInteractiveHold();
          }
        };
        ['pointerdown', 'touchstart', 'keydown', 'wheel'].forEach(function (ev) {
          d.addEventListener(ev, fn, { passive: true });
        });
      } catch (e) {}
    }

    function preloadNext(fromIndex) {
      if (items.length <= 1) {
        return;
      }
      var nextIdx = nextIndex(fromIndex, items.length, 1, loopEnabled);
      if (nextIdx === -1 || nextIdx === fromIndex) {
        return;
      }
      var standBySlot = slots[1 - activeSlotIdx];
      if (standBySlot.itemIndex === nextIdx && standBySlot.loaded) {
        return;
      }
      loadIntoSlot(standBySlot, nextIdx, null, null);
    }

    function activateItem(targetIndex) {
      if (state.destroyed || !items.length) {
        return;
      }
      if (targetIndex < 0 || targetIndex >= items.length) {
        return;
      }

      var nextSlotIdx = 1 - activeSlotIdx;
      var incomingSlot = slots[nextSlotIdx];
      var outgoingSlot = slots[activeSlotIdx];

      function commitSwitch() {
        if (state.destroyed) {
          return;
        }
        consecutiveFailures = 0;
        activeSlotIdx = nextSlotIdx;
        state.index = targetIndex;
        state.id = items[targetIndex].id;
        state.interactiveHold = false;
        if (interactiveTimer) {
          clearTimeout(interactiveTimer);
          interactiveTimer = null;
        }

        elapsedMs = 0;
        currentDurationMs = nextDelay(items[targetIndex], defaultDurationMs, urlParams);
        progressFill.style.width = '0%';

        outgoingSlot.wrap.classList.remove('tv-slot-active');
        outgoingSlot.wrap.classList.add('tv-slot-leaving');
        incomingSlot.wrap.classList.remove('tv-slot-idle', 'tv-slot-leaving');
        incomingSlot.wrap.classList.add('tv-slot-active');

        setTimeout(function () {
          if (!state.destroyed) {
            outgoingSlot.wrap.classList.remove('tv-slot-leaving');
            outgoingSlot.wrap.classList.add('tv-slot-idle');
            preloadNext(targetIndex);
          }
        }, transitionMs + 40);

        showTitleBriefly(items[targetIndex].title || items[targetIndex].id);
        updatePauseUi();
        updateShield();

        if (typeof opts.onItemChange === 'function') {
          try {
            opts.onItemChange({ index: targetIndex, id: items[targetIndex].id });
          } catch (e) {}
        }
      }

      function handleFailure() {
        if (state.destroyed) {
          return;
        }
        consecutiveFailures += 1;
        if (consecutiveFailures >= items.length) {
          return;
        }
        var fallbackIdx = nextIndex(targetIndex, items.length, 1, loopEnabled);
        if (fallbackIdx !== -1 && fallbackIdx !== targetIndex) {
          activateItem(fallbackIdx);
        }
      }

      if (incomingSlot.itemIndex === targetIndex && incomingSlot.loaded) {
        commitSwitch();
      } else {
        loadIntoSlot(incomingSlot, targetIndex, commitSwitch, handleFailure);
      }
    }

    function stepNext() {
      var idx = nextIndex(state.index, items.length, 1, loopEnabled);
      if (idx === -1) {
        state.paused = true;
        updatePauseUi();
        return;
      }
      activateItem(idx);
    }

    function stepPrev() {
      var idx = nextIndex(state.index, items.length, -1, loopEnabled);
      if (idx !== -1) {
        activateItem(idx);
      }
    }

    function tick(now) {
      if (state.destroyed) {
        return;
      }
      if (!lastFramePerf) {
        lastFramePerf = now;
      }
      var dt = Math.min(Math.max(0, now - lastFramePerf), 100);
      lastFramePerf = now;

      if (!state.paused && !state.interactiveHold && state.index >= 0) {
        elapsedMs += dt;
        var pct = currentDurationMs > 0 ? Math.min(100, (elapsedMs / currentDurationMs) * 100) : 100;
        progressFill.style.width = pct.toFixed(2) + '%';
        if (elapsedMs >= currentDurationMs) {
          stepNext();
        }
      }

      rafId = requestAnimationFrame(tick);
    }

    function toggleFullscreen() {
      try {
        if (!document.fullscreenElement) {
          if (rootEl.requestFullscreen) {
            rootEl.requestFullscreen();
          }
        } else if (document.exitFullscreen) {
          document.exitFullscreen();
        }
      } catch (e) {}
    }

    function requestWakeLock() {
      if (!navigator.wakeLock || typeof navigator.wakeLock.request !== 'function') {
        return;
      }
      try {
        navigator.wakeLock.request('screen').then(function (sentinel) {
          wakeLockSentinel = sentinel;
        }).catch(function () {});
      } catch (e) {}
    }

    function releaseWakeLock() {
      if (wakeLockSentinel && typeof wakeLockSentinel.release === 'function') {
        try {
          wakeLockSentinel.release();
        } catch (e) {}
        wakeLockSentinel = null;
      }
    }

    function onKeyDown(e) {
      if (state.destroyed) {
        return;
      }
      var key = e.key || '';
      if (key === 'ArrowRight') {
        e.preventDefault();
        stepNext();
      } else if (key === 'ArrowLeft' || key === 'Backspace') {
        e.preventDefault();
        stepPrev();
      } else if (key === ' ' || key === 'Enter') {
        e.preventDefault();
        state.paused = !state.paused;
        updatePauseUi();
      } else if (key === 'f' || key === 'F') {
        e.preventDefault();
        toggleFullscreen();
      } else if (key === 'Escape') {
        if (state.helpVisible) {
          state.helpVisible = false;
          helpOverlay.classList.remove('tv-visible');
        } else if (document.fullscreenElement && document.exitFullscreen) {
          try {
            document.exitFullscreen();
          } catch (err) {}
        }
      } else if (key === 'h' || key === 'H') {
        e.preventDefault();
        state.helpVisible = !state.helpVisible;
        helpOverlay.classList.toggle('tv-visible', state.helpVisible);
      } else if (key >= '1' && key <= '9') {
        var numIdx = parseInt(key, 10) - 1;
        if (numIdx < items.length) {
          e.preventDefault();
          activateItem(numIdx);
        }
      }
    }

    function onMessage(e) {
      if (state.destroyed || !e || !e.data || typeof e.data !== 'object') {
        return;
      }
      if (e.data.type === 'tv-activity') {
        triggerInteractiveHold();
      }
    }

    function onShieldInteract() {
      triggerInteractiveHold();
    }

    function onVisibilityChange() {
      if (!document.hidden && !state.destroyed) {
        requestWakeLock();
      }
    }

    root.addEventListener('keydown', onKeyDown);
    root.addEventListener('message', onMessage);
    rootEl.addEventListener('mousemove', resetCursorTimer);
    interactShield.addEventListener('pointerdown', onShieldInteract);
    interactShield.addEventListener('touchstart', onShieldInteract, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    var resizeObserver = null;
    if (root.ResizeObserver) {
      resizeObserver = new root.ResizeObserver(updateScale);
      resizeObserver.observe(container);
    } else {
      root.addEventListener('resize', updateScale);
    }

    if (refreshHours > 0) {
      refreshTimer = setTimeout(function () {
        if (!state.destroyed && root.location && typeof root.location.reload === 'function') {
          root.location.reload();
        }
      }, refreshHours * 3600 * 1000);
    }

    updateScale();
    resetCursorTimer();
    requestWakeLock();

    function startPlayback() {
      if (state.destroyed) {
        return;
      }
      if (items.length > 0) {
        activateItem(0);
      }
      lastFramePerf = root.performance ? root.performance.now() : Date.now();
      rafId = requestAnimationFrame(tick);
    }

    if (splashEl) {
      splashTimer = setTimeout(function () {
        if (splashEl) {
          splashEl.classList.add('tv-splash-hide');
        }
        startPlayback();
      }, 2000);
    } else {
      startPlayback();
    }

    return {
      next: function () {
        stepNext();
      },
      prev: function () {
        stepPrev();
      },
      pause: function () {
        state.paused = true;
        updatePauseUi();
      },
      resume: function () {
        state.paused = false;
        state.interactiveHold = false;
        updatePauseUi();
        updateShield();
      },
      goTo: function (index) {
        if (typeof index === 'number' && index >= 0 && index < items.length) {
          activateItem(index);
        }
      },
      reset: function () {
        if (state.destroyed) {
          return;
        }
        state.paused = false;
        state.interactiveHold = false;
        updatePauseUi();
        if (items.length > 0) {
          activateItem(0);
        }
      },
      getState: function () {
        return {
          index: state.index,
          id: state.id,
          paused: state.paused,
          interactiveHold: state.interactiveHold,
          total: state.total
        };
      },
      destroy: function () {
        if (state.destroyed) {
          return;
        }
        state.destroyed = true;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        if (titleTimer) { clearTimeout(titleTimer); }
        if (cursorTimer) { clearTimeout(cursorTimer); }
        if (interactiveTimer) { clearTimeout(interactiveTimer); }
        if (refreshTimer) { clearTimeout(refreshTimer); }
        if (splashTimer) { clearTimeout(splashTimer); }
        clearSlotTimer(slots[0]);
        clearSlotTimer(slots[1]);
        releaseWakeLock();

        root.removeEventListener('keydown', onKeyDown);
        root.removeEventListener('message', onMessage);
        rootEl.removeEventListener('mousemove', resetCursorTimer);
        interactShield.removeEventListener('pointerdown', onShieldInteract);
        interactShield.removeEventListener('touchstart', onShieldInteract);
        document.removeEventListener('visibilitychange', onVisibilityChange);

        if (resizeObserver) {
          resizeObserver.disconnect();
          resizeObserver = null;
        } else {
          root.removeEventListener('resize', updateScale);
        }

        container.innerHTML = '';
      }
    };
  }

  AdModules.TvMode = {
    mount: mount,
    logic: logic
  };
})(typeof window !== 'undefined' ? window : globalThis);
