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
  // Kohuke: glasuuritud pulk, mille lõikest paistab kohupiim ja täidis.
  function kohuke(fill, glaze, stripe) {
    return '<svg viewBox="0 0 160 92" aria-hidden="true"><ellipse cx="80" cy="83" rx="66" ry="6" fill="#000" opacity=".14"/>' +
      '<path d="M22 24h92c14 0 20 8 20 22v10c0 14-6 22-20 22H22C12 78 8 70 8 60V42c0-10 4-18 14-18z" fill="' + glaze + '"/>' +
      '<path d="M22 24h92c8 0 14 3 17 9H12c2-6 5-9 10-9z" fill="#fff" opacity=".22"/>' +
      '<path d="M28 25l10 52M50 25l10 52M72 25l10 52" stroke="' + stripe + '" stroke-width="4" stroke-linecap="round" opacity=".9"/>' +
      '<rect x="102" y="20" width="48" height="62" rx="17" fill="' + glaze + '"/><rect x="107" y="25" width="38" height="52" rx="13" fill="#fffaf0"/>' +
      '<ellipse cx="126" cy="51" rx="11" ry="15" fill="' + fill + '"/><ellipse cx="122" cy="45" rx="3" ry="5" fill="#fff" opacity=".45"/></svg>';
  }
  function flavors() {
    return [['vanilli', 'Vanilli', '#f6cf57', '#4a2512', '#f6cf57', '#fff3c9'], ['vaarikas', 'Vaarika', '#e0295f', '#4a2512', '#ff8fb0', '#ffdbe5'], ['mustikas', 'Mustika', '#4b3fb5', '#f5ead6', '#7c72e0', '#dedcff'], ['mango', 'Mango', '#ff9820', '#f5ead6', '#ffb552', '#ffe4bd'], ['kakao', 'Kakao', '#6b3518', '#2d140a', '#a8693f', '#ecd9c8']]
      .map(function (f) { return { id: f[0], label: f[1], icon: kohuke(f[2], f[3], f[4]), sub: 'kohuke', accent: f[2], bg: f[5] }; });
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
  /* Kliendi märk läbimõõduga 84: logo valgel ruudul või tähed ringis. */
  function mark(b) {
    const c = Brand.stage().accent;
    return b.logo ? '<rect width="84" height="84" rx="18" fill="#fff"/><image href="' + b.logo + '" x="9" y="9" width="66" height="66"/>'
      : '<circle cx="42" cy="42" r="40" fill="' + c + '"/><text x="42" y="42" dy=".36em" text-anchor="middle" font-family="Gabarito,Arial,sans-serif" font-weight="800" font-size="' + (Brand.initials().length > 1 ? 34 : 44) + '" fill="' + Brand.inkOn(c) + '">' + Brand.esc(Brand.initials()) + '</text>';
  }
  function say(id, text, rec, bg) { return { id: id, words: text.split(' '), bookTitle: 'Eesti vanasõna', author: 'rahvaluule', rec: rec, price: '', coverBg: bg, coverAccent: '#f5d08a', url: '' }; }
  const SAYINGS = [
    { round: 1, level: 'Väga lihtne', timeLimit: 24, items: [say('a1', 'Aeg parandab haavad', 'Mure läheb ajaga kergemaks.', '#6b2323'), say('a2', 'Harjutamine teeb meistriks', 'Oskus tuleb kordamisega.', '#264653')] },
    { round: 2, level: 'Lihtne', timeLimit: 26, items: [say('b1', 'Enne mõtle, siis ütle', 'Läbi mõeldud sõna ei tule tagasi võtta.', '#1e3a2f'), say('b2', 'Hommik on õhtust targem', 'Suur otsus võib öö oodata.', '#2c4a52')] },
    { round: 3, level: 'Keskmine', timeLimit: 28, items: [say('c1', 'Käbi ei kuku kännust kaugele', 'Lapsed on vanemate nägu.', '#5c2c16'), say('c2', 'Tühi kott ei seisa püsti', 'Tühja kõhuga tööd ei tee.', '#1b3b6f')] },
    { round: 4, level: 'Keerukam', timeLimit: 30, items: [say('d1', 'Üheksa korda mõõda, üks kord lõika', 'Kontrolli enne, kui tagasiteed pole.', '#4a2c2a'), say('d2', 'Kuidas küla koerale, nõnda koer külale', 'Sind koheldakse nii, nagu sina teisi.', '#27294d')] },
    { round: 5, level: 'Meistritase', timeLimit: 30, items: [say('e1', 'Kes teisele auku kaevab, see ise sisse kukub', 'Kurja plaan tuleb tagasi.', '#3b1c1a'), say('e2', 'Mida Juku ei õpi, seda Juhan ei tea', 'Noorelt õpitu jääb kogu eluks.', '#1c2541')] }
  ];
  /* Tops kliendi logoga: joogi värv tuleb retseptist, kleebis brändist. */
  function cup(top, bottom) {
    const mark = Brand.markSvg(76, 76).replace('<svg ', '<svg x="72" y="156" ');
    return Brand.uri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="' + top + '"/><stop offset="1" stop-color="' + bottom + '"/></linearGradient></defs>' +
      '<ellipse cx="110" cy="286" rx="62" ry="8" opacity=".14"/><path d="M118 8 106 96" stroke="#1e293b" stroke-width="9" stroke-linecap="round"/><path d="M52 92a58 46 0 0 1 116 0z" fill="#fff" opacity=".6" stroke="#cbd5e1" stroke-width="3"/>' +
      '<path d="M50 104h120l-14 168a12 12 0 0 1-12 11H76a12 12 0 0 1-12-11z" fill="#fff" opacity=".7"/><path d="M54 122h112l-13 148a9 9 0 0 1-9 8H76a9 9 0 0 1-9-8z" fill="url(#g)"/><path d="M66 134h12l9 130H78z" fill="#fff" opacity=".35"/><rect x="42" y="90" width="136" height="16" rx="8" fill="#fff" stroke="#cbd5e1" stroke-width="3"/>' + mark + '</svg>');
  }
  function drinks() {
    return [
      ['Roosa hommik', '#f472b6', '#db2777', ['maasikas', 'banaan', 'apelsinimahl', 'oun', 'kookosjook', 'pitaya']],
      ['Troopika', '#fbbf24', '#f97316', ['mango', 'ananass', 'banaan', 'kookospiim', 'oun']],
      ['Päikesepaiste', '#fde047', '#eab308', ['mango', 'ananass', 'banaan', 'sidrun', 'oun']],
      ['Roheline algus', '#86c95b', '#3f8f2f', ['spinat', 'avokaado', 'munt', 'sidrun', 'banaan', 'oun']],
      ['Mustikaöö', '#a78bfa', '#5b43b5', ['mustikas', 'kaerahelbed', 'kreeka_jogurt', 'banaan', 'kaerapiim']],
      ['Mündikallistus', '#e0527a', '#8f1239', ['vaarikas', 'mustikas', 'munt', 'banaan', 'oun']]
    ].map(function (d, i) { return { id: i + 1, name: d[0], accent: d[2], image: cup(d[1], d[2]), refUrl: '', ingredients: d[3] }; });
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
      memoryOptions: { codePrefix: 'KOHUKE', title: 'Leia paarid', hint: 'Leia kaks sama maitset', flavors: flavors(b), cardCoverSrc: Brand.cardBack() },
      twinOptions: { chipText: '🍩 ' + b.name },
      connectOptions: { title: 'Ühenda paarid', codePrefix: 'KINO' },
      drinkbarOptions: { orders: drinks(), logoUrl: null, codePrefix: 'SMUUTI' },
      parcelTetrisOptions: { title: 'Pakiladu', markSrc: Brand.uri(Brand.markSvg(52, 52)), pieceStyles: parcels(b), frameColor: Brand.vars()['--ad-gm-soft'] + '88' },
      sudokuOptions: { title: 'Sudoku', box: { title: 'Koosta kommikarp', mark: mark(b) },
        candy3d: { atlas: 'assets/mangud/kommid.webp', brand: b.logo
          ? { coat: '#ffffff', mark: '<image href="' + b.logo + '" x="8" y="8" width="68" height="68"/>' }
          : { coat: Brand.stage().accent, mark: '<text x="42" y="42" dy=".36em" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="' + (Brand.initials().length > 1 ? 38 : 50) + '" fill="' + Brand.inkOn(Brand.stage().accent) + '">' + Brand.esc(Brand.initials()) + '</text>' } },
        brandSymbol: { label: b.name, icon: Brand.markSvg(80, 80).replace('<svg ', '<svg class="pm-sdk-sym-svg pm-sdk-sym-svg--mark" aria-hidden="true" ') } },
      bookquoteOptions: { title: 'Vanasõnapusle', roundBanks: SAYINGS, storeName: b.name === SITE.defaultBrand.name ? '' : b.name },
      book3dOptions: { book: { title: 'Novembriöö', coverTitle: 'NOVEMBRIÖÖ', coverSub: 'lood rehe alt', coverAuthor: 'RAHVAPÄRIMUS', stamp: '★ 24 LK ★', genre: 'Näidisraamat', codePrefix: 'NOVEMBER', ctaText: 'Siia tuleb sinu link', ctaUrl: location.href.split('#')[0] } }
    };
  };
})();
