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

  const LEAF_COUNT = 5;       // 5 pööratavat 3D-lehte -> 6 avatud paarislehte (12 lehekülge)
  const ROUND_SECONDS = 45;
  const FIND_TIME_BONUS = 10;
  const LEVEL2_TIME_BONUS = 15;
  const TOTAL_TARGET_ITEMS = 5;

  const LEVELS = Object.freeze([
    { id: 1, title: 'Mõisa aida öö', itemIds: ['coin', 'key'] },
    { id: 2, title: 'Krati salaplaan', itemIds: ['contract', 'brooch', 'stencil'] }
  ]);

  const SYMBOLS = Object.freeze([
    {
      id: 'coin',
      name: 'Vana hõberaha',
      shortName: 'Hõberaha',
      icon: '🪙',
      stamp: 'HÕBERAHA • RISTTEE',
      riddle: '„Ristteel maksab ainult päris hõbe…“',
      desc: 'Hõbemünt, millega ristteel Vanapaganaga kaubeldakse.',
      bookGenre: 'Andrus Kivirähk',
      bookTitle: 'Rehepapp ehk November',
      bookUrl: 'https://rahvaraamat.ee'
    },
    {
      id: 'key',
      name: 'Mõisa lame võti',
      shortName: 'Mõisa võti',
      icon: '🗝️',
      stamp: 'MÕISA AIT • SALAVÕTI',
      riddle: '„Mõisa aida uks ei avane palja sõnaga…“',
      desc: 'Raske sepisvõti, mis avab mõisa viljaaida salaukse.',
      bookGenre: 'Andrus Kivirähk',
      bookTitle: 'Rehepapp ehk November',
      bookUrl: 'https://rahvaraamat.ee'
    },
    {
      id: 'contract',
      name: 'Vanapagana lepinguleht',
      shortName: 'Lepinguleht',
      icon: '📜',
      stamp: 'KOLM TILKA • NOVEMBER',
      riddle: '„Kolm punast tilka pärgamendil…“',
      desc: 'Kolme punase tilgaga kinnitatud lepinguleht ristteelt.',
      bookGenre: 'Andrus Kivirähk',
      bookTitle: 'Rehepapp ehk November',
      bookUrl: 'https://rahvaraamat.ee'
    },
    {
      id: 'brooch',
      name: 'Hõbesõlg',
      shortName: 'Hõbesõlg',
      icon: '✴️',
      stamp: 'MÕISA KAMBER • SÕLG',
      riddle: '„Perenaise sõlg helgib kuuvalgel…“',
      desc: 'Perenaise hõbesõlg, mis helgib novembrikuu kuuvalgel.',
      bookGenre: 'Andrus Kivirähk',
      bookTitle: 'Rehepapp ehk November',
      bookUrl: 'https://rahvaraamat.ee'
    },
    {
      id: 'stencil',
      name: 'Krati paberšabloon',
      shortName: 'Krati šabloon',
      icon: '📐',
      stamp: 'KRATI TÖÖTUBA • PLAAN',
      riddle: '„Kuidas vankrirattast ja luuast kratt saab…“',
      desc: 'Krati meisterdamise salajane paberjoonis töötoast.',
      bookGenre: 'Andrus Kivirähk',
      bookTitle: 'Rehepapp ehk November',
      bookUrl: 'https://rahvaraamat.ee'
    }
  ]);

  const KRATT_TAUNTS = Object.freeze([
    'Kratt naerab! -25 pt',
    'Vaid vana nööp! -25 pt',
    'Kratt sahistab nurgas! -25 pt',
    'Tühi õlekõrs! -25 pt'
  ]);

  const SILHOUETTE_SVGS = Object.freeze({
    coin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 3a7 7 0 1 1-7 7 7 7 0 0 1 7-7zm-1.1 2.6a4.4 4.4 0 1 0 3.7 6.8 3.6 3.6 0 1 1-3.7-6.8z"/></svg>',
    key: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 14a4.5 4.5 0 1 1 4.24-6H21v3h-2v2h-2v-2h-2v2h-2v-2h-1.26A4.5 4.5 0 0 1 7.5 14zm0-6.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"/></svg>',
    contract: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h11l3 3v15H5V3zm2 4v2h8V7H7zm0 4v2h10v-2H7zm0 4v2h6v-2H7zm9.5 1.2c-.8 0-1.5.7-1.5 1.5s.7 1.5 1.5 1.5 1.5-.7 1.5-1.5-.7-1.5-1.5-1.5z"/></svg>',
    brooch: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 4a6 6 0 1 1-6 6 6 6 0 0 1 6-6zm0 3.2a2.8 2.8 0 1 0 2.8 2.8A2.8 2.8 0 0 0 12 9.2z"/></svg>',
    stencil: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v16H4V4zm2 2v12h12V6H6zm6 2 4 4-4 4-4-4 4-4z"/></svg>'
  });

  function formatClock(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const mm = Math.floor(s / 60);
    const ss = s % 60;
    return (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
  }

  // 12 gravüür-peitepildi lehekülge "Rehepapp ehk November" vaimus (0..11)
  const PAGE_CONTENT = Object.freeze([
    { chapter: 'EESSÕNA', title: 'Rehepapp ehk November', lines: ['Keera 3D-raamatu lehti ja otsi', 'gravüüridest 3 peidetud eset!'], scene: 'crossroads' },
    { chapter: '1. NOVEMBER', title: 'Kuuvalge risttee', lines: ['Udune risttee, kus Vanapaganaga', 'kaupa tehakse ja hõbedat vaagitakse.'], scene: 'crossroads' },
    { chapter: '4. NOVEMBER', title: 'Mõisa ait', lines: ['Rasked tammepalgid ja raudhinged', 'varjavad paruni külluslikku varakambrit.'], scene: 'granary' },
    { chapter: '7. NOVEMBER', title: 'Rehetare õhtu', lines: ['Suitsune rehetare, kolde hõõg', 'ja vanarahva kavalad sosinad.'], scene: 'rehetare' },
    { chapter: '10. NOVEMBER', title: 'Öine kuusik', lines: ['Tihedate kuuskede varjus liiguvad', 'kratid ja eksinud hinged.'], scene: 'forest' },
    { chapter: '13. NOVEMBER', title: 'Kratitegu', lines: ['Vankrirattad, luud ja vana pada', 'ärkavad ristteel sädemetest ellu.'], scene: 'kratt' },
    { chapter: '16. NOVEMBER', title: 'Mõisahäärber', lines: ['Kõrged kaaraknad ja raudvärav', 'sügisvihmas tühja pargi serval.'], scene: 'manor' },
    { chapter: '19. NOVEMBER', title: 'Kuu ja öökull', lines: ['Kivimüüri ääres jälgib öökull', 'iga sammu novembriöös.'], scene: 'forest' },
    { chapter: '22. NOVEMBER', title: 'Aida salauks', lines: ['Viljakottide ja kirstude vahel', 'helgib vana raudluku võtmeauk.'], scene: 'granary' },
    { chapter: '25. NOVEMBER', title: 'Kolde ääres', lines: ['Rehepapp Sander muigab vaikselt', 'ja segab targa mehe rohtu.'], scene: 'rehetare' },
    { chapter: '28. NOVEMBER', title: 'Nelja tee rist', lines: ['Viimane öö enne talve tulekut —', 'kas kõik kolm eset on leitud?'], scene: 'crossroads' },
    { chapter: 'JÄRELSÕNA', title: 'Andrus Kivirähk', lines: ['„Rehepapp ehk November“ —', 'Eesti kirjanduse kuldne klassika.'], scene: 'manor' }
  ]);

  function drawEngravingHatching(ctx, x, y, w, h, step, alpha) {
    ctx.save();
    ctx.strokeStyle = 'rgba(54, 34, 20, ' + alpha + ')';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = -h; i < w + h; i += step) {
      ctx.moveTo(x + i, y);
      ctx.lineTo(x + i - h * 0.45, y + h);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawRehepappEngravingScene(ctx, sceneType, bx, by, bw, bh) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(bx, by, bw, bh);
    ctx.clip();

    // Gravüüritausta toon ja õrn viirutus
    const skyGrad = ctx.createLinearGradient(bx, by, bx, by + bh);
    skyGrad.addColorStop(0, 'rgba(58, 38, 24, 0.22)');
    skyGrad.addColorStop(0.55, 'rgba(92, 64, 40, 0.08)');
    skyGrad.addColorStop(1, 'rgba(42, 26, 16, 0.24)');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(bx, by, bw, bh);
    drawEngravingHatching(ctx, bx, by, bw, bh * 0.48, 9, 0.12);

    const ink = '#2d1c12';
    const inkMid = '#543926';
    const inkSoft = 'rgba(62, 40, 25, 0.35)';
    ctx.strokeStyle = ink;
    ctx.fillStyle = inkMid;
    ctx.lineWidth = 2;

    const horizonY = by + bh * 0.64;

    // Kuusirp taevas
    ctx.save();
    ctx.fillStyle = '#efe3c8';
    ctx.beginPath();
    ctx.arc(bx + bw * 0.78, by + bh * 0.2, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(58, 38, 24, 0.32)';
    ctx.beginPath();
    ctx.arc(bx + bw * 0.78 + 10, by + bh * 0.2 - 4, 23, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Maapind ja gravüüri horisontaalviirutus
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(bx, horizonY);
    ctx.quadraticCurveTo(bx + bw * 0.5, horizonY - 14, bx + bw, horizonY + 4);
    ctx.stroke();
    for (let gy = horizonY + 10; gy < by + bh; gy += 11) {
      ctx.strokeStyle = inkSoft;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(bx + 8, gy);
      ctx.lineTo(bx + bw - 8, gy + ((gy % 22 === 0) ? 3 : -2));
      ctx.stroke();
    }

    const drawSpruce = function (tx, ty, sc) {
      ctx.save();
      ctx.translate(tx, ty);
      ctx.scale(sc, sc);
      ctx.fillStyle = 'rgba(45, 28, 18, 0.55)';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.8;
      for (let tier = 0; tier < 3; tier += 1) {
        const yOff = -tier * 24;
        const halfW = 30 - tier * 6;
        ctx.beginPath();
        ctx.moveTo(0, yOff - 38);
        ctx.lineTo(-halfW, yOff);
        ctx.lineTo(halfW, yOff);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillRect(-4, 0, 8, 18);
      ctx.restore();
    };

    if (sceneType === 'crossroads') {
      // Kuuvalge risttee: tee, teeviit, kuused ja vares
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(bx + bw * 0.36, by + bh);
      ctx.quadraticCurveTo(bx + bw * 0.48, horizonY + 26, bx + bw * 0.5, horizonY);
      ctx.moveTo(bx + bw * 0.66, by + bh);
      ctx.quadraticCurveTo(bx + bw * 0.54, horizonY + 26, bx + bw * 0.52, horizonY);
      ctx.moveTo(bx, horizonY + 56);
      ctx.lineTo(bx + bw, horizonY + 46);
      ctx.stroke();

      drawSpruce(bx + 54, horizonY + 8, 1.05);
      drawSpruce(bx + 108, horizonY - 4, 0.78);
      drawSpruce(bx + bw - 62, horizonY + 10, 1.1);
      drawSpruce(bx + bw - 115, horizonY - 2, 0.74);

      // Risttee post ja kaks viita
      const px = bx + bw * 0.48;
      ctx.fillStyle = inkMid;
      ctx.fillRect(px - 5, horizonY - 110, 10, 126);
      ctx.strokeRect(px - 5, horizonY - 110, 10, 126);
      ctx.fillStyle = '#e5d6ba';
      ctx.beginPath();
      ctx.moveTo(px - 62, horizonY - 94);
      ctx.lineTo(px + 8, horizonY - 94);
      ctx.lineTo(px + 8, horizonY - 76);
      ctx.lineTo(px - 62, horizonY - 76);
      ctx.lineTo(px - 74, horizonY - 85);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px - 4, horizonY - 68);
      ctx.lineTo(px + 66, horizonY - 68);
      ctx.lineTo(px + 78, horizonY - 59);
      ctx.lineTo(px + 66, horizonY - 50);
      ctx.lineTo(px - 4, horizonY - 50);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Kivid tee ääres
      ctx.fillStyle = 'rgba(62, 40, 25, 0.45)';
      ctx.beginPath(); ctx.ellipse(bx + 92, horizonY + 82, 28, 14, -0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(bx + bw - 95, horizonY + 95, 34, 16, 0.12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (sceneType === 'granary') {
      // Mõisa ait: rasked palgid, kaaruks, viljakotid, kirst
      const gx = bx + 54;
      const gy = horizonY - 135;
      const gw = bw - 108;
      const gh = 148;
      ctx.fillStyle = 'rgba(72, 48, 30, 0.25)';
      ctx.fillRect(gx, gy, gw, gh);
      ctx.strokeRect(gx, gy, gw, gh);
      // Palkide read
      for (let py = gy + 18; py < gy + gh; py += 18) {
        ctx.strokeStyle = inkSoft;
        ctx.beginPath(); ctx.moveTo(gx, py); ctx.lineTo(gx + gw, py); ctx.stroke();
      }
      // Viilkatus
      ctx.strokeStyle = ink;
      ctx.fillStyle = 'rgba(45, 28, 18, 0.5)';
      ctx.beginPath();
      ctx.moveTo(gx - 22, gy + 4);
      ctx.lineTo(bx + bw * 0.5, gy - 68);
      ctx.lineTo(gx + gw + 22, gy + 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Kaaruks ja raudhinged
      ctx.fillStyle = 'rgba(42, 24, 14, 0.6)';
      ctx.beginPath();
      ctx.arc(bx + bw * 0.5, gy + gh - 56, 40, Math.PI, 0);
      ctx.lineTo(bx + bw * 0.5 + 40, gy + gh);
      ctx.lineTo(bx + bw * 0.5 - 40, gy + gh);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Viljakotid ja puukirst ees
      ctx.fillStyle = 'rgba(130, 96, 62, 0.45)';
      ctx.beginPath(); ctx.ellipse(bx + 108, horizonY + 52, 32, 24, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(bx + 148, horizonY + 62, 26, 20, 0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillRect(bx + bw - 152, horizonY + 34, 72, 42);
      ctx.strokeRect(bx + bw - 152, horizonY + 34, 72, 42);
    } else if (sceneType === 'rehetare') {
      // Rehetare: pikk rookatus, suitsukorsten, hõõguv aken, aed
      const rx = bx + 42;
      const ry = horizonY - 96;
      const rw = bw - 84;
      ctx.fillStyle = 'rgba(65, 42, 26, 0.3)';
      ctx.fillRect(rx + 14, ry + 30, rw - 28, 76);
      ctx.strokeRect(rx + 14, ry + 30, rw - 28, 76);
      // Kõrge rookatus
      ctx.fillStyle = 'rgba(54, 34, 20, 0.52)';
      ctx.beginPath();
      ctx.moveTo(rx - 14, ry + 36);
      ctx.lineTo(rx + 46, ry - 48);
      ctx.lineTo(rx + rw - 46, ry - 48);
      ctx.lineTo(rx + rw + 14, ry + 36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Suitsujuga
      ctx.strokeStyle = inkSoft;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(bx + bw * 0.54, ry - 48);
      ctx.bezierCurveTo(bx + bw * 0.48, ry - 86, bx + bw * 0.62, ry - 102, bx + bw * 0.55, by + 12);
      ctx.stroke();
      // Kolde kuma väikeses aknas
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.fillStyle = 'rgba(217, 119, 6, 0.45)';
      ctx.fillRect(bx + bw * 0.5 - 20, ry + 54, 40, 28);
      ctx.strokeRect(bx + bw * 0.5 - 20, ry + 54, 40, 28);
      // Roigas-aed esiplaanil
      for (let fx = bx + 28; fx < bx + bw - 20; fx += 34) {
        ctx.beginPath(); ctx.moveTo(fx, horizonY + 38); ctx.lineTo(fx + 6, horizonY + 96); ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(bx + 18, horizonY + 58); ctx.lineTo(bx + bw - 18, horizonY + 52);
      ctx.moveTo(bx + 18, horizonY + 80); ctx.lineTo(bx + bw - 18, horizonY + 76);
      ctx.stroke();
    } else if (sceneType === 'kratt') {
      // Kratitegu: vankriratas, pada, luud ja sädemed öises taevas
      drawSpruce(bx + 48, horizonY + 4, 0.95);
      drawSpruce(bx + bw - 54, horizonY + 6, 1.0);
      const kx = bx + bw * 0.5;
      const ky = horizonY - 26;
      // Krati kere (vana pada + vankrirattad)
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(kx, ky, 44, 0, Math.PI * 2); ctx.stroke();
      for (let a = 0; a < 8; a += 1) {
        const ang = (a * Math.PI) / 4;
        ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(kx + Math.cos(ang) * 44, ky + Math.sin(ang) * 44); ctx.stroke();
      }
      // Luuavarred ja tiivad
      ctx.beginPath();
      ctx.moveTo(kx - 96, ky - 36); ctx.lineTo(kx + 96, ky + 32);
      ctx.moveTo(kx - 84, ky + 38); ctx.lineTo(kx + 84, ky - 40);
      ctx.stroke();
      // Hõõguvad silmad
      ctx.fillStyle = '#d97706';
      ctx.beginPath(); ctx.arc(kx - 12, ky - 10, 5, 0, Math.PI * 2); ctx.arc(kx + 12, ky - 10, 5, 0, Math.PI * 2); ctx.fill();
    } else if (sceneType === 'manor') {
      // Mõisahäärber: sambad, kaaraknad, raudvärav
      const mx = bx + 48;
      const my = horizonY - 126;
      const mw = bw - 96;
      ctx.fillStyle = 'rgba(72, 48, 30, 0.22)';
      ctx.fillRect(mx, my, mw, 132);
      ctx.strokeRect(mx, my, mw, 132);
      // Kolmnurk-frontoon
      ctx.fillStyle = 'rgba(54, 34, 20, 0.44)';
      ctx.beginPath();
      ctx.moveTo(mx - 12, my);
      ctx.lineTo(bx + bw * 0.5, my - 56);
      ctx.lineTo(mx + mw + 12, my);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Kaaraknad
      for (let wi = 0; wi < 4; wi += 1) {
        const wx = mx + 34 + wi * 74;
        ctx.fillStyle = 'rgba(42, 24, 14, 0.45)';
        ctx.fillRect(wx, my + 34, 34, 52);
        ctx.strokeRect(wx, my + 34, 34, 52);
      }
      // Raudvärav ees
      for (let gx = bx + 36; gx < bx + bw - 30; gx += 22) {
        ctx.beginPath(); ctx.moveTo(gx, horizonY + 26); ctx.lineTo(gx, horizonY + 102); ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(bx + 30, horizonY + 46); ctx.lineTo(bx + bw - 30, horizonY + 46);
      ctx.moveTo(bx + 30, horizonY + 86); ctx.lineTo(bx + bw - 30, horizonY + 86);
      ctx.stroke();
    } else {
      // Öine mets: tihedad kuused, kivimüür ja oksad
      drawSpruce(bx + 46, horizonY + 16, 1.18);
      drawSpruce(bx + 118, horizonY - 8, 0.92);
      drawSpruce(bx + 196, horizonY + 4, 1.05);
      drawSpruce(bx + 278, horizonY - 6, 0.88);
      drawSpruce(bx + bw - 56, horizonY + 14, 1.15);
      // Kiviaed esiplaanil
      for (let sx = bx + 24; sx < bx + bw - 24; sx += 42) {
        ctx.fillStyle = 'rgba(65, 42, 26, 0.36)';
        ctx.beginPath();
        ctx.ellipse(sx + 16, horizonY + 64 + ((sx % 84 === 0) ? 5 : -3), 24, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Gravüüri paberifaktuur ja lisadetailid (tünnid, oksad, kivid, aknaruudud, linnud)
    ctx.fillStyle = 'rgba(62, 38, 22, 0.08)';
    for (let d = 0; d < 46; d += 1) {
      const dx = bx + ((d * 73 + 19) % Math.max(1, Math.floor(bw - 16))) + 8;
      const dy = by + ((d * 47 + 31) % Math.max(1, Math.floor(bh - 16))) + 8;
      ctx.fillRect(dx, dy, 2, 2);
    }
    // Väike vares/öökulli siluett taeva servas ja oksad
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(bx + 18, by + 44);
    ctx.quadraticCurveTo(bx + 54, by + 56, bx + 92, by + 36);
    ctx.moveTo(bx + 52, by + 50);
    ctx.lineTo(bx + 70, by + 64);
    ctx.stroke();
    // Puidust tünn ja latern vasakul/paremal nurgas
    ctx.fillStyle = 'rgba(72, 46, 26, 0.34)';
    ctx.beginPath();
    ctx.ellipse(bx + 36, by + bh - 34, 18, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx + 20, by + bh - 42); ctx.lineTo(bx + 52, by + bh - 42);
    ctx.moveTo(bx + 20, by + bh - 26); ctx.lineTo(bx + 52, by + bh - 26);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(62, 38, 22, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.restore();
  }

  function drawHiddenArtifactInEngraving(ctx, symId, cx, cy, r, found) {
    ctx.save();
    ctx.translate(cx, cy);

    if (found) {
      // Leitud eseme kohale jääb paberile õrn hele jälg (justkui ese oleks lehe vahelt eemaldatud)
      ctx.fillStyle = 'rgba(250, 243, 226, 0.72)';
      ctx.strokeStyle = 'rgba(120, 82, 46, 0.42)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      if (symId === 'coin' || symId === 'brooch') {
        ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (symId === 'contract' || symId === 'stencil') {
        ctx.rotate(-0.14);
        ctx.fillRect(-r * 0.52, -r * 0.66, r * 1.04, r * 1.32);
        ctx.strokeRect(-r * 0.52, -r * 0.66, r * 1.04, r * 1.32);
      } else {
        ctx.rotate(-0.22);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.82, r * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();
      return;
    }

    // Peitepilti sulanduv antiikne graveeringu-stiilis ese (mitte eraldi kuldne ring tühjal lehel)
    ctx.shadowColor = 'rgba(28, 16, 8, 0.35)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;

    if (symId === 'coin') {
      // Vana hõberaha (patineeritud hõbe-tina toon)
      const cGrad = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.1, 0, 0, r * 0.68);
      cGrad.addColorStop(0, '#ebe7dc');
      cGrad.addColorStop(0.55, '#b6b0a2');
      cGrad.addColorStop(1, '#6f695d');
      ctx.fillStyle = cGrad;
      ctx.strokeStyle = '#36261a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(54, 38, 26, 0.65)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.46, 0, Math.PI * 2);
      ctx.stroke();
      // Väike kuusirp ja rist mündil
      ctx.fillStyle = '#4a3525';
      ctx.beginPath();
      ctx.arc(-2, 0, r * 0.2, 0.5, Math.PI * 1.65);
      ctx.fill();
    } else if (symId === 'contract') {
      // Vanapagana lepinguleht (vanutatud pärgamendileht + 3 punast tilka)
      ctx.rotate(-0.14);
      ctx.fillStyle = '#e7d5b2';
      ctx.strokeStyle = '#3a2415';
      ctx.lineWidth = 2;
      ctx.fillRect(-r * 0.48, -r * 0.62, r * 0.96, r * 1.24);
      ctx.strokeRect(-r * 0.48, -r * 0.62, r * 0.96, r * 1.24);
      ctx.strokeStyle = 'rgba(58, 36, 21, 0.65)';
      ctx.lineWidth = 1.5;
      for (let li = -2; li <= 1; li += 1) {
        ctx.beginPath();
        ctx.moveTo(-r * 0.32, li * r * 0.2);
        ctx.lineTo(r * 0.32, li * r * 0.2);
        ctx.stroke();
      }
      // Punane vahapitsat / kolm tilka allnurgas
      ctx.fillStyle = '#8c1d18';
      ctx.beginPath();
      ctx.arc(r * 0.2, r * 0.36, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
    } else if (symId === 'brooch') {
      // Hõbesõlg (ümmargune eesti sõlg graveeritud täppidega)
      const bGrad = ctx.createRadialGradient(-r * 0.15, -r * 0.15, r * 0.1, 0, 0, r * 0.68);
      bGrad.addColorStop(0, '#f2eee4');
      bGrad.addColorStop(0.55, '#b8b2a4');
      bGrad.addColorStop(1, '#686155');
      ctx.fillStyle = bGrad;
      ctx.strokeStyle = '#36261a';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.64, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#dfd2b8';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Sõlenõel
      ctx.strokeStyle = '#3d2b1d';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-r * 0.58, 0); ctx.lineTo(r * 0.62, 0); ctx.stroke();
    } else if (symId === 'stencil') {
      // Krati paberšabloon (lame paberjoonis vankriratta ja luuaga)
      ctx.rotate(0.12);
      ctx.fillStyle = '#dfd0b0';
      ctx.strokeStyle = '#3a2415';
      ctx.lineWidth = 2;
      ctx.fillRect(-r * 0.54, -r * 0.64, r * 1.08, r * 1.28);
      ctx.strokeRect(-r * 0.54, -r * 0.64, r * 1.08, r * 1.28);
      ctx.strokeStyle = '#4a2e1a';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(0, -r * 0.08, r * 0.28, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.36, -r * 0.08); ctx.lineTo(r * 0.36, -r * 0.08);
      ctx.moveTo(0, -r * 0.42); ctx.lineTo(0, r * 0.36);
      ctx.stroke();
    } else {
      // Mõisa lame võti (patineeritud vana pronks/raud)
      ctx.rotate(-0.26);
      const kGrad = ctx.createLinearGradient(-r * 0.7, -r * 0.3, r * 0.7, r * 0.3);
      kGrad.addColorStop(0, '#c7a463');
      kGrad.addColorStop(0.5, '#8c6937');
      kGrad.addColorStop(1, '#543c1e');
      ctx.fillStyle = kGrad;
      ctx.strokeStyle = '#2b1b10';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-r * 0.38, 0, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e8dcc4';
      ctx.beginPath();
      ctx.arc(-r * 0.38, 0, r * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = kGrad;
      ctx.fillRect(-r * 0.08, -r * 0.09, r * 0.78, r * 0.18);
      ctx.strokeRect(-r * 0.08, -r * 0.09, r * 0.78, r * 0.18);
      ctx.fillRect(r * 0.36, r * 0.09, r * 0.12, r * 0.24);
      ctx.fillRect(r * 0.54, r * 0.09, r * 0.12, r * 0.18);
    }

    ctx.restore();
  }

  function renderPageCanvas(canvas, pageIdx, hiddenSym, isFound, customBgImg) {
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
    ctx.strokeRect(24, 24, w - 48, h - 48);
    ctx.strokeStyle = 'rgba(180, 128, 52, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(32, 32, w - 64, h - 64);

    // Peatüki silt ja pealkiri
    ctx.fillStyle = '#854d1e';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(info.chapter, w * 0.5, 66);

    ctx.fillStyle = '#2a160c';
    ctx.font = 'bold 26px Georgia, serif';
    ctx.fillText(info.title, w * 0.5, 102, w - 84);

    // Kui kaustas assets/book-3d/ on antud lehepilt, joonista see taustaks; muidu detailne gravüür-peitepilt
    if (customBgImg && customBgImg.complete && customBgImg.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(44, 120, w - 88, 400);
      ctx.clip();
      ctx.drawImage(customBgImg, 44, 120, w - 88, 400);
      ctx.strokeStyle = 'rgba(62, 38, 22, 0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(44, 120, w - 88, 400);
      ctx.restore();
    } else {
      drawRehepappEngravingScene(ctx, info.scene || 'crossroads', 44, 120, w - 88, 400);
    }

    // Kui sellel lehel on peidetud ese, joonista see otse peitepildi sisse
    if (hiddenSym) {
      const sx = hiddenSym.u * w;
      const sy = (1 - hiddenSym.v) * h;
      drawHiddenArtifactInEngraving(ctx, hiddenSym.id, sx, sy, 38, isFound);
    }

    // Lühike tekstiallkiri gravüüri all
    ctx.fillStyle = '#3b2416';
    ctx.font = 'italic 19px Georgia, serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < info.lines.length; i += 1) {
      ctx.fillText(info.lines[i], w * 0.5, 554 + i * 28, w - 88);
    }

    // Leheküljenumber all
    ctx.fillStyle = '#7c5333';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillText('— ' + (pageIdx + 1) + ' —', w * 0.5, h - 38);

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
  }

  function assignHiddenSymbols(levelIdx) {
    const lvl = LEVELS[levelIdx] || LEVELS[0];
    // Vali erinevad siselehed (1..10) ja juhuslik illustratsioonitsoon igal mängul / tasemel
    const candidatePages = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    for (let i = candidatePages.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = candidatePages[i]; candidatePages[i] = candidatePages[j]; candidatePages[j] = t;
    }
    const zones = [
      { u: 0.72, v: 0.62 },
      { u: 0.28, v: 0.36 },
      { u: 0.68, v: 0.38 },
      { u: 0.30, v: 0.66 },
      { u: 0.52, v: 0.56 },
      { u: 0.24, v: 0.50 },
      { u: 0.76, v: 0.50 }
    ];
    for (let i = zones.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = zones[i]; zones[i] = zones[j]; zones[j] = t;
    }
    const lvlSymbols = lvl.itemIds.map(function (id) {
      return SYMBOLS.find(function (s) { return s.id === id; });
    }).filter(Boolean);

    return lvlSymbols.map(function (s, idx) {
      const z = zones[idx % zones.length];
      const jitterU = (Math.random() - 0.5) * 0.06;
      const jitterV = (Math.random() - 0.5) * 0.06;
      return {
        id: s.id,
        name: s.name,
        shortName: s.shortName,
        icon: s.icon,
        stamp: s.stamp,
        riddle: s.riddle,
        desc: s.desc,
        bookGenre: s.bookGenre,
        bookTitle: s.bookTitle,
        bookUrl: s.bookUrl,
        pageIdx: candidatePages[idx],
        u: Math.max(0.20, Math.min(0.80, z.u + jitterU)),
        v: Math.max(0.30, Math.min(0.74, z.v + jitterV)),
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
    let phase = 'START'; // START -> OPENING -> PLAYING -> ITEM_SHOWCASE -> LEVEL_TRANSITION -> FINALE -> WIN | TIMEOUT -> DATA_CAPTURE
    let started = false;
    let levelIdx = 0;
    let symbols = assignHiddenSymbols(0);
    let foundCount = 0;
    let totalFoundCount = 0;
    let score = 0;
    let displayedScore = 0;
    let timeLeft = ROUND_SECONDS;
    let maxTimeForBar = ROUND_SECONDS;
    let currentSpread = 0; // 0..LEAF_COUNT (mitu lehte on vasakule keeratud)
    let finished = false;
    let useWebGL = false;
    let toastText = '';
    let toastTimer = null;
    let levelAdvanceTimer = null;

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
    let baseCamPos = { x: 0, y: 6.2, z: 2.0 };
    let dragTurn = null; // { leafIdx, startX, startY, startAngle, moved, pointerId }
    let activeHeroAnim = null;
    let pendingWinAfterHero = false;
    let frontCoverPivot = null;
    let coverOpenProgress = 0; // 0 = kinnine kaas, 1 = avatud raamat
    let coverOpening = false;
    let coverOpenElapsed = 0;
    let livingSmoke = [];
    let livingOwlEyes = null;
    let scoreRoll = { from: 0, to: 0, elapsed: 0.35, dur: 0.32 };
    let loupeActive = false;
    let loadedPageImages = {};
    let fallbackCanvases = { left: null, right: null };
    let webglContextLostHandler = null;
    let lanternLight = null;
    let lanternTarget = { x: 0, y: 0.9, z: 0.15 };
    let glintMesh = null;
    let glintMat = null;
    let glintOpacity = 0;
    let glintClock = 0;
    let krattShakeTimer = 0;
    let krattPopTimers = [];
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
              '<span class="pm-b3d-brand__title">Rehepapp ehk November</span>' +
              '<span class="pm-b3d-brand__sub" data-b3d-riddle>Otsi gravüüridest 3 peidetud eset!</span>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="pm-b3d-hud">' +
          '<span class="pm-b3d-lvl-pill" data-b3d-lvl>Tase 1/2</span>' +
          '<div class="pm-b3d-sym-badges" data-b3d-badges aria-label="Otsitavad esemed"></div>' +
          '<span class="pm-b3d-combo" data-b3d-combo hidden>×2</span>' +
          '<span class="pm-b3d-pill">Skoor: <strong data-b3d-score>0</strong></span>' +
          '<button type="button" class="pm-b3d-tool-btn" data-b3d-loupe aria-pressed="false" title="Lülita peitepildi luup sisse/välja">🔍 Luup</button>' +
          '<button type="button" class="pm-b3d-tool-btn" data-b3d-hint title="Näita suunavihjet">💡 Vihje</button>' +
          '<button type="button" class="pm-b3d-tool-btn" data-b3d-mute aria-pressed="false" title="Lülita heli sisse/välja">🔊</button>' +
          '<span class="pm-b3d-pill pm-b3d-pill--time" data-b3d-time-pill>⏱ <strong data-b3d-time>' + formatClock(ROUND_SECONDS) + '</strong></span>' +
        '</div>' +
        '<div class="pm-b3d-timebar" aria-hidden="true"><div class="pm-b3d-timebar__fill" data-b3d-timebar-fill></div></div>' +
        '<div class="pm-b3d-stage" data-b3d-stage>' +
          '<div class="pm-b3d-viewport" data-b3d-viewport></div>' +
          '<canvas class="pm-b3d-loupe" data-b3d-loupe-canvas width="144" height="144" hidden></canvas>' +
          '<div class="pm-b3d-onboard is-hidden" data-b3d-onboard>👆 Haara nurgast ja keera lehte</div>' +
          '<div class="pm-b3d-hero-card" data-b3d-hero-card hidden>' +
            '<span class="pm-b3d-hero-card__title" data-b3d-hc-title></span>' +
            '<span class="pm-b3d-hero-card__desc" data-b3d-hc-desc></span>' +
            '<span class="pm-b3d-hero-card__bonus" data-b3d-hc-bonus></span>' +
          '</div>' +
          '<div class="pm-b3d-toast" data-b3d-toast hidden></div>' +
          '<div class="pm-b3d-start" data-b3d-start>' +
            '<div class="pm-b3d-win__card">' +
              '<span class="pm-b3d-win__badge">📖 Andrus Kivirähk • 2 taset • 5 eset</span>' +
              '<h3 class="pm-b3d-win__title">Rehepapi peitepildiraamat</h3>' +
              '<ol class="pm-b3d-start__steps">' +
                '<li>1. Keera lehti nurgast lohistades või nooltega</li>' +
                '<li>2. Leia peitepiltidelt 5 kadunud eset</li>' +
                '<li>3. Klõpsa esemel enne aja lõppu (+10 s boonus)</li>' +
              '</ol>' +
              '<button type="button" class="pm-b3d-primary" data-b3d-start-btn>Alusta jahti →</button>' +
            '</div>' +
          '</div>' +
          '<div class="pm-b3d-win" data-b3d-win hidden>' +
            '<div class="pm-b3d-win__card">' +
              '<span class="pm-b3d-win__badge" data-b3d-win-badge>✨ Kõik 5 Rehepapi eset leitud!</span>' +
              '<h3 class="pm-b3d-win__title" data-b3d-win-title>Kaval nagu Rehepapp!</h3>' +
              '<p class="pm-b3d-win__meta" data-b3d-win-meta></p>' +
              '<div class="pm-b3d-missed" data-b3d-missed hidden></div>' +
              '<div class="pm-b3d-recs" data-b3d-recs></div>' +
              '<div class="pm-b3d-win__actions">' +
                '<button type="button" class="pm-b3d-primary" data-b3d-continue>Jätka andmekogumisele →</button>' +
                '<button type="button" class="pm-b3d-secondary" data-b3d-restart>Mängi uuesti</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="pm-b3d-nav">' +
          '<button type="button" class="pm-b3d-nav-btn" data-b3d-prev>← Eelmine</button>' +
          '<span class="pm-b3d-spread-lbl" data-b3d-spread>Lk 1–2 / 12</span>' +
          '<button type="button" class="pm-b3d-nav-btn" data-b3d-next>Järgmine →</button>' +
        '</div>' +
      '</div>';

    const rootEl = container.querySelector('[data-b3d-root]');
    const riddleEl = container.querySelector('[data-b3d-riddle]');
    const stageEl = container.querySelector('[data-b3d-stage]');
    const viewportEl = container.querySelector('[data-b3d-viewport]');
    const lvlEl = container.querySelector('[data-b3d-lvl]');
    const badgesEl = container.querySelector('[data-b3d-badges]');
    const comboEl = container.querySelector('[data-b3d-combo]');
    const scoreEl = container.querySelector('[data-b3d-score]');
    const timePillEl = container.querySelector('[data-b3d-time-pill]');
    const timeEl = container.querySelector('[data-b3d-time]');
    const timebarFillEl = container.querySelector('[data-b3d-timebar-fill]');
    const loupeBtn = container.querySelector('[data-b3d-loupe]');
    const loupeCanvas = container.querySelector('[data-b3d-loupe-canvas]');
    const muteBtn = container.querySelector('[data-b3d-mute]');
    const onboardEl = container.querySelector('[data-b3d-onboard]');
    const heroCardEl = container.querySelector('[data-b3d-hero-card]');
    const hcTitleEl = container.querySelector('[data-b3d-hc-title]');
    const hcDescEl = container.querySelector('[data-b3d-hc-desc]');
    const hcBonusEl = container.querySelector('[data-b3d-hc-bonus]');
    const startEl = container.querySelector('[data-b3d-start]');
    const toastEl = container.querySelector('[data-b3d-toast]');
    const winEl = container.querySelector('[data-b3d-win]');
    const winBadgeEl = container.querySelector('[data-b3d-win-badge]');
    const winTitleEl = container.querySelector('[data-b3d-win-title]');
    const winMetaEl = container.querySelector('[data-b3d-win-meta]');
    const missedEl = container.querySelector('[data-b3d-missed]');
    const recsEl = container.querySelector('[data-b3d-recs]');
    const continueBtn = container.querySelector('[data-b3d-continue]');
    const restartBtn = container.querySelector('[data-b3d-restart]');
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

    function hideLoupe() {
      if (loupeCanvas) loupeCanvas.hidden = true;
    }

    function setPhase(nextPhase) {
      phase = nextPhase;
      if (phase !== 'PLAYING') hideLoupe();
    }

    function isLeafTurning() {
      if (dragTurn && dragTurn.moved) return true;
      for (let i = 0; i < leaves.length; i += 1) {
        if (Math.abs(leaves[i].targetAngle - leaves[i].angle) > 0.04) return true;
      }
      return false;
    }

    function showHeroCard(title, desc, bonusText) {
      if (!heroCardEl) return;
      if (hcTitleEl) hcTitleEl.textContent = title;
      if (hcDescEl) hcDescEl.textContent = desc || '';
      if (hcBonusEl) {
        hcBonusEl.textContent = bonusText || '';
        hcBonusEl.hidden = !bonusText;
      }
      heroCardEl.hidden = false;
    }

    function hideHeroCard() {
      if (heroCardEl) heroCardEl.hidden = true;
    }

    function flashSilhouette(symId) {
      if (!badgesEl || !symId) return;
      const el = badgesEl.querySelector('[data-b3d-sil="' + symId + '"]');
      if (!el) return;
      el.classList.remove('is-flash');
      void el.offsetWidth;
      el.classList.add('is-flash');
    }

    function setScoreTarget(nextScore) {
      const clamped = Math.max(0, Math.round(nextScore));
      scoreRoll.from = displayedScore;
      scoreRoll.to = clamped;
      scoreRoll.elapsed = 0;
      score = clamped;
    }

    function spawnFloatingPopup(text, isBonus, clientX, clientY) {
      if (!stageEl) return;
      const sRect = stageEl.getBoundingClientRect();
      const lx = typeof clientX === 'number'
        ? Math.max(52, Math.min(sRect.width - 52, clientX - sRect.left))
        : sRect.width * 0.5;
      const ly = typeof clientY === 'number'
        ? Math.max(26, Math.min(sRect.height - 26, clientY - sRect.top))
        : sRect.height * 0.42;
      const pop = document.createElement('div');
      pop.className = 'pm-b3d-kratt-pop' + (isBonus ? ' is-bonus' : '');
      pop.textContent = text;
      pop.style.left = Math.round(lx) + 'px';
      pop.style.top = Math.round(ly) + 'px';
      stageEl.appendChild(pop);
      const tid = setTimeout(function () {
        if (pop.parentNode) pop.parentNode.removeChild(pop);
      }, 950);
      krattPopTimers.push(tid);
    }

    function getPageCanvasByIdx(pageIdx) {
      if (useWebGL) {
        if (pageIdx === 0) return baseLeftCanvas;
        if (pageIdx === 11) return baseRightCanvas;
        const leafIdx = Math.floor((pageIdx - 1) / 2);
        const lf = leaves[leafIdx];
        if (!lf) return null;
        return (pageIdx % 2 === 1) ? lf.frontCanvas : lf.backCanvas;
      }
      const leftIdx = currentSpread * 2;
      if (pageIdx === leftIdx) return fallbackCanvases.left;
      if (pageIdx === leftIdx + 1) return fallbackCanvases.right;
      return null;
    }

    function updateLoupeAt(sourceCanvas, u, v, clientX, clientY, isTouch) {
      if (!loupeActive || !loupeCanvas || !sourceCanvas || !stageEl || !started || finished) {
        hideLoupe();
        return;
      }
      const sRect = stageEl.getBoundingClientRect();
      const lx = Math.max(58, Math.min(sRect.width - 58, clientX - sRect.left));
      const lyOffset = isTouch ? -64 : 0;
      const ly = Math.max(58, Math.min(sRect.height - 58, clientY - sRect.top + lyOffset));
      loupeCanvas.style.left = Math.round(lx) + 'px';
      loupeCanvas.style.top = Math.round(ly) + 'px';
      loupeCanvas.hidden = false;

      const lCtx = loupeCanvas.getContext('2d');
      const lw = loupeCanvas.width;
      const lh = loupeCanvas.height;
      const sw = sourceCanvas.width;
      const sh = sourceCanvas.height;
      // ~1.9× suurendus otse lehe CanvasTexture-ist
      const cropW = Math.round(sw * 0.28);
      const cropH = Math.round(cropW);
      const cx = u * sw;
      const cy = (1 - v) * sh;
      const sx = Math.max(0, Math.min(sw - cropW, cx - cropW * 0.5));
      const sy = Math.max(0, Math.min(sh - cropH, cy - cropH * 0.5));

      lCtx.clearRect(0, 0, lw, lh);
      lCtx.save();
      lCtx.beginPath();
      lCtx.arc(lw * 0.5, lh * 0.5, lw * 0.5, 0, Math.PI * 2);
      lCtx.clip();
      lCtx.fillStyle = '#f2e8d5';
      lCtx.fillRect(0, 0, lw, lh);
      lCtx.drawImage(sourceCanvas, sx, sy, cropW, cropH, 0, 0, lw, lh);
      // Õrn optiline klaasihelk
      const g = lCtx.createRadialGradient(lw * 0.34, lh * 0.32, 4, lw * 0.5, lh * 0.5, lw * 0.52);
      g.addColorStop(0, 'rgba(255, 252, 240, 0.22)');
      g.addColorStop(1, 'rgba(42, 24, 12, 0.14)');
      lCtx.fillStyle = g;
      lCtx.fillRect(0, 0, lw, lh);
      lCtx.restore();
    }

    function initOptionalPageImages() {
      // Valikuline päris pildifailide tugi (assets/book-3d/page-1.webp..page-12.webp) — ilma 404 vigadeta kui pole seadistatud
      const customMap = opts.pageImages || window.AD_BOOK3D_PAGES || null;
      const autoLoad = Boolean(opts.loadExternalPageImages);
      if (!customMap && !autoLoad) return;
      for (let i = 0; i < PAGE_CONTENT.length; i += 1) {
        const src = customMap
          ? (Array.isArray(customMap) ? customMap[i] : customMap[i + 1])
          : ('assets/book-3d/page-' + (i + 1) + '.webp');
        if (!src) continue;
        (function (pageIdx, url) {
          const img = new window.Image();
          img.crossOrigin = 'anonymous';
          img.onload = function () {
            if (destroyed) return;
            loadedPageImages[pageIdx] = img;
            redrawAllPages();
          };
          img.onerror = function () {};
          img.src = url;
        })(i, src);
      }
    }

    function clearTimers() {
      hideLoupe();
      hideHeroCard();
      if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
      if (hintGlowTimer) { clearTimeout(hintGlowTimer); hintGlowTimer = null; }
      if (levelAdvanceTimer) { clearTimeout(levelAdvanceTimer); levelAdvanceTimer = null; }
      for (let i = 0; i < krattPopTimers.length; i += 1) {
        clearTimeout(krattPopTimers[i]);
      }
      krattPopTimers = [];
      if (stageEl) {
        stageEl.querySelectorAll('.pm-b3d-kratt-pop').forEach(function (el) { el.remove(); });
      }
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
      const rewardCode = score >= 1400 ? 'REHEPAPP20' : (score >= 800 ? 'REHEPAPP15' : 'REHEPAPP10');
      return {
        module: 'book-3d',
        score: score,
        foundCount: totalFoundCount,
        totalSymbols: TOTAL_TARGET_ITEMS,
        elapsedSec: Math.max(0, Math.round(maxTimeForBar - Math.max(0, timeLeft))),
        completed: finished,
        rewardCode: rewardCode
      };
    }

    function updateTimeVisuals() {
      if (timeEl) timeEl.textContent = formatClock(timeLeft);
      const isDanger = started && !finished && timeLeft < 10;
      const isWarn = started && !finished && !isDanger && timeLeft < 15;
      if (timePillEl) {
        timePillEl.classList.toggle('is-warn', isWarn);
        timePillEl.classList.toggle('is-danger', isDanger);
      }
      if (timebarFillEl) {
        const pct = Math.max(0, Math.min(1, timeLeft / Math.max(1, maxTimeForBar)));
        timebarFillEl.style.transform = 'scaleX(' + pct.toFixed(4) + ')';
        timebarFillEl.classList.toggle('is-warn', isWarn);
        timebarFillEl.classList.toggle('is-danger', isDanger);
      }
    }

    function updateHud() {
      updateTimeVisuals();
      const lvl = LEVELS[levelIdx] || LEVELS[0];
      if (lvlEl) lvlEl.textContent = 'Tase ' + lvl.id + '/2';
      if (badgesEl) {
        badgesEl.innerHTML = symbols.map(function (s) {
          const svg = SILHOUETTE_SVGS[s.id] || '';
          return (
            '<span class="pm-b3d-sil' + (s.visualFound ? ' is-found' : '') + '" data-b3d-sil="' + Core.escapeHtml(s.id) + '" title="' + Core.escapeHtml(s.name) + '">' +
              svg + '<span>' + Core.escapeHtml(s.shortName || s.name) + '</span>' +
            '</span>'
          );
        }).join('');
      }
      if (riddleEl) {
        const nextSym = symbols.find(function (s) { return !s.found; });
        riddleEl.textContent = nextSym
          ? (lvl.title + ': ' + nextSym.riddle)
          : (levelIdx === 0 ? 'Tase 1 läbitud — algab Tase 2!' : 'Kõik 5 Rehepapi eset leitud!');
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
      if (loupeBtn) {
        loupeBtn.classList.toggle('is-active', loupeActive);
        loupeBtn.setAttribute('aria-pressed', loupeActive ? 'true' : 'false');
      }
      const leftPg = currentSpread * 2 + 1;
      const rightPg = leftPg + 1;
      if (spreadLbl) spreadLbl.textContent = 'Lk ' + leftPg + '–' + rightPg + ' / ' + PAGE_CONTENT.length;
      const canTurn = phase === 'PLAYING';
      if (prevBtn) prevBtn.disabled = currentSpread <= 0 || !canTurn;
      if (nextBtn) nextBtn.disabled = currentSpread >= LEAF_COUNT || !canTurn;
    }

    function triggerHint() {
      if (destroyed || phase !== 'PLAYING') return;
      const unfound = symbols.filter(function (s) { return !s.found; });
      if (!unfound.length) return;
      // Leia lähim leidmata ese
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
        showToast('💡 Ese on sellel lehel! (' + nearest.name + ')', false, 1900);
      } else if (targetSpread > currentSpread) {
        showToast('💡 Otsi järgmistelt lehtedelt →', false, 1900);
        if (nextBtn) nextBtn.classList.add('is-hint-glow');
      } else {
        showToast('💡 Otsi eelmistelt lehtedelt ←', false, 1900);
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
      started = true;
      setPhase(reason === 'timeout' ? 'TIMEOUT' : 'WIN');
      if (startEl) startEl.hidden = true;
      dismissOnboarding();
      if (reason === 'win' || reason === 'force-win') {
        const timeBonus = Math.max(100, Math.round(timeLeft * 12));
        setScoreTarget(score + timeBonus);
        playVictoryChord();
      }
      hideLoupe();
      updateHud();
      if (winEl) {
        const res = buildResultPayload();
        const isWin = totalFoundCount >= TOTAL_TARGET_ITEMS || reason === 'force-win';
        if (winBadgeEl) {
          winBadgeEl.textContent = isWin ? '✨ Kõik 5 Rehepapi eset leitud!' : '⏱ Aeg sai otsa!';
        }
        if (winTitleEl) {
          winTitleEl.textContent = isWin
            ? 'Kaval nagu Rehepapp!'
            : ('Aeg sai otsa! Leidsid ' + res.foundCount + '/' + TOTAL_TARGET_ITEMS + ' eset');
        }
        if (winMetaEl) {
          winMetaEl.innerHTML =
            'Skoor <strong>' + res.score + ' pt</strong> • sooduskood <strong>' + Core.escapeHtml(res.rewardCode) + '</strong>';
        }
        if (missedEl) {
          if (!isWin) {
            const missed = symbols.filter(function (s) { return !s.found; });
            if (missed.length) {
              missedEl.innerHTML =
                '<strong>Leidmata jäid (Tase ' + (levelIdx + 1) + '):</strong> ' +
                missed.map(function (s) { return Core.escapeHtml(s.name) + ' (Lk ' + (s.pageIdx + 1) + ')'; }).join(', ');
              missedEl.hidden = false;
            } else {
              missedEl.hidden = true;
            }
          } else {
            missedEl.hidden = true;
          }
        }
        if (continueBtn) {
          continueBtn.textContent = isWin ? 'Jätka andmekogumisele →' : 'Jätka pakkumise juurde →';
        }
        if (restartBtn) {
          restartBtn.textContent = isWin ? 'Mängi uuesti' : 'Proovi uuesti';
        }
        if (recsEl) {
          recsEl.innerHTML =
            '<div class="pm-b3d-rec">' +
              '<div class="pm-b3d-rec__info">' +
                '<span class="pm-b3d-rec__genre">📖 Andrus Kivirähk • Eesti klassika</span>' +
                '<span class="pm-b3d-rec__title">„Rehepapp ehk November“</span>' +
              '</div>' +
              '<a class="pm-b3d-rec__btn" href="https://rahvaraamat.ee" target="_blank" rel="noopener noreferrer" data-b3d-book-cta="rehepapp">Vaata lähemalt / Osta raamat</a>' +
            '</div>';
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
          renderPageCanvas(baseLeftCanvas, 0, s0, s0 ? s0.found : false, loadedPageImages[0]);
          baseLeftTex.needsUpdate = true;
        }
        if (baseRightCanvas && baseRightTex) {
          const sLast = getSymbolOnPage(11);
          renderPageCanvas(baseRightCanvas, 11, sLast, sLast ? sLast.found : false, loadedPageImages[11]);
          baseRightTex.needsUpdate = true;
        }
        for (let i = 0; i < leaves.length; i += 1) {
          const lf = leaves[i];
          const frontPageIdx = i * 2 + 1;
          const backPageIdx = i * 2 + 2;
          const sf = getSymbolOnPage(frontPageIdx);
          const sb = getSymbolOnPage(backPageIdx);
          renderPageCanvas(lf.frontCanvas, frontPageIdx, sf, sf ? sf.found : false, loadedPageImages[frontPageIdx]);
          renderPageCanvas(lf.backCanvas, backPageIdx, sb, sb ? sb.found : false, loadedPageImages[backPageIdx]);
          lf.frontTex.needsUpdate = true;
          lf.backTex.needsUpdate = true;
        }
      } else {
        renderFallback2D();
      }
    }

    function disposeHeroAnim() {
      hideHeroCard();
      if (!activeHeroAnim) return;
      const anim = activeHeroAnim;
      activeHeroAnim = null;
      if (scene) {
        if (anim.heroGroup) scene.remove(anim.heroGroup);
        if (anim.sparkleGroup) scene.remove(anim.sparkleGroup);
        if (anim.backdropMesh) scene.remove(anim.backdropMesh);
      }
      for (let i = 0; i < anim.geos.length; i += 1) {
        try { anim.geos[i].dispose(); } catch (_) {}
      }
      for (let i = 0; i < anim.mats.length; i += 1) {
        try { anim.mats[i].dispose(); } catch (_) {}
      }
      if (anim.texs) {
        for (let i = 0; i < anim.texs.length; i += 1) {
          try { anim.texs[i].dispose(); } catch (_) {}
        }
      }
    }

    function makeFlatHeroTex(THREE, drawFn, size) {
      const c = document.createElement('canvas');
      c.width = size || 256;
      c.height = size || 256;
      const ctx = c.getContext('2d');
      drawFn(ctx, c.width, c.height);
      const tex = new THREE.CanvasTexture(c);
      if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
      if ('encoding' in tex && THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
      tex.anisotropy = 4;
      return tex;
    }

    function buildFlatHeroArtifact3D(THREE, sym) {
      const group = new THREE.Group();
      const geos = [];
      const mats = [];
      const texs = [];
      const symId = sym.id;

      if (symId === 'coin') {
        // Õhuke lame (flat ~1.5 mm) hõberaha: esiküljel kuusirp/reljeef, tagaküljel "REHEPAPP" tempel
        const frontTex = makeFlatHeroTex(THREE, function (ctx, w, h) {
          const r = w * 0.48;
          const g = ctx.createRadialGradient(w * 0.35, h * 0.35, r * 0.1, w * 0.5, h * 0.5, r);
          g.addColorStop(0, '#f8f5ec');
          g.addColorStop(0.55, '#c7c1b3');
          g.addColorStop(1, '#787164');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = '#3f3428';
          ctx.lineWidth = 6;
          ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, r * 0.86, 0, Math.PI * 2); ctx.stroke();
          ctx.lineWidth = 2.5;
          ctx.setLineDash([6, 6]);
          ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, r * 0.74, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#3b2c1e';
          ctx.beginPath(); ctx.arc(w * 0.48, h * 0.48, r * 0.34, 0.45, Math.PI * 1.68); ctx.fill();
          ctx.font = 'bold 20px Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillText('HÕBERAHA • 1899', w * 0.5, h * 0.82);
        }, 256);

        const backTex = makeFlatHeroTex(THREE, function (ctx, w, h) {
          const r = w * 0.48;
          const g = ctx.createRadialGradient(w * 0.5, h * 0.5, r * 0.1, w * 0.5, h * 0.5, r);
          g.addColorStop(0, '#e8e2d3');
          g.addColorStop(1, '#7e7668');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = '#4a301c';
          ctx.lineWidth = 5;
          ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, r * 0.84, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#4a2515';
          ctx.font = 'bold 26px Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillText('REHEPAPP', w * 0.5, h * 0.46);
          ctx.font = 'italic 18px Georgia, serif';
          ctx.fillText('ehk November', w * 0.5, h * 0.58);
          ctx.font = 'bold 14px Georgia, serif';
          ctx.fillText('★ A. KIVIRÄHK ★', w * 0.5, h * 0.72);
        }, 256);

        texs.push(frontTex, backTex);
        const edgeMat = new THREE.MeshStandardMaterial({ color: 0xc9c2b2, roughness: 0.28, metalness: 0.88 });
        const frontMat = new THREE.MeshStandardMaterial({ map: frontTex, roughness: 0.3, metalness: 0.78 });
        const backMat = new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.32, metalness: 0.74 });
        mats.push(edgeMat, frontMat, backMat);

        const coinGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.024, 36);
        geos.push(coinGeo);
        const coinMesh = new THREE.Mesh(coinGeo, [edgeMat, frontMat, backMat]);
        coinMesh.rotation.x = Math.PI * 0.5; // Lame külg kaamera poole
        group.add(coinMesh);
      } else if (symId === 'contract') {
        // Õhuke lame (~1 mm) Vanapagana lepinguleht: esiküljel kiri ja 3 tilka, tagaküljel "Rehepapp" tempel
        const frontTex = makeFlatHeroTex(THREE, function (ctx, w, h) {
          ctx.fillStyle = '#ebdcbe';
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = '#5c3c22';
          ctx.lineWidth = 6;
          ctx.strokeRect(12, 12, w - 24, h - 24);
          ctx.fillStyle = '#2d1a0f';
          ctx.font = 'bold 22px Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillText('LEPING', w * 0.5, 52);
          ctx.strokeStyle = 'rgba(45, 26, 15, 0.65)';
          ctx.lineWidth = 2.5;
          for (let y = 78; y <= 168; y += 22) {
            ctx.beginPath(); ctx.moveTo(36, y); ctx.lineTo(w - 36, y); ctx.stroke();
          }
          // Kolm veretilka / vahapitsat
          ctx.fillStyle = '#991b1b';
          ctx.beginPath(); ctx.arc(w * 0.38, 206, 11, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(w * 0.52, 214, 13, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(w * 0.66, 204, 10, 0, Math.PI * 2); ctx.fill();
        }, 256);

        const backTex = makeFlatHeroTex(THREE, function (ctx, w, h) {
          ctx.fillStyle = '#e2cfa9';
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = '#7f1d1d';
          ctx.lineWidth = 5;
          ctx.strokeRect(18, 18, w - 36, h - 36);
          ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, 74, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#7f1d1d';
          ctx.font = 'bold 23px Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillText('REHEPAPP', w * 0.5, h * 0.47);
          ctx.font = 'italic 16px Georgia, serif';
          ctx.fillText('ehk November', w * 0.5, h * 0.58);
          ctx.font = 'bold 13px Georgia, serif';
          ctx.fillText('KOLM TILKA', w * 0.5, h * 0.69);
        }, 256);

        texs.push(frontTex, backTex);
        const edgeMat = new THREE.MeshStandardMaterial({ color: 0xbba47d, roughness: 0.9, metalness: 0.0 });
        const frontMat = new THREE.MeshStandardMaterial({ map: frontTex, roughness: 0.88, metalness: 0.0 });
        const backMat = new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.88, metalness: 0.0 });
        mats.push(edgeMat, frontMat, backMat);

        const leafGeo = new THREE.BoxGeometry(0.54, 0.7, 0.014);
        geos.push(leafGeo);
        const leafMesh = new THREE.Mesh(leafGeo, [edgeMat, edgeMat, edgeMat, edgeMat, frontMat, backMat]);
        group.add(leafMesh);
      } else if (symId === 'brooch') {
        // Õhuke lame (~1.5 mm) hõbesõlg: esiküljel ornament, tagaküljel "REHEPAPP" tempel
        const frontTex = makeFlatHeroTex(THREE, function (ctx, w, h) {
          const r = w * 0.46;
          const g = ctx.createRadialGradient(w * 0.36, h * 0.36, r * 0.1, w * 0.5, h * 0.5, r);
          g.addColorStop(0, '#faf7f0');
          g.addColorStop(0.6, '#c5bfb2');
          g.addColorStop(1, '#756e61');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = '#3a2b1d';
          ctx.lineWidth = 7;
          ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, r * 0.86, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#574534';
          ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, r * 0.28, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#e8e2d5';
          ctx.lineWidth = 8;
          ctx.beginPath(); ctx.moveTo(w * 0.16, h * 0.5); ctx.lineTo(w * 0.84, h * 0.5); ctx.stroke();
        }, 256);
        const backTex = makeFlatHeroTex(THREE, function (ctx, w, h) {
          ctx.fillStyle = '#cfc9bc';
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = '#4a301c';
          ctx.lineWidth = 5;
          ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, w * 0.42, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#3d2212';
          ctx.font = 'bold 26px Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillText('REHEPAPP', w * 0.5, h * 0.47);
          ctx.font = 'italic 18px Georgia, serif';
          ctx.fillText('Hõbesõlg', w * 0.5, h * 0.61);
        }, 256);
        texs.push(frontTex, backTex);
        const edgeMat = new THREE.MeshStandardMaterial({ color: 0xc9c2b2, roughness: 0.26, metalness: 0.88 });
        const frontMat = new THREE.MeshStandardMaterial({ map: frontTex, roughness: 0.28, metalness: 0.8 });
        const backMat = new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.32, metalness: 0.74 });
        mats.push(edgeMat, frontMat, backMat);
        const discGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.022, 36);
        geos.push(discGeo);
        const discMesh = new THREE.Mesh(discGeo, [edgeMat, frontMat, backMat]);
        discMesh.rotation.x = Math.PI * 0.5;
        group.add(discMesh);
      } else if (symId === 'stencil') {
        // Õhuke lame (~1 mm) Krati paberšabloon: esiküljel krati joonis, tagaküljel "REHEPAPP" tempel
        const frontTex = makeFlatHeroTex(THREE, function (ctx, w, h) {
          ctx.fillStyle = '#e5d4b3';
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = '#4a2e1a';
          ctx.lineWidth = 6;
          ctx.strokeRect(14, 14, w - 28, h - 28);
          ctx.fillStyle = '#2d1a0f';
          ctx.font = 'bold 20px Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillText('KRATI PLAAN', w * 0.5, 48);
          ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(w * 0.5, h * 0.52, 54, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(w * 0.2, h * 0.52); ctx.lineTo(w * 0.8, h * 0.52);
          ctx.moveTo(w * 0.5, h * 0.26); ctx.lineTo(w * 0.5, h * 0.82);
          ctx.stroke();
        }, 256);
        const backTex = makeFlatHeroTex(THREE, function (ctx, w, h) {
          ctx.fillStyle = '#dcc8a2';
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = '#5c3c22';
          ctx.lineWidth = 5;
          ctx.strokeRect(18, 18, w - 36, h - 36);
          ctx.fillStyle = '#3d2212';
          ctx.font = 'bold 24px Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillText('REHEPAPP', w * 0.5, h * 0.47);
          ctx.font = 'italic 16px Georgia, serif';
          ctx.fillText('Krati töötuba', w * 0.5, h * 0.6);
        }, 256);
        texs.push(frontTex, backTex);
        const edgeMat = new THREE.MeshStandardMaterial({ color: 0xbba47d, roughness: 0.9, metalness: 0.0 });
        const frontMat = new THREE.MeshStandardMaterial({ map: frontTex, roughness: 0.88, metalness: 0.0 });
        const backMat = new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.88, metalness: 0.0 });
        mats.push(edgeMat, frontMat, backMat);
        const stGeo = new THREE.BoxGeometry(0.56, 0.7, 0.014);
        geos.push(stGeo);
        group.add(new THREE.Mesh(stGeo, [edgeMat, edgeMat, edgeMat, edgeMat, frontMat, backMat]));
      } else {
        // Õhuke lame (~1.5 mm) Mõisa lame võti (ExtrudeGeometry + tagakülje "REHEPAPP" medaljon)
        const keyShape = new THREE.Shape();
        keyShape.absarc(-0.26, 0, 0.19, 0, Math.PI * 2, false);
        const bowHole = new THREE.Path();
        bowHole.absarc(-0.26, 0, 0.08, 0, Math.PI * 2, true);
        keyShape.holes.push(bowHole);

        const bladeShape = new THREE.Shape();
        bladeShape.moveTo(-0.09, 0.045);
        bladeShape.lineTo(0.42, 0.045);
        bladeShape.lineTo(0.42, -0.045);
        bladeShape.lineTo(0.36, -0.045);
        bladeShape.lineTo(0.36, -0.17);
        bladeShape.lineTo(0.28, -0.17);
        bladeShape.lineTo(0.28, -0.045);
        bladeShape.lineTo(0.22, -0.045);
        bladeShape.lineTo(0.22, -0.21);
        bladeShape.lineTo(0.13, -0.21);
        bladeShape.lineTo(0.13, -0.045);
        bladeShape.lineTo(-0.09, -0.045);
        bladeShape.closePath();

        const extrudeOpts = { depth: 0.022, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 };
        const bowGeo = new THREE.ExtrudeGeometry(keyShape, extrudeOpts);
        const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, extrudeOpts);
        bowGeo.translate(0, 0, -0.011);
        bladeGeo.translate(0, 0, -0.011);

        const bronzeMat = new THREE.MeshStandardMaterial({
          color: 0xd6aa55,
          emissive: 0x352004,
          emissiveIntensity: 0.2,
          roughness: 0.26,
          metalness: 0.86
        });

        // Tagakülje väike lame "Rehepapp" tempel-medaljon võtme pea keskel
        const stampTex = makeFlatHeroTex(THREE, function (ctx, w, h) {
          ctx.fillStyle = '#c89b44';
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = '#3d240c';
          ctx.lineWidth = 6;
          ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, w * 0.44, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#2d1808';
          ctx.font = 'bold 28px Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillText('REHEPAPP', w * 0.5, h * 0.48);
          ctx.font = 'bold 18px Georgia, serif';
          ctx.fillText('MÕISA AIT', w * 0.5, h * 0.65);
        }, 256);
        texs.push(stampTex);

        const stampMat = new THREE.MeshStandardMaterial({ map: stampTex, roughness: 0.34, metalness: 0.72 });
        const stampGeo = new THREE.CircleGeometry(0.13, 24);
        geos.push(bowGeo, bladeGeo, stampGeo);
        mats.push(bronzeMat, stampMat);

        group.add(new THREE.Mesh(bowGeo, bronzeMat));
        group.add(new THREE.Mesh(bladeGeo, bronzeMat));
        const backStamp = new THREE.Mesh(stampGeo, stampMat);
        backStamp.position.set(-0.26, 0, -0.016);
        backStamp.rotation.y = Math.PI;
        group.add(backStamp);
      }

      return { group: group, geos: geos, mats: mats, texs: texs };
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

    function startHeroCelebration(sym, worldHitPos, pts, isFinal, isLevelClear) {
      setPhase('ITEM_SHOWCASE');
      const THREE = window.THREE;
      if (!useWebGL || !THREE || !scene || !camera) {
        sym.visualFound = true;
        updateHud();
        flashSilhouette(sym.id);
        playGoldenChime();
        showToast('✨ Leitud: ' + sym.name + '! +' + pts + ' pt • +' + FIND_TIME_BONUS + ' s', true, 1650);
        if (isLevelClear) advanceToLevel2();
        else if (isFinal) finishGame('win');
        else setPhase('PLAYING');
        return;
      }

      disposeHeroAnim();
      playGoldenChime();

      const built = buildFlatHeroArtifact3D(THREE, sym);
      const heroGroup = built.group;
      const startPos = worldHitPos
        ? new THREE.Vector3(worldHitPos.x, worldHitPos.y + 0.04, worldHitPos.z)
        : new THREE.Vector3(0, 0.12, 0);

      const camDir = new THREE.Vector3();
      camera.getWorldDirection(camDir);
      const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
      const focusPos = camera.position.clone().addScaledVector(camDir, 2.25);
      const exitPos = focusPos.clone().addScaledVector(camUp, 1.38).addScaledVector(camDir, -0.25);

      // Pehme tume taustahämardus/vinjett objekti taha (~38% opacity), et ese eristuks kristallselgelt
      const bdGeo = new THREE.PlaneGeometry(14, 14);
      const bdMat = new THREE.MeshBasicMaterial({ color: 0x0d0704, transparent: true, opacity: 0, depthWrite: false });
      const backdropMesh = new THREE.Mesh(bdGeo, bdMat);
      backdropMesh.position.copy(camera.position).addScaledVector(camDir, 2.75);
      backdropMesh.quaternion.copy(camera.quaternion);
      scene.add(backdropMesh);
      built.geos.push(bdGeo);
      built.mats.push(bdMat);

      heroGroup.position.copy(startPos);
      heroGroup.scale.setScalar(0.22);
      scene.add(heroGroup);

      const comboTag = combo >= 2 ? ('  •  ×' + combo + ' kombo') : '';
      showHeroCard(
        'LEITUD: ' + sym.name,
        sym.desc || '',
        '+' + pts + ' pt  •  +' + FIND_TIME_BONUS + ' s' + comboTag
      );

      activeHeroAnim = {
        sym: sym,
        pts: pts,
        combo: combo,
        isFinal: isFinal,
        isLevelClear: Boolean(isLevelClear),
        heroGroup: heroGroup,
        backdropMesh: backdropMesh,
        backdropMat: bdMat,
        sparkleGroup: null,
        particles: [],
        particleMats: [],
        geos: built.geos,
        mats: built.mats,
        texs: built.texs || [],
        startPos: startPos,
        focusPos: focusPos,
        exitPos: exitPos,
        elapsed: 0,
        flyInDur: 0.60,
        showcaseDur: 1.55,
        exitDur: 0.45,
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
        const sc = 0.22 + (1.05 - 0.22) * backOut;
        anim.heroGroup.scale.setScalar(Math.max(0.05, sc));
        anim.heroGroup.quaternion.copy(camera.quaternion);
        // Koorub lamedalt lehe pinnalt püstiasendisse kaamera ette
        anim.heroGroup.rotateX((1 - easeOut) * (-Math.PI * 0.45));
        if (anim.backdropMat) anim.backdropMat.opacity = easeOut * 0.38;
      } else if (anim.elapsed < t2) {
        // 2. Rahulik 360° 3D-keerutus esiplaanil (näitab esikülge, õhukest 1–2 mm serva ja tagakülje "Rehepapp" templit)
        const p = Math.min(1, (anim.elapsed - t1) / anim.showcaseDur);
        if (!anim.burstTriggered) {
          anim.burstTriggered = true;
          spawnHeroSparkles(THREE, anim, anim.focusPos, anim.isFinal);
        }
        if (anim.backdropMat) anim.backdropMat.opacity = 0.38;

        anim.heroGroup.position.copy(anim.focusPos);
        anim.heroGroup.position.y += Math.sin(p * Math.PI * 2) * 0.04;
        const pulse = 1.05 + 0.1 * Math.sin(p * Math.PI * 2) * Math.exp(-p * 2.2);
        anim.heroGroup.scale.setScalar(pulse);
        anim.heroGroup.quaternion.copy(camera.quaternion);
        anim.heroGroup.rotateY(p * Math.PI * 2);
        anim.heroGroup.rotateX(Math.sin(p * Math.PI * 2) * 0.18);
        anim.heroGroup.rotateZ(Math.cos(p * Math.PI * 2) * 0.08);
      } else if (anim.elapsed < t3) {
        // 3. Sujuv lend üles loenduri suunas ja kahanemine (siluett sähvatab kuldseks)
        const p = Math.min(1, (anim.elapsed - t2) / anim.exitDur);
        if (anim.backdropMat) anim.backdropMat.opacity = (1 - p) * 0.38;
        if (!anim.isTrio && !anim.sym.visualFound && p >= 0.42) {
          anim.sym.visualFound = true;
          updateHud();
          flashSilhouette(anim.sym.id);
        }
        if (p >= 0.5) hideHeroCard();
        const easeIn = p * p * (3 - 2 * p);
        anim.heroGroup.position.lerpVectors(anim.focusPos, anim.exitPos, easeIn);
        anim.heroGroup.scale.setScalar(Math.max(0.02, 1 - easeIn * 0.94));
        anim.heroGroup.quaternion.copy(camera.quaternion);
        anim.heroGroup.rotateY(Math.PI * 2.5 + p * Math.PI * 0.65);
      } else {
        if (!anim.sym.visualFound) {
          anim.sym.visualFound = true;
          updateHud();
        }
        const shouldAdvanceLvl = anim.isLevelClear && !anim.isTrio;
        const shouldFinale = anim.isFinal && !anim.isTrio;
        const shouldWin = anim.isTrio;
        disposeHeroAnim();
        if (shouldAdvanceLvl && !finished) {
          advanceToLevel2();
        } else if (shouldFinale && !finished) {
          startTrioFinale();
        } else if (shouldWin && !finished) {
          pendingWinAfterHero = false;
          finishGame('win');
        } else if (!finished) {
          setPhase('PLAYING');
          updateHud();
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

    function startTrioFinale() {
      setPhase('FINALE');
      const THREE = window.THREE;
      if (!useWebGL || !THREE || !scene || !camera) {
        pendingWinAfterHero = false;
        finishGame('win');
        return;
      }
      disposeHeroAnim();
      playVictoryChord();

      const trioRoot = new THREE.Group();
      const geos = [];
      const mats = [];
      const texs = [];
      const offsets = [
        { x: -0.74, y: -0.04, z: 0.06 },
        { x: 0, y: 0.14, z: 0.14 },
        { x: 0.74, y: -0.04, z: 0.06 }
      ];
      for (let i = 0; i < symbols.length; i += 1) {
        const built = buildFlatHeroArtifact3D(THREE, symbols[i]);
        built.group.position.set(offsets[i].x, offsets[i].y, offsets[i].z);
        built.group.scale.setScalar(0.84);
        trioRoot.add(built.group);
        for (let g = 0; g < built.geos.length; g += 1) geos.push(built.geos[g]);
        for (let m = 0; m < built.mats.length; m += 1) mats.push(built.mats[m]);
        for (let t = 0; t < built.texs.length; t += 1) texs.push(built.texs[t]);
      }

      const camDir = new THREE.Vector3();
      camera.getWorldDirection(camDir);
      const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
      const startPos = new THREE.Vector3(0, 0.25, 0);
      const focusPos = camera.position.clone().addScaledVector(camDir, 2.55);
      const exitPos = focusPos.clone().addScaledVector(camUp, 1.4).addScaledVector(camDir, -0.2);

      const bdGeo = new THREE.PlaneGeometry(14, 14);
      const bdMat = new THREE.MeshBasicMaterial({ color: 0x0d0704, transparent: true, opacity: 0, depthWrite: false });
      const backdropMesh = new THREE.Mesh(bdGeo, bdMat);
      backdropMesh.position.copy(camera.position).addScaledVector(camDir, 3.05);
      backdropMesh.quaternion.copy(camera.quaternion);
      scene.add(backdropMesh);
      geos.push(bdGeo);
      mats.push(bdMat);

      trioRoot.position.copy(startPos);
      trioRoot.scale.setScalar(0.2);
      scene.add(trioRoot);

      showHeroCard(
        '🏆 KÕIK 5 REHEPAPI ESET LEITUD!',
        'Kõik salajased esemed on koos — avame sinu tulemuse ja pakkumise.',
        'Finaalboonus + aja lisapunktid'
      );

      activeHeroAnim = {
        sym: symbols[0],
        pts: 0,
        combo: combo,
        isFinal: true,
        isTrio: true,
        heroGroup: trioRoot,
        backdropMesh: backdropMesh,
        backdropMat: bdMat,
        sparkleGroup: null,
        particles: [],
        particleMats: [],
        geos: geos,
        mats: mats,
        texs: texs,
        startPos: startPos,
        focusPos: focusPos,
        exitPos: exitPos,
        elapsed: 0,
        flyInDur: 0.50,
        showcaseDur: 2.0,
        exitDur: 0.45,
        burstTriggered: false
      };
    }

    function triggerKrattPrank(clientX, clientY) {
      if (destroyed || !started || finished || pendingWinAfterHero) return;
      setScoreTarget(Math.max(0, score - 25));
      combo = 0;
      krattShakeTimer = 0.24;
      updateHud();
      Core.emit(container, 'scorechange', { module: 'book-3d', score: score, delta: -25 }, opts.onScoreChange);

      // Lühike madal krati müksatus Web Audio kaudu
      const ctx = getAudioCtx();
      if (ctx) {
        try {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(165, ctx.currentTime);
          osc.frequency.exponentialRampToValueAtTime(78, ctx.currentTime + 0.14);
          gain.gain.setValueAtTime(0.05, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.16);
        } catch (_) {}
      }

      spawnFloatingPopup(KRATT_TAUNTS[Math.floor(Math.random() * KRATT_TAUNTS.length)], false, clientX, clientY);
    }

    function advanceToLevel2() {
      if (destroyed || finished) return;
      setPhase('LEVEL_TRANSITION');
      playVictoryChord();
      timeLeft += LEVEL2_TIME_BONUS;
      maxTimeForBar = Math.max(maxTimeForBar, timeLeft);
      showToast('✨ Tase 1 läbitud! +' + LEVEL2_TIME_BONUS + ' s lisaaega — algab Tase 2: Krati salaplaan', true, 2200);
      levelAdvanceTimer = setTimeout(function () {
        levelAdvanceTimer = null;
        if (destroyed || finished) return;
        levelIdx = 1;
        foundCount = 0;
        symbols = assignHiddenSymbols(1);
        pendingWinAfterHero = false;
        setPhase('PLAYING');
        redrawAllPages();
        updateHud();
      }, 1350);
    }

    function startGame() {
      if (destroyed || phase !== 'START') return;
      if (startEl) startEl.hidden = true;
      playPageRustle();
      if (useWebGL && frontCoverPivot && coverOpenProgress < 0.99) {
        // Raske 3D-kaas avaneb sujuva kaarega (~1.2 s), alles seejärel käivitub taimer
        setPhase('OPENING');
        coverOpening = true;
        coverOpenElapsed = 0;
        updateHud();
        return;
      }
      started = true;
      setPhase('PLAYING');
      onboardingDone = false;
      onboardingElapsed = 0;
      if (onboardEl) onboardEl.classList.remove('is-hidden');
      updateHud();
    }

    function collectSymbol(sym, worldHitPos, clientX, clientY) {
      if (!sym || sym.found || phase !== 'PLAYING') return;
      sym.found = true;
      foundCount += 1;
      totalFoundCount += 1;
      timeLeft += FIND_TIME_BONUS;
      maxTimeForBar = Math.max(maxTimeForBar, timeLeft);
      const nowSec = maxTimeForBar - timeLeft;
      if (lastFindTime > 0 && Math.abs(nowSec - lastFindTime) <= 14) {
        combo = Math.min(3, combo + 1);
      } else {
        combo = 1;
      }
      lastFindTime = nowSec;
      const pts = 250 * combo;
      setScoreTarget(score + pts);
      spawnFloatingPopup('+' + pts + ' pt • +' + FIND_TIME_BONUS + ' s', true, clientX, clientY);
      const isLevelClear = levelIdx === 0 && foundCount >= symbols.length;
      const isFinal = levelIdx === 1 && foundCount >= symbols.length;
      if (isLevelClear || isFinal) pendingWinAfterHero = true;
      redrawAllPages();
      updateHud();
      Core.emit(container, 'scorechange', { module: 'book-3d', score: score, delta: pts }, opts.onScoreChange);
      startHeroCelebration(sym, worldHitPos, pts, isFinal, isLevelClear);
    }

    function goToSpread(nextSpread) {
      if (phase !== 'PLAYING' || isLeafTurning()) return;
      const clamped = Math.max(0, Math.min(LEAF_COUNT, nextSpread));
      if (clamped === currentSpread) return;
      // Korraga pöörleb ainult üks leht, et vältida kattumist ja poolikuid olekuid
      const stepTarget = clamped > currentSpread ? (currentSpread + 1) : (currentSpread - 1);
      dismissOnboarding();
      hideLoupe();
      playPageRustle();
      currentSpread = stepTarget;
      for (let i = 0; i < leaves.length; i += 1) {
        leaves[i].targetAngle = i < currentSpread ? Math.PI : 0;
      }
      updateHud();
      if (!useWebGL) renderFallback2D();
    }

    // --- 2D Fallback (täielikult mängitav 2D gravüür-raamat, kui WebGL / Three.js pole saadaval) ---
    function renderFallback2D() {
      if (destroyed || !viewportEl) return;
      const leftIdx = currentSpread * 2;
      const rightIdx = currentSpread * 2 + 1;
      const sL = getSymbolOnPage(leftIdx);
      const sR = getSymbolOnPage(rightIdx);

      if (!fallbackCanvases.left || !fallbackCanvases.right || !viewportEl.querySelector('.pm-b3d-fb-book')) {
        viewportEl.innerHTML =
          '<div class="pm-b3d-fb-book">' +
            '<div class="pm-b3d-fb-page" data-fb-side="left"><canvas class="pm-b3d-fb-canvas" width="512" height="680"></canvas></div>' +
            '<div class="pm-b3d-fb-page" data-fb-side="right"><canvas class="pm-b3d-fb-canvas" width="512" height="680"></canvas></div>' +
          '</div>';
        const cvs = viewportEl.querySelectorAll('.pm-b3d-fb-canvas');
        fallbackCanvases.left = cvs[0] || null;
        fallbackCanvases.right = cvs[1] || null;
      }
      if (fallbackCanvases.left) {
        fallbackCanvases.left.setAttribute('data-fb-page', String(leftIdx));
        renderPageCanvas(fallbackCanvases.left, leftIdx, sL, sL ? sL.found : false, loadedPageImages[leftIdx]);
      }
      if (fallbackCanvases.right) {
        fallbackCanvases.right.setAttribute('data-fb-page', String(rightIdx));
        renderPageCanvas(fallbackCanvases.right, rightIdx, sR, sR ? sR.found : false, loadedPageImages[rightIdx]);
      }
    }

    // --- Three.js 3D-raamat ---
    function disposeThree() {
      disposeHeroAnim();
      if (renderer) {
        try {
          if (renderer.domElement && webglContextLostHandler) {
            renderer.domElement.removeEventListener('webglcontextlost', webglContextLostHandler);
          }
          renderer.dispose();
          if (renderer.domElement && renderer.domElement.parentNode) {
            renderer.domElement.parentNode.removeChild(renderer.domElement);
          }
        } catch (_) {}
        renderer = null;
        webglContextLostHandler = null;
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
      frontCoverPivot = null;
      livingSmoke = [];
      livingOwlEyes = null;
      lanternLight = null;
      glintMesh = null;
      glintMat = null;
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
      // Selged minimaalsed kõrgusvahed (z-fighting vaba) + lisatõste pööramise ajal
      const restRightY = 0.036 + (LEAF_COUNT - leaf.index) * 0.016;
      const restLeftY = 0.036 + (leaf.index + 1) * 0.016;
      const baseY = restRightY + (restLeftY - restRightY) * (ang / Math.PI) + turnSin * 0.085;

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
        webglContextLostHandler = function (ev) {
          if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
          if (destroyed) return;
          disposeThree();
          useWebGL = false;
          if (phase === 'OPENING') {
            coverOpening = false;
            started = true;
            setPhase('PLAYING');
          }
          renderFallback2D();
          updateHud();
        };
        renderer.domElement.addEventListener('webglcontextlost', webglContextLostHandler, false);

        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(30, 1.5, 0.1, 40);
        camera.position.set(0, 6.2, 2.0);
        camera.lookAt(0, 0, 0.04);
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

        // Pehme soe küünla-/laternavalgus kursori all (loob sooja fookuslaigu ilma lehti üle valgustamata)
        lanternLight = new THREE.PointLight(0xffcf78, 0.68, 4.4, 2);
        lanternLight.position.set(0, 0.9, 0.15);
        scene.add(lanternLight);

        // Peen metallihelk, mis süttib korraks peidetud eseme lähedal laternavalguses
        const glintGeo = new THREE.OctahedronGeometry(0.052, 0);
        glintMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0, depthWrite: false });
        createdGeos.push(glintGeo);
        createdMats.push(glintMat);
        glintMesh = new THREE.Mesh(glintGeo, glintMat);
        glintMesh.visible = false;
        scene.add(glintMesh);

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
        leftCover.position.set(-(pageW * 0.5 + 0.06), -0.17, 0);
        leftCover.receiveShadow = true;
        bookGroup.add(leftCover);

        const rightCover = new THREE.Mesh(coverGeo, coverMat);
        rightCover.position.set(pageW * 0.5 + 0.06, -0.17, 0);
        rightCover.receiveShadow = true;
        bookGroup.add(rightCover);

        const spine = new THREE.Mesh(spineGeo, coverMat);
        spine.rotation.x = Math.PI * 0.5;
        spine.position.set(0, -0.19, 0);
        bookGroup.add(spine);

        // Kuldsed nurgakaunistused kaantel
        [
          [-(pageW + 0.01), -(pageH * 0.5 - 0.03)],
          [-(pageW + 0.01), (pageH * 0.5 - 0.03)],
          [(pageW + 0.01), -(pageH * 0.5 - 0.03)],
          [(pageW + 0.01), (pageH * 0.5 - 0.03)]
        ].forEach(function (pt) {
          const cMesh = new THREE.Mesh(cornerGeo, goldMat);
          cMesh.position.set(pt[0], -0.165, pt[1]);
          bookGroup.add(cMesh);
        });

        const leftBlock = new THREE.Mesh(blockGeo, blockMat);
        leftBlock.position.set(-pageW * 0.5, -0.07, 0);
        leftBlock.receiveShadow = true;
        bookGroup.add(leftBlock);

        const rightBlock = new THREE.Mesh(blockGeo, blockMat);
        rightBlock.position.set(pageW * 0.5, -0.07, 0);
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
        const baseLeftMat = new THREE.MeshStandardMaterial({
          map: baseLeftTex, roughness: 0.92, metalness: 0.0, emissive: 0x000000,
          polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2
        });
        createdMats.push(baseLeftMat);
        baseLeftMesh = new THREE.Mesh(basePageGeo, baseLeftMat);
        baseLeftMesh.position.set(-pageW * 0.5, 0.018, 0);
        baseLeftMesh.receiveShadow = true;
        baseLeftMesh.userData = { pageIdx: 0 };
        bookGroup.add(baseLeftMesh);

        baseRightCanvas = document.createElement('canvas');
        baseRightCanvas.width = 512;
        baseRightCanvas.height = 680;
        baseRightTex = makePageTexture(baseRightCanvas, false);
        const baseRightMat = new THREE.MeshStandardMaterial({
          map: baseRightTex, roughness: 0.92, metalness: 0.0, emissive: 0x000000,
          polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2
        });
        createdMats.push(baseRightMat);
        baseRightMesh = new THREE.Mesh(basePageGeo, baseRightMat);
        baseRightMesh.position.set(pageW * 0.5, 0.018, 0);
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

        // Kinnine 3D esikaas stardivaates ("REHEPAPP ehk NOVEMBER — Andrus Kivirähk") + kuldsed nurgad
        const coverCanvas = document.createElement('canvas');
        coverCanvas.width = 512;
        coverCanvas.height = 680;
        const cCtx = coverCanvas.getContext('2d');
        const cGrad = cCtx.createLinearGradient(0, 0, 512, 680);
        cGrad.addColorStop(0, '#5a211d');
        cGrad.addColorStop(0.5, '#421614');
        cGrad.addColorStop(1, '#2b0d0b');
        cCtx.fillStyle = cGrad;
        cCtx.fillRect(0, 0, 512, 680);
        cCtx.strokeStyle = '#d4a038';
        cCtx.lineWidth = 6;
        cCtx.strokeRect(26, 26, 460, 628);
        cCtx.lineWidth = 2;
        cCtx.strokeRect(38, 38, 436, 604);
        cCtx.fillStyle = '#f5d06c';
        cCtx.textAlign = 'center';
        cCtx.font = 'bold 20px Georgia, serif';
        cCtx.fillText('ANDRUS KIVIRÄHK', 256, 152);
        cCtx.font = 'bold 54px Georgia, serif';
        cCtx.fillText('REHEPAPP', 256, 246);
        cCtx.font = 'italic 28px Georgia, serif';
        cCtx.fillText('ehk November', 256, 294);
        cCtx.strokeStyle = '#d4a038';
        cCtx.lineWidth = 2.5;
        cCtx.beginPath(); cCtx.moveTo(136, 332); cCtx.lineTo(376, 332); cCtx.stroke();
        // Kuldne kuusirp esikaanel
        cCtx.fillStyle = '#e5b84b';
        cCtx.beginPath(); cCtx.arc(256, 428, 48, 0.45, Math.PI * 1.65); cCtx.fill();
        cCtx.font = 'bold 16px Georgia, serif';
        cCtx.fillStyle = '#e8c468';
        cCtx.fillText('3D PEITEPILDIRAAMAT', 256, 560);

        const frontCoverTex = makePageTexture(coverCanvas, false);
        const frontCoverTopMat = new THREE.MeshStandardMaterial({ map: frontCoverTex, roughness: 0.52, metalness: 0.24 });
        const frontCoverInnerMat = new THREE.MeshStandardMaterial({ color: 0x3a1814, roughness: 0.85, metalness: 0.05 });
        createdMats.push(frontCoverTopMat, frontCoverInnerMat);

        frontCoverPivot = new THREE.Group();
        frontCoverPivot.position.set(0, 0.145, 0);
        const frontSlab = new THREE.Mesh(coverGeo, [coverMat, coverMat, frontCoverTopMat, frontCoverInnerMat, coverMat, coverMat]);
        frontSlab.position.set(pageW * 0.5 + 0.06, 0.04, 0);
        frontSlab.castShadow = true;
        frontSlab.receiveShadow = true;
        frontCoverPivot.add(frontSlab);
        // Kuldsed nurgad esikaanel
        [
          [pageW + 0.01, -(pageH * 0.5 - 0.03)],
          [pageW + 0.01, (pageH * 0.5 - 0.03)]
        ].forEach(function (pt) {
          const fc = new THREE.Mesh(cornerGeo, goldMat);
          fc.position.set(pt[0], 0.045, pt[1]);
          frontCoverPivot.add(fc);
        });
        bookGroup.add(frontCoverPivot);

        // Elavad pisidetailid (Secondary Action): vaikselt tõusev suitsujuga + pilgutavad öökullisilmad
        const smokeGeo = new THREE.SphereGeometry(0.055, 8, 8);
        const smokeMat = new THREE.MeshBasicMaterial({ color: 0xe6dac4, transparent: true, opacity: 0.26, depthWrite: false });
        const eyeGeo = new THREE.SphereGeometry(0.028, 8, 8);
        const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0, depthWrite: false });
        createdGeos.push(smokeGeo, eyeGeo);
        createdMats.push(smokeMat, eyeMat);

        livingSmoke = [];
        for (let sm = 0; sm < 3; sm += 1) {
          const sMesh = new THREE.Mesh(smokeGeo, smokeMat);
          sMesh.visible = false;
          bookGroup.add(sMesh);
          livingSmoke.push({ mesh: sMesh, phase: sm * 0.33 });
        }

        livingOwlEyes = new THREE.Group();
        const eyeL = new THREE.Mesh(eyeGeo, eyeMat); eyeL.position.set(-0.045, 0, 0);
        const eyeR = new THREE.Mesh(eyeGeo, eyeMat); eyeR.position.set(0.045, 0, 0);
        livingOwlEyes.add(eyeL, eyeR);
        livingOwlEyes.position.set(0.95, 0.09, -0.58);
        livingOwlEyes.visible = false;
        livingOwlEyes.userData = { mat: eyeMat };
        bookGroup.add(livingOwlEyes);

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
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      camera.aspect = w / h;
      // Kohanda kaugust kitsaste bänneriformaatide (3:4, portrait, 1:1) jaoks — mugav ~18° ülaltvaade
      const aspectFactor = camera.aspect < 1.32 ? (1.34 / Math.max(0.55, camera.aspect)) : 1;
      baseCamPos.x = 0;
      baseCamPos.y = 6.2 * aspectFactor;
      baseCamPos.z = 2.0 * aspectFactor;
      camera.position.set(baseCamPos.x, baseCamPos.y, baseCamPos.z);
      camera.lookAt(0, 0, 0.04);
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

      if (phase === 'PLAYING') {
        timeLeft = Math.max(0, timeLeft - dt);
        updateTimeVisuals();
        if (timeLeft <= 0) finishGame('timeout');
      }

      if (scoreRoll.elapsed < scoreRoll.dur) {
        scoreRoll.elapsed = Math.min(scoreRoll.dur, scoreRoll.elapsed + dt);
        const p = scoreRoll.elapsed / scoreRoll.dur;
        const easeOut = 1 - Math.pow(1 - p, 3);
        displayedScore = scoreRoll.from + (scoreRoll.to - scoreRoll.from) * easeOut;
        if (scoreEl) scoreEl.textContent = String(Math.round(displayedScore));
      } else if (displayedScore !== score) {
        displayedScore = score;
        if (scoreEl) scoreEl.textContent = String(Math.round(score));
      }

      if (useWebGL && renderer && scene && camera) {
        // Raske 3D-esikaane rahulik avanemisanimatsioon (~1.2 s) stardis
        if (coverOpening && frontCoverPivot) {
          coverOpenElapsed += dt;
          const p = Math.min(1, coverOpenElapsed / 1.2);
          const ease = 1 - Math.pow(1 - p, 3);
          coverOpenProgress = ease;
          frontCoverPivot.rotation.z = ease * Math.PI;
          if (bookGroup) bookGroup.position.x = -(1 - ease) * 0.92;
          if (p >= 1) {
            coverOpening = false;
            frontCoverPivot.visible = false;
            if (bookGroup) bookGroup.position.x = 0;
            started = true;
            setPhase('PLAYING');
            onboardingDone = false;
            onboardingElapsed = 0;
            if (onboardEl) onboardEl.classList.remove('is-hidden');
            updateHud();
          }
        }

        // Elavad pisidetailid: rehetare suitsujuga ja öise metsa pilgutavad öökullisilmad
        const leftScene = (PAGE_CONTENT[currentSpread * 2] || {}).scene;
        const rightScene = (PAGE_CONTENT[currentSpread * 2 + 1] || {}).scene;
        const showSmoke = started && !finished && (leftScene === 'rehetare' || rightScene === 'rehetare');
        for (let sm = 0; sm < livingSmoke.length; sm += 1) {
          const item = livingSmoke[sm];
          item.mesh.visible = showSmoke;
          if (showSmoke) {
            item.phase = (item.phase + dt * 0.32) % 1;
            const sideX = rightScene === 'rehetare' ? 1.08 : -0.92;
            item.mesh.position.set(
              sideX + Math.sin(item.phase * Math.PI * 2 + sm) * 0.08,
              0.12 + item.phase * 0.55,
              -0.46 - item.phase * 0.16
            );
            item.mesh.scale.setScalar(0.65 + item.phase * 1.15);
          }
        }
        if (livingOwlEyes) {
          const showOwl = started && !finished && (leftScene === 'forest' || rightScene === 'forest');
          livingOwlEyes.visible = showOwl;
          if (showOwl) {
            const blinkCycle = glintClock % 3.6;
            const openAmt = (blinkCycle > 0.12 && blinkCycle < 0.34) ? 0.05 : 0.78;
            livingOwlEyes.position.x = rightScene === 'forest' ? 1.02 : -1.02;
            livingOwlEyes.userData.mat.opacity = openAmt;
          }
        }
        // Esimese sekundi onboarding: kergita parema lehe alumist nurka korra õrnalt pärast starti
        if (started && !onboardingDone && !finished && currentSpread === 0 && leaves[0] && !dragTurn) {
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
              lf.angle += diff * Math.min(1, dt * 5.2);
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

        // Peen 2–3° kaamera hiire-parallaks + kerge Krati mikro-võpatus vale klõpsu korral
        let shakeX = 0;
        let shakeY = 0;
        if (krattShakeTimer > 0) {
          krattShakeTimer = Math.max(0, krattShakeTimer - dt);
          const mag = (krattShakeTimer / 0.24) * 0.085;
          shakeX = Math.sin(krattShakeTimer * 58) * mag;
          shakeY = Math.cos(krattShakeTimer * 46) * mag * 0.6;
        }
        if (!Core.prefersReducedMotion()) {
          // Väga rahulik ja stabiilne <= ±0.6° kaamera parallaks aeglase sumbumisega
          const damp = Math.min(1, dt * 2.0);
          smoothParallax.x += (pointerParallax.x - smoothParallax.x) * damp;
          smoothParallax.y += (pointerParallax.y - smoothParallax.y) * damp;
          camera.position.set(
            baseCamPos.x + smoothParallax.x * 0.04 + shakeX,
            baseCamPos.y - smoothParallax.y * 0.02 + shakeY,
            baseCamPos.z + smoothParallax.y * 0.025
          );
          camera.lookAt(0, 0, 0.04);
        } else if (shakeX || shakeY) {
          camera.position.set(baseCamPos.x + shakeX, baseCamPos.y + shakeY, baseCamPos.z);
          camera.lookAt(0, 0, 0.04);
        }

        // Küünla-/laternavalguse sujuv liikumine ja kerge elav värelus
        glintClock += dt;
        if (lanternLight) {
          const lDamp = Math.min(1, dt * 8.5);
          lanternLight.position.x += (lanternTarget.x - lanternLight.position.x) * lDamp;
          lanternLight.position.y += (lanternTarget.y - lanternLight.position.y) * lDamp;
          lanternLight.position.z += (lanternTarget.z - lanternLight.position.z) * lDamp;
          lanternLight.intensity = 0.66 + Math.sin(glintClock * 7.2) * 0.045;
        }
        if (glintMesh && glintMat) {
          if (glintOpacity > 0.01) {
            glintOpacity = Math.max(0, glintOpacity - dt * 1.9);
            glintMesh.visible = true;
            glintMat.opacity = glintOpacity;
            glintMesh.rotation.y += dt * 4.5;
            glintMesh.scale.setScalar(0.75 + glintOpacity * 0.55);
          } else {
            glintMesh.visible = false;
            glintMat.opacity = 0;
          }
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
      coverOpening = false;
      coverOpenProgress = 1;
      if (frontCoverPivot) { frontCoverPivot.rotation.z = Math.PI; frontCoverPivot.visible = false; }
      if (bookGroup) bookGroup.position.x = 0;
      started = true;
      levelIdx = 1;
      symbols.forEach(function (s) { s.found = true; s.visualFound = true; });
      foundCount = symbols.length;
      totalFoundCount = TOTAL_TARGET_ITEMS;
      if (score < 1450) setScoreTarget(1450);
      redrawAllPages();
      finishGame('force-win');
    }

    function reset() {
      if (destroyed) return;
      clearTimers();
      disposeHeroAnim();
      pendingWinAfterHero = false;
      dragTurn = null;
      started = false;
      setPhase('START');
      coverOpening = false;
      coverOpenElapsed = 0;
      coverOpenProgress = 0;
      loupeActive = false;
      hideLoupe();
      if (frontCoverPivot) {
        frontCoverPivot.rotation.z = 0;
        frontCoverPivot.visible = true;
      }
      if (bookGroup) bookGroup.position.x = useWebGL ? -0.92 : 0;
      levelIdx = 0;
      symbols = assignHiddenSymbols(0);
      foundCount = 0;
      totalFoundCount = 0;
      combo = 0;
      lastFindTime = 0;
      glintOpacity = 0;
      krattShakeTimer = 0;
      onboardingDone = false;
      onboardingElapsed = 0;
      score = 0;
      displayedScore = 0;
      scoreRoll = { from: 0, to: 0, elapsed: 0.32, dur: 0.32 };
      timeLeft = ROUND_SECONDS;
      maxTimeForBar = ROUND_SECONDS;
      currentSpread = 0;
      finished = false;
      if (startEl) startEl.hidden = false;
      if (winEl) winEl.hidden = true;
      if (missedEl) missedEl.hidden = true;
      if (toastEl) toastEl.hidden = true;
      if (onboardEl) onboardEl.classList.add('is-hidden');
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

    function getHitRadius(ev) {
      const isTouch = (ev && ev.pointerType === 'touch') || (window.innerWidth && window.innerWidth <= 768);
      return isTouch ? 0.24 : 0.16;
    }

    // --- Interaktsioon: 3D lehe lohistamine, luup, hover-nurgatõste ja andestav UV sümboliklõps ---
    function onPointerDown(ev) {
      if (destroyed || phase !== 'PLAYING' || !useWebGL || isLeafTurning()) return;
      if (ev.button !== undefined && ev.button !== 0) return;
      if (!viewportEl.contains(ev.target)) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const relX = (ev.clientX - rect.left) / Math.max(1, rect.width);

      // Kui sõrm/kursor vajutab otse leidmata eseme peale, väldi juhuslikku lehe keeramist
      let onSymbol = false;
      const downHit = raycastBook(ev.clientX, ev.clientY);
      if (downHit && downHit.object && downHit.uv) {
        const sym = getSymbolOnPage(downHit.object.userData.pageIdx);
        if (sym && !sym.found) {
          const isBack = downHit.object.userData.side === 'back';
          const hu = isBack ? (1 - downHit.uv.x) : downHit.uv.x;
          if (Math.hypot(hu - sym.u, downHit.uv.y - sym.v) <= getHitRadius(ev)) {
            onSymbol = true;
          }
        }
      }

      // Määra, kumba lehte kasutaja haarab (parem pool -> järgmine leht, vasak pool -> eelmine leht)
      let leafIdx = -1;
      if (!onSymbol) {
        if (relX >= 0.5 && currentSpread < LEAF_COUNT) leafIdx = currentSpread;
        else if (relX < 0.5 && currentSpread > 0) leafIdx = currentSpread - 1;
      }
      dragTurn = {
        leafIdx: leafIdx,
        onSymbol: onSymbol,
        startX: ev.clientX,
        startY: ev.clientY,
        startAngle: leafIdx >= 0 ? leaves[leafIdx].angle : 0,
        moved: false,
        pointerId: ev.pointerId
      };
    }

    function onPointerMove(ev) {
      if (destroyed) return;
      // 2D fallback luup
      if (!useWebGL) {
        if (loupeActive && started && !finished) {
          const fbCvs = ev.target && ev.target.closest ? ev.target.closest('.pm-b3d-fb-canvas') : null;
          if (fbCvs) {
            const r = fbCvs.getBoundingClientRect();
            if (r.width && r.height) {
              const u = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
              const v = Math.max(0, Math.min(1, 1 - (ev.clientY - r.top) / r.height));
              updateLoupeAt(fbCvs, u, v, ev.clientX, ev.clientY, ev.pointerType === 'touch');
            }
          } else {
            hideLoupe();
          }
        }
        return;
      }
      if (!renderer) return;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width && rect.height) {
        pointerParallax.x = Math.max(-1, Math.min(1, ((ev.clientX - rect.left) / rect.width - 0.5) * 2));
        pointerParallax.y = Math.max(-1, Math.min(1, ((ev.clientY - rect.top) / rect.height - 0.5) * 2));
      }

      if (dragTurn && ev.pointerId === dragTurn.pointerId) {
        const dx = ev.clientX - dragTurn.startX;
        if (!dragTurn.moved && !dragTurn.onSymbol && Math.abs(dx) > 10 && dragTurn.leafIdx >= 0) {
          dragTurn.moved = true;
          hideLoupe();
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

      // Hover-vihje + liikuv küünlavalgus + luup + metallihelk peidetud eseme lähedal
      if (phase === 'PLAYING' && !isLeafTurning()) {
        const relX = (ev.clientX - rect.left) / Math.max(1, rect.width);
        const inside = ev.clientX >= rect.left && ev.clientX <= rect.right && ev.clientY >= rect.top && ev.clientY <= rect.bottom;
        for (let i = 0; i < leaves.length; i += 1) {
          let lift = 0;
          if (inside && i === currentSpread && relX > 0.72) lift = 1;
          else if (inside && i === currentSpread - 1 && relX < 0.28) lift = 0.85;
          leaves[i].targetHoverLift = lift;
        }
        if (inside) {
          const hoverHit = raycastBook(ev.clientX, ev.clientY);
          if (hoverHit && hoverHit.point) {
            lanternTarget.x = hoverHit.point.x;
            lanternTarget.y = hoverHit.point.y + 0.62;
            lanternTarget.z = hoverHit.point.z + 0.12;
            if (hoverHit.object && hoverHit.uv) {
              const pIdx = hoverHit.object.userData.pageIdx;
              const isBack = hoverHit.object.userData.side === 'back';
              const hu = isBack ? (1 - hoverHit.uv.x) : hoverHit.uv.x;
              const hv = hoverHit.uv.y;
              if (loupeActive) {
                updateLoupeAt(getPageCanvasByIdx(pIdx), hu, hv, ev.clientX, ev.clientY, ev.pointerType === 'touch');
              } else {
                hideLoupe();
              }
              const sym = getSymbolOnPage(pIdx);
              if (sym && !sym.found && Math.hypot(hu - sym.u, hv - sym.v) <= 0.18 && glintMesh) {
                glintMesh.position.set(hoverHit.point.x, hoverHit.point.y + 0.06, hoverHit.point.z);
                glintOpacity = Math.max(glintOpacity, 0.72);
              }
            }
          } else {
            hideLoupe();
          }
        } else {
          hideLoupe();
          lanternTarget.x = 0;
          lanternTarget.y = 0.9;
          lanternTarget.z = 0.15;
        }
      } else {
        hideLoupe();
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

      if (phase !== 'PLAYING' || isLeafTurning()) return;
      const moveDist = Math.hypot(ev.clientX - dtState.startX, ev.clientY - dtState.startY);
      if (moveDist >= 8) return;

      // Lühike klõps (< 8 px): kontrolli AINULT hetkel avatud lehepaari peidetud esemeid
      const hit = raycastBook(ev.clientX, ev.clientY);
      if (hit && hit.object && hit.uv) {
        const pageIdx = hit.object.userData.pageIdx;
        const openLeft = currentSpread * 2;
        const openRight = openLeft + 1;
        if (pageIdx !== openLeft && pageIdx !== openRight) return;

        const sym = getSymbolOnPage(pageIdx);
        const isBack = hit.object.userData.side === 'back';
        const hitU = isBack ? (1 - hit.uv.x) : hit.uv.x;
        const hitV = hit.uv.y;
        if (sym && !sym.found) {
          const dist = Math.hypot(hitU - sym.u, hitV - sym.v);
          if (dist <= getHitRadius(ev)) {
            collectSymbol(sym, hit.point, ev.clientX, ev.clientY);
            return;
          }
        }
        // Kui klõpsati selgelt lehe välimisele servale, keera lehte
        if (!isBack && hitU > 0.84 && currentSpread < LEAF_COUNT) {
          goToSpread(currentSpread + 1);
        } else if ((isBack || pageIdx === 0) && hitU < 0.16 && currentSpread > 0) {
          goToSpread(currentSpread - 1);
        } else if (hitV >= 0.24 && hitV <= 0.80 && hitU >= 0.14 && hitU <= 0.86) {
          // Vale klõps selgelt peitepildi alal -> Krati vingerpuss (-25 pt + kombo nulli)
          triggerKrattPrank(ev.clientX, ev.clientY);
        }
      }
    }

    function onWindowBlur() {
      if (!dragTurn) return;
      const dtState = dragTurn;
      dragTurn = null;
      if (dtState.leafIdx >= 0 && leaves[dtState.leafIdx]) {
        const lf = leaves[dtState.leafIdx];
        lf.targetAngle = lf.angle >= Math.PI * 0.5 ? Math.PI : 0;
        currentSpread = lf.targetAngle > 0 ? Math.max(currentSpread, dtState.leafIdx + 1) : Math.min(currentSpread, dtState.leafIdx);
        updateHud();
      }
      hideLoupe();
    }

    function onKeyDown(ev) {
      if (destroyed || phase !== 'PLAYING') return;
      const tag = ev.target && ev.target.tagName ? ev.target.tagName.toUpperCase() : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        goToSpread(currentSpread - 1);
      } else if (ev.key === 'ArrowRight') {
        ev.preventDefault();
        goToSpread(currentSpread + 1);
      }
    }

    function onRootClick(ev) {
      if (destroyed) return;
      if (ev.target.closest('[data-b3d-start-btn]')) { startGame(); return; }
      if (ev.target.closest('[data-b3d-loupe]')) {
        loupeActive = !loupeActive;
        if (!loupeActive) hideLoupe();
        updateHud();
        return;
      }
      // 2D fallback lehe klõpsamine (täielik peitepildi tabamiskontroll)
      const fbCvs = !useWebGL && ev.target.closest ? ev.target.closest('.pm-b3d-fb-canvas') : null;
      if (fbCvs && started && !finished) {
        const r = fbCvs.getBoundingClientRect();
        if (r.width && r.height) {
          const hitU = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
          const hitV = Math.max(0, Math.min(1, 1 - (ev.clientY - r.top) / r.height));
          const pIdx = Number(fbCvs.getAttribute('data-fb-page'));
          const sym = getSymbolOnPage(pIdx);
          if (sym && !sym.found && Math.hypot(hitU - sym.u, hitV - sym.v) <= getHitRadius(ev)) {
            collectSymbol(sym, null, ev.clientX, ev.clientY);
            return;
          }
          if (hitV >= 0.22 && hitV <= 0.82 && hitU >= 0.12 && hitU <= 0.88) {
            triggerKrattPrank(ev.clientX, ev.clientY);
          }
        }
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
        setPhase('DATA_CAPTURE');
        const payload = buildResultPayload();
        Core.emit(container, 'submit', payload, opts.onSubmit);
        if (typeof opts.onContinue === 'function') {
          try { opts.onContinue(payload); } catch (_) {}
        }
      }
    }

    useWebGL = initThreeBook();
    initOptionalPageImages();

    rootEl.addEventListener('click', onRootClick);
    viewportEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('keydown', onKeyDown);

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
        window.removeEventListener('blur', onWindowBlur);
        window.removeEventListener('keydown', onKeyDown);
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
