/*
 * tumble.js: what happens to a rider and a bike once they have parted, for
 * the eye only. src/game/ridemodel.js says that somebody fell, how fast and
 * why, and when they are put back; nothing here is read by a run.
 *
 * TWO BODIES OF POINTS. The rider is thirteen, hips, shoulders, head, elbows,
 * hands, knees and ankles, and the bike is seven, its axles, grips, saddle
 * and pedals. Each point goes on the way it was going, is pulled by gravity
 * and is then put back to where its bones let it be, 240 times a second
 * (position based dynamics). So nobody lies the same way twice, and nothing
 * here is a pose: a limb is where the fall left it.
 *
 * NOBODY IS PUSHED. A fall begins with what the run had: where the bike and
 * every limb were, how fast it was going and falling, and how fast it was
 * turning. The rest is what it meets. The hands are on the grips and the feet
 * on the pedals, and each lets go when it is pulled harder than it can hold,
 * so a wheel stopped by a wall is what throws a rider over the bars, a heavy
 * landing is what folds them onto the bike, and one landed across the way it is
 * going catches its tyres and goes over the high side. A wheel rolls along
 * itself and grips across itself, so a bike let go of runs on by itself for as
 * long as it stands up.
 *
 * A RIDER IS NOT A SACK. In the air they reach for the ground and draw their
 * knees up; once they have hit it they only hold their head, and that wears
 * off. Knees and elbows bend one way.
 *
 * No browser in it. Metres, seconds, y up.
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

import {
  AXLE_F, AXLE_R, BB, CRANK, FORE, GRIP, HIP_Z, PEDAL_Z, SHIN, SHOULDER_Z, THIGH, TRUNK, UPPER,
} from './rig.js';
import { WHEEL_R } from './shocks.js';

/* The rider's points, then the bike's. R is the right hand one of a pair. */
export const HIPR = 0;
export const HIPL = 1;
export const SHOR = 2;
export const SHOL = 3;
export const SKULL_AT = 4;
export const ELBR = 5;
export const ELBL = 6;
export const HANR = 7;
export const HANL = 8;
export const KNER = 9;
export const KNEL = 10;
export const ANKR = 11;
export const ANKL = 12;
export const BODY_N = 13;
const FRONT = 13;
const REAR = 14;
const BARR = 15;
const BARL = 16;
const SEAT = 17;
const PEDR = 18;
const PEDL = 19;
const N = 20;

/* How big round each is, and how heavy, kg: 76 of rider and 17 of bike. */
const SIZE = [0.115, 0.115, 0.1, 0.1, 0.145, 0.05, 0.05, 0.045, 0.045, 0.065, 0.065, 0.075, 0.075, 0, 0, 0.03, 0.03, 0.05, 0.03, 0.03];
const MASS = [13, 13, 12, 12, 6, 2, 2, 1.1, 1.1, 5, 5, 2.4, 2.4, 3.6, 4.6, 1.6, 1.6, 3.2, 1.4, 1.4];
const W = MASS.map((m) => 1 / m);

/* The bike's points on a bike stood still, in its own frame. */
export const BIKE_AT = [
  AXLE_F, AXLE_R, GRIP, [GRIP[0], GRIP[1], -GRIP[2]], [-0.2, 0.93, 0], [BB[0] + CRANK * 0.7, BB[1] - 0.05, PEDAL_Z + 0.04], [BB[0] - CRANK * 0.7, BB[1] + 0.05, -PEDAL_Z - 0.04],
];

const STEP = 1 / 240;
const G = 9.81;
const ROUNDS = 5;
const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));

/* What holds the rider together: [a, b, length, how stiff, 'at least' 1]. */
const TRUNK_X = Math.sqrt(TRUNK * TRUNK + (HIP_Z + SHOULDER_Z) * (HIP_Z + SHOULDER_Z));
const TRUNK_S = Math.sqrt(TRUNK * TRUNK + (SHOULDER_Z - HIP_Z) * (SHOULDER_Z - HIP_Z));
const JOINTS = [
  [HIPR, HIPL, 2 * HIP_Z, 1, 0], [SHOR, SHOL, 2 * SHOULDER_Z, 1, 0],
  /* a back bends and twists a little and never stretches */
  [HIPR, SHOR, TRUNK_S, 0.5, 0], [HIPL, SHOL, TRUNK_S, 0.5, 0], [HIPR, SHOL, TRUNK_X, 0.5, 0], [HIPL, SHOR, TRUNK_X, 0.5, 0],
  [SKULL_AT, SHOR, 0.31, 0.7, 0], [SKULL_AT, SHOL, 0.31, 0.7, 0], [SKULL_AT, HIPR, 0.6, 0.35, 1], [SKULL_AT, HIPL, 0.6, 0.35, 1],
  [SHOR, ELBR, UPPER, 1, 0], [SHOL, ELBL, UPPER, 1, 0], [ELBR, HANR, FORE, 1, 0], [ELBL, HANL, FORE, 1, 0],
  [HIPR, KNER, THIGH, 1, 0], [HIPL, KNEL, THIGH, 1, 0], [KNER, ANKR, SHIN, 1, 0], [KNEL, ANKL, SHIN, 1, 0],
  /* how far a joint folds, and what does not go through what */
  [HIPR, ANKR, 0.36, 0.6, 1], [HIPL, ANKL, 0.36, 0.6, 1], [SHOR, HANR, 0.2, 0.5, 1], [SHOL, HANL, 0.2, 0.5, 1],
  [KNER, SHOR, 0.24, 0.5, 1], [KNEL, SHOL, 0.24, 0.5, 1], [KNER, KNEL, 0.15, 0.5, 1], [ANKR, ANKL, 0.15, 0.5, 1],
  [KNER, HIPL, 0.36, 0.4, 1], [KNEL, HIPR, 0.36, 0.4, 1], [ELBR, SHOL, 0.3, 0.4, 1], [ELBL, SHOR, 0.3, 0.4, 1], [HANR, SKULL_AT, 0.17, 0.5, 1], [HANL, SKULL_AT, 0.17, 0.5, 1],
  [HANR, HIPR, 0.19, 0.4, 1], [HANL, HIPL, 0.19, 0.4, 1], [ELBR, HIPR, 0.17, 0.4, 1], [ELBL, HIPL, 0.17, 0.4, 1], [KNER, SKULL_AT, 0.22, 0.4, 1], [KNEL, SKULL_AT, 0.22, 0.4, 1],
];
/* The bike is stiff: every point to every other. */
for (let a = 0; a < 7; a += 1) {
  for (let b = a + 1; b < 7; b += 1) {
    const p = BIKE_AT[a];
    const q = BIKE_AT[b];
    JOINTS.push([FRONT + a, FRONT + b, Math.sqrt((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2), 1, 0]);
  }
}

/* A rider in the air: hands out in front of the head, knees drawn up. And one
 * that has hit: curled, arms up round it. In the trunk's own frame, off the
 * near shoulder or hip: up the back, out of the chest, out to the side. */
const REACHING = [[ELBR, 0.12, 0.24, 0.1], [HANR, 0.32, 0.36, 0.03], [KNER, -0.26, 0.32, 0.08], [ANKR, -0.62, 0.12, 0.09]];
const CURLED = [[ELBR, 0.02, 0.26, 0.1], [HANR, 0.2, 0.22, -0.04], [KNER, -0.3, 0.3, 0.1], [ANKR, -0.62, 0.04, 0.12]];

/* What a hand can hold on with and what a shoe is kept on its pedal with, N,
 * each taken over HOLD_S: a knock is not a pull. */
const HAND_N = 620;
const FOOT_N = 160;
const HOLD_S = 0.02;
/* How fast either comes back up off the ground, m/s. */
const UP_MOST = 4.6;
/* And what a leg and an arm push with against a landing, N. */
const LEG_N = 2000;
const ARM_N = 450;
/* The ground off the trail is soft and deep in things: a front wheel turned
 * into it at speed digs in, for this long, s, with this much of its load. */
const DUG_S = 0.16;
const DUG = 0.85;
/* The ground is not smooth: how far what is under a point leans, as a rise a
 * metre, and how big a lump of it is, metres. */
const LUMPS = 0.13;
const LUMP_M = 0.35;

/* From -1 to 1 by the lump, the same for everybody who sees it. */
function lump(x, z, k) {
  const v = Math.sin(Math.floor(x / LUMP_M) * 12.9898 + Math.floor(z / LUMP_M) * 78.233 + k * 37.719) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;
}

/* The bike as four balls to a body: [point, point, how big round], a ball
 * half way between its two. */
const BALLS = [[FRONT, FRONT, 0.27], [REAR, REAR, 0.27], [SEAT, FRONT, 0.2], [BARR, BARL, 0.14]];

export class Tumble {
  constructor() {
    this.p = new Float64Array(N * 3);
    this.q = new Float64Array(N * 3);
    this.v = new Float64Array(N * 3);
    /* between two steps, for the picture */
    this.now = new Float64Array(N * 3);
    this.joints = new Float64Array(BODY_N * 3);
    this.bike = new Float64Array(16);
    this.hits = [];
    this.boxes = [];
    this.n = new Float64Array(3);
    this.on = false;
    this.t = 0;
    this.steps = 0;
  }

  /*
   * `M` the bike's own matrix (sixteen, by columns) and `at` the thirteen
   * joints in the world, both as last drawn; `f` the fall: v how fast it went
   * the way (hx, hz), vy how fast up, `spin` how fast it was turning in the
   * world, rad/s, and `dug` if it was off the trail; `floor(x, z)` the ground
   * and `boxes` what stands near, [x0, y0, z0, x1, y1, z1] each, with a
   * `rod` { a, b, r } on one that is round.
   */
  start(M, at, f, hx, hz, floor, boxes) {
    const { p, q, v } = this;
    this.on = true;
    this.t = 0;
    this.steps = 0;
    this.floor = floor;
    this.boxes = boxes || [];
    this.hits.length = 0;
    this.struck = -1;
    this.off = -1;
    this.dug = Boolean(f.dug);
    this.rose = clamp(f.vy || 0, 0, 12);
    if (this.back) {
      this.back.length = 0;
    }
    for (let i = 0; i < BODY_N * 3; i += 1) {
      p[i] = at[i];
    }
    for (let i = 0; i < 7; i += 1) {
      const [x, y, z] = BIKE_AT[i];
      for (let k = 0; k < 3; k += 1) {
        p[(FRONT + i) * 3 + k] = M[k] * x + M[4 + k] * y + M[8 + k] * z + M[12 + k];
      }
    }
    /* its nose in what stopped it: all of it back out to where it met it */
    for (let k = 0; k < 8 && floor(p[FRONT * 3], p[FRONT * 3 + 2]) - p[FRONT * 3 + 1] > 0.15; k += 1) {
      for (let i = 0; i < N; i += 1) {
        p[i * 3] -= hx * 0.2;
        p[i * 3 + 2] -= hz * 0.2;
      }
    }
    for (let i = 0; i < N; i += 1) {
      v[i * 3] = hx * f.v;
      v[i * 3 + 1] = clamp(f.vy || 0, -22, 12);
      v[i * 3 + 2] = hz * f.v;
    }
    const w = f.spin || [0, 0, 0];
    this.turn(0, N, M[12] + M[4] * 0.85, M[13] + M[5] * 0.85, M[14] + M[6] * 0.85, w[0], w[1], w[2]);
    /* what each hand and foot has hold of, and how hard it is being pulled */
    this.held = [[HANR, BARR, HAND_N], [HANL, BARL, HAND_N], [ANKR, PEDR, FOOT_N], [ANKL, PEDL, FOOT_N]].map(([a, b, most]) => ({
      a, b, most, d: Math.sqrt((p[a * 3] - p[b * 3]) ** 2 + (p[a * 3 + 1] - p[b * 3 + 1]) ** 2 + (p[a * 3 + 2] - p[b * 3 + 2]) ** 2), pull: 0, now: 0, on: true,
    }));
    /* the bars go over to the side it lies down on */
    this.flop = M[9] > 0 ? 0.7 : -0.7;
    q.set(p);
    this.now.set(p);
    this.nearest();
    this.settle();
  }

  /* Points a to b given a turn (wx, wy, wz) about a place. */
  turn(a, b, x, y, z, wx, wy, wz) {
    const { p, v } = this;
    for (let i = a * 3; i < b * 3; i += 3) {
      const dx = p[i] - x;
      const dy = p[i + 1] - y;
      const dz = p[i + 2] - z;
      v[i] += wy * dz - wz * dy;
      v[i + 1] += wz * dx - wx * dz;
      v[i + 2] += wx * dy - wy * dx;
    }
  }

  middle() {
    const p = this.now;
    const s = this.p;
    const from = this.steps ? p : s;
    const o = this.mid || (this.mid = [0, 0, 0]);
    for (let k = 0; k < 3; k += 1) {
      o[k] = (from[k] + from[3 + k] + from[6 + k] + from[9 + k]) / 4;
    }
    return o;
  }

  /* On to `t` seconds after the fall: whole steps, and the picture between
   * the last two. */
  to(t) {
    const most = Math.min(t, 6);
    while (this.steps * STEP < most) {
      this.step();
      this.steps += 1;
    }
    this.t = t;
    const u = clamp(1 - (this.steps * STEP - most) / STEP, 0, 1);
    for (let i = 0; i < N * 3; i += 1) {
      this.now[i] = this.q[i] + (this.p[i] - this.q[i]) * u;
    }
    this.settle();
  }

  step() {
    const { p, q, v } = this;
    const h = STEP;
    const t = this.steps * h;
    this.brace();
    for (let i = 0; i < N; i += 1) {
      const o = i * 3;
      v[o + 1] -= G * h;
      for (let k = 0; k < 3; k += 1) {
        q[o + k] = p[o + k];
        p[o + k] += v[o + k] * h;
      }
    }
    this.muscle(t);
    for (let round = 0; round < ROUNDS; round += 1) {
      for (let j = 0; j < this.held.length; j += 1) {
        const c = this.held[j];
        if (c.on) {
          c.now += this.link(c.a, c.b, c.d, 0.8, 0);
        }
      }
      for (let j = 0; j < JOINTS.length; j += 1) {
        const c = JOINTS[j];
        this.link(c[0], c[1], c[2], c[3], c[4]);
      }
      this.hinge(HIPR, KNER, ANKR, 1, 0.5);
      this.hinge(HIPL, KNEL, ANKL, 1, 0.5);
      this.hinge(SHOR, ELBR, HANR, -1, 0.25);
      this.hinge(SHOL, ELBL, HANL, -1, 0.25);
    }
    this.grip(t);
    this.apart();
    let on = 0;
    for (let i = 0; i < N; i += 1) {
      on += this.lands(i, t) ? 1 : 0;
    }
    /* what is left of the speed: the air's share, and the give in a body */
    const rest = on > 5 ? 1 - 2.2 * h : 1 - 0.05 * h;
    this.speeds(0, BODY_N, 4, 9, rest);
    this.speeds(FRONT, N, 2, 9, rest);
    this.bounce();
  }

  /* How fast points a to b go after a step, none of them flung more than
   * `most` m/s past what the first `n`, the heavy ones, go at. */
  speeds(a, b, n, most, rest) {
    const { p, q, v } = this;
    const m = this.mean || (this.mean = [0, 0, 0]);
    for (let k = 0; k < 3; k += 1) {
      m[k] = 0;
      for (let i = a; i < a + n; i += 1) {
        m[k] += (p[i * 3 + k] - q[i * 3 + k]) / (n * STEP);
      }
    }
    /* a body gives and a bike has springs: neither comes off the ground faster
     * than UP_MOST unless it was going up already */
    const up = Math.min(0, Math.max(UP_MOST, this.rose) - m[1]);
    for (let o = a * 3; o < b * 3; o += 3) {
      const x = (p[o] - q[o]) / STEP - m[0];
      const y = (p[o + 1] - q[o + 1]) / STEP - m[1];
      const z = (p[o + 2] - q[o + 2]) / STEP - m[2];
      const l = Math.sqrt(x * x + y * y + z * z);
      const k = l > most ? most / l : 1;
      v[o] = (m[0] + x * k) * rest;
      v[o + 1] = (m[1] + up + y * k) * rest;
      v[o + 2] = (m[2] + z * k) * rest;
    }
  }

  link(a, b, d, k, least) {
    const { p } = this;
    const i = a * 3;
    const j = b * 3;
    const dx = p[j] - p[i];
    const dy = p[j + 1] - p[i + 1];
    const dz = p[j + 2] - p[i + 2];
    const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
    if (least && l > d) {
      return 0;
    }
    /* what only may not be nearer is eased apart, not thrown */
    const by = least ? Math.max(-0.008, (l - d) * k) : (l - d) * k;
    const e = by / l / (W[a] + W[b]);
    const wa = W[a] * e;
    const wb = W[b] * e;
    p[i] += dx * wa;
    p[i + 1] += dy * wa;
    p[i + 2] += dz * wa;
    p[j] -= dx * wb;
    p[j + 1] -= dy * wb;
    p[j + 2] -= dz * wb;
    /* how hard that pulled, N, over the step; a push is under nought */
    return e * l / (STEP * STEP);
  }

  /* A hand or a foot pulled off what it had. */
  grip(t) {
    for (let j = 0; j < this.held.length; j += 1) {
      const c = this.held[j];
      if (!c.on) {
        continue;
      }
      /* a hand holds against a push as well, and a foot is pushed for nothing */
      const n = j < 2 ? Math.abs(c.now) : Math.max(0, c.now);
      c.pull += (n - c.pull) * (STEP / HOLD_S);
      c.now = 0;
      if (c.pull > c.most) {
        c.on = false;
        /* one hand is not enough for long, nor are two with both feet off */
        for (const h of this.held) {
          h.most *= j < 2 ? 0.5 : 0.75;
        }
        if (this.off < 0 && j < 2) {
          this.off = t;
        }
      }
    }
  }

  /* The trunk's own frame into this.f: right, up it, out of the chest. */
  trunk() {
    const { p } = this;
    const f = this.f || (this.f = new Float64Array(9));
    for (let k = 0; k < 3; k += 1) {
      f[k] = (p[k] - p[3 + k]) * 1.2 + (p[6 + k] - p[9 + k]);
      f[3 + k] = p[6 + k] + p[9 + k] - p[k] - p[3 + k];
    }
    let l = 1 / (Math.sqrt(f[3] * f[3] + f[4] * f[4] + f[5] * f[5]) || 1);
    f[3] *= l;
    f[4] *= l;
    f[5] *= l;
    const d = f[0] * f[3] + f[1] * f[4] + f[2] * f[5];
    f[0] -= f[3] * d;
    f[1] -= f[4] * d;
    f[2] -= f[5] * d;
    l = 1 / (Math.sqrt(f[0] * f[0] + f[1] * f[1] + f[2] * f[2]) || 1);
    f[0] *= l;
    f[1] *= l;
    f[2] *= l;
    /* up across right is out of the chest */
    f[6] = f[4] * f[2] - f[5] * f[1];
    f[7] = f[5] * f[0] - f[3] * f[2];
    f[8] = f[3] * f[1] - f[4] * f[0];
    return f;
  }

  /* A joint on the wrong side of the line between its limb's two ends is
   * brought back over it: way 1 for a knee, out in front, -1 for an elbow. */
  hinge(a, j, b, way, k) {
    const { p, f } = this;
    const A = a * 3;
    const J = j * 3;
    const B = b * 3;
    let wx = p[B] - p[A];
    let wy = p[B + 1] - p[A + 1];
    let wz = p[B + 2] - p[A + 2];
    const l = 1 / (Math.sqrt(wx * wx + wy * wy + wz * wz) || 1);
    wx *= l;
    wy *= l;
    wz *= l;
    let nx = (f[1] * wz - f[2] * wy) * way;
    let ny = (f[2] * wx - f[0] * wz) * way;
    let nz = (f[0] * wy - f[1] * wx) * way;
    const m = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (m < 0.35) {
      return;
    }
    nx /= m;
    ny /= m;
    nz /= m;
    const e = (p[J] - p[A]) * nx + (p[J + 1] - p[A + 1]) * ny + (p[J + 2] - p[A + 2]) * nz;
    if (e > 0.015) {
      return;
    }
    /* a little a round: turned right over it would whip */
    const c = Math.min(0.004, (0.015 - e) * k) / (W[j] + 0.25 * (W[a] + W[b]));
    p[J] += nx * c * W[j];
    p[J + 1] += ny * c * W[j];
    p[J + 2] += nz * c * W[j];
    for (const E of [a, b]) {
      const o = E * 3;
      p[o] -= nx * c * W[E] * 0.5;
      p[o + 1] -= ny * c * W[E] * 0.5;
      p[o + 2] -= nz * c * W[E] * 0.5;
    }
  }

  /* Legs and arms take what they can of a landing for as long as the feet and
   * hands are on something: against the closing, and never past stopping it. */
  brace() {
    const { p, v } = this;
    for (let j = 0; j < this.held.length; j += 1) {
      const c = this.held[j];
      if (!c.on) {
        continue;
      }
      const a = c.a * 3;
      const b = (j < 2 ? SHOR : HIPR) * 3 + (j % 2) * 3;
      const dx = p[b] - p[a];
      const dy = p[b + 1] - p[a + 1];
      const dz = p[b + 2] - p[a + 2];
      const l = 1 / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1);
      const near = -((v[b] - v[a]) * dx + (v[b + 1] - v[a + 1]) * dy + (v[b + 2] - v[a + 2]) * dz) * l;
      if (near <= 0) {
        continue;
      }
      const wa = 1 / 8;
      const wb = 1 / 25;
      const push = Math.min(near / (wa + wb), (j < 2 ? ARM_N : LEG_N) * STEP) * l;
      for (let k = 0; k < 3; k += 1) {
        const d = k === 0 ? dx : (k === 1 ? dy : dz);
        v[b + k] += d * push * wb;
        v[a + k] -= d * push * wa;
        v[c.b * 3 + k] -= d * push * wa;
      }
    }
  }

  /* What a rider still does for themselves. */
  muscle(t) {
    const f = this.trunk();
    if (this.struck < 0 && this.off < 0) {
      return;
    }
    const since = this.struck < 0 ? 0 : t - this.struck;
    const gain = this.struck < 0 ? clamp((t - this.off) * 5, 0, 1) * 7 : 4.5 * Math.max(0, 1 - since / 0.7);
    if (gain <= 0) {
      return;
    }
    const { p } = this;
    const how = this.struck < 0 ? REACHING : CURLED;
    const k = gain * STEP;
    for (let j = 0; j < how.length; j += 1) {
      const [i, up, out, wide] = how[j];
      for (let s = 0; s < 2; s += 1) {
        const o = (i + s) * 3;
        const b = (i === ELBR || i === HANR ? SHOR : HIPR) + s;
        const w = s ? -wide : wide;
        for (let c = 0; c < 3; c += 1) {
          const to = p[b * 3 + c] + f[c] * w + f[3 + c] * up + f[6 + c] * out;
          const e = (to - p[o + c]) * k;
          /* a push has something to push off: the trunk goes the other way */
          const share = W[i] / (W[i] + W[b]);
          p[o + c] += e * share;
          p[b * 3 + c] -= e * (1 - share);
        }
      }
    }
  }

  /* How near each of them is to it to begin with: a rider sat on a bike is
   * nearer than one lying on it. */
  nearest() {
    const { p } = this;
    const room = this.room || (this.room = new Float64Array(BALLS.length * BODY_N));
    BALLS.forEach(([a, c], b) => {
      for (let i = 0; i < BODY_N; i += 1) {
        let s = 0;
        for (let k = 0; k < 3; k += 1) {
          s += (p[i * 3 + k] - (p[a * 3 + k] + p[c * 3 + k]) / 2) ** 2;
        }
        room[b * BODY_N + i] = Math.sqrt(s);
      }
    });
  }

  /* The rider kept out of the bike: a ball for each wheel and one for the
   * frame, against the heavy parts of them. */
  apart() {
    const { p } = this;
    for (let b = 0; b < BALLS.length; b += 1) {
      const [a, c, r] = BALLS[b];
      for (let i = 0; i <= KNEL; i += 1) {
        if (i === ELBR || i === ELBL || i === HANR || i === HANL) {
          continue;
        }
        const o = i * 3;
        const x = (p[a * 3] + p[c * 3]) / 2;
        const y = (p[a * 3 + 1] + p[c * 3 + 1]) / 2;
        const z = (p[a * 3 + 2] + p[c * 3 + 2]) / 2;
        const dx = p[o] - x;
        const dy = p[o + 1] - y;
        const dz = p[o + 2] - z;
        const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        const least = Math.min(r + SIZE[i], this.room[b * BODY_N + i]);
        if (l < least) {
          const e = ((least - l) / l) * 0.12;
          const wi = W[i] / (W[i] + 0.12);
          p[o] += dx * e * wi;
          p[o + 1] += dy * e * wi;
          p[o + 2] += dz * e * wi;
          /* two soft things: half of what parts them comes back as speed */
          this.q[o] += dx * e * wi * 0.5;
          this.q[o + 1] += dy * e * wi * 0.5;
          this.q[o + 2] += dz * e * wi * 0.5;
          for (const j of (a === c ? [a] : [a, c])) {
            const q = j * 3;
            const wj = (1 - wi) / (a === c ? 1 : 2);
            p[q] -= dx * e * wj;
            p[q + 1] -= dy * e * wj;
            p[q + 2] -= dz * e * wj;
          }
        }
      }
    }
  }

  /* A point against the ground and what stands on it. */
  lands(i, t) {
    const { p, q, v, n } = this;
    const o = i * 3;
    const wheel = i === FRONT || i === REAR;
    let r = SIZE[i];
    let flat = 0;
    let ax = 0;
    let ay = 0;
    let az = 0;
    if (wheel) {
      /* across the wheel is grip to grip */
      ax = p[BARR * 3] - p[BARL * 3];
      ay = p[BARR * 3 + 1] - p[BARL * 3 + 1];
      az = p[BARR * 3 + 2] - p[BARL * 3 + 2];
      const l = 1 / (Math.sqrt(ax * ax + ay * ay + az * az) || 1);
      ax *= l;
      ay *= l;
      az *= l;
    }
    let touched = false;
    let y = this.floor(p[o], p[o + 2]);
    /* a face and not a slope: it is run into, and not stepped up on */
    if (y - p[o + 1] > 0.5 && y - this.floor(q[o], q[o + 2]) > 0.4) {
      p[o] = q[o] - (p[o] - q[o]) * 0.2;
      p[o + 2] = q[o + 2] - (p[o + 2] - q[o + 2]) * 0.2;
      this.knock(i, Math.sqrt(v[o] * v[o] + v[o + 2] * v[o + 2]), t);
      y = this.floor(p[o], p[o + 2]);
      touched = true;
    }
    if (p[o + 1] - y < (wheel ? WHEEL_R : r) + 0.25) {
      const e = 0.12;
      n[0] = this.floor(p[o] - e, p[o + 2]) - this.floor(p[o] + e, p[o + 2]);
      n[2] = this.floor(p[o], p[o + 2] - e) - this.floor(p[o], p[o + 2] + e);
      n[0] = clamp(n[0], -0.5, 0.5);
      n[2] = clamp(n[2], -0.5, 0.5);
      n[1] = 2 * e;
      n[0] += lump(p[o], p[o + 2], 1) * LUMPS * 2 * e;
      n[2] += lump(p[o], p[o + 2], 2) * LUMPS * 2 * e;
      const l = 1 / Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]);
      n[0] *= l;
      n[1] *= l;
      n[2] *= l;
      if (wheel) {
        flat = n[0] * ax + n[1] * ay + n[2] * az;
        r = 0.03 + (WHEEL_R - 0.03) * Math.sqrt(Math.max(0, 1 - flat * flat));
      }
      const c = r - (p[o + 1] - y) * n[1];
      if (c > 0) {
        this.press(i, c, wheel, flat, ax, ay, az, t);
        touched = true;
      }
    }
    if (wheel) {
      r = 0.3;
    }
    for (let b = 0; b < this.boxes.length; b += 1) {
      const B = this.boxes[b];
      if (p[o] < B[0] - r || p[o] > B[3] + r || p[o + 1] < B[1] - r || p[o + 1] > B[4] + r || p[o + 2] < B[2] - r || p[o + 2] > B[5] + r) {
        continue;
      }
      let dx = p[o] - clamp(p[o], B[0], B[3]);
      let dy = p[o + 1] - clamp(p[o + 1], B[1], B[4]);
      let dz = p[o + 2] - clamp(p[o + 2], B[2], B[5]);
      const R = B.rod;
      if (R) {
        /* a rail, a post or a trunk: the nearest of its middle, and round */
        const ex = R.b[0] - R.a[0];
        const ey = R.b[1] - R.a[1];
        const ez = R.b[2] - R.a[2];
        const e = ex * ex + ey * ey + ez * ez;
        const u = e > 1e-9 ? clamp(((p[o] - R.a[0]) * ex + (p[o + 1] - R.a[1]) * ey + (p[o + 2] - R.a[2]) * ez) / e, 0, 1) : 0;
        dx = p[o] - R.a[0] - ex * u;
        dy = p[o + 1] - R.a[1] - ey * u;
        dz = p[o + 2] - R.a[2] - ez * u;
      }
      const l = Math.sqrt(dx * dx + dy * dy + dz * dz);
      let c;
      if (R) {
        if (l > r + R.r || l < 1e-6) {
          continue;
        }
        n[0] = dx / l;
        n[1] = dy / l;
        n[2] = dz / l;
        c = r + R.r - l;
      } else if (l > 1e-6) {
        if (l > r) {
          continue;
        }
        n[0] = dx / l;
        n[1] = dy / l;
        n[2] = dz / l;
        c = r - l;
      } else {
        /* inside it: out by the nearest side */
        const out = [p[o] - B[0], B[3] - p[o], p[o + 2] - B[2], B[5] - p[o + 2], B[4] - p[o + 1]];
        let k = 0;
        for (let s = 1; s < 5; s += 1) {
          k = out[s] < out[k] ? s : k;
        }
        n[0] = k === 0 ? -1 : (k === 1 ? 1 : 0);
        n[1] = k === 4 ? 1 : 0;
        n[2] = k === 2 ? -1 : (k === 3 ? 1 : 0);
        c = Math.min(0.12, out[k] + r);
      }
      this.press(i, c, false, 0, 0, 0, 0, t);
      touched = true;
    }
    return touched;
  }

  /* c deep along this.n: out of it, held back along it by what presses, and
   * a knock if it came in hard. */
  press(i, c, wheel, flat, ax, ay, az, t) {
    const { p, q, v, n } = this;
    const o = i * 3;
    const into = -(v[o] * n[0] + v[o + 1] * n[1] + v[o + 2] * n[2]);
    /* further in than it came this step: it was in there already, on the
     * edge of a step or a stone, and is let out over a few steps and not shot
     * out in one with the rest of its body on the end of it */
    const came = Math.max(0, into) * STEP * 1.2 + 0.004;
    const was = Math.min(0.01, Math.max(0, c - came));
    c = Math.min(c, came + was);
    /* what it is pressed with, which is what holds it along the ground */
    const load = c - was;
    p[o] += n[0] * c;
    p[o + 1] += n[1] * c;
    p[o + 2] += n[2] * c;
    q[o] += n[0] * was;
    q[o + 1] += n[1] * was;
    q[o + 2] += n[2] * was;
    let dx = p[o] - q[o];
    let dy = p[o + 1] - q[o + 1];
    let dz = p[o + 2] - q[o + 2];
    const d = dx * n[0] + dy * n[1] + dz * n[2];
    dx -= n[0] * d;
    dy -= n[1] * d;
    dz -= n[2] * d;
    if (wheel && flat < 0.75 && flat > -0.75) {
      /* along the wheel it rolls and across it grips */
      const s = dx * ax + dy * ay + dz * az;
      const g = clamp(s, -1.1 * load, 1.1 * load);
      p[o] -= ax * g;
      p[o + 1] -= ay * g;
      p[o + 2] -= az * g;
      dx -= ax * s;
      dy -= ay * s;
      dz -= az * s;
      const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9;
      const k = this.dug && i === FRONT && t < DUG_S ? Math.min(1, (DUG * (load + 0.012)) / l) : 0.004;
      dx *= k;
      dy *= k;
      dz *= k;
      p[o] -= dx;
      p[o + 1] -= dy;
      p[o + 2] -= dz;
    } else {
      const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9;
      const g = Math.min(1, ((i < BODY_N ? 0.72 : 0.55) * load) / l);
      p[o] -= dx * g;
      p[o + 1] -= dy * g;
      p[o + 2] -= dz * g;
    }
    if (into > 0.8) {
      this.knock(i, into, t);
      /* thrown back off it a little, after this step's speeds are taken */
      const b = this.back || (this.back = []);
      b.push(i, n[0], n[1], n[2], into * (i < BODY_N ? 0.12 : 0.27));
    }
  }

  bounce() {
    const b = this.back;
    if (!b) {
      return;
    }
    for (let j = 0; j < b.length; j += 5) {
      const o = b[j] * 3;
      for (let k = 0; k < 3; k += 1) {
        this.v[o + k] += b[j + 1 + k] * b[j + 4];
      }
    }
    b.length = 0;
  }

  /* Something hit something: for the dust and the ear, and a body that has
   * hit the ground stops reaching for it. */
  knock(i, hard, t) {
    if (i <= SKULL_AT && hard > 1.5 && this.struck < 0) {
      this.struck = t;
    }
    if (hard > 1.6 && this.hits.length < 24) {
      const o = i * 3;
      this.hits.push({
        x: this.p[o], y: this.p[o + 1], z: this.p[o + 2], hard, body: i < BODY_N, heavy: i <= SKULL_AT || i === FRONT || i === REAR,
      });
    }
  }

  /* What is drawn of it: the bike's matrix, and the rider's joints in the
   * bike's own frame, which is what ./rig.js stands bones in. */
  settle() {
    const p = this.now;
    const M = this.bike;
    let xx = p[FRONT * 3] - p[REAR * 3];
    let xy = p[FRONT * 3 + 1] - p[REAR * 3 + 1];
    let xz = p[FRONT * 3 + 2] - p[REAR * 3 + 2];
    let l = 1 / (Math.sqrt(xx * xx + xy * xy + xz * xz) || 1);
    xx *= l;
    xy *= l;
    xz *= l;
    let zx = p[BARR * 3] - p[BARL * 3];
    let zy = p[BARR * 3 + 1] - p[BARL * 3 + 1];
    let zz = p[BARR * 3 + 2] - p[BARL * 3 + 2];
    const d = zx * xx + zy * xy + zz * xz;
    zx -= xx * d;
    zy -= xy * d;
    zz -= xz * d;
    l = 1 / (Math.sqrt(zx * zx + zy * zy + zz * zz) || 1);
    zx *= l;
    zy *= l;
    zz *= l;
    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;
    M[0] = xx;
    M[1] = xy;
    M[2] = xz;
    M[4] = yx;
    M[5] = yy;
    M[6] = yz;
    M[8] = zx;
    M[9] = zy;
    M[10] = zz;
    const mx = (AXLE_F[0] + AXLE_R[0]) / 2;
    for (let k = 0; k < 3; k += 1) {
      M[12 + k] = (p[FRONT * 3 + k] + p[REAR * 3 + k]) / 2 - M[k] * mx - M[4 + k] * WHEEL_R;
    }
    M[15] = 1;
    for (let i = 0; i < BODY_N * 3; i += 3) {
      const x = p[i] - M[12];
      const y = p[i + 1] - M[13];
      const z = p[i + 2] - M[14];
      this.joints[i] = x * xx + y * xy + z * xz;
      this.joints[i + 1] = x * yx + y * yy + z * yz;
      this.joints[i + 2] = x * zx + y * zy + z * zz;
    }
  }
}
