# AdModules.Reveal (Enne ja pärast)

Iseseisev vanilla JS (ES5) reklaamibänneri moodul kahe kihi võrdlemiseks libistatava jaotusjoonega. Pilte pole vaja: kolm stseeni (`kook`, `sein`, `maja`) joonistatakse koodis, hiljem saab need asendada päris piltidega.

## Failid
- `reveal.js`, `reveal.css`
- `proovi.html` (proovileht, `?size=1920x1080` määrab konteineri suuruse)

## Kasutamine
```html
<link rel="stylesheet" href="reveal.css">
<div id="banner" style="width:1180px;height:740px"></div>
<script src="reveal.js"></script>
<script>
  var instance = AdModules.Reveal.mount(document.getElementById('banner'), {
    scene: 'kook',
    cta: { label: 'Telli värske kook', href: '#tellimus' },
    onChange: function (data) { console.log(data.position); },
    onCtaClick: function (event, info) { console.log(info); }
  });
</script>
```

## Seaded (options)
- `scene`: `'kook'` | `'sein'` | `'maja'` (vaikimisi `'kook'`)
- `beforeSrc`, `afterSrc`: pildi aadress, asendab joonistatud kihi
- `beforeLabel`, `afterLabel`: siltide tekst
- `brand`: ülemise sildi tekst
- `cta`: `{label, href, target}` või `null` (peidab nupu)
- `hintText`: vihje tekst (vaikimisi "Lohista")
- `initialPosition`: 0 kuni 1 (vaikimisi 0,5)
- `autoplay`: `false` lülitab iseliikumise välja
- `idleDelayMs`: tegevusetus enne iseliikumist (vaikimisi 4000)
- `resumeAfterMs`: aeg pärast kasutaja tegevust, kui iseliikumine jätkub (vaikimisi 15000, `0` = ei jätku)
- `onChange({position})`, `onCtaClick(event, {scene, position})`

## Meetodid
`setPosition(0..1)`, `reset()`, `getState()` (`position, scene, interacted, autoplayActive`), `destroy()`.

## Suurused
Moodul loeb konteineri mõõtu (mitte akna oma): kuni 460 px laiust vaadet kasutab väikest paigutust, alates 1600x950 teleripaigutust (suur tekst ja käepide).

## Klaviatuur
Käepidemel nooleklahvid (Shift = suurem samm), Home ja End.
