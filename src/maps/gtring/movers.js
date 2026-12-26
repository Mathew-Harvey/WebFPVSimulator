/*
 * movers.js: the cars a pilot chases and films at a GT circuit: ten of them in
 * three packs, and what a page needs to know of each: its number, its driver,
 * whose car it is, and the road under it.
 *
 * Where they are is a race that was run (scripts/gt-film.js) and is played by
 * the clock (./filmed.js), so they are solid to a quad and to one another, and
 * every page in a room sees them in the same place.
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

import { perRing, roadHeight, nearest } from './course.js';

export const CAR = { length: 4.62, width: 2.04, height: 1.24 };
export const NAMES = ['Ayumi', 'Bastien', 'Chie', 'Dario', 'Emi', 'Fergus', 'Goro', 'Hana', 'Ines', 'Jun'];
/* Which four makers' cars, by the order they run in. */
export const FIELD = ['tengu', 'shiden', 'raiko', 'okami', 'shiden', 'okami', 'tengu', 'raiko', 'tengu', 'shiden'];

/* The packs they run in: how far round from the start, of a lap, and how many. */
export const PACKS = [[0, 4], [0.36, 3], [0.7, 3]];

export const moversOf = perRing((R) => {
  const riders = [];
  PACKS.forEach(([, n], g) => {
    for (let i = 0; i < n; i += 1) {
      const k = riders.length;
      riders.push({
        slot: k, group: g, number: k + 1, name: NAMES[k], car: FIELD[k], livery: k, element: `${R.id}-car-${k}`,
      });
    }
  });
  /* no road and no car of the physics module's own */
  const traffic = {
    roads: [], vehicles: [], problems: [], drawn: [], field: null,
  };

  /* The road's own height and tilt under a mover: { y, s, d } and which
   * way up is, kept by slot so the next look starts where the last ended. */
  const hints = riders.map(() => ({ s: 0, d: 0, i: 0, j: 0, t: 0, at: -1, x: 0, z: 0 }));
  function under(slot, x, z, out) {
    const h = hints[slot];
    /* one that has jumped (put away while somebody raced, then back) is looked
     * for afresh, as ./sliders.js does: from where it was the search finds the
     * nearest of the road it knew, and the car stands at that road's height */
    const far = Math.abs(x - h.x) + Math.abs(z - h.z) > 30;
    h.x = x;
    h.z = z;
    if ((far || !nearest(x, z, h.at, h)) && !nearest(x, z, -1, h)) {
      out.y = 0;
      out.nx = 0;
      out.ny = 1;
      out.nz = 0;
      return out;
    }
    out.y = roadHeight(R, h.i, h.j, h.t, h.d);
    out.s = h.s;
    out.d = h.d;
    const g = (R.y[h.j] - R.y[h.i]) / R.step;
    const b = R.bank[h.i];
    const hx = R.hx[h.i];
    const hz = R.hz[h.i];
    const nx = -g * hx - b * hz;
    const nz = -g * hz + b * hx;
    const l = 1 / Math.sqrt(1 + nx * nx + nz * nz);
    out.nx = nx * l;
    out.ny = l;
    out.nz = nz * l;
    return out;
  }
  return { traffic, riders, under, R };
});
