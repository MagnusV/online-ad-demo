/* Angry Kremlinsi finaal: kindlus on varemetes, rusude otsas läheb vana teler ise käima ja riigitelevisioon näitab „Luikede järve“ (nagu 1991. aastal).
 * Balletti tantsivad ülemused, meie tegelased on publik. Laaditakse alles pärast viimast taset (js/sling-shell.js).
 * SlingFinale.play(canvas, { base, t, rects, audio, onEnd }) -> { stop(), skip() }. Aeg käib muusika taktides (BAR s):
 * 0..4 väikesed luiged, 4..8 pealik katkestab saate ja droon haagib teleri külge, 8..11 teler lendab minema, 11.3 pauk linna taga,
 * 12.35 teler kukub puruks tagasi rusude otsa ja räägib ikka edasi, 13.92 droon lööb laua LÕPP ekraani ette, tegelased hüppavad teleri otsa ja kuu tõuseb selle taha.
 * Lõpus sõidab kaamera nii, et kokkuvõtte kaart mahub pildi kõrvale (room). */
(function (root) {
  'use strict';
  var BEAT = 0.52, BAR = BEAT * 4, INK = '#341919', T0 = 3.2, ON = 2.3, LIFT = 8, FAR = 10.7, BOOM = 11.25, HIT = 12.35, DROP = 13.92, END = 17.1, HD = 0.29;   // HD = hüppe kestus taktides
  var TV = { w: 608, h: 705, x0: 72, x1: 432, y0: 298, y1: 594, ax: 303, ay: 185 };   // teleri pilt: ekraan ja antenni jalg
  // tantsija osad atlases: [x, y, w, h, ülemine liigend x, y, alumine liigend x, y], kirjutab art/ballet/cut.py
  var KEHA = /*<KEHA>*/{"keha":[0,0,134,172,69.3,16.4,69.3,163.4],"kasi":[138,0,45,126,18.0,14.1,19.5,72.6],"reis":[187,0,51,123,24.6,17.1,26.1,99.6],"saar":[242,0,41,119,26.7,20.7,22.8,109.2],"olavars":[287,0,47,118,24.3,18.0,18.3,100.5],"kinga":[338,0,47,117,20.4,11.4,18.0,113.4],"tutuyles":[0,176,243,107,121.8,34.0,121.8,82.3],"saabas":[247,176,109,106,39.9,17.4,39.9,102.0],"tutu":[0,287,251,102,126.4,19.7,126.4,76.4],"pael":[255,287,117,101,61.2,29.9,61.2,71.3],"kaed":[376,287,104,94,19.2,20.4,85.8,19.8]}/*</KEHA>*/;
  // kulissid ja rekvisiidid (img/finaal.webp), kirjutab art/props3/cut.py
  var KU = /*<KULISS>*/{"pult":[0,0,300,409],"post":[304,0,332,391],"puru":[0,413,527,361],"silt":[531,413,300,328],"rusud":[0,778,1100,294],"torn":[0,1076,380,291],"tuli":[384,1076,250,280],"puu":[638,1076,170,240],"kuppel":[0,1371,400,235],"luik":[404,1371,250,233],"purk":[658,1371,125,223],"pink":[0,1610,420,212],"tuutu":[424,1610,120,208],"arbuus":[548,1610,200,182],"arbuus1":[752,1610,200,181],"muts":[0,1826,500,164],"pistik":[504,1826,130,97]}/*</KULISS>*/;
  function ss(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  function mix(a, b, k) { return a + (b - a) * k; }
  function back(x) { x = Math.max(0, Math.min(1, x)) - 1; return 1 + 2.2 * x * x * x + 1.2 * x * x; }
  function play(cv, o) {
    var X0 = cv.getContext('2d'), x = X0, T = o.t, dead = false, raf = 0, t0 = 0, W = 0, H = 0, D = 1, R = 30, cx = 0, fl = 0, nar = false, G = 0, last = 0, camY = 0, plk = null, noise = null, ended = false, sky = null, land = null, wide = null, tvBack = null, scr = document.createElement('canvas'), sx = scr.getContext('2d'), SW = 480, SH = Math.round(480 * (TV.y1 - TV.y0) / (TV.x1 - TV.x0)), tw = 0, tx = 0, ty = 0, boomed = false, POST = [0, 0], clicked = false, puffs = [], chunks = [], cap = 1, SN = null, piles = [], moonC = null, roomR = 0, roomB = 0, endT = 0, quake = 0, evn = 0, still = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var im = {}; [['city', 'bg/linn'], ['air', 'drone'], ['tv', 'tv-suur'], ['keha', 'ballett'], ['ku', 'finaal'], ['leek', 'leek']].forEach(function (q) { var i = im[q[0]] = new Image(); i.onload = function () { sky = null; plk = null; }; i.src = o.base + 'img/' + q[1] + '.webp'; }); var air = im.air;
    var CAST = ['split', 'basic', 'boost', 'heavy', 'bomb'], LITTLE = ['foe-1', 'foe-2', 'foe-3', 'foe-4'], NEWS = ['Tehnilistel põhjustel näitame balletti.', 'Eile ei juhtunud midagi. Täna jälle.', 'Kindlus lammutati plaanipäraselt.', 'Homsed valimised lõppesid eile.', 'Sild on terve, lihtsalt vee all.', 'Kes riiki juhib, selgub pärast vaheaega.'].map(T).join('   ★   ') + '   ★   ', FL = []; for (var fi = 0; fi < 70; fi++) FL.push([Math.random(), Math.random(), 0.4 + Math.random() * 0.8, Math.random() * 6]);
    var KC = {}; function kc(k, w) {   // osa omal väikesel lõuendil, umbes kasutatavas mõõdus: suure atlase skaleerimine igas kaadris on kallis
      var r = KU[k], m = Math.min(1, Math.max(0.2, Math.ceil(w * D / r[2] * 5) / 5)), key = k + m, c = KC[key]; if (c) return c;
      c = KC[key] = document.createElement('canvas'); c.width = Math.max(1, Math.round(r[2] * m)); c.height = Math.max(1, Math.round(r[3] * m)); var g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im.ku, r[0], r[1], r[2], r[3], 0, 0, c.width, c.height); return c;
    }
    function kul(g, k, X, Y, w, ax, ay, a, flip, q) { var r = KU[k]; if (!im.ku.width || !r) return; var h = w * r[3] / r[2]; g.save(); g.translate(X, Y); if (a) g.rotate(a); if (flip) g.scale(-1, 1); g.drawImage(kc(k, q || w), -w * ax, -h * ay, w, h); g.restore(); }   // rekvisiit, ankur kasti osana
    function mk(w, h, d) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * d)); c.height = Math.max(1, Math.round(h * d)); var g = c.getContext('2d'); g.scale(d, d); return [c, g]; }
    function size() {
      var w = cv.clientWidth, h = cv.clientHeight, d = Math.min(1.5, root.devicePixelRatio || 1); if (w === W && h === H && sky) return; W = w; H = h; D = d; cv.width = Math.round(w * d); cv.height = Math.round(h * d); cx = W / 2; nar = W < H * 0.8;
      if (nar) { tw = Math.min(W * 0.84, H * 0.42); G = H * 0.6; R = (W - 24) / 11.6; fl = G + R * 3; } else { tw = Math.min(H * 0.57, W * 0.4); G = H * 0.8; R = Math.min(H * 0.085, (W - tw * 1.12) / 2 / 6.6); fl = G + R * 0.75; }
      tx = cx; ty = G - tw * 0.1; POST = [tx + tw * (nar ? 0.62 : 0.98), G + tw * 0.1]; var k = Math.min(720, tw * (TV.x1 - TV.x0) / TV.w * d * 1.2) / SW; scr.width = Math.round(SW * k); scr.height = Math.round(SH * k); paint();
    }
    function paint() { plk = null; LT = null;   // taevas ja maa eraldi: teler lendab nende vahele linna taha
      var q = mk(W, H, D), g = q[1], i, L; sky = q[0]; L = g.createLinearGradient(0, 0, 0, G); L.addColorStop(0, '#232c5c'); L.addColorStop(0.55, '#7a78b8'); L.addColorStop(1, '#efbfb9'); g.fillStyle = L; g.fillRect(0, 0, W, H);
      wide = null; land = ground(false);
      drawBack(); }
    // maa, linn ja rusud: ekraani suurune saate ajaks (kiire), lai ainult lõpukaadriks, kui kaamera eemaldub
    function ground(far) {
      var i, L, q = far ? mk(W * LW, H * LH, Math.min(D * 0.9, Math.sqrt(5e6 / (W * LW * H * LH)))) : mk(W, H, D > 1.2 ? D : D * 1.25), g = q[1]; if (far) g.translate(W * (LW - 1) / 2, 0); var hz = G - tw * 0.02;
      if (im.city.width) { var ch = Math.min(H * 0.42, W * 0.5), cw = ch * im.city.width / im.city.height; g.globalAlpha = 0.92; for (i = -1 - Math.ceil(W * 0.58 / cw); i * cw < W * 1.58; i++) g.drawImage(im.city, i * cw + cx * 0.3, hz - ch + 6, cw + 1, ch); g.globalAlpha = 1; }
      L = g.createLinearGradient(0, hz, 0, H); L.addColorStop(0, '#dfe6f7'); L.addColorStop(0.3, '#f6f9ff'); L.addColorStop(1, '#b9c4e4'); g.fillStyle = L; g.beginPath(); g.moveTo(-W * 0.6, H * LH); for (i = -24; i <= 64; i++) g.lineTo(W * i / 40, hz - Math.sin(i * 0.9) * 3 - Math.sin(i * 0.37) * 4); g.lineTo(W * 1.6, H * LH); g.fill();
      var u = tw; if (!nar) { kul(g, 'torn', tx + u * 1.42, G + u * 0.06, u * 0.62, 0.5, 1); kul(g, 'kuppel', tx - u * 1.28, G + u * 0.08, u * 0.72, 0.5, 1); }
      kul(g, 'post', POST[0], POST[1], u * 0.72, 0.31, 1); kul(g, 'rusud', tx, G + u * 0.3, u * 2.04, 0.5, 1); return q[0];
    }
    function drawBack() { var q, g, L, i;
      q = mk(SW, SH, 1.4); g = q[1]; tvBack = q[0]; var th = SH * 0.6; L = g.createLinearGradient(0, 0, 0, th); L.addColorStop(0, '#222'); L.addColorStop(1, '#777'); g.fillStyle = L; g.fillRect(0, 0, SW, th); g.fillStyle = '#eee'; g.beginPath(); g.arc(SW * 0.5, SH * 0.24, SH * 0.17, 0, 7); g.fill(); g.fillStyle = '#4c4c4c'; for (i = 0; i < 12; i++) { g.beginPath(); g.moveTo(i * 44 - 20, th); g.lineTo(i * 44 + 8, th - 60 - (i * 37 % 50)); g.lineTo(i * 44 + 36, th); g.fill(); } g.fillStyle = '#9a9a9a'; g.fillRect(0, th - 12, SW, 14); L = g.createLinearGradient(0, th, 0, SH); L.addColorStop(0, '#8a8a8a'); L.addColorStop(1, '#3c3c3c'); g.fillStyle = L; g.fillRect(0, th, SW, SH); kul(g, 'puu', SW * 0.1, SH * 0.72, SW * 0.24, 0.5, 1); kul(g, 'puu', SW * 0.9, SH * 0.72, SW * 0.24, 0.5, 1, 0, true);
      if (!noise) { noise = document.createElement('canvas'); noise.width = noise.height = 160; var nx = noise.getContext('2d'), id = nx.createImageData(160, 160); for (i = 0; i < id.data.length; i += 4) { var v = Math.random() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } nx.putImageData(id, 0, 0); }
    }
    function snow(a) { x.globalAlpha = a; var z = 2.4 * 160, ox = -Math.random() * z, oy = -Math.random() * z; for (var i = 0; i * z + ox < W; i++) for (var j = 0; j * z + oy < H; j++) x.drawImage(noise, i * z + ox, j * z + oy, z + 1, z + 1); x.globalAlpha = 1; }
    function rig(key, st, r, ang, n, id, look) { if (root.SlingRig) root.SlingRig.draw(x, key, { state: st, t: n, hp: 1, r: r, tension: 0, look: look || { x: 0, y: 0 }, id: 'fin' + id }, x.px, x.py, ang, n); }
    /* Paberist tantsija: osad on ühendatud liigendites, põlved ja küünarnukid arvutab kahe lüli valem. Mõõdud on pea raadiuses r.
     * p = step() tulemus; F = tugi maas. Tagastab õlgade asukoha, et käed saaks ridade vahel ühendada. */
    var UL = 0.85, LL = 0.87, SH_ = 0.62, AU = 0.66, AF = 0.62, HIP = 2.38;
    function part(k, X, Y, a, s0, sy, flip) { var q = KEHA[k]; x.save(); x.translate(X, Y); x.rotate(a); x.scale(flip ? -s0 : s0, sy == null ? s0 : sy); x.drawImage(im.keha, q[0], q[1], q[2], q[3], -q[4], -q[5], q[2], q[3]); x.restore(); }
    function limb(k, A, B, th, flip) {   // osa venib täpselt kahe liigendi vahele, paksus jääb samaks
      var q = KEHA[k], dx = q[6] - q[4], dy = q[7] - q[5], L = Math.hypot(dx, dy), d = Math.hypot(B[0] - A[0], B[1] - A[1]) || 0.01, a0 = Math.atan2(dy, dx) - Math.PI / 2; if (flip) a0 = -a0;
      part(k, A[0], A[1], Math.atan2(B[1] - A[1], B[0] - A[0]) - Math.PI / 2 - a0, th, d / L, flip);
    }
    function joint(A, B, l1, l2, side) { var dx = B[0] - A[0], dy = B[1] - A[1], d = Math.max(0.01, Math.min(l1 + l2 - 0.01, Math.hypot(dx, dy))), a = Math.atan2(dy, dx), c = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))); return [[A[0] + Math.cos(a + side * c) * l1, A[1] + Math.sin(a + side * c) * l1], [A[0] + Math.cos(a) * d, A[1] + Math.sin(a) * d]]; }
    function foot(q, X, hy, F, r, tilt) { var dx = q[0] * r, dy = F - (q[1] + SH_) * r - hy, c = Math.cos(tilt), z = Math.sin(tilt); return [(dx * c + dy * z) / r, (-dx * z + dy * c) / r]; }   // varvas maailmas -> hüppeliiges puusa teljestikus
    function dancer(X, F, r, key, p, n, id, state, look) {
      var boots = id === 'foe-3', dn = p.down || 0, hy = F - r * (HIP * (1 - 0.2 * p.sq) + p.y) + dn * r * (HIP - 0.95), LS = r * 0.0105, fl0 = Math.max(p.fl || 0, dn);
      x.fillStyle = 'rgba(20,20,20,' + Math.max(0.08, 0.38 - p.y * 0.2) + ')'; x.beginPath(); x.ellipse(X + dn * r * 0.9, F + 2, r * (1.0 + dn * 0.9), r * 0.13, 0, 0, 7); x.fill();
      x.save(); x.translate(X, hy); x.rotate(p.tilt);
      var ank = HIP * (1 - 0.2 * p.sq) - SH_;   // hüppeliigese kõrgus puusast seistes
      [[-1, p.b], [1, p.a]].forEach(function (q) {
        var s1 = q[0], up = Math.min(1, Math.abs(q[1])), H = [s1 * 0.24 * r, 0.12 * r], stand = [s1 * (0.2 + 0.22 * p.sq), ank], pass = [s1 * 0.02, ank * 0.62], g = ss(0, 1, up), T0_ = p.ft ? foot(p.ft[s1 < 0 ? 0 : 1], X, hy, F, r, p.tilt) : [mix(stand[0], pass[0], g), mix(stand[1], pass[1], g)], ang = q[1], T1 = [s1 * 0.24 + Math.sin(ang) * (UL + LL) * 0.96, 0.12 + Math.cos(ang) * (UL + LL) * 0.96];
        var T_ = [mix(T0_[0], T1[0], fl0) * r, mix(T0_[1], T1[1], fl0) * r], K = joint(H, T_, UL * r, LL * r, -s1), kn = K[0], an = K[1], sa = Math.atan2(an[1] - kn[1], an[0] - kn[0]) - Math.PI / 2;
        limb('reis', H, kn, LS * 0.92, s1 < 0); if (!boots) limb('saar', kn, an, LS * 0.92, s1 < 0);
        var fa = p.ft ? mix(-p.tilt * 0.9, sa * 0.85, Math.max(ss(0.04, 0.5, p.ft[s1 < 0 ? 0 : 1][1]), fl0)) : mix(0, sa * 0.8, Math.max(g, fl0)); if (boots) { limb('saar', kn, an, LS * 0.92, s1 < 0); part('saabas', an[0], an[1] - r * 0.06, fa, LS * 0.8, null, s1 < 0); } else part('kinga', an[0], an[1] - r * 0.02, fa, LS * 0.72, null, s1 < 0);
      });
      var ts = r * 0.0112, tl = p.tl || 0; part(p.tu ? 'tutuyles' : 'tutu', 0, -r * 0.2, 0, ts, ts * (1 + tl), id === 'foe-2' || id === 'foe-4');
      var bs = r * 0.0103, br = 1 + 0.015 * Math.sin(n * 0.07 + X); part('keha', 0, -r * 1.42 + p.sq * r * 0.05, 0, bs * (2 - br), bs * br, id === 'foe-1' || id === 'foe-3');
      var c = Math.cos(p.tilt), z = Math.sin(p.tilt); function world(ax, ay) { return [X + ax * c - ay * z, hy + ax * z + ay * c]; }
      var out = { l: world(-0.42 * r, -r * 1.12), r: world(0.42 * r, -r * 1.12), head: function () { x.save(); x.translate(X, hy); x.rotate(p.tilt); x.translate(0, -r * 1.52); x.rotate(p.hd || 0); x.translate(0, -r * 0.72); x.px = X; x.py = hy - r * 2.2; rig(key, state, r, 0, n, id, look); if (id !== 'foe-3') part('pael', -r * 0.02, -r * 1.4, 0, r * 0.0152, r * 0.0126); x.restore(); } };
      x.restore(); return out;
    }
    function arm(S, T_, r, side, free) {   // õlast randmeni; free = lahtine käsi labaga
      var K = joint(S, T_, AU * r, AF * r, side), LS = r * 0.0098; if (free) limb('kasi', K[0], K[1], LS, side > 0); else { var q = KEHA.kasi, keep = q[3]; q[3] = q[7] + 6; limb('kasi', K[0], K[1], LS, side > 0); q[3] = keep; } limb('olavars', S, K[0], LS, side > 0); return K[1];
    }
    function say(txt, X, Y, k, side) {
      if (k <= 0.01) return; var fs = Math.max(14, Math.min(20, R * 0.5)); x.font = fs + 'px "AK Display", Rubik, sans-serif'; var L = [txt], mg = 8, i;
      if (x.measureText(txt).width > (side ? fs * 10 : Math.min(W * 0.62, fs * 15))) { var ws = txt.split(' '), bestD = 1e9; for (i = 1; i < ws.length; i++) { var a0 = ws.slice(0, i).join(' '), b0 = ws.slice(i).join(' '), dd = Math.max(x.measureText(a0).width, x.measureText(b0).width) - (/[.?!]$/.test(a0) ? fs * 2 : 0); if (dd < bestD) { bestD = dd; L = [a0, b0]; } } }
      var w = Math.max.apply(null, L.map(function (q) { return x.measureText(q).width; })) + 26, h = fs * (0.9 + 1.2 * L.length), bx = Math.max(mg, Math.min(W - w - mg, X - w / 2)); X = Math.max(bx + 20, Math.min(bx + w - 20, X)); x.save(); x.translate(X, Y); x.scale(k, k); x.translate(-X, -Y);
      if (side) { bx = X + 13; Y += h / 2 + 10; x.beginPath(); x.roundRect ? x.roundRect(bx, Y - h - 10, w, h, 12) : x.rect(bx, Y - h - 10, w, h); x.fillStyle = '#fff8e7'; x.strokeStyle = '#5a3423'; x.lineWidth = 2; x.stroke(); x.fill(); var my = Y - h / 2 - 10; x.beginPath(); x.moveTo(bx + 1, my - 8); x.lineTo(X, my); x.lineTo(bx + 1, my + 8); x.fill(); x.beginPath(); x.moveTo(bx, my - 8); x.lineTo(X, my); x.lineTo(bx, my + 8); x.stroke(); } else {
      x.beginPath(); x.roundRect ? x.roundRect(bx, Y - h - 10, w, h, 12) : x.rect(bx, Y - h - 10, w, h); x.fillStyle = '#fff8e7'; x.strokeStyle = '#5a3423'; x.lineWidth = 2; x.stroke(); x.fill(); x.beginPath(); x.moveTo(X - 8, Y - 11); x.lineTo(X, Y); x.lineTo(X + 8, Y - 11); x.fill(); x.beginPath(); x.moveTo(X - 8, Y - 10); x.lineTo(X, Y); x.lineTo(X + 8, Y - 10); x.stroke(); }
      x.fillStyle = '#8e2117'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (i = 0; i < L.length; i++) x.fillText(L[i], bx + w / 2, Y - h / 2 - 9 + (i - (L.length - 1) / 2) * fs * 1.2); x.restore(); x.textBaseline = 'alphabetic';
    }
    function pic(k, ax, ay, s) { var r = o.rects[k]; if (air.width && r) x.drawImage(air, r[0], r[1], r[2], r[3], -ax * s, -ay * s, r[2] * s, r[3] * s); }
    function drone(X, Y, tilt, t) {
      var s = R / 62; x.save(); x.translate(X, Y); x.rotate(tilt); [-120, 120].forEach(function (d, i) { x.fillStyle = 'rgba(225,232,242,.45)'; x.beginPath(); x.ellipse(d * s, -75 * s, 62 * s, 7 * s, 0, 0, 7); x.fill(); x.save(); x.translate(d * s, -75 * s); x.scale(Math.cos(t * 47 + i), 1); pic('tiivik', 57, 7, s); x.restore(); }); pic('droon', 140, 79, s); x.restore();
    }
    /* Väikeste luikede tants (taktid 0..4): sissetulek, sünkroonis jalatõsted, kolmas jääb maha ja teda sikutatakse, lõpuks komistab ja rida vajub nagu doomino.
     * Põhi- ja vaheasendid lähevad üle sujuvalt; pea, seelik ja käed järgnevad kehale väikese viitega. */
    // Rida liigub sammudega: tugijalg seisab maas paigal, keha läheb temast üle, vaba jalg käib põlve kõrgusel läbi. Iga 4. löök on suur jalaheide.
    var STR = [2.1, 2.1, 2.1, 1.5, .5, .5, .5, 0, -.5, -.5, -.5, 0, .4, .2, 0, 0, 0, 0];   // sammu pikkus löögi kaupa (r)
    var SUM = [0]; STR.forEach(function (v) { SUM.push(SUM[SUM.length - 1] + v); }); var ALL = SUM[4] + 0.75;
    function ease(f, a, z) { f = Math.max(0, Math.min(1, (f - a) / (z - a))); return f < 0.5 ? 4 * f * f * f : 1 - Math.pow(-2 * f + 2, 3) / 2; }
    function rowX(u) { u = Math.max(0, Math.min(16.99, u)); var n = Math.floor(u); return SUM[n] + STR[n] * ease(u - n, 0.05, 0.8) - ALL; }
    function step(b, i) {   // üks tantsija ajahetkel b; p.rx = keha asukoht reas (r)
      var late = i === 2 ? 0.42 * ss(1.9, 2.1, b) * (1 - ss(2.92, 3.04, b)) : 0, u = Math.max(0, b * 4 - late), n = Math.floor(u), f = u - n, s = n % 2 ? 1 : -1, X = rowX(u), dir = STR[Math.min(17, n)] || (n < 8 ? 1 : -1), kick = n % 4 === 3 && n < 12, wrong = i === 2 && n === 9;
      if (wrong) { s = -s; }
      var up = ease(f, 0, 0.3) * (1 - ease(f, 0.68, 1)), hold = ease(f, 0.02, 0.34) * (1 - ease(f, 0.62, 0.98));   // kiirelt poosi, hoiab, pehmelt alla
      function plant(m) { return rowX(m + 0.5) + (m % 2 ? 1 : -1) * 0.16; }
      var P0 = plant(n) - X, F0 = [P0, 0], fr0 = plant(n - 1) - X, fr1 = plant(n + 1) - X, e = ease(f, 0.05, 0.95), F1 = [mix(fr0, fr1, e), 0];
      if (kick) { F1 = [mix(F1[0], -s * 1.75, hold), 1.35 * hold]; } else { F1 = [mix(F1[0], P0 - s * 0.16, hold * 0.85), 0.92 * hold]; }   // heide küljele või varvas põlve juures
      var p = { x: 0, y: 0, rx: X, sq: 0.62 * (1 - up), tilt: 0, a: 0, b: 0, hd: 0, tl: 0, ft: s < 0 ? [F0, F1] : [F1, F0] };
      p.tilt = (kick ? 0.13 * s : 0.045 * s) * hold + 0.05 * Math.sin(Math.PI * f) * (STR[Math.min(17, n)] > 1 ? 1 : 0);
      var hs = kick ? -s : dir > 0 ? 1 : -1, hp = n % 4 === 3 ? s : hs, fl2 = Math.max(0, f - 0.06); p.hd = 0.13 * (hs * (1 - Math.exp(-fl2 * 7) * Math.cos(fl2 * 11)) + (n ? hp : 0) * Math.exp(-fl2 * 7) * 0.2) + p.tilt * -0.5;   // pea jõuab poosi viitega ja kergelt üle
      p.tl = 0.16 * Math.exp(-f * 4.2) * Math.cos(f * 13) - 0.07 * up;   // seelik järgneb ja võngub välja
      if (i === 2) { p.x += 0.12 * ss(2.05, 2.3, b) * (1 - ss(2.95, 3.1, b)); [2.38, 2.63, 2.88].forEach(function (z) { var d = (b - z) * BAR; if (d > 0) p.x -= 0.34 * Math.exp(-d * 5) * Math.sin(Math.min(1, d * 7) * Math.PI / 2); p.tilt -= d > 0 ? 0.2 * Math.exp(-d * 6) * Math.min(1, d * 9) : 0; }); }   // naaber sikutab kolm korda
      if (i === 1) [2.38, 2.63, 2.88].forEach(function (z) { var d = (b - z) * BAR; p.x -= d > -0.12 && d < 0.3 ? 0.12 * Math.sin((d + 0.12) / 0.42 * Math.PI) : 0; p.hd += d > -0.1 && d < 0.4 ? 0.12 * Math.sin((d + 0.1) / 0.5 * Math.PI) : 0; });
      if (b > 3) {   // kiirendab, komistab (3.42) ja võtab teised kaasa
        var t0 = 3.42 + Math.abs(i - 2) * 0.075, d2 = Math.max(0, (b - t0) * BAR), dir = 1, fall = Math.min(1, d2 * d2 * 5.2), bounce = d2 > 0.44 ? Math.exp(-(d2 - 0.44) * 6) * Math.abs(Math.sin((d2 - 0.44) * 11)) * 0.18 : 0;
        if (i === 2 && b < t0) { var h = ss(3.05, 3.25, b) * (1 - ss(3.3, 3.42, b)); p.y += h * 0.8; p.ft = p.ft.map(function (q) { return [q[0], q[1] * (1 - h) + p.y]; }); p.sq = ss(3.0, 3.06, b) * (1 - ss(3.08, 3.14, b)) * 0.7; p.fl = h; p.a = mix(p.a, 1.25, h); p.b = mix(p.b, -1.25, h); p.tu = b > 3.26; }
        if (d2 > 0) { var c = ss(0, 0.22, d2); p.ft = null; p.y = mix(p.y, 0.25 * Math.sin(Math.min(1, d2 / 0.44) * Math.PI), c); p.sq *= 1 - c; p.tilt = mix(p.tilt, dir * (1.32 * fall - bounce), c); p.a = mix(p.a, 1.1 * Math.sin(d2 * 13) * Math.exp(-d2 * 1.4) + 0.35, c); p.b = mix(p.b, -0.5 + 0.9 * Math.sin(d2 * 13 + 1.4) * Math.exp(-d2 * 1.4), c); p.x += dir * fall * 0.35; p.hd = 0.25 * Math.sin(d2 * 9) * Math.exp(-d2 * 2); p.tl = 0.3 * Math.exp(-d2 * 3); p.down = fall; p.tu = true; }
      } return p;
    }
    function little(b, n) {
      if (!im.keha.width || !KEHA.keha) return;
      var r = SW / 12.9, gap = r * 2.7, P = [], D0 = [], i, q;
      for (i = 0; i < 4; i++) { q = step(b, i); P.push([cx + (i - 1.5) * gap + (q.rx + q.x) * r - r * 2.3 * ss(3.44, 3.72, b), q]); }
      for (i = 0; i < 4; i++) { q = P[i]; var beat = Math.floor(b * 4 + 0.12), look = { x: beat % 2 ? 0.95 : -0.95, y: 0 }; if (b > 2.3 && b < 3.1 && i !== 2) look = { x: i < 2 ? 0.9 : -0.9, y: 0.25 }; if (i === 2 && b > 2.2 && b < 3.4) look = { x: Math.sin(b * 30) * 0.8, y: 0.6 };
        D0.push(dancer(q[0], fl, r, 'target:' + LITTLE[i], q[1], n + i * 23, LITTLE[i], q[1].down > 0 || (i === 2 && b > 3.2) ? 'scared' : 'idle', look)); }
      // äärmised käed: balletipoos, kukkudes vehivad
      var e0 = P[0][1], e3 = P[3][1], fk = Math.sin(b * 4 * Math.PI) * 0.12; arm(D0[0].l, [D0[0].l[0] - r * (1.05 - 0.3 * (e0.down || 0)), D0[0].l[1] - r * (0.35 + fk - (e0.down || 0) * 0.9)], r, -1, true); arm(D0[3].r, [D0[3].r[0] + r * (1.05 - 0.2 * (e3.down || 0)), D0[3].r[1] - r * (0.35 + fk - (e3.down || 0) * 0.8)], r, 1, true);
      for (i = 0; i < 3; i++) {   // naabrid hoiavad käest; kui vahe läheb liiga suureks, lähevad käed lahti
        var A = D0[i].r, B = D0[i + 1].l, mx = (A[0] + B[0]) / 2, d = Math.hypot(B[0] - A[0], B[1] - A[1]), slack = Math.max(0.12, 0.95 - d / r * 0.36), my = (A[1] + B[1]) / 2 + r * slack, wx = 0.24 * r, wy = 0.2 * r; if (d > r * 2.75) { arm(A, [mx, my], r, 1, true); arm(B, [mx, my], r, -1, true); continue; }
        arm(A, [mx - wx, my - wy], r, 1, false); arm(B, [mx + wx, my - wy], r, -1, false); var k = KEHA.kaed, ks = r * 0.0072; x.drawImage(im.keha, k[0], k[1], k[2], k[3], mx - (k[4] + k[6]) / 2 * ks, my - wy - k[5] * ks, k[2] * ks, k[3] * ks);
      }
      for (i = 0; i < 4; i++) D0[i].head();
    }
    function swan(b, t) {   // papist luik: nöörist tõmmatakse jõnksuga, vankri vedrutus järgneb
      if (b < 1.3) return; var u = (b - 1.3) * 2, n0 = Math.floor(u), f = u - n0, e = n0 + ss(0, 0.62, f), jerk = Math.sin(Math.min(1, f / 0.62) * Math.PI), X = W * 1.18 - e * W * 0.21, wob = Math.exp(-f * 4) * Math.sin(f * 22) * 0.05;
      kul(x, 'luik', X, H * 0.71, W * 0.23, 0.5, 1, -0.07 * jerk + wob); x.strokeStyle = '#222'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(X - W * 0.112, H * 0.705); x.quadraticCurveTo(X - W * 0.3, H * (0.76 - 0.05 * jerk), X - W * 0.7, H * 0.69); x.stroke();
    }
    // ekraani sisu omal lõuendil: joonistatakse värviliselt, siis võetakse värv välja ning lisatakse read ja müra
    function screen(b, t, n) {
      var keep = [W, H, R, cx, fl], k = scr.width / SW; x = sx; W = SW; H = SH; cx = SW / 2; R = 40; fl = SH * 0.83; x.setTransform(k, 0, 0, k, 0, 0); x.globalAlpha = 1;
      var on = t - ON; if (on < 0) { x.fillStyle = '#2a3230'; x.fillRect(0, 0, W, H); }
      else if (on < 0.32) { x.fillStyle = '#0c0e0e'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; var ow = W * ss(0, 0.16, on), oh = 4 + H * ss(0.16, 0.32, on); x.fillRect(cx - ow / 2, H / 2 - oh / 2, ow, oh); }
      else {
        var jit = !still && (b > 7.6 || Math.sin(t * 1.7) > 0.96) ? (Math.random() - 0.5) * (b > 7.6 ? 16 : 8) : 0; x.save(); x.translate(jit, 0);
        if (b < 4.5) { x.drawImage(tvBack, 0, 0, W, H); swan(b, t); if (b > 0) little(Math.min(b, 4.05), n); }
        else { x.fillStyle = '#6a6a6a'; x.fillRect(-20, 0, W + 40, H); x.fillStyle = '#7e7e7e'; for (var i = 0; i < 7; i++) x.fillRect(i * 80 - 10, 0, 34, H); var r = H * 0.34, sh = b > LIFT ? Math.sin(t * 9) * 10 : 0; x.save(); x.translate(cx + sh, H * 0.42); x.px = cx; x.py = H * 0.42; rig('target:foe-5', b > 7.72 ? 'scared' : 'idle', r, b > LIFT ? Math.sin(t * 7) * 0.12 : 0, n, 'boss', { x: b > 6.9 ? (b > 7.6 ? 0 : -0.8) : 0, y: b > 6.9 ? -0.9 : 0 }); x.restore(); kul(x, 'pult', cx + sh * 0.6, H * 1.42, W * 0.54, 0.5, 1, b > LIFT ? Math.sin(t * 7 - 0.5) * 0.07 : 0); }
        var th = 50; x.fillStyle = '#1c1c1c'; x.fillRect(-20, H - th, W + 40, th); x.font = '21px "AK Display", Rubik, sans-serif'; x.textAlign = 'left'; x.fillStyle = '#fff'; var nw = x.measureText(NEWS).width, nx = -(t * 78) % nw; for (i = 0; i * nw + nx < W; i++) x.fillText(NEWS, i * nw + nx, H - 22); x.restore();
        x.globalCompositeOperation = 'saturation'; x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'multiply'; x.fillStyle = '#dedede'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'overlay'; x.globalAlpha = 0.5; x.drawImage(scr, 0, 0, W, H); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
        if (!still) snow(on < 1 ? 0.7 * (1 - ss(0.5, 1, on)) + 0.08 : b > 4.03 && b < 4.95 ? 0.93 : b > 7.6 ? 0.22 : 0.08);
        x.fillStyle = 'rgba(0,0,0,.16)'; for (i = 0; i < H; i += 5) x.fillRect(0, i, W, 2); var ry = (t * 90) % (H * 1.6) - H * 0.3, L = x.createLinearGradient(0, ry, 0, ry + 70); L.addColorStop(0, 'rgba(255,255,255,0)'); L.addColorStop(0.5, 'rgba(255,255,255,.12)'); L.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = L; x.fillRect(0, ry, W, 70); x.fillStyle = 'rgba(120,170,190,.14)'; x.fillRect(0, 0, W, H);
      }
      x = X0; W = keep[0]; H = keep[1]; R = keep[2]; cx = keep[3]; fl = keep[4];
    }
    function tvPath() { var m = 26; x.beginPath(); x.moveTo(TV.x0 + m, TV.y0 + 6); x.quadraticCurveTo((TV.x0 + TV.x1) / 2, TV.y0 - 6, TV.x1 - m, TV.y0 + 6); x.quadraticCurveTo(TV.x1 - 2, TV.y0 + 8, TV.x1 - 2, TV.y0 + m + 8); x.quadraticCurveTo(TV.x1 + 6, (TV.y0 + TV.y1) / 2, TV.x1 - 2, TV.y1 - m - 6); x.quadraticCurveTo(TV.x1 - 4, TV.y1 - 6, TV.x1 - m - 4, TV.y1 - 6); x.quadraticCurveTo((TV.x0 + TV.x1) / 2, TV.y1 + 6, TV.x0 + m, TV.y1 - 6); x.quadraticCurveTo(TV.x0 + 3, TV.y1 - 8, TV.x0 + 2, TV.y1 - m - 6); x.quadraticCurveTo(TV.x0 - 6, (TV.y0 + TV.y1) / 2, TV.x0 + 2, TV.y0 + m + 8); x.quadraticCurveTo(TV.x0 + 2, TV.y0 + 8, TV.x0 + m, TV.y0 + 6); x.closePath(); }
    // teleri ja drooni asend tuleb failist js/sling-lift.js: lavastatud lennutee, teler ripub selle küljes füüsikaga
    var LW = 2.12, LH = 1.35, LS0 = 6.2, LT = null, CUT = LIFT + 0.8, OFF = LIFT + 0.4;
    function lift() {
      if (LT) return LT; var oy = ty - (TV.h - TV.ay) * tw / TV.w; LT = root.SlingLift.make({ sock: [(POST[0] - tx) / tw + 0.125, (POST[1] - oy) / tw - 0.345], moon: [(W * (nar ? 0.26 : 0.2) - tx) / tw, (H * 0.19 - oy) / tw], left: -Math.min(1.1, Math.max(0.3, W / 2 / tw - (nar ? 0.3 : 0.47))) });
      CUT = LS0 + LT.cut / BAR; OFF = LS0 + LT.lift / BAR; EV[0][0] = LS0 + LT.taut / BAR; EV[1][0] = LS0 + LT.thump / BAR; EV[2][0] = CUT; FAR = LS0 + LT.drop / BAR; return LT;
    }
    function pos(b) {
      var s = tw / TV.w, oy = ty - (TV.h - TV.ay) * s, p = { s: s, x: tx, y: oy, a: 0, k: 1 }; if (b < LS0) return p; var q = lift().at((b - LS0) * BAR);
      p.k = q.k; p.s = s * q.k; p.x = tx + q.x * tw; p.y = oy + q.y * tw; p.a = q.a; p.dx = tx + q.dx * tw; p.dy = oy + q.dy * tw; p.da = q.da; return p;
    }
    // propellerite tuul: kui tugevalt droon rusudele puhub (0..1)
    function wash(b) { if (b < LS0 || b > CUT + 0.6) return 0; var s0 = (b - LS0) * BAR; return ss(0.9, 1.7, s0) * (1 - ss(5.5, 6.3, s0)) * (0.45 + 0.55 * lift().work(s0)); }
    function gust(b, t) {   // lumi kihutab teleri alt kahele poole laiali
      var v = still ? 0 : wash(b); if (v < 0.03) return; for (var i = 0; i < 30; i++) { var u = (t * (0.75 + (i * 37 % 11) * 0.05) + i * 0.137) % 1, sd = i % 2 ? 1 : -1, e = 1 - Math.pow(1 - u, 1.7), X = tx + sd * tw * (0.3 + e * 1.05), Y = G + tw * (0.02 + (i * 53 % 17) * 0.011) - Math.sin(u * 3) * tw * 0.05 * (i % 3); puff(X, Y, tw * (0.018 + 0.05 * u) * (1 + i % 3 * 0.3), v * 0.5 * Math.min(1, u * 6) * (1 - u), '248,251,255'); }
    }
    function tele(p) {
      x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.scale(p.s, p.s); if (p.sq) { x.translate(0, TV.h - TV.ay); x.scale(1 + p.sq, 1 - p.sq); x.translate(0, TV.ay - TV.h); } x.translate(-TV.ax, -TV.ay); if (im.tv.width) x.drawImage(im.tv, 0, 0); tvPath(); x.save(); x.clip(); x.drawImage(scr, TV.x0 - 6, TV.y0 - 6, TV.x1 - TV.x0 + 12, TV.y1 - TV.y0 + 12); var L = x.createLinearGradient(TV.x0, TV.y0, TV.x1, TV.y1); L.addColorStop(0, 'rgba(255,255,255,.3)'); L.addColorStop(0.28, 'rgba(255,255,255,.05)'); L.addColorStop(1, 'rgba(0,0,0,.28)'); x.fillStyle = L; x.fillRect(TV.x0 - 6, TV.y0 - 6, 400, 330); x.restore(); x.lineWidth = 7; x.strokeStyle = INK; x.stroke();
      if (!SN) { if (cap > 0) kul(x, 'muts', 303, 176, 545, 0.5, 0.22, 0, false, tw * 1.4); } else SN.forEach(function (q) { if (q.on) { x.save(); x.translate(q.x + q.s, q.y - q.h); x.rotate(q.a); x.drawImage(q.c, -q.w / 2, -q.hh / 2, q.w, q.hh); x.restore(); } });
      x.restore();
    }
    /* Lumi teleri peal: esimesest jõnksust pragunevad lumemütsi tükid (ülemine kiht ja rippuvad nired eraldi). Kaldus teleril libisevad ülemised hõõrdumisega
     * allapoole ja pudenevad üle serva, nired murduvad ja kukuvad ekraani eest alla. Maas lähevad pihuks ja jätavad hangekese. Mõõdud teleri pikslites, kuni tükk on lahti. */
    function snowCut() {
      var r = KU.muts, w = 545, h = w * r[3] / r[2], x0 = 303 - w / 2, y0 = 176 - h * 0.22, n = 8, k = Math.min(1.5, Math.max(0.4, tw / TV.w * D * 1.1)), E = [], M = [], L = [], i, u, row;
      for (i = 0; i <= n; i++) { E.push(i === 0 ? -0.02 : i === n ? 1.02 : (i + (Math.random() - 0.5) * 0.45) / n); M.push(0.5 + (Math.random() - 0.5) * 0.05); }
      for (row = 0; row < 2; row++) for (i = 0; i < n; i++) {
        var a = E[i], z = E[i + 1], j0 = 0.018 * (i % 2 ? 1 : -1), P = row ? [[a + j0, M[i]], [(a + z) / 2, (M[i] + M[i + 1]) / 2 + 0.01], [z - j0, M[i + 1]], [z, 1.02], [a, 1.02]] : [[a, -0.02], [z, -0.02], [z + j0, 0.25], [z - j0, M[i + 1]], [(a + z) / 2, (M[i] + M[i + 1]) / 2 + 0.01], [a + j0, M[i]], [a - j0, 0.25]];
        var bx = Math.min(a, z) - 0.03, bw = Math.abs(z - a) + 0.06, by = row ? 0.38 : -0.02, bh = row ? 0.64 : 0.62, c = document.createElement('canvas'); c.width = Math.ceil(bw * w * k); c.height = Math.ceil(bh * h * k); var g = c.getContext('2d');
        g.scale(k, k); g.translate(-bx * w, -by * h); g.beginPath(); P.forEach(function (q, m) { var u = P[(m + 1) % P.length], e = P[(m + P.length - 1) % P.length], r1 = 0.24; if (!m) g.moveTo(mix(q[0], e[0], r1) * w, mix(q[1], e[1], r1) * h); else g.lineTo(mix(q[0], e[0], r1) * w, mix(q[1], e[1], r1) * h); g.quadraticCurveTo(q[0] * w, q[1] * h, mix(q[0], u[0], r1) * w, mix(q[1], u[1], r1) * h); }); g.closePath(); g.save(); g.clip(); g.drawImage(im.ku, r[0], r[1], r[2], r[3], 0, 0, w, h); g.globalCompositeOperation = 'source-atop'; g.lineWidth = 9; g.strokeStyle = 'rgba(150,188,222,.5)'; g.stroke(); g.lineWidth = 3; g.strokeStyle = 'rgba(96,132,168,.55)'; g.stroke(); g.restore();
        L.push({ c: c, row: row, i: i, w: bw * w, hh: bh * h, x: x0 + (bx + bw / 2) * w, y: y0 + (by + bh / 2) * h, s: 0, vs: 0, h: 0, vh: 0, a: 0, on: true, mu: 0.5 + Math.random() * 0.5 });
      } return L;
    }
    var LMP = []; function lump(k) {   // lumeklomp: ebaühtlane pall, valgus ülalt vasakult
      if (LMP[k]) return LMP[k]; var c = LMP[k] = document.createElement('canvas'), g = c.getContext('2d'), i, n = 9, P = []; c.width = c.height = 96; g.translate(48, 48); for (i = 0; i < n; i++) { var a = i / n * Math.PI * 2, r = 34 * (0.8 + 0.3 * Math.abs(Math.sin(i * 2.3 + k * 1.9))); P.push([Math.cos(a) * r, Math.sin(a) * r * (0.72 + 0.1 * k)]); }
      g.beginPath(); for (i = 0; i < n; i++) { var q = P[i], u = P[(i + 1) % n], m = [(q[0] + u[0]) / 2, (q[1] + u[1]) / 2]; if (!i) { var e = P[n - 1]; g.moveTo((q[0] + e[0]) / 2, (q[1] + e[1]) / 2); } g.quadraticCurveTo(q[0], q[1], m[0], m[1]); } g.closePath();
      var L = g.createRadialGradient(-12, -16, 4, 0, 0, 44); L.addColorStop(0, '#ffffff'); L.addColorStop(0.55, '#edf5fd'); L.addColorStop(1, '#a9c7e6'); g.fillStyle = L; g.fill(); g.lineWidth = 2.5; g.strokeStyle = 'rgba(110,146,182,.7)'; g.stroke(); return c;
    }
    function snowOff(b, dt, p) {
      if (b < EV[0][0] || b > CUT + 3) { if (b < EV[0][0]) { SN = null; piles = []; FALLS = []; } return; }
      if (!SN) { if (b > CUT + 1 || !im.ku.width) return; SN = snowCut(); SN.th = false; SN.pa = p.a; SN.px = p.x; SN.py = p.y; }
      var c = Math.cos(p.a), z = Math.sin(p.a), k = p.s, vx = dt ? (p.x - SN.px) / dt : 0, vy = dt ? (p.y - SN.py) / dt : 0, g = 5.6 * tw; SN.px = p.x; SN.py = p.y;
      function off(q, ux, uy, w) { var lx = q.x + q.s - TV.ax, ly = q.y - q.h - TV.ay; q.on = false; q.end = true; q.X = p.x + (lx * c - ly * z) * k; q.Y = p.y + (lx * z + ly * c) * k; var n0 = q.row ? 2 : 4; for (var e = 0; e < n0; e++) FALLS.push({ c: lump(Math.floor(Math.random() * 4)), X: q.X + ((e + 0.5) / n0 - 0.5) * q.w * k * 0.9, Y: q.Y + (Math.random() - 0.5) * q.hh * k * 0.4, vx: vx * 0.6 + (q.vs * c) * k + (ux + (Math.random() - 0.5) * 0.3) * tw, vy: vy * 0.4 + (q.vs * z) * k + (uy - Math.random() * 0.12) * tw, A: Math.random() * 6, va: w * 1.6, r: (q.row ? 26 : 40) * k * (0.6 + Math.random() * 0.75), g: G + tw * (0.03 + Math.random() * 0.1) }); if (!still) for (var m = 0; m < 2; m++) powder(q.X + (Math.random() - 0.5) * q.w * k, q.Y + (Math.random() - 0.5) * q.hh * k * 0.5, tw * 0.03, 0.5); }
      var thump = !SN.th && b >= EV[1][0]; if (thump) SN.th = true;
      SN.forEach(function (q) {
        if (q.on) {
          if (q.row === 0) {   // ülemine kiht: kõik hoiavad vaevu kinni, vasakpoolsed lähevad ees minema ja praod avanevad
            var a = z * 5200 * (1 - q.i * 0.05), f = 160 * q.mu; if (thump) { q.vh = 150 + Math.random() * 190; q.vs += (Math.random() - 0.6) * 90; }
            if (q.h > 0 || q.vh > 0) { q.vh -= 2600 * dt; q.h += q.vh * dt; if (q.h <= 0) { q.h = 0; q.vh = 0; } } else { if (Math.abs(a) > f || Math.abs(q.vs) > 8) q.vs += (a - Math.sign(q.vs || a) * f) * dt; else q.vs = 0; }
            q.s += q.vs * dt; q.a += (-0.05 * Math.sign(q.vs) * Math.min(1, Math.abs(q.s) / 60) - q.a) * Math.min(1, dt * 6); var X = q.x + q.s; if (X < 34 || X > 566) off(q, X < 34 ? -0.3 : 0.3, 0.02, (X < 34 ? -1 : 1) * (1.2 + Math.random() * 2)); else if (b > CUT) off(q, (Math.random() - 0.3) * 0.4, -0.25 - Math.random() * 0.3, (Math.random() - 0.5) * 5);
          } else if (thump || b > EV[0][0] + 0.03 * q.i && q.i % 3 === 0 || Math.abs(z) > 0.12 + 0.02 * q.i) off(q, (Math.random() - 0.5) * 0.12, 0.03, (Math.random() - 0.5) * 2.4);   // nire murdub
        }
      });
    }
    var FALLS = []; function lumps(dt) {
      for (var i = FALLS.length - 1; i >= 0; i--) {
        var q = FALLS[i], m; q.vy += 5.6 * tw * dt; q.vx *= 1 - 0.5 * dt; q.X += q.vx * dt; q.Y += q.vy * dt; q.A += q.va * dt; if (!still && Math.random() < dt * 4) powder(q.X, q.Y, q.r * 0.5, 0.35);
        if (q.Y > q.g) { FALLS.splice(i, 1); clump(3, q.X, q.g - 4, q.r * 1.6, -H * 0.16, tw * 0.011, '#f4f9ff'); if (!still) for (m = 0; m < 3; m += 2) powder(q.X + (m - 1) * q.r * 0.7, q.g - tw * 0.01, tw * 0.042, 0.55, (m - 1) * tw * 0.14); for (m = 0; m < piles.length && Math.abs(piles[m].x - q.X) > tw * 0.11; m++); if (m < piles.length) { piles[m].r = Math.min(tw * 0.16, piles[m].r + tw * 0.012); } else if (piles.length < 9) piles.push({ x: q.X, y: q.g, r: tw * 0.045, k: 0 }); continue; }
        x.save(); x.translate(q.X, q.Y); x.rotate(q.A); x.drawImage(q.c, -q.r * 1.3, -q.r * 1.3, q.r * 2.6, q.r * 2.6); x.restore();
      }
    }
    var PW = []; function powder(X, Y, r, a, vx) { if (PW.length < 44) PW.push([X, Y, (vx || 0) + (Math.random() - 0.5) * tw * 0.1, -tw * 0.05 * Math.random(), r * (0.7 + Math.random() * 0.7), a, 0]); }
    function snowFall(dt) {   // hanged maas, kukkuvad tükid ja lumetolm
      piles.forEach(function (q) { q.k += (q.r - q.k) * Math.min(1, dt * 9); var r = q.k, L = x.createLinearGradient(0, q.y - r * 0.6, 0, q.y + r * 0.2); L.addColorStop(0, '#ffffff'); L.addColorStop(0.5, 'rgba(238,244,253,.95)'); L.addColorStop(1, 'rgba(222,232,248,0)'); x.fillStyle = L; x.beginPath(); x.moveTo(q.x - r * 1.25, q.y + r * 0.12); x.bezierCurveTo(q.x - r * 0.9, q.y - r * 0.2, q.x - r * 0.6, q.y - r * 0.66, q.x - r * 0.1, q.y - r * 0.56); x.bezierCurveTo(q.x + r * 0.35, q.y - r * 0.62, q.x + r * 0.7, q.y - r * 0.1, q.x + r * 1.25, q.y + r * 0.12); x.quadraticCurveTo(q.x, q.y + r * 0.34, q.x - r * 1.25, q.y + r * 0.12); x.fill(); });
      lumps(dt);
      for (var i = PW.length - 1; i >= 0; i--) { var w = PW[i]; w[6] += dt * 1.5; if (w[6] >= 1) { PW.splice(i, 1); continue; } w[0] += w[2] * dt; w[1] += w[3] * dt; puff(w[0], w[1], w[4] * (1 + w[6] * 1.6), w[5] * (1 - w[6]), '246,250,255'); }
    }
    // kuu: saate ajal vasakul taevas, lõpus tõuseb suurelt teleri taha
    function moon(b) {
      if (!moonC) { moonC = document.createElement('canvas'); moonC.width = moonC.height = 640; var g = moonC.getContext('2d'), q = g.createRadialGradient(320, 320, 190, 320, 320, 320); q.addColorStop(0, 'rgba(255,240,200,.5)'); q.addColorStop(0.3, 'rgba(255,236,205,.2)'); q.addColorStop(1, 'rgba(255,230,210,0)'); g.fillStyle = q; g.fillRect(0, 0, 640, 640);
        q = g.createRadialGradient(270, 260, 30, 320, 320, 205); q.addColorStop(0, '#fffbe9'); q.addColorStop(0.7, '#fbeec6'); q.addColorStop(1, '#ecd5a4'); g.fillStyle = q; g.beginPath(); g.arc(320, 320, 200, 0, 7); g.fill(); g.save(); g.clip(); [[250, 230, 34], [390, 270, 48], [300, 390, 40], [210, 340, 22], [410, 400, 26], [335, 200, 18], [440, 330, 16], [270, 300, 14]].forEach(function (c) { g.fillStyle = 'rgba(214,186,134,.38)'; g.beginPath(); g.ellipse(c[0], c[1], c[2], c[2] * 0.86, 0.3, 0, 7); g.fill(); g.fillStyle = 'rgba(251,238,204,.7)'; g.beginPath(); g.ellipse(c[0] + c[2] * 0.12, c[1] + c[2] * 0.14, c[2] * 0.84, c[2] * 0.7, 0.3, 0, 7); g.fill(); }); g.restore(); }
      var e = ss(12.9, 14.9, b), r = mix(Math.min(W, H) * 0.078, tw * (nar ? 0.52 : 0.6), e), X = mix(W * (nar ? 0.26 : 0.2), tx + tw * 0.03, e), Y = mix(H * 0.19, G - tw * 0.72, e) - Math.sin(e * Math.PI) * H * 0.03, z = r * 3.2; x.drawImage(moonC, X - z / 2, Y - z / 2, z, z);
    }
    // juhe: lõdvalt lumes, siis pingul, katkeb sädemetega ja lehvib teleri järel
    function cable(b, t, p) {
      if (b > FAR) return; var c = Math.cos(p.a), z = Math.sin(p.a), qx = (560 - TV.ax) * p.s, qy = (640 - TV.ay) * p.s, ax = p.x + qx * c - qy * z, ay = p.y + qx * z + qy * c, sx0 = POST[0] + tw * 0.125, sy0 = POST[1] - tw * 0.345; x.lineCap = 'round';
      function line(x1, y1, sag, side, k) { [[INK, 7], ['#5b5f6e', 3]].forEach(function (w) { x.strokeStyle = w[0]; x.lineWidth = Math.max(1, w[1] * tw / 420 * k); x.beginPath(); x.moveTo(ax, ay); x.quadraticCurveTo((ax + x1) / 2 + side, (ay + y1) / 2 + sag, x1, y1); x.stroke(); }); }
      if (b < CUT) { var d = Math.hypot(sx0 - ax, sy0 - ay), ten = ss(tw * 0.3, tw * 0.52, d); line(sx0, sy0, mix(tw * 0.13, 0, ten) + Math.sin(t * 60) * ten * 1.5, 0, 1); }
      else { var e = (b - CUT) * BAR, k = p.s / (tw / TV.w), w = Math.exp(-e * 1.1), ex = ax - (Math.sin(e * 7) * 0.34 * w + 0.2) * tw * k * 0.7, ey = ay + tw * 0.42 * k * (1 - 0.5 * Math.exp(-e * 5)), sg = Math.sin(e * 9 + 1) * tw * 0.08 * k * w, sd = Math.sin(e * 6) * tw * 0.1 * k * w;
        line(ex, ey, sg, sd, k); kul(x, 'pistik', ex, ey, tw * 0.16 * k, 0.12, 0.92, Math.atan2(ey - (ay + ey) / 2 - sg, ex - (ax + ex) / 2 - sd) + 0.6); }   // pistik tuli seinast koos juhtmega
    }
    // lumi, tolm ja sädemed: lihtne raskusjõuga osakeste jada
    function clump(n0, X, Y, spx, vy, sz, col) { if (still) return; for (var i = 0; i < n0; i++) chunks.push([X + (Math.random() - 0.5) * spx, Y + (Math.random() - 0.5) * sz * 2, (Math.random() - 0.5) * spx * 0.5, vy * (0.4 + Math.random()), sz * (0.4 + Math.random() * 0.8), 0, col]); }
    function drawChunks(dt) { for (var i = chunks.length - 1; i >= 0; i--) { var c = chunks[i]; c[5] += dt; c[3] += H * 1.3 * dt; c[0] += c[2] * dt; c[1] += c[3] * dt; if (c[1] > fl + R && c[3] > 0 || c[5] > 2.2) { chunks.splice(i, 1); continue; } x.globalAlpha = Math.min(1, (2.2 - c[5]) * 2); x.fillStyle = c[6]; x.beginPath(); x.arc(c[0], c[1], c[4], 0, 7); x.fill(); } x.globalAlpha = 1; }
    // sündmused, mis juhtuvad kord: [takt, tegevus]
    var EV = [[7.76, function () { if (o.audio) o.audio.play('hit:cage', 0.5); }], [8.05, function () { clump(22, tx, G - tw * 0.06, tw * 1.3, -H * 0.32, tw * 0.018, '#f8fbff'); quake = 1; if (o.audio) o.audio.play('hit:stone', 0.8); }], [CUT, function () { var X = POST[0] + tw * 0.125, Y = POST[1] - tw * 0.345; clump(16, X, Y, tw * 0.5, -H * 0.4, tw * 0.008, '#ffd85a'); clump(8, X, Y, tw * 0.4, -H * 0.3, tw * 0.007, '#ffffff'); if (o.audio) o.audio.play('hit:tv', 0.8); }],
      [BOOM + 0.2, function () { quake = 0.8; clump(34, cx, fl + R * 0.4, W, -H * 0.17, R * 0.07, '#ffffff'); if (o.audio) o.audio.play('blast', 0.5); }], [HIT, function () { quake = 1.3; clump(40, tx, G, tw * 1.7, -H * 0.42, tw * 0.022, '#f8fbff'); clump(14, tx, G - tw * 0.3, tw * 0.8, -H * 0.4, tw * 0.009, '#ffd85a'); if (o.audio) { o.audio.play('hit:tv', 1); o.audio.play('hit:stone', 0.9); } }], [DROP, function () {   // laud lööb teleri ette: lumepahvak kahele poole, laastud, sädemed, publik ja kaamera saavad löögi
        var q = endAt(), m; quake = 1.1; clump(16, q.X, q.Y - q.h * 0.4, q.w * 0.9, -H * 0.3, tw * 0.014, '#f8fbff'); clump(9, q.X, q.Y, q.w, -H * 0.34, tw * 0.008, '#b8793f'); clump(7, q.X, q.Y, q.w * 0.6, -H * 0.3, tw * 0.007, '#ffd85a');
        if (!still) for (m = -4; m <= 4; m++) { powder(q.X + m * q.w * 0.13, q.Y + q.h * 0.42, tw * 0.07, 0.62, m * tw * 0.16); if (m % 2) powder(q.X + m * q.w * 0.12, q.Y - q.h * 0.45, tw * 0.055, 0.5, m * tw * 0.1); } if (o.audio) { o.audio.play('hit:crate', 1); o.audio.play('hit:tv', 0.5); } }],
      [DROP + 0.6, function () { land1(-0.2, 0.7); }], [DROP + 0.86, function () { land1(0.33, 0.62); if (o.audio) o.audio.play('hit:crate', 0.45); }]];
    function land1(dx, dy) { clump(7, tx + tw * dx, G - tw * dy, tw * 0.22, -H * 0.14, tw * 0.009, '#f8fbff'); if (!still) for (var m = -1; m < 2; m++) powder(tx + tw * (dx + m * 0.06), G - tw * dy, tw * 0.035, 0.5, m * tw * 0.16); quake = Math.max(quake, 0.3); }
    /* Lõpupildi elu: teler koputab laua tagant (RT), NAFO hüppab ja trambib ta vait; vahepeal käib rõõmulaine üle kõigi. Kordub, kuni mängija lahkub. */
    var KN = 16.15, K1 = 18.9, KP = 3.75, SD = 0.24, SA = 0.46;   // esimene koputus, teine, kordus, trambi kestus ja viide
    function knockAt(b) { return b < KN ? -1 : b < K1 ? KN : K1 + Math.floor((b - K1) / KP) * KP; }
    function knock(b) { var k = knockAt(b), v = 0; if (k < 0 || still) return 0; var d = (b - k) * BAR; for (var j = 0; j < 4; j++) { var e = d - j * 0.19; if (e > 0 && e < 0.6) v += Math.exp(-e * 15) * Math.sin(e * 46); } return v; }
    function stomp(b) { var k = knockAt(b); return k < 0 || still ? -1 : (b - k - SA) / SD; }   // 0..1 = õhus, üle 1 = maandunud
    function thumps(b, dec, fr) { var v = 0; LAND.forEach(function (l) { var e = (b - l) * BAR; if (e > 0) v += Math.exp(-e * dec) * Math.cos(e * fr); }); var u = stomp(b); if (u > 1) { var e = (u - 1) * SD * BAR; v += 1.5 * Math.exp(-e * dec) * Math.cos(e * fr); } return v; }
    function wave(b, i) { if (still || b < DROP + 1) return false; var q = b < K1 ? b - (DROP + 1.02) : ((b - K1) % KP) - 1.7, d = q - [0.3, 0, 0.1, 0.42, 0.54][i]; return d > 0 && d < 0.34; }
    // saluut linna kohal: sinine ja kuldne, kuu kõrval; ainult joonistatud jooned, iga pauk oma ajast arvutatud
    function salute(b) {
      if (still || b < DROP + 1.1) return; var P = b < END + 0.4 ? 0.62 : 1.5, a0 = b < END + 0.4 ? DROP + 1.1 : END + 0.4, n = Math.floor((b - a0) / P), m;
      for (m = Math.max(0, n - 2); m <= n; m++) {
        var e = (b - a0 - m * P) * BAR, r = function (i) { var z = Math.sin((m + a0 * 3) * 12.9 + i * 78.2) * 43758.5; return z - Math.floor(z); }, side = m % 2 ? 1 : -1, X = tx + side * tw * (nar ? 0.38 + 0.1 * r(1) : 0.86 + 0.5 * r(1)), Y = G - tw * (nar ? 1.24 + 0.2 * r(2) : 0.92 + 0.42 * r(2)), up = 0.55, S = tw * (0.26 + 0.12 * r(3)), i;
        if (e < up) { var u = 1 - Math.pow(1 - e / up, 2), y = mix(G - tw * 0.2, Y, u); x.strokeStyle = 'rgba(255,226,160,.8)'; x.lineWidth = 2; x.lineCap = 'round'; x.beginPath(); x.moveTo(X, y); x.lineTo(X - side * 2, y + tw * 0.09 * (1 - u) + 3); x.stroke(); continue; }
        e -= up; if (e > 1.5) continue; var k0 = 1 - Math.exp(-e * 4.2), k1 = 1 - Math.exp(-Math.max(0, e - 0.16) * 3.4), al = Math.min(1, (1.5 - e) / 0.9); if (e < 0.25) puff(X, Y, S * 0.9, 0.5 * (1 - e / 0.25), '255,240,200'); x.lineCap = 'round';
        for (var c = 0; c < 2; c++) { x.strokeStyle = c ? '#ffd84a' : '#6db8ff'; x.globalAlpha = al * (e > 0.7 ? 0.65 + 0.35 * Math.sin(e * 50 + c) : 1); x.lineWidth = Math.max(2, tw * 0.011); x.beginPath(); for (i = c; i < 26; i += 2) { var an = i / 26 * Math.PI * 2 + r(4), q = S * (c ? 0.72 : 1) * (0.86 + 0.28 * r(10 + i)), g0 = S * 0.3 * e * e; x.moveTo(X + Math.cos(an) * q * k1, Y + Math.sin(an) * q * k1 + g0 * 0.9); x.lineTo(X + Math.cos(an) * q * k0, Y + Math.sin(an) * q * k0 + g0); } x.stroke(); } x.globalAlpha = 1;
      }
    }
    function brz(b) { var d = (b - DROP) * BAR; return still ? 1 : 1 + 0.007 * Math.sin((b - 15) * 1.1) * ss(14.6, 16, b) + (d > 0 ? 0.03 * Math.exp(-d * 6) : 0); }   // löögi tõuge ja aeglane hingamine
    function warm(t, b) {   // lõkke kuma lauale ja telerile
      var a = ss(13.4, 14.6, b); if (!glow || a <= 0) return; x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = a * (0.17 + (still ? 0 : 0.035 * Math.sin(t * 9) + 0.025 * Math.sin(t * 14.3))); x.drawImage(glow, tx - tw * 0.62, G - tw * 0.62, tw * 1.24, tw * 0.95); x.restore();
    }
    function carrier(b, t, p) {
      if (b < LS0 || b > 13 || p.dx == null) return; var k = p.k, Rk = tw * 0.13 * k, on = b > LS0 + 2.72 / BAR && b < FAR, keep = R, hx = p.dx - Math.sin(p.da) * Rk * 0.9, hy = p.dy + Math.cos(p.da) * Rk * 0.9;
      if (on) { var len = tw * 0.12 * k, dd = Math.hypot(p.x - hx, p.y - hy), sag = Math.max(0, len - dd) * 0.9; x.strokeStyle = INK; x.lineCap = 'round'; [[INK, 6.5], ['#8a6a44', 3]].forEach(function (c) { x.strokeStyle = c[0]; x.lineWidth = Math.max(0.8, c[1] * k * tw / 420); x.beginPath(); x.moveTo(hx, hy); x.quadraticCurveTo((hx + p.x) / 2 + sag, (hy + p.y) / 2 + sag * 0.4, p.x, p.y); x.stroke(); }); }
      R = Rk; drone(p.dx, p.dy, p.da, t); R = keep;
      if (o.audio && o.audio.buzz) { var s0 = (b - LS0) * BAR; o.audio.buzz(Math.min(1, ss(0, 0.8, s0) * k * 1.1) * 0.85, 1.35 + 0.6 * lift().work(s0) + 0.1 * p.da); }
    }
    // publik: istuvad lumes ja vaatavad telerit; seeme ja droon juba teavad, mis tuleb
    // koht lõpupildis: [hüppe algus, x, y (jalad), suurus, kaare kõrgus, kalle]; null = jääb oma kohale
    function POSE(i) {
      if (i === 2) return [LAND[0] - HD, tx - tw * 0.2, G - tw * 0.725, nar ? 1.45 : 1.2, 1.5, 0.06]; if (i === 1) return [LAND[1] - HD, tx + tw * 0.33, G - tw * 0.645, nar ? 1.4 : 1.2, 1.7, 0.13];
      if (nar) return i === 0 ? [DROP + 0.95, cx - R * 3.7, fl + R * 0.2, 1.2, 0.5, 0] : i === 3 ? [DROP + 1.05, cx, fl + R * 0.75, 1.3, 0.5, 0] : [DROP + 1.15, cx + R * 3.7, fl + R * 0.2, 1.2, 0.5, 0];
      return i === 0 ? [DROP + 0.98, cx - tw * 0.56 - R * 1.35, fl - R * 1.06, 1.12, 0.7, -0.04] : null;
    }
    function crowd(b, t, n, p) {
      var sy = p.y + (TV.y0 + 150 - TV.ay) * p.s, L = nar ? [-4.55, -2.3, 0, 2.3, 4.55] : [-1, -1, -1, 1, 1], pos0 = [], home = [];
      if (!nar) { kul(x, 'pink', cx - tw * 0.56 - R * 2.25, fl + R * 0.75, R * 5, 0.5, 1, 0.07); kul(x, 'pink', cx + tw * 0.56 + R * 2.48, fl + R * 0.75, R * 5.2, 0.5, 1, 0.07); }
      CAST.forEach(function (k, i) {
        var X = nar ? cx + L[i] * R : L[i] < 0 ? cx - tw * 0.56 - R * (1.15 + (2 - i) * 2.2) : cx + tw * 0.56 + R * (1.3 + (i - 3) * 2.35), Y = fl + (nar ? (i % 2 ? R * 0.35 : 0) : [R * 0.7, -R * 0.98, -R * 1.12, -R * 1.0, -R * 1.14][i]), hp = POSE(i), hu = hp ? Math.max(0, Math.min(1, (b - hp[0]) / HD)) : 0, r1 = R * (hp ? mix(1, hp[3], ss(0, 1, hu)) : 1), rt = 0, sqh = 0, fly = false, air = false, st = -1, joy = b > BOOM + 0.34 && b < HIT - 0.1 || wave(b, i), jolt = Math.max(0, (b - (b > HIT ? HIT : BOOM + 0.2)) * BAR), hop = joy && !still ? Math.abs(Math.sin((b * 4 + i * 0.3) * Math.PI)) * R * 0.55 : 0, dx = p.x - X, dy = sy - (Y - R), d = Math.hypot(dx, dy) || 1, look = { x: dx / d, y: dy / d }, sit = 0; if (b > 0.9 && b < 4.05) { look.x += 0.32 * Math.sin((b * 4 - i * 0.12) * Math.PI); sit = 0.05 * Math.sin((b * 4 - i * 0.12) * Math.PI); } if (b > HIT - 0.12 && b < HIT + 0.5) hop = 0; hop += b > BOOM + 0.2 && !joy || b > HIT && b < HIT + 0.3 ? Math.sin(Math.min(1, jolt / 0.29) * Math.PI) * R * 0.5 : 0;
        if (i === 0 && b > 10.42 && b < 11.3) look = { x: 0.75, y: 0.7 };   // seeme vaatab tuutut
        if (b > 4.1 && b < 4.3 || b > 7.4 && b < 7.6) look = { x: i % 2 ? -0.9 : 0.9, y: 0 };   // vaatavad korraks üksteisele otsa
        home.push(X);
        if (hp) {   // hüpe oma kohale lõpupildis: hoovõtt, kaar, maandumine vajumisega
          var pre = Math.max(0, 1 - Math.abs(b - hp[0]) / 0.07), af = (b - hp[0] - HD) * BAR; air = hu > 0 && hu < 1, st = i === 1 ? stomp(b) : -1; sqh = 0.3 * pre * (b < hp[0] ? 1 : 0.2) + (af > 0 ? 0.26 * Math.exp(-af * 9) * Math.cos(af * 20) : -0.16 * Math.sin(hu * Math.PI));
          if (hu > 0) { hop = joy ? hop * 0.6 : 0; X = mix(X, hp[1], hu); Y = mix(Y, hp[2], hu) - (hp[4] || 1) * R * 2.2 * 4 * hu * (1 - hu) * 0.8; rt = (hp[5] || 0) * ss(0.5, 1, hu) + (i === 1 ? Math.PI * 2 * (ss(0.08, 0.92, hu) - (hu === 1 ? 1 : 0)) : -0.22 * Math.sin(hu * Math.PI * 2)); fly = air; if (hu === 1 && hp[2] < G - tw * 0.4) { Y = G + tw * 0.07 + (hp[2] - G - tw * 0.07) * (1 - sqz); }
            if (st > -0.35 && st < 0) sqh += 0.2 * ss(-0.35, 0, st); if (st > 0 && st < 1) { Y -= R * 1.5 * 4 * st * (1 - st); sqh -= 0.12 * Math.sin(st * Math.PI); } if (st > 1 && st < 4) { var ae = (st - 1) * SD * BAR; sqh += 0.32 * Math.exp(-ae * 9) * Math.cos(ae * 20); } if (i === 2 && st < 0) { var s2 = stomp(b); if (s2 > 1 && s2 < 2.1) { Y -= R * 0.55 * Math.sin((s2 - 1) / 1.1 * Math.PI); fly = true; } } }
          if (b > DROP + 1.3 && !still) { var kk = b - knockAt(b); if (kk < 0.46 && knockAt(b) > 0) sit = 0; }
          if (b > DROP + 1.3) look = { x: i === 3 ? -0.3 : i === 4 ? -0.8 : i === 0 ? 0.8 : 0.1, y: i === 1 || i === 2 ? 0.7 : -0.4 };
        }
        if (!still && b > DROP + 1.2) sqh += 0.028 * Math.sin((b * 4 - i * 0.16) * Math.PI) * (b > END ? 0.55 : 1);   // hingavad ja kõiguvad muusika löögis
        if (!still && b > DROP + 1.3 && knockAt(b) > 0 && b - knockAt(b) < SA) { look = { x: Math.max(-1, Math.min(1, (tx - X) / tw * 2)), y: i === 1 || i === 2 ? 1 : -0.3 }; }   // koputus: kõik vaatavad lauda
        if (!(hp && hu > 0 && hu < 1)) { x.fillStyle = 'rgba(60,70,120,.28)'; x.beginPath(); x.ellipse(X, Y + 2, R * (nar || !i ? 0.95 : 0.7), R * (nar || !i ? 0.17 : 0.1), 0, 0, 7); x.fill(); } x.save(); x.translate(X, Y - hop); x.rotate(rt); x.scale(1 + sqh * 0.7, 1 - sqh); x.translate(0, -r1); x.px = X; x.py = Y - r1 - hop; x.rotate(sit); var dk = b > CUT && b < CUT + 1.4 ? Math.exp(-Math.pow((p.x - X) / (tw * 0.42), 2)) * ss(0.45, 0.7, p.k) * ss(CUT, CUT + 0.12, b) : 0; if (dk > 0.01) { x.translate(0, R * 0.3 * dk); x.scale(1 + 0.12 * dk, 1 - 0.3 * dk); }   // kükitab
        rig('projectile:' + k, joy || fly ? 'cheer' : 'idle', r1 * 0.96, 0, n + i * 37, i, look); x.restore(); pos0.push([X, Y - r1 * 2.05]);
      });
      // söögid: arbuusiviil kahaneb, seemnetuutu on täpselt seemne kõrval
      var bite = ss(5.5, 5.56, b) * (1 - ss(5.56, 5.75, b)), S = nar ? [[-4.1, 1.95], [-1.9, 2.3], [0.5, 2.1]] : null, f0 = nar ? null : [home[1] + R * 1.15, fl + R * 0.95], c0 = nar ? [cx + S[0][0] * R, fl + S[0][1] * R] : [home[0] + R * 1.12, fl + R * 0.95], m0 = nar ? [cx + S[1][0] * R, fl + S[1][1] * R] : f0, j0 = nar ? [cx + S[2][0] * R, fl + S[2][1] * R] : [home[3] + R * 1.2, fl + R * 0.95];
      var fd = nar ? 1 - ss(0, 0.5, endT) : 1; if (fd > 0) { x.globalAlpha = fd; kul(x, 'tuutu', c0[0], c0[1], R * 0.72, 0.5, 1); kul(x, b < 5.53 ? 'arbuus' : 'arbuus1', m0[0], m0[1], R * 1.25 * (1 + 0.14 * bite), 0.5, 1, -0.05 * bite); kul(x, 'purk', j0[0], j0[1], R * 0.8, 0.5, 1); x.globalAlpha = 1; }   // püsti tuleb nende kohale kokkuvõtte kaart
      function q(i, txt, a, z) { var f = pos0[i]; say(T(txt), f[0], f[1] - (i === 2 ? R * 0.75 : i === 0 || i === 3 ? R * 0.3 : 0), back(ss(a, a + 0.13, b)) * (1 - ss(z - 0.1, z, b))); }
q(3, 'Viimati sai pärast seda riik otsa.', 1.25, 2.3); q(2, 'Ühel jalal? Amatöörid.', 4.2, 5.05); q(1, 'Vau. Väga plaan. Palju kontroll.', 6.7, 7.55); q(0, 'Vabandust, see on mu nõbu.', 10.5, 11.3); q(4, 'See polnud mina.', 11.6, 12.2);
      q(0, 'Kas homme tuleb kordus?', 14.86, 15.52); q(3, 'Telekat ei ole enam.', 15.52, 16.12);
    }
    // lõke: 36 kaadri pikkune korduv leek (art/props3/leek.py) halgude taga, kuma ja tõusvad sädemed
    var glow = null, LK = [], EMB = []; for (var ei = 0; ei < 14; ei++) EMB.push([Math.random(), Math.random(), 0.5 + Math.random() * 0.8, Math.random() * 6]);
    function flame(i, w) { var h = Math.round(w * 1.35), c = LK[i]; if (c && c.width === w) return c; c = LK[i] = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im.leek, i % 9 * 200, Math.floor(i / 9) * 270, 200, 270, 0, 0, w, h); return c; }
    function fire(X, Y, w, t, v) {
      if (!im.ku.width || !im.leek.width) return; var r = KU.tuli, h = w * r[3] / r[2], fw = w * 0.84, fh = fw * 1.35, i;
      if (!glow) { glow = document.createElement('canvas'); glow.width = glow.height = 96; var gg = glow.getContext('2d'), g = gg.createRadialGradient(48, 48, 0, 48, 48, 48); g.addColorStop(0, 'rgba(255,170,70,1)'); g.addColorStop(1, 'rgba(255,150,60,0)'); gg.fillStyle = g; gg.fillRect(0, 0, 96, 96); }
      x.globalAlpha = 0.42 + 0.05 * Math.sin(t * 9) + 0.04 * Math.sin(t * 14.3); x.drawImage(glow, X - w * 1.9, Y - h * 0.4 - w * 1.3, w * 3.8, w * 2.6); x.globalAlpha = 1;
      x.save(); if (v) { x.translate(X, Y - h * 0.1); x.transform(1, 0, v * (0.34 * Math.sin(t * 12.7) + 0.2 * Math.sin(t * 20.3)), 1 - 0.28 * v, 0, 0); x.translate(-X, h * 0.1 - Y); }
      x.drawImage(flame(still ? 4 : Math.floor(t * 24) % 36, Math.max(24, Math.round(fw * D))), X - fw / 2 + w * 0.01, Y - h * 0.1 - fh, fw, fh); x.restore(); kul(x, 'tuli', X, Y, w, 0.5, 1);
      if (!still) EMB.forEach(function (e) { var u = (t * 0.42 * e[2] + e[1]) % 1; x.globalAlpha = Math.min(1, u * 6) * (1 - u) * 0.95; x.fillStyle = u < 0.45 ? '#ffd76a' : '#ff8a3a'; x.beginPath(); x.arc(X + (e[0] - 0.5) * w * 0.55 + Math.sin(u * 7 + e[3]) * w * 0.1, Y - h * 0.45 - u * w * 1.5, w * 0.013 * (1.5 - u), 0, 7); x.fill(); }); x.globalAlpha = 1;
    }
    var soft = {}; function puff(X, Y, r, a, col) { var c = soft[col]; if (!c) { c = soft[col] = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(' + col + ',1)'); q.addColorStop(0.45, 'rgba(' + col + ',.62)'); q.addColorStop(1, 'rgba(' + col + ',0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); } x.globalAlpha = Math.max(0, Math.min(1, a)); x.drawImage(c, X - r * 1.7, Y - r * 1.7, r * 3.4, r * 3.4); x.globalAlpha = 1; }
    function tvPathAt(dx, dy) { x.translate(dx, dy); tvPath(); }
    // silt „Vaatamine on kohustuslik“: kiri on laudadele maalitud (Sling.paintSign), kogu pilt küpsetatakse korra
    var SROWS = [[20, 102, 284, 152], [20, 163, 284, 203]], NAIL = [[147, 58, 9], [150, 190, 9]];
    function signAt() { var w = nar ? R * 4.6 : tw * 0.6, r = KU.silt; return { w: w, h: w * r[3] / r[2], X: nar ? cx + R * 3 : Math.max(tw * 0.32, tx - tw * 1.12), Y: nar ? Math.min(H - 14, fl + R * 6.1) : G - tw * 0.1, off: nar && H - fl < R * 5.4 }; }
    function painted(txt, rows, col, k, y0, y1, seed) {   // rekvisiidi „silt“ osa y0..y1 koos maalitud kirjaga
      var r = KU.silt, c = document.createElement('canvas'), g = c.getContext('2d'), t = document.createElement('canvas'), u = t.getContext('2d'); c.width = t.width = Math.round(r[2] * k); c.height = t.height = Math.round((y1 - y0) * k);
      function put(q) { q.setTransform(k, 0, 0, k, 0, -y0 * k); } put(g); put(u); g.imageSmoothingQuality = 'high'; g.drawImage(im.ku, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]);
      root.Sling.paintSign(u, txt, rows, seed, col); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.3; g.globalCompositeOperation = 'source-atop'; u.setTransform(1, 0, 0, 1, 0, 0);
      var hi = document.createElement('canvas'); hi.width = c.width; hi.height = c.height; var v = hi.getContext('2d'); v.drawImage(t, 0, 0); v.globalCompositeOperation = 'source-in'; v.fillStyle = '#ffdca6'; v.fillRect(0, 0, c.width, c.height); g.drawImage(hi, 0, 1.4 * k);   // hele serv: värv on puidu sees
      g.globalAlpha = 0.9; g.globalCompositeOperation = 'multiply'; g.drawImage(t, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; put(g);
      [[14, 95.5, 288], [14, 157.5, 288]].forEach(function (q) { g.save(); g.beginPath(); g.rect(q[0], q[1] - 3, q[2] - q[0], 6); g.clip(); g.globalAlpha = 0.75; g.drawImage(im.ku, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); g.restore(); });   // laudade vahed jäävad kirja peale
      NAIL.forEach(function (q) { g.save(); g.beginPath(); g.arc(q[0], q[1], q[2], 0, 7); g.clip(); g.drawImage(im.ku, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); g.restore(); }); return c;
    }
    var old = null;
    function board(b) {
      var q = signAt(), d = (b - DROP) * BAR, jolt = d > 0 ? Math.exp(-d * 7) * Math.cos(d * 24) : 0, w = q.w; if (q.off || !im.ku.width) return; if (!old || old.w0 !== w) { old = painted(T('Vaatamine on kohustuslik'), SROWS, '#3b1a0c', Math.min(1.6, w * D * 1.2 / KU.silt[2]), 0, KU.silt[3], 3); old.w0 = w; }
      x.save(); x.translate(q.X, q.Y); x.rotate(-0.035 + 0.04 * jolt - 0.1 * ss(0, 0.25, d) * (nar ? 0 : 1)); x.drawImage(old, -w / 2, -q.h, w, q.h); x.restore();   // lööb laua põrutusest viltu
    }
    // laud LÕPP: droon toob selle paremalt teleri kohale, laud kukub ja jääb ühe naelaga katkise ekraani ette rippuma
    var PY0 = 44, PY1 = 212;
    function plank(w) {
      if (plk) return plk; plk = painted(T('Lõpp'), [[34, 70, 268, 194]], '#a3160f', Math.min(2, w * D * 1.1 / KU.silt[2]), PY0, PY1, 8); return plk;
    }
    function endAt() { var w = tw * 0.9; return { w: w, h: w * (PY1 - PY0) / KU.silt[2], X: tx - tw * 0.035, Y: G - tw * 0.36 }; }
    function drawPlank(X, Y, a, q) {   // X, Y = ülemine nael
      var c = plank(q.w); x.save(); x.translate(X, Y); x.rotate(a); x.fillStyle = 'rgba(24,14,30,.3)'; x.beginPath(); x.roundRect ? x.roundRect(-q.w * 0.45, q.h * 0.1, q.w * 0.93, q.h * 0.86, q.h * 0.04) : x.rect(-q.w * 0.45, q.h * 0.1, q.w * 0.93, q.h * 0.86); x.fill(); x.drawImage(c, -q.w * 0.49, -q.h * 0.09, q.w, q.h); x.restore();
    }
    function hung(b) {
      var d = (b - DROP) * BAR; if (d < 0 || !im.ku.width) return; var q = endAt(); var hops = thumps(b, 4, 15), kn = knock(b), lull = still ? 0 : 0.008 * Math.sin((b - DROP) * 2.6) * ss(1, 3, d);
      drawPlank(q.X + kn * tw * 0.006, q.Y - q.h * 0.41 - Math.abs(kn) * tw * 0.014, -0.075 + 0.3 * Math.exp(-d * 2.6) * Math.sin(d * 9.5) + 0.03 * hops + 0.035 * kn + lull, q);
    }
    function sign2(b, t) {
      if (b < DROP - 1.05 || b > DROP + 1.3 || !im.ku.width) return; var q = endAt(), d = (b - DROP) * BAR, FALL = 0.24, Rk = tw * 0.15, tyy = q.Y - q.h * 0.41, hang = tyy - tw * 0.62, arr = ss(DROP - 1.05, DROP - 0.22, b), go = Math.max(0, d + FALL), X = mix(tx + W * 0.62 + q.w, q.X, arr), Y = mix(-H * 0.05, hang - Rk * 1.9, arr), tilt = -0.2 * (1 - ss(DROP - 0.45, DROP - 0.22, b)) * ss(DROP - 1.05, DROP - 0.9, b);
      var sw = 0.13 * Math.sin((b - DROP) * 9) * (1 - arr * 0.7); if (go > 0) { Y -= Rk * 1.5 * (1 - Math.exp(-go * 6)) + go * go * H * 0.14; X += go * go * W * 0.09; tilt = 0.16 * Math.min(1, go * 2.5); }
      if (d < 0) { var u = go / FALL, fy = go > 0 ? mix(hang, tyy, u * u) : Y + Rk * 1.9, fx = go > 0 ? q.X : X - Math.sin(sw) * Rk * 2, fa = go > 0 ? 0.16 * u : sw; if (go <= 0) { x.strokeStyle = '#5a4630'; x.lineWidth = Math.max(1.5, Rk * 0.06); [-0.38, 0.38].forEach(function (e) { x.beginPath(); x.moveTo(X, Y + Rk * 0.7); x.lineTo(fx + Math.cos(fa) * q.w * e, fy + Math.sin(fa) * q.w * e); x.stroke(); }); } drawPlank(fx, fy, fa, q); }
      var keep = R; R = Rk; drone(X, Y, tilt, t); R = keep; if (o.audio && o.audio.buzz) o.audio.buzz(b > DROP + 1.2 ? 0 : 0.55 * arr * (1 - ss(DROP + 0.2, DROP + 1.2, b)), 1.5);
    }
    var sqz = 0, LAND = [DROP + 0.6, DROP + 0.86];   // flamingo ja NAFO maandumine teleri otsas
    // puruks teler: kukub taevast vanale kohale
    function wreck(b, t) {
      if (b < HIT - 0.24) return; var w = tw * 1.5, d = (b - HIT) * BAR, Y = G + tw * 0.07; if (d < 0) { var u = 1 + d / (0.24 * BAR), k = tw / TV.w; if (!im.tv.width) return; x.save(); x.translate(tx + (1 - u) * tw * 0.5, G - tw * 0.42 - (1 - u * u) * H * 1.2); x.rotate(0.16 + (1 - u) * 2.6); x.scale(k * (1 - 0.06 * u), k * (1 + 0.1 * u)); x.drawImage(im.tv, -300, -440); tvPathAt(-300, -440); x.fillStyle = '#20282a'; x.fill(); x.restore(); return; }
      var q = 0.16 * Math.exp(-d * 7) * Math.cos(d * 21), e = (b - DROP) * BAR; if (e > 0) q += 0.07 * Math.exp(-e * 7) * Math.cos(e * 24); q += 0.035 * thumps(b, 8, 24) + 0.012 * knock(b);
      sqz = q; x.save(); x.translate(tx, Y); x.scale(1 + q, 1 - q); kul(x, 'puru', 0, 0, w, 0.5, 1); x.restore(); hung(b);
      if (!still) for (var m = 0; m < 8; m++) { var u2 = (t * 0.22 + m / 8) % 1; puff(tx + tw * 0.2 + Math.sin(u2 * 6 + m) * tw * 0.05 + u2 * tw * 0.16, G - tw * 0.75 - u2 * tw * 0.85, tw * (0.03 + u2 * 0.1), 0.42 * (1 - u2) * Math.min(1, u2 * 7) * mix(1.4, 0.7, ss(13, 14.5, b)), '60,54,80'); }
      if (b > 12.75 && b < 13.6 && !still) { x.fillStyle = 'rgba(190,230,255,' + (0.18 + 0.16 * Math.sin(t * 43) * Math.sin(t * 13)) + ')'; x.beginPath(); x.ellipse(tx - tw * 0.1, G - tw * 0.32, tw * 0.23, tw * 0.17, 0.2, 0, 7); x.fill(); }
    }
    // pilt käib heli kella järgi: kui heli või kaadrid vahepeal seisid (peidetud vahekaart, kõne), on nad pärast jälle koos
    var aT = null, hidAt = 0;
    function follow(now) {
      if (aT == null || !o.audio || !o.audio.time || o.audio.state() !== 'running') return; var e = (o.audio.time() - aT) - (now - t0) / 1000, a = Math.abs(e);
      if (a > 0.25) { t0 -= e * 1000; last = now; } else if (a > 0.03) t0 -= e * 60;
    }
    function vis() { var n = performance.now(); if (document.hidden) hidAt = n; else if (hidAt) { if (t0) { t0 += n - hidAt; last += n - hidAt; } hidAt = 0; } }
    document.addEventListener('visibilitychange', vis);
    function frame(now) {
      if (dead) return; raf = root.requestAnimationFrame(frame); size(); if (!t0) t0 = last = now; follow(now); var t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000), n = Math.floor(t * 60), b = (t - T0) / BAR, i, L; last = now; x = X0; x.setTransform(D, 0, 0, D, 0, 0); x.globalAlpha = 1;
      if (t < 0.7) { x.clearRect(0, 0, W, H); x.fillStyle = 'rgba(16,18,40,' + ss(0, 0.65, t) + ')'; x.fillRect(0, 0, W, H); x.save(); x.globalAlpha = 0; x.translate(-999, -999); x.px = x.py = -999; LITTLE.concat('foe-5').forEach(function (k) { rig('target:' + k, 'idle', R, 0, n, k === 'foe-5' ? 'boss' : k); }); CAST.forEach(function (k, i) { rig('projectile:' + k, 'idle', R, 0, n, i); }); x.restore(); return; }
      if (t > ON && !clicked) { clicked = true; if (o.audio) o.audio.play('ui:main', 0.8); }
      var p = pos(b, t), gone = b > BOOM; if (!gone) screen(b, t, n);
      // kaamera: sõidab teleri ligi, kui seal midagi toimub, ja publiku juurde tagasi, kui keegi räägib
      var zk = ss(0.05, 0.8, b) - ss(1.3, 1.65, b) + ss(2.1, 2.5, b) - ss(4.02, 4.35, b) + ss(4.98, 5.4, b) - ss(6.4, 6.85, b), Z = 1 + (nar ? 0.28 : 0.2) * zk, zx = p.x - tw * 0.08, zy = G - tw * (nar ? 0.45 : 0.42); x.save(); if (ended) endT += dt; var fin1 = ss(13.0, 14.9, b), fin2 = ss(0, 1.5, endT), S1 = nar ? 1 : 0.95, S2 = nar ? Math.min(0.94, (H - roomB - 22) / (fl + R * 0.95 - G + tw * 1.26)) : Math.max(0.6, Math.min(0.9, (W - roomR) / (tw * 2.62))), FZ = mix(mix(1, S1, fin1), S2, fin2), fx0 = tx, fy0 = G;
      x.translate(mix(fx0, nar ? cx : (W - roomR) / 2 + tw * 0.02, fin2), fy0 + (nar ? H - roomB - 12 - (G + (fl + R * 0.95 - G) * S2) : (roomR ? -H * 0.03 : 0)) * fin2); x.scale(FZ * brz(b), FZ * brz(b)); x.translate(-fx0, -fy0); quake *= Math.exp(-dt * 6); x.translate(mix(zx, nar ? cx : zx, zk), (still ? 0 : quake * Math.sin(t * 55) * H * 0.012) + mix(zy, H * (nar ? 0.42 : 0.55), zk)); x.scale(Z, Z); x.translate(-zx, -zy);
      camY = H * (0.13 * ss(6.25, 6.85, b) + 0.04 * ss(OFF - 0.3, OFF + 0.35, b)) * (1 - ss(CUT + 0.35, CUT + 1.3, b)); if (camY > 0) { x.translate(0, camY); x.fillStyle = '#232c5c'; x.fillRect(-W, -H * 0.5, W * 3, H * 0.5 + 1); }   // kaamera tõuseb drooniga kaasa
      if (fin1 + fin2 > 0) { x.fillStyle = '#232c5c'; x.fillRect(-W, -H, W * 3, H + 1); } if (fin1 + fin2 > 0) x.drawImage(sky, -W * 0.6, 0, W * 2.2, H); else x.drawImage(sky, 0, 0, W, H); moon(b); salute(b);
      var behind = p.k < 0.6; if (behind && !gone) { tele(p); } if (behind) { if (!gone) cable(b, t, p); carrier(b, t, p); }
      if (gone && b < BOOM + 1) { var k = b - BOOM, bx = p.x, by = G - H * 0.16, g0 = x.createRadialGradient(bx, by, 0, bx, by, H * 0.5); g0.addColorStop(0, 'rgba(255,214,120,' + 0.95 * Math.exp(-k * 5) + ')'); g0.addColorStop(1, 'rgba(255,170,90,0)'); x.fillStyle = g0; x.fillRect(0, 0, W, G); if (!boomed) { boomed = true; for (i = 0; i < 16; i++) puffs.push([bx + (Math.random() - 0.5) * H * 0.1, by, (Math.random() - 0.5) * H * 0.12, -H * (0.08 + Math.random() * 0.2), 0, 0.5 + Math.random()]); } }
      for (i = puffs.length - 1; i >= 0; i--) { var f = puffs[i]; f[4] += dt; f[0] += f[2] * dt; f[1] += f[3] * dt; f[2] *= 1 - dt * 1.2; f[3] *= 1 - dt * 1.4; var a = Math.max(0, 0.4 - f[4] * 0.1); if (a <= 0) { puffs.splice(i, 1); continue; } puff(f[0], f[1], H * 0.02 * f[5] * (1 + f[4] * 1.4), a * 1.3, '70,60,92'); }
      while (evn < EV.length && b >= EV[evn][0]) { if (b < EV[evn][0] + 0.4) EV[evn][1](); evn++; } cap = b < CUT + 1 ? 1 : 0; snowOff(b, dt, p);
      if (fin1 + fin2 > 0) { if (!wide) wide = ground(true); x.drawImage(wide, -W * (LW - 1) / 2, 0, W * LW, H * LH); } else x.drawImage(land, 0, 0, W, H);
      [[-0.95, 0.9], [1.45, 0.6], [-2.1, 0.7]].forEach(function (c, j) { for (var m = 0; m < 7; m++) { var u = (t * 0.09 + m / 7 + j * 0.21) % 1; puff(tx + c[0] * tw * 0.75 + u * u * tw * 0.35 + Math.sin(u * 7 + j) * 5, G - tw * 0.1 - u * H * 0.42, tw * (0.025 + u * 0.09) * c[1], 0.3 * (1 - u) * Math.min(1, u * 8) * 1.3, '78,72,104'); } });
      if (t > ON + 0.2 && b < CUT + 1) { var gl = (0.2 + 0.05 * Math.sin(t * 17) + 0.04 * Math.sin(t * 7.3)) * (1 - ss(OFF, CUT + 1, b)); x.save(); x.globalCompositeOperation = 'lighter'; L = x.createRadialGradient(cx, G, tw * 0.05, cx, G, tw * 1.1); L.addColorStop(0, 'rgba(190,225,255,' + gl + ')'); L.addColorStop(1, 'rgba(190,225,255,0)'); x.fillStyle = L; x.fillRect(0, G - tw * 1.1, W, H); x.restore(); }
      if (!behind) { cable(b, t, p); tele(p); } if (!nar) board(b); wreck(b, t); gust(b, t); snowFall(dt); if (!nar) warm(t, b); drawChunks(dt);
      crowd(b, t, n, b > HIT - 0.24 ? { x: tx, y: G - tw * 0.4, s: 0 } : gone ? { x: p.x, y: G - H * 0.16, s: 0 } : p); if (nar) { x.globalAlpha = 1 - ss(0, 0.5, endT); board(b); x.globalAlpha = 1; if (endT < 0.6) fire(cx - R * 2.6, Math.min(H - 14, fl + R * 6), R * 3.2, t, wash(b)); } else fire(cx, Math.min(H - 8, fl + R * 1.45), R * 2.3, t, wash(b)); sign2(b, t);
      if (b > 12.7) say(T('Kõik on plaanipärane!'), tx - tw * 0.05, G - tw * 0.66, back(ss(13.05, 13.18, b)) * (1 - ss(DROP - 0.05, DROP + 0.01, b)));   // laud lööb jutu pooleli
      if (b > 16.1) say(T('On küll!'), nar ? tx + tw * 0.065 : tx + tw * 0.44, G - tw * (nar ? 0.74 : 0.36), back(ss(16.15, 16.26, b)) * (1 - ss(KN + SA + SD - 0.02, KN + SA + SD + 0.04, b)), !nar);
      if (!behind) carrier(b, t, p);
      x.restore();
      function tvSide(txt, a, z) { if (nar && p.k > 0.6) return tvSay(txt, a, z); var c = Math.cos(p.a), v = Math.sin(p.a), ox = 330 * p.s, oy = 230 * p.s; say(T(txt), p.x + ox * c - oy * v, p.y + camY + ox * v + oy * c, back(ss(a, a + 0.13, b)) * (1 - ss(z - 0.1, z, b)), true); }   // suumi siis ei ole
      function tvSay(txt, a, z) { say(T(txt), mix(zx, nar ? cx : zx, zk) + (p.x - tw * 0.08 - zx) * Z, mix(zy, H * (nar ? 0.42 : 0.55), zk) + (p.y + camY + (TV.y0 - TV.ay) * p.s + 8 - zy) * Z, back(ss(a, a + 0.13, b)) * (1 - ss(z - 0.1, z, b))); }
      tvSay('Kõik on plaanipärane!', 5.15, 5.75); tvSay('Miks mu kindral balletiseelikus on?', 5.82, 6.6); tvSide('Pange maha! See on riigi vara!', LIFT + 0.08, CUT + 0.2); tvSide('Ma lahkun omal soovil!', 9.5, 10.16);
      x.fillStyle = '#fff'; FL.forEach(function (q) { var y = ((q[1] + t * 0.05 * q[2]) % 1) * H; x.globalAlpha = 0.8; x.beginPath(); x.arc(((q[0] + Math.sin(t * 0.5 + q[3]) * 0.015 + 1) % 1) * W, y, 1.3 + q[2] * 1.9, 0, 7); x.fill(); }); x.globalAlpha = 1;
      if (t < 1.6) { x.fillStyle = 'rgba(16,18,40,' + (1 - ss(0.7, 1.6, t)) + ')'; x.fillRect(0, 0, W, H); }
      if (b > END) end();
    }
    function end() { if (ended) return; ended = true; if (o.audio && o.audio.buzz) o.audio.buzz(0, 1); if (o.onEnd) o.onEnd(); }
    size(); raf = root.requestAnimationFrame(frame); if (o.audio && o.audio.ballet) { o.audio.ballet(true, T0, BEAT, o.base + 'snd/finaal.mp3'); if (o.audio.time && o.audio.state() !== 'none') aT = o.audio.time(); }
    return { room: function (r, bt) { roomR = r; roomB = bt; }, stop: function () { dead = true; document.removeEventListener('visibilitychange', vis); root.cancelAnimationFrame(raf); if (o.audio && o.audio.ballet) { o.audio.ballet(false); o.audio.buzz(0, 1); } }, skip: function () { if (ended || !t0) return; aT = null; if ((last - t0) / 1000 < T0 + BAR * (END - 0.6)) { t0 = last - (T0 + BAR * (END - 0.6)) * 1000; if (o.audio && o.audio.ballet) o.audio.ballet(false); } }, get ended() { return ended; }, get time() { return t0 ? (last - t0) / 1000 : 0; }, seek: function (b) { aT = null; t0 = last - (T0 + BAR * b) * 1000; } };
  }
  root.SlingFinale = { play: play };
})(window);
