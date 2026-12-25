/* Tasemed. Kõik on andmed, mootorit muutma ei pea.
 * x = kaugus vasakult (maailm on 1600 lai), y = keha keskpunkti kõrgus maast.
 * mat: wood | glass | stone | fixed | tnt (lõhkekast, plahvatab purunedes, ahelas) | barrel (tünn, väike plahvatus) | fuel (gaasiballoon, suur plahvatus).
 * fence (elektriaed, tasemed 22, 24, 25: kuul kaotab kiirust, raske kuul ja pomm lähevad läbi).
 * hang: { x, y } rippuv plokk, köis kinnitub punkti (x, y) ja plokk kiigub (tase 15 kivi, tase 20 ja 25 tünn).
 * shape: rect (vaikimisi) | tri (kolmnurk) | wedge (kiil, flip: true peegeldab) | onion (sibulkuppel) | circle (ratas/rahn, läbimõõt w) | frame (õõnes raam, t = seina paksus).
 * angle: kalle kraadides. terrain: maastik, kumerad hulknurgad pts: [[x, kõrgus], ...] (künkad, astmed, õhus saared).
 * fun: lõbusad tükid ainult lõhkumiseks (kuni 4), maas kindluse ees või taga. Ei mõjuta raskust, punkte ega tähti (oma füüsikamaailm). rocket: true lendab tabamusest üles ja teeb paugu.
 * shots: kuulide järjekord. basic, heavy (tugev kivi vastu), split (jaguneb, tugev klaasi vastu),
 *   boost (flamingo: muneb, muna plahvatab all, lind sööstab edasi; tugev puidu vastu), bomb (plahvatab puudutusest või löögist).
 * stars: punktid 1, 2 ja 3 tähe jaoks (tools/stars.mjs arvutab roboti parima tulemuse järgi).
 * Õppimiskõver: 1 sihtimine, 2 torni ümberlükkamine, 3 split, 4 boost, 5 heavy, 6 bomb, 7 kuni 10 segud,
 *   10 tünnid, 11 maastik, 12 lõhkekast, 13 rahn, 14 kolmnurgad ja kiilud, 15 raamid ja rippuv kivi, 16 saar, 17 kuni 19 segud, 20 gaasiballoon, 21 kuni 24 segud, 25 rippuv gaasiballoon, 26 boss.
 */
(function (root) {
  var LEVELS = [
    {
      name: 'Värav',
      shots: ['basic', 'basic', 'basic'],
      stars: [1, 19500, 21500],
      terrain: [
        { pts: [[1002, 0], [1050, 40], [1290, 40], [1338, 0]] }
      ],
      fun: [
        { x: 900, y: 45, w: 110, h: 90, mat: 'sign', text: 'Ära lõhu!' }, { x: 790, y: 36, w: 74, h: 72, mat: 'lumi' },
        { x: 1409, y: 15, w: 30, h: 30, mat: 'crate' }, { x: 1409, y: 45, w: 30, h: 30, mat: 'crate' }
      ],
      blocks: [
        { x: 1100, y: 100, w: 24, h: 120, mat: 'wood' },
        { x: 1240, y: 100, w: 24, h: 120, mat: 'wood' },
        { x: 1170, y: 172, w: 200, h: 24, mat: 'wood' }
      ],
      targets: [
        { x: 1170, y: 60, type: 'soldier', who: 'foe-9' },
        { x: 1170, y: 210, who: 'foe-1' },
        { x: 1250, y: 204, type: 'soldier', who: 'foe-9' }
      ]
    },
    {
      name: 'Kõrge torn',
      shots: ['basic', 'basic', 'basic'],
      stars: [1, 17500, 22000],
      terrain: [
        { pts: [[963, 0], [1060, 110], [1240, 110], [1337, 0]] }
      ],
      fun: [
        { x: 900, y: 24.5, w: 58, h: 49, mat: 'kohver' }, { x: 800, y: 45, w: 110, h: 90, mat: 'sign', text: 'Raha ei ole!' },
        { x: 700, y: 31, w: 40, h: 62, mat: 'matr' }, { x: 1450, y: 36, w: 74, h: 72, mat: 'lumi' }
      ],
      blocks: [
        { x: 1100, y: 170, w: 24, h: 120, mat: 'wood' },
        { x: 1200, y: 170, w: 24, h: 120, mat: 'wood' },
        { x: 1150, y: 242, w: 140, h: 24, mat: 'wood' },
        { x: 1110, y: 304, w: 24, h: 100, mat: 'wood' },
        { x: 1190, y: 304, w: 24, h: 100, mat: 'wood' },
        { x: 1150, y: 366, w: 120, h: 24, mat: 'wood' }
      ],
      targets: [
        { x: 1150, y: 130, type: 'soldier', who: 'foe-9' },
        { x: 1150, y: 274, type: 'soldier', who: 'foe-9' },
        { x: 1150, y: 404, who: 'foe-1' }
      ]
    },
    {
      name: 'Klaasmaja',
      shots: ['split', 'split', 'basic', 'basic'],
      stars: [1, 25000, 28000],
      terrain: [
        { pts: [[934, 0], [1010, 80], [1500, 80], [1576, 0]] }
      ],
      fun: [
        { x: 855, y: 45, w: 110, h: 90, mat: 'sign', text: 'Kõike on küllalt!' }, { x: 760, y: 15, w: 30, h: 30, mat: 'crate' },
        { x: 762, y: 45, w: 30, h: 30, mat: 'crate' }, { x: 660, y: 36, w: 74, h: 72, mat: 'lumi' }
      ],
      blocks: [
        { x: 1040, y: 150, w: 20, h: 140, mat: 'glass' },
        { x: 1180, y: 150, w: 20, h: 140, mat: 'glass' },
        { x: 1320, y: 150, w: 20, h: 140, mat: 'glass' },
        { x: 1110, y: 232, w: 140, h: 24, mat: 'wood' },
        { x: 1250, y: 232, w: 140, h: 24, mat: 'wood' },
        { x: 1180, y: 274, w: 60, h: 60, mat: 'stone' },
        { x: 1380, y: 120, w: 20, h: 80, mat: 'wood' },
        { x: 1460, y: 120, w: 20, h: 80, mat: 'wood' },
        { x: 1420, y: 172, w: 120, h: 24, mat: 'wood' }
      ],
      targets: [
        { x: 1110, y: 100, type: 'soldier', who: 'foe-9' },
        { x: 1250, y: 100, type: 'soldier', who: 'foe-9' },
        { x: 1180, y: 330, who: 'foe-1' },
        { x: 1420, y: 210, who: 'foe-1' }
      ]
    },
    {
      name: 'Puukuur',
      shots: ['boost', 'boost', 'basic', 'basic'],
      stars: [1, 21000, 23000],
      terrain: [
        { pts: [[907, 0], [1025, 140], [1175, 140], [1293, 0]] },
        { pts: [[1238, 0], [1300, 60], [1520, 60], [1582, 0]] }
      ],
      fun: [
        { x: 840, y: 36, w: 74, h: 72, mat: 'lumi' }, { x: 750, y: 35, w: 60, h: 70, mat: 'speaker' },
        { x: 670, y: 31, w: 40, h: 62, mat: 'matr' }
      ],
      blocks: [
        { x: 1060, y: 180, w: 24, h: 80, mat: 'wood' },
        { x: 1140, y: 180, w: 24, h: 80, mat: 'wood' },
        { x: 1100, y: 232, w: 110, h: 24, mat: 'wood' },
        { x: 1340, y: 130, w: 40, h: 140, mat: 'wood' },
        { x: 1480, y: 130, w: 40, h: 140, mat: 'wood' },
        { x: 1410, y: 217, w: 180, h: 34, mat: 'wood' }
      ],
      targets: [
        { x: 1100, y: 160, type: 'soldier', who: 'foe-9' },
        { x: 1410, y: 80, type: 'soldier', who: 'foe-9' },
        { x: 1410, y: 259.7, who: 'foe-6' }
      ]
    },
    {
      name: 'Kivimüür',
      shots: ['heavy', 'heavy', 'basic', 'heavy'],
      stars: [1, 20000, 22500],
      terrain: [
        { pts: [[1018, 0], [1080, 60], [1250, 60], [1312, 0]] },
        { pts: [[1193, 0], [1290, 110], [1510, 110], [1607, 0]] }
      ],
      fun: [
        { x: 900, y: 62, w: 118, h: 124, mat: 'maja' }, { x: 790, y: 20, w: 52, h: 40, mat: 'tv' }, { x: 793, y: 60, w: 52, h: 40, mat: 'tv' },
        { x: 715, y: 31, w: 40, h: 62, mat: 'matr' }
      ],
      blocks: [
        { x: 1120, y: 140, w: 40, h: 160, mat: 'stone' },
        { x: 1330, y: 170, w: 40, h: 120, mat: 'stone' },
        { x: 1470, y: 170, w: 40, h: 120, mat: 'stone' },
        { x: 1400, y: 245, w: 180, h: 30, mat: 'stone' }
      ],
      targets: [
        { x: 1200, y: 80, type: 'soldier', who: 'foe-9' },
        { x: 1400, y: 136, who: 'foe-6' },
        { x: 1400, y: 280, type: 'soldier', who: 'foe-9' }
      ]
    },
    {
      name: 'Pommiauk',
      shots: ['basic', 'bomb', 'bomb'],
      stars: [1, 16000, 18000],
      terrain: [
        { pts: [[1033, 0], [1130, 110], [1370, 110], [1467, 0]] },
        { pts: [[1374, 0], [1450, 80], [1550, 80], [1626, 0]] }
      ],
      fun: [
        { x: 980, y: 35, w: 50, h: 70, mat: 'fuel', rocket: true }, { x: 900, y: 15, w: 30, h: 30, mat: 'crate' },
        { x: 902, y: 45, w: 30, h: 30, mat: 'crate' }, { x: 800, y: 36, w: 74, h: 72, mat: 'lumi' }
      ],
      blocks: [
        { x: 1180, y: 135, w: 50, h: 50, mat: 'stone' },
        { x: 1320, y: 135, w: 50, h: 50, mat: 'stone' },
        { x: 1250, y: 175, w: 200, h: 30, mat: 'stone' },
        { x: 1500, y: 160, w: 50, h: 160, mat: 'stone' }
      ],
      targets: [
        { x: 1250, y: 134, who: 'foe-1' },
        { x: 1250, y: 214, type: 'soldier', who: 'foe-9' },
        { x: 1500, y: 262, type: 'soldier', who: 'foe-9' }
      ]
    },
    {
      name: 'Kaks torni',
      shots: ['boost', 'heavy', 'bomb', 'basic', 'basic'],
      stars: [1, 28500, 33500],
      terrain: [
        { pts: [[774, 0], [850, 80], [1050, 80], [1126, 0]] },
        { pts: [[1002, 0], [1120, 140], [1200, 140], [1318, 0]] },
        { pts: [[1198, 0], [1260, 60], [1460, 60], [1522, 0]] }
      ],
      fun: [
        { x: 690, y: 34.5, w: 130, h: 69, mat: 'troll' }, { x: 585, y: 36, w: 74, h: 72, mat: 'lumi' }
      ],
      blocks: [
        { x: 900, y: 130, w: 24, h: 100, mat: 'wood' },
        { x: 1000, y: 130, w: 24, h: 100, mat: 'wood' },
        { x: 950, y: 192, w: 160, h: 24, mat: 'wood' },
        { x: 910, y: 254, w: 24, h: 100, mat: 'wood' },
        { x: 990, y: 254, w: 24, h: 100, mat: 'wood' },
        { x: 950, y: 316, w: 130, h: 24, mat: 'glass' },
        { x: 1300, y: 130, w: 24, h: 140, mat: 'wood' },
        { x: 1420, y: 130, w: 24, h: 140, mat: 'wood' },
        { x: 1360, y: 212, w: 160, h: 24, mat: 'glass' },
        { x: 1160, y: 170, w: 40, h: 60, mat: 'stone' },
        { x: 950, y: 368, w: 60, h: 80, mat: 'wood', shape: 'onion' },
        { x: 1281.5, y: 252, w: 40, h: 56, mat: 'wood', shape: 'onion' },
        { x: 1438.5, y: 252, w: 40, h: 56, mat: 'wood', shape: 'onion' },
        { x: 1317.3, y: 239, w: 30, h: 30, mat: 'crate' },
        { x: 1402.7, y: 239, w: 30, h: 30, mat: 'crate' }
      ],
      targets: [
        { x: 950, y: 100, type: 'soldier', who: 'foe-9' },
        { x: 950, y: 224, type: 'soldier', who: 'foe-9' },
        { x: 1360, y: 92, type: 'tough', who: 'foe-3' },
        { x: 1360, y: 250, who: 'foe-6' }
      ]
    },
    {
      name: 'Kivilinnus',
      shots: ['bomb', 'boost', 'bomb', 'split', 'heavy'],
      stars: [1, 22000, 26500],
      terrain: [
        { pts: [[917, 0], [1035, 140], [1305, 140], [1423, 0]] },
        { pts: [[1378, 0], [1440, 60], [1540, 60], [1602, 0]] }
      ],
      fun: [
        { x: 860, y: 20, w: 52, h: 40, mat: 'tv' }, { x: 863, y: 60, w: 52, h: 40, mat: 'tv' },
        { x: 780, y: 35, w: 60, h: 70, mat: 'speaker' }, { x: 690, y: 24.5, w: 58, h: 49, mat: 'kohver' }
      ],
      blocks: [
        { x: 1080, y: 200, w: 40, h: 120, mat: 'stone' },
        { x: 1260, y: 200, w: 40, h: 120, mat: 'stone' },
        { x: 1170, y: 276, w: 230, h: 32, mat: 'stone' },
        { x: 1118.5, y: 342, w: 24, h: 100, mat: 'wood' },
        { x: 1221.5, y: 342, w: 24, h: 100, mat: 'wood' },
        { x: 1170, y: 404, w: 170, h: 24, mat: 'glass' },
        { x: 1490, y: 140, w: 60, h: 160, mat: 'stone' },
        { x: 1091.5, y: 307, w: 30, h: 30, mat: 'crate' },
        { x: 1248.5, y: 307, w: 30, h: 30, mat: 'crate' }
      ],
      targets: [
        { x: 1170, y: 172, type: 'tough', who: 'foe-3' },
        { x: 1170, y: 312, type: 'soldier', who: 'foe-9' },
        { x: 1490, y: 240, type: 'soldier', who: 'foe-9' }
      ]
    },
    {
      name: 'Rippsild',
      shots: ['split', 'basic', 'heavy', 'boost', 'boost'],
      stars: [1, 16000, 21000],
      terrain: [
        { pts: [[978, 0], [1040, 60], [1460, 60], [1522, 0]] }
      ],
      fun: [
        { x: 780, y: 45, w: 110, h: 90, mat: 'sign', text: 'Siin pole midagi näha' }, { x: 895, y: 25, w: 58, h: 49, mat: 'kohver' },
        { x: 1560, y: 31, w: 40, h: 62, mat: 'matr' }, { x: 670, y: 28, w: 58, h: 55, mat: 'valik' }
      ],
      blocks: [
        { x: 1080, y: 150, w: 40, h: 180, mat: 'fixed' },
        { x: 1420, y: 150, w: 40, h: 180, mat: 'fixed' },
        { x: 1250, y: 252, w: 380, h: 24, mat: 'wood' },
        { x: 1210, y: 100, w: 20, h: 80, mat: 'glass' },
        { x: 1290, y: 100, w: 20, h: 80, mat: 'glass' },
        { x: 1250, y: 150, w: 100, h: 20, mat: 'glass' },
        { x: 1100, y: 279, w: 30, h: 30, mat: 'crate' },
        { x: 1400, y: 279, w: 30, h: 30, mat: 'crate' }
      ],
      targets: [
        { x: 1180, y: 290, who: 'foe-1' },
        { x: 1320, y: 284, type: 'soldier', who: 'foe-9' },
        { x: 1250, y: 80, type: 'soldier', who: 'foe-9' }
      ]
    },
    {
      name: 'Suur kindlus',
      shots: ['split', 'heavy', 'bomb', 'boost', 'heavy', 'basic'],
      stars: [1, 42500, 50500],
      terrain: [
        { pts: [[778, 0], [875, 110], [1025, 110], [1122, 0]] },
        { pts: [[1029, 0], [1105, 80], [1295, 80], [1371, 0]] },
        { pts: [[1222, 0], [1340, 140], [1520, 140], [1638, 0]] }
      ],
      fun: [
        { x: 695, y: 62, w: 118, h: 124, mat: 'maja' }, { x: 595, y: 31, w: 40, h: 62, mat: 'matr' }
      ],
      blocks: [
        { x: 910, y: 160, w: 20, h: 100, mat: 'glass' },
        { x: 990, y: 160, w: 20, h: 100, mat: 'glass' },
        { x: 950, y: 220, w: 110, h: 20, mat: 'glass' },
        { x: 1150, y: 150, w: 30, h: 140, mat: 'stone' },
        { x: 1250, y: 150, w: 30, h: 140, mat: 'stone' },
        { x: 1200, y: 235, w: 150, h: 30, mat: 'stone' },
        { x: 1380, y: 200, w: 24, h: 120, mat: 'wood' },
        { x: 1480, y: 200, w: 24, h: 120, mat: 'wood' },
        { x: 1430, y: 272, w: 140, h: 24, mat: 'wood' },
        { x: 1398.3, y: 334, w: 24, h: 100, mat: 'wood' },
        { x: 1461.8, y: 334, w: 24, h: 100, mat: 'wood' },
        { x: 1430, y: 396, w: 120, h: 24, mat: 'wood' },
        { x: 1400, y: 448, w: 60, h: 80, mat: 'wood', shape: 'onion' },
        { x: 1250, y: 276, w: 36, h: 52, mat: 'barrel' },
        { x: 1368.3, y: 310, w: 36, h: 52, mat: 'barrel' },
        { x: 1491.8, y: 310, w: 36, h: 52, mat: 'barrel' }
      ],
      targets: [
        { x: 950, y: 130, type: 'soldier', who: 'foe-9' },
        { x: 950, y: 250, type: 'soldier', who: 'foe-9' },
        { x: 1200, y: 282, type: 'tough', who: 'foe-3' },
        { x: 1430, y: 160, type: 'soldier', who: 'foe-9' },
        { x: 1430, y: 304, type: 'soldier', who: 'foe-9' },
        { x: 1460, y: 434, who: 'foe-5' }
      ]
    },
    {
      name: 'Mägi',
      shots: ['basic', 'basic', 'basic'],
      stars: [1, 16500, 20000],
      terrain: [
        { pts: [[880, 0], [990, 110], [1290, 110], [1400, 0]] }
      ],
      fun: [
        { x: 800, y: 45, w: 110, h: 90, mat: 'sign', text: 'Pildistamine keelatud!' }, { x: 700, y: 24.5, w: 58, h: 49, mat: 'kohver' },
        { x: 615, y: 35, w: 50, h: 70, mat: 'fuel', rocket: true }, { x: 1550, y: 36, w: 74, h: 72, mat: 'lumi' }
      ],
      blocks: [
        { x: 1070, y: 160, w: 24, h: 100, mat: 'wood' },
        { x: 1210, y: 160, w: 24, h: 100, mat: 'wood' },
        { x: 1140, y: 222, w: 180, h: 24, mat: 'wood' },
        { x: 1085, y: 264, w: 24, h: 60, mat: 'glass' },
        { x: 1195, y: 264, w: 24, h: 60, mat: 'glass' },
        { x: 1140, y: 306, w: 150, h: 24, mat: 'glass' },
        { x: 1440, y: 45, w: 24, h: 90, mat: 'wood' },
        { x: 1090, y: 333, w: 30, h: 30, mat: 'crate' },
        { x: 1190, y: 333, w: 30, h: 30, mat: 'crate' }
      ],
      targets: [
        { x: 1140, y: 130, type: 'soldier', who: 'foe-9' },
        { x: 1140, y: 260, who: 'foe-2' },
        { x: 1480, y: 20, type: 'soldier', who: 'foe-9' }
      ]
    },
    {
      name: 'Lõhkekast',
      shots: ['basic', 'basic'],
      stars: [1, 17500, 21500],
      terrain: [
        { pts: [[747, 0], [865, 140], [1300, 140], [1418, 0]] }
      ],
      fun: [
        { x: 698, y: 27.5, w: 58, h: 55, mat: 'valik' }, { x: 632, y: 31, w: 40, h: 62, mat: 'matr' },
        { x: 575, y: 35, w: 50, h: 70, mat: 'fuel', rocket: true }
      ],
      blocks: [
        { x: 1040, y: 200, w: 24, h: 120, mat: 'wood' },
        { x: 1260, y: 200, w: 24, h: 120, mat: 'wood' },
        { x: 1150, y: 272, w: 260, h: 24, mat: 'wood' },
        { x: 1150, y: 162, w: 44, h: 44, mat: 'tnt' },
        { x: 1150, y: 306, w: 44, h: 44, mat: 'tnt' },
        { x: 1100, y: 320, w: 24, h: 72, mat: 'glass' },
        { x: 1200, y: 320, w: 24, h: 72, mat: 'glass' },
        { x: 940, y: 185, w: 110, h: 90, mat: 'sign', text: 'Kõik on plaanipärane!' },
        { x: 1075, y: 310, w: 36, h: 52, mat: 'barrel' }
      ],
      targets: [
        { x: 1095, y: 160, type: 'soldier', who: 'foe-9' },
        { x: 1205, y: 160, type: 'soldier', who: 'foe-9' },
        { x: 1240, y: 310, who: 'foe-6' }
      ]
    },
    {
      name: 'Rahn',
      shots: ['basic', 'heavy', 'basic'],
      stars: [1, 17000, 21000],
      terrain: [
        { pts: [[800, 0], [800, 150], [960, 150], [1150, 0]] }
      ],
      fun: [
        { x: 710, y: 34.5, w: 130, h: 69, mat: 'troll' }, { x: 600, y: 36, w: 74, h: 72, mat: 'lumi' },
        { x: 1470, y: 31, w: 40, h: 62, mat: 'matr' }
      ],
      blocks: [
        { x: 920, y: 180, w: 60, h: 60, mat: 'stone', shape: 'circle' },
        { x: 1230, y: 50, w: 24, h: 100, mat: 'wood' },
        { x: 1360, y: 50, w: 24, h: 100, mat: 'wood' },
        { x: 1295, y: 112, w: 160, h: 24, mat: 'wood' },
        { x: 1295, y: 156, w: 60, h: 64, mat: 'glass' },
        { x: 1240, y: 150, w: 36, h: 52, mat: 'barrel' },
        { x: 1350, y: 150, w: 36, h: 52, mat: 'barrel' }
      ],
      targets: [
        { x: 870, y: 170, type: 'soldier', who: 'foe-9' },
        { x: 1295, y: 20, type: 'soldier', who: 'foe-9' },
        { x: 1295, y: 214, who: 'foe-2' }
      ]
    },
    {
      name: 'Katused',
      shots: ['split', 'boost', 'basic', 'basic'],
      stars: [1, 20500, 22500],
      terrain: [
        { pts: [[898, 0], [995, 110], [1460, 110], [1557, 0]] }
      ],
      fun: [
        { x: 845, y: 35, w: 50, h: 70, mat: 'fuel', rocket: true }, { x: 755, y: 35, w: 130, h: 69, mat: 'troll' },
        { x: 645, y: 36, w: 74, h: 72, mat: 'lumi' }, { x: 575, y: 25, w: 58, h: 49, mat: 'kohver' }
      ],
      blocks: [
        { x: 1040, y: 160, w: 24, h: 100, mat: 'glass' },
        { x: 1160, y: 160, w: 24, h: 100, mat: 'glass' },
        { x: 1100, y: 222, w: 170, h: 24, mat: 'wood' },
        { x: 1100, y: 268, w: 170, h: 70, mat: 'wood', shape: 'tri' },
        { x: 1265, y: 165, w: 50, h: 110, mat: 'wood', shape: 'wedge', flip: true },
        { x: 1415, y: 165, w: 50, h: 110, mat: 'wood', shape: 'wedge' },
        { x: 1340, y: 232, w: 200, h: 24, mat: 'wood' },
        { x: 1390, y: 279, w: 70, h: 70, mat: 'glass', shape: 'tri' },
        { x: 1255, y: 259, w: 30, h: 30, mat: 'crate' }
      ],
      targets: [
        { x: 1100, y: 130, type: 'soldier', who: 'foe-9' },
        { x: 1340, y: 130, type: 'soldier', who: 'foe-9' },
        { x: 1300, y: 270, who: 'foe-4' }
      ]
    },
    {
      name: 'Raamid',
      shots: ['split', 'basic', 'heavy', 'basic'],
      stars: [1, 22500, 27000],
      terrain: [
        { pts: [[929, 0], [1005, 80], [1155, 80], [1231, 0]] },
        { pts: [[1067, 0], [1185, 140], [1415, 140], [1533, 0]] }
      ],
      fun: [
        { x: 845, y: 62, w: 118, h: 124, mat: 'maja' }, { x: 720, y: 45, w: 110, h: 90, mat: 'sign', text: 'Kohe saab valmis!' },
        { x: 612, y: 36, w: 74, h: 72, mat: 'lumi' }
      ],
      blocks: [
        { x: 1080, y: 122, w: 84, h: 84, mat: 'wood', shape: 'frame', t: 12 },
        { x: 1080, y: 206, w: 84, h: 84, mat: 'glass', shape: 'frame', t: 12 },
        { x: 1080, y: 278, w: 110, h: 60, mat: 'wood', shape: 'tri' },
        { x: 1300, y: 184, w: 88, h: 88, mat: 'stone', shape: 'frame', t: 14 },
        { x: 1300, y: 240, w: 190, h: 24, mat: 'wood' },
        { x: 1255, y: 290, w: 76, h: 76, mat: 'glass', shape: 'frame', t: 10 },
        { x: 1345, y: 290, w: 76, h: 76, mat: 'glass', shape: 'frame', t: 10 },
        { x: 1165, y: 250, w: 60, h: 60, mat: 'stone', shape: 'circle', hang: { x: 1165, y: 400 } }
      ],
      targets: [
        { x: 1080, y: 111.7, type: 'soldier', who: 'foe-9' },
        { x: 1080, y: 201.7, who: 'foe-2' },
        { x: 1300, y: 173.7, type: 'soldier', who: 'foe-9' },
        { x: 1255, y: 290, who: 'foe-6' }
      ]
    },
    {
      name: 'Saar',
      shots: ['bomb', 'boost', 'bomb', 'basic', 'bomb'],
      stars: [1, 27500, 32500],
      terrain: [
        { pts: [[1060, 170], [1240, 170], [1270, 215], [1030, 215]] }
      ],
      fun: [
        { x: 1000, y: 27.5, w: 58, h: 55, mat: 'valik' }, { x: 895, y: 45, w: 110, h: 90, mat: 'sign', text: 'Valik on tehtud!' },
        { x: 785, y: 24.5, w: 58, h: 49, mat: 'kohver' }, { x: 1145, y: 31, w: 40, h: 62, mat: 'matr' }
      ],
      blocks: [
        { x: 1100, y: 255, w: 24, h: 80, mat: 'wood' },
        { x: 1200, y: 255, w: 24, h: 80, mat: 'wood' },
        { x: 1150, y: 307, w: 140, h: 24, mat: 'wood' },
        { x: 1100, y: 40, w: 24, h: 80, mat: 'wood' },
        { x: 1200, y: 40, w: 24, h: 80, mat: 'wood' },
        { x: 1150, y: 92, w: 140, h: 24, mat: 'wood' },
        { x: 1360, y: 40, w: 40, h: 80, mat: 'stone' },
        { x: 1360, y: 100, w: 40, h: 40, mat: 'glass' },
        { x: 1095, y: 130, w: 36, h: 52, mat: 'barrel' },
        { x: 1205, y: 130, w: 36, h: 52, mat: 'barrel' }
      ],
      targets: [
        { x: 1150, y: 241, who: 'foe-1' },
        { x: 1150, y: 343, who: 'foe-4' },
        { x: 1150, y: 20, type: 'soldier', who: 'foe-9' },
        { x: 1420, y: 20, type: 'soldier', who: 'foe-9' }
      ]
    },
    {
      name: 'Ahel',
      shots: ['basic', 'bomb', 'basic', 'basic'],
      stars: [1, 30500, 35000],
      terrain: [
        { pts: [[883, 0], [945, 60], [1512, 60], [1574, 0]] }
      ],
      fun: [
        { x: 825, y: 35, w: 60, h: 70, mat: 'speaker' }, { x: 750, y: 20, w: 52, h: 40, mat: 'tv' },
        { x: 753, y: 60, w: 52, h: 40, mat: 'tv' }, { x: 665, y: 31, w: 40, h: 62, mat: 'matr' }
      ],
      blocks: [
        { x: 980, y: 105, w: 24, h: 90, mat: 'wood' },
        { x: 1060, y: 105, w: 24, h: 90, mat: 'wood' },
        { x: 1020, y: 162, w: 110, h: 24, mat: 'wood' },
        { x: 1020, y: 196, w: 44, h: 44, mat: 'tnt' },
        { x: 1120, y: 82, w: 44, h: 44, mat: 'tnt' },
        { x: 1200, y: 120, w: 24, h: 120, mat: 'wood' },
        { x: 1300, y: 120, w: 24, h: 120, mat: 'wood' },
        { x: 1250, y: 192, w: 130, h: 24, mat: 'wood' },
        { x: 1225, y: 226, w: 44, h: 44, mat: 'tnt' },
        { x: 1380, y: 82, w: 44, h: 44, mat: 'tnt' },
        { x: 1480, y: 110, w: 24, h: 100, mat: 'stone' },
        { x: 1160, y: 86, w: 36, h: 52, mat: 'barrel' },
        { x: 1290, y: 230, w: 36, h: 52, mat: 'barrel' }
      ],
      targets: [
        { x: 1020, y: 86, who: 'foe-4' },
        { x: 1250, y: 80, type: 'soldier', who: 'foe-9' },
        { x: 1430, y: 80, type: 'soldier', who: 'foe-9' },
        { x: 1480, y: 186, who: 'foe-7' }
      ]
    },
    {
      name: 'Kaks küngast',
      shots: ['heavy', 'boost', 'split', 'basic'],
      stars: [1, 21500, 23500],
      terrain: [
        { pts: [[840, 0], [920, 90], [1040, 90], [1110, 0]] },
        { pts: [[1250, 0], [1320, 130], [1450, 130], [1520, 0]] }
      ],
      fun: [
        { x: 750, y: 34.5, w: 130, h: 69, mat: 'troll' }, { x: 620, y: 45, w: 110, h: 90, mat: 'sign', text: 'Ametlik arvamus' },
        { x: 1570, y: 36, w: 74, h: 72, mat: 'lumi' }
      ],
      blocks: [
        { x: 1010, y: 118, w: 56, h: 56, mat: 'stone', shape: 'circle' },
        { x: 1145, y: 40, w: 24, h: 80, mat: 'wood' },
        { x: 1215, y: 40, w: 24, h: 80, mat: 'wood' },
        { x: 1180, y: 92, w: 100, h: 24, mat: 'wood' },
        { x: 1385, y: 172, w: 84, h: 84, mat: 'stone', shape: 'frame', t: 12 },
        { x: 1385, y: 244, w: 120, h: 60, mat: 'glass', shape: 'tri' },
        { x: 1140, y: 130, w: 36, h: 52, mat: 'barrel' },
        { x: 1220, y: 119, w: 30, h: 30, mat: 'crate' }
      ],
      targets: [
        { x: 960, y: 110, type: 'soldier', who: 'foe-9' },
        { x: 1180, y: 20, type: 'soldier', who: 'foe-9' },
        { x: 1385, y: 167.8, who: 'foe-7' }
      ]
    },
    {
      name: 'Kuplid',
      shots: ['split', 'bomb', 'heavy'],
      stars: [1, 23000, 28000],
      terrain: [
        { pts: [[1000, 0], [1000, 60], [1400, 60], [1400, 0]] }
      ],
      fun: [
        { x: 910, y: 62, w: 118, h: 124, mat: 'maja' }, { x: 805, y: 24.5, w: 58, h: 49, mat: 'kohver' },
        { x: 725, y: 31, w: 40, h: 62, mat: 'matr' }, { x: 635, y: 36, w: 74, h: 72, mat: 'lumi' }
      ],
      blocks: [
        { x: 1046.3, y: 102, w: 84, h: 84, mat: 'glass', shape: 'frame', t: 12 },
        { x: 1060, y: 189, w: 70, h: 90, mat: 'wood', shape: 'onion' },
        { x: 1200, y: 82, w: 24, h: 44, mat: 'wood' },
        { x: 1200, y: 126, w: 44, h: 44, mat: 'stone' },
        { x: 1270, y: 110, w: 24, h: 100, mat: 'stone' },
        { x: 1370, y: 110, w: 24, h: 100, mat: 'stone' },
        { x: 1320, y: 172, w: 140, h: 24, mat: 'stone' },
        { x: 1320, y: 249, w: 110, h: 130, mat: 'glass', shape: 'onion' },
        { x: 1450, y: 22, w: 44, h: 44, mat: 'tnt' },
        { x: 1145.7, y: 86, w: 36, h: 52, mat: 'barrel' }
      ],
      targets: [
        { x: 1046.3, y: 97.8, who: 'foe-1' },
        { x: 1320, y: 86, who: 'foe-6' },
        { x: 1108, y: 80, type: 'soldier', who: 'foe-9' },
        { x: 1500, y: 20, type: 'soldier', who: 'foe-9' }
      ]
    },
    {
      name: 'Suur linnus',
      shots: ['heavy', 'bomb', 'heavy', 'split', 'boost'],
      stars: [1, 39000, 48000],
      terrain: [
        { pts: [[900, 0], [960, 70], [1440, 70], [1500, 0]] }
      ],
      fun: [
        { x: 850, y: 35, w: 50, h: 70, mat: 'fuel', rocket: true }, { x: 785, y: 31, w: 40, h: 62, mat: 'matr' },
        { x: 710, y: 27.5, w: 58, h: 55, mat: 'valik' }, { x: 620, y: 36, w: 74, h: 72, mat: 'lumi' }
      ],
      blocks: [
        { x: 990, y: 100, w: 24, h: 60, mat: 'glass' },
        { x: 1000, y: 152, w: 40, h: 44, mat: 'wood' },
        { x: 1060, y: 110, w: 24, h: 80, mat: 'wood' },
        { x: 1180, y: 110, w: 24, h: 80, mat: 'wood' },
        { x: 1120, y: 162, w: 150, h: 24, mat: 'wood' },
        { x: 1120, y: 216, w: 84, h: 84, mat: 'glass', shape: 'frame', t: 12 },
        { x: 1120, y: 292, w: 120, h: 68, mat: 'wood', shape: 'tri' },
        { x: 1320, y: 122, w: 88, h: 104, mat: 'stone', shape: 'frame', t: 14 },
        { x: 1320, y: 188, w: 130, h: 24, mat: 'stone' },
        { x: 1282, y: 233.8, w: 24, h: 72, mat: 'wood' },
        { x: 1358, y: 233.8, w: 24, h: 72, mat: 'wood' },
        { x: 1320, y: 284, w: 100, h: 24, mat: 'wood' },
        { x: 1420, y: 98, w: 56, h: 56, mat: 'stone', shape: 'circle' },
        { x: 1560, y: 40, w: 24, h: 80, mat: 'wood' },
        { x: 1560, y: 96, w: 60, h: 30, mat: 'glass', shape: 'wedge' },
        { x: 1235, y: 105, w: 50, h: 70, mat: 'fuel' },
        { x: 1235, y: 250, w: 60, h: 60, mat: 'stone', shape: 'circle', hang: { x: 1235, y: 400 } }
      ],
      targets: [
        { x: 1120, y: 90, type: 'soldier', who: 'foe-9' },
        { x: 1120, y: 211.7, who: 'foe-2' },
        { x: 1320, y: 104, type: 'soldier', who: 'foe-9' },
        { x: 1320, y: 224, who: 'foe-5' },
        { x: 1530, y: 20, type: 'soldier', who: 'foe-9' }
      ]
    },
    {
      name: 'Teleekraanid',
      shots: ['basic', 'split', 'heavy', 'basic', 'basic'],
      stars: [1, 22500, 28000],
      terrain: [
        { pts: [[793, 0], [855, 60], [1565, 60], [1627, 0]] }
      ],
      fun: [
        { x: 705, y: 34.5, w: 130, h: 69, mat: 'troll' }, { x: 590, y: 36, w: 88, h: 72, mat: 'sign', text: 'Naerda ei tohi!' }
      ],
      blocks: [
        { x: 1030, y: 110, w: 24, h: 100, mat: 'wood' },
        { x: 1130, y: 110, w: 24, h: 100, mat: 'wood' },
        { x: 1080, y: 172, w: 130, h: 24, mat: 'wood' },
        { x: 1200, y: 120, w: 24, h: 120, mat: 'glass' },
        { x: 1200, y: 200, w: 52, h: 40, mat: 'tv' },
        { x: 1280, y: 110, w: 24, h: 100, mat: 'wood' },
        { x: 1380, y: 110, w: 24, h: 100, mat: 'wood' },
        { x: 1330, y: 172, w: 130, h: 24, mat: 'wood' },
        { x: 1330, y: 204, w: 52, h: 40, mat: 'tv' },
        { x: 930, y: 106, w: 110, h: 92, mat: 'facade' },
        { x: 1490, y: 105, w: 110, h: 90, mat: 'sign', text: 'Kõik on plaanipärane!' },
        { x: 1375, y: 210, w: 36, h: 52, mat: 'barrel' },
        { x: 1165, y: 86, w: 36, h: 52, mat: 'barrel' }
      ],
      targets: [
        { x: 1080, y: 80, type: 'soldier', who: 'foe-9' },
        { x: 1080, y: 210, who: 'foe-8' },
        { x: 1330, y: 80, type: 'soldier', who: 'foe-9' }
      ]
    },
    {
      name: 'Puurid',
      shots: ['heavy', 'basic', 'boost'],
      stars: [1, 17000, 23500],
      terrain: [
        { pts: [[758, 0], [855, 110], [1125, 110], [1222, 0]] },
        { pts: [[1084, 0], [1160, 80], [1525, 80], [1601, 0]] }
      ],
      fun: [
        { x: 680, y: 45, w: 110, h: 90, mat: 'sign', text: 'Ära küsi!' }, { x: 595, y: 31, w: 40, h: 62, mat: 'matr' }
      ],
      blocks: [
        { x: 1060, y: 155, w: 90, h: 90, mat: 'cage', shape: 'frame', t: 6 },
        { x: 1200, y: 120, w: 24, h: 80, mat: 'stone' },
        { x: 1290, y: 120, w: 24, h: 80, mat: 'stone' },
        { x: 1245, y: 172, w: 130, h: 24, mat: 'stone' },
        { x: 1245, y: 229, w: 90, h: 90, mat: 'cage', shape: 'frame', t: 6 },
        { x: 1390, y: 130, w: 24, h: 100, mat: 'wood' },
        { x: 1460, y: 125, w: 90, h: 90, mat: 'cage', shape: 'frame', t: 6 },
        { x: 930, y: 155, w: 110, h: 90, mat: 'sign', text: '3 päeva Kiievis?' },
        { x: 1358.5, y: 106, w: 36, h: 52, mat: 'barrel' },
        { x: 1321, y: 112, w: 36, h: 64, mat: 'fence' }
      ],
      targets: [
        { x: 1060, y: 136, type: 'soldier', who: 'foe-9' },
        { x: 1245, y: 216, who: 'foe-1' },
        { x: 1460, y: 106, type: 'soldier', who: 'foe-9' }
      ]
    },
    {
      name: 'Plaanipärane',
      shots: ['basic', 'split', 'bomb', 'heavy'],
      stars: [1, 25500, 30500],
      terrain: [
        { pts: [[709, 0], [785, 80], [1605, 80], [1681, 0]] }
      ],
      fun: [
        { x: 645, y: 49.5, w: 94, h: 99, mat: 'maja' }, { x: 572, y: 31, w: 40, h: 62, mat: 'matr' }
      ],
      blocks: [
        { x: 960, y: 102, w: 60, h: 44, mat: 'wood' },
        { x: 960, y: 144, w: 52, h: 40, mat: 'tv' },
        { x: 1030, y: 102, w: 60, h: 44, mat: 'wood' },
        { x: 1030, y: 144, w: 52, h: 40, mat: 'tv' },
        { x: 1110, y: 140, w: 24, h: 120, mat: 'wood' },
        { x: 1250, y: 140, w: 24, h: 120, mat: 'wood' },
        { x: 1180, y: 212, w: 170, h: 24, mat: 'wood' },
        { x: 1180, y: 244, w: 52, h: 40, mat: 'tv' },
        { x: 1140, y: 254, w: 24, h: 60, mat: 'wood' },
        { x: 1220, y: 254, w: 24, h: 60, mat: 'wood' },
        { x: 1180, y: 296, w: 120, h: 24, mat: 'wood' },
        { x: 1390, y: 132, w: 120, h: 104, mat: 'stone', shape: 'frame', t: 16 },
        { x: 1390, y: 196, w: 140, h: 24, mat: 'stone' },
        { x: 1415, y: 253, w: 90, h: 90, mat: 'cage', shape: 'frame', t: 6 },
        { x: 1345, y: 230, w: 44, h: 44, mat: 'tnt' },
        { x: 860, y: 126, w: 110, h: 92, mat: 'facade' },
        { x: 1530, y: 125, w: 110, h: 90, mat: 'sign', text: '3 päeva Kiievis?' },
        { x: 1300, y: 106, w: 36, h: 52, mat: 'barrel' }
      ],
      targets: [
        { x: 1180, y: 100, type: 'soldier', who: 'foe-9' },
        { x: 1180, y: 334, who: 'foe-6' },
        { x: 1390, y: 116, type: 'soldier', who: 'foe-9' },
        { x: 1415, y: 240, who: 'foe-2' }
      ]
    },
    {
      name: 'Punker',
      shots: ['heavy', 'bomb', 'basic', 'heavy', 'bomb', 'basic'],
      stars: [1, 23000, 28500],
      terrain: [
        { pts: [[702, 0], [820, 140], [980, 140], [1098, 0]] },
        { pts: [[978, 0], [1040, 60], [1490, 60], [1552, 0]] }
      ],
      fun: [
        { x: 655, y: 24.5, w: 58, h: 49, mat: 'kohver' }, { x: 582, y: 36, w: 74, h: 72, mat: 'lumi' }
      ],
      blocks: [
        { x: 900, y: 155, w: 120, h: 30, mat: 'wire' },
        { x: 1132.8, y: 115, w: 140, h: 110, mat: 'concrete', shape: 'frame', t: 20 },
        { x: 1150, y: 182, w: 180, h: 24, mat: 'concrete' },
        { x: 1090, y: 229, w: 24, h: 70, mat: 'brick' },
        { x: 1210, y: 229, w: 24, h: 70, mat: 'brick' },
        { x: 1150, y: 276, w: 150, h: 24, mat: 'brick' },
        { x: 1150, y: 302.7, w: 120, h: 30, mat: 'wire' },
        { x: 1341.7, y: 105, w: 110, h: 90, mat: 'sign', text: 'Kõik on plaanipärane!' },
        { x: 1408.7, y: 105, w: 24, h: 90, mat: 'brick' },
        { x: 1268.8, y: 86, w: 36, h: 52, mat: 'barrel' },
        { x: 1226.8, y: 92, w: 48, h: 64, mat: 'fence' }
      ],
      targets: [
        { x: 1150, y: 112, type: 'tough', who: 'foe-3' },
        { x: 1150, y: 214, type: 'soldier', who: 'foe-9' },
        { x: 1440, y: 80, type: 'soldier', who: 'foe-9' }
      ]
    },
    {
      name: 'Kõnepult',
      shots: ['heavy', 'basic', 'split', 'bomb', 'basic'],
      stars: [1, 30500, 38000],
      terrain: [
        { pts: [[893, 0], [955, 60], [1610, 60], [1672, 0]] }
      ],
      fun: [
        { x: 840, y: 35, w: 60, h: 70, mat: 'speaker' }, { x: 842, y: 105, w: 60, h: 70, mat: 'speaker' },
        { x: 765, y: 27.5, w: 58, h: 55, mat: 'valik' }, { x: 655, y: 34.5, w: 130, h: 69, mat: 'troll' }
      ],
      blocks: [
        { x: 1000, y: 120, w: 24, h: 120, mat: 'wood' },
        { x: 1080, y: 120, w: 24, h: 120, mat: 'wood' },
        { x: 1040, y: 192, w: 130, h: 24, mat: 'wood' },
        { x: 1040, y: 239, w: 60, h: 70, mat: 'speaker' },
        { x: 1155, y: 75, w: 120, h: 30, mat: 'wire' },
        { x: 1230, y: 115, w: 24, h: 110, mat: 'brick' },
        { x: 1350, y: 115, w: 24, h: 110, mat: 'brick' },
        { x: 1290, y: 182, w: 150, h: 24, mat: 'brick' },
        { x: 1470, y: 106, w: 110, h: 92, mat: 'facade' },
        { x: 1235, y: 220, w: 36, h: 52, mat: 'barrel' },
        { x: 1345, y: 220, w: 36, h: 52, mat: 'barrel' },
        { x: 1180, y: 250, w: 50, h: 70, mat: 'fuel', hang: { x: 1180, y: 420 } },
        { x: 1388, y: 92, w: 48, h: 64, mat: 'fence' }
      ],
      targets: [
        { x: 1040, y: 80, type: 'soldier', who: 'foe-9' },
        { x: 1290, y: 92, type: 'tough', who: 'foe-3' },
        { x: 1290, y: 220, who: 'foe-4' },
        { x: 1560, y: 80, type: 'soldier', who: 'foe-9' }
      ]
    },
    {
      name: 'Sild',
      shots: ['boost', 'split', 'bomb', 'heavy', 'heavy'],
      stars: [1, 37000, 46000],
      water: [[1030, 1370]],
      news: { won: ['Riigitelevisioon: president on täiesti terve ja puhkab plaanipäraselt', 'Riigitelevisioon: kõik on plaanipärane kuni uue teateni'], lost: ['Riigitelevisioon: president jäi ellu, nagu alati', 'Riigitelevisioon: sild on täiesti terve, nagu alati'] },
      terrain: [
        { pts: [[960, 0], [1030, 0], [1030, 160], [960, 160]] },
        { pts: [[1370, 0], [1440, 0], [1440, 160], [1370, 160]] }
      ],
      fun: [
        { x: 870, y: 62, w: 118, h: 124, mat: 'maja' }, { x: 735, y: 34.5, w: 130, h: 69, mat: 'troll' },
        { x: 638, y: 31, w: 40, h: 62, mat: 'matr' }, { x: 585, y: 35, w: 50, h: 70, mat: 'fuel', rocket: true }
      ],
      blocks: [
        { x: 1200, y: 80, w: 30, h: 160, mat: 'brick' },
        { x: 1110, y: 171, w: 180, h: 22, mat: 'brick' },
        { x: 1290, y: 171, w: 180, h: 22, mat: 'brick' },
        { x: 1060, y: 202, w: 52, h: 40, mat: 'tv' },
        { x: 1344.9, y: 202, w: 52, h: 40, mat: 'tv' },
        { x: 1131.9, y: 227, w: 24, h: 90, mat: 'brick' },
        { x: 1267.4, y: 227, w: 24, h: 90, mat: 'brick' },
        { x: 1200, y: 284, w: 140, h: 24, mat: 'brick' },
        { x: 1420, y: 195, w: 80, h: 70, mat: 'sign', text: 'Sild on terve!' },
        { x: 1160, y: 208, w: 36, h: 52, mat: 'barrel' },
        { x: 1237.4, y: 208, w: 36, h: 52, mat: 'barrel' }
      ],
      targets: [
        { x: 1200, y: 202, type: 'soldier', who: 'foe-9' },
        { x: 1200, y: 328, type: 'boss', lives: 4, who: 'foe-5' },
        { x: 985, y: 192, type: 'tough', who: 'foe-3' },
        { x: 1300, y: 202, type: 'soldier', who: 'foe-9' }
      ]
    }
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = LEVELS;
  root.SLING_LEVELS = LEVELS;
})(typeof window !== 'undefined' ? window : globalThis);
