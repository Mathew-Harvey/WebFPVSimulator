/*
 * racebest-selftest.js: a race's personal best in memory and in storage, in
 * Node (src/game/race.js).
 *
 * Found by the deep bug sweep of 2026-12-09. A new record is written to
 * storage off the flight frame, on requestIdleCallback with a two second
 * timeout, and Race.setRecordKey re-read storage whenever it was called,
 * which the shell does on every settings change and, since the same sweep,
 * on every reset. Inside that window it read the OLD best back: the HUD
 * showed the slower time again, and the next lap between the two was
 * called New track record and written over the real one. A key that has
 * not moved now keeps the best in memory.
 *
 * Flies a two gate course in straight lines through Race.update, the way
 * the shell does, with the idle writes held back until the test lets them
 * run. Run it as `npm run racebest:selftest`.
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

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
};
/* The idle writes, held until the test runs them, as a busy flight frame
 * holds them in the browser. */
const idle = [];
globalThis.requestIdleCallback = (f) => idle.push(f);
const runIdle = () => idle.splice(0).forEach((f) => f());

const { Race } = await import('../src/game/race.js');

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

/* Two gates on the z axis, both flown towards -z, and a loop back round
 * to the first: a lap of about 4 s at the pace below times `slow`. */
const ap = { shape: 'square', index: 0, sillH: 0.5, centreY: 1.5, clearW: 2, clearH: 2 };
const gates = [
  { position: { x: 0, y: 0, z: 0 }, heading: 0, aperture: ap, flyOrder: 0 },
  { position: { x: 0, y: 0, z: -20 }, heading: 0, aperture: ap, flyOrder: 1 },
];

function course() {
  const r = new Race(gates, 'full');
  let t = 0;
  let p = { x: 0, y: 1.5, z: 5 };
  const fly = (to, ms) => {
    const steps = 50;
    for (let i = 1; i <= steps; i += 1) {
      const q = { x: p.x + ((to.x - p.x) * i) / steps, y: 1.5, z: p.z + ((to.z - p.z) * i) / steps };
      t += ms / steps;
      r.update(p, q, t, t, true);
      p = q;
    }
  };
  /* Through the start, round, and back through the start: one lap. */
  const lap = (slow = 1) => {
    fly({ x: 0, z: -25 }, 1000 * slow);
    fly({ x: 30, z: -25 }, 1000 * slow);
    fly({ x: 30, z: 10 }, 1000 * slow);
    fly({ x: 0, z: 10 }, 1000 * slow);
    fly({ x: 0, z: -25 }, 1000 * slow);
  };
  return { r, lap, fly };
}

store.set('best.a', '99999');
store.set('best.b', '55555');
const { r, lap } = course();
r.setRecordKey('best.a');
check('a key reads its stored best', r.bestMs === 99999, String(r.bestMs));

lap();
const rec = r.lastLapMs;
check('the first lap is timed and is a record', r.laps.length === 1 && r.lastLapRecord && r.bestMs === rec, `${rec}`);
check('its write waits for an idle moment', idle.length === 1 && store.get('best.a') === '99999', `${idle.length} pending`);

r.setRecordKey('best.a');
check('the same key again before the write keeps the new best', r.bestMs === rec, `${r.bestMs}`);

lap(1.5);
check('so a slower lap is not a record', r.laps.length === 2 && !r.lastLapRecord && r.bestMs === rec, `${r.lastLapMs} against ${r.bestMs}`);
runIdle();
check('and storage ends holding the real record', Number(store.get('best.a')) === Math.round(rec), store.get('best.a'));

r.setRecordKey('best.b');
check('a key that moved reads that key\'s best', r.bestMs === 55555, String(r.bestMs));
r.setRecordKey('best.a');
check('and moving back reads the first key\'s stored record', r.bestMs === Math.round(rec), String(r.bestMs));

const free = new Race([], 'full');
free.setRecordKey('best.a');
check('a freestyle map has no record to read', free.bestMs === null, String(free.bestMs));

console.log(failed ? `\n${failed} failed, ${passed} passed` : `\nall ${passed} passed`);
process.exitCode = failed ? 1 : 0;
