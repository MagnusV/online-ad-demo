# AdModules.TopBottom

Iseseisev täisläbipaistmatu üla- või alariba reklaamimoodul sümmeetrilise serva alt libisemisega (`bottom` / `top`).

## Failid eksportimiseks
- `modules/core/core.css` + `modules/core/core.js`
- `modules/top-bottom/top-bottom.css` + `modules/top-bottom/top-bottom.js`

## Kiirkäivitus (6 rida)
```html
<link rel="stylesheet" href="modules/core/core.css" />
<link rel="stylesheet" href="modules/top-bottom/top-bottom.css" />
<div id="ad-slot" style="position:relative;aspect-ratio:16/9;overflow:hidden;"></div>
<script src="modules/core/core.js"></script>
<script src="modules/top-bottom/top-bottom.js"></script>
<script>
  const tb = AdModules.TopBottom.mount('#ad-slot', {
    variant: 'bottom',
    onCtaClick: (e) => console.log('CTA:', e)
  });
</script>
```

## API & sündmused
- Meetodid: `setVariant('bottom' | 'top' | 'zero')`, `getVariant()`, `exit(cb)`, `reset()`, `destroy()`.
- Callbackid / `CustomEvent`-id: `onStateChange` (`ad-mod:statechange`), `onCtaClick` (`ad-mod:cta`), `onComplete` (`ad-mod:complete`).
