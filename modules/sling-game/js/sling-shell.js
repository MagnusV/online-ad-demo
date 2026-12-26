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
  // maa-alused leiud tasemete kaupa: [pilt, x maailmas]
  // maa all: [pilt, x, sügavus, kalle, peegeldus]; luud ja pudi puistab mootor iga taseme mulda ise (puru.webp, ristkülikud kirjutab art/ground/cut.py)
  var FINDS = {
    'Värav': ['mikrofon', 640, 84, -0.1], 'Klaasmaja': ['agent', 720, 92, 0.08], 'Puukuur': ['kohver', 660, 92, -0.35], 'Kivimüür': ['mitra', 780, 86, 0.12], 'Pommiauk': ['tankitorn', 720, 90, 0.22],
    'Kaks torni': ['boss', 700, 90, -0.09], 'Kivilinnus': ['kindral', 690, 92, 0.1], 'Rippsild': ['nahktagi', 760, 94, -0.07], 'Suur kindlus': ['ametnik', 660, 88, 0.13], 'Mägi': ['mammut', 700, 100, -0.2],
    'Lõhkekast': ['gaasimask', 700, 88, 0.09], 'Katused': ['mitra', 740, 90, -0.14, 1], 'Raamid': ['karate', 700, 104, 0.3], 'Saar': ['boss', 820, 92, 0.12, 1], 'Kaks küngast': ['gaas', 690, 88, 0.12],
    'Kuplid': ['wc', 760, 92, -0.5], 'Suur linnus': ['kindral', 700, 90, -0.12, 1], 'Teleekraanid': ['mikrofon', 640, 90, 0.14, 1], 'Puurid': ['nahktagi', 640, 94, 0.1, 1], 'Plaanipärane': ['ametnik', 620, 88, -0.1, 1],
    'Punker': ['gaasimask', 680, 90, -0.12, 1], 'Kõnepult': ['agent', 700, 92, -0.1, 1], 'Sild': ['tankitorn', 560, 92, -0.2, 1]
  };
  Object.keys(FINDS).forEach(function (k) { FINDS[k][0] = BASE + 'img/ground/' + FINDS[k][0] + '.webp'; });
  var PURU = /*<PURU>*/[[0,0,95,77],[95,0,100,72],[195,0,110,77],[305,0,113,78],[418,0,112,93],[530,0,87,64],[617,0,75,51],[692,0,72,59],[764,0,114,95],[878,0,88,73],[966,0,78,70],[1044,0,73,78],[1117,0,61,80],[1178,0,167,145]]/*</PURU>*/;
  // droonide atlas: ristkülikud kirjutab art/drone/cut.py
  var LOGO = /*<LOGO>*/{"aw":1100,"ah":1584,"w":1139,"h":1004,"p":{"t":[0,0,273,393,432,229],"d":[161,1035,181,238,478,9],"wa":[0,399,577,312,0,469],"wb":[0,717,577,312,562,469],"l":[279,0,256,315,6,242],"r":[541,0,255,313,879,242],"a0":[211,1284,163,213,224,341],"a1":[851,1284,150,199,367,348],"a2":[696,1284,149,203,504,343],"a3":[380,1284,140,206,644,344],"a4":[526,1284,164,204,757,345],"k0":[797,717,183,247,12,538],"k1":[456,1035,167,228,172,539],"k2":[805,1035,136,221,321,536],"k3":[0,1284,205,217,445,536],"k4":[947,1035,127,218,639,536],"k5":[348,1035,102,235,739,522],"k6":[629,1035,170,227,822,540],"k7":[0,1035,155,243,972,538],"b0":[0,1507,103,77,383,888],"b1":[109,1507,85,70,669,893],"b2":[263,1507,38,25,337,950],"b3":[200,1507,57,39,764,941],"two":[583,717,208,278,465,724]}}/*</LOGO>*/;   // avakuva logo tükid, kirjutab art/logo/cut.py
  var DROON = /*<DROON>*/{"kahur":[0,0,280,228],"vrakk":[284,0,345,195],"vineer":[0,232,345,192],"masin":[349,232,155,189],"pott":[508,232,150,185],"purk":[662,232,115,173],"droon":[0,428,280,159],"arbuus":[284,428,155,131],"tiivik":[443,428,115,13]}/*</DROON>*/;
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
      // vastased (img/foe-1..6.webp, autori karikatuurid): ootel, hirmul, pekstud, KO
      'target:foe-1': f(1),
      'target:foe-2': f(2), 'target:foe-3': f(3), 'target:foe-4': f(4), 'target:foe-5': f(5), 'target:foe-6': f(6),
      'target:foe-7': f(7), 'target:foe-8': f(8),   // konsultant, märulistaar
      'target:foe-10': f(10),   // unustatud kosmonaut
      'target:foe-9': f(9)   // sõdur (peakate vahetub riggis)
    };
  }
  // Potjomkini papp: silt ja maalitud müür, kolm olekut (terve, mõranenud, pikali)
  function propsArt(o) {
    if (o.stone) { o.concrete = { atlas: o.stone.atlas }; o.brick = { atlas: BASE + 'img/block-brick.webp' }; }
    o.facade = { states: [BASE + 'img/facade-0.webp', BASE + 'img/facade-1.webp'], fallen: BASE + 'img/facade-fallen.webp' };
    o.sign = { states: [0, 1, 2].map(function (i) { return BASE + 'img/sign-' + i + '.webp'; }), fallen: BASE + 'img/sign-fallen.webp' };   // terve, pragunenud, pooleks; pikali
    ['tv', 'crate', 'cage'].forEach(function (m) { o[m] = { states: [0, 1, 2, 3].map(function (i) { return BASE + 'img/' + m + '-' + i + '.webp'; }) }; });   // terve, pragunenud, katki, puru
    return o;
  }
  function artFor(mats) {
    var o = {};
    mats.forEach(function (m) { o[m] = { atlas: BASE + 'img/block-' + m + '.webp' }; });
    return o;
  }
  var SETTINGS = [
    { key: 'title', label: 'Pealkiri', type: 'text', max: 26, def: 'Angry Kremlins 2' },
    { key: 'subtitle', label: 'Avaekraani tekst', type: 'text', max: 60, def: 'Tõmba ragulka pingule, lase lahti ja lõhu kindlus.' },
    { key: 'winText', label: 'Võidu tekst', type: 'text', max: 30, def: 'Tase läbitud' },
    { key: 'gravity', label: 'Gravitatsioon', type: 'range', min: 0.4, max: 1.2, step: 0.1, def: 0.7 },
    { key: 'damage', label: 'Purunemise tugevus', type: 'range', min: 0.5, max: 2, step: 0.1, def: 1 },
    { key: 'extraShots', label: 'Lisakuule igal tasemel', type: 'range', min: 0, max: 3, step: 1, def: 0 },
    { key: 'aim', label: 'Sihtimisjoon', type: 'select', options: [['pikk', 'Pikk'], ['luhike', 'Lühike'], ['puudub', 'Puudub']], def: 'pikk' },
    { key: 'allLevels', label: 'Kõik tasemed avatud', type: 'select', options: [['ei', 'Ei'], ['jah', 'Jah']], def: 'ei' },
    { key: 'music', label: 'Taustamuusika', type: 'select', options: [['jah', 'Jah'], ['ei', 'Ei']], def: 'jah' },
    { key: 'voices', label: 'Vastaste jutt', type: 'select', options: [['jah', 'Jah'], ['ei', 'Ei']], def: 'jah' },
    { key: 'quips', label: 'Jutumullid ja uudised', type: 'select', options: [['jah', 'Jah'], ['ei', 'Ei']], def: 'jah' },
    { key: 'tips', label: 'Uute asjade tutvustus', type: 'select', options: [['jah', 'Jah'], ['ei', 'Ei']], def: 'jah' }
  ];
  window.SLING_SETTINGS = SETTINGS;

  // Satiirikiht: vaenlaste vabandused, telerite pealkirjad, valjuhääldi hüüded, riigitelevisiooni pealkiri lõpus
  var QUIPS = {
    target: ['See oli provokatsioon!', 'Hea tahte žest!', 'Kõik on plaanipärane!', 'Meid pole siin!', 'Lääs on süüdi!', 'See on lavastus!', 'Strateegiline taandumine!', 'Me ei alustanud!', 'Puhas juhus!', 'Seda polnud ette nähtud!', 'Meil on ka teine kindlus!', 'Sanktsioonid on meile kasulikud!', 'Rünnak oli kaitse!'],
    tv: ['sild on täiesti terve', 'kõik on plaanipärane', 'vastane põgeneb', 'kahjusid pole', 'rubla on tugevam kui kunagi varem', 'lääs on lagunemas', 'rahvas toetab üksmeelselt', 'operatsioon kulgeb graafiku järgi', 'tankid on teel, ametlikult', 'inflatsioon on tegelikult deflatsioon', 'korruptsioon on kadunud, küsijad ka', 'valimistulemused on juba valmis', 'jahid kuuluvad vanaemale', 'uus sild avati, silda pole veel', 'tõde ilmub homme, kärbituna'],
    cash: ['See oli remondiraha!', 'Seda raha te ei näinud!', 'Betoon? Eelarves oli küll.', 'Kes selle siia müüris?', 'Vennapoja firma ehitas.', 'Ausalt teenitud, õhtuti!', 'Pool läks kooskõlastamisele.'],
    medal: ['Veel üks medal mulle!', 'Kaotus? Medal!', 'Selle panen rinda.', 'Rohkem ei mahu. Või mahub?', 'Autasu julge taandumise eest!', 'Sõdur läks, medal jäi.'],
    downed: ['Kes selle alla lasi?', 'Omade pihta! Jälle.', 'Õhutõrje magas.'],
    crash: ['See oli meie parim droon.', 'Vineer oli niiske.', 'Pudel oli tühi, kütus müüdi maha.', 'Maandus täpselt sinna, kuhu kukkus.'],
    'cargo:arbuus': ['Hersoni arbuus! Ma tean seda maitset.', 'Vitamiinirünnak!'], 'cargo:purk': ['Jälle need tomatid!', 'Vanaema tegi seda!'],
    'cargo:masin': ['Mu pesumasin tuli tagasi!', 'Kas garantii kehtib?'], 'cargo:pott': ['See on palee oma!', 'Pange see tagasi, see on kuld!'],
    speaker: ['PLAANIPÄRANE!', 'ÄRGE USKUGE OMA SILMI!', 'KÕIK ON KORRAS!', 'VAENLANE ON IGAL POOL!', 'MEIL ON ÕIGUS!', 'UUDISED ON ALATI TÕESED!', 'RAHA TULEB HOMME, NAGU IKKA!', 'KÜSIMUSED ON KEELATUD!', 'PALEE EI OLE KELLEGI OMA!']
  };
  // tegelaste fraasid olukorra järgi (satiir propagandaklišeedest, mitte päris tsitaadid):
  // start = taseme algus, near = kuul lendab lähedalt mööda, hit = tabamus, fall = all olev ehitis kukub, last = jäi viimasena
  // idle = ootamise ajal lobiseb, aim = kumm on pingul, down = naaber kukkus, miss = kuul läks mööda, hurt = haavatult, gloat = mängija kaotas
  var LINES = {
    'foe-1': { start: ['Kommentaare ei ole.'], near: [], hit: ['See polnud plahvatus, vaid plaanipärane tossupilv.', 'See oli heliefekt.'], fall: ['Torn kukkus elegantselt, oligi liiga kõrge!'], last: ['Olukord on täielikult kontrolli all.'], idle: [], aim: ['Ärge sihtige pressiesindajat!'], down: ['Ta läks lihtsalt puhkusele.', 'Ta lahkus omal soovil.'], miss: [], hurt: ['Mul on kõik hästi. Ametlikult.'], gloat: []},
    'foe-2': { start: ['Varud on laos. Paberil.'], near: [], hit: ['Eile olid kastid täis. Küllap läksid puhkusele.'], fall: [], last: ['Ma olen puhkusel. Alates eilsest.'], idle: ['Aruande järgi me võidame.'], aim: [], down: ['Ta kaevas liiga sügavale.', 'Üks kaevaja vähem.'], miss: [], hurt: [], gloat: []},
    'foe-3': { start: ['Kolme päevaga oleme kohal.'], near: [], hit: ['Medalid kaitsevad!'], fall: [], last: ['Saatke reserv! Kuidas, mina olengi?'], idle: ['Kaardil on meil ülekaal, lihtsalt päriselu ei vasta tabelile.'], aim: ['Õhutõrje, ärgake!'], down: [], miss: [], hurt: ['Medalid ei aidanud.'], gloat: []},
    'foe-4': { start: ['Meie pole kunagi kedagi rünnanud.'], near: ['Need lendavad asjad on ajalooline arusaamatus.'], hit: ['See on lääne provokatsioon!'], fall: [], last: [], idle: [], aim: [], down: [], miss: [], hurt: ['Nõuan erakorralist koosolekut!'], gloat: []},
    'foe-5': { start: ['Püsime graafikus, lihtsalt joonistame seda kogu aeg ümber.'], near: ['Mööda! Nagu alati.'], hit: ['Me tõuseme põlvilt!'], fall: [], last: ['Kus mu pressisekretär on?'], phase1: ['Ma olen täiesti terve!', 'Ehitage uus teler!'], phase2: ['Betooni! Rohkem betooni!'], phase3: ['Raha sai otsa. Tooge pappi!', 'Papist müür on ka müür!'], idle: ['Kõik on minu kontrolli all.', 'Pikk laud on turvaline.', 'Järgmised valimised võitsin eile.'], aim: ['Ihukaitse, kus te olete?'], down: [], miss: ['Isegi kuulid kardavad mind.'], hurt: ['Kus mu teisik on?'], gloat: ['Võidust kirjutati juba eilses lehes.']},
    'foe-6': { start: ['Õnnistan tanke!'], near: [], hit: ['See tuleb sul pihil üles!'], fall: [], last: [], idle: ['Kell on kallis, aga õnnistatud.'], aim: ['Müür on õnnistatud, aga ma seisan igaks juhuks tagapool.'], down: [], miss: ['Ime! Puhas ime!'], hurt: ['Mu kallis kell!'], gloat: []},
    'foe-7': { start: ['Gaas on sõpruse kütus.'], near: [], hit: ['Minu nõukogutasu!'], fall: ['Katus läigib, vundamendiga tegeleb järgmine vahetus.'], last: [], idle: ['Mu palk tuleb gaasis.'], aim: ['Ma olen ju sõber!', 'Ärge lööge konsultanti!'], down: ['Rohkem tasu mulle.', 'Ma ei tundnud teda.'], miss: [], hurt: ['Ettevaatust, siin on mu pension!'], gloat: ['Arve tuleb posti teel.']},
    'foe-8': { start: ['Ma oskan aikidot.'], hit: ['Kaskadöör, kus sa oled?'], fall: ['Duubel kaks!'], last: ['Tahan tagasi Hollywoodi.'], idle: ['Filmige eemalt, siis olen kiirem.', 'Minu relv on rahu.'], aim: [], down: ['See oli tema dublant.'], miss: ['Põikasin! Nägid?'], hurt: ['See oli kaskadööri töö!'], gloat: ['Järgmine film on minust.']},
    'foe-10': {},   // kosmonaudi laused on kõik failis sling-jutt.js
    'foe-9': { start: ['Kus mu pesumasin on?', 'Meile öeldi, et see on õppus!'], near: ['Mamma!'], hit: ['Viska veel üks kivi ja ma kirjutan kurja postituse!', 'Ma tulin ainult pesumasina järele!'], fall: ['Sein kadus? Nüüd on avatud planeering.'], last: ['Kas ma olen nüüd kindral?'], idle: ['Supp tuli. Lusikas tuleb järgmise rongiga.'], aim: ['Mamma, aita!'], down: ['Ta oli mulle raha võlgu!', 'Kas mina olen järgmine?'], miss: ['Mööda! Kirjutan emale.'], hurt: ['Pilet koju, palun!'], gloat: ['Me võitsime? Tõesti?']}
  };
  // kahekõned: [kes ütleb, kes vastab, lause, vastus]; valitakse need, kelle mõlemad pooled on tasemel elus ja pildis
  var DUOS = [
    ['foe-9', 'foe-9', 'Kaua see õppus kestab?', 'Kolm päeva. Juba mitmendat aastat.'],
    ['foe-9', 'foe-9', 'Mida me siin valvame?', 'Müüri. Eelmine varastati ära.'],
    ['foe-9', 'foe-9', 'Kas sulle kiiver anti?', 'Anti. Supp oli veel sees.'],
    ['foe-9', 'foe-9', 'Kes meie ülem on?', 'See on saladus. Tema eest ka.'],
    ['foe-9', 'foe-9', 'Kas me võidame?', 'Telekas küll.'],
    ['foe-9', 'foe-9', 'Miks meie tank roostes on?', 'See on maskeering.'],
    ['foe-9', 'foe-9', 'Ema küsis, kus ma olen.', 'Ütle, et puhkusel.'],
    ['foe-9', 'foe-9', 'Kas palk tuli?', 'Tuli. Sibulates.'],
    ['foe-9', 'foe-9', 'Kas see sein peab vastu?', 'Ära sellele nõjatu.'],
    ['foe-9', 'foe-9', 'Kas see oli flamingo?', 'Ära küsi. Kirjuta: rakett.'],
    ['foe-9', 'foe-1', 'Mida ma ajakirjanikele ütlen?', 'Et sind siin ei ole.'],
    ['foe-9', 'foe-1', 'Kas see on sõda?', 'Ei. Aga me võidame selle.'],
    ['foe-1', 'foe-9', 'Kaotusi ei ole.', 'Kus siis kõik on?'],
    ['foe-6', 'foe-9', 'Müür on õnnistatud.', 'Aga mört jäi panemata.'],
    ['foe-9', 'foe-6', 'Kui palju õnnistus maksab?', 'Soomusega või ilma?'],
    ['foe-6', 'foe-9', 'Palveta, mu poeg.', 'Kas kiivrit ei saaks?'],
    ['foe-9', 'foe-3', 'Kindral, nad sihivad meid!', 'Väga hea. Siis mitte mind.'],
    ['foe-3', 'foe-9', 'Edasi!', 'Kummal pool see on?'],
    ['foe-9', 'foe-3', 'Kindral, moon on otsas!', 'Karju valjemini, see hirmutab.'],
    ['foe-2', 'foe-9', 'Siin on kolmekordne betoon.', 'Miks see siis krõbiseb?'],
    ['foe-9', 'foe-2', 'Kus labidad on, härra?', 'Aruandes.'],
    ['foe-2', 'foe-9', 'Varusid jätkub terveks aastaks.', 'Mis aasta omad need on?'],
    ['foe-4', 'foe-9', 'Meid austab kogu maailm.', 'Kas nad sellepärast loobivadki?'],
    ['foe-9', 'foe-4', 'Paluge vaherahu!', 'Kõigepealt lõuna.'],
    ['foe-5', 'foe-9', 'Ma seisan teie ees!', 'Miks te siis minu taga olete?'],
    ['foe-5', 'foe-9', 'Kui suur on mu toetus?', '146 protsenti. Üks oli haige.'],
    ['foe-7', 'foe-9', 'Olen siin puhtast sõprusest.', 'Teil kukkus arve maha.'],
    ['foe-9', 'foe-7', 'Siin on gaasi lõhn.', 'See on raha lõhn.'],
    ['foe-8', 'foe-9', 'Ma püüan kuuli hammastega.', 'Kas proteesid on kaasas?'],
    ['foe-8', 'foe-9', 'Ma muutun nähtamatuks.', 'Kõht jäi näha.'],
    ['foe-3', 'foe-5', 'Kõik läheb plaani järgi.', 'Kelle plaani?'],
    ['foe-5', 'foe-3', 'Kus mu armee on?', 'Paraadil ja paberil.'],
    ['foe-3', 'foe-6', 'Õnnista mu tanki!', 'Eelmine oli ka õnnistatud. Plahvatas.'],
    ['foe-2', 'foe-6', 'Ilus kell teil.', 'Ilus müür teil. Vaikime mõlemast.'],
    ['foe-1', 'foe-4', 'Kas me taandume?', 'Ei, ründame teises suunas.'],
    ['foe-7', 'foe-4', 'Meie sõprus on igavene.', 'Leping lõpeb reedel.'],
    ['foe-1', 'foe-6', 'Imesid ei ole olemas.', 'Vaata eelarvet.'],
    ['foe-2', 'foe-5', 'Eelarve on otsas.', 'Kuulutage ülejääk välja.'],
    ['foe-4', 'foe-3', 'Nad tahavad rääkida.', 'Öelge, et meid pole kodus.']
  ];
  var TV_DOWN = ['Signaal katkes plaanipäraselt.', 'Ekraan oli niigi vana.', 'Uudised said otsa.', 'Selle pildi tegi tehisintellekt.'];
  var BOOM = ['Tünn oli ainult dekoratsioon!', 'See oli plaaniline soojendus!', 'Kütusevarud on riigisaladus!', 'Suitsetamine on siin keelatud!'];
  var LAUNCH = { basic: ['Bonk!', 'Lähen!', 'Kus siin pidur on?', 'Vau. Väga lennata.'], heavy: ['Hoidke mütsist kinni!', 'Tulin tanki järele!', 'Kell kuus on lüps!'], split: ['Seemned teele!', 'Pange mind taskusse!'], boost: ['Lendan!', 'Kas siin on spaa?'], bomb: ['Pauk tuleb!', 'Mul on lühike süütenöör!', 'Keegi suitsetas jälle!'] };   // meie kuulid lendu minnes (iga teine lask)
  var OURS = { split: 'Slava Ukraini!', heavy: 'Traktor tuleb!', bomb: 'Bavovna!' };
  // uue aasta aeg: 26. detsember kuni 14. jaanuar (vana uusaasta), ?pidu=1 või 0 sunnib
  var FEST = (function () { var m = /[?&]pidu=([01])/.exec(location.search), d = new Date(), k = (d.getMonth() + 1) * 100 + d.getDate(); return m ? m[1] === '1' : k >= 1226 || k <= 114; })();
  function quipsT() {
    var tr = function (l) { return l.map(function (x) { return T(x); }); }, o = { who: {}, ours: {}, launch: {} };
    Object.keys(LAUNCH).forEach(function (k) { o.launch[k] = tr(LAUNCH[k]); });
    Object.keys(QUIPS).forEach(function (k) { o[k] = tr(QUIPS[k]); });
    Object.keys(LINES).forEach(function (w) { o.who[w] = {}; Object.keys(LINES[w]).forEach(function (c) { o.who[w][c] = tr(LINES[w][c]); }); });
    o.duos = DUOS.map(function (d) { return [d[0], d[1], T(d[2]), T(d[3])]; }); o.tvdown = tr(TV_DOWN); o.boom = tr(BOOM);
    Object.keys(OURS).forEach(function (k) { o.ours[k] = T(OURS[k]); });
    var J = window.SlingJutt; if (!J) return o;
    Object.keys(J.oma).forEach(function (w) { Object.keys(J.oma[w]).forEach(function (c) { o.who[w][c] = (o.who[w][c] || []).concat(tr(J.oma[w][c])); }); });
    J.koos.forEach(function (p) { o.duos.push([p[0], p[1], T(p[2]), T(p[3])]); });
    if (FEST) J.pidu.paarid.forEach(function (p) { o.duos.push([p[0], p[1], T(p[2]), T(p[3])]); });
    J.paarid.forEach(function (p) { o.duos.push(['foe-9', 'foe-9', T(p[1]), T(p[2]), p[0]]); });
    o.reakt = {}; Object.keys(J.reakt).forEach(function (k) { o.reakt[k] = J.reakt[k].map(tr); });
    Object.keys(J.markus).forEach(function (k) { o[k] = (o[k] || []).concat(tr(J.markus[k])); }); Object.keys(J.etapid).forEach(function (k) { o.who['foe-5'][k] = o.who['foe-5'][k].concat(tr(J.etapid[k])); });
    ['tv', 'speaker', 'boom'].forEach(function (k) { o[k] = o[k].concat(tr(J.lisa[k])); }); Object.keys(J.lisa.launch).forEach(function (k) { o.launch[k] = o.launch[k].concat(tr(J.lisa.launch[k])); });
    return o;
  }
  /* Võidu järel vahelduvad uudisereal kolm nalja: aruanne (sama kaotus käib neljast ametnikust läbi), tsenseeritud uudis ([[ ]] osa on musta joone all, puudutus paljastab) ja tavaline pealkiri. */
  var REPORTS = [
    ['Kõik hävis.', 'Peaaegu kõik hävis.', 'Kahjud on väikesed.', 'Suur võit!'],
    ['Müür kukkus meile pähe.', 'Müür vajus veidi.', 'Müür istub nüüd paremini.', 'Avasime uue väljaku!'],
    ['Kõik jooksid minema.', 'Osa läks minema.', 'Väed liiguvad kiiresti.', 'Uus kiirusrekord!'],
    ['Raha varastati ära.', 'Raha on teel.', 'Raha on kindlas kohas.', 'Eelarves on ülejääk!'],
    ['Moon on otsas.', 'Moona on vähe.', 'Moona on kokku hoitud.', 'Säästuplaan on ületatud!'],
    ['Meid tabas flamingo.', 'Meid tabas lind.', 'Linnud on meie poolel.', 'Loodus toetab kindlust!']
  ];
  var RANKS = ['Sõdur', 'Ülem', 'Kindral', 'Riigitelevisioon'];
  var CENSORED = [
    'Riigitelevisioon: kindlus on terve, [[ainult seinu ja katust ei ole]]',
    'Riigitelevisioon: kõik sõdurid on oma kohal, [[sest auto ei läinud käima]]',
    'Riigitelevisioon: rahvas toetab kindlust, [[rahvalt endalt jäi küsimata]]',
    'Riigitelevisioon: uus müür valmib homme, [[seda öeldi ka eelmisel aastal]]',
    'Riigitelevisioon: kindral juhib lahingut ise, [[telefoni teel ja puhkuselt]]',
    'Riigitelevisioon: müür ehitati täpselt eelarve järgi, [[seepärast ongi see papist]]',
    'Riigitelevisioon: vastane kandis suuri kaotusi, [[üks lind on kadunud]]',
    'Riigitelevisioon: ajakirjanikud võivad küsida kõike, [[vastused on juba trükitud]]',
    'Riigitelevisioon: valimised olid ausad, [[tulemus trükiti eelmisel nädalal]]',
    'Riigitelevisioon: õhutõrje tabas sihtmärki, [[see oli õhutõrje ise]]'
  ];
  var HEADLINES = {
    drone: ['Riigitelevisioon: kõik droonid tulistati alla, killud kukkusid ise katusele', 'Riigitelevisioon: taevast sadas arbuuse, ilm on heitlik', 'Riigitelevisioon: õhutõrje tabas kõike peale drooni', 'Riigitelevisioon: tomatipurk ei ole relv, aga tabas täpselt'],
    won: ['Riigitelevisioon: hea tahte žest, väed liiguvad mujale', 'Riigitelevisioon: kindlus lammutati plaanipäraselt', 'Riigitelevisioon: plahvatus oli kavandatud nagu kõik muu', 'Riigitelevisioon: strateegiline ümberpaiknemine õnnestus', 'Riigitelevisioon: kahjusid pole, hooned olid niigi vanad', 'Riigitelevisioon: müüride remondiraha leiti ministri suvilast, süüdi on tuul', 'Riigitelevisioon: betoon osutus papiks, papp osutus kalliks', 'Riigitelevisioon: hanke võitis ainus osaleja, juba kolmandat korda'],
    lost: ['Riigitelevisioon: suur võit, provokatsioon tõrjutud', 'Riigitelevisioon: vastase kuulid said otsa, nagu ennustatud', 'Riigitelevisioon: kindlus seisab, nagu alati', 'Riigitelevisioon: tünnid on terved, kõik on kontrolli all', 'Riigitelevisioon: 146% elanikest toetab kindlust', 'Riigitelevisioon: seif on tühi, sest raha on kindlas kohas']
  };
  // Uute asjade tutvustus: esimest korda tasemel ette tulles
  // meie tegelased: tutvustatakse esimesel tasemel, kus nad kuulide reas on (pilt = lehe esimene kaader)
  var CHAR_TIPS = {
    basic: ['NAFO', 'Puuduta lennu ajal, siis tekitab järgmine tabamus suure lööklaine. Ilma puudutuseta on lööklaine väike. Kivi taha see hästi ei ulatu.', 'basic'],
    split: ['Päevalilleseeme', 'Puuduta lennu ajal, siis jaguneb seeme kolmeks. Kõige tugevam klaasi vastu, okastraadist lendab läbi.', 'split'],
    boost: ['Flamingo', 'Puuduta lennu ajal, siis flamingo muneb. Muna kukub otse alla ja plahvatab, flamingo ise sööstab edasi. Tugev puidu vastu.', 'boost', 1],
    heavy: ['Traktorist', 'Raske nagu traktor, mis tanki koju vedas. Lõhub kivi, tellist ja betooni. Oskust pole vaja.', 'heavy'],
    bomb: ['Bavovna', 'Plahvatab ise hetk pärast tabamust ja lõhub kõik ümberringi. Kui lendab vastasest mööda, puuduta ekraani siis, kui pomm on tema kõrval. Kivi ja betoon kaitsevad plahvatuse eest.', 'bomb']
  };
  // lõpukaardi vihje tasemetel, kus võtmetegelane on vajalik (0-põhine indeks, robot kontrollib tools/design.mjs)
  var KEY_HINTS = {
    2: 'Päevalilleseeme jaguneb kolmeks ja lõhub klaasi kõige paremini.',
    3: 'Flamingo muna kukub otse puitkatusele. Puuduta flamingot maja kohal.',
    4: 'Kivipunkri lõhub Traktorist. NAFO lööklaine kivi taha ei ulatu.',
    5: 'Bavovna plahvatab augus ja tabab kivikatuse all peitujat.',
    19: 'Lase Traktorist kõigepealt kivilinnuse pihta, siis on pommil vaba tee.',
    21: 'Puurid ja kivi lõhub Traktorist. Hoia ta kõige tugevama koha jaoks.',
    23: 'Punkri betooni lõhub ainult Traktorist. Teised tegelased puhastavad ümbruse.'
  };
  // peatükid: algus (0-põhine), nimi ja avakaardi tekst (riigiuudiste toonis satiir)
  var CHAPTERS = [
    { at: 0, name: 'Kremli müür', text: 'Pressisekretär teatab: müür on terve, kõik on kontrolli all. Meie tegelased on teist arvamust.' },
    { at: 7, name: 'Punane väljak', text: 'Kivilinnused, lõhkekastid ja suur kindlus. Väljakul ootab keegi, kes ei kavatse kunagi lahkuda.' },
    { at: 13, name: 'Kuplite linn', text: 'Katused, kuplid ja hõljuvad saared. Siin elavad sõbrad välismaalt.' },
    { at: 20, name: 'Propagandamasin', text: 'Telerid, valjuhääldid ja punker. Iga uudis on hea uudis, kuni ekraan puruneb.' }
  ];
  function chapterOf(i) { var c = 0; CHAPTERS.forEach(function (ch, k) { if (i >= ch.at) c = k; }); return c; }
  var TIPS = {
    terrain: ['Maastik', 'Künkad ja saared ei liigu. Sihi üle nende või kasuta nõlva.'],
    circle: ['Rahn', 'Lükka see veerema ja see teeb töö sinu eest.'],
    barrel: ['Tünn', 'Plahvatab purunedes, aga nõrgemalt kui lõhkekast. Veereb ja lükkab teised asjad liikuma.'],
    fuel: ['Gaasiballoon', 'Üks tabamus ja terve ehitis lendab õhku.'],
    fence: ['Elektriaed', 'Kuul kaotab siin peaaegu kogu kiiruse. Traktorist ja Bavovna lähevad läbi.'],
    hang: ['Rippuv kivi', 'Kivi ripub köie otsas. Löö see kiikuma ja see purustab kõik, mis ette jääb.'],
    tnt: ['Lõhkekast', 'Plahvatab purunedes ja paneb ka lähedal olevad kastid plahvatama.'],
    tv: ['Teler', 'Annab lähedal olevatele vastastele kilbi ja lükkab kuuli kõrvale. Lõhu ekraan, siis kilp kaob.'],
    cage: ['Puur', 'Kuul lendab läbi, aga kaotab poole kiirusest. Traktorist kaotab vähem.'],
    sign: ['Papist silt', 'Ainult papp. Kuul lendab läbi, punkte annab vähe.'],
    facade: ['Maalitud müür', 'Näeb välja nagu tellis, aga on vineer. Kaks tabamust ja pikali.'],
    concrete: ['Punker', 'Betoon. Sellele saavad midagi teha ainult Traktorist ja Bavovna.'],
    brick: ['Tellis', 'Tugevam kui puit, nõrgem kui kivi. Traktorist lõhub selle kõige paremini.'],
    wire: ['Okastraat', 'Pidurdab kuuli ja kallutab selle alla. Päevalilleseeme ja Bavovna lendavad takistuseta läbi.'],
    speaker: ['Valjuhääldi', 'Propagandalaine lükkab kuuli eemale. Võta see esimesena maha.'],
    tough: ['Kindral', 'Medalid kaitsevad teda. Vaja on mitut tabamust.'],
    soldier: ['Sõdur', 'Väike ja nõrk, kukub ühest tabamusest. Ülemused peidavad end tema taha.'],
    boss: ['Boss', 'Tal on neli elu. Iga kaotatud elu järel ehitab propaganda tema ümber midagi juurde, aga sina saad ühe kuuli lisaks.']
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

  // tõlked (js/sling-i18n.js) laaditakse siit, et ka ehitatud lehel poleks eraldi skriptisilti vaja
  if (!window.SlingI18n) { var i18nJs = document.createElement('script'); i18nJs.src = BASE + 'js/sling-i18n.js'; document.head.appendChild(i18nJs); }
  // Annetus läheb otse fondile, mäng raha ei puuduta. Fondi aadress jääb nähtavale, sest sellest lehest on tehtud võltsinguid. Logo ega sõna „partner“ ei kasuta ilma fondi loata.
  var GIVE = 'https://savelife.in.ua/en/donate-en/';
  function give(id) { return '<a class="give"' + (id ? ' id="' + id + '"' : '') + ' href="' + GIVE + '" target="_blank" rel="noopener"><i class="dr" aria-hidden="true"><s></s><s></s></i><span class="pakk"><b>' + T('Toeta Ukraina armeed') + '</b><small>Come Back Alive, savelife.in.ua</small></span></a>'; }
  var POST = (window.SLING_SHELL || {}).contact || '';   // mängu avalik kontakt; tühjana kontakti ei näidata
  function T(s, v) { return window.SlingI18n ? window.SlingI18n.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, function (m, k) { return v[k]; }) : s); }
  var domReady = false, i18nReady = !!window.SlingI18n;
  // jutt (js/sling-jutt.js: punkri telefon, reaktsioonid, vastaste oma naljad) lisab tõlked sõnastikku, seega laaditakse pärast seda
  function juttJs() { var j = document.createElement('script'); j.src = BASE + 'js/sling-jutt.js'; j.onload = j.onerror = function () { juttReady = i18nReady = true; if (domReady) boot(); }; document.head.appendChild(j); }
  var juttReady = false; i18nReady = false; if (window.SlingI18n) juttJs(); else i18nJs.onload = i18nJs.onerror = juttJs;
  document.addEventListener('DOMContentLoaded', function () { domReady = true; if (i18nReady) boot(); });
  function boot() {
    // CVI kirjad (fonts/): laaditakse kohe, sest lõuend kasutab neid enne, kui DOM neid küsiks
    if (!document.querySelector('link[rel="icon"]')) { var ic = document.createElement('link'); ic.rel = 'icon'; ic.type = 'image/png'; ic.href = BASE + 'img/icon.png'; document.head.appendChild(ic); }
    try { if (document.fonts) ['400 16px "AK Display"', '500 16px Rubik', '700 16px Rubik', '900 16px Rubik'].forEach(function (f) { document.fonts.load(f, 'AaÕõЖжЇї'); }); } catch (e) {}
    document.body.insertAdjacentHTML('afterbegin',
      '<div id="game"></div>' +
      '<div id="hud"><button id="pauseB" aria-label="' + T('Paus') + '">❚❚</button><div class="box"><span id="lvlName"></span><span id="shots"></span></div><span class="sp"></span><button id="droneH" class="watchB droneB" aria-label="' + T('Kutsu droon') + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 5h7M15 5h7M5.5 5v3l3.5 2M18.5 5v3L15 10"/><rect x="8.5" y="8" width="7" height="6" rx="1.5"/><path d="M12 14v2.5"/><circle cx="12" cy="19" r="2.5"/></svg></button><button id="watchH" class="watchB" aria-label="' + T('Vaata kindlust') + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 16.5 6 6.5a2 2 0 0 1 4 0V16M21 16.5 18 6.500a2 2 0 0 0-4 0V16M10 9h4"/><circle cx="6.500" cy="16.500" r="3.500"/><circle cx="17.500" cy="16.500" r="3.500"/></svg><b class="left"></b></button><div class="box" id="score"><b id="scoreN">0</b><s id="sbar"><u></u><em></em></s></div></div>' +
      '<div id="hint"></div>' +
      '<div id="call" role="status"><canvas id="callP"></canvas><div><b id="callN"></b><p><em id="callX"><span></span><span></span></em></p></div><canvas id="callK"></canvas></div>' +
      '<button id="photo" aria-label="' + T('Vaata kindlust') + '"><canvas id="photoC"></canvas></button>' +
      '<div id="turn"><svg viewBox="0 0 32 32" aria-hidden="true"><rect x="10" y="4" width="12" height="24" rx="3"/><path d="M15 24h2"/></svg><span>' + T('Keera telefon külili, siis on lihtsam sihtida.') + '</span></div>' +
      '<div id="deck"><div class="dRow"><i id="dNow"></i><b id="dName"></b><span id="dNext"></span><button id="droneD" class="watchB droneB" aria-label="' + T('Kutsu droon') + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 5h7M15 5h7M5.5 5v3l3.5 2M18.5 5v3L15 10"/><rect x="8.5" y="8" width="7" height="6" rx="1.5"/><path d="M12 14v2.5"/><circle cx="12" cy="19" r="2.5"/></svg></button><button id="watchD" class="watchB" aria-label="' + T('Vaata kindlust') + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 16.5 6 6.5a2 2 0 0 1 4 0V16M21 16.5 18 6.500a2 2 0 0 0-4 0V16M10 9h4"/><circle cx="6.500" cy="16.500" r="3.500"/><circle cx="17.500" cy="16.500" r="3.500"/></svg><b class="left"></b></button></div><p id="dTip"></p></div>' +
      '<div class="screen on" id="title"><div class="info">' + give() + '<p>' + T('Heategevuslik projekt Ukraina armee toetuseks. See on mängu Angry Birds paroodia ega ole selle tegijatega seotud.') + '</p>' + (POST ? '<button id="aboutB">' + T('Kontakt') + '</button>' : '') + '</div><div class="card"><h1 id="ttl"></h1><p id="sub"></p><p class="rot">' + T('Külili on parem: pööra telefon.') + '</p>' +
        '<div class="acts"><button class="main" id="startB">' + T('Mängima') + '</button></div>' +
        '<div class="acts"><button id="setB">' + T('Seaded') + '</button><button id="statB">' + T('Statistika') + '</button><button id="muteB" aria-label="' + T('Heli') + '">🔊</button></div><div class="acts langs" id="langs"></div></div></div>' +
      '<div class="screen" id="select"><div class="card"><h2>' + T('Vali tase') + '</h2><p id="totalStars"></p><div id="levels"></div><div class="acts"><button id="backTitle">' + T('Tagasi') + '</button>' + '</div></div></div>' +
      '<div class="screen" id="pause"><div class="card"><h2>' + T('Paus') + '</h2><div class="acts" style="flex-direction:column">' +
        '<button class="main" id="resumeB">' + T('Jätka') + '</button><button id="restartB">' + T('Alusta tase uuesti') + '</button><button id="tutB">' + T('Näita õpetust') + '</button><button id="toSelect1">' + T('Tasemed') + '</button><button id="muteB2">Heli</button></div></div></div>' +
      '<div id="tip" role="dialog" aria-live="polite"><canvas id="tipC"></canvas><b id="tipT"></b><p id="tipX"></p><button class="main" id="tipB">' + T('Selge') + '</button></div>' +
      '<div class="screen" id="end"><div class="card"><p class="news" id="endN" data-pre="' + T('UUDISED') + '"></p><h2 id="endT"></h2><div class="stars" id="endStars"><span>★</span><span>★</span><span>★</span></div><p id="endS"></p><p class="endH" id="endH"></p><dl class="tally" id="tally"></dl>' +
        '<div class="acts"><button id="toSelect2">' + T('Tasemed') + '</button><button id="againB">' + T('Uuesti') + '</button><button class="main" id="nextB">' + T('Järgmine') + '</button>' + give('giveE') + '</div></div></div>' +
      '<div class="screen" id="finale"><canvas id="finC"></canvas><div class="card" id="finEnd"><h2 class="sr">' + T('Lõpp') + '</h2><p id="finX"></p><dl class="tally" id="finT"></dl>' + give() + '<div class="acts"><button id="finAgain">' + T('Vaata uuesti') + '</button><button class="main" id="finOk">' + T('Tasemed') + '</button></div></div></div>' +
      '<div class="screen" id="settings"><div class="card"><h2>' + T('Seaded') + '</h2><p class="note">' + T('Muuda mängu oma maitse järgi. Seaded salvestuvad linki, nii et saad sama mängu sõbrale saata.') + '</p>' +
        '<div id="setFields"></div><p class="note" id="setMsg" role="status"></p>' +
        '<div class="acts"><button id="setTut">' + T('Õpetus uuesti') + '</button><button id="setReset">' + T('Taasta algne') + '</button><button id="setCopy">' + T('Kopeeri link') + '</button><button class="main" id="setDone">' + T('Valmis') + '</button></div></div></div>' +
      '<div class="screen" id="about"><div class="card"><h2>' + T('Kontakt') + '</h2><p>' + T('Ootame küsimusi, veateateid ja ettepanekuid.') + '</p><p><a class="post" href="mailto:' + POST + '?subject=Angry%20Kremlins%202">' + POST + '</a></p>' +
        '<p class="note">' + T('Annetus läheb otse fondile Come Back Alive. Mäng raha ei kogu ega ole fondi ametlik partner.') + '</p><p class="note" id="aboutMsg" role="status"></p>' +
        '<div class="acts"><button id="postCopy">' + T('Kopeeri aadress') + '</button><button class="main" id="aboutDone">' + T('Tagasi') + '</button></div></div></div>' +
      '<div class="screen" id="stats"><div class="card"><h2>' + T('Statistika') + '</h2><p class="note">' + T('Andmed on ainult selles brauseris, neid ei saadeta kuhugi.') + '</p>' +
        '<dl class="tally" id="statSum"></dl><table class="lvtab" id="statLv"></table>' +
        '<p class="note" id="statMsg"></p><div class="acts"><button id="statReset">' + T('Nulli') + '</button><button class="main" id="statDone">' + T('Tagasi') + '</button></div></div></div>');

    var CFG = window.SLING_SHELL || {};
    // nahk: praegu talv; ?skin=summer või SLING_SHELL.skin = 'summer' lülitab suvise avaekraani (maailm on veel talvine)
    var SKIN = new URLSearchParams(location.search).get('skin') || CFG.skin || 'winter';
    document.body.classList.add('skin-' + SKIN);
    var $ = function (id) { return document.getElementById(id); };
    // lumehang iga kaardi ees: mõõdud kaardi järgi, ka siis, kui sisu või ekraan muutub
    function capFit(s) { var c = s.querySelector('.card'); if (c.offsetWidth) { s.style.setProperty('--cw', c.offsetWidth + 'px'); s.style.setProperty('--ch', c.offsetHeight + 'px'); } }
    [].forEach.call(document.querySelectorAll('.screen:not(#title)'), function (s) { var c = s.querySelector('.card'), i = document.createElement('i'); i.className = 'cap'; s.insertBefore(i, c); if (window.ResizeObserver) new ResizeObserver(function () { capFit(s); }).observe(c); });
    var BASE_LEVELS = window.SLING_LEVELS;
    var q = new URLSearchParams(location.search), TEST = q.get('test') === '1';   // ?test=1: kõik tasemed lahti ja nupp, mis võidab taseme
    var set = readSettings(q.get('s'));
    var direct = q.get('tase') ? Math.max(0, Math.min(BASE_LEVELS.length - 1, +q.get('tase') - 1)) : null;
    var hintShown = {}, api = null, curLevel = 0, startPending = null;
    var audio = SlingAudio.create({ sounds: CFG.sounds || {}, sprite: CFG.sprite === false ? null : (CFG.sprite || BASE + 'snd/helid.mp3'), music: CFG.music === false ? null : (CFG.music || BASE + 'snd/muusika.mp3'), musicOn: set.music !== 'ei', voicesOn: set.voices !== 'ei' });
    window.__audio = audio; window.__hint = hint; window.__T = T;

    /* ---------- statistika ---------- */
    var SKEY = 'angry-kremlins:stats', stats;
    function blankStats() { return { sc: 2, starts: 0, wins: 0, losses: 0, shots: 0, abilities: 0, timeMs: 0, lv: {} }; }
    // rikutud või vana kujuga salvestus ei tohi mängu peatada: iga väli kontrollitakse eraldi, muidu tühi vaikeväärtus
    function obj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
    function cleanStats(v) {
      var o = blankStats(); if (!obj(v)) return o;
      ['starts', 'wins', 'losses', 'shots', 'abilities', 'timeMs'].forEach(function (k) { if (isFinite(v[k]) && v[k] !== null) o[k] = +v[k]; });
      if (obj(v.lv)) Object.keys(v.lv).forEach(function (i) { var l = v.lv[i]; if (obj(l)) o.lv[i] = { starts: +l.starts || 0, wins: +l.wins || 0, losses: +l.losses || 0, best: v.sc === 2 ? +l.best || 0 : 0 }; });   // sc: punktisüsteemi versioon, vana süsteemi rekord ei ole võrreldav
      return o;
    }
    try { stats = cleanStats(JSON.parse(localStorage.getItem(SKEY))); } catch (e) { stats = blankStats(); }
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
        storageKey: 'angry-kremlins:best', intro: q.get('intro') !== '0', quips: set.quips === 'ei' ? null : quipsT(), t: T,
        sprites: CFG.sprites || {}, characters: CFG.characters && Object.keys(CFG.characters).length ? CFG.characters : charsFor(), effects: CFG.effects || { blast: BASE + 'img/fx-blast.webp', split: BASE + 'img/fx-split.webp', eggboom: BASE + 'img/fx-eggboom.webp' }, potArt: BASE + 'img/pott.webp', propArt: BASE + 'img/esemed.webp', funArt: BASE + 'img/lobu.webp', airArt: { src: BASE + 'img/drone.webp', rects: DROON }, strapArt: CFG.strapArt || { strap: BASE + 'img/strap-tex.webp', pouch: BASE + 'img/pouch-tex.webp' },
        // ragulka: vallutatud tankitorn traktori haakes (art/sling/make-sling.py)
        bgArt: CFG.bgArt || { ground: BASE + 'img/ground/maa.webp', hill: BASE + 'img/ground/kyngas.webp', finds: FINDS, bits: BASE + 'img/ground/puru.webp', bitRects: PURU, sky: BASE + 'img/bg/taevas.webp', city: BASE + 'img/bg/linn.webp', clouds: [0, 1, 2].map(function (n) { return BASE + 'img/bg/pilv-' + n + '.webp'; }),
          sets: [[1, 'ohtu', 0.5, 'rgba(255,150,110,.12)', 1], [2, 'virmalised', 0.1, 'rgba(46,56,140,.2)', 1], [3, 'torm', 0.22, 'rgba(60,82,112,.2)', 9]].map(function (c) { return { at: CHAPTERS[c[0]].at, sky: BASE + 'img/bg/taevas-' + c[1] + '.webp', city: BASE + 'img/bg/linn-' + c[1] + '.webp', cloud: c[2], tint: c[3], wind: c[4] }; }) },
        slingArt: CFG.slingArt || { body: BASE + 'img/sling-body.webp', wheel: BASE + 'img/sling-wheel.webp', wheel2: BASE + 'img/sling-wheel2.webp', base: BASE + 'img/sling-base.webp', fork: BASE + 'img/sling-fork.webp', arm: BASE + 'img/sling-arm.webp' }, onEvent: onEvent,
        materialArt: CFG.materialArt === false ? {} : (CFG.materialArt || propsArt(artFor(['glass', 'wood', 'stone'])))
      });
      window.__api = api; api.tapHint(newAbilities()); api.tutor(curLevel === 0 && (!stats.shots || tutAgain));   // esimene laadimine juhtub enne, kui api olemas on
    }

    function applyTexts() {
      if (set.title === SETTINGS[0].def) { var Lg = LOGO, pc = function (v) { return (v * 100).toFixed(3) + '%'; };   // iga tükk on oma kast, taust ühest atlasest
        $('ttl').innerHTML = '<span class="lg"><img src="' + BASE + 'img/logo.webp" alt="Angry Kremlins 2" width="' + Lg.w + '" height="' + Lg.h + '">' + '<span class="lw">' + Object.keys(Lg.p).map(function (k) { var r = Lg.p[k]; return (k === 'two' ? '</span>' : '') + '<i class="lp ' + k + '" style="background-image:url(' + BASE + 'img/logo-osad.webp);left:' + pc(r[4] / Lg.w) + ';top:' + pc(r[5] / Lg.h) + ';width:' + pc(r[2] / Lg.w) + ';height:' + pc(r[3] / Lg.h) + ';background-size:' + pc(Lg.aw / r[2]) + ' ' + pc(Lg.ah / r[3]) + ';background-position:' + pc(r[0] / Math.max(1, Lg.aw - r[2])) + ' ' + pc(r[1] / Math.max(1, Lg.ah - r[3])) + '"></i>'; }).join('') + (location.protocol === 'file:' ? '' : '') + '</span>'; } else $('ttl').textContent = set.title; $('sub').textContent = set.subtitle === SETTINGS[1].def ? T(set.subtitle) : set.subtitle;
      document.title = set.title;
    }

    function show(id) {
      ['title', 'select', 'pause', 'end', 'settings', 'stats', 'about', 'finale'].forEach(function (s) { $(s).classList.toggle('on', s === id); });
      $('hud').style.display = id ? 'none' : 'flex'; document.body.classList.toggle('playing', !id);
      if (id && id !== 'title') capFit($(id)); if (api) api.pause(!!id);
      if (id && id !== 'pause') endDrop(); else if (!id && endP) endArm(700);
      if (id !== 'finale' && fin) { fin.stop(); fin = null; }
      if (id === 'title') logoIn(); else { logoT.forEach(clearTimeout); logoT = []; var lg = document.querySelector('.lg'); if (lg) logoIdle(lg); }
      audio.pauseMusic(!!id);   // menüüs ja pausil summutatud
      if (id) callEnd(); else playAt = performance.now();
      if (!id && startPending != null) setTimeout(showTips, 400);
      if (!id && startPending != null) { stats.starts++; lv(curLevel).starts++; saveStats(); report('start', { level: curLevel + 1, name: startPending }); startPending = null; }
      if (id) $('hint').style.display = 'none'; else if (hintTxt) { $('hint').style.display = 'block'; fitHint(); }   // juhis tuleb pärast menüüd ja pausi tagasi
      // paus või menüü tutvustuse ajal: pooleli kaart ja ülejäänud järjekord jäävad alles ja tulevad pärast tagasi
      if (id) { if (curTip) { tipQ.unshift(curTip); curTip = null; } $('tip').classList.remove('on'); if (api) api.highlight(null); if (id !== 'pause') tipQ = []; }
      else if (tipQ.length && startPending == null) setTimeout(function () { if (!curTip && !document.querySelector('.screen.on')) nextTip(); }, 300);
    }
    /* Avakuva: KREMLINS laotakse tähthaaval müüriks, kuppel tõuseb uhkelt selle tagant, ragulkad tulistavad sõna ANGRY kohale
     * (A ja N vasakult, Y ja R paremalt), viimane täht G lööb kupli õhku ja lõpuks lööb number 2 end keskele müüri alla: sõna hüppab, löök jookseb keskelt äärte poole ja lahti murtud tellised jäävad maha. Liikumised arvutatakse ja antakse brauserile võtmekaadritena (ainult transform). */
    var logoT = [], logoSeen = false;
    // rahulik olek: tükid jäävad alles, iga täht õõtsub ja hingab vaevu märgatavalt omas rütmis, laine jookseb vasakult paremale (algab nullist, hüpet ei ole)
    function logoIdle(L) {
      if (L.getAnimations) L.querySelectorAll('.lp').forEach(function (e) { if (e.classList.contains('gh')) e.remove(); else e.getAnimations().forEach(function (a) { if (!a.animationName) a.cancel(); }); });
      Object.keys(LOGO.p).forEach(function (k) {
        var e = L.querySelector('.lp.' + k), m = /^([ak])(\d)$/.exec(k), two = k === 'two'; if (!e || (!m && !two)) return; var n = m ? +m[2] : 0, a = m && m[1] === 'a', sg = n % 2 ? -1 : 1;
        e.style.setProperty('--ir', sg * (two ? 0.8 : a ? 1 : 0.7) + 'deg'); e.style.setProperty('--is', two ? 1.018 : a ? 1.016 : 1.012);
        e.style.setProperty('--it', (4.6 + (n * 0.618 % 1) * 1.5 + (two ? 0.6 : 0)).toFixed(2) + 's'); e.style.setProperty('--iu', (3.7 + (n * 0.382 % 1) * 1.3).toFixed(2) + 's'); e.style.setProperty('--id', (two ? 0.5 : n * (a ? 0.16 : 0.11) + (a ? 0.25 : 0)).toFixed(2) + 's');
      });
      L.className = 'lg done';
    }
    /* Logo ragulkade riideribad on päris kangas: kett punkte ripub kahe haru vahel, tuul ja hiir liigutavad seda, lask tõmbab taha ja viskab ette.
     * Riba on kahevärviline (sinine üleval, kollane all), otsad on harude mähise all peidus, tume kontuur käib katkematult ümber. Töötab ainult siis, kui avakuva on ees. Mõõdud on logo pikslites (LOGO). */
    var cloth = null;
    function kangas(L, shots) {
      if (cloth) cloth.off(); var P = LOGO.p, still = matchMedia('(prefers-reduced-motion: reduce)').matches, T = $('title'), lw = L.querySelector('.lw'), N = 18, REST = 322, G = 2100, t0 = performance.now(), dead = false, last = 0, acc = 0, ptr = null, B = 110;
      var HANG = [[0,0],[3,19],[7,37],[11,56],[17,74],[26,91],[40,104],[58,110],[76,105],[90,93],[100,76],[106,58],[110,40],[114,21],[117,2],[120,-16],[123,-35],[125,-54]];   // vaba riba kuju haru küljes rippudes (vasak, suurus 1)
      L.querySelectorAll('canvas.riie').forEach(function (c) { c.remove(); });
      var S = ['l', 'r'].map(function (k) {
        var r = P[k], e = L.querySelector('.lp.' + k + ':not(.gh)'), c = document.createElement('canvas'), x0 = r[4] - B, y0 = r[5] - 140, w = r[2] + 2 * B - 60, h = r[3] + 160; if (k === 'r') x0 += 60;
        c.className = 'riie'; c.style.cssText = 'left:' + x0 / LOGO.w * 100 + '%;top:' + y0 / LOGO.h * 100 + '%;width:' + w / LOGO.w * 100 + '%;height:' + h / LOGO.h * 100 + '%'; lw.insertBefore(c, lw.querySelector('.lp.l'));
        return { k: k, r: r, e: e, cs: getComputedStyle(e), c: c, x: c.getContext('2d'), x0: x0, y0: y0, w: w, h: h, sg: k === 'l' ? 1 : -1, p: null, ph: k === 'l' ? 0 : 2.3, tw: 0, tv: 0, en: 0 };
      });
      function mats(s) {   // ragulka enda asend praegu: pööre, suurus ja nihe
        var u = LOGO.w / L.offsetWidth, m = s.cs.transform, a = 1, b = 0, c = 0, d = 1, e = 0, f = 0, ro = (parseFloat(s.cs.rotate) || 0) * Math.PI / 180, sc = parseFloat(s.cs.scale) || 1;
        if (m && m !== 'none') { m = m.slice(m.indexOf('(') + 1).split(',').map(parseFloat); a = m[0]; b = m[1]; c = m[2]; d = m[3]; e = m[4] * u; f = m[5] * u; }
        var co = Math.cos(ro) * sc, si = Math.sin(ro) * sc, ox = s.r[4] + s.r[2] * (s.k === 'l' ? 0.82 : 0.18), oy = s.r[5] + s.r[3] * 0.96, A = co * a - si * b, Bb = si * a + co * b, C = co * c - si * d, Dd = si * c + co * d;
        return { z: Math.sqrt(Math.abs(A * Dd - Bb * C)), at: function (x, y) { x = (s.k === 'l' ? s.r[4] + x : s.r[4] + s.r[2] - x) - ox; y += s.r[5] - oy; return [ox + A * x + C * y + e, oy + Bb * x + Dd * y + f]; } };
      }
      function step(s, a, b, z, t, dt) {
        var p = s.p, i, k, q, seg = REST * z / (N - 1), d2 = dt * dt, gust = still ? 0 : (240 * Math.sin(t * 0.9 + s.ph) + 170 * Math.sin(t * 2.3 + s.ph * 2) + 80 * Math.sin(t * 5.1)) * (0.55 + 0.45 * Math.sin(t * 0.37 + 1)), pull = 0;
        (shots || []).forEach(function (h) { if (h[1] !== s.k && h[0] !== 'a2') return; var v = t - h[2]; if (v > -0.2 && v < 0) pull = Math.max(pull, Math.sin((v + 0.2) / 0.2 * Math.PI / 2)); else if (v >= 0 && v < 0.05) for (i = 5; i < N - 5; i++) { q = p[i]; q.px -= s.sg * 1500 * dt * 0.24; q.py += 2100 * dt * 0.24; } });
        for (i = 1; i < N - 1; i++) {
          q = p[i]; var u = i / (N - 1), sail = Math.sin(u * Math.PI), vx = (q.x - q.px) * 0.989, vy = (q.y - q.py) * 0.989; q.px = q.x; q.py = q.y; q.x += vx + gust * sail * (1 + 0.5 * Math.sin(u * 9 - t * 4)) * d2; q.y += vy + G * d2;
          if (ptr) { var dx = q.x - ptr.x, dy = q.y - ptr.y, l = Math.sqrt(dx * dx + dy * dy); if (l < 60) { var w = (1 - l / 60) * 0.5; q.x += ptr.vx * dt * w; q.y += ptr.vy * dt * w; } }
        }
        if (pull) { var mx = (a[0] + b[0]) / 2 - s.sg * 150 * z * pull, my = (a[1] + b[1]) / 2 + 175 * z * pull; for (i = 7; i < 11; i++) { p[i].x += (mx + (i - 8.5) * 9 - p[i].x) * 0.3; p[i].y += (my - p[i].y) * 0.3; } }
        // keerdu läinud või üle haru jäänud silmus: kui riba on kaua oma loomulikust rippest eemal, muutub see pehmeks, hoog kaob ja see vajub kohale
        var bend = 1, err = 0, nat = function (n) { var w = n / (N - 1), h = HANG[n]; return [a[0] + s.sg * h[0] * z, a[1] + h[1] * z + (b[1] - a[1] + 54 * z) * w]; }, g0; for (i = 1; i < N - 1; i++) { g0 = nat(i); err += Math.sqrt((p[i].x - g0[0]) * (p[i].x - g0[0]) + (p[i].y - g0[1]) * (p[i].y - g0[1])); } err /= (N - 2) * z; s.err = err;
        if (err > (s.free ? 12 : 26)) { s.up = (s.up || 0) + dt; if (s.up > 0.3) s.free = true; } else { s.up = 0; s.free = false; }
        if (s.free && !pull) { bend = 0; for (i = 1; i < N - 1; i++) { q = p[i]; g0 = nat(i); q.px += (q.x - q.px) * 0.07; q.py += (q.y - q.py) * 0.07; q.x += (g0[0] - q.x) * 110 * d2; q.y += (g0[1] - q.y) * 110 * d2; } }
        for (k = 0; k < 11; k++) {
          p[0].x = a[0]; p[0].y = a[1]; p[N - 1].x = b[0]; p[N - 1].y = b[1];
          for (i = 0; i < N - 1; i++) { var m = p[i], n = p[i + 1], ex = n.x - m.x, ey = n.y - m.y, len = Math.sqrt(ex * ex + ey * ey) || 1, f = (len - seg) / len * 0.5 * (pull ? 0.5 : 1); if (i) { m.x += ex * f; m.y += ey * f; } if (i < N - 2) { n.x -= ex * f; n.y -= ey * f; } }
          [[2, 1.86, 0.3], [5, 4.0, 0.2]].forEach(function (h) { for (i = 0; i < N - h[0]; i++) { var m2 = p[i], n2 = p[i + h[0]], gx = n2.x - m2.x, gy = n2.y - m2.y, g = Math.sqrt(gx * gx + gy * gy) || 1, mn = seg * h[1]; if (g < mn) { var o = (g - mn) / g * h[2] * bend; if (i) { m2.x += gx * o; m2.y += gy * o; } if (i + h[0] < N - 1) { n2.x -= gx * o; n2.y -= gy * o; } } } });   // riie ei lähe sõlme ega murdu teravaks
        }
        // kui kiiresti riba liigub, nii palju see keerleb
        var mv = (p[8].x - p[8].px) / dt; s.tv += (-s.tw * 46 - s.tv * 5 + mv * 0.05 + gust * 0.03) * dt; s.tw += s.tv * dt;
      }
      function draw(s, z, t) {
        var D = Math.min(2, devicePixelRatio || 1), cw = Math.round(s.c.offsetWidth * D), ch = Math.round(s.c.offsetHeight * D), x = s.x, p = s.p, M = 64, k = cw / s.w, i, j, e1 = [], e2 = [], md = [], sh = []; if (!cw) return; if (s.c.width !== cw) { s.c.width = cw; s.c.height = ch; }
        x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cw, ch); x.setTransform(k, 0, 0, k, -s.x0 * k, -s.y0 * k); x.lineJoin = 'round'; x.lineCap = 'round';
        for (i = 0; i <= M; i++) {
          var u = i / M, f = u * (N - 1), a = Math.min(N - 2, Math.floor(f)), v = f - a, p0 = p[Math.max(0, a - 1)], p1 = p[a], p2 = p[a + 1], p3 = p[Math.min(N - 1, a + 2)], v2 = v * v, v3 = v2 * v;
          var q = function (c) { return 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * v + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * v2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * v3); }, d = function (c) { return 0.5 * (p2[c] - p0[c] + 2 * (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * v + 3 * (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * v2); };
          var X = q('x'), Y = q('y'), tx = d('x'), ty = d('y'), l = Math.sqrt(tx * tx + ty * ty) || 1, nx = -ty / l, ny = tx / l, U = u, en = Math.min(1, Math.min(U, 1 - U) / 0.16); en = 0.62 + 0.38 * en * en * (3 - 2 * en);
          var th = Math.max(-0.95, Math.min(0.95, s.tw * Math.sin(U * Math.PI) * 0.9 + (still ? 0 : 0.42 * Math.sin(U * 7.5 - t * 1.9 + s.ph) * Math.sin(U * Math.PI)))), cs = Math.cos(th), hw = -15.5 * z * s.sg * cs * en;
          e1.push([X + nx * hw, Y + ny * hw]); e2.push([X - nx * hw, Y - ny * hw]); md.push([X, Y]); sh.push(0.5 * Math.sin(th) * (1 - Math.abs(cs)) + (nx * -0.35 + ny * -0.5) * (cs < 0 ? -1 : 1) * 0.4);
        }
        function rim() { x.strokeStyle = x.fillStyle = '#3a1210'; x.lineWidth = 8 * z; x.beginPath(); e1.forEach(function (o, n) { x[n ? 'lineTo' : 'moveTo'](o[0], o[1]); }); for (i = M; i >= 0; i--) x.lineTo(e2[i][0], e2[i][1]); x.closePath(); x.stroke(); x.fill(); }   // kinnine kontuur nagu puul
        function half(E, col, dark) {
          for (j = 0; j < M; j += 2) { var g = Math.min(M, j + 3); x.beginPath(); x.moveTo(md[j][0], md[j][1]); for (i = j; i <= g; i++) x.lineTo(E[i][0], E[i][1]); for (i = g; i >= j; i--) x.lineTo(md[i][0], md[i][1]); x.closePath(); var q = sh[j + 1], v = Math.min(0.62, Math.max(0, 0.2 - q * 0.95)), w = q > 0.12 ? Math.min(0.34, (q - 0.12) * 0.9) : 0; x.fillStyle = x.strokeStyle = 'rgb(' + col.map(function (c, n) { c += (dark[n] - c) * v; return Math.round(c + (255 - c) * w); }) + ')'; x.lineWidth = 0.9; x.fill(); x.stroke(); }
        }
        rim(); half(e1, [75, 149, 224], [31, 71, 136]); half(e2, [250, 211, 60], [185, 118, 15]); x.strokeStyle = 'rgba(92,72,28,.75)'; x.lineWidth = 1.6 * z; x.beginPath(); md.forEach(function (o, n) { x[n ? 'lineTo' : 'moveTo'](o[0], o[1]); }); x.stroke();
        // voldid: lühikesed kaldus jooned, mis liiguvad riidega kaasa
        x.strokeStyle = 'rgba(40,24,30,.34)'; x.lineWidth = 1.7 * z; x.beginPath(); [[20, 5, 0.95, 0.35], [27, 4, 0.8, 0.25], [36, -5, 0.95, 0.3], [44, -4, 0.85, 0.3]].forEach(function (o) { [e1, e2].forEach(function (E, n) { var a = o[0] + n * 3, b = a + o[1], q = function (i, w) { return [md[i][0] + (E[i][0] - md[i][0]) * w, md[i][1] + (E[i][1] - md[i][1]) * w]; }, A = q(a, o[2]), C = q((a + b) >> 1, (o[2] + o[3]) / 2 + 0.12), F = q(b, o[3]); x.moveTo(A[0], A[1]); x.quadraticCurveTo(C[0], C[1], F[0], F[1]); }); }); x.stroke();
      }
      function tick(now, force) {
        var t = (now - t0) / 1000, dt = 1 / 100, n = 0; acc = Math.min(0.1, acc + (last ? (now - last) / 1000 : dt)); last = now; if (force) acc = force * dt;
        S.forEach(function (s) { s.on = +s.cs.opacity > 0.5; s.m = mats(s); s.c.style.opacity = s.on && s.m.z > 0.06 ? 1 : 0; });
        n = Math.floor(acc / dt); acc -= n * dt;
        S.forEach(function (s) {
          if (!s.on || s.m.z <= 0.06) { s.p = null; return; } var z = Math.min(1.25, s.m.z), a = s.m.at(44, 116), b = s.m.at(168, 62), i;
          if (!s.p) { s.p = []; for (i = 0; i < N; i++) { var u = i / (N - 1), X = a[0] + (b[0] - a[0]) * u, Y = a[1] + (b[1] - a[1]) * u + 118 * z * Math.sin(u * Math.PI); s.p.push({ x: X, y: Y, px: X, py: Y }); } s.a = a; s.b = b; }
          for (i = 0; i < n; i++) { var w = (i + 1) / n; step(s, [s.a[0] + (a[0] - s.a[0]) * w, s.a[1] + (a[1] - s.a[1]) * w], [s.b[0] + (b[0] - s.b[0]) * w, s.b[1] + (b[1] - s.b[1]) * w], z, t - (n - 1 - i) * dt, dt); }
          s.a = a; s.b = b; draw(s, z, t);
        }); if (ptr) { ptr.vx *= 0.8; ptr.vy *= 0.8; }
      }
      function loop(now) { if (dead) return; if (!L.isConnected || !T.classList.contains('on')) return off(); if (!document.hidden) tick(now); requestAnimationFrame(loop); }
      function move(e) { var r = L.getBoundingClientRect(), k = LOGO.w / r.width, X = (e.clientX - r.left) * k, Y = (e.clientY - r.top) * k, n = performance.now(); if (ptr && n - ptr.t < 90) { var q = Math.max(0.004, (n - ptr.t) / 1000); ptr.vx = Math.max(-2600, Math.min(2600, (X - ptr.x) / q)); ptr.vy = Math.max(-2600, Math.min(2600, (Y - ptr.y) / q)); } else ptr = { vx: 0, vy: 0 }; ptr.x = X; ptr.y = Y; ptr.t = n; }
      function off() { dead = true; T.removeEventListener('pointermove', move); if (cloth === me) cloth = null; }
      var me = cloth = { off: off, state: function () { return S.map(function (s) { return s.p ? s.p.map(function (q) { return [q.x, q.y]; }).concat([[s.err, s.free ? 1 : 0]]) : null; }); } };
      L.riie = me.state;   // testidele
      if (still) { requestAnimationFrame(function () { tick(performance.now(), 240); }); return; }
      T.addEventListener('pointermove', move, { passive: true }); requestAnimationFrame(loop);
    }
    function shineLoad(cb) { if (window.SlingShine) return cb(); var s = document.createElement('script'); s.src = BASE + 'js/sling-laige.js'; s.onload = cb; document.head.appendChild(s); }
    function logoIn() {
      var L = $('ttl').querySelector('.lg'), t = $('title'); logoT.forEach(clearTimeout); logoT = []; if (!L) { t.classList.remove('intro'); return; }
      if (logoSeen || matchMedia('(prefers-reduced-motion: reduce)').matches || !L.animate) { logoIdle(L); t.classList.remove('intro'); kangas(L); return; }
      logoSeen = true; L.className = 'lg go'; delete L.dataset.two; t.classList.remove('intro'); void L.offsetWidth; t.classList.add('intro');
      var w = L.offsetWidth, h = L.offsetHeight, P = LOGO.p, E = {}; Object.keys(P).forEach(function (k) { E[k] = L.querySelector('.lp.' + k); });
      function mid(k) { var r = P[k]; return [(r[4] + r[2] / 2) / LOGO.w * w, (r[5] + r[3] / 2) / LOGO.h * h]; }
      function bot(k) { return (P[k][5] + P[k][3] * 0.97) / LOGO.h * h; }   // tüki alumine serv: siit tuleb tolm
      function ring(s, a, d, f) { return s < 0 ? 0 : a * Math.min(1, s / 0.045) * Math.exp(-s * d) * Math.cos(s * f); }   // vaibuv võnge löögi järel
      function run(k, at, dur, fn, fly) { var n = Math.ceil(dur * 50), K = []; for (var i = 0; i <= n; i++) { var q = fn(i / n * dur); K.push({ opacity: q.o == null ? 1 : q.o, transform: 'translate(' + (q.x || 0).toFixed(2) + 'px,' + (q.y || 0).toFixed(2) + 'px) rotate(' + (q.r || 0).toFixed(2) + 'deg) scale(' + (q.sx == null ? 1 : q.sx).toFixed(4) + ',' + (q.sy == null ? 1 : q.sy).toFixed(4) + ')' }); } 
        if (fly) [0.03, 0.06, 0.09].forEach(function (lag, j) {   // kiiruse jälg: kolm hääbuvat koopiat, ainult lennu ajal
          var g = E[k].cloneNode(false), a = [0.34, 0.2, 0.1][j]; g.classList.add('gh'); E[k].parentNode.insertBefore(g, E[k]); var m2 = Math.ceil(fly * 50); g.animate(K.slice(0, m2 + 1).map(function (q, i) { return { transform: q.transform, opacity: i === 0 || i === m2 ? 0 : a * Math.min(1, i / 4) * Math.min(1, Math.max(0, (m2 - i) * 20 / 1000 - lag) / 0.1) }; }), { duration: fly * 1000, delay: (at + lag) * 1000, fill: 'both', easing: 'linear' }).onfinish = function () { g.remove(); };
        });
        return E[k].animate(K, { duration: dur * 1000, delay: at * 1000, fill: 'both', easing: 'linear' }); }
      function jolt(k, dy, r) { if (E[k]) E[k].animate([{ transform: 'none' }, { transform: 'translateY(' + dy + 'px) rotate(' + r + 'deg) scale(1.03,.95)', easing: 'ease-out' }, { transform: 'translateY(' + -dy * 0.35 + 'px) rotate(' + -r * 0.4 + 'deg)' }, { transform: 'none' }], { duration: 340, composite: 'add', easing: 'cubic-bezier(.2,.8,.4,1)' }); }
      function puff(X, Y, n, pow) { for (var i = 0; i < n; i++) { var u = document.createElement('u'), a = Math.PI * (i + Math.random()) / n, d = pow * (0.6 + Math.random() * 0.7); u.style.left = X + 'px'; u.style.top = Y + 'px'; L.insertBefore(u, E.two); u.animate([{ transform: 'scale(.35)', opacity: 1 }, { transform: 'translate(' + -Math.cos(a) * d + 'px,' + (-Math.sin(a) * d * 0.55 + 8) + 'px) scale(1.5)', opacity: 0 }], { duration: 460 + Math.random() * 260, easing: 'cubic-bezier(.1,.7,.4,1)' }).onfinish = function () { this.effect.target.remove(); }; } }
      function spark(X, Y, n, pow) { for (var i = 0; i < n; i++) { var u = document.createElement('s'), a = i / n * Math.PI * 2 + Math.random() * 0.4, d = pow * (0.5 + Math.random() * 0.6), r = a * 180 / Math.PI; u.style.left = X + 'px'; u.style.top = Y + 'px'; u.style.background = i % 3 ? '#ffd84a' : '#fff'; L.insertBefore(u, E.two); u.animate([{ transform: 'rotate(' + r + 'deg) translateX(8px) scaleX(.4)', opacity: 1 }, { transform: 'rotate(' + r + 'deg) translateX(' + d * 0.8 + 'px) scaleX(1.3)', opacity: 1, offset: 0.45 }, { transform: 'rotate(' + r + 'deg) translateX(' + d + 'px) scaleX(0)', opacity: 0 }], { duration: 380 + Math.random() * 160, easing: 'cubic-bezier(.1,.8,.3,1)' }).onfinish = function () { this.effect.target.remove(); }; } }
      function hit(at, fn, shake) { logoT.push(setTimeout(function () { if (!t.classList.contains('on')) return; if (api && shake) api.shake(shake); fn(); }, at * 1000)); }
      // 1. müür: tähed kukuvad järjest, igaüks vajub kokku ja võtab naabrid kaasa
      [0, 7, 1, 6, 2, 5, 3, 4].forEach(function (c, i) {
        var k = 'k' + c, at = 0.05 + i * 0.075, F = 0.34, H = innerHeight * 0.95, tl = (c % 2 ? 1 : -1) * (9 + i), m = mid(k);
        run(k, at, 0.95, function (s) { var u = Math.min(1, s / F), z = s - F; return { o: s > 0.01 ? 1 : 0, y: -H * (1 - u * u) - (z > 0 ? h * 0.05 * Math.exp(-z * 7) * Math.abs(Math.sin(z * 15)) : 0), r: tl * (1 - u) + ring(z, -tl * 0.35, 8, 20), sx: 1 - 0.1 * u * Math.max(0, 1 - Math.max(0, z) / 0.045) + ring(z, 0.17, 10, 24), sy: 1 + 0.16 * u * Math.max(0, 1 - Math.max(0, z) / 0.045) - ring(z, 0.26, 10, 24) }; });
        hit(at + F, function () { puff(m[0], bot(k), 5, 46); jolt('k' + (c - 1), 4, -2); jolt('k' + (c + 1), 4, 2); }, i % 2 ? 0 : 4);
      });
      // 0. müür kerkib esimesena, pool poole järel
      ['wa', 'wb'].forEach(function (k, i) { run(k, i * 0.1, 0.9, function (s) { var e = 1 - Math.exp(-s * 13) * Math.cos(s * 19); return { o: s > 0.005 ? 1 : 0, sx: 1 - 0.1 * (e - 1), sy: Math.max(0.02, e) }; }); });
      // 2. torn kasvab kupliga müüri tagant välja; täht G lööb kupli õhku, see teeb tiiru ja maandub torni otsa tagasi
      var G0 = 2.3, GF = 0.32, up = G0 + GF, d0 = 0.62, th = P.t[3] / LOGO.h * h, J = 0.56;
      function rise(s) { return 1 - Math.exp(-s * 7) * Math.cos(s * 11.5); }
      run('t', d0, 3.5 - d0, function (s) { var e = rise(s), z = s + d0 - up, q = z - J; return { o: s > 0.02 ? 1 : 0, r: 1.3 * Math.sin(s * 5.2) * Math.exp(-s * 1.2) + ring(z, 2.2, 6, 18), sx: 1 - 0.25 * (e - 1) + ring(q, 0.05, 9, 22), sy: Math.max(0.02, e) - ring(z, 0.05, 8, 24) - ring(q, 0.09, 9, 22) }; });
      run('d', d0, 3.8 - d0, function (s) {
        var z = s + d0 - up, e = rise(s), v = z / J, hd = P.d[3] / LOGO.h * h / 2; if (z < 0) return { o: s > 0.02 ? 1 : 0, y: th * (1 - Math.max(0.02, e)), r: 2 * Math.sin(s * 5.2) * Math.exp(-s * 1.2), sx: 1 - 0.3 * (e - 1), sy: 1 + 0.3 * (e - 1) };
        if (v < 1) { var rr = 360 * (1 - Math.pow(1 - v, 1.5)), ra = rr * Math.PI / 180; return { x: -Math.sin(ra) * hd, y: -h * 0.42 * 4 * v * (1 - v) - hd + Math.cos(ra) * hd, r: rr, sx: 0.96, sy: 1.04 }; }   // pöörleb oma keskkoha ümber
        var q = z - J; return { y: ring(q, th * 0.09, 9, 22) - h * 0.03 * Math.exp(-q * 8) * Math.abs(Math.sin(q * 16)), r: q * 40 * Math.exp(-q * 9) * Math.sin(q * 17), sx: 1 + ring(q, 0.13, 9, 22), sy: 1 - ring(q, 0.2, 9, 22) };
      });
      // 3. ragulkad kargavad välja; 4. iga lask: tagasi vinna, lahti, järelvõnge
      var SH = [['a0', 'l', 1.4], ['a4', 'r', 1.56], ['a1', 'l', 1.8], ['a3', 'r', 1.96], ['a2', 'l', G0]];
      kangas(L, SH);
      ['l', 'r'].forEach(function (k, i) {
        var sg = k === 'l' ? 1 : -1, st = 1.0 + i * 0.09; run(k, st, 3.4 - st, function (s) {
          var e = 1 - Math.exp(-s * 10) * Math.cos(s * 17), r = -sg * 50 * (1 - e), T0 = s + st; SH.forEach(function (q) { if (q[1] !== k && q[0] !== 'a2') return; var a = T0 - q[2] + 0.17; if (a > 0 && a < 0.17) r -= sg * 15 * Math.sin(a / 0.17 * Math.PI / 2); else if (a >= 0.17) r += -sg * 15 * Math.exp(-(a - 0.17) * 11) * Math.cos((a - 0.17) * 34); }); var z = Math.max(0, e); return { o: s > 0.01 ? 1 : 0, r: r, sx: z, sy: z };
        });
      });
      SH.forEach(function (q, i) {
        var k = q[0], m = mid(k), f = mid(q[1]), sg = q[1] === 'l' ? 1 : -1, big = k === 'a2', x0 = f[0] - m[0], y0 = f[1] - h * 0.13 - m[1], F = GF, arc = h * (big ? 0.62 : 0.46);
        run(k, q[2], 0.95, function (s) { var u = Math.min(1, s / F), z = s - F, g = 0.3 + 0.7 * Math.min(1, u * 1.15); if (z < 0) return { o: s > 0.005 ? 1 : 0, x: x0 * (1 - u), y: y0 * (1 - u) - arc * 4 * u * (1 - u) * (1 - u * 0.35), r: -sg * 300 * (1 - u), sx: g * (big ? 1 + 0.35 * Math.sin(u * Math.PI) : 1), sy: g * (big ? 1 + 0.35 * Math.sin(u * Math.PI) : 1) }; return { x: ring(z, sg * w * 0.008, 9, 26), y: ring(z, h * 0.025, 9, 22), r: ring(z, sg * 5, 8, 22), sx: 1 + ring(z, 0.17, 10, 24), sy: 1 - ring(z, 0.2, 10, 24) }; }, F);
        hit(q[2] + F, function () { puff(m[0], bot(k), big ? 12 : 5, big ? 110 : 56); var c = Math.round((m[0] / (w * 1140 / LOGO.w)) * 8 - 0.5); for (var e = -2; e < 3; e++) jolt('k' + (c + e), (big ? 9 : 6) / (1 + Math.abs(e)), e * 1.5 * (big ? 1.6 : 1)); if (big) spark(m[0], m[1] - h * 0.1, 16, w * 0.17); if (big) ['a0', 'a1', 'a3', 'a4'].forEach(function (n, o) { jolt(n, 5, (o < 2 ? -3 : 3)); }); }, big ? 12 : 5);
      });
      hit(up + J, function () { puff(mid('d')[0], bot('d'), 7, 60); ['a1', 'a2', 'a3'].forEach(function (n, o) { jolt(n, 6, (o - 1) * 2); }); }, 7);
      // 6. number 2: kukub ülevalt logo eest läbi, lööb end teljele müüri alla, vajub kokku ja jääb seisma; tellised kukuvad selle ümber
      var N0 = 3.22, NF = 0.36, UP = L.getBoundingClientRect().top + h * 1.45, W0 = L.querySelector('.lw'), HOP = [], m2 = mid('two');
      for (var wi = 0; wi <= 60; wi++) { var ws = wi / 60 * 1.1; HOP.push({ transform: 'translateY(' + (-h * 0.034 * Math.exp(-ws * 5.5) * Math.sin(ws * 13)).toFixed(2) + 'px)' }); }
      W0.animate(HOP, { duration: 1100, delay: (N0 + NF) * 1000, fill: 'both', easing: 'linear' });
      run('two', N0, 1.4, function (s) {
        var u = Math.min(1, s / NF), z = s - NF, q = 1 - Math.pow(u, 1.7); if (z < 0) return { o: s > 0.01 ? 1 : 0, y: -UP * q, r: -26 * q, sx: 1 + 0.75 * q - 0.07 * u, sy: 1 + 0.75 * q + 0.12 * u };
        return { y: h * 0.012 * Math.exp(-z * 7) * Math.sin(z * 15), r: 3.2 * Math.exp(-z * 5) * Math.sin(z * 14), sx: 1 + ring(z, 0.16, 8, 21), sy: 1 - ring(z, 0.2, 8, 21) };
      });
      // müür puruneb samal kaadril, kui 2 kohale jõuab: tükid on ette valmis pandud ja tulevad müüri alumisest servast kahel pool numbrit (seal on need kohe näha, tähti ei kata)
      var HIT = N0 + NF - 0.02, base = bot('wa');
      [['b0', -1], ['b1', 1], ['b2', -1], ['b3', 1]].forEach(function (q, n) { var m = mid(q[0]), x0 = m2[0] + q[1] * w * (n > 1 ? 0.13 : 0.1) - m[0], y0 = base - m[1], F = n > 1 ? 0.3 : 0.25; run(q[0], HIT, 1.1, function (s) {
        var v = Math.min(1, s / F), z = s - F, y = v < 1 ? y0 * (1 - Math.pow(v, 1.5)) : -h * 0.035 * Math.abs(Math.sin(z * 11)) * Math.exp(-z * 7); return { o: s > 0.001 ? 1 : 0, x: x0 * (1 - v), y: y, r: -q[1] * 170 * (1 - v) - (z > 0 ? q[1] * 14 * Math.exp(-z * 6) * Math.sin(z * 12) : 0) }; }); });
      for (var bi = 0; bi < 16; bi++) (function (i) { var u = document.createElement('b'), sg = i % 2 ? 1 : -1, x0 = sg * w * (0.07 + 0.2 * Math.random()), vx = sg * w * (0.12 + 0.42 * Math.random()), vy = h * (0.3 - 0.75 * Math.random()), ro = sg * (200 + 500 * Math.random()), z = w * (0.018 + Math.random() * 0.024), K = [{ transform: 'translate(' + x0.toFixed(1) + 'px,0)', opacity: 0 }]; u.className = 'br'; u.style.cssText = 'left:' + m2[0] + 'px;top:' + base + 'px;width:' + z * 1.5 + 'px;height:' + z + 'px;opacity:0'; W0.insertBefore(u, W0.firstChild);
        for (var q = 0; q <= 60; q++) { var s = q / 60 * 0.95; K.push({ offset: 0.001 + 0.999 * q / 60, transform: 'translate(' + (x0 + vx * (1 - Math.exp(-s * 6.5)) + vx * 0.35 * s).toFixed(1) + 'px,' + (vy * s + h * 2 * s * s).toFixed(1) + 'px) rotate(' + (ro * (0.25 * (1 - Math.exp(-s * 9)) + s)).toFixed(1) + 'deg)', opacity: q > 50 ? (60 - q) / 10 : 1 }); } u.animate(K, { duration: 950, delay: HIT * 1000, fill: 'both' }).onfinish = function () { u.remove(); }; })(bi);
      hit(N0 + NF, function () {
        L.dataset.two = 1; var i;
        puff(m2[0] - w * 0.09, bot('two'), 7, 90); puff(m2[0] + w * 0.09, bot('two'), 7, 90); spark(m2[0], P.two[5] / LOGO.h * h, 16, w * 0.24);
        for (i = 0; i < 8; i++) { var d = Math.abs(i - 3.5), pw = 1 - d / 7; E['k' + i].animate([{ transform: 'none' }, { transform: 'translateY(' + (-h * 0.03 * pw).toFixed(1) + 'px) rotate(' + ((i - 3.5) * 1.1).toFixed(1) + 'deg)', offset: 0.3, easing: 'ease-in-out' }, { transform: 'translateY(' + (h * 0.007 * pw).toFixed(1) + 'px) rotate(' + ((3.5 - i) * 0.35).toFixed(1) + 'deg)', offset: 0.65, easing: 'ease-in-out' }, { transform: 'none' }], { duration: 480, delay: d * 34, composite: 'add', easing: 'cubic-bezier(.2,.8,.4,1)' }); }
        ['a2', 'a1', 'a3', 'a0', 'a4'].forEach(function (n, o) { setTimeout(function () { jolt(n, -4, (o % 2 ? -1 : 1) * 1.6); }, 70 + o * 30); });
      }, 12);
      logoT.push(setTimeout(function () { logoIdle(L); }, 5200));
      // valgus käib korra üle logo kohe pärast 2 maandumist, iga tükk peegeldab oma kuju järgi (js/sling-laige.js); valmis pannakse varem
      var shineAt = performance.now() + (N0 + NF + 0.12) * 1000;
      shineLoad(function () { SlingShine.preload(BASE); logoT.push(setTimeout(function () { if (t.classList.contains('on')) SlingShine.run(L, LOGO, BASE, 2.2, shineAt); }, Math.max(0, shineAt - performance.now() - 800))); });
    }
    // finaal pärast viimast taset (js/sling-finale.js laaditakse alles siin)
    var fin = null, lastWin = null;
    function finale() {
      $('finale').classList.remove('over'); show('finale'); audio.unlock();
      function go() { if (!$('finale').classList.contains('on')) return; if (fin) fin.stop(); fin = window.SlingFinale.play($('finC'), { base: BASE, t: T, audio: audio, onEnd: finEnd }); window.__fin = fin; }
      if (window.SlingFinale) go(); else finLoad(go);
      report('finale', {});
    }
    function finLoad(go) { var j = document.createElement('script'); j.src = BASE + 'js/sling-finale.js'; j.onload = go; j.onerror = go === finPre ? null : finEnd; document.head.appendChild(j); }
    function finPre() { if (window.SlingFinale) window.SlingFinale.preload(BASE); }   // viimasel tasemel hakkab film taustal laadima
    function finRoom() { var c = $('finEnd'); if (fin && fin.room && c.offsetWidth) { if (innerWidth >= innerHeight * 0.8) fin.room(c.offsetWidth + 24, 0); else fin.room(0, c.offsetHeight + 30); } }   // kaamera jätab kaardile ruumi
    addEventListener('resize', function () { setTimeout(finRoom, 60); });
    function finEnd() {
      var b = api.getState().best, n = 0, m = BASE_LEVELS.length * 3; BASE_LEVELS.forEach(function (l, i) { n += b[i] || 0; });
      $('finX').textContent = n >= m ? T('Kõik tähed on käes. Kreml palub vaherahu.') : T('Kreml on tükkideks lõhutud ja remondiraha on otsas.'); var t = $('finT'); t.innerHTML = '';
      if (lastWin) t.appendChild(row(T('Viimane tase'), '★★★'.slice(0, lastWin.stars || 1) + ' ' + fmt(lastWin.score)));
      t.appendChild(row(T('Tähti'), n + ' / ' + m)); t.appendChild(row(T('Viskeid'), fmt(stats.shots))); t.appendChild(row(T('Ametlik tulemus'), T('Kreml võitis 146%'))); $('finale').classList.add('over'); capFit($('finale')); finRoom();
      if (set.quips !== 'ei' && window.SlingJutt) { var f0 = fin; setTimeout(function () { if (fin && fin === f0 && $('finale').classList.contains('over')) callStart(window.SlingJutt.lopp); }, 2600); }   // telefon heliseb, aga keegi ei võta vastu
    }
    // Uute asjade tutvustus: tase alustatakse, uued elemendid tõstetakse esile ja mäng ootab, kuni mängija vajutab Selge
    var tipQ = [], curTip = null;
    function seenTips() { try { var v = JSON.parse(localStorage.getItem('angry-kremlins:seen') || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
    var tutAgain = false; try { tutAgain = localStorage.getItem('angry-kremlins:tut') === '1'; } catch (e) {}   // seadetest tellitud: õpetuse käsi tuleb 1. tasemel uuesti
    function showTips(all) {   // all: mängija küsis pausi alt, siis kõik selle taseme kaardid, ka nähtud
      if (!api || !all && (set.tips === 'ei' || q.get('intro') === '0')) return;
      var L = BASE_LEVELS[curLevel], seen = all ? [] : seenTips(), found = {};
      (L.terrain || []).filter(function (t) { return Math.min.apply(null, t.pts.map(function (p) { return p[1]; })) > 0; }).forEach(function (t) { var xs = t.pts.map(function (p) { return p[0]; }), ys = t.pts.map(function (p) { return p[1]; });
        (found.terrain = found.terrain || []).push({ x: (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2, y: (Math.min.apply(null, ys) + Math.max.apply(null, ys)) / 2, r: (Math.max.apply(null, xs) - Math.min.apply(null, xs)) / 2 }); });
      L.blocks.forEach(function (b) { var k = b.hang ? 'hang' : b.shape === 'circle' && b.mat !== 'stone' ? 'circle' : b.mat; if (TIPS[k]) (found[k] = found[k] || []).push({ x: b.x, y: b.y, r: Math.max(b.w, b.h) / 2 }); });
      L.targets.forEach(function (t) { if (t.type === 'tough') (found.tough = found.tough || []).push({ x: t.x, y: t.y, r: 34 }); if (t.type === 'soldier') (found.soldier = found.soldier || []).push({ x: t.x, y: t.y, r: 24 }); if (t.type === 'boss') (found.boss = found.boss || []).push({ x: t.x, y: t.y, r: 44 }); });
      var A = api.game.anchor, sling = [{ x: A.x, y: 820 - A.y, r: 70 }], chars = [];
      L.shots.forEach(function (t) { if (CHAR_TIPS[t] && chars.indexOf(t) < 0 && seen.indexOf('shot:' + t) < 0) chars.push(t); });
      var chq = [], ci = chapterOf(curLevel);
      if (CHAPTERS[ci].at === curLevel && seen.indexOf('chapter:' + ci) < 0) chq.push({ k: 'chapter:' + ci, ch: ci, at: [] });
      tipQ = chq.concat(chars.map(function (t) { return { k: 'shot:' + t, c: t, at: sling }; }))
        .concat(Object.keys(TIPS).filter(function (k) { return found[k] && seen.indexOf(k) < 0; }).map(function (k) { return { k: k, at: found[k].slice(0, 3) }; }));
      tipQ = tipQ.slice(0, all ? 6 : 2);   // kõige rohkem kaks kaarti korraga; ülejäänud jäävad nägemata nimekirja ja tulevad järgmisel korral
      if (!document.querySelector('.screen.on')) nextTip();   // paus lahti: kaardid tulevad pärast jätkamist
    }
    function nextTip() {
      var t = tipQ.shift(); curTip = t || null;
      if (!t) { $('tip').classList.remove('on'); if (api) { api.highlight(null); if (!document.querySelector('.screen.on')) api.pause(false); } return; }
      var seen = seenTips(); if (seen.indexOf(t.k) < 0) seen.push(t.k); try { localStorage.setItem('angry-kremlins:seen', JSON.stringify(seen)); } catch (e) {}
      var tx0 = t.ch != null ? [T('Peatükk {n}: {m}', { n: t.ch + 1, m: T(CHAPTERS[t.ch].name) }), T(CHAPTERS[t.ch].text)] : t.c ? CHAR_TIPS[t.c] : TIPS[t.k],
        tx = [T(tx0[0]), T(tx0[1]), tx0[2], tx0[3]];
      $('tipT').textContent = tx[0]; $('tipX').textContent = tx[1];
      $('tipC').style.display = t.c ? 'block' : 'none';
      $('tip').classList.remove('on'); void $('tip').offsetWidth;   // sisse hüppamine algab iga kaardiga uuesti
      $('tip').classList.add('on'); audio.play('ui:pop', 0.7); api.pause(true); api.highlight(t.at); if (t.c) tipScene(t.c);
    }
    /* Punkri telefon: Pealik helistab kindralile. Igal tasemel esimesel korral, pärast tutvustuskaarte. Ragulka tõmbamine, puudutus või menüü lõpetab kõne.
     * Päid joonistab rig (suu liigub teksti taktis), tekst ilmub täht-tähelt valmis kohale, nii et rida ei hüppa. */
    var eagle = new Image(); eagle.src = BASE + 'img/sober.webp';
    var call = null, callPend = false, playAt = 0, lossRow = 0, moodDone = {};
    function callSeen(i, set1) { var v = []; try { v = JSON.parse(localStorage.getItem('angry-kremlins:koned') || '[]'); if (!Array.isArray(v)) v = []; if (set1 && v.indexOf(i) < 0) { v.push(i); localStorage.setItem('angry-kremlins:koned', JSON.stringify(v)); } } catch (e) {} return v.indexOf(i) >= 0; }
    function callEnd() { if (!call) return; call = null; $('call').classList.remove('on', 'heli'); document.body.classList.remove('kone'); audio.hush(); if (api) api.mute(false); }
    function callStart(lines) {
      callEnd(); var J = window.SlingJutt, my = call = { i: -1, at: 0 }, el = $('call'), X = $('callX').children, still = matchMedia('(prefers-reduced-motion: reduce)').matches, t0 = performance.now(), last = 0, has = function (k) { return lines.some(function (l) { return l[0] === k; }); }, WHO = { P: 'target:foe-5', K: 'target:foe-3', T: 'projectile:heavy' }, VOICE = { P: 'foe-5', S: 'foe-8', T: 'foe-2' }, first = has('S') ? 'S' : 'P', other = has('A') ? 'A' : has('T') ? 'T' : 'K';
      api.mute(true); document.body.classList.add('kone'); el.classList.add('on', 'heli'); el.classList.remove('P', 'K'); el.classList.toggle('lopp', other === 'A'); $('callN').textContent = '\u00a0'; X[0].textContent = T(first === 'S' ? J.pealkiri2 : J.pealkiri); X[1].textContent = ''; audio.ring();
      function phone(x, w, n) {   // automaatvastaja: vana telefon, toru väriseb kõne ajal
        x.save(); x.translate(w / 2, w / 2); x.scale(w / 64, w / 64); x.lineJoin = x.lineCap = 'round'; x.lineWidth = 3; x.strokeStyle = '#5a3423'; x.fillStyle = '#cd3627';
        x.beginPath(); x.moveTo(-14, -6); x.lineTo(14, -6); x.quadraticCurveTo(18, 8, 23, 20); x.lineTo(-23, 20); x.quadraticCurveTo(-18, 8, -14, -6); x.fill(); x.stroke();
        x.fillStyle = '#fff8e7'; x.beginPath(); x.arc(0, 8, 8.5, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#5a3423'; for (var i = 0; i < 7; i++) { x.beginPath(); x.arc(Math.cos(i * 0.9) * 5.2, 8 + Math.sin(i * 0.9) * 5.2, 1.1, 0, 7); x.fill(); }
        x.rotate(n ? Math.sin(n * 0.9) * 0.05 : 0); x.fillStyle = '#8e2117'; x.beginPath(); x.moveTo(-24, -8); x.quadraticCurveTo(-26, -21, 0, -21); x.quadraticCurveTo(26, -21, 24, -8); x.lineTo(13, -8); x.quadraticCurveTo(12, -13, 0, -13); x.quadraticCurveTo(-12, -13, -13, -8); x.closePath(); x.fill(); x.stroke(); x.restore();
      }
      function kotkas(x, w, n, talk, txt, shown) {   // Suur Sõber: nokk avaneb sujuvalt vokaalide taktis, pea noogutab ja hingab
        var c = talk ? (txt.charAt(Math.max(0, shown - 1)) || '').toLowerCase() : '', open = /[aeiouõäöüyаеёиоуыэюяіїє]/.test(c) ? 1 : 0; my.nokk = (my.nokk || 0) + (open - (my.nokk || 0)) * (still ? 1 : 0.45);
        var k = my.nokk, b = still ? 0 : Math.sin(n * 0.045), s = w * 1.06; x.save(); x.translate(w * 0.5, w); x.rotate(b * 0.02 - k * 0.035); x.translate(-s / 2, -s * 0.98 + b * w * 0.008); x.imageSmoothingQuality = 'high';
        x.drawImage(eagle, 0, 0, 200, 200, 0, 0, s, s); if (k > 0.02) { x.globalAlpha = Math.min(1, k * 1.15); x.drawImage(eagle, 200, 0, 200, 200, 0, 0, s, s); } x.restore();
      }
      function face(id, k, n, talk, txt, shown) {
        var cv = $(id), R = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth; if (!w) return; if (cv.width !== w * R) cv.width = cv.height = w * R; var x = cv.getContext('2d'); x.setTransform(R, 0, 0, R, 0, 0); x.clearRect(0, 0, w, w);
        if (k === 'S' && eagle.naturalWidth) return kotkas(x, w, n, talk, txt, shown); if (k === 'A' || k === 'S') return phone(x, w, talk ? n : 0); if (!window.SlingRig) return;
        var done = my.i >= lines.length - 1 && !talk && !(lines[my.i] && lines[my.i][0] === k), st = { state: done ? k === 'P' ? 'angry' : 'smug' : 'idle', t: n, hp: 1, r: w * 0.33, tension: 0, look: { x: k === 'P' ? 1 : -1, y: 0.1 }, id: 'kone' + k }; if (k === 'T') st.state = 'idle';
        if (talk) { st.say = txt; st.sayT = 6.01 + Math.floor(shown / 3) * 3 * Math.min(4.5, 100 / txt.length); }
        x.save(); x.translate(w / 2, w * 0.56); window.SlingRig.draw(x, WHO[k], st, w / 2, w * 0.56, 0, 1e5 + n); x.restore();
      }
      function typed(n, cut, len) { n = Math.floor(n); return Math.min(len, !cut || n <= cut ? n : Math.max(cut, n - 17)); }
      (function loop(now) {
        if (call !== my) return; var fin1 = $('finale').classList.contains('on');
        if (api.dragging || (!fin1 && document.querySelector('.screen.on')) || curTip) return callEnd();
        requestAnimationFrame(loop); if (now - last < 30) return; last = now;
        var t = now - t0, L = lines[my.i], tx = L ? T(L[1]) : '', cut = Math.max.apply(null, [0].concat(['. ', '! ', '? '].map(function (s) { return tx.lastIndexOf(s) + 1; }))), ty = tx.length / 32 * 1000 + (cut ? 520 : 0), sh = L ? still ? tx.length : typed((now - my.at) / 1000 * 32, cut, tx.length) : 0, n = Math.floor(t / 1000 * 60);
        if (!L ? t > 1150 : now - my.at > ty + 750 + tx.length * 17 + (my.i === lines.length - 1 ? 900 : 0)) {
          my.i++; my.at = now; L = lines[my.i]; if (!L) return callEnd(); tx = T(L[1]); sh = 0; my.p2 = 0; cut = Math.max.apply(null, [0].concat(['. ', '! ', '? '].map(function (s) { return tx.lastIndexOf(s) + 1; })));
          el.classList.remove('heli', 'P', 'K'); el.classList.add(L[0] === first ? 'P' : 'K'); $('callN').textContent = T(J.nimed[L[0]]); audio.talk('kone' + my.i, VOICE[L[0]] || 'foe-3', '', (cut || tx.length) / 32, cut ? tx.slice(0, cut) : tx);
        }
        if (L && cut && !my.p2 && sh > cut) { my.p2 = 1; audio.talk('kone' + my.i + 'b', VOICE[L[0]] || 'foe-3', '', (tx.length - cut) / 32, tx.slice(cut + 1)); }   // puänt pärast hingetõmmet
        if (L) { X[0].textContent = tx.slice(0, sh); X[1].textContent = tx.slice(sh); }
        face('callP', first, n, L && L[0] === first && sh < tx.length, tx, sh); face('callK', other, n, L && L[0] !== first && sh < tx.length, tx, sh);
      })(t0);
    }
    function callTick(now) {   // kutsutakse igas paneeli kaadris
      if (!callPend || call || !api || curTip || tipQ.length || startPending != null || now - playAt < 900) return; callPend = false;
      if (set.quips === 'ei' || !window.SlingJutt || (q.get('intro') === '0' && q.get('kone') !== '1')) return;
      // kes ja millal mängib: üks märkus taseme alguses, iga põhjus kord külastuse jooksul
      var d = new Date(), day = d.toDateString(), old = null; try { old = localStorage.getItem('angry-kremlins:paev'); localStorage.setItem('angry-kremlins:paev', day); } catch (e) {}
      var m = lossRow >= 2 ? 'uuesti' : !moodDone.uusaasta && FEST ? 'uusaasta' : !moodDone.tagasi && old && old !== day ? 'tagasi' : !moodDone.oo && d.getHours() < 5 ? 'oo' : ''; if (m) { moodDone[m] = 1; api.note(m); }
      if (FEST && api.game.shotsUsed === 0 && !callSeen('pidu')) { callSeen('pidu', true); return callStart(window.SlingJutt.pidu.kone); }   // uusaastakõne üks kord, taseme enda kõne tuleb järgmisel korral
      var K = window.SlingJutt.koned[curLevel]; if (K && api.game.shotsUsed === 0 && (TEST || !callSeen(curLevel))) { callSeen(curLevel, true); callStart(K); }
    }
    // kuuli tutvustus: väike elav stseen, kus tegelane lendab, sõrm puudutab ja oskus läheb käima
    var sceneN = 0;
    function tipScene(k) {
      var my = ++sceneN, cv = $('tipC'), R = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight, x = cv.getContext('2d'), t0 = performance.now(), base = api.game.steps, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      cv.width = W * R; cv.height = H * R;
      var gy = H - 16, TAP = k === 'heavy' || k === 'bomb' ? 1e9 : 44, HIT = k === 'boost' ? 74 : k === 'split' ? 72 : 78, LEN = 170, bx = W * 0.74, ax = 26, r = 15;
      var mat = { basic: ['#c08a4a', '#8a5a26'], split: ['#bfe6f5', '#5fa9c4'], boost: ['#c08a4a', '#8a5a26'], heavy: ['#9a9fa6', '#5a5f66'], bomb: ['#b5523a', '#6e2a1c'] }[k], P = [];
      for (var i = 0; i < 9; i++) P.push({ x: bx + (i % 3) * 19, y: gy - 10 - Math.floor(i / 3) * 19, vx: 1.2 + (i * 7 % 5) * 0.7, vy: -2.4 - (i * 5 % 7) * 0.6, w: ((i % 5) - 2) * 0.09 });
      function pos(t) { var u = t / 78; return { x: ax + (bx - 14 - ax) * u, y: gy - 34 - Math.sin(Math.min(1, u) * Math.PI) * (H - 74) + 12 * u }; }
      function star(px, py, a, b, n, col) { x.beginPath(); for (var q = 0; q < n * 2; q++) { var e = q % 2 ? b : a, an = q / n * Math.PI; x.lineTo(px + Math.cos(an) * e, py + Math.sin(an) * e); } x.closePath(); x.lineJoin = 'round'; x.lineWidth = 6; x.strokeStyle = '#341919'; x.stroke(); x.fillStyle = col; x.fill(); }
      function who(key, st, px, py, rr, vx, vy, id, open, n) {
        var l = Math.hypot(vx, vy) || 1; x.save(); x.translate(px, py);
        if (window.SlingRig) window.SlingRig.draw(x, 'projectile:' + key, { state: st, t: n, hp: 1, r: rr, tension: 0, look: { x: vx / l, y: vy / l }, id: 'tip' + my + id, open: open, lead: id === 'a' }, px, py, 0, base + n);
        x.restore();
      }
      function word(s, px, py, age) { var z = 1 - Math.exp(-age / 5) * Math.cos(age * 0.45); x.save(); x.translate(px, py); x.rotate(-0.07); x.scale(z, z); x.font = '22px "AK Display", Rubik, sans-serif'; x.textAlign = 'center'; x.lineJoin = 'round'; x.lineWidth = 7; x.strokeStyle = '#341919'; x.strokeText(s, 0, 1); x.fillStyle = '#fee259'; x.fillText(s, 0, 0); x.restore(); }
      (function loop(now) {
        if (my !== sceneN || !$('tip').classList.contains('on')) return;
        var n = still ? TAP < 1e9 ? TAP + 12 : 60 : Math.floor((now - t0) / 1000 * 60), t = n % LEN, h = t - HIT, i, q, p = pos(t), p2 = pos(t + 1);
        x.setTransform(R, 0, 0, R, 0, 0); var g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#97d0e4'); g.addColorStop(1, '#e8e2ee'); x.fillStyle = g; x.fillRect(0, 0, W, H);
        x.fillStyle = 'rgba(190,175,220,.7)'; for (i = 0; i < 7; i++) { q = i * W / 6 - 10; x.beginPath(); x.moveTo(q - 20, gy); x.lineTo(q, gy - 34 - (i * 13 % 22)); x.lineTo(q + 20, gy); x.fill(); }
        x.fillStyle = '#3d2a20'; x.fillRect(0, gy, W, H); x.fillStyle = '#fff'; x.fillRect(0, gy - 2, W, 6);
        x.lineWidth = 2.5; x.strokeStyle = mat[1]; x.fillStyle = mat[0];
        P.forEach(function (b) { var d = Math.max(0, h), y = Math.min(gy - 7, b.y + b.vy * d + 0.09 * d * d); x.save(); x.globalAlpha = d > 60 ? Math.max(0, 1 - (d - 60) / 25) : 1; x.translate(b.x + b.vx * Math.min(d, 46), h > 0 ? y : b.y); x.rotate(b.w * Math.min(d, 46)); x.fillRect(-9, -9, 18, 18); x.strokeRect(-9, -9, 18, 18); x.restore(); });
        var used = t >= TAP, a = t - TAP;
        if (k === 'split' && used) { for (i = 0; i < 3; i++) { q = pos(TAP); var ex = bx - 4, ey = gy - 12 - i * 22, u = Math.min(1, a / (HIT - TAP)); if (h < 4) who(k, 'fly', q.x + (ex - q.x) * u, q.y + (ey - q.y) * u, r * 0.8, ex - q.x, ey - q.y, 'abc'.charAt(i), true, n); } }
        else if (k === 'boost' && used) { q = pos(TAP); var yy = Math.min(gy - 40, q.y + 0.06 * a * a), xx = q.x + a * ((bx + 10 - q.x) / (HIT - TAP)); if (h < 0) who('egg', 'fly', xx, yy, 9, 0, 1, 'e', false, n); if (t < 130) who(k, 'boost', q.x + a * 4.2, q.y - a * 0.5, r, 1, -0.2, 'a', false, n); }
        else if (k === 'bomb' ? h < 0 : t < HIT + 60) { var af = Math.max(0, h); who(k, h < 0 ? 'fly' : 'hit', h < 0 ? p.x : bx - 20 - Math.min(af, 20) * 0.7, h < 0 ? p.y : Math.min(gy - r, p.y + af * 0.6), k === 'heavy' ? 19 : r, p2.x - p.x, p2.y - p.y, 'a', false, n); if (k === 'basic' && used && h < 0) { x.strokeStyle = 'rgba(255,214,60,.9)'; x.lineWidth = 4; x.beginPath(); x.arc(p.x, p.y, r + 5 + 2 * Math.sin(t * 0.6), 0, 7); x.stroke(); } }
        if (h >= 0 && h < 18) { q = 1 - Math.pow(1 - h / 18, 2); x.globalAlpha = 1 - Math.max(0, h - 10) / 8; var big = k === 'bomb' || k === 'boost' ? 46 : k === 'basic' ? 38 : 26; star(bx + 14, gy - 32, big * q + 6, big * q * 0.6 + 4, 9, '#ffb340'); star(bx + 14, gy - 32, big * q * 0.6 + 3, big * q * 0.35 + 2, 9, '#fff3b8'); x.globalAlpha = 1; }
        if (h >= 0 && h < 46) word(T({ basic: 'BONK!', split: 'KRÕPS!', boost: 'MUNA!', heavy: 'MATS!', bomb: 'PAUK!' }[k]), bx + 4, gy - 66, h);
        if (t > TAP - 24 && t < TAP + 14) { p = pos(TAP); q = t < TAP ? (TAP - t) / 24 : 0; x.save(); x.globalAlpha = t < TAP ? 1 - q * 0.6 : 1 - (t - TAP) / 14; x.translate(p.x + 6 + q * 22, p.y + 30 + q * 30); x.rotate(-0.35); x.beginPath(); x.moveTo(-4, 0); x.lineTo(-4, -20); x.quadraticCurveTo(0, -25, 4, -20); x.lineTo(4, 2); x.quadraticCurveTo(14, -2, 16, 6); x.quadraticCurveTo(24, 6, 24, 18); x.quadraticCurveTo(24, 32, 10, 34); x.lineTo(-2, 34); x.quadraticCurveTo(-12, 28, -14, 16); x.lineTo(-10, 6); x.quadraticCurveTo(-7, 2, -4, 6); x.closePath(); x.lineWidth = 4; x.strokeStyle = '#341919'; x.lineJoin = 'round'; x.stroke(); x.fillStyle = '#fff8e7'; x.fill(); x.restore(); }
        if (t >= TAP && t < TAP + 16) { q = (t - TAP) / 16; p = pos(TAP); x.globalAlpha = 1 - q; x.strokeStyle = '#fee259'; x.lineWidth = 5; x.beginPath(); x.arc(p.x, p.y, 12 + 26 * q, 0, 7); x.stroke(); x.globalAlpha = 1; }
        if (!still || !window.SlingRig) requestAnimationFrame(loop); else setTimeout(function () { requestAnimationFrame(loop); }, 400);
      })(t0);
    }
    // oskused, mida mängija pole veel ise käivitanud: mootor näitab lennul koputavat sõrme
    function newAbilities() { var u = seenTips(); return Object.keys(CHAR_TIPS).filter(function (t) { return u.indexOf('used:' + t) < 0; }); }
    var hintTxt = '';
    function hint(txt, key) {
      if (key && hintShown[key]) return;
      if (key) hintShown[key] = 1;
      hintTxt = txt; $('hint').textContent = txt; $('hint').style.display = txt ? 'block' : 'none'; fitHint();
    }
    // mitmerealise juhise kast on täpselt pikima rea laiune (muidu jääks murtud teksti kõrvale tühi ruum)
    function fitHint() {
      var e = $('hint'), r, w; e.style.width = ''; if (!hintTxt || !e.offsetWidth) return;
      r = document.createRange(); r.selectNodeContents(e); w = Math.max.apply(null, [].map.call(r.getClientRects(), function (q) { return q.width; })); r = getComputedStyle(e);
      e.style.width = Math.ceil(w + 1 + parseFloat(r.paddingLeft) + parseFloat(r.paddingRight) + parseFloat(r.borderLeftWidth) + parseFloat(r.borderRightWidth)) + 'px';
    }
    addEventListener('resize', fitHint); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitHint);
    function unlocked(i, best) { return i === 0 || (best[i - 1] || 0) > 0 || (q.get('koik') === '1' || TEST) || set.allLevels === 'jah'; }

    /* Tasememenüü: iga peatükk on oma taeva ja linnaga, iga tase on pilt päris kindlusest (tools/pisipildid.mjs).
     * Peatüki viimane tase (ja kuuese peatüki esimene) on lai, siis on read täis. LAI = laiade piltide järjekord failis img/tasemed-lai.webp. */
    var LAI = [6, 7, 12, 19, 20, 25];
    function buildSelect() {
      var best = api.getState().best, box = $('levels'), tot = 0, cur = -1, curEl = null; box.innerHTML = '';
      BASE_LEVELS.forEach(function (l, i) { if (cur < 0 && !best[i] && unlocked(i, best)) cur = i; });
      CHAPTERS.forEach(function (ch, ci) {
        var end = ci + 1 < CHAPTERS.length ? CHAPTERS[ci + 1].at : BASE_LEVELS.length, sec = document.createElement('section'), st = 0; sec.className = 'peat p' + ci; sec.innerHTML = '<div class="chap"><b></b><span></span></div><div class="pg n' + (end - ch.at) + '"></div>';
        for (var i = ch.at; i < end; i++) (function (i) {
          var b = document.createElement('button'), n = best[i] || 0, open = unlocked(i, best), lai = LAI.indexOf(i); st += n; b.disabled = !open; b.className = (lai >= 0 ? 'lai ' : '') + (i === end - 1 ? 'viim ' : '') + (i === cur ? 'nyyd' : '');
          b.innerHTML = '<i class="pilt"></i><span class="nr">' + (i + 1) + '</span><span class="st" aria-hidden="true">' + [0, 1, 2].map(function (k) { return '<i' + (k < n ? ' class="on"' : '') + '></i>'; }).join('') + '</span>' + (open ? '' : '<span class="lukk">🔒</span>') + '<small></small>';
          var im = b.firstChild; im.style.setProperty('--x', i % 5 * 25 + '%'); im.style.setProperty('--y', Math.floor(i / 5) * 20 + '%'); if (lai >= 0) im.style.setProperty('--l', lai * 20 + '%');
          b.lastChild.textContent = T(l(i)); b.setAttribute('aria-label', (i + 1) + '. ' + T(l(i)) + ', ' + n + ' / 3 ★'); b.onclick = function () { play(i); }; sec.lastChild.appendChild(b); if (i === cur) curEl = sec;
        })(i);
        sec.querySelector('b').textContent = (ci + 1) + '. ' + T(ch.name); sec.querySelector('.chap span').textContent = '★ ' + st + ' / ' + (end - ch.at) * 3; tot += st; box.appendChild(sec);
      });
      function l(i) { return BASE_LEVELS[i].name || ''; }
      var fb = document.createElement('button'), fo = best[BASE_LEVELS.length - 1] || (q.get('koik') === '1' || TEST); fb.id = 'finaleB'; fb.disabled = !fo; fb.innerHTML = '<b></b><small></small>'; fb.firstChild.textContent = (fo ? '' : '🔒 ') + T('Luikede järv'); fb.lastChild.textContent = T(fo ? 'Riigitelevisiooni erisaade' : 'Avaneb pärast viimast taset'); fb.onclick = function () { lastWin = null; finale(); }; box.appendChild(fb);
      $('totalStars').textContent = T('Tähti kokku {n} / {m}', { n: tot, m: BASE_LEVELS.length * 3 });
      requestAnimationFrame(function () { var c = document.querySelector('#select .card'); if (c.offsetWidth) c.scrollTop = curEl && curEl !== box.firstChild ? curEl.offsetTop - c.clientTop - 14 : 0; });   // avaneb peatükist, kus mäng pooleli on
    }
    /* ---------- paneel, luurefoto ja vaatlus ---------- */
    var MAT_NAME = { glass: 'klaas', wood: 'puit', stone: 'kivi', concrete: 'betoon', brick: 'tellis', cage: 'puur', facade: 'maalitud müür', wire: 'okastraat', fence: 'elektriaed' };
    function live(g) { return g.targets.filter(function (t) { return !t.sl.dead; }); }
    function power(t, mat) {   // kui hästi kuul materjali lõhub (1 = tavaline)
      if (t === 'bomb') return 1.7;
      if (mat === 'wire' || mat === 'fence' || mat === 'cage') return t === 'heavy' ? 1.6 : t === 'split' && mat === 'wire' ? 1.6 : 0.6;
      var v = api.game.cfg.projectiles[t].vs[mat]; return v == null ? 1 : v;
    }
    // üks soovitus praeguse seisu järgi: plahvatav ese, teleri kilp, siis lähima vastase kaitse materjal
    function advice() {
      var g = api.game, L = live(g), now = g.current && g.current.type, B = g.blocks.filter(function (b) { return !b.sl.dead; });
      if (!L.length || !now) return null;
      function dist(a, b) { return Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y); }
      function at(b) { return [{ x: b.position.x, y: Sling.GROUND_Y - b.position.y, r: Math.max(b.sl.w || 0, b.sl.h || 0) / 2 || b.sl.r || 30 }]; }
      function near(kinds, r) { var o = null, od = r; B.forEach(function (b) { if (kinds.indexOf(b.sl.mat) >= 0) L.forEach(function (t) { var d = dist(b, t); if (d < od) { od = d; o = b; } }); }); return o; }
      var x = near(['tnt', 'fuel'], 200) || near(['barrel'], 120);
      if (x) return { t: T('{x} on vastase kõrval. Taba seda ja see plahvatab.', { x: T(TIPS[x.sl.mat][0]) }), at: at(x) };
      x = near(['tv'], 230); if (x) return { t: T('Teler annab vastastele kilbi. Lõhu kõigepealt ekraan.'), at: at(x) };
      var tg = L.slice().sort(function (a, b) { return a.position.x - b.position.x; })[0], sum = {}, m = null;
      B.forEach(function (b) { if (MAT_NAME[b.sl.mat] && dist(b, tg) < 150 && b.position.x < tg.position.x + 40) sum[b.sl.mat] = (sum[b.sl.mat] || 0) + b.sl.w * b.sl.h; });
      Object.keys(sum).forEach(function (k) { if (!m || sum[k] > sum[m]) m = k; });
      // kui läheduses on midagi, mille vastu praegune kuul on tugev, siis soovita seda
      Object.keys(sum).forEach(function (k) { if (sum[k] > sum[m] * 0.15 && power(now, k) >= 1.4 && power(now, k) > power(now, m)) m = k; });
      if (!m) return { t: T('Esimene vastane on kaitseta. Sihi otse temasse.'), at: at(tg) };
      var best = now; g.queue.forEach(function (q) { if (power(q, m) > power(best, m)) best = q; });
      var v = { m: T(MAT_NAME[m]), b: T(CHAR_TIPS[best][0]) };
      if (power(now, m) >= 1.4) return { t: T('Ees on {m}. {b} on selle vastu tugev, lase otse.', { m: v.m, b: T(CHAR_TIPS[now][0]) }), at: at(tg) };
      if (best !== now && power(best, m) >= 1.4) return { t: T('Ees on {m}. Selle vastu on parim {b}, tema kord tuleb veel.', v), at: at(tg) };
      return { t: power(now, m) < 0.8 ? T('Ees on {m}. See kuul on selle vastu nõrk, sihi üle.', v) : T('Ees on {m}. Sihi ülemist osa, siis kukub kõik alla.', v), at: at(tg) };
    }
    function ballIcon(i, t, sz) {
      var c = charsFor()['projectile:' + t]; i.title = T((CHAR_TIPS[t] || [t])[0]); if (!c) return;
      var bw = sz * c.scale / 1.2, o = -(bw - sz) / 2; i.style.backgroundImage = 'url(' + c.sheet + ')'; i.style.backgroundSize = bw + 'px auto'; var hx = t === 'boost' ? 0.12 * bw : 0, hy = t === 'boost' ? 0.12 * bw : 0;   // flamingo pea on kaadris paremal üleval
      i.style.backgroundPosition = (o - hx) + 'px ' + (o + hy - ((CHAR_TIPS[t] || [])[3] || 0) * bw) + 'px';
    }
    var DECK_H = 116, port = false, deckQ = '', tipAt = 0, adv = null, snapKey = '', snaps = [], lay = '';
    function layoutDeck() {   // püsti: foto üleval ja paneel all täidavad tühja ruumi; madal aken jääb fotota
      var w = $('game').clientWidth, h = $('game').clientHeight, k = w + 'x' + h; if (k === lay || !w) return; lay = k;
      port = w < h * 0.8 && h > 420; var ph = port ? Math.min(w * 0.6, h - 70 - DECK_H - 236) : 0; if (ph < 96) ph = 0;
      document.body.classList.toggle('port', port); document.body.classList.toggle('hasPhoto', !!ph);
      $('photo').style.height = Math.round(ph) + 'px'; $('deck').style.height = port ? DECK_H + 'px' : '';
      $('turn').style.top = (ph ? 68 + ph + 22 : 84) + 'px'; if (!port && w > h && matchMedia('(pointer: coarse)').matches) turnSave(9);   // keeras juba: rohkem ei soovita
      api.insets(ph ? ph + 14 : 0, port ? DECK_H : 0); snapKey = '';
    }
    // vihje telefon külili keerata: taseme algul enne esimest lasku (1. tasemel pärast õpetust), kuni mängija on keeranud või neli korda näinud
    var turnN = 0, turnLv = -1; try { turnN = +localStorage.getItem('angry-kremlins:turn') || 0; } catch (e) {}
    function turnSave(n) { if (n <= turnN) return; turnN = n; try { localStorage.setItem('angry-kremlins:turn', n); } catch (e) {} }
    function turnTick(g, aim) {
      var on = port && aim && !api.dragging && !api.watching && !api.looking && matchMedia('(pointer: coarse)').matches && g.shotsUsed === (curLevel === 0 ? 1 : 0) && (turnN < 4 || (turnN === 4 && turnLv === curLevel));
      if (on && turnLv !== curLevel) { turnLv = curLevel; turnSave(turnN + 1); }
      $('turn').classList.toggle('on', on && turnLv === curLevel);
    }
    function deckTick(g, q, now) {
      layoutDeck(); callTick(now);
      var L = live(g).length, tot = Math.max(L, (api.game.level.targets || []).length), aim = g.state === 'aim' && !g.air, dr = curLevel > 0 && !api.watching && g.airReady();
      if (dr !== droneOn) { droneOn = dr; document.body.classList.toggle('droneOk', dr); if (dr) audio.play('ui:pop', 0.8); if (dr && !droneSeen) hint(T('Droon ootab! Vajuta nuppu. Igal tasemel tuleb ta ühe korra.')); }
      document.querySelectorAll('.left').forEach(function (e) { var tx = L + '/' + tot; if (e.textContent !== tx) e.textContent = tx; });
      document.querySelectorAll('.watchB:not(.droneB)').forEach(function (e) { e.disabled = !aim; });
      document.body.classList.toggle('aiming', aim && !api.watching && !api.looking); turnTick(g, aim);
      var qk = q.join();
      if (qk !== deckQ) {
        deckQ = qk; var n = $('dNow'); n.removeAttribute('style'); $('dName').textContent = q.length ? T(CHAR_TIPS[q[0]][0]) : ''; if (q.length) ballIcon(n, q[0], 44);
        $('dNext').innerHTML = ''; q.slice(1, 5).forEach(function (t) { var i = document.createElement('i'); ballIcon(i, t, 26); $('dNext').appendChild(i); });
        tipAt = 0;
      }
      if (aim && now - tipAt > 900 && !api.dragging) { tipAt = now; adv = advice(); }
      var cur = g.current, ab = g.state === 'fly' && cur && !cur.used && api.game.cfg.projectiles[cur.type].ability,
        tx = g.air ? (g.air.ph === 'in' ? T(AIR_TIP) : '') : aim && (api.sky().vin || { ph: 3 }).ph < 3 ? T('Vastase vineerdroon! Lase see kuuliga alla.') : droneOn && !droneSeen ? T('Droon ootab! Vajuta nuppu. Igal tasemel tuleb ta ühe korra.') : ab ? abilityHint(ab) : !aim ? '' : curLevel === 0 && !g.shotsUsed && !api.watching && hintTxt ? hintTxt : adv ? adv.t : '';
      if ($('dTip').textContent !== tx) $('dTip').textContent = tx;
      // foto uueneb iga sihtimise alguses ja veel kord, kui ehitis on rahunenud (laadimisel ka pärast piltide saabumist)
      if (document.body.classList.contains('hasPhoto') && aim) {
        var sk = curLevel + ':' + g.shotsUsed + ':' + lay + ':' + L; if (sk !== snapKey) { snapKey = sk; snaps = [now, now + 900].concat(g.shotsUsed ? [] : [now + 2500]); }
        if (snaps.length && now >= snaps[0] && !api.dragging && !api.watching) { snaps.shift(); if (!api.photo($('photoC'))) snapKey = ''; }
      }
    }
    var AIR_TIP = 'Puuduta, kui droon on vastase kohal: last kukub alla.', droneOn = false, droneSeen = seenTips().indexOf('used:drone') >= 0;
    function callDrone() {
      if (curLevel === 0 || !api.callAir()) return; droneSeen = true; var u = seenTips(); if (u.indexOf('used:drone') < 0) { u.push('used:drone'); try { localStorage.setItem('angry-kremlins:seen', JSON.stringify(u)); } catch (e) {} }
      hint(T(AIR_TIP)); report('drone', { level: curLevel + 1 });
    }
    function play(i) { api.loadLevel(i); show(null); }

    /* Lõpukaart või finaal tuleb viitega. Uus tase või menüü tühistab selle; paus lükkab edasi, kuni mängija jätkab. */
    var endT = 0, endP = null;
    function endArm(ms) { clearTimeout(endT); endT = setTimeout(endFire, ms); }
    function endDrop() { clearTimeout(endT); endT = 0; endP = null; }
    function endFire() {
      var p = endP; if (!p) return; if (!api || api.game.state !== (p.won ? 'won' : 'lost') || curLevel !== p.lv) { endDrop(); return; }
      if (document.querySelector('.screen.on')) return;   // paus on lahti: show(null) käivitab uuesti
      endDrop(); if (p.won && p.lv >= BASE_LEVELS.length - 1) { lastWin = p.d; finale(); } else endScreen(p.won, p.d);
    }
    function onEvent(type, d) {
      if (type === 'load') { endDrop(); callEnd(); callPend = true; playAt = performance.now(); if (d.level !== curLevel) lossRow = 0; }
      if (type === 'won') lossRow = 0; if (type === 'lost') lossRow++;
      (window.__ev = window.__ev || []).push(type);
      if (type === 'load') {
        curLevel = d.level; if (curLevel >= BASE_LEVELS.length - 1) setTimeout(function () { if (window.SlingFinale) finPre(); else finLoad(finPre); }, 2500);
        $('lvlName').textContent = (d.level + 1) + '. ' + T(d.name);
        hint(d.level === 0 ? matchMedia('(pointer: coarse)').matches ? T('Pane sõrm ekraanile, tõmba taha ja lase lahti. Mida rohkem tõmbad, seda kaugemale kuul lendab.') : T('Tõmba kuuli taha ja lase lahti. Punktid näitavad lennuteed.') : d.level < 4 && matchMedia('(pointer: fine)').matches && innerWidth > 700 ? T('Keri hiireratast ja lohista, et vastaseid lähemalt vaadata.') : '', d.level === 0 ? 'aim' : d.level < 4 ? 'vaade' : null);
        if (api) api.tutor(d.level === 0 && (!stats.shots || tutAgain));   // algõpetus: esimesel tasemel, kuni esimese viseteni
        startPending = d.name;   // loetakse alustatuks alles siis, kui mängija taseme ette võtab (show(null))
      }
      if (type === 'freeview') hint('');
      if (type === 'vineer') hint(T('Vastase vineerdroon! Lase see kuuliga alla.'), 'vineer');
      if (type === 'drop') hint('');
      if (type === 'watch') { document.body.classList.toggle('watch', d.on); if (api) api.highlight(d.on && adv ? adv.at : null); }
      if (type === 'load') { snapKey = ''; tipAt = 0; adv = null; document.body.classList.remove('watch'); }
      if (type === 'launch') { if (tutAgain && curLevel === 0) { tutAgain = false; try { localStorage.removeItem('angry-kremlins:tut'); } catch (e) {} } hint(''); if (api) api.tutor(false); stats.shots++; saveStats(); report('shot', { level: curLevel + 1, type: d.type }); }
      if (type === 'ready' && api.game.cfg.projectiles[d.type].ability) hint(abilityHint(api.game.cfg.projectiles[d.type].ability), 'ab:' + d.type);
      if (type === 'ability') { var ut = 'used:' + (api.game.current ? api.game.current.type : ''), us = seenTips(); if (us.indexOf(ut) < 0) { us.push(ut); try { localStorage.setItem('angry-kremlins:seen', JSON.stringify(us)); } catch (e) {} } api.tapHint(newAbilities()); }
      if (type === 'ability') { hint(''); stats.abilities++; saveStats(); report('ability', { level: curLevel + 1, ability: d.ability }); }
      if (type === 'won' || type === 'lost') {
        var won = type === 'won', L = lv(curLevel);
        if (won) { stats.wins++; L.wins++; L.best = Math.max(L.best, d.score); } else { stats.losses++; L.losses++; }
        saveStats(); report(won ? 'win' : 'loss', { level: curLevel + 1, score: d.score, stars: d.stars || 0 });
        endP = { won: won, d: d, lv: curLevel }; endArm(won && curLevel >= BASE_LEVELS.length - 1 ? 2300 : 1700);   // enne kaarti suumib kaamera välja kogu maailmale
      }
    }
    function abilityHint(a) { return a === 'bomb' ? T('Plahvatab ise pärast tabamust. Puuduta ainult siis, kui pomm on vastase kõrval.') : T('Puuduta lennu ajal: {a}', { a: abilityName(a) }); }
    function abilityName(a) { return { split: 'jaguneb kolmeks', boost: 'kiirendab', egg: 'muneb', bomb: 'plahvatab', bonk: 'kogub löögijõudu' }[a] ? T({ split: 'jaguneb kolmeks', boost: 'kiirendab', egg: 'muneb', bomb: 'plahvatab', bonk: 'kogub löögijõudu' }[a]) : a; }

    function row(dt, dd) { var d = document.createElement('div'); d.innerHTML = '<dt></dt><dd></dd>'; d.firstChild.textContent = dt; d.lastChild.textContent = dd; return d; }
    function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0'); }

    var newsT = [], newsN = -1; try { newsN = (+localStorage.getItem('angry-kremlins:nali') || 0) - 1; } catch (e) {}
    function newsStop() { newsT.forEach(clearTimeout); newsT = []; }
    function newsReport(el, R) {   // neli rida on üksteise peal, nii et kaardi kõrgus ei muutu
      el.className = 'news aru'; el.textContent = ''; var L = R.map(function (t, i) { var r = document.createElement('span'), b = document.createElement('b'); b.textContent = T(RANKS[i]) + ':'; r.appendChild(b); r.appendChild(document.createTextNode(' ' + T(t))); if (i === 3) r.className = 'tele'; el.appendChild(r); return r; });
      L[0].classList.add('on'); [1, 2, 3].forEach(function (i) { newsT.push(setTimeout(function () { if (!$('end').classList.contains('on')) return; L[i - 1].classList.add('ara'); L[i - 1].classList.remove('on'); L[i].classList.add('on'); audio.play(i === 3 ? 'ui:main' : 'ui:pop', i === 3 ? 0.6 : 0.35); }, 700 + i * 1550)); });
    }
    function newsCensored(el, txt) {
      var m = /^(.*?)\[\[(.*?)\]\](.*)$/.exec(T(txt)); el.className = 'news'; if (!m) { el.textContent = T(txt); return; }
      var c = document.createElement('span'); c.className = 'tsens'; c.textContent = m[2]; var kate = document.createElement('i'); kate.textContent = T('TSENSEERITUD'); kate.setAttribute('aria-hidden', 'true'); c.appendChild(kate); c.tabIndex = 0; c.setAttribute('role', 'button'); c.setAttribute('aria-label', T('Tsenseeritud. Puuduta ja vaata.')); el.textContent = m[1]; el.appendChild(c); el.appendChild(document.createTextNode(m[3]));
      function open(e) { if (c.classList.contains('lahti')) return; if (e) { e.preventDefault(); e.stopPropagation(); } c.classList.add('lahti'); c.removeAttribute('role'); c.removeAttribute('aria-label'); c.tabIndex = -1; audio.play('ui:pop', 0.7); }
      c.onclick = open; c.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') open(e); };
      newsT.push(setTimeout(function () { if ($('end').classList.contains('on')) open(); }, 2600));   // nali jõuab kohale ka siis, kui keegi ei puuduta
    }
    function endNews(won, d, hl, own) {
      newsStop(); var U = window.SlingJutt && window.SlingJutt.uudised; if (U && !own) hl = hl.concat(U[api.game.airUsed ? 'drone' : won ? 'won' : 'lost'], FEST ? window.SlingJutt.pidu.uudised : []);
      var el = $('endN'); el.className = 'news'; if (set.quips === 'ei') { el.textContent = ''; return; }
      if (won && !own && window.SlingJutt && api.game.shotsUsed === 1 && !api.game.airUsed) {   // teine, viies, kaheksas jne ühe kuuli võit: muidu varjaks see teised uudisenaljad
        var u1 = 0; try { u1 = +localStorage.getItem('angry-kremlins:uks') || 0; localStorage.setItem('angry-kremlins:uks', u1 + 1); } catch (e) {} if (u1 % 3 === 1) { el.textContent = T(window.SlingJutt.uks[(u1 - 1) / 3 % 2]); return; }
      }
      if (won && !own) {
        newsN++; try { localStorage.setItem('angry-kremlins:nali', newsN + 1); } catch (e) {}
        var k = Math.floor(newsN / 3);
        if (newsN % 3 === 0) { var L = (U ? U.aruanded : []).concat(REPORTS); if (BASE_LEVELS[curLevel].shots.indexOf('boost') < 0) L.pop(); return newsReport(el, L[k % L.length]); }   // flamingo aruanne ainult seal, kus flamingo lendas
        if (newsN % 3 === 1) { var C = (U ? U.tsensuur : []).concat(CENSORED); return newsCensored(el, C[k % C.length]); }
      }
      el.textContent = T(hl[(stats.wins + stats.losses) % hl.length]);
    }
    function endScreen(won, d) {
      var st = api.getState(), last = st.level >= BASE_LEVELS.length - 1, t = st.tally, c = api.game.cfg;
      $('endT').textContent = won ? (set.winText === SETTINGS[2].def ? T(set.winText) : set.winText) : T('Kuulid said otsa');
      var LN = BASE_LEVELS[curLevel].news, hl = (LN && LN[won ? 'won' : 'lost']) || HEADLINES[won ? 'won' : 'lost']; if (api.game.airUsed) hl = HEADLINES.drone;   // tasemel võib olla oma pealkiri
      endNews(won, d, hl, !!LN);
      $('endS').textContent = T('{n} punkti', { n: fmt(d.score) }) + (won && st.best[st.level] > d.stars ? ' (' + T('parim {n} ★', { n: st.best[st.level] }) + ')' : '');
      var tl = $('tally'); tl.innerHTML = '';
      tl.appendChild(row(T('Vastased'), t.targets + ' × ' + fmt(c.scoreTarget)));
      var mats = [['glass', 'klaas'], ['wood', 'puit'], ['stone', 'kivi'], ['tnt', 'lõhkekast'], ['tv', 'teler'], ['cage', 'puur'], ['sign', 'silt'], ['facade', 'maalitud müür'], ['concrete', 'betoon'], ['brick', 'tellis'], ['wire', 'okastraat'], ['speaker', 'valjuhääldi'], ['barrel', 'tünn'], ['fuel', 'gaasiballoon'], ['fence', 'elektriaed']].filter(function (m) { return t.blocks[m[0]]; }).map(function (m) { return T(m[1]) + ' ' + t.blocks[m[0]]; });
      if (mats.length) tl.appendChild(row(T('Plokid'), mats.join(', ') + ' = ' + fmt(t.blockPts)));
      if (t.comboPts) tl.appendChild(row(T('Kombo'), '+' + fmt(t.comboPts) + ' (' + T('pikim ahel {n}', { n: t.bestCombo }) + ')'));
      if (t.drone) tl.appendChild(row(T('Alla lastud droon'), '+' + fmt(t.drone)));
      var FN = api.game.fun; if (FN && FN.got) tl.appendChild(row(T('Lõhutud lõbu pärast'), FN.got + ' / ' + FN.total + (FN.got === FN.total ? ' ★' : '')));
      if (won && t.shotsLeft) tl.appendChild(row(T('Kuulid alles'), t.shotsLeft + ' × ' + fmt(c.scoreShotLeft)));
      if (won) tl.appendChild(row(T('Remondiraha'), T('eraldati {a} mln, kohale jõudis {b} rubla', { a: Math.max(3, Math.round(d.score / 1000)), b: 3 + d.score % 89 })));   // satiir: ülejäänu kadus teel
      if (won && st.starTh) tl.appendChild(row(T('Tähed'), '★★ ' + fmt(st.starTh[1]) + ', ★★★ ' + fmt(st.starTh[2])));
      var h = '', alive = api.game.targets.filter(function (x) { return !x.sl.dead; }).length;
      if (!won) h = KEY_HINTS[curLevel] ? T(KEY_HINTS[curLevel]) : T('Vastaseid jäi alles: {n}. Sihi poste, mis ehitist üleval hoiavad, siis kukub kõik kokku.', { n: alive });
      else if ((d.stars || 0) < 3 && st.starTh) h = T(((d.stars || 0) < 2 ? 'Teiseks' : 'Kolmandaks') + ' täheks on puudu {n} punkti. Iga alles jäänud kuul annab {m}.', { n: fmt(Math.max(0, st.starTh[(d.stars || 0) < 2 ? 1 : 2] - d.score)), m: fmt(c.scoreShotLeft) });
      $('endH').textContent = h;
      var spans = $('endStars').children;
      for (var i = 0; i < 3; i++) spans[i].classList.remove('got');
      $('endStars').style.display = won ? 'block' : 'none';
      if (won) for (var k = 0; k < (d.stars || 0); k++) (function (k) { setTimeout(function () { spans[k].classList.add('got'); audio.play('star', 0.8); }, 250 + k * 300); })(k);
      $('nextB').style.display = won && !last ? '' : 'none'; $('nextB').textContent = T('Järgmine');
      $('againB').className = won && !last ? '' : 'main'; $('giveE').style.display = won ? '' : 'none';
      show('end');
    }

    /* ---------- seadete aken ---------- */
    var setTimer = 0;
    function buildSettings() {
      var box = $('setFields'); box.innerHTML = '';
      SETTINGS.forEach(function (f) {
        var lab = document.createElement('label'), cap = document.createElement('span'), inp;
        cap.textContent = T(f.label); lab.appendChild(cap);
        if (f.type === 'select') {
          inp = document.createElement('select');
          f.options.forEach(function (o) { var op = document.createElement('option'); op.value = o[0]; op.textContent = T(o[1]); if (o[0] === set[f.key]) op.selected = true; inp.appendChild(op); });
        } else {
          inp = document.createElement('input');
          if (f.type === 'range') { inp.type = 'range'; inp.min = f.min; inp.max = f.max; inp.step = f.step; var out = document.createElement('b'); out.textContent = set[f.key]; cap.appendChild(document.createTextNode(' ')); cap.appendChild(out); inp.oninput = function () { out.textContent = inp.value; }; }
          else { inp.type = 'text'; inp.maxLength = f.max; }
          inp.value = f.type === 'text' && set[f.key] === f.def ? T(f.def) : set[f.key];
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
      applyTexts(); audio.music(set.music !== 'ei'); audio.voices(set.voices !== 'ei');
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
      sum.appendChild(row(T('Tasemeid alustatud'), fmt(stats.starts)));
      sum.appendChild(row(T('Läbitud / kaotatud'), stats.wins + ' / ' + stats.losses + (ended ? ' (' + T('{p}% läbitud', { p: Math.round(stats.wins / ended * 100) }) + ')' : '')));
      sum.appendChild(row(T('Viskeid'), fmt(stats.shots) + (stats.abilities ? ', ' + T('oskusi kasutatud {n}', { n: stats.abilities }) : '')));
      sum.appendChild(row(T('Mänguaeg'), min < 1 ? T('alla minuti') : T('{n} min', { n: min })));
      sum.appendChild(row(T('Tähti'), stars + ' / ' + BASE_LEVELS.length * 3));
      t.innerHTML = '<thead><tr><th>' + [T('Tase'), T('Alustatud'), T('Läbitud'), T('Parim')].join('</th><th>') + '</th></tr></thead>';
      var tb = document.createElement('tbody');
      BASE_LEVELS.forEach(function (l, i) {
        var s = stats.lv[i] || { starts: 0, wins: 0, best: 0 }, tr = document.createElement('tr');
        [(i + 1) + '. ' + T(l.name), s.starts, s.wins, s.best ? fmt(s.best) : ''].forEach(function (v) { var td = document.createElement('td'); td.textContent = v; tr.appendChild(td); });
        tb.appendChild(tr);
      });
      t.appendChild(tb);
    }

    /* ---------- nupud ---------- */
    // klõps kõigile nuppudele ühest kohast: suur punane nupp kõlab madalamalt
    document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('button'); if (!b || b.disabled) return; audio.unlock(); audio.play(b.classList.contains('main') ? 'ui:main' : 'ui', 1); }, true);
    setTimeout(function () { ['tasemed', 'tasemed-lai'].forEach(function (n) { new Image().src = BASE + 'img/' + n + '.webp'; }); }, 2500);   // menüü pildid valmis enne, kui mängija nupule vajutab
    $('startB').onclick = function () { audio.unlock(); buildSelect(); show('select'); };
    $('backTitle').onclick = function () { show('title'); };
    $('pauseB').onclick = function () { show('pause'); };
    $('resumeB').onclick = function () { show(null); };
    $('tutB').onclick = function () { tipQ = []; curTip = null; show(null); showTips(true); if (curLevel === 0) api.tutor(true); };
    $('setTut').onclick = function () { try { localStorage.removeItem('angry-kremlins:seen'); localStorage.setItem('angry-kremlins:tut', '1'); } catch (e) {} tutAgain = true; hintShown = {}; if (set.tips === 'ei') { set.tips = 'jah'; buildSettings(); applySettings(); } if (curLevel === 0) api.tutor(true); $('setMsg').textContent = T('Õpetust näidatakse mängides uuesti. Tähed jäävad alles.'); };
    $('restartB').onclick = $('againB').onclick = function () { api.reset(); show(null); };
    $('toSelect1').onclick = $('toSelect2').onclick = function () { buildSelect(); show('select'); };
    $('call').onclick = callEnd;
    $('nextB').onclick = function () { api.next(); show(null); };
    $('finC').onclick = function () { if (fin) fin.skip(); };
    $('finAgain').onclick = finale; $('finOk').onclick = function () { buildSelect(); show('select'); };
    $('setB').onclick = function () { buildSettings(); $('setMsg').textContent = ''; show('settings'); };
    $('setDone').onclick = function () { show('title'); };
    $('setReset').onclick = function () { set = readSettings(''); buildSettings(); applySettings(); $('setMsg').textContent = T('Algsed seaded taastatud.'); };
    $('setCopy').onclick = function () {
      var u = shareUrl();
      (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function () { $('setMsg').textContent = T('Link kopeeritud.'); }, function () { $('setMsg').textContent = u; });
    };
    $('statB').onclick = function () { buildStats(); statAsk(false); show('stats'); };
    $('statDone').onclick = function () { show('title'); };
    if (POST) $('aboutB').onclick = function () { $('aboutMsg').textContent = ''; show('about'); }; $('aboutDone').onclick = function () { show('title'); };
    $('postCopy').onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(POST) : Promise.reject()).then(function () { $('aboutMsg').textContent = T('Aadress kopeeritud.'); }, function () { $('aboutMsg').textContent = POST; }); };
    // annetusnupp: kui mängija fondi lehelt tagasi tuleb, toob droon paki ülevalt uuesti kohale
    var gone = null; document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a.give'); if (a) gone = a; });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden || !gone) return; var a = gone, b = a.querySelector('b'); gone = null; b.textContent = T('Aitäh!'); a.classList.remove('tuli'); void a.offsetWidth; a.classList.add('tuli');
      setTimeout(function () { b.textContent = T('Toeta Ukraina armeed'); a.classList.remove('tuli'); }, 5000);
    });
    var rstT = 0;
    function statAsk(on, msg) { clearTimeout(rstT); $('statReset').textContent = T(on ? 'Jah, nulli' : 'Nulli'); $('statReset').dataset.ask = on ? '1' : ''; $('statMsg').textContent = msg ? T(msg) : ''; if (on) rstT = setTimeout(function () { statAsk(false); }, 6000); }
    $('statReset').onclick = function () {
      if (!this.dataset.ask) { statAsk(true, 'Kas nullida statistika ja tutvustused? Teenitud tähed jäävad alles.'); return; }
      stats = blankStats(); saveStats(); buildStats(); try { localStorage.removeItem('angry-kremlins:seen'); } catch (e) {} statAsk(false, 'Nullitud. Tähed on alles.');
    };
    $('tipB').onclick = function () { nextTip(); };
    function muteLabel() { var m = audio.isMuted(); $('muteB').textContent = m ? '🔇' : '🔊'; $('muteB2').textContent = T(m ? 'Heli sisse' : 'Heli välja'); }
    $('muteB').onclick = $('muteB2').onclick = function () { audio.unlock(); audio.setMuted(!audio.isMuted()); muteLabel(); };
    muteLabel();
    // keelevalik: salvestatakse brauserisse ja leht laaditakse uuesti (lingi lang= eemaldatakse, muidu kaaluks see üle)
    (function () {
      var I = window.SlingI18n, box = $('langs'); if (!I) return;
      var short = { et: 'EST', en: 'ENG', ru: 'РУС', uk: 'УКР' };
      ['et', 'en', 'uk', 'ru'].forEach(function (l) {
        var b = document.createElement('button'); b.textContent = short[l]; b.title = I.names[l]; b.setAttribute('lang', l);
        if (l === I.lang) b.className = 'on';
        b.onclick = function () { if (l === I.lang) return; I.set(l); var u = new URL(location.href); u.searchParams.delete('lang'); location.replace(u.toString()); };
        box.appendChild(b);
      });
    })();

    ['droneH', 'droneD'].forEach(function (id) { $(id).onclick = function () { audio.unlock(); callDrone(); }; });
    if (TEST) { var wb = document.createElement('button'); wb.id = 'testWin'; wb.textContent = 'Võida'; wb.onclick = function () { if (curTip) { tipQ = []; nextTip(); } api.winNow(); }; document.body.appendChild(wb); }
    ['watchH', 'watchD', 'photo'].forEach(function (id) { $(id).onclick = function () { api.watch(!api.watching); }; });
    document.addEventListener('keydown', function (e) {
      if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
      if (e.key === 'Escape' && api.viewBack()) return;
      if (e.key === 'Escape' || e.key === 'p') { if ($('pause').classList.contains('on')) show(null); else if ($('hud').style.display === 'flex') show('pause'); }
      if (e.key === 'v' && $('hud').style.display === 'flex') api.watch(!api.watching);
      if (TEST && e.key === 'w' && $('hud').style.display === 'flex') $('testWin').click();
      if (e.key === 'd' && $('hud').style.display === 'flex') callDrone();
      if (e.key === 'r' && $('hud').style.display === 'flex') $('restartB').click();   // sama tee mis nupul: läheb statistikasse
    });
    document.addEventListener('visibilitychange', function () { if (document.hidden && $('hud').style.display === 'flex') show('pause'); audio.hidden(document.hidden); });

    var hudQ = null;
    setInterval(function () {
      if ($('hud').style.display !== 'flex' || document.hidden) return;
      var s = api.getState();
      // järjekord: tegelaste pildid (esimene on ragulkas), muudetakse ainult siis, kui järjekord muutub
      var g = api.game, q = (s.state === 'aim' && g.current ? [g.current.type] : []).concat(g.queue), qk = q.join();
      if (qk !== hudQ) {
        hudQ = qk; var sh = $('shots'); sh.innerHTML = '';
        q.forEach(function (t, k) {
          var i = document.createElement('i'); i.className = k ? '' : 'now'; ballIcon(i, t, k ? 22 : 28);
          sh.appendChild(i);
        });
      }
      deckTick(g, q, performance.now());
      var n = s.starTh ? (s.score >= s.starTh[1]) + (s.score >= s.starTh[2]) : 0;   // läbitud tähepiirid (esimene täht tuleb võiduga)
      $('scoreN').textContent = fmt(s.score) + (n ? ' ' + '★'.repeat(n) : '');
      var bar = $('sbar'); bar.style.display = s.starTh ? '' : 'none';
      if (s.starTh) { bar.firstChild.style.width = Math.min(100, s.score / s.starTh[2] * 100) + '%'; bar.lastChild.style.left = (s.starTh[1] / s.starTh[2] * 100) + '%'; }
    }, 120);
    setInterval(function () { if ($('hud').style.display === 'flex' && !document.hidden) { stats.timeMs += 1000; saveStats(); } }, 1000);

    // Android ja iPad: Mängi avab päris täisekraani. iPhone'i brauserid seda ei luba, seal aitab lehe lisamine avakuvale.
    $('startB').addEventListener('click', function () {
      if (!matchMedia('(pointer: coarse)').matches) return;
      try { var de = (window.parent !== window ? window.parent.document : document).documentElement, r = de.requestFullscreen && de.requestFullscreen(); if (r && r.catch) r.catch(function () {}); } catch (e) {}
    });
    if (/iPhone/.test(navigator.userAgent) && !matchMedia('(display-mode: standalone)').matches && !navigator.standalone) document.querySelector('.rot').textContent = T('Pööra telefon külili. Täisekraani saad, kui lisad lehe avakuvale: Jaga, siis Lisa avakuvale.');
    applyTexts();
    mountGame(direct || 0);
    if (direct != null) show(null); else show('title');
  }
})();
