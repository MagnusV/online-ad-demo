/**
 * AdModules.LockMazeGame — "Ava lukk".
 * Luku sees on pöörlevad kettad nagu päris ketaslukus. Kui kõigi sälgud on üleval kohakuti, vajub riiv alla ja lukk avaneb.
 * Kolm lukku: 1) kolm vaba ketast, 2) üks ketas veab teist kaasa, 3) neli ketast ja kaks seost.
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

  const STEPS = 8;              // ketta asendeid täisringis
  const DEG = 360 / STEPS;
  const CX = 200, CY = 322, R_OUT = 172, R_IN = 44;
  // links: [vedav ketas, kaasa liikuv ketas, suund]. Ketas 0 on välimine. Seosed lähevad alati väljast sisse, nii on lukk alati lahendatav.
  const LOCKS = Object.freeze([
    { rings: 3, links: [], hint: 'Keera kettaid, kuni kõik avad on üleval' },
    { rings: 3, links: [[0, 1, 1]], hint: 'Välimine ketas veab järgmist kaasa' },
    { rings: 4, links: [[0, 1, 1], [1, 2, -1]], hint: 'Kaks ketast veavad teisi kaasa. Alusta väljast' }
  ]);

  const LB_KEY = 'ad_lockmaze_lb_v1';
  const DEFAULT_LB = Object.freeze([
    { name: 'Mihkel A.', score: 940, timeSec: 12 },
    { name: 'Kärt V.', score: 860, timeSec: 17 },
    { name: 'Romet K.', score: 790, timeSec: 22 },
    { name: 'Sandra L.', score: 710, timeSec: 29 },
    { name: 'Oskar T.', score: 630, timeSec: 36 }
  ]);

  function escHtml(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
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

  function scramble(n) {
    const out = [];
    for (let i = 0; i < n; i += 1) out.push(1 + Math.floor(Math.random() * (STEPS - 1)));
    return out;
  }

  function mod(v) { return ((v % STEPS) + STEPS) % STEPS; }

  function polar(r, deg) {
    const a = (deg - 90) * Math.PI / 180;
    return (CX + r * Math.cos(a)).toFixed(2) + ' ' + (CY + r * Math.sin(a)).toFixed(2);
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

    const palette = ['#f3c46b', '#d99b38', '#1d4ed8', '#38bdf8', '#22c55e', '#fffbeb'];
    const items = [];
    for (let i = 0; i < 44; i += 1) {
      items.push({
        x: Math.random() * canvas.width,
        y: -20 - Math.random() * canvas.height * 0.4,
        vx: (Math.random() - 0.5) * 2.2,
        vy: 2.3 + Math.random() * 3.2,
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
    const panelHost = containerEl.closest ? containerEl.closest('.pm-gm-panel--lockmaze') : null;
    let lockIdx = 0;
    let pos = scramble(LOCKS[0].rings);   // iga ketta asend, 0 = ava üleval
    let turn = pos.slice();               // sama, aga ilma täisringi lõikamata, et pööre ei hüppaks tagasi
    let opening = false;
    let lockStart = 0;
    let drag = null;
    let score = 0;
    let displayedScore = 0;
    let moves = 0;
    let roundStartTs = 0;
    let elapsedSec = 0;
    let endPhase = 'play'; // 'play' | 'win-score' | 'leaderboard'
    let savedName = '';
    let addedToBoard = false;
    let clockId = null;
    let scoreRafId = null;
    let winTimer = null;
    let stopConfettiFn = null;
    let sessionSeq = 0;
    let destroyed = false;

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
      if (winTimer) {
        clearTimeout(winTimer);
        winTimer = null;
      }
      if (typeof stopConfettiFn === 'function') {
        stopConfettiFn();
        stopConfettiFn = null;
      }
    }

    function paintClock() {
      const el = containerEl.querySelector('[data-lmz-time]');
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
      const el = containerEl.querySelector('[data-lmz-score]');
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
      const wrap = containerEl.querySelector('[data-lmz-score-wrap]');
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
      const code = score >= 820 ? 'LUKK25' : (score >= 600 ? 'LUKK15' : 'LUKK10');
      return {
        module: 'lockmaze-game',
        boardSize: LOCKS.length,
        score: score,
        moves: moves,
        elapsedSec: elapsedSec,
        completed: endPhase !== 'play',
        rewardCode: code
      };
    }

    function transitionToEnd() {
      if (destroyed) return;
      stopClock();
      const gridEl = containerEl.querySelector('[data-lmz-grid]');
      const footEl = containerEl.querySelector('[data-lmz-footer]');
      if (gridEl) gridEl.classList.add('is-exiting-to-end');
      if (footEl) footEl.classList.add('is-exiting-to-end');

      if (typeof stopConfettiFn === 'function') stopConfettiFn();
      stopConfettiFn = spawnConfetti(panelHost || containerEl);

      const sid = sessionSeq;
      if (winTimer) clearTimeout(winTimer);
      winTimer = setTimeout(function () {
        winTimer = null;
        if (destroyed || sid !== sessionSeq) return;
        if (gridEl) gridEl.classList.remove('is-exiting-to-end');
        if (footEl) footEl.classList.remove('is-exiting-to-end');
        endPhase = 'win-score';
        renderEndOverlay();
      }, 250);
    }

    function ringWidth() { return (R_OUT - R_IN) / LOCKS[lockIdx].rings; }

    function paintRings(liveIdx, liveDeg) {
      const links = LOCKS[lockIdx].links;
      containerEl.querySelectorAll('[data-lmz-ring]').forEach(function (g) {
        const i = Number(g.getAttribute('data-lmz-ring'));
        let deg = turn[i] * DEG;
        if (liveIdx === i) deg += liveDeg;
        links.forEach(function (l) { if (liveIdx === l[0] && l[1] === i) deg += liveDeg * l[2]; });
        g.style.transform = 'rotate(' + deg + 'deg)';
        g.classList.toggle('is-live', liveIdx !== undefined);
        g.classList.toggle('is-set', liveIdx === undefined && pos[i] === 0);
      });
    }

    function rotateRing(i, steps) {
      if (destroyed || endPhase !== 'play' || opening || !steps) { paintRings(); return; }
      startClockIfNeeded();
      turn[i] += steps;
      LOCKS[lockIdx].links.forEach(function (l) { if (l[0] === i) turn[l[1]] += steps * l[2]; });
      pos = turn.map(mod);
      moves += 1;
      paintRings();
      if (pos.every(function (v) { return v === 0; })) openLock();
    }

    function openLock() {
      opening = true;
      const sec = Math.max(0, Math.round((Date.now() - lockStart) / 1000));
      const delta = 200 + Math.max(0, 120 - sec * 4);
      score += delta;
      spawnFloat(delta);
      animateScoreRoll(score);
      Core.emit(containerEl, 'scorechange', { module: 'lockmaze-game', score: score, delta: delta }, opts.onScoreChange);
      const stage = containerEl.querySelector('[data-lmz-grid]');
      const sid = sessionSeq;
      setTimeout(function () { if (!destroyed && sid === sessionSeq && stage) stage.classList.add('is-open'); }, 260);
      if (winTimer) clearTimeout(winTimer);
      winTimer = setTimeout(function () {
        winTimer = null;
        if (destroyed || sid !== sessionSeq) return;
        if (lockIdx + 1 < LOCKS.length) {
          lockIdx += 1;
          loadLock();
          return;
        }
        stopClock();
        endPhase = 'win-score';
        Core.emit(containerEl, 'complete', buildResult(), opts.onComplete);
        endPhase = 'play';
        transitionToEnd();
      }, 1500);
    }

    function loadLock() {
      pos = scramble(LOCKS[lockIdx].rings);
      turn = pos.slice();
      opening = false;
      drag = null;
      lockStart = Date.now();
      renderLock();
    }

    // Ketas = peaaegu täisring, mille ülaosas on ava. Ava laius on igal kettal sama, nii moodustub neist sirge kanal.
    function ringSvg(i) {
      const w = ringWidth(), r = R_OUT - w * (i + 0.5), gap = Math.asin(19 / r) * 180 / Math.PI;
      const arc = 'M' + polar(r, gap) + 'A' + r + ' ' + r + ' 0 1 1 ' + polar(r, 360 - gap);
      let marks = '';
      for (let k = 1; k < STEPS * 3; k += 1) {
        const a = k * DEG / 3;
        if (a > gap + 5 && a < 355 - gap) marks += 'M' + polar(r - w * 0.14, a) + 'L' + polar(r + w * 0.14, a);
      }
      return '<g class="pm-lmz-ring" data-lmz-ring="' + i + '" tabindex="0" role="slider" aria-label="Ketas ' + (i + 1) + '" aria-valuemin="0" aria-valuemax="7" aria-valuenow="' + pos[i] + '">' +
        '<path class="pm-lmz-ring__edge" d="' + arc + '" stroke-width="' + (w - 3) + '"/>' +
        '<path class="pm-lmz-ring__face" d="' + arc + '" stroke-width="' + (w - 8) + '"/>' +
        '<path class="pm-lmz-ring__marks" d="' + marks + '"/></g>';
    }

    function renderLock() {
      const stage = containerEl.querySelector('[data-lmz-grid]');
      if (!stage) return;
      let rings = '';
      for (let i = 0; i < LOCKS[lockIdx].rings; i += 1) rings += ringSvg(i);
      stage.classList.remove('is-open');
      stage.innerHTML =
        '<svg class="pm-lmz-svg" viewBox="0 0 400 524" role="group" aria-label="Lukk">' +
          '<g class="pm-lmz-shackle"><path d="M108 190V108a92 92 0 0 1 184 0v82"/><path class="pm-lmz-shackle__light" d="M101 180V108a99 99 0 0 1 60-91"/></g>' +
          '<rect class="pm-lmz-body" x="6" y="128" width="388" height="390" rx="72"/>' +
          '<circle class="pm-lmz-well" cx="' + CX + '" cy="' + CY + '" r="' + (R_OUT + 3) + '"/>' +
          rings +
          '<g class="pm-lmz-core"><circle cx="' + CX + '" cy="' + CY + '" r="' + (R_IN - 5) + '"/><path d="M200 306a11 11 0 0 1 6 20l4 17h-20l4-17a11 11 0 0 1 6-20z"/></g>' +
          '<rect class="pm-lmz-bolt" x="186" y="112" width="28" height="44" rx="9"/>' +
        '</svg>';
      const hint = containerEl.querySelector('[data-lmz-hint]');
      if (hint) hint.textContent = LOCKS[lockIdx].hint;
      const lvl = containerEl.querySelector('[data-lmz-level]');
      if (lvl) lvl.textContent = 'Lukk ' + (lockIdx + 1) + '/' + LOCKS.length;
      containerEl.querySelectorAll('[data-lmz-dot]').forEach(function (d, i) {
        d.classList.toggle('is-done', i < lockIdx);
        d.classList.toggle('is-current', i === lockIdx);
      });
      bindLock(stage.querySelector('svg'));
      paintRings();
    }

    function bindLock(svg) {
      function at(ev) {
        const m = svg.getScreenCTM();
        const x = (ev.clientX - m.e) / m.a - CX, y = (ev.clientY - m.f) / m.d - CY;
        return { r: Math.hypot(x, y), a: Math.atan2(y, x) * 180 / Math.PI };
      }
      svg.addEventListener('pointerdown', function (ev) {
        if (opening || endPhase !== 'play' || drag) return;
        const q = at(ev);
        if (q.r > R_OUT + 8 || q.r < R_IN) return;
        ev.preventDefault();
        drag = { i: Math.max(0, Math.min(LOCKS[lockIdx].rings - 1, Math.floor((R_OUT - q.r) / ringWidth()))), last: q.a, sum: 0, id: ev.pointerId };
        try { svg.setPointerCapture(ev.pointerId); } catch (_) {}
      });
      svg.addEventListener('pointermove', function (ev) {
        if (!drag || drag.id !== ev.pointerId) return;
        const a = at(ev).a;
        let d = a - drag.last;
        if (d > 180) d -= 360;
        if (d < -180) d += 360;
        drag.sum += d;
        drag.last = a;
        if (Math.abs(drag.sum) > 4) paintRings(drag.i, drag.sum);
      });
      function end(ev) {
        if (!drag || drag.id !== ev.pointerId) return;
        const g = drag;
        drag = null;
        if (ev.type === 'pointercancel') { paintRings(); return; }
        rotateRing(g.i, Math.abs(g.sum) <= 4 ? 1 : Math.round(g.sum / DEG));   // puudutus = üks samm edasi
      }
      svg.addEventListener('pointerup', end);
      svg.addEventListener('pointercancel', end);
      svg.querySelectorAll('[data-lmz-ring]').forEach(function (g) {
        g.addEventListener('keydown', function (ev) {
          const step = { ArrowRight: 1, ArrowUp: 1, Enter: 1, ' ': 1, ArrowLeft: -1, ArrowDown: -1 }[ev.key];
          if (!step) return;
          ev.preventDefault();
          rotateRing(Number(g.getAttribute('data-lmz-ring')), step);
        });
      });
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

    function renderEndOverlay() {
      if (destroyed) return;
      const gridEl = containerEl.querySelector('[data-lmz-grid]');
      const footEl = containerEl.querySelector('[data-lmz-footer]');
      const endStage = containerEl.querySelector('[data-lmz-end-stage]');
      if (!endStage) return;

      if (endPhase === 'play') {
        endStage.setAttribute('hidden', '');
        endStage.innerHTML = '';
        if (gridEl) gridEl.removeAttribute('hidden');
        if (footEl) footEl.removeAttribute('hidden');
        return;
      }

      if (gridEl) gridEl.setAttribute('hidden', '');
      if (footEl) footEl.setAttribute('hidden', '');
      endStage.removeAttribute('hidden');

      const res = buildResult();
      const timeStr = formatClock(elapsedSec);

      if (endPhase === 'win-score') {
        endStage.innerHTML =
          '<div class="pm-memo-end-card">' +
            '<h4 class="pm-memo-end-title">Kõik lukud lahti!</h4>' +
            '<div class="pm-memo-end-score">' + res.score + ' pt</div>' +
            '<div class="pm-memo-end-meta">' +
              '<span class="pm-memo-end-pill">Käigud: ' + res.moves + '</span>' +
              '<span class="pm-memo-end-pill">Aeg: ' + timeStr + '</span>' +
            '</div>' +
            '<div class="pm-memo-end-actions">' +
              '<button type="button" class="pm-lmz-cta" data-lmz-to-board>Edetabel</button>' +
              '<button type="button" class="pm-lmz-reset" data-lmz-end-restart>Mängi uuesti</button>' +
            '</div>' +
          '</div>';

        const toBoard = endStage.querySelector('[data-lmz-to-board]');
        if (toBoard) {
          toBoard.addEventListener('click', function () {
            endPhase = 'leaderboard';
            renderEndOverlay();
          });
        }
        const rest = endStage.querySelector('[data-lmz-end-restart]');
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
            ? '<form class="pm-memo-lb-form" data-lmz-lb-form>' +
                '<input type="text" class="pm-memo-lb-input" data-lmz-lb-name value="' + escHtml(savedName) + '" placeholder="Sinu nimi" maxlength="24" aria-label="Sinu nimi" />' +
                '<button type="submit" class="pm-memo-lb-add">Lisa edetabelisse</button>' +
              '</form>'
            : '') +
          '<table class="pm-memo-lb-table" aria-label="Edetabel">' +
            '<thead><tr><th>Koht</th><th>Osaleja</th><th>Skoor</th><th>Aeg</th></tr></thead>' +
            '<tbody>' + rowsHtml + '</tbody>' +
          '</table>' +
          '<div class="pm-memo-end-actions">' +
            '<button type="button" class="pm-lmz-reset" data-lmz-end-restart>Mängi uuesti</button>' +
            '<button type="button" class="pm-lmz-cta" data-lmz-end-continue>Jätka</button>' +
          '</div>' +
        '</div>';

      const form = endStage.querySelector('[data-lmz-lb-form]');
      if (form) {
        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          const input = form.querySelector('[data-lmz-lb-name]');
          savedName = (input ? String(input.value || '').trim() : '') || 'Sina';
          addedToBoard = true;
          saveLeaderboard(buildBoardRows());
          renderEndOverlay();
        });
      }
      const rest = endStage.querySelector('[data-lmz-end-restart]');
      if (rest) rest.addEventListener('click', reset);
      const cont = endStage.querySelector('[data-lmz-end-continue]');
      if (cont) {
        cont.addEventListener('click', function () {
          clearTimers();
          const result = buildResult();
          if (typeof opts.onContinue === 'function') opts.onContinue(result);
          Core.emit(containerEl, 'continue', { module: 'lockmaze-game', result: result });
        });
      }
    }

    function renderShell() {
      if (destroyed) return;
      containerEl.innerHTML =
        '<div class="pm-lmz-root">' +
          '<div class="gu-head">' +
            '<h3 class="gu-title">' + escHtml(opts.title || 'Ava lukk') + '</h3>' +
            '<span class="gu-stat"><span class="pm-kohuke-score-wrap" data-lmz-score-wrap><strong data-lmz-score>0 pt</strong></span><span data-lmz-time>00:00</span></span>' +
          '</div>' +
          '<div class="gu-progress"><span data-lmz-level></span><div>' + LOCKS.map(function () { return '<i data-lmz-dot></i>'; }).join('') + '</div></div>' +
          '<p class="gu-hint" data-lmz-hint></p>' +
          '<div class="pm-lmz-grid" data-lmz-grid></div>' +
          '<div class="pm-memo-end-stage" data-lmz-end-stage hidden></div>' +
          '<div class="gu-foot" data-lmz-footer>' +
            '<button type="button" class="gu-link" data-lmz-restart>Alusta uuesti</button>' +
            '<button type="button" class="gu-link" data-lmz-continue>Vaata vormi</button>' +
          '</div>' +
        '</div>';

      const contBtn = containerEl.querySelector('[data-lmz-continue]');
      if (contBtn) {
        contBtn.addEventListener('click', function () {
          clearTimers();
          const res = buildResult();
          if (typeof opts.onContinue === 'function') opts.onContinue(res);
          Core.emit(containerEl, 'continue', { module: 'lockmaze-game', result: res });
        });
      }

      const restBtn = containerEl.querySelector('[data-lmz-restart]');
      if (restBtn) restBtn.addEventListener('click', reset);

      loadLock();
    }

    function forceWin() {
      if (destroyed || endPhase !== 'play') return;
      clearTimers();
      turn = turn.map(function () { return 0; });
      pos = turn.slice();
      opening = true;
      moves = Math.max(moves, 12);
      elapsedSec = Math.max(elapsedSec, 14);
      score = Math.max(score, 880);
      displayedScore = score;
      paintClock();
      paintRings();
      Core.emit(containerEl, 'scorechange', { module: 'lockmaze-game', score: score, delta: score }, opts.onScoreChange);
      Core.emit(containerEl, 'complete', buildResult(), opts.onComplete);
      transitionToEnd();
    }

    function reset() {
      if (destroyed) return;
      sessionSeq += 1;
      clearTimers();
      lockIdx = 0;
      score = 0;
      displayedScore = 0;
      moves = 0;
      roundStartTs = 0;
      elapsedSec = 0;
      endPhase = 'play';
      addedToBoard = false;
      renderShell();
      Core.emit(containerEl, 'scorechange', { module: 'lockmaze-game', score: 0, delta: 0 }, opts.onScoreChange);
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      sessionSeq += 1;
      clearTimers();
      if (containerEl) containerEl.innerHTML = '';
      Core.emit(containerEl, 'close', { module: 'lockmaze-game' }, opts.onClose);
    }

    renderShell();

    return {
      forceWin: forceWin,
      reset: reset,
      destroy: destroy,
      getState: function () { return buildResult(); }
    };
  }

  AdModules.LockMazeGame = Object.freeze({
    mount: mount
  });
})(window);
