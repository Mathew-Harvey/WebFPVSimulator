/*
 * venuekit.js: what the small places (./venues.js) are dressed with. A real
 * place's sheds do not stand square to the page, so this builds in a frame of
 * its own turned to anything: `K.at(x, z, tx, tz)` is one whose u runs from
 * x, z toward tx, tz, whose v is the right hand of that and whose y is up
 * from the ground there, and `K.house(id)` is one laid on a building's own
 * outline as the survey has it.
 *
 * What it draws are the parts of the downhill maps' own materials, a triangle
 * at a time, into the same baked squares ./layout.js's boxes go into, so they
 * take the same drawn surfaces, light and ink. What it makes solid is boxes
 * that stand square to the page, which is all the plant has: a turned one is
 * laid out of strips, each a hand or two across. No sine or cosine is used:
 * a heading is the way from one point to another, so a solid is the same to
 * the bit wherever it is worked out.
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

import { nearest } from './course.js';

const near = { s: 0, d: 0, i: 0, j: 0, t: 0, at: 0 };

/* What stands in a paddock, and in what colours. */
const BODY = ['coupe', 'coupe', 'sedan', 'sedan', 'hatch', 'hatch', 'kei', 'van', 'truck', 'coupe'];
const PAINT = [0xf2f0ea, 0xf2f0ea, 0xf2f0ea, 0xc9ccd4, 0xc9ccd4, 0x34343e, 0x34343e, 0x2f4f8e, 0xb8322e, 0xe0a72c, 0x3f8f86, 0x7b858f, 0x5b3f78, 0xe7dcc4];

/* How wide a strip of a turned solid is, m, at the most. */
const STRIP = 0.7;

class Frame {
  constructor(K, x, y, z, hx, hz) {
    this.K = K;
    this.x = x;
    this.y = y;
    this.z = z;
    this.hx = hx;
    this.hz = hz;
  }

  /* where u, y, v is in the world */
  p(u, y, v) {
    return [this.x + this.hx * u - this.hz * v, this.y + y, this.z + this.hz * u + this.hx * v];
  }

  /* a frame at u, v of this one, turned `turn` quarters to the right */
  sub(u, v, turn = 0, y = 0) {
    const [x, , z] = this.p(u, 0, v);
    const h = [[this.hx, this.hz], [-this.hz, this.hx], [-this.hx, -this.hz], [this.hz, -this.hx]][((turn % 4) + 4) % 4];
    return new Frame(this.K, x, this.y + y, z, h[0], h[1]);
  }

  /* A face: its corners, in the order that runs right along its foot for
   * whoever is behind it, and up. */
  face(m, pts, fine = false) {
    const P = pts.map((q) => this.p(...q));
    const at = this.K.raw(m, P[0][0], P[0][2], fine);
    for (let k = 1; k + 1 < P.length; k += 1) {
      at.push(...P[0], ...P[k + 1], ...P[k]);
    }
    return this;
  }

  /* and one seen from both its sides */
  sheet(m, pts, fine = false) {
    return this.face(m, pts, fine).face(m, [...pts].reverse(), fine);
  }

  box(m, u0, y0, v0, u1, y1, v1, { solid = true, name = 'building', fine = false, top = m, foot = false, kind = 'wall' } = {}) {
    this.face(m, [[u1, y0, v0], [u1, y0, v1], [u1, y1, v1], [u1, y1, v0]], fine);
    this.face(m, [[u0, y0, v1], [u0, y0, v0], [u0, y1, v0], [u0, y1, v1]], fine);
    this.face(m, [[u1, y0, v1], [u0, y0, v1], [u0, y1, v1], [u1, y1, v1]], fine);
    this.face(m, [[u0, y0, v0], [u1, y0, v0], [u1, y1, v0], [u0, y1, v0]], fine);
    this.face(top, [[u0, y1, v0], [u1, y1, v0], [u1, y1, v1], [u0, y1, v1]], fine);
    if (foot) {
      this.face(m, [[u0, y0, v1], [u1, y0, v1], [u1, y0, v0], [u0, y0, v0]], fine);
    }
    if (solid) {
      this.solid(u0, y0, v0, u1, y1, v1, name, kind);
    }
    return this;
  }

  /* The solid of a turned box: strips across the page, each as long as the
   * box is there at its middle. */
  solid(u0, y0, v0, u1, y1, v1, name = 'building', kind = 'wall') {
    const { B } = this.K;
    const lo = this.y + Math.min(y0, y1);
    const hi = this.y + Math.max(y0, y1);
    const P = [this.p(u0, 0, v0), this.p(u1, 0, v0), this.p(u1, 0, v1), this.p(u0, 0, v1)].map((q) => [q[0], q[2]]);
    const X = P.map((q) => q[0]);
    const Z = P.map((q) => q[1]);
    const square = Math.abs(this.hx) < 1e-6 || Math.abs(this.hz) < 1e-6;
    /* the strips lie along whichever way the box is longer */
    const byZ = Math.max(...X) - Math.min(...X) > Math.max(...Z) - Math.min(...Z);
    const a0 = Math.min(...(byZ ? Z : X));
    const a1 = Math.max(...(byZ ? Z : X));
    const n = square ? 1 : Math.max(1, Math.ceil((a1 - a0) / STRIP));
    for (let k = 0; k < n; k += 1) {
      const s = a0 + ((a1 - a0) * k) / n;
      const t = a0 + ((a1 - a0) * (k + 1)) / n;
      const m = (s + t) / 2;
      let b0 = Infinity;
      let b1 = -Infinity;
      for (let q = 0; q < 4; q += 1) {
        const [ax, az] = P[q];
        const [bx, bz] = P[(q + 1) % 4];
        const [pa, pb, oa, ob] = byZ ? [az, bz, ax, bx] : [ax, bx, az, bz];
        if ((pa <= m) !== (pb <= m)) {
          const o = oa + ((m - pa) / (pb - pa)) * (ob - oa);
          b0 = Math.min(b0, o);
          b1 = Math.max(b1, o);
        }
      }
      if (b1 - b0 > 0.02) {
        if (byZ) {
          B.hidden(b0, lo, s, b1, hi, t, kind, name);
        } else {
          B.hidden(s, lo, b0, t, hi, b1, kind, name);
        }
      }
    }
    return this;
  }

  /* A bar from a to b, each [u, y, v], r from its middle to its flats. */
  bar(m, a, b, r, { solid = false, name = 'frame', fine = false } = {}) {
    const A = this.p(...a);
    const E = this.p(...b);
    const d = [E[0] - A[0], E[1] - A[1], E[2] - A[2]];
    const l = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]);
    const w = d.map((q) => q / l);
    /* a way across it, and the way across both */
    const up = Math.abs(w[1]) > 0.8 ? [this.hx, 0, this.hz] : [0, 1, 0];
    let s = [w[1] * up[2] - w[2] * up[1], w[2] * up[0] - w[0] * up[2], w[0] * up[1] - w[1] * up[0]];
    const sl = Math.sqrt(s[0] * s[0] + s[1] * s[1] + s[2] * s[2]);
    s = s.map((q) => (q / sl) * r);
    const t = [(s[1] * w[2] - s[2] * w[1]), (s[2] * w[0] - s[0] * w[2]), (s[0] * w[1] - s[1] * w[0])];
    const ring = (O) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([p, q]) => O.map((o, k) => o + s[k] * p + t[k] * q));
    const P = ring(A);
    const Q = ring(E);
    const at = this.K.raw(m, A[0], A[2], fine);
    for (let k = 0; k < 4; k += 1) {
      const n = (k + 1) % 4;
      at.push(...P[k], ...Q[k], ...Q[n], ...P[k], ...Q[n], ...P[n]);
    }
    at.push(...P[0], ...P[1], ...P[2], ...P[0], ...P[2], ...P[3], ...Q[0], ...Q[2], ...Q[1], ...Q[0], ...Q[3], ...Q[2]);
    if (solid) {
      this.K.B.cap('dhMetal', A, E, r, { name, kind: 'wall', draw: false });
    }
    return this;
  }

  /* An upright: a round post. */
  post(m, u, v, y0, y1, r, o = {}) {
    const a = this.p(u, y0, v);
    this.K.B.post(m, a[0], a[2], a[1], this.y + y1, r, { name: 'post', ...o });
    return this;
  }

  /*
   * A LATTICE between a and b, [u, y, v] each, `s` square: four chords, and
   * a brace across every bay. The solid is one bar as thick as it is.
   */
  truss(m, a, b, s, { r = 0.035, brace = 'dhMetal', solid = true, name = 'truss' } = {}) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const L = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]);
    const tall = Math.abs(d[1]) > L * 0.7;
    const h = s / 2;
    /* the two ways across it, in this frame */
    const e = tall ? [[1, 0, 0], [0, 0, 1]] : [[0, 1, 0], [-d[2] / L, 0, d[0] / L]];
    const c = (t, p, q) => [0, 1, 2].map((k) => a[k] + d[k] * t + (e[0][k] * p + e[1][k] * q) * h);
    for (const [p, q] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      this.bar(m, c(0, p, q), c(1, p, q), r);
    }
    const n = Math.max(1, Math.round(L / (s * 1.25)));
    for (let k = 0; k < n; k += 1) {
      const t0 = k / n;
      const t1 = (k + 1) / n;
      const f = k % 2 ? 1 : -1;
      for (const [A, E] of [[[-f, 1], [f, 1]], [[-f, -1], [f, -1]], [[1, -f], [1, f]], [[-1, -f], [-1, f]]]) {
        this.bar(brace, c(t0, ...A), c(t1, ...E), r * 0.62, { fine: true });
      }
    }
    if (solid) {
      this.K.B.cap('dhMetal', this.p(...a), this.p(...b), h, { name, kind: 'wall', draw: false });
    }
    return this;
  }

  /*
   * A ROOF over u0 to u1, v0 to v1 whose eaves are at y and which stands out
   * `over` past the walls. kind: 'gable' its ridge along u, 'hip' four
   * slopes, 'shed' one, up toward v1. `under` paints what is seen from below.
   */
  roof(kind, m, u0, v0, u1, v1, y, rise, { over = 0.5, under = m, side = 'dhPlaster', trim = null, name = 'roof', thick = 0.12 } = {}) {
    const a = u0 - over;
    const b = u1 + over;
    const c = v0 - over;
    const d = v1 + over;
    const mid = (c + d) / 2;
    const slope = rise / (kind === 'shed' ? v1 - v0 : (v1 - v0) / 2);
    const e = y - slope * over;
    const top = y + rise;
    const T = thick;
    const plane = (pts) => {
      this.face(m, pts.map(([u, h, v]) => [u, h + T, v]));
      this.face(under, [...pts].reverse());
    };
    const lip = (p, q) => this.face(trim || m, [[p[0], p[1], p[2]], [q[0], q[1], q[2]], [q[0], q[1] + T, q[2]], [p[0], p[1] + T, p[2]]]);
    if (kind === 'shed') {
      const h1 = top + slope * over;
      plane([[a, e, c], [b, e, c], [b, h1, d], [a, h1, d]]);
      lip([a, e, c], [b, e, c]);
      lip([b, h1, d], [a, h1, d]);
      lip([b, e, c], [b, h1, d]);
      lip([a, h1, d], [a, e, c]);
      this.face(side, [[u1, y, v0], [u1, y, v1], [u1, top, v1]]);
      this.face(side, [[u0, y, v1], [u0, y, v0], [u0, top, v1]]);
      this.face(side, [[u1, y, v1], [u0, y, v1], [u0, top, v1], [u1, top, v1]]);
      this.steps(a, c, b, d, [[0, e], [1, h1]], T, name);
      return this;
    }
    if (kind === 'gable') {
      plane([[a, e, c], [b, e, c], [b, top, mid], [a, top, mid]]);
      plane([[b, e, d], [a, e, d], [a, top, mid], [b, top, mid]]);
      lip([a, e, c], [b, e, c]);
      lip([b, e, d], [a, e, d]);
      for (const [p, q] of [[b, 1], [a, -1]]) {
        const s = q > 0 ? [c, d] : [d, c];
        lip([p, e, s[0]], [p, top, mid]);
        lip([p, top, mid], [p, e, s[1]]);
      }
      this.face(side, [[u1, y, v0], [u1, y, v1], [u1, top, mid]]);
      this.face(side, [[u0, y, v1], [u0, y, v0], [u0, top, mid]]);
    } else {
      const run = Math.min((d - c) / 2, (b - a) / 2);
      const p = [a + run, top, mid];
      const q = [b - run, top, mid];
      plane([[a, e, c], [b, e, c], q, p]);
      plane([[b, e, d], [a, e, d], p, q]);
      plane([[b, e, c], [b, e, d], q]);
      plane([[a, e, d], [a, e, c], p]);
      lip([a, e, c], [b, e, c]);
      lip([b, e, c], [b, e, d]);
      lip([b, e, d], [a, e, d]);
      lip([a, e, d], [a, e, c]);
    }
    this.steps(a, c, b, d, [[0, e], [0.5, top], [1, e]], T, name);
    return this;
  }

  /* The solid under a slope: a stair of thin boxes, each half a metre or so
   * down it. `line` is heights at shares of the way from v = c to d. */
  steps(a, c, b, d, line, thick, name) {
    for (let k = 0; k + 1 < line.length; k += 1) {
      const [s0, y0] = line[k];
      const [s1, y1] = line[k + 1];
      const n = Math.max(1, Math.ceil(Math.abs(y1 - y0) / 0.35));
      for (let q = 0; q < n; q += 1) {
        const v0 = c + (d - c) * (s0 + ((s1 - s0) * q) / n);
        const v1 = c + (d - c) * (s0 + ((s1 - s0) * (q + 1)) / n);
        const h0 = y0 + ((y1 - y0) * q) / n;
        const h1 = y0 + ((y1 - y0) * (q + 1)) / n;
        this.solid(a, Math.min(h0, h1) - 0.02, v0, b, (h0 + h1) / 2 + thick, v1, name);
      }
    }
  }

  /*
   * WHAT IS SET IN A WALL: on: 'v-' the wall that looks to the left of u,
   * 'v+' its right, 'u+' and 'u-' the ends; `off` is where that wall is, `s`
   * the middle of the thing along it and y its foot. A window has a frame
   * and a sill; a door is a leaf in its frame; a shutter is ribbed.
   */
  on(wall, off) {
    const t = { 'v-': 0, 'u+': 1, 'v+': 2, 'u-': 3 }[wall];
    const s = [1, 1, -1, -1][t];
    /* a point s along it to the reader's right, y up, `d` out of it */
    const q = (a, y, d) => (t % 2 === 0 ? [s * a, y, off - s * d] : [off + s * d, y, s * a]);
    return (a) => (x, y, d) => {
      const c = q(0, y, d);
      return t % 2 === 0 ? [a + s * x, y, c[2]] : [c[0], y, a + s * x];
    };
  }

  inset(wall, off, s, y, w, h, m, { frame = 'dhFrame', deep = 0.05, bars = 0, sill = true } = {}) {
    const at = this.on(wall, off)(s);
    const f = 0.07;
    const quad = (mm, x0, y0, x1, y1, d) => this.face(mm, [at(x0, y0, d), at(x1, y0, d), at(x1, y1, d), at(x0, y1, d)]);
    quad(m, -w / 2, y, w / 2, y + h, 0.012);
    const bar = (x0, y0, x1, y1, d) => {
      quad(frame, x0, y0, x1, y1, d);
      this.face(frame, [at(x0, y1, d), at(x1, y1, d), at(x1, y1, 0), at(x0, y1, 0)]);
      this.face(frame, [at(x0, y0, 0), at(x1, y0, 0), at(x1, y0, d), at(x0, y0, d)]);
      this.face(frame, [at(x0, y0, 0), at(x0, y0, d), at(x0, y1, d), at(x0, y1, 0)]);
      this.face(frame, [at(x1, y0, d), at(x1, y0, 0), at(x1, y1, 0), at(x1, y1, d)]);
    };
    bar(-w / 2 - f, y + h, w / 2 + f, y + h + f, deep);
    bar(-w / 2 - f, y, -w / 2, y + h, deep);
    bar(w / 2, y, w / 2 + f, y + h, deep);
    if (sill) {
      bar(-w / 2 - f * 1.6, y - f, w / 2 + f * 1.6, y, deep * 2.2);
    }
    for (let k = 1; k <= bars; k += 1) {
      const x = -w / 2 + (w * k) / (bars + 1);
      quad(frame, x - 0.03, y, x + 0.03, y + h, deep * 0.6);
    }
    return this;
  }

  window(wall, off, s, y, w, h, o = {}) {
    return this.inset(wall, off, s, y, w, h, 'dhWindow', { bars: Math.max(0, Math.round(w / 0.95) - 1), ...o });
  }

  door(wall, off, s, y, w, h, m = 'dhMetal', o = {}) {
    return this.inset(wall, off, s, y, w, h, m, { sill: false, ...o });
  }

  /* one of the page of prints (./swept.js), or a board of it */
  print(wall, off, s, y, w, h, name) {
    const at = this.on(wall, off)(s);
    const c = this.p(...at(0, y + h / 2, 0.03));
    const e = this.p(...at(0, y + h / 2, 1.03));
    this.K.B.prints.push({ x: c[0], y: c[1], z: c[2], w, h, print: name, hx: e[0] - c[0], hz: e[2] - c[2] });
    return this;
  }

  /* cloth or tin that runs in folds along u, from y0 to y1 */
  folds(m, u0, u1, v, y0, y1, each = 0.3, deep = 0.04) {
    const n = Math.max(2, Math.round((u1 - u0) / each) * 2);
    for (let k = 0; k < n; k += 1) {
      const a = u0 + ((u1 - u0) * k) / n;
      const b = u0 + ((u1 - u0) * (k + 1)) / n;
      const va = v + (k % 2 ? deep : -deep);
      const vb = v + (k % 2 ? -deep : deep);
      this.sheet(m, [[a, y0, va], [b, y0, vb], [b, y1, vb], [a, y1, va]]);
    }
    return this;
  }
}

export class VenueKit {
  constructor(B, C, G, set, R, tools) {
    this.B = B;
    this.C = C;
    this.G = G;
    this.set = set;
    this.R = R;
    Object.assign(this, tools);
    B.raws = new Map();
    B.kerbside = [];
    this.houses = new Map((set.data.houses || []).map((h) => [h.id, h]));
    this.built = new Set();
  }

  /* where the corners of a triangle are written, by paint and by square.
   * `fine`: true for what is drawn near by only and not at all on Low, 'far'
   * for what is drawn at any distance and not on Low, 'mid' for what is drawn
   * at any distance and on Low a quarter of a kilometre off at most. */
  raw(m, x, z, fine) {
    const key = `${m}|${Math.floor(x / 44)}|${Math.floor(z / 44)}|${fine || ''}`;
    let q = this.B.raws.get(key);
    if (!q) {
      q = { m, x, z, fine, pos: [] };
      this.B.raws.set(key, q);
    }
    return q.pos;
  }

  /* A frame at x, z looking toward tx, tz, on the ground, or at height y. */
  at(x, z, tx, tz, y = null) {
    const dx = tx - x;
    const dz = tz - z;
    const l = Math.sqrt(dx * dx + dz * dz);
    return new Frame(this, x, y === null ? this.G.floor(x, z) : y, z, dx / l, dz / l);
  }

  /* One on the lap: s round it, d right of its middle, u the way it goes. */
  lap(s, d = 0) {
    const p = this.pointAt(s, d, {});
    return new Frame(this, p.x, p.y, p.z, p.hx, p.hz);
  }

  /*
   * A building of the survey's: { F, L, W, y } with F at one corner of the
   * box round its outline, u along its longest side for L metres and v
   * across it for W, on the lowest ground under it.
   */
  house(id) {
    const h = this.houses.get(id);
    this.built.add(id);
    const P = [];
    for (let k = 0; k < h.at.length; k += 2) {
      P.push([h.at[k], h.at[k + 1]]);
    }
    let best = 0;
    let way = [1, 0];
    P.forEach((a, k) => {
      const b = P[(k + 1) % P.length];
      const l = Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1]));
      if (l > best) {
        best = l;
        way = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      }
    });
    const U = P.map((p) => p[0] * way[0] + p[1] * way[1]);
    const V = P.map((p) => -p[0] * way[1] + p[1] * way[0]);
    const u0 = Math.min(...U);
    const v0 = Math.min(...V);
    const L = Math.max(...U) - u0;
    const W = Math.max(...V) - v0;
    const x = u0 * way[0] - v0 * way[1];
    const z = u0 * way[1] + v0 * way[0];
    const y = Math.min(...P.map((p) => this.G.floor(p[0], p[1])));
    const F = new Frame(this, x, y, z, way[0], way[1]);
    const c = P.map((p) => [p[0], p[1]]);
    this.take(Math.min(...c.map((q) => q[0])), Math.min(...c.map((q) => q[1])), Math.max(...c.map((q) => q[0])), Math.max(...c.map((q) => q[1])));
    return { F, L, W, y, tall: h.tall, kind: h.kind };
  }

  /*
   * WHAT STANDS ALONG A LINE: { kind, at: [x, z, ...], high, ... } of
   * ./venues/, drawn by ./venuemesh.js. It is cut in lengths of four metres
   * at the most and stands on the ground; its solid is bars as thick as it is.
   *   armco     a steel rail on posts
   *   concrete  a low wall, white with a red and white top unless `plain`
   *   tyres     a row of tyres, three high
   *   fence     chain link on posts, `high` metres
   *   sheet     corrugated tin or a tarpaulin on posts
   *   boards    printed boards on posts
   */
  line(w) {
    const { kind, at, high = { armco: 0.8, concrete: 0.9, tyres: 0.93, fence: 2.4, sheet: 2, boards: 1.1 }[kind] } = w;
    const pts = [];
    for (let k = 0; k + 3 < at.length; k += 2) {
      const dx = at[k + 2] - at[k];
      const dz = at[k + 3] - at[k + 1];
      const l = Math.sqrt(dx * dx + dz * dz);
      const n = Math.max(1, Math.ceil(l / (w.every || 4)));
      for (let q = k ? 1 : 0; q <= n; q += 1) {
        const x = at[k] + (dx * q) / n;
        const z = at[k + 1] + (dz * q) / n;
        pts.push({ x, y: this.G.floor(x, z) + (w.up || 0), z });
      }
    }
    const thick = { armco: 0.12, concrete: 0.16, tyres: 0.32, fence: 0.05, sheet: 0.06, boards: 0.07 }[kind];
    for (let k = 0; k + 1 < pts.length; k += 1) {
      const a = pts[k];
      const b = pts[k + 1];
      const low = kind === 'armco' ? 0.55 : (kind === 'boards' ? 0.42 : thick);
      const step = w.step || (kind === 'fence' || kind === 'sheet' ? 0.34 : thick * 2);
      const n = Math.max(1, Math.ceil((high - low - thick) / step) + 1);
      for (let q = 0; q < n; q += 1) {
        const y = n > 1 ? low + ((high - thick - low) * q) / (n - 1) : high - thick;
        this.B.cap('dhMetal', [a.x, a.y + y, a.z], [b.x, b.y + y, b.z], thick, { name: w.name || kind, kind: 'wall', draw: false });
      }
    }
    /* what is printed along it, a board every `each` metres, on the side
     * `face` says: 1 the right of the way the line runs, -1 its left */
    if (w.prints) {
      let on = 0;
      const each = w.each || 4;
      for (let k = 0; k + 1 < pts.length; k += 1) {
        const a = pts[k];
        const b = pts[k + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const l = Math.sqrt(dx * dx + dz * dz);
        const n = Math.max(1, Math.round(l / each));
        for (const g of w.face ? [w.face] : [1, -1]) {
          for (let q = 0; q < n; q += 1) {
            const t = (q + 0.5) / n;
            const fx = (-g * dz) / l;
            const fz = (g * dx) / l;
            const [lo, hi] = w.band || [0.12, high - 0.06];
            const name = w.prints[(on + q) % w.prints.length];
            if (name) {
              this.B.prints.push({ x: a.x + dx * t + fx * (thick + 0.015), y: a.y + (b.y - a.y) * t + (lo + hi) / 2, z: a.z + dz * t + fz * (thick + 0.015), w: (l / n) * 0.985, h: hi - lo, print: name, hx: fx, hz: fz });
            }
          }
        }
        on += n;
      }
    }
    this.B.kerbside.push({ ...w, high, pts });
  }

  /* A place to fly through: `w` wide about u, v of a frame, from h0 to h1,
   * the way across it the frame's own u. */
  gap(F, u, v, w, h0, h1, name) {
    const [x, , z] = F.p(u, 0, v);
    this.gaps.push({ x, z, w, h0: F.y + h0, h1: F.y + h1, along: 'x', turn: Math.atan2(-F.hz, F.hx), name });
  }

  /* A flat of any outline at height y, looking up: [x, z, x, z, ...]. */
  flat(m, at, y) {
    const P = [];
    let area = 0;
    for (let k = 0; k < at.length; k += 2) {
      P.push([at[k], at[k + 1]]);
      area += at[k] * at[(k + 3) % at.length] - at[(k + 2) % at.length] * at[k + 1];
    }
    if (area < 0) {
      P.reverse();
    }
    const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const out = this.raw(m, P[0][0], P[0][1], false);
    /* an ear at a time: a corner no other corner lies inside */
    for (let guard = 0; P.length > 2 && guard < 4000; guard += 1) {
      const n = P.length;
      const k = guard % n;
      const [a, b, c] = [P[(k + n - 1) % n], P[k], P[(k + 1) % n]];
      if (turn(a, b, c) <= 0 && n > 3) {
        continue;
      }
      if (P.some((q) => q !== a && q !== b && q !== c && turn(a, b, q) >= 0 && turn(b, c, q) >= 0 && turn(c, a, q) >= 0)) {
        continue;
      }
      out.push(a[0], y, a[1], c[0], y, c[1], b[0], y, b[1]);
      P.splice(k, 1);
    }
  }

  /* A wire, which is a pixel wide from any range: from a to b in the world,
   * hanging `sag` at its middle. Nothing hits it. */
  string(a, b, sag) {
    this.B.kerbside.push({ kind: 'string', a, b, sag, pts: [] });
  }

  /* A pole and what it carries: wires go from one to the next of `at`. */
  poles(at, { high = 8, r = 0.13, sag = 0.7, m = 'dhConcrete', arms = 1 } = {}) {
    let was = null;
    for (let k = 0; k + 1 < at.length; k += 2) {
      const [x, z] = [at[k], at[k + 1]];
      const y = this.G.floor(x, z);
      const nx = at[k + 2] !== undefined ? at[k + 2] - x : x - at[k - 2];
      const nz = at[k + 3] !== undefined ? at[k + 3] - z : z - at[k - 1];
      const F = this.at(x, z, x + nx, z + nz);
      this.B.post(m, x, z, y - 0.4, y + high, r, { name: 'pole' });
      const ends = [];
      for (let q = 0; q < arms; q += 1) {
        const h = high - 0.35 - q * 0.7;
        F.bar('dhMetal', [0, h, -0.7], [0, h, 0.7], 0.045);
        for (const v of [-0.6, 0, 0.6]) {
          F.bar('dhWhite', [0, h, v], [0, h + 0.2, v], 0.05, { fine: true });
          ends.push(F.p(0, h + 0.2, v));
        }
      }
      if (was) {
        ends.forEach((e, q) => this.string(was[q], e, sag));
      }
      was = ends;
    }
  }

  /* ------------ what stands round every track ------------ */

  /* The line itself, for who needs its lengths. */
  get ring() {
    return this.C;
  }

  /* s round, `past` metres outside the tar on `side` (1 right, -1 left): a
   * frame looking at the road, with the road's own way to its right. */
  beside(s, side, past) {
    const { C } = this;
    const at = ((s % C.length) + C.length) % C.length;
    const i = Math.min(C.n - 1, Math.floor(at / C.step));
    const d = side * (C.half[i] + past);
    const p = this.pointAt(at, d, {});
    const q = this.pointAt(at, 0, {});
    return this.at(p.x, p.z, q.x, q.z);
  }

  /* Whether a thing `r` round can stand at x, z: clear of what is there, and
   * of every length of road by `past`. */
  room(x, z, r, past = 3.5) {
    const { C } = this;
    return this.free(x, z, r) && (!nearest(x, z, -1, near) || (Math.abs(near.d) - C.half[near.i] > past));
  }

  /* A MARSHAL'S POST: a low deck, an orange hut open on the road's side, a
   * rail before it, a flag, and whoever is on duty. False where it will not
   * fit. */
  marshal(s, side, past = 6) {
    const F = this.beside(s, side, past);
    if (!this.room(F.x, F.z, 1.9, 3.8)) {
      return false;
    }
    F.box('dhConcrete', -1.5, -0.7, -1.5, 1.3, 0.28, 1.5, { name: 'marshal post' });
    F.box('dhOrange', -1.4, 0.28, -1.15, -1.25, 2.3, 1.15, { name: 'marshal post' });
    F.box('dhOrange', -1.4, 0.28, -1.15, 0.1, 2.3, -1.02, { name: 'marshal post' });
    F.box('dhOrange', -1.4, 0.28, 1.02, 0.1, 2.3, 1.15, { name: 'marshal post' });
    F.box('dhWhite', -1.6, 2.3, -1.35, 0.5, 2.46, 1.35, { name: 'marshal post', foot: true });
    for (const h of [0.72, 1.15]) {
      F.bar('dhWhite', [1.2, h, -1.4], [1.2, h, 1.4], 0.035);
    }
    for (const v of [-1.4, 0, 1.4]) {
      F.bar('dhWhite', [1.2, 0.2, v], [1.2, 1.18, v], 0.035, { solid: true, name: 'rail' });
    }
    const [fx, , fz] = F.p(-1.3, 0, 1.5);
    /* green: the road is clear. It was yellow at two posts in three, which
     * is a danger ahead to anybody who has driven a track day. The roll stays
     * so that nothing after it moves. */
    this.R.chance(0.7);
    this.flag(fx, fz, 4.3, 'dhTeal');
    this.person(...F.p(0.4, 0.28, this.R.range(-0.4, 0.4)), false);
    this.take(F.x - 2, F.z - 2, F.x + 2, F.z + 2);
    return true;
  }

  /* a flag that flies, on a pole */
  flag(x, z, high = 5, m = 'dhRed') {
    const y = this.G.floor(x, z);
    this.B.post('dhMetal', x, z, y - 0.5, y + high, 0.045, { name: 'flag pole' });
    this.B.pennants.push({ x, y: y + high, z, m, band: m !== 'dhWhite' });
  }

  /* A board that counts down to a corner: 100, 50. */
  count(s, side, m) {
    const F = this.beside(s, side, 2.2);
    if (!this.room(F.x, F.z, 0.6, 1.6)) {
      return;
    }
    const p = this.pointAt(((s % this.C.length) + this.C.length) % this.C.length, 0, {});
    this.B.prints.push({ x: F.x, y: F.y + 1.55, z: F.z, w: 0.9, h: 1.3, print: `b${m}`, hx: -p.hx, hz: -p.hz, post: true });
    this.B.post('dhMetal', F.x + p.hx * 0.07, F.z + p.hz * 0.07, F.y - 0.4, F.y + 2.1, 0.05, { name: 'brake board' });
  }

  /* Cones at [s, past the tar, minus for the left], or [x, z] when `flat`.
   * A car sends one flying: nothing is solid about them. */
  cones(list, flat = false) {
    for (const [a, b] of list) {
      const F = flat ? this.at(a, b, a + 1, b) : this.beside(a, b < 0 ? -1 : 1, Math.abs(b));
      if (!flat && !this.free(F.x, F.z, 0.2)) {
        continue;
      }
      F.box('dhOrange', -0.19, 0, -0.19, 0.19, 0.05, 0.19, { solid: false });
      const ring = (r, y) => [[r, y, r], [r, y, -r], [-r, y, -r], [-r, y, r]];
      const at = [[0.14, 0.05], [0.095, 0.27], [0.06, 0.43], [0.025, 0.6]];
      for (let k = 0; k < 3; k += 1) {
        const P = ring(...at[k]);
        const Q = ring(...at[k + 1]);
        for (let q = 0; q < 4; q += 1) {
          const n = (q + 1) % 4;
          F.face(k === 1 ? 'dhWhite' : 'dhOrange', [P[q], P[n], Q[n], Q[q]].reverse());
        }
      }
    }
  }

  /*
   * A LOW STAND: `rows` steps up and back from its front, which runs from
   * x, z to tx, tz with the road on its LEFT hand, a rail before it, and people
   * on it, `full` of its places taken. `m` is what its steps are of.
   */
  stand(x, z, tx, tz, { rows = 4, full = 0.62, m = 'dhConcrete', back = 'dhNavy', roof = false, deep = 0.82, rise = 0.42, cheer = 0.35, y = null } = {}) {
    const F = this.at(x, z, tx, tz, y);
    const L = Math.sqrt((tx - x) * (tx - x) + (tz - z) * (tz - z));
    const lift = 0.35;
    for (let r = 0; r < rows; r += 1) {
      const h = lift + r * rise;
      F.box(m, 0, r ? h - rise : -0.8, r * deep, L, h, (r + 1) * deep, { name: 'stand' });
      F.box(r % 2 ? 'dhWhite' : 'dhYellow', 0, h - 0.07, r * deep - 0.02, L, h, r * deep, { solid: false, fine: true });
      /* the front row are people; behind it they are drawn on strips
       * (./fans.js), a few seats long with gaps between, or only the nearest
       * two hundred seats of a full stand would have anybody in them */
      if (r === 0) {
        for (let u = 0.45; u < L - 0.3; u += 0.62) {
          if (this.R.chance(full)) {
            this.person(...F.p(u + this.R.range(-0.12, 0.12), h, 0.55 * deep), this.R.chance(cheer));
          }
        }
        continue;
      }
      for (let u = this.R.range(0.1, 0.9); u < L - 0.8;) {
        const seats = Math.min(Math.floor((L - 0.1 - u) / 0.66), 2 + Math.floor(this.R.range(0, 7)));
        const [x0, , z0] = F.p(u, 0, (r + 0.5) * deep);
        const [x1, , z1] = F.p(u + seats * 0.66, 0, (r + 0.5) * deep);
        this.B.fans.push({ x0, z: z0, x1, z1, y: F.y + h + 0.02 });
        u += seats * 0.66 + this.R.range(0, 5) * (1 - full);
      }
    }
    const D = rows * deep;
    const top = lift + (rows - 1) * rise;
    F.box(back, 0, -0.8, D, L, top + 1.05, D + 0.12, { name: 'stand' });
    for (const u of [0, L - 0.1]) {
      F.box(back, u, -0.8, 0.02, u + 0.1, lift + 0.55, D, { name: 'stand' });
    }
    for (const h of [0.55, 1.0]) {
      F.bar('dhWhite', [0, h + lift, -0.35], [L, h + lift, -0.35], 0.03);
    }
    for (let u = 0; u <= L + 0.01; u += L / Math.max(1, Math.round(L / 2.4))) {
      F.bar('dhWhite', [u, -0.3, -0.35], [u, 1.03 + lift, -0.35], 0.03, { solid: true, name: 'rail' });
      if (roof) {
        F.bar('dhWhite', [u, top, D - 0.2], [u, top + 2.9, D - 0.2], 0.06, { solid: true, name: 'stand post' });
      }
    }
    if (roof) {
      F.roof('shed', 'dhMetal', 0, -0.2, L, D, top + 2.5, 0.4, { side: back, over: 0.35 });
    }
    const [ax, , az] = F.p(L / 2, 0, D / 2);
    const w = Math.max(L, D) / 2 + 1;
    this.take(ax - w * Math.abs(F.hx) - D * Math.abs(F.hz) / 2 - 1, az - w * Math.abs(F.hz) - D * Math.abs(F.hx) / 2 - 1, ax + w * Math.abs(F.hx) + D * Math.abs(F.hz) / 2 + 1, az + w * Math.abs(F.hz) + D * Math.abs(F.hx) / 2 + 1);
    return F;
  }

  /* A tent on four legs, three metres to a side or what is asked, its eaves
   * hung with a flap. Rows of them are a paddock. */
  tent(x, z, tx, tz, { l = 3, w = 3, m = 'dhTent', trim = 'dhRed', high = 2.25 } = {}) {
    const F = this.at(x, z, tx, tz);
    for (const [a, b] of [[0, 0], [l, 0], [0, w], [l, w]]) {
      F.bar('dhMetal', [a, -0.2, b], [a, high, b], 0.035, { solid: true, name: 'tent pole' });
    }
    const T = [l / 2, high + 0.95, w / 2];
    const P = [[0, high, 0], [l, high, 0], [l, high, w], [0, high, w]];
    P.forEach((p, k) => {
      const q = P[(k + 1) % 4];
      F.sheet(m, [p, q, T]);
      F.sheet(trim, [[p[0], high - 0.28, p[2]], [q[0], high - 0.28, q[2]], q, p]);
    });
    F.solid(0, high, 0, l, high + 0.3, w, 'tent');
    this.take(...[F.p(-0.3, 0, -0.3), F.p(l + 0.3, 0, w + 0.3)].flatMap((p) => [p[0], p[2]]));
    return F;
  }

  /* A box lorry that brought a team, its name on its sides: x, z its tail,
   * nose toward tx, tz. */
  lorry(x, z, tx, tz, { m = 'dhWhite', cab = 'dhRed', print = 'tengu', l = 7.6 } = {}) {
    const F = this.at(x, z, tx, tz);
    const W = 1.2;
    F.box(m, 0, 0.95, -W, l - 2.2, 3.45, W, { name: 'lorry', foot: true });
    F.box(cab, l - 2.05, 0.55, -W * 0.94, l, 2.0, W * 0.94, { name: 'lorry', foot: true });
    F.box(cab, l - 2.05, 2.0, -W * 0.9, l - 0.35, 2.85, W * 0.9, { name: 'lorry' });
    F.face('dhWindow', [[l - 0.33, 2.02, W * 0.8], [l - 0.33, 2.02, -W * 0.8], [l - 0.33, 2.7, -W * 0.8], [l - 0.33, 2.7, W * 0.8]].reverse());
    F.inset('v+', W * 0.9, l - 1.15, 2.05, 1.1, 0.62, 'dhWindow', { sill: false, deep: 0.02 });
    F.inset('v-', -W * 0.9, l - 1.15, 2.05, 1.1, 0.62, 'dhWindow', { sill: false, deep: 0.02 });
    F.box('dhIron', 0.1, 0.55, -W * 0.8, l - 0.2, 0.95, W * 0.8, { solid: false });
    F.box('dhFrame', l - 0.02, 0.6, -W * 0.8, l + 0.05, 0.85, W * 0.8, { solid: false });
    for (const u of [1.1, 2.0, l - 1.1]) {
      for (const g of [1, -1]) {
        this.wheel(F, u, 0.46, g * (W - 0.12), 0.46, g);
      }
    }
    F.print('v+', W, (l - 2.2) / 2, 1.5, l - 3, (l - 3) / 4, print);
    F.print('v-', -W, (l - 2.2) / 2, 1.5, l - 3, (l - 3) / 4, print);
    this.take(...[F.p(-0.4, 0, -W - 0.4), F.p(l + 0.4, 0, W + 0.4)].flatMap((p) => [p[0], p[2]]));
    return F;
  }

  /* a wheel: eight flats and a pale hub, its outside on the side g is of */
  wheel(F, u, y, v, r, g) {
    const P = [];
    for (const [a, b] of [[1, 0.41], [0.41, 1], [-0.41, 1], [-1, 0.41], [-1, -0.41], [-0.41, -1], [0.41, -1], [1, -0.41]]) {
      P.push([u + a * r * 0.92, y + b * r * 0.92]);
    }
    const disc = (k, o, m) => F.face(m, (g > 0 ? P : [...P].reverse()).map(([a, b]) => [u + (a - u) * k, y + (b - y) * k, v + g * o]).reverse());
    disc(1, 0.14, 'dhIron');
    disc(0.55, 0.15, 'dhMetal');
    for (let k = 0; k < 8; k += 1) {
      const [a, b] = [P[k], P[(k + 1) % 8]];
      F.sheet('dhIron', [[a[0], a[1], v - g * 0.12], [b[0], b[1], v - g * 0.12], [b[0], b[1], v + g * 0.14], [a[0], a[1], v + g * 0.14]]);
    }
  }

  /* A palm: a trunk with a lean to it, a skirt of dead leaves, and
   * those that go out and over. */
  palm(x, z, { tall = [9.5, 15] } = {}) {
    const { R } = this;
    const H = R.range(tall[0], tall[1]);
    const a = R.range(0, 6.283);
    const F = this.at(x, z, x + Math.cos(a), z + Math.sin(a));
    const lean = R.range(0.2, 0.9);
    F.bar('dhTimberDark', [0, -0.3, 0], [lean * 0.35, H * 0.55, 0], 0.2, { solid: true, name: 'palm', fine: 'mid' });
    F.bar('dhTimberDark', [lean * 0.35, H * 0.55, 0], [lean, H, 0], 0.15, { solid: true, name: 'palm', fine: 'mid' });
    F.box('dhGrassDry', lean - 0.34, H - 1.3, -0.34, lean + 0.34, H - 0.1, 0.34, { solid: false, fine: 'mid' });
    /* Six plain ones for everybody; and where there is the room for it, eight
     * more over them that are drawn as fronds are, a spine that arches and
     * hangs and a comb of leaves down each side of it. */
    const n = 14;
    for (let k = 0; k < n; k += 1) {
      const comb = k >= 6;
      const t = (comb ? (k - 6) / 8 + 0.06 : k / 6) * 6.283 + R.range(-0.2, 0.2);
      const c = Math.cos(t);
      const s = Math.sin(t);
      const long = R.range(2.6, 3.4) * (comb ? 1 : 0.9);
      const up = comb ? (k % 2 ? 1.15 : 0.7) : 0.3;
      const down = comb ? (k % 2 ? 1.0 : 1.7) : 1.7;
      const at = (r, y, w) => [lean + c * r - s * w, H + y, s * r + c * w];
      const over = (q) => up * 4 * q * (1 - q) * (1 - 0.25 * q) - down * q * q;
      if (!comb) {
        const y = over(0.52);
        F.sheet('dhPlantDark', [at(0, 0, 0), at(long * 0.5, y - 0.14, -0.4), at(long * 0.56, y, 0), at(long * 0.5, y - 0.14, 0.4)], 'mid');
        F.sheet('dhPine', [at(long * 0.5, y - 0.14, -0.4), at(long, over(1), 0), at(long * 0.56, y, 0)], 'mid');
        F.sheet('dhPine', [at(long * 0.56, y, 0), at(long, over(1), 0), at(long * 0.5, y - 0.14, 0.4)], 'mid');
        continue;
      }
      const TEETH = 4;
      for (let q = 0; q < TEETH; q += 1) {
        const a0 = 0.05 + (q / TEETH) * 0.95;
        const a1 = 0.05 + ((q + 1) / TEETH) * 0.95;
        const tip = Math.min(1.06, a1 + 0.1);
        const w = 0.62 * Math.sin(Math.PI * Math.min(0.94, 0.2 + a0 * 0.78));
        for (const g of [-1, 1]) {
          F.sheet(g > 0 ? 'dhPlant' : 'dhPine', [at(long * a0, over(a0), 0), at(long * tip, over(tip) - 0.24 - 0.2 * a0, g * w), at(long * a1, over(a1), 0)], 'far');
        }
      }
    }
  }

  /* A row of cars from x, z to x1, z1, each looking along hx, hz, some of
   * the places empty. */
  row(x, z, x1, z1, hx, hz, each = 2.7, full = 0.85) {
    const dx = x1 - x;
    const dz = z1 - z;
    const l = Math.sqrt(dx * dx + dz * dz);
    const h = Math.sqrt(hx * hx + hz * hz);
    const n = Math.floor(l / each) + 1;
    for (let k = 0; k < n; k += 1) {
      const t = (k * each) / l;
      const body = BODY[Math.floor(this.R.next() * BODY.length)];
      const colour = PAINT[Math.floor(this.R.next() * PAINT.length)];
      const back = this.R.chance(0.35) ? -1 : 1;
      const j = this.R.range(-0.3, 0.3);
      if (this.R.chance(full)) {
        this.car(x + dx * t + (hx / h) * j, z + dz * t + (hz / h) * j, (back * hx) / h, (back * hz) / h, body, colour);
      }
    }
  }

  /* A car standing still: ./venuemesh.js draws it, this makes it solid. */
  car(x, z, hx, hz, body, colour) {
    const F = this.at(x, z, x + hx, z + hz);
    const [L, W, H] = { hatch: [3.7, 1.64, 1.46], sedan: [4.55, 1.72, 1.34], coupe: [4.3, 1.74, 1.24], van: [4.6, 1.72, 1.92], kei: [3.35, 1.46, 1.7], truck: [4.7, 1.7, 1.95] }[body];
    F.solid(-L / 2, 0.15, -W / 2, L / 2, H * 0.62, W / 2, 'parked car', 'wall');
    F.solid(-L * 0.36, H * 0.6, -W * 0.44, L * 0.2, H, W * 0.44, 'parked car', 'wall');
    this.B.kerbside.push({ kind: 'car', body, colour, x, y: F.y, z, hx: F.hx, hz: F.hz, L, W, H, pts: [] });
    this.take(x - 2.4, z - 2.4, x + 2.4, z + 2.4);
  }
}
