# AdModules.Preroll

Iseseisev täisekraanil Pre-roll videoreklaami moodul (5 s bumper, 10 s ja 15 s spot koos vahelejätmise loenduri ja GPU `scaleX` edenemisribaga).

## Failid eksportimiseks
- `modules/core/core.css` + `modules/core/core.js`
- `modules/preroll/preroll.css` + `modules/preroll/preroll.js`

## Kiirkäivitus (6 rida)
```html
<link rel="stylesheet" href="modules/core/core.css" />
<link rel="stylesheet" href="modules/preroll/preroll.css" />
<div id="ad-slot" style="position:relative;aspect-ratio:16/9;overflow:hidden;"></div>
<script src="modules/core/core.js"></script>
<script src="modules/preroll/preroll.js"></script>
<script>
  const pr = AdModules.Preroll.mount('#ad-slot', {
    variant: '10s',
    transition: 'matte-wipe', // 'matte-wipe' | 'matte-split' | 'matte-iris' | 'fade'
    onSkip: () => pr.exit(),
    onCtaClick: (e) => console.log('CTA:', e)
  });
</script>
```

## API & sündmused
- Meetodid: `setVariant('5s' | '10s' | '15s' | 'zero')`, `setTransition('matte-wipe' | 'matte-split' | 'matte-iris' | 'fade')`, `getTransition()`, `setProgress(elapsedMs, durationMs)`, `getVariant()`, `exit(cb)`, `reset()`, `destroy()`.
- Callbackid / `CustomEvent`-id: `onStateChange` (`ad-mod:statechange`), `onSkip` (`ad-mod:close`), `onCtaClick` (`ad-mod:cta`), `onComplete` (`ad-mod:complete`).
