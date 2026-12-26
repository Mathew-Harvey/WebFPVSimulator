/*
 * hill.js: the builder's hand for a place where nothing is square to the
 * map. The plant's solids are boxes square to it and capsules that are not
 * (../build.js), so a thing at an angle is drawn at its angle and is solid
 * as a row of small square boxes inside it, or as a few capsules.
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

import { Pole } from '../../northpole/frame.js';
import { inside } from './spot.js';

const FAR_CELL = 160;
const NEAR_CELL = 48;

/* What a thing is filed under, to be drawn or left out with what is round
 * it: a small one's square is off past ../index.js NEAR_R. */
export function fileAt(p, x, z) {
  if (p && p.chunk) {
    return p.chunk;
  }
  const near = p && p.near;
  const c = near ? NEAR_CELL : FAR_CELL;
  return `${near ? 'nn' : 'np'}${Math.floor(x / c) + 40}_${Math.floor(z / c) + 40}`;
}

export class Hill extends Pole {
  constructor() {
    super();
    this.people = [];
    /* the hundreds behind them, a place each: [{ far, at: [{ x, y, z, face, up }] }] */
    this.throng = [];
    /* cows, sheep or deer (../herd.js draws them) */
    this.beasts = [];
    this.trees = [];
    this.rocks = [];
    this.panes = [];
    this.prints = [];
    this.bunting = [];
    this.turned = [];
    this.raws = [];
    /* the high range at the end of the valley, ./peaks.js, if there is one */
    this.range = null;
    this.tape = [];
    this.litter = [];
    this.pools = [];
    this.barriers = [];
    this.keep = [];
    this.gaps = [];
  }

  /* Nothing grows or lies within r of x, z. */
  clearing(x, z, r) {
    this.keep.push({ x, z, r });
  }

  kept(x, z, pad = 0) {
    for (const k of this.keep) {
      const r = k.r + pad;
      if ((k.x - x) * (k.x - x) + (k.z - z) * (k.z - z) < r * r) {
        return true;
      }
    }
    return false;
  }

  /*
   * An animal, one kind of them to a hill: `way` is where its nose points,
   * `up` whether its head is, or in the grass. What a quad can fly into is
   * here and what is seen of it in ../herd.js.
   */
  beast(kind, x, y, z, way, up, coat) {
    const P = (u, h) => [x + way[0] * u, y + h, z + way[1] * u];
    const [body, poll, nose, r] = {
      cow: [[-0.56, 1.02, 0.42, 1.04, 0.38], up ? [1.24, 1.42] : [0.96, 0.46], up ? [1.54, 1.21] : [1.2, 0.18], [0.2, 0.13]],
      sheep: [[-0.24, 0.68, 0.2, 0.69, 0.3], up ? [0.58, 0.94] : [0.55, 0.4], up ? [0.78, 0.84] : [0.68, 0.18], [0.14, 0.09]],
      deer: [[-0.38, 0.98, 0.28, 0.98, 0.21], up ? [0.72, 1.5] : [0.72, 0.5], up ? [0.98, 1.4] : [0.88, 0.2], [0.11, 0.08]],
    }[kind];
    const own = { kind: 'wall', name: kind, draw: false };
    this.cap('dhCedar', P(body[0], body[1]), P(body[2], body[3]), body[4], own);
    this.cap('dhCedar', P(body[2], body[3]), P(...poll), r[0], own);
    this.cap('dhCedar', P(...poll), P(...nose), r[1], own);
    this.beasts.push({ kind, x, y, z, way, up: Boolean(up), coat });
  }

  /* And one that goes across the track now and then (../herd.js crossingsOf). */
  stag() {
    this.beasts.push({ kind: 'deer', wild: true, up: true, coat: 'stag', x: 0, y: 0, z: 0, way: [1, 0] });
  }

  /* Triangles in the world, [x, y, z, ...], the outside the side they run
   * round to the left from. `fine` is left out on Low. */
  raw(m, pos, fine = false) {
    this.raws.push({ m, pos, ...this.flags(fine) });
  }

  /*
   * A box w along its own way, h up from y and d across, about x, z: `way` is
   * [dx, dz], a unit step along it. Solid unless told not.
   */
  slab(m, x, y, z, way, w, h, d, opts = {}) {
    const [ax, az] = way;
    if (m) {
      this.turned.push({ m, x, y, z, way, w, h, d, ...this.flags(opts.fine) });
    }
    if (opts.solid === false || this.dressing) {
      return;
    }
    /* cut in squares as wide as the thinner way, each its own size of box */
    const thin = Math.max(0.3, Math.min(w, d));
    const nw = Math.max(1, Math.ceil(w / thin));
    const nd = Math.max(1, Math.ceil(d / thin));
    const pw = w / nw;
    const pd = d / nd;
    const big = Math.max(ax < 0 ? -ax : ax, az < 0 ? -az : az);
    /* a turned square's own box is bigger than it: brought in by half of
     * what that is over */
    const half = (0.5 * Math.min(pw, pd)) * (big > 0.999 ? 1 : 1.12);
    const one = nw === 1 && nd === 1 && big > 0.999;
    for (let i = 0; i < nw; i += 1) {
      for (let j = 0; j < nd; j += 1) {
        const u = (i + 0.5) * pw - w / 2;
        const v = (j + 0.5) * pd - d / 2;
        const cx = x + ax * u + az * v;
        const cz = z + az * u - ax * v;
        const hx = one ? (Math.abs(ax) > 0.5 ? w : d) / 2 : half;
        const hz = one ? (Math.abs(ax) > 0.5 ? d : w) / 2 : half;
        this.hidden(cx - hx, y, cz - hz, cx + hx, y + h, cz + hz, opts.kind || 'wall', opts.name || 'slab');
      }
    }
  }

  /* A level shape [[x, z], ...] from y0 to y1, solid in squares of `cell`. */
  ring(top, side, pts, y0, y1, opts = {}) {
    this.poly(top, side, pts, y0, y1, opts.fine);
    if (opts.solid === false || this.dressing) {
      return;
    }
    const flat = pts.flat();
    const cell = opts.cell || 1.5;
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    for (const [x, z] of pts) {
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      z0 = Math.min(z0, z);
      z1 = Math.max(z1, z);
    }
    for (let z = z0; z < z1; z += cell) {
      let from = null;
      for (let x = x0; x <= x1 + cell; x += cell) {
        const on = x <= x1 && inside(flat, x + cell / 2, z + cell / 2);
        if (on && from === null) {
          from = x;
        } else if (!on && from !== null) {
          this.hidden(from, y0, z, x, y1, z + cell, 'wall', opts.name || 'house');
          from = null;
        }
      }
    }
  }

  /* A round bar, drawn and solid. */
  bar(m, a, b, r, opts = {}) {
    return this.cap(m, a, b, r, opts);
  }

  /* Everything told where it is, once it is all there. */
  file() {
    const put = (p, x, z) => {
      p.chunk = fileAt(p, x, z);
    };
    for (const p of this.P.list) {
      if (p.t === 'box') {
        put(p, (p.lo[0] + p.hi[0]) / 2, (p.lo[2] + p.hi[2]) / 2);
      } else {
        put(p, (p.a[0] + p.b[0]) / 2, (p.a[2] + p.b[2]) / 2);
      }
    }
    for (const p of this.prisms) {
      const m = (p.e0 + p.e1) / 2;
      const am = p.profile.reduce((s, [a]) => s + a, 0) / p.profile.length;
      put(p, p.axis === 'x' ? m : am, p.axis === 'x' ? am : m);
    }
    for (const p of [...this.cyls, ...this.wires]) {
      put(p, (p.a[0] + p.b[0]) / 2, (p.a[2] + p.b[2]) / 2);
    }
    for (const list of [this.cones, this.balls, this.rocks, this.turned]) {
      for (const p of list) {
        put(p, p.x, p.z);
      }
    }
    for (const p of this.polys) {
      put(p, p.pts[0][0], p.pts[0][1]);
    }
    for (const p of this.raws) {
      put(p, p.pos[0], p.pos[2]);
    }
  }
}
