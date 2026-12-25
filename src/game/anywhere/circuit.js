/*
 * circuit.js: a lap of a map a pilot made, as the race cars ask for one.
 * Pure: the race here is driven in node as it is on the page.
 *
 * The race's own files (../gt/, ../../maps/gtring/course.js) ask a circuit
 * for its line, its edges, its ground and its walls. A map's are its own:
 * the ground and the walls are what is standing there (./world.js), so there
 * is no rail round the road, and a car that leaves it goes on over the grass.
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

import { at } from '../drift/course.js';
import { Contact, newHit } from '../drift/contact.js';
import { HIT } from '../../car/carcontact.js';

/* metres of a lap for each car on it, and for each on the grid */
const EACH = 34;
const ROW = 8.4;
const LAPS = [2, 3, 5, 8, 12, 20];
const SEEN = 14;
const ROOM = 1.45;
/* and how much of the road by the inside of a tight bend is left alone, m */
const CUT = 0.6;

function ease(v, times) {
  const n = v.length;
  let a = v;
  let b = new Float64Array(n);
  for (let q = 0; q < times; q += 1) {
    for (let i = 0; i < n; i += 1) {
      b[i] = 0.25 * a[(i + n - 1) % n] + 0.5 * a[i] + 0.25 * a[(i + 1) % n];
    }
    [a, b] = [b, a];
  }
  return a;
}

/* How many others there is room for, on the road and on the grid. */
export function rivalsOn(length, half) {
  const most = Math.min(Math.floor(length / EACH), Math.floor((length * 0.55) / ROW), half < 3.8 ? 6 : 12) - 1;
  return [1, 3, 5, 7, 9, 11].filter((n) => n <= most);
}

/* The lap from above, as the garage draws it: ../gt/plans.js PLANS. */
function planOf(road, name, turns) {
  const { n, x, z } = road;
  let x0 = Infinity;
  let x1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  for (let i = 0; i < n; i += 1) {
    x0 = Math.min(x0, x[i]);
    x1 = Math.max(x1, x[i]);
    z0 = Math.min(z0, z[i]);
    z1 = Math.max(z1, z[i]);
  }
  const k = Math.min(200 / Math.max(1, x1 - x0), 130 / Math.max(1, z1 - z0));
  const from = Math.round((road.startS / road.length) * n);
  let d = '';
  for (let q = 0; q < n; q += 2) {
    const i = (from + q) % n;
    d += `${q ? 'L' : 'M'}${((x[i] - x0) * k).toFixed(1)} ${((z[i] - z0) * k).toFixed(1)}`;
  }
  return {
    name, km: road.length / 1000, turns, w: (x1 - x0) * k, h: (z1 - z0) * k, d: `${d}Z`,
  };
}

/* Way `i` of a site (./site.js), for `pick` in ../../maps/gtring/course.js. */
export function circuitHere(site, i) {
  const C = site.course(i);
  const { ground, sides } = site;
  const n = Math.max(24, Math.round(C.length / 2));
  const step = C.length / n;
  const x = new Float64Array(n);
  const z = new Float64Array(n);
  const y = new Float64Array(n);
  const fall = new Float64Array(n);
  const p = {};
  const w = Math.min(2, C.half - 1);
  for (let q = 0; q < n; q += 1) {
    at(C, q * step, 0, p);
    x[q] = p.x;
    z[q] = p.z;
    y[q] = ground.floor(p.x, p.z);
    at(C, q * step, w, p);
    const right = ground.floor(p.x, p.z);
    at(C, q * step, -w, p);
    fall[q] = Math.max(-0.075, Math.min(0.075, (ground.floor(p.x, p.z) - right) / (2 * w)));
  }
  /* The road is as wide as it is laid, and no wider than what stands by it
   * lets a car use: through a gate, or by a post, everybody files in. Asked
   * every half metre, because a post is thin, and with a hand to spare: a
   * car turning in points its nose at the house on the corner. */
  const tight = new Float64Array(n).fill(C.half);
  for (let s = 0; s < C.length; s += 0.5) {
    at(C, s, 0, p);
    sides.at(ground.floor(p.x, p.z));
    /* and round a tight one the driver looks across the corner and the car
     * goes where they look: half a metre and more nearer the house on it than
     * the line it is on */
    let k = 0;
    for (let e = -4; e <= 4; e += 2) {
      k = Math.max(k, Math.abs(C.k[C.wrap(Math.round(s / C.ds) + e)]));
    }
    const cut = Math.min(CUT, Math.max(0, k - 0.03) * 20);
    const free = Math.min(sides.ray(p.x, p.z, -p.hz, p.hx, C.half + 1), sides.ray(p.x, p.z, p.hz, -p.hx, C.half + 1)) - 0.55 - cut;
    const q = Math.floor(s / step) % n;
    tight[q] = Math.min(tight[q], free);
  }
  let half = tight.map((v, q) => {
    let least = v;
    for (let e = -3; e <= 3; e += 1) {
      least = Math.min(least, tight[(q + e + n) % n]);
    }
    return Math.max(ROOM + 0.05, least);
  });
  half = ease(half, 3);
  const road = {
    n, length: C.length, x, z, y: ease(y, 2), half, names: [], startS: C.startS,
  };
  const contact = new Contact(sides);
  const hit = newHit();
  const usual = Math.max(2, Math.min(20, 1700 / C.length));
  const laps = LAPS.filter((q) => q <= usual * 2.6 && q >= usual * 0.35);
  const race = Boolean(C.way.race);
  const rivals = race ? rivalsOn(C.length, C.half) : [];
  return {
    id: C.id,
    name: site.name,
    way: C.part,
    road,
    bank: ease(fall, 2),
    half: C.half,
    /* what is beside it is a house and not a rail: a little further in from the
     * edge, and less of a hurry from one lock to the other */
    room: ROOM,
    swap: 12,
    care: 0.94,
    race: rivals.length > 0,
    rivals,
    laps: laps.reduce((a, b) => (Math.abs(b - usual) < Math.abs(a - usual) ? b : a)),
    lapsOf: laps,
    rolling: 10,
    /* Nothing is built beside the road: the edges are only for whoever wants
     * to stand a camera there, and a kerb is paint. */
    fit(R) {
      const none = () => new Float64Array(n);
      R.kerb = [none(), none()];
      R.trap = [none(), none()];
      R.edge = [none(), none()];
      for (let q = 0; q < n; q += 1) {
        sides.at(R.y[q]);
        R.edge[0][q] = Math.max(C.half + 0.4, sides.ray(x[q], z[q], R.hz[q], -R.hx[q], SEEN) - 0.4);
        R.edge[1][q] = Math.max(C.half + 0.4, sides.ray(x[q], z[q], -R.hz[q], R.hx[q], SEEN) - 0.4);
      }
    },
    plan(R) {
      return planOf(road, site.name, R.corners.length);
    },
    tyres: () => site.tyres().ground,
    /* for one that is over, which finds them itself (../../car/tumble.js) */
    walls: contact,
    /* A car against what stands there. How hard, m/s. */
    touch(car) {
      hit.n = 0;
      hit.v = 0;
      hit.rub = 0;
      contact.car1(car, hit);
      if (!hit.n) {
        return 0;
      }
      HIT.x = hit.x;
      HIT.y = hit.y;
      HIT.z = hit.z;
      HIT.road = hit.road;
      HIT.hard = hit.v;
      HIT.scrape = hit.rub;
      HIT.push = hit.push;
      HIT.nx = hit.nx;
      HIT.nz = hit.nz;
      return hit.v;
    },
  };
}
