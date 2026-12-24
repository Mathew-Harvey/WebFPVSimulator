/*
 * tumble.js: what an impact does to a car, and a car that has left its
 * wheels. Pure: no Three.js, no DOM, nothing allocated on a step.
 *
 * NOTHING HERE IS A CRASH THAT WAS DRAWN BEFOREHAND. There is no list of
 * crashes, no spin that is played and no dice: how fast, where on the car, at
 * what height and against what is all that is asked, and the same hit gives
 * the same crash every time.
 *
 *   Blows    every place a car is touched at once, answered together. One
 *            after the other is not the same: a car driven square at a wall
 *            touches it with both corners, and whichever was answered first
 *            used to throw it round at a turn and more a second. Each place
 *            gets a push along the way out and a rub across it, held to the
 *            rub's share of the push, gone over until they agree. A push has
 *            a height, so a rail lower than the car's middle trips it and
 *            one higher lays it over. Two cars are answered as two: what the
 *            one is given the other loses.
 *   Tumble   src/car/carmodel.js stands a car on four springs and takes its
 *            lean for a small one. Past `OVER` that is not so, and the car is
 *            a free body until it is back on its wheels: its own weight and
 *            its own inertia about each axis, touching the road and the walls
 *            with its sills, its shoulders, its roof and its tyres. It may
 *            come to rest on any of them.
 *
 * The body's axes are x ahead, y up, z to the right. The world is y up. A
 * car's yaw is right positive, which is about y DOWN, and is turned round
 * here at the door, once.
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

const G = 9.81;
/* Lean over the ground it is on, rad, past which a car is not on its springs
 * any more, and the lean of anything past which no road is that steep. */
export const OVER = { roll: 0.5, pitch: 0.6 };
const STEEP = 0.9;
const clamp = (x, a, b) => (x < a ? a : (x > b ? b : x));

/* How much of the speed into a thing comes back out. Bumpers give a third of
 * a walking pace back; at road speed the metal folds and keeps it all. */
export function bounceOf(v) {
  return 0.04 + 0.32 * Math.exp(-v / 6);
}

/* Slower into it than this, m/s, it is leaning and not hitting. */
const LEANS = 0.4;

/* Bodywork along a wall or another car, and on the road. */
export const RUB = 0.3;
const RUB_ROAD = 0.45;

/* A car's own rates of turn are about its own three axes, a turn to the right
 * the plus one: as a turn of the world's, and back. A car that leans hands
 * over the same turn it had. */
function turnOf(w, car, r) {
  const a = car.vRoll || 0;
  const b = -(car.yawRate || 0);
  const d = car.vPitch || 0;
  w[0] = r[0] * a + r[3] * b + r[6] * d;
  w[1] = r[1] * a + r[4] * b + r[7] * d;
  w[2] = r[2] * a + r[5] * b + r[8] * d;
}

function turnTo(car, w, r) {
  car.vRoll = w[0] * r[0] + w[1] * r[1] + w[2] * r[2];
  car.yawRate = -(w[0] * r[3] + w[1] * r[4] + w[2] * r[5]);
  car.vPitch = w[0] * r[6] + w[1] * r[7] + w[2] * r[8];
}

/*
 * A car as a rigid body, read off a CarModel and written back to it: where
 * its middle is, how it is turned, its speeds and how easily it gives.
 */
class Body {
  constructor() {
    this.car = null;
    /* its axes in the world, by columns: ahead, up, right */
    this.r = new Float64Array(9);
    this.c = new Float64Array(3);
    this.v = new Float64Array(3);
    this.w = new Float64Array(3);
    /* one over the inertia, in the world's axes */
    this.i = new Float64Array(9);
    this.m = 0;
  }

  /* `car` moves; one with no push() of its own is a friend's or the map's,
   * and is not moved by what this page thinks. */
  read(car) {
    this.car = car;
    const T = car.tumble;
    const { r, c, v, w } = this;
    const s = car.spec;
    if (T && T.on) {
      r.set(T.r);
      c.set(T.c);
      v.set(T.v);
      w.set(T.w);
    } else {
      axes(r, car.hx, car.hz, car.pitch || 0, car.roll || 0);
      const cg = s.cg || 0.46;
      c[0] = car.x + r[3] * cg;
      c[1] = (car.y || 0) + r[4] * cg;
      c[2] = car.z + r[5] * cg;
      v[0] = car.vx;
      v[1] = car.vHeave || 0;
      v[2] = car.vz;
      turnOf(w, car, r);
    }
    this.m = car.push ? 1 / s.mass : 0;
    if (this.m) {
      give(this.i, r, 1 / s.inertiaR, 1 / s.inertia, 1 / s.inertiaP);
    } else {
      this.i.fill(0);
    }
    return this;
  }

  write() {
    const { car, v, w } = this;
    if (!this.m) {
      return;
    }
    const T = car.tumble;
    if (T && T.on) {
      T.v.set(v);
      T.w.set(w);
      if (T.still > SLEEPS) {
        /* it was let lie, and has been hit */
        T.still = 0;
      }
      return;
    }
    car.vx = v[0];
    car.vHeave = v[1];
    car.vz = v[2];
    turnTo(car, w, this.r);
  }

  /* how easily it gives to a push along n at a place `a` from its middle */
  gives(ax, ay, az, nx, ny, nz) {
    if (!this.m) {
      return 0;
    }
    const { i } = this;
    const tx = ay * nz - az * ny;
    const ty = az * nx - ax * nz;
    const tz = ax * ny - ay * nx;
    return this.m
      + tx * (i[0] * tx + i[1] * ty + i[2] * tz)
      + ty * (i[3] * tx + i[4] * ty + i[5] * tz)
      + tz * (i[6] * tx + i[7] * ty + i[8] * tz);
  }

  push(ax, ay, az, jx, jy, jz) {
    if (!this.m) {
      return;
    }
    const { i, v, w } = this;
    v[0] += jx * this.m;
    v[1] += jy * this.m;
    v[2] += jz * this.m;
    const tx = ay * jz - az * jy;
    const ty = az * jx - ax * jz;
    const tz = ax * jy - ay * jx;
    w[0] += i[0] * tx + i[1] * ty + i[2] * tz;
    w[1] += i[3] * tx + i[4] * ty + i[5] * tz;
    w[2] += i[6] * tx + i[7] * ty + i[8] * tz;
  }
}

/* The axes of a car that points along (hx, hz), nose up by `pitch` and right
 * side down by `roll`. */
function axes(r, hx, hz, pitch, roll) {
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);
  /* ahead */
  r[0] = hx * cp;
  r[1] = sp;
  r[2] = hz * cp;
  /* up: over toward the right, (-hz, hx), as the right side goes down */
  r[3] = -hx * sp * cr - hz * sr;
  r[4] = cp * cr;
  r[5] = -hz * sp * cr + hx * sr;
  /* right */
  r[6] = hx * sp * sr - hz * cr;
  r[7] = -cp * sr;
  r[8] = hz * sp * sr + hx * cr;
}

/* One over the inertia about the world's axes, from its own three. */
function give(i, r, a, b, c) {
  for (let p = 0; p < 3; p += 1) {
    for (let q = p; q < 3; q += 1) {
      const e = a * r[p] * r[q] + b * r[3 + p] * r[3 + q] + c * r[6 + p] * r[6 + q];
      i[p * 3 + q] = e;
      i[q * 3 + p] = e;
    }
  }
}

const MOST = 24;
const SWEEPS = 12;

export class Blows {
  constructor() {
    this.a = new Body();
    this.b = new Body();
    this.two = false;
    this.n = 0;
    /* a place: where, the way out of what was touched, the rub's share */
    this.p = new Float64Array(MOST * 7);
    /* and what is worked out for it: arms, how it gives, what is wanted, and
     * the pushes so far */
    this.k = new Float64Array(MOST * 16);
    /* what it came to: the hardest speed in, along, and where, by weight */
    this.hard = 0;
    this.rub = 0;
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.nx = 0;
    this.ny = 0;
    this.nz = 0;
    this.push = 0;
  }

  /* On `car`, by itself or against `other`. */
  begin(car, other = null) {
    this.n = 0;
    this.a.read(car);
    this.two = other !== null;
    if (other) {
      this.b.read(other);
    }
    return this;
  }

  /* Touched at (x, y, z), pushed out along n (away from the wall, or from
   * the other car). */
  at(x, y, z, nx, ny, nz, mu = RUB) {
    if (this.n >= MOST) {
      return;
    }
    const o = this.n * 7;
    const { p } = this;
    p[o] = x;
    p[o + 1] = y;
    p[o + 2] = z;
    p[o + 3] = nx;
    p[o + 4] = ny;
    p[o + 5] = nz;
    p[o + 6] = mu;
    this.n += 1;
  }

  /* Answered, and written back to the car or the two. Returns the hardest
   * speed any of them went in at, m/s. */
  solve() {
    const { a, b, two, n, p, k } = this;
    this.hard = 0;
    this.rub = 0;
    this.push = 0;
    if (!n) {
      return 0;
    }
    for (let q = 0; q < n; q += 1) {
      const o = q * 7;
      const e = q * 16;
      const nx = p[o + 3];
      const ny = p[o + 4];
      const nz = p[o + 5];
      const ax = p[o] - a.c[0];
      const ay = p[o + 1] - a.c[1];
      const az = p[o + 2] - a.c[2];
      const bx = two ? p[o] - b.c[0] : 0;
      const by = two ? p[o + 1] - b.c[1] : 0;
      const bz = two ? p[o + 2] - b.c[2] : 0;
      k[e] = ax;
      k[e + 1] = ay;
      k[e + 2] = az;
      k[e + 3] = bx;
      k[e + 4] = by;
      k[e + 5] = bz;
      const vx = this.speed(e, 0);
      const vy = this.speed(e, 1);
      const vz = this.speed(e, 2);
      const vn = vx * nx + vy * ny + vz * nz;
      /* across it, the way it is going */
      let tx = vx - vn * nx;
      let ty = vy - vn * ny;
      let tz = vz - vn * nz;
      const l = Math.sqrt(tx * tx + ty * ty + tz * tz);
      if (l > 1e-6) {
        tx /= l;
        ty /= l;
        tz /= l;
      } else {
        tx = 0;
        ty = 0;
        tz = 0;
      }
      k[e + 6] = tx;
      k[e + 7] = ty;
      k[e + 8] = tz;
      k[e + 9] = a.gives(ax, ay, az, nx, ny, nz) + (two ? b.gives(bx, by, bz, nx, ny, nz) : 0);
      k[e + 10] = l > 1e-6 ? a.gives(ax, ay, az, tx, ty, tz) + (two ? b.gives(bx, by, bz, tx, ty, tz) : 0) : 0;
      k[e + 11] = vn < -LEANS ? -vn * bounceOf(-vn) : 0;
      k[e + 12] = 0;
      k[e + 13] = 0;
      if (-vn > this.hard) {
        this.hard = -vn;
        this.nx = nx;
        this.ny = ny;
        this.nz = nz;
      }
      this.rub = Math.max(this.rub, l);
    }
    for (let s = 0; s < SWEEPS; s += 1) {
      for (let q = 0; q < n; q += 1) {
        const o = q * 7;
        const e = q * 16;
        if (k[e + 9] <= 0) {
          continue;
        }
        const nx = p[o + 3];
        const ny = p[o + 4];
        const nz = p[o + 5];
        const vn = this.speed(e, 0) * nx + this.speed(e, 1) * ny + this.speed(e, 2) * nz;
        const was = k[e + 12];
        const j = Math.max(0, was + (k[e + 11] - vn) / k[e + 9]);
        k[e + 12] = j;
        this.give(e, (j - was) * nx, (j - was) * ny, (j - was) * nz);
        if (k[e + 10] > 0) {
          const tx = k[e + 6];
          const ty = k[e + 7];
          const tz = k[e + 8];
          const vt = this.speed(e, 0) * tx + this.speed(e, 1) * ty + this.speed(e, 2) * tz;
          const had = k[e + 13];
          const f = clamp(had - vt / k[e + 10], -p[o + 6] * j, p[o + 6] * j);
          k[e + 13] = f;
          this.give(e, (f - had) * tx, (f - had) * ty, (f - had) * tz);
        }
      }
    }
    let x = 0;
    let y = 0;
    let z = 0;
    let sum = 0;
    for (let q = 0; q < n; q += 1) {
      const j = k[q * 16 + 12] + 1e-9;
      sum += j;
      x += p[q * 7] * j;
      y += p[q * 7 + 1] * j;
      z += p[q * 7 + 2] * j;
    }
    this.x = x / sum;
    this.y = y / sum;
    this.z = z / sum;
    this.push = sum;
    a.write();
    if (two) {
      b.write();
    }
    return this.hard;
  }

  /* The speed of the one over the other at a place, along the world's `d`. */
  speed(e, d) {
    const { a, b, k } = this;
    const f = d === 2 ? 0 : d + 1;
    const g = d === 0 ? 2 : d - 1;
    let v = a.v[d] + a.w[f] * k[e + g] - a.w[g] * k[e + f];
    if (this.two) {
      v -= b.v[d] + b.w[f] * k[e + 3 + g] - b.w[g] * k[e + 3 + f];
    }
    return v;
  }

  give(e, jx, jy, jz) {
    const { k } = this;
    this.a.push(k[e], k[e + 1], k[e + 2], jx, jy, jz);
    if (this.two) {
      this.b.push(k[e + 3], k[e + 4], k[e + 5], -jx, -jy, -jz);
    }
  }
}

/* Where a car's outside is touched: halves of its length and width, and
 * heights over the road it would stand on. Sills, shoulders, roof. */
const SILL = 0.18;
const SHOULDER = 0.82;
const ROOF = 1.26;
const HULL = [
  [1, SILL, 0.94], [1, SILL, -0.94], [-1, SILL, 0.94], [-1, SILL, -0.94],
  [0.94, 0.66, 0.9], [0.94, 0.66, -0.9], [-0.96, SHOULDER, 0.9], [-0.96, SHOULDER, -0.9],
  [0, SHOULDER - 0.1, 1], [0, SHOULDER - 0.1, -1],
  [0.12, ROOF, 0.62], [0.12, ROOF, -0.62], [-0.42, ROOF, 0.6], [-0.42, ROOF, -0.6],
];
/* What a tyre holds sideways when it is dragged, and how much of that a
 * wheel in gear drags along the way it rolls. */
const TYRE = 1;
const ROLLS = 0.12;
/* Stood on its wheels this long, s, it is a car again. */
const STOOD = 0.12;
/* Lying still this long, s, it is at rest. */
const STILL = 0.6;
const SLEEPS = 1.5;
const BANK = 0.68;

/* A car's own three axes as it is now, ahead, up and right, into `r`. */
export function axesOf(car, r) {
  if (car.tumble && car.tumble.on) {
    r.set(car.tumble.r);
  } else {
    axes(r, car.hx, car.hz, Math.atan(car.pitch || 0), Math.atan(car.roll || 0));
  }
  return r;
}

export class Tumble {
  /* `walls`, if there are any: near(x, z, visit, y) with visit(ax, az, bx, bz,
   * r, foot, top, inner) for each wall by that place, foot and top heights
   * in the world, inner that the place is over the thing it is a side of. Or a function of a place, as ./carcontact.js has them. */
  constructor(car, walls = null) {
    this.car = car;
    this.walls = walls;
    this.on = false;
    /* it has come to rest, on whatever it lies on, s */
    this.still = 0;
    this.stood = 0;
    this.r = new Float64Array(9);
    this.c = new Float64Array(3);
    this.lay = new Float64Array(3);
    this.v = new Float64Array(3);
    this.w = new Float64Array(3);
    this.i = new Float64Array(9);
    this.q = new Float64Array(4);
    this.body = new Blows();
    this.pts = new Float64Array(HULL.length * 3);
    /* the hardest touch since it was last asked for */
    this.hit = { v: 0, rub: 0, push: 0, x: 0, y: 0, z: 0, nx: 0, nz: 0, wall: false, n: 0 };
    this.at = { d: 0, nx: 0, nz: 0, top: Infinity };
    this.outX = 0;
    this.outY = 0;
    this.outZ = 0;
    this.wall = (ax, az, bx, bz, r, foot, top, inner) => {
      if (!inner) {
        this.side(ax, az, bx, bz, r, foot, top);
      }
      this.edges(ax, az, bx, bz, r, foot, top);
    };
    /* how high the place is that is being asked about, for a map with more
     * than one level */
    this.high = 0;
    this.d = new Float64Array(6);
  }

  reset() {
    this.on = false;
    this.still = 0;
    this.stood = 0;
    this.hit.v = 0;
    this.hit.n = 0;
  }

  /* Whether it is on its way over: leant from the ground under it, for a car
   * that stands across a steep bank is only stood across a steep bank. */
  tips() {
    const { car } = this;
    const { roll, pitch } = car;
    if (roll < OVER.roll && roll > -OVER.roll && pitch < OVER.pitch && pitch > -OVER.pitch) {
      return false;
    }
    if (roll > STEEP || roll < -STEEP || pitch > STEEP || pitch < -STEEP) {
      return true;
    }
    this.high = car.y + 0.3;
    const o = car.ask(car.x, car.z);
    const p = pitch + (o.nx * car.hx + o.nz * car.hz) / o.ny;
    const q = roll - (-o.nx * car.hz + o.nz * car.hx) / o.ny;
    return q > OVER.roll || q < -OVER.roll || p > OVER.pitch || p < -OVER.pitch;
  }

  /* The car as it is now is let go of by its springs, which say a lean as a
   * slope and not as an angle. (`angles` when they are given as angles.) */
  take(angles = false) {
    const { car, r, c, v, w } = this;
    const s = car.spec;
    axes(r, car.hx, car.hz, angles ? car.pitch : Math.atan(car.pitch), angles ? car.roll : Math.atan(car.roll));
    c[0] = car.x + r[3] * s.cg;
    c[1] = car.y + r[4] * s.cg;
    c[2] = car.z + r[5] * s.cg;
    v[0] = car.vx;
    v[1] = car.vHeave;
    v[2] = car.vz;
    turnOf(w, car, r);
    toQuat(this.q, r);
    this.on = true;
    this.still = 0;
    this.stood = 0;
  }

  /* On its roof or its side, or half over something, and not moving. */
  get down() {
    return this.on && this.still > STILL;
  }

  step(dt) {
    const { car, r, c, v, w, q } = this;
    if (this.still > SLEEPS) {
      /* until something hits it (Body.write) */
      v.fill(0);
      w.fill(0);
      this.tell(dt);
      return;
    }
    const s = car.spec;
    v[1] -= G * dt;
    /* the air: a body side on or upside down is no wing, only a drag */
    const V = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
    const air = 1 - Math.min(0.5, (0.61 * 1.6 * V * dt) / s.mass);
    v[0] *= air;
    v[1] *= air;
    v[2] *= air;

    give(this.i, r, 1 / s.inertiaR, 1 / s.inertia, 1 / s.inertiaP);
    this.spin(dt);
    const feet = this.feet(dt);
    this.shell();

    /* on */
    c[0] += v[0] * dt + this.outX;
    c[1] += v[1] * dt + this.outY;
    c[2] += v[2] * dt + this.outZ;
    const h = dt / 2;
    const a = q[0];
    const b = q[1];
    const d = q[2];
    const e = q[3];
    q[0] = a + h * (w[0] * e + w[1] * d - w[2] * b);
    q[1] = b + h * (w[1] * e + w[2] * a - w[0] * d);
    q[2] = d + h * (w[2] * e + w[0] * b - w[1] * a);
    q[3] = e - h * (w[0] * a + w[1] * b + w[2] * d);
    const l = 1 / Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]);
    q[0] *= l;
    q[1] *= l;
    q[2] *= l;
    q[3] *= l;
    toAxes(r, q);
    this.tell(dt);

    const turn = Math.sqrt(w[0] * w[0] + w[1] * w[1] + w[2] * w[2]);
    if (V < 1.2 && turn < 1.5 && (this.body.n || feet)) {
      /* the last of it goes in bent metal: no car rocks for long */
      const k = 1 - 4 * dt;
      for (let i = 0; i < 3; i += 1) {
        v[i] *= V < 0.4 ? k : 1;
        w[i] *= k;
      }
    }
    /* at rest is not having gone anywhere: a car wedged on a bank may tremble
     * where it lies, and once it has lain there it is let lie */
    const { lay } = this;
    const x = c[0] - lay[0];
    const y = c[1] - lay[1];
    const z = c[2] - lay[2];
    if (V > 0.6 || turn > 1 || x * x + y * y + z * z > 0.02) {
      lay.set(c);
      this.still = 0;
    }
    this.still += dt;
    /* on its wheels, and not on its way over again */
    const lean = Math.sqrt(Math.max(0, 1 - this.level() * this.level()));
    this.stood = feet >= 3 && lean < 0.3 && Math.abs(w[0]) + Math.abs(w[2]) < 2.4 ? this.stood + dt : 0;
    /* (a bank steeper than the springs can say is stood on as it is) */
    const { roll, pitch } = car;
    if (this.stood > STOOD && roll < BANK && roll > -BANK && pitch < BANK && pitch > -BANK) {
      this.back();
    }
  }

  /* How square it stands to the ground under it, 1 to -1. */
  level() {
    const { car, r, c } = this;
    this.high = c[1];
    const o = car.ask(c[0], c[2]);
    return r[3] * o.nx + r[4] * o.ny + r[5] * o.nz;
  }

  /* A body that turns about none of its own axes turns them (Euler). */
  spin(dt) {
    const { r, w, car } = this;
    const s = car.spec;
    const a = w[0] * r[0] + w[1] * r[1] + w[2] * r[2];
    const b = w[0] * r[3] + w[1] * r[4] + w[2] * r[5];
    const d = w[0] * r[6] + w[1] * r[7] + w[2] * r[8];
    const na = a + (dt * (s.inertia - s.inertiaP) * b * d) / s.inertiaR;
    const nb = b + (dt * (s.inertiaP - s.inertiaR) * d * a) / s.inertia;
    const nd = d + (dt * (s.inertiaR - s.inertia) * a * b) / s.inertiaP;
    /* (and no more of it than there was) */
    const had = s.inertiaR * a * a + s.inertia * b * b + s.inertiaP * d * d;
    const has = s.inertiaR * na * na + s.inertia * nb * nb + s.inertiaP * nd * nd;
    const k = has > had && has > 0 ? Math.sqrt(had / has) : 1;
    for (let i = 0; i < 3; i += 1) {
      w[i] = (na * r[i] + nb * r[3 + i] + nd * r[6 + i]) * k;
    }
  }

  /* A push at a place, `a` from its middle. */
  shove(ax, ay, az, jx, jy, jz) {
    const { v, w, i } = this;
    const m = 1 / this.car.spec.mass;
    v[0] += jx * m;
    v[1] += jy * m;
    v[2] += jz * m;
    const tx = ay * jz - az * jy;
    const ty = az * jx - ax * jz;
    const tz = ax * jy - ay * jx;
    w[0] += i[0] * tx + i[1] * ty + i[2] * tz;
    w[1] += i[3] * tx + i[4] * ty + i[5] * tz;
    w[2] += i[6] * tx + i[7] * ty + i[8] * tz;
  }

  /* The tyres: a spring under each, as the car has, and rubber across the
   * way it rolls. Returns how many are down. */
  feet(dt) {
    const { car, r, c, v, w } = this;
    const s = car.spec;
    const R = s.tyreR;
    let n = 0;
    for (let i = 0; i < 4; i += 1) {
      const W = car.wheels[i];
      /* the hub, and from it the lowest place of a disc that stands along the
       * car */
      const up = R - s.cg;
      let ax = r[0] * W.ax + r[3] * up + r[6] * W.ay;
      let ay = r[1] * W.ax + r[4] * up + r[7] * W.ay;
      let az = r[2] * W.ax + r[5] * up + r[8] * W.ay;
      const flat = Math.sqrt(Math.max(1e-6, 1 - r[7] * r[7]));
      ax -= ((0 - r[7] * r[6]) / flat) * R;
      ay -= ((1 - r[7] * r[7]) / flat) * R;
      az -= ((0 - r[7] * r[8]) / flat) * R;
      this.high = c[1] + ay;
      const o = car.ask(c[0] + ax, c[2] + az);
      const deep = (o.y - (c[1] + ay)) * o.ny;
      const rest = W.front ? car.restF : car.restR;
      const k = W.front ? s.springF : s.springR;
      const hang = rest / k;
      W.load = 0;
      W.kind = o.kind;
      if (deep < -hang) {
        W.comp += (-hang - W.comp) * Math.min(1, dt * 14);
        continue;
      }
      const { nx, ny, nz } = o;
      const vx = v[0] + w[1] * az - w[2] * ay;
      const vy = v[1] + w[2] * ax - w[0] * az;
      const vz = v[2] + w[0] * ay - w[1] * ax;
      const vn = vx * nx + vy * ny + vz * nz;
      const D = W.front ? s.dampF : s.dampR;
      let F = rest + k * deep + (deep > s.travel ? k * 6 * (deep - s.travel) * (vn > 0 ? 0.1 : 1) : 0) - D * vn;
      F = clamp(F, 0, s.mass * 90);
      n += 1;
      W.comp = clamp(deep, -hang, s.travel * 1.5);
      W.load = F;
      /* along the road the way the wheel rolls, and across that */
      const f = r[0] * nx + r[1] * ny + r[2] * nz;
      let lx = r[0] - f * nx;
      let ly = r[1] - f * ny;
      let lz = r[2] - f * nz;
      const l = Math.sqrt(lx * lx + ly * ly + lz * lz) || 1;
      lx /= l;
      ly /= l;
      lz /= l;
      const sx = ly * nz - lz * ny;
      const sy = lz * nx - lx * nz;
      const sz = lx * ny - ly * nx;
      const along = vx * lx + vy * ly + vz * lz;
      const over = vx * sx + vy * sy + vz * sz;
      const most = TYRE * (o.grip || 1) * F * dt;
      const ja = clamp(-along * s.mass * 0.07, -most * ROLLS, most * ROLLS);
      const js = clamp(-over * s.mass * 0.07, -most, most);
      const jn = F * dt;
      this.shove(ax, ay, az, nx * jn + lx * ja + sx * js, ny * jn + ly * ja + sy * js, nz * jn + lz * ja + sz * js);
      W.omega = along / R;
    }
    return n;
  }

  /* The bodywork, on the road and against the walls. */
  shell() {
    const { car, r, c, pts, body, walls } = this;
    const s = car.spec;
    const hl = s.length / 2;
    const hw = s.width / 2;
    let lift = 0;
    this.outX = 0;
    this.outY = 0;
    this.outZ = 0;
    body.begin(car);
    for (let i = 0; i < HULL.length; i += 1) {
      const H = HULL[i];
      const x = H[0] * hl;
      const y = H[1] - s.cg;
      const z = H[2] * hw;
      const px = c[0] + r[0] * x + r[3] * y + r[6] * z;
      const py = c[1] + r[1] * x + r[4] * y + r[7] * z;
      const pz = c[2] + r[2] * x + r[5] * y + r[8] * z;
      pts[i * 3] = px;
      pts[i * 3 + 1] = py;
      pts[i * 3 + 2] = pz;
      this.high = py;
      const o = car.ask(px, pz);
      const deep = (o.y - py) * o.ny;
      if (deep > 0) {
        body.at(px, py, pz, o.nx, o.ny, o.nz, RUB_ROAD);
        lift = Math.max(lift, deep);
      }
    }
    const road = body.n;
    if (typeof walls === 'function') {
      this.inside(walls);
    } else if (walls) {
      walls.near(c[0], c[2], this.wall, c[1] - s.cg);
    }
    if (body.n) {
      const hard = body.solve();
      this.note(body, hard, body.n > road);
      this.outY += Math.max(0, lift - 0.004) * 0.3;
    }
  }

  /* Walls that are asked of a place how far inside them it is
   * (./carcontact.js): `at.top`, if they know it, is how high they stand. */
  inside(walls) {
    const { pts, body, at } = this;
    for (let i = 0; i < HULL.length; i += 1) {
      at.d = 1;
      at.top = Infinity;
      walls(pts[i * 3], pts[i * 3 + 2], at);
      if (at.d < 0 && at.d > -1.5 && pts[i * 3 + 1] < at.top) {
        body.at(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2], at.nx, 0, at.nz);
        this.out(at.nx, at.nz, -at.d);
      }
    }
  }

  out(nx, nz, deep) {
    const x = nx * deep * 0.3;
    const z = nz * deep * 0.3;
    if (Math.abs(x) > Math.abs(this.outX)) {
      this.outX = x;
    }
    if (Math.abs(z) > Math.abs(this.outZ)) {
      this.outZ = z;
    }
  }

  /* One wall against every place of the outside. It stops what is lower than
   * its top, from the side the car's middle is on. */
  side(ax, az, bx, bz, r, foot, top) {
    const { c, pts, body } = this;
    const ex = bx - ax;
    const ez = bz - az;
    const L = Math.sqrt(ex * ex + ez * ez);
    for (let i = 0; i < HULL.length; i += 1) {
      const px = pts[i * 3];
      const py = pts[i * 3 + 1];
      const pz = pts[i * 3 + 2];
      if (py > top || py < foot - 0.1) {
        continue;
      }
      let nx;
      let nz;
      let deep;
      if (L > 0.01) {
        const ux = ex / L;
        const uz = ez / L;
        const along = (px - ax) * ux + (pz - az) * uz;
        if (along < 0 || along > L) {
          continue;
        }
        const side = -(c[0] - ax) * uz + (c[2] - az) * ux < 0 ? -1 : 1;
        nx = -uz * side;
        nz = ux * side;
        deep = r - ((px - ax) * nx + (pz - az) * nz);
      } else {
        /* a post: out from its middle */
        const dx = px - ax;
        const dz = pz - az;
        const d = Math.sqrt(dx * dx + dz * dz) || 1;
        nx = dx / d;
        nz = dz / d;
        deep = r - d;
      }
      if (deep > 0 && deep < 0.7) {
        body.at(px, py, pz, nx, 0, nz);
        this.out(nx, nz, deep);
      }
    }
  }

  /* What a wall has that a corner of the car need not find: its top, for a
   * car that lies across it, and its two ends and a post, up their height. */
  edges(ax, az, bx, bz, r, foot, top) {
    const { c } = this;
    const ex = bx - ax;
    const ez = bz - az;
    const LL = ex * ex + ez * ez;
    if (LL > 1e-4) {
      const L = Math.sqrt(LL);
      const u = ((c[0] - ax) * ex + (c[2] - az) * ez) / L;
      if (top < c[1] + 2.5) {
        for (let q = -2; q <= 2; q += 1) {
          const t = u + q * 0.8;
          if (t >= 0 && t <= L) {
            this.poke(ax + (ex * t) / L, top, az + (ez * t) / L);
          }
        }
      }
      if (u > 3 && u < L - 3) {
        return;
      }
    }
    const lo = Math.max(foot, c[1] - 2.4);
    const hi = Math.min(top, c[1] + 2.4);
    for (let q = 0; q <= 6 && hi > lo; q += 1) {
      const y = lo + ((hi - lo) * q) / 6;
      this.poke(ax, y, az, r);
      if (LL > 1e-4) {
        this.poke(bx, y, bz, r);
      }
    }
  }

  /* A place of something else that is inside the car: out by the side of the
   * car it is nearest. `r` is how thick it is. */
  poke(x, y, z, r = 0) {
    const { car, r: R, c } = this;
    const s = car.spec;
    const dx = x - c[0];
    const dy = y - c[1];
    const dz = z - c[2];
    const f = dx * R[0] + dy * R[1] + dz * R[2];
    const u = dx * R[3] + dy * R[4] + dz * R[5] + s.cg;
    const w = dx * R[6] + dy * R[7] + dz * R[8];
    /* the cabin is shorter and narrower than what it stands on */
    const cabin = u > SHOULDER;
    const f0 = cabin ? -0.45 * s.length / 2 : -s.length / 2;
    const f1 = cabin ? 0.2 * s.length / 2 : s.length / 2;
    const w1 = (cabin ? 0.64 : 1) * (s.width / 2);
    const d = this.d;
    d[0] = f - f0;
    d[1] = f1 - f;
    d[2] = w + w1;
    d[3] = w1 - w;
    d[4] = u - SILL;
    d[5] = ROOF - u;
    let k = 0;
    for (let i = 1; i < 6; i += 1) {
      k = d[i] < d[k] ? i : k;
    }
    const deep = d[k] + r;
    if (deep <= 0) {
      return;
    }
    /* the way the car goes: away from it */
    const o = (k >> 1) === 0 ? 0 : ((k >> 1) === 1 ? 6 : 3);
    const g = k % 2 === 0 ? 1 : -1;
    const nx = R[o] * g;
    const ny = R[o + 1] * g;
    const nz = R[o + 2] * g;
    this.body.at(x, y, z, nx, ny, nz);
    this.out(nx, nz, Math.min(deep, 0.3));
    const h = ny * Math.min(deep, 0.3) * 0.3;
    if (Math.abs(h) > Math.abs(this.outY)) {
      this.outY = h;
    }
  }

  note(B, hard, wall) {
    const H = this.hit;
    H.n += 1;
    H.rub = Math.max(H.rub, B.rub);
    if (hard >= H.v) {
      H.v = hard;
      H.push = B.push;
      H.x = B.x;
      H.y = B.y;
      H.z = B.z;
      H.nx = B.nx;
      H.ny = B.ny;
      H.nz = B.nz;
      H.wall = wall;
    }
  }

  /* What everybody else reads of a car. Past `OVER` its angles are read in
   * turn: which way it points, nose up, and then over. */
  tell(dt) {
    const { car, r, c, v, w } = this;
    const s = car.spec;
    car.x = c[0] - r[3] * s.cg;
    car.y = c[1] - r[4] * s.cg;
    car.z = c[2] - r[5] * s.cg;
    car.vx = v[0];
    car.vHeave = v[1];
    car.vz = v[2];
    car.speed = Math.sqrt(v[0] * v[0] + v[2] * v[2]);
    const l = Math.sqrt(r[0] * r[0] + r[2] * r[2]);
    if (l > 0.02) {
      car.hx = r[0] / l;
      car.hz = r[2] / l;
    }
    car.pitch = Math.atan2(r[1], l);
    car.roll = Math.atan2(-r[7], r[4]);
    car.yawRate = -w[1];
    car.vRoll = w[0] * car.hx + w[2] * car.hz;
    car.vPitch = -w[0] * car.hz + w[2] * car.hx;
    car.u = car.vx * car.hx + car.vz * car.hz;
    car.v = -car.vx * car.hz + car.vz * car.hx;
    car.slip = 0;
    car.accX = 0;
    car.accY = 0;
    car.air = true;
    car.heave = 0;
    car.rim = 0;
    car.rimK = 0;
    car.throttleAt = 0;
    car.boost = 0;
    car.blow = 0;
    for (let i = 0; i < 4; i += 1) {
      const W = car.wheels[i];
      W.omega *= 1 - Math.min(1, dt * 0.8);
      W.spin += W.omega * dt;
      W.slide = 0;
      W.speed = 0;
      W.fx = 0;
      W.fy = 0;
      W.push = 0;
      W.slipR = 0;
      W.slipA = 0;
    }
    /* it has stalled, or will have */
    const idle = s.idle / (60 / (2 * Math.PI));
    car.wEngine += (idle - car.wEngine) * Math.min(1, dt * 2);
    car.rpm = car.wEngine * (60 / (2 * Math.PI));
  }

  /* Down on its wheels: a car on its springs again, going as it was. */
  back() {
    const { car } = this;
    this.on = false;
    this.still = 0;
    this.stood = 0;
    turnTo(car, this.w, this.r);
    car.pitch = clamp(Math.tan(car.pitch), -STEEP, STEEP);
    car.roll = clamp(Math.tan(car.roll), -STEEP, STEEP);
    for (const W of car.wheels) {
      W.gy = NaN;
      W.hub = NaN;
      W.vb = NaN;
      W.vHub = 0;
      W.lag = 0;
    }
  }
}

function toAxes(r, q) {
  const x = q[0];
  const y = q[1];
  const z = q[2];
  const w = q[3];
  r[0] = 1 - 2 * (y * y + z * z);
  r[1] = 2 * (x * y + z * w);
  r[2] = 2 * (x * z - y * w);
  r[3] = 2 * (x * y - z * w);
  r[4] = 1 - 2 * (x * x + z * z);
  r[5] = 2 * (y * z + x * w);
  r[6] = 2 * (x * z + y * w);
  r[7] = 2 * (y * z - x * w);
  r[8] = 1 - 2 * (x * x + y * y);
}

function toQuat(q, r) {
  const t = r[0] + r[4] + r[8];
  if (t > 0) {
    const s = 2 * Math.sqrt(t + 1);
    q[3] = s / 4;
    q[0] = (r[5] - r[7]) / s;
    q[1] = (r[6] - r[2]) / s;
    q[2] = (r[1] - r[3]) / s;
  } else if (r[0] > r[4] && r[0] > r[8]) {
    const s = 2 * Math.sqrt(1 + r[0] - r[4] - r[8]);
    q[3] = (r[5] - r[7]) / s;
    q[0] = s / 4;
    q[1] = (r[3] + r[1]) / s;
    q[2] = (r[6] + r[2]) / s;
  } else if (r[4] > r[8]) {
    const s = 2 * Math.sqrt(1 + r[4] - r[0] - r[8]);
    q[3] = (r[6] - r[2]) / s;
    q[0] = (r[3] + r[1]) / s;
    q[1] = s / 4;
    q[2] = (r[7] + r[5]) / s;
  } else {
    const s = 2 * Math.sqrt(1 + r[8] - r[0] - r[4]);
    q[3] = (r[1] - r[3]) / s;
    q[0] = (r[6] + r[2]) / s;
    q[1] = (r[7] + r[5]) / s;
    q[2] = s / 4;
  }
}
