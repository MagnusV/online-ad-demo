(function (root) {
  'use strict';

  var AdModules = root.AdModules = root.AdModules || {};

  var DEFAULT_CUES = {
    algus: {
      id: 'algus',
      kind: 'full',
      durationMs: 5000,
      priority: 3,
      override: 'replace',
      enter: 'fade',
      exit: 'fade',
      content: {
        kicker: 'Otseülekanne: Põhjaranna Karikas',
        title: 'Täna toetab ülekannet: Väikese Kivi Pagar',
        subtitle: 'Värske juuretisesai ja hommikukohv igal mängupäeval.',
        badge: 'Esitleja'
      }
    },
    tipphetk: {
      id: 'tipphetk',
      kind: 'lower',
      durationMs: 6000,
      priority: 2,
      override: 'replace',
      enter: 'slide-up',
      exit: 'fade',
      content: {
        badge: 'Tipphetk',
        title: 'Tipphetke esitleb Põhjavalgus',
        subtitle: 'Nutikas valgustus sinu koju ja hoovi.'
      }
    },
    paus: {
      id: 'paus',
      kind: 'side',
      durationMs: 12000,
      priority: 2,
      override: 'queue',
      enter: 'slide-left',
      exit: 'fade',
      content: {
        badge: 'Vaheaja küsimus',
        title: 'Kes lööb teisel poolajal esimese värava?',
        options: [
          { id: 'a', label: 'Kodu meeskond (Sinised)', percent: 48 },
          { id: 'b', label: 'Külalised (Valged)', percent: 34 },
          { id: 'c', label: 'Väravaid ei lisandu', percent: 18 }
        ],
        note: 'Näidis'
      }
    },
    tulemus: {
      id: 'tulemus',
      kind: 'corner',
      durationMs: 8000,
      priority: 1,
      override: 'queue',
      enter: 'fade',
      exit: 'fade',
      content: {
        badge: 'Seis 2 : 1',
        title: 'Tulemuse toob teieni Rannatuul',
        subtitle: 'Puhas energia meretuulest'
      }
    },
    'lõpp': {
      id: 'lõpp',
      kind: 'full',
      durationMs: 9000,
      priority: 4,
      override: 'replace',
      enter: 'fade',
      exit: 'fade',
      content: {
        kicker: 'Ülekande lõpp',
        title: 'Aitäh vaatamast! Sooduskupong -15%',
        subtitle: 'Kood: RANNATUUL15 (Väikese Kivi Pagar)',
        qrValue: 'KUPONG-NAIDIS-RANNATUUL15',
        qrNote: 'Näidis QR'
      }
    }
  };

  var DEFAULT_TIMELINE = [
    { at: 1000, cue: 'algus' },
    { at: 7500, cue: 'tipphetk' },
    { at: 15000, cue: 'tulemus' },
    { at: 24500, cue: 'paus' },
    { at: 38000, cue: 'lõpp' }
  ];

  // Puhas ajastus- ja järjekorraloogika (Node'is testitav)
  function nextCues(timeline, fromMs, toMs) {
    if (!Array.isArray(timeline) || toMs < fromMs) {
      return [];
    }
    var matched = [];
    for (var i = 0; i < timeline.length; i++) {
      var item = timeline[i];
      if (!item || typeof item.at !== 'number' || !item.cue) {
        continue;
      }
      var inRange = fromMs < 0
        ? (item.at >= 0 && item.at <= toMs)
        : (item.at > fromMs && item.at <= toMs);
      if (inRange) {
        matched.push({ at: item.at, cue: item.cue, index: i });
      }
    }
    matched.sort(function (a, b) {
      if (a.at !== b.at) {
        return a.at - b.at;
      }
      return a.index - b.index;
    });
    var result = [];
    for (var j = 0; j < matched.length; j++) {
      result.push(matched[j].cue);
    }
    return result;
  }

  function resolveCueAction(currentLayer, queue, incomingLayer) {
    if (!incomingLayer) {
      return { action: 'ignore', active: currentLayer, queue: queue.slice() };
    }
    var nextQueue = queue.slice();
    if (!currentLayer) {
      return { action: 'show', active: incomingLayer, queue: nextQueue };
    }

    var curPrio = typeof currentLayer.priority === 'number' ? currentLayer.priority : 1;
    var incPrio = typeof incomingLayer.priority === 'number' ? incomingLayer.priority : 1;
    var rule = incomingLayer.override || 'queue';

    if (rule === 'replace' && incPrio >= curPrio) {
      return { action: 'replace', active: incomingLayer, queue: nextQueue };
    }
    if (incPrio > curPrio) {
      return { action: 'replace', active: incomingLayer, queue: nextQueue };
    }

    nextQueue.push(incomingLayer);
    nextQueue.sort(function (a, b) {
      var pa = typeof a.priority === 'number' ? a.priority : 1;
      var pb = typeof b.priority === 'number' ? b.priority : 1;
      return pb - pa;
    });

    return { action: 'enqueue', active: currentLayer, queue: nextQueue };
  }

  function timelineDuration(timeline) {
    if (!Array.isArray(timeline) || !timeline.length) {
      return 0;
    }
    var maxAt = 0;
    for (var i = 0; i < timeline.length; i++) {
      if (timeline[i] && typeof timeline[i].at === 'number' && timeline[i].at > maxAt) {
        maxAt = timeline[i].at;
      }
    }
    return maxAt + 10000;
  }

  var logic = {
    nextCues: nextCues,
    resolveCueAction: resolveCueAction,
    timelineDuration: timelineDuration
  };

  function prefersReducedMotion() {
    return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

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

  // Päris QR, kui lehel on vendori qrcode.js (window.qrcode), muidu näidismuster
  function drawRealQr(canvas, text) {
    if (typeof root.qrcode !== 'function') {
      return false;
    }
    try {
      var qr = root.qrcode(0, 'M');
      qr.addData(String(text));
      qr.make();
      var n = qr.getModuleCount();
      var ctx = canvas.getContext('2d');
      var size = canvas.width;
      var cell = Math.floor(size / (n + 2));
      var offset = Math.floor((size - n * cell) / 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#0f172a';
      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) {
          if (qr.isDark(r, c)) {
            ctx.fillRect(offset + c * cell, offset + r * cell, cell, cell);
          }
        }
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  function drawSampleQr(canvas, seedText) {
    if (drawRealQr(canvas, seedText)) {
      return;
    }
    var ctx = canvas.getContext('2d');
    var size = canvas.width;
    var cells = 21;
    var cell = Math.floor(size / cells);
    var offset = Math.floor((size - cells * cell) / 2);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    function drawFinder(gx, gy) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(offset + gx * cell, offset + gy * cell, 7 * cell, 7 * cell);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(offset + (gx + 1) * cell, offset + (gy + 1) * cell, 5 * cell, 5 * cell);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(offset + (gx + 2) * cell, offset + (gy + 2) * cell, 3 * cell, 3 * cell);
    }

    drawFinder(0, 0);
    drawFinder(cells - 7, 0);
    drawFinder(0, cells - 7);

    var hash = 2166136261;
    var str = String(seedText || 'NAIDIS');
    for (var i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = (hash * 16777619) >>> 0;
    }

    ctx.fillStyle = '#0f172a';
    for (var y = 0; y < cells; y++) {
      for (var x = 0; x < cells; x++) {
        var inTopLeft = x < 8 && y < 8;
        var inTopRight = x >= cells - 8 && y < 8;
        var inBottomLeft = x < 8 && y >= cells - 8;
        if (inTopLeft || inTopRight || inBottomLeft) {
          continue;
        }
        hash = ((hash * 1664525) + 1013904223) >>> 0;
        if ((hash & 3) === 0 || (hash & 7) === 3) {
          ctx.fillRect(offset + x * cell, offset + y * cell, cell, cell);
        }
      }
    }
  }

  function buildLayerDom(layer) {
    var content = layer.content || {};
    var el = createEl('div', 'cb-layer cb-kind-' + (layer.kind || 'lower'));
    el.setAttribute('data-cue-id', layer.id);
    el.setAttribute('data-enter', layer.enter || 'fade');
    el.setAttribute('data-exit', layer.exit || 'fade');
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');

    var card = createEl('div', 'cb-card');

    if (content.kicker) {
      card.appendChild(createEl('div', 'cb-kicker', content.kicker));
    }
    if (content.badge) {
      card.appendChild(createEl('span', 'cb-badge', content.badge));
    }
    if (content.title) {
      card.appendChild(createEl('div', 'cb-title', content.title));
    }
    if (content.subtitle) {
      card.appendChild(createEl('div', 'cb-subtitle', content.subtitle));
    }

    if (Array.isArray(content.options) && content.options.length) {
      var pollWrap = createEl('div', 'cb-poll');
      var voted = false;
      var optionEls = [];

      for (var i = 0; i < content.options.length; i++) {
        (function (opt) {
          var btn = createEl('button', 'cb-poll-btn');
          btn.type = 'button';
          var labelSpan = createEl('span', 'cb-poll-label', opt.label);
          var pctSpan = createEl('span', 'cb-poll-pct', '');
          var bar = createEl('span', 'cb-poll-bar');
          btn.appendChild(bar);
          btn.appendChild(labelSpan);
          btn.appendChild(pctSpan);

          btn.addEventListener('click', function () {
            if (voted) {
              return;
            }
            voted = true;
            btn.classList.add('cb-selected');
            for (var j = 0; j < optionEls.length; j++) {
              var item = optionEls[j];
              item.btn.disabled = true;
              item.pctSpan.textContent = item.opt.percent + '%';
              item.bar.style.width = item.opt.percent + '%';
            }
            if (noteEl) {
              noteEl.textContent = 'Hääletus salvestatud (skoor: näidis)';
            }
          });

          pollWrap.appendChild(btn);
          optionEls.push({ btn: btn, opt: opt, pctSpan: pctSpan, bar: bar });
        })(content.options[i]);
      }

      card.appendChild(pollWrap);
      var noteEl = createEl('div', 'cb-note', content.note || 'Näidis');
      card.appendChild(noteEl);
    }

    if (content.qrValue) {
      var qrWrap = createEl('div', 'cb-qr-wrap');
      var qrCanvas = document.createElement('canvas');
      qrCanvas.className = 'cb-qr-canvas';
      qrCanvas.width = 148;
      qrCanvas.height = 148;
      drawSampleQr(qrCanvas, content.qrValue);
      qrWrap.appendChild(qrCanvas);
      qrWrap.appendChild(createEl('div', 'cb-qr-note', content.qrNote || 'Näidis QR'));
      card.appendChild(qrWrap);
    }

    el.appendChild(card);
    return el;
  }

  function mount(container, options) {
    if (!container) {
      throw new Error('AdModules.CueBanner: container on kohustuslik');
    }

    var opts = options || {};
    var cuesMap = opts.cues || DEFAULT_CUES;
    var timeline = Array.isArray(opts.timeline) ? opts.timeline : DEFAULT_TIMELINE;
    var showDemo = opts.demo !== false;
    var totalMs = timelineDuration(timeline);
    var reducedMotion = prefersReducedMotion();

    var state = {
      timeMs: 0,
      playing: opts.autoplay !== false,
      activeId: null,
      queueLength: 0,
      destroyed: false
    };

    var activeLayer = null;
    var activeEl = null;
    var activeRemainingMs = 0;
    var queue = [];
    var lastTickPerf = 0;
    var rafId = null;

    container.classList.add('cb-host');

    var overlayRoot = createEl('div', 'cb-root');
    if (reducedMotion) {
      overlayRoot.classList.add('cb-reduced-motion');
    }
    // Taust on vaikimisi väljas, et video ülekande all ei tumeneks (opts.background === true lisab tumeda tausta)
    if (opts.background === true) {
      overlayRoot.classList.add('cb-with-bg');
    }

    var stageEl = createEl('div', 'cb-stage');
    overlayRoot.appendChild(stageEl);

    var demoBar = null;
    var playBtn = null;
    var timeLabel = null;
    if (showDemo) {
      demoBar = createEl('div', 'cb-demo');
      demoBar.setAttribute('role', 'toolbar');
      demoBar.setAttribute('aria-label', 'Märguannete demopaneel');

      playBtn = createEl('button', 'cb-demo-btn cb-demo-play', state.playing ? 'Paus' : 'Mängi');
      playBtn.type = 'button';
      playBtn.addEventListener('click', function () {
        state.playing = !state.playing;
        playBtn.textContent = state.playing ? 'Paus' : 'Mängi';
        lastTickPerf = root.performance ? root.performance.now() : Date.now();
      });
      demoBar.appendChild(playBtn);

      var cueKeys = Object.keys(cuesMap);
      for (var i = 0; i < cueKeys.length; i++) {
        (function (cueId) {
          var b = createEl('button', 'cb-demo-btn', cueId);
          b.type = 'button';
          b.addEventListener('click', function () {
            triggerCue(cueId);
          });
          demoBar.appendChild(b);
        })(cueKeys[i]);
      }

      timeLabel = createEl('span', 'cb-demo-time', '00:00');
      demoBar.appendChild(timeLabel);
      overlayRoot.appendChild(demoBar);
    }

    container.appendChild(overlayRoot);

    function formatTime(ms) {
      var totalSec = Math.max(0, Math.floor(ms / 1000));
      var mins = Math.floor(totalSec / 60);
      var secs = totalSec % 60;
      return (mins < 10 ? '0' : '') + mins + ':' + (secs < 10 ? '0' : '') + secs;
    }

    function applySizeClasses() {
      if (state.destroyed) {
        return;
      }
      var w = container.clientWidth || overlayRoot.clientWidth || 0;
      var h = container.clientHeight || overlayRoot.clientHeight || 0;
      overlayRoot.classList.remove('cb-size-sm', 'cb-size-md', 'cb-size-tv');
      if (w >= 1600 || h >= 950) {
        overlayRoot.classList.add('cb-size-tv');
      } else if (w <= 560) {
        overlayRoot.classList.add('cb-size-sm');
      } else {
        overlayRoot.classList.add('cb-size-md');
      }
    }

    function hideActiveLayer() {
      if (!activeLayer) {
        return;
      }
      var finishedId = activeLayer.id;
      var elToRemove = activeEl;
      activeLayer = null;
      activeEl = null;
      activeRemainingMs = 0;
      state.activeId = null;

      if (elToRemove) {
        elToRemove.classList.remove('cb-visible');
        elToRemove.classList.add('cb-leaving');
        setTimeout(function () {
          if (elToRemove.parentNode) {
            elToRemove.parentNode.removeChild(elToRemove);
          }
        }, reducedMotion ? 120 : 320);
      }

      if (typeof opts.onLayerHide === 'function') {
        opts.onLayerHide({ id: finishedId });
      }
    }

    function showLayer(layer) {
      if (activeLayer) {
        hideActiveLayer();
      }
      activeLayer = layer;
      activeRemainingMs = typeof layer.durationMs === 'number' ? layer.durationMs : 5000;
      state.activeId = layer.id;

      activeEl = buildLayerDom(layer);
      stageEl.appendChild(activeEl);

      // Käivitab CSS ülemineku järgmises kaadris
      requestAnimationFrame(function () {
        if (activeEl) {
          activeEl.classList.add('cb-visible');
        }
      });

      if (typeof opts.onLayerShow === 'function') {
        opts.onLayerShow({ id: layer.id, kind: layer.kind });
      }
    }

    function triggerCue(id) {
      if (state.destroyed || !cuesMap[id]) {
        return;
      }
      var incoming = cuesMap[id];
      if (typeof opts.onCue === 'function') {
        opts.onCue({ id: id });
      }

      var decision = resolveCueAction(activeLayer, queue, incoming);
      queue = decision.queue;
      state.queueLength = queue.length;

      if (decision.action === 'show' || decision.action === 'replace') {
        showLayer(decision.active);
      }
    }

    function tick(now) {
      if (state.destroyed) {
        return;
      }
      if (!lastTickPerf) {
        lastTickPerf = now;
      }
      var dt = Math.min(Math.max(0, now - lastTickPerf), 100);
      lastTickPerf = now;

      if (state.playing) {
        var prevMs = state.timeMs;
        state.timeMs += dt;
        var due = nextCues(timeline, prevMs, state.timeMs);
        for (var i = 0; i < due.length; i++) {
          triggerCue(due[i]);
        }

        if (totalMs > 0 && state.timeMs >= totalMs) {
          state.timeMs = 0;
        }
      }

      if (activeLayer) {
        activeRemainingMs -= dt;
        if (activeRemainingMs <= 0) {
          hideActiveLayer();
          if (queue.length > 0) {
            var nextLayer = queue.shift();
            state.queueLength = queue.length;
            showLayer(nextLayer);
          }
        }
      }

      if (timeLabel) {
        timeLabel.textContent = formatTime(state.timeMs);
      }

      rafId = requestAnimationFrame(tick);
    }

    function onMessage(e) {
      if (state.destroyed || !e || !e.data || typeof e.data !== 'object') {
        return;
      }
      if (Array.isArray(opts.allowedOrigins) && opts.allowedOrigins.indexOf(e.origin) === -1) {
        return;
      }
      if (e.data.type === 'cue' && typeof e.data.id === 'string') {
        triggerCue(e.data.id);
      }
    }

    root.addEventListener('message', onMessage);

    var resizeObserver = null;
    if (root.ResizeObserver) {
      resizeObserver = new root.ResizeObserver(applySizeClasses);
      resizeObserver.observe(container);
    } else {
      root.addEventListener('resize', applySizeClasses);
    }

    applySizeClasses();
    lastTickPerf = root.performance ? root.performance.now() : Date.now();
    rafId = requestAnimationFrame(tick);

    return {
      cue: function (id) {
        triggerCue(id);
      },
      setTime: function (ms) {
        if (state.destroyed || typeof ms !== 'number' || ms < 0) {
          return;
        }
        var prev = state.timeMs;
        state.timeMs = ms;
        if (ms < prev) {
          queue = [];
          state.queueLength = 0;
          hideActiveLayer();
        } else {
          var due = nextCues(timeline, prev, ms);
          for (var i = 0; i < due.length; i++) {
            triggerCue(due[i]);
          }
        }
        if (timeLabel) {
          timeLabel.textContent = formatTime(state.timeMs);
        }
      },
      reset: function () {
        if (state.destroyed) {
          return;
        }
        state.timeMs = 0;
        queue = [];
        state.queueLength = 0;
        hideActiveLayer();
        if (timeLabel) {
          timeLabel.textContent = '00:00';
        }
      },
      getState: function () {
        return {
          timeMs: Math.round(state.timeMs),
          playing: state.playing,
          activeId: state.activeId,
          queueLength: state.queueLength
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
        root.removeEventListener('message', onMessage);
        if (resizeObserver) {
          resizeObserver.disconnect();
          resizeObserver = null;
        } else {
          root.removeEventListener('resize', applySizeClasses);
        }
        if (overlayRoot.parentNode) {
          overlayRoot.parentNode.removeChild(overlayRoot);
        }
        container.classList.remove('cb-host');
      }
    };
  }

  AdModules.CueBanner = {
    mount: mount,
    logic: logic,
    defaultCues: DEFAULT_CUES,
    defaultTimeline: DEFAULT_TIMELINE
  };
})(typeof window !== 'undefined' ? window : globalThis);
