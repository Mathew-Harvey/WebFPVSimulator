/*
 * contact.js: a drift car against the map's walls, and against another car.
 * Pure: no Three.js, no DOM, nothing allocated on a step.
 *
 * A car here is its body's box on the ground. Against a wall (./course.js
 * Walls) each corner, and the middle of each side, is held on the side of it
 * the car's own middle is on, so a car thrown at a barrier at speed is
 * stopped by it and never comes out behind it, and a wall's end is held out
 * of the box, so a post is a post. Against a car it is the same with the
 * other's box. What is given back is an impulse at the point touched
 * (CarModel.push), so a tail that taps the wall in a slide swings the nose,
 * as it should, and a rub scrubs speed off along the wall.
 *
 * What was touched, and how hard, is left in `hit`: { n, x, z, nx, nz, v,
 * rub }, the hardest of this step, for the sparks, the sound and the score.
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

const BOUNCE = 0.12;
const RUB = 0.22;
/* what a wheel rolls over, m: KERB in ../anywhere/world.js */
const OVER = 0.22;
const clamp = (x, a, b) => (x < a ? a : (x > b ? b : x));

export const newHit = () => ({
  n: 0, x: 0, z: 0, nx: 0, nz: 0, v: 0, rub: 0,
});

/* The points of the box that are asked about, in halves of it. */
const PX = [1, 1, -1, -1, 1, -1, 0, 0];
const PY = [1, -1, 1, -1, 0, 0, 1, -1];

/* A wall turns the car this much of what it would: the whole of it spins a
 * car round for a brush of the back bumper, and that is a slide thrown away. */
const WALL_ARM = 0.45;

/* One touch at (px, pz), the way out (nx, nz), `deep` m of it, against
 * something that moves at (ox, oz) there. Returns the closing speed. */
function touch(car, px, pz, nx, nz, deep, ox, oz, share, hit, soft, arm = 1) {
  const rx = (px - car.x) * arm;
  const rz = (pz - car.z) * arm;
  /* the point's own speed: the body turning right moves its nose right */
  const w = car.yawRate;
  const vx = car.vx - rz * w - ox;
  const vz = car.vz + rx * w - oz;
  const vn = vx * nx + vz * nz;
  car.x += nx * deep * share;
  car.z += nz * deep * share;
  const vt = -vx * nz + vz * nx;
  if (vn < 0) {
    const m = car.spec.mass;
    const I = car.spec.inertia;
    const cn = rx * nz - rz * nx;
    const j = (-(1 + BOUNCE) * vn) / (1 / m + (cn * cn) / I + soft);
    const ct = rx * nx + rz * nz;
    const kt = 1 / m + (ct * ct) / I;
    const jt = clamp(-vt / kt, -RUB * j, RUB * j);
    car.push(nx * j - nz * jt, nz * j + nx * jt, car.x + rx, car.z + rz);
  }
  hit.n += 1;
  const s = vn < 0 ? -vn : 0;
  hit.rub = Math.max(hit.rub, Math.abs(vt));
  if (s >= hit.v) {
    hit.v = s;
    hit.x = px;
    hit.z = pz;
    hit.nx = nx;
    hit.nz = nz;
  }
  return s;
}

export class Contact {
  constructor(walls) {
    this.walls = walls;
    this.car = null;
    this.hit = null;
    this.one = (i) => this.wall(i);
  }

  /* A car, which carries spec.length and spec.width, against every wall. */
  car1(car, hit) {
    this.car = car;
    this.hit = hit;
    if (this.walls && this.walls.size) {
      if (this.walls.at) {
        /* a map with more than one level (../anywhere/world.js) */
        this.walls.at(car.y, 1.3, car.x, car.z);
      }
      this.walls.each(car.x, car.z, this.one);
    }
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
          touch(car, px, pz, nx, nz, hi && deep > gentle ? gentle : deep, 0, 0, 0.7, this.hit, 0, WALL_ARM);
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
      touch(car, car.x + wx, car.z + wz, nx, nz, hi && deep > gentle ? gentle : deep, 0, 0, 0.7, this.hit, 0, WALL_ARM);
    }
  }
}

function gives(car, px, pz, nx, nz) {
  const cn = (px - car.x) * nz - (pz - car.z) * nx;
  return 1 / car.spec.mass + (cn * cn) / car.spec.inertia;
}

/*
 * Two cars. `b` may be one this page does not drive (a friend's, or a car of
 * the map's own): { x, z, hx, hz, vx, vz, yawRate, spec }, with no push, and
 * then only `a` gives. Returns true when they touched.
 */
export function carToCar(a, b, hit, hitB = null) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const far = a.spec.length + b.spec.length;
  if (dx * dx + dz * dz > far * far * 0.3) {
    return false;
  }
  let any = false;
  for (let way = 0; way < 2; way += 1) {
    const P = way ? b : a;
    const Q = way ? a : b;
    const hl = P.spec.length / 2;
    const hw = P.spec.width / 2;
    const ql = Q.spec.length / 2;
    const qw = Q.spec.width / 2;
    for (let q = 0; q < 8; q += 1) {
      const px = P.x + P.hx * PX[q] * hl - P.hz * PY[q] * hw;
      const pz = P.z + P.hz * PX[q] * hl + P.hx * PY[q] * hw;
      const f = (px - Q.x) * Q.hx + (pz - Q.z) * Q.hz;
      const s = -(px - Q.x) * Q.hz + (pz - Q.z) * Q.hx;
      const df = ql - Math.abs(f);
      const ds = qw - Math.abs(s);
      if (df <= 0 || ds <= 0) {
        continue;
      }
      any = true;
      const h0 = hit.v;
      let nx;
      let nz;
      const deep = Math.min(df, ds);
      if (df < ds) {
        const g = f > 0 ? 1 : -1;
        nx = Q.hx * g;
        nz = Q.hz * g;
      } else {
        const g = s > 0 ? 1 : -1;
        nx = -Q.hz * g;
        nz = Q.hx * g;
      }
      /* out of Q is the way for P; the other way for Q */
      const both = Boolean(P.push && Q.push);
      const w = Q.yawRate || 0;
      const ox = Q.vx - (pz - Q.z) * w;
      const oz = Q.vz + (px - Q.x) * w;
      const pw = P.yawRate || 0;
      const ix = P.vx - (pz - P.z) * pw;
      const iz = P.vz + (px - P.x) * pw;
      const share = both ? 0.4 : 0.8;
      /* how easily each gives at that point: both sides of the push are
       * worked out from the two together, so what one gets the other loses */
      const sA = both ? gives(P, px, pz, nx, nz) : 0;
      const sB = both ? gives(Q, px, pz, nx, nz) : 0;
      if (P.push) {
        touch(P, px, pz, nx, nz, deep, ox, oz, share, P === a ? hit : (hitB || hit), both ? sB : 0);
      }
      if (Q.push) {
        touch(Q, px, pz, -nx, -nz, deep, ix, iz, share, Q === a ? hit : (hitB || hit), both ? sA : 0);
      }
      if (hit.v > h0) {
        hit.car = true;
      }
    }
  }
  return any;
}
