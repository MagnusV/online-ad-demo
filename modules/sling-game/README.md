# Angry Kremlins 2

Heategevuslik projekt Ukraina armee toetuseks. Mängu Angry Birds paroodia, selle tegijatega ei ole seotud ja nende pilte ega helisid ei kasutata. Sama märkus on mängu avaekraani all (`#title .info`).

Annetusnupp (`give()` failis `js/sling-shell.js`, avaekraanil ja võidukaartidel) viib otse fondi Come Back Alive lehele, raha mängu kaudu ei liigu. Kontaktiaken ilmub ainult siis, kui `SLING_SHELL.contact` on täidetud.

Eraldi leht: `node tools/leht.mjs` pakib mängu kausta `leht/` (umbes 55 MB, kõik failid alla 25 MiB). Cloudflare Pages: juurkaust `modules/sling-game`, ehituskäsk `node tools/leht.mjs`, väljundkaust `leht`, muutujad `KONTAKT` ja `SITE`. Jagamispilt on `img/jagamine.jpg`.

Teine osa: esimese Angry Kremlinsi tegi Magnus Vulp aastal 2012.

Vanilla JS + Matter.js, ilma bundlerita.

    npm i
    npm start              # http://localhost:8125
                           # ?tase=3 otse kolmandale tasemele, ?intro=0 ilma kaamera introta, ?koik=1 kõik tasemed lahti
    npm test               # robot: tasemed paigal, võidetavad, deterministlikud, oskused
    npm run test:browser   # 1180x740, 390x780, 360x640, konsoolivead
    npm run test:editor    # redaktori suitsutest
    npm run test:flow      # mänguvoog: avaekraan, lukud, paus, võit, järgmine tase
    npm run test:all       # kõik korraga
    npm run measure        # füüsika mõõdikud: lennuaeg, sihtimisjoone täpsus, virnade värin
    npm run perf           # kaadriajad telefonivaates (CPU 1x ja 4x aeglasem)
    npm run world          # maailma füüsika: veeremine, kukkumine, virnad, purunemine
    node tools/variant.mjs '{"debrisSolid":true}'   # andestavus kõigil tasemetel muudetud seadetega
    node tools/shots.mjs 2 '["split","basic","boost"]'   # ühe taseme andestavus teise kuulide järjekorraga

## Failid

- `js/sling-engine.js` mootor: tuum `createGame` (ilma DOM-ita) ja vaade `mount`
- `js/sling-audio.js` helid, seni sünteesitud kohatäitjad
- `js/levels.js` tasemed (ainult andmed)
- `js/sling-robot.js` robot (sama kood käib `npm test`-is ja redaktoris)
- `js/sling-robot-worker.js` robot eraldi lõimes
- `editor.html` + `js/sling-editor.js` tasemeredaktor
- `vendor/matter.min.js` Matter.js 0.20.0 (MIT)

## Tegelased (`characters`)

Tegelastel on olekud. Mootor otsustab oleku, kunst ainult joonistab selle:

| Tegelane | Olekud |
|---|---|
| sihtmärk (`target:basic`, `target:tough`) | `idle` ootab, `scared` kuul lendab tema poole, `hit` sai pihta (0,5 s), `hurt` elusid alla 60%, `ko` kukub (paisub ja kaob tolmupilveks) |
| kuul (`projectile:basic` jne) | `idle` ootab, `aim` sihib (`tension` 0..1), `fly` lendab, `hit` tabas (0,7 s), `dizzy` uimane |

Lisaks saab joonistaja `look`: ühikvektori, kuhu tegelane vaatab (sihtmärgid jälgivad kuuli).
Deformatsioon (squash and stretch) ja pööre on juba tehtud, joonistaja joonistab ainult keskele raadiusega `r`.

Kolm võimalust (`window.SLING_SHELL.characters` või `Sling.mount(el, { characters })`):

    // 1) spriteleht (nt Google Flow kaadritest): iga olek üks rida, kaadrid kõrvuti, size x size
    'target:basic': { sheet: 'img/siga.webp', size: 128, anims: {
      idle: { row: 0, frames: 8, fps: 10 }, scared: { row: 1, frames: 6, fps: 12 },
      hit: { row: 2, frames: 6, fps: 14, loop: false }, ko: { row: 3, frames: 6, fps: 14, loop: false } } }

    // 2) oma joonistus (nt Spine): ctx on tegelase keskel
    'projectile:basic': { draw: function (ctx, info) { /* info.state, info.t, info.tension, info.look, info.hp, info.r */ } }

    // 3) seadeta: sisseehitatud kohatäite nägu, mis näitab samu olekuid

Puuduv olek kasutab `idle` rida. `npm run test:chars` kontrollib olekuid ja mõlemat liidest.

### Animeeritud lehed
Tegelase anim võib olla kaadrijärjestus: `{ row, fps, seq: [0, 0, 3, 1], loop }` (kordus = hoidmine, `loop: false` jääb viimasele). Sihtmärgi olekud: idle, scared, hit, hurt, angry (tabatud, elu üle 60%), smug (lask läks mööda), ko. Kuulil lisaks boost (pärast kiirendust). Puuduv olek langeb tagasi idle (boost: fly) peale. Peskov (foe-1, `art/foes/anim`) ja flamingo (`art/flamingo`) kasutavad seda. Tase 1 näitab Peskovit (`who: 'foe-1'`).

### Maailm ja kaamera
Talvine Moskva (Magnuse 2012 näidise meeleolu): akvarelltaevas valgusringidega, lumehelbed, lillad parallaks-kihid (kauge linn, Kremli müür Spasski torni ja Vassili katedraaliga, lumised kuused), lumi maal ja plokkide ülemisel küljel, jäätunud rohi, kividega mulla ristlõige ja maetud luustik karvamütsiga. Maastik on tume muld lumeservaga. Plokikuju `onion` (sibulkuppel: kitsas alus, lai keskel, terav tipp, kumer füüsika jaoks; puidust kuppel on oranž, ribid ja rist on ainult pilt). Kuplid on tasemetel 7, 10 ja 19, redaktoris eelseade Sibulkuppel.
Ilma `images.background` pildita joonistab vaade maailma koodis: kolm parallaks-kihti (kauge linn kõrghoonetega, Kremli müür tornidega, kased), triivivad pilved, muld ja tuules õõtsuv rohi. Mängu lõpus (võit või kaotus) suumib kaamera välja kogu maailmale koos ragulka ja traktoriga, lõpukaart tuleb 1,7 s pärast.

### Tegelaste tutvustus ja tunnetus
Iga meie tegelane tutvustatakse kaardiga esimesel tasemel, kus ta kuulide reas on (pilt, nimi, oskus), enne uusi ehituselemente. Paus tutvustuse ajal hoiab kaardid alles. Tabamuse paus (hit-stop): vastase kukkumine 5 kaadrit, plahvatus 4, purunemine 2. Viimane vastane kukub aegluubis (0,3x umbes 1 s). Osakesed: killud materjali värvi, tolm, suits, sädemed, flamingo suled. Kaamera tõstab sisu ekraani keskele, vaba kõrgusest 30% läheb maa alla.

### Jõudlus
Taevas tuleb vahemälust (uus ainult suuruse muutudes). Paigalseisev maastik (linnakihid, muld, lumi, luustik) joonistatakse vahemällu, kui kaamera on kaks kaadrit paigal, ja kasutatakse, kuni kaamera liigub; liikudes joonistatakse otse. Lumehelbed, pilved ja rohi joonistuvad igas kaadris. Kaamera jääb lõpuks täpselt seisma. Kui 90 kaadrist üle 54 on aeglased (üle 24 ms), astub joonistuse tihedus alla 2 > 1.6 > 1.25. Kui elus vastane jõuab kaadri servale, liigub kaamera kiiremini järele ja kindel piir hoiab kõik elus vastased igas kaadris pildis (vajadusel suumib välja). Lõuend on läbipaistmatu, taevas on maastikuga samas vahemälus (seistes üks täisekraanipilt), pilved ja lumi joonistuvad peale, lumehelbed ainult maapinnast kõrgemal. 3x ekraaniga telefon alustab tihedusest 1.6. Mõõdetud tools/perf.mjs tase 10, CPU 4x: 13 fps enne, 18 kuni 22 fps pärast (mõõtmine kõigub; selles masinas joonistab protsessor, 88% ajast kulub pikslitele).

### Sujuvus
Sihtmärkide spritelehtedel haihtub eelmine kaader 90 ms jooksul uue peal. Tarretis: pilt joonistatakse 10 ribana, ülaosa (juuksed, müts) jääb liikumisel vedruna järele, alaosa (lõug) loksub. Vähendatud liikumise korral välja lülitatud.

### Vastaste jaotus (tools/roster.mjs)
Igal tasemel 1 kuni 2 nimega tegelast ja 2 kuni 4 sõdurit. Sõdur on oma sihtmärgi tüüp `soldier` (raadius 20 ehk 3/4 tavalisest, elu 3, kukub ühest tabamusest), `who: 'foe-9'`, peakate vahetub riggis. Uus tegelane iga 3 kuni 4 taseme järel: 1 Peskov, 4 Kirill, 7 Gerassimov (kindral, `tough`), 11 Šoigu, 14 Lavrov, 17 Schröder, 21 Seagal. Putin ainult tasemetel 10, 20 ja 26. `node tools/roster.mjs sisend.json väljund.json` jagab uuesti ja paneb puuduvad sõdurid vabale pinnale (tala, platoo või maa). Kui tasemel on nimega tegelane, kelle lehte `characters` seadetes pole, joonistatakse tüübi leht.

### Platood (tools/plateau.mjs)
Maastikuta tasemetel seisavad ehitised lumise mullaplatoo peal (kumer trapets, kõrgus 40 kuni 140, rühmad x järgi). Maastiku tutvustuskaart tuleb ainult hõljuva saare puhul.

### Kontrollid
`node tools/audit.mjs` (füüsika ilma brauserita: gravitatsioon, sihtimisjoon, põrked, elud materjalide ja kuulide kaupa, vastaste tabamused, tasemete stabiilsus, kujude geomeetria, läbitungimine, NaN). `node tools/rig-audit.mjs` (iga vastase kihtanimatsioon 7 olekus: vead, joonistusaeg, pea suurus raadiuse suhtes). Kindral (`tough`): üks tabamus võtab kõige rohkem 55% elust (`maxHit`), seega alati vähemalt 2 tabamust.

### Piltide laadimine
Tegelaste spritelehed laaditakse taseme alguses ainult nendele tegelastele, keda tase kasutab (`preloadLevel`). Kihtanimatsiooniga tegelase (sling-rig.js) vana lehte ei laadita, rig laeb oma pildi ise. Laadimine ootab, kuni rig on kohal. Peskovi vana leht `foe-1-anim.webp` on eemaldatud, `target:foe-1` on `f(1)` nagu teistel.

### Taustalõuend
Taust (taevas, pilved, linnakihid, muld, luustik) on oma lõuendil mängu lõuendi all (z-index). Joonistatakse resolutsiooniga 0.75 kuni 1.25 (dpr x 0.6) ainult kaamera liikudes, seistes iga 4. kaadri järel pilvede pärast. Lumehelbed ja rohi on mängu lõuendil täisresolutsioonis. Osakesi kõige rohkem umbes 220, üle 140 kolmandik uutest. Mõõdetud tase 10, art/foes/rigperf.mjs: CPU 4x kaadri mediaan 83 ms enne, 33 ms pärast; CPU 1x 17 ms (p95 17).

### Kaadri ajastus
Kaadriaja müra ümardatakse sammu pikkuseks (alla 12% kõrvalekalle 0.5, 1, 2 sammust), et ei tekiks vaheldumisi 0 ja 2 füüsikasammu. Kaamera liigub ajapõhiselt (sama 30, 60 ja 120 Hz juures). Tabamuse paus on 2 kaadrit.

### Põrge
Matter summutab väikesed põrked (läve all jääb plokk kohe paigale). Materjali `bounce` annab kukkudes vastu staatilist pinda tagasipõrke osana kukkumiskiirusest, kui kiirus on üle `bounceMin` (4 px/samm). Puit 0.28 ehk umbes 7% kukkumiskõrgusest, teised materjalid ei põrka. Virnad ei vibreeri, sest põrge tekib ainult kukkumisel.

### Peatükid
Neli peatükki (`CHAPTERS` failis sling-shell.js): 1 Kremli müür (1 kuni 7), 2 Punane väljak (8 kuni 13), 3 Kuplite linn (14 kuni 20), 4 Propagandamasin (21 kuni 26). Tasemete valikus päised oma tähtede arvuga, peatüki esimesel tasemel avakaart (kord, localStorage). Tase 9 kannab nime Rippsild.

### Helid
Sünteesitud (WebAudio), failid asendavad võtme kaupa. Igal materjalil oma tabamuse ja purunemise heli, oskustel oma heli (`ability:bonk|split|egg|boost`, `bonk`), sõdur ja Putin kukuvad eri heliga, kindrali medalid kõlisevad.

### Algõpetus
Esimesel tasemel kuni esimese viseteni näitab animeeritud käsi: võta kuulist kinni, tõmba taha ja alla, punktid näitavad lendu, lase lahti. Igal tasemel tuleb käsi tagasi, kui sihtimisel 8 s midagi ei juhtu. `api.tutor(true|false)`.

### Vastased (vaikimisi kestas)

Kuus karikatuuri (`img/foe-1..6.webp`, Magnus Vulpi kunst, lähtepilt ja lõikaja `art/foes/`), igaühel neli olekut: ootel, hirmul, pekstud (`hit` ja `hurt`), KO.
Tasemel saab sihtmärgile anda `who: 'foe-5'`. Kui pole antud, jagab kest (`foeOrder`) need kõrguse järgi: kõrgeim sihtmärk saab `foe-5`, järgmine `foe-6`, siis `foe-3`, `foe-1`, `foe-2`, `foe-4`.

### Kuulide tegelased (vaikimisi kestas)

| Kuul | Tegelane | Roll | Lehe read |
|---|---|---|---|
| heavy | Traktorist | puhas mass, oskust pole | ootel, sihib, lendab, vajub kivisse, võiduirve |
| basic | NAFO | esimesel tabamusel lühike lööklaine (`bonk`: raadius 85, kahju 10, tõuge 4) | ootel, kuri, lendab, lööklaine, rõõmus |
| split | Päevalilleseeme | jaguneb lennul kolmeks | ootel, lendab, praguneb |
| bomb | Bavovna | plahvatab | suitseb, süütab, punane paanika (viitsüüde), plahvatus on efekt `img/fx-blast.webp` |

Lehed `img/char-<kuul>.webp`: üks veerg, iga olek oma rida, kaader 256x256, tegelase ring on 1/1.6 kaadrist (`scale: 1.6`), et efektid mahuksid.
Lähtepilt ja lõikamise skript: `art/characters/` (`cut.py` eemaldab tausta ja lõikab kaadrid).
Oma tegelased saab anda `window.SLING_SHELL.characters` kaudu, siis vaikimisi tegelasi ei kasutata.

## Tutvustused ja satiirikiht

- Kui tasemel on element, mida mängija pole veel näinud (maastik, rahn, lõhkekast, teler, puur, silt, maalitud müür, punker, tellis, okastraat, valjuhääldi, kindral), peatub mäng, element tõstetakse esile ja all on kaart ühe lausega. Nähtud asjad on brauseris (`angry-kremlins:seen`), statistika nullimine nullib ka need. Seade „Uute asjade tutvustus“ lülitab välja.
- Kõnemullid: tabatud vaenlane vabandab („See oli provokatsioon!“), telerid ja valjuhääldi räägivad iga ~4 s. Lõpuaknas on riigitelevisiooni pealkiri, mis tulemust ümber pöörab. Seade „Kõnemullid ja uudised“ lülitab välja.
- Tekstid on kestas (`QUIPS`, `HEADLINES`, `TIPS` failis `js/sling-shell.js`), mootor näitab ainult seda, mis antakse (`opts.quips`, `api.highlight`).

## Ragulka

Vallutatud tankitorn traktori haakes, kett ja torudest keevitatud hark sinikollase teibiga. Maalitud lehed on kaustas `art/sling/src/`, lõikab `art/sling/cut.py` (`img/sling-body`, `-wheel`, `-wheel2`, `-base`, `-fork`, `-arm`). Mootoris `slingPic`, `drawTruck` ja `drawChain`, mõõdud `SBOX`. Traktor popsub tühikäigul ja nõksatab lasu ajal, kett on koodis joonistatud. Mehaanika ei muutu. Ilma piltideta joonistatakse puust harud.

## Ragulka rihm

Kootud nailonlint nagu relvarihm, Ukraina lipu värvides (sinine peal, kollane all), servas õmblusjooned, haru küljes metallaas.
Kumbki pool on 8-lüliline köis (Verlet, 12 kordust): pingul venib sirgeks, lõdvana ripub raskuse all, pärast lasku lööb ette ja lehvib rahuni.
Tasku on laiem topeltlint. Ainult vaade, füüsikat ega tulemusi ei mõjuta.
Tekstuur `img/strap-tex.webp` ja `img/pouch-tex.webp` (skript `art/strap/make-strap.py`): toimne kude, servaääris ja õmblus, pleekinud ja ebemeline taskupoolne ots, sulanud põletusjäljed aukudega, narmad servadest. Pilt venitatakse mööda kõverat (Catmull-Rom). Tasku otstes ripub kaks lahtist niiti.
Lahendaja käib lülid läbi vaheldumisi mõlemast otsast (24 korda), nii et pingul venib lint ühtlaselt. Laskmise hetkel saavad lülid kiiruse, mis kasvab harust tasku poole, nii et lint tõmbub kogu pikkuses kokku.
Koormustest: `node tools/strap-test.mjs` (raputamine, äärmuslik tõmme, nõrk ja täislask, paus, tasemevahetus, väike aken, 6x aeglasem protsessor, rahunemine).

## Gravitatsioon ja täpsus

- Mastaap: umbes 100 px = 1 m (vaenlase pea ~0,5 m). `worldGravity: 0.98` on selles mastaabis päris 9,8 m/s²: 2,8 m kukkumine võtab 0,77 s ja maandub 7,2 m/s (päriselt 0,76 s ja 7,4 m/s).
- Kuul lendab oma raskusega `gravity: 0.7` kuni esimese puuteni (vastujõud igas alamsammus), siis kehtib maailma raskus. Kaar jääb loetavaks, tornid kukuvad õige kiirusega.
- Õhutakistus plokkidel ja vaenlastel `airFriction: 0.001` (Matteri vaikimisi 0.01 aeglustas kukkumist ja ümberkukkumist).
- Sihtimisjoon arvutab sama integraatoriga ja sama raskusega: viga 0 px kogu lennul.
- Seadete gravitatsiooniliugur muudab mõlemat samas suhtes.

## Propaganda ja puurid

- `concrete` (betoon, punker): elu 260, ainult raske kuul (x1,6) ja plahvatus teevad sellele tõsiselt kahju; NAFO x0,5, seeme x0,3, kiirendaja x0,4.
- `brick` (tellis): elu 80, kivi ja puidu vahel, muster tehakse koodis.
- `wire` (okastraat): kuul lendab läbi, kaotab 40% kiirusest ja pöördub 20 kraadi allapoole. Pomm ja seeme lähevad takistamata.
- `speaker` (valjuhääldi): propagandalaine lükkab lendavat kuuli eemale (210 px, tugevam kui teler), kilpi ei anna. Tuleb esimesena maha võtta.
- Sitke sihtmärk (`type: 'tough'`) on kindral: kest annab talle mütsiga karikatuuri ja iga tabamus pudistab medaleid.

- `sign` (papist silt, `text: '...'`): kuul lendab läbi ja kaotab veidi kiirust, esimene puudutus lõhestab, teine viskab pikali. Tekst mahutatakse kahele reale.
- `facade` (maalitud kremlimüür): näeb välja nagu tellis, aga on vineer jalgadel: kaks tabamust ja pikali.
- Mõlemal on kolm pilti `img/sign-0|1|fallen.webp`, `img/facade-0|1|fallen.webp` (lähtepilt ja lõikaja `art/props/`). Pikali pilt jääb 3 sekundiks maha.

- `tv` (teler): ekraan puruneb kergesti (elu 16). Töötav teler saadab kaitselaine: vaenlased 230 px raadiuses saavad 0,55 korda kahju ja lendav kuul saab väikese tõuke telerist eemale. Sihtimisjoon seda ei näita.
- `cage` (puur): kuul lendab läbi, kaotab poole kiirusest (raske kuul vähem) ja teeb puurile kahju. Vaenlased ja plokid puurist läbi ei lähe.

## Pildid (`sprites` index.html-is)

PNG, läbipaistev taust. Kui pilt puudub, joonistab mootor kohatäitja.
`:hurt` versioon on valikuline ja seda näidatakse, kui elusid on alla 60%.

| Võti | Suurus | Märkus |
|---|---|---|
| `projectile:basic` `heavy` `split` `boost` `bomb` | 128x128 | ring, pöörleb, nägu keskele |
| `target:basic` `target:tough` (+ `:hurt`) | 128x128 | ring, pöörleb |
| `block:wood` `glass` `stone` `fixed` (+ `:hurt`) | pikem külg vähemalt 256 | venitatakse ploki mõõtu |
| `background` | 1600x900 | maapind on y = 820 |

## Helid (`SlingAudio.create({ sounds: {...} })`)

.ogg või .mp3. Fail asendab sama võtmega kohatäitja.

`pull` `launch` `ability` `blast` `hit:wood` `hit:glass` `hit:stone` `hit:fixed`
`break:wood` `break:glass` `break:stone` `target:hit` `target:down` `won` `lost`

## Kuulid ja oskused (`Sling.DEFAULTS.projectiles`)

Oskus käivitub lennu ajal puudutusega, iga kuuli puhul ühe korra.

- `split`: jaguneb kolmeks
- `boost` (flamingo, oskus `egg`): muneb, muna kukub otse alla ja plahvatab esimesel puudutusel (raadius 95, kahju 85), tagasilöögist sööstab lind umbes 1,6 korda kiiremini edasi ja üles. Muna ei põrka kuulidega. Muna on praegu koodis joonistatud, kuni tuleb joonistatud kunst (`projectile:egg`).
- `bomb`: plahvatab puudutusest või ise 0,75 s pärast esimest lööki

## Tase

    { name, shots: ['basic', 'bomb'], stars: [p1, p2, p3] (valikuline),
      terrain: [{ pts: [[x, kõrgus], ...] }] (valikuline),
      blocks: [{ x, y, w, h, mat, angle, shape, flip, t }], targets: [{ x, y, type }] }

x = kaugus vasakult (maailm on 1600 lai), y = keskpunkti kõrgus maast.

Valikulised: `water: [[x0, x1]]` (vesi, ainult vaade), `news: { won: [...], lost: [...] }` (selle taseme riigitelevisiooni pealkirjad lõpuaknas).

Elemendid:
- `mat`: wood, glass, stone, fixed (liikumatu), barrel (tünn, väike plahvatus), fuel (kütusetünn, suur plahvatus), tv (teler), cage (puur, vaikimisi raam), sign (papist silt, `text`), facade (maalitud müür), concrete (betoon), brick (tellis), wire (okastraat), speaker (valjuhääldi), tnt (lõhkekast: purunedes plahvatab, raadius 165, ja paneb lähedased kastid ahelas plahvatama).
- `shape`: rect (vaikimisi), tri (kolmnurk, tipp üleval), wedge (kiil, püstkülg vasakul, `flip: true` peegeldab), circle (ratas või rahn, läbimõõt w, veereb), frame (õõnes raam, `t` seina paksus; vaenlase saab panna sisse).
- `terrain`: liikumatud kumerad hulknurgad: künkad, platood, nõlvad, õhus saared. Kõrgus on maast. Nõgusa kuju saab teha mitmest kumerast tükist.
- Killud järgivad kuju: kolmnurgast, rattast ja raamist tulevad ainult kuju sees olevad tükid.
Kontroll: `npm test` peab näitama, et uus tase on võidetav.

## Tasemeredaktor

`npm start` ja ava `localhost:8125/editor.html` (failina avades robot ei käivitu).

1. Vali paremalt ese (post, tala, kuubik, plaat, sihtmärk) ja materjal ning klõpsa väljakule.
2. Lohista paika. R pöörab 15° (Shift+R tagasi), D teeb koopia, Delete kustutab, nooled nihutavad (Shift = 10 px), Ctrl+Z võtab tagasi.
3. Pane paika kuulide järjekord.
4. **Robot** kontrollib eraldi lõimes, kas tase seisab ise püsti, kas see on läbitav ja ega see lähe läbi ka sihtimata. **Mängi** avab taseme kohe proovimiseks.
5. **Kopeeri tase** ja kleebi tulemus faili `js/levels.js` massiivi `LEVELS`. Pärast seda käivita `npm test`.

Punane ala vasakul on ragulka ümbrus, sinna ehitada ei tasu. Täpiline kaar näitab, kui kaugele täistõmbega kuul lendab.
Töö salvestub brauserisse automaatselt.

## Mänguvoog (index.html)

Avaekraan, tasemete valik, mäng, paus, lõpuaken. Järgmine tase avaneb, kui eelmine on läbitud. Tähed salvestuvad brauserisse.
Taseme alguses näitab kaamera korra kindlust (puudutus jätab vahele, reduced motion lülitab välja).
Esimesel tasemel ilmub vihje sihtimise kohta, iga oskusega kuuli puhul esimesel korral selle oskuse vihje.
Klaviatuur: Esc või P paus, R alustab uuesti. Kui vahelehelt lahkud, läheb mäng pausile.

## Füüsika ja mängutunne (`Sling.DEFAULTS`)

- `gravity: 0.7`, `power: 0.125`: täistõmbel 45° lend kestab 2,3 s ja ulatub 1830 px. Kui muudad gravitatsiooni k² korda, muuda jõudu k korda, siis kaugus jääb samaks.
- `substeps: 3`: ilma selleta läks kiirendatud kuul õhukesest seinast läbi umbes pooltel juhtudel (mõõdetud). Kolmega 0/99.
- Kahju = löögi kiirus (normaliseeritud täissammule, alamsammudest sõltumata) * teise keha mass * `damageK` (0.6) - `damageFloor` (4). Löök alla `minImpact` (3) ei tee kahju.
- Elud: sihtmärk 15 ja 35, puit 50, klaas 12 (puruneb 300 px kukkumisest), kivi 135. Materjalidel on oma põrge (`restitution`).
- `rollResist: 0.1`: ringide veeremistakistus. Ilma selleta veeres kuul pärast maandumist 1759 px (üle väljaku), nüüd ~500 px.
- Plahvatus arvestab massi: tõuge ~ mass^-`blastMassExp` (0.5). Kivipost lendab puitpostist umbes 0,25 kuni 0,6 korda vähem.
- Läbimurre (`pierce`): kui kuul purustab klaasi, lendab see edasi 75% kiirusega. Puit ja kivi peatavad kuuli (läbimurdega neist langes andestavus 0%-le).
- Kuulide tugevused (`vs`): `split` klaas 2.5x, puit 0.7x, kivi 0.5x; `boost` puit 2x, kivi 0.6x; `heavy` kivi 2x. `basic` ja `bomb` on kõigi vastu ühesugused. Tasemete kuulid peavad sobima ehitistega.
- Killud: purunenud plokk laguneb (klaas 6 väikest, puit 3 pindu, kivi 4 tükki), killud kaovad `debrisLife` sammu pärast. `debrisSolid: false` tähendab, et killud põrkavad maast, liikumatutest plokkidest ja üksteisest, aga mitte tervetest plokkidest. Tahked killud (true) on realistlikumad, kuid tegid tasemed hapraks (andestavus 8 kuni 46%). Killud ei tee kunagi kahju.
- Tempo: lend lõpeb, kui kuul on millelegi pihta läinud ja peaaegu seisab (`restSpeed`), hiljemalt `afterHitMax` või `flyMax` pärast. Kui kõik sihtmärgid on maas, tuleb võit kohe.
- Kaamera raamib ise: kõik elus vaenlased on alati pildis. Sihtides ka ragulka ja ootajad, lennu ajal kuul (ragulka jääb siis välja). Suum muutub sujuvalt, sõrmega kaamerat ei liigutata. `npm run test:cam` kontrollib iga kaadrit. Püstises telefonis on vaenlased väikesed (12 kuni 16 px), avaekraan soovitab telefoni pöörata.
- Sihtimine käib sõrme liikumise järgi ekraanil: täistõmme = `aimFinger` osa ekraani lühemast küljest (110 kuni 170 px), 1° = 2 kuni 3 px igas suuruses.
- Eelmise viske jälg jääb ekraanile, et järgmist oleks lihtne parandada.
- Tõmme ei lase kuuli maa sisse, muidu ei klapi lend sihtimisjoonega.
- Sihtmärgi ring (Matteris hulknurk) pannakse lameda küljega alla, muidu loksub see alguses paigast.
- Joonistamine interpoleerib kahe füüsikasammu vahel, nii et 90 ja 120 Hz ekraanidel ei ole tõmblemist.

## Andestavus

Robot (`npm test`, redaktori nupp Robot) mõõdab ka andestavust: kui tihti võidab hea mängija, kes kordab roboti plaani väikese käeveaga (±3°, ±8 px). Alla 40% tähendab, et tase on habras ja õnnestub ainult täpse tabamusega. Tavaline põhjus on liikumatu takistus, millelt kuul ettearvamatult põrkab, või kõik sihtmärgid ühes kohas (siis piisab ühest viskest). `npm run feel` näitab kõigi tasemete tempot, andestavust ja vaadet eri ekraanidel.

## Punktid ja tähed

- Vaenlane 5000, plokk materjali järgi (klaas 100, puit 300, kivi 500), iga alles jäänud kuul 5000.
- Kombo: plokid, mis purunevad üksteise järel (1,5 s jooksul), saavad kordaja 1,25, 1,5 ... kuni 2. Vaenlastele kombo ei kehti.
- Tähed: `stars: [1, kaks, kolm]` igal tasemel. `node tools/stars.mjs <tasemed.json>` arvutab need roboti parima tulemuse järgi (75% ja 92%) ja kirjutab `js/levels.js`. Mängu 26 taseme piirid tulevad täpsemast allikast: `tools/tavamangija.mjs` + `tools/tahed.mjs` -> `tools/tahepiirid.mjs` (2 tähte umbes pool võitudest, 3 tähte parim viiendik). Redaktoris pakub robot sama nupuga "Pane tähed".
- Lõpuaken näitab, kust punktid tulid (vaenlased, plokid materjalide kaupa, kombo, alles jäänud kuulid, tähtede piirid).

## Tasemed (26)

| Tase | Õpetab | Kuulid | Robot | Andestavus |
|---|---|---|---|---|
| 1 Värav | sihtimine | basic, basic, basic | 1 vise | 75% |
| 2 Kõrge torn | torni ümberlükkamine | basic, basic, basic | 1 vise | 94% |
| 3 Klaasmaja | split klaasi vastu | split, split, basic | 1 vise | 69% |
| 4 Puukuur | boost puidu vastu | boost, boost, basic, basic | 2 viset | 44% |
| 5 Kivimüür | heavy kivi vastu | heavy, heavy, basic | 2 viset | 19% |
| 6 Pommiauk | pomm | basic, bomb, bomb | 1 vise | 25% |
| 7 Kaks torni | segu | boost, heavy, bomb, basic, basic | 2 viset | 44% |
| 8 Kivilinnus | segu | bomb, boost, bomb, split | 2 viset | 81% |
| 9 Rippsild | segu | split, basic, heavy, boost | 1 vise | 50% |
| 10 Suur kindlus | kõik koos | split, heavy, bomb, boost, heavy, basic | 2 viset | 25% |
| 11 Mägi | maastik, küngas | basic, basic, basic | 1 vise | 44% |
| 12 Lõhkekast | lõhkekast | basic, basic | 1 vise | 94% |
| 13 Rahn | rahn platool, veereb nõlvast alla | basic, heavy, basic | 2 viset | 63% |
| 14 Katused | kolmnurgad ja kiilud | split, boost, basic | 2 viset | 56% |
| 15 Raamid | vaenlased raamides | split, basic, heavy, basic | 2 viset | 63% |
| 16 Saar | õhus saar | bomb, boost, bomb, basic | 2 viset | 50% |
| 17 Ahel | lõhkekastide ahel | basic, bomb, basic, basic | 1 vise | 25% |
| 18 Kaks küngast | segu | heavy, boost, split, basic | 2 viset | 44% |
| 19 Kuplid | segu | split, bomb, heavy | 1 vise | 50% |
| 20 Suur linnus | kõik uued koos | bomb, split, heavy, boost | 1 vise | 63% |
| 21 Teleekraanid | telerite kaitselaine | basic, split, heavy, basic, basic | 2 viset | 88% |
| 22 Puurid | puurid pidurdavad | heavy, basic, boost | 2 viset | 44% |
| 23 Plaanipärane | telerid, punker, puur, lõhkekast | basic, split, bomb, heavy | 2 viset | 31% |
| 24 Punker | betoon, okastraat, kindral | heavy, bomb, basic, heavy, bomb | 4 viset | 31% |
| 25 Kõnepult | valjuhääldi, tellis, okastraat, maalitud müür | heavy, basic, split, bomb, basic | 3 viset | 31% |
| 26 Sild | propagandasild vee kohal, telerid, kindral, oma riigitelevisiooni pealkirjad (`news`), vesi (`water`) | boost, split, bomb, heavy, heavy | 3 viset | mudelmängija 59% |

NAFO lööklaine lisati pärast tabelit, robot arvutas tähed uuesti; robot ja andestavuse veerud on enne lööklainet mõõdetud.

Andestavus on mõõdetud 16 kuni 24 katsega, nii et see kõigub umbes 10 protsendipunkti.

## Seaded (kliendi muudetavad)

Avaekraanil nupp Seaded. Iga muutus läheb lingi osasse `s=` (demo seadete paneeli spetsifikatsiooni kuju `võti~väärtus;võti~väärtus`), nii et nupp "Kopeeri link" annab sama mängu eraldi aadressiga edasi saatmiseks.

| Võti | Mis | Vahemik |
|---|---|---|
| `title`, `subtitle`, `winText` | avaekraani pealkiri ja tekst, võidu tekst | kuni 26, 60, 30 märki |
| `gravity` | gravitatsioon (jõud muutub kaasa, nii et kaugus jääb samaks) | 0.4 kuni 1.2 |
| `damage` | purunemise tugevus | 0.5 kuni 2 |
| `extraShots` | lisakuule igal tasemel | 0 kuni 3 |
| `aim` | sihtimisjoon | pikk, luhike, puudub |
| `allLevels` | kõik tasemed kohe lahti | ei, jah |

Tundmatu võti ja vigane väärtus jäetakse vahele, arvud piiratakse vahemikku, tekst kuvatakse alati tekstina. Skeem on `window.SLING_SETTINGS` (ja `window.GAME_SETTINGS.sling`, kui demo kest selle loob).

## Statistika

Avaekraanil nupp Statistika: tasemeid alustatud, läbitud ja kaotatud, viskeid, oskusi, mänguaeg, tähed ja tabel taseme kaupa. Andmed on selles brauseris (`localStorage`).
Iga sündmus (`start`, `shot`, `ability`, `win`, `loss`) läheb ka lehele, kuhu mäng on paigutatud: `parent.postMessage({ source: 'angry-kremlins', type, data }, '*')` ja `window` sündmus `sling:event`. Nii saab kampaanias statistika saata kliendi analüütikasse.
`npm run test:settings` kontrollib seadeid, linki, turvalisust, statistikat ja sündmusi.

## Plokkide pildid (`img/`, lähtefailid `art/`)

Igal materjalil (klaas, puit, kivi) on viis pilti:
- `<mat>-tex.webp`: korduv tekstuur 256x256, õmblusteta. Mootor täidab sellega iga ploki ükskõik mis mõõdus (256 px = 128 maailma pikslit). Puidu süü on pildil püsti, mootor keerab selle piki ploki pikka külge.
- `<mat>-frame.webp`: 9-slice raam 96x96, servad 12 px, keskosa läbipaistev. Joonistatakse 5 maailma piksli laiusena.
- `<mat>-crack-1/2/3.webp`: praod läbipaistval taustal, näidatakse 75%, 50% ja 25% elu juures.

Pildid on tehtud Blenderis protseduuriliselt: `art/make-textures.py` (käivitub taustal, avatud faili ei puutu):

    blender -b --factory-startup --python art/make-textures.py -- art
    # siis PNG -> webp kausta img/ (nt Pythoni Pillow, quality 86)

Oma pildid: asenda failid kaustas `img/` samade nimede ja mõõtudega. Tekstuurid välja: `SLING_SHELL.materialArt = false`.
Mõõdetud: tekstuurid ei aeglusta (nõrga telefoni simulatsioonis 53 kuni 55 fps nii tekstuuridega kui ilma).

### Killud

Purunenud plokk laguneb kildudeks, mis arvutatakse löögikohast (`fracture()` mootoris):

- Puit murdub risti ja lõheneb piki kiudu, klaas praguneb löögikoha ümber, kivi laguneb tükkideks, telliskivi vuuke mööda.
- Sama ploki ja sama löögi killud on alati samad, seega on tase korratav.
- `cutShards()` lõikab killu pildi ploki enda joonistusest. Eraldi killupilte ei ole. Kaadri kohta lõigatakse kuni kaks plokki.
- Killud jäävad maha rusuks (kuni 34 tükki).

Killud lükkavad plokke (`debrisSolid: true`): iga killukuju muudatuse järel lase täielik `test.mjs` uuesti.

### Droonid, õhutõrje ja medalid

Pildid: `img/drone.webp`, lõikab `art/drone/cut.py` (kirjutab ka ristkülikud plokki `DROON` failis `js/sling-shell.js`).
- **Meie droon** (`g.callAir`, `g.dropAir`, `airStep` mängu tuumas): kord tasemel alates 2. tasemest, pärast esimest lasku. Nupp `#droneH` või `#droneD`, klaviatuuril `d`. Puudutus laseb lasti lahti, muidu kukub see viimasele vastasele. Last on tabelis `CARGO`. Robot drooni ei kasuta, seega on tase läbitav ka ilma.
- **Vineerdroon ja potist õhutõrje** (`skyStep`, `startVin`): vaate kiht. Vineerdroon tuleb alates 8. tasemest pärast teist lasku ja kukub ise alla. Kui kuul seda tabab (`vinHit`), saab 2000 punkti ja vrakk plahvatab seal, kuhu kukub (`g.wreckAt`).
- **Medalid** (`addMedal`): `foe-2` ja `foe-3` saavad iga kaotatud alluva eest medali.

### Testimine lingiga

`?test=1` teeb kõik tasemed lahti ja lisab nupu „Võida“ (klaviatuuril `w`). Ilma selleta pole nuppu näha.

### Avakuva ja finaal

- Avakuva: logo osad (kaks ragulkat, kuppel ja 13 tähte) on atlases `img/logo-osad.webp`, terve logo `img/logo.webp` on samast paigutusest (mõlemad `art/logo/cut.py`). `logoIn()` arvutab liikumise: KREMLINS laotakse müüriks, kuppel tõuseb, ragulkad tulistavad tähed ANGRY, G lööb kupli õhku. Mängib kord lehe avamisel, 3,75 s, nupp „Mängima“ on kasutatav 1,5 sekundist.
- Kahekõned: `DUOS` failis `js/sling-shell.js` ([kes ütleb, kes vastab, lause, vastus]), mootoris `duo()`. Algab iga teise taseme alguses ja ootamise ajal, vastus tuleb siis, kui lause on loetud.
- Reegel: pilti ei peegeldata liikumise ajal ega keerata lamedalt ümber (laius või kõrgus läbi nulli). Suunda muudab kalle või pööre pildi tasapinnas. Valvab `tools/vead-test.mjs`.
- Peatükkide taustad: `bgArt.sets` failis `js/sling-shell.js` (taevas, linn, pilvede tugevus, maapinna toon, tuul), vahetab `setFor()` mootoris. Pildid lõikab `art/bg/peatykid.py` (`python3 peatykid.py src ../../img/bg`).
- Kui kuul on töö teinud ja oodatakse ainult tükkide rahunemist, kerib mäng samu samme kaks korda kiiremini (`ffK`). Vajutus kuuli hüppe ajal jääb meelde (`waitStep`).
- Auditi vigade regressioonitest: `tools/vead-test.mjs`. Ooteaja mõõtmine: `tools/ootaeg.mjs`, tähepiiride võrdlus: `tools/tahed.mjs`.
- Rohelise tausta puhastab kõigil lõikeskriptidel ühine `art/voti.py`. Lõkke leek on arvutatud kaadririda `img/leek.webp` (`art/props3/leek.py`).
- Tasememenüü pildid `img/tasemed*.webp` teeb `tools/pisipildid.mjs` mängust endast. Käivita uuesti, kui tasemeid või nende välimust muudad.
- Õpetuskaardid tulevad brauseris üks kord. Uuesti: paus, „Näita õpetust“ (see tase) või seaded, „Õpetus uuesti“ (kogu mäng).
- Lõbusad tükid: taseme väli `fun` (kuni 4 tükki, `mat`, `x`, `y`, `w`, `h`, `text`, `rocket`). Oma füüsikamaailm (`funStep` mootoris), nii et raskus, punktid ja tähed ei muutu; maailm magab, kuni midagi tabatakse. Piltidega tükid `matr` (avaneb kolm korda), `lumi`, `kohver`, `valik` (valimiskast: sedelid ristiga, 146%), `maja` (Potjomkini maja: esimene löök võtab fassaadi, teine vineeri, mille taga on sõdur) ja `troll` (kolm arvutit, üks ja sama lause) lõikab `art/lobu/cut.py`. Tükki tüki sees märgib `gen`: loendurisse läheb ainult esimene. Naljatekst eseme kohal: `floats` väljaga `fix`. Olemas igal tasemel (2 kuni 4), tasasel maal väljaspool künkaid; kohti valvab `tools/vead-test.mjs`.
- Võidu järel vahelduvad uudisereal aruanne (`REPORTS`), tsenseeritud uudis (`CENSORED`, `[[ ]]` jääb musta joone alla) ja tavaline pealkiri. Tekstid failis `js/sling-shell.js`, tõlked `js/sling-i18n.js`.
- Jutt (`js/sling-jutt.js`): punkri telefon (`koned`, üks kõne taseme kohta, ainult esimesel korral, `#call`), reaktsioonid mängija tegevusele (`reakt`: kolmas katse, kaks möödalasku, viimane kuul, bensiinitünn, hiirega vaatamine, vaikus, uus päev, öö, uusaasta) ja iga vastase oma naljad (`oma`, ka iga kuuli kohta `by:<kuul>`). Iga lause on seal kohe neljas keeles. Lausete järjekord algab juhuslikust kohast ja jätkub järgmisel tasemel. `?kone=1` näitab kõnet ka koos `intro=0`-ga.
- Suur Sõber (`S` failis `js/sling-jutt.js`) helistab tasemetel 12, 18 ja 23 traktoristile (`T`): lubab abi, on kõigi poolel, soovitab rahu. Päris isikut ega riiki ei nimetata. Praegu on tema pilt telefon.
- Nalja ajastus: enne lause viimast osa on paus (`PAUS`, `cutAt`), vastaja mõtleb hetke, viimane ellujääja vaatab enne lauset otse mängijale (`stare`), langenud sõduri pott kukub igal kolmandal tasemel naabrile silmadele (`potDrop`, `drawPot`, `img/pott.webp` lõigatud failist `foe-9-rig.webp`). Pott on ainult pilt, füüsikat ei muuda.
- Hiirega vaatlemine (ainult hiir, laiem aken, sihtimise ajal): ratas suumib, tühjast kohast lohistamine nihutab vaadet, topeltklõps, Esc või 7 s vaikust toob tagasi. Lasta saab ainult ragulkast, haaramisala on hiirega vähemalt 170 px (`slingGrab`).
- Rahn (`shape: 'circle'` plokk): nõlval kogub hoogu (`rollGain`, `rollMax`), tasasel veereb kaua (`rollBlock`), hoos lööb `rollPower` korda tugevamalt ja veereb purustatust läbi (`rollKeep`). Kiirust loe `Body.getVelocity` kaudu: `body.velocity` on alamsammu ühikus.
- Seemned: killud alustavad 30% kiirusega ja jõuavad 14 sammuga täiskiirusele (`dart.k0`, `dart.ramp`), suund ei muutu.
- Avalogo läige: `js/sling-laige.js` (WebGL, ainult läike ajal). Pinnakujud on failis `img/logo-kuju.webp`, teeb `art/logo/kuju.py`. Kui logo tükid muutuvad (`art/logo/cut.py`), käivita pärast seda ka `kuju.py`. Läige algab kohe pärast 2 maandumist, tugevus on `JOUD`.
- Finaal „Luikede järv“: algab ise pärast viimase taseme võitu (`js/sling-finale.js`). Eelrenderdatud film 1920x1080, 60 kaadrit sekundis: `film/finaal.mp4` (28,8 s, ilma tekstita) ja selle järel korduv lõpukaader `film/lopp-<keel>.mp4` (8 s). Jutumullid (`LINES`), helid (`EV`) ja kadreering (`frameAt`) on koodis filmi peal, aeg käib muusika taktides, pauk on taktil 8. Film järgib heli kella (`slave`). Viimasel tasemel hakkab film taustal laadima (`preload`). `.webm` failid on väikesed varukoopiad brauserile, mis H.264 ei mängi, `film/lopp.webp` on pilt juhuks, kui film ei tule. Filmi teeb `art/film/ren.sh`: `tvcap.mjs` salvestab teleripildi, `core.py` ja `film2.py` arvutavad kaadrid piltidest `art/film/src/`, `track.py` annab jutumullide kohad. Vana lõuendifinaal on alles ainult teleripildi tegemiseks (`art/film/ballett.js`).

## Raskuskõver ja tegelaste mõistatused

`node tools/design.mjs <json> <indeksid>` mõõdab robotiga iga taseme vähima visete arvu ja andestavuse ning kontrollib mõistatust: võtmetegelane asendatakse NAFO-ga ja robot proovib uuesti. Mõistatus kehtib, kui ilma võtmetegelaseta robot ei võida, vajab rohkem viskeid või andestavus langeb vähemalt poole võrra.

Võtmetegelased: 3 Klaasmaja (split), 4 Puukuur (flamingo), 5 Kivimüür (raske, vastane kivipunkris), 6 Pommiauk (pomm), 20 Suur linnus, 22 Puurid ja 24 Punker (raske). Eesmärk: 1. peatükis võib piisata ühest viskest, alates 3. peatükist on vaja vähemalt kaks (erand 17 Ahel, mis on ahelreaktsiooni tase).

Varje: kui lööklaine ja sihtmärgi vahel on kivi, telliskivi või betoon, saab sihtmärk vähem kahju ja tõuget (NAFO `bonkVs`, pommil `bombCover`: kivi 0,55, betoon 0,45, telliskivi 0,65). NAFO lööklaine on ka plokkide endi vastu nõrk (`bonkVs`: kivi 0,35, telliskivi 0,45, betoon 0,2, traat 0,3), et kivi ja betoon vajaksid spetsialisti.

## Mängija tagasiside

- HUD: punktide kõrval tähed, kui teise või kolmanda tähe piir on ületatud (esimene täht tuleb võiduga).
- Lõpukaart: kaotusel vihje. Tasemetel, kus võtmetegelane on vajalik (`KEY_HINTS` failis `js/sling-shell.js`), öeldakse, kes aitab. Mujal öeldakse, mitu vastast jäi alles. Võidul alla kolme tähe öeldakse, mitu punkti järgmisest tähest puudu jäi.
- Eelmise viske kaar jääb nõrgemalt näha (oli juba olemas).
- Test: `node tools/endhint-test.mjs`.

## Keeled

Eesti (lähtekeel), inglise, vene ja ukraina. Kõik tõlked on failis `js/sling-i18n.js` kujul `'eesti tekst': ['english', 'русский', 'українська']`. Kest laadib selle ise, eraldi skriptisilti pole vaja. Keel valitakse nii: `?lang=et|en|ru|uk`, siis avaekraanil valitud keel (salvestatakse brauserisse), siis brauseri keel, muu keel annab inglise. Tundmatu tekst jääb eestikeelseks. Testid käivitavad brauseri lokaadiga `et-EE`.

## Jutumullid

Igal vastasel on oma propagandafraasid olukorra järgi (`LINES` failis `js/sling-shell.js`): `start` taseme alguses, `near` kui kuul lendab lähedalt mööda, `hit` tabamusel, `fall` kui vastane kukub ilma tabamuseta, `last` kui ta jääb viimasena. Teleri purunemisel ütleb lähim vastane `TV_DOWN` lause, meie tegelased hüüavad oskuse kasutamisel (`OURS`). Mull hüppab elastselt sisse, hõljub, tekst ilmub täht-tähelt (rig liigutab samal ajal suud), hüüded on sakilise servaga. Fraasid on satiir propagandaklišeedest, mitte päris tsitaadid.

## Püstine ekraan

Kui laius on alla 0,8 kõrgusest, raamib kaamera mängu ajal lähemalt: sihtimisel ragulka ja lähima vastase ümbrus, lennul kuuli ümbrus (520 px). Kogu maailm tuleb ette intros ja lõpus. Kindel piir „kõik vastased pildis“ kehtib ainult laiuti, `cam-test` kontrollib püsti lendavat kuuli. Punktinumbrid ei kata jutumulli ja samas kohas tekkinud numbrid lähevad üksteise kohale.

## CVI

Mängu ühtne visuaalne identiteet on design systemis „Angry Kremlins“ (claude.ai artefakt). Alus on Magnuse võtmepilt (`img/keyart.webp`, logo ja aastaarv pildilt eemaldatud): multikastiil, paks tumepruun kontuur (`--outline`), kõva vari all, kreemjas paber, punane kuni oranž, kuld, suvine põld.

- `css/sling-shell.css` algab tokenitega CSS muutujatena ja lõpeb plokiga „CVI 2: multikastiil“. Uus ekraan kasutab neid muutujaid.
- Kirjad `fonts/`: Lilita One pealkirjadele, esmastele nuppudele ja punktidele (perekond „AK Display“, kirillitsa tuleb Rubik 900-st `unicode-range` järgi), Rubik 500/700/900 kõigele muule.
- `img/logo.webp` avaekraanil, `img/icon.png` vahelehe ikoon.
- Nahad: praegu **talv** (talvine maailm ka avaekraanil). Suvine nahk tuleb hiljem: `?skin=summer` või `SLING_SHELL.skin = 'summer'` paneb `body.skin-summer` ja avaekraanile võtmepildi; suvine maailm on veel tegemata.
- Lõuendil: sihtimisjoon sinikollaste täppidega, mullid kreemjad tumepruuni kontuuriga, lendavad punktid Lilita Ones.

## Boss

Tase 26 lõpeb Putiniga (`type: 'boss'`, `who: 'foe-5'`): raadius 32, elu 26, üks tabamus võtab kõige rohkem 65%, **neli elu** (`lives: 4`). Elu kaotamisel:

- on ta 70 sammu puutumatu (vilgub), pea kohal südamed ja elu riba;
- ütleb oma lause (`LINES['foe-5'].phase1/phase2/phase3`), kaamera rappub, lühike aegluup;
- propaganda ehitab 24 sammu pärast tema kõrvale juurde (`cfg.bossRebuild`): 1. kord teler ja puitsein, 2. kord betoonsein ja valjuhääldi, 3. kord kaks papist fassaadi. Plokid kukuvad oma veerus kõige kõrgema asja peale, maandumine ei lõhu midagi (60 sammu);
- mängija saab kohe ühe kuuli lisaks (1. kord raske, 2. kord pomm, 3. kord NAFO).

Tase lõpeb alles siis, kui ümberehitus on tehtud. Robot kasutab ka lisakuule (järjekord tuleb mängust) ja võidab seitsmendaga, mudelmängija võidab 66%. Test: `node tools/boss-test.mjs`. Uudised lõpus: „president on täiesti terve ja puhkab plaanipäraselt“.

## Sujuvus

Mõõtmine: `art/foes/rigperf.mjs` (390x780, dsf 2, CPU 4x, tase 6, 10, 20) ja `tools/frames.mjs` (aeglased kaadrid ja DPR vahetused).
Tegelik kulu oli lõuendi rasterdamises ja commitis, mitte JS-is, ja see kasvab pikslite arvuga.

- Taustakihid (linn x3, muld, rohi) küpsetatakse taustalõuendi mõõdus (`bakeBg`) ja joonistatakse täisarvulise nihkega 1:1. Murdnihe ja skaleerimine on tarkvaralõuendil umbes 20 korda kallim. Suumi liikudes joonistatakse sama koopia lähima naabriga, suum paigas (4 kaadrit) küpsetatakse uuesti.
- Taevas on taustalõuendi mõõdus. Lumehelbed on üks teekond ja üks täitmine. Pildid (`bmp`) joonistatakse ImageBitmapina.
- DPR langetus (`DPR_STEPS` 2, 1.6, 1.25, 1): 20 kaadri aken, 11 aeglast (> 26 ms) või 5 väga aeglast (> 45 ms) järjest = üks aste alla, ilma kaamerat nihutamata. Aste 1.0 nõuab selgemat aeglust. Kiirel seadmel DPR ei lange.
- Osakesed: ülempiir 160, ekraanist väljas ei joonistata, tihe tolm harvendatakse, kontuurid ära kui osakesi on palju.
- Sammu tsükkel teeb kaadris kuni 3 sammu (varem 5): aeglasel seadmel mäng aeglustub, kaadriaeg ei kasva spiraalina. Füüsika enda (alamsammud) ei muudeta, robot ja tähed jäävad samaks.


## Tasemete uued elemendid
- Tase 10: tünnid (`barrel`), plahvatavad purunedes ja viivad naabrid kaasa.
- Tasemed 15 ja 20: rippuv kivi. Plokil on `hang: { x, y }`, köis kinnitub sellesse punkti, plokk kiigub. Kuuli tabamus annab kivile hoo piki kaart (`hangKick`, `hangMin`, `hangMax`), löök on `hangPower` korda tugevam ja kivi läheb purustatust läbi (`hangKeep`). Köie otsas kivi ise kuulist ei purune.
- Vastane ei veere pildist välja: parema serva lumi pidurdab ta (`edgeSnow`, `edgeX0`, `edgeX1`), boss jääb kuni `bossLeash` ühiku kaugusele oma kohast, sest silla taga maas oleks ta peaaegu tabamatu. `bossBack` (kukub taevast tagasi) on ainult varuks, kui ta maailmast läbi kukub.
- Vastaste märkused sündmuste kohta (`markus` failis `js/sling-jutt.js`): lõhutud lõbus tükk, rippuv kivi, drooni last, lumme kinni jäämine.
- Tase 20: kütusetünn (`fuel`), suur plahvatus.
- Tase 25: rippuv kütusetünn (köie otsas plahvatav pomm).
- Väikesed purunevad detailid (kastid, tünnid) on lisatud tasemetele 7 kuni 26. Kõik tasemed on robotiga läbitavad, tähed arvutatud tools/stars.mjs-iga.

## Sujuvus, maailm
- Klotsid ja lumemütsid on küpsetatud: iga ploki välimus (materjal, mõõt, kuju, kahjustuse aste) joonistatakse üks kord väikesele lõuendile, kaadris on üks `drawImage` pöördega. Teler jääb küpsetamata (animeeritud ekraan), tünn küpsetab ise.
- Kvaliteet kohandub: viimase 30 kaadri keskmine üle 25 ms langetab DPR-i ja osakeste piire, alla 14 ms 90 kaadrit järjest tõstab ühe astme tagasi. Kui tõstetud aste kukub 150 kaadri jooksul uuesti alla, jääb see aste lehe sulgemiseni.
- Mulla muster: täisarvuline nihe, suumi muutudes siluv skaleerimine (mõõdetud kulu 0).
- Füüsika alamsammud jäävad 3 peale: 2 peale viimine säästab ~0,1 ms sammu kohta, aga muudab roboti ja tähepiire.

## Läbimängu kontroll

- `node tools/labimang.mjs 390 610 1 26` mängib kõik tasemed päris puudutustega läbi ja mõõdab kaamerat, ooteaegu, jutumulle ja lõpuakent.
- `node tools/tavamangija.mjs - 12` näitab, kui tihti võidab tavaline mängija (mitte täiuslik robot). Siht: algus üle 60%, hiljem üle 30%.
- `node tools/kaos.mjs 240` teeb suvalisi puudutusi, pööramist, pausi ja tasemevahetust ning otsib kinnijäämisi.
- Kaamera on kriitilise summutusega vedru (`damp` funktsioonis `updateCam`), efektid ja mullid käivad kella, mitte kaadrite järgi (`fxd`).
- Viimase kuuli järel ei kuulutata kaotust enne, kui elusate vastaste ümbrus on paigal (kuni 8 s).

## Äär, lumi ja logo number (24.12)

- Äär ei ole must: iga nupp ja paneel võtab muutujast `--edge` oma tooni tumedama värvi (sinine, punane, kuldne, puit), joon on 2 px ja kirja kontuur 2 kuni 3,5 px. Mustjas `--outline` jääb ainult värvitabelisse.
- Lumi on pilt, mis istub nupu peal (`::before`, `border-image`): `img/lumi-nupp.webp`, väikestel nuppudel `img/lumi-vaike.webp`. Kaardil on hang eraldi element `.cap` kaardi ees, sest kaart kerib ja lõikaks selle maha; mõõdud annab `capFit` failis `js/sling-shell.js`. Arvutab `art/lumi/lumi.py`.
- Logo number 2: `kaks()` failis `art/logo/cut.py`, tükk `two`. Avaloos põrutab see viimasena vastu sõna KREMLINS (`logoIn`, 3,3 kuni 4,65 s).

## Sildid ja finaali lõpp (24.12 õhtul)

- Sildikiri: `Sling.paintSign(g, tekst, laudade kastid, seeme, värv)`. Read jagatakse laudade järgi, iga rida täidab oma laua, laudade vahed ja naelapead jäävad kirja peale. Sildid küpsetatakse uuesti, kui kiri on laaditud. Sama kasutab finaal (`painted`).
- Lumi teleril (`snowCut`, `snowOff`, `lumps`): pragunenud müts, kihi libisemine kalde ja hõõrdumise järgi, serval klompideks, maas pihu ja hanged.
- Lõpupilt: `POSE` (kes kuhu hüppab), `moon`, `plank`/`hung` (laud LÕPP katkise ekraani ees), `room(paremal, all)` jätab kokkuvõtte kaardile ruumi.
- Märgid plaatidel (`MARK`, `marked` mootoris): dünamiidikastil šabloonikiri TNT, tünnil leek. Katkisel olekul lõpeb märk plaadi rebendiga.
- Lõpupildi elu: `knock`/`stomp` (teler koputab, NAFO trambib vait), `wave` (rõõmulaine), `salute` (saluut), `brz` (kaamera). Kordub, kuni mängija lahkub; `prefers-reduced-motion` korral seisab.
- Avalugu: tükid kihis `.lw`, mis algab ekraani keskel; number 2 lükkab selle oma kohale (`SH0`). Lennul on kolm hääbuvat koopiat (`run(..., fly)`), lõpus valgusriba (`.shine`). Kestus 5 s.
