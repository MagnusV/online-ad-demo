/* Angry Kremlinsi kest: avaekraan, tasemed, HUD, paus, lõpuaken, seaded ja statistika. Käivitab mootori.
 * Vajab: Matter, Sling, SlingAudio, SLING_LEVELS. Valikuline: window.SLING_SHELL = { sprites: {}, sounds: {}, characters: {} }.
 *
 * Seaded tulevad lingi osast s= (sama kuju nagu demo seadete paneeli spetsifikatsioonis):
 *   s=võti~väärtus;võti~väärtus   ainult vaikeväärtusest erinevad, tundmatu võti ja vigane väärtus jäetakse vahele.
 * Skeem on window.SLING_SETTINGS (ja window.GAME_SETTINGS.sling, kui demo kest selle loob).
 *
 * Statistika on selles brauseris (localStorage). Iga sündmus läheb ka lehele, kuhu mäng on paigutatud:
 *   parent.postMessage({ source: 'angry-kremlins', type, data }, '*') ja window sündmus 'sling:event'.
 */
(function () {
  // mooduli juurkaust selle skripti aadressi järgi (töötab nii eraldi lehel kui ka demo mangud/ lehel)
  var BASE = ((document.currentScript && document.currentScript.src) || '').replace(/js\/sling-shell\.js.*$/, '');
  // Kuulide tegelased (img/char-<kuul>.webp): iga olek üks rida, kaader 256, tegelase ring on 1/1.6 kaadrist
  function charsFor() {
    var A = function (rows) { var o = {}; Object.keys(rows).forEach(function (st) { o[st] = { row: rows[st], frames: 1 }; }); return o; };
    var f = function (n) { return { sheet: BASE + 'img/foe-' + n + '.webp', size: 256, scale: 1.6, anims: A({ idle: 0, scared: 1, hit: 2, hurt: 2, ko: 3 }) }; };
    var c = function (k, rows) { return { sheet: BASE + 'img/char-' + k + '.webp', size: 256, scale: 1.6, anims: A(rows) }; };
    return {
      'projectile:heavy': c('heavy', { idle: 0, aim: 1, fly: 2, hit: 3, dizzy: 4 }),   // traktorist
      'projectile:basic': c('basic', { idle: 0, aim: 1, fly: 2, hit: 3, dizzy: 4 }),   // NAFO
      'projectile:split': c('split', { idle: 0, aim: 0, fly: 1, hit: 2, dizzy: 2 }),   // päevalilleseeme
      'projectile:bomb': c('bomb', { idle: 0, aim: 1, fly: 1, hit: 2, dizzy: 2 }),     // bavovna
      // roosa flamingo (Krimmi silla meemid 2026), keha pall kaadri keskel, kaader suurem, et leek mahuks
      'projectile:boost': { sheet: BASE + 'img/char-boost.webp', size: 416, scale: 2.667, anims: A({ idle: 0, aim: 1, fly: 2, boost: 3, hit: 4, dizzy: 4 }) },
      // vastased (img/foe-1..6.webp, Magnus Vulpi karikatuurid): ootel, hirmul, pekstud, KO
      'target:foe-1': f(1),
      'target:foe-2': f(2), 'target:foe-3': f(3), 'target:foe-4': f(4), 'target:foe-5': f(5), 'target:foe-6': f(6),
      'target:foe-7': f(7), 'target:foe-8': f(8),   // Schröder, Seagal
      'target:foe-9': f(9)   // sõdur (peakate vahetub riggis)
    };
  }
  // Potjomkini papp: silt ja maalitud müür, kolm olekut (terve, mõranenud, pikali)
  function propsArt(o) {
    if (o.stone) o.concrete = { tex: o.stone.tex, frame: o.stone.frame, shards: o.stone.shards, cracks: o.stone.cracks };
    ['sign', 'facade'].forEach(function (m) { o[m] = { states: [BASE + 'img/' + m + '-0.webp', BASE + 'img/' + m + '-1.webp'], fallen: BASE + 'img/' + m + '-fallen.webp' }; });
    return o;
  }
  function artFor(mats) {
    var o = {};
    mats.forEach(function (m) { o[m] = { tex: BASE + 'img/' + m + '-tex.webp', frame: BASE + 'img/' + m + '-frame.webp', shards: BASE + 'img/' + m + '-shards.webp', cracks: [1, 2, 3].map(function (i) { return BASE + 'img/' + m + '-crack-' + i + '.webp'; }) }; });
    return o;
  }
  var SETTINGS = [
    { key: 'title', label: 'Pealkiri', type: 'text', max: 26, def: 'Angry Kremlins' },
    { key: 'subtitle', label: 'Avaekraani tekst', type: 'text', max: 60, def: 'Tõmba ragulkat, lase lahti ja lõhu kindlus.' },
    { key: 'winText', label: 'Võidu tekst', type: 'text', max: 30, def: 'Tase läbitud' },
    { key: 'gravity', label: 'Gravitatsioon', type: 'range', min: 0.4, max: 1.2, step: 0.1, def: 0.7 },
    { key: 'damage', label: 'Purunemise tugevus', type: 'range', min: 0.5, max: 2, step: 0.1, def: 1 },
    { key: 'extraShots', label: 'Lisakuule igal tasemel', type: 'range', min: 0, max: 3, step: 1, def: 0 },
    { key: 'aim', label: 'Sihtimisjoon', type: 'select', options: [['pikk', 'Pikk'], ['luhike', 'Lühike'], ['puudub', 'Puudub']], def: 'pikk' },
    { key: 'allLevels', label: 'Kõik tasemed kohe lahti', type: 'select', options: [['ei', 'Ei'], ['jah', 'Jah']], def: 'ei' },
    { key: 'quips', label: 'Kõnemullid ja uudised', type: 'select', options: [['jah', 'Jah'], ['ei', 'Ei']], def: 'jah' },
    { key: 'tips', label: 'Uute asjade tutvustus', type: 'select', options: [['jah', 'Jah'], ['ei', 'Ei']], def: 'jah' }
  ];
  window.SLING_SETTINGS = SETTINGS;

  // Satiirikiht: vaenlaste vabandused, telerite pealkirjad, valjuhääldi hüüded, riigitelevisiooni pealkiri lõpus
  var QUIPS = {
    target: ['See oli provokatsioon!', 'Hea tahte žest!', 'Kõik on plaanipärane!', 'Meid pole siin!', 'Lääs on süüdi!', 'See on lavastus!', 'Strateegiline taandumine!', 'Me ei alustanud!', 'Puhas juhus!', 'Rünnak oli kaitse!'],
    tv: ['sild on täiesti terve', 'kõik on plaanipärane', 'vastane põgeneb', 'kahjusid pole', 'rubla on tugevam kui kunagi varem', 'lääs on lagunemas', 'rahvas toetab ühtselt', 'operatsioon kulgeb graafikus'],
    speaker: ['PLAANIPÄRANE!', 'ÄRGE USKUGE OMA SILMI!', 'KÕIK ON KORRAS!', 'VAENLANE ON MEIE SEES!']
  };
  var HEADLINES = {
    won: ['Riigitelevisioon: hea tahte žest, väed liiguvad mujale', 'Riigitelevisioon: kindlus lammutati plaanipäraselt', 'Riigitelevisioon: strateegiline ümberpaiknemine õnnestus', 'Riigitelevisioon: kahjusid pole, hooned olid niigi vanad'],
    lost: ['Riigitelevisioon: suur võit, provokatsioon tõrjutud', 'Riigitelevisioon: vastase kuulid said otsa, nagu ennustatud', 'Riigitelevisioon: kindlus seisab, nagu alati']
  };
  // Uute asjade tutvustus: esimest korda tasemel ette tulles
  // meie tegelased: tutvustatakse esimesel tasemel, kus nad kuulide reas on (pilt = lehe esimene kaader)
  var CHAR_TIPS = {
    basic: ['NAFO', 'Puuduta lennu ajal: kogub löögijõu ja järgmine tabamus teeb suure BONK lööklaine. Ilma puudutuseta teeb väikese. Kivi taha lööklaine hästi ei ulatu.', 'basic'],
    split: ['Päevalilleseeme', 'Puuduta lennu ajal: jaguneb kolmeks. Parim klaasi vastu, okastraadist läheb läbi.', 'split'],
    boost: ['Flamingo', 'Puuduta lennu ajal: muneb. Muna kukub otse alla ja plahvatab, flamingo ise sööstab edasi. Tugev puidu vastu.', 'boost', 1],
    heavy: ['Traktorist', 'Raske nagu traktor, mis tanki koju vedas. Lõhub kivi, tellist ja betooni. Oskust pole vaja.', 'heavy'],
    bomb: ['Bavovna', 'Puuduta lennu ajal või lase tal millegi vastu minna: plahvatab ja lõhub kõike ümberringi. Kivi ja betooni taga on vastane osaliselt varjus.', 'bomb']
  };
  // lõpukaardi vihje tasemetel, kus võtmetegelane on vajalik (0-põhine indeks, robot kontrollib tools/design.mjs)
  var KEY_HINTS = {
    2: 'Päevalilleseeme jaguneb kolmeks ja lõhub klaasi kõige paremini.',
    3: 'Flamingo muna kukub otse puitkatusele. Puuduta flamingot maja kohal.',
    4: 'Kivipunkri lõhub Traktorist. NAFO lööklaine kivi taha ei ulatu.',
    5: 'Bavovna plahvatab augus ja tabab kivikatuse all peitujat.',
    19: 'Lase Traktorist kõigepealt kivilinnuse pihta, siis on pommil vaba tee.',
    21: 'Puurid ja kivi lõhub Traktorist. Hoia teda kõige tugevama koha jaoks.',
    23: 'Punkri betooni lõhub ainult Traktorist. Teised tegelased puhastavad ümbruse.'
  };
  // peatükid: algus (0-põhine), nimi ja avakaardi tekst (riigiuudiste toonis satiir)
  var CHAPTERS = [
    { at: 0, name: 'Kremli müür', text: 'Pressisekretär teatab: müür on terve, kõik on kontrolli all. Meie tegelased on teist arvamust.' },
    { at: 7, name: 'Punane väljak', text: 'Kivilinnused, lõhkekastid ja suur kindlus. Väljakul ootab keegi, kes ei pea kunagi minema.' },
    { at: 13, name: 'Kuplite linn', text: 'Katused, kuplid ja hõljuvad saared. Siin elavad sõbrad välismaalt.' },
    { at: 20, name: 'Propagandamasin', text: 'Telerid, valjuhääldid ja punker. Iga uudis on hea uudis, kuni ekraan puruneb.' }
  ];
  function chapterOf(i) { var c = 0; CHAPTERS.forEach(function (ch, k) { if (i >= ch.at) c = k; }); return c; }
  var TIPS = {
    terrain: ['Maastik', 'Künkad ja saared ei liigu. Sihi üle nende või kasuta nõlva.'],
    circle: ['Rahn', 'Veereb. Lükka see liikuma ja see teeb töö sinu eest.'],
    tnt: ['Lõhkekast', 'Plahvatab purunedes ja paneb lähedased kastid kaasa plahvatama.'],
    tv: ['Teler', 'Annab lähedal olevatele vaenlastele kilbi ja lükkab kuuli kõrvale. Lõhu ekraan, siis kilp kaob.'],
    cage: ['Puur', 'Kuul lendab läbi, aga kaotab poole kiirusest. Traktorist kaotab vähem.'],
    sign: ['Papist silt', 'Ainult papp. Kuul lendab läbi, punkte annab vähe.'],
    facade: ['Maalitud müür', 'Näeb välja nagu tellis, aga on vineer. Kaks tabamust ja pikali.'],
    concrete: ['Punker', 'Betoon. Ainult traktorist ja bavovna teevad sellele midagi.'],
    brick: ['Tellis', 'Tugevam kui puit, nõrgem kui kivi. Traktorist lõhub selle kõige paremini.'],
    wire: ['Okastraat', 'Pidurdab kuuli ja kallutab selle alla. Seeme ja bavovna lähevad takistamata läbi.'],
    speaker: ['Valjuhääldi', 'Propagandalaine lükkab kuuli eemale. Võta see esimesena maha.'],
    tough: ['Kindral', 'Medalid kaitsevad. Vajab mitu tabamust.'],
    soldier: ['Sõdur', 'Väike ja nõrk, kukub ühest tabamusest. Ülemused peidavad end tema taha.']
  };
  if (window.GAME_SETTINGS) window.GAME_SETTINGS.sling = SETTINGS;

  // lingi osa s= -> puhastatud seaded
  function readSettings(str) {
    var out = {};
    SETTINGS.forEach(function (f) { out[f.key] = f.def; });
    (str || '').split(';').forEach(function (pair) {
      var i = pair.indexOf('~'); if (i < 1) return;
      var k = pair.slice(0, i), v = pair.slice(i + 1), f = SETTINGS.filter(function (x) { return x.key === k; })[0];
      if (!f) return;
      if (f.type === 'range') { var n = parseFloat(v); if (!isFinite(n)) return; out[k] = Math.max(f.min, Math.min(f.max, Math.round(n / f.step) * f.step)); out[k] = +out[k].toFixed(2); }
      else if (f.type === 'select') { if (f.options.some(function (o) { return o[0] === v; })) out[k] = v; }
      else out[k] = v.replace(/[~;]/g, '').slice(0, f.max);
    });
    return out;
  }
  function writeSettings(set) {
    return SETTINGS.filter(function (f) { return set[f.key] !== f.def; })
      .map(function (f) { return f.key + '~' + String(set[f.key]).replace(/[~;]/g, ''); }).join(';');
  }
  window.SlingSettings = { read: readSettings, write: writeSettings, schema: SETTINGS };

  document.addEventListener('DOMContentLoaded', function () {
    document.body.insertAdjacentHTML('afterbegin',
      '<div id="game"></div>' +
      '<div id="hud"><button id="pauseB" aria-label="Paus">❚❚</button><div class="box"><span id="lvlName"></span><span id="shots"></span></div><span class="sp"></span><div class="box" id="score">0</div></div>' +
      '<div id="hint"></div>' +
      '<div class="screen on" id="title"><div class="card"><h1 id="ttl"></h1><p id="sub"></p><p class="rot">Laiemalt on parem: pööra telefon.</p>' +
        '<div class="acts"><button class="main" id="startB">Mängi</button></div>' +
        '<div class="acts"><button id="setB">Seaded</button><button id="statB">Statistika</button><button id="muteB" aria-label="Heli">🔊</button></div></div></div>' +
      '<div class="screen" id="select"><div class="card"><h2>Vali tase</h2><p id="totalStars"></p><div id="levels"></div><div class="acts"><button id="backTitle">Tagasi</button></div></div></div>' +
      '<div class="screen" id="pause"><div class="card"><h2>Paus</h2><div class="acts" style="flex-direction:column">' +
        '<button class="main" id="resumeB">Jätka</button><button id="restartB">Alusta tase uuesti</button><button id="toSelect1">Tasemed</button><button id="muteB2">Heli</button></div></div></div>' +
      '<div id="tip" role="dialog" aria-live="polite"><i id="tipI"></i><b id="tipT"></b><p id="tipX"></p><button class="main" id="tipB">Selge</button></div>' +
      '<div class="screen" id="end"><div class="card"><p class="news" id="endN"></p><h2 id="endT"></h2><div class="stars" id="endStars"><span>★</span><span>★</span><span>★</span></div><p id="endS"></p><p class="endH" id="endH"></p><dl class="tally" id="tally"></dl>' +
        '<div class="acts"><button id="toSelect2">Tasemed</button><button id="againB">Uuesti</button><button class="main" id="nextB">Järgmine</button></div></div></div>' +
      '<div class="screen" id="settings"><div class="card"><h2>Seaded</h2><p class="note">Muuda mängu oma maitse järgi. Seaded lähevad lingi sisse, nii et sama mängu saab sõbrale saata.</p>' +
        '<div id="setFields"></div><p class="note" id="setMsg" role="status"></p>' +
        '<div class="acts"><button id="setReset">Taasta algne</button><button id="setCopy">Kopeeri link</button><button class="main" id="setDone">Valmis</button></div></div></div>' +
      '<div class="screen" id="stats"><div class="card"><h2>Statistika</h2><p class="note">Selle brauseri andmed, kuhugi ei saadeta.</p>' +
        '<dl class="tally" id="statSum"></dl><table class="lvtab" id="statLv"></table>' +
        '<div class="acts"><button id="statReset">Nulli</button><button class="main" id="statDone">Tagasi</button></div></div></div>');

    var CFG = window.SLING_SHELL || {};
    var $ = function (id) { return document.getElementById(id); };
    var BASE_LEVELS = window.SLING_LEVELS;
    var q = new URLSearchParams(location.search);
    var set = readSettings(q.get('s'));
    var direct = q.get('tase') ? Math.max(0, Math.min(BASE_LEVELS.length - 1, +q.get('tase') - 1)) : null;
    var hintShown = {}, api = null, curLevel = 0, startPending = null;
    var audio = SlingAudio.create({ sounds: CFG.sounds || {} });

    /* ---------- statistika ---------- */
    var SKEY = 'angry-kremlins:stats', stats;
    function blankStats() { return { starts: 0, wins: 0, losses: 0, shots: 0, abilities: 0, timeMs: 0, lv: {} }; }
    try { stats = JSON.parse(localStorage.getItem(SKEY)) || blankStats(); } catch (e) { stats = blankStats(); }
    var saveT = 0;
    function saveStats() { clearTimeout(saveT); saveT = setTimeout(function () { try { localStorage.setItem(SKEY, JSON.stringify(stats)); } catch (e) {} }, 300); }
    function lv(i) { return stats.lv[i] || (stats.lv[i] = { starts: 0, wins: 0, losses: 0, best: 0 }); }
    function report(type, data) {
      try { if (window.parent !== window) window.parent.postMessage({ source: 'angry-kremlins', type: type, data: data }, '*'); } catch (e) {}
      try { window.dispatchEvent(new CustomEvent('sling:event', { detail: { type: type, data: data } })); } catch (e) {}
    }

    /* ---------- mootor seadetega ---------- */
    function levelsWithSettings() {
      var n = set.extraShots;
      return BASE_LEVELS.map(function (l) { if (!n) return l; var c = JSON.parse(JSON.stringify(l)); for (var i = 0; i < n; i++) c.shots.push('basic'); return c; });
    }
    function config() {
      // gravitatsiooni muutes muudame ka jõudu nii, et kaugus jääb samaks (tasemed jäävad läbitavaks)
      var D = Sling.DEFAULTS, k = Math.sqrt(set.gravity / D.gravity);
      return { foeTough: CFG.characters && Object.keys(CFG.characters).length ? null : 'foe-3', foeOrder: CFG.characters && Object.keys(CFG.characters).length ? null : ['foe-5', 'foe-6', 'foe-3', 'foe-1', 'foe-2', 'foe-4', 'foe-7', 'foe-8'], gravity: set.gravity, worldGravity: set.gravity * D.worldGravity / D.gravity, power: D.power * k, damageK: D.damageK * set.damage, aimDots: { pikk: 12, luhike: 5, puudub: 0 }[set.aim] };
    }
    function mountGame(level) {
      if (api) api.destroy();
      api = Sling.mount($('game'), {
        levels: levelsWithSettings(), level: level, audio: audio, config: config(),
        storageKey: 'angry-kremlins:best', intro: q.get('intro') !== '0', quips: set.quips === 'ei' ? null : QUIPS,
        sprites: CFG.sprites || {}, characters: CFG.characters && Object.keys(CFG.characters).length ? CFG.characters : charsFor(), effects: CFG.effects || { blast: BASE + 'img/fx-blast.webp', split: BASE + 'img/fx-split.webp' }, strapArt: CFG.strapArt || { strap: BASE + 'img/strap-tex.webp', pouch: BASE + 'img/pouch-tex.webp' },
        // ragulka: vallutatud tankitorn traktori haakes (art/sling/make-sling.py)
        slingArt: CFG.slingArt || { back: BASE + 'img/sling-back.webp', front: BASE + 'img/sling-front.webp', backBox: [-520, 259.5, 619.5, 269.5], frontBox: [-29.5, 158.5, 36, 57] }, onEvent: onEvent,
        materialArt: CFG.materialArt === false ? {} : (CFG.materialArt || propsArt(artFor(['glass', 'wood', 'stone'])))
      });
      window.__api = api; api.tutor(curLevel === 0 && !stats.shots);   // esimene laadimine juhtub enne, kui api olemas on
    }

    function applyTexts() {
      $('ttl').textContent = set.title; $('sub').textContent = set.subtitle;
      document.title = set.title;
    }

    function show(id) {
      ['title', 'select', 'pause', 'end', 'settings', 'stats'].forEach(function (s) { $(s).classList.toggle('on', s === id); });
      $('hud').style.display = id ? 'none' : 'flex';
      if (api) api.pause(!!id);
      if (!id && startPending != null) setTimeout(showTips, 400);
      if (!id && startPending != null) { stats.starts++; lv(curLevel).starts++; saveStats(); report('start', { level: curLevel + 1, name: startPending }); startPending = null; }
      if (id) $('hint').style.display = 'none';
      // paus või menüü tutvustuse ajal: pooleli kaart ja ülejäänud järjekord jäävad alles ja tulevad pärast tagasi
      if (id) { if (curTip) { tipQ.unshift(curTip); curTip = null; } $('tip').classList.remove('on'); if (api) api.highlight(null); if (id !== 'pause') tipQ = []; }
      else if (tipQ.length && startPending == null) setTimeout(function () { if (!curTip && !document.querySelector('.screen.on')) nextTip(); }, 300);
    }
    // Uute asjade tutvustus: tase alustatakse, uued elemendid tõstetakse esile ja mäng ootab, kuni mängija vajutab Selge
    var tipQ = [], curTip = null;
    function seenTips() { try { return JSON.parse(localStorage.getItem('angry-kremlins:seen') || '[]'); } catch (e) { return []; } }
    function showTips() {
      if (set.tips === 'ei' || q.get('intro') === '0' || !api) return;
      var L = BASE_LEVELS[curLevel], seen = seenTips(), found = {};
      (L.terrain || []).filter(function (t) { return Math.min.apply(null, t.pts.map(function (p) { return p[1]; })) > 0; }).forEach(function (t) { var xs = t.pts.map(function (p) { return p[0]; }), ys = t.pts.map(function (p) { return p[1]; });
        (found.terrain = found.terrain || []).push({ x: (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2, y: (Math.min.apply(null, ys) + Math.max.apply(null, ys)) / 2, r: (Math.max.apply(null, xs) - Math.min.apply(null, xs)) / 2 }); });
      L.blocks.forEach(function (b) { var k = b.shape === 'circle' ? 'circle' : b.mat; if (TIPS[k]) (found[k] = found[k] || []).push({ x: b.x, y: b.y, r: Math.max(b.w, b.h) / 2 }); });
      L.targets.forEach(function (t) { if (t.type === 'tough') (found.tough = found.tough || []).push({ x: t.x, y: t.y, r: 34 }); if (t.type === 'soldier') (found.soldier = found.soldier || []).push({ x: t.x, y: t.y, r: 24 }); });
      var A = api.game.anchor, sling = [{ x: A.x, y: 820 - A.y, r: 70 }], chars = [];
      L.shots.forEach(function (t) { if (CHAR_TIPS[t] && chars.indexOf(t) < 0 && seen.indexOf('shot:' + t) < 0) chars.push(t); });
      var chq = [], ci = chapterOf(curLevel);
      if (CHAPTERS[ci].at === curLevel && seen.indexOf('chapter:' + ci) < 0) chq.push({ k: 'chapter:' + ci, ch: ci, at: [] });
      tipQ = chq.concat(chars.map(function (t) { return { k: 'shot:' + t, c: t, at: sling }; }))
        .concat(Object.keys(TIPS).filter(function (k) { return found[k] && seen.indexOf(k) < 0; }).map(function (k) { return { k: k, at: found[k].slice(0, 3) }; }));
      if (!document.querySelector('.screen.on')) nextTip();   // paus lahti: kaardid tulevad pärast jätkamist
    }
    function nextTip() {
      var t = tipQ.shift(); curTip = t || null;
      if (!t) { $('tip').classList.remove('on'); if (api) { api.highlight(null); if (!document.querySelector('.screen.on')) api.pause(false); } return; }
      var seen = seenTips(); seen.push(t.k); try { localStorage.setItem('angry-kremlins:seen', JSON.stringify(seen)); } catch (e) {}
      var tx = t.ch != null ? ['Peatükk ' + (t.ch + 1) + ': ' + CHAPTERS[t.ch].name, CHAPTERS[t.ch].text] : t.c ? CHAR_TIPS[t.c] : TIPS[t.k], im = $('tipI'), cs = t.c && charsFor()['projectile:' + t.c];
      $('tipT').textContent = tx[0]; $('tipX').textContent = tx[1];
      im.style.display = cs ? 'block' : 'none';
      if (cs) { var bw = 72 * cs.scale / 1.2, o = -(bw - 72) / 2; im.style.backgroundImage = 'url(' + cs.sheet + ')'; im.style.backgroundSize = bw + 'px auto'; im.style.backgroundPosition = o + 'px ' + (o - (tx[3] || 0) * bw) + 'px'; }
      $('tip').classList.add('on'); api.pause(true); api.highlight(t.at);
    }
    function hint(txt, key) {
      if (key && hintShown[key]) return;
      if (key) hintShown[key] = 1;
      $('hint').textContent = txt; $('hint').style.display = txt ? 'block' : 'none';
    }
    function unlocked(i, best) { return i === 0 || (best[i - 1] || 0) > 0 || q.get('koik') === '1' || set.allLevels === 'jah'; }

    function buildSelect() {
      var best = api.getState().best, box = $('levels'), tot = 0;
      box.innerHTML = '';
      var chSt = CHAPTERS.map(function () { return 0; }), chMax = CHAPTERS.map(function () { return 0; }), heads = [];
      BASE_LEVELS.forEach(function (l, i) {
        var ci = chapterOf(i);
        if (CHAPTERS[ci].at === i) {   // peatüki päis üle kogu rea
          var h = document.createElement('div'); h.className = 'chap'; h.innerHTML = '<b></b><span></span>';
          h.querySelector('b').textContent = (ci + 1) + '. ' + CHAPTERS[ci].name; heads[ci] = h; box.appendChild(h);
        }
        chSt[ci] += best[i] || 0; chMax[ci] += 3;
        var b = document.createElement('button'), st = best[i] || 0, open = unlocked(i, best);
        tot += st; b.disabled = !open;
        b.innerHTML = '<span>' + (open ? i + 1 : '🔒') + '</span><small></small><span class="st">' + '★★★'.slice(0, st) + '</span>';
        b.querySelector('small').textContent = l.name || '';
        b.onclick = function () { play(i); };
        box.appendChild(b);
      });
      heads.forEach(function (h, ci) { h.querySelector('span').textContent = '★ ' + chSt[ci] + ' / ' + chMax[ci]; });
      $('totalStars').textContent = 'Tähti kokku ' + tot + ' / ' + BASE_LEVELS.length * 3;
    }
    function play(i) { api.loadLevel(i); show(null); }

    function onEvent(type, d) {
      (window.__ev = window.__ev || []).push(type);
      if (type === 'load') {
        curLevel = d.level;
        $('lvlName').textContent = (d.level + 1) + '. ' + d.name;
        hint(d.level === 0 ? 'Vajuta kuulile, tõmba taha ja lase lahti. Mida rohkem tõmbad, seda kaugemale lendab. Punktid näitavad lendu.' : '', d.level === 0 ? 'aim' : null);
        if (api) api.tutor(d.level === 0 && !stats.shots);   // algõpetus: esimesel tasemel, kuni esimese viseteni
        startPending = d.name;   // loetakse alustatuks alles siis, kui mängija taseme ette võtab (show(null))
      }
      if (type === 'launch') { hint(''); if (api) api.tutor(false); stats.shots++; saveStats(); report('shot', { level: curLevel + 1, type: d.type }); }
      if (type === 'ready' && api.game.cfg.projectiles[d.type].ability) hint('Puuduta lennu ajal: ' + abilityName(api.game.cfg.projectiles[d.type].ability), 'ab:' + d.type);
      if (type === 'ability') { hint(''); stats.abilities++; saveStats(); report('ability', { level: curLevel + 1, ability: d.ability }); }
      if (type === 'won' || type === 'lost') {
        var won = type === 'won', L = lv(curLevel);
        if (won) { stats.wins++; L.wins++; L.best = Math.max(L.best, d.score); } else { stats.losses++; L.losses++; }
        saveStats(); report(won ? 'win' : 'loss', { level: curLevel + 1, score: d.score, stars: d.stars || 0 });
        setTimeout(function () { endScreen(won, d); }, 1700);   // enne kaarti suumib kaamera välja kogu maailmale
      }
    }
    function abilityName(a) { return { split: 'jaguneb kolmeks', boost: 'kiirendab', egg: 'muneb', bomb: 'plahvatab', bonk: 'kogub löögijõu' }[a] || a; }

    function row(dt, dd) { var d = document.createElement('div'); d.innerHTML = '<dt></dt><dd></dd>'; d.firstChild.textContent = dt; d.lastChild.textContent = dd; return d; }
    function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }

    function endScreen(won, d) {
      var st = api.getState(), last = st.level >= BASE_LEVELS.length - 1, t = st.tally, c = api.game.cfg;
      $('endT').textContent = won ? set.winText : 'Kuulid said otsa';
      var LN = BASE_LEVELS[curLevel].news, hl = (LN && LN[won ? 'won' : 'lost']) || HEADLINES[won ? 'won' : 'lost'];   // tasemel võib olla oma pealkiri
      $('endN').textContent = set.quips === 'ei' ? '' : hl[(stats.wins + stats.losses) % hl.length];
      $('endS').textContent = fmt(d.score) + ' punkti' + (won && st.best[st.level] > d.stars ? ' (parim ' + st.best[st.level] + ' ★)' : '');
      var tl = $('tally'); tl.innerHTML = '';
      tl.appendChild(row('Vaenlased', t.targets + ' × ' + fmt(c.scoreTarget)));
      var mats = [['glass', 'klaas'], ['wood', 'puit'], ['stone', 'kivi'], ['tnt', 'lõhkekast'], ['tv', 'teler'], ['cage', 'puur'], ['sign', 'silt'], ['facade', 'maalitud müür'], ['concrete', 'betoon'], ['brick', 'tellis'], ['wire', 'okastraat'], ['speaker', 'valjuhääldi']].filter(function (m) { return t.blocks[m[0]]; }).map(function (m) { return m[1] + ' ' + t.blocks[m[0]]; });
      if (mats.length) tl.appendChild(row('Plokid', mats.join(', ') + ' = ' + fmt(t.blockPts)));
      if (t.comboPts) tl.appendChild(row('Kombo', '+' + fmt(t.comboPts) + ' (pikim ahel ' + t.bestCombo + ')'));
      if (won && t.shotsLeft) tl.appendChild(row('Kuulid alles', t.shotsLeft + ' × ' + fmt(c.scoreShotLeft)));
      if (won && st.starTh) tl.appendChild(row('Tähed', '★★ ' + fmt(st.starTh[1]) + ', ★★★ ' + fmt(st.starTh[2])));
      var h = '', alive = api.game.targets.filter(function (x) { return !x.sl.dead; }).length;
      if (!won) h = KEY_HINTS[curLevel] || ('Vastaseid jäi alles ' + alive + '. Sihi toestavaid poste, siis kukub kogu ehitis.');
      else if ((d.stars || 0) < 3 && st.starTh) h = ((d.stars || 0) < 2 ? 'Teiseks' : 'Kolmandaks') + ' täheks on puudu ' + fmt(Math.max(0, st.starTh[(d.stars || 0) < 2 ? 1 : 2] - d.score)) + ' punkti. Iga alles jäänud kuul annab ' + fmt(c.scoreShotLeft) + '.';
      $('endH').textContent = h;
      var spans = $('endStars').children;
      for (var i = 0; i < 3; i++) spans[i].classList.remove('got');
      $('endStars').style.display = won ? 'block' : 'none';
      if (won) for (var k = 0; k < (d.stars || 0); k++) (function (k) { setTimeout(function () { spans[k].classList.add('got'); audio.play('target:hit', 0.6); }, 250 + k * 300); })(k);
      $('nextB').style.display = won && !last ? '' : 'none';
      $('againB').className = won && !last ? '' : 'main';
      show('end');
    }

    /* ---------- seadete aken ---------- */
    var setTimer = 0;
    function buildSettings() {
      var box = $('setFields'); box.innerHTML = '';
      SETTINGS.forEach(function (f) {
        var lab = document.createElement('label'), cap = document.createElement('span'), inp;
        cap.textContent = f.label; lab.appendChild(cap);
        if (f.type === 'select') {
          inp = document.createElement('select');
          f.options.forEach(function (o) { var op = document.createElement('option'); op.value = o[0]; op.textContent = o[1]; if (o[0] === set[f.key]) op.selected = true; inp.appendChild(op); });
        } else {
          inp = document.createElement('input');
          if (f.type === 'range') { inp.type = 'range'; inp.min = f.min; inp.max = f.max; inp.step = f.step; var out = document.createElement('b'); out.textContent = set[f.key]; cap.appendChild(document.createTextNode(' ')); cap.appendChild(out); inp.oninput = function () { out.textContent = inp.value; }; }
          else { inp.type = 'text'; inp.maxLength = f.max; }
          inp.value = set[f.key];
        }
        inp.addEventListener(f.type === 'text' ? 'input' : 'change', function () {
          set[f.key] = readSettings(f.key + '~' + inp.value)[f.key];
          clearTimeout(setTimer); setTimer = setTimeout(applySettings, 350);
        });
        lab.appendChild(inp); box.appendChild(lab);
      });
    }
    function shareUrl() {
      var u = new URL(location.href), s = writeSettings(set);
      u.searchParams.delete('tase'); u.searchParams.delete('intro');
      if (s) u.searchParams.set('s', s); else u.searchParams.delete('s');
      if (/\/mangud\//.test(u.pathname)) u.searchParams.set('ainult', 'mang');
      return u.toString();
    }
    function applySettings() {
      applyTexts();
      mountGame(curLevel);
      api.pause(true);
      try { history.replaceState(null, '', shareUrl()); } catch (e) {}
    }

    /* ---------- statistika aken ---------- */
    function buildStats() {
      var sum = $('statSum'), t = $('statLv'), best = api.getState().best, stars = 0, i;
      for (i = 0; i < BASE_LEVELS.length; i++) stars += best[i] || 0;
      var ended = stats.wins + stats.losses, min = Math.round(stats.timeMs / 60000);
      sum.innerHTML = '';
      sum.appendChild(row('Tasemeid alustatud', fmt(stats.starts)));
      sum.appendChild(row('Läbitud / kaotatud', stats.wins + ' / ' + stats.losses + (ended ? ' (' + Math.round(stats.wins / ended * 100) + '% läbitud)' : '')));
      sum.appendChild(row('Viskeid', fmt(stats.shots) + (stats.abilities ? ', oskusi kasutatud ' + stats.abilities : '')));
      sum.appendChild(row('Mänguaeg', min < 1 ? 'alla minuti' : min + ' min'));
      sum.appendChild(row('Tähti', stars + ' / ' + BASE_LEVELS.length * 3));
      t.innerHTML = '<thead><tr><th>Tase</th><th>Alustatud</th><th>Läbitud</th><th>Parim</th></tr></thead>';
      var tb = document.createElement('tbody');
      BASE_LEVELS.forEach(function (l, i) {
        var s = stats.lv[i] || { starts: 0, wins: 0, best: 0 }, tr = document.createElement('tr');
        [(i + 1) + '. ' + l.name, s.starts, s.wins, s.best ? fmt(s.best) : ''].forEach(function (v) { var td = document.createElement('td'); td.textContent = v; tr.appendChild(td); });
        tb.appendChild(tr);
      });
      t.appendChild(tb);
    }

    /* ---------- nupud ---------- */
    $('startB').onclick = function () { audio.unlock(); buildSelect(); show('select'); };
    $('backTitle').onclick = function () { show('title'); };
    $('pauseB').onclick = function () { show('pause'); };
    $('resumeB').onclick = function () { show(null); };
    $('restartB').onclick = $('againB').onclick = function () { api.reset(); show(null); };
    $('toSelect1').onclick = $('toSelect2').onclick = function () { buildSelect(); show('select'); };
    $('nextB').onclick = function () { api.next(); show(null); };
    $('setB').onclick = function () { buildSettings(); $('setMsg').textContent = ''; show('settings'); };
    $('setDone').onclick = function () { show('title'); };
    $('setReset').onclick = function () { set = readSettings(''); buildSettings(); applySettings(); $('setMsg').textContent = 'Algsed seaded taastatud.'; };
    $('setCopy').onclick = function () {
      var u = shareUrl();
      (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function () { $('setMsg').textContent = 'Link kopeeritud.'; }, function () { $('setMsg').textContent = u; });
    };
    $('statB').onclick = function () { buildStats(); show('stats'); };
    $('statDone').onclick = function () { show('title'); };
    $('statReset').onclick = function () { stats = blankStats(); saveStats(); buildStats(); try { localStorage.removeItem('angry-kremlins:seen'); } catch (e) {} };
    $('tipB').onclick = function () { nextTip(); };
    function muteLabel() { var m = audio.isMuted(); $('muteB').textContent = m ? '🔇' : '🔊'; $('muteB2').textContent = m ? 'Heli sisse' : 'Heli välja'; }
    $('muteB').onclick = $('muteB2').onclick = function () { audio.unlock(); audio.setMuted(!audio.isMuted()); muteLabel(); };
    muteLabel();

    document.addEventListener('keydown', function (e) {
      if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
      if (e.key === 'Escape' || e.key === 'p') { if ($('pause').classList.contains('on')) show(null); else if ($('hud').style.display === 'flex') show('pause'); }
      if (e.key === 'r' && $('hud').style.display === 'flex') api.reset();
    });
    document.addEventListener('visibilitychange', function () { if (document.hidden && $('hud').style.display === 'flex') show('pause'); });

    setInterval(function () {
      if ($('hud').style.display !== 'flex' || document.hidden) return;
      var s = api.getState();
      $('shots').textContent = '● '.repeat(s.shotsLeft).trim();
      var n = s.starTh ? (s.score >= s.starTh[1]) + (s.score >= s.starTh[2]) : 0;   // läbitud tähepiirid (esimene täht tuleb võiduga)
      $('score').textContent = fmt(s.score) + (n ? ' ' + '★'.repeat(n) : '');
    }, 120);
    setInterval(function () { if ($('hud').style.display === 'flex' && !document.hidden) { stats.timeMs += 1000; saveStats(); } }, 1000);

    applyTexts();
    mountGame(direct || 0);
    if (direct != null) show(null); else show('title');
  });
})();
