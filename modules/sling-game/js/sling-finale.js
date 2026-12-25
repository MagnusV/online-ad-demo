/* Angry Kremlinsi finaal: eelrenderdatud film (film/finaal.mp4) ja sujuvalt korduv lõpukaader (film/lopp-<keel>.mp4).
 * Teler läheb varemetel ise käima ja näitab „Luikede järve“ (nagu 1991. aastal), droon kukutab sellele arbuusi ja tegelased hüppavad võidu puhul teleri otsa.
 * Pilt on filmis, siin on selle peal ainult jutumullid (4 keelt), helid ja kadreering. Laaditakse alles viimasel tasemel (js/sling-shell.js).
 * SlingFinale.play(canvas, { base, t, audio, onEnd }) -> { stop(), skip(), room(paremalt, alt), time, ended }. Aeg käib muusika taktides (BAR s), pauk on taktil 8.
 * Filmi skriptid ja lähtepildid: art/film/. Jutumullide kohad (osa pildist) kirjutab art/film/track.py. */
(function (root) {
  'use strict';
  var BEAT = 0.52, BAR = BEAT * 4, T0 = 3.2, TE = 1727 / 60, END = 14.2, AR = 16 / 9, TVX = 0.51, MAXS = 1.32, LOAD = 15000;
  // kes, tekst, algus ja lõpp taktides, koht pildis alguses ja lõpus
  var LINES = /*<LINES>*/[
    ['heavy', 'Viimati sai pärast seda riik otsa.', 1.25, 2.3, 0.836, 0.52, 0.84, 0.514],
    ['boost', 'Ühel jalal? Amatöörid.', 4.2, 5.05, -0.013, 0.364, -0.013, 0.364],
    ['tv', 'Kõik on plaanipärane!', 5.1, 5.56, 0.493, 0.358, 0.493, 0.36],
    ['tv', 'Miks mu kindral balletiseelikus on?', 5.62, 6.3, 0.493, 0.367, 0.485, 0.532],
    ['tv', 'Õhutõrje töötab plaanipäraselt!', 6.38, 7.05, 0.485, 0.536, 0.485, 0.536],
    ['tv', 'Näete? Läks minema.', 7.14, 7.76, 0.485, 0.536, 0.485, 0.536],
    ['bomb', 'See polnud mina.', 8.5, 9.0, 0.83, 0.652, 0.83, 0.643],
    ['tv', 'Kõik on plaanipärane!', 9.02, 9.5, 0.456, 0.548, 0.456, 0.537],
    ['split', 'Vabandust, see on mu nõbu.', 10.62, 11.4, 0.261, 0.587, 0.26, 0.587],
    ['heavy', 'Telekat ei ole enam.', 11.5, 12.2, 0.742, 0.631, 0.74, 0.63],
    ['tv', 'On küll!', 12.62, 13.15, 0.457, 0.536, 0.457, 0.536],
    ['split', 'Kas homme tuleb kordus?', 13.3, 14.05, 0.263, 0.586, 0.261, 0.587]
  ]/*</LINES>*/;
  function ss(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  function mix(a, b, k) { return a + (b - a) * k; }
  function back(x) { x = Math.max(0, Math.min(1, x)) - 1; return 1 + 2.2 * x * x * x + 1.2 * x * x; }
  function lang() { return root.SlingI18n ? root.SlingI18n.lang : 'et'; }
  function vid(base, name, poster) {
    var v = document.createElement('video'); v.muted = true; v.defaultMuted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.setAttribute('aria-hidden', 'true'); v.preload = 'auto'; v.disablePictureInPicture = true; if (poster) v.poster = base + 'film/' + poster;
    [['mp4', 'video/mp4; codecs="avc1.64002a"'], ['webm', 'video/webm; codecs="vp9"']].forEach(function (q) { var s = document.createElement('source'); s.src = base + 'film/' + name + '.' + q[0]; s.type = q[1]; v.appendChild(s); });
    return v;
  }
  var ready = null;
  function preload(base) { if (!ready) { ready = { a: vid(base, 'finaal'), b: vid(base, 'lopp-' + lang()) }; ready.b.loop = true; ready.a.load(); ready.b.load(); } return ready; }
  function play(cv, o) {
    var x = cv.getContext('2d'), T = o.t, dead = false, raf = 0, t0 = 0, last = 0, W = 0, H = 0, D = 1, R = 30, nar = false, ended = false, endT = 0, endB = END, roomR = 0, roomB = 0, evn = 0, said = -1, aT = null, hidAt = 0, drew = false, pan = TVX, pv = 0, looped = false, fail = false, born = performance.now(), rmt = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var old = cv.parentNode.querySelector('.film'); if (old) old.remove();
    var V = preload(o.base), box = document.createElement('div'); ready = null; box.className = 'film'; box.innerHTML = '<div></div>'; var mv = box.firstChild; mv.appendChild(V.a); mv.appendChild(V.b); cv.parentNode.insertBefore(box, cv);
    function size() { var w = cv.clientWidth, h = cv.clientHeight, d = Math.min(2, root.devicePixelRatio || 1); if (w === W && h === H) return; W = w; H = h; D = d; cv.width = Math.round(w * d); cv.height = Math.round(h * d); nar = W < H * 0.8; R = Math.min(H * 0.085, W * 0.09); box.className = 'film' + (nar ? ' nar' : ''); }
    function say(txt, X, Y, k, side) {
      if (k <= 0.01) return; var fs = Math.max(14, Math.min(40, R * (nar ? 0.5 : 0.42))); x.font = fs + 'px "AK Display", Rubik, sans-serif'; var L = [txt], mg = 8, i;
      if (x.measureText(txt).width > (side ? fs * 10 : Math.min(W * 0.62, fs * 15))) { var ws = txt.split(' '), bestD = 1e9; for (i = 1; i < ws.length; i++) { var a0 = ws.slice(0, i).join(' '), b0 = ws.slice(i).join(' '), dd = Math.max(x.measureText(a0).width, x.measureText(b0).width) - (/[.?!]$/.test(a0) ? fs * 2 : 0); if (dd < bestD) { bestD = dd; L = [a0, b0]; } } }
      var w = Math.max.apply(null, L.map(function (q) { return x.measureText(q).width; })) + fs * 1.3, h = fs * (0.9 + 1.2 * L.length), bx = Math.max(mg, Math.min(W - w - mg, X - w / 2)); X = Math.max(bx + 20, Math.min(bx + w - 20, X)); x.save(); x.translate(X, Y); x.scale(k, k); x.translate(-X, -Y);
      if (side) { bx = X + 13; Y += h / 2 + 10; x.beginPath(); x.roundRect ? x.roundRect(bx, Y - h - 10, w, h, 12) : x.rect(bx, Y - h - 10, w, h); x.fillStyle = '#fff8e7'; x.strokeStyle = '#5a3423'; x.lineWidth = 2; x.stroke(); x.fill(); var my = Y - h / 2 - 10; x.beginPath(); x.moveTo(bx + 1, my - 8); x.lineTo(X, my); x.lineTo(bx + 1, my + 8); x.fill(); x.beginPath(); x.moveTo(bx, my - 8); x.lineTo(X, my); x.lineTo(bx, my + 8); x.stroke(); } else {
      x.beginPath(); x.roundRect ? x.roundRect(bx, Y - h - 10, w, h, 12) : x.rect(bx, Y - h - 10, w, h); x.fillStyle = '#fff8e7'; x.strokeStyle = '#5a3423'; x.lineWidth = 2; x.stroke(); x.fill(); x.beginPath(); x.moveTo(X - 8, Y - 11); x.lineTo(X, Y); x.lineTo(X + 8, Y - 11); x.fill(); x.beginPath(); x.moveTo(X - 8, Y - 10); x.lineTo(X, Y); x.lineTo(X + 8, Y - 10); x.stroke(); }
      x.fillStyle = '#8e2117'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (i = 0; i < L.length; i++) x.fillText(L[i], bx + w / 2, Y - h / 2 - 9 + (i - (L.length - 1) / 2) * fs * 1.2); x.restore(); x.textBaseline = 'alphabetic';
    }
    // kadreering: laial ekraanil täidab film kogu pildi ja lõpus nihkub teler kaardi kõrvale; püstisel ekraanil on film üleval ja kaamera sõidab rääkija juurde
    var fr = { x: 0, y: 0, w: 1, h: 1 };
    function frameAt(b, dt) {
      var k = ss(0, 1.5, endT), w, h, X, Y, i, want = TVX;
      if (nar) {
        var h1 = H * 0.76, h2 = Math.min(h1, (H - roomB) * 0.94); h = mix(h1, h2, k); w = h * AR; Y = mix(H * 0.07, Math.max(0, (H - roomB - h2) * 0.5), k);
        for (i = 0; i < LINES.length; i++) if (b > LINES[i][2] - 0.35 && b < LINES[i][3]) want = LINES[i][4] < 0.4 || LINES[i][4] > 0.65 ? mix(LINES[i][4], TVX, 0.3) : TVX;
        if (b > 9.3 && b < 10) want = 0.32; if (ended) want = TVX;
        var half = W / 2 / w; want = Math.max(half, Math.min(1 - half, want)); for (i = 0; i < 4; i++) { pv += ((want - pan) * 9 - pv * 6) * dt / 4; pan += pv * dt / 4; } X = W / 2 - pan * w;
      } else {
        var w0 = Math.max(W, H * AR), ct = (W - roomR) / 2, s = mix(1, Math.max(1, Math.min(MAXS, (W - ct) / ((1 - TVX) * w0))), k); w = w0 * s; h = w / AR; X = Math.max(W - w, Math.min(0, mix(W / 2, ct, k) - TVX * w)); Y = mix(-(h - H) * 0.5, Math.max(-(h - H) * 0.42, -h * 0.085), k);   // lõpus jääb flamingo pea pilti
      }
      fr.x = X; fr.y = Y; fr.w = w; fr.h = h; mv.style.transform = 'translate3d(' + X.toFixed(2) + 'px,' + Y.toFixed(2) + 'px,0) scale(' + (w / 1920).toFixed(5) + ')';
    }
    function snd(k, g) { if (o.audio) o.audio.play(k, g); }
    var EV = [[(2.3 - T0) / BAR, function () { snd('ui:main', 0.8); }], [7.52, function () { snd('fin:vile', 1); }], [8, function () { snd('blast', 1); snd('hit:tv', 1); snd('hit:stone', 0.9); }], [8.22, function () { snd('hit:crate', 0.35); }], [8.42, function () { snd('hit:ground', 0.4); }],
      [9.55, function () { snd('launch', 0.6); }], [10.05, function () { snd('hit:crate', 0.5); }], [10.12, function () { snd('launch', 0.7); }], [10.5, function () { snd('hit:crate', 1); snd('hit:tv', 0.35); }], [10.55, function () { snd('blast', 0.16); }], [10.95, function () { snd('blast', 0.14); }], [(TE + 0.35 - T0) / BAR, function () { snd('ui:main', 0.7); }]];
    function talk(b) {
      for (var i = 0, on = -1; i < LINES.length; i++) if (b >= LINES[i][2] && b < LINES[i][3]) on = i;
      if (on !== said) { said = on; if (on >= 0 && o.audio && o.audio.talk) o.audio.talk('fin', LINES[on][0] === 'tv' ? 'foe-5' : LINES[on][0], '', Math.min(1.6, (LINES[on][3] - LINES[on][2]) * BAR * 0.7), T(LINES[on][1])); }
      if (on < 0) { if (drew) { x.clearRect(0, 0, W, H); drew = false; } return; }
      var q = LINES[on], u = (b - q[2]) / (q[3] - q[2]); x.clearRect(0, 0, W, H); drew = true;
      say(T(q[1]), fr.x + mix(q[4], q[6], u) * fr.w, fr.y + mix(q[5], q[7], u) * fr.h, back(ss(q[2], q[2] + 0.13, b)) * (1 - ss(q[3] - 0.07, q[3], b)));
    }
    // film käib taktikella järgi: väike vahe silutakse kiirusega, suur vahe hüppega
    function slave(v, at) {
      if (v.readyState < 2) return; if (v.paused && !v.ended) { var p = v.play(); if (p && p.catch) p.catch(function () { fail = true; }); }
      var e = at - v.currentTime, a = Math.abs(e); if (v.seeking) return; if (a > 0.35 && v.seekable.length && v.seekable.end(v.seekable.length - 1) > at) { v.currentTime = at + 0.05; v.playbackRate = 1; } else { var r = a > 0.025 ? 1 + Math.max(-0.12, Math.min(0.25, e * 1.2)) : 1; if (Math.abs(v.playbackRate - r) > 0.01) v.playbackRate = r; }
    }
    function follow(now) {
      if (aT == null || !o.audio || !o.audio.time || o.audio.state() !== 'running') return; var e = (o.audio.time() - aT) - (now - t0) / 1000, a = Math.abs(e);
      if (a > 0.25) { t0 -= e * 1000; last = now; } else if (a > 0.03) t0 -= e * 60;
    }
    function vis() { var n = performance.now(); if (document.hidden) hidAt = n; else if (hidAt) { if (t0) { t0 += n - hidAt; last += n - hidAt; } else born += n - hidAt; hidAt = 0; } }
    document.addEventListener('visibilitychange', vis);
    function dots(now) { if (now - born < 700) return; x.clearRect(0, 0, W, H); drew = true; for (var i = 0; i < 3; i++) { x.globalAlpha = 0.35 + 0.5 * Math.max(0, Math.sin(now / 220 - i * 0.8)); x.fillStyle = '#fff8e7'; x.beginPath(); x.arc(W / 2 + (i - 1) * 22, H / 2, 6, 0, 7); x.fill(); } x.globalAlpha = 1; }
    function go(now) {   // film mängib: käivita kell ja muusika samal hetkel
      t0 = last = now; if (!rmt && o.audio && o.audio.ballet) { o.audio.ballet(true, T0, BEAT, o.base + 'snd/finaal.mp3'); if (o.audio.time && o.audio.state() !== 'none') aT = o.audio.time(); }
      x.clearRect(0, 0, W, H); drew = false; if (rmt) skip();
    }
    function frame(now) {
      if (dead) return; raf = root.requestAnimationFrame(frame); size();
      if (!t0) { frameAt(-1, 0); if (fail || now - born > LOAD) { still(now); return; } if (V.a.readyState >= 3 && !V.a.paused) go(now); else dots(now); return; }
      follow(now); var t = (now - t0) / 1000, dt = Math.min(0.05, Math.max(0, (now - last) / 1000)), b = (t - T0) / BAR; last = now; if (ended) endT += dt; frameAt(b, dt);
      if (t < TE && !looped) { slave(V.a, t); if (t > TE - 3 && V.b.readyState < 1) V.b.load(); }
      else if (!looped) { looped = true; var p = V.b.play(); if (p && p.catch) p.catch(function () {}); var show = function () { V.b.style.opacity = 1; setTimeout(function () { V.a.pause(); }, 120); }; if (V.b.requestVideoFrameCallback) V.b.requestVideoFrameCallback(show); else V.b.addEventListener('timeupdate', show, { once: true }); setTimeout(show, 1500); }
      while (evn < EV.length && b >= EV[evn][0]) { if (b < EV[evn][0] + 0.4) EV[evn][1](); evn++; }
      if (o.audio && o.audio.buzz && !ended) o.audio.buzz(b < 5.65 || b > 7.75 ? 0 : 0.6 * ss(5.65, 6.4, b) * (1 - ss(7.12, 7.7, b)), 1.15 - 0.12 * ss(6.2, 6.5, b) + 0.4 * ss(7.0, 7.3, b));
      talk(b); if (b > endB) end();
    }
    function still(now) { t0 = last = now - (TE + 5) * 1000; looped = true; evn = EV.length; V.b.poster = o.base + 'film/lopp.webp'; V.b.style.opacity = 1; endB = 0; }   // film ei tule (võrk, säästurežiim): lõpupilt ja kokkuvõte
    function end() { if (ended) return; ended = true; if (o.audio && o.audio.buzz) o.audio.buzz(0, 1); if (o.onEnd) o.onEnd(); }
    function skip() { if (ended || !t0) return; aT = null; if ((last - t0) / 1000 < TE + 0.2) { t0 = last - (TE + 0.2) * 1000; evn = EV.length - 1; if (o.audio && o.audio.ballet) o.audio.ballet(false); if (o.audio && o.audio.buzz) o.audio.buzz(0, 1); } endB = Math.min(endB, ((last - t0) / 1000 + 1.6 - T0) / BAR); }
    size(); frameAt(-1, 0); V.a.addEventListener('error', function () { fail = !t0; }, true); var p0 = V.a.play(); if (p0 && p0.catch) p0.catch(function () { if (!dead && !t0) fail = true; }); raf = root.requestAnimationFrame(frame);
    return { room: function (r, bt) { roomR = r; roomB = bt; }, stop: function () { dead = true; document.removeEventListener('visibilitychange', vis); root.cancelAnimationFrame(raf); [V.a, V.b].forEach(function (v) { v.pause(); }); box.remove(); if (o.audio && o.audio.ballet) { o.audio.ballet(false); o.audio.buzz(0, 1); } }, skip: skip, get ended() { return ended; }, get time() { return t0 ? (last - t0) / 1000 : 0; }, get film() { return V; }, seek: function (b) { aT = null; t0 = last - (T0 + BAR * b) * 1000; } };
  }
  root.SlingFinale = { play: play, preload: preload };
})(typeof window !== 'undefined' ? window : globalThis);
