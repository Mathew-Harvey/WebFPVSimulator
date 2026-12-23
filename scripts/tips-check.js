/*
 * tips-check.js: what the games tell a player to press is there to press.
 *
 * The loading screens said "Pick Play with bots and you are the camera" for
 * days after that button had gone, because a tip is a sentence in one file
 * and a key or a button is a line in another, and nothing read the two
 * together. This does, for the games on the ground: every tip on their
 * loading screens (src/ui/ridecover.js) and every note in their pause
 * (GROUND in src/ui/ui.js), against
 *
 *   the keys     each game's own files, by the code it listens for,
 *   the glass    the round buttons it draws on a phone, by their word,
 *   the rows     what its pause page calls them.
 *
 * No browser, no page, a second: npm run check:tips. With --selftest it also
 * hands itself a tip of each kind that is wrong and wants every one caught.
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
import { TIPS } from '../src/ui/ridecover.js';

const src = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const GAMES = {
  bike: ['src/game/ride.js'],
  surf: ['src/game/surf.js'],
  gt: ['src/game/gt/gt.js', 'src/game/gt/hands.js'],
  drift: ['src/game/drift/drive.js'],
};
let failed = 0;
const check = (name, ok, detail = '') => {
  failed += ok ? 0 : 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `\n        ${detail}` : ''}`);
};

/* The pause of these games, as the page writes it. */
const ui = src('src/ui/ui.js');
const pause = ui.slice(ui.indexOf('\nconst GROUND = {'), ui.indexOf('\nfunction driftRoomItems'));
const rowsAll = pause.slice(pause.indexOf('function groundItems'));

function game(id) {
  const code = GAMES[id].map(src).join('\n');
  const at = pause.indexOf(`\n  ${id}: {`);
  const mine = pause.slice(at, pause.indexOf('\n  },', at));
  return {
    keys: (k) => code.includes(k === 'Space' ? "'Space'" : `'Key${k}'`),
    glass: new Set([...code.matchAll(/hold\('[^']+', '([^']+)'/g)].map((m) => m[1])),
    rows: new Set([
      ...[...mine.matchAll(/start: \['([^']+)'/g)].map((m) => m[1]),
      ...[...mine.matchAll(/\[\[?'([^']+)', '/g)].map((m) => m[1]),
      ...[...rowsAll.matchAll(/row\('([^']+)'/g)].map((m) => m[1]),
    ]),
    notes: [...mine.matchAll(/'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1].replace(/\\'/g, "'")).filter((s) => /\. |\.$/.test(s)),
  };
}

/* The keys a sentence names: a capital on its own, but for the A that starts
 * one, and Space. */
function keysIn(tip) {
  const out = new Set();
  for (const m of tip.matchAll(/\b([B-HJ-Z])\b(?!')/g)) {
    out.add(m[1]);
  }
  if (/\bA and D\b/.test(tip)) {
    out.add('A');
  }
  if (/\bSpace\b/.test(tip)) {
    out.add('Space');
  }
  return [...out];
}

/* What is wrong with one, in words, or nothing. */
export function wrongWith(tip, g, glass) {
  const bad = [];
  for (const k of keysIn(tip)) {
    if (glass) {
      bad.push(`names the key ${k} to a phone`);
    } else if (!g.keys(k)) {
      bad.push(`${k} does nothing`);
    }
  }
  for (const m of tip.matchAll(/\b[Pp]ick ([A-Z][^.,]*?)(?= and |[.,]|$)/g)) {
    if (!g.rows.has(m[1])) {
      bad.push(`there is no "${m[1]}" to pick`);
    }
  }
  if (glass) {
    for (const m of tip.matchAll(/\b(?:[Hh]old|and) ([A-Z][a-z]+)\b/g)) {
      if (!g.glass.has(m[1])) {
        bad.push(`there is no ${m[1]} button`);
      }
    }
  }
  return bad;
}

for (const id of Object.keys(GAMES)) {
  const g = game(id);
  const [keys, touch, film] = TIPS[id];
  const said = [[keys, false], [touch, true], [film, false]].flatMap(([list, glass]) => list
    .flatMap((t) => wrongWith(t, g, glass).map((w) => `${w}: "${t}"`)));
  check(`${id}: every key, button and row its ${keys.length + touch.length + film.length} tips name is there`,
    g.rows.size > 5 && g.glass.size > 1 && said.length === 0, said.join('\n        ') || `rows: ${[...g.rows].join(', ')}. glass: ${[...g.glass].join(', ')}`);
  /* the note says "V does the same". B is the shell's: on and off again */
  const notes = g.notes.flatMap((t) => keysIn(t).filter((k) => k !== 'B' && !g.keys(k)).map((k) => `${k} does nothing: "${t}"`));
  check(`${id}: every key its pause names is there`, g.notes.length > 5 && notes.length === 0, notes.join('\n        '));
  /* a filmer is not told how to drive, and has a line on how to start */
  check(`${id}: a pilot on the way to film is told how to film, and how to play`,
    film.length > 1 && film.every((t) => keysIn(t).length === 0) && film.some((t) => /pick /.test(t)));
}

if (process.argv.includes('--selftest')) {
  const g = game('gt');
  for (const [tip, glass, why] of [
    ['Pick Play with bots and you are the camera.', false, 'a row that is gone'],
    ['Z changes the camera.', false, 'a key nobody listens for'],
    ['V changes the camera.', true, 'a key on a phone'],
    ['Drag on the left to steer. Hold Pedal.', true, 'another game\'s button'],
  ]) {
    check(`selftest: ${why} is caught`, wrongWith(tip, g, glass).length === 1);
  }
}

console.log(failed ? `\n${failed} wrong` : '\nall there');
process.exit(failed ? 1 : 0);
