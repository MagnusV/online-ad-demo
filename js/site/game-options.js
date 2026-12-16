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
  function drinks() {
    return [
      ['Roosa hommik', '#f08fae', ['maasikas', 'banaan', 'jogurt', 'pitaya']],
      ['Troopika', '#f9b233', ['mango', 'ananass', 'kookos', 'apelsin']],
      ['Roheline algus', '#9cc65a', ['spinat', 'avokaado', 'sidrun', 'oun', 'munt']],
      ['Mustikaöö', '#8d79c9', ['mustikas', 'kaerahelbed', 'jogurt', 'banaan', 'kookos']],
      ['Päikesepaiste', '#f7cf4d', ['ananass', 'sidrun', 'mango', 'oun', 'banaan']],
      ['Mündikallistus', '#d9557c', ['vaarikas', 'mustikas', 'munt', 'maasikas', 'apelsin', 'oun']]
    ].map(function (d) { return { name: d[0], color: d[1], ingredients: d[2] }; });
  }
  /* Pakid: kaks papikarpi, ülejäänud kliendi värvides. Igal kujul jääb oma toon. */
  function parcels(b) {
    const set = { I: ['#d99b52'], O: ['#a8672c'], T: [b.c1], S: [b.c2], Z: [mix(b.c1, '#ffffff', 0.45)], J: [mix(b.c1, '#000000', 0.4)], L: [mix(b.c2, '#000000', 0.32)] }, out = {};
    Object.keys(set).forEach(function (k) {
      const f = set[k][0], branded = k !== 'I' && k !== 'O';
      out[k] = { fill: f, dark: mix(f, '#000000', 0.28), light: mix(f, '#ffffff', 0.4), tape: branded ? f : '#fef3c7', mark: branded ? Brand.initials() : '', ink: Brand.inkOn(f) };
    });
    return out;
  }

  window.scratchOptions = function (b) {
    return {
      mark: mark(b), ctaText: 'Võta võit', ticketTitle: b.name, coverTitle: 'Kraabi siit', coverPrompt: 'Kraabi hiire või näpuga',
      prizes: [
        { label: '−20%', prize: '−20% ühelt ostult', code: 'KRAABI20', note: 'Kehtib nädala lõpuni poes ja e-poes.', weight: 45 },
        { label: 'Kingitus', prize: 'Kingitus ostuga', code: 'KINGITUS', note: 'Küsi kassast, kui ostad vähemalt 20 € eest.', weight: 35 },
        { label: 'Peaauhind', prize: 'Pilet peaauhinna loosi', code: 'PEAAUHIND', note: 'Loosime välja nädalavahetuse spaas kahele.', weight: 20, isGrandPrize: true }
      ]
    };
  };
  window.gameOptions = function (type, b) {
    return {
      gameType: type, variant: 'overlay16x9', fullWidth: true, closable: false, leaderboard: { enabled: true },
      badgeText: b.name, dataController: b.name + ' (demo)',
      quickOptions: {
        wheel: { segments: wheel(b), mark: mark(b) }, quiz: { finder: FINDER }, timing: { mark: mark(b) }, pump: { mark: mark(b) }, catch: { mark: mark(b), fakes: fakes(b) }
      },
      wheelSegments: wheel(b), scratchOptions: window.scratchOptions(b),
      memoryOptions: { codePrefix: 'MAIUS', title: 'Leia paarid', colors: packColors() },
      twinOptions: { chipText: '🍩 ' + b.name },
      solitaireOptions: { title: 'Kohvipasjanss', codePrefix: 'KOHV', mark: Brand.cardBack() },
      checkersOptions: { title: 'Suhkruvaba kabe', codePrefix: 'KABE' },
      connectOptions: { title: 'Ühenda paarid', codePrefix: 'KINO' },
      drinkbarOptions: { title: 'Joogibaar', orders: drinks(), codePrefix: 'SMUUTI', mark: Brand.uri(Brand.markSvg(120, 120)) },
      parcelTetrisOptions: { title: 'Pakiladu', markSrc: Brand.uri(Brand.markSvg(52, 52)), pieceStyles: parcels(b), frameColor: Brand.vars()['--ad-gm-soft'] + '88' },
      sudokuOptions: { title: 'Sudoku', box: { title: 'Koosta kommikarp', mark: mark(b) },
        candy3d: { atlas: 'assets/mangud/kommid.webp', brand: b.logo
          ? { coat: '#ffffff', mark: '<image href="' + b.logo + '" x="8" y="8" width="68" height="68"/>' }
          : { coat: Brand.stage().accent, mark: '<text x="42" y="42" dy=".36em" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="' + (Brand.initials().length > 1 ? 38 : 50) + '" fill="' + Brand.inkOn(Brand.stage().accent) + '">' + Brand.esc(Brand.initials()) + '</text>' } },
        brandSymbol: { label: b.name, icon: Brand.markSvg(80, 80).replace('<svg ', '<svg class="pm-sdk-sym-svg pm-sdk-sym-svg--mark" aria-hidden="true" ') } },
      bookquoteOptions: { title: 'Vanasõnapusle', codePrefix: 'RAAMAT', rounds: SAYINGS, mark: Brand.cardBack() },
      mergeOptions: { title: 'Palliralli', codePrefix: 'PALL', brand: b.name, names: ['Pingpong', 'Golfipall', 'Tennisepall', 'Käsipall', 'Võimlemispall', 'Jalgpall', 'Võrkpall', 'Korvpall', 'Rannapall', 'Hiigelpall'], gloss: [1, 0, 0, 1, 1, 0, 0, 0, 1, 1], ball: { c1: Brand.stage().bg, c2: b.c2, mark: Brand.uri(Brand.markSvg(240, 240)) } },
      towerOptions: { title: 'Lao torn', codePrefix: 'KORRUS', brand: b.name, color: Brand.stage().bg, ink: '#ffffff', mark: Brand.uri(Brand.markSvg(240, 240)) },
      wordOptions: { title: 'Päeva sõna', codePrefix: 'SONA', brand: b.name },
      blockOptions: { title: 'Täida ruudustik', codePrefix: 'RUUT', brand: b.name },
      bubbleOptions: { title: 'Jäätisevitriin', codePrefix: 'KUUL', brand: b.name },
      book3dOptions: { book: { title: 'Novembriöö', coverTitle: 'NOVEMBRIÖÖ', coverSub: 'lood rehe alt', coverAuthor: 'RAHVAPÄRIMUS', stamp: '★ 24 LK ★', genre: 'Näidisraamat', codePrefix: 'NOVEMBER', ctaText: 'Siia tuleb sinu link', ctaUrl: location.href.split('#')[0] } }
    };
  };
})();
