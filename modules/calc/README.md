# AdModules.Calc (Kalkulaator-bänner)

Iseseisev vanilla JS (ES5) kalkulaator-bänner: kuni kolm liugurit ja sujuvalt uuenev tulemuskaart. Kõik näidised on näidisarvutused, mitte pakkumised.

## Failid
`calc.js`, `calc.css`, `proovi.html`, `test.mjs` (käivita `node test.mjs`).

## Kasutamine
```html
<link rel="stylesheet" href="calc.css">
<div id="calc-host" style="width:1180px;height:740px"></div>
<script src="calc.js"></script>
<script>
  var calc = AdModules.Calc.mount(document.getElementById('calc-host'), {
    preset: 'liising',
    rate: 5.9,
    onChange: function (data) { console.log(data.values, data.result, data.secondary); },
    onCtaClick: function (event, info) { console.log(info); }
  });
</script>
```

## Seaded (options)
- `preset`: `'liising'` | `'kokkuhoid'` | `'kogumine'` või oma objekt `{id, brand, title, fields, result, secondary, cta}`
- `rate`: liisingu aastaintress protsentides (vaikimisi 5,9)
- `brand`: ülemise sildi tekst
- `cta`: `{label, href, target}` või `null`
- `autoplay`: `false` lülitab iseliikumise välja
- `idleDelayMs`: tegevusetus enne iseliikumist (vaikimisi 5000)
- `resumeAfterMs`: aeg pärast kasutaja tegevust, kui iseliikumine jätkub (vaikimisi 15000, `0` = ei jätku)
- `onChange({values, result, secondary})`, `onCtaClick(event, {presetId, values, result})`

## Oma preseti kuju
```js
{
  id: 'minu', brand: 'Nimi', title: 'Pealkiri',
  fields: [{ id: 'x', label: 'Silt', min: 0, max: 100, step: 5, value: 50, unit: '€' }],  // kuni 3
  result: { label: 'Tulemus', formula: function (v, ctx) { return v.x * 2; }, format: function (n) { return n + ' €'; } },
  secondary: { label: 'Lisa', formula: function (v) { return v.x; }, format: function (n) { return n + ' €'; } },
  cta: { label: 'Küsi pakkumist', href: '#' }
}
```

## Meetodid
`setValues({id: väärtus})`, `reset()`, `getState()`, `destroy()`.

## Loogika (testitav)
`AdModules.Calc.logic`: `annuity`, `savings`, `futureValue`, `formatNumberEt`, `formatCurrencyEt`, `formatYearsEt`.

## Suurused
Konteineri laiusega alla 640 px kasutatakse kitsast paigutust, alates 1600x950 teleripaigutust (tulemus 98 px).
