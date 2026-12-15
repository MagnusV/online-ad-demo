/**
 * AdModules.TowerGame: lao torn.
 * Kraana kõigutab korrust, puudutus laseb selle lahti. Üle serva jäänud osa murdub ära, täpne tabamus hoiab korruse tervena.
 * Pilt on canvas: isomeetria (asimuut 45°, kõrgus 30°), fassaadid on sama nurga all renderdatud ja siin külgedele lõigatud.
 * Telg a läheb ekraanil paremale alla, b vasakule alla, h üles. Korrus on 4 x 4 x 1.2 ühikut.
 * Atlas torn-fassaad.webp: 2 veergu (vasak, parem külg) x 8 rida (4 fassaadi päeval, samad 4 öösel), ruut 560 x 172.
 * Sisu: options = { title, brand, codePrefix, goals: [{ floors, prize }], mark, color, ink }.
 * Liides: mount(container, options) -> { reset, destroy, forceWin, getState, drop, peek, tick }.
 */
(function (window) {
  'use strict';
  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core, esc = Core.escapeHtml, A = 'assets/mangud/torn-';
  const K = Math.SQRT1_2, C = Math.cos(Math.PI / 6), FH = 1.2, SIZE = 4, SWING = 3.5, HANG = 1.15, EXACT = 0.125, MIN = 0.22;
  const TW = 560, TH = 172, TX = TW / SIZE, TY = TH / FH, TT = 344 / SIZE, PLOT = { w: 27, h: 16.5, z: 0.6 };
  const svg = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; };
  const ICON = {
    fresh: svg('M19.500 12a7.500 7.500 0 1 1-2.200-5.300L19.500 9M19.500 4.500V9H15'),
    sound: function (on) { return svg('M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z' + (on ? 'M15.500 9a4.200 4.200 0 0 1 0 6M18.200 6.500a7.800 7.800 0 0 1 0 11' : 'M16 9.500l5 5M21 9.500l-5 5')); }
  };
  const SKY = [[0, '#5aa9e6', '#d9f0fb'], [9, '#4f94dc', '#ffe9c4'], [15, '#5466b8', '#ffb27d'], [21, '#2c2f78', '#d0708a'], [28, '#111a4a', '#4a4590'], [45, '#070b26', '#1d2660']];
  const rgb = function (h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16); }); };
  const mix = function (a, b, t) { const x = rgb(a), y = rgb(b); return '#' + x.map(function (v, i) { return Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0'); }).join(''); };
  const ease = function (t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  const sound = function (n, v) { if (Core.Sound) Core.Sound.play(n, v); };
  const buzz = function (ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (_) {} };

  function mount(target, options) {
    const host = Core.resolveContainer(target);
    if (!host) return null;
    const opts = options || {}, calm = Core.prefersReducedMotion(), prefix = opts.codePrefix || 'KORRUS', color = opts.color || '#2540d9', ink = opts.ink || '#ffffff', name = opts.brand || '';
    const goals = opts.goals || [{ floors: 10, prize: 'Hinnakiri enne teisi' }, { floors: 20, prize: 'Parkimiskoht kingituseks' }, { floors: 30, prize: 'Köögimööbel kingituseks' }];
    let floors, mod, phase, score, streak, bestStreak, exact, fx, junk, time, cam, zoom, endT, shown, token = 0, last = 0, raf = 0, dead = false, W = 0, H = 0, U = 40, dpr = 1, kick = 0;
    const BEST = 'ad_mod_tower_best'; let best = 0; try { best = Number(localStorage.getItem(BEST)) || 0; } catch (_) {}

    host.innerHTML =
      '<div class="tg-root"><canvas class="tg-cv" data-tg-cv tabindex="0" role="application" aria-label="Vajuta, et korrus lahti lasta"></canvas>' +
        '<header class="tg-head"><h3 class="tg-title">' + esc(opts.title || 'Lao torn') + '</h3><div class="tg-pt"><strong data-tg-score>0</strong><span>pt</span></div></header>' +
        '<div class="tg-count" data-tg-count aria-live="polite"><b>0</b><span>korrust</span></div><p class="tg-hint" data-tg-hint>Puuduta, kui korrus on kohakuti</p>' +
        '<div class="tg-bar"><div class="tg-goal" data-tg-goal></div><div class="tg-tools"><button type="button" class="tg-take" data-tg-take hidden>Võta auhind</button>' +
          '<button type="button" class="tg-btn" data-tg-new aria-label="Alusta uuesti" title="Alusta uuesti">' + ICON.fresh + '</button><button type="button" class="tg-btn" data-tg-sound aria-label="Heli" title="Heli">' + ICON.sound(!Core.Sound || Core.Sound.isEnabled()) + '</button></div></div>' +
        '<div class="tg-over" data-tg-over hidden></div></div>';
    const root = host.firstElementChild, q = function (s) { return root.querySelector('[data-tg-' + s + ']'); }, cv = q('cv'), g = cv.getContext('2d');
    const img = {}; ['fassaad', 'katus', 'krunt', 'pilv'].forEach(function (n) { const i = new Image(); i.src = A + n + '.webp'; img[n] = i; });
    const logo = new Image(); if (opts.mark) logo.src = opts.mark;
    const ok = function (i) { return i.complete && i.naturalWidth > 0; };

    // ---- taust: linn ja tähed, joonistatud korra ----
    let seed = 9; const rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const stars = []; for (let i = 0; i < 90; i += 1) stars.push([rnd(), rnd(), 0.5 + rnd() * 1.3, rnd() * 6]);
    const clouds = []; for (let i = 0; i < 12; i += 1) clouds.push({ x: rnd(), h: 5 + i * 3.4 + rnd() * 2, s: 2.6 + rnd() * 2.6, v: 0.10 + rnd() * 0.18, back: i % 3 !== 0 });
    const city = [0, 1].map(function (k) {
      const p = new Path2D(), lit = new Path2D(); let x = 0;
      while (x < 2400) {
        const w = 40 + rnd() * 80, h = (k ? 50 : 90) + rnd() * (k ? 90 : 130), t = rnd();
        if (t < 0.12) { p.moveTo(x, 0); p.lineTo(x, -h * 0.7); p.lineTo(x + w * 0.3, -h * 0.7); p.lineTo(x + w * 0.45, -h * 1.5); p.lineTo(x + w * 0.6, -h * 0.7); p.lineTo(x + w, -h * 0.5); p.lineTo(x + w, 0); } else if (t < 0.45) { p.moveTo(x, 0); p.lineTo(x, -h * 0.8); p.lineTo(x + w / 2, -h); p.lineTo(x + w, -h * 0.8); p.lineTo(x + w, 0); } else p.rect(x, -h, w, h);
        if (k) for (let a = 12; a < w - 10; a += 15) for (let b = 14; b < h * 0.72; b += 18) if (rnd() < 0.4) lit.rect(x + a, -b, 5, 7);
        x += w + (rnd() < 0.25 ? 18 : 2);
      }
      return { p: p, lit: lit };
    });

    function fit() {
      const w = root.clientWidth, h = root.clientHeight; if (!w || !h) return;
      W = w; H = h; dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); U = Math.min(W / 10.6, H / 14.5, 62);
    }

    // Öine krunt: tumendatud korra, mitte igas kaadris filtriga.
    let dark = null;
    function night() {
      if (dark) return dark; dark = document.createElement('canvas'); dark.width = img.krunt.naturalWidth; dark.height = img.krunt.naturalHeight; const d = dark.getContext('2d');
      d.drawImage(img.krunt, 0, 0); d.globalCompositeOperation = 'source-atop'; d.fillStyle = 'rgba(12,18,62,.60)'; d.fillRect(0, 0, dark.width, dark.height); return dark;
    }

    // ---- mäng ----
    const top = function () { return floors[floors.length - 1]; };
    const count = function () { return floors.length - 1; };
    const speed = function () { return Math.min(8.6, 3.7 + count() * 0.15); };
    function hang() {
      const t = top(), ax = count() % 2 ? 'b' : 'a', dir = count() % 4 < 2 ? -1 : 1;
      mod = { a: t.a, b: t.b, wa: t.wa, wb: t.wb, ua: t.ua, ub: t.ub, v: Math.floor(count() / 5) % 4, ax: ax, p: dir * SWING, d: -dir, h: floors.length * FH + HANG, st: 'swing', t: 0, vy: 0 };
      if (count() === 0) mod.p *= 0.9;
    }
    function drop() { if (phase !== 'play' || !mod || mod.st !== 'swing' || mod.t < 0.12) return false; mod.st = 'fall'; q('hint').classList.add('is-off'); return true; }
    function land() {
      const t = top(), ax = mod.ax, w = 'w' + ax, u = 'u' + ax, off = mod.p, size = mod[w], over = size - Math.abs(off), h = floors.length * FH;
      if (over < MIN) { junk.push({ f: Object.assign({}, mod, { a: mod.a + (ax === 'a' ? off : 0), b: mod.b + (ax === 'b' ? off : 0) }), h: h, vh: -2, va: ax === 'a' ? Math.sign(off) * 1.5 : 0, vb: ax === 'b' ? Math.sign(off) * 1.5 : 0, r: 0, w: Math.sign(off) * (ax === 'a' ? 1 : -1) * 0.8, t: 0 }); mod = null; sound('miss'); buzz([40, 40, 90]); end(); return; }
      const f = { a: mod.a, b: mod.b, wa: mod.wa, wb: mod.wb, ua: mod.ua, ub: mod.ub, v: mod.v, hit: 1 };
      if (Math.abs(off) <= EXACT) {
        streak += 1; exact += 1; bestStreak = Math.max(bestStreak, streak); sound('match', Math.min(5, streak)); buzz(12);
        if (streak >= 3) ['a', 'b'].forEach(function (x) { const W_ = 'w' + x, U_ = 'u' + x, add = Math.min(0.22, SIZE - f[W_]); if (add <= 0) return; const right = Math.min(add, SIZE - f[U_] - f[W_]); f[W_] += add; f[x] -= add - right; f[U_] -= add - right; });
        fx.push({ k: 'ring', f: f, h: h, t: 0, d: 0.6 });
        fx.push({ k: 'txt', s: streak > 1 ? 'Täpselt ×' + streak : 'Täpselt!', h: h + 1.7, t: 0, d: 1 }); add(10 + 15 * Math.min(6, streak));
      } else {
        streak = 0; const cut = Math.abs(off), c = Object.assign({}, mod);
        f[w] = over; c[w] = cut;
        if (off > 0) { f[ax] = mod[ax] + off; c[ax] = mod[ax] + size; f[u] = mod[u]; c[u] = mod[u] + over; } else { f[ax] = mod[ax]; c[ax] = mod[ax] - cut; f[u] = mod[u] + cut; c[u] = mod[u]; }
        junk.push({ f: c, h: h, vh: 0, va: ax === 'a' ? Math.sign(off) * 1.7 : 0, vb: ax === 'b' ? Math.sign(off) * 1.7 : 0, r: 0, w: Math.sign(off) * (ax === 'a' ? 1 : -1) * 1.5, t: 0 }); sound('flip'); buzz(20); add(10);
        if (!calm) for (let i = 0; i < 9; i += 1) fx.push({ k: 'dust', a: f[ax === 'a' ? 'a' : 'a'] + Math.random() * f.wa, b: f.b + f.wb, h: h, vx: (Math.random() - 0.5) * 2, vy: 0.4 + Math.random(), r: 0.12 + Math.random() * 0.2, t: 0, d: 0.5 + Math.random() * 0.3 });
      }
      floors.push(f); kick = 1; paintCount();
      const gl = goals.find(function (x) { return x.floors === count(); });
      if (gl) { shout(gl.prize); sound('win'); confetti(50); }
      hang();
    }
    function add(d) { score += d; q('score').textContent = score; Core.emit(host, 'scorechange', { module: 'tower-game', score: score, delta: d }, opts.onScoreChange); }
    const won = function () { let r = null; goals.forEach(function (x) { if (count() >= x.floors) r = x; }); return r; };
    function paintCount() {
      const n = count(), b = q('count'); b.firstChild.textContent = n; b.lastChild.textContent = n === 1 ? 'korrus' : 'korrust'; b.classList.remove('is-up'); void b.offsetWidth; b.classList.add('is-up');
      const x = goals.find(function (y) { return n < y.floors; }), from = goals.reduce(function (m, y) { return n >= y.floors ? y.floors : m; }, 0);
      q('goal').innerHTML = x ? '<span>' + x.floors + '. korrus</span><b>' + esc(x.prize) + '</b><i style="--p:' + ((n - from) / (x.floors - from) * 100).toFixed(1) + '%"></i>' : '<span>Kõik auhinnad käes</span><b>Ehita rekordi peale</b><i style="--p:100%"></i>';
      q('take').hidden = !won() || phase !== 'play';
    }
    function shout(s) { const e = document.createElement('b'); e.className = 'tg-shout'; e.textContent = s; root.appendChild(e); setTimeout(function () { e.remove(); }, 1900); }
    function confetti(n) { if (calm) return; const c = [color, '#ffd21f', '#ffffff', '#f2645a', '#3fb28f']; for (let i = 0; i < n; i += 1) fx.push({ k: 'bit', x: W * (0.2 + Math.random() * 0.6), y: H * 0.30, vx: (Math.random() - 0.5) * 520, vy: -160 - Math.random() * 420, r: 4 + Math.random() * 5, c: c[i % 5], a: Math.random() * 6, t: 0, d: 1.6 + Math.random() }); }

    function advance(dt) {
      time += dt; if (kick > 0) kick = Math.max(0, kick - dt * 4);
      if (mod) {
        mod.t += dt; const base = floors.length * FH;
        if (mod.st === 'swing') { mod.p += mod.d * speed() * dt; if (mod.p > SWING) { mod.p = 2 * SWING - mod.p; mod.d = -1; } if (mod.p < -SWING) { mod.p = -2 * SWING - mod.p; mod.d = 1; } mod.h = base + HANG; } else { mod.vy += 60 * dt; mod.h -= mod.vy * dt; if (mod.h <= base) { mod.h = base; land(); } }
      }
      for (let i = junk.length - 1; i >= 0; i -= 1) { const j = junk[i]; j.t += dt; j.vh -= 26 * dt; j.h += j.vh * dt; j.f.a += j.va * dt; j.f.b += j.vb * dt; j.r += j.w * dt; if (j.t > 2) junk.splice(i, 1); }
      for (let i = fx.length - 1; i >= 0; i -= 1) { const f = fx[i]; f.t += dt; if (f.t > f.d) { fx.splice(i, 1); continue; } if (f.k === 'bit') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 620 * dt; f.vx *= 0.985; f.a += dt * 7; } }
      floors.forEach(function (f) { if (f.hit > 0) f.hit = Math.max(0, f.hit - dt * 2.6); });
      const goal = phase === 'play' ? count() * FH : count() * FH / 2; cam += (goal - cam) * (1 - Math.exp(-dt * (phase === 'play' ? 5 : 3.2)));
      const fitU = Math.min(1, (W > 900 ? H * 0.80 : H - 400) / ((count() * FH * C + (W > 900 ? 9 : 7)) * U)), z = phase === 'play' ? 1 : Math.max(0.12, fitU); zoom += (z - zoom) * (1 - Math.exp(-dt * 3.2));
      if (phase !== 'play') endT += dt;
    }

    // ---- joonis ----
    let ox = 0, oy = 0, S = 40;
    const X = function (a, b) { return ox + (a - b) * K * S; }, Y = function (a, b, h) { return oy + (a + b) * K * 0.5 * S - h * C * S; };
    function poly(p) { g.beginPath(); p.forEach(function (v, i) { if (i) g.lineTo(v[0], v[1]); else g.moveTo(v[0], v[1]); }); g.closePath(); }
    function base() { g.setTransform(dpr, 0, 0, dpr, 0, 0); }
    function strip(row, col, u, w, s) { g.drawImage(img.fassaad, col * TW + Math.max(0, Math.min(TW - 1, u * TX)), row * TH + 0.5, Math.max(1, w * TX), TH - 1, s * TX, 0, w * TX + 0.6, TH); }
    function side(f, h, col, n) {   // col 0: vasak külg (piki a), 1: parem külg (piki b)
      const w = col ? f.wb : f.wa, u = col ? SIZE - f.ub - f.wb : f.ua, x = X(col ? f.a + f.wa : f.a, f.b + f.wb), y = Y(col ? f.a + f.wa : f.a, f.b + f.wb, h + FH), sg = col ? -1 : 1;
      g.setTransform(dpr * K * S / TX, dpr * sg * K * 0.5 * S / TX, 0, dpr * C * S / TY, dpr * x, dpr * y);
      const go = function (row) { strip(row, col, u, w, 0); const e = Math.min(0.14, w / 2); strip(row, col, 0, e, 0); strip(row, col, SIZE - e, e, w - e); };
      if (n < 1) go(f.v); if (n > 0) { g.globalAlpha *= n; go(f.v + 4); g.globalAlpha = f.al == null ? 1 : f.al; }
      if (f.band) { g.fillStyle = col ? mix(color, '#000000', 0.18 + 0.3 * n) : mix(color, '#000000', 0.35 * n); g.fillRect(0, 0, w * TX, 0.15 * TY); }
      if (f.hit > 0) { g.fillStyle = 'rgba(255,255,255,' + (f.hit * 0.55) + ')'; g.fillRect(0, 0, w * TX, TH); }
    }
    function lid(f, h, k, n) {
      g.setTransform(dpr * K * S / TT, dpr * K * 0.5 * S / TT, -dpr * K * S / TT, dpr * K * 0.5 * S / TT, dpr * X(f.a, f.b), dpr * Y(f.a, f.b, h));
      g.drawImage(img.katus, k * 344 + f.ua * TT + 1, f.ub * TT + 1, Math.max(1, f.wa * TT - 2), Math.max(1, f.wb * TT - 2), 0, 0, f.wa * TT, f.wb * TT);
      if (n > 0) { g.fillStyle = 'rgba(14,20,70,' + (0.62 * n) + ')'; g.fillRect(0, 0, f.wa * TT, f.wb * TT); }
    }
    function block(f, h, n, k) { side(f, h, 0, n); side(f, h, 1, n); lid(f, h + FH, k, n); base(); }
    function rect4(f, h) { return [[X(f.a, f.b), Y(f.a, f.b, h)], [X(f.a + f.wa, f.b), Y(f.a + f.wa, f.b, h)], [X(f.a + f.wa, f.b + f.wb), Y(f.a + f.wa, f.b + f.wb, h)], [X(f.a, f.b + f.wb), Y(f.a, f.b + f.wb, h)]]; }
    function mast(x, y, n) {   // kraana mast torni taga
      const w = 0.42 * S, st = 0.8 * S; g.strokeStyle = mix('#f2b21d', '#1a2050', 0.55 * n); g.lineWidth = Math.max(1, 0.07 * S); g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w, -20); g.moveTo(x + w, y); g.lineTo(x + w, -20);
      const i0 = Math.max(0, Math.floor((y - H) / st)); for (let i = i0; y - i * st > -30; i += 1) { const a = y - i * st; g.moveTo(x - w, a); g.lineTo(x + w, a - st); g.moveTo(x + w, a); g.lineTo(x - w, a - st); g.moveTo(x - w, a); g.lineTo(x + w, a); } g.stroke();
    }
    function board(n) {   // infotahvel krundil
      const a0 = -0.8, a1 = 2.5, b = 6.3; g.strokeStyle = '#4b5060'; g.lineWidth = 0.11 * S; g.beginPath(); [a0 + 0.5, a1 - 0.5].forEach(function (a) { g.moveTo(X(a, b), Y(a, b, 0)); g.lineTo(X(a, b), Y(a, b, 1)); }); g.stroke();
      g.setTransform(dpr * K * S / 100, dpr * K * 0.5 * S / 100, 0, dpr * C * S / 100, dpr * X(a0, b), dpr * Y(a0, b, 1.95)); g.fillStyle = '#fff'; g.fillRect(-8, -8, (a1 - a0) * 100 + 16, 156); g.fillStyle = color; g.fillRect(0, 0, (a1 - a0) * 100, 140);
      g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = 74; g.font = '800 ' + s + 'px Gabarito, sans-serif'; const m = g.measureText(name).width; if (m > 300) { s *= 300 / m; g.font = '800 ' + s + 'px Gabarito, sans-serif'; } g.fillText(name, (a1 - a0) * 50, 74); if (n > 0) { g.fillStyle = 'rgba(14,20,70,' + 0.35 * n + ')'; g.fillRect(-8, -8, (a1 - a0) * 100 + 16, 156); } base(); g.textBaseline = 'alphabetic';
    }
    function roof(f, h, n) {   // lõpus: märk katusel
      const k = ease((endT - 0.5) / 0.5); if (k <= 0) return; const s = Math.max(2.2, Math.min(3.4, f.wa * 0.9)) * S * k * 1.15, x = X(f.a + f.wa / 2, f.b + f.wb / 2), y = Y(f.a + f.wa / 2, f.b + f.wb / 2, h);
      g.strokeStyle = '#3a4050'; g.lineWidth = Math.max(2, 0.10 * S); g.beginPath(); g.moveTo(x - s * 0.22, y); g.lineTo(x - s * 0.22, y - s * 0.5); g.moveTo(x + s * 0.22, y); g.lineTo(x + s * 0.22, y - s * 0.5); g.stroke();
      const cy = y - s * 0.72; if (n > 0.2) { const r = g.createRadialGradient(x, cy, s * 0.2, x, cy, s * 1.3); r.addColorStop(0, 'rgba(255,230,170,' + 0.55 * n + ')'); r.addColorStop(1, 'rgba(255,230,170,0)'); g.fillStyle = r; g.fillRect(x - s * 1.4, cy - s * 1.4, s * 2.8, s * 2.8); }
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x, cy, s * 0.52, 0, 7); g.fill(); g.fillStyle = color; g.beginPath(); g.arc(x, cy, s * 0.47, 0, 7); g.fill(); if (ok(logo)) g.drawImage(logo, x - s * 0.56, cy - s * 0.56, s * 1.12, s * 1.12);
    }
    function draw() {
      if (!W) return; base(); S = U * zoom; const lvl = cam / FH, wide = W > 900 && phase === 'end';
      const focus = phase === 'play' ? 0.60 : 0.60 + ((W > 900 ? 0.52 : (H - 330) / 2 / H + 0.05) - 0.60) * ease(endT / 0.8); ox = W / 2 - (2 - 2) * S; oy = H * focus + cam * C * S - 2 * K * S * (phase === 'play' ? 1 : 0.4); if (wide) ox -= Math.min(230, W * 0.18) * ease((endT - 1.2) / 0.6);
      // kõikide asjade nullpunkt: torni keskpunkt a=b=2
      const see = phase === 'play' ? lvl : count() * ease(1 - 0); let i = 1; while (i < SKY.length - 1 && see > SKY[i][0]) i += 1; const t = Math.max(0, Math.min(1, (see - SKY[i - 1][0]) / (SKY[i][0] - SKY[i - 1][0]))), c1 = mix(SKY[i - 1][1], SKY[i][1], t), c2 = mix(SKY[i - 1][2], SKY[i][2], t), n = ease((see - 13) / 11);
      const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, c1); sky.addColorStop(0.85, c2); g.fillStyle = sky; g.fillRect(0, 0, W, H);
      if (n > 0.1) { g.fillStyle = '#fff'; stars.forEach(function (s) { g.globalAlpha = n * (0.45 + 0.4 * Math.sin(time * 1.6 + s[3])); g.beginPath(); g.arc(s[0] * W, s[1] * H * 0.75, s[2], 0, 7); g.fill(); }); g.globalAlpha = n; g.fillStyle = '#fff6dc'; g.beginPath(); g.arc(W * 0.82, H * 0.24, 30, 0, 7); g.fill(); g.globalAlpha = 1; }
      const hor = phase === 'play' ? H * 0.80 + cam * C * S * 0.22 : H * 0.80; // linn liigub aeglasemalt
      if (hor < H + 320) city.forEach(function (c, k) { const sc = Math.max(0.75, Math.min(1.25, H / 760)), w = 2400 * sc; for (let x = -((k ? 260 : 900) * sc); x < W; x += w) { g.save(); g.translate(x, hor + k * 26); g.scale(sc, sc); g.fillStyle = mix(c2, n > 0.5 ? '#0c1238' : '#4c6f9e', k ? 0.42 : 0.22); g.fill(c.p); if (k && n > 0.1) { g.globalAlpha = n; g.fillStyle = '#ffd489'; g.fill(c.lit); } g.restore(); } });
      if (hor + 26 < H) { const r = g.createLinearGradient(0, hor + 26, 0, H); r.addColorStop(0, mix(c2, n > 0.5 ? '#0c1238' : '#6f9c78', 0.42)); r.addColorStop(1, mix(c2, n > 0.5 ? '#0c1238' : '#86b27a', 0.62)); g.fillStyle = r; g.fillRect(0, hor + 25, W, H); }
      const sky2 = function (back) { if (!ok(img.pilv)) return; clouds.forEach(function (c) { if (c.back !== back) return; const w = c.s * U * (back ? 1 : 1.35) * (0.5 + 0.5 * zoom), x = ((c.x * (W + 2 * w) + time * c.v * 40) % (W + 2 * w)) - w, y = oy - (c.h * FH * 1.1) * C * S * (back ? 0.8 : 1) - w * 0.3; if (y < -w || y > H) return; if (!back && Math.abs(x + w / 2 - W / 2) < W * 0.22 + w * 0.3) return; g.globalAlpha = (back ? 0.75 : 0.9) * (1 - 0.62 * n); g.drawImage(img.pilv, x, y, w, w * 360 / 700); g.globalAlpha = 1; }); };
      sky2(true);
      if (!ok(img.fassaad) || !ok(img.katus)) return;
      // krunt
      const gy = Y(2, 2, PLOT.z) - PLOT.h * S / 2; if (gy < H && ok(img.krunt)) { const at = [X(2, 2) - PLOT.w * S / 2, gy, PLOT.w * S, PLOT.h * S]; if (n < 1) g.drawImage(img.krunt, at[0], at[1], at[2], at[3]); if (n > 0) { g.globalAlpha = n; g.drawImage(night(), at[0], at[1], at[2], at[3]); g.globalAlpha = 1; } }
      if (phase === 'play' || endT < 0.7) { g.globalAlpha = phase === 'play' ? 1 : 1 - ease(endT / 0.7); mast(X(-1.6, 0.4) - 1.2 * S, Y(-1.6, 0.4, 0), n); g.globalAlpha = 1; }
      // eesmärgi joon
      if (phase === 'play') goals.forEach(function (x) { const y = Y(2, 2, (x.floors + 1) * FH); if (y < 70 || y > H - 90 || count() >= x.floors) return; g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3; g.setLineDash([2, 11]); g.lineCap = 'round'; g.beginPath(); g.moveTo(16, y); g.lineTo(W - 16, y); g.stroke(); g.setLineDash([]); g.font = '700 16px Gabarito, sans-serif'; const s = x.floors + '. korrus', w = g.measureText(s).width + 26; g.fillStyle = '#ffd21f'; g.beginPath(); g.roundRect(W - 14 - w, y - 16, w, 32, 16); g.fill(); g.fillStyle = '#2b1e00'; g.textAlign = 'center'; g.fillText(s, W - 14 - w / 2, y + 6); });
      // torn
      const back = junk.filter(function (j) { return j.va < 0 || j.vb < 0; }), front = junk.filter(function (j) { return !(j.va < 0 || j.vb < 0); }), bit = function (j) { const p = rect4(j.f, j.h + FH / 2), cx = (p[0][0] + p[2][0]) / 2, cy = (p[0][1] + p[2][1]) / 2; j.f.al = Math.max(0, Math.min(1, 2 - j.t * 1.3)); if (cy > H + 200 || !j.f.al) return; g.globalAlpha = j.f.al; spin(j.r, cx, cy, function () { block(j.f, j.h, n, 0); }); g.globalAlpha = 1; };
      back.forEach(bit);
      floors.forEach(function (f, k) { if (!k) return; const h = (k) * FH; if (Y(f.a, f.b, h + FH) > H + 4 || Y(f.a + f.wa, f.b + f.wb, h) < -40) return; f.band = k % 5 === 0; const lit = ease((see - 13 - (k * 37 % 7) * 0.6) / 5); block(f, h, lit, k === count() && phase === 'play' ? 0 : 1); });
      const f = top(), h = floors.length * FH;
      if (mod && count() >= 0) {
        const m = Object.assign({}, mod); m[mod.ax] += mod.p; m.band = floors.length % 5 === 0; const tp = count() ? rect4(f, h) : rect4({ a: -1.1, b: -1.1, wa: 6.2, wb: 6.2 }, h);
        g.save(); poly(tp); g.clip(); poly(rect4(m, h)); g.fillStyle = 'rgba(10,16,50,' + (0.30 + 0.25 * (1 - Math.min(1, (mod.h - h) / HANG))) + ')'; g.fill(); g.restore();
        const p = rect4(m, mod.h + FH), hx = (p[0][0] + p[2][0]) / 2, hy = p[0][1] - 2.1 * S; if (mod.st === 'swing') { g.strokeStyle = n > 0.5 ? '#c9d2ee' : '#39414f'; g.lineWidth = Math.max(1.5, 0.045 * S); g.beginPath(); p.forEach(function (v) { g.moveTo(hx, hy); g.lineTo(v[0], v[1]); }); g.moveTo(hx, hy); g.lineTo(hx, -10); g.stroke(); g.fillStyle = '#f2b21d'; g.beginPath(); g.roundRect(hx - 0.22 * S, hy - 0.36 * S, 0.44 * S, 0.5 * S, 0.1 * S); g.fill(); }
        block(m, mod.h, n, 0); if (mod.st === 'swing') { g.strokeStyle = n > 0.5 ? '#c9d2ee' : '#39414f'; g.lineWidth = Math.max(1.5, 0.045 * S); g.beginPath(); p.forEach(function (v) { g.moveTo(hx, hy); g.lineTo(v[0], v[1]); }); g.stroke(); }
      }
      if (phase !== 'play' && count()) roof(f, h, n);
      if (gy < H) board(n);
      front.forEach(bit); sky2(false);
      fx.forEach(function (e) {
        const k = e.t / e.d;
        if (e.k === 'ring') { const o = k * 0.9, r = { a: e.f.a - o, b: e.f.b - o, wa: e.f.wa + 2 * o, wb: e.f.wb + 2 * o }; g.globalAlpha = 1 - k; poly(rect4(r, e.h)); g.strokeStyle = '#fff'; g.lineJoin = 'round'; g.lineWidth = 5 * (1 - k) + 1; g.stroke(); }
        else if (e.k === 'dust') { g.globalAlpha = (1 - k) * 0.7; g.fillStyle = '#f2ead9'; g.beginPath(); g.arc(X(e.a, e.b) + e.vx * e.t * S, Y(e.a, e.b, e.h) - e.vy * e.t * S * 0.5, e.r * S * (1 + k), 0, 7); g.fill(); }
        else if (e.k === 'bit') { g.globalAlpha = 1 - k * k; g.save(); g.translate(e.x, e.y); g.rotate(e.a); g.fillStyle = e.c; g.fillRect(-e.r, -e.r * 0.6 * Math.cos(e.a * 2), 2 * e.r, 1.2 * e.r * Math.cos(e.a * 2)); g.restore(); }
        else { const s = Math.max(24, U * 0.62) * (k < 0.15 ? 0.6 + k / 0.15 * 0.4 : 1); g.globalAlpha = Math.min(1, (1 - k) * 3); g.font = '800 ' + s + 'px Gabarito, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = s * 0.24; g.strokeStyle = 'rgba(15,18,45,.85)'; g.fillStyle = '#fff'; const x = X(2, 2), y = Y(2, 2, e.h) - k * 26 + 2.6 * U; g.strokeText(e.s, x, y); g.fillText(e.s, x, y); }
        g.globalAlpha = 1;
      });
    }
    // Pööratud tükk: setTransform asendatakse ajutiselt pööratud maatriksiga.
    function spin(r, cx, cy, fn) {
      const st = g.setTransform, c = Math.cos(r), s = Math.sin(r), x0 = cx * dpr, y0 = cy * dpr;
      g.setTransform = function (a, b, d, e, x, y) { const X1 = x - x0, Y1 = y - y0; st.call(g, c * a - s * b, s * a + c * b, c * d - s * e, s * d + c * e, x0 + c * X1 - s * Y1, y0 + s * X1 + c * Y1); };
      try { fn(); } finally { delete g.setTransform; } base();
    }
    function frame(t) { if (dead) return; raf = requestAnimationFrame(frame); const dt = Math.min(0.034, (t - last) / 1000 || 0); last = t; if (document.hidden || (phase === 'end' && endT > 6)) return; advance(dt); draw(); }

    // ---- lõpp ----
    function result() { const w = won(); return { module: 'tower-game', score: score, floors: count(), exact: exact, bestStreak: bestStreak, prize: w ? w.prize : '', elapsedSec: Math.round(time), completed: phase === 'end', rewardCode: w ? prefix + w.floors : '' }; }
    function end() {
      if (phase !== 'play') return; phase = 'end'; endT = 0; mod = null; q('take').hidden = true; root.classList.add('is-end'); const k = token;
      if (count() >= goals[0].floors) setTimeout(function () { if (!dead && k === token) { confetti(90); sound('win'); } }, calm ? 0 : 900);
      setTimeout(function () { if (!dead && k === token) card(); }, calm ? 60 : 1900);
    }
    function card() {
      const r = result(), n = count(), rec = n > best, x = goals.find(function (y) { return n < y.floors; }), o = q('over'); if (rec) { best = n; try { localStorage.setItem(BEST, String(best)); } catch (_) {} }
      Core.emit(host, 'complete', r, opts.onComplete); o.hidden = false;
      o.innerHTML = '<div class="tg-card" role="dialog" aria-label="Tulemus"><p class="tg-card__n"><b>' + n + '</b> ' + (n === 1 ? 'korrus' : 'korrust') + '</p><p class="tg-card__sub">' + r.score + ' pt, ' + exact + ' täpset' + (rec && n ? ', uus rekord' : best ? ', rekord ' + best : '') + '</p>' +
        (r.rewardCode ? '<p class="tg-card__code"><span>' + esc(r.prize) + '</span>Kood <strong>' + esc(r.rewardCode) + '</strong></p>' : '<p class="tg-card__code"><span>' + esc(x.prize) + '</span>Jäi puudu ' + (x.floors - n) + (x.floors - n === 1 ? ' korrus' : ' korrust') + '</p>') +
        '<div class="tg-card__row"><button type="button" class="tg-go" data-tg-again>Ehita uuesti</button><button type="button" class="tg-alt" data-tg-continue>Edetabel</button></div></div>';
    }
    function start() {
      token += 1; floors = [{ a: 0, b: 0, wa: SIZE, wb: SIZE, ua: 0, ub: 0, v: 0, hit: 0 }]; fx = []; junk = []; score = streak = bestStreak = exact = time = cam = endT = kick = 0; zoom = 1; phase = 'play';
      q('over').hidden = true; q('hint').classList.remove('is-off'); root.classList.remove('is-end'); add(0); paintCount(); hang();
    }
    function key(ev) { if (ev.key === ' ' || ev.key === 'Enter' || ev.key === 'ArrowDown') { if (!ev.repeat) drop(); ev.preventDefault(); } }
    function click(ev) {
      const on = function (k) { return ev.target.closest('[data-tg-' + k + ']'); };
      if (on('take')) end(); else if (on('new') || on('again')) start(); else if (on('sound')) { if (Core.Sound) q('sound').innerHTML = ICON.sound(Core.Sound.toggle()); }
      else if (on('continue')) { const r = result(); Core.emit(host, 'submit', r, opts.onSubmit); if (typeof opts.onContinue === 'function') opts.onContinue(r); }
    }
    const tap = function (ev) { if (ev.button > 0) return; drop(); };
    root.addEventListener('click', click); cv.addEventListener('pointerdown', tap); cv.addEventListener('keydown', key);
    const ro = window.ResizeObserver ? new ResizeObserver(fit) : null; if (ro) ro.observe(root); else window.addEventListener('resize', fit);
    start(); fit(); raf = requestAnimationFrame(frame);

    return {
      reset: start, drop: drop, getState: result,
      peek: function () { return { phase: phase, floors: count(), mod: mod && { p: mod.p, st: mod.st, d: mod.d, t: mod.t }, wa: top().wa, wb: top().wb, speed: speed() }; },
      tick: function (sec) { for (let i = 0; i < sec * 60; i += 1) advance(1 / 60); },
      forceWin: function () { if (dead || phase === 'end') return; while (count() < 31) { const t = top(); floors.push(Object.assign({}, t, { v: Math.floor(count() / 5) % 4, hit: 0 })); } score = Math.max(score, 1240); cam = count() * FH; q('score').textContent = score; paintCount(); end(); },
      destroy: function () { if (dead) return; dead = true; cancelAnimationFrame(raf); if (ro) ro.disconnect(); window.removeEventListener('resize', fit); host.innerHTML = ''; Core.emit(host, 'close', { module: 'tower-game' }, opts.onClose); }
    };
  }
  AdModules.TowerGame = Object.freeze({ mount: mount });
})(window);
