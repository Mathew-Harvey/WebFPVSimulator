/*
 * A DRAWN INSIDE: what a cabin or a cockpit is made with. The shapes are
 * rounded and run into each other (Sheet), and what is on them, the ink lines,
 * the shade, the light and the labels, is one picture drawn for the car and
 * its paint with the pens below, so it is a panel of a manga on Low too, where
 * nothing puts a line round a shape, and none of it costs a frame anything.
 *
 * What makes it a drawing and not a model with flat paint: every thing has an
 * ink line round it that is heavier under it than over it, one hard edged
 * shade, one light edge, and a glint. No hatching anywhere.
 *
 * The GT car's cockpit was drawn this way first (src/game/gt/cockpit.js); the
 * drift cars' cabin is ../game/drift/cabin.js.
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
import { Skin } from './body.js';
import { INK } from './paint.js';

const { sin, cos, PI, max, min, abs, hypot } = Math;

export const CREAM = '#fbf3e2';
/* The inside of a race car, from what the light is on to what is under it. */
export const TOP = '#6f6580';
export const BASE = '#51495f';
export const MID = '#3f384c';
export const LOW = '#2d2738';
export const EDGE = '#a79cb8';
export const GLINT = '#e9e2f2';

export const INKS = {
  red: ['#e8402f', '#a02030', '#ff9a86'],
  mint: ['#3fd19a', '#1d8a72', '#b4ffe0'],
  yellow: ['#ffc83d', '#c77f1c', '#fff0ae'],
  cyan: ['#4db8e8', '#2a6ea8', '#c4f0ff'],
  cream: [CREAM, '#b9aab6', '#ffffff'],
  orange: ['#ff8a2b', '#b8481f', '#ffd29a'],
};

/* A paint in the shade: not less of it, which is mud, but further round to the
 * violet everything here is shaded with. */
export const under = (hex) => {
  const c = new THREE.Color(hex).convertLinearToSRGB();
  const k = 0.42 * Math.min(1, 0.1 + (c.r * 0.3 + c.g * 0.59 + c.b * 0.11) * 2);
  const to = [0.42, 0.16, 0.4];
  const f = (v, t) => Math.round(255 * (v * (1 - k) + t * k));
  return `rgb(${f(c.r, to[0])},${f(c.g, to[1])},${f(c.b, to[2])})`;
};

export const luma = (hex) => {
  const c = new THREE.Color(hex).convertLinearToSRGB();
  return c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
};

/* The two colours a livery's cockpit is drawn in: the brighter of its own for
 * what should be seen, and the other beside it. */
export function coloursOf(L) {
  const [a, b] = luma(L.body) > 0.3 ? [L.body, L.accent] : [L.accent, L.body];
  const other = Math.abs(luma(a) - luma(b)) > 0.18 ? b : (luma(a) > 0.5 ? 0x231d2b : 0xf6efe0);
  return { a, b: other };
}

export const rr = (x0, y0, x1, y1, r) => (g) => g.roundRect(x0, y0, x1 - x0, y1 - y0, r);
export const disc = (x, y, r) => (g) => g.arc(x, y, r, 0, Math.PI * 2);

/* Whatever `draw` does, only inside a shape. */
export function within(P, path, draw) {
  for (const g of [P.c, P.m]) {
    g.save();
    P.path(g, path, true);
    g.clip();
  }
  draw();
  P.c.restore();
  P.m.restore();
}

/* A pen's stroke: thick in the middle and nothing at its ends. */
export function stroke(P, A, w, colour = INK, fat = 0.6) {
  const l = [];
  const r = [];
  const n = A.length - 1;
  A.forEach((p, i) => {
    const q = A[Math.min(n, i + 1)];
    const o = A[Math.max(0, i - 1)];
    const d = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1;
    const k = (w / 2) * Math.sin(Math.PI * (0.04 + (0.92 * i) / n)) ** fat;
    l.push([p[0] - ((q[1] - o[1]) / d) * k, p[1] + ((q[0] - o[0]) / d) * k]);
    r.unshift([p[0] + ((q[1] - o[1]) / d) * k, p[1] - ((q[0] - o[0]) / d) * k]);
  });
  P.fill([...l, ...r], colour, null);
}
export const bend = (x0, y0, x1, y1, by, n = 14) => {
  const A = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const k = 4 * t * (1 - t) * by;
    const d = Math.hypot(x1 - x0, y1 - y0) || 1;
    A.push([x0 + (x1 - x0) * t - ((y1 - y0) / d) * k, y0 + (y1 - y0) * t + ((x1 - x0) / d) * k]);
  }
  return A;
};

/* A panel with a line round it that sits heavier under it, a shade along its
 * foot, a light edge along its head and a glint in the corner. */
export function panel(P, x0, y0, x1, y1, r, [col, lo, hi], w, kind = 'matte', slant = 0.18) {
  P.fill(rr(x0 - w, y0 - w * 2.1, x1 + w * 1.5, y1 + w, r + w), INK, 'matte');
  P.fill(rr(x0, y0, x1, y1, r), col, kind);
  within(P, rr(x0, y0, x1, y1, r), () => {
    const h = y1 - y0;
    P.fill([[x0, y0], [x1, y0], [x1, y0 + h * (0.24 + slant)], [x0, y0 + h * 0.2]], lo, null);
    P.line([[x0 + r * 0.8, y1 - w * 0.9], [x1 - r * 1.4, y1 - w * 0.9]], w, hi, null);
    P.line([[x0 + w * 0.9, y0 + h * 0.3], [x0 + w * 0.9, y1 - r * 0.9]], w * 0.8, hi, null);
  });
}

/* A round button: its bezel, its colour, a crescent of shade, one of light. */
export function button(P, x, y, r, name) {
  const [c, lo, hi] = INKS[name];
  P.fill(disc(x + r * 0.08, y - r * 0.16, r * 1.46), INK, 'matte');
  P.ring(x, y, r * 1.24, r * 0.14, EDGE, null);
  P.fill(disc(x, y, r * 1.06), INK, null);
  P.fill(disc(x, y, r * 0.96), lo, 'paint');
  within(P, disc(x, y, r * 0.96), () => {
    P.fill(disc(x - r * 0.12, y + r * 0.26, r * 0.94), c, null);
    P.fill(disc(x - r * 0.32, y + r * 0.42, r * 0.28), hi, null);
  });
}

export function dial(P, x, y, r, name, at) {
  const [c] = INKS[name];
  P.fill(disc(x + r * 0.06, y - r * 0.14, r * 1.32), INK, 'matte');
  for (let i = -3; i <= 3; i += 1) {
    const a = Math.PI / 2 + i * 0.62;
    P.line([[x + Math.cos(a) * r * 1.4, y + Math.sin(a) * r * 1.4], [x + Math.cos(a) * r * 1.62, y + Math.sin(a) * r * 1.62]], r * 0.13, i === 3 ? INKS.red[0] : CREAM, null);
  }
  P.fill(disc(x, y, r * 1.02), LOW, 'paint');
  within(P, disc(x, y, r * 1.02), () => P.fill(disc(x - r * 0.16, y + r * 0.24, r), BASE, null));
  P.ring(x, y, r * 0.7, r * 0.1, INK, null);
  const a = Math.PI / 2 + at;
  P.line([[x, y], [x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86]], r * 0.34, INK, null);
  P.line([[x, y], [x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82]], r * 0.18, c, null);
  P.fill(disc(x - r * 0.4, y + r * 0.46, r * 0.12), GLINT, null);
}

export function bolt(P, x, y, r) {
  P.fill(disc(x + r * 0.15, y - r * 0.3, r * 1.4), INK, 'matte');
  P.fill(disc(x, y, r), '#8f879c', 'paint');
  P.line([[x - r * 0.5, y - r * 0.4], [x + r * 0.5, y + r * 0.4]], r * 0.35, INK, null);
}

/* A row of stitches either side of a seam. */
export function seam(P, A, w, thread) {
  stroke(P, A, w, INK, 0.25);
  const g = P.c;
  g.save();
  g.setLineDash([w * 3.4, w * 2.4]);
  for (const s of [1.7, -1.7]) {
    P.line(A.map(([x, y]) => [x, y + s * w]), w * 0.62, thread, null);
  }
  g.restore();
}

/* A hexagon to bolt a badge on. */
export const hex = (x, y, r, k = 1) => [0, 1, 2, 3, 4, 5].map((i) => [x + Math.cos((i * Math.PI) / 3) * r * k, y + Math.sin((i * Math.PI) / 3) * r]);

/*
 * Shapes with a sheet on them. `art` is its parts, { x, y, w, h, u0, v0, u1,
 * v1 } by name with `flat` the row of plain paints, and `plain` the names of
 * those. A corner is [x, y, z, u, v] on a part, or [x, y, z] in a paint.
 */
export class Sheet extends Skin {
  /* `coarse` for Low: a round thing has two thirds of the sides. */
  constructor(art, plain, coarse = false) {
    super();
    this.art = art;
    this.plain = plain;
    this.round = coarse ? 0.65 : 1;
  }

  paint(view, p) {
    if (this.art[view]) {
      return this.lay(view, p[3], p[4]);
    }
    const V = this.art.flat;
    return [V.x + (V.w * (max(0, this.plain.indexOf(view)) + 0.5)) / this.plain.length, 1 - (V.y + V.h * 0.5)];
  }

  /* a place on a part, kept a hair off its edge: its neighbour is there */
  lay(view, a, b) {
    const V = this.art[view];
    const e = 0.0012;
    return [
      max(V.x + e, min(V.x + V.w - e, V.x + (V.w * (a - V.u0)) / (V.u1 - V.u0))),
      1 - max(V.y + e, min(V.y + V.h - e, V.y + V.h * (1 - (b - V.v0) / (V.v1 - V.v0)))),
    ];
  }

  /*
   * A rounded thing along a path. `path` is [x, y, z, a, b], a and b half as
   * thick as it is toward `up` and across; how far round it is runs along v,
   * from `up`, `turn` turns what is drawn round it, and how far along runs
   * along u from u0 to u1 by its length. `flip` for one that is the other
   * hand of another. `square` over 2 is squarer than round.
   */
  sweep(view, path, up, {
    seg = 10, u0 = 0, u1 = 1, v = 1, turn = 0, flip = false, square = 2,
  } = {}) {
    const n = path.length;
    seg = max(6, Math.round(seg * this.round));
    const T = new THREE.Vector3();
    const N = new THREE.Vector3();
    const C = new THREE.Vector3();
    const long = [0];
    for (let i = 1; i < n; i += 1) {
      long.push(long[i - 1] + hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2]));
    }
    const G = path.map((p, i) => {
      const q = path[min(n - 1, i + 1)];
      const o = path[max(0, i - 1)];
      T.set(q[0] - o[0], q[1] - o[1], q[2] - o[2]).normalize();
      N.set(...(typeof up === 'function' ? up(i) : up));
      N.addScaledVector(T, -N.dot(T)).normalize();
      C.crossVectors(T, N);
      const row = [];
      for (let k = 0; k <= seg; k += 1) {
        const w = (k / seg) * PI * 2;
        const c = cos(w);
        const s = sin(w);
        const m = square === 2 ? 1 : 1 / (abs(c) ** square + abs(s) ** square) ** (1 / square);
        const a = c * m * p[3];
        const b = s * m * p[4];
        let r = k / seg + turn;
        r = flip ? 1 - r : r;
        row.push([
          p[0] + N.x * a + C.x * b, p[1] + N.y * a + C.y * b, p[2] + N.z * a + C.z * b,
          u0 + (u1 - u0) * (long[i] / long[n - 1]), r * v,
        ]);
      }
      return row;
    });
    this.sheet(view, G);
  }

  /* A flat thing with a round edge, `P` its outline [y, z] seen along x with
   * its face toward -x: the face, the edge taken off it, its side. `on` says
   * where a point of the face lies on the sheet. */
  plate(view, outline, front, back, bevel, on, side = 'ink') {
    /* (whichever way round it was given) */
    const turn = outline.reduce((m, p, i) => {
      const q = outline[(i + 1) % outline.length];
      return m + p[0] * q[1] - p[1] * q[0];
    }, 0);
    const P = turn < 0 ? outline : [...outline].reverse();
    let cy = 0;
    let cz = 0;
    for (const p of P) {
      cy += p[0] / P.length;
      cz += p[1] / P.length;
    }
    const at = (p, x, k) => {
      const y = cy + (p[0] - cy) * k;
      const z = cz + (p[1] - cz) * k;
      return [x, y, z, ...on(y, z)];
    };
    const most = P.reduce((m, p) => max(m, hypot(p[0] - cy, p[1] - cz)), 0);
    const k = 1 - bevel / most;
    for (let i = 0; i < P.length; i += 1) {
      const a = P[i];
      const b = P[(i + 1) % P.length];
      this.tri(view, at([cy, cz], front, 1), at(a, front, k), at(b, front, k));
      this.quad(view, at(a, front, k), at(a, front + bevel, 1), at(b, front + bevel, 1), at(b, front, k));
      this.quad(side, at(a, front + bevel, 1), at(a, back, 1), at(b, back, 1), at(b, front + bevel, 1));
    }
  }
}


/* A smooth path through a few points, `per` steps between two. */
export function through(P, per = 4) {
  const out = [];
  const at = (i) => P[max(0, min(P.length - 1, i))];
  for (let i = 0; i + 1 < P.length; i += 1) {
    for (let q = 0; q < per; q += 1) {
      const t = q / per;
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      out.push(b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)));
    }
  }
  out.push([...P[P.length - 1]]);
  return out;
}

/* A ring of points, [y, z], round a middle. */
export const round = (y, z, r, n = 14) => Array.from({ length: n }, (_, i) => [y + cos((i / n) * PI * 2) * r, z + sin((i / n) * PI * 2) * r]);
/* and a square one with its corners off */
export function square(y0, z0, y1, z1, r, n = 3) {
  const out = [];
  for (const [y, z, a] of [[y1 - r, z1 - r, 0], [y1 - r, z0 + r, 3], [y0 + r, z0 + r, 2], [y0 + r, z1 - r, 1]]) {
    for (let i = 0; i <= n; i += 1) {
      const t = (a + 1 - i / n) * (PI / 2);
      out.push([y + cos(t) * r, z + sin(t) * r]);
    }
  }
  return out;
}
