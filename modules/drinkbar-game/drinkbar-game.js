/**
 * AdModules.DrinkBarGame: "Joogibaar". Koostisosad lendavad riiulilt blenderisse, segamisnuppu tuleb hoida parajalt kaua.
 * Esimese tellimuse retsept on kogu aeg näha, järgmised tuleb meelde jätta.
 * Liides: mount(container, options) -> { reset, destroy, forceWin, getState }.
 * options: title, orders [{ name, color, ingredients }], codePrefix, mark (kleebis klaasil), onScoreChange, onComplete, onContinue, onClose.
 * Pildid: assets/mangud/smuuti-*.webp, välimus: drinkbar-game.css.
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core;
  const esc = Core.escapeHtml;

  // Järjekord vastab pildile smuuti-osad.webp (5 x 4)
  const ING = [
    ['maasikas', 'Maasikas', '#d9303c'], ['vaarikas', 'Vaarikas', '#cf2f55'], ['mustikas', 'Mustikas', '#5b4a9c'], ['banaan', 'Banaan', '#f6dc78'],
    ['mango', 'Mango', '#f7a623'], ['ananass', 'Ananass', '#f2c94c'], ['oun', 'Õun', '#b5d35c'], ['sidrun', 'Sidrun', '#f7e36a'],
    ['apelsinimahl', 'Apelsinimahl', '#f78f1e'], ['spinat', 'Spinat', '#3f8f2f'], ['avokaado', 'Avokaado', '#b9cf6a'], ['munt', 'Münt', '#4fae74'],
    ['kookosjook', 'Kookosjook', '#f1f1e6'], ['kookospiim', 'Kookospiim', '#f6f2e6'], ['kaerahelbed', 'Kaerahelbed', '#dcc08c'], ['kaerapiim', 'Kaerapiim', '#ead9b6'],
    ['jogurt', 'Kreeka jogurt', '#f7f3ea'], ['pitaya', 'Pitaya pulber', '#e5408a']
  ].map(function (d, i) { return { id: d[0], label: d[1], color: d[2], i: i }; });
  const BY_ID = {};
  ING.forEach(function (g) { BY_ID[g.id] = g; });

  const SHELF = 12;
  const BLEND_MS = 2300;        // täisring nuppu hoides
  const ZONE = [0.70, 0.90];    // siidise smuuti ala
  const MAX_P = 1.12;
  const FLY = 0.34;             // lend riiulilt kannu kohale, s
  // Koostisosade kohad kannus (osa laiusest, osa kõrgusest)
  const PILE = [[-.095, .585], [.1, .575], [-.12, .47], [.09, .455], [-.04, .36], [.14, .345]];
  const DEFAULT_ORDERS = [
    { name: 'Roosa', color: '#d98ea6', ingredients: ['maasikas', 'vaarikas', 'banaan', 'kookospiim', 'oun'] },
    { name: 'Roheline', color: '#6b8a26', ingredients: ['spinat', 'avokaado', 'munt', 'sidrun', 'banaan', 'oun'] }
  ];

  function load(src) {
    const img = new Image();
    img.src = src;
    return img;
  }

  function rgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
  }

  function mix(a, b, t) {
    const x = rgb(a);
    const y = rgb(b);
    return 'rgb(' + x.map(function (v, i) { return Math.round(v + (y[i] - v) * t); }).join(',') + ')';
  }

  function rng(seed) {
    let s = seed >>> 0 || 1;
    return function () {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function shuffle(list, rand) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rand() * (i + 1));
      const t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  function soundIcon() {
    const on = !Core.Sound || Core.Sound.isEnabled();
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z' + (on ? 'M15.500 9a4.200 4.200 0 0 1 0 6M18.200 6.500a7.800 7.800 0 0 1 0 11' : 'M16 9.500l5 5M21 9.500l-5 5') + '"/></svg>';
  }

  const pic = function (g) { return '<i class="sm-pic" style="--i:' + (g.i % 5) + ';--j:' + Math.floor(g.i / 5) + '"></i>'; };

  function mount(target, options) {
    const host = Core.resolveContainer(target);
    if (!host) return null;

    const opts = options || {};
    const calm = Core.prefersReducedMotion();
    const orders = (Array.isArray(opts.orders) && opts.orders.length ? opts.orders : DEFAULT_ORDERS).map(function (o) {
      return { name: o.name, color: o.color || '#f2a65a', ingredients: o.ingredients.filter(function (id) { return BY_ID[id]; }).slice(0, PILE.length) };
    });
    const sprites = load((opts.assetBase || 'assets/mangud/') + 'smuuti-osad.webp');

    let dead = false;
    let seed = 1;
    let at = 0;             // tellimuse number
    let phase = 'pick';     // pick | blend | pour | end
    let picked = [];
    let items = [];         // koostisosad kannus
    let progress = 0;
    let holding = false;
    let level = 0;          // vedeliku tase kannus 0..1
    let score = 0;
    let mistakes = 0;
    let served = 0;
    let silky = 0;
    let peeking = true;
    let orderStart = 0;
    let started = 0;
    let elapsed = 0;
    let completed = false;
    let raf = 0;
    let last = 0;
    let spin = 0;
    const timers = new Set();

    host.innerHTML =
      '<div class="sm-root' + (calm ? ' is-calm' : '') + '">' +
        '<header class="sm-head"><h3 class="sm-title">' + esc(opts.title || 'Joogibaar') + '</h3>' +
          '<span class="sm-score" aria-live="polite"><strong data-sm="score">0</strong> punkti</span>' +
          '<button type="button" class="sm-sound" data-sm="sound" aria-label="Heli" title="Heli">' + soundIcon() + '</button></header>' +
        '<section class="sm-bar">' +
          '<div class="sm-ticket" data-sm="ticket"></div>' +
          '<div class="sm-machine" data-sm="machine"><i class="sm-layer sm-layer--base"></i><canvas class="sm-layer" data-sm="canvas" aria-hidden="true"></canvas><i class="sm-layer sm-layer--jar"></i><i class="sm-layer sm-layer--lid"></i></div>' +
          '<div class="sm-glass" data-sm="glass"><i class="sm-layer sm-layer--straw"></i><i class="sm-juice"></i><i class="sm-layer sm-layer--glass"></i>' + (opts.mark ? '<span class="sm-mark"><img src="' + esc(opts.mark) + '" alt=""></span>' : '') + '</div>' +
          '<b class="sm-gain" data-sm="gain" aria-hidden="true"></b>' +
        '</section>' +
        '<div class="sm-action"><p class="sm-msg" data-sm="msg" role="status"></p>' +
          '<button type="button" class="sm-blend" data-sm="blend" hidden><span class="sm-gauge"><i class="sm-gauge__zone" style="left:' + (ZONE[0] / MAX_P * 100) + '%;width:' + ((ZONE[1] - ZONE[0]) / MAX_P * 100) + '%"></i><i class="sm-gauge__fill" data-sm="fill"></i></span><span class="sm-blend__t">Hoia all ja sega</span></button></div>' +
        '<div class="sm-shelf" data-sm="shelf" role="group" aria-label="Koostisosad"></div>' +
        '<div class="sm-over" data-sm="over" hidden></div>' +
      '</div>';

    const root = host.firstElementChild;
    const el = {};
    root.querySelectorAll('[data-sm]').forEach(function (n) { el[n.getAttribute('data-sm')] = n; });
    const ctx = el.canvas.getContext('2d');
    let W = 0;
    let H = 0;

    const now = function () { return performance.now(); };
    const sound = function (kind, streak) { if (Core.Sound) Core.Sound.play(kind, streak); };
    const order = function () { return orders[at]; };

    function later(fn, ms) {
      const id = setTimeout(function () {
        timers.delete(id);
        if (!dead) fn();
      }, calm ? Math.min(ms, 350) : ms);
      timers.add(id);
      return id;
    }

    function clearTimers() {
      timers.forEach(clearTimeout);
      timers.clear();
    }

    function say(text, tone) {
      el.msg.textContent = text;
      el.msg.setAttribute('data-tone', tone || '');
    }

    function addScore(delta, note) {
      const next = Math.max(0, score + delta);
      const real = next - score;
      score = next;
      el.score.textContent = String(score);
      if (note) {
        el.gain.className = 'sm-gain';
        el.gain.textContent = (real > 0 ? '+' : '') + real;
        void el.gain.offsetWidth;
        el.gain.className = 'sm-gain is-on' + (real < 0 ? ' is-minus' : '');
      }
      if (real) Core.emit(host, 'scorechange', { module: 'drinkbar-game', score: score, delta: real }, opts.onScoreChange);
    }

    function result() {
      const rich = score >= 1450 ? 25 : score >= 1050 ? 15 : 10;
      return {
        module: 'drinkbar-game',
        score: score,
        ordersServed: served,
        mistakes: mistakes,
        silky: silky,
        elapsedSec: elapsed,
        completed: completed,
        rewardCode: (opts.codePrefix || 'SMUUTI') + rich
      };
    }

    /* Tellimus ja riiul */
    function paintTicket() {
      const o = order();
      el.ticket.classList.toggle('is-hidden', !peeking);
      el.ticket.innerHTML =
        '<span class="sm-ticket__n">Tellimus ' + (at + 1) + '/' + orders.length + '</span><h4>' + esc(o.name) + '</h4><i class="sm-drop" style="background:' + esc(o.color) + '"></i>' +
        '<ul>' + o.ingredients.map(function (id) {
          const g = BY_ID[id];
          const has = picked.indexOf(id) >= 0;
          const show = has || peeking;
          return '<li class="' + (has ? 'is-in' : '') + (show ? '' : ' is-secret') + '">' + (show ? pic(g) : '<i class="sm-q">?</i>') + '<span>' + (show ? esc(g.label) : 'Mis siia käis?') + '</span></li>';
        }).join('') + '</ul>' +
        (!peeking && phase === 'pick' ? '<button type="button" class="sm-peek" data-sm-peek>Vaata uuesti (−20)</button>' : '');
    }

    function hideAfter(ms) {
      el.ticket.style.setProperty('--peek', ms + 'ms');
      el.ticket.classList.remove('is-timed');
      void el.ticket.offsetWidth;
      el.ticket.classList.add('is-timed');
      const mine = at;
      later(function () {
        if (mine !== at || phase !== 'pick') return;
        peeking = false;
        el.ticket.classList.remove('is-timed');
        paintTicket();
        if (!picked.length) say('Pane koostisosad peast blenderisse');
      }, ms);
    }

    function nextOrder() {
      const o = order();
      const rand = rng(seed * 97 + at * 31);
      phase = 'pick';
      picked = [];
      items = [];
      progress = 0;
      level = 0;
      peeking = true;
      orderStart = now();
      const rest = shuffle(ING.map(function (g) { return g.id; }).filter(function (id) { return o.ingredients.indexOf(id) < 0; }), rand);
      const list = shuffle(o.ingredients.concat(rest.slice(0, SHELF - o.ingredients.length)), rand);
      el.shelf.innerHTML = list.map(function (id) {
        const g = BY_ID[id];
        return '<button type="button" class="sm-item" data-sm-item="' + id + '">' + pic(g) + '<span>' + esc(g.label) + '</span></button>';
      }).join('');
      el.blend.hidden = true;
      el.fill.style.width = '0%';
      el.glass.className = 'sm-glass';
      el.glass.style.setProperty('--juice', o.color);
      root.classList.remove('is-blending', 'is-lidded');
      paintTicket();
      if (at === 0) {
        el.ticket.classList.remove('is-timed');
        say('Vali riiulilt tellimuse koostisosad');
      } else {
        say('Jäta retsept meelde');
        hideAfter(2200 + o.ingredients.length * 450);
      }
      wake();
    }

    function pick(btn) {
      const id = btn.getAttribute('data-sm-item');
      if (phase !== 'pick' || picked.indexOf(id) >= 0) return;
      if (!started) started = now();
      const g = BY_ID[id];
      if (order().ingredients.indexOf(id) < 0) {
        mistakes += 1;
        sound('miss');
        btn.classList.remove('is-wrong');
        void btn.offsetWidth;
        btn.classList.add('is-wrong');
        addScore(-10, true);
        say(g.label + ' siia jooki ei käi', 'bad');
        return;
      }
      const slot = PILE[picked.length];
      picked.push(id);
      btn.classList.add('is-gone');
      btn.setAttribute('aria-disabled', 'true');
      const from = btn.querySelector('.sm-pic').getBoundingClientRect();
      const box = el.canvas.getBoundingClientRect();
      const it = { g: g, t: calm ? 9 : 0, rot: (picked.length * 1.7) % 1.1 - .55, landed: calm, x: .5 + slot[0], y: slot[1] };
      items.push(it);
      if (!calm) fly(g, from, box, it);
      addScore(10);
      paintTicket();
      if (picked.length === order().ingredients.length) {
        phase = 'blend';
        paintTicket();
        later(function () {
          root.classList.add('is-lidded');
          el.blend.hidden = false;
          say('Lase lahti heledas alas');
          if (document.activeElement === document.body || root.contains(document.activeElement)) el.blend.focus({ preventScroll: true });
        }, 620);
      } else {
        say(g.label + ' sees, ' + (order().ingredients.length - picked.length) + ' veel', 'good');
      }
      wake();
    }

    // Kaar riiulilt kannu kohale. Edasi joonistab kukkumise canvas
    function fly(g, from, box, it) {
      const home = root.getBoundingClientRect();
      const n = document.createElement('div');
      n.innerHTML = pic(g);
      const pc = n.firstChild;
      pc.classList.add('sm-fly');
      pc.style.width = from.width + 'px';
      pc.style.left = (from.left - home.left) + 'px';
      pc.style.top = (from.top - home.top) + 'px';
      root.appendChild(pc);
      const dx = box.left + it.x * box.width - from.left - from.width / 2;
      const dy = box.top + .08 * box.height - from.top - from.height / 2;
      const k = .30 * box.width / from.width;
      const a = pc.animate([
        { transform: 'none' },
        { transform: 'translate(' + dx * .55 + 'px,' + (dy * .86 - 14) + 'px) rotate(' + it.rot * .6 + 'rad) scale(' + (1 + k) / 2 + ')', offset: .6 },
        { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(' + it.rot + 'rad) scale(' + k + ')' }
      ], { duration: FLY * 1000, easing: 'ease-out', fill: 'forwards' });
      a.onfinish = a.oncancel = function () { pc.remove(); };
    }

    /* Segamine */
    function press() {
      if (phase !== 'blend' || holding || el.blend.hidden) return;
      holding = true;
      root.classList.add('is-blending');
      sound('flip');
      wake();
    }

    function release() {
      if (!holding) return;
      holding = false;
      root.classList.remove('is-blending');
      if (progress < ZONE[0]) {
        say(progress < .35 ? 'Tükid on veel sees, hoia kauem' : 'Peaaegu, sega veel natuke');
        return;
      }
      finishBlend();
    }

    function finishBlend() {
      holding = false;
      phase = 'pour';
      root.classList.remove('is-blending');
      const good = progress <= ZONE[1];
      const sec = (now() - orderStart) / 1000;
      const gain = 120 + Math.max(0, Math.round(80 - sec * 4)) + (good ? 60 : 15);
      if (good) silky += 1;
      served += 1;
      say(good ? 'Siidine! Täpselt paras' : 'Läks natuke vahule, aga maitseb hästi', good ? 'good' : '');
      sound(good ? 'match' : 'flip', silky);
      el.blend.hidden = true;
      el.glass.classList.add('is-in');
      later(function () { el.glass.classList.add('is-full'); pourFrom = now(); wake(); }, 320);
      later(function () { addScore(gain, true); }, 900);
      later(function () { el.glass.classList.add('is-out'); }, 1650);
      later(function () {
        pourFrom = 0;
        at += 1;
        if (at < orders.length) nextOrder();
        else { at = orders.length - 1; finish(); }
      }, 2050);
    }
    let pourFrom = 0;

    /* Kannu sisu joonistamine */
    function resize() {
      const r = el.canvas.getBoundingClientRect();
      const d = Math.min(window.devicePixelRatio || 1, 2);
      if (r.width < 10) return;
      W = r.width;
      H = r.height;
      el.canvas.width = Math.round(W * d);
      el.canvas.height = Math.round(H * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
      draw();
    }

    function jarPath() {
      ctx.beginPath();
      ctx.moveTo(.222 * W, .195 * H);
      ctx.lineTo(.778 * W, .195 * H);
      ctx.lineTo(.722 * W, .63 * H);
      ctx.quadraticCurveTo(.715 * W, .665 * H, .66 * W, .668 * H);
      ctx.quadraticCurveTo(.5 * W, .682 * H, .34 * W, .668 * H);
      ctx.quadraticCurveTo(.285 * W, .665 * H, .278 * W, .63 * H);
      ctx.closePath();
    }

    function sprite(g, x, y, size, rot, alpha) {
      if (!sprites.naturalWidth) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.drawImage(sprites, (g.i % 5) * 256, Math.floor(g.i / 5) * 256, 256, 256, -size / 2, -size / 2, size, size);
      ctx.restore();
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const o = order();
      const p = Math.min(1, progress);
      const full = .30 + .035 * o.ingredients.length;      // vedeliku kõrgus osana H-st
      const h = level * full * H;
      const size = W * .30;
      const bottom = .675 * H;
      if (h > 1) {
        ctx.save();
        jarPath();
        ctx.clip();
        const top = bottom - h;
        ctx.fillStyle = mix('#efe6d6', o.color, Math.min(1, .25 + p * 1.1));
        ctx.fillRect(0, top, W, h + 20);
        // Keerlevad värvijutid, mis segunedes ühte sulavad
        const fade = Math.max(0, 1 - p * 1.15);
        if (fade > 0) {
          o.ingredients.forEach(function (id, k) {
            ctx.strokeStyle = BY_ID[id].color;
            ctx.lineCap = 'round';
            for (let n = 0; n < 9; n += 1) {
              const a = spin * (1 + (n % 3) * .12) + k * 1.07 + n * 2.4;
              const v = ((n * .618 + k * .37) % 1);
              const z = Math.sin(a);
              if (z < -.15) continue;
              const y = top + h * (.06 + .88 * v);
              const rw = (.225 + .05 * (1 - v)) * W;
              ctx.globalAlpha = fade * (.35 + .5 * z);
              ctx.lineWidth = (7 + (n % 4) * 5) * W / 300;
              ctx.beginPath();
              ctx.moveTo(W / 2 + Math.cos(a) * rw, y);
              ctx.quadraticCurveTo(W / 2 + Math.cos(a - .28) * rw, y + 5, W / 2 + Math.cos(a - .55) * rw, y + 8 * W / 300);
              ctx.stroke();
            }
          });
          ctx.globalAlpha = 1;
        }
        // mahu varjutus
        const g = ctx.createLinearGradient(.22 * W, 0, .78 * W, 0);
        g.addColorStop(0, 'rgba(60, 20, 20, .26)');
        g.addColorStop(.25, 'rgba(255, 255, 255, .16)');
        g.addColorStop(.6, 'rgba(255, 255, 255, 0)');
        g.addColorStop(1, 'rgba(60, 20, 20, .28)');
        ctx.fillStyle = g;
        ctx.fillRect(0, top, W, h + 20);
        // pind ja keeris
        const t = 1 - (bottom - top) / (.48 * H);
        const rw = (.222 + .056 * (1 - t)) * W;
        ctx.fillStyle = mix(o.color, '#ffffff', .28);
        ctx.beginPath();
        ctx.ellipse(W / 2, top, rw, W * .03, 0, 0, 7);
        ctx.fill();
        if (holding) {
          ctx.fillStyle = mix(o.color, '#3a1520', .35);
          ctx.beginPath();
          ctx.ellipse(W / 2, top + 1, rw * .42, W * .016, 0, 0, 7);
          ctx.fill();
        }
        ctx.restore();
      }
      const shrink = Math.max(0, 1 - p * 1.7);
      items.forEach(function (it, k) {
        if (it.t >= FLY && phase !== 'pour' && shrink > 0) {
          const f = Math.min(1, (it.t - FLY) / .26);
          const y = .08 + (it.y - .08) * f * f;
          const whirl = p > 0 ? Math.sin(spin * 1.1 + k * 1.3) * .16 * Math.min(1, p * 5) : 0;
          ctx.save();
          if (f >= 1) { jarPath(); ctx.clip(); }
          sprite(it.g, (it.x * (1 - Math.min(1, p * 4)) + .5 * Math.min(1, p * 4) + whirl) * W, (y + (holding ? Math.sin(spin * 2 + k * 2) * .018 : 0)) * H, size * shrink, it.rot + (p > 0 ? spin * .6 + k : 0), Math.min(1, shrink * 1.6));
          ctx.restore();
        }
      });
    }

    function frame(t) {
      raf = 0;
      if (dead) return;
      const dt = Math.min(.05, last ? (t - last) / 1000 : .016);
      last = t;
      let busy = false;
      items.forEach(function (it) {
        if (it.t < .62) {
          it.t += dt;
          busy = true;
          if (it.t >= .6 && !it.landed) { it.landed = true; sound('flip'); }
        }
      });
      if (holding) {
        progress += dt * 1000 / BLEND_MS;
        spin += dt * 15;
        level = Math.min(1, progress * 2.4);
        el.fill.style.width = Math.min(100, progress / MAX_P * 100) + '%';
        busy = true;
        if (progress >= MAX_P) finishBlend();
      }
      if (pourFrom) {
        level = Math.max(0, 1 - (now() - pourFrom) / 900);
        if (level > 0) busy = true;
      }
      draw();
      if (busy) raf = requestAnimationFrame(frame);
      else last = 0;
    }

    function wake() {
      if (!raf && !dead) raf = requestAnimationFrame(frame);
    }

    /* Lõpp */
    function finish() {
      completed = true;
      phase = 'end';
      elapsed = started ? Math.round((now() - started) / 1000) : elapsed;
      const r = result();
      sound('win');
      Core.emit(host, 'complete', r, opts.onComplete);
      el.over.hidden = false;
      el.over.innerHTML =
        '<div class="sm-card" role="dialog" aria-label="Tulemus"><h4>Kõik joogid valmis</h4>' +
          '<p class="sm-card__stat"><strong>' + r.score + '</strong> punkti</p>' +
          '<p class="sm-card__meta">Siidiseid jooke ' + silky + '/' + orders.length + ', eksimusi ' + mistakes + '</p>' +
          '<p class="sm-card__code">Sooduskood <strong>' + esc(r.rewardCode) + '</strong></p>' +
          '<div class="sm-card__actions"><button type="button" data-sm-go>Saada kood endale</button><button type="button" data-sm-again>Veel üks kord</button></div></div>';
      el.over.querySelector('button').focus({ preventScroll: true });
    }

    function reset() {
      if (dead) return;
      clearTimers();
      at = 0;
      seed += 1;
      score = 0;
      mistakes = 0;
      served = 0;
      silky = 0;
      started = 0;
      elapsed = 0;
      pourFrom = 0;
      holding = false;
      completed = false;
      el.score.textContent = '0';
      el.over.hidden = true;
      el.over.innerHTML = '';
      nextOrder();
    }

    function forceWin() {
      if (dead || completed) return;
      clearTimers();
      at = orders.length - 1;
      served = orders.length;
      silky = orders.length;
      addScore(Math.max(0, 1640 - score));
      finish();
    }

    function onClick(ev) {
      const t = ev.target;
      const item = t.closest('[data-sm-item]');
      if (item) return pick(item);
      if (t.closest('[data-sm-peek]')) {
        if (phase !== 'pick' || peeking) return;
        peeking = true;
        addScore(-20, true);
        paintTicket();
        hideAfter(2200);
      } else if (t.closest('[data-sm="sound"]')) {
        if (Core.Sound) Core.Sound.toggle();
        el.sound.innerHTML = soundIcon();
      } else if (t.closest('[data-sm-again]')) {
        reset();
      } else if (t.closest('[data-sm-go]')) {
        const r = result();
        if (typeof opts.onContinue === 'function') opts.onContinue(r);
        Core.emit(host, 'continue', { module: 'drinkbar-game', result: r });
      }
    }

    function onDown(ev) {
      if (ev.button > 0) return;
      ev.preventDefault();
      press();
    }

    function onKey(ev) {
      if (ev.key !== ' ' && ev.key !== 'Enter') return;
      ev.preventDefault();
      if (ev.type === 'keydown') { if (!ev.repeat) press(); } else release();
    }

    const observer = window.ResizeObserver ? new ResizeObserver(resize) : null;
    if (observer) observer.observe(el.canvas);
    sprites.addEventListener('load', function () { if (!dead) draw(); });
    root.addEventListener('click', onClick);
    el.blend.addEventListener('pointerdown', onDown);
    el.blend.addEventListener('keydown', onKey);
    el.blend.addEventListener('keyup', onKey);
    el.blend.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    window.addEventListener('blur', release);

    nextOrder();
    resize();

    return {
      forceWin: forceWin,
      reset: reset,
      getState: result,
      destroy: function () {
        if (dead) return;
        dead = true;
        clearTimers();
        cancelAnimationFrame(raf);
        if (observer) observer.disconnect();
        window.removeEventListener('pointerup', release);
        window.removeEventListener('pointercancel', release);
        window.removeEventListener('blur', release);
        host.innerHTML = '';
        Core.emit(host, 'close', { module: 'drinkbar-game' }, opts.onClose);
      }
    };
  }

  AdModules.DrinkBarGame = Object.freeze({ mount: mount });
})(window);
