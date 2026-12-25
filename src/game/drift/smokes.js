/*
 * smokes.js: the colour of a drifter's smoke, on their own screen, on a
 * rival's car, and on the screens of the friends in their room.
 *
 * This file is part of WebFPVSimulator.
 *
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


/* THE COLOUR OF YOUR SMOKE: a name, what it is on the set up page, and what a
 * puff is multiplied by. A tyre with dye in it is a drifter's own signature. */
export const SMOKES = [
  ['White', '#fff6e0', null],
  ['Pink', '#ff9dc0', { r: 1, g: 0.56, b: 0.72 }],
  ['Golden', '#ffcf5a', { r: 1, g: 0.78, b: 0.34 }],
  ['Mint', '#7ff0c0', { r: 0.5, g: 0.98, b: 0.8 }],
  ['Violet', '#a99cf0', { r: 0.68, g: 0.62, b: 1 }],
  ['Rainbow', 'linear-gradient(90deg,#ff8f8f,#ffd066,#86efb4,#86c5ff,#cf9cf5)', { r: 1, g: 0.6, b: 0.6 }],
];

/* THE LAST ONE IS WON and not chosen: whoever beats the best rival there is,
 * on any road, has it from then on, and their first donuts are in it. Every
 * puff leaves the tyre a little further round the colours than the one before
 * it, so a slide is a ribbon of all of them. */
export const RAINBOW = SMOKES.length - 1;
const ROUND = 2600;

export function dyeOf(k, now) {
  const dye = SMOKES[k][2];
  if (k === RAINBOW) {
    const a = ((now % ROUND) / ROUND) * Math.PI * 2;
    dye.r = 0.68 + 0.32 * Math.cos(a);
    dye.g = 0.68 + 0.32 * Math.cos(a - 2.1);
    dye.b = 0.68 + 0.32 * Math.cos(a + 2.1);
  }
  return dye;
}

/* What each rival has in theirs, the first of them plain and the best of them
 * violet, and what they have when that is what the driver came with. */
const RIVALS = [0, 3, 4];
const ELSE = [0, 2, 1];

export function rivalDye(skill, mine) {
  const k = RIVALS[skill] ?? 0;
  return SMOKES[k && k === mine ? ELSE[skill] : k][2];
}

/*
 * A ROOM HAS NO WORD FOR IT, and needs none. What it passes on for a driver is
 * the kit they are in and up to three whole numbers (./drive.js tellRoom):
 * two marks, and then which stretch they were for with fifty more for the
 * help. The smoke is that last one's hundreds, or, before there is a run to
 * speak of, a number on its own.
 *
 * AND THE HORN: which of four it was the last time, so that it is another one
 * at every press. It is in the best mark's two hundreds, which has no more than
 * one of its own, or a second number where there is no mark.
 */
const HELPED = 50;
const DYED = 100;
const BLOWN = 200;

export const saidOf = (best, last, part, aided, smoke, horn = 0) => (best >= 0
  ? [Math.round(best) + horn * BLOWN, Math.round(last), part + (aided ? HELPED : 0) + smoke * DYED]
  : (horn ? [smoke * DYED, horn] : (smoke ? [smoke * DYED] : [])));

export function toldOf(marks) {
  const n = marks ? marks.length : 0;
  const code = n === 3 ? marks[2] : (n > 0 ? marks[0] : 0);
  const run = n === 3;
  return {
    best: run ? marks[0] % BLOWN : -1,
    last: run ? marks[1] : -1,
    part: run ? code % HELPED : -1,
    aided: run && code % DYED >= HELPED,
    horn: run ? Math.floor(marks[0] / BLOWN) : (n === 2 ? marks[1] : 0),
    smoke: SMOKES[Math.floor(code / DYED)] ? Math.floor(code / DYED) : 0,
  };
}
