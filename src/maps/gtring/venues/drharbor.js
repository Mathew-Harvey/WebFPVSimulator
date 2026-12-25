/*
 * drharbor.js: what stands at Port Calista (../venues.js): city streets by the
 * sea with a wall and a fence on both sides of them. The hotels and the
 * offices are the survey's own outlines at their own heights; the arena, the
 * bridges, the marina, the lagoon, the fountain and the palms are where the
 * photograph from the air has them. A place on the lap is metres round it and
 * a side, 0 the left and 1 the right. docs/venues-drharbor.md says what was
 * seen and what is a guess.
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

import { nearest } from '../course.js';

const near = { s: 0, d: 0, i: 0, j: 0, t: 0, at: 0 };

/* Where the two halves of the wide road run side by side, and the strip
 * between them is all there is: no fence on that side and no lamps. */
const MIDDLE = [[590, 752], [1496, 1662]];
/* The bends, whose walls are painted red and white, and the outside of what
 * a car runs into: [from, to, the side that is outside it]. */
const BENDS = [[712, 790, 1], [900, 1000, 0], [1076, 1128, 0], [1216, 1276, 0], [1632, 1712, 1], [1932, 1996, 0], [2560, 2628, 0], [2724, 2806, 1], [2832, 2912, 0]];
/* piles of tyres before the wall where a car comes at it straight: [side,
 * from, to] */
const TYRES = [[1, 742, 764], [0, 1236, 1256], [1, 1660, 1684], [0, 1952, 1974]];
const LAGOON = [14, 270, 22, 240, 45, 224, 71, 218, 98, 229, 120, 251, 150, 259, 188, 266, 214, 285, 216, 308, 202, 338, 180, 349, 135, 362, 90, 362, 45, 356, 22, 345, 0, 330, -38, 316, -75, 304, -104, 292, -101, 281, -75, 289, -30, 300, 8, 314, 34, 322, 51, 311, 45, 292, 22, 281];
/* the walls of the harbour and of the marina, land on the left hand */
const QUAYS = [[8, 513, 9, 428, -45, 406, -98, 384, -124, 379, -158, 375, -176, 401, -199, 424, -221, 435, -255, 429, -281, 416, -308, 398, -330, 375, -335, 360, -360, 338, -390, 325, -428, 321, -461, 324, -495, 341, -525, 368, -540, 398, -548, 431, -546, 472, -535, 488], [746, 330, 679, 248, 480, 387, 278, 529, 225, 566]];
/* lawns with trees on them: [x0, z0, x1, z1, how many] along a line */
const TREES = [[150, 442, 465, 292, 15], [518, 259, 660, 131, 9], [150, 240, 300, 270, 13], [112, 379, 300, 322, 9], [-90, 375, 0, 414, 9], [-285, 169, -202, 229, 6], [188, -118, 248, -105, 7], [274, -101, 356, -86, 8], [409, -82, 476, -69, 6], [-671, 30, -660, 210, 14], [-652, 38, -604, 90, 9], [600, 75, 660, -8, 8], [-592, 270, -566, 292, 4], [-338, 338, -278, 368, 5], [0, 338, 68, 368, 6]];

const D = {
  kerbs: [[1, 1240, 1262, 0.8, 0.07], [1, 1662, 1690, 0.8, 0.07], [1, 1956, 1980, 0.8, 0.07], [1, 2574, 2612, 0.8, 0.07], [0, 2742, 2786, 0.8, 0.07], [1, 2852, 2888, 0.7, 0.07]],
  noline: true,
  slides: [
    { from: 716, to: 792, dir: -1, clip: 752, angle: 0.5, deep: 0.8, wide: 1, n: 50 },
    { from: 880, to: 1000, dir: 1, clip: 945, angle: 0.62, deep: 0.8, wide: 0.9, n: 60 },
    { from: 1214, to: 1290, dir: 1, clip: 1250, angle: 0.62, deep: 0.9, wide: 1, n: 60 },
    { from: 1634, to: 1716, dir: -1, clip: 1674, angle: 0.62, deep: 0.9, wide: 1, n: 60 },
    { from: 1934, to: 2000, dir: 1, clip: 1968, angle: 0.62, deep: 0.8, wide: 1, n: 50 },
    { from: 2500, to: 2690, dir: 1, clip: 2596, angle: 0.72, deep: 1, wide: 1.3, n: 130 },
    { from: 2690, to: 2822, dir: -1, clip: 2766, angle: 0.72, deep: 1, wide: 1.2, n: 120 },
    { from: 2826, to: 2944, dir: 1, clip: 2870, angle: 0.86, deep: 1, wide: 1.2, n: 130 },
  ],
  start: 'white',
  picture: 2048,
  patches: [[60, 84, -7, 7], [318, 330, -6.8, 0], [842, 868, -3, 3], [1300, 1322, 0, 6.6], [1520, 1534, -6.6, 6.6], [1812, 1850, -6.4, 0], [2056, 2070, -6.5, 6.5], [2330, 2372, 0, 6.5], [2620, 2646, -6, 0], [2782, 2794, -6.8, 6.8], [2960, 2990, -6.8, 0],
    /* and where a street has been dug up along itself, for a pipe */
    [180, 262, 2.6, 3.7], [262, 263.6, 2.6, 7], [402, 468, -4.4, -3.2], [612, 676, 3.4, 4.5], [1330, 1420, -3.9, -2.8], [1420, 1421.6, -7, -2.8], [1570, 1604, 1.2, 4.6], [2110, 2196, 2.9, 4], [2240, 2262, -6.5, -1.4], [2430, 2490, -4.3, -3.2]],
  areas: [
    /* the side roads and car parks, newer than what is round them */
    ['new', -375, 229, -330, 229, -240, 285, -270, 309, -330, 270],
    /* the beach the hairpin turns its back on, blown over the road's end */
    ['swept', 525, 165, 638, 75, 675, 120, 570, 210],
    /* a round of planting in the middle of the fountain */
    ['green', -500, 276, -503, 283, -509, 288.4, -514, 289.6, -520, 288.4, -525, 284, -528, 276, -525, 268, -520, 263.6, -514, 262.4, -508, 263.6, -503, 268],
  ],
  lines: [],
  trees: [],
  clear: [],
  furnish: true,
  tops: false,
  build,
};
export default D;

function build(K) {
  const { B, R, C, G } = K;
  /* what it paints and plants is worked out here, and here again when the
   * map is opened a second time */
  D.lines = [];
  D.trees = [];
  const L = C.length;
  const wrap = (s) => ((s % L) + L) % L;
  const half = (s) => C.half[Math.round(wrap(s) / C.step) % C.n];
  /* what stands round it, for who asks whether there is room */
  const solid = [];
  for (const h of K.houses.values()) {
    const P = [];
    for (let k = 0; k < h.at.length; k += 2) {
      P.push([h.at[k], h.at[k + 1]]);
    }
    solid.push(P);
  }
  const built = (x, z, r) => solid.some((P) => inside(P, x, z) || edge(P, x, z) < r);
  const clear = (x, z, r, past = 1.8) => !built(x, z, r) && !(nearest(x, z, -1, near) && Math.abs(near.d) - half(near.s) < past) && G.land(x, z) > K.set.data.tide + 0.5;
  K.open = clear;

  walls(K, half, L);
  for (const h of K.houses.values()) {
    block(K, h);
  }
  arena(K);
  city(K);
  bridges(K);
  fountain(K);
  marina(K);
  stands(K, half);
  street(K, half, L, clear);
  judged(K, half);
  paddock(K);
  return { x: 336, z: 150, deg: 4 };
}

/* Whether x, z is inside the outline P, and how far it is from its edge. */
function inside(P, x, z) {
  let on = false;
  for (let k = 0; k < P.length; k += 1) {
    const [ax, az] = P[k];
    const [bx, bz] = P[(k + 1) % P.length];
    if ((az <= z) !== (bz <= z) && x < ax + ((z - az) / (bz - az)) * (bx - ax)) {
      on = !on;
    }
  }
  return on;
}
function edge(P, x, z) {
  let best = Infinity;
  for (let k = 0; k < P.length; k += 1) {
    const [ax, az] = P[k];
    const [bx, bz] = P[(k + 1) % P.length];
    const l = (bx - ax) * (bx - ax) + (bz - az) * (bz - az);
    const t = l ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l)) : 0;
    const dx = ax + (bx - ax) * t - x;
    const dz = az + (bz - az) * t - z;
    best = Math.min(best, Math.sqrt(dx * dx + dz * dz));
  }
  return best;
}

/* THE WALLS: a length of concrete every ten metres where the road is straight
 * and every three where it turns, a fence on it, and what is written on it. */
function walls(K, half, L) {
  const { C } = K;
  const tyred = (side, s) => TYRES.some(([g, a, b]) => g === side && s > a - 3 && s < b + 3);
  const way = (side, a, b, off, back = false) => {
    const at = [];
    let s = a;
    for (;;) {
      const p = K.pointAt(((s % L) + L) % L, (side ? 1 : -1) * (half(s) + off + (back && tyred(side, s) ? 0.75 : 0)), {});
      at.push(p.x, p.z);
      if (s >= b) {
        return at;
      }
      const k = Math.max(...[0, 3, 6, 9].map((u) => Math.abs(C.k[Math.round((((s + u) % L) + L) % L / C.step) % C.n])));
      s = Math.min(b, s + (k > 0.05 ? 1.6 : (k > 0.012 ? 3 : (k > 0.004 ? 5 : 10))));
    }
  };
  const bent = (s) => BENDS.find(([a, b]) => s >= a && s < b);
  /* the lap in lengths, each all bend or all straight */
  const cuts = [0, ...BENDS.flatMap(([a, b]) => [a, b]), L];
  const TALK = ['tengu', 'fly', 'shiden', 'okami', 'stripe', 'raiko', 'wave', 'fly'];
  for (let q = 0; q + 1 < cuts.length; q += 1) {
    const [a, b] = [cuts[q], cuts[q + 1]];
    const bend = bent(a + 1);
    for (const side of [0, 1]) {
      /* cut again, so that what is out of sight is not drawn */
      const n = Math.max(1, Math.round((b - a) / 170));
      for (let k = 0; k < n; k += 1) {
        const [f, t] = [a + ((b - a) * k) / n, a + ((b - a) * (k + 1)) / n];
        const at = way(side, f, t, 0.62, true);
        const middle = side === 1 && MIDDLE.some(([p, r]) => f < r - 2 && t > p + 2);
        const loud = !bend && !middle;
        K.line({
          kind: 'concrete', at, high: 1, every: 12, plain: !bend, colour: bend ? 0xf4f0e6 : 0xd9d4c8, face: side ? -1 : 1, name: 'street wall',
          ...(loud ? { prints: TALK, each: side === 0 && (f < 420 || f > 2440) ? 10 : 18, band: [0.2, 0.86] } : (bend && bend[2] === side ? { prints: side ? ['chevL', 'chevL', null] : ['chevR', 'chevR', null], each: 3, band: [0.2, 0.8] } : {})),
        });
        if (!middle) {
          K.line({ kind: 'fence', at, up: 1, high: 2.5, every: 7, name: 'debris fence' });
        }
      }
    }
  }
  for (const [side, a, b] of TYRES) {
    K.line({ kind: 'tyres', at: way(side, a, b, 0.72), every: 6, name: 'tyres' });
  }
}

/*
 * A BUILDING on its own outline: its foot darker, its floors in bands of glass
 * with piers across them, a parapet, and what stands on a roof. `tall` is the
 * survey's, or a floor or two where it has none.
 */
const SKIN = [['dhWhite', 'dhCityNavy'], ['dhPlaster', 'dhCityGlass'], ['dhPlasterBlue', 'dhCityNavy'], ['dhPlasterGreen', 'dhCityGlass'], ['dhPlasterPink', 'dhCityGlass'], ['dhPlasterRust', 'dhCityGlass'], ['dhWhite', 'dhCityGlass'], ['dhPlasterOchre', 'dhCityNavy']];
const TRIM = ['dhShutterBlue', 'dhRed', 'dhTeal', 'dhNavy', 'dhTileTerra', 'dhYellow'];
/* what the survey has wrong or a pilot is better without: [id, how tall] */
const TALL = { 1413556586: 16, 27525573: 46, 1499394620: 52, 222718032: 27, 27251869: 15, 441496866: 19 };
function block(K, h) {
  K.built.add(h.id);
  let P = [];
  for (let k = 0; k < h.at.length; k += 2) {
    P.push([h.at[k], h.at[k + 1]]);
  }
  let area = 0;
  P.forEach(([x, z], k) => {
    const [a, b] = P[(k + 1) % P.length];
    area += (x * b - a * z) / 2;
  });
  if (area < 0) {
    P = P.reverse();
    area = -area;
  }
  if (area < 24) {
    return;
  }
  const n = Math.abs(Math.round(h.at[0] * 7 + h.at[1] * 3));
  const y0 = Math.min(...P.map(([x, z]) => K.G.land(x, z)));
  /* on a roof over the road nothing is built */
  if (P.some(([x, z]) => nearest(x, z, -1, near) && Math.abs(near.d) < K.C.half[near.i] + 1.4)) {
    return;
  }
  const tall = TALL[h.id] || h.tall || (area < 200 ? 4 : 8);
  prism(K, P, y0, tall, { n, park: h.kind === 'parking', shop: tall < 12, far: P[0][1] < -70 });
}

/* The outline P, x and z by turns the way round that has its outside on the
 * left, stood up from y0. */
function prism(K, P, y0, tall, { n = 0, park = false, shop = false, far = false, m = null } = {}) {
  const F = K.at(0, 0, 1, 0, 0);
  const [wall, glass] = m || SKIN[n % SKIN.length];
  const top = y0 + tall;
  const X = P.map((p) => p[0]);
  const Z = P.map((p) => p[1]);
  const flat = P.flat();
  const each = park ? 3.2 : (far ? 5.2 : 3.7);
  const foot = shop ? 0 : 4.6;
  P.forEach((a, k) => {
    const b = P[(k + 1) % P.length];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const l = Math.sqrt(dx * dx + dz * dz);
    if (l < 0.3) {
      return;
    }
    const [ox, oz] = [dz / l, -dx / l];
    const quad = (mm, u0, u1, h0, h1, o, fine = false) => {
      const at = (u, y) => [a[0] + (dx * u) / l + ox * o, y0 + y, a[1] + (dz * u) / l + oz * o];
      F.face(mm, [at(u0, h0), at(u1, h0), at(u1, h1), at(u0, h1)], fine);
    };
    quad(wall, 0, l, -1, tall, 0);
    if (l < 2.6) {
      return;
    }
    const e = Math.min(0.7, l * 0.12);
    if (park) {
      for (let y = 1.1; y + 1.6 < tall; y += each) {
        quad('dhConcreteDark', e, l - e, y, y + 1.7, 0.05);
      }
      return;
    }
    if (shop) {
      const lit = Math.min(3.1, tall - 1.3);
      quad(glass, e, l - e, 0.5, lit, 0.05);
      if (l > 5) {
        /* a blind over the glass, and a band under the parapet */
        const at = (u, y, o) => [a[0] + (dx * u) / l + ox * o, y0 + y, a[1] + (dz * u) / l + oz * o];
        F.sheet(TRIM[n % TRIM.length], [at(e, lit + 0.1, 1.3), at(l - e, lit + 0.1, 1.3), at(l - e, lit + 0.75, 0.05), at(e, lit + 0.75, 0.05)]);
      }
      quad(TRIM[(n + 1) % TRIM.length], 0, l, tall - 0.55, tall - 0.15, 0.06);
      for (let y = 4.6; y + 2.6 < tall; y += 3.8) {
        quad(glass, e, l - e, y, y + 1.7, 0.05);
      }
      return;
    }
    quad('dhConcreteDark', 0, l, -1, 0.7, 0.08);
    quad(glass, e, l - e, 0.9, foot - 0.8, 0.05);
    for (let y = foot; y + each * 0.62 < tall - 0.8; y += each) {
      quad(glass, e, l - e, y, y + each * 0.56, 0.05);
    }
    if (!far) {
      const m2 = Math.max(1, Math.round(l / 8));
      for (let q = 1; q < m2; q += 1) {
        const u = (l * q) / m2;
        quad(wall, u - 0.35, u + 0.35, foot - 0.2, tall, 0.16, 'far');
      }
    }
    quad(TRIM[n % TRIM.length], 0, l, tall - 0.7, tall - 0.1, 0.07);
  });
  K.flat(shop ? 'dhConcrete' : 'dhConcreteDark', flat, top);
  /* what a lift and its cooling need, in the middle of a roof there is room on */
  const [cx, cz] = [X.reduce((a, b) => a + b) / P.length, Z.reduce((a, b) => a + b) / P.length];
  if (!park && tall > 12 && inside(P, cx, cz) && edge(P, cx, cz) > 5) {
    const Q = K.at(cx, cz, cx + P[1][0] - P[0][0], cz + P[1][1] - P[0][1], top);
    Q.box(wall, -4, 0, -3, 3, 3, 3, { solid: false });
    Q.box('dhMetal', 3.6, 0, -2, 6, 1.5, 2, { solid: false });
    if (tall > 45) {
      Q.bar('dhRed', [-2, 3, 0], [-2, 11, 0], 0.09);
    }
  }
  /* what is solid of it: strips, each as deep as the outline is at its middle */
  const [x0, x1] = [Math.min(...X), Math.max(...X)];
  const [z0, z1] = [Math.min(...Z), Math.max(...Z)];
  const byX = x1 - x0 < z1 - z0;
  const [lo, hi] = byX ? [x0, x1] : [z0, z1];
  const strips = Math.max(1, Math.min(40, Math.round((hi - lo) / 1.4)));
  for (let k = 0; k < strips; k += 1) {
    const s = lo + ((hi - lo) * k) / strips;
    const t = lo + ((hi - lo) * (k + 1)) / strips;
    const c = (s + t) / 2;
    const at = [];
    P.forEach((a, q) => {
      const b = P[(q + 1) % P.length];
      const [pa, pb, oa, ob] = byX ? [a[0], b[0], a[1], b[1]] : [a[1], b[1], a[0], b[0]];
      if ((pa <= c) !== (pb <= c)) {
        at.push(oa + ((c - pa) / (pb - pa)) * (ob - oa));
      }
    });
    at.sort((a, b) => a - b);
    for (let q = 0; q + 1 < at.length; q += 2) {
      if (byX) {
        K.B.hidden(s, y0 - 0.5, at[q], t, top, at[q + 1], 'wall', 'building');
      } else {
        K.B.hidden(at[q], y0 - 0.5, s, at[q + 1], top, t, 'wall', 'building');
      }
    }
  }
}

/* THE ARENA: a drum with the sea painted round it and whales swimming in it,
 * which is what everybody who has been here remembers. */
function arena(K) {
  const [cx, cz, rx, rz] = [199, 157, 54, 57];
  const N = 40;
  const y0 = K.G.land(cx, cz - 70);
  const F = K.at(0, 0, 1, 0, y0);
  const ring = [];
  for (let k = 0; k < N; k += 1) {
    const a = (k / N) * 6.2831853;
    ring.push([Math.cos(a), Math.sin(a)]);
  }
  /* a point `u` of the way round, y up, `o` out of the wall */
  const on = (u, y, o) => {
    const v = (((u % 1) + 1) % 1) * N;
    const i = Math.floor(v);
    const t = v - i;
    const [p, q] = [ring[i], ring[(i + 1) % N]];
    const c = p[0] + (q[0] - p[0]) * t;
    const s = p[1] + (q[1] - p[1]) * t;
    return [cx + c * (rx + o), y, cz + s * (rz + o)];
  };
  const H = 20;
  for (let k = 0; k < N; k += 1) {
    const [a, b] = [k / N, (k + 1) / N];
    for (const [m, h0, h1] of [['dhNavy', -1, 3.4], ['dhTeal', 3.4, 14.6], ['dhPlasterBlue', 14.6, 17.6], ['dhWhite', 17.6, H]]) {
      F.face(m, [on(a, h0, 0), on(b, h0, 0), on(b, h1, 0), on(a, h1, 0)]);
    }
    /* the roof: two rings and a cap */
    F.face('dhWhite', [on(a, H, 0.9), on(b, H, 0.9), on(b, H + 0.8, 0.9), on(a, H + 0.8, 0.9)]);
    F.face('dhConcrete', [on(a, H + 0.8, 0.9), on(b, H + 0.8, 0.9), on(b, H + 3.6, -22), on(a, H + 3.6, -22)]);
    F.face('dhWhite', [on(a, H + 3.6, -22), on(b, H + 3.6, -22), [cx, H + 5, cz]]);
  }
  /* a whale: [how far round its nose is, how high, how long, how it leans].
   * Its back, its belly pale under it, a fin and its tail. */
  const whale = (u0, y, long, way, tilt, m) => {
    const per = 1 / 348;
    const at = (t, h) => on(u0 + way * t * long * per, y + h + tilt * t * long, 0.12);
    const back = [0.02, 0.5, 0.86, 1, 0.94, 0.78, 0.58, 0.38, 0.2, 0.1];
    const n = back.length - 1;
    const thick = long * 0.155;
    const both = (mm, pts) => F.sheet(mm, pts);
    for (let k = 0; k < n; k += 1) {
      const [s, t] = [k / n, (k + 1) / n];
      both(m, [at(s, 0), at(t, 0), at(t, back[k + 1] * thick), at(s, back[k] * thick)]);
      both('dhWhite', [at(s, -back[k] * thick * 0.62), at(t, -back[k + 1] * thick * 0.62), at(t, 0), at(s, 0)]);
    }
    both(m, [at(0.98, -0.02 * long), at(1.16, 0.1 * long), at(1.05, 0.01 * long)]);
    both(m, [at(0.98, 0.02 * long), at(1.05, -0.01 * long), at(1.15, -0.09 * long)]);
    both(m, [at(0.28, -thick * 0.2), at(0.46, -thick * 1.35), at(0.42, -thick * 0.1)]);
  };
  for (const [u, y, long, way, tilt, m] of [[0.02, 9.4, 40, 1, 0.03, 'dhNavy'], [0.15, 6.6, 22, 1, 0.12, 'dhPurple'], [0.235, 10.6, 42, 1, -0.05, 'dhNavy'], [0.375, 7, 24, 1, 0.1, 'dhPurple'], [0.47, 9, 40, 1, 0.04, 'dhNavy'], [0.61, 10.4, 25, 1, -0.05, 'dhPurple'], [0.7, 9.2, 42, 1, 0.02, 'dhNavy'], [0.85, 7.4, 30, 1, 0.08, 'dhPurple']]) {
    whale(u, y, long, way, tilt, m);
  }
  for (let k = 0; k < 26; k += 1) {
    const z0 = -rz + (2 * rz * k) / 26;
    const z1 = -rz + (2 * rz * (k + 1)) / 26;
    const m = (z0 + z1) / 2 / rz;
    const w = rx * Math.sqrt(1 - m * m);
    K.B.hidden(cx - w, y0 - 1, cz + z0, cx + w, y0 + H + 0.8 + 3 * (1 - m * m), cz + z1, 'wall', 'arena');
  }
}

/* The rest of the city, up the hill behind: towers on their own grid of
 * streets, further than anybody flies. */
function city(K) {
  const { R } = K;
  for (let r = 0; r < 5; r += 1) {
    const z = -262 - r * 74;
    for (let x = -900; x < 980; x += R.range(44, 78)) {
      const w = R.range(20, 40);
      const d = R.range(20, 38);
      /* lower out at both ends of it, and one in five stands over the rest */
      const mid = 1 - Math.min(1, Math.abs(x + 40) / 950);
      const tall = (R.chance(0.2) ? R.range(44, 92) : R.range(9, 34)) * (0.45 + 0.75 * mid) + r * 2;
      const n = Math.floor(R.next() * 97);
      if ([...K.houses.values()].some((h) => Math.abs(h.at[0] - x - w / 2) < 60 && Math.abs(h.at[1] - z) < 50 && z > -300)) {
        continue;
      }
      const y = K.G.land(x + w / 2, z) - 4;
      const F = K.at(x, z, x + 1, z, y);
      F.box(SKIN[n % SKIN.length][0], 0, -8, -d, w, tall, 0, { solid: false });
      const each = 6;
      for (let h = 5; h + 3.4 < tall; h += each) {
        F.face('dhCityGlass', [[w - 0.9, h, 0.08], [0.9, h, 0.08], [0.9, h + 3.1, 0.08], [w - 0.9, h + 3.1, 0.08]]);
      }
      F.box(TRIM[n % TRIM.length], -0.1, tall - 1.6, -d - 0.1, w + 0.1, tall - 0.4, 0.12, { solid: false });
    }
  }
}

/* A WALK OVER THE ROAD from a to b, its deck `h` up, on legs where there is
 * room for them. */
function over(K, a, b, h, w, { m = 'dhWhite', rail = 'dhShutterBlue', name = 'footbridge', print = null } = {}) {
  const y = Math.max(K.G.floor(a[0], a[1]), K.G.floor(b[0], b[1]));
  const F = K.at(a[0], a[1], b[0], b[1], y);
  const L = Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1]));
  const v = w / 2;
  /* no palm grows up through it */
  for (let u = 0; u < L; u += 3) {
    const p = F.p(u, 0, 0);
    K.take(p[0] - v - 1.6, p[2] - v - 1.6, p[0] + v + 1.6, p[2] + v + 1.6);
  }
  F.box(m, 0, h, -v, L, h + 0.55, v, { name, foot: true });
  for (const g of [-1, 1]) {
    const n = Math.max(1, Math.round(L / 3));
    F.box(rail, 0, h + 0.55, g * v - 0.06, L, h + 0.75, g * v + 0.06, { name, foot: true });
    F.box(rail, 0, h + 1.5, g * v - 0.06, L, h + 1.64, g * v + 0.06, { name, foot: true });
    for (let k = 0; k <= n; k += 1) {
      const u = (L * k) / n;
      F.box(rail, u - 0.05, h + 0.75, g * v - 0.05, u + 0.05, h + 1.5, g * v + 0.05, { solid: false });
    }
  }
  let was = -99;
  for (let u = 1; u < L; u += 1) {
    const p = F.p(u, 0, 0);
    const room = !nearest(p[0], p[2], -1, near) || Math.abs(near.d) - K.C.half[near.i] > v * 0.8 + 1.4;
    if (room && u - was > 13) {
      F.box('dhConcrete', u - 0.5, -1.5, -v * 0.7, u + 0.5, h, v * 0.7, { name: 'pier' });
      was = u;
    }
  }
  /* what is written over the road, on both its faces */
  if (print) {
    const u = L * print[1];
    F.box('dhIron', u - 6.4, h - 0.2, -v - 0.2, u + 6.4, h + 1.7, -v - 0.08, { name });
    F.box('dhIron', u - 6.4, h - 0.2, v + 0.08, u + 6.4, h + 1.7, v + 0.2, { name });
    F.print('v-', -v - 0.2, u, h - 0.1, 12, 1.6, print[0]);
    F.print('v+', v + 0.2, u, h - 0.1, 12, 1.6, print[0]);
  }
  return F;
}

function bridges(K) {
  const lap = (s) => K.lap(s, 0);
  /* over both halves of the wide road, from the arcade to the food hall */
  over(K, [-363, 91], [-427, 209], 6, 4.4, { print: ['two', 0.55] });
  /* from the halls to the water */
  over(K, [-112, 206], [-112, 366], 6.2, 5, { m: 'dhPlaster', rail: 'dhTeal', print: ['one', 0.84] });
  over(K, [-112, -58], [-112, -22], 6, 5, { m: 'dhPlaster', rail: 'dhTeal' });
  K.gap(lap(462), 0, 0, 12, 0.6, 5.6, 'Under the pier walk');
  K.gap(lap(1452), 0, 0, 12, 0.6, 5.4, 'Under the arcade bridge');
  /* the two terraces the back street runs under */
  for (const [a, b] of [[62, 82], [116, 138]]) {
    const y = K.G.floor((a + b) / 2, -44);
    const F = K.at(a, -56, a + 1, -56, y);
    const w = b - a;
    K.take(a - 3, -58, b + 3, -20);
    F.box('dhWhite', 0, 5.4, 0, w, 6.6, 34, { name: 'terrace', foot: true, top: 'dhStone' });
    for (const v of [-0.12, 33.8]) {
      F.box('dhWhite', 0, 6.6, v, w, 7.6, v + 0.3, { name: 'terrace' });
    }
    for (const u of [-0.05, w - 0.25]) {
      F.box('dhWhite', u, 5.2, 0, u + 0.3, 7.6, 34, { name: 'terrace', foot: true });
      F.box('dhTeal', u - 0.03, 5.7, 0, u + 0.33, 6.2, 34, { solid: false });
    }
    for (let u = 1.5; u < w; u += 5.7) {
      F.box('dhPlaster', u - 0.45, -1.2, 0.2, u + 0.45, 5.4, 1.2, { name: 'pier' });
      F.box('dhPlaster', u - 0.45, -1.2, 32.6, u + 0.45, 5.4, 33.6, { name: 'pier' });
    }
    for (let k = 0; k < 6; k += 1) {
      K.person(...F.p(K.R.range(1, w - 1), 6.62, 1), K.R.chance(0.5));
    }
  }
  K.gap(lap(2232), 0, 0, 11, 0.6, 5, 'Under the terraces');
}

/* THE FOUNTAIN the road goes round: three bowls, the water over them, and
 * flowers about its foot. */
function fountain(K) {
  const [x, z] = [-514, 276];
  const F = K.at(x, z, x + 1, z);
  const ring = (m, r0, r1, h0, h1, n = 20) => {
    const p = (k, r, y) => [Math.cos((k / n) * 6.2831853) * r, y, Math.sin((k / n) * 6.2831853) * r];
    for (let k = 0; k < n; k += 1) {
      F.face(m, [p(k, r0, h0), p(k + 1, r0, h0), p(k + 1, r1, h1), p(k, r1, h1)]);
    }
  };
  const disc = (m, r, y, n = 20) => {
    const P = [];
    for (let k = 0; k < n; k += 1) {
      const a = (k / n) * 6.2831853;
      P.push([Math.cos(a) * r, y, Math.sin(a) * r]);
    }
    F.face(m, P);
  };
  ring('dhStone', 8.4, 8.4, -0.6, 0.75);
  ring('dhStone', 8.4, 7.8, 0.75, 0.75);
  disc('dhWater', 7.9, 0.55);
  ring('dhWhite', 1.6, 3.6, 0.5, 2.3, 14);
  disc('dhWater', 3.5, 2.24, 14);
  ring('dhWhite', 0.8, 2, 2.3, 3.7, 12);
  disc('dhWater', 1.9, 3.64, 12);
  for (let k = 0; k < 8; k += 1) {
    F.solid(-8.2, -0.5, -8.2 + k * 2.05, 8.2, 0.75, -8.2 + (k + 1) * 2.05, 'fountain');
  }
  F.solid(-2.4, 0.7, -2.4, 2.4, 3.7, 2.4, 'fountain');
  /* the jets: up from the middle, and in from the rim in arcs */
  const jet = (a, b, r) => F.bar('dhWhite', a, b, r);
  jet([0, 3.6, 0], [0, 7.4, 0], 0.16);
  for (let k = 0; k < 14; k += 1) {
    const a = (k / 14) * 6.2831853;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    let was = [7.2 * c, 0.5, 7.2 * s];
    for (const [r, y] of [[6.4, 2.5], [5.4, 3.5], [4.4, 3.3], [3.4, 2.2]]) {
      const p = [r * c, y, r * s];
      jet(was, p, 0.055);
      was = p;
    }
  }
  const FLOWER = ['dhBougain', 'dhYellow', 'dhBougain', 'dhOrange'];
  for (let k = 0; k < 24; k += 1) {
    const a = (k / 24) * 6.2831853;
    const Q = K.at(x + Math.cos(a) * 11, z + Math.sin(a) * 11, x + Math.cos(a) * 12, z + Math.sin(a) * 12);
    Q.box(FLOWER[k % 4], -0.7, -0.2, -1.1, 0.7, 0.42, 1.1, { solid: false });
  }
  K.take(x - 13, z - 13, x + 13, z + 13);
}

/* THE WATER'S EDGE: the lagoon, the boats, the light on the point, a liner
 * across the harbour and the cranes of the port. */
function marina(K) {
  const { R } = K;
  const tide = K.set.data.tide;
  for (const w of K.set.data.water) {
    K.flat('dhWater', w.at, w.y);
  }
  K.line({ kind: 'concrete', at: [...LAGOON, LAGOON[0], LAGOON[1]], high: 0.34, plain: true, colour: 0xe8e0d0, every: 14, name: 'lagoon edge' });
  /* THE QUAY, along the measured edge of the water: a stone face down into it, a
   * walk along the top as high as the land behind, and palms on that */
  for (const Q of QUAYS) {
    for (let k = 0; k + 3 < Q.length; k += 2) {
      const [ax, az, bx, bz] = Q.slice(k, k + 4);
      const l = Math.sqrt((bx - ax) * (bx - ax) + (bz - az) * (bz - az));
      const F = K.at(ax, az, bx, bz, 0);
      /* which side of it the land is on */
      const g = K.G.land(...[0, 2].map((c) => F.p(l / 2, 0, -9)[c])) > tide + 0.5 ? -1 : 1;
      const n = Math.max(1, Math.round(l / 12));
      const top = (u) => {
        const p = F.p(u, 0, g * 9);
        return Math.max(tide + 1.6, K.G.land(p[0], p[2])) + 0.04;
      };
      for (let q = 0; q < n; q += 1) {
        const [u0, u1] = [(l * q) / n, (l * (q + 1)) / n];
        const [h0, h1] = [top(u0), top(u1)];
        F.sheet('dhStone', [[u0, tide - 2, 0], [u1, tide - 2, 0], [u1, h1, 0], [u0, h0, 0]]);
        F.sheet('dhConcrete', [[u0, h0, 0], [u1, h1, 0], [u1, h1 - 0.02, g * 11], [u0, h0 - 0.02, g * 11]]);
        F.sheet('dhWhite', [[u0, h0, g * 0.02], [u1, h1, g * 0.02], [u1, h1 + 0.35, g * 0.02], [u0, h0 + 0.35, g * 0.02]]);
        F.sheet('dhWhite', [[u0, h0 + 0.35, g * 0.02], [u1, h1 + 0.35, g * 0.02], [u1, h1 + 0.35, g * 0.42], [u0, h0 + 0.35, g * 0.42]]);
        F.sheet('dhWhite', [[u0, h0, g * 0.42], [u1, h1, g * 0.42], [u1, h1 + 0.35, g * 0.42], [u0, h0 + 0.35, g * 0.42]]);
        F.solid(u0, tide - 2, g > 0 ? 0 : -0.42, u1, Math.max(h0, h1) + 0.35, g > 0 ? 0.42 : 0, 'quay');
        const p = F.p((u0 + u1) / 2, 0, g * 4.6);
        if (q % 2 === 0 && K.open(p[0], p[2], 2) && K.free(p[0], p[2], 1)) {
          K.palm(p[0], p[2], { tall: [8, 12] });
        }
      }
    }
  }
  /* a boat: its hull, a cabin and, on two in three, a mast */
  const boat = (x, z, hx, hz, long) => {
    const F = K.at(x, z, x + hx, z + hz, tide);
    const w = long * 0.16;
    const trim = TRIM[Math.floor(R.next() * TRIM.length)];
    const deck = 0.9;
    const P = [[-long / 2, -w], [long * 0.2, -w], [long / 2, 0], [long * 0.2, w], [-long / 2, w]];
    P.forEach((a, k) => {
      const b = P[(k + 1) % P.length];
      F.face('dhWhite', [[a[0], -0.3, a[1]], [b[0], -0.3, b[1]], [b[0], deck, b[1]], [a[0], deck, a[1]]], 'mid');
    });
    F.face('dhTimber', P.map((p) => [p[0], deck, p[1]]), 'mid');
    F.box('dhWhite', -long * 0.28, deck, -w * 0.6, long * 0.12, deck + long * 0.09, w * 0.6, { solid: false, fine: 'mid' });
    F.box(trim, -long * 0.3, deck + long * 0.09, -w * 0.66, long * 0.08, deck + long * 0.12, w * 0.66, { solid: false, fine: 'mid' });
    if (R.chance(0.62)) {
      F.bar('dhWhite', [long * 0.1, deck, 0], [long * 0.1, deck + long * 1.15, 0], 0.05, { fine: 'mid' });
    }
    F.solid(-long / 2, -0.4, -w, long / 2, deck + long * 0.09, w, 'boat');
  };
  /* the marina: nine piers, boats nose in on both sides of each */
  for (let k = 0; k < 9; k += 1) {
    const x = 636 - 39.6 * k;
    const z = 284 + 27.8 * k;
    const [hx, hz] = [0.43, 0.903];
    const F = K.at(x, z, x + hx, z + hz, tide);
    F.box('dhTimber', -6, 0.35, -1, 178, 0.7, 1, { name: 'pontoon', foot: true });
    for (let u = 6; u < 176; u += 6.6) {
      for (const g of [-1, 1]) {
        if (R.chance(0.86)) {
          const long = R.range(8, 11.5);
          const p = F.p(u, 0, g * (1.8 + long / 2));
          boat(p[0], p[2], -hz * -g * -1, hx * -g, long);
        }
      }
    }
  }
  /* and what lies in the old harbour: the trip boats at the walk */
  for (const [x, z, hx, hz, long] of [[-450, 345, 0.2, 1, 24], [-408, 340, -0.35, 1, 20], [-400, 352, -0.3, 1, 26], [-498, 388, 1, 0.5, 18], [-500, 408, 1, 0.3, 18], [-505, 436, 1, 0, 20], [-505, 465, 1, 0, 20], [-292, 450, 0.3, -1, 24], [-170, 440, -0.5, -1, 22], [-245, 480, 0.05, 1, 26], [-120, 395, 1, 0, 22], [-70, 440, 0, 1, 13], [-58, 440, 0, 1, 12], [-46, 442, 0, 1, 13], [-34, 446, 0, 1, 12], [-20, 450, 0, 1, 13], [-110, 505, 0, 1, 13], [-96, 505, 0, 1, 12]]) {
    boat(x, z, hx, hz, long);
  }
  /* the light on the point */
  const S = K.at(-442, 588, -441, 588);
  S.post('dhWhite', 0, 0, -1, 15, 2.1, { name: 'lighthouse' });
  S.post('dhRed', 0, 0, 5, 8, 2.16, { name: 'lighthouse', solid: false });
  S.post('dhIron', 0, 0, 15, 15.5, 2.9, { name: 'lighthouse' });
  S.post('dhWindowLit', 0, 0, 15.5, 18, 1.3, { name: 'lighthouse' });
  S.post('dhRed', 0, 0, 18, 18.7, 1.8, { name: 'lighthouse' });
  /* a liner that has been here longer than the city's towers */
  const Q = K.at(-420, 830, -140, 890, tide);
  Q.box('dhNavy', 6, -2, -14, 272, 12, 14, { name: 'liner' });
  Q.box('dhNavy', 0, 3, -9, 6, 13, 9, { name: 'liner', foot: true });
  Q.box('dhNavy', 272, 4, -8, 286, 14, 8, { name: 'liner', foot: true });
  Q.box('dhWhite', 26, 12, -12, 244, 17, 12, { name: 'liner' });
  Q.box('dhWhite', 44, 17, -10, 226, 21.5, 10, { name: 'liner' });
  for (const y of [13.4, 18.2]) {
    Q.box('dhWindow', 34 + (y > 15 ? 16 : 0), y, -12.1 + (y > 15 ? 2 : 0), 236 - (y > 15 ? 16 : 0), y + 1.3, -11.9 + (y > 15 ? 2 : 0), { solid: false });
  }
  for (const u of [84, 134, 184]) {
    Q.box('dhOrange', u - 7, 21.5, -5, u + 7, 37, 5, { name: 'funnel' });
    Q.box('dhIron', u - 7.1, 34, -5.1, u + 7.1, 37.4, 5.1, { solid: false });
  }
  for (const u of [22, 258]) {
    Q.bar('dhPlasterOchre', [u, 12, 0], [u, 46, 0], 0.5);
  }
  /* the port's cranes, a mile off */
  for (const [x, z] of [[-1010, 380], [-1040, 470], [-1000, 560], [-1060, 660], [-930, 760]]) {
    const F = K.at(x, z, x + 1, z + 0.2, tide);
    for (const [u, v] of [[-12, -9], [12, -9], [-12, 9], [12, 9]]) {
      F.box('dhRed', u - 1, -2, v - 1, u + 1, 44, v + 1, { solid: false });
    }
    F.box('dhWhite', -14, 26, -10, 14, 29, 10, { solid: false });
    F.box('dhRed', -26, 44, -3, 58, 48, 3, { solid: false });
    F.box('dhWhite', -24, 48, -5, -10, 55, 5, { solid: false });
    F.bar('dhRed', [4, 48, 0], [4, 72, 0], 1.1);
    F.bar('dhRed', [4, 72, 0], [54, 48, 0], 0.5);
    F.bar('dhRed', [4, 72, 0], [-24, 48, 0], 0.5);
  }
}

/* THE SEATS: along the start by the marina, over the hairpin, and where the
 * cars come off the back street sideways. */
function stands(K, half) {
  const by = (s0, s1, past, rows, o = {}) => {
    const p = K.pointAt(s1, -(half(s1) + past), {});
    const q = K.pointAt(s0, -(half(s0) + past), {});
    return K.stand(p.x, p.z, q.x, q.z, { rows, deep: 0.86, rise: 0.5, back: 'dhShutterBlue', ...o });
  };
  by(3000, 3066, 5, 9, { roof: true });
  by(3074, 3140, 5, 9, { roof: true });
  by(3148, 3208, 5, 9, { roof: true });
  by(44, 92, 5.4, 8);
  by(2906, 2968, 3.6, 8, { back: 'dhNavy' });
  /* over the hairpin, and the end of the arena run */
  K.stand(611, 164, 607, 108, { rows: 10, deep: 0.86, rise: 0.52, back: 'dhNavy' });
  K.stand(471.5, 80, 473, 26, { rows: 8, deep: 0.86, rise: 0.5, back: 'dhRed' });
  K.stand(-600, 262, -640, 222, { rows: 6, deep: 0.86, rise: 0.5 });
  /* the arch over the start */
  const F = K.lap(30, 0);
  const w = half(30) + 1.5;
  for (const v of [-w, w]) {
    F.truss('dhMetal', [0, -0.2, v], [0, 6.4, v], 0.6);
  }
  F.box('dhIron', -0.34, 5.7, -w - 0.4, 0.34, 7.8, w + 0.4, { name: 'start arch', foot: true });
  F.print('u-', -0.34, 0, 5.85, 15.2, 1.8, 'one');
  F.print('u+', 0.34, 0, 5.85, 15.2, 1.8, 'ring');
  K.gap(F, 0, 0, 13, 0.4, 5.4, 'The start arch');
}

/* WHAT A STREET HAS: palms, lamps, lights at the crossings, and what is
 * painted on it and let into it. */
function street(K, half, L, clear) {
  const { R } = K;
  /* the trees: every eleven metres down both sides of the wide road and the
   * street to the pier, further apart along the back street */
  for (const [a, b, each, past, sides] of [[2960, 3214, 13, 3.4, [1]], [0, 590, 13, 3.4, [0, 1]], [590, 740, 11, 1.95, [1]], [770, 890, 13, 3, [0, 1]], [1010, 1210, 13, 3.4, [0, 1]], [1280, 1500, 13, 3.4, [0, 1]], [1500, 1640, 13, 3.6, [0]], [1720, 1930, 9.5, 3.4, [0, 1]], [1730, 1920, 19, 8.6, [1]], [2010, 2550, 21, 3, [0, 1]], [2640, 2730, 12, 5, [1]]]) {
    for (let s = a; s < b; s += each * R.range(0.86, 1.14)) {
      for (const side of sides) {
        const p = K.pointAt(s, (side ? 1 : -1) * (half(s) + past), {});
        if (clear(p.x, p.z, 1.7, past - 0.4) && K.free(p.x, p.z, 1)) {
          K.palm(p.x, p.z, { tall: past > 8 ? [7, 10] : [9, 14] });
        }
      }
    }
  }
  for (const [x0, z0, x1, z1, n] of TREES) {
    for (let k = 0; k < n; k += 1) {
      const t = (k + R.range(0.1, 0.9)) / n;
      const [x, z] = [x0 + (x1 - x0) * t + R.range(-7, 7), z0 + (z1 - z0) * t + R.range(-7, 7)];
      if (clear(x, z, 2.6, 5) && K.free(x, z, 2.4)) {
        D.trees.push(['round', x, z, R.range(4.6, 7.8)]);
      }
    }
  }
  /* lamps: a pole behind the fence with its arm over the road */
  for (let s = 20; s < L; s += 46) {
    const side = Math.round(s / 46) % 2;
    if (side === 1 && MIDDLE.some(([a, b]) => s > a - 4 && s < b + 4)) {
      continue;
    }
    const p = K.pointAt(s, (side ? 1 : -1) * (half(s) + 1.7), {});
    const q = K.pointAt(s, 0, {});
    if (!clear(p.x, p.z, 0.6, 1.2) || !K.free(p.x, p.z, 0.4)) {
      continue;
    }
    const F = K.at(p.x, p.z, q.x, q.z);
    F.bar('dhMetal', [0, -0.4, 0], [0, 8.6, 0], 0.09, { solid: true, name: 'street lamp' });
    F.bar('dhMetal', [0, 8.6, 0], [2.5, 9.1, 0], 0.06);
    F.box('dhIron', 2.2, 8.96, -0.16, 3.2, 9.14, 0.16, { solid: false, foot: true });
  }
  /* the crossings: bars from kerb to kerb, a stop line, and the lights that
   * are turned to the side while cars run */
  const cross = (s, w = 3.2) => {
    const h = half(s) - 0.5;
    for (let d = -h; d <= h; d += 1.25) {
      const p = K.pointAt(s, d, {});
      const q = K.pointAt(s + w, d, {});
      D.lines.push(['white', 0.56, p.x, p.z, q.x, q.z]);
    }
  };
  [236, 566, 802, 1198, 1300, 1636, 1722, 1930, 2006, 2310, 2540].forEach((s) => cross(s));
  for (const [s, side] of [[232, 0], [250, 1], [562, 0], [1194, 0], [1306, 1], [1726, 0], [1926, 1], [2004, 0], [2306, 1], [2536, 0]]) {
    const p = K.pointAt(s, (side ? 1 : -1) * (half(s) + 1.75), {});
    const q = K.pointAt(s, 0, {});
    if (!K.free(p.x, p.z, 0.3)) {
      continue;
    }
    const F = K.at(p.x, p.z, q.x, q.z);
    F.bar('dhIron', [0, -0.4, 0], [0, 6, 0], 0.1, { solid: true, name: 'traffic light' });
    F.bar('dhIron', [0, 5.8, 0], [5.2, 6, 0], 0.07);
    for (const u of [0.1, 3.4, 5]) {
      const y = u > 1 ? 5.1 : 3.2;
      F.box('dhYellow', u - 0.2, y, -0.18, u + 0.2, y + 1.15, 0.18, { solid: false, foot: true });
      for (const [m, h] of [['dhRed', 0.82], ['dhOrange', 0.48], ['dhTeal', 0.14]]) {
        F.box(m, u - 0.12, y + h, 0.16, u + 0.12, y + h + 0.22, 0.24, { solid: false });
      }
    }
  }
  /* lanes, as the city paints them: two of white dashes, one of yellow */
  const lane = (a, b, d, ink) => {
    for (let s = a; s < b; s += 12) {
      const p = K.pointAt(s, d, {});
      const q = K.pointAt(Math.min(b, s + 3.4), d, {});
      D.lines.push([ink, 0.13, p.x, p.z, q.x, q.z]);
    }
  };
  for (const [a, b] of [[4, 226], [260, 556], [590, 716], [1330, 1620], [2940, 3200]]) {
    lane(a, b, -2.3, 'white');
    lane(a, b, 2.3, 'white');
  }
  for (const [a, b] of [[1740, 1920], [2020, 2300], [2330, 2530], [1020, 1080], [1130, 1190]]) {
    for (let s = a; s < b; s += 9) {
      for (const d of [-0.16, 0.16]) {
        const p = K.pointAt(s, d, {});
        const q = K.pointAt(Math.min(b, s + 9), d, {});
        D.lines.push(['yellow', 0.1, p.x, p.z, q.x, q.z]);
      }
    }
  }
  /* manholes and valve covers: iron let into the tar */
  for (let s = 24; s < L; s += R.range(26, 60)) {
    const d = R.range(-0.62, 0.62) * half(s);
    const r = R.chance(0.6) ? 0.38 : 0.2;
    const p = K.pointAt(s, d, {});
    D.lines.push([0x8a8780, r * 2.5, p.x - r * 0.2, p.z, p.x + r * 0.2, p.z]);
    D.lines.push([0x3b3a42, r * 2, p.x - r * 0.1, p.z, p.x + r * 0.1, p.z]);
  }
  /* who stands at the fence, at the bends */
  for (const [side, a, b, n] of [[0, 2660, 2716, 26], [0, 2520, 2566, 16], [1, 2690, 2740, 12], [0, 800, 860, 20], [0, 1000, 1050, 14], [0, 1740, 1900, 30], [1, 1740, 1900, 22], [0, 100, 210, 26], [1, 2900, 2960, 16], [0, 1300, 1420, 18], [0, 1480, 1600, 20], [1, 1520, 1620, 14], [0, 1980, 2060, 18], [1, 2080, 2190, 18], [0, 2280, 2400, 20], [0, 470, 560, 16], [1, 620, 700, 12]]) {
    for (let k = 0; k < n; k += 1) {
      const s = R.range(a, b);
      const p = K.pointAt(s, (side ? 1 : -1) * (half(s) + R.range(1.7, 2.9)), {});
      if (clear(p.x, p.z, 0.5, 1.4) && K.free(p.x, p.z, 0.3)) {
        K.person(p.x, K.G.floor(p.x, p.z), p.z, R.chance(0.4));
      }
    }
  }
}

/* WHAT IS JUDGED: from the back street's last bend to the hairpin. The boards
 * a nose has to go to, where the tail does, and who looks. */
function judged(K, half) {
  for (const [s, side] of [[2596, 1], [2700, 1], [2766, 0], [2870, 1]]) {
    const F = K.lap(s, (side ? 1 : -1) * (half(s) + 0.05));
    F.box('dhOrange', -0.05, 0, -0.18, 0.05, 1.3, 0.18, { solid: false });
    F.box('dhWhite', -0.06, 0.8, -0.19, 0.06, 1.05, 0.19, { solid: false });
  }
  /* the tail's: a box of red along the wall */
  for (const [a, b, side] of [[2606, 2640, 0], [2790, 2822, 1], [2884, 2908, 0]]) {
    const at = [];
    for (let s = a; s <= b; s += 3) {
      const p = K.pointAt(s, (side ? 1 : -1) * (half(s) - 1.5), {});
      at.push(p.x, p.z);
    }
    D.lines.push(['red', 0.16, ...at]);
  }
  const T = K.at(431, 82, 460, 88);
  for (const [u, v] of [[-2.4, -3], [2.4, -3], [-2.4, 3], [2.4, 3]]) {
    T.bar('dhMetal', [u, -0.4, v], [u, 8.4, v], 0.09, { solid: true, name: 'judges tower' });
  }
  T.box('dhWhite', -2.7, 4.4, -3.3, 2.7, 4.7, 3.3, { name: 'judges tower', foot: true });
  T.box('dhShutterBlue', 2.6, 4.7, -3.3, 2.7, 5.7, 3.3, { name: 'judges tower' });
  T.box('dhWhite', -2.9, 8.2, -3.5, 3.1, 8.5, 3.5, { name: 'judges tower', foot: true });
  T.print('u+', 2.72, 0, 4.76, 5.4, 0.9, 'fly');
  for (const v of [-2, 0, 2]) {
    K.person(...T.p(1.6, 4.7, v), false);
  }
}

/* WHO CAME: the teams on the arena's car park, inside the last bends, and the
 * town's cars by the marina. */
function paddock(K) {
  const row = [[482, 20], [482, 34], [482, 48], [482, 62], [482, 76]];
  const T = [['dhTent', 'dhRed'], ['dhWhite', 'dhShutterBlue'], ['dhTent', 'dhTeal'], ['dhWhite', 'dhOrange'], ['dhTent', 'dhNavy']];
  row.forEach(([x, z], k) => {
    K.lorry(x + 34, z, x + 44, z, { m: 'dhWhite', cab: ['dhRed', 'dhShutterBlue', 'dhTeal', 'dhOrange', 'dhNavy'][k], print: ['tengu', 'shiden', 'okami', 'raiko', 'wave'][k] });
    K.tent(x + 22, z - 2.6, x + 23, z - 2.6, { l: 6, w: 5.2, m: T[k][0], trim: T[k][1], high: 2.5 });
    K.car(x + 25, z, -1, 0, 'coupe', [0xd23c3a, 0x2a6fd0, 0x2aa49a, 0xf2a03a, 0x26242e][k]);
    K.person(x + 20.5, K.G.floor(x + 20.5, z + 1), z + 1, false);
    K.person(x + 27, K.G.floor(x + 27, z + 2.2), z + 2.2, false);
  });
  /* a row of places with lines between them, and cars in some */
  const line = (a, b, c, d, full, deep = 5.4) => {
    const l = Math.sqrt((c - a) * (c - a) + (d - b) * (d - b));
    const [ux, uz] = [(c - a) / l, (d - b) / l];
    for (let u = -1.45; u < l + 1.5; u += 2.9) {
      D.lines.push(['white', 0.11, a + ux * u - (uz * -deep) / 2, b + uz * u + (ux * -deep) / 2, a + ux * u - (uz * deep) / 2, b + uz * u + (ux * deep) / 2]);
    }
    if (full) {
      K.row(a, b, c, d, -uz, ux, 2.9, full);
    }
  };
  for (const [x, full] of [[296, 0.7], [312, 0.5], [328, 0]]) {
    line(x, 60, x, 128, full);
  }
  for (const [x, full] of [[362, 0.4], [378, 0.6], [394, 0.3], [410, 0]]) {
    line(x, -6, x, 60, full);
  }
  line(312, 196, 392, 196, 0.6);
  line(312, 212, 380, 212, 0.4);
  line(312, 180, 400, 180, 0);
  line(404, 408, 560, 299, 0.5);
  line(413, 421, 569, 312, 0.5);
  line(424, 436, 570, 334, 0.3);
  line(250, 508, 380, 420, 0.4);
  line(112, 440, 112, 520, 0.6);
}
