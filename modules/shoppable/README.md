# AdModules.Shoppable

Iseseisev Ostetava video (Shoppable / Hotspot Video) moodul — pulseerivad tootepunktid (`all`, `single`), hover-olekus laienev **Extended** alus (`extended`), sümmeetrilised `is-closing` / `is-exiting` sulgumisanimatsioonid ning salvestamise ja CTA tagasiside ilma videot sulgemata.

## Failid eksportimiseks
- `modules/core/core.css` + `modules/core/core.js`
- `modules/shoppable/shoppable.css` + `modules/shoppable/shoppable.js`

## Kiirkäivitus (7 rida)
```html
<link rel="stylesheet" href="modules/core/core.css" />
<link rel="stylesheet" href="modules/shoppable/shoppable.css" />
<div id="ad-slot" style="position:relative;aspect-ratio:16/9;overflow:hidden;"></div>
<script src="modules/core/core.js"></script>
<script src="modules/shoppable/shoppable.js"></script>
<script>
  const sh = AdModules.Shoppable.mount('#ad-slot', {
    variant: 'extended', // 'all' | 'single' | 'extended'
    onCtaClick: ({ item }) => console.log('E-pood:', item),
    onSaveClick: ({ item, saved }) => console.log('Salvestatud:', item, saved)
  });
</script>
```

## API & sündmused
- Meetodid: `setVariant('all' | 'single' | 'extended' | 'zero', pinnedId?)`, `focusItem(id)`, `getState()`, `exit(cb)`, `reset()`, `destroy()`.
- Callbackid / `CustomEvent`-id: `onStateChange` (`ad-mod:statechange`), `onCtaClick` (`ad-mod:cta`), `onSaveClick` (`ad-mod:save`), `onClose` (`ad-mod:close`).
