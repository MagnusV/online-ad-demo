/* Isoleeritud vaade (jagatud link): pealkiri on kliendi nimi ja lahenduse nimi, kataloogi poole ei vii ükski link. */
(function () {
  'use strict';
  const meta = document.querySelector('meta[name="lahendus"]');
  if (!meta) return;
  let name = meta.getAttribute('content') || '';
  try {
    const key = meta.dataset.key, names = JSON.parse(meta.dataset.names || 'null');
    const v = key && new URLSearchParams(location.search).get(key);
    if (names && v && names[v]) name = names[v];
  } catch (_) {}
  const title = function () { return window.Brand && Brand.isCustom() ? Brand.get().name + ' | ' + name : name; };
  const setTitle = function () { document.title = title(); };
  setTitle();
  document.addEventListener('DOMContentLoaded', setTitle);
  window.addEventListener('load', setTitle);

  // Katalooglehed: avaleht, näidised, telerirežiim ja teised lahendused.
  const catalog = function (u) {
    let x; try { x = new URL(u, location.href); } catch (_) { return false; }
    if (x.origin !== location.origin) return false;
    if (x.pathname === location.pathname) return false;
    return /\/(index|naidised|tv|mangud\/[^/]*|vaade\/[^/]*)(\.html)?$/.test(x.pathname) || /\/$/.test(x.pathname);
  };
  document.addEventListener('click', function (e) {
    const a = e.target.closest && e.target.closest('a[href]');
    if (a && catalog(a.getAttribute('href'))) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  const open = window.open;
  window.open = function (u) { return catalog(u) ? null : open.apply(window, arguments); };
})();
