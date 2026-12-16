/**
 * AdModules.LockMazeGame: "Ava lukk". Neli seifiust üksteise taga, viimase taga on aare.
 * Igal uksel on pöörlevad kettad. Kui kõigi avad on üleval, jõuab lambi valgus läätseni ja uks avaneb.
 * Messingketas veab teist ketast kaasa. Seosed lähevad alati väljast sisse, nii on lukk alati lahendatav.
 * Liides: mount(container, options) -> { reset, destroy, forceWin, getState }.
 * options: title, mark (pilt suurel mündil), codePrefix, onScoreChange, onComplete, onContinue, onClose.
 * Pildid: assets/mangud/seif-*.webp, välimus: lockmaze-game.css.
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core;
  const esc = Core.escapeHtml;

  const STEPS = 8;
  const DEG = 360 / STEPS;
  const R_OUT = 172;
  const R_IN = 44;
  const HALF = 270;          // pool lava laiust samades ühikutes (raami pilt on 5,4 ühikut lai)
  // links: [vedav ketas, kaasa liikuv ketas, suund]. Ketas 0 on välimine.
  const LOCKS = [
    { rings: 3, links: [], hint: 'Keera kettaid, kuni valgus jõuab keskele' },
    { rings: 3, links: [[0, 1, 1]], hint: 'Messingketas veab teist kaasa' },
    { rings: 4, links: [[0, 2, -1]], hint: 'Messing veab nüüd vastassuunas. Alusta väljast' },
    { rings: 4, links: [[0, 1, 1], [1, 3, -1]], hint: 'Kaks messingketast. Liigu väljast sissepoole' }
  ];

  const mod = function (v) { return ((v % STEPS) + STEPS) % STEPS; };

  function soundIcon() {
    const on = !Core.Sound || Core.Sound.isEnabled();
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z' + (on ? 'M15.500 9a4.200 4.200 0 0 1 0 6M18.200 6.500a7.800 7.800 0 0 1 0 11' : 'M16 9.500l5 5M21 9.500l-5 5') + '"/></svg>';
  }

  // Juhuslik seis, kus ükski ketas ei ole algul paigas
  function scramble(n) {
    const out = [];
    for (let i = 0; i < n; i += 1) out.push(1 + Math.floor(Math.random() * (STEPS - 1)));
    return out;
  }

  function mount(target, options) {
    const host = Core.resolveContainer(target);
    if (!host) return null;

    const opts = options || {};
    const calm = Core.prefersReducedMotion();
    let dead = false;
    let lock = 0;
    let turn = [];           // ketaste asendid sammudes, ilma täisringi lõikamata
    let opening = false;
    let drag = null;
    let score = 0;
    let moves = 0;
    let started = 0;
    let lockStart = 0;
    let elapsed = 0;
    let completed = false;
    const timers = new Set();

    host.innerHTML =
      '<div class="lk-root' + (calm ? ' is-calm' : '') + '">' +
        '<header class="lk-head"><h3 class="lk-title">' + esc(opts.title || 'Ava lukk') + '</h3>' +
          '<span class="lk-score" aria-live="polite"><strong data-lk="score">0</strong> punkti</span>' +
          '<button type="button" class="lk-sound" data-lk="sound" aria-label="Heli" title="Heli">' + soundIcon() + '</button></header>' +
        '<div class="lk-info"><span class="lk-level" data-lk="level"></span><span class="lk-dots" aria-hidden="true">' + LOCKS.map(function () { return '<i></i>'; }).join('') + '</span></div>' +
        '<div class="lk-stage" data-lk="stage"><div class="lk-behind" data-lk="behind"></div><i class="lk-frame"></i><div class="lk-door" data-lk="door"></div><b class="lk-gain" data-lk="gain" aria-hidden="true"></b></div>' +
        '<p class="lk-hint" data-lk="hint" role="status"></p>' +
        '<div class="lk-over" data-lk="over" hidden></div>' +
      '</div>';

    const root = host.firstElementChild;
    const el = {};
    root.querySelectorAll('[data-lk]').forEach(function (n) { el[n.getAttribute('data-lk')] = n; });
    const dots = root.querySelectorAll('.lk-dots i');
    const sound = function (kind, streak) { if (Core.Sound) Core.Sound.play(kind, streak); };

    function later(fn, ms) {
      const id = setTimeout(function () {
        timers.delete(id);
        if (!dead) fn();
      }, calm ? Math.min(ms, 300) : ms);
      timers.add(id);
    }

    function clearTimers() {
      timers.forEach(clearTimeout);
      timers.clear();
    }

    function result() {
      return {
        module: 'lockmaze-game',
        boardSize: LOCKS.length,
        score: score,
        moves: moves,
        elapsedSec: elapsed,
        completed: completed,
        rewardCode: (opts.codePrefix || 'LUKK') + (score >= 1000 ? 25 : score >= 800 ? 15 : 10)
      };
    }

    const ringWidth = function (i) { return (R_OUT - R_IN) / LOCKS[i].rings; };
    const pct = function (units) { return (units / (HALF * 2) * 100).toFixed(3) + '%'; };

    // Ukse sisu. live: kettad on keeratavad, muidu on uks alles eelmise taga näha
    function doorHtml(i, live) {
      const L = LOCKS[i];
      const w = ringWidth(i);
      let rings = '';
      for (let k = 0; k < L.rings; k += 1) {
        const drives = L.links.some(function (l) { return l[0] === k; });
        const ro = (R_OUT - w * k) / 176 * 50;
        const ri = (R_OUT - w * (k + 1)) / 176 * 50;
        rings += '<div class="lk-ring lk-ring--' + (drives ? 'mess' : 'teras') + L.rings + '" data-lk-ring="' + k + '" style="--ro:' + ro.toFixed(2) + '%;--ri:' + ri.toFixed(2) + '%"' +
          (live ? ' tabindex="0" role="slider" aria-label="Ketas ' + (k + 1) + '" aria-valuemin="0" aria-valuemax="' + (STEPS - 1) + '"' : '') + '><i></i></div>';
      }
      return '<i class="lk-plate"></i><i class="lk-beam"></i><div class="lk-rings">' + rings + '<i class="lk-sheen"></i></div><i class="lk-lamp"></i><i class="lk-core"></i>';
    }

    function treasureHtml() {
      return '<i class="lk-treasure"></i>' + (opts.mark ? '<img class="lk-mark" src="' + esc(opts.mark) + '" alt="">' : '');
    }

    function paint(liveIdx, liveDeg) {
      const L = LOCKS[lock];
      const degs = turn.map(function (t) { return t * DEG; });
      if (liveIdx !== undefined) {
        degs[liveIdx] += liveDeg;
        L.links.forEach(function (l) { if (l[0] === liveIdx) degs[l[1]] += liveDeg * l[2]; });
      }
      let open = 0;
      let path = true;
      el.door.querySelectorAll('[data-lk-ring]').forEach(function (n, i) {
        n.firstChild.style.transform = 'rotate(' + degs[i] + 'deg)';
        n.setAttribute('aria-valuenow', String(mod(turn[i])));
        const off = Math.abs(((degs[i] + 180) % 360 + 360) % 360 - 180);
        if (path && off < 4) open += 1;
        else path = false;
      });
      el.door.classList.toggle('is-live', liveIdx !== undefined);
      el.door.style.setProperty('--beam', pct(open === L.rings ? R_OUT : ringWidth(lock) * open + 6));
      el.door.classList.toggle('is-lit', open === L.rings);
      el.door.setAttribute('data-open', String(open));
      return open;
    }

    function loadLock() {
      opening = false;
      drag = null;
      turn = scramble(LOCKS[lock].rings);
      lockStart = Date.now();
      el.stage.classList.add('is-cut');       // uus uks on kohe paigas, ilma tagurpidi animatsioonita
      el.stage.classList.remove('is-open');
      el.door.innerHTML = doorHtml(lock, true);
      el.behind.innerHTML = lock + 1 < LOCKS.length ? doorHtml(lock + 1, false) : treasureHtml();
      el.level.textContent = 'Uks ' + (lock + 1) + '/' + LOCKS.length;
      el.hint.textContent = LOCKS[lock].hint;
      dots.forEach(function (d, i) { d.className = i < lock ? 'is-done' : i === lock ? 'is-now' : ''; });
      paint();
      void el.stage.offsetWidth;
      el.stage.classList.remove('is-cut');
    }

    function rotate(i, steps) {
      if (dead || opening || completed) return;
      if (steps) {
        if (!started) { started = Date.now(); lockStart = started; }
        turn[i] += steps;
        LOCKS[lock].links.forEach(function (l) { if (l[0] === i) turn[l[1]] += steps * l[2]; });
        moves += 1;
      }
      const was = Number(el.door.getAttribute('data-open'));
      const open = paint();
      if (open === LOCKS[lock].rings && steps) openDoor();
      else if (steps) sound(open > was ? 'match' : 'flip', open);
    }

    function openDoor() {
      opening = true;
      const sec = Math.round((Date.now() - lockStart) / 1000);
      const gain = 200 + Math.max(0, 120 - sec * 4);
      const lastDoor = lock + 1 === LOCKS.length;
      el.hint.textContent = lastDoor ? 'Seif on lahti!' : 'Lahti! Aga selle taga on veel üks uks';
      later(function () {
        score += gain;
        el.score.textContent = String(score);
        el.gain.textContent = '+' + gain;
        el.gain.className = 'lk-gain';
        void el.gain.offsetWidth;
        el.gain.className = 'lk-gain is-on';
        Core.emit(host, 'scorechange', { module: 'lockmaze-game', score: score, delta: gain }, opts.onScoreChange);
        sound('win');
        dots[lock].className = 'is-done';
        el.stage.classList.add('is-open');
      }, 480);
      later(function () {
        if (lastDoor) finish();
        else {
          lock += 1;
          loadLock();
        }
      }, lastDoor ? 2700 : 1750);
    }

    function finish() {
      completed = true;
      elapsed = started ? Math.round((Date.now() - started) / 1000) : elapsed;
      const r = result();
      Core.emit(host, 'complete', r, opts.onComplete);
      el.over.hidden = false;
      el.over.innerHTML =
        '<div class="lk-card" role="dialog" aria-label="Tulemus"><h4>Seif on lahti</h4>' +
          '<p class="lk-card__stat"><strong>' + r.score + '</strong> punkti</p>' +
          '<p class="lk-card__meta">' + LOCKS.length + ' ust, aeg ' + Math.floor(elapsed / 60) + ':' + String(elapsed % 60).padStart(2, '0') + '</p>' +
          '<p class="lk-card__code">Sooduskood <strong>' + esc(r.rewardCode) + '</strong></p>' +
          '<div class="lk-card__actions"><button type="button" data-lk-go>Saada kood endale</button><button type="button" data-lk-again>Veel üks kord</button></div></div>';
      el.over.querySelector('button').focus({ preventScroll: true });
    }

    function reset() {
      if (dead) return;
      clearTimers();
      lock = 0;
      score = 0;
      moves = 0;
      started = 0;
      elapsed = 0;
      completed = false;
      el.score.textContent = '0';
      el.over.hidden = true;
      el.over.innerHTML = '';
      loadLock();
    }

    function forceWin() {
      if (dead || completed) return;
      clearTimers();
      const delta = Math.max(0, 1120 - score);
      score += delta;
      el.score.textContent = String(score);
      Core.emit(host, 'scorechange', { module: 'lockmaze-game', score: score, delta: delta }, opts.onScoreChange);
      finish();
    }

    function polar(ev) {
      const r = el.stage.getBoundingClientRect();
      const x = (ev.clientX - r.left) / r.width * HALF * 2 - HALF;
      const y = (ev.clientY - r.top) / r.height * HALF * 2 - HALF;
      return { r: Math.hypot(x, y), a: Math.atan2(y, x) * 180 / Math.PI };
    }

    function onDown(ev) {
      if (opening || completed || drag || ev.button > 0) return;
      const q = polar(ev);
      if (q.r > R_OUT + 14 || q.r < R_IN) return;
      ev.preventDefault();
      drag = { id: ev.pointerId, i: Math.max(0, Math.min(LOCKS[lock].rings - 1, Math.floor((R_OUT - q.r) / ringWidth(lock)))), last: q.a, sum: 0, tick: 0 };
      try { el.stage.setPointerCapture(ev.pointerId); } catch (_) {}
    }

    function onMove(ev) {
      if (!drag || drag.id !== ev.pointerId) return;
      const a = polar(ev).a;
      drag.sum += ((a - drag.last + 540) % 360) - 180;
      drag.last = a;
      if (Math.abs(drag.sum) < 4) return;
      // Ketas "naksub" asendite juures kergelt kinni
      const n = Math.round(drag.sum / DEG);
      const rest = drag.sum - n * DEG;
      paint(drag.i, n * DEG + (Math.abs(rest) < 7 ? rest * .25 : rest - Math.sign(rest) * 5.25 * (1 - (Math.abs(rest) - 7) / 15.5)));
      if (n !== drag.tick) {
        drag.tick = n;
        sound('flip');
        if (navigator.vibrate && ev.pointerType === 'touch') { try { navigator.vibrate(8); } catch (_) {} }
      }
    }

    function onUp(ev) {
      if (!drag || drag.id !== ev.pointerId) return;
      const d = drag;
      drag = null;
      if (ev.type === 'pointercancel') { paint(); return; }
      rotate(d.i, Math.abs(d.sum) < 4 ? 1 : Math.round(d.sum / DEG));   // puudutus = üks samm edasi
    }

    function onKey(ev) {
      const ring = ev.target.closest('[data-lk-ring]');
      const step = { ArrowRight: 1, ArrowUp: 1, Enter: 1, ' ': 1, ArrowLeft: -1, ArrowDown: -1 }[ev.key];
      if (!ring || !step) return;
      ev.preventDefault();
      rotate(Number(ring.getAttribute('data-lk-ring')), step);
    }

    function onClick(ev) {
      if (ev.target.closest('[data-lk="sound"]')) {
        if (Core.Sound) Core.Sound.toggle();
        el.sound.innerHTML = soundIcon();
      } else if (ev.target.closest('[data-lk-again]')) {
        reset();
      } else if (ev.target.closest('[data-lk-go]')) {
        const r = result();
        if (typeof opts.onContinue === 'function') opts.onContinue(r);
        Core.emit(host, 'continue', { module: 'lockmaze-game', result: r });
      }
    }

    el.stage.addEventListener('pointerdown', onDown);
    el.stage.addEventListener('pointermove', onMove);
    el.stage.addEventListener('pointerup', onUp);
    el.stage.addEventListener('pointercancel', onUp);
    el.door.addEventListener('keydown', onKey);
    root.addEventListener('click', onClick);
    loadLock();

    return {
      reset: reset,
      forceWin: forceWin,
      getState: result,
      destroy: function () {
        if (dead) return;
        dead = true;
        clearTimers();
        host.innerHTML = '';
        Core.emit(host, 'close', { module: 'lockmaze-game' }, opts.onClose);
      }
    };
  }

  AdModules.LockMazeGame = Object.freeze({ mount: mount });
})(window);
