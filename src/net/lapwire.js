/*
 * lapwire.js: a place on a lap that is longer than the wire is wide.
 *
 * A pose (./pose.js) says where somebody is in whole fiftieths of a metre
 * from the middle of the map, in sixteen bits, which is 655 metres each way.
 * The circuits of the world are up to six kilometres across, so past that
 * everybody was at the edge of it: two cars side by side were a kilometre
 * from one another, and a friend who won never came home. The board reads
 * those three numbers to choose who is near whom and passes the rest on as it
 * came, so the sixteen bytes stay as they are and only what is in them is
 * different, on a map that has a `wire` (src/maps/gtring/index.js):
 *
 *   x    metres round the lap from the start line, half of it either way
 *   y    metres over the road there
 *   z    metres to the right of the middle of it
 *
 * all three in the same step, the lap over 65534, so that near is near to the
 * board as well: 0.32 m on a lap of twenty kilometres and 0.08 on one of
 * five. A sixteenth of a step, two centimetres at the most, is what is left
 * over of each, in the low five bits of the turn's three numbers, which has
 * eleven for each itself: a twenty fifth of a degree, three millimetres at
 * the end of a car. How far along is given room for two steps either way,
 * because on the outside of a hairpin the places a step apart are further
 * apart than that.
 *
 * A quad a long way off is nowhere in particular along the lap, or in two
 * places. It is sent as a place on the map after all, in the same step, with
 * one bit to say so, as far as half the lap from the middle of it.
 *
 * The road is asked for by the ring's own arrays (src/maps/gtring/course.js)
 * and nothing in here is the engine's own trigonometry. No three.js.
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
  POSE_UP_BYTES, decodePoseAt, encodePose,
} from './pose.js';

const HALF = 32767;
const FINE = 16;
const TURN = 1023 * Math.SQRT2;
/* Further off the road than this it is a place on the map. */
const BESIDE = 260;
/* How far along the lap, in points of the ring, somebody is looked for from
 * where they last were before it is the whole lap. */
const NEAR = 24;

const clamp = (v, m) => (v > m ? m : (v < -m ? -m : v));

export class LapWire {
  /* `R` a ring: { n, step, length, startS, x, y, z, hx, hz }. */
  constructor(R) {
    this.R = R;
    this.step = R.length / (2 * HALF);
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    let y0 = Infinity;
    for (let i = 0; i < R.n; i += 1) {
      x0 = Math.min(x0, R.x[i]);
      x1 = Math.max(x1, R.x[i]);
      z0 = Math.min(z0, R.z[i]);
      z1 = Math.max(z1, R.z[i]);
      y0 = Math.min(y0, R.y[i]);
    }
    this.mx = (x0 + x1) / 2;
    this.mz = (z0 + z1) / 2;
    this.my = y0;
    this.hints = new Map();
    this.f = {
      x: 0, y: 0, z: 0, hx: 1, hz: 0,
    };
    this.view = null;
  }

  /* The point of the ring nearest to (x, z): from where `who` last was, and
   * all the way round if that is not it. */
  near(who, x, z) {
    const { R } = this;
    const { n } = R;
    const was = this.hints.get(who);
    let best = -1;
    let least = Infinity;
    if (was !== undefined) {
      let edge = false;
      for (let q = -NEAR; q <= NEAR; q += 1) {
        const i = (was + q + n) % n;
        const d = (R.x[i] - x) * (R.x[i] - x) + (R.z[i] - z) * (R.z[i] - z);
        if (d < least) {
          least = d;
          best = i;
          edge = q === -NEAR || q === NEAR;
        }
      }
      if (edge || least > 900) {
        best = -1;
        least = Infinity;
      }
    }
    if (best < 0) {
      for (let i = 0; i < n; i += 1) {
        const d = (R.x[i] - x) * (R.x[i] - x) + (R.z[i] - z) * (R.z[i] - z);
        if (d < least) {
          least = d;
          best = i;
        }
      }
    }
    this.hints.set(who, best);
    return best;
  }

  /* The road at a whole step from the line: where it is and which way. */
  road(c) {
    const { R, f } = this;
    const L = R.length;
    const s = (((R.startS + c * this.step) % L) + L) % L;
    const u = s / R.step;
    const k = Math.floor(u);
    const t = u - k;
    const i = k % R.n;
    const j = (i + 1) % R.n;
    f.x = R.x[i] + (R.x[j] - R.x[i]) * t;
    f.y = R.y[i] + (R.y[j] - R.y[i]) * t;
    f.z = R.z[i] + (R.z[j] - R.z[i]) * t;
    const hx = R.hx[i] + (R.hx[j] - R.hx[i]) * t;
    const hz = R.hz[i] + (R.hz[j] - R.hz[i]) * t;
    const l = Math.sqrt(hx * hx + hz * hz) || 1;
    f.hx = hx / l;
    f.hz = hz / l;
    return f;
  }

  /* As encodePose in ./pose.js, for `who`: anything that is one body's own,
   * so that it is looked for where it was. */
  encode(out, units, clockMs, flags, px, py, pz, qx, qy, qz, qw, who = 0) {
    const { R, step } = this;
    encodePose(out, units, clockMs, flags, 0, 0, 0, qx, qy, qz, qw);
    if (!this.view || this.view.buffer !== out.buffer || this.view.byteOffset !== out.byteOffset) {
      this.view = new DataView(out.buffer, out.byteOffset, POSE_UP_BYTES);
    }
    const v = this.view;
    const i = this.near(who, px, pz);
    let c = Math.round((i * R.step - R.startS) / step);
    let along = 0;
    let f = null;
    /* along the road's own way there, till what is left is less than one */
    for (let q = 0; q < 6; q += 1) {
      f = this.road(c);
      along = (px - f.x) * f.hx + (pz - f.z) * f.hz;
      const by = Math.round(along / step);
      if (!by) {
        break;
      }
      c += by;
    }
    f = this.road(c);
    along = (px - f.x) * f.hx + (pz - f.z) * f.hz;
    const side = (pz - f.z) * f.hx - (px - f.x) * f.hz;
    const map = Math.abs(along) > 1.95 * step || Math.abs(side) > BESIDE ? 1 : 0;
    let a;
    let b;
    let h;
    let first;
    if (map) {
      first = Math.round((px - this.mx) / step);
      a = Math.round(((px - this.mx) / step - first) * FINE);
      b = (pz - this.mz) / step;
      h = (py - this.my) / step;
    } else {
      /* the line opposite the start is the two ends of the same number */
      first = c - Math.round(c / (2 * HALF)) * 2 * HALF;
      a = Math.round((along / step) * FINE);
      b = side / step;
      h = (py - f.y) / step;
    }
    first = clamp(first, HALF);
    const by = clamp(Math.round(b * FINE), HALF * FINE);
    const hy = clamp(Math.round(h * FINE), HALF * FINE);
    const bn = Math.floor((by + FINE / 2) / FINE);
    const hn = Math.floor((hy + FINE / 2) / FINE);
    v.setInt16(4, first, true);
    v.setInt16(6, hn, true);
    v.setInt16(8, bn, true);
    /* fifteen bits: 1 the map or the lap, 6 along, 4 across, 4 up */
    const low = (map << 14) | ((Math.max(-32, Math.min(31, a)) + 32) << 8) | ((by - bn * FINE + 8) << 4) | (hy - hn * FINE + 8);
    for (let k = 0; k < 3; k += 1) {
      const at = 10 + k * 2;
      const t = Math.max(-1023, Math.min(1023, Math.round((v.getInt16(at, true) / (HALF * Math.SQRT2)) * TURN)));
      v.setInt16(at, t * 32 + ((low >> (k * 5)) & 31), true);
    }
    return out;
  }

  /* As decodePoseAt in ./pose.js. */
  decode(view, at, units, out) {
    decodePoseAt(view, at, units, out);
    const { step } = this;
    let low = 0;
    let sum = 0;
    const q = this.q || (this.q = [0, 0, 0]);
    for (let k = 0; k < 3; k += 1) {
      const w = view.getInt16(at + 9 + k * 2, true);
      const l = w & 31;
      low |= l << (k * 5);
      q[k] = (w - l) / 32 / TURN;
      sum += q[k] * q[k];
    }
    const d = Math.sqrt(Math.max(0, 1 - sum));
    const drop = out.flags & 3;
    out.qx = drop === 0 ? d : q[0];
    out.qy = drop === 1 ? d : (drop === 0 ? q[0] : q[1]);
    out.qz = drop === 2 ? d : (drop < 2 ? q[1] : q[2]);
    out.qw = drop === 3 ? d : q[2];
    const first = view.getInt16(at + 3, true);
    const h = (view.getInt16(at + 5, true) + ((low & 15) - 8) / FINE) * step;
    const b = (view.getInt16(at + 7, true) + (((low >> 4) & 15) - 8) / FINE) * step;
    const a = ((((low >> 8) & 63) - 32) / FINE) * step;
    if (low >> 14) {
      out.px = this.mx + first * step + a;
      out.py = this.my + h;
      out.pz = this.mz + b;
    } else {
      const f = this.road(first);
      out.px = f.x + f.hx * a - f.hz * b;
      out.py = f.y + h;
      out.pz = f.z + f.hz * a + f.hx * b;
    }
    return out;
  }
}

