/* Mängude sisu avalikel lehtedel. Siit muudad auhindu, küsimusi ja tooteid. */
(function () {
  'use strict';
  const mix = Brand.mix;

  function wheel(b) {
    const dark = mix(b.c1, '#000000', 0.45), P = [
      ['−25%', '−25% ühelt ostult', 'RATAS25', 5], ['Kingitus', 'Kingitus järgmise ostuga', 'KINGITUS', 10],
      ['−15%', '−15% ühelt ostult', 'RATAS15', 20], ['Loosipilet', 'Lisapilet peaauhinna loosis', 'LOOS2X', 18],
      ['−10%', '−10% kogu valikult', 'RATAS10', 24], ['Tasuta tarne', 'Tasuta tarne järgmisele tellimusele', 'TARNE0', 8],
      ['−20%', '−20% ühelt ostult', 'RATAS20', 14], ['Peaauhind', 'Nädalavahetus spaas kahele', 'SPA', 1]];
    return P.map(function (p, i) {
      const fill = i === 7 ? b.c2 : (i % 2 ? dark : b.c1);
      return { label: p[0], prize: p[1], code: p[2], defaultWeight: p[3], fill: fill, text: Brand.inkOn(fill), isGrandPrize: i === 7 };
    });
  }
  /* Kingiotsija: kellele × mis rõõmu teeb × eelarve = üks konkreetne soovitus. [pilt, nimi, põhjendus] */
  const FINDER = {
    code: 'KINK10',
    steps: [
      { q: 'Kellele kinki otsid?', options: [['🧑‍🤝‍🧑', 'Sõbrale', 'Sõbrale'], ['💛', 'Kallimale', 'Kallimale'], ['👵', 'Vanematele', 'Vanematele'], ['😎', 'Iseendale', 'Iseendale']] },
      { q: 'Mis talle kõige rohkem rõõmu teeb?', options: [['🍫', 'Hea toit'], ['🛋️', 'Kodu ja rahu'], ['👟', 'Liikumine'], ['🎟️', 'Uued elamused']] },
      { q: 'Kui palju tahad kulutada?', options: [['🪙', 'Kuni 20 €'], ['💶', '20–50 €'], ['💎', 'Üle 50 €']] }
    ],
    gifts: [
      [['🍫', 'Käsitöökommide karp', 'Läheb alati jagamisele.'], ['🧀', 'Juustu- ja moosikomplekt', 'Valmis õhtu ühes karbis.'], ['🍽️', 'Õhtusöök kahele', 'Keegi ei pea kokkama.']],
      [['🕯️', 'Lõhnaküünal', 'Toob õhtusse rahu.'], ['🧣', 'Villane pleed', 'Diivan ootab juba.'], ['☕', 'Filtrikohvi komplekt', 'Hommikud lähevad paremaks.']],
      [['🧦', 'Soojad spordisokid', 'Neid pole kunagi liiga palju.'], ['🎒', 'Kerge seljakott', 'Mahub päevamatk ja trenn.'], ['⌚', 'Spordikell', 'Loeb sammud ja magatud tunnid.']],
      [['🎲', 'Seltskonnamäng', 'Esimene mänguõhtu kohe täna.'], ['🎬', 'Kinopiletid kahele', 'Filmi saab ta ise valida.'], ['🎈', 'Kuumaõhupallilend', 'Seda mäletab ta kaua.']]
    ]
  };
  /* Teiste firmade märgid: sama kuju, vale täht. Pool neist on kliendi enda värvis, et peaks päriselt vaatama. */
  function fakes(b) {
    const own = Brand.initials(), L = ['AB', 'RO', 'M', 'TX', 'G', 'PN', 'S', 'EV'].filter(function (x) { return x !== own; });
    return L.map(function (t, i) {
      const c = i % 2 ? Brand.stage().accent : ['#e5484d', '#8b5cf6', '#0d9488', '#f59e0b'][(i / 2) % 4];
      return '<circle cx="42" cy="42" r="40" fill="' + c + '"/><text x="42" y="42" dy=".36em" text-anchor="middle" font-family="Gabarito,Arial,sans-serif" font-weight="800" font-size="34" fill="' + Brand.inkOn(c) + '">' + t + '</text>';
    });
  }
  /* Maiuse pakend kliendi värvides, ilma logota */
  function packColors() {
    const st = Brand.stage();
    return { base: st.bg, light: mix(st.bg, '#ffffff', 0.28), dark: mix(st.bg, '#000000', 0.5), accent: st.accent };
  }
  /* Kliendi märk läbimõõduga 84: logo valgel ruudul või tähed ringis. */
  function mark(b) {
    const c = Brand.stage().accent;
    return b.logo ? '<rect width="84" height="84" rx="18" fill="#fff"/><image href="' + b.logo + '" x="9" y="9" width="66" height="66"/>'
      : '<circle cx="42" cy="42" r="40" fill="' + c + '"/><text x="42" y="42" dy=".36em" text-anchor="middle" font-family="Gabarito,Arial,sans-serif" font-weight="800" font-size="' + (Brand.initials().length > 1 ? 34 : 44) + '" fill="' + Brand.inkOn(c) + '">' + Brand.esc(Brand.initials()) + '</text>';
  }
  /* Vanasõnad: igast voorust loositakse üks. extra = liigsed sõnad, sky = taeva toonid, book = väljamõeldud raamatusoovitus. */
  const SAYINGS = [
    [
      { id: 'soua', bg: 'sild', text: 'Tasa sõuad, kaugele jõuad', means: 'Kes ei kiirusta, peab kauem vastu.', sky: ['#7fbfd0', '#cfe8e6'], book: { title: 'Aerud vees', genre: 'Reisikiri' } },
      { id: 'vaga', bg: 'sild', text: 'Vaga vesi, sügav põhi', means: 'Vaikses inimeses võib palju peidus olla.', sky: ['#8cc7d6', '#d9eee8'], book: { title: 'Põhjata järv', genre: 'Põnevik' } }
    ], [
      { id: 'hirm', bg: 'oo', text: 'Hirmul on suured silmad', extra: ['kõrvad'], means: 'Kartes paistab kõik hullem, kui on.', sky: ['#1b2a52', '#4c6a94'], book: { title: 'Öökulli tund', genre: 'Õudusjutt' } },
      { id: 'hommik', bg: 'hommik', text: 'Hommik on õhtust targem', extra: ['laisem'], means: 'Suur otsus võib öö oodata.', sky: ['#3f5f95', '#f4b99b'], book: { title: 'Enne koitu', genre: 'Romaan' } }
    ], [
      { id: 'oinas', bg: 'aas', text: 'Igal oinal oma mihklipäev', extra: ['lambal'], means: 'Igaühe tund tuleb kord kätte.', sky: ['#e39a5b', '#f8dfae'], book: { title: 'Mihklikuu', genre: 'Külalood' } },
      { id: 'kabi', bg: 'mets', text: 'Käbi ei kuku kännust kaugele', extra: ['pähe'], means: 'Lapsed on oma vanemate nägu.', sky: ['#86c0cf', '#dcecd0'], book: { title: 'Kolm põlve', genre: 'Perelugu' } }
    ], [
      { id: 'mooda', bg: 'omblus', text: 'Üheksa korda mõõda, üks kord lõika', extra: ['arva', 'kümme'], means: 'Kontrolli enne, kui tagasiteed enam pole.', sky: ['#2f6f7d', '#8fc3bd'], book: { title: 'Rätsepa käsi', genre: 'Käsitöö' } },
      { id: 'kula', bg: 'aas', text: 'Kuidas küla koerale, nõnda koer külale', extra: ['kass', 'kassile'], means: 'Sind koheldakse nii, nagu sina teisi.', sky: ['#7db9d2', '#e3eed6'], book: { title: 'Küla koer', genre: 'Lasteraamat' } }
    ], [
      { id: 'auk', bg: 'mets', text: 'Kes teisele auku kaevab, see ise sisse kukub', extra: ['hüppab'], means: 'Kuri plaan tuleb ringiga tagasi.', sky: ['#84b9cc', '#e6ecd2'], book: { title: 'Värske muld', genre: 'Krimilugu' } },
      { id: 'juku', bg: 'kool', text: 'Mida Juku ei õpi, seda Juhan ei tea', extra: ['tahab'], means: 'Mis noorelt õppimata jääb, seda vanana ei oska.', sky: ['#d98f5c', '#f6dcae'], book: { title: 'Tagumine pink', genre: 'Kooliromaan' } }
    ]
  ];
  /* Ühenda vanasõnad (mangud/uhenda-vanasonad): sama mäng mis Ühenda paarid, sisu siit. [algus, lõpp, tähendus]. decoys = väljamõeldud lõpud. */
  const HALVES = [
    { sub: 'Leia igale algusele õige lõpp', pairs: [
      ['Tasa sõuad,', 'kaugele jõuad', 'Kes ei kiirusta, peab kauem vastu.'],
      ['Vaga vesi,', 'sügav põhi', 'Vaikses inimeses võib palju peidus olla.'],
      ['Hommik on', 'õhtust targem', 'Suur otsus võib öö oodata.']
    ] },
    { sub: 'Nüüd on vanasõnu neli', pairs: [
      ['Kuidas küla koerale,', 'nõnda koer külale', 'Sind koheldakse nii, nagu sina teisi.'],
      ['Üheksa korda mõõda,', 'üks kord lõika', 'Kontrolli enne, kui tagasiteed enam pole.'],
      ['Kus suitsu,', 'seal tuld', 'Igal jutul on mingi põhjus.'],
      ['Kes kannatab,', 'see kaua elab', 'Kannatlikkus tasub end ära.']
    ] },
    { sub: 'Kaks lõppu on välja mõeldud. Ära lase end petta', decoys: ['see saab labida endale', 'seda vaatab telefonist'], pairs: [
      ['Kes teisele auku kaevab,', 'see ise sisse kukub', 'Kuri plaan tuleb ringiga tagasi.'],
      ['Mida Juku ei õpi,', 'seda Juhan ei tea', 'Noorelt õppimata asja vanana ei oska.'],
      ['Käbi ei kuku', 'kännust kaugele', 'Lapsed on oma vanemate nägu.'],
      ['Töö kiidab', 'tegijat', 'Hea töö räägib ise enda eest.']
    ] },
    { sub: 'Mida vanasõna tähendab?', pairs: [
      ['Hirmul on suured silmad', 'Kartes paistab kõik hullem'],
      ['Igal oinal oma mihklipäev', 'Igaühe tund tuleb kord kätte'],
      ['Tühi kott ei seisa püsti', 'Söömata ei jaksa tööd teha'],
      ['Kes ees, see mees', 'Kiirem saab parema osa']
    ] },
    { sub: 'Viimane voor. Üks lõpp on liigne', decoys: ['kui tuvi pannil'], pairs: [
      ['Parem varblane peos', 'kui tuvi katusel', 'Väike kindel asi on parem kui suur lubadus.'],
      ['Parem hilja', 'kui mitte kunagi', 'Ka hiline algus on algus.'],
      ['Julge hundi', 'rind on rasvane', 'Kes julgeb, see saab.'],
      ['Rääkimine hõbe,', 'vaikimine kuld', 'Vahel on targem vait olla.'],
      ['Kus viga näed laita,', 'seal tule ja aita', 'Ära ainult kritiseeri, löö käed külge.']
    ] }
  ].map(function (r, n) {
    return { sub: r.sub, decoys: r.decoys, pairs: r.pairs.map(function (p, i) { return { id: 'v' + n + i, leftLabel: p[0], rightLabel: p[1], means: p[2] }; }) };
  });
  const isSayings = /\/uhenda-vanasonad(\.html)?$/.test(location.pathname);
  const CONNECT = isSayings ? {
    title: 'Ühenda vanasõnad', endTitle: 'Vanasõnad on sul selged!', codePrefix: 'TARKUS', textOnly: true, lockRounds: true, rounds: HALVES,
    goals: [{ score: 2600, pct: 15 }, { score: 3100, pct: 20 }],
    statsKey: 'ad_connect_vanasona_stats_v1', leaderboardKey: 'ad_connect_vanasona_lb_v1',
    leaderboardRows: [{ name: 'Kärt V.', score: 3610, timeSec: 68 }, { name: 'Romet K.', score: 3380, timeSec: 82 }, { name: 'Sandra L.', score: 3050, timeSec: 95 }, { name: 'Mihkel A.', score: 2720, timeSec: 110 }, { name: 'Oskar T.', score: 2390, timeSec: 131 }]
  } : { title: 'Ühenda paarid', codePrefix: 'KINO', goals: [{ score: 2600, pct: 15 }, { score: 4200, pct: 25 }] };
  function drinks() {
    return [
      ['Tropic Monkeys', '#e3a646', ['mango', 'ananass', 'banaan', 'sidrun', 'oun']],
      ['Coco Jumbo', '#d98ea6', ['maasikas', 'vaarikas', 'banaan', 'kookospiim', 'oun']],
      ['Minty Hug', '#9c3f63', ['vaarikas', 'mustikas', 'munt', 'banaan', 'oun']],
      ['Morning Glory', '#75679a', ['mustikas', 'kaerahelbed', 'jogurt', 'banaan', 'kaerapiim']],
      ['Roosa unistus', '#d84a9a', ['maasikas', 'banaan', 'apelsinimahl', 'oun', 'kookosjook', 'pitaya']],
      ['Detox Day', '#6b8a26', ['spinat', 'avokaado', 'munt', 'sidrun', 'banaan', 'oun']]
    ].map(function (d) { return { name: d[0], color: d[1], ingredients: d[2] }; });
  }

  /* Kolm ritta: pikkus ja keel. Lingis &skin=luhike (3 taset, muidu 12), &skin=fi või &skin=en, mitu korraga komaga: &skin=luhike,fi.
     Eesti tekstid on moodulites, siin on ainult tõlked. Kliendi oma sõnastuse saab lisada samade võtmetega. */
  const MATCH_LANG = {
    en: {
      title: 'Three in a Row', names: ['Peppermint', 'Chocolate', 'Praline', 'Toffee', 'Orange', 'Pear', 'Liquorice', 'Sour berry'], code: 'CANDY', brand: 'Your brand',
      texts: {
        sound: 'Sound', level: 'Level', moves: 'Moves', points: 'points', best: 'Best', foil: 'Gold paper', kind: 'Type {n}',
        goals: 'Level goals', board: 'Three in a Row game board', pct: '−{n}%',
        toNext: '{n} points to\u00a0{p}', allDone: 'You have the top discount', take: 'Get {p} code',
        code: 'Discount code', noCode: 'Your first code comes at {n} points', copy: 'Copy', copied: 'Copied', copyFail: 'Select the code', shop: 'Use in shop',
        levelDone: 'Level {n} complete', bonus: 'Bonus for moves left: +{n} points', next: 'Next level', claim: 'Get the code',
        lost: 'Out of moves', missing: 'Still needed on level {n}: {list}', extra: '{n} more moves', retry: 'Try again',
        good: 'Well done', over: 'Game over', gotCode: 'You got a code', newBest: 'Your best score, level {n}', bestIs: 'Best {b}, level {n}',
        submit: 'Send me the code', toBoard: 'Leaderboard', resume: 'Keep playing', again: 'Play again',
        shuffled: 'Board shuffled', finale: 'Moves left', tip: 'Make a match on the gold paper to clear it',
        newLagrits: 'New candy: liquorice. Every match gives you an extra move', newHapu: 'New candy: sour berry. Every match gives double points', plusMove: 'Moves +{n}',
        challenge: {
          invite: 'Challenge a friend', copied: 'Link copied', link: 'Challenge link', title: 'Challenge', point: 'point', points: 'points',
          share: 'I got {n} {w}. Your turn.', shareAny: 'Try to beat this score.', intro: 'Your friend got {n} {w}. Your turn.',
          ahead: 'You are ahead of your friend', behind: '{n} {w} behind your friend', tied: 'Level with your friend',
          win: 'You won', loss: 'Your friend won', tie: 'A tie', winLine: 'You won. You {a}, your friend {n} {w}.', lossLine: 'You lost. You {a}, your friend {n} {w}.', tieLine: 'A tie. You both have {n} {w}.'
        }
      },
      form: {
        you: 'You', pt: 'pts', points: 'points', lbTitle: 'Leaderboard', lbReset: 'Reset leaderboard', sendPrize: 'Send me my prize: {p}',
        where: 'You scored {n} points. Where should we send the code?', contact: 'Leave your contact', back: 'Back to the game',
        name: 'Name', nameEg: 'e.g. Mary Berry', email: 'Email address', emailEg: 'mary@example.com',
        consent: 'I agree to the processing of my contact details for taking part in the campaign and receiving my result.',
        marketing: 'I would like to receive offers and the newsletter (optional).', privacy: 'Privacy notice',
        privacyText: 'Data controller: {c}. We collect your name and email only to run the campaign and keep them until it ends (up to 30 days). You can withdraw your consent or ask us to delete your data at any time.',
        send: 'Send', sending: 'Sending…', someone: 'player', sentCode: 'We will send the code {c} to {e}.', sentOk: 'We will send a confirmation to {e}.',
        yourScore: 'Your result is {n}.', thanks: 'Thank you, {n}!', replay: 'Play again', invite: 'Challenge a friend',
        errName: 'Enter your name (2–80 characters).', errEmail: 'Enter a valid email address.', errConsent: 'Tick the consent box to take part.'
      }
    },
    fi: {
      title: 'Kolmen suora', names: ['Piparminttu', 'Suklaa', 'Praliini', 'Toffee', 'Appelsiini', 'Päärynä', 'Lakritsi', 'Kirpeä marja'], code: 'KARKKI', brand: 'Brändisi',
      texts: {
        sound: 'Ääni', level: 'Taso', moves: 'Siirtoja', points: 'pistettä', best: 'Ennätys', foil: 'Kultapaperi', kind: 'Laji {n}',
        goals: 'Tason tavoitteet', board: 'Kolmen suora -pelilauta', pct: '−{n}\u00a0%',
        toNext: 'Vielä {n} pistettä, niin saat\u00a0{p}', allDone: 'Suurin alennus on sinun', take: 'Ota koodi {p}',
        code: 'Alennuskoodi', noCode: 'Ensimmäisen koodin saat {n} pisteellä', copy: 'Kopioi', copied: 'Kopioitu', copyFail: 'Valitse koodi itse', shop: 'Käytä kaupassa',
        levelDone: 'Taso {n} läpäisty', bonus: 'Bonus jäljellä olevista siirroista: +{n} pistettä', next: 'Seuraava taso', claim: 'Ota koodi',
        lost: 'Siirrot loppuivat', missing: 'Tasolta {n} jäi puuttumaan: {list}', extra: '{n} siirtoa lisää', retry: 'Yritä uudelleen',
        good: 'Hienoa', over: 'Peli päättyi', gotCode: 'Sait koodin', newBest: 'Oma ennätyksesi, taso {n}', bestIs: 'Ennätys {b}, taso {n}',
        submit: 'Lähetä koodi minulle', toBoard: 'Tulostaulukko', resume: 'Jatka peliä', again: 'Pelaa uudelleen',
        shuffled: 'Lauta sekoitettiin', finale: 'Siirtoja jäljellä', tip: 'Tee suora kultapaperin päällä, niin paperi katoaa',
        newLagrits: 'Uusi karkki: lakritsi. Jokainen suora antaa yhden siirron lisää', newHapu: 'Uusi karkki: kirpeä marja. Jokainen suora antaa tuplapisteet', plusMove: 'Siirtoja +{n}',
        challenge: {
          invite: 'Haasta kaveri', copied: 'Linkki kopioitu', link: 'Haastelinkki', title: 'Haaste', point: 'piste', points: 'pistettä',
          share: 'Sain {n} {w}. Sinun vuorosi.', shareAny: 'Yritä ylittää tämä tulos.', intro: 'Kaverisi sai {n} {w}. Sinun vuorosi.',
          ahead: 'Olet kaverisi edellä', behind: 'Vielä {n} {w} kaverin tulokseen', tied: 'Tasoissa kaverin kanssa',
          win: 'Voitit', loss: 'Kaverisi voitti', tie: 'Tasapeli', winLine: 'Voitto. Sinä {a}, kaveri {n} {w}.', lossLine: 'Tappio. Sinä {a}, kaveri {n} {w}.', tieLine: 'Tasapeli. Molemmilla {n} {w}.'
        }
      },
      form: {
        you: 'Sinä', pt: 'p', points: 'pistettä', lbTitle: 'Tulostaulukko', lbReset: 'Nollaa tulostaulukko', sendPrize: 'Lähetä voitto minulle: {p}',
        where: 'Sait {n} pistettä. Mihin lähetämme koodin?', contact: 'Jätä yhteystietosi', back: 'Takaisin peliin',
        name: 'Nimi', nameEg: 'esim. Maija Mansikka', email: 'Sähköpostiosoite', emailEg: 'maija@esimerkki.fi',
        consent: 'Suostun yhteystietojeni käsittelyyn kampanjaan osallistumista ja tuloksen lähettämistä varten.',
        marketing: 'Haluan saada tarjouksia ja uutiskirjeen (valinnainen).', privacy: 'Tietosuojaseloste',
        privacyText: 'Rekisterinpitäjä: {c}. Keräämme nimen ja sähköpostiosoitteen vain kampanjan toteuttamista varten ja säilytämme ne kampanjan loppuun (enintään 30 päivää). Voit milloin tahansa peruuttaa suostumuksesi tai pyytää tietojesi poistamista.',
        send: 'Lähetä', sending: 'Lähetetään…', someone: 'pelaaja', sentCode: 'Lähetämme koodin {c} osoitteeseen {e}.', sentOk: 'Lähetämme vahvistuksen osoitteeseen {e}.',
        yourScore: 'Tuloksesi on {n}.', thanks: 'Kiitos, {n}!', replay: 'Pelaa uudelleen', invite: 'Haasta kaveri',
        errName: 'Kirjoita nimesi (2–80 merkkiä).', errEmail: 'Kirjoita toimiva sähköpostiosoite.', errConsent: 'Osallistu merkitsemällä suostumus.'
      }
    }
  };
  function skins() {
    let v = new URLSearchParams(location.search).get('skin');
    if (!v) { try { v = new URLSearchParams(window.top.location.search).get('skin'); } catch (_) {} }
    return String(v || '').split(',');
  }
  const matchLang = function () { return MATCH_LANG[skins().find(function (x) { return MATCH_LANG[x]; })] || null; };
  const matchLong = function () { return skins().indexOf('luhike') === -1; };
  /* Lühikese mängu näidistabel, pika mängu oma on modules/game/game.js failis */
  const MATCH_BOARD = [{ name: 'Kaisa V.', score: 5340 }, { name: 'Mikko A.', score: 4720 }, { name: 'Sandra L.', score: 3610 }, { name: 'Oskar T.', score: 2480 }, { name: 'Anna K.', score: 1250 }];
  function matchOptions(b) {
    const long = matchLong(), l = matchLang();
    return {
      title: l ? l.title : 'Kolm ritta', codePrefix: l ? l.code : 'KOMM', brand: b.name, texts: l ? l.texts : null,
      names: l ? l.names : ['Piparmünt', 'Šokolaad', 'Pralinee', 'Iiris', 'Apelsin', 'Pirn', 'Lagrits', 'Hapu mari'],
      length: long ? 'long' : 'short',
      goals: long
        ? [{ score: 1500, pct: 10 }, { score: 6000, pct: 15 }, { score: 12000, pct: 20 }]
        : [{ score: 800, pct: 10 }, { score: 2500, pct: 15 }, { score: 4500, pct: 20 }]
    };
  }

  window.gameOptions = function (type, b) {
    const lang = type === 'match' ? matchLang() : null;
    if (lang) document.documentElement.lang = lang === MATCH_LANG.fi ? 'fi' : 'en';
    return {
      texts: lang ? lang.form : null,
      gameType: type, variant: 'overlay16x9', fullWidth: true, closable: false, leaderboard: type === 'match' && !matchLong() ? { enabled: true, entries: MATCH_BOARD } : { enabled: true },
      badgeText: lang && !Brand.isCustom() ? lang.brand : b.name, dataController: (lang && !Brand.isCustom() ? lang.brand : b.name) + ' (demo)',
      quickOptions: {
        wheel: { segments: wheel(b), mark: mark(b) }, quiz: { finder: FINDER }, timing: { mark: mark(b) }, pump: { mark: mark(b) }, catch: { mark: mark(b), fakes: fakes(b) }
      },
      wheelSegments: wheel(b),
      pickOptions: { title: 'See või teine' },
      kuulOptions: { title: 'Kolm kuuli', fill: true, subtitle: 'Vali koht, kust kuul kukub. Parim kuul määrab auhinna.', prizes: [
        { min: 0, label: 'Osaleja auhind', prize: '−5% soodustus', code: 'KUUL5', note: 'Kehtib nädala lõpuni poes ja e-poes.' },
        { min: 3, label: 'Tubli tulemus', prize: '−10% soodustus', code: 'KUUL10', note: 'Kehtib nädala lõpuni poes ja e-poes.' },
        { min: 6, label: 'Hea tabamus', prize: '−15% soodustus', code: 'KUUL15', note: 'Kehtib nädala lõpuni poes ja e-poes.' },
        { min: 9, label: 'Peaauhind', prize: '−25% soodustus', code: 'PEAAUHIND', note: 'Täistabamus kõige raskemasse servalahtrisse.' }
      ] },
      echoOptions: { title: 'Mäleahel', prizes: [
        { min: 0, label: 'Tubli algus', prize: '−5% soodustus', code: 'KAJA5', note: 'Kehtib nädala lõpuni poes ja e-poes.' },
        { min: 5, label: 'Hea mälu', prize: '−10% soodustus', code: 'KAJA10', note: 'Viis sammu järjest meeles.' },
        { min: 9, label: 'Terav tähelepanu', prize: '−15% soodustus', code: 'KAJA15', note: 'Üheksa sammu veatult korratud.' },
        { min: 14, label: 'Meisterlik mälu', prize: '−25% soodustus', code: 'PEAAUHIND', note: 'Neliteist sammu tippkiirusel.' }
      ] },
      slideOptions: { title: 'Liugpusle', prizes: [
        { min: 0, label: 'Tubli katse', prize: '−5% soodustus', code: 'LIUGPUSLE5', note: 'Kehtib nädala lõpuni poes ja e-poes.' },
        { min: 180, label: 'Kindel lahendaja', prize: '−10% soodustus', code: 'LIUGPUSLE10', note: 'Lahendasid pusle kuni 180 käiguga.' },
        { min: 130, label: 'Kiire taipaja', prize: '−15% soodustus', code: 'LIUGPUSLE15', note: 'Lahendasid pusle kuni 130 käiguga.' },
        { min: 90, label: 'Puslemeister', prize: '−25% soodustus', code: 'PEAAUHIND', note: 'Lahendasid pusle kuni 90 käiguga.' }
      ] },
      tdOptions: { title: 'Kaitseliin', prizes: [
        { min: 0, label: 'Tubli katse', prize: '−5% soodustus', code: 'TD5', note: 'Kehtib nädala lõpuni poes ja e-poes.' },
        { min: 4, label: 'Kindel kaitsja', prize: '−10% soodustus', code: 'TD10', note: 'Tõrjusid vähemalt neli lainet.' },
        { min: 7, label: 'Kogenud kaitsja', prize: '−15% soodustus', code: 'TD15', note: 'Tõrjusid vähemalt seitse lainet.' },
        { min: 10, label: 'Peakaitsja', prize: '−25% soodustus', code: 'PEAAUHIND', note: 'Kõik kümme lainet tõrjutud.' }
      ] },
      aareOptions: { title: 'Aardejaht', prizes: [
        { min: 0, label: 'Algaja aardekütt', prize: '−5% soodustus', code: 'AARE5', note: 'Kehtib nädala lõpuni poes ja e-poes.' },
        { min: 1, label: 'Tähelepanelik otsija', prize: '−10% soodustus', code: 'AARE10', note: 'Kehtib nädala lõpuni poes ja e-poes.' },
        { min: 2, label: 'Osav aardekütt', prize: '−15% soodustus', code: 'AARE15', note: 'Kehtib nädala lõpuni poes ja e-poes.' },
        { min: 3, label: 'Meisterlik aardekütt', prize: '−25% soodustus ja tasuta tarne', code: 'PEAAUHIND', note: 'Kõik kolm aaret leitud.' }
      ] },
      riskOptions: { title: 'Võta või riski', mark: Brand.uri(Brand.markSvg(160, 160)), deck: { up: 5, down: 4 }, prizes: [
        { label: '−5%', prize: '−5% ühelt ostult', code: 'RISK5', note: 'Kehtib nädala lõpuni poes ja e-poes.' },
        { label: '−10%', prize: '−10% ühelt ostult', code: 'RISK10', note: 'Kehtib nädala lõpuni poes ja e-poes.' },
        { label: '−20%', prize: '−20% ühelt ostult', code: 'RISK20', note: 'Kehtib nädala lõpuni poes ja e-poes.' },
        { label: 'Peaauhind', prize: 'Pilet peaauhinna loosi', code: 'PEAAUHIND', note: 'Loosime välja nädalavahetuse spaas kahele.', isGrandPrize: true }
      ] },
      memoryOptions: { codePrefix: 'MAIUS', title: 'Leia paarid', colors: packColors() },
      twinOptions: { chipText: '🍩 ' + b.name },
      solitaireOptions: { title: 'Kohvipasjanss', codePrefix: 'KOHV', mark: Brand.cardBack() },
      checkersOptions: { title: 'Suhkruvaba kabe', codePrefix: 'KABE' },
      connectOptions: CONNECT,
      drinkbarOptions: { title: 'Joogibaar', orders: drinks(), codePrefix: 'SMUUTI', mark: Brand.uri(Brand.markSvg(120, 120)) },
      lockmazeOptions: { title: 'Ava lukk', codePrefix: 'LUKK', mark: Brand.uri(Brand.markSvg(160, 160)) },
      drinksortOptions: { title: 'Sorteeri smuutid', codePrefix: 'SEGU', goals: [{ score: 900, pct: 10 }, { score: 2000, pct: 15 }, { score: 2900, pct: 20 }], flavors: [0, 5, 1, 3, 4, 2].map(function (i) { const d = drinks()[i]; return { name: d.name, color: d.color }; }).concat([{ name: 'Vitamin Boost', color: '#ea6f1c' }]) },
      parcelTetrisOptions: { title: 'Pakiladu', brand: b.name, mark: Brand.initials(), logo: b.logo || '', markUri: Brand.uri(Brand.markSvg(240, 240)), body: Brand.stage().bg, colors: { a: b.c1, b: b.c2 }, ink: { a: Brand.inkOn(b.c1), b: Brand.inkOn(b.c2) }, codePrefix: 'PAKK' },
      sudokuOptions: { title: 'Sudoku', box: { title: 'Koosta kommikarp', mark: mark(b) },
        candy3d: { atlas: 'assets/mangud/kommid.webp', brand: b.logo
          ? { coat: '#ffffff', mark: '<image href="' + b.logo + '" x="8" y="8" width="68" height="68"/>' }
          : { coat: Brand.stage().accent, mark: '<text x="42" y="42" dy=".36em" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="' + (Brand.initials().length > 1 ? 38 : 50) + '" fill="' + Brand.inkOn(Brand.stage().accent) + '">' + Brand.esc(Brand.initials()) + '</text>' } },
        brandSymbol: { label: b.name, icon: Brand.markSvg(80, 80).replace('<svg ', '<svg class="pm-sdk-sym-svg pm-sdk-sym-svg--mark" aria-hidden="true" ') } },
      bookquoteOptions: { title: 'Vanasõnapusle', codePrefix: 'RAAMAT', rounds: SAYINGS, mark: Brand.cardBack() },
      mergeOptions: { title: 'Palliralli', codePrefix: 'PALL', brand: b.name, names: ['Pingpong', 'Golfipall', 'Tennisepall', 'Käsipall', 'Võimlemispall', 'Jalgpall', 'Võrkpall', 'Korvpall', 'Rannapall', 'Hiigelpall'], gloss: [1, 0, 0, 1, 1, 0, 0, 0, 1, 1], ball: { c1: Brand.stage().bg, c2: b.c2, mark: Brand.uri(Brand.markSvg(240, 240)) } },
      towerOptions: { title: 'Lao torn', codePrefix: 'KORRUS', brand: b.name, color: Brand.stage().bg, ink: '#ffffff', mark: Brand.uri(Brand.markSvg(240, 240)) },
      wordOptions: { title: 'Päeva sõna', codePrefix: 'SONA', brand: b.name },
      blockOptions: { title: 'Täida ruudustik', codePrefix: 'RUUT', brand: b.name, goals: [{ score: 250, pct: 10 }, { score: 900, pct: 15 }, { score: 2200, pct: 20 }] },
      matchOptions: matchOptions(b),
      bubbleOptions: { title: 'Jäätisevitriin', codePrefix: 'KUUL', brand: b.name, goals: [{ score: 100, pct: 10 }, { score: 400, pct: 15 }, { score: 1000, pct: 20 }] },
      book3dOptions: { book: { title: 'Novembriöö', coverTitle: 'NOVEMBRIÖÖ', coverSub: 'lood rehe alt', coverAuthor: 'RAHVAPÄRIMUS', stamp: '★ 24 LK ★', genre: 'Näidisraamat', codePrefix: 'NOVEMBER', ctaText: 'Siia tuleb sinu link', ctaUrl: location.href.split('#')[0] } }
    };
  };
})();
