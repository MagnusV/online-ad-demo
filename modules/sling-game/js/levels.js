/* Tasemed. Kõik on andmed, mootorit muutma ei pea.
 * x = kaugus vasakult (maailm on 1600 lai), y = keha keskpunkti kõrgus maast.
 * mat: wood | glass | stone | fixed | tnt (lõhkekast, plahvatab purunedes, ahelas).
 * shape: rect (vaikimisi) | tri (kolmnurk) | wedge (kiil, flip: true peegeldab) | onion (sibulkuppel) | circle (ratas/rahn, läbimõõt w) | frame (õõnes raam, t = seina paksus).
 * angle: kalle kraadides. terrain: maastik, kumerad hulknurgad pts: [[x, kõrgus], ...] (künkad, astmed, õhus saared).
 * shots: kuulide järjekord. basic, heavy (tugev kivi vastu), split (jaguneb, tugev klaasi vastu),
 *   boost (flamingo: muneb, muna plahvatab all, lind sööstab edasi; tugev puidu vastu), bomb (plahvatab puudutusest või löögist).
 * stars: punktid 1, 2 ja 3 tähe jaoks (tools/stars.mjs arvutab roboti parima tulemuse järgi).
 * Õppimiskõver: 1 sihtimine, 2 torni ümberlükkamine, 3 split, 4 boost, 5 heavy, 6 bomb, 7 kuni 10 segud,
 *   11 maastik, 12 lõhkekast, 13 rahn, 14 kolmnurgad ja kiilud, 15 raamid, 16 saar, 17 kuni 20 segud.
 */
(function (root) {
  var LEVELS = [
    {
      name: 'Värav',
      shots: ['basic', 'basic', 'basic'],
      stars: [1, 23000, 28000],
      blocks: [
        { x: 1100, y: 60, w: 24, h: 120, mat: 'wood' },
        { x: 1240, y: 60, w: 24, h: 120, mat: 'wood' },
        { x: 1170, y: 132, w: 200, h: 24, mat: 'wood' }
      ],
      targets: [
        { x: 1170, y: 26, who: 'foe-1' },
        { x: 1170, y: 170 }
      ]
    },
    {
      name: 'Kõrge torn',
      shots: ['basic', 'basic', 'basic'],
      stars: [1, 20000, 25000],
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
      stars: [1, 31000, 38000],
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
      stars: [1, 28000, 34000],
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
      shots: ['basic', 'bomb', 'bomb'],
      stars: [1, 19000, 24000],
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
      stars: [1, 41000, 50000],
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
        { x: 1160, y: 30, w: 40, h: 60, mat: 'stone' },
        { x: 950, y: 288, w: 60, h: 80, mat: 'wood', shape: 'onion' },
        { x: 1300, y: 192, w: 40, h: 56, mat: 'wood', shape: 'onion' },
        { x: 1420, y: 192, w: 40, h: 56, mat: 'wood', shape: 'onion' }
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
      stars: [1, 29000, 35000],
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
      stars: [1, 53000, 65000],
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
        { x: 1430, y: 256, w: 120, h: 24, mat: 'wood' },
        { x: 1430, y: 313, w: 70, h: 90, mat: 'wood', shape: 'onion' }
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
    },
    {
      name: 'Mägi',
      shots: ['basic', 'basic', 'basic'],
      stars: [1, 19000, 24000],
      terrain: [
        { pts: [[880, 0], [990, 110], [1290, 110], [1400, 0]] }
      ],
      blocks: [
        { x: 1070, y: 160, w: 24, h: 100, mat: 'wood' },
        { x: 1210, y: 160, w: 24, h: 100, mat: 'wood' },
        { x: 1140, y: 222, w: 180, h: 24, mat: 'wood' },
        { x: 1085, y: 264, w: 24, h: 60, mat: 'glass' },
        { x: 1195, y: 264, w: 24, h: 60, mat: 'glass' },
        { x: 1140, y: 306, w: 150, h: 24, mat: 'glass' },
        { x: 1440, y: 45, w: 24, h: 90, mat: 'wood' }
      ],
      targets: [
        { x: 1140, y: 136 },
        { x: 1140, y: 260 },
        { x: 1480, y: 26 }
      ]
    },
    {
      name: 'Lõhkekast',
      shots: ['basic', 'basic'],
      stars: [1, 20000, 25000],
      blocks: [
        { x: 1040, y: 60, w: 24, h: 120, mat: 'wood' },
        { x: 1260, y: 60, w: 24, h: 120, mat: 'wood' },
        { x: 1150, y: 132, w: 260, h: 24, mat: 'wood' },
        { x: 1150, y: 22, w: 44, h: 44, mat: 'tnt' },
        { x: 1150, y: 166, w: 44, h: 44, mat: 'tnt' },
        { x: 1100, y: 180, w: 24, h: 72, mat: 'glass' },
        { x: 1200, y: 180, w: 24, h: 72, mat: 'glass' },
        { x: 940, y: 45, w: 110, h: 90, mat: 'sign', text: 'Kõik on plaanipärane!' }
      ],
      targets: [
        { x: 1095, y: 26 },
        { x: 1205, y: 26 },
        { x: 1240, y: 170 }
      ]
    },
    {
      name: 'Rahn',
      shots: ['basic', 'heavy', 'basic'],
      stars: [1, 20000, 25000],
      terrain: [
        { pts: [[800, 0], [800, 150], [960, 150], [1150, 0]] }
      ],
      blocks: [
        { x: 920, y: 180, w: 60, h: 60, mat: 'stone', shape: 'circle' },
        { x: 1230, y: 50, w: 24, h: 100, mat: 'wood' },
        { x: 1360, y: 50, w: 24, h: 100, mat: 'wood' },
        { x: 1295, y: 112, w: 160, h: 24, mat: 'wood' },
        { x: 1295, y: 156, w: 60, h: 64, mat: 'glass' }
      ],
      targets: [
        { x: 870, y: 176 },
        { x: 1295, y: 26 },
        { x: 1295, y: 214 }
      ]
    },
    {
      name: 'Katused',
      shots: ['split', 'boost', 'basic'],
      stars: [1, 21000, 26000],
      blocks: [
        { x: 1040, y: 50, w: 24, h: 100, mat: 'glass' },
        { x: 1160, y: 50, w: 24, h: 100, mat: 'glass' },
        { x: 1100, y: 112, w: 170, h: 24, mat: 'wood' },
        { x: 1100, y: 158, w: 170, h: 70, mat: 'wood', shape: 'tri' },
        { x: 1265, y: 55, w: 50, h: 110, mat: 'wood', shape: 'wedge', flip: true },
        { x: 1415, y: 55, w: 50, h: 110, mat: 'wood', shape: 'wedge' },
        { x: 1340, y: 122, w: 200, h: 24, mat: 'wood' },
        { x: 1390, y: 169, w: 70, h: 70, mat: 'glass', shape: 'tri' }
      ],
      targets: [
        { x: 1100, y: 26 },
        { x: 1340, y: 26 },
        { x: 1300, y: 160 }
      ]
    },
    {
      name: 'Raamid',
      shots: ['basic', 'split', 'heavy'],
      stars: [1, 24000, 29000],
      blocks: [
        { x: 1080, y: 42, w: 84, h: 84, mat: 'wood', shape: 'frame', t: 12 },
        { x: 1080, y: 126, w: 84, h: 84, mat: 'glass', shape: 'frame', t: 12 },
        { x: 1080, y: 198, w: 110, h: 60, mat: 'wood', shape: 'tri' },
        { x: 1300, y: 44, w: 88, h: 88, mat: 'stone', shape: 'frame', t: 14 },
        { x: 1300, y: 100, w: 190, h: 24, mat: 'wood' },
        { x: 1255, y: 150, w: 76, h: 76, mat: 'glass', shape: 'frame', t: 10 },
        { x: 1345, y: 150, w: 76, h: 76, mat: 'glass', shape: 'frame', t: 10 }
      ],
      targets: [
        { x: 1080, y: 42 },
        { x: 1080, y: 126 },
        { x: 1300, y: 44 },
        { x: 1255, y: 150 }
      ]
    },
    {
      name: 'Saar',
      shots: ['bomb', 'boost', 'bomb', 'basic'],
      stars: [1, 32000, 39000],
      terrain: [
        { pts: [[1060, 170], [1240, 170], [1270, 215], [1030, 215]] }
      ],
      blocks: [
        { x: 1100, y: 255, w: 24, h: 80, mat: 'wood' },
        { x: 1200, y: 255, w: 24, h: 80, mat: 'wood' },
        { x: 1150, y: 307, w: 140, h: 24, mat: 'wood' },
        { x: 1100, y: 40, w: 24, h: 80, mat: 'wood' },
        { x: 1200, y: 40, w: 24, h: 80, mat: 'wood' },
        { x: 1150, y: 92, w: 140, h: 24, mat: 'wood' },
        { x: 1360, y: 40, w: 40, h: 80, mat: 'stone' },
        { x: 1360, y: 100, w: 40, h: 40, mat: 'glass' }
      ],
      targets: [
        { x: 1150, y: 241 },
        { x: 1150, y: 343 },
        { x: 1150, y: 26 },
        { x: 1420, y: 26 }
      ]
    },
    {
      name: 'Ahel',
      shots: ['basic', 'bomb', 'basic'],
      stars: [1, 33000, 40000],
      blocks: [
        { x: 980, y: 45, w: 24, h: 90, mat: 'wood' },
        { x: 1060, y: 45, w: 24, h: 90, mat: 'wood' },
        { x: 1020, y: 102, w: 110, h: 24, mat: 'wood' },
        { x: 1020, y: 136, w: 44, h: 44, mat: 'tnt' },
        { x: 1130, y: 22, w: 44, h: 44, mat: 'tnt' },
        { x: 1200, y: 60, w: 24, h: 120, mat: 'wood' },
        { x: 1300, y: 60, w: 24, h: 120, mat: 'wood' },
        { x: 1250, y: 132, w: 130, h: 24, mat: 'wood' },
        { x: 1225, y: 166, w: 44, h: 44, mat: 'tnt' },
        { x: 1380, y: 22, w: 44, h: 44, mat: 'tnt' },
        { x: 1480, y: 50, w: 24, h: 100, mat: 'stone' }
      ],
      targets: [
        { x: 1020, y: 26 },
        { x: 1250, y: 26 },
        { x: 1430, y: 26 },
        { x: 1285, y: 170 }
      ]
    },
    {
      name: 'Kaks küngast',
      shots: ['heavy', 'boost', 'split', 'basic'],
      stars: [1, 28000, 35000],
      terrain: [
        { pts: [[840, 0], [920, 90], [1040, 90], [1110, 0]] },
        { pts: [[1250, 0], [1320, 130], [1450, 130], [1520, 0]] }
      ],
      blocks: [
        { x: 1010, y: 118, w: 56, h: 56, mat: 'stone', shape: 'circle' },
        { x: 1145, y: 40, w: 24, h: 80, mat: 'wood' },
        { x: 1215, y: 40, w: 24, h: 80, mat: 'wood' },
        { x: 1180, y: 92, w: 100, h: 24, mat: 'wood' },
        { x: 1385, y: 172, w: 84, h: 84, mat: 'stone', shape: 'frame', t: 12 },
        { x: 1385, y: 244, w: 120, h: 60, mat: 'glass', shape: 'tri' }
      ],
      targets: [
        { x: 960, y: 116 },
        { x: 1180, y: 26 },
        { x: 1385, y: 172 }
      ]
    },
    {
      name: 'Kuplid',
      shots: ['split', 'bomb', 'heavy'],
      stars: [1, 32000, 40000],
      terrain: [
        { pts: [[1000, 0], [1000, 60], [1400, 60], [1400, 0]] }
      ],
      blocks: [
        { x: 1060, y: 102, w: 84, h: 84, mat: 'glass', shape: 'frame', t: 12 },
        { x: 1060, y: 189, w: 70, h: 90, mat: 'wood', shape: 'onion' },
        { x: 1200, y: 82, w: 24, h: 44, mat: 'wood' },
        { x: 1200, y: 126, w: 44, h: 44, mat: 'tnt' },
        { x: 1270, y: 110, w: 24, h: 100, mat: 'stone' },
        { x: 1370, y: 110, w: 24, h: 100, mat: 'stone' },
        { x: 1320, y: 172, w: 140, h: 24, mat: 'stone' },
        { x: 1320, y: 249, w: 110, h: 130, mat: 'glass', shape: 'onion' },
        { x: 1450, y: 22, w: 44, h: 44, mat: 'tnt' }
      ],
      targets: [
        { x: 1060, y: 102 },
        { x: 1320, y: 86 },
        { x: 1135, y: 86 },
        { x: 1500, y: 26 }
      ]
    },
    {
      name: 'Suur linnus',
      shots: ['bomb', 'split', 'heavy', 'boost'],
      stars: [1, 43000, 52000],
      terrain: [
        { pts: [[900, 0], [960, 70], [1440, 70], [1500, 0]] }
      ],
      blocks: [
        { x: 990, y: 100, w: 24, h: 60, mat: 'glass' },
        { x: 1000, y: 152, w: 40, h: 44, mat: 'tnt' },
        { x: 1060, y: 110, w: 24, h: 80, mat: 'wood' },
        { x: 1180, y: 110, w: 24, h: 80, mat: 'wood' },
        { x: 1120, y: 162, w: 150, h: 24, mat: 'wood' },
        { x: 1120, y: 216, w: 84, h: 84, mat: 'glass', shape: 'frame', t: 12 },
        { x: 1120, y: 292, w: 120, h: 68, mat: 'wood', shape: 'tri' },
        { x: 1260, y: 92, w: 44, h: 44, mat: 'tnt' },
        { x: 1320, y: 122, w: 88, h: 104, mat: 'stone', shape: 'frame', t: 14 },
        { x: 1320, y: 188, w: 130, h: 24, mat: 'stone' },
        { x: 1290, y: 236, w: 24, h: 72, mat: 'wood' },
        { x: 1350, y: 236, w: 24, h: 72, mat: 'wood' },
        { x: 1320, y: 284, w: 100, h: 24, mat: 'wood' },
        { x: 1420, y: 104, w: 56, h: 56, mat: 'stone', shape: 'circle' },
        { x: 1560, y: 40, w: 24, h: 80, mat: 'wood' },
        { x: 1560, y: 96, w: 60, h: 30, mat: 'glass', shape: 'wedge' }
      ],
      targets: [
        { x: 1120, y: 96 },
        { x: 1120, y: 216 },
        { x: 1320, y: 110 },
        { x: 1320, y: 224 },
        { x: 1530, y: 26 }
      ]
    },
    {
      name: 'Teleekraanid',
      shots: ['basic', 'split', 'heavy', 'basic', 'basic'],
      stars: [1, 35000, 43000],
      blocks: [
        { x: 1030, y: 50, w: 24, h: 100, mat: 'wood' },
        { x: 1130, y: 50, w: 24, h: 100, mat: 'wood' },
        { x: 1080, y: 112, w: 130, h: 24, mat: 'wood' },
        { x: 1200, y: 60, w: 24, h: 120, mat: 'glass' },
        { x: 1200, y: 140, w: 52, h: 40, mat: 'tv' },
        { x: 1280, y: 50, w: 24, h: 100, mat: 'wood' },
        { x: 1380, y: 50, w: 24, h: 100, mat: 'wood' },
        { x: 1330, y: 112, w: 130, h: 24, mat: 'wood' },
        { x: 1330, y: 144, w: 52, h: 40, mat: 'tv' },
        { x: 930, y: 46, w: 110, h: 92, mat: 'facade' },
        { x: 1490, y: 45, w: 110, h: 90, mat: 'sign', text: 'Kõik on plaanipärane!' }
      ],
      targets: [
        { x: 1080, y: 26 },
        { x: 1080, y: 150 },
        { x: 1330, y: 26 }
      ]
    },
    {
      name: 'Puurid',
      shots: ['heavy', 'basic', 'boost'],
      stars: [1, 21000, 26000],
      blocks: [
        { x: 1060, y: 45, w: 90, h: 90, mat: 'cage', shape: 'frame', t: 6 },
        { x: 1200, y: 40, w: 24, h: 80, mat: 'stone' },
        { x: 1290, y: 40, w: 24, h: 80, mat: 'stone' },
        { x: 1245, y: 92, w: 130, h: 24, mat: 'stone' },
        { x: 1245, y: 149, w: 90, h: 90, mat: 'cage', shape: 'frame', t: 6 },
        { x: 1390, y: 50, w: 24, h: 100, mat: 'wood' },
        { x: 1460, y: 45, w: 90, h: 90, mat: 'cage', shape: 'frame', t: 6 },
        { x: 930, y: 45, w: 110, h: 90, mat: 'sign', text: '3 päeva Kijevis?' }
      ],
      targets: [
        { x: 1060, y: 32 },
        { x: 1245, y: 136 },
        { x: 1460, y: 32 }
      ]
    },
    {
      name: 'Plaanipärane',
      shots: ['basic', 'split', 'bomb', 'heavy'],
      stars: [1, 32000, 39000],
      blocks: [
        { x: 960, y: 22, w: 60, h: 44, mat: 'wood' },
        { x: 960, y: 64, w: 52, h: 40, mat: 'tv' },
        { x: 1030, y: 22, w: 60, h: 44, mat: 'wood' },
        { x: 1030, y: 64, w: 52, h: 40, mat: 'tv' },
        { x: 1110, y: 60, w: 24, h: 120, mat: 'wood' },
        { x: 1250, y: 60, w: 24, h: 120, mat: 'wood' },
        { x: 1180, y: 132, w: 170, h: 24, mat: 'wood' },
        { x: 1180, y: 164, w: 52, h: 40, mat: 'tv' },
        { x: 1140, y: 174, w: 24, h: 60, mat: 'wood' },
        { x: 1220, y: 174, w: 24, h: 60, mat: 'wood' },
        { x: 1180, y: 216, w: 120, h: 24, mat: 'wood' },
        { x: 1390, y: 52, w: 120, h: 104, mat: 'stone', shape: 'frame', t: 16 },
        { x: 1390, y: 116, w: 140, h: 24, mat: 'stone' },
        { x: 1415, y: 173, w: 90, h: 90, mat: 'cage', shape: 'frame', t: 6 },
        { x: 1345, y: 150, w: 44, h: 44, mat: 'tnt' },
        { x: 860, y: 46, w: 110, h: 92, mat: 'facade' },
        { x: 1530, y: 45, w: 110, h: 90, mat: 'sign', text: '3 päeva Kijevis?' }
      ],
      targets: [
        { x: 1180, y: 26 },
        { x: 1180, y: 254 },
        { x: 1390, y: 42 },
        { x: 1415, y: 160 }
      ]
    },
    {
      name: 'Punker',
      shots: ['heavy', 'bomb', 'basic', 'heavy'],
      stars: [1, 28000, 35000],
      blocks: [
        { x: 900, y: 15, w: 120, h: 30, mat: 'wire' },
        { x: 1150, y: 55, w: 140, h: 110, mat: 'concrete', shape: 'frame', t: 20 },
        { x: 1150, y: 122, w: 180, h: 24, mat: 'concrete' },
        { x: 1090, y: 169, w: 24, h: 70, mat: 'brick' },
        { x: 1210, y: 169, w: 24, h: 70, mat: 'brick' },
        { x: 1150, y: 216, w: 150, h: 24, mat: 'brick' },
        { x: 1150, y: 247, w: 120, h: 30, mat: 'wire' },
        { x: 1330, y: 45, w: 110, h: 90, mat: 'sign', text: 'Kõik on plaanipärane!' },
        { x: 1390, y: 45, w: 24, h: 90, mat: 'brick' }
      ],
      targets: [
        { x: 1150, y: 52, type: 'tough' },
        { x: 1150, y: 160 },
        { x: 1440, y: 26 }
      ]
    },
    {
      name: 'Kõnepult',
      shots: ['basic', 'split', 'boost', 'bomb', 'basic'],
      stars: [1, 32000, 39000],
      blocks: [
        { x: 1000, y: 60, w: 24, h: 120, mat: 'wood' },
        { x: 1080, y: 60, w: 24, h: 120, mat: 'wood' },
        { x: 1040, y: 132, w: 130, h: 24, mat: 'wood' },
        { x: 1040, y: 179, w: 60, h: 70, mat: 'speaker' },
        { x: 1155, y: 15, w: 120, h: 30, mat: 'wire' },
        { x: 1230, y: 55, w: 24, h: 110, mat: 'brick' },
        { x: 1350, y: 55, w: 24, h: 110, mat: 'brick' },
        { x: 1290, y: 122, w: 150, h: 24, mat: 'brick' },
        { x: 1470, y: 46, w: 110, h: 92, mat: 'facade' }
      ],
      targets: [
        { x: 1040, y: 26 },
        { x: 1290, y: 32, type: 'tough' },
        { x: 1290, y: 160 },
        { x: 1560, y: 26 }
      ]
    },
    {
      name: 'Sild',
      shots: ['boost', 'split', 'bomb', 'heavy'],
      stars: [1, 32000, 40000],
      water: [[1030, 1370]],
      news: { won: ['Riigitelevisioon: sild suleti plaanipäraseks remondiks', 'Riigitelevisioon: sillal toimub hea tahte žest'], lost: ['Riigitelevisioon: sild on täiesti terve, nagu alati'] },
      terrain: [
        { pts: [[960, 0], [1030, 0], [1030, 160], [960, 160]] },
        { pts: [[1370, 0], [1440, 0], [1440, 160], [1370, 160]] }
      ],
      blocks: [
        { x: 1200, y: 80, w: 30, h: 160, mat: 'brick' },
        { x: 1110, y: 171, w: 180, h: 22, mat: 'brick' },
        { x: 1290, y: 171, w: 180, h: 22, mat: 'brick' },
        { x: 1060, y: 202, w: 52, h: 40, mat: 'tv' },
        { x: 1340, y: 202, w: 52, h: 40, mat: 'tv' },
        { x: 1150, y: 227, w: 24, h: 90, mat: 'wood' },
        { x: 1250, y: 227, w: 24, h: 90, mat: 'wood' },
        { x: 1200, y: 284, w: 140, h: 24, mat: 'wood' },
        { x: 1420, y: 195, w: 80, h: 70, mat: 'sign', text: 'Sild on terve!' }
      ],
      targets: [
        { x: 1200, y: 208 },
        { x: 1200, y: 322 },
        { x: 985, y: 192, type: 'tough' },
        { x: 1300, y: 208 }
      ]
    }
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = LEVELS;
  root.SLING_LEVELS = LEVELS;
})(typeof window !== 'undefined' ? window : globalThis);
