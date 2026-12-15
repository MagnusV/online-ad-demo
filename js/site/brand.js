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

  /* Kiirete mängude taust peab kandma valget kirja. Kui põhivärv on selleks liiga hele (nt kollane), vahetavad värvid kohad. */
  function stage() {
    const ok = function (c) { return contrast(c, '#ffffff') >= 3.4; };
    const swap = !ok(state.c1) && ok(state.c2);
    const bg = readable(swap ? state.c2 : state.c1, '#ffffff', 4.5), other = swap ? state.c1 : state.c2;
    return { bg: bg, accent: contrast(other, bg) >= 1.7 ? other : '#ffffff' };
  }

  function vars() {
    const st = stage();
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
      '--qg-bg': st.bg, '--qg-dark': mix(st.bg, '#000000', 0.45), '--qg-l1': mix(st.bg, '#ffffff', 0.88), '--qg-l2': mix(st.bg, '#ffffff', 0.76),
      '--qg-accent': st.accent, '--qg-accent-ink': inkOn(st.accent),
      '--s-bg1': mix(state.c1, '#000000', 0.35), '--s-bg2': mix(state.c1, '#000000', 0.5), '--s-bg3': bg1
    };
  }

  function paint() {
    const v = vars(), el = document.documentElement;
    Object.keys(v).forEach(function (k) { el.style.setProperty(k, v[k]); });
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
    // Ainult märk: kaardi põhi on CSS-is kliendi värviga, nii sobib sama pilt iga kujuga kaardile.
    return uri(markSvg(240, 240));
  }

  function set(next) {
    state = clean(Object.assign({}, state, next));
    save();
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
  function swatches() {
    const now = (state.c1 + '-' + state.c2).toLowerCase();
    return PAIRS.map(function (p) { const v = p.join('-'); return '<button type="button" data-p="' + v + '" aria-label="Värvid ' + p.join(' ja ') + '" aria-pressed="' + (v.toLowerCase() === now) + '" style="--a:' + p[0] + ';--b:' + p[1] + '"></button>'; }).join('');
  }

  window.Brand = {
    swatches: swatches,
    initials: initials, vars: vars,
    get: function () { return state; }, set: set, onChange: function (fn) { listeners.push(fn); },
    isCustom: function () { return state.name !== def.name; },
    mix: mix, inkOn: inkOn, readable: readable, esc: esc, markSvg: markSvg, uri: uri, cardBack: cardBack, stage: stage, readLogo: readLogo
  };
  paint();

})();
