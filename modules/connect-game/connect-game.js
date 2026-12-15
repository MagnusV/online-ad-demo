/**
 * AdModules.ConnectGame — iseseisev "Ühendamismäng" (joonega paaride ühendamine)
 * 3 vooru (3 -> 4 -> 5 paari), pointer-drag ja klõpsuga ühendamine, skoor, ajakiht ja edetabel.
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core || {
    resolveContainer: function (t) {
      if (!t) return null;
      return typeof t === 'string' ? document.querySelector(t) : (t instanceof Element ? t : null);
    },
    emit: function (el, name, detail, cb) {
      if (typeof cb === 'function') {
        try { cb(detail); } catch (_) {}
      }
      if (el && el.dispatchEvent) {
        el.dispatchEvent(new CustomEvent('ad-mod:' + name, { detail: detail, bubbles: true }));
      }
    }
  };

  /* Ikoonid: assets/mangud/kino-ikoonid.svg, iga ikoon on <symbol>. Värvid tulevad CSS-ist: --ik-b põhi, --ik-c pind, --ik-d taust, --ik-h vari. */
  const ICON_FILE = 'assets/mangud/kino-ikoonid.svg';
  // Ühendatud paaride kampaaniavärvid, järjest.
  const TINTS = Object.freeze(['#fde3bf', '#ffc7cd', '#fff0a0', '#cfdcb8', '#bfe2e8', '#ffcfa6', '#e3d3ee']);

  const ROUNDS = Object.freeze([
    { sub: 'Tõmba joon asjade vahele, mis kokku käivad', pairs: [
      { id: 'snack', leftIcon: 'popcorn', leftLabel: 'Popkorn', rightIcon: 'cup-with-straw', rightLabel: 'Jook' },
      { id: 'ticket', leftIcon: 'admission-tickets', leftLabel: 'Kinopilet', rightIcon: 'seat', rightLabel: 'Kinotool' },
      { id: 'reel', leftIcon: 'film-frames', leftLabel: 'Filmilint', rightIcon: 'film-projector', rightLabel: 'Projektor' }
    ] },
    { sub: 'Nüüd on paare rohkem', pairs: [
      { id: 'glasses', leftIcon: 'glasses', leftLabel: '3D-prillid', rightIcon: 'film-frames', rightLabel: '3D-film' },
      { id: 'pass', leftIcon: 'admission-tickets', leftLabel: 'Kinopilet', rightIcon: 'three-oclock', rightLabel: 'Seansiaeg' },
      { id: 'director', leftIcon: 'megaphone', leftLabel: 'Režissöör', rightIcon: 'clapper-board', rightLabel: 'Võtteklapp' },
      { id: 'score', leftIcon: 'musical-score', leftLabel: 'Filmimuusika', rightIcon: 'violin', rightLabel: 'Viiul' }
    ] },
    { sub: 'Leia igale filmile tema sümbol', pairs: [
      { id: 'lotr', leftIcon: 'man-mage', leftLabel: 'Sõrmuste isand', rightIcon: 'ring', rightLabel: 'Üks Sõrmus' },
      { id: 'titanic', leftIcon: 'ship', leftLabel: 'Titanic', rightIcon: 'ice', rightLabel: 'Jäämägi' },
      { id: 'jurassic', leftIcon: 't-rex', leftLabel: 'Jurassic Park', rightIcon: 'dna', rightLabel: 'Dinosauruse DNA' },
      { id: 'potter', leftIcon: 'high-voltage', leftLabel: 'Harry Potter', rightIcon: 'castle', rightLabel: 'Sigatüügas' },
      { id: 'lion', leftIcon: 'lion', leftLabel: 'Lõvikuningas', rightIcon: 'crown', rightLabel: 'Simba kroon' }
    ] },
    { sub: 'Kuulsad asjad ja laused filmidest', pairs: [
      { id: 'matrix', leftIcon: 'sunglasses', leftLabel: 'Matrix', rightIcon: 'pill', rightLabel: 'Punane pill' },
      { id: 'starwars', leftIcon: 'rocket', leftLabel: 'Tähesõjad', rightIcon: 'crossed-swords', rightLabel: 'Valgusmõõk' },
      { id: 'tode', leftIcon: 'balance-scale', leftLabel: 'Tõde ja õigus', rightIcon: 'house-with-garden', rightLabel: 'Vargamäe' },
      { id: 'batman', leftIcon: 'bat', leftLabel: 'Pimeduse rüütel', rightIcon: 'joker', rightLabel: 'Jokker' },
      { id: 'inception', leftIcon: 'cyclone', leftLabel: 'Algus', rightIcon: 'vurr', rightLabel: 'Vurr' },
      { id: 'terminator', leftIcon: 'robot', leftLabel: 'Terminaator', rightIcon: 'speech-balloon', rightLabel: '„I’ll be back“' }
    ] },
    { sub: 'Viimane voor filmisõbrale', pairs: [
      { id: 'dune', leftIcon: 'desert', leftLabel: 'Düün', rightIcon: 'worm', rightLabel: 'Liivauss' },
      { id: 'interstellar', leftIcon: 'milky-way', leftLabel: 'Interstellar', rightIcon: 'hole', rightLabel: 'Must auk' },
      { id: 'oppenheimer', leftIcon: 'bomb', leftLabel: 'Oppenheimer', rightIcon: 'atom-symbol', rightLabel: 'Manhattani projekt' },
      { id: 'madmax', leftIcon: 'racing-car', leftLabel: 'Mad Max', rightIcon: 'fire', rightLabel: 'Raevu tee' },
      { id: 'jaws', leftIcon: 'shark', leftLabel: 'Lõuad', rightIcon: 'water-wave', rightLabel: 'Amity saar' },
      { id: 'schindler', leftIcon: 'candle', leftLabel: 'Schindler', rightIcon: 'scroll', rightLabel: 'Nimekiri' },
      { id: 'parasite', leftIcon: 'house', leftLabel: 'Parasiit', rightIcon: 'trophy', rightLabel: 'Bong Joon-ho' }
    ] }
  ]);

  function icon(name) {
    return '<span class="pm-cn-ico" aria-hidden="true"><svg><use href="' + ICON_FILE + '#' + name + '"/></svg></span>';
  }

  const LB_KEY = 'ad_connect_lb_v2';
  const DEFAULT_LB = Object.freeze([
    { name: 'Kärt V.', score: 4810, timeSec: 41 },
    { name: 'Romet K.', score: 4640, timeSec: 52 },
    { name: 'Sandra L.', score: 4420, timeSec: 66 },
    { name: 'Mihkel A.', score: 4150, timeSec: 78 },
    { name: 'Oskar T.', score: 3820, timeSec: 95 }
  ]);

  function escHtml(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function shuffleArr(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function loadLeaderboard() {
    try {
      const raw = window.localStorage && window.localStorage.getItem(LB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof Core.sanitizeLeaderboardRows === 'function') {
          return Core.sanitizeLeaderboardRows(parsed, DEFAULT_LB, 8);
        }
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch (_) {}
    return DEFAULT_LB.map(function (r) { return Object.assign({}, r); });
  }

  function saveLeaderboard(rows) {
    try {
      if (window.localStorage) {
        window.localStorage.setItem(LB_KEY, JSON.stringify(rows.slice(0, 8)));
      }
    } catch (_) {}
  }

  function buildCurvePath(x1, y1, x2, y2) {
    const dx = Math.max(24, Math.abs(x2 - x1) * 0.45);
    const c1x = x1 < x2 ? x1 + dx : x1 - dx;
    const c2x = x1 < x2 ? x2 - dx : x2 + dx;
    return 'M ' + x1.toFixed(1) + ' ' + y1.toFixed(1) +
      ' C ' + c1x.toFixed(1) + ' ' + y1.toFixed(1) + ', ' +
      c2x.toFixed(1) + ' ' + y2.toFixed(1) + ', ' +
      x2.toFixed(1) + ' ' + y2.toFixed(1);
  }

  function spawnConfetti(containerEl) {
    if (!containerEl || typeof window.requestAnimationFrame !== 'function') return null;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;

    const canvas = document.createElement('canvas');
    canvas.className = 'pm-kohuke-confetti';
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:30;';
    containerEl.appendChild(canvas);

    const ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) {
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      return null;
    }

    const rect = containerEl.getBoundingClientRect ? containerEl.getBoundingClientRect() : { width: 320, height: 320 };
    canvas.width = Math.max(1, rect.width || 320);
    canvas.height = Math.max(1, rect.height || 320);

    const palette = ['#f36f21', '#ffffff', '#fde3bf', '#ffc7cd', '#fff0a0', '#cfdcb8'];
    const items = [];
    for (let i = 0; i < 46; i += 1) {
      items.push({
        x: Math.random() * canvas.width,
        y: -20 - Math.random() * canvas.height * 0.4,
        vx: (Math.random() - 0.5) * 2.2,
        vy: 2.3 + Math.random() * 3.3,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.16,
        phase: Math.random() * Math.PI * 2,
        color: palette[i % palette.length]
      });
    }

    const start = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    let rafId = 0;
    let stopped = false;

    function cleanup() {
      if (stopped) return;
      stopped = true;
      if (rafId && typeof window.cancelAnimationFrame === 'function') window.cancelAnimationFrame(rafId);
      rafId = 0;
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    }

    function frame(now) {
      if (stopped) return;
      const elapsed = now - start;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = 1;
      let visible = false;
      const limit = canvas.height + 40;
      for (let i = 0; i < items.length; i += 1) {
        const p = items[i];
        p.x += p.vx + Math.sin(now * 0.004 + p.phase) * 0.6;
        p.y += p.vy;
        p.rot += p.vRot;
        if (p.y <= limit) visible = true;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        const flip = Math.max(0.25, Math.abs(Math.cos(p.rot * 1.4)));
        ctx.fillRect(-p.w / 2, (-p.h * flip) / 2, p.w, p.h * flip);
        ctx.restore();
      }
      if (visible && elapsed < 6500) rafId = window.requestAnimationFrame(frame);
      else cleanup();
    }

    rafId = window.requestAnimationFrame(frame);
    return cleanup;
  }

  function mount(target, options) {
    const containerEl = Core.resolveContainer(target);
    if (!containerEl) return null;

    const opts = options || {};
    const panelHost = containerEl.closest ? containerEl.closest('.pm-gm-panel--connect') : null;

    let roundIdx = 0;
    let completedRounds = {};
    let leftItems = [];
    let rightItems = [];
    let matchedMap = {};
    let selectedNode = null; // { side: 'left'|'right', id: string }
    let dragLine = null; // { x1, y1, x2, y2 }
    let wrongLine = null; // { leftId, rightId }
    let freshId = null; // viimati ühendatud paar: selle kiir joonistatakse animeeritult
    let freshTimer = null;
    let hintTimer = null;
    let score = 0;
    let displayedScore = 0;
    let streak = 0;
    let totalMatches = 0;
    let mistakes = 0;
    let roundStartTs = 0;
    let elapsedSec = 0;
    let endPhase = 'play'; // 'play' | 'win-score' | 'leaderboard'
    let savedName = '';
    let addedToBoard = false;

    let clockId = null;
    let scoreRafId = null;
    let roundTimer = null;
    let wrongTimer = null;
    let winTimer = null;
    let stopConfettiFn = null;
    let cleanupDragFn = null;
    let resizeHandler = null;
    let sessionSeq = 0;
    let destroyed = false;

    function prepareRound(idx) {
      roundIdx = idx;
      const spec = ROUNDS[idx] || ROUNDS[0];
      leftItems = shuffleArr(spec.pairs);
      rightItems = shuffleArr(spec.pairs);
      // Väldi identseid ridu, kui võimalik
      if (rightItems.length > 1 && rightItems.every(function (r, i) { return r.id === leftItems[i].id; })) {
        rightItems.push(rightItems.shift());
      }
      matchedMap = {};
      selectedNode = null;
      dragLine = null;
      wrongLine = null;
    }

    function formatClock(sec) {
      const s = Math.max(0, Math.floor(sec || 0));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
    }

    function stopClock() {
      if (clockId) {
        clearInterval(clockId);
        clockId = null;
      }
    }

    function stopScoreRoll() {
      if (scoreRafId && typeof window.cancelAnimationFrame === 'function') window.cancelAnimationFrame(scoreRafId);
      scoreRafId = null;
    }

    function clearTimers() {
      stopClock();
      stopScoreRoll();
      if (roundTimer) {
        clearTimeout(roundTimer);
        roundTimer = null;
      }
      if (wrongTimer) {
        clearTimeout(wrongTimer);
        wrongTimer = null;
      }
      if (winTimer) {
        clearTimeout(winTimer);
        winTimer = null;
      }
      if (typeof cleanupDragFn === 'function') {
        cleanupDragFn();
        cleanupDragFn = null;
      }
      if (typeof stopConfettiFn === 'function') {
        stopConfettiFn();
        stopConfettiFn = null;
      }
    }

    function paintClock() {
      const el = containerEl.querySelector('[data-cn-time]');
      if (el) el.textContent = formatClock(elapsedSec);
    }

    function startClockIfNeeded() {
      if (destroyed || roundStartTs > 0) return;
      roundStartTs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      const sid = sessionSeq;
      stopClock();
      clockId = setInterval(function () {
        if (destroyed || sid !== sessionSeq) {
          stopClock();
          return;
        }
        const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        const nextSec = Math.floor((now - roundStartTs) / 1000);
        if (nextSec !== elapsedSec) {
          elapsedSec = nextSec;
          paintClock();
        }
      }, 250);
    }

    function animateScoreRoll(targetScore) {
      stopScoreRoll();
      const el = containerEl.querySelector('[data-cn-score]');
      const startVal = displayedScore;
      const endVal = Math.max(0, Math.round(Number(targetScore) || 0));
      if (!el || startVal === endVal || typeof window.requestAnimationFrame !== 'function') {
        displayedScore = endVal;
        if (el) el.textContent = endVal + ' pt';
        return;
      }
      const sid = sessionSeq;
      const startTime = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      function step(now) {
        if (destroyed || sid !== sessionSeq) {
          scoreRafId = null;
          return;
        }
        const t = Math.min(1, Math.max(0, (now - startTime) / 280));
        const cur = Math.round(startVal + (endVal - startVal) * (1 - Math.pow(1 - t, 3)));
        displayedScore = cur;
        el.textContent = cur + ' pt';
        if (t < 1) scoreRafId = window.requestAnimationFrame(step);
        else {
          displayedScore = endVal;
          el.textContent = endVal + ' pt';
          scoreRafId = null;
        }
      }
      scoreRafId = window.requestAnimationFrame(step);
    }

    function spawnFloat(delta) {
      const wrap = containerEl.querySelector('[data-cn-score-wrap]');
      if (!wrap || !delta) return;
      const badge = document.createElement('span');
      badge.className = 'pm-score-float ' + (delta > 0 ? 'pm-score-float--plus' : 'pm-score-float--minus');
      badge.textContent = (delta > 0 ? '+' : '') + delta;
      wrap.appendChild(badge);
      if (typeof badge.addEventListener === 'function') {
        badge.addEventListener('animationend', function () {
          if (badge.parentNode) badge.parentNode.removeChild(badge);
        }, { once: true });
      }
    }

    function buildResult() {
      const prefix = opts.codePrefix || 'KINO';
      const code = prefix + (score >= 4200 ? '25' : (score >= 2600 ? '15' : '10'));
      return {
        module: 'connect-game',
        score: score,
        rounds: ROUNDS.length,
        matches: totalMatches,
        mistakes: mistakes,
        elapsedSec: elapsedSec,
        completed: endPhase !== 'play',
        rewardCode: code
      };
    }

    function getDotCenter(side, id) {
      const boardEl = containerEl.querySelector('[data-cn-board]');
      if (!boardEl) return null;
      const node = boardEl.querySelector('[data-cn-node="' + side + ':' + id + '"]');
      if (!node) return null;
      const dot = node.querySelector('.pm-cn-dot') || node;
      const bRect = boardEl.getBoundingClientRect();
      const dRect = dot.getBoundingClientRect();
      return {
        x: dRect.left - bRect.left + dRect.width / 2,
        y: dRect.top - bRect.top + dRect.height / 2
      };
    }

    function beam(d, kind) {
      return '<g class="pm-cn-beam pm-cn-beam--' + kind + '"><path pathLength="1" d="' + d + '"/><path pathLength="1" d="' + d + '"/></g>';
    }

    // Ümmargune märk vasaku kaardi serval: arvutis punktid, telefonis linnuke. Seal ei kuhju märgid ristuvate joonte peale.
    function badge(p1, p2, m, fresh) {
      const wide = Math.abs(p2.x - p1.x) > 120, n = ROUNDS[roundIdx].pairs.length;
      return '<g class="pm-cn-badge' + (fresh ? ' is-fresh' : '') + (n > 5 ? ' is-small' : '') + '" transform="translate(' + p1.x.toFixed(1) + ' ' + p1.y.toFixed(1) + ')"><g><circle r="' + (wide ? (n > 5 ? 25 : 32) : 14) + '"/>' +
        (wide ? '<text y="' + (n > 5 ? 5.5 : 6.5) + '">+' + m.pts + '</text>' : '<path d="M-5.500 .5l3.800 3.800 7-8"/>') + '</g></g>';
    }

    function redrawSvg() {
      const svg = containerEl.querySelector('[data-cn-svg]');
      if (!svg) return;
      let paths = '', badges = '';

      Object.keys(matchedMap).forEach(function (pairId) {
        const p1 = getDotCenter('left', pairId);
        const p2 = getDotCenter('right', pairId);
        if (p1 && p2) {
          paths += beam(buildCurvePath(p1.x, p1.y, p2.x, p2.y), 'ok' + (pairId === freshId ? ' is-fresh' : ''));
          badges += badge(p1, p2, matchedMap[pairId], pairId === freshId);
        }
      });

      if (wrongLine) {
        const wp1 = getDotCenter('left', wrongLine.leftId);
        const wp2 = getDotCenter('right', wrongLine.rightId);
        if (wp1 && wp2) {
          paths += '<path class="pm-cn-line pm-cn-line--wrong" d="' + buildCurvePath(wp1.x, wp1.y, wp2.x, wp2.y) + '" />';
        }
      }

      if (dragLine) {
        paths += beam(buildCurvePath(dragLine.x1, dragLine.y1, dragLine.x2, dragLine.y2), 'drag') + '<circle class="pm-cn-tip" cx="' + dragLine.x2.toFixed(1) + '" cy="' + dragLine.y2.toFixed(1) + '" r="13"/><circle class="pm-cn-tip pm-cn-tip--in" cx="' + dragLine.x2.toFixed(1) + '" cy="' + dragLine.y2.toFixed(1) + '" r="5"/>';
      }

      svg.innerHTML = paths + badges;
    }

    function transitionToEnd() {
      if (destroyed) return;
      stopClock();
      const boardEl = containerEl.querySelector('[data-cn-board]');
      const footEl = containerEl.querySelector('[data-cn-footer]');
      if (boardEl) boardEl.classList.add('is-exiting-to-end');
      if (footEl) footEl.classList.add('is-exiting-to-end');

      if (typeof stopConfettiFn === 'function') stopConfettiFn();
      stopConfettiFn = spawnConfetti(panelHost || containerEl);

      const sid = sessionSeq;
      if (winTimer) clearTimeout(winTimer);
      winTimer = setTimeout(function () {
        winTimer = null;
        if (destroyed || sid !== sessionSeq) return;
        if (boardEl) boardEl.classList.remove('is-exiting-to-end');
        if (footEl) footEl.classList.remove('is-exiting-to-end');
        endPhase = 'win-score';
        hint('');
        renderEndOverlay();
      }, 250);
    }

    function hint(text, isBad) {
      const el = containerEl.querySelector('[data-cn-sub]');
      if (!el) return;
      el.textContent = text;
      el.classList.toggle('is-bad', Boolean(isBad));
      clearTimeout(hintTimer);
      if (isBad) hintTimer = setTimeout(function () { if (!destroyed && endPhase === 'play') hint(ROUNDS[roundIdx].sub); }, 1600);
    }

    function tapNode(side, id) {
      if (destroyed || endPhase !== 'play' || matchedMap[id]) return;
      if (selectedNode && selectedNode.side !== side) { attemptConnect(selectedNode.side, selectedNode.id, side, id); return; }
      selectedNode = selectedNode && selectedNode.id === id ? null : { side: side, id: id };
      syncNodeClasses();
    }

    function syncNodeClasses() {
      containerEl.querySelectorAll('[data-cn-node]').forEach(function (btn) {
        const parts = btn.getAttribute('data-cn-node').split(':');
        const side = parts[0];
        const id = parts[1];
        btn.classList.toggle('is-matched', Boolean(matchedMap[id]));
        if (matchedMap[id]) btn.style.setProperty('--tint', matchedMap[id].tint);
        btn.classList.toggle('is-selected', Boolean(selectedNode && selectedNode.side === side && selectedNode.id === id));
      });
      redrawSvg();
    }

    function attemptConnect(sideA, idA, sideB, idB) {
      if (destroyed || endPhase !== 'play') return;
      if (sideA === sideB) return;
      if (matchedMap[idA] || matchedMap[idB]) return;

      startClockIfNeeded();
      selectedNode = null;

      if (idA === idB) {
        freshId = idA;
        clearTimeout(freshTimer);
        freshTimer = setTimeout(function () { freshId = null; }, 600);
        totalMatches += 1;
        streak += 1;
        const delta = 100 + Math.min(80, (streak - 1) * 20);
        matchedMap[idA] = { pts: delta, tint: TINTS[Object.keys(matchedMap).length % TINTS.length] };
        score += delta;
        spawnFloat(delta);
        animateScoreRoll(score);
        Core.emit(containerEl, 'scorechange', { module: 'connect-game', score: score, delta: delta }, opts.onScoreChange);
        syncNodeClasses();

        const roundSpec = ROUNDS[roundIdx];
        if (Object.keys(matchedMap).length >= roundSpec.pairs.length) {
          completedRounds[roundIdx] = true;
          if (roundIdx + 1 < ROUNDS.length) {
            const sid = sessionSeq;
            if (roundTimer) clearTimeout(roundTimer);
            roundTimer = setTimeout(function () {
              roundTimer = null;
              if (destroyed || sid !== sessionSeq) return;
              prepareRound(roundIdx + 1);
              renderBoard();
            }, 950);
          } else {
            stopClock();
            if (roundStartTs > 0) {
              const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
              elapsedSec = Math.max(elapsedSec, Math.floor((now - roundStartTs) / 1000));
              paintClock();
            }
            const winBonus = Math.max(200, 480 - elapsedSec * 4);
            score += winBonus;
            spawnFloat(winBonus);
            animateScoreRoll(score);
            Core.emit(containerEl, 'scorechange', { module: 'connect-game', score: score, delta: winBonus }, opts.onScoreChange);
            Core.emit(containerEl, 'complete', buildResult(), opts.onComplete);
            transitionToEnd();
          }
        }
        return;
      }

      // Vale paar
      hint('Need ei käi kokku. Proovi teist.', true);
      mistakes += 1;
      streak = 0;
      const penalty = -Math.min(15, score);
      score = Math.max(0, score - 15);
      if (penalty !== 0) {
        spawnFloat(penalty);
        animateScoreRoll(score);
        Core.emit(containerEl, 'scorechange', { module: 'connect-game', score: score, delta: penalty }, opts.onScoreChange);
      }

      const leftId = sideA === 'left' ? idA : idB;
      const rightId = sideA === 'right' ? idA : idB;
      wrongLine = { leftId: leftId, rightId: rightId };
      const n1 = containerEl.querySelector('[data-cn-node="' + sideA + ':' + idA + '"]');
      const n2 = containerEl.querySelector('[data-cn-node="' + sideB + ':' + idB + '"]');
      if (n1) n1.classList.add('is-wrong');
      if (n2) n2.classList.add('is-wrong');
      syncNodeClasses();

      const sid = sessionSeq;
      if (wrongTimer) clearTimeout(wrongTimer);
      wrongTimer = setTimeout(function () {
        wrongTimer = null;
        if (destroyed || sid !== sessionSeq) return;
        wrongLine = null;
        if (n1) n1.classList.remove('is-wrong');
        if (n2) n2.classList.remove('is-wrong');
        syncNodeClasses();
      }, 420);
    }

    function bindNodePointer(btn, side, id) {
      btn.addEventListener('click', function (ev) { if (ev.detail === 0) tapNode(side, id); }); // klaviatuur
      btn.addEventListener('pointerdown', function (ev) {
        if (destroyed || endPhase !== 'play') return;
        if (ev.button !== undefined && ev.button !== 0) return;
        if (matchedMap[id]) return;
        ev.preventDefault();
        startClockIfNeeded();

        const boardEl = containerEl.querySelector('[data-cn-board]');
        if (!boardEl) return;
        const startX = ev.clientX;
        const startY = ev.clientY;
        const anchor = getDotCenter(side, id);
        let isDragging = false;
        let activeDropEl = null;

        function clearDropTarget() {
          if (activeDropEl) {
            activeDropEl.classList.remove('is-drop-target');
            activeDropEl = null;
          }
        }

        function findOppositeTarget(x, y) {
          const el = document.elementFromPoint(x, y);
          const node = el && el.closest ? el.closest('[data-cn-node]') : null;
          if (!node || !containerEl.contains(node)) return null;
          const parts = node.getAttribute('data-cn-node').split(':');
          if (parts[0] === side || matchedMap[parts[1]]) return null;
          return { el: node, side: parts[0], id: parts[1] };
        }

        function onMove(moveEv) {
          if (destroyed) return;
          const dx = moveEv.clientX - startX;
          const dy = moveEv.clientY - startY;
          if (!isDragging && (dx * dx + dy * dy) >= 36) {
            isDragging = true;
            selectedNode = { side: side, id: id };
            syncNodeClasses();
          }
          if (!isDragging || !anchor) return;
          const bRect = boardEl.getBoundingClientRect();
          dragLine = {
            x1: anchor.x,
            y1: anchor.y,
            x2: moveEv.clientX - bRect.left,
            y2: moveEv.clientY - bRect.top
          };
          const targetHit = findOppositeTarget(moveEv.clientX, moveEv.clientY);
          if (activeDropEl !== (targetHit ? targetHit.el : null)) {
            clearDropTarget();
            if (targetHit) {
              activeDropEl = targetHit.el;
              activeDropEl.classList.add('is-drop-target');
            }
          }
          redrawSvg();
        }

        function cleanup() {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onCancel);
          clearDropTarget();
          dragLine = null;
          cleanupDragFn = null;
          redrawSvg();
        }

        function onUp(upEv) {
          const dragged = isDragging;
          const hit = dragged ? findOppositeTarget(upEv.clientX, upEv.clientY) : null;
          cleanup();
          if (destroyed || endPhase !== 'play') return;

          if (dragged) {
            if (hit) {
              attemptConnect(side, id, hit.side, hit.id);
            } else {
              selectedNode = null;
              syncNodeClasses();
            }
            return;
          }

          tapNode(side, id);
        }

        function onCancel() {
          cleanup();
          selectedNode = null;
          syncNodeClasses();
        }

        if (typeof cleanupDragFn === 'function') cleanupDragFn();
        cleanupDragFn = cleanup;
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onCancel);
      });
    }

    // Hiigeltäht kaardi taustal, nähtav pärast ühendamist.
    function big(label) { const m = /[A-Za-zÕÄÖÜŠŽõäöüšž]/.exec(label); return '<span class="pm-cn-big" data-l="' + (m ? m[0].toUpperCase() : 'K') + '" aria-hidden="true"></span>'; }

    function renderBoard() {
      const boardEl = containerEl.querySelector('[data-cn-board]');
      const subEl = containerEl.querySelector('[data-cn-sub]');
      const spec = ROUNDS[roundIdx] || ROUNDS[0];
      if (subEl) hint(spec.sub);
      containerEl.querySelectorAll('[data-cn-lvl]').forEach(function (btn) {
        const idx = Number(btn.getAttribute('data-cn-lvl'));
        btn.classList.toggle('is-active', idx === roundIdx);
        btn.classList.toggle('is-done', Boolean(completedRounds[idx]) && idx !== roundIdx);
      });
      if (!boardEl) return;
      boardEl.dataset.n = spec.pairs.length;
      boardEl.classList.toggle('is-dense', spec.pairs.length > 5);
      boardEl.classList.remove('is-entering'); void boardEl.offsetWidth; boardEl.classList.add('is-entering');

      const leftHtml = leftItems.map(function (item) {
        return (
          '<button type="button" class="pm-cn-node pm-cn-node--left" data-cn-node="left:' + item.id + '">' + big(item.leftLabel) +
            icon(item.leftIcon) +
            '<span class="pm-cn-lbl">' + escHtml(item.leftLabel) + '</span>' +
            '<span class="pm-cn-dot" aria-hidden="true"></span>' +
          '</button>'
        );
      }).join('');

      const rightHtml = rightItems.map(function (item) {
        return (
          '<button type="button" class="pm-cn-node pm-cn-node--right" data-cn-node="right:' + item.id + '">' + big(item.rightLabel) +
            '<span class="pm-cn-dot" aria-hidden="true"></span>' +
            '<span class="pm-cn-lbl">' + escHtml(item.rightLabel) + '</span>' +
            icon(item.rightIcon) +
          '</button>'
        );
      }).join('');

      boardEl.innerHTML =
        '<svg class="pm-cn-svg" data-cn-svg aria-hidden="true"></svg>' +
        '<div class="pm-cn-col">' + leftHtml + '</div>' +
        '<div class="pm-cn-col">' + rightHtml + '</div>';

      boardEl.querySelectorAll('[data-cn-node]').forEach(function (btn) {
        const parts = btn.getAttribute('data-cn-node').split(':');
        bindNodePointer(btn, parts[0], parts[1]);
      });

      syncNodeClasses();
    }

    function buildBoardRows() {
      const base = loadLeaderboard().filter(function (r) { return !r.isYou; });
      const merged = base.concat([{ name: savedName || 'Sina', score: score, timeSec: elapsedSec, isYou: true }]);
      merged.sort(function (a, b) {
        if (b.score !== a.score) return b.score - a.score;
        return (a.timeSec || 0) - (b.timeSec || 0);
      });
      return merged.slice(0, 5);
    }

    // Hajutatud tähed taustal (kliendi nimest või sõnast KINO).
    function noise() {
      const t = String(opts.letters || 'KINO').toUpperCase().replace(/[^A-ZÕÄÖÜŠŽ0-9]/g, '') || 'KINO';
      return '<div class="pm-cn-noise" aria-hidden="true">' + [[4, 14, -18], [33, 52, 12], [63, 4, -8], [94, 40, 20], [10, 92, 14], [58, 98, -22], [92, 104, 6]].map(function (p, i) { return '<b style="--x:' + p[0] + '%;--y:' + p[1] + '%;--r:' + p[2] + 'deg">' + t[i % t.length] + '</b>'; }).join('') + '</div>';
    }

    function renderEndOverlay() {
      if (destroyed) return;
      const boardEl = containerEl.querySelector('[data-cn-board]');
      const footEl = containerEl.querySelector('[data-cn-footer]');
      const endStage = containerEl.querySelector('[data-cn-end-stage]');
      if (!endStage) return;

      if (endPhase === 'play') {
        endStage.setAttribute('hidden', '');
        endStage.innerHTML = '';
        if (boardEl) boardEl.removeAttribute('hidden');
        if (footEl) footEl.removeAttribute('hidden');
        return;
      }

      if (boardEl) boardEl.setAttribute('hidden', '');
      if (footEl) footEl.setAttribute('hidden', '');
      endStage.removeAttribute('hidden');

      const res = buildResult();
      const timeStr = formatClock(elapsedSec);

      if (endPhase === 'win-score') {
        endStage.innerHTML =
          '<div class="pm-memo-end-card">' + icon('trophy') +
            '<h4 class="pm-memo-end-title">Kõik paarid ühendatud!</h4>' +
            '<div class="pm-memo-end-score">' + res.score + ' pt</div>' +
            '<div class="pm-memo-end-meta">' +
              '<span class="pm-memo-end-pill">' + ROUNDS.length + ' vooru</span>' +
              '<span class="pm-memo-end-pill">Paarid: ' + res.matches + '</span>' +
              '<span class="pm-memo-end-pill">Aeg: ' + timeStr + '</span>' +
            '</div>' +
            '<div class="pm-memo-end-actions">' +
              '<button type="button" class="pm-cn-cta" data-cn-to-board>Edetabel</button>' +
              '<button type="button" class="pm-cn-reset" data-cn-end-restart>Mängi uuesti</button>' +
            '</div>' +
          '</div>';

        const toBoard = endStage.querySelector('[data-cn-to-board]');
        if (toBoard) {
          toBoard.addEventListener('click', function () {
            endPhase = 'leaderboard';
            renderEndOverlay();
          });
        }
        const rest = endStage.querySelector('[data-cn-end-restart]');
        if (rest) rest.addEventListener('click', reset);
        return;
      }

      const rowsHtml = buildBoardRows().map(function (r, idx) {
        return (
          '<tr class="' + (r.isYou ? 'is-you' : '') + '">' +
            '<td>#' + (idx + 1) + '</td>' +
            '<td>' + escHtml(r.name) + (r.isYou ? ' (Sina)' : '') + '</td>' +
            '<td>' + r.score + ' pt</td>' +
            '<td>' + formatClock(r.timeSec) + '</td>' +
          '</tr>'
        );
      }).join('');

      endStage.innerHTML =
        '<div class="pm-memo-end-card">' +
          '<h4 class="pm-memo-end-title">Võitsid!</h4>' +
          '<div class="pm-memo-end-meta">' +
            '<span class="pm-memo-end-pill">' + res.score + ' pt</span>' +
            '<span class="pm-memo-end-pill">Aeg: ' + timeStr + '</span>' +
            '<span class="pm-memo-end-pill">Kood: ' + res.rewardCode + '</span>' +
          '</div>' +
          (!addedToBoard
            ? '<form class="pm-memo-lb-form" data-cn-lb-form>' +
                '<input type="text" class="pm-memo-lb-input" data-cn-lb-name value="' + escHtml(savedName) + '" placeholder="Sinu nimi" maxlength="24" aria-label="Sinu nimi" />' +
                '<button type="submit" class="pm-memo-lb-add">Lisa edetabelisse</button>' +
              '</form>'
            : '') +
          '<table class="pm-memo-lb-table" aria-label="Edetabel">' +
            '<thead><tr><th>Koht</th><th>Osaleja</th><th>Skoor</th><th>Aeg</th></tr></thead>' +
            '<tbody>' + rowsHtml + '</tbody>' +
          '</table>' +
          '<div class="pm-memo-end-actions">' +
            '<button type="button" class="pm-cn-reset" data-cn-end-restart>Mängi uuesti</button>' +
            '<button type="button" class="pm-cn-cta" data-cn-end-continue>Jätka</button>' +
          '</div>' +
        '</div>';

      const form = endStage.querySelector('[data-cn-lb-form]');
      if (form) {
        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          const input = form.querySelector('[data-cn-lb-name]');
          savedName = (input ? String(input.value || '').trim() : '') || 'Sina';
          addedToBoard = true;
          saveLeaderboard(buildBoardRows());
          renderEndOverlay();
        });
      }
      const rest = endStage.querySelector('[data-cn-end-restart]');
      if (rest) rest.addEventListener('click', reset);
      const cont = endStage.querySelector('[data-cn-end-continue]');
      if (cont) {
        cont.addEventListener('click', function () {
          clearTimers();
          const result = buildResult();
          if (typeof opts.onContinue === 'function') opts.onContinue(result);
          Core.emit(containerEl, 'continue', { module: 'connect-game', result: result });
        });
      }
    }

    function renderShell() {
      if (destroyed) return;
      const lvlBtnsHtml = ROUNDS.map(function (r, idx) {
        return '<button type="button" class="pm-cn-lvl-btn' + (idx === roundIdx ? ' is-active' : '') + '" data-cn-lvl="' + idx + '" aria-label="Voor ' + (idx + 1) + '">' + (idx + 1) + '</button>';
      }).join('');

      containerEl.innerHTML =
        '<div class="pm-cn-root">' + noise() +
          '<div class="gu-head">' +
            '<h3 class="gu-title">' + escHtml(opts.title || 'Ühenda paarid') + '</h3>' +
            '<span class="gu-stat"><span class="pm-kohuke-score-wrap" data-cn-score-wrap><strong data-cn-score>0 pt</strong></span><span data-cn-time>00:00</span></span>' +
          '</div>' +
          '<p class="gu-hint" data-cn-sub>' + escHtml(ROUNDS[roundIdx].sub) + '</p>' +
          '<div class="pm-cn-board" data-cn-board></div>' +
          '<div class="pm-memo-end-stage" data-cn-end-stage hidden></div>' +
          '<div class="pm-cn-foot" data-cn-footer>' +
            '<div class="gu-bar">' +
              '<div class="gu-seg pm-cn-strip" role="group" aria-label="Voor">' + lvlBtnsHtml + '</div>' +
              '<button type="button" class="gu-btn" data-cn-restart title="Uus mäng" aria-label="Uus mäng"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.500 12a7.500 7.500 0 1 1-2.200-5.300L19.500 9M19.500 4.500V9H15"/></svg><span>Uus</span></button>' +
            '</div>' +
            '<div class="gu-foot"><button type="button" class="gu-link" data-cn-continue>Vaata vormi</button></div>' +
          '</div>' +
        '</div>';

      containerEl.querySelectorAll('[data-cn-lvl]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (destroyed || endPhase !== 'play') return;
          const nextIdx = Number(btn.getAttribute('data-cn-lvl'));
          if (isNaN(nextIdx) || nextIdx < 0 || nextIdx >= ROUNDS.length) return;
          if (roundTimer) {
            clearTimeout(roundTimer);
            roundTimer = null;
          }
          if (typeof cleanupDragFn === 'function') cleanupDragFn();
          prepareRound(nextIdx);
          renderBoard();
        });
      });

      const contBtn = containerEl.querySelector('[data-cn-continue]');
      if (contBtn) {
        contBtn.addEventListener('click', function () {
          clearTimers();
          const res = buildResult();
          if (typeof opts.onContinue === 'function') opts.onContinue(res);
          Core.emit(containerEl, 'continue', { module: 'connect-game', result: res });
        });
      }

      const restBtn = containerEl.querySelector('[data-cn-restart]');
      if (restBtn) restBtn.addEventListener('click', reset);

      renderBoard();
    }

    function forceWin() {
      if (destroyed || endPhase !== 'play') return;
      clearTimers();
      prepareRound(ROUNDS.length - 1);
      renderBoard();
      ROUNDS[ROUNDS.length - 1].pairs.forEach(function (p) {
        matchedMap[p.id] = true;
      });
      totalMatches = Math.max(totalMatches, 25);
      elapsedSec = Math.max(elapsedSec, 28);
      score = Math.max(score, 2650);
      displayedScore = score;
      paintClock();
      syncNodeClasses();
      animateScoreRoll(score);
      Core.emit(containerEl, 'scorechange', { module: 'connect-game', score: score, delta: score }, opts.onScoreChange);
      Core.emit(containerEl, 'complete', buildResult(), opts.onComplete);
      transitionToEnd();
    }

    function reset() {
      if (destroyed) return;
      sessionSeq += 1;
      clearTimers();
      completedRounds = {};
      prepareRound(0);
      score = 0;
      displayedScore = 0;
      streak = 0;
      totalMatches = 0;
      mistakes = 0;
      roundStartTs = 0;
      elapsedSec = 0;
      endPhase = 'play';
      addedToBoard = false;
      renderShell();
      Core.emit(containerEl, 'scorechange', { module: 'connect-game', score: 0, delta: 0 }, opts.onScoreChange);
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      sessionSeq += 1;
      clearTimers();
      clearTimeout(freshTimer);
      clearTimeout(hintTimer);
      if (resizeHandler) {
        window.removeEventListener('resize', resizeHandler);
        resizeHandler = null;
      }
      if (containerEl) containerEl.innerHTML = '';
      Core.emit(containerEl, 'close', { module: 'connect-game' }, opts.onClose);
    }

    resizeHandler = function () {
      if (!destroyed && endPhase === 'play') redrawSvg();
    };
    window.addEventListener('resize', resizeHandler);


    prepareRound(0);
    renderShell();

    return {
      forceWin: forceWin,
      reset: reset,
      destroy: destroy,
      getState: function () { return buildResult(); }
    };
  }

  AdModules.ConnectGame = Object.freeze({
    mount: mount
  });
})(window);
