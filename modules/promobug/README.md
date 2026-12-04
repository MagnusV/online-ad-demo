# AdModules.Promobug

Iseseisev nurga-promobug 4 nurgas (`br`, `bl`, `tr`, `tl`) ja hiirega peale liikudes laienev Extended Promobug (`br-ext`, `bl-ext`, `tr-ext`, `tl-ext`) koos hover-pausi sündmusega.

## Failid eksportimiseks
- `modules/core/core.css` + `modules/core/core.js`
- `modules/promobug/promobug.css` + `modules/promobug/promobug.js`

## Kiirkäivitus (6 rida)
```html
<link rel="stylesheet" href="modules/core/core.css" />
<link rel="stylesheet" href="modules/promobug/promobug.css" />
<div id="ad-slot" style="position:relative;aspect-ratio:16/9;overflow:hidden;"></div>
<script src="modules/core/core.js"></script>
<script src="modules/promobug/promobug.js"></script>
<script>
  const pb = AdModules.Promobug.mount('#ad-slot', {
    variant: 'br-ext',
    onHoverPause: ({ paused }) => console.log('Hover pause:', paused)
  });
</script>
```

## API & sündmused
- Meetodid: `setVariant(v)`, `getVariant()`, `exit(cb)`, `reset()`, `destroy()`.
- Callbackid / `CustomEvent`-id: `onStateChange` (`ad-mod:statechange`), `onHoverPause` (`ad-mod:hoverpause`), `onCtaClick` (`ad-mod:cta`), `onClose` (`ad-mod:close`), `onComplete` (`ad-mod:complete`).
