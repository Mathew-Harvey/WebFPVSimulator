/*
 * dhours.js: PIC DE L'OURS, what a person has to say about the track that
 * dhours.data.js measures and dhours.place.js furnishes: what each stretch of
 * it is made of, what was built on it after the survey, who stands where.
 *
 * A French one, off a bare southern peak over a town: down a green ramp, twice
 * under the stone arches of a red funicular, over white limestone, off two
 * plank bridges, straight down a wall of orange clay, along a ledge in a
 * planted wood, over two forest roads into the dark, down a stony gully, and
 * off a scaffold over the last lane into a field at the edge of the houses.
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

import data from './dhours.data.js';
import surveyed from './dhours.place.js';
import flights from './dhours.run.js';
import { gable } from './gable.js';

/* The edge of the town nearest the finish, which the first list left out:
 * [height, roof, four corners], whole decimetres. */
const EDGE = [
  [66, 0, -3344, -4417, -3296, -4431, -3250, -4271, -3298, -4257],
  [70, 0, -5093, -954, -5021, -945, -5044, -767, -5116, -777],
  [69, 0, -4640, -3561, -4625, -3661, -4501, -3642, -4516, -3543],
  [68, 0, -4650, -867, -4732, -878, -4715, -1000, -4633, -989],
  [68, 0, -5447, -2298, -5454, -2225, -5601, -2241, -5593, -2313],
  [65, 0, -3344, -3978, -3374, -4026, -3259, -4097, -3229, -4049],
  [65, 0, -3266, -4939, -3215, -4936, -3222, -4790, -3273, -4792],
  [70, 0, -3185, -4512, -3233, -4507, -3264, -4776, -3217, -4782],
  [81, 0, -4047, -3795, -3955, -3781, -4011, -3426, -4103, -3440],
  [66, 0, -3401, -3930, -3357, -3958, -3270, -3820, -3315, -3792],
  [82, 0, -4242, -3829, -4257, -3735, -4629, -3792, -4615, -3886],
  [82, 0, -4077, -3360, -4091, -3269, -4483, -3330, -4469, -3422],
  [67, 0, -3173, -4265, -3123, -4279, -3071, -4098, -3120, -4083],
  [109, 0, -4777, -2058, -4508, -2014, -4585, -1541, -4855, -1585],
  [68, 0, -3230, -4488, -3183, -4501, -3126, -4298, -3173, -4285],
  [81, 0, -5420, 3701, -5601, 3720, -5620, 3532, -5439, 3513],
  [80, 0, -5462, 3412, -5574, 3422, -5601, 3138, -5489, 3128],
  [72, 0, -5137, 1854, -5081, 1803, -4928, 1971, -4983, 2022],
  [66, 0, -5436, -4628, -5496, -4632, -5484, -4772, -5425, -4767],
  [98, 0, -4984, -4575, -5219, -4602, -5179, -4958, -4944, -4931],
  [98, 0, -5244, -4192, -5009, -4165, -5050, -3809, -5285, -3835],
];
const place = { ...surveyed, buildings: [...surveyed.buildings, ...EDGE] };

/* `way` turned a quarter to the left, and a place u along it and v across. */
const left = ([x, z]) => [z, -x];
const back = ([x, z]) => [-x, -z];
const spot = (x, z, way, u, v) => [x + way[0] * u + way[1] * v, z + way[1] * u - way[0] * v];
const unit = (x, z) => {
  const l = Math.sqrt(x * x + z * z) || 1;
  return [x / l, z / l];
};

/* What was built after the survey, or that a survey looks straight through:
 * so many metres more every half metre from s on. */
const laid = (s, ups) => ups.map((up, i) => ({
  s0: s + (i - 1) / 2, s1: s + (i + 1) / 2, up, t0: 0.5, t1: 0.5,
}));

/* Four corners as two triangles that face the way n points. */
function quad(pos, a, b, c, d, n) {
  const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [vx, vy, vz] = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
  const out = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2];
  if (out >= 0) {
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  } else {
    pos.push(...c, ...b, ...a, ...d, ...c, ...a);
  }
}

/* ------------------------------------------------------------------ */
/* The funicular                                                       */
/* ------------------------------------------------------------------ */

/* Its line off the maps: out of the upper station, over the viaduct, down
 * its cutting to where it goes into the hill. */
const RAIL = { x: 347.4, z: 336, way: unit(-24.5, -12.3), station: 6, foot: 101 };

/* A CAR of it: four compartments stepped down the slope, red over cream. */
function car(B, top, x, z, way, mid) {
  const step = 2.2;
  for (let k = 0; k < 4; k += 1) {
    const u = mid + (k - 1.5) * step;
    const y = top(u) + 0.95;
    const [cx, cz] = spot(x, z, way, u, 0);
    B.slab('dhRed', cx, y, cz, way, step - 0.02, 0.98, 2.3, { name: 'funicular' });
    B.slab('dhPlaster', cx, y + 0.72, cz, way, step, 0.16, 2.34, { solid: false });
    B.slab('dhWindow', cx, y + 0.98, cz, way, step - 0.3, 0.86, 2.2, { name: 'funicular' });
    B.slab('dhRed', cx, y + 1.84, cz, way, step, 0.3, 2.34, { name: 'funicular' });
    B.slab('dhPlaster', cx, y + 2.14, cz, way, step + 0.16, 0.1, 2.5, { solid: false });
    for (const e of [step / 2 - 0.09, -step / 2 + 0.09]) {
      const p = spot(x, z, way, u + e, 0);
      B.slab('dhRed', p[0], y + 0.98, p[1], way, 0.16, 0.86, 2.28, { solid: false });
    }
    for (const v of [1.17, -1.17]) {
      const p = spot(x, z, way, u, v);
      B.slab('dhRed', p[0], y + 0.98, p[1], way, 0.12, 0.86, 0.05, { solid: false });
    }
  }
  for (const v of [0.72, -0.72]) {
    const [a, b] = [spot(x, z, way, mid - 4.3, v), spot(x, z, way, mid + 4.3, v)];
    B.bar('dhIron', [a[0], top(mid - 4.3) + 0.5, a[1]], [b[0], top(mid + 4.3) + 0.5, b[1]], 0.2, { name: 'funicular' });
  }
}

/* THE VIADUCT: grey rubble, three arches of dressed stone, the track over
 * them as steep as a stair, and the trail through the first and the last. */
function viaduct(B, K) {
  const { R, course, ground } = K;
  const { x, z, way } = RAIL;
  const across = left(way);
  /* where the trail goes under it, and how high it is there */
  const under = (s0, s1) => {
    let best = null;
    for (let s = s0; s < s1; s += 0.1) {
      const p = K.at(s, 0);
      const v = (p.x - x) * across[0] + (p.z - z) * across[1];
      if (!best || v * v < best.v * best.v) {
        best = { s, v, u: (p.x - x) * way[0] + (p.z - z) * way[1], y: course.surf(s) };
      }
    }
    return best;
  };
  const [A, C] = [under(70, 84), under(103, 114)];
  const RISE = 4.0;
  const fall = (A.y - C.y) / (C.u - A.u);
  const line = (u) => A.y + RISE - fall * (u - A.u);
  const land = (u) => {
    let g = 0;
    for (const e of [-3, 0, 3]) {
      g += ground.land(...spot(x, z, way, u + e, 0)) / 3;
    }
    return g + 0.4;
  };
  const top = (u) => Math.max(line(u), land(u));
  const HALF = 1.8;
  /* [middle, half its width, how far under the rails its crown is, the sill
   * its curve springs from under that] */
  const mid = (A.u + C.u) / 2;
  const arches = [[A.u, 2.25], [mid, 1.75], [C.u, 2.65]];
  const END = C.u + 15;
  /* the under side of the wall at u, or null where it stands on the ground */
  const soffit = (u) => {
    for (const [c, r] of arches) {
      const d = u - c;
      if (d > -r && d < r) {
        const crown = line(c) - 0.75;
        return crown - 2.2 * (1 - Math.sqrt(1 - (d * d) / (r * r)));
      }
    }
    return null;
  };
  const cuts = [RAIL.station, END];
  for (const [c, r] of arches) {
    for (let k = -10; k <= 10; k += 1) {
      /* closer together towards the spring, where the curve is steep */
      const t = k / 10;
      cuts.push(c + r * 0.9999 * (t * (1.5 - 0.5 * t * t)));
    }
  }
  for (let u = RAIL.station; u < END; u += 1.5) {
    cuts.push(u);
  }
  cuts.sort((a, b) => a - b);
  const wall = [];
  const ring = [];
  const cap = [];
  const P = (u, v, y) => {
    const [a, b] = spot(x, z, way, u, v);
    return [a, y, b];
  };
  const floor = (u, v) => ground.land(...spot(x, z, way, u, v)) - 0.8;
  for (let k = 0; k + 1 < cuts.length; k += 1) {
    const [a, b] = [cuts[k], cuts[k + 1]];
    if (b - a < 1e-4) {
      continue;
    }
    const m = (a + b) / 2;
    const open = soffit(m) !== null;
    const [ta, tb] = [line(a) - 0.12, line(b) - 0.12];
    for (const s of [1, -1]) {
      const v = s * HALF;
      const n = [across[0] * s, 0, across[1] * s];
      const lo = (u) => (open ? (soffit(u) === null ? line(m) - 2.95 : soffit(u)) : Math.min(floor(u, v), ta - 0.1));
      quad(wall, P(a, v, lo(a)), P(b, v, lo(b)), P(b, v, tb), P(a, v, ta), n);
      /* the string course and the low wall over it */
      const w = s * (HALF + 0.1);
      quad(cap, P(a, w, ta - 0.02), P(b, w, tb - 0.02), P(b, w, tb + 0.3), P(a, w, ta + 0.3), n);
      quad(cap, P(a, w, ta + 0.3), P(b, w, tb + 0.3), P(b, w - s * 0.4, tb + 0.3), P(a, w - s * 0.4, ta + 0.3), [0, 1, 0]);
      quad(cap, P(a, w, ta - 0.02), P(b, w, tb - 0.02), P(b, w - s * 0.1, tb - 0.02), P(a, w - s * 0.1, ta - 0.02), [0, -1, 0]);
      quad(cap, P(a, w - s * 0.4, ta - 0.1), P(b, w - s * 0.4, tb - 0.1), P(b, w - s * 0.4, tb + 0.3), P(a, w - s * 0.4, ta + 0.3), [-n[0], 0, -n[2]]);
    }
    quad(wall, P(a, HALF, ta), P(b, HALF, tb), P(b, -HALF, tb), P(a, -HALF, ta), [0, 1, 0]);
    if (open) {
      const [ya, yb] = [soffit(a) ?? soffit(m), soffit(b) ?? soffit(m)];
      quad(wall, P(a, HALF, ya), P(b, HALF, yb), P(b, -HALF, yb), P(a, -HALF, ya), [0, -1, 0]);
    }
  }
  /* the arches' own stones, a hand proud of the wall, and their cheeks */
  for (const [c, r] of arches) {
    const crown = line(c) - 0.75;
    const at = (t, out) => {
      /* t from -1 to 1 round the curve, by a half circle's own points */
      const q = 1 - t * t;
      const [cu, su] = [(2 * t) / (1 + t * t), q / (1 + t * t)];
      return [c + cu * (r + out), crown - 2.2 + su * (2.2 + out)];
    };
    const n = 13;
    for (let k = 0; k < n; k += 1) {
      const [t0, t1] = [-1 + (2 * k) / n + 0.012, -1 + (2 * (k + 1)) / n - 0.012];
      const [a, b, d, e] = [at(t0, 0), at(t1, 0), at(t1, 0.46), at(t0, 0.46)];
      for (const s of [1, -1]) {
        const v = s * (HALF + 0.07);
        const f = [across[0] * s, 0, across[1] * s];
        quad(ring, P(a[0], v, a[1]), P(b[0], v, b[1]), P(d[0], v, Math.min(d[1], line(d[0]) - 0.15)), P(e[0], v, Math.min(e[1], line(e[0]) - 0.15)), f);
        quad(ring, P(a[0], v, a[1]), P(b[0], v, b[1]), P(b[0], v - s * 0.07, b[1]), P(a[0], v - s * 0.07, a[1]), [0, -1, 0]);
      }
    }
    for (const s of [1, -1]) {
      const u = c + s * r;
      const y = crown - 2.2;
      const g = Math.min(floor(u, HALF), floor(u, -HALF));
      if (y > g) {
        quad(wall, P(u, HALF, g), P(u, -HALF, g), P(u, -HALF, y), P(u, HALF, y), [-way[0] * s, 0, -way[1] * s]);
      }
    }
  }
  B.raw('dhWallStone', wall);
  B.raw('dhRockWhite', ring);
  B.raw('dhStone', cap);
  /* and as something to hit: posts of it, each from the ground or from over
   * the hole to under the rails */
  for (let u = RAIL.station + 0.25; u < END; u += 0.5) {
    const s = soffit(u);
    const g = s === null ? ground.land(...spot(x, z, way, u, 0)) - 1 : Math.min(soffit(u - 0.2) ?? s, soffit(u + 0.2) ?? s, s) + 0.05;
    const t = line(u) + 0.1;
    if (t > g + 0.1) {
      const [px, pz] = spot(x, z, way, u, 0);
      B.slab(null, px, g, pz, across, HALF * 2, t - g, 0.5, { name: 'viaduct' });
    }
  }
  /* blocks that stand out of the rubble */
  B.dress(() => {
    for (let k = 0; k < 90; k += 1) {
      const u = R.range(RAIL.station + 0.5, END - 1);
      const s = R.chance(0.5) ? 1 : -1;
      const v = s * HALF;
      if (soffit(u - 0.7) !== null || soffit(u + 0.7) !== null || soffit(u) !== null) {
        continue;
      }
      const g = ground.land(...spot(x, z, way, u, v));
      const t = line(u) - 0.8;
      if (t - g > 0.4) {
        const [px, pz] = spot(x, z, way, u, v);
        B.slab(R.pick(['dhStone', 'dhStoneDark', 'dhRockWhite', 'dhStone']), px, R.range(g, t), pz, way, R.range(0.35, 0.8), R.range(0.2, 0.34), 0.07);
      }
    }
  });
  /* THE TRACK down to the hole in the hill: rails, sleepers, its cutting */
  B.dress(() => {
    for (const v of [0.55, -0.55]) {
      for (let u = RAIL.station; u < RAIL.foot; u += 3) {
        B.cyl('dhRail', P(u, v, top(u) + 0.12), P(Math.min(u + 3, RAIL.foot), v, top(Math.min(u + 3, RAIL.foot)) + 0.12), 0.055, 5);
      }
    }
    for (let u = RAIL.station + 0.6; u < RAIL.foot; u += 1.15) {
      const [px, pz] = spot(x, z, way, u, 0);
      B.slab('dhTimberDark', px, top(u) - 0.1, pz, way, 0.26, 0.16, 1.9);
    }
  });
  for (let u = RAIL.station; u < RAIL.foot + 2; u += 3) {
    B.clearing(...spot(x, z, way, u, 0), 3.4);
  }
  car(B, top, x, z, way, mid + 0.4);
  /* the mouth of the tunnel */
  const [mx, mz] = spot(x, z, way, RAIL.foot, 0);
  const my = top(RAIL.foot);
  B.slab('dhWallStone', mx, my - 2, mz, across, 8.4, 7.4, 1.4, { name: 'tunnel' });
  B.slab('dhRockWhite', mx, my + 5.3, mz, across, 8.9, 0.45, 1.8, { name: 'tunnel' });
  const [fx, fz] = spot(x, z, way, RAIL.foot - 0.68, 0);
  B.slab('dhRockWhite', fx, my - 0.6, fz, across, 4.3, 5.1, 0.14, { solid: false });
  B.slab('dhIron', fx - way[0] * 0.1, my - 0.6, fz - way[1] * 0.1, across, 3.3, 4.6, 0.14, { solid: false });
}

/* ------------------------------------------------------------------ */
/* The two houses on the top                                           */
/* ------------------------------------------------------------------ */

/* A GABLED BLOCK, len along `way` by wide, its eaves `tall` over `floor`,
 * windows in rows where there is ground clear under them. */
function block(B, K, x, z, way, len, wide, floor, tall, { wall, roof, pitch = 0.62, trim = 'dhRockWhite', shutter = 'dhRed', step = 2.9, over = 1.1, rows = [1, 4], skip = [] }) {
  const across = left(way);
  let lo = floor;
  for (const [u, v] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    lo = Math.min(lo, K.ground.land(...spot(x, z, way, (u * len) / 2, (v * wide) / 2)));
  }
  B.slab(wall, x, lo - 1, z, way, len, floor + tall - lo + 1, wide, { name: 'house' });
  /* a plinth of dressed stone, and dressed stone up the corners */
  B.slab('dhStone', x, floor - 0.2, z, way, len + 0.14, 0.3, wide + 0.14, { solid: false });
  for (const [u, v] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const q = spot(x, z, way, u * (len / 2 - 0.24), v * (wide / 2 - 0.24));
    B.slab(trim, q[0], lo - 0.6, q[1], way, 0.6, floor + tall - lo + 0.6, 0.6, { solid: false });
  }
  gable(B, roof, wall, [x, z], way, len + over * 2, wide + over * 2, floor + tall + 0.08, pitch, 0.24, over);
  const pane = (face, a, b, y) => {
    if (y - K.ground.land(a + face[0], b + face[1]) > 0.7) {
      B.panes.push({ m: 'dhWindow', f: { face, c: [a, b] }, d: 0.06, u0: -0.5, u1: 0.5, y0: y, y1: y + 1.5, bare: { trim, shutter, built: false } });
    }
  };
  for (const s of [1, -1]) {
    for (const h of rows) {
      if (h + 1.7 > tall) {
        continue;
      }
      if (!skip.includes(s > 0 ? 'l' : 'r')) {
        const n = Math.floor((len - 1) / step);
        for (let k = 0; k < n; k += 1) {
          pane(s > 0 ? across : back(across), ...spot(x, z, way, ((k + 0.5) / n - 0.5) * (len - 0.8), (s * wide) / 2), floor + h);
        }
      }
      if (!skip.includes(s > 0 ? 'f' : 'b')) {
        const n = Math.floor((wide - 1) / step);
        for (let k = 0; k < n; k += 1) {
          pane(s > 0 ? way : back(way), ...spot(x, z, way, (s * len) / 2, ((k + 0.5) / n - 0.5) * (wide - 0.8)), floor + h);
        }
      }
    }
  }
  B.clearing(x, z, Math.sqrt(len * len + wide * wide) / 2 + 0.6);
}

/* THE UPPER STATION, rubble under slate: a hall the track runs up into, and
 * the house across the top of it with a clock over the door. */
function station(B, K) {
  const { x, z, way } = RAIL;
  const up = back(way);
  const y = Math.max(...[-6, 0, 6].map((u) => K.ground.land(...spot(x, z, up, 0, u)))) + 0.6;
  const hall = spot(x, z, up, -1.5, 0.2);
  block(B, K, ...hall, way, 12.6, 8.2, y, 6.6, { wall: 'dhWallStone', roof: 'dhTileGrey', rows: [3.4], skip: ['f'] });
  const main = spot(x, z, up, 9, 0.2);
  block(B, K, ...main, left(way), 17.2, 9.4, y + 0.4, 8.2, { wall: 'dhWallStone', roof: 'dhTileGrey', rows: [1, 4.6] });
  /* the arch the track goes in by */
  const end = (v, out) => spot(x, z, way, 8.25 + out, v);
  const [ax, az] = end(-0.2, 0);
  const across = left(way);
  B.slab('dhRockWhite', ax, y - 3, az, across, 4.6, 7.6, 0.16, { solid: false });
  B.slab('dhIron', ...[end(-0.2, 0.06)[0], y - 3, end(-0.2, 0.06)[1]], across, 3.6, 7.0, 0.16, { solid: false });
  const c = end(-0.2, 0.05);
  B.dress(() => {
    B.cyl('dhRockWhite', [c[0], y + 7.4, c[1]], [c[0] + way[0] * 0.14, y + 7.4, c[1] + way[1] * 0.14], 0.95, 18);
    B.cyl('dhWhite', [c[0], y + 7.4, c[1]], [c[0] + way[0] * 0.19, y + 7.4, c[1] + way[1] * 0.19], 0.78, 18);
    const h = [c[0] + way[0] * 0.22, c[1] + way[1] * 0.22];
    B.cyl('dhIron', [h[0], y + 7.4, h[1]], [h[0], y + 8.02, h[1]], 0.045, 5);
    B.cyl('dhIron', [h[0], y + 7.4, h[1]], [h[0] + across[0] * 0.36, y + 7.2, h[1] + across[1] * 0.36], 0.05, 5);
  });
}

/* THE CAFE by the start: white under red tiles, glass along the front, an
 * awning over it, sunshades on what is in front of that. */
function cafe(B, K) {
  const way = unit(-13.1, -6.4);
  const [x, z] = [389.9, 307.9];
  const y = K.ground.land(389, 301) + 1;
  block(B, K, x, z, way, 14.4, 10.6, y, 5.6, { wall: 'dhWhite', roof: 'dhTileTerra', pitch: 0.5, trim: 'dhStone', rows: [3.1], skip: [] });
  const front = left(way)[1] < 0 ? left(way) : back(left(way));
  const f = [x + front[0] * 5.34, z + front[1] * 5.34];
  B.slab('dhWindow', f[0], y + 0.3, f[1], way, 10.4, 2.05, 0.1, { solid: false });
  for (let u = -5.2; u <= 5.21; u += 1.3) {
    const q = [f[0] + way[0] * u + front[0] * 0.05, f[1] + way[1] * u + front[1] * 0.05];
    B.slab('dhRed', q[0], y + 0.2, q[1], way, 0.12, 2.25, 0.14, { solid: false });
  }
  for (let k = 0; k < 12; k += 1) {
    const u = -5.5 + k;
    const P = (a, out, t) => [f[0] + way[0] * a + front[0] * out, y + t, f[1] + way[1] * a + front[1] * out];
    const pos = [];
    quad(pos, P(u - 0.5, 0.02, 2.95), P(u + 0.5, 0.02, 2.95), P(u + 0.5, 1.9, 2.42), P(u - 0.5, 1.9, 2.42), [front[0], 2, front[1]]);
    quad(pos, P(u - 0.5, 1.9, 2.42), P(u + 0.5, 1.9, 2.42), P(u + 0.5, 1.9, 2.2), P(u - 0.5, 1.9, 2.2), [front[0], 0, front[1]]);
    quad(pos, P(u - 0.5, 0.02, 2.93), P(u + 0.5, 0.02, 2.93), P(u + 0.5, 1.9, 2.4), P(u - 0.5, 1.9, 2.4), [-front[0], -2, -front[1]]);
    B.raw(k % 2 ? 'dhWhite' : 'dhRed', pos);
  }
}

/* ------------------------------------------------------------------ */
/* The town, and the snow behind it all                                */
/* ------------------------------------------------------------------ */

/* THE TOWN, every house of any size where it stands, off the maps: across,
 * down, how long, how wide and which way round, seven letters to a house. */
const TOWN = `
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
`.replace(/\s/g, '');
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/* The river that comes round it out of the high hills. */
const RIVER = [-365, 1630, -487, 1546, -441, 1448, -291, 1090, -366, 905, -432, 656, -397, 387, -473, 252, -589, 164, -770, 177, -988, 288, -1046, 233, -978, 106, -1184, 31, -1164, -59, -946, -250, -1010, -363, -1019, -480, -1105, -637, -1247, -656, -1347, -672, -1453, -909, -1454, -1009, -1375, -1122, -1251, -1275, -1225, -1373, -1096, -1502, -1060, -1575, -1066, -1714, -1220, -1746, -1482, -1734, -1848, -1693, -2027, -1746, -2245, -1948, -2603, -2015, -2891, -1820, -3122, -1717, -3353, -1788];

/* What is miles off is drawn as one piece a colour, and is always drawn:
 * how near it is is measured to the box round all of it, so a pebble deep
 * under the far end of the track goes in with it. */
function distant(B, K, lots, name) {
  for (const [m, pos] of Object.entries(lots)) {
    if (pos.length) {
      for (const [x, z] of [[-600, -500], [600, 520]]) {
        const y = K.ground.land(x, z) - 90;
        pos.push(x, y, z, x + 1, y, z, x, y, z + 1);
      }
      B.raws.push({ m, pos, chunk: name, fine: false });
    }
  }
}

function town(B, K) {
  const { ground, R } = K;
  const lots = {};
  const into = (m) => (lots[m] = lots[m] || []);
  /* a box w by d on the ground, h tall, under a roof that rises `up` */
  const box = (x, z, way, w, d, y, h, wall, roof, up) => {
    const P = (u, v, t) => {
      const [a, b] = spot(x, z, way, u * w / 2, v * d / 2);
      return [a, y + t, b];
    };
    const acr = left(way);
    const eye = [394 - x, 281 - z];
    for (const s of [1, -1]) {
      const [n, e] = [[acr[0] * s, 0, acr[1] * s], [way[0] * s, 0, way[1] * s]];
      /* only the walls that look at the mountain */
      if (n[0] * eye[0] + n[2] * eye[1] > 0) {
        quad(into(wall), P(-1, s, -4), P(1, s, -4), P(1, s, h), P(-1, s, h), n);
      }
      if (e[0] * eye[0] + e[2] * eye[1] > 0) {
        quad(into(wall), P(s, -1, -4), P(s, 1, -4), P(s, 1, h), P(s, -1, h), e);
        if (up) {
          const [a, b, c] = [P(s, -1, h), P(s, 1, h), P(s, 0, h + up)];
          into(wall).push(...(s > 0 ? [...a, ...b, ...c] : [...b, ...a, ...c]));
        }
      }
      if (up) {
        quad(into(roof), P(-1.06, s * 1.08, h - 0.2), P(1.06, s * 1.08, h - 0.2), P(1.06, 0, h + up), P(-1.06, 0, h + up), [n[0], 1, n[2]]);
      }
    }
    if (!up) {
      quad(into(roof), P(-1, -1, h), P(1, -1, h), P(1, 1, h), P(-1, 1, h), [0, 1, 0]);
    }
  };
  /* a tower to a point */
  const spire = (x, z, y, w, h, tip, wall, roof) => {
    box(x, z, [1, 0], w, w, y, h, wall, roof, 0);
    const c = [x, y + h + tip, z];
    const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + i * w * 0.56, y + h, z + j * w * 0.56]);
    for (let i = 0; i < 4; i += 1) {
      into(roof).push(...q[(i + 1) % 4], ...q[i], ...c);
    }
  };
  const walls = ['dhPlaster', 'dhPlaster', 'dhWhite', 'dhPlasterOchre'];
  for (let k = 0; k + 6 < TOWN.length; k += 7) {
    const v = [0, 1, 2, 3, 4, 5, 6].map((i) => B64.indexOf(TOWN[k + i]));
    const [x, z] = [v[0] * 64 + v[1] - 2600, v[2] * 64 + v[3] - 2600];
    const [w, d] = [Math.max(7, v[4]), Math.max(6, v[5])];
    /* which way round: a half circle's own points, by what is not a sine */
    const t = v[6] / 32 - 1;
    const way = unit(-2 * t, 1 - t * t);
    const big = w * d > 420;
    const h = big ? R.range(9, 15) : R.range(4.6, 7.4);
    const roof = R.chance(big ? 0.72 : 0.42) ? 'dhTileGrey' : 'dhTileTerra';
    box(x, z, way, w, d, ground.land(x, z) - 0.5, h, R.pick(walls), roof, d > 24 ? 0 : d * R.range(0.24, 0.36));
  }
  /* the churches, and the old fort on its rock over the river */
  for (const [x, z, n] of [[-1735, -1167, 1], [-1660, -1640, 1.5], [-610, -1470, 1.25]]) {
    const y = ground.land(x, z);
    box(x, z, unit(1, 0.3), 46 * n, 17 * n, y, 15 * n, 'dhWhite', 'dhTileGrey', 8 * n);
    spire(x - 24 * n, z - 7 * n, y, 8 * n, 28 * n, 26 * n, 'dhWhite', 'dhTileGrey');
  }
  const [cx, cz] = [-955, -1560];
  const g = ground.land(cx, cz) - 6;
  const rings = [[78, 46, 0], [66, 38, 22], [58, 30, 40], [50, 24, 48]].map(([a, b, y]) => {
    const line = [];
    for (let i = 0; i < 14; i += 1) {
      const [c, s] = [Math.cos(i * 0.4488), Math.sin(i * 0.4488)];
      const k = R.range(0.88, 1.12);
      line.push([cx + c * a * k * 0.94 + s * b * k * 0.34, g + y + (y ? R.range(-3, 3) : -20), cz + s * b * k * 0.94 - c * a * k * 0.34]);
    }
    return line;
  });
  for (let j = 0; j < 3; j += 1) {
    for (let i = 0; i < 14; i += 1) {
      const [a, b, c, d] = [rings[j][i], rings[j][(i + 1) % 14], rings[j + 1][(i + 1) % 14], rings[j + 1][i]];
      quad(into((i + j) % 3 ? 'dhStone' : 'dhRockWhite'), a, b, c, d, [a[0] - cx, 6, a[2] - cz]);
    }
  }
  const lid = rings[3];
  for (let i = 1; i < 13; i += 1) {
    quad(into('dhGrass'), lid[0], lid[i], lid[i + 1], lid[i + 1], [0, 1, 0]);
  }
  const ay = unit(0.94, -0.34);
  box(cx, cz, ay, 78, 28, g + 44, 11, 'dhWallStone', 'dhWallStone', 0);
  box(cx - 14, cz + 6, ay, 30, 12, g + 50, 13, 'dhPlaster', 'dhTileGrey', 6);
  spire(cx + 20, cz - 6, g + 50, 12, 28, 9, 'dhStone', 'dhTileGrey');
  spire(cx - 34, cz + 12, g + 50, 7, 15, 8, 'dhStone', 'dhTileGrey');
  /* the river, a ribbon of it, never uphill */
  const water = into('dhWater');
  const bank = into('dhRockWhite');
  let y = Infinity;
  let was = null;
  for (let k = 0; k + 3 < RIVER.length; k += 2) {
    const [ax, az, bx, bz] = RIVER.slice(k, k + 4);
    const l = Math.sqrt((bx - ax) * (bx - ax) + (bz - az) * (bz - az));
    const n = Math.ceil(l / 60);
    const w = unit(bx - ax, bz - az);
    for (let i = 0; i < n; i += 1) {
      const [px, pz] = [ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n];
      y = Math.min(y, ground.land(px, pz) + 3);
      const t = Math.max(y, ground.land(px, pz) + 1.2, ground.land(...spot(px, pz, w, 0, 20)) + 0.6, ground.land(...spot(px, pz, w, 0, -20)) + 0.6);
      const q = [32, 21, -21, -32].map((v) => {
        const [a, b] = spot(px, pz, w, 0, v);
        return [a, t - (v > 30 || v < -30 ? 0.8 : 0), b];
      });
      if (was) {
        quad(water, was[1], q[1], q[2], was[2], [0, 1, 0]);
        quad(bank, was[0], q[0], q[1], was[1], [0, 1, 0]);
        quad(bank, was[2], q[2], q[3], was[3], [0, 1, 0]);
      }
      was = q;
    }
  }
  distant(B, K, lots, 'np-town');
}

/* THE SNOW, straight over the bars from the start: the long wall of the high
 * range between two green shoulders, nearer than it is and as much smaller.
 * [how far along it, how high of 1]. */
const RANGE = [[-1, 0.3], [-0.92, 0.46], [-0.86, 0.42], [-0.79, 0.6], [-0.73, 0.55], [-0.68, 0.7], [-0.61, 0.62], [-0.55, 0.66], [-0.49, 0.82], [-0.44, 0.74], [-0.38, 0.78], [-0.31, 0.95], [-0.27, 0.9], [-0.23, 0.98], [-0.17, 0.8], [-0.1, 0.84], [-0.05, 0.76], [0.02, 1], [0.07, 0.92], [0.12, 0.94], [0.19, 0.76], [0.25, 0.82], [0.31, 0.7], [0.38, 0.86], [0.43, 0.8], [0.5, 0.64], [0.58, 0.72], [0.66, 0.56], [0.74, 0.62], [0.83, 0.44], [0.91, 0.48], [1, 0.3]];
function range(B, K) {
  const { R } = K;
  const eye = K.at(0, 0);
  const aim = unit(-0.79, 0.61);
  const across = left(aim);
  const far = 5200;
  const span = 2500;
  const foot = 60;
  const high = 1240;
  const tall = (u) => {
    let k = 0;
    while (k + 2 < RANGE.length && RANGE[k + 1][0] < u) {
      k += 1;
    }
    const [a, b] = [RANGE[k], RANGE[k + 1]];
    return a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (u - a[0]) / (b[0] - a[0])));
  };
  const cols = 110;
  const rows = 7;
  const pts = [];
  for (let j = 0; j <= rows; j += 1) {
    const t = j / rows;
    const line = [];
    for (let i = 0; i <= cols; i += 1) {
      const u = -1 + (2 * i) / cols;
      const h = tall(u);
      const rib = [0.1, -0.06, 0.03, -0.09, 0.05][i % 5] * (1 - t);
      const up = Math.max(0, h * (t * 0.55 + t * t * 0.45) + (j < rows && j > 0 ? rib * h + R.range(-0.03, 0.03) : 0));
      const out = (1 - t) * (700 + 600 * h) + (j < rows && j > 0 ? rib * 800 : 0);
      const w = -(u * span) + (j < rows ? R.range(-8, 8) : 0);
      line.push([eye.x + aim[0] * (far - out) + across[0] * w, foot + (high - foot) * up, eye.z + aim[1] * (far - out) + across[1] * w, up]);
    }
    pts.push(line);
  }
  const lots = { dhWhite: [], dhPlasterBlue: [], dhRail: [] };
  const face = (a, b, d) => {
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [vx, vy, vz] = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const lie = ny / Math.sqrt(nx * nx + ny * ny + nz * nz);
    const snow = ((a[3] + b[3] + d[3]) / 3) * 1.3 + lie * 0.6 + R.range(-0.1, 0.1);
    lots[snow > 0.98 ? 'dhWhite' : (snow > 0.74 ? 'dhPlasterBlue' : 'dhRail')].push(...a.slice(0, 3), ...b.slice(0, 3), ...d.slice(0, 3));
  };
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const [a, b, d, e] = [pts[j][i], pts[j][i + 1], pts[j + 1][i + 1], pts[j + 1][i]];
      if ((i + j) % 2) {
        face(a, b, d);
        face(a, d, e);
      } else {
        face(a, b, e);
        face(b, d, e);
      }
    }
  }
  distant(B, K, lots, 'np-range');
}

/* ------------------------------------------------------------------ */
/* What stands beside it                                               */
/* ------------------------------------------------------------------ */

/* Where the woods have been asked for a tree, and it is a bare one: April
 * has got to the oaks and not to the ash. Filled by woods, used by dress. */
let bare = [];

/* A TREE WITH NO LEAF ON IT YET: a grey pole, its boughs up and out of the
 * top half of it, forked once. */
function naked(B, R, t) {
  const { x, y, z, h } = t;
  const r = h * 0.009 + 0.05;
  const lx = R.range(-0.03, 0.03) * h;
  const lz = R.range(-0.03, 0.03) * h;
  const P = (u) => [x + lx * u, y + h * u, z + lz * u];
  B.dress(() => {
    B.cyl('dhPole', [x, y - 0.4, z], P(0.5), r, 6);
    B.cyl('dhPole', P(0.49), P(0.97), r * 0.55, 5);
    const n = h > 11 ? 7 : 5;
    let [a, b] = unit(R.range(-1, 1), R.range(0.2, 1));
    for (let k = 0; k < n; k += 1) {
      const u = 0.36 + (0.5 * k) / n + R.range(0, 0.05);
      const l = h * (0.34 - 0.26 * u) * R.range(0.85, 1.2);
      const p = P(u);
      const q = [p[0] + a * l, p[1] + l * 1.05, p[2] + b * l];
      B.cyl('dhPole', p, q, r * 0.3, 4);
      const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
      B.cyl('dhPole', m, [m[0] + a * l * 0.1 - b * l * 0.42, m[1] + l * 0.55, m[2] + b * l * 0.1 + a * l * 0.42], r * 0.18, 3);
      /* a good third of the way round to the next */
      [a, b] = [-0.68 * a - 0.733 * b, 0.733 * a - 0.68 * b];
    }
  });
  B.cap('dhBark', [x, y - 0.3, z], P(0.6), r + 0.06, { kind: 'tree', name: 'trunk', draw: false });
  B.clearing(x, z, 0.25);
}

/* A SHEEP, head down or up. */
function sheep(B, K, x, z, way, graze) {
  const y = K.ground.land(x, z);
  const P = (u, v, h) => {
    const [a, b] = spot(x, z, way, u, v);
    return [a, y + h, b];
  };
  B.cap('dhPlaster', P(-0.3, 0, 0.66), P(0.3, 0, 0.68), 0.29, { name: 'sheep' });
  B.cap('dhIron', P(0.52, 0, graze ? 0.5 : 0.86), P(0.78, 0, graze ? 0.16 : 0.8), 0.1, { name: 'sheep' });
  B.dress(() => {
    for (const [u, v] of [[0.3, 0.14], [0.3, -0.14], [-0.32, 0.14], [-0.32, -0.14]]) {
      const g = K.ground.land(P(u, v, 0)[0], P(u, v, 0)[2]) - y;
      B.cyl('dhIron', P(u, v, g - 0.05), P(u, v, 0.5), 0.045, 5);
    }
  });
}

/* A SUNSHADE over a round table and what is on it. */
function parasol(B, K, x, z, m) {
  const y = K.ground.land(x, z);
  B.post('dhWhite', x, z, y - 0.2, y + 2.5, 0.035, { name: 'sunshade' });
  const top = [x, y + 2.75, z];
  const ring = [];
  for (let i = 0; i < 8; i += 1) {
    ring.push([x + Math.cos(i * 0.7854) * 1.5, y + 2.2, z + Math.sin(i * 0.7854) * 1.5]);
  }
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % 8];
    B.raw(i % 2 ? 'dhWhite' : m, [...top, ...q, ...p, ...top, ...p, ...q]);
  });
  B.cap('dhWhite', [x, y + 0.7, z], [x, y + 0.76, z], 0.5, { name: 'table' });
  B.clearing(x, z, 1.6);
}

/* A FLAG on a pole, its bands side by side, out on the wind. */
function flag(B, x, z, y, h, wind, bands) {
  B.post('dhWhite', x, z, y - 0.3, y + h, 0.035, { name: 'flag' });
  const [ax, az] = wind;
  const at = (k, up) => {
    const u = 0.3 * k;
    const v = [0, 0.1, 0.02, -0.1, -0.03, 0.09, 0.02][k % 7];
    return [x + ax * u + az * v, y + h - 0.08 - 1.2 * (1 - up) - 0.03 * k, z + az * u - ax * v];
  };
  bands.forEach((m, i) => {
    const pos = [];
    for (let k = i * 2; k < i * 2 + 2; k += 1) {
      const [a, b, c, d] = [at(k, 0), at(k + 1, 0), at(k + 1, 1), at(k, 1)];
      pos.push(...a, ...b, ...c, ...a, ...c, ...d, ...b, ...a, ...c, ...c, ...a, ...d);
    }
    B.raw(m, pos);
  });
}

/* Whether a tree at t stands between a rider on the open top of the track
 * and the town: [x, z, eye] of a few places the view is best from. */
const VIEWS = [[394, 281, 485], [385, 289, 483.6], [376, 297, 479.6], [366, 305, 477.2], [350, 320, 475], [327, 303, 461.6], [324, 284, 456.8], [316, 269, 450.4], [307, 254, 443.6], [306, 242, 439.8], [304, 226, 435], [307, 212, 433]];
function hides(t) {
  for (const [x, z, y] of VIEWS) {
    const [dx, dz] = [t.x - x, t.z - z];
    const d = Math.sqrt(dx * dx + dz * dz);
    /* west north west round to north, and over the line down to the roofs */
    if (d > 3 && d < 190 && dx < -0.2 * d && dz < 0.12 * d && t.y + t.h > y - 0.2 * d) {
      return true;
    }
  }
  return false;
}

/* The lips of the two leaps over a forest road. */
const LIPS = [1044, 1146.5];

export const SPEC = {
  id: 'dhours',
  name: "Pic de l'Ours",
  doc: 'trk-2981659f',
  card: { eye: [317.5, 469.5, 306.5], at: [336.5, 471.5, 330] },
  data,
  place,
  /* a leap is written down from where the wheels left, a hand before the lip,
   * and a hole begins at the lip */
  flights: flights.map(([a, b, h]) => [LIPS.find((q) => a > q - 3 && a < q) || a, b, h]),
  seed: 59,
  finish: 1846,

  ground: [
    { s0: -1, s1: 20, kind: 'wood', rough: 0.06 },
    { s0: 20, s1: 72, kind: 'dirt', rough: 0.4 },
    { s0: 72, s1: 114, kind: 'dirt', hold: 0.95, rough: 0.5 },
    { s0: 114, s1: 222, kind: 'rock', hold: 0.95, rough: 0.9 },
    { s0: 227, s1: 235, kind: 'wood', rough: 0.05 },
    { s0: 235, s1: 249, kind: 'dirt', rough: 0.35 },
    { s0: 249, s1: 318, kind: 'rock', hold: 0.97, rough: 0.55 },
    { s0: 318, s1: 325.5, kind: 'hard', rough: 0.12 },
    { s0: 325.5, s1: 334.5, kind: 'wood', rough: 0.05 },
    { s0: 334, s1: 374, kind: 'dirt', rough: 0.25 },
    { s0: 374, s1: 402, kind: 'dirt', hold: 0.96, rough: 0.45 },
    { s0: 402, s1: 412, kind: 'rock', hold: 0.94, rough: 0.7 },
    { s0: 412, s1: 446, kind: 'dirt', hold: 0.98, rough: 0.5 },
    { s0: 446, s1: 498, kind: 'rock', hold: 0.93, rough: 0.8 },
    { s0: 498, s1: 538, kind: 'hard', rough: 0.15 },
    { s0: 538, s1: 556, kind: 'dirt', rough: 0.35 },
    { s0: 556, s1: 748, kind: 'loam', hold: 0.95, rough: 0.65 },
    { s0: 748, s1: 779, kind: 'dirt', rough: 0.35 },
    { s0: 779, s1: 790, kind: 'rock', hold: 0.95, rough: 0.5 },
    { s0: 790, s1: 864, kind: 'dirt', hold: 0.97, rough: 0.35 },
    { s0: 864, s1: 950, kind: 'hard', rough: 0.15 },
    { s0: 950, s1: 1020, kind: 'rock', hold: 0.94, rough: 0.85 },
    { s0: 1020, s1: 1044, kind: 'hard', rough: 0.12 },
    { s0: 1050, s1: 1110, kind: 'dirt', rough: 0.35 },
    { s0: 1110, s1: 1147, kind: 'hard', rough: 0.15 },
    { s0: 1155, s1: 1174, kind: 'loam', rough: 0.4 },
    { s0: 1174, s1: 1221, kind: 'loam', hold: 0.93, rough: 0.7 },
    { s0: 1221, s1: 1229, kind: 'rock', hold: 0.93, rough: 0.6 },
    { s0: 1229, s1: 1274, kind: 'loam', hold: 0.93, rough: 0.7 },
    { s0: 1274, s1: 1281, kind: 'hard', rough: 0.15 },
    { s0: 1281, s1: 1313, kind: 'loam', hold: 0.93, rough: 0.8 },
    { s0: 1313, s1: 1345, kind: 'rock', hold: 0.93, rough: 0.85 },
    { s0: 1345, s1: 1434, kind: 'loam', hold: 0.95, rough: 0.6 },
    { s0: 1434, s1: 1494, kind: 'dirt', rough: 0.4 },
    { s0: 1494, s1: 1634, kind: 'rock', hold: 0.96, rough: 0.75 },
    { s0: 1634, s1: 1762, kind: 'dirt', rough: 0.3 },
    { s0: 1762, s1: 1790, kind: 'hard', rough: 0.15 },
    { s0: 1790, s1: 1817, kind: 'wood', rough: 0.04 },
    { s0: 1817, s1: 1844, kind: 'hard', rough: 0.12 },
    { s0: 1844, s1: 1862, kind: 'grass', rough: 0.2 },
  ],
  /* the two forest roads: off a lip of logs over the old one, off a gravel
   * one over the other */
  gaps: [
    { s0: LIPS[0], s1: 1050, lip: 0.7, ramp: 6, deep: 2.1, name: 'Log jump' },
    { s0: LIPS[1], s1: 1154.5, lip: 0.35, ramp: 6, deep: 3.2, name: 'Blind leap' },
  ],
  lifts: [
    /* the plank bridges, which the survey fell through */
    ...laid(227, [-0.05, 0.01, 0.21, 0.67, 1.18, 1.65, 2.07, 2.28, 2.33, 2.29, 2.18, 1.98, 1.75, 1.45, 1.17, 0.88, 0.62, 0.36, 0.16, 0.07, -0.01]),
    ...laid(325, [0.03, 0.22, 0.5, 0.93, 1.39, 1.78, 2.07, 2.2, 2.21, 2.28, 2.28, 2.24, 2.15, 2.02, 1.85, 1.63, 1.35, 0.95, 0.58, 0.24, 0.04, -0.06, -0.06]),
    ...laid(1788, [0.03, 0.05, 0.03, 0.02, 0.04, 0.13, 0.27, 0.49, 0.69, 0.91, 1.13, 1.41, 1.74, 2.1, 2.4, 2.7, 3, 3.34, 3.71, 3.99, 4.17, 4.25, 4.29, 4.29, 4.27, 4.26, 4.22, 4.18, 4.11, 4.07, 4.04, 4.01, 3.99, 4.01, 4.09, 4.23, 4.27, 4.33, 4.34, 4.26, 4.12, 3.95, 3.81, 3.69, 3.55, 3.4, 3.26, 3.1, 2.89, 2.63, 2.36, 2.14, 1.94, 1.73, 1.52, 1.29, 1.04, 0.74, 0.5, 0.34, 0.2, 0.07, -0.05]),
  ],
  decks: [
    { s0: 0, s1: 20, flat: 0 },
    { s0: 228, s1: 235, flat: 0, open: true },
    { s0: 326, s1: 334.5, flat: 0, open: true },
    { s0: 1791, s1: 1816.5, flat: 0, open: true },
  ],
  wide: [
    { s0: 30, s1: 68, half: 1.8 }, { s0: 116, s1: 222, half: 2.4 }, { s0: 376, s1: 442, half: 2.5 }, { s0: 450, s1: 482, half: 2 },
    { s0: 1788, s1: 1818, half: 1.8 },
  ],
  zones: [
    { name: 'Stone arches', s0: 72, s1: 112 },
    { name: 'White ribs', s0: 116, s1: 222 },
    { name: 'Twin decks', s0: 224, s1: 340 },
    { name: 'Plumb line', s0: 374, s1: 444 },
    { name: 'Needle ledge', s0: 556, s1: 740 },
    { name: 'White step', s0: 772, s1: 792 },
    { name: 'Log jump', s0: 1036, s1: 1060 },
    { name: 'Blind leap', s0: 1138, s1: 1170 },
    { name: 'Night wood', s0: 1174, s1: 1345 },
    { name: 'Roof leap', s0: 1788, s1: 1830 },
  ],

  /* hazel and birch on the top, planted fir on the shoulder, ash and oak
   * under the meadow, black spruce, and every kind of leaf to the bottom */
  woods: (t, roll) => {
    if (t.y > 418 && hides(t)) {
      return null;
    }
    const [x, z] = [t.x, t.z];
    /* thinned a little away from the line, where a gap in it is not missed:
     * by where it stands, so that it is the same ones every time */
    if ((t.s < 0 || t.off > 5) && (Math.abs(Math.floor(x * 7.3) * 31 + Math.floor(z * 5.9) * 17) % 100) < 52) {
      return null;
    }
    const planted = z < 78 && z > -232 && x > 255 && t.y > 318 && t.y < 425;
    const dark = x < 172 && x > 2 && t.y > 145 && t.y < 262;
    if (planted) {
      /* a fir's boughs come to the ground: none where they would hang over */
      return roll < 0.45 && t.s < 0 ? 'fir' : (roll < 0.9 ? 'spruce' : 'beech');
    }
    if (dark) {
      return 'spruce';
    }
    if (roll < 0.42 && t.h > 4) {
      bare.push(t);
      return 'beech';
    }
    if (t.y > 300) {
      return roll < 0.6 ? 'birch' : (roll < 0.88 ? 'beech' : 'oak');
    }
    if (t.y < 150 && t.h > 18 && roll > 0.82 && t.s < 0) {
      return 'fir';
    }
    return roll < 0.74 ? 'beech' : 'oak';
  },
  /* an April afternoon, dry and rinsed: the sun high in the south, over a
   * rider's shoulder down the front of the hill */
  sky: {
    sun: { color: 0xfff0cc, intensity: 3.7, at: [-26, 48, 42] },
    fill: { color: 0x86a8f8, intensity: 0.9, at: [34, 34, -44] },
    hemi: { sky: 0xb4d2ff, ground: 0xc0b090, intensity: 1.4 },
    fog: { color: 0xb8d4f0, near: 1, far: 26 },
    sky: { top: 0x0f55c4, mid: 0x55a4ee, haze: 0xe8f2f6, cloud: 0xffffff, cloudOpacity: 0.42, cloudShadeOpacity: 0.3 },
    hills: { far: 0xa8c0dc, near: 0x86a4bc },
    grade: { shadowTint: 0xbac4e8, lightTint: 0xfffaea, saturation: 1.13, warmth: 0.02 },
  },
  /* limestone nearly white, clay nearly orange, last year's bracken and this
   * year's leaves */
  look: {
    grass: [0x72a446, 0x98bc54], dry: 0xc8a25c,
    floor: [0x94704a, 0x86904a], moss: 0x8eae48,
    rock: [0xbfb9aa, 0xe0dace], steep: 0.95,
    dirt: 0xb27a48, loose: 0xcc9c6a, worn: 0x8c5a36, loam: 0x6e472c,
    stone: 0xd2ccbc, slab: 0xded8c9, gravel: 0xc8c0b0, tar: 0x73717a,
    wood: 0xbc9660,
    flower: [0xfbdc3c, 0xfdfaf0], flowers: 0.8,
    blooms: [0xfbdc3c, 0xfdfaf0, 0xfbdc3c, 0xb48ae0],
    fern: [0xb8824a, 0xc8985a, 0x9a9a4a],
    leaf: [0x7f9c54, 0x8caa58, 0x728f52],
    pebbles: [0xdcd6c8, 0xc6bfae, 0xe6e0d4, 0xb0a898],
    line: 620, bare: 900, snow: 1400, stones: 0.55, open: 0.56,
    boulder: 'dhRockWhite',
  },
  stripes: [0xf2b52a, 0x2a4ea8],
  pads: 'dhRed',
  stony: 0.35,
  dressed: { wall: 'dhShutter', trim: 'dhWhite', roof: 'dhTileGrey', post: 'dhTimberDark', arch: 'dhIron', band: 'dhRed' },
  tower: [14, 9],

  houses: { wall: 'dhPlaster', base: 'dhPlaster', roof: 'dhTileTerra', trim: 'dhStone', shutter: 'dhShutterBlue', pitch: 0.5 },
  house: {
    /* the upper station and the cafe beside the start are built by hand */
    0: { none: true },
    1: { none: true },
    2: { wall: 'dhWallStone', base: 'dhWallStone', roof: 'dhTileGrey' },
    3: { wall: 'dhPlasterOchre', base: 'dhPlasterOchre', flat: 'dhTileTerra', shutter: 'dhShutter' },
    5: { roof: 'dhTileGrey', wall: 'dhPlasterOchre', base: 'dhPlasterOchre' },
    ...Object.fromEntries([11, 14, 16, 18, 21, 23, 26].map((i) => [i, { roof: 'dhTileGrey', shutter: 'dhShutter' }])),
    ...Object.fromEntries([12, 17, 22, 28].map((i) => [i, { wall: 'dhPlasterPink', base: 'dhPlasterPink', shutter: 'dhWhite' }])),
  },

  vinyl: [
    [22, 40, -1], [448, 462, -1], [500, 520, 1], [864, 884, -1], [914, 932, 1], [1034, 1043, 0], [1138, 1146, 0],
    [1762, 1782, 1], [1782, 1790, 0], [1818, 1860, 0],
  ],
  crowd: [
    [22, 70, 0, 0.18, 1], [84, 104, 0, 0.3, 2], [116, 222, 0, 0.16, 2], [224, 244, 0, 0.3, 2], [250, 318, 0, 0.07, 1], [320, 346, 0, 0.3, 2],
    [372, 446, 0, 0.25, 2], [446, 500, 0, 0.16, 1], [500, 520, -1, 0.25, 1], [560, 740, -1, 0.06, 1], [746, 800, 0, 0.23, 2], [800, 860, -1, 0.1, 1],
    [866, 955, 0, 0.18, 1], [1020, 1072, 0, 0.3, 2], [1086, 1134, 0, 0.1, 1], [1136, 1176, 0, 0.28, 2], [1220, 1290, 0, 0.16, 1],
    [1314, 1346, 0, 0.18, 1], [1386, 1420, 0, 0.12, 1], [1440, 1470, 0, 0.18, 1], [1560, 1580, 0, 0.2, 1], [1636, 1684, 0, 0.16, 1],
    [1760, 1792, 0, 0.37, 2], [1817, 1840, 0, 0.5, 3], [1840, 1858, 0, 0.56, 4],
  ],
  /* what the white slope at the top is picked between, and the blocks of the
   * other stone fields: [s, to the left, r, h] */
  boulders: [
    [118, 3.6, 0.8, 0.7], [121, -3.8, 1.2, 1.3], [126, 4.2, 1.1, 0.9], [131, -3.7, 0.7, 0.6], [136, 3.9, 0.9, 1.0], [139, -4.2, 1.5, 1.4],
    [144, 3.7, 0.6, 0.5], [149, 4.4, 1.3, 1.1], [152, -3.8, 0.9, 0.9], [158, 3.9, 0.8, 0.8], [163, -4.3, 1.4, 1.5], [167, 4.1, 1.2, 1.2],
    [171.5, -3.9, 1.0, 1.2], [173, 4.0, 1.1, 1.3], [178, -4.4, 1.4, 1.2], [182, 4.0, 0.9, 0.8], [188, -3.9, 1.0, 1.1], [193, 4.3, 1.3, 1.1],
    [197, -4.0, 0.8, 0.7], [203, 4.1, 1.2, 1.2], [207, -4.2, 1.3, 1.3], [213, 3.9, 0.8, 0.7], [218, -4.0, 1.0, 1.1], [221, 4.4, 1.2, 0.9],
    [256, -4.0, 0.9, 0.9], [268, -4.6, 1.2, 1.1], [283, 3.9, 0.8, 0.7], [297, -4.6, 1.0, 1.0], [309, -4.8, 1.3, 1.1],
    [404, -4.4, 1.2, 1.1], [406, 4.2, 0.9, 0.8], [411, -4.0, 0.8, 0.9], [426, -4.6, 1.3, 1.1],
    [453, 3.6, 0.9, 1.0], [459, -3.6, 1.0, 0.9], [465, 3.9, 1.3, 1.3], [471, -3.7, 0.8, 0.7], [476, 3.7, 1.1, 1.1], [494, 4.2, 1.0, 0.8],
    [781, -3.6, 1.2, 1.4], [783, 3.4, 1.0, 1.0], [786, -3.4, 1.0, 1.1], [787.5, 3.5, 0.9, 0.8],
    [956, -4.3, 0.9, 0.8], [964, 5.0, 1.2, 1.1], [975, -5.2, 1.0, 0.9], [986, 5.2, 1.4, 1.3], [997, -5.4, 1.1, 0.9], [1008, 5.3, 1.0, 1.0], [1018, 4.4, 1.2, 1.1], [1026, -4.2, 0.9, 0.8],
    [1222, 5.0, 1.5, 1.8], [1226, -5.0, 1.0, 0.9], [1230, 5.1, 1.1, 1.1],
    [1318, 5.3, 1.1, 1.0], [1326, -5.2, 1.3, 1.1], [1335, 5.1, 1.0, 1.0], [1343, -4.2, 1.2, 1.2],
    [1502, 4.9, 1.0, 1.0], [1515, -5.2, 1.2, 0.9], [1528, 5.3, 1.3, 1.2], [1541, 4.0, 0.9, 0.9], [1556, 5.2, 1.4, 1.3], [1569, -4.2, 1.0, 0.8], [1571, 4.2, 1.2, 1.2], [1583, 3.6, 0.9, 1.0], [1597, 3.7, 1.0, 1.1], [1612, -4.0, 0.9, 0.7], [1628, 4.6, 1.2, 1.1],
  ],

  dress(B, K, F) {
    const { R, course, ground } = K;
    range(B, K);
    town(B, K);
    viaduct(B, K);
    station(B, K);
    cafe(B, K);

    /* THE BARE TREES within reach of the line */
    {
      const nr = {};
      const seen = bare;
      bare = [];
      for (const t of seen) {
        let d2 = Infinity;
        if (!ground.find(t.x, t.z, nr)) {
          for (let k = 0; k < course.points.length; k += 6) {
            const p = course.points[k];
            d2 = Math.min(d2, (p.x - t.x) * (p.x - t.x) + (p.z - t.z) * (p.z - t.z));
          }
        } else {
          d2 = 0;
        }
        if (d2 < 24 * 24 && !B.kept(t.x, t.z, 0.6) && K.spots.road(t.x, t.z) < 0) {
          naked(B, R, t);
        }
      }
    }

    /* THE TOP: the ramp's green paint, worn through where the wheels go, a
     * wall of planks down its right, stones up its left */
    {
      const green = [];
      for (let s = 0.25; s < 19.7; s += 0.4) {
        for (const side of [1, -1]) {
          const h = course.halfAt(s) + 0.5;
          const inner = 0.55 + R.range(-0.18, 0.18);
          const q = [[s, inner], [s + 0.36, inner + R.range(-0.08, 0.08)], [s + 0.36, h], [s, h]].map(([a, d]) => {
            const p = K.at(a, side * d);
            return [p.x, course.surf(a) + 0.016, p.z];
          });
          quad(green, ...q, [0, 1, 0]);
        }
      }
      B.raw('dhShutter', green);
      for (let s = 1.2; s < 19.5; s += 1.2) {
        const p = K.at(s + 0.6, -(course.halfAt(s) + 0.75));
        const y = course.surf(s + 0.6);
        B.slab('dhShutter', p.x, y - 0.1, p.z, [p.hx, p.hz], 1.18, 1.05, 0.07, { name: 'plank wall' });
        B.slab('dhWhite', p.x, y + 0.95, p.z, [p.hx, p.hz], 1.2, 0.07, 0.12, { solid: false });
      }
      F.wall(B, K, 1, 21, 1, 0.75, 0.75, 0.5);
    }
    for (const [x, z, m] of [[381.5, 302.5, 'dhRed'], [386, 300.4, 'dhOrange'], [390.4, 298.8, 'dhRed'], [378.2, 306.2, 'dhOrange']]) {
      parasol(B, K, x, z, m);
    }
    for (const [s, d] of [[24, -4.4], [34, -4.6], [46, -4.6], [58, -4.6]]) {
      const p = K.at(s, d);
      flag(B, p.x, p.z, ground.floor(p.x, p.z), 4.4, unit(0.9, -0.4), R.pick([['dhNavy', 'dhWhite', 'dhRed'], ['dhYellow', 'dhRed', 'dhYellow']]));
    }

    /* THE DECKS: nobody stands where their boards are; plank sides on the
     * second */
    for (const [a, b] of [[227, 237], [325, 336], [1790, 1818]]) {
      for (let s = a; s <= b; s += 1.2) {
        for (const side of [1, -1]) {
          const p = K.at(s, side * (course.halfAt(s) + 1.2));
          B.clearing(p.x, p.z, 1.35);
        }
      }
    }
    for (const side of [1, -1]) {
      for (let s = 326.6; s < 334; s += 1.5) {
        const p = K.at(s + 0.7, side * (ground.wideAt(s + 0.7, side) + 0.1));
        B.slab('dhTimber', p.x, course.surf(s + 0.7) - 0.25, p.z, [p.hx, p.hz], 1.48, 0.85, 0.08, { name: 'plank side' });
      }
    }

    /* THE LOG LIP: round logs one over another under the take off */
    for (const [at, n] of [[LIPS[0], 6], [LIPS[1], 8]]) {
      const w = course.halfAt(at - 0.5) + 0.9;
      const [l, r] = [K.at(at + 0.14, w), K.at(at + 0.14, -w)];
      const top = course.surf(at - 1e-4);
      for (let k = 0; k < n; k += 1) {
        const y = top - 0.18 - k * 0.33;
        B.bar(k % 2 ? 'dhTimberDark' : 'dhTimber', [l.x, y, l.z], [r.x, y, r.z], 0.165, { name: 'log wall' });
      }
      for (const e of [l, r]) {
        B.post('dhTimberDark', e.x, e.z, top - 3.4, top + 0.12, 0.15, { name: 'log wall' });
      }
    }

    /* THE MEADOW, and whose it is */
    for (const [s, d, wx, wz, graze] of [[800, -10, 1, 0.2, 1], [803, -13, -0.4, 1, 1], [806, -9.5, 0.6, 0.8, 0], [811, -12, 1, -0.6, 1], [815, -15, -1, 0.5, 1], [818, -10.5, 0.3, 1, 1],
      [824, -13, 0.8, 0.6, 0], [828, -17, 0.2, -1, 1], [835, -11, -0.8, 0.4, 1], [841, -14, 1, 0.8, 1], [846, -10, -0.3, 1, 1], [809, -19, 1, 0.1, 1], [833, -21, -0.6, -0.6, 0], [816, 11, 1, 0.3, 1], [822, 14, -0.7, 0.7, 1]]) {
      const p = K.at(s, d);
      sheep(B, K, p.x, p.z, unit(wx, wz), graze);
    }

    /* THE NETS: under the ledge in the planted wood, the dark one, the path
     * across the last steep side; and boards where it turns */
    for (const [a, b, side] of [[522, 538, 1], [578, 600, 1], [640, 662, 1], [686, 704, 1], [1196, 1224, -1], [1296, 1308, -1], [1686, 1716, -1], [1730, 1754, -1]]) {
      F.fence(B, K, a, b, side, 0.75, { net: true, h: 1.3, rails: 1 });
    }
    for (const [s, side, out] of [[92, 1, 2.4], [440, -1, 2.6], [486, 1, 2.6], [758, -1, 2.6], [1096, 1, 3], [1464, -1, 2.6], [1662, -1, 3]]) {
      F.board(B, K, s, side, out, 'word', 4);
    }

    /* THE LAST LEAP: a scaffold over the lane, plywood sides with a rail on
     * them, and a sheet of steel down the far side of it */
    {
      const steel = [];
      for (const side of [1, -1]) {
        /* a side that goes down as the boards do, lo to hi over them */
        const flank = (m, a, b, lo, hi, out) => {
          const pos = [];
          for (let s = a; s < b - 0.01; s += 0.5) {
            const [p, q] = [K.at(s, side * (ground.wideAt(s, side) + out)), K.at(s + 0.5, side * (ground.wideAt(s + 0.5, side) + out))];
            const [y0, y1] = [course.surf(s), course.surf(s + 0.5)];
            const f = [[p.x, y0 + lo, p.z], [q.x, y1 + lo, q.z], [q.x, y1 + hi, q.z], [p.x, y0 + hi, p.z]];
            quad(pos, ...f, [p.hz, 0, -p.hx]);
            quad(pos, ...f, [-p.hz, 0, p.hx]);
          }
          B.raw(m, pos);
        };
        for (let k = 0; k < 7; k += 1) {
          flank(k % 3 === 1 ? 'dhPlasterOchre' : 'dhTimber', 1791 + k * 2, 1793 + k * 2 - (k === 6 ? 0 : 0.02), -0.35, 1.0, 0.12);
        }
        flank('dhNavy', 1791, 1805, 0.16, 0.78, 0.08);
        flank('dhNavy', 1791, 1805, 0.16, 0.78, 0.16);
        flank('dhMetal', 1805, 1816.5, -0.35, 0.3, 0.12);
        for (let s = 1791; s < 1816; s += 0.8) {
          const p = K.at(s + 0.4, side * (ground.wideAt(s + 0.4, side) + 0.12));
          B.slab(null, p.x, course.surf(s + 0.4) - 0.35, p.z, [p.hx, p.hz], 0.8, s < 1805 ? 1.35 : 0.6, 0.1, { name: 'plywood' });
        }
        /* its poles, in pairs, braced */
        let was = null;
        for (let s = 1792; s <= 1814; s += 2.4) {
          const p = K.at(s, side * (ground.wideAt(s, side) + 0.3));
          const g = ground.land(p.x, p.z);
          const y = course.surf(s);
          B.post('dhMetal', p.x, p.z, g - 0.3, y + (s < 1805 ? 1.15 : 0.3), 0.055, { name: 'scaffold' });
          if (was) {
            B.dress(() => {
              B.cyl('dhMetal', [was.x, was.g + 0.3, was.z], [p.x, y - 0.4, p.z], 0.035, 5);
              B.cyl('dhMetal', [was.x, was.y - 0.4, was.z], [p.x, y - 0.4, p.z], 0.035, 5);
            });
          }
          was = { x: p.x, z: p.z, g, y };
        }
      }
      for (let s = 1805.5; s < 1816.4; s += 0.25) {
        const e = Math.min(s + 0.25, 1816.5);
        const q = [[s, 1], [e, 1], [e, -1], [s, -1]].map(([a, side]) => {
          const p = K.at(a, side * ground.wideAt(a, side) * 0.98);
          return [p.x, course.surf(a) + 0.045, p.z];
        });
        quad(steel, ...q, [0, 1, 0]);
      }
      B.raw('dhMetal', steel);
    }
    /* the gate of a house on the lane */
    for (const [x, z] of [[-324.2, -121.4], [-325.8, -116.6]]) {
      const y = ground.land(x, z);
      B.box('dhWhite', x - 0.35, y - 0.5, z - 0.35, x + 0.35, y + 2.3, z + 0.35, { name: 'gate' });
      B.box('dhStone', x - 0.45, y + 2.3, z - 0.45, x + 0.45, y + 2.45, z + 0.45, { name: 'gate' });
    }

    /* THE FIELD: a stand on the right, tents and a screen, flags */
    const seat = F.beside(K, 1851, -1, 5);
    F.stand(B, K, seat.x, seat.z, seat.way, 13, 5, 0.85);
    for (const [s, side, out, m] of [[1838, -1, 9, 'dhYellow'], [1834, -1, 10, 'dhWhite'], [1830, -1, 11, 'dhRed'], [1853, 1, 7, 'dhWhite'], [1857, 1, 7, 'dhRed'], [1849, 1, 7, 'dhYellow']]) {
      const t = F.beside(K, s, side, out);
      F.tent(B, K, t.x, t.z, t.way, 3.2, 3.2, m, m === 'dhWhite' ? 'dhRed' : 'dhWhite');
    }
    /* the winners' stage across the end of it, three steps on it, and the
     * screen behind */
    const end = K.at(1860, 0);
    const on = [end.hx, end.hz];
    const over = left(on);
    const stage = spot(end.x, end.z, on, 3.1, 0);
    const y0 = course.surf(1859.9) + 0.34;
    B.slab('dhTimber', ...[stage[0], y0 - 0.14, stage[1]], on, 6.6, 0.14, 11.6, { name: 'stage' });
    B.slab('dhNavy', ...[stage[0], y0 - 3, stage[1]], on, 6.4, 2.88, 11.4, { name: 'stage' });
    for (const [v, h, m] of [[0, 0.75, 'dhYellow'], [1.5, 0.5, 'dhWhite'], [-1.5, 0.3, 'dhOrange']]) {
      const q = spot(stage[0], stage[1], on, 1.2, v);
      B.slab(m, q[0], y0, q[1], on, 1.3, h, 1.46, { name: 'winners' });
    }
    B.clearing(...stage, 7);
    const big = spot(end.x, end.z, on, 8.6, 0);
    F.screen(B, K, big[0], big[1], over, 8);
    for (const [s, d] of [[1822, 6.4], [1830, 6.4], [1838, 6.6], [1856, -8], [1859, 7.5], [1859, -7.5]]) {
      const p = K.at(s, d);
      flag(B, p.x, p.z, ground.floor(p.x, p.z), 5, unit(0.9, -0.4), R.pick([['dhNavy', 'dhWhite', 'dhRed'], ['dhYellow', 'dhRed', 'dhYellow'], ['dhRed', 'dhWhite', 'dhRed']]));
    }

    /* THE CAMERAS */
    for (const [s, side, out, h] of [[240, 1, 3.2, 4], [346, -1, 3.2, 3.6], [446, 1, 3.4, 4], [794, 1, 3.4, 3.6], [1066, -1, 3.6, 4], [1168, -1, 3.8, 4.4], [1826, 1, 5.4, 5]]) {
      const q = F.beside(K, s, side, out);
      F.mast(B, K, q.x, q.z, side > 0 ? q.way : back(q.way), h);
    }
  },
};
