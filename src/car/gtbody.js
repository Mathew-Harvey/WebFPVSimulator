/*
 * gtbody.js: the bodies of the four GT3 cars, built in code. Each is a loft:
 * a run of cross sections from the tail to the nose, every one drawn from a
 * handful of curves (how high the bonnet, the wings and the roof are, how
 * wide the car is, where the glass starts), with the wheel arches cut out of
 * it, and then the things a GT3 car wears: splitter, dive planes, skirts,
 * mirrors, a wing on swan necks, a diffuser and its fins.
 *
 * The four are this game's own and are no real firm's car:
 *   Tengu V8     a long bonnet and the cabin set back over the rear wheels
 *   Shiden V10   a wedge with the engine behind the seat
 *   Raiko Six    round lamps in high round wings, and a back that falls away
 *   Okami Turbo  a big square shouldered saloon's coupe
 *
 * In the car's own frame: +x forward, +y up, +z the driver's right, the
 * origin on the road under its middle of mass. What a triangle is made of
 * is on its corners (KIND), and where a pixel lies on the car is where it
 * reads its paint (./gtpaint.js), so no body has a texture of its own to
 * keep and the paint's edges are drawn and not modelled.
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

export const KIND = {
  paint: 0, carbon: 1, metal: 2, tyre: 3, rim: 4, disc: 5, blur: 6, accent: 7, caliper: 8,
};

/* The paint's four views, metres: ./gtpaint.js draws to the same. */
export const VIEW = { x0: -2.45, x1: 2.45, y1: 1.3, z: 1.06 };

/* A curve through [x, v] pairs that never overshoots them. */
function curve(P) {
  const n = P.length;
  const x = P.map((p) => p[0]);
  const y = P.map((p) => p[1]);
  const d = [];
  const m = new Array(n).fill(0);
  for (let i = 0; i + 1 < n; i += 1) {
    d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
  }
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i + 1 < n; i += 1) {
    m[i] = d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  }
  return (t) => {
    if (t <= x[0]) {
      return y[0];
    }
    if (t >= x[n - 1]) {
      return y[n - 1];
    }
    let i = 0;
    while (t > x[i + 1]) {
      i += 1;
    }
    const h = x[i + 1] - x[i];
    const u = (t - x[i]) / h;
    const u2 = u * u;
    const u3 = u2 * u;
    return y[i] * (2 * u3 - 3 * u2 + 1) + m[i] * h * (u3 - 2 * u2 + u) + y[i + 1] * (3 * u2 - 2 * u3) + m[i + 1] * h * (u3 - u2);
  };
}

/*
 * Their shapes, tail to nose, with the axles at -1.33 and 1.33.
 *   deck   the middle of the bonnet and the tail        wing   the shoulders
 *   roof   the cabin's middle, meeting the deck at each end
 *   base, top   the cabin's half width at its foot and its roof
 *   half   half the car's width
 */
const SHAPE = {
  shiden: {
    nose: 2.32,
    tail: -2.14,
    deck: [[-2.14, 0.84], [-1.6, 0.9], [-0.8, 0.94], [0.2, 0.9], [0.95, 0.76], [1.33, 0.67], [1.8, 0.57], [2.15, 0.47], [2.32, 0.38]],
    wing: [[-2.14, 0.88], [-1.75, 0.94], [-1.33, 0.95], [-0.8, 0.88], [-0.2, 0.78], [0.5, 0.71], [1.0, 0.73], [1.33, 0.75], [1.75, 0.66], [2.1, 0.5], [2.32, 0.39]],
    roof: [[-2.0, 0.86], [-1.5, 0.99], [-0.9, 1.11], [-0.35, 1.16], [0.02, 1.145], [0.45, 1.02], [0.95, 0.77]],
    base: [[-2.0, 0.34], [-1.3, 0.5], [-0.6, 0.7], [0.1, 0.76], [0.6, 0.72], [0.95, 0.6]],
    top: [[-2.0, 0.26], [-1.3, 0.36], [-0.4, 0.53], [0.1, 0.53], [0.6, 0.55], [0.95, 0.5]],
    half: [[-2.14, 0.9], [-1.9, 0.97], [-1.33, 1.01], [-0.8, 0.97], [-0.1, 0.91], [0.7, 0.93], [1.33, 1.0], [1.8, 0.98], [2.1, 0.9], [2.32, 0.72]],
    scoop: true,
    wingY: 1.2,
  },
  tengu: {
    nose: 2.36,
    tail: -2.18,
    deck: [[-2.18, 0.94], [-1.7, 0.97], [-1.0, 0.95], [0, 0.92], [0.5, 0.88], [1.0, 0.85], [1.5, 0.78], [2.0, 0.67], [2.24, 0.57], [2.36, 0.47]],
    wing: [[-2.18, 0.92], [-1.7, 0.96], [-1.33, 0.97], [-0.8, 0.9], [-0.2, 0.83], [0.5, 0.82], [1.0, 0.84], [1.33, 0.85], [1.75, 0.79], [2.15, 0.64], [2.36, 0.48]],
    roof: [[-2.05, 0.95], [-1.7, 1.02], [-1.25, 1.12], [-0.75, 1.2], [-0.4, 1.205], [-0.1, 1.14], [0.45, 0.89]],
    base: [[-2.05, 0.5], [-1.5, 0.62], [-0.8, 0.72], [-0.2, 0.75], [0.45, 0.66]],
    top: [[-2.05, 0.4], [-1.5, 0.45], [-0.8, 0.54], [-0.3, 0.54], [0.45, 0.56]],
    half: [[-2.18, 0.92], [-1.9, 0.98], [-1.33, 1.01], [-0.8, 0.96], [-0.1, 0.91], [0.7, 0.93], [1.33, 1.0], [1.8, 0.98], [2.15, 0.91], [2.36, 0.74]],
    wingY: 1.22,
  },
  raiko: {
    nose: 2.2,
    tail: -2.26,
    deck: [[-2.26, 0.72], [-1.9, 0.86], [-1.4, 0.95], [-0.6, 0.94], [0.3, 0.88], [0.8, 0.8], [1.2, 0.7], [1.6, 0.63], [1.95, 0.55], [2.12, 0.47], [2.2, 0.4]],
    wing: [[-2.26, 0.74], [-1.9, 0.9], [-1.5, 0.97], [-1.2, 0.965], [-0.7, 0.86], [-0.1, 0.76], [0.6, 0.76], [1.0, 0.82], [1.4, 0.835], [1.75, 0.77], [2.0, 0.64], [2.2, 0.42]],
    roof: [[-2.1, 0.81], [-1.6, 0.99], [-1.05, 1.14], [-0.5, 1.23], [-0.15, 1.235], [0.15, 1.18], [0.5, 1.0], [0.82, 0.8]],
    base: [[-2.1, 0.42], [-1.4, 0.58], [-0.7, 0.7], [0, 0.74], [0.5, 0.7], [0.82, 0.6]],
    top: [[-2.1, 0.3], [-1.4, 0.42], [-0.7, 0.51], [-0.1, 0.52], [0.4, 0.54], [0.82, 0.5]],
    half: [[-2.26, 0.84], [-1.95, 0.96], [-1.4, 1.02], [-0.85, 0.96], [-0.2, 0.89], [0.6, 0.91], [1.33, 0.99], [1.75, 0.96], [2.0, 0.87], [2.2, 0.68]],
    round: true,
    wingY: 1.24,
  },
  okami: {
    nose: 2.34,
    tail: -2.24,
    deck: [[-2.24, 0.97], [-1.8, 1.0], [-1.0, 0.98], [0, 0.95], [0.7, 0.91], [1.3, 0.87], [1.9, 0.8], [2.2, 0.72], [2.34, 0.6]],
    wing: [[-2.24, 0.96], [-1.8, 1.0], [-1.33, 1.01], [-0.8, 0.94], [-0.2, 0.87], [0.6, 0.87], [1.0, 0.88], [1.33, 0.89], [1.85, 0.83], [2.2, 0.74], [2.34, 0.62]],
    roof: [[-1.85, 1.0], [-1.5, 1.08], [-1.05, 1.2], [-0.55, 1.265], [-0.1, 1.255], [0.2, 1.17], [0.65, 0.92]],
    base: [[-1.85, 0.6], [-1.2, 0.69], [-0.5, 0.74], [0.1, 0.75], [0.65, 0.68]],
    top: [[-1.85, 0.5], [-1.2, 0.54], [-0.5, 0.57], [0, 0.57], [0.65, 0.6]],
    half: [[-2.24, 0.93], [-1.9, 0.99], [-1.33, 1.02], [-0.8, 0.96], [-0.1, 0.92], [0.7, 0.94], [1.33, 1.01], [1.85, 0.99], [2.2, 0.93], [2.34, 0.82]],
    wingY: 1.27,
  },
};

/* Triangles with a kind each. Corners are met by place, and an edge sharper
 * than `crease` is left an edge. */
class Mould {
  constructor() {
    this.pos = [];
    this.kind = [];
  }

  tri(a, b, c, k) {
    this.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    this.kind.push(k);
  }

  quad(a, b, c, d, k) {
    this.tri(a, b, c, k);
    this.tri(a, c, d, k);
  }

  /* a box with every face, or a plate; `t` turns a corner */
  box(x0, y0, z0, x1, y1, z1, k, t = (p) => p) {
    const p = [];
    for (let i = 0; i < 8; i += 1) {
      p.push(t([i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0]));
    }
    this.quad(p[4], p[5], p[7], p[6], k);
    this.quad(p[1], p[0], p[2], p[3], k);
    this.quad(p[5], p[1], p[3], p[7], k);
    this.quad(p[0], p[4], p[6], p[2], k);
    this.quad(p[6], p[7], p[3], p[2], k);
    this.quad(p[0], p[1], p[5], p[4], k);
  }

  /* the same on both sides of the car */
  both(fn) {
    fn(1, (a, b, c, d, k) => this.quad(a, b, c, d, k));
    const m = (p) => [p[0], p[1], -p[2]];
    fn(-1, (a, b, c, d, k) => this.quad(m(a), m(d), m(c), m(b), k));
  }

  geometry(crease = 34) {
    const n = this.pos.length / 9;
    const P = this.pos;
    const fn = new Float32Array(n * 3);
    const at = new Map();
    const key = (o) => `${Math.round(P[o] * 2000)},${Math.round(P[o + 1] * 2000)},${Math.round(P[o + 2] * 2000)}`;
    for (let i = 0; i < n; i += 1) {
      const o = i * 9;
      const ux = P[o + 3] - P[o];
      const uy = P[o + 4] - P[o + 1];
      const uz = P[o + 5] - P[o + 2];
      const vx = P[o + 6] - P[o];
      const vy = P[o + 7] - P[o + 1];
      const vz = P[o + 8] - P[o + 2];
      const x = uy * vz - uz * vy;
      const y = uz * vx - ux * vz;
      const z = ux * vy - uy * vx;
      fn[i * 3] = x;
      fn[i * 3 + 1] = y;
      fn[i * 3 + 2] = z;
      for (let c = 0; c < 3; c += 1) {
        const q = key(o + c * 3);
        const l = at.get(q);
        if (l) {
          l.push(i);
        } else {
          at.set(q, [i]);
        }
      }
    }
    const cos = Math.cos((crease * Math.PI) / 180);
    const nor = new Float32Array(n * 9);
    const kind = new Float32Array(n * 3);
    const len = (i) => Math.hypot(fn[i * 3], fn[i * 3 + 1], fn[i * 3 + 2]) || 1e-9;
    for (let i = 0; i < n; i += 1) {
      const li = len(i);
      for (let c = 0; c < 3; c += 1) {
        const o = i * 9 + c * 3;
        let x = 0;
        let y = 0;
        let z = 0;
        for (const j of at.get(key(o))) {
          const d = (fn[i * 3] * fn[j * 3] + fn[i * 3 + 1] * fn[j * 3 + 1] + fn[i * 3 + 2] * fn[j * 3 + 2]) / (li * len(j));
          if (d > cos) {
            x += fn[j * 3];
            y += fn[j * 3 + 1];
            z += fn[j * 3 + 2];
          }
        }
        const l = Math.hypot(x, y, z) || 1;
        nor[o] = x / l;
        nor[o + 1] = y / l;
        nor[o + 2] = z / l;
        kind[i * 3 + c] = this.kind[i];
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('gtKind', new THREE.BufferAttribute(kind, 1));
    g.computeBoundingSphere();
    return g;
  }
}

const ARCH = 0.4;
const FLOOR = 0.075;

/*
 * The body of `spec` (specs-gt3.js), `detail` 2 for one at hand, 1 for one
 * across the road and 0 for one half a straight away.
 */
export function bodyGeometry(spec, detail = 2) {
  const S = SHAPE[spec.id];
  const f = {};
  for (const k of ['deck', 'wing', 'roof', 'base', 'top', 'half']) {
    f[k] = curve(S[k]);
  }
  const roofA = S.roof[0][0];
  const roofB = S.roof[S.roof.length - 1][0];
  const R = spec.tyreR || 0.345;
  const M = new Mould();
  /* from the shape's own axles to where this car's are */
  const { a, b } = axles(spec);
  const mid = (a - b) / 2;
  const k = (a + b) / 2.66;
  const X = (x) => mid + x * k;

  /* where the sections are cut: close together round an arch, whose edge
   * they are, and at the ends */
  const arcs = detail > 1 ? 14 : (detail ? 8 : 6);
  const xs = [S.tail, S.nose];
  for (const w of [-1.33, 1.33]) {
    for (let i = 0; i <= arcs; i += 1) {
      xs.push(w - (ARCH / k) * Math.cos((Math.PI * i) / arcs));
    }
    xs.push(w - ARCH / k - 0.004, w + ARCH / k + 0.004);
  }
  const gap = detail > 1 ? 0.085 : (detail ? 0.17 : 0.34);
  for (let x = S.tail + gap; x < S.nose - 0.03; x += gap) {
    if (Math.abs(Math.abs(x) - 1.33) > ARCH / k + gap * 0.4) {
      xs.push(x);
    }
  }
  if (detail > 0) {
    xs.push(S.tail + 0.03, S.nose - 0.03, S.nose - 0.012, S.tail + 0.012);
  }
  xs.sort((p, q) => p - q);

  const SIDE = detail > 1 ? 7 : (detail ? 4 : 2);
  const SHO = detail > 1 ? 5 : (detail ? 3 : 1);
  const DECK = detail > 1 ? 6 : (detail ? 3 : 1);
  const CAB = detail > 1 ? 4 : (detail ? 2 : 1);
  const TOP = detail > 1 ? 4 : (detail ? 2 : 1);
  const smooth = (t) => t * t * (3 - 2 * t);
  const section = (x) => {
    const out = [];
    const W = f.half(x);
    const end = Math.max(0, 1 - Math.min(x - S.tail, S.nose - x) / 0.05);
    /* the ends are turned in a little, so a nose has an edge and not a cut */
    const tuck = end * end * 0.03;
    const yF = f.wing(x) - tuck;
    const yD = f.deck(x) - tuck;
    const inCab = x > roofA && x < roofB;
    const yR = inCab ? Math.max(f.roof(x), yD) : yD;
    let arch = 0;
    let well = false;
    for (const w of [-1.33, 1.33]) {
      const dx = (x - w) * k;
      if (Math.abs(dx) <= ARCH + 1e-6) {
        well = true;
        arch = R + Math.sqrt(Math.max(0, ARCH * ARCH - dx * dx));
      }
    }
    const under = x < -1.75 ? FLOOR + ((-1.75 - x) / (-1.75 - S.tail)) * 0.2 : (x > 1.8 ? FLOOR + ((x - 1.8) / (S.nose - 1.8)) * 0.05 : FLOOR);
    const low = well ? Math.max(under, arch) : under + 0.035;
    const zin = well ? W - 0.44 : W - 0.07;
    /* underneath, up the inside of the arch and out to its lip */
    out.push([0, under, 1], [zin, under, 1], [zin, low, 1], [W - (well ? 0.03 : 0.045), low, 1]);
    const yB = Math.max(low + 0.05, yF - 0.13);
    for (let i = 1; i <= SIDE; i += 1) {
      const t = i / SIDE;
      const y = low + (yB - low) * t;
      /* a side has a crease along it two thirds of the way up, and draws
       * in under that and over it */
      const c = y - (yB - 0.16);
      const z = W - tuck - (c < 0 ? 0.05 * Math.min(1, (-c / 0.5) ** 2) : 0.028 * Math.min(1, (c / 0.16) ** 2));
      out.push([z, y, 0]);
    }
    const z0 = out[out.length - 1][0];
    const rs = 0.13 + (S.round ? 0.06 : 0);
    for (let i = 1; i <= SHO; i += 1) {
      const t = (i / SHO) * (Math.PI / 2);
      out.push([z0 - rs * (1 - Math.cos(t)), yB + (yF - yB) * Math.sin(t), 0]);
    }
    const z1 = z0 - rs;
    const base = inCab ? Math.min(f.base(x), z1 - 0.03) : z1 * 0.55;
    for (let i = 1; i <= DECK; i += 1) {
      const t = i / DECK;
      out.push([z1 + (base - z1) * t, yF + (yD - yF) * smooth(Math.min(1, t * 1.25)), 0]);
    }
    const topw = inCab ? Math.min(f.top(x), base - 0.02) : base * 0.6;
    const yE = yD + (yR - yD) * 0.86;
    for (let i = 1; i <= CAB; i += 1) {
      const t = i / CAB;
      out.push([base + (topw - base) * (t * 0.75 + 0.25 * t * t), yD + (yE - yD) * t, 0]);
    }
    for (let i = 1; i <= TOP; i += 1) {
      const t = i / TOP;
      out.push([topw * (1 - t), yE + (yR + 0.012 - yE) * (1 - (1 - t) ** 2.4), 0]);
    }
    return out;
  };
  const secs = xs.map((x) => ({ x: X(x), p: section(x) }));
  const at = (s, i, sg) => [s.x, s.p[i][1], s.p[i][0] * sg];
  for (let q = 0; q + 1 < secs.length; q += 1) {
    const A = secs[q];
    const B = secs[q + 1];
    for (let i = 0; i + 1 < A.p.length; i += 1) {
      const kind = i < 3 ? KIND.carbon : KIND.paint;
      M.quad(at(A, i, 1), at(B, i, 1), at(B, i + 1, 1), at(A, i + 1, 1), kind);
      M.quad(at(A, i, -1), at(A, i + 1, -1), at(B, i + 1, -1), at(B, i, -1), kind);
    }
  }
  /* the two ends, each a flat face: the front and the back the paint draws */
  for (const [s, dir] of [[secs[0], -1], [secs[secs.length - 1], 1]]) {
    const n = s.p.length;
    const c = [s.x + dir * 0.02, (s.p[0][1] + s.p[n - 1][1]) / 2, 0];
    for (let i = 0; i + 1 < n; i += 1) {
      const p = at(s, i, 1);
      const q = at(s, i + 1, 1);
      const p2 = at(s, i, -1);
      const q2 = at(s, i + 1, -1);
      if (dir > 0) {
        M.tri(c, q, p, KIND.paint);
        M.tri(c, p2, q2, KIND.paint);
      } else {
        M.tri(c, p, q, KIND.paint);
        M.tri(c, q2, p2, KIND.paint);
      }
    }
  }

  dress(M, S, f, X, k, detail);
  return M.geometry(detail ? 34 : 50);
}

/* What a GT3 car wears over its body. */
function dress(M, S, f, X, k, detail) {
  const { carbon, paint, metal, accent } = KIND;
  const nose = X(S.nose);
  const tail = X(S.tail);
  /* THE SPLITTER: a plate out past the nose, turned up at its ends */
  {
    const pts = [];
    const n = detail > 1 ? 10 : 5;
    for (let i = 0; i <= n; i += 1) {
      const z = -1 + (2 * i) / n;
      const w = f.half(1.9) - 0.01;
      const out = nose + 0.1 - 0.4 * Math.abs(z) ** 3.2;
      pts.push([out, z * w]);
    }
    for (let i = 0; i < n; i += 1) {
      const [xa, za] = pts[i];
      const [xb, zb] = pts[i + 1];
      const back = X(1.86);
      M.quad([back, 0.095, za], [back, 0.095, zb], [xb, 0.095, zb], [xa, 0.095, za], carbon);
      M.quad([back, 0.06, zb], [back, 0.06, za], [xa, 0.06, za], [xb, 0.06, zb], carbon);
      M.quad([xa, 0.06, za], [xa, 0.095, za], [xb, 0.095, zb], [xb, 0.06, zb], accent);
    }
  }
  /* THE SKIRTS, along between the wheels */
  M.both((sg, quad) => {
    const x0 = X(-0.9);
    const x1 = X(0.88);
    const n = detail > 1 ? 6 : 2;
    for (let i = 0; i < n; i += 1) {
      const a = x0 + ((x1 - x0) * i) / n;
      const b = x0 + ((x1 - x0) * (i + 1)) / n;
      const wa = f.half((a - X(0)) / k) + 0.03;
      const wb = f.half((b - X(0)) / k) + 0.03;
      quad([a, 0.1, wa - 0.12], [b, 0.1, wb - 0.12], [b, 0.09, wb], [a, 0.09, wa], carbon);
      quad([a, 0.055, wa], [a, 0.09, wa], [b, 0.09, wb], [b, 0.055, wb], accent);
    }
  });
  /* THE WING, on two necks from above, with its end plates */
  {
    const y = S.wingY;
    const x = tail + 0.1;
    const w = 0.93;
    const n = detail > 1 ? 6 : 3;
    const prof = [];
    for (let i = 0; i <= n; i += 1) {
      const t = i / n;
      prof.push([x + 0.17 - 0.36 * t, y - 0.05 + 0.02 * t + 0.075 * t * t]);
    }
    for (let i = 0; i < n; i += 1) {
      const [xa, ya] = prof[i];
      const [xb, yb] = prof[i + 1];
      const ta = 0.02 + 0.02 * Math.sin(Math.PI * Math.min(1, (i / n) * 1.4));
      const tb = 0.012 + 0.02 * Math.sin(Math.PI * Math.min(1, ((i + 1) / n) * 1.4));
      M.quad([xa, ya + ta, w], [xa, ya + ta, -w], [xb, yb + tb, -w], [xb, yb + tb, w], paint);
      M.quad([xa, ya - ta * 0.6, -w], [xa, ya - ta * 0.6, w], [xb, yb - tb * 0.4, w], [xb, yb - tb * 0.4, -w], carbon);
    }
    M.quad([prof[0][0], prof[0][1] - 0.012, -w], [prof[0][0], prof[0][1] + 0.02, -w], [prof[0][0], prof[0][1] + 0.02, w], [prof[0][0], prof[0][1] - 0.012, w], carbon);
    M.quad([prof[n][0], prof[n][1] - 0.008, w], [prof[n][0], prof[n][1] + 0.02, w], [prof[n][0], prof[n][1] + 0.02, -w], [prof[n][0], prof[n][1] - 0.008, -w], accent);
    for (const sg of [-1, 1]) {
      const z = sg * w;
      M.box(x - 0.24, y - 0.16, Math.min(z, z + sg * 0.016), x + 0.22, y + 0.1, Math.max(z, z + sg * 0.016), accent, (p) => [p[0] - (p[1] < y - 0.1 ? 0.03 : 0), p[1] + (p[0] > x ? -0.04 : 0), p[2]]);
    }
    if (detail > 0) {
      const foot = f.deck(S.tail + 0.42);
      for (const z of [-0.33, 0.33]) {
        const x1 = X(S.tail + 0.42);
        M.box(x1 - 0.05, foot - 0.06, z - 0.011, x1 + 0.09, y + 0.12, z + 0.011, carbon, (p) => [p[1] > y ? p[0] - (x1 - x) + 0.02 : p[0], p[1], p[2]]);
        M.box(x - 0.02, y + 0.03, z - 0.011, x + 0.13, y + 0.12, z + 0.011, carbon);
      }
    }
  }
  if (detail < 1) {
    return;
  }
  /* THE DIFFUSER: a dark ramp under the tail and the fins in it */
  M.quad([tail + 0.5, 0.075, -0.78], [tail + 0.5, 0.075, 0.78], [tail - 0.06, 0.24, 0.78], [tail - 0.06, 0.24, -0.78], carbon);
  for (const z of [-0.78, -0.47, -0.16, 0.16, 0.47, 0.78]) {
    M.box(tail - 0.08, 0.06, z - 0.009, tail + 0.42, 0.26, z + 0.009, carbon, (p) => [p[0], p[0] > tail + 0.2 ? Math.min(p[1], 0.12) : p[1], p[2]]);
  }
  /* THE DIVE PLANES at the front corners, two a side */
  M.both((sg, quad) => {
    for (const [y, l] of [[0.27, 0.34], [0.4, 0.27]]) {
      const x1 = X(S.nose - 0.12);
      const x0 = x1 - l;
      const z1 = f.half(S.nose - 0.14) - 0.02;
      const z0 = f.half(S.nose - 0.14 - l / k) - 0.01;
      quad([x0, y + 0.1, z0], [x1, y, z1], [x1 - 0.03, y + 0.005, z1 + 0.1], [x0, y + 0.13, z0 + 0.075], carbon);
      quad([x0, y + 0.09, z0], [x0, y + 0.12, z0 + 0.075], [x1 - 0.03, y - 0.005, z1 + 0.1], [x1, y - 0.01, z1], carbon);
    }
  });
  /* THE MIRRORS */
  M.both((sg, quad) => {
    const u = S.roof[S.roof.length - 1][0] - 0.42;
    const x = X(u);
    const y = f.deck(u) + 0.1;
    const z = f.base(u) + 0.16;
    const w = 0.09;
    const F = [[x + 0.07, y - 0.035, z - w], [x + 0.07, y - 0.035, z + w * 0.8], [x + 0.05, y + 0.05, z + w * 0.8], [x + 0.05, y + 0.05, z - w]];
    const Bk = F.map(([a, b, c]) => [a - 0.1, b * 1 + (b < y ? -0.01 : 0.012), c]);
    quad(F[0], F[3], F[2], F[1], paint);
    quad(Bk[0], Bk[1], Bk[2], Bk[3], metal);
    quad(F[3], Bk[3], Bk[2], F[2], paint);
    quad(F[0], F[1], Bk[1], Bk[0], carbon);
    quad(F[1], F[2], Bk[2], Bk[1], paint);
    quad(F[0], Bk[0], Bk[3], F[3], paint);
    quad([x + 0.02, y - 0.02, z - w], [x - 0.02, y - 0.02, z - w], [x - 0.02, y - 0.06, z - 0.22], [x + 0.03, y - 0.06, z - 0.22], carbon);
  });
  if (detail < 2) {
    return;
  }
  /* the pipes, a hook at each end and the aerial */
  for (const z of S.round ? [-0.1, 0.1] : [-0.42, 0.42]) {
    ring(M, [tail - 0.05, 0.36, z], 0.052, 0.034, 0.12, 14, metal, carbon);
  }
  for (const [x, z] of [[nose + 0.02, 0.5], [tail - 0.02, -0.55]]) {
    M.box(x - 0.05, 0.2, z - 0.014, x + 0.05, 0.27, z + 0.014, accent);
  }
  const rx = X((S.roof[2][0] + S.roof[3][0]) / 2);
  const ry = f.roof((S.roof[2][0] + S.roof[3][0]) / 2);
  M.box(rx - 0.05, ry - 0.02, -0.008, rx - 0.02, ry + 0.17, 0.008, carbon, (p) => [p[1] > ry ? p[0] - 0.07 : p[0], p[1], p[2]]);
  if (S.scoop) {
    /* the V10 breathes over the driver's head */
    const x1 = X(-0.32);
    const y1 = f.roof(-0.32);
    M.box(x1 - 0.72, y1 - 0.06, -0.17, x1, y1 + 0.1, 0.17, paint, (p) => [p[0] - (p[1] > y1 ? 0.05 : 0), p[0] < x1 - 0.4 && p[1] > y1 ? y1 - 0.03 : p[1], p[2] * (p[1] > y1 ? 0.78 : 1)]);
    M.box(x1 - 0.02, y1 - 0.01, -0.12, x1 + 0.002, y1 + 0.075, 0.12, carbon, (p) => [p[0] - (p[1] > y1 + 0.02 ? 0.045 : 0), p[1], p[2]]);
  }
}

/* A pipe's end, along x. */
function ring(M, c, r, ri, l, n, k, inside) {
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const b = ((i + 1) / n) * Math.PI * 2;
    const p = (x, q, t) => [c[0] + x, c[1] + q * Math.cos(t), c[2] + q * Math.sin(t)];
    M.quad(p(0, r, a), p(0, r, b), p(l, r, b), p(l, r, a), k);
    M.quad(p(0, ri, b), p(0, ri, a), p(l, ri, a), p(l, ri, b), inside);
    M.quad(p(0, ri, a), p(0, ri, b), p(0, r, b), p(0, r, a), k);
  }
}

/* How far ahead of its middle of mass a car's front axle is, and how far
 * behind it the back one. */
export function axles(spec) {
  const L = spec.wheelbase;
  const a = L * (1 - spec.frontShare);
  return { a, b: L - a };
}

/*
 * One wheel for all four corners, its hub at the origin, its axle along z
 * and its face toward +z: a slick with a yellow line round its wall, ten
 * spokes in five pairs, a nut, and the disc and its caliper behind. The last
 * thing in it is a plate over the spokes that is drawn only when they turn
 * too fast to be seen (./gtpaint.js).
 */
export function wheelGeometry(detail = 2) {
  const M = new Mould();
  const R = 0.345;
  const n = detail > 1 ? 36 : (detail ? 20 : 12);
  const W = 0.155;
  const prof = [
    [0.232, W - 0.01, KIND.rim], [0.243, W, KIND.tyre], [0.29, W + 0.006, KIND.tyre], [0.325, W - 0.006, KIND.tyre], [R - 0.005, W - 0.03, KIND.tyre], [R, W - 0.055, KIND.tyre],
    [R, -W + 0.055, KIND.tyre], [R - 0.02, -W + 0.006, KIND.tyre], [0.24, -W, KIND.tyre],
  ];
  const p = (r, z, a) => [r * Math.cos(a), r * Math.sin(a), z];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const b = ((i + 1) / n) * Math.PI * 2;
    for (let q = 0; q + 1 < prof.length; q += 1) {
      const [r0, z0] = prof[q];
      const [r1, z1, k] = prof[q + 1];
      M.quad(p(r0, z0, a), p(r1, z1, a), p(r1, z1, b), p(r0, z0, b), k);
    }
    /* inside the rim, and the disc in it */
    if (detail > 0) {
      M.quad(p(0.232, W - 0.01, b), p(0.226, -0.1, b), p(0.226, -0.1, a), p(0.232, W - 0.01, a), KIND.carbon);
    }
    M.tri([0, 0, detail > 0 ? 0.0 : W - 0.05], p(detail > 0 ? 0.19 : 0.232, detail > 0 ? 0.0 : W - 0.05, a), p(detail > 0 ? 0.19 : 0.232, detail > 0 ? 0.0 : W - 0.05, b), detail > 0 ? KIND.disc : KIND.rim);
    M.tri([0, 0, W - 0.004], p(0.231, W - 0.004, a), p(0.231, W - 0.004, b), KIND.blur);
  }
  if (detail > 0) {
    for (let s = 0; s < 10; s += 1) {
      const a = (Math.floor(s / 2) / 5) * Math.PI * 2 + (s % 2 ? 0.2 : -0.2);
      const hub = (Math.floor(s / 2) / 5) * Math.PI * 2 + (s % 2 ? 0.1 : -0.1);
      const w0 = 0.017;
      const w1 = 0.013;
      const c0 = Math.cos(hub);
      const s0 = Math.sin(hub);
      const c1 = Math.cos(a);
      const s1 = Math.sin(a);
      const A = [0.04 * c0, 0.04 * s0];
      const B = [0.23 * c1, 0.23 * s1];
      const z0 = W - 0.07;
      const z1 = W - 0.018;
      const L = [A[0] - s0 * w0, A[1] + c0 * w0, z0];
      const Rr = [A[0] + s0 * w0, A[1] - c0 * w0, z0];
      const L1 = [B[0] - s1 * w1, B[1] + c1 * w1, z1];
      const R1 = [B[0] + s1 * w1, B[1] - c1 * w1, z1];
      const d = (v) => [v[0], v[1], v[2] - 0.035];
      M.quad(L, Rr, R1, L1, KIND.rim);
      M.quad(L, L1, d(L1), d(L), KIND.rim);
      M.quad(Rr, d(Rr), d(R1), R1, KIND.rim);
    }
    const nut = detail > 1 ? 12 : 6;
    for (let i = 0; i < nut; i += 1) {
      const a = (i / nut) * Math.PI * 2;
      const b = ((i + 1) / nut) * Math.PI * 2;
      M.tri([0, 0, W - 0.03], p(0.05, W - 0.045, a), p(0.05, W - 0.045, b), KIND.accent);
      M.quad(p(0.05, W - 0.045, a), p(0.062, W - 0.1, a), p(0.062, W - 0.1, b), p(0.05, W - 0.045, b), KIND.accent);
    }
  }
  return M.geometry(30);
}
