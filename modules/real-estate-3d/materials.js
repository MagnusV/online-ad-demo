/**
 * AdModules.RealEstate3DMaterials — PBR protseduursed arhitektuursed Three.js materjalid
 *
 * Eraldi värvikaart (map), kareduse kaart (roughnessMap, roughness: 1.0) ja reljeefikaart (bumpMap):
 * - Hele täpiline/paneelidega fassaad (whitePanelMat)
 * - Põhjamaine tellis-/terrakotafassaad (terracottaBrickMat)
 * - Valge arhitektuurne betoon / rõduplaat (balconySlabMat)
 * - Harjatud metallpiirded (railingMetalMat) ja tumehall viimistlus (darkTrimMat)
 * - Peegeldav klaas (glassMat)
 * - Looduslik muru (grassMat) ja sillutatud jalakäijate tee (walkwayMat)
 * - Ühtne dispose() kõigi tekstuuride ja materjalide vabastamiseks
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});

  function createFacadeMaterials(THREE) {
    const textures = [];
    const materials = [];

    function registerTex(tex, repeatX, repeatY) {
      const rx = repeatX == null ? 1 : repeatX;
      const ry = repeatY == null ? 1 : repeatY;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(rx, ry);
      tex.anisotropy = 4;
      if ('colorSpace' in tex && THREE.SRGBColorSpace) {
        tex.colorSpace = THREE.SRGBColorSpace;
      } else if ('encoding' in tex && THREE.sRGBEncoding) {
        tex.encoding = THREE.sRGBEncoding;
      }
      tex.needsUpdate = true;
      textures.push(tex);
      return tex;
    }

    function registerLinearTex(tex, repeatX, repeatY) {
      const rx = repeatX == null ? 1 : repeatX;
      const ry = repeatY == null ? 1 : repeatY;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(rx, ry);
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      textures.push(tex);
      return tex;
    }

    function hash2(x, y) {
      const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
      return s - Math.floor(s);
    }

    function makeCanvas(size) {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      return { canvas: c, ctx: c.getContext('2d') };
    }

    // 1. VALGE TÄPILINE / PANEELIDEGA FASSAAD (map + roughnessMap + bumpMap)
    const pCol = makeCanvas(512);
    const pBump = makeCanvas(512);
    const pRough = makeCanvas(256);

    pCol.ctx.fillStyle = '#f3f4f6';
    pCol.ctx.fillRect(0, 0, 512, 512);
    pBump.ctx.fillStyle = '#888888';
    pBump.ctx.fillRect(0, 0, 512, 512);
    pRough.ctx.fillStyle = '#cecece'; // ~0.80 krohv (elavam valgusreaktsioon)
    pRough.ctx.fillRect(0, 0, 256, 256);

    const plasterClouds = [
      [110, 140, 190, 'rgba(210, 214, 218, 0.22)'],
      [370, 290, 210, 'rgba(255, 255, 255, 0.24)'],
      [250, 420, 175, 'rgba(198, 204, 210, 0.18)'],
      [420, 90, 160, 'rgba(220, 224, 228, 0.2)']
    ];
    for (let ci = 0; ci < plasterClouds.length; ci += 1) {
      const cl = plasterClouds[ci];
      const g = pCol.ctx.createRadialGradient(cl[0], cl[1], 10, cl[0], cl[1], cl[2]);
      g.addColorStop(0, cl[3]);
      g.addColorStop(1, 'rgba(233, 236, 239, 0)');
      pCol.ctx.fillStyle = g;
      pCol.ctx.fillRect(0, 0, 512, 512);
    }

    for (let n = 0; n < 2200; n += 1) {
      const nx = Math.floor(hash2(n, 1.3) * 512);
      const ny = Math.floor(hash2(n, 7.9) * 512);
      pCol.ctx.fillStyle = n % 2 === 0 ? 'rgba(130, 138, 146, 0.09)' : 'rgba(255, 255, 255, 0.14)';
      pCol.ctx.fillRect(nx, ny, 2, 2);
      if (n < 1000) {
        const rv = n % 2 === 0 ? '#cccccc' : '#e4e4e4';
        pRough.ctx.fillStyle = rv;
        pRough.ctx.fillRect(nx >> 1, ny >> 1, 2, 2);
      }
    }

    for (let y = 16; y < 512; y += 28) {
      for (let x = 16; x < 512; x += 28) {
        const jx = (hash2(x, y) - 0.5) * 3.2;
        const jy = (hash2(y, x) - 0.5) * 3.2;
        const alpha = 0.18 + hash2(x + 11, y + 5) * 0.12;
        pCol.ctx.fillStyle = 'rgba(105, 116, 128, ' + alpha.toFixed(2) + ')';
        pCol.ctx.beginPath();
        pCol.ctx.arc(x + jx, y + jy, 1.2, 0, Math.PI * 2);
        pCol.ctx.fill();

        pBump.ctx.fillStyle = '#626262';
        pBump.ctx.beginPath();
        pBump.ctx.arc(x + jx, y + jy, 1.25, 0, Math.PI * 2);
        pBump.ctx.fill();
      }
    }

    pCol.ctx.strokeStyle = 'rgba(128, 136, 146, 0.34)';
    pCol.ctx.lineWidth = 1.5;
    pBump.ctx.strokeStyle = '#444444';
    pBump.ctx.lineWidth = 2.5;
    pRough.ctx.strokeStyle = '#f0f0f0';
    pRough.ctx.lineWidth = 1.5;

    [128, 256, 384].forEach(function (pos) {
      pCol.ctx.beginPath(); pCol.ctx.moveTo(0, pos); pCol.ctx.lineTo(512, pos); pCol.ctx.stroke();
      pBump.ctx.beginPath(); pBump.ctx.moveTo(0, pos); pBump.ctx.lineTo(512, pos); pBump.ctx.stroke();
      pRough.ctx.beginPath(); pRough.ctx.moveTo(0, pos * 0.5); pRough.ctx.lineTo(256, pos * 0.5); pRough.ctx.stroke();
    });
    pCol.ctx.beginPath(); pCol.ctx.moveTo(256, 0); pCol.ctx.lineTo(256, 512); pCol.ctx.stroke();
    pBump.ctx.beginPath(); pBump.ctx.moveTo(256, 0); pBump.ctx.lineTo(256, 512); pBump.ctx.stroke();
    pRough.ctx.beginPath(); pRough.ctx.moveTo(128, 0); pRough.ctx.lineTo(128, 256); pRough.ctx.stroke();

    const whitePanelMap = registerTex(new THREE.CanvasTexture(pCol.canvas), 1.2, 1.2);
    const whitePanelBump = registerLinearTex(new THREE.CanvasTexture(pBump.canvas), 1.2, 1.2);
    const whitePanelRoughness = registerLinearTex(new THREE.CanvasTexture(pRough.canvas), 1.2, 1.2);

    const whitePanelMat = new THREE.MeshStandardMaterial({
      map: whitePanelMap,
      roughnessMap: whitePanelRoughness,
      bumpMap: whitePanelBump,
      bumpScale: 0.022,
      roughness: 1.0,
      metalness: 0.04,
      envMapIntensity: 0.72
    });
    materials.push(whitePanelMat);

    // 2. PÕHJAMAINE TELLIS- / TERRAKOTAFASSAAD (suurem 1024×1024 map + roughnessMap + bumpMap, rikkalik kontrast)
    const bCol = makeCanvas(1024);
    const bBump = makeCanvas(512);
    const bRough = makeCanvas(512);

    bCol.ctx.fillStyle = '#c9bfb2'; // Selgem hele mördivuuk kontrasti jaoks
    bCol.ctx.fillRect(0, 0, 1024, 1024);
    bBump.ctx.fillStyle = '#2e2e2e';
    bBump.ctx.fillRect(0, 0, 512, 512);
    bRough.ctx.fillStyle = '#f2f2f2'; // Matt mördivuuk
    bRough.ctx.fillRect(0, 0, 512, 512);

    const rows = 28;
    const cols = 12;
    const rowH = 1024 / rows;
    const colW = 1024 / cols;
    const mortar = 2.8;
    // Rikkalikud, soojad ja kontrastsemad põhjamaised savitellise toonid
    const brickTones = ['#9c5235', '#824129', '#ad6041', '#6e3622', '#8f4a2f', '#a4593b', '#773b25', '#964e33'];

    for (let r = 0; r < rows; r += 1) {
      const offset = (r % 2) * (colW * 0.5) + (hash2(r, 3.1) - 0.5) * 4;
      for (let c = -1; c <= cols; c += 1) {
        const seed = hash2(r + 1.7, c + 5.3);
        const seed2 = hash2(c + 9.1, r + 2.4);
        const tone = brickTones[Math.floor(seed * brickTones.length) % brickTones.length];
        const x = c * colW + offset + mortar * 0.5;
        const y = r * rowH + mortar * 0.5;
        const w = Math.max(4, colW - mortar);
        const h = Math.max(4, rowH - mortar);

        bCol.ctx.fillStyle = tone;
        bCol.ctx.fillRect(x, y, w, h);

        // Pehme kivi toonivariatsioon ja kerge põletusvari
        bCol.ctx.fillStyle = seed2 > 0.5 ? 'rgba(240, 228, 214, 0.06)' : 'rgba(24, 16, 12, 0.08)';
        bCol.ctx.fillRect(x, y, w, h * (0.35 + seed * 0.3));

        const bumpVal = Math.round(168 + seed * 42);
        bBump.ctx.fillStyle = 'rgb(' + bumpVal + ',' + bumpVal + ',' + bumpVal + ')';
        bBump.ctx.fillRect(x * 0.5, y * 0.5, w * 0.5, h * 0.5);

        const rVal = Math.round(216 + seed2 * 24); // 0.85–0.94 karedus tellisel
        bRough.ctx.fillStyle = 'rgb(' + rVal + ',' + rVal + ',' + rVal + ')';
        bRough.ctx.fillRect(x * 0.5, y * 0.5, w * 0.5, h * 0.5);
      }
    }

    // Suuremõõtmeline pehme ilmastikukiht üle 1024×1024 pinna (peidab kordumise täielikult)
    const brickWeath = [
      [240, 220, 380, 'rgba(54, 40, 32, 0.08)'],
      [760, 680, 410, 'rgba(232, 224, 214, 0.07)'],
      [520, 460, 340, 'rgba(46, 36, 30, 0.06)'],
      [840, 180, 300, 'rgba(62, 48, 40, 0.06)']
    ];
    for (let wi = 0; wi < brickWeath.length; wi += 1) {
      const wl = brickWeath[wi];
      const wg = bCol.ctx.createRadialGradient(wl[0], wl[1], 18, wl[0], wl[1], wl[2]);
      wg.addColorStop(0, wl[3]);
      wg.addColorStop(1, 'rgba(0,0,0,0)');
      bCol.ctx.fillStyle = wg;
      bCol.ctx.fillRect(0, 0, 1024, 1024);
    }

    const brickMap = registerTex(new THREE.CanvasTexture(bCol.canvas), 0.85, 1.25);
    const brickBump = registerLinearTex(new THREE.CanvasTexture(bBump.canvas), 0.85, 1.25);
    const brickRoughness = registerLinearTex(new THREE.CanvasTexture(bRough.canvas), 0.85, 1.25);

    const terracottaBrickMat = new THREE.MeshStandardMaterial({
      map: brickMap,
      roughnessMap: brickRoughness,
      bumpMap: brickBump,
      bumpScale: 0.036,
      roughness: 1.0,
      metalness: 0.03,
      envMapIntensity: 0.58
    });
    materials.push(terracottaBrickMat);

    // 3. VALGED KROHVIPINNAD JA KONSOOLSED RÕDUPLAADID (särav arhitektuurne valge + peen krohvifaktuur)
    const sCol = makeCanvas(512);
    const sBump = makeCanvas(512);
    const sRough = makeCanvas(256);

    sCol.ctx.fillStyle = '#f7f8fa';
    sCol.ctx.fillRect(0, 0, 512, 512);
    sBump.ctx.fillStyle = '#868686';
    sBump.ctx.fillRect(0, 0, 512, 512);
    sRough.ctx.fillStyle = '#b8b8b8'; // ~0.72 karge betoon/krohv
    sRough.ctx.fillRect(0, 0, 256, 256);

    for (let si = 0; si < 2400; si += 1) {
      const sx = Math.floor(hash2(si, 4.1) * 512);
      const sy = Math.floor(hash2(si, 8.7) * 512);
      sCol.ctx.fillStyle = si % 2 === 0 ? 'rgba(176,184,192,0.11)' : 'rgba(255,255,255,0.18)';
      sCol.ctx.fillRect(sx, sy, 2, 2);
      sBump.ctx.fillStyle = si % 2 === 0 ? '#7c7c7c' : '#949494';
      sBump.ctx.fillRect(sx, sy, 2, 2);
      if (si < 1200) {
        sRough.ctx.fillStyle = si % 2 === 0 ? '#b6b6b6' : '#d2d2d2';
        sRough.ctx.fillRect(sx >> 1, sy >> 1, 2, 2);
      }
    }
    // Puhas arhitektuurne servajoon
    sCol.ctx.strokeStyle = 'rgba(148,158,170,0.26)';
    sCol.ctx.lineWidth = 4;
    sCol.ctx.strokeRect(2, 2, 508, 508);

    const slabMap = registerTex(new THREE.CanvasTexture(sCol.canvas), 1.6, 1.2);
    const slabBump = registerLinearTex(new THREE.CanvasTexture(sBump.canvas), 1.6, 1.2);
    const slabRoughness = registerLinearTex(new THREE.CanvasTexture(sRough.canvas), 1.6, 1.2);

    const balconySlabMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: slabMap,
      roughnessMap: slabRoughness,
      bumpMap: slabBump,
      bumpScale: 0.018,
      roughness: 1.0,
      metalness: 0.04,
      envMapIntensity: 0.75
    });
    materials.push(balconySlabMat);

    // 4. HARJATUD METALLPIIRDED & TUMEHALL ANTRATSIITVIIMISTLUS (kõrgem kontrast + soe HDRI peegeldus)
    const mRough = makeCanvas(128);
    const mBump = makeCanvas(128);
    mRough.ctx.fillStyle = '#4c4c4c'; // ~0.30 teravam metalliläige
    mRough.ctx.fillRect(0, 0, 128, 128);
    mBump.ctx.fillStyle = '#808080';
    mBump.ctx.fillRect(0, 0, 128, 128);
    for (let my = 0; my < 128; my += 2) {
      const v = Math.round(64 + hash2(my, 2.7) * 28);
      mRough.ctx.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
      mRough.ctx.fillRect(0, my, 128, 1);
      mBump.ctx.fillStyle = my % 4 === 0 ? '#747474' : '#8c8c8c';
      mBump.ctx.fillRect(0, my, 128, 1);
    }
    const metalRoughness = registerLinearTex(new THREE.CanvasTexture(mRough.canvas), 2, 2);
    const metalBump = registerLinearTex(new THREE.CanvasTexture(mBump.canvas), 2, 2);

    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x1d242e,
      roughnessMap: metalRoughness,
      bumpMap: metalBump,
      bumpScale: 0.01,
      roughness: 1.0,
      metalness: 0.48,
      envMapIntensity: 1.25
    });
    materials.push(darkTrimMat);

    const railingMetalMat = new THREE.MeshStandardMaterial({
      color: 0xc2cbd4,
      roughnessMap: metalRoughness,
      bumpMap: metalBump,
      bumpScale: 0.008,
      roughness: 1.0,
      metalness: 0.86,
      envMapIntensity: 1.65
    });
    materials.push(railingMetalMat);

    // 5. KLAASAKNAD (soe HDRI keskkonnapeegeldus, ior: 1.5, selge läbipaistvus)
    const GlassCtor = THREE.MeshPhysicalMaterial || THREE.MeshStandardMaterial;
    const glassMat = new GlassCtor({
      color: 0x9ecae8,
      roughness: 0.05,
      metalness: 0.14,
      ior: 1.5,
      reflectivity: 0.94,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 2.2,
      transparent: true,
      opacity: 0.32,
      depthWrite: false
    });
    materials.push(glassMat);

    // 6. LOODUSLIK MURU (rikkalik, elav päikeseline roheline + bumpMap/roughnessMap)
    const gCol = makeCanvas(256);
    const gBump = makeCanvas(256);
    const gRough = makeCanvas(256);
    gCol.ctx.fillStyle = '#3f6a3e';
    gCol.ctx.fillRect(0, 0, 256, 256);
    gBump.ctx.fillStyle = '#808080';
    gBump.ctx.fillRect(0, 0, 256, 256);
    gRough.ctx.fillStyle = '#eaeaea'; // ~0.92 matt muru
    gRough.ctx.fillRect(0, 0, 256, 256);

    const grassPatches = [
      [60, 70, 90, 'rgba(56, 86, 62, 0.28)'],
      [190, 180, 95, 'rgba(92, 122, 86, 0.22)'],
      [140, 60, 75, 'rgba(64, 96, 68, 0.2)']
    ];
    for (let gp = 0; gp < grassPatches.length; gp += 1) {
      const gl = grassPatches[gp];
      const gg = gCol.ctx.createRadialGradient(gl[0], gl[1], 6, gl[0], gl[1], gl[2]);
      gg.addColorStop(0, gl[3]);
      gg.addColorStop(1, 'rgba(0,0,0,0)');
      gCol.ctx.fillStyle = gg;
      gCol.ctx.fillRect(0, 0, 256, 256);
    }
    for (let gi = 0; gi < 2600; gi += 1) {
      const gx = Math.floor(hash2(gi, 3.3) * 256);
      const gy = Math.floor(hash2(gi, 9.1) * 256);
      gCol.ctx.fillStyle = gi % 3 === 0 ? 'rgba(96, 128, 88, 0.24)' : 'rgba(42, 66, 46, 0.22)';
      gCol.ctx.fillRect(gx, gy, 2, 3);
      gBump.ctx.fillStyle = gi % 2 === 0 ? '#9c9c9c' : '#686868';
      gBump.ctx.fillRect(gx, gy, 2, 2);
      gRough.ctx.fillStyle = gi % 2 === 0 ? '#e0e0e0' : '#f4f4f4';
      gRough.ctx.fillRect(gx, gy, 2, 2);
    }
    const grassMap = registerTex(new THREE.CanvasTexture(gCol.canvas), 3.5, 3.5);
    const grassBump = registerLinearTex(new THREE.CanvasTexture(gBump.canvas), 3.5, 3.5);
    const grassRoughness = registerLinearTex(new THREE.CanvasTexture(gRough.canvas), 3.5, 3.5);

    const grassMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: grassMap,
      roughnessMap: grassRoughness,
      bumpMap: grassBump,
      bumpScale: 0.03,
      roughness: 1.0,
      metalness: 0.0,
      envMapIntensity: 0.3
    });
    materials.push(grassMat);

    // 7. SILLUTATUD JALAKÄIJATE TEE (map + roughnessMap + bumpMap)
    const wCol = makeCanvas(256);
    const wBump = makeCanvas(256);
    const wRough = makeCanvas(256);
    wCol.ctx.fillStyle = '#737d89';
    wCol.ctx.fillRect(0, 0, 256, 256);
    wBump.ctx.fillStyle = '#484848';
    wBump.ctx.fillRect(0, 0, 256, 256);
    wRough.ctx.fillStyle = '#ebebeb';
    wRough.ctx.fillRect(0, 0, 256, 256);

    const pRows = 8;
    const pCols = 4;
    const prH = 256 / pRows;
    const pcW = 256 / pCols;
    const pTones = ['#87909b', '#7e8893', '#9098a3', '#838c96'];
    for (let pr = 0; pr < pRows; pr += 1) {
      const pOff = (pr % 2) * (pcW * 0.5);
      for (let pc = -1; pc <= pCols; pc += 1) {
        const ps = hash2(pr + 4.2, pc + 1.9);
        const px = pc * pcW + pOff + 1.5;
        const py = pr * prH + 1.5;
        wCol.ctx.fillStyle = pTones[Math.floor(ps * pTones.length) % pTones.length];
        wCol.ctx.fillRect(px, py, pcW - 3, prH - 3);
        const bv = Math.round(168 + ps * 34);
        wBump.ctx.fillStyle = 'rgb(' + bv + ',' + bv + ',' + bv + ')';
        wBump.ctx.fillRect(px, py, pcW - 3, prH - 3);
        const rv = Math.round(205 + ps * 30);
        wRough.ctx.fillStyle = 'rgb(' + rv + ',' + rv + ',' + rv + ')';
        wRough.ctx.fillRect(px, py, pcW - 3, prH - 3);
      }
    }
    const walkwayMap = registerTex(new THREE.CanvasTexture(wCol.canvas), 3, 2);
    const walkwayBump = registerLinearTex(new THREE.CanvasTexture(wBump.canvas), 3, 2);
    const walkwayRoughness = registerLinearTex(new THREE.CanvasTexture(wRough.canvas), 3, 2);

    const walkwayMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: walkwayMap,
      roughnessMap: walkwayRoughness,
      bumpMap: walkwayBump,
      bumpScale: 0.02,
      roughness: 1.0,
      metalness: 0.02,
      envMapIntensity: 0.4
    });
    materials.push(walkwayMat);

    return {
      whitePanelMat: whitePanelMat,
      terracottaBrickMat: terracottaBrickMat,
      balconySlabMat: balconySlabMat,
      darkTrimMat: darkTrimMat,
      railingMetalMat: railingMetalMat,
      glassMat: glassMat,
      grassMat: grassMat,
      walkwayMat: walkwayMat,
      textures: {
        whitePanelMap: whitePanelMap,
        whitePanelBump: whitePanelBump,
        whitePanelRoughness: whitePanelRoughness,
        brickMap: brickMap,
        brickBump: brickBump,
        brickRoughness: brickRoughness,
        slabMap: slabMap,
        slabBump: slabBump,
        slabRoughness: slabRoughness
      },
      dispose: function () {
        textures.forEach(function (t) {
          if (t && typeof t.dispose === 'function') t.dispose();
        });
        materials.forEach(function (m) {
          if (m && typeof m.dispose === 'function') m.dispose();
        });
      }
    };
  }

  AdModules.RealEstate3DMaterials = Object.freeze({
    createFacadeMaterials: createFacadeMaterials
  });
})(window);
