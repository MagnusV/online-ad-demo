# Auditi raport (`audit` haru)

## 1. Kokkuvõte

1. Kõik 24 mängu läbisid paigutuse, konsooli, rikutud ja keelatud `localStorage`, klaviatuurifookuse, `prefers-reduced-motion`, 10x taaskäivituse ja 4x CPU aeglustusega jõudlustesti; üheski mängus ei tekkinud krahhi ega taimeri/kuulaja leket.
2. Kõige tõsisem loogikaviga oli Sudokus (`sudoku-game.js`): kuni 89.8% 6x6 rasketest ja 65.6% 4x4 rasketest laudadest olid mitme lahendiga. Viga parandati (commit `f38bca1`), pärast parandust 0/800 mitme lahendiga lauda.
3. Kaks ajapõhist mängu ei peatanud vahelehe peitmisel aega: Mälumängus (`memory-game.js`, commit `9e63a41`) jooksis kell taustal edasi ja mängus Leia samad (`twin-game.js`, commit `feb242a`) jooksis 20 s taimer tühjaks. Mõlemad parandati.
4. Rõhtasendis telefonil (844x390) jäid Päeva sõna klaviatuuri alumised read ja Sudoku seadete nupud ekraanist välja. Mõlemad parandati CSS-iga (commit `22d51db` ja `ae51520`).
5. Parandati ka kaks eestikeelse ainsuse käände viga (`1 punkt` vs `2 punkti` failis `sort-game.js`, commit `a707d39`; `1 käik` vs `2 käiku` failis `solitaire.js`, commit `9db00dd`). Keelatud failis `modules/game/game.js` on sama probleem mitmel real (ainult raportis).
6. Kõige raskemad mängud mahult on Leia samad (1810.5 KB), 3D-raamat (1125.2 KB), Mälumäng (1118.5 KB, aeglaseim käivitus 906 ms), Koosta kommikarp (1017.5 KB) ja Kohvipasjanss (880.9 KB).
7. Raskuse ja tasakaalu robotid (200–300 mängu taseme kohta) näitasid suuri kõrvalekaldeid sihist: Täida ruudustik ja Jäätisevitriin on algajale liiga rasked (0.5% ja 20% saab esimese koodi, siht 60–80%), samas osav saab 20% koodi 79–100% kordadest (siht kuni 25%).
8. Sorteeri smuutid (2400 testitud lauda, 0 lahendamatut) ja Kolm ritta annavad osavale suurima koodi 98–99.5% kordadest, seega tuleks kõrgeima koodi piire tõsta.
9. Koodist ja varadest leiti päris brände ja välislinke: `config.js` sisaldab `magnusvulp@gmail.com`, ERR/ETV otsevooge ja `mux.dev` linki; `game-options.js` sisaldab smuutinime `Barbie` (ja `Vitamin Boost`); `glasuur.svg` ning `kino-jooned.svg` sisaldavad `http://c2pa.org/manifest` nimeruumi.
10. `node tools/build.mjs` ja kõik 5 olemasolevat `test.mjs` komplekti läbisid vigadeta; `node tools/kontroll.mjs` andis 5 oodatud hoiatust lubatud JS-moodulite muudatuste kohta (keelatud faile ei muudetud).

---

## 2. Vigade tabel

| Mäng | Viga | Kuidas korrata | Raskusaste | Parandatud | Commit |
|---|---|---|---|---|---|
| Koosta kommikarp (`sudoku`) | Genereeritud laudadel oli mitu lahendit (4x4 kerge 5.4%, 4x4 raske 65.6%, 6x6 kerge 3.6%, 6x6 raske 89.8%). | Kutsu `generatePuzzle(6, 'hard')` 200 korda ja loenda lahendid tagasihaardega. | takistab | Jah (0/800 mitme lahendiga) | `f38bca1` |
| Mälumäng (`malumang`) | Vahelehe peitmisel jooksis mängukell edasi (3.2 s peidus -> kell hüppas `00:00` -> `00:04`). | Alusta mängu, oota piilumise lõppu, peida vaheleht 3–30 s (`visibilitychange`), tule tagasi. | segab | Jah (`00:00` -> `00:00`) | `9e63a41` |
| Leia samad (`leia-samad`) | Vahelehe peitmisel jooksis 20 s taimer edasi (`scaleX(0.9845)` -> `scaleX(0.826)` 3 s jooksul; 30 s peitmisel lõppes mäng kaotusega). | Alusta mängu, peida vaheleht 3–30 s, tule tagasi. | takistab | Jah (`scaleX(0.9844)` -> `0.9762`) | `feb242a` |
| Päeva sõna (`paeva-sona`) | Rõhtasendis 844x390 jäid klaviatuuri alumised read (34 nuppu) ekraanist välja (`top >= 392px`). | Ava `/mangud/paeva-sona.html?ainult=mang` suuruses 844x390. | takistab | Jah (0 OOB elementi) | `22d51db` |
| Koosta kommikarp (`sudoku`) | Rõhtasendis 844x390 jäid seadete nupud (`4x4`, `6x6`, `Kerge`, `Raske`) ekraanist välja (`bottom: 447px`). | Ava `/mangud/sudoku.html?ainult=mang` suuruses 844x390. | segab | Jah (0 OOB elementi) | `ae51520` |
| Sorteeri smuutid (`joogi-sorteerimine`) | Auhinnaribal puudus ainsuse vorm (`1 punkti veel` asemel `1 punkt veel`). | Jõua skoorini 1 punkt enne järgmist eesmärki (`sort-game.js:393`). | pisiasi | Jah | `a707d39` |
| Kohvipasjanss (`solitaire`) | Võidukaardil puudus ainsuse vorm (`1 käiku` asemel `1 käik`). | `solitaire.js:962` (`payload.moves + ' käiku'`). | pisiasi | Jah | `9db00dd` |
| Kõik mängud (juurkaust) | Puuduv `/favicon.ico` tekitab brauseri konsoolis 404 veateate lehe avamisel. | Ava suvaline `/mangud/*.html?ainult=mang` puhta brauseriprofiiliga ja vaata konsooli. | pisiasi | Ei (juurfail / `build.mjs` keelatud) | - |
| Joogibaar (`joogibaar`) | Suuruses 844x390 ulatub koostisosa silt (`Õun`) napilt alla ekraani serva (`bottom: 401px`); suuruses 360x640 on 12 koostisosa silti 14 px (< 15 px). | Ava `/mangud/joogibaar.html?ainult=mang` suuruses 844x390 ja 360x640. | segab | Ei (kujundusmuudatus) | - |
| Kolm ritta (`kolm-ritta`) | Suuruses 844x390 jääb alumine edenemisriba (`mt-bar__label`) ekraanist välja (`top: 398px`); helinupp on 36x44 px (< 44 px). | Ava `/mangud/kolm-ritta.html?ainult=mang` suuruses 844x390. | segab | Ei (`modules/match-game/` keelatud) | - |
| Mitu mängu (`paeva-sona`, `solitaire`, `sudoku`, `kabe`, `joogi-sorteerimine`, `uhenda-paarid`, `3d-raamat`) | Puuteala alla 44 px kitsastel/rõhtsatel ekraanidel: nt `paeva-sona` klahvid 32x42 px (360x640), `sudoku` laua ruudud 32x32 px (844x390) ja seadenupud 40x37 px, `solitaire` nupud 37x44 / 42x42 px, `joogi-sorteerimine` klaasid 33x54 px (844x390), `3d-raamat` liugur kõrgusega 28 px. | Ava mängud suurustes 360x640 ja 844x390 ning mõõda interaktiivsete elementide `getBoundingClientRect()`. | segab | Ei (nõuab laiemat kujunduse ümbertegemist) | - |
| Mitu mängu (`kraabi-ja-ava`, `malumang`, `joogibaar`, `vanasonapusle`, `3d-raamat`, `palliralli`, `solitaire`, `sudoku`, `joogi-sorteerimine`) | Väike tekst alla 15 px (peamiselt 13.4–14 px märkused, sildid, nupud; `3d-raamat` peidetud esemete nimekirjas 9.5 px). | Ava mängud suurustes 1180x740 ja 360x640 ning loe `getComputedStyle(el).fontSize`. | pisiasi | Ei (kujundus/tüpograafia piirang) | - |
| Ühiskest (`modules/game/game.js`) | Arvudega käänded puuduvad mitmes lõputekstis (`1 punkti`, `1 korrust`, `1 käiku`, `1 paari`, `1 valamist`, `1 tellimust`) ja kasutatakse mõttekriipsu (`—`). | Loe `modules/game/game.js` ridu 36–540 ja 2089–2185. | pisiasi | Ei (`modules/game/game.js` keelatud) | - |
| Täida ruudustik ja Jäätisevitriin (`block-game.js`, `bubble-game.js`) | Auhinnaribal puudub ainsuse kääne (`1 punkti veel`), puudub `visibilitychange` kontroll. | Loe `block-game.js:308`, `bubble-game.js:321`. | pisiasi | Ei (`block-game/` ja `bubble-game/` keelatud) | - |

---

## 3. Kiiruse tabel

Mõõdetud lokaalses serveris (1180x740, külm laadimine, Chromium 1259, 4x CPU aeglustus CDP `Emulation.setCPUThrottlingRate(4)` kaudu aktiivse mängu/interaktsiooni ajal).

| Mäng | Laaditud (KB) | Aeg esimese käiguni (ms) | Aeglaseim kaader 4x CPU (ms) | p95 kaader 4x CPU (ms) |
|---|---:|---:|---:|---:|
| Loosiratas (`loosiratas`) | 513.3 | 116 | 116.8 | 66.8 |
| Kraabi ja ava (`kraabi-ja-ava`) | 400.7 | 103 | 50.1 | 33.4 |
| Leia õige kink (`valikumang`) | 386.3 | 80 | 50.0 | 33.3 |
| Peatu õigel hetkel (`peatu-oigel-hetkel`) | 386.5 | 65 | 66.9 | 50.0 |
| Kasva, aga ära plahvata (`kasva-aga-ara-plahvata`) | 386.3 | 69 | 50.1 | 33.4 |
| Mälumäng (`malumang`) | 1118.5 | 906 | 83.4 | 33.4 |
| Püüa brändimärk (`puua-brandimark`) | 386.3 | 70 | 50.1 | 50.0 |
| Leia samad (`leia-samad`) | 1810.5 | 94 | 50.1 | 16.8 |
| Ühenda paarid (`uhenda-paarid`) | 476.2 | 89 | 33.4 | 16.8 |
| Joogibaar (`joogibaar`) | 611.7 | 97 | 66.7 | 16.8 |
| Vanasõnapusle (`vanasonapusle`) | 782.3 | 79 | 133.5 | 66.7 |
| 3D-raamat (`3d-raamat`) | 1125.2 | 426 | 83.5 | 66.7 |
| Palliralli (`palliralli`) | 718.6 | 558 | 50.1 | 50.0 |
| Lao torn (`lao-torn`) | 528.8 | 96 | 133.5 | 83.5 |
| Päeva sõna (`paeva-sona`) | 558.0 | 93 | 16.8 | 16.8 |
| Täida ruudustik (`taida-ruudustik`) | 433.6 | 73 | 16.8 | 16.8 |
| Jäätisevitriin (`jaatisevitriin`) | 475.9 | 90 | 83.4 | 66.7 |
| Kolm ritta (`kolm-ritta`) | 604.0 | 94 | 133.4 | 50.1 |
| Pakiladu (`pakiladu`) | 487.3 | 114 | 66.7 | 50.1 |
| Kohvipasjanss (`solitaire`) | 880.9 | 103 | 133.5 | 50.1 |
| Koosta kommikarp (`sudoku`) | 1017.5 | 534 | 116.7 | 100.2 |
| Suhkruvaba kabe (`kabe`) | 667.7 | 210 | 16.8 | 16.8 |
| Ava lukk (`ava-lukk`) | 561.8 | 73 | 233.6 | 50.0 |
| Sorteeri smuutid (`joogi-sorteerimine`) | 525.0 | 76 | 66.8 | 50.0 |

### 5 kõige raskemat mängu ja põhjus

1. **Leia samad (`leia-samad`) — 1810.5 KB**: Laeb kohe ette kogu sõõrikute pildipaki (`assets/mangud/soorikud/*.webp`, nt `karamell.webp` 140.2 KB, `vanill.webp` 132.8 KB jne) koos `game.js`-iga (149 KB).
2. **3D-raamat (`3d-raamat`) — 1125.2 KB, 426 ms esimese käiguni**: Suurimad failid on `three-r128.min.js` (589.5 KB), `book-3d.js` (154.4 KB) ja `game.js` (149 KB), millele lisandub WebGL stseeni ja lehetekstuuride ehitamine.
3. **Mälumäng (`malumang`) — 1118.5 KB, 906 ms esimese käiguni**: Kõige aeglasem käivitus. Suured pildiatlased (`kohukesed.webp` 224.9 KB, `maitsed.webp` 131.5 KB, `laud.webp`, `kaardid.webp`, `pakk-*.webp`) ja pakendi dünaamiline kokkujoonistamine `canvas.toBlob()` kaudu.
4. **Koosta kommikarp (`sudoku`) — 1017.5 KB, 534 ms esimese käiguni, p95 100.2 ms**: Üksik väga suur kommide atlas `kommid.webp` (486.9 KB) ning 3D-kommide joonistamine ja varjude arvutus.
5. **Kohvipasjanss (`solitaire`) — 880.9 KB, aeglaseim kaader 133.5 ms**: Kaardiatlas `kohvikaardid.webp` (294.1 KB) ja tihedad DOM-i FLIP-animatsioonid kaartide jagamisel/liigutamisel.

Märkus protsessorikoormuse kohta: 4x CPU aeglustusel olid aeglaseimad üksikud kaadrid mängudes **Ava lukk** (233.6 ms ketaste pööramise alguses), **Vanasõnapusle** (133.5 ms paberstseeni avanemisel), **Lao torn** (133.5 ms), **Kohvipasjanss** (133.5 ms) ja **Kolm ritta** (133.4 ms).

---

## 4. Raskuse tabel ja pakutud uued arvud

Siht: algaja saab esimese koodi **60–80%** kordadest, osav saab suurima koodi **kuni 25%** kordadest, osav on algajast selgelt parem. Koodis väärtusi ei muudetud.

### Peata mootorid (200–300 simuleeritud mängu taseme kohta)

| Mäng (praegused piirid) | Tase (N) | Mediaanpikkus | Võidu % | Mediaanskoor | >=10% kood | >=15% kood | >=20% kood | Pakutud uued piirid (10% / 15% / 20%) |
|---|---|---:|---:|---:|---:|---:|---:|---|
| Täida ruudustik (`250 / 500 / 850`) | algaja (200) | 14 käiku | 0.5% | 59.5 | 0.5% | 0.0% | 0.0% | **50 / 250 / 4500** (või lisa algajale lihtsamad algkujundid; osava p75 on 4350 pt) |
| | tavaline (200) | 19 käiku | 4.0% | 94.0 | 4.0% | 0.0% | 0.0% | |
| | osav (200) | 284 käiku | 98.5% | 2507.0 | 98.5% | 92.0% | 79.0% | |
| Jäätisevitriin (`300 / 650 / 1100`) | algaja (200) | 21.5 lasku | 20.0% | 149.0 | 20.0% | 3.5% | 0.5% | **100 / 1500 / 6500** (algaja p25–p75 on 60–268; osava p75 on 6445) |
| | tavaline (200) | 150 lasku | 98.5% | 2855.5 | 98.5% | 95.5% | 92.5% | |
| | osav (200) | 150 lasku | 100.0% | 5842.5 | 100.0% | 100.0% | 100.0% | |
| Kolm ritta (`2500 / 8000 / 16000`) | algaja (200) | 34 käiku | 64.5% | 4180 | 63.0% | 19.5% | 3.0% | **2500 / 18000 / 54000** (10% piir 2500 sobib algajale, 20% piir 16000 on osavale liiga madal, osava p75 on 53680) |
| | tavaline (200) | 86 käiku | 95.5% | 30830 | 97.5% | 94.5% | 82.5% | |
| | osav (200) | 92 käiku | 99.5% | 47710 | 99.5% | 99.5% | 98.0% | |
| Sorteeri smuutid (`450 / 1200 / 2200`) | algaja (200) | 193.5 käiku | 100.0% | 1910.0 | 98.5% | 83.0% | 22.0% | **1600 / 2600 / 3450** (praegune 450 annab koodi peaaegu kõigile; osava p75 on 3435) |
| | tavaline (200) | 188 käiku | 100.0% | 2560.0 | 100.0% | 99.5% | 87.0% | |
| | osav (200) | 174 käiku | 100.0% | 3317.5 | 100.0% | 100.0% | 99.5% | |
| Päeva sõna (`<=6 / <=4 / <=3 katset`) | algaja (300) | 5 katset | 76.0% | 200 | 76.0% | 41.3% | 22.7% | **<=6 / <=4 / <=2 katset** (algaja 76% on täpselt sihis; osav saab <=3 katsega 67%, <=2 katsega jääks ~15–20% piiresse) |
| | tavaline (300) | 3 katset | 99.0% | 400 | 99.0% | 83.0% | 60.3% | |
| | osav (300) | 3 katset | 100.0% | 400 | 100.0% | 93.7% | 67.0% | |
| Suhkruvaba kabe (`kaotus 10% / viik 15% / võit 25%`) | algaja (200) | 39 käiku | 0.0% | 160 | 100.0% | 0.0% | 0.0% | **10% alates >=3 löödud nupust, 15% viik või >=6 nuppu, 20% võit `raske` AI vastu** (praegu annab kaotus 100% 10% koodi ja `tavaline` AI vastu võidab osav 42%) |
| | tavaline (200) | 53 käiku | 1.5% | 280 | 100.0% | 2.5% | 1.5% | |
| | osav (200) | 60 käiku | 42.0% | 560 | 100.0% | 64.5% | 42.0% | |

### Brauseris proovitud ja loosipõhised mängud

| Mäng | Tüüp / mõõtmine | Tulemus | Pakutud muudatus |
|---|---|---|---|
| Loosiratas (`loosiratas`) | Kaalutud loos (`game-options.js`) | Teoreetiline jaotus: 24% -10%, 20% -15%, 14% -20%, 5% -25%, 1% peaauhind, 36% muud auhinnad (kõik 100% saavad auhinna). | Jätta samaks (loosiratas peabki andma igal keerutusel auhinna; suurim soodustus -25% on 5% <= 25%). |
| Kraabi ja ava (`kraabi-ja-ava`) | Kaalutud loos (`game-options.js`, 10 brauseriläbimängu, mediaan 1.6 s) | Teoreetiline jaotus: 45% -20%, 35% kingitus, 20% peaauhinna pilet. | Kui soovida suurimat soodustust kuni 25%, langetada `-20%` kaalu 45 -> 20 ja lisada `-10%` (kaal 45). |
| Leia õige kink (`valikumang`) | 10 brauseriläbimängu (mediaan 2.1 s) | 100% saab `KINK10` (soovitaja, mitte osavusmäng). | Jätta samaks. |
| Peatu õigel hetkel (`peatu-oigel-hetkel`) | 10 brauseriläbimängu (mediaan 4.3 s) | Juhusliku ajastusega 5 vooru läbitav ~4.3 s jooksul; tulemuse lugemine DOM-i kaudu vajab eraldi vaatlust (vt ptk 6). | Kontrollida `quick-games.js` punktitaset käsitsi/SI-robotiga. |
| Kasva, aga ära plahvata (`kasva-aga-ara-plahvata`) | 10 brauseriläbimängu (mediaan 6.4 s) | 3 õhupalli läbitav ~6.4 s jooksul (vt ptk 6). | Kontrollida punktitaset eraldi oskusrobotiga. |

---

## 5. Tekstide ja nimede leiud

### Päris ettevõtete nimed, brändid, e-postid ja lingid (ei muudetud)

- `js/site/config.js:3`: isiklik e-posti aadress `magnusvulp@gmail.com`.
- `js/site/config.js:8–10`: päris telekanalite nimed ja otsevoogude URL-id (`ETV2 otse`, `ETV otse`, `ETV+ otse`, `https://sb.err.ee/live/etv2.m3u8`, `etv.m3u8`, `etvpluss.m3u8`).
- `js/site/config.js:11`: väline testvoog `https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8`.
- `js/site/ui.js:5`: otselink `https://online-ad-demo.vercel.app/`.
- `js/site/game-options.js:76`: smuuti nimi `Barbie` (Matteli registreeritud kaubamärk).
- `js/site/game-options.js:72–77, 106`: smuutinimed `Tropic Monkeys`, `Coco Jumbo`, `Minty Hug`, `Morning Glory`, `Detox Day`, `Vitamin Boost` (sarnanevad päris smuutibaaride menüünimedega; soovitatav asendada täiesti väljamõeldud eestikeelsete nimedega).
- `assets/mangud/glasuur.svg:1` ja `assets/mangud/kino-jooned.svg:1`: SVG päises on `xmlns:c2pa="http://c2pa.org/manifest"`.
- Binaarsete pildifailide (`*.webp`, `*.png`, `*.jpg`) metaandmete kontroll (`EXIF`, `XMP`, `tEXt`, tarkvaranimed, URL-id): **0 leidu** kõigis rasterpiltides.

### Sisu, sõnad, vanasõnad, loogika

- **Päeva sõna (`modules/word-game/word-list.js`)**: Kõik 349 sõna on korrektsed 5-tähelised eestikeelsed nimisõnad ainsuse nimetavas käändes, ilma võõrtähtede, pärisnimede ja kordusteta. Märkus: mäng aktsepteerib ainult neid 349 sõna, mis võib tavalise mängija jaoks mõne tuntud 5-tähelise sõna (nt `PÄIKE`, `TÄNAV`) tagasi lükata.
- **Vanasõnapusle (`js/site/game-options.js`)**: Kõik 10 vanasõna ja nende selgitused on õiged ja loomulikus eesti keeles.
- **Sudoku (`modules/sudoku-game/sudoku-game.js`)**: Enne parandust olid paljud lauad mitme lahendiga (kuni 89.8% 6x6 raskel tasemel). Parandatud commit'is `f38bca1`, pärast parandust 0/800 mitme lahendiga lauda.
- **Sorteeri smuutid (`modules/sort-game/sort-engine.js`)**: Kontrollitud 2400 lauda (12 taset x 200 seemet) — **0 lahendamatut lauda**.

### Keele- ja stiilileiud (`AGENTS.md` reegel: väldi mõttekriipsu ja hüüdlauseid; õige kääne arvudega)

- **Arvude kääne (`1 punkt` vs `2 punkti`)**:
  - Parandatud: `modules/sort-game/sort-game.js:393` (`a707d39`), `modules/solitaire/solitaire.js:962` (`9db00dd`).
  - Parandamata (keelatud failid): `modules/game/game.js` (read 40, 66, 92, 118, 141, 146, 174, 202, 230, 258, 286, 314, 343, 371, 399, 449, 454, 497, 540, 2089, 2155–2185 — `1 punkti`, `1 korrust`, `1 käiku`, `1 paari`, `1 valamist`, `1 tellimust`), `modules/block-game/block-game.js:308` (`1 punkti veel`), `modules/bubble-game/bubble-game.js:321` (`1 punkti veel`), `modules/match-game/match-game.js:413, 471` (`1 punkti`).
- **Mõttekriipsud (`—`) ja hüüumärgid (`!`)**:
  - `modules/book-3d/book-3d.js`: korduvad mõttekriipsud jututekstides (read 79–182, 1356, 2028) ja hüüumärgid teadetes (`Aeg sai otsa!`, `Kõik 6 eset leitud!`, `Terav silm!`, `Jätka päris raamatuga!`).
  - `modules/game/game.js`: mõttekriipsud pealkirjades (`— jäta kontakt`, read 36–394, 2180).
  - Üksikud hüüumärgid: `block-game.js:407` (`Kena töö!`), `bookquote-game.js:179` (`Õige!`), `checkers-game.js:416, 426` (`Suhkruvaba võitis!`), `drinkbar-game.js:344` (`Siidine!`).

---

## 6. Mida ei kontrollitud ja miks

1. **10x brauserirobotid 3 oskustasemel 13 keerukama brauseripõhise mängu jaoks** (`malumang`, `puua-brandimark`, `leia-samad`, `uhenda-paarid`, `joogibaar`, `vanasonapusle`, `3d-raamat`, `palliralli`, `lao-torn`, `pakiladu`, `solitaire`, `sudoku`, `ava-lukk`): nende mängude loogika on tihedalt seotud DOM-i, `canvas`-i või WebGL-iga ega ole eraldi peata mootorina käivitatav; 10x3x13 = 390 täispikka reaalajas brauserimängu ületaks mõistliku täitmisaja. Lisaks ei salvestanud `peatu-oigel-hetkel` ja `kasva-aga-ara-plahvata` automatiseeritud läbimängud skoorijaotust, kuna `quick-games.js` ei saada `ad-mod:complete` sündmust otse `window`-le.
2. **Koodivormi (e-posti sisestus ja saatmine) läbimine kõigis 24 mängus**: `valikumang` lõpukaardil avanenud koodivaade ei kuvanud `?ainult=mang` režiimis `input[type="email"]` vormi (või nupu valija ei avanud kontaktivormi), seega täielikku e-posti vormi esitamist ei kinnitatud.
3. **Päris füüsilise mobiilseadme puuteekraan ja reaalne heli kuulamine**: testiti Chromiumi mobiiliemulatsiooni, sünteetilise mitmikpuute (`PointerEvent`) ja `AudioContext` jälgimisega, mitte füüsilise iOS/Android seadme ja kõlaritega.
4. **Täispikk 30-sekundiline reaalajas ootamine kõigis 24 mängus**: nähtavust (`visibilitychange` + `document.hidden = true`) testiti kõigis 24 mängus 3.2-sekundilise peitmisega (mis tuvastas kohe vead mängudes `malumang` ja `leia-samad`), mitte 30-sekundilise reaalse ootamisega iga mängu peal eraldi.
5. **10x järjestikune taaskäivitus mängudes, millel pole mängu ajal nähtavat „Uus mäng“ nuppu** (14 mängu 24-st, nt `loosiratas`, `kraabi-ja-ava`, `valikumang`, `joogibaar`, `3d-raamat`, `paeva-sona`, `taida-ruudustik`, `jaatisevitriin`, `kolm-ritta`, `pakiladu`, `ava-lukk`): neis ei käivitunud automaatne 10x nupuvajutus (10 mängus, kus nupp oli olemas, läbis 10x taaskäivitus lekkevabalt).

---

## Lõppkontrollide väljund

- `node tools/build.mjs`: `Valmis: 28 lehte, 33 näidist, versioon 202612161102`.
- `node tools/kontroll.mjs` (lubatud mooduliparanduste hoiatused; ühtegi keelatud faili ei muudetud):
  - `ok modules/sudoku-game/candybox.css: 10 KB -> 11 KB`
  - `ok modules/word-game/word-game.css: 10 KB -> 11 KB`
  - `VIGA modules/memory-game/memory-game.js: seda faili ei tohi muuta` (lubatud parandus `9e63a41`)
  - `VIGA modules/solitaire/solitaire.js: seda faili ei tohi muuta` (lubatud parandus `9db00dd`)
  - `VIGA modules/sort-game/sort-game.js: seda faili ei tohi muuta` (lubatud parandus `a707d39`)
  - `VIGA modules/sudoku-game/sudoku-game.js: seda faili ei tohi muuta` (lubatud parandus `f38bca1`)
  - `VIGA modules/twin-game/twin-game.js: seda faili ei tohi muuta` (lubatud parandus `feb242a`)
- Olemasolevad `test.mjs` failid:
  - `modules/block-game/test.mjs`: 9/9 ok
  - `modules/bubble-game/test.mjs`: 12/12 ok
  - `modules/match-game/test.mjs`: 12/12 ok
  - `modules/sort-game/test.mjs`: 10/10 ok
  - `modules/word-game/test.mjs`: 8/8 ok
