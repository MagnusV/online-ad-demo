/**
 * AdModules.BookQuoteGame — iseseisvalt eksporditav raamatupoe minimäng
 * "Pealkirja ja tsitaadi kokkupanek" (5 järjest keerukamat vooru + raskusastmepõhine random valik + kohene raamatukaart).
 * Liides: mount(container, options) -> { reset, destroy, forceWin, getState }.
 * Tagasikutsed: onScoreChange, onComplete, onContinue, onSubmit, onClose, onBookClick.
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core || {
    resolveContainer: function (t) {
      if (!t) return null;
      return typeof t === 'string' ? document.querySelector(t) : (t instanceof Element ? t : null);
    },
    emit: function (el, name, detail, cb) {
      if (typeof cb === 'function') {
        try { cb(detail); } catch (_) {}
      }
      if (el && el.dispatchEvent) {
        el.dispatchEvent(new CustomEvent('ad-mod:' + name, { detail: detail, bubbles: true }));
      }
    },
    escapeHtml: function (s) {
      return String(s == null ? '' : s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },
    prefersReducedMotion: function () {
      return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }
  };

  // 5 raskusastet × 3–4 erinevat pealkirja/tsitaati + teose metaandmed ja kaanekujunduse toonid
  const ROUND_BANKS = Object.freeze([
    {
      round: 1,
      level: 'Väga lihtne',
      timeLimit: 24,
      items: [
        {
          id: 'r1-tode',
          words: ['Tõde', 'ja', 'õigus'],
          bookTitle: 'Tõde ja õigus I',
          author: 'A. H. Tammsaare',
          rec: 'Eesti kirjanduse nurgakivi — pidulikus kõvakaanelises juubeliköites.',
          price: '19,90 €',
          coverBg: '#6b2323',
          coverAccent: '#f5d08a',
          url: 'https://www.rahvaraamat.ee/p/tode-ja-oigus-i'
        },
        {
          id: 'r1-kevade',
          words: ['Kevade:', 'pildikesi', 'koolipõlvest'],
          bookTitle: 'Kevade',
          author: 'Oskar Luts',
          rec: 'Armastatud klassika uute illustratsioonidega igale põlvkonnale.',
          price: '16,50 €',
          coverBg: '#264653',
          coverAccent: '#e9c46a',
          url: 'https://www.rahvaraamat.ee/p/kevade'
        },
        {
          id: 'r1-mees',
          words: ['Mees,', 'kes', 'teadis'],
          bookTitle: 'Mees, kes teadis ussisõnu',
          author: 'Andrus Kivirähk',
          rec: 'Vaimukas ja müütiline Eesti kaasaegse kirjanduse menuk.',
          price: '18,90 €',
          coverBg: '#1e3a2f',
          coverAccent: '#d9a441',
          url: 'https://www.rahvaraamat.ee/p/mees-kes-teadis-ussisonu'
        },
        {
          id: 'r1-naks',
          words: ['Naksitrallid', 'ja', 'jäätiseauto'],
          bookTitle: 'Naksitrallid',
          author: 'Eno Raud',
          rec: 'Südamlik lasteraamat Muhvi, Kingpoole ja Sammalhabeme seiklustest.',
          price: '17,90 €',
          coverBg: '#7c3a1d',
          coverAccent: '#fde68a',
          url: 'https://www.rahvaraamat.ee/p/naksitrallid'
        }
      ]
    },
    {
      round: 2,
      level: 'Lihtne',
      timeLimit: 26,
      items: [
        {
          id: 'r2-arno',
          words: ['Kui', 'Arno', 'isaga', 'koolimajja'],
          bookTitle: 'Kevade',
          author: 'Oskar Luts',
          rec: 'Eesti kirjanduse kuulsaim alguslause — kinkeväljaanne järjehoidjaga.',
          price: '16,50 €',
          coverBg: '#2c4a52',
          coverAccent: '#f4d35e',
          url: 'https://www.rahvaraamat.ee/p/kevade'
        },
        {
          id: 'r2-prints',
          words: ['Väike', 'prints', 'ja', 'rebane'],
          bookTitle: 'Väike prints',
          author: 'Antoine de Saint-Exupéry',
          rec: 'Maailmakirjanduse helge klassika autori originaalakvarellidega.',
          price: '14,90 €',
          coverBg: '#1d3557',
          coverAccent: '#ffd166',
          url: 'https://www.rahvaraamat.ee/p/vaike-prints'
        },
        {
          id: 'r2-rehepapp',
          words: ['Rehepapp', 'ehk', 'November', 'külas'],
          bookTitle: 'Rehepapp ehk November',
          author: 'Andrus Kivirähk',
          rec: 'Kratid, külaelu ja terav huumor Eesti kirjanduse kultusteoses.',
          price: '17,50 €',
          coverBg: '#3d2645',
          coverAccent: '#f2c14e',
          url: 'https://www.rahvaraamat.ee/p/rehepapp'
        },
        {
          id: 'r2-korboja',
          words: ['Kõrboja', 'peremees', 'ja', 'Anna'],
          bookTitle: 'Kõrboja peremees',
          author: 'A. H. Tammsaare',
          rec: 'Kirglik ja poeetiline romaan uues kvaliteetses trükis.',
          price: '15,90 €',
          coverBg: '#5c2c16',
          coverAccent: '#f3d58d',
          url: 'https://www.rahvaraamat.ee/p/korboja-peremees'
        }
      ]
    },
    {
      round: 3,
      level: 'Keskmine',
      timeLimit: 28,
      items: [
        {
          id: 'r3-suda',
          words: ['Ainult', 'südamega', 'näed', 'sa', 'hästi'],
          bookTitle: 'Väike prints',
          author: 'Antoine de Saint-Exupéry',
          rec: 'Kõige olulisem on silmale nähtamatu — lemmik igas vanuses lugejale.',
          price: '14,90 €',
          coverBg: '#1b3b6f',
          coverAccent: '#fbbf24',
          url: 'https://www.rahvaraamat.ee/p/vaike-prints'
        },
        {
          id: 'r3-too',
          words: ['Tee', 'tööd', 'ja', 'näe', 'vaeva'],
          bookTitle: 'Tõde ja õigus I',
          author: 'A. H. Tammsaare',
          rec: 'Vargamäe Andrese kuulus mõte — klassikavaramu eriväljaanne.',
          price: '19,90 €',
          coverBg: '#6d212c',
          coverAccent: '#f7d794',
          url: 'https://www.rahvaraamat.ee/p/tode-ja-oigus-i'
        },
        {
          id: 'r3-oluline',
          words: ['Kõik,', 'mis', 'on', 'oluline,', 'jääb'],
          bookTitle: 'Sipsik ja sõbrad',
          author: 'Eno Raud',
          rec: 'Soe ja ajatu lugemine, mis jääb meelde kogu eluks.',
          price: '15,50 €',
          coverBg: '#2a5a4f',
          coverAccent: '#fde68a',
          url: 'https://www.rahvaraamat.ee/p/sipsik'
        },
        {
          id: 'r3-lugu',
          words: ['Iga', 'lugu', 'algab', 'esimesest', 'lausest'],
          bookTitle: 'Lugemise kunst',
          author: 'Valik maailmakirjandusest',
          rec: 'Inspireeriv kogu maailma parimatest romaanialgustest.',
          price: '21,90 €',
          coverBg: '#4a2c2a',
          coverAccent: '#e8b95b',
          url: 'https://www.rahvaraamat.ee/p/lugemise-kunst'
        }
      ]
    },
    {
      round: 4,
      level: 'Keerukam',
      timeLimit: 30,
      items: [
        {
          id: 'r4-unistus',
          words: ['Raamat', 'on', 'unistus,', 'mida', 'hoiad', 'käes'],
          bookTitle: 'Raamatutest ja lugemisest',
          author: 'Neil Gaiman',
          rec: 'Esseed ja mõtted fantaasiast, lugudest ja raamatupoodide võlust.',
          price: '20,90 €',
          coverBg: '#27294d',
          coverAccent: '#f5cb5c',
          url: 'https://www.rahvaraamat.ee/p/neil-gaiman'
        },
        {
          id: 'r4-uks',
          words: ['Iga', 'hea', 'raamat', 'avab', 'ukse', 'maailma'],
          bookTitle: 'Lugemise ajalugu',
          author: 'Alberto Manguel',
          rec: 'Põnev rännak läbi raamatukogude ja lugejate maailma.',
          price: '24,90 €',
          coverBg: '#5a2a27',
          coverAccent: '#f4d06f',
          url: 'https://www.rahvaraamat.ee/p/lugemise-ajalugu'
        },
        {
          id: 'r4-treening',
          words: ['Lugemine', 'on', 'mõistusele', 'nagu', 'treening', 'kehale'],
          bookTitle: 'Klassikalised esseed',
          author: 'Joseph Addison',
          rec: 'Teravmeelsed mõtisklused haridusest, kirjandusest ja elutarkusest.',
          price: '18,50 €',
          coverBg: '#244034',
          coverAccent: '#ebd18a',
          url: 'https://www.rahvaraamat.ee/p/klassikalised-esseed'
        },
        {
          id: 'r4-sober',
          words: ['Üks', 'hea', 'raamat', 'on', 'parim', 'sõber'],
          bookTitle: 'Keisri hull',
          author: 'Jaan Kross',
          rec: 'Eesti ajalooromaani tippteos — lugemisklubi erihinnaga.',
          price: '22,50 €',
          coverBg: '#4c2135',
          coverAccent: '#f6d186',
          url: 'https://www.rahvaraamat.ee/p/keisri-hull'
        }
      ]
    },
    {
      round: 5,
      level: 'Meistritase',
      timeLimit: 25,
      items: [
        {
          id: 'r5-tuhat',
          words: ['Kes', 'loeb', 'raamatuid,', 'elab', 'tuhat', 'elu', 'enam'],
          bookTitle: 'Tants lohedega',
          author: 'George R. R. Martin',
          rec: 'Eepiline fantaasiaseeria, kus iga peatükk avab uue maailma.',
          price: '26,90 €',
          coverBg: '#3b1c1a',
          coverAccent: '#f6c453',
          url: 'https://www.rahvaraamat.ee/p/tants-lohedega'
        },
        {
          id: 'r5-vari',
          words: ['Hea', 'raamat', 'ei', 'lõpe', 'viimase', 'lehekülje', 'järel'],
          bookTitle: 'Tuule vari',
          author: 'Carlos Ruiz Zafón',
          rec: 'Salapärane romaan Barcelona unustatud raamatute kalmistust.',
          price: '21,90 €',
          coverBg: '#1c2541',
          coverAccent: '#e6b85c',
          url: 'https://www.rahvaraamat.ee/p/tuule-vari'
        },
        {
          id: 'r5-hing',
          words: ['Tuba', 'ilma', 'raamatuteta', 'on', 'nagu', 'keha', 'hingeta'],
          bookTitle: 'Kõned ja kirjad',
          author: 'Marcus Tullius Cicero',
          rec: 'Antiikaja mõttetarkus väärikas kinkeköites.',
          price: '23,50 €',
          coverBg: '#4a3520',
          coverAccent: '#f8df9c',
          url: 'https://www.rahvaraamat.ee/p/cicero'
        },
        {
          id: 'r5-laevad',
          words: ['Raamatud', 'on', 'laevad,', 'mis', 'läbivad', 'suurt', 'ajamerd'],
          bookTitle: 'Esseed ja mõtisklused',
          author: 'Francis Bacon',
          rec: 'Renessansiajastu teravmeelsed mõtted teadmisest ja lugemisest.',
          price: '20,50 €',
          coverBg: '#1b3a4b',
          coverAccent: '#f5d08a',
          url: 'https://www.rahvaraamat.ee/p/francis-bacon-esseed'
        }
      ]
    }
  ]);

  let lastModuleRunIds = [];

  function drawRunRounds(prevIds, banks) {
    return (banks || ROUND_BANKS).map(function (bankSpec, idx) {
      const prevId = prevIds && prevIds[idx];
      let pool = bankSpec.items.filter(function (it) { return it.id !== prevId; });
      if (!pool.length) pool = bankSpec.items;
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      return {
        round: bankSpec.round,
        level: bankSpec.level,
        timeLimit: bankSpec.timeLimit,
        id: chosen.id,
        words: chosen.words,
        bookTitle: chosen.bookTitle,
        author: chosen.author,
        rec: chosen.rec,
        price: chosen.price,
        coverBg: chosen.coverBg,
        coverAccent: chosen.coverAccent,
        url: chosen.url
      };
    });
  }

  function buildBookCoverSvg(item) {
    const bg = item.coverBg || '#5c2424';
    const accent = item.coverAccent || '#f5d08a';
    const titleShort = String(item.bookTitle || '').slice(0, 18);
    return (
      '<svg class="pm-bq-cover-svg" viewBox="0 0 74 104" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<rect x="6" y="4" width="64" height="96" rx="5" fill="#120a07" opacity="0.38"/>' +
        '<rect x="4" y="2" width="64" height="96" rx="5" fill="' + bg + '" stroke="' + accent + '" stroke-opacity="0.6" stroke-width="1.4"/>' +
        '<rect x="4" y="2" width="10" height="96" rx="3" fill="#000000" opacity="0.28"/>' +
        '<line x1="15" y1="4" x2="15" y2="96" stroke="' + accent + '" stroke-opacity="0.38" stroke-width="1"/>' +
        '<rect x="20" y="12" width="42" height="76" rx="3" fill="none" stroke="' + accent + '" stroke-opacity="0.48" stroke-width="1"/>' +
        '<path d="M52 2 V22 L56.5 18.5 L61 22 V2 Z" fill="#b91c1c"/>' +
        '<circle cx="41" cy="40" r="11" fill="' + accent + '" opacity="0.18"/>' +
        '<path d="M35 37 Q41 33 47 37 V46 Q41 42 35 46 Z" fill="' + accent + '" opacity="0.88"/>' +
        '<line x1="41" y1="35" x2="41" y2="44" stroke="' + bg + '" stroke-width="1.2"/>' +
        '<text x="41" y="64" text-anchor="middle" font-family="Georgia,serif" font-size="6.4" font-weight="700" fill="#fffbeb">' + Core.escapeHtml(titleShort) + '</text>' +
        '<line x1="27" y1="71" x2="55" y2="71" stroke="' + accent + '" stroke-opacity="0.6" stroke-width="1"/>' +
        '<text x="41" y="80" text-anchor="middle" font-family="sans-serif" font-size="5.2" font-weight="700" fill="' + accent + '">RAAMATUPOOD</text>' +
      '</svg>'
    );
  }

  function shuffleNonIdentity(words) {
    const items = words.map(function (text, idx) {
      return { id: 'w-' + idx, text: text, targetIdx: idx };
    });
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const a = items.slice();
      for (let i = a.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = a[i];
        a[i] = a[j];
        a[j] = tmp;
      }
      const same = a.every(function (it, idx) { return it.targetIdx === idx; });
      if (!same) return a;
    }
    return items.slice(1).concat(items[0]);
  }

  function mount(target, options) {
    const container = Core.resolveContainer(target);
    if (!container) return null;
    const opts = options || {};

    let destroyed = false;
    let runRounds = drawRunRounds(lastModuleRunIds, opts.roundBanks);
    lastModuleRunIds = runRounds.map(function (r) { return r.id; });
    let roundIdx = 0;
    let solvedRounds = 0;
    let roundTimedOut = false;
    let phase = 'play'; // 'play' | 'bookcard' | 'win'
    let previewBookOpen = false;
    let bank = [];
    let slots = [];
    let score = 0;
    let displayedScore = 0;
    let streak = 0;
    let bestStreak = 0;
    let mistakes = 0;
    let totalSpeedBonus = 0;
    let elapsedTotal = 0;
    let timeLeft = runRounds[0].timeLimit;
    let lastRoundGain = { base: 0, speed: 0, mult: 1, total: 0 };
    let wrongSlotIndices = new Set();
    let correctSlotIndices = new Set();
    let feedbackTimer = null;
    let clockInterval = null;
    let scoreRafId = null;
    let dragState = null;
    let panelExitObs = null;

    container.innerHTML =
      '<div class="pm-bq-root" data-bq-root>' +
        '<div class="pm-bq-header">' +
          '<div class="pm-bq-brand">' +
            '<span class="pm-bq-bookmark" aria-hidden="true">🔖</span>' +
            '<div class="pm-bq-brand__txt">' +
              '<span class="pm-bq-brand__title">' + Core.escapeHtml(opts.title || 'Pealkirja & tsitaadi kokkupanek') + '</span>' +
              '<span class="pm-bq-brand__sub" data-bq-level>Voor 1/5 • Väga lihtne</span>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="pm-bq-hud">' +
          '<div class="pm-bq-dots" data-bq-dots aria-label="Voorude edenemine"></div>' +
          '<div class="pm-bq-stats">' +
            '<span class="pm-bq-pill">Skoor: <strong data-bq-score>0</strong><em class="pm-bq-combo" data-bq-combo hidden>×2</em></span>' +
            '<span class="pm-bq-pill pm-bq-pill--time">⏱ <strong data-bq-time>24s</strong></span>' +
          '</div>' +
        '</div>' +
        '<div class="pm-bq-timer-track"><div class="pm-bq-timer-bar" data-bq-timer-bar></div></div>' +
        '<div class="pm-bq-stage" data-bq-stage>' +
          '<div class="pm-bq-play" data-bq-play>' +
            '<div class="pm-bq-prompt">Pane sõnakaardid õigesse järjekorda (klõpsa või lohista):</div>' +
            '<div class="pm-bq-slots" data-bq-slots aria-label="Lausealus"></div>' +
            '<div class="pm-bq-feedback" data-bq-feedback aria-live="polite"></div>' +
            '<div class="pm-bq-bank" data-bq-bank aria-label="Segamini sõnakaardid"></div>' +
            '<div class="pm-bq-controls">' +
              '<button type="button" class="pm-bq-btn" data-bq-undo disabled>↶ Tagasi</button>' +
              '<button type="button" class="pm-bq-btn" data-bq-clear disabled>↻ Tühjenda</button>' +
            '</div>' +
          '</div>' +
          '<div class="pm-bq-between" data-bq-between hidden>' +
            '<div class="pm-bq-book-card" data-bq-book-card></div>' +
          '</div>' +
          '<div class="pm-bq-win" data-bq-win hidden>' +
            '<div class="pm-bq-win-card">' +
              '<span class="pm-bq-rec-badge">📚 Kõik 5 vooru lahendatud!</span>' +
              '<h3 class="pm-bq-win-title">Tõeline raamatusõber!</h3>' +
              '<p class="pm-bq-win-meta" data-bq-win-meta></p>' +
              '<div class="pm-bq-win-actions">' +
                '<button type="button" class="pm-bq-primary" data-bq-continue>Jätka →</button>' +
                '<button type="button" class="pm-bq-secondary" data-bq-restart>Mängi uuesti</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="pm-bq-drag-layer" data-bq-drag-layer aria-hidden="true"></div>' +
        '</div>' +
      '</div>';

    const rootEl = container.querySelector('[data-bq-root]');
    const stageEl = container.querySelector('[data-bq-stage]');
    const levelEl = container.querySelector('[data-bq-level]');
    const dotsEl = container.querySelector('[data-bq-dots]');
    const scoreEl = container.querySelector('[data-bq-score]');
    const comboEl = container.querySelector('[data-bq-combo]');
    const timeEl = container.querySelector('[data-bq-time]');
    const timerBarEl = container.querySelector('[data-bq-timer-bar]');
    const playEl = container.querySelector('[data-bq-play]');
    const slotsEl = container.querySelector('[data-bq-slots]');
    const feedbackEl = container.querySelector('[data-bq-feedback]');
    const bankEl = container.querySelector('[data-bq-bank]');
    const undoBtn = container.querySelector('[data-bq-undo]');
    const clearBtn = container.querySelector('[data-bq-clear]');
    const betweenEl = container.querySelector('[data-bq-between]');
    const bookCardEl = container.querySelector('[data-bq-book-card]');
    const winEl = container.querySelector('[data-bq-win]');
    const winMetaEl = container.querySelector('[data-bq-win-meta]');
    const dragLayerEl = container.querySelector('[data-bq-drag-layer]');

    function isPanelExiting() {
      const panel = container.closest('.ad-mod-gm-panel');
      return Boolean(panel && panel.classList.contains('is-exiting'));
    }

    function clearTimers() {
      if (feedbackTimer) { clearTimeout(feedbackTimer); feedbackTimer = null; }
      if (clockInterval) { clearInterval(clockInterval); clockInterval = null; }
      if (scoreRafId && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(scoreRafId);
        scoreRafId = null;
      }
    }

    function clearDrag() {
      if (dragState && dragState.ghostEl) dragState.ghostEl.remove();
      if (dragState && dragState.originEl) dragState.originEl.style.visibility = '';
      dragState = null;
      if (dragLayerEl) dragLayerEl.innerHTML = '';
    }

    function getComboMult() {
      if (streak >= 4) return 3;
      if (streak >= 2) return 2;
      return 1;
    }

    function resolveBookUrl(spec) {
      if (typeof opts.getBookUrl === 'function') {
        try {
          const custom = opts.getBookUrl(spec);
          if (custom) return String(custom);
        } catch (_) {}
      }
      if (opts.bookBaseUrl) {
        return String(opts.bookBaseUrl).replace(/\/+$/, '') + '/' + encodeURIComponent(spec.id);
      }
      return spec.url || '#';
    }

    function buildResultPayload() {
      const rewardCode = score >= 1400 ? 'RAAMAT20' : (score >= 900 ? 'RAAMAT15' : 'RAAMAT10');
      return {
        module: 'bookquote-game',
        score: score,
        roundsCompleted: solvedRounds,
        totalRounds: runRounds.length,
        bestStreak: bestStreak,
        mistakes: mistakes,
        speedBonus: totalSpeedBonus,
        elapsedSec: elapsedTotal,
        completed: phase === 'win',
        rewardCode: rewardCode
      };
    }

    function animateScoreTo(targetScore) {
      if (destroyed || !scoreEl) return;
      if (Core.prefersReducedMotion() || isPanelExiting()) {
        displayedScore = targetScore;
        scoreEl.textContent = String(Math.round(targetScore));
        return;
      }
      if (scoreRafId) {
        window.cancelAnimationFrame(scoreRafId);
        scoreRafId = null;
      }
      const startVal = displayedScore;
      const diff = targetScore - startVal;
      if (Math.abs(diff) < 1) {
        displayedScore = targetScore;
        scoreEl.textContent = String(Math.round(targetScore));
        return;
      }
      let startTs = 0;
      function step(ts) {
        if (destroyed || isPanelExiting()) { scoreRafId = null; return; }
        if (!startTs) startTs = ts;
        const t = Math.min(1, (ts - startTs) / 280);
        const eased = 1 - Math.pow(1 - t, 3);
        displayedScore = startVal + diff * eased;
        scoreEl.textContent = String(Math.round(displayedScore));
        if (t < 1) scoreRafId = window.requestAnimationFrame(step);
        else {
          displayedScore = targetScore;
          scoreEl.textContent = String(Math.round(targetScore));
          scoreRafId = null;
        }
      }
      scoreRafId = window.requestAnimationFrame(step);
    }

    function updateTimerUi() {
      const spec = runRounds[roundIdx] || runRounds[0];
      if (timeEl) timeEl.textContent = Math.max(0, timeLeft) + 's';
      if (timerBarEl) {
        const pct = Math.max(0, Math.min(100, (timeLeft / spec.timeLimit) * 100));
        timerBarEl.style.transform = 'scaleX(' + (pct / 100).toFixed(3) + ')';
        timerBarEl.classList.toggle('is-low', timeLeft <= 6);
      }
    }

    function renderBookCard(spec) {
      if (!bookCardEl) return;
      const isLast = roundIdx + 1 >= runRounds.length;
      const nextLabel = isLast ? 'Vaata tulemust ja pakkumist →' : 'Järgmine voor →';
      const bookUrl = resolveBookUrl(spec);

      if (previewBookOpen) {
        bookCardEl.innerHTML =
          '<div class="pm-bq-book-preview">' +
            '<span class="pm-bq-rec-badge">📖 Toote eelvaade</span>' +
            '<div class="pm-bq-book-row">' +
              '<div class="pm-bq-book-cover">' + buildBookCoverSvg(spec) + '</div>' +
              '<div class="pm-bq-book-info">' +
                '<h4 class="pm-bq-book-title">' + Core.escapeHtml(spec.bookTitle) + '</h4>' +
                '<div class="pm-bq-book-author">' + Core.escapeHtml(spec.author) + '</div>' +
                '<div class="pm-bq-book-price">Kampaaniahind: <strong>' + Core.escapeHtml(spec.price) + '</strong></div>' +
                '<p class="pm-bq-rec-text">' + Core.escapeHtml(spec.rec) + '</p>' +
              '</div>' +
            '</div>' +
            '<div class="pm-bq-book-actions">' +
              '<a class="pm-bq-buy-btn" href="' + Core.escapeHtml(bookUrl) + '" target="_blank" rel="noopener noreferrer" data-bq-open-store>Ava raamatupoes ↗</a>' +
              '<button type="button" class="pm-bq-secondary" data-bq-close-preview>← Tagasi kaardile</button>' +
            '</div>' +
          '</div>';
        return;
      }

      const topBadge = roundTimedOut
        ? '<span class="pm-bq-rec-badge pm-bq-rec-badge--timeout">⏱ Aeg sai läbi — Voor ' + spec.round + '/' + runRounds.length + '</span>'
        : '<span class="pm-bq-rec-badge">✓ Voor ' + spec.round + '/' + runRounds.length + ' õige!</span>';
      const gainHtml = roundTimedOut
        ? '<div class="pm-bq-rec-gain"><span class="is-timeout">0 pt</span></div>'
        : ('<div class="pm-bq-rec-gain">' +
            '<span>+' + lastRoundGain.base + ' pt</span>' +
            (lastRoundGain.speed > 0 ? '<span>⚡ +' + lastRoundGain.speed + '</span>' : '') +
            (lastRoundGain.mult > 1 ? '<span class="is-combo">×' + lastRoundGain.mult + '</span>' : '') +
          '</div>');
      const originPrefix = roundTimedOut ? 'Õige vastus ja allikas: ' : (spec.price ? 'Pärit raamatust: ' : '');

      bookCardEl.innerHTML =
        '<div class="pm-bq-book-top">' +
          topBadge +
          gainHtml +
        '</div>' +
        '<blockquote class="pm-bq-quote">„' + Core.escapeHtml(spec.words.join(' ')) + '“</blockquote>' +
        '<div class="pm-bq-book-row">' +
          '<div class="pm-bq-book-cover">' + buildBookCoverSvg(spec) + '</div>' +
          '<div class="pm-bq-book-info">' +
            '<div class="pm-bq-origin">' + originPrefix + '<strong>' + Core.escapeHtml(spec.bookTitle) + '</strong> — ' + Core.escapeHtml(spec.author) + '</div>' +
            (spec.price ? '<div class="pm-bq-book-author">Kampaaniahind: <span>' + Core.escapeHtml(spec.price) + '</span></div>' : '') +
            '<p class="pm-bq-rec-text">' + Core.escapeHtml(spec.rec) + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="pm-bq-book-actions">' +
          (spec.price ? '<button type="button" class="pm-bq-buy-btn" data-bq-buy>Vaata lähemalt / Osta raamat</button>' : '') +
          '<button type="button" class="pm-bq-primary" data-bq-next>' + nextLabel + '</button>' +
        '</div>';
    }

    function render() {
      if (destroyed) return;
      const spec = runRounds[roundIdx] || runRounds[runRounds.length - 1];

      if (levelEl) {
        levelEl.textContent = 'Voor ' + spec.round + '/' + runRounds.length + ' • ' + spec.level;
      }
      if (dotsEl) {
        dotsEl.innerHTML = runRounds.map(function (r, idx) {
          const done = phase === 'win' || idx < roundIdx || (phase === 'bookcard' && idx === roundIdx);
          const curr = phase === 'play' && idx === roundIdx;
          return '<span class="pm-bq-dot' + (done ? ' is-done' : '') + (curr ? ' is-current' : '') + '">' + r.round + '</span>';
        }).join('');
      }
      const mult = getComboMult();
      if (comboEl) {
        if (mult > 1 && phase !== 'win') {
          comboEl.textContent = '×' + mult;
          comboEl.hidden = false;
        } else {
          comboEl.hidden = true;
        }
      }
      updateTimerUi();

      if (playEl) playEl.hidden = phase !== 'play';
      if (betweenEl) betweenEl.hidden = phase !== 'bookcard';
      if (winEl) winEl.hidden = phase !== 'win';

      if (phase === 'play') {
        const placedCount = slots.filter(Boolean).length;
        if (undoBtn) undoBtn.disabled = placedCount === 0;
        if (clearBtn) clearBtn.disabled = placedCount === 0;

        slotsEl.innerHTML = slots.map(function (card, idx) {
          if (card) {
            const cls = 'pm-bq-word pm-bq-word--placed' +
              (wrongSlotIndices.has(idx) ? ' is-wrong' : '') +
              (correctSlotIndices.has(idx) ? ' is-right' : '');
            return (
              '<div class="pm-bq-slot has-card" data-bq-slot="' + idx + '">' +
                '<button type="button" class="' + cls + '" data-bq-card="slot" data-slot-idx="' + idx + '" data-card-id="' + card.id + '">' +
                  Core.escapeHtml(card.text) +
                '</button>' +
              '</div>'
            );
          }
          return (
            '<div class="pm-bq-slot is-empty" data-bq-slot="' + idx + '">' +
              '<span class="pm-bq-slot__num">' + (idx + 1) + '</span>' +
            '</div>'
          );
        }).join('');

        bankEl.innerHTML = bank.map(function (card) {
          return (
            '<button type="button" class="pm-bq-word pm-bq-word--bank" data-bq-card="bank" data-card-id="' + card.id + '">' +
              Core.escapeHtml(card.text) +
            '</button>'
          );
        }).join('');
      } else if (phase === 'bookcard') {
        renderBookCard(spec);
      } else if (phase === 'win') {
        const res = buildResultPayload();
        if (winMetaEl) {
          winMetaEl.innerHTML =
            'Koguskoor <strong>' + res.score + ' pt</strong> • parim seeria <strong>×' + Math.max(1, res.bestStreak >= 4 ? 3 : (res.bestStreak >= 2 ? 2 : 1)) + '</strong> • ' +
            'kiirusboonus <strong>+' + res.speedBonus + ' pt</strong> • sooduskood <strong>' + Core.escapeHtml(res.rewardCode) + '</strong>';
        }
      }
    }

    function startClock() {
      if (clockInterval) clearInterval(clockInterval);
      clockInterval = setInterval(function () {
        if (destroyed || phase !== 'play' || document.hidden || isPanelExiting()) return;
        elapsedTotal += 1;
        if (timeLeft > 0) {
          timeLeft -= 1;
          updateTimerUi();
          if (timeLeft <= 0) {
            // Aeg sai läbi: peata taimer, näita õiget lahendust, päris raamatu allikat ja ostulinki
            clearInterval(clockInterval);
            clockInterval = null;
            clearDrag();
            streak = 0;
            roundTimedOut = true;
            lastRoundGain = { base: 0, speed: 0, mult: 1, total: 0 };
            phase = 'bookcard';
            previewBookOpen = false;
            render();
          }
        }
      }, 1000);
    }

    function loadRound(idx) {
      roundIdx = idx;
      const spec = runRounds[roundIdx];
      phase = 'play';
      roundTimedOut = false;
      previewBookOpen = false;
      timeLeft = spec.timeLimit;
      bank = shuffleNonIdentity(spec.words);
      slots = new Array(spec.words.length).fill(null);
      wrongSlotIndices.clear();
      correctSlotIndices.clear();
      if (feedbackEl) feedbackEl.textContent = '';
      render();
      startClock();
    }

    function checkRoundCompletion() {
      if (phase !== 'play') return;
      const allFilled = slots.every(Boolean);
      if (!allFilled) return;

      const spec = runRounds[roundIdx];
      wrongSlotIndices.clear();
      correctSlotIndices.clear();
      let allCorrect = true;
      for (let i = 0; i < slots.length; i += 1) {
        if (slots[i].text === spec.words[i]) {
          correctSlotIndices.add(i);
        } else {
          wrongSlotIndices.add(i);
          allCorrect = false;
        }
      }

      if (!allCorrect) {
        mistakes += 1;
        streak = 0;
        if (feedbackEl) {
          feedbackEl.textContent = 'Peaaegu! Rohelised sõnad on õigel kohal — vaheta ülejäänud ümber.';
        }
        render();
        if (feedbackTimer) clearTimeout(feedbackTimer);
        feedbackTimer = setTimeout(function () {
          feedbackTimer = null;
          wrongSlotIndices.clear();
          render();
        }, 620);
        return;
      }

      // Peata vooru taimer ja kuva kohe vastava teose raamatukaart!
      if (clockInterval) { clearInterval(clockInterval); clockInterval = null; }
      solvedRounds += 1;
      roundTimedOut = false;
      streak += 1;
      if (streak > bestStreak) bestStreak = streak;
      const mult = getComboMult();
      const basePts = 120 + roundIdx * 40;
      const speedPts = Math.max(0, timeLeft * 6);
      const gained = Math.round((basePts + speedPts) * mult);
      totalSpeedBonus += speedPts;
      score += gained;
      lastRoundGain = { base: basePts, speed: speedPts, mult: mult, total: gained };
      animateScoreTo(score);
      Core.emit(container, 'scorechange', { module: 'bookquote-game', score: score, delta: gained }, opts.onScoreChange);

      phase = 'bookcard';
      previewBookOpen = false;
      render();
    }

    function placeBankCardToSlot(cardId, targetSlotIdx) {
      const bIdx = bank.findIndex(function (c) { return c.id === cardId; });
      if (bIdx === -1) return;
      const dst = typeof targetSlotIdx === 'number' ? targetSlotIdx : slots.indexOf(null);
      if (dst < 0 || dst >= slots.length) return;
      const card = bank.splice(bIdx, 1)[0];
      if (slots[dst]) {
        bank.push(slots[dst]);
      }
      slots[dst] = card;
      wrongSlotIndices.clear();
      correctSlotIndices.clear();
      if (feedbackEl) feedbackEl.textContent = '';
      render();
      checkRoundCompletion();
    }

    function removeSlotCard(slotIdx) {
      if (slotIdx < 0 || slotIdx >= slots.length || !slots[slotIdx]) return;
      const card = slots[slotIdx];
      slots[slotIdx] = null;
      bank.push(card);
      wrongSlotIndices.clear();
      correctSlotIndices.clear();
      if (feedbackEl) feedbackEl.textContent = '';
      render();
    }

    function swapSlots(idxA, idxB) {
      if (idxA === idxB || idxA < 0 || idxB < 0 || idxA >= slots.length || idxB >= slots.length) return;
      const tmp = slots[idxA];
      slots[idxA] = slots[idxB];
      slots[idxB] = tmp;
      wrongSlotIndices.clear();
      correctSlotIndices.clear();
      if (feedbackEl) feedbackEl.textContent = '';
      render();
      checkRoundCompletion();
    }

    function undoLastPlaced() {
      for (let i = slots.length - 1; i >= 0; i -= 1) {
        if (slots[i]) {
          removeSlotCard(i);
          return;
        }
      }
    }

    function clearAllSlots() {
      let changed = false;
      for (let i = 0; i < slots.length; i += 1) {
        if (slots[i]) {
          bank.push(slots[i]);
          slots[i] = null;
          changed = true;
        }
      }
      if (changed) {
        wrongSlotIndices.clear();
        correctSlotIndices.clear();
        if (feedbackEl) feedbackEl.textContent = '';
        render();
      }
    }

    function forceWin() {
      if (destroyed) return;
      clearTimers();
      clearDrag();
      roundIdx = runRounds.length - 1;
      solvedRounds = runRounds.length;
      roundTimedOut = false;
      phase = 'win';
      previewBookOpen = false;
      if (score < 1280) score = 1280;
      if (bestStreak < 4) bestStreak = 4;
      if (totalSpeedBonus < 240) totalSpeedBonus = 240;
      animateScoreTo(score);
      render();
      const payload = buildResultPayload();
      Core.emit(container, 'scorechange', { module: 'bookquote-game', score: payload.score, delta: payload.score }, opts.onScoreChange);
      Core.emit(container, 'complete', payload, opts.onComplete);
    }

    function reset() {
      if (destroyed) return;
      clearTimers();
      clearDrag();
      // Loosi igasse raskusastmesse (1..5) uued ülesanded, vältides vahetut kordust
      runRounds = drawRunRounds(lastModuleRunIds, opts.roundBanks);
      lastModuleRunIds = runRounds.map(function (r) { return r.id; });
      solvedRounds = 0;
      roundTimedOut = false;
      score = 0;
      displayedScore = 0;
      streak = 0;
      bestStreak = 0;
      mistakes = 0;
      totalSpeedBonus = 0;
      elapsedTotal = 0;
      previewBookOpen = false;
      if (scoreEl) scoreEl.textContent = '0';
      loadRound(0);
      Core.emit(container, 'scorechange', { module: 'bookquote-game', score: 0, delta: 0 }, opts.onScoreChange);
    }

    // --- 60 fps Pointer Drag-and-Drop + klõps/puudutus ---
    function onPointerDown(ev) {
      if (destroyed || phase !== 'play' || dragState) return;
      if (ev.button !== undefined && ev.button !== 0) return;
      const cardEl = ev.target.closest('[data-bq-card]');
      if (!cardEl || !stageEl.contains(cardEl)) return;
      const fromZone = cardEl.getAttribute('data-bq-card');
      const cardId = cardEl.getAttribute('data-card-id');
      const slotIdx = fromZone === 'slot' ? Number(cardEl.getAttribute('data-slot-idx')) : -1;
      const rect = cardEl.getBoundingClientRect();
      const stageRect = stageEl.getBoundingClientRect();
      dragState = {
        fromZone: fromZone,
        cardId: cardId,
        slotIdx: slotIdx,
        text: cardEl.textContent,
        pointerId: ev.pointerId,
        startX: ev.clientX,
        startY: ev.clientY,
        offsetX: ev.clientX - rect.left,
        offsetY: ev.clientY - rect.top,
        stageLeft: stageRect.left,
        stageTop: stageRect.top,
        originEl: cardEl,
        dragging: false,
        ghostEl: null
      };
    }

    function onPointerMove(ev) {
      if (!dragState || ev.pointerId !== dragState.pointerId) return;
      const dx = ev.clientX - dragState.startX;
      const dy = ev.clientY - dragState.startY;
      if (!dragState.dragging && Math.hypot(dx, dy) > 6) {
        dragState.dragging = true;
        const ghost = document.createElement('div');
        ghost.className = 'pm-bq-word pm-bq-word--ghost';
        ghost.textContent = dragState.text;
        dragLayerEl.innerHTML = '';
        dragLayerEl.appendChild(ghost);
        dragState.ghostEl = ghost;
        if (dragState.originEl) dragState.originEl.style.visibility = 'hidden';
      }
      if (dragState.dragging && dragState.ghostEl) {
        const gx = ev.clientX - dragState.stageLeft - dragState.offsetX;
        const gy = ev.clientY - dragState.stageTop - dragState.offsetY;
        dragState.ghostEl.style.transform = 'translate3d(' + gx + 'px,' + gy + 'px,0) scale(1.06)';
      }
    }

    function onPointerUp(ev) {
      if (!dragState || ev.pointerId !== dragState.pointerId) return;
      const ds = dragState;
      const wasDragging = ds.dragging;
      clearDrag();

      if (wasDragging) {
        const slotNodes = slotsEl.querySelectorAll('[data-bq-slot]');
        for (let i = 0; i < slotNodes.length; i += 1) {
          const r = slotNodes[i].getBoundingClientRect();
          if (ev.clientX >= r.left - 8 && ev.clientX <= r.right + 8 && ev.clientY >= r.top - 10 && ev.clientY <= r.bottom + 10) {
            const targetIdx = Number(slotNodes[i].getAttribute('data-bq-slot'));
            if (ds.fromZone === 'bank') {
              placeBankCardToSlot(ds.cardId, targetIdx);
            } else {
              swapSlots(ds.slotIdx, targetIdx);
            }
            return;
          }
        }
        if (ds.fromZone === 'slot') {
          const br = bankEl.getBoundingClientRect();
          if (ev.clientY >= br.top - 12) {
            removeSlotCard(ds.slotIdx);
            return;
          }
        }
        render();
        return;
      }

      if (ds.fromZone === 'bank') {
        placeBankCardToSlot(ds.cardId);
      } else if (ds.fromZone === 'slot') {
        removeSlotCard(ds.slotIdx);
      }
    }

    function onRootClick(ev) {
      if (destroyed) return;
      if (ev.target.closest('[data-bq-undo]')) { undoLastPlaced(); return; }
      if (ev.target.closest('[data-bq-clear]')) { clearAllSlots(); return; }
      if (ev.target.closest('[data-bq-buy]')) {
        const spec = runRounds[roundIdx];
        const bookPayload = {
          module: 'bookquote-game',
          round: spec.round,
          id: spec.id,
          bookTitle: spec.bookTitle,
          author: spec.author,
          price: spec.price,
          url: resolveBookUrl(spec)
        };
        Core.emit(container, 'bookclick', bookPayload, opts.onBookClick);
        previewBookOpen = true;
        render();
        return;
      }
      if (ev.target.closest('[data-bq-close-preview]')) {
        previewBookOpen = false;
        render();
        return;
      }
      if (ev.target.closest('[data-bq-next]')) {
        if (roundIdx + 1 < runRounds.length) {
          loadRound(roundIdx + 1);
        } else {
          phase = 'win';
          previewBookOpen = false;
          render();
          Core.emit(container, 'complete', buildResultPayload(), opts.onComplete);
        }
        return;
      }
      if (ev.target.closest('[data-bq-restart]')) { reset(); return; }
      if (ev.target.closest('[data-bq-continue]')) {
        const payload = buildResultPayload();
        Core.emit(container, 'submit', payload, opts.onSubmit);
        if (typeof opts.onContinue === 'function') {
          try { opts.onContinue(payload); } catch (_) {}
        }
      }
    }

    rootEl.addEventListener('click', onRootClick);
    stageEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    const parentPanel = container.closest('.ad-mod-gm-panel');
    if (parentPanel && typeof window.MutationObserver === 'function') {
      panelExitObs = new window.MutationObserver(function () {
        if (parentPanel.classList.contains('is-exiting')) {
          clearTimers();
          clearDrag();
        }
      });
      panelExitObs.observe(parentPanel, { attributes: true, attributeFilter: ['class'] });
    }

    loadRound(0);

    return {
      reset: reset,
      forceWin: forceWin,
      getState: buildResultPayload,
      destroy: function () {
        if (destroyed) return;
        destroyed = true;
        clearTimers();
        clearDrag();
        if (panelExitObs) {
          try { panelExitObs.disconnect(); } catch (_) {}
          panelExitObs = null;
        }
        rootEl.removeEventListener('click', onRootClick);
        stageEl.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
        container.innerHTML = '';
        Core.emit(container, 'close', { module: 'bookquote-game' }, opts.onClose);
      }
    };
  }

  AdModules.BookQuoteGame = Object.freeze({
    mount: mount,
    ROUND_BANKS: ROUND_BANKS
  });
})(window);
