/*
 * Kliendi bränd: nimi, kaks värvi ja logo.
 * Elab brauseris ja lingis, serverisse ei lähe midagi.
 *   ?b=Nimi&v=2540D9-FFC2DD      nimi ja värvid
 *   #l=data:image/webp;base64,…  logo (ainult jagamislingis)
 */
(function () {
  'use strict';
  const KEY = 'site_brand_v1';
  const HEX = /^#[0-9a-f]{6}$/i;
  const LOGO = /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/;
  const def = window.SITE.defaultBrand;
  const listeners = [];

  function clean(b) {
    const name = String((b && b.name) || '').replace(/\s+/g, ' ').trim().slice(0, 26);
    return {
      name: name || def.name,
      c1: b && HEX.test(b.c1) ? b.c1 : def.c1,
      c2: b && HEX.test(b.c2) ? b.c2 : def.c2,
      logo: b && LOGO.test(b.logo || '') ? b.logo : ''
    };
  }

  function read() {
    try {
      const q = new URLSearchParams(location.search);
      if (q.has('b') || q.has('v')) {
        const v = (q.get('v') || '').split('-');
        const l = /^#l=(.+)$/.exec(location.hash || '');
        let logo = '';
        if (l) { try { logo = decodeURIComponent(l[1]); } catch (_) {} }
        return clean({ name: q.get('b'), c1: '#' + v[0], c2: '#' + v[1], logo: logo });
      }
    } catch (_) {}
    try { return clean(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (_) { return clean(null); }
  }

  let state = read();
  save();

  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (_) {} }

  /* ---- värvid ---- */
  function rgb(hex) { return [1, 3, 5].map(function (i) { return parseInt(hex.slice(i, i + 2), 16); }); }
  function toHex(a) { return '#' + a.map(function (v) { return Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'); }).join(''); }
  function mix(a, b, t) { const x = rgb(a), y = rgb(b); return toHex(x.map(function (v, i) { return v + (y[i] - v) * t; })); }
  function lum(hex) {
    const c = rgb(hex).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function contrast(a, b) { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function inkOn(bg) { const dark = mix(state.c1, '#000000', 0.8); return contrast(bg, '#ffffff') >= 4.5 || contrast(bg, '#ffffff') >= contrast(bg, dark) ? '#ffffff' : dark; }
  /* Tumenda või helenda värvi, kuni see on taustal loetav. */
  function readable(col, bg, min) {
    const to = lum(bg) > 0.4 ? '#000000' : '#ffffff';
    let c = col;
    for (let t = 0; t <= 1 && contrast(c, bg) < min; t += 0.1) c = mix(col, to, t);
    return c;
  }

  function vars() {
    const bg1 = mix(state.c1, '#000000', 0.62);
    const bg2 = mix(state.c1, '#000000', 0.8);
    const soft = readable(mix(state.c2, '#ffffff', 0.35), bg1, 7);
    const glow = readable(state.c1, bg1, 3);
    // Nupp peab taustast eristuma: kui lisavärv sulab kokku, astub asemele põhivärv.
    const cta = contrast(state.c2, bg1) >= 2.4 ? state.c2 : glow;
    const pri = readable(state.c1, '#ffffff', 4.5), dark = mix(pri, '#000000', 0.45);
    const l1 = mix(state.c1, '#ffffff', 0.88), l2 = mix(state.c1, '#ffffff', 0.76);
    const lcta = contrast(state.c2, l2) >= 1.6 ? state.c2 : pri;
    return {
      '--c1': state.c1, '--on-c1': inkOn(state.c1),
      '--c2': state.c2, '--on-c2': inkOn(state.c2),
      '--c1-text': readable(state.c1, '#ffffff', 4.5),
      '--ink': mix(state.c1, '#000000', 0.78),
      '--muted': mix(mix(state.c1, '#000000', 0.5), '#ffffff', 0.28),
      '--line': mix(state.c1, '#ffffff', 0.82),
      '--wash': mix(state.c1, '#ffffff', 0.93),
      '--g-bg1': bg1, '--g-bg2': bg2, '--g-soft': soft, '--g-glow': glow,
      '--ad-gm-rgb': rgb(glow).join(','), '--ad-gm-soft': soft, '--ad-gm-soft-rgb': rgb(soft).join(','),
      '--ad-gm-bg1': bg1, '--ad-gm-bg2': bg2, '--ad-gm-bg1-rgb': rgb(bg1).join(','), '--ad-gm-bg2-rgb': rgb(bg2).join(','),
      '--ad-gm-cta1': cta, '--ad-gm-cta2': cta, '--g-cta': cta, '--g-cta-ink': inkOn(cta), '--g-title': '#ffffff',
      '--l-pri': pri, '--l-pri-rgb': rgb(pri).join(','), '--l-dark': dark, '--l-dark-rgb': rgb(dark).join(','),
      '--l-bg1': l1, '--l-bg1-rgb': rgb(l1).join(','), '--l-bg2': l2, '--l-hero1': '#ffffff', '--l-hero2': '#ffffff', '--l-bar': '#ffffff',
      '--l-cta': lcta, '--l-cta-ink': inkOn(lcta),
      '--s-bg1': mix(state.c1, '#000000', 0.35), '--s-bg2': mix(state.c1, '#000000', 0.5), '--s-bg3': bg1
    };
  }

  function paint() {
    const v = vars(), el = document.documentElement;
    Object.keys(v).forEach(function (k) { el.style.setProperty(k, v[k]); });
    document.querySelectorAll('[data-brand-name]').forEach(function (n) { n.textContent = state.name; });
  }

  function esc(v) { return String(v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function initials() {
    const p = state.name.split(/[\s\-]+/).filter(Boolean);
    return ((p[0] || 'B')[0] + (p[1] ? p[1][0] : '')).toUpperCase();
  }
  /* Logo või initsiaalid ühe SVG-sildina. */
  function markSvg(w, h, sub) {
    const s = Math.min(w, h);
    const inner = state.logo
      ? '<rect x="' + (w / 2 - s * 0.34) + '" y="' + (h / 2 - s * 0.34) + '" width="' + s * 0.68 + '" height="' + s * 0.68 + '" rx="' + s * 0.1 + '" fill="#fff"/>' +
        '<image href="' + state.logo + '" x="' + (w / 2 - s * 0.28) + '" y="' + (h / 2 - s * 0.28) + '" width="' + s * 0.56 + '" height="' + s * 0.56 + '"/>'
      : '<circle cx="' + w / 2 + '" cy="' + h / 2 + '" r="' + s * 0.31 + '" fill="' + state.c2 + '"/>' +
        '<text x="' + w / 2 + '" y="' + h / 2 + '" dy=".36em" text-anchor="middle" font-family="Gabarito,Arial,sans-serif" font-weight="800" font-size="' + s * (initials().length > 1 ? 0.27 : 0.34) + '" fill="' + inkOn(state.c2) + '">' + esc(initials()) + '</text>';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '">' + (sub || '') + inner + '</svg>';
  }
  function uri(svg) { return 'data:image/svg+xml,' + encodeURIComponent(svg); }
  function cardBack() {
    const dots = '<rect width="240" height="336" rx="20" fill="' + state.c1 + '"/><rect x="12" y="12" width="216" height="312" rx="12" fill="none" stroke="' + state.c2 + '" stroke-width="5"/>';
    return uri(markSvg(240, 336, dots));
  }

  function shareUrl(opts) {
    const o = opts || {};
    const u = new URL(location.href);
    u.hash = ''; u.search = '';
    u.searchParams.set('b', state.name);
    u.searchParams.set('v', (state.c1 + '-' + state.c2).replace(/#/g, ''));
    if (o.play) u.searchParams.set('ainult', 'mang');
    return u.toString() + (o.logo && state.logo ? '#l=' + encodeURIComponent(state.logo) : '');
  }

  function set(next) {
    state = clean(Object.assign({}, state, next));
    save();
    if (/[?&](b|v)=/.test(location.search)) {
      try { history.replaceState(null, '', location.pathname); } catch (_) {}
    }
    paint();
    listeners.forEach(function (fn) { fn(state); });
  }

  function readLogo(file, done) {
    if (!file || !/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) return done('Vali PNG-, JPG-, WebP- või SVG-fail.');
    if (file.size > 8e6) return done('Fail on üle 8 MB. Vali väiksem.');
    const url = URL.createObjectURL(file), img = new Image();
    img.onerror = function () { URL.revokeObjectURL(url); done('Seda pilti ei saanud avada. Proovi PNG-faili.'); };
    img.onload = function () {
      const c = document.createElement('canvas'), S = 160; c.width = c.height = S;
      const iw = img.naturalWidth || S, ih = img.naturalHeight || S, k = Math.min(S / iw, S / ih);
      c.getContext('2d').drawImage(img, (S - iw * k) / 2, (S - ih * k) / 2, iw * k, ih * k);
      URL.revokeObjectURL(url);
      set({ logo: c.toDataURL('image/webp', 0.82) });
      done('');
    };
    img.src = url;
  }

  const PAIRS = [['#2540D9', '#FFC2DD'], ['#0B6B4B', '#FFD34E'], ['#C8102E', '#FFE3C2'], ['#5A2A82', '#9BE7C4'], ['#F26A1B', '#14213D'], ['#111111', '#F5E6C8']];

  /* Brändi vorm: sama avalehel ja päise aknas. */
  function mountForm(el) {
    const id = 'bf' + Math.random().toString(36).slice(2, 7);
    el.innerHTML =
      '<div class="bf">' +
        '<label class="bf__name" for="' + id + 'n"><span>Ettevõtte nimi</span>' +
          '<input id="' + id + 'n" type="text" maxlength="26" autocomplete="organization" placeholder="nt Kohvik Kaja"></label>' +
        '<div class="bf__row">' +
          '<div class="bf__pairs" role="group" aria-label="Värvipaarid">' +
            PAIRS.map(function (p) { return '<button type="button" data-pair="' + p.join('-') + '" aria-label="Värvid ' + p.join(' ja ') + '" style="--a:' + p[0] + ';--b:' + p[1] + '"></button>'; }).join('') +
          '</div>' +
          '<label class="bf__col">Põhivärv <input type="color" data-c="c1"></label>' +
          '<label class="bf__col">Lisavärv <input type="color" data-c="c2"></label>' +
        '</div>' +
        '<div class="bf__row">' +
          '<label class="bf__file">Lisa logo<input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml"></label>' +
          '<button type="button" class="bf__reset" data-reset>Taasta algne</button>' +
        '</div>' +
        '<p class="bf__msg" role="status"></p>' +
      '</div>';
    const name = el.querySelector('input[type=text]'), msg = el.querySelector('.bf__msg'), file = el.querySelector('input[type=file]');
    function sync() {
      if (document.activeElement !== name) name.value = state.name === def.name ? '' : state.name;
      el.querySelectorAll('[data-c]').forEach(function (i) { i.value = state[i.getAttribute('data-c')]; });
      el.querySelectorAll('[data-pair]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-pair').toLowerCase() === (state.c1 + '-' + state.c2).toLowerCase())); });
      el.querySelector('.bf__file').firstChild.nodeValue = state.logo ? 'Vaheta logo' : 'Lisa logo';
    }
    let t;
    function later(p) { clearTimeout(t); t = setTimeout(function () { set(p); }, 220); }
    name.addEventListener('input', function () { later({ name: name.value }); });
    el.querySelectorAll('[data-c]').forEach(function (i) { i.addEventListener('input', function () { const p = {}; p[i.getAttribute('data-c')] = i.value; later(p); }); });
    el.querySelectorAll('[data-pair]').forEach(function (b) { b.addEventListener('click', function () { const p = b.getAttribute('data-pair').split('-'); set({ c1: p[0], c2: p[1] }); }); });
    file.addEventListener('change', function () { readLogo(file.files[0], function (e) { msg.textContent = e; file.value = ''; }); });
    el.querySelector('[data-reset]').addEventListener('click', function () { name.value = ''; set(Object.assign({}, def)); });
    listeners.push(sync); sync();
  }

  window.Brand = {
    initials: initials, vars: vars,
    get: function () { return state; }, set: set, onChange: function (fn) { listeners.push(fn); },
    isCustom: function () { return state.name !== def.name; },
    mix: mix, inkOn: inkOn, readable: readable, esc: esc, markSvg: markSvg, uri: uri, cardBack: cardBack, shareUrl: shareUrl, mountForm: mountForm
  };
  paint();

  document.addEventListener('DOMContentLoaded', function () {
    paint();
    document.querySelectorAll('[data-brand-form]').forEach(mountForm);
    const dlg = document.getElementById('brand-dialog');
    document.querySelectorAll('[data-brand-open]').forEach(function (b) { b.addEventListener('click', function () { if (dlg) dlg.showModal(); }); });
    if (dlg) dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
    document.querySelectorAll('[data-offer]').forEach(function (a) {
      a.addEventListener('click', function () {
        const what = a.getAttribute('data-offer') || 'mängitav reklaam';
        a.href = 'mailto:' + window.SITE.email + '?subject=' + encodeURIComponent('Pakkumise soov: ' + what) +
          '&body=' + encodeURIComponent('Tere!\n\nSoovin pakkumist: ' + what + '\nEttevõte: ' + (state.name === def.name ? '' : state.name) + '\nNäidis: ' + shareUrl() + '\n\nSoovitud aeg ja kanalid:\n');
      });
    });
  });
})();
