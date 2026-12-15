// Näidiste nimekiri. Uus mäng: lisa rida siia ja käivita `node tools/build.mjs`.
// mod = kaust modules/ all (null: mäng on modules/game sees). brand = kogu kujundus järgib kliendi värve.
export const GAMES = [
  { slug: 'loosiratas', id: 'wheel', name: 'Loosiratas', brand: true, short: 'Üks keerutus, kaheksa auhinda. Võidu tõenäosused paned paika sina.', time: 'alla minuti', fit: 'poe avamine, sooduskampaania, messiboks', sees: 'auhinnad, tõenäosused, üks keerutus päevas' },
  { slug: 'kraabi-ja-ava', id: 'scratch', mod: 'scratch-game', name: 'Kraabi ja ava', brand: true, short: 'Digitaalne kraabipilet, mille alt tuleb päris sooduskood.', time: 'alla minuti', fit: 'kupongikampaania, uudiskiri, e-poe bänner', sees: 'auhinnad, koodid, pileti tekst' },
  { slug: 'valikumang', id: 'quiz', name: 'Valikumäng', brand: true, short: 'Kolm kiiret küsimust, mis ütlevad sulle, keda sa kõnetad.', time: 'alla minuti', fit: 'tootesoovitaja, küsitlus, loos', sees: 'küsimused, vastused, punktid' },
  { slug: 'peatu-oigel-hetkel', id: 'timing', name: 'Peatu õigel hetkel', brand: true, short: 'Marker liigub, sina peatad. Kolm vooru, iga kord kiiremini.', time: 'umbes minut', fit: 'sport, autod, kiirtoit', sees: 'kiirus, voorude arv, auhinnad tulemuse järgi' },
  { slug: 'kasva-aga-ara-plahvata', id: 'pump', name: 'Kasva, aga ära plahvata', brand: true, short: 'Hoia nuppu all, kogu punkte ja lase lahti enne pauku.', time: 'umbes minut', fit: 'noorem sihtrühm, joogid, meelelahutus', sees: 'risk, voorude arv, auhinnad tulemuse järgi' },
  { slug: 'malumang', id: 'memory', mod: 'memory-game', name: 'Mälumäng', brand: true, short: 'Kaartide tagaküljel sinu logo, esiküljel sinu tooted.', time: '1–2 minutit', fit: 'tootesari, uued maitsed, lastekampaania', sees: 'tootepildid, paaride arv, kaardi tagakülg' },
  { slug: 'puua-brandimark', id: 'catch', mod: 'catch-game', name: 'Püüa brändimärk', brand: true, short: 'Viisteist sekundit topse. Kliki ainult neid, mille peal on õige märk.', time: '15 sekundit', fit: 'uus logo, kohvik, joogid', sees: 'ese, märgid, kestus' },
  { slug: 'leia-samad', id: 'twin', mod: 'twin-game', name: 'Leia samad', short: 'Kaks sõõrikut kõrvuti. Samad või erinevad?', time: '20 sekundit', fit: 'pagar, kosmeetika, mood', sees: 'toote välimus, kestus, raskus' },
  { slug: 'uhenda-paarid', id: 'connect', endCard: true, mod: 'connect-game', name: 'Ühenda paarid', short: 'Tõmba joon kahe sobiva asja vahele. Siin on teemaks kino.', time: '2–3 minutit', fit: 'kino, üritused, tootekoolitus', sees: 'paarid, tasemete arv, teema' },
  { slug: 'joogibaar', id: 'drinkbar', brand: true, endCard: true, mod: 'drinkbar-game', name: 'Joogibaar', short: 'Pane tellimus kokku õigetest koostisosadest.', time: '2–3 minutit', fit: 'smuutid, kohvik, pitsa, kokteilid', sees: 'retseptid, koostisosad, pildid' },
  { slug: 'vanasonapusle', id: 'bookquote', mod: 'bookquote-game', name: 'Vanasõnapusle', short: 'Lohista sõnad õigesse järjekorda. Sobib ka pealkirjade ja loosungitega.', time: '1–2 minutit', fit: 'raamatupood, meedia, kultuur', sees: 'laused, aeg, soovitused iga vastuse järel' },
  { slug: '3d-raamat', id: 'book-3d', wide: true, mod: 'book-3d', three: true, name: '3D-raamat', short: 'Lappa päris raamatut ja otsi lehtedelt kuut peidetud eset.', time: '3–5 minutit', fit: 'raamat, kataloog, muuseum', sees: 'kaas, 24 lehekülge, peidetud esemed' },
  { slug: 'pakiladu', id: 'parceltetris', brand: true, mod: 'parcel-tetris', name: 'Pakiladu', short: 'Lao langevad pakid nii tihedalt, et ridadesse auku ei jää.', time: 'kuni ladu on täis', fit: 'pakiautomaat, kuller, e-pood', sees: 'pakkide välimus, tempo, edetabel' },
  { slug: 'solitaire', id: 'solitaire', wide: true, mod: 'solitaire', name: 'Solitaire', short: 'Klassikaline kaardimäng kohviubade ja saiakestega.', time: '5–10 minutit', fit: 'meediamaja, kohvik, täiskasvanud mängija', sees: 'mastid, pildikaardid, laua taust' },
  { slug: 'sudoku', id: 'sudoku', brand: true, endCard: true, mod: 'sudoku-game', name: 'Sudoku', short: 'Numbrite asemel sinu tooted. Väike ja suur laud.', time: '3–8 minutit', fit: 'kommid, meediamaja, uudiskiri', sees: 'tootepildid, laua suurus, raskus' },
  { slug: 'kabe', id: 'checkers', wide: true, mod: 'checkers-game', name: '3D-kabe', short: 'Kabe arvuti või sõbra vastu, nuppudeks sinu tooted.', time: '5–10 minutit', fit: 'toode versus konkurent, piimatooted', sees: 'nuppude kuju, laua suurus, vastane' },
  { slug: 'luku-labürint', id: 'lockmaze', brand: true, endCard: true, mod: 'lockmaze-game', name: 'Luku labürint', short: 'Keera nooled õigeks ja juhata võti lukuni.', time: '1–3 minutit', fit: 'kindlustus, turvafirma, pank', sees: 'võti ja lukk, laua suurus, takistused' },
  { slug: 'joogi-sorteerimine', id: 'drinksort', brand: true, endCard: true, mod: 'drinksort-game', name: 'Joogi sorteerimine', short: 'Vala sama maitse ühte pudelisse.', time: '1–3 minutit', fit: 'joogid, värvid, kosmeetika', sees: 'maitsed, pudeli kuju, raskus' }
];
for (const g of GAMES) g.slug = g.slug.normalize('NFD').replace(/[̀-ͯ]/g, '');

// s = aadress, o = variandid (väärtus, silt)
const VF = { fit: 'saated, otseülekanded, videouudised', sees: 'tekst, pilt, kestus, asukoht' };
export const VIDEOS = [
  { s: 'preroll', n: 'Pre-roll', t: 'Täisekraanil reklaam enne videot. Viie sekundi pärast saab selle vahele jätta.', time: '5, 10 või 15 sekundit', o: [['10s', '10 s'], ['5s', '5 s'], ['15s', '15 s']], ...VF },
  { s: 'squeeze', n: 'Squeezeback', t: 'Video tõmbub kokku ja annab reklaamile ruumi. Saade jookseb edasi.', time: '10 sekundit', o: [['bottom-up', 'All'], ['right-left', 'Paremal'], ['corner-tl', 'Nurgas']], ...VF },
  { s: 'riba', n: 'Üla- ja alariba', t: 'Kitsas riba libiseb servast sisse ja kaob ise.', time: '10 sekundit', o: [['bottom', 'All'], ['top', 'Ülal']], ...VF },
  { s: 'kuljeriba', n: 'Küljeriba', t: 'Püstine paneel, kus vaataja lappab tooteid ise.', time: '10 sekundit', o: [['right', 'Paremal'], ['left', 'Vasakul'], ['right-narrow', 'Kitsas']], ...VF },
  { s: 'promobug', n: 'Promobug', t: 'Väike sooduskoodi silt pildi nurgas.', time: '10 sekundit', o: [['br', 'Tavaline'], ['br-ext', 'Laienev']], ...VF },
  { s: 'ostetav', n: 'Ostetav video', t: 'Vajuta klappidel, mantlil või kellal.', time: 'kogu video', o: [['all', 'Punktid'], ['extended', 'Tooteriba']], ...VF }
];
const BF = { t: 'Pööra maja, vali tubade arv ja näe kohe hinda.', fit: 'uusarendused, kinnisvarabürood', sees: 'maja, korterid, hinnad, tekst', time: 'vaataja oma tempos' };
export const BANNERS = [
  { s: 'banner-pystine', n: 'Püstine bänner', z: [300, 600], ...BF },
  { s: 'banner-lai', n: 'Lai bänner', z: [970, 250], ...BF },
  { s: 'banner-ruut', n: 'Ruut', z: [300, 250], ...BF }
];
