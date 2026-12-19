# AdModules.Product3D (3D toote bänner)

Iseseisev vanilla JS (ES5) 3D toote bänner. Toode (pudel või purk) ehitatakse koodis, välist mudelit pole vaja. Kasutab globaalset Three.js r128 (`window.THREE`).

## Failid
`product3d.js`, `product3d.css`, `proovi.html` (laeb `../../js/vendor/three-r128.min.js`, parameetrid `?size=1920x1080&product=can`).

## Kasutamine
```html
<link rel="stylesheet" href="product3d.css">
<div id="product-host" style="width:1180px;height:740px"></div>
<script src="../../js/vendor/three-r128.min.js"></script>
<script src="product3d.js"></script>
<script>
  var p3 = AdModules.Product3D.mount(document.getElementById('product-host'), {
    product: 'bottle',
    brand: 'Põhjaallikas',
    price: '2,90 €',
    cta: { label: 'Lisa ostukorvi', href: '#osta' },
    onVariantChange: function (info) { console.log(info.id); },
    onCtaClick: function (event, info) { console.log(info); }
  });
</script>
```

## Seaded (options)
- `product`: `'bottle'` | `'can'`
- `brand`, `price`: tekst
- `variants`: `[{id, name, color, accent, bgFrom, bgTo, labelText, subtitle, metalness, roughness}]` (vaikimisi kolm maitset)
- `cta`: `{label, href, target}` või `null`
- `autoRotate`: `false` lülitab iseenesest pöörlemise välja (pöörleb 3 s pärast viimast puudutust)
- `modelFactory(THREE, variant)`: tagastab oma `Object3D` (asendab pudeli/purgi)
- `onVariantChange({id})`, `onCtaClick(event, {variantId, product})`

## Meetodid
`setVariant(id)`, `rotateTo(deg)`, `reset()`, `getState()` (`variantId, product, rotationDeg, webgl`), `destroy()`.

## Päris GLB mudel
Vendori Three.js r128 ei sisalda `GLTFLoader`it. Lisa see eraldi (`js/vendor/GLTFLoader.js`, r128 ühilduv) ja anna mudel kaudu:
```js
AdModules.Product3D.mount(container, {
  modelFactory: function (THREE) {
    var group = new THREE.Group();
    new THREE.GLTFLoader().load('assets/toode.glb', function (gltf) { group.add(gltf.scene); });
    return group;
  }
});
```
Oma mudeliga värvi- ja siltide vahetus ei käi (see töötab ainult sisseehitatud pudeli ja purgiga).

## WebGL puudumisel
Näidatakse CSS-iga joonistatud varuvaadet ja variantide nupud töötavad edasi.

## Jõudlus
Pikslisuhe on piiratud kahega, joonistamine peatub kui bänner pole nähtav või vahekaart on taustal. `destroy()` vabastab geomeetriad, materjalid ja tekstuurid.
