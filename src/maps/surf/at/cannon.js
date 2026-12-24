/*
 * at/cannon.js: Cannon Reef. The wave everybody has seen a picture of, and
 * the picture is always taken from the sand: a square green barrel a stone's
 * throw off a steep golden beach, with a crowd sat up the slope of it like a
 * grandstand, a scaffold with the judges in it, a row of timber houses with
 * verandas in the palms behind, and a long green ridge behind those.
 *
 * The reef, the shore, the houses, the road and the ridge are where they are
 * (../real/cannon.js). What is here is the light, the winter's sand, the day
 * of the contest and what grows.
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

import { tent } from '../../downhill/build.js';
import { Pole } from '../../northpole/frame.js';
import { SURF_SPOTS } from '../../registry.js';
import { buildBreak } from '../build.js';
import { KIND, hash, sheet } from '../ground.js';
import real from '../real/cannon.js';
import { Shore, boulderSolid, cellAt } from '../shore.js';
import { SPOTS } from '../spots.js';

const ID = 'surfcannon';

/*
 * AN HOUR OF SUN LEFT. It goes down along the beach here in winter, over the
 * sea and to the left of anybody looking at the wave: so it is behind the
 * lip and comes through it, it lights the fronts of the houses, and every
 * fold of the ridge has a dark side.
 */
const SKY = {
  sun: { color: 0xffce7a, intensity: 3.5, at: [-30, 27, 52], soft: 1 },
  fill: { color: 0x93a8f2, intensity: 0.95, at: [40, 34, -34] },
  bounce: { color: 0xf0c890, intensity: 0.45, at: [-20, -16, 20] },
  hemi: { sky: 0xcfdcff, ground: 0xc8a878, intensity: 1.35 },
  fog: { color: 0xeedcb8, near: 2, far: 2.6 },
  sky: {
    top: 0x2a6cc0, mid: 0x7fbce4, haze: 0xffe8b8, bands: 26,
    cloud: 0xfff0d4, cloudOpacity: 0.95, cloudShade: 0xb9b2da, cloudShadeOpacity: 0.6,
  },
  hills: { far: 0xc8c0b8, near: 0x9fae9c },
  grade: { shadowTint: 0xb8b8ea, lightTint: 0xfff0d2, saturation: 1.18, lift: 0.004, vignette: 0.16, warmth: 0.06 },
  air: 0xffe0a0,
};

const LOOK = {
  near: {
    grassLit: 0x9cbc58, grass: 0x74aa4a, grassDeep: 0x50904a, leafLit: 0x66a850, leaf: 0x37794a, leafDeep: 0x205640, sand: 0xf4e8d0, sandDeep: 0xdcc7a0, rockLit: 0x5c5450, rock: 0x3e3a40, road: 0x6e6a72, roadEdge: 0xb8a886,
  },
  far: {
    low: 0x7ab04c, lowDeep: 0x549044, leafLit: 0x5a9a48, leaf: 0x2f6c44, high: 0x4a8a4c, highDeep: 0x2c6248, rockLit: 0x8a7258, rock: 0x64524c,
  },
  bare: 1.9,
  wet: 1.6,
  sandWet: 0.75,
  shade: 0x4a4a74,
  woods: [14, 900],
  tops: 900,
  crag: 1.9,
  patch: 520,
};

/* The contest: at the top of the sand, where the barrel is looked into. */
export const STAND = { x: 184, z: -112, w: 5, l: 10.5 };

/* Where the land comes out of the sea, smoothed, by the metre of the shore. */
function shoreLine(coast) {
  const raw = [];
  for (let z = -1040; z <= 1040; z += 8) {
    let x = 75;
    while (x < 215 && coast.floor(x, z) < 0.15) {
      x += 1;
    }
    raw.push(x);
  }
  const at = (i) => raw[Math.max(0, Math.min(raw.length - 1, i))];
  const soft = raw.map((_, i) => (at(i - 3) + at(i - 2) * 2 + at(i - 1) * 3 + at(i) * 4 + at(i + 1) * 3 + at(i + 2) * 2 + at(i + 3)) / 16);
  return (z) => {
    const u = Math.max(0, Math.min(soft.length - 1.001, (z + 1040) / 8));
    const i = Math.floor(u);
    return soft[i] + (soft[i + 1] - soft[i]) * (u - i);
  };
}

/*
 * THE WINTER'S SAND. The survey has the beach as a summer leaves it, flat as
 * a road. The swell that makes this wave stacks it up: a face you slide down,
 * cut into scallops, a crest, and then a slope up to the hedge. That is what
 * the crowd sits on.
 */
const built = (z) => 13 * Math.exp(-(((z + 20) / 170) ** 2));
function winterSand(coast, shore) {
  for (const g of coast.grids) {
    for (let j = 1; j + 1 < g.nz; j += 1) {
      const z = g.z0 + j * g.step;
      const s = shore(z) - built(z);
      const scallop = 2.6 * Math.sin(z / 5.3 + Math.sin(z / 31));
      for (let i = 1; i + 1 < g.nx; i += 1) {
        const x = g.x0 + i * g.step;
        if (x > 213) {
          break;
        }
        const d = x - s + scallop * Math.max(0, 1 - Math.abs(x - s - 6) / 26);
        const o = j * g.nx + i;
        if (d <= -14) {
          continue;
        }
        const h = d < 0 ? 0.16 * d : 3.7 * (1 - Math.exp(-d / 17)) + 0.021 * d;
        g.H[o] = Math.max(g.H[o], h);
      }
    }
  }
  /* and what the map calls bare shore is under it, but for the lava that
   * sticks out down the beach */
  const C = coast.kinds;
  for (let j = 0; j < C.nz; j += 1) {
    const z = C.z0 + (j + 0.5) * C.step;
    const s = shore(z) - built(z);
    const lava = Math.min(1, Math.max(0, (z - 120) / 200)) * 0.75;
    for (let i = 0; i < C.nx; i += 1) {
      const x = C.x0 + (i + 0.5) * C.step;
      const o = j * C.nx + i;
      if (x < 206 && (C.k[o] === KIND.paved || C.k[o] === KIND.sand || x < s + 58)) {
        const d = x - s;
        const n = hash(Math.floor(x / 11), Math.floor(z / 14), 3);
        C.k[o] = d < 9 + 14 * n && n < lava ? KIND.rock : KIND.sand;
      }
    }
  }
}

/*
 * And the sea is told of it: the depths it draws its shallows and its shore
 * foam from (../sea.js) with the sand that has been put there, packed again
 * as ../ground.js unpacks them.
 */
function sandInSea(bed, shore) {
  const { n, x0, z0, size } = bed;
  const q = sheet(bed.d, n, n, 1);
  for (let j = 0; j < n; j += 1) {
    const s = shore(z0 + ((j + 0.5) * size) / n);
    for (let i = 0; i < n; i += 1) {
      const d = x0 + ((i + 0.5) * size) / n - s;
      if (d > -26 && d < 40) {
        q[j * n + i] = Math.min(q[j * n + i], 255 * Math.sqrt(Math.max(0, -0.11 * d) / 40));
      }
    }
  }
  let out = '';
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const at = (a, b) => (a < 0 || b < 0 ? 0 : Math.round(q[b * n + a]));
      const v = at(i, j) - (i && j ? at(i - 1, j) + at(i, j - 1) - at(i - 1, j - 1) : at(i - 1, j) + at(i, j - 1));
      let u = v < 0 ? -v * 2 - 1 : v * 2;
      for (; u > 127; u = Math.floor(u / 128)) {
        out += String.fromCharCode((u % 128) + 128);
      }
      out += String.fromCharCode(u);
    }
  }
  return btoa(out);
}

/*
 * A HOUSE ON THE BEACH: board walls, a deep veranda on every floor toward the
 * sea, doors of glass under it, a low roof with a wide eave. `a` is half its
 * front and `b` half its depth, `turn` the way it looks (radians from +x).
 */
function beachHouse(S, x, z, a, b, turn, o) {
  const { R, low } = S;
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const feet = [[-b, -a], [b, -a], [b, a], [-b, a]].map(([u, v]) => S.coast.floor(x + u * c - v * s, z + u * s + v * c));
  const y = Math.max(...feet) + 0.45;
  const foot = Math.min(...feet) - 0.8 - y;
  const T = S.turned(x, y, z, turn);
  const p = Math.min(3, b * 0.42);
  const f = b - p;
  const storey = 2.95;
  const h = o.floors * storey;
  const { wall, trim, roof } = o;
  T.box('dhWallStone', -b, foot, -a, b, 0, a);
  T.box(wall, -b, 0, -a, f, h, a);
  for (let k = 0; k < o.floors; k += 1) {
    const at = k * storey;
    if (k) {
      T.box(trim, f - 0.05, at - 0.24, -a, b, at, a, true);
    }
    const n = Math.max(3, Math.round(a / 1.7));
    for (let i = 0; i <= n; i += 1) {
      const v = -a + 0.1 + (i * (a * 2 - 0.2)) / n;
      T.box(trim, b - 0.22, at, v - 0.08, b - 0.06, at + storey - 0.2, v + 0.08);
    }
    /* the rail, open where the steps come up */
    const gap = k ? -1 : Math.floor(n / 2);
    for (let i = 0; i < n; i += 1) {
      if (i === gap) {
        continue;
      }
      const v0 = -a + 0.1 + (i * (a * 2 - 0.2)) / n;
      const v1 = -a + 0.1 + ((i + 1) * (a * 2 - 0.2)) / n;
      T.box(trim, b - 0.18, at + 0.92, v0, b - 0.08, at + 1.02, v1, true);
      T.box(trim, b - 0.16, at + 0.12, v0, b - 0.1, at + 0.2, v1, true);
      for (let q = 1; q < (low || o.plain ? 1 : 6); q += 1) {
        const v = v0 + ((v1 - v0) * q) / 6;
        T.pane(trim, '+u', b - 0.13, v - 0.03, at + 0.2, v + 0.03, at + 0.92, 0);
        T.face(trim, [b - 0.14, at + 0.2, v - 0.03], [b - 0.14, at + 0.2, v + 0.03], [b - 0.14, at + 0.92, v + 0.03], [b - 0.14, at + 0.92, v - 0.03]);
      }
    }
    /* the glass, in white frames, one or two of them lit for the evening */
    const m = Math.max(2, Math.round(a / 1.9));
    for (let i = 0; i < m; i += 1) {
      const v = -a + ((i + 0.5) * a * 2) / m;
      const w = Math.min(1.25, a / m - 0.25);
      T.pane(trim, '+u', f, v - w - 0.12, at + 0.04, v + w + 0.12, at + 2.42, 0.03);
      T.pane(R.chance(0.28) ? 'dhWindowLit' : 'dhWindow', '+u', f, v - w, at + 0.1, v + w, at + 2.3, 0.07);
      T.pane(trim, '+u', f, v - 0.05, at + 0.1, v + 0.05, at + 2.3, 0.1);
    }
    for (const side of ['+v', '-v']) {
      const q = Math.max(1, Math.round((b + f) / 3.6));
      for (let i = 0; i < q; i += 1) {
        const u = -b + ((i + 0.5) * (b + f)) / q;
        if (!low) {
          T.pane(trim, side, a, u - 0.72, at + 0.9, u + 0.72, at + 2.2, 0.03);
        }
        T.pane(R.chance(0.15) ? 'dhWindowLit' : 'dhWindow', side, a, u - 0.6, at + 1.02, u + 0.6, at + 2.08, 0.07);
      }
    }
  }
  /* the roof: its gable to the sea, or a hip all round */
  const e = 0.85;
  const rise = o.rise * a;
  const drop = (rise * e) / a;
  const t = 0.2;
  for (const q of [1, -1]) {
    const v = q * (a + e);
    const inn = o.hip ? Math.min(b - 0.5, a * 0.9) : -e;
    const flip = (m, ...k) => T.face(m, ...(q > 0 ? k : [k[1], k[0], k[3], k[2]]));
    flip(roof, [-b - e, h - drop + t, v], [b + e, h - drop + t, v], [b - inn, h + rise + t, 0], [-b + inn, h + rise + t, 0]);
    flip(trim, [-b - e, h - drop, v], [b + e, h - drop, v], [b + e, h - drop + t, v], [-b - e, h - drop + t, v]);
    flip('dhCedarDark', [b + e, h - drop, v], [-b - e, h - drop, v], [-b - e, h, q * a], [b + e, h, q * a]);
    const u = q * (b + e);
    if (o.hip) {
      const k = [[u, h - drop + t, a + e], [u, h - drop + t, -a - e], [q * (b - inn), h + rise + t, 0]];
      T.face(roof, ...(q > 0 ? k : [k[1], k[0], k[2]]));
      const g = [[u, h - drop, a + e], [u, h - drop, -a - e], [u, h - drop + t, -a - e], [u, h - drop + t, a + e]];
      T.face(trim, ...(q > 0 ? g : [g[1], g[0], g[3], g[2]]));
      const i = [[u, h - drop, -a - e], [u, h - drop, a + e], [q * b, h, a], [q * b, h, -a]];
      T.face('dhCedarDark', ...(q > 0 ? i : [i[1], i[0], i[3], i[2]]));
    } else {
      const g = q > 0 ? f + 0.02 : -b;
      const k = [[g, h, a], [g, h, -a], [g, h + rise, 0]];
      T.face(wall, ...(q > 0 ? k : [k[1], k[0], k[2]]));
      if (q > 0) {
        T.pane('dhWindow', '+u', f, -0.8, h + 0.35, 0.8, h + Math.max(0.9, rise * 0.5), 0.05);
      }
      for (const w of [1, -1]) {
        const r = [[u, h - drop, w * (a + e)], [u, h + rise, 0], [u, h + rise + t, 0], [u, h - drop + t, w * (a + e)]];
        T.face(trim, ...((q > 0) === (w > 0) ? r : [...r].reverse()));
        const i = [[u, h - drop, w * (a + e)], [u, h + rise, 0], [q > 0 ? f : -b, h + rise, 0], [q > 0 ? f : -b, h - drop, w * (a + e)]];
        T.face('dhCedarDark', ...((q > 0) === (w > 0) ? [...i].reverse() : i));
      }
    }
  }
  /* steps down to the lawn */
  for (let i = 0; i < 4; i += 1) {
    T.box('dhTimber', b + i * 0.34, -0.12 - (i + 1) * 0.2 - 0.3, -0.9, b + (i + 1) * 0.34, -0.12 - i * 0.2, 0.9);
  }
  /* the house is solid and its veranda is not: a quad can go along it */
  const m = (f - b) / 2;
  S.solid(x + m * c, z + m * s, (f + b) / 2, a, turn, y + foot, y + h + rise * 0.5, 'house');
  S.solid(x + ((f + b) / 2) * c, z + ((f + b) / 2) * s, p / 2, a, turn, y + foot, y, 'veranda');
  S.solid(x + ((f + b) / 2 + e / 2) * c, z + ((f + b) / 2 + e / 2) * s, (p + e) / 2, a, turn, y + h - 0.2, y + h + rise * 0.4, 'roof');
  /* the ridge of its roof, and the eaves of it all round */
  S.solid(x, z, o.hip ? Math.max(0.8, b - a * 0.55) : b + e * 0.85, a * 0.45, turn, y + h + rise * 0.45, y + h + rise * 0.9, 'roof');
  S.solid(x, z, b + e * 0.85, a + e * 0.85, turn, y + h - drop, y + h + 0.05, 'eave');
  for (let k = 1; k < o.floors; k += 1) {
    S.solid(x + ((f + b) / 2) * c, z + ((f + b) / 2) * s, p / 2, a, turn, y + k * storey - 0.24, y + k * storey + 1, 'veranda');
  }
  return { T, y, front: b, h };
}

/* A beach umbrella: a pole that leans, eight panels in two colours. */
function umbrella(S, x, z, m, n, r = 1.15) {
  const { R, low } = S;
  const y = S.coast.floor(x, z);
  const a = R.range(0, 6.28);
  const k = R.range(0.1, 0.3);
  const top = [Math.cos(a) * k, 2.15, Math.sin(a) * k];
  const T = S.turned(x, y, z, 0);
  S.B.cyl('dhWhite', [x, y - 0.3, z], [x + top[0], y + 2.2, z + top[2]], 0.025, 5);
  const q = low ? 6 : 8;
  const rim = (i) => {
    const b = (i / q) * Math.PI * 2;
    return [top[0] + Math.cos(b) * r - Math.cos(a) * 0.1, 1.72 - Math.cos(b - a) * k * 0.5, top[2] + Math.sin(b) * r - Math.sin(a) * 0.1];
  };
  for (let i = 0; i < q; i += 1) {
    const p = rim(i);
    const w = rim(i + 1);
    T.face(i % 2 ? m : n, top, w, p);
    T.face(i % 2 ? m : n, top, p, w);
  }
  S.B.hidden(x + top[0] - r * 0.7, y + 1.72, z + top[2] - r * 0.7, x + top[0] + r * 0.7, y + 2.2, z + top[2] + r * 0.7, 'wall', 'umbrella');
}

/* A surfboard: a leaf of three pieces, stood in the sand or lying on it. */
function board(S, x, z, yaw, m, stood = true, l = 1.05, y = S.coast.floor(x, z)) {
  const T = S.turned(x, y, z, yaw);
  const half = [[-1, 0.06], [-0.82, 0.19], [-0.2, 0.27], [0.35, 0.24], [0.8, 0.12], [1, 0.01]];
  for (let i = 0; i + 1 < half.length; i += 1) {
    const [a, p] = half[i];
    const [b, q] = half[i + 1];
    if (stood) {
      const h = (v) => (v + 0.86) * l;
      const t = (v) => (v + 1) * 0.12;
      T.face(m, [t(a) + 0.03, h(a), p], [t(a) + 0.03, h(a), -p], [t(b) + 0.03, h(b), -q], [t(b) + 0.03, h(b), q]);
      T.face(m, [t(a) - 0.03, h(a), -p], [t(a) - 0.03, h(a), p], [t(b) - 0.03, h(b), q], [t(b) - 0.03, h(b), -q]);
    } else {
      T.face(m, [a * l, 0.14, -p], [a * l, 0.14, p], [b * l, 0.14, q], [b * l, 0.14, -q]);
    }
  }
}

function place({ low, coast }) {
  const B = new Pole();
  B.people = [];
  B.pines = [];
  B.rocks = [];
  const was = shoreLine(coast);
  winterSand(coast, was);
  const shore = (z) => was(z) - built(z);
  CANNON.sea.bed.d = sandInSea(real.bed, shore);
  const S = new Shore(coast, B, { low, seed: 1961 });
  const { R } = S;
  const taken = [];
  const take = (x, z, r) => taken.push([x, z, r]);
  const free = (x, z, r) => !taken.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r);

  /* ---- the scaffold: three storeys of pipe and board, open to the sea ---- */
  {
    const { x, z, w, l } = STAND;
    coast.level(x, z, w + 1, l + 1.5, 0, coast.floor(x, z), 9);
    const y0 = coast.floor(x, z);
    const f1 = y0 + 3.1;
    const f2 = y0 + 6.2;
    const x0 = x - w;
    const x1 = x + w;
    const z0 = z - l;
    const z1 = z + l;
    const m = 7;
    for (let i = 0; i <= m; i += 1) {
      const q = z0 + ((z1 - z0) * i) / m;
      for (const a of [x0, x, x1]) {
        B.post('dhMetal', a, q, y0 - 0.6, f2 + (a === x ? 0 : 1.1), 0.05);
      }
      if (i < m) {
        const n = z0 + ((z1 - z0) * (i + 1)) / m;
        for (const [a, b] of [[y0, f1], [f1, f2]]) {
          if (b === f1 || i % 2) {
            B.cyl('dhMetal', [x0, i % 2 ? a : b, q], [x0, i % 2 ? b : a, n], 0.035, 5);
          }
          B.cyl('dhMetal', [x1, i % 2 ? a : b, q], [x1, i % 2 ? b : a, n], 0.035, 5);
        }
      }
    }
    for (const q of [z0, z1]) {
      B.cyl('dhMetal', [x0, y0, q], [x, f1, q], 0.035, 5);
      B.cyl('dhMetal', [x, f1, q], [x1, y0, q], 0.035, 5);
      B.cyl('dhMetal', [x0, f2, q], [x, f1, q], 0.035, 5);
      B.cyl('dhMetal', [x, f1, q], [x1, f2, q], 0.035, 5);
    }
    for (const f of [f1, f2]) {
      B.box('dhTimber', x0 - 0.35, f - 0.16, z0 - 0.35, x1 + 0.35, f, z1 + 0.35);
    }
    /* the front: cloth, in the contest's colours */
    B.deco('dhNavy', x0 - 0.5, f1 - 1.25, z0 - 0.35, x0 - 0.42, f1 + 0.95, z1 + 0.35);
    B.deco('dhYellow', x0 - 0.55, f1 + 0.66, z0 - 0.35, x0 - 0.44, f1 + 0.95, z1 + 0.35);
    B.deco('dhTeal', x0 - 0.55, f1 - 1.25, z0 - 0.35, x0 - 0.44, f1 - 1.02, z1 + 0.35);
    B.deco('dhWhite', x0 - 0.5, f2 - 0.55, z0 - 0.35, x0 - 0.4, f2 + 0.12, z1 + 0.35);
    for (let i = 0; i < 9; i += 1) {
      const q = z0 + 0.9 + i * ((z1 - z0 - 1.8) / 8);
      B.deco(i % 2 ? 'dhTentRed' : 'dhYellow', x0 - 0.54, f1 - 0.72, q - 0.62, x0 - 0.44, f1 + 0.36, q + 0.62);
      B.deco('dhWhite', x0 - 0.58, f1 - 0.36, q - 0.26, x0 - 0.46, f1, q + 0.26);
    }
    B.hidden(x0 - 0.55, f1 - 1.25, z0 - 0.35, x0 - 0.35, f1 + 0.95, z1 + 0.35, 'wall', 'banner');
    /* the judges' floor, on the far half: a box under a peaked cloth, open
     * to the sea from their elbows up */
    const j = z - 0.6;
    B.box('dhWhite', x0, f2, z0, x0 + 0.1, f2 + 1, j);
    B.box('dhWhite', x1 - 1.1, f2, z0, x1 - 1, f2 + 2.7, j);
    B.box('dhWhite', x0, f2, z0, x1 - 1, f2 + 2.7, z0 + 0.1);
    B.box('dhWhite', x0 + 1.2, f2, j - 0.1, x1 - 1, f2 + 2.7, j);
    for (const q of [z0 + 0.06, (z0 + j) / 2, j - 0.06]) {
      B.post('dhWhite', x0 + 0.06, q, f2, f2 + 2.7, 0.06);
    }
    B.box('dhTimber', x0 + 0.3, f2 + 0.94, z0 + 0.3, x0 + 0.9, f2 + 1.02, j - 0.3);
    for (let i = 0; i < 3; i += 1) {
      const q0 = z0 - 0.3 + (i * (j - z0 + 0.6)) / 3;
      const q1 = z0 - 0.3 + ((i + 1) * (j - z0 + 0.6)) / 3;
      const T = S.turned((x0 + x1 - 1) / 2, f2 + 2.7, (q0 + q1) / 2, 0);
      const u = (x1 - 1 - x0) / 2 + 0.6;
      const v = (q1 - q0) / 2;
      const top = [0, 2.1, 0];
      for (const [a, b] of [[[-u, 0, v], [u, 0, v]], [[u, 0, v], [u, 0, -v]], [[u, 0, -v], [-u, 0, -v]], [[-u, 0, -v], [-u, 0, v]]]) {
        T.face(i % 2 ? 'dhTentRed' : 'dhTent', a, b, top);
        T.face('dhTent', b, a, [0, 2.0, 0]);
        T.face(i % 2 ? 'dhTent' : 'dhTentRed', [a[0], -0.4, a[2]], [b[0], -0.4, b[2]], b, a);
      }
    }
    B.hidden(x0 - 0.6, f2 + 2.4, z0 - 0.3, x1 - 0.4, f2 + 3.7, j + 0.3, 'wall', 'tent');
    B.dress(() => {
      for (let i = 0; i < 6; i += 1) {
        B.people.push({ x: x0 + 1.5, y: f2, z: z0 + 1.1 + i * 1.45, cheer: false });
      }
    });
    /* the open half, where a quad goes from, and the cameras on its corner */
    for (const [a, b] of [[[x0, z1], [x1, z1]], [[x1, z1], [x1, j]], [[x0, z1], [x0, j]]]) {
      B.cyl('dhMetal', [a[0], f2 + 1.05, a[1]], [b[0], f2 + 1.05, b[1]], 0.04, 5);
      B.cyl('dhMetal', [a[0], f2 + 0.55, a[1]], [b[0], f2 + 0.55, b[1]], 0.03, 4);
    }
    B.box('dhMetal', x1 - 1.4, f2, z1 - 1.6, x1 - 0.3, f2 + 0.9, z1 - 0.4);
    /* the floor under it: the riders' own, their boards along the wall */
    B.box('dhTent', x1 - 0.1, f1, z0, x1, f1 + 2.5, z1);
    for (let i = 0; i < 9; i += 1) {
      board(S, x1 - 0.5, z0 + 2 + i * 1.9, Math.PI, ['dhWhite', 'dhYellow', 'dhWhite', 'dhTentRed', 'dhTeal'][i % 5], true, 1.05, f1);
    }
    for (let i = 0; i < 8; i += 1) {
      S.folk(x0 + 1 + (i % 3) * 0.7, z0 + 1.6 + i * 2.5, Math.PI + R.range(-0.5, 0.5), i % 3 ? 'stand' : 'look', { y: f1 });
    }
    /* steps up the back of it */
    for (const [f, a, q0] of [[y0, 1, z0 + 1], [f1, -1, z0 + 8.2]]) {
      for (let i = 0; i < 10; i += 1) {
        const q = q0 + a * i * 0.72;
        B.box('dhTimberDark', x1 + 0.4, f + (i + 1) * 0.31 - 0.08, q - 0.36, x1 + 1.5, f + (i + 1) * 0.31, q + 0.36);
      }
      B.cyl('dhMetal', [x1 + 1.5, f + 1.1, q0], [x1 + 1.5, f + 4.1, q0 + a * 7], 0.035, 5);
    }
    B.spawn = { x: x - 0.6, y: f2, z: (j + z1) / 2, deg: 212 };
    take(x, z, 13);
    /* flags down both sides of it, tall feathers stood in the sand */
    const F = ['dhTentRed', 'dhYellow', 'dhTeal', 'dhWhite', 'dhNavy', 'dhOrange'];
    for (let i = 0; i < 16; i += 1) {
      const q = i < 8 ? z0 - 3 - i * 5.5 : z1 + 2.5 + (i - 8) * 6.5;
      const p = x + 7 + (i % 2) * 1.5;
      const y = coast.floor(p, q);
      B.post('dhMetal', p, q, y - 0.4, y + 5.4, 0.03);
      const T = S.turned(p, y, q, Math.PI / 2 + (i % 2 ? 0.7 : -0.5));
      const blade = [[1.4, 0.05], [1.5, 0.72], [4.4, 0.86], [5.1, 0.6], [5.5, 0.05]];
      for (let k = 0; k + 1 < blade.length; k += 1) {
        const [a, b] = blade[k];
        const [c, d] = blade[k + 1];
        T.face(F[i % 6], [0.02, a, 0], [b, a, 0], [d, c, 0], [0.02, c, 0]);
        T.face(F[i % 6], [b, a, 0], [0.02, a, 0], [0.02, c, 0], [d, c, 0]);
      }
    }
  }
  /* the tents behind the ropes, and a tall mast with the day's colours */
  for (let i = 0; i < 9; i += 1) {
    const z = STAND.z - 19 - i * 6.2;
    const x = 189 + (i % 2) * 2 - i * 0.3;
    tent(B, x, z, coast.floor(x, z), 4.6, 4.4, ['dhTent', 'dhTentRed', 'dhTent', 'dhBannerYellow', 'dhTent', 'dhAwning'][i % 6], i % 3 ? {} : { table: 'z0' });
    take(x, z, 4);
  }

  /* ---- the lifeguards' hut: on legs, a ramp up it, a wide flat brim ---- */
  {
    const x = 171;
    const z = -34;
    const y0 = coast.floor(x, z);
    const f = y0 + 2.1;
    for (const a of [-1.3, 1.3]) {
      for (const b of [-1.3, 1.3]) {
        B.post('dhTimber', x + a, z + b, y0 - 0.8, f, 0.11);
      }
    }
    B.cyl('dhTimberDark', [x - 1.3, y0 + 0.2, z - 1.3], [x - 1.3, f, z + 1.3], 0.06, 5);
    B.cyl('dhTimberDark', [x + 1.3, y0 + 0.2, z + 1.3], [x + 1.3, f, z - 1.3], 0.06, 5);
    B.box('dhTimber', x - 2.4, f, z - 1.7, x + 1.6, f + 0.14, z + 1.7);
    const y = f + 0.14;
    B.box('dhYellow', x - 1.2, y, z - 1.4, x + 1.4, y + 1.05, z + 1.4);
    for (const a of [-1.14, 1.34]) {
      for (const b of [-1.34, 1.34]) {
        B.post('dhWhite', x + a, z + b, y + 1, y + 2.3, 0.07);
      }
    }
    B.box('dhWindow', x - 1.1, y + 1.05, z - 1.3, x + 1.3, y + 2.2, z + 1.3);
    B.box('dhTentRed', x - 1.24, y + 0.72, z - 1.44, x + 1.44, y + 0.98, z + 1.44);
    B.box('dhWhite', x - 2.1, y + 2.25, z - 1.9, x + 1.9, y + 2.42, z + 1.9);
    B.prism('dhYellow', 'z', [[x - 1.9, y + 2.42], [x - 0.1, y + 2.95], [x + 1.7, y + 2.42]], z - 1.7, z + 1.7);
    B.prism('dhTimber', 'x', [[z + 1.7, f + 0.14], [z + 1.7, f], [z + 6.4, coast.floor(x, z + 6.4) - 0.1], [z + 6.4, coast.floor(x, z + 6.4) + 0.06]], x - 0.6, x + 0.6);
    for (const p of [x - 0.6, x + 0.6]) {
      B.cyl('dhWhite', [p, y + 0.9, z + 1.7], [p, coast.floor(x, z + 6.2) + 0.9, z + 6.2], 0.035, 5);
    }
    B.post('dhMetal', x - 2.3, z + 1.6, f, y + 5.4, 0.04);
    B.deco('dhTentRed', x - 2.3, y + 4.3, z + 1.6, x - 2.26, y + 5.3, z + 3.1);
    B.deco('dhYellow', x - 2.32, y + 4.3, z + 1.6, x - 2.24, y + 4.8, z + 3.1);
    board(S, x + 1.75, z - 0.6, Math.PI, 'dhYellow', true, 1.6);
    B.people.push({ x: x - 1.8, y, z: z + 0.6, cheer: false });
    take(x, z, 5);
    take(x, z + 5, 2);
    /* no swimming: two red flags down by the water */
    for (const q of [-64, -14, 44]) {
      const p = shore(q) + 17;
      const g = coast.floor(p, q);
      B.post('dhWhite', p, q, g - 0.4, g + 2.4, 0.03);
      B.deco('dhTentRed', p - 0.02, g + 1.7, q, p + 0.02, g + 2.35, q + 0.95);
    }
  }

  /* ---- the front row, each on its own lawn, then what is behind it ---- */
  const WALLS = ['dhSiding', 'dhCedar', 'dhWhite', 'dhSidingBlue', 'dhTimber', 'dhPlasterGreen', 'dhWhite', 'dhPlasterOchre'];
  const ROOFS = ['dhTileGrey', 'dhCedarDark', 'dhRoofGreen', 'dhSlate', 'dhRoofRed', 'dhTileGrey', 'dhRoofGreen'];
  let row = 0;
  coast.houses.forEach((h, i) => {
    if (coast.floor(h.x, h.z) < 1.5) {
      return;
    }
    /* which of its two sides is along the shore */
    const along = Math.abs(Math.sin(h.yaw)) > 0.7;
    const a = along ? h.w : h.d;
    const b = along ? h.d : h.w;
    const front = h.x < 237 && !coast.houses.some((q) => q !== h && q.x < h.x - 6 && Math.abs(q.z - h.z) < a);
    if (front && a < 16) {
      const lean = along ? h.yaw - Math.PI / 2 * Math.sign(h.yaw) : h.yaw;
      const turn = Math.PI + Math.atan(Math.tan(lean));
      const floors = [2, 2, 3, 2, 1, 2, 3][row % 7];
      const at = beachHouse(S, h.x, h.z, Math.max(4.4, a - 0.5), Math.max(5, b), turn, {
        floors, wall: WALLS[(row * 3) % 8], trim: row % 5 === 2 ? 'dhTimber' : 'dhWhite', roof: ROOFS[row % 7], hip: row % 3 === 1, rise: 0.42, plain: Math.abs(h.z + 40) > 180,
      });
      row += 1;
      take(h.x - b - 2, h.z, 2);
      if (Math.abs(h.z) < 200) {
        /* boards against the rail, and somebody up there with a drink */
        const fx = h.x - at.front;
        for (let k = 0; k < 3; k += 1) {
          board(S, fx - 0.5, h.z + a * 0.35 + k * 0.62, 0, ['dhWhite', 'dhYellow', 'dhTeal', 'dhTentRed', 'dhWhite', 'dhOrange'][(row + k) % 6]);
        }
        for (let f = 0; f < floors; f += 1) {
          for (let k = 0; k < 3; k += 1) {
            if (R.chance(0.7)) {
              S.folk(fx + 0.75 + R.range(0, 0.5), h.z + R.range(-0.8, 0.8) * a, turn + R.range(-0.7, 0.7), R.chance(0.2) ? 'cheer' : 'stand', { y: at.y + f * 2.95 });
            }
          }
        }
      }
    } else {
      S.house(h.x, h.z, h.w, h.d, h.yaw, {
        floors: a * b > 500 ? 1 : (h.levels || 1 + (i % 2)), wall: WALLS[(i * 5) % 8], roof: ROOFS[(i * 3) % 7], top: a * b > 500 ? 'hip' : (i % 3 ? 'hip' : 'gable'), pitch: a * b > 500 ? 0.22 : 0.42, eave: 0.7, near: h.x < 260 && Math.abs(h.z) < 260, blank: 0.2, storey: a * b > 500 ? 3.4 : 2.9,
      });
    }
  });

  /* ---- what grows: a hedge along the top of the sand, beach almonds that
   * lean out over it, coconuts over the roofs, and woods to the ridge ---- */
  const housed = (x, z, r) => coast.houses.some((h) => Math.abs(h.x - x) < (Math.abs(Math.sin(h.yaw)) > 0.7 ? h.d : h.w) + r && Math.abs(h.z - z) < (Math.abs(Math.sin(h.yaw)) > 0.7 ? h.w : h.d) + r);
  const HEDGE = { leaf: ['dhJungleLit', 'dhJungle'], spread: 0.95, bare: 0.02, clumps: 3, flat: 0.9, lump: 0.42, out: 0.62 };
  const ROUND = { ...HEDGE, spread: 1.15, clumps: 1 };
  const ALMOND = { leaf: ['dhJungle', 'dhJungleLit'], spread: 0.6, bare: 0.32, clumps: 9, flat: 0.72, lump: 0.36, out: 0.8 };
  for (let z = -600; z < 700; z += low ? 3.4 : 2.2) {
    const x = 206 + 1.6 * Math.sin(z / 7) + R.range(-0.8, 0.8) - (z < -560 ? 30 : 0);
    const y = coast.floor(x, z);
    /* a way down through it from each house */
    if (y < 4 || Math.abs(((z + 1000) % 17) - 8) < 1.6 || Math.abs(z + 61) < 4 || !free(x, z, 1) || Math.abs(z) > 330) {
      continue;
    }
    const near = Math.abs(z + 100) < 34;
    S.tree(x, z, R.range(1.2, 2), near || Math.abs(z + 60) < 70 ? HEDGE : ROUND, near);
  }
  const lean = (x, z, h, near) => {
    const p = { x, y: coast.floor(x, z) - 0.3, z, h, a: Math.PI + R.range(-0.7, 0.7), k: R.range(0.16, 0.36) * h, near, spin: R.range(0, 6.28), deep: R.chance(0.4) };
    S.palms.push(p);
    const c = Math.cos(p.a) * p.k;
    const s = Math.sin(p.a) * p.k;
    B.cap('dhPalmTrunk', [x, p.y, z], [x + c * 0.36, p.y + h * 0.6, z + s * 0.36], 0.24, { draw: false });
    B.cap('dhPalmTrunk', [x + c * 0.36, p.y + h * 0.6, z + s * 0.36], [x + c, p.y + h, z + s], 0.24, { draw: false });
  };
  for (const [x, z] of S.scatter(low ? 40 : 74, [203, 214, -330, 340], 6.4, (x, z, y) => y > 4.6 && !housed(x, z, 0.7) && free(x, z, 1.5))) {
    lean(x, z, R.range(9, 17), Math.abs(z + 70) < 80);
    take(x, z, 1.5);
  }
  for (const [x, z] of S.scatter(low ? 36 : 84, [214, 262, -900, 900], 8, (x, z, y) => y > 3 && coast.kind(x, z) !== KIND.road && !housed(x, z, 1))) {
    S.palm(x, z, R.range(10, 19), Math.abs(z + 100) < 40);
  }
  for (const [x, z] of S.scatter(low ? 12 : 26, [200, 208, -320, 330], 15, (x, z, y) => y > 3.6 && !housed(x, z, 4) && free(x, z, 3.4))) {
    S.tree(x, z, R.range(5.5, 8.5), ALMOND, Math.abs(z + 50) < 110);
  }
  const GREEN = { leaf: ['dhJungle', 'dhJungleLit'], spread: 0.42, bare: 0.18, clumps: 6 };
  const DARK = { leaf: ['dhJungle', 'dhJungleDeep'], spread: 0.4, bare: 0.2, clumps: 6 };
  const BACK = [DARK, GREEN].map((k) => ({ ...k, clumps: 2, out: 0.4 }));
  for (const [x, z] of S.scatter(low ? 110 : 250, [238, 560, -1000, 1000], 9, (x, z, y) => y > 2 && coast.kind(x, z) === KIND.wood && !housed(x, z, 3))) {
    const k = R.chance(0.6) ? 0 : 1;
    S.tree(x, z, R.range(7, 14), x > 300 ? BACK[k] : [DARK, GREEN][k], x < 262 && Math.abs(z + 60) < 90);
  }

  /* ---- the lava, where the winter has not covered it ---- */
  for (const [x, z] of S.scatter(low ? 14 : 24, [80, 190, 150, 460], 8, (x, z) => x < shore(z) + 10 && x > shore(z) - 9)) {
    const r = R.range(1.4, 4.4);
    const h = r * R.range(0.35, 0.7);
    const y = Math.max(-0.7, coast.floor(x, z) - 0.4);
    B.rocks.push({ x, y, z, r, h, m: 'dhBasalt', spin: R.range(0, 6.28), chunk: cellAt(x, z) });
    boulderSolid(B, B.rocks[B.rocks.length - 1]);
  }

  /* ---- the beach: everybody sat up the slope of it, looking one way ---- */
  const LOOKS = [20, 0];
  const facing = (x, z) => Math.atan2(LOOKS[1] - z, LOOKS[0] - x);
  const TOWELS = ['dhTentRed', 'dhYellow', 'dhTeal', 'dhWhite', 'dhOrange', 'dhLaundryBlue', 'dhLaundryPink', 'dhNavy', 'dhPurple'];
  const heart = (z) => Math.exp(-(((z + 46) / 84) ** 2));
  /* who is drawn with half the cuts: whoever is off where the quads go */
  const plain = (x, z) => z < -106 || z > -42 || x < shore(z) + 24;
  /* packed where the barrel ends and thin a hundred paces either side of it */
  const spots = S.scatter(low ? 90 : 300, [124, 198, -190, 190], 1.75, (x, z) => {
    const d = x - shore(z);
    return d > 19 && d < 84 && R.chance((heart(z) ** 1.6) * (d < 52 ? 1 : 0.5) + 0.03) && free(x, z, 1.3);
  });
  spots.forEach(([x, z], i) => {
    const yaw = facing(x, z) + R.range(-0.35, 0.35);
    const T = S.turned(x, coast.floor(x, z), z, yaw);
    if (i % 3 !== 2) {
      /* the towel lies on the slope, whichever way that goes */
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const at = (u, v) => [u, coast.floor(x + u * c - v * s, z + u * s + v * c) - T.y + 0.05, v];
      T.face(TOWELS[(i * 5) % 9], at(-0.9, -0.55), at(-0.9, 0.85), at(1.05, 0.85), at(1.05, -0.55));
    }
    const pair = R.chance(0.6);
    const far = plain(x, z);
    S.folk(x, z, yaw, R.chance(0.35) ? 'lean' : 'sit', { far });
    if (pair) {
      const v = 0.72;
      S.folk(x - Math.sin(yaw) * v, z + Math.cos(yaw) * v, yaw + R.range(-0.2, 0.2), R.chance(0.35) ? 'lean' : 'sit', { far });
    }
    if (i % 5 === 0) {
      board(S, x - Math.cos(yaw) * 1.5, z - Math.sin(yaw) * 1.5, yaw, TOWELS[(i * 7) % 6], i % 2 === 0);
    }
    if (i % 7 === 3) {
      T.box('dhWhite', -0.8, -0.05, 1.1, -0.3, 0.34, 1.75);
      T.box('dhTeal', -0.82, 0.34, 1.08, -0.28, 0.42, 1.77);
    }
    take(x, z, 0.9);
  });
  for (const [x, z] of S.scatter(low ? 12 : 26, [140, 196, -98, 110], 6, (x, z) => x - shore(z) > 30 && free(x, z, 0.6))) {
    const k = R.int(0, 5);
    umbrella(S, x, z, ['dhTentRed', 'dhYellow', 'dhTeal', 'dhNavy', 'dhOrange', 'dhRed'][k], 'dhWhite');
  }
  /* up on their feet: down at the edge of the wet, and along the hedge */
  for (const [x, z] of S.scatter(low ? 34 : 96, [116, 204, -190, 170], 1.6, (x, z) => {
    const d = x - shore(z);
    return ((d > 13 && d < 21) || (x > 197 && x < 203)) && R.chance(heart(z) + 0.06) && free(x, z, 0.6);
  })) {
    S.folk(x, z, facing(x, z) + R.range(-0.4, 0.4), R.pick(['stand', 'look', 'stand', 'look', 'cheer']), { far: plain(x, z) });
  }
  /* the ones who are at work: a long lens each, in a row at the edge */
  for (let i = 0; i < 13; i += 1) {
    const z = -78 + i * 3.4 + R.range(-0.8, 0.8);
    const x = shore(z) + 14 + R.range(-0.8, 1.6);
    const y = coast.floor(x, z);
    const yaw = facing(x, z) + R.range(-0.2, 0.2);
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    for (let k = 0; k < 3; k += 1) {
      const a = yaw + k * 2.094;
      B.cyl('dhIron', [x + Math.cos(a) * 0.42, y - 0.1, z + Math.sin(a) * 0.42], [x, y + 1.42, z], 0.018, 4);
    }
    B.cyl('dhIron', [x - c * 0.22, y + 1.5, z - s * 0.22], [x + c * 0.1, y + 1.5, z + s * 0.1], 0.075, 7);
    B.cyl('dhWhite', [x + c * 0.1, y + 1.5, z + s * 0.1], [x + c * 0.72, y + 1.54, z + s * 0.72], 0.06, 8, 0.095);
    B.cyl('dhIron', [x + c * 0.72, y + 1.54, z + s * 0.72], [x + c * 0.86, y + 1.55, z + s * 0.86], 0.105, 8);
    B.hidden(x - 0.3, y, z - 0.3, x + 0.3, y + 1.6, z + 0.3, 'wall', 'camera');
    S.folk(x - c * 0.5, z - s * 0.5, yaw, 'look', { y: coast.floor(x - c * 0.5, z - s * 0.5) });
  }
  /* and the crowd that moves, close round the scaffold and the hut */
  B.dress(() => {
    for (const [x, z] of S.scatter(42, [160, 200, -170, 20], 1.4, (x, z) => x - shore(z) > 24 && free(x, z, 0.7))) {
      B.people.push({ x, y: coast.floor(x, z), z, cheer: R.chance(0.4) });
    }
  });
  for (const p of B.people) {
    B.cap('dhNavy', [p.x, p.y + 0.24, p.z], [p.x, p.y + 1.5, p.z], 0.22, { kind: 'wall', name: 'spectator', draw: false });
  }

  /* ---- the highway, with everybody's cars along it ---- */
  const CARS = ['dhWhite', 'dhTentRed', 'dhMetal', 'dhNavy', 'dhTeal', 'dhYellow', 'dhIron', 'dhPlasterBlue'];
  for (let i = 0; i < (low ? 14 : 44); i += 1) {
    const z = -330 + i * (low ? 45 : 15) + R.range(-3, 3);
    let x = 262;
    while (x < 300 && coast.kind(x, z) !== KIND.road) {
      x += 1;
    }
    if (x >= 300 || housed(x - 4.5, z, 1)) {
      continue;
    }
    S.car(x - 4.2, z, Math.PI / 2 + (i % 2 ? Math.PI : 0) + R.range(-0.05, 0.05), CARS[(i * 3) % 8], i % 4 === 1);
  }

  /* ---- who is out: the pack on the shoulder, and two skis past them ---- */
  const fleet = [
    { kind: 'mark', x: 10, z: -130, yaw: 0.2 },
    { kind: 'mark', x: -40, z: -90, yaw: 1.3 },
    { kind: 'ski', x: -6, z: -96, roam: { r: 22, speed: 5 }, paint: 0 },
    { kind: 'ski', x: -150, z: -70, roam: { r: 30, speed: 6 }, paint: 0 },
  ];
  for (let i = 0; i < 15; i += 1) {
    fleet.push({
      kind: 'sitter', x: -118 + (i % 5) * 8 + R.range(-3, 3), z: -4 + Math.floor(i / 5) * 13 + (i % 5) * -5 + R.range(-3, 3), yaw: 3.14 + R.range(-0.7, 0.7), paint: i % 6,
    });
  }
  const watch = [];
  for (let z = -60; z < 80; z += 14) {
    watch.push({ x: 20 - z * 0.6, z, hx: 0, hz: 0 });
  }
  return {
    B, parts: B.P.list || B.P.parts || [], ground: coast, spawn: B.spawn, watch, people: B.people, fleet, draw: (kit) => S.draw(kit, low),
  };
}

const CANNON = {
  id: ID,
  name: 'Cannon Reef',
  docId: SURF_SPOTS[ID],
  spot: SPOTS[ID],
  sky: SKY,
  real,
  place,
  look: LOOK,
  ribs: 1.5,
  rough: { face: 0.8, roll: 0.35 },
  rim: Object.assign([0xb4b4b0, 0xc8c4b8, 0xdcd2bc], { calm: 9 }),
  air: { near: 420, far: 9000 },
  cull: 1300,
  /* trade wind clouds, and not in the places the other islands have them */
  clouds: { turn: 3.2 },
  sea: {
    sky: { sunColor: 0xffdc8a, low: 0xc4e4d4, high: 0x4f9fdc, mist: 0.07, near: 480, far: 10000 },
    ink: { deep: 0x0b4468, navy: 0x0f6488, blue: 0x128ca0, teal: 0x1cb8b0, green: 0x5fe0bc, glow: 0xf0f8a8, foam: 0xfff8e6, foamShade: 0xb4c8e4 },
    bed: { dye: 0.15, surge: 0.8, edge: 0.7, foam: 0.12, shoal: 0x18a4b0, shoalLit: 0x4fd8c8, coral: 0x3a8a80, floor: 0xd8ecc0 },
  },
  light: {
    points: [[184, 10, -112], [205, 8, 0], [212, 8, 120], [212, 8, -240]].map(([x, y, z]) => ({ x, y, z })), low: -4, high: 34, mist: 0.1,
  },
  cardLens: { eye: [92, 17, -138], at: [116, 1, 30] },
  attract: { at: [70, 22, -60], wide: 110, deep: 100 },
};

export const CARD_LENS = CANNON.cardLens;
export const buildMap = (shell, onProgress, options) => buildBreak(CANNON, shell, onProgress, options);
