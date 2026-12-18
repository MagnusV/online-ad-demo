/**
 * AdModules.Book3DGame: iseseisvalt eksporditav 24-leheküljeline 3D-raamatumäng
 * Rahvajuttude ainetel interaktiivne peitepildiraamat.
 * Virtualiseeritud 4 CanvasTexture-iga 3D-raamat (paksenevad leheplokid, 1 sujuv pöörduv 3D-leht,
 * ACESFilmicToneMapping, matt paber, köitevari, Focus Zoom, 6 lamedat 3D-eset, Herbaarium Lk 23–24,
 * Rahulik avastamine / Ajapeale jaht, messingluup, Web Audio koldetule pragin + 2D canvas fallback).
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

  const TOTAL_PAGES = 24;
  const TOTAL_SPREADS = 12; // 0..11 (Lk 1–2 kuni Lk 23–24)
  const TIMED_SECONDS = 75;
  const FIND_TIME_BONUS = 10;

  const CHAPTER_BOOKMARKS = Object.freeze([
    { label: 'I. Mõisa ait', spread: 1, minPage: 0, maxPage: 5 },
    { label: 'II. Rehetare', spread: 3, minPage: 6, maxPage: 9 },
    { label: 'III. Risttee', spread: 5, minPage: 10, maxPage: 15 },
    { label: 'IV. Öine mets', spread: 8, minPage: 16, maxPage: 21 },
    { label: 'Leidude kogu', spread: 11, minPage: 22, maxPage: 23, isHerbarium: true }
  ]);

  function getChapterForPage(pageIdx) {
    for (let i = 0; i < CHAPTER_BOOKMARKS.length; i += 1) {
      const bm = CHAPTER_BOOKMARKS[i];
      if (!bm.isHerbarium && pageIdx >= bm.minPage && pageIdx <= bm.maxPage) return bm.label;
    }
    return 'I. Mõisa ait';
  }

  const SYMBOLS = Object.freeze([
    {
      id: 'coin',
      name: 'Vana hõberaha',
      shortName: 'Hõberaha',
      icon: '🪙',
      stamp: 'HÕBERAHA • RISTTEE',
      riddle: '„Ristteel maksab ainult päris hõbe…“',
      desc: 'Hõbemünt, millega ristteel Vanapaganaga kaubeldakse.',
      story: '„Kolm tilka verd on kallis, aga üks kaval hõberaha päästab nii mõnegi talumehe.“'
    },
    {
      id: 'key',
      name: 'Mõisa lame võti',
      shortName: 'Mõisa võti',
      icon: '🗝️',
      stamp: 'MÕISA AIT • SALAVÕTI',
      riddle: '„Mõisa aida uks ei avane palja sõnaga…“',
      desc: 'Raske sepisvõti, mis avab mõisa viljaaida salaukse.',
      story: '„Paruni aidas leidub kõike, peaasi, et kubjas öösel magab.“'
    },
    {
      id: 'contract',
      name: 'Vanapagana lepinguleht',
      shortName: 'Lepinguleht',
      icon: '📜',
      stamp: 'KOLM TILKA • NOVEMBER',
      riddle: '„Kolm punast tilka pärgamendil…“',
      desc: 'Kolme punase tilgaga kinnitatud lepinguleht ristteelt.',
      story: '„Vanapagan armastab korda: sõstar või veri, paber olgu alla kirjutatud.“'
    },
    {
      id: 'brooch',
      name: 'Hõbesõlg',
      shortName: 'Hõbesõlg',
      icon: '✴️',
      stamp: 'MÕISA KAMBER • SÕLG',
      riddle: '„Perenaise sõlg helgib kuuvalgel…“',
      desc: 'Perenaise hõbesõlg, mis helgib novembrikuu kuuvalgel.',
      story: '„Ilus asi paneb silma särama ka kõige pimedamal sügisööl.“'
    },
    {
      id: 'stencil',
      name: 'Krati paberšabloon',
      shortName: 'Krati šabloon',
      icon: '📐',
      stamp: 'KRATI TÖÖTUBA • PLAAN',
      riddle: '„Kuidas vankrirattast ja luuast kratt saab…“',
      desc: 'Krati meisterdamise salajane paberjoonis töötoast.',
      story: '„Vana luud, vankriratas ja paras ports kavalust, ja töötegija ongi valmis.“'
    },
    {
      id: 'fern',
      name: 'Kuivatatud sõnajalaõis',
      shortName: 'Sõnajalaõis',
      icon: '🌿',
      stamp: 'ÖINE METS • SÕNAJALAÕIS',
      riddle: '„Sügaval kuusikus hoitakse jaaniöö imet…“',
      desc: 'Lehtede vahele pressitud kuldne sõnajalaõis öisest metsast.',
      story: '„Kes sõnajalaõie leiab, mõistab lindude keelt ja näeb läbi uduloori.“'
    }
  ]);

  const FOLKLORE_NOTES = Object.freeze({
    crossroads: [
      'Ristteel sahiseb sügistuul, aga otsitav ese on peidus kaugemal.',
      'Vares kraaksatab teeviida otsas ja pöörab pea kõrvale.'
    ],
    granary: [
      'Vana viljatünn kriiksatab vaikselt. Siin magab vaid hiirepere.',
      'Mõisa aida palgid lõhnavad vilja järele, aga kirst on tühi.'
    ],
    rehetare: [
      'Ahjukolle hõõgub soojemalt, kuid salavõtit tuha seest ei paista.',
      'Rehetare suits lõhnab leiva järele. Uuri rahulikult nurki.'
    ],
    forest: [
      'Öökull vaatab sind kahtlustavalt, aga hõberaha tal küll pole.',
      'Kuuseoksad liiguvad kergelt. Metsas liigub keegi kikivarvul.'
    ],
    kratt: [
      'Vana vankriratas kääksatab. Kratt ootab veel hinge sisse.',
      'Luuavarred seisavad nurgas vagusi.'
    ],
    manor: [
      'Mõisahäärberi raudvärav kõliseb tuules vaikselt.',
      'Kõrgest kaaraknast kumab vaid kahvatu kuuvalgus.'
    ]
  });

  const SILHOUETTE_SVGS = Object.freeze({
    coin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 3a7 7 0 1 1-7 7 7 7 0 0 1 7-7zm-1.1 2.6a4.4 4.4 0 1 0 3.7 6.8 3.6 3.6 0 1 1-3.7-6.8z"/></svg>',
    key: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 14a4.5 4.5 0 1 1 4.24-6H21v3h-2v2h-2v-2h-2v2h-2v-2h-1.26A4.5 4.5 0 0 1 7.5 14zm0-6.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"/></svg>',
    contract: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h11l3 3v15H5V3zm2 4v2h8V7H7zm0 4v2h10v-2H7zm0 4v2h6v-2H7zm9.5 1.2c-.8 0-1.5.7-1.5 1.5s.7 1.5 1.5 1.5 1.5-.7 1.5-1.5-.7-1.5-1.5-1.5z"/></svg>',
    brooch: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 4a6 6 0 1 1-6 6 6 6 0 0 1 6-6zm0 3.2a2.8 2.8 0 1 0 2.8 2.8A2.8 2.8 0 0 0 12 9.2z"/></svg>',
    stencil: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v16H4V4zm2 2v12h12V6H6zm6 2 4 4-4 4-4-4 4-4z"/></svg>',
    fern: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1.4 3.1 4.2 5.2 7 6-2.5 1.2-4.6 3-5.8 5.2 2 .4 3.8 1.5 5 3-2.6.5-5 1.6-6.2 3.8-1.2-2.2-3.6-3.3-6.2-3.8 1.2-1.5 3-2.6 5-3C9.6 11 7.5 9.2 5 8c2.8-.8 5.6-2.9 7-6z"/></svg>'
  });

  // 24 lehekülge (12 lehepaari): vahelduvad lugemis-/vihjelehed, peitepildilehed ja Herbaarium (Lk 23–24)
  const PAGE_CONTENT = Object.freeze([
    { type: 'story', chapter: 'EESSÕNA', title: 'Novembriöö', quote: '„November on pime ja mudane aeg, mil tark mees hoiab silmad lahti ja laterna ligi.“', lines: ['Sirvi rahulikult 24 lehekülge,', 'uuri gravüüre lähemalt ja leia', '6 kadunud eset lehtede vahelt.'], motif: 'map' },
    { type: 'scene', chapter: '1. NOVEMBER', title: 'Kuuvalge risttee', lines: ['Udune risttee, kus Vanapaganaga', 'hõbedat ja lepinguid kaalutakse.'], scene: 'crossroads' },

    { type: 'story', chapter: 'I PEATÜKK • MÕISA AIT', title: 'Aida saladused', quote: '„Paruni aidas jagub kraami kõigile, kui vaid õige võti taskus on.“', lines: ['Mõisa viljaait seisab künka serval.', 'Raskete palkide ja viljakottide', 'vahel võib peituda nii mõndagi.'], motif: 'key' },
    { type: 'scene', chapter: '3. NOVEMBER', title: 'Mõisa ait', lines: ['Tammepalgid, raudhinged ja kirstud', 'novembrikuu kuuvalges vaikuses.'], scene: 'granary' },

    { type: 'story', chapter: 'MÕISA KAMBER', title: 'Hõbe ja küünlavalgus', quote: '„Hõbesõlg ei tuhmu ka kõige paksemas sügisudus.“', lines: ['Mõisahäärberi akende taga', 'varjuvad vanad aarded ja', 'hoolikalt peidetud kirjarullid.'], motif: 'crest' },
    { type: 'scene', chapter: '6. NOVEMBER', title: 'Mõisahäärber', lines: ['Kõrged kaaraknad ja raudvärav', 'sügisvihmas pargi serval.'], scene: 'manor' },

    { type: 'story', chapter: 'II PEATÜKK • REHETARE', title: 'Vana rehepapp', quote: '„Kiirustades ei leia keegi õiget rada. Istu kolde ette ja mõtle.“', lines: ['Suitsuses rehetares praksub koldetuli.', 'Vaata hoolega palkseinu, aknalaudu', 'ja roigas-aia varje.'], motif: 'hearth' },
    { type: 'scene', chapter: '9. NOVEMBER', title: 'Rehetare õhtu', lines: ['Pikk rookatus, tõusev suitsujuga', 'ja kolde soe kuma öös.'], scene: 'rehetare' },

    { type: 'story', chapter: 'KRATI TÖÖTUBA', title: 'Meistri märkmed', quote: '„Vankriratas, kaks luuda ja kuldne mõte: nii sünnib abimees.“', lines: ['Õhtuti nikerdab külarahvas kuuris', 'kratte, kes aitaksid talve üle elada.', 'Otsi paberjooniseid ja märke.'], motif: 'wheel' },
    { type: 'scene', chapter: '12. NOVEMBER', title: 'Kratitegu', lines: ['Vankriratas, luuavarred ja pada', 'ärkavad sädemetest ellu.'], scene: 'kratt' },

    { type: 'story', chapter: 'III PEATÜKK • RISTTEE', title: 'Nelja tee kaart', quote: '„Ristteel ei tasu kunagi kõike kohe ära lubada.“', lines: ['Keskööl kohtuvad neli metsateed.', 'Pärgamendilehed ja vanad mündid', 'jäävad tihti kivi või posti varju.'], motif: 'map' },
    { type: 'scene', chapter: '15. NOVEMBER', title: 'Nelja tee rist', lines: ['Kaks viita, kivid ja udu,', 'kesköise kaubategemise paik.'], scene: 'crossroads' },

    { type: 'story', chapter: 'AIDA SALAUKS', title: 'Keldri jahedus', quote: '„Vana tünni taga on alati rohkem ruumi kui pealt paistab.“', lines: ['Tühjade viljakottide ja kirstude', 'kõrval võib helkida metall või', 'kokku volditud paberileht.'], motif: 'key' },
    { type: 'scene', chapter: '18. NOVEMBER', title: 'Aida salakamber', lines: ['Paksude müüride ja tünnide vahel', 'valitseb sügav novembriöö rahu.'], scene: 'granary' },

    { type: 'story', chapter: 'KOLDE ÄÄRES', title: 'Õhtujutud', quote: '„Kes tasa sõuab, see kaugele jõuab, ka peitepildiraamatus.“', lines: ['Kasuta julgelt luupi või tee', 'topeltklõps lehel, et uurida', 'gravüüri peeneid jooni lähemalt.'], motif: 'hearth' },
    { type: 'scene', chapter: '20. NOVEMBER', title: 'Rehetare tagahoov', lines: ['Roigas-aed, puuriidad ja suitsune', 'korsten hilissügise taevas.'], scene: 'rehetare' },

    { type: 'story', chapter: 'IV PEATÜKK • ÖINE METS', title: 'Kuusiku sosinad', quote: '„Öökull näeb kõike, aga ei räägi kellelegi.“', lines: ['Tiheda kuusiku samblavaibal ja', 'kiviaia pragudes hoitakse haruldasi', 'sõnajalaõisi ja hõbedat.'], motif: 'owl' },
    { type: 'scene', chapter: '23. NOVEMBER', title: 'Öine kuusik', lines: ['Kõrged kuused, kiviaed ja öökulli', 'tähelepanelik pilk pimeduses.'], scene: 'forest' },

    { type: 'story', chapter: 'PARGI SERV', title: 'Häärberi värav', quote: '„Vihm peseb jäljed, aga raamat jätab kõik meelde.“', lines: ['Viimased lehed enne talve saabumist.', 'Kontrolli veel kord mõisa väravaid', 'ja kuusiku sügavaid varje.'], motif: 'crest' },
    { type: 'scene', chapter: '26. NOVEMBER', title: 'Mõisa värav', lines: ['Sepisvärav, sambad ja raagus puud', 'kuuvalguse külmas säras.'], scene: 'manor' },

    { type: 'story', chapter: 'VIIMANE ÖÖ', title: 'Kuu ja vaikus', quote: '„Kui kõik 6 eset on leitud, ootab sind Leidude kogu.“', lines: ['Kõik leitud lamedad esemed', 'kinnituvad raamatu lõpus olevale', 'Herbaariumi lehepaarile (Lk 23–24).'], motif: 'owl' },
    { type: 'scene', chapter: '29. NOVEMBER', title: 'Sügav kuusik', lines: ['Viimane pilk öisesse metsa enne', 'talve ja uue loo algust.'], scene: 'forest' },

    { type: 'herbarium', chapter: 'LEIDUDE KOGU • I', title: 'Leidude herbaarium', slots: [0, 1, 2] },
    { type: 'herbarium', chapter: 'LEIDUDE KOGU • II', title: 'Leidude herbaarium', slots: [3, 4, 5] }
  ]);

  // Peitepildilehed (paaritud lehed 1..21), kuhu 6 eset juhuslikult peidetakse
  const SCENE_PAGE_INDICES = Object.freeze([1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21]);

  function formatClock(sec) {
    const s = Math.max(0, Math.floor(sec));
    const mm = Math.floor(s / 60);
    const ss = s % 60;
    return (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
  }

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

  // Raamatu nimi ja autor on seadistatavad, et demo ei sõltuks ühest teosest.
  const DEFAULT_BOOK = Object.freeze({
    title: 'Novembriöö', coverTitle: 'NOVEMBRIÖÖ', coverSub: 'lood rehe alt', coverAuthor: 'RAHVAPÄRIMUS',
    stamp: '★ 24 LK ★', genre: 'Näidisraamat', codePrefix: 'NOVEMBER',
    ctaText: 'Siia tuleb sinu link', ctaUrl: '#'
  });

  function drawEngravingScene(ctx, sceneType, bx, by, bw, bh) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(bx, by, bw, bh);
    ctx.clip();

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
    ctx.beginPath(); ctx.arc(bx + bw * 0.78, by + bh * 0.2, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(58, 38, 24, 0.32)';
    ctx.beginPath(); ctx.arc(bx + bw * 0.78 + 10, by + bh * 0.2 - 4, 23, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Horisont ja maapinna viirutus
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

      const px = bx + bw * 0.48;
      ctx.fillStyle = inkMid;
      ctx.fillRect(px - 5, horizonY - 110, 10, 126);
      ctx.strokeRect(px - 5, horizonY - 110, 10, 126);
      ctx.fillStyle = '#e5d6ba';
      ctx.beginPath();
      ctx.moveTo(px - 62, horizonY - 94); ctx.lineTo(px + 8, horizonY - 94); ctx.lineTo(px + 8, horizonY - 76);
      ctx.lineTo(px - 62, horizonY - 76); ctx.lineTo(px - 74, horizonY - 85); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px - 4, horizonY - 68); ctx.lineTo(px + 66, horizonY - 68); ctx.lineTo(px + 78, horizonY - 59);
      ctx.lineTo(px + 66, horizonY - 50); ctx.lineTo(px - 4, horizonY - 50); ctx.closePath(); ctx.fill(); ctx.stroke();

      ctx.fillStyle = 'rgba(62, 40, 25, 0.45)';
      ctx.beginPath(); ctx.ellipse(bx + 92, horizonY + 82, 28, 14, -0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(bx + bw - 95, horizonY + 95, 34, 16, 0.12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (sceneType === 'granary') {
      const gx = bx + 54, gy = horizonY - 135, gw = bw - 108, gh = 148;
      ctx.fillStyle = 'rgba(72, 48, 30, 0.25)';
      ctx.fillRect(gx, gy, gw, gh);
      ctx.strokeRect(gx, gy, gw, gh);
      for (let py = gy + 18; py < gy + gh; py += 18) {
        ctx.strokeStyle = inkSoft;
        ctx.beginPath(); ctx.moveTo(gx, py); ctx.lineTo(gx + gw, py); ctx.stroke();
      }
      ctx.strokeStyle = ink;
      ctx.fillStyle = 'rgba(45, 28, 18, 0.5)';
      ctx.beginPath();
      ctx.moveTo(gx - 22, gy + 4); ctx.lineTo(bx + bw * 0.5, gy - 68); ctx.lineTo(gx + gw + 22, gy + 4);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(42, 24, 14, 0.6)';
      ctx.beginPath();
      ctx.arc(bx + bw * 0.5, gy + gh - 56, 40, Math.PI, 0);
      ctx.lineTo(bx + bw * 0.5 + 40, gy + gh); ctx.lineTo(bx + bw * 0.5 - 40, gy + gh);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(130, 96, 62, 0.45)';
      ctx.beginPath(); ctx.ellipse(bx + 108, horizonY + 52, 32, 24, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(bx + 148, horizonY + 62, 26, 20, 0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillRect(bx + bw - 152, horizonY + 34, 72, 42);
      ctx.strokeRect(bx + bw - 152, horizonY + 34, 72, 42);
    } else if (sceneType === 'rehetare') {
      const rx = bx + 42, ry = horizonY - 96, rw = bw - 84;
      ctx.fillStyle = 'rgba(65, 42, 26, 0.3)';
      ctx.fillRect(rx + 14, ry + 30, rw - 28, 76);
      ctx.strokeRect(rx + 14, ry + 30, rw - 28, 76);
      ctx.fillStyle = 'rgba(54, 34, 20, 0.52)';
      ctx.beginPath();
      ctx.moveTo(rx - 14, ry + 36); ctx.lineTo(rx + 46, ry - 48); ctx.lineTo(rx + rw - 46, ry - 48); ctx.lineTo(rx + rw + 14, ry + 36);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = inkSoft;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(bx + bw * 0.54, ry - 48);
      ctx.bezierCurveTo(bx + bw * 0.48, ry - 86, bx + bw * 0.62, ry - 102, bx + bw * 0.55, by + 12);
      ctx.stroke();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.fillStyle = 'rgba(217, 119, 6, 0.45)';
      ctx.fillRect(bx + bw * 0.5 - 20, ry + 54, 40, 28);
      ctx.strokeRect(bx + bw * 0.5 - 20, ry + 54, 40, 28);
      for (let fx = bx + 28; fx < bx + bw - 20; fx += 34) {
        ctx.beginPath(); ctx.moveTo(fx, horizonY + 38); ctx.lineTo(fx + 6, horizonY + 96); ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(bx + 18, horizonY + 58); ctx.lineTo(bx + bw - 18, horizonY + 52);
      ctx.moveTo(bx + 18, horizonY + 80); ctx.lineTo(bx + bw - 18, horizonY + 76);
      ctx.stroke();
    } else if (sceneType === 'kratt') {
      drawSpruce(bx + 48, horizonY + 4, 0.95);
      drawSpruce(bx + bw - 54, horizonY + 6, 1.0);
      const kx = bx + bw * 0.5, ky = horizonY - 26;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(kx, ky, 44, 0, Math.PI * 2); ctx.stroke();
      for (let a = 0; a < 8; a += 1) {
        const ang = (a * Math.PI) / 4;
        ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(kx + Math.cos(ang) * 44, ky + Math.sin(ang) * 44); ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(kx - 96, ky - 36); ctx.lineTo(kx + 96, ky + 32);
      ctx.moveTo(kx - 84, ky + 38); ctx.lineTo(kx + 84, ky - 40);
      ctx.stroke();
      ctx.fillStyle = '#d97706';
      ctx.beginPath(); ctx.arc(kx - 12, ky - 10, 5, 0, Math.PI * 2); ctx.arc(kx + 12, ky - 10, 5, 0, Math.PI * 2); ctx.fill();
    } else if (sceneType === 'manor') {
      const mx = bx + 48, my = horizonY - 126, mw = bw - 96;
      ctx.fillStyle = 'rgba(72, 48, 30, 0.22)';
      ctx.fillRect(mx, my, mw, 132);
      ctx.strokeRect(mx, my, mw, 132);
      ctx.fillStyle = 'rgba(54, 34, 20, 0.44)';
      ctx.beginPath();
      ctx.moveTo(mx - 12, my); ctx.lineTo(bx + bw * 0.5, my - 56); ctx.lineTo(mx + mw + 12, my);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      for (let wi = 0; wi < 4; wi += 1) {
        const wx = mx + 34 + wi * 74;
        ctx.fillStyle = 'rgba(42, 24, 14, 0.45)';
        ctx.fillRect(wx, my + 34, 34, 52);
        ctx.strokeRect(wx, my + 34, 34, 52);
      }
      for (let gx = bx + 36; gx < bx + bw - 30; gx += 22) {
        ctx.beginPath(); ctx.moveTo(gx, horizonY + 26); ctx.lineTo(gx, horizonY + 102); ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(bx + 30, horizonY + 46); ctx.lineTo(bx + bw - 30, horizonY + 46);
      ctx.moveTo(bx + 30, horizonY + 86); ctx.lineTo(bx + bw - 30, horizonY + 86);
      ctx.stroke();
    } else {
      drawSpruce(bx + 46, horizonY + 16, 1.18);
      drawSpruce(bx + 118, horizonY - 8, 0.92);
      drawSpruce(bx + 196, horizonY + 4, 1.05);
      drawSpruce(bx + 278, horizonY - 6, 0.88);
      drawSpruce(bx + bw - 56, horizonY + 14, 1.15);
      for (let sx = bx + 24; sx < bx + bw - 24; sx += 42) {
        ctx.fillStyle = 'rgba(65, 42, 26, 0.36)';
        ctx.beginPath();
        ctx.ellipse(sx + 16, horizonY + 64 + ((sx % 84 === 0) ? 5 : -3), 24, 15, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      }
    }

    // Gravüüri paberifaktuur ja lisadetailid (oksad, puidust tünn)
    ctx.fillStyle = 'rgba(62, 38, 22, 0.08)';
    for (let d = 0; d < 46; d += 1) {
      const dx = bx + ((d * 73 + 19) % Math.max(1, Math.floor(bw - 16))) + 8;
      const dy = by + ((d * 47 + 31) % Math.max(1, Math.floor(bh - 16))) + 8;
      ctx.fillRect(dx, dy, 2, 2);
    }
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(bx + 18, by + 44);
    ctx.quadraticCurveTo(bx + 54, by + 56, bx + 92, by + 36);
    ctx.moveTo(bx + 52, by + 50);
    ctx.lineTo(bx + 70, by + 64);
    ctx.stroke();
    ctx.fillStyle = 'rgba(72, 46, 26, 0.34)';
    ctx.beginPath(); ctx.ellipse(bx + 36, by + bh - 34, 18, 22, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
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
        ctx.beginPath(); ctx.ellipse(0, 0, r * 0.82, r * 0.34, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();
      return;
    }

    ctx.shadowColor = 'rgba(28, 16, 8, 0.35)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;

    if (symId === 'coin') {
      const cGrad = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.1, 0, 0, r * 0.68);
      cGrad.addColorStop(0, '#ebe7dc'); cGrad.addColorStop(0.55, '#b6b0a2'); cGrad.addColorStop(1, '#6f695d');
      ctx.fillStyle = cGrad; ctx.strokeStyle = '#36261a'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(54, 38, 26, 0.65)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.46, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#4a3525';
      ctx.beginPath(); ctx.arc(-2, 0, r * 0.2, 0.5, Math.PI * 1.65); ctx.fill();
    } else if (symId === 'contract') {
      ctx.rotate(-0.14);
      ctx.fillStyle = '#e7d5b2'; ctx.strokeStyle = '#3a2415'; ctx.lineWidth = 2;
      ctx.fillRect(-r * 0.48, -r * 0.62, r * 0.96, r * 1.24);
      ctx.strokeRect(-r * 0.48, -r * 0.62, r * 0.96, r * 1.24);
      ctx.strokeStyle = 'rgba(58, 36, 21, 0.65)'; ctx.lineWidth = 1.5;
      for (let li = -2; li <= 1; li += 1) {
        ctx.beginPath(); ctx.moveTo(-r * 0.32, li * r * 0.2); ctx.lineTo(r * 0.32, li * r * 0.2); ctx.stroke();
      }
      ctx.fillStyle = '#8c1d18';
      ctx.beginPath(); ctx.arc(r * 0.2, r * 0.36, r * 0.14, 0, Math.PI * 2); ctx.fill();
    } else if (symId === 'brooch') {
      const bGrad = ctx.createRadialGradient(-r * 0.15, -r * 0.15, r * 0.1, 0, 0, r * 0.68);
      bGrad.addColorStop(0, '#f2eee4'); bGrad.addColorStop(0.55, '#b8b2a4'); bGrad.addColorStop(1, '#686155');
      ctx.fillStyle = bGrad; ctx.strokeStyle = '#36261a'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.64, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#dfd2b8';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#3d2b1d'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-r * 0.58, 0); ctx.lineTo(r * 0.62, 0); ctx.stroke();
    } else if (symId === 'stencil') {
      ctx.rotate(0.12);
      ctx.fillStyle = '#dfd0b0'; ctx.strokeStyle = '#3a2415'; ctx.lineWidth = 2;
      ctx.fillRect(-r * 0.54, -r * 0.64, r * 1.08, r * 1.28);
      ctx.strokeRect(-r * 0.54, -r * 0.64, r * 1.08, r * 1.28);
      ctx.strokeStyle = '#4a2e1a'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(0, -r * 0.08, r * 0.28, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.36, -r * 0.08); ctx.lineTo(r * 0.36, -r * 0.08);
      ctx.moveTo(0, -r * 0.42); ctx.lineTo(0, r * 0.36);
      ctx.stroke();
    } else if (symId === 'fern') {
      // Kuivatatud sõnajalaõis (kuldne-oliivne pressitud taimemotiiv)
      ctx.rotate(-0.18);
      ctx.fillStyle = '#b9933c'; ctx.strokeStyle = '#3b2b14'; ctx.lineWidth = 1.8;
      for (let p = 0; p < 6; p += 1) {
        const ang = (p * Math.PI) / 3;
        ctx.save();
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.34, r * 0.16, r * 0.34, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else {
      ctx.rotate(-0.26);
      const kGrad = ctx.createLinearGradient(-r * 0.7, -r * 0.3, r * 0.7, r * 0.3);
      kGrad.addColorStop(0, '#c7a463'); kGrad.addColorStop(0.5, '#8c6937'); kGrad.addColorStop(1, '#543c1e');
      ctx.fillStyle = kGrad; ctx.strokeStyle = '#2b1b10'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(-r * 0.38, 0, r * 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e8dcc4';
      ctx.beginPath(); ctx.arc(-r * 0.38, 0, r * 0.11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = kGrad;
      ctx.fillRect(-r * 0.08, -r * 0.09, r * 0.78, r * 0.18);
      ctx.strokeRect(-r * 0.08, -r * 0.09, r * 0.78, r * 0.18);
      ctx.fillRect(r * 0.36, r * 0.09, r * 0.12, r * 0.24);
      ctx.fillRect(r * 0.54, r * 0.09, r * 0.12, r * 0.18);
    }
    ctx.restore();
  }

  function renderPageCanvas(canvas, pageIdx, allSymbols, customBgImg) {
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

    if (info.type === 'herbarium') {
      // Viimane lehepaar (Lk 23–24): "Leidude kogu" (Herbaarium), 3 pesa kummalgi lehel
      ctx.fillStyle = '#5c3b24';
      ctx.font = 'italic 15px Georgia, serif';
      ctx.fillText('Klõpsa leitud esemel, et seda lähemalt 3D-s uurida', w * 0.5, 128, w - 80);

      const slots = info.slots || [];
      for (let i = 0; i < slots.length; i += 1) {
        const sym = allSymbols[slots[i]];
        if (!sym) continue;
        const cy = 224 + i * 150;
        const boxX = 56;
        const boxY = cy - 58;
        const boxW = w - 112;
        const boxH = 116;

        ctx.save();
        ctx.fillStyle = sym.found ? 'rgba(245, 158, 11, 0.12)' : 'rgba(62, 40, 25, 0.06)';
        ctx.strokeStyle = sym.found ? '#b45309' : 'rgba(120, 74, 38, 0.32)';
        ctx.lineWidth = sym.found ? 2.2 : 1.5;
        if (!sym.found) ctx.setLineDash([6, 5]);
        ctx.fillRect(boxX, boxY, boxW, boxH);
        ctx.strokeRect(boxX, boxY, boxW, boxH);
        ctx.setLineDash([]);

        if (sym.found) {
          drawHiddenArtifactInEngraving(ctx, sym.id, boxX + 68, cy, 40, false);
          ctx.fillStyle = '#2a160c';
          ctx.font = 'bold 19px Georgia, serif';
          ctx.textAlign = 'left';
          ctx.fillText(sym.name, boxX + 124, cy - 12, boxW - 140);
          ctx.fillStyle = '#5c3b24';
          ctx.font = 'italic 14px Georgia, serif';
          ctx.fillText(sym.stamp, boxX + 124, cy + 14, boxW - 140);
          ctx.fillStyle = '#92400e';
          ctx.font = 'bold 13px Georgia, serif';
          ctx.fillText('✨ Klõpsa 3D-esitluseks', boxX + 124, cy + 38, boxW - 140);
        } else {
          ctx.fillStyle = 'rgba(92, 59, 36, 0.55)';
          ctx.font = 'bold 17px Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillText('?  ' + sym.name, w * 0.5, cy - 4);
          ctx.font = 'italic 14px Georgia, serif';
          ctx.fillText('Ootab veel avastamist raamatu lehtedelt…', w * 0.5, cy + 22, boxW - 36);
        }
        ctx.restore();
      }
      // 1-realine vihje järgmise leidmata eseme peatüki kohta
      const nextUnfound = allSymbols.find(function (s) { return !s.found; });
      ctx.fillStyle = '#7c3f14';
      ctx.font = 'italic bold 14px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        nextUnfound
          ? ('Vihje: järgmine leid ootab peatükis ' + getChapterForPage(nextUnfound.pageIdx) + '…')
          : 'Kõik 6 eset on auga välja teenitud!',
        w * 0.5,
        h - 64,
        w - 84
      );
    } else if (info.type === 'story') {
      // Atmosfäärne lugemis- ja vihjeleht (kaardimotiiv + muhe tsitaat)
      ctx.strokeStyle = '#c89232';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(w * 0.28, 122); ctx.lineTo(w * 0.72, 122); ctx.stroke();

      // Keskne graveeritud vinjett
      const cx = w * 0.5, cy = 248;
      ctx.save();
      ctx.strokeStyle = 'rgba(84, 57, 38, 0.5)';
      ctx.fillStyle = 'rgba(138, 92, 48, 0.1)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, 78, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, 66, 0, Math.PI * 2); ctx.stroke();
      // Dekoratiivne kompassiroos / kaardimärk
      for (let a = 0; a < 8; a += 1) {
        const ang = (a * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(ang) * (a % 2 === 0 ? 54 : 34), cy + Math.sin(ang) * (a % 2 === 0 ? 54 : 34));
        ctx.stroke();
      }
      ctx.restore();

      // Tsitaat
      if (info.quote) {
        ctx.fillStyle = '#5c2d14';
        ctx.font = 'italic bold 19px Georgia, serif';
        ctx.textAlign = 'center';
        const qWords = info.quote.split(' ');
        let qLine = '';
        let qY = 374;
        for (let wi = 0; wi < qWords.length; wi += 1) {
          const test = qLine ? (qLine + ' ' + qWords[wi]) : qWords[wi];
          if (ctx.measureText(test).width > w - 104) {
            ctx.fillText(qLine, w * 0.5, qY);
            qLine = qWords[wi];
            qY += 28;
          } else {
            qLine = test;
          }
        }
        if (qLine) ctx.fillText(qLine, w * 0.5, qY);
      }

      // Lühikesed read allpool
      ctx.fillStyle = '#3b2416';
      ctx.font = '18px Georgia, serif';
      ctx.textAlign = 'center';
      const lines = info.lines || [];
      for (let i = 0; i < lines.length; i += 1) {
        ctx.fillText(lines[i], w * 0.5, 488 + i * 30, w - 96);
      }
    } else {
      // Peitepildileht (gravüür + võimalik peidetud ese)
      if (customBgImg && customBgImg.complete && customBgImg.naturalWidth > 0) {
        ctx.save();
        ctx.beginPath(); ctx.rect(44, 120, w - 88, 400); ctx.clip();
        ctx.drawImage(customBgImg, 44, 120, w - 88, 400);
        ctx.strokeStyle = 'rgba(62, 38, 22, 0.55)'; ctx.lineWidth = 2;
        ctx.strokeRect(44, 120, w - 88, 400);
        ctx.restore();
      } else {
        drawEngravingScene(ctx, info.scene || 'crossroads', 44, 120, w - 88, 400);
      }

      // Joonista peidetud ese sellele lehele, kui määratud
      for (let s = 0; s < allSymbols.length; s += 1) {
        if (allSymbols[s].pageIdx === pageIdx) {
          const sx = allSymbols[s].u * w;
          const sy = (1 - allSymbols[s].v) * h;
          drawHiddenArtifactInEngraving(ctx, allSymbols[s].id, sx, sy, 38, allSymbols[s].found);
        }
      }

      ctx.fillStyle = '#3b2416';
      ctx.font = 'italic 19px Georgia, serif';
      ctx.textAlign = 'center';
      const lines = info.lines || [];
      for (let i = 0; i < lines.length; i += 1) {
        ctx.fillText(lines[i], w * 0.5, 554 + i * 28, w - 88);
      }
    }

    // Leheküljenumber all
    ctx.fillStyle = '#7c5333';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('· ' + (pageIdx + 1) + ' ·', w * 0.5, h - 38);

    // Pehme tume köitevari lehe sisemises servas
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

  function assignAllSixSymbols() {
    const pages = SCENE_PAGE_INDICES.slice();
    for (let i = pages.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = pages[i]; pages[i] = pages[j]; pages[j] = t;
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
    return SYMBOLS.map(function (s, idx) {
      const z = zones[idx % zones.length];
      return {
        id: s.id,
        name: s.name,
        shortName: s.shortName,
        icon: s.icon,
        stamp: s.stamp,
        riddle: s.riddle,
        desc: s.desc,
        story: s.story,
        pageIdx: pages[idx],
        u: Math.max(0.20, Math.min(0.80, z.u + (Math.random() - 0.5) * 0.06)),
        v: Math.max(0.30, Math.min(0.74, z.v + (Math.random() - 0.5) * 0.06)),
        found: false,
        visualFound: false
      };
    });
  }

  function mount(target, options) {
    const container = Core.resolveContainer(target);
    if (!container) return null;
    const opts = options || {};
    const book = Object.assign({}, DEFAULT_BOOK, opts.book || {});

    let destroyed = false;
    let phase = 'START'; // START -> OPENING -> PLAYING -> ITEM_SHOWCASE -> FINALE -> WIN | TIMEOUT -> DATA_CAPTURE
    let playMode = 'calm'; // 'calm' (vaikimisi rahulik avastamine) | 'timed' (ajapeale jaht)
    // Mänguloogika (leidmine, punktid, aeg, vihje, tulemus) on failis book-engine.js. Kui see puudub, kasutatakse vana loogikat selles failis.
    const Engine = AdModules.BookEngine || null;
    let eng = null;
    let resetCount = 0;
    let symbols = assignSymbols();
    resetCount = 0; // mount lõpus kutsutav reset() võtab esimese paigutuse samast seemnest
    let foundCount = 0;
    let score = 0;
    let displayedScore = 0;
    let scoreRoll = { from: 0, to: 0, elapsed: 0.32, dur: 0.32 };
    let elapsedCalmSec = 0;
    let timeLeft = TIMED_SECONDS;
    let maxTimeForBar = TIMED_SECONDS;
    let currentSpread = 0; // 0..11
    let useWebGL = false;
    let toastTimer = null;
    let hintGlowTimer = null;
    let popTimers = [];

    // Virtualiseeritud Three.js ressursid (ainult 4 CanvasTexture-it kõigi 24 lk peale!)
    let renderer = null;
    let scene = null;
    let camera = null;
    let raycaster = null;
    let bookGroup = null;
    let leftBlock = null;
    let rightBlock = null;
    let leftCoverGroup = null;
    let leftStaticMesh = null;
    let rightStaticMesh = null;
    let pageTexPool = []; // 8 taaskasutatavat LRU CanvasTexture-it kõigi 24 lk peale (0 GC mikroläg)
    let pageTexClock = 0;
    let turnLeaf = null; // 1 pöörduv 3D-leht koos maandumise follow-through-ga
    let turnShadowMesh = null;
    let turnShadowMat = null;
    let frontCoverPivot = null;
    let frontCoverMesh = null;
    let coverOpening = false;
    let coverClosing = false;
    let coverOpenStart = 0;
    let coverOpenElapsed = 0;
    let coverOpenDur = 1.1;
    let coverOpenProgress = 0;
    let coverHoverAngle = 0;
    let coverHoverTarget = 0;
    let coverDrag = null;
    let lanternLight = null;
    let lanternTarget = { x: 0, y: 0.9, z: 0.15 };
    let warmthTarget = 0;
    let warmthCurrent = 0;
    let glintMesh = null;
    let glintMat = null;
    let glintOpacity = 0;
    let glintClock = 0;
    let createdGeos = [];
    let createdMats = [];
    let createdTexs = [];
    let webglContextLostHandler = null;

    // Kaamera ja Focus Zoom (~0.7 s ease-in-out)
    let baseCamPos = { x: 0, y: 6.2, z: 2.0 };
    let zoomState = { target: 'none', progress: 0, fromPos: null, toPos: null, fromLook: null, toLook: null, elapsed: 0.7, dur: 0.7 };
    let camCurrentPos = { x: 0, y: 6.2, z: 2.0 };
    let camCurrentLook = { x: 0, y: 0, z: 0.04 };
    let pointerParallax = { x: 0, y: 0 };
    let smoothParallax = { x: 0, y: 0 };

    // Interaktsioon & hero esitlus
    let dragTurn = null;
    let turnQueue = []; // Max 3 järjestikust pööramiskäsku
    let lastWheelTs = 0;
    let activeHeroAnim = null;
    let loupeActive = false;
    let loadedPageImages = {};
    let fallbackCanvases = { left: null, right: null };
    let onboardingDone = false;
    let onboardingElapsed = 0;
    let lastClickInfo = { time: 0, side: '' };
    let rafId = null;
    let lastTs = 0;
    let resizeObs = null;
    let panelExitObs = null;

    // Web Audio API (paberikahin, kuldne helin, võiduakord + üliõrn koldetule pragin)
    let isMuted = false;
    let audioCtx = null;
    let ambientNode = null;
    let ambientGain = null;

    function soundIcon(off) {
      return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/>' +
        (off ? '<path d="M16 9.500l5 5M21 9.500l-5 5"/>' : '<path d="M15.500 9a4.200 4.200 0 0 1 0 6M18.200 6.500a7.800 7.800 0 0 1 0 11"/>') + '</svg>';
    }

    const bookmarksHtml = CHAPTER_BOOKMARKS.map(function (bm) {
      return '<button type="button" class="pm-b3d-bm" data-b3d-bm="' + bm.spread + '">' + Core.escapeHtml(bm.label) + '</button>';
    }).join('');

    container.innerHTML =
      '<div class="pm-b3d-root" data-b3d-root>' +
        '<div class="pm-b3d-top">' +
          '<div class="pm-b3d-brand">' +
            '<span class="pm-b3d-icon" aria-hidden="true">📖</span>' +
            '<div class="pm-b3d-brand__txt">' +
              '<span class="pm-b3d-brand__title">' + Core.escapeHtml(book.title) + '</span>' +
              '<span class="pm-b3d-brand__sub" data-b3d-riddle>24-leheküljeline 3D peitepildiraamat</span>' +
            '</div>' +
          '</div>' +
          '<div class="pm-b3d-sym-badges" data-b3d-badges aria-label="Otsitavad esemed"></div>' +
        '</div>' +
        '<div class="pm-b3d-hud">' +
          '<span class="pm-b3d-pill">Skoor: <strong data-b3d-score>0</strong></span>' +
          '<button type="button" class="pm-b3d-tool-btn" data-b3d-zoom aria-pressed="false" title="Suumi lehele sisse (või tee topeltklõps lehel)">Suurenda</button>' +
          '<button type="button" class="pm-b3d-tool-btn" data-b3d-loupe aria-pressed="false" title="Lülita messingluup sisse/välja">Luup</button>' +
          '<button type="button" class="pm-b3d-tool-btn" data-b3d-hint title="Näita vihjet">Vihje</button>' +
          '<button type="button" class="pm-b3d-tool-btn" data-b3d-mute aria-pressed="false" title="Lülita heli ja koldetule pragin sisse/välja"></button>' +
          '<span class="pm-b3d-pill pm-b3d-pill--time" data-b3d-time-pill>🌿 <strong data-b3d-time>00:00</strong></span>' +
        '</div>' +
        '<div class="pm-b3d-timebar" data-b3d-timebar hidden aria-hidden="true"><div class="pm-b3d-timebar__fill" data-b3d-timebar-fill></div></div>' +
        '<div class="pm-b3d-bookmarks" data-b3d-bookmarks>' +
          bookmarksHtml +
          '<button type="button" class="pm-b3d-bm pm-b3d-bm--cta" data-b3d-read-more>📖 Loe päris raamatust edasi</button>' +
        '</div>' +
        '<div class="pm-b3d-stage" data-b3d-stage>' +
          '<div class="pm-b3d-viewport" data-b3d-viewport></div>' +
          '<canvas class="pm-b3d-loupe" data-b3d-loupe-canvas width="144" height="144" hidden></canvas>' +
          '<div class="pm-b3d-onboard is-hidden" data-b3d-onboard>Pööra lehte nurgast. Topeltklõps suurendab.</div>' +
          '<div class="pm-b3d-hero-card" data-b3d-hero-card hidden>' +
            '<span class="pm-b3d-hero-card__title" data-b3d-hc-title></span>' +
            '<span class="pm-b3d-hero-card__desc" data-b3d-hc-desc></span>' +
            '<span class="pm-b3d-hero-card__bonus" data-b3d-hc-bonus></span>' +
          '</div>' +
          '<div class="pm-b3d-toast" data-b3d-toast hidden></div>' +
          '<div class="pm-b3d-start-bar" data-b3d-start>' +
            '<span class="pm-b3d-start-bar__hint">Ava raamat ja leia 6 peidetud eset</span>' +
            '<div class="pm-b3d-mode-toggle" role="group" aria-label="Mängurežiim">' +
              '<button type="button" class="pm-b3d-mode-btn is-active" data-b3d-mode="calm" aria-pressed="true">Avasta rahulikult</button>' +
              '<button type="button" class="pm-b3d-mode-btn" data-b3d-mode="timed" aria-pressed="false">Mängi aja peale</button>' +
            '</div>' +
          '</div>' +
          '<div class="pm-b3d-win" data-b3d-win hidden>' +
            '<div class="pm-b3d-win__card">' +
              '<span class="pm-b3d-win__badge" data-b3d-win-badge>✨ Kõik 6 eset leitud!</span>' +
              '<h3 class="pm-b3d-win__title" data-b3d-win-title>Terav silm!</h3>' +
              '<p class="pm-b3d-win__meta" data-b3d-win-meta></p>' +
              '<div class="pm-b3d-missed" data-b3d-missed hidden></div>' +
              '<div class="pm-b3d-recs" data-b3d-recs></div>' +
              '<div class="pm-b3d-win__actions">' +
                '<button type="button" class="pm-b3d-primary" data-b3d-continue>Jätka</button>' +
                '<button type="button" class="pm-b3d-secondary" data-b3d-restart>Mängi uuesti</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="pm-b3d-nav">' +
          '<button type="button" class="pm-b3d-nav-btn" data-b3d-prev>← Eelmine</button>' +
          '<div class="pm-b3d-slider-wrap">' +
            '<span class="pm-b3d-slider-tip" data-b3d-slider-tip hidden></span>' +
            '<input type="range" class="pm-b3d-slider" data-b3d-slider min="0" max="' + (TOTAL_SPREADS - 1) + '" step="1" value="0" aria-label="Lehekülje valik" />' +
            '<span class="pm-b3d-spread-lbl" data-b3d-spread>Lk 1–2 / 24</span>' +
          '</div>' +
          '<button type="button" class="pm-b3d-nav-btn" data-b3d-next>Järgmine →</button>' +
        '</div>' +
      '</div>';

    const rootEl = container.querySelector('[data-b3d-root]');
    const riddleEl = container.querySelector('[data-b3d-riddle]');
    const stageEl = container.querySelector('[data-b3d-stage]');
    const viewportEl = container.querySelector('[data-b3d-viewport]');
    const badgesEl = container.querySelector('[data-b3d-badges]');
    const scoreEl = container.querySelector('[data-b3d-score]');
    const zoomBtn = container.querySelector('[data-b3d-zoom]');
    const loupeBtn = container.querySelector('[data-b3d-loupe]');
    const loupeCanvas = container.querySelector('[data-b3d-loupe-canvas]');
    const muteBtn = container.querySelector('[data-b3d-mute]');
    const timePillEl = container.querySelector('[data-b3d-time-pill]');
    const timeEl = container.querySelector('[data-b3d-time]');
    const timebarEl = container.querySelector('[data-b3d-timebar]');
    const timebarFillEl = container.querySelector('[data-b3d-timebar-fill]');
    const bookmarksEl = container.querySelector('[data-b3d-bookmarks]');
    const onboardEl = container.querySelector('[data-b3d-onboard]');
    const heroCardEl = container.querySelector('[data-b3d-hero-card]');
    const hcTitleEl = container.querySelector('[data-b3d-hc-title]');
    const hcDescEl = container.querySelector('[data-b3d-hc-desc]');
    const hcBonusEl = container.querySelector('[data-b3d-hc-bonus]');
    const toastEl = container.querySelector('[data-b3d-toast]');
    const startEl = container.querySelector('[data-b3d-start]');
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
    const sliderEl = container.querySelector('[data-b3d-slider]');
    const sliderTipEl = container.querySelector('[data-b3d-slider-tip]');
    const spreadLbl = container.querySelector('[data-b3d-spread]');

    function setViewportCursor(mode) {
      if (!viewportEl) return;
      viewportEl.classList.toggle('is-cur-grab', mode === 'grab');
      viewportEl.classList.toggle('is-cur-grabbing', mode === 'grabbing');
      viewportEl.classList.toggle('is-cur-search', mode === 'search');
      viewportEl.classList.toggle('is-cur-pointer', mode === 'pointer');
    }

    function isPanelExiting() {
      const panel = container.closest('.ad-mod-gm-panel');
      return Boolean(panel && panel.classList.contains('is-exiting'));
    }

    function hideLoupe() {
      if (loupeCanvas) loupeCanvas.hidden = true;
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

    function nextSeed() {
      const n = resetCount;
      resetCount += 1;
      if (typeof opts.seed === 'number' && isFinite(opts.seed)) return Math.floor(opts.seed) + n;
      if (typeof opts.seed === 'string' && opts.seed) return n ? (opts.seed + '#' + n) : opts.seed;
      return Math.floor(Math.random() * 4294967296);
    }

    // Esemete paigutus tuleb mootorist (seemnega), vana loogika kasutab Math.random-it.
    function assignSymbols() {
      if (!Engine) return assignAllSixSymbols();
      const seed = nextSeed();
      if (!eng) eng = Engine.create({ seed: seed, mode: playMode, book: book });
      else Engine.reset(eng, seed);
      return eng.symbols.map(function (es) {
        const meta = SYMBOLS.find(function (m) { return m.id === es.id; }) || {};
        return {
          id: es.id,
          name: meta.name,
          shortName: meta.shortName,
          icon: meta.icon,
          stamp: meta.stamp,
          riddle: meta.riddle,
          desc: meta.desc,
          story: meta.story,
          pageIdx: es.pageIdx,
          u: es.u,
          v: es.v,
          found: false,
          visualFound: false
        };
      });
    }

    function syncFromEngine() {
      if (!eng) return;
      foundCount = eng.foundCount;
      elapsedCalmSec = eng.elapsedCalmSec;
      timeLeft = eng.timeLeft;
      maxTimeForBar = eng.maxTimeForBar;
    }

    function setPhase(nextPhase) {
      phase = nextPhase;
      if (eng && phase === 'PLAYING') Engine.start(eng);
      if (phase !== 'PLAYING') hideLoupe();
    }

    function isTurnActive() {
      return Boolean(turnLeaf && turnLeaf.active);
    }

    // --- Web Audio API (paberikahin, helin, võiduakord + üliõrn koldetule pragin) ---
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

    function stopAmbientHearth() {
      if (ambientNode) {
        try { ambientNode.stop(); ambientNode.disconnect(); } catch (_) {}
        ambientNode = null;
      }
      if (ambientGain) {
        try { ambientGain.disconnect(); } catch (_) {}
        ambientGain = null;
      }
    }

    function startAmbientHearth() {
      if (isMuted || destroyed || ambientNode) return;
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const dur = 3.0;
        const len = Math.floor(ctx.sampleRate * dur);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < len; i += 1) {
          const white = Math.random() * 2 - 1;
          last = (last + 0.03 * white) / 1.03; // soe pruun müra (koldetuli)
          const crackle = Math.random() < 0.0007 ? (Math.random() * 0.45) : 0;
          data[i] = last * 0.35 + crackle;
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 460;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.025, ctx.currentTime);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        src.start();
        ambientNode = src;
        ambientGain = gain;
      } catch (_) {}
    }

    function closeAudio() {
      stopAmbientHearth();
      if (!audioCtx) return;
      try {
        if (typeof audioCtx.close === 'function') audioCtx.close().catch(function () {});
      } catch (_) {}
      audioCtx = null;
    }

    function playPageRustle(speedFactor) {
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const sp = Math.max(0.6, Math.min(1.8, Number(speedFactor) || 1));
        const dur = Math.max(0.10, Math.min(0.22, 0.16 / sp));
        const len = Math.floor(ctx.sampleRate * dur);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i += 1) {
          data[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI) * 0.24;
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1220 + sp * 320;
        filter.Q.value = 1.1;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.068 + sp * 0.012, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        src.start();
      } catch (_) {}
    }

    function playHardcoverThump(isClosing) {
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(isClosing ? 105 : 88, now);
        osc.frequency.exponentialRampToValueAtTime(isClosing ? 48 : 56, now + 0.16);
        gain.gain.setValueAtTime(0.085, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.19);
      } catch (_) {}
    }

    function playSoftWoodTap() {
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(240, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + 0.09);
        gain.gain.setValueAtTime(0.035, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.11);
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
          gain.gain.linearRampToValueAtTime(0.075, now + i * 0.065 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.065 + 0.44);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + i * 0.065);
          osc.stop(now + i * 0.065 + 0.46);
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
          osc.frequency.setValueAtTime(notes[i], now + i * 0.05);
          gain.gain.setValueAtTime(0.001, now + i * 0.05);
          gain.gain.linearRampToValueAtTime(0.06, now + i * 0.05 + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.05 + 0.95);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + i * 0.05);
          osc.stop(now + i * 0.05 + 0.98);
        }
      } catch (_) {}
    }

    function dismissOnboarding() {
      if (onboardingDone) return;
      onboardingDone = true;
      if (onboardEl) onboardEl.classList.add('is-hidden');
    }

    function setScoreTarget(nextScore) {
      const clamped = Math.max(0, Math.round(nextScore));
      scoreRoll.from = displayedScore;
      scoreRoll.to = clamped;
      scoreRoll.elapsed = 0;
      score = clamped;
    }

    function flashSilhouette(symId) {
      if (!badgesEl || !symId) return;
      const el = badgesEl.querySelector('[data-b3d-sil="' + symId + '"]');
      if (!el) return;
      el.classList.remove('is-flash');
      void el.offsetWidth;
      el.classList.add('is-flash');
    }

    function spawnFloatingPopup(text, styleClass, clientX, clientY, durationMs) {
      if (!stageEl) return;
      const sRect = stageEl.getBoundingClientRect();
      const lx = typeof clientX === 'number'
        ? Math.max(64, Math.min(sRect.width - 64, clientX - sRect.left))
        : sRect.width * 0.5;
      const ly = typeof clientY === 'number'
        ? Math.max(28, Math.min(sRect.height - 28, clientY - sRect.top))
        : sRect.height * 0.42;
      const pop = document.createElement('div');
      pop.className = 'pm-b3d-kratt-pop ' + (styleClass || 'is-lore');
      pop.textContent = text;
      pop.style.left = Math.round(lx) + 'px';
      pop.style.top = Math.round(ly) + 'px';
      stageEl.appendChild(pop);
      const tid = setTimeout(function () {
        if (pop.parentNode) pop.parentNode.removeChild(pop);
      }, durationMs || 1450);
      popTimers.push(tid);
    }

    function showToast(msg, isHero, durationMs) {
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
      }, durationMs || 1800);
    }

    function clearTimers() {
      hideLoupe();
      hideHeroCard();
      if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
      if (hintGlowTimer) { clearTimeout(hintGlowTimer); hintGlowTimer = null; }
      for (let i = 0; i < popTimers.length; i += 1) clearTimeout(popTimers[i]);
      popTimers = [];
      if (stageEl) stageEl.querySelectorAll('.pm-b3d-kratt-pop').forEach(function (el) { el.remove(); });
      if (prevBtn) prevBtn.classList.remove('is-hint-glow');
      if (nextBtn) nextBtn.classList.remove('is-hint-glow');
      if (rafId && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTs = 0;
    }

    function getSymbolOnPage(pageIdx) {
      for (let i = 0; i < symbols.length; i += 1) {
        if (symbols[i].pageIdx === pageIdx) return symbols[i];
      }
      return null;
    }

    function buildResultPayload() {
      if (eng) return Engine.getResult(eng);
      const rewardCode = book.codePrefix + (foundCount >= SYMBOLS.length ? '20' : (foundCount >= 3 ? '15' : '10'));
      return {
        module: 'book-3d',
        score: score,
        foundCount: foundCount,
        totalSymbols: SYMBOLS.length,
        elapsedSec: Math.round(playMode === 'calm' ? elapsedCalmSec : (maxTimeForBar - Math.max(0, timeLeft))),
        completed: phase === 'WIN' || phase === 'TIMEOUT' || phase === 'DATA_CAPTURE',
        rewardCode: rewardCode
      };
    }

    function updateTimeVisuals() {
      if (playMode === 'calm') {
        if (timeEl) timeEl.textContent = formatClock(elapsedCalmSec);
        if (timePillEl) {
          timePillEl.firstChild.textContent = '🌿 ';
          timePillEl.classList.remove('is-warn', 'is-danger');
        }
        if (timebarEl) timebarEl.hidden = true;
      } else {
        if (timeEl) timeEl.textContent = formatClock(Math.ceil(timeLeft));
        const isDanger = phase === 'PLAYING' && timeLeft < 10;
        const isWarn = phase === 'PLAYING' && !isDanger && timeLeft < 15;
        if (timePillEl) {
          timePillEl.firstChild.textContent = '⏱ ';
          timePillEl.classList.toggle('is-warn', isWarn);
          timePillEl.classList.toggle('is-danger', isDanger);
        }
        if (timebarEl) timebarEl.hidden = false;
        if (timebarFillEl) {
          const pct = Math.max(0, Math.min(1, timeLeft / Math.max(1, maxTimeForBar)));
          timebarFillEl.style.transform = 'scaleX(' + pct.toFixed(4) + ')';
          timebarFillEl.classList.toggle('is-warn', isWarn);
          timebarFillEl.classList.toggle('is-danger', isDanger);
        }
      }
    }

    function updateHud() {
      updateTimeVisuals();
      if (badgesEl) {
        badgesEl.innerHTML = symbols.map(function (s) {
          const svg = SILHOUETTE_SVGS[s.id] || '';
          return (
            '<span class="pm-b3d-sil' + (s.visualFound ? ' is-found' : '') + '" data-b3d-sil="' + Core.escapeHtml(s.id) + '" title="' + Core.escapeHtml(s.name) + '">' +
              svg + '<span>' + Core.escapeHtml(s.shortName) + '</span>' +
            '</span>'
          );
        }).join('');
      }
      if (riddleEl) {
        const nextSym = symbols.find(function (s) { return !s.found; });
        riddleEl.textContent = nextSym ? nextSym.riddle : 'Kõik 6 eset leitud. Vaata Leidude kogu (Lk 23–24)!';
      }
      if (zoomBtn) {
        const isZoomed = zoomState.target !== 'none';
        zoomBtn.textContent = isZoomed ? 'Tagasi' : 'Suurenda';
        zoomBtn.classList.toggle('is-active', isZoomed);
        zoomBtn.setAttribute('aria-pressed', isZoomed ? 'true' : 'false');
      }
      if (loupeBtn) {
        loupeBtn.classList.toggle('is-active', loupeActive);
        loupeBtn.setAttribute('aria-pressed', loupeActive ? 'true' : 'false');
      }
      if (muteBtn) {
        muteBtn.innerHTML = soundIcon(isMuted);
        muteBtn.setAttribute('aria-label', isMuted ? 'Lülita heli sisse' : 'Lülita heli välja');
        muteBtn.classList.toggle('is-muted', isMuted);
        muteBtn.setAttribute('aria-pressed', isMuted ? 'true' : 'false');
      }
      if (bookmarksEl) {
        bookmarksEl.querySelectorAll('[data-b3d-bm]').forEach(function (btn) {
          const sp = Number(btn.getAttribute('data-b3d-bm'));
          const bm = CHAPTER_BOOKMARKS.find(function (b) { return b.spread === sp; });
          btn.classList.toggle('is-active', sp === currentSpread);
          if (bm && !bm.isHerbarium) {
            const inChapter = symbols.filter(function (s) { return s.pageIdx >= bm.minPage && s.pageIdx <= bm.maxPage; });
            const unfoundInChapter = inChapter.filter(function (s) { return !s.found; }).length;
            const badge = unfoundInChapter > 0
              ? '<span class="pm-b3d-bm-dot" title="Selles peatükis on veel leidmata ese"></span>'
              : '<span class="pm-b3d-bm-ok" title="Peatükk läbi uuritud">✓</span>';
            btn.innerHTML = Core.escapeHtml(bm.label) + badge;
          }
        });
      }
      const leftPg = currentSpread * 2 + 1;
      const rightPg = leftPg + 1;
      if (spreadLbl) spreadLbl.textContent = 'Lk ' + leftPg + '–' + rightPg + ' / ' + TOTAL_PAGES;
      if (sliderEl) {
        sliderEl.value = String(currentSpread);
        sliderEl.disabled = phase !== 'PLAYING';
      }
      const canTurn = phase === 'PLAYING';
      if (prevBtn) {
        prevBtn.textContent = currentSpread === 0 ? '← Sulge kaas' : '← Eelmine';
        prevBtn.disabled = !canTurn;
      }
      if (nextBtn) nextBtn.disabled = currentSpread >= TOTAL_SPREADS - 1 || !canTurn;
    }

    // --- Focus Zoom (~0.7 s sujuv kaar ühele lehele või tagasi) ---
    function setFocusZoom(targetSide) {
      if (!useWebGL || !camera) return;
      const next = (targetSide === 'left' || targetSide === 'right') ? targetSide : 'none';
      if (next === zoomState.target) return;
      zoomState.target = next;
      zoomState.fromPos = { x: camCurrentPos.x, y: camCurrentPos.y, z: camCurrentPos.z };
      zoomState.fromLook = { x: camCurrentLook.x, y: camCurrentLook.y, z: camCurrentLook.z };
      if (next === 'none') {
        zoomState.toPos = { x: baseCamPos.x, y: baseCamPos.y, z: baseCamPos.z };
        zoomState.toLook = { x: 0, y: 0, z: 0.04 };
      } else {
        const sideX = next === 'left' ? -1.01 : 1.01;
        zoomState.toPos = { x: sideX, y: 3.55, z: 0.85 };
        zoomState.toLook = { x: sideX, y: 0.05, z: 0.02 };
      }
      zoomState.elapsed = 0;
      updateHud();
    }

    function triggerHint() {
      if (destroyed || phase !== 'PLAYING') return;
      let nearest = null;
      let targetSpread = 0;
      if (eng) {
        const h = Engine.hint(eng, currentSpread);
        nearest = h && h.symbolId ? symbols.find(function (s) { return s.id === h.symbolId; }) : null;
        if (nearest) targetSpread = h.spread;
      } else {
        const unfound = symbols.filter(function (s) { return !s.found; });
        if (unfound.length) {
          nearest = unfound[0];
          let bestDist = Infinity;
          for (let i = 0; i < unfound.length; i += 1) {
            const sp = Math.floor(unfound[i].pageIdx / 2);
            const d = Math.abs(sp - currentSpread);
            if (d < bestDist) { bestDist = d; nearest = unfound[i]; }
          }
          targetSpread = Math.floor(nearest.pageIdx / 2);
        }
      }
      if (!nearest) {
        showToast('💡 Kõik 6 eset on leitud! Vaata Leidude kogu (Lk 23–24).', false, 2000);
        return;
      }
      const targetChapter = (PAGE_CONTENT[nearest.pageIdx] || {}).title || ('Lk ' + (nearest.pageIdx + 1));
      if (prevBtn) prevBtn.classList.remove('is-hint-glow');
      if (nextBtn) nextBtn.classList.remove('is-hint-glow');
      if (hintGlowTimer) { clearTimeout(hintGlowTimer); hintGlowTimer = null; }

      if (targetSpread === currentSpread) {
        showToast('💡 Ese on sellel lehel! (' + nearest.name + ')', false, 2100);
      } else if (targetSpread > currentSpread) {
        showToast('💡 Otsi järgmistelt lehtedelt → (' + targetChapter + ', Lk ' + (nearest.pageIdx + 1) + ')', false, 2200);
        if (nextBtn) nextBtn.classList.add('is-hint-glow');
      } else {
        showToast('💡 Otsi eelmistelt lehtedelt ← (' + targetChapter + ', Lk ' + (nearest.pageIdx + 1) + ')', false, 2200);
        if (prevBtn) prevBtn.classList.add('is-hint-glow');
      }
      hintGlowTimer = setTimeout(function () {
        hintGlowTimer = null;
        if (prevBtn) prevBtn.classList.remove('is-hint-glow');
        if (nextBtn) nextBtn.classList.remove('is-hint-glow');
      }, 2200);
    }

    function finishGame(reason) {
      if (phase === 'WIN' || phase === 'TIMEOUT') return;
      if (eng) {
        Engine.finish(eng, reason);
        syncFromEngine();
      }
      setPhase(reason === 'timeout' ? 'TIMEOUT' : 'WIN');
      if (startEl) startEl.hidden = true;
      dismissOnboarding();
      setFocusZoom('none');
      if (reason === 'win' || reason === 'force-win') {
        if (eng) {
          setScoreTarget(eng.score);
        } else {
          const bonus = playMode === 'timed' ? Math.max(100, Math.round(timeLeft * 10)) : 200;
          setScoreTarget(score + bonus);
        }
        playVictoryChord();
      }
      updateHud();
      if (winEl) {
        const res = buildResultPayload();
        const isWin = foundCount >= SYMBOLS.length || reason === 'force-win' || reason === 'read-more';
        if (winBadgeEl) {
          winBadgeEl.textContent = reason === 'timeout'
            ? '⏱ Aeg sai otsa!'
            : (foundCount >= SYMBOLS.length ? '✨ Kõik 6 eset leitud!' : ('📖 ' + book.title));
        }
        if (winTitleEl) {
          winTitleEl.textContent = reason === 'timeout'
            ? ('Aeg sai otsa! Leidsid ' + res.foundCount + '/' + SYMBOLS.length + ' eset')
            : (foundCount >= SYMBOLS.length ? 'Terav silm!' : 'Jätka päris raamatuga!');
        }
        if (winMetaEl) {
          winMetaEl.innerHTML =
            'Leitud <strong>' + res.foundCount + '/' + SYMBOLS.length + '</strong> • Skoor <strong>' + res.score + ' pt</strong> • ' +
            'sooduskood <strong>' + Core.escapeHtml(res.rewardCode) + '</strong>';
        }
        if (missedEl) {
          const missed = symbols.filter(function (s) { return !s.found; });
          if (reason === 'timeout' && missed.length) {
            missedEl.innerHTML =
              '<strong>Leidmata jäid:</strong> ' +
              missed.map(function (s) { return Core.escapeHtml(s.name) + ' (Lk ' + (s.pageIdx + 1) + ')'; }).join(', ');
            missedEl.hidden = false;
          } else {
            missedEl.hidden = true;
          }
        }
        if (continueBtn) {
          continueBtn.textContent = isWin ? 'Jätka →' : 'Jätka pakkumise juurde →';
        }
        if (restartBtn) {
          restartBtn.textContent = reason === 'timeout' ? 'Proovi uuesti' : 'Mängi uuesti';
        }
        if (recsEl) {
          recsEl.innerHTML =
            '<div class="pm-b3d-rec">' +
              '<div class="pm-b3d-rec__info">' +
                '<span class="pm-b3d-rec__genre">📖 ' + Core.escapeHtml(book.genre) + '</span>' +
                '<span class="pm-b3d-rec__title">„' + Core.escapeHtml(book.title) + '“</span>' +
              '</div>' +
              '<a class="pm-b3d-rec__btn" href="' + Core.escapeHtml(book.ctaUrl) + '" target="_blank" rel="noopener noreferrer" data-b3d-book-cta="rehepapp">' + Core.escapeHtml(book.ctaText) + '</a>' +
            '</div>';
        }
        winEl.hidden = false;
      }
      const payload = buildResultPayload();
      Core.emit(container, 'scorechange', { module: 'book-3d', score: payload.score, delta: 0 }, opts.onScoreChange);
      Core.emit(container, 'complete', payload, opts.onComplete);
    }

    function getNextUnfoundChapterClue() {
      const nextSym = symbols.find(function (s) { return !s.found; });
      return nextSym ? ('Järgmine vihje: ' + getChapterForPage(nextSym.pageIdx)) : 'Kõik 6 eset leitud!';
    }

    // --- 8-pesaline taaskasutatav LRU CanvasTexture-puhver (0 GC-mikroläg 24 lehel) ---
    function initPageTexPool() {
      pageTexPool = [];
      pageTexClock = 0;
      for (let i = 0; i < 8; i += 1) {
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 680;
        const tex = makePageTexture(c, false);
        pageTexPool.push({ canvas: c, tex: tex, pageIdx: -1, dirty: true, lastUsed: 0 });
      }
    }

    function markPageDirty(pageIdx) {
      for (let i = 0; i < pageTexPool.length; i += 1) {
        if (pageIdx === -1 || pageTexPool[i].pageIdx === pageIdx) {
          pageTexPool[i].dirty = true;
        }
      }
    }

    function acquirePooledPage(pageIdx, pinnedSlot) {
      pageTexClock += 1;
      for (let i = 0; i < pageTexPool.length; i += 1) {
        const slot = pageTexPool[i];
        if (slot.pageIdx === pageIdx) {
          if (slot.dirty) {
            renderPageCanvas(slot.canvas, pageIdx, symbols, loadedPageImages[pageIdx]);
            slot.tex.needsUpdate = true;
            slot.dirty = false;
          }
          slot.lastUsed = pageTexClock;
          return slot;
        }
      }
      // Vali kõige vanem mitte-lukustatud puhvripesa
      let victim = null;
      for (let i = 0; i < pageTexPool.length; i += 1) {
        const slot = pageTexPool[i];
        if (slot === pinnedSlot) continue;
        if (!victim || slot.lastUsed < victim.lastUsed) victim = slot;
      }
      if (!victim) victim = pageTexPool[0];
      victim.pageIdx = pageIdx;
      renderPageCanvas(victim.canvas, pageIdx, symbols, loadedPageImages[pageIdx]);
      victim.tex.needsUpdate = true;
      victim.dirty = false;
      victim.lastUsed = pageTexClock;
      return victim;
    }

    // --- Virtualiseeritud leheplokkide paksus ja puhvripõhine tekstuuride sidumine ---
    function syncBookBlockThickness(spreadFloat) {
      if (!leftBlock || !rightBlock || !leftStaticMesh || !rightStaticMesh) return;
      const t = Math.max(0, Math.min(1, spreadFloat / (TOTAL_SPREADS - 1)));
      const minH = 0.035;
      const maxH = 0.18;
      const leftH = minH + t * (maxH - minH);
      const rightH = maxH - t * (maxH - minH);
      const baseBottomY = -0.115;

      leftBlock.scale.y = leftH / 0.14;
      leftBlock.position.y = baseBottomY + leftH * 0.5;
      leftStaticMesh.position.y = baseBottomY + leftH + 0.012;

      rightBlock.scale.y = rightH / 0.14;
      rightBlock.position.y = baseBottomY + rightH * 0.5;
      rightStaticMesh.position.y = baseBottomY + rightH + 0.012;
    }

    function refreshVisibleSpreadTextures(leftPageIdx, rightPageIdx) {
      if (useWebGL && pageTexPool.length) {
        const leftSlot = acquirePooledPage(leftPageIdx, null);
        const rightSlot = acquirePooledPage(rightPageIdx, leftSlot);
        if (leftStaticMesh) {
          leftStaticMesh.userData.pageIdx = leftPageIdx;
          leftStaticMesh.userData.canvas = leftSlot.canvas;
          if (leftStaticMesh.material.map !== leftSlot.tex) {
            leftStaticMesh.material.map = leftSlot.tex;
            leftStaticMesh.material.needsUpdate = true;
          }
        }
        if (rightStaticMesh) {
          rightStaticMesh.userData.pageIdx = rightPageIdx;
          rightStaticMesh.userData.canvas = rightSlot.canvas;
          if (rightStaticMesh.material.map !== rightSlot.tex) {
            rightStaticMesh.material.map = rightSlot.tex;
            rightStaticMesh.material.needsUpdate = true;
          }
        }
      } else {
        renderFallback2D();
      }
    }

    function redrawCurrentSpread() {
      refreshVisibleSpreadTextures(currentSpread * 2, currentSpread * 2 + 1);
      syncBookBlockThickness(currentSpread);
    }

    function getActivePageCanvas(pageIdx) {
      if (useWebGL) {
        if (leftStaticMesh && leftStaticMesh.userData.pageIdx === pageIdx) return leftStaticMesh.userData.canvas;
        if (rightStaticMesh && rightStaticMesh.userData.pageIdx === pageIdx) return rightStaticMesh.userData.canvas;
        return null;
      }
      const lIdx = currentSpread * 2;
      if (pageIdx === lIdx) return fallbackCanvases.left;
      if (pageIdx === lIdx + 1) return fallbackCanvases.right;
      return null;
    }

    function updateLoupeAt(sourceCanvas, u, v, clientX, clientY, isTouch) {
      if (!loupeActive || !loupeCanvas || !sourceCanvas || !stageEl || phase !== 'PLAYING' || isTurnActive()) {
        hideLoupe();
        return;
      }
      const sRect = stageEl.getBoundingClientRect();
      const lx = Math.max(58, Math.min(sRect.width - 58, clientX - sRect.left));
      const ly = Math.max(58, Math.min(sRect.height - 58, clientY - sRect.top + (isTouch ? -64 : 0)));
      loupeCanvas.style.left = Math.round(lx) + 'px';
      loupeCanvas.style.top = Math.round(ly) + 'px';
      loupeCanvas.hidden = false;

      const lCtx = loupeCanvas.getContext('2d');
      const lw = loupeCanvas.width, lh = loupeCanvas.height;
      const sw = sourceCanvas.width, sh = sourceCanvas.height;
      const cropW = Math.round(sw * 0.28);
      const cx = u * sw, cy = (1 - v) * sh;
      const sx = Math.max(0, Math.min(sw - cropW, cx - cropW * 0.5));
      const sy = Math.max(0, Math.min(sh - cropW, cy - cropW * 0.5));

      lCtx.clearRect(0, 0, lw, lh);
      lCtx.save();
      lCtx.beginPath(); lCtx.arc(lw * 0.5, lh * 0.5, lw * 0.5, 0, Math.PI * 2); lCtx.clip();
      lCtx.fillStyle = '#f2e8d5';
      lCtx.fillRect(0, 0, lw, lh);
      lCtx.drawImage(sourceCanvas, sx, sy, cropW, cropW, 0, 0, lw, lh);
      const g = lCtx.createRadialGradient(lw * 0.34, lh * 0.32, 4, lw * 0.5, lh * 0.5, lw * 0.52);
      g.addColorStop(0, 'rgba(255, 252, 240, 0.22)');
      g.addColorStop(1, 'rgba(42, 24, 12, 0.14)');
      lCtx.fillStyle = g;
      lCtx.fillRect(0, 0, lw, lh);
      lCtx.restore();
    }

    function initOptionalPageImages() {
      const customMap = opts.pageImages || window.AD_BOOK3D_PAGES || null;
      const autoLoad = Boolean(opts.loadExternalPageImages);
      if (!customMap && !autoLoad) return;
      for (let i = 0; i < TOTAL_PAGES; i += 1) {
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
            markPageDirty(pageIdx);
            redrawCurrentSpread();
          };
          img.onerror = function () {};
          img.src = url;
        })(i, src);
      }
    }

    // --- Lamedad (flat 1–2 mm) kahepoolsed 3D-esemed & esitlus ---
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
      for (let i = 0; i < anim.geos.length; i += 1) { try { anim.geos[i].dispose(); } catch (_) {} }
      for (let i = 0; i < anim.mats.length; i += 1) { try { anim.mats[i].dispose(); } catch (_) {} }
      if (anim.texs) {
        for (let i = 0; i < anim.texs.length; i += 1) { try { anim.texs[i].dispose(); } catch (_) {} }
      }
    }

    function makeFlatHeroTex(THREE, drawFn) {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 256;
      drawFn(c.getContext('2d'), 256, 256);
      const tex = new THREE.CanvasTexture(c);
      if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
      if ('encoding' in tex && THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
      tex.anisotropy = 4;
      return tex;
    }

    function buildFlatHeroArtifact3D(THREE, sym, nextClueText) {
      const group = new THREE.Group();
      const geos = [], mats = [], texs = [];
      const symId = sym.id;

      const drawBackStamp = function (ctx, w, h, bgCol, inkCol, subtitle) {
        ctx.fillStyle = bgCol;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = inkCol;
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, w * 0.42, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = inkCol;
        ctx.textAlign = 'center';
        ctx.font = 'bold 24px Georgia, serif';
        ctx.fillText(book.coverTitle, w * 0.5, h * 0.41);
        ctx.font = 'italic 16px Georgia, serif';
        ctx.fillText(subtitle || book.coverSub, w * 0.5, h * 0.53);
        ctx.font = 'bold 12px Georgia, serif';
        ctx.fillText(nextClueText || book.stamp, w * 0.5, h * 0.69, w * 0.72);
      };

      if (symId === 'coin' || symId === 'brooch') {
        const isBrooch = symId === 'brooch';
        const frontTex = makeFlatHeroTex(THREE, function (ctx, w, h) {
          const r = w * 0.48;
          const g = ctx.createRadialGradient(w * 0.35, h * 0.35, r * 0.1, w * 0.5, h * 0.5, r);
          g.addColorStop(0, '#faf7f0'); g.addColorStop(0.55, '#c6c0b2'); g.addColorStop(1, '#756e61');
          ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = '#3a2b1d'; ctx.lineWidth = 6;
          ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, r * 0.86, 0, Math.PI * 2); ctx.stroke();
          if (isBrooch) {
            ctx.fillStyle = '#574534';
            ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, r * 0.28, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#e8e2d5'; ctx.lineWidth = 8;
            ctx.beginPath(); ctx.moveTo(w * 0.16, h * 0.5); ctx.lineTo(w * 0.84, h * 0.5); ctx.stroke();
          } else {
            ctx.fillStyle = '#3b2c1e';
            ctx.beginPath(); ctx.arc(w * 0.48, h * 0.48, r * 0.34, 0.45, Math.PI * 1.68); ctx.fill();
            ctx.font = 'bold 19px Georgia, serif'; ctx.textAlign = 'center';
            ctx.fillText('HÕBERAHA • 1899', w * 0.5, h * 0.82);
          }
        });
        const backTex = makeFlatHeroTex(THREE, function (ctx, w, h) {
          drawBackStamp(ctx, w, h, '#ddd6c6', '#4a2515', isBrooch ? 'Hõbesõlg' : book.coverSub);
        });
        texs.push(frontTex, backTex);
        const edgeMat = new THREE.MeshStandardMaterial({ color: 0xc9c2b2, roughness: 0.28, metalness: 0.86 });
        const frontMat = new THREE.MeshStandardMaterial({ map: frontTex, roughness: 0.3, metalness: 0.78 });
        const backMat = new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.32, metalness: 0.74 });
        mats.push(edgeMat, frontMat, backMat);
        const cylGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.022, 36);
        geos.push(cylGeo);
        const mesh = new THREE.Mesh(cylGeo, [edgeMat, frontMat, backMat]);
        mesh.rotation.x = Math.PI * 0.5;
        group.add(mesh);
      } else if (symId === 'contract' || symId === 'stencil' || symId === 'fern') {
        const frontTex = makeFlatHeroTex(THREE, function (ctx, w, h) {
          ctx.fillStyle = symId === 'fern' ? '#ece0c4' : '#e8d7b6';
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = '#5c3c22'; ctx.lineWidth = 6;
          ctx.strokeRect(14, 14, w - 28, h - 28);
          if (symId === 'fern') {
            drawHiddenArtifactInEngraving(ctx, 'fern', w * 0.5, h * 0.48, 92, false);
            ctx.fillStyle = '#3b2b14'; ctx.font = 'bold 18px Georgia, serif'; ctx.textAlign = 'center';
            ctx.fillText('SÕNAJALAÕIS', w * 0.5, h * 0.86);
          } else if (symId === 'stencil') {
            ctx.fillStyle = '#2d1a0f'; ctx.font = 'bold 20px Georgia, serif'; ctx.textAlign = 'center';
            ctx.fillText('KRATI PLAAN', w * 0.5, 48);
            ctx.lineWidth = 4;
            ctx.beginPath(); ctx.arc(w * 0.5, h * 0.52, 54, 0, Math.PI * 2); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(w * 0.2, h * 0.52); ctx.lineTo(w * 0.8, h * 0.52);
            ctx.moveTo(w * 0.5, h * 0.26); ctx.lineTo(w * 0.5, h * 0.82); ctx.stroke();
          } else {
            ctx.fillStyle = '#2d1a0f'; ctx.font = 'bold 22px Georgia, serif'; ctx.textAlign = 'center';
            ctx.fillText('LEPING', w * 0.5, 52);
            ctx.strokeStyle = 'rgba(45, 26, 15, 0.65)'; ctx.lineWidth = 2.5;
            for (let y = 78; y <= 168; y += 22) { ctx.beginPath(); ctx.moveTo(36, y); ctx.lineTo(w - 36, y); ctx.stroke(); }
            ctx.fillStyle = '#991b1b';
            ctx.beginPath(); ctx.arc(w * 0.38, 206, 11, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(w * 0.52, 214, 13, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(w * 0.66, 204, 10, 0, Math.PI * 2); ctx.fill();
          }
        });
        const backTex = makeFlatHeroTex(THREE, function (ctx, w, h) {
          drawBackStamp(ctx, w, h, '#e2cfa9', symId === 'contract' ? '#7f1d1d' : '#4a2b14', sym.shortName);
        });
        texs.push(frontTex, backTex);
        const edgeMat = new THREE.MeshStandardMaterial({ color: 0xbba47d, roughness: 0.9, metalness: 0.0 });
        const frontMat = new THREE.MeshStandardMaterial({ map: frontTex, roughness: 0.88, metalness: 0.0 });
        const backMat = new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.88, metalness: 0.0 });
        mats.push(edgeMat, frontMat, backMat);
        const cardGeo = new THREE.BoxGeometry(0.54, 0.7, 0.014);
        geos.push(cardGeo);
        group.add(new THREE.Mesh(cardGeo, [edgeMat, edgeMat, edgeMat, edgeMat, frontMat, backMat]));
      } else {
        // Mõisa lame võti (ExtrudeGeometry ~1.5 mm)
        const keyShape = new THREE.Shape();
        keyShape.absarc(-0.26, 0, 0.19, 0, Math.PI * 2, false);
        const bowHole = new THREE.Path();
        bowHole.absarc(-0.26, 0, 0.08, 0, Math.PI * 2, true);
        keyShape.holes.push(bowHole);

        const bladeShape = new THREE.Shape();
        bladeShape.moveTo(-0.09, 0.045); bladeShape.lineTo(0.42, 0.045); bladeShape.lineTo(0.42, -0.045);
        bladeShape.lineTo(0.36, -0.045); bladeShape.lineTo(0.36, -0.17); bladeShape.lineTo(0.28, -0.17);
        bladeShape.lineTo(0.28, -0.045); bladeShape.lineTo(0.22, -0.045); bladeShape.lineTo(0.22, -0.21);
        bladeShape.lineTo(0.13, -0.21); bladeShape.lineTo(0.13, -0.045); bladeShape.lineTo(-0.09, -0.045);
        bladeShape.closePath();

        const exOpts = { depth: 0.022, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 };
        const bowGeo = new THREE.ExtrudeGeometry(keyShape, exOpts);
        const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, exOpts);
        bowGeo.translate(0, 0, -0.011);
        bladeGeo.translate(0, 0, -0.011);
        const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xd6aa55, emissive: 0x352004, emissiveIntensity: 0.2, roughness: 0.26, metalness: 0.86 });
        const stampTex = makeFlatHeroTex(THREE, function (ctx, w, h) { drawBackStamp(ctx, w, h, '#c89b44', '#2d1808', 'Mõisa ait'); });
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
      const count = isFinal ? 40 : 18;
      const sGroup = new THREE.Group();
      const pGeo = new THREE.OctahedronGeometry(isFinal ? 0.052 : 0.04, 0);
      anim.geos.push(pGeo);
      const palette = isFinal ? [0xfef08a, 0xf59e0b, 0x4ade80, 0xfb7185, 0x38bdf8] : [0xfef08a, 0xf59e0b, 0xfffbeb];
      const pMats = palette.map(function (col) {
        const m = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.45, roughness: 0.25, metalness: 0.65, transparent: true, opacity: 1 });
        anim.mats.push(m);
        return m;
      });
      const particles = [];
      for (let i = 0; i < count; i += 1) {
        const mesh = new THREE.Mesh(pGeo, pMats[i % pMats.length]);
        mesh.position.copy(origin);
        const theta = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const speed = (isFinal ? 1.45 : 1.05) + Math.random() * 0.8;
        sGroup.add(mesh);
        particles.push({
          mesh: mesh,
          vx: Math.cos(theta) * speed,
          vy: (Math.random() - 0.15) * speed + 0.45,
          vz: Math.sin(theta) * speed * 0.7,
          spinX: (Math.random() - 0.5) * 8,
          spinY: (Math.random() - 0.5) * 8,
          life: 0,
          maxLife: (isFinal ? 1.3 : 0.9) + Math.random() * 0.35
        });
      }
      scene.add(sGroup);
      anim.sparkleGroup = sGroup;
      anim.particles = particles;
      anim.particleMats = pMats;
    }

    function startHeroCelebration(sym, worldHitPos, pts, isFinal, isInspectOnly) {
      setPhase('ITEM_SHOWCASE');
      const THREE = window.THREE;
      if (!useWebGL || !THREE || !scene || !camera) {
        if (!isInspectOnly) {
          sym.visualFound = true;
          updateHud();
          flashSilhouette(sym.id);
        }
        playGoldenChime();
        showHeroCard(
          isInspectOnly ? sym.name : ('LEITUD: ' + sym.name),
          isInspectOnly ? sym.story : sym.desc,
          isInspectOnly ? sym.stamp : ('+' + pts + ' pt' + (playMode === 'timed' ? ('  •  +' + FIND_TIME_BONUS + ' s') : ''))
        );
        const tid = setTimeout(function () {
          hideHeroCard();
          if (isFinal) finishGame('win');
          else setPhase('PLAYING');
          updateHud();
        }, 1800);
        popTimers.push(tid);
        return;
      }

      disposeHeroAnim();
      playGoldenChime();

      const nextClue = getNextUnfoundChapterClue();
      const built = buildFlatHeroArtifact3D(THREE, sym, nextClue);
      const startPos = worldHitPos
        ? new THREE.Vector3(worldHitPos.x, worldHitPos.y + 0.04, worldHitPos.z)
        : new THREE.Vector3(0, 0.16, 0);
      const camDir = new THREE.Vector3();
      camera.getWorldDirection(camDir);
      const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
      const focusPos = camera.position.clone().addScaledVector(camDir, 2.25);
      const exitPos = isInspectOnly
        ? startPos.clone()
        : focusPos.clone().addScaledVector(camUp, 1.38).addScaledVector(camDir, -0.25);

      const bdGeo = new THREE.PlaneGeometry(14, 14);
      const bdMat = new THREE.MeshBasicMaterial({ color: 0x0d0704, transparent: true, opacity: 0, depthWrite: false });
      const backdropMesh = new THREE.Mesh(bdGeo, bdMat);
      backdropMesh.position.copy(camera.position).addScaledVector(camDir, 2.75);
      backdropMesh.quaternion.copy(camera.quaternion);
      scene.add(backdropMesh);
      built.geos.push(bdGeo);
      built.mats.push(bdMat);

      built.group.position.copy(startPos);
      built.group.scale.setScalar(0.22);
      scene.add(built.group);

      showHeroCard(
        isInspectOnly ? sym.name : ('LEITUD: ' + sym.name),
        isInspectOnly ? (sym.story + ' (' + nextClue + ')') : (sym.desc + ' • ' + nextClue),
        isInspectOnly ? sym.stamp : ('+' + pts + ' pt' + (playMode === 'timed' ? ('  •  +' + FIND_TIME_BONUS + ' s') : ''))
      );

      activeHeroAnim = {
        sym: sym,
        isFinal: Boolean(isFinal),
        isInspectOnly: Boolean(isInspectOnly),
        isTrio: false,
        heroGroup: built.group,
        backdropMesh: backdropMesh,
        backdropMat: bdMat,
        sparkleGroup: null,
        particles: [],
        particleMats: [],
        geos: built.geos,
        mats: built.mats,
        texs: built.texs,
        startPos: startPos,
        focusPos: focusPos,
        exitPos: exitPos,
        elapsed: 0,
        flyInDur: 0.60,
        showcaseDur: isInspectOnly ? 1.85 : 1.55,
        exitDur: 0.45,
        burstTriggered: false
      };
    }

    function startFinaleShowcase() {
      setPhase('FINALE');
      const THREE = window.THREE;
      if (!useWebGL || !THREE || !scene || !camera) {
        finishGame('win');
        return;
      }
      disposeHeroAnim();
      playVictoryChord();

      const trioRoot = new THREE.Group();
      const geos = [], mats = [], texs = [];
      const positions = [
        [-0.86, 0.24, 0.04], [0, 0.34, 0.1], [0.86, 0.24, 0.04],
        [-0.64, -0.34, 0.06], [0, -0.38, 0.12], [0.64, -0.34, 0.06]
      ];
      for (let i = 0; i < symbols.length; i += 1) {
        const built = buildFlatHeroArtifact3D(THREE, symbols[i]);
        built.group.position.set(positions[i][0], positions[i][1], positions[i][2]);
        built.group.scale.setScalar(0.62);
        trioRoot.add(built.group);
        for (let g = 0; g < built.geos.length; g += 1) geos.push(built.geos[g]);
        for (let m = 0; m < built.mats.length; m += 1) mats.push(built.mats[m]);
        for (let t = 0; t < built.texs.length; t += 1) texs.push(built.texs[t]);
      }

      const camDir = new THREE.Vector3();
      camera.getWorldDirection(camDir);
      const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
      const startPos = new THREE.Vector3(0, 0.2, 0);
      const focusPos = camera.position.clone().addScaledVector(camDir, 2.65);
      const exitPos = focusPos.clone().addScaledVector(camUp, 1.4).addScaledVector(camDir, -0.2);

      const bdGeo = new THREE.PlaneGeometry(14, 14);
      const bdMat = new THREE.MeshBasicMaterial({ color: 0x0d0704, transparent: true, opacity: 0, depthWrite: false });
      const backdropMesh = new THREE.Mesh(bdGeo, bdMat);
      backdropMesh.position.copy(camera.position).addScaledVector(camDir, 3.15);
      backdropMesh.quaternion.copy(camera.quaternion);
      scene.add(backdropMesh);
      geos.push(bdGeo);
      mats.push(bdMat);

      trioRoot.position.copy(startPos);
      trioRoot.scale.setScalar(0.2);
      scene.add(trioRoot);

      showHeroCard(
        '🏆 KÕIK 6 ESET LEITUD!',
        'Kõik esemed on jäädvustatud Leidude kogusse. Avame sinu tulemuse ja raamatupakkumise.',
        'Sooduskood ' + book.codePrefix + '20'
      );

      activeHeroAnim = {
        sym: symbols[0],
        isFinal: true,
        isInspectOnly: false,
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
        flyInDur: 0.52,
        showcaseDur: 2.0,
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
        const p = Math.min(1, anim.elapsed / t1);
        const c1 = 1.45, c3 = c1 + 1;
        const backOut = 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
        const easeOut = 1 - Math.pow(1 - p, 3);
        anim.heroGroup.position.lerpVectors(anim.startPos, anim.focusPos, easeOut);
        anim.heroGroup.position.y += Math.sin(p * Math.PI) * 0.48;
        anim.heroGroup.scale.setScalar(Math.max(0.05, 0.22 + (1.04 - 0.22) * backOut));
        anim.heroGroup.quaternion.copy(camera.quaternion);
        anim.heroGroup.rotateX((1 - easeOut) * (-Math.PI * 0.45));
        if (anim.backdropMat) anim.backdropMat.opacity = easeOut * 0.38;
      } else if (anim.elapsed < t2) {
        const p = Math.min(1, (anim.elapsed - t1) / anim.showcaseDur);
        if (!anim.burstTriggered) {
          anim.burstTriggered = true;
          spawnHeroSparkles(THREE, anim, anim.focusPos, anim.isFinal || anim.isTrio);
        }
        if (anim.backdropMat) anim.backdropMat.opacity = 0.38;
        anim.heroGroup.position.copy(anim.focusPos);
        anim.heroGroup.position.y += Math.sin(p * Math.PI * 2) * 0.035;
        const pulse = 1.04 + 0.09 * Math.sin(p * Math.PI * 2) * Math.exp(-p * 2.2);
        anim.heroGroup.scale.setScalar(pulse);
        anim.heroGroup.quaternion.copy(camera.quaternion);
        anim.heroGroup.rotateY(p * Math.PI * 2);
        anim.heroGroup.rotateX(Math.sin(p * Math.PI * 2) * 0.16);
        anim.heroGroup.rotateZ(Math.cos(p * Math.PI * 2) * 0.07);
      } else if (anim.elapsed < t3) {
        const p = Math.min(1, (anim.elapsed - t2) / anim.exitDur);
        if (anim.backdropMat) anim.backdropMat.opacity = (1 - p) * 0.38;
        if (!anim.isTrio && !anim.isInspectOnly && !anim.sym.visualFound && p >= 0.42) {
          anim.sym.visualFound = true;
          updateHud();
          flashSilhouette(anim.sym.id);
        }
        if (p >= 0.5) hideHeroCard();
        const easeIn = p * p * (3 - 2 * p);
        anim.heroGroup.position.lerpVectors(anim.focusPos, anim.exitPos, easeIn);
        anim.heroGroup.scale.setScalar(Math.max(0.02, 1 - easeIn * 0.94));
        anim.heroGroup.quaternion.copy(camera.quaternion);
        anim.heroGroup.rotateY(Math.PI * 2 + p * Math.PI * 0.5);
      } else {
        const shouldFinale = anim.isFinal && !anim.isTrio;
        const shouldWin = anim.isTrio;
        disposeHeroAnim();
        if (shouldFinale) startFinaleShowcase();
        else if (shouldWin) finishGame('win');
        else { setPhase('PLAYING'); updateHud(); }
        return;
      }

      if (anim.particles && anim.particles.length) {
        let minNorm = 1;
        for (let i = 0; i < anim.particles.length; i += 1) {
          const pt = anim.particles[i];
          pt.life += dt;
          const norm = Math.min(1, pt.life / pt.maxLife);
          if (norm < minNorm) minNorm = norm;
          pt.vy -= 1.65 * dt;
          pt.mesh.position.x += pt.vx * dt;
          pt.mesh.position.y += pt.vy * dt;
          pt.mesh.position.z += pt.vz * dt;
          pt.mesh.rotation.x += pt.spinX * dt;
          pt.mesh.rotation.y += pt.spinY * dt;
          pt.mesh.scale.setScalar(Math.max(0.01, 1 - norm));
        }
        const fade = Math.max(0, 1 - minNorm);
        for (let m = 0; m < anim.particleMats.length; m += 1) anim.particleMats[m].opacity = fade;
      }
    }

    function collectSymbol(sym, worldHitPos, clientX, clientY) {
      if (!sym || sym.found || phase !== 'PLAYING') return;
      let pts = 250;
      if (eng) {
        const found = Engine.collect(eng, sym.id);
        if (!found.ok) return;
        sym.found = true;
        pts = found.delta;
        syncFromEngine();
        setScoreTarget(eng.score);
      } else {
        sym.found = true;
        foundCount += 1;
        if (playMode === 'timed') {
          timeLeft += FIND_TIME_BONUS;
          maxTimeForBar = Math.max(maxTimeForBar, timeLeft);
        }
        setScoreTarget(score + pts);
      }
      spawnFloatingPopup('+' + pts + ' pt' + (playMode === 'timed' ? (' • +' + FIND_TIME_BONUS + ' s') : ''), 'is-bonus', clientX, clientY, 1200);
      const isFinal = foundCount >= SYMBOLS.length;
      markPageDirty(sym.pageIdx);
      markPageDirty(22);
      markPageDirty(23);
      redrawCurrentSpread();
      updateHud();
      Core.emit(container, 'scorechange', { module: 'book-3d', score: score, delta: pts }, opts.onScoreChange);
      startHeroCelebration(sym, worldHitPos, pts, isFinal, false);
    }

    function triggerFolkloreReaction(pageIdx, clientX, clientY) {
      if (destroyed || phase !== 'PLAYING') return;
      const info = PAGE_CONTENT[pageIdx] || {};
      const pool = FOLKLORE_NOTES[info.scene] || FOLKLORE_NOTES.forest;
      const note = pool[Math.floor(Math.random() * pool.length)];
      playSoftWoodTap();
      spawnFloatingPopup(note, 'is-lore', clientX, clientY, 1850);
    }

    // --- Virtualiseeritud ühe lehe pööramine (hing täpselt x = 0, kaks FrontSide külge, 0 venitus) ---
    function applyTurnLeafBend() {
      if (!turnLeaf) return;
      const fPos = turnLeaf.frontGeo.attributes.position;
      const bPos = turnLeaf.backGeo.attributes.position;
      const fBase = turnLeaf.frontBasePos;
      const bBase = turnLeaf.backBasePos;
      const ang = turnLeaf.angle;
      const progress = Math.max(0, Math.min(1, ang / Math.PI));
      const turnSin = Math.sin(ang);
      const pageW = turnLeaf.pageW;
      const leftTopY = leftStaticMesh ? leftStaticMesh.position.y : 0.05;
      const rightTopY = rightStaticMesh ? rightStaticMesh.position.y : 0.05;
      const settleOffset = turnLeaf.settleTimer > 0
        ? (Math.sin((turnLeaf.settleTimer / 0.18) * Math.PI) * 0.018)
        : 0;
      // Alati selgelt mõlema seisva leheploki kohal (z-fighting vaba)
      const baseY = Math.max(leftTopY, rightTopY) + 0.022 + settleOffset;

      for (let i = 0; i < fPos.count; i += 1) {
        const bx = fBase[i * 3]; // 0 .. pageW (hing rangelt x = 0)
        const bz = fBase[i * 3 + 2];
        const u = Math.max(0, Math.min(1, bx / pageW));
        // Seljaserv (u = 0) püsib 100% paigal; välisserval õrn follow-through järelpaine
        const lag = 0.24 * turnSin * u * u;
        const localAng = Math.max(0, Math.min(Math.PI, ang - lag));
        const archLift = Math.sin(progress * Math.PI) * Math.sin(u * Math.PI * 0.85) * 0.14;
        const rx = bx * Math.cos(localAng);
        const ry = baseY + bx * Math.sin(localAng) + archLift;
        fPos.setXYZ(i, rx, ry, bz);
      }
      fPos.needsUpdate = true;
      turnLeaf.frontGeo.computeVertexNormals();

      for (let i = 0; i < bPos.count; i += 1) {
        const bx = bBase[i * 3];
        const bz = bBase[i * 3 + 2];
        const u = Math.max(0, Math.min(1, bx / pageW));
        const lag = 0.24 * turnSin * u * u;
        const localAng = Math.max(0, Math.min(Math.PI, ang - lag));
        const archLift = Math.sin(progress * Math.PI) * Math.sin(u * Math.PI * 0.85) * 0.14;
        // Minimaalne normaalinihe (-0.0025) esikülje taha, et kaks FrontSide pinda ei z-fightiks kunagi
        const nx = -Math.sin(localAng);
        const ny = Math.cos(localAng);
        const rx = bx * Math.cos(localAng) - nx * 0.0025;
        const ry = baseY + bx * Math.sin(localAng) + archLift - ny * 0.0025;
        bPos.setXYZ(i, rx, ry, bz);
      }
      bPos.needsUpdate = true;
      turnLeaf.backGeo.computeVertexNormals();

      // Pehme liikuv vari alumisele lehele (ilma z-fighting-uta)
      if (turnShadowMesh && turnShadowMat) {
        const showShadow = turnLeaf.active && turnSin > 0.04;
        turnShadowMesh.visible = showShadow;
        if (showShadow) {
          const shadowX = Math.cos(ang) * pageW * 0.52;
          const underY = (shadowX >= 0 ? rightTopY : leftTopY) + 0.008;
          turnShadowMesh.position.set(shadowX, underY, 0);
          turnShadowMesh.scale.x = 0.45 + turnSin * 0.55;
          turnShadowMat.opacity = turnSin * 0.30;
        }
      }
    }

    function beginTurnAnimation(targetSpread, fromDrag) {
      const clamped = Math.max(0, Math.min(TOTAL_SPREADS - 1, targetSpread));
      if (clamped === currentSpread) return;
      dismissOnboarding();
      hideLoupe();
      if (zoomState.target !== 'none') setFocusZoom('none');
      playPageRustle();

      if (!useWebGL || !turnLeaf) {
        currentSpread = clamped;
        redrawCurrentSpread();
        updateHud();
        return;
      }

      const forward = clamped > currentSpread;
      turnLeaf.active = true;
      turnLeaf.dir = forward ? 1 : -1;
      turnLeaf.fromSpread = currentSpread;
      turnLeaf.toSpread = clamped;

      if (forward) {
        // Pöörduva lehe esikülg = vana parem, tagakülg = uus vasak; all paljastub uus parem
        renderPageCanvas(turnLeaf.frontCanvas, currentSpread * 2 + 1, symbols, loadedPageImages[currentSpread * 2 + 1]);
        renderPageCanvas(turnLeaf.backCanvas, clamped * 2, symbols, loadedPageImages[clamped * 2]);
        turnLeaf.frontTex.needsUpdate = true;
        turnLeaf.backTex.needsUpdate = true;
        refreshVisibleSpreadTextures(currentSpread * 2, clamped * 2 + 1);
        if (!fromDrag) turnLeaf.angle = 0;
        turnLeaf.targetAngle = Math.PI;
      } else {
        // Pöörduva lehe tagakülg = vana vasak, esikülg = uus parem; all paljastub uus vasak
        renderPageCanvas(turnLeaf.frontCanvas, clamped * 2 + 1, symbols, loadedPageImages[clamped * 2 + 1]);
        renderPageCanvas(turnLeaf.backCanvas, currentSpread * 2, symbols, loadedPageImages[currentSpread * 2]);
        turnLeaf.frontTex.needsUpdate = true;
        turnLeaf.backTex.needsUpdate = true;
        refreshVisibleSpreadTextures(clamped * 2, currentSpread * 2 + 1);
        if (!fromDrag) turnLeaf.angle = Math.PI;
        turnLeaf.targetAngle = 0;
      }
      turnLeaf.frontMesh.visible = true;
      turnLeaf.backMesh.visible = true;
      applyTurnLeafBend();
    }

    function closeCoverToStart() {
      if (destroyed || phase !== 'PLAYING' || isTurnActive()) return;
      turnQueue = [];
      if (zoomState.target !== 'none') setFocusZoom('none');
      hideLoupe();
      playHardcoverThump(true);
      if (!useWebGL || !frontCoverPivot) {
        setPhase('START');
        if (startEl) startEl.hidden = false;
        updateHud();
        return;
      }
      setPhase('OPENING');
      coverOpening = false;
      coverClosing = true;
      coverOpenStart = 1;
      coverOpenDur = 0.92;
      coverOpenElapsed = 0;
      updateHud();
    }

    function finishTurnAnimation() {
      if (!turnLeaf || !turnLeaf.active) return;
      currentSpread = turnLeaf.toSpread;
      turnLeaf.active = false;
      turnLeaf.settleTimer = 0.18;
      turnLeaf.frontMesh.visible = false;
      turnLeaf.backMesh.visible = false;
      if (turnShadowMesh) turnShadowMesh.visible = false;
      turnLeaf.hoverLift = 0;
      turnLeaf.targetHoverLift = 0;
      redrawCurrentSpread();
      updateHud();

      // Käsujärjekord (kuni 3 järjestikust sammu): pööra järgmine leht sujuvalt üle
      if (turnQueue.length && phase === 'PLAYING') {
        const nextStep = turnQueue.shift();
        if (nextStep < 0 && currentSpread === 0) {
          closeCoverToStart();
        } else {
          const target = Math.max(0, Math.min(TOTAL_SPREADS - 1, currentSpread + nextStep));
          if (target !== currentSpread) beginTurnAnimation(target, false);
        }
      }
    }

    function goToSpread(nextSpread) {
      if (phase !== 'PLAYING') return;
      if (nextSpread < 0 && currentSpread === 0 && !isTurnActive()) {
        closeCoverToStart();
        return;
      }
      if (isTurnActive()) {
        // Lisa käsujärjekorda (max 3 sammu)
        if (turnQueue.length < 3) {
          const step = nextSpread > currentSpread ? 1 : (nextSpread < currentSpread ? -1 : 0);
          if (step !== 0) turnQueue.push(step);
        }
        return;
      }
      beginTurnAnimation(nextSpread, false);
    }

    // --- 2D Canvas Fallback ---
    function renderFallback2D() {
      if (destroyed || !viewportEl) return;
      const leftIdx = currentSpread * 2;
      const rightIdx = currentSpread * 2 + 1;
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
        renderPageCanvas(fallbackCanvases.left, leftIdx, symbols, loadedPageImages[leftIdx]);
      }
      if (fallbackCanvases.right) {
        fallbackCanvases.right.setAttribute('data-fb-page', String(rightIdx));
        renderPageCanvas(fallbackCanvases.right, rightIdx, symbols, loadedPageImages[rightIdx]);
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
      for (let i = 0; i < createdGeos.length; i += 1) { try { createdGeos[i].dispose(); } catch (_) {} }
      for (let i = 0; i < createdMats.length; i += 1) { try { createdMats[i].dispose(); } catch (_) {} }
      for (let i = 0; i < createdTexs.length; i += 1) { try { createdTexs[i].dispose(); } catch (_) {} }
      createdGeos = [];
      createdMats = [];
      createdTexs = [];
      pageTexPool = [];
      turnLeaf = null;
      turnShadowMesh = null;
      turnShadowMat = null;
      frontCoverPivot = null;
      frontCoverMesh = null;
      leftCoverGroup = null;
      leftBlock = null;
      rightBlock = null;
      leftStaticMesh = null;
      rightStaticMesh = null;
      lanternLight = null;
      glintMesh = null;
      glintMat = null;
      scene = null;
      camera = null;
      raycaster = null;
      bookGroup = null;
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

    // Eelkontroll: kui brauser ei anna WebGL-konteksti, ei kutsu THREE.WebGLRenderer-it (see logiks konsooli vea) ja mäng läheb kohe 2D varuvariandile.
    function probeWebGL() {
      try {
        const cv = document.createElement('canvas');
        const gl = cv.getContext('webgl2') || cv.getContext('webgl') || cv.getContext('experimental-webgl');
        if (!gl) return false;
        const ext = gl.getExtension && gl.getExtension('WEBGL_lose_context');
        if (ext && ext.loseContext) ext.loseContext();
        return true;
      } catch (_) {
        return false;
      }
    }

    function initThreeBook() {
      const THREE = window.THREE;
      if (!THREE || !THREE.WebGLRenderer) return false;
      if (!probeWebGL()) return false;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 0.88;
        if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
        else if ('outputEncoding' in renderer && THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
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
          if (phase === 'OPENING') { coverOpening = false; setPhase('PLAYING'); }
          renderFallback2D();
          updateHud();
        };
        renderer.domElement.addEventListener('webglcontextlost', webglContextLostHandler, false);

        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(30, 1.5, 0.1, 40);
        camera.position.set(0, 6.2, 2.0);
        camera.lookAt(0, 0, 0.04);
        raycaster = new THREE.Raycaster();

        // Tasakaalustatud soe raamatukogu valgustus + kursori küünlalatern
        scene.add(new THREE.HemisphereLight(0xfff1dc, 0x3a2416, 0.42));
        const dir = new THREE.DirectionalLight(0xffe7c6, 0.92);
        dir.position.set(4.6, 4.4, 2.8);
        dir.castShadow = true;
        dir.shadow.mapSize.width = 1024;
        dir.shadow.mapSize.height = 1024;
        dir.shadow.radius = 3;
        dir.shadow.bias = -0.0008;
        scene.add(dir);

        lanternLight = new THREE.PointLight(0xffcf78, 0.68, 4.4, 2);
        lanternLight.position.set(0, 0.9, 0.15);
        scene.add(lanternLight);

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

        const coverMat = new THREE.MeshStandardMaterial({ color: 0x4a1a18, roughness: 0.68, metalness: 0.12 });
        const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a038, roughness: 0.36, metalness: 0.68 });
        const blockMat = new THREE.MeshStandardMaterial({ color: 0xdccdb1, roughness: 0.92, metalness: 0.0, emissive: 0x000000 });
        createdMats.push(coverMat, goldMat, blockMat);

        const coverGeo = new THREE.BoxGeometry(pageW + 0.16, 0.11, pageH + 0.2);
        const blockGeo = new THREE.BoxGeometry(pageW, 0.14, pageH);
        const spineGeo = new THREE.CylinderGeometry(0.16, 0.16, pageH + 0.2, 16);
        const cornerGeo = new THREE.BoxGeometry(0.26, 0.125, 0.26);
        createdGeos.push(coverGeo, blockGeo, spineGeo, cornerGeo);

        leftCoverGroup = new THREE.Group();
        const leftCover = new THREE.Mesh(coverGeo, coverMat);
        leftCover.position.set(-(pageW * 0.5 + 0.06), -0.17, 0);
        leftCover.receiveShadow = true;
        leftCoverGroup.add(leftCover);
        [
          [-(pageW + 0.01), -(pageH * 0.5 - 0.03)],
          [-(pageW + 0.01), (pageH * 0.5 - 0.03)]
        ].forEach(function (pt) {
          const cMesh = new THREE.Mesh(cornerGeo, goldMat);
          cMesh.position.set(pt[0], -0.165, pt[1]);
          leftCoverGroup.add(cMesh);
        });
        bookGroup.add(leftCoverGroup);

        const rightCover = new THREE.Mesh(coverGeo, coverMat);
        rightCover.position.set(pageW * 0.5 + 0.06, -0.17, 0);
        rightCover.receiveShadow = true;
        bookGroup.add(rightCover);

        const spine = new THREE.Mesh(spineGeo, coverMat);
        spine.rotation.x = Math.PI * 0.5;
        spine.position.set(0, -0.15, 0);
        bookGroup.add(spine);

        [
          [(pageW + 0.01), -(pageH * 0.5 - 0.03)],
          [(pageW + 0.01), (pageH * 0.5 - 0.03)]
        ].forEach(function (pt) {
          const cMesh = new THREE.Mesh(cornerGeo, goldMat);
          cMesh.position.set(pt[0], -0.165, pt[1]);
          bookGroup.add(cMesh);
        });

        // Dünaamiliselt paksenevad vasak ja parem leheplokk
        leftBlock = new THREE.Mesh(blockGeo, blockMat);
        leftBlock.position.set(-pageW * 0.5, -0.07, 0);
        leftBlock.receiveShadow = true;
        bookGroup.add(leftBlock);

        rightBlock = new THREE.Mesh(blockGeo, blockMat);
        rightBlock.position.set(pageW * 0.5, -0.07, 0);
        rightBlock.receiveShadow = true;
        bookGroup.add(rightBlock);

        // 8-pesaline taaskasutatav LRU CanvasTexture-puhver
        initPageTexPool();

        // 2 seisvat aktiivse lehepaari tasapinda (seotud LRU puhvriga)
        const staticGeo = new THREE.PlaneGeometry(pageW, pageH);
        staticGeo.rotateX(-Math.PI * 0.5);
        createdGeos.push(staticGeo);

        const leftStaticMat = new THREE.MeshStandardMaterial({
          map: pageTexPool[0].tex, roughness: 0.92, metalness: 0.0, emissive: 0x000000,
          polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2
        });
        createdMats.push(leftStaticMat);
        leftStaticMesh = new THREE.Mesh(staticGeo, leftStaticMat);
        leftStaticMesh.position.set(-pageW * 0.5, 0.02, 0);
        leftStaticMesh.receiveShadow = true;
        leftStaticMesh.userData = { side: 'left', pageIdx: 0, canvas: pageTexPool[0].canvas };
        bookGroup.add(leftStaticMesh);

        const rightStaticMat = new THREE.MeshStandardMaterial({
          map: pageTexPool[1].tex, roughness: 0.92, metalness: 0.0, emissive: 0x000000,
          polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2
        });
        createdMats.push(rightStaticMat);
        rightStaticMesh = new THREE.Mesh(staticGeo, rightStaticMat);
        rightStaticMesh.position.set(pageW * 0.5, 0.02, 0);
        rightStaticMesh.receiveShadow = true;
        rightStaticMesh.userData = { side: 'right', pageIdx: 1, canvas: pageTexPool[1].canvas };
        bookGroup.add(rightStaticMesh);

        // Pehme liikuv vari alumisele lehele pööramise ajal
        const shCanvas = document.createElement('canvas');
        shCanvas.width = 128; shCanvas.height = 16;
        const shCtx = shCanvas.getContext('2d');
        const shGrad = shCtx.createLinearGradient(0, 0, 128, 0);
        shGrad.addColorStop(0, 'rgba(20, 10, 4, 0)');
        shGrad.addColorStop(0.5, 'rgba(20, 10, 4, 0.85)');
        shGrad.addColorStop(1, 'rgba(20, 10, 4, 0)');
        shCtx.fillStyle = shGrad;
        shCtx.fillRect(0, 0, 128, 16);
        const shTex = makePageTexture(shCanvas, false);
        const shGeo = new THREE.PlaneGeometry(pageW * 0.86, pageH * 0.98);
        shGeo.rotateX(-Math.PI * 0.5);
        turnShadowMat = new THREE.MeshBasicMaterial({ map: shTex, transparent: true, opacity: 0, depthWrite: false });
        createdGeos.push(shGeo);
        createdMats.push(turnShadowMat);
        turnShadowMesh = new THREE.Mesh(shGeo, turnShadowMat);
        turnShadowMesh.visible = false;
        bookGroup.add(turnShadowMesh);

        // 1 virtualiseeritud painduv 3D-leht: kaks eraldi FrontSide geomeetriat (hing täpselt x = 0, õigetpidi UV)
        const frontGeo = new THREE.PlaneGeometry(pageW, pageH, 24, 4);
        frontGeo.rotateX(-Math.PI * 0.5);
        frontGeo.translate(pageW * 0.5, 0, 0);

        const backGeo = new THREE.PlaneGeometry(pageW, pageH, 24, 4);
        backGeo.rotateX(Math.PI * 0.5);
        backGeo.translate(pageW * 0.5, 0, 0);
        // Pööra tagakülje UV-d ühekordselt nii, et 180° vasakule maandudes on tekst ja pilt 100% õigetpidi
        const bUv = backGeo.attributes.uv;
        for (let ui = 0; ui < bUv.count; ui += 1) {
          bUv.setXY(ui, 1 - bUv.getX(ui), 1 - bUv.getY(ui));
        }
        bUv.needsUpdate = true;
        createdGeos.push(frontGeo, backGeo);

        const frontCanvas = document.createElement('canvas');
        frontCanvas.width = 512; frontCanvas.height = 680;
        const backCanvas = document.createElement('canvas');
        backCanvas.width = 512; backCanvas.height = 680;
        const frontTex = makePageTexture(frontCanvas, false);
        const backTex = makePageTexture(backCanvas, false);
        const frontMat = new THREE.MeshStandardMaterial({ map: frontTex, roughness: 0.92, metalness: 0.0, emissive: 0x000000, side: THREE.FrontSide });
        const backMat = new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.92, metalness: 0.0, emissive: 0x000000, side: THREE.FrontSide });
        createdMats.push(frontMat, backMat);

        const frontMesh = new THREE.Mesh(frontGeo, frontMat);
        frontMesh.castShadow = true; frontMesh.receiveShadow = true; frontMesh.visible = false;
        const backMesh = new THREE.Mesh(backGeo, backMat);
        backMesh.castShadow = true; backMesh.receiveShadow = true; backMesh.visible = false;
        bookGroup.add(frontMesh);
        bookGroup.add(backMesh);

        turnLeaf = {
          pageW: pageW, pageH: pageH,
          frontGeo: frontGeo, backGeo: backGeo,
          frontBasePos: new Float32Array(frontGeo.attributes.position.array),
          backBasePos: new Float32Array(backGeo.attributes.position.array),
          frontMesh: frontMesh, backMesh: backMesh,
          frontCanvas: frontCanvas, backCanvas: backCanvas,
          frontTex: frontTex, backTex: backTex,
          active: false, dir: 1, fromSpread: 0, toSpread: 0, settleTimer: 0,
          angle: 0, targetAngle: 0, hoverLift: 0, targetHoverLift: 0
        };

        // Kinnine 3D esikaas stardis 
        const coverCanvas = document.createElement('canvas');
        coverCanvas.width = 512; coverCanvas.height = 680;
        const cCtx = coverCanvas.getContext('2d');
        const cGrad = cCtx.createLinearGradient(0, 0, 512, 680);
        cGrad.addColorStop(0, '#5a211d'); cGrad.addColorStop(0.5, '#421614'); cGrad.addColorStop(1, '#2b0d0b');
        cCtx.fillStyle = cGrad; cCtx.fillRect(0, 0, 512, 680);
        cCtx.strokeStyle = '#d4a038'; cCtx.lineWidth = 6; cCtx.strokeRect(26, 26, 460, 628);
        cCtx.lineWidth = 2; cCtx.strokeRect(38, 38, 436, 604);
        cCtx.fillStyle = '#f5d06c'; cCtx.textAlign = 'center';
        cCtx.font = 'bold 20px Georgia, serif'; cCtx.fillText(book.coverAuthor, 256, 152);
        cCtx.font = 'bold 54px Georgia, serif'; cCtx.fillText(book.coverTitle, 256, 246, 420);
        cCtx.font = 'italic 28px Georgia, serif'; cCtx.fillText(book.coverSub, 256, 294);
        cCtx.strokeStyle = '#d4a038'; cCtx.lineWidth = 2.5;
        cCtx.beginPath(); cCtx.moveTo(136, 332); cCtx.lineTo(376, 332); cCtx.stroke();
        cCtx.fillStyle = '#e5b84b';
        cCtx.beginPath(); cCtx.arc(256, 428, 48, 0.45, Math.PI * 1.65); cCtx.fill();
        cCtx.font = 'bold 16px Georgia, serif'; cCtx.fillStyle = '#e8c468';
        cCtx.fillText('24 LK • 3D PEITEPILDIRAAMAT', 256, 560);

        const frontCoverTex = makePageTexture(coverCanvas, false);
        const frontCoverTopMat = new THREE.MeshStandardMaterial({ map: frontCoverTex, roughness: 0.52, metalness: 0.24 });
        const frontCoverInnerMat = new THREE.MeshStandardMaterial({ color: 0x3a1814, roughness: 0.85, metalness: 0.05 });
        createdMats.push(frontCoverTopMat, frontCoverInnerMat);

        frontCoverPivot = new THREE.Group();
        frontCoverPivot.position.set(0, 0.085, 0);
        const frontSlab = new THREE.Mesh(coverGeo, [coverMat, coverMat, frontCoverTopMat, frontCoverInnerMat, coverMat, coverMat]);
        frontSlab.position.set(pageW * 0.5 + 0.06, 0.055, 0);
        frontSlab.castShadow = true; frontSlab.receiveShadow = true;
        frontCoverMesh = frontSlab;
        frontCoverPivot.add(frontSlab);
        [[pageW + 0.01, -(pageH * 0.5 - 0.03)], [pageW + 0.01, (pageH * 0.5 - 0.03)]].forEach(function (pt) {
          const fc = new THREE.Mesh(cornerGeo, goldMat);
          fc.position.set(pt[0], 0.058, pt[1]);
          frontCoverPivot.add(fc);
        });
        bookGroup.add(frontCoverPivot);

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
      const aspectFactor = camera.aspect < 1.32 ? (1.34 / Math.max(0.55, camera.aspect)) : 1;
      baseCamPos.x = 0;
      baseCamPos.y = 6.2 * aspectFactor;
      baseCamPos.z = 2.0 * aspectFactor;
      if (zoomState.target === 'none') {
        camCurrentPos.x = baseCamPos.x;
        camCurrentPos.y = baseCamPos.y;
        camCurrentPos.z = baseCamPos.z;
      }
      camera.position.set(camCurrentPos.x, camCurrentPos.y, camCurrentPos.z);
      camera.lookAt(camCurrentLook.x, camCurrentLook.y, camCurrentLook.z);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    }

    function raycastStaticPages(clientX, clientY) {
      if (!useWebGL || !renderer || !camera || !raycaster || !leftStaticMesh || !rightStaticMesh) return null;
      const rect = renderer.domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
      const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera({ x: ndcX, y: ndcY }, camera);
      const hits = raycaster.intersectObjects([leftStaticMesh, rightStaticMesh], false);
      return hits.length ? hits[0] : null;
    }

    function raycastFrontCover(clientX, clientY) {
      if (!useWebGL || !renderer || !camera || !raycaster || !frontCoverMesh || !frontCoverPivot || !frontCoverPivot.visible) return null;
      const rect = renderer.domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
      const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera({ x: ndcX, y: ndcY }, camera);
      const hits = raycaster.intersectObject(frontCoverMesh, false);
      return hits.length ? hits[0] : null;
    }

    function applyCoverOpenProgress(ease) {
      if (!useWebGL || !bookGroup) return;
      const clamped = Math.max(0, Math.min(1, ease));
      coverOpenProgress = clamped;
      if (frontCoverPivot) {
        frontCoverPivot.visible = clamped < 0.995;
        frontCoverPivot.rotation.z = clamped * Math.PI;
        frontCoverPivot.position.y = 0.085 * (1 - clamped) + (-0.115) * clamped;
      }
      bookGroup.position.x = -1.07 * (1 - clamped);
      if (rightStaticMesh) rightStaticMesh.visible = clamped > 0.03;
      const showLeft = clamped > 0.72;
      if (leftCoverGroup) leftCoverGroup.visible = showLeft;
      if (leftBlock) leftBlock.visible = showLeft;
      if (leftStaticMesh) leftStaticMesh.visible = showLeft;
    }

    function tick(ts) {
      if (destroyed || isPanelExiting()) { rafId = null; return; }
      if (document.hidden) { lastTs = ts; rafId = window.requestAnimationFrame(tick); return; }
      const dt = lastTs ? Math.min(0.033, Math.max(0, (ts - lastTs) * 0.001)) : 0.016;
      lastTs = ts;

      // Aus kell/taimer: liigub AINULT olekus PLAYING
      if (phase === 'PLAYING') {
        if (eng) {
          const prevS = Math.floor(elapsedCalmSec);
          const tk = Engine.tick(eng, dt);
          syncFromEngine();
          if (playMode === 'calm') {
            if (Math.floor(elapsedCalmSec) !== prevS) updateTimeVisuals();
          } else {
            updateTimeVisuals();
            if (tk.timedOut) finishGame('timeout');
          }
        } else if (playMode === 'calm') {
          const prevS = Math.floor(elapsedCalmSec);
          elapsedCalmSec += dt;
          if (Math.floor(elapsedCalmSec) !== prevS) updateTimeVisuals();
        } else {
          timeLeft = Math.max(0, timeLeft - dt);
          updateTimeVisuals();
          if (timeLeft <= 0) finishGame('timeout');
        }
      }

      if (scoreRoll.elapsed < scoreRoll.dur) {
        scoreRoll.elapsed = Math.min(scoreRoll.dur, scoreRoll.elapsed + dt);
        const p = scoreRoll.elapsed / scoreRoll.dur;
        displayedScore = scoreRoll.from + (scoreRoll.to - scoreRoll.from) * (1 - Math.pow(1 - p, 3));
        if (scoreEl) scoreEl.textContent = String(Math.round(displayedScore));
      } else if (displayedScore !== score) {
        displayedScore = score;
        if (scoreEl) scoreEl.textContent = String(Math.round(score));
      }

      if (useWebGL && renderer && scene && camera) {
        // Kinnise kaane peen hover-vihje (~4° kergitus kursori all)
        if (phase === 'START' && frontCoverPivot && !coverDrag && !coverOpening && !coverClosing) {
          coverHoverAngle += (coverHoverTarget - coverHoverAngle) * Math.min(1, dt * 8.5);
          frontCoverPivot.rotation.z = coverHoverAngle;
        }

        // Kaane lohistamise pehme sumbumine (raskema kõvakaane tunnetus)
        if (coverDrag && coverDrag.moved && frontCoverPivot) {
          const nextP = coverOpenProgress + (coverDrag.targetProgress - coverOpenProgress) * Math.min(1, dt * 13);
          applyCoverOpenProgress(nextP);
        }

        // Esikaane sujuv täis-avanemine (klõpsust või lohistamise inertsist 0° -> 180°)
        if (coverOpening && frontCoverPivot) {
          coverOpenElapsed += dt;
          const p = Math.min(1, coverOpenElapsed / Math.max(0.28, coverOpenDur));
          const ease = coverOpenStart < 0.05
            ? (p < 0.5 ? (4 * p * p * p) : (1 - Math.pow(-2 * p + 2, 3) / 2))
            : (1 - Math.pow(1 - p, 3));
          applyCoverOpenProgress(coverOpenStart + (1 - coverOpenStart) * ease);
          if (p >= 1) {
            coverOpening = false;
            applyCoverOpenProgress(1);
            setPhase('PLAYING');
            onboardingDone = false;
            onboardingElapsed = 0;
            if (onboardEl) onboardEl.classList.remove('is-hidden');
            startAmbientHearth();
            updateHud();
          }
        } else if (coverClosing && frontCoverPivot) {
          coverOpenElapsed += dt;
          const dur = Math.max(0.32, coverOpenDur || 0.42);
          const p = Math.min(1, coverOpenElapsed / dur);
          const easeIO = p < 0.5 ? (4 * p * p * p) : (1 - Math.pow(-2 * p + 2, 3) / 2);
          applyCoverOpenProgress(coverOpenStart * (1 - easeIO));
          if (p >= 1) {
            coverClosing = false;
            applyCoverOpenProgress(0);
            setPhase('START');
            if (startEl) startEl.hidden = false;
            updateHud();
          }
        }

        // Virtualiseeritud pöörduva lehe sujuv sumbumine lohistamisel + ease-out inerts maandumisel
        if (turnLeaf && turnLeaf.active) {
          if (dragTurn && dragTurn.moved) {
            turnLeaf.angle += (dragTurn.targetAngle - turnLeaf.angle) * Math.min(1, dt * 18);
            applyTurnLeafBend();
          } else {
            const diff = turnLeaf.targetAngle - turnLeaf.angle;
            if (Math.abs(diff) > 0.015) {
              turnLeaf.angle += diff * Math.min(1, dt * 5.6);
              applyTurnLeafBend();
              const frac = turnLeaf.dir > 0 ? (turnLeaf.angle / Math.PI) : (1 - turnLeaf.angle / Math.PI);
              syncBookBlockThickness(turnLeaf.fromSpread + (turnLeaf.toSpread - turnLeaf.fromSpread) * frac);
            } else {
              turnLeaf.angle = turnLeaf.targetAngle;
              finishTurnAnimation();
            }
          }
        }

        // Sujuv Focus Zoom kaamera liikumine (~0.7 s ease-in-out)
        if (zoomState.elapsed < zoomState.dur && zoomState.fromPos && zoomState.toPos) {
          zoomState.elapsed = Math.min(zoomState.dur, zoomState.elapsed + dt);
          const u = zoomState.elapsed / zoomState.dur;
          const easeIO = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
          camCurrentPos.x = zoomState.fromPos.x + (zoomState.toPos.x - zoomState.fromPos.x) * easeIO;
          camCurrentPos.y = zoomState.fromPos.y + (zoomState.toPos.y - zoomState.fromPos.y) * easeIO;
          camCurrentPos.z = zoomState.fromPos.z + (zoomState.toPos.z - zoomState.fromPos.z) * easeIO;
          camCurrentLook.x = zoomState.fromLook.x + (zoomState.toLook.x - zoomState.fromLook.x) * easeIO;
          camCurrentLook.y = zoomState.fromLook.y + (zoomState.toLook.y - zoomState.fromLook.y) * easeIO;
          camCurrentLook.z = zoomState.fromLook.z + (zoomState.toLook.z - zoomState.fromLook.z) * easeIO;
        }

        // Väga rahulik <= ±0.6° kaamera parallaks
        if (!Core.prefersReducedMotion()) {
          const damp = Math.min(1, dt * 2.0);
          smoothParallax.x += (pointerParallax.x - smoothParallax.x) * damp;
          smoothParallax.y += (pointerParallax.y - smoothParallax.y) * damp;
          const pScale = zoomState.target === 'none' ? 1 : 0.45;
          camera.position.set(
            camCurrentPos.x + smoothParallax.x * 0.04 * pScale,
            camCurrentPos.y - smoothParallax.y * 0.02 * pScale,
            camCurrentPos.z + smoothParallax.y * 0.025 * pScale
          );
          camera.lookAt(camCurrentLook.x, camCurrentLook.y, camCurrentLook.z);
        } else {
          camera.position.set(camCurrentPos.x, camCurrentPos.y, camCurrentPos.z);
          camera.lookAt(camCurrentLook.x, camCurrentLook.y, camCurrentLook.z);
        }

        if (turnLeaf && !turnLeaf.active && turnLeaf.settleTimer > 0) {
          turnLeaf.settleTimer = Math.max(0, turnLeaf.settleTimer - dt);
        }

        // Küünla-/laternavalgus, "Soe / Külm" läheduskuma ja peen metallihelk
        glintClock += dt;
        warmthCurrent += (warmthTarget - warmthCurrent) * Math.min(1, dt * 6.5);
        if (lanternLight) {
          const lDamp = Math.min(1, dt * 8.0);
          lanternLight.position.x += (lanternTarget.x - lanternLight.position.x) * lDamp;
          lanternLight.position.y += (lanternTarget.y - lanternLight.position.y) * lDamp;
          lanternLight.position.z += (lanternTarget.z - lanternLight.position.z) * lDamp;
          lanternLight.intensity = 0.66 + warmthCurrent * 0.26 + Math.sin(glintClock * 7.0) * 0.04;
          lanternLight.color.setRGB(1.0, 0.81 - warmthCurrent * 0.08, 0.47 - warmthCurrent * 0.22);
        }
        if (loupeCanvas && !loupeCanvas.hidden) {
          loupeCanvas.classList.toggle('is-warm', warmthCurrent > 0.32);
        }
        if (glintMesh && glintMat) {
          if (glintOpacity > 0.01) {
            glintOpacity = Math.max(0, glintOpacity - dt * 1.9);
            glintMesh.visible = true;
            glintMat.opacity = glintOpacity;
            glintMesh.rotation.y += dt * 4.2;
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

    function startGame(fromProgress) {
      if (destroyed || phase !== 'START') return;
      if (startEl) startEl.hidden = true;
      coverClosing = false;
      coverHoverTarget = 0;
      coverHoverAngle = 0;
      playHardcoverThump(false);
      if (useWebGL && frontCoverPivot && coverOpenProgress < 0.99) {
        setPhase('OPENING');
        coverOpening = true;
        coverOpenStart = typeof fromProgress === 'number' ? Math.max(0, Math.min(0.98, fromProgress)) : coverOpenProgress;
        coverOpenDur = Math.max(0.42, 1.2 * (1 - coverOpenStart));
        coverOpenElapsed = 0;
        updateHud();
        return;
      }
      setPhase('PLAYING');
      onboardingDone = false;
      onboardingElapsed = 0;
      if (onboardEl) onboardEl.classList.remove('is-hidden');
      startAmbientHearth();
      updateHud();
    }

    function forceWin() {
      if (destroyed) return;
      disposeHeroAnim();
      coverOpening = false;
      applyCoverOpenProgress(1);
      symbols.forEach(function (s) { s.found = true; s.visualFound = true; });
      if (eng) {
        Engine.completeAll(eng);
        syncFromEngine();
        setScoreTarget(eng.score);
      } else {
        foundCount = SYMBOLS.length;
        if (score < 1500) setScoreTarget(1500);
      }
      markPageDirty(-1);
      redrawCurrentSpread();
      finishGame('force-win');
    }

    function reset() {
      if (destroyed) return;
      clearTimers();
      disposeHeroAnim();
      stopAmbientHearth();
      dragTurn = null;
      coverDrag = null;
      turnQueue = [];
      setViewportCursor('');
      if (sliderTipEl) sliderTipEl.hidden = true;
      setPhase('START');
      coverOpening = false;
      coverClosing = false;
      coverOpenStart = 0;
      coverOpenElapsed = 0;
      coverHoverAngle = 0;
      coverHoverTarget = 0;
      loupeActive = false;
      zoomState.target = 'none';
      zoomState.elapsed = zoomState.dur;
      camCurrentPos = { x: baseCamPos.x, y: baseCamPos.y, z: baseCamPos.z };
      camCurrentLook = { x: 0, y: 0, z: 0.04 };
      if (turnLeaf) {
        turnLeaf.active = false;
        turnLeaf.frontMesh.visible = false;
        turnLeaf.backMesh.visible = false;
      }
      if (turnShadowMesh) turnShadowMesh.visible = false;
      symbols = assignSymbols();
      foundCount = 0;
      score = 0;
      displayedScore = 0;
      scoreRoll = { from: 0, to: 0, elapsed: 0.32, dur: 0.32 };
      elapsedCalmSec = 0;
      timeLeft = TIMED_SECONDS;
      maxTimeForBar = TIMED_SECONDS;
      currentSpread = 0;
      glintOpacity = 0;
      warmthTarget = 0;
      warmthCurrent = 0;
      onboardingDone = false;
      onboardingElapsed = 0;
      if (startEl) startEl.hidden = false;
      if (winEl) winEl.hidden = true;
      if (missedEl) missedEl.hidden = true;
      if (toastEl) toastEl.hidden = true;
      if (onboardEl) onboardEl.classList.add('is-hidden');
      if (scoreEl) scoreEl.textContent = '0';

      markPageDirty(-1);
      redrawCurrentSpread();
      applyCoverOpenProgress(0);
      updateHud();
      Core.emit(container, 'scorechange', { module: 'book-3d', score: 0, delta: 0 }, opts.onScoreChange);
      rafId = window.requestAnimationFrame(tick);
    }

    function getHitRadius(ev) {
      const isTouch = (ev && ev.pointerType === 'touch') || (window.innerWidth && window.innerWidth <= 768);
      return isTouch ? 0.24 : 0.17;
    }

    function handlePageClickHit(pageIdx, hitU, hitV, worldPoint, clientX, clientY, ev) {
      const info = PAGE_CONTENT[pageIdx] || {};

      // Viimane lehepaar (Herbaarium Lk 23–24): klõps leitud esemel avab 3D-esitluse koos looga
      if (info.type === 'herbarium' && Array.isArray(info.slots)) {
        for (let i = 0; i < info.slots.length; i += 1) {
          const sym = symbols[info.slots[i]];
          if (!sym || !sym.found) continue;
          const slotV = 1 - (224 + i * 150) / 680;
          if (Math.abs(hitV - slotV) <= 0.11 && hitU >= 0.1 && hitU <= 0.9) {
            startHeroCelebration(sym, worldPoint, 0, false, true);
            return;
          }
        }
        return;
      }

      // Peitepildileht: kontrolli peidetud eset
      const sym = getSymbolOnPage(pageIdx);
      if (sym && !sym.found && Math.hypot(hitU - sym.u, hitV - sym.v) <= getHitRadius(ev)) {
        collectSymbol(sym, worldPoint, clientX, clientY);
        return;
      }

      // Topeltklõps suumib lehele sisse/välja
      const now = Date.now();
      const side = pageIdx % 2 === 0 ? 'left' : 'right';
      if (useWebGL && (now - lastClickInfo.time) < 340 && lastClickInfo.side === side) {
        lastClickInfo = { time: 0, side: '' };
        setFocusZoom(zoomState.target === side ? 'none' : side);
        return;
      }
      lastClickInfo = { time: now, side: side };

      // Välisserva klõps keerab lehte (kui ei ole suumitud)
      if (zoomState.target === 'none') {
        if (side === 'right' && hitU > 0.85 && currentSpread < TOTAL_SPREADS - 1) {
          goToSpread(currentSpread + 1);
          return;
        }
        if (side === 'left' && hitU < 0.15 && currentSpread > 0) {
          goToSpread(currentSpread - 1);
          return;
        }
      }

      // Peitepildi kõrvaldetailil klõpsamine -> muhe märkus (ilma karistuseta!)
      if (info.type === 'scene' && hitV >= 0.24 && hitV <= 0.80 && hitU >= 0.14 && hitU <= 0.86) {
        triggerFolkloreReaction(pageIdx, clientX, clientY);
      }
    }

    function onPointerDown(ev) {
      if (destroyed || !useWebGL) return;
      if (ev.button !== undefined && ev.button !== 0) return;
      if (!viewportEl.contains(ev.target)) return;

      // Algolekus saab kasutaja kinnist 3D-esikaant ise lohistada või sellele klõpsata
      if (phase === 'START' && !coverOpening) {
        const coverHit = raycastFrontCover(ev.clientX, ev.clientY);
        if (coverHit) {
          coverClosing = false;
          coverHoverTarget = 0;
          setViewportCursor('grabbing');
          coverDrag = {
            startX: ev.clientX,
            startY: ev.clientY,
            lastX: ev.clientX,
            lastTs: performance.now(),
            velX: 0,
            startProgress: coverOpenProgress,
            targetProgress: coverOpenProgress,
            moved: false,
            pointerId: ev.pointerId
          };
        }
        return;
      }

      if (phase !== 'PLAYING' || isTurnActive()) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const relX = (ev.clientX - rect.left) / Math.max(1, rect.width);

      let onSymbol = false;
      const hit = raycastStaticPages(ev.clientX, ev.clientY);
      if (hit && hit.object && hit.uv) {
        const sym = getSymbolOnPage(hit.object.userData.pageIdx);
        if (sym && !sym.found && Math.hypot(hit.uv.x - sym.u, hit.uv.y - sym.v) <= getHitRadius(ev)) {
          onSymbol = true;
        }
      }

      // Laiendatud ~22% välimine haaramisala (või üldine horisontaalne lohistamine) + kaane sulgemine Lk 1–2 pealt
      const canDragDir = (!onSymbol && zoomState.target === 'none')
        ? ((relX >= 0.5 && currentSpread < TOTAL_SPREADS - 1) ? 1 : (relX < 0.5 ? -1 : 0))
        : 0;

      dragTurn = {
        dir: canDragDir,
        onSymbol: onSymbol,
        startX: ev.clientX,
        startY: ev.clientY,
        lastX: ev.clientX,
        lastTs: performance.now(),
        velX: 0,
        targetAngle: canDragDir > 0 ? 0 : Math.PI,
        moved: false,
        pointerId: ev.pointerId
      };
    }

    function onPointerMove(ev) {
      if (destroyed) return;
      if (!useWebGL) {
        if (loupeActive && phase === 'PLAYING') {
          const fbCvs = ev.target && ev.target.closest ? ev.target.closest('.pm-b3d-fb-canvas') : null;
          if (fbCvs) {
            const r = fbCvs.getBoundingClientRect();
            if (r.width && r.height) {
              updateLoupeAt(fbCvs, Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)), Math.max(0, Math.min(1, 1 - (ev.clientY - r.top) / r.height)), ev.clientX, ev.clientY, ev.pointerType === 'touch');
            }
          } else hideLoupe();
        }
        return;
      }
      if (!renderer) return;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width && rect.height) {
        pointerParallax.x = Math.max(-1, Math.min(1, ((ev.clientX - rect.left) / rect.width - 0.5) * 2));
        pointerParallax.y = Math.max(-1, Math.min(1, ((ev.clientY - rect.top) / rect.height - 0.5) * 2));
      }

      if (coverDrag && ev.pointerId === coverDrag.pointerId) {
        const now = performance.now();
        const dtMs = Math.max(8, now - coverDrag.lastTs);
        coverDrag.velX = ((ev.clientX - coverDrag.lastX) / dtMs) * 1000;
        coverDrag.lastX = ev.clientX;
        coverDrag.lastTs = now;
        const dx = ev.clientX - coverDrag.startX;
        if (!coverDrag.moved && Math.abs(dx) > 8) {
          coverDrag.moved = true;
          if (startEl) startEl.hidden = true;
        }
        if (coverDrag.moved) {
          const span = Math.max(150, rect.width * 0.44);
          coverDrag.targetProgress = Math.max(0, Math.min(1, coverDrag.startProgress - dx / span));
        }
        return;
      }

      if (phase === 'START' && !coverOpening && !coverClosing) {
        const inside = ev.clientX >= rect.left && ev.clientX <= rect.right && ev.clientY >= rect.top && ev.clientY <= rect.bottom;
        const overCover = inside && Boolean(raycastFrontCover(ev.clientX, ev.clientY));
        coverHoverTarget = overCover ? 0.075 : 0;
        setViewportCursor(overCover ? 'grab' : '');
        return;
      }

      if (dragTurn && ev.pointerId === dragTurn.pointerId) {
        const now = performance.now();
        const dtMs = Math.max(8, now - dragTurn.lastTs);
        dragTurn.velX = ((ev.clientX - dragTurn.lastX) / dtMs) * 1000;
        dragTurn.lastX = ev.clientX;
        dragTurn.lastTs = now;
        const dx = ev.clientX - dragTurn.startX;
        if (!dragTurn.moved && dragTurn.dir !== 0 && Math.abs(dx) > 10) {
          // Lk 1–2 vasakult paremale lohistamine sulgeb esikaane tagasi
          if (dragTurn.dir < 0 && currentSpread === 0) {
            if (dx > 12) {
              dragTurn = null;
              closeCoverToStart();
            }
            return;
          }
          dragTurn.moved = true;
          setViewportCursor('grabbing');
          beginTurnAnimation(currentSpread + dragTurn.dir, true);
        }
        if (dragTurn.moved && turnLeaf && turnLeaf.active) {
          const span = Math.max(140, rect.width * 0.45);
          const baseAng = dragTurn.dir > 0 ? 0 : Math.PI;
          dragTurn.targetAngle = Math.max(0, Math.min(Math.PI, baseAng - (dx / span) * Math.PI));
        }
        return;
      }

      if (phase === 'PLAYING' && !isTurnActive()) {
        const inside = ev.clientX >= rect.left && ev.clientX <= rect.right && ev.clientY >= rect.top && ev.clientY <= rect.bottom;
        if (inside) {
          const hit = raycastStaticPages(ev.clientX, ev.clientY);
          if (hit && hit.point) {
            lanternTarget.x = hit.point.x;
            lanternTarget.y = hit.point.y + 0.62;
            lanternTarget.z = hit.point.z + 0.12;
            if (hit.object && hit.uv) {
              const pIdx = hit.object.userData.pageIdx;
              const side = hit.object.userData.side;
              const info = PAGE_CONTENT[pIdx] || {};
              const onOuterEdge = zoomState.target === 'none' && (
                (side === 'right' && hit.uv.x > 0.78 && currentSpread < TOTAL_SPREADS - 1) ||
                (side === 'left' && hit.uv.x < 0.22)
              );
              if (loupeActive) {
                setViewportCursor('search');
                updateLoupeAt(getActivePageCanvas(pIdx), hit.uv.x, hit.uv.y, ev.clientX, ev.clientY, ev.pointerType === 'touch');
              } else {
                hideLoupe();
                if (onOuterEdge) setViewportCursor('grab');
                else if (info.type === 'scene') setViewportCursor('search');
                else setViewportCursor('pointer');
              }
              const sym = getSymbolOnPage(pIdx);
              if (sym && !sym.found) {
                const dist = Math.hypot(hit.uv.x - sym.u, hit.uv.y - sym.v);
                warmthTarget = Math.max(0, Math.min(1, 1 - dist / 0.36));
                if (dist <= 0.18 && glintMesh) {
                  glintMesh.position.set(hit.point.x, hit.point.y + 0.06, hit.point.z);
                  glintOpacity = Math.max(glintOpacity, 0.72);
                }
              } else {
                warmthTarget = 0;
              }
            }
          } else {
            hideLoupe();
            setViewportCursor('');
            warmthTarget = 0;
          }
        } else {
          hideLoupe();
          setViewportCursor('');
          warmthTarget = 0;
          lanternTarget.x = 0; lanternTarget.y = 0.9; lanternTarget.z = 0.15;
        }
      } else {
        hideLoupe();
        warmthTarget = 0;
      }
    }

    function onPointerUp(ev) {
      if (coverDrag && ev.pointerId === coverDrag.pointerId) {
        const cState = coverDrag;
        coverDrag = null;
        setViewportCursor('');
        const moveDist = Math.hypot(ev.clientX - cState.startX, ev.clientY - cState.startY);
        const fastFlick = cState.velX < -420 && coverOpenProgress >= 0.15;
        if (!cState.moved && moveDist < 8) {
          startGame(0);
        } else if (coverOpenProgress > 0.30 || fastFlick) {
          startGame(coverOpenProgress);
        } else {
          coverClosing = true;
          coverOpenStart = coverOpenProgress;
          coverOpenDur = 0.38;
          coverOpenElapsed = 0;
          playHardcoverThump(true);
          if (startEl) startEl.hidden = false;
        }
        return;
      }

      if (!dragTurn || ev.pointerId !== dragTurn.pointerId) return;
      const dtState = dragTurn;
      dragTurn = null;
      setViewportCursor('');

      if (dtState.moved && turnLeaf && turnLeaf.active) {
        const prog = dtState.dir > 0 ? (turnLeaf.angle / Math.PI) : (1 - turnLeaf.angle / Math.PI);
        const flickInDir = (dtState.dir > 0 && dtState.velX < -420) || (dtState.dir < 0 && dtState.velX > 420);
        const crossed = prog >= 0.35 || (flickInDir && prog >= 0.15);
        if (crossed) {
          turnLeaf.targetAngle = dtState.dir > 0 ? Math.PI : 0;
          if (flickInDir) playPageRustle(1.45);
        } else {
          turnLeaf.toSpread = turnLeaf.fromSpread;
          turnLeaf.targetAngle = dtState.dir > 0 ? 0 : Math.PI;
        }
        return;
      }

      if (phase !== 'PLAYING' || isTurnActive()) return;
      if (Math.hypot(ev.clientX - dtState.startX, ev.clientY - dtState.startY) >= 8) return;

      const hit = raycastStaticPages(ev.clientX, ev.clientY);
      if (hit && hit.object && hit.uv) {
        handlePageClickHit(hit.object.userData.pageIdx, hit.uv.x, hit.uv.y, hit.point, ev.clientX, ev.clientY, ev);
      }
    }

    function onWindowBlur() {
      if (coverDrag) {
        coverDrag = null;
        if (coverOpenProgress > 0.30) startGame(coverOpenProgress);
        else { coverClosing = true; coverOpenStart = coverOpenProgress; coverOpenElapsed = 0; if (startEl) startEl.hidden = false; }
      }
      if (dragTurn) {
        dragTurn = null;
        if (turnLeaf && turnLeaf.active) {
          turnLeaf.toSpread = turnLeaf.fromSpread;
          turnLeaf.targetAngle = turnLeaf.dir > 0 ? 0 : Math.PI;
        }
      }
      hideLoupe();
    }

    function onKeyDown(ev) {
      if (destroyed || phase !== 'PLAYING') return;
      const tag = ev.target && ev.target.tagName ? ev.target.tagName.toUpperCase() : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (ev.key === 'ArrowLeft') { ev.preventDefault(); goToSpread(currentSpread - 1); }
      else if (ev.key === 'ArrowRight') { ev.preventDefault(); goToSpread(currentSpread + 1); }
      else if (ev.key === 'Escape') {
        if (zoomState.target !== 'none') setFocusZoom('none');
        if (loupeActive) { loupeActive = false; hideLoupe(); updateHud(); }
      }
    }

    function onRootClick(ev) {
      if (destroyed) return;
      const modeBtn = ev.target.closest('[data-b3d-mode]');
      if (modeBtn && phase === 'START') {
        playMode = modeBtn.getAttribute('data-b3d-mode') === 'timed' ? 'timed' : 'calm';
        if (eng) Engine.setMode(eng, playMode);
        rootEl.querySelectorAll('[data-b3d-mode]').forEach(function (b) {
          const active = b.getAttribute('data-b3d-mode') === playMode;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        updateTimeVisuals();
        return;
      }
      if (ev.target.closest('[data-b3d-start-btn]')) { startGame(); return; }
      if (ev.target.closest('[data-b3d-zoom]')) {
        if (phase === 'PLAYING') {
          setFocusZoom(zoomState.target === 'none' ? 'right' : (zoomState.target === 'right' ? 'left' : 'none'));
        }
        return;
      }
      if (ev.target.closest('[data-b3d-loupe]')) {
        loupeActive = !loupeActive;
        if (!loupeActive) hideLoupe();
        updateHud();
        return;
      }
      const bmBtn = ev.target.closest('[data-b3d-bm]');
      if (bmBtn) {
        goToSpread(Number(bmBtn.getAttribute('data-b3d-bm')));
        return;
      }
      if (ev.target.closest('[data-b3d-read-more]')) {
        finishGame('read-more');
        return;
      }
      const fbCvs = !useWebGL && ev.target.closest ? ev.target.closest('.pm-b3d-fb-canvas') : null;
      if (fbCvs && phase === 'START') {
        startGame(0);
        return;
      }
      if (fbCvs && phase === 'PLAYING') {
        const r = fbCvs.getBoundingClientRect();
        if (r.width && r.height) {
          const hu = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
          const hv = Math.max(0, Math.min(1, 1 - (ev.clientY - r.top) / r.height));
          handlePageClickHit(Number(fbCvs.getAttribute('data-fb-page')), hu, hv, null, ev.clientX, ev.clientY, ev);
        }
        return;
      }
      if (ev.target.closest('[data-b3d-hint]')) { triggerHint(); return; }
      if (ev.target.closest('[data-b3d-mute]')) {
        isMuted = !isMuted;
        if (isMuted) closeAudio();
        else if (phase === 'PLAYING') startAmbientHearth();
        updateHud();
        return;
      }
      const bookCta = ev.target.closest('[data-b3d-book-cta]');
      if (bookCta) {
        Core.emit(container, 'cta', { module: 'book-3d', symbolId: bookCta.getAttribute('data-b3d-book-cta') }, opts.onCta);
        return;
      }
      if (ev.target.closest('[data-b3d-prev]')) { goToSpread(currentSpread - 1); return; }
      if (ev.target.closest('[data-b3d-next]')) { goToSpread(currentSpread + 1); return; }
      if (ev.target.closest('[data-b3d-restart]')) { reset(); return; }
      if (ev.target.closest('[data-b3d-continue]')) {
        setPhase('DATA_CAPTURE');
        if (eng) Engine.markCaptured(eng);
        const payload = buildResultPayload();
        Core.emit(container, 'submit', payload, opts.onSubmit);
        if (typeof opts.onContinue === 'function') { try { opts.onContinue(payload); } catch (_) {} }
      }
    }

    function onWheel(ev) {
      if (destroyed) return;
      if (Math.abs(ev.deltaY) < 10) return;
      const now = performance.now();
      if (now - lastWheelTs < 280) { ev.preventDefault(); return; }
      lastWheelTs = now;
      ev.preventDefault();
      if (zoomState.target !== 'none') {
        setFocusZoom('none');
        return;
      }
      if (phase === 'START' && ev.deltaY > 0) {
        startGame(0);
        return;
      }
      if (phase === 'PLAYING') {
        if (ev.deltaY > 0) goToSpread(currentSpread + 1);
        else goToSpread(currentSpread - 1);
      }
    }

    function onSliderLiveInput() {
      if (!sliderEl || !sliderTipEl || phase !== 'PLAYING') return;
      const sp = Number(sliderEl.value);
      const lPg = sp * 2 + 1;
      const rPg = lPg + 1;
      const ch = sp === TOTAL_SPREADS - 1 ? 'Leidude kogu' : getChapterForPage(sp * 2);
      sliderTipEl.textContent = ch + ' • Lk ' + lPg + '–' + rPg;
      sliderTipEl.hidden = false;
    }

    function onSliderInput() {
      if (sliderTipEl) sliderTipEl.hidden = true;
      if (!sliderEl || phase !== 'PLAYING') return;
      goToSpread(Number(sliderEl.value));
    }

    useWebGL = initThreeBook();
    initOptionalPageImages();

    rootEl.addEventListener('click', onRootClick);
    if (sliderEl) {
      sliderEl.addEventListener('input', onSliderLiveInput);
      sliderEl.addEventListener('change', onSliderInput);
    }
    viewportEl.addEventListener('pointerdown', onPointerDown);
    viewportEl.addEventListener('wheel', onWheel, { passive: false });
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
        if (resizeObs) { try { resizeObs.disconnect(); } catch (_) {} resizeObs = null; }
        if (panelExitObs) { try { panelExitObs.disconnect(); } catch (_) {} panelExitObs = null; }
        rootEl.removeEventListener('click', onRootClick);
        if (sliderEl) {
          sliderEl.removeEventListener('input', onSliderLiveInput);
          sliderEl.removeEventListener('change', onSliderInput);
        }
        viewportEl.removeEventListener('pointerdown', onPointerDown);
        viewportEl.removeEventListener('wheel', onWheel);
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
