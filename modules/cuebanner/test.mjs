import assert from 'node:assert/strict';
import './cuebanner.js';

const { nextCues, resolveCueAction, timelineDuration } = globalThis.AdModules.CueBanner.logic;

const sampleTimeline = [
  { at: 1000, cue: 'algus' },
  { at: 5000, cue: 'tipphetk' },
  { at: 5000, cue: 'tulemus' },
  { at: 12000, cue: 'lõpp' }
];

// 1. Ajajoone ristumised
{
  assert.deepEqual(nextCues(sampleTimeline, 0, 1000), ['algus']);
  assert.deepEqual(nextCues(sampleTimeline, 1000, 4999), []);
  assert.deepEqual(nextCues(sampleTimeline, 4500, 6000), ['tipphetk', 'tulemus']);
}

// 2. Tagasi liikumine (toMs < fromMs) ei käivita midagi
{
  assert.deepEqual(nextCues(sampleTimeline, 8000, 2000), []);
}

// 3. Mitu märguannet samal hetkel säilitavad järjekorra
{
  const sameTime = [
    { at: 2000, cue: 'esimene' },
    { at: 2000, cue: 'teine' }
  ];
  assert.deepEqual(nextCues(sameTime, 1500, 2000), ['esimene', 'teine']);
}

// 4. Prioriteedi ja ülekirjutamise reegel
{
  const low = { id: 'tulemus', priority: 1, override: 'queue' };
  const mid = { id: 'tipphetk', priority: 2, override: 'replace' };
  const high = { id: 'lõpp', priority: 4, override: 'replace' };

  // Tühi ekraan -> näita kohe
  const r1 = resolveCueAction(null, [], low);
  assert.equal(r1.action, 'show');
  assert.equal(r1.active.id, 'tulemus');

  // Kõrgema prioriteediga replace -> asendab aktiivse
  const r2 = resolveCueAction(low, [], mid);
  assert.equal(r2.action, 'replace');
  assert.equal(r2.active.id, 'tipphetk');

  // Madalama prioriteediga queue -> lisab järjekorda
  const r3 = resolveCueAction(mid, [], low);
  assert.equal(r3.action, 'enqueue');
  assert.equal(r3.active.id, 'tipphetk');
  assert.equal(r3.queue.length, 1);

  // Kõrgeim prioriteet asendab
  const r4 = resolveCueAction(mid, r3.queue, high);
  assert.equal(r4.action, 'replace');
  assert.equal(r4.active.id, 'lõpp');
}

// 5. Ajajoone kogupikkus
{
  assert.equal(timelineDuration(sampleTimeline), 22000);
  assert.equal(timelineDuration([]), 0);
}

console.log('Kõik AdModules.CueBanner testid läbisid edukalt.');
