/**
 * AdModules.WordEngine: mängu "Päeva sõna" puhas loogika (ei puutu DOM-i).
 * Liides: score(guess, answer), dayIndex(date), msUntilNextDay(date),
 *         wordForDay(index, words), keyStates(guesses, answer), hasVowel(word).
 */
(function (root) {
  'use strict';

  const AdModules = (root.AdModules = root.AdModules || {});
  const DAY_MS = 86400000;
  const HOUR_MS = 3600000;
  const VOWELS = /[AEIOUÕÄÖÜ]/;

  const tallinnFmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Tallinn',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  });

  function norm(str) {
    return String(str == null ? '' : str).trim().toUpperCase();
  }

  function tallinnParts(date) {
    const d = date == null ? new Date() : (date instanceof Date ? date : new Date(date));
    const parts = tallinnFmt.formatToParts(d);
    let year = 1970, month = 1, day = 1, hour = 0, minute = 0, second = 0;
    for (let i = 0; i < parts.length; i += 1) {
      const p = parts[i];
      if (p.type === 'year') year = Number(p.value);
      else if (p.type === 'month') month = Number(p.value);
      else if (p.type === 'day') day = Number(p.value);
      else if (p.type === 'hour') hour = Number(p.value);
      else if (p.type === 'minute') minute = Number(p.value);
      else if (p.type === 'second') second = Number(p.value);
    }
    return { d: d, year: year, month: month, day: day, hour: hour, minute: minute, second: second };
  }

  /**
   * Hindab 5-tähelist pakkumist vastuse suhtes.
   * Tagastab 5 arvu: 2 = õige koht, 1 = täht on sõnas teises kohas, 0 = pole.
   */
  function score(guess, answer) {
    const g = norm(guess);
    const a = norm(answer);
    const len = a.length || 5;
    const res = new Array(len).fill(0);
    const left = Object.create(null);

    for (let i = 0; i < len; i += 1) {
      if (g.charAt(i) === a.charAt(i)) {
        res[i] = 2;
      } else {
        const ch = a.charAt(i);
        left[ch] = (left[ch] || 0) + 1;
      }
    }

    for (let i = 0; i < len; i += 1) {
      if (res[i] === 2) continue;
      const ch = g.charAt(i);
      if (left[ch] > 0) {
        res[i] = 1;
        left[ch] -= 1;
      }
    }

    return res;
  }

  /**
   * Päeva järjekorranumber Tallinna aja järgi (vahetub südaööl).
   */
  function dayIndex(date) {
    const p = tallinnParts(date);
    return Math.floor(Date.UTC(p.year, p.month - 1, p.day) / DAY_MS);
  }

  /**
   * Millisekundid järgmise Tallinna südaööni (arvestab ka suve- ja talveaja vahetust).
   */
  function msUntilNextDay(date) {
    const p = tallinnParts(date);
    const today = Math.floor(Date.UTC(p.year, p.month - 1, p.day) / DAY_MS);
    const elapsedSec = p.hour * 3600 + p.minute * 60 + p.second;
    const msPart = p.d.getTime() % 1000;
    const subMs = msPart < 0 ? msPart + 1000 : msPart;
    let rem = (86400 - elapsedSec) * 1000 - subMs;
    const base = p.d.getTime();

    // Suveaja algus (23-tunnine päev): 1 tund varem on juba uus päev
    if (rem > HOUR_MS && dayIndex(base + rem - HOUR_MS) > today) {
      rem -= HOUR_MS;
    } else if (dayIndex(base + rem) === today) {
      // Talveaja algus (25-tunnine päev): uus päev saabub 1 tund hiljem
      rem += HOUR_MS;
    }

    return Math.max(0, rem);
  }

  /**
   * Deterministlik permutatsioon antud pikkusele (Mulberry32 + Fisher-Yates).
   */
  function buildOrder(n) {
    const arr = new Array(n);
    for (let i = 0; i < n; i += 1) arr[i] = i;
    let seed = (20260501 ^ (n * 2654435761)) >>> 0;
    function nextRand() {
      seed = (seed + 0x6D2B79F5) >>> 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    for (let i = n - 1; i > 0; i -= 1) {
      const j = Math.floor(nextRand() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  let cachedLen = 0;
  let cachedOrder = null;

  /**
   * Tagastab päeva sõna. Sama päeva number annab kõigile sama sõna,
   * sõna ei kordu enne, kui kogu nimekiri on läbi.
   */
  function wordForDay(index, words) {
    if (!Array.isArray(words) || !words.length) return '';
    const n = words.length;
    if (cachedLen !== n || !cachedOrder) {
      cachedLen = n;
      cachedOrder = buildOrder(n);
    }
    const i = Math.floor(Number(index) || 0);
    const pos = ((i % n) + n) % n;
    return norm(words[cachedOrder[pos]]);
  }

  /**
   * Arvutab iga pakutud tähe parima seisu klaviatuuri jaoks (2 > 1 > 0).
   */
  function keyStates(guesses, answer) {
    const states = Object.create(null);
    if (!Array.isArray(guesses)) return states;
    const a = norm(answer);
    for (let g = 0; g < guesses.length; g += 1) {
      const word = norm(guesses[g]);
      const res = score(word, a);
      for (let i = 0; i < word.length; i += 1) {
        const ch = word.charAt(i);
        const val = res[i];
        if (states[ch] == null || val > states[ch]) {
          states[ch] = val;
        }
      }
    }
    return states;
  }

  function hasVowel(word) {
    return VOWELS.test(norm(word));
  }

  AdModules.WordEngine = Object.freeze({
    score: score,
    dayIndex: dayIndex,
    msUntilNextDay: msUntilNextDay,
    wordForDay: wordForDay,
    keyStates: keyStates,
    hasVowel: hasVowel
  });
})(typeof window !== 'undefined' ? window : globalThis);
