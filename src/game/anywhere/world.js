/*
 * world.js: any map, as a car's four tyres and its bodywork find it. Pure: no
 * Three.js, no DOM, so scripts/anywhere-check.js drives every map in Node.
 *
 * A map a pilot made was made to be flown in. What it has for a car is what
 * it has for a quad: the solids of its collision world, and the height of its
 * ground. This reads those once and answers the two questions a car asks.
 *
 * WHAT IS UNDER A TYRE. The ground, or the top of the highest box a wheel can
 * roll up on to from where it is: a slab, a deck, a flat roof, the next step
 * of a ramp, which in the builder is a stack of thin boxes. "From where it
 * is" is what makes a bridge a bridge: a car under it finds the ground and a
 * car on it finds the deck. A wheel is round, so it is asked over the length
 * it touches, and a step comes to the axle as the short slope it would.
 *
 * WHAT STOPS THE BODYWORK. The side of any box that stands more than a kerb
 * over what is beside it, and every post, trunk, rail and rock. Each keeps the
 * heights it stands between and is no wall to a car above or below them, so a
 * car drives under a gate's top bar, over a slab and off the end of a ramp.
 *
 * WHEN. The grid of box tops is filled in one pass over the solids. The walls
 * of a cell are worked out the first time a car is near it, and the height of
 * open ground is kept once asked for, so a map costs what is driven of it.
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

import { Walls } from '../drift/course.js';

/* A step a tyre rolls over, m, and how far above the bottom of a wheel a top
 * may be and still be under it. */
export const KERB = 0.22;
const REACH = 0.35;
/* What stands between a car's sills and its roof, m over what it is on. */
const ROOF = 1.32;
const TYRE_R = 0.32;
/* where along a tyre it is asked, and how much higher the tyre is there */
const ALONG = [-0.24, -0.12, 0.12, 0.24];
const LIFT = ALONG.map((d) => TYRE_R - Math.sqrt(TYRE_R * TYRE_R - d * d));
const CELL = 3;
const KEY = 65536;
/* open ground is kept this fine, m, in tiles of so many */
const TILE = 32;

const FIELDS = (K) => (K.fr ? {
  ax: K.fax, ay: K.fay, az: K.faz, bx: K.fbx, by: K.fby, bz: K.fbz, r: K.fr, box: K.fbox, kind: K.fkind,
} : K);

/*
 * THE GROUND. `land(x, z)` is the height of open ground, null where it is flat
 * at 0; `lie(x, z, o)` puts what open ground is like into { grip, rough, drag,
 * kind }.
 */
export class Ground {
  constructor(colliders, { land = null, fine = 1 } = {}) {
    this.land = land;
    this.fine = fine;
    this.tiles = new Map();
    this.K = FIELDS(colliders);
    this.cells = new Map();
    const { K } = this;
    const n = K.r.length;
    this.boxes = 0;
    for (let i = 0; i < n; i += 1) {
      if (!K.box[i]) {
        continue;
      }
      /* a sliver nobody could put a tyre on is the edge of something */
      if (K.bx[i] - K.ax[i] < 0.05 || K.bz[i] - K.az[i] < 0.05) {
        continue;
      }
      this.boxes += 1;
      for (let a = Math.floor(K.ax[i] / CELL); a <= Math.floor(K.bx[i] / CELL); a += 1) {
        for (let b = Math.floor(K.az[i] / CELL); b <= Math.floor(K.bz[i] / CELL); b += 1) {
          const key = a * KEY + b;
          const c = this.cells.get(key);
          if (c) {
            c.push(i);
          } else {
            this.cells.set(key, [i]);
          }
        }
      }
    }
  }

  tile(a, b) {
    const key = a * KEY + b;
    let t = this.tiles.get(key);
    if (!t) {
      const N = TILE + 1;
      t = new Float32Array(N * N).fill(NaN);
      this.tiles.set(key, t);
    }
    return t;
  }

  post(i, j) {
    const a = Math.floor(i / TILE);
    const b = Math.floor(j / TILE);
    if (a !== this.la || b !== this.lb) {
      this.la = a;
      this.lb = b;
      this.lt = this.tile(a, b);
    }
    const k = (i - a * TILE) * (TILE + 1) + (j - b * TILE);
    let h = this.lt[k];
    if (h !== h) {
      h = this.land(i * this.fine, j * this.fine);
      this.lt[k] = h;
    }
    return h;
  }

  /* Open ground, whatever stands on it. */
  open(x, z) {
    if (!this.land) {
      return 0;
    }
    const f = x / this.fine;
    const g = z / this.fine;
    const i = Math.floor(f);
    const j = Math.floor(g);
    const u = f - i;
    const v = g - j;
    const a = this.post(i, j);
    const b = this.post(i + 1, j);
    const c = this.post(i, j + 1);
    const d = this.post(i + 1, j + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  /* The highest top at (x, z) that is no higher than `most`, over `least`. */
  top(x, z, most, least) {
    const c = this.cells.get(Math.floor(x / CELL) * KEY + Math.floor(z / CELL));
    let best = least;
    if (c) {
      const { K } = this;
      for (let q = 0; q < c.length; q += 1) {
        const i = c[q];
        const t = K.by[i];
        if (t > best && t <= most && x >= K.ax[i] && x <= K.bx[i] && z >= K.az[i] && z <= K.bz[i]) {
          best = t;
        }
      }
    }
    return best;
  }

  /* Whether what is at (x, z) comes up to a kerb short of `y1` all the way
   * from `y0`, or near enough: then the side of a box there is no side. A
   * ledge that hangs out over the street does not count. */
  meets(x, z, y0, y1) {
    if (y1 - this.open(x, z) <= KERB) {
      return true;
    }
    const c = this.cells.get(Math.floor(x / CELL) * KEY + Math.floor(z / CELL));
    if (c) {
      const { K } = this;
      for (let q = 0; q < c.length; q += 1) {
        const i = c[q];
        if (K.by[i] >= y1 - KERB && K.ay[i] <= y0 + 0.25 && x >= K.ax[i] && x <= K.bx[i] && z >= K.az[i] && z <= K.bz[i]) {
          return true;
        }
      }
    }
    return false;
  }

  /* Whether a car that stood at (x, z) at height `y` would be in something. */
  within(x, z, y) {
    const c = this.cells.get(Math.floor(x / CELL) * KEY + Math.floor(z / CELL));
    if (c) {
      const { K } = this;
      for (let q = 0; q < c.length; q += 1) {
        const i = c[q];
        if (K.by[i] > y + KERB + 0.3 && K.ay[i] < y + 0.9 && x > K.ax[i] && x < K.bx[i] && z > K.az[i] && z < K.bz[i]) {
          return true;
        }
      }
    }
    return false;
  }

  /* What a thing at height `from` stands over, at (x, z). */
  under(x, z, from) {
    return this.top(x, z, from, this.open(x, z));
  }

  /* What is there seen from the sky, to lay a road or a camera on. */
  floor(x, z) {
    return this.under(x, z, this.open(x, z) + KERB);
  }

  near(x, z) {
    return this.cells.has(Math.floor(x / CELL) * KEY + Math.floor(z / CELL));
  }

  /*
   * What a car asks per wheel, per step: a function of its own for each car,
   * because what is under a wheel depends on how high that car is.
   *
   * `ground.of(car)` is told whose it is; `ground.forget(y)` says the car is
   * about to be put somewhere else, at `y` or on the lowest it can stand on.
   */
  tyres(lie = null) {
    let car = null;
    let from = NaN;
    const G = this;
    const ground = (x, z, o) => {
      const land = G.open(x, z);
      let most;
      let hx = 1;
      let hz = 0;
      if (from === from || !car) {
        most = Math.max(from === from ? from : -1e9, land) + REACH + KERB;
        from = NaN;
      } else if (car.tumble && car.tumble.on) {
        /* over, it asks for each part of itself at the height that part is */
        most = car.tumble.high + REACH;
      } else {
        hx = car.hx;
        hz = car.hz;
        const rx = x - car.x;
        const rz = z - car.z;
        most = car.y + car.pitch * (rx * hx + rz * hz) - car.roll * (-rx * hz + rz * hx) + REACH;
      }
      let y = land;
      let on = false;
      if (G.near(x, z)) {
        const t = G.top(x, z, most, land);
        on = t > land;
        y = t;
        const rolls = !(car && car.tumble && car.tumble.on);
        for (let q = 0; rolls && q < 4; q += 1) {
          const px = x + hx * ALONG[q];
          const pz = z + hz * ALONG[q];
          const h = G.top(px, pz, most, land) - LIFT[q];
          if (h > y) {
            y = h;
          }
        }
      }
      o.y = y;
      if (G.land && !on) {
        const e = 0.5;
        const gx = G.open(x + e, z) - land;
        const gz = G.open(x, z + e) - land;
        const l = 1 / Math.sqrt(gx * gx + gz * gz + e * e);
        o.nx = -gx * l;
        o.ny = e * l;
        o.nz = -gz * l;
      }
      if (lie && !on) {
        lie(x, z, o);
      }
    };
    ground.of = (c) => {
      car = c;
    };
    ground.forget = (y = -1e9) => {
      from = y;
    };
    return ground;
  }
}

/*
 * THE WALLS, in the shape ../drift/course.js Walls has and ../drift/contact.js
 * asks: six numbers each. Beside them `lo` and `hi`, the heights a wall stands
 * between, and `at(y)`, which says how high the car that asks next is.
 */
export class Sides extends Walls {
  constructor(ground, colliders) {
    super();
    this.G = ground;
    this.K = FIELDS(colliders);
    this.lo = [];
    this.hi = [];
    this.own = [];
    this.mine = -1;
    this.x = NaN;
    this.z = NaN;
    this.y = 0;
    /* how far under its middle a car's nose may be */
    this.slack = 0;
    /* a car half way off an edge is let down it, not thrown off it */
    this.gentle = 0.06;
    this.visit = null;
    this.pass = (i) => {
      if (this.meets(i)) {
        this.visit(i);
      }
    };
    this.done = new Set();
    this.made = new Uint8Array(this.K.r.length);
    /* every solid by the cell it is in, once */
    this.solids = new Map();
    this.wide = 6;
    const { K } = this;
    for (let i = 0; i < K.r.length; i += 1) {
      const r = K.r[i];
      const x0 = Math.floor((Math.min(K.ax[i], K.bx[i]) - r) / this.wide);
      const x1 = Math.floor((Math.max(K.ax[i], K.bx[i]) + r) / this.wide);
      const z0 = Math.floor((Math.min(K.az[i], K.bz[i]) - r) / this.wide);
      const z1 = Math.floor((Math.max(K.az[i], K.bz[i]) + r) / this.wide);
      for (let a = x0; a <= x1; a += 1) {
        for (let b = z0; b <= z1; b += 1) {
          const key = a * KEY + b;
          const c = this.solids.get(key);
          if (c) {
            c.push(i);
          } else {
            this.solids.set(key, [i]);
          }
        }
      }
    }
  }

  /* what a car asks first, whether anything is there at all */
  get size() {
    return this.K ? this.K.r.length : 0;
  }

  get count() {
    return this.d.length / 6;
  }

  at(y, slack = 0, x = NaN, z = NaN) {
    this.y = y;
    this.slack = slack;
    this.x = x;
    this.z = z;
    return this;
  }

  put(ax, az, bx, bz, r, lo, hi) {
    if (hi - lo < 0.02) {
      return;
    }
    this.lo.push(lo);
    this.own.push(this.mine);
    this.hi.push(hi);
    this.add(ax, az, bx, bz, r);
  }

  /* The walls of the solids of a cell, the first time they are asked for. */
  open(a, b) {
    const key = a * KEY + b;
    this.done.add(key);
    const c = this.solids.get(key);
    if (c) {
      for (const i of c) {
        if (!this.made[i]) {
          this.made[i] = 1;
          if (this.K.box[i]) {
            this.box(i);
          } else {
            this.pole(i);
          }
        }
      }
    }
  }

  /* A box's four sides, less what of each is no higher than a kerb over what
   * is beside it. */
  box(i) {
    const { K, G } = this;
    this.mine = i;
    const x0 = K.ax[i];
    const x1 = K.bx[i];
    const z0 = K.az[i];
    const z1 = K.bz[i];
    const y0 = K.ay[i];
    const y1 = K.by[i];
    const side = (ax, az, bx, bz, nx, nz) => {
      const L = Math.abs(bx - ax) + Math.abs(bz - az);
      const n = Math.max(1, Math.min(400, Math.ceil(L / 0.75)));
      let from = -1;
      for (let q = 0; q <= n; q += 1) {
        let wall = false;
        if (q < n) {
          const u = (q + 0.5) / n;
          const px = ax + (bx - ax) * u + nx * 0.06;
          const pz = az + (bz - az) * u + nz * 0.06;
          wall = !G.meets(px, pz, y0, y1);
        }
        if (wall && from < 0) {
          from = q;
        } else if (!wall && from >= 0) {
          const u0 = from / n;
          const u1 = q / n;
          this.put(ax + (bx - ax) * u0, az + (bz - az) * u0, ax + (bx - ax) * u1, az + (bz - az) * u1, 0.02, y0, y1);
          from = -1;
        }
      }
    };
    side(x0, z0, x1, z0, 0, -1);
    side(x1, z0, x1, z1, 1, 0);
    side(x1, z1, x0, z1, 0, 1);
    side(x0, z1, x0, z0, -1, 0);
    this.mine = -1;
  }

  /* A post, a rail or a ball. One that leans is cut in lengths, each with the
   * heights it stands between, and a ball is as wide as it is where a car
   * meets it. */
  pole(i) {
    const { K, G } = this;
    const ax = K.ax[i];
    const ay = K.ay[i];
    const az = K.az[i];
    const ex = K.bx[i] - ax;
    const ey = K.by[i] - ay;
    const ez = K.bz[i] - az;
    const r = K.r[i];
    const flat = Math.sqrt(ex * ex + ez * ez);
    if (flat < 0.05 && Math.abs(ey) < 0.05 && r > 0.3) {
      const g = G.under(ax, az, ay);
      /* the height of the band nearest its middle */
      const at = Math.min(g + ROOF, Math.max(g + KERB, ay));
      const q = r * r - (at - ay) * (at - ay);
      if (q > 0.0025) {
        this.put(ax, az, ax, az, Math.sqrt(q), ay - r, ay + r);
      }
      return;
    }
    const cuts = flat > 0.3 && Math.abs(ey) > 0.3 ? Math.min(12, Math.ceil(Math.abs(ey) / 0.6)) : 1;
    for (let c = 0; c < cuts; c += 1) {
      const u0 = c / cuts;
      const u1 = (c + 1) / cuts;
      const h0 = ay + ey * u0;
      const h1 = ay + ey * u1;
      this.put(ax + ex * u0, az + ez * u0, ax + ex * u1, az + ez * u1, r, Math.min(h0, h1) - r, Math.max(h0, h1) + r);
    }
  }

  /* Whether wall i stands in the way of a car at the height that was given. */
  meets(i) {
    if (this.y - this.slack >= this.hi[i] - KERB || this.y + ROOF <= this.lo[i]) {
      return false;
    }
    /* a car on its way off an edge has its nose down past it and its middle
     * still over what it is leaving */
    const b = this.own[i];
    if (b >= 0 && this.y > this.hi[i] - 1.1) {
      const { K, x, z } = this;
      return !(x > K.ax[b] && x < K.bx[b] && z > K.az[b] && z < K.bz[b]);
    }
    return true;
  }

  /* Whether (x, z) is over the box whose side wall i is: seen from up there it
   * is an edge and no wall. */
  inner(i, x, z) {
    const b = this.own[i];
    const { K } = this;
    return b >= 0 && x > K.ax[b] && x < K.bx[b] && z > K.az[b] && z < K.bz[b];
  }

  each(x, z, visit) {
    const a = Math.floor(x / this.wide);
    const b = Math.floor(z / this.wide);
    for (let p = a - 1; p <= a + 1; p += 1) {
      for (let q = b - 1; q <= b + 1; q += 1) {
        if (!this.done.has(p * KEY + q)) {
          this.open(p, q);
        }
      }
    }
    this.visit = visit;
    super.each(x, z, this.pass);
  }

  /* A look along the ground, which nothing but what is in the way stops. */
  ray(x, z, dx, dz, most) {
    const { slack, x: px } = this;
    this.slack = 0;
    this.x = NaN;
    const far = super.ray(x, z, dx, dz, most);
    this.slack = slack;
    this.x = px;
    return far;
  }
}
