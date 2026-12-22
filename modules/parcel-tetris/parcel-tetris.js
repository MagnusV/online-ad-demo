/**
 * AdModules.ParcelTetris: "Pakiladu". Laod pakke kaubikusse, täis rida lükatakse kaubiku sügavusse.
 * Laud 10 x 16, järgmise paki eelvaade, kõrvale panek (C), ekspresspakk annab topelt.
 * Liides: mount(container, options) -> { reset, destroy, forceWin, getState }.
 * options: title, brand (kiri kaubikul), mark (tähed pakil), colors { a, b }, ink { a, b }, body (kaubiku värv), codePrefix, onScoreChange, onComplete, onContinue, onSubmit, onClose.
 * Pildid: pakk-kaubik.webp (kogu kaubik), pakk-kaubik-kere.webp (kere mask värvimiseks), pakk-pakid-v2.webp (8 x 2 pakki, 192 px ruudud; vana pakk-pakid.webp on alles).
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core;

  const COLS = 10;
  const ROWS = 16;

  // Peatused on andmed: peatus N võtab rea N (8. rida kehtib ka kõigil järgmistel). Funktsioonid avanevad järjest (vt featureOn). kiirus on langemisaja kordaja.
  const LEVELS = [
    { nimi: 'Esimene tarne', kiirus: 1.00, funktsioonid: [], bonusPärast: false },
    { nimi: 'Kiirem tarne', kiirus: 0.92, funktsioonid: ['yllatus'], bonusPärast: false },
    { nimi: 'Ekspress', kiirus: 0.92, funktsioonid: ['ekspress', 'yllatus'], bonusPärast: false },
    { nimi: 'Klaas', kiirus: 0.88, funktsioonid: ['ekspress', 'klaas', 'yllatus'], bonusPärast: true },
    { nimi: 'Tellimus', kiirus: 0.85, funktsioonid: ['ekspress', 'klaas', 'tellimus', 'yllatus'], bonusPärast: false },
    { nimi: 'Rütm', kiirus: 0.80, funktsioonid: ['ekspress', 'klaas', 'tellimus', 'rütm', 'yllatus'], bonusPärast: false },
    { nimi: 'Kiire tarne', kiirus: 0.70, funktsioonid: ['ekspress', 'klaas', 'tellimus', 'rütm', 'kiirtarne', 'yllatus'], bonusPärast: false },
    { nimi: 'Täiskoorem', kiirus: 0.70, funktsioonid: ['ekspress', 'klaas', 'tellimus', 'rütm', 'kiirtarne', 'yllatus'], bonusPärast: true }
  ];
  // Tarnepiirid: peatuse n (1, 2, ...) piir on kogu skoor k * n^exp, ümardatud step-i täpsusega. mul tuleb raskusastmest.
  const LIMIT = { k: 1200, exp: 1.6, step: 50 };
  function stopLimit(n, mul) {
    if (n < 1) return 0;
    return Math.round(LIMIT.k * Math.pow(n, LIMIT.exp) * mul / LIMIT.step) * LIMIT.step;
  }
  const STOPS_SHOWN = 15;   // suuremat peatuste arvu näidatakse kujul "15+"
  // Tagumine surve: sekundid, millega riba täitub (peatus 1, 2, ...; viimane arv on miinimum). relief[n] = mitu osa ribast n täis rida maha võtab (3+ rida nullib).
  // calm = rahu peatuse alguses (riba ei täitu), warn = hoiatuse piir, grace = armuaeg enne kaotust.
  const SURVE = { seconds: [32, 27, 23, 20, 17, 15, 13, 11, 10, 9, 8, 7, 6, 5.5], relief: [0, 0.55, 0.8], combo: 0.1, warn: 0.7, grace: 1.5, calm: 8 };
  // Peatus: uksed kinni, tempel, uksed lahti, alumised read sõidavad sügavusse
  const HALT = { close: 0.6, hold: 1.1, open: 1.5, total: 2.2, rows: 6 };
  const LOSE_SECONDS = 1.8;
  const FEAT = { express: 'ekspress', glass: 'klaas', order: 'tellimus', rhythm: 'rütm', fast: 'kiirtarne', yllatus: 'yllatus' };
  // Raskusaste: drop = langemisaja kordaja, fill = surve riba täitumisaja kordaja
  const DIFFS = {
    rahulik: { nimi: 'Rahulik', drop: 1.25, fill: 1.3, limit: 0.8, ghost: true, preview: 3 },
    tavaline: { nimi: 'Tavaline', drop: 1, fill: 1, limit: 1, ghost: true, preview: 3 },
    meister: { nimi: 'Meister', drop: 0.78, fill: 1 / 1.2, limit: 1.25, ghost: false, preview: 1 }
  };
  const LEVEL_PCT = [0, 10, 15, 20];                       // läbitud peatuste arv (3 või rohkem = 20 %)
  const SPRINT = { seconds: 30, codes: [[600, 10], [1200, 15], [2000, 20]] };
  // Sissejuhatus ja taustamuusika (WebAudio, ilma failideta)
  const CINE = { total: 3.0, calmFade: 0.8, lamp1: 0.55, lamp2: 0.8, slam: 1.0, slamDur: 0.18, count: 1.5, countStep: 0.4, stamp: 2.7 };
  const MUSIC = { vol: 0.12, bpmMin: 100, bpmMax: 118 };
  const CHORDS = [[110, 130.81, 164.81], [87.31, 110, 130.81], [130.81, 164.81, 196], [98, 123.47, 146.83], [110, 130.81, 164.81], [87.31, 110, 130.81], [98, 123.47, 146.83], [98, 123.47, 146.83]];
  const PROGRESS_KEY = 'ad_mod_parcel_tetris_progress';
  function loadProgress() {
    const d = { diff: 'tavaline', best: { rahulik: 0, tavaline: 0, meister: 0 }, found: [], seen: [] };
    try {
      const o = JSON.parse(window.localStorage.getItem(PROGRESS_KEY) || 'null');
      if (o) {
        if (DIFFS[o.diff]) d.diff = o.diff;
        if (Array.isArray(o.found)) d.found = COLLECT.filter(function (k) { return o.found.indexOf(k) >= 0; });
        if (Array.isArray(o.seen)) d.seen = o.seen.map(String).slice(0, 60);
        if (o.best) { Object.keys(d.best).forEach(function (k) { d.best[k] = Math.max(0, Math.min(999, Number(o.best[k]) || 0)); }); }
      }
    } catch (_) {}
    return d;
  }
  function saveProgress(p) {
    try { window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(p)); } catch (_) {}
  }
  // Mängu logi jääb ainult selle brauseri localStorage'isse, kuhugi seda ei saadeta
  const LOG_KEY = 'ad_mod_parcel_tetris_log';
  const LOG_MAX = 30;
  const LOG_COPY = 10;
  function loadLog() {
    try {
      const a = JSON.parse(window.localStorage.getItem(LOG_KEY) || '[]');
      return Array.isArray(a) ? a : [];
    } catch (_) { return []; }
  }
  function addLog(entry) {
    try { window.localStorage.setItem(LOG_KEY, JSON.stringify(loadLog().concat(entry).slice(-LOG_MAX))); } catch (_) {}
  }
  const VAN = { w: 1144, h: 1200, cell: 56.08, x: 291.6, y: 109.3 };  // kaubiku pilt: ühe ruudu suurus ja ava vasak ülanurk
  // Kaubiku pildi koordinaadid: vasaku ukse kontuur ning heledaks jäävad kohad [x, y, laius, kõrgus, nurk]
  const DOOR = [[28, 45], [40, 30], [60, 26], [216, 73], [236, 90], [237, 1022], [226, 1031], [60, 1073], [36, 1066], [28, 1045]];
  const KEEP_LIT = [
    [509, 39, 127, 13, 6],                                  // ülemine punane tuli
    [239, 683, 33, 256, 12], [872, 683, 33, 256, 12],       // tagatuled
    [469, 1078, 206, 45, 6]                                 // märk PAKK 24
  ];
  const DOOR_W = 236;        // ukse riba laius kaubiku pildil (kummalgi küljel)
  const DOOR_MIN = 0.35;     // kitsaim lubatud ukse kokkusurumine
  const PX = 192;   // ühe paki ruut spritelehel (pakk-pakid-v2.webp, 1536 x 384)
  const PU = PX / 128;   // kliendivärvi kihi mõõdud on kirjutatud 128 px ruudu jaoks
  // Pseudo 3D: tagasein = kadumispunkt + (eesssein - kadumispunkt) * depth. Väiksem arv = sügavam kast.
  // Kadumispunkt on auto tagaseina keskel. Sügavus tuleb auto mahust: tagasein on vanBackScale eesava laiusest,
  // auto on vanDepthCells kastiruudu sügav, kast on boxDepthCells ruutu paks. Kast näib paksem, kui vanDepthCells on väiksem (3 kuni 8).
  const PERSPECTIVE = { vanBackScale: 0.80, vanDepthCells: 5, boxDepthCells: 1, bottom: 0.45, side: 0.63, top: 1.06, fallback: '#c99a60', max: 200 };
  PERSPECTIVE.depth = 1 - (1 - PERSPECTIVE.vanBackScale) * PERSPECTIVE.boxDepthCells / PERSPECTIVE.vanDepthCells;
  // Auto vedrutus, amplituud ruutudes: ddy = -omega^2 * y - 2 * zeta * omega * vel
  const SUSPENSION = { omega: 12, zeta: 0.28, ampBase: 0.10, ampPerCell: 0.025, ampMax: 0.5, softAmp: 0.08, lineAmp: 0.12 };
  const BEST_STORAGE_KEY = 'ad_mod_parcel_tetris_best';
  const LOCK_DELAY = 0.3;      // 300 ms andestav lukustusviive
  const MAX_LOCK_RESETS = 6;
  const DAS_DELAY = 0.13;      // ~130 ms kohene esimene samm + ühtlane libisemine
  const ARR_RATE = 0.04;

  function loadBestScore() {
    try {
      return Math.max(0, Number(window.localStorage.getItem(BEST_STORAGE_KEY)) || 0);
    } catch (_) {
      return 0;
    }
  }

  function saveBestScore(val) {
    try {
      window.localStorage.setItem(BEST_STORAGE_KEY, String(Math.max(0, Math.round(val))));
    } catch (_) {}
  }

  // k = paki veerg pildil: 0 kraft, 1 sangaga, 2 ja 4 kliendi värvis, 3 sildiga, 5 templiga, 6 puitkast, 7 ekspress
  const PIECES = Object.freeze([
    { id: 'I', k: 0, shape: [[1, 1, 1, 1]] },
    { id: 'O', k: 1, shape: [[1, 1], [1, 1]] },
    { id: 'T', k: 2, shape: [[0, 1, 0], [1, 1, 1]] },
    { id: 'S', k: 3, shape: [[0, 1, 1], [1, 1, 0]] },
    { id: 'Z', k: 4, shape: [[1, 1, 0], [0, 1, 1]] },
    { id: 'J', k: 5, shape: [[1, 0, 0], [1, 1, 1]] },
    { id: 'L', k: 6, shape: [[0, 0, 1], [1, 1, 1]] }
  ]);
  const EXPRESS = 7;
  // Üllatuskast: 1x1 kingikast, iga 8. paki asemel, ei tule 3 paki jooksul pärast ekspressi ega klaasi
  const GIFT = 8;
  const GIFT_SPEC = Object.freeze({ id: 'Y', k: GIFT, shape: [[1]], surprise: true });
  const SURP = { every: 8, afterSpecial: 3, shake: 0.6, hop: 0.5, calmOpen: 0.3, shakePx: 3, slowFor: 8, slowMul: 0.6, goldPts: 300, brandPts: 150, bannerSec: 2.4, confettiMax: 60 };
  const SURP_KINDS = [['valk', 25], ['taite', 25], ['kuld', 20], ['aeglus', 15], ['laeng', 10], ['brand', 5], ['kulm', 15], ['topelt', 15], ['enn', 15], ['kraana', 15], ['kullarida', 15]];
  // Uued üllatused avanevad määratud peatusest
  const SURP_FROM = { kulm: 3, topelt: 4, enn: 5, kraana: 6, kullarida: 7 };
  const SURP_INFO = {
    brand: { nimi: 'Brändiüllatus', kirjeldus: 'logo lendab välja ja annab lisapunkte' },
    valk: { nimi: 'Välk', kirjeldus: 'rida, kuhu kast maandus, saab kohe täis' },
    taite: { nimi: 'Täitekast', kirjeldus: 'väikesed pakid täidavad auke' },
    kuld: { nimi: 'Kuldpakk', kirjeldus: 'annab korraga palju punkte' },
    aeglus: { nimi: 'Aeglustus', kirjeldus: 'pakid kukuvad mõnda aega aeglasemalt' },
    laeng: { nimi: 'Kiirtarne', kirjeldus: 'saad ühe kiirtarne varuks' },
    kulm: { nimi: 'Külmik', kirjeldus: 'surve riba külmub mõneks sekundiks' },
    topelt: { nimi: 'Topelt', kirjeldus: 'järgmised pakid annavad kaks korda punkte' },
    enn: { nimi: 'Ennustaja', kirjeldus: 'näed mõnda aega kuut järgmist pakki' },
    kraana: { nimi: 'Kraana', kirjeldus: 'tõstab kõrgeima veeru tipust pakid ära' },
    kullarida: { nimi: 'Kullarida', kirjeldus: 'järgmine täis rida annab kolm korda punkte' }
  };
  const COLLECT = ['brand', 'valk', 'taite', 'kuld', 'aeglus', 'laeng', 'kulm', 'topelt', 'enn', 'kraana', 'kullarida'];
  // Erilaen: iga 5. peatus, üks lisareegel ja rohkem punkte
  const ERI = {
    ekspress: { nimi: 'Ekspresspäev', kirjeldus: 'ekspresspakke tuleb rohkem', expressEvery: 3 },
    klaas: { nimi: 'Õrn kaup', kirjeldus: 'klaaspakke tuleb rohkem', glassEvery: 5 },
    kink: { nimi: 'Kingipäev', kirjeldus: 'kingikaste tuleb rohkem', giftEvery: 5 }
  };
  const ERI_ORDER = ['ekspress', 'klaas', 'kink'];
  const ERI_MULT = 1.25;
  // Peatused 11 kuni 39: üle ühe peatuse üks uus asi (üllatuse tugevdus ja keerdkäik vaheldumisi)
  const UPGRADES = [
    { nimi: 'Kingitulv', kirjeldus: 'kingikast tuleb iga 7. paki asemel', set: { giftEvery: 7 } },
    { nimi: 'Kuldsem kuld', kirjeldus: 'Kuldpakk annab 500 punkti', set: { goldPts: 500 } },
    { nimi: 'Suurem tellimus', kirjeldus: 'tellimus annab 600 punkti', set: { orderPts: 600 } },
    { nimi: 'Tugevam külm', kirjeldus: 'Külmik hoiab riba 9 sekundit', set: { kulmSec: 9 } },
    { nimi: 'Pikem rütm', kirjeldus: 'rütmi hoidmiseks on 10 sekundit', set: { rhythmSec: 10 } },
    { nimi: 'Pikem ennustus', kirjeldus: 'Ennustaja näitab 25 sekundit', set: { ennSec: 25 } },
    { nimi: 'Pikk aeglustus', kirjeldus: 'Aeglustus kestab 12 sekundit', set: { slowSec: 12 } },
    { nimi: 'Topeltlaen', kirjeldus: 'Topelt kehtib neljale pakile', set: { x2Pieces: 4 } },
    { nimi: 'Suur kraana', kirjeldus: 'Kraana tõstab ära kolm ruutu', set: { craneCells: 3 } },
    { nimi: 'Täis täitekast', kirjeldus: 'Täitekast täidab kuni 6 ruutu', set: { fillExtra: 2 } },
    { nimi: 'Brändiboonus', kirjeldus: 'Brändiüllatus annab 300 punkti', set: { brandPts: 300 } },
    { nimi: 'Kuldne rida', kirjeldus: 'Kullarida annab neli korda punkte', set: { goldMult: 4 } },
    { nimi: 'Külmhoone', kirjeldus: 'Külmik hoiab riba 12 sekundit', set: { kulmSec: 12 } },
    { nimi: 'Õnnepäev', kirjeldus: 'erilaen annab 40 % rohkem punkte', set: { eriMult: 1.4 } },
    { nimi: 'Meistrikaup', kirjeldus: 'tellimus annab 800 punkti', set: { orderPts: 800 } }
  ];
  // LEVEL_CONTENT[n - 1] = peatus n: unlock (üllatus, 'kast', tugevduse number või tühi), erilaen, kirjeldus
  const LEVEL_CONTENT = (function () {
    const unlock = ['', 'kast', 'kulm', 'topelt', 'enn', 'kraana', 'kullarida', '', '', ''];
    const text = ['Tavaline tarne, sea koorem paika.', 'Koormasse ilmuvad üllatuskastid.', SURP_INFO.kulm.kirjeldus, SURP_INFO.topelt.kirjeldus, SURP_INFO.enn.kirjeldus, SURP_INFO.kraana.kirjeldus, SURP_INFO.kullarida.kirjeldus, 'Koorem läheb tihedamaks.', 'Koorem läheb tihedamaks.', 'Kümnes peatus, erilaen.'];
    const list = [];
    for (let n = 1; n <= 40; n += 1) {
      let u = n <= 10 ? unlock[n - 1] : '';
      let k = n <= 10 ? text[n - 1] : 'Koorem läheb tihedamaks.';
      if (n > 10 && n % 2 === 1) { u = (n - 11) / 2; k = UPGRADES[u].kirjeldus; }
      list.push({ n: n, unlock: u, erilaen: n % 5 === 0 ? ERI_ORDER[(n / 5 - 1) % ERI_ORDER.length] : '', kirjeldus: k });
    }
    return list;
  })();
  // Pärast 40. peatust kordub tsükkel 11 kuni 40; surve riba täitub iga peatusega 3 % kiiremini, aga mitte alla 8 s
  function contentFor(n) { return LEVEL_CONTENT[n <= 40 ? n - 1 : ((n - 11) % 30) + 10]; }
  const LATE = { from: 40, faster: 0.97, minSec: 8 };
  const NEWS_SECONDS = 3;
  const CRANE_SECONDS = 0.9;
  const SURP_NOTES = { valk: [659, 988, 1319], taite: [523, 659, 784], kuld: [784, 988, 1175, 1568], aeglus: [392, 330, 262], laeng: [880, 1175], brand: [523, 659, 784, 1047, 1319], kulm: [1568, 1319, 1047, 784], topelt: [587, 587, 1175, 1175], enn: [440, 554, 659, 880], kraana: [196, 247, 294, 392], kullarida: [1047, 1319, 1568, 2093] };
  // Tarnekäik: lõputu. Iga peatus avab ühe sooduse sammu (10, 15, 20 %), mäng lõpeb, kui koorem saab täis.
  const EXPRESS_SECONDS = 12;     // ekspresspaki taimer
  const GLASS_BREAK_DIST = 6;     // klaasipakk puruneb, kui kõva kukutus on pikem
  const END_SECONDS = 1.3;        // uste sulgumine mängu lõpus
  // Mängutunde efektid: ainult joonistus ja heli, mänguseisu need ei puuduta
  const FX = { move: 0.05, land: 0.12, wob: 0.16, freeze: 0.08, slowDur: 0.4, slowMul: 0.35, zoom: 0.04, hold: 0.14, spawnLift: 1.7, particleMax: 200 };
  // Kaubiku sügavusse kuhjuvad täis read: 8 kohta, 4 sügavust, kaks korrust. Ainult joonistus.
  // Peatuste taust: kolm kellaaega, igaühel neli saumata kihti (2048x512). Kiirused px/s, ring w = 2048.
  // Taustalüliti: false = taustapilte ei laeta ega joonistata, kaubik on alati paigal
  const BACKGROUND_ENABLED = false;
  const BG_TODS = ['day', 'dusk', 'night'];
  const BG_LAYERS = ['1_taevas', '2_kauge', '3_kesk', '4_ligidal'];
  const BG_W = 2048;
  const BG_H = 512;
  const BG_FADE = 0.4;        // kellaaegade vahe 400 ms (vähendatud liikumisel 200 ms)
  const BG_FADE_CALM = 0.2;
  // Ajanäidu värvid: 0 % punane, 100 % roheline (HSL), eelarvutatud
  const TIMER_COL = [];
  for (let ti = 0; ti <= 100; ti += 1) TIMER_COL.push('hsl(' + Math.round(118 * Math.pow(ti / 100, 1.25)) + ', 88%, 56%)');
  // Bonusvoor Droonipost: peatuste vahel, ainult kui selles peatuses ei purunenud klaasipakki
  // Droonipost: ennustatav. Droon liigub ühtlaselt, pakk visatakse kindla rütmiga ja sihtveerg näidatakse 0,7 s ette.
  const BONUS = { seconds: 8, count: 6, first: 0.7, gap: 1.1, tele: 0.7, droneV: 90, fallV: 110, fallT: 1.7, trayW: 3, trayH: 0.4, trayV: 480, catchPts: 50, goldPts: 200, goldEvery: 5, glassEvery: 4, max: 8, flatPts: 100, shakeSec: 0.35 };
  const TELE_DASH = [4, 5];
  const NO_DASH = [];
  // Mängutempo ja tulu: tellimus, tarnerütm, kiirtarne, tempo peatuste kaupa, halastus
  const RHYTHM = { seconds: 8, max: 4 };
  const ORDER = { bonus: 400, seconds: 25, blink: 2 };
  const MERCY = { topRow: 4, since: 14 };               // virn kuni 12 rida (ülalt 4 vaba) ja 14 paki jooksul I-paki pole
  const CLEAR_CAP = 2000;
  // Järkjärguline avamine: peatus 1 ainult põhi, 2 lisandub ekspress ja klaas, 3 tellimus, rütm ja Kiirtarne
  const INTRO = { show: 2, hold: 1.2 };
  const TUT = { seconds: 4 };
  const RHYTHM_TXT = ['x1', 'x1', 'x2', 'x3', 'x4'];
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const CARGO_SLOTS = 8;
  const CARGO_DEPTHS = 4;
  const CARGO_TINT_A = [0, 0.18, 0.36, 0.54, 0.72];   // sügavuse tase 1..4: kuni 72 % tumedam, tagaseina värvi poole
  const CARGO_SAT = [1, 0.9, 0.78, 0.64, 0.5];        // küllastus sügavusega (tagumisel 50 %)
  const CARGO_BLUR = [0, 0, 0.3, 0.6, 1];             // hajutus px
  const CARGO_OVER = 0.46;                            // lisatumenemine, kui read ulatuvad aktiivse virna kohale (kokku kuni 85 %)
  const CARGO_TINT_RGB = 'rgba(50, 34, 24, ';
  const CARGO_TINT = CARGO_TINT_A.map(function (a) { return CARGO_TINT_RGB + a + ')'; });
  const CARGO_F = [1, 1, 1, 1, 1];                      // sügavuse taseme mõõtkava, arvutatakse PERSPECTIVE.depth põhjal
  for (let zi = 1; zi <= CARGO_DEPTHS; zi += 1) CARGO_F[zi] = Math.pow(PERSPECTIVE.depth, zi);
  function load(src) {
    const img = new Image();
    const done = new Promise(function (resolve) { img.onload = img.onerror = resolve; });
    img.src = src;
    return { img: img, done: done };
  }

  function rotateMatrixCW(m) {
    const h = m.length;
    const w = m[0].length;
    const out = [];
    for (let x = 0; x < w; x += 1) {
      const row = [];
      for (let y = h - 1; y >= 0; y -= 1) {
        row.push(m[y][x]);
      }
      out.push(row);
    }
    return out;
  }

  function createEmptyGrid() {
    const g = [];
    for (let r = 0; r < ROWS; r += 1) {
      g.push(new Array(COLS).fill(null));
    }
    return g;
  }

  function mount(target, options) {
    const container = Core.resolveContainer(target);
    if (!container) return null;
    const opts = options || {};

    let destroyed = false;
    let grid = createEmptyGrid();
    let current = null;
    const nextQueue = [];   // järgmised kolm pakki, esimene tuleb esimesena
    let nextCount = 3;
    const cargoSlots = new Array(CARGO_SLOTS).fill(null);  // iga koht: 10 lahtrit { k, v, isExpress } või null
    let cargoNext = 0;                    // järgmine koht (ring: uus asendab kõige vanema)
    let cargoCount = 0;
    let cargoDirty = false;
    let cargoDpr = 1;
    let cargoLineY = 1e5;                 // aktiivse virna ülemine serv laua sees, siledalt
    const cargoCanvas = document.createElement('canvas');
    const cargoCtx = cargoCanvas.getContext('2d');
    const cargoDark = document.createElement('canvas');   // sama pilt tumedamana, kasutusel virna kõrguse kohal
    const cargoDarkCtx = cargoDark.getContext('2d');
    const canFilter = typeof cargoCtx.filter === 'string';
    let landT = 1;                        // maandumise lamenemine 0..1
    const landR = new Int8Array(4);
    const landC = new Int8Array(4);
    let landN = 0;
    let wobT = 1;                         // virna võnkumine 0..1
    let wobTop = 0;
    let wobAmp = 0;
    let freezeT = 0;                      // rea täitumise visuaalne seisak
    let slowT = 0;                        // aegluubi ülejäänud reaalaeg
    let holdHideT = 0;
    let flyers = [];                      // Hoia-lahtrisse lendavad pakid
    let phase = 'play';       // 'play' | 'stop' (peatus, pakk ei lange) | 'lose' (koorem täis) | 'ending' (uksed sulguvad)
    let phaseT = 0;
    let stopIdx = 0;
    let stopsDone = 0;
    let surve = 0;                // tagumise surve riba 0..1
    let surveRng = mulberry32(4);
    let surveGrace = 0;           // armuaeg, kui põhi on täis (s)
    let surveCalm = 0;            // rahu peatuse alguses (s)
    let runStartMs = 0;           // mängu algus (debug-logi jaoks)
    let runStat = { firstRow: null, holds: 0, fast: false, loss: '', prevBest: 0 };   // ühe mängu logi andmed
    let cardAt = 0;               // millal tulemuskaart avanes (ms)
    const DEBUG_UI = /[?&]debug=1(&|$)/.test(window.location.search || '');
    let surveRows = 0;            // selle mängu lisaread
    let surveWarned = false;
    let shipped = false;          // selle peatuse read on juba ära viidud
    const SURVE_FAST = (function () {
      const q = window.location.search || '';
      return /[?&]debug=1(&|$)/.test(q) && /[?&]surve=kiire(&|$)/.test(q) ? 3 : 1;
    })();
    let xidSeq = 0;
    let xidCounted = new Set();
    let puffs = [];           // tolmupahvakud
    let stamps = [];          // tempel TARNITUD
    // Bonusvoor: mode 'play' | 'bonus'. Põhimäng on bonuse ajal külmutatud, kõik sisend läheb bonusvoorule.
    let mode = 'play';
    let bonusPending = false;     // peatus täideti ilma klaasi purunemiseta
    let glassBrokeStop = false;   // selles peatuses purunes klaasipakk
    let bonusT = 0;
    let bonusRel = 0;             // järgmise viske aeg
    let bonusTele = false;        // sihtveerg on näidatud
    let bonusCol = 0;
    let bonusTType = 0;
    let bonusV = 110;             // kukkumiskiirus px/s
    let bonusSpawnT = 0;
    let bonusN = 0;
    let bonusCaught = 0;
    let bonusPts = 0;
    let bonusSeed = 1;
    let bonusDir = 0;             // -1 | 0 | 1 klaviatuur ja nupud
    let bonusPtr = -1;            // sõrme või hiire id
    let trayX = 0;                // kandiku vasak serv laua sees (px)
    let trayTarget = -1;          // sõrmega pühkimise sihtkoht (px) või -1
    let bonusShake = 0;
    const iX = new Float32Array(BONUS.max);   // pakkide töömälu, kaadris uusi objekte ei looda
    const iY = new Float32Array(BONUS.max);
    const iV = new Float32Array(BONUS.max);
    const iS = new Float32Array(BONUS.max);
    const iF = new Float32Array(BONUS.max);
    const iT = new Int8Array(BONUS.max);      // 0 kraft, 1 käepidemega, 2 puit, 3 kuldne ekspress, 4 klaas
    const iA = new Int8Array(BONUS.max);      // 0 vaba, 1 langeb, 2 põrandal hajub
    let lastTimeShown = -1;
    let hudScore = -1;
    let stopBanner = '';
    let heldPiece = null;
    let holdUsedThisTurn = false;
    let pieceCounter = 0;
    let bag = [];
    let score = 0;
    let displayedScore = 0;
    let bestScore = loadBestScore();
    let recordBrokenThisRun = false;
    let lines = 0;
    let level = 1;
    let combo = 0;
    let bestCombo = 0;
    // Seemnega juhuarvud: kott, tellimused ja bonusvoor. Visuaalefektid jäävad Math.random peale.
    const seedExplicit = (function () {
      if (opts.seed !== undefined && opts.seed !== null && opts.seed !== '' && isFinite(Number(opts.seed))) return Number(opts.seed) >>> 0;
      try {
        const v = new URLSearchParams(window.location.search).get('seed');
        if (v !== null && v !== '' && isFinite(Number(v))) return Number(v) >>> 0;
      } catch (_) {}
      return null;
    })();
    let seedBase = 1;
    let rng = mulberry32(1);
    let orderRng = mulberry32(2);
    let bonusRng = mulberry32(3);
    let rhythmT = 0;              // tarnerütmi taimer (s)
    let rhythmMult = 1;           // 1..4
    let ladu = 0;                 // kiirtarne laos: 0 või 1
    let gf = null;                // avanev üllatuskast: { kind, r, c, t, rev, snd, fills }
    let surpRng = mulberry32(3);
    let giftsMade = 0;
    let surprisesOpened = 0;
    let sinceGift = 0;            // pakke pärast viimast üllatuskasti
    let sinceSpecial = 9;         // pakke pärast viimast ekspressi või klaasi
    let slowFallT = 0;            // Aeglustus: kukkumine -40 %
    let confetti = [];
    let surpBanner = null;
    let flashRow = null;
    let giftTone = null;
    let kulmT = 0;                // Külmik: surve riba seisab (s)
    let kulmMax = 6;
    let slowMax = SURP.slowFor;
    let x2Left = 0;               // Topelt: mitu pakki veel
    let lockMult = 1;             // lukustuva paki punktikordaja
    let ennT = 0;                 // Ennustaja (s)
    let ennMax = 15;
    let goldRow = false;          // Kullarida ootab järgmist täis rida
    let crane = null;             // Kraana animatsioon { c, cells, t }
    let newsT = -1;               // uudiskaardi aeg (s), -1 = peidus
    const DEBUG_STOP = (function () {
      const q = window.location.search || '';
      const m = /[?&]tase=(\d{1,3})(&|$)/.exec(q);
      return m && /[?&]debug=1(&|$)/.test(q) ? Math.max(1, Number(m[1])) : 0;
    })();
    const SURP_FORCE = (function () {
      const m = /[?&]surprise=([a-zäõöü]+)/i.exec(window.location.search || '');
      if (!m || !/[?&]debug=1(&|$)/.test(window.location.search || '')) return '';
      const v = m[1].toLowerCase().replace('bränd', 'brand').replace('ä', 'a').replace('ü', 'u');
      return SURP_KINDS.some(function (x) { return x[0] === v; }) ? v : '';
    })();
    let order = null;             // { k, bonus }
    let orderT = ORDER.seconds;
    let orderBlinkOn = false;
    let sinceI = 0;               // pakke pärast viimast I-paki
    const modeName = (function () {
      let m = opts.mode;
      if (!m) { try { m = new URLSearchParams(window.location.search).get('mode'); } catch (_) {} }
      return (m === 'klassika' || m === 'sprint') ? m : 'tarne';
    })();
    const urlDiff = (function () {
      let d = opts.difficulty;
      if (!d) { try { d = new URLSearchParams(window.location.search).get('raskus'); } catch (_) {} }
      return DIFFS[d] ? d : null;
    })();
    let diffKey = urlDiff || loadProgress().diff;
    let hold = null;              // 'start' | 'card' | 'intro' | null: mäng ootab klõpsu
    let cineT = -1;               // sissejuhatuse aeg (s), -1 = pole
    let cineCalm = false;
    let cineHeld = null;          // sissejuhatuse ajal peidetud esimene pakk
    let cineSlam = false;
    let stickerCv = null;
    let stickerU = { w: 1, h: 1, k: 1 };
    let musicOn = false;
    let musicGain = null;
    let cineBus = null;
    let noiseBuf = null;
    let musicTimer = null;
    let mNext = 0;
    let mStep = 0;
    let levelT = 0;               // taseme aeg (s)
    let timeLimit = Infinity;
    let ghostOn = true;
    let introT = -1;              // peatuse sissejuhatuse teade (s), -1 = pole
    let introText = '';
    let tutT = -1;                // algõpetuse vihje (s), -1 = pole
    const rulesAll = (function () {
      if (opts.rules === 'all') return true;
      try { return new URLSearchParams(window.location.search).get('rules') === 'all'; } catch (_) { return false; }
    })();
    const touchDevice = (function () {
      try { return Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); } catch (_) { return false; }
    })();
    let shownFeat = { order: false, rhythm: false, fast: false };
    // Üks värav kõigile järkjärgult avanevatele reeglitele (?rules=all avab kõik peatusest 1)
    function featureOn(name) {
      if (rulesAll) return true;
      if (modeName === 'klassika') return false;
      if (modeName === 'sprint') return name !== 'bonus';
      const L = LEVELS[Math.min(stopIdx, LEVELS.length - 1)];
      if (name === 'bonus') return Boolean(L.bonusPärast);
      return L.funktsioonid.indexOf(FEAT[name]) >= 0;
    }
    let expressCleared = 0;
    let elapsedSec = 0;
    let dropAccum = 0;
    let lockAccum = 0;
    let lockResets = 0;
    let animClock = 0;
    let finished = false;
    let endReason = '';
    let boardBounceY = 0;
    let boardBounceVel = 0;
    let visualX = 0;
    let visualY = 0;
    let dropTrails = []; // [{ x, y1, y2, w, color, alpha }]
    let pushed = [];      // kaubiku sügavusse liikuvad read
    let settle = null;    // ülemiste ridade allavajumine
    let floaters = [];
    let sparks = [];
    let rafId = null;
    let lastTs = 0;
    let resizeObs = null;
    let panelExitObs = null;
    let swipeState = null;

    // Kerge nupust lülitatav Web Audio API mikro-helitagasiside (vabastatakse destroy() korral)
    let soundOn = true;
    let audioCtx = null;

    // ?debug=1: iga helitüüp logitakse konsooli
    const DEBUG_SFX = /[?&]debug=1(&|$)/.test(window.location.search || '');

    function playSfx(kind) {
      if (DEBUG_SFX) console.log('[pakiladu] sfx ' + kind);
      if (!soundOn || destroyed || document.hidden || isPanelExiting()) return;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      try {
        if (!audioCtx) audioCtx = new Ctx();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        if (kind === 'rotate') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(520, now);
          osc.frequency.exponentialRampToValueAtTime(680, now + 0.045);
          gain.gain.setValueAtTime(0.055, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
          osc.start(now);
          osc.stop(now + 0.055);
        } else if (kind === 'lock') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(160, now);
          osc.frequency.exponentialRampToValueAtTime(76, now + 0.065);
          gain.gain.setValueAtTime(0.075, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
          osc.start(now);
          osc.stop(now + 0.075);
        } else if (kind === 'clear') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(523, now);
          osc.frequency.setValueAtTime(659, now + 0.05);
          osc.frequency.setValueAtTime(880, now + 0.1);
          gain.gain.setValueAtTime(0.08, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
          osc.start(now);
          osc.stop(now + 0.19);
        } else if (kind === 'levelup') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(660, now);
          osc.frequency.setValueAtTime(990, now + 0.08);
          gain.gain.setValueAtTime(0.08, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
          osc.start(now);
          osc.stop(now + 0.23);
        } else if (kind === 'slam') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(150, now);
          osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
          gain.gain.setValueAtTime(0.14, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
          osc.start(now);
          osc.stop(now + 0.15);
        } else if (kind === 'express') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(880, now);
          osc.frequency.setValueAtTime(1320, now + 0.07);
          gain.gain.setValueAtTime(0.07, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
          osc.start(now);
          osc.stop(now + 0.18);
        } else if (kind === 'gameover') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(280, now);
          osc.frequency.exponentialRampToValueAtTime(130, now + 0.24);
          gain.gain.setValueAtTime(0.07, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
          osc.start(now);
          osc.stop(now + 0.26);
        }
      } catch (_) {}
    }

    function audio() {
      if (!soundOn || destroyed) return null;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      try {
        if (!audioCtx) audioCtx = new Ctx();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        if (!musicGain) {
          musicGain = audioCtx.createGain();
          musicGain.gain.value = MUSIC.vol;
          musicGain.connect(audioCtx.destination);
        }
      } catch (_) { return null; }
      return audioCtx;
    }

    function noiseBuffer(a) {
      if (!noiseBuf) {
        noiseBuf = a.createBuffer(1, Math.round(a.sampleRate * 0.4), a.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
      }
      return noiseBuf;
    }

    // Üks toon: ostsillaator + ümbrik, pärast lõppu ühendused lahti (ei kasva ajaga)
    function note(a, dest, type, f0, f1, t, dur, vol) {
      const o = a.createOscillator();
      const g = a.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(dest);
      o.onended = function () { try { o.disconnect(); g.disconnect(); } catch (_) {} };
      o.start(t);
      o.stop(t + dur + 0.03);
    }

    function noiseHit(a, dest, t, dur, vol, hz, type) {
      const n = a.createBufferSource();
      const fl = a.createBiquadFilter();
      const g = a.createGain();
      n.buffer = noiseBuffer(a);
      fl.type = type;
      fl.frequency.value = hz;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      n.connect(fl);
      fl.connect(g);
      g.connect(dest);
      n.onended = function () { try { n.disconnect(); fl.disconnect(); g.disconnect(); } catch (_) {} };
      n.start(t);
      n.stop(t + dur + 0.02);
    }

    function musicWanted() { return musicOn && !hold && !finished && soundOn && !document.hidden; }

    function musicBpm() {
      return MUSIC.bpmMin + (MUSIC.bpmMax - MUSIC.bpmMin) * (modeName === 'tarne' ? Math.min(1, stopIdx / (LEVELS.length - 1)) : Math.min(1, (level - 1) / 8));
    }

    function musicStep(a, t, step, sd) {
      const bar = step >> 4;
      const s = step & 15;
      const ch = CHORDS[bar];
      if (s === 0 || s === 8) {
        note(a, musicGain, 'sine', 130, 45, t, 0.14, 0.9);
      }
      if ((s & 1) === 0) note(a, musicGain, 'triangle', (s & 2) ? ch[2] : ch[0], 0, t, sd * 1.9, 0.5);
      const ti = [0, 1, 2, 1][s & 3];
      note(a, musicGain, 'square', ch[ti] * ((bar >= 4 && (s & 3) === 3) ? 8 : 4), 0, t, sd * 0.8, 0.09);
      if (s === 2 || s === 6 || s === 10 || s === 14) noiseHit(a, musicGain, t, 0.035, 0.3, 7000, 'highpass');
    }

    function musicPump() {
      const a = audioCtx;
      if (!a || destroyed) return;
      if (!musicWanted()) { mNext = a.currentTime + 0.05; return; }
      if (a.state === 'suspended') a.resume();
      if (mNext < a.currentTime - 0.3) mNext = a.currentTime + 0.05;
      const sd = 60 / musicBpm() / 4;
      while (mNext < a.currentTime + 0.12) {
        musicStep(a, mNext, mStep, sd);
        mNext += sd;
        mStep = (mStep + 1) % 128;
      }
    }

    function startMusic() {
      musicOn = true;
      const a = audio();
      if (!a) return;
      if (musicGain) musicGain.gain.setTargetAtTime(MUSIC.vol, a.currentTime, 0.02);
      if (musicTimer) return;
      mNext = a.currentTime + 0.05;
      mStep = 0;
      musicTimer = window.setInterval(musicPump, 25);
    }

    function stopMusic() {
      musicOn = false;
      if (musicTimer) { window.clearInterval(musicTimer); musicTimer = null; }
    }

    function applyMute() {
      if (!audioCtx) return;
      const t = audioCtx.currentTime;
      if (musicGain) musicGain.gain.setTargetAtTime(soundOn ? MUSIC.vol : 0, t, 0.02);
      if (cineBus) cineBus.gain.setTargetAtTime(soundOn ? 1 : 0, t, 0.02);
      if (soundOn && musicOn && !musicTimer) startMusic();
    }

    // Lühike lõpuhelin: võit (4 nooti üles) või kaotus (madal langev)
    function playSting(kind) {
      if (DEBUG_SFX) console.log('[pakiladu] sfx sting-' + kind);
      const a = audio();
      if (!a) return;
      const t = a.currentTime + 0.02;
      if (kind === 'win') {
        [523.25, 659.25, 783.99, 1046.5].forEach(function (fr, i) { note(a, a.destination, 'triangle', fr, 0, t + i * 0.12, 0.22, 0.14); });
      } else {
        note(a, a.destination, 'sawtooth', 196, 98, t, 0.5, 0.07);
        note(a, a.destination, 'sawtooth', 147, 70, t + 0.28, 0.6, 0.07);
      }
    }

    // Sissejuhatuse heli: mootoridisin, uksekõlks, loendus ja tempel (kõik ühe siini kaudu, mida saab vahelejätmisel vaigistada)
    function cineSound() {
      const a = audio();
      if (!a) return;
      cineBus = a.createGain();
      cineBus.gain.value = 1;
      cineBus.connect(a.destination);
      const t0 = a.currentTime + 0.02;
      const o = a.createOscillator();
      const fl = a.createBiquadFilter();
      const g = a.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(44, t0);
      o.frequency.linearRampToValueAtTime(70, t0 + 1.0);
      fl.type = 'lowpass';
      fl.frequency.setValueAtTime(90, t0);
      fl.frequency.exponentialRampToValueAtTime(420, t0 + 0.45);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.2, t0 + 0.3);
      g.gain.linearRampToValueAtTime(0.0001, t0 + 1.05);
      o.connect(fl);
      fl.connect(g);
      g.connect(cineBus);
      o.onended = function () { try { o.disconnect(); fl.disconnect(); g.disconnect(); } catch (_) {} };
      o.start(t0);
      o.stop(t0 + 1.1);
      const ts = t0 + CINE.slam + CINE.slamDur;
      noiseHit(a, cineBus, ts, 0.09, 0.5, 1800, 'bandpass');
      note(a, cineBus, 'sine', 90, 50, ts, 0.16, 0.6);
      note(a, cineBus, 'sine', 440, 0, t0 + CINE.count, 0.18, 0.22);
      note(a, cineBus, 'sine', 440, 0, t0 + CINE.count + CINE.countStep, 0.18, 0.22);
      note(a, cineBus, 'sine', 880, 0, t0 + CINE.count + CINE.countStep * 2, 0.26, 0.22);
      note(a, cineBus, 'square', 660, 0, t0 + CINE.stamp, 0.12, 0.12);
    }

    function closeAudio() {
      stopMusic();
      musicGain = null;
      cineBus = null;
      if (audioCtx) {
        try { audioCtx.close(); } catch (_) {}
        audioCtx = null;
      }
    }

    // Sujuv DAS/ARR kordus hoitud suunaklahvidele/nuppudele
    let heldDir = 0; // -1 | 0 | 1
    let dasAccum = 0;
    let arrAccum = 0;
    let softDropHeld = false;

    container.innerHTML =
      '<div class="pt-root" data-pt-root>' +
        '<canvas class="pt-canvas" data-pt-canvas></canvas>' +
        '<div class="pt-label">' +
          '<h3 class="pt-title">' + Core.escapeHtml(opts.title || 'Pakiladu') + '</h3>' +
          '<div class="pt-stats"><span class="pt-now"><strong data-pt-score>0</strong> punkti</span><span><b data-pt-lines>0</b> rida</span><span>Peatus <b data-pt-level>1</b></span></div>' +
          '<div class="pt-stop" style="display: grid; gap: 1px; margin-top: 3px; font-size: 12px; line-height: 1.25;"><span style="display: flex; justify-content: space-between; gap: 8px; font-weight: 700"><span data-pt-stop-title>Tarnepiir 600</span><span data-pt-stop-time style="font-variant-numeric: tabular-nums"></span></span><span data-pt-stop-text>Peatus 1: veel 600 punkti</span><span style="display: block; height: 5px; margin-top: 2px; border-radius: 3px; background: rgba(0, 0, 0, .12); overflow: hidden"><i data-pt-gfill style="display: block; width: 0; height: 100%; background: var(--acc); transition: width .3s ease"></i></span><span data-pt-order style="display: flex; align-items: center; gap: 5px; font-weight: 600">Tellimus: <canvas data-pt-order-icon width="36" height="36" style="width: 18px; height: 18px"></canvas> reas +' + ORDER.bonus + '</span></div>' +
          '<i class="pt-code" aria-hidden="true"></i>' +
        '</div>' +
        '<div class="pt-slots">' +
          '<button type="button" class="pt-slot" data-pt-hold-btn title="Pane pakk kõrvale (C)"><span>Hoia</span><canvas data-pt-hold width="208" height="120"></canvas></button>' +
          '<div class="pt-slot"><span>Järgmine</span><canvas data-pt-next width="208" height="176" style="aspect-ratio: 208 / 176"></canvas></div>' +
        '</div>' +
        '<button type="button" class="pt-sound" data-pt-sound aria-label="Heli" title="Heli"></button>' +
        '<button type="button" class="pt-skip" data-pt-skip hidden>Jäta vahele</button>' +
        '<div class="pt-news" data-pt-news role="status" hidden></div>' +
        '<button type="button" class="pt-bookbtn" data-pt-bookbtn>Kogu</button>' +
        '<div class="pt-book" data-pt-book hidden></div>' +
        '<div class="pt-stage" data-pt-stage></div>' +
        '<div class="pt-controls" data-pt-controls>' +
          '<div class="pt-goal" data-pt-goal aria-label="Sooduse sammud: 1 peatus 10 %, 2 peatust 15 %, 3 peatust 20 %" style="grid-column: 1 / -1; display: grid; grid-template-columns: repeat(3, 1fr); gap: 3px; height: 20px; font: 600 11px/20px var(--gu-font, system-ui, sans-serif); font-variant-numeric: tabular-nums; white-space: nowrap;">' +
            '<span title="1. peatus" style="position: relative; overflow: hidden; border-radius: 4px; background: #fff; box-shadow: 0 1px 0 rgba(0, 0, 0, .16); text-align: center"><i data-pt-seg-fill style="position: absolute; inset: 0 auto 0 0; width: 0; background: var(--acc); opacity: .5"></i><b style="position: relative; font-weight: 600">1. 10 %</b></span>' +
            '<span title="2. peatus" style="position: relative; overflow: hidden; border-radius: 4px; background: #fff; box-shadow: 0 1px 0 rgba(0, 0, 0, .16); text-align: center"><i data-pt-seg-fill style="position: absolute; inset: 0 auto 0 0; width: 0; background: var(--acc); opacity: .5"></i><b style="position: relative; font-weight: 600">2. 15 %</b></span>' +
            '<span title="3. peatus" style="position: relative; overflow: hidden; border-radius: 4px; background: #fff; box-shadow: 0 1px 0 rgba(0, 0, 0, .16); text-align: center"><i data-pt-seg-fill style="position: absolute; inset: 0 auto 0 0; width: 0; background: var(--acc); opacity: .5"></i><b style="position: relative; font-weight: 600">3. 20 %</b></span>' +
          '</div>' +
          '<button type="button" data-pt-act="left" aria-label="Vasakule"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>' +
          '<button type="button" data-pt-act="right" aria-label="Paremale"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>' +
          '<button type="button" data-pt-act="rotate" aria-label="Pööra"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.500 12a7.500 7.500 0 1 1-2.200-5.300L19.500 9M19.500 4.500V9H15"/></svg></button>' +
          '<button type="button" data-pt-act="down" aria-label="Kiiremini alla"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg></button>' +
          '<button type="button" class="pt-drop" data-pt-act="drop">Kukuta</button>' +
          '<button type="button" class="pt-fast" data-pt-act="fast" data-pt-fast>Kiirtarne</button>' +
        '</div>' +
        '<div class="pt-keys" aria-label="Klahvid"><span><kbd>←</kbd> <kbd>→</kbd> liiguta</span><span><kbd>↑</kbd> pööra</span><span><kbd>↓</kbd> kiiremini</span><span><kbd>Tühik</kbd> kukuta</span><span><kbd>C</kbd> hoia</span></div>' +
        '<div class="pt-over" data-pt-win hidden></div>' +
      '</div>';

    const rootEl = container.querySelector('[data-pt-root]');
    const stageEl = container.querySelector('[data-pt-stage]');
    const canvas = container.querySelector('[data-pt-canvas]');
    const ctx = canvas.getContext('2d');
    const nextCanvas = container.querySelector('[data-pt-next]');
    const nextCtx = nextCanvas.getContext('2d');
    const holdCanvas = container.querySelector('[data-pt-hold]');
    const holdCtx = holdCanvas.getContext('2d');
    const holdBtnWrap = container.querySelector('[data-pt-hold-btn]');
    const scoreEl = container.querySelector('[data-pt-score]');
    const stopTitleEl = container.querySelector('[data-pt-stop-title]');
    const stopTimeEl = container.querySelector('[data-pt-stop-time]');
    const stopTextEl = container.querySelector('[data-pt-stop-text]');
    const gfillEl = container.querySelector('[data-pt-gfill]');
    const goalSegs = Array.prototype.slice.call(container.querySelectorAll('[data-pt-seg-fill]'));
    const linesEl = container.querySelector('[data-pt-lines]');
    const levelEl = container.querySelector('[data-pt-level]');
    const winEl = container.querySelector('[data-pt-win]');
    const soundBtnEl = container.querySelector('[data-pt-sound]');
    const skipEl = container.querySelector('[data-pt-skip]');
    const newsEl = container.querySelector('[data-pt-news]');
    const bookBtn = container.querySelector('[data-pt-bookbtn]');
    const bookEl = container.querySelector('[data-pt-book]');
    const orderEl = container.querySelector('[data-pt-order]');
    const orderIconEl = container.querySelector('[data-pt-order-icon]');
    const orderCtx = orderIconEl ? orderIconEl.getContext('2d') : null;
    const fastEl = container.querySelector('[data-pt-fast]');

    // Pildid: kaubiku kere ja kaks pakki võetakse kliendi värvi
    const base = opts.assetBase || 'assets/mangud/';
    const vanImg = load(base + 'pakk-kaubik.webp');
    const maskImg = load(base + 'pakk-kaubik-kere.webp');
    const packImg = load(base + 'pakk-pakid-v2.webp');
    // Valguskihid küpsetatakse kaubiku pildile (?kihid=0 lülitab välja). Laadimata kiht jäetakse lihtsalt vahele.
    const layersOn = !/[?&]kihid=0(&|$)/.test(window.location.search || '');
    const aoImg = layersOn ? load(base + 'pakiladu-kihid/ao.webp') : null;
    const glowImg = layersOn ? load(base + 'pakiladu-kihid/lampglow.webp') : null;
    const edgeImg = layersOn ? load(base + 'pakiladu-kihid/vignette.webp') : null;
    // Bränd: kliendi logo (andmelink) või tühi. Uksekleebisel kasutatakse logo puudumisel markUri märki.
    const logoImg = opts.logo ? load(opts.logo) : null;
    const markImg = (!opts.logo && opts.markUri) ? load(opts.markUri) : null;
    let logoLum = 0.5;
    // Taustapildid laetakse laisalt: ainult praegune ja järgmine kellaaeg
    const bgImgs = [null, null, null];
    function ensureBg(t) {
      if (!BACKGROUND_ENABLED || t < 0 || t >= BG_TODS.length || bgImgs[t]) return;
      bgImgs[t] = BG_LAYERS.map(function (name) { return load(base + 'taust/' + BG_TODS[t] + '_' + name + '.webp').img; });
      // Soojendus: kui kõik neli on laetud, dekodeeri ja joonista iga kiht ühe korra mälus olevale lõuendile
      const set = bgImgs[t];
      Promise.all(set.map(function (im) { return im.decode ? im.decode().catch(function () {}) : Promise.resolve(); })).then(function () {
        if (destroyed) return;
        bgWarm.width = Math.max(1, Math.round(cw));
        bgWarm.height = Math.max(1, Math.round(ch));
        const wc = bgWarm.getContext('2d');
        for (let i = 0; i < set.length; i += 1) {
          if (set[i].naturalWidth) wc.drawImage(set[i], 0, 0, bgWarm.width, bgWarm.height);
        }
      });
    }
    function bgReady(t) {
      const set = bgImgs[t];
      if (!set) return false;
      for (let i = 0; i < 4; i += 1) { if (!set[i].complete || !set[i].naturalWidth) return false; }
      return true;
    }
    let bgVis = 0;         // esimene ilmumine 0..1
    const bgWarm = document.createElement('canvas');   // nähtamatu soojendus: pildid dekodeeritakse ja joonistatakse ühe korra
    const colors = opts.colors || { a: '#2563eb', b: '#f2b632' };
    const inks = opts.ink || { a: '#ffffff', b: '#16181a' };
    let sheet = null;
    let vanCache = null;
    // Kitsas vaade (alla 700 px või portree): uksed joonistatakse kokkusurutult, et need ei lõikuks ära
    let narrow = false;
    let doorF = 1;
    let vignette = null;
    // Iga spritelehe ruudu külgede värvid (k * 2 + v), arvutatakse ühe korra
    const sideTone = [];
    // Kastide külgede joonistuse töömälu, kaadris uusi objekte ei tehta
    const bxX = new Float32Array(PERSPECTIVE.max);
    const bxY = new Float32Array(PERSPECTIVE.max);
    const bxD = new Float32Array(PERSPECTIVE.max);
    const bxK = new Int8Array(PERSPECTIVE.max);
    const bxV = new Int8Array(PERSPECTIVE.max);
    const bxG = new Float32Array(PERSPECTIVE.max);
    const bxT = new Float32Array(PERSPECTIVE.max);   // ekspressi taimer 0..1, -1 = pole ekspress
    const bxW = new Float32Array(PERSPECTIVE.max);   // võnkumise nihe pärast ümardamist
    const bxS = new Float32Array(PERSPECTIVE.max);   // lamenemine (scaleY), 1 = tavaline
    const bxGl = new Int8Array(PERSPECTIVE.max);     // 1 = klaasipakk, 2 = purunenud klaas, 3 = avatud üllatuskast
    const bxA = new Float32Array(PERSPECTIVE.max);   // üllatuskasti õõtsumine (radiaan)
    const bxOrder = new Int16Array(PERSPECTIVE.max);
    let bxN = 0;
    // Kohavihje (ghost): kuni 4 kasti, joonistatakse enne päris kaste
    const gX = new Float32Array(8);
    const gY = new Float32Array(8);
    const gD = new Float32Array(8);
    const gK = new Int8Array(8);
    const gV = new Int8Array(8);
    const gLand = new Int8Array(8);
    const gMask = new Int8Array(36);   // paki ruudud 6x6 ruudustikul (1 ruudu ääris), kontuuri arvutuseks
    let gN = 0;
    let vpX = 0;
    let vpY = 0;
    const fbTone = { bottom: shade([201, 154, 96], PERSPECTIVE.bottom), side: shade([201, 154, 96], PERSPECTIVE.side), top: shade([201, 154, 96], PERSPECTIVE.top), front: shade([201, 154, 96], 1) };

    function shade(rgb, f) {
      return 'rgb(' + Math.round(rgb[0] * f) + ',' + Math.round(rgb[1] * f) + ',' + Math.round(rgb[2] * f) + ')';
    }

    // Iga ruudu keskmine värv. Väga tumedad täpid (sangaaugud, vöötkood, tekst) jäetakse välja,
    // et külg oleks paki enda värvi, mitte liiga tume.
    function tileAverage(sc, k, v) {
      const m = Math.round(PX * 0.06);
      const w = PX - m * 2;
      const d = sc.getImageData(k * PX + m, v * PX + m, w, w).data;
      let r = 0, g = 0, b = 0, n = 0, r2 = 0, g2 = 0, b2 = 0, n2 = 0;
      for (let i = 0; i < d.length; i += 12) {
        if (d[i + 3] < 200) continue;
        r2 += d[i]; g2 += d[i + 1]; b2 += d[i + 2]; n2 += 1;
        if (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11 < 70) continue;
        if (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11 > 240) continue;
        r += d[i]; g += d[i + 1]; b += d[i + 2]; n += 1;
      }
      if (n > 12) return [r / n, g / n, b / n];
      return n2 > 0 ? [r2 / n2, g2 / n2, b2 / n2] : null;
    }

    function buildSideTones() {
      sideTone.length = 0;
      const sc = sheet.getContext('2d', { willReadFrequently: true });
      for (let k = 0; k < 8; k += 1) {
        for (let v = 0; v < 2; v += 1) {
          let rgb = null;
          try { rgb = tileAverage(sc, k, v); } catch (_) {}
          sideTone[k * 2 + v] = rgb ? {
            front: shade(rgb, 1),
            bottom: shade(rgb, PERSPECTIVE.bottom),
            side: shade(rgb, PERSPECTIVE.side),
            top: shade(rgb, PERSPECTIVE.top)
          } : null;
        }
      }
    }

    function logoReady() { return Boolean(logoImg && logoImg.img.naturalWidth); }
    function stickerImg() {
      const im = logoReady() ? logoImg : markImg;
      return im && im.img.naturalWidth ? im.img : null;
    }
    function hexLum(hex) {
      const n = parseInt(String(hex).replace('#', ''), 16) || 0;
      return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
    }
    // Logo keskmine heledus (ühe korra), et valida kontuur või plaat
    function measureLogo() {
      if (!logoReady()) return;
      try {
        const t = document.createElement('canvas');
        t.width = t.height = 24;
        const tc = t.getContext('2d', { willReadFrequently: true });
        tc.drawImage(logoImg.img, 0, 0, 24, 24);
        const d = tc.getImageData(0, 0, 24, 24).data;
        let sum = 0; let n = 0;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] < 128) continue;
          sum += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
          n += 1;
        }
        logoLum = n ? sum / n : 0.5;
      } catch (_) { logoLum = 0.5; }
    }
    // Logo säilitab kuvasuhte ja mahub kasti
    function fitSize(img, maxW, maxH) {
      const r = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
      return { w: img.naturalWidth * r, h: img.naturalHeight * r };
    }
    function roundRectPath(c, x, y, w, h, r) {
      c.beginPath();
      c.moveTo(x + r, y);
      c.arcTo(x + w, y, x + w, y + h, r);
      c.arcTo(x + w, y + h, x, y + h, r);
      c.arcTo(x, y + h, x, y, r);
      c.arcTo(x, y, x + w, y, r);
      c.closePath();
    }
    // Kliendivärvi pakile: logo 62 % laiusest, kontrasti järgi kas halo või valge plaat
    function drawLogoOnPack(c, x, y, packColor) {
      const sz = fitSize(logoImg.img, PX * 0.62, PX * 0.62);
      const lp = hexLum(packColor);
      if (Math.abs(lp - logoLum) < 0.3) {
        const pad = 8 * PU;
        c.fillStyle = 'rgba(255, 255, 255, .94)';
        roundRectPath(c, x - sz.w / 2 - pad, y - sz.h / 2 - pad, sz.w + pad * 2, sz.h + pad * 2, 8 * PU);
        c.fill();
      } else {
        c.shadowColor = logoLum > lp ? 'rgba(20, 22, 26, .75)' : 'rgba(255, 255, 255, .95)';
        c.shadowBlur = 5 * PU;
      }
      c.drawImage(logoImg.img, x - sz.w / 2, y - sz.h / 2, sz.w, sz.h);
      c.shadowColor = 'transparent';
      c.shadowBlur = 0;
    }

    function buildSheet() {
      if (!packImg.img.naturalWidth) return;
      sheet = document.createElement('canvas');
      sheet.width = PX * 8;
      sheet.height = PX * 2;
      const c = sheet.getContext('2d');
      c.drawImage(packImg.img, 0, 0, sheet.width, sheet.height);
      [[2, colors.a, inks.a], [4, colors.b, inks.b]].forEach(function (t) {
        c.globalCompositeOperation = 'multiply';
        c.fillStyle = t[1];
        c.fillRect(t[0] * PX, 0, PX, PX * 2);
        c.globalCompositeOperation = 'source-over';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        for (let v = 0; v < 2; v += 1) {
          const x = (t[0] + .5) * PX;
          const y = (v + .5) * PX;
          if (logoReady()) {
            drawLogoOnPack(c, x, y, t[1]);
          } else if (t[0] === 2) {
            c.fillStyle = t[2];
            c.font = '800 ' + Math.round(((opts.mark || '').length > 1 ? 58 : 74) * PU) + 'px Gabarito, sans-serif';
            c.fillText(opts.mark || '', x, y + 5 * PU);
          } else {
            c.fillStyle = 'rgba(255, 255, 255, .88)';
            c.fillRect(t[0] * PX + 8 * PU, y - 17 * PU, PX - 16 * PU, 34 * PU);
            c.fillStyle = '#1b1d1f';
            for (let n = 0; n < 12; n += 1) c.fillRect(t[0] * PX + (18 + n * 8) * PU, y - 10 * PU, (2 + (n * 7 + v) % 4) * PU, 20 * PU);
          }
        }
      });
      // Ekspresspakk: kliendi logo väike, tumeda kontuuriga
      if (logoReady()) {
        for (let v = 0; v < 2; v += 1) {
          const sz = fitSize(logoImg.img, PX * 0.4, PX * 0.4);
          const x = 7.5 * PX;
          const y = (v + 0.5) * PX;
          c.shadowColor = 'rgba(20, 22, 26, .95)';
          c.shadowBlur = 3 * PU;
          c.drawImage(logoImg.img, x - sz.w / 2, y - sz.h / 2, sz.w, sz.h);
          c.drawImage(logoImg.img, x - sz.w / 2, y - sz.h / 2, sz.w, sz.h);
          c.shadowColor = 'transparent';
          c.shadowBlur = 0;
        }
      }
      buildSideTones();
      cargoDirty = true;
    }

    function buildVan() {
      if (!vanImg.img.naturalWidth) return;
      const d = Math.min(window.devicePixelRatio || 1, 2);
      const k = Math.min(1.2, cellSize / VAN.cell * d);
      vanCache = document.createElement('canvas');
      vanCache.width = Math.round(VAN.w * k);
      vanCache.height = Math.round(VAN.h * k);
      const c = vanCache.getContext('2d');
      c.imageSmoothingQuality = 'high';
      const W = vanCache.width;
      const H = vanCache.height;
      if (maskImg.img.naturalWidth) {
        c.drawImage(maskImg.img, 0, 0, W, H);
        c.globalCompositeOperation = 'source-in';
        c.fillStyle = opts.body || colors.a;
        c.fillRect(0, 0, W, H);
        c.globalCompositeOperation = 'destination-over';
        c.fillStyle = '#fff';
        c.fillRect(0, 0, W, H);
        c.globalCompositeOperation = 'multiply';
        c.drawImage(vanImg.img, 0, 0, W, H);
      } else {
        c.drawImage(vanImg.img, 0, 0, W, H);
      }
      if (layersOn) lightVan(c, W, H, k);
      // Kihid värvisid ka läbipaistvat ala: kaubiku enda kuju lõikab selle ära
      c.globalCompositeOperation = 'destination-in';
      c.drawImage(vanImg.img, 0, 0, W, H);
      c.globalCompositeOperation = 'source-over';
      c.scale(k, k);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#16181a';
      c.font = '700 32px "Instrument Sans", sans-serif';
      c.fillText('PAKK 24', 572, 1101);
      buildSticker(k);
      if (doorF < 1) squeezeDoors(k);
    }

    // Kaubiku pilt kolmes tükis: kere jääb samaks, uksed kitsamaks (nagu rohkem lahti)
    function squeezeDoors(k) {
      const src = Math.round(DOOR_W * k);
      const side = Math.round(DOOR_W * doorF * k);
      const mid = vanCache.width - 2 * src;
      const H = vanCache.height;
      const cv = document.createElement('canvas');
      cv.width = mid + 2 * side;
      cv.height = H;
      const g = cv.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(vanCache, 0, 0, src, H, 0, 0, side, H);
      g.drawImage(vanCache, src, 0, mid, H, side, 0, mid, H);
      g.drawImage(vanCache, src + mid, 0, src, H, side + mid, 0, side, H);
      vanCache = cv;
    }

    // Valgus ja sügavus: varjud, soe toon, lambid, tume äär mängu ala ümber ja tumedamad uksed. Jookseb ainult küpsetamisel.
    function lightVan(c, W, H, k) {
      const layer = function (g, im, mode, alpha) {
        if (!im || !im.img.naturalWidth) return;
        g.globalCompositeOperation = mode;
        g.globalAlpha = alpha;
        g.drawImage(im.img, 0, 0, W, H);
        g.globalAlpha = 1;
      };
      const plain = document.createElement('canvas');   // kihtideta pilt: siit taastatakse märk ja tuled
      plain.width = W;
      plain.height = H;
      plain.getContext('2d').drawImage(c.canvas, 0, 0);
      layer(c, aoImg, 'multiply', 0.62);
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = 'rgb(255, 252, 237)';
      c.fillRect(0, 0, W, H);
      layer(c, glowImg, 'screen', 0.55);
      // Tume äär ainult mängu ala ja selle raami ümber: kiht surutakse avause ristkülikule
      if (edgeImg && edgeImg.img.naturalWidth) {
        c.globalCompositeOperation = 'multiply';
        c.globalAlpha = 0.3;
        c.drawImage(edgeImg.img, (VAN.x - 24) * k, (VAN.y - 24) * k, (COLS * VAN.cell + 48) * k, (ROWS * VAN.cell + 48) * k);
        c.globalAlpha = 1;
      }
      // Uksepaneelid 55 % heledusele (parem uks on vasaku peegeldus)
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = 'rgb(140, 140, 140)';
      [false, true].forEach(function (mirror) {
        c.beginPath();
        DOOR.forEach(function (p, i) {
          const x = (mirror ? VAN.w - p[0] : p[0]) * k;
          if (i) c.lineTo(x, p[1] * k); else c.moveTo(x, p[1] * k);
        });
        c.closePath();
        c.fill();
      });
      // Märk ja tuled jäävad sama heledaks kui kihtideta
      c.globalCompositeOperation = 'source-over';
      KEEP_LIT.forEach(function (q) {
        c.save();
        c.beginPath();
        roundRectPath(c, q[0] * k, q[1] * k, q[2] * k, q[3] * k, q[4] * k);
        c.clip();
        c.clearRect(0, 0, W, H);
        c.drawImage(plain, 0, 0);
        c.restore();
      });
    }

    // Uksekleebis eraldi pildina, et seda saaks sissejuhatuses "lüüa" kohale
    function buildSticker(kk) {
      stickerCv = null;
      const st = stickerImg();
      if (!st) return;
      const panelW = 165;
      const sz = fitSize(st, panelW * 0.62, panelW * 0.62);
      const pad = 10;
      const m = 24;
      const W = sz.w + pad * 2 + m * 2;
      const H = sz.h + pad * 2 + m * 2;
      stickerCv = document.createElement('canvas');
      stickerCv.width = Math.max(1, Math.round(W * kk));
      stickerCv.height = Math.max(1, Math.round(H * kk));
      const c = stickerCv.getContext('2d');
      c.scale(kk, kk);
      c.shadowColor = 'rgba(0, 0, 0, .3)';
      c.shadowBlur = 14;
      c.shadowOffsetY = 4;
      c.fillStyle = '#ffffff';
      roundRectPath(c, m, m, sz.w + pad * 2, sz.h + pad * 2, 14);
      c.fill();
      c.shadowColor = 'transparent';
      c.shadowBlur = 0;
      c.shadowOffsetY = 0;
      c.drawImage(st, m + pad, m + pad, sz.w, sz.h);
      stickerU = { w: W, h: H, k: kk };
    }

    function easeOutCubic(x) { const y = 1 - Math.max(0, Math.min(1, x)); return 1 - y * y * y; }

    // Kaubiku brändi nimi katusel ja uksekleebised joonistatakse igal kaadril (kiired), et need saaks sissejuhatuses animeerida
    function drawVanBrand(bx, by, k) {
      const cine = hold === 'intro' && cineT >= 0 && !cineCalm;
      if (opts.brand) {
        const full = String(opts.brand).slice(0, 22);
        let n = full.length;
        if (cine && cineT < CINE.slam + 0.5) n = cineT < CINE.slam ? 0 : Math.min(full.length, Math.ceil((cineT - CINE.slam) / 0.5 * full.length));
        let fs = 38 * k;
        ctx.font = '800 ' + fs.toFixed(1) + 'px Gabarito, sans-serif';
        let w = ctx.measureText(full).width;
        if (w > 440 * k) { fs *= 440 * k / w; ctx.font = '800 ' + fs.toFixed(1) + 'px Gabarito, sans-serif'; w = 440 * k; }
        const x0 = bx + (572 - VAN.x) * k - w / 2;
        const y0 = by + (73 - VAN.y) * k;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = inks.a;
        if (n > 0) {
          const part = full.slice(0, n);
          ctx.fillText(part, x0, y0);
          if (cine && n < full.length + 1) {
            const lx = x0 + ctx.measureText(part).width;
            const ga = Math.max(0, 1 - ((cineT - CINE.slam) / 0.5 * full.length - (n - 1)));
            ctx.fillStyle = 'rgba(255, 255, 255, ' + (0.7 * ga).toFixed(2) + ')';
            ctx.fillRect(lx - fs * 0.12, y0 - fs * 0.45, fs * 0.12, fs * 0.9);
          }
        }
        ctx.textAlign = 'center';
      }
      if (!stickerCv) return;
      let sc = 1;
      let al = 1;
      if (cine) {
        const u = (cineT - CINE.slam) / CINE.slamDur;
        if (u < 0) al = 0;
        else sc = 1.6 - 0.6 * easeOutCubic(u);
        al = u < 0 ? 0 : Math.min(1, u * 3);
      }
      if (al <= 0) return;
      if (doorF < 1) sc *= Math.max(0.55, doorF);   // kitsal uksel väiksem, aga loetav
      const dw = stickerU.w * k * sc;
      const dh = stickerU.h * k * sc;
      const lx0 = DOOR_W - (DOOR_W - 144) * doorF;   // kleebiste keskkohad ustel
      const rx0 = VAN.w - DOOR_W + (992 - (VAN.w - DOOR_W)) * doorF;
      ctx.globalAlpha = al;
      [[lx0, 760, -2], [rx0, 760, 2]].forEach(function (p) {
        ctx.save();
        ctx.translate(bx + (p[0] - VAN.x) * k, by + (p[1] - VAN.y) * k);
        ctx.rotate(p[2] * Math.PI / 180);
        ctx.drawImage(stickerCv, -dw / 2, -dh / 2, dw, dh);
        ctx.restore();
      });
      ctx.globalAlpha = 1;
      if (cine && !cineSlam && cineT >= CINE.slam + CINE.slamDur) {
        cineSlam = true;
        [[lx0, 760], [rx0, 760]].forEach(function (p) {
          const px = bx + (p[0] - VAN.x) * k;
          const py = by + (p[1] - VAN.y) * k + cellSize * 1.2;
          for (let i = 0; i < 5; i += 1) addPuff(px + (i - 2) * cellSize * 0.4, py, cellSize * 0.18, cellSize * 0.9, (i - 2) * cellSize * 0.8, -cellSize * 0.2, 0.5, '#efe6d4');
        });
      }
    }

    // Laelambid süttivad ükshaaval (kerge vilkumine enne püsivat valgust)
    function drawCineLamps(bx, by) {
      const lamps = [[2.5, 0.35, 7.35, 0.7, CINE.lamp1], [3.5, 1.15, 6.4, 1.45, CINE.lamp2]];
      for (let i = 0; i < lamps.length; i += 1) {
        const L = lamps[i];
        const x = bx + L[0] * cellSize;
        const y = by + L[1] * cellSize;
        const w = (L[2] - L[0]) * cellSize;
        const h = Math.max(4, (L[3] - L[1]) * cellSize);
        const u = cineT - L[4];
        let on = 0;
        if (u > 0) on = u < 0.18 ? (Math.sin(u * 90) > -0.2 ? 0.5 : 0.1) : 1;
        ctx.fillStyle = 'rgba(14, 12, 12, ' + (0.8 * (1 - on)).toFixed(2) + ')';
        ctx.fillRect(x - 3, y - 2, w + 6, h + 4);
        if (on > 0) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = 'rgba(255, 190, 110, ' + (0.45 * on).toFixed(2) + ')';
          ctx.fillRect(x - 4, y - 3, w + 8, h + 6);
          const cone = ctx.createLinearGradient(0, y + h, 0, y + h + cellSize * 3);
          cone.addColorStop(0, 'rgba(255, 226, 170, ' + (0.2 * on).toFixed(2) + ')');
          cone.addColorStop(1, 'rgba(255, 226, 170, 0)');
          ctx.fillStyle = cone;
          ctx.beginPath();
          ctx.moveTo(x, y + h);
          ctx.lineTo(x + w, y + h);
          ctx.lineTo(x + w * 1.12, y + h + cellSize * 3);
          ctx.lineTo(x - w * 0.12, y + h + cellSize * 3);
          ctx.closePath();
          ctx.fill();
          ctx.globalCompositeOperation = 'source-over';
        }
      }
    }

    // Ekraanikiht: tume, vinjett, valgusvihk, viirud, loendus, tempel, sähvatus
    function drawCineOver() {
      const t = cineT;
      if (cineCalm) return;
      const m = Math.min(cw, ch);
      let dark = 0;
      if (t < 0.4) dark = 0.92;
      else if (t < 1.0) dark = 0.92 * (1 - easeOutCubic((t - 0.4) / 0.6));
      if (dark > 0.01) {
        ctx.fillStyle = 'rgba(6, 6, 10, ' + dark.toFixed(3) + ')';
        ctx.fillRect(0, 0, cw, ch);
      }
      const va = t < 1.5 ? 0.55 * (1 - Math.max(0, (t - 1.0) / 0.5)) : 0;
      if (va > 0.01) {
        const g = ctx.createRadialGradient(cw / 2, ch / 2, m * 0.25, cw / 2, ch / 2, Math.max(cw, ch) * 0.7);
        g.addColorStop(0, 'rgba(0, 0, 0, 0)');
        g.addColorStop(1, 'rgba(0, 0, 0, ' + va.toFixed(3) + ')');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, cw, ch);
      }
      if (t < 0.4) {
        const bxp = -cw * 0.3 + (cw * 1.6) * (t / 0.4);
        ctx.fillStyle = 'rgba(255, 244, 220, .16)';
        ctx.beginPath();
        ctx.moveTo(bxp, 0);
        ctx.lineTo(bxp + cw * 0.18, 0);
        ctx.lineTo(bxp + cw * 0.1, ch);
        ctx.lineTo(bxp - cw * 0.08, ch);
        ctx.closePath();
        ctx.fill();
      }
      if (t >= 0.4 && t < 1.0) {
        const p = (t - 0.4) / 0.6;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        for (let gi = 0; gi < 3; gi += 1) {
          ctx.globalAlpha = Math.max(0, (1 - p) * (0.3 - gi * 0.08));
          ctx.beginPath();
          for (let i = 0; i < 18; i += 1) {
            const an = (i / 18) * Math.PI * 2 + gi * 0.11;
            const r0 = m * (0.38 + gi * 0.07 + p * 0.1);
            const r1 = r0 + m * (0.28 - gi * 0.05);
            ctx.moveTo(cw / 2 + Math.cos(an) * r0, ch / 2 + Math.sin(an) * r0 * 1.1);
            ctx.lineTo(cw / 2 + Math.cos(an) * r1, ch / 2 + Math.sin(an) * r1 * 1.1);
          }
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      if (t >= CINE.count && t < CINE.stamp) {
        const idx = Math.min(2, Math.floor((t - CINE.count) / CINE.countStep));
        const u = ((t - CINE.count) - idx * CINE.countStep) / CINE.countStep;
        const num = String(3 - idx);
        const fs = m * 0.34 * (1.18 - 0.18 * easeOutCubic(u * 2));
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '800 ' + Math.round(fs) + 'px Gabarito, sans-serif';
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(4, fs * 0.08);
        ctx.strokeStyle = 'rgba(18, 16, 36, .85)';
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = Math.min(1, 1.6 - u);
        ctx.strokeText(num, cw / 2, ch / 2);
        ctx.fillText(num, cw / 2, ch / 2);
        ctx.globalAlpha = Math.max(0, 0.7 * (1 - u));
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cw / 2, ch / 2, m * (0.16 + 0.34 * u), 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      if (t >= CINE.stamp) {
        const u = (t - CINE.stamp) / (CINE.total - CINE.stamp);
        const pop = 1 + 0.35 * (1 - easeOutCubic(u * 3));
        ctx.save();
        ctx.translate(cw / 2, ch / 2);
        ctx.rotate(-6 * Math.PI / 180);
        ctx.scale(pop, pop);
        const fs = m * 0.15;
        ctx.font = '800 ' + Math.round(fs) + 'px Gabarito, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const tw = ctx.measureText('TARNE!').width;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-tw / 2 - fs * 0.4, -fs * 0.75, tw + fs * 0.8, fs * 1.5);
        ctx.strokeStyle = colors.a;
        ctx.lineWidth = Math.max(3, fs * 0.08);
        ctx.strokeRect(-tw / 2 - fs * 0.4, -fs * 0.75, tw + fs * 0.8, fs * 1.5);
        ctx.fillStyle = '#16181a';
        ctx.fillText('TARNE!', 0, 0);
        ctx.restore();
        const fl = Math.max(0, 0.85 - (t - CINE.stamp) * 4);
        if (fl > 0.01) {
          ctx.fillStyle = 'rgba(255, 255, 255, ' + fl.toFixed(3) + ')';
          ctx.fillRect(0, 0, cw, ch);
        }
      }
    }

    function drawSoundBtn() {
      if (!soundBtnEl) return;
      soundBtnEl.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z' + (soundOn ? 'M15.500 9a4.200 4.200 0 0 1 0 6M18.200 6.500a7.800 7.800 0 0 1 0 11' : 'M16 9.500l5 5M21 9.500l-5 5') + '"/></svg>';
    }
    drawSoundBtn();

    let cw = 240;
    let ch = 360;
    let cellSize = 24;
    let boardX = 0;
    let boardY = 0;

    function isPanelExiting() {
      const panel = container.closest('.ad-mod-gm-panel');
      return Boolean(panel && panel.classList.contains('is-exiting'));
    }

    function stopLoop() {
      if (rafId && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTs = 0;
      heldDir = 0;
      softDropHeld = false;
    }

    function buildResultPayload() {
      // Soodus tuleb täidetud peatustest: 10 % alates 1., 15 % alates 2., 20 % alates 3. peatusest
      const pct = codePct();
      return {
        module: 'parcel-tetris',
        score: score,
        lines: lines,
        level: level,
        bestCombo: bestCombo,
        expressCleared: expressCleared,
        surprises: surprisesOpened,
        elapsedSec: Math.round(elapsedSec),
        stopsDone: stopsDone,
        completed: finished,
        endReason: endReason,
        rewardCode: pct ? (opts.codePrefix || 'PAKK') + pct : ''
      };
    }

    function initRng() {
      seedBase = seedExplicit !== null ? seedExplicit : (Date.now() >>> 0);
      rng = mulberry32(seedBase);
      orderRng = mulberry32((seedBase ^ 0xA5A5A5A5) >>> 0);
      surpRng = mulberry32((seedBase ^ 0x5F3759DF) >>> 0);
      surveRng = mulberry32((seedBase ^ 0x2545F491) >>> 0);
    }

    function refillBag() {
      const idx = [0, 1, 2, 3, 4, 5, 6];
      for (let i = idx.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rng() * (i + 1));
        const t = idx[i]; idx[i] = idx[j]; idx[j] = t;
      }
      bag = bag.concat(idx);
    }

    function makePieceFromSpec(spec, isExpress, isGlass) {
      const shape = spec.shape.map(function (r) { return r.slice(); });
      return {
        spec: spec,
        id: spec.id,
        shape: shape,
        x: Math.floor((COLS - shape[0].length) / 2),
        y: 0,
        isExpress: Boolean(isExpress),
        isGlass: Boolean(isGlass),
        gift: '',
        fillN: 3,
        xid: 0,
        due: 0,
        k: isExpress ? EXPRESS : spec.k
      };
    }

    function clonePiece(p) {
      const q = makePieceFromSpec(p.spec, p.isExpress, p.isGlass);
      q.xid = p.xid;
      q.due = p.due;
      q.gift = p.gift;
      q.fillN = p.fillN;
      return q;
    }

    // Ekspresspaki taimer hakkab käima, kui pakk läheb mängu
    function activatePiece(p) {
      if (p && p.isExpress && !p.xid) {
        xidSeq += 1;
        p.xid = xidSeq;
        p.due = elapsedSec + EXPRESS_SECONDS;
      }
    }

    function createNextPieceObj() {
      if (bag.length === 0) refillBag();
      // Halastus: kui virn on kõrge ja I-paki pole 14 paki jooksul olnud, tuleb järgmiseks I
      let topRow = ROWS;
      for (let r = 0; r < ROWS && topRow === ROWS; r += 1) {
        for (let c = 0; c < COLS; c += 1) { if (grid[r][c]) { topRow = r; break; } }
      }
      // Üllatuskast: iga 8. paki asemel, kõige varem 3 paki järel ekspressist või klaasist. Pakijada seemet see ei kuluta.
      const eri = eriNow();
      const giftEvery = (eri && eri.giftEvery) || mod('giftEvery', SURP.every);
      if (featureOn('yllatus') && sinceGift >= giftEvery - 1 && sinceSpecial >= SURP.afterSpecial) {
        sinceGift = 0;
        return makeGiftPiece();
      }
      let pick;
      if (topRow <= MERCY.topRow && sinceI >= MERCY.since) {
        const at = bag.indexOf(0);
        if (at >= 0) bag.splice(at, 1);
        pick = 0;
      } else {
        pick = bag.shift();
      }
      sinceI = pick === 0 ? 0 : sinceI + 1;
      const spec = PIECES[pick];
      pieceCounter += 1;
      const exEvery = (eri && eri.expressEvery) || 4;
      const glEvery = (eri && eri.glassEvery) || 9;
      const isE = featureOn('express') && pieceCounter % exEvery === 0;
      const isG = featureOn('glass') && !isE && pieceCounter % glEvery === 0;
      sinceGift += 1;
      sinceSpecial = (isE || isG) ? 0 : sinceSpecial + 1;
      return makePieceFromSpec(spec, isE, isG);
    }

    // Kas seda liiki üllatus saab praeguses peatuses tulla
    function kindOpen(k) {
      if (k === 'laeng') return featureOn('fast');
      if (!SURP_FROM[k]) return true;
      return modeName === 'tarne' && stopIdx + 1 >= SURP_FROM[k];
    }

    // Valik tehakse avamisel: esimene kast on alati Brändiüllatus, siis esimese võimalusega veel avastamata uus üllatus
    function pickSurprise() {
      let kind = '';
      if (SURP_FORCE) kind = SURP_FORCE;
      else if (giftsMade === 0) kind = 'brand';
      const fillN = 3 + (surpRng() < 0.5 ? 0 : 1) + mod('fillExtra', 0);
      if (!kind) {
        const found = loadProgress().found;
        Object.keys(SURP_FROM).forEach(function (k) { if (!kind && kindOpen(k) && found.indexOf(k) < 0) kind = k; });
      }
      if (!kind) {
        let tot = 0;
        for (let i = 0; i < SURP_KINDS.length; i += 1) { if (kindOpen(SURP_KINDS[i][0])) tot += SURP_KINDS[i][1]; }
        let x = surpRng() * tot;
        for (let i = 0; i < SURP_KINDS.length; i += 1) {
          if (!kindOpen(SURP_KINDS[i][0])) continue;
          x -= SURP_KINDS[i][1];
          if (x < 0) { kind = SURP_KINDS[i][0]; break; }
        }
        if (!kind) kind = 'kuld';
      }
      giftsMade += 1;
      return { kind: kind, fillN: fillN };
    }

    function makeGiftPiece() {
      const q = makePieceFromSpec(GIFT_SPEC, false, false);
      q.gift = 'kast';
      return q;
    }

    function collides(piece, nx, ny, shapeOverride) {
      const sh = shapeOverride || piece.shape;
      for (let r = 0; r < sh.length; r += 1) {
        for (let c = 0; c < sh[r].length; c += 1) {
          if (!sh[r][c]) continue;
          const gx = nx + c;
          const gy = ny + r;
          if (gx < 0 || gx >= COLS || gy >= ROWS) return true;
          if (gy >= 0 && grid[gy][gx]) return true;
        }
      }
      return false;
    }

    function isGrounded(piece) {
      return Boolean(piece && collides(piece, piece.x, piece.y + 1));
    }

    function getGhostY(piece) {
      if (!piece) return 0;
      let gy = piece.y;
      while (!collides(piece, piece.x, gy + 1)) {
        gy += 1;
      }
      return gy;
    }

    function bumpLockReset() {
      if (current && isGrounded(current) && lockResets < MAX_LOCK_RESETS) {
        lockAccum = 0;
        lockResets += 1;
      }
    }

    function scored(n) { return Math.round(n * lockMult * (eriNow() ? mod('eriMult', ERI_MULT) : 1)); }

    function addScore(delta, fxX, fxY, labelOverride) {
      if (!delta) return;
      delta = scored(delta);
      score = Math.max(0, score + delta);
      if (bestScore > 0 && score > bestScore && !recordBrokenThisRun) {
        recordBrokenThisRun = true;
        playSfx('levelup');
        if (!Core.prefersReducedMotion()) {
          floaters.push({ x: cw / 2, y: boardY + cellSize * 3.4, text: 'Uus rekord!', life: 0, maxLife: 1.2 });
        }
      }
      if (score > bestScore) {
        bestScore = score;
        saveBestScore(bestScore);
      }
      if (labelOverride && !Core.prefersReducedMotion()) {
        floaters.push({ x: Math.max(boardX + 60, Math.min(boardX + COLS * cellSize - 60, fxX)), y: Math.max(24, fxY), text: labelOverride, life: 0, maxLife: 1.1 });
      }
      Core.emit(container, 'scorechange', { module: 'parcel-tetris', score: score, delta: delta }, opts.onScoreChange);
    }

    function spawnSparks(px, py, color, count) {
      if (Core.prefersReducedMotion()) return;
      for (let i = 0; i < count && sparks.length < FX.particleMax; i += 1) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * 115;
        sparks.push({
          x: px,
          y: py,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35,
          size: 2.5 + Math.random() * 3.5,
          color: color,
          life: 0,
          maxLife: 0.42 + Math.random() * 0.22
        });
      }
    }

    function logoHtml() {
      return opts.logo ? '<img class="pt-logo" src="' + Core.escapeHtml(opts.logo) + '" alt="">' : '';
    }

    function logRun(reason) {
      if (reason === 'force-win') return;
      const e = {
        aeg: new Date().toISOString(), raskus: diffKey, seeme: seedBase, kestus: Math.round(elapsedSec), peatusi: stopsDone, skoor: score,
        kaotus: runStat.loss || (reason === 'time' ? 'aeg sai läbi' : 'ei mahu'), esimeneRida: runStat.firstRow, yllatusi: surprisesOpened,
        hoia: runStat.holds, kiirtarne: runStat.fast, ekraan: window.innerWidth + 'x' + window.innerHeight
      };
      if (DEBUG_STOP > 1 || SURP_FORCE || SURVE_FAST > 1) e.test = true;   // testparameetriga mäng
      addLog(e);
    }

    // Üks lause: kui palju jäi järgmisest peatusest puudu ja kuidas see parimaga võrreldes läks
    function nearText() {
      const missing = Math.max(1, limitAt(stopsDone + 1) - score);
      const next = stopsDone < STOPS_SHOWN ? 'peatuseni ' + (stopsDone + 1) : 'järgmise peatuseni';
      const lead = 'Puudus ' + missing + ' punkti ' + next;
      if (stopsDone > runStat.prevBest) return 'Uus parim! ' + lead + '.';
      if (!runStat.prevBest) return lead + '.';
      return lead + ', sinu parim: ' + (runStat.prevBest > STOPS_SHOWN ? 'üle ' + STOPS_SHOWN + ' peatuse.' : runStat.prevBest + '. peatus.');
    }

    function retryRun() {
      const d = diffKey;
      reset();
      if (hold === 'start') beginRun(d);
      startMusic();
    }

    function copyLog(btn) {
      const text = JSON.stringify(loadLog().slice(-LOG_COPY));
      const done = function (ok) {
        btn.textContent = ok ? 'Kopeeritud' : 'Kopeerimine ei õnnestunud';
        const again = winEl.querySelector('[data-pt-retry]');
        if (again) again.focus({ preventScroll: true });   // enter alustab jälle uut mängu
      };
      const fallback = function () {
        const ta = document.createElement('textarea');
        ta.value = text;
        rootEl.appendChild(ta);
        ta.select();
        let ok = false;
        try { ok = document.execCommand('copy'); } catch (_) {}
        ta.remove();
        done(ok);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
      else fallback();
    }

    function finalButtons(reason, res) {
      const codeBtn = '<button type="button" data-pt-continue>Saada kood endale</button>';
      if (modeName === 'tarne' && reason !== 'force-win') {
        return '<button type="button" class="is-def" data-pt-retry>Proovi uuesti</button>' + (res.rewardCode ? codeBtn : '') + (DEBUG_UI ? '<button type="button" data-pt-copy>Kopeeri andmed</button>' : '');
      }
      if (modeName === 'klassika') return '<button type="button" class="is-def" data-pt-restart>Veel üks kord</button>';
      return codeBtn + '<button type="button" data-pt-restart>Veel üks kord</button>';
    }

    function finishGame(reason) {
      if (finished) return;
      finished = true;
      endReason = reason;
      heldDir = 0;
      softDropHeld = false;
      if (score > bestScore) {
        bestScore = score;
        saveBestScore(bestScore);
      }
      if (reason === 'force-win') {
        playSfx('clear');
        playSting('win');
      } else {
        playSting('lose');
      }
      updateHudDom();
      logRun(reason);
      const res = buildResultPayload();
      winEl.innerHTML =
        '<div class="pt-card" role="dialog" aria-label="Tulemus">' + logoHtml() + '<h4>' + (reason === 'force-win' ? 'Koorem on peal' : reason === 'time' ? 'Sprint lõppes' : modeName === 'tarne' ? 'Koorem täis' : 'Kaubik sai täis') + '</h4>' +
          '<p class="pt-card__stat"><strong>' + res.score + '</strong> punkti</p>' +
          '<p class="pt-card__meta">' + (res.score >= bestScore && res.score > 0 ? 'Sinu rekord' : 'Rekord ' + bestScore) + ', täis ridu: ' + res.lines + '</p>' +
          (modeName === 'tarne' ? '<p class="pt-card__meta">Aeg ' + clockText(elapsedSec) + '</p><p class="pt-card__meta">Peatusi läbitud: ' + shownStops(stopsDone) + '</p>' + (reason === 'force-win' ? '' : '<p class="pt-card__near">' + nearText() + '</p>') : '') +
          (surprisesOpened > 0 || featureOn('yllatus') ? '<p class="pt-card__meta">Üllatusi avatud: ' + surprisesOpened + '</p>' : '') +
          (modeName === 'tarne' ? '<p class="pt-card__meta">Avastatud: ' + loadProgress().found.length + '/' + COLLECT.length + '</p>' : '') +
          (res.rewardCode ? '<p class="pt-card__code">Sooduskood <strong>' + Core.escapeHtml(res.rewardCode) + '</strong></p>' : '<p class="pt-card__meta">' + (modeName === 'tarne' ? 'Sooduskoodi jaoks läbi vähemalt üks peatus.' : (modeName === 'sprint' ? 'Sooduskoodi jaoks vähemalt 600 punkti.' : 'Klassikas koodi ei ole.')) + '</p>') +
          '<div class="pt-card__actions">' + finalButtons(reason, res) + '</div></div>';
      winEl.hidden = false;
      cardAt = performance.now();
      winEl.querySelector('button').focus({ preventScroll: true });
      const payload = buildResultPayload();
      Core.emit(container, 'scorechange', { module: 'parcel-tetris', score: payload.score, delta: 0 }, opts.onScoreChange);
      Core.emit(container, 'complete', payload, opts.onComplete);
    }

    function drawMiniPreview(targetCtx, targetCanvas, piece) {
      if (!targetCtx || !targetCanvas) return;
      targetCtx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
      drawPieceIn(targetCtx, piece, 0, 0, targetCanvas.width, targetCanvas.height, 52);
    }

    // Esimene pakk täissuuruses ülal, kaks järgmist väiksemana all kõrvuti
    function drawNextQueue() {
      if (!nextCtx || !nextCanvas) return;
      const w = nextCanvas.width;
      const h = nextCanvas.height;
      const topH = nextCount > 3 ? Math.round(h * 0.44) : nextCount > 1 ? Math.round(h * 0.62) : h;
      nextCtx.clearRect(0, 0, w, h);
      drawPieceIn(nextCtx, nextQueue[0], 0, 0, w, topH, 52);
      if (nextCount < 2) return;
      if (nextCount > 3) {
        const third = Math.floor(w / 3);
        const rowH = Math.floor((h - topH) / 2);
        for (let i = 1; i < 6; i += 1) drawPieceIn(nextCtx, nextQueue[i], ((i - 1) % 3) * third, topH + Math.floor((i - 1) / 3) * rowH, third, rowH, 18);
        return;
      }
      const half = Math.floor(w / 2);
      drawPieceIn(nextCtx, nextQueue[1], 0, topH, half, h - topH, 28);
      drawPieceIn(nextCtx, nextQueue[2], half, topH, w - half, h - topH, 28);
    }

    function refillQueue() {
      while (nextQueue.length < nextCount) nextQueue.push(createNextPieceObj());
    }

    function takeNextPiece() {
      const p = nextQueue.shift() || createNextPieceObj();
      refillQueue();
      return p;
    }

    function drawPieceIn(targetCtx, piece, rx, ry, w, h, maxSz) {
      if (!piece) return;
      const sh = piece.spec ? piece.spec.shape : piece.shape;
      const pw = sh[0].length;
      const ph = sh.length;
      const sz = Math.min(Math.floor((w - 6) / pw), Math.floor((h - 4) / ph), maxSz);
      const ox = rx + Math.floor((w - pw * sz) * 0.5);
      const oy = ry + Math.floor((h - ph * sz) * 0.5);
      for (let r = 0; r < ph; r += 1) {
        for (let c = 0; c < pw; c += 1) {
          if (sh[r][c]) {
            drawPack(targetCtx, ox + c * sz, oy + r * sz, sz, piece.k, (r + c) % 2);
          }
        }
      }
    }

    function syncHoldAvailabilityUi() {
      const used = Boolean(holdUsedThisTurn);
      if (holdBtnWrap) {
        holdBtnWrap.classList.toggle('is-used', used);
        holdBtnWrap.classList.toggle('is-ready', !used);
        holdBtnWrap.setAttribute('aria-disabled', used ? 'true' : 'false');
      }
    }

    function spawnNextPiece() {
      current = takeNextPiece();
      activatePiece(current);
      visualX = current.x;
      visualY = current.y - (Core.prefersReducedMotion() ? 0 : FX.spawnLift);
      holdUsedThisTurn = false;
      lockAccum = 0;
      lockResets = 0;
      dropAccum = 0;
      drawNextQueue();
      drawMiniPreview(holdCtx, holdCanvas, heldPiece);
      syncHoldAvailabilityUi();
      if (collides(current, current.x, current.y)) {
        topOut();
      }
    }

    function holdCurrentPiece() {
      if (!current || finished || phase !== 'play' || holdUsedThisTurn) return;
      const prevCurrent = clonePiece(current);
      const hadHeld = Boolean(heldPiece);
      const ovx = visualX;
      const ovy = visualY;
      if (heldPiece) {
        current = clonePiece(heldPiece);
        heldPiece = prevCurrent;
      } else {
        heldPiece = prevCurrent;
        current = takeNextPiece();
        drawNextQueue();
      }
      activatePiece(current);
      visualX = current.x;
      visualY = current.y;
      if (!Core.prefersReducedMotion()) {
        const slot = holdSlotCenter();
        addFlyer(prevCurrent, boardX + (ovx + prevCurrent.shape[0].length * 0.5) * cellSize, boardY + (ovy + prevCurrent.shape.length * 0.5) * cellSize, slot.x, slot.y, cellSize, cellSize * 0.55);
        if (hadHeld) {
          addFlyer(current, slot.x, slot.y, boardX + (current.x + current.shape[0].length * 0.5) * cellSize, boardY + (current.y + current.shape.length * 0.5) * cellSize, cellSize * 0.55, cellSize);
          holdHideT = FX.hold;
        } else {
          visualY = current.y - FX.spawnLift;
        }
      }
      holdUsedThisTurn = true;
      runStat.holds += 1;
      lockAccum = 0;
      lockResets = 0;
      dropAccum = 0;
      drawMiniPreview(holdCtx, holdCanvas, heldPiece);
      syncHoldAvailabilityUi();
      playSfx('rotate');
      if (collides(current, current.x, current.y)) {
        topOut();
      }
    }

    function currentLevel() { return LEVELS[Math.min(stopIdx, LEVELS.length - 1)]; }

    function sprintPct() {
      let pct = 0;
      for (let i = 0; i < SPRINT.codes.length; i += 1) { if (score >= SPRINT.codes[i][0]) pct = SPRINT.codes[i][1]; }
      return pct;
    }

    function codePct() {
      if (modeName === 'tarne') return LEVEL_PCT[Math.min(3, stopsDone)];
      if (modeName === 'sprint') return sprintPct();
      return 0;
    }

    function limitAt(n) { return stopLimit(n, DIFFS[diffKey].limit); }

    function shownStops(n) { return n > STOPS_SHOWN ? STOPS_SHOWN + '+' : String(n); }

    function clockText(sec) {
      const t = Math.round(sec);
      return Math.floor(t / 60) + ':' + (t % 60 < 10 ? '0' : '') + (t % 60);
    }

    function updateStopHud() {
      if (!stopTitleEl) return;
      const left = timeLimit === Infinity ? Infinity : Math.max(0, Math.ceil(timeLimit - levelT));
      lastTimeShown = left;
      hudScore = score;
      let title; let text; let frac = 0; let segDone = 0;
      if (modeName === 'tarne') {
        const limit = limitAt(stopsDone + 1);
        const from = limitAt(stopsDone);
        title = 'Tarnepiir ' + limit;
        text = 'Peatus ' + (stopsDone + 1) + ': veel ' + Math.max(0, limit - score) + ' punkti';
        frac = Math.max(0, Math.min(1, (score - from) / (limit - from)));
        segDone = stopsDone;
      } else if (modeName === 'sprint') {
        title = 'Sprint';
        text = 'Kood: 600 p 10 %, 1200 p 15 %, 2000 p 20 %';
        frac = Math.min(1, score / 2000);
        segDone = sprintPct() / 5 - 1;
      } else {
        title = 'Klassika';
        text = 'Lõputu mäng, ainult punktid';
      }
      stopTitleEl.textContent = title;
      stopTimeEl.textContent = left === Infinity ? '' : left + ' s';
      stopTextEl.textContent = text;
      if (gfillEl) gfillEl.style.width = (frac * 100).toFixed(0) + '%';
      for (let i = 0; i < goalSegs.length; i += 1) goalSegs[i].style.width = (i < segDone ? 100 : 0) + '%';
    }

    // Skoor ületas tarnepiiri: uksed kinni
    function startHalt() {
      stopsDone += 1;
      const pr = loadProgress();
      pr.best[diffKey] = Math.max(pr.best[diffKey], stopsDone);
      saveProgress(pr);
      phase = 'stop';
      phaseT = 0;
      shipped = false;
      stopBanner = 'Peatus ' + stopsDone + ' läbitud';
      bonusPending = !glassBrokeStop && featureOn('bonus');
      glassBrokeStop = false;
      surve = 0;
      surveGrace = 0;
      surveWarned = false;
      heldDir = 0;
      softDropHeld = false;
      if (DEBUG_SFX) console.log('[pakiladu] stop ' + stopsDone);
      playSfx('levelup');
      buzz(30);
      updateStopHud();
    }

    // Alumised read on tarnitud: sõidavad sügavusse, ülejäänud vajuvad alla
    function shipRows() {
      shipped = true;
      const n = HALT.rows;
      const calm = Core.prefersReducedMotion();
      let any = false;
      for (let r = ROWS - n; r < ROWS; r += 1) {
        if (!grid[r].some(Boolean)) continue;
        any = true;
        pushed.push({ y: r, cells: grid[r], t: 0, slot: (ROWS - 1 - r) % CARGO_SLOTS });
      }
      if (!any) return;
      const offs = new Array(ROWS).fill(n);
      const top = [];
      for (let i = 0; i < n; i += 1) top.push(new Array(COLS).fill(null));
      grid = top.concat(grid.slice(0, ROWS - n));
      landN = 0;
      settle = calm ? null : { offs: offs, t: 0 };
      if (current) {
        while (collides(current, current.x, current.y)) current.y -= 1;
      }
      playSfx('clear');
    }

    // Peatus läbi (ka pärast bonusvooru): järgmine algab kõrgema piiriga
    function finishHalt() {
      if (!shipped) shipRows();
      stopIdx = stopsDone;
      applyDiff();
      surve = 0;
      surveGrace = 0;
      surveWarned = false;
      surveCalm = SURVE.calm;
      phase = 'play';
      phaseT = 0;
      updateFeatures(false);
      startIntro();
      updateStopHud();
      updateHudDom();
      showNews();
    }

    // ---------- Tagumine surve ----------
    function surveSeconds() {
      const list = SURVE.seconds;
      let base = list[Math.min(stopIdx, list.length - 1)];
      const late = stopIdx + 1 - LATE.from;
      if (late > 0) base = Math.max(Math.min(base, LATE.minSec), base * Math.pow(LATE.faster, late));
      return base * DIFFS[diffKey].fill / SURVE_FAST;
    }

    function updateSurve(dt) {
      if (surveGrace > 0) {
        surveGrace -= dt;
        if (surveGrace <= 0) { surveGrace = 0; pushSurveRow(true); }
        return;
      }
      if (surveCalm > 0) { surveCalm -= dt * SURVE_FAST; return; }
      if (kulmT > 0) return;
      surve = Math.min(1, surve + dt / surveSeconds());
      if (surve >= SURVE.warn) {
        if (!surveWarned) { surveWarned = true; rumble(); }
      } else surveWarned = false;
      if (surve >= 1) pushSurveRow(false);
    }

    // Põhjast tuleb üks lisarida (8 pakki, 2 auku, mitte kõrvuti). Kui ülemine rida on täis, saab mängija kõigepealt armuaega.
    function pushSurveRow(afterGrace) {
      if (grid[0].some(Boolean)) {
        if (afterGrace) { topOut('lisarida'); return; }
        surveGrace = SURVE.grace;
        rumble();
        floaters.push({ x: boardX + COLS * cellSize * 0.5, y: boardY + cellSize * 3, text: 'Viimane võimalus', life: 0, maxLife: 1.0 });
        return;
      }
      const hole = Math.floor(surveRng() * COLS);
      const others = [];
      for (let c = 0; c < COLS; c += 1) { if (Math.abs(c - hole) >= 2) others.push(c); }
      const hole2 = others[Math.floor(surveRng() * others.length)];
      const row = new Array(COLS).fill(null);
      for (let c = 0; c < COLS; c += 1) {
        if (c === hole || c === hole2) continue;
        row[c] = { k: Math.floor(surveRng() * 7), v: c % 2, isExpress: false, due: 0, xid: 0, glass: 0, gift: '' };
      }
      grid = grid.slice(1);
      grid.push(row);
      landN = 0;
      surve = 0;
      surveWarned = false;
      surveRows += 1;
      const calm = Core.prefersReducedMotion();
      settle = calm ? null : { offs: new Array(ROWS).fill(-1), t: 0 };
      if (current) {
        while (collides(current, current.x, current.y)) current.y -= 1;
        visualY = Math.min(visualY, current.y);
        lockAccum = 0;
      }
      if (DEBUG_SFX) console.log('[pakiladu] surve row ' + surveRows);
      playSfx('slam');
      buzz(20);
    }

    function relieveSurve(rows) {
      if (modeName !== 'tarne') return;
      const cut = (rows < SURVE.relief.length ? SURVE.relief[rows] : 1) + (rhythmMult > 1 ? SURVE.combo : 0);
      surve = Math.max(0, surve - cut);
      surveGrace = 0;
    }

    function rumble() {
      if (DEBUG_SFX) console.log('[pakiladu] sfx rumble');
      const a = audio();
      if (!a) return;
      const t = a.currentTime + 0.02;
      note(a, a.destination, 'sine', 55, 40, t, 0.8, 0.22);
      noiseHit(a, a.destination, t, 0.4, 0.25, 140, 'lowpass');
    }

    // Uus tükk ei mahu või pakid lähevad üle lae
    function topOut(why) {
      if (modeName !== 'tarne') { finishGame('topout'); return; }
      if (finished || phase === 'lose') return;
      runStat.loss = why === 'lisarida' ? 'lisarida' : 'ei mahu';
      if (DEBUG_SFX) console.log('[pakiladu] kaotus: põhjus=' + (why || 'uus tükk ei mahu') + ', raskus=' + diffKey + ', peatusi=' + stopsDone + ', lisaridu=' + surveRows + ', täis ridu=' + lines + ', elas=' + Math.round((performance.now() - runStartMs) / 1000) + ' s (mänguaeg ' + Math.round(elapsedSec) + ' s), punkte=' + score);
      phase = 'lose';
      phaseT = 0;
      current = null;
      gf = null;
      heldDir = 0;
      softDropHeld = false;
      surve = 1;
      surveGrace = 0;
      stamps = [];
      floaters = [];
      if (DEBUG_SFX) console.log('[pakiladu] lose');
      playSfx('slam');
      buzz(80);
      stamps.push({ x: boardX + COLS * cellSize * 0.5, y: boardY + cellSize * 6, life: 0, max: LOSE_SECONDS + 0.2, big: true, text: 'KOOREM TÄIS' });
    }

    function applyDiff() {
      const d = DIFFS[diffKey];
      nextCount = ennT > 0 ? 6 : d.preview;
      ghostOn = d.ghost;
    }

    // Uue mängu algus: kogu laua olek nulli
    function startRun() {
      stopIdx = 0;
      applyDiff();
      levelT = 0;
      timeLimit = modeName === 'sprint' ? SPRINT.seconds : Infinity;
      grid = createEmptyGrid();
      clearCargo();
      cargoLineY = 1e5;
      pushed = [];
      settle = null;
      stamps = [];
      floaters = [];
      resetSurprise(false);
      landN = 0;
      rhythmT = 0;
      rhythmMult = 1;
      combo = 0;
      ladu = 0;
      order = null;
      glassBrokeStop = false;
      bonusPending = false;
      surve = 0;
      surveGrace = 0;
      surveCalm = SURVE.calm;
      surveRows = 0;
      surveWarned = false;
      shipped = false;
      mode = 'play';
      phase = 'play';
      phaseT = 0;
      finished = false;
      endReason = '';
      heldDir = 0;
      softDropHeld = false;
      heldPiece = null;
      holdUsedThisTurn = false;
      xidCounted = new Set();
      bonusDir = 0;
      for (let bi = 0; bi < BONUS.max; bi += 1) iA[bi] = 0;
      if (skipEl) skipEl.hidden = true;
      hold = null;
      winEl.hidden = true;
      winEl.innerHTML = '';
      nextQueue.length = 0;
      refillQueue();
      spawnNextPiece();
      updateFeatures(true);
      startIntro();
      updateStopHud();
      updateHudDom();
    }

    function beginRun(key) {
      diffKey = DIFFS[key] ? key : 'tavaline';
      const pr = loadProgress();
      pr.diff = diffKey;
      saveProgress(pr);
      score = 0;
      displayedScore = 0;
      if (scoreEl) scoreEl.textContent = '0';
      stopsDone = 0;
      resetSurprise(true);
      tutT = 0;
      runStat = { firstRow: null, holds: 0, fast: false, loss: '', prevBest: pr.best[diffKey] || 0 };
      startRun();
      runStartMs = performance.now();
      if (DEBUG_STOP > 1 && modeName === 'tarne') {
        stopsDone = DEBUG_STOP - 1;
        stopIdx = stopsDone;
        score = limitAt(stopsDone);
        displayedScore = score;
        applyDiff();
        updateFeatures(true);
        startIntro();
        updateStopHud();
        updateHudDom();
        showNews();
      }
      updateBookBtn();
    }

    function showStart() {
      hold = 'start';
      const pr = loadProgress();
      const best = pr.best[diffKey] || 0;
      const label = modeName === 'tarne' ? 'Tarne: mängid, kuni koorem saab täis' + (best > 0 ? '. Kaugeim peatus: ' + shownStops(best) : '') : (modeName === 'sprint' ? 'Sprint: 30 sekundit' : 'Klassika: lõputu mäng');
      let btns = '';
      Object.keys(DIFFS).forEach(function (k) {
        btns += '<button type="button"' + (k === diffKey ? ' class="is-def"' : '') + ' data-pt-diff="' + k + '">' + DIFFS[k].nimi + '</button>';
      });
      const brandSrc = opts.logo || opts.markUri || '';
      const mark = brandSrc ? '<img class="pt-logo pt-logo--start" src="' + Core.escapeHtml(brandSrc) + '" alt="">' : '<p class="pt-card__stat"><strong>' + Core.escapeHtml(opts.mark || '') + '</strong></p>';
      winEl.innerHTML =
        '<div class="pt-card" role="dialog" aria-label="Pakiladu">' + mark + '<h4>' + Core.escapeHtml(opts.title || 'Pakiladu') + '</h4>' +
          '<p class="pt-card__meta">' + label + '</p>' +
          '<div class="pt-card__actions pt-diff">' + btns + '</div>' +
          '<div class="pt-card__actions pt-play"><button type="button" data-pt-play>Mängi</button></div>' +
          '<p class="pt-card__meta pt-diff__hint">Rahulik: aeglasem surve. Meister: kiirem, ilma vihjeta.</p></div>';
      winEl.hidden = false;
      winEl.style.opacity = '';
      const pl = winEl.querySelector('[data-pt-play]');
      if (pl) pl.focus({ preventScroll: true });
    }

    // Sissejuhatus 3 s: tume ekraan, kaamera sisse, lambid, logo kleebised, loendus, tempel
    function startCine() {
      cineCalm = Core.prefersReducedMotion();
      hold = 'intro';
      cineT = 0;
      cineSlam = false;
      introT = -1;
      tutT = -1;
      if (!cineCalm) {
        winEl.hidden = true;
        winEl.innerHTML = '';
      }
      cineHeld = current;
      current = null;
      audio();
      if (!cineCalm) cineSound();
    }

    function endCine() {
      if (hold !== 'intro') return;
      cineT = -1;
      hold = null;
      winEl.hidden = true;
      winEl.innerHTML = '';
      winEl.style.opacity = '';
      if (cineBus) {
        const a = audioCtx;
        try { cineBus.gain.setTargetAtTime(0, a.currentTime, 0.015); } catch (_) {}
        const bus = cineBus;
        window.setTimeout(function () { try { bus.disconnect(); } catch (_) {} }, 400);
        cineBus = null;
      }
      if (cineHeld) {
        current = cineHeld;
        cineHeld = null;
        visualX = current.x;
        visualY = current.y - (Core.prefersReducedMotion() ? 0 : FX.spawnLift);
      }
      startMusic();
      startIntro();
      tutT = stopIdx === 0 ? 0 : -1;
      lastTs = 0;
    }

    // Oma juhuarvude generaator, et põhimängu juhuarvud ei muutuks
    function bonusRand() {
      return bonusRng();
    }

    function startBonus() {
      mode = 'bonus';
      bonusT = 0;
      bonusSpawnT = 0;
      bonusRel = BONUS.first;
      bonusTele = false;
      bonusN = 0;
      bonusCaught = 0;
      bonusPts = 0;
      bonusShake = 0;
      bonusDir = 0;
      bonusPtr = -1;
      trayTarget = -1;
      bonusRng = mulberry32((seedBase ^ Math.imul(stopIdx + 1, 0x9E3779B1)) >>> 0);
      for (let i = 0; i < BONUS.max; i += 1) iA[i] = 0;
      trayX = (COLS * cellSize - BONUS.trayW * cellSize) * 0.5;
      bonusV = Math.max(BONUS.fallV, (ROWS * cellSize - cellSize * 1.45 - cellSize * 2.55) / BONUS.fallT);
      phaseT = HALT.total;
      heldDir = 0;
      softDropHeld = false;
      if (skipEl) skipEl.hidden = false;
      playSfx('express');
    }

    function endBonus(skipped) {
      if (mode !== 'bonus') return;
      mode = 'play';
      phaseT = 0;
      finishHalt();
      bonusDir = 0;
      bonusPtr = -1;
      trayTarget = -1;
      for (let i = 0; i < BONUS.max; i += 1) iA[i] = 0;
      if (skipEl) skipEl.hidden = true;
      if (!skipped) {
        stamps.push({ x: boardX + COLS * cellSize * 0.5, y: boardY + cellSize * 7, life: 0, max: 1.6, big: false, small: true, text: 'Bonus: ' + bonusCaught + ' püütud, +' + bonusPts + ' punkti' });
        playSfx('clear');
      }
    }

    // Droon liigub ühtlase kiirusega edasi-tagasi (kolmnurklaine), alustab keskelt
    function droneRel(t) {
      const dw = cellSize * 2.2;
      const lo = dw * 0.5 + 2;
      const len = Math.max(1, COLS * cellSize - dw - 4);
      const per = 2 * len;
      let p = (len * 0.5 + t * BONUS.droneV) % per;
      if (p > len) p = per - p;
      return lo + p;
    }

    function spawnBonusItem(col, type) {
      let slot = -1;
      for (let i = 0; i < BONUS.max; i += 1) { if (iA[i] === 0) { slot = i; break; } }
      if (slot < 0) return;
      const size = cellSize;
      iX[slot] = (col + 0.5) * cellSize - size * 0.5;
      iY[slot] = cellSize * 1.55;
      iV[slot] = bonusV;
      iS[slot] = size;
      iT[slot] = type;
      iF[slot] = 0;
      iA[slot] = 1;
    }

    function updateBonus(dt) {
      bonusT += dt;
      if (bonusT >= BONUS.seconds) { endBonus(false); return; }
      const bwp = COLS * cellSize;
      const bhp = ROWS * cellSize;
      const trayW = BONUS.trayW * cellSize;
      const trayStep = Math.max(BONUS.trayV, cellSize * 16) * dt;
      if (bonusDir !== 0) {
        trayTarget = -1;
        trayX += bonusDir * trayStep;
      } else if (trayTarget >= 0) {
        const d = trayTarget - trayX;
        trayX += Math.abs(d) <= trayStep ? d : (d > 0 ? trayStep : -trayStep);
      }
      trayX = Math.max(0, Math.min(bwp - trayW, trayX));
      if (bonusShake > 0) bonusShake = Math.max(0, bonusShake - dt);
      // visked: kindel rütm, sihtveerg valitakse 0,7 s enne
      if (bonusN < BONUS.count) {
        if (!bonusTele && bonusT >= bonusRel - BONUS.tele) {
          bonusTele = true;
          bonusCol = Math.max(0, Math.min(COLS - 1, Math.floor(droneRel(bonusRel) / cellSize)));
          const n = bonusN + 1;
          if (n % BONUS.goldEvery === 0) bonusTType = 3;
          else if (n % BONUS.glassEvery === 0) bonusTType = 4;
          else { const r = bonusRand(); bonusTType = r < 0.5 ? 0 : 1; }
        }
        if (bonusTele && bonusT >= bonusRel) {
          bonusTele = false;
          bonusN += 1;
          bonusRel += BONUS.gap;
          spawnBonusItem(bonusCol, bonusTType);
        }
      }
      const trayTop = bhp - cellSize * 1.45;
      const floorY = bhp - cellSize * 0.35;
      const trayCx = trayX + trayW * 0.5;
      for (let i = 0; i < BONUS.max; i += 1) {
        if (iA[i] === 1) {
          iY[i] += iV[i] * dt;
          const bottom = iY[i] + iS[i];
          if (bottom >= trayTop) {
            const cx = iX[i] + iS[i] * 0.5;
            if (Math.abs(cx - trayCx) <= trayW * 0.5 + iS[i] * 0.2) {
              const ax = boardX + cx;
              const ay = boardY + trayTop;
              const t = iT[i];
              if (t === 4) {
                bonusShake = BONUS.shakeSec;
                spawnSparks(ax, ay, '#cfeaff', 8);
                playSfx('slam');
              } else {
                const pts = t === 3 ? BONUS.goldPts : BONUS.catchPts;
                bonusCaught += 1;
                bonusPts += pts;
                addScore(pts, ax, ay - cellSize, '+' + pts);
                spawnSparks(ax, ay, t === 3 ? '#ffd24a' : '#f3e2b8', t === 3 ? 12 : 7);
                playSfx(t === 3 ? 'express' : 'lock');
              }
              iA[i] = 0;
            } else if (bottom >= floorY) {
              iY[i] = floorY - iS[i];
              iA[i] = 2;
              iF[i] = 0;
            }
          }
        } else if (iA[i] === 2) {
          iF[i] += dt / 0.5;
          if (iF[i] >= 1) iA[i] = 0;
        }
      }
    }

    function drawBonus(bx, by, bw, bh) {
      const s = cellSize;
      ctx.save();
      if (bonusShake > 0) ctx.translate(Math.sin(bonusT * 90) * s * 0.12 * (bonusShake / BONUS.shakeSec), 0);
      ctx.fillStyle = 'rgba(12, 14, 22, .34)';
      ctx.fillRect(bx, by, bw, bh);
      // droon
      const dcx = bx + droneRel(bonusT);
      const dcy = by + s * 1.0 + Math.sin(bonusT * 7) * s * 0.06;
      const dw = s * 2.2;
      ctx.fillStyle = '#eef1f3';
      ctx.fillRect(dcx - dw * 0.5, dcy - s * 0.18, dw, s * 0.36);
      ctx.fillStyle = '#2a2f36';
      ctx.fillRect(dcx - dw * 0.5, dcy + s * 0.08, dw, s * 0.1);
      ctx.fillStyle = colors.a;
      ctx.fillRect(dcx - dw * 0.28, dcy - s * 0.3, dw * 0.56, s * 0.18);
      ctx.fillStyle = '#16181a';
      ctx.fillRect(dcx - s * 0.5, dcy + s * 0.18, s, s * 0.16);
      const rot = Math.abs(Math.sin(bonusT * 38));
      ctx.fillStyle = 'rgba(230, 236, 240, .8)';
      for (let r = 0; r < 2; r += 1) {
        const rx = dcx + (r === 0 ? -dw * 0.5 : dw * 0.5);
        ctx.fillRect(rx - s * (0.34 + 0.2 * rot), dcy - s * 0.3, s * (0.68 + 0.4 * rot), s * 0.07);
      }
      // sihtveerg: õhuke katkendjoon ja ring kaubiku põrandal
      if (bonusTele) {
        const p = Math.max(0, Math.min(1, 1 - (bonusRel - bonusT) / BONUS.tele));
        const gl = bonusTType === 4;
        const col = gl ? '#ff6b6b' : (bonusTType === 3 ? '#ffd24a' : '#ffffff');
        const tx = Math.round(bx + (bonusCol + 0.5) * s);
        const fy = Math.round(by + bh - s * 0.35);
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.45 + 0.4 * p;
        ctx.lineWidth = 1.5;
        ctx.setLineDash(TELE_DASH);
        ctx.beginPath();
        ctx.moveTo(tx + 0.5, Math.round(by + s * 1.6));
        ctx.lineTo(tx + 0.5, fy);
        ctx.stroke();
        ctx.setLineDash(NO_DASH);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(tx, fy - s * 0.1, s * (0.52 - 0.12 * p), 0, Math.PI * 2);
        ctx.stroke();
        if (gl) {
          ctx.globalAlpha = 0.7;
          const gs = s * 0.62;
          drawPack(ctx, Math.round(tx - gs * 0.5), Math.round(fy - gs - s * 0.1), gs, 0, 0);
          drawGlass(Math.round(tx - gs * 0.5), Math.round(fy - gs - s * 0.1), gs, false);
          ctx.beginPath();
          ctx.moveTo(tx - s * 0.3, fy - s * 0.4);
          ctx.lineTo(tx + s * 0.3, fy + s * 0.2);
          ctx.moveTo(tx + s * 0.3, fy - s * 0.4);
          ctx.lineTo(tx - s * 0.3, fy + s * 0.2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      // pakid
      for (let i = 0; i < BONUS.max; i += 1) {
        if (!iA[i]) continue;
        let px = bx + iX[i];
        const py = by + iY[i];
        const sz = iS[i];
        const t = iT[i];
        if (iA[i] === 2) {
          ctx.globalAlpha = 1 - iF[i];
          px += Math.sin(iF[i] * 22) * s * 0.08;
        }
        if (t === 3) {
          ctx.fillStyle = 'rgba(255, 214, 90, .35)';
          ctx.fillRect(px - 3, py - 3, sz + 6, sz + 6);
          drawPack(ctx, Math.round(px), Math.round(py), sz, 7, 0);
        } else if (t === 4) {
          drawPack(ctx, Math.round(px), Math.round(py), sz, 0, 0);
          drawGlass(Math.round(px), Math.round(py), sz, false);
          ctx.strokeStyle = '#ff6b6b';
          ctx.lineWidth = 2;
          ctx.strokeRect(Math.round(px) + 1, Math.round(py) + 1, sz - 2, sz - 2);
        } else {
          drawPack(ctx, Math.round(px), Math.round(py), sz, t === 0 ? 0 : (t === 1 ? 1 : 6), 0);
        }
        ctx.globalAlpha = 1;
      }
      // kandik
      const trayW = BONUS.trayW * s;
      const trayY = by + bh - s * 1.45;
      const tx = bx + trayX;
      ctx.fillStyle = '#f2f0ea';
      ctx.fillRect(Math.round(tx), Math.round(trayY), Math.round(trayW), Math.max(4, Math.round(BONUS.trayH * s)));
      ctx.fillStyle = colors.a;
      ctx.fillRect(Math.round(tx), Math.round(trayY), Math.round(trayW), 3);
      ctx.fillStyle = '#d6d2c8';
      ctx.fillRect(Math.round(tx), Math.round(trayY + BONUS.trayH * s) - 3, Math.round(trayW), 3);
      // ülaosa: pealkiri ja aeg
      const left = Math.max(0, BONUS.seconds - bonusT);
      ctx.fillStyle = 'rgba(255, 255, 255, .9)';
      ctx.fillRect(bx, by, bw * (left / BONUS.seconds), Math.max(3, s * 0.12));
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const fs = Math.max(11, Math.round(s * 0.5));
      ctx.font = '800 ' + fs + 'px Gabarito, sans-serif';
      ctx.fillStyle = '#ffffff';
      const head = bonusT < 2.5 ? 'Püüa pakid, klaasi ära püüa' : 'Püütud: ' + bonusCaught;
      ctx.fillText(head, bx + bw * 0.5, by + s * 2.5);
      ctx.restore();
    }

    function addPuff(x, y, r, vr, vx, vy, max, col) {
      if (puffs.length >= FX.particleMax) return;
      puffs.push({ x: x, y: y, r: r, vr: vr, vx: vx, vy: vy, life: 0, max: max, col: col });
    }

    // Maandumine: tolm paberivärvi osakestest (6, kõva kukutuse puhul 12) ja pakkide lamenemine
    function landFx(p, hard, placedR, placedC, placedN) {
      if (Core.prefersReducedMotion()) { landN = 0; return; }
      landN = placedN;
      for (let i = 0; i < placedN; i += 1) { landR[i] = placedR[i]; landC[i] = placedC[i]; }
      landT = 0;
      const n = hard ? 12 : 6;
      const x0 = boardX + p.x * cellSize;
      const w = p.shape[0].length * cellSize;
      const y = boardY + (p.y + p.shape.length) * cellSize - 2;
      for (let i = 0; i < n; i += 1) {
        const u = (i + 0.5) / n;
        addPuff(x0 + u * w, y, cellSize * (0.1 + (i % 3) * 0.04), cellSize * (0.5 + (i % 2) * 0.3), (u - 0.5) * cellSize * (hard ? 3.2 : 2), -cellSize * (0.25 + (i % 3) * 0.1), 0.32 + (i % 4) * 0.05, '#efe6d4');
      }
    }

    // Virna ülemised kaks rida võnguvad 0,5 px, ainult kõva kukutuse järel, madalal virnal vähem
    function startWobble() {
      if (Core.prefersReducedMotion()) return;
      let top = ROWS;
      for (let r = 0; r < ROWS && top === ROWS; r += 1) {
        for (let c = 0; c < COLS; c += 1) { if (grid[r][c]) { top = r; break; } }
      }
      if (top >= ROWS) return;
      wobTop = top;
      wobAmp = Math.min(1, (ROWS - top) / 8) * 0.5;
      wobT = 0;
    }

    // Hoia: pakk lendab lahtrisse, vahetuv pakk tuleb sealt tagasi
    function holdSlotCenter() {
      const rr = rootEl.getBoundingClientRect();
      const hr = holdCanvas.getBoundingClientRect();
      return { x: hr.left - rr.left + hr.width * 0.5, y: hr.top - rr.top + hr.height * 0.5 };
    }

    function addFlyer(piece, fx, fy, tx, ty, s0, s1) {
      if (flyers.length >= 4) return;
      flyers.push({ shape: piece.spec ? piece.spec.shape : piece.shape, k: piece.k, fx: fx, fy: fy, tx: tx, ty: ty, s0: s0, s1: s1, t: 0 });
    }

    function drawOrderIcon() {
      if (!orderCtx || !order) return;
      orderCtx.clearRect(0, 0, 36, 36);
      if (sheet) drawPack(orderCtx, 0, 0, 36, order.k, 0);
    }

    function pulseEl(el) {
      if (!el) return;
      el.classList.remove('is-new');
      void el.offsetWidth;
      el.classList.add('is-new');
      el.addEventListener('animationend', function () { el.classList.remove('is-new'); }, { once: true });
    }

    function updateFeatures(initial) {
      const on = { order: featureOn('order'), rhythm: featureOn('rhythm'), fast: featureOn('fast') };
      if (orderEl) orderEl.style.display = on.order ? 'flex' : 'none';
      if (fastEl) fastEl.hidden = !on.fast;
      if (on.order && !order) newOrder();
      if (!on.order) order = null;
      if (!on.rhythm) { rhythmT = 0; rhythmMult = 1; }
      if (!on.fast) ladu = 0;
      updateFastBtn();
      if (!initial) {
        if (on.order && !shownFeat.order) pulseEl(orderEl);
        if (on.fast && !shownFeat.fast) pulseEl(fastEl);
      }
      shownFeat = on;
    }

    function startIntro() {
      if (modeName === 'tarne') introText = 'Peatus ' + (stopIdx + 1) + ': tarnepiir ' + limitAt(stopIdx + 1) + ' punkti';
      else introText = modeName === 'sprint' ? 'Sprint: 30 sekundit, püüa punkte' : 'Klassika: ainult punktid';
      introT = 0;
    }

    function newOrder() {
      const prev = order ? order.k : 0;
      let k = 1 + Math.floor(orderRng() * 6);
      if (k === prev) k = 1 + (k % 6);
      order = { k: k, bonus: mod('orderPts', ORDER.bonus) };
      orderT = ORDER.seconds;
      orderBlinkOn = false;
      if (orderEl) orderEl.style.opacity = '1';
      if (orderEl && orderEl.lastChild && orderEl.lastChild.nodeType === 3) orderEl.lastChild.textContent = ' reas +' + order.bonus;
      drawOrderIcon();
    }

    function updateFastBtn() {
      if (!fastEl) return;
      fastEl.textContent = ladu > 0 ? 'Kiirtarne 1 (V)' : 'Kiirtarne 0';
      fastEl.classList.toggle('is-ready', ladu > 0);
      fastEl.setAttribute('aria-disabled', ladu > 0 ? 'false' : 'true');
    }

    function giveFast() {
      if (ladu >= 1 || !featureOn('fast')) return;
      ladu = 1;
      updateFastBtn();
    }

    // Kiirtarne: põhjarida läheb sügavusse nagu täis rida, ilma punktide ja peatuse edenemiseta
    function quickDeliver() {
      if (finished || gf || mode !== 'play' || phase !== 'play' || ladu < 1 || !featureOn('fast')) return;
      let any = false;
      for (let c = 0; c < COLS; c += 1) { if (grid[ROWS - 1][c]) { any = true; break; } }
      if (!any) return;
      const calm = Core.prefersReducedMotion();
      runStat.fast = true;
      pushed.push({ y: ROWS - 1, cells: grid[ROWS - 1], t: calm ? 0 : -FX.freeze / .55, slot: cargoNext % CARGO_SLOTS });
      cargoNext += 1;
      const offs = new Array(ROWS).fill(0);
      const kept = [];
      for (let r = ROWS - 2; r >= 0; r -= 1) { kept.push(grid[r]); offs[r + 1] = 1; }
      grid = [new Array(COLS).fill(null)].concat(kept.reverse());
      landN = 0;
      if (!calm) { freezeT = FX.freeze; settle = { offs: offs, t: -FX.freeze / .26 }; } else settle = null;
      spawnSparks(boardX + COLS * cellSize * 0.5, boardY + (ROWS - 0.5) * cellSize, '#e6c08c', 12);
      playSfx('clear');
      buzz(20);
      ladu = 0;
      updateFastBtn();
    }

    function addCargoRow(row) {
      const cells = new Array(COLS);
      for (let c = 0; c < COLS; c += 1) {
        const src = row.cells[c];
        if (!src) { cells[c] = null; continue; }
        cells[c] = { k: src.k, v: src.v, isExpress: Boolean(src.isExpress) };
      }
      if (!cargoSlots[row.slot]) cargoCount += 1;
      cargoSlots[row.slot] = cells;
      cargoDirty = true;
    }

    function clearCargo() {
      for (let i = 0; i < CARGO_SLOTS; i += 1) cargoSlots[i] = null;
      cargoCount = 0;
      cargoNext = 0;
      cargoDirty = true;
    }

    // Surve kuhi: n kohta täidetud kindla mustriga pakkidega (sama n annab sama pildi)
    function fillCargo(n) {
      clearCargo();
      for (let i = 0; i < n && i < CARGO_SLOTS; i += 1) {
        const cells = new Array(COLS);
        for (let c = 0; c < COLS; c += 1) cells[c] = (c + i * 3) % 10 === 4 ? null : { k: (c * 3 + i * 5) % 7, v: (c + i) % 2, isExpress: false };
        cargoSlots[i] = cells;
        cargoCount += 1;
      }
    }

    // Eelrenderdatud tagaosa: tagant ettepoole, igal sügavusel kaks korrust, tumenemine sügavusega
    function renderCargo() {
      cargoDirty = false;
      if (cargoCanvas.width < 2 || cargoCanvas.height < 2) return;
      const bwr = COLS * cellSize;
      const bhr = ROWS * cellSize;
      const vx = bwr * .5;
      const vy = bhr - 7.25 * cellSize;
      const dp = PERSPECTIVE.depth;
      cargoCtx.setTransform(cargoDpr, 0, 0, cargoDpr, 0, 0);
      cargoCtx.clearRect(0, 0, bwr, bhr);
      for (let z = CARGO_DEPTHS; z >= 1; z -= 1) {
        const fz = CARGO_F[z];
        if (canFilter) cargoCtx.filter = 'saturate(' + CARGO_SAT[z] + ') blur(' + (CARGO_BLUR[z] * cargoDpr).toFixed(2) + 'px)';
        for (let fl = 0; fl < 2; fl += 1) {
          const cells = cargoSlots[fl * CARGO_DEPTHS + (CARGO_DEPTHS - z)];
          if (!cells) continue;
          const yTop = (ROWS - 1 - fl) * cellSize;
          const y0 = vy + (yTop - vy) * fz;
          const y1 = vy + (yTop + cellSize - vy) * fz;
          const yb = vy + (yTop - vy) * fz * dp;
          let rowFull = true;
          for (let c = 0; c < COLS; c += 1) { if (!cells[c]) rowFull = false; }
          for (let c = 0; c < COLS; c += 1) {
            const x0 = vx + (c * cellSize - vx) * fz;
            const x1 = vx + ((c + 1) * cellSize - vx) * fz;
            const cell = cells[c];
            if (!cell) continue;
            const tone = sheet ? (sideTone[cell.k * 2 + cell.v] || fbTone) : fbTone;
            // ülemine külg
            const tx0 = vx + (x0 - vx) * dp;
            const tx1 = vx + (x1 - vx) * dp;
            cargoCtx.fillStyle = tone.top;
            cargoCtx.beginPath();
            cargoCtx.moveTo(x0, y0);
            cargoCtx.lineTo(x1, y0);
            cargoCtx.lineTo(tx1, yb);
            cargoCtx.lineTo(tx0, yb);
            cargoCtx.closePath();
            cargoCtx.fill();
            drawPack(cargoCtx, x0, y0, x1 - x0, cell.k, cell.v, y1 - y0);
            if (!rowFull) {
              cargoCtx.fillStyle = CARGO_TINT[z];
              cargoCtx.fillRect(Math.floor(x0), Math.floor(yb), Math.ceil(x1) - Math.floor(x0), Math.ceil(y1) - Math.floor(yb));
            }
          }
          const xa = vx + (0 - vx) * fz;
          const xb = vx + (COLS * cellSize - vx) * fz;
          if (rowFull) {
            cargoCtx.fillStyle = CARGO_TINT[z];
            cargoCtx.fillRect(xa, yb, xb - xa, y1 - yb);
          }
        }
      }
      if (canFilter) cargoCtx.filter = 'none';
      cargoDarkCtx.setTransform(1, 0, 0, 1, 0, 0);
      cargoDarkCtx.clearRect(0, 0, cargoDark.width, cargoDark.height);
      cargoDarkCtx.globalCompositeOperation = 'source-over';
      cargoDarkCtx.drawImage(cargoCanvas, 0, 0);
      cargoDarkCtx.globalCompositeOperation = 'source-atop';
      cargoDarkCtx.fillStyle = CARGO_TINT_RGB + CARGO_OVER + ')';
      cargoDarkCtx.fillRect(0, 0, cargoDark.width, cargoDark.height);
      cargoDarkCtx.globalCompositeOperation = 'source-over';
    }

    // Rida täis: tolmupahvak ja tempel TARNITUD (õrnalt hajuv, kui liikumine pole soovitud)
    function deliverFx(midRow, rows) {
      const calm = Core.prefersReducedMotion();
      const cx = boardX + COLS * cellSize * 0.5;
      const cy = boardY + (midRow + 0.5) * cellSize;
      // tempel on kuhjatud ridadest kõrgemal ja kestab 700 ms
      const sy = Math.max(boardY + cellSize * 2.5, cy - cellSize * 5);
      stamps.push({ x: cx, y: sy, life: 0, max: 0.7, big: rows >= 4, text: 'TARNITUD' });
      if (calm) return;
      for (let i = 0; i < 8 + rows * 4; i += 1) {
        const u = (i * 0.6180339) % 1;
        addPuff(boardX + u * COLS * cellSize, cy + ((i % 3) - 1) * cellSize * 0.35, cellSize * (0.4 + (i % 4) * 0.12), cellSize * (1.3 + (i % 3) * 0.4), (u - 0.5) * cellSize * 2.4, 0, 0.7 + (i % 4) * 0.12, '#d9cdbd');
      }
    }

    function buzz(ms) {
      if (Core.prefersReducedMotion() || typeof navigator.vibrate !== 'function') return;
      try { navigator.vibrate(ms); } catch (_) {}
    }

    function lockCurrentPiece(hardDroppedDist) {
      if (!current || finished) return;
      const p = current;
      const placedR = [0, 0, 0, 0];
      const placedC = [0, 0, 0, 0];
      let placedN = 0;
      // Klaasipakk puruneb pika kõva kukutuse korral, pehme kukutus on ohutu
      const broke = p.isGlass && hardDroppedDist > GLASS_BREAK_DIST;
      lockMult = 1;
      if (!p.gift && x2Left > 0) { lockMult = 2; x2Left -= 1; }
      for (let r = 0; r < p.shape.length; r += 1) {
        for (let c = 0; c < p.shape[r].length; c += 1) {
          if (!p.shape[r][c]) continue;
          const gy = p.y + r;
          const gx = p.x + c;
          if (gy >= 0 && gy < ROWS && gx >= 0 && gx < COLS) {
            grid[gy][gx] = { k: p.k, v: (r + c) % 2, isExpress: p.isExpress, due: p.due, xid: p.xid, glass: p.isGlass ? (broke ? 2 : 1) : 0, gift: p.gift || '' };
            if (placedN < 4) { placedR[placedN] = gy; placedC[placedN] = gx; placedN += 1; }
          }
        }
      }

      const over = p.shape.some(function (row, r) { return p.y + r < 0 && row.some(Boolean); });
      if (over && modeName === 'tarne') { topOut('pakk üle lae'); return; }

      if (!Core.prefersReducedMotion()) {
        const amp = hardDroppedDist > 1 ? Math.min(SUSPENSION.ampMax, SUSPENSION.ampBase + SUSPENSION.ampPerCell * hardDroppedDist) * 1.25 : SUSPENSION.softAmp;
        boardBounceVel = cellSize * SUSPENSION.omega * amp;
      }
      landFx(p, hardDroppedDist > 1, placedR, placedC, placedN);
      playSfx(hardDroppedDist > 1 ? 'slam' : 'lock');

      const cx = boardX + (p.x + p.shape[0].length * 0.5) * cellSize;
      const cy = boardY + (p.y + p.shape.length * 0.5) * cellSize;
      const dropPts = broke ? 0 : (15 + (hardDroppedDist || 0) * 3) * (p.isExpress ? 2 : 1);
      addScore(dropPts, cx, cy, '');
      if (broke) {
        glassBrokeStop = true;
        spawnSparks(cx, cy, '#cfeaff', 22);
        spawnSparks(cx, cy, '#ffffff', 10);
        playSfx('gameover');
        if (!Core.prefersReducedMotion()) floaters.push({ x: Math.max(boardX + 60, Math.min(boardX + COLS * cellSize - 60, cx)), y: Math.max(24, cy), text: 'Klaas purunes', life: 0, maxLife: 1.1 });
      }

      if (p.gift) {
        // Üllatuskast ootab avanemist, ridu kontrollitakse alles pärast seda
        if (hardDroppedDist > 1) startWobble();
        updateHudDom();
        startGift(p, p.y);
        return;
      }
      settleRows();
      lockMult = 1;
      if (hardDroppedDist > 1) startWobble();
      updateHudDom();
      spawnNextPiece();
    }

    // Täis ridade eemaldamine, punktid, rütm ja peatuse edenemine
    function settleRows() {
      const fullRows = [];
      let hadExpressInRow = false;
      let onTimeExpress = false;
      let newExpress = 0;
      let orderHit = false;
      for (let r = ROWS - 1; r >= 0; r -= 1) {
        if (grid[r].every(Boolean)) {
          fullRows.push(r);
          for (let c = 0; c < COLS; c += 1) {
            const cell = grid[r][c];
            if (cell && order && cell.k === order.k) orderHit = true;
            if (cell && cell.isExpress) {
              hadExpressInRow = true;
              if (cell.due >= elapsedSec) {
                onTimeExpress = true;
                if (!xidCounted.has(cell.xid)) { xidCounted.add(cell.xid); newExpress += 1; }
              }
            }
          }
        }
      }

      if (fullRows.length > 0) {
        const topClearedRow = fullRows[fullRows.length - 1];
        if (!Core.prefersReducedMotion()) boardBounceVel = Math.max(boardBounceVel, cellSize * SUSPENSION.omega * SUSPENSION.lineAmp);
        // Tarnerütm: iga täis rida taimeris pikendab seda ja tõstab kordajat (1 kuni 4)
        if (featureOn('rhythm')) {
          rhythmMult = rhythmT > 0 ? Math.min(RHYTHM.max, rhythmMult + 1) : 1;
          rhythmT = mod('rhythmSec', RHYTHM.seconds);
        }
        combo = rhythmMult;
        if (combo > bestCombo) bestCombo = combo;
        if (hadExpressInRow) expressCleared += 1;
        buzz(30);
        const calm = Core.prefersReducedMotion();
        const offs = new Array(ROWS).fill(0);
        const kept = [];
        for (let r = ROWS - 1; r >= 0; r -= 1) {
          if (fullRows.indexOf(r) >= 0) {
            pushed.push({ y: r, cells: grid[r], t: calm ? 0 : -FX.freeze / .55, slot: cargoNext % CARGO_SLOTS });
            cargoNext += 1;
            spawnSparks(boardX + COLS * cellSize * 0.5, boardY + (r + 0.5) * cellSize, '#e6c08c', 12);
          } else {
            offs[ROWS - 1 - kept.length] = ROWS - 1 - kept.length - r;
            kept.push(grid[r]);
          }
        }
        while (kept.length < ROWS) kept.push(new Array(COLS).fill(null));
        grid = kept.reverse();
        landN = 0;
        if (!calm) freezeT = FX.freeze;
        settle = calm ? null : { offs: offs, t: -FX.freeze / .26 };
        if (runStat.firstRow === null) runStat.firstRow = Math.round(elapsedSec);
        lines += fullRows.length;
        relieveSurve(fullRows.length);
        const mult = rhythmMult;
        const baseClear = fullRows.length === 1 ? 120 : (fullRows.length === 2 ? 280 : (fullRows.length === 3 ? 480 : 800));
        // Ekspress õigel ajal annab x3, hilinemisel x1 (miinust ei ole)
        const expressMult = onTimeExpress ? 3 : 1;
        let clearPts = Math.min(CLEAR_CAP, baseClear * Math.max(mult, expressMult));
        let goldTag = '';
        if (goldRow) { goldRow = false; const gm = mod('goldMult', 3); clearPts *= gm; goldTag = 'Kullarida x' + gm + ' '; }
        const tag = (goldTag || (onTimeExpress ? 'Õigeaegselt ' : mult > 1 ? mult + 'x ' : 'Rida täis ')) + '+' + scored(clearPts);
        playSfx('clear');
        if (onTimeExpress) playSfx('express');
        // Kuva kombo ja punktid täpselt puhastatud rea kohal
        addScore(clearPts, boardX + COLS * cellSize * 0.5, boardY + Math.max(0.5, topClearedRow) * cellSize, tag);
        updateLevelProgress();
        const cleared = fullRows.length;
        const midRow = (fullRows[0] + fullRows[fullRows.length - 1]) * 0.5;
        deliverFx(midRow, cleared);
        if (cleared >= 4 && !Core.prefersReducedMotion()) {
          boardBounceVel = Math.max(boardBounceVel, cellSize * SUSPENSION.omega * SUSPENSION.lineAmp * 2.6);
          slowT = FX.slowDur;
        }
        if (orderHit && order && featureOn('order')) {
          addScore(order.bonus, boardX + COLS * cellSize * 0.5, boardY + Math.max(2.5, topClearedRow - 1.5) * cellSize, 'Tellimus +' + scored(order.bonus));
          playSfx('levelup');
          spawnSparks(boardX + COLS * cellSize * 0.5, boardY + (topClearedRow + 0.5) * cellSize, '#ffd24a', 14);
          newOrder();
          giveFast();
        } else if (cleared >= 4) {
          giveFast();
        }
        if (orderHit && cleared >= 4) giveFast();
      } else {
        buzz(10);
      }

    }

    // ---------- Üllatuskast ----------
    function hexRgb(h) {
      const n = parseInt(String(h).replace('#', ''), 16);
      if (!isFinite(n)) return [37, 99, 235];
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }

    function getGiftTone() {
      if (!giftTone) {
        const rgb = hexRgb(colors.a);
        giftTone = { front: shade(rgb, 1), bottom: shade(rgb, PERSPECTIVE.bottom), side: shade(rgb, PERSPECTIVE.side), top: shade(rgb, PERSPECTIVE.top) };
      }
      return giftTone;
    }

    function ribbonColor() {
      return Math.abs(hexLum(colors.a) - hexLum(colors.b)) < 0.22 ? '#ffffff' : colors.b;
    }

    // Kingikasti esikülg: kliendivärvid, lint, pulseeriv "?" ja sära. open = kaas on eemal.
    function drawGiftFace(g, x, y, sz, open, ang) {
      const rib = ribbonColor();
      g.save();
      if (ang) {
        g.translate(x + sz * 0.5, y + sz * 0.5);
        g.rotate(ang);
        g.translate(-(x + sz * 0.5), -(y + sz * 0.5));
      }
      g.fillStyle = colors.a;
      g.fillRect(x + 1, y + 1, sz - 2, sz - 2);
      g.fillStyle = rib;
      g.fillRect(x + sz * 0.43, y + 1, sz * 0.14, sz - 2);
      if (open) {
        g.fillStyle = 'rgba(18, 14, 12, .92)';
        g.fillRect(x + 1, y + 1, sz - 2, sz * 0.24);
        g.fillStyle = 'rgba(255, 255, 255, .22)';
        g.fillRect(x + 1, y + sz * 0.24, sz - 2, Math.max(1.5, sz * 0.03));
      } else {
        g.fillStyle = 'rgba(255, 255, 255, .17)';
        g.fillRect(x + 1, y + 1, sz - 2, sz * 0.26);
        g.fillStyle = 'rgba(0, 0, 0, .24)';
        g.fillRect(x + 1, y + sz * 0.26, sz - 2, Math.max(1.5, sz * 0.04));
        g.fillStyle = rib;
        g.fillRect(x + sz * 0.43, y + 1, sz * 0.14, sz * 0.26);
        g.beginPath();
        g.ellipse(x + sz * 0.36, y + sz * 0.13, sz * 0.09, sz * 0.06, -0.5, 0, Math.PI * 2);
        g.ellipse(x + sz * 0.64, y + sz * 0.13, sz * 0.09, sz * 0.06, 0.5, 0, Math.PI * 2);
        g.fill();
        const pulse = Core.prefersReducedMotion() ? 1 : 1 + 0.14 * Math.sin(animClock * 6);
        g.font = '800 ' + Math.round(sz * 0.44 * pulse) + 'px Gabarito, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineJoin = 'round';
        g.lineWidth = Math.max(2, sz * 0.07);
        g.strokeStyle = 'rgba(0, 0, 0, .5)';
        g.strokeText('?', x + sz * 0.5, y + sz * 0.64);
        g.fillStyle = '#ffffff';
        g.fillText('?', x + sz * 0.5, y + sz * 0.64);
        const tw = Core.prefersReducedMotion() ? 0.6 : 0.5 + 0.5 * Math.sin(animClock * 4);
        g.fillStyle = 'rgba(255, 255, 255, ' + (0.3 + 0.55 * tw).toFixed(2) + ')';
        g.fillRect(x + sz * 0.78, y + sz * 0.4, sz * 0.12, 2);
        g.fillRect(x + sz * 0.84 - 1, y + sz * 0.4 - sz * 0.06, 2, sz * 0.12 + 2);
      }
      g.restore();
    }

    // Kaas pöördub taga üles: perspektiivne kvadrant, hinge on kaane ülemine serv
    function drawGiftLid(x, y, sz, a) {
      const h = sz * 0.26;
      const cs = Math.cos(a);
      const sn = Math.sin(a);
      const f = 1 - 0.3 * sn;
      const yb = y + h * cs - sz * 0.22 * sn;
      const xa = vpX + (x - vpX) * f;
      const xb = vpX + (x + sz - vpX) * f;
      drawQuad(x, y, x + sz, y, xb, yb, xa, yb, cs < 0 ? shade(hexRgb(colors.a), 0.7) : colors.a);
      if (cs >= 0) drawQuad(x, y, x + sz, y, xb, yb, xa, yb, 'rgba(255, 255, 255, .17)');
      const m0 = 0.43;
      const m1 = 0.57;
      drawQuad(x + sz * m0, y, x + sz * m1, y, xa + (xb - xa) * m1, yb, xa + (xb - xa) * m0, yb, ribbonColor());
    }

    function drawSurpIcon(kind, cx, cy, r, alpha, target) {
      const g = target || ctx;
      g.save();
      g.globalAlpha = Math.max(0, Math.min(1, alpha));
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.fillStyle = kind === 'kulm' ? '#bfefff' : kind === 'topelt' || kind === 'kullarida' ? '#ffd24a' : kind === 'enn' ? '#d9c6ff' : kind === 'kraana' ? '#ffb27a' : kind === 'taite' ? '#e8c39a' : kind === 'kuld' ? '#f2b632' : kind === 'aeglus' ? '#a9d8ff' : kind === 'laeng' ? '#7fdc9a' : kind === 'valk' ? '#ffe066' : '#ffffff';
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(20, 20, 30, .75)';
      g.lineWidth = Math.max(1.5, r * 0.12);
      g.stroke();
      if (kind === 'valk') {
        g.fillStyle = '#2a2a38';
        g.beginPath();
        g.moveTo(cx + r * 0.1, cy - r * 0.7);
        g.lineTo(cx - r * 0.35, cy + r * 0.1);
        g.lineTo(cx - r * 0.02, cy + r * 0.1);
        g.lineTo(cx - r * 0.15, cy + r * 0.7);
        g.lineTo(cx + r * 0.4, cy - r * 0.15);
        g.lineTo(cx + r * 0.05, cy - r * 0.15);
        g.closePath();
        g.fill();
      } else if (kind === 'aeglus') {
        g.strokeStyle = '#2a4a78';
        g.lineWidth = Math.max(1.5, r * 0.14);
        g.beginPath();
        for (let i = 0; i < 3; i += 1) {
          const an = i * Math.PI / 3;
          g.moveTo(cx + Math.cos(an) * r * 0.62, cy + Math.sin(an) * r * 0.62);
          g.lineTo(cx - Math.cos(an) * r * 0.62, cy - Math.sin(an) * r * 0.62);
        }
        g.stroke();
      } else if (kind === 'kuld') {
        g.strokeStyle = 'rgba(120, 78, 0, .8)';
        g.lineWidth = Math.max(1.5, r * 0.12);
        g.beginPath();
        g.arc(cx, cy, r * 0.58, 0, Math.PI * 2);
        g.stroke();
      } else if (kind === 'laeng') {
        g.fillStyle = '#1c4a2c';
        g.font = '800 ' + Math.round(r * 1.1) + 'px Gabarito, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('+1', cx, cy + r * 0.05);
      } else if (kind === 'kulm') {
        g.strokeStyle = '#0b5a77';
        g.lineWidth = Math.max(1.5, r * 0.14);
        g.strokeRect(cx - r * 0.38, cy - r * 0.62, r * 0.76, r * 1.24);
        g.beginPath();
        g.moveTo(cx - r * 0.38, cy - r * 0.12);
        g.lineTo(cx + r * 0.38, cy - r * 0.12);
        g.moveTo(cx + r * 0.16, cy - r * 0.45);
        g.lineTo(cx + r * 0.16, cy - r * 0.28);
        g.moveTo(cx + r * 0.16, cy + r * 0.08);
        g.lineTo(cx + r * 0.16, cy + r * 0.32);
        g.stroke();
      } else if (kind === 'topelt' || kind === 'kullarida') {
        g.fillStyle = '#4a3200';
        g.font = '800 ' + Math.round(r * 0.95) + 'px Gabarito, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(kind === 'topelt' ? 'x2' : 'x3', cx, cy + (kind === 'kullarida' ? -r * 0.18 : r * 0.05));
        if (kind === 'kullarida') { for (let i = -1; i <= 1; i += 1) g.fillRect(cx + i * r * 0.42 - r * 0.17, cy + r * 0.3, r * 0.34, r * 0.34); }
      } else if (kind === 'enn') {
        g.strokeStyle = '#3a2470';
        g.lineWidth = Math.max(1.5, r * 0.13);
        g.beginPath();
        g.ellipse(cx, cy, r * 0.66, r * 0.4, 0, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = '#3a2470';
        g.beginPath();
        g.arc(cx, cy, r * 0.2, 0, Math.PI * 2);
        g.fill();
      } else if (kind === 'kraana') {
        g.strokeStyle = '#5a2a08';
        g.lineWidth = Math.max(1.5, r * 0.15);
        g.beginPath();
        g.moveTo(cx, cy - r * 0.68);
        g.lineTo(cx, cy);
        g.arc(cx - r * 0.2, cy, r * 0.2, 0, Math.PI);
        g.stroke();
        g.fillStyle = '#5a2a08';
        g.fillRect(cx - r * 0.3, cy + r * 0.3, r * 0.6, r * 0.36);
      } else if (kind === 'taite') {
        g.fillStyle = '#6b4318';
        g.fillRect(cx - r * 0.5, cy - r * 0.05, r * 0.45, r * 0.45);
        g.fillRect(cx + r * 0.05, cy - r * 0.05, r * 0.45, r * 0.45);
        g.fillRect(cx - r * 0.22, cy - r * 0.55, r * 0.45, r * 0.45);
      } else {
        const st = stickerImg();
        if (st) {
          const sz = fitSize(st, r * 1.5, r * 1.5);
          g.drawImage(st, cx - sz.w / 2, cy - sz.h / 2, sz.w, sz.h);
        } else {
          g.fillStyle = colors.a;
          g.font = '800 ' + Math.round(r * 0.9) + 'px Gabarito, sans-serif';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(String(opts.mark || '?').slice(0, 2), cx, cy + r * 0.05);
        }
      }
      g.restore();
    }

    function giftSound(step, kind) {
      if (DEBUG_SFX) console.log('[pakiladu] sfx gift-' + step + (kind ? ' ' + kind : ''));
      const a = audio();
      if (!a) return;
      const t = a.currentTime + 0.01;
      if (step === 'creak') {
        note(a, a.destination, 'sawtooth', 150, 92, t, 0.24, 0.045);
        note(a, a.destination, 'sawtooth', 112, 175, t + 0.27, 0.22, 0.045);
        noiseHit(a, a.destination, t, 0.35, 0.03, 900, 'bandpass');
      } else {
        note(a, a.destination, 'sine', 1318.5, 0, t, 0.5, 0.12);
        note(a, a.destination, 'sine', 1976, 0, t, 0.35, 0.05);
        const nn = SURP_NOTES[kind] || SURP_NOTES.kuld;
        for (let i = 0; i < nn.length; i += 1) note(a, a.destination, 'triangle', nn[i], 0, t + 0.1 + i * 0.09, 0.2, 0.1);
      }
    }

    function startGift(p, gy) {
      const sp = pickSurprise();
      const kind = sp.kind;
      if (DEBUG_SFX) console.log('[pakiladu] gift ' + kind);
      gf = { kind: kind, r: gy, c: p.x, t: 0, rev: false, snd: false, fills: null, fillN: sp.fillN };
      current = null;
      lockAccum = 0;
    }

    function addConfetti(n, x0, w, y0, coin) {
      for (let i = 0; i < n && confetti.length < SURP.confettiMax; i += 1) {
        const cols = [colors.a, colors.b, '#ffffff', '#ffd24a'];
        confetti.push({
          x: x0 + Math.random() * w, y: y0 + (coin ? -Math.random() * cellSize * 6 : 0),
          vx: (Math.random() - 0.5) * (coin ? 40 : 360), vy: coin ? 40 + Math.random() * 60 : -(140 + Math.random() * 260),
          rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12, sz: coin ? cellSize * 0.3 : 4 + Math.random() * 5,
          col: coin ? '#f2b632' : cols[i % 4], coin: coin, life: 0, max: coin ? 1.8 : 1.6
        });
      }
    }

    // Kasti sisu selgub: heli, silt, osakesed. Pakkide lend (Täitekast) arvutatakse siin.
    function revealGift(g, calm) {
      g.rev = true;
      const sz = cellSize;
      const cx = boardX + (g.c + 0.5) * sz;
      const cy = boardY + (g.r + 0.5) * sz;
      giftSound('open', g.kind);
      floaters.push({ x: Math.max(boardX + 70, Math.min(boardX + COLS * sz - 70, cx)), y: Math.max(24, cy - sz * 1.6), text: surpLabel(g.kind), life: 0, maxLife: 1.3 });
      if (g.kind === 'taite') {
        const cand = [];
        for (let r = Math.max(g.r, 3); r < ROWS; r += 1) {
          for (let c = 0; c < COLS; c += 1) { if (!grid[r][c]) cand.push({ r: r, c: c, d: Math.abs(c - g.c) }); }
        }
        cand.sort(function (a, b) { return b.r - a.r || a.d - b.d; });
        g.fills = cand.slice(0, g.fillN);
        if (g.fills.length === 0) g.kind = 'kuld';
      }
      if (calm) return;
      if (g.kind === 'kuld') addConfetti(40, boardX, COLS * sz, boardY - sz, true);
      else if (g.kind === 'brand') addConfetti(60, boardX + COLS * sz * 0.5 - 20, 40, boardY + sz * 6, false);
      else if (g.kind === 'valk') spawnSparks(cx, cy, '#ffe066', 18);
      else spawnSparks(cx, cy, '#ffffff', 10);
    }

    function updateGift(dt) {
      const g = gf;
      g.t += dt;
      const calm = Core.prefersReducedMotion();
      if (!g.snd) { g.snd = true; if (!calm) giftSound('creak'); }
      if (!g.rev && g.t >= (calm ? 0.1 : SURP.shake)) revealGift(g, calm);
      if (g.t >= (calm ? SURP.calmOpen : SURP.shake + SURP.hop)) applyGift(g);
    }

    function packFor(c) { return { k: 1 + (c % 6), v: c % 2, isExpress: false, due: 0, xid: 0, glass: 0, gift: '' }; }

    function applyGift(g) {
      gf = null;
      const cell = grid[g.r] && grid[g.r][g.c];
      if (!cell || !cell.gift) { spawnNextPiece(); return; }
      const sz = cellSize;
      const cx = boardX + (g.c + 0.5) * sz;
      const cy = boardY + (g.r + 0.5) * sz;
      surprisesOpened += 1;
      discover(g.kind);
      buzz(18);
      grid[g.r][g.c] = packFor(g.c);
      if (g.kind === 'valk') {
        // puhasta rida, kus kast maandus: tühjad ruudud täituvad ja rida loeb tavalise reana
        for (let c = 0; c < COLS; c += 1) { if (!grid[g.r][c]) grid[g.r][c] = packFor(c); }
        flashRow = { r: g.r, t: 0 };
      } else if (g.kind === 'taite') {
        let n = 0;
        for (let i = 0; g.fills && i < g.fills.length; i += 1) {
          const f2 = g.fills[i];
          if (!grid[f2.r][f2.c]) { grid[f2.r][f2.c] = packFor(f2.c + i); n += 1; }
        }
        spawnSparks(cx, boardY + (g.r + 1) * sz, '#ffffff', 8 + n * 2);
      } else if (g.kind === 'kuld') {
        addScore(mod('goldPts', SURP.goldPts), cx, cy, '');
      } else if (g.kind === 'aeglus') {
        slowMax = mod('slowSec', SURP.slowFor);
        slowFallT = slowMax;
      } else if (g.kind === 'laeng') {
        if (ladu >= 1) addScore(100, cx, cy, 'Laeng täis +100');
        else giveFast();
      } else if (g.kind === 'brand') {
        addScore(mod('brandPts', SURP.brandPts), cx, cy, '');
        surpBanner = { t: 0 };
      } else if (g.kind === 'kulm') {
        kulmMax = mod('kulmSec', 6);
        kulmT = kulmMax;
      } else if (g.kind === 'topelt') {
        x2Left = mod('x2Pieces', 3);
      } else if (g.kind === 'enn') {
        ennMax = mod('ennSec', 15);
        ennT = ennMax;
        nextCount = 6;
        refillQueue();
      } else if (g.kind === 'kraana') {
        liftColumn(mod('craneCells', 2));
      } else if (g.kind === 'kullarida') {
        goldRow = true;
      }
      settleRows();
      updateHudDom();
      spawnNextPiece();
    }

    function surpLabel(k) {
      if (k === 'kuld') return 'Kuldpakk +' + mod('goldPts', SURP.goldPts);
      if (k === 'brand') return 'Brändiüllatus +' + mod('brandPts', SURP.brandPts);
      return SURP_INFO[k].nimi + '!';
    }

    // Kraana: kõrgeima veeru ülemised täidetud ruudud tõstetakse ära
    function liftColumn(n) {
      let col = -1;
      let top = ROWS;
      for (let c = 0; c < COLS; c += 1) {
        for (let r = 0; r < top; r += 1) { if (grid[r][c]) { top = r; col = c; break; } }
      }
      if (col < 0) return;
      const cells = [];
      for (let r = top; r < ROWS && cells.length < n; r += 1) {
        if (grid[r][col]) { cells.push({ r: r, k: grid[r][col].k, v: grid[r][col].v }); grid[r][col] = null; }
      }
      crane = Core.prefersReducedMotion() ? null : { c: col, cells: cells, t: 0 };
    }

    function drawCrane(bx, by, dt) {
      if (!crane) return;
      crane.t += dt;
      if (crane.t >= CRANE_SECONDS) { crane = null; return; }
      const sz = cellSize;
      const down = Math.min(1, crane.t / 0.25);
      const up = Math.max(0, (crane.t - 0.3) / (CRANE_SECONDS - 0.3));
      const lift = up * up * (crane.cells[0].r + 3) * sz;
      const x = Math.round(bx + crane.c * sz);
      const hookY = by + crane.cells[0].r * sz * down - lift;
      ctx.strokeStyle = '#f2b632';
      ctx.lineWidth = Math.max(2, sz * 0.12);
      ctx.beginPath();
      ctx.moveTo(x + sz / 2, by - sz);
      ctx.lineTo(x + sz / 2, hookY);
      ctx.moveTo(x + sz * 0.15, hookY);
      ctx.lineTo(x + sz * 0.85, hookY);
      ctx.stroke();
      for (let i = 0; i < crane.cells.length; i += 1) {
        const q = crane.cells[i];
        drawPack(ctx, x, Math.round(by + q.r * sz - lift), sz, q.k, q.v);
      }
    }

    // ---------- Avastused, uudised ja erilaen ----------
    function contentNow() { return modeName === 'tarne' ? contentFor(stopIdx + 1) : null; }

    function eriNow() {
      const c = contentNow();
      return c && c.erilaen ? ERI[c.erilaen] : null;
    }

    // Peatustel 11+ saadud tugevdused kehtivad edasi
    function mod(key, base) {
      let v = base;
      if (modeName !== 'tarne') return v;
      for (let i = 0; i < UPGRADES.length; i += 1) {
        if (11 + i * 2 <= stopIdx + 1 && UPGRADES[i].set[key] !== undefined) v = UPGRADES[i].set[key];
      }
      return v;
    }

    function discover(kind) {
      const pr = loadProgress();
      if (pr.found.indexOf(kind) >= 0) return;
      pr.found.push(kind);
      saveProgress(pr);
      updateBookBtn();
      if (DEBUG_SFX) console.log('[pakiladu] avastus ' + kind + ' peatusel ' + (stopIdx + 1));
    }

    // Uudiskaart peatuse alguses: mäng jätkub, kaart on laua kohal
    function showNews() {
      const c = contentNow();
      if (!c || !newsEl) return;
      const n = stopIdx + 1;
      const pr = loadProgress();
      let rows = '';
      const row = function (tag, nimi, kirjeldus) { rows += '<p><b>' + tag + ':</b> ' + Core.escapeHtml(nimi + ', ' + kirjeldus) + '</p>'; };
      if (SURP_FROM[c.unlock] && n <= 40) {
        if (pr.found.indexOf(c.unlock) < 0) row('UUS', SURP_INFO[c.unlock].nimi, SURP_INFO[c.unlock].kirjeldus);
      } else if (c.unlock !== '' && n <= 40) {
        const id = 'p' + n;
        if (pr.seen.indexOf(id) < 0) {
          const u = c.unlock === 'kast' ? { nimi: 'Üllatuskast', kirjeldus: 'kingikast annab üllatuse' } : UPGRADES[c.unlock];
          row('UUS', u.nimi, u.kirjeldus);
          pr.seen.push(id);
          saveProgress(pr);
        }
      }
      if (c.erilaen) row('ERILAEN', ERI[c.erilaen].nimi, ERI[c.erilaen].kirjeldus + ', punktid +' + Math.round((mod('eriMult', ERI_MULT) - 1) * 100) + ' %');
      if (!rows) return;
      newsEl.innerHTML = rows;
      newsEl.hidden = false;
      newsT = 0;
      placeNews();
      if (elapsedSec > 1) playSfx('express');   // mitte kohe lehe avamisel (testhüpe), enne klõpsu heli ei käivitu
    }

    function placeNews() {
      if (!newsEl || newsEl.hidden) return;
      newsEl.style.left = Math.round(boardX) + 'px';
      newsEl.style.width = Math.round(COLS * cellSize) + 'px';
      newsEl.style.top = Math.max(narrow ? 70 : 2, Math.round(boardY - newsEl.offsetHeight - 3)) + 'px';
    }

    function hideNews() {
      newsT = -1;
      if (newsEl) { newsEl.hidden = true; newsEl.innerHTML = ''; }
    }

    function updateBookBtn() {
      if (bookBtn) {
        bookBtn.textContent = 'Kogu ' + loadProgress().found.length + '/' + COLLECT.length;
        bookBtn.hidden = modeName !== 'tarne';
      }
    }

    function openBook() {
      if (!bookEl || !bookEl.hidden || (hold && hold !== 'start') || finished) return;
      const found = loadProgress().found;
      let items = '';
      COLLECT.forEach(function (k) {
        const has = found.indexOf(k) >= 0;
        items += '<button type="button" data-pt-item="' + k + '"' + (has ? ' class="is-found"' : '') + ' aria-label="' + Core.escapeHtml(has ? SURP_INFO[k].nimi : 'Avastamata üllatus') + '"><canvas width="96" height="96"></canvas></button>';
      });
      bookEl.innerHTML = '<div class="pt-book__card" role="dialog" aria-label="Kogu"><h4>Avastatud ' + found.length + '/' + COLLECT.length + '</h4><div class="pt-book__grid">' + items + '</div><p data-pt-bookinfo>Puuduta ikooni.</p><button type="button" data-pt-bookclose>Sulge</button></div>';
      Array.prototype.forEach.call(bookEl.querySelectorAll('[data-pt-item]'), function (btn) {
        const k = btn.getAttribute('data-pt-item');
        const g = btn.firstChild.getContext('2d');
        drawSurpIcon(k, 48, 48, 42, 1, g);
        if (found.indexOf(k) < 0) {
          g.globalCompositeOperation = 'source-in';
          g.fillStyle = '#b9bfc1';
          g.fillRect(0, 0, 96, 96);
        }
      });
      bookEl.hidden = false;
      if (!hold) { hold = 'book'; heldDir = 0; softDropHeld = false; }
      bookEl.querySelector('[data-pt-bookclose]').focus({ preventScroll: true });
    }

    function closeBook() {
      if (!bookEl || bookEl.hidden) return;
      bookEl.hidden = true;
      bookEl.innerHTML = '';
      if (hold === 'book') { hold = null; lastTs = 0; }
    }

    function bookInfo(k) {
      const el = bookEl.querySelector('[data-pt-bookinfo]');
      if (!el) return;
      const has = loadProgress().found.indexOf(k) >= 0;
      el.textContent = has ? SURP_INFO[k].nimi + ': ' + SURP_INFO[k].kirjeldus : 'Veel avastamata' + (SURP_FROM[k] ? ', ilmub alates peatusest ' + SURP_FROM[k] : '');
    }

    // Aktiivsed efektid ikoonidena laua paremas servas
    function drawEffects(bx, by, bw) {
      const list = [];
      if (slowFallT > 0) list.push(['aeglus', slowFallT / slowMax, '']);
      if (kulmT > 0) list.push(['kulm', kulmT / kulmMax, '']);
      if (ennT > 0) list.push(['enn', ennT / ennMax, '']);
      if (x2Left > 0) list.push(['topelt', 1, String(x2Left)]);
      if (goldRow) list.push(['kullarida', 1, 'x' + mod('goldMult', 3)]);
      const r = Math.max(9, cellSize * 0.55);
      for (let i = 0; i < list.length; i += 1) {
        const x = bx + bw - r - 4;
        const y = by + cellSize * 2.2 + i * (r * 2 + 8);
        drawSurpIcon(list[i][0], x, y, r, 1);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(x, y, r + 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, list[i][1])));
        ctx.stroke();
        if (list[i][2]) {
          ctx.font = '800 ' + Math.round(r * 0.9) + 'px Gabarito, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = 'rgba(18, 16, 36, .85)';
          ctx.fillRect(x - r - 2, y + r * 0.2, r * 1.4, r);
          ctx.fillStyle = '#ffffff';
          ctx.fillText(list[i][2], x - r * 0.6 - 2, y + r * 0.72);
        }
      }
    }

    // Kasti avanemise jooniste kiht (kaas, valgusvihk, sisu hüpe, lendavad pakid)
    function drawGiftFx(bx, by) {
      if (!gf) return;
      const sz = cellSize;
      const t = gf.t;
      const calm = Core.prefersReducedMotion();
      const x = Math.round(bx + gf.c * sz);
      const y = Math.round(by + gf.r * sz);
      if (t < (calm ? 0.1 : SURP.shake)) return;
      if (calm) { drawGiftLid(x, y, sz, 1.9); return; }
      const u0 = t - SURP.shake;
      drawGiftLid(x, y, sz, easeOutCubic(u0 / 0.25) * 2.0);
      // valgusvihk
      const al = Math.max(0, Math.min(1, u0 / 0.12)) * Math.max(0, Math.min(1, (SURP.shake + SURP.hop - t) / 0.18)) * 0.6;
      if (al > 0.01) {
        const gr = ctx.createLinearGradient(0, y + sz * 0.2, 0, y - sz * 3.6);
        gr.addColorStop(0, 'rgba(255, 236, 170, ' + al.toFixed(3) + ')');
        gr.addColorStop(1, 'rgba(255, 236, 170, 0)');
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.moveTo(x + sz * 0.1, y + sz * 0.2);
        ctx.lineTo(x + sz * 0.9, y + sz * 0.2);
        ctx.lineTo(x + sz * 1.5, y - sz * 3.6);
        ctx.lineTo(x - sz * 0.5, y - sz * 3.6);
        ctx.closePath();
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
      const u = Math.min(1, u0 / SURP.hop);
      if (gf.kind === 'taite' && gf.fills) {
        for (let i = 0; i < gf.fills.length; i += 1) {
          const fl = gf.fills[i];
          const tx = bx + fl.c * sz;
          const ty = by + fl.r * sz;
          const e = easeOutCubic(u);
          const px = x + (tx - x) * e;
          const py = y + (ty - y) * e - Math.sin(Math.PI * e) * sz * 1.4;
          drawPack(ctx, Math.round(px), Math.round(py), sz, 1 + ((fl.c + i) % 6), (fl.c + i) % 2);
        }
      } else {
        const cx = x + sz * 0.5;
        const cyy = y + sz * 0.1 - Math.sin(Math.PI * u) * sz * 1.5 - u * sz * 0.7;
        drawSurpIcon(gf.kind, cx, cyy, sz * 0.4 * (0.5 + 0.5 * Math.min(1, u * 3)), u > 0.85 ? (1 - u) / 0.15 : 1);
      }
    }

    // Aeglustuse toon, konfetti, mündisadu, rea sähvatus ja brändiüllatuse silt
    function drawSurpriseOverlay(bx, by, bw, bh, dt) {
      if (slowFallT > 0) {
        ctx.fillStyle = 'rgba(90, 170, 255, .1)';
        ctx.fillRect(bx, by, bw, bh);
      }
      if (kulmT > 0) {
        ctx.fillStyle = 'rgba(150, 225, 255, .12)';
        ctx.fillRect(bx, by, bw, bh);
      }
      if (flashRow) {
        flashRow.t += dt;
        if (flashRow.t >= 0.3) flashRow = null;
        else {
          ctx.fillStyle = 'rgba(255, 255, 255, ' + (0.8 * (1 - flashRow.t / 0.3)).toFixed(2) + ')';
          ctx.fillRect(bx, by + flashRow.r * cellSize, bw, cellSize);
        }
      }
      for (let i = confetti.length - 1; i >= 0; i -= 1) {
        const q = confetti[i];
        q.life += dt;
        if (q.life >= q.max || q.y > by + bh + 20) { confetti.splice(i, 1); continue; }
        q.vy += (q.coin ? 300 : 520) * dt;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        q.rot += q.vr * dt;
        ctx.globalAlpha = Math.min(1, (q.max - q.life) / 0.3);
        ctx.fillStyle = q.col;
        if (q.coin) {
          const w2 = Math.abs(Math.cos(q.rot)) * q.sz + 1;
          ctx.beginPath();
          ctx.ellipse(q.x, q.y, w2, q.sz, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.save();
          ctx.translate(q.x, q.y);
          ctx.rotate(q.rot);
          ctx.fillRect(-q.sz / 2, -q.sz / 4, q.sz, q.sz / 2);
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1;
      if (surpBanner) {
        surpBanner.t += dt;
        const b = surpBanner.t;
        if (b >= SURP.bannerSec) surpBanner = null;
        else {
          const a = Math.min(1, b / 0.2) * Math.min(1, (SURP.bannerSec - b) / 0.4);
          const text = String(opts.surpriseText || 'Sinu üllatus siia');
          const pw = Math.min(bw * 0.92, cellSize * 8.5);
          const ph = cellSize * 3.9;
          const px = bx + (bw - pw) / 2;
          const py = by + bh * 0.3 - (1 - Math.min(1, b / 0.25)) * cellSize * 0.6;
          ctx.globalAlpha = a;
          ctx.fillStyle = '#ffffff';
          roundRectPath(ctx, px, py, pw, ph, 14);
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = colors.a;
          ctx.stroke();
          const st = stickerImg();
          const lh = ph * 0.5;
          if (st) {
            const lz = fitSize(st, pw * 0.7, lh);
            ctx.drawImage(st, px + (pw - lz.w) / 2, py + ph * 0.08 + (lh - lz.h) / 2, lz.w, lz.h);
          } else {
            ctx.fillStyle = colors.a;
            ctx.font = '800 ' + Math.round(lh * 0.7) + 'px Gabarito, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(opts.mark || ''), px + pw / 2, py + ph * 0.08 + lh / 2);
          }
          let fs = Math.max(13, cellSize * 0.62);
          ctx.font = '800 ' + fs.toFixed(1) + 'px Gabarito, sans-serif';
          const tw = ctx.measureText(text).width;
          if (tw > pw - 20) { fs *= (pw - 20) / tw; ctx.font = '800 ' + fs.toFixed(1) + 'px Gabarito, sans-serif'; }
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#16181a';
          ctx.fillText(text, px + pw / 2, py + ph * 0.72);
          ctx.globalAlpha = 1;
        }
      }
    }

    function resetSurprise(full) {
      gf = null;
      slowFallT = 0;
      confetti = [];
      surpBanner = null;
      flashRow = null;
      kulmT = 0;
      x2Left = 0;
      lockMult = 1;
      ennT = 0;
      goldRow = false;
      crane = null;
      hideNews();
      closeBook();
      if (full) { giftsMade = 0; surprisesOpened = 0; sinceGift = 0; sinceSpecial = 9; }
    }

    function movePiece(dx) {
      if (!current || finished || phase !== 'play') return false;
      if (!collides(current, current.x + dx, current.y)) {
        current.x += dx;
        bumpLockReset();
        return true;
      }
      return false;
    }

    function rotatePiece() {
      if (!current || finished || phase !== 'play') return false;
      const rotated = rotateMatrixCW(current.shape);
      // 2D wall-kick & floor-kick nihutuskontroll, et pööramine serva või teiste pakkide ääres ei takerduks
      const kicks = [
        [0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0],
        [0, -1], [-1, -1], [1, -1], [0, -2]
      ];
      for (let i = 0; i < kicks.length; i += 1) {
        const kx = kicks[i][0];
        const ky = kicks[i][1];
        if (!collides(current, current.x + kx, current.y + ky, rotated)) {
          // pööre rakendub kohe, kick liigutab pakki visualX/visualY lühikese tween'iga (50 ms)
          current.shape = rotated;
          current.x += kx;
          current.y += ky;
          bumpLockReset();
          playSfx('rotate');
          return true;
        }
      }
      return false;
    }

    function softDropStep(fromPlayer) {
      if (!current || finished || phase !== 'play') return false;
      if (!collides(current, current.x, current.y + 1)) {
        current.y += 1;
        dropAccum = 0;
        lockAccum = 0;
        if (fromPlayer) {
          score += 1;
          Core.emit(container, 'scorechange', { module: 'parcel-tetris', score: score, delta: 1 }, opts.onScoreChange);
        }
        return true;
      }
      return false;
    }

    function hardDrop() {
      if (!current || finished || phase !== 'play') return;
      const startY = current.y;
      const gy = getGhostY(current);
      const dist = Math.max(0, gy - startY);
      if (dist > 1 && !Core.prefersReducedMotion()) {
        dropTrails.push({
          x: boardX + current.x * cellSize,
          y1: boardY + startY * cellSize,
          y2: boardY + (gy + current.shape.length) * cellSize,
          w: current.shape[0].length * cellSize,
          color: '255, 246, 228',
          alpha: 0.34
        });
      }
      current.y = gy;
      visualX = current.x;
      visualY = current.y;
      dropAccum = 0;
      lockAccum = 0;
      lockCurrentPiece(dist);
    }

    function drawPack(g, x, y, size, k, v, h) {
      if (k === GIFT) { drawGiftFace(g, x, y, size, false, 0); return; }
      if (sheet) g.drawImage(sheet, k * PX + 1, v * PX + 1, PX - 2, PX - 2, x, y, size, h || size);
      else {
        g.fillStyle = '#c99a60';
        g.fillRect(x + 1, y + 1, size - 2, size - 2);
      }
    }

    // Kast jõuab joonistusse kahes osas: kõigepealt kõik küljed (kaugeim kadumispunktist esimesena), siis kõik eesseinad
    function queueBox(x, y, k, v, glow, timer, glass, sy, wy, ang) {
      if (bxN >= PERSPECTIVE.max) return;
      bxX[bxN] = x;
      bxY[bxN] = y;
      bxK[bxN] = k;
      bxV[bxN] = v;
      bxG[bxN] = glow;
      bxT[bxN] = timer;
      bxGl[bxN] = glass;
      bxS[bxN] = sy;
      bxW[bxN] = wy || 0;
      bxA[bxN] = ang || 0;
      const dx = x + cellSize * .5 - vpX;
      const dy = y + cellSize * .5 - vpY;
      bxD[bxN] = dx * dx + dy * dy;
      bxN += 1;
    }

    function drawQuad(a, b, c, d, e, f, g, h, color) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(a, b);
      ctx.lineTo(c, d);
      ctx.lineTo(e, f);
      ctx.lineTo(g, h);
      ctx.closePath();
      ctx.fill();
    }

    // Klaasipakk: kahvatu sinine kiht ja läige, purunenul lisaks praod
    function drawGlass(x, y, s, broken) {
      ctx.fillStyle = 'rgba(176, 222, 250, .42)';
      ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, .85)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 2.5, y + 2.5, s - 5, s - 5);
      ctx.beginPath();
      ctx.moveTo(x + s * .18, y + s * .42);
      ctx.lineTo(x + s * .42, y + s * .18);
      ctx.stroke();
      if (broken) {
        ctx.strokeStyle = 'rgba(20, 30, 40, .7)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x + s * .5, y + s * .08);
        ctx.lineTo(x + s * .42, y + s * .45);
        ctx.lineTo(x + s * .7, y + s * .62);
        ctx.moveTo(x + s * .42, y + s * .45);
        ctx.lineTo(x + s * .15, y + s * .8);
        ctx.stroke();
      }
    }

    // Ekspressi taimer: ring pakil tühjeneb 12 sekundi jooksul
    // Ajanäit: sujuv kaar iga kaadriga, värv HSL-is rohelisest oranžiks ja punaseks, viimasel 3 s pulss
    function drawTimerRing(x, y, s, frac) {
      const cx = x + s * .5;
      const cy = y + s * .5;
      const r = s * .27;
      const secs = frac * EXPRESS_SECONDS;
      const pulse = (secs <= 3 && secs > 0 && !Core.prefersReducedMotion()) ? .5 + .5 * Math.sin(animClock * 11) : 0;
      const baseW = Math.min(cargoDpr >= 2 ? 4 : 3, s * .17);
      ctx.lineCap = 'round';
      ctx.lineWidth = baseW;
      ctx.strokeStyle = 'rgba(20, 24, 28, .55)';
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      if (frac > 0) {
        ctx.lineWidth = baseW + pulse * 1.2;
        ctx.strokeStyle = TIMER_COL[Math.max(0, Math.min(TIMER_COL.length - 1, Math.round(frac * 100)))];
        ctx.globalAlpha = 1 - pulse * .25;
        ctx.beginPath();
        ctx.arc(cx, cy, r, -Math.PI * .5, -Math.PI * .5 + Math.PI * 2 * frac);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.lineCap = 'butt';
    }

    // Taust joonistatakse kaubiku taha, kuhu kere ei ulatu. Eelrenderdatud pildid, kaadris uusi objekte ei looda.
    function drawBgSet(t, alpha, floorY) {
      if (alpha <= 0.003 || !bgReady(t)) return;
      const set = bgImgs[t];
      const sc = floorY / BG_H;
      const tw = BG_W * sc;
      ctx.globalAlpha = alpha;
      for (let i = 0; i < 4; i += 1) {
        let x = 0;
        while (x < cw) {
          ctx.drawImage(set[i], x, 0, tw + 1, floorY);
          x += tw;
        }
      }
      ctx.globalAlpha = 1;
    }

    function drawBoxes() {
      const n = bxN;
      const dp = PERSPECTIVE.depth;
      const s = cellSize;
      for (let i = 0; i < n; i += 1) {
        let j = i - 1;
        while (j >= 0 && bxD[bxOrder[j]] < bxD[i]) { bxOrder[j + 1] = bxOrder[j]; j -= 1; }
        bxOrder[j + 1] = i;
      }
      if (n > 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, .12)';
        ctx.beginPath();
        for (let i = 0; i < n; i += 1) ctx.rect(Math.round(bxX[i]) - 3, Math.round(bxY[i]) + bxW[i] - 3, s + 6, s + 6);
        ctx.fill();
      }
      // koordinaadid täisarvuks, et alapikslid ei vibreeriks (võnkumine lisatakse pärast)
      for (let o = 0; o < n; o += 1) {
        const i = bxOrder[o];
        const x0 = Math.round(bxX[i]);
        const yTop = Math.round(bxY[i]);
        const y0 = yTop + Math.round(s * (1 - bxS[i])) + bxW[i];
        const x1 = x0 + s;
        const y1 = yTop + s + bxW[i];
        const tone = bxK[i] === GIFT ? getGiftTone() : (sheet ? (sideTone[bxK[i] * 2 + bxV[i]] || fbTone) : fbTone);
        // tagasein
        const tx0 = Math.round(vpX + (x0 - vpX) * dp);
        const tx1 = Math.round(vpX + (x1 - vpX) * dp);
        const ty0 = Math.round(vpY + (y0 - vpY) * dp);
        const ty1 = Math.round(vpY + (y1 - vpY) * dp);
        if (vpX > x1 + .5) drawQuad(x1, y0, x1, y1, tx1, ty1, tx1, ty0, tone.side);
        else if (vpX < x0 - .5) drawQuad(x0, y0, x0, y1, tx0, ty1, tx0, ty0, tone.side);
        if (vpY > y1 + .5) drawQuad(x0, y1, x1, y1, tx1, ty1, tx0, ty1, tone.bottom);
        else if (vpY < y0 - .5) drawQuad(x0, y0, x1, y0, tx1, ty0, tx0, ty0, tone.top);
      }
      for (let i = 0; i < n; i += 1) {
        const px = Math.round(bxX[i]);
        const py = Math.round(bxY[i]) + bxW[i];
        if (bxK[i] === GIFT) drawGiftFace(ctx, px, py + Math.round(s * (1 - bxS[i])), s, bxGl[i] === 3, bxA[i]);
        else drawPack(ctx, px, py + Math.round(s * (1 - bxS[i])), s, bxK[i], bxV[i], Math.round(s * bxS[i]));
        if (bxG[i] > 0.04) {
          ctx.fillStyle = 'rgba(255, 248, 230, ' + (bxG[i] * 0.28).toFixed(2) + ')';
          ctx.fillRect(px, py, s, s);
        }
        if (bxGl[i] === 1 || bxGl[i] === 2) drawGlass(px, py, s, bxGl[i] === 2);
        if (bxT[i] >= 0) drawTimerRing(px, py, s, bxT[i]);
      }
      bxN = 0;
    }

    function queueGhost(x, y, k, v, land) {
      if (gN >= 8) return;
      gX[gN] = Math.round(x);
      gY[gN] = Math.round(y);
      gK[gN] = k;
      gV[gN] = v;
      gLand[gN] = land;
      const dx = x + cellSize * .5 - vpX;
      const dy = y + cellSize * .5 - vpY;
      gD[gN] = dx * dx + dy * dy;
      gN += 1;
    }

    // Kohavihje: kogu paki kontuur (ruutude liidu välisserv). Ees pidev kontuur ja kerge täide, taga õhuke joon
    // samas perspektiivis kui kastid, välisnurkadest ühendusjooned. Joonistatakse enne päris kaste.
    function drawGhostBoxes() {
      const n = gN;
      gN = 0;
      if (n === 0) return;
      const dp = PERSPECTIVE.depth;
      const s = cellSize;
      const breath = Core.prefersReducedMotion() ? 0 : Math.sin(animClock * Math.PI * 2 / 1.2) * .04;
      let minX = gX[0];
      let minY = gY[0];
      for (let i = 1; i < n; i += 1) { if (gX[i] < minX) minX = gX[i]; if (gY[i] < minY) minY = gY[i]; }
      gMask.fill(0);
      for (let i = 0; i < n; i += 1) {
        gMask[(Math.round((gY[i] - minY) / s) + 1) * 6 + Math.round((gX[i] - minX) / s) + 1] = 1;
      }
      const tone = sheet ? (sideTone[gK[0] * 2 + gV[0]] || fbTone) : fbTone;
      const ox = minX - s;
      const oy = minY - s;
      // taga: sama kontuur kadumispunkti poole tagaseina sügavusele, ainult joon
      ctx.lineWidth = 1;
      ctx.lineJoin = 'round';
      ctx.globalAlpha = .22 + breath;
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath();
      for (let r = 1; r < 5; r += 1) {
        for (let c = 1; c < 5; c += 1) {
          if (!gMask[r * 6 + c]) continue;
          const x0 = ox + c * s;
          const y0 = oy + r * s;
          const x1 = x0 + s;
          const y1 = y0 + s;
          if (!gMask[r * 6 + c - 1]) { ghostEdge(x0, y0, x0, y1, dp); }
          if (!gMask[r * 6 + c + 1]) { ghostEdge(x1, y0, x1, y1, dp); }
          if (!gMask[(r - 1) * 6 + c]) { ghostEdge(x0, y0, x1, y0, dp); }
          if (!gMask[(r + 1) * 6 + c]) { ghostEdge(x0, y1, x1, y1, dp); }
        }
      }
      ctx.stroke();
      // ühendusjooned ainult välisnurkadest (ees tagasi)
      ctx.globalAlpha = .18;
      ctx.beginPath();
      for (let r = 1; r < 6; r += 1) {
        for (let c = 1; c < 6; c += 1) {
          const cnt = gMask[(r - 1) * 6 + c - 1] + gMask[(r - 1) * 6 + c] + gMask[r * 6 + c - 1] + gMask[r * 6 + c];
          if (cnt !== 1) continue;
          const vx = ox + c * s;
          const vy = oy + r * s;
          ctx.moveTo(vx + .5, vy + .5);
          ctx.lineTo(Math.round(vpX + (vx - vpX) * dp) + .5, Math.round(vpY + (vy - vpY) * dp) + .5);
        }
      }
      ctx.stroke();
      // ees: kerge täide paki tooniga
      ctx.fillStyle = tone.front;
      ctx.globalAlpha = .16 + breath;
      for (let i = 0; i < n; i += 1) ctx.fillRect(gX[i], gY[i], s, s);
      // kerge sisemine helk ülaserval
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < n; i += 1) {
        const r = Math.round((gY[i] - minY) / s) + 1;
        const c = Math.round((gX[i] - minX) / s) + 1;
        if (gMask[(r - 1) * 6 + c]) continue;
        ctx.globalAlpha = .16 + breath;
        ctx.fillRect(gX[i], gY[i], s, Math.max(2, Math.round(s * .14)));
        ctx.globalAlpha = .07 + breath * .5;
        ctx.fillRect(gX[i], gY[i] + Math.max(2, Math.round(s * .14)), s, Math.max(2, Math.round(s * .14)));
      }
      // ees: pidev 2 px kontuur
      ctx.lineWidth = 2;
      ctx.globalAlpha = .85 + breath;
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath();
      for (let r = 1; r < 5; r += 1) {
        for (let c = 1; c < 5; c += 1) {
          if (!gMask[r * 6 + c]) continue;
          const x0 = ox + c * s;
          const y0 = oy + r * s;
          const x1 = x0 + s;
          const y1 = y0 + s;
          if (!gMask[r * 6 + c - 1]) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y1); }
          if (!gMask[r * 6 + c + 1]) { ctx.moveTo(x1, y0); ctx.lineTo(x1, y1); }
          if (!gMask[(r - 1) * 6 + c]) { ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); }
          if (!gMask[(r + 1) * 6 + c]) { ctx.moveTo(x0, y1); ctx.lineTo(x1, y1); }
        }
      }
      ctx.stroke();
      ctx.lineJoin = 'miter';
      ctx.globalAlpha = 1;
    }

    // Tagumise kontuuri serv: sama kadumispunkt ja sügavus mis kastidel, täisarvuline pooleteise pikslini
    function ghostEdge(xa, ya, xb, yb, dp) {
      ctx.moveTo(Math.round(vpX + (xa - vpX) * dp) + .5, Math.round(vpY + (ya - vpY) * dp) + .5);
      ctx.lineTo(Math.round(vpX + (xb - vpX) * dp) + .5, Math.round(vpY + (yb - vpY) * dp) + .5);
    }

    function updateLevelProgress() {
      if (modeName === 'tarne') {
        if (level !== stopIdx + 1) { level = stopIdx + 1; updateHudDom(); }
        return;
      }
      const nextLevel = 1 + Math.floor(lines / 4) + Math.floor(elapsedSec / 40);
      if (nextLevel > level) {
        level = nextLevel;
        playSfx('levelup');
        if (!Core.prefersReducedMotion()) {
          floaters.push({ x: cw / 2, y: boardY + cellSize * 2.4, text: 'Tase ' + level + ', kiirem!', life: 0, maxLife: 1.1 });
        }
        updateHudDom();
      }
    }

    function updateHudDom() {
      if (linesEl) linesEl.textContent = String(lines);
      if (levelEl) levelEl.textContent = String(modeName === 'tarne' ? stopIdx + 1 : level);
    }

    function resizeCanvas() {
      if (destroyed || !stageEl) return;
      // Canvas katab kogu mängu, laud ise mahub lava (stageEl) sisse
      // Klass tuleb panna enne mõõtmist: see muudab lava kõrgust
      narrow = Boolean(window.matchMedia && window.matchMedia('(max-width: 699.98px), (orientation: portrait)').matches) && rootEl.getBoundingClientRect().width < 900;
      rootEl.classList.toggle('pt-narrow', narrow);
      const all = rootEl.getBoundingClientRect();
      const rect = stageEl.getBoundingClientRect();
      if (all.width < 20) return;
      cw = all.width;
      ch = all.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingQuality = 'high';   // 192 px ruudud väikseks: pehme allavalimine ilma servapikslite värelemiseta

      // Kitsas vaates: kõrgus 20,3 ruutu (kaubik pildi ülaservast ratasteni), laius kitsaimate uste järgi
      const spanH = narrow ? 20.3 : 20.9;
      const fitW = narrow ? (cw - 4) * VAN.cell / (2 * (VAN.w / 2 - DOOR_W) + 2 * (DOOR_W - 28) * DOOR_MIN) : rect.width / 12.7;
      cellSize = Math.max(12, Math.floor(Math.min(fitW, rect.height / spanH)));
      const s = cellSize / VAN.cell;
      doorF = narrow ? Math.max(DOOR_MIN, Math.min(1, (cw / 2 - 2 - (VAN.w / 2 - DOOR_W) * s) / ((DOOR_W - 28) * s))) : 1;
      const top = rect.top - all.top + (rect.height - cellSize * spanH) * .5;
      boardX = Math.round(rect.left - all.left + (rect.width - cellSize * COLS) * .5);
      boardY = Math.round(top + cellSize * (narrow ? 1.5 : 1.75));
      rootEl.style.setProperty('--floor', Math.round(boardY + cellSize * 17.1) + 'px');
      if (skipEl) {
        skipEl.style.left = (boardX + COLS * cellSize - 6) + 'px';
        skipEl.style.top = Math.round(boardY + cellSize * 3.2) + 'px';
      }
      if (bookBtn) {
        bookBtn.style.left = Math.round(boardX + COLS * cellSize) + 'px';
        bookBtn.style.top = Math.round(boardY + ROWS * cellSize + 2) + 'px';
      }
      placeNews();
      cargoDpr = dpr;
      cargoCanvas.width = Math.round(COLS * cellSize * dpr);
      cargoCanvas.height = Math.round(ROWS * cellSize * dpr);
      cargoDark.width = cargoCanvas.width;
      cargoDark.height = cargoCanvas.height;
      cargoCtx.imageSmoothingQuality = 'high';
      cargoDirty = true;
      buildVignette(dpr);
      buildVan();
    }

    function drawDoors(bx, by, bw, bh, pe, calm) {
      const half = bw * .5;
      if (calm) {
        ctx.globalAlpha = pe;
        ctx.fillStyle = '#d3d8d9';
        ctx.fillRect(bx, by, bw, bh);
        ctx.globalAlpha = 1;
        return;
      }
      const e = 1 - Math.pow(1 - pe, 3);
      const pw = half * e;
      ctx.fillStyle = '#d3d8d9';
      ctx.fillRect(bx, by, pw, bh);
      ctx.fillRect(bx + bw - pw, by, pw, bh);
      ctx.fillStyle = 'rgba(20, 28, 32, .35)';
      ctx.fillRect(bx + pw - 3, by, 3, bh);
      ctx.fillRect(bx + bw - pw, by, 3, bh);
      ctx.fillStyle = 'rgba(255, 255, 255, .5)';
      ctx.fillRect(bx + 4, by + 4, Math.max(0, pw - 8), 3);
      ctx.fillRect(bx + bw - pw + 4, by + 4, Math.max(0, pw - 8), 3);
    }

    // Surve riba laua vasakul serval: täitub alt üles, 80 % juures vilgub
    function drawSurve(bx, by, bw, bh, calm) {
      const w = Math.max(6, Math.round(cellSize * 0.34));
      const x = Math.max(2, Math.round(bx - w - Math.max(3, cellSize * 0.2)));
      const y = Math.round(by + cellSize * 1.2);
      const h = Math.round(bh - cellSize * 1.2);
      const hot = surve >= SURVE.warn || surveGrace > 0;
      ctx.fillStyle = 'rgba(18, 16, 36, .72)';
      ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
      const fh = Math.round(h * Math.max(0, Math.min(1, surve)));
      const dim = hot && !calm && Math.floor(animClock * 6) % 2 === 1;
      ctx.fillStyle = kulmT > 0 ? '#7fd3ff' : hot ? (dim ? '#ffd0c8' : '#ef4444') : '#f2b632';
      ctx.fillRect(x, y + h - fh, w, fh);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 2, Math.round(y + h * (1 - SURVE.warn)), w + 4, 1);
      const fs = Math.max(9, Math.round(cellSize * 0.42));
      ctx.font = '800 ' + fs + 'px Gabarito, sans-serif';
      const tw = ctx.measureText('Surve').width + 8;
      const lx = Math.max(1, Math.round(x + w * 0.5 - tw * 0.5));
      ctx.fillStyle = 'rgba(18, 16, 36, .82)';
      ctx.fillRect(lx, y - fs - 8, Math.round(tw), fs + 5);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Surve', lx + tw * 0.5, y - fs * 0.5 - 5);
    }

    // Kaubiku lambid lähevad punaseks
    function drawRedLamps(bx, by, calm) {
      const lamps = [[2.5, 0.35, 7.35, 0.7], [3.5, 1.15, 6.4, 1.45]];
      const a = calm || phase !== 'lose' ? 1 : (Math.floor(phaseT * 7) % 2 ? 0.55 : 1);
      for (let i = 0; i < lamps.length; i += 1) {
        const L = lamps[i];
        const x = Math.round(bx + L[0] * cellSize);
        const y = Math.round(by + L[1] * cellSize);
        const w = Math.round((L[2] - L[0]) * cellSize);
        const h = Math.max(4, Math.round((L[3] - L[1]) * cellSize));
        ctx.globalAlpha = a;
        ctx.fillStyle = '#ef2b2b';
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = 'rgba(239, 43, 43, .28)';
        ctx.fillRect(x - 5, y - 4, w + 10, h + 8);
        ctx.fillRect(x - 12, y + h, w + 24, Math.round(cellSize * 1.4));
        ctx.globalAlpha = 1;
      }
    }

    // Õrn vinjett laua servadest (üks eelrenderdatud pilt)
    function buildVignette(dpr) {
      const w = Math.max(2, Math.round(COLS * cellSize * dpr));
      const h = Math.max(2, Math.round(ROWS * cellSize * dpr));
      vignette = document.createElement('canvas');
      vignette.width = w;
      vignette.height = h;
      const c = vignette.getContext('2d');
      c.translate(w / 2, h / 2);
      c.scale(w / 2, h / 2);
      const g = c.createRadialGradient(0, 0, 0.55, 0, 0, 1.35);
      g.addColorStop(0, 'rgba(0, 0, 0, 0)');
      g.addColorStop(1, 'rgba(0, 0, 0, .5)');
      c.fillStyle = g;
      c.fillRect(-1, -1, 2, 2);
    }

    function drawPlate(text, y, alpha, bx, bw) {
      let fsz = Math.max(11, Math.min(17, Math.round(cellSize * 0.58)));
      ctx.font = '700 ' + fsz + 'px Gabarito, sans-serif';
      const maxW = bw - 28;
      let lines = [text];
      if (ctx.measureText(text).width > maxW) {
        const mid = text.length / 2;
        let at = -1;
        for (let i = 0; i < text.length; i += 1) {
          if (text.charAt(i) === ' ' && (at < 0 || Math.abs(i - mid) < Math.abs(at - mid))) at = i;
        }
        if (at > 0) lines = [text.slice(0, at), text.slice(at + 1)];
        while (fsz > 9 && Math.max(ctx.measureText(lines[0]).width, lines[1] ? ctx.measureText(lines[1]).width : 0) > maxW) {
          fsz -= 1;
          ctx.font = '700 ' + fsz + 'px Gabarito, sans-serif';
        }
      }
      let tw = 0;
      for (let i = 0; i < lines.length; i += 1) tw = Math.max(tw, ctx.measureText(lines[i]).width);
      const lh = fsz * 1.25;
      const w = Math.min(bw - 12, tw + 24);
      const h = lh * lines.length + fsz * 0.7;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(18, 16, 36, .72)';
      ctx.fillRect(Math.round(bx + bw * 0.5 - w * 0.5), Math.round(y), Math.round(w), Math.round(h));
      ctx.fillStyle = '#f6f3ee';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < lines.length; i += 1) ctx.fillText(lines[i], Math.round(bx + bw * 0.5), Math.round(y + fsz * 0.35 + lh * (i + 0.5)));
      ctx.globalAlpha = 1;
    }

    function renderFrame(dt) {
      ctx.clearRect(0, 0, cw, ch);
      const cineOn = hold === 'intro' && cineT >= 0 && !cineCalm;
      if (cineOn) {
        ctx.save();
        const ds = 1 + 0.25 * (1 - easeOutCubic((cineT - 0.4) / 0.6));
        let shx = 0;
        let shy = 0;
        const su = cineT - (CINE.slam + CINE.slamDur);
        if (su >= 0 && su < 0.25) {
          const sa = 6 * (1 - su / 0.25);
          shx = Math.sin(su * 120) * sa;
          shy = Math.cos(su * 95) * sa * 0.5;
        }
        ctx.translate(cw / 2 + shx, ch / 2 + shy);
        ctx.scale(ds, ds);
        ctx.translate(-cw / 2, -ch / 2);
      }

      if (Math.abs(boardBounceY) > 0.1 || Math.abs(boardBounceVel) > 0.3) {
        // sammudeks jagatud, et vedru püsiks stabiilne ka pika kaadri korral
        const steps = Math.max(1, Math.ceil(dt / 0.008));
        const h = Math.min(dt, 0.1) / steps;
        for (let st = 0; st < steps; st += 1) {
          boardBounceVel += (-SUSPENSION.omega * SUSPENSION.omega * boardBounceY - 2 * SUSPENSION.zeta * SUSPENSION.omega * boardBounceVel) * h;
          boardBounceY += boardBounceVel * h;
        }
      } else {
        boardBounceY = 0;
        boardBounceVel = 0;
      }

      const bx = boardX;
      const calmMotion = Core.prefersReducedMotion();
      const by = boardY + boardBounceY;
      const bw = COLS * cellSize;
      const bh = ROWS * cellSize;
      vpX = Math.round(bx + bw * .5);
      vpY = Math.round(by + bh - 7.25 * cellSize);
      bxN = 0;

      // visuaalsete efektide taimerid
      landT = Math.min(1, landT + dt / FX.land);
      wobT = Math.min(1, wobT + dt / FX.wob);
      if (freezeT > 0) freezeT -= dt;
      if (holdHideT > 0) holdHideT -= dt;
      const wobOff = (wobT < 1 && !calmMotion) ? Math.sin(wobT * Math.PI * 4) * (1 - wobT) * wobAmp : 0;

      ctx.save();
      if (slowT > 0 && !calmMotion) {
        // 4 rea kaamera: väike lähendus, mis lõdveneb tagasi
        const zp = Math.min(1, slowT / FX.slowDur);
        const z = 1 + FX.zoom * zp * zp * (3 - 2 * zp);
        const zx = bx + bw * .5;
        const zy = by + bh * .5;
        ctx.translate(zx, zy);
        ctx.scale(z, z);
        ctx.translate(-zx, -zy);
      }
      ctx.save();
      // vari põrandal ja kaubik
      const k = cellSize / VAN.cell;
      const fy = boardY + cellSize * 18.75;
      ctx.save();
      ctx.translate(cw / 2, fy);
      ctx.scale(1, .085);
      const sh = ctx.createRadialGradient(0, 0, cellSize * 3, 0, 0, cellSize * 9);
      sh.addColorStop(0, 'rgba(20, 24, 28, .5)');
      sh.addColorStop(1, 'rgba(20, 24, 28, 0)');
      ctx.fillStyle = sh;
      ctx.fillRect(-cellSize * 9, -cellSize * 9, cellSize * 18, cellSize * 18);
      ctx.restore();
      if (BACKGROUND_ENABLED) {
        const bgFloor = Math.max(8, Math.min(ch, fy));
        const curT = Math.min(BG_TODS.length - 1, stopIdx);
        if (bgReady(curT) && bgVis < 1) bgVis = Math.min(1, bgVis + dt / 0.4);
        if (phase === 'stop' && stopIdx > 0) {
          const fromT = Math.min(BG_TODS.length - 1, stopIdx - 1);
          const fade = calmMotion ? BG_FADE_CALM : BG_FADE;
          const x = Math.max(0, Math.min(1, phaseT / fade));
          drawBgSet(fromT, 1, bgFloor);
          drawBgSet(curT, x, bgFloor);
        } else {
          drawBgSet(curT, bgVis, bgFloor);
        }
      }
      const vanCut = DOOR_W * (1 - doorF);   // kummalgi küljel ära jääv laius pildi pikslites
      if (vanCache) ctx.drawImage(vanCache, bx - (VAN.x - vanCut) * k, by - VAN.y * k, (VAN.w - 2 * vanCut) * k, VAN.h * k);
      if (vanCache) drawVanBrand(bx, by, k);
      if (cineOn) drawCineLamps(bx, by);
      // sisemus tagaplaanile
      ctx.fillStyle = 'rgba(24, 20, 18, .505)';   // sisu 25 % tumedam kui enne (.34), pakid joonistatakse selle peale
      ctx.fillRect(bx, by, bw, bh);
      if (vignette) ctx.drawImage(vignette, Math.round(bx), Math.round(by), bw, bh);
      ctx.beginPath();
      ctx.rect(bx, by, bw, bh);
      ctx.clip();

      // Tolm ja tempel jäävad kuhjatud ridade alla ning ainult laua piirkonda
      for (let i = puffs.length - 1; i >= 0; i -= 1) {
        const pf = puffs[i];
        pf.life += dt;
        if (pf.life >= pf.max) { puffs.splice(i, 1); continue; }
        pf.r += pf.vr * dt;
        pf.x += pf.vx * dt;
        pf.y += pf.vy * dt;
        ctx.globalAlpha = (1 - pf.life / pf.max) * .5;
        ctx.fillStyle = pf.col;
        ctx.beginPath();
        ctx.arc(pf.x, pf.y, pf.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Kaubiku tagaosa: varem täis saanud read (eelrenderdatud), peatuse vahetusel libisevad välja
      let cargoOffX = 0;
      // Tarnekäik: taga olev kuhi kasvab surve riba järgi
      let shakeX = 0;
      if (modeName === 'tarne') {
        const want = Math.round(surve * CARGO_SLOTS);
        if (want !== cargoCount) fillCargo(want);
        if (!calmMotion && !finished && !hold && phase === 'play' && surve >= SURVE.warn) shakeX = Math.round(Math.sin(animClock * 42) * 2);
      }
      if (cargoDirty) renderCargo();
      if (cargoCount > 0) {
        cargoOffX += shakeX;
        ctx.drawImage(cargoCanvas, Math.round(bx + cargoOffX), Math.round(by), bw, bh);
        // aktiivse virna kohal olevad kuhjatud read on veel tumedamad
        let topRow = ROWS;
        for (let tr = 0; tr < ROWS && topRow === ROWS; tr += 1) {
          for (let tc = 0; tc < COLS; tc += 1) { if (grid[tr][tc]) { topRow = tr; break; } }
        }
        const lineTarget = topRow * cellSize;
        if (cargoLineY > bh) cargoLineY = bh;
        cargoLineY = calmMotion ? lineTarget : cargoLineY + (lineTarget - cargoLineY) * Math.min(1, dt * 10);
        if (cargoLineY > 1) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(bx + cargoOffX, by, bw, cargoLineY);
          ctx.clip();
          ctx.drawImage(cargoDark, Math.round(bx + cargoOffX), Math.round(by), bw, bh);
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }

      // Täis read liiguvad oma sügavusse ja jäävad sinna kuhjuma (vähendatud liikumisel ilmuvad hajumisega)
      for (let i = pushed.length - 1; i >= 0; i -= 1) {
        const row = pushed[i];
        row.t += dt / .55;
        if (row.t >= 1) {
          if (modeName !== 'tarne') addCargoRow(row);
          pushed.splice(i, 1);
          continue;
        }
        const tt = row.t < 0 ? 0 : row.t;
        const e = calmMotion ? 1 : tt * tt * (3 - 2 * tt);
        const rz = CARGO_DEPTHS - (row.slot % CARGO_DEPTHS);
        const rfl = Math.floor(row.slot / CARGO_DEPTHS) % 2;
        const f = 1 + (CARGO_F[rz] - 1) * e;
        const rowY = row.y + ((ROWS - 1 - rfl) - row.y) * e;
        ctx.globalAlpha = calmMotion ? Math.max(0, row.t) : 1;
        const tint = row.t < 0 ? 'rgba(255, 255, 255, .62)' : CARGO_TINT_RGB + (CARGO_TINT_A[rz] * e).toFixed(2) + ')';
        if (canFilter && row.t >= 0) ctx.filter = 'saturate(' + (1 - (1 - CARGO_SAT[rz]) * e).toFixed(2) + ')';
        for (let c = 0; c < COLS; c += 1) {
          const x = vpX + (bx + c * cellSize - vpX) * f + cargoOffX;
          const y = vpY + (by + rowY * cellSize - vpY) * f;
          if (!row.cells[c]) continue;
          drawPack(ctx, x, y, cellSize * f, row.cells[c].k, row.cells[c].v);
          ctx.fillStyle = tint;
          ctx.fillRect(x, y, cellSize * f, cellSize * f);
        }
        if (canFilter) ctx.filter = 'none';
        ctx.globalAlpha = 1;
      }
      let sink = 0;
      if (settle) {
        settle.t += dt / .26;
        if (settle.t >= 1) settle = null;
        else sink = settle.t < 0 ? 1 : 1 - settle.t * settle.t;
      }

      // Ohukõrguse hoiatushelk ülemisel piiril, kui torn kerkib tipu 3 rea sisse
      let inDanger = false;
      for (let dr = 0; dr < 3 && !inDanger; dr += 1) {
        for (let dc = 0; dc < COLS; dc += 1) {
          if (grid[dr][dc]) { inDanger = true; break; }
        }
      }
      if (inDanger && !finished) {
        const pulse = Core.prefersReducedMotion() ? 0.32 : (0.18 + 0.22 * (0.5 + 0.5 * Math.sin(animClock * 7.2)));
        const dGrad = ctx.createLinearGradient(bx, by, bx, by + cellSize * 2.6);
        dGrad.addColorStop(0, 'rgba(239, 68, 68, ' + pulse.toFixed(2) + ')');
        dGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = dGrad;
        ctx.fillRect(bx, by, bw, cellSize * 2.6);
      }

      // koorem täis: pakid löövad vastu lage
      let hit = 0;
      if (phase === 'lose' && !calmMotion) {
        const u = Math.min(1, phaseT / 1.0);
        hit = -Math.round(Math.abs(Math.sin(u * Math.PI * 4)) * (1 - u) * cellSize * 0.6);
      }
      for (let r = 0; r < ROWS; r += 1) {
        for (let c = 0; c < COLS; c += 1) {
          const cell = grid[r][c];
          if (cell) {
            let sy = 1;
            if (landT < 1) {
              for (let li = 0; li < landN; li += 1) { if (landR[li] === r && landC[li] === c) sy = 1 - 0.06 * (1 - landT); }
            }
            const wy = (wobOff !== 0 && r >= wobTop && r <= wobTop + 1) ? wobOff : 0;
            let gxo = 0;
            let gyo = 0;
            let gst = cell.glass || 0;
            if (cell.gift && gf && gf.r === r && gf.c === c) {
              if (!calmMotion && gf.t < SURP.shake) {
                gxo = Math.round(Math.sin(gf.t * 70) * SURP.shakePx);
                gyo = Math.round(Math.cos(gf.t * 83) * 1);
              }
              if (gf.rev) gst = 3;
            }
            queueBox(bx + c * cellSize + gxo, by + (r - (sink ? settle.offs[r] * sink : 0)) * cellSize + gyo + hit, cell.k, cell.v, 0, cell.isExpress ? Math.max(0, Math.min(1, (cell.due - elapsedSec) / EXPRESS_SECONDS)) : -1, gst, sy, wy);
          }
        }
      }

      // Hard Drop liikumisjälg (60 fps sujuv hajumine)
      for (let i = dropTrails.length - 1; i >= 0; i -= 1) {
        const tr = dropTrails[i];
        tr.alpha -= dt * 2.4;
        if (tr.alpha <= 0) { dropTrails.splice(i, 1); continue; }
        const tGrad = ctx.createLinearGradient(tr.x, tr.y1, tr.x, tr.y2);
        tGrad.addColorStop(0, 'rgba(' + tr.color + ', 0)');
        tGrad.addColorStop(1, 'rgba(' + tr.color + ', ' + tr.alpha.toFixed(2) + ')');
        ctx.fillStyle = tGrad;
        ctx.fillRect(tr.x, tr.y1, tr.w, Math.max(0, tr.y2 - tr.y1));
      }

      if (current && !finished) {
        // sujuv liikumine: x 40 ms, y veidi pehmemalt. Rea täitumisel on visuaalne seisak 80 ms.
        const lerpX = calmMotion ? 1 : 1 - Math.exp(-3 * dt / FX.move);
        const lerpY = calmMotion ? 1 : Math.min(1, dt * 22);
        if (freezeT <= 0) {
          visualX += (current.x - visualX) * lerpX;
          visualY += (current.y - visualY) * lerpY;
        }

        const gy = getGhostY(current);
        if (ghostOn && gy > current.y) {
          for (let r = 0; r < current.shape.length; r += 1) {
            for (let c = 0; c < current.shape[r].length; c += 1) {
              if (!current.shape[r][c]) continue;
              if (gy + r >= 0) {
                queueGhost(bx + (current.x + c) * cellSize, by + (gy + r) * cellSize, current.k, (r + c) % 2, (r + 1 >= current.shape.length || !current.shape[r + 1][c]) ? 1 : 0);
              }
            }
          }
        }
        drawGhostBoxes();
        const lockGlow = isGrounded(current) && lockAccum > 0 ? Math.min(1, lockAccum / LOCK_DELAY) : 0;
        for (let r = 0; r < current.shape.length; r += 1) {
          for (let c = 0; c < current.shape[r].length; c += 1) {
            if (!current.shape[r][c]) continue;
            if (current.y + r >= 0 && holdHideT <= 0) {
              const cx = bx + (visualX + c) * cellSize;
              const cy = by + (visualY + r) * cellSize;
              queueBox(cx, cy, current.k, (r + c) % 2, lockGlow, current.isExpress ? Math.max(0, Math.min(1, (current.due - elapsedSec) / EXPRESS_SECONDS)) : -1, current.isGlass ? 1 : 0, 1, 0, (current.gift && !calmMotion && !isGrounded(current)) ? Math.sin(animClock * 7) * 0.07 : 0);
            }
          }
        }
      }

      drawBoxes();
      if (x2Left > 0 && current && !finished) {
        ctx.strokeStyle = '#ffd24a';
        ctx.lineWidth = 2.5;
        for (let r = 0; r < current.shape.length; r += 1) {
          for (let c = 0; c < current.shape[r].length; c += 1) {
            if (current.shape[r][c] && current.y + r >= 0) ctx.strokeRect(Math.round(bx + (visualX + c) * cellSize) + 1, Math.round(by + (visualY + r) * cellSize) + 1, cellSize - 2, cellSize - 2);
          }
        }
      }
      drawGiftFx(bx, by);
      // uksed: sprindi lõpus ja tarnepeatuses (liikumise vähendamisel hajub kate)
      if (phase === 'ending') drawDoors(bx, by, bw, bh, Math.min(1, phaseT / END_SECONDS), calmMotion);
      else if (phase === 'stop') {
        const pe = phaseT < HALT.hold ? Math.min(1, phaseT / HALT.close) : Math.max(0, 1 - (phaseT - HALT.hold) / (HALT.open - HALT.hold));
        if (pe > 0) drawDoors(bx, by, bw, bh, pe, calmMotion);
      }
      ctx.restore();

      // Tempel: pakkide ja uste peal
      for (let i = stamps.length - 1; i >= 0; i -= 1) {
        const sm = stamps[i];
        sm.life += dt;
        if (sm.life >= sm.max) { stamps.splice(i, 1); continue; }
        const p = sm.life / sm.max;
        const pop = calmMotion ? 1 : (p < .16 ? 1.5 - 0.5 * (p / .16) : 1);
        const fs = Math.round(cellSize * (sm.big ? 1.15 : (sm.small ? .55 : .8)));
        ctx.save();
        ctx.translate(sm.x, sm.y);
        if (!calmMotion) ctx.rotate(-.12);
        ctx.scale(pop, pop);
        ctx.globalAlpha = p < .1 ? p / .1 : Math.min(1, (1 - p) / .35);
        ctx.font = '800 ' + fs + 'px Gabarito, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const tw = ctx.measureText(sm.text).width + fs * .7;
        ctx.fillStyle = 'rgba(255, 255, 255, .9)';
        ctx.fillRect(-tw / 2, -fs * .75, tw, fs * 1.5);
        ctx.lineWidth = Math.max(2, fs * .1);
        ctx.strokeStyle = colors.a;
        ctx.strokeRect(-tw / 2, -fs * .75, tw, fs * 1.5);
        ctx.fillStyle = '#16181a';
        ctx.fillText(sm.text, 0, fs * .04);
        ctx.restore();
      }
      ctx.globalAlpha = 1;


      if (modeName === 'tarne') drawSurve(bx, by, bw, bh, calmMotion);
      if (phase === 'lose' || (finished && endReason === 'topout' && modeName === 'tarne')) drawRedLamps(bx, by, calmMotion);

      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        const sp = sparks[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) { sparks.splice(i, 1); continue; }
        sp.vy += 260 * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        ctx.globalAlpha = 1 - sp.life / sp.maxLife;
        ctx.fillStyle = sp.color;
        ctx.fillRect(sp.x, sp.y, sp.size, sp.size);
      }
      ctx.globalAlpha = 1;

      for (let i = floaters.length - 1; i >= 0; i -= 1) {
        const fl = floaters[i];
        fl.life += dt;
        if (fl.life >= fl.maxLife) { floaters.splice(i, 1); continue; }
        const p = fl.life / fl.maxLife;
        ctx.globalAlpha = p < 0.12 ? p / 0.12 : Math.min(1, (1 - p) / 0.3);
        ctx.font = '700 19px Gabarito, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const tw = ctx.measureText(fl.text).width + 22;
        const fyy = fl.y - p * 26;
        ctx.fillStyle = '#fff';
        ctx.fillRect(fl.x - tw / 2, fyy - 16, tw, 32);
        ctx.fillStyle = '#16181a';
        ctx.fillText(fl.text, fl.x, fyy + 1);
      }
      ctx.globalAlpha = 1;

      drawSurpriseOverlay(bx, by, bw, bh, dt);
      drawCrane(bx, by, dt);
      drawEffects(bx, by, bw);

      // Hoia: lendavad pakid
      for (let i = flyers.length - 1; i >= 0; i -= 1) {
        const fl = flyers[i];
        fl.t += dt / FX.hold;
        if (fl.t >= 1) { flyers.splice(i, 1); continue; }
        const e = fl.t * fl.t * (3 - 2 * fl.t);
        const sz = fl.s0 + (fl.s1 - fl.s0) * e;
        const px = fl.fx + (fl.tx - fl.fx) * e - fl.shape[0].length * sz * .5;
        const py = fl.fy + (fl.ty - fl.fy) * e - fl.shape.length * sz * .5;
        for (let r = 0; r < fl.shape.length; r += 1) {
          for (let c = 0; c < fl.shape[r].length; c += 1) {
            if (fl.shape[r][c]) drawPack(ctx, px + c * sz, py + r * sz, sz, fl.k, (r + c) % 2);
          }
        }
      }

      if (rhythmT > 0 && mode === 'play') {
        const rr = cellSize * 0.62;
        const rcx = bx + bw - rr - 6;
        const rcy = by + rr + 6;
        const rf = Math.max(0, Math.min(1, rhythmT / RHYTHM.seconds));
        ctx.fillStyle = 'rgba(18, 16, 36, .55)';
        ctx.beginPath();
        ctx.arc(rcx, rcy, rr + 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(2.5, cellSize * 0.12);
        ctx.strokeStyle = TIMER_COL[Math.round(rf * 100)];
        ctx.beginPath();
        ctx.arc(rcx, rcy, rr, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * rf);
        ctx.stroke();
        ctx.lineCap = 'butt';
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '800 ' + Math.round(cellSize * 0.5) + 'px Gabarito, sans-serif';
        ctx.fillText(RHYTHM_TXT[rhythmMult], rcx, rcy + 1);
      }
      if (mode === 'bonus') drawBonus(bx, by, bw, bh);

      // Peatuse sissejuhatus ja algõpetus: pehme silt, mäng ei peatu
      if (mode === 'play' && phase === 'play') {
        if (introT >= 0) {
          const ia = Math.min(1, introT / 0.2, (INTRO.show - introT) / 0.3);
          drawPlate(introText, by + cellSize * 0.5, Math.max(0, ia), bx, bw);
        }
        if (tutT >= 0 && stopIdx === 0) {
          const ta = Math.min(1, (TUT.seconds - tutT) / 0.4);
          drawPlate(touchDevice ? 'Nipsa küljele, puuduta pööramiseks, nipsa alla kukutamiseks' : '\u2190 \u2192 liiguta, \u2191 pööra, Tühik kukuta', by + bh - cellSize * 3.4, Math.max(0, ta), bx, bw);
        }
      }

      // Peatuse vahetus: ainult teade, kaubik jääb paigale
      if (phase === 'stop') {
        const pr = Math.min(1, phaseT / HALT.total);
        const nextText = 'Järgmine piir ' + limitAt(stopsDone + 1) + ' punkti';
        const bandW = bw - 12;
        let fsz = Math.max(12, Math.min(19, Math.round(cellSize * .72)));
        ctx.font = '700 ' + fsz + 'px Gabarito, sans-serif';
        while (fsz > 10 && ctx.measureText(nextText).width > bandW - 16) { fsz -= 1; ctx.font = '700 ' + fsz + 'px Gabarito, sans-serif'; }
        ctx.globalAlpha = pr < .12 ? pr / .12 : Math.min(1, (1 - pr) / .2);
        const bh2 = fsz * 3.3;
        const by2 = boardY + cellSize * 5;
        ctx.fillStyle = 'rgba(255, 255, 255, .94)';
        ctx.fillRect(bx + 6, by2, bandW, bh2);
        ctx.fillStyle = '#16181a';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(stopBanner, bx + bw * .5, by2 + bh2 * .34);
        ctx.font = '600 ' + fsz + 'px Gabarito, sans-serif';
        ctx.fillText(nextText, bx + bw * .5, by2 + bh2 * .72);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
      if (cineOn) {
        ctx.restore();
        drawCineOver();
      }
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
      const dt = lastTs ? Math.min(0.05, Math.max(0, (ts - lastTs) * 0.001)) : 0.016;
      lastTs = ts;
      animClock += dt;
      if (hold === 'intro') {
        cineT += dt;
        if (cineCalm) {
          winEl.style.opacity = Math.max(0, 1 - cineT / CINE.calmFade).toFixed(3);
          if (cineT >= CINE.calmFade) endCine();
        } else if (cineT >= CINE.total) endCine();
      }
      if (introT >= 0) { introT += dt; if (introT >= INTRO.show) introT = -1; }
      if (tutT >= 0) { tutT += dt; if (tutT >= TUT.seconds) tutT = -1; }

      if (!finished && !hold && mode === 'bonus') {
        updateBonus(dt);
      } else if (!finished && !hold && phase === 'stop') {
        const before = phaseT;
        phaseT += dt;
        if (before < HALT.close && phaseT >= HALT.close) {
          stamps.push({ x: boardX + COLS * cellSize * 0.5, y: boardY + cellSize * 9, life: 0, max: HALT.open - HALT.close, big: true, text: 'TARNITUD' });
          playSfx('slam');
        }
        if (!shipped && phaseT >= HALT.open) shipRows();
        if (phaseT >= HALT.total) {
          if (bonusPending && !Core.prefersReducedMotion()) {
            bonusPending = false;
            startBonus();
          } else {
            if (bonusPending) {
              bonusPending = false;
              addScore(BONUS.flatPts, boardX + COLS * cellSize * 0.5, boardY + cellSize * 7, '');
              stamps.push({ x: boardX + COLS * cellSize * 0.5, y: boardY + cellSize * 7, life: 0, max: 1.2, big: false, small: true, text: 'Bonus +' + BONUS.flatPts });
            }
            finishHalt();
          }
        }
      } else if (!finished && !hold && phase === 'lose') {
        phaseT += dt;
        if (phaseT >= LOSE_SECONDS) finishGame('topout');
      } else if (!finished && !hold && phase === 'ending') {
        phaseT += dt;
        if (phaseT >= END_SECONDS) finishGame(endReason);
      }

      if (!finished && !hold && phase === 'play') {
        // Sujuv DAS/ARR horisontaalne liikumine
        if (heldDir !== 0) {
          dasAccum += dt;
          if (dasAccum >= DAS_DELAY) {
            arrAccum += dt;
            while (arrAccum >= ARR_RATE) {
              arrAccum -= ARR_RATE;
              movePiece(heldDir);
            }
          }
        }

        elapsedSec += dt;
        levelT += dt;
        if (slowFallT > 0) slowFallT = Math.max(0, slowFallT - dt);
        if (kulmT > 0) kulmT = Math.max(0, kulmT - dt);
        if (ennT > 0) {
          ennT -= dt;
          if (ennT <= 0) { ennT = 0; nextCount = DIFFS[diffKey].preview; drawNextQueue(); }
        }
        if (newsT >= 0) { newsT += dt; if (newsT >= NEWS_SECONDS) hideNews(); }
        if (gf) updateGift(dt);
        if (modeName === 'tarne' && !gf && phase === 'play') updateSurve(dt);
        if (rhythmT > 0) {
          rhythmT -= dt;
          if (rhythmT <= 0) { rhythmT = 0; rhythmMult = 1; combo = 0; }
        }
        if (order) {
          orderT -= dt;
          if (orderT <= 0) newOrder();
        }
        const blinkNow = order && orderT < ORDER.blink && Math.floor(animClock * 4) % 2 === 0;
        if (Boolean(blinkNow) !== orderBlinkOn) { orderBlinkOn = Boolean(blinkNow); if (orderEl) orderEl.style.opacity = blinkNow ? '.3' : '1'; }
        if (score !== hudScore || Math.ceil(timeLimit - levelT) !== lastTimeShown) updateStopHud();
        if (modeName === 'tarne' && phase === 'play' && !gf && score >= limitAt(stopsDone + 1)) startHalt();
        if (levelT >= timeLimit && phase === 'play') {
          levelT = timeLimit;
          phase = 'ending';
          phaseT = 0;
          endReason = 'time';
          heldDir = 0;
          softDropHeld = false;
          updateStopHud();
        }
        updateLevelProgress();
        if (current && phase === 'play') {
          // Algul rahulik (0.72 s), kiireneb astmeliselt/sujuvalt iga taseme ja rea järel kuni pingelise temponi (0.11 s)
          const baseInterval = Math.max(0.11, 0.72 * (modeName === 'tarne' ? currentLevel().kiirus : Math.pow(0.84, level - 1)) * DIFFS[diffKey].drop / (slowFallT > 0 ? SURP.slowMul : 1));
          const dropInterval = softDropHeld ? Math.min(0.055, baseInterval * 0.22) : baseInterval;
          if (isGrounded(current)) {
            lockAccum += dt;
            if (lockAccum >= LOCK_DELAY) {
              lockCurrentPiece(0);
            }
          } else {
            lockAccum = 0;
            if (!(introT >= 0 && introT < INTRO.hold)) dropAccum += dt;
            if (dropAccum >= dropInterval) {
              dropAccum -= dropInterval;
              softDropStep(softDropHeld);
            }
          }
        }
      }

      if (Math.abs(score - displayedScore) > 0.5) {
        displayedScore += (score - displayedScore) * Math.min(1, dt * 12);
        if (scoreEl) scoreEl.textContent = String(Math.round(displayedScore));
      } else if (displayedScore !== score) {
        displayedScore = score;
        if (scoreEl) scoreEl.textContent = String(Math.round(score));
      }

      // aegluubis aeglustub ainult joonistus, mängu ajastus jääb samaks
      const vdt = slowT > 0 ? dt * FX.slowMul : dt;
      if (slowT > 0) slowT -= dt;
      renderFrame(vdt);
      rafId = window.requestAnimationFrame(tick);
    }

    function forceWin() {
      if (destroyed) return;
      lines = Math.max(lines, 8);
      stopsDone = Math.max(stopsDone, 1);
      level = Math.max(level, 3);
      bestCombo = Math.max(bestCombo, 3);
      if (score < 1260) score = 1260;
      finishGame('force-win');
    }

    function reset() {
      if (destroyed) return;
      stopLoop();
      grid = createEmptyGrid();
      initRng();
      bag = [];
      sinceI = 0;
      rhythmT = 0;
      rhythmMult = 1;
      ladu = 0;
      order = null;
      shownFeat = { order: false, rhythm: false, fast: false };
      updateFeatures(true);
      startIntro();
      tutT = 0;
      pieceCounter = 0;
      heldPiece = null;
      holdUsedThisTurn = false;
      score = 0;
      displayedScore = 0;
      bestScore = loadBestScore();
      recordBrokenThisRun = false;
      lines = 0;
      level = 1;
      combo = 0;
      bestCombo = 0;
      expressCleared = 0;
      elapsedSec = 0;
      phase = 'play';
      phaseT = 0;
      mode = 'play';
      bonusPending = false;
      glassBrokeStop = false;
      bonusDir = 0;
      bonusPtr = -1;
      trayTarget = -1;
      for (let bi = 0; bi < BONUS.max; bi += 1) iA[bi] = 0;
      if (skipEl) skipEl.hidden = true;
      bgVis = 0;
      stopIdx = 0;
      stopsDone = 0;
      surve = 0;
      surveGrace = 0;
      surveRows = 0;
      xidSeq = 0;
      xidCounted = new Set();
      puffs = [];
      stamps = [];
      resetSurprise(true);
      clearCargo();
      cargoLineY = 1e5;
      landN = 0;
      landT = 1;
      wobT = 1;
      freezeT = 0;
      slowT = 0;
      holdHideT = 0;
      flyers = [];
      lastTimeShown = -1;
     
      dropAccum = 0;
      lockAccum = 0;
      lockResets = 0;
      animClock = 0;
      finished = false;
      endReason = '';
      boardBounceY = 0;
      boardBounceVel = 0;
      dropTrails = [];
      pushed = [];
      settle = null;
      floaters = [];
      sparks = [];
      winEl.hidden = true;
      winEl.innerHTML = '';
      if (scoreEl) scoreEl.textContent = '0';
      resizeCanvas();
      nextQueue.length = 0;
      refillQueue();
      spawnNextPiece();
      updateHudDom();
      updateStopHud();
      Core.emit(container, 'scorechange', { module: 'parcel-tetris', score: 0, delta: 0 }, opts.onScoreChange);
      hold = null;
      stopsDone = 0;
      if (urlDiff) beginRun(urlDiff);
      else { startRun(); showStart(); }
      rafId = window.requestAnimationFrame(tick);
    }

    function onKeyDown(ev) {
      if (hold === 'book' && !destroyed && ev.key === 'Escape') { ev.preventDefault(); closeBook(); return; }
      if (hold === 'intro' && !destroyed && (ev.key === ' ' || ev.key === 'Enter' || ev.key === 'Escape')) { ev.preventDefault(); endCine(); return; }
      // Tulemuskaardil alustavad enter ja tühik uut mängu (teisele nupule liikununa töötab see nupp)
      if (finished && !destroyed && !hold && !winEl.hidden && (ev.key === 'Enter' || ev.key === ' ') && winEl.querySelector('[data-pt-retry]')) {
        const other = ev.target && ev.target.closest && ev.target.closest('button, input, textarea, a');
        if (other && !other.hasAttribute('data-pt-retry')) return;
        ev.preventDefault();
        if (!ev.repeat && performance.now() - cardAt > 400) retryRun();   // et kukutamise vajutus kaarti vahele ei jätaks
        return;
      }
      if (destroyed || finished || hold || isPanelExiting()) return;
      const tag = ev.target && ev.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      tutT = -1;
      if (mode === 'bonus') {
        if (ev.key === 'Escape') { ev.preventDefault(); endBonus(true); return; }
        if (ev.key === 'ArrowLeft' || ev.key === 'a' || ev.key === 'A') { ev.preventDefault(); bonusDir = -1; }
        else if (ev.key === 'ArrowRight' || ev.key === 'd' || ev.key === 'D') { ev.preventDefault(); bonusDir = 1; }
        else if (ev.key.indexOf('Arrow') === 0 || ev.key === ' ') ev.preventDefault();
        return;
      }
      if (ev.key === 'v' || ev.key === 'V') {
        ev.preventDefault();
        if (!ev.repeat) quickDeliver();
      } else if (ev.key === 'ArrowLeft' || ev.key === 'a' || ev.key === 'A') {
        ev.preventDefault();
        if (!ev.repeat) {
          movePiece(-1);
          heldDir = -1;
          dasAccum = 0;
          arrAccum = 0;
        }
      } else if (ev.key === 'ArrowRight' || ev.key === 'd' || ev.key === 'D') {
        ev.preventDefault();
        if (!ev.repeat) {
          movePiece(1);
          heldDir = 1;
          dasAccum = 0;
          arrAccum = 0;
        }
      } else if (ev.key === 'ArrowUp' || ev.key === 'w' || ev.key === 'W' || ev.key === 'x' || ev.key === 'X') {
        ev.preventDefault();
        if (!ev.repeat) rotatePiece();
      } else if (ev.key === 'ArrowDown' || ev.key === 's' || ev.key === 'S') {
        ev.preventDefault();
        softDropHeld = true;
        if (!ev.repeat) softDropStep(true);
      } else if (ev.key === ' ') {
        ev.preventDefault();
        if (!ev.repeat) hardDrop();
      } else if (ev.key === 'c' || ev.key === 'C' || ev.key === 'Shift') {
        ev.preventDefault();
        if (!ev.repeat) holdCurrentPiece();
      }
    }

    // Aken kaotab fookuse: hoitud klahvid ei jää "kinni"
    function releaseHeldInput() {
      bonusDir = 0;
      heldDir = 0;
      softDropHeld = false;
      dasAccum = 0;
      arrAccum = 0;
    }

    function onVisibility() {
      if (document.hidden) releaseHeldInput();
    }

    function onKeyUp(ev) {
      if (ev.key === 'ArrowLeft' || ev.key === 'a' || ev.key === 'A') { if (bonusDir === -1) bonusDir = 0; }
      else if (ev.key === 'ArrowRight' || ev.key === 'd' || ev.key === 'D') { if (bonusDir === 1) bonusDir = 0; }
      if (ev.key === 'ArrowLeft' || ev.key === 'a' || ev.key === 'A') {
        if (heldDir === -1) heldDir = 0;
      } else if (ev.key === 'ArrowRight' || ev.key === 'd' || ev.key === 'D') {
        if (heldDir === 1) heldDir = 0;
      } else if (ev.key === 'ArrowDown' || ev.key === 's' || ev.key === 'S') {
        softDropHeld = false;
      }
    }

    function bonusPointerX(ev) {
      const rect = canvas.getBoundingClientRect();
      return ev.clientX - rect.left - boardX - BONUS.trayW * cellSize * 0.5;
    }

    function onCanvasPointerDown(ev) {
      if (hold === 'intro') { endCine(); return; }
      if (destroyed || finished || hold) return;
      tutT = -1;
      if (mode === 'bonus') { bonusPtr = ev.pointerId; trayTarget = Math.max(0, bonusPointerX(ev)); return; }
      swipeState = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, lastStepX: ev.clientX, moved: false };
    }

    function onCanvasPointerMove(ev) {
      if (mode === 'bonus') { if (ev.pointerId === bonusPtr) trayTarget = Math.max(0, bonusPointerX(ev)); return; }
      if (!swipeState || ev.pointerId !== swipeState.id || finished) return;
      const dxStep = ev.clientX - swipeState.lastStepX;
      const stepPx = Math.max(16, cellSize * 0.82);
      if (Math.abs(dxStep) >= stepPx) {
        movePiece(dxStep > 0 ? 1 : -1);
        swipeState.lastStepX = ev.clientX;
        swipeState.moved = true;
      }
    }

    function onCanvasPointerUp(ev) {
      if (mode === 'bonus' || bonusDir !== 0) {
        bonusDir = 0;
        if (ev.pointerId === bonusPtr) bonusPtr = -1;
        if (mode === 'bonus') return;
      }
      if (heldDir !== 0 && !ev.key) heldDir = 0;
      softDropHeld = false;
      if (!swipeState || ev.pointerId !== swipeState.id) return;
      const dy = ev.clientY - swipeState.y;
      const dx = ev.clientX - swipeState.x;
      const moved = swipeState.moved;
      swipeState = null;
      if (!moved && dy > 32 && Math.abs(dy) > Math.abs(dx)) {
        hardDrop();
      } else if (!moved && Math.hypot(dx, dy) < 12) {
        rotatePiece();
      }
    }

    // Viivituseta pointerdown juhtimine nuppudele (vasak/parem toetab ka allhoidmist!)
    function onRootPointerDown(ev) {
      if (hold === 'intro' && !ev.target.closest('[data-pt-sound]')) { endCine(); return; }
      if (destroyed || finished || hold) return;
      tutT = -1;
      if (mode === 'bonus') {
        const ba = ev.target.closest('[data-pt-act]');
        if (ba) {
          ev.preventDefault();
          const bact = ba.getAttribute('data-pt-act');
          if (bact === 'left') bonusDir = -1;
          else if (bact === 'right') bonusDir = 1;
        } else if (ev.target.closest('[data-pt-hold-btn]')) ev.preventDefault();
        return;
      }
      if (ev.target.closest('[data-pt-hold-btn]')) {
        ev.preventDefault();
        holdCurrentPiece();
        return;
      }
      const actBtn = ev.target.closest('[data-pt-act]');
      if (!actBtn) return;
      ev.preventDefault();
      const act = actBtn.getAttribute('data-pt-act');
      if (act === 'left') {
        movePiece(-1);
        heldDir = -1;
        dasAccum = 0;
        arrAccum = 0;
      } else if (act === 'right') {
        movePiece(1);
        heldDir = 1;
        dasAccum = 0;
        arrAccum = 0;
      } else if (act === 'rotate') {
        rotatePiece();
      } else if (act === 'down') {
        softDropHeld = true;
        softDropStep(true);
      } else if (act === 'drop') {
        hardDrop();
      } else if (act === 'fast') {
        quickDeliver();
      }
    }

    function onRootClick(ev) {
      if (destroyed) return;
      if (ev.target.closest('[data-pt-sound]')) {
        soundOn = !soundOn;
        drawSoundBtn();
        applyMute();
        return;
      }
      if (ev.target.closest('[data-pt-skip]')) { endBonus(true); return; }
      if (ev.target.closest('[data-pt-bookbtn]')) { openBook(); return; }
      if (ev.target.closest('[data-pt-bookclose]')) { closeBook(); return; }
      const item = ev.target.closest('[data-pt-item]');
      if (item) { bookInfo(item.getAttribute('data-pt-item')); return; }
      const dBtn = ev.target.closest('[data-pt-diff]');
      if (dBtn && hold === 'start') {
        diffKey = dBtn.getAttribute('data-pt-diff');
        showStart();
        const sel = winEl.querySelector('.is-def');
        if (sel) sel.focus({ preventScroll: true });
        return;
      }
      if (ev.target.closest('[data-pt-play]') && hold === 'start') {
        beginRun(diffKey);
        startCine();
        return;
      }
      if (ev.target.closest('[data-pt-retry]')) { retryRun(); return; }
      const copyBtn = ev.target.closest('[data-pt-copy]');
      if (copyBtn) { copyLog(copyBtn); return; }
      if (ev.target.closest('[data-pt-restart]')) { reset(); return; }
      if (ev.target.closest('[data-pt-continue]')) {
        const payload = buildResultPayload();
        Core.emit(container, 'submit', payload, opts.onSubmit);
        if (typeof opts.onContinue === 'function') {
          try { opts.onContinue(payload); } catch (_) {}
        }
      }
    }

    rootEl.addEventListener('pointerdown', onRootPointerDown);
    rootEl.addEventListener('click', onRootClick);
    canvas.addEventListener('pointerdown', onCanvasPointerDown);
    window.addEventListener('pointermove', onCanvasPointerMove);
    window.addEventListener('pointerup', onCanvasPointerUp);
    window.addEventListener('pointercancel', onCanvasPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('blur', releaseHeldInput);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('keyup', onKeyUp);

    if (typeof window.ResizeObserver === 'function') {
      resizeObs = new window.ResizeObserver(function () {
        if (!destroyed && !isPanelExiting()) resizeCanvas();
      });
      resizeObs.observe(stageEl);
      resizeObs.observe(rootEl);
    }

    const parentPanel = container.closest('.ad-mod-gm-panel');
    if (parentPanel && typeof window.MutationObserver === 'function') {
      panelExitObs = new window.MutationObserver(function () {
        if (parentPanel.classList.contains('is-exiting')) {
          stopLoop();
        }
      });
      panelExitObs.observe(parentPanel, { attributes: true, attributeFilter: ['class'] });
    }

    reset();
    Promise.all([vanImg.done, maskImg.done, packImg.done, aoImg ? aoImg.done : 0, glowImg ? glowImg.done : 0, edgeImg ? edgeImg.done : 0, logoImg ? logoImg.done : 0, markImg ? markImg.done : 0, document.fonts ? document.fonts.load('800 38px Gabarito') : 0]).then(function () {
      if (destroyed) return;
      measureLogo();
      buildSheet();
      drawOrderIcon();
      buildVan();
      ensureBg(0);
      ensureBg(1);
      drawNextQueue();
      drawMiniPreview(holdCtx, holdCanvas, heldPiece);
    });

    return {
      reset: reset,
      forceWin: forceWin,
      getState: buildResultPayload,
      destroy: function () {
        if (destroyed) return;
        destroyed = true;
        stopLoop();
        closeAudio();
        if (resizeObs) {
          try { resizeObs.disconnect(); } catch (_) {}
          resizeObs = null;
        }
        if (panelExitObs) {
          try { panelExitObs.disconnect(); } catch (_) {}
          panelExitObs = null;
        }
        rootEl.removeEventListener('pointerdown', onRootPointerDown);
        rootEl.removeEventListener('click', onRootClick);
        canvas.removeEventListener('pointerdown', onCanvasPointerDown);
        window.removeEventListener('pointermove', onCanvasPointerMove);
        window.removeEventListener('pointerup', onCanvasPointerUp);
        window.removeEventListener('pointercancel', onCanvasPointerUp);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('blur', releaseHeldInput);
        document.removeEventListener('visibilitychange', onVisibility);
        container.innerHTML = '';
        Core.emit(container, 'close', { module: 'parcel-tetris' }, opts.onClose);
      }
    };
  }

  AdModules.ParcelTetris = Object.freeze({
    mount: mount,
    COLS: COLS,
    ROWS: ROWS
  });
})(window);
