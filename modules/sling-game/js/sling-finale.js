/* Angry Kremlinsi finaal: riigitelevisioon katkestab saate ja näitab balletti. Laaditakse alles pärast viimast taset (js/sling-shell.js).
 * SlingFinale.play(canvas, { base, t, rects, audio, onEnd }) -> { stop(), skip() }
 * Aeg käib muusika taktides (BAR s). Tegelased joonistab SlingRig, siin on ainult lava, tütüd ja jalad. */
(function (root) {
  'use strict';
  var BEAT = 0.52, BAR = BEAT * 4, INK = '#341919', T0 = 3.2, ACT2 = 3.8, END = 14.2;   // T0: enne muusikat katkeb pilt ja tuleb pealkiri. Taktid: 0..4 väikesed luiged, 4..8 meie tegelased, 8..12 pealik ja droon, 12..14 ilutulestik
  function ss(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  function mix(a, b, k) { return a + (b - a) * k; }
  function back(x) { x = Math.max(0, Math.min(1, x)) - 1; return 1 + 2.2 * x * x * x + 1.2 * x * x; }
  function play(cv, o) {
    var x = cv.getContext('2d'), T = o.t, dead = false, raf = 0, t0 = 0, W = 0, H = 0, D = 1, R = 30, cx = 0, fl = 0, back0 = null, cur = null, val = null, noise = null, ended = false, conf = [], burstDone = false, last = 0, nar = false, hz = 0, sparks = [], nextFw = 0, still = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var city = new Image(), air = new Image(); city.onload = function () { back0 = null; }; city.src = o.base + 'img/bg/linn.webp'; air.src = o.base + 'img/drone.webp';
    var CAST = ['split', 'basic', 'boost', 'heavy', 'bomb'], NEWS = ['Tehnilistel põhjustel näitame balletti.', 'Midagi ei juhtunud.', 'Kindlus lammutati plaanipäraselt.', 'Sild on terve, lihtsalt vee all.', 'Kes riiki juhib, selgub pärast vaheaega.'].map(T).join('     ★     ');
    function mk(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * D)); c.height = Math.max(1, Math.round(h * D)); var g = c.getContext('2d'); g.scale(D, D); return [c, g]; }
    function size() {
      var w = cv.clientWidth, h = cv.clientHeight, d = Math.min(1.5, root.devicePixelRatio || 1); if (w === W && h === H && back0) return; W = w; H = h; D = d; cv.width = Math.round(w * d); cv.height = Math.round(h * d);
      cx = W / 2; nar = W < H * 0.8; R = nar ? Math.min((W - 40) / 7.7, H / 11) : Math.min(W * 0.84 / 12.4, H / 7.6); fl = Math.min(H - 58, H * (nar ? 0.56 : 0.5) + R * (nar ? 2.6 : 2.7)); hz = fl - R * (nar ? 2.3 : 1.5); paint();
    }
    function paint() {   // lava, eesriie ja kardina ülaserv: kord valmis, kaadris ainult drawImage
      var q = mk(W, H), g = q[1], i, G; back0 = q[0];
      G = g.createLinearGradient(0, 0, 0, hz); G.addColorStop(0, '#101a3c'); G.addColorStop(1, '#5b6fae'); g.fillStyle = G; g.fillRect(0, 0, W, hz);
      var mr = R * 1.7, my = hz - R * 4.1; G = g.createRadialGradient(cx, my, mr * 0.6, cx, my, mr * 3.2); G.addColorStop(0, 'rgba(255,248,215,.55)'); G.addColorStop(1, 'rgba(255,248,215,0)'); g.fillStyle = G; g.fillRect(0, 0, W, hz); g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(cx, my, mr, 0, 7); g.fill(); g.fillStyle = 'rgba(214,200,160,.5)'; [[-.4, -.2, .22], [.3, .3, .3], [.35, -.45, .14]].forEach(function (c) { g.beginPath(); g.arc(cx + c[0] * mr, my + c[1] * mr, c[2] * mr, 0, 7); g.fill(); });
      if (city.width) { var ch = R * 5, cw = ch * city.width / city.height; g.globalAlpha = 0.5; for (i = -1; i * cw < W; i++) g.drawImage(city, i * cw + (cx % cw), hz - ch, cw + 1, ch); g.globalAlpha = 1; }
      G = g.createLinearGradient(0, hz - R * 0.9, 0, hz); G.addColorStop(0, '#8fa6d8'); G.addColorStop(1, '#3b4d86'); g.fillStyle = G; g.fillRect(0, hz - R * 0.9, W, R * 0.9 + 1);
      G = g.createLinearGradient(0, hz, 0, H); G.addColorStop(0, '#b9794a'); G.addColorStop(1, '#5b2f1c'); g.fillStyle = G; g.fillRect(0, hz, W, H - hz); g.strokeStyle = 'rgba(52,25,25,.4)'; g.lineWidth = 2; for (i = -14; i <= 14; i++) { g.beginPath(); g.moveTo(cx + i * R * 0.9, hz); g.lineTo(cx + i * R * 2.1, H); g.stroke(); } g.lineWidth = 4; g.strokeStyle = INK; g.beginPath(); g.moveTo(0, hz); g.lineTo(W, hz); g.stroke();
      var kw = W / 2 + 24; q = mk(kw, H); g = q[1]; cur = [q[0], kw]; var n = Math.max(5, Math.round(kw / 46)), fw = kw / n;
      for (i = 0; i < n; i++) { G = g.createLinearGradient(i * fw, 0, (i + 1) * fw, 0); G.addColorStop(0, '#7c1613'); G.addColorStop(0.35, '#d8402f'); G.addColorStop(0.6, '#b52a20'); G.addColorStop(1, '#65100f'); g.fillStyle = G; g.fillRect(i * fw, 0, fw + 1, H); }
      g.fillStyle = '#e9b23a'; g.fillRect(0, H - 44, kw, 9); g.fillStyle = INK; g.fillRect(0, H - 46, kw, 2); g.fillRect(0, H - 35, kw, 2);
      var vh = Math.max(34, R * 1.15); q = mk(W, vh + 20); g = q[1]; val = [q[0], vh + 20]; n = Math.max(5, Math.round(W / 130)); fw = W / n;
      for (i = 0; i < n; i++) { G = g.createLinearGradient(0, 0, 0, vh); G.addColorStop(0, '#7c1613'); G.addColorStop(1, '#d8402f'); g.fillStyle = G; g.beginPath(); g.moveTo(i * fw, 0); g.lineTo((i + 1) * fw, 0); g.lineTo((i + 1) * fw, vh * 0.5); g.quadraticCurveTo((i + 0.5) * fw, vh * 1.5, i * fw, vh * 0.5); g.closePath(); g.fill(); g.lineWidth = 9; g.strokeStyle = INK; g.stroke(); g.lineWidth = 5; g.strokeStyle = '#f3c13a'; g.beginPath(); g.moveTo((i + 1) * fw, vh * 0.5); g.quadraticCurveTo((i + 0.5) * fw, vh * 1.5, i * fw, vh * 0.5); g.stroke(); }
      if (!noise) { noise = document.createElement('canvas'); noise.width = noise.height = 160; var nx = noise.getContext('2d'), id = nx.createImageData(160, 160); for (i = 0; i < id.data.length; i += 4) { var v = Math.random() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } nx.putImageData(id, 0, 0); }
    }
    function snow(a) { x.globalAlpha = a; var z = 2.4 * 160, ox = -Math.random() * z, oy = -Math.random() * z; for (var i = 0; i * z + ox < W; i++) for (var j = 0; j * z + oy < H; j++) x.drawImage(noise, i * z + ox, j * z + oy, z + 1, z + 1); x.globalAlpha = 1; }
    function rig(key, st, r, ang, n, id, look) { if (root.SlingRig) root.SlingRig.draw(x, key, { state: st, t: n, hp: 1, r: r, tension: 0, look: look || { x: 0, y: 0 }, id: 'fin' + id }, x.px, x.py, ang, n); }
    // poosid taktide kaupa: y hüpe (R), sq kükk, tilt, spin (tütü pööre), a ja b jalgade nurgad
    function pose(b, i) {
      var k = b * 4, e = i % 2 ? 1 : -1, p = { y: 0, sq: 0, tilt: 0, spin: 0, a: 0.1, b: -0.1 }, u;
      if (b < 2) { p.a = 0.28 * Math.sin(k * 9 + i); p.b = -p.a; p.y = 0.05 * Math.abs(Math.sin(k * 9 + i)); p.tilt = 0.05 * Math.sin(k * 3.14); }
      else if (b < 3) { u = Math.sin(k * Math.PI) * 0.5 + 0.5; p.sq = u * 0.45; p.a = 0.12 + u * 0.55; p.b = -p.a; }
      else if (b < 4) { u = ss(3, 4, b); p.spin = u * 18.85; p.y = 0.12 * Math.sin(u * 3.14); p.a = 0; p.b = -1.05 * Math.sin(u * 3.14); }
      else if (b < 5) { u = Math.max(0, Math.sin((k - i * 0.35) * Math.PI)); p.y = u * 1.05; p.a = 0.1 + u * 0.95; p.b = -p.a; }
      else if (b < 7.2) { u = Math.sin(k * Math.PI / 2); p.tilt = 0.2 * u * e; p.a = u * e > 0 ? 1.15 * u * e : 0.05; p.b = u * e < 0 ? 1.15 * u * e : -0.05; p.y = 0.08 * Math.abs(u); }
      else { u = Math.abs(Math.sin(k * Math.PI)); p.y = u * 0.8; p.a = 0.1 + u * 0.8; p.b = -p.a; p.tilt = 0.08 * Math.sin(k * 3.14) * e; }
      return p;
    }
    function smooth(b, i) { var c = pose(b, i), m = Math.floor(b), d = b - m; if ([2, 3, 4, 5].indexOf(m) < 0 || d > 0.16) return c; var q = pose(m - 0.0001, i), k = ss(0, 0.16, d), r = {}; if (m === 4) q.spin = 0; for (var n in c) r[n] = n === 'spin' ? c[n] : mix(q[n], c[n], k); return r; }
    // meie tegelased: kitsal ekraanil kahes reas, et nad oleksid suured
    function dancer(i, b, n) {
      var p = smooth(b, i), bk = nar && (i === 0 || i === 4), k = bk ? 0.86 : 1, e = ss(0, 1.7, b - Math.abs(i - 2) * 0.12), side = i < 2 ? -1 : 1, home = cx + (nar ? [-1.32, -2.42, 0, 2.42, 1.32][i] : (i - 2) * 2.32) * R, X = mix(cx + side * (W / 2 + R * (2 + Math.abs(i - 2) * 2.2)), home, e);
      if (i === 2) { X = cx; var dr = ss(-0.3, 0.2, b); p.y = b < 0.2 ? (1 - dr * dr) * (fl / R + 2) : p.y; if (b >= 0.2 && b < 0.6) p.sq = Math.sin((b - 0.2) / 0.4 * Math.PI) * 0.8; }
      figure(X, fl - (bk ? R * 1.35 : 0), R * k, 'projectile:' + CAST[i], p, n + i * 37, i, b > 7.1 || (b > 4 && b < 5) ? 'cheer' : 'idle', { x: b > 5.1 && b < 7.6 ? (cx - X) / (W / 2) : 0, y: b > 6.4 && b < 7.6 ? -0.6 : 0 }, i === 2 ? 0.92 : 0.96);
    }
    // väikeste luikede tants: neli ülemust käest kinni, kolmas jääb poole takti võrra maha
    var LITTLE = ['foe-1', 'foe-2', 'foe-3', 'foe-4'], KICK = 3.98;
    function little(b, t, n) {
      if (b > KICK + 1.6) return; var r = Math.min(R * (nar ? 0.88 : 1.02), (W - 50) / 9.6), gap = r * 2.36, k = b * 4, inn = ss(0.1, 1.0, b), sway = Math.sin(b * Math.PI / 2) * r * 0.55 * ss(1, 1.3, b), P = [], i, q;
      for (i = 0; i < 4; i++) {
        var late = i === 2 && b > 1.9 ? 0.5 : 0, u = k * 2 - late, st = Math.floor(u), f = u - st, up = Math.sin(f * Math.PI), p = { y: 0.13 * up, sq: 0.12 * (1 - up), tilt: 0.05 * Math.sin((k - late) * Math.PI / 2), spin: k * 0.3, a: st % 2 ? 0.75 * up : 0.05, b: st % 2 ? -0.05 : -0.75 * up }, X = cx + (i - 1.5) * gap - (1 - inn) * (W / 2 + gap * 2.4) + sway, Y = 0, a = 0;
        if (b > KICK) { q = (b - KICK) * BAR; var dir = i < 2 ? -1 : 1; X += dir * q * r * (7 + (i % 3) * 2); Y = -q * r * (15 + i % 2 * 3) + q * q * r * 13; a = dir * q * 7; p.a = 0.9 * Math.sin(q * 20); p.b = -p.a; p.y = 0; }
        P.push([X, Y, p, a]);
      }
      for (i = 0; i < 4; i++) { q = P[i]; var look = { x: Math.floor(b * 2) % 2 ? 0.9 : -0.9, y: 0 }; if (b > 3.55) look = { x: 0, y: -1 };
        x.save(); if (q[3]) { x.translate(q[0], fl + q[1] - r); x.rotate(q[3]); x.translate(-q[0], -(fl - r)); } figure(q[0], fl, r, 'target:' + LITTLE[i], q[2], n + i * 23, LITTLE[i], b > 3.55 ? 'scared' : 'idle', look, 0.98, !!q[3]); x.restore(); }
      if (b <= KICK) for (i = 0; i < 3; i++) {   // käed ristis nagu päris etenduses
        var A = P[i], B = P[i + 1], ay = fl - r * 1.35 - A[2].y * r, by = fl - r * 1.35 - B[2].y * r; [[INK, 0.27], ['#f1b795', 0.15]].forEach(function (c) { x.strokeStyle = c[0]; x.lineWidth = r * c[1]; x.lineCap = 'round'; x.beginPath(); x.moveTo(A[0] + r * 0.82, ay); x.quadraticCurveTo((A[0] + B[0]) / 2, Math.max(ay, by) + r * 0.7, B[0] - r * 0.82, by); x.stroke(); });
      }
      say(T('Kommentaare ei ole.'), P[0][0] + r * 0.2, fl - r * 3.35, back(ss(1.5, 1.62, b)) * (1 - ss(2.35, 2.45, b)));
      say(T('Ma ei tahtnud tulla!'), P[2][0], fl - r * 3.85, back(ss(2.55, 2.67, b)) * (1 - ss(3.4, 3.5, b)));
    }
    function figure(X, floor, R, key, p, n, id, state, look, hk, noSh) {
      var leg = R * 1.05, hip = floor - leg * (1 - p.sq * 0.55) - p.y * R, fl = floor; if (!noSh) {
      x.fillStyle = 'rgba(30,12,12,' + Math.max(0.05, 0.32 - p.y * 0.1) + ')'; x.beginPath(); x.ellipse(X, fl + 3, Math.max(1, R * (0.85 - p.y * 0.1)), R * 0.13, 0, 0, 7); x.fill(); }
      x.save(); x.translate(X, hip); x.rotate(p.tilt);
      [[-0.2, p.b], [0.2, p.a]].forEach(function (q) {   // jalg: põlv ja roosa baletikinga
        var hx = q[0] * R, len = leg * 0.96, kx = hx + Math.sin(q[1]) * len * 0.5 + (p.sq * 0.35 * R) * (q[0] < 0 ? -1 : 1), ky = Math.cos(q[1]) * len * 0.5 * (1 - p.sq * 0.4), fx = hx + Math.sin(q[1]) * len, fy = Math.cos(q[1]) * len * (1 - p.sq * 0.55), an = Math.atan2(fy - ky, fx - kx);
        x.lineCap = x.lineJoin = 'round'; x.strokeStyle = INK; x.lineWidth = R * 0.24; x.beginPath(); x.moveTo(hx, 0); x.lineTo(kx, ky); x.lineTo(fx, fy); x.stroke(); x.strokeStyle = '#ffe9dc'; x.lineWidth = R * 0.13; x.stroke();
        x.save(); x.translate(fx, fy); x.rotate(an); x.fillStyle = '#f08fae'; x.strokeStyle = INK; x.lineWidth = Math.max(1.5, R * 0.055); x.beginPath(); x.ellipse(-R * 0.05, 0, R * 0.24, R * 0.11, 0, 0, 7); x.fill(); x.stroke(); x.restore();
      });
      var tw = R * (1.28 + 0.12 * Math.min(1, Math.abs(Math.sin(p.spin))) + Math.min(1, p.y) * 0.1), lift = Math.min(1, p.y) * 0.12 - p.sq * 0.05;   // tütü: kaks sakilist kihti, pöördel libisevad voldid
      for (var L = 0; L < 2; L++) { x.beginPath(); for (var j = 0; j <= 26; j++) { var a = j / 26 * Math.PI * 2, rr = 1 + 0.07 * Math.cos(j * Math.PI) - L * 0.2; x.lineTo(Math.cos(a) * tw * rr, -R * 0.1 - L * R * 0.1 + Math.sin(a) * R * (0.3 - L * 0.07 - lift)); } x.closePath(); x.fillStyle = L ? '#ffffff' : '#dfe8fa'; x.fill(); x.lineWidth = Math.max(1.5, R * 0.06); x.strokeStyle = INK; x.stroke(); }
      x.strokeStyle = 'rgba(120,140,190,.6)'; x.lineWidth = Math.max(1, R * 0.035); for (j = 0; j < 9; j++) { a = p.spin + j / 9 * Math.PI * 2; if (Math.sin(a) < -0.1) continue; x.beginPath(); x.moveTo(Math.cos(a) * tw * 0.3, -R * 0.16); x.lineTo(Math.cos(a) * tw * 0.92, -R * 0.1 + Math.sin(a) * R * 0.27); x.stroke(); }
      x.px = X; x.py = hip - R * 0.95; x.translate(0, -R * 0.95); rig(key, state, R * hk, 0, n, id, look); x.restore();
    }
    function say(txt, X, Y, k) {
      if (k <= 0.01) return; var fs = Math.max(14, Math.min(20, R * 0.5)); x.font = fs + 'px "AK Display", Rubik, sans-serif'; var w = x.measureText(txt).width + 26, h = fs * 2.1, mg = Math.max(W * 0.07, 26) + 8, bx = Math.max(mg, Math.min(W - w - mg, X - w / 2)); x.save(); x.translate(X, Y); x.scale(k, k); x.translate(-X, -Y);
      x.beginPath(); x.roundRect ? x.roundRect(bx, Y - h - 10, w, h, 12) : x.rect(bx, Y - h - 10, w, h); x.fillStyle = '#fff8e7'; x.strokeStyle = INK; x.lineWidth = 3; x.stroke(); x.fill(); x.beginPath(); x.moveTo(X - 8, Y - 11); x.lineTo(X, Y); x.lineTo(X + 8, Y - 11); x.fill(); x.beginPath(); x.moveTo(X - 8, Y - 10); x.lineTo(X, Y); x.lineTo(X + 8, Y - 10); x.stroke();
      x.fillStyle = '#8e2117'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, bx + w / 2, Y - h / 2 - 9); x.restore(); x.textBaseline = 'alphabetic';
    }
    function pic(k, ax, ay, s) { var r = o.rects[k]; if (air.width && r) x.drawImage(air, r[0], r[1], r[2], r[3], -ax * s, -ay * s, r[2] * s, r[3] * s); }
    function drone(X, Y, tilt, t) {
      var s = R / 62; x.save(); x.translate(X, Y); x.rotate(tilt); [-120, 120].forEach(function (d, i) { x.fillStyle = 'rgba(225,232,242,.45)'; x.beginPath(); x.ellipse(d * s, -75 * s, 62 * s, 7 * s, 0, 0, 7); x.fill(); x.save(); x.translate(d * s, -75 * s); x.scale(Math.cos(t * 47 + i), 1); pic('tiivik', 57, 7, s); x.restore(); }); pic('droon', 140, 79, s); x.restore();
    }
    function boss(b, t, n) {   // pealik tuleb eeslavale kummardama, droon korjab ta konksuga ära
      var r = R * 1.15, g0 = fl + R * 0.75 - r, X = mix(W + r * 2, cx, ss(5, 6, b)), up = ss(6.85, 7.75, b), Y = g0 - up * up * (g0 + r * 4), dx = mix(-R * 4, cx, ss(6.05, 6.7, b)) + ss(6.9, 8, b) * W * 0.16, dy = mix(R, g0 - r - R * 1.5, ss(6.2, 6.8, b)) - up * up * (g0 + r * 4);
      if (b > 5 && b < 7.9) { X += ss(6.9, 8, b) * W * 0.16; x.save(); if (up < 0.02) { x.fillStyle = 'rgba(30,12,12,.3)'; x.beginPath(); x.ellipse(X, g0 + r + 2, r * 0.9, r * 0.13, 0, 0, 7); x.fill(); } var sw = up > 0 ? Math.sin(t * 5) * 0.16 * (1 - up * 0.4) : ss(5, 6, b) < 1 ? (cx - X) / r : 0; x.translate(X, Y); x.px = X; x.py = Y; x.rotate(up > 0 ? sw : 0); rig('target:foe-5', b > 6.6 ? 'scared' : 'idle', r, up > 0 ? 0 : sw, n, 'boss', { x: b > 6.1 ? 0 : -0.6, y: b > 6.1 ? -1 : 0 }); x.restore(); }
      if (b > 6 && b < 8.1) { if (up > 0) { x.strokeStyle = '#5a4630'; x.lineWidth = 4; x.beginPath(); x.moveTo(dx, dy + R * 0.9); x.lineTo(X, Y - r * 0.9); x.stroke(); } drone(dx, dy, up > 0 ? 0.12 : 0.16 * (1 - ss(6.4, 6.8, b)), t); }
      say(T('Kus mu pressisekretär on?'), Math.min(X, W - 40), g0 - r - 4, back(ss(5.7, 5.85, b)) * (1 - ss(6.5, 6.62, b)));
    }
    // ilutulestik linna kohal, löögid taktis
    function fireworks(b, dt) {
      if (still) return; if (b > 12 && b < 13.9 && b >= nextFw) { nextFw = Math.max(b, nextFw) + 0.125; var fx = cx + (Math.random() - 0.5) * W * 0.78, fy = H * 0.1 + Math.random() * Math.max(40, hz * 0.5), c = [['#ffd500', '#fff3a0'], ['#3f8ff0', '#bfe0ff'], ['#ff7a5a', '#ffe0c0']][Math.floor(Math.random() * 3)], sp = R * (2.6 + Math.random() * 1.6); for (var i = 0; i < 30; i++) { var a = i / 30 * 6.283, v = sp * (i % 2 ? 1 : 0.62); sparks.push({ x: fx, y: fy, vx: Math.cos(a) * v * 1.5, vy: Math.sin(a) * v * 1.5, t: 0, c: c[i % 2] }); } }
      x.save(); x.globalCompositeOperation = 'lighter'; x.lineCap = 'round'; for (i = sparks.length - 1; i >= 0; i--) { var q = sparks[i]; q.t += dt; if (q.t > 1.3) { sparks.splice(i, 1); continue; } var k = Math.exp(-2.4 * dt); q.vx *= k; q.vy = q.vy * k + R * 1.1 * dt; q.x += q.vx * dt; q.y += q.vy * dt; x.globalAlpha = Math.min(1, (1.3 - q.t) * 1.6); x.strokeStyle = q.c; x.lineWidth = Math.max(2, R * 0.07); x.beginPath(); x.moveTo(q.x, q.y); x.lineTo(q.x - q.vx * 0.07, q.y - q.vy * 0.07); x.stroke(); } x.restore();
    }
    // suur pealkiri: täht tähe haaval, kuldne
    function title(txt, sub, X, Y, fs, k, out) {
      if (k <= 0 || out >= 1) return; x.save(); x.globalAlpha = 1 - out; x.font = fs + 'px "AK Display", Rubik, sans-serif'; var w = x.measureText(txt).width, f = Math.min(1, (W - 40) / w); x.translate(X, Y - out * 30); x.scale(f, f); x.textAlign = 'left'; x.lineJoin = 'round'; var px = -w / 2, L = txt.split(''), N = L.length;
      L.forEach(function (c, i) { var u = Math.max(0, Math.min(1, k * (N + 5) / 5 - i / 5)), cw = x.measureText(c).width; if (u > 0) { x.save(); x.translate(px + cw / 2, (1 - back(u)) * -60); x.scale(back(u), back(u)); x.lineWidth = fs * 0.2; x.strokeStyle = INK; x.strokeText(c, -cw / 2, 0); var G = x.createLinearGradient(0, -fs * 0.7, 0, 0); G.addColorStop(0, '#fff3b0'); G.addColorStop(1, '#f0a92a'); x.fillStyle = G; x.fillText(c, -cw / 2, 0); x.restore(); } px += cw; });
      if (sub && k >= 0.7) { x.globalAlpha *= ss(0.7, 1, k); x.textAlign = 'center'; x.font = fs * 0.34 + 'px "AK Display", Rubik, sans-serif'; x.lineWidth = fs * 0.1; x.strokeStyle = INK; x.strokeText(sub, 0, fs * 0.62); x.fillStyle = '#fff8e7'; x.fillText(sub, 0, fs * 0.62); } x.restore();
    }
    function confetti(dt) {
      if (!burstDone && !still) { burstDone = true; for (var i = 0; i < 170; i++) conf.push({ x: cx + (Math.random() - 0.5) * W, y: -Math.random() * H * 1.6 - 10, v: 90 + Math.random() * 110, a: Math.random() * 6.3, w: 0.6 + Math.random(), c: ['#0057b7', '#ffd500', '#ffd500', '#0057b7', '#fff8e7'][i % 5] }); }
      conf.forEach(function (q) { q.y += q.v * dt; q.a += dt * 4 * q.w; x.save(); x.translate(q.x + Math.sin(q.a) * 18, q.y); x.rotate(q.a); x.scale(1, Math.cos(q.a * 1.7)); x.fillStyle = q.c; x.fillRect(-R * 0.13, -R * 0.08, R * 0.26, R * 0.16); x.restore(); });
    }
    function frame(now) {
      if (dead) return; raf = root.requestAnimationFrame(frame); size(); if (!t0) t0 = last = now; var t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000), n = Math.floor(t * 60), b = (t - T0) / BAR; last = now;
      x.setTransform(D, 0, 0, D, 0, 0);
      if (b < 0) {   // saade katkeb: lumesadu ja teade
        // mängu pilt hakkab hüplema ja kaob lumesajusse, siis teade, siis kinnine eesriie ja pealkiri
        x.clearRect(0, 0, W, H); var br = ss(0, 0.7, t); x.fillStyle = 'rgba(17,17,17,' + br * 0.9 + ')'; x.fillRect(0, 0, W, H); if (!still) { snow(0.12 + 0.45 * br); if (t < 0.9) for (var g = 0; g < 5; g++) { x.fillStyle = 'rgba(255,255,255,' + 0.25 * Math.random() + ')'; x.fillRect(0, Math.random() * H, W, 3 + Math.random() * 26); } } CAST.forEach(function (k, i) { x.save(); x.globalAlpha = 0; x.translate(-999, -999); x.px = x.py = -999; rig('projectile:' + k, 'idle', R, 0, n, i); x.restore(); }); x.save(); x.globalAlpha = 0; x.translate(-999, -999); rig('target:foe-5', 'idle', R, 0, n, 'boss'); LITTLE.forEach(function (k) { rig('target:' + k, 'idle', R, 0, n, k); }); x.restore();
        var fs = Math.min(34, W / 13); x.font = fs + 'px "AK Display", Rubik, sans-serif'; x.textAlign = 'center'; var tx = T('Saade katkes plaanipäraselt'), tw = x.measureText(tx).width + 50, tk = back(ss(0.55, 0.85, t)) * Math.min(1, (W - 24) / tw); x.save(); x.translate(cx, H / 2); x.scale(tk, tk); x.fillStyle = '#1d3557'; x.fillRect(-tw / 2, -fs, tw, fs * 2); x.strokeStyle = '#fff8e7'; x.lineWidth = 4; x.strokeRect(-tw / 2, -fs, tw, fs * 2); x.fillStyle = '#fff'; x.fillText(tx, 0, fs * 0.34); x.restore();
        var kv = ss(1.75, 2.05, t); if (kv > 0) { x.save(); x.globalAlpha = kv; [0, 1].forEach(function (m) { x.save(); if (m) { x.translate(W, 0); x.scale(-1, 1); } x.drawImage(cur[0], -6, 0, cur[1], H); x.restore(); }); x.drawImage(val[0], 0, 0, W, val[1]); x.restore(); head(b, t); } return;
      }
      // kaamera: kulminatsiooniks aeglaselt lähemale
      var zm = 1 + 0.03 * ss(4, 9, b) + 0.02 * ss(10, 12, b); x.save(); x.translate(cx, fl); x.scale(zm, zm); x.translate(-cx, -fl);
      x.drawImage(back0, 0, 0, W, H); fireworks(b, dt);
      x.fillStyle = 'rgba(255,248,215,.55)'; for (var i = 0; i < 9; i++) { var gy = fl - R * (2.25 - i * 0.085), gw = R * (0.5 + 0.35 * Math.sin(t * 1.6 + i * 2.1)) * (1 + i * 0.12); x.fillRect(cx - gw + Math.sin(t + i) * R * 0.2, gy, gw * 2, 2); }
      x.save(); x.globalCompositeOperation = 'lighter'; [[-1, 0], [1, 2]].forEach(function (q) { var tx0 = cx + q[0] * W * 0.36, ex = b > 9 && b < 11 ? cx : cx + Math.sin(t * 0.8 + q[1]) * R * 3.4, G = x.createLinearGradient(0, 0, 0, fl); G.addColorStop(0, 'rgba(255,240,190,.24)'); G.addColorStop(1, 'rgba(255,240,190,.04)'); x.fillStyle = G; x.beginPath(); x.moveTo(tx0 - 8, 0); x.lineTo(tx0 + 8, 0); x.lineTo(ex + R * 1.7, fl); x.lineTo(ex - R * 1.7, fl); x.fill(); }); x.restore();
      var B = b - ACT2; little(b, t, n);
      if (B > -0.4) { (nar ? [0, 4, 1, 3, 2] : [0, 1, 3, 4, 2]).forEach(function (i) { if (i === 2 || B > 0) dancer(i, B, n); }); if (B > 0.16 && B < 0.5) { var rk = (B - 0.16) / 0.34; x.strokeStyle = 'rgba(255,240,190,' + (1 - rk) + ')'; x.lineWidth = 10 * (1 - rk) + 1; x.beginPath(); x.ellipse(cx, fl, R * (1 + rk * 7), R * (0.3 + rk * 1.4), 0, 0, 7); x.stroke(); } }
      if (B > 1.9 && B < 3.4) { var dq = (B - 1.9) / 1.5, ddx = mix(-R * 3, W + R * 3, dq), ddy = R * 2.6 + Math.sin(t * 2.4) * R * 0.2; drone(ddx, ddy, 0.12, t); x.save(); x.translate(ddx, ddy + R * 1.25); x.rotate(Math.sin(t * 3) * 0.12); x.translate(0, R * 0.9); pic('pott', 75, 92, R / 80); x.restore(); }
      boss(B, t, n);
      if (B > 12.55 - ACT2 && B < 14.3 - ACT2) { var bq = (B - 12.55 + ACT2) / 1.75, bx = mix(-R * 7, W + R * 7, bq), byy = Math.max(R * 1.5, nar ? hz * 0.3 : 0) + Math.sin(t * 2.2) * R * 0.15, bw = R * 3.4, bh = R * 1.25; drone(bx, byy, 0.1, t);   // droon veab üle lava lipu
        x.strokeStyle = '#5a4630'; x.lineWidth = 3; x.beginPath(); x.moveTo(bx, byy + R * 0.9); x.lineTo(bx - bw / 2, byy + R * 1.5); x.moveTo(bx, byy + R * 0.9); x.lineTo(bx + bw / 2, byy + R * 1.5); x.stroke(); x.beginPath(); for (i = 0; i <= 12; i++) x.lineTo(bx - bw / 2 + bw * i / 12, byy + R * 1.5 + Math.sin(t * 7 - i * 0.7) * R * 0.07); for (i = 12; i >= 0; i--) x.lineTo(bx - bw / 2 + bw * i / 12, byy + R * 1.5 + bh + Math.sin(t * 7 - i * 0.7 - 0.5) * R * 0.1); x.closePath(); x.fillStyle = '#fff8e7'; x.fill(); x.strokeStyle = INK; x.lineWidth = 4; x.stroke(); x.font = R * 0.85 + 'px "AK Display", Rubik, sans-serif'; x.textAlign = 'center'; x.fillStyle = '#cd3627'; x.fillText(T('Lõpp'), bx, byy + R * 2.42 + Math.sin(t * 7 - 4) * R * 0.07); }
      if (B > 7.4) confetti(dt); x.restore();
      // eesriie: avaneb alguses, sulgub lõpus; kitsaks surutud kardin lehvib servas
      var op = b < 10 ? ss(0.1, 1, b) : 1 - ss(END - 0.7, END, b), kw = mix(cur[1], Math.max(W * 0.07, 26), op), sw = Math.sin(t * 1.3) * 3 * op; x.drawImage(cur[0], -6 + sw * 0.4, 0, kw + sw, H); x.save(); x.translate(W + 6 - sw * 0.4, 0); x.scale(-1, 1); x.drawImage(cur[0], 0, 0, kw + sw, H); x.restore(); x.drawImage(val[0], 0, 0, W, val[1]);
      head(b, t);
      // riigiuudiste jooksev riba
      var th = Math.max(30, Math.min(40, H * 0.07)); x.fillStyle = '#1d3557'; x.fillRect(0, H - th, W, th); x.fillStyle = '#fff8e7'; x.fillRect(0, H - th, W, 3); x.font = th * 0.48 + 'px "AK Display", Rubik, sans-serif'; x.textAlign = 'left'; x.fillStyle = '#fff'; var nw = x.measureText(NEWS + '     ★     ').width, nxs = -(t * 70) % nw; for (i = 0; i * nw + nxs < W; i++) x.fillText(NEWS + '     ★     ', i * nw + nxs + 110, H - th * 0.32);
      var lb = T('UUDISED'), lw = x.measureText(lb).width + 24; x.fillStyle = '#cd3627'; x.fillRect(0, H - th + 3, lw, th); x.fillStyle = '#fff'; x.fillText(lb, 12, H - th * 0.32);
      if (b > END + 0.05) end();
    }
    function head(b, t) { title(T('Luikede järv').toUpperCase(), T('Riigitelevisiooni erisaade'), cx, H * 0.46, Math.min(110, H * 0.17), Math.min(1, (t - 2.0) / 1.0), ss(0.05, 0.4, b)); }
    function end() { if (ended) return; ended = true; if (o.onEnd) o.onEnd(); }
    size(); raf = root.requestAnimationFrame(frame); if (o.audio && o.audio.ballet) o.audio.ballet(true, T0, BEAT);
    return { stop: function () { dead = true; root.cancelAnimationFrame(raf); if (o.audio && o.audio.ballet) o.audio.ballet(false); }, skip: function () { if (ended || !t0) return; var b = (last - t0) / 1000; if (b < T0 + BAR * (END - 0.7)) { t0 = last - (T0 + BAR * (END - 0.7)) * 1000; if (o.audio && o.audio.ballet) o.audio.ballet(false); } }, get ended() { return ended; }, seek: function (b) { t0 = last - (T0 + BAR * b) * 1000; } };
  }
  root.SlingFinale = { play: play };
})(window);
