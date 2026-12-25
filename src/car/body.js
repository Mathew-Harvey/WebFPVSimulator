/*
 * body.js: a car's shell, lofted from a handful of curves, and painted in
 * its own side, top, front and back view.
 *
 * WHY A LOFT. A car reads as a car by its curves: the shoulder that runs the
 * length of it, the roof's one line, the arches cut into the flank. So a car
 * here is a PROFILE: those curves as points, heights and half widths along
 * the length, and this file draws the skin between them. The flank's columns
 * crowd up at an arch and follow it, so the arch is round and nothing is cut
 * out of anything. A racer with wide hips and a wing on two posts is the
 * same file and another profile (specs in ./cars-drift.js; the wing, the
 * splitter, the canards, the skirts and the diffuser are all the profile's).
 *
 * THE FRAME is src/art/cars.js's: nose +x, y up, right +z, the origin on the
 * road under the middle of the weight, metres.
 *
 * ONE PICTURE A CAR (./paint.js draws it): every part of the shell is
 * projected onto the view it is seen in, so a livery is drawn flat, in
 * metres, in the very place it will be, with its panel gaps, lamps, glass and
 * numbers, and the whole shell is one material and one draw. ATLAS below is
 * where each view is on it.
 *
 * A crease sharper than CREASE keeps its edge, so the pen draws it; the rest
 * is smooth.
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

/*
 * The views on the picture, as shares of it: x, y from the top left, w, h,
 * and the metres they show: x0 to x1 across and y0 to y1 up. The picture is
 * twice as wide as it is high.
 */
export const ATLAS = {
  /* the right flank, nose to the right; the left one is drawn nose left */
  right: { x: 0, y: 0, w: 0.5, h: 0.31, u0: -2.45, u1: 2.45, v0: 0, v1: 1.52 },
  left: { x: 0.5, y: 0, w: 0.5, h: 0.31, u0: 2.45, u1: -2.45, v0: 0, v1: 1.52 },
  /* from above, nose to the right, the car's left at the top */
  top: { x: 0, y: 0.31, w: 0.6125, h: 0.51, u0: -2.45, u1: 2.45, v0: 1.02, v1: -1.02 },
  front: { x: 0.6125, y: 0.31, w: 0.3875, h: 0.345, u0: 1.05, u1: -1.05, v0: 0, v1: 0.935 },
  rear: { x: 0.6125, y: 0.655, w: 0.3875, h: 0.345, u0: -1.05, u1: 1.05, v0: 0, v1: 0.935 },
  /* flat paints, sixteen across */
  flat: { x: 0, y: 0.9, w: 0.6, h: 0.09 },
};
export const FLATS = ['ink', 'dark', 'carbon', 'metal', 'steel', 'body', 'trim', 'accent', 'red', 'glass', 'white', 'lamp', 'tan', 'gold', 'rubber', 'brake', 'soot', 'flock', 'cloth', 'tread', 'glow', 'warm', 'spun', 'spin'];

const CREASE = Math.cos((34 * Math.PI) / 180);

/* A curve through points [x, y], x rising: smooth, and never past them. */
export function curve(P) {
  const n = P.length;
  const m = new Array(n).fill(0);
  const d = [];
  for (let i = 0; i < n - 1; i += 1) {
    d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]));
  }
  for (let i = 1; i < n - 1; i += 1) {
    m[i] = d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  }
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  return (x) => {
    if (x <= P[0][0]) {
      return P[0][1];
    }
    if (x >= P[n - 1][0]) {
      return P[n - 1][1];
    }
    let i = 0;
    while (x > P[i + 1][0]) {
      i += 1;
    }
    const h = P[i + 1][0] - P[i][0];
    const t = (x - P[i][0]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return P[i][1] * (2 * t3 - 3 * t2 + 1) + h * m[i] * (t3 - 2 * t2 + t) + P[i + 1][1] * (3 * t2 - 2 * t3) + h * m[i + 1] * (t3 - t2);
  };
}

/* Triangles as they are drawn, each corner with its place and its paint. */
export class Skin {
  constructor() {
    this.p = [];
    this.uv = [];
    this.parts = {};
    this.now = null;
  }

  /* What is drawn from here on is `name`, a piece that can come off the car
   * (./dents.js); null and it is the car again. */
  part(name) {
    const n = this.p.length / 3;
    if (this.now) {
      this.parts[this.now][1] = n - this.parts[this.now][0];
    }
    this.now = name;
    if (name) {
      this.parts[name] = [n, 0];
    }
  }

  /* Where a point lands on a view. */
  on(view, a, b) {
    const V = ATLAS[view];
    const u = V.x + (V.w * (a - V.u0)) / (V.u1 - V.u0);
    const v = V.y + V.h * (1 - (b - V.v0) / (V.v1 - V.v0));
    return [u, 1 - v];
  }

  swatch(name) {
    const V = ATLAS.flat;
    const i = Math.max(0, FLATS.indexOf(name));
    return [V.x + (V.w * (i + 0.5)) / FLATS.length, 1 - (V.y + V.h * 0.5)];
  }

  paint(view, p) {
    if (view === 'top') {
      return this.on('top', p[0], p[2]);
    }
    if (view === 'front' || view === 'rear') {
      return this.on(view, p[2], p[1]);
    }
    if (view === 'right' || view === 'left') {
      return this.on(view, p[0], p[1]);
    }
    return this.swatch(view);
  }

  tri(view, a, b, c) {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const x = e1[1] * e2[2] - e1[2] * e2[1];
    const y = e1[2] * e2[0] - e1[0] * e2[2];
    const z = e1[0] * e2[1] - e1[1] * e2[0];
    if (x * x + y * y + z * z < 1e-14) {
      return;
    }
    for (const q of [a, b, c]) {
      this.p.push(q[0], q[1], q[2]);
      const t = this.paint(view, q);
      this.uv.push(t[0], t[1]);
    }
  }

  quad(view, a, b, c, d) {
    this.tri(view, a, b, c);
    this.tri(view, a, c, d);
  }

  /* A sheet of points [row][column]; `flip` turns its face over. */
  sheet(view, G, flip = false) {
    for (let i = 0; i + 1 < G.length; i += 1) {
      for (let j = 0; j + 1 < G[i].length; j += 1) {
        const a = G[i][j];
        const b = G[i][j + 1];
        const c = G[i + 1][j + 1];
        const d = G[i + 1][j];
        if (flip) {
          this.quad(view, a, d, c, b);
        } else {
          this.quad(view, a, b, c, d);
        }
      }
    }
  }

  /* A box by its two corners, one paint, or { x, y, z } one for each pair of
   * faces; `turn` maps each corner. */
  box(paint, lo, hi, turn = (q) => q) {
    const P = typeof paint === 'string' ? { x: paint, y: paint, z: paint } : paint;
    const c = (i, j, k) => turn([i ? hi[0] : lo[0], j ? hi[1] : lo[1], k ? hi[2] : lo[2]]);
    this.quad(P.x, c(1, 0, 1), c(1, 0, 0), c(1, 1, 0), c(1, 1, 1));
    this.quad(P.x, c(0, 0, 0), c(0, 0, 1), c(0, 1, 1), c(0, 1, 0));
    this.quad(P.y, c(0, 1, 1), c(1, 1, 1), c(1, 1, 0), c(0, 1, 0));
    this.quad(P.y, c(0, 0, 0), c(1, 0, 0), c(1, 0, 1), c(0, 0, 1));
    this.quad(P.z, c(0, 0, 1), c(1, 0, 1), c(1, 1, 1), c(0, 1, 1));
    this.quad(P.z, c(1, 0, 0), c(0, 0, 0), c(0, 1, 0), c(1, 1, 0));
  }

  /* A tube from a to b. */
  tube(paint, a, b, r, seg = 8, r2 = r, caps = true) {
    const A = new THREE.Vector3(...a);
    const B = new THREE.Vector3(...b);
    const d = B.clone().sub(A).normalize();
    const u = new THREE.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize();
    const v = d.clone().cross(u);
    const at = (O, q, t) => {
      const c = Math.cos(t) * q;
      const s = Math.sin(t) * q;
      return [O.x + u.x * c + v.x * s, O.y + u.y * c + v.y * s, O.z + u.z * c + v.z * s];
    };
    for (let i = 0; i < seg; i += 1) {
      const t0 = (i / seg) * Math.PI * 2;
      const t1 = ((i + 1) / seg) * Math.PI * 2;
      this.quad(paint, at(A, r, t0), at(A, r, t1), at(B, r2, t1), at(B, r2, t0));
      if (caps) {
        this.tri(paint, a, at(A, r, t1), at(A, r, t0));
        this.tri(paint, b, at(B, r2, t0), at(B, r2, t1));
      }
    }
  }

  get triangles() {
    return this.p.length / 9;
  }

  /* Smooth but for the creases, and welded. */
  geometry() {
    const { p, uv } = this;
    const n = p.length / 3;
    const face = new Float32Array(n);
    const F = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 3) {
      const o = i * 3;
      const ax = p[o + 3] - p[o];
      const ay = p[o + 4] - p[o + 1];
      const az = p[o + 5] - p[o + 2];
      const bx = p[o + 6] - p[o];
      const by = p[o + 7] - p[o + 1];
      const bz = p[o + 8] - p[o + 2];
      const x = ay * bz - az * by;
      const y = az * bx - ax * bz;
      const z = ax * by - ay * bx;
      const l = Math.sqrt(x * x + y * y + z * z) || 1;
      for (let k = 0; k < 3; k += 1) {
        F[(i + k) * 3] = x / l;
        F[(i + k) * 3 + 1] = y / l;
        F[(i + k) * 3 + 2] = z / l;
        face[i + k] = l;
      }
    }
    const at = new Map();
    /* a corner's place to half a millimetre, as one number: up to 32 m each
     * way, and a third of the time a string of it took */
    const keyOf = (i) => ((Math.round(p[i * 3] * 2000) + 65536) * 131072 + Math.round(p[i * 3 + 1] * 2000) + 65536) * 131072 + Math.round(p[i * 3 + 2] * 2000) + 65536;
    const keys = [];
    for (let i = 0; i < n; i += 1) {
      const k = keyOf(i);
      keys.push(k);
      const c = at.get(k);
      if (c) {
        c.push(i);
      } else {
        at.set(k, [i]);
      }
    }
    const pos = [];
    const nor = [];
    const tex = [];
    const index = [];
    const seen = new Map();
    for (let i = 0; i < n; i += 1) {
      let x = 0;
      let y = 0;
      let z = 0;
      const fx = F[i * 3];
      const fy = F[i * 3 + 1];
      const fz = F[i * 3 + 2];
      for (const j of at.get(keys[i])) {
        if (F[j * 3] * fx + F[j * 3 + 1] * fy + F[j * 3 + 2] * fz >= CREASE) {
          x += F[j * 3] * face[j];
          y += F[j * 3 + 1] * face[j];
          z += F[j * 3 + 2] * face[j];
        }
      }
      const l = Math.sqrt(x * x + y * y + z * z) || 1;
      x /= l;
      y /= l;
      z /= l;
      const k = `${keys[i]}|${Math.round(x * 90)},${Math.round(y * 90)},${Math.round(z * 90)}|${Math.round(uv[i * 2] * 8192)},${Math.round(uv[i * 2 + 1] * 8192)}`;
      let q = seen.get(k);
      if (q === undefined) {
        q = pos.length / 3;
        seen.set(k, q);
        pos.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
        nor.push(x, y, z);
        tex.push(uv[i * 2], uv[i * 2 + 1]);
      }
      index.push(q);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2));
    g.setIndex(index);
    g.computeBoundingSphere();
    g.userData.parts = this.parts;
    return g;
  }
}

/* The lines of a profile as functions of x, for the skin and for the paint. */
export function linesOf(B) {
  const f = {};
  for (const k of ['half', 'belt', 'crown', 'sill', 'roof', 'cabin']) {
    f[k] = curve(B[k]);
  }
  return f;
}

/* How far in from its widest the flank is, by its height from sill, 0, to
 * shoulder, 1: under at the sill, a crease at the door handles, in a little
 * over it. */
const ROWS = [0, 0.14, 0.34, 0.54, 0.66, 0.7, 0.86, 0.96, 1];
function flank(B, v) {
  const k = B.crease ?? 0.68;
  if (v < k) {
    const t = 1 - v / k;
    return -(B.tuck ?? 0.055) * t * t;
  }
  const t = (v - k) / (1 - k);
  return -(B.lean ?? 0.03) * t - 0.03 * t * t * t * t;
}

/*
 * The shell of a profile, as { shell, triangles }. `cabin: false` leaves the
 * glass and the roof off, for a view from the driver's seat.
 *
 * `B.open`, { y, z }, is how a race car is behind its back wheels: outboard of
 * z there is no bumper under y, so from behind there are two fat tyres under
 * its corners. What is between them is a box of its own, down to the sill.
 */
export function buildShell(B, { cabin = true } = {}) {
  const S = new Skin();
  const f = linesOf(B);
  const x0 = B.tail;
  const x1 = B.nose;
  const R = B.archR;
  const wheels = [B.axleF, B.axleR];

  /* the columns: even, but for the arches, which are walked round */
  const cols = new Set([x0, x1]);
  for (let x = x0; x < x1; x += 0.085) {
    if (!wheels.some((w) => Math.abs(x - w) < R + 0.03)) {
      cols.add(Math.round(x * 1e4) / 1e4);
    }
  }
  for (const w of wheels) {
    for (let i = 0; i <= 18; i += 1) {
      cols.add(w - R * Math.cos((i / 18) * Math.PI));
    }
    cols.add(w - R - 0.0015);
    cols.add(w + R + 0.0015);
  }
  /* and closer where the corners turn in */
  for (const q of [0.03, 0.06]) {
    cols.add(x0 + q);
    cols.add(x1 - q);
  }
  const X = [...cols].filter((x) => x >= x0 && x <= x1).sort((a, b) => a - b);

  /* a swell in the flank over each wheel */
  const swell = (x, y) => {
    let s = 0;
    for (const w of wheels) {
      const d = Math.sqrt((x - w) ** 2 + (y - B.wheelY) ** 2) - R;
      const t = Math.max(0, 1 - Math.abs(d) / 0.34);
      s = Math.max(s, t * t * (3 - 2 * t));
    }
    return s * (B.swell ?? 0.03);
  };
  /* A tail whose bumper is cut away behind the back wheels, `open`: { z, y },
   * outside of z and up to y: two fat tyres under its corners are what makes
   * a car look planted, and from the chase lens a whole bumper hides both. */
  const { open } = B;
  const low = (x) => {
    for (const w of wheels) {
      const d = Math.abs(x - w);
      if (d <= R) {
        const y = B.wheelY + Math.sqrt(Math.max(0, R * R - d * d));
        return open && x < B.axleR ? Math.max(open.y, y) : y;
      }
    }
    return open && x < B.axleR ? open.y : f.sill(x);
  };
  const sideAt = (x, v, side) => {
    const a = low(x);
    const b = f.belt(x);
    const y = a + (b - a) * v;
    /* the shape goes by the height, not by the row: over an arch the rows
     * are pressed up into what is left */
    const h = (y - f.sill(x)) / (b - f.sill(x));
    return [x, y, side * (f.half(x) + flank(B, h) + swell(x, y))];
  };
  const edge = (x) => Math.abs(sideAt(x, 1, 1)[2]);

  for (const side of [1, -1]) {
    const view = side > 0 ? 'right' : 'left';
    const G = ROWS.map((v) => X.map((x) => sideAt(x, v, side)));
    S.sheet(view, G, side < 0);
    /* the arch's lip, and the dark of the well behind it */
    for (const w of wheels) {
      const lip = [];
      const well = [];
      const deep = [];
      const flare = [];
      const out = [];
      /* the ring starts where the bodywork does */
      const from = open && w === B.axleR ? Math.asin((open.y - B.wheelY) / R) : -0.12 * Math.PI;
      for (let i = 0; i <= 20; i += 1) {
        const t = from + (i / 20) * (1.12 * Math.PI - from);
        const c = Math.cos(t);
        const s = Math.sin(t);
        const at = (r, z) => [w - r * c, Math.max(f.sill(w) - 0.02, B.wheelY + r * s), side * z];
        const q = f.half(w - R * c);
        const wide = q + (B.flare ?? 0.075);
        well.push(at(R + 0.012, q - 0.02));
        deep.push(at(R + 0.012, 0.42));
        /* the flare bolted over it: up off the skin, out, and in under */
        const skin = (r) => {
          const y = B.wheelY + r * s;
          const h = Math.max(0, Math.min(1, (y - f.sill(w)) / (f.belt(w - r * c) - f.sill(w))));
          return f.half(w - r * c) + flank(B, h) + swell(w - r * c, y);
        };
        flare.push(at(R + (B.flareW ?? 0.105), skin(R + (B.flareW ?? 0.105)) + 0.006));
        out.push(at(R + 0.03, wide));
        lip.push(at(R - 0.006, wide - 0.004));
      }
      S.sheet('dark', [well, deep], side > 0);
      /* and its inner wall, or the far side of the world shows through */
      for (let i = 0; i < 20; i += 1) {
        const c = [w, B.wheelY - 0.1, side * 0.42];
        if (side > 0) {
          S.tri('dark', c, deep[i + 1], deep[i]);
        } else {
          S.tri('dark', c, deep[i], deep[i + 1]);
        }
      }
      if (B.flare !== 0) {
        S.sheet(view, [flare, out], side > 0);
        S.sheet('ink', [out, lip], side > 0);
        S.sheet('dark', [lip, well], side > 0);
      }
    }
  }

  /* the bonnet and the boot lid: across from shoulder to shoulder, the
   * middle a crown higher */
  const across = [-1, -0.92, -0.75, -0.5, -0.22, 0, 0.22, 0.5, 0.75, 0.92, 1];
  const bow = (x) => {
    const n = Math.max(0, (x - (x1 - 0.3)) / 0.3);
    const t = Math.max(0, (x0 + 0.22 - x) / 0.22);
    return B.bow * n * n - (B.bowR ?? 0.04) * t * t;
  };
  const topAt = (x, u) => {
    const e = edge(x);
    const y = f.belt(x) + f.crown(x) * (1 - Math.abs(u) ** 2.6);
    return [x + bow(x) * (1 - u * u), y, u * e];
  };
  const TX = X.filter((x, i) => i === 0 || i === X.length - 1 || x - X[i - 1] > 0.012);
  S.sheet('top', TX.map((x) => across.map((u) => topAt(x, u))), false);

  /* the nose and the tail */
  const face = (x, view, flip) => {
    const G = ROWS.map((v) => across.map((u) => {
      const s = sideAt(x, v, 1);
      const t = topAt(x, u);
      const b = view === 'rear' && open ? open.y : f.sill(x);
      const y = b + (t[1] - b) * v;
      const chin = view === 'front' ? (1 - v) * (B.chin ?? 0.05) : -(1 - v) * 0.03;
      return [x + bow(x) * (1 - u * u) * (0.55 + 0.45 * v) + chin * (1 - u * u * u * u), y, u * s[2]];
    }));
    S.sheet(view, G, flip);
  };
  face(x1, 'front', true);
  face(x0, 'rear', false);
  /* the floor, so nothing is seen through from under */
  const back = open ? B.axleR : x0 + 0.02;
  S.quad('dark', [back, B.floor, -0.72], [x1 - 0.05, B.floor, -0.72], [x1 - 0.05, B.floor, 0.72], [back, B.floor, 0.72]);
  if (open) {
    const { y, z } = open;
    const x = B.axleR;
    const half = Math.abs(sideAt(x0, 0, 1)[2]);
    /* what hangs between the tyres, tucked in a little under the tail */
    const tail = (u, v) => x0 + bow(x0) * (1 - u * u) * 0.55 - 0.03 * (1 - u * u * u * u) + (1 - v) * 0.05;
    const G = [];
    for (let r = 0; r <= 2; r += 1) {
      const v = r / 2;
      G.push([-1, -0.5, 0, 0.5, 1].map((q) => [tail((q * z) / half, v), f.sill(x0) + (y - f.sill(x0)) * v, q * z]));
    }
    S.sheet('rear', G, false);
    S.quad('dark', [x0 + 0.02, B.floor, -z], [x, B.floor, -z], [x, B.floor, z], [x0 + 0.02, B.floor, z]);
    for (const side of [1, -1]) {
      const foot = tail(z / half, 0);
      const head = tail(z / half, 1);
      const wall = [[foot, f.sill(x0), side * z], [x, B.floor, side * z], [x, y, side * z], [head, y, side * z]];
      const arch = x - Math.sqrt(R * R - (y - B.wheelY) ** 2);
      const lid = [[x0 + 0.002, y, side * z], [arch, y, side * z], [arch, y, side * (f.half(arch) - 0.01)], [x0 + 0.002, y, side * half]];
      if (side > 0) {
        S.quad('dark', ...wall);
        S.quad('dark', ...lid);
      } else {
        S.quad('dark', wall[3], wall[2], wall[1], wall[0]);
        S.quad('dark', lid[3], lid[2], lid[1], lid[0]);
      }
    }
  }

  if (cabin) {
    /* the glass house: a hump along the car, its sides leaning in */
    const c0 = B.cabin[0][0];
    const c1 = B.cabin[B.cabin.length - 1][0];
    const CX = new Set();
    for (let i = 0; i <= 30; i += 1) {
      CX.add(c0 + ((c1 - c0) * i) / 30);
    }
    for (const q of B.roof) {
      if (q[0] > c0 && q[0] < c1) {
        CX.add(q[0]);
      }
    }
    const cx = [...CX].sort((a, b) => a - b);
    const foot = (x) => Math.min(edge(x) - 0.035, f.cabin(x));
    const base = (x) => f.belt(x) - 0.004;
    const head = (x) => Math.max(base(x) + 0.002, f.roof(x));
    const inAt = (x) => foot(x) - (head(x) - base(x)) * B.tumble;
    for (const side of [1, -1]) {
      const G = [0, 0.33, 0.66, 0.93, 1].map((v) => cx.map((x) => {
        const y = base(x) + (head(x) - base(x)) * v;
        const z = foot(x) + (inAt(x) - foot(x)) * (v + 0.1 * v * v * (v > 0.9 ? 1 : 0.6));
        return [x, y, side * z];
      }));
      S.sheet(side > 0 ? 'right' : 'left', G, side < 0);
    }
    const G = cx.map((x) => across.map((u) => {
      const w = Math.abs(foot(x) + (inAt(x) - foot(x)) * 1.1);
      const y = head(x) + (B.roofCrown ?? 0.035) * (1 - Math.abs(u) ** 2.4) * Math.min(1, (head(x) - base(x)) / 0.2);
      /* the screens are bowed out at their middle */
      const run = x > B.roofFront ? (x - B.roofFront) / (c1 - B.roofFront) : (x < B.roofBack ? -(B.roofBack - x) / (B.roofBack - c0) : 0);
      return [x + 0.1 * run * (1 - u * u), y, u * w];
    }));
    S.sheet('top', G, false);
  }
  (B.extras || (() => {}))(S, { f, edge, topAt, sideAt });
  return { shell: S.geometry(), triangles: S.triangles };
}

/*
 * THE SAME CAR FROM FAR OFF: everything that is still seen of it at sixty
 * metres, its wheels and its shade with it, in one shape on the same picture.
 * A grid of twelve whole ones was half the triangles of a frame on Low, and
 * three draws each.
 */
export function buildFar(B) {
  const S = new Skin();
  const f = linesOf(B);
  const x0 = B.tail;
  const x1 = B.nose;
  const R = B.archR;
  const { open } = B;
  const cols = new Set([x0, x0 + 0.05, x1 - 0.05, x1, x1 - 0.3, 0, 0.42, -0.42]);
  for (const w of [B.axleF, B.axleR]) {
    for (const q of [-1, -0.75, 0, 0.75, 1]) {
      cols.add(w + q * R);
    }
  }
  const X = [...cols].filter((x) => x >= x0 && x <= x1).sort((a, b) => a - b);
  const low = (x) => {
    for (const w of [B.axleF, B.axleR]) {
      const d = Math.abs(x - w);
      if (d < R + 1e-6) {
        const y = B.wheelY + Math.sqrt(Math.max(0, R * R - d * d));
        return open && x < B.axleR ? Math.max(open.y, y) : y;
      }
    }
    return open && x < B.axleR ? open.y : f.sill(x);
  };
  const at = (x, v, side) => {
    const a = low(x);
    const y = a + (f.belt(x) - a) * v;
    const h = (y - f.sill(x)) / (f.belt(x) - f.sill(x));
    return [x, y, side * (f.half(x) + flank(B, h) + 0.015)];
  };
  const rows = [0, 0.66, 1];
  for (const side of [1, -1]) {
    S.sheet(side > 0 ? 'right' : 'left', rows.map((v) => X.map((x) => at(x, v, side))), side < 0);
  }
  const across = [-1, -0.6, 0, 0.6, 1];
  const top = (x, u) => [x, f.belt(x) + f.crown(x) * (1 - Math.abs(u) ** 2.6), u * at(x, 1, 1)[2]];
  S.sheet('top', X.map((x) => across.map((u) => top(x, u))), false);
  for (const [x, view] of [[x1, 'front'], [x0, 'rear']]) {
    S.sheet(view, [0, 0.66, 1].map((v) => across.map((u) => {
      const b = view === 'rear' && open ? open.y : f.sill(x);
      return [x, b + (top(x, u)[1] - b) * v, u * at(x, v, 1)[2]];
    })), view === 'front');
  }
  if (open) {
    const { y, z } = open;
    S.quad('rear', [x0, f.sill(x0), -z], [x0, f.sill(x0), z], [x0, y, z], [x0, y, -z]);
    S.quad('dark', [x0, f.sill(x0), z], [B.axleR, f.sill(x0), z], [B.axleR, y, z], [x0, y, z]);
    S.quad('dark', [x0, y, -z], [B.axleR, y, -z], [B.axleR, f.sill(x0), -z], [x0, f.sill(x0), -z]);
  }
  /* the glass house */
  const c0 = B.cabin[0][0];
  const c1 = B.cabin[B.cabin.length - 1][0];
  const cx = [0, 0.14, 0.32, 0.5, 0.66, 0.82, 1].map((t) => c0 + (c1 - c0) * t);
  const foot = (x) => Math.min(at(x, 1, 1)[2] - 0.035, f.cabin(x));
  const head = (x) => Math.max(f.belt(x) - 0.002, f.roof(x) + 0.02);
  const inAt = (x) => foot(x) - (head(x) - f.belt(x)) * B.tumble;
  for (const side of [1, -1]) {
    S.sheet(side > 0 ? 'right' : 'left', [0, 1].map((v) => cx.map((x) => [x, f.belt(x) - 0.004 + (head(x) - f.belt(x)) * v, side * (foot(x) + (inAt(x) - foot(x)) * v)])), side < 0);
  }
  S.sheet('top', cx.map((x) => [-1, 0, 1].map((u) => [x, head(x) + (u ? 0 : 0.02), u * inAt(x)])), false);
  /* what it stands on, and the shade of it */
  const T = B.track ?? [0.78, 0.785];
  const { r, width } = B.wheel;
  for (const [x, z] of [[B.axleF, T[0]], [B.axleR, T[1]]]) {
    for (const s of [1, -1]) {
      S.tube(B.wheel.tread ?? 'rubber', [x, r, s * (z - width / 2)], [x, r, s * (z + width / 2)], r, 10, r, false);
      S.tube('dark', [x, r, s * (z + width / 2 - 0.02)], [x, r, s * (z + width / 2)], r * 0.98, 10);
      S.tube(B.wheel.face ?? 'gold', [x, r, s * (z + width / 2 - 0.01)], [x, r, s * (z + width / 2 + 0.006)], r * 0.62, 5);
    }
  }
  S.quad('ink', [x0 - 0.1, 0.03, -0.98], [x0 - 0.1, 0.03, 0.98], [x1 + 0.1, 0.03, 0.98], [x1 + 0.1, 0.03, -0.98]);
  (B.far || (() => {}))(S, B, f);
  return { shell: S.geometry(), triangles: S.triangles };
}

/*
 * A wheel, its hub at the middle and its face out along +z: tyre, dished rim,
 * spokes, nut, disc behind. Painted off the same picture, so a car's wheels
 * are its own material's.
 *
 * `quick` is the same wheel going round faster than an eye can follow: what the
 * spokes and what is behind them come to, in rings with a streak in each. Drawn as they are at two hundred and eighty,
 * the spokes stood still, or went backwards, in the side of the car alongside.
 * It is no more to draw than the spokes are. A wheel that is `pale` keeps the
 * colour of its spokes in the rings: a drift car's are light and seen from near,
 * and it is at the speed where the one gives way to the other all the time.
 */
export function buildWheel(W, quick = false) {
  const S = new Skin();
  const seg = W.seg ?? 28;
  const { r } = W;
  const w = W.width / 2;
  const rim = W.rim ?? r * 0.72;
  const ring = (a, za, b, zb, paint, flip = false) => {
    for (let i = 0; i < seg; i += 1) {
      const t0 = (i / seg) * Math.PI * 2;
      const t1 = ((i + 1) / seg) * Math.PI * 2;
      const q = (R, z, t) => [Math.cos(t) * R, Math.sin(t) * R, z];
      if (!flip) {
        S.quad(paint, q(a, za, t0), q(b, zb, t0), q(b, zb, t1), q(a, za, t1));
      } else {
        S.quad(paint, q(a, za, t0), q(a, za, t1), q(b, zb, t1), q(b, zb, t0));
      }
    }
  };
  /* the tread, the shoulders and the walls */
  if (W.groove) {
    /* a groove in it, so that it is seen to turn and to point */
    const g = W.groove;
    ring(r, -w + 0.03, r, -g, 'rubber', true);
    ring(r, -g, r, g, 'ink', true);
    ring(r, g, r, w - 0.03, 'rubber', true);
  } else {
    ring(r, -w + 0.03, r, w - 0.03, W.tread ?? 'rubber', true);
  }
  ring(r, w - 0.03, r - 0.022, w, 'rubber', true);
  ring(r - 0.022, w, rim + 0.012, w - 0.006, 'dark', true);
  ring(r, -w + 0.03, r - 0.022, -w, 'rubber');
  ring(r - 0.022, -w, rim, -w, 'dark');
  /* the rim's lip, then down the dish */
  const face = W.face ?? 'gold';
  const dish = W.dish ?? 0.07;
  ring(rim + 0.012, w - 0.006, rim - 0.012, w + 0.002, 'steel', true);
  ring(rim - 0.012, w + 0.002, rim - 0.03, w - dish, 'metal', true);
  if (quick) {
    /* [how far out, how deep, what it is, what its streaks are, from and to
     * where round it those go, 0 to 1, how many straights make it a circle] */
    const at = [
      [rim - 0.03, w - dish, 'spin', W.pale ? face : 'spun', 0.05, 0.5, seg],
      [rim * 0.79, w - dish + 0.014, W.pale ? face : 'spun', 'spin', 0.55, 0.8, seg],
      [rim * 0.73, w - dish + 0.018, 'brake', 'spin', 0.15, 0.4, seg >> 1],
      [rim * 0.46, w - dish + 0.022, 'spun', face, 0.6, 0.95, seg >> 1],
      [rim * 0.36, w - dish + 0.024, 'spin', 'spun', 0.2, 0.7, seg >> 1],
      [0.05, w - dish + 0.026],
    ];
    for (let k = 0; k < 5; k += 1) {
      const [, , all, streak, from, to, m] = at[k];
      for (let i = 0; i < m; i += 1) {
        const q = (e, h) => [Math.cos((h / m) * Math.PI * 2) * e[0], Math.sin((h / m) * Math.PI * 2) * e[0], e[1]];
        const mid = (i + 0.5) / m;
        S.quad(mid > from && mid < to ? streak : all, q(at[k], i), q(at[k], i + 1), q(at[k + 1], i + 1), q(at[k + 1], i));
      }
    }
    const hub = (a, za, b, zb, paint) => {
      for (let i = 0; i < 10; i += 1) {
        const q = (R, z, h) => [Math.cos((h / 10) * Math.PI * 2) * R, Math.sin((h / 10) * Math.PI * 2) * R, z];
        S.quad(paint, q(a, za, i), q(a, za, i + 1), q(b, zb, i + 1), q(b, zb, i));
      }
    };
    hub(0.055, w - dish + 0.02, 0.03, w - dish + 0.036, face);
    hub(0.03, w - dish + 0.036, 0.0001, w - dish + 0.038, W.nut ?? 'red');
    return { wheel: S.geometry(), triangles: S.triangles };
  }
  ring(rim - 0.03, w - dish, 0.05, w - dish - 0.06, 'dark', true);
  /* the disc, seen between the spokes: its own paint, so it can glow */
  ring(rim * 0.72, w - dish - 0.045, rim * 0.34, w - dish - 0.045, 'brake', true);
  const n = W.spokes ?? 6;
  const z = w - dish + 0.012;
  for (let i = 0; i < n; i += 1) {
    const t = (i / n) * Math.PI * 2;
    const c = Math.cos(t);
    const s = Math.sin(t);
    const turn = (q) => [q[0] * c - q[1] * s, q[0] * s + q[1] * c, q[2]];
    const wide = W.spokeW ?? 0.03;
    const a = [
      [0.03, -wide * 1.2, z + 0.004], [rim - 0.02, -wide * 0.72, z + 0.03], [rim - 0.02, wide * 0.72, z + 0.03], [0.03, wide * 1.2, z + 0.004],
    ].map(turn);
    const b = a.map((q) => [q[0], q[1], q[2] - 0.028]);
    S.quad(face, a[0], a[1], a[2], a[3]);
    S.quad('ink', a[1], a[0], b[0], b[1]);
    S.quad('ink', a[3], a[2], b[2], b[3]);
  }
  ring(0.055, z + 0.008, 0.03, z + 0.024, face, true);
  ring(0.03, z + 0.024, 0.0001, z + 0.026, W.nut ?? 'red', true);
  return { wheel: S.geometry(), triangles: S.triangles };
}
