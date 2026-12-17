import assert from 'node:assert/strict';
import './tvmode.js';

const { nextIndex, filterItems, nextDelay, resolveLoop } = globalThis.AdModules.TvMode.logic;

const sampleItems = [
  { id: 'a', durationMs: 10000 },
  { id: 'b', durationMs: 15000 },
  { id: 'c', durationMs: 20000 }
];

// 1. nextIndex ringiga ja ilma ringita
{
  assert.equal(nextIndex(0, 3, 1, true), 1);
  assert.equal(nextIndex(2, 3, 1, true), 0);
  assert.equal(nextIndex(2, 3, 1, false), -1);
  assert.equal(nextIndex(0, 3, -1, true), 2);
  assert.equal(nextIndex(0, 3, -1, false), 0);
  assert.equal(nextIndex(0, 0, 1, true), -1);
}

// 2. filterItems URL parameetri järgi
{
  const subset = filterItems(sampleItems, '?items=a,c');
  assert.deepEqual(subset.map((x) => x.id), ['a', 'c']);

  const all = filterItems(sampleItems, '');
  assert.equal(all.length, 3);

  const fallback = filterItems(sampleItems, '?items=olematu');
  assert.equal(fallback.length, 3);
}

// 3. nextDelay URL parameetri ?d= ja vaikeväärtusega
{
  assert.equal(nextDelay(sampleItems[0], 15000, '?d=12'), 12000);
  assert.equal(nextDelay(sampleItems[0], 15000, ''), 10000);
  assert.equal(nextDelay({ id: 'x' }, 18000, ''), 18000);
}

// 4. resolveLoop URL parameetri ?loop=0 järgi
{
  assert.equal(resolveLoop(true, '?loop=0'), false);
  assert.equal(resolveLoop(false, '?loop=1'), true);
  assert.equal(resolveLoop(true, ''), true);
}

console.log('Kõik AdModules.TvMode testid läbisid edukalt.');
