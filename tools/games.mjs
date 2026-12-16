// Näidiste nimekiri. Uus mäng: lisa rida siia ja käivita `node tools/build.mjs`.
// mod = kaust modules/ all (null: mäng on modules/game sees). brand = kogu kujundus järgib kliendi värve.
export const GAMES = [
  { slug: 'loosiratas', id: 'wheel', mod: 'quick-games', name: 'Loosiratas', brand: true, short: 'Üks keerutus, kaheksa auhinda. Võidu tõenäosused paned paika sina.', time: 'alla minuti', fit: 'poe avamine, sooduskampaania, messiboks', sees: 'auhinnad, tõenäosused, üks keerutus päevas' },
  { slug: 'kraabi-ja-ava', id: 'scratch', card: true, mod: 'scratch-game', name: 'Kraabi ja ava', brand: true, short: 'Digitaalne kraabipilet, mille alt tuleb päris sooduskood.', time: 'alla minuti', fit: 'kupongikampaania, uudiskiri, e-poe bänner', sees: 'auhinnad, koodid, pileti tekst' },
  { slug: 'valikumang', id: 'quiz', mod: 'quick-games', name: 'Leia õige kink', brand: true, short: 'Kolm küsimust ja valmis kingisoovitus. Sina näed, mida kliendid otsivad.', time: 'alla minuti', fit: 'e-pood, kinkekaardid, tootesoovitaja', sees: 'küsimused, vastused, soovitused' },
  { slug: 'peatu-oigel-hetkel', id: 'timing', mod: 'quick-games', name: 'Peatu õigel hetkel', brand: true, short: 'Täpp jookseb ringi, sina peatad. Viis vooru, iga kord raskem.', time: 'umbes minut', fit: 'sport, autod, kiirtoit', sees: 'kiirus, voorude arv, auhinnad tulemuse järgi' },
  { slug: 'kasva-aga-ara-plahvata', id: 'pump', mod: 'quick-games', name: 'Kasva, aga ära plahvata', brand: true, short: 'Puhu õhupall suureks ja lase lahti enne pauku. Kolm palli.', time: 'umbes minut', fit: 'noorem sihtrühm, joogid, meelelahutus', sees: 'risk, voorude arv, auhinnad tulemuse järgi' },
  { slug: 'malumang', id: 'memory', mod: 'memory-game', extraCss: 'modules/memory-game/kohuke.css', name: 'Mälumäng', brand: true, short: 'Pakendid vahetavad kohti, kohuke otsib oma maitset ja üks paar on kullast.', time: '1–2 minutit', fit: 'kohukesed, maiustused, uued maitsed', sees: 'tootepildid, maitsed, paaride arv, pakendi värvid' },
  { slug: 'puua-brandimark', id: 'catch', mod: 'quick-games', name: 'Püüa brändimärk', brand: true, short: 'Topsid kukuvad. Püüa ainult need, mille peal on sinu märk.', time: '20 sekundit', fit: 'uus logo, kohvik, joogid', sees: 'ese, märgid, kestus' },
  { slug: 'leia-samad', id: 'twin', card: true, mod: 'twin-game', extraCss: 'modules/twin-game/pagar.css', name: 'Leia samad', short: 'Kaks sõõrikut. Samad või erinevad? Mida kaugemale jõuad, seda sarnasemad need on.', time: '20 sekundit', fit: 'pagar, kosmeetika, mood', sees: 'toote välimus, kestus, raskus' },
  { slug: 'uhenda-paarid', id: 'connect', endCard: true, mod: 'connect-game', extraCss: 'modules/connect-game/kino.css', name: 'Ühenda paarid', short: 'Tõmba joon kahe kokku kuuluva asja vahele. Popkornist filmiklassikani.', time: '2–3 minutit', fit: 'kino, üritused', sees: 'paarid, tasemete arv, teema' },
  { slug: 'joogibaar', id: 'drinkbar', brand: true, endCard: true, mod: 'drinkbar-game', name: 'Joogibaar', short: 'Pane tellimus kokku õigetest koostisosadest.', time: '2–3 minutit', fit: 'smuutibaar, kohvik, kokteilid', sees: 'retseptid, koostisosad, pildid' },
  { slug: 'vanasonapusle', id: 'bookquote', wide: true, mod: 'bookquote-game', name: 'Vanasõnapusle', short: 'Lao vanasõna kokku ja raamatust tõuseb püsti paberstseen. Sobib ka pealkirjade ja tsitaatidega.', time: '2–3 minutit', fit: 'raamatupood, kirjastus', sees: 'laused, stseenid, raamatud riiulil' },
  { slug: '3d-raamat', id: 'book-3d', wide: true, mod: 'book-3d', three: true, name: '3D-raamat', short: 'Lappa päris raamatut ja otsi lehtedelt kuut peidetud eset.', time: '3–5 minutit', fit: 'raamat, kataloog, muuseum', sees: 'kaas, 24 lehekülge, peidetud esemed' },
  { slug: 'palliralli', id: 'merge', brand: true, wide: true, mod: 'merge-game', name: 'Palliralli', short: 'Kaks ühesugust palli kokku ja neist saab suurem. Kas jõuad oma logoga hiigelpallini?', time: '2–5 minutit', fit: 'spordipood, spordiklubi, kommid, pagar', sees: '10 eset, koodide piirid, viimase eseme logo' },
  { slug: 'lao-torn', id: 'tower', brand: true, wide: true, mod: 'tower-game', name: 'Lao torn', short: 'Kraana kõigutab, sina lased õigel hetkel lahti. Üle serva jäänud osa murdub ära.', time: '1–2 minutit', fit: 'uusarendus, ehitaja, burger, tort', sees: 'korruse välimus, auhinnad korruste järgi, tempo' },
  { slug: 'paeva-sona', id: 'word', brand: true, wide: true, extra: ['modules/word-game/word-engine.js', 'modules/word-game/word-list.js'], mod: 'word-game', name: 'Päeva sõna', short: 'Üks viietäheline sõna päevas, kuus katset. Homme ootab uus.', time: '2–4 minutit', fit: 'meediamaja, uudiskiri, raamatupood', sees: 'sõnade nimekiri, koodid katsete järgi, võiduseeria' },
  { slug: 'taida-ruudustik', id: 'block', brand: true, wide: true, extra: 'modules/block-game/block-engine.js', mod: 'block-game', name: 'Täida ruudustik', short: 'Pane glasuurplaadid seina. Täis rida tuleb lahti ja annab punkte.', time: '2–6 minutit', fit: 'plaadipood, ehituspood, sisustus', sees: 'plaatide mustrid, punktieesmärgid, sooduskoodid' },
  { slug: 'pakiladu', id: 'parceltetris', brand: true, mod: 'parcel-tetris', name: 'Pakiladu', short: 'Lao langevad pakid nii tihedalt, et ridadesse auku ei jää.', time: 'kuni ladu on täis', fit: 'kullerfirma, pakiautomaat, e-pood', sees: 'pakkide välimus, tempo, edetabel' },
  { slug: 'solitaire', id: 'solitaire', wide: true, mod: 'solitaire', name: 'Kohvipasjanss', short: 'Kohv käib saiakese peale. Neli masti, neli templit kliendikaardil.', time: '3–10 minutit', fit: 'kohvipood, kohvik, pagariäri', sees: 'mastid, 12 toodet pildikaartidel, kaardi selg' },
  { slug: 'sudoku', id: 'sudoku', extra: 'modules/sudoku-game/candy3d.js', extraCss: 'modules/sudoku-game/candybox.css', brand: true, endCard: true, mod: 'sudoku-game', name: 'Koosta kommikarp', short: 'Sudoku šokolaadikommidega. Kui kõik on õiges pesas, läheb karbile kaas peale.', time: '3–8 minutit', fit: 'kommitootja, meediamaja, uudiskiri', sees: 'tootepildid, laua suurus, raskus' },
  { slug: 'kabe', id: 'checkers', extra: 'modules/checkers-game/checkers-engine.js', wide: true, mod: 'checkers-game', name: 'Suhkruvaba kabe', short: 'Jogurtitopsid löövad suhkru laualt. Mängi arvuti või sõbraga.', time: '3–10 minutit', fit: 'suhkruvaba jogurt, piimatooted, toode versus konkurent', sees: 'toode nupuna, laud, vastase tugevus' },
  { slug: 'ava-lukk', id: 'lockmaze', brand: true, endCard: true, mod: 'lockmaze-game', name: 'Ava lukk', short: 'Keera luku kettad kohakuti, kuni riiv alla vajub. Kolm lukku, iga järgmine kavalam.', time: '1–3 minutit', fit: 'lukufirma, turvafirma, kindlustus', sees: 'lukkude arv, ketaste arv, kuju ja värv' },
  { slug: 'joogi-sorteerimine', id: 'drinksort', brand: true, endCard: true, mod: 'drinksort-game', name: 'Sorteeri smuutid', short: 'Vala sama maitse ühte topsi. Valmis tops saab kaane ja kõrre.', time: '1–3 minutit', fit: 'smuutibaar, kohvik, joogid', sees: 'maitsed, topsi kuju, raskus' }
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
const BF = { o: [['ule', 'Ülekandel'], ['leht', 'Eraldi']], t: 'Pööra maja, vali tubade arv ja näe kohe hinda.', fit: 'uusarendused, kinnisvarabürood', sees: 'maja, korterid, hinnad, tekst', time: 'vaataja oma tempos' };
export const BANNERS = [
  { s: 'banner-pystine', n: 'Püstine bänner', z: [300, 600], ...BF },
  { s: 'banner-lai', n: 'Lai bänner', z: [970, 250], ...BF },
  { s: 'banner-ruut', n: 'Ruut', z: [300, 250], ...BF }
];
