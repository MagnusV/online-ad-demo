# AdModules.ArView (toode vaataja toas)

Toode 3D-vaates ja liitreaalsuses. Telefonis avab nupp kaamera ja paneb toote päris ruumi. Arvutis näitab moodul QR-koodi, mille telefon avab samal mudelil ja värvil. Põhineb [model-viewer](https://modelviewer.dev/) teegil (Apache 2.0, kopeeritud kausta `js/vendor/`).

## Kasutamine

```html
<link rel="stylesheet" href="arview.css">
<div id="host" style="width:100vw;height:100vh"></div>
<script type="module" src="js/vendor/model-viewer.min.js"></script>
<script src="js/vendor/qrcode.js"></script>
<script src="arview.js"></script>
<script>
  AdModules.ArView.mount(document.getElementById('host'), {
    model: 'diivan', brand: 'Kodukamin'
  });
</script>
```

## Valikud

`models` (`{id, name, price, size, src}`), `model` (algne id), `color` (algne värvi number), `colors` (`{n, c}`), `brand`, `ctaText`, `shareUrl(id, colorIdx)` (QR-koodi aadress, vaikimisi sama leht + `?o=&c=`), `onChange`, `onCtaClick`.

## Oma mudel

1. Blenderis: File > Export > glTF 2.0 (.glb). Mõõdud meetrites, 1 Blenderi ühik = 1 m, põhi z = 0 juures.
2. Materjal nimega `body` värvub variandi valikul, teised jäävad samaks.
3. Hoia fail alla 3 MB. Soovitatav on Blenderis Draco-pakkimine väljas, et iPhone'i Quick Look töötaks sujuvalt.

Kaasas olevad mudelid (`models/`) on kastidest tehtud vahemudelid. Loo need uuesti: `node modules/arview/make-glb.mjs`.

## Nõuded

- AR töötab ainult HTTPS-aadressil (Vercel sobib) ja päris telefonis: Android Chrome (WebXR või Scene Viewer), iPhone Safari (Quick Look).
- Arvuti brauseris AR-i ei ole, seal on 3D-vaade ja QR.
- `API`: `mount()` tagastab `{reset, select(id), getState, destroy}`.
