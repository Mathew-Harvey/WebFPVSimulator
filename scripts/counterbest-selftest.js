/*
 * counterbest-selftest.js: the counter's best scored run on each freestyle
 * map (src/game/counterbest.js), in Node, against a stand in for the
 * browser's storage.
 *
 * Added by the deep bug sweep of 2026-12-09, because no check loaded the
 * file: the results page's "new best" line on every freestyle map reads it.
 * Pinned here: a best per map, only a better run replaces it, a zero run is
 * not a best, a hand edited or half written record reads as fewer bests and
 * never throws, and a storage that says no keeps the best for the page.
 *
 * Run it as `npm run counterbest:selftest`.
 *
 * This file is part of WebFPVSimulator.
 *
 * WebFPVSimulator is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at
 * your option) any later version.
 *
 * WebFPVSimulator is distributed in the hope that it will be useful, but
 * WITHOUT ANY WARRANTY, without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU
 * General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with WebFPVSimulator. If not, see <https://www.gnu.org/licenses/>.
 */

/* A storage that can be told to refuse writes, as a private window or a
 * full quota does. Installed before the module is imported. */
const store = new Map();
let refuse = false;
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => {
    if (refuse) {
      throw new Error('QuotaExceededError');
    }
    store.set(k, String(v));
  },
  removeItem: (k) => store.delete(k),
};

const { COUNTER_BEST_KEY, readCounterBest, writeCounterBest } = await import('../src/game/counterbest.js');

let failed = 0;
let passed = 0;
function check(name, ok, detail = '') {
  if (ok) {
    passed += 1;
  } else {
    failed += 1;
  }
  console.log(`  ${ok ? 'ok  ' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`);
}
const j = (v) => JSON.stringify(v);

check('a map never flown has no best', readCounterBest('city') === null);

let r = writeCounterBest('city', 1200.4, '2026-12-09T00:00:00Z');
check('a first scored run is the best, rounded, and stored', r.best === 1200 && r.improved && r.stored, j(r));
check('and reads back with its time', j(readCounterBest('city')) === j({ points: 1200, atUtc: '2026-12-09T00:00:00Z' }), j(readCounterBest('city')));

r = writeCounterBest('city', 900);
check('a lower run changes nothing and says the best', r.best === 1200 && !r.improved && r.stored, j(r));
r = writeCounterBest('city', 1200);
check('an equal run is not a new best', r.best === 1200 && !r.improved, j(r));
r = writeCounterBest('city', 1500);
check('a higher run replaces it', r.best === 1500 && r.improved && readCounterBest('city').points === 1500, j(r));

r = writeCounterBest('built:starter', 300);
check('another map keeps a best of its own', r.improved && readCounterBest('built:starter').points === 300 && readCounterBest('city').points === 1500,
  j(JSON.parse(store.get(COUNTER_BEST_KEY))));

r = writeCounterBest('built:empty', 0);
check('a zero run on a map with no best is not a best', !r.improved && r.best === 0 && readCounterBest('built:empty') === null, j(r));

for (const [why, key, pts] of [['no key', '', 50], ['a key that is not a string', 7, 50], ['a key too long', 'x'.repeat(201), 50],
  ['a NaN total', 'city', NaN], ['a negative total', 'city', -5], ['a total that is not a number', 'city', 'lots']]) {
  r = writeCounterBest(key, pts);
  check(`${why} is refused and changes nothing`, !r.improved && r.best === 0 && readCounterBest('city').points === 1500, j(r));
}
check('a key that is not one reads as no best', readCounterBest(null) === null && readCounterBest('') === null);

store.set(COUNTER_BEST_KEY, '{not json');
check('a half written record reads as no best and does not throw', readCounterBest('city') === null);
r = writeCounterBest('city', 10);
check('and the next run writes a fresh record over it', r.improved && r.stored && readCounterBest('city').points === 10, j(r));

store.set(COUNTER_BEST_KEY, j({
  city: { points: 400, atUtc: 5 }, bad: { points: 'x' }, neg: { points: -1 }, arr: [1], nul: null,
}));
check('a hand edited record keeps only what is a best', readCounterBest('city') && readCounterBest('city').points === 400
  && readCounterBest('city').atUtc === '' && readCounterBest('bad') === null && readCounterBest('neg') === null
  && readCounterBest('arr') === null && readCounterBest('nul') === null, j(readCounterBest('city')));
store.set(COUNTER_BEST_KEY, '[1,2]');
check('an array is no record', readCounterBest('0') === null);
store.delete(COUNTER_BEST_KEY);

refuse = true;
r = writeCounterBest('dock', 700);
check('storage that says no: the best is held for the page and says so', r.improved && r.best === 700 && !r.stored, j(r));
check('and it reads back while the page lives', readCounterBest('dock') && readCounterBest('dock').points === 700);
r = writeCounterBest('dock', 600);
check('a lower run under it is still not a best, and not stored', !r.improved && r.best === 700 && !r.stored, j(r));
refuse = false;
r = writeCounterBest('dock', 800);
check('once storage takes writes again a better run is stored', r.improved && r.stored && readCounterBest('dock').points === 800, j(r));
r = writeCounterBest('dock', 750);
check('and the held best is no longer the one that answers', !r.improved && r.best === 800 && r.stored, j(r));

console.log(failed ? `\n${failed} failed, ${passed} passed` : `\nall ${passed} passed`);
process.exitCode = failed ? 1 : 0;
