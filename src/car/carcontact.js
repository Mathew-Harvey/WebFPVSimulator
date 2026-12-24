/*
 * carcontact.js: what happens when a car in a race touches something: a wall,
 * or another car. It finds every place the two touch and moves them apart;
 * what comes of it is worked out from those (./tumble.js Blows), all of them
 * together and each at its height, with the whole weight and turn of the car.
 * So a tap on the back corner turns it, one on the door leans on it, a car
 * driven square at a wall stops where it is, and nothing is played back that
 * was drawn before. Pure, allocates nothing on a step, and knows nothing of
 * any one map.
 *
 * A CAR IS A BOX seen from above, `long` by `wide` metres with its corners
 * taken off, which is close enough to a wing and a bumper that nobody can
 * see where it is not. One that is over (./tumble.js Tumble) finds its own
 * walls, place by place, and what it hit is told here the same.
 *
 *   hitWalls(car, size, walls)        walls: a function (x, z, out) that
 *     says how far inside the wall a point is: out.d metres, negative past
 *     it, the wall's way back in, out.nx out.nz, and how high it stands,
 *     out.top. Returns the hardest knock, m/s into it, or 0
 *   hitCars(a, b, size)               the same between two cars
 *
 * What either leaves in HIT is said below: for the sparks, the noise, the
 * pad's rumble and the bodywork (./dents.js).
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

import { Blows, RUB } from './tumble.js';

/* Where, y too, how fast into it and along it, m/s; the push that stopped it,
 * N s, and the way it pushed the first of the two, a unit vector; `road` that
 * it was the road that was hit, by a car that is over. And from hitWalls,
 * hit or not, how far inside them its middle is, m. */
export const HIT = {
  x: 0, y: 0, z: 0, hard: 0, scrape: 0, push: 0, nx: 0, nz: 0, road: false, mid: 0,
};

/*
 * How fast each car would have had to go square into a wall to be as bent as
 * this, m/s: the work the push did is what went into the metal, and two cars
 * have half of it each. A glance at speed is a scratch by this, and a corner
 * caught at half of it is not.
 */
export const crush = (push, hard, mass, cars = 1) => Math.sqrt(Math.max(0, push * hard) / mass / cars);

const B = new Blows();
/* The part of a side that is touched, m over the road: a sill to a shoulder,
 * or as much of that as a low wall has. */
const LOW = 0.2;
const HIGH = 0.76;
const middle = (top) => (LOW + Math.max(LOW, Math.min(HIGH, top))) / 2;

function told(hard) {
  HIT.x = B.x;
  HIT.y = B.y;
  HIT.z = B.z;
  HIT.nx = B.nx;
  HIT.nz = B.nz;
  HIT.push = B.push;
  HIT.hard = hard;
  HIT.scrape = B.rub;
  HIT.road = false;
  return hard;
}

/* What a car that is over has touched since it was last asked. */
export function hitOver(car) {
  const H = car.tumble.hit;
  if (!H.n) {
    return 0;
  }
  const hard = H.v;
  HIT.x = H.x;
  HIT.y = H.y;
  HIT.z = H.z;
  HIT.nx = H.nx;
  HIT.nz = H.nz;
  HIT.push = H.push;
  HIT.hard = hard;
  HIT.scrape = H.rub;
  HIT.road = !H.wall;
  H.n = 0;
  H.v = 0;
  H.rub = 0;
  return hard;
}

/* A car with its middle this far the other side has been over the wall, and
 * is not pulled back through it. m */
const PAST = 1;
const at = {
  d: 0, nx: 0, nz: 0, top: Infinity,
};

export function hitWalls(car, size, walls) {
  if (car.tumble && car.tumble.on) {
    return hitOver(car);
  }
  /* the middle first: most of the time the walls are nowhere near */
  const near = walls(car.x, car.z, at);
  HIT.mid = near ? at.d : 0;
  if (!near || at.d > size.long * 0.5 + 0.6 || at.d < -PAST) {
    return 0;
  }
  const L = size.long / 2;
  const W = size.wide / 2;
  let push = 0;
  let nx = 0;
  let nz = 0;
  B.begin(car);
  for (let i = 0; i < 6; i += 1) {
    /* the four corners, cut, and the middle of each side */
    const f = i < 4 ? (i < 2 ? L : -L) : 0;
    const s = (i % 2 ? 1 : -1) * (i < 4 ? W * 0.86 : W);
    const x = car.x + car.hx * f - car.hz * s;
    const z = car.z + car.hz * f + car.hx * s;
    at.top = Infinity;
    walls(x, z, at);
    if (at.d >= 0 || car.y + LOW > at.top) {
      continue;
    }
    if (-at.d > push) {
      push = -at.d;
      nx = at.nx;
      nz = at.nz;
    }
    B.at(x, car.y + middle(at.top - car.y), z, at.nx, 0, at.nz, RUB);
  }
  if (push <= 0) {
    return 0;
  }
  car.x += nx * push;
  car.z += nz * push;
  return told(B.solve());
}

/* The box's own axes, tried as walls between the two: the one they overlap
 * least along is the side that was hit. */
const AX = new Float64Array(8);
export function hitCars(a, b, size) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const far = size.long + 0.4;
  if (dx * dx + dz * dz > far * far) {
    return 0;
  }
  const L = size.long / 2;
  const W = size.wide / 2;
  AX[0] = a.hx;
  AX[1] = a.hz;
  AX[2] = -a.hz;
  AX[3] = a.hx;
  AX[4] = b.hx;
  AX[5] = b.hz;
  AX[6] = -b.hz;
  AX[7] = b.hx;
  let least = Infinity;
  let nx = 0;
  let nz = 0;
  for (let i = 0; i < 8; i += 2) {
    const ux = AX[i];
    const uz = AX[i + 1];
    const c = dx * ux + dz * uz;
    const ra = L * Math.abs(a.hx * ux + a.hz * uz) + W * Math.abs(-a.hz * ux + a.hx * uz);
    const rb = L * Math.abs(b.hx * ux + b.hz * uz) + W * Math.abs(-b.hz * ux + b.hx * uz);
    const over = ra + rb - Math.abs(c);
    if (over <= 0) {
      return 0;
    }
    if (over < least) {
      least = over;
      const s = c < 0 ? -1 : 1;
      nx = ux * s;
      nz = uz * s;
    }
  }
  /* one over the other, thrown: they are not touching */
  const up = (b.y || 0) - (a.y || 0);
  if (up > ROOF || up < -ROOF) {
    return 0;
  }
  /* where: every corner of either that is in the other, or the middle of what
   * they share when they are crossed */
  const y = (a.y || 0) + (up + LOW + HIGH) / 2;
  B.begin(a, b);
  for (let q = 0; q < 2; q += 1) {
    const c = q ? b : a;
    const o = q ? a : b;
    for (let i = 0; i < 4; i += 1) {
      const f = i < 2 ? L : -L;
      const s = i % 2 ? W : -W;
      const x = c.x + c.hx * f - c.hz * s;
      const z = c.z + c.hz * f + c.hx * s;
      const ex = x - o.x;
      const ez = z - o.z;
      if (Math.abs(ex * o.hx + ez * o.hz) < L + 0.05 && Math.abs(-ex * o.hz + ez * o.hx) < W + 0.05) {
        B.at(x, y, z, -nx, 0, -nz, RUB);
      }
    }
  }
  if (!B.n) {
    B.at((a.x + b.x) / 2, y, (a.z + b.z) / 2, -nx, 0, -nz, RUB);
  }
  /* apart, by half each */
  const half = least / 2 + 0.002;
  part(a, -nx * half, -nz * half);
  part(b, nx * half, nz * half);
  return told(B.solve());
}

/* a car's roof, m over its road */
const ROOF = 1.25;

/* Moved out of the way, on its wheels or off them. */
function part(car, x, z) {
  const T = car.tumble;
  if (T && T.on) {
    T.c[0] += x;
    T.c[2] += z;
  }
  car.x += x;
  car.z += z;
}
