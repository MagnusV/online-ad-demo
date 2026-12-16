/**
 * AdModules.WordGame: mäng "Päeva sõna" (5 tähte, 6 katset).
 * Kasutab AdModules.Core, AdModules.WordEngine ja AdModules.WordList.
 * Liides: mount(container, options) -> { reset, destroy, forceWin, getState }.
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core;
  const Engine = AdModules.WordEngine;
  const esc = Core.escapeHtml;

  const WORD_LEN = 5;
  const MAX_TRIES = 6;
  const STORAGE_KEY = 'ad_mod_word_game_v1';
  const DEFAULT_REWARDS = [
    { maxTries: 3, pct: 20 },
    { maxTries: 4, pct: 15 },
    { maxTries: 6, pct: 10 }
  ];
  const KEY_ROWS = [
    ['E', 'R', 'T', 'U', 'I', 'O', 'P', 'Ü', 'Õ'],
    ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ö', 'Ä'],
    ['ENTER', 'V', 'B', 'N', 'M', 'BACK']
  ];
  const ALLOWED = new Set([
    'A', 'B', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M',
    'N', 'O', 'P', 'R', 'S', 'T', 'U', 'V', 'Õ', 'Ä', 'Ö', 'Ü'
  ]);
  const STATE_NAME = ['absent', 'present', 'hit'];
  const STATE_ARIA = {
    empty: 'tühi',
    typed: 'sisestatud',
    absent: 'pole sõnas',
    present: 'vales kohas',
    hit: 'õiges kohas'
  };
  const SHARE_MARK = ['○', '◐', '●'];

  const REVEAL_MS = 1450;   // värvirull sõidab üle rea (word-game.css), alles siis tuleb tulemus
  const soundIcon = function () { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z' + (!Core.Sound || Core.Sound.isEnabled() ? 'M15.500 9a4.200 4.200 0 0 1 0 6M18.200 6.500a7.800 7.800 0 0 1 0 11' : 'M16 9.500l5 5M21 9.500l-5 5') + '"/></svg>'; };
  // Lehe veerud: kaunistus arvutis, väljamõeldud uudised.
  const SIDES = [
    ['l', 'a', 'Sild sai uued lauad ja esimesed jalutajad', 'Eile hommikul avati vana paadisild, mida kohalikud olid parandanud kogu sügise. Esimesena astus üle naabruse koer, kes ei lasknud end kuidagi ette juhatada.', 'Kadunud kinnas leidis paarilise', 'Bussijaama kinnas, mis rippus kuu aega aia küljes, sai lõpuks koju. Omanik tõi tänuks kringli.'],
    ['r', 'b', 'Hommikukohv maitseb kahekesi paremini', 'Lugejad vastasid: pooled joovad esimese tassi vaikuses, teised räägivad sinna kõrvale unenäo ära. Kolmandik ei jõua kumbagi.', 'Ilm: pilves, aga heas tujus', 'Pärastlõunal võib päike korraks piiluda. Õhtul tasub kindad taskusse panna.']
  ];
  const sideHtml = function (s) { return '<aside class="wg-side wg-side--' + s[0] + '" aria-hidden="true"><h4>' + s[2] + '</h4><div class="wg-photo wg-photo--' + s[1] + '"></div><p>' + s[3] + '</p><hr><h4>' + s[4] + '</h4><p>' + s[5] + '</p></aside>'; };

  const sound = function (kind, streak) {
    if (Core.Sound) Core.Sound.play(kind, streak);
  };

  function calcScore(won, tries) {
    if (!won || tries < 1 || tries > MAX_TRIES) return 0;
    return Math.max(0, 1000 - (tries - 1) * 150);
  }

  function calcRewardPct(won, tries, rewards) {
    if (!won || !Array.isArray(rewards)) return 0;
    let best = 0;
    for (let i = 0; i < rewards.length; i += 1) {
      const r = rewards[i];
      if (r && tries <= Number(r.maxTries) && Number(r.pct) > best) {
        best = Number(r.pct);
      }
    }
    return best;
  }

  function formatCountdown(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    const pad = function (n) { return n < 10 ? '0' + n : String(n); };
    return pad(h) + ':' + pad(m) + ':' + pad(s);
  }

  function readStorage() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      return data && typeof data === 'object' ? data : null;
    } catch (_) {
      return null;
    }
  }

  function writeStorage(data) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (_) {}
  }

  function mount(target, options) {
    const host = Core.resolveContainer(target);
    if (!host) return null;

    const opts = options || {};
    const calm = Core.prefersReducedMotion();
    const title = opts.title || 'Päeva sõna';
    const prefix = opts.codePrefix || 'SONA';
    const rewards = Array.isArray(opts.rewards) && opts.rewards.length ? opts.rewards : DEFAULT_REWARDS;
    const words = Array.isArray(opts.words) && opts.words.length ? opts.words : (AdModules.WordList || []);

    let dead = false;
    let practice = false;
    let todayIdx = Engine.dayIndex();
    let answer = Engine.wordForDay(todayIdx, words);
    let guesses = [];
    let current = '';
    let phase = 'play';
    let won = false;
    let streak = 0;
    let lastWinDay = -1;
    let startedAt = Date.now();
    let savedElapsed = 0;
    let msgTimer = 0;
    let countdownTimer = 0;
    let revealTimer = 0;

    // Lae pooleli päeva mäng ja seeria
    const saved = readStorage();
    if (saved) {
      const sStreak = Math.max(0, Math.floor(Number(saved.streak) || 0));
      const sLastWin = Number.isFinite(Number(saved.lastWinDay)) ? Math.floor(Number(saved.lastWinDay)) : -1;
      lastWinDay = sLastWin;
      streak = (sLastWin === todayIdx || sLastWin === todayIdx - 1) ? sStreak : 0;

      if (saved.day === todayIdx && Array.isArray(saved.guesses)) {
        const clean = [];
        for (let i = 0; i < saved.guesses.length && i < MAX_TRIES; i += 1) {
          const g = String(saved.guesses[i] || '').trim().toUpperCase();
          if (g.length === WORD_LEN) clean.push(g);
        }
        guesses = clean;
        savedElapsed = Math.max(0, Math.floor(Number(saved.elapsedSec) || 0));
        if (saved.completed) {
          phase = 'end';
          won = Boolean(saved.won);
        }
      }
    }

    // Ehita DOM
    let gridHtml = '';
    for (let r = 0; r < MAX_TRIES; r += 1) {
      gridHtml += '<div class="wg-row" role="row">';
      for (let c = 0; c < WORD_LEN; c += 1) {
        gridHtml += '<div class="wg-cell" role="gridcell" data-r="' + r + '" data-c="' + c + '" data-state="empty" aria-label="Rida ' + (r + 1) + ', ruut ' + (c + 1) + ', tühi"></div>';
      }
      gridHtml += '</div>';
    }

    let keysHtml = '';
    for (let r = 0; r < KEY_ROWS.length; r += 1) {
      keysHtml += '<div class="wg-keyrow">';
      for (let c = 0; c < KEY_ROWS[r].length; c += 1) {
        const k = KEY_ROWS[r][c];
        const label = k === 'ENTER' ? 'Sisesta' : k === 'BACK' ? 'Kustuta' : k;
        const actionAttr = k === 'ENTER' || k === 'BACK' ? ' data-wg-action="' + k + '"' : ' data-wg-letter="' + k + '"';
        keysHtml += '<button type="button" class="wg-key"' + actionAttr + ' data-state="empty" aria-label="' + esc(label) + '">' + esc(label) + '</button>';
      }
      keysHtml += '</div>';
    }

    host.innerHTML =
      '<div class="wg-root' + (calm ? ' is-calm' : '') + '">' +
        '<header class="wg-head">' +
          '<h3 class="wg-title" data-wg-title>' + esc(title) + '</h3>' +
          '<div class="wg-tools"><div class="wg-streak" data-wg-streak aria-label="Võiduseeria"></div><button type="button" class="wg-sound" data-wg-sound aria-label="Heli" title="Heli">' + soundIcon() + '</button></div>' +
        '</header>' +
        '<div class="wg-spread">' + sideHtml(SIDES[0]) + '<div class="wg-main">' +
          '<div class="wg-grid" data-wg-grid role="grid" aria-label="Sõnaruudustik">' + gridHtml + '</div>' +
          '<div class="wg-msg" data-wg-msg role="status" aria-live="polite" aria-atomic="true"></div>' +
          '<div class="wg-keys" data-wg-keys role="group" aria-label="Klaviatuur">' + keysHtml + '</div>' +
        '</div>' + sideHtml(SIDES[1]) + '</div>' +
        '<div class="wg-over" data-wg-over hidden></div>' +
      '</div>';

    const root = host.firstElementChild;
    const q = function (s) { return root.querySelector('[data-wg-' + s + ']'); };
    const cells = [];
    for (let r = 0; r < MAX_TRIES; r += 1) {
      cells[r] = [];
      for (let c = 0; c < WORD_LEN; c += 1) {
        cells[r][c] = root.querySelector('.wg-cell[data-r="' + r + '"][data-c="' + c + '"]');
      }
    }
    const keyEls = Object.create(null);
    root.querySelectorAll('[data-wg-letter]').forEach(function (el) {
      keyEls[el.getAttribute('data-wg-letter')] = el;
    });

    function getElapsedSec() {
      if (phase === 'end') return savedElapsed;
      return savedElapsed + Math.max(0, Math.round((Date.now() - startedAt) / 1000));
    }

    function result() {
      const tries = guesses.length;
      const sc = calcScore(won, tries);
      const pct = calcRewardPct(won, tries, rewards);
      return {
        module: 'word-game',
        score: sc,
        tries: tries,
        won: won,
        streak: streak,
        rewardCode: pct ? prefix + pct : '',
        elapsedSec: getElapsedSec(),
        completed: phase === 'end'
      };
    }

    function persistDaily() {
      if (practice) return;
      writeStorage({
        day: todayIdx,
        guesses: guesses.slice(),
        won: won,
        completed: phase === 'end',
        elapsedSec: getElapsedSec(),
        streak: streak,
        lastWinDay: lastWinDay
      });
    }

    // Vaikimisi tekst ruudustiku all: õpetus esimesel kahel katsel.
    function hint() { return phase !== 'play' ? '' : guesses.length === 0 ? 'Arva ära viietäheline sõna' : guesses.length === 1 ? 'Värviline on õiges kohas, täpiline vales kohas' : ''; }

    function showMessage(text) {
      const el = q('msg');
      if (!el) return;
      el.textContent = text || hint();
      if (msgTimer) {
        clearTimeout(msgTimer);
        msgTimer = 0;
      }
      if (text) {
        msgTimer = setTimeout(function () {
          if (!dead && el) el.textContent = hint();
          msgTimer = 0;
        }, 2400);
      }
    }

    function paintHeader() {
      const titleEl = q('title');
      const streakEl = q('streak');
      if (titleEl) titleEl.textContent = practice ? title + ' (harjutus)' : title;
      if (streakEl) {
        streakEl.textContent = streak > 1 ? streak + ' päeva järjest' : '';
        streakEl.setAttribute('aria-label', 'Võiduseeria ' + streak);
      }
    }

    function paintGrid() {
      for (let r = 0; r < MAX_TRIES; r += 1) {
        if (r < guesses.length) {
          const g = guesses[r];
          const sc = Engine.score(g, answer);
          for (let c = 0; c < WORD_LEN; c += 1) {
            const ch = g.charAt(c);
            const st = STATE_NAME[sc[c]] || 'absent';
            const cell = cells[r][c];
            cell.textContent = ch;
            cell.setAttribute('data-state', st);
            cell.setAttribute('aria-label', 'Rida ' + (r + 1) + ', ruut ' + (c + 1) + ', täht ' + ch + ', ' + STATE_ARIA[st]);
          }
        } else if (r === guesses.length && phase === 'play') {
          for (let c = 0; c < WORD_LEN; c += 1) {
            const ch = current.charAt(c);
            const st = ch ? 'typed' : 'empty';
            const cell = cells[r][c];
            cell.textContent = ch;
            cell.setAttribute('data-state', st);
            cell.setAttribute(
              'aria-label',
              'Rida ' + (r + 1) + ', ruut ' + (c + 1) + (ch ? ', täht ' + ch + ', ' + STATE_ARIA.typed : ', ' + STATE_ARIA.empty)
            );
          }
        } else {
          for (let c = 0; c < WORD_LEN; c += 1) {
            const cell = cells[r][c];
            cell.textContent = '';
            cell.setAttribute('data-state', 'empty');
            cell.setAttribute('aria-label', 'Rida ' + (r + 1) + ', ruut ' + (c + 1) + ', ' + STATE_ARIA.empty);
          }
        }
      }
    }

    function paintKeys() {
      const states = Engine.keyStates(guesses, answer);
      const letters = Object.keys(keyEls);
      for (let i = 0; i < letters.length; i += 1) {
        const ch = letters[i];
        const el = keyEls[ch];
        const val = states[ch];
        const st = val == null ? 'empty' : (STATE_NAME[val] || 'absent');
        el.setAttribute('data-state', st);
        el.setAttribute('aria-label', val == null ? ch : ch + ', ' + STATE_ARIA[st]);
      }
    }

    function stopCountdown() {
      if (countdownTimer) {
        clearInterval(countdownTimer);
        countdownTimer = 0;
      }
    }

    function updateCountdown() {
      const el = root.querySelector('[data-wg-next]');
      if (!el) return;
      el.textContent = formatCountdown(Engine.msUntilNextDay());
    }

    function buildShareText() {
      const head = (practice ? 'Päeva sõna (harjutus) ' : title + ' ') + (won ? guesses.length : 'X') + '/' + MAX_TRIES;
      const rows = [];
      for (let i = 0; i < guesses.length; i += 1) {
        const sc = Engine.score(guesses[i], answer);
        let line = '';
        for (let j = 0; j < sc.length; j += 1) {
          line += SHARE_MARK[sc[j]] || SHARE_MARK[0];
        }
        rows.push(line);
      }
      return head + '\n' + rows.join('\n');
    }

    function copyShareText() {
      const text = buildShareText();
      const onCopied = function () {
        showMessage('Tulemus kopeeritud');
        const btn = root.querySelector('[data-wg-share]');
        if (btn) btn.textContent = 'Kopeeritud';
      };
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(text).then(onCopied).catch(function () {
          fallbackCopy(text, onCopied);
        });
      } else {
        fallbackCopy(text, onCopied);
      }
    }

    function fallbackCopy(text, onCopied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) onCopied();
        else showMessage('Kopeerimine ebaõnnestus');
      } catch (_) {
        showMessage('Kopeerimine ebaõnnestus');
      }
    }

    function renderEndCard() {
      const o = q('over');
      if (!o) return;
      const r = result();
      const heading = won ? 'Sõna leitud' : 'Katsed said otsa';
      const codeHtml = r.rewardCode
        ? '<p class="wg-card__code">Sooduskood: <strong>' + esc(r.rewardCode) + '</strong></p>'
        : '<p class="wg-card__code">Seekord koodi ei tulnud</p>';

      o.hidden = false;
      o.innerHTML =
        '<div class="wg-card" role="dialog" aria-label="Mängu tulemus">' +
          '<h4>' + heading + '</h4>' +
          '<p class="wg-card__word">Õige sõna <strong>' + esc(answer) + '</strong></p>' +
          '<p class="wg-card__stat">' + (won ? r.tries + '. katsel, ' : '') + r.score + ' pt' + (r.streak > 1 ? ', ' + r.streak + ' päeva järjest' : '') + '</p>' +
          codeHtml +
          '<p class="wg-card__next">Järgmine sõna: <strong data-wg-next>' + formatCountdown(Engine.msUntilNextDay()) + '</strong></p>' +
          '<div class="wg-card__actions">' +
            '<button type="button" data-wg-practice>Harjuta veel</button>' +
            '<button type="button" data-wg-share>Jaga</button>' +
            '<button type="button" data-wg-continue>Edetabel</button>' +
          '</div>' +
        '</div>';

      stopCountdown();
      countdownTimer = setInterval(function () {
        if (dead) return;
        updateCountdown();
      }, 1000);
    }

    function finish(isWin) {
      savedElapsed = getElapsedSec();
      phase = 'end';
      won = Boolean(isWin);
      showMessage('');

      if (!practice) {
        if (won) {
          if (lastWinDay !== todayIdx) {
            streak = lastWinDay === todayIdx - 1 ? streak + 1 : 1;
            lastWinDay = todayIdx;
          }
        } else {
          streak = 0;
        }
        persistDaily();
      }

      paintHeader();
      paintGrid();
      paintKeys();

      const r = result();
      if (won) {
        sound('win');
        Core.emit(host, 'scorechange', { module: 'word-game', score: r.score, delta: r.score }, opts.onScoreChange);
      } else {
        sound('miss');
      }
      Core.emit(host, 'complete', r, opts.onComplete);
      clearTimeout(revealTimer);
      revealTimer = setTimeout(function () { if (!dead && phase === 'end') renderEndCard(); }, calm ? 0 : REVEAL_MS);
    }

    function typeLetter(ch) {
      if (dead || phase !== 'play') return;
      if (current.length >= WORD_LEN) return;
      if (!ALLOWED.has(ch)) return;
      current += ch;
      sound('flip');
      paintGrid();
    }

    function backspace() {
      if (dead || phase !== 'play' || !current.length) return;
      current = current.slice(0, -1);
      sound('flip');
      paintGrid();
    }

    function submitGuess() {
      if (dead || phase !== 'play') return;
      if (current.length < WORD_LEN) {
        sound('miss');
        showMessage('Sisesta viis tähte');
        return;
      }
      if (!Engine.hasVowel(current)) {
        sound('miss');
        showMessage('See ei ole sõna');
        return;
      }

      const guess = current;
      current = '';
      guesses.push(guess);
      const sc = Engine.score(guess, answer);
      const isWin = sc.every(function (v) { return v === 2; });

      if (isWin) {
        finish(true);
        return;
      }

      if (guesses.length >= MAX_TRIES) {
        finish(false);
        return;
      }

      const anyHit = sc.some(function (v) { return v > 0; });
      sound(anyHit ? 'match' : 'miss', 1);
      persistDaily();
      paintGrid();
      paintKeys();
      showMessage('');
    }

    function pickRandomWord(exclude) {
      if (!words.length) return answer;
      if (words.length === 1) return String(words[0]).toUpperCase();
      let pick = exclude;
      for (let i = 0; i < 12 && pick === exclude; i += 1) {
        pick = String(words[Math.floor(Math.random() * words.length)]).toUpperCase();
      }
      return pick;
    }

    function startPractice() {
      if (dead) return;
      stopCountdown();
      clearTimeout(revealTimer);
      practice = true;
      answer = pickRandomWord(answer);
      guesses = [];
      current = '';
      phase = 'play';
      won = false;
      savedElapsed = 0;
      startedAt = Date.now();
      q('over').hidden = true;
      showMessage('');
      paintHeader();
      paintGrid();
      paintKeys();
    }

    function reset() {
      if (dead) return;
      stopCountdown();
      clearTimeout(revealTimer);
      practice = false;
      todayIdx = Engine.dayIndex();
      answer = Engine.wordForDay(todayIdx, words);
      guesses = [];
      current = '';
      phase = 'play';
      won = false;
      savedElapsed = 0;
      startedAt = Date.now();
      persistDaily();
      q('over').hidden = true;
      showMessage('');
      paintHeader();
      paintGrid();
      paintKeys();
    }

    function forceWin() {
      if (dead || phase === 'end') return;
      current = '';
      if (!guesses.length || guesses[guesses.length - 1] !== answer) {
        if (guesses.length >= MAX_TRIES) guesses.pop();
        guesses.push(answer);
      }
      finish(true);
    }

    function onClick(ev) {
      const letterBtn = ev.target.closest('[data-wg-letter]');
      if (letterBtn) {
        typeLetter(letterBtn.getAttribute('data-wg-letter'));
        return;
      }
      const actionBtn = ev.target.closest('[data-wg-action]');
      if (actionBtn) {
        const act = actionBtn.getAttribute('data-wg-action');
        if (act === 'ENTER') submitGuess();
        else if (act === 'BACK') backspace();
        return;
      }
      if (ev.target.closest('[data-wg-sound]')) {
        if (Core.Sound) { Core.Sound.toggle(); q('sound').innerHTML = soundIcon(); }
        return;
      }
      if (ev.target.closest('[data-wg-practice]')) {
        startPractice();
        return;
      }
      if (ev.target.closest('[data-wg-share]')) {
        copyShareText();
        return;
      }
      if (ev.target.closest('[data-wg-continue]')) {
        const r = result();
        Core.emit(host, 'submit', r, opts.onSubmit);
        if (typeof opts.onContinue === 'function') opts.onContinue(r);
      }
    }

    function onKeyDown(ev) {
      if (dead || phase !== 'play') return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const tag = ev.target && ev.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (ev.target && ev.target.isContentEditable)) return;

      if (ev.key === 'Enter') {
        ev.preventDefault();
        submitGuess();
        return;
      }
      if (ev.key === 'Backspace') {
        ev.preventDefault();
        backspace();
        return;
      }
      if (typeof ev.key === 'string' && ev.key.length === 1) {
        const ch = ev.key.toUpperCase();
        if (ALLOWED.has(ch)) {
          ev.preventDefault();
          typeLetter(ch);
        }
      }
    }

    root.addEventListener('click', onClick);
    window.addEventListener('keydown', onKeyDown);

    paintHeader();
    paintGrid();
    paintKeys();
    showMessage('');
    if (phase === 'end') {
      renderEndCard();
    }

    return {
      reset: reset,
      forceWin: forceWin,
      getState: result,
      destroy: function () {
        if (dead) return;
        dead = true;
        stopCountdown();
        clearTimeout(revealTimer);
        if (msgTimer) {
          clearTimeout(msgTimer);
          msgTimer = 0;
        }
        root.removeEventListener('click', onClick);
        window.removeEventListener('keydown', onKeyDown);
        host.innerHTML = '';
        Core.emit(host, 'close', { module: 'word-game' }, opts.onClose);
      }
    };
  }

  AdModules.WordGame = Object.freeze({ mount: mount });
})(window);
