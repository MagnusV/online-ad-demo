/**
 * AdModules.LockMazeGame: "Ava lukk". Neli seifiust üksteise taga, viimase taga on aare.
 * Igal uksel on pöörlevad kettad. Kui kõigi avad on üleval, jõuab lambi valgus läätseni ja uks avaneb.
 * Messingketas veab teist ketast kaasa. Raskematel ustel veavad kaks ketast teineteist, siis loeb käikude järjekord.
 * Algseis valitakse lahendatud seisust tagasi arvutades (solveMap), nii on lukk alati lahendatav ja parim käikude arv teada.
 * Käik = ühe ketta keeramine. Sama ketta järjestikused keeramised on üks käik. Limiidi piires avatud uks on "täpne".
 * Liides: mount(container, options) -> { reset, destroy, forceWin, getState }.
 * options: title, mark (pilt suurel mündil), codePrefix, onScoreChange, onComplete, onContinue, onClose,
 *   doors (2 kuni 4), difficulty ('lihtne' | 'keskmine' | 'raske'), messages (sõnum iga ukse taga, viimane on pakkumine),
 *   codeValues ([nõrk, keskmine, parim] soodustus: parim, kui kõik uksed on täpsed, keskmine, kui üks uks läks üle limiidi).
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
  // links: [vedav ketas, kaasa liikuv ketas, suund]. Ketas 0 on välimine. par: lubatud parim käikude arv algseisus.
  const LOCKS = {
    free3: { rings: 3, links: [], par: [3, 3], hint: 'Keera kettaid, kuni valgus jõuab keskele' },
    pull3: { rings: 3, links: [[0, 1, 1]], par: [3, 3], hint: 'Messingketas veab teist kaasa' },
    inside4: { rings: 4, links: [[2, 0, -1]], par: [3, 4], hint: 'Messing on nüüd sees ja veab välimist ketast. Mõtle, millest alustada' },
    chain4: { rings: 4, links: [[0, 1, 1], [1, 3, -1]], par: [3, 4], hint: 'Kaks messingketast. Vale järjekord rikub eelmise töö' },
    pair3: { rings: 3, links: [[0, 1, 1], [1, 0, -1]], par: [3, 3], hint: 'Kaks messingketast veavad teineteist. Vaata, mis kaasa liigub' },
    pair4: { rings: 4, links: [[0, 1, 1], [1, 0, -1], [2, 3, 1]], par: [4, 4], hint: 'Välimised kettad veavad teineteist. Käike on vähe, mõtle ette' }
  };
  // slack: mitu käiku üle parima mahub veel limiiti
  const LEVELS = {
    lihtne: { locks: ['free3', 'pull3', 'inside4', 'chain4'], slack: 1 },
    keskmine: { locks: ['free3', 'pull3', 'inside4', 'pair4'], slack: 1 },
    raske: { locks: ['pull3', 'chain4', 'pair3', 'pair4'], slack: 1 }
  };
  const MESSAGES = ['Kontohaldus 0 € kuus', 'Kaardimaksed teenustasuta', 'Hoiused on tagatud', 'Liitumispakkumine: kolm esimest kuud tasuta'];
  const RING_NAMES = { 3: ['välimist', 'keskmist', 'sisemist'], 4: ['välimist', 'teist', 'kolmandat', 'sisemist'] };

  const mod = function (v) { return ((v % STEPS) + STEPS) % STEPS; };

  // Üks käik: ketas i liigub n sammu, seotud kettad liiguvad kaasa
  function applyMove(L, state, i, n) {
    const out = state.slice();
    out[i] += n;
    L.links.forEach(function (l) { if (l[0] === i) out[l[1]] += n * l[2]; });
    return out;
  }

  const keyOf = function (state) { return state.reduce(function (k, v) { return k * STEPS + mod(v); }, 0); };

  // Iga seisu kaugus lahendusest käikudes (laiuti otsing lahendatud seisust). -1: seisu ei saa lahendada.
  function solveMap(L) {
    if (L.map) return L.map;
    const size = Math.pow(STEPS, L.rings);
    const dist = new Int8Array(size).fill(-1);
    const states = new Array(size);
    let queue = [new Array(L.rings).fill(0)];
    dist[0] = 0;
    states[0] = queue[0];
    while (queue.length) {
      const next = [];
      queue.forEach(function (st) {
        const d = dist[keyOf(st)];
        for (let i = 0; i < L.rings; i += 1) {
          for (let n = 1; n < STEPS; n += 1) {
            const to = applyMove(L, st, i, n).map(mod);
            const k = keyOf(to);
            if (dist[k] < 0) { dist[k] = d + 1; states[k] = to; next.push(to); }
          }
        }
      });
      queue = next;
    }
    L.map = { dist: dist, states: states };
    return L.map;
  }

  // Parim järgmine käik antud seisust: { ring, steps } (steps -3 kuni 4), lahendatud seisus null
  function bestMove(L, state) {
    const dist = solveMap(L).dist;
    const d = dist[keyOf(state)];
    if (d <= 0) return null;
    for (let i = 0; i < L.rings; i += 1) {
      for (let n = 1; n < STEPS; n += 1) {
        if (dist[keyOf(applyMove(L, state, i, n))] === d - 1) return { ring: i, steps: n > STEPS / 2 ? n - STEPS : n };
      }
    }
    return null;
  }

  function soundIcon() {
    const on = !Core.Sound || Core.Sound.isEnabled();
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z' + (on ? 'M15.500 9a4.200 4.200 0 0 1 0 6M18.200 6.500a7.800 7.800 0 0 1 0 11' : 'M16 9.500l5 5M21 9.500l-5 5') + '"/></svg>';
  }

  // Juhuslik lahendatav algseis: välimine ketas on vale (valgus ei paista) ja parim käikude arv on vahemikus L.par
  function scramble(L) {
    const map = solveMap(L);
    const pool = [];
    map.states.forEach(function (st, k) {
      if (st && st[0] !== 0 && map.dist[k] >= L.par[0] && map.dist[k] <= L.par[1]) pool.push(k);
    });
    const k = pool[Math.floor(Math.random() * pool.length)];
    return { turn: map.states[k].slice(), par: map.dist[k] };
  }

  function mount(target, options) {
    const host = Core.resolveContainer(target);
    if (!host) return null;

    const opts = options || {};
    const calm = Core.prefersReducedMotion();
    let dead = false;
    const level = LEVELS[opts.difficulty] || LEVELS.keskmine;
    const doorCount = Math.max(2, Math.min(4, Math.round(Number(opts.doors)) || 4));
    const SEQ = (doorCount === 2 ? [0, 3] : doorCount === 3 ? [0, 1, 3] : [0, 1, 2, 3]).map(function (i) { return LOCKS[level.locks[i]]; });
    const messages = Array.isArray(opts.messages) ? opts.messages : MESSAGES;
    // Viimase ukse taga on alati pakkumine ehk loendi viimane sõnum
    const messageFor = function (i) { return String((i + 1 === SEQ.length ? messages[messages.length - 1] : messages[i]) || ''); };
    const codeValues = Array.isArray(opts.codeValues) && opts.codeValues.length === 3 ? opts.codeValues : [10, 15, 25];
    let lock = 0;
    let turn = [];           // ketaste asendid sammudes, ilma täisringi lõikamata
    let limit = 0;           // käigulimiit sellel uksel
    let lockMoves = 0;
    let lastRing = -1;
    let precise = 0;         // limiidi piires avatud uksed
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
        '<div class="lk-info"><span class="lk-level" data-lk="level"></span><span class="lk-dots" aria-hidden="true">' + SEQ.map(function () { return '<i></i>'; }).join('') + '</span><span class="lk-moves" data-lk="moves"></span></div>' +
        '<div class="lk-stage" data-lk="stage"><div class="lk-behind" data-lk="behind"></div><i class="lk-frame"></i><div class="lk-door" data-lk="door"></div><b class="lk-gain" data-lk="gain" aria-hidden="true"></b></div>' +
        '<p class="lk-hint" data-lk="hint" role="status"></p>' +
        '<div class="lk-over" data-lk="over" hidden></div>' +
      '</div>';

    const root = host.firstElementChild;
    const el = {};
    root.querySelectorAll('[data-lk]').forEach(function (n) { el[n.getAttribute('data-lk')] = n; });
    const dots = root.querySelectorAll('.lk-dots i');
    const sound = function (kind, streak) { if (Core.Sound) Core.Sound.play(kind, streak); };

    // keep: ka rahulikus režiimis jääb aega sõnum läbi lugeda
    function later(fn, ms, keep) {
      const id = setTimeout(function () {
        timers.delete(id);
        if (!dead) fn();
      }, calm ? Math.min(ms, keep ? 1800 : 300) : ms);
      timers.add(id);
    }

    function clearTimers() {
      timers.forEach(clearTimeout);
      timers.clear();
    }

    function result() {
      return {
        module: 'lockmaze-game',
        boardSize: SEQ.length,
        score: score,
        moves: moves,
        precise: precise,
        elapsedSec: elapsed,
        completed: completed,
        rewardCode: (opts.codePrefix || 'LUKK') + codeValues[precise >= SEQ.length ? 2 : precise >= SEQ.length - 1 ? 1 : 0]
      };
    }

    const ringWidth = function (i) { return (R_OUT - R_IN) / SEQ[i].rings; };
    const pct = function (units) { return (units / (HALF * 2) * 100).toFixed(3) + '%'; };

    // Ukse sisu. live: kettad on keeratavad, muidu on uks alles eelmise taga näha
    function doorHtml(i, live) {
      const L = SEQ[i];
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
      const L = SEQ[lock];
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
      const start = scramble(SEQ[lock]);
      turn = start.turn;
      limit = start.par + level.slack;
      lockMoves = 0;
      lastRing = -1;
      lockStart = Date.now();
      el.stage.classList.add('is-cut');       // uus uks on kohe paigas, ilma tagurpidi animatsioonita
      el.stage.classList.remove('is-open');
      el.door.innerHTML = doorHtml(lock, true);
      el.behind.innerHTML = lock + 1 < SEQ.length ? doorHtml(lock + 1, false) : treasureHtml();
      el.level.textContent = 'Uks ' + (lock + 1) + '/' + SEQ.length;
      el.hint.textContent = SEQ[lock].hint;
      showMoves();
      dots.forEach(function (d, i) { d.className = i < lock ? 'is-done' : i === lock ? 'is-now' : ''; });
      paint();
      void el.stage.offsetWidth;
      el.stage.classList.remove('is-cut');
    }

    function showMoves() {
      el.moves.textContent = 'Käike ' + lockMoves + '/' + limit;
      el.moves.classList.toggle('is-over', lockMoves > limit);
    }

    // Kui limiit on kahe käiguga ületatud, ütleb mäng parima järgmise käigu. Nii ei jää keegi kinni.
    function tip() {
      el.door.querySelectorAll('.is-tip').forEach(function (n) { n.classList.remove('is-tip'); });
      if (lockMoves < limit + 2) return;
      const m = bestMove(SEQ[lock], turn);
      if (!m) return;
      const n = Math.abs(m.steps);
      el.hint.textContent = 'Vihje: keera ' + RING_NAMES[SEQ[lock].rings][m.ring] + ' ketast ' + n + (n === 1 ? ' samm ' : ' sammu ') + (m.steps > 0 ? 'päripäeva' : 'vastupäeva');
      el.door.querySelector('[data-lk-ring="' + m.ring + '"]').classList.add('is-tip');
    }

    function rotate(i, steps) {
      if (dead || opening || completed) return;
      if (steps) {
        if (!started) { started = Date.now(); lockStart = started; }
        turn = applyMove(SEQ[lock], turn, i, steps);
        if (i !== lastRing) {
          lastRing = i;
          lockMoves += 1;
          moves += 1;
          if (lockMoves === limit + 1) el.hint.textContent = 'Limiit on täis. Uks avaneb ikka, aga täpsuse boonust ei tule';
        }
        showMoves();
      }
      const was = Number(el.door.getAttribute('data-open'));
      const open = paint();
      if (open === SEQ[lock].rings && steps) openDoor();
      else if (steps) {
        sound(open > was ? 'match' : 'flip', open);
        tip();
      }
    }

    function openDoor() {
      opening = true;
      const sec = Math.round((Date.now() - lockStart) / 1000);
      const exact = lockMoves <= limit;
      const gain = 120 + (exact ? 120 : 0) + Math.max(0, 80 - sec * 2);
      const lastDoor = lock + 1 === SEQ.length;
      const msg = messageFor(lock);
      if (exact) precise += 1;
      el.door.querySelectorAll('.is-tip').forEach(function (n) { n.classList.remove('is-tip'); });
      el.hint.textContent = msg || (lastDoor ? 'Seif on lahti!' : 'Lahti! Aga selle taga on veel üks uks');
      later(function () {
        score += gain;
        el.score.textContent = String(score);
        el.gain.innerHTML = '<span>+' + gain + (exact ? ' täpne töö' : '') + '</span>' + (msg ? '<em>' + esc(msg) + '</em>' : '');
        el.gain.className = 'lk-gain';
        void el.gain.offsetWidth;
        el.gain.className = 'lk-gain is-on' + (msg ? ' has-msg' : '');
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
      }, (lastDoor ? 2700 : 1750) + (msg ? 1300 : 0), !!msg);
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
          '<p class="lk-card__meta">Täpseid uksi ' + precise + '/' + SEQ.length + ', aeg ' + Math.floor(elapsed / 60) + ':' + String(elapsed % 60).padStart(2, '0') + '</p>' +
          (messageFor(SEQ.length - 1) ? '<p class="lk-card__offer">' + esc(messageFor(SEQ.length - 1)) + '</p>' : '') +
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
      precise = 0;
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
      precise = SEQ.length;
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
      drag = { id: ev.pointerId, i: Math.max(0, Math.min(SEQ[lock].rings - 1, Math.floor((R_OUT - q.r) / ringWidth(lock)))), last: q.a, sum: 0, tick: 0 };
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

  AdModules.LockMazeGame = Object.freeze({ mount: mount, engine: Object.freeze({ LOCKS: LOCKS, LEVELS: LEVELS, applyMove: applyMove, solveMap: solveMap, bestMove: bestMove, scramble: scramble }) });
})(window);
