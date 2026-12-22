/*
 * copylink-check.js: every place a map or track is picked offers Copy link.
 *
 * The owner's ask of 2026-12-16: "ensure that the is the copy link option
 * avalbale at all places i can access maps and tracks". The picker is one
 * component reached from Fly solo, the course cards, hosting a room and
 * picking a mini game's arena; each of those builds its buttons in
 * Ui.prototype.pickerActions, so this drives that method with each mode's
 * state and asks that an entry with a link gets Copy link, and that one
 * without (a track or map that lives only in this browser) does not. The
 * standings page's own row is read from its source. Node only, a second.
 *
 * Run it as `npm run check:copylink`.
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
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Ui } from '../src/ui/ui.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

let failed = 0;
function check(name, ok, detail = '') {
  if (!ok) {
    failed += 1;
  }
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`);
}

const actions = Ui.prototype.pickerActions;
const linked = { item: { map: { id: 'city' } } };
const course = { item: { course: { kind: 'board', track: { id: 't1' } } } };

/* A stand in for the page: the link is whatever the mode's entry has. */
function ui(state, link) {
  return {
    screen: 'freestyle',
    settings: { airframe: '5inch' },
    pickerShareLink: () => link,
    roomWorldOf: () => (link ? { map: 'city' } : null),
    pickerShelf: () => 'maps',
    ...state,
  };
}
const ids = (list) => list.map((a) => a.id);
const hasCopy = (list) => ids(list).includes('copy-link');

const modes = [
  ['Fly solo', {}],
  ['Fly solo with rooms on', { roomsOn: true }],
  ['the course cards', { screen: 'courses' }],
  ['hosting a room', { hostPick: {} }],
  ['moving a room', { hostPick: { move: true } }],
  ['a dogfight arena', { fightPick: { game: 'dogfight' } }],
  ['a mini game arena', { fightPick: { game: 'tag' } }],
];
for (const [name, state] of modes) {
  const entry = state.screen === 'courses' ? course : linked;
  const got = actions.call(ui(state, 'https://webfpv.org/sim/?map=city'), entry);
  check(`${name} offers Copy link`, hasCopy(got), ids(got).join(', '));
  const primary = got.filter((a) => a.primary);
  check(`${name} keeps one primary, and it is not Copy link`, primary.length === 1 && primary[0].id !== 'copy-link', ids(primary).join(', '));
  const none = actions.call(ui(state, ''), entry);
  check(`${name} offers no Copy link without a link`, !hasCopy(none), ids(none).join(', '));
}

/* The standings page: a row that copies the track's board link. */
const src = readFileSync(join(ROOT, 'src/ui/ui.js'), 'utf8');
check('the standings page has a Copy link row', /action: 'standings-copy'/.test(src) && /action === 'standings-copy'/.test(src));

if (failed) {
  console.log(`FAIL, ${failed} problem(s)`);
  process.exit(1);
}
console.log('PASS');
