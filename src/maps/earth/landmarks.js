/*
 * landmarks.js: the things everybody knows by their outline, which a map
 * knows only as a footprint and a height: the pyramids, the iron towers,
 * the great bridges, a statue or two. Each is where it really is, as big as
 * it really is, and built here from beams and courses, so a gap between two
 * is a gap to fly through.
 *
 * Everything is put down in pieces, each owned by the square its middle is
 * in (./make.js), and drawn with less said from further off (`level`).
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

import { boxesOf, earsOf } from './plan.js';

const RAD = Math.PI / 180;

/* [latitude, longitude, what, how: sizes in metres, `deg` clockwise from
 * north, `clear` how far round it the map's own building gives way]. */
export const LANDMARKS = [
  [29.9792, 31.1342, 'pyramid', { side: 230, h: 139, m: 'ewSandWall' }],
  [29.976, 31.1308, 'pyramid', { side: 215, h: 136, m: 'ewSandWall', cap: 'ewIvory' }],
  [29.9725, 31.1281, 'pyramid', { side: 103, h: 62, m: 'ewSandWall' }],
  [29.8088, 31.2061, 'pyramid', { side: 220, h: 105, m: 'ewClay' }],
  [29.7903, 31.2094, 'pyramid', { side: 188, h: 105, m: 'ewSandWall', bent: 0.62 }],
  [29.8713, 31.2165, 'pyramid', { side: 115, h: 62, m: 'ewSandWall', steps: 6 }],
  [29.3882, 31.157, 'pyramid', { side: 144, h: 65, m: 'ewSandWall', steps: 3 }],
  [16.9384, 33.7492, 'pyramid', { side: 28, h: 30, m: 'ewMud', steep: 1 }],
  [19.6925, -98.8438, 'pyramid', { side: 222, h: 65, m: 'ewStone', steps: 5, deg: 15 }],
  [19.6996, -98.844, 'pyramid', { side: 145, h: 43, m: 'ewStone', steps: 5, deg: 15 }],
  [20.6829, -88.5687, 'pyramid', { side: 55, h: 24, m: 'ewStone', steps: 9, deg: 22, house: 13 }],
  [17.2222, -89.6237, 'pyramid', { side: 34, h: 38, m: 'ewStone', steps: 9, house: 9 }],
  [48.861, 2.3358, 'pyramid', { side: 35, h: 21, m: 'ewShine', deg: 27, glass: true }],
  [36.0955, -115.1761, 'pyramid', { side: 170, h: 107, m: 'ewDark', glass: true }],
  [35.1557, -90.0519, 'pyramid', { side: 180, h: 98, m: 'ewShine', glass: true }],
  [41.8764, 12.4809, 'pyramid', { side: 29, h: 36, m: 'ewIvory', deg: 35 }],
  [48.8583, 2.2945, 'iron', { base: 125, h: 330, m: 'ewBrown', deg: 45 }],
  [35.6586, 139.7454, 'iron', { base: 92, h: 333, m: 'ewOrange', m2: 'ewWhite', deg: 10 }],
  [36.1125, -115.1722, 'iron', { base: 62, h: 165, m: 'ewBrown', deg: 0 }],
  [37.8199, -122.4786, 'hung', { to: [[37.8256, -122.4793], [37.8142, -122.4777]], h: 227, deck: 70, wide: 27, side: 343, m: 'ewClay', road: 'ewAsphalt' }],
  [40.7061, -73.9969, 'hung', { to: [[40.7077, -73.9991], [40.7045, -73.9947]], h: 84, deck: 41, wide: 26, side: 284, m: 'ewBuff', road: 'ewAsphalt', stone: true }],
  [38.69, -9.1772, 'hung', { to: [[38.6943, -9.1768], [38.6853, -9.1775]], h: 190, deck: 70, wide: 24, side: 480, m: 'ewClay', road: 'ewAsphalt' }],
  [41.0455, 29.0342, 'hung', { to: [[41.0475, 29.0285], [41.0437, 29.0405]], h: 165, deck: 64, wide: 33, side: 240, m: 'ewGrey', road: 'ewAsphalt' }],
  [34.6162, 135.0217, 'hung', { to: [[34.6251, 135.0267], [34.6077, 135.0166]], h: 297, deck: 71, wide: 35, side: 900, m: 'ewMint', road: 'ewAsphalt' }],
  [51.4631, -2.6279, 'hung', { to: [[51.455, -2.6284], [51.4548, -2.6272]], h: 100, deck: 74, wide: 10, side: 60, m: 'ewStone', road: 'ewAsphalt', stone: true }],
  [-33.8523, 151.2108, 'arch', { to: [[-33.8543, 151.2095], [-33.8502, 151.2121]], top: 134, deck: 52, wide: 49, m: 'ewSlate', road: 'ewAsphalt' }],
  [54.9681, -1.606, 'arch', { to: [[54.9688, -1.6066], [54.9674, -1.6054]], top: 59, deck: 26, wide: 17, m: 'ewGreen', road: 'ewAsphalt' }],
  [40.6892, -74.0445, 'liberty', { deg: 150 }],
  [-22.9519, -43.2105, 'redeemer', { deg: 65 }],
  [51.1789, -1.8262, 'stones', {}],
  [-33.8568, 151.2153, 'sails', { deg: 8 }],
  [-27.1258, -109.2769, 'moai', { deg: 310, n: 15 }],
  [27.175, 78.0421, 'taj', {}],
  [41.89021, 12.49223, 'arena', { deg: 23 }],
];

/* What puts a piece down, if its middle is in the square, and makes it
 * solid if anybody is counting. Points are of the plan, y north, heights
 * from the start. */
export class Mason {
  constructor(S, I, inside, level) {
    Object.assign(this, { S, I, inside, level });
  }

  mine(...ps) {
    return this.inside(ps.reduce((t, p) => t + p[0], 0) / ps.length, ps.reduce((t, p) => t + p[1], 0) / ps.length);
  }

  /* A quad through four [x, y, height]. */
  quad(m, a, b, c, d) {
    if (this.mine(a, b, c, d)) {
      const V = (p) => [p[0], p[2], -p[1]];
      this.S.quad(m, V(a), V(b), V(c), V(d));
    }
  }

  solid(x0, y0, h0, x1, y1, h1, kind = 'wall') {
    if (this.I && this.mine([x0, y0], [x1, y1])) {
      this.I.hidden(Math.min(x0, x1), h0, -Math.max(y0, y1), Math.max(x0, x1), h1, -Math.min(y0, y1), kind, 'landmark');
    }
  }

  /* A beam, square in section, from a to b. */
  beam(m, a, b, r, { solid = true, flat = 1, draw = true } = {}) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const l = Math.hypot(...d);
    if (l < 1e-6) {
      return;
    }
    const w = d.map((v) => v / l);
    const level = Math.hypot(w[0], w[1]);
    /* one side level, the other square to it */
    const u = level > 1e-3 ? [-w[1] / level, w[0] / level, 0] : [1, 0, 0];
    const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
    const at = (p, s, t) => p.map((q, k) => q + u[k] * s * r + v[k] * t * r * flat);
    const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    if (draw && this.mine(a, b)) {
      const V = (p) => [p[0], p[2], -p[1]];
      ring.forEach(([s, t], k) => {
        const [s2, t2] = ring[(k + 1) % 4];
        this.S.quad(m, V(at(a, s, t)), V(at(b, s, t)), V(at(b, s2, t2)), V(at(a, s2, t2)));
      });
    }
    if (solid && this.I && this.mine(a, b)) {
      this.I.P.cap('ewIron', [a[0], a[2], -a[1]], [b[0], b[2], -b[1]], r * 1.05, { draw: false, kind: 'pole', name: 'beam' });
    }
  }

  /* Walls up a ring from h0 to h1, in pieces, and its top if asked. */
  prism(m, ring, h0, h1, { top = '', solid = 1.5, into = null, cut = 30 } = {}) {
    const up = into || ring;
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      const c = up[i];
      const d = up[(i + 1) % ring.length];
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (cut * 2 ** this.level)));
      const mid = (p, q, k, h) => [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n, h];
      for (let k = 0; k < n; k += 1) {
        this.quad(m, mid(a, b, k, h0), mid(a, b, k + 1, h0), mid(c, d, k + 1, h1), mid(c, d, k, h1));
      }
    });
    if (top) {
      for (const [a, b, c] of earsOf(up)) {
        if (this.mine(a, b, c)) {
          const V = (p) => [p[0], h1, -p[1]];
          this.S.tri(top, V(a), V(b), V(c));
        }
      }
    }
    if (solid && this.I) {
      for (const [x0, y0, x1, y1] of boxesOf(ring, [], solid)) {
        /* cut to the squares they are in, or a long one is nobody's */
        const n = Math.max(1, Math.ceil((x1 - x0) / 30));
        const k = Math.max(1, Math.ceil((y1 - y0) / 30));
        for (let i = 0; i < n * k; i += 1) {
          const [p, q] = [i % n, Math.floor(i / n)];
          this.solid(x0 + ((x1 - x0) * p) / n, y0 + ((y1 - y0) * q) / k, h0, x0 + ((x1 - x0) * (p + 1)) / n, y0 + ((y1 - y0) * (q + 1)) / k, h1);
        }
      }
    }
  }
}

/* A frame on the ground: along and across to the plan. */
const frame = (c, deg) => {
  const [s, k] = [Math.sin(deg * RAD), Math.cos(deg * RAD)];
  return (a, b) => [c[0] + a * k + b * s, c[1] - a * s + b * k];
};
const square = (F, r, r2 = r) => [F(-r, -r2), F(r, -r2), F(r, r2), F(-r, r2)];
const round = (F, a, b, r, n) => Array.from({ length: n }, (_, i) => F(a + Math.cos((i / n) * 6.28319) * r, b + Math.sin((i / n) * 6.28319) * r));

const BUILD = {
  pyramid(M, F, g, o) {
    const half = o.side / 2;
    const base = g - 6;
    if (o.glass) {
      const n = Math.max(2, Math.round(o.h / 14));
      for (let k = 0; k < n; k += 1) {
        const [a, b] = [half * (1 - k / n), half * (1 - (k + 1) / n)];
        M.prism(k % 2 && M.level < 2 ? 'ewGlass' : o.m, square(F, a), k ? g + (o.h * k) / n : base, g + (o.h * (k + 1)) / n, { into: square(F, Math.max(0.05, b)), solid: 3 });
      }
      return;
    }
    /* courses: true steps where it has them, and rough ones where the
     * casing is gone */
    const n = o.steps ?? Math.max(6, Math.round(o.h / 5));
    const at = (k) => {
      const t = k / n;
      if (o.bent) {
        return half * (t < 0.47 ? 1 - t * 0.78 : (1 - 0.47 * 0.78) * (1 - (t - 0.47) / 0.53));
      }
      return half * (1 - t * (o.steps ? 0.88 : 1));
    };
    for (let k = 0; k < n; k += 1) {
      const [r, q] = [at(k), Math.max(0.3, at(k + 1))];
      const [h0, h1] = [k ? g + (o.h * k) / n : base, g + (o.h * (k + 1)) / n];
      const m = o.cap && k / n > 0.78 ? o.cap : o.m;
      const lean = o.steps ? r - (r - q) * 0.45 : r - (r - q) * 0.2;
      M.prism(m, square(F, r), h0, h1, { into: square(F, lean), solid: Math.max(1.5, o.side / 60), cut: 45 });
      const [P, Q] = [square(F, lean), square(F, q)];
      P.forEach((p, i) => {
        const j = (i + 1) % 4;
        const c = Math.max(1, Math.ceil((lean * 2) / (45 * 2 ** M.level)));
        const mid = (a, b, t) => [a[0] + ((b[0] - a[0]) * t) / c, a[1] + ((b[1] - a[1]) * t) / c, h1];
        for (let t = 0; t < c; t += 1) {
          M.quad(m, mid(p, P[j], t), mid(p, P[j], t + 1), mid(Q[i], Q[j], t + 1), mid(Q[i], Q[j], t));
        }
      });
    }
    const top = at(n);
    if (o.steps) {
      M.prism(o.m, square(F, Math.max(0.3, top)), g + o.h - 0.2, g + o.h, { top: o.m, solid: 0 });
    }
    if (o.house) {
      const r = Math.min(top * 0.9, o.house / 2);
      M.prism(o.m, square(F, r), g + o.h, g + o.h + 5.5, { top: o.m, solid: 1 });
      M.prism('ewShade', [F(-1.4, -r - 0.1), F(1.4, -r - 0.1), F(1.4, -r + 0.1), F(-1.4, -r + 0.1)], g + o.h, g + o.h + 3.2, { solid: 0 });
      /* the stair up each side */
      for (let s = 0; s < 4; s += 1) {
        const G = (a, b) => F(...[[a, b], [-b, a], [-a, -b], [b, -a]][s]);
        const p = [G(-3.5, -half - 3), G(3.5, -half - 3), G(3.5, -top), G(-3.5, -top)];
        M.quad('ewIvory', [...p[0], g], [...p[1], g], [...p[2], g + o.h + 0.3], [...p[3], g + o.h + 0.3]);
      }
    }
  },

  /* Four legs that lean in and meet, braced, with decks: fly between them. */
  iron(M, F, g, o) {
    const half = o.base / 2;
    const n = [14, 9, 6, 4][M.level];
    const r = (t) => half * Math.max(0.018, 0.985 * (1 - t) ** 2.5 + 0.045 * (1 - t));
    const leg = (t) => Math.max(0.5, half * 0.21 * (1 - t) ** 1.25);
    const rough = M.level > 1;
    for (let k = 0; k < n; k += 1) {
      const [t0, t1] = [(k / n) ** 1.25, ((k + 1) / n) ** 1.25];
      const [h0, h1] = [g + o.h * 0.93 * t0 - (k ? 0 : 3), g + o.h * 0.93 * t1];
      const m = o.m2 && Math.floor(k / 2) % 2 ? o.m2 : o.m;
      const [c0, c1, w0, w1] = [r(t0), r(t1), leg(t0), leg(t1)];
      const one = t0 > 0.42;
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const P = (c, w, i, j, h) => [...F(sx * (c - w * (1 - i)), sy * (c - w * (1 - j))), h];
        if (one || rough) {
          M.beam(m, [...F(sx * c0, sy * c0), h0], [...F(sx * c1, sy * c1), h1], rough ? Math.max(1.4, w0 * 0.5) : Math.max(0.35, w0 * 0.14));
          continue;
        }
        const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
        corners.forEach(([i, j], q) => {
          const [i2, j2] = corners[(q + 1) % 4];
          M.beam(m, P(c0, w0, i, j, h0), P(c1, w1, i, j, h1), Math.max(0.35, w0 * 0.075));
          /* braced both ways across each face */
          M.beam(m, P(c0, w0, i, j, h0), P(c1, w1, i2, j2, h1), Math.max(0.2, w0 * 0.035));
          M.beam(m, P(c0, w0, i2, j2, h0), P(c1, w1, i, j, h1), Math.max(0.2, w0 * 0.035));
        });
      }
      if (one && !rough) {
        const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
        c.forEach(([a, b], q) => {
          const [a2, b2] = c[(q + 1) % 4];
          M.beam(m, [...F(a * c0, b * c0), h0], [...F(a2 * c1, b2 * c1), h1], Math.max(0.2, c0 * 0.05));
          M.beam(m, [...F(a2 * c0, b2 * c0), h0], [...F(a * c1, b * c1), h1], Math.max(0.2, c0 * 0.05));
          M.beam(m, [...F(a * c1, b * c1), h1], [...F(a2 * c1, b2 * c1), h1], 0.25);
        });
      }
    }
    /* the decks: a ring round the hole at the first two, whole at the top */
    for (const [at, over, tall, hole] of [[0.173, 1.14, 5, 0.5], [0.35, 1.2, 4, 0.45], [0.84, 2.1, 5, 0]]) {
      const c = r(at) * over + leg(at) * (hole ? 0.2 : 1.4);
      const h = g + o.h * at * 0.93 + (at > 0.8 ? o.h * 0.04 : 0);
      const [P, Q] = [square(F, c), square(F, c * hole)];
      M.prism(o.m2 || o.m, P, h, h + tall, { solid: 0, cut: 20 });
      if (!hole) {
        M.prism(o.m, P, h, h + tall, { top: o.m, solid: 1 });
        continue;
      }
      M.prism(o.m, [...Q].reverse(), h, h + tall, { solid: 0, cut: 20 });
      P.forEach((p, i) => {
        const j = (i + 1) % 4;
        const c2 = Math.max(1, Math.ceil((c * 2) / 25));
        for (let t = 0; t < c2; t += 1) {
          const L = (a, b, k, y) => [a[0] + ((b[0] - a[0]) * k) / c2, a[1] + ((b[1] - a[1]) * k) / c2, y];
          M.quad(o.m, L(p, P[j], t, h + tall), L(p, P[j], t + 1, h + tall), L(Q[i], Q[j], t + 1, h + tall), L(Q[i], Q[j], t, h + tall));
          M.quad('ewShade', L(p, P[j], t + 1, h), L(p, P[j], t, h), L(Q[i], Q[j], t, h), L(Q[i], Q[j], t + 1, h));
          if (M.I && M.level === 0) {
            const ring = [L(p, P[j], t, 0), L(p, P[j], t + 1, 0), L(Q[i], Q[j], t + 1, 0), L(Q[i], Q[j], t, 0)];
            for (const [x0, y0, x1, y1] of boxesOf(ring.map((v) => [v[0], v[1]]), [], 1.2)) {
              M.solid(x0, y0, h, x1, y1, h + tall);
            }
          }
        }
      });
    }
    if (o.base > 100 && M.level < 2) {
      /* the arches under the first deck */
      for (let s = 0; s < 4; s += 1) {
        const G = (a, b) => F(...[[a, b], [-b, a], [-a, -b], [b, -a]][s]);
        const arc = (k) => {
          const a = Math.PI * (k / 12);
          return [...G(Math.cos(a) * half * 0.6, -half * 0.8 + Math.sin(a) * half * 0.13), g + 10 + Math.sin(a) * o.h * 0.105];
        };
        for (let k = 0; k < 12; k += 1) {
          M.beam(o.m, arc(k), arc(k + 1), 0.7);
        }
      }
    }
    M.beam(o.m2 || o.m, [...F(0, 0), g + o.h * 0.9], [...F(0, 0), g + o.h], o.h * 0.0028);
  },

  hung(M, F, g, o, W) {
    const [A, B] = o.to.map((p) => W.plan(...p));
    const l = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const d = [(B[0] - A[0]) / l, (B[1] - A[1]) / l];
    const P = (s, t, h) => [A[0] + d[0] * s - d[1] * t, A[1] + d[1] * s + d[0] * t, h];
    const sea = -W.sea;
    const deck = sea + o.deck;
    const top = sea + o.h;
    const w = o.wide / 2;
    const step = [15, 30, 60, 120][M.level];
    for (let s = -o.side; s < l + o.side - 1; s += step) {
      const e = Math.min(l + o.side, s + step);
      M.quad(o.road, P(s, -w, deck), P(e, -w, deck), P(e, w, deck), P(s, w, deck));
      M.quad('ewShade', P(s, w, deck - 2), P(e, w, deck - 2), P(e, -w, deck - 2), P(s, -w, deck - 2));
      for (const t of [-1, 1]) {
        const [p, q] = t < 0 ? [s, e] : [e, s];
        M.quad(o.m, P(p, t * w, deck - 2), P(q, t * w, deck - 2), P(q, t * w, deck + 1.1), P(p, t * w, deck + 1.1));
        M.quad(o.m, P(q, t * (w - 0.3), deck), P(p, t * (w - 0.3), deck), P(p, t * (w - 0.3), deck + 1.1), P(q, t * (w - 0.3), deck + 1.1));
      }
      if (M.level === 0) {
        const ring = [P(s, -w, 0), P(e, -w, 0), P(e, w, 0), P(s, w, 0)].map((p) => [p[0], p[1]]);
        for (const [x0, y0, x1, y1] of boxesOf(ring, [], 2)) {
          M.solid(x0, y0, deck - 2, x1, y1, deck);
        }
      }
    }
    /* the main cables, and a hanger every so often */
    const cable = (s) => {
      if (s < 0) {
        return top + (deck + 2 - top) * Math.min(1, -s / o.side) ** 0.9;
      }
      if (s > l) {
        return cable(l - s);
      }
      return deck + 4 + (top - deck - 4) * (2 * (s / l) - 1) ** 2;
    };
    const hang = [15, 30, 60, 120][M.level];
    for (const t of [-1, 1]) {
      for (let s = -o.side; s < l + o.side - 1; s += hang) {
        const e = Math.min(l + o.side, s + hang);
        M.beam(o.m, P(s, t * w, cable(s)), P(e, t * w, cable(e)), M.level ? 0.7 : 0.45);
        if (M.level < 2 && cable(s) - deck > 3) {
          M.beam(o.m, P(s, t * w, deck), P(s, t * w, cable(s)), M.level ? 0.18 : 0.09);
        }
      }
      for (const s of [0, l]) {
        const foot = Math.min(sea - 4, W.world.ground(...P(s, 0, 0)) - 4);
        const n = 5;
        for (let k = 0; k < n; k += 1) {
          const [h0, h1] = [foot + ((top - foot) * k) / n, foot + ((top - foot) * (k + 1)) / n];
          const r = (o.stone ? 5 : 3.6) - k * 0.35;
          M.prism(o.m, [P(s - r, t * w - 2.4, 0), P(s + r, t * w - 2.4, 0), P(s + r, t * w + 2.4, 0), P(s - r, t * w + 2.4, 0)].map((p) => [p[0], p[1]]), h0, h1, { top: k === n - 1 ? o.m : '', solid: 1 });
        }
      }
    }
    for (const s of [0, l]) {
      for (const h of o.stone ? [top - 6, deck - 6] : [top - 5, top - (top - deck) * 0.3, top - (top - deck) * 0.62, deck - 5]) {
        M.beam(o.m, P(s, -w, h), P(s, w, h), o.stone ? 4 : 2.6);
      }
      if (o.stone) {
        M.beam(o.m, P(s, 0, deck), P(s, 0, top - 4), 2.4);
      }
    }
  },

  arch(M, F, g, o, W) {
    const [A, B] = o.to.map((p) => W.plan(...p));
    const l = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const d = [(B[0] - A[0]) / l, (B[1] - A[1]) / l];
    const P = (s, t, h) => [A[0] + d[0] * s - d[1] * t, A[1] + d[1] * s + d[0] * t, h];
    const sea = -W.sea;
    const deck = sea + o.deck;
    const w = o.wide / 2;
    const n = [28, 16, 10, 6][M.level];
    const low = (k) => sea + 8 + (o.top - 26 - 8) * (1 - (2 * (k / n) - 1) ** 2);
    const high = (k) => low(k) + 18 + 22 * Math.abs(2 * (k / n) - 1) ** 2;
    const r = M.level > 1 ? 2.2 : 1.1;
    for (const t of [-w, w]) {
      for (let k = 0; k < n; k += 1) {
        const [s, e] = [(l * k) / n, (l * (k + 1)) / n];
        M.beam(o.m, P(s, t, low(k)), P(e, t, low(k + 1)), r);
        M.beam(o.m, P(s, t, high(k)), P(e, t, high(k + 1)), r);
        if (M.level < 3) {
          M.beam(o.m, P(s, t, low(k)), P(s, t, high(k)), r * 0.55);
          M.beam(o.m, P(s, t, k < n / 2 ? high(k) : low(k)), P(e, t, k < n / 2 ? low(k + 1) : high(k + 1)), r * 0.45);
          if (Math.abs(low(k) - deck) > 3) {
            M.beam(o.m, P(s, t, Math.min(low(k), deck)), P(s, t, Math.max(low(k), deck)), r * 0.4);
          }
        }
        if (M.level < 2 && t < 0) {
          M.beam(o.m, P(s, -w, high(k)), P(s, w, high(k)), r * 0.45);
        }
      }
    }
    const side = l * 0.35;
    const step = [15, 30, 60, 120][M.level];
    for (let s = -side; s < l + side - 1; s += step) {
      const e = Math.min(l + side, s + step);
      M.quad(o.road, P(s, -w, deck), P(e, -w, deck), P(e, w, deck), P(s, w, deck));
      M.quad('ewShade', P(s, w, deck - 2.5), P(e, w, deck - 2.5), P(e, -w, deck - 2.5), P(s, -w, deck - 2.5));
      for (const t of [-1, 1]) {
        const [p, q] = t < 0 ? [s, e] : [e, s];
        M.quad(o.m, P(p, t * w, deck - 2.5), P(q, t * w, deck - 2.5), P(q, t * w, deck + 1.2), P(p, t * w, deck + 1.2));
        M.quad(o.m, P(q, t * (w - 0.3), deck), P(p, t * (w - 0.3), deck), P(p, t * (w - 0.3), deck + 1.2), P(q, t * (w - 0.3), deck + 1.2));
      }
      if (M.level === 0) {
        for (const [x0, y0, x1, y1] of boxesOf([P(s, -w, 0), P(e, -w, 0), P(e, w, 0), P(s, w, 0)].map((p) => [p[0], p[1]]), [], 3)) {
          M.solid(x0, y0, deck - 2.5, x1, y1, deck);
        }
      }
    }
    /* the stone towers at its feet */
    const hi = sea + o.top * 0.66;
    for (const s of [-6, l + 6]) {
      for (const t of [-w - 4, w + 4]) {
        const ring = [P(s - 7, t - 5, 0), P(s + 7, t - 5, 0), P(s + 7, t + 5, 0), P(s - 7, t + 5, 0)].map((p) => [p[0], p[1]]);
        M.prism('ewStone', ring, sea - 3, hi, { top: 'ewIvory', solid: 1.5 });
      }
    }
  },

  liberty(M, F, g, o) {
    /* the star fort, the pedestal, and herself */
    const star = Array.from({ length: 22 }, (_, i) => F(Math.cos((i / 22) * 6.28319) * (i % 2 ? 34 : 46), Math.sin((i / 22) * 6.28319) * (i % 2 ? 34 : 46)));
    M.prism('ewStone', star, g - 3, g + 9, { top: 'ewGrass', solid: 1.5 });
    M.prism('ewBuff', square(F, 14), g + 9, g + 20, { into: square(F, 11), top: 'ewStone', solid: 1 });
    M.prism('ewStone', square(F, 9.5), g + 20, g + 44, { into: square(F, 8), solid: 1 });
    M.prism('ewIvory', square(F, 9.4), g + 44, g + 47, { top: 'ewStone', solid: 1 });
    const m = 'ewSignGreen';
    let was = round(F, 0, 0, 5.6, 10);
    let h = g + 47;
    for (const [up, r, x] of [[10, 4.9, 0], [21, 4.1, 0.2], [28, 3.9, 0.3], [32, 3.2, 0.2], [33.5, 1.4, 0], [35, 2, 0.2], [38, 2.1, 0.3], [40, 1.2, 0.2]]) {
      const ring = round(F, x, 0, r, 10);
      M.prism(m, was, h, g + 47 + up, { into: ring, top: up === 40 ? m : '', solid: 1 });
      was = ring;
      h = g + 47 + up;
    }
    /* the seven rays */
    for (let k = -3; k <= 3; k += 1) {
      const a = k * 0.42;
      M.beam(m, [...F(Math.sin(a) * 1.9, -0.8), g + 86], [...F(Math.sin(a) * 5.4, -1.6), g + 88 + Math.cos(a) * 2.6], 0.22);
    }
    /* the arm, the torch, and the tablet in the other */
    M.beam(m, [...F(3, 0), g + 77.5], [...F(4.8, -0.6), g + 87], 1.15);
    M.beam(m, [...F(4.8, -0.6), g + 87], [...F(4.9, -0.8), g + 91], 0.8);
    M.prism('ewYellow', round(F, 4.9, -0.8, 1.3, 6), g + 91, g + 94.4, { into: round(F, 4.9, -0.8, 0.3, 6), solid: 1 });
    M.prism(m, [F(-6, -2.6), F(-3.4, -3.4), F(-3, -2.4), F(-5.6, -1.6)], g + 68, g + 76, { top: m, solid: 1 });
  },

  redeemer(M, F, g, o) {
    M.prism('ewDark', square(F, 4.4), g - 2, g + 8, { into: square(F, 3.7), top: 'ewStone', solid: 1 });
    const m = 'ewIvory';
    let was = round(F, 0, 0, 3, 10);
    let h = g + 8;
    for (const [up, r] of [[9, 2.3], [18, 2.1], [23.4, 2.4], [24.8, 1.1], [26, 1.35], [28.4, 1.4], [29.8, 0.6]]) {
      const ring = round(F, 0, 0, r, 10);
      M.prism(m, was, h, g + 8 + up, { into: ring, top: up > 29 ? m : '', solid: 1 });
      was = ring;
      h = g + 8 + up;
    }
    for (const s of [-1, 1]) {
      M.beam(m, [...F(s * 1.8, 0), g + 29.6], [...F(s * 11, 0), g + 29.9], 1.2);
      M.beam(m, [...F(s * 11, 0), g + 29.9], [...F(s * 14, 0), g + 29.9], 0.6);
      /* the sleeve hangs from the arm */
      M.prism(m, [F(s * 1.8, -0.7), F(s * 9.5, -0.6), F(s * 9.5, 0.6), F(s * 1.8, 0.7)], g + 26.6, g + 29.4, { solid: 1 });
    }
  },

  stones(M, F, g) {
    const stone = (a, r, w, d, h, y = 0) => {
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const at = (p, q) => F(c * (r + p) - s * q, s * (r + p) + c * q);
      M.prism('ewGrey', [at(-d, -w), at(d, -w), at(d, w), at(-d, w)], g + y - (y ? 0 : 0.6), g + y + h, { top: 'ewStone', solid: 0.5 });
    };
    for (let k = 0; k < 30; k += 1) {
      const a = (k / 30) * 6.28319;
      if (k % 7 !== 5) {
        stone(a, 15, 1.05, 0.55, 4.1);
        if (k % 7 !== 4 && k < 18) {
          stone(a + 0.1047, 15, 1.62, 0.5, 0.8, 4.1);
        }
      }
    }
    for (let k = 0; k < 5; k += 1) {
      const a = -0.9 + k * 1.05;
      stone(a - 0.2, 7.2, 1, 0.6, 6);
      stone(a + 0.2, 7.2, 1, 0.6, 6);
      stone(a, 7.2, 2.6, 0.65, 0.9, 6);
    }
  },

  sails(M, F, g, o) {
    M.prism('ewBlush', square(F, 58, 88), g - 6, g + 7, { top: 'ewBuff', solid: 4 });
    /* a shell: two leaves that lean together, each with a corner low at the
     * back, one on the ground beside, and one high in front */
    const sail = (x, y, s, w, face) => {
      const back = [0, -30 * s * face, 0];
      const tip = [0, 13 * s * face, 58 * s];
      const n = 6;
      for (const side of [-1, 1]) {
        const foot = [side * w * s, 6 * s * face, 0];
        const at = (i, j) => {
          const [u, v] = [i / n, j / n];
          const t = 1 - u - v;
          const swell = (t * u + u * v + v * t) * 26 * s;
          const p = [0, 1, 2].map((k) => back[k] * t + tip[k] * u + foot[k] * v);
          return [...F(x + p[0] + side * swell * 0.62, y + p[1] - face * swell * 0.25), g + 7 + p[2] + swell * 0.72];
        };
        const tri = (a, b, c) => {
          M.quad('ewWhite', a, b, c, c);
          M.quad('ewStone', c, b, a, a);
          if (M.I) {
            const mid = [0, 1, 2].map((k) => (a[k] + b[k] + c[k]) / 3);
            const h = Math.max(a[2], b[2], c[2]) - Math.min(a[2], b[2], c[2]);
            M.solid(mid[0] - 2.2, mid[1] - 2.2, mid[2] - h / 2, mid[0] + 2.2, mid[1] + 2.2, mid[2] + h / 2);
          }
        };
        for (let i = 0; i < n; i += 1) {
          for (let j = 0; i + j < n; j += 1) {
            tri(at(i, j), at(i + 1, j), at(i, j + 1));
            if (i + j + 1 < n) {
              tri(at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
            }
          }
        }
      }
    };
    for (const [x, k] of [[-26, 1], [24, 0.86]]) {
      sail(x, 52, k * 0.92, 25, 1);
      sail(x, 22, k, 25, 1);
      sail(x, -12, k * 0.78, 25, 1);
      sail(x, -36, k * 0.66, 25, -1);
    }
    sail(-46, -70, 0.36, 24, 1);
    sail(-46, -78, 0.3, 24, -1);
  },

  moai(M, F, g, o) {
    M.prism('ewShade', square(F, o.n * 2.2, 3.4), g - 1, g + 1.6, { top: 'ewShade', solid: 1.5 });
    for (let k = 0; k < o.n; k += 1) {
      const x = (k - (o.n - 1) / 2) * 4.1;
      const s = 0.85 + ((k * 7) % 5) * 0.09;
      const h = g + 1.6;
      const at = (w, d) => [F(x - w, -d), F(x + w, -d), F(x + w, d), F(x - w, d)];
      M.prism('ewOlive', at(1.35 * s, 0.9 * s), h, h + 3.6 * s, { into: at(1.15 * s, 0.7 * s), top: 'ewOlive', solid: 0.6 });
      M.prism('ewOlive', at(0.72 * s, 0.7 * s), h + 3.6 * s, h + 6.6 * s, { into: at(0.62 * s, 0.6 * s), top: 'ewOlive', solid: 0.6 });
      M.prism('ewOlive', [F(x - 0.16, -1.1 * s), F(x + 0.16, -1.1 * s), F(x + 0.2, -0.6 * s), F(x - 0.2, -0.6 * s)], h + 4.3 * s, h + 5.6 * s, { top: 'ewOlive', solid: 0 });
      M.prism('ewShade', at(0.74 * s, 0.72 * s), h + 5.6 * s, h + 5.85 * s, { solid: 0 });
    }
  },

  taj(M, F, g) {
    const w = 'ewWhite';
    M.prism(w, square(F, 47.5), g - 1, g + 6.7, { top: 'ewIvory', solid: 3 });
    const body = [F(-28, -18), F(-18, -28), F(18, -28), F(28, -18), F(28, 18), F(18, 28), F(-18, 28), F(-28, 18)];
    M.prism(w, body, g + 6.7, g + 30, { top: 'ewIvory', solid: 1.5 });
    for (let s = 0; s < 4; s += 1) {
      const G = (a, b) => F(...[[a, b], [-b, a], [-a, -b], [b, -a]][s]);
      M.prism(w, [G(-10, -29), G(10, -29), G(10, -27), G(-10, -27)], g + 6.7, g + 34, { top: w, solid: 1 });
      M.prism('ewShade', [G(-6, -29.2), G(6, -29.2), G(6, -28.9), G(-6, -28.9)], g + 6.8, g + 24, { solid: 0 });
      for (const [x, h] of [[-14.5, 8], [14.5, 8], [-14.5, 18.5], [14.5, 18.5]]) {
        M.prism('ewShade', [G(x - 2.4, -28.2), G(x + 2.4, -28.2), G(x + 2.4, -27.9), G(x - 2.4, -27.9)], g + h, g + h + 7.5, { solid: 0 });
      }
    }
    const dome = (x, y, y0, r, tall, neck) => {
      M.prism(w, round(F, x, y, r * 0.9, 14), y0, y0 + neck, { solid: Math.max(0.6, r / 8) });
      let was = round(F, x, y, r * 0.9, 14);
      let h = y0 + neck;
      for (const [t, k] of [[0.18, 1.02], [0.38, 1], [0.6, 0.8], [0.78, 0.5], [0.9, 0.24], [1, 0.05]]) {
        const ring = round(F, x, y, r * k, 14);
        M.prism(w, was, h, y0 + neck + tall * t, { into: ring, solid: Math.max(0.6, r / 8) });
        was = ring;
        h = y0 + neck + tall * t;
      }
      M.beam('ewYellow', [...F(x, y), h - 0.5], [...F(x, y), h + tall * 0.25], r * 0.03 + 0.05);
    };
    dome(0, 0, g + 30, 14.6, 24, 7);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      dome(a * 17, b * 17, g + 30, 4.4, 6.5, 4.5);
      for (const [h0, h1, r0, r1] of [[6.7, 20, 2.8, 2.6], [20, 33, 2.6, 2.4], [33, 42, 2.4, 2.2]]) {
        M.prism(w, round(F, a * 44, b * 44, r0, 10), g + h0, g + h1, { into: round(F, a * 44, b * 44, r1, 10), solid: 1 });
        M.prism(w, round(F, a * 44, b * 44, r1 + 1.1, 10), g + h1 - 0.8, g + h1, { top: 'ewIvory', solid: 1 });
      }
      dome(a * 44, b * 44, g + 42, 2.5, 4, 2);
    }
  },

  /*
   * The great amphitheatre: eighty bays round an oval, three rows of open
   * arches and a plain wall over them where the tall side still stands, two
   * rows where it has gone, and the steps down to the sand. Every arch is a
   * way in to the gallery behind it, and the bays on the long axis go right
   * through.
   */
  arena(M, F, g) {
    const N = 80;
    const [A, B] = [94, 78];
    const at = (i, inset) => [Math.cos((i / N) * 6.283185) * (A - inset), Math.sin((i / N) * 6.283185) * (B - inset)];
    const P = (i, inset) => F(...at(i, inset));
    const block = (i, j, near, far) => [P(i, near), P(j, near), P(j, far), P(i, far)];
    const w = 'ewBuff';
    const tiers = [0, 10.5, 22.4, 34, 48.5];
    const BACK = 18;
    const gate = (i) => i % 40 === 0 || i % 40 === 39;
    const shelf = (i, near, h) => {
      const r = block(i, i + 1, near, BACK);
      M.quad('ewIvory', ...r.map((p) => [...p, g + h]));
      M.quad('ewShade', ...[...r].reverse().map((p) => [...p, g + h - 0.7]));
      if (M.I) {
        for (const [x0, y0, x1, y1] of boxesOf(r, [], 1.8)) {
          M.solid(x0, y0, g + h - 0.7, x1, y1, g + h);
        }
      }
    };
    /* one bay of arches: a pier each end, and the wall over the way through */
    const bay = (i, near, h0, h1) => {
      const far = near + 2.4;
      const lean = 0.19;
      if (M.level > 1) {
        M.prism(w, block(i, i + 1, near, far), g + h0, g + h1, { solid: 0 });
        M.quad('ewShade', [...P(i + 0.2, near - 0.25), g + h0], [...P(i + 0.8, near - 0.25), g + h0], [...P(i + 0.8, near - 0.25), g + h0 + 7.4], [...P(i + 0.2, near - 0.25), g + h0 + 7.4]);
        return;
      }
      const low = h0 ? g + h0 : g - 3;
      const spring = g + h0 + 5.2;
      const crown = g + h0 + 7.6;
      M.prism(w, block(i - lean, i + lean, near, far), low, g + h1, { solid: 0.8 });
      const over = block(i + lean, i + 1 - lean, near, far);
      M.prism(w, over, crown, g + h1, { solid: 0.9 });
      M.quad('ewShade', ...[...over].reverse().map((p) => [...p, crown]));
      for (const [e, k] of [[i + lean, i + lean + 0.17], [i + 1 - lean, i + 1 - lean - 0.17]]) {
        /* the arch's shoulders, both faces and the slope between */
        const [p, q, r, s] = [P(e, near), P(k, near), P(e, far), P(k, far)];
        const face = [[...p, spring], [...q, crown], [...p, crown]];
        const back = [[...r, spring], [...s, crown], [...r, crown]];
        const [f, b] = e < k ? [face, back] : [face, back].map((t) => [t[1], t[0], t[2]]);
        M.quad(w, f[0], f[1], f[2], f[2]);
        M.quad(w, b[1], b[0], b[2], b[2]);
        M.quad('ewShade', b[0], b[1], f[1], f[0]);
      }
      /* the string course that ties the row together */
      M.prism('ewIvory', block(i, i + 1, near - 0.5, near), g + h1 - 0.9, g + h1, { top: 'ewIvory', solid: 0 });
    };
    for (let i = 0; i < N; i += 1) {
      /* the tall side is the north, and it breaks off in steps */
      const into = Math.min(i, 39 - i);
      const rows = i > 39 || into < 1 ? 0 : into < 2 ? 2 : into < 3 ? 3 : 4;
      const near = rows ? 0 : 9;
      for (let k = 0; k < Math.min(3, rows || 2); k += 1) {
        bay(i, near, tiers[k], tiers[k + 1]);
        shelf(i, near + 2.4, tiers[k + 1]);
      }
      if (rows === 4) {
        M.prism(w, block(i, i + 1, 0, 2.4), g + tiers[3], g + tiers[4], { top: 'ewIvory', solid: 0.9 });
        M.prism('ewIvory', block(i, i + 1, -0.7, 0), g + tiers[4] - 1.3, g + tiers[4], { top: 'ewIvory', solid: 0 });
        if (i % 2) {
          M.quad('ewShade', [...P(i + 0.36, -0.08), g + 39], [...P(i + 0.64, -0.08), g + 39], [...P(i + 0.64, -0.08), g + 42], [...P(i + 0.36, -0.08), g + 42]);
        }
      }
      if (gate(i)) {
        continue;
      }
      /* the steps: the back wall, then a tread and a riser at a time */
      const steps = [10, 6][M.level] || 3;
      const [top, foot, inner] = [rows > 2 ? 30 : 22.4, 4, 49];
      const deep = (inner - BACK) / steps;
      const back = [i + 1, i].map((e) => P(e, BACK));
      M.quad('ewSandWall', [...back[1], g - 2], [...back[0], g - 2], [...back[0], g + top], [...back[1], g + top]);
      for (let k = 0; k < steps; k += 1) {
        const h = top + ((foot - top) * k) / (steps - 1);
        const [n, f] = [BACK + deep * k, BACK + deep * (k + 1)];
        const next = k + 1 < steps ? top + ((foot - top) * (k + 1)) / (steps - 1) : -2;
        const r = block(i, i + 1, n, f);
        M.quad(k % 2 ? 'ewStone' : 'ewIvory', ...r.map((p) => [...p, g + h]));
        M.quad('ewSandWall', [...P(i + 1, f), g + next], [...P(i, f), g + next], [...P(i, f), g + h], [...P(i + 1, f), g + h]);
        /* where a gate cuts through, the steps show their side */
        for (const [e, open] of [[i, gate((i + N - 1) % N)], [i + 1, gate((i + 1) % N)]]) {
          if (open) {
            const side = [[...P(e, n), g - 2], [...P(e, f), g - 2], [...P(e, f), g + h], [...P(e, n), g + h]];
            M.quad('ewSandWall', ...(e === i ? side : side.reverse()));
          }
        }
        if (M.I) {
          for (const [x0, y0, x1, y1] of boxesOf(r, [], 1.6)) {
            M.solid(x0, y0, g - 2, x1, y1, g + h);
          }
        }
      }
    }
    const sand = Array.from({ length: 40 }, (_, i) => P(i * 2, 49));
    M.prism('ewSand', sand, g - 2, g + 0.3, { top: 'ewSand', solid: 6 });
  },
};

/* How far from its middle a landmark reaches, and how far round it the
 * map's own buildings give way. */
const REACH = { pyramid: (o) => o.side * 0.72, iron: (o) => o.base * 0.75, hung: () => 0, arch: () => 0, liberty: () => 50, redeemer: () => 30, stones: () => 18, sails: () => 100, moai: () => 36, taj: () => 76, arena: () => 98 };

/* The landmarks a world has near a box, as { c, F, reach, kind, o }. */
export function landmarksNear(world, box) {
  return marksOf(world).filter((m) => m.c[0] + m.wide > box[0] && m.c[0] - m.wide < box[2] && m.c[1] + m.wide > box[1] && m.c[1] - m.wide < box[3]);
}

/* Is a building's outline part of a great bridge built here? */
export function onSpan(marks, line) {
  return marks.some(({ span, o }) => {
    if (!span) {
      return false;
    }
    const [a, b] = span;
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
    const along = line.filter((p) => {
      const s = (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1];
      return s > -(o.side || 200) && s < d + (o.side || 200);
    });
    return along.length > 0 && along.every((p) => Math.abs((p[1] - a[1]) * u[0] - (p[0] - a[0]) * u[1]) < o.wide / 2 + 22);
  });
}

/*
 * What of a bridge's line is not part of a great one built here: pieces,
 * each { line, ends }. An end where it meets the great deck is { deck }, the
 * metres over the sea it has to be at, or the approach would come down to
 * the water beside a deck that stops in the air.
 */
export function offSpan(marks, line, ends) {
  let left = [{ line, ends }];
  for (const { span, o } of marks) {
    if (!span) {
      continue;
    }
    const [a, b] = span;
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
    const side = o.side ?? d * 0.35;
    const [lo, hi] = [-side + 1, d + side - 1];
    const s = (p) => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1];
    const on = (p) => s(p) > lo && s(p) < hi && Math.abs((p[1] - a[1]) * u[0] - (p[0] - a[0]) * u[1]) < o.wide / 2 + 26;
    left = left.flatMap((piece) => {
      const out = [];
      let run = null;
      for (let i = 0; i + 1 < piece.line.length; i += 1) {
        const [p, q] = [piece.line[i], piece.line[i + 1]];
        const at = (t) => (t <= 0 ? p : t >= 1 ? q : [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
        const cuts = [0, ...[lo, hi].map((v) => (v - s(p)) / (s(q) - s(p) || 1e-9)).filter((t) => t > 1e-4 && t < 1 - 1e-4).sort((x, y) => x - y), 1];
        for (let k = 0; k + 1 < cuts.length; k += 1) {
          const [m, n] = [at(cuts[k]), at(cuts[k + 1])];
          if (on(at((cuts[k] + cuts[k + 1]) / 2))) {
            if (run) {
              run.ends[1] = { deck: o.deck };
            }
            run = null;
          } else if (run) {
            run.line.push(n);
          } else {
            run = { line: [m, n], ends: [i || k ? { deck: o.deck } : piece.ends[0], ''] };
            out.push(run);
          }
        }
      }
      if (run) {
        run.ends[1] = piece.ends[1];
      }
      return out;
    });
  }
  return left;
}

/* All of them in a world's own frame, worked out once. */
export function marksOf(world) {
  if (!world.marks) {
    world.marks = LANDMARKS.map(([lat, lon, kind, o]) => {
      const c = world.plan(lat, lon);
      const span = o.to ? o.to.map((p) => world.plan(...p)) : null;
      const wide = kind === 'redeemer' ? 260 : span ? Math.hypot(span[1][0] - span[0][0], span[1][1] - span[0][1]) / 2 + (o.side || 200) : REACH[kind](o);
      return { c: span ? [(span[0][0] + span[1][0]) / 2, (span[0][1] + span[1][1]) / 2] : c, span, wide, reach: REACH[kind](o), kind, o };
    });
  }
  return world.marks;
}

export function buildLandmark(M, world, mark) {
  if (mark.kind === 'redeemer' && !mark.high) {
    /* on the very top, which the survey has a little to one side */
    mark.high = true;
    let best = -Infinity;
    const [x, y] = mark.c;
    for (let i = -14; i <= 14; i += 1) {
      for (let j = -14; j <= 14; j += 1) {
        const h = world.ground(x + i * 15, y + j * 15);
        if (h > best) {
          [best, mark.c] = [h, [x + i * 15, y + j * 15]];
        }
      }
    }
  }
  /* north is turned as the plan is */
  const F = frame(mark.c, (mark.o.deg || 0) + world.turn);
  /* the survey has the thing itself in it, so the ground is read round it */
  const round8 = Array.from({ length: 8 }, (_, i) => world.ground(mark.c[0] + Math.cos(i * 0.7854) * mark.reach, mark.c[1] + Math.sin(i * 0.7854) * mark.reach)).sort((a, b) => a - b);
  const g = mark.span ? 0 : mark.kind === 'redeemer' ? world.ground(...mark.c) : (round8[3] + round8[4]) / 2;
  BUILD[mark.kind](M, F, g, mark.o, { world, sea: world.sea, plan: (a, b) => world.plan(a, b) });
}
