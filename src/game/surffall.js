/*
 * surffall.js: coming off a big wave. The surfer and the board as two bodies in
 * the water (./afloat.js), tied to each other by a leash, and the water of a
 * wave as something that goes somewhere and takes them with it.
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

import { Afloat } from './afloat.js';

const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));

/*
 * HOW THE WATER OF A WAVE GOES, at a place in it. In the wave's own frame it
 * runs in along the flat, up the face and over, at the speed Bernoulli has it
 * (`q` in ../maps/surf/wave.js), and the wave comes on at its own: so over the
 * ground it stands still out on the flat, goes up and in on the face, and in and
 * down in the lip. Down in it all of that dies away. Where it has broken there is
 * a roller as well: water going in nearly as fast as the wave does, turning over
 * and over, and half of it air, which holds nobody up.
 */
export class Waters {
  constructor() {
    this.P = {};
    this.Q = {};
    this.u = 0;
    this.k = NaN;
    this.top = 0;
    /* how white it is there, 0 to 1 */
    this.white = 0;
  }

  /* Into `out` { top, vx, vy, vz, thin } for (x, y, z) at t. */
  at(brk, x, y, z, t, out) {
    const D = brk.depth(x, y, z, t);
    const { k, wet } = D;
    const top = wet ? D.top : D.under;
    this.wet = wet;
    /* the surface that is nearest, and how far in from it this is: looked for
     * from where it was, and from what is straight over or under, for from
     * inside a wave there is a nearest place on either side of it */
    const u0 = brk.nearest(k, x, y, z, t, wet ? D.u : D.v);
    const { P } = this;
    brk.point(P, k, u0, z, t);
    if (this.k === k && Math.abs(this.u - u0) > 1.5) {
      const u1 = brk.nearest(k, x, y, z, t, this.u);
      brk.point(this.Q, k, u1, z, t);
      if (Math.hypot(this.Q.x - x, this.Q.y - y) < Math.hypot(P.x - x, P.y - y)) {
        this.u = u1;
        this.P = this.Q;
        this.Q = P;
      } else {
        this.u = u0;
      }
    } else {
      this.u = u0;
    }
    this.k = k;
    return this.flow(brk, x, y, z, t, wet, top, out);
  }

  flow(brk, x, y, z, t, wet, top, out) {
    const { P } = this;
    const H = Math.max(1, P.h);
    const c = brk.speed;
    const deep = wet ? Math.max(0, Math.min(top - y, Math.hypot(P.x - x, P.y - y))) : 0;
    /* As good as level where it is, whichever way the nearest of it faces: a
     * lip is water with air on both sides, and nobody is ten metres down in it
     * for all the height of it over them. */
    out.top = wet ? y + deep : top;
    this.top = out.top;
    /* and under where the flat is it is still, whatever goes by over it */
    const still = y < 0 ? Math.exp(y / (0.22 * H)) : 1;
    const with_ = Math.exp(-deep / (0.45 * H)) * still;
    out.vx = (c + P.q * P.tx) * with_;
    out.vy = P.q * P.ty * with_;
    out.vz = 0;
    const white = clamp(P.foam * 1.2 - 0.1, 0, 1) * clamp((P.ph - 0.7) / 0.6, 0, 1) * Math.exp(-deep / (0.3 * H)) * still;
    this.white = white;
    if (white > 0.01) {
      /* eddies the size of the roller and of a body, going round as fast as it
       * takes them to go by */
      const a = 2.4 / H;
      const b = 1.9;
      const w = c * a * 0.55;
      const X = x - c * 0.8 * t;
      const e = 0.24 * c * white;
      const s = Math.sin(a * X + w * t + 0.7 * z * a);
      const o = Math.cos(a * y * 1.3 + w * t + z * a);
      out.vx += (c * 0.86 + e * o - out.vx) * white;
      out.vy = out.vy * (1 - white) + e * (s + 0.35 * Math.sin(b * X + 5 * t));
      out.vz += e * 0.6 * Math.sin(a * z + 0.8 * w * t + b * 0.5 * y);
    }
    out.thin = 1 - 0.3 * white;
    return out;
  }
}

/*
 * SOMEBODY ON A BIG WAVE: 84 kg with the suit on, a little lighter than the
 * water they push away, and a vest that blows up when its cord is pulled, which
 * is what brings a big wave surfer up and is worn for nothing else. x is the
 * way their chest faces, y up them, and nought is the middle of their weight,
 * by the hips. Each pad: where, litres, and how broad from in front, from over
 * them and from the side; and then what each passes on to the rest
 * before it bends, N, for nobody falls like a plank.
 */
const BODY = {
  mass: 84,
  turn: [18, 2.6, 18.5],
  /* the water that has to go with them: as much as they are, across, and next to
   * none head first */
  along: 0.65,
  pads: [
    [0.02, 0.8, 0, 6, 0.03, 0.03, 0.03, 0.12, 500],
    [0.0, 0.42, 0, 31, 0.2, 0.09, 0.13, 0.15, 2900],
    [0.0, 0.04, 0, 20, 0.15, 0.06, 0.1, 0.15, 3000],
    [0.03, -0.4, 0.1, 9, 0.07, 0.02, 0.07, 0.1, 700],
    [0.03, -0.4, -0.1, 9, 0.07, 0.02, 0.07, 0.1, 700],
    [-0.02, -0.85, 0.1, 4.5, 0.06, 0.03, 0.05, 0.08, 350],
    [-0.02, -0.85, -0.1, 4.5, 0.06, 0.03, 0.05, 0.08, 350],
    /* an arm out to each side */
    [0.05, 0.6, 0.55, 2.6, 0.06, 0.05, 0.02, 0.07, 180],
    [0.05, 0.6, -0.55, 2.6, 0.06, 0.05, 0.02, 0.07, 180],
    /* the vest: nothing, until its cord is pulled */
    [0.12, 0.45, 0, 0, 0, 0, 0, 0.14],
  ],
};
const VEST = 9 * 9 + 3;
const VEST_L = 34;
/* and what hands and feet add once they know which way is up, N */
const SWIMS = 150;
/* how long under it is before a hand has found the cord, and how long it takes
 * to fill, s */
const CORD = 0.35;
const FILLS = 0.4;

/* THE BOARD: a tow board, 7 kg with 40 litres in it, broad from over it and an
 * edge from anywhere else, and its fins under the tail. Its x is its nose. */
const BOARD = {
  mass: 7,
  turn: [0.22, 2.9, 2.8],
  along: 0.9,
  pads: [
    [0.95, 0.06, 0, 4, 0.004, 0.16, 0.03, 0.07],
    [0.42, 0, 0.12, 7, 0.003, 0.2, 0.02, 0.05],
    [0.42, 0, -0.12, 7, 0.003, 0.2, 0.02, 0.05],
    [-0.3, 0, 0.13, 8, 0.003, 0.22, 0.02, 0.05],
    [-0.3, 0, -0.13, 8, 0.003, 0.22, 0.02, 0.05],
    [-0.92, 0, 0, 5, 0.004, 0.14, 0.02, 0.05],
    [-0.88, -0.1, 0, 0.3, 0.001, 0.002, 0.05, 0.08],
  ],
};

/* where the leash is made fast, on the board and on the ankle, m; how long it
 * is, what it pulls for each metre more, N, and what it gives back */
const TAIL = [-1.0, 0.02, 0];
const ANKLE = [-0.05, -1.02, -0.1];
const LEASH = 2.9;
const PULLS = 600;
const EASES = 45;
/* and what it takes to break it, N, which a big wave often has */
const SNAPS = 1900;
/* THE FEET ARE IN STRAPS, and what comes up through them is what legs that
 * give will pass on, N a foot. A strap lets go: that much of it for so
 * long, or in any case a little after they are off balance, s */
const HOLDS = 9000;
const LIMIT = 400;
const LETS_GO = 0.1;
const SLIPS = 0.05;

/* From the deck, which is where a surfer is, to the middle of their weight, m:
 * the figure stands 1.18 of life. */
const UP = 1.12;

const Q = [0, 0, 0, 1];
/* The turn that has x along f and y along n, both unit and square. */
function turnOf(fx, fy, fz, nx, ny, nz) {
  const sx = fy * nz - fz * ny;
  const sy = fz * nx - fx * nz;
  const sz = fx * ny - fy * nx;
  const tr = fx + ny + sz;
  let s;
  if (tr > 0) {
    s = Math.sqrt(tr + 1) * 2;
    Q[3] = s / 4;
    Q[0] = (nz - sy) / s;
    Q[1] = (sx - fz) / s;
    Q[2] = (fy - nx) / s;
  } else if (fx > ny && fx > sz) {
    s = Math.sqrt(1 + fx - ny - sz) * 2;
    Q[3] = (nz - sy) / s;
    Q[0] = s / 4;
    Q[1] = (nx + fy) / s;
    Q[2] = (sx + fz) / s;
  } else if (ny > sz) {
    s = Math.sqrt(1 + ny - fx - sz) * 2;
    Q[3] = (sx - fz) / s;
    Q[0] = (nx + fy) / s;
    Q[1] = s / 4;
    Q[2] = (sy + nz) / s;
  } else {
    s = Math.sqrt(1 + sz - fx - ny) * 2;
    Q[3] = (fy - nx) / s;
    Q[0] = (sx + fz) / s;
    Q[1] = (sy + nz) / s;
    Q[2] = s / 4;
  }
  return Q;
}

const A = [0, 0, 0];
const C = [0, 0, 0];
const V = [0, 0, 0];
const W = [0, 0, 0];

/*
 * A FALL: the two of them, from how they were going when it went wrong. Nobody
 * is thrown by a number: the feet are in the straps for a moment yet, so when
 * the board stops the rest of them goes on over it, and when the lip or the
 * white water has them it is that water that takes them.
 */
export class Fall {
  constructor() {
    this.body = new Afloat({ ...BODY, step: 1 / 480 });
    this.board = new Afloat({ ...BOARD, step: 1 / 480 });
    this.seaA = new Waters();
    this.seaB = new Waters();
    this.wantA = (x, y, z, out) => this.seaA.at(this.brk, x, y, z, this.t, out);
    this.wantB = (x, y, z, out) => this.seaB.at(this.brk, x, y, z, this.t, out);
    /* where the board is, for whoever draws it: its middle, its nose, its deck */
    this.at = new Float64Array(9);
  }

  /* `m` is a SurfModel, or anything with its place, its way, nose and deck. */
  start(m, brk, t) {
    this.brk = brk;
    this.t = t;
    this.s = 0;
    this.on = true;
    this.full = 0;
    this.snapped = false;
    this.under = 0;
    this.pulled = -1;
    this.wetFrom = -1;
    this.hitE = 0;
    this.body.pads[VEST] = 0;
    const { body, board } = this;
    const q = turnOf(m.fx, m.fy, m.fz, m.nx, m.ny, m.nz);
    /* round with the board they were turning */
    const yaw = m.yaw || 0;
    board.put(m.x, m.y, m.z, m.vx, m.vy, m.vz, q, 0, yaw, 0);
    body.put(m.x + m.nx * UP, m.y + m.ny * UP, m.z + m.nz * UP, m.vx, m.vy, m.vz, q, 0, yaw, 0);
    for (const s of [this.seaA, this.seaB]) {
      s.k = m.k === undefined ? NaN : m.k;
      s.u = m.u === undefined ? 40 : m.u;
    }
    this.keep();
  }

  keep() {
    const { at, board: b } = this;
    at[0] = b.x;
    at[1] = b.y;
    at[2] = b.z;
    const { R } = b;
    at[3] = R[0];
    at[4] = R[3];
    at[5] = R[6];
    at[6] = R[1];
    at[7] = R[4];
    at[8] = R[7];
  }

  /* A place on a body, and how fast it goes, the world's. */
  static spot(b, p, at, v) {
    const { R } = b;
    const x = R[0] * p[0] + R[1] * p[1] + R[2] * p[2];
    const y = R[3] * p[0] + R[4] * p[1] + R[5] * p[2];
    const z = R[6] * p[0] + R[7] * p[1] + R[8] * p[2];
    const ox = R[0] * b.wx + R[1] * b.wy + R[2] * b.wz;
    const oy = R[3] * b.wx + R[4] * b.wy + R[5] * b.wz;
    const oz = R[6] * b.wx + R[7] * b.wy + R[8] * b.wz;
    at[0] = b.x + x;
    at[1] = b.y + y;
    at[2] = b.z + z;
    v[0] = b.vx + oy * z - oz * y;
    v[1] = b.vy + oz * x - ox * z;
    v[2] = b.vz + ox * y - oy * x;
  }

  tie(p, q, rest, k, c, limit) {
    const { body, board } = this;
    Fall.spot(body, p, A, V);
    Fall.spot(board, q, C, W);
    const dx = C[0] - A[0];
    const dy = C[1] - A[1];
    const dz = C[2] - A[2];
    const l = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (l <= rest || l < 1e-6) {
      return 0;
    }
    const ux = dx / l;
    const uy = dy / l;
    const uz = dz / l;
    const apart = (W[0] - V[0]) * ux + (W[1] - V[1]) * uy + (W[2] - V[2]) * uz;
    const f = clamp(k * (l - rest) + c * apart, 0, limit);
    body.pull(p[0], p[1], p[2], ux * f, uy * f, uz * f);
    board.pull(q[0], q[1], q[2], -ux * f, -uy * f, -uz * f);
    return f;
  }

  /* On by dt s, to t. */
  step(dt, t) {
    this.t = t;
    this.s += dt;
    const { body, board } = this;
    body.letGo();
    board.letGo();
    if (this.on) {
      let most = 0;
      for (const [x, z] of FEET) {
        FOOT[0] = x;
        FOOT[2] = z;
        FOOT[1] = -UP;
        DECK[0] = x;
        DECK[2] = z;
        most = Math.max(most, this.tie(FOOT, DECK, 0.01, HOLDS, 160, LIMIT));
      }
      this.full = most >= LIMIT ? this.full + dt : 0;
      if (this.full > SLIPS || this.s > LETS_GO) {
        this.on = false;
      }
    }
    if (this.pulled >= 0 && this.under > 0) {
      body.pull(0, 0.5, 0, 0, SWIMS, 0);
    }
    if (!this.on && !this.snapped) {
      this.snapped = this.tie(ANKLE, TAIL, LEASH, PULLS, EASES, 2200) > SNAPS;
    }
    const had = body.given;
    body.step(dt, this.wantA);
    board.step(dt, this.wantB);
    if (this.wetFrom < 0 && body.under > 0.25) {
      this.wetFrom = this.s;
    }
    if (this.wetFrom >= 0 && this.s - this.wetFrom < 0.15) {
      this.hitE += body.given - had;
    }
    /* the vest */
    const head = this.headUp();
    this.under = head < 0 ? this.under + dt : 0;
    if (this.pulled < 0 && this.under > CORD) {
      this.pulled = this.s;
    }
    if (this.pulled >= 0) {
      body.pads[VEST] = VEST_L * Math.min(1, (this.s - this.pulled) / FILLS);
    }
    this.keep();
  }

  /* Somebody else in a room, who is only heard of: they are where they are said
   * to be, and it is their board alone that is worked out here. */
  follow(m, dt, t) {
    this.t = t;
    const { body, board } = this;
    const q = turnOf(m.fx, m.fy, m.fz, m.nx, m.ny, m.nz);
    for (let i = 0; i < 4; i += 1) {
      body.q[i] = q[i];
    }
    body.axes();
    body.x = m.x + m.nx * UP;
    body.y = m.y + m.ny * UP;
    body.z = m.z + m.nz * UP;
    body.vx = m.vx;
    body.vy = m.vy;
    body.vz = m.vz;
    board.letGo();
    body.letGo();
    this.tie(ANKLE, TAIL, LEASH, PULLS, EASES, 2200);
    board.step(dt, this.wantB);
    this.keep();
  }

  /* How far their head is over the water, m; under it, less than nothing. */
  headUp() {
    const b = this.body;
    return b.y + b.R[4] * 0.84 + b.R[3] * 0.05 - b.sea.top;
  }
}
const FEET = [[0.27, 0], [-0.27, 0]];
const FOOT = [0, 0, 0];
const DECK = [0, 0.02, 0];

export { UP as WAIST };
/* Where each end of the leash is on what is drawn: up from the deck the figure
 * stands on, and on the board. */
export const LEASH_AT = { ankle: [ANKLE[0], ANKLE[1] + UP, ANKLE[2]], tail: TAIL, long: LEASH };
