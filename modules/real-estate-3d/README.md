# AdModules.RealEstate3D — Uusarendus 3D

Iseseisev ja eksporditav 5-korruselise uusarenduse 3D-reklaamimoodul (Three.js + OrbitControls + 2.5D SVG fallback, 15 korterit koos eraldi 3D-ruumimahtudega, kohene hover korteriplaani pop-up, kahepoolne 3D↔2D ruumivalik, korruse- ja tubade filter ning GDPR-nõusolekuga päringuvorm).

## Kiire integreerimine teise projekti või bännerisse

1. Kopeeri kaust `modules/real-estate-3d/` (`real-estate-3d.js` ja `real-estate-3d.css`).
2. Lisa HTML-i stiilifail ja skriptid (Three.js + OrbitControls on valikulised — nende puudumisel töötab automaatselt interaktiivne 2.5D SVG varulahendus):

```html
<link rel="stylesheet" href="modules/real-estate-3d/real-estate-3d.css" />

<div id="my-3d-banner" style="position:relative;width:100%;aspect-ratio:16/9;"></div>

<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js" defer></script>
<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js" defer></script>
<script src="modules/real-estate-3d/real-estate-3d.js" defer></script>
```

3. Käivita moodul:

```js
const banner = window.AdModules.RealEstate3D.mount('#my-3d-banner', {
  variant: 'full',       // 'full' | 'squeeze' | 'overlay'
  format: 'auto',        // 'auto' | '1:1' | '3:4' | 'portrait' | '4:3'
  onStateChange: (st) => console.log('Olek:', st),
  onSubmit: (payload) => console.log('Päring:', payload),
  onClose: () => console.log('Suletud')
});
```

## Avalik API

- `mount(container, options)` — paigaldab mooduli ja tagastab kontrolleri.
- `setVariant(variant)` — vahetab paigutuse (`'full'`, `'squeeze'`, `'overlay'`, `'zero'`).
- `setFormat(format)` — seab bänneriformaadi (`'auto'`, `'1:1'`, `'3:4'`, `'portrait'`, `'4:3'`).
- `selectUnit(unitId)` — valib korteri (nt `'krt-13'`) või nullib valiku (`null`).
- `reset()` — taastab algvaate, filtrid ja kaamera.
- `destroy()` — peatab `requestAnimationFrame` tsükli, eemaldab kuulajad ning vabastab kõik Three.js geomeetriad, materjalid, tekstuurid ja WebGL konteksti (`.dispose()`).
