/**
 * Postimees Online — Video- ja erilahenduste demoraami orkestraator.
 *
 * Ühendab iseseisvad moodulid (`window.AdModules.*`) ühte 16:9 demovaatesse:
 *   - AdModules.Timeline
 *   - AdModules.Preroll
 *   - AdModules.TopBottom
 *   - AdModules.Sidebar
 *   - AdModules.Squeezeback
 *   - AdModules.Promobug
 *   - AdModules.Shoppable
 *   - AdModules.Game
 *
 * Avalik API: `window.PMDemo.init(selectorOrElement, options)`
 *   options: { onLeadSubmit?: (payload) => void, webhookUrl?: string }
 */
(function (window, document) {
  'use strict';

  const AdModules = window.AdModules || {};
  const Core = AdModules.Core;

  const CONFIG = Object.freeze({
    defaultStreamUrl: 'https://sb.err.ee/live/etv2.m3u8',
    defaultStreamLabel: 'ETV2',
    cycleDurationMs: 10000
  });

  const TIMED_MODES = Object.freeze({
    preroll: true,
    'top-bottom': true,
    sidebar: true,
    squeezeback: true,
    promobug: true
  });

  const MODES = Object.freeze({
    clean: {
      title: 'Puhas video',
      desc: 'Tavapärane FullHD videovaade ilma lisakihtideta.'
    },
    preroll: {
      title: 'Pre-roll',
      desc: 'Täisekraanil videoreklaam enne põhisisu algust — 5 s bumper või 10 s / 15 s klipp koos taimeri, edenemisriba ja vahelejätmise nupuga.'
    },
    'top-bottom': {
      title: 'Ülalt / Alt',
      desc: 'Täisläbipaistmatud üla- ja alaribad libisevad serva tagant sisse ja tagasi välja — 10 s tsükkel, taimer ja scrub-itav timeline.'
    },
    sidebar: {
      title: 'Küljeriba',
      desc: 'Täisläbipaistmatud küljepaneelid (tavaline, kitsas ja ribast väljapoole ulatuv ekstra) — 10 s tsükkel, taimer ja scrub-itav timeline.'
    },
    squeezeback: {
      title: 'Squeezeback',
      desc: '16:9 scale-to-fit liikumine, kus täisläbipaistmatu kast tuleb serva alt välja ja lükkab pildi kokku 10 s tsükliks.'
    },
    promobug: {
      title: 'Promobug',
      desc: 'Kompaktne kampaaniaviide 4 nurgas — tavaline või hiirega peale liikudes laienev Extended Promobug.'
    },
    game: {
      title: 'Mäng + andmekogumine',
      desc: '50/50 küljepaneel (Squeeze või Overlay) valikumängu, 3D loosiratta, „Peatu õigel hetkel“, „Kasva, aga ära plahvata“, „Püüa brändimärk“, 3D „Kraabi ja ava“, „Kaksikmärk“ ja „3D Kabe: Kohvitopsid vs. Kommid“ minimängude, Top 5 edetabeli, andmekogumise vormi ja Aitäh-vaatega.'
    },
    shoppable: {
      title: 'Ostetav video (Shoppable / Hotspot Video)',
      desc: 'Videopildis ilmuvad diskreetsed pulseerivad punktid (hotspots). Punktile klõpsates või hiirega üle liikudes avaneb tooteinfo kaart (nimi, hind, „Vaata e-poes“ CTA), ilma et videot peaks sulgema — muudab tooteasetuse otseseks müügikanaliks.'
    },
    'real-estate-3d': {
      title: 'Uusarendus 3D (Interaktiivne 3D-maja & korruseplaanid)',
      desc: 'Protseduuriline 5-korruseline modernne korterelamu Three.js + OrbitControls baasil: 360° pööramine, 15 korterit koos eraldi 3D-ruumimahtudega, kohene hover korteriplaani pop-up, kahepoolne 3D↔2D ruumivalik, korruse- ja tubade filter ning broneerimine.'
    }
  });

  function getDefaultScrubVariant(mode) {
    if (mode === 'preroll') return '10s';
    if (mode === 'sidebar') return 'right';
    if (mode === 'promobug') return 'br';
    if (mode === 'top-bottom') return 'bottom';
    return 'corner-tl';
  }

  function buildVariantButtonsHtml(variants, activeVariant, dataAttr) {
    return variants.map(function (v) {
      const isActive = activeVariant === v.id;
      return (
        '<button type="button" ' + dataAttr + '="' + v.id + '" ' +
          'class="' + (isActive ? 'is-active' : '') + '" ' +
          'aria-pressed="' + (isActive ? 'true' : 'false') + '">' +
          Core.escapeHtml(v.label) +
        '</button>'
      );
    }).join('');
  }

  function buildTimedDockShellHtml(mode, activeVariant, activeTransition) {
    const isZero = activeVariant === 'zero';
    let groupsHtml = '';

    if (mode === 'preroll') {
      const curTrans = activeTransition || 'matte-wipe';
      groupsHtml =
        '<div class="pm-side-dock__group">' +
          '<span class="pm-side-dock__label">Pikkus</span>' +
          buildVariantButtonsHtml(AdModules.Preroll.VARIANTS, activeVariant, 'data-sub-variant') +
        '</div>' +
        '<div class="pm-side-dock__group">' +
          '<span class="pm-side-dock__label">Animatsioon</span>' +
          buildVariantButtonsHtml(AdModules.Preroll.TRANSITIONS, curTrans, 'data-pr-transition') +
        '</div>';
    } else if (mode === 'top-bottom') {
      groupsHtml =
        '<div class="pm-side-dock__group">' +
          '<span class="pm-side-dock__label">vali lahendus</span>' +
          buildVariantButtonsHtml(AdModules.TopBottom.VARIANTS, activeVariant, 'data-sub-variant') +
        '</div>';
    } else if (mode === 'sidebar') {
      groupsHtml =
        '<div class="pm-side-dock__group">' +
          '<span class="pm-side-dock__label">Vasak</span>' +
          buildVariantButtonsHtml(AdModules.Sidebar.LEFT_VARIANTS, activeVariant, 'data-sub-variant') +
        '</div>' +
        '<div class="pm-side-dock__group">' +
          '<span class="pm-side-dock__label">Parem</span>' +
          buildVariantButtonsHtml(AdModules.Sidebar.RIGHT_VARIANTS, activeVariant, 'data-sub-variant') +
        '</div>';
    } else if (mode === 'promobug') {
      groupsHtml =
        '<div class="pm-side-dock__group">' +
          '<span class="pm-side-dock__label">Tavaline</span>' +
          buildVariantButtonsHtml(AdModules.Promobug.VARIANTS, activeVariant, 'data-sub-variant') +
        '</div>' +
        '<div class="pm-side-dock__group">' +
          '<span class="pm-side-dock__label">Extended (hover)</span>' +
          buildVariantButtonsHtml(AdModules.Promobug.EXTENDED_VARIANTS, activeVariant, 'data-sub-variant') +
        '</div>';
    } else {
      groupsHtml =
        '<div class="pm-side-dock__group">' +
          '<span class="pm-side-dock__label">vali lahendus</span>' +
          buildVariantButtonsHtml(AdModules.Squeezeback.EDGE_VARIANTS, activeVariant, 'data-sub-variant') +
        '</div>' +
        '<div class="pm-side-dock__group">' +
          '<span class="pm-side-dock__label">Nurgad</span>' +
          buildVariantButtonsHtml(AdModules.Squeezeback.CORNER_VARIANTS, activeVariant, 'data-sub-variant') +
        '</div>';
    }

    return (
      groupsHtml +
      '<button type="button" data-dock-zero class="' + (isZero ? 'is-active' : '') + '" aria-pressed="' + (isZero ? 'true' : 'false') + '">Nulli</button>' +
      '<div data-timeline-mount></div>'
    );
  }

  function buildWheelSettingsHtml(weights, dailyLimitEnabled, settingsOpen, dailyLocked) {
    const segments = AdModules.Game.WHEEL_SEGMENTS;
    let totalWeight = 0;
    for (let i = 0; i < weights.length; i += 1) {
      totalWeight += Math.max(0, Number(weights[i]) || 0);
    }

    const rowsHtml = segments.map(function (seg, idx) {
      const w = Math.max(0, Number(weights[idx]) || 0);
      const pct = totalWeight > 0 ? Math.round((w / totalWeight) * 100) : 0;
      return (
        '<label class="pm-wheel-prob__row">' +
          '<span class="pm-wheel-prob__name">' + Core.escapeHtml(seg.label) + '</span>' +
          '<input type="number" class="pm-wheel-prob__input" data-wheel-weight="' + idx + '" min="0" max="100" step="1" value="' + w + '" aria-label="' + Core.escapeHtml(seg.label) + ' kaal" />' +
          '<span class="pm-wheel-prob__pct" data-wheel-pct="' + idx + '">' + pct + '%</span>' +
        '</label>'
      );
    }).join('');

    return (
      '<details class="pm-side-dock__details" data-wheel-settings ' + (settingsOpen ? 'open' : '') + '>' +
        '<summary class="pm-side-dock__summary">⚙ Tõenäosused &amp; piirang</summary>' +
        '<div class="pm-wheel-prob">' +
          rowsHtml +
          '<div class="pm-wheel-prob__actions">' +
            '<button type="button" data-wheel-preset="default">Vaikimisi</button>' +
            '<button type="button" data-wheel-preset="equal">Võrdsed</button>' +
          '</div>' +
          '<label class="pm-wheel-limit__toggle">' +
            '<input type="checkbox" data-wheel-daily-limit ' + (dailyLimitEnabled ? 'checked' : '') + ' />' +
            '<span>1× päevas piirang (demo)</span>' +
          '</label>' +
          (dailyLocked
            ? '<button type="button" data-wheel-reset-daily>Lähtesta tänane piirang</button>'
            : '') +
        '</div>' +
      '</details>'
    );
  }

  function buildGameDockHtml(snap, settingsOpen) {
    const isZero = snap.variant === 'zero';
    let step1Label = '1. Mänguring';
    if (snap.gameType === 'wheel') step1Label = '1. Loosiratas';
    else if (snap.gameType === 'timing') step1Label = '1. Ajastusmäng';
    else if (snap.gameType === 'pump') step1Label = '1. Kasva & lukusta';
    else if (snap.gameType === 'catch') step1Label = '1. Püüa brändimärk';
    else if (snap.gameType === 'scratch') step1Label = '1. Kraabi ja ava';
    else if (snap.gameType === 'twin') step1Label = '1. Kaksikmärk';
    else if (snap.gameType === 'checkers') step1Label = '1. 3D Kabe';
    else if (snap.gameType === 'memory') step1Label = '1. Mälu / Brändikaardid';
    else if (snap.gameType === 'sudoku') step1Label = '1. Brändi-sudoku';
    else if (snap.gameType === 'lockmaze') step1Label = '1. Luku labürint';
    else if (snap.gameType === 'drinksort') step1Label = '1. Joogi sorteerimine';
    else if (snap.gameType === 'connect') step1Label = '1. Ühendamismäng';
    else if (snap.gameType === 'drinkbar') step1Label = '1. Joogibaar';
    else if (snap.gameType === 'solitaire') step1Label = '1. Solitaire';
    else if (snap.gameType === 'bookquote') step1Label = '1. Pealkiri & tsitaat';
    else if (snap.gameType === 'parceltetris') step1Label = '1. Pakkide Tetris';
    else if (snap.gameType === 'book-3d') step1Label = '1. 3D Raamatumäng';

    const steps = [
      { id: 'play', label: step1Label },
      { id: 'capture', label: '2. Andmekogumine' },
      { id: 'done', label: '3. Aitäh' }
    ];

    const stepBtns = steps.map(function (s) {
      const isActive = !isZero && snap.step === s.id;
      return (
        '<button type="button" data-gm-step="' + s.id + '" ' +
          'class="' + (isActive ? 'is-active' : '') + '" ' +
          'aria-pressed="' + (isActive ? 'true' : 'false') + '">' +
          s.label +
        '</button>'
      );
    }).join('');

    const wheelSettingsHtml = snap.gameType === 'wheel'
      ? buildWheelSettingsHtml(snap.wheelWeights, snap.dailyLimitEnabled, settingsOpen, snap.dailyLocked)
      : '';

    return (
      '<div class="pm-side-dock__group">' +
        '<span class="pm-side-dock__label">Mängu tüüp</span>' +
        buildVariantButtonsHtml(AdModules.Game.GAME_TYPES, snap.gameType, 'data-gm-type') +
      '</div>' +
      '<div class="pm-side-dock__group">' +
        '<span class="pm-side-dock__label">Paigutus</span>' +
        buildVariantButtonsHtml(AdModules.Game.VARIANTS, snap.variant, 'data-gm-variant') +
      '</div>' +
      '<div class="pm-side-dock__group">' +
        '<span class="pm-side-dock__label">Sammud</span>' +
        stepBtns +
      '</div>' +
      '<button type="button" data-dock-zero class="' + (isZero ? 'is-active' : '') + '" aria-pressed="' + (isZero ? 'true' : 'false') + '">Nulli</button>' +
      wheelSettingsHtml
    );
  }

  function buildShoppableDockHtml(state) {
    const isZero = state.variant === 'zero';
    const itemBtns = AdModules.Shoppable.DEFAULT_ITEMS.map(function (item) {
      const isActive = !isZero && state.pinnedId === item.id;
      return (
        '<button type="button" data-sh-focus="' + item.id + '" ' +
          'class="' + (isActive ? 'is-active' : '') + '" ' +
          'aria-pressed="' + (isActive ? 'true' : 'false') + '">' +
          Core.escapeHtml(item.shortLabel) +
        '</button>'
      );
    }).join('');

    return (
      '<div class="pm-side-dock__group">' +
        '<span class="pm-side-dock__label">vali lahendus</span>' +
        buildVariantButtonsHtml(AdModules.Shoppable.VARIANTS, state.variant, 'data-sh-variant') +
      '</div>' +
      '<div class="pm-side-dock__group">' +
        '<span class="pm-side-dock__label">Tooted stseenis</span>' +
        itemBtns +
      '</div>' +
      '<button type="button" data-dock-zero class="' + (isZero ? 'is-active' : '') + '" aria-pressed="' + (isZero ? 'true' : 'false') + '">Nulli</button>'
    );
  }

  function parseParamString(raw) {
    const out = {};
    const str = String(raw || '').replace(/^[?#]+/, '').trim();
    if (!str) return out;
    if (typeof window.URLSearchParams === 'function') {
      try {
        const sp = new window.URLSearchParams(str);
        sp.forEach(function (val, key) {
          out[key] = val;
        });
        return out;
      } catch (_) {}
    }
    str.split('&').forEach(function (pair) {
      if (!pair) return;
      const idx = pair.indexOf('=');
      const k = idx === -1 ? pair : pair.slice(0, idx);
      const v = idx === -1 ? '' : pair.slice(idx + 1);
      try {
        out[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' '));
      } catch (_) {
        out[k] = v;
      }
    });
    return out;
  }

  function getAllowedVariantsForMode(mode) {
    const list = [];
    function add(arr) {
      if (!Array.isArray(arr)) return;
      for (let i = 0; i < arr.length; i += 1) {
        if (arr[i] && arr[i].id) list.push(arr[i].id);
      }
    }
    if (mode === 'preroll' && AdModules.Preroll) add(AdModules.Preroll.VARIANTS);
    else if (mode === 'top-bottom' && AdModules.TopBottom) add(AdModules.TopBottom.VARIANTS);
    else if (mode === 'sidebar' && AdModules.Sidebar) {
      add(AdModules.Sidebar.LEFT_VARIANTS);
      add(AdModules.Sidebar.RIGHT_VARIANTS);
    } else if (mode === 'squeezeback' && AdModules.Squeezeback) {
      add(AdModules.Squeezeback.EDGE_VARIANTS);
      add(AdModules.Squeezeback.CORNER_VARIANTS);
    } else if (mode === 'promobug' && AdModules.Promobug) {
      add(AdModules.Promobug.VARIANTS);
      add(AdModules.Promobug.EXTENDED_VARIANTS);
    } else if (mode === 'shoppable' && AdModules.Shoppable) add(AdModules.Shoppable.VARIANTS);
    else if (mode === 'game' && AdModules.Game) add(AdModules.Game.VARIANTS);
    else if (mode === 'real-estate-3d' && AdModules.RealEstate3D) add(AdModules.RealEstate3D.VARIANTS);
    return list;
  }

  function readUrlState() {
    const queryParams = parseParamString(window.location ? window.location.search : '');
    const hashParams = parseParamString(window.location ? window.location.hash : '');
    const raw = Object.assign({}, queryParams, hashParams);

    const mode = MODES[raw.mode] ? raw.mode : 'clean';
    const allowedVars = getAllowedVariantsForMode(mode);
    const variant = (raw.variant && allowedVars.indexOf(raw.variant) !== -1)
      ? raw.variant
      : ((mode === 'game' && raw.game) ? 'squeeze' : 'zero');

    let game = 'quiz';
    if (mode === 'game' && AdModules.Game && Array.isArray(AdModules.Game.GAME_TYPES)) {
      const validGames = AdModules.Game.GAME_TYPES.map(function (g) { return g.id; });
      const rawGame = raw.game === 'book3d' ? 'book-3d' : raw.game;
      if (rawGame && validGames.indexOf(rawGame) !== -1) {
        game = rawGame;
      }
    }

    const rawPairs = Number(raw.pairs);
    const pairs = (rawPairs === 3 || rawPairs === 4 || rawPairs === 5) ? rawPairs : 3;

    let transition = 'matte-wipe';
    if (mode === 'preroll' && AdModules.Preroll && Array.isArray(AdModules.Preroll.TRANSITIONS)) {
      const validTrans = AdModules.Preroll.TRANSITIONS.map(function (t) { return t.id; });
      if (raw.transition && validTrans.indexOf(raw.transition) !== -1) {
        transition = raw.transition;
      }
    }

    return {
      mode: mode,
      variant: variant,
      game: game,
      pairs: pairs,
      transition: transition
    };
  }

  function buildHashFromState(st) {
    if (!st || !st.mode || st.mode === 'clean') return '';
    const parts = ['mode=' + encodeURIComponent(st.mode)];
    if (st.mode === 'game') {
      if (st.game) parts.push('game=' + encodeURIComponent(st.game));
      if (st.variant && st.variant !== 'zero') parts.push('variant=' + encodeURIComponent(st.variant));
      if (st.game === 'memory' && (st.pairs === 3 || st.pairs === 4 || st.pairs === 8)) {
        parts.push('pairs=' + st.pairs);
      }
    } else if (st.mode === 'preroll') {
      if (st.variant && st.variant !== 'zero') parts.push('variant=' + encodeURIComponent(st.variant));
      if (st.transition && st.transition !== 'matte-wipe') parts.push('transition=' + encodeURIComponent(st.transition));
    } else {
      if (st.variant && st.variant !== 'zero') parts.push('variant=' + encodeURIComponent(st.variant));
    }
    return '#' + parts.join('&');
  }

  function initDemo(rootSelector, options) {
    if (!Core) return null;
    const root = Core.resolveContainer(rootSelector);
    if (!root || root.getAttribute('data-pm-initialized') === 'true') return null;
    root.setAttribute('data-pm-initialized', 'true');

    const opts = options || {};
    const stage = root.querySelector('.pm-demo__stage');
    const videoWrapEl = root.querySelector('.pm-demo__video-wrap');
    const sideDock = root.querySelector('.pm-demo__side-dock');
    const modeButtons = root.querySelectorAll('.pm-demo__controls [data-mode]');
    const resetBtn = root.querySelector('.pm-demo__controls [data-action="reset"]');
    const fullOverlayBtn = root.querySelector('[data-action="toggle-full-overlay"]');
    const exitOverlayBtn = root.querySelector('[data-action="exit-full-overlay"]');
    const formatButtons = root.querySelectorAll('[data-preview-format]');
    const layers = root.querySelectorAll('.pm-demo__layer');
    const infoTitle = root.querySelector('.pm-demo__info-title');
    const infoDesc = root.querySelector('.pm-demo__info-desc');
    const videoEl = root.querySelector('.pm-demo__video');
    const videoStatusEl = root.querySelector('.pm-demo__video-status');
    const videoUrlInput = root.querySelector('.pm-demo__video-url');
    const loadVideoBtn = root.querySelector('[data-action="load-video"]') || root.querySelector('.pm-demo__load-video');
    const streamButtons = root.querySelectorAll('[data-stream-url]');

    let activeMode = 'clean';
    let modeSeq = 0;
    let activeModule = null;
    let activeTimeline = null;
    let hlsInstance = null;
    let wheelSettingsOpen = false;
    let persistedWheelWeights = AdModules.Game ? AdModules.Game.getDefaultWheelWeights() : [];
    let persistedDailyLimit = false;
    let lastLeadSubmission = null;
    let isExitingTimed = false;
    let lastWrittenHash = null;
    let activePreviewFormat = 'auto';
    let isFullOverlay = false;

    const VALID_FORMATS = ['auto', '1:1', '3:4', 'portrait', '4:3'];

    function syncPreviewToMountedGames() {
      if (!stage) return;
      stage.querySelectorAll('[data-memo-root], .pm-sdk-root, .ad-twin-root, [data-re3d-root]').forEach(function (gameRoot) {
        gameRoot.setAttribute('data-format', activePreviewFormat);
        gameRoot.setAttribute('data-mode', isFullOverlay ? 'fullscreen' : 'embedded');
        if (gameRoot.hasAttribute('data-memo-root')) {
          gameRoot.classList.toggle('pm-memo-root--fullscreen', isFullOverlay);
        }
      });
    }

    function setPreviewFormat(nextFormat) {
      const fmt = VALID_FORMATS.indexOf(nextFormat) !== -1 ? nextFormat : 'auto';
      activePreviewFormat = fmt;
      if (stage) {
        stage.setAttribute('data-format', fmt);
      }
      formatButtons.forEach(function (btn) {
        const isActive = btn.getAttribute('data-preview-format') === fmt;
        btn.classList.toggle('is-active', isActive);
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      });
      syncPreviewToMountedGames();
    }

    function setFullOverlay(enabled) {
      isFullOverlay = Boolean(enabled);
      if (stage) {
        stage.classList.toggle('is-full-overlay', isFullOverlay);
      }
      if (document.body && document.body.classList) {
        document.body.classList.toggle('pm-full-overlay-open', isFullOverlay);
      }
      if (fullOverlayBtn) {
        fullOverlayBtn.classList.toggle('is-active', isFullOverlay);
        fullOverlayBtn.setAttribute('aria-pressed', isFullOverlay ? 'true' : 'false');
      }
      if (exitOverlayBtn) {
        if (isFullOverlay) exitOverlayBtn.removeAttribute('hidden');
        else exitOverlayBtn.setAttribute('hidden', '');
      }
      syncPreviewToMountedGames();
    }

    function onPreviewEscKey(ev) {
      if (isFullOverlay && ev && ev.key === 'Escape') {
        setFullOverlay(false);
      }
    }

    function writeUrlState(st, clearQuery) {
      const nextHash = buildHashFromState(st);
      const curHash = window.location ? (window.location.hash || '') : '';
      const curSearch = window.location ? (window.location.search || '') : '';
      if (!clearQuery && curHash === nextHash) {
        lastWrittenHash = nextHash;
        return;
      }

      lastWrittenHash = nextHash;
      try {
        if (window.history && typeof window.history.replaceState === 'function' && window.location) {
          const nextSearch = clearQuery ? '' : curSearch;
          const base = (window.location.pathname || '') + nextSearch;
          const nextUrl = nextHash ? (base + nextHash) : base;
          window.history.replaceState(null, '', nextUrl);
          return;
        }
      } catch (_) {}

      // Varuvariant ilma lehe reload-ita (nt piiratud file:// keskkonnas)
      try {
        if (window.location) {
          window.location.hash = nextHash;
        }
      } catch (_) {}
    }

    function destroyActiveInstances() {
      modeSeq += 1;
      isExitingTimed = false;
      if (activeTimeline) {
        activeTimeline.destroy();
        activeTimeline = null;
      }
      if (activeModule) {
        activeModule.destroy();
        activeModule = null;
      }
    }

    function syncTimedDockButtons(variant) {
      if (!sideDock) return;
      const isZero = !variant || variant === 'zero';
      sideDock.querySelectorAll('[data-sub-variant]').forEach(function (btn) {
        const isActive = btn.getAttribute('data-sub-variant') === variant;
        btn.classList.toggle('is-active', isActive);
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      });
      const zeroBtn = sideDock.querySelector('[data-dock-zero]');
      if (zeroBtn) {
        zeroBtn.classList.toggle('is-active', isZero);
        zeroBtn.setAttribute('aria-pressed', isZero ? 'true' : 'false');
      }
    }

    function getTimedDurationMs(mode, variant) {
      if (mode === 'preroll' && AdModules.Preroll) {
        if (!variant || variant === 'zero') return CONFIG.cycleDurationMs;
        return AdModules.Preroll.getSpec(variant).durationMs;
      }
      return CONFIG.cycleDurationMs;
    }

    function mountTimedMode(mode, layer, initialState) {
      const mySeq = modeSeq;
      let currentVariant = (initialState && initialState.variant && initialState.variant !== 'zero')
        ? initialState.variant
        : 'zero';
      let currentTransition = (mode === 'preroll' && initialState && initialState.transition)
        ? initialState.transition
        : 'matte-wipe';

      function syncTimedUrl() {
        if (mySeq !== modeSeq) return;
        writeUrlState({
          mode: mode,
          variant: currentVariant,
          transition: currentTransition
        });
      }

      function triggerExitToZero() {
        if (mySeq !== modeSeq || isExitingTimed) return;
        if (!activeModule || currentVariant === 'zero') {
          currentVariant = 'zero';
          syncTimedDockButtons('zero');
          if (activeTimeline) activeTimeline.reset();
          syncTimedUrl();
          return;
        }
        isExitingTimed = true;
        if (activeTimeline) {
          activeTimeline.pause();
          const dur = getTimedDurationMs(mode, currentVariant);
          activeTimeline.setState(dur, false);
        }
        activeModule.exit(function () {
          if (mySeq !== modeSeq) return;
          isExitingTimed = false;
          currentVariant = 'zero';
          syncTimedDockButtons('zero');
          if (activeTimeline) activeTimeline.reset();
          syncTimedUrl();
        });
      }

      const modOptions = {
        variant: currentVariant,
        stageElement: stage,
        videoWrapElement: videoWrapEl,
        autoCloseOnSkip: false,
        autoCloseOnAction: false,
        onSkip: function () {
          triggerExitToZero();
        },
        onClose: function () {
          if (mode === 'promobug') {
            triggerExitToZero();
          }
        },
        onHoverPause: function (detail) {
          if (!activeTimeline || currentVariant === 'zero' || isExitingTimed) return;
          if (detail && detail.paused) {
            activeTimeline.pause();
          } else {
            const elapsed = activeTimeline.getElapsedMs();
            const dur = getTimedDurationMs(mode, currentVariant);
            if (elapsed < dur) {
              activeTimeline.play(elapsed);
            }
          }
        }
      };

      if (mode === 'preroll') {
        modOptions.transition = currentTransition;
        activeModule = AdModules.Preroll.mount(layer, modOptions);
      } else if (mode === 'top-bottom') activeModule = AdModules.TopBottom.mount(layer, modOptions);
      else if (mode === 'sidebar') activeModule = AdModules.Sidebar.mount(layer, modOptions);
      else if (mode === 'promobug') activeModule = AdModules.Promobug.mount(layer, modOptions);
      else activeModule = AdModules.Squeezeback.mount(layer, modOptions);

      if (!sideDock) return;
      sideDock.removeAttribute('hidden');
      sideDock.innerHTML = buildTimedDockShellHtml(mode, currentVariant, currentTransition);

      const initialDur = getTimedDurationMs(mode, currentVariant);
      const tlSlot = sideDock.querySelector('[data-timeline-mount]');
      activeTimeline = AdModules.Timeline.mount(tlSlot, {
        durationMs: initialDur,
        isZero: currentVariant === 'zero',
        autoPlay: currentVariant !== 'zero',
        onTick: function (snap) {
          if (mode === 'preroll' && activeModule && currentVariant !== 'zero') {
            activeModule.setProgress(snap.elapsedMs, snap.durationMs);
          }
        },
        onScrub: function (detail) {
          isExitingTimed = false;
          const targetVar = currentVariant === 'zero' ? getDefaultScrubVariant(mode) : currentVariant;
          const targetDur = getTimedDurationMs(mode, targetVar);

          if (currentVariant === 'zero') {
            currentVariant = targetVar;
            if (activeModule) activeModule.setVariant(targetVar);
            syncTimedDockButtons(targetVar);
            syncTimedUrl();
          }

          if (mode === 'preroll' && activeModule) {
            activeModule.setProgress(detail.elapsedMs, targetDur);
          }

          if (detail.finalize) {
            if (detail.ratio >= 0.999) {
              triggerExitToZero();
            } else if (activeTimeline) {
              activeTimeline.play(detail.elapsedMs);
            }
          }
        },
        onComplete: function () {
          triggerExitToZero();
        }
      });

      if (mode === 'preroll' && activeModule && currentVariant !== 'zero') {
        activeModule.setProgress(0, initialDur);
      }

      sideDock.querySelectorAll('[data-sub-variant]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const nextVar = btn.getAttribute('data-sub-variant');
          isExitingTimed = false;
          currentVariant = nextVar;
          const nextDur = getTimedDurationMs(mode, nextVar);

          if (activeModule) {
            activeModule.setVariant(nextVar);
            if (mode === 'preroll') activeModule.setProgress(0, nextDur);
          }
          syncTimedDockButtons(nextVar);
          syncTimedUrl();

          if (activeTimeline) {
            activeTimeline.setDuration(nextDur, 0, false);
            activeTimeline.play(0);
          }
        });
      });

      sideDock.querySelectorAll('[data-pr-transition]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const nextTrans = btn.getAttribute('data-pr-transition');
          currentTransition = nextTrans;
          isExitingTimed = false;
          sideDock.querySelectorAll('[data-pr-transition]').forEach(function (b) {
            const isActive = b === btn;
            b.classList.toggle('is-active', isActive);
            b.setAttribute('aria-pressed', isActive ? 'true' : 'false');
          });
          syncTimedUrl();
          if (activeModule && typeof activeModule.setTransition === 'function') {
            activeModule.setTransition(nextTrans, true);
            if (currentVariant !== 'zero') {
              const dur = getTimedDurationMs(mode, currentVariant);
              activeModule.setProgress(0, dur);
              if (activeTimeline) {
                activeTimeline.setDuration(dur, 0, false);
                activeTimeline.play(0);
              }
            }
          }
        });
      });

      const zeroBtn = sideDock.querySelector('[data-dock-zero]');
      if (zeroBtn) {
        zeroBtn.addEventListener('click', function () {
          triggerExitToZero();
        });
      }
    }

    function mountGameMode(layer, initialState) {
      const mySeq = modeSeq;
      const initGame = (initialState && initialState.game) ? initialState.game : 'quiz';
      const initVar = (initialState && initialState.variant) ? initialState.variant : 'zero';
      const initPairs = (initialState && initialState.pairs) ? initialState.pairs : 4;

      function renderGameDock(snap) {
        if (!sideDock) return;
        sideDock.removeAttribute('hidden');
        sideDock.innerHTML = buildGameDockHtml(snap, wheelSettingsOpen);

        sideDock.querySelectorAll('[data-gm-type]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            if (activeModule) activeModule.setGameType(btn.getAttribute('data-gm-type'));
          });
        });

        sideDock.querySelectorAll('[data-gm-variant]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            if (activeModule) activeModule.setVariant(btn.getAttribute('data-gm-variant'));
          });
        });

        sideDock.querySelectorAll('[data-gm-step]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            if (activeModule) activeModule.setStep(btn.getAttribute('data-gm-step'));
          });
        });

        const zeroBtn = sideDock.querySelector('[data-dock-zero]');
        if (zeroBtn) {
          zeroBtn.addEventListener('click', function () {
            if (activeModule && activeModule.getState().variant !== 'zero') {
              activeModule.exit();
            }
          });
        }

        const settingsEl = sideDock.querySelector('[data-wheel-settings]');
        if (settingsEl) {
          settingsEl.addEventListener('toggle', function () {
            wheelSettingsOpen = settingsEl.open;
          });
        }

        function refreshPctReadouts() {
          let total = 0;
          for (let i = 0; i < persistedWheelWeights.length; i += 1) {
            total += Math.max(0, Number(persistedWheelWeights[i]) || 0);
          }
          sideDock.querySelectorAll('[data-wheel-pct]').forEach(function (el) {
            const idx = Number(el.getAttribute('data-wheel-pct'));
            const w = Math.max(0, Number(persistedWheelWeights[idx]) || 0);
            el.textContent = (total > 0 ? Math.round((w / total) * 100) : 0) + '%';
          });
        }

        sideDock.querySelectorAll('[data-wheel-weight]').forEach(function (input) {
          input.addEventListener('input', function () {
            const idx = Number(input.getAttribute('data-wheel-weight'));
            persistedWheelWeights[idx] = Core.clamp(Math.round(Number(input.value) || 0), 0, 100);
            if (activeModule) activeModule.setWheelWeights(persistedWheelWeights);
            refreshPctReadouts();
          });
        });

        sideDock.querySelectorAll('[data-wheel-preset]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            const preset = btn.getAttribute('data-wheel-preset');
            persistedWheelWeights = preset === 'equal'
              ? AdModules.Game.WHEEL_SEGMENTS.map(function () { return 12; })
              : AdModules.Game.getDefaultWheelWeights();
            if (activeModule) {
              activeModule.setWheelWeights(persistedWheelWeights);
              renderGameDock(activeModule.getState());
            }
          });
        });

        const dailyToggle = sideDock.querySelector('[data-wheel-daily-limit]');
        if (dailyToggle) {
          dailyToggle.addEventListener('change', function () {
            persistedDailyLimit = dailyToggle.checked;
            if (activeModule) activeModule.setDailyLimitEnabled(persistedDailyLimit);
          });
        }

        const dailyResetBtn = sideDock.querySelector('[data-wheel-reset-daily]');
        if (dailyResetBtn) {
          dailyResetBtn.addEventListener('click', function () {
            if (activeModule) activeModule.resetDailyLimit();
          });
        }
      }

      activeModule = AdModules.Game.mount(layer, {
        stageElement: stage,
        videoWrapElement: videoWrapEl,
        gameType: initGame,
        variant: initVar,
        memoryOptions: { initialPairs: initPairs, pairCount: initPairs, format: activePreviewFormat },
        wheelWeights: persistedWheelWeights,
        dailyLimitEnabled: persistedDailyLimit,
        webhookUrl: opts.webhookUrl,
        onStateChange: function (snap) {
          if (mySeq !== modeSeq || activeMode !== 'game') return;
          renderGameDock(snap);
          syncPreviewToMountedGames();
          writeUrlState({
            mode: 'game',
            game: snap.gameType,
            variant: snap.variant,
            pairs: snap.memoryPairs
          });
        },
        onSubmit: function (payload) {
          lastLeadSubmission = payload;
          if (typeof opts.onLeadSubmit === 'function') {
            opts.onLeadSubmit(payload);
          }
          root.dispatchEvent(new CustomEvent('pm-demo:leadsubmit', {
            detail: payload,
            bubbles: true
          }));
        }
      });

      if (activeModule) {
        renderGameDock(activeModule.getState());
      }
    }

    function mountShoppableMode(layer, initialState) {
      const mySeq = modeSeq;
      const initVar = (initialState && initialState.variant) ? initialState.variant : 'zero';

      function renderShoppableDock(st) {
        if (!sideDock) return;
        sideDock.removeAttribute('hidden');
        sideDock.innerHTML = buildShoppableDockHtml(st);

        sideDock.querySelectorAll('[data-sh-variant]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            if (activeModule) activeModule.setVariant(btn.getAttribute('data-sh-variant'), null);
          });
        });

        sideDock.querySelectorAll('[data-sh-focus]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            if (activeModule) activeModule.focusItem(btn.getAttribute('data-sh-focus'));
          });
        });

        const zeroBtn = sideDock.querySelector('[data-dock-zero]');
        if (zeroBtn) {
          zeroBtn.addEventListener('click', function () {
            if (activeModule && activeModule.getState().variant !== 'zero') {
              activeModule.exit();
            }
          });
        }
      }

      activeModule = AdModules.Shoppable.mount(layer, {
        variant: initVar,
        onStateChange: function (st) {
          if (mySeq !== modeSeq || activeMode !== 'shoppable') return;
          renderShoppableDock(st);
          writeUrlState({
            mode: 'shoppable',
            variant: st.variant
          });
        }
      });

      if (activeModule) {
        renderShoppableDock(activeModule.getState());
      }
    }

    function mountRealEstateMode(layer, initialState) {
      if (!AdModules.RealEstate3D) return;
      const mySeq = modeSeq;
      const initVar = (initialState && initialState.variant && initialState.variant !== 'zero')
        ? initialState.variant
        : 'full';

      function renderRealEstateDock(st) {
        if (!sideDock) return;
        const isZero = st.variant === 'zero';
        sideDock.removeAttribute('hidden');
        sideDock.innerHTML =
          '<div class="pm-side-dock__group">' +
            '<span class="pm-side-dock__label">Paigutus</span>' +
            buildVariantButtonsHtml(AdModules.RealEstate3D.VARIANTS, st.variant, 'data-re-variant') +
          '</div>' +
          '<button type="button" data-re-reset>↻ Algvaade</button>' +
          '<button type="button" data-dock-zero class="' + (isZero ? 'is-active' : '') + '" aria-pressed="' + (isZero ? 'true' : 'false') + '">Nulli</button>';

        sideDock.querySelectorAll('[data-re-variant]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            if (activeModule) activeModule.setVariant(btn.getAttribute('data-re-variant'));
          });
        });

        const resetCam = sideDock.querySelector('[data-re-reset]');
        if (resetCam) {
          resetCam.addEventListener('click', function () {
            if (activeModule) activeModule.reset();
          });
        }

        const zeroBtn = sideDock.querySelector('[data-dock-zero]');
        if (zeroBtn) {
          zeroBtn.addEventListener('click', function () {
            if (activeModule && activeModule.getState().variant !== 'zero') {
              activeModule.exit();
            }
          });
        }
      }

      activeModule = AdModules.RealEstate3D.mount(layer, {
        stageElement: stage,
        videoWrapElement: videoWrapEl,
        variant: initVar,
        format: activePreviewFormat,
        onStateChange: function (st) {
          if (mySeq !== modeSeq || activeMode !== 'real-estate-3d') return;
          renderRealEstateDock(st);
          syncPreviewToMountedGames();
          writeUrlState({
            mode: 'real-estate-3d',
            variant: st.variant
          });
        },
        onSubmit: function (payload) {
          lastLeadSubmission = payload;
          if (typeof opts.onLeadSubmit === 'function') opts.onLeadSubmit(payload);
          root.dispatchEvent(new CustomEvent('pm-demo:leadsubmit', { detail: payload, bubbles: true }));
        }
      });

      if (activeModule) {
        renderRealEstateDock(activeModule.getState());
      }
    }

    /* =========================================================================
       VIDEO JA ASENDUSMEEDIA (FALLBACK) KÄSITLEMINE
       ========================================================================= */

    function destroyHls() {
      if (hlsInstance) {
        hlsInstance.destroy();
        hlsInstance = null;
      }
    }

    function setVideoFallback(isFallback, statusMsg) {
      if (videoWrapEl) {
        videoWrapEl.classList.toggle('is-fallback', Boolean(isFallback));
      }
      if (videoStatusEl && typeof statusMsg === 'string') {
        videoStatusEl.textContent = statusMsg;
      }
    }

    function onVideoPlaying() {
      setVideoFallback(false);
    }

    function onVideoError() {
      setVideoFallback(true, 'Videoallikat ei saanud laadida — kasuta teist voogu või .mp4 faili (reklaamikihid töötavad tavapäraselt).');
    }

    if (videoEl) {
      videoEl.addEventListener('playing', onVideoPlaying);
      videoEl.addEventListener('error', onVideoError);
    }

    function safePlayVideo(onOk, onFail) {
      if (!videoEl || typeof videoEl.play !== 'function') {
        if (typeof onFail === 'function') onFail();
        return;
      }
      try {
        const res = videoEl.play();
        if (res && typeof res.then === 'function') {
          res.then(function () {
            if (typeof onOk === 'function') onOk();
          }).catch(function () {
            if (typeof onFail === 'function') onFail();
          });
        } else if (typeof onOk === 'function') {
          onOk();
        }
      } catch (_) {
        if (typeof onFail === 'function') onFail();
      }
    }

    function playMedia(rawSrc, sourceLabel) {
      if (!videoEl) return;

      const safeUrl = Core.normalizeSafeMediaUrl(rawSrc);
      if (!safeUrl) {
        destroyHls();
        videoEl.removeAttribute('src');
        try { videoEl.load(); } catch (_) {}
        setVideoFallback(true, 'Videoallikas puudub või URL on vigane — kuvatakse 16:9 kohatäide.');
        return;
      }

      const label = sourceLabel || 'Video';
      videoEl.muted = true;
      destroyHls();
      setVideoFallback(true, 'Laadin allikat: ' + label + ' …');

      const isHls = /\.m3u8(\?.*)?$/i.test(safeUrl);
      if (isHls) {
        if (window.Hls && window.Hls.isSupported()) {
          try {
            hlsInstance = new window.Hls({ enableWorker: true });
            hlsInstance.loadSource(safeUrl);
            hlsInstance.attachMedia(videoEl);
            hlsInstance.on(window.Hls.Events.MANIFEST_PARSED, function () {
              setVideoFallback(false, label + ' aktiivne (muted)');
              safePlayVideo();
            });
            hlsInstance.on(window.Hls.Events.ERROR, function (_, data) {
              if (data && data.fatal) {
                destroyHls();
                setVideoFallback(true, 'Voog pole hetkel kättesaadav — kuvatakse 16:9 kohatäide.');
              }
            });
          } catch (_) {
            destroyHls();
            setVideoFallback(true, 'Voog pole hetkel kättesaadav — kuvatakse 16:9 kohatäide.');
          }
          return;
        }

        if (videoEl.canPlayType && videoEl.canPlayType('application/vnd.apple.mpegurl')) {
          videoEl.src = safeUrl;
          videoEl.load();
          safePlayVideo(function () {
            setVideoFallback(false, label + ' aktiivne (muted)');
          }, function () {
            setVideoFallback(true, 'Voog pole hetkel kättesaadav — kuvatakse 16:9 kohatäide.');
          });
          return;
        }

        setVideoFallback(true, 'HLS-mängija pole võrguta saadaval — kuvatakse 16:9 kohatäide (kõik reklaamimoodulid töötavad).');
        return;
      }

      videoEl.src = safeUrl;
      videoEl.load();
      safePlayVideo(function () {
        setVideoFallback(false, label + ' aktiivne (muted)');
      }, function () {
        setVideoFallback(true, 'Lisa toimiv URL või .mp4 fail — kuvatakse 16:9 kohatäide.');
      });
    }

    function setMode(mode, initialState, syncOpts) {
      if (!MODES[mode] || !stage) return;

      destroyActiveInstances();
      activeMode = mode;
      stage.setAttribute('data-active-mode', mode);

      if (sideDock) {
        sideDock.setAttribute('hidden', '');
        sideDock.innerHTML = '';
      }

      modeButtons.forEach(function (btn) {
        const isActive = btn.getAttribute('data-mode') === mode;
        btn.classList.toggle('is-active', isActive);
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      });

      layers.forEach(function (layer) {
        layer.setAttribute('hidden', '');
        layer.innerHTML = '';
      });

      const initSt = initialState || null;
      const activeLayer = root.querySelector('.pm-demo__layer--' + mode);
      if (activeLayer && mode !== 'clean') {
        activeLayer.removeAttribute('hidden');
        try {
          if (TIMED_MODES[mode]) {
            mountTimedMode(mode, activeLayer, initSt);
          } else if (mode === 'game') {
            mountGameMode(activeLayer, initSt);
          } else if (mode === 'shoppable') {
            mountShoppableMode(activeLayer, initSt);
          } else if (mode === 'real-estate-3d') {
            mountRealEstateMode(activeLayer, initSt);
          }
        } catch (err) {
          if (window.console && typeof window.console.error === 'function') {
            window.console.error('[PMDemo] Mooduli käivitamise viga (' + mode + '):', err);
          }
        }
      }

      if (infoTitle) infoTitle.textContent = MODES[mode].title;
      if (infoDesc) infoDesc.textContent = MODES[mode].desc;

      if (!(syncOpts && syncOpts.skipUrlWrite)) {
        writeUrlState({
          mode: mode,
          variant: initSt ? initSt.variant : 'zero',
          game: (mode === 'game') ? (initSt && initSt.game ? initSt.game : 'quiz') : undefined,
          pairs: (mode === 'game') ? (initSt && initSt.pairs ? initSt.pairs : 4) : undefined,
          transition: (mode === 'preroll') ? (initSt && initSt.transition ? initSt.transition : 'matte-wipe') : undefined
        });
      }
    }

    function onHashChange() {
      const curHash = window.location ? (window.location.hash || '') : '';
      if (lastWrittenHash !== null && curHash === lastWrittenHash) return;
      const nextSt = readUrlState();
      lastWrittenHash = curHash;
      setMode(nextSt.mode, nextSt, { skipUrlWrite: true });
    }

    function reset() {
      setFullOverlay(false);
      setPreviewFormat('auto');
      setMode('clean', null, { skipUrlWrite: true });
      writeUrlState({ mode: 'clean' }, true);
    }

    function destroy() {
      setFullOverlay(false);
      destroyActiveInstances();
      destroyHls();
      if (videoEl) {
        videoEl.removeEventListener('playing', onVideoPlaying);
        videoEl.removeEventListener('error', onVideoError);
      }
      window.removeEventListener('keydown', onPreviewEscKey);
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('pagehide', destroy);
      root.removeAttribute('data-pm-initialized');
    }

    // Sündmuste sidumine
    modeButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        setMode(btn.getAttribute('data-mode'));
      });
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', reset);
    }

    if (fullOverlayBtn) {
      fullOverlayBtn.addEventListener('click', function () {
        setFullOverlay(!isFullOverlay);
      });
    }

    if (exitOverlayBtn) {
      exitOverlayBtn.addEventListener('click', function () {
        setFullOverlay(false);
      });
    }

    formatButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        setPreviewFormat(btn.getAttribute('data-preview-format'));
      });
    });

    window.addEventListener('keydown', onPreviewEscKey);

    if (loadVideoBtn && videoUrlInput && videoEl) {
      loadVideoBtn.addEventListener('click', function () {
        playMedia(videoUrlInput.value, 'Kohandatud allikas');
      });

      videoUrlInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          playMedia(videoUrlInput.value, 'Kohandatud allikas');
        }
      });
    }

    streamButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        const url = (btn.getAttribute('data-stream-url') || '').trim();
        const label = btn.getAttribute('data-stream-label') || 'Otsevoog';
        if (!url || !videoEl) return;
        if (videoUrlInput) videoUrlInput.value = url;
        playMedia(url, label);
      });
    });

    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('pagehide', destroy);

    // Algkäivitus — taasta URL-is määratud vaade (hash või query), vastasel juhul "Puhas video"
    const initialUrlState = readUrlState();
    lastWrittenHash = window.location ? (window.location.hash || '') : '';
    setMode(initialUrlState.mode, initialUrlState, { skipUrlWrite: true });
    if (videoEl) {
      const initialUrl = (videoUrlInput && videoUrlInput.value.trim()) || CONFIG.defaultStreamUrl;
      const initialLabel = initialUrl === CONFIG.defaultStreamUrl ? CONFIG.defaultStreamLabel : 'Video';
      playMedia(initialUrl, initialLabel);
    }

    return {
      setMode: setMode,
      reset: reset,
      playMedia: playMedia,
      getLastSubmission: function () { return lastLeadSubmission; },
      destroy: destroy
    };
  }

  window.PMDemo = {
    init: initDemo
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      initDemo('#pm-demo-module');
    });
  } else {
    initDemo('#pm-demo-module');
  }
})(window, document);
