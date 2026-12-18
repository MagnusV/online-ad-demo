/**
 * AdModules.MatchThemeKomm: maalitud kommid heledal laual mängule "Kolm ritta".
 * create({ base, sheet }) -> { ready, sheetUrl, drawBack, drawCell, drawPiece, drawEffect }.
 * Pilt kolm-maal.webp: 4 veergu (tavaline, h, v, pomm) x 6 liiki, viimases reas vahvel, hele ruut, kuldpaber ja tume ruut.
 * Kliendi oma pilt: opts.sheet või aadressis ?klient=1 (fail assets/klient/kolm-ritta.webp, avalikku reposse ei lähe).
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const TINT = ['#fff', '#ff4a55', '#4d7dff', '#ff5fa6', '#ffb52e', '#ff7a1c', '#86cf3a'];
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
      cache.height = px * 7;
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
      if (!tile(ctx, rainbow ? 0 : COL[type] || 0, rainbow ? 6 : kind - 1, -s / 2, -s / 2, s)) {
        ctx.fillStyle = TINT[kind] || '#fff';
        ctx.beginPath();
        ctx.arc(0, 0, s * .36, 0, 7);
        ctx.fill();
      }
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

    function drawEffect(ctx, name, x, y, size, t, data) {
      const p = Math.max(0, Math.min(1, t));
      ctx.save();
      if (name === 'pop') {
        // Kommipuru lendab laiali, suund sõltub ainult ruudust
        ctx.fillStyle = TINT[(data && data.kind) || 0];
        ctx.globalAlpha *= 1 - p * p;
        for (let i = 0; i < 9; i += 1) {
          const a = i * 2.4 + x * .7 + y * .3;
          const d = size * (.18 + (i % 3) * .10 + p * (.42 + (i % 4) * .12));
          const s = size * (.055 + (i % 3) * .022) * (1 - p * .6);
          ctx.save();
          ctx.translate(x + Math.cos(a) * d, y + Math.sin(a) * d + size * .5 * p * p);
          ctx.rotate(a + p * 4);
          ctx.fillRect(-s, -s * .7, s * 2, s * 1.4);
          ctx.restore();
        }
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

    return Object.assign(api, { drawBack: drawBack, drawCell: drawCell, drawPiece: drawPiece, drawEffect: drawEffect });
  }

  AdModules.MatchThemeKomm = Object.freeze({ create: create });
})(window);
