/*
 * carcontact.js: what happens when a car touches something: a wall, or
 * another car. It moves the two apart and hands each the impulse of it
 * through push() (./carmodel.js), so a tap on the back corner turns a car
 * and one on the door leans on it, as they do. Pure, allocates nothing on a
 * step, and knows nothing of any one map.
 *
 * A CAR IS A BOX seen from above, `long` by `wide` metres with its corners
 * taken off, which is close enough to a wing and a bumper that nobody can
 * see where it is not.
 *
 *   hitWalls(car, size, walls, out)   walls: a function (x, z, out) that
 *     says how far inside the wall a point is: out.d metres, negative past
 *     it, and the wall's way back in, out.nx out.nz. Returns the hardest
 *     knock, m/s into it, or 0
 *   hitCars(a, b, size)               the same between two cars
 *
 * `out`, and what hitCars leaves in HIT, is { x, z, hard, scrape }: where,
 * how hard, and how fast one slid along the other, for the sparks, the
 * noise and the pad's rumble.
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

/* Where, how fast into it and along it, m/s; and the push that stopped it, N s,
 * and the way it pushed the first of the two, a unit vector. What a hit does to
 * the bodywork is worked from those (`crush`), and is for the eye only. */
export const HIT = {
  x: 0, z: 0, hard: 0, scrape: 0, push: 0, nx: 0, nz: 0,
};

/*
 * How fast each car would have had to go square into a wall to be as bent as
 * this, m/s: the work the push did is what went into the metal, and two cars
 * have half of it each. A glance at speed is a scratch by this, and a corner
 * caught at half of it is not.
 */
export const crush = (push, hard, mass, cars = 1) => Math.sqrt(Math.max(0, push * hard) / mass / cars);

/* Bodywork gives: this much of the speed into a wall comes back out. */
const BOUNCE_WALL = 0.16;
const BOUNCE_CAR = 0.12;
/* And this is how it drags along one, a share of the push. */
const RUB_WALL = 0.16;
const RUB_CAR = 0.12;

/* The impulse that stops point (px, pz) of `car` going into (nx, nz), with
 * a share of it back, and the drag across it. Returns the speed into it. */
function answer(car, px, pz, nx, nz, bounce, rub) {
  const m = car.spec.mass;
  const I = car.spec.inertia;
  const rx = px - car.x;
  const rz = pz - car.z;
  /* the point's own speed: the yaw is right positive, x east z south, so
   * a turn to the right carries a point ahead toward the right */
  const w = car.yawRate;
  const vx = car.vx - w * rz;
  const vz = car.vz + w * rx;
  const vn = vx * nx + vz * nz;
  if (vn >= 0) {
    return 0;
  }
  const rn = rx * nz - rz * nx;
  const j = (-(1 + bounce) * vn) / (1 / m + (rn * rn) / I);
  car.push(nx * j, nz * j, px, pz);
  const tx = -nz;
  const tz = nx;
  const vt = vx * tx + vz * tz;
  const rt = rx * tz - rz * tx;
  const most = Math.abs(vt) / (1 / m + (rt * rt) / I);
  const f = Math.min(most, rub * j) * (vt > 0 ? -1 : 1);
  car.push(tx * f, tz * f, px, pz);
  HIT.x = px;
  HIT.z = pz;
  HIT.hard = -vn;
  HIT.scrape = Math.abs(vt);
  HIT.push = j;
  return -vn;
}

const at = { d: 0, nx: 0, nz: 0 };

export function hitWalls(car, size, walls) {
  /* the middle first: most of the time the walls are nowhere near */
  if (!walls(car.x, car.z, at) || at.d > size.long * 0.5 + 0.6) {
    return 0;
  }
  let hard = 0;
  /* where it was pushed, by how much of the push was there */
  let all = 0;
  let mx = 0;
  let mz = 0;
  let ax = 0;
  let az = 0;
  let rub = 0;
  const L = size.long / 2;
  const W = size.wide / 2;
  let push = 0;
  let nx = 0;
  let nz = 0;
  for (let i = 0; i < 6; i += 1) {
    /* the four corners, cut, and the middle of each side */
    const f = i < 4 ? (i < 2 ? L : -L) : 0;
    const s = (i % 2 ? 1 : -1) * (i < 4 ? W * 0.86 : W);
    const x = car.x + car.hx * f - car.hz * s;
    const z = car.z + car.hz * f + car.hx * s;
    walls(x, z, at);
    if (at.d >= 0) {
      continue;
    }
    if (-at.d > push) {
      push = -at.d;
      nx = at.nx;
      nz = at.nz;
    }
    const h = answer(car, x, z, at.nx, at.nz, BOUNCE_WALL, RUB_WALL);
    hard = Math.max(hard, h);
    if (h > 0) {
      const p = HIT.push;
      all += p;
      mx += HIT.x * p;
      mz += HIT.z * p;
      ax += at.nx * p;
      az += at.nz * p;
      rub = Math.max(rub, HIT.scrape);
    }
  }
  if (all > 0) {
    const l = Math.sqrt(ax * ax + az * az) || 1;
    HIT.x = mx / all;
    HIT.z = mz / all;
    HIT.nx = ax / l;
    HIT.nz = az / l;
    HIT.push = all;
    HIT.hard = hard;
    HIT.scrape = rub;
  }
  if (push > 0) {
    car.x += nx * push;
    car.z += nz * push;
  }
  return hard;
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
  /* where: the corner of either that is furthest into the other, or the
   * middle of what they share when they are side to side */
  let px = 0;
  let pz = 0;
  let n = 0;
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
        px += x;
        pz += z;
        n += 1;
      }
    }
  }
  if (n) {
    px /= n;
    pz /= n;
  } else {
    px = (a.x + b.x) / 2;
    pz = (a.z + b.z) / 2;
  }
  /* apart, by half each */
  const half = least / 2 + 0.002;
  a.x -= nx * half;
  a.z -= nz * half;
  b.x += nx * half;
  b.z += nz * half;
  /* the impulse between them, n is from a to b */
  const ma = 1 / a.spec.mass;
  const mb = 1 / b.spec.mass;
  const ax = px - a.x;
  const az = pz - a.z;
  const bx = px - b.x;
  const bz = pz - b.z;
  const vx = b.vx - b.yawRate * bz - (a.vx - a.yawRate * az);
  const vz = b.vz + b.yawRate * bx - (a.vz + a.yawRate * ax);
  const vn = vx * nx + vz * nz;
  HIT.x = px;
  HIT.z = pz;
  HIT.scrape = Math.abs(-vx * nz + vz * nx);
  HIT.hard = 0;
  HIT.push = 0;
  if (vn >= 0) {
    return 0;
  }
  const ran = ax * nz - az * nx;
  const rbn = bx * nz - bz * nx;
  const k = ma + mb + (ran * ran) / a.spec.inertia + (rbn * rbn) / b.spec.inertia;
  const j = (-(1 + BOUNCE_CAR) * vn) / k;
  const vt = -vx * nz + vz * nx;
  const f = Math.min(RUB_CAR * j, Math.abs(vt) / (ma + mb)) * (vt > 0 ? -1 : 1);
  const jx = nx * j - nz * f;
  const jz = nz * j + nx * f;
  b.push(jx, jz, px, pz);
  a.push(-jx, -jz, px, pz);
  HIT.push = j;
  HIT.nx = -nx;
  HIT.nz = -nz;
  HIT.hard = -vn;
  return -vn;
}
