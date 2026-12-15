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
  function flavors(b) {
    return [['kohv', 'Kohv', '☕'], ['kook', 'Kook', '🍰'], ['kink', 'Kingitus', '🎁'], ['pilet', 'Pilet', '🎟️'], ['kott', 'Ostukott', '🛍️'], ['lill', 'Lilled', '💐'], ['raamat', 'Raamat', '📚'], ['ratas', 'Ratas', '🚲']]
      .map(function (f) { return { id: f[0], label: f[1], icon: f[2], sub: b.name, accent: b.c1, bg: '#ffffff' }; });
  }
  const QUIZ = [
    { q: 'Vaba õhtu. Mis läheb käima esimesena?', options: [{ label: 'Pliit', points: 2 }, { label: 'Uus sari', points: 1 }, { label: 'Jooksutossud', points: 2 }] },
    { q: 'Kellele ostad kingituse kõige raskema südamega?', options: [{ label: 'Iseendale', points: 1 }, { label: 'Ämmale või äiale', points: 2 }, { label: 'Sellele, kellel on kõik olemas', points: 2 }] },
    { q: 'Milline kingitus päästab alati?', options: [{ label: 'Kinkekaart', points: 2 }, { label: 'Midagi head süüa', points: 2 }, { label: 'Villased sokid', points: 1 }] }
  ];
  function say(id, text, rec, bg) { return { id: id, words: text.split(' '), bookTitle: 'Eesti vanasõna', author: 'rahvaluule', rec: rec, price: '', coverBg: bg, coverAccent: '#f5d08a', url: '' }; }
  const SAYINGS = [
    { round: 1, level: 'Väga lihtne', timeLimit: 24, items: [say('a1', 'Aeg parandab haavad', 'Mure läheb ajaga kergemaks.', '#6b2323'), say('a2', 'Harjutamine teeb meistriks', 'Oskus tuleb kordamisega.', '#264653')] },
    { round: 2, level: 'Lihtne', timeLimit: 26, items: [say('b1', 'Enne mõtle, siis ütle', 'Läbi mõeldud sõna ei tule tagasi võtta.', '#1e3a2f'), say('b2', 'Hommik on õhtust targem', 'Suur otsus võib öö oodata.', '#2c4a52')] },
    { round: 3, level: 'Keskmine', timeLimit: 28, items: [say('c1', 'Käbi ei kuku kännust kaugele', 'Lapsed on vanemate nägu.', '#5c2c16'), say('c2', 'Tühi kott ei seisa püsti', 'Tühja kõhuga tööd ei tee.', '#1b3b6f')] },
    { round: 4, level: 'Keerukam', timeLimit: 30, items: [say('d1', 'Üheksa korda mõõda, üks kord lõika', 'Kontrolli enne, kui tagasiteed pole.', '#4a2c2a'), say('d2', 'Kuidas küla koerale, nõnda koer külale', 'Sind koheldakse nii, nagu sina teisi.', '#27294d')] },
    { round: 5, level: 'Meistritase', timeLimit: 30, items: [say('e1', 'Kes teisele auku kaevab, see ise sisse kukub', 'Kurja plaan tuleb tagasi.', '#3b1c1a'), say('e2', 'Mida Juku ei õpi, seda Juhan ei tea', 'Noorelt õpitu jääb kogu eluks.', '#1c2541')] }
  ];
  function drink(id, name, accent, img, ing) { return { id: id, name: name, accent: accent, image: 'assets/joogid/' + img + '.svg', refUrl: '', ingredients: ing }; }
  const DRINKS = [
    drink(1, 'Roosa hommik', '#ec4899', 'roosa-hommik', ['maasikas', 'banaan', 'apelsinimahl', 'oun', 'kookosjook', 'pitaya']),
    drink(2, 'Troopika', '#f59e0b', 'troopika', ['mango', 'ananass', 'banaan', 'kookospiim', 'oun']),
    drink(3, 'Päikesepaiste', '#eab308', 'paikesepaiste', ['mango', 'ananass', 'banaan', 'sidrun', 'oun']),
    drink(4, 'Roheline algus', '#16a34a', 'roheline-algus', ['spinat', 'avokaado', 'munt', 'sidrun', 'banaan', 'oun']),
    drink(5, 'Mustikaöö', '#4f46e5', 'mustikaoo', ['mustikas', 'kaerahelbed', 'kreeka_jogurt', 'banaan', 'kaerapiim']),
    drink(6, 'Mündikallistus', '#be123c', 'mundikallistus', ['vaarikas', 'mustikas', 'munt', 'banaan', 'oun'])
  ];

  window.scratchOptions = function (b) {
    return {
      ticketTitle: b.name, coverTitle: 'KRAABI SIIT', coverPrompt: 'Kraabi hiire või näpuga',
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
      wheelSegments: wheel(b), questions: QUIZ, scratchOptions: window.scratchOptions(b),
      memoryOptions: { codePrefix: 'PAAR', title: 'Leia paarid', hint: 'Pööra kaks kaarti ja leia samasugused', flavors: flavors(b), cardCoverSrc: Brand.cardBack() },
      twinOptions: { chipText: '🍩 ' + b.name },
      connectOptions: { title: 'Kinoõhtu: ühenda paarid', codePrefix: 'KINO' },
      drinkbarOptions: { orders: DRINKS, logoUrl: null, codePrefix: 'SMUUTI' },
      bookquoteOptions: { title: 'Vanasõnapusle', roundBanks: SAYINGS },
      book3dOptions: { book: { title: 'Novembriöö', coverTitle: 'NOVEMBRIÖÖ', coverSub: 'lood rehe alt', coverAuthor: 'RAHVAPÄRIMUS', stamp: '★ 24 LK ★', genre: 'Näidisraamat', codePrefix: 'NOVEMBER', ctaText: 'Siia tuleb sinu link', ctaUrl: location.href.split('#')[0] } }
    };
  };
})();
