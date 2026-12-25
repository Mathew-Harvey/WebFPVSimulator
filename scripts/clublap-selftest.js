/*
 * clublap-selftest.js: which laps a club's board takes, and what a pilot is
 * told when one is not taken.
 *
 * Mat, 2026-12-19: laps flown on a club's track never reached its board. He
 * had turned Realistic physics on a whoop (its default is off), offStock
 * tagged the lap Tuned for that, and the club rule "every tag is Realistic
 * physics" dropped it without a word, while its own comment said Realistic
 * physics goes. A club that refused a lap was dropped silently too. The rule
 * is now clubLapRefusal in src/share/clubs.js, read from the setup, and
 * postClubLap names each club that refused. Fails on the tree before.
 *
 *   node scripts/clublap-selftest.js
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

import { readFileSync } from 'node:fs';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`);
  if (!ok) {
    failed += 1;
  }
};

const clubs = await import('../src/share/clubs.js');
const { clubLapRefusal } = clubs;

check(typeof clubLapRefusal === 'function', 'clubs.js has the club lap rule');
if (typeof clubLapRefusal === 'function') {
  check(clubLapRefusal({}) === '', 'a stock lap goes, Realistic physics or not (it is not an input)');
  check(/Arcade/.test(clubLapRefusal({ arcade: true })), 'Arcade stays off, with a reason');
  check(/tune/.test(clubLapRefusal({ tune: true })), 'a tune stays off, with a reason');
  check(/weight/.test(clubLapRefusal({ weight: true })), 'a changed weight stays off, with a reason');
  check(/3D/.test(clubLapRefusal({ is3d: true })), '3D stays off, with a reason');
}

clubs.rememberClub({ code: 'ABCDEFGH', name: 'Field night', tracks: [{ id: 'trk-1', name: 'T' }], you: { name: 'Mat' } });
globalThis.fetch = async () => ({ ok: false, status: 403, json: async () => ({ error: 'This club is closed for the night.', code: 'CLOSED' }) });
const out = await clubs.postClubLap({ trackId: 'trk-1', lapMs: 12345 });
check(Array.isArray(out.failed) && out.failed.length === 1 && out.failed[0].name === 'Field night'
  && /closed/.test(out.failed[0].why), `a club that refuses the lap is named: ${JSON.stringify(out.failed)}`);
check(clubs.myClubs().length === 1, 'a closed club is kept, not forgotten');
/* The lap as the race clocks it, never the whole number typed in above, which
 * is why every lap was refused and this passed (2026-12-24). */
let went = null;
globalThis.fetch = async (url, req) => { went = JSON.parse(req.body); return { ok: true, status: 200, json: async () => ({ improved: true }) }; };
await clubs.postClubLap({ trackId: 'trk-1', lapMs: 12399.2500002382794, threeMs: 38000.7 });
check(went && went.lapMs === 12399 && went.threeMs === 38001, `a lap goes up in whole milliseconds: ${JSON.stringify(went)}`);

const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const at = src.indexOf('function noteMyLap');
const body = src.slice(at, at + 5000);
check(/clubLapWhy\(\)/.test(body) && !/tags\.every/.test(body), 'the lap hook reads the setup, not the Tuned tag');
check(/ui\.clubLapNote = /.test(body) && !/\.catch\(\(\) => \{\}\)/.test(body), 'the lap hook tells the pilot instead of dropping the error');
const ui = readFileSync(new URL('../src/ui/ui.js', import.meta.url), 'utf8');
check(/this\.clubLapNote/.test(ui), 'the club page shows the note');

if (failed) {
  console.log(`clublap: FAIL, ${failed}`);
  process.exit(1);
}
console.log('clublap: PASS');
