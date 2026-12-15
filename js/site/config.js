/* Kõik, mis lehe omaniku kohta muutub, on siin ühes kohas. */
window.SITE = {
  email: 'magnusvulp@gmail.com',
  // Vercelis on aadressid ilma .html-ita, failist avades koos sellega.
  ext: /\.html$/.test(location.pathname) ? '.html' : '',
  // Pane siia oma klipp (nt 'assets/lava.mp4'), kui tahad joonistatud trammistseeni asemel päris videot.
  stageVideo: '',
  defaultBrand: { name: 'Sinu bränd', c1: '#2540D9', c2: '#FFC2DD', logo: '' }
};
