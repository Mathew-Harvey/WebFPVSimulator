/*
 * achievements-check.js: the games' own achievements (src/game/minilist.js),
 * judged and kept (src/game/minigoals.js, src/share/minikeep.js) from
 * scripted events, and drawn (src/ui/miniart.js). Node only, a second.
 *
 *   npm run check:achievements
 *
 * This file is part of WebFPVSimulator.
 *
 * WebFPVSimulator is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at
 * your option) any later version.
 *
 * WebFPVSimulator is distributed in the hope that it will be useful, but
 * WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU
 * General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with WebFPVSimulator. If not, see <https://www.gnu.org/licenses/>.
 */

import assert from 'node:assert/strict';

import { mini, onMini } from '../src/game/minievents.js';
import {
  GAMES, MINI_ALL, TOURS, emptyMem, gameOfMap, judge, tidyMem,
} from '../src/game/minigoals.js';
import {
  MINI_GROUPS, MINI_IDS, MINI_LIST, MINI_STATS,
} from '../src/game/minilist.js';
import { KEEP_KEY, createKeeper } from '../src/share/minikeep.js';
import { MINI_GLYPHS, miniSvg } from '../src/ui/miniart.js';
import { TRACKS } from '../src/maps/tracks.js';

let n = 0;
const test = async (name, fn) => {
  await fn();
  n += 1;
  console.log(`ok ${n} - ${name}`);
};
const store = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};
const tick = () => new Promise((r) => setTimeout(r, 5));
const fresh = () => createKeeper({ storage: store() });
const feed = (k, ...evs) => evs.forEach((e) => k.mini(e));

await test('the list is whole: unique ids, a picture each, a group each, bars on stats that exist', () => {
  assert.equal(MINI_LIST.length, 47);
  assert.equal(new Set(MINI_IDS).size, 47);
  const groups = MINI_GROUPS.map(([g]) => g);
  for (const a of MINI_LIST) {
    assert.ok(groups.includes(a.group), a.id);
    assert.ok(MINI_GLYPHS.includes(a.glyph), `${a.id} has no picture`);
    assert.ok(a.name && a.desc, a.id);
    assert.ok(!/[\u2013\u2014]/.test(a.name + a.desc), a.id);
    if (a.stat) {
      assert.ok(MINI_STATS.some((s) => s.id === a.stat.id), a.id);
    }
    const svg = miniSvg(a, true) + miniSvg(a, false);
    assert.ok(!/undefined|NaN/.test(svg), a.id);
  }
});

await test('what the web cannot give is marked: the tours and the one that asks for everything', () => {
  const steam = MINI_LIST.filter((a) => a.steam).map((a) => a.id).sort();
  assert.deepEqual(steam, ['BIKE_TOUR', 'DRIFT_TOUR', 'GT_TOUR', 'MINI_EVERYTHING', 'SURF_TOUR'].sort());
});

await test('every id the judge unlocks exists, and every one can be earned', () => {
  const seen = new Set();
  const evs = [
    { game: 'car', kind: 'lap', ok: true, medal: 3 },
    { game: 'car', kind: 'race', track: 'gtring', place: 1, cars: 8, mode: 'manual', level: 'alien', nose: true },
    { game: 'car', kind: 'pole', track: 'gtring', cars: 8 },
    { game: 'drift', kind: 'run', track: 'drhoshi', total: 95, spins: 0, hits: 0, mode: 'manual' },
    { game: 'drift', kind: 'battle', win: true },
    { game: 'bike', kind: 'run', track: 'dhsteps', medals: 3, crashes: 0, mode: 'manual' },
    { game: 'surf', kind: 'wave', tube: 2, mark: 9.8, fell: false },
    { game: 'surf', kind: 'heat', track: 'surf', place: 1, alone: false, size: 'giant', mode: 'manual', total: 15 },
    { kind: 'film', map: 'gtring', seconds: 30, grade: 'S', money: 1, smoke: 1 },
    { kind: 'film', map: 'drhoshi', seconds: 30, grade: 'B' },
    { kind: 'film', map: 'dhsteps', seconds: 30, grade: 'C' },
    { kind: 'film', map: 'surf', seconds: 30, grade: 'A' },
  ];
  const mem = emptyMem();
  for (const e of evs) {
    for (const id of judge(e, mem).unlock) {
      assert.ok(MINI_IDS.includes(id), id);
      seen.add(id);
    }
  }
  for (const id of MINI_ALL) {
    assert.ok(seen.has(id) || MINI_LIST.find((a) => a.id === id).stat, `${id} cannot be earned`);
  }
});

await test('a tour counts distinct real tracks and ends at its length', () => {
  const k = fresh();
  for (const id of TOURS.car) {
    feed(k, { game: 'car', kind: 'race', track: id, place: 5, cars: 8 }, { game: 'car', kind: 'race', track: id, place: 5, cars: 8 });
  }
  assert.equal(k.stat('gt_circuits'), 9);
  assert.ok(k.unlocked('GT_TOUR'));
  feed(k, { game: 'drift', kind: 'run', track: 'dock', total: 50 });
  assert.equal(k.stat('drift_tracks'), 0);
  assert.deepEqual([TOURS.drift.length, TOURS.bike.length, TOURS.surf.length], [8, 10, 9]);
  for (const g of GAMES) {
    assert.ok(TRACKS[g].length >= TOURS[g].length);
  }
});

await test('practice, a run out of time, a fall and a crash take nothing they should not', () => {
  const k = fresh();
  feed(
    k,
    { game: 'car', kind: 'race', track: 'gtring', place: 1, cars: 8, practice: true },
    { game: 'drift', kind: 'run', track: 'drhoshi', total: 99, late: true },
    { game: 'drift', kind: 'run', track: 'drhoshi', total: 12, slide: 0 },
    { game: 'surf', kind: 'wave', tube: 3, mark: 9.9, fell: true },
    { kind: 'film', map: 'gtring', seconds: 4, grade: 'S', money: 2 },
    { kind: 'film', map: 'nowhere', seconds: 40, grade: 'S' },
    { game: 'bike', kind: 'run', track: 'dhsteps', medals: 0, crashes: 3 },
    { game: 'car', kind: 'lap', ok: false },
    { game: 'car', kind: 'pole', track: 'gtring', cars: 2 },
  );
  for (const id of ['GT_FINISH', 'DRIFT_FIRST', 'SURF_TUBE', 'FILM_FIRST', 'FILM_S', 'BIKE_MEDAL', 'BIKE_CLEAN', 'GT_FIRST_LAP', 'GT_POLE', 'GT_NOSE']) {
    assert.ok(!k.unlocked(id), id);
  }
  assert.ok(k.unlocked('BIKE_FIRST'));
  feed(k, { game: 'drift', kind: 'run', track: 'drhoshi', total: 12, slide: 180 });
  assert.ok(k.unlocked('DRIFT_FIRST'));
});

await test('a win needs rivals, a podium enough of them, a heat win friends in the water', () => {
  const k = fresh();
  feed(k, { game: 'car', kind: 'race', track: 'gtring', place: 1, cars: 1 });
  assert.ok(!k.unlocked('GT_WIN') && !k.unlocked('GT_PODIUM'));
  feed(k, { game: 'car', kind: 'race', track: 'gtring', place: 3, cars: 4 });
  assert.ok(k.unlocked('GT_PODIUM') && !k.unlocked('GT_WIN'));
  feed(k, { game: 'surf', kind: 'heat', track: 'surf', place: 1, alone: true, size: 'heavy' });
  assert.ok(!k.unlocked('SURF_WIN'));
});

await test('filming: a game is done at C, all four make the last, all of them make the paddock', () => {
  const k = fresh();
  assert.equal(gameOfMap('gtring'), 'car');
  assert.equal(gameOfMap('ekimae'), 'drift');
  feed(k, { kind: 'film', map: 'gtring', seconds: 20, grade: 'D' });
  assert.ok(k.unlocked('FILM_FIRST') && !k.unlocked('FILM_CAR'));
  feed(k, { kind: 'film', map: 'gtring', seconds: 20, grade: 'C' }, { kind: 'film', map: 'drhoshi', seconds: 20, grade: 'C' }, { kind: 'film', map: 'dhsteps', seconds: 20, grade: 'C' });
  assert.ok(!k.unlocked('FILM_ALL'));
  feed(k, { kind: 'film', map: 'surf', seconds: 20, grade: 'C' });
  assert.ok(k.unlocked('FILM_ALL'));
  assert.equal(k.stat('film_takes'), 5);
});

await test('the whole paddock comes with the last of the others, and the toast is told once each', async () => {
  const told = [];
  const seed = { v: 1, unlocked: Object.fromEntries(MINI_ALL.filter((id) => id !== 'GT_FIRST_LAP').map((id) => [id, '2026-12-24'])), stats: {}, mem: null };
  const st = store();
  st.setItem(KEEP_KEY, JSON.stringify(seed));
  const k = createKeeper({ storage: st, toast: (a) => told.push(a.id) });
  assert.ok(!k.unlocked('MINI_EVERYTHING'));
  feed(k, { game: 'car', kind: 'lap', ok: true }, { game: 'car', kind: 'lap', ok: true });
  assert.deepEqual(told, ['GT_FIRST_LAP', 'MINI_EVERYTHING']);
  assert.ok(!MINI_ALL.includes('MINI_EVERYTHING'));
  assert.deepEqual(k.counts(), { got: 47, all: 47 });
});

await test('it survives a restart, a stranger\'s save, and tells a late listener what was earned', async () => {
  const st = store();
  const a = createKeeper({ storage: st });
  feed(a, { game: 'bike', kind: 'run', track: 'dhsteps', medals: 1, crashes: 0 });
  await tick();
  assert.ok(st.getItem(KEEP_KEY));
  const b = createKeeper({ storage: st });
  assert.ok(b.unlocked('BIKE_MEDAL'));
  feed(b, { game: 'bike', kind: 'run', track: 'dhridge', medals: 1, crashes: 0 });
  assert.equal(b.stat('bike_tracks'), 2);
  const heard = [];
  b.onUnlock((x) => heard.push(x.id));
  assert.ok(heard.includes('BIKE_MEDAL'));
  const m = tidyMem({ tracks: { car: ['x', 5, 'y'], moon: ['a'] }, played: ['car', 'tram'], filmed: 'no' });
  assert.deepEqual([m.tracks.car, m.played, m.filmed], [['x', 'y'], ['car'], []]);
  const junk = createKeeper({ storage: { getItem: () => '{not json', setItem: () => { throw new Error('full'); } } });
  feed(junk, { game: 'car', kind: 'lap', ok: true });
  await tick();
  assert.ok(junk.unlocked('GT_FIRST_LAP'));
});

await test('two tabs do not take each other\'s, and a save with a part missing is no fault', async () => {
  const st = store();
  const a = createKeeper({ storage: st });
  const b = createKeeper({ storage: st });
  feed(a, { game: 'car', kind: 'lap', ok: true }, { game: 'car', kind: 'race', track: 'gtring', place: 9, cars: 9 });
  await tick();
  feed(b, { game: 'bike', kind: 'run', track: 'dhsteps', medals: 1, crashes: 0 }, { game: 'drift', kind: 'run', track: 'drhoshi', total: 10 });
  await tick();
  const c = createKeeper({ storage: st });
  assert.ok(c.unlocked('GT_FIRST_LAP') && c.unlocked('BIKE_MEDAL'));
  assert.deepEqual([c.stat('gt_laps'), c.stat('gt_circuits'), c.stat('bike_runs')], [1, 1, 1]);
  feed(c, { game: 'surf', kind: 'heat', track: 'surf', place: 1, alone: true, size: 'heavy' });
  assert.ok(c.unlocked('MINI_ALL_FOUR'));
  const st2 = store();
  st2.setItem(KEEP_KEY, JSON.stringify({ v: 1, unlocked: {} }));
  const d = createKeeper({ storage: st2 });
  assert.equal(d.list().length, 45);
  feed(d, { game: 'car', kind: 'lap', ok: true });
  assert.ok(d.unlocked('GT_FIRST_LAP'));
  assert.equal(tidyMem({ played: ['car', 'car', 'bike', 'surf'] }).played.length, 3);
});

await test('an event is plain data and a listener that breaks cannot stop the game', () => {
  let heard = null;
  const stop = onMini((e) => { heard = e; });
  onMini(() => { throw new Error('a listener that breaks'); });
  mini({ game: 'car', kind: 'lap', ok: true });
  assert.equal(heard.kind, 'lap');
  stop();
});

console.log(`achievements-check: PASS, ${n} checks, ${MINI_LIST.length} achievements`);
process.exit(0);
