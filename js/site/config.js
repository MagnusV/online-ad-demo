/* Kõik, mis lehe omaniku kohta muutub, on siin ühes kohas. */
window.SITE = {
  email: 'magnusvulp@gmail.com',
  // Vercelis on aadressid ilma .html-ita, failist avades koos sellega.
  ext: /\.html$/.test(location.pathname) ? '.html' : '',
  // Mis video jookseb videoreklaami ja bänneri all. Esimene on vaikimisi. Aadress on .m3u8 (otsevoog) või .mp4.
  streams: [
    { id: 'etv2', n: 'ETV2 otse', u: 'https://sb.err.ee/live/etv2.m3u8' },
    { id: 'etv', n: 'ETV otse', u: 'https://sb.err.ee/live/etv.m3u8' },
    { id: 'etvpluss', n: 'ETV+ otse', u: 'https://sb.err.ee/live/etvpluss.m3u8' },
    { id: 'film', n: 'Näidisfilm', u: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8' },
    { id: 'stseen', n: 'Joonistus', u: '' }
  ],
  defaultBrand: { name: 'Sinu bränd', c1: '#2540D9', c2: '#FFC2DD', logo: '' }
};
