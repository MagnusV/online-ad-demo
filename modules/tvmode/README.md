# AdModules.TvMode (telerirežiim)

Raam, mis mängib mitut näidist (iframe'ides) järjest ise läbi. Järgmine leht laetakse taustal ette, üleminek on sujuv. Ekraan on fikseeritud 16:9 lava (vaikimisi 1920x1080), mis skaleeritakse sobima mis tahes teleriga.

## Kasutamine

```html
<link rel="stylesheet" href="tvmode.css">
<div id="tv-host" style="width:100vw;height:100vh"></div>
<script src="tvmode.js"></script>
<script>
  var tv = AdModules.TvMode.mount(document.getElementById('tv-host'), {
    title: 'Erilahendused',
    items: [
      { id: 'reveal', title: 'Enne ja pärast', url: '../reveal/proovi.html?size=1920x1080', durationMs: 15000, interactive: true },
      { id: 'cue', title: 'Saatega sünkroonis', url: '../cuebanner/proovi.html?size=1920x1080', durationMs: 20000 }
    ]
  });
</script>
```

## Valikud

| Valik | Vaikimisi | Mida teeb |
|---|---|---|
| `items` | `[]` | `{id, title, url, durationMs, interactive}` |
| `stage` | `{w:1920,h:1080}` | lava mõõt |
| `defaultDurationMs` | 15000 | kui näidisel pole `durationMs` |
| `loadTimeoutMs` | 8000 | liiga aeglane leht jäetakse vahele |
| `transition` | `'fade'` | või `'slide'` |
| `loop` | `true` | ring |
| `interactive` näidis | | puudutus peatab ajastuse (`interactiveIdleMs`, 20000) ja lähtestub tegevuse puudumisel |
| `refreshHours` | 6 | leht laeb end ise uuesti (teleri püsikäitus) |
| `title` | | avaekraan 2 s |
| `onItemChange` | | `{index, id}` |

## URL parameetrid

`?items=a,c` (ainult need), `?d=12` (iga näidis 12 s), `?loop=0`.

## Klahvid

Nooled / Backspace: eelmine ja järgmine. Tühik või Enter: paus. 1 kuni 9: hüpe. F: täisekraan. H: abi.

## API

`mount()` tagastab `{next, prev, pause, resume, goTo, reset, getState, destroy}`.

## Märkused

- Näidise leht peab olema samalt päritolult, et tegevus iframe'is peataks ajastuse.
- Wake Lock hoiab ekraani üleval, kus brauser seda toetab.
- Test: `node test.mjs`.
