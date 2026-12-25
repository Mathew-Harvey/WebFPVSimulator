/*
 * afoot.js: a rider who has come off getting up, running to the bike, standing
 * it up and getting back on it. For the eye only, like ./tumble.js, which has
 * them until they lie still: this begins from how that left them, and ends as
 * they sit on a bike stood still.
 *
 * They were picked up off the ground by nothing: the bike rose by itself and
 * stood there, and then there was somebody on it.
 *
 * Everything is where a hand, a foot, the hips and the shoulders are, and the
 * elbows and knees follow from how long the bones are. A foot on the ground
 * stays where it is put while the body goes over it.
 *
 * No browser in it. Metres, seconds, y up, in the world.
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

import { FORE, GRIP, HIP_Z, SHIN, SHOULDER_Z, THIGH, TRUNK, UPPER } from './rig.js';
import {
  ANKL, ANKR, BODY_N, ELBL, ELBR, HANL, HANR, HIPL, HIPR, KNEL, KNER, SHOL, SHOR, SKULL_AT,
} from './tumble.js';

const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
const ease = (v) => {
  const u = clamp(v, 0, 1);
  return u * u * (3 - 2 * u);
};
const mix = (a, b, u) => a + (b - a) * u;

/* What each part of it takes at the least, s: up off the ground, the bike up
 * off it, and on. What is left is for the ground between, and what is over
 * after that is spent lying there. */
const RISE_S = 1.05;
const LIFT_S = 0.6;
const MOUNT_S = 0.6;
/* a run with nothing in the hands, and with a bike in them, m/s */
const RUN_V = 3.4;
const PUSH_V = 2.9;
/* One step with each foot, m. */
const STRIDE = 1.75;
/* Where a rider stands to a bike they hold: beside it, behind the bars, and with
 * the hips this high. */
const BESIDE = 0.42;
const HIP_H = 0.87;
const SOLE = 0.075;

/* A knee or an elbow between its two ends, bent toward `px, py, pz`. */
function bend(J, a, m, e, l1, l2, px, py, pz) {
  const ax = J[a * 3];
  const ay = J[a * 3 + 1];
  const az = J[a * 3 + 2];
  let x = J[e * 3] - ax;
  let y = J[e * 3 + 1] - ay;
  let z = J[e * 3 + 2] - az;
  let l = Math.sqrt(x * x + y * y + z * z) || 1e-6;
  const far = clamp(l, Math.abs(l1 - l2) + 0.12, (l1 + l2) * 0.995);
  x /= l;
  y /= l;
  z /= l;
  J[e * 3] = ax + x * far;
  J[e * 3 + 1] = ay + y * far;
  J[e * 3 + 2] = az + z * far;
  l = px * x + py * y + pz * z;
  let bx = px - x * l;
  let by = py - y * l;
  let bz = pz - z * l;
  l = Math.sqrt(bx * bx + by * by + bz * bz) || 1e-6;
  bx /= l;
  by /= l;
  bz /= l;
  const on = (far * far + l1 * l1 - l2 * l2) / (2 * far);
  const out = Math.sqrt(Math.max(0, l1 * l1 - on * on));
  J[m * 3] = ax + x * on + bx * out;
  J[m * 3 + 1] = ay + y * on + by * out;
  J[m * 3 + 2] = az + z * on + bz * out;
}

export class Afoot {
  constructor() {
    this.now = new Float64Array(BODY_N * 3);
    this.lay = new Float64Array(BODY_N * 3);
    this.a = new Float64Array(BODY_N * 3);
    this.b = new Float64Array(BODY_N * 3);
    /* where the bike is stood, which way it faces and how far up it is: 0 as it
     * lay and 1 on its wheels */
    this.bike = { x: 0, z: 0, up: 0, gone: 0 };
  }

  /*
   * `lay` where the thirteen joints lie, `bx, bz` where the bike does, `spot`
   * where it is ridden from, { x, z, hx, hz }, `all` how long there is, s, and
   * `floor(x, z)` the ground.
   */
  begin(lay, bx, bz, spot, all, floor) {
    this.lay.set(lay);
    this.floor = floor;
    this.spot = { ...spot };
    this.bx = bx;
    this.bz = bz;
    const gx = (lay[HIPR * 3] + lay[HIPL * 3]) / 2;
    const gz = (lay[HIPR * 3 + 2] + lay[HIPL * 3 + 2]) / 2;
    this.gx = gx;
    this.gz = gz;
    /* to the near side of it: 1 is the right */
    this.side = (gz - bz) * spot.hx - (gx - bx) * spot.hz > 0 ? 1 : -1;
    const k = this.beside(bx, bz);
    this.d1 = Math.hypot(k[0] - gx, k[1] - gz);
    this.d2 = Math.hypot(spot.x - bx, spot.z - bz);
    this.fx = this.d1 > 0.3 ? (k[0] - gx) / this.d1 : spot.hx;
    this.fz = this.d1 > 0.3 ? (k[1] - gz) / this.d1 : spot.hz;
    let run = this.d1 / RUN_V + (this.d1 > 0.3 ? 0.25 : 0);
    let push = this.d2 / PUSH_V + (this.d2 > 0.3 ? 0.2 : 0);
    const left = all - RISE_S - LIFT_S - MOUNT_S;
    if (run + push > left) {
      const f = left / (run + push);
      run *= f;
      push *= f;
    }
    this.t0 = left - run - push;
    this.t1 = this.t0 + RISE_S;
    this.t2 = this.t1 + run;
    this.t3 = this.t2 + LIFT_S;
    this.t4 = this.t3 + push;
    return this;
  }

  /* Where somebody stands to a bike at x, z. */
  beside(x, z) {
    const { hx, hz } = this.spot;
    return [x - hz * BESIDE * this.side + hx * 0.02, z + hx * BESIDE * this.side + hz * 0.02];
  }

  /* Somebody on their feet into J: at x, z facing fx, fz, `gone` metres into a
   * run that is `w` of a run and not a stand, `low` from 0 stood up to 1 on
   * their haunches, hands down. */
  stand(J, x, z, fx, fz, gone, w, low) {
    const y0 = this.floor(x, z);
    const rx = -fz;
    const rz = fx;
    const step = (gone / STRIDE) * Math.PI * 2;
    const hip = mix(HIP_H, 0.4, low) + w * 0.035 * Math.cos(step * 2);
    const tip = mix(0.1 + 0.2 * w, 1.05, low);
    const cx = x + fx * TRUNK * Math.sin(tip);
    const cy = y0 + hip + TRUNK * Math.cos(tip);
    const cz = z + fz * TRUNK * Math.sin(tip);
    const twist = 0.07 * w * Math.cos(step);
    const put = (j, px, py, pz) => {
      J[j * 3] = px;
      J[j * 3 + 1] = py;
      J[j * 3 + 2] = pz;
    };
    /* up along the neck, and the face kept off the floor */
    const nod = tip * 0.45;
    put(SKULL_AT, cx + fx * 0.246 * Math.sin(nod), cy + 0.246 * Math.cos(nod), cz + fz * 0.246 * Math.sin(nod));
    for (const [s, h, sh, kn, an, el, ha] of [[1, HIPR, SHOR, KNER, ANKR, ELBR, HANR], [-1, HIPL, SHOL, KNEL, ANKL, ELBL, HANL]]) {
      const p = step + (s > 0 ? 0 : Math.PI);
      put(h, x + rx * HIP_Z * s, y0 + hip, z + rz * HIP_Z * s);
      put(sh, cx + rx * SHOULDER_Z * s - fx * twist * s, cy, cz + rz * SHOULDER_Z * s - fz * twist * s);
      const on = w * (STRIDE / (Math.PI * 2)) * 1.15 * Math.cos(p) + (1 - w) * (s > 0 ? 0.06 : -0.06) + low * (s > 0 ? 0.24 : -0.12);
      const up = w * 0.2 * Math.max(0, -Math.sin(p));
      const ax = x + fx * on + rx * 0.11 * s;
      const az = z + fz * on + rz * 0.11 * s;
      put(an, ax, this.floor(ax, az) + SOLE + up, az);
      bend(J, h, kn, an, THIGH, SHIN, fx + rx * 0.15 * s, 0.35 * low, fz + rz * 0.15 * s);
      /* the arm goes with the other leg */
      const swing = -Math.cos(p) * w;
      const out = 0.05 + low * 0.03;
      const fwd = mix(0.1 + 0.2 * swing, 0.3, low);
      put(ha, J[sh * 3] + fx * fwd + rx * out * s, mix(J[sh * 3 + 1] - 0.46 + 0.14 * w + 0.06 * swing, y0 + 0.06, low), J[sh * 3 + 2] + fz * fwd + rz * out * s);
      bend(J, sh, el, ha, UPPER, FORE, -fx + rx * 0.4 * s, -0.4, -fz + rz * 0.4 * s);
    }
    return J;
  }

  /* From one whole pose to another: the ends of it go across and the joints
   * between are found again. */
  between(J, A, B, u) {
    for (let i = 0; i < BODY_N * 3; i += 1) {
      J[i] = mix(A[i], B[i], u);
    }
    this.whole(J);
    return J;
  }

  whole(J) {
    /* the back as long as a back is, and the shoulders and hips as wide */
    const wide = (a, b, half) => {
      const m = [0, 1, 2].map((k) => (J[a * 3 + k] + J[b * 3 + k]) / 2);
      const v = [0, 1, 2].map((k) => J[a * 3 + k] - m[k]);
      const l = half / (Math.hypot(...v) || 1e-6);
      for (let k = 0; k < 3; k += 1) {
        J[a * 3 + k] = m[k] + v[k] * l;
        J[b * 3 + k] = m[k] - v[k] * l;
      }
      return m;
    };
    const h = wide(HIPR, HIPL, HIP_Z);
    const c = wide(SHOR, SHOL, SHOULDER_Z);
    const v = [0, 1, 2].map((k) => c[k] - h[k]);
    const l = TRUNK / (Math.hypot(...v) || 1e-6);
    for (let k = 0; k < 3; k += 1) {
      const by = v[k] * (l - 1);
      J[SHOR * 3 + k] += by;
      J[SHOL * 3 + k] += by;
      J[SKULL_AT * 3 + k] += by;
    }
    for (const [a, m, e, l1, l2] of [[HIPR, KNER, ANKR, THIGH, SHIN], [HIPL, KNEL, ANKL, THIGH, SHIN], [SHOR, ELBR, HANR, UPPER, FORE], [SHOL, ELBL, HANL, UPPER, FORE]]) {
      bend(J, a, m, e, l1, l2, J[m * 3] - (J[a * 3] + J[e * 3]) / 2, J[m * 3 + 1] - (J[a * 3 + 1] + J[e * 3 + 1]) / 2, J[m * 3 + 2] - (J[a * 3 + 2] + J[e * 3 + 2]) / 2);
    }
  }

  /*
   * `t` seconds into it. `grips(out)` puts where the right and the left grip
   * are now into out, and `sat(out)` where the joints are of somebody sat on the
   * bike where it is; both are asked after `this.bike` has been set, by `moved`.
   */
  to(t, moved, grips, sat) {
    const B = this.bike;
    const { hx, hz } = this.spot;
    const u2 = clamp((t - this.t1) / (this.t2 - this.t1 || 1), 0, 1);
    const u4 = clamp((t - this.t3) / (this.t4 - this.t3 || 1), 0, 1);
    /* off and to a stop, not at one speed from a stand */
    const on = (u) => (u < 0.25 ? 2 * u * u : (u > 0.75 ? 0.75 - 2 * (1 - u) * (1 - u) : u - 0.125)) / 0.75;
    const going = (u) => clamp(Math.min(u, 1 - u) * 5, 0, 1);
    B.up = ease((t - this.t2 - 0.08) / (LIFT_S - 0.08));
    B.gone = on(u4) * this.d2;
    B.x = mix(this.bx, this.spot.x, on(u4));
    B.z = mix(this.bz, this.spot.z, on(u4));
    moved(B);
    const J = this.now;
    if (t < this.t1) {
      /* over onto the hands and knees, and up off them */
      const u = (t - this.t0) / RISE_S;
      this.stand(this.a, this.gx, this.gz, this.fx, this.fz, 0, 0, 1);
      this.stand(this.b, this.gx, this.gz, this.fx, this.fz, 0, 0, 0);
      if (u < 0.5) {
        return this.between(J, this.lay, this.a, ease(u / 0.5));
      }
      return this.between(J, this.a, this.b, ease((u - 0.5) / 0.5));
    }
    const at = this.beside(B.x, B.z);
    let x = at[0];
    let z = at[1];
    let fx = hx;
    let fz = hz;
    let w = 0;
    let gone = 0;
    /* the hands are on the bars from when it is being lifted */
    const held = ease((t - this.t2 + 0.12) / 0.3);
    if (t < this.t2) {
      const a = on(u2);
      const to = this.beside(this.bx, this.bz);
      x = mix(this.gx, to[0], a);
      z = mix(this.gz, to[1], a);
      gone = a * this.d1;
      w = this.d1 > 0.3 ? going(u2) * clamp(this.d1, 0.3, 1) : 0;
      const turn = ease((u2 - 0.6) / 0.4);
      fx = mix(this.fx, hx, turn);
      fz = mix(this.fz, hz, turn);
      const l = Math.hypot(fx, fz);
      if (l < 0.2) {
        /* the way it came from: round by the side the bike is on */
        fx += -hz * this.side * -0.4;
        fz += hx * this.side * -0.4;
      }
      const n = 1 / (Math.hypot(fx, fz) || 1);
      fx *= n;
      fz *= n;
    } else if (this.d2 > 0.3 && t > this.t3) {
      gone = B.gone;
      w = going(u4);
    }
    /* bent down to it while it lies */
    const stoop = held * (1 - B.up) * 0.75;
    this.stand(J, x, z, fx, fz, gone, w, stoop);
    if (held > 0) {
      const g = grips();
      /* the far bar is out of reach from beside it, and the near hand has the
       * near one: the other has the saddle's side of the stem */
      const near = this.side > 0 ? 0 : 1;
      const put = (ha, sh, el, s, p) => {
        for (let k = 0; k < 3; k += 1) {
          J[ha * 3 + k] = mix(J[ha * 3 + k], p[k], held);
        }
        bend(J, sh, el, ha, UPPER, FORE, -fx - fz * 0.5 * s, -0.5, -fz + fx * 0.5 * s);
      };
      const stem = [0, 1, 2].map((k) => mix(g[1 - near][k], g[near][k], 0.36));
      put(near ? HANL : HANR, near ? SHOL : SHOR, near ? ELBL : ELBR, near ? -1 : 1, g[near]);
      put(near ? HANR : HANL, near ? SHOR : SHOL, near ? ELBR : ELBL, near ? 1 : -1, stem);
    }
    if (t > this.t4) {
      /* and a leg over the back of it */
      const u = ease((t - this.t4) / MOUNT_S);
      sat(this.a);
      this.b.set(J);
      this.between(J, this.b, this.a, u);
      const [far, hip, kn] = this.side > 0 ? [ANKL, HIPL, KNEL] : [ANKR, HIPR, KNER];
      const over = Math.sin(Math.PI * u);
      J[far * 3] -= hx * 0.45 * over;
      J[far * 3 + 1] += 0.5 * over;
      J[far * 3 + 2] -= hz * 0.45 * over;
      bend(J, hip, kn, far, THIGH, SHIN, hx - hz * 0.6 * this.side * -1, 0.2, hz + hx * 0.6 * this.side * -1);
    }
    return J;
  }
}
/* The grips in the bike's own frame, right and left. */
export const GRIPS = [GRIP, [GRIP[0], GRIP[1], -GRIP[2]]];
