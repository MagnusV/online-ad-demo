# Angry Kremlins (remaster)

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
- `boost`: kiireneb umbes kaks korda
- `bomb`: plahvatab puudutusest või ise 0,75 s pärast esimest lööki

## Tase

    { name, shots: ['basic', 'bomb'], stars: [p1, p2, p3] (valikuline),
      blocks: [{ x, y, w, h, mat, angle }], targets: [{ x, y, type }] }

x = kaugus vasakult (maailm on 1600 lai), y = keskpunkti kõrgus maast.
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
- Killud: purunenud plokk laguneb (klaas 6 väikest, puit 3 pindu, kivi 4 tükki), killud kaovad `debrisLife` sammu pärast. `debrisSolid: false` tähendab, et killud põrkavad maast, liikumatutest plokkidest ja üksteisest, aga mitte tervetest plokkidest. Tahked killud (true) on realistlikumad, kuid tegid tasemed hapraks (andestavus 8 kuni 46%). Killud ei tee kunagi kahju.
- Tempo: lend lõpeb, kui kuul on millelegi pihta läinud ja peaaegu seisab (`restSpeed`), hiljemalt `afterHitMax` või `flyMax` pärast. Kui kõik sihtmärgid on maas, tuleb võit kohe.
- Vaade: kogu tase (ragulkast kaugeima plokini) mahub ekraanile, väikseim suum `minScale`. Püstises telefonis on kõik väike, avaekraan soovitab telefoni pöörata.
- Sihtimine käib sõrme liikumise järgi ekraanil: täistõmme = `aimFinger` osa ekraani lühemast küljest (110 kuni 170 px), 1° = 2 kuni 3 px igas suuruses.
- Eelmise viske jälg jääb ekraanile, et järgmist oleks lihtne parandada.
- Tõmme ei lase kuuli maa sisse, muidu ei klapi lend sihtimisjoonega.
- Sihtmärgi ring (Matteris hulknurk) pannakse lameda küljega alla, muidu loksub see alguses paigast.
- Joonistamine interpoleerib kahe füüsikasammu vahel, nii et 90 ja 120 Hz ekraanidel ei ole tõmblemist.

## Andestavus

Robot (`npm test`, redaktori nupp Robot) mõõdab ka andestavust: kui tihti võidab hea mängija, kes kordab roboti plaani väikese käeveaga (±3°, ±8 px). Alla 40% tähendab, et tase on habras ja õnnestub ainult täpse tabamusega. Tavaline põhjus on liikumatu takistus, millelt kuul ettearvamatult põrkab, või kõik sihtmärgid ühes kohas (siis piisab ühest viskest). `npm run feel` näitab kõigi tasemete tempot, andestavust ja vaadet eri ekraanidel.
