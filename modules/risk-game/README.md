# Võta või riski

Auhinnatrepi mäng. Pakis on 9 kaarti: 5 "edasi" ja 4 "tagasi". "Edasi" viib astme üles, "tagasi" lõpetab mängu ja jätab alumise auhinna. Võtta võib igal hetkel, kood tuleb alati.

- Loogika: `risk-engine.js` (testid `node modules/risk-game/test.mjs`).
- Seaded (`js/site/game-options.js`, võti `riskOptions`): `prizes` (alumisest ülemiseni, vähemalt 2), `deck` (`up`, `down`), `mark`.
- Kui paned pakki 5 edasi ja 4 tagasi ning 4 astet, saab alati riskija ülema astme 12% ja ettevaatlik, kes peatub astmel 2, 28% mängudest.
