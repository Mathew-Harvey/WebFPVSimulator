/*
 * contact.js: a drift car against the map's walls, and against another car.
 * Pure: no Three.js, no DOM, nothing allocated on a step.
 *
 * A car here is its body's box on the ground. Against a wall (./course.js
 * Walls) each corner, and the middle of each side, is held on the side of it
 * the car's own middle is on, so a car thrown at a barrier at speed is
 * stopped by it and never comes out behind it, and a wall's end is held out
 * of the box, so a post is a post. Against a car it is the same with the
 * other's box.
 *
 * What the hit does is all the hit's own (Blows, ../../car/tumble.js): every
 * place touched is answered together, at the height it is touched at, with
 * the car's whole weight and turn. So a tail that taps the wall swings the
 * nose, one driven square at it stops, a rub scrubs speed off, and a rail
 * lower than the car's middle trips it. A car that has gone over (Tumble) is
 * held by the same walls, place by place, up to as high as they stand.
 *
 * What was touched, and how hard, is left in `hit`: { n, x, y, z, nx, nz, v,
 * rub, push }, the hardest of this step, for the sparks, the sound, the score
 * and the dents. `push` is N s.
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

import { Blows, RUB, Tumble } from '../../car/tumble.js';

/* what a wheel rolls over, m: KERB in ../anywhere/world.js */
const OVER = 0.22;
/* The part of a car's side that meets a wall, m over the road: sill to
 * shoulder. A wall lower than that is met by as much of it as there is. */
const LOW = 0.2;
const HIGH = 0.76;
/* how much of what one is inside the other is put right in a step */
const OUT = 0.7;
const clamp = (x, a, b) => (x < a ? a : (x > b ? b : x));

export const newHit = () => ({
  n: 0, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, v: 0, rub: 0, push: 0, car: false, road: false,
});

/* The points of the box that are asked about, in halves of it. */
const PX = [1, 1, -1, -1, 1, -1, 0, 0];
const PY = [1, -1, 1, -1, 0, 0, 1, -1];

const B = new Blows();

/* What a step's touches came to, for whoever asks. `way` is which of two cars
 * it is told to: the push on the one is the other's turned round. */
function tell(hit, way = 1) {
  hit.n += B.n;
  hit.rub = Math.max(hit.rub, B.rub);
  if (B.hard >= hit.v) {
    hit.v = B.hard;
    hit.x = B.x;
    hit.y = B.y;
    hit.z = B.z;
    hit.nx = B.nx * way;
    hit.ny = B.ny * way;
    hit.nz = B.nz * way;
    hit.push = B.push;
    hit.road = false;
    hit.car = false;
  }
}

/* A car given its outside: what it touches is answered here, and it may go
 * over. */
export function bodied(car, walls) {
  const c = new Contact(walls);
  car.tumble = new Tumble(car, c);
  return c;
}

export class Contact {
  constructor(walls) {
    this.walls = walls;
    this.car = null;
    this.hit = null;
    this.one = (i) => this.wall(i);
    this.outX = 0;
    this.outZ = 0;
    this.x = 0;
    this.z = 0;
    this.see = null;
    this.each = (i) => {
      const W = this.walls;
      const D = W.d;
      const o = i * 6;
      this.see(D[o], D[o + 1], D[o + 2], D[o + 3], D[o + 4], W.lo ? W.lo[i] : -Infinity, W.top(i), W.inner ? W.inner(i, this.x, this.z) : false);
    };
  }

  /* A car, which carries spec.length and spec.width, against every wall. */
  car1(car, hit) {
    this.car = car;
    this.hit = hit;
    const T = car.tumble;
    if (T && T.on) {
      /* it meets them itself, every step (near, below): what came of it */
      const H = T.hit;
      if (H.n) {
        hit.n += H.n;
        hit.rub = Math.max(hit.rub, H.rub);
        if (H.v >= hit.v) {
          hit.v = H.v;
          hit.x = H.x;
          hit.y = H.y;
          hit.z = H.z;
          hit.nx = H.nx;
          hit.ny = H.ny;
          hit.nz = H.nz;
          hit.push = H.push;
          hit.road = !H.wall;
          hit.car = false;
        }
        H.n = 0;
        H.v = 0;
        H.rub = 0;
      }
      return;
    }
    if (this.walls && this.walls.size) {
      if (this.walls.at) {
        /* a map with more than one level (../anywhere/world.js) */
        this.walls.at(car.y, 1.3, car.x, car.z);
      }
      this.outX = 0;
      this.outZ = 0;
      B.begin(car);
      this.walls.each(car.x, car.z, this.one);
      if (B.n) {
        car.x += this.outX;
        car.z += this.outZ;
        B.solve();
        tell(hit);
      }
    }
  }

  /* The walls by a place, for a car that is over. */
  near(x, z, visit, y = 0) {
    const { walls } = this;
    if (!walls || !walls.size) {
      return;
    }
    if (walls.at) {
      walls.at(y, 1.3);
    }
    this.x = x;
    this.z = z;
    this.see = visit;
    walls.each(x, z, this.each);
  }

  /* The car touched at (px, pz), `deep` m inside, by a wall up to `top`. */
  touch(px, pz, nx, nz, deep, top) {
    const { car } = this;
    const y = car.y + (LOW + Math.max(LOW, Math.min(HIGH, top - car.y))) / 2;
    B.at(px, y, pz, nx, 0, nz, RUB);
    /* out as far as the deepest of them asks, each way */
    const x = nx * deep * OUT;
    const z = nz * deep * OUT;
    this.outX = x > 0 ? Math.max(this.outX, x) : Math.min(this.outX, x);
    this.outZ = z > 0 ? Math.max(this.outZ, z) : Math.min(this.outZ, z);
  }

  wall(i) {
    const D = this.walls.d;
    const o = i * 6;
    const { car } = this;
    const ax = D[o];
    const az = D[o + 1];
    const ex = D[o + 2] - ax;
    const ez = D[o + 3] - az;
    const r = D[o + 4];
    /* on a map with levels a part of the car that is over the top of a thing
     * does not touch its side */
    const { hi, gentle } = this.walls;
    const top = hi ? hi[i] - OVER : 0;
    const L = Math.sqrt(ex * ex + ez * ez);
    const hl = car.spec.length / 2;
    const hw = car.spec.width / 2;
    if (L > 0.01) {
      const ux = ex / L;
      const uz = ez / L;
      /* the side the middle of the car is on */
      const off = -(car.x - ax) * uz + (car.z - az) * ux;
      const side = off < 0 ? -1 : 1;
      if (off * side > hl + hw + r) {
        return;
      }
      const nx = -uz * side;
      const nz = ux * side;
      for (let q = 0; q < 8; q += 1) {
        if (hi && car.y + car.pitch * PX[q] * hl - car.roll * PY[q] * hw > top) {
          continue;
        }
        const px = car.x + car.hx * PX[q] * hl - car.hz * PY[q] * hw;
        const pz = car.z + car.hz * PX[q] * hl + car.hx * PY[q] * hw;
        const along = (px - ax) * ux + (pz - az) * uz;
        if (along < 0 || along > L) {
          continue;
        }
        const deep = r - ((px - ax) * nx + (pz - az) * nz);
        if (deep > 0 && deep < 1.6) {
          this.touch(px, pz, nx, nz, hi && deep > gentle ? gentle : deep, this.walls.top(i));
        }
      }
    }
    for (let q = 0; q < (L > 0.01 ? 2 : 1); q += 1) {
      const wx = ax + ex * q - car.x;
      const wz = az + ez * q - car.z;
      const f = wx * car.hx + wz * car.hz;
      const s = -wx * car.hz + wz * car.hx;
      const df = hl + r - Math.abs(f);
      const ds = hw + r - Math.abs(s);
      if (df <= 0 || ds <= 0 || (hi && car.y + car.pitch * f - car.roll * s > top)) {
        continue;
      }
      /* out by the nearer face */
      let nx;
      let nz;
      let deep;
      if (df < ds) {
        const g = f > 0 ? -1 : 1;
        nx = car.hx * g;
        nz = car.hz * g;
        deep = df;
      } else {
        const g = s > 0 ? -1 : 1;
        nx = -car.hz * g;
        nz = car.hx * g;
        deep = ds;
      }
      this.touch(car.x + wx, car.z + wz, nx, nz, hi && deep > gentle ? gentle : deep, this.walls.top(i));
    }
  }
}

/* The ways two boxes may be apart: each one's ahead and each one's side. */
const AX = new Float64Array(8);
/* a car's roof, m over its road, with nothing of another car over it */
const ROOF = 1.25;

/*
 * Two cars. `b` may be one this page does not drive (a friend's, or a car of
 * the map's own): { x, z, hx, hz, vx, vz, yawRate, spec }, with no push, and
 * then only `a` gives. Returns true when they touched.
 *
 * The side that was hit is the one they overlap least along, and it is the
 * same for both of them, so neither is told a way the other was not.
 */
export function carToCar(a, b, hit, hitB = null) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const al = a.spec.length / 2;
  const aw = a.spec.width / 2;
  const bl = b.spec.length / 2;
  const bw = b.spec.width / 2;
  const far = al + bl + 1;
  if (dx * dx + dz * dz > far * far) {
    return false;
  }
  const up = (b.y === undefined || a.y === undefined) ? 0 : b.y - a.y;
  if (up > ROOF || up < -ROOF) {
    return false;
  }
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
    const over = al * Math.abs(a.hx * ux + a.hz * uz) + aw * Math.abs(-a.hz * ux + a.hx * uz)
      + bl * Math.abs(b.hx * ux + b.hz * uz) + bw * Math.abs(-b.hz * ux + b.hx * uz) - Math.abs(c);
    if (over <= 0) {
      return false;
    }
    if (over < least) {
      least = over;
      /* out of b is the way for a */
      const s = c > 0 ? -1 : 1;
      nx = ux * s;
      nz = uz * s;
    }
  }
  const both = Boolean(b.push);
  const y = (a.y || 0) + (up + LOW + HIGH) / 2;
  B.begin(a, b);
  for (let way = 0; way < 2; way += 1) {
    const P = way ? b : a;
    const Q = way ? a : b;
    const hl = P.spec.length / 2;
    const hw = P.spec.width / 2;
    const ql = Q.spec.length / 2 + 0.01;
    const qw = Q.spec.width / 2 + 0.01;
    for (let q = 0; q < 8; q += 1) {
      const px = P.x + P.hx * PX[q] * hl - P.hz * PY[q] * hw;
      const pz = P.z + P.hz * PX[q] * hl + P.hx * PY[q] * hw;
      const f = (px - Q.x) * Q.hx + (pz - Q.z) * Q.hz;
      const s = -(px - Q.x) * Q.hz + (pz - Q.z) * Q.hx;
      if (f < ql && f > -ql && s < qw && s > -qw) {
        B.at(px, y, pz, nx, 0, nz, RUB);
      }
    }
  }
  if (!B.n) {
    /* crossed, with no corner of either in the other */
    B.at((a.x + b.x) / 2, y, (a.z + b.z) / 2, nx, 0, nz, RUB);
  }
  const share = clamp(least * OUT, 0, 0.5) * (both ? 0.5 : 1);
  part(a, nx * share, nz * share);
  if (both) {
    part(b, -nx * share, -nz * share);
  }
  B.solve();
  const was = hit.v;
  tell(hit);
  if (hit.v > was) {
    hit.car = true;
  }
  if (hitB) {
    tell(hitB, -1);
  }
  return true;
}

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
