/* Reklaamilava taust: trammisõit. Kõrvaklapid, mantel ja kell on ostetava video tooted. */
(function () {
  'use strict';
  let seed = 7;
  function r(a, b) { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); }
  function strip(kind) {
    let s = '', x = 0;
    while (x < 1600) {
      const w = Math.min(1600 - x, kind === 'far' ? r(60, 130) : kind === 'mid' ? r(130, 240) : 0);
      if (kind === 'far') {
        const h = r(90, 190), y = 560 - h;
        s += '<path d="M' + x + ' 620V' + y + (r(0, 1) > 0.62 ? 'h' + w * 0.3 + 'l' + w * 0.2 + ' -' + r(90, 170) + 'l' + w * 0.2 + ' ' + 0 + 'V' + y + 'h' + w * 0.3 : 'l' + w / 2 + ' -34l' + w / 2 + ' 34') + 'V620z"/>';
      } else {
        const h = r(190, 330), y = 640 - h;
        s += '<rect x="' + x + '" y="' + y + '" width="' + (w - 6) + '" height="' + (h + 60) + '"/><g fill="#FFE2A8">';
        for (let wy = y + 24; wy < 600; wy += 46) for (let wx = x + 18; wx < x + w - 36; wx += 38) if (r(0, 1) > 0.45) s += '<rect x="' + wx + '" y="' + wy + '" width="18" height="26" opacity="' + r(0.5, 1).toFixed(2) + '"/>';
        s += '</g>';
      }
      x += w < 30 ? 1600 : w;
    }
    return s;
  }
  function near() {
    let s = '';
    [120, 560, 980, 1390].forEach(function (x, i) {
      s += i % 2 ? '<path d="M' + x + ' 700V150h9v550zM' + x + ' 160h120v7H' + x + 'z"/>' : '<path d="M' + x + ' 700V470h12v230z"/><ellipse cx="' + (x + 6) + '" cy="410" rx="74" ry="104"/>';
    });
    return s;
  }
  function loop(cls, fill, body) { return '<g class="' + cls + '" fill="' + fill + '"><g>' + body + '</g><g transform="translate(1600 0)">' + body + '</g></g>'; }

  window.stageScene = function () {
    seed = 7;
    return '<svg class="scene" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<defs><linearGradient id="sc-sky" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#6C8FC7"/><stop offset=".55" stop-color="#F3B79A"/><stop offset="1" stop-color="#F9D8A8"/></linearGradient></defs>' +
      '<rect width="1600" height="900" fill="url(#sc-sky)"/><circle cx="1180" cy="430" r="62" fill="#FFF0CF"/>' +
      loop('scene__far', '#8B90B8', strip('far')) + loop('scene__mid', '#4F5B8A', strip('mid')) +
      '<rect y="640" width="1600" height="90" fill="#3A4270"/>' + loop('scene__near', '#272E55', near()) +
      /* vaguni sein ja aken */
      '<path fill="#E9E4DA" fill-rule="evenodd" d="M0 0h1600v900H0zM70 96a36 36 0 0 1 36-36h1388a36 36 0 0 1 36 36v548a36 36 0 0 1-36 36H106a36 36 0 0 1-36-36z"/>' +
      '<rect x="70" y="60" width="1460" height="620" rx="36" fill="none" stroke="#B9B2A4" stroke-width="10"/><path d="M1110 60v620" stroke="#B9B2A4" stroke-width="14"/><path d="M0 700h1600" stroke="#CFC8BA" stroke-width="8"/>' +
      '<g class="scene__sway">' +
        '<path d="M470 900V640a60 60 0 0 1 60-60h540a60 60 0 0 1 60 60v260z" fill="#2E6F63"/><path d="M470 760h660" stroke="#255A50" stroke-width="6"/>' +
        /* mantel */
        '<path d="M500 900c0-190 46-300 176-340h248c130 40 176 150 176 340z" fill="#D9982F"/>' +
        '<path d="M712 556h176l-30 110-58 60-58-60z" fill="#24324F"/><path d="M700 560l100 190-70 150h-60l-40-260zM900 560L800 750l70 150h60l40-260z" fill="#C4841F"/>' +
        '<path d="M744 470h112v96c0 34-112 34-112 0z" fill="#D99E7E"/>' +
        /* juuksed, nägu */
        '<path d="M676 330c0-96 54-150 124-150s124 54 124 150v130c0 40-30 62-62 62H738c-32 0-62-22-62-62z" fill="#3B2320"/>' +
        '<path d="M712 330c0-34 40-66 88-66s88 32 88 66v54c0 66-40 118-88 118s-88-52-88-118z" fill="#EDB795"/>' +
        '<path d="M704 352c12-60 60-76 104-92 30 34 62 40 88 92 6-74-34-126-96-126s-102 52-96 126z" fill="#3B2320"/>' +
        '<path d="M740 378q20 12 40 0M820 378q20 12 40 0" stroke="#3B2320" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M800 388v28" stroke="#D49472" stroke-width="6" stroke-linecap="round"/><path d="M776 446q24 18 48 0" stroke="#B4533F" stroke-width="7" fill="none" stroke-linecap="round"/><circle cx="742" cy="416" r="13" fill="#E89B7F" opacity=".6"/><circle cx="858" cy="416" r="13" fill="#E89B7F" opacity=".6"/>' +
        /* kõrvaklapid */
        '<path d="M692 372c-8-130 36-206 108-206s116 76 108 206" fill="none" stroke="#F6F2EA" stroke-width="22"/><rect x="668" y="338" width="46" height="96" rx="22" fill="#F6F2EA"/><rect x="886" y="338" width="46" height="96" rx="22" fill="#F6F2EA"/><rect x="662" y="356" width="16" height="60" rx="8" fill="#24324F"/><rect x="922" y="356" width="16" height="60" rx="8" fill="#24324F"/>' +
        /* käed, kell, telefon */
        '<path d="M560 800q20 70 90 30l74-52" stroke="#E6A63B" stroke-width="92" stroke-linecap="round" fill="none"/><path d="M1046 800q-20 70-90 30l-62-44" stroke="#E6A63B" stroke-width="92" stroke-linecap="round" fill="none"/>' +
        '<path d="M868 770l-32-24" stroke="#EDB795" stroke-width="54" stroke-linecap="round"/><path d="M738 768l24-18" stroke="#EDB795" stroke-width="54" stroke-linecap="round"/>' +
        '<g transform="rotate(36 884 780)"><rect x="866" y="746" width="34" height="68" rx="6" fill="#24324F"/><rect x="858" y="756" width="50" height="48" rx="12" fill="#F6F2EA"/><path d="M883 768v13l9 6" stroke="#24324F" stroke-width="4" fill="none" stroke-linecap="round"/></g>' +
        '<rect x="752" y="640" width="96" height="150" rx="14" fill="#1C2336"/><circle cx="774" cy="662" r="8" fill="#4B5675"/><path d="M748 742q-14 8 8 18M852 738q14 8-8 18" stroke="#EDB795" stroke-width="20" stroke-linecap="round" fill="none"/>' +
      '</g></svg>';
  };
})();
