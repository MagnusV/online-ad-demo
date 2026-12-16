/**
 * AdModules.BubbleThemeJaatis: jäätisekohviku kujundus mullilaskjale.
 * create({ base }) -> { ready, drawBubble, drawAim, drawBack, drawShooter }. Pildid: assets/mangud/jaatis-*.webp.
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const TILE = 192;
  const FILL = 192 / 178;   // kuul võtab pildist 178 px, ülejäänu on tükkide jaoks
  const DOTS = ['#f5e7c2', '#eb9a9c', '#b9bd85', '#7a4a33', '#94739c'];

  function load(src) {
    const img = new Image();
    img.decoding = 'async';
    const done = new Promise(function (resolve) { img.onload = img.onerror = resolve; });
    img.src = src;
    return { img: img, done: done };
  }

  function create(options) {
    const base = (options && options.base) || 'assets/mangud/';
    const balls = load(base + 'jaatis-kuulid.webp');
    const cone = load(base + 'jaatis-vahvel.webp');
    const steel = load(base + 'jaatis-teras.webp');
    const ok = function (a) { return a.img.complete && a.img.naturalWidth > 0; };

    // Kuulid skaleeritakse üks kord õigesse suurusesse: iga kaadri joonistamine on siis odav
    let cache = null;
    let cacheKey = '';
    function sprites(px) {
      const key = String(px);
      if (cacheKey === key) return cache;
      cache = document.createElement('canvas');
      cache.width = px * 5;
      cache.height = px * 2;
      const c = cache.getContext('2d');
      c.imageSmoothingQuality = 'high';
      c.drawImage(balls.img, 0, 0, cache.width, cache.height);
      cacheKey = key;
      return cache;
    }

    function drawBubble(ctx, kind, x, y, r, state) {
      const st = state || {};
      const alpha = st.alpha == null ? 1 : st.alpha;
      const size = 2 * r * FILL * (st.scale || 1);
      ctx.save();
      ctx.globalAlpha *= alpha;
      if (!ok(balls)) {
        ctx.fillStyle = DOTS[kind - 1];
        ctx.beginPath();
        ctx.arc(x, y, size / 2 / FILL, 0, 7);
        ctx.fill();
      } else {
        const scale = Math.abs(ctx.getTransform().a) || 1;
        const px = Math.max(16, Math.round(2 * r * FILL * scale));
        const s = sprites(px);
        const v = (st.col || 0) % 2;
        if (st.rotation) {
          ctx.translate(x, y);
          ctx.rotate(st.rotation);
          ctx.drawImage(s, (kind - 1) * px, v * px, px, px, -size / 2, -size / 2, size, size);
        } else {
          ctx.drawImage(s, (kind - 1) * px, v * px, px, px, x - size / 2, y - size / 2, size, size);
        }
      }
      ctx.restore();
    }

    // Sihtimisjoon: hõrenevad valged täpid ja maandumiskoha rõngas
    function drawAim(ctx, points) {
      if (!points || points.length < 2) return;
      const step = 17;
      let left = step;
      let n = 0;
      ctx.save();
      ctx.fillStyle = '#fff';
      ctx.shadowColor = 'rgba(30, 45, 52, .55)';
      ctx.shadowBlur = 3;
      for (let i = 1; i < points.length; i += 1) {
        const a = points[i - 1];
        const b = points[i];
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        let d = left;
        while (d < len) {
          const t = d / len;
          ctx.globalAlpha = Math.max(.35, 1 - n * .022);
          ctx.beginPath();
          ctx.arc(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, 2.6, 0, 7);
          ctx.fill();
          d += step;
          n += 1;
        }
        left = d - len;
      }
      ctx.restore();
    }

    // Punktiir näitab, kust alates on vann täis
    function drawBack(ctx, w, h) {
      if (ok(steel)) {
        const s = Math.max(w, h);
        ctx.drawImage(steel.img, (w - s) / 2, 0, s, s);
      } else {
        ctx.fillStyle = '#7f8f96';
        ctx.fillRect(0, 0, w, h);
      }
      // vanni servad
      const g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, 'rgba(20, 32, 38, .42)');
      g.addColorStop(.06, 'rgba(20, 32, 38, 0)');
      g.addColorStop(.94, 'rgba(20, 32, 38, 0)');
      g.addColorStop(1, 'rgba(20, 32, 38, .42)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      const E = AdModules.BubbleEngine;
      if (E) {
        const y = (E.RADIUS + (E.LOSE_ROW - .5) * E.ROW_H) * w / E.BOARD_W;
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, .6)';
        ctx.lineWidth = 2;
        ctx.setLineDash([3, 8]);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(8, y);
        ctx.lineTo(w - 8, y);
        ctx.stroke();
        ctx.restore();
      }
    }

    function drawShooter(ctx, x, y, angle, kind, nextKind, r, nx, ny) {
      const R = r || 22;
      if (nextKind) drawBubble(ctx, nextKind, x + nx, y + ny, R * .72, { col: 1 });
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle || 0);
      if (kind) drawBubble(ctx, kind, 0, 0, R, {});
      // vahvel on ees: kuuli alumine äär jääb serva taha
      if (ok(cone)) {
        const cw = R * 2.2;
        ctx.shadowColor = 'rgba(15, 25, 30, .4)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 5;
        ctx.drawImage(cone.img, -cw / 2, R * .46, cw, cw * 480 / 280);
      }
      ctx.restore();
    }

    return {
      ready: Promise.all([balls.done, cone.done, steel.done]),
      drawBubble: drawBubble,
      drawAim: drawAim,
      drawBack: drawBack,
      drawShooter: drawShooter
    };
  }

  AdModules.BubbleThemeJaatis = Object.freeze({ create: create });
})(window);
