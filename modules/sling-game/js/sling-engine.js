/* Sling: ragulkamängu mootor (vanilla JS + Matter.js).
 * Tuum (createGame) ei vaja DOM-i ja on deterministlik: sama tase + samad visked = sama tulemus.
 * Vaade (mount) joonistab kanvasele ja tegeleb puute, kaamera ja efektidega.
 *
 * Sling.mount(el, opts) -> { reset, destroy, getState, loadLevel, next, launch, tick, game }
 * opts: { levels:[...], level:0, sprites:{}, onEvent:function(type, data){}, config:{}, auto:true,
 *         audio: SlingAudio.create(...), storageKey: 'nimi' (parimad tähed localStorage'isse),
 *         intro: true (taseme alguses näitab kaamera korra kindlust, puudutus jätab vahele) }
 * Pildid: '<liik>:<tüüp>' ja vigastatud olek '<liik>:<tüüp>:hurt' (kui hp alla 60%), nt 'target:basic:hurt'.
 * Tegelased (opts.characters, võti '<liik>:<tüüp>', nt 'target:basic' või 'projectile:bomb'):
 *   { sheet: 'pilt.webp', size: 128, anims: { idle: { row: 0, frames: 8, fps: 10 }, scared: {...}, ... } }
 *     spriteleht: iga olek on üks rida, kaadrid kõrvuti, igaüks size x size. Puuduv olek -> idle.
 *   { draw: function (ctx, info) {} }   oma joonistus (nt Spine). ctx on tegelase keskel, mõõt info.r.
 *     info = { state, t (sammud olekus), tension (0..1), look: {x, y} (ühikvektor), hp (0..1), r }
 *   Olekud: target: idle, scared, hit, hurt, ko.  projectile: idle, aim, fly, hit, dizzy.
 *   Ilma seadeta joonistab mootor lihtsa näo, mis näitab samu olekuid.
 * Plokkide kunst (opts.materialArt): { glass: { tex, frame, cracks: [1, 2, 3], shards }, wood: {...}, stone: {...} }
 *   tex: korduv tekstuur (256 px = 128 maailma pikslit), frame: 9-slice raam (servad frameSrc px, joonistatakse frameW laiusena),
 *   cracks: praod 75%, 50% ja 25% elu juures. Puudub midagi: joonistatakse värviga nagu enne.
 */
(function (root) {
  'use strict';
  var M = root.Matter || (typeof require !== 'undefined' ? require('matter-js') : null);
  if (!M) throw new Error('Sling: Matter.js puudub');

  // tegelaste kihtanimatsioon laetakse mootori kõrvalt; kuni seda pole, joonistab ball() spritelehe
  // rigWait: spritelehtede laadimine ootab, kuni rig on kohal (rigiga tegelase vana lehte pole vaja)
  var rigLoaded = !!root.SlingRig, rigWait = [];
  function rigDone() { rigLoaded = true; rigWait.splice(0).forEach(function (f) { f(); }); }
  if (root.document && document.currentScript && /sling-engine\.js/.test(document.currentScript.src)) {
    var rigJs = document.createElement('script'); rigJs.src = document.currentScript.src.replace('sling-engine.js', 'sling-rig.js');
    rigJs.onload = rigJs.onerror = rigDone; document.head.appendChild(rigJs);
  } else rigLoaded = true;

  var W = 1600, H = 900, GROUND_Y = 820, DT = 1000 / 60;
  // Kokkupõrke kategooriad: 1 maa ja liikumatud, 2 killud, 4 liikuvad kehad. Tahked killud on samuti kategoorias 4.
  var DYN = { category: 4, mask: 1 | 2 | 4 | 8 | 16, group: 0 };
  // Kuulid eraldi kategoorias, et puurid saaksid neid läbi lasta (puur pidurdab, aga ei peata)
  var PROJ = { category: 8, mask: 1 | 4 | 8, group: 0 };
  var CAGE = { category: 16, mask: 1 | 4 | 16, group: 0 };

  // drooni last (mõõdud nagu pildil art/drone/cut.py): splat = läheb esimesest puutest puruks, R/dmg/push = lööklaine
  var CARGO = {
    arbuus: { w: 62, h: 52, r: 27, density: 0.004, splat: true, R: 130, dmg: 48, push: 9 }, purk: { w: 46, h: 69, density: 0.004, splat: true, R: 115, dmg: 62, push: 7 },
    masin: { w: 60, h: 74, density: 0.0045, R: 80, dmg: 18, push: 4 }, pott: { w: 56, h: 72, density: 0.0048, R: 80, dmg: 18, push: 4 }
  };
  var DEFAULTS = {
    slingX: 260, slingH: 150,      // ragulka asukoht ja kõrgus maast
    maxPull: 150, power: 0.125,    // tõmbe pikkus (px) ja kiirus tõmbe px kohta
    gravity: 0.7,                  // kuuli raskus lennul (kuni esimese puuteni): loetav kaar ja sihtimine
    airFriction: 0.001,            // plokkide ja vaenlaste õhutakistus (Matteri vaikimisi 0.01 pidurdab kukkumist ja ümberkukkumist umbes 2,5 korda)
    worldGravity: 0.98,            // kõige muu raskus: mastaabis ~100 px = 1 m on see päris 9,8 m/s². Tornid kukuvad õige kiirusega
    substeps: 3,                   // füüsika alamsammud kaadris, et kiire kuul seinast läbi ei läheks
    damageK: 0.6, damageFloor: 4,  // kahju = löögi kiirus * teise keha mass * K - floor
    minImpact: 3, graceSteps: 60,
    // Punktid: plokk materjali järgi, vaenlane, iga alles jäänud kuul. Kombo: purunemised kuni comboWindow
    // sammu järjest tõstavad kordajat comboStep võrra (x1, x1.25, x1.5 ...).
    scoreMat: { glass: 100, wood: 300, stone: 500, tnt: 200, tv: 400, cage: 300, sign: 50, facade: 150, concrete: 600, brick: 400, wire: 100, speaker: 500, barrel: 250, fuel: 450, fence: 200 }, scoreTarget: 5000, scoreShotLeft: 5000,
    comboWindow: 90, comboStep: 0.25, comboMax: 2,   // kombo kehtib ainult plokkidele, kordaja kuni 2
    foeOrder: null, foeTough: null,   // foeTough: sitke sihtmärk (kindral)
                  // tegelased sihtmärkidele (who), kui tasemel pole: kõrgeim saab esimese, järgmised kordamööda
    aimDots: 12,                   // sihtimisjoone täppe (0 = ilma sihtimisjooneta)
    pierce: { glass: 0.75 },       // läbimurre: kui palju kuul kiirusest alles hoiab, kui purustab ploki. Puit ja kivi peatavad kuuli (nendega kukkus andestavus 0%-le)
    blastMassExp: 0.5,             // plahvatuse tõuge ~ (mass)^-exp: 1 = füüsikaliselt täpne, 0.5 = kivi liigub siiski märgatavalt, 0 = mass ei loe   // läbimurre: kui palju kuul kiirusest alles hoiab, kui purustab ploki
    rollBlock: 0.012,              // rahn veereb tasasel maal kaugemale kui pead ja kuulid
    rollPower: 3, rollKeep: 0.7,   // hoos rahn: löögi jõu kordaja ja osa hoost, mis jääb alles, kui see läks plokist või vastasest läbi
    bossLeash: 140,                // nii kaugele oma algkohast võib boss paremale veereda
    edgeX0: 1420, edgeX1: 1560,   // parema serva lumi: siit algab pidurdus, siin on vastane kindlasti seisma jäänud
    hangKick: 0.75, hangMin: 9, hangMax: 15, hangPower: 5, hangKeep: 0.94,   // rippuv kivi: kuuli kiirusest kivile (vähemalt, kõige rohkem), löögi jõu kordaja ja osa hoost, mis jääb pärast purustamist
    rollGain: 1.032, rollMax: 17,  // rahn nõlval alla: hoog kasvab sammus nii palju, kuni kiiruseni rollMax
    rollResist: 0.1,               // ringide veeremistakistus pinnaga kokku puutudes (pöörlemise pidurdus sammus)
    debrisLife: 150, debrisMax: 40,  // killud: eluiga sammudes ja korraga maksimaalselt
    debrisDensity: 0.05,
    bounceMin: 4, bombCover: { stone: 0.55, concrete: 0.45, brick: 0.65 },          // põrge alles üle 4 px/samm kukkudes (virnad ei vibreeri); materjali bounce on osa kukkumiskiirusest (puit 0.28 ehk umbes 8% kõrgusest)           // killu tihedus materjali omast (kerged killud ei too mängu kaost)
    debrisSolid: true,            // true: killud lükkavad plokke (rohkem kaost, andestavus langes 46..67% -> 8..46%). false: ainult maa, liikumatud ja teised killud
    texScale: 0.5, frameSrc: 12, frameW: 5,   // plokkide kunst: tekstuuri suurus, raami serv pildil ja maailmas
    minScale: 0.27,                // väikseim suum (sihtmärk vähemalt ~14 px), muidu mahub kogu tase ekraanile
    aimFinger: 0.32,               // täistõmme = see osa ekraani lühemast küljest (110..170 px), ühtlane täpsus igas suuruses
    // Tempo (sammud, 60 = 1 s): lend lõpeb, kui kuul on millelegi pihta läinud ja peaaegu seisab,
    // või hiljemalt flyMax pärast. Settimine lõpeb, kui miski ei liigu, või hiljemalt settleMax pärast.
    flyMax: 360, afterHitMax: 150, restSpeed: 1.0, settleMax: 180, settleSpeed: 0.5,
    materials: {
      // shards: killud [laiuse osa, kõrguse osa, mitu] purunemisel
      // grain: tekstuuri süü (vertikaalne pildil) käib piki ploki pikka külge
      wood:  { density: 0.0012, hp: 50,  friction: 0.8, restitution: 0.15, bounce: 0.28, shards: [1, 0.34, 3], grain: true, color: '#c08a4a', edge: '#8a5a26' },
      glass: { density: 0.0010, hp: 12,  friction: 0.4, restitution: 0.1, shards: [0.25, 0.5, 6], color: '#a9dcef', edge: '#5fa9c4' },
      stone: { density: 0.0030, hp: 135, friction: 0.9, restitution: 0.04, shards: [0.5, 0.5, 4], color: '#9a9fa6', edge: '#666b72' },
      fixed: { fixed: true, friction: 0.9, color: '#5b5f66', edge: '#3d4046' },
      // lõhkekast: nõrk, purunedes plahvatab (blast: raadius, kahju, tõuge; delay sammu, et ahel oleks näha)
      tnt:   { density: 0.0011, hp: 18, friction: 0.8, restitution: 0.1, shards: [0.5, 0.5, 4], color: '#b8442e', edge: '#6e2416',
               blast: { r: 165, dmg: 140, push: 15, delay: 8 } },
      // teler: ekraan puruneb kergesti. Töötav teler saadab nõrga kaitselaine: vaenlased raadiuses saavad vähem kahju
      // (shield = kahju kordaja) ja lendav kuul saab väikese tõuke telerist eemale (push px/samm, kahaneb kaugusega)
      tv:    { density: 0.0014, hp: 16, friction: 0.6, restitution: 0.1, shards: [0.5, 0.5, 4], sprite: true, color: '#3b3f46', edge: '#1f2226',
               tv: { r: 230, shield: 0.55, push: 0.045, period: 80 } },
      // puur: kuul lendab läbi, aga kaotab kiirust (keep = alles jääv osa, raske kuul kaotab vähem). Puur saab kahju ja puruneb
      // Potjomkini papp: pildiga (opts.materialArt[mat].states/fallen). Silt: kuul lendab läbi, tekst plokilt (text).
      // Maalitud müür: näeb välja nagu tellis, aga on vineer, kaks tabamust ja pikali.
      sign:   { density: 0.0004, hp: 6, friction: 0.6, restitution: 0.05, sprite: true, cage: { keep: 0.9 }, color: '#d9b98a', edge: '#8a6a3c' },
      facade: { density: 0.0006, hp: 10, friction: 0.7, restitution: 0.05, sprite: true, color: '#c9553b', edge: '#7a2c1c' },
      // betoon (punker): kõige tugevam, ainult raske kuul ja plahvatus teevad sellele midagi
      concrete: { density: 0.0035, hp: 260, friction: 0.9, restitution: 0.02, shards: [0.5, 0.5, 4], tint: 'rgba(70,85,100,.35)', color: '#7d858d', edge: '#4b5157' },
      // kast (autori joonistus): sama füüsika kui puidul, puruneb laudadeks
      crate: { density: 0.0012, hp: 50, friction: 0.8, restitution: 0.15, bounce: 0.28, shards: [0.5, 0.5, 4], sprite: true, color: '#c08a4a', edge: '#8a5a26' },
      // tellis: kivi ja puidu vahel
      brick: { density: 0.0022, hp: 80, friction: 0.85, restitution: 0.04, shards: [0.5, 0.5, 4], color: '#b5523a', edge: '#6e2a1c' },
      // okastraat: kuul lendab läbi, aeglustub ja pöördub allapoole (turn radiaani), pomm ja seeme lähevad takistamata
      wire:  { density: 0.003, hp: 60, friction: 1, restitution: 0, cage: { keep: 0.6, turn: 0.35, exempt: ['bomb', 'split'] }, color: '#4a4f55', edge: '#2a2d31' },
      // valjuhääldi: propagandalaine lükkab lendavat kuuli eemale (tugevam kui teler, kilpi ei anna)
      speaker: { density: 0.0015, hp: 20, friction: 0.6, restitution: 0.05, shards: [0.5, 0.5, 4], color: '#5c6168', edge: '#2e3135',
                 tv: { r: 210, shield: null, push: 0.14, period: 50 } },
      // ainult lõbusad tükid (level.fun): matrjoška, lumememm sõdurikiivriga, rahakohver
      matr:   { density: 0.001, hp: 1, pic: true, color: '#c0302a', edge: '#5a1512' }, lumi: { density: 0.001, hp: 1, pic: true, color: '#eef5fb', edge: '#8fa9c4' }, kohver: { density: 0.001, hp: 1, pic: true, color: '#8a4f2c', edge: '#41210f' },
      // satiir: valimiskast (sedelitel on rist juba peal), Potjomkini maja (fassaadi taga majaT: vineer, pulk ja sõdur potiga) ja trollide laud
      valik: { density: 0.001, hp: 1, pic: true, color: '#8f979e', edge: '#3a4046' }, maja: { density: 0.001, hp: 1, pic: true, color: '#e3c25e', edge: '#6a4a22' }, majaT: { density: 0.001, hp: 1, pic: true, color: '#c09058', edge: '#5a3a1c' }, troll: { density: 0.001, hp: 1, pic: true, color: '#cfc4a8', edge: '#4a4236' },
      tel: { density: 0.001, hp: 1, pic: true, color: '#d9a92c', edge: '#6b4a08' }, kohvrid: { density: 0.001, hp: 1, pic: true, color: '#7a4124', edge: '#341a0c' }, taldrik: { density: 0.001, hp: 1, pic: true, color: '#cfd4d9', edge: '#5a6168' }, myyk: { density: 0.001, hp: 1, pic: true, color: '#a8713f', edge: '#4e2f16' }, leping: { density: 0.001, hp: 1, pic: true, color: '#d9a92c', edge: '#6b4a08' }, abi: { density: 0.001, hp: 1, pic: true, color: '#b98a4e', edge: '#5a3a1c' }, vabadus: { density: 0.001, hp: 1, pic: true, color: '#6fb393', edge: '#2c5a48' },
      // tünn: väike plahvatus, veereb kergelt; kütusetünn: suur plahvatus (uus element tasemel 25)
      barrel: { density: 0.0010, hp: 14, friction: 0.5, restitution: 0.2, shards: [0.5, 0.5, 4], color: '#c4452c', edge: '#6e2416',
                blast: { r: 120, dmg: 90, push: 11, delay: 6 } },
      fuel:   { density: 0.0010, hp: 22, friction: 0.5, restitution: 0.15, shards: [0.5, 0.5, 5], color: '#e0a21a', edge: '#6b4a08',
                blast: { r: 230, dmg: 190, push: 19, delay: 10 } },
      // elektriaed: kuul lendab läbi, aga kaotab suurema osa kiirusest; ainult raske kuul ja pomm lähevad peaaegu takistamata
      fence: { density: 0.0018, hp: 40, friction: 0.8, restitution: 0, cage: { keep: 0.3, exempt: ['heavy', 'bomb'] }, color: '#4a4f55', edge: '#2a2d31' },
      cage:  { frame: true, density: 0.0016, hp: 45, friction: 0.7, restitution: 0.05, shards: [1, 0.12, 5], cage: { keep: 0.5 }, sprite: true, color: '#6d737b', edge: '#3c4046' }
    },
    // Maastik (level.terrain): liikumatud kumerad hulknurgad, mulla ja muru värv
    terrainColor: '#6e4a33', terrainEdge: '#3f2b1f', grassColor: '#f3f8fc',   // talvine: tume muld, lumine serv
    projectiles: {
      // bonk: esimesel tabamusel lühike lööklaine (raadius, kahju, tõuge), raputab lähedasi plokke
      // NAFO: puudutus laeb löögijõu, järgmine tabamus teeb suure lööklaine (bonkBig); laadimata teeb väikese. robotSteps: robot puudutab kohe
      basic: { r: 26, density: 0.004, power: 1,   vs: { concrete: 0.5 }, color: '#d9483b', ability: 'bonk', robotSteps: [5], bonk: { r: 85, dmg: 10, push: 4 }, bonkBig: { r: 120, dmg: 26, push: 7 },
        bonkVs: { stone: 0.35, brick: 0.45, concrete: 0.2, wire: 0.3 } },   // lööklaine on kõva materjali vastu nõrk: kivi ja betoon vajavad spetsialisti
      // vs: kahju kordaja materjali järgi (kuul on tugev ühe ja nõrk teise vastu)
      heavy: { r: 34, density: 0.006, power: 1.3, vs: { stone: 2, wood: 1.1, glass: 0.9, concrete: 1.6, brick: 1.5 }, color: '#3b4a5a' },
      // Oskus käivitub lennu ajal puudutusega (useAbility).
      split: { r: 20, density: 0.004, power: 0.9, vs: { glass: 2.5, wood: 0.7, stone: 0.5, concrete: 0.3, brick: 0.6 }, color: '#e3a33b', ability: 'split', count: 3, spread: 7, dart: { k: 0.45, dens: 3.56, speed: 1.9, max: 31, steps: 600, k0: 0.3, ramp: 14 } },   // dart: koor puruneb, väike terav tuum sööstab otse edasi
      // flamingo: puudutusel muneb, muna kukub otse alla ja plahvatab esimesel puudutusel; tagasilöögist sööstab lind üles ja edasi
      boost: { r: 24, density: 0.005, power: 1.3, vs: { wood: 2, glass: 1, stone: 0.6, concrete: 0.4, brick: 0.8 }, color: '#e8c63a', ability: 'egg', boost: 1.6, minSpeed: 16, lift: 6,
        egg: { r: 13, density: 0.012, drop: 9, blastR: 95, blastDmg: 85, blastPush: 11 } },
      // blastPush: kiiruse muutus keskmise puitposti (mass ~3.5) jaoks; raskem lendab vähem, kergem rohkem (kuni 1.8x)
      bomb:  { r: 30, density: 0.005, power: 1, color: '#2b2b2b', ability: 'bomb', fuse: 45, blastR: 150, blastDmg: 130, blastPush: 16 }
    },
    targets: {
      basic: { r: 26, density: 0.001, hp: 15, color: '#8e5bd6' },
      tough: { r: 32, density: 0.0015, hp: 35, color: '#5b3aa3', maxHit: 0.55 },   // maxHit: üks tabamus võtab kõige rohkem 55% elust (alati vähemalt 2)
      // sõdur: 3/4 tavalisest, kukub ühest tabamusest
      soldier: { r: 20, density: 0.001, hp: 3, color: '#6b7b4a' },
      // boss: kolm elu. Elu kaotamisel on ta hetke puutumatu, propaganda ehitab tema ümber midagi juurde ja mängija saab kuuli lisaks.
      boss: { r: 32, density: 0.0016, hp: 26, lives: 3, maxHit: 0.65, color: '#7a2b2b' }
    },
    bossInv: 70,                  // samme puutumatust pärast elu kaotust
    bossRebuild: [                // mida propaganda ehitab pärast 1., 2. ja 3. elu kaotust (dx boss suhtes) ja milline kuul lisandub
      { shot: 'heavy', blocks: [{ dx: 74, w: 52, h: 40, mat: 'tv' }, { dx: -62, w: 24, h: 100, mat: 'wood' }] },
      { shot: 'bomb', blocks: [{ dx: -66, w: 30, h: 110, mat: 'concrete' }, { dx: 82, w: 60, h: 70, mat: 'speaker' }] },
      { shot: 'basic', blocks: [{ dx: -70, w: 44, h: 96, mat: 'facade' }, { dx: 70, w: 44, h: 96, mat: 'facade' }] }   // 4. elu: raha on otsas, müür on nüüd papist
    ]
  };

  function merge(a, b) {
    var o = {}, k;
    for (k in a) o[k] = a[k];
    for (k in (b || {})) {
      o[k] = (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k]) ? merge(a[k], b[k]) : b[k];
    }
    return o;
  }

  /* Matteri ring on hulknurk. Pöörame selle nii, et alumine külg on lame, muidu loksub sihtmärk
   * alguses nurga pealt külje peale (6,9°). a0 hoiab algnurka, et pilt ei näeks viltu välja. */
  function flatBottom(body) {
    var v = body.vertices, lo = 0, i;
    for (i = 1; i < v.length; i++) if (v[i].y > v[lo].y) lo = i;
    var a = v[(lo + v.length - 1) % v.length], b = v[(lo + 1) % v.length], c = v[lo];
    var n = a.y > b.y ? a : b;
    M.Body.rotate(body, -Math.atan2(n.y - c.y, n.x - c.x) + (n.x < c.x ? Math.PI : 0));
    body.a0 = body.angle;
  }

  /* ---------- MURDUMINE ----------
   * fracture(sl, ix, iy, seed) -> kumerad tükid ploki enda teljestikus: [[{x, y, o}], ...], o = serv sellest punktist edasi: 1 ploki välisserv, 0 murdepind.
   * (ix, iy) on löögi koht. Puit murdub sealt risti ja lõheneb piki süüd, klaas killustub tihedamalt löögi ümber, kivi läheb mõneks kamakaks, tellis vuuke pidi.
   * Juhuslikkus tuleb ainult seemnest: robot ja mäng saavad alati sama tulemuse. */
  var BREAK_AS = { wood: 'wood', crate: 'wood', tnt: 'wood', barrel: 'wood', fuel: 'wood', glass: 'glass', tv: 'glass', stone: 'stone', concrete: 'stone', speaker: 'stone', brick: 'brick' };
  function cutPoly(P, nx, ny, c) {   // jääb pool, kus nx*x + ny*y <= c
    var out = [], n = P.length;
    for (var i = 0; i < n; i++) {
      var a = P[i], b = P[(i + 1) % n], da = nx * a.x + ny * a.y - c, db = nx * b.x + ny * b.y - c;
      if (da <= 0) { if (db <= 0) out.push({ x: a.x, y: a.y, o: a.o }); else { out.push({ x: a.x, y: a.y, o: a.o }); var t = da / (da - db); out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, o: 0 }); } }
      else if (db <= 0) { var u = da / (da - db); if (u < 1) out.push({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, o: a.o }); }
    }
    return out.length > 2 ? out : null;
  }
  function areaOf(P) { var s = 0; for (var i = 0, j = P.length - 1; i < P.length; j = i++) s += P[j].x * P[i].y - P[i].x * P[j].y; return Math.abs(s / 2); }
  function boxPoly(x0, y0, x1, y1) { return [{ x: x0, y: y0, o: 1 }, { x: x1, y: y0, o: 1 }, { x: x1, y: y1, o: 1 }, { x: x0, y: y1, o: 1 }]; }
  function splitBy(list, nx, ny, c) { var o = []; list.forEach(function (P) { var a = cutPoly(P, nx, ny, c), b = cutPoly(P, -nx, -ny, -c); if (a) o.push(a); if (b) o.push(b); }); return o; }
  function voronoi(P, S) {
    return S.map(function (q, i) { var c = P; for (var j = 0; j < S.length && c; j++) if (j !== i) { var nx = S[j].x - q.x, ny = S[j].y - q.y; if (nx * nx + ny * ny < 1) continue; c = cutPoly(c, nx, ny, (S[j].x * S[j].x + S[j].y * S[j].y - q.x * q.x - q.y * q.y) / 2); } return c; }).filter(Boolean);
  }
  function fracture(sl, ix, iy, seed) {
    var kind = BREAK_AS[sl.mat], w = sl.w, h = sl.h, i, base, sd = (seed * 7919 + 13) >>> 0;
    function R() { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; }
    if (!kind) return null;
    if (sl.shape === 'frame') {   // raam murdub nurkadest ja löödud küljest
      var t = sl.t, L = [boxPoly(-w / 2, -h / 2, w / 2, -h / 2 + t), boxPoly(-w / 2, h / 2 - t, w / 2, h / 2), boxPoly(-w / 2, -h / 2 + t, -w / 2 + t, h / 2 - t), boxPoly(w / 2 - t, -h / 2 + t, w / 2, h / 2 - t)], o = [];
      L.forEach(function (P, k) { var u = 0.35 + R() * 0.3, tl = (R() - 0.5) * 0.7; o = o.concat(k < 2 ? splitBy([P], 1, tl, (u - 0.5) * w) : splitBy([P], tl, 1, (u - 0.5) * h)); });
      return o;
    }
    if (sl.shape === 'circle') { base = []; for (i = 0; i < 14; i++) base.push({ x: Math.cos(i / 7 * Math.PI) * w / 2, y: Math.sin(i / 7 * Math.PI) * w / 2, o: 1 }); }
    else if (sl.verts) base = sl.verts.map(function (v) { return { x: v.x, y: v.y, o: 1 }; });
    else base = boxPoly(-w / 2, -h / 2, w / 2, h / 2);
    ix = Math.max(-w / 2, Math.min(w / 2, ix)); iy = Math.max(-h / 2, Math.min(h / 2, iy));
    var long = w >= h, len = Math.max(w, h), th = Math.min(w, h), ar = areaOf(base), S = [], n;
    if (kind === 'wood') {
      var gx = long ? 1 : 0, gy = long ? 0 : 1, at = long ? ix : iy, list;   // süü suund
      if (len / th >= 1.7) {
        at = Math.max(-len * 0.27, Math.min(len * 0.27, at + (R() - 0.5) * th * 0.5));
        var tilt = (R() - 0.5) * 0.7; list = splitBy([base], long ? 1 : tilt, long ? tilt : 1, at);
        if (len / th > 4.2) { var a2 = at > 0 ? at - len * (0.36 + R() * 0.08) : at + len * (0.36 + R() * 0.08), t2 = (R() - 0.5) * 0.7; list = splitBy(list, long ? 1 : t2, long ? t2 : 1, a2); }
        // murdekoha kõrvalt rebeneb piki süüd pind lahti
        var bi = 0, bd = 1e9; list.forEach(function (P, k) { var c = 0; P.forEach(function (v) { c += (long ? v.x : v.y) / P.length; }); if (Math.abs(c - at) < bd) { bd = Math.abs(c - at); bi = k; } });
        var P0 = list.splice(bi, 1)[0]; list = list.concat(splitBy([P0], long ? (R() - 0.5) * 0.12 : 1, long ? 1 : (R() - 0.5) * 0.12, (R() - 0.5) * th * 0.35));
        return list;
      }
      // kast ja tünn: lauad piki süüd, keskmised murduvad risti
      n = th > 34 ? 4 : 3; list = [base]; gx = sl.shape === 'onion' || sl.mat === 'barrel' || sl.mat === 'fuel' ? 1 : 0; gy = 1 - gx;
      for (i = 1; i < n; i++) list = splitBy(list, gx + (R() - 0.5) * 0.1, gy + (R() - 0.5) * 0.1, ((i / n) - 0.5) * (gx ? w : h) + (R() - 0.5) * 3);
      var out = []; list.forEach(function (P, k) { if (k % 2) out = out.concat(splitBy([P], gx ? (R() - 0.5) * 0.6 : 1, gx ? 1 : (R() - 0.5) * 0.6, (gx ? iy : ix) * 0.6 + (R() - 0.5) * 10)); else out.push(P); });
      return out;
    }
    if (kind === 'brick') {   // kaks rida, nihkes vuugid
      var rows = th > 40 ? 3 : 2, bl = Math.max(th * 0.95, len / (rows === 3 ? 3 : 4)), res = [], r;
      for (r = 0; r < rows; r++) {
        var P1 = cutPoly(base, long ? 0 : 1, long ? 1 : 0, ((r + 1) / rows - 0.5) * th); if (P1) P1 = cutPoly(P1, long ? 0 : -1, long ? -1 : 0, -(r / rows - 0.5) * th); if (!P1) continue;
        var row = [P1]; for (var q = -len / 2 + bl * (r % 2 ? 0.5 : 1); q < len / 2 - 3; q += bl) row = splitBy(row, long ? 1 : 0.02, long ? 0.02 : 1, q); res = res.concat(row);
      }
      return res;
    }
    if (kind === 'glass') {   // killud löögi ümber peened, kaugemal suured
      n = Math.max(5, Math.min(9, Math.round(ar / 330) + 3)); var rm = Math.max(th * 0.55, len * 0.5);
      for (i = 0; i < n; i++) { var g = i / n, an = i * 2.4 + R() * 0.8, rr = 3 + g * g * rm * 1.25; S.push({ x: Math.max(-w / 2 + 2, Math.min(w / 2 - 2, ix + Math.cos(an) * rr * (long ? 1.25 : 0.7))), y: Math.max(-h / 2 + 2, Math.min(h / 2 - 2, iy + Math.sin(an) * rr * (long ? 0.7 : 1.25))) }); }
      return voronoi(base, S);
    }
    n = Math.max(3, Math.min(6, Math.round(ar / 850) + 2));   // kivi: kamakad, üks väiksem löögi kohas
    S.push({ x: ix * 0.8, y: iy * 0.8 });
    for (i = 1; i < n; i++) { var f = (i - 0.5) / (n - 1) - 0.5; S.push(long ? { x: f * w * 0.95 + (R() - 0.5) * w * 0.12, y: (R() - 0.5) * h * 0.75 } : { x: (R() - 0.5) * w * 0.75, y: f * h * 0.95 + (R() - 0.5) * h * 0.12 }); }
    return voronoi(base, S);
  }

  /* ---------- TUUM ---------- */
  function createGame(level, config, onEvent) {
    var cfg = merge(DEFAULTS, config);
    var engine = M.Engine.create();
    engine.positionIterations = 8;
    engine.velocityIterations = 6;
    engine.gravity.y = cfg.worldGravity || cfg.gravity;
    var LIFT = (engine.gravity.y - cfg.gravity) * engine.gravity.scale;   // lennus kuulile vastujõud massi kohta
    var world = engine.world;
    var anchor = { x: cfg.slingX, y: GROUND_Y - cfg.slingH };
    var dead = [];
    var g = {
      cfg: cfg, engine: engine, level: level, anchor: anchor,
      state: 'aim', score: 0, steps: 0, shotsUsed: 0,
      queue: (level.shots || ['basic', 'basic', 'basic']).slice(),
      current: null, blocks: [], targets: [], spent: [], debris: [], terrain: [], blasts: [], bossQ: [],
      combo: 0, lastKill: -999,
      tally: { targets: 0, targetPts: 0, blocks: { glass: 0, wood: 0, stone: 0, tnt: 0, tv: 0, cage: 0, sign: 0, facade: 0, concrete: 0, brick: 0, wire: 0, speaker: 0, barrel: 0, fuel: 0, fence: 0 }, blockPts: 0, comboPts: 0, bestCombo: 0, shotsLeft: 0, shotPts: 0 },
      flyT: 0, slowT: 0, settleT: 0
    };
    function emit(type, data) { if (onEvent) onEvent(type, data || {}); }

    M.Composite.add(world, M.Bodies.rectangle(W / 2, GROUND_Y + 100, W * 4, 200, { isStatic: true, friction: 1, label: 'ground' }));

    // Maastik: kumerad hulknurgad [[x, kõrgus maast], ...], liikumatud
    (level.terrain || []).forEach(function (tr) {
      var vs = tr.pts.map(function (p) { return { x: p[0], y: GROUND_Y - p[1] }; });
      var c = M.Vertices.centre(vs);
      var body = M.Bodies.fromVertices(c.x, c.y, [vs], { isStatic: true, friction: 1, collisionFilter: { category: 1, mask: 0xFFFFFFFF, group: 0 } });
      M.Body.setPosition(body, c);
      body.sl = { kind: 'terrain', verts: vs.map(function (v) { return { x: v.x - c.x, y: v.y - c.y }; }) };
      g.terrain.push(body);
      M.Composite.add(world, body);
    });

    // Kujud: rect (vaikimisi), tri (võrdhaarne, tipp üleval), wedge (täisnurkne, püstkülg vasakul; flip peegeldab),
    // circle (läbimõõt w), frame (õõnes raam, seina paksus t). x, y on ümbritseva kasti keskpunkt.
    function shapeVerts(b) {
      var w = b.w, h = b.h, f = b.flip ? -1 : 1;
      if (b.shape === 'tri') return [{ x: -w / 2, y: h / 2 }, { x: w / 2, y: h / 2 }, { x: 0, y: -h / 2 }];
      if (b.shape === 'wedge') return [{ x: -w / 2 * f, y: -h / 2 }, { x: -w / 2 * f, y: h / 2 }, { x: w / 2 * f, y: h / 2 }];
      // sibulkuppel: kitsas alus, lai keskel, terav tipp (kumer, et füüsika oleks täpne)
      if (b.shape === 'onion') return onionVerts(w, h);
      return null;
    }
    g.shapeVerts = shapeVerts;
    function addBlock(b) {
      var mat = cfg.materials[b.mat || 'wood'], shape = b.shape || (mat.frame ? 'frame' : 'rect'), ang = (b.angle || 0) * Math.PI / 180;
      var opt = {
        isStatic: !!mat.fixed,
        density: mat.density || 0.001, friction: mat.friction, restitution: mat.restitution == null ? 0.05 : mat.restitution, frictionAir: cfg.airFriction,
        collisionFilter: mat.fixed ? { category: 1, mask: 0xFFFFFFFF, group: 0 } : mat.cage ? CAGE : DYN
      };
      if (shape === 'frame' && mat.cage && !b.t) b = merge(b, { t: 6 });
      var cx = b.x, cy = GROUND_Y - b.y, body, verts = null;
      if (shape === 'circle') body = M.Bodies.circle(cx, cy, b.w / 2, opt);
      else if (shape === 'tri' || shape === 'wedge' || shape === 'onion') {
        verts = shapeVerts(b);
        var vs = verts.map(function (v) { return { x: cx + v.x, y: cy + v.y }; }), c = M.Vertices.centre(vs);
        body = M.Bodies.fromVertices(c.x, c.y, [vs], opt);
        M.Body.setPosition(body, c);
        verts = verts.map(function (v) { return { x: v.x + cx - c.x, y: v.y + cy - c.y }; });   // massikeskme suhtes
        if (ang) { M.Body.setAngle(body, ang); M.Body.setPosition(body, { x: cx + (c.x - cx) * Math.cos(ang) - (c.y - cy) * Math.sin(ang), y: cy + (c.x - cx) * Math.sin(ang) + (c.y - cy) * Math.cos(ang) }); }
      } else if (shape === 'frame') {
        var t = b.t || Math.round(Math.min(b.w, b.h) * 0.16), wi = b.w, hi = b.h;
        var parts = [
          M.Bodies.rectangle(cx, cy - hi / 2 + t / 2, wi, t, opt), M.Bodies.rectangle(cx, cy + hi / 2 - t / 2, wi, t, opt),
          M.Bodies.rectangle(cx - wi / 2 + t / 2, cy, t, hi - 2 * t, opt), M.Bodies.rectangle(cx + wi / 2 - t / 2, cy, t, hi - 2 * t, opt)
        ];
        body = M.Body.create({ parts: parts, isStatic: !!mat.fixed, friction: opt.friction, restitution: opt.restitution, frictionAir: cfg.airFriction, collisionFilter: opt.collisionFilter });
        if (ang) M.Body.setAngle(body, ang);
      } else body = M.Bodies.rectangle(cx, cy, b.w, b.h, opt);
      if (shape === 'rect' || shape === 'circle') { if (ang) M.Body.setAngle(body, ang); }
      body.sl = { kind: 'block', mat: b.mat || 'wood', shape: shape, text: b.text || null, verts: verts, t: shape === 'frame' ? (b.t || Math.round(Math.min(b.w, b.h) * 0.16)) : 0,
        n: g.blocks.length, w: b.w, h: b.h, hp: mat.fixed ? null : mat.hp * (shape === 'frame' ? 0.8 : 1), maxHp: mat.hp * (shape === 'frame' ? 0.8 : 1) };
      g.blocks.push(body);
      M.Composite.add(world, body);
      if (b.hang) {   // rippuv plokk: köis kinnitub punkti hang {x, y} (taseme koordinaadid), pikkus = kaugus
        var ax = b.hang.x, ay = GROUND_Y - b.hang.y, rc = M.Constraint.create({ pointA: { x: ax, y: ay }, bodyB: body, pointB: { x: 0, y: -(shape === 'circle' ? b.w / 2 : b.h / 2) * 0 }, length: Math.hypot(cx - ax, cy - ay), stiffness: 1, damping: 0.001 });
        M.Composite.add(world, rc); body.sl.rope = { ax: ax, ay: ay, c: rc };
      }
      return body;
    }
    (level.blocks || []).forEach(addBlock);
    (level.targets || []).forEach(function (t) {
      var def = cfg.targets[t.type || 'basic'];
      var r = t.r || def.r;
      var body = M.Bodies.circle(t.x, GROUND_Y - t.y, r, { density: def.density, friction: 0.6, restitution: 0.2, frictionAir: cfg.airFriction, collisionFilter: DYN });
      flatBottom(body);
      body.sl = { kind: 'target', type: t.type || 'basic', who: t.who || null, r: r, hp: def.hp, maxHp: def.hp, maxHit: def.maxHit || 0, lives: t.lives || def.lives || 1, maxLives: t.lives || def.lives || 1, home: t.x };
      g.targets.push(body);
      M.Composite.add(world, body);
    });

    if (cfg.foeOrder && cfg.foeOrder.length) {
      var tough = g.targets.filter(function (t) { return t.sl.type === 'tough' && !t.sl.who; });
      tough.forEach(function (t) { t.sl.who = cfg.foeTough || cfg.foeOrder[0]; });
      var order = tough.length && cfg.foeTough ? cfg.foeOrder.filter(function (f) { return f !== cfg.foeTough; }) : cfg.foeOrder;
      g.targets.filter(function (t) { return !t.sl.who; }).sort(function (a, b) { return a.position.y - b.position.y || a.position.x - b.position.x; })
        .forEach(function (t, i) { t.sl.who = order[i % order.length]; });
    }

    function loadNext() {
      var type = g.queue.shift();
      g.current = type ? { type: type, def: cfg.projectiles[type], body: null, extra: [], used: false, fuse: 0 } : null;
    }
    loadNext();

    // elu kaotus: bossil on mitu elu, tavaline sihtmärk sureb
    // vastane ei veere pildist välja: enne paremat serva on sügav lumi, mis pidurdab sujuvalt ja peatab ta hiljemalt kohas edgeX1
    function edgeSnow(x) {
      var a = Math.max(cfg.edgeX0, x.sl.home + 10), b = Math.max(cfg.edgeX1, Math.min(W, a + 90)), px = x.position.x;
      if (x.sl.maxLives > 1) { b = x.sl.home + cfg.bossLeash; a = b - 110; }   // boss ei lahku oma kindlusest: maas selle taga oleks ta peaaegu tabamatu
      if (px <= a) return;
      var v = M.Body.getVelocity(x), u = Math.min(1, (px - a) / (b - a)); if (v.x <= 0) return;
      // kiirus ei tohi olla suurem kui see, millega ta ühtlaselt pidurdades täpselt serval seisma jääb
      var top = Math.max(0, (b - px) * 0.12), vx = Math.min(v.x * (1 - 0.05 * u), top);
      if (u > 0.7 && !x.sl.serv) { x.sl.serv = 1; emit('serv', { id: x.id }); }
      M.Body.setVelocity(x, { x: vx, y: v.y }); M.Body.setAngularVelocity(x, M.Body.getAngularVelocity(x) * (v.x > 0.01 ? vx / v.x : 1));
      if (px > b) M.Body.setPosition(x, { x: b, y: x.position.y });
    }
    // boss kukkus maailmast välja: see maksab ühe elu ja ta kukub oma algkohta tagasi (varem lõppes lahing sellega kohe)
    function bossBack(x) {
      var hx = x.sl.home, top = GROUND_Y; lifeLost(x);
      g.blocks.concat(g.terrain).forEach(function (b) { if (!b.sl || !b.sl.dead) if (b.bounds.max.x > hx - 50 && b.bounds.min.x < hx + 50) top = Math.min(top, b.bounds.min.y); });
      M.Body.setPosition(x, { x: hx, y: Math.min(top, GROUND_Y - 200) - 330 }); M.Body.setAngle(x, 0); M.Body.setVelocity(x, { x: 0, y: 2 }); M.Body.setAngularVelocity(x, 0);
      x.sl.inv = g.steps + cfg.bossInv + 40; emit('bossBack', { id: x.id, x: hx, y: x.position.y });
    }
    function lifeLost(x) {
      if (x.sl.lives > 1) {
        x.sl.lives--; x.sl.hp = x.sl.maxHp; x.sl.inv = g.steps + cfg.bossInv;
        var ph = x.sl.maxLives - x.sl.lives - 1, rb = cfg.bossRebuild[ph];
        if (rb && rb.shot) g.queue.push(rb.shot);   // kuul kohe, et kaotust ei loetaks enne ümberehitust
        g.bossQ.push({ t: g.steps + 24, id: x.id, ph: ph });
        emit('bossPhase', { id: x.id, who: x.sl.who, lives: x.sl.lives, phase: ph, x: x.position.x, y: x.position.y, shot: rb && rb.shot });
        return;
      }
      x.sl.dead = true; dead.push(x);
    }
    function bossStep() {
      for (var i = g.bossQ.length - 1; i >= 0; i--) {
        var q = g.bossQ[i]; if (g.steps < q.t) continue;
        g.bossQ.splice(i, 1);
        var boss = null; for (var k = 0; k < g.targets.length; k++) if (g.targets[k].id === q.id) boss = g.targets[k];
        var rb = cfg.bossRebuild[q.ph]; if (!boss || boss.sl.dead || !rb) continue;
        rb.blocks.forEach(function (bd) {
          // uus plokk kukub ülevalt: kõige kõrgema asja kohale selles veerus
          var x = boss.position.x + bd.dx, top = GROUND_Y, all = g.blocks.concat(g.targets), j, o;
          for (j = 0; j < all.length; j++) { o = all[j]; if (o.sl.dead) continue; if (o.bounds.max.x > x - bd.w / 2 - 4 && o.bounds.min.x < x + bd.w / 2 + 4) top = Math.min(top, o.bounds.min.y); }
          for (j = 0; j < g.terrain.length; j++) { o = g.terrain[j]; if (o.bounds.max.x > x - bd.w / 2 && o.bounds.min.x < x + bd.w / 2) top = Math.min(top, o.bounds.min.y); }
          var cy = top - bd.h / 2 - 4;
          var nb = addBlock({ x: x, y: GROUND_Y - cy, w: bd.w, h: bd.h, mat: bd.mat });
          nb.sl.spawned = g.steps;
          emit('bossBuild', { x: x, y: cy, mat: bd.mat, id: nb.id });
        });
      }
    }
    // viimase löögi koht ploki enda teljestikus ja lööja kiirus: sealt algab murdumine
    function markHit(x, pt, v) {
      if (!x.sl || x.sl.kind !== 'block') return; var c = Math.cos(-x.angle), q = Math.sin(-x.angle), dx = pt.x - x.position.x, dy = pt.y - x.position.y;
      x.sl.ix = dx * c - dy * q; x.sl.iy = dx * q + dy * c; x.sl.iv = v;
    }
    function isBoulder(b) { return b.sl.kind === 'block' && b.sl.shape === 'circle' && !b.isStatic; }
    function hit(x, other, rel) {
      if (!x.sl || x.sl.hp == null || x.sl.dead) return;
      if (x.sl.inv > g.steps) return;
      if (x.sl.rope && x.sl.shape === 'circle') return;   // köie otsas kivi ei purune löögist, vaid kiigub (lööklaine lõhub ta ikka)
      if (other.sl && other.sl.kind === 'debris') return;   // killud ei tee kahju
      if ((other.sl && other.sl.spawned != null && g.steps - other.sl.spawned < 60) || (x.sl.spawned != null && g.steps - x.sl.spawned < 60)) return;   // propaganda ehitab: maandumine ei lõhu
      var m = other.isStatic ? x.mass * 2 : other.mass;
      var d = rel * m * cfg.damageK;
      if (other.sl && other.sl.kind === 'projectile') d *= other.sl.power * (other.sl.vs && x.sl.mat && other.sl.vs[x.sl.mat] || 1);
      else if (other.sl && isBoulder(other)) d *= other.sl.rope ? cfg.hangPower : cfg.rollPower;
      d -= cfg.damageFloor;
      if (d <= 0) return;
      if (x.sl.shield) d *= x.sl.shield;
      if (x.sl.maxHit) d = Math.min(d, x.sl.maxHp * x.sl.maxHit);
      x.sl.hp -= d;
      emit('hit', { kind: x.sl.kind, mat: x.sl.mat, type: x.sl.type, id: x.id, x: x.position.x, y: x.position.y, strength: d });
      if (x.sl.hp <= 0) lifeLost(x);
    }

    M.Events.on(engine, 'collisionStart', function (ev) {
      if (g.steps < cfg.graceSteps) return;
      for (var i = 0; i < ev.pairs.length; i++) {
        var p = ev.pairs[i], a = p.bodyA.parent || p.bodyA, b = p.bodyB.parent || p.bodyB, n = p.collision.normal;
        // Alamsammu ajal on body.velocity alamsammu kohta; getVelocity annab kiiruse täissammu (1/60 s) kohta.
        var va = M.Body.getVelocity(a), vb = M.Body.getVelocity(b);
        var rel = Math.abs((va.x - vb.x) * n.x + (va.y - vb.y) * n.y);
        var cur = g.current;
        // muna ei reageeri kuulidele (lind, teised munad), plahvatab kõige muu vastu
        if (a.sl && a.sl.egg) { if (!(b.sl && b.sl.kind === 'projectile') && !a.sl.cracked) { a.sl.cracked = true; eggs.push(a); } continue; }
        if (b.sl && b.sl.egg) { if (!(a.sl && a.sl.kind === 'projectile') && !b.sl.cracked) { b.sl.cracked = true; eggs.push(b); } continue; }
        if (a.sl && a.sl.kind === 'cargo' && !a.sl.landed) { a.sl.landed = true; cargoHits.push(a); } else if (b.sl && b.sl.kind === 'cargo' && !b.sl.landed) { b.sl.landed = true; cargoHits.push(b); }
        // puidu põrge: kukkudes vastu staatilist (maa, maastik, liikumatu plokk) saab väikese tagasipõrke (Matteri lävi summutaks selle)
        var dyn = a.isStatic ? b : b.isStatic ? a : null, stat = dyn === a ? b : a;
        if (dyn && dyn.sl && dyn.sl.kind === 'block' && cfg.materials[dyn.sl.mat].bounce && rel > cfg.bounceMin) {
          var vd = M.Body.getVelocity(dyn), nn = (stat.position.y > dyn.position.y ? 1 : -1) * Math.abs(n.y);
          if (nn > 0.7 && vd.y > 0) bounces.push({ b: dyn, v: -vd.y * cfg.materials[dyn.sl.mat].bounce });   // ainult pinnale kukkudes
        }
        if (cur && a.sl && b.sl && (a.sl.kind === 'projectile' || b.sl.kind === 'projectile') && !cur.hitAt) cur.hitAt = g.steps;
        if (cur && !cur.hitAt && cur.body && (a === cur.body || b === cur.body)) cur.hitAt = g.steps;
        if (cur && cur.body && (a === cur.body || b === cur.body) && cur.def.ability === 'bomb' && !cur.used && !cur.fuse) cur.fuse = cur.def.fuse;
        // läbimurde jaoks: kuuli kiirus enne lööki (sündmus tuleb enne lahendamist)
        var pj = a.sl && a.sl.kind === 'projectile' ? a : b.sl && b.sl.kind === 'projectile' ? b : null, bl = pj === a ? b : a;
        if (pj && bl.sl && bl.sl.kind === 'block' && !pj.pre) { var pv = M.Body.getVelocity(pj); pj.pre = { x: pv.x, y: pv.y, block: bl }; }
        // põrke heli: kuul vastu mida tahes (ka maad, mäge ja purunematut seina) ja ploki kukkumine vastu maad
        if (pj ? rel > 1.6 : dyn && dyn.sl && dyn.sl.kind === 'block' && rel > 3.5) {
          var on = pj ? bl : dyn;
          emit('knock', { mat: on.sl && on.sl.kind === 'block' ? on.sl.mat : on.sl && on.sl.kind === 'target' ? 'body' : 'ground', v: rel, x: p.collision.supports[0] ? p.collision.supports[0].x : on.position.x });
        }
        if (rel < cfg.minImpact) continue;
        var hp0 = p.collision.supports[0]; if (hp0) { markHit(a, hp0, vb); markHit(b, hp0, va); }
        hit(a, b, rel); hit(b, a, rel);
        if (a.sl && b.sl && isBoulder(a) !== isBoulder(b)) { var bo = isBoulder(a) ? a : b, vo = bo === a ? b : a; if (vo.sl.dead) bo.sl.thru = bo === a ? va : vb; if (vo.sl.dead && bo.sl.rope) emit('smash', { x: vo.position.x, y: vo.position.y, v: rel }); }
        if (pj && bl.sl && bl.sl.rope && bl.sl.shape === 'circle' && !bl.sl.kick && !(bl.sl.kicked > g.steps)) bl.sl.kick = pj === a ? va : vb;
      }
    });

    // Kas punkt (ploki enda teljestikus, massikeskme suhtes) on kujus sees
    function insideShape(sl, x, y) {
      if (sl.shape === 'circle') return x * x + y * y <= sl.w * sl.w / 4;
      if (sl.shape === 'frame') return Math.abs(x) > sl.w / 2 - sl.t * 1.6 || Math.abs(y) > sl.h / 2 - sl.t * 1.6;
      if (sl.verts) {
        var v = sl.verts, ins = false;
        for (var i = 0, j = v.length - 1; i < v.length; j = i++)
          if ((v[i].y > y) !== (v[j].y > y) && x < (v[j].x - v[i].x) * (y - v[i].y) / (v[j].y - v[i].y) + v[i].x) ins = !ins;
        return ins;
      }
      return true;
    }

    // Tükid saadakse murdumismootorist, igaüks on täpselt oma kujuga keha. Pildi lõikab vaade ploki enda joonistusest (d.sl.src on kõigil ühe ploki tükkidel ühine).
    function shatterModel(body, mat, F) {   // F: lõbusate tükkide maailm (killud lähevad sinna, mitte kindluse sekka)
      var DL = F ? F.bits : g.debris, WD = F ? F.world : world, DMAX = F ? 14 : cfg.debrisMax;
      var sl = body.sl, polys = fracture(sl, sl.ix == null ? 0 : sl.ix, sl.iy == null ? 0 : sl.iy, (sl.n || 0) + 1), base = body.angle, ca = Math.cos(base), sa = Math.sin(base), v = M.Body.getVelocity(body), P = body.position;
      var src = { mat: sl.mat, id: body.id, sl: sl, polys: [], at: null }, iv = sl.iv || { x: 0, y: 0 }, ix = sl.ix || 0, iy = sl.iy || 0, wood = BREAK_AS[sl.mat] === 'wood', grain = sl.w >= sl.h;
      for (var i = 0; i < polys.length; i++) {
        var pl = polys[i], ar = areaOf(pl); if (ar < 34) continue;   // puru teeb vaade osakestena
        var c = M.Vertices.centre(pl), x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, vs = [], k;
        for (k = 0; k < pl.length; k++) { x0 = Math.min(x0, pl[k].x); x1 = Math.max(x1, pl[k].x); y0 = Math.min(y0, pl[k].y); y1 = Math.max(y1, pl[k].y); }
        var cx = P.x + c.x * ca - c.y * sa, cy = P.y + c.x * sa + c.y * ca;
        for (k = 0; k < pl.length; k++) vs.push({ x: P.x + pl[k].x * ca - pl[k].y * sa, y: P.y + pl[k].x * sa + pl[k].y * ca });
        if (DL.length >= DMAX) { var old = DL.shift(); if (old) { M.Composite.remove(WD, old); if (old.isStatic) emit('rubble', { b: old }); } }
        var d = M.Bodies.fromVertices(cx, cy, [M.Vertices.isConvex(vs) === false ? M.Vertices.hull(vs) : vs], { density: mat.density * cfg.debrisDensity, friction: mat.friction, restitution: 0.2,
          collisionFilter: cfg.debrisSolid ? { category: 2, mask: 1 | 2 | 4 } : { category: 2, mask: 1 | 2 } });
        if (!d) continue;
        M.Body.setPosition(d, { x: cx, y: cy });
        d.sl = { kind: 'debris', mat: sl.mat, src: src, k: src.polys.length, cx: c.x, cy: c.y, a0: base, w: x1 - x0, h: y1 - y0, life: cfg.debrisLife + i * 5, rest: 0 };
        src.polys.push(pl);
        // tükid lendavad löögi kohast eemale: lähedased kiiremini; puidu pooled pöörduvad murdekohast lahti
        var lx = c.x - ix, ly = c.y - iy, ld = Math.sqrt(lx * lx + ly * ly) || 1, ux = (lx * ca - ly * sa) / ld, uy = (lx * sa + ly * ca) / ld, near = 1 / (1 + ld / 40), push = 1.1 + near * 1.5;
        M.Body.setVelocity(d, { x: v.x + ux * push + iv.x * 0.1 * near, y: v.y + uy * push + iv.y * 0.1 * near - 1.1 });
        M.Body.setAngularVelocity(d, wood ? (grain ? lx : ly) / Math.max(sl.w, sl.h) * 0.12 : ((i % 5) - 2) * 0.035);
        DL.push(d); M.Composite.add(WD, d);
      }
    }

    // Purunenud plokk laguneb kildudeks: deterministlik (ilma juhuarvuta), kildudel on mass ja nad lükkavad teisi.
    function shatter(body, F) {
      var DL = F ? F.bits : g.debris, WD = F ? F.world : world, DMAX = F ? 14 : cfg.debrisMax;
      var mat = cfg.materials[body.sl.mat], sh = mat && mat.shards;
      if (!sh || cfg.debrisMax <= 0) return;
      if (BREAK_AS[body.sl.mat]) return shatterModel(body, mat, F);
      var w = body.sl.w, h = body.sl.h, long = w >= h, n = sh[2];
      var pw = Math.max(6, (long ? w : h) * sh[0] / (sh[0] >= 1 ? 1 : 1)), ph = Math.max(5, (long ? h : w) * sh[1]);
      if (sh[0] >= 1) { pw = (long ? w : h); ph = Math.max(5, (long ? h : w) * sh[1]); }   // pinnud: täispikkus, kitsas
      var ca = Math.cos(body.angle), sa = Math.sin(body.angle), v = M.Body.getVelocity(body);
      for (var i = 0; i < n; i++) {
        if (DL.length >= DMAX) { var old = DL.shift(); if (old) M.Composite.remove(WD, old); }
        var f = n > 1 ? i / (n - 1) - 0.5 : 0, along = f * (long ? w : h) * (sh[0] >= 1 ? 0 : 0.8), across = (sh[0] >= 1 ? f * (long ? h : w) * 0.8 : ((i % 2) - 0.5) * (long ? h : w) * 0.4);
        var lx = long ? along : across, ly = long ? across : along;
        var x = body.position.x + lx * ca - ly * sa, y = body.position.y + lx * sa + ly * ca;
        var d = M.Bodies.rectangle(x, y, long ? pw : ph, long ? ph : pw, { angle: body.angle + f * 0.6, density: mat.density * cfg.debrisDensity, friction: mat.friction, restitution: 0.2,
          collisionFilter: cfg.debrisSolid ? { category: 2, mask: 1 | 2 | 4 } : { category: 2, mask: 1 | 2 } });
        d.sl = { kind: 'debris', mat: body.sl.mat, w: long ? pw : ph, h: long ? ph : pw, life: cfg.debrisLife + i * 7, rest: 0 };
        M.Body.setVelocity(d, { x: v.x + f * 3, y: v.y - 1.5 - (i % 3) });
        M.Body.setAngularVelocity(d, (f || 0.3) * 0.2);
        DL.push(d); M.Composite.add(WD, d);
      }
    }

    /* Lõbusad tükid (level.fun): lihtsalt lõhkumiseks, raskust ei muuda. Neil on oma füüsikamaailm, nii et kindlus, vastased ja kuuli tee jäävad täpselt samaks:
     * kuul lööb tüki puruks ja lendab hoogu kaotamata edasi. Punkte ja tähti need ei anna, loetakse ainult mitu tükki on leitud.
     * Maailm magab (kulu null), kuni kuul, plahvatus või kukkuv plokk midagi tabab, ja jääb uuesti magama, kui kõik on paigal.
     * rocket: gaasiballoon, mis tabamusest lendab vingerdades üles ja teeb paugu. */
    var fun = null; g.fun = { items: [], bits: [], total: 0, got: 0, awake: 0 };
    if ((level.fun || []).length) {
      fun = g.fun; var FE = M.Engine.create(); FE.gravity.y = engine.gravity.y; fun.world = FE.world; fun.total = level.fun.length;
      M.Composite.add(FE.world, M.Bodies.rectangle(W / 2, GROUND_Y + 100, W * 4, 200, { isStatic: true, friction: 1 }));
      g.terrain.forEach(function (t) { M.Composite.add(FE.world, M.Bodies.fromVertices(t.position.x, t.position.y, [t.sl.verts.map(function (v) { return { x: v.x + t.position.x, y: v.y + t.position.y }; })], { isStatic: true, friction: 1 })); });
      level.fun.forEach(function (b, n) {
        var mt = cfg.materials[b.mat], o = M.Bodies.rectangle(b.x, GROUND_Y - b.y, b.w, b.h, { density: 0.001, friction: 0.7, restitution: 0.15 });
        o.sl = { kind: 'fun', mat: b.mat, shape: 'rect', text: b.text || null, rocket: !!b.rocket, n: 60 + n, w: b.w, h: b.h, hp: mt.hp, maxHp: mt.hp }; fun.items.push(o); M.Composite.add(FE.world, o);
      });
      M.Events.on(FE, 'collisionStart', function (ev) {
        ev.pairs.forEach(function (p) { [p.bodyA, p.bodyB].forEach(function (b, k) { if (!b.sl || b.sl.kind !== 'fun' || b.sl.fly) return; var o = k ? p.bodyA : p.bodyB, v = M.Body.getVelocity(b), w = o.isStatic ? { x: 0, y: 0 } : M.Body.getVelocity(o); if (Math.abs((v.x - w.x) * p.collision.normal.x + (v.y - w.y) * p.collision.normal.y) > 5) b.sl.hit = true; }); });
      });
    }
    // piltidest tükid: [pilt, nihe x, y (osa tüki mõõdust), laius osana, kiirus x, y, pööre]; matrjoška seest tuleb järgmine
    var PIECES = { matr: [['matrL', -0.32, 0.1, 0.9, -3.2, -4.6, -0.10], ['matrR', 0.32, 0.1, 0.8, 3.2, -4.2, 0.11]], lumi: [['lumiH', 0, 0.2, 1.0, 0, -0.5, 0], ['lumiP', 0, -0.18, 0.4, 3.4, -5.5, 0.16], ['lumiK', 0.05, -0.42, 0.5, 1.4, -9, 0.13]], kohver: [['kohverA', 0, -0.05, 1.15, 0.6, -5.2, 0.03]],
      valik: [['valikA', 0, -0.04, 1.02, 0.5, -4.4, 0.025]], maja: [['majaL', -0.24, 0, 0.53, -2.6, -2.6, -0.035], ['majaR', 0.26, 0.03, 0.48, 2.6, -2.2, 0.035]], majaT: [['majaTL', -0.24, 0, 0.53, -2.8, -3.6, -0.06], ['majaTR', 0.25, 0, 0.49, 2.6, -4, 0.07], ['sodur', -0.22, 0.3, 0.28, -4.4, -9, -0.12]],
      troll: [['trollA', 0, 0.02, 0.98, 0.3, -3.2, 0.012], ['tool1', -0.28, 0.2, 0.27, -3.2, -6.5, -0.14], ['tool2', 0, 0.2, 0.22, 0.8, -8, 0.16], ['tool3', 0.28, 0.2, 0.27, 3.4, -6, 0.13]],
      // sümbolid ookeani tagant: kuldne telefon, kaks kohvrit, satelliiditaldrik, müügisilt, raamitud leping, abikast, suveniirkuju
      tel: [['telL', -0.2, 0.1, 0.59, -3, -4, -0.08], ['telR', 0.22, 0.1, 0.44, 2.8, -4.4, 0.09], ['telM', 0, -0.35, 0.52, 1.2, -9.5, 0.14]], kohvrid: [['kohvridL', -0.24, -0.02, 0.55, -3, -4.6, -0.07], ['kohvridR', 0.22, 0.04, 0.57, 2.8, -5.2, 0.08]], taldrik: [['taldrikJ', -0.2, 0.3, 0.66, -1, -2.4, -0.03], ['taldrikA', 0.06, -0.16, 0.87, 2.6, -7.5, 0.1]], myyk: [['myykP', 0, 0.02, 0.97, -1.2, -2, -0.03], ['myykS', 0.1, -0.02, 0.63, 2.6, -5, 0.08], ['myykM', 0.1, -0.42, 0.44, 1.6, -9, -0.12]], leping: [['lepingL', -0.24, 0.1, 0.53, -2.8, -4, -0.07], ['lepingR', 0.24, 0.1, 0.51, 2.8, -4.4, 0.08], ['lepingK', 0, -0.42, 0.76, 0.8, -9, 0.1]], abi: [['abiL', -0.25, 0.1, 0.51, -3, -3.6, -0.06], ['abiR', 0.25, 0.1, 0.5, 3, -3.6, 0.06], ['abiP', 0, -0.36, 0.7, 0.8, -9.5, 0.09]], vabadus: [['vabadusA', 0, 0.36, 0.78, -0.6, -1.6, -0.03], ['vabadusT', 0.02, -0.02, 0.95, 1.8, -4.4, 0.09], ['vabadusK', -0.38, -0.36, 0.25, -2.6, -8.5, -0.16]] };
    var PIC_AR = { matrL: 1.14, matrR: 1.26, lumiH: 0.57, lumiP: 0.96, lumiK: 1.0, kohverA: 0.88, valikA: 1.08, majaL: 1.98, majaR: 2.0, majaTL: 1.85, majaTR: 2.05, sodur: 1, trollA: 0.53, tool1: 0.73, tool2: 0.78, tool3: 0.7,
      telL: 1.16, telR: 1.91, telM: 0.55, kohvridL: 1.18, kohvridR: 1.16, taldrikJ: 0.82, taldrikA: 1.03, myykP: 1.18, myykS: 0.86, myykM: 0.46, lepingL: 2.16, lepingR: 2.1, lepingK: 0.43, abiL: 1.63, abiR: 1.6, abiP: 0.42, vabadusA: 1.11, vabadusT: 1.45, vabadusK: 3.53 };
    function funPieces(b, v) {
      (PIECES[b.sl.mat] || []).forEach(function (q) {
        var w = b.sl.w * q[3], h = w * PIC_AR[q[0]], x = b.position.x + q[1] * b.sl.w, y = b.position.y + q[2] * b.sl.h, o = { density: 0.0008, friction: 0.6, restitution: 0.25 };
        var d = q[0] === 'lumiP' || q[0] === 'sodur' ? M.Bodies.circle(x, y, w * 0.45, o) : M.Bodies.rectangle(x, y, w * 0.92, h * 0.92, o);
        d.sl = { kind: 'debris', mat: b.sl.mat, pic: q[0], w: w, h: h, life: cfg.debrisLife + 40, rest: 0 }; M.Body.setAngle(d, b.angle);
        M.Body.setVelocity(d, { x: q[4] * (v.x < 0 ? -1 : 1) * (q[1] ? 1 : 1) + v.x * 0.12, y: q[5] }); M.Body.setAngularVelocity(d, q[6]); fun.bits.push(d); M.Composite.add(fun.world, d);
      });
      if (b.sl.mat === 'maja') {   // fassaad vajub laiali, vineer pulgaga jääb püsti ja sõdur jääb vahele
        var t = M.Bodies.rectangle(b.position.x, b.position.y, b.sl.w * 0.98, b.sl.h, { density: 0.001, friction: 0.9, restitution: 0 }); t.sl = { kind: 'fun', mat: 'majaT', shape: 'rect', n: 71, w: b.sl.w * 0.98, h: b.sl.h, hp: 1, maxHp: 1, gen: 1, safe: g.steps + 60 }; fun.items.push(t); M.Composite.add(fun.world, t);
      }
      if (b.sl.mat === 'matr' && (b.sl.gen || 0) < 2) {   // seest hüppab järgmine, väiksem; lühikest aega puutumatu, et sama kuul seda kohe ei võtaks
        var k = 0.7, w2 = b.sl.w * k, h2 = b.sl.h * k, n = M.Bodies.rectangle(b.position.x, b.position.y + (b.sl.h - h2) / 2 - 2, w2, h2, { density: 0.001, friction: 0.8, restitution: 0.1 });
        n.sl = { kind: 'fun', mat: 'matr', shape: 'rect', n: 70, w: w2, h: h2, hp: 1, maxHp: 1, gen: (b.sl.gen || 0) + 1, safe: g.steps + 45 }; M.Body.setVelocity(n, { x: 0, y: -5.5 }); fun.items.push(n); M.Composite.add(fun.world, n);
      }
    }
    function funBreak(b, v) {   // v: löögi kiirus; naabrid saavad tõuke, virn vajub kokku
      var i = fun.items.indexOf(b); if (i < 0) return; fun.items.splice(i, 1); if (!b.sl.gen) fun.got++; fun.awake = 260; M.Composite.remove(fun.world, b);
      M.Body.setVelocity(b, { x: v.x * 0.35, y: v.y * 0.35 }); if (cfg.materials[b.sl.mat].pic) funPieces(b, v); else shatter(b, fun);
      fun.items.forEach(function (o) { if (o.sl.safe > g.steps) return; var dx = o.position.x - b.position.x, dy = o.position.y - b.position.y, d = Math.sqrt(dx * dx + dy * dy) || 1; if (d < 120) { var f = 1 - d / 120; M.Body.setVelocity(o, { x: dx / d * 7 * f + v.x * 0.12, y: dy / d * 5 * f - 2.5 * f }); M.Body.setAngularVelocity(o, (dx > 0 ? 0.09 : -0.09) * f); } });
      emit('fun', { mat: b.sl.mat, x: b.position.x, y: b.position.y, w: b.sl.w, h: b.sl.h, bottom: b.bounds.max.y, size: Math.max(b.sl.w, b.sl.h) / 2, text: b.sl.text, id: b.id, boom: !!b.sl.fly, gen: b.sl.gen || 0, got: fun.got, total: fun.total });
    }
    function funHit(b, v) { if (b.sl.fly || b.sl.safe > g.steps) return; if (b.sl.rocket) { b.sl.fly = 1; fun.awake = 260; b.sl.dir = v.x < 0 ? -1 : 1; emit('funfly', { x: b.position.x, y: b.position.y, id: b.id }); } else funBreak(b, v); }
    function funBlast(pos, R) { fun.items.slice().forEach(function (b) { var dx = b.position.x - pos.x, dy = b.position.y - pos.y, d = Math.sqrt(dx * dx + dy * dy) || 1; if (d < R * 0.85) funHit(b, { x: dx / d * 9, y: dy / d * 9 - 4 }); }); }
    function funStep() {
      var i, k, b, q, L = fun.items, cur = g.current;
      if (L.length && g.state === 'fly' && cur) {
        var P = (cur.exploded || !cur.body ? [] : [cur.body]).concat(cur.extra), F = g.blocks.filter(function (x) { return !x.isStatic && x.speed * cfg.substeps > 3; });
        for (i = L.length - 1; i >= 0; i--) {
          b = L[i]; if (!b) continue; var B = b.bounds;
          for (k = 0; k < P.length; k++) { q = P[k]; var r = (q.sl && q.sl.r || 16) * 0.8; if (q.position.x > B.min.x - r && q.position.x < B.max.x + r && q.position.y > B.min.y - r && q.position.y < B.max.y + r) { var pv = M.Body.getVelocity(q); if (pv.x * pv.x + pv.y * pv.y > 2) { funHit(b, pv); break; } } }
          for (k = 0; k < F.length && fun.items[i] === b; k++) if (M.Bounds.overlaps(B, F[k].bounds)) funHit(b, M.Body.getVelocity(F[k]));
        }
      }
      if (!fun.awake) return;
      fun.awake--;
      for (i = L.length - 1; i >= 0; i--) if (L[i].sl.fly) {   // balloon: tõuseb, vingerdab ja teeb kõrgel paugu
        b = L[i]; k = ++b.sl.fly; M.Body.setVelocity(b, { x: b.sl.dir * (1.5 + Math.sin(k * 0.16) * 5), y: -Math.min(13, 1 + k * 0.22) }); M.Body.setAngle(b, Math.sin(k * 0.16) * 0.55 * b.sl.dir); fun.awake = 200;
        if (k > 72) { funBreak(b, { x: 0, y: -4 }); }
      }
      M.Engine.update(FE, DT);
      var mov = false;
      for (i = L.length - 1; i >= 0; i--) { b = L[i]; if (b.sl.hit) { b.sl.hit = false; funHit(b, M.Body.getVelocity(b)); if (b.sl.safe > g.steps) mov = true; } else if (b.speed > 0.15) mov = true; }
      for (i = fun.bits.length - 1; i >= 0; i--) { b = fun.bits[i]; if (--b.sl.life <= 0) { M.Composite.remove(fun.world, b); fun.bits.splice(i, 1); emit('rubble', { b: b }); } else mov = true; }
      if (!mov) fun.awake = 0;
    }

    function kill(body) {
      M.Composite.remove(world, body);
      if (body.sl.rope) { M.Composite.remove(world, body.sl.rope.c); body.sl.rope = null; }
      var bm = body.sl.kind === 'block' && cfg.materials[body.sl.mat];
      if (bm && bm.blast) g.blasts.push({ x: body.position.x, y: body.position.y, t: g.steps + (bm.blast.delay || 0), b: bm.blast });
      if (body.sl.kind === 'block') shatter(body);
      var list = body.sl.kind === 'target' ? g.targets : g.blocks;
      var i = list.indexOf(body);
      if (i >= 0) list.splice(i, 1);
      var isT = body.sl.kind === 'target', base = isT ? cfg.scoreTarget : (cfg.scoreMat[body.sl.mat] || 100), t = g.tally;
      g.combo = g.steps - g.lastKill <= cfg.comboWindow ? g.combo + 1 : 1;
      g.lastKill = g.steps;
      var mult = isT ? 1 : Math.min(cfg.comboMax, 1 + cfg.comboStep * (g.combo - 1)), pts = Math.round(base * mult / 10) * 10;
      g.score += pts;
      if (isT) { t.targets++; t.targetPts += base; } else { t.blocks[body.sl.mat] = (t.blocks[body.sl.mat] || 0) + 1; t.blockPts += base; }
      t.comboPts += pts - base; t.bestCombo = Math.max(t.bestCombo, g.combo);
      emit(isT ? 'targetDown' : 'break',
        { mat: body.sl.mat, type: body.sl.type, x: body.position.x, y: body.position.y, points: pts, combo: isT ? 1 : g.combo, mult: mult, size: body.sl.r || Math.max(body.sl.w, body.sl.h) / 2,
          w: body.sl.w, h: body.sl.h, bottom: body.bounds.max.y, text: body.sl.text, who: body.sl.who, id: body.id });
    }

    function outOfWorld(b) {
      return b.position.x > W + 300 || b.position.x < -300 || b.position.y > GROUND_Y + 300;
    }

    // kas mõni elus sihtmärk või temast kuni 260 ühiku kaugusel olev klots veel liigub (üksik veerev rahn kaugemal ei loe)
    function danger() {
      return g.targets.some(function (t) { return t.speed > cfg.settleSpeed || g.blocks.some(function (b) { return !b.isStatic && b.speed > cfg.settleSpeed && Math.abs(b.position.x - t.position.x) < 260; }); });
    }
    function anyMoving() {
      var all = g.blocks.concat(g.targets), i;
      for (i = 0; i < all.length; i++) if (!all[i].isStatic && all[i].speed > cfg.settleSpeed) return true;
      return false;
    }

    function stars() {
      var th = level.stars || [1, cfg.scoreTarget * (level.targets || []).length + cfg.scoreShotLeft, cfg.scoreTarget * (level.targets || []).length + cfg.scoreShotLeft * 2];
      var s = 0;
      for (var i = 0; i < th.length; i++) if (g.score >= th[i]) s = i + 1;
      return g.state === 'won' ? Math.max(1, s) : 0;
    }

    function resolve() {
      if (g.current && g.current.body) {
        g.spent = g.spent.concat(g.current.extra);
        if (!g.current.exploded) g.spent.push(g.current.body);
        g.current = null;
      }
      if (!g.targets.length) {
        g.tally.shotsLeft = g.queue.length; g.tally.shotPts = g.queue.length * cfg.scoreShotLeft;
        g.score += g.tally.shotPts;
        g.state = 'won';
        emit('won', { score: g.score, stars: stars() });
      } else if (g.queue.length) {
        // vanad kuulid eest ära, et need järgmist viset ei segaks
        g.spent.forEach(function (b) { M.Composite.remove(world, b); });
        g.spent = [];
        loadNext();
        g.state = 'aim';
        emit('ready', { type: g.current.type });
      } else {
        g.state = 'lost';
        emit('lost', { score: g.score });
      }
    }

    g.hurt = function (body, d) { damage(body, d); };   // testidele: kahju otse (sama tee nagu plahvatus)
    g.clampPull = function (px, py) {
      var len = Math.sqrt(px * px + py * py);
      if (len > cfg.maxPull) { px *= cfg.maxPull / len; py *= cfg.maxPull / len; }
      // kuul ei tohi minna maa sisse, muidu lükkab maa selle kohe välja ja lend ei klapi sihtimisjoonega
      var r = g.current ? g.current.def.r : 0, maxY = GROUND_Y - r - 2 - anchor.y;
      if (py > maxY) py = maxY;
      return { x: px, y: py };
    };

    // px, py = tõmme ankrust (kuhu kuul tagasi tõmmati). Lend läheb vastassuunas.
    g.launch = function (px, py) {
      if (g.state !== 'aim' || !g.current || g.air) return false;
      var p = g.clampPull(px, py), def = g.current.def;
      var body = projBody(def, g.current.type, anchor.x + p.x, anchor.y + p.y);
      M.Body.setVelocity(body, { x: -p.x * cfg.power, y: -p.y * cfg.power });
      M.Composite.add(world, body);
      g.current.body = body;
      g.state = 'fly'; g.flyT = 0; g.slowT = 0; g.shotsUsed++;
      emit('launch', { type: g.current.type });
      return true;
    };

    function projBody(def, type, x, y) {
      var b = M.Bodies.circle(x, y, def.r, { density: def.density, friction: 0.6, restitution: 0.3, frictionAir: 0, collisionFilter: PROJ });
      b.sl = { kind: 'projectile', type: type, r: def.r, power: def.power || 1, vs: def.vs || null };
      return b;
    }

    function damage(body, d) {
      if (!body.sl || body.sl.hp == null || body.sl.dead || d <= 0) return;
      if (body.sl.inv > g.steps) return;
      if (body.sl.shield) d *= body.sl.shield;
      if (body.sl.maxHit) d = Math.min(d, body.sl.maxHp * body.sl.maxHit);
      body.sl.hp -= d;
      if (body.sl.hp <= 0) lifeLost(body);
    }

    // Telerid (kaitselaine) ja puurid (pidurdavad läbilendavat kuuli). Iga samm.
    function propaganda() {
      var tvs = [], cages = [], i, j, k, b;
      for (i = 0; i < g.blocks.length; i++) {
        b = g.blocks[i]; var bm = cfg.materials[b.sl.mat];
        if (b.sl.dead) continue;
        if (bm.tv) tvs.push([b, bm.tv]); else if (bm.cage) cages.push([b, bm.cage]);
      }
      g.tvCount = tvs.length;
      for (i = 0; i < g.targets.length; i++) {
        var t = g.targets[i], sh = null;
        for (j = 0; j < tvs.length; j++) {
          var dx = t.position.x - tvs[j][0].position.x, dy = t.position.y - tvs[j][0].position.y;
          if (tvs[j][1].shield && dx * dx + dy * dy < tvs[j][1].r * tvs[j][1].r) { sh = Math.min(sh || 1, tvs[j][1].shield); }
        }
        t.sl.shield = sh;
      }
      var cur = g.current;
      if (!cur || !cur.body || g.state !== 'fly') return;
      var pj = (cur.exploded ? [] : [cur.body]).concat(cur.extra);
      for (k = 0; k < pj.length; k++) {
        var p = pj[k], v = p.velocity;
        for (j = 0; j < tvs.length; j++) {
          var tb = tvs[j][0], tc = tvs[j][1], ex = p.position.x - tb.position.x, ey = p.position.y - tb.position.y, ed = Math.sqrt(ex * ex + ey * ey) || 1;
          if (ed < tc.r) { var f = tc.push * (1 - ed / tc.r) / cfg.substeps; M.Body.setVelocity(p, { x: v.x + ex / ed * f * cfg.substeps, y: v.y + ey / ed * f * cfg.substeps }); v = p.velocity; }
        }
        p.cages = p.cages || {};
        for (j = 0; j < cages.length; j++) {
          var cb = cages[j][0], cc = cages[j][1], lx = p.position.x - cb.position.x, ly = p.position.y - cb.position.y;
          var ca = Math.cos(-cb.angle), sa = Math.sin(-cb.angle), ux = lx * ca - ly * sa, uy = lx * sa + ly * ca;
          var inside = Math.abs(ux) < cb.sl.w / 2 + p.sl.r * 0.5 && Math.abs(uy) < cb.sl.h / 2 + p.sl.r * 0.5;
          if (inside && !p.cages[cb.id]) {
            p.cages[cb.id] = 1;
            if (cc.exempt && cc.exempt.indexOf(p.sl.type) >= 0) continue;
            var pv = M.Body.getVelocity(p), sp = Math.sqrt(pv.x * pv.x + pv.y * pv.y);
            var keep = Math.pow(cc.keep, 1 / (p.sl.power || 1)), tr = cc.turn ? (v.x >= 0 ? cc.turn : -cc.turn) : 0;
            M.Body.setVelocity(p, { x: (v.x * Math.cos(tr) - v.y * Math.sin(tr)) * keep, y: (v.x * Math.sin(tr) + v.y * Math.cos(tr)) * keep });
            v = p.velocity;
            var dm = sp * p.mass * cfg.damageK * (p.sl.power || 1) * (1 - keep) * 2 - cfg.damageFloor;
            if (!cur.hitAt) cur.hitAt = g.steps;
            if (dm > 0) { damage(cb, dm); emit('hit', { kind: 'block', mat: cb.sl.mat, id: cb.id, x: p.position.x, y: p.position.y, strength: dm }); }
          } else if (!inside && p.cages[cb.id]) delete p.cages[cb.id];
        }
      }
    }

    // Plahvatus punktis: tõuge ja kahju raadiuses (pomm ja lõhkekast)
    // varje: kõva ploki taga olev sihtmärk saab lööklainest vähem kahju (cover = materjal -> tegur)
    function coverK(pos, o, cover) {
      var hard = [], i, b, k = 1, hits;
      for (i = 0; i < g.blocks.length; i++) { b = g.blocks[i]; if (!b.sl.dead && cover[b.sl.mat] != null) hard.push(b); }
      if (!hard.length) return 1;
      hits = M.Query.ray(hard, pos, o.position, 4);
      for (i = 0; i < hits.length; i++) { b = hits[i].bodyA.parent || hits[i].bodyA; if (cover[b.sl.mat] != null) k = Math.min(k, cover[b.sl.mat]); }
      return k;
    }
    function blastAt(pos, R, dmg, pushK, skip, ev, vs, cover) {
      var all = g.blocks.concat(g.targets), i, o, dx, dy, d, f;
      for (i = 0; i < all.length; i++) {
        o = all[i];
        if (o.isStatic || o === skip || o.sl.dead) continue;
        dx = o.position.x - pos.x; dy = o.position.y - pos.y; d = Math.sqrt(dx * dx + dy * dy) || 1;
        if (d > R) continue;
        f = 1 - d / R;
        var mk = Math.max(0.25, Math.min(1.8, Math.pow(3.5 / o.mass, cfg.blastMassExp))), ov = M.Body.getVelocity(o), push = pushK * f * mk;
        var ck = (cover || vs) && o.sl.kind === 'target' ? coverK(pos, o, cover || vs) : 1;
        push *= ck;
        M.Body.setVelocity(o, { x: ov.x + dx / d * push, y: ov.y + dy / d * push - 2 * f * mk });
        M.Body.setAngularVelocity(o, o.angularVelocity + (dx > 0 ? 0.08 : -0.08) * f * mk);
        markHit(o, pos, { x: dx / d * 6 * f, y: dy / d * 6 * f });
        damage(o, dmg * f * ck * (vs && o.sl.mat && vs[o.sl.mat] != null ? vs[o.sl.mat] : 1));
      }
      if (fun) funBlast(pos, R);
      emit(ev || 'blast', { x: pos.x, y: pos.y, r: R });
    }

    // puidu põrked rakendatakse sammu lõpus (pärast Matteri lahendajat, kes kiiruse nullis)
    var bounces = [];
    function bounceStep() {
      while (bounces.length) { var q = bounces.shift(), v = M.Body.getVelocity(q.b); if (!q.b.sl.dead && v.y > q.v) M.Body.setVelocity(q.b, { x: v.x, y: q.v }); }
    }
    // munad, mis said puudutuse: plahvatavad sammu lõpus (kollisioonisündmuse sees keha ei eemaldata)
    var eggs = [];
    // Päevalilleseeme: hetk pärast jagunemist puruneb igal seemnel koor. Alles jääb väike raske tuum, mis lendab mitu korda kiiremini
    // sirgjooneliselt edasi, kuni esimese tabamuseni (kiirus kukub või suund muutub) või dart.steps sammu.
    function dartify(b, def) {   // seeme plahvatab kohe: alles jääb väike raske must tuum, mis sööstab otse edasi
      var dd = def.dart, v = b.velocity, sp = Math.sqrt(v.x * v.x + v.y * v.y) || 1, ns = Math.min(sp * dd.speed, dd.max);
      M.Body.scale(b, dd.k, dd.k); b.sl.r = b.circleRadius || b.sl.r * dd.k; M.Body.setDensity(b, def.density * dd.dens);
      var s = b.sl.dart = { vx: v.x / sp * ns, vy: v.y / sp * ns, k: dd.k0, t: 0, x0: b.position.x, y0: b.position.y, end: g.steps + dd.steps }; M.Body.setVelocity(b, { x: s.vx * s.k, y: s.vy * s.k });
    }
    function dartStep() {
      var cur = g.current, dd = cur && cur.splitAt != null && cur.def.dart; if (!dd) return;
      [cur.body].concat(cur.extra).forEach(function (b) {
        var v = b && b.velocity, s = b && b.sl && b.sl.dart; if (!s || !s.end) return;
        var sp = Math.sqrt(v.x * v.x + v.y * v.y);   // tabas: tuum puruneb ja kukub läbi maailma välja
        {
          var ns1 = Math.sqrt(s.vx * s.vx + s.vy * s.vy), ns2 = ns1 * s.k, dot = (v.x * s.vx + v.y * s.vy) / (sp * ns1 || 1);
          if (g.steps > s.end || sp < ns2 * 0.75 || dot < 0.95 || outOfWorld(b)) { if (g.steps <= s.end && !outOfWorld(b)) { s.shat = true; b.collisionFilter.mask = 0; } s.end = 0; } else { var u = Math.min(1, ++s.t / dd.ramp); s.k = dd.k0 + (1 - dd.k0) * u * u; M.Body.setVelocity(b, { x: s.vx * s.k, y: s.vy * s.k }); M.Body.setAngularVelocity(b, 0); }   // sirgjoon nagu oda: raskusjõud ja pöörlemine ei mõju kuni tabamuseni
        }
      });
    }
    function eggStep() {
      while (eggs.length) {
        var e = eggs.shift(), cur = g.current, ed = e.sl.eggDef, pos = { x: e.position.x, y: e.position.y };
        M.Composite.remove(world, e);
        if (cur) { var ix = cur.extra.indexOf(e); if (ix >= 0) cur.extra.splice(ix, 1); }
        blastAt(pos, ed.blastR, ed.blastDmg, ed.blastPush, null); emit('splat', { x: pos.x, y: pos.y });
      }
    }

    function explode() {
      var cur = g.current, b = cur.body, def = cur.def, pos = { x: b.position.x, y: b.position.y };
      M.Composite.remove(world, b);
      cur.exploded = true; cur.used = true; cur.fuse = 0;
      blastAt(pos, def.blastR, def.blastDmg, def.blastPush, null, null, null, cfg.bombCover);
    }

    // kas pommi plahvatus ulatuks siit millenigi (only: ainult vastased)
    g.bombReach = function (R, only) {
      var p = g.current && g.current.body && g.current.body.position; if (!p) return false;
      function near(b) { var q = b.bounds, dx = Math.max(q.min.x - p.x, 0, p.x - q.max.x), dy = Math.max(q.min.y - p.y, 0, p.y - q.max.y); return dx * dx + dy * dy < R * R; }
      return g.targets.some(function (t) { return !t.sl.dead && near(t); }) || (!only && g.blocks.some(near));
    };
    /* Meie droon: kord tasemel, pärast esimest lasku. Lendab ragulka poolt kindluse kohale, mängija puudutus (või viimane vastane) laseb lasti lahti.
     * Kõik käib füüsikasammus ja ilma juhuarvuta. air = { x, y, v, th (lasti kiik), ph: 'in' | 'out', item, t } */
    g.air = null; g.airUsed = false; g.cargo = []; var cargoHits = [];
    g.airReady = function () { return g.state === 'aim' && !g.air && !g.airUsed && g.shotsUsed > 0 && g.targets.length > 0; };
    g.callAir = function (item) {
      if (!g.airReady() || !CARGO[item]) return false;
      var x0 = 1e9, x1 = -1e9, top = GROUND_Y - 240;
      g.targets.forEach(function (t) { if (outOfWorld(t)) return; x0 = Math.min(x0, t.position.x); x1 = Math.max(x1, t.position.x); top = Math.min(top, t.bounds.min.y); });
      g.blocks.forEach(function (b) { if (!outOfWorld(b) && b.position.x > x0 - 260 && b.position.x < x1 + 260) top = Math.min(top, b.bounds.min.y); });
      if (x0 > x1) return false;
      g.airUsed = true; g.air = { x: anchor.x - 420, y: top - 60, y1: top - 175, v: 7, th: 0, thv: 0, tilt: 0, ph: 'in', item: item, t: 0, x0: x0, x1: x1 };
      g.air.px = g.air.x; g.air.py = g.air.y; g.air.pth = g.air.ptilt = 0;
      emit('air', { item: item }); return true;
    };
    g.airCan = function () { var a = g.air; return !!a && a.ph === 'in' && a.x > a.x0 - 230; };
    function cargoAt(a) { var L = 10 + CARGO[a.item].h / 2; return { x: a.x - Math.sin(a.th) * L, y: a.y + 30 + Math.cos(a.th) * L }; }
    g.cargoAt = cargoAt;
    g.dropAir = function () {
      if (!g.airCan()) return false;
      var a = g.air, c = CARGO[a.item], p = cargoAt(a), o = { density: c.density, friction: 0.7, restitution: 0.12, frictionAir: 0, collisionFilter: DYN };
      var b = c.r ? M.Bodies.circle(p.x, p.y, c.r, o) : M.Bodies.rectangle(p.x, p.y, c.w, c.h, o);
      b.sl = { kind: 'cargo', item: a.item, w: c.w, h: c.h }; M.Body.setAngle(b, a.th); M.Body.setVelocity(b, { x: a.v * 0.5, y: 1 }); M.Body.setAngularVelocity(b, a.thv * 0.5);
      M.Composite.add(world, b); g.cargo.push(b); a.ph = 'out'; a.t = 0; a.dropX = p.x;
      emit('drop', { item: a.item, x: p.x, y: p.y }); return true;
    };
    // alla lastud vineerdroon: punktid kohe, kukkudes plahvatab (kutsub vaade, robot seda ei tee)
    g.downed = function (pts) { if (g.state === 'won' || g.state === 'lost') return; g.score += pts; g.tally.drone = (g.tally.drone || 0) + pts; };
    g.wreckAt = function (x, y) { if (g.state !== 'won' && g.state !== 'lost') blastAt({ x: x, y: y }, 120, 50, 9, null); else emit('blast', { x: x, y: y, r: 90 }); };
    // mis on punktis (x, y) ees: maa, küngas, plokk või vastane
    g.solidAt = function (x, y) { return y >= GROUND_Y - 14 || M.Query.point(g.terrain.concat(g.blocks, g.targets), { x: x, y: y }).length > 0; };
    function airStep() {
      while (cargoHits.length) {   // esimene puude: arbuus ja purk lähevad puruks, pesumasin ja pott jäävad sinna, kuhu kukuvad
        var q = cargoHits.shift(), cc = CARGO[q.sl.item], pos = { x: q.position.x, y: q.position.y };
        if (cc.splat) { M.Composite.remove(world, q); g.cargo.splice(g.cargo.indexOf(q), 1); }
        blastAt(pos, cc.R, cc.dmg, cc.push, null, 'cargoBlast'); emit('cargoHit', { item: q.sl.item, x: pos.x, y: pos.y + cc.h * 0.35, r: cc.R });
      }
      for (var i = g.cargo.length - 1; i >= 0; i--) if (outOfWorld(g.cargo[i])) { M.Composite.remove(world, g.cargo[i]); g.cargo.splice(i, 1); }
      var a = g.air; if (!a) return;
      a.px = a.x; a.py = a.y; a.pth = a.th; a.ptilt = a.tilt; a.t++;
      var near = a.x > a.x0 - 330, want = a.ph === 'out' ? 9 : near ? 3.1 : 8, v0 = a.v;
      a.v += (want - a.v) * (a.ph === 'out' ? 0.022 : 0.035); a.x += a.v;
      a.y += ((a.ph === 'out' ? a.y1 - 60 - a.t * 1.6 : a.y1) - a.y) * 0.03 + Math.sin(a.t * 0.07) * 0.35;
      a.tilt += (Math.max(-0.3, Math.min(0.3, (a.v - v0) * 2.2 + (a.v - 3) * 0.022)) - a.tilt) * 0.08;
      a.thv += -Math.sin(a.th) * 0.012 + (a.v - v0) * 0.022 - a.thv * 0.025; a.th += a.thv;   // pendel konksu otsas: kiirendus jätab lasti maha
      if (a.ph === 'in' && g.airCan()) {   // kes ei puuduta: last lahti nii, et see jõuab viimase vastaseni
        var ly = GROUND_Y; g.targets.forEach(function (t) { if (Math.abs(t.position.x - a.x1) < 60) ly = Math.min(ly, t.position.y); });
        var fall = Math.sqrt(2 * Math.max(40, ly - a.y - 90) / (engine.gravity.y * engine.gravity.scale * DT * DT)); if (a.x + a.v * 0.5 * fall >= a.x1) g.dropAir();
      }
      if (a.ph === 'out' && a.t > 110 && (!anyMoving() || a.t > 330) && (a.x > a.x1 + 700 || a.t > 200)) { g.air = null; emit('airDone', {}); }
    }

    // Lennu ajal puudutus. Tagastab true, kui oskus käivitus.
    g.useAbility = function () {
      var cur = g.current;
      if (g.state !== 'fly' || !cur || !cur.body || cur.used || !cur.def.ability) return false;
      var b = cur.body, def = cur.def, v = b.velocity, sp = Math.sqrt(v.x * v.x + v.y * v.y) || 1;
      if (def.ability === 'bomb' && !cur.fuse && !g.bombReach(def.blastR)) { emit('early', { x: b.position.x, y: b.position.y }); return false; }   // tühjas õhus puudutus ei raiska pommi: lendab edasi ja plahvatab tabamisel
      cur.used = true;
      if (def.ability === 'boost') {
        var ns = Math.max(sp * def.boost, def.minSpeed);
        M.Body.setVelocity(b, { x: v.x / sp * ns, y: v.y / sp * ns });
      } else if (def.ability === 'split') {
        var ang = def.spread * Math.PI / 180;
        for (var k = 1; k < def.count; k++) {
          var a = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * ang, c = Math.cos(a), sn = Math.sin(a);
          var nb = projBody(def, cur.type, b.position.x, b.position.y);
          M.Body.setVelocity(nb, { x: v.x * c - v.y * sn, y: v.x * sn + v.y * c });
          M.Composite.add(world, nb);
          cur.extra.push(nb);
          if (def.dart) dartify(nb, def);
        }
        if (def.dart) dartify(b, def);
        cur.splitAt = g.steps;
      } else if (def.ability === 'bomb') {
        explode();
      } else if (def.ability === 'bonk') {
        // juba tabanud: suur lööklaine kohe; muidu laetakse järgmiseks tabamuseks (vt samm)
        if (cur.bonked) blastAt({ x: b.position.x, y: b.position.y }, def.bonkBig.r, def.bonkBig.dmg, def.bonkBig.push, b, 'bonk', def.bonkVs);
      } else if (def.ability === 'egg') {
        var ed = def.egg, eb = M.Bodies.circle(b.position.x, b.position.y + def.r + ed.r + 2, ed.r, { density: ed.density, friction: 0.5, restitution: 0.1, frictionAir: 0, collisionFilter: PROJ });
        eb.sl = { kind: 'projectile', type: 'egg', egg: true, eggDef: ed, r: ed.r, power: 1, vs: null };
        // muna: linnu horisontaalkiirus pooleks, otse alla
        M.Body.setVelocity(eb, { x: v.x * 0.35, y: Math.max(v.y, 0) + ed.drop });
        M.Composite.add(world, eb); cur.extra.push(eb);
        // tagasilöök: lind kergeneb, sööstab lennu suunas ja üles
        var ns2 = Math.max(sp * def.boost, def.minSpeed);
        M.Body.setVelocity(b, { x: v.x / sp * ns2, y: v.y / sp * ns2 - def.lift });
      }
      emit('ability', { type: cur.type, ability: def.ability, x: b.position.x, y: b.position.y });
      return true;
    };

    // Lennujoone punktid sihtimise ajaks (sama valem mis Matteril, õhutakistus 0).
    g.trajectory = function (px, py, n, every) {
      var p = g.clampPull(px, py), pts = [];
      // sama integraator mis Matteril: alamsammud, kiirus alamsammu kohta
      var k = cfg.substeps, sd = DT / k;
      var x = anchor.x + p.x, y = anchor.y + p.y, vx = -p.x * cfg.power / k, vy = -p.y * cfg.power / k;
      var grav = cfg.gravity * engine.gravity.scale * sd * sd;
      for (var i = 1; i <= n * every; i++) {
        for (var j = 0; j < k; j++) { vy += grav; x += vx; y += vy; }
        if (y > GROUND_Y) break;
        if (i % every === 0) pts.push({ x: x, y: y });
      }
      return pts;
    };

    g.step = function () {
      // kuul (ja killud) lendavad oma raskusega kuni esimese puuteni, siis kehtib maailma raskus
      var cf = g.current, fl = LIFT && cf && !cf.hitAt && g.state === 'fly' ? (cf.exploded ? [] : [cf.body]).concat(cf.extra) : null;
      for (var ss = 0; ss < cfg.substeps; ss++) {
        if (fl) for (var fi = 0; fi < fl.length; fi++) fl[fi].force.y -= fl[fi].mass * LIFT;
        M.Engine.update(engine, DT / cfg.substeps);
      }
      // Veeremistakistus: Matteris ring veereb lõputult. Kui ring puutub pinda, pidurdame pöörlemist;
      // hõõrdumine pinnaga aeglustab siis ka liikumist.
      var pl = engine.pairs.list, touch = {}, onLand = {};   // onLand: puutub maad või küngast (mitte plokki ega teist kildu)
      for (var pi = 0; pi < pl.length; pi++) if (pl[pi].isActive) {
        var pa = pl[pi].bodyA, pb = pl[pi].bodyB; touch[pa.id] = 1; touch[pb.id] = 1;
        if (pa.parent.isStatic && !(pa.parent.sl && pa.parent.sl.kind === 'debris')) onLand[pb.parent.id] = 1;
        if (pb.parent.isStatic && !(pb.parent.sl && pb.parent.sl.kind === 'debris')) onLand[pa.parent.id] = 1;
      }
      var rr = [].concat(g.targets, g.blocks.filter(function (x) { return x.sl.shape === 'circle'; }), g.spent, g.current && g.current.body && !g.current.exploded ? [g.current.body] : [], g.current ? g.current.extra : []);
      for (var ri = 0; ri < rr.length; ri++) {
        var rb = rr[ri];
        if (!touch[rb.id]) continue;
        if (rb.sl.kick) {   // kuul tabas rippuvat kivi: hoog piki kiikumise kaart
          var kr = rb.sl.rope, kk = rb.sl.kick; rb.sl.kick = null;
          if (kr) {
            var kx = rb.position.x - kr.ax, ky = rb.position.y - kr.ay, kl = Math.hypot(kx, ky) || 1, tx = ky / kl, ty = -kx / kl, kt = kk.x * tx + kk.y * ty, kv = Math.hypot(kk.x, kk.y);
            if (Math.abs(kt) < 0.5) kt = rb.position.x > g.anchor.x ? 0.5 : -0.5;
            kv = Math.sign(kt) * Math.max(cfg.hangMin, Math.min(cfg.hangMax, kv * cfg.hangKick)) * Math.min(1, kv / 6);
            rb.sl.kicked = g.steps + 20; M.Body.setVelocity(rb, { x: tx * kv, y: ty * kv }); emit('swing', { x: rb.position.x, y: rb.position.y, v: Math.abs(kv) }); rb.sl.thru = null; continue;
          }
        }
        if (rb.sl.thru) { var tk = rb.sl.rope ? cfg.hangKeep : cfg.rollKeep; M.Body.setVelocity(rb, { x: rb.sl.thru.x * tk, y: rb.sl.thru.y * tk }); rb.sl.thru = null; continue; }
        if (rb.sl.rope) continue;
        if (rb.sl.kind === 'block') {   // rahn: nõlvast alla kogub hoogu, tasasel maal veereb kaua. Kiirus täissammu ühikus (body.velocity on alamsammu oma)
          if (rb.isStatic || Math.abs(rb.angularVelocity) < 0.0005) continue;
          var rv = M.Body.getVelocity(rb);
          if (rv.y > 0.5 && Math.abs(rv.x) > 0.5 && rv.x * rv.x + rv.y * rv.y < cfg.rollMax * cfg.rollMax) M.Body.setVelocity(rb, { x: rv.x * cfg.rollGain, y: rv.y * cfg.rollGain });
          else M.Body.setAngularVelocity(rb, M.Body.getAngularVelocity(rb) * (1 - cfg.rollBlock));
          continue;
        }
        if (Math.abs(rb.angularVelocity) > 0.0005) M.Body.setAngularVelocity(rb, rb.angularVelocity * (1 - cfg.rollResist));
      }
      for (var di = g.debris.length - 1; di >= 0; di--) {
        var db = g.debris[di];
        if (--db.sl.life <= 0 || outOfWorld(db)) { M.Composite.remove(world, db); g.debris.splice(di, 1); if (db.isStatic) emit('rubble', { b: db }); }   // maas lebavad tükid jäävad pildile rusuks, füüsikat enam ei kuluta
        else if (!db.isStatic) {   // maa peal paigale jäänud kild lakkab füüsikat kulutamast ja hajub aja jooksul. Ploki või teise killu peal lebav ei tohi tarduda: tugi võib alt ära kukkuda ja kild jääks õhku
          var dv = db.velocity; if (dv.x * dv.x + dv.y * dv.y < 0.02 && Math.abs(db.angularVelocity) < 0.01) { if (++db.sl.rest > 20 && onLand[db.id]) M.Body.setStatic(db, true); } else db.sl.rest = 0;
        }
      }
      g.steps++;
      var i, all;
      eggStep(); dartStep(); airStep(); bounceStep(); bossStep(); propaganda(); if (fun) funStep();
      var cb = g.current;
      if (cb && cb.body && cb.def.bonk && cb.hitAt && !cb.bonked && !cb.exploded) {
        cb.bonked = true; var bk = cb.used && cb.def.bonkBig ? cb.def.bonkBig : cb.def.bonk;
        blastAt({ x: cb.body.position.x, y: cb.body.position.y }, bk.r, bk.dmg, bk.push, cb.body, 'bonk', cb.def.bonkVs);
      }
      if (dead.length) {
        // läbimurre: kui kuul purustas selle sammu jooksul ploki, taastame kiiruse (osaliselt)
        var projs = [].concat(g.current && g.current.body && !g.current.exploded ? [g.current.body] : [], g.current ? g.current.extra : []);
        for (i = 0; i < projs.length; i++) {
          var pj2 = projs[i];
          if (pj2.pre && pj2.pre.block.sl.dead) {
            var keep = cfg.pierce[pj2.pre.block.sl.mat] || 0;
            if (keep) M.Body.setVelocity(pj2, { x: pj2.pre.x * keep, y: pj2.pre.y * keep });
          }
        }
        for (i = 0; i < dead.length; i++) kill(dead[i]); dead = [];
      }
      // lõhkekastide plahvatused (ahel: plahvatus purustab järgmise kasti, mis plahvatab delay sammu pärast)
      for (i = g.blasts.length - 1; i >= 0; i--) {
        var bl = g.blasts[i];
        if (g.steps >= bl.t) { g.blasts.splice(i, 1); blastAt(bl, bl.b.r, bl.b.dmg, bl.b.push, null); }
      }
      if (dead.length) { for (i = 0; i < dead.length; i++) kill(dead[i]); dead = []; }
      // eelkiirus kehtib ainult ühe sammu
      if (g.current && g.current.body) { g.current.body.pre = null; for (i = 0; i < g.current.extra.length; i++) g.current.extra[i].pre = null; }
      all = g.blocks.concat(g.targets);
      for (i = 0; i < all.length; i++) {
        if (all[i].sl.kind === 'target' && !all[i].sl.dead) edgeSnow(all[i]);
        if (all[i].sl.lives > 1 && !all[i].sl.dead && outOfWorld(all[i])) { bossBack(all[i]); continue; }   // varuväljapääs, servast välja enam ei saa
        if (outOfWorld(all[i]) && !all[i].sl.dead) { all[i].sl.dead = true; kill(all[i]); }
      }

      if (g.state === 'fly') {
        var cur = g.current;
        g.flyT++;
        if (cur.fuse && --cur.fuse === 0) explode();
        var live = (cur.exploded ? [] : [cur.body]).concat(cur.extra).filter(function (x) { return !outOfWorld(x); });
        var fast = live.some(function (x) { return x.speed >= cfg.restSpeed; });
        g.slowT = fast ? 0 : g.slowT + 1;
        var done = !live.length || !g.targets.length || g.flyT > cfg.flyMax ||
          (cur.hitAt ? (g.slowT > 20 || g.steps - cur.hitAt > cfg.afterHitMax) : g.slowT > 45);
        if (!cur.fuse && done) { g.state = 'settle'; g.settleT = 0; g.quietT = 0; }
      } else if (g.state === 'settle') {
        g.settleT++; var lastShot = !g.queue.length;
        g.quietT = (lastShot && g.settleT > cfg.settleMax ? danger() : anyMoving()) ? 0 : (g.quietT || 0) + 1;
        // viimane kuul: kaotust ei kuulutata enne, kui ehitis on päriselt paigal (torn võib veel kukkuda), kuni 8 s
        // kõik sihtmärgid maas: võit kohe, ei oota kildude rahunemist
        if (!g.blasts.length && !g.bossQ.length && (!g.targets.length ? g.settleT > 30 : (g.settleT > 15 && (g.quietT > (lastShot ? 30 : 0) || g.settleT > (lastShot ? cfg.settleMax + 300 : cfg.settleMax))))) resolve();
      } else if (g.state === 'aim' && g.shotsUsed > 0 && !g.targets.length && level.targets && level.targets.length) {
        // viimane vastane langes alles siis, kui järgmine kuul oli juba ragulkas (hiline kukkumine): kuul läheb tagasi järjekorda ja tuleb võit
        if (g.current) g.queue.unshift(g.current.type);
        g.current = null; g.state = 'settle'; g.settleT = 0; g.quietT = 0;
      }
    };

    g.getState = function () {
      return {
        state: g.state, score: g.score, stars: stars(),
        shotsLeft: g.queue.length + (g.state === 'aim' && g.current ? 1 : 0),
        abilityReady: !!(g.state === 'fly' && g.current && g.current.def.ability && !g.current.used),
        nextType: g.current ? g.current.type : null,
        shotsUsed: g.shotsUsed, targets: g.targets.length, blocks: g.blocks.length, name: level.name || '',
        tally: JSON.parse(JSON.stringify(g.tally)), combo: g.combo, starTh: level.stars || null
      };
    };
    return g;
  }

  /* ---------- VAADE ---------- */
  function mount(el, opts) {
    opts = opts || {};
    var levels = opts.levels || [];
    var levelIndex = opts.level || 0;
    var reduced = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var canvas = document.createElement('canvas');
    // taust (taevas, pilved, linnakihid, muld) on oma lõuendil mängu lõuendi all: joonistatakse väiksema resolutsiooniga ja ainult kaamera liikudes
    // (seistes 15 korda sekundis pilvede triivi jaoks); kahe lõuendi kokkupanek on brauseri graafikakaardi töö
    var bgc = document.createElement('canvas'), bgx = bgc.getContext('2d', { alpha: false }) || bgc.getContext('2d');
    if (root.getComputedStyle && root.getComputedStyle(el).position === 'static') el.style.position = 'relative';
    bgc.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:0;background:linear-gradient(#bfe3f5,#eef7fb)';
    canvas.style.cssText = 'position:relative;z-index:1;display:block;width:100%;height:100%;touch-action:none;user-select:none;-webkit-user-select:none';
    el.appendChild(canvas); el.appendChild(bgc);   // mängu lõuend esimesena (querySelector('canvas')), kihid z-indexiga
    var ctx = canvas.getContext('2d');
    // Kaamera: s = suum, camX = vasak serv maailmas, ekraani alumine serv on alati maailma camB kõrgusel (maa all).
    var cw = 0, ch = 0, dpr = 1, s = 1, camX = 0, camSnap = true, camV = { s: 0, x: 0, b: 0 }, finger = 140, lookT = 0, lookShot = 0, insT = 0, insB = 0, watch = false, watchDx = 0, noTalk = false;   // insT/insB: kesta foto ja paneeli all olev ala (px), watch: vaatlusrežiim
    var HUD_TOP = 64, CAM_PAD = 60, camB = GROUND_Y + 50;
    var trail = [], lastTrail = [];
    // Kummi tasku: vedru, mis lastes lööb ette, lendab üle puhkeasendi ja võngub vaibudes tagasi.
    // carry: lasu algul kannab tasku kuuli kuni ragulka keskpunktini, alles siis kuul eraldub.
    var band = { x: 0, y: 0, vx: 0, vy: 0, px: 0, py: 0, carry: null }, alpha = 1;
    var BAND_K = 0.14, BAND_C = 0.2, FORK = 28, SAG = 2;   // SAG: tühi kumm ripub harude otstest veidi allpool
    function restPt() { return { x: game.anchor.x, y: game.anchor.y + SAG }; }

    /* Tegelased: squash and stretch (vaate kiht, mänguloogikat ei mõjuta).
     * def = { k, v, a }: k > 0 venib telje a suunas, k < 0 litsub. Vedru viib k tagasi sihtväärtusele
     * (kiire liikumise korral kerge venitus kiiruse suunas). Löök = järsk kiiruse muutus -> litsumine. */
    var DEF_K = 0.22, DEF_C = 0.16, GRAV = 0;   // GRAV: maailma gravitatsioon px/samm², arvutatakse laadimisel
    var KO_SQ = 6, queue = [], loadAnim = null, hitAt = {}, ghosts = [], downs = [], passed = {};
    // ootajad rõõmustavad võidul ja hetk pärast iga kukkunud vastast
    function cheering() { return game.state === 'won' || (downs.length && game.steps - downs[downs.length - 1].t < 80); }
    function newDef() { return { k: 0, v: 0, a: 0 }; }
    function kick(d, amount, axis) {
      if (reduced) return;
      if (Math.abs(amount) > Math.abs(d.k) * 0.5) d.a = axis;
      d.k = Math.max(-0.42, Math.min(0.42, d.k + amount));
    }
    function springDef(d, target, axis) {
      if (reduced) { d.k = 0; d.v = 0; return; }
      if (target > 0.01 && Math.abs(d.k) < 0.08) d.a = axis;   // venitus kiiruse suunas, kui löök on vaibunud
      d.v += -DEF_K * (d.k - target) - DEF_C * d.v;
      d.k += d.v;
    }
    function slotX(i) { return game.anchor.x - 70 - i * 58; }
    function queueR(type) { return game.cfg.projectiles[type].r * 0.8; }
    function syncQueue(jumpFirst) {
      // game.queue on ootajad (praegune on juba ragulkas). Hoiame olemasolevad, eemaldame esimese, kui see hüppas ragulkasse.
      var types = game.queue.slice();
      if (jumpFirst && queue.length) {
        var q0 = queue.shift(), a = game.anchor, T = 30;
        // ballistiline kaar ootekohast taskusse: x ühtlaselt, y gravitatsiooniga
        loadAnim = { x: q0.x, y: q0.y, vx: (a.x - q0.x) / T, vy: (a.y - q0.y) / T - 0.5 * GRAV * T, t: 0, T: T, type: game.current.type, r0: q0.r, d: q0.d };
        kick(loadAnim.d, 0.25, -Math.PI / 2);
      }
      while (queue.length > types.length) queue.pop();
      for (var i = 0; i < types.length; i++) {
        if (!queue[i]) queue[i] = { x: slotX(i), y: GROUND_Y - queueR(types[i]), vx: 0, vy: 0, air: false, d: newDef(), wait: 60 + i * 37 };
        queue[i].type = types[i]; queue[i].r = queueR(types[i]);
      }
    }
    function charStep() {
      var i, q, gy;
      for (i = 0; i < queue.length; i++) {
        q = queue[i]; gy = GROUND_Y - q.r;
        if (!q.air) {
          var dx = slotX(i) - q.x;
          q.wait--;
          var joy = cheering() && !reduced; if (joy && q.wait > 10) q.wait = 3 + (i * 5) % 9;
          if (Math.abs(dx) > 3 || (q.wait <= 0 && !reduced)) {
            // hüpe: järgmisse kohta, niisama (ootamine) või rõõmust
            var hop = Math.abs(dx) > 3 ? 3.6 : joy ? 3.4 + (i % 2) * 0.5 : 2.2 + (i % 2) * 0.6, T = 2 * hop / GRAV;
            q.vy = -hop; q.vx = Math.abs(dx) > 3 ? dx / T : 0; q.air = true;
            q.wait = 120 + ((i * 53 + game.steps) % 150);
            kick(q.d, 0.18, -Math.PI / 2);
          }
        }
        if (q.air) {
          q.vy += GRAV; q.x += q.vx; q.y += q.vy;
          if (q.y >= gy) { kick(q.d, -Math.min(0.32, q.vy * 0.09), -Math.PI / 2); q.y = gy; q.vy = 0; q.vx = 0; q.air = false; }
        }
        springDef(q.d, 0, 0);
      }
      if (loadAnim) {
        var L = loadAnim;
        L.t++; L.vy += GRAV; L.x += L.vx; L.y += L.vy;
        springDef(L.d, 0, 0);
        if (L.t >= L.T) {
          // maandumine taskus: kuul litsub, kumm vajub korraks alla
          var cd = game.current && (game.current.d = game.current.d || newDef());
          if (cd) { cd.k = L.d.k; cd.v = L.d.v; cd.a = L.d.a; kick(cd, -0.22, -Math.PI / 2); }
          band.vy += 3.5; band.y = game.anchor.y + SAG;
          loadAnim = null;
        }
      }
      // ragulkas ootav kuul
      if (game.current && !game.current.body) springDef(game.current.d = game.current.d || newDef(), 0, 0);
      // lendavad ja seisvad tegelased: löök = järsk kiiruse muutus
      var list = game.targets.concat(game.spent), cur = game.current;
      if (cur && cur.body && !cur.exploded) list.push(cur.body);
      if (cur) list = list.concat(cur.extra);
      for (i = 0; i < list.length; i++) {
        var b = list[i], d = b.sl.def || (b.sl.def = newDef());
        if (b.vx0 != null) {
          var dvx = b.velocity.x - b.vx0, dvy = b.velocity.y - b.vy0, dv = Math.sqrt(dvx * dvx + dvy * dvy);
          if (dv > 1.2) kick(d, -Math.min(0.38, dv * 0.03), Math.atan2(dvy, dvx));
        }
        var sp = b.speed, proj = b.sl.kind === 'projectile';
        springDef(d, Math.min(proj ? 0.2 : 0.1, sp * (proj ? 0.011 : 0.006)), Math.atan2(b.velocity.y, b.velocity.x));
        b.vx0 = b.velocity.x; b.vy0 = b.velocity.y;
      }
    }
    var game = null, raf = 0, last = 0, acc = 0, destroyed = false;
    var drag = null, pull = null, fx = [], floats = [], rings = [], shake = 0, shakeT = 0, introT = 0, paused = false;
    var images = {};
    var audio = opts.audio || null;
    var best = [];
    if (opts.storageKey) { try { best = JSON.parse(root.localStorage.getItem(opts.storageKey) || '[]'); } catch (e) { best = []; } if (!Array.isArray(best)) best = []; best = best.map(function (v) { return Math.max(0, Math.min(3, Math.floor(+v) || 0)); }); }
    function saveBest(stars) {
      if (!(stars > (best[levelIndex] || 0))) return;
      best[levelIndex] = stars;
      if (opts.storageKey) { try { root.localStorage.setItem(opts.storageKey, JSON.stringify(best)); } catch (e) {} }
    }

    // pildid joonistatakse ImageBitmapina: <img> elemendi dekodeerimise vahemälu ei kuku iga kaader ümber (tarkvaralõuend)
    function bmp(im, cb) { if (root.createImageBitmap) root.createImageBitmap(im).then(cb, function () { cb(im); }); else cb(im); }
    Object.keys(opts.sprites || {}).forEach(function (k) {
      var img = new Image();
      img.onload = function () { bmp(img, function (b) { images[k] = b; }); };
      img.src = opts.sprites[k];
    });

    // efektipildid (opts.effects: { blast, split, bonk }): lühike animatsioon sündmuse kohas
    var fxImg = {}, fxs = [], fallen = [], EGGT = [1, 2, 4, 13, 20, 27, 35];   // EGGT: muna plahvatuse kaadrite lõpud sammudes
    // Kõnemullid (opts.quips: { target, tv, speaker }: tekstide loendid) ja esiletõst (api.highlight)
    var quips = opts.quips || null, bubbles = [], quipN = {}, lastQuip = -999, lastTalk = 0, hl = null, said = {};
    var TR = opts.t || function (x) { return x; };
    // kõnemull: kind = target | tv | speaker | ours; ctx = olukord (start, near, hit, fall, last, tvdown)
    var TXT_CPS = 0.42;   // tähte sammu kohta (umbes 25 sekundis): tekst ilmub silmale jälgitavalt, suu liigub samas taktis
    // puänt: enne viimast lauset on väike paus (nali vajab hingetõmmet); cutAt = mitu tähte tuleb enne pausi
    var PAUS = 30;
    function cutAt(txt) { var c = 0, m, re = /[.!?] (?=\S{1,})/g; while ((m = re.exec(txt))) c = m.index + 1; return c; }
    function typeLen(txt) { return txt.length / TXT_CPS + (cutAt(txt) ? PAUS : 0); }
    function shownN(bb) { var n = Math.max(0, (bb.t - 7) * TXT_CPS); return !bb.cut || n <= bb.cut ? n : Math.max(bb.cut, n - PAUS * TXT_CPS); }
    function onScreen(t) { var p = toScreen(t.position.x, t.position.y); return p.x > 6 && p.x < cw - 6 && p.y > 0 && p.y < ch; }
    function bubble(kind, id, txt, ctx) {
      for (var i = 0; i < bubbles.length; i++) if (bubbles[i].id === id) { if (ctx === 'last') { bubbles.splice(i, 1); break; } return; }
      if (bubbles.length >= 3) bubbles.shift();
      var shout = kind === 'speaker' || ctx === 'last' || kind === 'ours';
      bubbles.push({ kind: kind, id: id, txt: txt, t: 0, off: 0, ctx: ctx || '', shout: shout, life: Math.max(kind === 'target' ? 110 : 120, 60 + typeLen(txt) + txt.length * 1.9), seed: Math.random() * 6.28, cut: kind === 'tv' ? 0 : cutAt(txt) });
      var nb = bubbles[bubbles.length - 1], p1 = nb.cut ? txt.slice(0, nb.cut) : txt;
      if (audio && audio.talk && kind !== 'ours') audio.talk(id, kind === 'target' ? ((liveList().filter(function (t) { return t.id === id; })[0] || { sl: {} }).sl.who || 'foe-9') : nb.voice = kind, ctx || '', p1.length / TXT_CPS / 60, p1);   // jutt käib tähtede ilmumise taktis, puänt algab pärast pausi uuesti
      lastQuip = game.steps; if (kind === 'target') lastTalk = game.steps;
    }
    // järjekord algab juhuslikust kohast ja jätkub järgmisel tasemel, nii ei kordu sama lause (bossi etapid käivad alati algusest)
    function pick(list, key) { if (!list || !list.length) return null; if (quipN[key] == null) quipN[key] = /:phase/.test(key) ? 0 : Math.floor(Math.random() * list.length); quipN[key]++; return list[(quipN[key] - 1) % list.length]; }
    function quip(kind, id) { var l = quips && quips[kind]; var x = pick(l, kind); if (x) bubble(kind, id, x); }
    // vastase oma fraas olukorra järgi; kui tegelasel pole, siis üldine vabandus (ainult tabamusel)
    function say(t, ctx) {
      if (!quips || !t || t.sl.dead || !onScreen(t) || (ctx !== 'hit' && ctx !== 'last' && !staysIn(t))) return false;   // räägib ainult see, keda on näha
      var w = t.sl.who, l = quips.who && w && quips.who[w] && quips.who[w][ctx];
      if (ctx === 'hit' && t.sl.hp / t.sl.maxHp < 0.6 && quips.who && w && quips.who[w] && quips.who[w].hurt && (quipN[w + ':hit'] || 0) % 2) { l = quips.who[w].hurt; ctx = 'hurt'; }   // haavatult kaebab
      var by = 'by:' + (game.current ? game.current.type : ''), lb = quips.who && w && quips.who[w] && quips.who[w][by], ks = by + w;
      if ((ctx === 'hit' || ctx === 'hurt') && lb && !said[ks]) { said[ks] = 1; l = lb; }   // esimene tabamus selle kuuliga: nali just selle kuuli kohta
      var x = l ? pick(l, w + ':' + (l === lb ? by : ctx)) : ctx === 'hit' ? pick(quips.target, 'target') : null;
      if (!x) return false;
      bubble('target', t.id, x, ctx); return true;
    }
    // püstises vaates sõidab kaamera pärast lasku ragulka juurde tagasi: kaugemate vastaste mull jääks ekraani serva rippuma
    function staysIn(t) { if (cw >= ch * 0.8) return true; var near = 1e9; liveList().forEach(function (q) { near = Math.min(near, q.position.x); }); return t.position.x < near + 170; }
    function liveList() { return game.targets.filter(function (t) { return !t.sl.dead; }); }
    // kahekõne: üks ütleb, teine vastab kohe, kui lause on loetud; kõige vähem kuuldud paar läheb esimesena
    var duoN = {}, reply = null, shownStart = 0, mis = { q: [], hit: true, row: 0, n: 0 }, mute = false;
    function duo() {
      if (!quips || !quips.duos) return false; var al = liveList().filter(function (t) { return t.sl.who && onScreen(t) && staysIn(t); }), best = null, bn = 1e9;
      quips.duos.forEach(function (d, i) {
        if (/flamingo|фламинго|фламінго/i.test(d[2]) && levelIndex < 3) return; if (d[4] && !game.blocks.some(function (b) { return b.sl.mat === d[4] && !b.sl.dead; })) return; var n = (duoN[i] || 0) + Math.random() * 0.5; if (n >= bn) return;
        var A = al.filter(function (t) { return t.sl.who === d[0]; }).sort(function () { return Math.random() - 0.5; }), B = al.filter(function (t) { return t.sl.who === d[1] && t !== A[0]; }); if (!A.length || !B.length) return;
        bn = n; best = [i, A[0], B.sort(function (p, q) { return Math.abs(p.position.x - A[0].position.x) - Math.abs(q.position.x - A[0].position.x); })[0]];
      });
      if (!best) return false; var q = quips.duos[best[0]]; duoN[best[0]] = (duoN[best[0]] || 0) + 1; chat(best[1], best[2], q[2], q[3]); return true;
    }
    function chat(a, b, x, y) { bubble('target', a.id, x, 'idle'); reply = { id: b.id, a: a.id, txt: y, at: game.steps + Math.round(7 + typeLen(x) + 40) }; }   // vastaja mõtleb hetke
    // reaktsioon mängija tegevusele (quips.reakt): kaks lähimat nähtavat vastast vahetavad paar sõna; iga põhjus kõige rohkem kord taseme jooksul
    function noteReakt(k) { if (quips && quips.reakt && quips.reakt[k] && !said['re:' + k]) { said['re:' + k] = 1; mis.q.push(k); } }
    function reaktsioon() {
      var al = liveList().filter(function (t) { return onScreen(t) && staysIn(t); }), k = mis.q[0]; if (al.length < 2) { if (liveList().length < 2) mis.q = []; return false; }
      var a = al[Math.floor(Math.random() * al.length)], b = al.filter(function (t) { return t !== a; }).sort(function (p, q) { return Math.abs(p.position.x - a.position.x) - Math.abs(q.position.x - a.position.x); })[0], d = pick(quips.reakt[k], 're:' + k);
      mis.q.shift(); chat(a, b, d[0], d[1]); return true;
    }
    // tõsine pilk: viimane ellujääja vaatab hetke otse mängijale, siis ütleb oma lause
    var stare = null, pot = null, potImg = null;
    if (opts.potArt) { var pi = new Image(); pi.onload = function () { potImg = pi; }; pi.src = opts.potArt; }
    /* Langenud sõduri keedupott kukub hetk hiljem taevast lähima ellujääja pähe, katab silmad ja libiseb siis maha. Ainult pilt: füüsikat, punkte ega raskust ei muuda.
     * Igal kolmandal tasemel ja kord taseme jooksul, muidu läheb nali vanaks. */
    function potDrop(d, al) {
      if (!quips || !quips.pott || !potImg || pot || said.pott || levelIndex % 3 !== 1 || d.who !== 'foe-9' || !al.length) return;
      var v = al.filter(function (t) { return onScreen(t) && !(t.sl.lives > 1); }).sort(function (a, b) { return Math.abs(a.position.x - d.x) - Math.abs(b.position.x - d.x); })[0]; if (!v) return;
      said.pott = 1; pot = { id: v.id, ph: 0, t: -46, y: -470, vy: 0, a: 0.5 };
    }
    function drawPot(dt) {
      var P = pot, b = bodyById(P.id), ok = b && !b.sl.dead && game.targets.indexOf(b) >= 0; P.t += dt;
      if (P.t < 0) { if (!ok) pot = null; return; }
      if (P.ph < 2 && ok) { P.hx = b.rx; P.hy = b.ry; P.r = b.sl.r; } else if (P.ph < 2) { if (P.hx == null) { pot = null; return; } P.ph = 2; P.t = 0; P.x = P.hx; P.y0 = P.hy; }
      var x = P.hx, y, a = P.a, r = P.r;
      if (P.ph === 0) {
        P.vy += 0.62 * dt; P.y += P.vy * dt; P.a = a = 0.5 * Math.cos(P.t * 0.12);
        if (P.y >= 0) {
          P.ph = 1; P.t = 0; P.y = 0; if (b.sl.def) kick(b.sl.def, 0.34, Math.PI / 2); if (audio) { audio.play('hit:cage', 0.9); } if (!reduced) shake = Math.max(shake, 4);
          burst('spark', 6, x, P.hy - r, { sp: 4, r: 7, life: 26, col: '#ffe066' }); stare = null; for (var i = bubbles.length - 1; i >= 0; i--) if (bubbles[i].id === P.id) bubbles.splice(i, 1); P.say = 1;
        }
      }
      if (P.ph === 1) {   // istub silmadel: kõlksub ja jääb viltu; lause tuleb pärast vaikust
        P.a = a = 0.09 + 0.34 * Math.exp(-P.t / 11) * Math.cos(P.t * 0.62); if (P.say && P.t > 34) { P.say = 0; var q = pick(quips.pott, 'pott'); if (q && !mute) bubble('target', P.id, q, 'pott'); }
        if (P.t > 215) { P.ph = 2; P.t = 0; P.x = P.hx; P.y0 = P.hy; if (b && b.sl.def) kick(b.sl.def, -0.2, Math.PI / 2); }
      }
      if (P.ph === 2) { x = P.x + 2.4 * P.t; y = P.y0 + r * 0.2 - 6.4 * P.t + 0.22 * P.t * P.t; a = 0.09 + 0.07 * P.t; if (y > GROUND_Y + 260) { pot = null; return; } }
      else y = P.hy + r * 0.2 + P.y;
      var k = 2.3 * r / 175; ctx.save(); ctx.translate(x, y); ctx.rotate(a + (P.ph < 2 && b ? (b.ra || 0) : 0)); ctx.scale(k, k); ctx.drawImage(potImg, -112, -112); ctx.restore();
    }
    function quipTick() {
      if (stare && (game.state === 'won' || game.state === 'lost')) stare = null;
      if (stare) { if (game.steps >= stare.at) { var sg = bodyById(stare.id); stare = null; if (sg && !sg.sl.dead && quips && !mute) say(sg, 'last'); } return; }
      if (reply && game.state !== 'aim') reply = null;
      if (reply && game.steps >= reply.at) { var rp = reply, rb = bodyById(rp.id), ra = bodyById(rp.a); reply = null; if (rb && ra && !rb.sl.dead && !ra.sl.dead) bubble('target', rp.id, rp.txt, 'idle'); }
      if (reply) return;
      if (!quips || mute || game.state === 'won' || game.state === 'lost') return;
      if (game.state === 'aim' && mis.n !== game.shotsUsed) {   // eelmine lask on lõppenud
        mis.n = game.shotsUsed; mis.row = mis.hit ? 0 : mis.row + 1; mis.hit = false;
        if (mis.row >= 2) noteReakt('mooda'); if (!game.queue.length && game.level.shots.length > 2) noteReakt('viimane');
      }
      if (game.state === 'aim' && mis.q.length && !bubbles.length && !pull && game.steps > 70 && reaktsioon()) { said.start = 1; return; }
      if (game.state === 'aim' && !pull && idleT > 1500) noteReakt('vaikus');
      var st = game.steps, free = st - lastQuip > 70 && bubbles.length < 2;
      // taseme algus: nimega tegelane (mitte sõdur) ütleb oma lause
      if (!said.start && game.state === 'aim' && st > 70) {
        said.start = 1;
        var al = liveList().filter(onScreen), named = al.filter(function (t) { return t.sl.who && t.sl.who !== 'foe-9'; });
        var who = (named.length ? named : al)[(levelIndex + st) % Math.max(1, (named.length ? named : al).length)];
        if (!((levelIndex + shownStart++) % 2 === 0 && duo()) && who) say(who, 'start');   // iga teine kord alustab kahekõne
      }
      if (game.state === 'fly' && game.current && game.current.body && free) {
        var pb = game.current.body, ts = liveList();
        for (var i = 0; i < ts.length; i++) {
          var t = ts[i], dx = t.position.x - pb.position.x, dy = t.position.y - pb.position.y, d = Math.sqrt(dx * dx + dy * dy);
          var k = 'near:' + t.id + ':' + game.shotsUsed;
          if (d < (t.sl.r || 26) + 80 && d > (t.sl.r || 26) + 20 && !said[k] && !(hitAt[t.id] > st - 40)) { said[k] = 1; if (say(t, 'near')) break; }
        }
      }
      // kukkumine: vastane liigub kiiresti, aga teda pole äsja tabatud
      if (free && game.shotsUsed > 0) {
        var ts2 = liveList();
        for (var j = 0; j < ts2.length; j++) {
          var u = ts2[j], v = u.velocity, sp = Math.sqrt(v.x * v.x + v.y * v.y) * game.cfg.substeps, kf = 'fall:' + u.id + ':' + game.shotsUsed;
          if (sp > 4 && !said[kf] && !(hitAt[u.id] > st - 30)) { said[kf] = 1; if (say(u, 'fall')) break; }
        }
      }
      var al2 = liveList(), named2 = al2.filter(function (t) { return t.sl.who && onScreen(t); });
      // sihtimine: kui kumm on pingul, keegi hirmuga või kiusab (üks kord lasu kohta)
      if (game.state === 'aim' && pull && free && !said['aim:' + game.shotsUsed] && Math.sqrt(pull.x * pull.x + pull.y * pull.y) > game.cfg.maxPull * 0.55 && named2.length) {
        said['aim:' + game.shotsUsed] = 1; say(named2[(game.shotsUsed * 3 + levelIndex) % named2.length], 'aim');
      }
      // ootamine: kui keegi pole ammu rääkinud, lobisevad omavahel
      if (game.state === 'aim' && st - lastTalk > 270 && st - lastQuip > 60 && bubbles.length === 0 && named2.length && st > 200) {
        if ((st / 270 | 0) % 3 && duo()) return;
        var iw = named2[((st / 330 | 0) + levelIndex) % named2.length]; if (!say(iw, 'idle')) lastTalk = st;
      }
      // lask lõppes: kuul lendas lähedalt mööda ja ei tabanud, see vastane irvitab
      if (game.state === 'aim' && !said['miss:' + game.shotsUsed] && game.shotsUsed > 0) {
        said['miss:' + game.shotsUsed] = 1;
        for (var mi = 0; mi < al2.length; mi++) { var mt = al2[mi]; if (passed[mt.id] != null && st - passed[mt.id] < 240 && !(hitAt[mt.id] >= shotStartAt)) { if (say(mt, 'miss')) break; } }
      }
      // propaganda: teler ja valjuhääldi räägivad aeg-ajalt ise
      if (st > 100 && st % 260 === 0 && !bubbles.length) {
        var srcs = game.blocks.filter(function (b) { return (b.sl.mat === 'tv' || b.sl.mat === 'speaker') && !b.sl.dead; });
        if (srcs.length) { var b = srcs[(st / 260 | 0) % srcs.length]; quip(b.sl.mat, b.id); }
      }
    }
    function quipEvent(type, d) {
      if (type === 'launch') mis.hit = false; if (type === 'break' || (type === 'hit' && d.kind === 'target')) mis.hit = true;
      if (type === 'break' && (d.mat === 'barrel' || d.mat === 'fuel')) noteReakt('bensiin');
      if (quips && type === 'lost') { var gl = liveList().filter(function (t) { return t.sl.who; }); if (gl.length) { bubbles = []; say(gl[0], 'gloat'); } return; }   // kaotus: ellujäänu irvitab
      if (!quips || game.state === 'won' || game.state === 'lost') return;
      if (type === 'hit' && d.kind === 'target' && game.steps - lastQuip > 50) { var t = bodyById(d.id); if (t) say(t, 'hit'); }
      if (type === 'bossPhase') { var bt = bodyById(d.id); if (bt) { for (var bi = bubbles.length - 1; bi >= 0; bi--) if (bubbles[bi].id === bt.id) bubbles.splice(bi, 1); say(bt, 'phase' + (d.phase + 1)); } }
      if (type === 'targetDown') {
        var al = liveList();
        potDrop(d, al);
        if (al.length === 1 && !said.last) { said.last = 1; stare = { id: al[0].id, at: game.steps + (pot && pot.id === al[0].id ? 400 : 52) };   // pott kukub vaikusesse
          for (var sb = bubbles.length - 1; sb >= 0; sb--) if (bubbles[sb].id === al[0].id) bubbles.splice(sb, 1); }   // jääb üksi: vaatab enne vaikides mängijale otsa
        else if (al.length > 1) {   // lähim naaber ehmub
          var nb = null, nd = 460 * 460; al.forEach(function (t) { var q = Math.pow(t.position.x - d.x, 2) + Math.pow(t.position.y - d.y, 2); if (q < nd) { nd = q; nb = t; } });
          if (nb && game.steps - lastQuip > 30) say(nb, 'down');
        }
      }
      if (type === 'break' && d.mat === 'tv' && quips.tvdown) {
        var best = null, bd = 1e9; liveList().forEach(function (t) { var dd = Math.abs(t.position.x - d.x) + Math.abs(t.position.y - d.y); if (dd < bd) { bd = dd; best = t; } });
        var x = pick(quips.tvdown, 'tvdown'); if (best && x && bd < 400) bubble('target', best.id, x, 'tvdown');
      }
      if (type === 'break' && (d.mat === 'barrel' || d.mat === 'fuel') && quips.boom) {
        var bb2 = null, bd2 = 1e9; liveList().forEach(function (t) { var dd = Math.abs(t.position.x - d.x) + Math.abs(t.position.y - d.y); if (dd < bd2) { bd2 = dd; bb2 = t; } });
        var x2 = pick(quips.boom, 'boom'); if (bb2 && x2 && bd2 < 500 && game.steps - lastQuip > 20) bubble('target', bb2.id, x2, 'boom');
      }
      if (type === 'launch') recoilV = -1.5;
      if (type === 'launch' && !tapNew[d.type] && quips.launch && quips.launch[d.type] && game.shotsUsed % 2 === 1 && game.current && game.current.body) { var lq = pick(quips.launch[d.type], 'launch:' + d.type); if (lq) bubble('ours', game.current.body.id, lq, 'launch'); }
      if (type === 'ability' && quips.ours && quips.ours[d.type] && game.current && game.current.body) bubble('ours', game.current.body.id, quips.ours[d.type], 'ours');
    }
    function bodyById(id) {
      var l = game.blocks.concat(game.targets);
      if (game.current && game.current.body) l.push(game.current.body);
      for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i];
      return null;
    }
    function wrapText(txt, maxW) {
      var w = txt.split(' '), lines = [], cur = '';
      for (var i = 0; i < w.length; i++) {
        var t = cur ? cur + ' ' + w[i] : w[i];
        if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w[i]; } else cur = t;
      }
      if (cur) lines.push(cur);
      return lines;
    }
    // bossi elud: südamed pea kohal, elu riba all
    function bossPips(b, inv) {
      var r = b.sl.r, y = b.ry - r - 22, n = b.sl.maxLives, w = 22, x0 = b.rx - (n - 1) * w / 2;
      ctx.save(); ctx.lineJoin = 'round';
      for (var i = 0; i < n; i++) {
        var on = i < b.sl.lives, x = x0 + i * w, k = on ? 1 : 0.8;
        ctx.beginPath(); ctx.moveTo(x, y + 6 * k); ctx.bezierCurveTo(x - 11 * k, y - 2 * k, x - 6 * k, y - 11 * k, x, y - 5 * k); ctx.bezierCurveTo(x + 6 * k, y - 11 * k, x + 11 * k, y - 2 * k, x, y + 6 * k);
        ctx.fillStyle = on ? (inv ? '#ffd54a' : '#cd3627') : '#f6ecd2'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#341919'; ctx.stroke();
      }
      var bw = 56, hp = Math.max(0, b.sl.hp / b.sl.maxHp);
      ctx.fillStyle = '#341919'; ctx.fillRect(b.rx - bw / 2 - 2, y + 10, bw + 4, 8);
      ctx.fillStyle = '#f6ecd2'; ctx.fillRect(b.rx - bw / 2, y + 12, bw, 4);
      ctx.fillStyle = '#cd3627'; ctx.fillRect(b.rx - bw / 2, y + 12, bw * hp, 4);
      ctx.restore();
    }
    // mulli kuju: ümar (tavaline) või sakiline (hüüe); w,h mulli mõõdud, tail = saba tipp
    function bubblePath(x, y, w, h, tx, tipX, tipY, shout, wob) {
      ctx.beginPath();
      if (shout) {
        var cx = x + w / 2, cy = y + h / 2, rx = w / 2 + 8, ry = h / 2 + 8, n = Math.max(14, Math.round((w + h) / 14));
        for (var i = 0; i <= n * 2; i++) {
          var a = i / (n * 2) * Math.PI * 2, rr = i % 2 ? 0.86 : 1.0 + 0.03 * Math.sin(wob + i);
          var px = cx + Math.cos(a) * rx * rr, py = cy + Math.sin(a) * ry * rr;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        if (tipY > y + h - 3) ctx.moveTo(tx + 9, y + h - 4), ctx.lineTo(tipX, tipY), ctx.lineTo(tx - 9, y + h - 4), ctx.closePath();   // sama suund kui kehal, et täide ei jätaks auku
      } else {
        var r = Math.min(14, h / 2);
        ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        if (tipY > y + h + 1) { ctx.lineTo(tx + 8, y + h); ctx.quadraticCurveTo(tx + 3, y + h + 4, tipX, tipY); ctx.quadraticCurveTo(tx - 4, y + h + 3, tx - 8, y + h); }
        ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
      }
    }
    function drawBubbles() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var topY = HUD_TOP + 8 + (insT && game.state === 'aim' && !looking() ? insT : 0), bt = paused ? 0 : fxd;   // HUD-i ja luurefoto alla
      // 1. paigutus uuemast vanemani: uus jääb rääkija kohale, vanem nihkub tema kohale üles, et ei kattuks
      var placed = [], L = [];
      for (var i = bubbles.length - 1; i >= 0; i--) {
        var bb = bubbles[i], body = bodyById(bb.id);
        if (body) {
          bb.x = body.rx != null ? body.rx : body.position.x; bb.y = (body.ry != null ? body.ry : body.position.y) - (body.sl.r || body.sl.h / 2 || 20);
          // mull seisab maailma küljes (liigub täpselt koos taustaga); rääkijale läheb järele alles siis, kui too on päriselt paigast läinud; lendavale kuulile ei lähe
          if (bb.ax == null) { bb.ax = bb.x; bb.ay = bb.y; }
          var fdx = bb.x - bb.ax, fdy = bb.y - bb.ay; if (body.sl.kind !== 'projectile' && Math.abs(fdx) + Math.abs(fdy) > 16) bb.go = true;
          if (bb.go) { var kf = 1 - Math.pow(0.86, bt); bb.ax += fdx * kf; bb.ay += fdy * kf; if (Math.abs(fdx) + Math.abs(fdy) < 1) bb.go = false; }
        } else if (bb.ax == null) { bb.ax = bb.x; bb.ay = bb.y; }
        if (bb.x == null || (bb.t += bt) > bb.life) { bubbles.splice(i, 1); continue; }
        if (bb.cut && bb.voice && !bb.p2 && bb.t > 7 + bb.cut / TXT_CPS + PAUS) { bb.p2 = 1; var t2 = bb.txt.slice(bb.cut + 1); audio.talk(bb.id, bb.voice, bb.ctx, t2.length / TXT_CPS / 60, t2); }
        var ap = toScreen(bb.ax, bb.ay), p = body && body.sl.kind !== 'projectile' ? toScreen(bb.x, bb.y) : ap, fs = Math.round(Math.max(12, Math.min(16, cw / 60))) + (bb.shout ? 1 : 0), font = '400 ' + (fs + 1) + 'px "AK Display", Rubik, system-ui, sans-serif';
        ctx.font = font;
        var pre = bb.kind === 'tv' ? TR('UUDISED') + ': ' : '', mw = Math.min(190, cw * 0.42);
        if (!bb.lay || bb.lay.font !== font || bb.lay.mw !== mw) { var ls0 = wrapText(pre + bb.txt, mw); bb.lay = { font: font, mw: mw, lines: ls0, tw: Math.max.apply(null, ls0.map(function (l) { return ctx.measureText(l).width; })) }; }   // paigutus arvutatakse üks kord
        var lines = bb.lay.lines, tw = bb.lay.tw, pad = bb.shout ? 12 : 9, bw = Math.ceil(tw) + pad * 2 + (bb.shout ? 6 + (lines.length - 1) * 12 : 0), bh = Math.round(lines.length * fs * 1.22) + pad * 2;
        var bx = Math.max(8, Math.min(cw - bw - 8, ap.x - bw / 2)), by = Math.max(topY, Math.min(ch - insB - bh - 10, ap.y - bh - 22)), by0 = by, sp = bb.shout ? 10 : 4;
        // pea kohal pole ruumi: mull läheb rääkija kõrvale, mitte näo peale (külg valitakse üks kord)
        var hr = body && body.sl.r ? body.sl.r * s : 0, side = 0;
        if (hr && by + bh > ap.y + 4) { if (!bb.side) bb.side = ap.x + hr + 16 + bw < cw - 8 ? 1 : ap.x - hr - 16 - bw > 8 ? -1 : 0; side = bb.side || 0; }
        var oxT = side ? (side > 0 ? ap.x + hr + 16 : ap.x - hr - 16 - bw) - bx : 0; if (bb.ox == null || bb.t < 2) bb.ox = oxT; else { bb.ox += (oxT - bb.ox) * (1 - Math.pow(0.78, fxd)); if (Math.abs(oxT - bb.ox) < 0.5) bb.ox = oxT; }
        bx = Math.max(8, Math.min(cw - bw - 8, bx + bb.ox));
        for (var k = 0; k < placed.length; k++) { var q = placed[k]; if (bx < q[0] + q[2] + sp && bx + bw + sp > q[0] && by < q[1] + q[3] + sp && by + bh + sp > q[1]) by = q[1] - bh - sp - 6; }
        if (by < topY) { by = topY; bb.life = Math.min(bb.life, bb.t + 14); }   // ruumi pole: vanem mull hajub, uus jääb loetavaks
        placed.push([bx, by, bw, bh]);
        var oy = by - by0; if (bb.oy == null || bb.t < 2) bb.oy = oy; else { bb.oy += (oy - bb.oy) * (1 - Math.pow(oy < bb.oy ? 0.45 : 0.7, fxd)); if (Math.abs(oy - bb.oy) < 0.5) bb.oy = oy; }   // ainult virna nihe on pehme
        bb.lx = bx; bb.ly = by0 + bb.oy;
        if (body && (p.x < -8 || p.x > cw + 8)) { if (++bb.off > 8) bb.life = Math.min(bb.life, bb.t + 14); } else bb.off = 0;   // rääkija läks kaadrist välja: mull hajub
        L.push({ bb: bb, p: p, fs: fs, font: font, pre: pre, lines: lines, pad: pad, bw: bw, bh: bh });
      }
      // 2. joonistus vanemast uuemani (uus on peal)
      for (var n = L.length - 1; n >= 0; n--) {
        var o = L[n], bb = o.bb, p = o.p, bw = o.bw, bh = o.bh, pad = o.pad, fs = o.fs, lines = o.lines, pre = o.pre, T = bb.t;
        // kast ja tekst on ühel ja samal ekraanipikslil, seega ei liigu tekst kasti sees
        var bx = Math.round(bb.lx * dpr) / dpr, by = Math.round(bb.ly * dpr) / dpr;
        // sisse: hüppab välja vedruna (lai ja madal, siis kõrge ja kitsas, siis paigal); välja: tõmbub kokku ja tõuseb
        var pop = reduced || T > 18 ? Math.min(1, T / 6) : 1 - Math.exp(-T / 3) * Math.cos(T * 0.6), j = reduced || T > 18 ? 0 : 0.16 * Math.exp(-T / 4.5) * Math.sin(T * 0.85);   // hüppab välja ja jääb kiiresti paigale
        var out = bb.t > bb.life - 14 ? (bb.life - bb.t) / 14 : 1, oe = out * out * (3 - 2 * out), sx = pop * (1 + j), sy = pop * (1 - j);   // välja: ainult hajub ja tõuseb täispikslite kaupa, ei kahane (kahanev tekst virvendab)
        var shake = bb.shout && !reduced && T < 30 ? Math.sin(T * 0.9) * 2.6 * Math.exp(-T / 10) : 0, rot = bb.shout && !reduced && T < 30 ? Math.sin(T * 0.5) * 0.03 * Math.exp(-T / 12) : 0;   // värin ainult alguses, siis tekst seisab
        bb.box = [bx, by, bw, bh];
        var tx = Math.max(bx + 16, Math.min(bx + bw - 16, p.x)), tg = Math.min(1, T / 7), noTail = !!bb.side || p.y - 4 <= by + bh + 3, tip0 = !noTail ? Math.min(p.y - 4, by + bh + 16) : by + bh - (bb.shout ? 4 : 0), tipX = noTail ? tx : tx + (p.x + (tx - p.x) * 0.2 - tx) * tg, tipY = by + bh + (tip0 - by - bh) * tg;   // saba kasvab rääkija poole
        var bg = bb.kind === 'tv' ? '#1d3557' : bb.kind === 'speaker' ? '#ffd54a' : bb.kind === 'ours' ? '#ffd500' : '#fff8e7', fg = bb.kind === 'tv' ? '#ffffff' : bb.kind === 'target' ? '#8e2117' : '#341919';
        ctx.save(); ctx.globalAlpha = Math.max(0, oe);
        if (Math.abs(sx - 1) > 0.002 || Math.abs(sy - 1) > 0.002 || Math.abs(shake) > 0.05 || Math.abs(rot) > 0.0005) { ctx.translate(tipX + shake, tipY); ctx.rotate(rot); ctx.scale(sx, sy); ctx.translate(-tipX, -tipY); }
        ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.save(); ctx.translate(2, 3); bubblePath(bx, by, bw, bh, tx, tipX, tipY, bb.shout, Math.min(T, 20) * 0.2); ctx.fill(); ctx.restore();
        ctx.fillStyle = bg; ctx.strokeStyle = '#5a3423'; ctx.lineWidth = 3.6; ctx.lineJoin = 'round';   // kontuur enne, täide peale: saba ja keha sulavad kokku
        bubblePath(bx, by, bw, bh, tx, tipX, tipY, bb.shout, Math.min(T, 20) * 0.2); ctx.stroke(); ctx.fill();
        // tekst ilmub täht-tähelt: täht kukub ülalt, paisub üle ja vajub paika; hüüdes käib pärast tekstist üks laine läbi
        ctx.font = o.font; var shown = reduced ? 1e9 : shownN(bb), used = 0, total = pre.length + bb.txt.length;
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        var wave = bb.shout && !reduced ? (T - 7 - total / TXT_CPS - (bb.cut ? PAUS : 0) - 14) * 0.5 : -1; if (wave > total + 6) wave = -1;
        for (var li = 0; li < lines.length; li++) {
          var ln = lines[li], ly = by + Math.round(pad + li * fs * 1.22), st0 = used; used += ln.length + 1;
          var vis = Math.max(0, Math.min(ln.length, Math.ceil(shown - st0))); if (!vis) continue;
          if (!bb.lay.cx) bb.lay.cx = []; var cx = bb.lay.cx[li];
          if (!cx) { cx = bb.lay.cx[li] = []; for (var ck = 0; ck <= ln.length; ck++) cx.push(ctx.measureText(ln.slice(0, ck)).width); }   // tähtede kohad mõõdetakse üks kord
          var lx = bx + Math.round(bw / 2 - cx[ln.length] / 2), pl = li === 0 ? pre.length : 0, still = wave >= 0 ? 0 : Math.max(0, Math.min(vis, Math.floor(shown - st0 - 6)));
          if (still > 0) {   // paigal olev osa ühe hooga
            if (pl) { ctx.fillStyle = '#ff8a80'; ctx.fillText(ln.slice(0, Math.min(still, pl)), lx, ly); }
            if (still > pl) { ctx.fillStyle = fg; ctx.fillText(ln.slice(pl, still), lx + cx[pl], ly); }
          }
          for (var ci = still; ci < vis; ci++) {
            var chr = ln.charAt(ci); if (chr === ' ') continue;
            var age = Math.max(0, Math.min(1, (shown - st0 - ci) / 6)), a1 = age - 1, z = 1 + 2.9 * a1 * a1 * a1 + 1.9 * a1 * a1, wv = wave >= 0 ? Math.max(0, 1 - Math.abs(wave - st0 - ci) / 3) : 0, hw = (cx[ci + 1] - cx[ci]) / 2;
            ctx.save(); ctx.globalAlpha = Math.max(0, oe) * Math.min(1, age * 3); ctx.fillStyle = ci < pl ? '#ff8a80' : fg; ctx.translate(lx + cx[ci] + hw, ly + fs * 0.55); ctx.scale(Math.max(0.05, z) * (1 + 0.1 * wv), Math.max(0.05, z) * (1 + 0.1 * wv)); ctx.fillText(chr, -hw, -fs * 0.55); ctx.restore();
          }
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
    // kiri jõudis kohale alles nüüd: mullide mõõdud arvutatakse uuesti
    if (root.document && document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', function () { bakeC = {}; bubbles.forEach(function (b) { b.lay = null; }); });
    Object.keys(opts.effects || {}).forEach(function (k) { var im = new Image(); im.onload = function () { bmp(im, function (b) { fxImg[k] = b; }); }; im.src = opts.effects[k]; });
    /* Algõpetus: käsi võtab kuulist kinni, tõmbab taha ja alla, punktid näitavad lendu, käsi laseb lahti.
     * Sees esimesel tasemel kuni esimese viseteni (api.tutor(true)) ja igal tasemel, kui sihtimisel 8 s midagi ei juhtu. */
    var tutor = false, idleT = 0, TUT_PULL = { x: -118, y: 52 }, demo = null, demoT = 0, demoPull = null, demoPts = null, demoHide = false, tapNew = {}, tapOn = false;
    var DM = { grab: 26, pull: 92, hold: 124, end: 250 };
    // tõmme, mis viib kuuli esimese vastaseni (näidislask päriselt tabab)
    function demoAim() {
      var t = null, best = null, bd = 1e9; game.targets.forEach(function (q) { if (!q.sl.dead && (!t || q.position.x < t.position.x)) t = q; });
      var tight = cw < ch * 0.8;   // püstises vaates on ragulkast vasakul ruumi umbes 130 ühikut: kuul ja käsi peavad pilti jääma
      for (var an = 14; an <= (tight ? 70 : 50); an += 4) for (var f = tight ? 0.5 : 0.7; f <= 1.001; f += 0.1) {
        var ar = an * Math.PI / 180, px = -Math.cos(ar) * game.cfg.maxPull * f, py = Math.sin(ar) * game.cfg.maxPull * f, P;
        if (tight && px < -100) continue;
        P = game.trajectory(px, py, 50, 2);
        for (var i = 0; t && i < P.length; i++) { var d = Math.hypot(P[i].x - t.position.x, P[i].y - t.position.y); if (d < bd) { bd = d; best = { p: { x: px, y: py }, pts: P.slice(0, i + 1) }; } }
      }
      demoPull = best ? best.p : TUT_PULL; demoPts = best ? best.pts : game.trajectory(TUT_PULL.x, TUT_PULL.y, 50, 2);
    }
    function demoStep() {
      var on = game.state === 'aim' && game.current && !loadAnim && !pull && !drag && !paused && !introT && !watch && !lookT && !looking() && (tutor || idleT > 480) && !reduced;
      if (!on) { demo = null; demoT = 0; demoPts = null; demoHide = false; return; }
      if (!demoPts) demoAim();
      demoT++; if (demoT > DM.end) { demoT = 1; }
      var e = Math.max(0, Math.min(1, (demoT - DM.grab) / (DM.pull - DM.grab))); e = e * e * (3 - 2 * e);
      demo = demoT >= DM.grab && demoT < DM.hold ? { x: demoPull.x * e, y: demoPull.y * e } : null;
      if (demoT === DM.hold) { band.x = band.px = game.anchor.x + demoPull.x; band.y = band.py = game.anchor.y + demoPull.y; band.vx = -demoPull.x * 0.12; band.vy = -demoPull.y * 0.12; }
      var fl = demoT - DM.hold; demoHide = fl >= 0 && fl < demoPts.length * 2 + 26;
      if (fl === demoPts.length * 2) { var h = demoPts[demoPts.length - 1]; burst('spark', 9, h.x, h.y, { sp: 6, r: 10, life: 34, col: '#ffd84a' }); burst('puff', 4, h.x, h.y, { sp: 1.6, r: 20, life: 34, col: 'rgba(255,250,235,1)' }); rings.push({ x: h.x, y: h.y, r: 70, t: 0, col: '#ffd84a' }); }
    }
    // suur mängukirjas sõna, mis hüppab välja (ekraani koordinaatides)
    function popWord(txt, x, y, age, size) {
      var z = reduced ? 1 : 1 - Math.exp(-age / 5) * Math.cos(age * 0.45), fs = size || 26;
      ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.font = fs + 'px "AK Display", Rubik, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      var w = ctx.measureText(txt).width / 2 + 10; x = Math.max(w, Math.min(cw - w, x)); ctx.translate(x, y); ctx.rotate(-0.05); ctx.scale(z, z);
      ctx.lineJoin = 'round'; ctx.lineWidth = fs * 0.2; ctx.strokeStyle = '#5a3423'; ctx.strokeText(txt, 0, 2); ctx.fillStyle = '#fee259'; ctx.fillText(txt, 0, 0); ctx.restore();
    }
    // käsi: nimetissõrm ots on punktis (x, y), press 0..1 = sõrm vajutab
    function drawHand(x, y, press, al) {
      var z = Math.max(1.3, 0.62 / s) * (1 - 0.1 * press); ctx.save(); ctx.globalAlpha = al; ctx.translate(x + 6, y + 10 + 18 * z); ctx.rotate(-0.35); ctx.scale(z, z);
      ctx.fillStyle = '#fff8e7'; ctx.strokeStyle = '#341919'; ctx.lineWidth = 3.5; ctx.lineJoin = 'round'; var g = press > 0.5;
      ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(-4, g ? -14 : -22); ctx.quadraticCurveTo(0, g ? -19 : -27, 4, g ? -14 : -22); ctx.lineTo(4, 2);
      ctx.quadraticCurveTo(14, -2, 16, 6); ctx.quadraticCurveTo(20, 2, 21, 10); ctx.quadraticCurveTo(25, 8, 24, 18);
      ctx.quadraticCurveTo(24, 32, 10, 34); ctx.lineTo(-2, 34); ctx.quadraticCurveTo(-12, 28, -14, 16); ctx.lineTo(-10, 6); ctx.quadraticCurveTo(-7, 2, -4, 6); ctx.closePath();
      ctx.stroke(); ctx.fill(); ctx.fillStyle = '#4a9ad6'; ctx.strokeStyle = '#341919'; ctx.beginPath(); ctx.rect(-5, 33, 19, 9); ctx.stroke(); ctx.fill();   // varrukas
      ctx.restore();
    }
    function drawTutor() {
      if (!demoPts || !demoT) return;
      var a = game.anchor, t = demoT, i, p = demo || { x: 0, y: 0 }, sc = toScreen(a.x, a.y), fl = t - DM.hold, wy = sc.y - 78;
      // sihtjoon kasvab koos tõmbega ja jookseb edasi
      if (t > DM.grab + 20 && fl < 6) {
        var k = Math.min(1, (t - DM.grab - 20) / 46), n = Math.floor(demoPts.length * k), R0 = Math.max(6, 2.6 / s);
        ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(52,25,25,.7)';
        for (i = (t >> 1) % 4; i < n; i += 4) { ctx.globalAlpha = fl > 0 ? 1 - fl / 6 : 1; ctx.fillStyle = (i >> 2) % 2 ? '#ffd500' : '#0057b7'; ctx.beginPath(); ctx.arc(demoPts[i].x, demoPts[i].y, R0 * (1 - i / demoPts.length * 0.4), 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
        ctx.globalAlpha = 1;
      }
      if (fl >= 0 && fl < demoPts.length * 2) {   // näidiskuul lendab päris kaart mööda vastaseni
        for (i = 1; i < 5; i++) { var q = demoPts[Math.max(0, (fl >> 1) - i * 2)]; ctx.globalAlpha = 0.3 - i * 0.055; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(q.x, q.y, game.current.def.r * (0.8 - i * 0.12), 0, Math.PI * 2); ctx.fill(); }
        ctx.globalAlpha = 1; var h = demoPts[fl >> 1], h2 = demoPts[Math.min(demoPts.length - 1, (fl >> 1) + 1)];
        ball('projectile', game.current.type, h.x, h.y, game.current.def.r, 0, 1, null, { state: 'fly', t: fl, look: unit(h2.x - h.x || 1, h2.y - h.y), id: 'demo' });
      }
      var hx = a.x + p.x, hy = a.y + p.y, al = 1;
      if (t < DM.grab) { var e = 1 - Math.pow(1 - t / DM.grab, 3); hx += 90 * (1 - e); hy += 110 * (1 - e); al = Math.min(1, t / 10); }
      else if (fl >= 0) { hx = a.x + demoPull.x - fl * 1.2; hy = a.y + demoPull.y + fl * 1.6; al = Math.max(0, 1 - fl / 24); }
      if (al > 0) { drawHand(hx, hy, t >= DM.grab - 4 && fl < 0 ? 1 : 0, al); ctx.globalAlpha = 1; }
      if (t > DM.grab - 8 && t < DM.grab + 16) { var rk = (t - DM.grab + 8) / 24; ctx.globalAlpha = 1 - rk; ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = 6 * (1 - rk) + 1; ctx.beginPath(); ctx.arc(a.x, a.y, 20 + 50 * rk, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; }
      var w = t < DM.grab + 12 ? [TR('Võta kinni'), 0] : t < DM.pull ? [TR('Tõmba taha'), DM.grab + 12] : t < DM.hold ? [TR('Sihi'), DM.pull] : fl < 62 ? [TR('Lase lahti!'), DM.hold] : null;
      if (w) popWord(w[0], sc.x, wy, t - w[1], Math.max(24, Math.min(38, cw / 26)));
    }
    // esimene lend uue oskusega: aegluubis, sõrm koputab kuuli juures, kuni mängija puudutab
    function drawTap() {
      var c = game.current, b = c.body, t = game.steps, k = (t % 26) / 26, pr = k < 0.35 ? 1 : 0, x = b.rx + 8, y = b.ry + b.sl.r * 0.5, p = toScreen(b.rx, b.ry);
      ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = Math.max(3, 2 / s); ctx.beginPath(); ctx.arc(b.rx, b.ry, b.sl.r * (0.9 + 1.5 * k), 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
      drawHand(x, y + (pr ? 0 : 14), pr, 1); popWord(TR('Puuduta!'), p.x + Math.max(0, Math.min(1, (HUD_TOP + 88 - p.y) / 30)) * 130, Math.max(HUD_TOP + 24, p.y - 64), t - tapOn, Math.max(24, Math.min(38, cw / 26)));
    }
    var camDt = DT, fxd = 1, hitStop = 0, slowMo = 0, parts = [], lastStop = -99, puffCache = {};
    // pehme ring valmis pildina värvi kaupa (gradienti ei looda igas kaadris)
    function puffImg(col) {
      if (puffCache[col]) return puffCache[col];
      var cv = document.createElement('canvas'); cv.width = cv.height = 64; var x = cv.getContext('2d');
      var gr = x.createRadialGradient(32, 32, 3, 32, 32, 32); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return (puffCache[col] = cv);
    }
    // killud, pinnud ja kildud valmis piltidena (kuju + kontuur kord väikesele lõuendile), kaadris üks drawImage
    var fragCache = {};
    function fragImg(kind, col) {
      var key = kind + col; if (fragCache[key]) return fragCache[key];
      if (col.indexOf('tex:') === 0) {   // tükike materjali enda pildist: 'tex:puit:3'
        var tp = col.split(':'), at = matArt[tp[1]].atlas, vi = +tp[2], tc = document.createElement('canvas'), tx = tc.getContext('2d'), gl = tp[1] === 'glass'; tc.width = tc.height = 96; tx.translate(48, 48); tx.lineJoin = 'round';
        var TP = kind === 'splinter' ? [[-40, -3], [-10, -7 - vi], [38, -2], [42, 2], [6, 6 + vi], [-34, 5]] : gl ? [[-6 - vi * 3, -24], [18, 4 + vi * 3], [4, 20], [-16, 10 - vi * 2]] : [[-20, -10 + vi * 3], [-4, -20], [16, -13 + vi * 2], [22, 6], [5, 18], [-17, 13]];
        tx.beginPath(); TP.forEach(function (q, i) { tx[i ? 'lineTo' : 'moveTo'](q[0], q[1]); }); tx.closePath(); tx.save(); tx.clip(); tx.drawImage(at, 60 + vi * 130, 8, 96, 92, -48, -46, 96, 92); tx.fillStyle = gl ? 'rgba(255,255,255,.35)' : 'rgba(255,240,215,.12)'; tx.fillRect(-48, -48, 96, 60); tx.restore();
        tx.strokeStyle = gl ? '#4f7f97' : '#2e1a12'; tx.lineWidth = gl ? 2.5 : 4; tx.stroke(); return (fragCache[key] = tc);
      }
      var S = 24, cv = document.createElement('canvas'); cv.width = cv.height = S * 4; var x = cv.getContext('2d'); x.translate(S * 2, S * 2); x.fillStyle = col; x.lineJoin = 'round';
      if (kind === 'chip' || kind === 'chunk') {
        var cr = kind === 'chunk' ? S * 0.9 : S; x.beginPath(); x.moveTo(-cr, -cr * 0.3); x.lineTo(cr * 0.7, -cr * 0.6); x.lineTo(cr, cr * 0.35); x.lineTo(-cr * 0.4, cr * 0.6); x.closePath(); x.fill(); x.strokeStyle = 'rgba(0,0,0,.3)'; x.lineWidth = 3; x.stroke();
      } else if (kind === 'splinter') {
        x.strokeStyle = 'rgba(60,35,15,.45)'; x.lineWidth = 2; x.beginPath(); x.moveTo(-S * 1.6, 0); x.lineTo(S * 1.4, -S * 0.22); x.lineTo(S * 1.7, S * 0.05); x.lineTo(-S * 1.2, S * 0.25); x.closePath(); x.fill(); x.stroke();
      } else {
        x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -S * 0.8); x.lineTo(S * 0.45, S * 0.6); x.lineTo(-S * 0.35, S * 0.3); x.closePath(); x.fill(); x.stroke();
      }
      return (fragCache[key] = cv);
    }
    // materjali kaupa lagunemine: puit pinnudeks, klaas õhukesteks kildudeks, kivi ja betoon tükkideks
    var MAT_FX = { maja: 'splinter', majaT: 'splinter', wood: 'splinter', glass: 'shard', stone: 'chunk', concrete: 'chunk', brick: 'chunk', facade: 'splinter', sign: 'splinter' };
    function matBurst(mat, n, x, y, o) {
      var mc = game.cfg.materials[mat] || {}, k = MAT_FX[mat] || 'chip';
      o.tex = matArt[mat] && matArt[mat].atlas ? mat : (mat === 'crate' || mat === 'sign') && matArt.wood && matArt.wood.atlas ? 'wood' : mat === 'concrete' && matArt.stone && matArt.stone.atlas ? 'stone' : null;
      o.col = mat === 'glass' ? 'rgba(200,235,250,.9)' : (mc.color || '#b08a5a');
      burst(k, mat === 'glass' ? n * 2 : n, x, y, o);
    }
    // osakesed: kind 'chip' (kild, pöörleb), 'puff' (tolm/suits, kasvab ja haihtub), 'feather' (sulg, langeb loperdades), 'spark' (täht/säde)
    function burst(kind, n, x, y, o) {
      if (reduced) return;
      if (parts.length > 70 * pk()) n = Math.ceil(n / 3);   // suure purustuse ajal vähem osakesi (kaadriaeg)
      if (s < 0.75 && kind === 'puff') n = Math.ceil(n / 2);   // väljasuumitud kaameraga väiksem tolmu ja suitsu tihedus
      if (parts.length > 120 * pk()) parts.splice(0, Math.min(n, parts.length));   // ülempiir: uued asendavad vanimaid
      o = o || {};
      for (var i = 0; i < n; i++) {
        var a = (o.a0 != null ? o.a0 : 0) + (o.spread != null ? o.spread : Math.PI * 2) * (i + Math.random() * 0.8) / n, sp = (o.sp || 4) * (0.5 + Math.random() * 0.8);
        parts.push({ k: kind, x: x + (Math.random() - 0.5) * (o.jit || 10), y: y + (Math.random() - 0.5) * (o.jit || 10), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up || 0),
          r: (o.r || 8) * (0.6 + Math.random() * 0.8), rot: Math.random() * 6.3, vr: (Math.random() - 0.5) * 0.4, t: 0, life: (o.life || 40) * (0.7 + Math.random() * 0.6), col: o.tex ? 'tex:' + o.tex + ':' + (i % 4) : o.col || '#d8cbb8', col2: o.col2 || null });
      }
    }
    function stepParts() {
      var pvx0 = camX - 60, pvx1 = camX + cw / s + 60, pvy1 = camB + 60, pvy0 = camB - ch / s - 60, many = parts.length > 90 * pk(), crowd = parts.length > 80 * pk();   // ekraanist väljas osakest ei joonistata
      for (var i = parts.length - 1; i >= 0; i--) {
        var q = parts[i], k = q.t / q.life; q.t += (crowd ? 2 : 1) * fxd;   // palju osakesi: vanad hajuvad kiiremini
        if (q.k === 'chip' || q.k === 'splinter' || q.k === 'shard' || q.k === 'chunk' || q.k === 'medal') { q.vy += (q.k === 'chunk' ? 0.5 : q.k === 'shard' ? 0.3 : 0.38) * fxd; q.vx *= 0.99; if (q.y > GROUND_Y - 2 && q.vy > 0) { q.y = GROUND_Y - 2; q.vy *= -0.3; q.vx *= 0.6; q.vr *= 0.5; } }
        else if (q.k === 'puff') { var pd = 1 - 0.08 * fxd; q.vx *= pd; q.vy = q.vy * pd - 0.04 * fxd; }
        else if (q.k === 'bill' || q.k === 'sedel' || q.k === 'arve') { q.vx = q.vx * 0.96 + Math.sin(q.t * 0.09 + q.r) * 0.22; q.vy = Math.min(q.vy * 0.97 + 0.09, 1.35); q.rot = q.fl ? q.rot * 0.85 : Math.sin(q.t * 0.07 + q.r * 3) * 0.85; if (q.y > GROUND_Y - 4) { q.y = GROUND_Y - 4; q.vx = q.vy = 0; q.fl = 1; } }
        else if (q.k === 'feather') { q.vx = q.vx * 0.95 + Math.sin(q.t * 0.15 + q.rot) * 0.35; q.vy = Math.min(q.vy * 0.95 + 0.06, 1.2); }
        else if (q.k === 'spark') { q.vx *= 0.9; q.vy *= 0.9; }
        q.x += q.vx * fxd; q.y += q.vy * fxd; q.rot += q.vr * fxd;
        if (q.t >= q.life) { parts.splice(i, 1); continue; }
        if (q.x < pvx0 || q.x > pvx1 || q.y < pvy0 || q.y > pvy1 || ((many || s < 0.75) && q.k === 'puff' && (i & 1))) continue;   // väljas või tihe tolm: üle teise
        ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot);
        if (q.k === 'chip' || q.k === 'chunk' || q.k === 'splinter' || q.k === 'shard') {
          ctx.globalAlpha = q.k === 'shard' ? (k < 0.7 ? 0.9 : (1 - k) / 0.3) * (0.6 + 0.4 * Math.abs(Math.sin(q.rot * 3))) : (k < 0.75 ? 1 : (1 - k) / 0.25);   // klaas vilgub pöörledes
          var fs0 = q.r / 24; ctx.scale(fs0, fs0); ctx.drawImage(fragImg(q.k, q.col), -48, -48);
        } else if (q.k === 'bill' || q.k === 'sedel' || q.k === 'arve') {   // rahatäht hõljub kiikudes nagu leht (q.rot), lamedaks ei pöördu
          ctx.globalAlpha = k < 0.8 ? 1 : (1 - k) / 0.2; ctx.drawImage(q.k === 'sedel' ? sedelImg() : q.k === 'arve' ? arveImg() : billImg(), -q.r * 1.1, -q.r * 0.6, q.r * 2.2, q.r * 1.2);
        } else if (q.k === 'medal') {
          ctx.globalAlpha = k < 0.8 ? 1 : (1 - k) / 0.2; ctx.drawImage(medalImg(), -q.r, -q.r * 1.4, q.r * 2, q.r * 2.8);
        } else if (q.k === 'puff') {
          var pr = q.r * (1 + k * 1.6); ctx.globalAlpha = 0.55 * (1 - k);
          ctx.drawImage(puffImg(q.col), -pr, -pr, pr * 2, pr * 2);
        } else if (q.k === 'feather') {
          ctx.globalAlpha = k < 0.8 ? 1 : (1 - k) / 0.2; ctx.fillStyle = q.col; ctx.strokeStyle = q.col2 || 'rgba(120,40,60,.5)'; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.ellipse(0, 0, q.r * 1.3, q.r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.moveTo(-q.r * 1.5, 0); ctx.lineTo(q.r * 1.2, 0); ctx.stroke();
        } else {
          ctx.globalAlpha = 1 - k; ctx.fillStyle = q.col; star5(ctx, 0, 0, q.r * (1 - k * 0.5));
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
    // korruptsioon: riigihanke „betoonist“, tellisest ja kastidest lendab välja raha (iga plokk kas on või ei ole aus, id järgi)
    var BILL_P = { concrete: 1, facade: 1, brick: 0.45, stone: 0.3, crate: 0.35, tv: 0.5, speaker: 1 }, billCv = null, cashShot = -1;
    function cash(d) {
      var P = BILL_P[d.mat]; if (!P || reduced) return; var r = Math.sin((d.id || 1) * 91.7 + game.blocks.length) * 43758.5; if (r - Math.floor(r) > P) return;
      burst('bill', d.mat === 'concrete' || d.mat === 'facade' ? 7 : 4, d.x, d.y, { sp: 3.4, up: 3.2, r: 10, life: 150, jit: 26 });
      if (quips && quips.cash && cashShot !== game.shotsUsed && Math.random() < 0.6) {   // lähim elus vastane kommenteerib, kõige rohkem kord lasu kohta
        var best = null, bd = 420; liveList().forEach(function (t) { var q = Math.hypot(t.position.x - d.x, t.position.y - d.y); if (q < bd && onScreen(t)) { bd = q; best = t; } });
        if (best) { cashShot = game.shotsUsed; bubble('target', best.id, pick(quips.cash, 'cash'), 'cash'); }
      }
    }
    var UTXT = { tel: 'Sõda on läbi! Jälle!', taldrik: 'Ühendus katkes', myyk: 'Hind langes!', leping: 'Rahu jäi pooleli', abi: 'Sees oli arve!', vabadus: 'Vabadus: küsi hinda' };
    var sedelCv = null, arveCv = null;
    function arveImg() {   // arve: read ja suur summa
      if (arveCv) return arveCv; arveCv = document.createElement('canvas'); arveCv.width = 88; arveCv.height = 48; var x = arveCv.getContext('2d'); x.fillStyle = '#fffdf5'; x.strokeStyle = '#4b4438'; x.lineWidth = 4; x.lineJoin = 'round'; x.fillRect(4, 4, 80, 40); x.strokeRect(4, 4, 80, 40);
      x.strokeStyle = '#a79f8e'; x.lineWidth = 3; x.beginPath(); [14, 23, 32].forEach(function (y) { x.moveTo(12, y); x.lineTo(44, y); }); x.stroke(); x.fillStyle = '#d3261f'; x.font = '900 30px Rubik, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('$', 64, 26); return arveCv;
    }
    function sedelImg() {   // valimissedel: kaks rida, rist on juba esimeses kastis
      if (sedelCv) return sedelCv; sedelCv = document.createElement('canvas'); sedelCv.width = 88; sedelCv.height = 48; var x = sedelCv.getContext('2d'); x.lineJoin = x.lineCap = 'round'; x.fillStyle = '#fbf7ea'; x.strokeStyle = '#4b4438'; x.lineWidth = 4; x.fillRect(4, 4, 80, 40); x.strokeRect(4, 4, 80, 40);
      x.lineWidth = 3; x.strokeRect(12, 12, 16, 16); x.strokeStyle = '#a79f8e'; x.beginPath(); x.moveTo(36, 17); x.lineTo(74, 17); x.moveTo(36, 26); x.lineTo(64, 26); x.stroke(); x.strokeStyle = '#d3261f'; x.lineWidth = 5; x.beginPath(); x.moveTo(11, 10); x.lineTo(30, 31); x.moveTo(30, 9); x.lineTo(11, 31); x.stroke(); return sedelCv;
    }
    function billImg() {
      if (billCv) return billCv; billCv = document.createElement('canvas'); billCv.width = 88; billCv.height = 48; var x = billCv.getContext('2d'); x.lineJoin = 'round';
      x.fillStyle = '#9dbb84'; x.strokeStyle = '#2f3d26'; x.lineWidth = 4; x.fillRect(4, 4, 80, 40); x.strokeRect(4, 4, 80, 40); x.strokeStyle = '#5f7d4c'; x.lineWidth = 2.5; x.strokeRect(11, 10, 66, 28); x.fillStyle = '#d8e2c2'; x.beginPath(); x.ellipse(44, 24, 12, 11, 0, 0, Math.PI * 2); x.fill(); x.stroke();
      x.fillStyle = '#5f7d4c'; [[18, 24], [70, 24]].forEach(function (q) { x.beginPath(); x.arc(q[0], q[1], 3.5, 0, Math.PI * 2); x.fill(); }); return billCv;
    }
    /* ---------- droonid, potist õhutõrje ja medalid ----------
     * Meie droon elab mängu tuumas (game.air). Vineerdroon ja õhutõrje on ainult vaade: naljad, mis tulemust ei muuda. */
    var airImg = null, AR = (opts.airArt && opts.airArt.rects) || {}, AK = 1 / 2.5, aa = null, vin = null, medFly = [], medalCv = null, vinDone = false;
    if (opts.airArt) { var aim0 = new Image(); aim0.onload = function () { bmp(aim0, function (b) { airImg = b; }); }; aim0.src = opts.airArt.src; }
    function airReset() { medalsOf = {}; aa = null; vin = null; medFly = []; vinDone = false; }
    function pic(k, cx, cy) { var r = AR[k]; ctx.drawImage(airImg, r[0], r[1], r[2], r[3], -cx * AK, -cy * AK, r[2] * AK, r[3] * AK); }   // (cx, cy) = kinnituspunkt pildi pikslites
    // vaba tasane maa: ei künka, ploki, vee ega teise vraki peal
    function freeGround(x, hw) {
      var P = game.terrain.concat(game.blocks, game.targets), i;
      for (i = 0; i < P.length; i++) if (P[i].bounds.min.x < x + hw && P[i].bounds.max.x > x - hw && P[i].bounds.max.y > GROUND_Y - 150) return false;
      var w = game.level.water || []; for (i = 0; i < w.length; i++) if (w[i][0] < x + hw && w[i][1] > x - hw) return false;
      return !(aa && Math.abs(aa.x - x) < 130) && !(vin && Math.abs(vin.gx - x) < 130);
    }
    function groundSpot(x0, hw) { for (var x = x0 - 110; x > game.anchor.x + 230; x -= 20) if (freeGround(x, hw)) return x; return null; }
    function firstX() { var m = 1e9; liveList().forEach(function (t) { if (t.position.x > 0) m = Math.min(m, t.position.x); }); return m; }
    function nearestTo(x, y) { var o = null, m = 1e9; liveList().forEach(function (t) { var q = Math.hypot(t.position.x - x, t.position.y - y); if (q < m && onScreen(t)) { m = q; o = t; } }); return o; }
    function remark(x, y, key) { var t = nearestTo(x, y), q = t && quips && pick(quips[key], key); if (q) { for (var i = bubbles.length - 1; i >= 0; i--) if (bubbles[i].id === t.id) bubbles.splice(i, 1); bubble('target', t.id, q, key); } }
    function skyEvent(type, d) {
      if (type === 'air') { lookT = 0; drag = null; pull = null; var gx = reduced ? null : groundSpot(firstX(), 62); if (gx != null) aa = { x: gx, t: 0, up: 0, pup: 0, kick: 0, sh: [], n: 0, boom: 0 }; }
      if (type === 'drop' && audio) audio.play('drop', 0.8);
      if (type === 'airDone' && game.state === 'aim') lookT = 40;
      if (type === 'cargoHit') {
        shake = reduced ? 0 : 9; rings.push({ x: d.x, y: d.y, r: d.r * 0.8, t: 0, col: '#ffffff' });
        burst('puff', 7, d.x, d.y, { sp: 2.6, r: 24, life: 46, col: 'rgba(235,225,210,1)', jit: 20 });
        if (d.item === 'arbuus') { burst('chunk', 13, d.x, d.y, { sp: 7, up: 4, r: 11, life: 70, col: '#e2453c' }); burst('chunk', 8, d.x, d.y, { sp: 6, up: 4, r: 10, life: 74, col: '#3f7a2c' }); burst('chip', 12, d.x, d.y, { sp: 8, up: 4, r: 3, life: 60, col: '#2a1a12' }); }
        if (d.item === 'purk') { burst('chunk', 9, d.x, d.y, { sp: 6, up: 4, r: 11, life: 76, col: '#d8372a' }); burst('shard', 14, d.x, d.y, { sp: 8, up: 3, r: 9, life: 54, col: 'rgba(200,235,240,.9)' }); }
        if (d.item === 'pott') burst('spark', 12, d.x, d.y, { sp: 6, up: 2, r: 9, life: 40, col: '#ffd84a' });
        if (audio) { audio.play(d.item === 'purk' ? 'break:glass' : d.item === 'arbuus' ? 'splat' : 'break:cage', 1); if (d.item !== 'purk') audio.play('hit:stone', 0.7); }
        remark(d.x, d.y, 'cargo:' + d.item);
      }
      // kindral saab iga kaotatud alluva eest medali
      if (type === 'targetDown') {
        if (d.who === 'foe-3' || d.who === 'foe-2') { var gm = medalsOf[d.id] || 0; if (gm) burst('medal', gm + 2, d.x, d.y, { sp: 5, up: 5, r: 9, life: 100 }); }
        else { var g0 = liveList().filter(function (t) { return (t.sl.who === 'foe-3' || t.sl.who === 'foe-2') && t.id !== d.id; })[0]; if (g0 && !reduced) medFly.push({ x: d.x, y: d.y, id: g0.id, t: -26 }); else if (g0) addMedal(g0); }
      }
    }
    var medalsOf = {}, airN = 0;
    function addMedal(b) {
      var n = medalsOf[b.id] = (medalsOf[b.id] || 0) + 1; b.sl.medals = Math.min(6, n); b.sl.medT = game.steps; kick(b.sl.def || (b.sl.def = newDef()), -0.16, Math.PI / 2);
      burst('spark', 5, b.position.x, b.position.y + b.sl.r * 0.7, { sp: 3, r: 7, life: 26, col: '#ffe066' }); if (n > 6) burst('medal', 2, b.position.x, b.position.y + b.sl.r * 0.6, { sp: 3, up: 3, r: 8, life: 80 });
      if (audio) audio.play('ui:pop', 0.9);
      if (quips && quips.medal && onScreen(b) && game.steps - lastQuip > 25) bubble('target', b.id, pick(quips.medal, 'medal'), 'medal');
    }
    function medalImg() {
      if (medalCv) return medalCv; medalCv = document.createElement('canvas'); medalCv.width = 60; medalCv.height = 84; var x = medalCv.getContext('2d'); x.lineJoin = 'round'; x.strokeStyle = '#341919'; x.lineWidth = 5;
      x.fillStyle = '#cd3627'; x.beginPath(); x.moveTo(17, 4); x.lineTo(43, 4); x.lineTo(40, 34); x.lineTo(20, 34); x.closePath(); x.fill(); x.save(); x.clip(); x.fillStyle = '#f3c13a'; x.fillRect(26, 0, 8, 40); x.restore(); x.stroke();
      x.fillStyle = '#e9a92a'; x.beginPath(); x.arc(30, 54, 23, 0, Math.PI * 2); x.fill(); x.stroke(); x.fillStyle = '#ffe48a'; x.beginPath(); for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 7 : 15; x.lineTo(30 + Math.cos(a) * r, 54 + Math.sin(a) * r); } x.closePath(); x.fill(); x.lineWidth = 2; x.stroke(); return medalCv;
    }
    function drawMedals(b) {   // rivis lõua all, iga uus põrkab paika
      var n = b.sl.medals, r = b.sl.r, w = r * 0.46, im = medalImg(), sw = Math.sin(game.steps * 0.05) * 0.06; ctx.save(); ctx.translate(b.rx, b.ry); ctx.rotate(b.ra - (b.a0 || 0));
      for (var i = 0; i < n; i++) {
        var a = (i - (n - 1) / 2) * Math.min(0.4, 1.9 / n), age = i === n - 1 ? game.steps - b.sl.medT : 99, z = age < 26 ? 1 + Math.exp(-age / 6) * Math.cos(age * 0.5) * 0.7 : 1;
        ctx.save(); ctx.translate(Math.sin(a) * r * 0.95, Math.cos(a) * r * 0.78); ctx.rotate(-a * 0.35 + sw * (i % 2 ? 1 : -1)); ctx.scale(z, z); ctx.drawImage(im, -w / 2, -w * 0.45, w, w * 1.4); ctx.restore();
      }
      ctx.restore();
    }
    function bez(P, t) { var u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t; return { x: a * P[0] + b * P[2] + c * P[4] + d * P[6], y: a * P[1] + b * P[3] + c * P[5] + d * P[7] }; }
    function startVin() {
      var gx = groundSpot(firstX(), 74); if (gx == null) return; var top = GROUND_Y - 260, x1 = -1e9;
      game.blocks.concat(game.targets).forEach(function (b) { if (b.position.x > 0 && b.position.x < W + 200) { top = Math.min(top, b.bounds.min.y); x1 = Math.max(x1, b.position.x); } });
      var hy = top - 78, lx = Math.max(gx + 170, (gx + firstX()) / 2 + 40);
      vin = { t: 0, ph: 0, u: 0, v: 5, gx: gx, lx: lx, hy: hy, x: x1 + 620, y: hy + 30, a: 0, P: [x1 + 620, hy + 30, x1 + 330, hy - 70, lx + 210, hy, lx, hy], sm: 0 }; onEvent('vineer', {}); vin.px = vin.x; vin.py = vin.y; vin.pa = 0;
    }
    function crash() {
      vin.ph = 3; vin.t = 0; vin.x = vin.px = vin.gx; vin.y = vin.py = GROUND_Y; shake = Math.max(shake, 7); matBurst('wood', 14, vin.gx, GROUND_Y - 20, { sp: 6, up: 5, r: 9, life: 80, jit: 30 }); burst('puff', 9, vin.gx, GROUND_Y - 14, { sp: 3, up: 1, r: 26, life: 60, col: 'rgba(235,240,248,1)', jit: 30 });
      floats.push({ x: vin.gx, y: GROUND_Y - 90, t: 0, txt: TR('Plaanipärane maandumine!'), big: true, sub: '' }); if (audio) { audio.play('break:wood', 0.9); audio.play('hit:cage', 0.5); } remark(vin.gx, GROUND_Y, 'crash');
    }
    // kuul, seeme või muna tabab vineerdrooni: see läheb pöörlema ja kukub sinnapoole, kuhu kuul lendas
    function vinHit() {
      var c = game.current; if (!c || !c.body || game.state !== 'fly') return; var L = (c.exploded ? [] : [c.body]).concat(c.extra);
      for (var i = 0; i < L.length; i++) {
        var b = L[i], v = M.Body.getVelocity(b), dx = b.position.x - vin.x, dy = b.position.y - vin.y; if (dx * dx + dy * dy > Math.pow(46 + b.sl.r, 2)) continue;
        vin.ph = 4; vin.t = 0; vin.vx = Math.max(-7, Math.min(8, v.x * 0.45)); vin.vy = Math.min(-2.5, v.y * 0.4 - 2); vin.va = 0.09 + Math.random() * 0.05; game.downed(2000);
        hitStop = reduced ? 0 : 3; shake = Math.max(shake, 7); matBurst('wood', 12, vin.x, vin.y, { sp: 6, up: 3, r: 8, life: 70, jit: 24 }); burst('spark', 8, vin.x, vin.y, { sp: 6, r: 8, life: 28, col: '#ffe066' });
        floats.push({ x: vin.x, y: vin.y - 20, t: 0, txt: '+2000', big: true, sub: TR('Droon alla!') }); if (audio) { audio.play('break:wood', 1); audio.play('bonk', 0.5); } return;
      }
    }
    // üks samm: kõik asendid jätavad eelmise alles, pilt joonistatakse sammude vahele
    function skyStep() {
      var i, q, f = game.air;
      for (i = medFly.length - 1; i >= 0; i--) { q = medFly[i]; var gb = null; game.targets.forEach(function (t) { if (t.id === q.id && !t.sl.dead) gb = t; }); if (!gb) { medFly.splice(i, 1); continue; } if (++q.t >= 38) { medFly.splice(i, 1); addMedal(gb); } }
      // vineerdroon: alates teisest peatükist, kord tasemel, sihtimise ajal pärast teist lasku
      if (!vin && !vinDone && !reduced && airImg && levelIndex >= 7 && game.state === 'aim' && !f && game.shotsUsed >= 2 && lookT <= 0 && game.steps % 60 === 0) { vinDone = true; startVin(); }
      if (vin) {
        var V = vin; V.t++; V.px = V.x; V.py = V.y; V.pa = V.a;
        if (V.ph === 4) {
          V.vy += GRAV * 0.8; V.x += V.vx; V.y += V.vy; V.a += V.va;
          if (V.y > -600 && game.solidAt(V.x, V.y + 10) || V.y > GROUND_Y) { game.wreckAt(V.x, Math.min(V.y, GROUND_Y - 10)); matBurst('wood', 14, V.x, V.y, { sp: 7, up: 5, r: 9, life: 80, jit: 30 }); remark(V.x, V.y, 'downed'); vin = null; }
        } else if (V.ph === 0 || V.ph === 2) {   // kõver läbitakse ühtlase kiirusega
          var e = 0.004, A = bez(V.P, V.u), B = bez(V.P, V.u + e), sp = Math.hypot(B.x - A.x, B.y - A.y) / e || 1; V.v += V.ph === 2 ? 0.1 : (3.5 - V.v) * 0.02; V.u += V.v / sp;
          if (V.u >= 1) { if (V.ph === 2) crash(); else { V.ph = 1; V.u = 0; V.x = V.lx; V.y = V.hy; V.a = 0; } }
          else { q = bez(V.P, V.u); V.x = q.x; V.y = q.y + (V.ph ? 0 : Math.sin(V.t * 0.11) * 5 * (1 - V.u)); V.a = Math.atan2(-(B.y - A.y), -(B.x - A.x)) + (V.ph === 2 ? 0 : Math.sin(V.t * 0.09) * 0.07 * (1 - V.u)); }
        } else if (V.ph === 1) { V.u += V.v / 54; if (V.u >= Math.PI * 4) { V.ph = 2; V.u = 0; V.pa -= Math.PI * 4; V.x = V.lx; V.y = V.hy; V.P = [V.lx, V.hy, V.lx - 130, V.hy - 10, V.gx - 6, V.hy + 10, V.gx, GROUND_Y - 16]; V.a = 0; } else { V.x = V.lx - Math.sin(V.u) * 54; V.y = V.hy - 54 + Math.cos(V.u) * 54; V.a = V.u; } }
        if (vin && V.ph < 3) vinHit(); var fl0 = V.ph !== 3;
        if (vin && (fl0 ? V.t % (V.ph === 4 ? 3 : 7) === 0 : V.t < 700 && V.t % 26 === 0)) burst('puff', 1, V.x + (V.ph === 4 ? 0 : fl0 ? 40 : -20), V.y - (fl0 ? 4 : 40), { sp: 0.5, up: fl0 ? 0 : 1.1, r: 13, life: 60, col: 'rgba(80,76,84,1)' });
      }
      if (aa) {
        var a = aa; a.t++; a.pup = a.up; var k = Math.min(1, a.t / 34), out = a.gone ? Math.min(1, (a.t - a.gone) / 40) : 0; a.up = (1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2)) * (1 - out * out);
        if (out >= 1) { aa = null; return; } a.kick *= 0.86;
        if (f && a.n < 3 && a.t > 44 && f.x > a.x - 700 && (a.t - 44) % 34 === 0) {   // kolm lasku drooni poole, kõik mööda
          a.n++; a.kick = 1; var mx = a.x - 44, my = GROUND_Y - 78, T = 26, off = [-95, 80, -70][a.n - 1]; a.sh.push({ x: mx, y: my, px: mx, py: my, vx: (f.x + f.v * T + off - mx) / T, vy: (f.y - 30 + off * 0.4 - my) / T, T: T, t: 0 }); shotFx(mx, my);
        } else if (a.n === 3 && a.t % 34 === 10 && !a.last) { a.n++; a.last = 1; a.kick = 1.4; a.sh.push({ x: a.x - 44, y: GROUND_Y - 78, px: a.x - 44, py: GROUND_Y - 78, vx: -1.2, vy: -11.5, g: 0.2, ax: 0.0335, T: 999, t: 0 }); shotFx(a.x - 44, GROUND_Y - 78); }   // neljas läheb otse üles ja tuleb tagasi
        else if (!f && !a.sh.length && !a.gone) a.gone = a.t;
        for (i = a.sh.length - 1; i >= 0; i--) {
          q = a.sh[i]; q.px = q.x; q.py = q.y; q.t++; if (q.g) { q.vy += q.g; q.vx += q.ax; } q.x += q.vx; q.y += q.vy;
          if (q.g ? q.vy > 0 && q.y > GROUND_Y - 84 : q.t >= q.T) {
            a.sh.splice(i, 1); burst('puff', 5, q.x, q.y, { sp: 1.8, r: 17, life: 44, col: 'rgba(70,66,74,1)' }); burst('spark', 4, q.x, q.y, { sp: 4, r: 6, life: 20, col: '#ffb340' }); if (audio) audio.play('blast', 0.12);
            if (q.g) { a.boom = 1; a.gone = a.t + 46; a.kick = 2; shake = Math.max(shake, 6); burst('puff', 8, a.x, GROUND_Y - 60, { sp: 2.6, r: 26, life: 70, col: 'rgba(60,56,64,1)', jit: 30 }); burst('chip', 8, a.x, GROUND_Y - 70, { sp: 6, up: 4, r: 6, life: 60, col: '#8d939b' }); if (audio) audio.play('break:cage', 0.7); floats.push({ x: a.x, y: GROUND_Y - 130, t: 0, txt: TR('Droon tabatud!'), big: true, sub: '' }); }
          }
        }
      }
    }
    function shotFx(x, y) { burst('puff', 3, x, y, { sp: 1.6, r: 13, life: 30, col: 'rgba(230,225,220,1)' }); if (audio) audio.play('hit:cage', 0.35); }
    function L2(a, b) { return a + (b - a) * alpha; }
    function drawSkyBack() {   // vrakk ja kahur seisavad maas, ehitiste taga
      if (!airImg) return;
      if (vin && vin.ph === 3 && seen(vin.gx, 90)) { ctx.save(); ctx.translate(vin.gx, GROUND_Y + 5); ctx.rotate(-0.06 + Math.exp(-vin.t / 7) * Math.sin(vin.t * 0.6) * 0.12); pic('vrakk', 172, 190); ctx.restore(); }
      if (aa && seen(aa.x, 90)) {
        var u = L2(aa.pup, aa.up); ctx.save(); ctx.beginPath(); ctx.rect(aa.x - 120, GROUND_Y - 200, 240, 203); ctx.clip(); ctx.translate(aa.x + aa.kick * 6, GROUND_Y + 2 + (1 - u) * 102); ctx.rotate(aa.kick * 0.09 + (aa.boom ? Math.sin(aa.t * 0.8) * 0.03 : 0)); pic('kahur', 180, 224); ctx.restore();
        ctx.fillStyle = '#f4f9fd'; ctx.beginPath(); ctx.ellipse(aa.x, GROUND_Y + 3, 46 * Math.min(1, aa.t / 8), 6, 0, 0, Math.PI * 2); ctx.fill();
        for (var i = 0; i < aa.sh.length; i++) { var q = aa.sh[i], x = L2(q.px, q.x), y = L2(q.py, q.y); ctx.strokeStyle = 'rgba(255,220,140,.75)'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - q.vx * 1.6, y - q.vy * 1.6); ctx.stroke(); ctx.fillStyle = '#341919'; ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill(); }
      }
    }
    // tiivik: hägune ketas ja vilkuv laba, sama pilt igal kaadrisagedusel
    function prop(x, y, w, ph) { ctx.fillStyle = 'rgba(210,220,230,.38)'; ctx.beginPath(); ctx.ellipse(x, y, w / 2, w * 0.055, 0, 0, Math.PI * 2); ctx.fill(); var r = AR.tiivik; for (var i = 0; i < 2; i++) { var k = Math.cos(ph + i * 1.3) * w; ctx.globalAlpha = 0.6; ctx.drawImage(airImg, r[0], r[1], r[2], r[3], x - Math.abs(k) / 2, y - 3, Math.max(4, Math.abs(k)), 5.6); } ctx.globalAlpha = 1; }
    function drawItem(k) { var c = AR[k]; pic(k, c[2] / 2, c[3] / 2); }
    function drawCargo() { if (!airImg) return; game.cargo.forEach(function (b) { if (!seen(b.rx, 60)) return; ctx.save(); ctx.translate(b.rx, b.ry); ctx.rotate(b.ra); drawItem(b.sl.item); ctx.restore(); }); }
    function drawSkyFront() {
      var i, q, f = game.air, now = performance.now() / 1000;
      for (i = 0; i < medFly.length; i++) {
        q = medFly[i]; var gb = null; game.targets.forEach(function (t) { if (t.id === q.id) gb = t; }); if (!gb || q.t < -14) continue;
        var u = Math.max(0, Math.min(1, (q.t + alpha) / 38)), z = Math.min(1, (q.t + 14 + alpha) / 12), es = u * u * (3 - 2 * u), mx = q.x + (gb.rx - q.x) * es, my = q.y + (gb.ry + gb.sl.r * 0.6 - q.y) * es - Math.sin(u * Math.PI) * 110 - z * 14;
        ctx.save(); ctx.translate(mx, my); ctx.rotate(u * 6.283); ctx.scale(z, z); ctx.drawImage(medalImg(), -13, -18, 26, 36.4); ctx.restore();
      }
      if (!airImg) return;
      if (vin && vin.ph !== 3) { ctx.save(); ctx.translate(L2(vin.px, vin.x), L2(vin.py, vin.y)); ctx.rotate(L2(vin.pa, vin.a) + 0.3); ctx.save(); ctx.translate((262 - 172) * AK, (84 - 96) * AK); ctx.rotate(-0.3); ctx.fillStyle = 'rgba(190,150,100,.45)'; ctx.beginPath(); ctx.ellipse(0, 0, 3.4, 19 * (0.75 + 0.25 * Math.sin(now * 60)), 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); pic(vin.ph === 4 ? 'vrakk' : 'vineer', 172, 96); ctx.restore(); }
      if (f) {
        var x = L2(f.px, f.x), y = L2(f.py, f.y), th = L2(f.pth, f.th), tl = L2(f.ptilt, f.tilt);
        if (game.airCan() && !paused) {   // kuhu last kukub: täpid sama valemiga nagu füüsikas
          var gv = GRAV, cp = game.cargoAt(f), pu = 0.55 + 0.35 * Math.sin(now * 9); ctx.fillStyle = '#fee259'; ctx.strokeStyle = '#341919'; ctx.lineWidth = 2; ctx.globalAlpha = pu;
          for (i = 1; i < 9; i++) { var st = i * 5.5, dy = cp.y + 34 + st + gv * st * st / 2; if (dy > GROUND_Y - 6) break; ctx.beginPath(); ctx.arc(cp.x + f.v * 0.5 * st, dy, 5.5 - i * 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); } ctx.globalAlpha = 1;
        }
        ctx.save(); ctx.translate(x, y); ctx.save(); ctx.rotate(tl); prop(-48, -30, 50, now * 47); prop(48, -30, 50, now * 47 + 1); pic('droon', 140, 79); ctx.restore();
        if (f.ph === 'in') { ctx.translate(0, 30); ctx.rotate(th); ctx.strokeStyle = '#5a4630'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, 13); ctx.stroke(); ctx.translate(0, 10 + CARGO[f.item].h / 2); drawItem(f.item); }
        ctx.restore();
      }
    }
    function skySound() {   // surin: meie droon kõrgem, vineerdroon madal ja köhiv; vaikib pausil ja eemal
      if (!audio || !audio.buzz) return; var f = game.air, v = 0, p = 1;
      if (!paused && f) { v = Math.max(0, 1 - Math.abs((f.x - camX) * s / cw - 0.5) * 1.1); p = 1.5 + f.tilt * 0.7; }
      else if (!paused && vin && vin.ph !== 3) { v = 0.8 * Math.max(0, 1 - Math.abs((vin.x - camX) * s / cw - 0.5)); p = (0.62 + (vin.ph === 2 ? vin.u * 0.5 : 0)) * (Math.sin(vin.t * 0.23) > 0.8 ? 0.7 : 1); }
      audio.buzz(v, p);
    }
    function aliveTargets() { var n = 0; for (var i = 0; i < game.targets.length; i++) if (!game.targets[i].sl.dead) n++; return n; }
    function onEvent(type, d) {
      // kallid detailid: tolm, killud, suled, sädemed, tabamuse paus, viimane vastane aegluubis
      if (type === 'rubble') { if ((d.b.sl.src || d.b.sl.pic) && !reduced) (game.rubble || (game.rubble = [])).push({ sl: d.b.sl, x: d.b.position.x, y: d.b.position.y, a: d.b.angle, t: 0 }); return; }
      if (type === 'break') {
        cash(d);
        matBurst(d.mat, 10, d.x, d.y, { sp: 5, up: 2.5, r: 7, life: 60, jit: 20 });
        burst('puff', 5, d.x, d.y, { sp: 1.6, r: 22, life: 45, col: d.mat === 'glass' ? 'rgba(220,240,255,1)' : 'rgba(225,212,190,1)', jit: 24 });
      }
      if (type === 'funfly') { burst('puff', 6, d.x, d.y + 20, { sp: 3, r: 22, life: 50, col: 'rgba(245,240,230,1)' }); if (audio) audio.play('fin:vile', 0.35); }
      if (type === 'fun' && quips && !d.gen && !said['fun:' + d.mat] && game.steps - lastQuip > 40) { said['fun:' + d.mat] = 1; remark(d.x, d.y, 'fun:' + (d.mat === 'majaT' ? 'maja' : d.mat)); }
      if (type === 'fun' && d.got === d.total && !d.gen && d.total > 1) noteReakt('lobus');
      if (type === 'smash' && !said.kivi && game.steps - lastQuip > 40) { said.kivi = 1; remark(d.x, d.y, 'kivi'); }
      if (type === 'serv' && quips && !said.serv) { var se = bodyById(d.id), sk = se && (quips['serv:' + se.sl.who] ? 'serv:' + se.sl.who : 'serv'), sq = se && !se.sl.dead && pick(quips[sk], sk); if (sq) { said.serv = 1; bubble('target', se.id, sq, 'serv'); } }
      if (type === 'fun') {   // lõbus tükk: oma väike vaatemäng, loendur punktide asemel
        var last = d.got === d.total && !d.gen; matBurst(d.mat, 12, d.x, d.y, { sp: 6, up: 4, r: 7, life: 66, jit: 20 }); burst('puff', 5, d.x, d.y, { sp: 2, r: 22, life: 45, col: 'rgba(225,212,190,1)', jit: 20 });
        if (d.mat === 'lumi') burst('puff', 9, d.x, d.y, { sp: 3.4, up: 1.5, r: 20, life: 50, col: 'rgba(250,253,255,1)', jit: 24 });
        if (d.mat === 'kohver') burst('bill', 12, d.x, d.y - 10, { sp: 4.4, up: 5, r: 11, life: 170, jit: 20 });
        if (d.mat === 'valik') { burst('sedel', 14, d.x, d.y - 14, { sp: 4.6, up: 5.4, r: 11, life: 190, jit: 18 }); floats.push({ y0: d.y - 96, x: d.x, y: d.y - 96, t: 0, txt: '146%', big: true, fix: true, sub: TR('kõik poolt') }); }
        if (d.mat === 'kohvrid') burst('bill', 16, d.x, d.y - 10, { sp: 5, up: 5.6, r: 11, life: 180, jit: 24 });
        if (d.mat === 'abi') burst('arve', 7, d.x, d.y - 14, { sp: 3.6, up: 5.4, r: 13, life: 220, jit: 18 });
        if (d.mat === 'taldrik' || d.mat === 'tel') burst('spark', 12, d.x, d.y - 16, { sp: 6, r: 7, life: 34, col: d.mat === 'tel' ? '#ffd84a' : '#ff8a7a' });
        if (UTXT[d.mat]) floats.push({ y0: d.y - d.h * 0.5 - 34, x: d.x, y: d.y - d.h * 0.5 - 34, t: 0, fix: true, txt: TR(UTXT[d.mat]), big: true, sub: '' });
        if (d.mat === 'troll') for (var tr = 0; tr < 3; tr++) floats.push({ y0: d.y - 40 - tr * 36, x: d.x, y: d.y - 40 - tr * 36, t: 0, fix: true, txt: TR('Olen tavaline kodanik!'), big: false, sub: '' });
        if (d.mat === 'majaT') floats.push({ y0: d.y - 24, x: d.x, y: d.y - 24, t: 0, fix: true, txt: TR('Meid pole siin!'), big: true, sub: '' });
        if (d.mat === 'tv' || d.mat === 'troll' || d.mat === 'speaker') burst('spark', 9, d.x, d.y, { sp: 6, r: 7, life: 30, col: '#bfe8ff' });
        if (d.boom) { burst('spark', 22, d.x, d.y, { sp: 9, r: 9, life: 48, col: '#ffd84a' }); burst('spark', 14, d.x, d.y, { sp: 6, r: 8, life: 56, col: '#6fc0ff' }); if (audio) audio.play('blast', 0.6); if (!reduced) shake = 6; } else if (!reduced) shake = Math.max(shake, 3);
        if (last) burst('spark', 20, d.x, d.y - 20, { sp: 8, up: 4, r: 9, life: 60, col: '#ffd84a' });
        if (d.mat !== 'majaT') floats.push({ y0: d.y, x: d.x, y: d.y, t: 0, txt: d.gen === 2 ? TR('Rohkem pole!') : d.gen ? TR('Veel üks!') : last ? TR('Kõik käes!') : d.got + ' / ' + d.total, big: last && !d.gen, sub: '' });
        if (matArt[d.mat] && matArt[d.mat].fallen) fallen.push({ k: d.mat, x: d.x, y: d.bottom, w: d.w, t: 0 });
        if (audio) { audio.onEvent('break', d); if (d.mat === 'speaker' && audio.talk) { audio.talk('fun' + d.id, 'speaker', '', 0.9, ''); setTimeout(function () { if (audio.hush) audio.hush('fun' + d.id); }, 260); } }   // valjuhääldi jääb poole sõna pealt vait
      }
      if (type === 'targetDown') {
        burst('puff', 5, d.x, d.y + 8, { sp: 2.6, r: 15, life: 26, col: 'rgba(245,240,232,1)', jit: 14 });
        burst('spark', 9, d.x, d.y, { sp: 5, r: 9, life: 34, col: '#ffd84a' });
        if (!reduced) { if (game.steps - lastStop > 30) { hitStop = 2; lastStop = game.steps; } if (aliveTargets() === 0) slowMo = 70; }
      }
      if (type === 'blast') {
        burst('puff', 12, d.x, d.y, { sp: 3.5, r: 30, life: 70, col: 'rgba(120,110,100,1)', jit: 30 });
        burst('chip', 12, d.x, d.y, { sp: 8, up: 3, r: 5, life: 50, col: '#3a3a3a' });
        burst('spark', 10, d.x, d.y, { sp: 9, r: 6, life: 22, col: '#ffb340' });
        if (!reduced && game.steps - lastStop > 30) { hitStop = 2; lastStop = game.steps; }
      }
      // lagunemise astmed: plokk pudeneb 66% ja 33% juures (killud ja tolm), praod tulevad juurde
      if (type === 'hit' && d.kind === 'block' && !reduced) {
        var hb = null; for (var bi = 0; bi < game.blocks.length; bi++) if (game.blocks[bi].id === d.id) { hb = game.blocks[bi]; break; }
        if (hb && hb.sl.hp != null) {
          var hr = hb.sl.hp / hb.sl.maxHp, stg = hr < 0.33 ? 2 : hr < 0.66 ? 1 : 0;
          if (stg > (hb.sl.fxStage || 0)) { hb.sl.fxStage = stg; matBurst(d.mat, 4 + stg * 2, d.x, d.y, { sp: 3, up: 2, r: 5, life: 50, jit: Math.min(hb.sl.w, hb.sl.h) }); burst('puff', 2, d.x, d.y, { sp: 1, r: 16, life: 36, col: 'rgba(225,212,190,1)' }); }
        }
      }
      if (type === 'early') floats.push({ x: d.x, y: d.y - 46, t: 0, txt: TR('Liiga vara!'), big: true, sub: '' });
      if (type === 'bonk' && d.r > 100) { floats.push({ x: d.x, y: d.y - 30, t: 0, txt: TR('BONK!'), big: true, sub: '' }); burst('spark', 8, d.x, d.y, { sp: 7, r: 8, life: 26, col: '#ffe066' }); }
      if (type === 'hit' && d.kind === 'projectile' && d.strength > 8) burst('puff', 3, d.x, d.y + 10, { sp: 1.4, r: 18, life: 40, col: 'rgba(225,212,190,1)' });
      if (type === 'ability' && d.ability === 'egg') burst('feather', 9, d.x, d.y, { sp: 3, up: 1, r: 7, life: 90, col: '#f29bb0', col2: 'rgba(160,60,90,.55)' });
      if (type === 'hit' && d.kind === 'projectile' && d.type === 'boost' && d.strength > 6) burst('feather', 6, d.x, d.y, { sp: 3.5, up: 1.5, r: 7, life: 90, col: '#f29bb0' });
      if (type === 'break' || type === 'targetDown') {
        // samal ajal samas kohas tekkinud numbrid lähevad üksteise kohale, mitte peale
        floats.push({ y0: d.y, x: d.x, y: d.y, t: 0, txt: '+' + d.points, big: d.combo > 1, sub: d.combo > 1 ? TR('kombo') + ' x' + d.mult : '' });
      }
      if (type === 'won') { saveBest(d.stars); pyroStart(); }
      // boss kaotas elu: raputus, lühike aegluup, lause; ümberehitus tuleb tolmupilvega
      if (type === 'bossPhase') { shake = reduced ? 0 : 16; slowMo = reduced ? 0 : 40; floats.push({ y0: d.y, x: d.x, y: d.y - 40, t: 0, txt: '♥'.repeat(d.lives), big: true, sub: d.shot ? '+1 ' + TR('kuul') : '' }); }
      if (type === 'bossBuild') burst('puff', 6, d.x, d.y, { sp: 2, r: 22, life: 50, col: 'rgba(225,212,190,1)' });
      if (type === 'ready') syncQueue(true);
      if (type === 'hit' && d.kind === 'target') hitAt[d.id] = game.steps;
      quipEvent(type, d); skyEvent(type, d);
      // kindral: iga tabamus pudistab medaleid
      if (type === 'hit' && d.kind === 'target' && d.type === 'tough' && !reduced) for (var mi = 0; mi < 3; mi++) burst('medal', 1, d.x, d.y, { sp: 2.6, up: 3 + mi, r: 8, life: 70 });
      if (type === 'break' && matArt[d.mat] && matArt[d.mat].fallen) fallen.push({ k: d.mat, x: d.x, y: d.bottom, w: d.w, t: 0 });
      if (type === 'targetDown') downs.push({ x: d.x, y: d.y, t: game.steps });
      if (type === 'targetDown') ghosts.push({ x: d.x, y: d.y, r: d.size, type: d.who && opts.characters && opts.characters['target:' + d.who] ? d.who : d.type, t: 0, vx: (ghosts.length % 2 ? -1 : 1) * (1.1 + (Math.round(d.x) % 7) * 0.22), w: (ghosts.length % 2 ? -1 : 1) * (0.055 + (Math.round(d.x) % 5) * 0.012) });   // sama varuvõti nagu elus vastasel
      if (audio) audio.onEvent(type, d);
      if (audio && audio.hush && type === 'targetDown') audio.hush(d.id);
      if (type === 'blast') { if (fxImg.blast) fxs.push({ k: 'blast', x: d.x, y: d.y, s: d.r * 1.5, t: 0, life: 30 }); else rings.push({ x: d.x, y: d.y, r: d.r, t: 0 }); shake = reduced ? 0 : 14; }
      if (type === 'splat') {   // muna plahvatab: välgatus, kohe täissuur tulepall, lööklaine ja väikesed koorekillud; tolm ei kata tuld
        parts = parts.filter(function (q) { return !(q.k === 'puff' && !q.t && Math.abs(q.x - d.x) < 60 && Math.abs(q.y - d.y) < 60); });
        for (var bi = fxs.length - 1; bi >= 0; bi--) if (fxs[bi].k === 'blast' && !fxs[bi].t) { fxs[bi].s = 250; fxs[bi].hot = 1; if (fxImg.eggboom) { fxs[bi].k = 'eggboom'; fxs[bi].life = 42; } break; }
        rings.push({ x: d.x, y: d.y, r: 130, t: 0 });
        burst('chip', 16, d.x, d.y, { sp: 12, up: 3, r: 5, life: 46, col: '#1763c6' }); burst('chip', 12, d.x, d.y, { sp: 10, up: 4, r: 5, life: 42, col: '#ffd60a' }); burst('spark', 10, d.x, d.y, { sp: 11, up: 2, r: 8, life: 30, col: '#ffd84a' });
      }
      if (type === 'smash') { shake = reduced ? 0 : Math.max(shake, 9); if (!reduced && game.steps - lastStop > 20) { hitStop = 2; lastStop = game.steps; } burst('spark', 7, d.x, d.y, { sp: 7, r: 8, life: 26, col: '#ffe066' }); }
      if (type === 'swing') { shake = reduced ? 0 : Math.max(shake, 5); rings.push({ x: d.x, y: d.y, r: 70, t: 0, col: '#ffffff' }); }
      if (type === 'bossBack') { var bk = bodyById(d.id); if (bk) { bk.px = bk.rx = d.x; bk.py = bk.ry = d.y; } }
      if (type === 'bonk') { rings.push({ x: d.x, y: d.y, r: d.r, t: 0, col: '#ffffff' }); shake = reduced ? 0 : Math.max(shake, 5); }
      if (type === 'ability' && d.ability === 'split' && hasRig('projectile:split')) { burst('chip', 12, d.x, d.y, { sp: 7, up: 2, r: 5, life: 34, col: '#5a5246' }); burst('chip', 6, d.x, d.y, { sp: 6, up: 2, r: 4, life: 30, col: '#e8dcc0' }); burst('puff', 3, d.x, d.y, { sp: 1.4, r: 18, life: 30, col: 'rgba(235,225,210,1)', jit: 8 }); }
      if (type === 'ability' && d.ability === 'split' && fxImg.split && !hasRig('projectile:split')) fxs.push({ k: 'split', x: d.x, y: d.y, s: 120, t: 0, life: 16 });
      else if (type === 'ability' && d.ability !== 'bomb') rings.push({ x: d.x, y: d.y, r: 70, t: 0 });
      if (opts.onEvent) opts.onEvent(type, d);
    }

    function colorOf(kind, key) {
      var c = game.cfg;
      if (kind === 'block') return c.materials[key].color;
      if (kind === 'target') return (c.targets[key] || c.targets.basic).color;
      return c.projectiles[key].color;
    }

    function load(i) {
      levelIndex = Math.max(0, Math.min(levels.length - 1, i));
      game = createGame(levels[levelIndex], opts.config, onEvent);
      introT = (opts.intro === false || reduced) ? 0 : 120;
      fx = []; floats = []; rings = []; shake = 0; parts = []; hitStop = 0; slowMo = 0; jelly = {}; lookT = lookShot = 0; watch = false; watchDx = 0; drag = null; pull = null; camSnap = true; free = null; freeBack = false;
      trail = []; lastTrail = []; airReset();
      band.x = band.px = game.anchor.x; band.y = band.py = game.anchor.y + SAG; band.vx = band.vy = 0; band.carry = null;
      GRAV = game.engine.gravity.y * game.engine.gravity.scale * DT * DT;
      if (audio && audio.hush) audio.hush();
      rope = null; threads = null; queue = []; loadAnim = null; hitAt = {}; downs = []; passed = {}; ghosts = []; bubbles = []; stare = null; pot = null; lastQuip = -999; lastTalk = 0; said = {}; reply = null; mis = { q: [], hit: true, row: 0, n: 0 }; hl = null; syncQueue(false);
      if (cw > 1) resize();
      qReset(); bakeC = {};
      loadAt = performance.now(); rigMiss = {}; demo = null; demoT = 0; demoPts = null; demoHide = false; tapOn = false; preloadLevel(); setTimeout(function () { if (!destroyed) preloadNext(levelIndex + 1); }, 2500);   // ainult selle taseme tegelaste lehed
      if (opts.onEvent) opts.onEvent('load', { level: levelIndex, name: levels[levelIndex].name || '' });
    }

    // joonistuse tihedus: kui kaadrid jäävad aeglaseks, astutakse alla 2 > 1.6 > 1.25 (ainult alla, mitte tagasi).
    // Aken on 20 kaadrit (umbes pool sekundit): 11 aeglast (> 26 ms) või 5 väga aeglast (> 45 ms) järjest = üks aste alla.
    // Pärast taseme laadimist ja astet jäetakse 30 kaadrit vahele (laadimise ja küpsetamise tipud ei ole aeglane telefon).
    // Kohanduv kvaliteet: viimase 30 kaadri keskmine üle 25 ms (või mitu väga aeglast kaadrit järjest) vähendab joonistuse tihedust (DPR) ja osakeste hulka,
    // alla 14 ms 90 kaadrit järjest tõstab ühe astme tagasi. Kui tõstetud aste kukub 150 kaadri jooksul uuesti alla, jääb see aste kuni lehe sulgemiseni.
    var DPR_STEPS = [2, 1.6, 1.25, 1], dprStep = (root.devicePixelRatio || 1) >= 2.5 ? 1 : 0, dprBase = dprStep, pq = 0, slowN = 0, frameN = 0, vslowRun = 0, dHold = 30;
    var ring = [], ringN = 0, lowRun = 0, raisedAt = -1, noRaise = false, tFrames = 0;
    function pk() { return pq === 0 ? 1 : pq === 1 ? 0.65 : 0.4; }   // osakeste piiride kordaja
    function qReset() { frameN = slowN = vslowRun = lowRun = 0; ringN = 0; ring.length = 0; dHold = 30; }
    function qualityDown() {
      var moved = false;
      if (dprStep < DPR_STEPS.length - 1 && (root.devicePixelRatio || 1) > DPR_STEPS[dprStep + 1]) { dprStep++; moved = true; }
      if (pq < 2) { pq++; moved = true; }
      if (moved && raisedAt >= 0 && tFrames - raisedAt < 150) noRaise = true;
      raisedAt = -1; if (moved) resize(true); qReset();
    }
    function qualityUp() {
      if (dprStep > dprBase) dprStep--;
      if (pq > 0) pq--;
      raisedAt = tFrames; resize(true); qReset();
    }
    function densityWatch(dt) {
      if (paused || dt <= 0 || dt >= 100) return;
      if (dHold > 0) { dHold--; return; }
      tFrames++; frameN++; if (dt > 26) slowN++;
      vslowRun = dt > 45 ? vslowRun + 1 : 0;
      ring[ringN++ % 30] = dt;
      var avg = 0, k;
      if (ring.length >= 30) { for (k = 0; k < 30; k++) avg += ring[k]; avg /= 30; }
      var canDown = dprStep < DPR_STEPS.length - 1 || pq < 2, last = dprStep >= 2;
      if (canDown && (vslowRun >= (last ? 8 : 5) || (frameN >= 20 && slowN >= (last ? 16 : 11)) || (avg > 25 && ring.length >= 30))) { qualityDown(); return; }
      lowRun = avg && avg < 14 ? lowRun + 1 : 0;
      if (!noRaise && lowRun >= 90 && (dprStep > dprBase || pq > 0)) qualityUp();
    }
    function resize(keepCam) {
      var r = el.getBoundingClientRect();
      cw = Math.max(1, r.width); ch = Math.max(1, r.height);
      dpr = Math.min(DPR_STEPS[dprStep], root.devicePixelRatio || 1);
      canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
      finger = Math.max(110, Math.min(170, Math.min(cw, ch) * game.cfg.aimFinger));
      if (keepCam !== true) camSnap = true;   // tihedus muutub, kaamera ei hüppa
    }
    function toWorld(e) {
      var r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) / s + camX, y: camB - (ch - (e.clientY - r.top)) / s };
    }
    function toScreen(x, y) { return { x: (x - camX) * s, y: ch - (camB - y) * s }; }

    /* Kaamera raam: kõik elus vaenlased on alati pildis. Sihtides ka ragulka ja ootajad, lennu ajal kuul.
     * Suum valitakse nii, et raam mahub ekraanile (üleval jääb ruumi HUD-ile), keskele joondatult. */
    function looking() { return !watch && aliveTargets() > 0 && introT > 34; }
    // tõusva kuuli kaare tipp: kaamera arvestab sellega kohe lasu hetkest, mitte alles siis, kui kuul juba üle serva läheb
    function apexY(b) {
      var v = Matter.Body.getVelocity(b), g = game.cfg.gravity * game.engine.gravity.scale * DT * DT;
      return v.y < 0 && !game.current.hitAt && !game.current.used ? b.position.y - v.y * v.y / (2 * g) : b.position.y;
    }
    var held = null;   // lasu kaader: võetakse lasu hetkel, lasu jooksul ainult laieneb (kaamera teeb ühe liikumise sisse ja pärast ühe tagasi)
    function framing() {
      // taseme algul ja pärast iga lasku näitab kaamera korraks lähedalt, kus vastased on
      if (looking()) return overview(ch - HUD_TOP - insB, insB);
      if (watch) return overview(ch - HUD_TOP - (insB || 58), insB || 58);
      if (game.air && game.state === 'aim') return airFrame(game.air);
      var a = game.anchor, i, b, minX = 1e9, maxX = -1e9, minY = 1e9;
      function add(x0, x1, y0) { if (x0 < minX) minX = x0; if (x1 > maxX) maxX = x1; if (y0 < minY) minY = y0; }
      var tminX = 1e9, tmaxX = -1e9;
      var cur = game.current, fl = game.state === 'fly' && cur && cur.body && !cur.exploded;
      var over = game.state === 'won' || game.state === 'lost' || (game.targets.length && aliveTargets() === 0) || !game.targets.length;
      // püstine ekraan: laius piirab suumi, seega raamitakse ainult lähim osa kindlusest (sihtimisel lähim vastane,
      // lennul kuuli ümbrus). Kogu maailm tuleb ette intros ja lõpus.
      var narrow = cw < ch * 0.8 && !over && introT <= 40, nearX = 1e9;
      if (narrow) for (i = 0; i < game.targets.length; i++) if (!game.targets[i].sl.dead) nearX = Math.min(nearX, game.targets[i].position.x);
      // püsti: lennu ajal ja hetk pärast lasku lähivaade (umbes 620 ühikut laiusesse), kogu laius ainult sihtimiseks
      // kuni kuul on alles ragulkas või selle taga, seisab kaamera sihtimise kaadris: muidu sõidab see kuuli eest ära
      var early = fl && cur.body.position.x < a.x + 50 && cur.body.velocity.x > 0;
      var shot = !over && introT <= 40 && !pulling() && !early && (game.state === 'fly' || game.state === 'settle' || lookT > 0);
      if (!shot) held = null;
      if (narrow && shot && nearX < 1e9) return closeup(fl ? cur.body : null, nearX);
      function inView(x) {
        if (!narrow) return true;
        return x < nearX + 200;
      }
      for (i = 0; i < game.targets.length; i++) { b = game.targets[i]; if (!inView(b.position.x)) continue; add(b.position.x - b.sl.r, b.position.x + b.sl.r, b.position.y - b.sl.r); tminX = Math.min(tminX, b.position.x); tmaxX = Math.max(tmaxX, b.position.x); }
      // ehitised vaenlaste ümber (kontekst), mitte kaugele lennanud tükid
      for (i = 0; i < game.blocks.length; i++) { b = game.blocks[i]; if (b.position.x > tminX - 260 && b.position.x < tmaxX + (narrow ? 60 : 260)) add(b.position.x - 20, b.position.x + 20, b.position.y - Math.max(b.sl.w, b.sl.h) / 2); }
      if (over) {
        // lõpp: kogu maailm, ragulka koos ootajatega ja kõik, mis maailma sisse jäi (ka kaugele lennanud tükid)
        for (i = 0; i < game.blocks.length; i++) { b = game.blocks[i]; if (b.position.x > -100 && b.position.x < W + 100 && b.position.y < GROUND_Y + 50) add(b.position.x - 30, b.position.x + 30, b.position.y - Math.max(b.sl.w, b.sl.h) / 2); }
        for (i = 0; i < game.terrain.length; i++) { var tb = game.terrain[i].bounds; if (tb) add(tb.min.x, tb.max.x, tb.min.y); }
        add(Math.min(a.x - 380, a.x - 120 - 58 * Math.max(0, queue.length - 1)), a.x + 80, a.y - 120);   // ka traktor ragulka taga
      }
      else if (introT > 40) { /* intro: ainult kindlus */ }
      else if (shot) {
        // kindlus lasu hetkel; elus vastased koos liikumise suunaga lisanduvad, kokku kaader ei tõmbu
        if (!held || held.x0 == null) held = { x0: minX, x1: maxX, y: minY };
        for (i = 0; i < game.targets.length; i++) { b = game.targets[i]; if (b.sl.dead || b.position.x < -300 || b.position.x > W + 300) continue; var lead = b.velocity.x * 14; held.x0 = Math.min(held.x0, b.position.x - b.sl.r - 14 + Math.min(0, lead)); held.x1 = Math.max(held.x1, b.position.x + b.sl.r + 14 + Math.max(0, lead)); held.y = Math.min(held.y, b.position.y - b.sl.r - 14 + Math.min(0, b.velocity.y * 10)); }
        minX = held.x0; maxX = held.x1; minY = held.y;
        if (fl) [cur.body].concat(cur.extra).forEach(function (p) { if (p.position.x > -200 && (p.position.x < held.x0 || (p === cur.body && !cur.hitAt && p.position.x < held.x1 + 60))) add(p.position.x - 40, p.position.x + 40, Math.min(p.position.y, p === cur.body ? apexY(p) : 1e9) - 40); });
      } else if (narrow) add(a.x - 130, a.x + 60, a.y - 80);   // püsti loeb iga piksel: ragulka ja tõmbe ruum, järjekord võib serva taha jääda
      else {
        add(a.x - 70 - 58 * Math.max(0, queue.length - 1) - 40, a.x + 60, a.y - 80);
      }
      if (minX > maxX) { minX = 0; maxX = W; minY = GROUND_Y - 300; }
      var B0 = GROUND_Y + 50, w = maxX - minX + (narrow ? 24 : CAM_PAD * 2), h = B0 - (minY - CAM_PAD);
      var base = Math.min(ch / H, cw / 1100);
      var ts = Math.max(0.12, Math.min(cw < ch * 0.8 ? cw / 560 : over ? base * 1.15 : shot ? Math.min(1.2, ch / 520, aimS * 1.3) : Math.min(1.2, ch / 520), cw / w, (ch - HUD_TOP - insB - (shot ? 56 : 0)) / h));   // lasu ajal ruum mullile vastase pea kohal
      // vaba kõrgus jagatakse: osa läheb maa alla (muld), sisu tõuseb ekraani keskele, mitte ei kleepu alla
      var extra = Math.max(0, (ch - HUD_TOP - insB - (narrow ? insT : 0)) / ts - h);
      var bb = B0 + insB / ts + extra * (insB ? 0.08 : narrow ? 0.5 : 0.3);
      if (!narrow && !insB) bb = Math.max(bb, Math.min(GROUND_Y + 142, minY - 12 + (ch - HUD_TOP) / ts));   // maa-alune leid nähtavale, kui sisu mahub ikka paneeli alla
      if (!over && !shot && introT <= 40) aimS = ts;
      return { s: ts, x: (minX + maxX) / 2 - cw / ts / 2, b: bb };
    }
    var aimS = 1;   // sihtimise suum: lennu ajal läheb kaamera kõige rohkem 30% lähemale

    // drooni lend: kindlus ja droon koos, lähenedes suumib sujuvalt sisse; püsti sõidab kaamera drooniga kaasa
    function airFrame(f) {
      var bot = insB || (ch < 500 ? 46 : 0), B0 = GROUND_Y + 40, hh = ch - HUD_TOP - bot, nar = cw < ch * 0.8, x0, x1, ts, cx;
      if (nar) { ts = Math.max(0.12, Math.min(cw / 640, hh / (B0 - f.y1 + 66))); cx = f.ph === 'in' ? Math.max(game.anchor.x + 120, Math.min(f.x + 150, f.x1 + 40)) : Math.min(f.x1 + 80, f.dropX + 40); }
      else { x1 = f.x1 + 190; x0 = f.ph === 'in' ? Math.max(game.anchor.x - 160, Math.min(f.x - 110, f.x0 - 220)) : f.x0 - 220; ts = Math.max(0.12, Math.min(1.1, cw / (x1 - x0), hh / (B0 - (f.y1 - 66)))); cx = (x0 + x1) / 2; }
      return { s: ts, x: cx - cw / ts / 2, b: B0 + bot / ts + Math.max(0, hh / ts - (B0 - f.y1 + 66)) * 0.35 };
    }

    // püstise ekraani lähivaade: kuul (veidi ettepoole) või kindlus; kõrge kaare puhul suumib välja, et kuul jääks HUD-i alla
    function closeup(ball, nearX) {
      var x0 = 1e9, x1 = -1e9, top = GROUND_Y - 300, i, t;
      for (i = 0; i < game.targets.length; i++) { t = game.targets[i]; if (t.sl.dead || t.position.x > nearX + 480) continue; x0 = Math.min(x0, t.position.x); x1 = Math.max(x1, t.position.x); top = Math.min(top, t.position.y - t.sl.r - 40); }
      var cx = (x0 + x1) / 2, B0 = GROUND_Y + 50;
      if (ball) { cx = Math.min(ball.position.x + ball.velocity.x * 11, Math.max(cx, Math.min(ball.position.x, x1 + 260))); top = Math.min(top, apexY(ball) - 60); }
      if (!held || held.cx == null) held = { cx: cx, y: top }; held.cx = cx = Math.max(held.cx, cx); held.y = top = Math.min(held.y, top);   // ainult edasi ja laiemaks, mitte edasi-tagasi
      var ts = Math.max(0.12, Math.min(cw / 620, (ch - HUD_TOP - insB) / (B0 - top)));
      return { s: ts, x: cx - cw / ts / 2, b: B0 + insB / ts + Math.max(0, (ch - HUD_TOP - insB) / ts - (B0 - top)) * (insB ? 0.2 : 0.5) };
    }
    // ülevaade: kõik elus vastased ja nende ehitised, hh = vaba kõrgus px, bot = alt kinni kaetud px
    function overview(hh, bot) {
      var x0 = 1e9, x1 = -1e9, top = GROUND_Y - 160, i, t, m, n = 0;
      for (i = 0; i < game.targets.length; i++) { t = game.targets[i]; if (t.sl.dead || t.position.x > W + 200) continue; n++; x0 = Math.min(x0, t.position.x - 50); x1 = Math.max(x1, t.position.x + 50); top = Math.min(top, t.position.y - t.sl.r - 46); }
      if (!n) { x0 = 900; x1 = 1500; }
      for (i = 0; i < game.blocks.length; i++) { t = game.blocks[i]; m = Math.max(t.sl.w, t.sl.h) / 2; if (t.position.x > x0 - 90 && t.position.x < x1 + 90) top = Math.min(top, t.position.y - m - 10); }
      var B0 = GROUND_Y + 30, w = Math.max(420, x1 - x0 + 60), ts = Math.max(0.12, Math.min(1, cw / w, hh / (B0 - top)));
      return { s: ts, x: (x0 + x1) / 2 - cw / ts / 2 + watchDx, b: B0 + bot / ts + Math.max(0, hh / ts - (B0 - top)) * 0.25 };
    }
    // luurefoto: üks lisakaader ülevaate kaameraga, lõigatakse sihtlõuendile (kest näitab seda püstises vaates)
    function photo(out) {
      var pw = out.clientWidth, ph = out.clientHeight; if (!pw || !ph || game.state !== 'aim') return false;
      var keep = [s, camX, camB, pull, watchDx, shake], cw0 = cw; watchDx = 0; shake = 0;
      cw = pw; var f = overview(ph, 0); cw = cw0; if (f.s * (GROUND_Y + 30) < 1) return false;
      s = f.s; camX = f.x; camB = f.b; noTalk = true; try { draw(); } finally { noTalk = false; }
      var R = Math.min(2, root.devicePixelRatio || 1), X; out.width = Math.round(pw * R); out.height = Math.round(ph * R); X = out.getContext('2d');
      [bgc, canvas].forEach(function (c) { if (!c.width || c.style.display === 'none') return; var q = c.width / cw; X.drawImage(c, 0, c.height - ph * q, pw * q, ph * q, 0, 0, out.width, out.height); });
      s = keep[0]; camX = keep[1]; camB = keep[2]; watchDx = keep[4]; draw(); return true;
    }
    function setWatch(v) {
      v = !!v && game.state === 'aim' && !game.air; if (v === watch) return;
      watch = v; watchDx = 0; lookT = 0; drag = null; pull = null; onEvent('watch', { on: v });
    }

    // ootel vajutus muutub tõmbeks; kumm venib sõrmeni mõne kaadriga, mitte hüppega
    function waitStep() {
      if (!drag) return;
      if (drag.mode === 'wait' && game.state === 'aim' && !loadAnim && !watch && !game.air) {
        var a = game.anchor, r = canvas.getBoundingClientRect(), px = camX + (drag.x - r.left) / s, near = Math.abs(px - a.x) < Math.max(110, 70 / s) * 1.5;
        if (!drag.touch && !near && cw >= ch * 0.8) { drag = null; return; }
        drag.mode = 'aim'; drag.f = Math.max(50, Math.min(finger, drag.x - r.left - 14)); drag.soft = 0; lookT = 0; pull = { x: 0, y: 0 }; onEvent('pull', {});
      }
      if (drag.mode === 'aim' && drag.soft != null) { drag.soft = Math.min(1, drag.soft + 0.09); pullTo(drag.cx, drag.cy); if (drag.soft === 1) drag.soft = null; }
    }
    function pullTo(x, y) { var k = game.cfg.maxPull / (drag.f || finger) * (drag.soft == null ? 1 : 1 - Math.pow(1 - drag.soft, 2)); pull = game.clampPull((x - drag.x) * k, (y - drag.y) * k); }
    function pulling() { return !!drag && drag.mode !== 'wait' && drag.mode !== 'pan'; }
    function capture(e) { try { canvas.setPointerCapture(e.pointerId); } catch (x) {} }
    function down(e) {
      if (!game) return;
      if (drag && drag.id !== e.pointerId) { e.preventDefault(); return; }   // teine sõrm ei sega käimasolevat tõmmet
      var p = toWorld(e), a = game.anchor;
      if (audio) audio.unlock();
      if (paused) return;
      if (introT) { introT = 0; e.preventDefault(); return; }
      if (watch) { drag = { id: e.pointerId, mode: 'watch', x: e.clientX, x0: watchDx, moved: false }; capture(e); e.preventDefault(); return; }
      if (game.useAbility()) { e.preventDefault(); return; }
      if (game.air) { game.dropAir(); e.preventDefault(); return; }
      capture(e);
      if (game.state === 'aim' && !loadAnim && (e.pointerType === 'touch' || (lookT > 0 && !free) || (Math.abs(camV.x) > 60 && !free) || cw < ch * 0.8 || overSling(e))) {
        // puuteekraanil algab tõmme ükskõik kust; vasaku serva lähedal piisab täistõmbeks lühemast liigutusest
        var room = e.clientX - canvas.getBoundingClientRect().left - 14;
        drag = { id: e.pointerId, mode: 'aim', x: e.clientX, y: e.clientY, f: Math.max(50, Math.min(finger, room)) }; lookT = 0; pull = { x: 0, y: 0 };
        onEvent('pull', {});
      } else if ((game.state === 'aim' && loadAnim) || game.state === 'settle') drag = { id: e.pointerId, mode: 'wait', touch: e.pointerType === 'touch', x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY };   // kuul alles hüppab ragulkasse: tõmme algab kohe, kui ta kohal on
      else if (freeOk() && e.pointerType !== 'touch') { drag = { id: e.pointerId, mode: 'pan', x: e.clientX, y: e.clientY, f: free || { s: s, x: camX, b: camB }, moved: false }; }
      cursor(e); e.preventDefault();
    }
    function move(e) {
      if (!drag) { cursor(e); return; }
      if (drag.id !== e.pointerId) return;
      if (drag.mode === 'pan') { var ddx = e.clientX - drag.x, ddy = e.clientY - drag.y; if (Math.abs(ddx) + Math.abs(ddy) > 5) drag.moved = true; if (drag.moved) setFree(drag.f.s, drag.f.x, drag.f.b - ch / drag.f.s, ddx, ddy); return; }
      if (drag.mode === 'watch') {   // vaatluses liigutab sõrm kaamerat, puudutus ilma liikumiseta lõpetab
        var mx = e.clientX - drag.x; if (Math.abs(mx) > 8) drag.moved = true;
        if (drag.moved) watchDx = Math.max(-1100, Math.min(400, drag.x0 - mx / s));
      }
      if (drag.mode === 'wait') { drag.cx = e.clientX; drag.cy = e.clientY; }
      if (drag.mode === 'aim') {
        // tõmme loetakse sõrme liikumisest ekraanil: täistõmme = finger px igas ekraanisuuruses
        drag.cx = e.clientX; drag.cy = e.clientY; pullTo(e.clientX, e.clientY);
      }
    }
    // süsteem võttis puudutuse ära (teade, žest, akna vahetus): tõmme kaob ilma lasuta
    function cancel(e) { if (!drag || drag.id !== e.pointerId) return; drag = null; pull = null; if (audio && audio.endPull) audio.endPull(); }
    function up(e) {
      if (!drag || drag.id !== e.pointerId) return;
      if (drag.mode === 'pan') { drag = null; if (free) free.at = performance.now(); cursor(e); return; }
      if (drag.mode === 'watch') { var tap = !drag.moved; drag = null; if (tap) setWatch(false); return; }
      if (drag && drag.mode === 'aim' && pull) {
        if (drag.soft != null) { drag.soft = null; pullTo(e.clientX, e.clientY); }
        if (Math.sqrt(pull.x * pull.x + pull.y * pull.y) > 22 && game.launch(pull.x, pull.y)) {
          lastTrail = trail; trail = [];
          var pl = Math.sqrt(pull.x * pull.x + pull.y * pull.y);
          band.x = band.px = game.anchor.x + pull.x; band.y = band.py = game.anchor.y + pull.y;
          band.carry = { sx: band.x, sy: band.y, dx: -pull.x / pl, dy: -pull.y / pl, len: pl };
        }
      }
      drag = null; pull = null;
    }
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', cancel);
    canvas.addEventListener('lostpointercapture', cancel);   // pärast tavalist tõstmist on drag juba tühi

    /* Vaba vaade hiirega (ainult sihtimise ajal): lohista tühja kohta või keri ratast. Sihtida saab ikka ainult ragulkast:
     * haaramisel, lasul, topeltklõpsul, Esc-iga või 7 s järel sõidab kaamera ise tagasi. */
    var free = null, freeBack = false;   // freeBack: kaamera sõidab vabast vaatest tagasi, kindel piir ootab
    function freeOk() { return game && game.state === 'aim' && !watch && !paused && !introT && !game.air && cw >= ch * 0.8; }
    function setFree(ns, wx, wy, px, py) {   // maailma punkt (wx, wy) jääb ekraanil kohta (px, py)
      ns = Math.max(Math.min(aimS, s), Math.min(Math.max(1.5, aimS * 1.9), ns));
      var x = wx - px / ns, b = wy + (ch - py) / ns, half = cw / ns / 2;
      free = { s: ns, x: Math.max(-60, Math.min(W + 60, x + half)) - half, b: Math.max(GROUND_Y - 340 + ch / ns * 0.4, Math.min(GROUND_Y + 150, b)), at: performance.now() };
    }
    function endFree() { if (free) freeBack = true; free = null; }
    function wheel(e) {
      if (!freeOk() || drag) return; e.preventDefault();
      var r = canvas.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, base = free || { s: s, x: camX, b: camB }, d = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY, ns = base.s * Math.exp(-Math.max(-160, Math.min(160, d)) * 0.0022);
      if (d > 0 && ns <= aimS * 1.01) { endFree(); return; }   // lõpuni välja kerides on tavaline kaader
      setFree(ns, base.x + px / base.s, base.b - (ch - py) / base.s, px, py); if (!freeSeen) { freeSeen = true; onEvent('freeview', {}); } noteReakt('vaatab');
    }
    var freeSeen = false;
    canvas.addEventListener('wheel', wheel, { passive: false });
    canvas.addEventListener('dblclick', endFree);
    root.addEventListener('keydown', function (e) { if (e.key === 'Escape' && free) { endFree(); e.stopPropagation(); } });
    function overSling(e) { var p = toWorld(e), a = game.anchor, g = slingGrab(e); return p.x > a.x - g * 1.5 && p.x < a.x + g && Math.abs(p.y - a.y) < g; }
    function slingGrab(e) { return e.pointerType === 'touch' ? Math.max(110, 70 / s) : Math.max(170, 125 / s); }   // hiirel suurem ala, eriti ragulka taga
    function cursor(e) { if (e.pointerType === 'touch' || !game) return; var c = drag ? 'grabbing' : freeOk() ? 'grab' : ''; if (canvas.style.cursor !== c) canvas.style.cursor = c; }

    function updateCam() {
      if (introT && !(introT > 34 && !foesReady() && performance.now() - loadAt < 2500)) introT = Math.max(0, introT - fxd);
      if (watch && game.state !== 'aim') setWatch(false);
      // pärast lasku jääb püstine kaamera hetkeks kindlusele, et tulemust oleks näha
      if (game.state === 'fly') lookShot = 1; else if (game.state === 'settle') lookT = 50; else if (lookShot) { lookShot = 0; lookT = game.state === 'aim' && !pulling() ? 50 : 0; } else if (lookT > 0) lookT = Math.max(0, lookT - fxd);
      if (free && (!freeOk() || pulling() || (!drag && performance.now() - free.at > 7000))) endFree();
      var f = free || framing();
      if (!isFinite(f.s + f.x + f.b)) return;   // vigane raam ei tohi pilti kaotada
      if (!isFinite(s + camX + camB)) camSnap = true;
      if (camSnap || reduced) { s = f.s; camX = f.x; camB = f.b; camV.s = camV.x = camV.b = 0; camSnap = false; return; }
      // suum muutub logaritmiliselt sujuvalt, sihtimise ajal ei liigu kaamera üldse (raam on sama)
      // elus vastane läheb kaadri servale: kaamera liigub kiiremini järele
      var edge = false;
      for (var ti = 0; ti < game.targets.length && !edge && !(cw < ch * 0.8 && game.state !== 'won' && game.state !== 'lost'); ti++) { var tb = game.targets[ti]; if (tb.sl.dead) continue; var qx = (tb.position.x - camX) * s, rr = tb.sl.r * s + 6; if (qx - rr < 0 || qx + rr > cw) edge = true; }
      // vedru (kriitiline summutus): kaamera kiirendab ja pidurdab sujuvalt, liigub ekraani keskpunkt, mitte serv; ajapõhine (30 kuni 120 Hz sama)
      var end = game.state === 'won' || game.state === 'lost' || aliveTargets() === 0;
      var tm = free ? (drag ? 0.07 : 0.16) : edge && !end && !looking() ? 0.24 : watch ? 0.24 : looking() ? 0.3 : game.state === 'fly' ? (cw < ch * 0.8 ? 0.24 : 0.42) : end ? 0.6 : 0.42, h = Math.min(0.034, camDt / 1000) || 1 / 60;   // veninud kaadri järel libiseb edasi, ei hüppa
      // mängija tõmbab juba või lasi lahti enne, kui kaamera ragulka juurde jõudis: kiiremini järele
      var bq = game.state === 'fly' && game.current && game.current.body, away = bq && !game.current.hitAt && (bq.position.x - camX) * s < 0;
      if (away) tm = 0.15; else if (drag && drag.mode === 'aim') tm = 0.24;
      function damp(cur, to, key) { var w = 2 / tm, e = Math.exp(-w * h), d = cur - to, t = (camV[key] + w * d) * h; camV[key] = (camV[key] - w * t) * e; return to + (d + t) * e; }
      var ccx = damp(camX + cw / s / 2, f.x + cw / f.s / 2, 'x');
      s = Math.exp(damp(Math.log(s), Math.log(f.s), 's')); camX = ccx - cw / s / 2; camB = damp(camB, f.b, 'b');
      var fb = game.state === 'fly' && cw < ch * 0.8 && game.current && game.current.body;   // püsti: kuul ei jää kunagi kaadrist välja
      if (fb && !game.current.exploded && fb.position.x < W + 200) { var mg = Math.min(50, (game.flyT || 0) * 2) / s; var cl = fb.position.x < camX + mg ? (fb.position.x > game.anchor.x + 40 ? fb.position.x - mg : null) : fb.position.x > camX + cw / s - mg ? fb.position.x - cw / s + mg : null; if (cl != null) { camV.x = Math.max(-12, Math.min(12, cl - camX)) * 60; camX = cl; } }
      // kindel piir: ükski elus vastane ei jää kaadrist välja (sujuv liikumine võib jääda mõne kaadri hiljaks)
      var mnx = 1e9, mxx = -1e9, mny = 1e9;
      for (var ci = 0; ci < game.targets.length; ci++) { var ct = game.targets[ci]; if (ct.sl.dead) continue; var cr = ct.sl.r + 4;
        if (ct.position.x < -300 || ct.position.x > W + 300 || ct.position.y > GROUND_Y + 200) continue;
        mnx = Math.min(mnx, ct.position.x - cr); mxx = Math.max(mxx, ct.position.x + cr); mny = Math.min(mny, ct.position.y - cr); }
      if (mnx < mxx && !watch && !free && !freeBack && cw >= ch * 0.8) {
        var sNeed = Math.min(cw / (mxx - mnx), ch / Math.max(1, camB - mny));
        var soft = 1 - Math.pow(0.62, fxd), mid = camX + cw / s / 2;   // eemale paisatud vastasele minnakse järele mõne kaadriga, mitte ühe hüppega
        if (s > sNeed) { s += (sNeed - s) * soft; camX = mid - cw / s / 2; }
        if (mnx < camX) camX += (mnx - camX) * soft; else if (mxx > camX + cw / s) camX += (mxx - cw / s - camX) * soft;
      }
      // väga lähedal: kinni, et kaader oleks täpselt sama ja paigalseisev maastik tuleks vahemälust
      if (Math.abs(f.x - camX) < 0.05 && Math.abs(f.b - camB) < 0.05 && Math.abs(f.s - s) < 0.0002) { camV.s = camV.x = camV.b = 0; camX = f.x; camB = f.b; s = f.s; }
      if (freeBack && (Math.abs(f.x - camX) < 3 || game.state !== 'aim')) freeBack = false;
    }

    function sprite(key, x, y, w, h, angle, hurt) {
      var img = (hurt && images[key + ':hurt']) || images[key];
      if (!img) return false;
      ctx.save(); ctx.translate(x, y); ctx.rotate(angle || 0);
      ctx.drawImage(img, -w / 2, -h / 2, w, h); ctx.restore();
      return true;
    }

    /* ---------- plokkide kunst ---------- */
    function dropBakes() { blockCache = {}; blockCount = 0; bakeC = {}; }   // kunst jõudis kohale: enne seda küpsetatud pildid uuesti
    var matArt = {};
    Object.keys(opts.materialArt || {}).forEach(function (mk) {
      var src = opts.materialArt[mk], a = matArt[mk] = { cracks: [] };
      function load(url, cb) { if (!url) return; var im = new Image(); im.onload = function () { bmp(im, cb); }; im.src = url; }
      load(src.atlas, function (im) { a.atlas = im; dropBakes(); });   // 4 kahjuastet: tala 660x110 ja ruut 110x110, read 116 px sammuga (art/blocks/cut.py)
      load(src.tex, function (im) { a.tex = im; a.pat = null; dropBakes(); });
      load(src.frame, function (im) { a.frame = im; });
      (src.states || []).forEach(function (u, i) { load(u, function (im) { a.states = a.states || []; a.states[i] = im; }); });
      load(src.fallen, function (im) { a.fallen = im; });
      (src.cracks || []).forEach(function (u, i) { load(u, function (im) { a.cracks[i] = im; }); });
    });
    // 9-slice: nurgad paigal, servad venivad, keskosa ei joonistata (seal on tekstuur)
    function nine(im, x, y, w, h, sp, d, g) {
      g = g || ctx; var S = im.width, M = S - 2 * sp, ix = w - 2 * d, iy = h - 2 * d;
      if (ix < 0 || iy < 0) return;
      g.drawImage(im, 0, 0, sp, sp, x, y, d, d); g.drawImage(im, S - sp, 0, sp, sp, x + w - d, y, d, d);
      g.drawImage(im, 0, S - sp, sp, sp, x, y + h - d, d, d); g.drawImage(im, S - sp, S - sp, sp, sp, x + w - d, y + h - d, d, d);
      g.drawImage(im, sp, 0, M, sp, x + d, y, ix, d); g.drawImage(im, sp, S - sp, M, sp, x + d, y + h - d, ix, d);
      g.drawImage(im, 0, sp, sp, M, x, y + d, d, iy); g.drawImage(im, S - sp, sp, sp, M, x + w - d, y + d, d, iy);
    }
    // Plokk kunstiga: tekstuur (süü piki pikka külge), praod elu järgi, raam. false = kunsti pole, joonista vanaviisi.
    // Telliskivi muster tehakse koodis (kahes reas nihkes tellised), praod kivi omad
    (function () {
      if (typeof document === 'undefined' || matArt.brick) return;
      var cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; var x = cv.getContext('2d');
      x.fillStyle = '#d9cfc3'; x.fillRect(0, 0, 256, 128);
      for (var r = 0; r < 4; r++) for (var cI = -1; cI < 5; cI++) {
        var bx = cI * 64 + (r % 2) * 32, by = r * 32, shade = 160 + ((r * 7 + cI * 13) % 5) * 9;
        x.fillStyle = 'rgb(' + shade + ',' + Math.round(shade * 0.42) + ',' + Math.round(shade * 0.3) + ')';
        x.fillRect(bx + 2, by + 2, 60, 28);
        x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(bx + 2, by + 2, 60, 4);
        x.fillStyle = 'rgba(0,0,0,.15)'; x.fillRect(bx + 2, by + 26, 60, 4);
      }
      matArt.brick = { tex: cv, cracks: matArt.stone ? matArt.stone.cracks : [] };
    })();
    /* Plokk on küpsetatud pilt: tekstuur, praod, raam, valgus ja vari servas, materjali eripära (puidu lauad ja naelad, klaasi läige,
     * kivi tahutud serv), tume kontuur nagu tegelastel ja killustunud nurgad. Iga suurus ja kahjuaste küpsetatakse üks kord,
     * edasi on plokk igas kaadris üks drawImage. Kaks teravust: lähedal 2, kaugel 1 pikslit maailma piksli kohta. */
    var blockCache = {}, blockCount = 0, blockRes = 2;
    function blkRR(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
    function paintBlock(g, mk, w, h, st, seed, plain) {
      var a = matArt[mk], m = game.cfg.materials[mk], c = game.cfg, rot = m.grain && w > h, ts = c.texScale, glass = mk === 'glass', wood = mk === 'wood', rad = Math.min(3, w / 4, h / 4);
      var rnd = function (i) { var s = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return s - Math.floor(s); };
      g.save(); blkRR(g, -w / 2, -h / 2, w, h, rad); g.clip();
      if (glass) g.globalAlpha = 0.86;   // klaasist paistab taust läbi
      g.save(); if (rot) g.rotate(Math.PI / 2);
      var ox = (seed * 37) % 256, oy = (seed * 53) % 256, hw = (rot ? h : w) / 2 / ts, hh = (rot ? w : h) / 2 / ts;
      g.save(); g.scale(ts, ts); g.translate(ox, oy); g.fillStyle = g.createPattern(a.tex, 'repeat'); g.fillRect(-hw - ox, -hh - oy, hw * 2, hh * 2); g.restore();
      if (m.tint) { g.fillStyle = m.tint; g.fillRect(-w, -h, w * 2, h * 2); }
      g.restore(); g.globalAlpha = 1;
      var L = Math.max(w, h), S = Math.min(w, h);
      if (wood) {   // lauad piki pikka külge ja naelad otstes
        var n = Math.max(1, Math.round(S / 13)); g.lineWidth = 1;
        for (var i = 1; i < n; i++) { var q = -S / 2 + S * i / n; g.strokeStyle = 'rgba(70,35,12,.45)'; g.beginPath(); if (w >= h) { g.moveTo(-w / 2, q); g.lineTo(w / 2, q); } else { g.moveTo(q, -h / 2); g.lineTo(q, h / 2); } g.stroke(); g.strokeStyle = 'rgba(255,230,190,.25)'; g.beginPath(); if (w >= h) { g.moveTo(-w / 2, q + 1); g.lineTo(w / 2, q + 1); } else { g.moveTo(q + 1, -h / 2); g.lineTo(q + 1, h / 2); } g.stroke(); }
        if (L > 34) for (var e = -1; e <= 1; e += 2) for (var k = 0; k < n; k++) { var u = e * (L / 2 - 5), v = -S / 2 + S * (k + 0.5) / n, nx = w >= h ? u : v, ny = w >= h ? v : u; g.fillStyle = '#3b2a1e'; g.beginPath(); g.arc(nx, ny, 1.3, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(255,240,210,.5)'; g.beginPath(); g.arc(nx - 0.4, ny - 0.4, 0.5, 0, Math.PI * 2); g.fill(); }
      } else if (!glass) {   // kivi, betoon, tellis: täpid ja tahutud serv
        var bv = Math.min(4, S / 6);   // tahutud serv: hele üleval ja vasakul, tume all ja paremal
        g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.moveTo(-w / 2, -h / 2); g.lineTo(w / 2, -h / 2); g.lineTo(w / 2 - bv, -h / 2 + bv); g.lineTo(-w / 2 + bv, -h / 2 + bv); g.lineTo(-w / 2 + bv, h / 2 - bv); g.lineTo(-w / 2, h / 2); g.closePath(); g.fill();
        g.fillStyle = 'rgba(30,20,15,.18)'; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(-w / 2, h / 2); g.lineTo(-w / 2 + bv, h / 2 - bv); g.lineTo(w / 2 - bv, h / 2 - bv); g.lineTo(w / 2 - bv, -h / 2 + bv); g.lineTo(w / 2, -h / 2); g.closePath(); g.fill();
        for (var d = 0; d < Math.min(40, w * h / 90); d++) { g.fillStyle = rnd(d) < 0.5 ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.14)'; g.fillRect(-w / 2 + rnd(d + 50) * w, -h / 2 + rnd(d + 90) * h, 1.2, 1.2); }
      }
      if (st && a.cracks[st - 1]) { var cs = L; g.drawImage(a.cracks[st - 1], -cs / 2, -cs / 2, cs, cs); }
      if (a.frame && !plain) { var fd = Math.min(c.frameW, w / 2 - 1, h / 2 - 1); nine(a.frame, -w / 2, -h / 2, w, h, c.frameSrc, fd, g); }
      // valgus ülevalt, vari all; servas kitsas tahk
      var lg = g.createLinearGradient(0, -h / 2, 0, h / 2); lg.addColorStop(0, 'rgba(255,255,255,.28)'); lg.addColorStop(Math.min(0.45, 5 / h), 'rgba(255,255,255,0)'); lg.addColorStop(Math.max(0.55, 1 - 5 / h), 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(40,20,10,.28)');
      g.fillStyle = lg; g.fillRect(-w / 2, -h / 2, w, h);
      if (!glass) { g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-w / 2 + 2.5, h / 2 - 3); g.lineTo(-w / 2 + 2.5, -h / 2 + 2.5); g.lineTo(w / 2 - 3, -h / 2 + 2.5); g.stroke(); }
      if (glass) {   // kaks diagonaalset läiget ja jäine sisemine serv
        g.fillStyle = 'rgba(255,255,255,.42)'; var sh = Math.max(w, h);
        for (var s2 = 0; s2 < 2; s2++) { var o = (s2 ? 0.15 : -0.2) * sh, bw = (s2 ? 0.05 : 0.11) * sh; g.beginPath(); g.moveTo(o - sh, sh); g.lineTo(o - sh + bw, sh); g.lineTo(o + sh + bw, -sh); g.lineTo(o + sh, -sh); g.closePath(); g.fill(); }
        g.strokeStyle = 'rgba(235,250,255,.75)'; g.lineWidth = 1.4; blkRR(g, -w / 2 + 2, -h / 2 + 2, w - 4, h - 4, Math.max(0.5, rad - 1)); g.stroke();
      }
      g.restore();
      // killustunud nurgad (kahjustatud): nurk on ära, serv tume
      if (st >= 2 && !plain) {
        var chips = st === 3 ? 2 : 1; g.save();
        for (var ci = 0; ci < chips; ci++) { var cx = (rnd(ci + 7) < 0.5 ? -1 : 1) * w / 2, cy = (rnd(ci + 11) < 0.5 ? -1 : 1) * h / 2, z = Math.min(S * 0.45, 4 + st * 2.5), sx = -Math.sign(cx), sy = -Math.sign(cy);
          g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + sx * z, cy); g.lineTo(cx + sx * z * 0.35, cy + sy * z * 0.45); g.lineTo(cx, cy + sy * z * 0.9); g.closePath(); g.fill();
          g.globalCompositeOperation = 'source-over'; g.strokeStyle = '#3a2a1e'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(cx + sx * z, cy); g.lineTo(cx + sx * z * 0.35, cy + sy * z * 0.45); g.lineTo(cx, cy + sy * z * 0.9); g.stroke(); }
        g.restore();
      }
      // kontuur nagu tegelastel
      g.save(); if (st >= 2 && !plain) g.globalCompositeOperation = 'source-atop';
      g.strokeStyle = glass ? '#2c4656' : '#3a2a1e'; g.lineWidth = plain ? 1.6 : 2.2; blkRR(g, -w / 2 + 1, -h / 2 + 1, w - 2, h - 2, Math.max(0.5, rad - 0.5)); g.stroke(); g.restore();
    }
    // Plokk joonistatud lehelt. Lühem tala: pool vasakust ja pool paremast otsast, keskel pehme üleminek; pikem: keskosa venib. Püstine post on pööratud tala.
    function paintArt(g, mk, w, h, st, seed) {
      var im = matArt[mk].atlas, m = game.cfg.materials[mk], L = Math.max(w, h), S = Math.min(w, h), k = S / 110, y = st * 116, r = L / S, i, N = 8, F = 22;
      g.save(); g.imageSmoothingQuality = 'high'; if (mk === 'glass') g.globalAlpha = 0.92;
      if (r < 1.5) { if (seed & 1) g.scale(-1, 1); g.drawImage(im, 666, y, 110, 110, -w / 2, -h / 2, w, h); }
      else {
        if (h > w) g.rotate(-Math.PI / 2); if (seed & 1) g.scale(-1, 1);
        var x0 = -L / 2, y0 = -S / 2, half = L / 2 / k, A0 = g.globalAlpha;
        if (half <= 330) {
          var f = Math.min(F, half * 0.5);
          g.drawImage(im, 0, y, half + f / 2, 110, x0, y0, (half + f / 2) * k, S);
          for (i = 0; i < N; i++) { g.globalAlpha = A0 * (i + 1) / N; g.drawImage(im, 660 - half - f / 2 + i * f / N, y, f / N, 110, (-f / 2 + i * f / N) * k, y0, f / N * k + 0.3, S); }
          g.globalAlpha = A0; g.drawImage(im, 660 - half + f / 2, y, half - f / 2, 110, f / 2 * k, y0, (half - f / 2) * k, S);
        } else {
          var e = 230 * k; g.drawImage(im, 0, y, 230, 110, x0, y0, e, S); g.drawImage(im, 430, y, 230, 110, -x0 - e, y0, e, S);
          g.drawImage(im, 230, y, 200, 110, x0 + e - 0.3, y0, L - 2 * e + 0.6, S);
        }
      }
      g.restore(); g.save(); g.globalCompositeOperation = 'source-atop';
      if (m.tint) { g.fillStyle = m.tint; g.fillRect(-w / 2, -h / 2, w, h); }
      if (st < 2) { g.strokeStyle = mk === 'glass' ? '#35566a' : '#3a2417'; g.lineWidth = 1.8; blkRR(g, -w / 2 + 0.7, -h / 2 + 0.7, w - 1.4, h - 1.4, Math.min(3, S / 5)); g.stroke(); }   // kontuur sama tugev kui tegelastel
      g.restore();
    }
    function blockImg(mk, w, h, st, seed, plain) {
      var R = blockRes, key = mk + '|' + Math.round(w * 2) + 'x' + Math.round(h * 2) + '|' + st + '|' + (seed & 3) + (plain ? 'p' : '') + '|' + R, e = blockCache[key];
      if (e) { e.u = game.steps; return e; }
      var P = 2, cv = document.createElement('canvas'); cv.width = Math.ceil((w + P * 2) * R); cv.height = Math.ceil((h + P * 2) * R);
      var g = cv.getContext('2d'); g.scale(R, R); g.translate(w / 2 + P, h / 2 + P); (matArt[mk].atlas ? paintArt : paintBlock)(g, mk, w, h, st, seed & 3, plain);
      e = blockCache[key] = { c: cv, P: P, u: game.steps };
      if (++blockCount > 360) {   // vanemad välja
        var ks = Object.keys(blockCache).sort(function (p, q) { return blockCache[p].u - blockCache[q].u; });
        for (var i = 0; i < 120; i++) { blockCache[ks[i]].c.width = 0; delete blockCache[ks[i]]; } blockCount -= 120;
      }
      return e;
    }
    function drawMatBlock(mk, x, y, w, h, angle, hpRatio, seed, plain) {
      var a = matArt[mk]; if (!a || !(a.atlas || a.tex)) return false;
      var T = ctx.getTransform(), sc = Math.sqrt(T.a * T.a + T.b * T.b); blockRes = sc > 1.15 ? 2 : sc < 0.95 ? 1 : blockRes;
      var st = plain || hpRatio == null ? 0 : hpRatio < 0.25 ? 3 : hpRatio < 0.5 ? 2 : hpRatio < 0.75 ? 1 : 0, e = blockImg(mk, w, h, st, seed, plain);
      ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.drawImage(e.c, -w / 2 - e.P, -h / 2 - e.P, w + e.P * 2, h + e.P * 2); ctx.restore();
      return true;
    }
    // kontaktvari: ploki alumise külje all pehme tume riba (langeb alumisele plokile või maale)
    function contactShadow(b) {
      var sl = b.sl, ang = b.ra + (sl.a0 || 0), dy = Math.cos(ang), dx = Math.sin(ang), side, len, e;
      if (Math.abs(dy) >= Math.abs(dx)) { side = dy > 0 ? 2 : 0; len = sl.w; e = sl.h / 2; } else { side = dx > 0 ? 1 : 3; len = sl.h; e = sl.w / 2; }
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 0.92) return;   // viltu: vari puudub
      ctx.save(); ctx.translate(b.rx, b.ry); ctx.rotate(ang + side * Math.PI / 2);
      var gr = ctx.createLinearGradient(0, -e, 0, -e - 7); gr.addColorStop(0, 'rgba(30,18,10,.26)'); gr.addColorStop(1, 'rgba(30,18,10,0)');
      ctx.fillStyle = gr; ctx.fillRect(-len / 2 + 2, -e - 7, len - 4, 7); ctx.restore();
    }

    // Murdeserv: puit läheb risti süüd pinnuliseks, kivi ja tellis krobeliseks, klaas jääb sirgeks. Naabertükid saavad sama serva, seega klapivad kokku.
    function rough(g, A, B, kind, grainX, first) {
      var dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy) || 1, cross = kind === 'wood' && Math.abs(grainX ? dx : dy) / len < 0.6, amp = kind === 'glass' ? 0 : kind === 'wood' ? (cross ? 9 : 0.7) : kind === 'brick' ? 0.8 : 1.5, step = cross ? 2.7 : 6.5;
      if (first) g.moveTo(A.x, A.y);
      if (amp && len > step * 1.6) {
        var fl = A.x + A.y * 1.37 > B.x + B.y * 1.37, a = fl ? B : A, b = fl ? A : B, n = Math.round(len / step), sd = Math.abs(Math.round((a.x + b.x) * 13 + (a.y + b.y) * 29)) + 1, pts = [], nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
        for (var i = 1; i < n; i++) { var q = Math.sin(sd * 12.9 + i * 78.2) * 43758.5, r = q - Math.floor(q), t = (i + (r - 0.5) * 0.9) / n, o = cross ? ((i % 2 ? 1 : -0.75) * amp * (0.08 + r * r * 0.92) + Math.sin(sd + i * 1.1) * 2.2) : (r - 0.5) * 2 * amp; pts.push([a.x + (b.x - a.x) * t + nx * o, a.y + (b.y - a.y) * t + ny * o]); }
        if (fl) pts.reverse(); for (i = 0; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
      }
      g.lineTo(B.x, B.y);
    }
    var EDGE = { wood: ['#f0d29a', '#3a2417'], glass: ['rgba(255,255,255,.95)', '#35566a'], stone: ['#d3d6da', '#2f2a2c'], brick: ['#e7a183', '#3a1c14'] };
    // ploki kahjustatud pilt lõigatakse tükkideks üheks väikeseks atlaseks (üks lõuend purunenud ploki kohta)
    function cutShards(src) {
      var sl = src.sl, m = game.cfg.materials[sl.mat], kind = BREAK_AS[sl.mat], K = Math.min(2, Math.max(1, s * dpr)), PAD = 13, W0 = sl.w + 24, H0 = sl.h + 24 + (sl.shape === 'onion' ? sl.h * 0.3 : 0), keep = ctx, kr = blockRes, i, k;
      var full = document.createElement('canvas'); full.width = Math.ceil(W0 * K); full.height = Math.ceil(H0 * K);
      ctx = full.getContext('2d'); ctx.scale(K, K); ctx.translate(W0 / 2, H0 / 2);
      var fsl = {}; for (k in sl) fsl[k] = sl[k]; fsl.hp = (sl.maxHp || 1) * 0.3; var fb = { rx: 0, ry: 0, ra: 0, id: src.id, sl: fsl };
      try {
        if (m.sprite && matArt[sl.mat] && matArt[sl.mat].states && matArt[sl.mat].states[0]) drawStateBlock(fb);
        else if ((sl.shape && sl.shape !== 'rect') || !matArt[sl.mat] || !(matArt[sl.mat].atlas || matArt[sl.mat].tex)) drawShapeBlock(fb, m);
        else drawMatBlock(sl.mat, 0, 0, sl.w, sl.h, 0, 0.3, src.id);
      } finally { ctx = keep; blockRes = kr; }
      var cells = [], x = 0, hm = 0; src.polys.forEach(function (P) { var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; P.forEach(function (v) { x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }); var c = { x0: x0 - PAD, y0: y0 - PAD, w: x1 - x0 + PAD * 2, h: y1 - y0 + PAD * 2, x: x }; x += Math.ceil(c.w * K) + 1; hm = Math.max(hm, Math.ceil(c.h * K)); cells.push(c); });
      var at = document.createElement('canvas'); at.width = Math.max(1, x); at.height = Math.max(1, hm); var g = at.getContext('2d'); g.lineJoin = 'round'; g.lineCap = 'round';
      var E = EDGE[kind], gX = sl.shape === 'onion' || sl.mat === 'barrel' || sl.mat === 'fuel' ? false : Math.max(sl.w, sl.h) / Math.min(sl.w, sl.h) >= 1.7 ? sl.w >= sl.h : true;
      src.polys.forEach(function (P, q) {
        var c = cells[q], n = P.length; g.save(); g.beginPath(); g.rect(c.x, 0, Math.ceil(c.w * K), hm); g.clip(); g.setTransform(K, 0, 0, K, c.x - c.x0 * K, -c.y0 * K);
        function path(only) { g.beginPath(); for (var j = 0; j < n; j++) { var A = P[j], B = P[(j + 1) % n]; if (only && A.o) continue; if (A.o) { if (!j) g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); } else rough(g, A, B, kind, gX, only || !j); } if (!only) g.closePath(); }
        g.save(); path(); g.clip(); g.fillStyle = m.edge; g.globalAlpha = kind === 'glass' ? 0 : 1; g.fillRect(c.x0, c.y0, c.w, c.h); g.globalAlpha = 1; g.drawImage(full, -W0 / 2, -H0 / 2, W0, H0);
        path(true); g.strokeStyle = E[0]; g.lineWidth = kind === 'glass' ? 2.6 : 5; g.globalAlpha = kind === 'glass' ? 0.9 : 0.75; g.stroke(); g.restore();   // hele värske murdepind
        path(); g.strokeStyle = E[1]; g.lineWidth = kind === 'glass' ? 1.2 : 1.7; g.stroke(); g.restore();
      });
      full.width = 0; src.at = at; src.cells = cells; src.K = K;
    }
    var cutN = 0;   // korraga lõigatakse kuni kaks plokki kaadri kohta, ülejäänud järgmisel (suur varing ei tee pikka kaadrit)
    function sodur(x, y, r, st) { var nt = noTalk; noTalk = true; ball('target', opts.characters && opts.characters['target:foe-9'] ? 'foe-9' : 'soldier', x, y, r, 0, 1, null, { state: st, t: game.steps, hp: 1, look: { x: -1, y: -0.3 }, id: 'sodur' }); noTalk = nt; }   // nähtavus on juba kontrollitud, x ja y on eseme sees
    // kolm ekraani kirjutavad täpselt sama teksti samal ajal
    // tekst müügisildil ja lepingul (pildil on need tühjad): [keskkoht x, y, laius, kõrgus] osana tüki mõõdust; suurus arvutatakse korra
    var PAPER = { myyk: [0.095, -0.03, 0.54, 0.24, 'MÜÜA', '#b3271c'], myykS: [-0.01, 0.06, 0.86, 0.62, 'MÜÜA', '#b3271c'], leping: [0, -0.05, 0.54, 0.15, 'RAHU', '#4a3a22'] }, paperFs = {};
    function paperText(k, w, h) {
      if (!lobuIm) return; var P = PAPER[k], t = TR(P[4]), id = k + t + Math.round(w), fs = paperFs[id]; ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (!fs) { ctx.font = '40px "AK Display", Rubik, system-ui, sans-serif'; fs = paperFs[id] = Math.min(P[3] * h, 40 * P[2] * w / ctx.measureText(t).width); }
      ctx.font = fs + 'px "AK Display", Rubik, system-ui, sans-serif'; ctx.fillStyle = P[5]; ctx.fillText(t, P[0] * w, P[1] * h);
      if (k === 'leping') { ctx.fillStyle = 'rgba(74,58,34,.35)'; for (var i = 0; i < 3; i++) ctx.fillRect(-w * 0.25, h * (0.07 + i * 0.05), w * (i === 2 ? 0.3 : 0.5), 1.6); }
      ctx.restore();
    }
    function lamp(sl) { var a = 0.5 + 0.5 * Math.sin(game.steps * 0.09); ctx.globalAlpha = 0.35 * a; ctx.fillStyle = '#ff4a3a'; ctx.beginPath(); ctx.arc(sl.w * 0.272, -sl.h * 0.31, 6 + 4 * a, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
    // lipp (level.lipp = x): kaunistus, ei purune. Kangas lehvib tulpadena, varda pool püsib paigal
    var flagCv = null;   // kangas on korra valmis suuruses küpsetatud, et iga tulp ei võtaks suurest lehest
    function flagDraw(x) {
      if (!lobuIm || !seen(x + 40, 80)) return; var v = LOBU.lippV, r = LOBU.lipp, H = 186, cw2 = 88, ch2 = cw2 * r[3] / r[2], n = 16, t = reduced ? 0 : performance.now() / 1000, i, u, y, sx = 176 / n;
      if (!flagCv) { flagCv = document.createElement('canvas'); flagCv.width = 176; flagCv.height = 124; var fx0 = flagCv.getContext('2d'); fx0.imageSmoothingQuality = 'high'; fx0.drawImage(lobuIm, r[0], r[1], r[2], r[3], 0, 0, 176, 124); }
      ctx.save(); ctx.translate(x, GROUND_Y); ctx.drawImage(lobuIm, v[0], v[1], v[2], v[3], -4, -H, 8, H);
      for (i = 0; i < n; i++) { u = (i + 0.5) / n; y = Math.sin(u * 7 - t * 4.2) * 5.2 * u + Math.sin(u * 3.1 - t * 2.3) * 2.4 * u; ctx.drawImage(flagCv, i * sx, 0, sx, 124, 4 + i * cw2 / n, -H + 13 + y, cw2 / n + 0.6, ch2); }
      ctx.restore();
    }
    /* Ilutulestik uue aasta ajal (opts.festive): pärast võitu tõuseb kindluse taha seitse raketti. Kõik on arvutatud ajast, nii et mälu ega osakesi juurde ei tule. */
    var pyro = null;
    function pyroStart() { if (!opts.festive) return; pyro = { t0: performance.now(), n: 0, s: [] }; var C = ['#ffd84a', '#ff6a5a', '#6fc0ff', '#ffffff', '#8fe08a']; for (var i = 0; i < 7; i++) pyro.s.push({ at: 60 + i * 340, x: [0.24, 0.72, 0.46, 0.88, 0.12, 0.62, 0.36][i], y: [0.3, 0.22, 0.4, 0.34, 0.2, 0.36, 0.18][i], c: C[i % 5], c2: C[(i + 2) % 5], r: 0.2 + (i * 37 % 60) / 700, w: 0 }); }
    function pyroDraw() {
      if (!pyro) return; var T0 = performance.now() - pyro.t0, live = false, vw = cw / s, vh = ch / s, U = Math.min(vw, vh), z = U / 700;   // kohad ja suurused on osa ekraanist, nii et telefonis on see sama suur ctx.save(); ctx.lineCap = 'round';
      pyro.s.forEach(function (f, k) {
        var t = (T0 - f.at) / 1000; if (t < 0) { live = true; return; } if (t > 2.5) return; live = true; var y = camB - vh * (1 - f.y), X0 = camX + vw * f.x, fr = f.r * U, i, a, u, v, px, py;
        if (!f.w) { f.w = 1; if (audio) audio.play('fin:vile', 0.16); }
        if (t < 0.62) { if (reduced) return; u = 1 - Math.pow(1 - t / 0.62, 2); ctx.globalAlpha = 0.9; ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 4 * z; py = GROUND_Y - 60 + (y - GROUND_Y + 60) * u; ctx.beginPath(); ctx.moveTo(X0 + Math.sin(u * 9) * 5 * z, py); ctx.lineTo(X0 + Math.sin(u * 9 - 0.5) * 5 * z, py + 44 * z * (1.1 - u)); ctx.stroke(); return; }
        if (f.w === 1) { f.w = 2; if (audio) audio.play('blast', 0.14); }
        t -= 0.62; u = 1 - Math.exp(-t * 3.2); v = Math.max(0, 1 - t / 1.8);
        for (i = 0; i < 24; i++) { a = i / 24 * 6.283 + k; var rr = fr * u * (i % 2 ? 1 : 0.62), tail = fr * 0.16 * v; px = X0 + Math.cos(a) * rr; py = y + Math.sin(a) * rr + 60 * z * t * t; ctx.globalAlpha = v * (t > 1 ? 0.55 + 0.45 * Math.sin(t * 26 + i) : 1); ctx.strokeStyle = i % 2 ? f.c : f.c2; ctx.lineWidth = (2 + 4 * v) * z; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - Math.cos(a) * tail, py - Math.sin(a) * tail - 20 * z * t * v); ctx.stroke(); }
      });
      ctx.restore(); if (!live) pyro = null;
    }
    function trollScreens(sl) {
      var t = reduced ? 150 : game.steps % 200, i, r; ctx.fillStyle = '#7dffa0';
      for (i = 0; i < 3; i++) for (r = 0; r < 3; r++) { var n = Math.max(0, Math.min(1, (t - r * 42) / 40)) * [0.075, 0.06, 0.07][r]; if (n) ctx.fillRect(([0.178, 0.450, 0.728][i] - 0.5) * sl.w, (0.085 + r * 0.045 - 0.5) * sl.h, n * sl.w, sl.h * 0.02); }
    }
    function drawShard(b, dm) {
      if (b.sl.pic) { ctx.save(); ctx.translate(b.rx == null ? b.x : b.rx, b.ry == null ? b.y : b.ry); ctx.rotate(b.ra == null ? b.a : b.ra); if (b.sl.pic === 'sodur') sodur(0, 0, b.sl.w * 0.46, 'scared'); else { lobuAt(b.sl.pic, b.sl.w, b.sl.h); if (b.sl.pic === 'myykS') paperText('myykS', b.sl.w, b.sl.h); } ctx.restore(); return; }
      var q = b.sl, src = q.src; if (!src.at) { if (cutN >= 2) return; cutN++; cutShards(src); }
      var c = src.cells[q.k], K = src.K; ctx.save(); ctx.translate(b.rx == null ? b.x : b.rx, b.ry == null ? b.y : b.ry); ctx.rotate((b.ra == null ? b.a : b.ra) + q.a0);
      ctx.drawImage(src.at, c.x, 0, Math.ceil(c.w * K), Math.ceil(c.h * K), c.x0 - q.cx, c.y0 - q.cy, Math.ceil(c.w * K) / K, Math.ceil(c.h * K) / K); ctx.restore();
    }
    // rusu: maha jäänud tükid jäävad taseme lõpuni lumele, veidi lume sees. Üle 34 tüki: vanimad hajuvad
    function drawRubble() {
      var L = game.rubble || (game.rubble = []), i, q; if (!L.length) return; ctx.save(); ctx.globalAlpha = 1;
      for (i = L.length - 1; i >= 0; i--) { q = L[i]; q.t += fxd; if (i < L.length - 34) q.out = (q.out || 0) + fxd; if (q.out > 40) { L.splice(i, 1); continue; } if (!seen(q.x, 60)) continue; if (q.out) ctx.globalAlpha = 1 - q.out / 40; drawShard(q); ctx.globalAlpha = 1; }
      ctx.restore();
    }
    function seen(x, r) { return x + r > camX && x - r < camX + cw / s; }   // kas asi on pildis: väljas olevat ei joonistata

    // Maastik: muld, servad tumedamad, ülespoole vaatavatel servadel muru
    var hillPat = null;
    function drawTerrain(t) {
      var v = t.sl.verts, c = game.cfg, x0 = t.position.x, y0 = t.position.y, n = v.length, k;
      ctx.save(); ctx.translate(x0, y0);
      ctx.beginPath(); ctx.moveTo(v[0].x, v[0].y);
      for (k = 1; k < n; k++) ctx.lineTo(v[k].x, v[k].y);
      ctx.closePath();
      var top = Infinity, bot = -Infinity;
      for (k = 0; k < n; k++) { top = Math.min(top, v[k].y); bot = Math.max(bot, v[k].y); }
      var gr = ctx.createLinearGradient(0, top, 0, bot); gr.addColorStop(0, c.terrainColor); gr.addColorStop(1, c.terrainEdge);
      ctx.fillStyle = gr;
      if (bgImg.hill) { hillPat = hillPat || ctx.createPattern(bgImg.hill, 'repeat'); if (hillPat.setTransform) { hillPat.setTransform(new DOMMatrix([0.55, 0, 0, 0.55, -((t.id * 137) % 700), top])); ctx.fillStyle = hillPat; } }
      ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = bgImg.hill ? '#2a1810' : c.terrainEdge; ctx.stroke();
      if (!bgImg.hill) {
      // mullatükid: heledamad kiilukesed hajusalt (deterministlik, keha id järgi), nagu kaevatud muld
      ctx.save(); ctx.clip();
      var lft = Infinity, rgt = -Infinity; for (k = 0; k < n; k++) { lft = Math.min(lft, v[k].x); rgt = Math.max(rgt, v[k].x); }
      var sd = (t.id * 9301 + 49297) % 233280;
      ctx.fillStyle = 'rgba(150,100,65,.55)'; ctx.strokeStyle = 'rgba(40,25,15,.45)'; ctx.lineWidth = 1.5;
      for (var cy2 = top + 22; cy2 < bot - 6; cy2 += 30) for (var cx2 = lft + 10 + ((cy2 / 30) % 2) * 22; cx2 < rgt; cx2 += 46) {
        sd = (sd * 9301 + 49297) % 233280; var jx = sd / 233280 * 16 - 8, sz2 = 6 + (sd % 5);
        ctx.beginPath(); ctx.moveTo(cx2 + jx - sz2, cy2 - sz2 * 0.4); ctx.lineTo(cx2 + jx + sz2, cy2 - sz2 * 0.5); ctx.lineTo(cx2 + jx, cy2 + sz2 * 0.7); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
      }
      ctx.lineCap = 'round'; ctx.strokeStyle = '#9fc3dc'; ctx.lineWidth = 6;
      for (k = 0; k < n; k++) {   // lume sinakas alumine serv
        var a0 = v[k], b0 = v[(k + 1) % n], dx0 = b0.x - a0.x, dy0 = b0.y - a0.y, l0 = Math.sqrt(dx0 * dx0 + dy0 * dy0) || 1, nx0 = dy0 / l0, ny0 = -dx0 / l0;
        if (nx0 * (a0.x + b0.x) / 2 + ny0 * (a0.y + b0.y) / 2 < 0) { nx0 = -nx0; ny0 = -ny0; }
        if (ny0 < -0.35) { ctx.beginPath(); ctx.moveTo(a0.x, a0.y + 7); ctx.lineTo(b0.x, b0.y + 7); ctx.stroke(); }
      }
      ctx.strokeStyle = c.grassColor; ctx.lineWidth = 12;
      for (k = 0; k < n; k++) {
        var a = v[k], b = v[(k + 1) % n], dx = b.x - a.x, dy = b.y - a.y, l = Math.sqrt(dx * dx + dy * dy) || 1;
        // väljanormaal (päripäeva/vastupäeva sõltumatu): normaal, mis osutab keskpunktist eemale
        var nx = dy / l, ny = -dx / l, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        if (nx * mx + ny * my < 0) { nx = -nx; ny = -ny; }
        if (ny < -0.35) { ctx.beginPath(); ctx.moveTo(a.x, a.y + 3); ctx.lineTo(b.x, b.y + 3); ctx.stroke(); }   // lumi ka nõlvadel
      }
      ctx.restore();
    }

    function shapePath(sl) {
      var w = sl.w, h = sl.h;
      ctx.beginPath();
      if (sl.shape === 'circle') ctx.arc(0, 0, w / 2, 0, Math.PI * 2);
      else if (sl.verts) { ctx.moveTo(sl.verts[0].x, sl.verts[0].y); for (var k = 1; k < sl.verts.length; k++) ctx.lineTo(sl.verts[k].x, sl.verts[k].y); ctx.closePath(); }
      else if (sl.shape === 'frame') { ctx.rect(-w / 2, -h / 2, w, h); ctx.rect(-w / 2 + sl.t, -h / 2 + sl.t, w - 2 * sl.t, h - 2 * sl.t); }
      else ctx.rect(-w / 2, -h / 2, w, h);
    }

    // Okastraat: keerdus rullid ja okkad
    // Elektriaed: kaks posti, kolm traati, kollased isolaatorid ja liikuv sähvatus
    function drawFence(sl, hp, id) {
      var w = sl.w, h = sl.h, t = game.steps, k, j, ys = [-h * 0.32, 0, h * 0.32];
      ctx.lineCap = 'round';
      ctx.fillStyle = '#3d4147'; ctx.fillRect(-w / 2, -h / 2, 7, h); ctx.fillRect(w / 2 - 7, -h / 2, 7, h);
      ctx.fillStyle = '#f2c13a'; for (k = 0; k < 3; k++) { ctx.fillRect(-w / 2 - 2, ys[k] - 3, 11, 6); ctx.fillRect(w / 2 - 9, ys[k] - 3, 11, 6); }
      ctx.strokeStyle = '#aab0b8'; ctx.lineWidth = 1.6;
      for (k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(-w / 2 + 7, ys[k]); ctx.lineTo(w / 2 - 7, ys[k]); ctx.stroke(); }
      if (hp == null || hp > 0.3) {   // sähvatus: kaar traatide vahel, asukoht muutub paari kaadri järel
        var ph = Math.floor((t + id * 7) / 4), px = -w / 2 + 12 + ((ph * 37) % 100) / 100 * (w - 24), r = Math.min(8, w / 10);
        ctx.strokeStyle = 'rgba(255,240,140,.95)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(px, ys[0]);
        for (j = 1; j <= 4; j++) ctx.lineTo(px + ((ph * (j + 3)) % 3 - 1) * r, ys[0] + (ys[2] - ys[0]) * j / 4);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 0.8; ctx.stroke();
      }
      if (hp != null && hp < 0.5) { ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-w * 0.1, ys[0]); ctx.lineTo(w * 0.1, ys[1]); ctx.lineTo(-w * 0.05, ys[2]); ctx.stroke(); }
    }
    function drawWire(sl, id) {
      var w = sl.w, h = sl.h, n = Math.max(2, Math.round(w / (h * 0.9))), rw = w / n, k, j;
      ctx.strokeStyle = '#3a3f45'; ctx.lineWidth = 2;
      for (k = 0; k < n; k++) {
        var cx = -w / 2 + rw * (k + 0.5);
        ctx.beginPath(); ctx.ellipse(cx, 0, rw * 0.62, h / 2 - 1, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#8a9099'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(cx + 1, -1, rw * 0.62, h / 2 - 2, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
        ctx.strokeStyle = '#3a3f45'; ctx.lineWidth = 2;
        for (j = 0; j < 4; j++) {
          var a = j * 1.57 + (id + k) * 0.7, px = cx + Math.cos(a) * rw * 0.62, py = Math.sin(a) * (h / 2 - 1);
          ctx.beginPath(); ctx.moveTo(px - 3, py - 3); ctx.lineTo(px + 3, py + 3); ctx.moveTo(px + 3, py - 3); ctx.lineTo(px - 3, py + 3); ctx.stroke();
        }
      }
    }
    // Valjuhääldi: post, kast ja ruupor ragulka poole
    function drawSpeaker(sl, hp) {
      var w = sl.w, h = sl.h;
      ctx.fillStyle = '#3d4147'; ctx.fillRect(-w * 0.08, -h * 0.05, w * 0.16, h * 0.55);
      ctx.fillStyle = '#5c6168'; ctx.fillRect(-w * 0.3, h * 0.38, w * 0.6, h * 0.12);
      var g2 = ctx.createLinearGradient(0, -h / 2, 0, h * 0.1); g2.addColorStop(0, '#d9dde2'); g2.addColorStop(1, '#8d939b');
      ctx.fillStyle = g2; ctx.beginPath();
      ctx.moveTo(w * 0.22, -h * 0.32); ctx.lineTo(w * 0.22, -h * 0.08); ctx.lineTo(-w / 2, h * 0.08); ctx.lineTo(-w / 2, -h / 2); ctx.closePath(); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#2e3135'; ctx.stroke();
      ctx.fillStyle = '#2e3135'; ctx.fillRect(w * 0.18, -h * 0.36, w * 0.3, h * 0.32);
      if (hp != null && hp < 0.55) { ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.beginPath(); ctx.moveTo(-w * 0.3, -h * 0.4); ctx.lineTo(-w * 0.1, -h * 0.2); ctx.lineTo(-w * 0.25, -h * 0.05); ctx.stroke(); }
    }

    // Tünn: ümar keha, rõngad, hoiatusmärk; kütusetünn kollane
    // Plokkide küpsetus: iga ploki välimus (materjal, mõõt, kuju, kahjustuse aste) joonistatakse üks kord väikesele lõuendile,
    // kaadris on üks drawImage pöördega. Animeeritud teler jääb küpsetamata. Valgusgradient on küpsetatud ploki enda suunas.
    var bakeC = {}, BAKE_K = 2;
    function hpStage(sl) { var r = sl.hp == null ? 1 : sl.hp / sl.maxHp; return (r < 0.25) + (r < 0.34) + (r < 0.5) + (r < 0.55) + (r < 0.6) + (r < 0.7) + (r < 0.75); }
    function bakeGet(key, bw, bh, fn) {
      var e = bakeC[key];
      if (!e) {
        var oc = document.createElement('canvas'); oc.width = Math.ceil(bw * BAKE_K); oc.height = Math.ceil(bh * BAKE_K);
        var ox = oc.getContext('2d'), keep = ctx; ctx = ox; ox.scale(BAKE_K, BAKE_K); ox.translate(bw / 2, bh / 2);
        try { fn(); } finally { ctx = keep; }
        e = bakeC[key] = oc;
      }
      return e;
    }
    function drawBaked(b, m, fn) {
      var sl = b.sl, pad = 10 + (sl.shape === 'onion' ? sl.h * 0.3 : 0) + (PROP[sl.mat] ? Math.max(sl.w, sl.h) * 0.45 : 0), bw = sl.w + 2 * pad, bh = sl.h + 2 * pad;
      var e = bakeGet(b.id + ':' + hpStage(sl), bw, bh, function () { fn({ rx: 0, ry: 0, ra: 0, id: b.id, sl: sl }, m); });
      ctx.save(); ctx.translate(b.rx, b.ry); ctx.rotate(b.ra); ctx.drawImage(e, -bw / 2, -bh / 2, bw, bh); ctx.restore();
    }
    function snowPath(len, e, th) {
      var L2 = (len -= 5) / 2, sk;   // müts jääb ploki servade vahele, ka kõige laiemast kohast
      ctx.beginPath(); ctx.moveTo(-L2 - 1, -e + 2);
      ctx.quadraticCurveTo(-L2 - 2, -e - th, -L2 + th, -e - th * 0.9);
      for (sk = 1; sk <= 3; sk++) ctx.quadraticCurveTo(-L2 + len * (sk - 0.5) / 3, -e - th * (1.25 + (sk % 2) * 0.2), -L2 + len * sk / 3 - (sk === 3 ? th : 0), -e - th * 0.9);
      ctx.quadraticCurveTo(L2 + 2, -e - th, L2 + 1, -e + 2);
      ctx.quadraticCurveTo(L2 * 0.3, -e + th * 0.55, -L2 * 0.2, -e + th * 0.35);
      ctx.quadraticCurveTo(-L2 * 0.7, -e + th * 0.5, -L2 - 1, -e + 2);
      ctx.fillStyle = '#f6fbff'; ctx.strokeStyle = 'rgba(120,160,200,.55)'; ctx.lineWidth = 1.5; ctx.fill(); ctx.stroke();
    }
    // kas ploki pealmine külg on (peaaegu) üleni teise ploki all (kontroll iga 8 kaadri järel)
    function snowCovered(b) {
      var S = b.sl; if (S.covN > 0) { S.covN--; return S.cov; } S.covN = 7; var A = b.bounds, w = A.max.x - A.min.x, sum = 0;
      var L = S.kind === 'fun' ? game.fun.items : game.blocks; for (var i = 0; i < L.length; i++) { var o = L[i], B = o.bounds; if (o === b || Math.abs(B.max.y - A.min.y) > 6 || B.min.y > A.min.y - 6) continue; sum += Math.max(0, Math.min(A.max.x, B.max.x) - Math.max(A.min.x, B.min.x)); }
      return (S.cov = sum > w * (w < 70 ? 0.3 : 0.75));
    }
    function snowCap(len, e, th) {   // sama pikkus ja külgkaugus annavad sama pildi
      var key = 'snow:' + len + ':' + e, bw = len + 14, bh = th * 4 + 14;
      return { img: bakeGet(key, bw, bh, function () { ctx.translate(0, e); snowPath(len, e, th); }), bw: bw, bh: bh };
    }
    /* autori esemed ühes atlases (art/props3/cut.py kirjutab ristkülikud): terve ja katkine olek. Kuni pilt laeb, joonistab vana kood.
     * Nihe: katkise pildi laius terve suhtes ja keskkoha nihe laiuse suhtes; alus jääb paika. */
    var ESE = /*<ESE>*/{"fuel":[0,0,150,255],"fuel1":[154,0,152,251],"speaker1":[310,0,190,233],"speaker":[504,0,190,231],"fence":[0,259,330,208],"fenceR":[334,259,92,206],"fenceL":[430,259,103,191],"barrel1":[537,259,130,185],"barrel":[0,471,120,184],"tnt1":[124,471,152,142],"tnt":[280,471,140,138],"wire":[424,471,260,97],"wire1":[0,659,262,89]}/*</ESE>*/, eseIm = null, ESE1 = { barrel: [1.08, -0.01], tnt: [1.085, 0], fuel: [1.03, 0.01], speaker: [1, 0] };
    var LOBU = /*<LOBU>*/{"lippV":[0,0,20,490],"myyk":[24,0,300,372],"maja":[328,0,330,347],"majaTR":[662,0,156,342],"majaT":[0,494,320,341],"myykP":[324,494,290,341],"majaL":[618,494,176,334],"majaTL":[0,839,166,319],"vabadus":[170,839,118,302],"taldrik":[292,839,220,280],"abi":[516,839,250,269],"leping":[0,1162,180,261],"majaR":[184,1162,160,245],"tel":[348,1162,220,233],"lumi":[572,1162,228,221],"matr":[0,1427,128,210],"abiL":[132,1427,128,209],"lepingL":[264,1427,96,207],"troll":[364,1427,390,205],"abiR":[758,1427,126,202],"trollA":[0,1641,380,198],"taldrikA":[384,1641,192,197],"kohverA":[580,1641,222,196],"valikA":[0,1843,180,196],"lepingR":[184,1843,92,193],"telR":[280,1843,96,183],"lipp":[380,1843,250,176],"valik":[634,1843,176,166],"myykS":[0,2043,190,164],"vabadusT":[194,2043,112,162],"kohver":[310,2043,190,161],"kohvrid":[504,2043,230,160],"telL":[738,2043,130,151],"kohvridR":[0,2211,130,151],"kohvridL":[134,2211,126,149],"taldrikJ":[264,2211,146,120],"matrL":[414,2211,104,119],"lumiH":[522,2211,230,119],"matrR":[756,2211,92,116],"lumiK":[0,2366,112,115],"vabadusK":[116,2366,30,106],"vabadusA":[150,2366,92,102],"lumiP":[246,2366,92,89],"abiP":[342,2366,174,73],"tool1":[520,2366,104,72],"tool3":[628,2366,104,71],"telM":[736,2366,114,63],"tool2":[0,2485,84,61],"myykM":[88,2485,132,61],"lepingK":[224,2485,136,58]}/*</LOBU>*/, lobuIm = null;   // art/lobu/cut.py
    function lobuAt(k, w, h) { var r = LOBU[k]; if (lobuIm && r) ctx.drawImage(lobuIm, r[0], r[1], r[2], r[3], -w / 2, -h / 2, w, h); }
    if (opts.funArt && typeof Image !== 'undefined') { var li = new Image(); li.onload = function () { lobuIm = li; }; li.src = opts.funArt; }
    if (opts.propArt && typeof Image !== 'undefined') { var ei = new Image(); ei.onload = function () { eseIm = ei; }; ei.src = opts.propArt; }
    /* Märgid plaatidel (pildil on plaadid tühjad): värv seotakse plaadiga korrutamisega, naelad jäävad peale, katkisel lõpeb märk plaadi rebendiga. Valmis pilt küpsetatakse korra.
     * c = plaadi keskkoht, a = kalle, p = plaadi serv (atlase tüki pikslites), n = naelad. */
    var MARK = {
      tnt: { c: [70, 67], a: -0.075, p: [[31, 47], [107, 41], [110, 84], [34, 92]], n: [[37, 52, 3.4], [102, 47, 3.4], [105, 79, 3.4], [40, 86, 3.4]] },
      tnt1: { c: [71, 76], a: -0.11, p: [[35, 64], [70, 58], [76, 63], [105, 50], [110, 68], [93, 73], [88, 82], [108, 81], [106, 88], [88, 90], [40, 98]], n: [[42, 69, 3], [43, 91, 3], [103, 56, 3]] },
      barrel: { c: [59, 102], a: 0, p: null, r: [20, 20], n: [[59, 86, 2.4], [59, 118, 2.4], [43, 102, 2.4], [75, 102, 2.4]] },
      barrel1: { c: [70, 103], a: -0.12, p: [[50, 90], [66, 82], [86, 84], [92, 96], [76, 99], [80, 106], [72, 122], [58, 120], [50, 108]], r: [18, 20], n: [] }
    }, markC = {};
    function marked(k) {
      if (markC[k]) return markC[k]; var r = ESE[k], M = MARK[k], K = 2, c = document.createElement('canvas'), t = document.createElement('canvas'), g, u, i; c.width = t.width = r[2] * K; c.height = t.height = r[3] * K; g = c.getContext('2d'); u = t.getContext('2d');
      function put(q) { q.drawImage(eseIm, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); } g.scale(K, K); u.scale(K, K); g.imageSmoothingQuality = 'high'; put(g);
      u.save(); u.beginPath(); if (M.p) { M.p.forEach(function (q, m) { u[m ? 'lineTo' : 'moveTo'](q[0], q[1]); }); u.closePath(); } else u.arc(M.c[0], M.c[1], M.r[0], 0, 7); u.clip(); u.translate(M.c[0], M.c[1]); u.rotate(M.a);
      if (M.r) {   // leek: välimine keel ja tühi süda
        u.scale(M.r[0] / 20, M.r[1] / 20); u.fillStyle = '#5b1208'; u.beginPath(); u.moveTo(1, -15); u.bezierCurveTo(3, -8, 11, -4, 10.5, 4.5); u.bezierCurveTo(10, 11, 5, 14, 0, 14); u.bezierCurveTo(-6, 14, -10.5, 10.5, -10.5, 4); u.bezierCurveTo(-10.5, -1, -7, -3.5, -6.5, -8); u.bezierCurveTo(-4.5, -6.5, -3.6, -4.6, -3.4, -2.6); u.bezierCurveTo(-0.6, -5.5, 1, -10, 1, -15); u.fill();
        u.globalCompositeOperation = 'destination-out'; u.beginPath(); u.moveTo(1.2, 0.5); u.bezierCurveTo(2, 4, 5, 5, 4.6, 8.4); u.bezierCurveTo(4.2, 11, 2, 12, 0, 12); u.bezierCurveTo(-3, 12, -4.8, 10, -4.6, 7.4); u.bezierCurveTo(-4.4, 4.6, 0.4, 4, 1.2, 0.5); u.fill();
      } else {   // šabloonikiri: sildadega T N T, joonistatud kujunditena (ei sõltu kirja laadimisest)
        u.fillStyle = '#6b1509'; [-22, 0, 22].forEach(function (x0, m) { u.save(); u.translate(x0, 0); u.beginPath(); if (m === 1) { [[-9.5, 14.5], [-9.5, -14.5], [-3.6, -14.5], [3.8, 1.5], [3.8, -14.5], [9.5, -14.5], [9.5, 14.5], [3.6, 14.5], [-3.8, -1.5], [-3.8, 14.5]].forEach(function (q, e) { u[e ? 'lineTo' : 'moveTo'](q[0], q[1]); }); u.closePath(); } else { u.rect(-9.5, -14.5, 19, 7); u.rect(-3.3, -6.4, 6.6, 20.9); } u.fill(); u.restore(); });
        u.globalCompositeOperation = 'destination-out';
      }
      for (i = 0; i < (M.r ? 20 : 12); i++) { var a = Math.sin(i * 91.7) * 43758.5453, b = Math.sin(i * 37.1 + 2) * 24634.63; a -= Math.floor(a); b -= Math.floor(b); u.globalAlpha = 0.25 + 0.5 * b; u.beginPath(); u.ellipse((a - 0.5) * 62, (b - 0.5) * 30, 0.6 + 2.6 * (1 - a) * b, 0.35 + 0.4 * a, 0, 0, 7); u.fill(); }   // kulumine
      u.restore(); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.92; g.drawImage(t, 0, 0); g.restore();
      M.n.forEach(function (q) { g.save(); g.beginPath(); g.arc(q[0], q[1], q[2], 0, 7); g.clip(); put(g); g.restore(); }); return (markC[k] = c);
    }
    function eseAt(k, X, Y, w, h, u0, u1) { var r = ESE[k], lb = MARK[k] && marked(k); if (lb) { ctx.drawImage(lb, X, Y, w, h); return; } u0 = u0 || 0; u1 = u1 || 1; ctx.drawImage(eseIm, r[0] + r[2] * u0, r[1], r[2] * (u1 - u0), r[3], X, Y, w, h); }
    function drawEse(sl, hp, id) {
      var k = sl.mat, w = sl.w, h = sl.h, bad = hp != null && hp < 0.55, i, n, q; if (!eseIm || (sl.shape && sl.shape !== 'rect') || !(ESE[k])) return false;
      if (k === 'wire') {   // rullid kattuvad veidi, iga teine peegelpildis
        n = Math.max(1, Math.round(w / (h * 2))); q = w / n * (n > 1 ? 1.16 : 1.04);
        for (i = 0; i < n; i++) { ctx.save(); ctx.translate(-w / 2 + w / n * (i + 0.5), 0); if ((i + id) % 2) ctx.scale(-1, 1); if (bad) eseAt('wire1', -q / 2, -h * 0.42, q, h * 0.92); else eseAt('wire', -q / 2, -h / 2, q, h); ctx.restore(); }
        return true;
      }
      if (k === 'fence') {   // postid pildist, traadid ja sädemed koodist, sest laius muutub
        if (bad) { q = Math.min(1, w / 52) * h / 321; eseAt('fenceL', -w / 2, h / 2 - 302 * q, 160 * q, 302 * q); eseAt('fenceR', w / 2 - 142 * q, h / 2 - 325 * q, 142 * q, 325 * q); return true; }
        var e = Math.min(h * 0.3, w * 0.36), ys = [-0.344, -0.12, 0.092, 0.316], t = game.steps, ph = Math.floor((t + id * 7) / 4), a = -w / 2 + e * 0.92, b = -a, j = ph % 4, y = ys[j] * h, z = Math.min(4, w / 12);
        ctx.lineCap = 'round'; [['#33383e', 2.6], ['#8b929c', 1.2]].forEach(function (c) { ctx.strokeStyle = c[0]; ctx.lineWidth = c[1]; ctx.beginPath(); ys.forEach(function (v) { ctx.moveTo(a, v * h); ctx.lineTo(b, v * h); }); ctx.stroke(); });
        eseAt('fence', -w / 2, -h / 2, e, h, 0, 0.19); eseAt('fence', w / 2 - e, -h / 2, e, h, 0.81, 1);
        ctx.beginPath(); ctx.moveTo(a, y); for (i = 1; i < 5; i++) ctx.lineTo(a + (b - a) * i / 5, y + ((ph * (i + 3)) % 3 - 1) * z); ctx.lineTo(b, y); ctx.strokeStyle = 'rgba(70,190,255,.55)'; ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = '#e8fbff'; ctx.lineWidth = 1.1; ctx.stroke();
        return true;
      }
      var r0 = ESE[k], r1 = ESE[k + '1'], d = ESE1[k];
      if (bad) { var w1 = w * d[0], h1 = w1 * r1[3] / r1[2] * (h / w) / (r0[3] / r0[2]); eseAt(k + '1', -w1 / 2 + d[1] * w, h / 2 - h1, w1, h1); } else eseAt(k, -w / 2, -h / 2, w, h);
      return true;
    }
    var barrelSpr = {};
    function drawBarrel(sl, hp, m) {   // eelrenderdatud pilt (gradient, lõige ja tekst iga kaadri kohta on tarkvaralisel joonistusel kallis)
      var dmg = hp != null && hp < 0.55 ? 1 : 0, key = sl.mat + sl.w + 'x' + sl.h + dmg, e = barrelSpr[key], K = 2, pad = 6;
      if (!e) {
        var oc = document.createElement('canvas'); oc.width = Math.ceil((sl.w + pad * 2) * K); oc.height = Math.ceil((sl.h + pad * 2) * K);
        var ox = oc.getContext('2d'), keep = ctx; ctx = ox; ox.scale(K, K); ox.translate(sl.w / 2 + pad, sl.h / 2 + pad);
        drawBarrelRaw(sl, dmg ? 0.3 : 1, m); ctx = keep; e = barrelSpr[key] = oc;
      }
      ctx.drawImage(e, -sl.w / 2 - pad, -sl.h / 2 - pad, sl.w + pad * 2, sl.h + pad * 2);
    }
    function drawBarrelRaw(sl, hp, m) {
      var w = sl.w, h = sl.h, fuel = sl.mat === 'fuel', r = Math.min(w, h) * 0.22, k;
      ctx.beginPath();
      ctx.moveTo(-w / 2 + r, -h / 2); ctx.lineTo(w / 2 - r, -h / 2); ctx.quadraticCurveTo(w / 2 + w * 0.06, -h / 2, w / 2 + w * 0.06, 0);
      ctx.quadraticCurveTo(w / 2 + w * 0.06, h / 2, w / 2 - r, h / 2); ctx.lineTo(-w / 2 + r, h / 2);
      ctx.quadraticCurveTo(-w / 2 - w * 0.06, h / 2, -w / 2 - w * 0.06, 0); ctx.quadraticCurveTo(-w / 2 - w * 0.06, -h / 2, -w / 2 + r, -h / 2); ctx.closePath();
      var gr = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
      if (fuel) { gr.addColorStop(0, '#b97f0c'); gr.addColorStop(0.35, '#f2c13a'); gr.addColorStop(1, '#a9740a'); } else { gr.addColorStop(0, '#8f2f1d'); gr.addColorStop(0.35, '#d9573b'); gr.addColorStop(1, '#7d2616'); }
      ctx.fillStyle = gr; ctx.fill();
      ctx.save(); ctx.clip();
      ctx.strokeStyle = 'rgba(40,15,5,.6)'; ctx.lineWidth = Math.max(3, h * 0.05);
      for (k = 0; k < 3; k++) { var yy = -h * 0.36 + k * h * 0.36; ctx.beginPath(); ctx.moveTo(-w, yy); ctx.lineTo(w, yy); ctx.stroke(); }
      var fs = Math.min(w, h) * 0.42;
      ctx.fillStyle = '#f6e7c8'; ctx.beginPath(); ctx.arc(0, 0, fs * 0.62, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = fuel ? '#6b4a08' : '#8f2f1d'; ctx.font = '900 ' + fs + 'px Rubik, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', 0, fs * 0.04);
      if (hp != null && hp < 0.55) { ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-w * 0.3, -h * 0.45); ctx.lineTo(-w * 0.05, -h * 0.1); ctx.lineTo(-w * 0.28, h * 0.1); ctx.stroke(); }
      ctx.restore();
      ctx.lineWidth = 3; ctx.strokeStyle = m.edge; ctx.stroke();
    }

    // Pildiga plokk (silt, maalitud müür): olek elu järgi, sildil tekst laual
    /* autori lehtedelt lõigatud esemed (art/props2/cut.py): pildi mõõdud, keha (füüsika ristkülik) ja sildi laud pildi pikslites.
     * Keha laius = ploki laius, alus = ploki põhi; antennid ja jalad ulatuvad välja. Olekud elu järgi: terve, pragunenud, katki, (kast ja teler) puru. */
    var PROP = {
      sign: { w: 795, h: 635, body: [110, 30, 685, 605], board: [110, 67, 685, 412], rows: [[140, 82, 655, 164], [140, 184, 655, 292], [140, 312, 655, 396]], nails: [[196, 99, 15], [594, 99, 15], [196, 374, 15], [594, 374, 15]], halves: [[0.891, -0.171, 113.5, 0.171, 0.891, -26.3], [0.88, -0.149, 129.9, 0.149, 0.88, 2.9]] },   // pooled naelte järgi
      tv: { w: 645, h: 740, body: [30, 218, 615, 710], screen: [105, 327, 432, 596] },
      crate: { w: 564, h: 564, body: [12, 12, 552, 552] },
      cage: { w: 551, h: 602, body: [12, 12, 539, 590], floor: [70, 452, 482, 548] }   // põrand jääb tegelase taha, trellid ette
    };
    var lineArt = typeof WeakMap !== 'undefined' ? new WeakMap() : null;   // sildi tumedad jooned (kontuur, laudade vahed, praod) eraldi kihina teksti peale
    function darkLines(im) {
      if (lineArt && lineArt.has(im)) return lineArt.get(im);
      var c = document.createElement('canvas'); c.width = im.width; c.height = im.height; var g = c.getContext('2d'); g.drawImage(im, 0, 0);
      var d; try { d = g.getImageData(0, 0, c.width, c.height); } catch (e) { c.width = c.height = 1; if (lineArt) lineArt.set(im, c); return c; }   // kettalt avatud leht (file://) ei luba piksleid lugeda: jääb ilma tumedate joonteta
      var p = d.data;
      for (var i = 0; i < p.length; i += 4) { var L = p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11; p[i + 3] = L < 70 ? p[i + 3] : L < 105 ? p[i + 3] * (105 - L) / 35 : 0; }
      g.putImageData(d, 0, 0); if (lineArt) lineArt.set(im, c); return c;
    }
    function propState(sl, a) {
      var hp = sl.hp == null ? 1 : sl.hp / sl.maxHp, n = a.states.length, i;
      if (!PROP[sl.mat]) return (hp < 0.55 && a.states[1]) ? 1 : 0;
      i = hp >= 0.75 ? 0 : hp >= 0.5 ? 1 : hp >= 0.25 ? 2 : 3; while (i > 0 && !a.states[i]) i--; return Math.min(i, n - 1);
    }
    function paintBlock(b) {
      var c = game.cfg;
      if (!seen(b.rx, Math.max(b.sl.w || 0, b.sl.h || 0) * 0.75 + 30)) return;
      var m = c.materials[b.sl.mat];
      if (m.pic) { ctx.save(); ctx.translate(b.rx, b.ry); ctx.rotate(b.ra); if (b.sl.safe > game.steps && b.sl.mat === 'matr') { var pk2 = 1 - (b.sl.safe - game.steps) / 45, z = 1 + 0.18 * Math.sin(pk2 * 14) * (1 - pk2); ctx.translate(0, b.sl.h / 2); ctx.scale(2 - z, z); ctx.translate(0, -b.sl.h / 2); } lobuAt(b.sl.mat, b.sl.w, b.sl.h); if (b.sl.mat === 'troll') trollScreens(b.sl); if (b.sl.mat === 'myyk' || b.sl.mat === 'leping') paperText(b.sl.mat, b.sl.w, b.sl.h); if (b.sl.mat === 'taldrik' && !reduced) lamp(b.sl); if (b.sl.mat === 'majaT') { ctx.save(); ctx.translate(-b.sl.w * 0.22, b.sl.h / 2 - 20); if (airImg) { ctx.save(); ctx.translate(3, 0); ctx.scale(0.55, 0.55); drawItem('pott'); ctx.restore(); } sodur(0, -26, b.sl.w * 0.13, 'scared'); ctx.restore(); } ctx.restore(); return; }
      if (m.sprite && matArt[b.sl.mat] && matArt[b.sl.mat].states && matArt[b.sl.mat].states[0]) { if (b.sl.text) drawBaked(b, m, drawStateBlock); else drawStateBlock(b); return; }
      if (b.sl.mat === 'tnt' || b.sl.mat === 'barrel' || b.sl.mat === 'fuel' || b.sl.mat === 'fence' || b.sl.mat === 'tv' || b.sl.mat === 'cage' || b.sl.mat === 'wire' || b.sl.mat === 'speaker' || (b.sl.shape && b.sl.shape !== 'rect')) { if (b.sl.mat === 'tv' || b.sl.mat === 'barrel' || b.sl.mat === 'fuel' || b.sl.mat === 'fence' || (eseIm && ESE[b.sl.mat])) drawShapeBlock(b, m); else drawBaked(b, m, drawShapeBlock); return; }
      if (sprite('block:' + b.sl.mat, b.rx, b.ry, b.sl.w, b.sl.h, b.ra, b.sl.hp != null && b.sl.hp / b.sl.maxHp < 0.6)) return;
      if (matArt[b.sl.mat] && (matArt[b.sl.mat].atlas || matArt[b.sl.mat].tex)) { drawBaked(b, m, function (fb) { drawMatBlock(fb.sl.mat, 0, 0, fb.sl.w, fb.sl.h, 0, fb.sl.hp == null ? null : fb.sl.hp / fb.sl.maxHp, fb.id); }); return; }
      ctx.save(); ctx.translate(b.rx, b.ry); ctx.rotate(b.ra);
      ctx.fillStyle = m.color; ctx.fillRect(-b.sl.w / 2, -b.sl.h / 2, b.sl.w, b.sl.h);
      ctx.lineWidth = 3; ctx.strokeStyle = m.edge; ctx.strokeRect(-b.sl.w / 2 + 1.5, -b.sl.h / 2 + 1.5, b.sl.w - 3, b.sl.h - 3);
      if (b.sl.hp != null && b.sl.hp / b.sl.maxHp < 0.6) {
        ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 2; ctx.beginPath();
        ctx.moveTo(-b.sl.w * 0.3, -b.sl.h * 0.4); ctx.lineTo(b.sl.w * 0.1, 0); ctx.lineTo(-b.sl.w * 0.1, b.sl.h * 0.4); ctx.stroke();
      }
      ctx.restore();
    }
    function drawStateBlock(b) {
      var sl = b.sl, a = matArt[sl.mat], hp = sl.hp == null ? 1 : sl.hp / sl.maxHp, P = PROP[sl.mat], si = propState(sl, a), im = a.states[si] || a.states[0];
      ctx.save(); ctx.translate(b.rx, b.ry); ctx.rotate(b.ra);
      if (!P) { ctx.drawImage(im, -sl.w / 2, -sl.h / 2, sl.w, sl.h); if (sl.text) signText(TR(sl.text), sl.w, sl.h, hp < 0.55); ctx.restore(); return; }
      var k = sl.w / (P.body[2] - P.body[0]); ctx.translate(-sl.w / 2 - P.body[0] * k, sl.h / 2 - P.body[3] * k); ctx.scale(k, k);
      ctx.drawImage(im, 0, 0, P.w, P.h);
      if (sl.text && P.board) signPaint(TR(sl.text), P, si, im, b.id);
      if (P.screen && si === 0 && !reduced) tvScreen(P.screen, b.id);
      ctx.restore();
    }
    // teleri ekraan töötab: liikuv hele riba, värelus ja aeg-ajalt müra (pildi pikslites)
    function tvScreen(r, id) {
      var t = game.steps + id * 37, w = r[2] - r[0], h = r[3] - r[1], band = ((t * 2.2) % (h + 60)) - 30;
      ctx.save(); ctx.beginPath(); ctx.rect(r[0], r[1], w, h); ctx.clip(); ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = 'rgba(150,220,255,' + (0.10 + 0.06 * Math.sin(t * 0.37) + (t % 97 < 3 ? 0.25 : 0)).toFixed(3) + ')'; ctx.fillRect(r[0], r[1], w, h);
      var gr = ctx.createLinearGradient(0, r[1] + band - 30, 0, r[1] + band + 30); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(220,245,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gr; ctx.fillRect(r[0], r[1] + band - 30, w, 60);
      if (t % 60 < 8) { ctx.fillStyle = 'rgba(255,255,255,.35)'; for (var i = 0; i < 6; i++) { var y = r[1] + ((i * 53 + t * 29) % h); ctx.fillRect(r[0], y, w, 3 + (i % 2) * 3); } }
      ctx.restore();
    }
    // tekst maalitakse laudade järgi (paintSign); katkisel sildil liigub kumbki pool teksti oma lauapoolega. Küpsetatakse (drawBaked).
    function signPaint(txt, P, si, im, seed) {
      var B = P.board, keep = ctx, T = document.createElement('canvas'); T.width = P.w; T.height = P.h; paintSign(T.getContext('2d'), txt, P.rows, seed, '#33190b');
      ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.86;
      if (si === 2 && P.halves) {   // katkine: tekst lõigatakse murdekohast pooleks, pooled liiguvad oma laudadega
        var mx = (B[0] + B[2]) / 2;
        for (var hI = 0; hI < 2; hI++) {
          var M = P.halves[hI]; ctx.save(); ctx.transform(M[0], M[3], M[1], M[4], M[2], M[5]);
          ctx.beginPath(); ctx.moveTo(hI ? P.w : 0, 0); for (var z = 0; z <= 8; z++) ctx.lineTo(mx + (z % 2 ? 14 : -14) + (hI ? 4 : -4), B[1] + (B[3] - B[1]) * z / 8); ctx.lineTo(hI ? P.w : 0, P.h); ctx.closePath(); ctx.clip();
          ctx.drawImage(T, 0, 0); ctx.restore();
        }
      } else ctx.drawImage(T, 0, 0);
      ctx.restore();
      ctx.drawImage(darkLines(im), 0, 0, P.w, P.h);   // laudade vahed ja praod üle teksti
      if (si < 2) P.nails.forEach(function (n) { ctx.save(); ctx.beginPath(); ctx.arc(n[0], n[1], n[2], 0, 7); ctx.clip(); ctx.drawImage(im, 0, 0, P.w, P.h); ctx.restore(); });   // naelapead jäävad värvi peale
      T.width = 0;
    }
    // Teler: korpus, värelev ekraan diktori siluetiga, antennid. Praod ekraanil elu järgi.
    function drawTv(b, sl, hp) {
      var w = sl.w, h = sl.h, t = game.steps;
      ctx.strokeStyle = '#2a2d33'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, -h / 2); ctx.lineTo(-w * 0.28, -h / 2 - h * 0.45); ctx.moveTo(0, -h / 2); ctx.lineTo(w * 0.24, -h / 2 - h * 0.5); ctx.stroke();
      var gr = ctx.createLinearGradient(0, -h / 2, 0, h / 2); gr.addColorStop(0, '#5a5f68'); gr.addColorStop(1, '#2b2e34');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-w / 2, -h / 2, w, h, 5) : ctx.rect(-w / 2, -h / 2, w, h); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#1a1c20'; ctx.stroke();
      var sx = -w / 2 + 4, sy = -h / 2 + 4, sw = w - 8 - Math.min(10, w * 0.18), shh = h - 8;
      var fl = 0.75 + 0.25 * Math.sin(t * 0.7 + b.id) * Math.sin(t * 0.13);
      var sg = ctx.createRadialGradient(sx + sw / 2, sy + shh / 2, 2, sx + sw / 2, sy + shh / 2, sw * 0.7);
      sg.addColorStop(0, 'rgba(190,230,255,' + fl + ')'); sg.addColorStop(1, 'rgba(60,110,170,' + fl + ')');
      ctx.fillStyle = sg; ctx.fillRect(sx, sy, sw, shh);
      ctx.save(); ctx.beginPath(); ctx.rect(sx, sy, sw, shh); ctx.clip();
      // diktor: pea ja õlad
      ctx.fillStyle = 'rgba(20,30,50,.55)';
      ctx.beginPath(); ctx.arc(sx + sw / 2, sy + shh * 0.45, shh * 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(sx + sw / 2, sy + shh * 1.02, sw * 0.38, shh * 0.36, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      for (var ly = sy + ((t * 0.8) % 3); ly < sy + shh; ly += 3) ctx.fillRect(sx, ly, sw, 1);
      var st = hp == null ? 0 : hp < 0.34 ? 2 : hp < 0.7 ? 1 : 0;
      if (st) {
        ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.2; ctx.beginPath();
        var cx0 = sx + sw * 0.62, cy0 = sy + shh * 0.38;
        for (var r = 0; r < 4 + st * 3; r++) { var a = r * 2.1 + b.id; ctx.moveTo(cx0, cy0); ctx.lineTo(cx0 + Math.cos(a) * sw * 0.6, cy0 + Math.sin(a) * shh * 0.7); }
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = '#c9ccd2';
      ctx.beginPath(); ctx.arc(w / 2 - Math.min(10, w * 0.18) / 2 - 2, -h * 0.15, 2.2, 0, Math.PI * 2); ctx.arc(w / 2 - Math.min(10, w * 0.18) / 2 - 2, h * 0.12, 2.2, 0, Math.PI * 2); ctx.fill();
    }

    // Puur: raam ja vardad, metalne läige.
    function drawCage(sl, hp, m) {
      var w = sl.w, h = sl.h, t = sl.t || 6, k;
      var gr = ctx.createLinearGradient(-w / 2, 0, w / 2, 0); gr.addColorStop(0, '#8a9099'); gr.addColorStop(0.5, '#c3c8cf'); gr.addColorStop(1, '#5d636b');
      ctx.strokeStyle = gr; ctx.lineCap = 'round';
      ctx.lineWidth = 3;
      var n = Math.max(3, Math.round(w / 15));
      for (k = 1; k < n; k++) { var x = -w / 2 + k * w / n; ctx.beginPath(); ctx.moveTo(x, -h / 2 + t / 2); ctx.lineTo(x, h / 2 - t / 2); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(-w / 2, 0); ctx.lineTo(w / 2, 0); ctx.stroke();
      ctx.lineWidth = t; ctx.strokeStyle = m.edge; ctx.strokeRect(-w / 2 + t / 2, -h / 2 + t / 2, w - t, h - t);
      ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.strokeRect(-w / 2 + t / 2, -h / 2 + t / 2 - 1, w - t, h - t);
    }

    // Kujuga plokk (kolmnurk, kiil, ratas, raam) ja lõhkekast. Tekstuur kujuga lõigatud, servad joonena.
    function drawShapeBlock(b, m) {
      var sl = b.sl, a = matArt[sl.mat], c = game.cfg, hp = sl.hp == null ? null : sl.hp / sl.maxHp, rule = sl.shape === 'frame' ? 'evenodd' : 'nonzero';
      ctx.save(); ctx.translate(b.rx, b.ry); ctx.rotate(b.ra);
      if (drawEse(sl, hp, b.id)) { ctx.restore(); return; }
      if (sl.mat === 'tv') { drawTv(b, sl, hp); ctx.restore(); return; }
      if (sl.mat === 'cage') { drawCage(sl, hp, m); ctx.restore(); return; }
      if (sl.mat === 'wire') { drawWire(sl, b.id); ctx.restore(); return; }
      if (sl.mat === 'fence') { drawFence(sl, hp, b.id); ctx.restore(); return; }
      if (sl.mat === 'speaker') { drawSpeaker(sl, hp); ctx.restore(); return; }
      if (sl.mat === 'barrel' || sl.mat === 'fuel') { drawBarrel(sl, hp, m); ctx.restore(); return; }
      if (sl.shape === 'onion') {   // tipp: varras, kuul ja väike rist (ainult pilt, ei põrka)
        ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -sl.h / 2); ctx.lineTo(0, -sl.h / 2 - sl.h * 0.22); ctx.moveTo(-sl.w * 0.1, -sl.h / 2 - sl.h * 0.15); ctx.lineTo(sl.w * 0.1, -sl.h / 2 - sl.h * 0.15); ctx.stroke();
        ctx.fillStyle = '#e0b54a'; ctx.beginPath(); ctx.arc(0, -sl.h / 2 - 3, 4, 0, Math.PI * 2); ctx.fill();
      }
      shapePath(sl);
      if (sl.mat === 'tnt') {
        ctx.save(); ctx.clip(rule);
        var gr = ctx.createLinearGradient(0, -sl.h / 2, 0, sl.h / 2); gr.addColorStop(0, '#d0573b'); gr.addColorStop(1, '#8f2f1d');
        ctx.fillStyle = gr; ctx.fillRect(-sl.w / 2, -sl.h / 2, sl.w, sl.h);
        ctx.strokeStyle = 'rgba(60,15,8,.55)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-sl.w / 2, -sl.h / 2); ctx.lineTo(sl.w / 2, sl.h / 2); ctx.moveTo(sl.w / 2, -sl.h / 2); ctx.lineTo(-sl.w / 2, sl.h / 2); ctx.stroke();
        var fs = Math.min(sl.w, sl.h) * 0.34;
        ctx.fillStyle = '#f6e7c8'; ctx.fillRect(-sl.w * 0.36, -fs * 0.62, sl.w * 0.72, fs * 1.24);
        ctx.fillStyle = '#8f2f1d'; ctx.font = '900 ' + fs + 'px Rubik, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('TNT', 0, fs * 0.05);
        ctx.restore();
        shapePath(sl); ctx.lineWidth = 4; ctx.strokeStyle = '#5a1b0f'; ctx.stroke();
      } else if (a && (a.atlas || a.tex)) {
        ctx.save(); ctx.clip(rule);
        var st = hp == null ? 0 : hp < 0.25 ? 3 : hp < 0.5 ? 2 : hp < 0.75 ? 1 : 0;
        if (a.atlas) {   // ruudu sisu ilma servata, venitatud kuju mõõtu, praod on pildis
          ctx.fillStyle = m.edge; ctx.fillRect(-sl.w / 2, -sl.h / 2, sl.w, sl.h);
          if (sl.w / sl.h > 1.5) ctx.drawImage(a.atlas, 30, st * 116 + 12, 230, 84, -sl.w / 2, -sl.h / 2, sl.w, sl.h); else ctx.drawImage(a.atlas, 678, st * 116 + 12, 86, 86, -sl.w / 2, -sl.h / 2, sl.w, sl.h);
        } else {
        var ts = c.texScale, ox = (b.id * 37) % 256, oy = (b.id * 53) % 256, R = Math.max(sl.w, sl.h) / 2 / ts + 2;
        ctx.save(); ctx.scale(ts, ts); ctx.translate(ox, oy);
        ctx.fillStyle = a.pat || (a.pat = ctx.createPattern(a.tex, 'repeat'));
        ctx.fillRect(-R - ox, -R - oy, R * 2, R * 2);
        ctx.restore();
        }
        if (m.tint) { ctx.fillStyle = m.tint; ctx.fillRect(-sl.w, -sl.h, sl.w * 2, sl.h * 2); }
        if (!a.atlas && st && a.cracks[st - 1]) { var cs = Math.max(sl.w, sl.h); ctx.drawImage(a.cracks[st - 1], -cs / 2, -cs / 2, cs, cs); }
        // ratas: aastarõngad ja pöörlemist näitav süü
        if (sl.shape === 'circle' && sl.mat === 'wood') {
          ctx.strokeStyle = 'rgba(90,50,20,.35)'; ctx.lineWidth = 2;
          for (var rr = sl.w * 0.12; rr < sl.w / 2; rr += sl.w * 0.11) { ctx.beginPath(); ctx.arc(0, 0, rr, 0, Math.PI * 2); ctx.stroke(); }
          ctx.beginPath(); ctx.moveTo(-sl.w / 2, 0); ctx.lineTo(sl.w / 2, 0); ctx.stroke();
        }
        // sibulkuplil keerdribid (nagu Vassili katedraalil)
        if (sl.shape === 'onion') {
          if (sl.mat === 'wood') { ctx.fillStyle = 'rgba(235,135,35,.38)'; ctx.fillRect(-sl.w, -sl.h, sl.w * 2, sl.h * 2); }   // oranž puukuppel
          ctx.strokeStyle = 'rgba(70,35,10,.35)'; ctx.lineWidth = 3;
          for (var rb = -1; rb <= 1; rb++) { ctx.beginPath(); ctx.moveTo(rb * sl.w * 0.22, sl.h * 0.48); ctx.bezierCurveTo(rb * sl.w * 0.5 + sl.w * 0.18, sl.h * 0.1, rb * sl.w * 0.3 - sl.w * 0.12, -sl.h * 0.25, 0, -sl.h * 0.5); ctx.stroke(); }
        }
        // valgus: ülemine serv heledam, alumine tumedam (maailma suunas, mitte ploki)
        ctx.rotate(-b.ra);
        var lg = ctx.createLinearGradient(0, -sl.h / 2 - sl.w / 2, 0, sl.h / 2 + sl.w / 2);
        lg.addColorStop(0, 'rgba(255,255,255,.18)'); lg.addColorStop(0.5, 'rgba(255,255,255,0)'); lg.addColorStop(1, 'rgba(0,0,0,.2)');
        ctx.fillStyle = lg; ctx.fillRect(-sl.w, -sl.h - sl.w, sl.w * 2, (sl.h + sl.w) * 2);
        ctx.restore();
        shapePath(sl); ctx.lineWidth = a.atlas ? 2.4 : 3; ctx.lineJoin = 'round'; ctx.strokeStyle = !a.atlas ? m.edge : sl.mat === 'glass' ? '#35566a' : '#3a2417'; ctx.globalAlpha = a.atlas ? 1 : 0.85; ctx.stroke(); ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = m.color; ctx.fill(rule); ctx.lineWidth = 3; ctx.strokeStyle = m.edge; ctx.stroke();
      }
      ctx.restore();
    }

    /* ---------- tegelaste olekud ---------- */
    // spritelehed laaditakse alles siis, kui neid vaja on (taseme algus või esimene joonistus); kihtanimatsiooniga tegelase lehte ei laadita, rig laeb oma pildi ise
    var chars = {}, rigOk = {}, rigMiss = {}, loadAt = 0;
    // taseme tutvustus ootab (kuni 2,5 s), kuni kõik vastased on päriselt näha
    function foesReady() { return !Object.keys(opts.characters || {}).length || reduced || game.targets.every(function (b) { return b.sl.dead || !hasRig('target:' + b.sl.who) || rigOk['target:' + b.sl.who + 't' + b.id]; }); }
    // järgmise taseme tegelaste pildid laetakse mängu ajal ette
    function preloadNext(i) {
      var L = levels[i], seen = {}; if (!L || !root.Image) return;
      (L.targets || []).map(function (t) { return 'target:' + (t.who || t.type || ''); }).concat((L.shots || []).map(function (t) { return 'projectile:' + t; })).forEach(function (k) {
        var c = opts.characters && opts.characters[k], R = root.SlingRig && root.SlingRig.rigs[k]; if (!c || !c.sheet || !R || seen[k] || rigOk[k]) return; seen[k] = 1;
        var dir = c.sheet.replace(/[^/]*$/, ''), ids = root.SlingRig.bakedIds().filter(function (d) { return d.split('#')[0] === k; }), n = k.replace(/^target:|^projectile:/, '');
        if (!ids.length) { if (R.sheet) new Image().src = dir + R.sheet; return; }
        ids.forEach(function (d) { new Image().src = dir + 'bake/' + (k.charAt(0) === 't' ? n : 'char-' + n) + (d.indexOf('#') > 0 ? '-h' + d.split('#')[1] : '') + '.webp'; });
      });
    }
    function hasRig(k) { return !!(root.SlingRig && root.SlingRig.rigs && root.SlingRig.rigs[k]); }
    function needSheet(k) {
      var c = opts.characters && opts.characters[k];
      if (!c || !c.sheet || k in chars) return;
      if (!rigLoaded) { chars[k] = null; rigWait.push(function () { delete chars[k]; needSheet(k); }); return; }
      if (hasRig(k)) return;
      chars[k] = null; var im = new Image(); im.onload = function () { bmp(im, function (b) { chars[k] = b; }); }; im.src = c.sheet;
    }
    function preloadLevel() {
      var L = game.level || {};
      (L.targets || []).forEach(function (t) { needSheet('target:' + (t.who || t.type || 'basic')); needSheet('target:' + (t.type || 'basic')); });
      (L.shots || []).forEach(function (t) { needSheet('projectile:' + t); });
    }
    function unit(x, y) { var l = Math.sqrt(x * x + y * y) || 1; return { x: x / l, y: y / l }; }
    function flying() { var c = game.current; return game.state === 'fly' && c && c.body && !c.exploded ? c.body : null; }
    function targetState(b) {
      var since = game.steps - (hitAt[b.id] == null ? -999 : hitAt[b.id]), p = flying();
      var st = { state: 'idle', t: game.steps, off: (b.id * 137) % 600, id: 't' + b.id, hp: b.sl.hp / b.sl.maxHp };
      var look = p ? unit(p.position.x - b.position.x, p.position.y - b.position.y) : unit(game.anchor.x - b.position.x, game.anchor.y - b.position.y);
      st.look = look;
      if (since < 30) { st.state = 'hit'; st.t = since; return st; }
      if (stare && stare.id === b.id || pot && pot.ph === 1 && pot.id === b.id) { st.look = { x: 0, y: 0.03 }; return st; }
      if (p) {
        var dx = b.position.x - p.position.x, dy = b.position.y - p.position.y;
        if (dx * dx + dy * dy < 380 * 380 && dx * p.velocity.x + dy * p.velocity.y > 0) { st.state = 'scared'; return st; }
        if (dx * dx + dy * dy < 420 * 420) passed[b.id] = game.steps;   // lendas mööda: vaatab järele
      }
      st.last = aliveTargets() === 1;
      for (var di = downs.length - 1; di >= 0 && game.steps - downs[di].t < 75; di--) {   // naaber kukkus: hirm ja higi
        var nx = downs[di].x - b.position.x, ny = downs[di].y - b.position.y;
        if (nx * nx + ny * ny < 460 * 460 && nx * nx + ny * ny > 4) { st.state = 'scared'; st.look = unit(nx, ny); return st; }
      }
      if (st.hp < 0.6) st.state = 'hurt';
      else if (passed[b.id] != null && game.steps - passed[b.id] < 110 && !(hitAt[b.id] >= shotStartAt)) st.state = 'smug';   // pääses: irvitab
      // muie: lask lõppes ja seda vastast ei puudutatud; vihane: sai pihta, aga peab vastu
      else if (shotEndAt != null && game.steps - shotEndAt < 150 && !(hitAt[b.id] >= shotStartAt)) { st.state = 'smug'; st.t = game.steps - shotEndAt; }
      else if (st.hp < 0.999) st.state = 'angry';
      return st;
    }
    // jälgib laske vaate jaoks (muie pärast möödalasku)
    var shotStartAt = null, shotEndAt = null, shotWas = false;
    function shotWatch() {
      var f = !!flying();
      if (f && !shotWas) { shotStartAt = game.steps; shotEndAt = null; }
      if (!f && shotWas) shotEndAt = game.steps;
      shotWas = f;
    }
    function projState(b, hitStep) {
      var st = { state: 'fly', t: game.steps, hp: 1, look: unit(b.velocity.x || 1, b.velocity.y) };
      if (hitStep) { st.t = game.steps - hitStep; st.state = st.t < 40 ? 'hit' : 'dizzy'; }
      else if (game.current && game.current.used && (game.current.def.ability === 'boost' || game.current.def.ability === 'egg')) st.state = 'boost';
      if (game.current && game.current.used && game.current.def.ability === 'split') { st.open = true; st.id = 'p' + b.id; st.lead = b === game.current.body; st.shat = !!(b.sl.dart && b.sl.dart.shat); }   // seeme on jagunenud: rig avab koore, iga seeme oma mäluga
      return st;
    }

    // Tegelase joonistamine: deformatsioon, pööre, siis spriteleht, oma joonistus, pilt või sisseehitatud nägu.
    // Elav pilt ilma lisakaadriteta: hingamine, õõtsumine, värin, tabamuse järel tarretisena võbelemine, haavatult kõikumine.
    // Pöördepunkt on tegelase all (seisab maas). Seeme x järgi, et kõik ei hingaks koos.
    /* Tarretis: pea ülaosa (juuksed, müts) jääb liikumisel vedruna järele, alaosa (lõug, põsed) loksub üles-alla.
     * Pilt joonistatakse horisontaalsete ribadena, iga riba nihkub oma kõrguse järgi. Mälu tegelase id järgi. */
    var jelly = {};
    function jellyMem(id, x, y, r, st, fr, row, ang) {
      var m = jelly[id], now = performance.now();
      if (!m) m = jelly[id] = { x: x, y: y, vx: 0, vy: 0, o: 0, ov: 0, q: 0, qv: 0, fr: fr, row: row, pfr: null, prow: 0, t0: 0, seen: now };
      var vx = x - m.x, vy = y - m.y, ax = vx - m.vx, ay = vy - m.vy;
      if (Math.abs(ax) > r || Math.abs(ay) > r) { ax = 0; ay = 0; }   // teleport (taseme algus), ei raputa
      m.x = x; m.y = y; m.vx = vx; m.vy = vy; m.seen = now;
      var ca = Math.cos(ang), sa = Math.sin(ang), lx = ax * ca + ay * sa; ay = -ax * sa + ay * ca; ax = lx;   // tegelase enda teljestikku
      // ülaosa nihe: kiirendusele vastu, vedru tagasi, sumbub
      m.ov += -m.o * 0.12 - m.ov * 0.14 - ax * 0.9; m.o += m.ov;
      m.qv += -m.q * 0.16 - m.qv * 0.12 + ay * 0.012; m.q += m.qv;
      if (st.state === 'hit' && st.t < 2) { m.ov += (Math.random() - 0.5) * r * 0.25; m.qv += 0.05; }
      var lim = r * 0.22; m.o = Math.max(-lim, Math.min(lim, m.o)); m.q = Math.max(-0.12, Math.min(0.12, m.q));
      if (fr !== m.fr || row !== m.row) { m.pfr = m.fr; m.prow = m.row; m.fr = fr; m.row = row; m.t0 = now; }
      return m;
    }
    function warpDraw(img, sx, sy, sz, half, m) {
      var N = 10, sh = sz / N, dh = half * 2 / N, k = 1 + m.q;
      for (var i = 0; i < N; i++) {
        var v = (i + 0.5) / N, off = m.o * Math.pow(1 - v, 1.6);           // ülal suurim nihe
        var lo = v > 0.6 ? 1 + (k - 1) * (v - 0.6) / 0.4 : 1;              // alumine osa venib/litsub (lõug)
        ctx.drawImage(img, sx, sy + i * sh, sz, sh + 0.6, -half * lo + off, -half + i * dh, half * 2 * lo, dh + 0.8);
      }
    }

    // flamingo muna (ajutine, kuni tuleb joonistatud muna): kreemjas, tumepruun kontuur nagu tegelastel
    function drawEgg(r) {
      ctx.rotate(-0.3);
      var g2 = ctx.createRadialGradient(-r * 0.3, -r * 0.5, r * 0.1, 0, 0, r * 1.3);
      g2.addColorStop(0, '#fffaf0'); g2.addColorStop(0.6, '#f3e6cf'); g2.addColorStop(1, '#d9c3a0');
      ctx.fillStyle = g2; ctx.strokeStyle = '#5a2a22'; ctx.lineWidth = Math.max(1.5, r * 0.14);
      ctx.beginPath(); ctx.moveTo(0, -r * 1.25);
      ctx.bezierCurveTo(r * 0.95, -r * 1.2, r * 1.05, r * 0.95, 0, r * 0.95);
      ctx.bezierCurveTo(-r * 1.05, r * 0.95, -r * 0.95, -r * 1.2, 0, -r * 1.25);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(230,130,150,.55)';   // roosad täpid
      [[0.35, -0.2, 0.16], [-0.3, 0.25, 0.13], [0.15, 0.5, 0.1]].forEach(function (q) { ctx.beginPath(); ctx.arc(q[0] * r, q[1] * r, q[2] * r, 0, Math.PI * 2); ctx.fill(); });
    }
    function lifeAnim(st, r, x) {
      if (reduced) return;
      var t = st.t || 0, sd = (x * 0.037) % 6.28, k = 0, rot = 0, jx = 0;
      if (st.state === 'idle' || st.state === 'aim') { k = 0.032 * Math.sin(game.steps * 0.08 + sd); rot = 0.05 * Math.sin(game.steps * 0.033 + sd) + 0.02 * Math.sin(game.steps * 0.11 + sd * 2); }
      else if (st.state === 'smug') { k = 0.05 * Math.abs(Math.sin(t * 0.35)); rot = 0.07 * Math.sin(t * 0.12); }
      else if (st.state === 'scared') { jx = Math.sin(t * 0.7) * r * 0.03; k = 0.02 * Math.sin(t * 0.9); }
      else if (st.state === 'hit') { k = 0.16 * Math.exp(-t / 14) * Math.sin(t * 0.85); rot = 0.06 * Math.exp(-t / 18) * Math.sin(t * 0.5); }
      else if (st.state === 'angry') { k = 0.045 * Math.sin(game.steps * 0.16 + sd); rot = 0.03 * Math.sin(game.steps * 0.07 + sd); jx = Math.sin(game.steps * 0.5) * r * 0.012; }
      else if (st.state === 'hurt') { rot = 0.09 * Math.sin(game.steps * 0.045 + sd); k = 0.02 * Math.sin(game.steps * 0.06 + sd); }
      if (!k && !rot && !jx) return;
      ctx.translate(jx, r); ctx.rotate(rot); ctx.scale(1 / (1 + k), 1 + k); ctx.translate(0, -r);
    }
    function ball(kind, key, x, y, r, angle, hpRatio, def, st) {
      if (!seen(x, r * 3.2) && !noTalk) return;   // pildist väljas: ei joonista ega liiguta
      st = st || { state: 'idle', t: game.steps, hp: hpRatio, look: { x: 1, y: 0 } };
      st.r = r; if (st.tension == null) st.tension = 0;
      ctx.save(); ctx.translate(x, y);
      // squash and stretch: maht jääb samaks (1+k ühes suunas, 1/(1+k) risti)
      if (def && Math.abs(def.k) > 0.003) { ctx.rotate(def.a); ctx.scale(1 + def.k, 1 / (1 + def.k)); ctx.rotate(-def.a); }
      ctx.rotate(angle || 0);
      // pilk on maailma suunas, pöörame selle tegelase koordinaatidesse
      var ca = Math.cos(-(angle || 0)), sa = Math.sin(-(angle || 0)), lk = st.look || { x: 1, y: 0 };
      st.look = { x: lk.x * ca - lk.y * sa, y: lk.x * sa + lk.y * ca };
      var ck = kind + ':' + key, cs = opts.characters && opts.characters[ck];
      if (cs && cs.draw) { cs.draw(ctx, st); ctx.restore(); return; }
      if (cs && cs.sheet && st.id) for (var bq = 0; bq < bubbles.length; bq++) if ('t' + bubbles[bq].id === st.id) { var bz = bubbles[bq], tl = bz.txt.length; st.say = bz.txt; st.sayT = 6.01 + Math.floor(shownN(bz) / 3) * 3 * Math.min(4.5, 100 / tl); }   // kõnemull: rig liigutab suud
      // kuni tegelase pilt laeb, ei joonistata varunägu: ta hüppab välja alles siis, kui päris pilt on käes
      if (cs && cs.sheet && (!rigLoaded || hasRig(ck))) {
        var rk = ck + (st.id || ''), now = performance.now(), t1 = rigOk[rk];
        if (t1 && now - t1 < 260 && !reduced) { var pz = 1 - Math.exp(-(now - t1) / 60) * Math.cos((now - t1) / 45); ctx.translate(0, r); ctx.scale(pz, pz); ctx.translate(0, -r); }
        var okr = !!root.SlingRig && root.SlingRig.draw(ctx, ck, st, x, y, angle || 0, game.steps);
        if (okr) { if (!t1) rigOk[rk] = rigMiss[rk] ? now : now - 1000; ctx.restore(); return; }
        if (now - loadAt < 9000) { rigMiss[rk] = 1; ctx.restore(); return; }
      }
      if (cs && cs.sheet && root.SlingRig && root.SlingRig.draw(ctx, ck, st, x, y, angle || 0, game.steps)) { ctx.restore(); return; }   // kihtanimatsioon (sling-rig.js)
      if (cs && cs.sheet && !chars[ck]) needSheet(ck);
      if (cs && chars[ck]) {
        var an = cs.anims[st.state] || (st.state === 'boost' && cs.anims.fly) || cs.anims.idle, sz = cs.size || 128;
        // an.seq: kaadrite järjestus (kordused = hoidmine), loop:false jääb viimasele; tsüklid nihkes, et kõik ei pilguta koos
        var n = an.seq ? an.seq.length : an.frames, tt = an.loop === false ? st.t : st.t + (st.off || 0);
        var ix = an.loop === false ? Math.min(n - 1, Math.floor(tt / 60 * (an.fps || 10))) : Math.floor(tt / 60 * (an.fps || 10)) % n;
        var fr = an.seq ? an.seq[ix] : ix;
        var sc = cs.scale || 1;   // lehe kaader on sc korda suurem kui tegelase ring (efektid mahuvad ära)
        lifeAnim(st, r, x);
        var row = an.row || 0, jm = st.id != null && !reduced ? jellyMem(st.id, x, y, r, st, fr, row, angle || 0) : null;
        if (jm) {
          warpDraw(chars[ck], fr * sz, row * sz, sz, r * sc, jm);
          // kaadrivahetus: eelmine kaader haihtub 90 ms jooksul uue peal
          var fp = (performance.now() - jm.t0) / 90;
          if (fp < 1 && jm.pfr != null) { ctx.globalAlpha = 1 - fp; warpDraw(chars[ck], jm.pfr * sz, jm.prow * sz, sz, r * sc, jm); ctx.globalAlpha = 1; }
        } else ctx.drawImage(chars[ck], fr * sz, row * sz, sz, sz, -r * sc, -r * sc, r * 2 * sc, r * 2 * sc);
        ctx.restore(); return;
      }
      if (ck === 'projectile:egg' && hasRig(ck) && root.SlingRig.draw(ctx, ck, st, x, y, angle || 0, game.steps)) { ctx.restore(); return; }
      if (ck === 'projectile:egg' && !images[ck]) { drawEgg(r); ctx.restore(); return; }
      var img = (hpRatio < 0.6 && images[ck + ':hurt']) || images[ck];
      if (img) { ctx.drawImage(img, -r, -r, r * 2, r * 2); ctx.restore(); return; }
      ctx.fillStyle = colorOf(kind, key);
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.stroke();
      face(kind, st, r);
      ctx.restore();
    }

    // Sisseehitatud nägu: kohatäide, mis näitab olekuid (silmad, kulmud, suu).
    function face(kind, st, r) {
      var s0 = st.state, lx = st.look.x, ly = st.look.y, ex = r * 0.32, ey = -r * 0.18, er = r * 0.24, pr = r * 0.11;
      var blink = (s0 === 'idle' || s0 === 'hurt') && ((st.t + Math.round(r * 13)) % 170) < 7;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (var side = -1; side <= 1; side += 2) {
        var cx = side * ex, cy = ey;
        if (s0 === 'ko' || (s0 === 'hit' && st.t < 18) || s0 === 'dizzy' && st.t % 40 < 20) {
          // X-silmad või uimane spiraal
          ctx.strokeStyle = '#1b1b1b'; ctx.lineWidth = Math.max(2, r * 0.08);
          ctx.beginPath(); ctx.moveTo(cx - er * 0.7, cy - er * 0.7); ctx.lineTo(cx + er * 0.7, cy + er * 0.7);
          ctx.moveTo(cx + er * 0.7, cy - er * 0.7); ctx.lineTo(cx - er * 0.7, cy + er * 0.7); ctx.stroke();
          continue;
        }
        var open = blink ? 0.12 : (s0 === 'scared' ? 1.25 : s0 === 'aim' ? 0.75 - st.tension * 0.3 : (s0 === 'hurt' && side > 0 ? 0.45 : 1));
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(cx, cy, er, er * open, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 1.5; ctx.stroke();
        if (!blink) {
          var pp = s0 === 'scared' ? pr * 0.7 : pr;
          ctx.fillStyle = '#151515'; ctx.beginPath(); ctx.arc(cx + lx * er * 0.45, cy + ly * er * 0.45 * open, pp, 0, Math.PI * 2); ctx.fill();
        }
        // kulmud: vihane (projectile sihib või lendab), mures (kardab, vigastatud)
        var angry = kind === 'projectile' && (s0 === 'aim' || s0 === 'fly'), worried = s0 === 'scared' || s0 === 'hurt' || s0 === 'hit';
        var tilt = angry ? 0.45 + st.tension * 0.3 : worried ? -0.4 : 0.05, by = cy - er * (open > 1 ? 1.45 : 1.25);
        ctx.strokeStyle = '#1b1b1b'; ctx.lineWidth = Math.max(2, r * 0.1);
        ctx.beginPath(); ctx.moveTo(cx - side * er * 0.95, by - er * tilt * 0.5); ctx.lineTo(cx + side * er * 0.95, by + er * tilt * 0.5); ctx.stroke();
      }
      // suu
      var my = r * 0.36, mw = r * 0.34;
      ctx.strokeStyle = '#1b1b1b'; ctx.fillStyle = '#3a0f0f'; ctx.lineWidth = Math.max(2, r * 0.08);
      ctx.beginPath();
      if (s0 === 'fly' || s0 === 'scared' || s0 === 'ko') { ctx.ellipse(0, my, mw * (s0 === 'scared' ? 0.55 : 0.6), mw * (s0 === 'fly' ? 0.75 : 0.6), 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      else if (s0 === 'aim') { ctx.rect(-mw, my - mw * 0.25, mw * 2, mw * 0.5); ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-mw, my); ctx.lineTo(mw, my); ctx.stroke(); }
      else if (s0 === 'hit' || s0 === 'dizzy') { ctx.moveTo(-mw, my); for (var z = 1; z <= 4; z++) ctx.lineTo(-mw + z * mw / 2, my + (z % 2 ? -mw * 0.3 : mw * 0.3)); ctx.stroke(); }
      else if (s0 === 'hurt') { ctx.moveTo(-mw, my + mw * 0.2); ctx.quadraticCurveTo(0, my - mw * 0.35, mw, my + mw * 0.2); ctx.stroke(); }
      else { ctx.moveTo(-mw, my - mw * 0.1); ctx.quadraticCurveTo(0, my + mw * (kind === 'target' ? 0.45 : 0.3), mw, my - mw * 0.1); ctx.stroke(); }
    }

    // Tasku asukoht ja otsad. Laetud: tasku on kuuli taga (tõmbe suunas). Tühi: tasku on vedru punktis.
    function slingGeom(loaded, px, py) {
      var a = game.anchor, cx, cy, r, dx, dy, len, P, body = game.current && game.current.body;
      if (loaded) { cx = px; cy = py; r = game.current.def.r; }
      else if (band.carry && body && body.rx != null) { cx = body.rx; cy = body.ry; r = body.sl.r; loaded = true; }
      else { cx = band.px + (band.x - band.px) * alpha; cy = band.py + (band.y - band.py) * alpha; r = 0; }
      var ref = loaded ? a : restPt();
      dx = cx - ref.x; dy = cy - ref.y; len = Math.sqrt(dx * dx + dy * dy);
      if (loaded && len < 4) { dx = -1; dy = 0.12; len = Math.sqrt(dx * dx + dy * dy); }   // kuul puhkeasendis: tasku kuuli taga
      if (!loaded) {
        // tühi kumm: kaugel liikudes on tasku liikumissuunas, puhkeasendis põiki harude vahel (suund alla)
        var k = Math.min(1, len / 30), ux = len ? dx / len : 0, uy = len ? dy / len : 1;
        dx = ux * k; dy = uy * k + (1 - k); len = Math.sqrt(dx * dx + dy * dy) || 1;
      }
      dx /= len; dy /= len;
      P = { x: cx + dx * r * 0.55, y: cy + dy * r * 0.55 };
      var hw = loaded ? r * 0.95 : 13, nx = -dy, ny = dx;
      var e1 = { x: P.x + nx * hw, y: P.y + ny * hw }, e2 = { x: P.x - nx * hw, y: P.y - ny * hw };
      var tipB = { x: a.x + FORK, y: a.y - 6 }, tipF = { x: a.x - FORK, y: a.y - 6 };
      var d1 = (e1.x - tipB.x) * (e1.x - tipB.x) + (e1.y - tipB.y) * (e1.y - tipB.y);
      var d2 = (e2.x - tipB.x) * (e2.x - tipB.x) + (e2.y - tipB.y) * (e2.y - tipB.y);
      return { P: P, dx: dx, dy: dy, r: r, endB: d1 < d2 ? e1 : e2, endF: d1 < d2 ? e2 : e1, tipB: tipB, tipF: tipF };
    }
    // Rihm: relvarihma moodi kootud nailonlint Ukraina lipu värvides. Kumbki pool on köis (Verlet), mis venib ainult
    // pingul olles (sirge joon) ja lõdvana ripub raskuse all ning lehvib pärast lasku. Ainult vaade, füüsikat ei mõjuta.
    var ROPE_N = 8, rope = null, STRAP_W = 9, POUCH_W = 13;
    // rihma pildid (opts.strapArt: { strap, pouch }): kootud lint kulumise, põletusjälgede ja narmastega; band = lindi kõrgus pildil
    var strapImg = {};
    // ragulka ja traktori pildid (opts.slingArt: { body, wheel, wheel2, base, fork, arm }), lõikab art/sling/cut.py.
    // Mõõdud on lehe pikslites: kast = [x0, y0, laius, kõrgus]; T, U, F = maailma ühikut ühe piksli kohta
    var slingImg = {}, SA = opts.slingArt || {}, ST = 0.25, SU = 0.16, SF = 0.1155, REAR = -268, recoil = 0, recoilV = 0, roll = 0, rollV = 0, rev = 0, smokeT = 0, rigX = 0, rigV = 0, wonT = 0, goSnd = 0;
    var SBOX = { body: [160, 280, 1063, 745], wheel: [1361, 631, 524, 524], wheel2: [2036, 811, 344, 345], base: [117, 790, 1117, 424], fork: [1616, 247, 634, 960], arm: [1616, 247, 309, 457] };
    Object.keys(SBOX).forEach(function (k) { if (!SA[k]) return; var im = new Image(); im.onload = function () { bmp(im, function (b) { slingImg[k] = b; }); }; im.src = SA[k]; });
    function slingPic(k) {   // hark: rõngaste keskkohad (1690 ja 2175, 322) on täpselt kummi otstes; torn: luuk ankru all
      var im = slingImg[k], q = SBOX[k], a = game.anchor; if (!im) return false;
      if (k === 'base') ctx.drawImage(im, a.x + (q[0] - 705) * SU, GROUND_Y + 2 + (q[1] - 1208) * SU, q[2] * SU, q[3] * SU);
      else ctx.drawImage(im, a.x + (q[0] - 1932.5) * SF, a.y - 6 + (q[1] - 322) * SF, q[2] * SF, q[3] * SF);
      return true;
    }
    function drawChain(x0, y0, x1, y1, sag) {   // lülid ühtlase vahega mööda rippuvat kaart, iga teine on servaga vaataja poole
      var mx = (x0 + x1) / 2, my = Math.max(y0, y1) * 0.6 + Math.min(y0, y1) * 0.4 + sag, N = 40, P = [], i, len = 0;
      for (i = 0; i <= N; i++) { var t = i / N, u = 1 - t, x = u * u * x0 + 2 * u * t * mx + t * t * x1, y = Math.min(GROUND_Y - 1, u * u * y0 + 2 * u * t * my + t * t * y1); if (i) len += Math.hypot(x - P[i - 1][0], y - P[i - 1][1]); P.push([x, y, len]); }
      var n = Math.round(len / 7.5), k = 0;
      for (var flat = 1; flat >= 0; flat--) for (k = 0, i = 0; i < n; i++) {
        var d = (i + 0.5) / n * len; while (k < N - 1 && P[k + 1][2] < d) k++;
        if ((i % 2) !== flat) continue;
        var f = (d - P[k][2]) / Math.max(0.01, P[k + 1][2] - P[k][2]), cx = P[k][0] + (P[k + 1][0] - P[k][0]) * f, cy = P[k][1] + (P[k + 1][1] - P[k][1]) * f, an = Math.atan2(P[k + 1][1] - P[k][1], P[k + 1][0] - P[k][0]);
        for (var pass = 0; pass < 2; pass++) {
          ctx.strokeStyle = pass ? '#8d8a86' : '#2a1a14'; ctx.lineWidth = flat ? (pass ? 2 : 4.6) : (pass ? 1.8 : 4); ctx.beginPath();
          if (flat) { ctx.moveTo(cx - Math.cos(an) * 4.4, cy - Math.sin(an) * 4.4); ctx.lineTo(cx + Math.cos(an) * 4.4, cy + Math.sin(an) * 4.4); } else ctx.ellipse(cx, cy, 5.6, 3.4, an, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
    // traktori liikumine (iga kaader): sihtides paneb vastu ja pingutab ketti, vahepeal nihkub paigal, võidu järel veab ragulka minema
    function truckStep() {
      recoilV += (-recoil * 0.06 - recoilV * 0.13) * fxd; recoil += recoilV * fxd; if (Math.abs(recoil) + Math.abs(recoilV) < 0.01) recoil = recoilV = 0;
      if ((game.state === 'won' || (game.state === 'settle' && !game.targets.length && game.shotsUsed > 0)) && !reduced) { wonT += fxd; if (wonT > 14 && rigX > -1500) { rigV = Math.min(5.5, rigV + Math.min(0.09, 0.02 + (wonT - 14) * 0.002) * fxd); rigX -= rigV * fxd; } }
      else if (wonT || rigX) { wonT = rigX = rigV = 0; }
      var pp = pull || demo, ten = pp && !reduced ? Math.min(1, Math.hypot(pp.x, pp.y) / game.cfg.maxPull) : 0, t = performance.now() / 1000, c = t % 11;
      var creep = reduced || ten ? 0 : -7 * Math.max(0, Math.min(1, (c - 6) / 1.1)) * Math.max(0, Math.min(1, (10.2 - c) / 1.4));   // iga 11 s tagant: nihe ette ja tagasi
      var to = wonT > 2 ? -11 : -11 * ten + creep;
      rollV += ((to - roll) * 0.02 - rollV * 0.27) * fxd; roll += rollV * fxd;
      var want = Math.min(1, ten * 0.8 + Math.abs(rollV) * 1.5 + rigV * 0.3 + (wonT > 10 ? 0.5 : 0)); rev += (want - rev) * (1 - Math.pow(0.93, fxd)); smokeT += (0.42 + rev * 0.75) * fxd / 60;
      if (audio && audio.engine) { audio.engine(rigX < -900 ? 0 : rev); if (wonT > 2 && !goSnd) { goSnd = 1; audio.play('truck:rev', 0.5); setTimeout(function () { if (goSnd && audio) audio.play('truck:go', 0.55); }, 500); } if (!wonT) goSnd = 0; }
    }
    // traktor: mootor popsub tühikäigul, lasu tagasilöök nõksutab keret ja veeretab rattaid
    function drawTruck() {
      var a = game.anchor; if (!slingImg.body || !slingImg.wheel || !slingImg.wheel2 || camX > a.x + 100) return;
      var t = performance.now() / 1000, go = recoil + roll, idle = reduced ? 0 : (Math.sin(t * 34) * 0.32 + Math.sin(t * 21) * 0.2) * (1 + rev * 1.1), ox = a.x + REAR + go, gy = GROUND_Y + 2, rr = 257 * ST, i;
      function X(px) { return (px - 968) * ST; } function Y(py) { return (py - 1159) * ST; }
      ctx.fillStyle = 'rgba(40,40,80,.16)'; ctx.beginPath(); ctx.ellipse(ox - 70, gy + 1, 165, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(a.x - 5, gy + 1, 96, 5, 0, 0, Math.PI * 2); ctx.fill();
      if (!reduced) for (i = 0; i < 5; i++) {   // suits summutist
        var q = (smokeT + i / 5) % 1, sx = ox + X(422) - 4 + q * q * (30 + rigV * 26) + Math.sin(q * 5 + i) * 3, sy = gy + Y(384) - 4 - q * 52;
        ctx.fillStyle = 'rgba(96,92,100,' + ((0.34 + rev * 0.2) * (1 - q) * Math.min(1, q * 8)).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(sx, sy, 3.5 + q * (13 + rev * 6), 0, Math.PI * 2); ctx.fill();
      }
      var tilt = recoil * 0.0035 + rollV * 0.02 + Math.min(0.02, rigV * 0.006) * (wonT ? 1 : 0), hx = X(1172), hy = Y(948);
      drawChain(ox + hx, gy + hy + idle + tilt * hx, a.x + (140 - 705) * SU, gy - 9, 14 + go * 1.1);
      ctx.save(); ctx.translate(ox, gy + idle); ctx.rotate(tilt); q = SBOX.body; ctx.drawImage(slingImg.body, X(q[0]), Y(q[1]), q[2] * ST, q[3] * ST); ctx.restore();
      [['wheel', 0, 257], ['wheel2', X(272), 167]].forEach(function (w) {
        var r = w[2] * ST, b = SBOX[w[0]]; ctx.save(); ctx.translate(ox + w[1], gy - r); ctx.rotate((go + rigX) / r); ctx.drawImage(slingImg[w[0]], -b[2] * ST / 2, -b[3] * ST / 2, b[2] * ST, b[3] * ST); ctx.restore();
      });
    }
    Object.keys(opts.strapArt || {}).forEach(function (k) { var im = new Image(); im.onload = function () { bmp(im, function (b) { strapImg[k] = b; }); }; im.src = opts.strapArt[k]; });
    var STRAP_BAND = { strap: 36, pouch: 44 };
    function smoothPts(pts, sub) {
      var out = [], n = pts.length;
      for (var i = 0; i < n - 1; i++) {
        var p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
        for (var k = 0; k < sub; k++) {
          var t = k / sub, t2 = t * t, t3 = t2 * t;
          out.push({
            x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
            y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3)
          });
        }
      }
      out.push(pts[n - 1]);
      return out;
    }
    // lint pildiga: pilt venitatakse mööda kõverat (materjali koordinaat: pilt katab kogu lindi, venides venib ka kude)
    function drawStrapTex(pts, w, kind) {
      var img = strapImg[kind]; if (!img) return false;
      var sp = smoothPts(pts, 2), n = sp.length, cum = [0], i;
      for (i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(sp[i].x - sp[i - 1].x, sp[i].y - sp[i - 1].y));
      var tot = cum[n - 1] || 1, H = w * img.height / STRAP_BAND[kind];
      for (i = 0; i < n - 1; i++) {
        var A = sp[i], B = sp[i + 1], len = cum[i + 1] - cum[i];
        if (len < 0.01) continue;
        var ua = cum[i] / tot * img.width, ub = cum[i + 1] / tot * img.width;
        ctx.save(); ctx.translate(A.x, A.y); ctx.rotate(Math.atan2(B.y - A.y, B.x - A.x)); ctx.scale(1, -1);
        ctx.drawImage(img, ua, 0, Math.max(0.5, ub - ua), img.height, -0.3, -H / 2, len + 0.6, H);
        ctx.restore();
      }
      return true;
    }
    // lahtised niidid tasku otstes: väike köis, ripub ja lehvib
    var threads = null;
    function threadStep(g) {
      if (!threads) threads = [g.endB, g.endF].map(function (e) { var t = []; for (var i = 0; i < 4; i++) t.push({ x: e.x, y: e.y + i * 3, px: e.x, py: e.y + i * 3 }); return t; });
      [g.endB, g.endF].forEach(function (e, k) {
        var T = threads[k], i, it;
        for (i = 1; i < T.length; i++) { var p = T[i], vx = (p.x - p.px) * 0.94, vy = (p.y - p.py) * 0.94; p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + 0.22; }
        for (it = 0; it < 6; it++) {
          T[0].x = e.x; T[0].y = e.y;
          for (i = 0; i < T.length - 1; i++) {
            var A = T[i], B = T[i + 1], dx = B.x - A.x, dy = B.y - A.y, d = Math.sqrt(dx * dx + dy * dy) || 0.001, c = (d - 3) / d;
            if (i > 0) { A.x += dx * c * 0.5; A.y += dy * c * 0.5; B.x -= dx * c * 0.5; B.y -= dy * c * 0.5; } else { B.x -= dx * c; B.y -= dy * c; }
          }
        }
      });
    }
    function drawThreads() {
      if (!threads) return;
      ctx.lineWidth = 0.9; ctx.lineCap = 'round';
      threads.forEach(function (T, k) {
        ctx.strokeStyle = k ? 'rgba(214,190,96,.9)' : 'rgba(70,110,170,.9)';
        ctx.beginPath(); ctx.moveTo(T[0].x, T[0].y); for (var i = 1; i < T.length; i++) ctx.lineTo(T[i].x, T[i].y); ctx.stroke();
      });
    }
    function geomNow() {
      var a = game.anchor, ld = game.state === 'aim' && game.current && !loadAnim && !demoHide, px = a.x, py = a.y, al = alpha;
      if (pull || demo) { px += (pull || demo).x; py += (pull || demo).y; }
      alpha = 1; var g = slingGeom(ld, px, py); alpha = al; return g;
    }
    function ropeInit() {
      var g = geomNow(); rope = {};
      [['B', g.tipB, g.endB], ['F', g.tipF, g.endF]].forEach(function (s) {
        var t = s[1], e = s[2], d = Math.sqrt((e.x - t.x) * (e.x - t.x) + (e.y - t.y) * (e.y - t.y)), pts = [];
        for (var i = 0; i <= ROPE_N; i++) { var k = i / ROPE_N; pts.push({ x: t.x + (e.x - t.x) * k, y: t.y + (e.y - t.y) * k, px: 0, py: 0, ox: 0, oy: 0 }); }
        pts.forEach(function (p) { p.px = p.ox = p.x; p.py = p.oy = p.y; });
        // puhkeasendis veidi lõtv: rihm ei veni, vaid ripub
        rope[s[0]] = { pts: pts, seg: Math.max(4, d * 1.12) / ROPE_N };
      });
    }
    function ropeStep() {
      if (!rope) ropeInit();
      var g = geomNow(), sides = [['B', g.tipB, g.endB], ['F', g.tipF, g.endF]];
      // laskmise hetk: kumm tõmbub kogu pikkuses kokku, mitte ainult otsast. Lülid saavad kiiruse, mis kasvab
      // harust (0) tasku poole (tasku kiirus), siis ei jää rihm kuulist maha
      var fb = game.current && game.current.body, startCarry = band.carry && !rope.carry;
      rope.carry = !!band.carry;
      if (startCarry && fb) {
        var bv = M.Body.getVelocity(fb);   // px sammu kohta (velocity on alamsammu kohta)
        ['B', 'F'].forEach(function (k) { var P = rope[k].pts; for (var i = 1; i < ROPE_N; i++) { var f = i / ROPE_N; P[i].px = P[i].x - bv.x * f; P[i].py = P[i].y - bv.y * f; } });
      }
      for (var si = 0; si < 2; si++) {
        var R = rope[sides[si][0]], P = R.pts, t = sides[si][1], e = sides[si][2], i, it;
        for (i = 0; i <= ROPE_N; i++) { P[i].ox = P[i].x; P[i].oy = P[i].y; }
        for (i = 1; i < ROPE_N; i++) {
          var p = P[i], vx = (p.x - p.px) * 0.96, vy = (p.y - p.py) * 0.96;
          p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + 0.35;
        }
        // Lülid: pingul venivad ühtlaselt (lint venib kogu pikkuses), lõdvana ei suru. Kordused vaheldumisi mõlemast otsast,
        // et venitus jaguneks ühtlaselt ja rihm ei vajuks oma raskuse all pikemaks.
        var total = Math.hypot(e.x - t.x, e.y - t.y);
        // puhkepikkus: laetud ragulka puhkeasend (kuul taskus, keegi ei tõmba) peab jääma lõdvaks
        if (!pull && !demo && !demoHide && !band.carry && game.state === 'aim') R.seg = Math.max(R.seg, total * 1.1 / ROPE_N);
        var sg = Math.max(R.seg, total / ROPE_N);
        for (it = 0; it < 24; it++) {
          P[0].x = t.x; P[0].y = t.y; P[ROPE_N].x = e.x; P[ROPE_N].y = e.y;
          var fwd = it % 2 === 0;
          for (var q = 0; q < ROPE_N; q++) {
            i = fwd ? q : ROPE_N - 1 - q;
            var A = P[i], B = P[i + 1], dx = B.x - A.x, dy = B.y - A.y, d = Math.sqrt(dx * dx + dy * dy) || 0.0001;
            if (d <= sg) continue;               // lõtv rihm ei suru
            var pa = i > 0 ? 1 : 0, pb = i + 1 < ROPE_N ? 1 : 0, w2 = pa + pb;
            if (!w2) continue;
            var c = (d - sg) / d / w2, cx = dx * c, cy = dy * c;
            if (pa) { A.x += cx; A.y += cy; }
            if (pb) { B.x -= cx; B.y -= cy; }
          }
        }
        P[0].x = t.x; P[0].y = t.y; P[ROPE_N].x = e.x; P[ROPE_N].y = e.y;
        if (si === 1) threadStep(g);
        // maa
        for (i = 1; i < ROPE_N; i++) if (P[i].y > GROUND_Y - 2) { P[i].y = GROUND_Y - 2; P[i].py = P[i].y; }
      }
    }
    function ropePts(side, al) {
      return rope[side].pts.map(function (p) { return { x: p.ox + (p.x - p.ox) * al, y: p.oy + (p.y - p.oy) * al }; });
    }
    // Lint: kaks triipu (sinine peal, kollane all), kootud tekstuur, tumedamad servad
    function drawStrap(pts, w, kind) {
      if (drawStrapTex(pts, w, kind || 'strap')) return;
      var n = pts.length, L = [], Rr = [], Mid = [], i;
      for (i = 0; i < n; i++) {
        var a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        var nx = -dy / d, ny = dx / d;
        if (ny > 0 || (ny === 0 && nx < 0)) { nx = -nx; ny = -ny; }   // normaal ülespoole: sinine jääb peale
        L.push({ x: pts[i].x + nx * w / 2, y: pts[i].y + ny * w / 2 }); Rr.push({ x: pts[i].x - nx * w / 2, y: pts[i].y - ny * w / 2 }); Mid.push(pts[i]);
      }
      function band2(e1, e2, col) {
        ctx.beginPath(); ctx.moveTo(e1[0].x, e1[0].y);
        for (var k = 1; k < n; k++) ctx.lineTo(e1[k].x, e1[k].y);
        for (k = n - 1; k >= 0; k--) ctx.lineTo(e2[k].x, e2[k].y);
        ctx.closePath(); ctx.fillStyle = col; ctx.fill();
      }
      band2(L, Mid, '#0057b7'); band2(Mid, Rr, '#ffd500');
      // kude: peen läige keskjoonel ja kaks õmblusjoont servade lähedal (nagu relvarihmal)
      ctx.lineWidth = Math.max(0.8, w * 0.12); ctx.strokeStyle = 'rgba(255,255,255,.22)';
      ctx.beginPath(); ctx.moveTo((L[0].x + Mid[0].x) / 2, (L[0].y + Mid[0].y) / 2);
      for (i = 1; i < n; i++) ctx.lineTo((L[i].x + Mid[i].x) / 2, (L[i].y + Mid[i].y) / 2);
      ctx.stroke();
      ctx.lineWidth = 0.7; ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.setLineDash([2, 2]);
      ctx.beginPath();
      for (i = 0; i < n; i++) { var qx = L[i].x + (Mid[i].x - L[i].x) * 0.2, qy = L[i].y + (Mid[i].y - L[i].y) * 0.2; if (i) ctx.lineTo(qx, qy); else ctx.moveTo(qx, qy); }
      for (i = 0; i < n; i++) { var rx2 = Rr[i].x + (Mid[i].x - Rr[i].x) * 0.2, ry2 = Rr[i].y + (Mid[i].y - Rr[i].y) * 0.2; if (i) ctx.lineTo(rx2, ry2); else ctx.moveTo(rx2, ry2); }
      ctx.stroke(); ctx.setLineDash([]);
      ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(0,25,70,.75)';
      ctx.beginPath(); ctx.moveTo(L[0].x, L[0].y); for (i = 1; i < n; i++) ctx.lineTo(L[i].x, L[i].y); ctx.stroke();
      ctx.strokeStyle = 'rgba(120,90,0,.75)';
      ctx.beginPath(); ctx.moveTo(Rr[0].x, Rr[0].y); for (i = 1; i < n; i++) ctx.lineTo(Rr[i].x, Rr[i].y); ctx.stroke();
    }
    // rihma ots haru küljes: metallaas ja X-õmblus
    function drawStrapEnd(t) {
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#6f757c'; ctx.fillStyle = 'rgba(0,0,0,0)';
      ctx.beginPath(); ctx.ellipse(t.x, t.y + 2, 6, 4, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#c9cdd2'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(t.x - 0.5, t.y + 1.5, 5, 3, 0, Math.PI * 1.05, Math.PI * 1.9); ctx.stroke();
    }
    // tasku: laiem topeltlint, mis on ümber kuuli tagakülje
    function drawStrapPouch(g) {
      var cx = g.P.x + g.dx * (g.r ? g.r * 0.35 : 5), cy = g.P.y + g.dy * (g.r ? g.r * 0.35 : 5), pts = [];
      for (var i = 0; i <= 10; i++) {
        var t = i / 10, u = 1 - t;
        pts.push({ x: u * u * g.endB.x + 2 * u * t * cx + t * t * g.endF.x, y: u * u * g.endB.y + 2 * u * t * cy + t * t * g.endF.y });
      }
      if (drawStrapTex(pts, POUCH_W, 'pouch')) { drawThreads(); return; }
      drawStrap(pts, POUCH_W, 'none');
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1; ctx.setLineDash([2.5, 2.5]);
      ctx.beginPath(); ctx.moveTo(pts[1].x, pts[1].y); for (i = 2; i < 10; i++) ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke(); ctx.setLineDash([]);
    }

    /* ---------- maailm: parallaks-taust (Moskva siluett), pilved, rohi, muld ---------- */
    // Kihid joonistatakse üks kord ekraaniväliseks lõuendiks ja laotakse kordudena. f = kui palju kiht kaameraga kaasa liigub.
    var BG = null;
    function rnd(seed) { return function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
    function bgLayer(w, h, paint) { var cv = document.createElement('canvas'); cv.width = w; cv.height = h; paint(cv.getContext('2d'), w, h); return cv; }
    function star5(x, cx, cy, r) { x.beginPath(); for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.closePath(); x.fill(); }
    function onion(x, cx, base, w, h) {   // sibulkuppel tornikesel
      x.fillRect(cx - w * 0.32, base - h * 0.55, w * 0.64, h * 0.55);
      x.beginPath(); x.moveTo(cx - w * 0.36, base - h * 0.55);
      x.bezierCurveTo(cx - w * 0.7, base - h * 0.75, cx - w * 0.2, base - h * 0.95, cx, base - h * 1.1);
      x.bezierCurveTo(cx + w * 0.2, base - h * 0.95, cx + w * 0.7, base - h * 0.75, cx + w * 0.36, base - h * 0.55); x.fill();
      x.fillRect(cx - 1.5, base - h * 1.28, 3, h * 0.2); x.fillRect(cx - 6, base - h * 1.22, 12, 2.5);
    }
    // taustapildid (opts.bgArt: { sky, city, clouds: [] }): kuni pildid laevad (või kui neid pole), on taust koodiga joonistatud
    var bgImg = {}, bgN = 0, BA = opts.bgArt || {};
    ['sky', 'city', 'ground', 'hill', 'bits'].concat((BA.clouds || []).map(function (u, i) { return i; })).forEach(function (k) {
      var u = typeof k === 'number' ? BA.clouds[k] : BA[k]; if (!u) return;
      var im = new Image(); im.onload = function () { bmp(im, function (b) { if ((k === 'sky' || k === 'city') && bgSet.city) return; bgImg[k] = b; if (k === 'sky') skyCv = null; bgBake = null; bgKey = null; }); }; im.src = u;
    });
    // peatüki taust (BA.sets: [{ at: mitmendast tasemest, sky, city, cloud: pilvede tugevus, tint: maapinna toon, wind }]): pildid vahetuvad korraga, kui mõlemad on laetud
    var bgSet = {}, bgWant = null, bgGot = {};
    function setFor(lv) {
      var S = { at: 0 }; (BA.sets || []).forEach(function (q) { if (lv >= q.at) S = q; }); if (bgWant === S.at) return; bgWant = S.at;
      var src = { sky: S.sky || BA.sky, city: S.city || BA.city }; if (!src.sky || !src.city || (!S.sky && !bgSet.city)) return;
      function use(o) { if (bgWant !== S.at) return; bgSet = S; bgImg.sky = o.sky; bgImg.city = o.city; skyCv = null; bgBake = null; bgKey = null; }
      if (bgGot[S.at]) { use(bgGot[S.at]); return; }
      var o = {}; ['sky', 'city'].forEach(function (k) { var im = new Image(); im.onload = function () { bmp(im, function (b) { o[k] = b; if (o.sky && o.city) { bgGot = {}; bgGot[S.at] = o; use(o); } }); }; im.src = src[k]; });
    }
    // maa all: üks suurem leid taseme kohta (BA.finds: { 'taseme nimi': [pilt, x, sügavus, kalle, peegeldus] }) ja selle ümber laiali luud, medalid, kuld (BA.bits). Pildis 2 pikslit ühiku kohta
    var GW = 708, GH = 392, find = { nm: null, im: null, bits: [] };   // maapinna korduse mõõt maailmas (img/ground/maa.webp)
    function findFor() {
      var nm = (game.level && game.level.name) || '', F = (BA.finds || {})[nm];
      if (find.nm === nm) return;
      var h = 7, i; for (i = 0; i < nm.length; i++) h = (h * 31 + nm.charCodeAt(i)) % 99991;
      var R = rnd(h + 1), fd = find = { nm: nm, im: null, f: F, bits: [] }, n = (BA.bitRects || []).length, last = -1; if (bgBake) bgBake.F = null;
      if (n) for (var x = -420 + R() * 60; x < 1750; x += 95 + R() * 95) {   // iga tase saab oma, alati ühesuguse puiste
        var k = R() < 0.62 ? Math.floor(R() * 8) : 8 + Math.floor(R() * (n - 8)); if (k === last) k = (k + 3) % n; last = k;
        var y = 36 + R() * 105; if (F && Math.abs(x - F[1]) < 165) y = R() < 0.5 ? 172 + R() * 30 : -1;   // suure leiu kõrval jääb ruum vabaks
        if (y > 0) fd.bits.push([k, x, y, (R() - 0.5) * 2.6, 0.8 + R() * 0.3]);
      }
      if (!F) return;
      var im = new Image(); im.onload = function () { bmp(im, function (b) { if (find === fd) { fd.im = b; if (bgBake) bgBake.F = null; bgKey = null; } }); }; im.src = F[0];
    }
    function bgLayers() { return bgImg.city ? [[bgImg.city, 0.35]] : [[BG.far, 0.25], [BG.mid, 0.45], [BG.near, 0.7]]; }   // f: kui palju kiht kaameraga kaasa liigub
    function buildBg() {
      var R = rnd(1857);
      BG = {
        // kauge linn: paneelmajad, korstnad, stalinistlikud kõrghooned tornikiivriga (lilla udu)
        far: bgLayer(2400, 470, function (x, w, h) {
          x.fillStyle = '#ddd4ee'; var px = 0;
          while (px < w) {
            var bw = 40 + R() * 90, bh = 70 + R() * 150;
            if (R() < 0.12) {
              var cx = px + 70, t = [[140, 170], [100, 260], [64, 330], [34, 380]];
              t.forEach(function (q) { x.fillRect(cx - q[0] / 2, h - q[1], q[0], q[1]); });
              x.fillRect(cx - 2, h - 450, 4, 75); star5(x, cx, h - 452, 7); px += 150; continue;
            }
            if (R() < 0.15) { x.fillRect(px + bw * 0.4, h - bh - 110, 12, bh + 110); }
            x.fillRect(px, h - bh, bw, bh); px += bw + R() * 8;
          }
        }),
        // Kremli müür pääsukesesaba hammastega, Spasski torn kellaga, Vassili katedraali kuplid
        mid: bgLayer(2200, 420, function (x, w, h) {
          x.fillStyle = '#c8bbe2'; var wy = h - 70, i;
          x.fillRect(0, wy, w, 70);
          for (var m = 0; m < w; m += 22) { x.beginPath(); x.moveTo(m + 3, wy); x.lineTo(m + 3, wy - 16); x.lineTo(m + 9, wy - 10); x.lineTo(m + 15, wy - 16); x.lineTo(m + 15, wy); x.fill(); }
          [300, 1500].forEach(function (tx) {   // väiksemad müüritornid
            x.fillRect(tx - 26, h - 150, 52, 150); x.beginPath(); x.moveTo(tx - 24, h - 150); x.lineTo(tx, h - 240); x.lineTo(tx + 24, h - 150); x.fill();
            x.fillRect(tx - 1.5, h - 256, 3, 18); star5(x, tx, h - 260, 8);
          });
          var sx = 780;   // Spasski torn: alus, kellaosa, kaheksanurksed astmed, telkkatus, täht
          x.fillRect(sx - 40, h - 190, 80, 190); x.fillRect(sx - 34, h - 250, 68, 60);
          x.fillStyle = '#ddd4ee'; x.beginPath(); x.arc(sx, h - 220, 18, 0, Math.PI * 2); x.fill(); x.fillStyle = '#c8bbe2';
          x.fillRect(sx - 26, h - 290, 52, 40); x.fillRect(sx - 18, h - 318, 36, 28);
          x.beginPath(); x.moveTo(sx - 18, h - 318); x.lineTo(sx, h - 392); x.lineTo(sx + 18, h - 318); x.fill();
          x.fillRect(sx - 1.5, h - 404, 3, 14); star5(x, sx, h - 408, 11);
          // Vassili katedraal: kuplid eri kõrgusel, iga kuppel trummel, sibul ja rist
          var bx = 1150; x.fillRect(bx - 110, h - 140, 220, 140);
          [[-85, 150, 44], [-45, 205, 50], [0, 270, 62], [45, 205, 50], [85, 150, 44], [-20, 175, 38], [22, 175, 38]].forEach(function (d) {
            var cx = bx + d[0], top = h - d[1];
            x.fillRect(cx - d[2] * 0.28, top, d[2] * 0.56, d[1] - 120);
            onion(x, cx, top, d[2], d[2] * 1.05);
          });
        }),
        // lähedal lumised kuused ja põõsad
        near: bgLayer(1600, 210, function (x, w, h) {
          x.fillStyle = '#b4a7d1';
          for (var bx = 0; bx < w; bx += 70 + R() * 130) {
            if (R() < 0.55) {
              var th = 110 + R() * 70;
              for (var k = 0; k < 4; k++) { var ww = (4 - k) * 14 + 10, yb = h - 12 - k * th / 5; x.beginPath(); x.moveTo(bx - ww, yb); x.lineTo(bx, yb - th / 3); x.lineTo(bx + ww, yb); x.fill(); }
              x.fillRect(bx - 3, h - 14, 6, 14);
            } else for (var k2 = 0; k2 < 4; k2++) { x.beginPath(); x.arc(bx + k2 * 16 - 24, h - 14 - R() * 14, 16 + R() * 10, 0, Math.PI * 2); x.fill(); }
          }
          x.fillRect(0, h - 8, w, 8);
        }),
        // muld ristlõikes: tumepruun, ümarad kivid tumeda kontuuriga
        soil: bgLayer(320, 200, function (x, w, h) {
          x.fillStyle = '#3f2c21'; x.fillRect(0, 0, w, h);
          for (var i = 0; i < 26; i++) {
            var cx = (i % 6) * 54 + (Math.floor(i / 6) % 2) * 27 + R() * 12, cy = Math.floor(i / 6) * 46 + 18 + R() * 10, rw = 16 + R() * 9, rh = 11 + R() * 6;
            x.fillStyle = '#5a3f2e'; x.strokeStyle = '#24170f'; x.lineWidth = 3;
            for (var dx = -w; dx <= w; dx += w) { x.beginPath(); x.ellipse(cx + dx, cy, rw, rh, R() * 0.6 - 0.3, 0, Math.PI * 2); x.fill(); x.stroke(); }
            x.fillStyle = 'rgba(255,220,190,.10)'; x.beginPath(); x.ellipse(cx - 4, cy - 4, rw * 0.5, rh * 0.35, 0, 0, Math.PI * 2); x.fill();
          }
        }),
        // jäätunud rohi: kahvatusinised teravad tutid lumes
        grass: bgLayer(360, 34, function (x, w, h) {
          x.fillStyle = '#d6ecfa'; x.strokeStyle = '#7fa9c8'; x.lineWidth = 1.5; x.lineJoin = 'round';
          for (var gx = 6; gx < w; gx += 20 + R() * 10) {
            var gh = 12 + R() * 16; x.beginPath(); x.moveTo(gx - 8, h);
            for (var k = 0; k < 4; k++) { var tx = gx - 6 + k * 4 + (R() - 0.5) * 6; x.lineTo(tx, h - gh * (0.6 + R() * 0.4)); x.lineTo(tx + 2, h - 4); }
            x.lineTo(gx + 8, h); x.closePath(); x.fill(); x.stroke();
          }
        }),
        flakes: [], clouds: []
      };
      for (var i = 0; i < 9; i++) BG.clouds.push({ x: R() * 3200 - 800, y: 120 + R() * 260, k: 0.6 + R() * 0.8, v: 0.08 + R() * 0.12, n: 3 + Math.floor(R() * 3) });
      BG.soilPat = ctx.createPattern(BG.soil, 'repeat');
      for (var f = 0; f < 190; f++) { var fz = R(); BG.flakes.push({ x: R(), y: R(), z: fz * fz, ph: R() * 6.3 }); }   // z: 0 kaugel (väike, aeglane), 1 lähedal
    }
    // akvarelltaevas: virsiku, lilla ja türkiisi laigud, pehmed valgusringid (ekraani mõõdus, tehakse uuesti ainult suuruse muutudes)
    var skyCv = null;
    function skyImg(bw, bh) {   // taustalõuendi mõõdus, et seda saaks joonistada 1:1 ilma skaleerimata
      if (skyCv && skyCv.width === bw && skyCv.height === bh) return skyCv;
      var W2 = Math.max(1, bw), H2 = Math.max(1, bh), R = rnd(2012);
      skyCv = bgLayer(W2, H2, function (x, w, h) {
        if (bgImg.sky) {   // katab kogu lõuendi, püstises vaates jääb nähtavale taeva keskosa
          var S = bgImg.sky, q = Math.max(w / S.width, h / S.height); x.imageSmoothingQuality = 'high';
          x.drawImage(S, (w - S.width * q) / 2, (h - S.height * q) * 0.3, S.width * q, S.height * q); return;
        }
        var g0 = x.createLinearGradient(0, 0, 0, h); g0.addColorStop(0, '#93cfe2'); g0.addColorStop(0.45, '#d9e7f2'); g0.addColorStop(0.8, '#f3dfd2'); g0.addColorStop(1, '#e7d7ee');
        x.fillStyle = g0; x.fillRect(0, 0, w, h);
        var cols = ['rgba(250,210,190,', 'rgba(215,195,240,', 'rgba(170,220,230,', 'rgba(255,240,215,'];
        for (var i = 0; i < 14; i++) { var cx = R() * w, cy = h * (0.25 + R() * 0.6), rr = Math.max(w, h) * (0.12 + R() * 0.2), c = cols[i % 4];
          var gr = x.createRadialGradient(cx, cy, 0, cx, cy, rr); gr.addColorStop(0, c + '.45)'); gr.addColorStop(1, c + '0)'); x.fillStyle = gr; x.fillRect(0, 0, w, h); }
        for (var j = 0; j < 22; j++) { var bx = R() * w, by = R() * h * 0.85, br = 18 + R() * Math.min(w, h) * 0.09;
          x.fillStyle = 'rgba(255,255,255,' + (0.06 + R() * 0.1) + ')'; x.beginPath(); x.arc(bx, by, br, 0, Math.PI * 2); x.fill();
          x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 2; x.stroke(); }
      });
      return skyCv;
    }
    // maetud luustik karvamütsiga (peidetud nali mullas), maailma koordinaatides
    function drawSkeleton(x0, y0) {
      ctx.save(); ctx.translate(x0, y0); ctx.rotate(-0.12); ctx.scale(1.5, 1.5);
      ctx.fillStyle = '#efe6d2'; ctx.strokeStyle = '#5a4a3a'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      function bone(ax, ay, bx2, by2) { ctx.lineWidth = 7; ctx.strokeStyle = '#5a4a3a'; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx2, by2); ctx.stroke(); ctx.lineWidth = 4; ctx.strokeStyle = '#efe6d2'; ctx.stroke(); }
      bone(0, 10, 70, 14); for (var rb = 0; rb < 4; rb++) { bone(16 + rb * 12, 2, 16 + rb * 12, 26); }
      bone(70, 14, 105, -4); bone(70, 14, 108, 30); bone(8, 12, -8, 42); bone(30, 12, 20, 46);
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#5a4a3a';
      ctx.beginPath(); ctx.ellipse(-22, 4, 20, 18, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#3a2a20'; ctx.beginPath(); ctx.arc(-29, 0, 4.5, 0, Math.PI * 2); ctx.arc(-16, 0, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6b5a4c'; ctx.fillRect(-38, -20, 34, 12); ctx.fillRect(-44, -12, 9, 22); ctx.fillRect(-9, -12, 9, 22);   // karvamüts kõrvaklappidega
      ctx.fillStyle = '#c0392b'; star5(ctx, -21, -14, 4);
      ctx.restore();
    }
    var bgKey = null, bgMs = 6, bgSlow = false, bgFrame = 0, bgAt = -99, bgPat = null;
    function bgRes() { return Math.min(1.25, Math.max(1, dpr * 0.6)); }
    // taustakihtide eelskaleeritud koopiad (kb = taustalõuendi pikslit maailma ühiku kohta). Kihid pannakse paika murdosa piksli täpsusega nagu ülejäänud
    // maailm: täispiksliteks ümardatud taust hüppas ragulka ja klotside suhtes. Paigal seistes küpsetatakse koopia uue suumi jaoks ümber.
    var bgBake = null, bgK0 = 0, bgSteady = 0;
    // korduv kiht: tüki mõlemal küljel on naabri jätk (TP pikslit), nii et kordused kattuvad ja vahele ei jää pragu
    var TP = 4;
    function tileBake(im, tw, th, k) {
      return bgLayer(Math.ceil(tw * k) + TP * 2, Math.max(1, Math.ceil(th * k)), function (x) {
        var w = tw * k, h = th * k; x.imageSmoothingQuality = 'high';
        x.drawImage(im, TP - w + 0.75, 0, w, h); x.drawImage(im, TP + w - 0.75, 0, w, h); x.drawImage(im, TP, 0, w, h);
      });
    }
    function tileRow(X, B, tw, off, y, vx0, vx1, k, oy0) {   // off: kihi nihe maailmas (parallaks), y: ülaserv maailmas
      var kb = bgBake.kb, zr = k / kb, sw = tw * kb, ex = 1.5 / zr;
      for (var lx = Math.floor((vx0 - off) / tw) * tw; lx + off < vx1; lx += tw) {
        X.setTransform(zr, 0, 0, zr, (lx + off - camX) * k, y * k + oy0);
        X.drawImage(B, TP, 0, sw + ex, B.height, 0, 0, sw + ex, B.height);
      }
      X.setTransform(1, 0, 0, 1, 0, 0);
    }
    function bakeBg(k) {
      var o = { kb: k, L: [], pat: null };
      bgLayers().forEach(function (Ly, i) {
        o.L[i] = tileBake(Ly[0], Ly[0].width, Ly[0].height, k);
      });
      o.C = [0, 1, 2].map(function (ci) {
        var ce = bgImg[ci], ck = [1, 0.8, 0.75][ci] * k; if (!ce) return null;
        return bgLayer(Math.max(1, Math.round(ce.width * ck)), Math.max(1, Math.round(ce.height * ck)), function (x, w, h) { x.imageSmoothingQuality = 'high'; x.drawImage(ce, 0, 0, w, h); });
      });
      var GT = BG.grass; o.G = bgLayer(Math.ceil(GT.width * k), Math.max(1, Math.ceil(GT.height * k)), function (x) { x.imageSmoothingQuality = 'high'; x.drawImage(GT, 0, 0, GT.width * k, GT.height * k); });
      if (bgImg.ground) { o.ground = tileBake(bgImg.ground, GW, GH, k); if (bgSet.tint) { var gx2 = o.ground.getContext('2d'); gx2.setTransform(1, 0, 0, 1, 0, 0); gx2.globalCompositeOperation = 'source-atop'; gx2.fillStyle = bgSet.tint; gx2.fillRect(0, 0, o.ground.width, o.ground.height); gx2.globalCompositeOperation = 'source-over'; } return o; }
      o.soil = bgLayer(Math.max(1, Math.round(BG.soil.width * k)), Math.max(1, Math.round(BG.soil.height * k)), function (x, w, h) { x.imageSmoothingQuality = 'high'; x.drawImage(BG.soil, 0, 0, w, h); });
      return o;
    }
    function paintBg(now) {
      var R = bgRes(), bw = Math.max(1, Math.round(cw * R)), bh = Math.max(1, Math.round(ch * R)), X = bgx, i, k = R * s;
      if (bgc.width !== bw || bgc.height !== bh) { bgc.width = bw; bgc.height = bh; bgPat = null; }
      var vx0 = camX - 40, vx1 = camX + cw / s + 40;
      // suum: paigal (4 kaadrit) ja koopia on üle 1% mööda = küpseta uuesti; muidu kasutatakse olemasolevat
      if (!bgBake) bgBake = bakeBg(k);
      else {
        bgSteady = Math.abs(k - bgK0) / k < 0.0015 ? bgSteady + 1 : 0;
        if (Math.abs(k / bgBake.kb - 1) > 0.01 && bgSteady >= 4) bgBake = bakeBg(k);
      }
      bgK0 = k;
      var zr = k / bgBake.kb, oy0 = ch * R - camB * k;
      if (bgMs > 10) bgSlow = true;   // aeglane tarkvaralõuend: lähima naabriga, kattuvus hoiab praod ikka ära
      X.imageSmoothingEnabled = !bgSlow;
      X.setTransform(1, 0, 0, 1, 0, 0); X.drawImage(skyImg(bw, bh), 0, 0);
      X.setTransform(k, 0, 0, k, -camX * k, (ch - camB * s) * R);
      X.fillStyle = 'rgba(255,255,255,.85)';   // pilved: kerge parallaks ja aeglane triiv
      if (bgBake.C[0] && bgBake.C[1] && bgBake.C[2]) {
        X.setTransform(1, 0, 0, 1, 0, 0); X.globalAlpha = bgSet.cloud == null ? 0.92 : bgSet.cloud;
        for (i = 0; i < 6; i++) {   // kuus pilve 4200 ühikul: ei kattu, sest vahed on võrdsed ja kiirus sama
          var ci2 = bgBake.C[i % 3], px2 = ((i * 700 + (i % 2) * 140 + now * 7 + camX * 0.85) % 4200 + 4200) % 4200 - 1100 + camX * 0.15;
          var cdx = (px2 - camX) * k; if (cdx > bw || cdx + ci2.width * zr < 0) continue;
          X.setTransform(zr, 0, 0, zr, cdx, (GROUND_Y - [760, 640, 900, 700, 820, 600][i]) * k + oy0); X.drawImage(ci2, 0, 0);
        }
        X.globalAlpha = 1;
      } else for (i = 0; i < BG.clouds.length; i++) {
        var cl = BG.clouds[i], span = 4000, cx = ((cl.x + now * cl.v * 60 + camX * 0.85) % span + span) % span - 1000 + camX * 0.15;
        for (var q = 0; q < cl.n; q++) { X.beginPath(); X.ellipse(cx + q * 38 * cl.k, GROUND_Y - 500 - cl.y + (q % 2) * 12 * cl.k, 46 * cl.k, 30 * cl.k, 0, 0, Math.PI * 2); X.fill(); }
      }
      X.setTransform(1, 0, 0, 1, 0, 0);
      bgLayers().forEach(function (Ly, li) { tileRow(X, bgBake.L[li], Ly[0].width, camX * (1 - Ly[1]), GROUND_Y - Ly[0].height + 2, vx0, vx1, k, oy0); });
      setFor(levelIndex); findFor();
      if (bgBake.ground) {   // maapind pildina: lumi ja muld ühes ribas, all ühtlane tume põhi, leid mulla sees
        var gty = (GROUND_Y - 2) * k + oy0, gbt = Math.floor(gty + GH * k) - 1;
        X.fillStyle = '#3d2618'; if (gbt < bh) X.fillRect(0, gbt, bw, bh - gbt);
        tileRow(X, bgBake.ground, GW, 0, GROUND_Y - 2, vx0, vx1, k, oy0);
        if (bgImg.bits) for (i = 0; i < find.bits.length; i++) {
          var fb = find.bits[i], fr = BA.bitRects[fb[0]]; if (fb[1] < vx0 - 60 || fb[1] > vx1 + 60) continue;
          var fc = Math.cos(fb[3]) * fb[4] * k / 2, fs2 = Math.sin(fb[3]) * fb[4] * k / 2;
          X.setTransform(fc, fs2, -fs2, fc, (fb[1] - camX) * k, (GROUND_Y + fb[2]) * k + oy0); X.drawImage(bgImg.bits, fr[0], fr[1], fr[2], fr[3], -fr[2] / 2, -fr[3] / 2, fr[2], fr[3]);
        }
        if (find.im && find.f[1] > vx0 - 170 && find.f[1] < vx1 + 170) {
          var fw = find.im.width / 2, fh = find.im.height / 2, F2 = find.f, ca = Math.cos(F2[3] || 0), sa = Math.sin(F2[3] || 0), fl2 = F2[4] ? -1 : 1;
          if (!bgBake.F) bgBake.F = bgLayer(Math.max(1, Math.round(fw * bgBake.kb)), Math.max(1, Math.round(fh * bgBake.kb)), function (x, w, h) { x.imageSmoothingQuality = 'high'; x.drawImage(find.im, 0, 0, w, h); });
          X.setTransform(ca * fl2, sa * fl2, -sa, ca, (F2[1] - camX) * k, (GROUND_Y + F2[2]) * k + oy0); X.drawImage(bgBake.F, -fw / 2 * k, -fh / 2 * k, fw * k, fh * k);
        }
        X.setTransform(1, 0, 0, 1, 0, 0);
        X.imageSmoothingEnabled = true;
      } else {
      // muld: muster maailma alguspunktis (0, GROUND_Y), nihe täisarv
      var sp = bgBake.pat || (bgBake.pat = X.createPattern(bgBake.soil, 'repeat')), sx0 = -camX * k, sy0 = (GROUND_Y - camB) * k + ch * R, top = sy0 + 10 * k;
      X.imageSmoothingEnabled = true; if (sp.setTransform) { sp.setTransform(new DOMMatrix([zr, 0, 0, zr, sx0, sy0])); X.fillStyle = sp; X.fillRect(0, top, bw, bh - top); }
      X.imageSmoothingEnabled = true;
      X.setTransform(k, 0, 0, k, -camX * k, (ch - camB * s) * R);
      if (vx0 < 760 && vx1 > 560) { var cx0 = ctx; ctx = X; drawSkeleton(640, GROUND_Y + 150); ctx = cx0; }
      X.fillStyle = '#9fc3dc'; X.fillRect(vx0, GROUND_Y + 8, vx1 - vx0, 10);
      X.fillStyle = '#f3f8fc'; X.fillRect(vx0, GROUND_Y - 2, vx1 - vx0, 14);
      }
      // rohututid: iga kordus kaldub tuules oma faasiga, sujuvalt (laine liigub üle välja)
      var GT = BG.grass, gB2 = bgBake.G;
      for (var gx = Math.floor(vx0 / 360) * 360; gx < vx1; gx += 360) {
        var sway = Math.sin(now * 1.6 - gx * 0.012) * 4 + Math.sin(now * 3.1 + gx * 0.05) * 1.5;
        X.setTransform(zr, 0, -sway / GT.height * zr, zr, (gx - camX + sway) * k, (GROUND_Y + 2 - GT.height) * k + oy0); X.drawImage(gB2, 0, 0);
      }
      X.setTransform(1, 0, 0, 1, 0, 0);
    }
    function drawWorld() {
      if (!BG) buildBg();
      var vx0 = camX - 40, vx1 = camX + cw / s + 40, now = reduced ? 0 : performance.now() / 1000, i;
      // taustalõuend uueneb kaamera liikudes kohe; seistes igas kaadris, kui joonistus on odav (bgMs), muidu iga 4. kaadri järel
      var key = camX.toFixed(2) + '|' + camB.toFixed(2) + '|' + s.toFixed(5) + '|' + cw + 'x' + ch + '@' + dpr;
      bgFrame++;
      if (key !== bgKey || bgFrame - bgAt >= (bgMs < 2.5 ? 1 : 4)) { var tb = performance.now(); paintBg(now); bgMs += (Math.min(20, performance.now() - tb) - bgMs) * 0.1; bgKey = key; bgAt = bgFrame; }
      drawSnow(now, false);
    }
    // lumesadu ekraani mõõdus: valmis helbepildid, arv ekraani pinna järgi (telefonis vähem). front: mõni suur pehme helves mängu ees
    var snowImg = null;
    function drawSnow(now, front) {
      if (!snowImg) snowImg = [0.75, 0.05].map(function (core) {   // terav ja pehme helves
        var c = document.createElement('canvas'), x, g; c.width = c.height = 32; x = c.getContext('2d');
        g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(core, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = g; x.fillRect(0, 0, 32, 32); return c;
      });
      var F = BG.flakes, area = cw * ch / 873000, n = front ? Math.max(6, Math.min(16, Math.round(area * 14))) : Math.max(80, Math.min(F.length, Math.round(area * 170)));
      var gyS = ch - (camB - GROUND_Y) * s, span = cw + 60, hs = ch + 60, wind = now * 9 * (bgSet.wind || 1) + Math.sin(now * 0.23) * 45 + Math.sin(now * 0.61) * 14;   // ühtlane tuul ja puhangud
      ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = front ? 0.65 : 0.9;
      for (var i = 0; i < n; i++) {
        var fl = F[i], z = front ? 1.8 + fl.z : fl.z, r = front ? 5 + fl.z * 4 : 1.5 + z * 2.8;
        var fx = ((fl.x * span + wind * (0.5 + z) + Math.sin(now * 0.9 + fl.ph) * (8 + z * 10) - camX * s * 0.08 * (1 + z)) % span + span) % span - 30;
        var fy = (fl.y * hs + now * (22 + z * 48)) % hs - 30;
        if (fy < gyS - (front ? r : 0)) ctx.drawImage(snowImg[front ? 1 : 0], fx - r, fy - r, r * 2, r * 2);
      }
      ctx.restore();
    }

    // number otsib tekkimisel vaba koha: ei kata teisi numbreid ega jutumulle ja jääb HUD-i alla pilti, siis seisab paigal
    var FSPOTS = [[0, 0], [0, -1], [1, 0], [-1, 0], [1, -1], [-1, -1], [0, -2], [0, 1], [1, 1], [-1, 1], [2, 0], [-2, 0], [1, -2], [-1, -2], [2, -1], [-2, -1]];
    function placeFloat(t) {
      var w = Math.max(t.txt.length * (t.big ? 21 : 17), t.sub ? t.sub.length * 13 : 0) + 14, h = t.sub ? 64 : 38, k, i, best = null;
      if (t.fix) { t.dx = 0; t.py = t.y; t.w = w; t.h = h; return; }   // naljatekst seisab oma eseme kohal
      for (k = 0; k < FSPOTS.length; k++) {
        var x = t.x + FSPOTS[k][0] * (w * 0.75 + 20), y = t.y + FSPOTS[k][1] * (h + 2), p = toScreen(x, y - 54), bad = 0;   // y - 54: kus kiri seisma jääb
        if (p.y - 28 * s < HUD_TOP + 4) bad += 3; if (p.x - w * s / 2 < 4 || p.x + w * s / 2 > cw - 4) bad += 3; if (p.y > ch - insB - 20) bad += 2;
        for (i = 0; i < floats.length; i++) { var o = floats[i]; if (o === t || o.dx == null || o.t > 46) continue; if (Math.abs(o.x + o.dx - x) < (o.w + w) / 2 && y - 82 < o.py - 82 + o.h && o.py - 82 < y - 82 + h) bad += 2; }
        for (i = 0; i < bubbles.length; i++) { var q = bubbles[i].box; if (q && p.x + w * s / 2 > q[0] && p.x - w * s / 2 < q[0] + q[2] && p.y - 28 * s < q[1] + q[3] && p.y + (h - 28) * s > q[1]) bad += 2; }
        if (!best || bad < best[0]) best = [bad, x, y]; if (!bad) break;
      }
      t.dx = best[1] - t.x; t.py = best[2]; t.w = w; t.h = h;
      var lowest = camB - (ch - HUD_TOP - 6) / s + 82; if (t.py < lowest) t.py = lowest;
    }
    // jääauk: tume põhi, vesi, helgid ja hulpivad jäätükid
    function drawWater(x0, x1) {
      var top = GROUND_Y - 34, bot = GROUND_Y + 62, t = performance.now() / 600, w = x1 - x0, x, i;
      function shape() { ctx.beginPath(); ctx.moveTo(x0, top); for (x = x0; x < x1; x += 10) ctx.lineTo(x, top + Math.sin(x / 26 + t) * 2.5); ctx.lineTo(x1, top); ctx.lineTo(x1, GROUND_Y + 6); ctx.quadraticCurveTo(x1 - 4, bot, x1 - 60, bot); ctx.lineTo(x0 + 60, bot); ctx.quadraticCurveTo(x0 + 4, bot, x0, GROUND_Y + 6); ctx.closePath(); }
      var g = ctx.createLinearGradient(0, top, 0, bot); g.addColorStop(0, 'rgba(92,170,205,.80)'); g.addColorStop(0.35, 'rgba(42,112,160,.88)'); g.addColorStop(1, 'rgba(16,44,82,.97)');
      ctx.save(); shape(); ctx.fillStyle = g; ctx.fill(); ctx.save(); ctx.clip();
      ctx.lineCap = 'round'; ctx.lineWidth = 3;
      for (i = 0; i < 9; i++) { var hx = x0 + ((i * 97 + 31) % w), hy = top + 16 + (i * 29) % 62, hl2 = 16 + (i * 13) % 26, sw = Math.sin(t * 0.7 + i * 1.7); ctx.strokeStyle = 'rgba(205,238,250,' + (0.16 + 0.12 * sw).toFixed(3) + ')'; ctx.beginPath(); ctx.moveTo(hx + sw * 6, hy); ctx.lineTo(hx + sw * 6 + hl2, hy); ctx.stroke(); }
      ctx.restore();
      ctx.strokeStyle = '#2e1a12'; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(x0, GROUND_Y + 2); ctx.quadraticCurveTo(x0 + 4, bot, x0 + 60, bot); ctx.lineTo(x1 - 60, bot); ctx.quadraticCurveTo(x1 - 4, bot, x1, GROUND_Y + 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(240,250,255,.85)'; ctx.lineWidth = 3; ctx.beginPath(); for (x = x0; x <= x1; x += 10) { var wy = top + Math.sin(x / 26 + t) * 2.5; if (x === x0) ctx.moveTo(x, wy); else ctx.lineTo(x, wy); } ctx.stroke();
      [[0.13, 44], [0.36, 30], [0.72, 52], [0.9, 26]].forEach(function (f, n) {   // jäätükid
        var fx0 = x0 + w * f[0] + Math.sin(t * 0.25 + n * 2) * 5, a = f[1] / 2, fy = top + Math.sin(fx0 / 26 + t) * 2.5;
        ctx.save(); ctx.translate(fx0, fy); ctx.rotate(Math.sin(t * 0.8 + n) * 0.05);
        ctx.beginPath(); ctx.moveTo(-a, -5); ctx.lineTo(-a * 0.5, -8); ctx.lineTo(a * 0.7, -7); ctx.lineTo(a, -2); ctx.lineTo(a * 0.75, 7); ctx.lineTo(-a * 0.7, 8); ctx.closePath(); ctx.fillStyle = '#a9d3e8'; ctx.fill(); ctx.strokeStyle = '#4a7f9e'; ctx.lineWidth = 2; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-a, -5); ctx.lineTo(-a * 0.5, -8); ctx.lineTo(a * 0.7, -7); ctx.lineTo(a, -2); ctx.lineTo(-a * 0.2, 0); ctx.closePath(); ctx.fillStyle = '#f3fbff'; ctx.fill(); ctx.restore();
      });
      ctx.restore();
    }
    function draw() {
      var c = game.cfg, a = game.anchor, i, b;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);
      // maailma teisendus: alumine serv on kanvase põhjas
      shakeT = shake ? shakeT + fxd : 0;   // plahvatus: sujuv sumbuv võnge, mitte juhuslik hüpe igas kaadris
      var sx = shake * 0.32 * Math.sin(shakeT * 0.62), sy = shake * 0.4 * Math.sin(shakeT * 0.8 + 0.6);
      if (shake) shake = shake < 0.5 ? 0 : shake * Math.pow(0.88, fxd);
      ctx.setTransform(dpr * s, 0, 0, dpr * s, (-camX * s + sx) * dpr, (ch - camB * s + sy) * dpr);
      if (images.background) { bgc.style.display = 'none'; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#d6ecf5'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.restore(); ctx.drawImage(images.background, 0, 0, W, H); }
      else drawWorld();
      // eelmise viske jälg (heledam) ja praeguse lennu jälg, et järgmist viset oleks lihtne parandada
      var tr = [[lastTrail, 0.55], [trail, 1]];
      ctx.lineWidth = 2;
      for (var ti = 0; ti < 2; ti++) {
        ctx.globalAlpha = tr[ti][1]; ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,.35)';
        for (i = 0; i < tr[ti][0].length; i += 1) { ctx.beginPath(); ctx.arc(tr[ti][0][i].x, tr[ti][0][i].y, i % 3 ? 4 : 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
      // seemnete kiirusjooned: pikenevad koos hooga, kaovad tabamusel
      if (game.current && game.current.splitAt != null) [game.current.body].concat(game.current.extra).forEach(function (q) {
        var dq = q && q.sl && q.sl.dart; if (!dq || !dq.end || dq.shat) return;
        var n1 = Math.sqrt(dq.vx * dq.vx + dq.vy * dq.vy) || 1, ux = dq.vx / n1, uy = dq.vy / n1, L = Math.min(Math.hypot(q.rx - dq.x0, q.ry - dq.y0), 40 + 150 * dq.k), hw = q.sl.r * 0.62; if (L < 6) return;
        for (var z = 0; z < 2; z++) { ctx.fillStyle = z ? 'rgba(255,255,255,.75)' : 'rgba(255,196,40,.6)'; var hz = z ? hw * 0.42 : hw, lz = z ? L * 0.6 : L; ctx.beginPath(); ctx.moveTo(q.rx - uy * hz, q.ry + ux * hz); ctx.lineTo(q.rx + uy * hz, q.ry - ux * hz); ctx.lineTo(q.rx - ux * lz, q.ry - uy * lz); ctx.closePath(); ctx.fill(); }
      });

      // ragulka tagumine haru, tagumine kumm ja tasku (kuuli taga)
      var px = a.x, py = a.y;
      if (pull || demo) { px += (pull || demo).x; py += (pull || demo).y; }   // demo: õpetuse käsi tõmbab kuuli ja rihma koos
      ctx.lineCap = 'round';
      cutN = 0; if (!noTalk) truckStep(); var near = seen(a.x + rigX, 190) || pull || demo; ctx.save(); if (rigX) ctx.translate(rigX, 0);
      drawTruck();
      if (rigV > 0.3) for (i = 0; i < 6; i++) {   // lumetolm veetava torni taga
        var dq = (-rigX / 90 + i / 6) % 1; ctx.fillStyle = 'rgba(255,255,255,' + (0.75 * (1 - dq) * Math.min(1, rigV / 2)).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(a.x + 78 + dq * 70, GROUND_Y - 2 - Math.sin(dq * Math.PI) * (12 + i * 3), 4 + dq * 11, 0, Math.PI * 2); ctx.fill();
      }
      if (!near) { /* ragulka on kaadrist väljas */ }
      else if (slingPic('fork')) slingPic('base');   // toru läheb luugi taha torni sisse
      else {
        ctx.strokeStyle = '#6b4526'; ctx.lineWidth = 16;
        ctx.beginPath(); ctx.moveTo(a.x, GROUND_Y); ctx.lineTo(a.x, a.y + 50); ctx.lineTo(a.x + FORK, a.y - 6); ctx.stroke();
      }
      var loaded = game.state === 'aim' && game.current && !loadAnim;
      var sl = slingGeom(loaded && !demoHide, px, py);
      if (!rope) ropeInit();
      if (near) { drawStrap(ropePts('B', alpha), STRAP_W); drawStrapEnd(sl.tipB); drawStrapPouch(sl); } ctx.restore();
      drawRubble(); drawSkyBack();

      for (i = 0; i < game.terrain.length; i++) drawTerrain(game.terrain[i]);
      // telerite kaitselaine: ringid levivad telerist välja
      var tvc = c.materials.tv && c.materials.tv.tv;
      if (tvc) for (i = 0; i < game.blocks.length; i++) {
        b = game.blocks[i];
        if (b.sl.mat === 'speaker') {
          var spc = c.materials.speaker.tv;
          for (var sw = 0; sw < 3; sw++) {
            var sph = ((game.steps + sw * spc.period / 3) % spc.period) / spc.period, sr = 20 + sph * (spc.r - 20);
            ctx.globalAlpha = (1 - sph) * 0.5; ctx.strokeStyle = '#ffcf6b'; ctx.lineWidth = 5 * (1 - sph) + 1;
            ctx.beginPath(); ctx.arc(b.rx - b.sl.w * 0.4, b.ry - b.sl.h * 0.2, sr, Math.PI * 0.72, Math.PI * 1.28); ctx.stroke();
          }
          ctx.globalAlpha = 1; continue;
        }
        if (b.sl.mat !== 'tv') continue;
        for (var wv = 0; wv < 2; wv++) {
          var ph = ((game.steps + wv * tvc.period / 2) % tvc.period) / tvc.period;
          ctx.globalAlpha = (1 - ph) * 0.32; ctx.strokeStyle = '#8fd0ff'; ctx.lineWidth = 6 * (1 - ph) + 1;
          ctx.beginPath(); ctx.arc(b.rx, b.ry, 18 + ph * (tvc.r - 18), 0, Math.PI * 2); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      for (i = 0; i < game.blocks.length; i++) {   // köied
        b = game.blocks[i];
        if (b.sl.rope && b.sl.shape === 'circle') {   // kiire kiikumise jälg piki kaart
          var ra = Math.atan2(b.ry - b.sl.rope.ay, b.rx - b.sl.rope.ax), rv = Matter.Body.getVelocity(b), rl = Math.hypot(b.rx - b.sl.rope.ax, b.ry - b.sl.rope.ay) || 1, rs = Math.hypot(rv.x, rv.y);
          if (rs > 3) {
            var rd = (b.rx - b.sl.rope.ax) * rv.y - (b.ry - b.sl.rope.ay) * rv.x > 0 ? 1 : -1, sw = Math.min(1.1, rs * 7 / rl); ctx.strokeStyle = '#ffffff'; ctx.lineCap = 'round';
            for (var ri = -1; ri < 2; ri++) for (var rk = 0; rk < 3; rk++) { ctx.globalAlpha = Math.min(1, (rs - 3) / 4) * (0.42 - rk * 0.13); ctx.lineWidth = 7 - rk * 2; var r0 = ra - rd * (0.24 + sw * rk / 3), r1 = ra - rd * (0.24 + sw * (rk + 1) / 3); ctx.beginPath(); ctx.arc(b.sl.rope.ax, b.sl.rope.ay, rl + ri * b.sl.w * 0.32, Math.min(r0, r1), Math.max(r0, r1)); ctx.stroke(); }
            ctx.globalAlpha = 1;
          }
        }
        if (b.sl.rope) { ctx.strokeStyle = '#5a4630'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(b.sl.rope.ax, b.sl.rope.ay); ctx.lineTo(b.rx, b.ry); ctx.stroke(); ctx.fillStyle = '#2e3135'; ctx.beginPath(); ctx.arc(b.sl.rope.ax, b.sl.rope.ay, 6, 0, Math.PI * 2); ctx.fill(); }
      }
      pyroDraw(); if (game.level && game.level.lipp) flagDraw(game.level.lipp);
      for (i = 0; i < game.fun.items.length; i++) paintBlock(game.fun.items[i]);   // lõbusad tükid on kindluse taga
      for (i = 0; i < game.blocks.length; i++) paintBlock(game.blocks[i]);
      for (i = 0; i < game.blocks.length; i++) {   // kontaktvarjud plokkide alla
        b = game.blocks[i]; if (!seen(b.rx, 90)) continue; var bm3 = c.materials[b.sl.mat];
        if (!b.sl.w || bm3.sprite || bm3.frame || (b.sl.shape && b.sl.shape !== 'rect') || !matArt[b.sl.mat] || b.sl.rope) continue;
        contactShadow(b);
      }
      // lumi: iga ploki ülespoole jääval küljel lumemüts (pööratud plokil see külg, mis on üleval)
      var SB = game.fun.items.length ? game.blocks.concat(game.fun.items) : game.blocks;
      for (i = 0; i < SB.length; i++) {
        b = SB[i]; if (!seen(b.rx, 110)) continue; var bm2 = c.materials[b.sl.mat];
        if (!b.sl.w || bm2.frame || bm2.pic || b.sl.mat === 'tv' || b.sl.mat === 'wire' || b.sl.mat === 'fence' || b.sl.mat === 'speaker' || b.sl.mat === 'sign' || (b.sl.shape && b.sl.shape !== 'rect')) continue;
        var ang = b.ra + (b.sl.a0 || 0), uy = -Math.cos(ang), ux = -Math.sin(ang);   // maailma "üles" ploki teljestikus: (ux, uy) = R(-a)(0,-1)
        var hw = b.sl.w / 2, hh = b.sl.h / 2, side, len;
        if (Math.abs(uy) >= Math.abs(ux)) { side = uy < 0 ? 0 : 2; len = b.sl.w; } else { side = ux > 0 ? 1 : 3; len = b.sl.h; }
        if (Math.max(Math.abs(ux), Math.abs(uy)) < 0.8) continue;   // viltu: lumi libises maha
        // teise ploki all lund ei ole; kui pealmine ära kukub, tuiskab lumi pikkamööda tagasi
        var cov = snowCovered(b); b.sl.snow = b.sl.snow == null ? (cov ? 0 : 1) : cov ? Math.max(0, b.sl.snow - fxd / 12) : Math.min(1, b.sl.snow + fxd / 90); if (b.sl.snow <= 0.01) continue;
        var e = side % 2 ? hw : hh, th = Math.min(7, len * 0.12 + 3), cap = snowCap(len, e, th);
        ctx.save(); ctx.globalAlpha = b.sl.snow; ctx.translate(b.rx, b.ry); ctx.rotate(ang + side * Math.PI / 2); ctx.drawImage(cap.img, -cap.bw / 2, -e - cap.bh / 2, cap.bw, cap.bh);
        ctx.restore();
      }
      for (i = fallen.length - 1; i >= 0; i--) {
        var fa = fallen[i], fim = matArt[fa.k].fallen, fw = fa.w * 1.15, fh = fw * fim.height / fim.width;
        ctx.globalAlpha = fa.t < 120 ? 1 : Math.max(0, 1 - (fa.t - 120) / 60);
        ctx.drawImage(fim, fa.x - fw / 2, fa.y - fh, fw, fh);
        if ((fa.t += fxd) > 180) fallen.splice(i, 1);
      }
      ctx.globalAlpha = 1;
      var DB = game.fun.bits.length ? game.debris.concat(game.fun.bits) : game.debris;
      for (i = 0; i < DB.length; i++) {
        b = DB[i]; var dm = c.materials[b.sl.mat];
        ctx.globalAlpha = Math.min(1, b.sl.life / 30);
        if (!seen(b.rx, 60)) continue;
        if (b.sl.src || b.sl.pic) { if (b.isStatic || b.sl.pic) ctx.globalAlpha = 1; drawShard(b, dm); }
        else if (!drawMatBlock(b.sl.mat, b.rx, b.ry, b.sl.w, b.sl.h, b.ra, null, b.id, true)) {
          ctx.save(); ctx.translate(b.rx, b.ry); ctx.rotate(b.ra);
          ctx.fillStyle = dm.color; ctx.fillRect(-b.sl.w / 2, -b.sl.h / 2, b.sl.w, b.sl.h);
          ctx.lineWidth = 2; ctx.strokeStyle = dm.edge; ctx.strokeRect(-b.sl.w / 2 + 1, -b.sl.h / 2 + 1, b.sl.w - 2, b.sl.h - 2);
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }
      for (i = 0; i < game.targets.length; i++) {
        b = game.targets[i]; if (!b.sl.shield) continue;
        ctx.save(); ctx.globalAlpha = 0.55 + 0.15 * Math.sin(game.steps * 0.15 + b.id);
        ctx.strokeStyle = '#8fd0ff'; ctx.lineWidth = 3; ctx.setLineDash([7, 6]); ctx.lineDashOffset = -game.steps * 0.6;
        ctx.beginPath(); ctx.arc(b.rx, b.ry, b.sl.r + 7, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 0.12; ctx.fillStyle = '#8fd0ff'; ctx.fill(); ctx.restore();
      }
      drawCargo();
      shotWatch();
      for (i = 0; i < game.targets.length; i++) { b = game.targets[i];
        var inv = b.sl.inv > game.steps;
        if (inv && !reduced && (game.steps >> 2) % 2) ctx.globalAlpha = 0.45;   // puutumatu: vilgub
        ball('target', b.sl.who && opts.characters && opts.characters['target:' + b.sl.who] ? b.sl.who : b.sl.type, b.rx, b.ry, b.sl.r, b.ra - (b.a0 || 0), b.sl.hp / b.sl.maxHp, b.sl.def, targetState(b));
        if (b.sl.medals) drawMedals(b);
        ctx.globalAlpha = 1;
        if (b.sl.maxLives > 1 && !b.sl.dead) bossPips(b, inv);
      }
      for (i = 0; i < game.blocks.length; i++) {   // puuri trellid vangi ette (põrand ja tagumine pool jäid taha)
        b = game.blocks[i]; if (b.sl.mat !== 'cage' || !matArt.cage || !matArt.cage.states || !matArt.cage.states[0]) continue;
        var cp = PROP.cage, ci = matArt.cage.states[propState(b.sl, matArt.cage)] || matArt.cage.states[0], ck = b.sl.w / (cp.body[2] - cp.body[0]), F = cp.floor;
        ctx.save(); ctx.translate(b.rx, b.ry); ctx.rotate(b.ra); ctx.translate(-b.sl.w / 2 - cp.body[0] * ck, b.sl.h / 2 - cp.body[3] * ck); ctx.scale(ck, ck);
        ctx.beginPath(); ctx.rect(0, 0, cp.w, cp.h); ctx.rect(F[2], F[1], F[0] - F[2], F[3] - F[1]); ctx.clip('evenodd'); ctx.drawImage(ci, 0, 0, cp.w, cp.h); ctx.restore();
      }
      for (i = 0; i < game.spent.length; i++) { b = game.spent[i]; ball('projectile', b.sl.type, b.rx, b.ry, b.sl.r, b.ra, 1, b.sl.def, { state: 'dizzy', t: game.steps, look: { x: 1, y: 0 }, id: b.sl.type === 'split' ? 'p' + b.id : undefined }); }
      // kukkunud sihtmärgid: lapik litsumine, siis hüppab pea üles ja kukub pööreldes kõige ees pildist välja (nagu multikas); hägusaks ei muutu
      for (i = ghosts.length - 1; i >= 0; i--) {
        var gh = ghosts[i], gu = Math.max(0, gh.t - KO_SQ), gy = gh.y - 8.6 * gu + 0.21 * gu * gu, gq = gh.t < KO_SQ ? -0.34 * Math.sin(gh.t / KO_SQ * Math.PI * 0.5) : 0.26 * Math.exp(-gu * 0.16) * Math.cos(gu * 0.55);
        if (gy > GROUND_Y + 260 || gh.t > 160) { ghosts.splice(i, 1); continue; }
        ball('target', gh.type, gh.x + gh.vx * gu, gy, gh.r * (1 + 0.12 * Math.min(1, gu / 14)), gh.w * gu, 0, { k: gq, a: Math.PI / 2 - gh.w * gu }, { state: 'ko', t: gh.t, look: { x: 0, y: 1 } });
        if (!noTalk) gh.t += fxd;
      }

      if (pot && potImg) drawPot(noTalk ? 0 : fxd);

      // järjekorras ootavad kuulid
      ctx.save(); if (rigX) ctx.translate(rigX, 0);   // ootajad sõidavad võidu järel kaasa
      var qf = flying(), qs = cheering() ? 'cheer' : 'idle';   // ootajad vaatavad lendavale kuulile järele
      for (i = 0; i < queue.length; i++) ball('projectile', queue[i].type, queue[i].x, queue[i].y, queue[i].r, 0, 1, queue[i].d, { state: qs, t: game.steps + i * 61, look: qf ? unit(qf.position.x - queue[i].x, qf.position.y - queue[i].y) : { x: 1, y: 0 } });
      ctx.restore();
      if (loadAnim) {
        // kasvab hüppe ajal ootaja suurusest täissuuruseks
        var lr = loadAnim.r0 + (c.projectiles[loadAnim.type].r - loadAnim.r0) * Math.min(1, loadAnim.t / loadAnim.T);
        ball('projectile', loadAnim.type, loadAnim.x, loadAnim.y, lr, loadAnim.t * 0.25, 1, loadAnim.d, { state: 'fly', t: loadAnim.t, look: unit(loadAnim.vx, loadAnim.vy) });
      }
      // lennu ajal on ragulka eesmine haru kuuli taga: muidu kaob pikk tegelane (flamingo pea) hetkeks haru ja kummi taha
      var frontFirst = game.state === 'fly' && !!(game.current && game.current.body);
      function slingFront() {
        if (!near) return;
        ctx.save(); if (rigX) ctx.translate(rigX, 0);
        drawStrap(ropePts('F', alpha), STRAP_W); drawStrapEnd(sl.tipF);
        if (!slingPic('arm')) { ctx.lineCap = 'round'; ctx.strokeStyle = '#7d532f'; ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(a.x, a.y + 50); ctx.lineTo(a.x - FORK, a.y - 6); ctx.stroke(); }
        ctx.restore();
      }
      if (frontFirst) slingFront();
      if (game.current) {
        if (game.current.body && !game.current.exploded) { b = game.current.body; ball('projectile', b.sl.type, b.rx, b.ry, b.sl.r, b.ra, 1, b.sl.def, projState(b, game.current.hitAt)); }
        for (i = 0; i < game.current.extra.length; i++) { b = game.current.extra[i]; ball('projectile', b.sl.type, b.rx, b.ry, b.sl.r, b.ra, 1, b.sl.def, projState(b, game.current.hitAt)); }
        // NAFO laetud: kuldne pulseeriv rõngas kuni tabamuseni
        var gc = game.current;
        if (gc.used && gc.def.ability === 'bonk' && !gc.bonked && gc.body && !reduced) { var pu = 0.5 + 0.5 * Math.sin(game.steps * 0.5); ctx.strokeStyle = 'rgba(255,214,60,' + (0.5 + pu * 0.4) + ')'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(gc.body.rx, gc.body.ry, gc.body.sl.r + 6 + pu * 5, 0, Math.PI * 2); ctx.stroke(); }
        if (game.current.fuse && (game.current.fuse >> 2) % 2 && !hasRig('projectile:' + game.current.body.sl.type)) { b = game.current.body; ctx.fillStyle = 'rgba(255,60,30,.6)'; ctx.beginPath(); ctx.arc(b.rx, b.ry, b.sl.r + 4, 0, Math.PI * 2); ctx.fill(); }
        else if (loaded && !loadAnim) {
          // tõmmates litsub tasku kuuli tõmbe suunas kokku
          var cdf = game.current.d || newDef(), pd = cdf;
          var pu2 = pull || demo;
          if (pu2 && !reduced) { var pl = Math.sqrt(pu2.x * pu2.x + pu2.y * pu2.y); pd = { k: cdf.k - 0.16 * pl / c.maxPull, a: Math.atan2(pu2.y, pu2.x) }; }
          var tens = pu2 ? Math.min(1, Math.sqrt(pu2.x * pu2.x + pu2.y * pu2.y) / c.maxPull) : 0;
          if (!demoHide) ball('projectile', game.current.type, px, py, game.current.def.r, 0, 1, pd, { state: pu2 ? 'aim' : 'idle', t: game.steps, tension: tens, look: { x: 1, y: 0 } });
        }
      }
      // ragulka eesmine kumm ja haru (kuuli ees)
      if (!frontFirst) slingFront();

      if (loaded && !pull && !drag && !paused && !introT && !noTalk && demoT) drawTutor();
      if (tapOn && !noTalk) drawTap();
      if (pull && loaded) {
        var pts = game.trajectory(pull.x, pull.y, c.aimDots, 4);
        // sihtimisjoon: sinised ja kollased täpid tumeda servaga (võtmepildi kaar)
        ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(52,25,25,.6)';
        for (i = 0; i < pts.length; i++) { ctx.fillStyle = i % 2 ? '#ffd500' : '#0057b7'; ctx.beginPath(); ctx.arc(pts[i].x, pts[i].y, Math.max(3, 7.5 - i * 0.4), 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      }

      drawSkyFront();
      for (i = rings.length - 1; i >= 0; i--) {
        var rg = rings[i]; rg.t += fxd;
        var k = rg.t / 24;
        ctx.globalAlpha = Math.max(0, 1 - k); ctx.strokeStyle = rg.col || '#ff8a2a'; ctx.lineWidth = 10 * (1 - k) + 2;
        ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.r * Math.min(1, 0.3 + k), 0, Math.PI * 2); ctx.stroke();
        if (rg.t > 24) rings.splice(i, 1);
      }
      ctx.globalAlpha = 1;
      for (i = fxs.length - 1; i >= 0; i--) {
        var fe = fxs[i], fk = fe.t / fe.life, fs = fe.s * (0.55 + 0.45 * Math.min(1, fk * 3));
        ctx.globalAlpha = fk < 0.6 ? 1 : Math.max(0, (1 - fk) / 0.4);
        if (fe.hot) fs = fe.s * (0.85 + 0.15 * Math.min(1, fk * 6));
        if (fe.k === 'eggboom') {   // muna plahvatuse riba: kaks kiiret kaadrit koort, siis tulepall ja suits
          var en = 0; while (en < 7 && fe.t >= EGGT[en]) en++; fs = fe.s * (en < 1 ? 0.35 : en < 2 ? 0.5 : en < 3 ? 0.68 : 1.1 + 0.2 * fk); ctx.globalAlpha = en < 7 ? 1 : Math.max(0, (1 - fk) * 5);
          ctx.drawImage(fxImg.eggboom, en % 4 * 208, (en >> 2) * 208, 208, 208, fe.x - fs / 2, fe.y - fs / 2, fs, fs);
        } else ctx.drawImage(fxImg[fe.k], fe.x - fs / 2, fe.y - fs / 2, fs, fs);
        if (fe.hot && fe.t < 6 && !reduced) { var fg = ctx.createRadialGradient(fe.x, fe.y, 0, fe.x, fe.y, fs * 0.55); fg.addColorStop(0, '#ffffff'); fg.addColorStop(0.45, 'rgba(255,240,170,.95)'); fg.addColorStop(1, 'rgba(255,150,40,0)'); ctx.globalAlpha = 1 - fe.t / 7; ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(fe.x, fe.y, fs * 0.55, 0, Math.PI * 2); ctx.fill(); }
        if ((fe.t += fxd) > fe.life) fxs.splice(i, 1);
      }
      ctx.globalAlpha = 1;
      stepParts();
      for (i = fx.length - 1; i >= 0; i--) {
        var f = fx[i]; f.x += f.vx * fxd; f.y += f.vy * fxd; f.vy += 0.35 * fxd; f.life -= fxd;
        ctx.globalAlpha = Math.max(0, f.life / 34); ctx.fillStyle = f.col; ctx.fillRect(f.x - 6, f.y - 6, 12, 12);
        if (f.life <= 0) fx.splice(i, 1);
      }
      ctx.globalAlpha = 1;
      ctx.font = 'bold 30px system-ui, sans-serif'; ctx.textAlign = 'center';
      for (i = floats.length - 1; i >= 0; i--) {
        var t = floats[i]; t.t += t.fix && t.t > 14 ? fxd * 0.4 : fxd; var up = 20 + 34 * (1 - Math.exp(-t.t / 7));   // hüppab üles, seisab ja kustub (naljatekst seisab kauem)
        ctx.globalAlpha = Math.max(0, Math.min(1, (54 - t.t) / 14)); ctx.fillStyle = t.big ? '#fee259' : '#fff8e7';
        ctx.font = (t.big ? '36px' : '30px') + ' "AK Display", Rubik, system-ui, sans-serif';
        if (t.dx == null) placeFloat(t);
        if (t.fix) {   // kaamera liigub: tekst hoitakse igal kaadril pildi servast seespool
          var fw = t.fw || (t.fw = ctx.measureText(t.txt).width / 2 + 10), fl = camX + fw, fr = camX + cw / s - fw; t.dx = fl < fr ? Math.max(fl, Math.min(fr, t.x)) - t.x : camX + cw / s / 2 - t.x;
        }
        ctx.lineWidth = 5; ctx.strokeStyle = '#5a3423'; ctx.lineJoin = 'round';
        ctx.strokeText(t.txt, t.x + t.dx, t.py - up); ctx.fillText(t.txt, t.x + t.dx, t.py - up);
        if (t.sub) { ctx.lineWidth = 4; ctx.font = '24px "AK Display", Rubik, system-ui, sans-serif'; ctx.strokeText(t.sub, t.x + t.dx, t.py + 28 - up); ctx.fillText(t.sub, t.x + t.dx, t.py + 28 - up); }
        if (t.t > 54) floats.splice(i, 1);
      }
      ctx.globalAlpha = 1;
      // vesi (level.water: [[x0, x1], ...]): ainult vaade, maa on põhi; kõik, mis kukub, jääb pinna alla
      (game.level.water || []).forEach(function (wv) { drawWater(wv[0], wv[1]); });
      if (hl) {
        var pul = 0.5 + 0.5 * Math.sin(performance.now() / 180);
        ctx.strokeStyle = '#ffd54a'; ctx.lineWidth = 5; ctx.setLineDash([12, 8]);
        for (i = 0; i < hl.length; i++) { ctx.globalAlpha = 0.6 + 0.4 * pul; ctx.beginPath(); ctx.arc(hl[i].x, GROUND_Y - hl[i].y, hl[i].r + 6 + pul * 6, 0, Math.PI * 2); ctx.stroke(); }
        ctx.setLineDash([]); ctx.globalAlpha = 1;
      }
      if (BG && !reduced && !images.background) drawSnow(performance.now() / 1000, true);
      if ((watch || looking()) && !noTalk) drawMarks();
      if (!noTalk && !watch) drawBubbles();   // vaatluses ei kata mullid pahalasi
    }
    // vaatlus: nool ja eluriba iga elus vastase kohal
    function drawMarks() {
      var bob = reduced ? 0 : Math.sin(performance.now() / 220) * 4;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.lineJoin = 'round';
      for (var i = 0; i < game.targets.length; i++) {
        var t = game.targets[i], talks = false; for (var q = 0; q < bubbles.length && !watch; q++) if (bubbles[q].id === t.id) talks = true;
        if (talks || t.sl.dead || (rigMiss['target:' + t.sl.who + 't' + t.id] && !rigOk['target:' + t.sl.who + 't' + t.id])) continue;
        var p = toScreen(t.rx == null ? t.position.x : t.rx, (t.ry == null ? t.position.y : t.ry) - t.sl.r), y = p.y - 16 + bob, hp = Math.max(0, Math.min(1, t.sl.hp / t.sl.maxHp));
        ctx.beginPath(); ctx.moveTo(p.x, y + 10); ctx.lineTo(p.x - 9, y - 3); ctx.lineTo(p.x + 9, y - 3); ctx.closePath();
        ctx.fillStyle = '#cd3627'; ctx.strokeStyle = '#341919'; ctx.lineWidth = 3; ctx.stroke(); ctx.fill();
        if (hp < 0.99) { ctx.fillStyle = '#341919'; ctx.fillRect(p.x - 17, y - 15, 34, 9); ctx.fillStyle = '#fee259'; ctx.fillRect(p.x - 15, y - 13, 30 * hp, 5); }
      }
    }

    // Joonistamine kahe füüsikasammu vahel (120 Hz ja muud ekraanid ilma tõmblemiseta).
    function bodiesToDraw() {
      var l = game.blocks.concat(game.targets, game.spent, game.debris, game.cargo); if (game.fun.total) l = l.concat(game.fun.items, game.fun.bits);
      if (game.current) { if (game.current.body) l.push(game.current.body); l = l.concat(game.current.extra); }
      return l;
    }
    function snapshot() {
      var l = bodiesToDraw();
      for (var i = 0; i < l.length; i++) { l[i].px0 = l[i].position.x; l[i].py0 = l[i].position.y; l[i].pa0 = l[i].angle; }
    }
    function bandStep() {
      var a = game.anchor, r = restPt();
      band.px = band.x; band.py = band.y;
      if (demo && !pull) { band.x = a.x + demo.x; band.y = a.y + demo.y; band.vx = band.vy = 0; return; }
      if (drag && drag.mode === 'aim' && pull) { band.x = a.x + pull.x; band.y = a.y + pull.y; band.vx = band.vy = 0; return; }
      var c = band.carry, body = game.current && game.current.body;
      if (c) {
        // tasku liigub koos kuuliga, kuni kuul jõuab ragulka keskpunktini
        if (body && !game.current.exploded && ((body.position.x - c.sx) * c.dx + (body.position.y - c.sy) * c.dy) < c.len) {
          band.x = body.position.x; band.y = body.position.y; return;
        }
        // eraldumine: kumm annab suurema osa energiast kuulile, tasku jätkab aeglasemalt ja võngub
        if (body) { var bv2 = M.Body.getVelocity(body); band.vx = bv2.x * 0.5; band.vy = bv2.y * 0.5; }
        band.carry = null;
      }
      if (reduced) { band.x = r.x; band.y = r.y; band.vx = band.vy = 0; return; }
      band.vx += -BAND_K * (band.x - r.x) - BAND_C * band.vx;
      band.vy += -BAND_K * (band.y - r.y) - BAND_C * band.vy;
      band.x += band.vx; band.y += band.vy;
    }
    function setRender(al) {
      var alpha = al;
      var l = bodiesToDraw(), b;
      for (var i = 0; i < l.length; i++) {
        b = l[i];
        if (b.px0 == null || reduced) { b.rx = b.position.x; b.ry = b.position.y; b.ra = b.angle; continue; }
        b.rx = b.px0 + (b.position.x - b.px0) * alpha;
        b.ry = b.py0 + (b.position.y - b.py0) * alpha;
        b.ra = b.pa0 + (b.angle - b.pa0) * alpha;
      }
    }

    var ffK = 1;
    function frame(now) {
      if (destroyed) return;
      raf = root.requestAnimationFrame(frame);
      var dt = Math.min(100, now - (last || now)); last = now; densityWatch(dt);
      // kaadriaja müra (16.5, 16.9 ms...) teeks vaheldumisi 0 ja 2 sammu: sammu pikkuse lähedal ümardame täpseks
      for (var dm = 0.5; dm <= 3; dm *= 2) if (Math.abs(dt - DT * dm) < DT * 0.12) { dt = DT * dm; break; }
      camDt = dt; fxd = Math.max(0.2, Math.min(3, dt / DT));   // efektid ja mullid käivad kella, mitte kaadrite järgi (60, 90 ja 120 Hz sama kiirus)
      // tabamuse paus (hit-stop): maailm seisab mõne kaadri, raputus ja osakesed jätkavad; viimane vastane kukub aegluubis
      if (hitStop > 0) { hitStop--; dt = 0; } else if (slowMo > 0) { slowMo--; dt *= 0.3; }
      var tc = game.state === 'fly' && game.current, tn = tc && tc.body && !tc.used && !tc.exploded && !tc.hitAt && tapNew[tc.type] && tc.def.ability && (tc.def.ability === 'bomb' ? game.bombReach(tc.def.blastR * 0.6, true) : tc.body.position.x > game.anchor.x + 220);   // pommil alles vastase kõrval
      if (tn) { if (!tapOn) tapOn = Math.max(1, game.steps); if (!reduced) dt *= 0.4; } else tapOn = false;   // uue oskuse esimene lend aegluubis
      // kuul on töö teinud ja oodatakse ainult tükkide rahunemist: simulatsioon käib kaks korda kiiremini (samad sammud, sama tulemus)
      var gc = game.current, wait = game.targets.length && !game.blasts.length && !game.bossQ.length && ((game.state === 'settle' && game.settleT > 20) || (game.state === 'fly' && gc && gc.hitAt && game.steps - gc.hitAt > 60 && (gc.used || !gc.def.ability)));
      ffK += ((wait ? 2 : 1) - ffK) * (wait ? 0.12 : 0.4); acc += dt * ffK;
      var n = 0;
      if (paused) acc = 0;
      while (acc >= DT && n < 3) {   // aeglasel seadmel mäng aeglustub, mitte ei tee kaadris kuni 5 sammu (kiirenev spiraal)
        if (game.state === 'aim' && !drag) idleT++; else idleT = 0;
        snapshot(); game.step(); demoStep(); bandStep(); ropeStep(); charStep(); quipTick(); skyStep(); waitStep(); acc -= DT; n++;
        var cb = game.state === 'fly' && game.current && game.current.body;
        if (cb && !game.current.exploded && game.steps % 3 === 0 && !(trail.length && Math.abs(trail[trail.length - 1].x - cb.position.x) < 2 && Math.abs(trail[trail.length - 1].y - cb.position.y) < 2)) trail.push({ x: cb.position.x, y: cb.position.y });
      }
      if (n === 3) acc = 0;
      alpha = paused ? 1 : acc / DT;
      setRender(alpha);
      updateCam(); draw(); skySound();
    }

    var ro = null;
    load(levelIndex);
    resize();
    if (root.ResizeObserver) { ro = new ResizeObserver(function () { resize(); }); ro.observe(el); }
    else root.addEventListener('resize', resize);
    if (opts.auto !== false) raf = root.requestAnimationFrame(frame);

    return {
      reset: function () { load(levelIndex); },
      loadLevel: function (i) { load(i); },
      next: function () { load((levelIndex + 1) % levels.length); },
      launch: function (px, py) { return game.launch(px, py); },
      useAbility: function () { return game.useAbility(); },
      callAir: function () { var k = Object.keys(CARGO), i = (levelIndex + airN) % k.length; if (watch) setWatch(false); if (!game.callAir(k[i])) return false; airN++; return true; },
      // testimiseks (?test=1): kõik vastased korraga maha, ka boss kõigi eludega
      winNow: function () { if (game.state === 'won' || game.state === 'lost') return; if (watch) setWatch(false); drag = null; pull = null; introT = 0; game.shotsUsed = Math.max(1, game.shotsUsed); game.targets.slice().forEach(function (t) { t.sl.lives = 1; t.sl.inv = 0; t.sl.maxHit = 0; t.sl.shield = null; game.hurt(t, 1e9); }); },
      shake: function (v) { if (!reduced) shake = Math.max(shake, v || 8); },
      sky: function () { return { aa: aa, vin: vin, med: medFly.length, go: startVin }; },
      pause: function (v) { paused = v == null ? !paused : !!v; drag = null; pull = null; return paused; },
      isPaused: function () { return paused; },
      // esiletõst taseme koordinaatides [{ x, y (kõrgus maast), r }] või null
      highlight: function (l) { hl = l && l.length ? l : null; draw(); },
      // vaatlusrežiim, luurefoto ja kesta kaetud alad (px): top = foto sihtimise ajal, bottom = paneel
      watch: setWatch, photo: photo,
      insets: function (t, b) { insT = t || 0; insB = b || 0; },
      get bubbles() { return bubbles.map(function (b) { return { kind: b.kind, id: b.id, txt: b.txt, t: b.t, life: b.life, box: b.box, ctx: b.ctx }; }); },
      get watching() { return watch; },
      get looking() { return looking(); },
      get dragging() { return !!drag && drag.mode !== 'wait'; }, get pull() { return pull; }, get loading() { return !!loadAnim; },
      note: function (k) { noteReakt(k); },   // kest teatab: uuesti, tagasi, oo, uusaasta
      mute: function (v) { mute = !!v; if (mute) { bubbles = []; reply = null; } },   // telefonikõne ajal vastased vaikivad
      tapHint: function (l) { tapNew = {}; (l || []).forEach(function (t) { tapNew[t] = 1; }); },
      tutor: function (v) { tutor = !!v; idleT = 0; },
      tick: function (n) { for (var i = 0; i < (n || 1); i++) { snapshot(); game.step(); bandStep(); ropeStep(); } setRender(1); updateCam(); draw(); },
      getState: function () { var st = game.getState(); st.level = levelIndex; st.levels = levels.length; st.best = best.slice(); return st; },
      destroy: function () {
        destroyed = true; root.cancelAnimationFrame(raf);
        if (ro) ro.disconnect(); else root.removeEventListener('resize', resize);
        if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
        if (bgc.parentNode) bgc.parentNode.removeChild(bgc);
      },
      // testidele: rihma seis (kas arvud on lõplikud, kui pikk on rihm puhkeosade suhtes, kas lülid on kokku kukkunud)
      get rope() {
        if (!rope) return null;
        var o = {}; ['B', 'F'].forEach(function (k) {
          var P = rope[k].pts, tot = 0, mx = 0, mn = 1e9, fin = true;
          for (var i = 0; i < P.length - 1; i++) { var d = Math.hypot(P[i + 1].x - P[i].x, P[i + 1].y - P[i].y); tot += d; mx = Math.max(mx, d); mn = Math.min(mn, d); if (!isFinite(d)) fin = false; }
          o[k] = { len: tot / (rope[k].seg * ROPE_N), maxSeg: mx / rope[k].seg, minSeg: mn / rope[k].seg, finite: fin, lowY: Math.max.apply(null, P.map(function (p) { return p.y; })) };
        });
        return o;
      },
      viewBack: function () { if (!free) return false; endFree(); return true; },   // vaatlusrežiim lõppeb; true, kui see oli sees
      get view() { return { s: s, camX: camX, cw: cw, ch: ch, finger: finger, toScreen: toScreen, band: { x: band.x, y: band.y, carry: !!band.carry }, queue: queue.map(function (q) { return { x: Math.round(q.x), y: Math.round(q.y), k: +q.d.k.toFixed(2) }; }), loading: !!loadAnim, curDef: game.current && game.current.body && game.current.body.sl.def ? +game.current.body.sl.def.k.toFixed(2) : null }; },
      get game() { return game; }, get pyro() { return pyro ? pyro.s.length : 0; }
    };
  }

  // sibulkuppel: kitsas alus, lai keskel, terav tipp (kumer, et füüsika oleks täpne)
  function onionVerts(w, h) {
    var P = [[-0.25, 0.5], [-0.42, 0.38], [-0.5, 0.15], [-0.47, -0.05], [-0.36, -0.22], [-0.2, -0.36], [0, -0.5]], out = [];
    P.forEach(function (q) { out.push({ x: q[0] * w, y: q[1] * h }); });
    for (var i = P.length - 2; i >= 0; i--) out.push({ x: -P[i][0] * w, y: P[i][1] * h });
    return out;
  }
  var Sling = { W: W, H: H, GROUND_Y: GROUND_Y, DEFAULTS: DEFAULTS, createGame: createGame, mount: mount, onionVerts: onionVerts };
  if (typeof module !== 'undefined' && module.exports) module.exports = Sling;
  /* Käsitsi maalitud sildikiri. rows = laudade kastid [x0, y0, x1, y1] ülalt alla: iga rida istub oma laual (või kahel kõrvuti laual), täidab selle laiuse ja kõrguse.
   * Suurtähed, kerge käevärin, pintsli kuiv lõpp ja kulumine piki puusüüd. Joonistab ainult värvi (läbipaistval lõuendil), puidu külge seob selle kutsuja korrutamisega. */
  function paintSign(g, txt, rows, seed, col) {
    var rnd = function (i) { var s = Math.sin((seed + 1) * 7.13 + i * 91.7) * 43758.5453; return s - Math.floor(s); }, F = 'px "AK Display", Rubik, system-ui, sans-serif', words = String(txt).toUpperCase().split(' '), N = rows.length, best = null;
    g.font = '100' + F; function wid(l) { return g.measureText(l).width / 100; }
    function fit(l, r) { var hi = /[ÕÄÖÜŠŽЙЁЇ]/.test(l) ? 1.0 : 1.2, h = (r[3] - r[1]) * hi, w = r[2] - r[0], k = wid(l), fs = Math.min(h, w / k / 0.8); return { l: l, r: r, k: k, fs: fs, sx: Math.max(0.8, Math.min(1.16, w / (k * fs))), acc: hi === 1 }; }
    // kõik viisid jagada sõnad ridadeks ja lauad ridade vahel: võidab see, kus väikseim rida on kõige suurem
    (function go(wi, ri, L) {
      if (wi === words.length) { if (!L.length) return; var mn = 1e9, sum = 0; L.forEach(function (q) { mn = Math.min(mn, q.fs * q.sx); sum += q.fs * q.sx; }); var sc = mn * 3 + sum / L.length; if (!best || sc > best.sc) best = { sc: sc, L: L }; return; }
      if (ri >= N) return;
      for (var a = 1; wi + a <= words.length; a++) for (var c = 1; ri + c <= N; c++) { var q = rows[ri], z = rows[ri + c - 1]; go(wi + a, ri + c, L.concat([fit(words.slice(wi, wi + a).join(' '), [q[0], q[1], z[2], z[3]])])); }
      go(wi, ri + 1, L);
    })(0, 0, []);
    if (!best) return; var ci = 0; g.fillStyle = col; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    best.L.forEach(function (q, li) {
      var fs = q.fs * 0.96, sx = q.sx, x = (q.r[0] + q.r[2]) / 2 - q.k * fs * sx / 2, y = (q.r[1] + q.r[3]) / 2 + fs * (q.acc ? 0.44 : 0.35); g.font = fs + F;
      for (var j = 0; j < q.l.length; j++, ci++) { var ch = q.l.charAt(j), cw = g.measureText(ch).width; g.save(); g.translate(x + cw * sx / 2, y + (rnd(ci) - 0.5) * fs * 0.035); g.rotate((rnd(ci + 9) - 0.5) * 0.045); g.scale(sx * (1 + (rnd(ci + 5) - 0.5) * 0.05), 1 + (rnd(ci + 6) - 0.5) * 0.04); g.fillText(ch, -cw / 2, 0); g.restore(); x += cw * sx; }
      // kulumine: õhukesed kriipsud piki puusüüd ja kuiv pintsel tähe alumises osas
      g.save(); g.globalCompositeOperation = 'destination-out'; var w = q.r[2] - q.r[0], h = q.r[3] - q.r[1];
      for (var d = 0; d < 26; d++) { var k = d + li * 60; g.globalAlpha = 0.25 + 0.6 * rnd(k + 200); g.beginPath(); g.ellipse(q.r[0] + rnd(k + 300) * w, q.r[1] + rnd(k + 400) * h, w * (0.01 + 0.035 * rnd(k + 500)), Math.max(0.4, h * (0.004 + 0.008 * rnd(k + 600))), (rnd(k + 700) - 0.5) * 0.06, 0, 7); g.fill(); }
      g.restore();
    });
  }
  Sling.paintSign = paintSign;
  root.Sling = Sling;
  // moodulite tavaline nimi: AdModules.SlingGame.mount(el, opts) -> { reset, destroy, getState, ... }
  if (root.AdModules || typeof window !== 'undefined') { root.AdModules = root.AdModules || {}; root.AdModules.SlingGame = { mount: mount }; }
})(typeof window !== 'undefined' ? window : globalThis);
