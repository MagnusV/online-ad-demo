/* Tasemed. Kõik on andmed, mootorit muutma ei pea.
 * x = kaugus vasakult (maailm on 1600 lai), y = keha keskpunkti kõrgus maast.
 * mat: wood | glass | stone | fixed.
 * shots: kuulide järjekord. basic, heavy (tugev kivi vastu), split (jaguneb, tugev klaasi vastu),
 *   boost (kiirendab, tugev puidu vastu), bomb (plahvatab puudutusest või löögist).
 * stars: punktid 1, 2 ja 3 tähe jaoks (tools/stars.mjs arvutab roboti parima tulemuse järgi).
 * Õppimiskõver: 1 sihtimine, 2 torni ümberlükkamine, 3 split, 4 boost, 5 heavy, 6 bomb, 7 kuni 10 segud.
 */
(function (root) {
  var LEVELS = [
    {
      name: 'Värav',
      shots: ['basic', 'basic', 'basic'],
      stars: [1, 22000, 27000],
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
      name: 'Kõrge torn',
      shots: ['basic', 'basic', 'basic'],
      stars: [1, 20000, 24000],
      blocks: [
        { x: 1100, y: 60, w: 24, h: 120, mat: 'wood' },
        { x: 1200, y: 60, w: 24, h: 120, mat: 'wood' },
        { x: 1150, y: 132, w: 140, h: 24, mat: 'wood' },
        { x: 1110, y: 194, w: 24, h: 100, mat: 'wood' },
        { x: 1190, y: 194, w: 24, h: 100, mat: 'wood' },
        { x: 1150, y: 256, w: 120, h: 24, mat: 'wood' }
      ],
      targets: [
        { x: 1150, y: 26 },
        { x: 1150, y: 170 },
        { x: 1150, y: 294 }
      ]
    },
    {
      name: 'Klaasmaja',
      shots: ['split', 'split', 'basic'],
      stars: [1, 30000, 37000],
      blocks: [
        { x: 1040, y: 70, w: 20, h: 140, mat: 'glass' },
        { x: 1180, y: 70, w: 20, h: 140, mat: 'glass' },
        { x: 1320, y: 70, w: 20, h: 140, mat: 'glass' },
        { x: 1110, y: 152, w: 140, h: 24, mat: 'wood' },
        { x: 1250, y: 152, w: 140, h: 24, mat: 'wood' },
        { x: 1180, y: 194, w: 60, h: 60, mat: 'stone' },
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
      name: 'Puukuur',
      shots: ['boost', 'boost', 'basic'],
      stars: [1, 21000, 25000],
      blocks: [
        { x: 1060, y: 40, w: 24, h: 80, mat: 'wood' },
        { x: 1140, y: 40, w: 24, h: 80, mat: 'wood' },
        { x: 1100, y: 92, w: 110, h: 24, mat: 'wood' },
        { x: 1340, y: 70, w: 30, h: 140, mat: 'wood' },
        { x: 1480, y: 70, w: 30, h: 140, mat: 'wood' },
        { x: 1410, y: 152, w: 180, h: 24, mat: 'wood' }
      ],
      targets: [
        { x: 1100, y: 26 },
        { x: 1410, y: 26 },
        { x: 1410, y: 190 }
      ]
    },
    {
      name: 'Kivimüür',
      shots: ['heavy', 'heavy', 'basic'],
      stars: [1, 20000, 25000],
      blocks: [
        { x: 1120, y: 80, w: 40, h: 160, mat: 'stone' },
        { x: 1330, y: 60, w: 30, h: 120, mat: 'stone' },
        { x: 1470, y: 60, w: 30, h: 120, mat: 'stone' },
        { x: 1400, y: 132, w: 180, h: 24, mat: 'wood' }
      ],
      targets: [
        { x: 1200, y: 26 },
        { x: 1400, y: 26 },
        { x: 1400, y: 170 }
      ]
    },
    {
      name: 'Pommiauk',
      shots: ['bomb', 'bomb', 'basic'],
      stars: [1, 20000, 25000],
      blocks: [
        { x: 1180, y: 25, w: 50, h: 50, mat: 'stone' },
        { x: 1320, y: 25, w: 50, h: 50, mat: 'stone' },
        { x: 1250, y: 65, w: 200, h: 30, mat: 'stone' },
        { x: 1500, y: 80, w: 50, h: 160, mat: 'stone' }
      ],
      targets: [
        { x: 1250, y: 26 },
        { x: 1250, y: 106 },
        { x: 1500, y: 186 }
      ]
    },
    {
      name: 'Kaks torni',
      shots: ['boost', 'heavy', 'bomb', 'basic'],
      stars: [1, 33000, 41000],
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
      stars: [1, 27000, 34000],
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
    },
    {
      name: 'Sild',
      shots: ['split', 'basic', 'heavy', 'boost'],
      stars: [1, 26000, 33000],
      blocks: [
        { x: 1080, y: 90, w: 40, h: 180, mat: 'fixed' },
        { x: 1420, y: 90, w: 40, h: 180, mat: 'fixed' },
        { x: 1250, y: 192, w: 380, h: 24, mat: 'wood' },
        { x: 1210, y: 40, w: 20, h: 80, mat: 'glass' },
        { x: 1290, y: 40, w: 20, h: 80, mat: 'glass' },
        { x: 1250, y: 90, w: 100, h: 20, mat: 'glass' }
      ],
      targets: [
        { x: 1180, y: 230 },
        { x: 1320, y: 230 },
        { x: 1250, y: 26 }
      ]
    },
    {
      name: 'Suur kindlus',
      shots: ['split', 'heavy', 'bomb', 'boost', 'heavy', 'basic'],
      stars: [1, 52000, 64000],
      blocks: [
        { x: 910, y: 50, w: 20, h: 100, mat: 'glass' },
        { x: 990, y: 50, w: 20, h: 100, mat: 'glass' },
        { x: 950, y: 110, w: 110, h: 20, mat: 'glass' },
        { x: 1150, y: 70, w: 30, h: 140, mat: 'stone' },
        { x: 1250, y: 70, w: 30, h: 140, mat: 'stone' },
        { x: 1200, y: 155, w: 150, h: 30, mat: 'stone' },
        { x: 1380, y: 60, w: 24, h: 120, mat: 'wood' },
        { x: 1480, y: 60, w: 24, h: 120, mat: 'wood' },
        { x: 1430, y: 132, w: 140, h: 24, mat: 'wood' },
        { x: 1390, y: 194, w: 24, h: 100, mat: 'wood' },
        { x: 1470, y: 194, w: 24, h: 100, mat: 'wood' },
        { x: 1430, y: 256, w: 120, h: 24, mat: 'wood' }
      ],
      targets: [
        { x: 950, y: 26 },
        { x: 950, y: 146 },
        { x: 1200, y: 26 },
        { x: 1200, y: 202, type: 'tough' },
        { x: 1430, y: 26 },
        { x: 1430, y: 170 },
        { x: 1430, y: 294 }
      ]
    }
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = LEVELS;
  root.SLING_LEVELS = LEVELS;
})(typeof window !== 'undefined' ? window : globalThis);
