# Timeline & SVG Timer (`modules/timeline`)

Iseseisev 10 s (või kohandatava pikkusega 5 s / 10 s / 15 s) SVG joone-ringi taimer ja scrubbitav ajatelg koos 0,5 s jaotuskriipsude, `pointerCapture` ja klaviatuuritoega (`←`/`→`/`Home`/`End`).

## Eksporditavad failid
- `modules/core/core.css`, `modules/core/core.js`
- `modules/timeline/timeline.css`, `modules/timeline/timeline.js`

## Kiirkäivitus (5–10 rida)
```html
<link rel="stylesheet" href="modules/core/core.css" />
<link rel="stylesheet" href="modules/timeline/timeline.css" />
<div id="ad-timeline"></div>
<script src="modules/core/core.js"></script>
<script src="modules/timeline/timeline.js"></script>
<script>
  const tl = AdModules.Timeline.mount('#ad-timeline', {
    durationMs: 10000,
    autoPlay: true,
    onTick: (s) => console.log(s.secText),
    onScrub: (e) => { if (e.finalize) tl.play(e.elapsedMs); },
    onComplete: () => tl.reset()
  });
</script>
```

## Meetodid ja sündmused
- Meetodid: `play(fromMs)`, `pause()`, `setState(elapsedMs, isZero)`, `setDuration(ms, elapsedMs, isZero)`, `focusSlider()`, `reset()`, `destroy()`.
- Callbackid / `CustomEvent`-id: `onTick`, `onScrub` (`ad-mod:scrub`), `onStateChange` (`ad-mod:statechange`), `onComplete` (`ad-mod:complete`), `onClose` (`ad-mod:close`).
