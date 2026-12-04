# AdModules.Squeezeback

Iseseisev 16:9 Squeezeback reklaamimoodul (4 serva + 4 nurka), mis hoiab video 16:9 proportsiooni moonutusteta.

## Failid eksportimiseks
- `modules/core/core.css` + `modules/core/core.js`
- `modules/squeezeback/squeezeback.css` + `modules/squeezeback/squeezeback.js`

## Kiirkäivitus (7 rida)
```html
<link rel="stylesheet" href="modules/core/core.css" />
<link rel="stylesheet" href="modules/squeezeback/squeezeback.css" />
<script src="modules/core/core.js"></script>
<script src="modules/squeezeback/squeezeback.js"></script>
<script>
  const sq = AdModules.Squeezeback.mount('#ad-slot', {
    stageElement: '#stage',
    videoWrapElement: '#video-wrap',
    variant: 'corner-tl'
  });
</script>
```

## API & sündmused
- Variandid: `bottom-up`, `top-down`, `right-left`, `left-right`, `corner-tl`, `corner-tr`, `corner-bl`, `corner-br`, `zero`.
- Meetodid: `setVariant(v)`, `getVariant()`, `exit(cb)`, `reset()`, `destroy()`.
- Callbackid / `CustomEvent`-id: `onStateChange` (`ad-mod:statechange`), `onCtaClick` (`ad-mod:cta`), `onComplete` (`ad-mod:complete`).
