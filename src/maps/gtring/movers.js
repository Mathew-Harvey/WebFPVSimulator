/*
 * movers.js: the cars a pilot chases and films at Ryusei Ring: ten of them
 * in three packs, driven by the physics module as every map's traffic is
 * (src/maps/built/traffic.js), so they are solid to a quad and every page in
 * a room sees them in the same place.
 *
 * Each runs on one of five roads laid along the racing line. A road wanders
 * from one side of the line to the other and back three times a lap, each
 * out of step with the next, so a pack swaps places all the way round and
 * no road is longer than another. They run at a pace a quad can hold, near
 * a hundred and forty on the straight: at a race's own pace nobody would
 * film more than the back of one.
 *
 * What the module is given is made with + - * / and square roots alone.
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

export const TOP = 39;
export const LATERAL = 13;
const EVERY = 2;
const ROADS = 5;
const SWING = 1.9;
export const CAR = { length: 4.62, width: 2.04, height: 1.24 };
export const NAMES = ['Ayumi', 'Bastien', 'Chie', 'Dario', 'Emi', 'Fergus', 'Goro', 'Hana', 'Ines', 'Jun'];
/* Which four makers' cars, by the order they run in. */
export const FIELD = ['tengu', 'shiden', 'raiko', 'okami', 'shiden', 'okami', 'tengu', 'raiko', 'tengu', 'shiden'];

/* A wave between -1 and 1 with round tops, one turn from 0 to 1. */
function wave(u) {
  const f = u - Math.floor(u);
  const t = f < 0.5 ? 4 * f - 1 : 3 - 4 * f;
  return t * (1.5 - 0.5 * t * t);
}

export const moversOf = perRing((R) => {
  const roads = [];
  const total = [];
  for (let q = 0; q < ROADS; q += 1) {
    const points = [];
    for (let i = 0; i < R.n; i += EVERY) {
      const most = R.half[i] - 1.35;
      let d = R.lineD[i] * 0.86 + SWING * wave((i / R.n) * 3 + q / ROADS);
      d = d > most ? most : (d < -most ? -most : d);
      points.push({
        x: R.x[i] - R.hz[i] * d, y: roadHeight(R, i, (i + 1) % R.n, 0, d), z: R.z[i] + R.hx[i] * d,
      });
    }
    let length = 0;
    for (let i = 0; i < points.length; i += 1) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      length += Math.sqrt((b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y) + (b.z - a.z) * (b.z - a.z));
    }
    total.push(length);
    roads.push({
      index: q, points, closed: true, element: `${R.id}-line-${q}`, lane: 0, reverse: false, length, modulePoints: points.length, line: null,
    });
  }
  /* four, three and three, nose to tail, a third of a lap between packs,
   * the first of them coming down the straight when the map opens */
  const vehicles = [];
  const riders = [];
  const packs = [[R.startS - 60, 4], [R.startS + R.length * 0.36, 3], [R.startS + R.length * 0.7, 3]];
  let k = 0;
  packs.forEach(([s, n], g) => {
    for (let i = 0; i < n; i += 1) {
      const road = (g + i * 2) % ROADS;
      const at = (s - i * 9.5) / R.length;
      const element = `${R.id}-car-${k}`;
      vehicles.push({
        slot: k,
        road,
        offset: (at - Math.floor(at)) * total[road],
        topSpeed: TOP,
        lateral: LATERAL,
        drift: 0,
        length: CAR.length,
        width: CAR.width,
        height: CAR.height,
        clearance: 0,
        kind: 'train',
        style: 'gt',
        variant: 1 + k,
        seed: k + 1,
        element,
        name: NAMES[k],
      });
      riders.push({
        slot: k, group: g, number: k + 1, name: NAMES[k], car: FIELD[k], livery: k, element,
      });
      k += 1;
    }
  });
  const traffic = {
    roads, vehicles, problems: [], drawn: [], field: null,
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
