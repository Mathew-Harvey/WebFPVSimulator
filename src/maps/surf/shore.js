/*
 * shore.js: what stands on a real coast. Houses at the angle they were built
 * at, palms, woods, walls of stone, a crowd along an edge: a coast's own file
 * (./at/) says where, off ./real/, and this says how each is made.
 *
 *   new Shore(coast, B, { low, fine })
 *     house(), palm(), tree(), wall(), rail(), road signs and the rest
 *     draw(kit, low)
 *
 * The kit's own boxes stand square to the world and a village does not, so
 * these are drawn as triangles of their own, filed by square of the map and by
 * colour, which the palette then makes one draw a square. What a quad hits
 * under each is as many square boxes, stepped along it, as it takes.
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

import * as THREE from 'three';
import { clumpBlob } from '../../render/clump.js';
import { crowd } from '../downhill/build.js';
import { rng } from '../northpole/frame.js';
import { DEEP } from './ground.js';

const CELL = 130;
export const cellAt = (x, z) => `sf${Math.floor(x / CELL)}_${Math.floor(z / CELL)}`;

/* Triangles by square and colour. */
class Bins {
  constructor() {
    this.map = new Map();
  }

  of(x, z, m) {
    const k = `${cellAt(x, z)}|${m}`;
    let b = this.map.get(k);
    if (!b) {
      b = { chunk: cellAt(x, z), m, pos: [], nor: [] };
      this.map.set(k, b);
    }
    return b;
  }

  give(kit) {
    for (const b of this.map.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
      kit.begin(0, 0, 0, 0, b.chunk);
      kit.add(b.m, g);
    }
    this.map.clear();
  }
}

/* A place turned: u along it, v across, y up from its foot. */
class Turned {
  constructor(bins, x, y, z, yaw) {
    Object.assign(this, {
      bins, x, y, z, c: Math.cos(yaw), s: Math.sin(yaw),
    });
  }

  at(u, y, v) {
    return [this.x + u * this.c - v * this.s, this.y + y, this.z + u * this.s + v * this.c];
  }

  /* a face by its corners, [u, y, v] each, counter clockwise from outside */
  face(m, ...p) {
    const b = this.bins.of(this.x, this.z, m);
    const q = p.map((v) => this.at(...v));
    const [a, d, e] = q;
    const n = [
      (d[1] - a[1]) * (e[2] - a[2]) - (d[2] - a[2]) * (e[1] - a[1]),
      (d[2] - a[2]) * (e[0] - a[0]) - (d[0] - a[0]) * (e[2] - a[2]),
      (d[0] - a[0]) * (e[1] - a[1]) - (d[1] - a[1]) * (e[0] - a[0]),
    ];
    const l = Math.hypot(...n) || 1;
    for (let i = 1; i + 1 < q.length; i += 1) {
      b.pos.push(...q[0], ...q[i], ...q[i + 1]);
      for (let k = 0; k < 3; k += 1) {
        b.nor.push(n[0] / l, n[1] / l, n[2] / l);
      }
    }
  }

  /* a box, u0 to u1 by y0 to y1 by v0 to v1, without its bottom */
  box(m, u0, y0, v0, u1, y1, v1, under = false) {
    this.face(m, [u0, y1, v0], [u0, y1, v1], [u1, y1, v1], [u1, y1, v0]);
    this.face(m, [u0, y0, v1], [u1, y0, v1], [u1, y1, v1], [u0, y1, v1]);
    this.face(m, [u1, y0, v0], [u0, y0, v0], [u0, y1, v0], [u1, y1, v0]);
    this.face(m, [u1, y0, v1], [u1, y0, v0], [u1, y1, v0], [u1, y1, v1]);
    this.face(m, [u0, y0, v0], [u0, y0, v1], [u0, y1, v1], [u0, y1, v0]);
    if (under) {
      this.face(m, [u0, y0, v0], [u1, y0, v0], [u1, y0, v1], [u0, y0, v1]);
    }
  }

  /* a flat thing on one of the four sides ('+v', '-v', '+u', '-u'), `off`
   * out from it: a from-to along the side, b from-to up it */
  pane(m, side, d, a0, b0, a1, b1, off) {
    const o = d + off;
    if (side === '+v') {
      this.face(m, [a0, b0, o], [a1, b0, o], [a1, b1, o], [a0, b1, o]);
    } else if (side === '-v') {
      this.face(m, [a1, b0, -o], [a0, b0, -o], [a0, b1, -o], [a1, b1, -o]);
    } else if (side === '+u') {
      this.face(m, [o, b0, a1], [o, b0, a0], [o, b1, a0], [o, b1, a1]);
    } else {
      this.face(m, [-o, b0, a0], [-o, b0, a1], [-o, b1, a1], [-o, b1, a0]);
    }
  }
}

export class Shore {
  constructor(coast, B, { low = false, fine = false, seed = 90210 } = {}) {
    Object.assign(this, {
      coast, B, low, high: fine, R: rng(seed), bins: new Bins(), palms: [], trees: [],
    });
  }

  turned(x, y, z, yaw) {
    return new Turned(this.bins, x, y, z, yaw);
  }

  /* Solid under something turned: square boxes stepped along it. */
  solid(x, z, w, d, yaw, y0, y1, name = 'house') {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const square = Math.min(Math.abs(c), Math.abs(s)) < 0.06;
    if (square) {
      const [a, b] = Math.abs(c) > 0.5 ? [w, d] : [d, w];
      this.B.hidden(x - a, y0, z - b, x + a, y1, z + b, 'wall', name);
      return;
    }
    const cut = Math.max(1.6, Math.min(w, d) * 0.62);
    const nu = Math.max(1, Math.round(w / cut));
    const nv = Math.max(1, Math.round(d / cut));
    const hu = w / nu;
    const hv = d / nv;
    /* each a little inside what it stands for, so a gap that is seen between
     * two houses is a gap */
    const a = (Math.abs(c) * hu + Math.abs(s) * hv) * 0.86;
    const b = (Math.abs(s) * hu + Math.abs(c) * hv) * 0.86;
    for (let i = 0; i < nu; i += 1) {
      for (let j = 0; j < nv; j += 1) {
        const u = -w + hu * (2 * i + 1);
        const v = -d + hv * (2 * j + 1);
        const px = x + u * c - v * s;
        const pz = z + u * s + v * c;
        this.B.hidden(px - a, y0, pz - b, px + a, y1, pz + b, 'wall', name);
      }
    }
  }

  /*
   * A HOUSE, half `w` along by half `d` across, its bearing `yaw`. `o` is {
   * floors, wall, roof, trim, shut, top: 'gable' | 'hip' | 'flat', pitch,
   * eave, near (its windows have frames), stilts, porch, chimney }.
   */
  house(x, z, w, d, yaw, o = {}) {
    const { R, low } = this;
    if (d > w) {
      return this.house(x, z, d, w, yaw + Math.PI / 2, o);
    }
    const floors = o.floors || (R.chance(0.35) ? 2 : 1);
    const at = [[-w, -d], [w, -d], [w, d], [-w, d], [0, 0]].map(([u, v]) => this.coast.floor(x + u * Math.cos(yaw) - v * Math.sin(yaw), z + u * Math.sin(yaw) + v * Math.cos(yaw)));
    const y = Math.max(...at) * 0.5 + at[4] * 0.5 + (o.stilts || 0);
    const foot = Math.min(...at) - 0.6 - y;
    const T = this.turned(x, y, z, yaw);
    const wall = o.wall || 'dhPlaster';
    const trim = o.trim || 'dhWhite';
    const h = floors * (o.storey || 2.9) + 0.3;
    if (o.stilts) {
      for (const u of [-w + 0.3, 0, w - 0.3]) {
        for (const v of [-d + 0.3, d - 0.3]) {
          T.box('dhTimberDark', u - 0.12, foot, v - 0.12, u + 0.12, 0.1, v + 0.12);
        }
      }
      T.box(wall, -w, 0, -d, w, h, d, true);
    } else {
      T.box(wall, -w, foot, -d, w, h, d);
    }
    const e = o.eave === undefined ? 0.55 : o.eave;
    const roof = o.roof || 'dhTileTerra';
    const top = o.top || 'gable';
    const rise = (o.pitch || 0.5) * d;
    if (top === 'flat') {
      T.box(o.trim || wall, -w - 0.12, h, -d - 0.12, w + 0.12, h + 0.5, d + 0.12);
      T.box(roof, -w + 0.25, h + 0.3, -d + 0.25, w - 0.25, h + 0.52, d - 0.25);
    } else {
      const k = (d + e) / d;
      const lo = h - rise * (k - 1);
      const inn = top === 'hip' ? Math.min(w - 0.4, d * 0.95) : -e;
      const t = 0.16;
      for (const s of [1, -1]) {
        const v = s * (d + e);
        const f = (m, a, b, c, g) => (s > 0 ? T.face(m, a, b, c, g) : T.face(m, b, a, g, c));
        f(roof, [-w - e, lo + t, v], [w + e, lo + t, v], [w - inn, h + rise + t, 0], [-w + inn, h + rise + t, 0]);
        f(trim, [-w - e, lo, v], [w + e, lo, v], [w + e, lo + t, v], [-w - e, lo + t, v]);
        f('dhTimberDark', [w + e, lo, v], [-w - e, lo, v], [-w - e, h, s * d], [w + e, h, s * d]);
      }
      for (const s of [1, -1]) {
        const u = s * (w + e);
        if (top === 'hip') {
          const p = [[u, lo + t, d + e], [u, lo + t, -d - e], [s * (w - inn), h + rise + t, 0]];
          T.face(roof, ...(s > 0 ? p : [p[1], p[0], p[2]]));
          const q = [[u, lo, d + e], [u, lo, -d - e], [u, lo + t, -d - e], [u, lo + t, d + e]];
          T.face(trim, ...(s > 0 ? q : [q[1], q[0], q[3], q[2]]));
        } else {
          const g = [[s * w, h, d], [s * w, h, -d], [s * w, h + rise, 0]];
          T.face(wall, ...(s > 0 ? g : [g[1], g[0], g[2]]));
          for (const v of [1, -1]) {
            const p = [[u, lo, v * (d + e)], [u, h + rise, 0], [u, h + rise + t, 0], [u, lo + t, v * (d + e)]];
            T.face(trim, ...((s > 0) === (v > 0) ? p : [...p].reverse()));
          }
        }
      }
    }
    if (o.chimney) {
      for (const s of o.chimney > 1 ? [-1, 1] : [1]) {
        T.box(wall, s * (w - 0.9) - 0.45, h, -0.4, s * (w - 0.9) + 0.45, h + rise + 1.1, 0.4);
        T.box('dhPot', s * (w - 0.9) - 0.16, h + rise + 1.1, -0.16, s * (w - 0.9) + 0.16, h + rise + 1.5, 0.16);
      }
    }
    /* windows down the two long sides, a door in the middle of one */
    const n = Math.max(1, Math.round((w * 2) / (o.bay || 3.2)));
    const near = o.near && !low;
    const shut = o.shut;
    for (const side of low && !o.near ? ['-v'] : ['+v', '-v', '+u', '-u']) {
      const along = side[1] === 'v' ? w : d;
      const out = side[1] === 'v' ? d : w;
      const m = side[1] === 'v' ? n : Math.max(1, Math.round((d * 2) / 3.6));
      for (let f = 0; f < floors; f += 1) {
        for (let i = 0; i < m; i += 1) {
          const a = -along + ((i + 0.5) * along * 2) / m;
          const b = 0.95 + f * (o.storey || 2.9);
          if (side === '-v' && f === 0 && i === Math.floor(m / 2)) {
            if (near) {
              T.pane(trim, side, out, a - 0.7, 0, a + 0.7, 2.35, 0.04);
            }
            T.pane(o.door || 'dhCedar', side, out, a - 0.52, 0.02, a + 0.52, 2.2, 0.08);
            continue;
          }
          if (R.chance(o.blank === undefined ? 0.12 : o.blank)) {
            continue;
          }
          const hw = o.pane ? o.pane[0] : 0.62;
          const hh = o.pane ? o.pane[1] : 1.25;
          if (near) {
            T.pane(trim, side, out, a - hw - 0.14, b - 0.14, a + hw + 0.14, b + hh + 0.14, 0.04);
          }
          T.pane(R.chance(o.lit || 0.1) ? 'dhWindowLit' : 'dhWindow', side, out, a - hw, b, a + hw, b + hh, 0.08);
          if (near) {
            T.pane(trim, side, out, a - 0.035, b, a + 0.035, b + hh, 0.1);
            if (shut) {
              T.pane(shut, side, out, a - hw - 0.62, b - 0.05, a - hw - 0.12, b + hh + 0.05, 0.09);
              T.pane(shut, side, out, a + hw + 0.12, b - 0.05, a + hw + 0.62, b + hh + 0.05, 0.09);
            }
          }
        }
      }
    }
    if (o.porch) {
      /* a deck along the front with a roof on posts */
      const p = o.porch;
      T.box('dhTimber', -w, Math.max(foot, -1.2), -d - p, w, 0.06, -d);
      for (let i = 0; i <= 3; i += 1) {
        const u = -w + 0.15 + (i * (w * 2 - 0.3)) / 3;
        T.box(trim, u - 0.07, 0, -d - p + 0.1, u + 0.07, 2.5, -d - p + 0.24);
      }
      T.box(roof, -w - 0.3, 2.5, -d - p - 0.3, w + 0.3, 2.64, -d + 0.05, true);
    }
    this.solid(x, z, w, d, yaw, y + foot, y + h + (top === 'flat' ? 0.5 : rise * 0.55), 'house');
    return { y, h: h + (top === 'flat' ? 0.5 : rise) };
  }

  /* A palm: the lean of its trunk and the way it leans are its own. */
  palm(x, z, h, near = false, y = this.coast.floor(x, z)) {
    const { R } = this;
    const a = R.range(0, Math.PI * 2);
    const k = R.range(0.06, 0.28) * h;
    const p = {
      x, y: y - 0.3, z, h, a, k, near, spin: R.range(0, 6.28), deep: R.chance(0.4),
    };
    this.palms.push(p);
    this.B.cap('dhPalmTrunk', [x, y - 0.3, z], [x + Math.cos(a) * k * 0.4, y + h * 0.55, z + Math.sin(a) * k * 0.4], 0.24, { draw: false });
    this.B.cap('dhPalmTrunk', [x + Math.cos(a) * k * 0.4, y + h * 0.55, z + Math.sin(a) * k * 0.4], [x + Math.cos(a) * k, y + h, z + Math.sin(a) * k], 0.24, { draw: false });
    return p;
  }

  /*
   * A tree of clumps. `kind` is { leaf: [lit, deep], trunk, spread, bare (how
   * much of it is trunk), clumps, flat }.
   */
  tree(x, z, h, kind, near = false, y = this.coast.floor(x, z)) {
    this.trees.push({
      x, y: y - 0.3, z, h, kind, near, seed: this.R.range(0, 1),
    });
    const r = h * (kind.spread || 0.34);
    const foot = h * (kind.bare === undefined ? 0.3 : kind.bare);
    this.B.cap('dhBark', [x, y - 0.5, z], [x, y + foot + r * 0.4, z], 0.14 + h * 0.016, { draw: false });
    this.B.cap('dhBark', [x, y + foot + r * 0.62, z], [x, y + Math.max(foot + r * 0.64, h - r * 0.62), z], r * 0.62, { draw: false });
  }

  /* A wall of stone along `pts`, up and down with the ground. */
  wall(pts, h = 1.1, t = 0.35, m = 'dhStoneDark', cap = null) {
    for (let i = 0; i + 1 < pts.length; i += 1) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const l = Math.hypot(bx - ax, bz - az);
      const n = Math.max(1, Math.ceil(l / 9));
      for (let k = 0; k < n; k += 1) {
        const x0 = ax + ((bx - ax) * k) / n;
        const z0 = az + ((bz - az) * k) / n;
        const x1 = ax + ((bx - ax) * (k + 1)) / n;
        const z1 = az + ((bz - az) * (k + 1)) / n;
        const y0 = this.coast.floor(x0, z0);
        const y1 = this.coast.floor(x1, z1);
        if (y0 < 0.4 || y1 < 0.4) {
          continue;
        }
        const T = this.turned((x0 + x1) / 2, 0, (z0 + z1) / 2, Math.atan2(z1 - z0, x1 - x0));
        const u = l / n / 2 + 0.05;
        const f = [y0 - 0.7, y1 - 0.7];
        const g = [y0 + h, y1 + h];
        T.face(m, [-u, f[0], t], [u, f[1], t], [u, g[1], t], [-u, g[0], t]);
        T.face(m, [u, f[1], -t], [-u, f[0], -t], [-u, g[0], -t], [u, g[1], -t]);
        T.face(cap || m, [-u, g[0], -t], [-u, g[0], t], [u, g[1], t], [u, g[1], -t]);
        if (k === 0 && i === 0) {
          T.face(m, [-u, f[0], -t], [-u, f[0], t], [-u, g[0], t], [-u, g[0], -t]);
        }
        if (k === n - 1 && i === pts.length - 2) {
          T.face(m, [u, f[1], t], [u, f[1], -t], [u, g[1], -t], [u, g[1], t]);
        }
        this.B.cap(m, [x0, y0 + h - t, z0], [x1, y1 + h - t, z1], t, { draw: false });
        if (h > t * 3) {
          this.B.cap(m, [x0, y0 + t * 0.6, z0], [x1, y1 + t * 0.6, z1], t, { draw: false });
        }
      }
    }
  }

  /* A crowd `rows` deep from a to b, looking the way the land falls. */
  rail(a, b, rows, opts = {}) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.round(l / 7));
    const [dx, dz] = this.coast.down((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 9);
    const nx = -(b[1] - a[1]) / l;
    const nz = (b[0] - a[0]) / l;
    const s = opts.back || (nx * dx + nz * dz > 0 ? -1 : 1);
    for (let i = 0; i < n; i += 1) {
      const p = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n];
      const q = [a[0] + ((b[0] - a[0]) * (i + 1)) / n, a[1] + ((b[1] - a[1]) * (i + 1)) / n];
      crowd(this.B, this.R, this.coast, p, q, rows, [nx * s, nz * s], opts);
    }
  }

  /*
   * PLACES FOR `n` of something, picked by `ok(x, z, y)` in a box, and no two
   * nearer than `gap`: [[x, z, y], ...].
   */
  scatter(n, [x0, x1, z0, z1], gap, ok) {
    const { R } = this;
    const out = [];
    const cells = new Set();
    for (let i = 0; i < n * 24 && out.length < n; i += 1) {
      const x = R.range(x0, x1);
      const z = R.range(z0, z1);
      const a = Math.floor(x / gap);
      const b = Math.floor(z / gap);
      let near = false;
      for (let p = -1; p <= 1 && !near; p += 1) {
        for (let q = -1; q <= 1 && !near; q += 1) {
          near = cells.has(`${a + p},${b + q}`);
        }
      }
      if (near) {
        continue;
      }
      const y = this.coast.floor(x, z);
      if (y > DEEP + 1 && ok(x, z, y)) {
        cells.add(`${a},${b}`);
        out.push([x, z, y]);
      }
    }
    return out;
  }

  /* ---------------------------------------------------------------- */

  drawPalms(low) {
    const { bins } = this;
    for (const p of this.palms) {
      const near = p.near && !low;
      const c = Math.cos(p.a);
      const s = Math.sin(p.a);
      const mid = (t) => [p.x + c * p.k * t * t, p.y + (p.h + 0.3) * t, p.z + s * p.k * t * t];
      const b = bins.of(p.x, p.z, 'dhPalmTrunk');
      const segs = near ? 6 : 3;
      const sides = near ? 7 : 4;
      const ring = (t, i) => {
        const a = (i / sides) * Math.PI * 2;
        const r = 0.24 * (1 - 0.45 * t) + (t < 0.1 ? 0.14 * (1 - t * 10) : 0);
        const m = mid(t);
        return [[m[0] + Math.cos(a) * r, m[1], m[2] + Math.sin(a) * r], [Math.cos(a), 0, Math.sin(a)]];
      };
      for (let k = 0; k < segs; k += 1) {
        for (let i = 0; i < sides; i += 1) {
          const q = [ring(k / segs, i), ring((k + 1) / segs, i), ring((k + 1) / segs, i + 1), ring(k / segs, i + 1)];
          for (const o of [0, 1, 2, 0, 2, 3]) {
            b.pos.push(...q[o][0]);
            b.nor.push(...q[o][1]);
          }
        }
      }
      const top = mid(1);
      const n = near ? 15 : (low ? 7 : 11);
      const cuts = near ? 6 : (low ? 2 : 4);
      const len = 2 + p.h * 0.17;
      for (let i = 0; i < n; i += 1) {
        const a = p.spin + (i / n) * Math.PI * 2 * 1.618 * 1.02;
        const up = 0.85 - (i / n) * 1.35;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const L = len * (0.9 + 0.2 * ((i * 7) % 5) * 0.25);
        /* a rib that goes out, up a little and over */
        const rib = (t) => [t * L * (1 - 0.18 * t), up * t * L * 0.62 - t * t * L * (0.62 + 0.12 * (1 - up))];
        const q = bins.of(p.x, p.z, (i + (p.deep ? 1 : 0)) % 3 ? 'dhPalm' : 'dhPalmDeep');
        const wide = (t) => (0.12 + 0.62 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.12)) ** 0.8) * (0.5 + p.h * 0.035);
        const pt = (t, side, w) => {
          const [o, y] = rib(t);
          return [top[0] + ca * o - sa * side * w, top[1] + y - w * 0.55, top[2] + sa * o + ca * side * w];
        };
        const put = (tri, ny) => {
          for (const v of tri) {
            q.pos.push(...v);
            /* shaded as one round head, not leaf by leaf */
            const nx = v[0] - top[0];
            const nz = v[2] - top[2];
            const y = ny * (1.1 + 0.3 * (v[1] - top[1]));
            const l = Math.hypot(nx * 0.7, y, nz * 0.7) || 1;
            q.nor.push((nx * 0.7) / l, y / l, (nz * 0.7) / l);
          }
        };
        for (let k = 0; k < cuts; k += 1) {
          const t0 = k / cuts;
          const t1 = (k + 1) / cuts;
          for (const side of [1, -1]) {
            /* leaflets: each cut swept back to a point past the next */
            const r0 = pt(t0, side, 0);
            const r1 = pt(t1, side, 0);
            const e0 = pt(t0 + (t1 - t0) * 0.35, side, wide(t0 + 0.02));
            const e1 = pt(Math.min(1, t1 + (t1 - t0) * 0.55), side, wide(t1) * (k === cuts - 1 ? 0.2 : 1));
            const f = side > 0 ? [[r0, e0, r1], [r1, e0, e1]] : [[r0, r1, e0], [r1, e1, e0]];
            for (const t of f) {
              put(t, 1);
              if (!low) {
                put([t[0], t[2], t[1]], -0.7);
              }
            }
          }
        }
      }
    }
  }

  drawTrees(low) {
    const { bins } = this;
    const far = new THREE.IcosahedronGeometry(1, 1);
    for (const t of this.trees) {
      const k = t.kind;
      const near = t.near && !low;
      const r = t.h * (k.spread || 0.34);
      const bare = t.h * (k.bare === undefined ? 0.3 : k.bare);
      const mid = [t.x, t.y + (bare + t.h) / 2, t.z];
      const high = (t.h - bare) / 2;
      const trunk = bins.of(t.x, t.z, k.trunk || 'dhBark');
      const sides = near ? 7 : 4;
      for (let i = 0; i < sides; i += 1) {
        const a = (i / sides) * Math.PI * 2;
        const b = ((i + 1) / sides) * Math.PI * 2;
        const w = 0.1 + t.h * 0.018;
        const y1 = t.y + bare + high * 0.7;
        const q = [[a, t.y, w], [a, y1, w * 0.5], [b, y1, w * 0.5], [b, t.y, w]];
        for (const o of [0, 1, 2, 0, 2, 3]) {
          const [e, y, u] = q[o];
          trunk.pos.push(t.x + Math.cos(e) * u, y, t.z + Math.sin(e) * u);
          trunk.nor.push(Math.cos(e), 0, Math.sin(e));
        }
      }
      const n = near ? (k.clumps || 6) : (low ? 1 : Math.min(3, k.clumps || 3));
      for (let i = 0; i < n; i += 1) {
        const a = t.seed * 6.28 + i * 2.4;
        const up = n === 1 ? 0 : (i / (n - 1)) * 1.3 - 0.62;
        const out = n === 1 ? 0 : r * 0.55 * Math.sqrt(Math.max(0, 1 - up * up));
        const c = [mid[0] + Math.cos(a) * out, mid[1] + up * high * 0.66, mid[2] + Math.sin(a) * out];
        const s = n === 1 ? r : r * (0.62 + 0.14 * ((i * 3) % 4) * 0.33);
        const sy = n === 1 ? high : Math.min(high, s * (k.flat || 0.86));
        const src = (near ? clumpBlob(Math.floor(t.seed * 97 + i * 3) % 8) : far);
        const p = src.attributes.position;
        const ix = src.index;
        const q = bins.of(t.x, t.z, k.leaf[(i + (t.seed > 0.6 ? 1 : 0)) % 3 === 1 ? 1 : 0]);
        const cs = Math.cos(a * 1.7);
        const sn = Math.sin(a * 1.7);
        const count = ix ? ix.count : p.count;
        for (let v = 0; v < count; v += 1) {
          const o = ix ? ix.getX(v) : v;
          const x = p.getX(o);
          const y = p.getY(o);
          const z = p.getZ(o);
          const lump = near ? 1 : 1 + 0.13 * Math.sin(x * 5 + t.seed * 40) * Math.sin(z * 5 + y * 4 + i);
          const wx = c[0] + (x * cs - z * sn) * s * lump;
          const wy = c[1] + y * sy * lump;
          const wz = c[2] + (x * sn + z * cs) * s * lump;
          q.pos.push(wx, wy, wz);
          /* one round mass, so the light falls on the tree */
          const nx = (wx - mid[0]) / r;
          const ny = (wy - mid[1]) / high + 0.12;
          const nz = (wz - mid[2]) / r;
          const l = Math.hypot(nx, ny, nz) || 1;
          q.nor.push(nx / l, ny / l, nz / l);
        }
      }
    }
    far.dispose();
  }

  draw(kit, low) {
    this.drawPalms(low);
    this.drawTrees(low);
    this.bins.give(kit);
  }
}
