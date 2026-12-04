# AdModules Core (`modules/core`)

Ühised kergekaalulised utiliidid ja sümmeetrilised liikumis-keyframe'id kõigi reklaamimoodulite jaoks.

## Failid
- `core.css` — skoopitud `.ad-mod-root` muutujad, sümmeetrilised `translate3d` sisse-/väljaliikumised, opt-in rulluvad numbrid (`.ad-roll` / `[data-roll-number]` / `.is-rolling-number`), `:focus-visible` ja `prefers-reduced-motion`.
- `core.js` — `window.AdModules.Core` (XSS-kaitse `escapeHtml`, `clamp`, `isValidEmail`, `normalizeSafeMediaUrl`, meedia/pildi fallback `buildVisualHtml` + `bindImageFallbacks`, opt-in rulluvad numbrid `setRollText` + `animateNumbers`, sündmuste saatja `emit`, `resolveContainer`).

## Sõltuvused
Puuduvad (puhas CSS + Vanilla JS). Lae alati enne konkreetse mooduli CSS/JS faile.
