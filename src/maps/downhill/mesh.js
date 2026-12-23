/*
 * mesh.js: how the bike's and its rider's parts are made. A part is a skin
 * stretched over rings, a sheet, a bar with its edges off or somebody else's
 * geometry, and every point of it knows which bones carry it, which two of a
 * rider's colours it wears, how it shines, how much of the hill sticks to it
 * and where it is on ./kitart.js's picture.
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
import { BONE } from './rig.js';

/* How a thing shines, as the paint's shader reads it. */
export const SHINE = {
  cloth: 0, rubber: 0.12, soft: 0.25, plastic: 0.5, paint: 0.7, metal: 0.86, glass: 1,
};

const TAU = Math.PI * 2;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => {
  const l = Math.sqrt(dot(a, a)) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const along3 = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const val = (f, ...q) => (typeof f === 'function' ? f(...q) : f);

/* A row of numbers read between its points, round the corners. */
function smooth(row, t) {
  const n = row.length - 1;
  const x = Math.min(n - 1e-6, Math.max(0, t * n));
  const i = Math.floor(x);
  const u = x - i;
  const p1 = row[i];
  const p2 = row[i + 1];
  const p0 = i > 0 ? row[i - 1] : 2 * p1 - p2;
  const p3 = i + 2 <= n ? row[i + 2] : 2 * p2 - p1;
  return p1 + 0.5 * u * (p2 - p0 + u * (2 * p0 - 5 * p1 + 4 * p2 - p3 + u * (3 * (p1 - p2) + p3 - p0)));
}

export class Mesh {
  /* `fine` under one leaves out rings and sides, for a computer on Low. */
  constructor(fine = 1) {
    this.fine = fine;
    this.pos = [];
    this.nor = [];
    this.uv = [];
    this.bone = [];
    this.weight = [];
    this.one = [];
    this.two = [];
    this.tone = [];
    this.shine = [];
    this.mud = [];
    this.idx = [];
    this.roles = [];
  }

  count(n, least = 3) {
    return this.fine >= 1 ? n : Math.max(least, Math.round(n * this.fine));
  }

  role(name) {
    let i = this.roles.indexOf(name);
    if (i < 0) {
      i = this.roles.length;
      this.roles.push(name);
    }
    return i;
  }

  /* One point of a part in `o`: its bones, colours and the rest. */
  point(p, n, uv, o, s, a) {
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n[0], n[1], n[2]);
    this.uv.push(uv[0], uv[1]);
    const b = val(o.bone, s, a);
    if (typeof b === 'string') {
      this.bone.push(BONE[b], 0);
      this.weight.push(1, 0);
    } else {
      const w = b[2] < 0 ? 0 : (b[2] > 1 ? 1 : b[2]);
      this.bone.push(BONE[b[0]], BONE[b[1]]);
      this.weight.push(1 - w, w);
    }
    this.one.push(this.role(val(o.one, s, a)));
    this.two.push(this.role(val(o.two || o.one, s, a)));
    this.tone.push(o.tone === undefined ? 1 : val(o.tone, s, a));
    this.shine.push(val(o.shine || 0, s, a));
    this.mud.push(val(o.mud || 0, s, a));
  }

  /*
   * A grid of points, `rows` by `cols`, each { p, uv, s, a }: normals off the
   * faces, turned right way out by `out`, a point inside or `null` for the
   * shape's own volume. `loop` joins the last column to the first.
   */
  grid(P, rows, cols, o, { loop = false, inside = null, flip = null } = {}) {
    const N = P.map(() => [0, 0, 0]);
    const faces = [];
    for (let i = 0; i + 1 < rows; i += 1) {
      for (let j = 0; j + 1 < cols; j += 1) {
        const a = i * cols + j;
        const b = a + cols;
        if (P[a].skip || P[a + 1].skip || P[b].skip || P[b + 1].skip) {
          continue;
        }
        faces.push([a, a + 1, b], [b, a + 1, b + 1]);
      }
    }
    let vol = 0;
    const mid = inside || [0, 0, 0];
    for (const [a, b, c] of faces) {
      const n = cross(sub(P[b].p, P[a].p), sub(P[c].p, P[a].p));
      vol += dot(n, sub(P[a].p, mid));
      for (const k of [a, b, c]) {
        N[k][0] += n[0];
        N[k][1] += n[1];
        N[k][2] += n[2];
      }
    }
    /* points in one place are one point to the light: a seam, a pole */
    if (loop) {
      for (let i = 0; i < rows; i += 1) {
        const a = N[i * cols];
        const b = N[i * cols + cols - 1];
        for (let k = 0; k < 3; k += 1) {
          a[k] += b[k];
          b[k] = a[k];
        }
      }
      for (const i of [0, rows - 1]) {
        const s = [0, 0, 0];
        let r = 0;
        for (let j = 0; j < cols; j += 1) {
          r = Math.max(r, Math.abs(P[i * cols + j].p[0] - P[i * cols].p[0]) + Math.abs(P[i * cols + j].p[1] - P[i * cols].p[1]) + Math.abs(P[i * cols + j].p[2] - P[i * cols].p[2]));
          for (let k = 0; k < 3; k += 1) {
            s[k] += N[i * cols + j][k];
          }
        }
        if (r < 2e-3) {
          for (let j = 0; j < cols; j += 1) {
            N[i * cols + j] = s.slice();
          }
        }
      }
    }
    const turn = flip === null ? vol < 0 : flip;
    const base = this.pos.length / 3;
    P.forEach((q, k) => {
      const n = unit(N[k]);
      this.point(q.p, turn ? n.map((v) => -v) : n, q.uv, o, q.s, q.a);
    });
    for (const [a, b, c] of faces) {
      this.idx.push(base + a, base + (turn ? c : b), base + (turn ? b : c));
    }
  }

  /*
   * A SKIN OVER RINGS. `rings` are { p, a, b, n, w }: where, how far out
   * along `up` and across it, how square (2 is round), and the second bone's
   * share. `up` is a way, or one for each ring. Its ends are shut round,
   * flat, or left open. `turnUv` lays the drawing along it, not round it.
   */
  skin(rings, o) {
    const along = Math.max(rings.length - 1, this.count(o.along || (rings.length - 1) * 2, o.least || rings.length - 1));
    const round = this.count(o.round || 12, o.sides || 5);
    const row = (k) => rings.map((r) => (r[k] === undefined ? (k === 'n' ? 2 : (k === 'b' ? r.a : 0)) : r[k]));
    const col = {
      x: rings.map((r) => r.p[0]), y: rings.map((r) => r.p[1]), z: rings.map((r) => r.p[2]), a: row('a'), b: row('b'), n: row('n'), w: row('w'),
    };
    const at = (t) => [smooth(col.x, t), smooth(col.y, t), smooth(col.z, t)];
    const box = o.uv || [0.004, 0.004, 0.02, 0.02];
    const seam = o.seam || 0;
    const P = [];
    const cols = round + 1;
    let rows = 0;
    const o2 = { ...o };
    if (o.bones) {
      o2.bone = (s) => [o.bones[0], o.bones[1], smooth(col.w, Math.min(1, Math.max(0, s)))];
    }
    if (o.chain) {
      /* a row of bones, w how far along it */
      o2.bone = (s) => {
        const w = smooth(col.w, Math.min(1, Math.max(0, s)));
        const i = Math.max(0, Math.min(o.chain.length - 2, Math.floor(w)));
        return [o.chain[i], o.chain[i + 1], w - i];
      };
    }
    let lastUp = null;
    const ring = (t, r, slide, shrink) => {
      const c = at(t);
      const T = unit(sub(at(Math.min(1, t + 1e-3)), at(Math.max(0, t - 1e-3))));
      let U = Array.isArray(o.up[0]) ? [0, 1, 2].map((k) => smooth(o.up.map((q) => q[k]), t)) : o.up;
      U = along3(U, T, -dot(U, T));
      if (dot(U, U) < 1e-5) {
        U = lastUp || (Math.abs(T[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]);
      }
      U = unit(U);
      lastUp = U;
      const V = cross(T, U);
      const a = smooth(col.a, t) * shrink;
      const b = smooth(col.b, t) * shrink;
      const e = 2 / smooth(col.n, t);
      for (let j = 0; j <= round; j += 1) {
        const w = seam + (j / round) * TAU;
        const cs = Math.cos(w);
        const sn = Math.sin(w);
        const x = Math.sign(cs) * (e === 1 ? Math.abs(cs) : Math.abs(cs) ** e);
        const y = Math.sign(sn) * (e === 1 ? Math.abs(sn) : Math.abs(sn) ** e);
        const g = o.bump ? 1 + (o.bump(r, w) * shrink) / Math.max(0.01, (a + b) / 2) : 1;
        let q = along3(along3(c, U, a * x * g), V, b * y * g);
        q = along3(q, T, slide);
        P.push({
          p: q, s: r, a: w, uv: o.turnUv ? [box[0] + (box[2] - box[0]) * r, box[1] + (box[3] - box[1]) * (j / round)] : [box[0] + (box[2] - box[0]) * (1 - j / round), box[1] + (box[3] - box[1]) * r],
        });
      }
      rows += 1;
    };
    const caps = this.fine < 1 ? 2 : (o.capRings || 3);
    const ends = o.ends || ['round', 'round'];
    const shut = (which, first) => {
      const kind = ends[which];
      if (kind === 'open') {
        return;
      }
      const t = which ? 1 : 0;
      const depth = kind === 'flat' ? 0 : (Math.min(col.a[which ? rings.length - 1 : 0], col.b[which ? rings.length - 1 : 0]) * (o.dome === undefined ? 1 : o.dome));
      const steps = kind === 'flat' ? 1 : caps;
      for (let k = 0; k < steps; k += 1) {
        const u = first ? k / steps : (k + 1) / steps;
        const c = first ? 1 - u : u;
        /* c 0 at the ring, 1 at the pole */
        const h = Math.sin((c * Math.PI) / 2);
        const r = Math.max(1e-3, Math.cos((c * Math.PI) / 2));
        ring(t, t, (which ? 1 : -1) * depth * h, r);
      }
    };
    shut(0, true);
    for (let i = 0; i <= along; i += 1) {
      ring(i / along, i / along, 0, 1);
    }
    shut(1, false);
    this.grid(P, rows, cols, o2, { loop: true, inside: at(0.5) });
  }

  /* A round bar through points: a skin with nothing to say. */
  rod(pts, r, o) {
    const T = unit(sub(pts[pts.length - 1], pts[0]));
    const up = Math.abs(T[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0];
    this.skin(pts.map((p, i) => ({ p, a: Array.isArray(r) ? r[i] : r })), {
      up, round: 10, along: pts.length === 2 ? 1 : (pts.length - 1) * 3, ends: ['flat', 'flat'], ...o,
    });
  }

  /* A SHEET with a front and a back: f(u, v) over 0 to 1 both ways. */
  sheet(f, nu, nv, o, thick = 0) {
    const u1 = this.count(nu, 2);
    const v1 = this.count(nv, 2);
    const box = o.uv || [0.004, 0.004, 0.02, 0.02];
    for (const side of thick ? [0, 1] : [0]) {
      const P = [];
      for (let i = 0; i <= v1; i += 1) {
        for (let j = 0; j <= u1; j += 1) {
          const u = j / u1;
          const v = i / v1;
          let p = f(u, v);
          if (side) {
            const e = 1e-3;
            const n = unit(cross(sub(f(u + e, v), f(u - e, v)), sub(f(u, v + e), f(u, v - e))));
            /* thin at its edges, so the two meet there */
            const edge = Math.min(1, 6 * Math.min(u, 1 - u, v, 1 - v) + 0.12);
            p = along3(p, n, -thick * edge);
          }
          P.push({
            p, s: v, a: u, uv: [box[0] + (box[2] - box[0]) * u, box[1] + (box[3] - box[1]) * v],
          });
        }
      }
      this.grid(P, v1 + 1, u1 + 1, side && o.under ? { ...o, ...o.under } : o, { flip: Boolean(side) !== Boolean(o.other) });
    }
  }

  /* A geometry of three's own, put somewhere: a ring, a box. */
  add(g, o, at = [0, 0, 0], rot = [0, 0, 0], order = 'XYZ') {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], order)), new THREE.Vector3(1, 1, 1));
    const h = g.clone().applyMatrix4(m);
    const p = h.attributes.position;
    const n = h.attributes.normal;
    const base = this.pos.length / 3;
    const box = o.uv || [0.004, 0.004, 0.02, 0.02];
    const t = h.attributes.uv;
    for (let i = 0; i < p.count; i += 1) {
      this.point([p.getX(i), p.getY(i), p.getZ(i)], [n.getX(i), n.getY(i), n.getZ(i)], t ? [box[0] + (box[2] - box[0]) * t.getX(i), box[1] + (box[3] - box[1]) * t.getY(i)] : [box[0], box[1]], o, 0, 0);
    }
    if (h.index) {
      for (let i = 0; i < h.index.count; i += 1) {
        this.idx.push(base + h.index.getX(i));
      }
    } else {
      for (let i = 0; i < p.count; i += 1) {
        this.idx.push(base + i);
      }
    }
    h.dispose();
    g.dispose();
  }

  /* A box with its edges off, `w` along x, `h` up, `d` across. */
  brick(w, h, d, edge, o, at, rot, order) {
    const x = w / 2 - edge;
    const y = h / 2 - edge;
    const s = new THREE.Shape([[-x, -h / 2], [x, -h / 2], [w / 2, -y], [w / 2, y], [x, h / 2], [-x, h / 2], [-w / 2, y], [-w / 2, -y]].map(([a, b]) => new THREE.Vector2(a, b)));
    const g = new THREE.ExtrudeGeometry(s, {
      depth: d - edge * 2, bevelEnabled: this.fine >= 1, bevelThickness: edge, bevelSize: edge * 0.7, bevelOffset: -edge * 0.7, bevelSegments: 1, steps: 1,
    });
    g.translate(0, 0, -(d - edge * 2) / 2);
    g.deleteAttribute('uv');
    this.add(g, o, at, rot, order);
  }

  /* The triangles all of whose points are `of` (bone, other bone, how much of
   * the other) put after all the rest. Answers where in the index they start. */
  last(of) {
    const [a, b] = [[], []];
    const is = (i) => of(this.bone[i * 2], this.bone[i * 2 + 1], this.weight[i * 2 + 1]);
    for (let i = 0; i < this.idx.length; i += 3) {
      const t = this.idx.slice(i, i + 3);
      (t.every(is) ? b : a).push(...t);
    }
    this.idx = [...a, ...b];
    return a.length;
  }

  get triangles() {
    return this.idx.length / 3;
  }

  /*
   * The shape, packed small: everything but where a point is fits a byte or
   * two. The colours are not in it, because they are a rider's own.
   */
  bake() {
    const n = this.pos.length / 3;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    const nor = new Int8Array(n * 4);
    const uv = new Uint16Array(n * 2);
    const bone = new Uint8Array(n * 4);
    const weight = new Uint8Array(n * 4);
    for (let i = 0; i < n; i += 1) {
      for (let k = 0; k < 3; k += 1) {
        nor[i * 4 + k] = Math.round(Math.max(-1, Math.min(1, this.nor[i * 3 + k])) * 127);
      }
      uv[i * 2] = Math.round(Math.max(0, Math.min(1, this.uv[i * 2])) * 65535);
      uv[i * 2 + 1] = Math.round(Math.max(0, Math.min(1, this.uv[i * 2 + 1])) * 65535);
      bone[i * 4] = this.bone[i * 2];
      bone[i * 4 + 1] = this.bone[i * 2 + 1];
      weight[i * 4 + 1] = Math.round(this.weight[i * 2 + 1] * 255);
      weight[i * 4] = 255 - weight[i * 4 + 1];
    }
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(bone, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4, true));
    g.setIndex(this.idx);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.1, 0.85, 0), 1.6);
    return g;
  }

  /* The colours for `of(role)`, a hex: two sets of four bytes a point, the
   * square roots of them so that the dark ones keep their steps. */
  colours(of) {
    const n = this.one.length;
    const a = new Uint8Array(n * 4);
    const b = new Uint8Array(n * 4);
    const P = this.roles.map((r) => new THREE.Color(of(r)));
    const put = (out, i, c, t, w) => {
      out[i * 4] = Math.round(Math.sqrt(Math.min(1, c.r * t)) * 255);
      out[i * 4 + 1] = Math.round(Math.sqrt(Math.min(1, c.g * t)) * 255);
      out[i * 4 + 2] = Math.round(Math.sqrt(Math.min(1, c.b * t)) * 255);
      out[i * 4 + 3] = Math.round(Math.max(0, Math.min(1, w)) * 255);
    };
    for (let i = 0; i < n; i += 1) {
      put(a, i, P[this.one[i]], this.tone[i], this.shine[i]);
      put(b, i, P[this.two[i]], this.tone[i], this.mud[i]);
    }
    return [a, b];
  }
}
