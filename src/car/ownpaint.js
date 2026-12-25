/*
 * WHAT A PAINT OF A PLAYER'S OWN IS SAID IN: the colours there are, the ways
 * of laying one over another, the number, and the three marks a friend is told
 * it by. How it is drawn is ./paintshop.js.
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

export const COLOURS = [
  ['Red', 0xd9342b], ['Orange', 0xf0682a], ['Yellow', 0xf6c324], ['Lime', 0x9bcf3f], ['Green', 0x1f7a52], ['Teal', 0x18a7b8], ['Sky blue', 0x6cc3ea],
  ['Blue', 0x2467c4], ['Navy', 0x22305c], ['Purple', 0x6c4bb4], ['Pink', 0xf08fae], ['White', 0xf1f1ee], ['Grey', 0x7b8290], ['Black', 0x24212e],
].map(([name, hue]) => ({ name, hue }));

export const PATTERNS = ['Stripes', 'Torn', 'Bolt', 'Flames', 'Slant', 'Sunburst', 'Plain'];
export const NUMBERS = 99;

/* What tells one of them from another. */
export const markOf = (livery, own, num) => [livery, ...(livery > 2 ? [own.a, own.b, own.style] : []), num].join('.');

/* One of them in three marks, none over a hundred, which is what the board
 * hands on between friends (../game/gt/tell.js), and out of them again: null
 * for three that are none. */
const [NC, NS] = [COLOURS.length, PATTERNS.length];
export function saidPaint(livery, own) {
  if (livery < 3 && !own.num) {
    return [];
  }
  const v = ((((own.a * NC) + own.b) * NS + own.style) * (NUMBERS + 1) + own.num) * 4 + livery;
  return [v % 101, Math.floor(v / 101) % 101, Math.floor(v / 10201)];
}
export function heardPaint(marks) {
  let v = marks[0] + marks[1] * 101 + marks[2] * 10201;
  const next = (n) => {
    const q = v % n;
    v = Math.floor(v / n);
    return q;
  };
  const [livery, num, style, b, a] = [next(4), next(NUMBERS + 1), next(NS), next(NC), next(NC)];
  return v ? null : { livery, own: { a, b, style, num } };
}

/* The next number up or down that is not one of `taken`. */
export function nextNumber(num, d, taken) {
  let to = num;
  do {
    to = ((to - 1 + Math.sign(d) + NUMBERS) % NUMBERS) + 1;
  } while (taken.has(to));
  return to;
}
