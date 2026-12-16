/**
 * AdModules.RiskGame: "Võta või riski". Üheksa kaarti, viis "edasi" ja neli "tagasi".
 * Iga "edasi" kaart viib auhinnatrepil ühe astme üles. "Tagasi" kaart lõpetab mängu ja jätab alumise auhinna.
 * Võtta võib igal hetkel, kood tuleb alati. Loogika on failis risk-engine.js.
 * Liides: mount(container, options) -> { reset, destroy, forceWin, getState }.
 * options: title, mark (pildi aadress kaartide tagaküljele), prizes [{ label, prize, code, note, isGrandPrize }, ...] (alumisest ülemiseni),
 *   deck { up, down }, onScoreChange, onComplete, onContinue, onClose, rng.
 * Välimus: risk-game.css.
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core;
  const Engine = AdModules.RiskEngine;
  const esc = Core.escapeHtml;

  const DEFAULT_PRIZES = [
    { label: '−5%', prize: '−5% ühelt ostult', code: 'RISK5', note: 'Kehtib nädala lõpuni poes ja e-poes.' },
    { label: '−10%', prize: '−10% ühelt ostult', code: 'RISK10', note: 'Kehtib nädala lõpuni poes ja e-poes.' },
    { label: '−20%', prize: '−20% ühelt ostult', code: 'RISK20', note: 'Kehtib nädala lõpuni poes ja e-poes.' },
    { label: 'Peaauhind', prize: 'Pilet peaauhinna loosi', code: 'PEAAUHIND', note: 'Loosime välja nädalavahetuse spaas kahele.', isGrandPrize: true }
  ];

  const ARROW_UP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V5M5.500 11.500 12 5l6.500 6.500"/></svg>';
  const ARROW_DOWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v15M5.500 12.500 12 19l6.500-6.500"/></svg>';

  function soundIcon() {
    const on = !Core.Sound || Core.Sound.isEnabled();
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z' + (on ? 'M15.500 9a4.200 4.200 0 0 1 0 6M18.200 6.500a7.800 7.800 0 0 1 0 11' : 'M16 9.500l5 5M21 9.500l-5 5') + '"/></svg>';
  }

  function cleanPrizes(list) {
    if (!Array.isArray(list) || list.length < 2) return DEFAULT_PRIZES;
    return list.map(function (p, i) {
      const d = DEFAULT_PRIZES[Math.min(i, DEFAULT_PRIZES.length - 1)];
      return {
        label: String((p && p.label) || d.label),
        prize: String((p && p.prize) || (p && p.label) || d.prize),
        code: String((p && p.code) || d.code),
        note: String((p && p.note) || ''),
        isGrandPrize: Boolean(p && p.isGrandPrize) || i === list.length - 1
      };
    });
  }

  function mount(target, options) {
    const host = Core.resolveContainer(target);
    if (!host) return null;

    const opts = options || {};
    const prizes = cleanPrizes(opts.prizes);
    const top = prizes.length - 1;
    const deckOpts = opts.deck || Engine.DEFAULT_DECK;
    const calm = Core.prefersReducedMotion();
    const timers = new Set();
    let dead = false;
    let game = null;
    let busy = false;
    let finished = false;
    let score = 0;
    let startedAt = 0;

    const scoreFor = function (tier) { return Math.round(100 + 900 * tier / top); };

    host.innerHTML =
      '<div class="rk-root' + (calm ? ' is-calm' : '') + '">' +
        '<header class="rk-head"><h3 class="rk-title">' + esc(opts.title || 'Võta või riski') + '</h3>' +
          '<span class="rk-now" aria-live="polite">Auhind <strong data-rk="now"></strong></span>' +
          '<button type="button" class="rk-sound" data-rk="sound" aria-label="Heli" title="Heli">' + soundIcon() + '</button></header>' +
        '<div class="rk-play">' +
          '<ol class="rk-ladder" data-rk="ladder" aria-label="Auhinnatrepp"></ol>' +
          '<div class="rk-table"><p class="rk-odds" data-rk="odds"></p><div class="rk-deck" data-rk="deck"></div></div>' +
          '<div class="rk-side"><button type="button" class="rk-take" data-rk="take"></button><p class="rk-hint" data-rk="hint" role="status"></p></div>' +
        '</div>' +
        '<div class="rk-over" data-rk="over" hidden></div>' +
      '</div>';

    const root = host.firstElementChild;
    const el = {};
    root.querySelectorAll('[data-rk]').forEach(function (n) { el[n.getAttribute('data-rk')] = n; });
    const sound = function (kind, streak) { if (Core.Sound) Core.Sound.play(kind, streak); };

    function later(fn, ms) {
      const id = setTimeout(function () { timers.delete(id); if (!dead) fn(); }, calm ? Math.min(ms, 350) : ms);
      timers.add(id);
    }
    function clearTimers() { timers.forEach(clearTimeout); timers.clear(); }

    function faceHtml(kind) {
      return kind === 'up'
        ? '<span class="rk-face rk-face--up">' + ARROW_UP + '<b>Edasi</b></span>'
        : '<span class="rk-face rk-face--down">' + ARROW_DOWN + '<b>Tagasi</b></span>';
    }

    function buildBoard() {
      el.ladder.innerHTML = prizes.map(function (p, i) {
        return '<li class="rk-rung' + (p.isGrandPrize ? ' is-grand' : '') + '" data-rk-rung="' + i + '"><b>' + esc(p.label) + '</b></li>';
      }).reverse().join('');
      const back = opts.mark ? '<img class="rk-mark" src="' + esc(opts.mark) + '" alt="" draggable="false">' : '';
      el.deck.innerHTML = game.cards.map(function (_, i) {
        return '<button type="button" class="rk-card" data-rk-card="' + i + '" aria-label="Kaart ' + (i + 1) + ', kinni">' +
          '<span class="rk-card__in"><span class="rk-back">' + back + '</span>' + '<span class="rk-front"></span></span></button>';
      }).join('');
    }

    function paint() {
      const c = Engine.counts(game);
      const p = Engine.odds(game);
      el.now.textContent = prizes[game.tier].label;
      el.take.innerHTML = 'Võta <strong>' + esc(prizes[game.tier].label) + '</strong>';
      el.take.disabled = game.over;
      el.odds.innerHTML = game.over
        ? 'Mäng on läbi'
        : '<strong>' + Math.round(p * 100) + '%</strong> tõenäosus minna edasi. Pakis on ' + c.up + ' edasi ja ' + c.down + ' tagasi.';
      root.querySelectorAll('.rk-rung').forEach(function (r) {
        const i = Number(r.getAttribute('data-rk-rung'));
        r.classList.toggle('is-now', i === game.tier);
        r.classList.toggle('is-done', i < game.tier);
      });
    }

    function showCard(i, late) {
      const b = el.deck.children[i];
      if (!b) return;
      b.querySelector('.rk-front').innerHTML = faceHtml(game.cards[i]);
      b.classList.add('is-open', 'is-' + game.cards[i]);
      if (late) b.classList.add('is-late');
      b.disabled = true;
      b.setAttribute('aria-label', 'Kaart ' + (i + 1) + ': ' + (game.cards[i] === 'up' ? 'edasi' : 'tagasi'));
    }

    // Näitab alles jäänud kaarte tuhmina, et näha, mis oleks tulnud
    function revealRest() {
      game.cards.forEach(function (_, i) { if (!game.shown[i] && !el.deck.children[i].classList.contains('is-open')) showCard(i, true); });
    }

    function setScore(next) {
      if (next === score) return;
      const delta = next - score;
      score = next;
      Core.emit(host, 'scorechange', { module: 'risk-game', score: score, delta: delta, label: prizes[game.tier].label }, opts.onScoreChange);
    }

    function result() {
      const t = game ? game.tier : 0;
      const p = prizes[t];
      return {
        module: 'risk-game',
        score: scoreFor(t),
        tier: t,
        label: p.label,
        prize: p.prize,
        code: p.code,
        rewardCode: p.code,
        note: p.note,
        draws: game ? game.draws : 0,
        outcome: game ? game.how : '',
        isGrandPrize: Boolean(p.isGrandPrize && game && game.tier === top),
        completed: finished
      };
    }

    function finish() {
      if (finished || dead) return;
      finished = true;
      const r = result();
      const elapsed = startedAt ? Math.round((Date.now() - startedAt) / 1000) : 0;
      r.elapsedSec = elapsed;
      setScore(r.score);
      Core.emit(host, 'complete', r, opts.onComplete);
      const head = r.outcome === 'top' ? 'Peaauhind!' : r.outcome === 'fall' ? 'Kukkusid tagasi' : 'Võtsid auhinna';
      const meta = r.draws === 0 ? 'Võtsid kohe, ilma riskita' : r.draws === 1 ? 'Keerasid 1 kaardi' : 'Keerasid ' + r.draws + ' kaarti';
      el.over.hidden = false;
      el.over.innerHTML =
        '<div class="rk-card-over" role="dialog" aria-label="Tulemus"><h4>' + esc(head) + '</h4>' +
          '<p class="rk-over__prize"><strong>' + esc(r.prize) + '</strong></p>' +
          '<p class="rk-over__meta">' + esc(meta) + '</p>' +
          '<p class="rk-over__code">Sooduskood <strong>' + esc(r.rewardCode) + '</strong></p>' +
          (r.note ? '<p class="rk-over__meta">' + esc(r.note) + '</p>' : '') +
          '<div class="rk-over__actions"><button type="button" data-rk-go>Saada kood endale</button><button type="button" data-rk-again>Veel üks kord</button></div></div>';
      const first = el.over.querySelector('button');
      if (first) first.focus({ preventScroll: true });
    }

    function onCard(i) {
      if (dead || busy || finished || game.over) return;
      if (!startedAt) startedAt = Date.now();
      const kind = Engine.draw(game, i);
      if (!kind) return;
      busy = true;
      showCard(i, false);
      later(function () { busy = false; }, 420);
      if (kind === 'up') {
        sound('match', game.tier);
        paint();
        setScore(scoreFor(game.tier));
        if (game.how === 'top') {
          sound('win');
          el.hint.textContent = 'Peaauhind! Kõik kolm sammu õnnestusid.';
          later(finish, 1500);
        } else if (game.over) {
          el.hint.textContent = 'Edasi kaarte enam pole. Jääd auhinna ' + prizes[game.tier].label + ' juurde.';
          later(revealRest, 600);
          later(finish, 1900);
        } else {
          el.hint.textContent = 'Edasi! Nüüd on sul ' + prizes[game.tier].label + '. Võta see või riski veel.';
        }
      } else {
        sound('miss');
        paint();
        setScore(scoreFor(0));
        el.hint.textContent = 'Tagasi! Jääd alumise auhinna ' + prizes[0].label + ' juurde.';
        later(revealRest, 700);
        later(finish, 2100);
      }
    }

    function onTake() {
      if (dead || busy || finished || game.over) return;
      if (!startedAt) startedAt = Date.now();
      Engine.take(game);
      sound('flip');
      paint();
      el.hint.textContent = 'Võtsid ' + prizes[game.tier].label + '. Vaata, mis kaartides oli.';
      later(revealRest, 350);
      later(finish, 1900);
    }

    function newRound() {
      clearTimers();
      game = Engine.createGame({ tiers: prizes.length, up: deckOpts.up, down: deckOpts.down, rng: opts.rng });
      busy = false;
      finished = false;
      score = 0;
      startedAt = 0;
      el.over.hidden = true;
      el.over.innerHTML = '';
      buildBoard();
      paint();
      el.hint.textContent = 'Puuduta kaarti. „Edasi“ viib astme üles, „tagasi“ lõpetab mängu. Võtta võid igal hetkel.';
    }

    function reset() {
      if (dead) return;
      newRound();
    }

    function forceWin() {
      if (dead || finished) return;
      clearTimers();
      game.tier = top;
      game.over = true;
      game.how = 'top';
      paint();
      setScore(scoreFor(top));
      finish();
    }

    root.addEventListener('click', function (ev) {
      const card = ev.target.closest('[data-rk-card]');
      if (card) { onCard(Number(card.getAttribute('data-rk-card'))); return; }
      if (ev.target.closest('[data-rk="take"]')) { onTake(); return; }
      if (ev.target.closest('[data-rk="sound"]')) {
        if (Core.Sound) Core.Sound.toggle();
        el.sound.innerHTML = soundIcon();
      } else if (ev.target.closest('[data-rk-again]')) {
        reset();
      } else if (ev.target.closest('[data-rk-go]')) {
        const r = result();
        if (typeof opts.onContinue === 'function') opts.onContinue(r);
        Core.emit(host, 'continue', { module: 'risk-game', result: r });
      }
    });

    newRound();

    return {
      reset: reset,
      forceWin: forceWin,
      getState: result,
      destroy: function () {
        if (dead) return;
        dead = true;
        clearTimers();
        host.innerHTML = '';
        Core.emit(host, 'close', { module: 'risk-game' }, opts.onClose);
      }
    };
  }

  AdModules.RiskGame = Object.freeze({ mount: mount });
})(window);
