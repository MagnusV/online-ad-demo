/**
 * AdModules.ScratchCardGame — 3D realistlik "Kraabi ja ava" loteriipilet.
 *
 * Funktsionaalsus:
 * - 3D nurga all füüsiline pilet (perforeeritud konts, sälkudega servad, seerianumber, 3D sügavus)
 * - Vedrufüüsika: kraapimisel pilet reageerib survele, kaldub ja lükkab kergelt tagasi (-Z)
 * - Sujuv ja ehtne kraapimine (kuldne münt + orgaaniline kraapimispintsel + 3D koordinaadiprojektsioon)
 * - Kerged langevad fooliumiosakesed (foil flakes) ainult värske fooliumi kraapimisel (60 fps FX canvas)
 * - 60 fps katvuse arvutus madala resolutsiooniga maskil (64×40) + automaatne avanemine lävendil (55%)
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core || {
    escapeHtml: function (v) {
      return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    },
    clamp: function (v, min, max) { return Math.max(min, Math.min(max, v)); },
    resolveContainer: function (t) {
      if (!t) return null;
      return typeof t === 'string' ? document.querySelector(t) : (t instanceof Element ? t : null);
    },
    emit: function (el, name, detail, cb) {
      if (typeof cb === 'function') cb(detail);
      if (el && el.dispatchEvent) el.dispatchEvent(new CustomEvent('ad-mod:' + name, { detail: detail, bubbles: true }));
    },
    prefersReducedMotion: function () {
      return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }
  };

  const DEFAULT_PRIZES = Object.freeze([
    {
      label: '-20% sooduskood',
      prize: '-20% sooduskood: VIP20',
      code: 'VIP20',
      note: 'Kehtib kogu e-poe valikule kuni nädala lõpuni.',
      weight: 45
    },
    {
      label: 'Tasuta kohv ja saiake',
      prize: 'Tasuta kohv ja saiake',
      code: 'KOHV2026',
      note: 'Lunastatav kõigis kampaania kohvikutes üle Eesti.',
      weight: 35
    },
    {
      label: 'Loosipilet peavõidule',
      prize: 'Loosipilet peavõidule',
      code: 'PEAVOIT',
      note: 'Osaled Weekend SPA-paketi peaauhinna loosis!',
      weight: 20,
      isGrandPrize: true
    }
  ]);

  const MASK_W = 64;
  const MASK_H = 40;
  const FOIL_FLAKE_COLORS = Object.freeze([
    '#71717a', '#52525b', '#a1a1aa', '#3f3f46', '#64748b', '#94a3b8'
  ]);
  const BURST_COLORS = Object.freeze([
    '#fef08a', '#facc15', '#f59e0b', '#c084fc', '#ffffff', '#38bdf8'
  ]);

  function pickWeightedPrize(prizes) {
    let total = 0;
    for (let i = 0; i < prizes.length; i += 1) {
      total += Math.max(0, Number(prizes[i].weight) || 1);
    }
    let roll = Math.random() * total;
    for (let i = 0; i < prizes.length; i += 1) {
      roll -= Math.max(0, Number(prizes[i].weight) || 1);
      if (roll <= 0) return prizes[i];
    }
    return prizes[0];
  }

  function makeTicketSerial() {
    return 'NO ' + String(100000 + Math.floor(Math.random() * 899999));
  }

  function mount(target, options) {
    const container = Core.resolveContainer(target);
    if (!container) return null;

    const opts = options || {};
    const brushRadius = Math.max(12, Number(opts.brushRadius) || 26);
    const revealThreshold = Core.clamp(Number(opts.revealThreshold) || 0.55, 0.15, 0.95);
    const prizes = Array.isArray(opts.prizes) && opts.prizes.length ? opts.prizes : DEFAULT_PRIZES;
    const coverTitle = opts.coverTitle || 'KRAABI SIIT';
    const coverPrompt = opts.coverPrompt || 'Kraabi hiire või näpuga, et avada auhind';
    const ctaText = opts.ctaText || 'Lunasta auhind / Saada kood e-postile →';
    const showFooterActions = opts.showFooterActions !== false;

    const rootEl = document.createElement('div');
    rootEl.className = 'ad-scratch-root';

    if (opts.theme && typeof opts.theme === 'object') {
      if (opts.theme.accent) rootEl.style.setProperty('--ad-scratch-accent', opts.theme.accent);
      if (opts.theme.primary) rootEl.style.setProperty('--ad-scratch-primary', opts.theme.primary);
    }

    let currentPrize = pickWeightedPrize(prizes);
    let ticketSerial = makeTicketSerial();
    let unlocked = false;
    let fullyCleared = false;
    let isDrawing = false;
    let scratchedRatio = 0;
    let lastPoint = null;
    let midPoint = null;
    let lastEvalTs = 0;
    let flakeCarryDist = 0;
    let resizeObserver = null;
    let destroyed = false;

    // 3D pileti vedrufüüsika olek (puhkeolekus nurga all, kraapimisel lükkab tagasi)
    const REST_RX = 9;
    const REST_RY = -7;
    const REST_RZ = -1.2;
    const spring = {
      rx: REST_RX, ry: REST_RY, rz: REST_RZ, tz: 0,
      vrx: 0, vry: 0, vrz: 0, vtz: 0,
      trx: REST_RX, tryy: REST_RY, trz: REST_RZ, ttz: 0,
      glossX: 30, glossY: 20
    };

    // Langevad fooliumipuru ja võidusära osakesed
    let particles = [];
    let animRafId = null;
    let lastAnimTs = 0;

    // Madala resolutsiooniga mask 60 fps katvuse ja värske fooliumi kontrolliks
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = MASK_W;
    maskCanvas.height = MASK_H;
    const maskCtx = maskCanvas.getContext('2d', { willReadFrequently: true });
    let maskAlphaGrid = new Uint8Array(MASK_W * MASK_H);

    let stageEl = null;
    let ticket3dEl = null;
    let ticketEl = null;
    let windowEl = null;
    let canvasEl = null;
    let ctx = null;
    let fxCanvasEl = null;
    let fxCtx = null;
    let coinEl = null;
    let pctEl = null;
    let fillEl = null;
    let hintEl = null;
    let footerEl = null;
    let canvasCssW = 280;
    let canvasCssH = 138;
    let fxCssW = 360;
    let fxCssH = 260;

    function buildResult() {
      return {
        module: 'scratch-game',
        label: currentPrize.label,
        prize: currentPrize.prize,
        code: currentPrize.code,
        serial: ticketSerial,
        isGrandPrize: Boolean(currentPrize.isGrandPrize),
        scratchedPct: Math.round(scratchedRatio * 100)
      };
    }

    function initMask() {
      if (!maskCtx) return;
      maskCtx.globalCompositeOperation = 'source-over';
      maskCtx.clearRect(0, 0, MASK_W, MASK_H);
      maskCtx.fillStyle = '#000000';
      maskCtx.fillRect(0, 0, MASK_W, MASK_H);
      maskAlphaGrid.fill(255);
    }

    function syncFxCanvasSize() {
      if (!fxCanvasEl || !fxCtx) return;
      const rect = fxCanvasEl.getBoundingClientRect();
      fxCssW = Math.max(240, Math.round(rect.width) || 360);
      fxCssH = Math.max(200, Math.round(rect.height) || 260);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      fxCanvasEl.width = Math.round(fxCssW * dpr);
      fxCanvasEl.height = Math.round(fxCssH * dpr);
      fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function drawCoverLayer() {
      if (!canvasEl || !ctx) return;
      canvasCssW = Math.max(180, canvasEl.clientWidth || 280);
      canvasCssH = Math.max(110, canvasEl.clientHeight || 138);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvasEl.width = Math.round(canvasCssW * dpr);
      canvasEl.height = Math.round(canvasCssH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over';

      // Ehtne hõbedane-kuldne metallik kraapimisfoolium
      const foilGrad = ctx.createLinearGradient(0, 0, canvasCssW, canvasCssH);
      foilGrad.addColorStop(0, '#a1a1aa');
      foilGrad.addColorStop(0.22, '#e4e4e7');
      foilGrad.addColorStop(0.45, '#d4c392');
      foilGrad.addColorStop(0.68, '#f4f4f5');
      foilGrad.addColorStop(0.86, '#a1a1aa');
      foilGrad.addColorStop(1, '#71717a');
      ctx.fillStyle = foilGrad;
      ctx.fillRect(0, 0, canvasCssW, canvasCssH);

      // Peen harjatud metalli tekstuur
      ctx.save();
      for (let y = 0; y < canvasCssH; y += 2) {
        ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)';
        ctx.fillRect(0, y, canvasCssW, 1);
      }
      ctx.restore();

      // Loteriipileti turvamuster (peened diagonaal- ja lainemustrid)
      ctx.save();
      ctx.strokeStyle = 'rgba(24, 24, 27, 0.13)';
      ctx.lineWidth = 1;
      for (let x = -canvasCssH; x < canvasCssW + canvasCssH; x += 14) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + canvasCssH * 0.65, canvasCssH);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      for (let x = -canvasCssH; x < canvasCssW + canvasCssH; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x + canvasCssH * 0.65, 0);
        ctx.lineTo(x, canvasCssH);
        ctx.stroke();
      }
      ctx.restore();

      // Kuldne reljeefne raam kraapimisväljal
      ctx.strokeStyle = 'rgba(113, 63, 18, 0.42)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(6, 6, canvasCssW - 12, canvasCssH - 12);

      // Mündi-ikoon ja selge reljeefne kiri
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.font = '800 13px "Instrument Sans", "GT Eesti", system-ui, sans-serif';
      ctx.fillText('★  ' + coverTitle + '  ★', canvasCssW / 2, canvasCssH / 2 - 9);
      ctx.fillStyle = '#27272a';
      ctx.fillText('★  ' + coverTitle + '  ★', canvasCssW / 2, canvasCssH / 2 - 10);

      ctx.fillStyle = '#3f3f46';
      ctx.font = '500 11px "Instrument Sans", "GT Eesti", system-ui, sans-serif';
      ctx.fillText(coverPrompt, canvasCssW / 2, canvasCssH / 2 + 12);
    }

    function isUntouchedFoilAt(x, y) {
      const mx = Core.clamp(Math.floor((x / canvasCssW) * MASK_W), 0, MASK_W - 1);
      const my = Core.clamp(Math.floor((y / canvasCssH) * MASK_H), 0, MASK_H - 1);
      return maskAlphaGrid[my * MASK_W + mx] > 128;
    }

    function markMaskCircle(x, y) {
      const mx = (x / canvasCssW) * MASK_W;
      const my = (y / canvasCssH) * MASK_H;
      const mr = Math.max(1.4, (brushRadius / canvasCssW) * MASK_W);
      maskCtx.globalCompositeOperation = 'destination-out';
      maskCtx.fillStyle = '#000000';
      maskCtx.beginPath();
      maskCtx.arc(mx, my, mr, 0, Math.PI * 2);
      maskCtx.fill();

      // Uuenda kiiresti ka mälus olevat võrgustikku (väldib getImageData kutset igal pikslil)
      const rSq = mr * mr;
      const minX = Math.max(0, Math.floor(mx - mr));
      const maxX = Math.min(MASK_W - 1, Math.ceil(mx + mr));
      const minY = Math.max(0, Math.floor(my - mr));
      const maxY = Math.min(MASK_H - 1, Math.ceil(my + mr));
      for (let py = minY; py <= maxY; py += 1) {
        const dy = py - my;
        const rowOffset = py * MASK_W;
        for (let px = minX; px <= maxX; px += 1) {
          const dx = px - mx;
          if (dx * dx + dy * dy <= rSq) {
            maskAlphaGrid[rowOffset + px] = 0;
          }
        }
      }
    }

    function spawnFoilFlakesAtClient(clientX, clientY, vx, vy, count) {
      if (!fxCanvasEl || destroyed || Core.prefersReducedMotion()) return;
      const fxRect = fxCanvasEl.getBoundingClientRect();
      const ox = clientX - fxRect.left;
      const oy = clientY - fxRect.top;

      for (let i = 0; i < count; i += 1) {
        if (particles.length > 64) particles.shift();
        const isSliver = Math.random() < 0.45;
        particles.push({
          x: ox + (Math.random() - 0.5) * 12,
          y: oy + 2 + Math.random() * 6,
          vx: (Math.random() - 0.5) * 24 + Core.clamp(vx * 0.14, -22, 22),
          vy: -4 + Math.random() * 18 + Core.clamp(vy * 0.08, -10, 18),
          w: isSliver ? (1.8 + Math.random() * 1.5) : (1.1 + Math.random() * 1.2),
          h: isSliver ? (0.8 + Math.random() * 0.7) : (1.0 + Math.random() * 1.1),
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 7,
          life: 0,
          maxLife: 0.58 + Math.random() * 0.44,
          gravity: 145 + Math.random() * 65,
          drag: 0.955,
          baseAlpha: 0.42 + Math.random() * 0.22,
          color: FOIL_FLAKE_COLORS[Math.floor(Math.random() * FOIL_FLAKE_COLORS.length)]
        });
      }
      ensureAnimLoop();
    }

    function spawnRevealBurst() {
      if (!fxCanvasEl || destroyed || Core.prefersReducedMotion()) return;
      const cx = fxCssW * 0.58;
      const cy = fxCssH * 0.48;
      for (let i = 0; i < 36; i += 1) {
        const angle = (Math.PI * 2 * i) / 36 + (Math.random() - 0.5) * 0.25;
        const speed = 75 + Math.random() * 115;
        particles.push({
          x: cx + (Math.random() - 0.5) * 20,
          y: cy + (Math.random() - 0.5) * 12,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 40,
          w: 4 + Math.random() * 4,
          h: 3 + Math.random() * 3.5,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 16,
          life: 0,
          maxLife: 0.72 + Math.random() * 0.45,
          gravity: 210,
          color: BURST_COLORS[i % BURST_COLORS.length]
        });
      }
      ensureAnimLoop();
    }

    // Orgaaniline realistlik kraapimispintsel (tugev kese + õrn kare fooliumiserv)
    function stampRealisticBrush(x, y) {
      if (!ctx || !maskCtx) return;

      ctx.globalCompositeOperation = 'destination-out';
      const grad = ctx.createRadialGradient(x, y, brushRadius * 0.55, x, y, brushRadius);
      grad.addColorStop(0, 'rgba(0, 0, 0, 1)');
      grad.addColorStop(0.82, 'rgba(0, 0, 0, 0.92)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, brushRadius, 0, Math.PI * 2);
      ctx.fill();

      // Pisikesed ebaühtlased fooliumiservad, et kraapimise jälg tunduks päris mündiga tehtud
      ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
      for (let k = 0; k < 3; k += 1) {
        const a = Math.random() * Math.PI * 2;
        const r = brushRadius * (0.62 + Math.random() * 0.36);
        const cr = 2.5 + Math.random() * 4.5;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, cr, 0, Math.PI * 2);
        ctx.fill();
      }

      markMaskCircle(x, y);
    }

    function scratchQuadraticCurve(p0, p1, p2, clientX, clientY, vx, vy) {
      const dist = Math.hypot(p2.x - p0.x, p2.y - p0.y);
      const step = Math.max(3.5, brushRadius * 0.2);
      const steps = Math.max(1, Math.ceil(dist / step));
      let scrapedFresh = false;

      for (let i = 0; i <= steps; i += 1) {
        const t = i / steps;
        const mt = 1 - t;
        const x = mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x;
        const y = mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y;
        if (!scrapedFresh && isUntouchedFoilAt(x, y)) {
          scrapedFresh = true;
        }
        stampRealisticBrush(x, y);
      }

      // Pudenda peent kraapimistolmu/-puru ainult värske fooliumi kraapimisel (vähemärgatavalt)
      flakeCarryDist += dist;
      if (scrapedFresh && flakeCarryDist >= 16) {
        const count = Math.min(2, Math.max(1, Math.round(flakeCarryDist / 20)));
        flakeCarryDist = 0;
        spawnFoilFlakesAtClient(clientX, clientY, vx, vy, count);
      }
    }

    function computeScratchedRatio() {
      let cleared = 0;
      const total = maskAlphaGrid.length;
      for (let i = 0; i < total; i += 1) {
        if (maskAlphaGrid[i] === 0) cleared += 1;
      }
      return cleared / total;
    }

    function updateProgressUi(ratio) {
      const pct = Math.min(100, Math.round(ratio * 100));
      if (pctEl) pctEl.textContent = pct + '%';
      if (fillEl) fillEl.style.transform = 'scaleX(' + Core.clamp(ratio, 0, 1).toFixed(4) + ')';
    }

    function updateCoinIndicator(x, y, visible) {
      if (!coinEl) return;
      if (!visible) {
        coinEl.classList.remove('is-active');
        return;
      }
      coinEl.classList.add('is-active');
      coinEl.style.transform = 'translate3d(' + (x - 14).toFixed(1) + 'px,' + (y - 14).toFixed(1) + 'px,0)';
    }

    function setSpringTargetFromPointer(localX, localY, vx, vy, pressed) {
      const nx = Core.clamp((localX / canvasCssW) * 2 - 1, -1, 1);
      const ny = Core.clamp((localY / canvasCssH) * 2 - 1, -1, 1);

      // Pileti surve + tagasilüke: vajutuskohas paindub eemale ja lükkab kergelt -Z suunas tagasi
      const speedRecoil = Core.clamp(Math.hypot(vx, vy) * 0.012, 0, 3.5);
      spring.trx = REST_RX - ny * 9.5 + (pressed ? 2.5 : 0);
      spring.tryy = REST_RY + nx * 11.5;
      spring.trz = REST_RZ + nx * 1.1;
      spring.ttz = pressed ? (-9 - speedRecoil) : -2;
      spring.glossX = Core.clamp(50 + nx * 35, 5, 95);
      spring.glossY = Core.clamp(50 + ny * 35, 5, 95);

      if (pressed) {
        // Kerge füüsiline tõuge kraapimise suunas ("veidi lükkab tagasi")
        spring.vrx += Core.clamp(-vy * 0.08, -28, 28);
        spring.vry += Core.clamp(vx * 0.08, -28, 28);
      }
      ensureAnimLoop();
    }

    function resetSpringTarget() {
      spring.trx = REST_RX;
      spring.tryy = REST_RY;
      spring.trz = REST_RZ;
      spring.ttz = 0;
      spring.glossX = 30;
      spring.glossY = 20;
      ensureAnimLoop();
    }

    function ensureAnimLoop() {
      if (animRafId || destroyed) return;
      lastAnimTs = performance.now();
      animRafId = requestAnimationFrame(stepAnimLoop);
    }

    function stepAnimLoop(now) {
      animRafId = null;
      if (destroyed) return;

      const dt = Math.min(0.033, Math.max(0.004, (now - lastAnimTs) / 1000));
      lastAnimTs = now;

      // 1. Vedrufüüsika 3D piletile (stiffness & damping)
      const k = 155;
      const damp = 15.5;

      spring.vrx += ((spring.trx - spring.rx) * k - spring.vrx * damp) * dt;
      spring.vry += ((spring.tryy - spring.ry) * k - spring.vry * damp) * dt;
      spring.vrz += ((spring.trz - spring.rz) * k - spring.vrz * damp) * dt;
      spring.vtz += ((spring.ttz - spring.tz) * (k * 1.15) - spring.vtz * (damp * 1.05)) * dt;

      spring.rx += spring.vrx * dt;
      spring.ry += spring.vry * dt;
      spring.rz += spring.vrz * dt;
      spring.tz += spring.vtz * dt;

      if (ticket3dEl && !Core.prefersReducedMotion()) {
        ticket3dEl.style.transform =
          'translate3d(0,0,' + spring.tz.toFixed(2) + 'px) ' +
          'rotateX(' + spring.rx.toFixed(2) + 'deg) ' +
          'rotateY(' + spring.ry.toFixed(2) + 'deg) ' +
          'rotateZ(' + spring.rz.toFixed(2) + 'deg)';
      }
      if (ticketEl) {
        ticketEl.style.setProperty('--gloss-x', spring.glossX.toFixed(1) + '%');
        ticketEl.style.setProperty('--gloss-y', spring.glossY.toFixed(1) + '%');
      }

      // 2. Langevad fooliumi- ja säraosakesed (FX canvas)
      if (fxCtx) {
        fxCtx.clearRect(0, 0, fxCssW, fxCssH);
        for (let i = particles.length - 1; i >= 0; i -= 1) {
          const p = particles[i];
          p.life += dt;
          if (p.life >= p.maxLife) {
            particles.splice(i, 1);
            continue;
          }
          p.vx *= (p.drag || 0.97);
          p.vy += p.gravity * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rot += p.vrot * dt;

          const alpha = Core.clamp(1 - p.life / p.maxLife, 0, 1) * (p.baseAlpha || 1);
          fxCtx.save();
          fxCtx.globalAlpha = alpha;
          fxCtx.translate(p.x, p.y);
          fxCtx.rotate(p.rot);
          fxCtx.fillStyle = p.color;
          fxCtx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          fxCtx.restore();
        }
      }

      const springMoving =
        Math.abs(spring.trx - spring.rx) > 0.04 ||
        Math.abs(spring.tryy - spring.ry) > 0.04 ||
        Math.abs(spring.ttz - spring.tz) > 0.05 ||
        Math.abs(spring.vrx) > 0.08 ||
        Math.abs(spring.vry) > 0.08 ||
        Math.abs(spring.vtz) > 0.08;

      if (springMoving || particles.length > 0 || isDrawing) {
        animRafId = requestAnimationFrame(stepAnimLoop);
      }
    }

    function renderFooter() {
      if (!footerEl) return;
      if (!showFooterActions) {
        footerEl.innerHTML = '';
        return;
      }
      if (unlocked || fullyCleared) {
        const res = buildResult();
        footerEl.innerHTML =
          '<button type="button" class="ad-scratch-btn ad-scratch-btn--primary" data-scratch-continue>' + Core.escapeHtml(ctaText) + '</button>' +
          '<button type="button" class="ad-scratch-btn ad-scratch-btn--secondary" data-scratch-reset>Uus pilet</button>';
        const contBtn = footerEl.querySelector('[data-scratch-continue]');
        const resetBtn = footerEl.querySelector('[data-scratch-reset]');
        if (contBtn) {
          contBtn.addEventListener('click', function () {
            Core.emit(container, 'continue', buildResult(), opts.onContinue);
          });
        }
        if (resetBtn) resetBtn.addEventListener('click', reset);
      } else {
        footerEl.innerHTML =
          '<button type="button" class="ad-scratch-btn ad-scratch-btn--secondary" data-scratch-reveal style="flex:1 1 auto;">Ava kohe</button>' +
          '<button type="button" class="ad-scratch-btn ad-scratch-btn--secondary" data-scratch-skip>Vormile →</button>';
        const revBtn = footerEl.querySelector('[data-scratch-reveal]');
        const skipBtn = footerEl.querySelector('[data-scratch-skip]');
        if (revBtn) revBtn.addEventListener('click', reveal);
        if (skipBtn) {
          skipBtn.addEventListener('click', function () {
            if (!unlocked) unlockPrize();
            Core.emit(container, 'continue', buildResult(), opts.onContinue);
          });
        }
      }
    }

    function unlockPrize() {
      if (destroyed || unlocked) return;
      unlocked = true;
      if (windowEl) windowEl.classList.add('is-revealed');
      if (hintEl && !fullyCleared) {
        hintEl.textContent = (showFooterActions ? 'Auhind avatud! Kraabi soovi korral lõpuni (100%) või lunasta alt.' : 'Auhind avatud!');
      }
      spawnRevealBurst();
      renderFooter();

      const res = buildResult();
      Core.emit(container, 'complete', res, opts.onComplete);
      Core.emit(container, 'statechange', { module: 'scratch-game', revealed: true, fullyCleared: fullyCleared, result: res }, opts.onStateChange);
    }

    function clearRemainingFoil() {
      if (destroyed || fullyCleared) return;
      fullyCleared = true;
      isDrawing = false;
      scratchedRatio = 1;
      maskAlphaGrid.fill(0);
      updateProgressUi(1);
      updateCoinIndicator(0, 0, false);
      if (canvasEl) {
        canvasEl.classList.remove('is-scratching');
        canvasEl.classList.add('is-revealed');
      }
      if (windowEl) windowEl.classList.add('is-revealed');
      if (hintEl) hintEl.textContent = 'Pilet täielikult puhtaks kraabitud! Lunasta oma auhind alt.';

      // Võidu-hüpe 3D piletile täielikul puhastamisel
      spring.trx = 2;
      spring.tryy = 0;
      spring.trz = 0;
      spring.ttz = 12;
      spring.vtz += 75;
      spawnRevealBurst();

      Core.emit(container, 'scratchprogress', { module: 'scratch-game', ratio: 1, percent: 100 }, opts.onProgress);
      if (!unlocked) {
        unlockPrize();
      } else {
        renderFooter();
        Core.emit(container, 'statechange', { module: 'scratch-game', revealed: true, fullyCleared: true, result: buildResult() }, opts.onStateChange);
      }
    }

    function reveal() {
      clearRemainingFoil();
    }

    function maybeReportProgress(force) {
      if (fullyCleared || destroyed) return;
      const now = performance.now();
      if (!force && now - lastEvalTs < 90) return;
      lastEvalTs = now;
      scratchedRatio = computeScratchedRatio();
      const percent = Math.min(100, Math.round(scratchedRatio * 100));
      updateProgressUi(scratchedRatio);
      Core.emit(container, 'scratchprogress', {
        module: 'scratch-game',
        ratio: scratchedRatio,
        percent: percent
      }, opts.onProgress);

      if (!unlocked && scratchedRatio >= revealThreshold) {
        unlockPrize();
      }
      if (scratchedRatio >= 0.985) {
        clearRemainingFoil();
      }
    }

    // 3D-projektsiooniga täpsed kohalikud koordinaadid (brauser arvutab offsetX/Y läbi 3D maatriksi!)
    function getLocalCanvasPoint(ev) {
      if (ev.target === canvasEl && typeof ev.offsetX === 'number' && typeof ev.offsetY === 'number') {
        return {
          x: Core.clamp(ev.offsetX, 0, canvasCssW),
          y: Core.clamp(ev.offsetY, 0, canvasCssH)
        };
      }
      const rect = canvasEl.getBoundingClientRect();
      return {
        x: Core.clamp(((ev.clientX - rect.left) / (rect.width || 1)) * canvasCssW, 0, canvasCssW),
        y: Core.clamp(((ev.clientY - rect.top) / (rect.height || 1)) * canvasCssH, 0, canvasCssH)
      };
    }

    function bindCanvasEvents() {
      if (!canvasEl) return;

      let prevClientX = 0;
      let prevClientY = 0;

      canvasEl.addEventListener('pointerdown', function (ev) {
        if (fullyCleared || destroyed) return;
        ev.preventDefault();
        isDrawing = true;
        canvasEl.classList.add('is-scratching');
        try {
          if (typeof canvasEl.setPointerCapture === 'function') {
            canvasEl.setPointerCapture(ev.pointerId);
          }
        } catch (_) {}

        const pt = getLocalCanvasPoint(ev);
        lastPoint = pt;
        midPoint = pt;
        prevClientX = ev.clientX;
        prevClientY = ev.clientY;

        const fresh = isUntouchedFoilAt(pt.x, pt.y);
        stampRealisticBrush(pt.x, pt.y);
        if (fresh) {
          spawnFoilFlakesAtClient(ev.clientX, ev.clientY, 0, 0, 2);
        }
        updateCoinIndicator(pt.x, pt.y, true);
        setSpringTargetFromPointer(pt.x, pt.y, 0, 0, true);
        maybeReportProgress(false);
      });

      canvasEl.addEventListener('pointermove', function (ev) {
        if (fullyCleared || destroyed) return;
        const pt = getLocalCanvasPoint(ev);

        if (!isDrawing) {
          // Kerge hõljuv 3D reageerimine ka hiirega üle liikudes
          setSpringTargetFromPointer(pt.x, pt.y, 0, 0, false);
          return;
        }

        ev.preventDefault();
        const vx = ev.clientX - prevClientX;
        const vy = ev.clientY - prevClientY;
        prevClientX = ev.clientX;
        prevClientY = ev.clientY;

        const nextMid = {
          x: (lastPoint.x + pt.x) * 0.5,
          y: (lastPoint.y + pt.y) * 0.5
        };
        scratchQuadraticCurve(midPoint, lastPoint, nextMid, ev.clientX, ev.clientY, vx, vy);
        lastPoint = pt;
        midPoint = nextMid;

        updateCoinIndicator(pt.x, pt.y, true);
        setSpringTargetFromPointer(pt.x, pt.y, vx, vy, true);
        maybeReportProgress(false);
      });

      function endStroke(ev) {
        if (!isDrawing) return;
        isDrawing = false;
        lastPoint = null;
        midPoint = null;
        canvasEl.classList.remove('is-scratching');
        updateCoinIndicator(0, 0, false);
        try {
          if (typeof canvasEl.releasePointerCapture === 'function' && ev) {
            canvasEl.releasePointerCapture(ev.pointerId);
          }
        } catch (_) {}
        if (!fullyCleared) {
          resetSpringTarget();
          maybeReportProgress(true);
        }
      }

      canvasEl.addEventListener('pointerup', endStroke);
      canvasEl.addEventListener('pointercancel', endStroke);
      canvasEl.addEventListener('pointerleave', function () {
        if (!isDrawing && !fullyCleared) {
          resetSpringTarget();
        }
      });
    }

    function renderDom() {
      const tagText = currentPrize.isGrandPrize ? 'PEAAUHIND!' : 'VÕIDUPILET!';
      rootEl.innerHTML =
        '<div class="ad-scratch-meta">' +
          '<span>Kraabitud pind (avaneb ' + Math.round(revealThreshold * 100) + '% juures)</span>' +
          '<span class="ad-scratch-pct" data-scratch-pct>0%</span>' +
        '</div>' +
        '<div class="ad-scratch-progress" aria-hidden="true">' +
          '<div class="ad-scratch-progress__fill" data-scratch-fill></div>' +
        '</div>' +
        '<div class="ad-scratch-stage" data-scratch-stage>' +
          '<canvas class="ad-scratch-fx-canvas" data-scratch-fx aria-hidden="true"></canvas>' +
          '<div class="ad-scratch-ticket-3d" data-scratch-ticket-3d>' +
            '<div class="ad-scratch-ticket__shadow" aria-hidden="true"></div>' +
            '<div class="ad-scratch-ticket__thickness" aria-hidden="true"></div>' +
            '<div class="ad-scratch-ticket" data-scratch-ticket>' +
              '<div class="ad-scratch-ticket__sheen" aria-hidden="true"></div>' +
              '<div class="ad-scratch-stub" aria-hidden="true">' +
                '<span class="ad-scratch-stub__tag">KIIRLOOS</span>' +
                '<div class="ad-scratch-stub__barcode"></div>' +
                '<span class="ad-scratch-stub__serial">' + Core.escapeHtml(ticketSerial) + '</span>' +
              '</div>' +
              '<div class="ad-scratch-main">' +
                '<div class="ad-scratch-ticket__head">' +
                  '<span class="ad-scratch-ticket__brand"><span class="ad-scratch-ticket__star">★</span>' + Core.escapeHtml(opts.ticketTitle || 'ÕNNEPILET 2026') + '</span>' +
                  '<span class="ad-scratch-ticket__edition">100% VÕIT</span>' +
                '</div>' +
                '<div class="ad-scratch-window" data-scratch-window>' +
                  '<div class="ad-scratch-prize">' +
                    '<span class="ad-scratch-prize__tag">' + tagText + '</span>' +
                    '<h4 class="ad-scratch-prize__title">' + Core.escapeHtml(currentPrize.prize) + '</h4>' +
                    '<span class="ad-scratch-prize__code">KOOD: ' + Core.escapeHtml(currentPrize.code) + '</span>' +
                    '<p class="ad-scratch-prize__note">' + Core.escapeHtml(currentPrize.note || '') + '</p>' +
                  '</div>' +
                  '<canvas class="ad-scratch-canvas" data-scratch-canvas aria-label="Kraabitav 3D loteriipilet"></canvas>' +
                  '<span class="ad-scratch-coin" data-scratch-coin aria-hidden="true"></span>' +
                '</div>' +
                '<div class="ad-scratch-ticket__foot" aria-hidden="true">' +
                  '<span>SEERIA A • ' + Core.escapeHtml(ticketSerial) + '</span>' +
                  '<span>KRAABI MÜNDIGA</span>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<p class="ad-scratch-hint" data-scratch-hint>' + Core.escapeHtml(coverPrompt) + '</p>' +
        '<div class="ad-scratch-actions" data-scratch-footer></div>';

      stageEl = rootEl.querySelector('[data-scratch-stage]');
      ticket3dEl = rootEl.querySelector('[data-scratch-ticket-3d]');
      ticketEl = rootEl.querySelector('[data-scratch-ticket]');
      windowEl = rootEl.querySelector('[data-scratch-window]');
      canvasEl = rootEl.querySelector('[data-scratch-canvas]');
      ctx = canvasEl ? canvasEl.getContext('2d') : null;
      fxCanvasEl = rootEl.querySelector('[data-scratch-fx]');
      fxCtx = fxCanvasEl ? fxCanvasEl.getContext('2d') : null;
      coinEl = rootEl.querySelector('[data-scratch-coin]');
      pctEl = rootEl.querySelector('[data-scratch-pct]');
      fillEl = rootEl.querySelector('[data-scratch-fill]');
      hintEl = rootEl.querySelector('[data-scratch-hint]');
      footerEl = rootEl.querySelector('[data-scratch-footer]');

      initMask();
      drawCoverLayer();
      syncFxCanvasSize();
      bindCanvasEvents();
      renderFooter();
    }

    function handleResize() {
      if (destroyed) return;
      syncFxCanvasSize();
      if (!fullyCleared && canvasEl && scratchedRatio <= 0.02) {
        drawCoverLayer();
      }
    }

    function reset() {
      if (destroyed) return;
      if (animRafId) {
        cancelAnimationFrame(animRafId);
        animRafId = null;
      }
      currentPrize = pickWeightedPrize(prizes);
      ticketSerial = makeTicketSerial();
      unlocked = false;
      fullyCleared = false;
      isDrawing = false;
      scratchedRatio = 0;
      lastPoint = null;
      midPoint = null;
      lastEvalTs = 0;
      flakeCarryDist = 0;
      particles = [];
      spring.rx = spring.trx = REST_RX;
      spring.ry = spring.tryy = REST_RY;
      spring.rz = spring.trz = REST_RZ;
      spring.tz = spring.ttz = 0;
      spring.vrx = spring.vry = spring.vrz = spring.vtz = 0;
      renderDom();
      Core.emit(container, 'statechange', { module: 'scratch-game', revealed: false }, opts.onStateChange);
    }

    function destroy() {
      destroyed = true;
      if (animRafId) {
        cancelAnimationFrame(animRafId);
        animRafId = null;
      }
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }
      window.removeEventListener('resize', handleResize);
      particles = [];
      if (rootEl.parentNode) rootEl.parentNode.removeChild(rootEl);
      Core.emit(container, 'close', { module: 'scratch-game' }, opts.onClose);
    }

    container.innerHTML = '';
    container.appendChild(rootEl);
    renderDom();

    if (typeof window.ResizeObserver === 'function' && stageEl) {
      resizeObserver = new window.ResizeObserver(handleResize);
      resizeObserver.observe(stageEl);
    } else {
      window.addEventListener('resize', handleResize);
    }

    return {
      reveal: reveal,
      forceWin: reveal,
      reset: reset,
      destroy: destroy,
      getState: function () {
        return {
          revealed: unlocked,
          fullyCleared: fullyCleared,
          scratchedRatio: scratchedRatio,
          scratchedPct: Math.round(scratchedRatio * 100),
          prize: currentPrize,
          serial: ticketSerial,
          result: buildResult()
        };
      }
    };
  }

  AdModules.ScratchCardGame = Object.freeze({
    DEFAULT_PRIZES: DEFAULT_PRIZES,
    mount: mount
  });
})(window);
