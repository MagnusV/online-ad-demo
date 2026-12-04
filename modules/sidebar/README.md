# AdModules.Sidebar

Iseseisev küljeriba moodul vasakule ja paremale servale: tavaline (`left`/`right`), kitsas (`left-narrow`/`right-narrow`) ja ribast väljapoole ulatuva animatsiooniga ekstra (`left-extra`/`right-extra`) + tootekaardi sirvimine.

## Failid eksportimiseks
- `modules/core/core.css` + `modules/core/core.js`
- `modules/sidebar/sidebar.css` + `modules/sidebar/sidebar.js`

## Kiirkäivitus (6 rida)
```html
<link rel="stylesheet" href="modules/core/core.css" />
<link rel="stylesheet" href="modules/sidebar/sidebar.css" />
<div id="ad-slot" style="position:relative;aspect-ratio:16/9;overflow:hidden;"></div>
<script src="modules/core/core.js"></script>
<script src="modules/sidebar/sidebar.js"></script>
<script>
  const sb = AdModules.Sidebar.mount('#ad-slot', { variant: 'right-extra' });
</script>
```

## API & sündmused
- Meetodid: `setVariant(v)`, `getVariant()`, `exit(cb)`, `reset()`, `destroy()`.
- Callbackid / `CustomEvent`-id: `onStateChange` (`ad-mod:statechange`), `onCtaClick` (`ad-mod:cta`), `onComplete` (`ad-mod:complete`).
