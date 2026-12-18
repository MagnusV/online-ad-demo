/* Testtasemed. Kõik on andmed, mootorit muutma ei pea.
 * x = kaugus vasakult (maailm on 1600 lai), y = keha keskpunkti kõrgus maast.
 * mat: wood | glass | stone | fixed.
 * shots: kuulide järjekord. basic, heavy, split (puudutus jagab kolmeks), boost (puudutus kiirendab), bomb (puudutus või löök plahvatab).
 */
(function (root) {
  var LEVELS = [
    {
      name: 'Värav',
      shots: ['basic', 'basic', 'basic'],
      blocks: [
        { x: 1100, y: 60, w: 24, h: 120, mat: 'wood' },
        { x: 1240, y: 60, w: 24, h: 120, mat: 'wood' },
        { x: 1170, y: 132, w: 200, h: 24, mat: 'wood' }
      ],
      targets: [
        { x: 1170, y: 26 },
        { x: 1170, y: 170 }
      ]
    },
    {
      name: 'Klaasmaja',
      shots: ['basic', 'split', 'heavy'],
      blocks: [
        { x: 1040, y: 70, w: 20, h: 140, mat: 'glass' },
        { x: 1180, y: 70, w: 20, h: 140, mat: 'glass' },
        { x: 1320, y: 70, w: 20, h: 140, mat: 'glass' },
        { x: 1110, y: 152, w: 140, h: 24, mat: 'wood' },
        { x: 1250, y: 152, w: 140, h: 24, mat: 'wood' },
        { x: 1180, y: 194, w: 60, h: 60, mat: 'stone' },
        // tagumine onn: teine sihtkoht, ühest viskest ei piisa
        { x: 1380, y: 40, w: 20, h: 80, mat: 'wood' },
        { x: 1460, y: 40, w: 20, h: 80, mat: 'wood' },
        { x: 1420, y: 92, w: 120, h: 24, mat: 'wood' }
      ],
      targets: [
        { x: 1110, y: 26 },
        { x: 1250, y: 26 },
        { x: 1180, y: 250 },
        { x: 1420, y: 130 }
      ]
    },
    {
      name: 'Kaks torni',
      shots: ['boost', 'heavy', 'bomb', 'basic'],
      blocks: [
        { x: 900, y: 50, w: 24, h: 100, mat: 'wood' },
        { x: 1000, y: 50, w: 24, h: 100, mat: 'wood' },
        { x: 950, y: 112, w: 160, h: 24, mat: 'wood' },
        { x: 910, y: 174, w: 24, h: 100, mat: 'wood' },
        { x: 990, y: 174, w: 24, h: 100, mat: 'wood' },
        { x: 950, y: 236, w: 130, h: 24, mat: 'glass' },
        { x: 1300, y: 70, w: 24, h: 140, mat: 'wood' },
        { x: 1420, y: 70, w: 24, h: 140, mat: 'wood' },
        { x: 1360, y: 152, w: 160, h: 24, mat: 'glass' },
        { x: 1160, y: 30, w: 40, h: 60, mat: 'stone' }
      ],
      targets: [
        { x: 950, y: 26 },
        { x: 950, y: 150 },
        { x: 1360, y: 32, type: 'tough' },
        { x: 1360, y: 190 }
      ]
    },
    {
      name: 'Kivilinnus',
      shots: ['bomb', 'boost', 'bomb', 'split'],
      blocks: [
        { x: 1080, y: 60, w: 40, h: 120, mat: 'stone' },
        { x: 1260, y: 60, w: 40, h: 120, mat: 'stone' },
        { x: 1170, y: 136, w: 230, h: 32, mat: 'stone' },
        { x: 1110, y: 202, w: 24, h: 100, mat: 'wood' },
        { x: 1230, y: 202, w: 24, h: 100, mat: 'wood' },
        { x: 1170, y: 264, w: 170, h: 24, mat: 'glass' },
        { x: 1490, y: 80, w: 60, h: 160, mat: 'stone' }
      ],
      targets: [
        { x: 1170, y: 32, type: 'tough' },
        { x: 1170, y: 178 },
        { x: 1490, y: 186 }
      ]
    }
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = LEVELS;
  root.SLING_LEVELS = LEVELS;
})(typeof window !== 'undefined' ? window : globalThis);
