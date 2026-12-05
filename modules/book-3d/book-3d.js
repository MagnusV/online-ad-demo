/**
 * AdModules.Book3DGame — iseseisvalt eksporditav 3D-raamatumäng "3D Raamatumäng" (Kuldsete sümbolite jaht).
 * 100% protseduuriline Three.js 3D-raamat (paksud kaaned, selg, 5 painduvat 3D-lehte, CanvasTexture leheküljed,
 * reaalajas lehe lohistamine + inerts, hover-nurgatõste, pehmed varjud, UV/Raycaster sümbolijaht + 2D fallback).
 * Liides: mount(container, options) -> { reset, destroy, forceWin, getState }.
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core || {
    resolveContainer: function (t) {
      if (!t) return null;
      return typeof t === 'string' ? document.querySelector(t) : (t instanceof Element ? t : null);
    },
    emit: function (el, name, detail, cb) {
      if (typeof cb === 'function') {
        try { cb(detail); } catch (_) {}
      }
      if (el && el.dispatchEvent) {
        el.dispatchEvent(new CustomEvent('ad-mod:' + name, { detail: detail, bubbles: true }));
      }
    },
    escapeHtml: function (s) {
      return String(s == null ? '' : s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },
    prefersReducedMotion: function () {
      return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }
  };

  const LEAF_COUNT = 5;       // 5 pööratavat 3D-lehte -> 6 avatud paarislehte (0..5)
  const ROUND_SECONDS = 45;

  const SYMBOLS = Object.freeze([
    {
      id: 'bookmark',
      name: 'Kuldne järjehoidja',
      icon: '🔖',
      bookGenre: 'Kuu bestseller',
      bookTitle: 'Põhjatuule vari',
      bookUrl: 'https://rahvaraamat.ee'
    },
    {
      id: 'key',
      name: 'Kuldne võti',
      icon: '🗝️',
      bookGenre: 'Põnevik',
      bookTitle: 'Südaöö võti',
      bookUrl: 'https://rahvaraamat.ee'
    },
    {
      id: 'compass',
      name: 'Kuldne kompass',
      icon: '🧭',
      bookGenre: 'Seiklusromaan',
      bookTitle: 'Kaardistamata saared',
      bookUrl: 'https://rahvaraamat.ee'
    }
  ]);

  const SILHOUETTE_SVGS = Object.freeze({
    bookmark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1z"/></svg>',
    key: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 14a4.5 4.5 0 1 1 4.24-6H21v3h-2v2h-2v-2h-2v2h-2v-2h-1.26A4.5 4.5 0 0 1 7.5 14zm0-6.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"/></svg>',
    compass: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm2.6 12.6L7.5 16.5l1.9-7.1 7.1-1.9-1.9 7.1zM12 10.6a1.4 1.4 0 1 0 1.4 1.4 1.4 1.4 0 0 0-1.4-1.4z"/></svg>'
  });

  // 12 protseduurilise raamatulehe sisu (0..11)
  const PAGE_CONTENT = Object.freeze([
    { chapter: 'EESSÕNA', title: 'Röstikoja & Raamatupoe Kroonika', lines: ['Keera 3D-raamatu lehti,', 'otsi üles 3 peidetud', 'kuldset sümbolit ja', 'klõpsa neile enne aja lõppu!'], motif: 'crest' },
    { chapter: 'I PEATÜKK', title: 'Vana Raamatukogu', lines: ['Paksud nahkköited', 'sosistavad vaikseid lugusid', 'põhjamaise õhtu valguses.'], motif: 'books' },
    { chapter: 'II PEATÜKK', title: 'Sulg & Tint', lines: ['Iga suurepärane romaan', 'saab alguse ühest', 'julgest esimesest lausest.'], motif: 'quill' },
    { chapter: 'III PEATÜKK', title: 'Tähekaart', lines: ['Kes loeb raamatuid,', 'rändab üle merede', 'ja ajastute ilma lahkumata.'], motif: 'stars' },
    { chapter: 'IV PEATÜKK', title: 'Lambi Kuma', lines: ['Õhtune lugemislamp', 'avab ukse maailma,', 'kus fantaasial pole piire.'], motif: 'lantern' },
    { chapter: 'V PEATÜKK', title: 'Soe Tass Teed', lines: ['Krõbe lehekülje sahin', 'ja soe jook loovad', 'parima puhkehetke.'], motif: 'cup' },
    { chapter: 'VI PEATÜKK', title: 'Tarkuse Öökull', lines: ['Vanimad riiulid peidavad', 'ootamatuid aardeid', 'tähelepanelikule lugejale.'], motif: 'owl' },
    { chapter: 'VII PEATÜKK', title: 'Salajane Kaart', lines: ['Märkmed lehe äärel', 'juhatavad edasi järgmise', 'peatüki saladuseni.'], motif: 'map' },
    { chapter: 'VIII PEATÜKK', title: 'Kuldne Järjehoidja', lines: ['Peatu hetkeks ja hoia', 'alles koht, kust lugu', 'homme jätkub.'], motif: 'ribbon' },
    { chapter: 'IX PEATÜKK', title: 'Kirjaniku Laud', lines: ['Käsikirjad, pitsat ja', 'värske trükilõhn', 'ootavad uut peatükki.'], motif: 'seal' },
    { chapter: 'X PEATÜKK', title: 'Lugeja Kompass', lines: ['Hea raamat näitab alati', 'suunda uute mõtete', 'ja avastuste poole.'], motif: 'rose' },
    { chapter: 'JÄRELSÕNA', title: 'Uute Kohtumisteni', lines: ['Kõik lood elavad edasi', 'lugeja kujutlusvõimes.', 'Kohtumiseni raamatupoes!'], motif: 'crest' }
  ]);

  function drawGoldenSymbolOnCanvas(ctx, symId, cx, cy, r, found) {
    ctx.save();
    ctx.translate(cx, cy);

    // Kerge kuldne helk
    const glow = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.45);
    glow.addColorStop(0, found ? 'rgba(34, 197, 94, 0.55)' : 'rgba(250, 204, 21, 0.52)');
    glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
    ctx.fill();

    const gFill = ctx.createLinearGradient(-r, -r, r, r);
    gFill.addColorStop(0, '#fef08a');
    gFill.addColorStop(0.5, '#f59e0b');
    gFill.addColorStop(1, '#b45309');

    ctx.fillStyle = gFill;
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 3;

    if (symId === 'bookmark') {
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, -r * 0.72);
      ctx.lineTo(r * 0.45, -r * 0.72);
      ctx.lineTo(r * 0.45, r * 0.72);
      ctx.lineTo(0, r * 0.36);
      ctx.lineTo(-r * 0.45, r * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.arc(0, -r * 0.25, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
    } else if (symId === 'key') {
      ctx.beginPath();
      ctx.arc(-r * 0.36, 0, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8f0dc';
      ctx.beginPath();
      ctx.arc(-r * 0.36, 0, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = gFill;
      ctx.fillRect(-r * 0.04, -r * 0.1, r * 0.78, r * 0.2);
      ctx.strokeRect(-r * 0.04, -r * 0.1, r * 0.78, r * 0.2);
      ctx.fillRect(r * 0.38, r * 0.1, r * 0.14, r * 0.26);
      ctx.fillRect(r * 0.58, r * 0.1, r * 0.14, r * 0.2);
    } else {
      // Kuldne kompass
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b91c1c';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.44);
      ctx.lineTo(r * 0.16, 0);
      ctx.lineTo(0, r * 0.08);
      ctx.lineTo(-r * 0.16, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1e3a8a';
      ctx.beginPath();
      ctx.moveTo(0, r * 0.44);
      ctx.lineTo(r * 0.16, 0);
      ctx.lineTo(0, -r * 0.08);
      ctx.lineTo(-r * 0.16, 0);
      ctx.closePath();
      ctx.fill();
    }

    if (found) {
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.arc(r * 0.55, -r * 0.55, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(r * 0.4, -r * 0.55);
      ctx.lineTo(r * 0.52, -r * 0.42);
      ctx.lineTo(r * 0.72, -r * 0.68);
      ctx.stroke();
    }
    ctx.restore();
  }

  function renderPageCanvas(canvas, pageIdx, hiddenSym, isFound) {
    const w = canvas.width;
    const h = canvas.height;
    const ctx = canvas.getContext('2d');
    const info = PAGE_CONTENT[pageIdx] || PAGE_CONTENT[0];
    const isLeft = pageIdx % 2 === 0;

    // Rahulik matt kreemjas paberitoon (#f2e8d5)
    const bg = ctx.createLinearGradient(isLeft ? w : 0, 0, isLeft ? 0 : w, 0);
    bg.addColorStop(0, '#e3d5bc');
    bg.addColorStop(0.14, '#efe4cf');
    bg.addColorStop(0.55, '#f2e8d5');
    bg.addColorStop(1, '#e8dcc4');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Dekoratiivne trükiraam
    ctx.strokeStyle = 'rgba(120, 74, 38, 0.34)';
    ctx.lineWidth = 3;
    ctx.strokeRect(26, 26, w - 52, h - 52);
    ctx.strokeStyle = 'rgba(180, 128, 52, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(34, 34, w - 68, h - 68);

    // Peatüki silt
    ctx.fillStyle = '#92400e';
    ctx.font = 'bold 18px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(info.chapter, w * 0.5, 76);

    // Pealkiri
    ctx.fillStyle = '#2a160c';
    ctx.font = 'bold 28px Georgia, serif';
    ctx.fillText(info.title, w * 0.5, 118, w - 90);

    // Kuldne eraldusjoon
    ctx.strokeStyle = '#c89232';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.3, 138);
    ctx.lineTo(w * 0.7, 138);
    ctx.stroke();

    // Protseduuriline illustratsiooniala keskel
    const cx = w * 0.5;
    const cy = 288;
    ctx.save();
    ctx.fillStyle = 'rgba(180, 130, 62, 0.1)';
    ctx.beginPath();
    ctx.arc(cx, cy, 98, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 74, 38, 0.26)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Lihtne temaatiline raamatu-ornament
    ctx.strokeStyle = '#6b3a1e';
    ctx.fillStyle = 'rgba(138, 79, 36, 0.18)';
    ctx.lineWidth = 2.4;
    if (info.motif === 'books' || info.motif === 'crest') {
      ctx.fillRect(cx - 56, cy - 36, 30, 72);
      ctx.strokeRect(cx - 56, cy - 36, 30, 72);
      ctx.fillRect(cx - 18, cy - 48, 34, 84);
      ctx.strokeRect(cx - 18, cy - 48, 34, 84);
      ctx.fillRect(cx + 24, cy - 28, 32, 64);
      ctx.strokeRect(cx + 24, cy - 28, 32, 64);
    } else if (info.motif === 'stars' || info.motif === 'map' || info.motif === 'rose') {
      ctx.beginPath();
      ctx.arc(cx, cy, 52, 0, Math.PI * 2);
      ctx.stroke();
      for (let a = 0; a < 8; a += 1) {
        const ang = (a * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(ang) * 58, cy + Math.sin(ang) * 58);
        ctx.stroke();
      }
    } else {
      ctx.beginPath();
      ctx.ellipse(cx, cy, 58, 36, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 46, cy + 32);
      ctx.quadraticCurveTo(cx, cy - 44, cx + 52, cy - 36);
      ctx.stroke();
    }
    ctx.restore();

    // Tekstiread
    ctx.fillStyle = '#3b2416';
    ctx.font = 'italic 22px Georgia, serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < info.lines.length; i += 1) {
      ctx.fillText(info.lines[i], w * 0.5, 444 + i * 34, w - 96);
    }

    // Leheküljenumber all
    ctx.fillStyle = '#7c5333';
    ctx.font = 'bold 17px Georgia, serif';
    ctx.fillText('— ' + (pageIdx + 1) + ' —', w * 0.5, h - 44);

    // Pehme tume köitevari lehe sisemises servas (raamatuselja juures)
    const spineShadowW = Math.round(w * 0.2);
    const spineGrad = isLeft
      ? ctx.createLinearGradient(w, 0, w - spineShadowW, 0)
      : ctx.createLinearGradient(0, 0, spineShadowW, 0);
    spineGrad.addColorStop(0, 'rgba(38, 22, 12, 0.36)');
    spineGrad.addColorStop(0.35, 'rgba(48, 28, 15, 0.14)');
    spineGrad.addColorStop(1, 'rgba(48, 28, 15, 0)');
    ctx.fillStyle = spineGrad;
    ctx.fillRect(isLeft ? w - spineShadowW : 0, 0, spineShadowW, h);

    // Kui sellel lehel on peidetud kuldne sümbol, joonista see täpsesse UV-kohta
    if (hiddenSym) {
      const sx = hiddenSym.u * w;
      const sy = (1 - hiddenSym.v) * h;
      drawGoldenSymbolOnCanvas(ctx, hiddenSym.id, sx, sy, 42, isFound);
    }
  }

  function assignHiddenSymbols() {
    // Vali 3 erinevat siselehte (1..10) ja juhuslik illustratsioonitsoon igal mängul
    const candidatePages = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    for (let i = candidatePages.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = candidatePages[i]; candidatePages[i] = candidatePages[j]; candidatePages[j] = t;
    }
    const zones = [
      { u: 0.72, v: 0.62 },
      { u: 0.28, v: 0.34 },
      { u: 0.68, v: 0.36 },
      { u: 0.32, v: 0.64 },
      { u: 0.52, v: 0.57 },
      { u: 0.26, v: 0.52 },
      { u: 0.74, v: 0.48 }
    ];
    for (let i = zones.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = zones[i]; zones[i] = zones[j]; zones[j] = t;
    }
    return SYMBOLS.map(function (s, idx) {
      const z = zones[idx % zones.length];
      const jitterU = (Math.random() - 0.5) * 0.06;
      const jitterV = (Math.random() - 0.5) * 0.06;
      return {
        id: s.id,
        name: s.name,
        icon: s.icon,
        bookGenre: s.bookGenre,
        bookTitle: s.bookTitle,
        bookUrl: s.bookUrl,
        pageIdx: candidatePages[idx],
        u: Math.max(0.22, Math.min(0.78, z.u + jitterU)),
        v: Math.max(0.26, Math.min(0.74, z.v + jitterV)),
        found: false,
        visualFound: false
      };
    });
  }

  function mount(target, options) {
    const container = Core.resolveContainer(target);
    if (!container) return null;
    const opts = options || {};

    let destroyed = false;
    let symbols = assignHiddenSymbols();
    let foundCount = 0;
    let score = 0;
    let displayedScore = 0;
    let timeLeft = ROUND_SECONDS;
    let currentSpread = 0; // 0..LEAF_COUNT (mitu lehte on vasakule keeratud)
    let finished = false;
    let useWebGL = false;
    let toastText = '';
    let toastTimer = null;

    // Three.js ressursid (puhastatakse täielikult destroy() korral)
    let renderer = null;
    let scene = null;
    let camera = null;
    let raycaster = null;
    let bookGroup = null;
    let leaves = []; // [{ index, geo, basePos, frontMesh, backMesh, frontCanvas, backCanvas, frontTex, backTex, angle, targetAngle, hoverLift }]
    let baseLeftMesh = null;
    let baseRightMesh = null;
    let baseLeftCanvas = null;
    let baseRightCanvas = null;
    let baseLeftTex = null;
    let baseRightTex = null;
    let createdGeos = [];
    let createdMats = [];
    let createdTexs = [];
    let rafId = null;
    let lastTs = 0;
    let resizeObs = null;
    let panelExitObs = null;
    let pointerParallax = { x: 0, y: 0 };
    let smoothParallax = { x: 0, y: 0 };
    let baseCamPos = { x: 0, y: 5.2, z: 4.15 };
    let dragTurn = null; // { leafIdx, startX, startY, startAngle, moved, pointerId }
    let activeHeroAnim = null;
    let pendingWinAfterHero = false;
    let popups = [];
    let combo = 0;
    let lastFindTime = 0;
    let onboardingDone = false;
    let onboardingElapsed = 0;
    let hintGlowTimer = null;
    let isMuted = false;
    let audioCtx = null;

    container.innerHTML =
      '<div class="pm-b3d-root" data-b3d-root>' +
        '<div class="pm-b3d-top">' +
          '<div class="pm-b3d-brand">' +
            '<span class="pm-b3d-icon" aria-hidden="true">📖</span>' +
            '<div class="pm-b3d-brand__txt">' +
              '<span class="pm-b3d-brand__title">3D Raamatumäng</span>' +
              '<span class="pm-b3d-brand__sub">Keera lehti ja leia 3 kuldset sümbolit!</span>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="pm-b3d-hud">' +
          '<div class="pm-b3d-sym-badges" data-b3d-badges aria-label="Otsitavad sümbolid"></div>' +
          '<span class="pm-b3d-combo" data-b3d-combo hidden>×2</span>' +
          '<span class="pm-b3d-pill">Skoor: <strong data-b3d-score>0</strong></span>' +
          '<button type="button" class="pm-b3d-tool-btn" data-b3d-hint title="Näita suunavihjet">💡 Vihje</button>' +
          '<button type="button" class="pm-b3d-tool-btn" data-b3d-mute aria-pressed="false" title="Lülita heli sisse/välja">🔊</button>' +
          '<span class="pm-b3d-pill pm-b3d-pill--time">⏱ <strong data-b3d-time>' + ROUND_SECONDS + 's</strong></span>' +
        '</div>' +
        '<div class="pm-b3d-stage" data-b3d-stage>' +
          '<div class="pm-b3d-viewport" data-b3d-viewport></div>' +
          '<div class="pm-b3d-onboard" data-b3d-onboard>👆 Haara nurgast ja keera lehte</div>' +
          '<div class="pm-b3d-toast" data-b3d-toast hidden></div>' +
          '<div class="pm-b3d-win" data-b3d-win hidden>' +
            '<div class="pm-b3d-win__card">' +
              '<span class="pm-b3d-win__badge" data-b3d-win-badge>✨ Kõik 3 kuldset sümbolit leitud!</span>' +
              '<h3 class="pm-b3d-win__title" data-b3d-win-title>Raamatuaarde leidja!</h3>' +
              '<p class="pm-b3d-win__meta" data-b3d-win-meta></p>' +
              '<div class="pm-b3d-recs" data-b3d-recs></div>' +
              '<div class="pm-b3d-win__actions">' +
                '<button type="button" class="pm-b3d-primary" data-b3d-continue>Jätka andmekogumisele →</button>' +
                '<button type="button" class="pm-b3d-secondary" data-b3d-restart>Mängi uuesti</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="pm-b3d-nav">' +
          '<button type="button" class="pm-b3d-nav-btn" data-b3d-prev>◀ Eelmine leht</button>' +
          '<span class="pm-b3d-spread-lbl" data-b3d-spread>Lehed 1–2 / 12</span>' +
          '<button type="button" class="pm-b3d-nav-btn" data-b3d-next>Järgmine leht ▶</button>' +
        '</div>' +
      '</div>';

    const rootEl = container.querySelector('[data-b3d-root]');
    const stageEl = container.querySelector('[data-b3d-stage]');
    const viewportEl = container.querySelector('[data-b3d-viewport]');
    const badgesEl = container.querySelector('[data-b3d-badges]');
    const comboEl = container.querySelector('[data-b3d-combo]');
    const scoreEl = container.querySelector('[data-b3d-score]');
    const timeEl = container.querySelector('[data-b3d-time]');
    const muteBtn = container.querySelector('[data-b3d-mute]');
    const onboardEl = container.querySelector('[data-b3d-onboard]');
    const toastEl = container.querySelector('[data-b3d-toast]');
    const winEl = container.querySelector('[data-b3d-win]');
    const winBadgeEl = container.querySelector('[data-b3d-win-badge]');
    const winTitleEl = container.querySelector('[data-b3d-win-title]');
    const winMetaEl = container.querySelector('[data-b3d-win-meta]');
    const recsEl = container.querySelector('[data-b3d-recs]');
    const prevBtn = container.querySelector('[data-b3d-prev]');
    const nextBtn = container.querySelector('[data-b3d-next]');
    const spreadLbl = container.querySelector('[data-b3d-spread]');

    function isPanelExiting() {
      const panel = container.closest('.ad-mod-gm-panel');
      return Boolean(panel && panel.classList.contains('is-exiting'));
    }

    function getAudioCtx() {
      if (isMuted || destroyed) return null;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        if (!audioCtx) audioCtx = new AC();
        if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
          audioCtx.resume().catch(function () {});
        }
        return audioCtx;
      } catch (_) {
        return null;
      }
    }

    function closeAudio() {
      if (!audioCtx) return;
      try {
        if (typeof audioCtx.close === 'function') audioCtx.close().catch(function () {});
      } catch (_) {}
      audioCtx = null;
    }

    function playPageRustle() {
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const dur = 0.14;
        const sampleCount = Math.floor(ctx.sampleRate * dur);
        const buf = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < sampleCount; i += 1) {
          const env = Math.sin((i / sampleCount) * Math.PI);
          data[i] = (Math.random() * 2 - 1) * env * 0.25;
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1450;
        filter.Q.value = 1.1;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        src.start();
      } catch (_) {}
    }

    function playGoldenChime() {
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const notes = [880, 1108.73, 1318.51];
        for (let i = 0; i < notes.length; i += 1) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = i === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(notes[i], now + i * 0.065);
          gain.gain.setValueAtTime(0.001, now + i * 0.065);
          gain.gain.linearRampToValueAtTime(0.08, now + i * 0.065 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.065 + 0.42);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + i * 0.065);
          osc.stop(now + i * 0.065 + 0.44);
        }
      } catch (_) {}
    }

    function playVictoryChord() {
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
        for (let i = 0; i < notes.length; i += 1) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(notes[i], now + i * 0.045);
          gain.gain.setValueAtTime(0.001, now + i * 0.045);
          gain.gain.linearRampToValueAtTime(0.065, now + i * 0.045 + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.045 + 0.9);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + i * 0.045);
          osc.stop(now + i * 0.045 + 0.92);
        }
      } catch (_) {}
    }

    function dismissOnboarding() {
      if (onboardingDone) return;
      onboardingDone = true;
      if (onboardEl) onboardEl.classList.add('is-hidden');
    }

    function clearTimers() {
      if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
      if (hintGlowTimer) { clearTimeout(hintGlowTimer); hintGlowTimer = null; }
      if (prevBtn) prevBtn.classList.remove('is-hint-glow');
      if (nextBtn) nextBtn.classList.remove('is-hint-glow');
      if (rafId && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTs = 0;
    }

    function showToast(msg, isHero, durationMs) {
      toastText = msg;
      if (!toastEl) return;
      toastEl.textContent = msg;
      toastEl.classList.toggle('is-hero', Boolean(isHero));
      toastEl.hidden = false;
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        toastTimer = null;
        if (toastEl) {
          toastEl.hidden = true;
          toastEl.classList.remove('is-hero');
        }
      }, durationMs || 1500);
    }

    function getSymbolOnPage(pageIdx) {
      for (let i = 0; i < symbols.length; i += 1) {
        if (symbols[i].pageIdx === pageIdx) return symbols[i];
      }
      return null;
    }

    function buildResultPayload() {
      const rewardCode = score >= 1100 ? 'RAAMAT3D20' : (score >= 700 ? 'RAAMAT3D15' : 'RAAMAT3D10');
      return {
        module: 'book-3d',
        score: score,
        foundCount: foundCount,
        totalSymbols: SYMBOLS.length,
        elapsedSec: Math.round(ROUND_SECONDS - Math.max(0, timeLeft)),
        completed: finished,
        rewardCode: rewardCode
      };
    }

    function updateHud() {
      if (timeEl) timeEl.textContent = Math.max(0, Math.ceil(timeLeft)) + 's';
      if (badgesEl) {
        badgesEl.innerHTML = symbols.map(function (s) {
          const svg = SILHOUETTE_SVGS[s.id] || '';
          return '<span class="pm-b3d-sil' + (s.visualFound ? ' is-found' : '') + '" title="' + Core.escapeHtml(s.name + ' — ' + s.bookTitle) + '">' + svg + '</span>';
        }).join('');
      }
      if (comboEl) {
        if (combo >= 2 && !finished) {
          comboEl.textContent = '×' + combo;
          comboEl.hidden = false;
        } else {
          comboEl.hidden = true;
        }
      }
      if (muteBtn) {
        muteBtn.textContent = isMuted ? '🔇' : '🔊';
        muteBtn.classList.toggle('is-muted', isMuted);
        muteBtn.setAttribute('aria-pressed', isMuted ? 'true' : 'false');
      }
      const leftPg = currentSpread * 2 + 1;
      const rightPg = leftPg + 1;
      if (spreadLbl) spreadLbl.textContent = 'Lehed ' + leftPg + '–' + rightPg + ' / ' + PAGE_CONTENT.length;
      if (prevBtn) prevBtn.disabled = currentSpread <= 0 || finished;
      if (nextBtn) nextBtn.disabled = currentSpread >= LEAF_COUNT || finished;
    }

    function triggerHint() {
      if (destroyed || finished || pendingWinAfterHero) return;
      const unfound = symbols.filter(function (s) { return !s.found; });
      if (!unfound.length) return;
      // Leia lähim leidmata sümbol
      let nearest = unfound[0];
      let bestDist = Infinity;
      for (let i = 0; i < unfound.length; i += 1) {
        const sp = Math.floor(unfound[i].pageIdx / 2);
        const d = Math.abs(sp - currentSpread);
        if (d < bestDist) { bestDist = d; nearest = unfound[i]; }
      }
      const targetSpread = Math.floor(nearest.pageIdx / 2);
      if (prevBtn) prevBtn.classList.remove('is-hint-glow');
      if (nextBtn) nextBtn.classList.remove('is-hint-glow');
      if (hintGlowTimer) { clearTimeout(hintGlowTimer); hintGlowTimer = null; }

      if (targetSpread === currentSpread) {
        showToast('💡 Vihje: ' + nearest.name + ' peidab end otse sellel lehepaaril!', false, 1800);
      } else if (targetSpread > currentSpread) {
        showToast('💡 Vihje: Otsi kaugemalt peatükist →', false, 1800);
        if (nextBtn) nextBtn.classList.add('is-hint-glow');
      } else {
        showToast('💡 Vihje: ← Otsi varasemast peatükist', false, 1800);
        if (prevBtn) prevBtn.classList.add('is-hint-glow');
      }
      hintGlowTimer = setTimeout(function () {
        hintGlowTimer = null;
        if (prevBtn) prevBtn.classList.remove('is-hint-glow');
        if (nextBtn) nextBtn.classList.remove('is-hint-glow');
      }, 1900);
    }

    function finishGame(reason) {
      if (finished) return;
      finished = true;
      dismissOnboarding();
      if (reason === 'win' || reason === 'force-win') {
        const timeBonus = Math.max(100, Math.round(timeLeft * 14));
        score += timeBonus;
        playVictoryChord();
      }
      updateHud();
      if (winEl) {
        const res = buildResultPayload();
        const isWin = foundCount >= SYMBOLS.length || reason === 'force-win';
        if (winBadgeEl) {
          winBadgeEl.textContent = isWin ? '✨ Kõik 3 kuldset sümbolit leitud!' : '⏱ Aeg sai täis!';
        }
        if (winTitleEl) {
          winTitleEl.textContent = isWin ? 'Raamatuaarde leidja!' : 'Hea katse!';
        }
        if (winMetaEl) {
          winMetaEl.innerHTML =
            'Leitud <strong>' + res.foundCount + '/' + res.totalSymbols + '</strong> • Skoor <strong>' + res.score + ' pt</strong> • ' +
            'kood <strong>' + Core.escapeHtml(res.rewardCode) + '</strong>';
        }
        if (recsEl) {
          recsEl.innerHTML = symbols.map(function (s) {
            return (
              '<div class="pm-b3d-rec">' +
                '<div class="pm-b3d-rec__info">' +
                  '<span class="pm-b3d-rec__genre">' + Core.escapeHtml(s.icon + ' ' + s.bookGenre) + '</span>' +
                  '<span class="pm-b3d-rec__title">„' + Core.escapeHtml(s.bookTitle) + '“</span>' +
                '</div>' +
                '<a class="pm-b3d-rec__btn" href="' + Core.escapeHtml(s.bookUrl) + '" target="_blank" rel="noopener noreferrer" data-b3d-book-cta="' + Core.escapeHtml(s.id) + '">Vaata lähemalt / Osta</a>' +
              '</div>'
            );
          }).join('');
        }
        winEl.hidden = false;
      }
      const payload = buildResultPayload();
      Core.emit(container, 'scorechange', { module: 'book-3d', score: payload.score, delta: 0 }, opts.onScoreChange);
      Core.emit(container, 'complete', payload, opts.onComplete);
    }

    function redrawAllPages() {
      if (useWebGL) {
        if (baseLeftCanvas && baseLeftTex) {
          const s0 = getSymbolOnPage(0);
          renderPageCanvas(baseLeftCanvas, 0, s0, s0 ? s0.found : false);
          baseLeftTex.needsUpdate = true;
        }
        if (baseRightCanvas && baseRightTex) {
          const sLast = getSymbolOnPage(11);
          renderPageCanvas(baseRightCanvas, 11, sLast, sLast ? sLast.found : false);
          baseRightTex.needsUpdate = true;
        }
        for (let i = 0; i < leaves.length; i += 1) {
          const lf = leaves[i];
          const frontPageIdx = i * 2 + 1;
          const backPageIdx = i * 2 + 2;
          const sf = getSymbolOnPage(frontPageIdx);
          const sb = getSymbolOnPage(backPageIdx);
          renderPageCanvas(lf.frontCanvas, frontPageIdx, sf, sf ? sf.found : false);
          renderPageCanvas(lf.backCanvas, backPageIdx, sb, sb ? sb.found : false);
          lf.frontTex.needsUpdate = true;
          lf.backTex.needsUpdate = true;
        }
      } else {
        renderFallback2D();
      }
    }

    function disposeHeroAnim() {
      if (!activeHeroAnim) return;
      const anim = activeHeroAnim;
      activeHeroAnim = null;
      if (scene) {
        if (anim.heroGroup) scene.remove(anim.heroGroup);
        if (anim.sparkleGroup) scene.remove(anim.sparkleGroup);
      }
      for (let i = 0; i < anim.geos.length; i += 1) {
        try { anim.geos[i].dispose(); } catch (_) {}
      }
      for (let i = 0; i < anim.mats.length; i += 1) {
        try { anim.mats[i].dispose(); } catch (_) {}
      }
    }

    function buildHeroSymbol3D(THREE, symId) {
      const group = new THREE.Group();
      const geos = [];
      const mats = [];

      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xf7c948,
        emissive: 0x3b2400,
        emissiveIntensity: 0.24,
        roughness: 0.24,
        metalness: 0.86
      });
      const brightGoldMat = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0x452b00,
        emissiveIntensity: 0.2,
        roughness: 0.2,
        metalness: 0.9
      });
      mats.push(goldMat, brightGoldMat);

      if (symId === 'bookmark') {
        const bodyGeo = new THREE.BoxGeometry(0.42, 0.56, 0.08);
        const leftTailGeo = new THREE.ConeGeometry(0.15, 0.26, 4);
        const rightTailGeo = new THREE.ConeGeometry(0.15, 0.26, 4);
        const gemGeo = new THREE.OctahedronGeometry(0.11, 0);
        const ringGeo = new THREE.TorusGeometry(0.09, 0.026, 10, 20);
        geos.push(bodyGeo, leftTailGeo, rightTailGeo, gemGeo, ringGeo);

        const body = new THREE.Mesh(bodyGeo, goldMat);
        body.position.set(0, 0.06, 0);
        group.add(body);

        const lTail = new THREE.Mesh(leftTailGeo, goldMat);
        lTail.rotation.z = Math.PI;
        lTail.position.set(-0.11, -0.32, 0);
        group.add(lTail);

        const rTail = new THREE.Mesh(rightTailGeo, goldMat);
        rTail.rotation.z = Math.PI;
        rTail.position.set(0.11, -0.32, 0);
        group.add(rTail);

        const gem = new THREE.Mesh(gemGeo, brightGoldMat);
        gem.position.set(0, 0.14, 0.06);
        group.add(gem);

        const ring = new THREE.Mesh(ringGeo, brightGoldMat);
        ring.position.set(0, 0.4, 0);
        group.add(ring);
      } else if (symId === 'key') {
        const bowGeo = new THREE.TorusGeometry(0.22, 0.055, 12, 24);
        const shaftGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.62, 12);
        const collarGeo = new THREE.TorusGeometry(0.068, 0.022, 10, 18);
        const tooth1Geo = new THREE.BoxGeometry(0.14, 0.06, 0.055);
        const tooth2Geo = new THREE.BoxGeometry(0.11, 0.055, 0.055);
        geos.push(bowGeo, shaftGeo, collarGeo, tooth1Geo, tooth2Geo);

        const bow = new THREE.Mesh(bowGeo, goldMat);
        bow.position.set(-0.28, 0, 0);
        group.add(bow);

        const shaft = new THREE.Mesh(shaftGeo, goldMat);
        shaft.rotation.z = Math.PI * 0.5;
        shaft.position.set(0.2, 0, 0);
        group.add(shaft);

        const collar = new THREE.Mesh(collarGeo, brightGoldMat);
        collar.rotation.y = Math.PI * 0.5;
        collar.position.set(-0.04, 0, 0);
        group.add(collar);

        const t1 = new THREE.Mesh(tooth1Geo, brightGoldMat);
        t1.position.set(0.32, -0.09, 0);
        group.add(t1);

        const t2 = new THREE.Mesh(tooth2Geo, brightGoldMat);
        t2.position.set(0.45, -0.075, 0);
        group.add(t2);
      } else {
        // Kuldne kompass
        const caseGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.11, 28);
        const bezelGeo = new THREE.TorusGeometry(0.34, 0.04, 12, 28);
        const dialGeo = new THREE.CylinderGeometry(0.29, 0.29, 0.02, 24);
        const needleGeo = new THREE.ConeGeometry(0.065, 0.24, 4);
        const loopGeo = new THREE.TorusGeometry(0.08, 0.022, 10, 18);
        const dialMat = new THREE.MeshStandardMaterial({ color: 0xf6eedc, roughness: 0.78, metalness: 0.05 });
        const northMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.35 });
        const southMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35, metalness: 0.35 });
        geos.push(caseGeo, bezelGeo, dialGeo, needleGeo, loopGeo);
        mats.push(dialMat, northMat, southMat);

        const cMesh = new THREE.Mesh(caseGeo, goldMat);
        cMesh.rotation.x = Math.PI * 0.5;
        group.add(cMesh);

        const bezel = new THREE.Mesh(bezelGeo, brightGoldMat);
        bezel.position.set(0, 0, 0.04);
        group.add(bezel);

        const dial = new THREE.Mesh(dialGeo, dialMat);
        dial.rotation.x = Math.PI * 0.5;
        dial.position.set(0, 0, 0.055);
        group.add(dial);

        const nNeedle = new THREE.Mesh(needleGeo, northMat);
        nNeedle.position.set(0, 0.11, 0.08);
        group.add(nNeedle);

        const sNeedle = new THREE.Mesh(needleGeo, southMat);
        sNeedle.rotation.z = Math.PI;
        sNeedle.position.set(0, -0.11, 0.08);
        group.add(sNeedle);

        const loop = new THREE.Mesh(loopGeo, brightGoldMat);
        loop.position.set(0, 0.4, 0);
        group.add(loop);
      }

      return { group: group, geos: geos, mats: mats };
    }

    function spawnHeroSparkles(THREE, anim, origin, isFinal) {
      if (!scene || !anim) return;
      const count = isFinal ? 40 : 20;
      const sGroup = new THREE.Group();
      const pGeo = new THREE.OctahedronGeometry(isFinal ? 0.055 : 0.044, 0);
      anim.geos.push(pGeo);

      const palette = isFinal
        ? [0xfef08a, 0xf59e0b, 0x4ade80, 0xfb7185, 0x38bdf8]
        : [0xfef08a, 0xf59e0b, 0xfffbeb];
      const pMats = palette.map(function (col) {
        const m = new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 0.45,
          roughness: 0.25,
          metalness: 0.65,
          transparent: true,
          opacity: 1
        });
        anim.mats.push(m);
        return m;
      });

      const particles = [];
      for (let i = 0; i < count; i += 1) {
        const mesh = new THREE.Mesh(pGeo, pMats[i % pMats.length]);
        mesh.position.copy(origin);
        const theta = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const elev = (Math.random() - 0.25) * 1.4;
        const speed = (isFinal ? 1.55 : 1.15) + Math.random() * (isFinal ? 1.2 : 0.75);
        sGroup.add(mesh);
        particles.push({
          mesh: mesh,
          vx: Math.cos(theta) * speed,
          vy: Math.sin(elev) * speed + 0.55,
          vz: Math.sin(theta) * speed * 0.75,
          spinX: (Math.random() - 0.5) * 9,
          spinY: (Math.random() - 0.5) * 9,
          life: 0,
          maxLife: (isFinal ? 1.25 : 0.85) + Math.random() * 0.35
        });
      }

      scene.add(sGroup);
      anim.sparkleGroup = sGroup;
      anim.particles = particles;
      anim.particleMats = pMats;
    }

    function startHeroCelebration(sym, worldHitPos, pts, isFinal) {
      const THREE = window.THREE;
      if (!useWebGL || !THREE || !scene || !camera) {
        sym.visualFound = true;
        updateHud();
        playGoldenChime();
        showToast('✨ Leitud: ' + sym.name + '! +' + pts + ' pt • „' + sym.bookTitle + '“', true, 1650);
        if (isFinal) finishGame('win');
        return;
      }

      disposeHeroAnim();
      playGoldenChime();

      const built = buildHeroSymbol3D(THREE, sym.id);
      const heroGroup = built.group;
      const startPos = worldHitPos
        ? new THREE.Vector3(worldHitPos.x, worldHitPos.y + 0.08, worldHitPos.z)
        : new THREE.Vector3(0, 0.18, 0);

      const camDir = new THREE.Vector3();
      camera.getWorldDirection(camDir);
      const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
      const focusPos = camera.position.clone().addScaledVector(camDir, 2.35);
      const exitPos = focusPos.clone().addScaledVector(camUp, 1.38).addScaledVector(camDir, -0.25);

      heroGroup.position.copy(startPos);
      heroGroup.scale.setScalar(0.18);
      scene.add(heroGroup);

      activeHeroAnim = {
        sym: sym,
        pts: pts,
        combo: combo,
        isFinal: isFinal,
        heroGroup: heroGroup,
        sparkleGroup: null,
        particles: [],
        particleMats: [],
        geos: built.geos,
        mats: built.mats,
        startPos: startPos,
        focusPos: focusPos,
        exitPos: exitPos,
        elapsed: 0,
        flyInDur: 0.46,
        showcaseDur: isFinal ? 1.5 : 1.12,
        exitDur: 0.36,
        burstTriggered: false
      };
    }

    function updateHeroAnim(dt) {
      if (!activeHeroAnim || !camera) return;
      const THREE = window.THREE;
      const anim = activeHeroAnim;
      anim.elapsed += dt;

      const t1 = anim.flyInDur;
      const t2 = t1 + anim.showcaseDur;
      const t3 = t2 + anim.exitDur;

      if (anim.elapsed < t1) {
        // 1. Väljalend 3D-kaares kaamera ette (ease-out + kerge overshoot)
        const p = Math.min(1, anim.elapsed / t1);
        const c1 = 1.5;
        const c3 = c1 + 1;
        const backOut = 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
        const easeOut = 1 - Math.pow(1 - p, 3);
        const arcY = Math.sin(p * Math.PI) * 0.55;

        anim.heroGroup.position.lerpVectors(anim.startPos, anim.focusPos, easeOut);
        anim.heroGroup.position.y += arcY;
        const sc = 0.18 + (1.0 - 0.18) * backOut;
        anim.heroGroup.scale.setScalar(Math.max(0.05, sc));
        anim.heroGroup.quaternion.copy(camera.quaternion);
        anim.heroGroup.rotateY(p * Math.PI * 0.5);
      } else if (anim.elapsed < t2) {
        // 2. Pidulik esitlus esiplaanil: 360° pööre + kalle + vetruv skaalaimpulss + sädemepuhang
        const p = Math.min(1, (anim.elapsed - t1) / anim.showcaseDur);
        if (!anim.burstTriggered) {
          anim.burstTriggered = true;
          spawnHeroSparkles(THREE, anim, anim.focusPos, anim.isFinal);
          const comboTag = anim.combo >= 2 ? (' (×' + anim.combo + ')') : '';
          const msg = anim.isFinal
            ? ('🏆 ' + anim.sym.name + ' +' + anim.pts + ' pt' + comboTag + ' • „' + anim.sym.bookTitle + '“')
            : ('✨ Leitud: ' + anim.sym.name + '! +' + anim.pts + ' pt' + comboTag + ' • „' + anim.sym.bookTitle + '“');
          showToast(msg, true, anim.isFinal ? 1900 : 1500);
        }

        anim.heroGroup.position.copy(anim.focusPos);
        anim.heroGroup.position.y += Math.sin(p * Math.PI * 2) * 0.05;
        const pulse = 1 + 0.14 * Math.sin(p * Math.PI * 2) * Math.exp(-p * 2.2);
        anim.heroGroup.scale.setScalar(pulse);
        anim.heroGroup.quaternion.copy(camera.quaternion);
        anim.heroGroup.rotateY(Math.PI * 0.5 + p * Math.PI * 2);
        anim.heroGroup.rotateX(Math.sin(p * Math.PI * 2) * 0.18);
        anim.heroGroup.rotateZ(Math.cos(p * Math.PI * 2) * 0.1);
      } else if (anim.elapsed < t3) {
        // 3. Sujuv lend üles loenduri suunas ja kahanemine (siluett värvub kuldseks)
        const p = Math.min(1, (anim.elapsed - t2) / anim.exitDur);
        if (!anim.sym.visualFound && p >= 0.35) {
          anim.sym.visualFound = true;
          updateHud();
        }
        const easeIn = p * p * (3 - 2 * p);
        anim.heroGroup.position.lerpVectors(anim.focusPos, anim.exitPos, easeIn);
        anim.heroGroup.scale.setScalar(Math.max(0.02, 1 - easeIn * 0.94));
        anim.heroGroup.quaternion.copy(camera.quaternion);
        anim.heroGroup.rotateY(Math.PI * 2.5 + p * Math.PI * 0.8);
      } else {
        if (!anim.sym.visualFound) {
          anim.sym.visualFound = true;
          updateHud();
        }
        const shouldWin = anim.isFinal;
        disposeHeroAnim();
        if (shouldWin && !finished) {
          pendingWinAfterHero = false;
          finishGame('win');
        }
        return;
      }

      // Uuenda sädemete/konfeti osakesi
      if (anim.particles && anim.particles.length) {
        let minNorm = 1;
        for (let i = 0; i < anim.particles.length; i += 1) {
          const pt = anim.particles[i];
          pt.life += dt;
          const norm = Math.min(1, pt.life / pt.maxLife);
          if (norm < minNorm) minNorm = norm;
          pt.vy -= 1.85 * dt;
          pt.mesh.position.x += pt.vx * dt;
          pt.mesh.position.y += pt.vy * dt;
          pt.mesh.position.z += pt.vz * dt;
          pt.mesh.rotation.x += pt.spinX * dt;
          pt.mesh.rotation.y += pt.spinY * dt;
          const s = Math.max(0.01, 1 - norm);
          pt.mesh.scale.setScalar(s);
        }
        const fade = Math.max(0, 1 - minNorm);
        for (let m = 0; m < anim.particleMats.length; m += 1) {
          anim.particleMats[m].opacity = fade;
        }
      }
    }

    function collectSymbol(sym, worldHitPos) {
      if (!sym || sym.found || finished || pendingWinAfterHero) return;
      sym.found = true;
      foundCount += 1;
      const nowSec = ROUND_SECONDS - timeLeft;
      if (lastFindTime > 0 && (nowSec - lastFindTime) <= 12) {
        combo = Math.min(3, combo + 1);
      } else {
        combo = 1;
      }
      lastFindTime = nowSec;
      const pts = 250 * combo;
      score += pts;
      const isFinal = foundCount >= SYMBOLS.length;
      if (isFinal) pendingWinAfterHero = true;
      redrawAllPages();
      updateHud();
      Core.emit(container, 'scorechange', { module: 'book-3d', score: score, delta: pts }, opts.onScoreChange);
      startHeroCelebration(sym, worldHitPos, pts, isFinal);
    }

    function goToSpread(nextSpread) {
      const clamped = Math.max(0, Math.min(LEAF_COUNT, nextSpread));
      if (clamped !== currentSpread) {
        dismissOnboarding();
        playPageRustle();
      }
      currentSpread = clamped;
      for (let i = 0; i < leaves.length; i += 1) {
        leaves[i].targetAngle = i < currentSpread ? Math.PI : 0;
      }
      updateHud();
      if (!useWebGL) renderFallback2D();
    }

    // --- 2D Fallback (kui WebGL / Three.js pole saadaval) ---
    function renderFallback2D() {
      if (destroyed || !viewportEl) return;
      const leftIdx = currentSpread * 2;
      const rightIdx = currentSpread * 2 + 1;
      const sL = getSymbolOnPage(leftIdx);
      const sR = getSymbolOnPage(rightIdx);
      const infoL = PAGE_CONTENT[leftIdx] || PAGE_CONTENT[0];
      const infoR = PAGE_CONTENT[rightIdx] || PAGE_CONTENT[1];

      const symBtn = function (sym) {
        if (!sym) return '';
        return (
          '<button type="button" class="pm-b3d-fb-sym' + (sym.found ? ' is-found' : '') + '" data-fb-sym="' + sym.id + '" ' +
            'style="left:' + Math.round(sym.u * 76 + 12) + '%;top:' + Math.round((1 - sym.v) * 70 + 15) + '%" ' +
            'aria-label="' + Core.escapeHtml(sym.name) + '">' + sym.icon + '</button>'
        );
      };

      viewportEl.innerHTML =
        '<div class="pm-b3d-fb-book">' +
          '<div class="pm-b3d-fb-page pm-b3d-fb-page--left">' +
            '<span class="pm-b3d-fb-ch">' + Core.escapeHtml(infoL.chapter) + '</span>' +
            '<strong>' + Core.escapeHtml(infoL.title) + '</strong>' +
            '<p>' + Core.escapeHtml(infoL.lines.join(' ')) + '</p>' +
            symBtn(sL) +
          '</div>' +
          '<div class="pm-b3d-fb-page pm-b3d-fb-page--right">' +
            '<span class="pm-b3d-fb-ch">' + Core.escapeHtml(infoR.chapter) + '</span>' +
            '<strong>' + Core.escapeHtml(infoR.title) + '</strong>' +
            '<p>' + Core.escapeHtml(infoR.lines.join(' ')) + '</p>' +
            symBtn(sR) +
          '</div>' +
        '</div>';
    }

    // --- Three.js 3D-raamat ---
    function disposeThree() {
      disposeHeroAnim();
      if (renderer) {
        try {
          renderer.dispose();
          if (renderer.domElement && renderer.domElement.parentNode) {
            renderer.domElement.parentNode.removeChild(renderer.domElement);
          }
        } catch (_) {}
        renderer = null;
      }
      for (let i = 0; i < createdGeos.length; i += 1) {
        try { createdGeos[i].dispose(); } catch (_) {}
      }
      for (let i = 0; i < createdMats.length; i += 1) {
        try { createdMats[i].dispose(); } catch (_) {}
      }
      for (let i = 0; i < createdTexs.length; i += 1) {
        try { createdTexs[i].dispose(); } catch (_) {}
      }
      createdGeos = [];
      createdMats = [];
      createdTexs = [];
      leaves = [];
      popups = [];
      scene = null;
      camera = null;
      raycaster = null;
      bookGroup = null;
      baseLeftMesh = null;
      baseRightMesh = null;
    }

    function applyLeafBend(leaf) {
      const geo = leaf.geo;
      const pos = geo.attributes.position;
      const base = leaf.basePos;
      const ang = leaf.angle;
      const turnSin = Math.sin(ang);
      const lift = leaf.hoverLift || 0;
      const pageW = leaf.pageW;
      const pageH = leaf.pageH;
      // Väike virnakõrgus, et lehed ei lõikuks omavahel (z-fighting vaba)
      const restRightY = 0.032 + (LEAF_COUNT - leaf.index) * 0.008;
      const restLeftY = 0.032 + (leaf.index + 1) * 0.008;
      const baseY = restRightY + (restLeftY - restRightY) * (ang / Math.PI);

      for (let i = 0; i < pos.count; i += 1) {
        const bx = base[i * 3];     // 0 .. pageW
        const bz = base[i * 3 + 2]; // -pageH/2 .. +pageH/2
        const u = Math.max(0, Math.min(1, bx / pageW));
        const v = bz / pageH; // -0.5 .. +0.5 (alumine nurk v > 0)

        // Kaarjas paberipainutus keeramisel
        const lag = 0.36 * turnSin * Math.pow(u, 1.35);
        const localAng = Math.max(0, Math.min(Math.PI, ang - lag));
        const archY = Math.sin(u * Math.PI) * 0.42 * turnSin;
        const cornerCurl = lift > 0.002 ? (lift * 0.22 * u * u * Math.max(0, 0.55 + v)) : 0;

        const rx = bx * Math.cos(localAng);
        const ry = baseY + bx * Math.sin(localAng) * 0.24 + archY + cornerCurl;
        pos.setXYZ(i, rx, ry, bz);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    }

    function makePageTexture(canvas, flipX) {
      const THREE = window.THREE;
      const tex = new THREE.CanvasTexture(canvas);
      if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
      if ('encoding' in tex && THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
      tex.anisotropy = 4;
      if (flipX) {
        tex.wrapS = THREE.RepeatWrapping;
        tex.repeat.x = -1;
        tex.offset.x = 1;
      }
      createdTexs.push(tex);
      return tex;
    }

    function initThreeBook() {
      const THREE = window.THREE;
      if (!THREE || !THREE.WebGLRenderer) return false;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 0.88;
        if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) {
          renderer.outputColorSpace = THREE.SRGBColorSpace;
        } else if ('outputEncoding' in renderer && THREE.sRGBEncoding) {
          renderer.outputEncoding = THREE.sRGBEncoding;
        }
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        viewportEl.innerHTML = '';
        renderer.domElement.className = 'pm-b3d-canvas';
        viewportEl.appendChild(renderer.domElement);

        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(34, 1.5, 0.1, 40);
        camera.position.set(0, 5.4, 4.35);
        camera.lookAt(0, 0, 0.12);
        raycaster = new THREE.Raycaster();

        // Tasakaalustatud soe raamatukogu valgustus (ei põleta paberit üle)
        const hemi = new THREE.HemisphereLight(0xfff1dc, 0x3a2416, 0.42);
        scene.add(hemi);

        const dir = new THREE.DirectionalLight(0xffe7c6, 0.92);
        dir.position.set(4.6, 4.4, 2.8);
        dir.castShadow = true;
        dir.shadow.mapSize.width = 1024;
        dir.shadow.mapSize.height = 1024;
        dir.shadow.radius = 3;
        dir.shadow.bias = -0.0008;
        scene.add(dir);

        bookGroup = new THREE.Group();
        scene.add(bookGroup);

        const pageW = 2.02;
        const pageH = 2.66;

        // Kaaned ja selg
        const coverMat = new THREE.MeshStandardMaterial({ color: 0x4a1a18, roughness: 0.68, metalness: 0.12 });
        const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a038, roughness: 0.36, metalness: 0.68 });
        const blockMat = new THREE.MeshStandardMaterial({ color: 0xdccdb1, roughness: 0.92, metalness: 0.0, emissive: 0x000000 });
        createdMats.push(coverMat, goldMat, blockMat);

        const coverGeo = new THREE.BoxGeometry(pageW + 0.16, 0.11, pageH + 0.2);
        const blockGeo = new THREE.BoxGeometry(pageW, 0.14, pageH);
        const spineGeo = new THREE.CylinderGeometry(0.16, 0.16, pageH + 0.2, 16);
        const cornerGeo = new THREE.BoxGeometry(0.26, 0.125, 0.26);
        createdGeos.push(coverGeo, blockGeo, spineGeo, cornerGeo);

        const leftCover = new THREE.Mesh(coverGeo, coverMat);
        leftCover.position.set(-(pageW * 0.5 + 0.06), -0.14, 0);
        leftCover.receiveShadow = true;
        bookGroup.add(leftCover);

        const rightCover = new THREE.Mesh(coverGeo, coverMat);
        rightCover.position.set(pageW * 0.5 + 0.06, -0.14, 0);
        rightCover.receiveShadow = true;
        bookGroup.add(rightCover);

        const spine = new THREE.Mesh(spineGeo, coverMat);
        spine.rotation.x = Math.PI * 0.5;
        spine.position.set(0, -0.16, 0);
        bookGroup.add(spine);

        // Kuldsed nurgakaunistused kaantel
        [
          [-(pageW + 0.01), -(pageH * 0.5 - 0.03)],
          [-(pageW + 0.01), (pageH * 0.5 - 0.03)],
          [(pageW + 0.01), -(pageH * 0.5 - 0.03)],
          [(pageW + 0.01), (pageH * 0.5 - 0.03)]
        ].forEach(function (pt) {
          const cMesh = new THREE.Mesh(cornerGeo, goldMat);
          cMesh.position.set(pt[0], -0.135, pt[1]);
          bookGroup.add(cMesh);
        });

        const leftBlock = new THREE.Mesh(blockGeo, blockMat);
        leftBlock.position.set(-pageW * 0.5, -0.04, 0);
        leftBlock.receiveShadow = true;
        bookGroup.add(leftBlock);

        const rightBlock = new THREE.Mesh(blockGeo, blockMat);
        rightBlock.position.set(pageW * 0.5, -0.04, 0);
        rightBlock.receiveShadow = true;
        bookGroup.add(rightBlock);

        // Alus-vasak (leht 0) ja alus-parem (leht 11)
        const basePageGeo = new THREE.PlaneGeometry(pageW, pageH);
        basePageGeo.rotateX(-Math.PI * 0.5);
        createdGeos.push(basePageGeo);

        baseLeftCanvas = document.createElement('canvas');
        baseLeftCanvas.width = 512;
        baseLeftCanvas.height = 680;
        baseLeftTex = makePageTexture(baseLeftCanvas, false);
        const baseLeftMat = new THREE.MeshStandardMaterial({ map: baseLeftTex, roughness: 0.92, metalness: 0.0, emissive: 0x000000 });
        createdMats.push(baseLeftMat);
        baseLeftMesh = new THREE.Mesh(basePageGeo, baseLeftMat);
        baseLeftMesh.position.set(-pageW * 0.5, 0.032, 0);
        baseLeftMesh.receiveShadow = true;
        baseLeftMesh.userData = { pageIdx: 0 };
        bookGroup.add(baseLeftMesh);

        baseRightCanvas = document.createElement('canvas');
        baseRightCanvas.width = 512;
        baseRightCanvas.height = 680;
        baseRightTex = makePageTexture(baseRightCanvas, false);
        const baseRightMat = new THREE.MeshStandardMaterial({ map: baseRightTex, roughness: 0.92, metalness: 0.0, emissive: 0x000000 });
        createdMats.push(baseRightMat);
        baseRightMesh = new THREE.Mesh(basePageGeo, baseRightMat);
        baseRightMesh.position.set(pageW * 0.5, 0.032, 0);
        baseRightMesh.receiveShadow = true;
        baseRightMesh.userData = { pageIdx: 11 };
        bookGroup.add(baseRightMesh);

        // 5 painduvat mitme segmendiga 3D-lehte
        leaves = [];
        for (let i = 0; i < LEAF_COUNT; i += 1) {
          const geo = new THREE.PlaneGeometry(pageW, pageH, 20, 4);
          geo.rotateX(-Math.PI * 0.5);
          geo.translate(pageW * 0.5, 0, 0); // Selg (pivot) on X = 0
          createdGeos.push(geo);

          const basePos = new Float32Array(geo.attributes.position.array);

          const frontCanvas = document.createElement('canvas');
          frontCanvas.width = 512;
          frontCanvas.height = 680;
          const backCanvas = document.createElement('canvas');
          backCanvas.width = 512;
          backCanvas.height = 680;

          const frontTex = makePageTexture(frontCanvas, false);
          const backTex = makePageTexture(backCanvas, true);

          const frontMat = new THREE.MeshStandardMaterial({
            map: frontTex,
            roughness: 0.92,
            metalness: 0.0,
            emissive: 0x000000,
            side: THREE.FrontSide
          });
          const backMat = new THREE.MeshStandardMaterial({
            map: backTex,
            roughness: 0.92,
            metalness: 0.0,
            emissive: 0x000000,
            side: THREE.BackSide
          });
          createdMats.push(frontMat, backMat);

          const frontMesh = new THREE.Mesh(geo, frontMat);
          frontMesh.castShadow = true;
          frontMesh.receiveShadow = true;
          frontMesh.userData = { leafIndex: i, side: 'front', pageIdx: i * 2 + 1 };

          const backMesh = new THREE.Mesh(geo, backMat);
          backMesh.castShadow = true;
          backMesh.receiveShadow = true;
          backMesh.userData = { leafIndex: i, side: 'back', pageIdx: i * 2 + 2 };

          bookGroup.add(frontMesh);
          bookGroup.add(backMesh);

          const leafObj = {
            index: i,
            pageW: pageW,
            pageH: pageH,
            geo: geo,
            basePos: basePos,
            frontMesh: frontMesh,
            backMesh: backMesh,
            frontCanvas: frontCanvas,
            backCanvas: backCanvas,
            frontTex: frontTex,
            backTex: backTex,
            angle: 0,
            targetAngle: 0,
            hoverLift: 0,
            targetHoverLift: 0
          };
          applyLeafBend(leafObj);
          leaves.push(leafObj);
        }

        // Protseduurilised 3D matt-paberist pop-up detailid igal lehepaaril (0..5)
        const paperLightMat = new THREE.MeshStandardMaterial({ color: 0xf0e6d2, roughness: 0.93, metalness: 0.0, emissive: 0x000000 });
        const paperMidMat = new THREE.MeshStandardMaterial({ color: 0xe2d3b8, roughness: 0.94, metalness: 0.0, emissive: 0x000000 });
        const paperDarkMat = new THREE.MeshStandardMaterial({ color: 0xd0bc9a, roughness: 0.95, metalness: 0.0, emissive: 0x000000 });
        createdMats.push(paperLightMat, paperMidMat, paperDarkMat);

        const popConeLg = new THREE.ConeGeometry(0.28, 0.72, 4);
        const popConeSm = new THREE.ConeGeometry(0.2, 0.5, 4);
        const popBoxTall = new THREE.BoxGeometry(0.18, 0.62, 0.14);
        const popBoxWide = new THREE.BoxGeometry(0.46, 0.24, 0.16);
        const popCyl = new THREE.CylinderGeometry(0.12, 0.15, 0.64, 12);
        const popRoof = new THREE.ConeGeometry(0.16, 0.26, 12);
        const popSail = new THREE.ConeGeometry(0.26, 0.58, 3);
        const popHull = new THREE.BoxGeometry(0.54, 0.14, 0.2);
        createdGeos.push(popConeLg, popConeSm, popBoxTall, popBoxWide, popCyl, popRoof, popSail, popHull);

        popups = [];
        for (let s = 0; s <= LEAF_COUNT; s += 1) {
          const pGroup = new THREE.Group();
          pGroup.position.set(0, 0.06, -0.14);

          if (s === 0) {
            // Raamatukogu paberist riiulikaar
            const lCol = new THREE.Mesh(popBoxTall, paperMidMat); lCol.position.set(-0.22, 0.31, 0);
            const rCol = new THREE.Mesh(popBoxTall, paperMidMat); rCol.position.set(0.22, 0.31, 0);
            const topBar = new THREE.Mesh(popBoxWide, paperLightMat); topBar.position.set(0, 0.62, 0);
            const shelf = new THREE.Mesh(popBoxWide, paperDarkMat); shelf.position.set(0, 0.28, 0.02);
            pGroup.add(lCol, rCol, topBar, shelf);
          } else if (s === 1) {
            // Paberist mäetipud
            const m1 = new THREE.Mesh(popConeLg, paperLightMat); m1.position.set(0, 0.36, 0); m1.rotation.y = Math.PI * 0.25;
            const m2 = new THREE.Mesh(popConeSm, paperMidMat); m2.position.set(-0.26, 0.25, 0.06); m2.rotation.y = Math.PI * 0.2;
            const m3 = new THREE.Mesh(popConeSm, paperDarkMat); m3.position.set(0.25, 0.25, -0.04); m3.rotation.y = Math.PI * 0.3;
            pGroup.add(m1, m2, m3);
          } else if (s === 2) {
            // Paberist purjelaev
            const hull = new THREE.Mesh(popHull, paperDarkMat); hull.position.set(0, 0.08, 0);
            const sail1 = new THREE.Mesh(popSail, paperLightMat); sail1.position.set(-0.04, 0.42, 0);
            const sail2 = new THREE.Mesh(popConeSm, paperMidMat); sail2.position.set(0.16, 0.34, 0.02);
            pGroup.add(hull, sail1, sail2);
          } else if (s === 3) {
            // Paberist loss tornidega
            const keep = new THREE.Mesh(popBoxWide, paperLightMat); keep.position.set(0, 0.18, 0); keep.scale.y = 1.4;
            const tL = new THREE.Mesh(popBoxTall, paperMidMat); tL.position.set(-0.24, 0.31, 0);
            const tR = new THREE.Mesh(popBoxTall, paperMidMat); tR.position.set(0.24, 0.31, 0);
            const spL = new THREE.Mesh(popRoof, paperDarkMat); spL.position.set(-0.24, 0.74, 0);
            const spR = new THREE.Mesh(popRoof, paperDarkMat); spR.position.set(0.24, 0.74, 0);
            pGroup.add(keep, tL, tR, spL, spR);
          } else if (s === 4) {
            // Tähetorn / majakas
            const tower = new THREE.Mesh(popCyl, paperLightMat); tower.position.set(0, 0.32, 0);
            const dome = new THREE.Mesh(popRoof, paperDarkMat); dome.position.set(0, 0.75, 0);
            const wing = new THREE.Mesh(popBoxWide, paperMidMat); wing.position.set(0, 0.14, 0.04);
            pGroup.add(tower, dome, wing);
          } else {
            // Krooni-paviljon
            const col1 = new THREE.Mesh(popCyl, paperLightMat); col1.position.set(-0.2, 0.28, 0); col1.scale.set(0.65, 0.85, 0.65);
            const col2 = new THREE.Mesh(popCyl, paperLightMat); col2.position.set(0.2, 0.28, 0); col2.scale.set(0.65, 0.85, 0.65);
            const roof = new THREE.Mesh(popConeLg, paperMidMat); roof.position.set(0, 0.66, 0); roof.scale.set(1.25, 0.55, 0.85); roof.rotation.y = Math.PI * 0.25;
            pGroup.add(col1, col2, roof);
          }

          pGroup.traverse(function (ch) {
            if (ch.isMesh) {
              ch.castShadow = true;
              ch.receiveShadow = true;
            }
          });
          pGroup.scale.set(1, 0.001, 1);
          pGroup.visible = false;
          bookGroup.add(pGroup);
          popups.push({ spreadIndex: s, group: pGroup });
        }

        resizeThree();
        return true;
      } catch (_) {
        disposeThree();
        return false;
      }
    }

    function resizeThree() {
      if (!useWebGL || !renderer || !camera || !stageEl) return;
      const rect = stageEl.getBoundingClientRect();
      const w = Math.max(180, Math.floor(rect.width || 360));
      const h = Math.max(140, Math.floor(rect.height || 240));
      camera.aspect = w / h;
      // Kohanda kaugust kitsaste bänneriformaatide (3:4, portrait, 1:1) jaoks
      const aspectFactor = camera.aspect < 1.25 ? (1.28 / Math.max(0.55, camera.aspect)) : 1;
      baseCamPos.x = 0;
      baseCamPos.y = 5.2 * aspectFactor;
      baseCamPos.z = 4.15 * aspectFactor;
      camera.position.set(baseCamPos.x, baseCamPos.y, baseCamPos.z);
      camera.lookAt(0, 0, 0.12);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    }

    function getVisiblePageMeshes() {
      const list = [];
      if (currentSpread === 0 && baseLeftMesh) list.push(baseLeftMesh);
      else if (currentSpread > 0 && leaves[currentSpread - 1]) list.push(leaves[currentSpread - 1].backMesh);

      if (currentSpread < LEAF_COUNT && leaves[currentSpread]) list.push(leaves[currentSpread].frontMesh);
      else if (baseRightMesh) list.push(baseRightMesh);
      return list;
    }

    function raycastBook(clientX, clientY) {
      if (!useWebGL || !renderer || !camera || !raycaster) return null;
      const rect = renderer.domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
      const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera({ x: ndcX, y: ndcY }, camera);
      const hits = raycaster.intersectObjects(getVisiblePageMeshes(), false);
      return hits.length ? hits[0] : null;
    }

    function tick(ts) {
      if (destroyed || isPanelExiting()) {
        rafId = null;
        return;
      }
      if (document.hidden) {
        lastTs = ts;
        rafId = window.requestAnimationFrame(tick);
        return;
      }
      const dt = lastTs ? Math.min(0.033, Math.max(0, (ts - lastTs) * 0.001)) : 0.016;
      lastTs = ts;

      if (!finished && !pendingWinAfterHero) {
        const prevSec = Math.ceil(timeLeft);
        timeLeft = Math.max(0, timeLeft - dt);
        if (Math.ceil(timeLeft) !== prevSec) updateHud();
        if (timeLeft <= 0) finishGame('timeout');
      }

      if (Math.abs(score - displayedScore) > 0.5) {
        displayedScore += (score - displayedScore) * Math.min(1, dt * 11);
        if (scoreEl) scoreEl.textContent = String(Math.round(displayedScore));
      } else if (displayedScore !== score) {
        displayedScore = score;
        if (scoreEl) scoreEl.textContent = String(Math.round(score));
      }

      if (useWebGL && renderer && scene && camera) {
        // Esimese sekundi onboarding: kergita parema lehe alumist nurka korra õrnalt
        if (!onboardingDone && !finished && currentSpread === 0 && leaves[0] && !dragTurn) {
          onboardingElapsed += dt;
          if (onboardingElapsed <= 2.4) {
            const wave = Math.sin((onboardingElapsed / 2.4) * Math.PI);
            leaves[0].targetHoverLift = Math.max(leaves[0].targetHoverLift, wave * 0.95);
          } else if (onboardingElapsed > 4.2) {
            dismissOnboarding();
          }
        }

        // Sujuv lehtede inerts ja hover-nurgatõste
        for (let i = 0; i < leaves.length; i += 1) {
          const lf = leaves[i];
          let changed = false;
          if (!dragTurn || dragTurn.leafIdx !== i) {
            const diff = lf.targetAngle - lf.angle;
            if (Math.abs(diff) > 0.002) {
              lf.angle += diff * Math.min(1, dt * 10.5);
              changed = true;
            } else if (lf.angle !== lf.targetAngle) {
              lf.angle = lf.targetAngle;
              changed = true;
            }
          } else {
            changed = true;
          }
          const hDiff = lf.targetHoverLift - lf.hoverLift;
          if (Math.abs(hDiff) > 0.003) {
            lf.hoverLift += hDiff * Math.min(1, dt * 14);
            changed = true;
          }
          if (changed) applyLeafBend(lf);
        }

        // 3D paberist pop-up elementide sujuv püsti tõusmine ja lapikuks klappimine
        for (let p = 0; p < popups.length; p += 1) {
          const pop = popups[p];
          const s = pop.spreadIndex;
          const leftReady = s === 0 ? 1 : (leaves[s - 1].angle / Math.PI);
          const rightReady = s === LEAF_COUNT ? 1 : (1 - leaves[s].angle / Math.PI);
          const openAmt = Math.max(0, Math.min(1, leftReady * rightReady));
          const eased = 1 - Math.pow(1 - openAmt, 3);
          pop.group.visible = eased > 0.015;
          if (pop.group.visible) {
            pop.group.scale.set(1, Math.max(0.01, eased), 1);
            pop.group.rotation.x = (1 - eased) * (-Math.PI * 0.46);
          }
        }

        // Peen 2–3° kaamera hiire-parallaks sujuva sumbumisega
        if (!Core.prefersReducedMotion()) {
          const damp = Math.min(1, dt * 5.2);
          smoothParallax.x += (pointerParallax.x - smoothParallax.x) * damp;
          smoothParallax.y += (pointerParallax.y - smoothParallax.y) * damp;
          camera.position.set(
            baseCamPos.x + smoothParallax.x * 0.28,
            baseCamPos.y - smoothParallax.y * 0.16,
            baseCamPos.z + smoothParallax.y * 0.14
          );
          camera.lookAt(0, 0, 0.12);
        }
        if (activeHeroAnim) updateHeroAnim(dt);
        renderer.render(scene, camera);
      }

      rafId = window.requestAnimationFrame(tick);
    }

    function forceWin() {
      if (destroyed) return;
      disposeHeroAnim();
      pendingWinAfterHero = false;
      symbols.forEach(function (s) { s.found = true; s.visualFound = true; });
      foundCount = SYMBOLS.length;
      if (score < 980) score = 980;
      redrawAllPages();
      finishGame('force-win');
    }

    function reset() {
      if (destroyed) return;
      clearTimers();
      disposeHeroAnim();
      pendingWinAfterHero = false;
      dragTurn = null;
      symbols = assignHiddenSymbols();
      foundCount = 0;
      combo = 0;
      lastFindTime = 0;
      onboardingDone = false;
      onboardingElapsed = 0;
      score = 0;
      displayedScore = 0;
      timeLeft = ROUND_SECONDS;
      currentSpread = 0;
      finished = false;
      if (winEl) winEl.hidden = true;
      if (toastEl) toastEl.hidden = true;
      if (onboardEl) onboardEl.classList.remove('is-hidden');
      if (scoreEl) scoreEl.textContent = '0';

      for (let i = 0; i < leaves.length; i += 1) {
        leaves[i].angle = 0;
        leaves[i].targetAngle = 0;
        leaves[i].hoverLift = 0;
        leaves[i].targetHoverLift = 0;
        applyLeafBend(leaves[i]);
      }
      redrawAllPages();
      updateHud();
      Core.emit(container, 'scorechange', { module: 'book-3d', score: 0, delta: 0 }, opts.onScoreChange);
      rafId = window.requestAnimationFrame(tick);
    }

    // --- Interaktsioon: 3D lehe lohistamine, hover-nurgatõste ja UV sümboliklõps ---
    function onPointerDown(ev) {
      if (destroyed || finished || !useWebGL) return;
      if (ev.button !== undefined && ev.button !== 0) return;
      if (!viewportEl.contains(ev.target)) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const relX = (ev.clientX - rect.left) / Math.max(1, rect.width);
      // Määra, kumba lehte kasutaja haarab (parem pool -> järgmine leht, vasak pool -> eelmine leht)
      let leafIdx = -1;
      if (relX >= 0.5 && currentSpread < LEAF_COUNT) leafIdx = currentSpread;
      else if (relX < 0.5 && currentSpread > 0) leafIdx = currentSpread - 1;
      dragTurn = {
        leafIdx: leafIdx,
        startX: ev.clientX,
        startY: ev.clientY,
        startAngle: leafIdx >= 0 ? leaves[leafIdx].angle : 0,
        moved: false,
        pointerId: ev.pointerId
      };
    }

    function onPointerMove(ev) {
      if (destroyed || !useWebGL || !renderer) return;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width && rect.height) {
        pointerParallax.x = Math.max(-1, Math.min(1, ((ev.clientX - rect.left) / rect.width - 0.5) * 2));
        pointerParallax.y = Math.max(-1, Math.min(1, ((ev.clientY - rect.top) / rect.height - 0.5) * 2));
      }

      if (dragTurn && ev.pointerId === dragTurn.pointerId) {
        const dx = ev.clientX - dragTurn.startX;
        if (!dragTurn.moved && Math.abs(dx) > 8 && dragTurn.leafIdx >= 0) {
          dragTurn.moved = true;
        }
        if (dragTurn.moved && dragTurn.leafIdx >= 0) {
          const span = Math.max(140, rect.width * 0.45);
          const nextAng = Math.max(0, Math.min(Math.PI, dragTurn.startAngle - (dx / span) * Math.PI));
          leaves[dragTurn.leafIdx].angle = nextAng;
          leaves[dragTurn.leafIdx].targetAngle = nextAng;
          leaves[dragTurn.leafIdx].targetHoverLift = 0;
        }
        return;
      }

      // Hover-vihje: kergita parema või vasaku pealmise lehe nurka kursori all
      if (!finished) {
        const relX = (ev.clientX - rect.left) / Math.max(1, rect.width);
        const inside = ev.clientX >= rect.left && ev.clientX <= rect.right && ev.clientY >= rect.top && ev.clientY <= rect.bottom;
        for (let i = 0; i < leaves.length; i += 1) {
          let lift = 0;
          if (inside && i === currentSpread && relX > 0.68) lift = 1;
          else if (inside && i === currentSpread - 1 && relX < 0.32) lift = 0.85;
          leaves[i].targetHoverLift = lift;
        }
      }
    }

    function onPointerUp(ev) {
      if (!dragTurn || ev.pointerId !== dragTurn.pointerId) return;
      const dtState = dragTurn;
      dragTurn = null;

      if (dtState.moved && dtState.leafIdx >= 0) {
        const lf = leaves[dtState.leafIdx];
        const prevSpread = currentSpread;
        if (lf.angle >= Math.PI * 0.48) {
          lf.targetAngle = Math.PI;
          currentSpread = Math.max(currentSpread, dtState.leafIdx + 1);
        } else {
          lf.targetAngle = 0;
          currentSpread = Math.min(currentSpread, dtState.leafIdx);
        }
        dismissOnboarding();
        if (currentSpread !== prevSpread) playPageRustle();
        updateHud();
        return;
      }

      // Lühike klõps: kontrolli esmalt UV-tabamust peidetud kuldsele sümbolile!
      const hit = raycastBook(ev.clientX, ev.clientY);
      if (hit && hit.object && hit.uv) {
        const pageIdx = hit.object.userData.pageIdx;
        const sym = getSymbolOnPage(pageIdx);
        // BackSide tekstuur on X-suunas peegeldatud (repeat.x = -1), arvuta täpne tekstuur-U
        const isBack = hit.object.userData.side === 'back';
        const hitU = isBack ? (1 - hit.uv.x) : hit.uv.x;
        const hitV = hit.uv.y;
        if (sym && !sym.found) {
          const dist = Math.hypot(hitU - sym.u, hitV - sym.v);
          if (dist <= 0.16) {
            collectSymbol(sym, hit.point);
            return;
          }
        }
        // Kui klõpsati lehe välisserva, keera lehte sujuvalt
        if (!isBack && hitU > 0.72 && currentSpread < LEAF_COUNT) {
          goToSpread(currentSpread + 1);
        } else if ((isBack || pageIdx === 0) && hitU < 0.28 && currentSpread > 0) {
          goToSpread(currentSpread - 1);
        }
      }
    }

    function onRootClick(ev) {
      if (destroyed) return;
      const fbSym = ev.target.closest('[data-fb-sym]');
      if (fbSym) {
        const sid = fbSym.getAttribute('data-fb-sym');
        const foundSym = symbols.find(function (s) { return s.id === sid; });
        if (foundSym) collectSymbol(foundSym);
        return;
      }
      if (ev.target.closest('[data-b3d-hint]')) { triggerHint(); return; }
      if (ev.target.closest('[data-b3d-mute]')) {
        isMuted = !isMuted;
        if (isMuted) closeAudio();
        updateHud();
        return;
      }
      const bookCta = ev.target.closest('[data-b3d-book-cta]');
      if (bookCta) {
        Core.emit(container, 'cta', {
          module: 'book-3d',
          symbolId: bookCta.getAttribute('data-b3d-book-cta')
        }, opts.onCta);
        return;
      }
      if (ev.target.closest('[data-b3d-prev]')) { goToSpread(currentSpread - 1); return; }
      if (ev.target.closest('[data-b3d-next]')) { goToSpread(currentSpread + 1); return; }
      if (ev.target.closest('[data-b3d-restart]')) { reset(); return; }
      if (ev.target.closest('[data-b3d-continue]')) {
        const payload = buildResultPayload();
        Core.emit(container, 'submit', payload, opts.onSubmit);
        if (typeof opts.onContinue === 'function') {
          try { opts.onContinue(payload); } catch (_) {}
        }
      }
    }

    useWebGL = initThreeBook();

    rootEl.addEventListener('click', onRootClick);
    viewportEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    if (typeof window.ResizeObserver === 'function') {
      resizeObs = new window.ResizeObserver(function () {
        if (!destroyed && !isPanelExiting()) resizeThree();
      });
      resizeObs.observe(stageEl);
    }

    const parentPanel = container.closest('.ad-mod-gm-panel');
    if (parentPanel && typeof window.MutationObserver === 'function') {
      panelExitObs = new window.MutationObserver(function () {
        if (parentPanel.classList.contains('is-exiting')) {
          clearTimers();
          disposeHeroAnim();
          closeAudio();
        }
      });
      panelExitObs.observe(parentPanel, { attributes: true, attributeFilter: ['class'] });
    }

    reset();

    return {
      reset: reset,
      forceWin: forceWin,
      getState: buildResultPayload,
      destroy: function () {
        if (destroyed) return;
        destroyed = true;
        clearTimers();
        if (resizeObs) {
          try { resizeObs.disconnect(); } catch (_) {}
          resizeObs = null;
        }
        if (panelExitObs) {
          try { panelExitObs.disconnect(); } catch (_) {}
          panelExitObs = null;
        }
        rootEl.removeEventListener('click', onRootClick);
        viewportEl.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
        closeAudio();
        disposeThree();
        container.innerHTML = '';
        Core.emit(container, 'close', { module: 'book-3d' }, opts.onClose);
      }
    };
  }

  AdModules.Book3DGame = Object.freeze({
    mount: mount,
    SYMBOLS: SYMBOLS
  });
})(window);
