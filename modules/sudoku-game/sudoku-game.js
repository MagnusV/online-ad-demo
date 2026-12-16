/**
 * AdModules.SudokuGame — iseseisev "Brändi-sudoku" (4×4 ruudustik, 2×2 alaplokid)
 * Kasutab numbrite asemel 4 kohukesemaitse sümbolit; Nunito Black + sinine stiil.
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core || {
    resolveContainer: function (t) {
      if (!t) return null;
      return typeof t === 'string' ? document.querySelector(t) : (t instanceof Element ? t : null);
    },
    emit: function (el, name, detail, cb) {
      if (typeof cb === 'function') {
        try { cb(detail); } catch (_) {}
      }
      if (el && el.dispatchEvent) {
        el.dispatchEvent(new CustomEvent('ad-mod:' + name, { detail: detail, bubbles: true }));
      }
    }
  };

  let sdkSvgUid = 0;

  function renderSymbolSvg(symId) {
    sdkSvgUid += 1;
    const u = 'sk' + sdkSvgUid;
    if (symId === 0) {
      // a) Pähklipuru-trühvel: kumer padi-/ruudukujuline maius (#6b3820 -> #3b1c0e -> #1b0b05) + tihe pähklipuru
      return (
        '<svg class="pm-sdk-sym-svg" data-candy-type="nut" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
          '<defs>' +
            '<radialGradient id="' + u + 'sh" cx="50%" cy="50%" r="50%">' +
              '<stop offset="0%" stop-color="#1b0b05" stop-opacity="0.5"/><stop offset="68%" stop-color="#1b0b05" stop-opacity="0.16"/><stop offset="100%" stop-color="#1b0b05" stop-opacity="0"/>' +
            '</radialGradient>' +
            '<radialGradient id="' + u + 'ch" cx="36%" cy="26%" r="74%">' +
              '<stop offset="0%" stop-color="#6b3820"/><stop offset="48%" stop-color="#3b1c0e"/><stop offset="100%" stop-color="#1b0b05"/>' +
            '</radialGradient>' +
            '<linearGradient id="' + u + 'gl" x1="14" y1="14" x2="62" y2="44" gradientUnits="userSpaceOnUse">' +
              '<stop offset="0%" stop-color="#fff7ed" stop-opacity="0.34"/><stop offset="55%" stop-color="#e3a85b" stop-opacity="0.08"/><stop offset="100%" stop-color="#1b0b05" stop-opacity="0"/>' +
            '</linearGradient>' +
            '<clipPath id="' + u + 'cl"><path d="M20 17.5C30 14.8 50 14.8 60 17.5C68 19.8 71.5 27 71.5 39C71.5 51.2 68 58.6 60 61C50 63.8 30 63.8 20 61C12 58.6 8.5 51.2 8.5 39C8.5 27 12 19.8 20 17.5Z"/></clipPath>' +
          '</defs>' +
          '<g data-layer="shadow">' +
            '<ellipse cx="40" cy="66" rx="32" ry="7.2" fill="url(#' + u + 'sh)"/>' +
            '<ellipse cx="40" cy="63.5" rx="26.5" ry="4.4" fill="rgba(27,11,5,0.34)"/>' +
          '</g>' +
          '<g data-layer="base">' +
            '<path d="M20 17.5C30 14.8 50 14.8 60 17.5C68 19.8 71.5 27 71.5 39C71.5 51.2 68 58.6 60 61C50 63.8 30 63.8 20 61C12 58.6 8.5 51.2 8.5 39C8.5 27 12 19.8 20 17.5Z" fill="url(#' + u + 'ch)"/>' +
            '<path d="M12 52C19.5 59.5 60.5 59.5 68 52C66.2 57.6 61.8 60.2 56.2 61.6C46.5 63.8 33.5 63.8 23.8 61.6C18.2 60.2 13.8 57.6 12 52Z" fill="rgba(14,4,1,0.52)"/>' +
            '<g clip-path="url(#' + u + 'cl)"><g data-layer="surface-light"><ellipse cx="36" cy="30" rx="34" ry="20" fill="url(#' + u + 'gl)"/></g></g>' +
          '</g>' +
          '<g data-layer="details">' +
            '<polygon points="17,27 25,22.5 28.8,29 22,33" fill="rgba(20,6,2,0.45)" transform="translate(0.9 1.5)"/>' +
            '<polygon points="17,27 25,22.5 28.8,29 22,33" fill="#f7d39c"/>' +
            '<polygon points="31,21 39.2,19.5 42.2,25.2 35.8,28.6 30.2,25.5" fill="rgba(20,6,2,0.45)" transform="translate(0.9 1.5)"/>' +
            '<polygon points="31,21 39.2,19.5 42.2,25.2 35.8,28.6 30.2,25.5" fill="#f7d39c"/>' +
            '<polygon points="46,20.5 54.8,21.4 56,27.8 48,29.5 44.5,25" fill="rgba(20,6,2,0.45)" transform="translate(0.9 1.5)"/>' +
            '<polygon points="46,20.5 54.8,21.4 56,27.8 48,29.5 44.5,25" fill="#d69447"/>' +
            '<polygon points="58.5,25.5 66,26.8 66.8,33.5 59.2,35 56.8,30.2" fill="rgba(20,6,2,0.45)" transform="translate(0.9 1.5)"/>' +
            '<polygon points="58.5,25.5 66,26.8 66.8,33.5 59.2,35 56.8,30.2" fill="#874c1d"/>' +
            '<polygon points="13,36 20.4,34.2 22.8,41 16.2,44.4 12.2,40.5" fill="rgba(20,6,2,0.45)" transform="translate(0.9 1.5)"/>' +
            '<polygon points="13,36 20.4,34.2 22.8,41 16.2,44.4 12.2,40.5" fill="#e3a85b"/>' +
            '<polygon points="26.2,33 34.8,30.8 37.8,37.4 31.4,41.4 25.5,38" fill="rgba(20,6,2,0.48)" transform="translate(1 1.6)"/>' +
            '<polygon points="26.2,33 34.8,30.8 37.8,37.4 31.4,41.4 25.5,38" fill="#f7d39c"/>' +
            '<polygon points="41.4,31.8 50.4,31.2 52.6,38.2 45.2,41.2 40.4,36.8" fill="rgba(20,6,2,0.46)" transform="translate(1 1.6)"/>' +
            '<polygon points="41.4,31.8 50.4,31.2 52.6,38.2 45.2,41.2 40.4,36.8" fill="#e3a85b"/>' +
            '<polygon points="55.8,36.8 64.2,37.2 66.2,44.4 58.8,47.2 54.8,42.2" fill="rgba(20,6,2,0.46)" transform="translate(0.9 1.5)"/>' +
            '<polygon points="55.8,36.8 64.2,37.2 66.2,44.4 58.8,47.2 54.8,42.2" fill="#d69447"/>' +
            '<polygon points="15.2,47.2 22.8,45.2 25.6,52.2 19,55.2 14.4,51.5" fill="rgba(20,6,2,0.46)" transform="translate(0.9 1.5)"/>' +
            '<polygon points="15.2,47.2 22.8,45.2 25.6,52.2 19,55.2 14.4,51.5" fill="#874c1d"/>' +
            '<polygon points="28.6,44.6 37.4,43.4 39.8,50.6 32.8,54 27.6,50" fill="rgba(20,6,2,0.46)" transform="translate(1 1.6)"/>' +
            '<polygon points="28.6,44.6 37.4,43.4 39.8,50.6 32.8,54 27.6,50" fill="#f7d39c"/>' +
            '<polygon points="43.2,44.4 51.6,43.5 54,50.6 47.2,54.2 42.2,49.8" fill="rgba(20,6,2,0.46)" transform="translate(1 1.6)"/>' +
            '<polygon points="43.2,44.4 51.6,43.5 54,50.6 47.2,54.2 42.2,49.8" fill="#d69447"/>' +
            '<polygon points="55.4,49 62.4,48.2 64.2,54 57.8,56.8 54.4,53" fill="rgba(20,6,2,0.46)" transform="translate(0.8 1.4)"/>' +
            '<polygon points="55.4,49 62.4,48.2 64.2,54 57.8,56.8 54.4,53" fill="#874c1d"/>' +
            '<polygon points="27,19.4 29.8,18.5 30.6,21.5 27.5,22" fill="#d69447"/>' +
            '<polygon points="42,18.2 45.4,18 45.2,21 42.2,20.8" fill="#f7d39c"/>' +
            '<polygon points="56.6,20.6 59.8,21 59.2,24 56,23.5" fill="#e3a85b"/>' +
            '<polygon points="22.8,36 25.6,35.2 26,38.2 23.2,38.8" fill="#874c1d"/>' +
            '<polygon points="38,29 41,28.5 41.5,31.2 38.5,31.8" fill="#d69447"/>' +
            '<polygon points="53,30.2 56,29.8 56.2,32.8 53.2,33.2" fill="#f7d39c"/>' +
            '<polygon points="24.5,43.2 27.5,42.5 27.8,45.2 24.8,45.8" fill="#e3a85b"/>' +
            '<polygon points="39.4,40.6 42.5,40 42.8,43 39.8,43.5" fill="#874c1d"/>' +
            '<polygon points="52.8,41 55.6,40.2 55.8,43.2 53,43.5" fill="#e3a85b"/>' +
            '<polygon points="23.2,55.2 26.8,54.5 27.2,57.8 23.8,58.2" fill="#d69447"/>' +
            '<polygon points="37,54.8 41,54 41.5,57.8 37.5,58.2" fill="#f7d39c"/>' +
            '<polygon points="49.4,54.4 53.2,53.8 53.5,57.2 50,57.8" fill="#874c1d"/>' +
          '</g>' +
          '<g data-layer="highlights">' +
            '<path d="M18 26.6L24.6 23.2" stroke="#fffbeb" stroke-width="1.4" stroke-linecap="round" opacity="0.86"/>' +
            '<path d="M31.8 21.4L38.6 20.2" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" opacity="0.88"/>' +
            '<path d="M27.2 33.4L34.2 31.6" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity="0.9"/>' +
            '<path d="M42.4 32.2L49.6 31.8" stroke="#fffbeb" stroke-width="1.4" stroke-linecap="round" opacity="0.8"/>' +
            '<path d="M29.6 45L36.6 44.1" stroke="#fffbeb" stroke-width="1.3" stroke-linecap="round" opacity="0.76"/>' +
            '<circle cx="16.8" cy="31.8" r="1.4" fill="#fff7ed" opacity="0.7"/>' +
            '<circle cx="40.2" cy="26.8" r="1.5" fill="#fff7ed" opacity="0.76"/>' +
            '<circle cx="54.4" cy="34.8" r="1.4" fill="#fff7ed" opacity="0.65"/>' +
          '</g>' +
        '</svg>'
      );
    }
    if (symId === 1) {
      // b) Keerdglasuuriga piimašokolaadi kompvek (#7c3f21 -> #4a2210): valgus ja läige pöörlevad loomulikult rotation-iga
      return (
        '<svg class="pm-sdk-sym-svg" data-candy-type="swirl" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
          '<defs>' +
            '<radialGradient id="' + u + 'sh" cx="50%" cy="50%" r="50%">' +
              '<stop offset="0%" stop-color="#1b0b05" stop-opacity="0.48"/><stop offset="100%" stop-color="#1b0b05" stop-opacity="0"/>' +
            '</radialGradient>' +
            '<radialGradient id="' + u + 'm" cx="35%" cy="28%" r="72%">' +
              '<stop offset="0%" stop-color="#a86036"/><stop offset="44%" stop-color="#7c3f21"/><stop offset="84%" stop-color="#4a2210"/><stop offset="100%" stop-color="#2b1207"/>' +
            '</radialGradient>' +
            '<linearGradient id="' + u + 'sw" x1="18" y1="16" x2="60" y2="58" gradientUnits="userSpaceOnUse">' +
              '<stop offset="0%" stop-color="#be7648"/><stop offset="48%" stop-color="#7c3f21"/><stop offset="100%" stop-color="#4a2210"/>' +
            '</linearGradient>' +
            '<linearGradient id="' + u + 'sl" x1="16" y1="12" x2="62" y2="60" gradientUnits="userSpaceOnUse">' +
              '<stop offset="0%" stop-color="#fff7ed" stop-opacity="0.34"/><stop offset="48%" stop-color="#fff7ed" stop-opacity="0"/><stop offset="100%" stop-color="#1b0b05" stop-opacity="0.32"/>' +
            '</linearGradient>' +
            '<linearGradient id="' + u + 'cup" x1="12" y1="45" x2="68" y2="68" gradientUnits="userSpaceOnUse">' +
              '<stop offset="0%" stop-color="#f7d39c"/><stop offset="50%" stop-color="#c99342"/><stop offset="100%" stop-color="#784b18"/>' +
            '</linearGradient>' +
            '<clipPath id="' + u + 'cl"><circle cx="40" cy="36" r="25.6"/></clipPath>' +
          '</defs>' +
          '<g data-layer="shadow"><ellipse cx="40" cy="68" rx="29" ry="6.8" fill="url(#' + u + 'sh)"/></g>' +
          '<g data-layer="base">' +
            '<path d="M11 45L16.2 63.8C23.8 68.2 56.2 68.2 63.8 63.8L69 45L64 48.8L59 43.8L54 48.8L49 43.8L44 48.8L40 43.8L36 48.8L31 43.8L26 48.8L21 43.8L16 48.8L11 45Z" fill="url(#' + u + 'cup)"/>' +
            '<path d="M21 46L23.8 65M31 46L32.5 66.2M40 46V66.8M49 46L47.5 66.2M59 46L56.2 65" stroke="rgba(66,32,6,0.34)" stroke-width="1.4"/>' +
            '<circle cx="40" cy="36" r="25.6" fill="url(#' + u + 'm)"/>' +
          '</g>' +
          '<g data-layer="details">' +
            '<path d="M40 16C52 16 60.8 24.5 60.8 36C60.8 47.6 51.4 56 39.4 56C28 56 20.6 48.6 20.6 38.2C20.6 28.5 28 22.2 38 22.2C46.2 22.2 51.8 27.8 51.8 35.4C51.8 42.2 46.2 47 39.8 47C33.8 47 30 43 31 37.6C31.8 33.4 36.5 31.4 40.6 33.8" stroke="#281006" stroke-width="6.4" stroke-linecap="round" fill="none" transform="translate(0 2)"/>' +
            '<path d="M40 16C52 16 60.8 24.5 60.8 36C60.8 47.6 51.4 56 39.4 56C28 56 20.6 48.6 20.6 38.2C20.6 28.5 28 22.2 38 22.2C46.2 22.2 51.8 27.8 51.8 35.4C51.8 42.2 46.2 47 39.8 47C33.8 47 30 43 31 37.6C31.8 33.4 36.5 31.4 40.6 33.8" stroke="url(#' + u + 'sw)" stroke-width="5" stroke-linecap="round" fill="none"/>' +
          '</g>' +
          '<g clip-path="url(#' + u + 'cl)">' +
            '<g data-layer="surface-light"><circle cx="40" cy="36" r="25.6" fill="url(#' + u + 'sl)"/></g>' +
            '<g data-layer="highlights">' +
              '<path d="M30 18.2C36.4 15.6 45.6 16.2 51.8 20.4" stroke="#fde68a" stroke-width="2.2" stroke-linecap="round" opacity="0.72"/>' +
              '<path d="M26.8 28C30.6 23.4 37.5 21.8 44.4 24.2" stroke="#fff7ed" stroke-width="2" stroke-linecap="round" opacity="0.78"/>' +
              '<path d="M32.5 35.2C34.4 32.8 37.8 32.2 40.6 33.8" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" opacity="0.86"/>' +
            '</g>' +
          '</g>' +
        '</svg>'
      );
    }
    if (symId === 2) {
      // c) Triibuline valge šokolaadi pall (#fffdf7 -> #e8d5b5) + tumeda šokolaadi triibud (#381a0f)
      return (
        '<svg class="pm-sdk-sym-svg" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
          '<defs>' +
            '<radialGradient id="' + u + 'sh" cx="50%" cy="50%" r="50%">' +
              '<stop offset="0%" stop-color="#1b0b05" stop-opacity="0.44"/><stop offset="100%" stop-color="#1b0b05" stop-opacity="0"/>' +
            '</radialGradient>' +
            '<radialGradient id="' + u + 'w" cx="34%" cy="27%" r="72%">' +
              '<stop offset="0%" stop-color="#fffdf7"/><stop offset="56%" stop-color="#f3e6cc"/><stop offset="86%" stop-color="#e8d5b5"/><stop offset="100%" stop-color="#c6ae86"/>' +
            '</radialGradient>' +
            '<clipPath id="' + u + 'c"><circle cx="40" cy="39" r="28"/></clipPath>' +
            '<radialGradient id="' + u + 'sl" cx="35%" cy="28%" r="65%"><stop offset="0%" stop-color="#ffffff" stop-opacity="0.45"/><stop offset="60%" stop-color="#fffdf7" stop-opacity="0.08"/><stop offset="100%" stop-color="#8b6f47" stop-opacity="0.18"/></radialGradient>' +
          '</defs>' +
          '<g data-layer="shadow"><ellipse cx="40" cy="68.5" rx="27.5" ry="6.4" fill="url(#' + u + 'sh)"/></g>' +
          '<g data-layer="base"><circle cx="40" cy="39" r="28" fill="url(#' + u + 'w)"/></g>' +
          '<g data-layer="details" clip-path="url(#' + u + 'c)">' +
            '<path d="M7 26C20 17.5 60 17.5 73 26" stroke="#381a0f" stroke-width="4" stroke-linecap="round" fill="none"/>' +
            '<path d="M6 38C20 29.2 60 29.2 74 38" stroke="#381a0f" stroke-width="4.4" stroke-linecap="round" fill="none"/>' +
            '<path d="M9 50C21.5 41.8 58.5 41.8 71 50" stroke="#381a0f" stroke-width="4.2" stroke-linecap="round" fill="none"/>' +
            '<path d="M15 60.5C26 54.2 54 54.2 65 60.5" stroke="#381a0f" stroke-width="3.4" stroke-linecap="round" fill="none"/>' +
            '<ellipse cx="40" cy="64" rx="27" ry="8.5" fill="rgba(120,88,52,0.22)"/>' +
            '<g data-layer="surface-light"><circle cx="38" cy="36" r="28" fill="url(#' + u + 'sl)"/></g>' +
          '</g>' +
          '<g data-layer="highlights">' +
            '<ellipse cx="29.5" cy="24.5" rx="8.2" ry="4.6" transform="rotate(-24 29.5 24.5)" fill="#ffffff" opacity="0.88"/>' +
            '<circle cx="22" cy="32" r="2.2" fill="#ffffff" opacity="0.84"/>' +
          '</g>' +
        '</svg>'
      );
    }
    if (symId === 3) {
      // d) Läikiv tumeda šokolaadi kuppel kaarduva valgusläike ja punase plisseerpaberiga
      return (
        '<svg class="pm-sdk-sym-svg" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
          '<defs>' +
            '<radialGradient id="' + u + 'sh" cx="50%" cy="50%" r="50%">' +
              '<stop offset="0%" stop-color="#1b0b05" stop-opacity="0.52"/><stop offset="100%" stop-color="#1b0b05" stop-opacity="0"/>' +
            '</radialGradient>' +
            '<radialGradient id="' + u + 'd" cx="34%" cy="24%" r="74%">' +
              '<stop offset="0%" stop-color="#7c4028"/><stop offset="32%" stop-color="#4a2315"/><stop offset="76%" stop-color="#291109"/><stop offset="100%" stop-color="#1c0b06"/>' +
            '</radialGradient>' +
            '<linearGradient id="' + u + 'r" x1="12" y1="42" x2="68" y2="68" gradientUnits="userSpaceOnUse">' +
              '<stop offset="0%" stop-color="#ef4444"/><stop offset="48%" stop-color="#dc2626"/><stop offset="100%" stop-color="#991b1b"/>' +
            '</linearGradient>' +
            '<linearGradient id="' + u + 'h" x1="21" y1="15" x2="45" y2="40" gradientUnits="userSpaceOnUse">' +
              '<stop offset="0%" stop-color="#ffffff" stop-opacity="0.92"/><stop offset="100%" stop-color="#fde68a" stop-opacity="0"/>' +
            '</linearGradient>' +
            '<clipPath id="' + u + 'cl"><path d="M15.5 48.5C15.5 26 25 11.8 40 11.8C55 11.8 64.5 26 64.5 48.5Z"/></clipPath>' +
          '</defs>' +
          '<g data-layer="shadow"><ellipse cx="40" cy="68.5" rx="29.5" ry="6.8" fill="url(#' + u + 'sh)"/></g>' +
          '<g data-layer="base">' +
            '<path d="M15.5 48.5C15.5 26 25 11.8 40 11.8C55 11.8 64.5 26 64.5 48.5Z" fill="url(#' + u + 'd)"/>' +
            '<g clip-path="url(#' + u + 'cl)"><g data-layer="surface-light"><ellipse cx="34" cy="24" rx="22" ry="16" fill="url(#' + u + 'h)" opacity="0.34"/></g></g>' +
          '</g>' +
          '<g data-layer="details">' +
            '<path d="M10.5 43L16.2 65C25 69 55 69 63.8 65L69.5 43L64.5 46.8L59.5 42.2L54.5 46.8L49.5 42.2L44.5 46.8L40 42.2L35.5 46.8L30.5 42.2L25.5 46.8L20.5 42.2L15.5 46.8L10.5 43Z" fill="url(#' + u + 'r)"/>' +
            '<path d="M20.5 44.4L23.8 66.2M30.5 44.4L32.2 67.2M40 44.4V67.8M49.5 44.4L47.8 67.2M59.5 44.4L56.2 66.2" stroke="rgba(69,10,10,0.44)" stroke-width="1.5"/>' +
            '<path d="M16.2 46.8L18.8 65M26.2 46.8L27.8 66.8M35.5 46.8L36.2 67.5M44.5 46.8L43.8 67.5M54.5 46.8L52.5 66.8M63.8 46.8L61.2 65" stroke="rgba(254,202,202,0.34)" stroke-width="1.1"/>' +
          '</g>' +
          '<g data-layer="highlights">' +
            '<path d="M23 36C24.4 23.8 30.6 17.2 40 16.5" stroke="url(#' + u + 'h)" stroke-width="5.6" stroke-linecap="round"/>' +
            '<circle cx="47" cy="19.6" r="2.6" fill="#fff7ed" opacity="0.84"/>' +
          '</g>' +
        '</svg>'
      );
    }
    if (symId === 4) {
      // e1) Valge šokolaadi 3D-südamik (#fffef9 -> #e8d5b5) metallik-suhkrupärliga (6×6)
      return (
        '<svg class="pm-sdk-sym-svg" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
          '<defs>' +
            '<radialGradient id="' + u + 'sh" cx="50%" cy="50%" r="50%">' +
              '<stop offset="0%" stop-color="#1b0b05" stop-opacity="0.44"/><stop offset="100%" stop-color="#1b0b05" stop-opacity="0"/>' +
            '</radialGradient>' +
            '<radialGradient id="' + u + 'ht" cx="34%" cy="28%" r="72%">' +
              '<stop offset="0%" stop-color="#fffef9"/><stop offset="58%" stop-color="#efe2c6"/><stop offset="100%" stop-color="#c9b28a"/>' +
            '</radialGradient>' +
            '<radialGradient id="' + u + 'pr" cx="32%" cy="30%" r="68%">' +
              '<stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="#f7d39c"/><stop offset="100%" stop-color="#92601a"/>' +
            '</radialGradient>' +
            '<clipPath id="' + u + 'cl"><path d="M40 65.5C40 65.5 11.8 48.8 11.8 29.4C11.8 19 20 11.8 29 11.8C34.8 11.8 38.5 15.2 40 19.2C41.5 15.2 45.2 11.8 51 11.8C60 11.8 68.2 19 68.2 29.4C68.2 48.8 40 65.5 40 65.5Z"/></clipPath>' +
          '</defs>' +
          '<g data-layer="shadow"><ellipse cx="40" cy="68.5" rx="25" ry="6" fill="url(#' + u + 'sh)"/></g>' +
          '<g data-layer="base">' +
            '<path d="M40 65.5C40 65.5 11.8 48.8 11.8 29.4C11.8 19 20 11.8 29 11.8C34.8 11.8 38.5 15.2 40 19.2C41.5 15.2 45.2 11.8 51 11.8C60 11.8 68.2 19 68.2 29.4C68.2 48.8 40 65.5 40 65.5Z" fill="url(#' + u + 'ht)"/>' +
            '<g clip-path="url(#' + u + 'cl)"><g data-layer="surface-light"><ellipse cx="32" cy="24" rx="24" ry="18" fill="#ffffff" opacity="0.34"/></g></g>' +
          '</g>' +
          '<g data-layer="details">' +
            '<path d="M26 55C31.8 59.4 37.2 62.5 40 64C42.8 62.5 48.2 59.4 54 55" stroke="rgba(138,107,66,0.28)" stroke-width="2.4" stroke-linecap="round"/>' +
            '<circle cx="54.4" cy="26.2" r="5.2" fill="rgba(27,11,5,0.24)" transform="translate(0.9 1.4)"/>' +
            '<circle cx="54.4" cy="26.2" r="5.2" fill="url(#' + u + 'pr)"/>' +
          '</g>' +
          '<g data-layer="highlights">' +
            '<path d="M19 28.5C19.4 20.6 24.8 16.8 30.6 17.5" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.92"/>' +
            '<circle cx="52.8" cy="24.5" r="1.5" fill="#ffffff"/>' +
          '</g>' +
        '</svg>'
      );
    }
    // e2) Kookose-šokolaadi trühvel: tumepruun šokolaadipall + eri suunas langevad heledad kookoslaastud (6×6)
    return (
      '<svg class="pm-sdk-sym-svg" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<defs>' +
          '<radialGradient id="' + u + 'sh" cx="50%" cy="50%" r="50%">' +
            '<stop offset="0%" stop-color="#1b0b05" stop-opacity="0.48"/><stop offset="100%" stop-color="#1b0b05" stop-opacity="0"/>' +
          '</radialGradient>' +
          '<radialGradient id="' + u + 'cc" cx="35%" cy="28%" r="70%">' +
            '<stop offset="0%" stop-color="#6b341c"/><stop offset="48%" stop-color="#3c1b0e"/><stop offset="100%" stop-color="#1b0a04"/>' +
          '</radialGradient>' +
          '<clipPath id="' + u + 'cl"><circle cx="40" cy="39" r="27.5"/></clipPath>' +
        '</defs>' +
        '<g data-layer="shadow"><ellipse cx="40" cy="68.5" rx="27.5" ry="6.4" fill="url(#' + u + 'sh)"/></g>' +
        '<g data-layer="base">' +
          '<circle cx="40" cy="39" r="27.5" fill="url(#' + u + 'cc)"/>' +
          '<g clip-path="url(#' + u + 'cl)"><g data-layer="surface-light"><ellipse cx="32" cy="28" rx="22" ry="16" fill="#fff7ed" opacity="0.22"/></g></g>' +
        '</g>' +
        '<g data-layer="details">' +
          '<rect x="21" y="19" width="12" height="4" rx="2" fill="rgba(15,6,3,0.45)" transform="translate(0.8 1.4) rotate(-24 26 20)"/>' +
          '<rect x="21" y="19" width="12" height="4" rx="2" fill="#ffffff" transform="rotate(-24 26 20)"/>' +
          '<rect x="37" y="15" width="12.5" height="4" rx="2" fill="rgba(15,6,3,0.45)" transform="translate(0.8 1.4) rotate(18 43 16)"/>' +
          '<rect x="37" y="15" width="12.5" height="4" rx="2" fill="#e2e8f0" transform="rotate(18 43 16)"/>' +
          '<rect x="52" y="24" width="11.2" height="3.8" rx="1.9" fill="rgba(15,6,3,0.45)" transform="translate(0.8 1.4) rotate(48 57 25)"/>' +
          '<rect x="52" y="24" width="11.2" height="3.8" rx="1.9" fill="#ffffff" transform="rotate(48 57 25)"/>' +
          '<rect x="15" y="31" width="12.5" height="4" rx="2" fill="rgba(15,6,3,0.45)" transform="translate(0.8 1.4) rotate(28 21 32)"/>' +
          '<rect x="15" y="31" width="12.5" height="4" rx="2" fill="#e2e8f0" transform="rotate(28 21 32)"/>' +
          '<rect x="31" y="27" width="13.8" height="4.2" rx="2.1" fill="rgba(15,6,3,0.45)" transform="translate(0.8 1.4) rotate(-14 37 29)"/>' +
          '<rect x="31" y="27" width="13.8" height="4.2" rx="2.1" fill="#ffffff" transform="rotate(-14 37 29)"/>' +
          '<rect x="46" y="34" width="13" height="4" rx="2" fill="rgba(15,6,3,0.45)" transform="translate(0.8 1.4) rotate(-36 52 35)"/>' +
          '<rect x="46" y="34" width="13" height="4" rx="2" fill="#ffffff" transform="rotate(-36 52 35)"/>' +
          '<rect x="17" y="45" width="12.5" height="4" rx="2" fill="rgba(15,6,3,0.45)" transform="translate(0.8 1.4) rotate(-32 23 46)"/>' +
          '<rect x="17" y="45" width="12.5" height="4" rx="2" fill="#ffffff" transform="rotate(-32 23 46)"/>' +
          '<rect x="32" y="41" width="13" height="4.2" rx="2.1" fill="rgba(15,6,3,0.45)" transform="translate(0.8 1.4) rotate(22 39 43)"/>' +
          '<rect x="32" y="41" width="13" height="4.2" rx="2.1" fill="#e2e8f0" transform="rotate(22 39 43)"/>' +
          '<rect x="51" y="46" width="11.8" height="3.8" rx="1.9" fill="rgba(15,6,3,0.45)" transform="translate(0.8 1.4) rotate(14 56 47)"/>' +
          '<rect x="51" y="46" width="11.8" height="3.8" rx="1.9" fill="#ffffff" transform="rotate(14 56 47)"/>' +
          '<rect x="26" y="55" width="12.5" height="3.8" rx="1.9" fill="rgba(15,6,3,0.45)" transform="translate(0.8 1.4) rotate(12 32 56)"/>' +
          '<rect x="26" y="55" width="12.5" height="3.8" rx="1.9" fill="#e2e8f0" transform="rotate(12 32 56)"/>' +
          '<rect x="42" y="54" width="11.8" height="3.8" rx="1.9" fill="rgba(15,6,3,0.45)" transform="translate(0.8 1.4) rotate(-20 48 55)"/>' +
          '<rect x="42" y="54" width="11.8" height="3.8" rx="1.9" fill="#ffffff" transform="rotate(-20 48 55)"/>' +
        '</g>' +
        '<g data-layer="highlights">' +
          '<circle cx="29" cy="23" r="1.4" fill="#fff7ed" opacity="0.65"/>' +
          '<circle cx="48" cy="29" r="1.3" fill="#fff7ed" opacity="0.58"/>' +
        '</g>' +
      '</svg>'
    );
  }

  const SYMBOLS = Object.freeze([
    { id: 0, label: 'Spritsitud piimašokolaad', icon: renderSymbolSvg(0) },
    { id: 1, label: 'Pähklipralinee', icon: renderSymbolSvg(1) },
    { id: 2, label: 'Triibuline valge šokolaad', icon: renderSymbolSvg(2) },
    { id: 3, label: 'Märgiga pralinee', icon: renderSymbolSvg(3) },
    { id: 4, label: 'Vaarikasüda', icon: renderSymbolSvg(4) },
    { id: 5, label: 'Tume šokolaad pistaatsiaga', icon: renderSymbolSvg(5) }
  ]);

  const LB_KEY = 'ad_sudoku_lb_v1';
  const DEFAULT_LB = Object.freeze([
    { name: 'Kärt V.', score: 920, timeSec: 16 },
    { name: 'Romet K.', score: 840, timeSec: 22 },
    { name: 'Sandra L.', score: 760, timeSec: 28 },
    { name: 'Oskar T.', score: 680, timeSec: 34 },
    { name: 'Liina V.', score: 590, timeSec: 42 }
  ]);

  function escHtml(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function loadLeaderboard() {
    try {
      const raw = Core.safeStorage
        ? Core.safeStorage.get(LB_KEY)
        : (window.localStorage && window.localStorage.getItem(LB_KEY));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof Core.sanitizeLeaderboardRows === 'function') {
          return Core.sanitizeLeaderboardRows(parsed, DEFAULT_LB, 8);
        }
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch (_) {}
    return DEFAULT_LB.map(function (r) { return Object.assign({}, r); });
  }

  function saveLeaderboard(rows) {
    const data = JSON.stringify(rows.slice(0, 8));
    if (Core.safeStorage) {
      Core.safeStorage.set(LB_KEY, data);
    } else {
      try {
        if (window.localStorage) window.localStorage.setItem(LB_KEY, data);
      } catch (_) {}
    }
  }

  function shuffleArr(arr) {
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function generatePuzzle(boardSize, difficulty) {
    const size = Number(boardSize) === 6 ? 6 : 4;
    const diff = difficulty === 'hard' ? 'hard' : 'easy';
    const boxRows = 2;
    const boxCols = size === 6 ? 3 : 2;
    const perm = shuffleArr(Array.from({ length: size }, function (_, i) { return i; }));

    const base = size === 6
      ? [
          [0, 1, 2, 3, 4, 5],
          [3, 4, 5, 0, 1, 2],
          [1, 2, 0, 4, 5, 3],
          [4, 5, 3, 1, 2, 0],
          [2, 0, 1, 5, 3, 4],
          [5, 3, 4, 2, 0, 1]
        ]
      : [
          [0, 1, 2, 3],
          [2, 3, 0, 1],
          [1, 0, 3, 2],
          [3, 2, 1, 0]
        ];

    let rows = base.map(function (r) { return r.map(function (v) { return perm[v]; }); });

    // Sega read alaplokkide sees ja plokiridade vahel
    const bandCount = size / boxRows;
    const bandOrder = shuffleArr(Array.from({ length: bandCount }, function (_, i) { return i; }));
    const nextRows = [];
    for (let b = 0; b < bandOrder.length; b += 1) {
      const startR = bandOrder[b] * boxRows;
      const bandRows = rows.slice(startR, startR + boxRows);
      if (Math.random() < 0.5) bandRows.reverse();
      for (let k = 0; k < bandRows.length; k += 1) nextRows.push(bandRows[k]);
    }
    rows = nextRows;

    // Sega veerud alaplokkide sees ja plokiveergude vahel
    const stackCount = size / boxCols;
    const stackOrder = shuffleArr(Array.from({ length: stackCount }, function (_, i) { return i; }));
    const colOrder = [];
    for (let s = 0; s < stackOrder.length; s += 1) {
      const startC = stackOrder[s] * boxCols;
      const stackCols = shuffleArr(Array.from({ length: boxCols }, function (_, idx) { return startC + idx; }));
      for (let k = 0; k < stackCols.length; k += 1) colOrder.push(stackCols[k]);
    }
    rows = rows.map(function (r) {
      return colOrder.map(function (ci) { return r[ci]; });
    });

    // Raskustaseme põhine vihjeruutude arv:
    // Kerge: 4×4 -> 10/16 vihjet (6 tühja), 6×6 -> 24/36 vihjet (12 tühja)
    // Raske: 4×4 -> 6/16 vihjet (10 tühja), 6×6 -> 14/36 vihjet (22 tühja)
    const given = Array.from({ length: size }, function () {
      return Array.from({ length: size }, function () { return false; });
    });
    const givensPerBlock = size === 6
      ? (diff === 'hard' ? 2 : 4)
      : (diff === 'hard' ? 1 : 2);
    const extraGivens = diff === 'hard' ? 2 : (size === 4 ? 2 : 0);
    const remainingCells = [];
    for (let br = 0; br < size; br += boxRows) {
      for (let bc = 0; bc < size; bc += boxCols) {
        const cells = [];
        for (let rr = br; rr < br + boxRows; rr += 1) {
          for (let cc = bc; cc < bc + boxCols; cc += 1) {
            cells.push([rr, cc]);
          }
        }
        shuffleArr(cells);
        for (let g = 0; g < cells.length; g += 1) {
          if (g < givensPerBlock) {
            given[cells[g][0]][cells[g][1]] = true;
          } else {
            remainingCells.push(cells[g]);
          }
        }
      }
    }
    if (extraGivens > 0 && remainingCells.length > 0) {
      shuffleArr(remainingCells);
      for (let e = 0; e < Math.min(extraGivens, remainingCells.length); e += 1) {
        given[remainingCells[e][0]][remainingCells[e][1]] = true;
      }
    }

    const grid = rows.map(function (r, ri) {
      return r.map(function (v, ci) { return given[ri][ci] ? v : null; });
    });

    // Taga ühene lahendus: kui lahendeid on rohkem kui üks, lisa üksikuid vihjeid kuni lahendus on ühene
    function countSolutions(g) {
      let sols = 0;
      function dfs() {
        let er = -1, ec = -1;
        for (let r = 0; r < size && er < 0; r += 1) {
          for (let c = 0; c < size; c += 1) {
            if (g[r][c] === null) { er = r; ec = c; break; }
          }
        }
        if (er < 0) { sols += 1; return; }
        for (let v = 0; v < size; v += 1) {
          if (!hasConflict(g, er, ec, v, size, boxRows, boxCols)) {
            g[er][ec] = v;
            dfs();
            g[er][ec] = null;
            if (sols >= 2) return;
          }
        }
      }
      dfs();
      return sols;
    }
    const hiddenCells = [];
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if (!given[r][c]) hiddenCells.push([r, c]);
      }
    }
    shuffleArr(hiddenCells);
    for (let k = 0; k < hiddenCells.length && countSolutions(grid) > 1; k += 1) {
      const hr = hiddenCells[k][0], hc = hiddenCells[k][1];
      given[hr][hc] = true;
      grid[hr][hc] = rows[hr][hc];
    }

    return { size: size, difficulty: diff, boxRows: boxRows, boxCols: boxCols, solution: rows, grid: grid, given: given };
  }

  function hasConflict(grid, r, c, val, size, boxRows, boxCols) {
    if (val === null) return false;
    const n = size || grid.length || 4;
    const bR = boxRows || 2;
    const bC = boxCols || (n === 6 ? 3 : 2);
    for (let i = 0; i < n; i += 1) {
      if (i !== c && grid[r][i] === val) return true;
      if (i !== r && grid[i][c] === val) return true;
    }
    const br = Math.floor(r / bR) * bR;
    const bc = Math.floor(c / bC) * bC;
    for (let rr = br; rr < br + bR; rr += 1) {
      for (let cc = bc; cc < bc + bC; cc += 1) {
        if ((rr !== r || cc !== c) && grid[rr][cc] === val) return true;
      }
    }
    return false;
  }

  function spawnConfetti(containerEl) {
    if (!containerEl || typeof window.requestAnimationFrame !== 'function') return null;
    if (Core.prefersReducedMotion ? Core.prefersReducedMotion() : (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return null;

    const canvas = document.createElement('canvas');
    canvas.className = 'pm-kohuke-confetti';
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:30;';
    containerEl.appendChild(canvas);

    const ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) {
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      return null;
    }

    const rect = containerEl.getBoundingClientRect ? containerEl.getBoundingClientRect() : { width: 320, height: 320 };
    canvas.width = Math.max(1, rect.width || 320);
    canvas.height = Math.max(1, rect.height || 320);

    const palette = ['#f5d08a', '#d99b38', '#fffbeb', '#be123c', '#fda4af', '#7c192c'];
    const items = [];
    for (let i = 0; i < 44; i += 1) {
      items.push({
        x: Math.random() * canvas.width,
        y: -20 - Math.random() * canvas.height * 0.4,
        vx: (Math.random() - 0.5) * 2.2,
        vy: 2.3 + Math.random() * 3.2,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.16,
        phase: Math.random() * Math.PI * 2,
        color: palette[i % palette.length]
      });
    }

    const start = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    let rafId = 0;
    let stopped = false;

    function cleanup() {
      if (stopped) return;
      stopped = true;
      if (rafId && typeof window.cancelAnimationFrame === 'function') window.cancelAnimationFrame(rafId);
      rafId = 0;
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    }

    function frame(now) {
      if (stopped) return;
      const elapsed = now - start;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = 1;
      let visible = false;
      const limit = canvas.height + 40;
      for (let i = 0; i < items.length; i += 1) {
        const p = items[i];
        p.x += p.vx + Math.sin(now * 0.004 + p.phase) * 0.6;
        p.y += p.vy;
        p.rot += p.vRot;
        if (p.y <= limit) visible = true;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        const flip = Math.max(0.25, Math.abs(Math.cos(p.rot * 1.4)));
        ctx.fillRect(-p.w / 2, (-p.h * flip) / 2, p.w, p.h * flip);
        ctx.restore();
      }
      if (visible && elapsed < 6500) rafId = window.requestAnimationFrame(frame);
      else cleanup();
    }

    rafId = window.requestAnimationFrame(frame);
    return cleanup;
  }

  function mount(target, options) {
    const containerEl = Core.resolveContainer(target);
    if (!containerEl) return null;

    const opts = options || {};
    const panelHost = containerEl.closest ? containerEl.closest('.pm-gm-panel--sudoku') : null;
    // Üks ruudustiku märkidest võib olla kliendi oma (logo või toode).
    // Ruumilised kommid, kui brauser oskab WebGL2. Muidu jäävad joonistatud kommid.
    let candy3d = opts.candy3d && AdModules.Candy3D ? AdModules.Candy3D.create(Object.assign({ root: containerEl, onFail: function () { candy3d.destroy(); candy3d = null; if (!destroyed) renderShell(); } }, opts.candy3d)) : null;

    const box = opts.box || null;   // kommikarbi teema: { title, mark, name }
    const EMPTY = 6;                 // tühi paberalus

    function emptyCell() { return candy3d ? candy3d.html(EMPTY) : ''; }

    function symbolSvg(id) {
      if (candy3d) return candy3d.html(id);
      return opts.brandSymbol && Number(id) === 3 ? opts.brandSymbol.icon : renderSymbolSvg(id);
    }
    let boardSize = Number(opts.boardSize) === 6 ? 6 : 4;
    let difficulty = opts.difficulty === 'hard' ? 'hard' : 'easy';
    let puzzle = generatePuzzle(boardSize, difficulty);
    let scoredCells = {};
    let moveHistory = [];
    let selected = null; // { r, c }
    let score = 0;
    let displayedScore = 0;
    let moves = 0;
    let mistakeCount = 0;
    let roundStartTs = 0;
    let elapsedSec = 0;
    let endPhase = 'play'; // 'play' | 'win-score' | 'leaderboard'
    let savedName = '';
    let addedToBoard = false;
    let clockId = null;
    let scoreRafId = null;
    let lightRafId = null;
    let lightAngle = -0.6;
    let lightLastTs = 0;
    let winTimer = null;
    let boardSwapRafId = null;
    let boardSwapTimer = null;
    let stopConfettiFn = null;
    let cleanupDragFn = null;
    let sessionSeq = 0;
    let destroyed = false;

    function formatClock(sec) {
      const s = Math.max(0, Math.floor(sec || 0));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
    }

    function stopClock() {
      if (clockId) {
        clearInterval(clockId);
        clockId = null;
      }
    }

    function stopScoreRoll() {
      if (scoreRafId && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(scoreRafId);
      }
      scoreRafId = null;
    }

    function clearBoardSwapAnim() {
      if (boardSwapRafId && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(boardSwapRafId);
      }
      boardSwapRafId = null;
      if (boardSwapTimer) {
        clearTimeout(boardSwapTimer);
        boardSwapTimer = null;
      }
    }

    function stopOrbitLight() {
      if (lightRafId && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(lightRafId);
      }
      lightRafId = null;
      lightLastTs = 0;
    }

    function startOrbitLight() {
      stopOrbitLight();
      if (destroyed || !containerEl) return;
      if (Core.prefersReducedMotion && Core.prefersReducedMotion()) return;
      if (typeof window.requestAnimationFrame !== 'function') return;

      const sid = sessionSeq;
      function stepLight(now) {
        if (destroyed || sid !== sessionSeq) {
          lightRafId = null;
          return;
        }
        const isExiting = Boolean(panelHost && panelHost.classList && panelHost.classList.contains('is-exiting'));
        if (document.hidden || isExiting) {
          lightLastTs = now;
          lightRafId = window.requestAnimationFrame(stepLight);
          return;
        }
        const dt = lightLastTs ? Math.min(0.033, Math.max(0.001, (now - lightLastTs) / 1000)) : 0.016;
        lightLastTs = now;
        lightAngle = (lightAngle + dt * 0.78) % (Math.PI * 2);

        const cosA = Math.cos(lightAngle);
        const sinA = Math.sin(lightAngle);
        const lx = (50 + cosA * 32).toFixed(1) + '%';
        const ly = (48 + sinA * 32).toFixed(1) + '%';
        const sx = (50 - cosA * 34).toFixed(1) + '%';
        const sy = (50 - sinA * 34).toFixed(1) + '%';

        const rootNode = containerEl.querySelector('.pm-sdk-root');
        if (rootNode && rootNode.style) {
          rootNode.style.setProperty('--sdk-lx', lx);
          rootNode.style.setProperty('--sdk-ly', ly);
          rootNode.style.setProperty('--sdk-sx', sx);
          rootNode.style.setProperty('--sdk-sy', sy);
        }
        lightRafId = window.requestAnimationFrame(stepLight);
      }
      lightRafId = window.requestAnimationFrame(stepLight);
    }

    function clearTimers() {
      stopClock();
      stopScoreRoll();
      stopOrbitLight();
      clearBoardSwapAnim();
      if (winTimer) {
        clearTimeout(winTimer);
        winTimer = null;
      }
      if (typeof stopConfettiFn === 'function') {
        stopConfettiFn();
        stopConfettiFn = null;
      }
      if (typeof cleanupDragFn === 'function') {
        cleanupDragFn();
        cleanupDragFn = null;
      }
    }

    function paintClock() {
      const el = containerEl.querySelector('[data-sdk-time]');
      if (el) el.textContent = formatClock(elapsedSec);
    }

    function startClockIfNeeded() {
      if (destroyed || roundStartTs > 0) return;
      roundStartTs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      const sid = sessionSeq;
      stopClock();
      clockId = setInterval(function () {
        if (destroyed || sid !== sessionSeq) {
          stopClock();
          return;
        }
        const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        const nextSec = Math.floor((now - roundStartTs) / 1000);
        if (nextSec !== elapsedSec) {
          elapsedSec = nextSec;
          paintClock();
        }
      }, 250);
    }

    function animateScoreRoll(targetScore) {
      stopScoreRoll();
      const el = containerEl.querySelector('[data-sdk-score]');
      const startVal = displayedScore;
      const endVal = Math.max(0, Math.round(Number(targetScore) || 0));
      if (!el || startVal === endVal || typeof window.requestAnimationFrame !== 'function') {
        displayedScore = endVal;
        if (el) el.textContent = endVal + ' pt';
        return;
      }
      const sid = sessionSeq;
      const startTime = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      function step(now) {
        if (destroyed || sid !== sessionSeq) {
          scoreRafId = null;
          return;
        }
        const t = Math.min(1, Math.max(0, (now - startTime) / 280));
        const eased = 1 - Math.pow(1 - t, 3);
        const cur = Math.round(startVal + (endVal - startVal) * eased);
        displayedScore = cur;
        el.textContent = cur + ' pt';
        if (t < 1) scoreRafId = window.requestAnimationFrame(step);
        else {
          displayedScore = endVal;
          el.textContent = endVal + ' pt';
          scoreRafId = null;
        }
      }
      scoreRafId = window.requestAnimationFrame(step);
    }

    function spawnFloat(delta) {
      const wrap = containerEl.querySelector('[data-sdk-score-wrap]');
      if (!wrap || !delta) return;
      const badge = document.createElement('span');
      badge.className = 'pm-score-float ' + (delta > 0 ? 'pm-score-float--plus' : 'pm-score-float--minus');
      badge.textContent = (delta > 0 ? '+' : '') + delta;
      wrap.appendChild(badge);
      if (typeof badge.addEventListener === 'function') {
        badge.addEventListener('animationend', function () {
          if (badge.parentNode) badge.parentNode.removeChild(badge);
        }, { once: true });
      }
    }

    function buildResult() {
      const code = score >= 800 ? 'SUDOKU25' : (score >= 550 ? 'SUDOKU15' : 'SUDOKU10');
      return {
        module: 'sudoku-game',
        score: score,
        moves: moves,
        elapsedSec: elapsedSec,
        completed: endPhase !== 'play',
        rewardCode: code
      };
    }

    function isSolved() {
      const n = puzzle.size;
      for (let r = 0; r < n; r += 1) {
        for (let c = 0; c < n; c += 1) {
          const v = puzzle.grid[r][c];
          if (v === null || hasConflict(puzzle.grid, r, c, v, n, puzzle.boxRows, puzzle.boxCols)) return false;
        }
      }
      return true;
    }

    function lidHtml() {
      return '<i class="sdk-lid__r"></i><i class="sdk-lid__r sdk-lid__r--v"></i><svg class="sdk-lid__bow" viewBox="0 0 200 120"><path d="M100 62C70 8 16 2 12 36c-3 30 46 42 88 30z"/><path d="M100 62c30-54 84-60 88-26 3 30-46 42-88 30z"/><path d="M96 68 62 116l20-6 8 10 18-48zM104 68l34 48-20-6-8 10-18-48z"/><rect x="84" y="46" width="32" height="34" rx="10"/></svg>' +
        '<span class="sdk-lid__mark"><svg viewBox="0 0 84 84">' + box.mark + '</svg></span>';
    }

    function say(text) { const el = containerEl.querySelector('[data-sdk-rule]'); if (el) el.textContent = text; }

    function transitionToEnd() {
      if (destroyed) return;
      stopClock();
      const gridEl = containerEl.querySelector('[data-sdk-grid]');
      const palEl = containerEl.querySelector('[data-sdk-palette]');
      const footEl = containerEl.querySelector('[data-sdk-footer]');
      const root = containerEl.querySelector('.pm-sdk-root');
      if (box && root) root.classList.add('is-closing');   // kaas peale
      else if (gridEl) gridEl.classList.add('is-exiting-to-end');
      if (palEl) palEl.classList.add('is-exiting-to-end');
      if (footEl) footEl.classList.add('is-exiting-to-end');

      if (typeof stopConfettiFn === 'function') stopConfettiFn();
      stopConfettiFn = spawnConfetti(panelHost || containerEl);

      const sid = sessionSeq;
      if (winTimer) clearTimeout(winTimer);
      winTimer = setTimeout(function () {
        winTimer = null;
        if (destroyed || sid !== sessionSeq) return;
        if (gridEl) gridEl.classList.remove('is-exiting-to-end');
        if (palEl) palEl.classList.remove('is-exiting-to-end');
        if (footEl) footEl.classList.remove('is-exiting-to-end');
        endPhase = 'win-score';
        if (root) root.classList.remove('is-closing');
        renderEndOverlay();
      }, box ? (matchMedia('(prefers-reduced-motion: reduce)').matches ? 900 : 2600) : 240);
    }

    function isBoardFull() {
      const n = puzzle.size;
      for (let r = 0; r < n; r += 1) {
        for (let c = 0; c < n; c += 1) {
          if (puzzle.grid[r][c] === null) return false;
        }
      }
      return true;
    }

    function countMistakes() {
      const n = puzzle.size;
      let bad = 0;
      for (let r = 0; r < n; r += 1) {
        for (let c = 0; c < n; c += 1) {
          if (puzzle.given[r][c]) continue;
          const v = puzzle.grid[r][c];
          if (v !== null && hasConflict(puzzle.grid, r, c, v, n, puzzle.boxRows, puzzle.boxCols)) bad += 1;
        }
      }
      return bad;
    }

    function syncGridDom(popKey) {
      if (destroyed) return;
      animateScoreRoll(score);
      containerEl.querySelectorAll('[data-sdk-cell]').forEach(function (btn) {
        const parts = btn.getAttribute('data-sdk-cell').split(':');
        const r = Number(parts[0]);
        const c = Number(parts[1]);
        const v = puzzle.grid[r][c];
        const isSel = Boolean(selected && selected.r === r && selected.c === c);
        const curSym = btn.getAttribute('data-sdk-val');
        const nextSym = v !== null ? String(v) : '';
        if (curSym !== nextSym) {
          btn.setAttribute('data-sdk-val', nextSym);
          btn.innerHTML = v !== null ? symbolSvg(v) : emptyCell();
        }
        btn.classList.toggle('is-selected', isSel);
        // Ära reeda asetamisel kohe punase veaindikaatoriga vale ruutu
        btn.classList.remove('is-conflict');
        if (popKey === r + ':' + c && v !== null) {
          btn.classList.remove('is-valid-pop');
          void btn.offsetWidth;
          btn.classList.add('is-valid-pop');
        }
      });
      const undoBtn = containerEl.querySelector('[data-sdk-undo]');
      if (undoBtn) {
        undoBtn.disabled = moveHistory.length === 0 || endPhase !== 'play';
      }
    }

    function checkBoardWithRisk() {
      if (destroyed || endPhase !== 'play') return;
      const bad = countMistakes();
      if (bad > 0) {
        const penalty = bad * 15;
        const prev = score;
        score = Math.max(0, score - penalty);
        const delta = score - prev;
        if (delta !== 0) {
          spawnFloat(delta);
          animateScoreRoll(score);
          Core.emit(containerEl, 'scorechange', { module: 'sudoku-game', score: score, delta: delta }, opts.onScoreChange);
        } else {
          spawnFloat(-penalty);
        }
        if (Core.Sound) Core.Sound.play('miss');
        say((bad === 1 ? 'Üks komm kordub' : bad + ' kommi korduvad') + ' reas, veerus või karbi osas. −' + penalty + ' pt');
      } else if (isSolved()) {
        finishWin();
      } else {
        if (Core.Sound) Core.Sound.play('match', 1);
        const left = puzzle.grid.reduce(function (a, row) { return a + row.filter(function (v) { return v === null; }).length; }, 0);
        say('Seni on kõik õige. Veel ' + left + (left === 1 ? ' komm.' : ' kommi.'));
      }
    }

    function finishWin() {
      stopClock();
      if (Core.Sound) Core.Sound.play('win');
      if (roundStartTs > 0) {
        const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        elapsedSec = Math.max(elapsedSec, Math.floor((now - roundStartTs) / 1000));
        paintClock();
      }
      const accuracyBonus = mistakeCount === 0 ? 120 : 0;
      const timeBonus = Math.max(80, 320 - elapsedSec * 4) + accuracyBonus;
      score += timeBonus;
      spawnFloat(timeBonus);
      animateScoreRoll(score);
      Core.emit(containerEl, 'scorechange', { module: 'sudoku-game', score: score, delta: timeBonus }, opts.onScoreChange);
      Core.emit(containerEl, 'complete', buildResult(), opts.onComplete);
      transitionToEnd();
    }

    function undoLastMove() {
      if (destroyed || endPhase !== 'play' || moveHistory.length === 0) return;
      const last = moveHistory.pop();
      if (!last || puzzle.given[last.r][last.c]) {
        syncGridDom();
        return;
      }
      // Eemaldab/taastab ruudu sisu, kuid valesti panemise miinuspunktid jäävad skoori sisse alles
      puzzle.grid[last.r][last.c] = last.prevVal;
      selected = { r: last.r, c: last.c };
      syncGridDom();
    }

    function placeSymbol(symId) {
      if (destroyed || endPhase !== 'play' || !selected) return;
      const r = selected.r;
      const c = selected.c;
      if (puzzle.given[r][c]) return;

      const prevVal = puzzle.grid[r][c];
      if (prevVal === symId) return;

      startClockIfNeeded();
      if (symId !== null) {
        moveHistory.push({ r: r, c: c, prevVal: prevVal });
      }
      puzzle.grid[r][c] = symId;
      moves += 1;

      const key = r + ':' + c;
      if (symId !== null) {
        const isValidPlacement =
          !hasConflict(puzzle.grid, r, c, symId, puzzle.size, puzzle.boxRows, puzzle.boxCols) &&
          puzzle.solution[r][c] === symId;
        if (isValidPlacement) {
          if (!scoredCells[key]) {
            scoredCells[key] = true;
            score += 60;
            animateScoreRoll(score);
            Core.emit(containerEl, 'scorechange', { module: 'sudoku-game', score: score, delta: 60 }, opts.onScoreChange);
          }
        } else {
          // Vale paigutus: rakenda miinuspunktid (ilma ruudul punast veavihjet näitamata; Undo ei tühista miinuseid)
          mistakeCount += 1;
          const prevScore = score;
          score = Math.max(0, score - 15);
          const delta = score - prevScore;
          animateScoreRoll(score);
          if (delta !== 0) {
            Core.emit(containerEl, 'scorechange', { module: 'sudoku-game', score: score, delta: delta }, opts.onScoreChange);
          }
        }
      }

      syncGridDom(key);

      if (isSolved()) {
        finishWin();
      } else if (isBoardFull()) {
        checkBoardWithRisk();
      }
    }

    function buildBoardRows() {
      const base = loadLeaderboard().filter(function (r) { return !r.isYou; });
      const merged = base.concat([{ name: savedName || 'Sina', score: score, timeSec: elapsedSec, isYou: true }]);
      merged.sort(function (a, b) {
        if (b.score !== a.score) return b.score - a.score;
        return (a.timeSec || 0) - (b.timeSec || 0);
      });
      return merged.slice(0, 5);
    }

    function renderEndOverlay() {
      if (destroyed) return;
      const gridEl = containerEl.querySelector('[data-sdk-grid]');
      const palEl = containerEl.querySelector('[data-sdk-palette]');
      const footEl = containerEl.querySelector('[data-sdk-footer]');
      const endStage = containerEl.querySelector('[data-sdk-end-stage]');
      if (!endStage) return;

      if (endPhase === 'play') {
        endStage.setAttribute('hidden', '');
        endStage.innerHTML = '';
        if (gridEl) gridEl.removeAttribute('hidden');
        if (palEl) palEl.removeAttribute('hidden');
        if (footEl) footEl.removeAttribute('hidden');
        return;
      }

      if (gridEl) gridEl.setAttribute('hidden', '');
      if (palEl) palEl.setAttribute('hidden', '');
      if (footEl) footEl.setAttribute('hidden', '');
      endStage.removeAttribute('hidden');

      const res = buildResult();
      const timeStr = formatClock(elapsedSec);

      if (endPhase === 'win-score') {
        endStage.innerHTML =
          '<div class="pm-memo-end-card">' +
            (box ? '<div class="sdk-gift sdk-lid">' + lidHtml() + '</div>' : '') +
            '<h4 class="pm-memo-end-title">' + (box ? 'Sinu kommikarp on valmis!' : 'Sudoku lahendatud!') + '</h4>' +
            '<div class="pm-memo-end-score">' + res.score + ' pt</div>' +
            '<div class="pm-memo-end-meta">' +
              '<span class="pm-memo-end-pill">Käigud: ' + res.moves + '</span>' +
              '<span class="pm-memo-end-pill">Aeg: ' + timeStr + '</span>' +
            '</div>' +
            '<div class="pm-memo-end-actions">' +
              '<button type="button" class="pm-sdk-cta" data-sdk-to-board>Edetabel</button>' +
              '<button type="button" class="pm-sdk-reset" data-sdk-end-restart>Mängi uuesti</button>' +
            '</div>' +
          '</div>';

        const toBoard = endStage.querySelector('[data-sdk-to-board]');
        if (toBoard) {
          toBoard.addEventListener('click', function () {
            endPhase = 'leaderboard';
            renderEndOverlay();
          });
        }
        const rest = endStage.querySelector('[data-sdk-end-restart]');
        if (rest) rest.addEventListener('click', reset);
        return;
      }

      const rowsHtml = buildBoardRows().map(function (r, idx) {
        return (
          '<tr class="' + (r.isYou ? 'is-you' : '') + '">' +
            '<td>#' + (idx + 1) + '</td>' +
            '<td>' + escHtml(r.name) + (r.isYou ? ' (Sina)' : '') + '</td>' +
            '<td>' + r.score + ' pt</td>' +
            '<td>' + formatClock(r.timeSec) + '</td>' +
          '</tr>'
        );
      }).join('');

      endStage.innerHTML =
        '<div class="pm-memo-end-card">' +
          '<h4 class="pm-memo-end-title">Võitsid!</h4>' +
          '<div class="pm-memo-end-meta">' +
            '<span class="pm-memo-end-pill">' + res.score + ' pt</span>' +
            '<span class="pm-memo-end-pill">Aeg: ' + timeStr + '</span>' +
            '<span class="pm-memo-end-pill">Kood: ' + res.rewardCode + '</span>' +
          '</div>' +
          (!addedToBoard
            ? '<form class="pm-memo-lb-form" data-sdk-lb-form>' +
                '<input type="text" class="pm-memo-lb-input" data-sdk-lb-name value="' + escHtml(savedName) + '" placeholder="Sinu nimi" maxlength="24" aria-label="Sinu nimi" />' +
                '<button type="submit" class="pm-memo-lb-add">Lisa edetabelisse</button>' +
              '</form>'
            : '') +
          '<table class="pm-memo-lb-table" aria-label="Edetabel">' +
            '<thead><tr><th>Koht</th><th>Osaleja</th><th>Skoor</th><th>Aeg</th></tr></thead>' +
            '<tbody>' + rowsHtml + '</tbody>' +
          '</table>' +
          '<div class="pm-memo-end-actions">' +
            '<button type="button" class="pm-sdk-reset" data-sdk-end-restart>Mängi uuesti</button>' +
            '<button type="button" class="pm-sdk-cta" data-sdk-end-continue>Jätka</button>' +
          '</div>' +
        '</div>';

      const form = endStage.querySelector('[data-sdk-lb-form]');
      if (form) {
        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          const input = form.querySelector('[data-sdk-lb-name]');
          savedName = (input ? String(input.value || '').trim() : '') || 'Sina';
          addedToBoard = true;
          saveLeaderboard(buildBoardRows());
          renderEndOverlay();
        });
      }
      const rest = endStage.querySelector('[data-sdk-end-restart]');
      if (rest) rest.addEventListener('click', reset);
      const cont = endStage.querySelector('[data-sdk-end-continue]');
      if (cont) {
        cont.addEventListener('click', function () {
          clearTimers();
          const result = buildResult();
          if (typeof opts.onContinue === 'function') opts.onContinue(result);
          Core.emit(containerEl, 'continue', { module: 'sudoku-game', result: result });
        });
      }
    }

    function renderShell() {
      if (destroyed) return;
      const n = puzzle.size;
      const bR = puzzle.boxRows;
      const bC = puzzle.boxCols;
      const activeSymbols = SYMBOLS.slice(0, n);
      let cellsHtml = '';
      for (let r = 0; r < n; r += 1) {
        for (let c = 0; c < n; c += 1) {
          const brIdx = Math.floor(r / bR);
          const bcIdx = Math.floor(c / bC);
          const blk = brIdx * (n / bC) + bcIdx;
          const blkAlt = (brIdx + bcIdx) % 2;
          const isGiven = puzzle.given[r][c];
          const v = puzzle.grid[r][c];
          cellsHtml +=
            '<button type="button" class="pm-sdk-cell' + (isGiven ? ' is-given' : '') + (c && c % bC === 0 ? ' is-wall-l' : '') + (r && r % bR === 0 ? ' is-wall-t' : '') + '" ' +
              'data-sdk-cell="' + r + ':' + c + '" data-block="' + blk + '" data-block-alt="' + blkAlt + '" data-sdk-val="' + (v !== null ? v : '') + '" ' +
              'aria-label="Ruut ' + (r + 1) + '-' + (c + 1) + '">' +
              (v !== null ? symbolSvg(v) : emptyCell()) +
            '</button>';
        }
      }

      const paletteHtml = activeSymbols.map(function (s) {
        return (
          '<button type="button" class="pm-sdk-sym-btn pm-sdk-sym-btn--candy" data-sdk-sym="' + s.id + '" title="' + s.label + '" aria-label="' + s.label + '">' +
            '<span class="pm-sdk-sym-tray" aria-hidden="true"></span>' +
            '<span class="pm-sdk-sym-candy" data-sdk-sheen>' + symbolSvg(s.id) + '</span>' +
          '</button>'
        );
      }).join('');

      containerEl.innerHTML =
        '<div class="pm-sdk-root' + (box ? ' pm-sdk-root--box' : '') + '" data-size="' + n + '">' +
          '<div class="gu-head">' +
            '<h3 class="gu-title">' + Core.escapeHtml((box && box.title) || opts.title || 'Sudoku') + '</h3>' +
            '<span class="gu-stat"><span class="pm-kohuke-score-wrap" data-sdk-score-wrap><strong data-sdk-score>0 pt</strong></span><span data-sdk-time>00:00</span></span>' +
          '</div>' +
          '<div class="pm-sdk-grid" data-sdk-grid data-size="' + n + '">' + cellsHtml + (box ? '<div class="sdk-lid" aria-hidden="true">' + lidHtml() + '</div>' : '') + '</div>' +
          '<div class="pm-sdk-side">' +
            '<p class="pm-sdk-rule" data-sdk-rule aria-live="polite">' + (box ? 'Igas reas, veerus ja karbi osas on iga komm üks kord' : 'Iga komm on reas, veerus ja plokis üks kord') + '</p>' +
            '<div class="pm-sdk-palette" data-sdk-palette data-size="' + n + '">' + paletteHtml + '</div>' +
            '<div class="pm-sdk-tools">' +
              '<button type="button" class="gu-btn" data-sdk-undo disabled>Tagasi</button>' +
              '<button type="button" class="gu-btn" data-sdk-clear>Kustuta</button>' +
              '<button type="button" class="gu-btn gu-btn--main" data-sdk-check>Kontrolli</button>' +
            '</div>' +
            '<div class="gu-bar">' +
              '<div class="gu-seg" role="group" aria-label="Laua suurus">' +
                '<button type="button" class="' + (n === 4 ? 'is-active' : '') + '" data-sdk-size="4" aria-pressed="' + (n === 4) + '">4×4</button>' +
                '<button type="button" class="' + (n === 6 ? 'is-active' : '') + '" data-sdk-size="6" aria-pressed="' + (n === 6) + '">6×6</button>' +
              '</div>' +
              '<div class="gu-seg" role="group" aria-label="Raskus">' +
                '<button type="button" class="' + (difficulty === 'easy' ? 'is-active' : '') + '" data-sdk-diff="easy" aria-pressed="' + (difficulty === 'easy') + '">Kerge</button>' +
                '<button type="button" class="' + (difficulty === 'hard' ? 'is-active' : '') + '" data-sdk-diff="hard" aria-pressed="' + (difficulty === 'hard') + '">Raske</button>' +
              '</div>' +
              '<button type="button" class="gu-btn" data-sdk-restart title="Uus mäng" aria-label="Uus mäng"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.500 12a7.500 7.500 0 1 1-2.200-5.300L19.500 9M19.500 4.500V9H15"/></svg></button>' +
            '</div>' +
          '</div>' +
          '<div class="pm-memo-end-stage" data-sdk-end-stage hidden></div>' +
          '<div class="gu-foot" data-sdk-footer><button type="button" class="gu-link" data-sdk-continue>Vaata vormi</button></div>' +
        '</div>';

      // Mängu alguses ja uue laua loomisel ei ole ükski ruut aktiivne
      selected = null;

      containerEl.querySelectorAll('[data-sdk-size]').forEach(function (sizeBtn) {
        sizeBtn.addEventListener('click', function () {
          const next = Number(sizeBtn.getAttribute('data-sdk-size'));
          if (next === boardSize) return;
          setSize(next);
        });
      });

      containerEl.querySelectorAll('[data-sdk-diff]').forEach(function (diffBtn) {
        diffBtn.addEventListener('click', function () {
          const nextDiff = diffBtn.getAttribute('data-sdk-diff') === 'hard' ? 'hard' : 'easy';
          if (nextDiff === difficulty) return;
          setDifficulty(nextDiff);
        });
      });

      // Kommi sees olev muutuv gradient + hele läige + vastasvari (ja keeruga kommil rotation)
      const reducedMotion = Core.prefersReducedMotion ? Core.prefersReducedMotion() : false;
      function attachCandySheen(hostEl, targetEl) {
        if (candy3d || reducedMotion || !hostEl || !targetEl) return;
        hostEl.addEventListener('pointermove', function (ev) {
          if (destroyed) return;
          const rect = targetEl.getBoundingClientRect ? targetEl.getBoundingClientRect() : null;
          if (!rect || !rect.width || !rect.height) return;
          const nx = Math.max(-0.5, Math.min(0.5, ((ev.clientX - rect.left) / rect.width) - 0.5));
          const ny = Math.max(-0.5, Math.min(0.5, ((ev.clientY - rect.top) / rect.height) - 0.5));
          const swirlDeg = (Math.atan2(ny, nx) * (180 / Math.PI) + 125).toFixed(1);
          targetEl.style.setProperty('--gx', (nx * 11).toFixed(2) + 'px');
          targetEl.style.setProperty('--gy', (ny * 9).toFixed(2) + 'px');
          targetEl.style.setProperty('--grot', (nx * 26).toFixed(1) + 'deg');
          targetEl.style.setProperty('--hx', (nx * 7.5).toFixed(2) + 'px');
          targetEl.style.setProperty('--hy', (ny * 6.5).toFixed(2) + 'px');
          targetEl.style.setProperty('--hrot', (nx * 16).toFixed(1) + 'deg');
          targetEl.style.setProperty('--sx', (-nx * 6.5).toFixed(2) + 'px');
          targetEl.style.setProperty('--sy', (-ny * 4.2).toFixed(2) + 'px');
          targetEl.style.setProperty('--srot', swirlDeg + 'deg');
          targetEl.classList.add('is-sheen-active');
        });
        hostEl.addEventListener('pointerleave', function () {
          targetEl.style.setProperty('--gx', '0px');
          targetEl.style.setProperty('--gy', '0px');
          targetEl.style.setProperty('--grot', '0deg');
          targetEl.style.setProperty('--hx', '0px');
          targetEl.style.setProperty('--hy', '0px');
          targetEl.style.setProperty('--hrot', '0deg');
          targetEl.style.setProperty('--sx', '0px');
          targetEl.style.setProperty('--sy', '0px');
          targetEl.style.setProperty('--srot', '0deg');
          targetEl.classList.remove('is-sheen-active');
        });
      }

      containerEl.querySelectorAll('[data-sdk-cell]').forEach(function (btn) {
        attachCandySheen(btn, btn);
        btn.addEventListener('click', function () {
          if (endPhase !== 'play') return;
          const parts = btn.getAttribute('data-sdk-cell').split(':');
          const r = Number(parts[0]);
          const c = Number(parts[1]);
          if (puzzle.given[r][c]) return;
          const alreadySelected = Boolean(selected && selected.r === r && selected.c === c);
          selected = { r: r, c: c };
          const curVal = puzzle.grid[r][c];
          // Juba valitud täidetud ruudul uuesti klõpsates tühjendatakse see (miinuspunktid jäävad)
          if (alreadySelected && curVal !== null) {
            placeSymbol(null);
            return;
          }
          syncGridDom();
        });
      });

      containerEl.querySelectorAll('[data-sdk-sym]').forEach(function (btn) {
        const symId = Number(btn.getAttribute('data-sdk-sym'));
        const candyEl = btn.querySelector('[data-sdk-sheen]') || btn;
        attachCandySheen(btn, candyEl);
        btn.setAttribute('draggable', 'false');

        btn.addEventListener('pointerdown', function (ev) {
          if (destroyed || endPhase !== 'play') return;
          if (ev.button && ev.button !== 0) return;
          ev.preventDefault();

          const startX = ev.clientX;
          const startY = ev.clientY;
          let isDragging = false;
          let ghostEl = null;
          let hoveredCell = null;

          function clearDropTarget() {
            if (hoveredCell) {
              hoveredCell.classList.remove('is-drop-target');
              hoveredCell = null;
            }
          }

          function findCellAt(x, y) {
            if (!document.elementFromPoint) return null;
            const el = document.elementFromPoint(x, y);
            if (!el || !el.closest) return null;
            const cellBtn = el.closest('[data-sdk-cell]');
            if (!cellBtn || !containerEl.contains(cellBtn) || cellBtn.classList.contains('is-given')) return null;
            return cellBtn;
          }

          function endDrag(dropX, dropY, cancelled) {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('pointercancel', onCancel);
            cleanupDragFn = null;
            btn.classList.remove('is-dragging');
            if (ghostEl && ghostEl.parentNode) ghostEl.parentNode.removeChild(ghostEl);
            ghostEl = null;

            const targetCell = (!cancelled && isDragging) ? findCellAt(dropX, dropY) : null;
            clearDropTarget();

            if (cancelled || destroyed || endPhase !== 'play') return;
            if (!isDragging) {
              // Tavaline klõps/puude -> aseta valitud ruutu
              placeSymbol(symId);
              return;
            }
            if (targetCell) {
              const parts = targetCell.getAttribute('data-sdk-cell').split(':');
              selected = { r: Number(parts[0]), c: Number(parts[1]) };
              placeSymbol(symId);
            }
          }

          function onMove(moveEv) {
            const dx = moveEv.clientX - startX;
            const dy = moveEv.clientY - startY;
            if (!isDragging && (dx * dx + dy * dy) >= 36) {
              isDragging = true;
              btn.classList.add('is-dragging');
              ghostEl = document.createElement('div');
              ghostEl.className = 'pm-sdk-drag-ghost';
              ghostEl.innerHTML = symbolSvg(symId);
              document.body.appendChild(ghostEl);
              if (candy3d) candy3d.touch();
            }
            if (!isDragging) return;
            if (ghostEl) {
              ghostEl.style.transform = 'translate3d(' + (moveEv.clientX - 24) + 'px,' + (moveEv.clientY - 24) + 'px,0)';
            }
            const cell = findCellAt(moveEv.clientX, moveEv.clientY);
            if (cell !== hoveredCell) {
              clearDropTarget();
              if (cell) {
                hoveredCell = cell;
                hoveredCell.classList.add('is-drop-target');
              }
            }
          }

          function onUp(upEv) { endDrag(upEv.clientX, upEv.clientY, false); }
          function onCancel() { endDrag(0, 0, true); }

          cleanupDragFn = onCancel;
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
          window.addEventListener('pointercancel', onCancel);
        });
      });

      const undoBtn = containerEl.querySelector('[data-sdk-undo]');
      if (undoBtn) {
        undoBtn.addEventListener('click', undoLastMove);
      }

      const checkBtn = containerEl.querySelector('[data-sdk-check]');
      if (checkBtn) {
        checkBtn.addEventListener('click', checkBoardWithRisk);
      }

      const clearBtn = containerEl.querySelector('[data-sdk-clear]');
      if (clearBtn) {
        clearBtn.addEventListener('click', function () {
          placeSymbol(null);
        });
      }

      const contBtn = containerEl.querySelector('[data-sdk-continue]');
      if (contBtn) {
        contBtn.addEventListener('click', function () {
          clearTimers();
          const res = buildResult();
          if (typeof opts.onContinue === 'function') opts.onContinue(res);
          Core.emit(containerEl, 'continue', { module: 'sudoku-game', result: res });
        });
      }

      const restBtn = containerEl.querySelector('[data-sdk-restart]');
      if (restBtn) restBtn.addEventListener('click', reset);

      syncGridDom();
    }

    function forceWin() {
      if (destroyed || endPhase !== 'play') return;
      clearTimers();
      const n = puzzle.size;
      for (let r = 0; r < n; r += 1) {
        for (let c = 0; c < n; c += 1) {
          puzzle.grid[r][c] = puzzle.solution[r][c];
        }
      }
      moves = Math.max(moves, n === 6 ? 18 : 8);
      elapsedSec = Math.max(elapsedSec, 15);
      score = Math.max(score, n === 6 ? 1260 : 840);
      displayedScore = score;
      paintClock();
      syncGridDom();
      Core.emit(containerEl, 'scorechange', { module: 'sudoku-game', score: score, delta: score }, opts.onScoreChange);
      Core.emit(containerEl, 'complete', buildResult(), opts.onComplete);
      transitionToEnd();
    }

    function animateBoardResize(prevWidth, growing) {
      if (destroyed || !containerEl) return;
      if (Core.prefersReducedMotion && Core.prefersReducedMotion()) return;
      if (typeof window.requestAnimationFrame !== 'function') return;

      const gridEl = containerEl.querySelector('[data-sdk-grid]');
      const palEl = containerEl.querySelector('[data-sdk-palette]');
      if (!gridEl) return;

      clearBoardSwapAnim();
      const nextRect = gridEl.getBoundingClientRect ? gridEl.getBoundingClientRect() : null;
      let startScale = growing ? 0.86 : 1.14;
      if (prevWidth > 0 && nextRect && nextRect.width > 0) {
        startScale = Math.max(0.78, Math.min(1.24, prevWidth / nextRect.width));
      }

      gridEl.style.transition = 'none';
      gridEl.style.transform = 'scale(' + startScale.toFixed(3) + ')';
      gridEl.style.opacity = '0.36';
      if (palEl) {
        palEl.style.transition = 'none';
        palEl.style.transform = 'scale(' + (growing ? '0.94' : '1.05') + ')';
        palEl.style.opacity = '0.5';
      }

      const sid = sessionSeq;
      boardSwapRafId = window.requestAnimationFrame(function () {
        if (destroyed || sid !== sessionSeq) return;
        boardSwapRafId = window.requestAnimationFrame(function () {
          boardSwapRafId = null;
          if (destroyed || sid !== sessionSeq) return;
          gridEl.style.transition = 'transform 310ms cubic-bezier(0.22, 1, 0.36, 1), opacity 260ms ease';
          gridEl.style.transform = 'scale(1)';
          gridEl.style.opacity = '1';
          if (palEl) {
            palEl.style.transition = 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1), opacity 240ms ease';
            palEl.style.transform = 'scale(1)';
            palEl.style.opacity = '1';
          }
          boardSwapTimer = setTimeout(function () {
            boardSwapTimer = null;
            if (destroyed || sid !== sessionSeq) return;
            gridEl.style.transition = '';
            gridEl.style.transform = '';
            gridEl.style.opacity = '';
            if (palEl) {
              palEl.style.transition = '';
              palEl.style.transform = '';
              palEl.style.opacity = '';
            }
          }, 330);
        });
      });
    }

    function setSize(nextSize) {
      if (destroyed) return;
      const targetSize = Number(nextSize) === 6 ? 6 : 4;
      const growing = targetSize > boardSize;
      const oldGrid = containerEl.querySelector('[data-sdk-grid]');
      const prevWidth = (oldGrid && oldGrid.getBoundingClientRect) ? oldGrid.getBoundingClientRect().width : 0;
      boardSize = targetSize;
      reset();
      animateBoardResize(prevWidth, growing);
    }

    function setDifficulty(nextDiff) {
      if (destroyed) return;
      difficulty = nextDiff === 'hard' ? 'hard' : 'easy';
      reset();
    }

    function reset() {
      if (destroyed) return;
      sessionSeq += 1;
      clearTimers();
      puzzle = generatePuzzle(boardSize, difficulty);
      scoredCells = {};
      moveHistory = [];
      score = 0;
      displayedScore = 0;
      moves = 0;
      mistakeCount = 0;
      roundStartTs = 0;
      elapsedSec = 0;
      endPhase = 'play';
      addedToBoard = false;
      renderShell();
      Core.emit(containerEl, 'scorechange', { module: 'sudoku-game', score: 0, delta: 0 }, opts.onScoreChange);
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      sessionSeq += 1;
      clearTimers();
      if (candy3d) candy3d.destroy();
      if (containerEl) containerEl.innerHTML = '';
      Core.emit(containerEl, 'close', { module: 'sudoku-game' }, opts.onClose);
    }

    renderShell();

    return {
      setSize: setSize,
      setDifficulty: setDifficulty,
      forceWin: forceWin,
      reset: reset,
      destroy: destroy,
      getState: function () { return buildResult(); }
    };
  }

  AdModules.SudokuGame = Object.freeze({
    mount: mount,
    SYMBOLS: SYMBOLS
  });
})(window);
