/**
 * AdModules.QuickGames — viis kiiret mängu ühise raamiga: loosiratas, kingiotsija, peatu õigel hetkel, õhupall ja püüa märk.
 * Igaüks: mount(element, { title, mark, onComplete, onContinue, ... }) → { forceWin, reset, destroy, getState }.
 * mark = kliendi märk SVG-tekstina (logo või tähed).
 */
(function (window) {
  'use strict';
  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core;
  const esc = Core.escapeHtml;
  const REDO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.500 12a7.500 7.500 0 1 1-2.200-5.300L19.500 9M19.500 4.500V9H15"/></svg>';
  const rnd = function (a, b) { return a + Math.random() * (b - a); };
  const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  const tier = function (score, steps) { return steps.filter(function (s) { return score >= s[0]; }).pop(); };

  /* Ühine raam: päis, taimerid, kaadritsükkel, lõpukaart. */
  function frame(target, opts, title) {
    const el = Core.resolveContainer(target);
    const k = { el: el, dead: false, over: false, result: null, timers: [], raf: 0, offs: [] };
    k.$ = function (s) { return el.querySelector(s); };
    k.shell = function (stats, body, foot) {
      el.innerHTML = '<div class="qg"><div class="gu-head"><h3 class="gu-title">' + esc(title) + '</h3><span class="gu-stat">' + stats + '</span></div>' +
        '<div class="qg-body">' + body + '</div><div class="qg-foot">' + (foot || '') + '</div><div class="qg-end" hidden></div></div>';
    };
    k.after = function (ms, fn) { k.timers.push(setTimeout(function () { if (!k.dead) fn(); }, ms)); };
    k.on = function (node, type, fn, o) { node.addEventListener(type, fn, o); k.offs.push(function () { node.removeEventListener(type, fn, o); }); };
    k.loop = function (fn) {
      cancelAnimationFrame(k.raf);
      let last = performance.now();
      (function step(now) {
        if (k.dead) return;
        const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
        if (fn(dt, now) !== false) k.raf = requestAnimationFrame(step);
      })(last);
    };
    k.stop = function () { cancelAnimationFrame(k.raf); k.timers.forEach(clearTimeout); k.timers = []; k.offs.forEach(function (f) { f(); }); k.offs = []; };
    k.pop = function (x, y, text, good) {
      const p = document.createElement('span');
      p.className = 'qg-pop' + (good ? '' : ' is-bad'); p.textContent = text; p.style.left = x + 'px'; p.style.top = y + 'px';
      k.$('.qg-body').appendChild(p); k.after(800, function () { p.remove(); });
    };
    k.confetti = function () {
      if (Core.prefersReducedMotion()) return;
      const box = k.$('.qg'); let h = '';
      for (let i = 0; i < 46; i += 1) h += '<i style="left:' + rnd(0, 100).toFixed(1) + '%;--d:' + rnd(0, 0.7).toFixed(2) + 's;--t:' + rnd(1.7, 3.2).toFixed(2) + 's;--r:' + Math.round(rnd(-540, 540)) + 'deg;--x:' + Math.round(rnd(-60, 60)) + 'px;background:' + ['#fff', 'var(--qg-accent)', 'var(--qg-l2)'][i % 3] + '"></i>';
      const c = document.createElement('div'); c.className = 'qg-confetti'; c.innerHTML = h; box.appendChild(c); k.after(4200, function () { c.remove(); });
    };
    k.sound = function (n, v) { if (Core.Sound) try { Core.Sound.play(n, v); } catch (_) {} };
    /* e: { over, big, text, code, go, again, result, win } */
    k.end = function (e) {
      if (k.dead) return;
      k.over = true; k.result = e.result;
      const box = k.$('.qg-end');
      box.hidden = false; k.$('.qg').classList.add('is-over');
      box.innerHTML = '<div class="qg-card">' + (e.icon ? '<div class="qg-card__icon">' + e.icon + '</div>' : '') + '<p>' + esc(e.over) + '</p><strong>' + esc(e.big) + '</strong>' +
        (e.text ? '<p class="qg-card__text">' + esc(e.text) + '</p>' : '') + (e.code ? '<div class="qg-code"><span>Sinu kood</span><b>' + esc(e.code) + '</b></div>' : '') +
        '<button type="button" class="gu-primary" data-go>' + esc(e.go || 'Võta kood') + '</button><button type="button" class="gu-link" data-again>' + esc(e.again || 'Mängi uuesti') + '</button></div>';
      if (e.win) { k.confetti(); k.sound('win'); }
      if (typeof opts.onComplete === 'function') opts.onComplete(e.result);
      k.$('[data-go]').addEventListener('click', function () { if (typeof opts.onContinue === 'function') opts.onContinue(e.result); });
      k.$('[data-again]').addEventListener('click', function () { k.reset(); });
    };
    k.api = function (start, forceWin) {
      k.reset = function () { if (k.dead) return; k.stop(); k.over = false; k.result = null; start(); };
      start();
      return {
        forceWin: function () { if (!k.over && !k.dead) { k.stop(); forceWin(); } },
        reset: k.reset, getState: function () { return k.result; },
        destroy: function () { k.dead = true; k.stop(); el.innerHTML = ''; }
      };
    };
    return k;
  }
  const FORM = '<button type="button" class="gu-link" data-form>Vaata vormi</button>';
  function bindForm(k, opts, get) { const b = k.$('[data-form]'); if (b) b.addEventListener('click', function () { k.stop(); if (opts.onContinue) opts.onContinue(get()); }); }

  /* ------------------------------------------------ Loosiratas
     Raam, rumm, osuti ja tihvtid on 3D-pildid (ratas-*.webp), valgus seisab neil paigal. Sektorid joonistab canvas.
     Mõõdud ühikutes: pilt on 5 lai, ketta raadius 1,955, tihvtid raadiusel 1,84, osuti pöördub kohas 2,32. Välimus: loosiratas.css */
  function wheel(target, opts) {
    const k = frame(target, opts, opts.title || 'Loosiratas'), S = opts.segments, N = S.length, A = 360 / N;
    const calm = Core.prefersReducedMotion(), PEG = 1.84, ARM = 0.48, FREE = Math.min(9, A * 0.3);
    let ang = 0, busy = false, win = -1, flap = 0, flapV = 0, obs = null;
    const mod = function (v, m) { return ((v % m) + m) % m; };
    function pick() { let t = Math.random() * S.reduce(function (a, s) { return a + s.defaultWeight; }, 0); for (let i = 0; i < N; i += 1) { t -= S[i].defaultWeight; if (t < 0) return i; } return 0; }

    function drawDisc() {
      const c = k.$('[data-disc]'); if (!c) return;
      const w = c.clientWidth, d = Math.min(window.devicePixelRatio || 1, 2); if (w < 20) return;
      c.width = c.height = Math.round(w * d);
      const g = c.getContext('2d'), R = w / 2, css = getComputedStyle(c), v = function (n) { return css.getPropertyValue(n).trim(); };
      const tone = { light: ['#fff6e2', v('--qg-dark') || '#14181b'], dark: [v('--qg-bg') || '#1f3a5f', '#fff'], grand: ['#f5c542', '#2a1a02'] };
      g.setTransform(d, 0, 0, d, R * d, R * d);
      S.forEach(function (s, i) {
        const t = tone[s.isGrandPrize ? 'grand' : (i % 2 ? 'dark' : 'light')], a0 = (i * A - A / 2 - 90) * Math.PI / 180, a1 = a0 + A * Math.PI / 180, mid = (a0 + a1) / 2;
        g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, a0, a1); g.closePath(); g.fillStyle = t[0]; g.fill();
        // värv tumeneb servade poole nagu lakitud puidul
        g.save(); g.clip();
        const sh = g.createRadialGradient(0, 0, R * 0.2, 0, 0, R); sh.addColorStop(0, 'rgba(60, 25, 0, .28)'); sh.addColorStop(0.35, 'rgba(60, 25, 0, 0)'); sh.addColorStop(0.86, 'rgba(60, 25, 0, 0)'); sh.addColorStop(1, 'rgba(40, 15, 0, .34)');
        g.fillStyle = sh; g.fillRect(-R, -R, 2 * R, 2 * R);
        g.strokeStyle = 'rgba(40, 18, 0, .22)'; g.lineWidth = R * 0.05; g.beginPath(); g.moveTo(0, 0); g.lineTo(R * Math.cos(a0), R * Math.sin(a0)); g.moveTo(0, 0); g.lineTo(R * Math.cos(a1), R * Math.sin(a1)); g.stroke();
        g.restore();
        // õhuke kuldjoon sektori sees
        const q = R * 0.045, r1 = R * 0.865, r0 = R * 0.33, k1 = Math.asin(q / r1), k0 = Math.asin(q / r0);
        g.beginPath(); g.arc(0, 0, r1, a0 + k1, a1 - k1); g.arc(0, 0, r0, a1 - k0, a0 + k0, true); g.closePath(); g.strokeStyle = s.isGrandPrize ? 'rgba(110, 62, 0, .6)' : 'rgba(214, 160, 60, .75)'; g.lineWidth = Math.max(1, R * 0.006); g.stroke();
        g.save(); g.rotate(mid); g.fillStyle = t[1]; g.textAlign = 'right'; g.textBaseline = 'middle';
        let fs = R * 0.118; g.font = '700 ' + fs + 'px Gabarito, sans-serif';
        const room = R * 0.475, tw = g.measureText(s.label).width; if (tw > room) { fs *= room / tw; g.font = '700 ' + fs + 'px Gabarito, sans-serif'; }
        g.fillText(s.label, R * 0.825, fs * 0.04); g.restore();
        if (win >= 0 && win !== i) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, a0, a1); g.closePath(); g.fillStyle = 'rgba(20, 12, 8, .62)'; g.fill(); }
      });
      g.strokeStyle = '#c9962f'; g.lineWidth = Math.max(1.5, R * 0.011);
      for (let i = 0; i < N; i += 1) { const a = (i * A + A / 2 - 90) * Math.PI / 180; g.beginPath(); g.moveTo(R * 0.2 * Math.cos(a), R * 0.2 * Math.sin(a)); g.lineTo(R * Math.cos(a), R * Math.sin(a)); g.stroke(); }
    }

    function paint() {
      k.$('[data-disc]').style.transform = k.$('[data-mark]').style.transform = 'rotate(' + ang + 'deg)';
      k.el.querySelectorAll('[data-peg]').forEach(function (p, i) {
        const a = (ang + i * A + A / 2 - 90) * Math.PI / 180;
        p.style.left = (50 + Math.cos(a) * PEG / 5 * 100) + '%'; p.style.top = (43.22 + Math.sin(a) * PEG / 5.9 * 100) + '%';
      });
      k.$('[data-hand]').style.transform = 'rotate(' + flap.toFixed(2) + 'deg)';
    }
    // Tihvt lükkab osuti kaasa, kuni see tihvtilt maha libiseb ja tagasi vetrub
    function flapper(dt, sign, crossed) {
      const ph = mod((ang + A / 2) * sign, A), deep = ph < FREE ? Math.atan(PEG * Math.sin(ph * Math.PI / 180) / ARM) * 180 / Math.PI : -1;
      if (deep >= 0) { flap = -sign * deep; flapV = 0; }
      else {
        if (crossed) flap = -sign * Math.max(Math.abs(flap), 17);
        for (let i = 0; i < 4; i += 1) { flapV += (-1500 * flap - 26 * flapV) * dt / 4; flap += flapV * dt / 4; }
      }
    }
    function result(i) { const s = S[i]; return { prize: s.prize, label: s.label, code: s.code, isGrandPrize: !!s.isGrandPrize, title: s.prize }; }
    function finish(i) {
      const s = S[i]; busy = false; win = i; drawDisc();
      k.$('.rw').className = 'rw is-won';
      k.after(1250, function () { k.end({ over: s.isGrandPrize ? 'Peaauhind!' : 'Sinu võit', big: s.prize, code: s.code, go: 'Võta võit', again: 'Keeruta uuesti', win: true, result: result(i) }); });
    }
    // power 0..1: kui tugevalt lükati
    function spin(dir, power) {
      if (busy || k.over) return; busy = true;
      k.$('[data-spin]').disabled = true; k.$('.rw').className = 'rw is-spin';
      const i = pick(), from = ang, sign = dir < 0 ? -1 : 1, p = clamp(power == null ? 0.6 : power, 0, 1), lo = FREE + 2, hi = A - 1.5;
      // Peatumiskoht sektoris: vahel just enne järgmist tihvti või napilt pärast eelmist
      const u = Math.random(), spot = u < 0.28 ? rnd(hi - 3, hi) : (u < 0.42 ? rnd(lo, lo + 3) : rnd(lo, hi));
      const goal = -(i * A) + sign * (spot - A / 2), turns = calm ? 1 : Math.round(4 + p * 3);
      const to = sign > 0 ? goal + 360 * Math.ceil((from - goal) / 360) + 360 * turns : goal - 360 * Math.ceil((goal - from) / 360) - 360 * turns;
      const T = calm ? 900 : 5200 + p * 1700, t0 = performance.now();
      let peg = Math.floor((from + A / 2) / A);
      k.loop(function (dt, now) {
        const t = clamp((now - t0) / T, 0, 1), e = 1 - Math.pow(1 - t, 3.3);
        ang = from + (to - from) * e;
        const q = Math.floor((ang + A / 2) / A), crossed = q !== peg;
        if (crossed) { peg = q; k.sound('tick'); }
        flapper(Math.max(dt, 0.004), sign, crossed); paint();
        if (t < 1) return true;
        if (Math.abs(flap) > 0.3 || Math.abs(flapV) > 4) return true;
        flap = flapV = 0; ang = mod(ang, 360); paint(); finish(i); return false;
      });
    }
    function start() {
      busy = false; win = -1; flap = flapV = 0;
      let lamps = '', pegs = '';
      for (let i = 0; i < 24; i += 1) { const a = (i + 0.5) / 24 * 2 * Math.PI; lamps += '<i style="left:' + (50 + Math.cos(a) * 43.3).toFixed(2) + '%;top:' + (43.22 + Math.sin(a) * 36.7).toFixed(2) + '%;--n:' + i + ';--m:' + i % 3 + '"></i>'; }
      for (let i = 0; i < N; i += 1) pegs += '<i class="rw-peg" data-peg></i>';
      k.shell('', '<div class="rw-box"><div class="rw is-idle" role="img" aria-label="Loosiratas"><i class="rw-stand"></i><canvas class="rw-disc" data-disc></canvas><i class="rw-light"></i><div class="rw-lamps">' + lamps + '</div>' + pegs +
        '<i class="rw-hub"></i><div class="rw-mark" data-mark><svg viewBox="0 0 84 84">' + (opts.mark || '') + '</svg></div><i class="rw-hand" data-hand></i></div></div>',
        '<button type="button" class="gu-primary" data-spin>Keeruta</button><div class="gu-foot">' + FORM + '</div>');
      drawDisc(); paint(); bindForm(k, opts, function () { return null; });
      if (obs) obs.disconnect();
      if (window.ResizeObserver) { obs = new ResizeObserver(drawDisc); obs.observe(k.$('[data-disc]')); k.offs.push(function () { obs.disconnect(); }); }
      if (document.fonts) document.fonts.load('700 40px Gabarito').then(function () { if (!k.dead) drawDisc(); });
      k.$('[data-spin]').addEventListener('click', function () { spin(1); });
      // Ratast saab sõrmega lükata: kiirem tõmme teeb rohkem ringe
      const w = k.$('.rw'); let g = null;
      function at(ev) { const r = w.getBoundingClientRect(); return Math.atan2(ev.clientY - r.top - r.height * 0.4322, ev.clientX - r.left - r.width / 2) * 180 / Math.PI; }
      w.addEventListener('pointerdown', function (ev) { if (busy || k.over) return; g = { a: at(ev), sum: 0, v: 0, t: performance.now() }; w.classList.remove('is-idle'); try { w.setPointerCapture(ev.pointerId); } catch (_) {} });
      w.addEventListener('pointermove', function (ev) {
        if (!g || busy) return;
        const n = performance.now(), d = mod(at(ev) - g.a + 180, 360) - 180, dt = Math.max(8, n - g.t), was = Math.floor((ang + A / 2) / A);
        g.a += d; g.sum += d; g.v = g.v * 0.6 + d / dt * 1000 * 0.4; g.t = n; ang += d;
        const cr = Math.floor((ang + A / 2) / A) !== was; if (cr) k.sound('tick');
        flapper(dt / 1000, d < 0 ? -1 : 1, cr); paint();
      });
      w.addEventListener('pointerup', function () { if (!g) return; const s = g; g = null; if (Math.abs(s.sum) < 4) { spin(1); return; } spin(s.v < 0 || (s.v === 0 && s.sum < 0) ? -1 : 1, Math.abs(s.v) / 900); });
      w.addEventListener('pointercancel', function () { g = null; });
    }
    return k.api(start, function () { const i = S.findIndex(function (s) { return s.isGrandPrize; }); ang = -i * A; paint(); finish(i); });
  }

  /* ------------------------------------------------ Kingiotsija: vastustest saab päris soovitus */
  function quiz(target, opts) {
    const Q = opts.finder, k = frame(target, opts, opts.title || 'Leia õige kink');
    let at = 0, picks = [];
    function result() {
      const g = Q.gifts[picks[1]][picks[2]], who = Q.steps[0].options[picks[0]], b = Q.steps[2].options[picks[2]];
      return { icon: g[0], title: g[1], prize: g[1], code: Q.code, score: 0, answers: picks.map(function (p, i) { return Q.steps[i].options[p][1]; }), text: who[2] + ', ' + b[1].toLowerCase() + '. ' + g[2] };
    }
    function show(back) {
      const s = Q.steps[at];
      k.shell('<span>' + (at + 1) + '/' + Q.steps.length + '</span>', '<div class="qg-quiz' + (back ? ' is-back' : '') + '"><h4>' + esc(s.q) + '</h4><div class="qg-opts" data-n="' + s.options.length + '">' +
        s.options.map(function (o, i) { return '<button type="button" data-o="' + i + '" class="' + (picks[at] === i ? 'is-on' : '') + '"><span aria-hidden="true">' + o[0] + '</span>' + esc(o[1]) + '</button>'; }).join('') + '</div></div>',
        '<div class="gu-progress"><div>' + Q.steps.map(function (_, i) { return '<i class="' + (i < at ? 'is-done' : (i === at ? 'is-current' : '')) + '"></i>'; }).join('') + '</div></div><div class="gu-foot">' + (at ? '<button type="button" class="gu-link" data-back>Tagasi</button>' : FORM) + '</div>');
      bindForm(k, opts, function () { return null; });
      if (at) k.$('[data-back]').addEventListener('click', function () { at -= 1; show(true); });
      let locked = false;
      k.el.querySelectorAll('[data-o]').forEach(function (b) {
        b.addEventListener('click', function () {
          if (locked) return; locked = true;
          picks[at] = Number(b.dataset.o); k.el.querySelectorAll('[data-o]').forEach(function (x) { x.classList.toggle('is-on', x === b); });
          k.after(260, function () { if (at + 1 < Q.steps.length) { at += 1; show(); } else finish(); });
        });
      });
    }
    function finish() { const r = result(); k.end({ icon: r.icon, over: 'Meie soovitus', big: r.title, text: r.text, code: r.code, go: 'Võta kood', again: 'Vasta uuesti', win: true, result: r }); }
    return k.api(function () { at = 0; picks = []; show(); }, function () { picks = [0, 0, 1]; finish(); });
  }

  /* ------------------------------------------------ Peatu õigel hetkel */
  function timing(target, opts) {
    const k = frame(target, opts, opts.title || 'Peatu õigel hetkel');
    // laius kraadides, markeri kiirus ja tsooni enda liikumine
    const R = [{ w: 74, v: 130, z: 0 }, { w: 60, v: 165, z: 0 }, { w: 50, v: 200, z: 0 }, { w: 46, v: 200, z: 28 }, { w: 38, v: 225, z: -34 }];
    let n, score, a, z, dir, live, hits;
    function arc(r, w) { const h = w / 2 * Math.PI / 180, x = r * Math.sin(h), y = -r * Math.cos(h); return 'M' + -x + ' ' + y + 'A' + r + ' ' + r + ' 0 0 1 ' + x + ' ' + y; }
    function round() {
      const c = R[n]; live = true; dir = n % 2 ? -1 : 1; z = rnd(0, 360); a = z + 180;
      k.$('[data-zone]').setAttribute('d', arc(150, c.w)); k.$('[data-bull]').setAttribute('d', arc(150, c.w * 0.26));
      k.$('[data-mid]').className = 'qg-dial__mid'; k.$('[data-mid]').innerHTML = '<div class="qg-mark"><svg viewBox="0 0 84 84">' + (opts.mark || '') + '</svg></div>';
      k.$('[data-dot]').classList.remove('is-hit', 'is-miss'); k.$('[data-stop]').disabled = false;
      k.$('[data-r]').textContent = 'Voor ' + (n + 1) + '/' + R.length;
      k.el.querySelectorAll('.gu-progress i').forEach(function (d, i) { d.className = i < n ? 'is-done' : (i === n ? 'is-current' : ''); });
      k.loop(function (dt) { if (!live) return false; a += c.v * dir * dt; z += c.z * dt; paint(); });
    }
    function paint() { k.$('[data-dot]').style.transform = 'rotate(' + a + 'deg)'; k.$('[data-z]').style.transform = 'rotate(' + z + 'deg)'; }
    function stop() {
      if (!live || k.over) return; live = false; k.$('[data-stop]').disabled = true;
      const c = R[n]; let d = Math.abs((((a - z) % 360) + 540) % 360 - 180);
      const bull = d <= c.w * 0.13 + 1.5, hit = d <= c.w / 2 + 2, pts = bull ? 300 : (hit ? Math.round((220 - 120 * d / (c.w / 2)) / 10) * 10 : 0);
      score += pts; if (hit) hits += 1;
      k.$('[data-dot]').classList.add(hit ? 'is-hit' : 'is-miss'); k.$('[data-s]').textContent = score;
      const m = k.$('[data-mid]'); m.className = 'qg-dial__mid ' + (bull ? 'is-bull' : (hit ? 'is-hit' : 'is-miss')); m.innerHTML = '<b>' + (bull ? 'Täpselt!' : (hit ? 'Pihta!' : 'Mööda')) + '</b><span>' + (pts ? '+' + pts : '0 pt') + '</span>';
      k.sound(hit ? 'match' : 'miss', n);
      k.after(1050, function () { n += 1; if (n < R.length) round(); else finish(); });
    }
    function finish() {
      const t = tier(score, [[0, 'HETK5', 'Järgmine kord läheb paremini'], [500, 'HETK10', 'Hea silm!'], [1000, 'HETK20', 'Väga täpne käsi!']]);
      k.end({ over: t[2], big: score + ' pt', text: hits + ' tabamust ' + R.length + '-st', code: t[1], win: hits > 2, result: { score: score, hits: hits, totalRounds: R.length, code: t[1], rewardCode: t[1] } });
    }
    return k.api(function () {
      n = 0; score = 0; hits = 0;
      k.shell('<span><strong data-s>0</strong> pt</span>', '<div class="gu-progress"><span data-r></span><div>' + R.map(function () { return '<i></i>'; }).join('') + '</div></div>' +
        '<div class="qg-dial"><svg viewBox="-180 -180 360 360" aria-hidden="true"><circle class="qg-track" r="150"/><g data-z><path class="qg-zone" data-zone/><path class="qg-bull" data-bull/></g><g data-dot class="qg-dot"><path d="M0 -178V-122"/><circle cy="-150" r="15"/></g></svg><div data-mid></div></div>' +
        '<p class="gu-hint">Peata, kui täpp on heledal kaarel</p>', '<button type="button" class="gu-primary" data-stop>Peata</button><div class="gu-foot">' + FORM + '</div>');
      bindForm(k, opts, function () { return null; });
      k.$('[data-stop]').addEventListener('pointerdown', function (e) { e.preventDefault(); stop(); });
      k.$('.qg-dial').addEventListener('pointerdown', function (e) { e.preventDefault(); stop(); });
      k.on(window, 'keydown', function (e) { if ((e.code === 'Space' || e.key === 'Enter') && !k.over && !e.repeat && !(e.target.closest && e.target.closest('[data-form]'))) { e.preventDefault(); stop(); } });
      round();
    }, function () { score = 1300; hits = 5; finish(); });
  }

  /* ------------------------------------------------ Kasva, aga ära plahvata: õhupall */
  function pump(target, opts) {
    const k = frame(target, opts, opts.title || 'Kasva, aga ära plahvata'), ROUNDS = 3;
    let n, score, v, limit, hold, done, saved;
    const points = function () { return Math.round(Math.pow(v, 1.4) * 60) * 10; };
    function round() {
      v = 0; hold = false; done = false;
      limit = 0.45 + 0.6 * Math.pow(Math.random(), 0.75);       // lõhkemise piir on iga kord peidus ja uus
      const b = k.$('[data-b]'); b.className = 'qg-balloon is-new'; b.style.cssText = ''; void b.offsetWidth; b.classList.remove('is-new');
      k.$('[data-r]').textContent = 'Õhupall ' + (n + 1) + '/' + ROUNDS; k.$('[data-now]').textContent = ''; k.$('[data-h]').textContent = n ? 'Iga pall lõhkeb eri hetkel' : 'Hoia nuppu all ja lase õigel ajal lahti'; k.$('[data-hold]').disabled = false;
      k.el.querySelectorAll('.gu-progress i').forEach(function (d, i) { d.className = i < n ? 'is-done' : (i === n ? 'is-current' : ''); });
      paint();
      let t = 0;
      k.loop(function (dt) {
        if (done) return false;
        t += dt; if (hold) { v += dt * (0.24 + v * 0.16); if (v >= limit) { burst(); return false; } }
        paint(t);
      });
    }
    function paint(t) {
      const s = 0.34 + v * 0.66, fear = clamp((v - 0.42) / 0.5, 0, 1), sh = hold ? fear * 5 : 0;
      k.$('[data-b]').style.transform = 'translate(' + (Math.sin((t || 0) * 61) * sh).toFixed(1) + 'px,' + (Math.cos((t || 0) * 53) * sh * 0.6).toFixed(1) + 'px) scale(' + s.toFixed(3) + ')';
      k.$('[data-b]').style.setProperty('--fear', fear.toFixed(2));
      if (v > 0) k.$('[data-now]').textContent = '+' + points();
    }
    function press(e) { if (done || k.over) return; if (e) e.preventDefault(); hold = true; k.$('[data-hold]').classList.add('is-down'); k.$('[data-h]').textContent = 'Lase lahti, enne kui paugub'; }
    function release() { if (!hold || done) return; hold = false; k.$('[data-hold]').classList.remove('is-down'); if (v < 0.06) return; bank(); }
    function bank() {
      done = true; const p = points(); score += p; saved += 1; k.$('[data-s]').textContent = score; k.$('[data-h]').textContent = limit - v < 0.08 ? 'Vahetult enne pauku!' : 'Käes!'; k.$('[data-hold]').disabled = true;
      k.sound('match', n); k.$('[data-b]').classList.add('is-free'); next();
    }
    function burst() {
      done = true; hold = false; k.$('[data-hold]').classList.remove('is-down'); k.$('[data-hold]').disabled = true; k.$('[data-now]').textContent = 'Pauk!'; k.$('[data-h]').textContent = 'Selle palli punktid läksid'; k.sound('miss');
      const b = k.$('[data-b]'), box = k.$('.qg-air'); b.classList.add('is-burst');
      let h = ''; for (let i = 0; i < 18; i += 1) { const g = i / 18 * 6.28 + rnd(-0.2, 0.2), d = rnd(110, 240); h += '<i style="--x:' + Math.round(Math.cos(g) * d) + 'px;--y:' + Math.round(Math.sin(g) * d) + 'px;--r:' + Math.round(rnd(-300, 300)) + 'deg"></i>'; }
      const s = document.createElement('div'); s.className = 'qg-shards'; s.innerHTML = h; box.appendChild(s); k.after(900, function () { s.remove(); }); next();
    }
    function next() { k.after(1350, function () { n += 1; if (n < ROUNDS) round(); else finish(); }); }
    function finish() {
      const t = tier(score, [[0, 'PALL5', saved ? 'Kindel mäng' : 'Seekord läks paugu peale'], [350, 'PALL10', 'Hea ajastus!'], [800, 'PALL20', 'Raudsed närvid!']]);
      k.end({ over: t[2], big: score + ' pt', text: saved + ' õhupalli ' + ROUNDS + '-st jäi terveks', code: t[1], win: saved > 1, result: { score: score, saved: saved, totalRounds: ROUNDS, code: t[1], rewardCode: t[1] } });
    }
    return k.api(function () {
      n = 0; score = 0; saved = 0;
      k.shell('<span><strong data-s>0</strong> pt</span>', '<div class="gu-progress"><span data-r></span><div>' + '<i></i>'.repeat(ROUNDS) + '</div></div><p class="gu-hint" data-h></p>' +
        '<div class="qg-air"><div class="qg-balloon" data-b><svg viewBox="0 0 300 400" aria-hidden="true"><path class="qg-string" d="M150 352c-14 18 12 28 0 46"/><path class="qg-skin" d="M150 8c82 0 138 62 138 146 0 92-76 168-128 186l12 18h-44l12-18C88 322 12 246 12 154 12 70 68 8 150 8z"/><path class="qg-fear" d="M150 8c82 0 138 62 138 146 0 92-76 168-128 186l12 18h-44l12-18C88 322 12 246 12 154 12 70 68 8 150 8z"/><path class="qg-shine" d="M62 138c2-44 26-74 60-86"/><svg x="78" y="84" width="144" height="144" viewBox="0 0 84 84">' + (opts.mark || '') + '</svg></svg></div><b class="qg-now" data-now></b></div>',
        '<button type="button" class="gu-primary" data-hold>Hoia all</button><div class="gu-foot">' + FORM + '</div>');
      bindForm(k, opts, function () { return null; });
      k.$('[data-hold]').addEventListener('pointerdown', press); k.$('.qg-air').addEventListener('pointerdown', press);
      k.on(window, 'pointerup', release); k.on(window, 'pointercancel', release); k.on(window, 'blur', release);
      k.on(k.el, 'contextmenu', function (e) { e.preventDefault(); });
      k.on(window, 'keydown', function (e) { if (e.code === 'Space' && !k.over && !hold && !e.repeat) press(e); }); k.on(window, 'keyup', function (e) { if (e.code === 'Space') { e.preventDefault(); release(); } });
      round();
    }, function () { score = 960; saved = 3; finish(); });
  }

  /* ------------------------------------------------ Püüa brändimärk */
  function catchMark(target, opts) {
    const k = frame(target, opts, opts.title || 'Püüa brändimärk'), SEC = 20;
    const cup = function (inner, cls) { return '<svg viewBox="0 0 120 150" class="' + cls + '" aria-hidden="true"><path class="qg-cup__lid" d="M22 10h76l5 16H17z"/><rect class="qg-cup__rim" x="10" y="24" width="100" height="15" rx="7"/><path class="qg-cup__body" d="M17 39h86l-12 103a7 7 0 0 1-7 6H36a7 7 0 0 1-7-6z"/><svg x="26" y="54" width="68" height="68" viewBox="0 0 84 84">' + inner + '</svg></svg>'; };
    let items, t, score, combo, best, good, wrong, spawn, W, H, live;
    function add() {
      const p = t / SEC, r = Math.random(), type = r < 0.08 ? 'gold' : (r < 0.56 ? 'good' : 'bad');
      const b = document.createElement('button'), w = clamp(W * 0.24, 78, 112);
      b.type = 'button'; b.className = 'qg-cup is-' + type; b.style.width = w + 'px';
      b.innerHTML = cup(type === 'bad' ? opts.fakes[Math.floor(Math.random() * opts.fakes.length)] : (opts.mark || ''), ''); b.setAttribute('aria-label', type === 'bad' ? 'Vale märk' : 'Õige märk');
      const lanes = Math.max(3, Math.floor(W / (w + 10))), busy = items.filter(function (i) { return i.y < w * 0.6; }).map(function (i) { return i.lane; });
      const free = Array.from({ length: lanes }, function (_, i) { return i; }).filter(function (i) { return busy.indexOf(i) < 0; });
      if (!free.length) return;
      const lane = free[Math.floor(Math.random() * free.length)];
      const it = { el: b, type: type, lane: lane, x: (lane + 0.5) * W / lanes - w / 2, y: -w * 1.3, v: H * rnd(0.26, 0.34) * (1 + p * 0.85), r: rnd(-14, 14), w: w };
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); tap(it); });
      items.push(it); k.$('.qg-fall').appendChild(b);
    }
    function tap(it) {
      if (!live || it.hit) return; it.hit = true;
      const ok = it.type !== 'bad', box = it.x + it.w / 2;
      if (ok) { good += 1; combo += 1; best = Math.max(best, combo); const m = combo >= 10 ? 3 : (combo >= 5 ? 2 : 1), p = (it.type === 'gold' ? 250 : 100) * m; score += p; k.pop(box, it.y + 40 + k.$('.qg-fall').offsetTop, '+' + p, true); k.sound('match', combo); }
      else { wrong += 1; combo = 0; const p = Math.min(score, 100); score -= p; k.pop(box, it.y + 40 + k.$('.qg-fall').offsetTop, 'Vale märk', false); k.sound('miss'); }
      it.el.classList.add(ok ? 'is-got' : 'is-wrong'); k.after(260, function () { it.el.remove(); items = items.filter(function (x) { return x !== it; }); });
      hud();
    }
    function hud() { k.$('[data-s]').textContent = score; k.$('[data-c]').textContent = combo >= 5 ? (combo >= 10 ? '×3' : '×2') : ''; }
    function go() {
      const f = k.$('.qg-fall'); W = f.clientWidth; H = f.clientHeight; live = true; spawn = 0; k.$('[data-ready]').remove();
      k.loop(function (dt) {
        t += dt; spawn -= dt;
        if (spawn <= 0 && t < SEC - 0.8) { add(); spawn = 0.62 - 0.3 * (t / SEC); if (W > 620) spawn *= 0.62; }
        items.forEach(function (i) { if (!i.hit) i.y += i.v * dt; i.el.style.transform = 'translate(' + i.x + 'px,' + i.y.toFixed(1) + 'px) rotate(' + i.r + 'deg)'; if (i.y > H) { i.gone = true; i.el.remove(); if (i.type !== 'bad' && !i.hit) { combo = 0; hud(); } } });
        items = items.filter(function (i) { return !i.gone; });
        k.$('[data-t]').style.transform = 'scaleX(' + clamp(1 - t / SEC, 0, 1) + ')';
        if (t >= SEC) { live = false; finish(); return false; }
      });
    }
    function finish() {
      const tr = tier(score, [[0, 'MARK5', 'Soojendus tehtud'], [1500, 'MARK10', 'Kiire silm!'], [4000, 'MARK20', 'Sinu eest ei pääse ükski!']]), all = good + wrong;
      k.end({ over: tr[2], big: score + ' pt', text: good + ' õiget, ' + wrong + ' valet. Pikim seeria ' + best + '.', code: tr[1], win: score >= 1500, result: { score: score, accuracyPct: all ? Math.round(good / all * 100) : 0, bestStreak: best, code: tr[1], rewardCode: tr[1] } });
    }
    return k.api(function () {
      items = []; t = 0; score = 0; combo = 0; best = 0; good = 0; wrong = 0; live = false;
      k.shell('<b class="qg-combo" data-c></b><span><strong data-s>0</strong> pt</span>', '<div class="qg-time"><i data-t></i></div><div class="qg-fall"><div class="qg-ready" data-ready>' + cup(opts.mark || '', '') + '<b>Püüa ainult seda märki</b><span>Teised jäta kukkuma</span><button type="button" class="gu-primary" data-start>Alusta</button>' + FORM + '</div></div>');
      bindForm(k, opts, function () { return null; }); k.$('[data-start]').addEventListener('click', go);
    }, function () { score = 5200; good = 24; wrong = 1; best = 14; finish(); });
  }

  AdModules.QuickGames = Object.freeze({ wheel: wheel, quiz: quiz, timing: timing, pump: pump, catch: catchMark });
})(window);
