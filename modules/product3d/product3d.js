(function (root) {
  'use strict';

  var AdModules = root.AdModules = root.AdModules || {};

  var DEFAULT_VARIANTS = [
    {
      id: 'pohlamari',
      name: 'Pohlamari',
      color: '#c83e4d',
      accent: '#f9c74f',
      bgFrom: '#3d1520',
      bgTo: '#160a10',
      labelText: 'POHLAMARI',
      subtitle: 'Kerge gaseeritud marjajook',
      metalness: 0.25,
      roughness: 0.28
    },
    {
      id: 'kadakas',
      name: 'Kadakas',
      color: '#2a7f62',
      accent: '#a7f3d0',
      bgFrom: '#10352a',
      bgTo: '#081813',
      labelText: 'KADAKAS',
      subtitle: 'Põhjamaine ürdine toonik',
      metalness: 0.3,
      roughness: 0.25
    },
    {
      id: 'astelpaju',
      name: 'Astelpaju',
      color: '#e07a22',
      accent: '#fde68a',
      bgFrom: '#45240b',
      bgTo: '#1a0e05',
      labelText: 'ASTELPAJU',
      subtitle: 'Vitamiinirikas tsitrusejook',
      metalness: 0.22,
      roughness: 0.3
    }
  ];

  function prefersReducedMotion() {
    return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function createEl(tag, className, text) {
    var el = document.createElement(tag);
    if (className) {
      el.className = className;
    }
    if (typeof text === 'string') {
      el.textContent = text;
    }
    return el;
  }

  function hasWebGL() {
    if (!root.THREE) {
      return false;
    }
    try {
      var canvas = document.createElement('canvas');
      return !!(
        root.WebGLRenderingContext &&
        (canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
      );
    } catch (e) {
      return false;
    }
  }

  function hexToRgb(hex) {
    var clean = String(hex || '#334155').replace('#', '');
    if (clean.length === 3) {
      clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    }
    var num = parseInt(clean, 16);
    if (isNaN(num)) {
      return { r: 51, g: 65, b: 85 };
    }
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255
    };
  }

  function createLabelCanvasTexture(THREE, brand, variant) {
    var canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = variant.color || '#2563eb';
    ctx.fillRect(0, 0, canvas.width, 46);
    ctx.fillRect(0, canvas.height - 28, canvas.width, 28);

    ctx.fillStyle = variant.accent || '#fbbf24';
    ctx.fillRect(0, 46, canvas.width, 10);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(brand || 'PÕHJAALLIKAS').toUpperCase(), canvas.width / 2, 24);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 46px sans-serif';
    ctx.fillText(String(variant.labelText || variant.name || 'MAITSE').toUpperCase(), canvas.width / 2, 128);

    ctx.fillStyle = '#475569';
    ctx.font = '600 20px sans-serif';
    ctx.fillText(variant.subtitle || 'Käsitööjook 330 ml', canvas.width / 2, 182);

    var tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    // Silt kordub kaks korda ümber toote (ees ja taga), nii et tekst ei veni üle kogu ümbermõõdu
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.set(2, 1);
    tex.needsUpdate = true;
    return tex;
  }

  function createShadowTexture(THREE) {
    var canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    var ctx = canvas.getContext('2d');
    var grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 120);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.48)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.18)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    var tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  function buildBottleModel(THREE, variant, brand) {
    var group = new THREE.Group();

    var points = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.62, 0.0),
      new THREE.Vector2(0.68, 0.08),
      new THREE.Vector2(0.68, 1.48),
      new THREE.Vector2(0.64, 1.72),
      new THREE.Vector2(0.36, 2.08),
      new THREE.Vector2(0.24, 2.38),
      new THREE.Vector2(0.24, 2.75),
      new THREE.Vector2(0.27, 2.8),
      new THREE.Vector2(0.22, 2.82),
      new THREE.Vector2(0.0, 2.82)
    ];

    var bodyGeo = new THREE.LatheGeometry(points, 40);
    var bodyMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(variant.color),
      metalness: typeof variant.metalness === 'number' ? variant.metalness : 0.25,
      roughness: typeof variant.roughness === 'number' ? variant.roughness : 0.28
    });
    var bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    bodyMesh.name = 'p3-body';
    group.add(bodyMesh);

    var capGeo = new THREE.CylinderGeometry(0.27, 0.27, 0.24, 32);
    var capMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(variant.accent || '#e2e8f0'),
      metalness: 0.45,
      roughness: 0.3
    });
    var capMesh = new THREE.Mesh(capGeo, capMat);
    capMesh.position.y = 2.9;
    capMesh.name = 'p3-cap';
    group.add(capMesh);

    var labelGeo = new THREE.CylinderGeometry(0.692, 0.692, 1.05, 40, 1, true);
    var labelTex = createLabelCanvasTexture(THREE, brand, variant);
    var labelMat = new THREE.MeshStandardMaterial({
      map: labelTex,
      metalness: 0.08,
      roughness: 0.45
    });
    var labelMesh = new THREE.Mesh(labelGeo, labelMat);
    labelMesh.position.y = 0.85;
    labelMesh.name = 'p3-label';
    group.add(labelMesh);

    group.position.y = -1.45;
    return {
      root: group,
      bodyMat: bodyMat,
      capMat: capMat,
      labelMat: labelMat
    };
  }

  function buildCanModel(THREE, variant, brand) {
    var group = new THREE.Group();

    var bodyGeo = new THREE.CylinderGeometry(0.76, 0.76, 2.15, 44);
    var bodyMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(variant.color),
      metalness: typeof variant.metalness === 'number' ? variant.metalness : 0.55,
      roughness: typeof variant.roughness === 'number' ? variant.roughness : 0.24
    });
    var bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    bodyMesh.position.y = 1.18;
    bodyMesh.name = 'p3-body';
    group.add(bodyMesh);

    var metalMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#dbe4ee'),
      metalness: 0.82,
      roughness: 0.22
    });

    var topRimGeo = new THREE.CylinderGeometry(0.68, 0.76, 0.14, 44);
    var topRim = new THREE.Mesh(topRimGeo, metalMat);
    topRim.position.y = 2.32;
    group.add(topRim);

    var bottomRimGeo = new THREE.CylinderGeometry(0.76, 0.68, 0.12, 44);
    var bottomRim = new THREE.Mesh(bottomRimGeo, metalMat);
    bottomRim.position.y = 0.06;
    group.add(bottomRim);

    var capGeo = new THREE.TorusGeometry(0.14, 0.03, 10, 24);
    var capMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(variant.accent || '#cbd5e1'),
      metalness: 0.7,
      roughness: 0.25
    });
    var tabMesh = new THREE.Mesh(capGeo, capMat);
    tabMesh.rotation.x = Math.PI / 2;
    tabMesh.position.set(0.08, 2.41, 0);
    tabMesh.name = 'p3-cap';
    group.add(tabMesh);

    var labelGeo = new THREE.CylinderGeometry(0.772, 0.772, 1.45, 44, 1, true);
    var labelTex = createLabelCanvasTexture(THREE, brand, variant);
    var labelMat = new THREE.MeshStandardMaterial({
      map: labelTex,
      metalness: 0.15,
      roughness: 0.35
    });
    var labelMesh = new THREE.Mesh(labelGeo, labelMat);
    labelMesh.position.y = 1.18;
    labelMesh.name = 'p3-label';
    group.add(labelMesh);

    group.position.y = -1.2;
    return {
      root: group,
      bodyMat: bodyMat,
      capMat: capMat,
      labelMat: labelMat
    };
  }

  function disposeObject3D(obj) {
    if (!obj) {
      return;
    }
    obj.traverse(function (node) {
      if (node.geometry && typeof node.geometry.dispose === 'function') {
        node.geometry.dispose();
      }
      if (node.material) {
        var mats = Array.isArray(node.material) ? node.material : [node.material];
        for (var i = 0; i < mats.length; i++) {
          var m = mats[i];
          if (m.map && typeof m.map.dispose === 'function') {
            m.map.dispose();
          }
          if (typeof m.dispose === 'function') {
            m.dispose();
          }
        }
      }
    });
  }

  function mount(container, options) {
    if (!container) {
      throw new Error('AdModules.Product3D: container on kohustuslik');
    }

    var opts = options || {};
    var variants = Array.isArray(opts.variants) && opts.variants.length ? opts.variants : DEFAULT_VARIANTS;
    var productType = opts.product === 'can' ? 'can' : 'bottle';
    var brandName = typeof opts.brand === 'string' && opts.brand ? opts.brand : 'Põhjaallikas';
    var priceText = typeof opts.price === 'string' ? opts.price : '2,90 €';
    var ctaData = opts.cta !== undefined ? opts.cta : { label: 'Lisa ostukorvi', href: '#toode-osta' };
    var reducedMotion = prefersReducedMotion();
    var autoRotateEnabled = opts.autoRotate !== false && !reducedMotion;

    var activeVariant = variants[0];
    var state = {
      variantId: activeVariant.id,
      product: productType,
      rotationDeg: 0,
      webgl: hasWebGL(),
      destroyed: false
    };

    container.innerHTML = '';

    var rootEl = createEl('div', 'p3-root');
    rootEl.setAttribute('data-product', productType);

    var layoutEl = createEl('div', 'p3-layout');

    var viewportWrap = createEl('div', 'p3-viewport-wrap');
    var stageEl = createEl('div', 'p3-stage');
    stageEl.tabIndex = 0;
    stageEl.setAttribute('role', 'region');
    stageEl.setAttribute('aria-label', '3D toote vaade. Kasuta pööramiseks nooleklahve või lohista.');

    var dragHint = createEl('div', 'p3-hint', 'Lohista pööramiseks');
    viewportWrap.appendChild(stageEl);
    viewportWrap.appendChild(dragHint);

    var infoCard = createEl('div', 'p3-card');
    var brandEl = createEl('div', 'p3-brand', brandName);
    var titleEl = createEl('h2', 'p3-title', activeVariant.name);
    var descEl = createEl('p', 'p3-desc', activeVariant.subtitle || 'Käsitööjook looduslikest koostisosadest');
    var priceEl = createEl('div', 'p3-price', priceText);

    var variantsWrap = createEl('div', 'p3-variants');
    variantsWrap.setAttribute('role', 'group');
    variantsWrap.setAttribute('aria-label', 'Toote variandid');

    var variantButtons = {};
    for (var i = 0; i < variants.length; i++) {
      (function (v) {
        var btn = createEl('button', 'p3-variant-btn');
        btn.type = 'button';
        btn.setAttribute('data-variant-id', v.id);
        btn.setAttribute('aria-pressed', v.id === activeVariant.id ? 'true' : 'false');
        var dot = createEl('span', 'p3-swatch');
        dot.style.backgroundColor = v.color;
        var txt = createEl('span', 'p3-variant-name', v.name);
        btn.appendChild(dot);
        btn.appendChild(txt);
        btn.addEventListener('click', function () {
          selectVariant(v.id, true);
        });
        variantsWrap.appendChild(btn);
        variantButtons[v.id] = btn;
      })(variants[i]);
    }

    var ctaLink = null;
    if (ctaData && ctaData.label) {
      ctaLink = createEl('a', 'p3-cta', ctaData.label);
      ctaLink.href = ctaData.href || '#';
      if (ctaData.target) {
        ctaLink.target = ctaData.target;
        if (ctaData.target === '_blank') {
          ctaLink.rel = 'noopener noreferrer';
        }
      }
      ctaLink.addEventListener('click', function (e) {
        if (typeof opts.onCtaClick === 'function') {
          opts.onCtaClick(e, { variantId: state.variantId, product: state.product });
        }
      });
    }

    infoCard.appendChild(brandEl);
    infoCard.appendChild(titleEl);
    infoCard.appendChild(descEl);
    infoCard.appendChild(priceEl);
    infoCard.appendChild(variantsWrap);
    if (ctaLink) {
      infoCard.appendChild(ctaLink);
    }

    layoutEl.appendChild(viewportWrap);
    layoutEl.appendChild(infoCard);
    rootEl.appendChild(layoutEl);
    container.appendChild(rootEl);

    function applyBackground(variant) {
      var from = variant.bgFrom || variant.color || '#1e293b';
      var to = variant.bgTo || '#0f172a';
      rootEl.style.background = 'radial-gradient(circle at 32% 40%, ' + from + ' 0%, ' + to + ' 78%)';
    }

    function applySizeClasses() {
      if (state.destroyed) {
        return;
      }
      var w = container.clientWidth || rootEl.clientWidth || 0;
      var h = container.clientHeight || rootEl.clientHeight || 0;
      rootEl.classList.remove('p3-size-sm', 'p3-size-md', 'p3-size-tv');
      if (w >= 1600 || h >= 950) {
        rootEl.classList.add('p3-size-tv');
      } else if (w <= 640) {
        rootEl.classList.add('p3-size-sm');
      } else {
        rootEl.classList.add('p3-size-md');
      }
      if (renderer && camera) {
        resizeRenderer();
      }
    }

    // Fallback UI kui WebGL pole saadaval
    var fallbackBody = null;
    var fallbackLabel = null;
    if (!state.webgl) {
      dragHint.style.display = 'none';
      var fb = createEl('div', 'p3-fallback p3-fallback-' + productType);
      fallbackBody = createEl('div', 'p3-fb-body');
      var fbCap = createEl('div', 'p3-fb-cap');
      fallbackLabel = createEl('div', 'p3-fb-label', activeVariant.labelText || activeVariant.name);
      fallbackBody.appendChild(fbCap);
      fallbackBody.appendChild(fallbackLabel);
      fb.appendChild(fallbackBody);
      stageEl.appendChild(fb);
    }

    // Three.js muutujad
    var THREE = root.THREE;
    var renderer = null;
    var scene = null;
    var camera = null;
    var pivot = null;
    var modelParts = null;
    var shadowPlane = null;
    var rafId = null;
    var isVisible = true;
    var isTabActive = !document.hidden;

    var rotationY = 0;
    var velocityY = 0;
    var targetBodyColor = null;
    var targetCapColor = null;
    var dragging = false;
    var lastClientX = 0;
    var lastInteractTime = 0;
    var lastFrameTime = 0;

    function resizeRenderer() {
      if (!renderer || !camera || state.destroyed) {
        return;
      }
      var w = stageEl.clientWidth || 320;
      var h = stageEl.clientHeight || 320;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, 2));
      renderer.setSize(w, h, false);
    }

    if (state.webgl) {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, 2));
      renderer.domElement.className = 'p3-canvas';
      stageEl.appendChild(renderer.domElement);

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
      camera.position.set(0, 0.25, 5.8);
      camera.lookAt(0, 0, 0);

      var ambient = new THREE.AmbientLight(0xffffff, 0.72);
      scene.add(ambient);

      var keyLight = new THREE.DirectionalLight(0xffffff, 1.05);
      keyLight.position.set(3.5, 5.2, 4.5);
      scene.add(keyLight);

      var rimLight = new THREE.DirectionalLight(0xc7d2fe, 0.75);
      rimLight.position.set(-4.0, 2.5, -3.5);
      scene.add(rimLight);

      pivot = new THREE.Group();
      scene.add(pivot);

      if (typeof opts.modelFactory === 'function') {
        var customObj = opts.modelFactory(THREE, activeVariant);
        if (customObj) {
          pivot.add(customObj);
        }
      } else {
        modelParts = productType === 'can'
          ? buildCanModel(THREE, activeVariant, brandName)
          : buildBottleModel(THREE, activeVariant, brandName);
        pivot.add(modelParts.root);
      }

      var shadowGeo = new THREE.PlaneGeometry(2.8, 2.8);
      var shadowMat = new THREE.MeshBasicMaterial({
        map: createShadowTexture(THREE),
        transparent: true,
        depthWrite: false
      });
      shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
      shadowPlane.rotation.x = -Math.PI / 2;
      shadowPlane.position.y = -1.52;
      scene.add(shadowPlane);

      targetBodyColor = new THREE.Color(activeVariant.color);
      targetCapColor = new THREE.Color(activeVariant.accent || '#e2e8f0');

      resizeRenderer();
    }

    function updateFallbackVisual(variant) {
      if (!fallbackBody) {
        return;
      }
      fallbackBody.style.background = 'linear-gradient(135deg, ' + variant.color + ', #0f172a)';
      if (fallbackLabel) {
        fallbackLabel.textContent = variant.labelText || variant.name;
      }
    }

    function selectVariant(id, notify) {
      var found = null;
      for (var idx = 0; idx < variants.length; idx++) {
        if (variants[idx].id === id) {
          found = variants[idx];
          break;
        }
      }
      if (!found) {
        return;
      }

      activeVariant = found;
      state.variantId = found.id;
      titleEl.textContent = found.name;
      descEl.textContent = found.subtitle || '';
      applyBackground(found);
      updateFallbackVisual(found);

      for (var k in variantButtons) {
        if (Object.prototype.hasOwnProperty.call(variantButtons, k)) {
          variantButtons[k].setAttribute('aria-pressed', k === found.id ? 'true' : 'false');
          variantButtons[k].classList.toggle('p3-active', k === found.id);
        }
      }

      if (state.webgl && modelParts) {
        targetBodyColor = new THREE.Color(found.color);
        targetCapColor = new THREE.Color(found.accent || '#e2e8f0');
        if (modelParts.bodyMat) {
          if (typeof found.metalness === 'number') {
            modelParts.bodyMat.metalness = found.metalness;
          }
          if (typeof found.roughness === 'number') {
            modelParts.bodyMat.roughness = found.roughness;
          }
        }
        if (modelParts.labelMat) {
          var oldMap = modelParts.labelMat.map;
          modelParts.labelMat.map = createLabelCanvasTexture(THREE, brandName, found);
          modelParts.labelMat.needsUpdate = true;
          if (oldMap && typeof oldMap.dispose === 'function') {
            oldMap.dispose();
          }
        }
      }

      if (notify && typeof opts.onVariantChange === 'function') {
        opts.onVariantChange({ id: found.id });
      }
    }

    function markInteraction() {
      lastInteractTime = root.performance ? root.performance.now() : Date.now();
      dragHint.classList.add('p3-hint-hidden');
    }

    function onDragStart(clientX) {
      dragging = true;
      lastClientX = clientX;
      velocityY = 0;
      markInteraction();
    }

    function onDragMove(clientX) {
      if (!dragging) {
        return;
      }
      var dx = clientX - lastClientX;
      lastClientX = clientX;
      var delta = dx * 0.012;
      rotationY += delta;
      velocityY = delta * 0.7;
      state.rotationDeg = Math.round((rotationY * 180 / Math.PI) % 360);
      markInteraction();
    }

    function onDragEnd() {
      dragging = false;
    }

    function onPointerDown(e) {
      if (e.button !== undefined && e.button !== 0) {
        return;
      }
      onDragStart(e.clientX);
    }

    function onPointerMove(e) {
      onDragMove(e.clientX);
    }

    function onPointerUp() {
      onDragEnd();
    }

    function onKeyDown(e) {
      var key = e.key || e.keyCode;
      if (key === 'ArrowLeft' || key === 37) {
        e.preventDefault();
        markInteraction();
        velocityY = -0.06;
      } else if (key === 'ArrowRight' || key === 39) {
        e.preventDefault();
        markInteraction();
        velocityY = 0.06;
      }
    }

    function renderLoop(now) {
      if (state.destroyed) {
        return;
      }
      if (!isVisible || !isTabActive) {
        rafId = null;
        return;
      }

      var dt = lastFrameTime ? Math.min((now - lastFrameTime) / 1000, 0.05) : 0.016;
      lastFrameTime = now;

      if (!dragging) {
        rotationY += velocityY;
        velocityY *= 0.92;
        if (Math.abs(velocityY) < 0.0005) {
          velocityY = 0;
        }
        var idleMs = now - lastInteractTime;
        if (autoRotateEnabled && idleMs >= 3000) {
          rotationY += dt * 0.55;
        }
      }

      if (pivot) {
        pivot.rotation.y = rotationY;
        state.rotationDeg = Math.round(((rotationY * 180 / Math.PI) % 360 + 360) % 360);
      }

      if (modelParts && targetBodyColor && modelParts.bodyMat) {
        modelParts.bodyMat.color.lerp(targetBodyColor, Math.min(1, dt * 7));
      }
      if (modelParts && targetCapColor && modelParts.capMat) {
        modelParts.capMat.color.lerp(targetCapColor, Math.min(1, dt * 7));
      }

      if (renderer && scene && camera) {
        renderer.render(scene, camera);
      }

      rafId = requestAnimationFrame(renderLoop);
    }

    function ensureLoop() {
      if (!state.webgl || state.destroyed || !isVisible || !isTabActive) {
        return;
      }
      if (!rafId) {
        lastFrameTime = 0;
        rafId = requestAnimationFrame(renderLoop);
      }
    }

    function onVisibilityChange() {
      isTabActive = !document.hidden;
      if (isTabActive) {
        ensureLoop();
      } else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    stageEl.addEventListener('pointerdown', onPointerDown);
    root.addEventListener('pointermove', onPointerMove);
    root.addEventListener('pointerup', onPointerUp);
    root.addEventListener('pointercancel', onPointerUp);
    stageEl.addEventListener('keydown', onKeyDown);
    document.addEventListener('visibilitychange', onVisibilityChange);

    var intersectionObserver = null;
    if (root.IntersectionObserver) {
      intersectionObserver = new root.IntersectionObserver(function (entries) {
        if (!entries || !entries.length) {
          return;
        }
        isVisible = entries[0].isIntersecting;
        if (isVisible) {
          ensureLoop();
        } else if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      }, { threshold: 0.05 });
      intersectionObserver.observe(rootEl);
    }

    var resizeObserver = null;
    if (root.ResizeObserver) {
      resizeObserver = new root.ResizeObserver(applySizeClasses);
      resizeObserver.observe(container);
    } else {
      root.addEventListener('resize', applySizeClasses);
    }

    selectVariant(activeVariant.id, false);
    applySizeClasses();
    ensureLoop();

    return {
      setVariant: function (id) {
        if (state.destroyed) {
          return;
        }
        selectVariant(id, true);
      },
      rotateTo: function (deg) {
        if (state.destroyed || typeof deg !== 'number') {
          return;
        }
        markInteraction();
        velocityY = 0;
        rotationY = deg * Math.PI / 180;
        if (pivot) {
          pivot.rotation.y = rotationY;
        }
        state.rotationDeg = Math.round(((deg % 360) + 360) % 360);
      },
      reset: function () {
        if (state.destroyed) {
          return;
        }
        rotationY = 0;
        velocityY = 0;
        lastInteractTime = 0;
        dragHint.classList.remove('p3-hint-hidden');
        selectVariant(variants[0].id, false);
      },
      getState: function () {
        return {
          variantId: state.variantId,
          product: state.product,
          rotationDeg: state.rotationDeg,
          webgl: state.webgl
        };
      },
      destroy: function () {
        if (state.destroyed) {
          return;
        }
        state.destroyed = true;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        stageEl.removeEventListener('pointerdown', onPointerDown);
        root.removeEventListener('pointermove', onPointerMove);
        root.removeEventListener('pointerup', onPointerUp);
        root.removeEventListener('pointercancel', onPointerUp);
        stageEl.removeEventListener('keydown', onKeyDown);
        document.removeEventListener('visibilitychange', onVisibilityChange);

        if (intersectionObserver) {
          intersectionObserver.disconnect();
          intersectionObserver = null;
        }
        if (resizeObserver) {
          resizeObserver.disconnect();
          resizeObserver = null;
        } else {
          root.removeEventListener('resize', applySizeClasses);
        }

        if (scene) {
          disposeObject3D(scene);
        }
        if (renderer) {
          renderer.dispose();
          renderer = null;
        }
        container.innerHTML = '';
      }
    };
  }

  AdModules.Product3D = {
    mount: mount,
    defaultVariants: DEFAULT_VARIANTS
  };
})(window);
