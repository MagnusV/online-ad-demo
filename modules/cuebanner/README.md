# AdModules.CueBanner (Saatega sünkroonis bänner)

Iseseisev vanilla JS (ES5) moodul: reklaamikihid ilmuvad video peale otseülekande hetkedel ("märguanded"). Moodul ei sõltu päris ülekandest ega sega videot.

## Failid
`cuebanner.js`, `cuebanner.css`, `proovi.html` (`?size=1920x1080`, `?demo=0` peidab demopaneeli), `test.mjs` (`node test.mjs`).
Päris QR-koodi jaoks lae enne moodulit `js/vendor/qrcode.js` (muidu joonistatakse näidismuster).

## Kasutamine
```html
<link rel="stylesheet" href="cuebanner.css">
<div id="host" style="position:relative;width:1180px;height:740px">
  <!-- siia võib panna <video> -->
</div>
<script src="../../js/vendor/qrcode.js"></script>
<script src="cuebanner.js"></script>
<script>
  var cb = AdModules.CueBanner.mount(document.getElementById('host'), {
    demo: true,
    onCue: function (info) { console.log(info.id); }
  });
  cb.cue('tipphetk');                                   // käsitsi
  window.postMessage({ type: 'cue', id: 'tulemus' }, '*'); // väliselt
</script>
```

## Märguannete allikad
1. Ajajoon: `options.timeline = [{at: ms, cue: id}]` (mängib ringi)
2. Demopaneeli nupud
3. `cb.cue(id)` või `window.postMessage({type:'cue', id})` (piira lubatud allikaid: `allowedOrigins: ['https://minu.ee']`)

## Seaded (options)
- `cues`: andmed `{id: {id, kind: 'full'|'lower'|'corner'|'side', durationMs, priority, override: 'replace'|'queue', enter, exit, content}}`
  - `content`: `kicker`, `badge`, `title`, `subtitle`, `options` (küsitlus `[{id,label,percent}]`), `note`, `qrValue`, `qrNote`
- `timeline`, `demo` (vaikimisi sees), `autoplay` (`false` = ajajoon seisab), `background` (`true` lisab tumeda tausta, vaikimisi väljas), `allowedOrigins`
- Sündmused: `onCue({id})`, `onLayerShow({id,kind})`, `onLayerHide({id})`

## Prioriteet
Kõrgema prioriteediga märguanne asendab aktiivse. Sama või madalama prioriteediga läheb järjekorda (`override: 'queue'`) või asendab (`'replace'`, kui prioriteet pole madalam).

## Meetodid
`cue(id)`, `setTime(ms)` (tagasi liikudes tühjendab kihid), `reset()`, `getState()`, `destroy()`.

## Loogika (testitav)
`AdModules.CueBanner.logic`: `nextCues`, `resolveCueAction`, `timelineDuration`.
