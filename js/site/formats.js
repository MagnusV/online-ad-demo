/* Formaatide lava: valik käivitub kohe, kestab oma aja ja läheb ise välja. */
(function () {
  'use strict';
  const M = window.AdModules;

  function tile() {
    const b = Brand.get();
    const ink = Brand.inkOn(b.c2);
    return '<svg viewBox="0 0 200 130" role="img" aria-label="−25%"><rect width="200" height="130" rx="10" fill="' + b.c2 + '"/><text x="100" y="66" dy=".35em" text-anchor="middle" font-family="Gabarito,Arial,sans-serif" font-weight="800" font-size="62" letter-spacing="-2" fill="' + ink + '">−25%</text></svg>';
  }

  const FORMATS = [
    { id: 'preroll', label: 'Pre-roll', mod: 'Preroll', lead: 'Täisekraanil reklaam enne videot. Viie sekundi pärast saab selle vahele jätta.', variants: [['10s', '10 sekundit'], ['5s', '5 sekundit'], ['15s', '15 sekundit']], ms: { '5s': 5000, '10s': 10000, '15s': 15000 },
      opts: function (b) { return { brand: b.name, title: 'Suur talvekampaania algas täna', desc: 'Kuni jõuludeni on valitud tooted veerandi võrra soodsamad.', ctaText: 'Vaata pakkumisi', note: 'Pakkumine kehtib 24. detsembrini', visualSvg: tile(), transition: 'matte-wipe' }; } },
    { id: 'squeeze', label: 'Squeezeback', mod: 'Squeezeback', lead: 'Video tõmbub kokku ja annab reklaamile ruumi. Saade jookseb edasi, midagi ei jää varju.', variants: [['bottom-up', 'Alt'], ['right-left', 'Paremalt'], ['corner-tl', 'Nurka']],
      opts: function (b) { return { brand: b.name, sideBrand: b.name, cornerBrand: b.name, barTitle: 'Talvekampaania: kõik −25%', barDesc: 'Kehtib 24. detsembrini poes ja e-poes.', sideTitle: 'Kõik −25%', sideDesc: 'Talvekampaania kehtib 24. detsembrini.', cornerTitle: 'Talvekampaania: kõik −25%', cornerDesc: 'Kehtib 24. detsembrini poes ja e-poes.', cornerCta: 'Vaata pakkumisi', ctaText: 'Vaata pakkumisi', visualSvg: tile() }; } },
    { id: 'riba', label: 'Üla- ja alariba', mod: 'TopBottom', lead: 'Kitsas riba libiseb servast sisse ja kaob ise. Sobib saate ajaks, kui pilt peab nähtavaks jääma.', variants: [['bottom', 'All'], ['top', 'Ülal']],
      opts: function (b) { return { topBadge: b.name, bottomBadge: b.name, topTitle: 'Talvekampaania: kõik −25%', topDesc: 'Kehtib 24. detsembrini poes ja e-poes.', bottomTitle: 'Talvekampaania: kõik −25%', bottomDesc: 'Kehtib 24. detsembrini poes ja e-poes.', topCta: 'Vaata pakkumisi', bottomCta: 'Vaata pakkumisi' }; } },
    { id: 'kuljeriba', label: 'Küljeriba', mod: 'Sidebar', lead: 'Püstine paneel mitme tootega. Vaataja lappab tooteid ise, video jääb kõrvale mängima.', variants: [['right', 'Paremal'], ['left', 'Vasakul'], ['right-narrow', 'Kitsas']],
      opts: function (b) { return { brand: b.name, narrowBrand: b.name, ctaText: 'Vaata pakkumist', narrowCta: 'Vaata', visualSvg: tile(), products: [{ title: 'Kingikomplekt kahele', desc: 'Valmis pakitud, jõuab kohale 2 päevaga.', price: '39 €' }, { title: 'Talve lemmikud', desc: 'Kolm enim ostetud toodet ühes karbis.', price: '59 €' }, { title: 'Kinkekaart', desc: 'Saadame e-postiga kohe pärast ostu.', price: 'alates 20 €' }] }; } },
    { id: 'promobug', label: 'Promobug', mod: 'Promobug', lead: 'Väike sooduskoodi silt pildi nurgas. Laiendatud versioon avaneb, kui hiir sellel peatub.', variants: [['br', 'Tavaline'], ['br-ext', 'Laienev']],
      opts: function (b) { return { badge: b.name, title: 'Saatevaataja soodustus', code: 'SAADE25', discount: '−25%', ctaText: 'Kopeeri kood', extraInfo: 'Kood kehtib e-poes kuni saate lõpuni.', extKicker: b.name, extTitle: 'Saatevaataja soodustus', extDesc: 'Kood kehtib kuni saate lõpuni.', perks: ['✓ Kehtib kogu e-poe valikule', '✓ Tarne 2 päevaga'], visualSvg: tile() }; } },
    { id: 'ostetav', label: 'Ostetav video', mod: 'Shoppable', hold: true, lead: 'Tooted on videos märgitud punktidega. Vajuta klappidel, mantlil või kellal.', variants: [['all', 'Kõik tooted'], ['extended', 'Tooteriba']],
      opts: function (b) {
        const pos = { coat: [39.5, 72, false], headphones: [57, 42, false], watch: [55.6, 87, true] };
        return { ctaText: 'Vaata e-poes', items: M.Shoppable.DEFAULT_ITEMS.map(function (i) { const p = pos[i.id]; return Object.assign({}, i, { x: p[0], y: p[1], flipX: p[2], brand: b.name }); }) };
      } }
  ];

  window.mountFormats = function (root) {
    const stage = root.querySelector('[data-stage]'), tabs = root.querySelector('[data-tabs]'), lead = root.querySelector('[data-lead]'), vars = root.querySelector('[data-vars]'), bar = root.querySelector('[data-time]');
    const first = root.getAttribute('data-first') || 'preroll';
    const video = window.SITE.stageVideo;
    stage.innerHTML = '<div class="stage__video" data-video>' + (video ? '<video src="' + Brand.esc(video) + '" autoplay muted loop playsinline></video>' : window.stageScene()) + '</div><div class="stage__layer" data-layer></div>' +
      '<button type="button" class="stage__replay" data-replay hidden>Näita uuesti</button>';
    const layer = stage.querySelector('[data-layer]'), wrap = stage.querySelector('[data-video]'), replay = stage.querySelector('[data-replay]');
    let cur = null, variant = null, mod = null, raf = 0, run = 0, paused = false;

    tabs.innerHTML = FORMATS.map(function (f) { return '<button type="button" data-f="' + f.id + '">' + f.label + '</button>'; }).join('');

    function stop() { run++; cancelAnimationFrame(raf); if (mod) { mod.destroy(); mod = null; } layer.innerHTML = ''; bar.style.transform = 'scaleX(0)'; }

    function finish(my) {
      cancelAnimationFrame(raf);
      if (!mod || my !== run) return;
      mod.exit(function () { if (my === run) { bar.style.transform = 'scaleX(0)'; replay.hidden = false; } });
    }

    function play() {
      stop();
      const my = run, f = cur, dur = (f.ms && f.ms[variant]) || 10000;
      paused = false; replay.hidden = true;
      mod = M[f.mod].mount(layer, Object.assign(f.opts(Brand.get()), {
        variant: variant, stageElement: stage, videoWrapElement: wrap, autoCloseOnSkip: false, autoCloseOnAction: false,
        onSkip: function () { finish(my); }, onClose: function () { if (f.id !== 'ostetav') finish(my); },
        onHoverPause: function (d) { paused = !!(d && d.paused); }
      }));
      if (f.hold) return;
      let el = 0, last = performance.now();
      (function tick(t) {
        if (my !== run) return;
        const dt = Math.min(100, Math.max(0, t - last)); last = t;
        if (!paused && !document.hidden) el += dt;
        bar.style.transform = 'scaleX(' + Math.min(1, el / dur) + ')';
        if (f.id === 'preroll') mod.setProgress(el, dur);
        if (el >= dur) return finish(my);
        raf = requestAnimationFrame(tick);
      })(last);
    }

    function pick(id, v) {
      cur = FORMATS.find(function (f) { return f.id === id; }) || FORMATS[0];
      variant = v || cur.variants[0][0];
      tabs.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.f === cur.id)); });
      lead.textContent = cur.lead;
      vars.innerHTML = cur.variants.map(function (x) { return '<button type="button" data-v="' + x[0] + '" aria-pressed="' + (x[0] === variant) + '">' + x[1] + '</button>'; }).join('');
      play();
    }

    tabs.addEventListener('click', function (e) { const b = e.target.closest('[data-f]'); if (b) pick(b.dataset.f); });
    vars.addEventListener('click', function (e) { const b = e.target.closest('[data-v]'); if (b) pick(cur.id, b.dataset.v); });
    replay.addEventListener('click', play);
    Brand.onChange(function () { if (cur) play(); });

    const io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { io.disconnect(); pick(first); } }, { threshold: 0.35 });
    io.observe(stage);
  };
  document.addEventListener('DOMContentLoaded', function () { document.querySelectorAll('[data-formats]').forEach(window.mountFormats); });
})();
