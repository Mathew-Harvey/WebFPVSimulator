/*
 * mapboard-check.js: a lap of a published map's gate race reaches that
 * map's board (the owner's ask of 2026-12-09, "an all time leader board
 * also on tracks and maps with tracks on them"), and only on the terms a
 * track's new best does.
 *
 *   1. body     postMapTime (src/share/board.js) posts to the board's
 *               /api/maps/:id/times with the name, the lap in whole
 *               milliseconds, the weight and the kinds of lap the board
 *               knows, and nothing it does not keep (no ghost, no three
 *               lap total)
 *   2. hook     the shell (src/main.js) hands every lap its yard race
 *               counts to maybePostMapLap, which posts only on the web
 *               edition, only with Post my new bests on, only for the
 *               published map the view is flying (never the yard's own race
 *               or a lesson), only with a pilot name, only faster than the
 *               last lap it posted there, and from an idle turn
 *
 * Usage: node scripts/mapboard-check.js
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

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { postMapTime } from '../src/share/board.js';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
let failed = 0;
function check(name, ok, detail = '') {
  console.log(`  ${ok ? 'pass' : 'FAIL'}  ${name}${ok || !detail ? '' : `\n        ${detail}`}`);
  if (!ok) {
    failed += 1;
  }
}

console.log('1. body');
const sent = [];
globalThis.fetch = async (url, init) => {
  sent.push({ url, init });
  return new Response(JSON.stringify({ id: 'tm-00000001', rank: 1, times: 1 }), {
    status: 201, headers: { 'content-type': 'application/json' },
  });
};
const answer = await postMapTime({
  mapId: 'trk-52e3a46c', name: 'Mochi', lapMs: 35800, weight: 110, tags: ['arcade', 'made up'], origin: 'https://board.example/',
});
const one = sent[0];
const body = one ? JSON.parse(one.init.body) : {};
check('it posts to the map\'s own times address', one && one.url === 'https://board.example/api/maps/trk-52e3a46c/times'
  && one.init.method === 'POST', one && one.url);
check('with the name, the lap, the weight and only the kinds the board knows',
  body.name === 'Mochi' && body.lapMs === 35800 && body.weight === 110 && JSON.stringify(body.tags) === '["arcade"]',
  JSON.stringify(body));
check('and nothing a map\'s board does not keep', !('ghost' in body) && !('threeMs' in body));
check('the board\'s answer comes back', answer && answer.rank === 1);
await postMapTime({ mapId: 'trk-52e3a46c', name: 'Pip', lapMs: 41000, origin: 'https://board.example' });
const plain = JSON.parse(sent[1].init.body);
check('a plain lap is a plain body', JSON.stringify(Object.keys(plain)) === '["name","lapMs"]', JSON.stringify(plain));

console.log('2. hook');
const main = readFileSync(join(root, 'src/main.js'), 'utf8');
const step = main.slice(main.indexOf('function yardStep('), main.indexOf('function yardLanded('));
check('every lap the yard race counts is handed on', /if \(r\.lap\) \{\s*maybePostMapLap\(yard\.race\.lastLapMs,/.test(step));
const at = main.indexOf('function maybePostMapLap(');
const hook = main.slice(at, main.indexOf('\n  }\n', at));
const guard = hook.slice(0, hook.indexOf('idleTurn()'));
check('never from the Steam edition', /STEAM_EDITION \|\|/.test(guard));
check('only with Post my new bests on', guard.includes('!ui.settings.autoPost'));
check('only for the published map the view flies, never the yard\'s or a lesson\'s race',
  guard.includes("view.id === 'built' && !view.careerKey ? view.shared : null") && guard.includes('!shared'));
check('from an idle turn, with a name, and only a new best', hook.includes('idleTurn().then(')
  && hook.includes('readPilotName()') && /posted != null && lapMs >= posted/.test(hook)
  && hook.includes('writePostedBest(postedKey, lapMs)'));

if (failed) {
  console.log(`\n${failed} failed`);
  process.exit(1);
}
console.log('\nall passed');
