/* kuul-game.js
 * Kolme kuuli tihvtilaua (Plinko) DOM + Canvas kasutajaliidese moodul.
 * Kasutab AdModules.KuulEngine puhast füüsikamootorit.
 */
(function (globalScope) {
  'use strict';

  var root = typeof window !== 'undefined' ? window : globalScope;
  var AdModules = root.AdModules || (globalScope && globalScope.AdModules) || {};
  root.AdModules = AdModules;
  if (globalScope && !globalScope.AdModules) {
    globalScope.AdModules = AdModules;
  }

  var MODULE_ID = 'kuul-game';
  var PEG_FLASH_MS = 240;
  var SLOT_FLASH_MS = 520;
  var POPUP_MS = 680;
  var roundCounter = 0;

  function clamp(val, min, max) {
    if (val < min) return min;
    if (val > max) return max;
    return val;
  }

  function nowTime() {
    if (root && root.performance && typeof root.performance.now === 'function') {
      return root.performance.now();
    }
    return Date.now();
  }

  function clearChildren(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function createEl(doc, tag, className, attrs) {
    var node = doc.createElement(tag);
    if (className) {
      node.className = className;
    }
    if (attrs) {
      var keys = Object.keys(attrs);
      for (var i = 0; i < keys.length; i += 1) {
        var key = keys[i];
        var val = attrs[key];
        if (val !== undefined && val !== null) {
          if (key === 'text') {
            node.textContent = String(val);
          } else if (key === 'hidden') {
            node.hidden = Boolean(val);
          } else {
            node.setAttribute(key, String(val));
          }
        }
      }
    }
    return node;
  }

  function emitEvent(target, name, detail) {
    if (!target || typeof target.dispatchEvent !== 'function') {
      return;
    }
    var evt = null;
    if (root && typeof root.CustomEvent === 'function') {
      try {
        evt = new root.CustomEvent(name, { bubbles: true, detail: detail });
      } catch (err) {
        evt = null;
      }
    }
    if (!evt && target.ownerDocument && typeof target.ownerDocument.createEvent === 'function') {
      try {
        evt = target.ownerDocument.createEvent('CustomEvent');
        evt.initCustomEvent(name, true, false, detail);
      } catch (err2) {
        evt = null;
      }
    }
    if (!evt) {
      evt = { type: name, bubbles: true, detail: detail };
    }
    target.dispatchEvent(evt);
  }

  function prefersReducedMotion() {
    if (root && typeof root.matchMedia === 'function') {
      try {
        var mq = root.matchMedia('(prefers-reduced-motion: reduce)');
        return Boolean(mq && mq.matches);
      } catch (err) {
        return false;
      }
    }
    return false;
  }

  function resolveContainer(target, doc) {
    if (typeof target === 'string') {
      if (!doc || typeof doc.querySelector !== 'function') {
        throw new Error('Dokument puudub konteineri otsimiseks.');
      }
      var found = doc.querySelector(target);
      if (!found) {
        throw new Error('Konteinerit ei leitud: ' + target);
      }
      return found;
    }
    if (target && typeof target === 'object' && typeof target.appendChild === 'function') {
      return target;
    }
    throw new TypeError('Vigane konteiner KuulGame käivitamiseks.');
  }

  function parseDatasetOptions(container) {
    var out = {};
    if (!container || typeof container.getAttribute !== 'function') {
      return out;
    }
    var seedAttr = container.getAttribute('data-seed');
    if (seedAttr !== null && seedAttr !== '') {
      var asNum = Number(seedAttr);
      out.seed = Number.isFinite(asNum) && String(asNum) === seedAttr.trim() ? asNum : seedAttr;
    }
    var titleAttr = container.getAttribute('data-title');
    if (titleAttr) out.title = titleAttr;
    var subtitleAttr = container.getAttribute('data-subtitle');
    if (subtitleAttr) out.subtitle = subtitleAttr;
    var ctaUrlAttr = container.getAttribute('data-cta-url');
    if (ctaUrlAttr) out.ctaUrl = ctaUrlAttr;
    var ctaTextAttr = container.getAttribute('data-cta-text');
    if (ctaTextAttr) out.ctaText = ctaTextAttr;
    var prizesAttr = container.getAttribute('data-prizes');
    if (prizesAttr) {
      try {
        var parsed = JSON.parse(prizesAttr);
        if (Array.isArray(parsed)) {
          out.prizes = parsed;
        }
      } catch (err) {
        /* Vigane JSON jäetakse vahele ja kasutatakse vaikeauhindu */
      }
    }
    return out;
  }

  function slotPalette(points) {
    if (points >= 9) {
      return {
        bg: 'rgba(245, 158, 11, 0.24)',
        border: '#f59e0b',
        text: '#fde68a',
        glow: 'rgba(245, 158, 11, 0.55)'
      };
    }
    if (points >= 6) {
      return {
        bg: 'rgba(45, 212, 191, 0.20)',
        border: '#2dd4bf',
        text: '#99f6e4',
        glow: 'rgba(45, 212, 191, 0.50)'
      };
    }
    if (points >= 3) {
      return {
        bg: 'rgba(251, 146, 60, 0.18)',
        border: '#fb923c',
        text: '#fed7aa',
        glow: 'rgba(251, 146, 60, 0.45)'
      };
    }
    return {
      bg: 'rgba(71, 85, 105, 0.22)',
      border: 'rgba(148, 163, 184, 0.35)',
      text: '#94a3b8',
      glow: 'rgba(148, 163, 184, 0.28)'
    };
  }

  function shortPrizeLabel(prizeText) {
    var str = String(prizeText || '');
    var match = str.match(/[−-]\s*\d+\s*%/);
    if (match) {
      return match[0].replace(/\s+/g, '');
    }
    return str.length > 12 ? str.slice(0, 11) + '…' : str;
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    var radius = Math.min(r, w * 0.5, h * 0.5);
    if (radius < 0) radius = 0;
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function mount(target, userOptions) {
    var baseDoc = (target && target.ownerDocument) || (root && root.document);
    var container = resolveContainer(target, baseDoc);
    var doc = container.ownerDocument || baseDoc;

    if (container.__kuulGameInstance && typeof container.__kuulGameInstance.destroy === 'function') {
      container.__kuulGameInstance.destroy();
    }

    var dataOpts = parseDatasetOptions(container);
    var opts = Object.assign({}, dataOpts, userOptions || {});

    var engine = opts.engine || (root.AdModules && root.AdModules.KuulEngine) || AdModules.KuulEngine;
    if (!engine || typeof engine.createGame !== 'function') {
      throw new Error('KuulEngine puudub. Laadi kuul-engine.js enne kuul-game.js käivitamist.');
    }

    var reducedMotion = opts.reducedMotion !== undefined ? Boolean(opts.reducedMotion) : prefersReducedMotion();
    var hasRaf = Boolean(root && typeof root.requestAnimationFrame === 'function');
    var instantMode = Boolean(opts.instant) || !hasRaf;
    var speedMultiplier = Number.isFinite(Number(opts.speed))
      ? clamp(Number(opts.speed), 0.25, 8)
      : (reducedMotion ? 1.85 : 1);
    var allowReplay = opts.allowReplay !== undefined ? Boolean(opts.allowReplay) : true;

    var game = engine.createGame({
      seed: opts.seed,
      prizes: opts.prizes,
      ballRadius: opts.ballRadius,
      pegRadius: opts.pegRadius,
      restitution: opts.restitution !== undefined ? opts.restitution : opts.bounce
    });

    var initialAimRaw = opts.initialAim !== undefined ? Number(opts.initialAim) : Number(opts.aimX);
    var aimX = Number.isFinite(initialAimRaw)
      ? clamp(initialAimRaw, game.board.minDropX, game.board.maxDropX)
      : 0.5;

    var displayedScore = 0;
    var activeAnimations = [];
    var settledBalls = [];
    var pegFlashes = {};
    var slotFlashes = {};
    var popups = [];
    var rafId = null;
    var copyTimerId = null;
    var completionFired = false;
    var destroyed = false;
    var isPointerAiming = false;

    var viewport = {
      cssWidth: 360,
      cssHeight: Math.round(360 * (game.board.height / game.board.width)),
      dpr: 1,
      scale: 360,
      offsetX: 0,
      offsetY: 0
    };

    /* DOM-puu ehitamine */
    clearChildren(container);

    var rootEl = createEl(doc, 'div', 'kuul-game' + (opts.fill ? ' kuul-game--fill' : ''), {
      'data-module': MODULE_ID
    });

    var headerEl = createEl(doc, 'div', 'kuul-game__header');
    var titleEl = createEl(doc, 'h2', 'kuul-game__title', {
      text: opts.title || 'Kolme kuuli mäng'
    });
    var subtitleEl = createEl(doc, 'p', 'kuul-game__subtitle', {
      text: opts.subtitle || 'Vali kukutamise koht ja sihi äärelahtreid — parim kuul määrab võidu!'
    });
    headerEl.appendChild(titleEl);
    headerEl.appendChild(subtitleEl);

    var hudEl = createEl(doc, 'div', 'kuul-game__hud');

    var ballsStatEl = createEl(doc, 'div', 'kuul-game__stat');
    var ballsLabelEl = createEl(doc, 'span', 'kuul-game__stat-label', { text: 'Kuulid' });
    var ballsRowEl = createEl(doc, 'div', 'kuul-game__balls-row');
    var orbsWrapEl = createEl(doc, 'div', 'kuul-game__orbs', { 'aria-hidden': 'true' });
    var orbEls = [];
    for (var b = 0; b < game.ballsTotal; b += 1) {
      var orb = createEl(doc, 'span', 'kuul-game__orb');
      orbEls.push(orb);
      orbsWrapEl.appendChild(orb);
    }
    var ballsValueEl = createEl(doc, 'span', 'kuul-game__balls-value', {
      'data-role': 'balls-remaining',
      text: game.ballsRemaining + ' / ' + game.ballsTotal
    });
    ballsRowEl.appendChild(orbsWrapEl);
    ballsRowEl.appendChild(ballsValueEl);
    ballsStatEl.appendChild(ballsLabelEl);
    ballsStatEl.appendChild(ballsRowEl);

    var scoreStatEl = createEl(doc, 'div', 'kuul-game__stat');
    var scoreLabelEl = createEl(doc, 'span', 'kuul-game__stat-label', { text: 'Parim tulemus' });
    var scoreRowEl = createEl(doc, 'div', 'kuul-game__score-row');
    var scoreValueEl = createEl(doc, 'span', 'kuul-game__score-value', {
      'data-role': 'score',
      text: '0 p'
    });
    var tierBadgeEl = createEl(doc, 'span', 'kuul-game__tier-badge', {
      'data-role': 'tier',
      text: engine.resolvePrize(game.prizes, 0).label
    });
    scoreRowEl.appendChild(scoreValueEl);
    scoreRowEl.appendChild(tierBadgeEl);
    scoreStatEl.appendChild(scoreLabelEl);
    scoreStatEl.appendChild(scoreRowEl);

    hudEl.appendChild(ballsStatEl);
    hudEl.appendChild(scoreStatEl);

    var boardWrapEl = createEl(doc, 'div', 'kuul-game__board-wrap');
    var canvasEl = createEl(doc, 'canvas', 'kuul-game__canvas', {
      tabindex: '0',
      role: 'application',
      'aria-label': 'Tihvtilaud. Kasuta nooleklahve sihtimiseks ja tühikut kuuli kukutamiseks.'
    });
    var ctx = canvasEl.getContext ? canvasEl.getContext('2d') : null;
    boardWrapEl.appendChild(canvasEl);

    /* Tulemuse ülekattekaart */
    var resultOverlayEl = createEl(doc, 'div', 'kuul-game__result', {
      'data-role': 'result',
      role: 'region',
      'aria-label': 'Mängu tulemus',
      hidden: true
    });
    var resultCardEl = createEl(doc, 'div', 'kuul-game__result-card');
    var resultBadgeEl = createEl(doc, 'span', 'kuul-game__result-badge', { 'data-role': 'result-label' });
    var resultPrizeEl = createEl(doc, 'h3', 'kuul-game__result-prize', { 'data-role': 'result-prize' });
    var resultScoreEl = createEl(doc, 'p', 'kuul-game__result-score', { 'data-role': 'result-score' });
    var resultDropsEl = createEl(doc, 'div', 'kuul-game__result-drops', { 'data-role': 'result-drops' });
    var resultNoteEl = createEl(doc, 'p', 'kuul-game__result-note', { 'data-role': 'result-note' });

    var codeBoxEl = createEl(doc, 'div', 'kuul-game__code-box');
    var codeValueEl = createEl(doc, 'span', 'kuul-game__code', { 'data-role': 'reward-code' });
    var copyBtnEl = createEl(doc, 'button', 'kuul-game__copy-btn', {
      type: 'button',
      'data-role': 'copy-code',
      text: 'Kopeeri kood'
    });
    codeBoxEl.appendChild(codeValueEl);
    codeBoxEl.appendChild(copyBtnEl);

    var actionsEl = createEl(doc, 'div', 'kuul-game__result-actions');
    var ctaBtnEl = createEl(doc, 'a', 'kuul-game__cta-btn', {
      'data-role': 'cta',
      href: opts.ctaUrl || '#',
      target: '_blank',
      rel: 'noopener noreferrer',
      text: opts.ctaText || 'Kasuta sooduskoodi',
      hidden: !opts.ctaUrl
    });
    var continueBtnEl = createEl(doc, 'button', 'kuul-game__cta-btn kuul-game__continue-btn', {
      type: 'button',
      'data-role': 'continue',
      text: opts.continueText || 'Saada kood endale',
      hidden: typeof opts.onContinue !== 'function'
    });
    var replayBtnEl = createEl(doc, 'button', 'kuul-game__replay-btn', {
      type: 'button',
      'data-role': 'replay',
      text: 'Mängi uuesti',
      hidden: !allowReplay
    });
    actionsEl.appendChild(continueBtnEl);
    actionsEl.appendChild(ctaBtnEl);
    actionsEl.appendChild(replayBtnEl);

    resultCardEl.appendChild(resultBadgeEl);
    resultCardEl.appendChild(resultPrizeEl);
    resultCardEl.appendChild(resultScoreEl);
    resultCardEl.appendChild(resultDropsEl);
    resultCardEl.appendChild(resultNoteEl);
    resultCardEl.appendChild(codeBoxEl);
    resultCardEl.appendChild(actionsEl);
    resultOverlayEl.appendChild(resultCardEl);
    boardWrapEl.appendChild(resultOverlayEl);

    /* Juhtpaneel */
    var controlsEl = createEl(doc, 'div', 'kuul-game__controls');
    var aimRowEl = createEl(doc, 'div', 'kuul-game__aim-row');
    var aimId = 'kg-aim-' + Math.floor(Math.random() * 1e6);
    var aimLabelEl = createEl(doc, 'label', 'kuul-game__aim-label', {
      for: aimId,
      text: 'Sihtimine'
    });
    var aimInputEl = createEl(doc, 'input', 'kuul-game__aim-input', {
      id: aimId,
      type: 'range',
      'data-role': 'aim-slider',
      min: String(game.board.minDropX),
      max: String(game.board.maxDropX),
      step: '0.005',
      value: String(aimX),
      'aria-label': 'Kuuli kukutamise asukoht'
    });
    aimRowEl.appendChild(aimLabelEl);
    aimRowEl.appendChild(aimInputEl);

    var dropBtnEl = createEl(doc, 'button', 'kuul-game__drop-btn', {
      type: 'button',
      'data-role': 'drop-button',
      text: 'Kukuta kuul (3 alles)'
    });
    controlsEl.appendChild(aimRowEl);
    controlsEl.appendChild(dropBtnEl);

    /* Auhinnatasemete riba */
    var prizesBarEl = createEl(doc, 'div', 'kuul-game__prizes', {
      'aria-label': 'Auhinnatasemed'
    });
    var prizeItemEls = [];

    function rebuildPrizeBar() {
      clearChildren(prizesBarEl);
      prizeItemEls = [];
      for (var i = 0; i < game.prizes.length; i += 1) {
        var tier = game.prizes[i];
        var itemEl = createEl(doc, 'div', 'kuul-game__prize-item');
        var minEl = createEl(doc, 'span', 'kuul-game__prize-min', {
          text: tier.min + '+ p'
        });
        var txtEl = createEl(doc, 'span', 'kuul-game__prize-text', {
          text: shortPrizeLabel(tier.prize)
        });
        itemEl.appendChild(minEl);
        itemEl.appendChild(txtEl);
        prizesBarEl.appendChild(itemEl);
        prizeItemEls.push({ el: itemEl, tier: tier });
      }
    }

    var liveRegionEl = createEl(doc, 'div', 'kuul-game__sr-only', {
      'aria-live': 'polite',
      'aria-atomic': 'true'
    });

    rootEl.appendChild(headerEl);
    rootEl.appendChild(hudEl);
    rootEl.appendChild(boardWrapEl);
    rootEl.appendChild(controlsEl);
    rootEl.appendChild(prizesBarEl);
    rootEl.appendChild(liveRegionEl);
    container.appendChild(rootEl);

    rebuildPrizeBar();

    function announce(message) {
      liveRegionEl.textContent = message;
    }

    function toPxX(normX) {
      return viewport.offsetX + normX * viewport.scale;
    }

    function toPxY(normY) {
      return viewport.offsetY + normY * viewport.scale;
    }

    function toPxR(normR) {
      return normR * viewport.scale;
    }

    function clientToBoardX(clientX) {
      var rect = canvasEl.getBoundingClientRect ? canvasEl.getBoundingClientRect() : null;
      if (!rect || !(rect.width > 0)) {
        return aimX;
      }
      var localX = clientX - rect.left;
      var normX = (localX - viewport.offsetX) / viewport.scale;
      return clamp(normX, game.board.minDropX, game.board.maxDropX);
    }

    function updateCanvasSize() {
      var rect = boardWrapEl.getBoundingClientRect ? boardWrapEl.getBoundingClientRect() : null;
      var aspect = game.board.height / game.board.width;
      var w = rect && rect.width > 0 ? rect.width : (boardWrapEl.clientWidth || 360);
      var h = rect && rect.height > 0 ? rect.height : Math.round(w * aspect);
      var dpr = root && Number.isFinite(Number(root.devicePixelRatio))
        ? clamp(Number(root.devicePixelRatio), 1, 3)
        : 1;

      viewport.cssWidth = w;
      viewport.cssHeight = h;
      viewport.dpr = dpr;
      viewport.scale = Math.min(w / game.board.width, h / game.board.height);
      viewport.offsetX = (w - game.board.width * viewport.scale) * 0.5;
      viewport.offsetY = (h - game.board.height * viewport.scale) * 0.5;

      canvasEl.width = Math.max(1, Math.round(w * dpr));
      canvasEl.height = Math.max(1, Math.round(h * dpr));
    }

    function updateHud() {
      var used = game.ballsDropped;
      for (var i = 0; i < orbEls.length; i += 1) {
        var isUsed = i >= game.ballsTotal - used;
        if (isUsed) {
          orbEls[i].classList.add('is-used');
        } else {
          orbEls[i].classList.remove('is-used');
        }
      }
      ballsValueEl.textContent = game.ballsRemaining + ' / ' + game.ballsTotal;
      scoreValueEl.textContent = displayedScore + ' p';

      var activePrize = engine.resolvePrize(game.prizes, displayedScore);
      tierBadgeEl.textContent = activePrize.label;

      for (var p = 0; p < prizeItemEls.length; p += 1) {
        var entry = prizeItemEls[p];
        if (displayedScore >= entry.tier.min) {
          entry.el.classList.add('is-reached');
        } else {
          entry.el.classList.remove('is-reached');
        }
        if (entry.tier === activePrize) {
          entry.el.classList.add('is-current');
        } else {
          entry.el.classList.remove('is-current');
        }
      }

      var canDrop = !game.completed && game.ballsRemaining > 0;
      dropBtnEl.disabled = !canDrop;
      aimInputEl.disabled = !canDrop;

      if (canDrop) {
        canvasEl.classList.remove('is-disabled');
        if (game.ballsRemaining === 1) {
          dropBtnEl.textContent = 'Kukuta viimane kuul';
        } else {
          dropBtnEl.textContent = 'Kukuta kuul (' + game.ballsRemaining + ' alles)';
        }
      } else {
        canvasEl.classList.add('is-disabled');
        if (activeAnimations.length > 0) {
          dropBtnEl.textContent = 'Kuul veereb…';
        } else {
          dropBtnEl.textContent = 'Mäng lõppenud';
        }
      }
    }

    function drawBallSphere(normX, normY, normR, alpha, muted) {
      if (!ctx) return;
      var cx = toPxX(normX);
      var cy = toPxY(normY);
      var r = Math.max(2, toPxR(normR));

      ctx.save();
      ctx.globalAlpha = alpha;

      /* Pehme vari */
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.22, r * 0.98, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
      ctx.fill();

      /* Kuuli keha */
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      if (ctx.createRadialGradient) {
        var grad = ctx.createRadialGradient(
          cx - r * 0.32,
          cy - r * 0.35,
          r * 0.12,
          cx,
          cy,
          r
        );
        if (muted) {
          grad.addColorStop(0, '#e0f2fe');
          grad.addColorStop(0.5, '#38bdf8');
          grad.addColorStop(1, '#0369a1');
        } else {
          grad.addColorStop(0, '#fffbeb');
          grad.addColorStop(0.45, '#fbbf24');
          grad.addColorStop(1, '#b45309');
        }
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = muted ? '#38bdf8' : '#fbbf24';
      }
      ctx.fill();

      /* Läiketäpp */
      ctx.beginPath();
      ctx.arc(cx - r * 0.3, cy - r * 0.3, r * 0.24, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.fill();

      ctx.restore();
    }

    function renderFrame(ts) {
      if (!ctx || destroyed) return;
      var now = ts !== undefined ? ts : nowTime();
      var board = game.board;
      var w = viewport.cssWidth;
      var h = viewport.cssHeight;

      ctx.save();
      if (ctx.setTransform) {
        ctx.setTransform(viewport.dpr, 0, 0, viewport.dpr, 0, 0);
      }
      ctx.clearRect(0, 0, w, h);

      /* Ülemise kukutustsooni pehme kuma */
      if (ctx.createLinearGradient) {
        var topGlow = ctx.createLinearGradient(0, 0, 0, toPxY(board.firstRowY));
        topGlow.addColorStop(0, 'rgba(56, 189, 248, 0.10)');
        topGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = topGlow;
        ctx.fillRect(0, 0, w, toPxY(board.firstRowY));
      }

      /* Kukutamise juhtrööbas ja sihik */
      var railY = toPxY(board.dropY);
      var railX0 = toPxX(board.minDropX);
      var railX1 = toPxX(board.maxDropX);

      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1.5;
      if (ctx.setLineDash) ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(railX0, railY);
      ctx.lineTo(railX1, railY);
      ctx.stroke();
      if (ctx.setLineDash) ctx.setLineDash([]);

      /* Rööpa otste piirajad */
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.beginPath();
      ctx.moveTo(railX0, railY - 5);
      ctx.lineTo(railX0, railY + 5);
      ctx.moveTo(railX1, railY - 5);
      ctx.lineTo(railX1, railY + 5);
      ctx.stroke();
      ctx.restore();

      if (!game.completed && game.ballsRemaining > 0) {
        var aimPxX = toPxX(aimX);
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
        ctx.lineWidth = 1.25;
        if (ctx.setLineDash) ctx.setLineDash([3, 4]);
        ctx.beginPath();
        ctx.moveTo(aimPxX, toPxY(board.dropY + game.config.ballRadius + 0.006));
        ctx.lineTo(aimPxX, toPxY(board.firstRowY - 0.022));
        ctx.stroke();
        if (ctx.setLineDash) ctx.setLineDash([]);
        ctx.restore();

        var previewAlpha = activeAnimations.length > 0 ? 0.52 : 0.92;
        drawBallSphere(aimX, board.dropY, game.config.ballRadius, previewAlpha, true);
      }

      /* Auhinnalahtrid */
      var slotTopPx = toPxY(board.dividerTopY);
      var slotBottomPx = toPxY(board.floorY);
      var slotH = Math.max(12, slotBottomPx - slotTopPx);

      for (var s = 0; s < board.slots.length; s += 1) {
        var slot = board.slots[s];
        var pal = slotPalette(slot.points);
        var sx = toPxX(slot.x0) + 1.5;
        var sw = Math.max(6, toPxX(slot.x1) - toPxX(slot.x0) - 3);

        ctx.save();
        drawRoundedRect(ctx, sx, slotTopPx + 2, sw, slotH - 2, 6);
        ctx.fillStyle = pal.bg;
        ctx.fill();

        var flashStart = slotFlashes[slot.index];
        if (flashStart !== undefined) {
          var flashAge = now - flashStart;
          if (flashAge >= 0 && flashAge < SLOT_FLASH_MS) {
            var flashK = 1 - flashAge / SLOT_FLASH_MS;
            ctx.globalAlpha = flashK * 0.65;
            ctx.fillStyle = pal.border;
            ctx.fill();
            ctx.globalAlpha = 1;
          } else {
            delete slotFlashes[slot.index];
          }
        }

        ctx.lineWidth = 1;
        ctx.strokeStyle = pal.border;
        ctx.stroke();

        ctx.fillStyle = pal.text;
        ctx.font = '700 ' + Math.max(10, Math.round(viewport.scale * 0.033)) + 'px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(slot.points + 'p', sx + sw * 0.5, slotTopPx + slotH * 0.56);
        ctx.restore();
      }

      /* Lahtrite vaheseinad ja põrand */
      var divR = Math.max(1.5, toPxR(board.dividerRadius));
      ctx.save();
      ctx.fillStyle = '#64748b';
      for (var d = 0; d < board.dividers.length; d += 1) {
        var divPxX = toPxX(board.dividers[d]);
        ctx.beginPath();
        ctx.arc(divPxX, slotTopPx, divR, Math.PI, 0);
        ctx.lineTo(divPxX + divR, slotBottomPx);
        ctx.lineTo(divPxX - divR, slotBottomPx);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.fillRect(toPxX(0), slotBottomPx, toPxX(board.width) - toPxX(0), 3);
      ctx.restore();

      /* 11 rida tihvte koos tabamuskumaga */
      for (var p = 0; p < board.pegs.length; p += 1) {
        var peg = board.pegs[p];
        var px = toPxX(peg.x);
        var py = toPxY(peg.y);
        var pr = Math.max(2, toPxR(peg.r));

        var hitAt = pegFlashes[peg.index];
        if (hitAt !== undefined) {
          var hitAge = now - hitAt;
          if (hitAge >= 0 && hitAge < PEG_FLASH_MS && !reducedMotion) {
            var hitProgress = hitAge / PEG_FLASH_MS;
            ctx.save();
            ctx.beginPath();
            ctx.arc(px, py, pr + hitProgress * pr * 2.6, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(56, 189, 248, ' + (1 - hitProgress).toFixed(3) + ')';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
          } else if (hitAge >= PEG_FLASH_MS) {
            delete pegFlashes[peg.index];
          }
        }

        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        if (peg.isGuard) {
          ctx.fillStyle = 'rgba(100, 116, 139, 0.65)';
        } else {
          ctx.fillStyle = hitAt !== undefined ? '#7dd3fc' : '#cbd5e1';
        }
        ctx.fill();

        if (!peg.isGuard) {
          ctx.beginPath();
          ctx.arc(px - pr * 0.28, py - pr * 0.28, Math.max(0.8, pr * 0.32), 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
        }
        ctx.restore();
      }

      /* Põhja maandunud kuulid */
      for (var sb = 0; sb < settledBalls.length; sb += 1) {
        var sBall = settledBalls[sb];
        drawBallSphere(sBall.x, sBall.y, game.config.ballRadius, 0.94, false);
      }

      /* Kukkuvad kuulid koos sabaga */
      for (var a = 0; a < activeAnimations.length; a += 1) {
        var anim = activeAnimations[a];
        var frames = anim.record.frames;
        var idx = clamp(anim.frameIndex, 0, frames.length - 1);
        var nextIdx = Math.min(idx + 1, frames.length - 1);
        var frac = anim.frameFrac || 0;

        if (!reducedMotion && idx > 1) {
          var trailSteps = Math.min(5, idx);
          for (var tr = trailSteps; tr >= 1; tr -= 1) {
            var tf = frames[idx - tr];
            var trailAlpha = ((trailSteps - tr + 1) / (trailSteps + 2)) * 0.28;
            var trailR = game.config.ballRadius * (0.55 + 0.35 * ((trailSteps - tr) / trailSteps));
            ctx.save();
            ctx.beginPath();
            ctx.arc(toPxX(tf.x), toPxY(tf.y), Math.max(1.5, toPxR(trailR)), 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(251, 191, 36, ' + trailAlpha.toFixed(3) + ')';
            ctx.fill();
            ctx.restore();
          }
        }

        var f0 = frames[idx];
        var f1 = frames[nextIdx];
        var interpX = f0.x + (f1.x - f0.x) * frac;
        var interpY = f0.y + (f1.y - f0.y) * frac;
        drawBallSphere(interpX, interpY, game.config.ballRadius, 1, false);
      }

      /* Hõljuvad punktiteated */
      for (var popIdx = popups.length - 1; popIdx >= 0; popIdx -= 1) {
        var pop = popups[popIdx];
        var popAge = now - pop.time;
        if (popAge >= POPUP_MS) {
          popups.splice(popIdx, 1);
        } else {
          var k = clamp(popAge / POPUP_MS, 0, 1);
          var pyLift = toPxY(pop.y) - (reducedMotion ? 8 : k * 24);
          ctx.save();
          ctx.globalAlpha = 1 - k * 0.85;
          ctx.font = '800 ' + Math.max(12, Math.round(viewport.scale * 0.042)) + 'px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = pop.points >= 6 ? '#fde68a' : (pop.points >= 3 ? '#7dd3fc' : '#cbd5e1');
          ctx.fillText(pop.text, toPxX(pop.x), pyLift);
          ctx.restore();
        }
      }

      ctx.restore();
    }

    function showResultOverlay(finalOutcome) {
      resultBadgeEl.textContent = finalOutcome.label;
      resultPrizeEl.textContent = finalOutcome.prize;
      resultScoreEl.textContent = 'Parim tabamus: ' + finalOutcome.score + ' punkti';
      resultNoteEl.textContent = finalOutcome.note || '';
      codeValueEl.textContent = finalOutcome.code;

      clearChildren(resultDropsEl);
      for (var i = 0; i < game.drops.length; i += 1) {
        var dRec = game.drops[i];
        var chip = createEl(doc, 'span', 'kuul-game__drop-chip', {
          text: dRec.ballNumber + '. kuul: ' + dRec.points + ' p'
        });
        resultDropsEl.appendChild(chip);
      }

      copyBtnEl.textContent = 'Kopeeri kood';
      copyBtnEl.classList.remove('is-copied');

      resultOverlayEl.hidden = false;
      resultOverlayEl.classList.add('is-visible');
    }

    function finalizeCompletion() {
      if (completionFired || destroyed) return;
      completionFired = true;
      displayedScore = game.score;
      updateHud();

      var finalOutcome = engine.outcome(game);
      showResultOverlay(finalOutcome);
      announce(
        'Mäng lõppenud! ' + finalOutcome.label + ': ' + finalOutcome.prize + '. Sooduskood ' + finalOutcome.code
      );

      if (typeof opts.onComplete === 'function') {
        opts.onComplete(finalOutcome);
      }
      if (typeof opts.onOutcome === 'function') {
        opts.onOutcome(finalOutcome);
      }
      emitEvent(container, MODULE_ID + ':complete', finalOutcome);
      emitEvent(container, 'admodule:complete', finalOutcome);
    }

    function settleAnimation(anim, now) {
      var idx = activeAnimations.indexOf(anim);
      if (idx !== -1) {
        activeAnimations.splice(idx, 1);
      }

      var rec = anim.record;
      var lastFrame = rec.frames[rec.frames.length - 1];
      settledBalls.push({
        ballNumber: rec.ballNumber,
        x: lastFrame.x,
        y: lastFrame.y,
        points: rec.points,
        slotIndex: rec.slotIndex
      });

      slotFlashes[rec.slotIndex] = now;
      popups.push({
        x: rec.slot.centerX,
        y: game.board.dividerTopY - 0.015,
        text: rec.points > 0 ? '+' + rec.points + ' p' : '0 p',
        points: rec.points,
        time: now
      });

      if (rec.points > displayedScore) {
        displayedScore = rec.points;
      }
      updateHud();

      announce(rec.ballNumber + '. kuul maandus: ' + rec.points + ' punkti.');

      var previewOutcome = engine.outcome(game);
      if (typeof opts.onDrop === 'function') {
        opts.onDrop(rec, previewOutcome);
      }
      emitEvent(container, MODULE_ID + ':drop', rec);

      if (game.completed && activeAnimations.length === 0) {
        finalizeCompletion();
      }
    }

    function hasActiveVisualEffects(now) {
      if (activeAnimations.length > 0 || popups.length > 0) {
        return true;
      }
      var pegKeys = Object.keys(pegFlashes);
      for (var i = 0; i < pegKeys.length; i += 1) {
        if (now - pegFlashes[pegKeys[i]] < PEG_FLASH_MS) return true;
      }
      var slotKeys = Object.keys(slotFlashes);
      for (var j = 0; j < slotKeys.length; j += 1) {
        if (now - slotFlashes[slotKeys[j]] < SLOT_FLASH_MS) return true;
      }
      return false;
    }

    function scheduleTick() {
      if (destroyed || rafId !== null || !hasRaf) return;
      rafId = root.requestAnimationFrame(onAnimationFrame);
    }

    function cancelTick() {
      if (rafId !== null && root && typeof root.cancelAnimationFrame === 'function') {
        root.cancelAnimationFrame(rafId);
      }
      rafId = null;
    }

    function onAnimationFrame(timestamp) {
      rafId = null;
      if (destroyed) return;
      var now = typeof timestamp === 'number' ? timestamp : nowTime();

      var copyList = activeAnimations.slice();
      for (var i = 0; i < copyList.length; i += 1) {
        var anim = copyList[i];
        if (anim.startTime === null) {
          anim.startTime = now;
        }
        var elapsedSec = Math.max(0, (now - anim.startTime) / 1000) * speedMultiplier;
        var exactStep = elapsedSec / engine.DT;
        var stepIdx = Math.floor(exactStep);
        var frames = anim.record.frames;
        var maxIdx = frames.length - 1;
        var clampedIdx = Math.min(stepIdx, maxIdx);

        for (var s = anim.lastScannedIndex + 1; s <= clampedIdx; s += 1) {
          if (frames[s].hitPeg >= 0) {
            pegFlashes[frames[s].hitPeg] = now;
          }
        }
        anim.lastScannedIndex = clampedIdx;
        anim.frameIndex = clampedIdx;
        anim.frameFrac = stepIdx >= maxIdx ? 0 : exactStep - stepIdx;

        if (stepIdx >= maxIdx) {
          settleAnimation(anim, now);
        }
      }

      renderFrame(now);

      if (hasActiveVisualEffects(now)) {
        scheduleTick();
      }
    }

    function setAim(nextX) {
      if (destroyed) return aimX;
      var num = Number(nextX);
      if (Number.isFinite(num)) {
        aimX = clamp(num, game.board.minDropX, game.board.maxDropX);
      }
      aimInputEl.value = String(Number(aimX.toFixed(4)));
      renderFrame(nowTime());
      return aimX;
    }

    function dropBall(explicitX) {
      if (destroyed) return null;
      if (explicitX !== undefined && explicitX !== null) {
        setAim(explicitX);
      }
      if (game.completed || game.ballsRemaining <= 0) {
        return null;
      }

      var record = engine.drop(game, aimX);
      if (!record) {
        return null;
      }

      var anim = {
        record: record,
        startTime: instantMode ? 0 : null,
        frameIndex: 0,
        frameFrac: 0,
        lastScannedIndex: 0
      };
      activeAnimations.push(anim);
      updateHud();

      if (typeof opts.onDropStart === 'function') {
        opts.onDropStart(record);
      }

      if (instantMode) {
        var now = nowTime();
        settleAnimation(anim, now);
        renderFrame(now);
      } else {
        renderFrame(nowTime());
        scheduleTick();
      }

      return record;
    }

    function flushAnimations() {
      if (destroyed) return;
      cancelTick();
      var now = nowTime();
      var pending = activeAnimations.slice();
      for (var i = 0; i < pending.length; i += 1) {
        settleAnimation(pending[i], now);
      }
      popups = [];
      pegFlashes = {};
      slotFlashes = {};
      renderFrame(now);
    }

    function forceWin() {
      if (destroyed) return null;
      flushAnimations();
      var winOutcome = engine.forceWin(game);
      displayedScore = game.score;
      updateHud();
      if (!completionFired) {
        finalizeCompletion();
      } else {
        showResultOverlay(winOutcome);
      }
      renderFrame(nowTime());
      return winOutcome;
    }

    function copyCode() {
      if (destroyed) return Promise.resolve(false);
      var currentOutcome = engine.outcome(game);
      var codeStr = currentOutcome.code;

      function markCopied() {
        copyBtnEl.textContent = 'Kopeeritud!';
        copyBtnEl.classList.add('is-copied');
        announce('Sooduskood ' + codeStr + ' on kopeeritud.');
        if (copyTimerId) {
          clearTimeout(copyTimerId);
        }
        copyTimerId = setTimeout(function () {
          copyTimerId = null;
          if (!destroyed) {
            copyBtnEl.textContent = 'Kopeeri kood';
            copyBtnEl.classList.remove('is-copied');
          }
        }, 2000);
        if (copyTimerId && typeof copyTimerId.unref === 'function') {
          copyTimerId.unref();
        }
        if (typeof opts.onCopy === 'function') {
          opts.onCopy(codeStr, currentOutcome);
        }
        emitEvent(container, MODULE_ID + ':copy', {
          code: codeStr,
          outcome: currentOutcome
        });
      }

      function fallbackCopy() {
        try {
          var ta = createEl(doc, 'textarea', 'kuul-game__sr-only');
          ta.value = codeStr;
          rootEl.appendChild(ta);
          if (typeof ta.select === 'function') ta.select();
          var ok = doc.execCommand ? Boolean(doc.execCommand('copy')) : true;
          rootEl.removeChild(ta);
          if (ok) markCopied();
          return ok;
        } catch (err) {
          return false;
        }
      }

      if (root && root.navigator && root.navigator.clipboard && typeof root.navigator.clipboard.writeText === 'function') {
        return root.navigator.clipboard.writeText(codeStr).then(
          function () {
            markCopied();
            return true;
          },
          function () {
            return fallbackCopy();
          }
        );
      }
      return Promise.resolve(fallbackCopy());
    }

    function resetGame(nextOptions) {
      if (destroyed) return null;
      cancelTick();
      if (copyTimerId) {
        clearTimeout(copyTimerId);
        copyTimerId = null;
      }

      var nextOpts = nextOptions && typeof nextOptions === 'object' ? nextOptions : {};
      var nextSeed;
      if (nextOpts.seed !== undefined) {
        nextSeed = nextOpts.seed;
      } else if (opts.lockSeed && opts.seed !== undefined) {
        nextSeed = opts.seed;
      } else {
        roundCounter += 1;
        nextSeed = ((Date.now() + Math.imul(roundCounter, 0x9E3779B1)) >>> 0) || roundCounter;
      }

      game = engine.createGame({
        seed: nextSeed,
        prizes: nextOpts.prizes !== undefined ? nextOpts.prizes : opts.prizes,
        ballRadius: nextOpts.ballRadius !== undefined ? nextOpts.ballRadius : opts.ballRadius,
        pegRadius: nextOpts.pegRadius !== undefined ? nextOpts.pegRadius : opts.pegRadius,
        restitution: nextOpts.restitution !== undefined
          ? nextOpts.restitution
          : (opts.restitution !== undefined ? opts.restitution : opts.bounce)
      });

      if (nextOpts.prizes !== undefined) {
        rebuildPrizeBar();
      }

      displayedScore = 0;
      activeAnimations = [];
      settledBalls = [];
      pegFlashes = {};
      slotFlashes = {};
      popups = [];
      completionFired = false;
      isPointerAiming = false;

      resultOverlayEl.classList.remove('is-visible');
      resultOverlayEl.hidden = true;

      if (nextOpts.aimX !== undefined) {
        setAim(nextOpts.aimX);
      }

      updateHud();
      renderFrame(nowTime());
      announce('Uus mäng algas. Sul on 3 kuuli.');

      var stateSnap = getState();
      if (typeof opts.onReset === 'function') {
        opts.onReset(stateSnap);
      }
      emitEvent(container, MODULE_ID + ':reset', { seed: game.seed });
      return stateSnap;
    }

    function getState() {
      return {
        module: MODULE_ID,
        seed: game.seed,
        score: game.score,
        displayedScore: displayedScore,
        ballsTotal: game.ballsTotal,
        ballsDropped: game.ballsDropped,
        ballsRemaining: game.ballsRemaining,
        aimX: aimX,
        animating: activeAnimations.length > 0,
        completed: game.completed,
        drops: game.drops.slice(),
        outcome: engine.outcome(game)
      };
    }

    /* Sündmuste kuulajad */
    function onAimInput() {
      setAim(parseFloat(aimInputEl.value));
    }

    function onDropClick(e) {
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      dropBall();
    }

    function onCopyClick(e) {
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      copyCode();
    }

    function onReplayClick(e) {
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      resetGame();
    }

    function onContinueClick(e) {
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      var res = engine.outcome(game);
      if (typeof opts.onContinue === 'function') {
        opts.onContinue(res);
      }
      emitEvent(container, MODULE_ID + ':continue', res);
    }

    function onCtaClick() {
      var curOutcome = engine.outcome(game);
      if (typeof opts.onCta === 'function') {
        opts.onCta(curOutcome);
      }
      emitEvent(container, MODULE_ID + ':cta', curOutcome);
    }

    function onCanvasPointerDown(e) {
      if (game.completed || game.ballsRemaining <= 0) return;
      if (e && typeof e.button === 'number' && e.button !== 0) return;
      isPointerAiming = true;
      if (canvasEl.setPointerCapture && e && e.pointerId !== undefined) {
        try {
          canvasEl.setPointerCapture(e.pointerId);
        } catch (err) {
          /* Ignoreeri sünteetilisi sündmusi */
        }
      }
      if (e && Number.isFinite(e.clientX)) {
        setAim(clientToBoardX(e.clientX));
      }
    }

    function onCanvasPointerMove(e) {
      if (game.completed || game.ballsRemaining <= 0) return;
      if (e && Number.isFinite(e.clientX)) {
        setAim(clientToBoardX(e.clientX));
      }
    }

    function onCanvasPointerUp(e) {
      if (!isPointerAiming) return;
      isPointerAiming = false;
      if (canvasEl.releasePointerCapture && e && e.pointerId !== undefined) {
        try {
          canvasEl.releasePointerCapture(e.pointerId);
        } catch (err) {
          /* Ignoreeri */
        }
      }
      if (game.completed || game.ballsRemaining <= 0) return;
      if (e && Number.isFinite(e.clientX)) {
        setAim(clientToBoardX(e.clientX));
      }
      dropBall();
    }

    function onCanvasPointerCancel() {
      isPointerAiming = false;
    }

    function onRootKeyDown(e) {
      if (!e || game.completed || game.ballsRemaining <= 0) return;
      var key = e.key;
      var step = e.shiftKey ? 0.05 : 0.02;
      if (key === 'ArrowLeft') {
        if (e.target !== aimInputEl) {
          if (typeof e.preventDefault === 'function') e.preventDefault();
          setAim(aimX - step);
        }
      } else if (key === 'ArrowRight') {
        if (e.target !== aimInputEl) {
          if (typeof e.preventDefault === 'function') e.preventDefault();
          setAim(aimX + step);
        }
      } else if ((key === ' ' || key === 'Enter') && (e.target === canvasEl || e.target === rootEl)) {
        if (typeof e.preventDefault === 'function') e.preventDefault();
        dropBall();
      }
    }

    function onWindowResize() {
      if (destroyed) return;
      updateCanvasSize();
      renderFrame(nowTime());
    }

    aimInputEl.addEventListener('input', onAimInput);
    aimInputEl.addEventListener('change', onAimInput);
    dropBtnEl.addEventListener('click', onDropClick);
    copyBtnEl.addEventListener('click', onCopyClick);
    replayBtnEl.addEventListener('click', onReplayClick);
    ctaBtnEl.addEventListener('click', onCtaClick);
    continueBtnEl.addEventListener('click', onContinueClick);

    canvasEl.addEventListener('pointerdown', onCanvasPointerDown);
    canvasEl.addEventListener('pointermove', onCanvasPointerMove);
    canvasEl.addEventListener('pointerup', onCanvasPointerUp);
    canvasEl.addEventListener('pointercancel', onCanvasPointerCancel);
    rootEl.addEventListener('keydown', onRootKeyDown);

    var resizeObserver = null;
    if (root && typeof root.ResizeObserver === 'function') {
      resizeObserver = new root.ResizeObserver(function () {
        onWindowResize();
      });
      resizeObserver.observe(boardWrapEl);
    } else if (root && typeof root.addEventListener === 'function') {
      root.addEventListener('resize', onWindowResize);
    }

    updateCanvasSize();
    updateHud();
    renderFrame(nowTime());

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelTick();
      if (copyTimerId) {
        clearTimeout(copyTimerId);
        copyTimerId = null;
      }
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      } else if (root && typeof root.removeEventListener === 'function') {
        root.removeEventListener('resize', onWindowResize);
      }

      aimInputEl.removeEventListener('input', onAimInput);
      aimInputEl.removeEventListener('change', onAimInput);
      dropBtnEl.removeEventListener('click', onDropClick);
      copyBtnEl.removeEventListener('click', onCopyClick);
      replayBtnEl.removeEventListener('click', onReplayClick);
      ctaBtnEl.removeEventListener('click', onCtaClick);
      continueBtnEl.removeEventListener('click', onContinueClick);

      canvasEl.removeEventListener('pointerdown', onCanvasPointerDown);
      canvasEl.removeEventListener('pointermove', onCanvasPointerMove);
      canvasEl.removeEventListener('pointerup', onCanvasPointerUp);
      canvasEl.removeEventListener('pointercancel', onCanvasPointerCancel);
      rootEl.removeEventListener('keydown', onRootKeyDown);

      if (container.__kuulGameInstance === instance) {
        delete container.__kuulGameInstance;
      }
      clearChildren(container);
    }

    var instance = Object.freeze({
      el: rootEl,
      container: container,
      canvas: canvasEl,
      getEngine: function () { return engine; },
      getGame: function () { return game; },
      getAim: function () { return aimX; },
      setAim: setAim,
      drop: dropBall,
      flush: flushAnimations,
      skipAnimations: flushAnimations,
      forceWin: forceWin,
      copyCode: copyCode,
      reset: resetGame,
      getOutcome: function () { return engine.outcome(game); },
      outcome: function () { return engine.outcome(game); },
      getState: getState,
      destroy: destroy
    });

    container.__kuulGameInstance = instance;
    emitEvent(container, MODULE_ID + ':ready', {
      module: MODULE_ID,
      seed: game.seed
    });

    return instance;
  }

  function autoMount(scopeNode) {
    var doc = scopeNode || (root && root.document);
    if (!doc || typeof doc.querySelectorAll !== 'function') {
      return [];
    }
    var nodes = doc.querySelectorAll('[data-ad-module="kuul-game"], [data-kuul-game]');
    var instances = [];
    for (var i = 0; i < nodes.length; i += 1) {
      instances.push(mount(nodes[i]));
    }
    return instances;
  }

  var KuulGameApi = Object.freeze({
    MODULE_ID: MODULE_ID,
    mount: mount,
    init: mount,
    create: mount,
    autoMount: autoMount
  });

  AdModules.KuulGame = KuulGameApi;
  AdModules.kuulGame = KuulGameApi;
  AdModules[MODULE_ID] = KuulGameApi;
})(typeof globalThis !== 'undefined' ? globalThis : this);
