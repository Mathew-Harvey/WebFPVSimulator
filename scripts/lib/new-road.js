/*
 * new-road.js: a road nobody has driven, laid by dice and the same every time
 * for a number: five to ten bends round a loop of three hundred metres to
 * eight, some of them tighter than anybody would draw, as a pilot's own are.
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

import { courseOf } from '../../src/game/drift/course.js';

export function newRoad(n) {
  let r = 7919 * (n + 3);
  const dice = () => {
    r = (r * 16807) % 2147483647;
    return r / 2147483647;
  };
  for (let i = 0; i < 5; i += 1) {
    dice();
  }
  const N = 5 + Math.floor(dice() * 6);
  const size = 55 + dice() * 70;
  const P = [];
  for (let i = 0; i < N; i += 1) {
    const a = ((i + (dice() - 0.5) * 0.7) / N) * 2 * Math.PI;
    const R = size * (0.5 + dice() * 0.9);
    P.push([Math.cos(a) * R, Math.sin(a) * R * (0.6 + 0.4 * dice())]);
  }
  /* a curve through them, as the builder draws one */
  const on = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  const pts = [];
  for (let i = 0; i < N; i += 1) {
    const [a, b, c, d] = [0, 1, 2, 3].map((k) => P[(i + k - 1 + N) % N]);
    for (let k = 0; k < 20; k += 1) {
      pts.push({ x: on(a[0], b[0], c[0], d[0], k / 20), z: on(a[1], b[1], c[1], d[1], k / 20) });
    }
  }
  return courseOf(pts, {
    id: `new${n}`, name: `new road ${n}`, closed: true, half: 4.5 + dice() * 2.5,
  });
}
