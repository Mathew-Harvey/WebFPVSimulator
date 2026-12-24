/*
 * WebFPVSimulator: a car from underneath.
 *
 * Nobody sees it until the car is over (./tumble.js), so it is built the first
 * time one goes over and drawn only while it is: the shell has a plain dark
 * floor, and this hangs under that. A road car's is a sump, a gearbox, a shaft
 * to the back axle, its pipe and its arms; a race car's is one flat floor with
 * a plank down it. Everything stands on a patch of ink a little bigger than it
 * is, which is its outline.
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

import { Skin } from './body.js';

/* m: how far under the floor the ink lies, and how wide of what is on it */
const INK = 0.004;
const EDGE = 0.018;
/* a floor lower than this is a race car's */
const RACE = 0.12;

export function buildBelly(B) {
  const S = new Skin();
  const { floor: y, axleF: f, axleR: r, nose, tail } = B;
  /* over the floor from x0 to x1 and z0 to z1, standing `deep` out of it */
  const slab = (paint, x0, x1, z0, z1, deep, ink = true) => {
    if (ink) {
      S.quad('ink', [x0 - EDGE, y - INK, z0 - EDGE], [x1 + EDGE, y - INK, z0 - EDGE], [x1 + EDGE, y - INK, z1 + EDGE], [x0 - EDGE, y - INK, z1 + EDGE]);
    }
    S.box(paint, [x0, y - deep, z0], [x1, y + 0.02, z1]);
  };
  const pair = (paint, x0, x1, z0, z1, deep) => {
    slab(paint, x0, x1, z0, z1, deep);
    slab(paint, x0, x1, -z1, -z0, deep);
  };
  if (y < RACE) {
    slab('tan', r + 0.5, f + 0.35, -0.15, 0.15, 0.012);
    pair('carbon', r + 0.42, f - 0.5, 0.24, 0.7, 0.007);
    for (let k = -2; k <= 2; k += 1) {
      slab('trim', tail + 0.12, r + 0.3, k * 0.24 - 0.012, k * 0.24 + 0.012, 0.05);
    }
    return S.geometry();
  }
  /* the rails, and what goes across between them */
  pair('trim', r + 0.45, f - 0.45, 0.5, 0.58, 0.022);
  slab('trim', f - 0.1, f + 0.02, -0.5, 0.5, 0.03);
  slab('trim', r - 0.05, r + 0.06, -0.5, 0.5, 0.03);
  slab('trim', -0.06, 0.06, -0.48, 0.48, 0.016);
  /* engine, gearbox, shaft, back axle */
  slab('metal', f - 0.42, f + 0.2, -0.17, 0.17, 0.055);
  slab('steel', f - 1.0, f - 0.44, -0.12, 0.12, 0.045);
  slab('carbon', r + 0.24, f - 1.02, -0.1, 0.1, 0.006);
  S.tube('steel', [f - 1.0, y - 0.02, 0], [r + 0.2, y - 0.02, 0], 0.034, 8);
  slab('metal', r - 0.15, r + 0.2, -0.14, 0.14, 0.06);
  /* the arms */
  for (const x of [f, r]) {
    for (const s of [1, -1]) {
      for (const d of [-0.17, 0.13]) {
        S.tube('ink', [x + d, y + 0.004, s * 0.2], [x, y + 0.014, s * 0.7], 0.04, 6);
        S.tube('steel', [x + d, y - 0.018, s * 0.2], [x, y - 0.008, s * 0.7], 0.024, 6);
      }
    }
  }
  /* the pipe, out the side it comes out at the back */
  const s = Math.sign(B.pipe ? B.pipe[1] : 1) || 1;
  const z = s * 0.29;
  slab('ink', r + 0.4, f - 0.5, z - 0.05, z + 0.05, 0.006, false);
  S.tube('steel', [f - 0.5, y - 0.03, z], [r + 0.4, y - 0.03, z], 0.032, 8);
  slab('metal', -0.45, 0.1, z - 0.085, z + 0.085, 0.06);
  if (B.pipe && Math.abs(B.pipe[1]) < 0.7) {
    S.tube('steel', [r + 0.4, y - 0.03, z], [r - 0.3, y - 0.03, B.pipe[1]], 0.032, 8);
    slab('metal', tail + 0.2, r - 0.3, B.pipe[1] - 0.12, B.pipe[1] + 0.12, 0.05);
  }
  /* A car with its back open round the tyres has a floor that stops short of
   * its tail, a hand lower than it: from under, the hole goes right through.
   * Shut across the middle, and with a tray behind each tyre. */
  if (B.open) {
    const up = B.sill[0][1] + 0.03;
    const { z: w } = B.open;
    S.box('dark', [tail - 0.05, y, -w], [tail + 0.06, up, w]);
    for (const side of [1, -1]) {
      const a = side * (w - 0.05);
      const b = side * (B.half[0][1] - 0.03);
      S.box('dark', [tail + 0.02, up - 0.02, Math.min(a, b)], [r - B.archR - 0.05, up, Math.max(a, b)]);
    }
  }
  /* and under the nose, a sheet with holes to cool it by */
  slab('steel', f + 0.28, Math.min(nose - 0.16, f + 0.72), -0.42, 0.42, 0.014);
  for (let k = -2; k <= 2; k += 1) {
    slab('ink', f + 0.36, Math.min(nose - 0.26, f + 0.6), k * 0.15 - 0.035, k * 0.15 + 0.035, 0.016, false);
  }
  return S.geometry();
}
