/**
 * AdModules.MatchThemeKomm: maalitud kommid heledal laual mängule "Kolm ritta".
 * create({ base, sheet }) -> { ready, sheetUrl, drawBack, drawCell, drawPiece, drawEffect }.
 * Pilt kolm-maal.webp: 4 veergu (tavaline, h, v, pomm) x 9 rida: liigid 1..6, siis vahvel, hele ruut, kuldpaber ja tume ruut, siis lagrits (7) ja hapu mari (8).
 * Kliendi oma pilt: opts.sheet või aadressis ?klient=1 (fail assets/klient/kolm-ritta.webp, avalikku reposse ei lähe).
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const TINT = ['#fff', '#ff4a55', '#4d7dff', '#ff5fa6', '#ffb52e', '#ff7a1c', '#86cf3a', '#2a2228', '#9a35c4'];
  const DROP = ['', '', '', '', '#eda51f', '#f07a1a', '#7fae2c', '', '#9a35c4'];
  const COL = { h: 1, v: 2, bomb: 3 };

  function wantsClient() {
    try { if (new URLSearchParams(window.location.search).get('klient')) return true; } catch (_) {}
    try { return Boolean(new URLSearchParams(window.top.location.search).get('klient')); } catch (_) { return false; }
  }

  function create(options) {
    const opt = options || {};
    const common = (opt.base || 'assets/mangud/') + 'kolm-maal.webp';
    const own = opt.sheet || (wantsClient() ? 'assets/klient/kolm-ritta.webp' : '');
    const abs = function (url) { try { return new URL(url, document.baseURI).href; } catch (_) { return url; } };
    const img = new Image();
    const api = { sheetUrl: abs(own || common) };
    api.ready = new Promise(function (resolve) {
      img.onload = function () { resolve(api.sheetUrl); };
      img.onerror = function () {
        // Kliendi pilti pole: kasuta tavalist
        if (api.sheetUrl === abs(common)) { resolve(api.sheetUrl); return; }
        api.sheetUrl = abs(common);
        img.src = api.sheetUrl;
      };
    });
    img.src = api.sheetUrl;

    // Pilt skaleeritakse üks kord täpselt ruudu suuruseks
    let cache = null;
    let cachePx = 0;
    function sheet(px) {
      if (cachePx === px) return cache;
      cache = document.createElement('canvas');
      cache.width = px * 4;
      cache.height = px * 9;
      const c = cache.getContext('2d');
      c.imageSmoothingQuality = 'high';
      c.drawImage(img, 0, 0, cache.width, cache.height);
      cachePx = px;
      return cache;
    }

    function tile(ctx, col, row, x, y, size) {
      if (!img.naturalWidth) return false;
      const px = Math.max(8, Math.round(size * (Math.abs(ctx._mtScale) || 1)));
      ctx.drawImage(sheet(px), col * px, row * px, px, px, x, y, size, size);
      return true;
    }

    // Painutatud pilt: read nihkuvad eraldi, alumine serv jääb paigale. Read on täispikslites, et vahesid ei tekiks.
    let scratch = null;
    function bent(ctx, col, row, size, bend, bulge) {
      if (!img.naturalWidth) return false;
      const px = Math.max(8, Math.round(size * (Math.abs(ctx._mtScale) || 1)));
      const W = Math.ceil(px * 1.8);
      if (!scratch) scratch = document.createElement('canvas');
      if (scratch.width !== W || scratch.height !== px) { scratch.width = W; scratch.height = px; }
      const g = scratch.getContext('2d');
      g.clearRect(0, 0, W, px);
      const src = sheet(px);
      // Nii palju ridu, et naaberrea nihe jääb alla piksli
      const rows = Math.min(90, Math.max(6, (Math.abs(bend) * 1.5 + Math.abs(bulge) * 2) * px / .7));
      const step = Math.max(1, Math.ceil(px / rows));
      for (let y = 0; y < px; y += step) {
        const h = Math.min(step, px - y);
        const u = Math.max(0, Math.min(1, 0.86 - (y + h / 2) / px)) / 0.72;
        const w = px * (1 + bulge * Math.sin(u * Math.PI * 1.5));
        g.drawImage(src, col * px, row * px + y, px, h, (W - w) / 2 + bend * px * Math.pow(u, 1.6), y, w, h);
      }
      const k = size / px;
      ctx.drawImage(scratch, -W * k / 2, -size / 2, W * k, size);
      return true;
    }

    function drawBack(ctx, w, h, box) {
      ctx.clearRect(0, 0, w, h);
      ctx._mtScale = ctx.getTransform().a;
      const p = Math.max(4, Math.min(box.size * .12, box.y - 1));
      ctx.save();
      ctx.shadowColor = 'rgba(0, 6, 24, .6)';
      ctx.shadowBlur = p * 2;
      ctx.shadowOffsetY = p;
      ctx.fillStyle = '#c8963e';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(box.x - p, box.y - p, box.cols * box.size + p * 2, box.rows * box.size + p * 2, p * 1.6);
      else ctx.rect(box.x - p, box.y - p, box.cols * box.size + p * 2, box.rows * box.size + p * 2);
      ctx.fill();
      ctx.restore();
      // Kuldse serva sees on tumedam joon
      const q = p - Math.max(2, p * .28);
      ctx.fillStyle = '#8a5d2b';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(box.x - q, box.y - q, box.cols * box.size + q * 2, box.rows * box.size + q * 2, q * 1.5);
      else ctx.rect(box.x - q, box.y - q, box.cols * box.size + q * 2, box.rows * box.size + q * 2);
      ctx.fill();
    }

    function drawCell(ctx, x, y, size, info) {
      const h = size / 2;
      const dark = (info.r + info.c) % 2 === 1;
      if (!tile(ctx, dark ? 3 : 1, 6, x - h, y - h, size)) {
        ctx.fillStyle = dark ? '#dcbc91' : '#eedbb8';
        ctx.fillRect(x - h + 1, y - h + 1, size - 2, size - 2);
      }
      if (info.jelly > 0) tile(ctx, 2, 6, x - h, y - h, size);
    }

    function drawPiece(ctx, kind, type, x, y, size, state) {
      const st = state || {};
      ctx.save();
      if (st.alpha != null) ctx.globalAlpha *= st.alpha;
      ctx.translate(x, y);
      if (st.selected || st.hint) {
        const g = ctx.createRadialGradient(0, 0, size * .12, 0, 0, size * .62);
        g.addColorStop(0, 'rgba(255, 186, 40, ' + (st.selected ? .95 : .65) + ')');
        g.addColorStop(1, 'rgba(255, 170, 30, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(-size * .62, -size * .62, size * 1.24, size * 1.24);
      }
      if (st.rotation) ctx.rotate(st.rotation);
      if (st.scale != null) ctx.scale(st.scale, st.scale);
      const rainbow = type === 'rainbow';
      const s = size * .98;
      const col = rainbow ? 0 : COL[type] || 0;
      const row = rainbow ? 6 : kind > 6 ? kind : kind - 1;
      if (st.sq) {
        // Ruumala jääb samaks: kõrgemaks venides läheb komm kitsamaks. Tugipunkt on kommi all.
        const sy = Math.max(.35, 1 + st.sq);
        ctx.translate(0, s * .36);
        ctx.scale(1 / Math.sqrt(sy), sy);
        ctx.translate(0, -s * .36);
      }
      const soft = Math.abs(st.bend || 0) > .004 || Math.abs(st.bulge || 0) > .006;
      if (!(soft ? bent(ctx, col, row, s, st.bend || 0, st.bulge || 0) : tile(ctx, col, row, -s / 2, -s / 2, s))) {
        ctx.fillStyle = TINT[kind] || '#fff';
        ctx.beginPath();
        ctx.arc(0, 0, s * .36, 0, 7);
        ctx.fill();
      }
      ctx.restore();
    }

    /* Kommist numbrid: iga märk on glasuuritud komm, mis hüppab eraldi välja. Pilt joonistatakse üks kord ja jääb meelde. */
    const CANDY = [
      ['#ffe9a8', '#f0b63c', '#8a5208'], ['#ff8d8d', '#dd2433', '#7d0c18'], ['#7fb0ff', '#2458c9', '#0d2463'],
      ['#ffd3e2', '#ee7fa9', '#8d2d55'], ['#ffe27a', '#f0a21a', '#8a4c04'], ['#ffc07a', '#f2731a', '#8c3404'], ['#d3ee7c', '#7fb22a', '#38590c'],
      ['#8d8494', '#2d2630', '#120d14'], ['#e3a4f5', '#9a35c4', '#4c1168']
    ];
    const glyphs = Object.create(null);
    function glyph(ch, px, kind) {
      const key = ch + '|' + px + '|' + kind;
      if (glyphs[key]) return glyphs[key];
      const pad = Math.ceil(px * .3);
      const can = document.createElement('canvas');
      let g = can.getContext('2d');
      const font = '800 ' + px + 'px Gabarito, sans-serif';
      g.font = font;
      const w = Math.ceil(g.measureText(ch).width);
      can.width = w + pad * 2;
      can.height = Math.ceil(px * 1.1) + pad * 2;
      g = can.getContext('2d');
      const x = pad;
      const y = pad + px * .9;
      const col = CANDY[kind] || CANDY[0];
      const set = function (c) { c.font = font; c.lineJoin = 'round'; c.textBaseline = 'alphabetic'; };
      // Märgi keha omal lõuendil, et läige ja triibud jääksid selle sisse
      const body = document.createElement('canvas');
      body.width = can.width;
      body.height = can.height;
      const b = body.getContext('2d');
      set(b);
      const grad = b.createLinearGradient(0, y - px * .75, 0, y + px * .08);
      grad.addColorStop(0, col[0]);
      grad.addColorStop(.55, col[1]);
      grad.addColorStop(1, col[1]);
      b.strokeStyle = grad;
      b.fillStyle = grad;
      b.lineWidth = px * .13;
      b.strokeText(ch, x, y);
      b.fillText(ch, x, y);
      b.globalCompositeOperation = 'source-atop';
      if (kind === 1) {
        // Piparmünt: valged kaldtriibud
        b.fillStyle = 'rgba(255, 235, 228, .5)';
        for (let i = -3; i < 9; i += 1) {
          b.beginPath();
          b.moveTo(i * px * .3, 0);
          b.lineTo(i * px * .3 + px * .1, 0);
          b.lineTo(i * px * .3 + px * .1 - px * .6, body.height);
          b.lineTo(i * px * .3 - px * .6, body.height);
          b.fill();
        }
      }
      // Alumine vari ja ülemine läige annavad ümara kuju
      const low = b.createLinearGradient(0, y - px * .3, 0, y + px * .08);
      low.addColorStop(0, 'rgba(0, 0, 0, 0)');
      low.addColorStop(1, col[2] + '88');
      b.fillStyle = low;
      b.fillRect(0, 0, body.width, body.height);
      // Läige: valge sirp märgi ülemisel vasakul serval
      const shine = document.createElement('canvas');
      shine.width = can.width;
      shine.height = can.height;
      const h = shine.getContext('2d');
      set(h);
      h.fillStyle = h.strokeStyle = '#fff';
      h.lineWidth = px * .05;
      h.strokeText(ch, x, y);
      h.fillText(ch, x, y);
      h.globalCompositeOperation = 'destination-out';
      h.lineWidth = px * .06;
      h.strokeText(ch, x + px * .035, y + px * .06);
      h.fillText(ch, x + px * .035, y + px * .06);
      b.globalAlpha = .85;
      b.drawImage(shine, 0, 0);
      b.globalAlpha = 1;
      // Tume glasuuriserv ja hele äär, et number paistaks igal taustal
      set(g);
      g.shadowColor = 'rgba(40, 20, 0, .45)';
      g.shadowBlur = px * .1;
      g.shadowOffsetY = px * .06;
      g.strokeStyle = '#fffaf0';
      g.lineWidth = px * .34;
      g.strokeText(ch, x, y);
      g.shadowColor = 'transparent';
      g.strokeStyle = col[2];
      g.lineWidth = px * .21;
      g.strokeText(ch, x, y);
      g.drawImage(body, 0, 0);
      glyphs[key] = { can: can, w: w, pad: pad };
      return glyphs[key];
    }

    function drawNumber(ctx, text, x, y, size, t, kind, still) {
      const k = Math.abs(ctx._mtScale) || 1;
      const px = Math.max(10, Math.round(size * k));
      const list = String(text).split('').map(function (ch) { return ch === ' ' ? null : glyph(ch, px, kind || 0); });
      const gap = px * .2;
      const widths = list.map(function (q) { return q ? q.w + gap : px * .22; });
      let at = x - widths.reduce(function (a, b) { return a + b; }, 0) / k / 2;
      ctx.save();
      ctx.globalAlpha *= t < .72 ? 1 : Math.max(0, (1 - t) / .28);
      list.forEach(function (q, i) {
        if (q) {
          const a = still ? 1 : Math.max(0, Math.min(1, (t - i * .035) / .2));
          // Väike ülehüpe: komm tuleb välja, paisub ja jääb paigale
          const sc = still ? 1 : a <= 0 ? 0 : 1 + 2.2 * Math.pow(a - 1, 3) + 1.2 * Math.pow(a - 1, 2);
          if (sc > 0) {
            ctx.save();
            ctx.translate(at + q.w / k / 2, y);
            ctx.rotate(still ? 0 : (i % 2 ? 1 : -1) * .07 * (1 - a * .4));
            ctx.scale(sc / k, sc / k);
            ctx.drawImage(q.can, -q.can.width / 2, -q.can.height / 2);
            ctx.restore();
          }
        }
        at += widths[i] / k;
      });
      ctx.restore();
    }

    function beam(ctx, x, y, len, thick, vertical) {
      ctx.save();
      ctx.translate(x, y);
      if (vertical) ctx.rotate(Math.PI / 2);
      const g = ctx.createLinearGradient(0, -thick, 0, thick);
      g.addColorStop(0, 'rgba(255, 210, 90, 0)');
      g.addColorStop(.5, 'rgba(255, 253, 240, .98)');
      g.addColorStop(1, 'rgba(255, 210, 90, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-len, 0);
      ctx.quadraticCurveTo(0, -thick * 2, len, 0);
      ctx.quadraticCurveTo(0, thick * 2, -len, 0);
      ctx.fill();
      ctx.restore();
    }

    // Iga komm laguneb omamoodi: kummikomm tilkadeks, piparmünt kildudeks, šokolaad tükkideks ja paberiks
    function drops(ctx, x, y, size, p, kind) {
      const jelly = kind >= 4 && kind !== 7;
      const n = jelly ? 11 : 10;
      const seed = x * .7 + y * .3;
      const rnd = function (i) { const v = Math.sin(seed + i * 12.9898) * 43758.5453; return v - Math.floor(v); };
      const fade = p < .55 ? 1 : 1 - (p - .55) / .45;
      const out = 1 - Math.pow(1 - p, 2.4);
      if (jelly && p < .5) {
        // Laiali vajuv ring
        ctx.save();
        ctx.globalAlpha *= (1 - p / .5) * .5;
        ctx.strokeStyle = DROP[kind];
        ctx.lineWidth = size * .12 * (1 - p / .5);
        ctx.beginPath();
        ctx.ellipse(x, y + size * .1, size * (.2 + out * .5), size * (.16 + out * .38), 0, 0, 7);
        ctx.stroke();
        ctx.restore();
      }
      for (let i = 0; i < n; i += 1) {
        const a = i / n * 6.283 + rnd(i) * .9;
        const d = size * (.16 + out * (.35 + rnd(i + 20) * .55));
        const px = x + Math.cos(a) * d;
        const py = y + Math.sin(a) * d * .85 - size * .25 * Math.sin(Math.min(1, p * 1.6) * Math.PI) + size * 1.15 * p * p;
        const s = size * (.045 + rnd(i + 40) * .06) * (1 - p * .45) * Math.min(1, .25 + p * 5);
        if (kind === 4 && i < 5 && p < .7) {
          // Karamell venib niidiks kommi kohast tilgani
          ctx.save();
          ctx.strokeStyle = DROP[4];
          ctx.lineCap = 'round';
          ctx.lineWidth = Math.max(.6, s * .9 * (1 - p / .7));
          ctx.globalAlpha *= fade * .8;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo((x + px) / 2, (y + py) / 2 + size * .14 * p, px, py);
          ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        ctx.globalAlpha *= fade;
        ctx.translate(px, py);
        if (jelly) {
          // Tilk venib lennu suunas ja läigib
          ctx.rotate(a);
          const st = 1 + (1 - p) * .55;
          ctx.fillStyle = kind === 8 && i % 3 === 0 ? '#fff4fb' : DROP[kind];
          ctx.globalAlpha *= .92;
          ctx.beginPath();
          ctx.ellipse(0, 0, s * st, s / Math.sqrt(st), 0, 0, 7);
          ctx.fill();
          ctx.fillStyle = 'rgba(255, 255, 255, .75)';
          ctx.beginPath();
          ctx.arc(-s * .3, -s * .28, s * .24, 0, 7);
          ctx.fill();
        } else {
          ctx.rotate(a + p * (4 + rnd(i + 60) * 7) * (i % 2 ? 1 : -1));
          const paper = (kind === 2 || kind === 3) && i % 2 === 0;
          ctx.fillStyle = kind === 0 ? (i % 2 ? '#f2c230' : '#fff1a8') : kind === 1 ? (i % 2 ? '#fff8ee' : '#d8202c') : paper ? (kind === 2 ? '#2d5fc4' : '#f0a3c0') : kind === 3 ? '#c98a4b' : kind === 7 ? (i % 3 ? '#1e1a20' : '#f4f0ea') : '#6b3a1c';
          if (paper) {
            // Paberiribad keerlevad õhus
            ctx.scale(1, .35 + .65 * Math.abs(Math.cos(p * 9 + i)));
            ctx.fillRect(-s * 1.5, -s * .6, s * 3, s * 1.2);
            ctx.fillStyle = 'rgba(255, 255, 255, .45)';
            ctx.fillRect(-s * 1.5, -s * .6, s * 3, s * .35);
          } else {
            ctx.beginPath();
            ctx.moveTo(-s, -s * .5);
            ctx.lineTo(s * .7, -s * .9);
            ctx.lineTo(s, s * .6);
            ctx.lineTo(-s * .5, s * .8);
            ctx.fill();
          }
        }
        ctx.restore();
      }
      if (kind === 7 && p < .8) {
        // Lagritsarull keerab end lahti
        const k = size * (.014 + .05 * out);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p * 5);
        ctx.globalAlpha *= (1 - p / .8) * .9;
        ctx.strokeStyle = '#1e1a20';
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(.8, size * .075 * (1 - p * .6));
        ctx.beginPath();
        for (let a = .4; a < 12.5 * (.55 + .45 * out); a += .25) ctx.lineTo(Math.cos(a) * k * a, Math.sin(a) * k * a);
        ctx.stroke();
        ctx.restore();
      }
      if (kind === 8 || kind === 0) {
        // Suhkrukristallid ja kuldsära vilguvad laiali
        for (let i = 0; i < 9; i += 1) {
          const a = rnd(i + 80) * 6.283;
          const d = size * (.2 + out * (.25 + rnd(i + 90) * .5));
          const tw = .5 + .5 * Math.sin(p * 15 + i * 2.1);
          const r = size * (.035 + rnd(i + 100) * .045) * (1 - p * .5);
          ctx.save();
          ctx.translate(x + Math.cos(a) * d, y + Math.sin(a) * d * .9 - size * .12 * Math.sin(Math.min(1, p * 1.5) * Math.PI));
          ctx.globalAlpha *= fade * tw;
          ctx.fillStyle = kind === 0 ? '#fff4b8' : '#ffffff';
          ctx.beginPath();
          ctx.moveTo(0, -r * 2.2); ctx.lineTo(r * .5, 0); ctx.lineTo(0, r * 2.2); ctx.lineTo(-r * .5, 0);
          ctx.moveTo(-r * 2.2, 0); ctx.lineTo(0, r * .5); ctx.lineTo(r * 2.2, 0); ctx.lineTo(0, -r * .5);
          ctx.fill();
          ctx.restore();
        }
      }
    }

    function drawEffect(ctx, name, x, y, size, t, data) {
      const p = Math.max(0, Math.min(1, t));
      ctx.save();
      if (name === 'pop') {
        drops(ctx, x, y, size, p, (data && data.kind) || 0);
      } else if (name === 'line-h' || name === 'line-v') {
        ctx.globalAlpha *= 1 - p * p;
        beam(ctx, x, y, size * 9 * Math.min(1, .2 + p * 1.6), size * (.5 - p * .3), name === 'line-v');
      } else if (name === 'bomb') {
        const r = size * (data && data.big ? 2.7 : 1.75) * (1 - Math.pow(1 - p, 3));
        const g = ctx.createRadialGradient(x, y, r * .35, x, y, Math.max(1, r));
        g.addColorStop(0, 'rgba(255, 250, 225, 0)');
        g.addColorStop(.72, 'rgba(255, 221, 120, .75)');
        g.addColorStop(1, 'rgba(255, 160, 40, 0)');
        ctx.globalAlpha *= 1 - p;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1, r), 0, 7);
        ctx.fill();
      } else if (name === 'rainbow') {
        ctx.globalAlpha *= 1 - p;
        ctx.lineWidth = size * .13;
        for (let i = 1; i < 7; i += 1) {
          ctx.strokeStyle = TINT[i];
          ctx.beginPath();
          ctx.arc(x, y, size * (.2 + i * .13 + p * 3.4), 0, 7);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    return Object.assign(api, { drawBack: drawBack, drawCell: drawCell, drawPiece: drawPiece, drawEffect: drawEffect, drawNumber: drawNumber });
  }

  AdModules.MatchThemeKomm = Object.freeze({ create: create });
})(window);
