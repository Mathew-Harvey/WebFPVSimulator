/*
 * dhhollow.js: TIMBER HOLLOW, what a person has to say about the track that
 * dhhollow.data.js measures and dhhollow.place.js furnishes: what each
 * stretch of it is made of, what was built on it, what stands beside it.
 *
 * One from the old round mountains of the American east, upside down as they
 * are there: the village is on the ridge and the lifts are at the bottom. Down
 * the strip under the chairs, over two mounds and a whole road, across a mown
 * ski run and round a fan of orange clay into a wood of oak and birch and
 * maple as tall as a church. Then it gets worse: a double ledge of sandstone
 * under the ropes, a shelf over a ravine, two hairpins, and more loose stone
 * in one piece than any other race track has. An October morning, leaves
 * coming down, and mist in the hollow that has not made up its mind.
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

import { rock } from '../build.js';
import { added, unpack } from './course.js';
import { gable } from './gable.js';
import data from './dhhollow.data.js';
import surveyed from './dhhollow.place.js';
import flights from './dhhollow.run.js';

/* The chairs hang over the first of it. Laid on the measured line three of the
 * lift's towers came down in the trail, which is as wide a mistake as either
 * was measured to: the upper half of the lift is drawn over to the left, by
 * nothing at mid station and by eight metres at the top. */
const over = (x, z) => {
  const t = Math.max(0, Math.min(1, (x - 1080) / 4800));
  return [Math.round(x - 36 * t), Math.round(z + 71 * t)];
};
const pairs = (q) => {
  const out = [];
  for (let i = 0; i + 1 < q.length; i += 2) {
    out.push(...over(q[i], q[i + 1]));
  }
  return out;
};
const HIGH = [158, 176, 132, 100, 80, 30, 78, 78, 78, 110, 110];
const place = {
  ...surveyed,
  lifts: surveyed.lifts.map(([sort, ...at]) => [sort, ...pairs(at)]),
  towers: surveyed.towers.map(([sort, h, x, z]) => [sort, h, ...over(x, z)]),
  /* and the big lodge that looks down on the road, which the map forgot */
  buildings: [...surveyed.buildings.map((q, i) => [HIGH[i], ...q.slice(1)]), [120, 0, 5390, 3440, 5630, 3440, 5630, 3590, 5390, 3590]],
  roads: [...surveyed.roads, [0, 35, 5786, 2891, 5776, 2830, 5762, 2760]],
  /* the creek behind the finish */
  streams: surveyed.streams.map(([, ...at]) => [40, ...at]),
};

const left = ([x, z]) => [z, -x];
const back = ([x, z]) => [-x, -z];
const spot = (x, z, way, u, v) => [x + way[0] * u + way[1] * v, z + way[1] * u - way[0] * v];
const unit = (x, z) => {
  const l = Math.sqrt(x * x + z * z) || 1;
  return [x / l, z / l];
};

/* SLABS OF SANDSTONE bedded in the trail: each its own ragged plate, laid on
 * the ground corner by corner and a finger proud of it. Only drawn: what they
 * do to a wheel is the ground's `rough`. */
const STONE = ['dhRockGrey', 'dhPole', 'dhRockGrey'];
function plates(B, K, s0, s1, many, [r0, r1], wide = 0.8) {
  const { R } = K;
  for (let s = s0; s < s1; s += 1 / many) {
    const r = R.range(r0, r1);
    const c = K.at(s + R.range(-0.3, 0.3), R.range(-1, 1) * K.course.halfAt(s) * wide);
    const n = 6;
    const turn = R.range(0, 6.283);
    const long = R.range(1, 1.8);
    const up = R.range(0.035, 0.08);
    const ring = [];
    for (let k = 0; k < n; k += 1) {
      const a = turn + ((k + R.range(-0.3, 0.3)) * 6.283) / n;
      const q = r * R.range(0.78, 1.1);
      const u = Math.cos(a) * q;
      const v = Math.sin(a) * q * long;
      const x = c.x + c.hx * u - c.hz * v;
      const z = c.z + c.hz * u + c.hx * v;
      ring.push([x, K.ground.floor(x, z) + up, z]);
    }
    const mid = [c.x, K.ground.floor(c.x, c.z) + up + 0.015, c.z];
    const pos = [];
    for (let k = 0; k < n; k += 1) {
      const [p, q] = [ring[k], ring[(k + 1) % n]];
      pos.push(...mid, ...q, ...p);
      pos.push(...p, ...q, q[0], q[1] - 0.2, q[2], ...p, q[0], q[1] - 0.2, q[2], p[0], p[1] - 0.2, p[2]);
    }
    B.raw(R.pick(STONE), pos);
  }
}

/* BLOCKS that came down the hill and stopped: a boot's length clear of the
 * trail, a third of them with moss on their backs. */
function blocks(B, K, s0, s1, step, side, [r0, r1], { tall = [0.6, 1.1], out = [0.45, 1.1], moss = 0.3 } = {}) {
  const { R } = K;
  for (let s = s0; s < s1; s += step * R.range(0.7, 1.3)) {
    const sd = side || (R.chance(0.5) ? 1 : -1);
    const r = R.range(r0, r1);
    const p = K.at(s, sd * (K.course.halfAt(s) + r + R.range(out[0], out[1])));
    if (K.ground.find(p.x, p.z, K.nr) && Math.abs(K.nr.d) - K.nr.half < r * 0.9 + 0.35) {
      continue;
    }
    const y = K.ground.hill(p.x, p.z);
    const h = r * R.range(tall[0], tall[1]);
    rock(B, R, p.x, p.z, y, r, h, R.pick(STONE));
    if (R.chance(moss)) {
      const was = B.rocks[B.rocks.length - 1];
      B.rocks.push({ ...was, x: p.x + R.range(-0.08, 0.08) * r, z: p.z + R.range(-0.08, 0.08) * r, y: y + h * 0.16, r: r * 0.86, h: h * 0.93, m: 'dhGrass' });
    }
    B.clearing(p.x, p.z, r);
  }
}

/* A LEDGE: sandstone breaks in courses, so it is laid in courses, each set
 * back from and turned a little against the one under it. (x, z) is its foot
 * and `way` runs along its face. */
function ledge(B, K, x, z, way, len, high, deep = 1.6) {
  const { R } = K;
  const n = Math.max(2, Math.round(high / 0.42));
  const m = Math.max(1, Math.round(len / 2.4));
  for (let i = 0; i < m; i += 1) {
    const u = ((i + 0.5) / m - 0.5) * len;
    const [fx, fz] = spot(x, z, way, u, 0);
    const y = K.ground.land(fx, fz) - 0.4;
    const tall = n - (i === 0 || i === m - 1 ? 1 : 0);
    for (let k = 0; k < tall; k += 1) {
      const c = spot(x, z, way, u + R.range(-0.25, 0.25), k * 0.17 + R.range(-0.12, 0.12));
      const h = high / n + (k === 0 ? 0.4 : 0);
      const w = unit(way[0] + R.range(-0.07, 0.07), way[1] + R.range(-0.07, 0.07));
      B.slab(R.pick(STONE), c[0], y + (k === 0 ? 0 : 0.4 + (k * high) / n), c[1], w, len / m + R.range(-0.1, 0.4), h - 0.05, deep, { name: 'ledge' });
    }
    B.clearing(fx, fz, deep);
  }
}

/* LEAVES that have come down and that wheels have blown to the sides: thick
 * along the edges, thin in the middle, thickest where a berm catches them. */
const LEAF = ['dhLarch', 'dhLarchDeep', 'dhPlasterRust', 'dhLarch'];
function leaves(B, K, s0, s1, many) {
  const { R } = K;
  const lots = new Map();
  for (let s = s0; s < s1; s += 5 / many) {
    const half = K.course.halfAt(s);
    const e = R.range(0, 1);
    const d = (R.chance(0.5) ? 1 : -1) * (half + 1.7 - 3 * e * e);
    const n = R.pick([1, 2, 3, 6, 9, 12]);
    const wide = 0.12 + n * 0.035;
    for (let k = 0; k < n; k += 1) {
      const c = K.at(s + R.range(-1.6, 1.6) * wide, d + R.range(-1, 1) * wide);
      const r = R.range(0.045, 0.085);
      const a = R.range(0, 6.283);
      const [u, v] = [Math.cos(a) * r, Math.sin(a) * r];
      const P = (i, j) => {
        const x = c.x + u * i - v * j;
        const z = c.z + v * i + u * j;
        return [x, K.ground.floor(x, z) + 0.015 + R.range(0, 0.025), z];
      };
      const q = [P(1.2, 0), P(0, 0.8), P(-1, 0), P(0, -0.8)];
      const m = R.pick(LEAF);
      const key = `${m},${Math.floor(s / 24)}`;
      if (!lots.has(key)) {
        lots.set(key, { m, pos: [] });
      }
      lots.get(key).pos.push(...q[0], ...q[2], ...q[1], ...q[0], ...q[3], ...q[2]);
    }
  }
  B.dress(() => lots.forEach(({ m, pos }) => B.raw(m, pos, true)));
}

/* A RAIL FENCE of split logs laid in a zigzag, no nail in it, as they are
 * laid there. */
function snake(B, K, s0, s1, side, out) {
  const { R } = K;
  let was = null;
  let turn = 1;
  for (let s = s0; s <= s1; s += 2.6) {
    const p = K.at(s, side * (K.course.halfAt(s) + out + 0.45 * turn));
    const y = K.ground.land(p.x, p.z);
    if (was) {
      for (let k = 0; k < 4; k += 1) {
        const h = 0.12 + k * 0.27 + (turn > 0 ? 0.1 : 0);
        const [dx, dz] = unit(p.x - was.x, p.z - was.z);
        B.bar(R.pick(['dhPole', 'dhTimberDark', 'dhPole']), [was.x - dx * 0.25, was.y + h, was.z - dz * 0.25], [p.x + dx * 0.25, y + h, p.z + dz * 0.25], 0.075, { name: 'rail fence' });
      }
      B.clearing((p.x + was.x) / 2, (p.z + was.z) / 2, 1.2);
    }
    was = { x: p.x, y, z: p.z };
    turn = -turn;
  }
}

/* A ROUND BALE of hay on a mown slope, and a wall of square ones, two high,
 * at the outside of a turn. */
function bale(B, K, x, z, way) {
  const y = K.ground.land(x, z) + 0.68;
  const [a, b] = [spot(x, z, way, -0.62, 0), spot(x, z, way, 0.62, 0)];
  B.cyl('dhPlasterOchre', [a[0], y, a[1]], [b[0], y, b[1]], 0.75, 18);
  B.dress(() => {
    for (const r of [0.55, 0.3]) {
      B.cyl(r > 0.4 ? 'dhGrassDry' : 'dhPlasterOchre', [a[0] - way[0] * 0.02, y, a[1] - way[1] * 0.02], [b[0] + way[0] * 0.02, y, b[1] + way[1] * 0.02], r, 16);
    }
  });
  B.slab(null, x, y - 0.75, z, way, 1.24, 1.42, 1.2, { name: 'hay bale' });
  B.clearing(x, z, 1.4);
}
function bales(B, K, s0, s1, side, out) {
  const { R } = K;
  for (let r = 0; r < 2; r += 1) {
    for (let s = s0 + r * 0.55; s < s1 - r * 0.6; s += 1.12) {
      const p = K.at(s, side * (K.course.halfAt(s) + out));
      const w = unit(p.hx + R.range(-0.05, 0.05), p.hz + R.range(-0.05, 0.05));
      B.slab(R.pick(['dhPlasterOchre', 'dhPlasterOchre', 'dhGrassDry']), p.x, K.ground.floor(p.x, p.z) - 0.12 + r * 0.44, p.z, w, 1.04, 0.44 + (r ? 0 : 0.1), 0.5, { name: 'hay bale' });
    }
  }
}

/* A PUMPKIN. */
function pumpkin(B, K, x, z, r) {
  const y = K.ground.floor(x, z);
  B.cap('dhOrange', [x - r * 0.3, y + r * 0.7, z], [x + r * 0.3, y + r * 0.7, z], r * 0.8, { name: 'pumpkin', seg: 10 });
  B.dress(() => B.cyl('dhShutter', [x, y + r * 1.35, z], [x + 0.03, y + r * 1.75, z], r * 0.14, 5));
}

/* A PICKUP, nose the way `way` points, and THE BUS that brings everybody up
 * from the bottom, because here the bottom is where the car parks are not. */
function wheels(B, K, x, z, way, us, v, r) {
  for (const u of us) {
    for (const e of [1, -1]) {
      const c = spot(x, z, way, u, e * v);
      const d = spot(x, z, way, u, e * (v - 0.26));
      const y = K.ground.land(c[0], c[1]) + r * 0.95;
      B.cyl('dhIron', [c[0], y, c[1]], [d[0], y, d[1]], r, 14);
      B.dress(() => B.cyl('dhMetal', [c[0], y, c[1]], spot(x, z, way, u, e * (v + 0.02)).reduce((a, k, i) => (i ? [a[0], y, k] : [k]), []), r * 0.5, 10));
    }
  }
}
function pickup(B, K, x, z, way, m) {
  const y = K.ground.land(x, z);
  const put = (mat, u, v, up, l, h, d, solid = true) => {
    const c = spot(x, z, way, u, v);
    B.slab(mat, c[0], y + up, c[1], way, l, h, d, { name: 'pickup', solid });
  };
  put(m, 1.95, 0, 0.5, 1.5, 0.62, 1.86);
  put(m, 0.3, 0, 0.5, 1.9, 0.68, 1.9);
  put('dhWindow', 0.2, 0, 1.18, 1.6, 0.52, 1.72);
  put(m, 0.15, 0, 1.68, 1.45, 0.1, 1.76);
  for (const v of [0.9, -0.9]) {
    put(m, -1.75, v, 0.5, 2.3, 0.62, 0.1);
  }
  put(m, -2.88, 0, 0.5, 0.1, 0.62, 1.9);
  put('dhIron', -1.75, 0, 0.5, 2.3, 0.2, 1.8);
  put('dhMetal', 2.76, 0, 0.42, 0.14, 0.22, 1.9);
  put('dhMetal', -2.98, 0, 0.42, 0.12, 0.2, 1.9);
  for (const v of [0.72, -0.72]) {
    put('dhWindowLit', 2.71, v, 0.78, 0.06, 0.2, 0.32, false);
    put('dhRed', -2.94, v, 0.75, 0.06, 0.26, 0.16, false);
  }
  wheels(B, K, x, z, way, [1.75, -1.75], 0.95, 0.4);
  B.clearing(x, z, 3.2);
}
function bus(B, K, x, z, way) {
  const y = K.ground.land(x, z);
  const put = (mat, u, v, up, l, h, d, solid = true) => {
    const c = spot(x, z, way, u, v);
    B.slab(mat, c[0], y + up, c[1], way, l, h, d, { name: 'bus', solid });
  };
  put('dhBannerYellow', -0.6, 0, 0.55, 8.4, 1.1, 2.4);
  put('dhWindow', -0.6, 0, 1.65, 8.3, 0.72, 2.34);
  put('dhBannerYellow', -0.6, 0, 2.37, 8.4, 0.34, 2.4);
  put('dhWhite', -0.6, 0, 2.71, 7.9, 0.14, 2.0);
  put('dhBannerYellow', 4.3, 0, 0.55, 1.5, 0.86, 2.1);
  put('dhIron', 5.1, 0, 0.45, 0.16, 0.3, 2.3);
  put('dhIron', 5.04, 0, 0.8, 0.08, 0.5, 1.1, false);
  for (const v of [1.21, -1.21]) {
    for (const h of [0.86, 1.32]) {
      put('dhIron', -0.6, v, h, 8.4, 0.07, 0.03, false);
    }
    for (let u = -4.7; u < 3.6; u += 1.02) {
      put('dhBannerYellow', u, v * 0.985, 1.65, 0.13, 0.72, 0.05, false);
    }
    put('dhWindowLit', 5.02, v * 0.68, 0.95, 0.08, 0.24, 0.24, false);
  }
  wheels(B, K, x, z, way, [3.6, -2.9], 1.16, 0.48);
  B.clearing(x, z, 5.4);
}

/* A DEER at the edge of the wood, nose the way `way` points: one with its head
 * down, one that has heard something. */
function deer(B, K, x, z, way, up) {
  const y = K.ground.land(x, z);
  const P = (u, v, h) => {
    const [a, b] = spot(x, z, way, u, v);
    return [a, y + h, b];
  };
  B.cap('dhCedar', P(-0.42, 0, 0.98), P(0.4, 0, 1.0), 0.23, { name: 'deer', seg: 9 });
  const poll = up ? P(0.78, 0, 1.62) : P(0.98, 0, 0.62);
  const nose = up ? P(1.02, 0, 1.54) : P(1.14, 0, 0.36);
  B.cap('dhCedar', P(0.45, 0, 1.1), poll, 0.11, { name: 'deer', seg: 7 });
  B.cap('dhCedar', poll, nose, 0.085, { name: 'deer', seg: 7 });
  B.dress(() => {
    for (const [u, v] of [[0.36, 0.12], [0.36, -0.12], [-0.42, 0.12], [-0.42, -0.12]]) {
      const g = P(u, v, 0);
      B.cyl('dhCedarDark', [g[0], K.ground.land(g[0], g[2]) - 0.03, g[2]], P(u, v, 0.9), 0.04, 5);
    }
    B.cyl('dhWhite', P(-0.62, 0, 1.1), P(-0.7, 0, up ? 1.42 : 0.86), 0.07, 5);
    for (const v of [1, -1]) {
      B.cyl('dhCedar', [poll[0], poll[1] + 0.05, poll[2]], [poll[0] + way[1] * v * 0.2, poll[1] + 0.2, poll[2] - way[0] * v * 0.2], 0.045, 4);
    }
  });
}

/* A SNOW GUN put away till winter: a fan in a drum on a post. */
function gun(B, K, F, s, side, out) {
  const p = F.beside(K, s, side, out);
  const y = K.ground.land(p.x, p.z);
  B.post('dhMetal', p.x, p.z, y - 0.5, y + 2.7, 0.1, { name: 'snow gun' });
  B.cap('dhOrange', [p.x, y, p.z], [p.x, y + 1.4, p.z], 0.28, { name: 'snow gun' });
  const w = p.way;
  B.bar('dhNavy', [p.x - w[0] * 0.7, y + 2.8, p.z - w[1] * 0.7], [p.x + w[0] * 0.6, y + 3.25, p.z + w[1] * 0.6], 0.4, { name: 'snow gun' });
  B.dress(() => B.cyl('dhWhite', [p.x + w[0] * 0.55, y + 3.23, p.z + w[1] * 0.55], [p.x + w[0] * 0.88, y + 3.34, p.z + w[1] * 0.88], 0.45, 14));
  B.clearing(p.x, p.z, 1.2);
}

/* THE SIGN AT THE TOP OF A RUN: two black diamonds. */
function diamonds(B, K, F, s, side, out) {
  const p = F.beside(K, s, side, out);
  const across = left(p.way);
  B.slab('dhWhite', p.x, p.y + 1.35, p.z, across, 1.7, 1, 0.07, { name: 'run sign' });
  for (const u of [-0.4, 0.4]) {
    const [x, z] = [p.x + across[0] * u - p.way[0] * 0.045, p.z + across[1] * u - p.way[1] * 0.045];
    const [a, b, c, d] = [[0, 0.4], [0.36, 0], [0, -0.4], [-0.36, 0]].map(([i, j]) => [x + across[0] * i, p.y + 1.85 + j, z + across[1] * i]);
    B.raw('dhIron', [...a, ...b, ...c, ...a, ...c, ...d, ...a, ...c, ...b, ...a, ...d, ...c]);
  }
  for (const u of [0.73, -0.73]) {
    B.post('dhTimber', p.x + across[0] * u + p.way[0] * 0.08, p.z + across[1] * u + p.way[1] * 0.08, p.y - 0.5, p.y + 2.45, 0.05, { name: 'run sign' });
  }
}

/* A STATION of the chairs: a long low blue roof on two legs of concrete, the
 * great wheel under it, the hut the one who runs it sits in. */
function station(B, K, F, x, z, way) {
  const y = K.ground.land(x, z);
  for (const u of [-4.5, 5]) {
    const c = spot(x, z, way, u, 0);
    B.slab('dhConcrete', c[0], y - 1.2, c[1], way, 1.6, 5.2, 1.3, { name: 'lift station' });
  }
  B.slab('dhMetal', x, y + 4, z, way, 15, 1.15, 4.6, { name: 'lift station' });
  B.slab('dhNavy', x, y + 4.35, z, way, 15.1, 0.3, 4.7, { solid: false });
  gable(B, 'dhTileBlue', 'dhMetal', [x, z], way, 17, 6.6, y + 5.2, 0.42, 0.2, 0.4);
  const w = spot(x, z, way, 4.2, 0);
  B.cyl('dhYellow', [w[0], y + 3.62, w[1]], [w[0], y + 3.84, w[1]], 2.3, 22);
  B.cyl('dhIron', [w[0], y + 3.55, w[1]], [w[0], y + 3.9, w[1]], 0.5, 12);
  const h = spot(x, z, way, -2, 5.6);
  F.shed(B, K, h[0], h[1], way, 3.4, 2.8, 2.5, { wall: 'dhCedar', roof: 'dhTileBlue', base: 'dhConcrete' });
  B.clearing(x, z, 9.5);
}

/* THE RIDGES across the valley, one behind the other to the end of the world
 * and every one as level as a table: what these mountains are, seen from any
 * of them. Each is a strip stood on the valley, nearer than it is and as much
 * lower, a tone paler than the one before it. [how far, how high, tone] */
const RIDGES = [[1300, 178, 'dhNavy'], [1450, 238, 'dhNet'], [1600, 302, 'dhNet'], [1750, 372, 'dhShutterBlue'], [1900, 452, 'dhPlasterBlue']];
function ridges(B, K) {
  const { R } = K;
  RIDGES.forEach(([far, high, m], n) => {
    const pos = [];
    const steps = 150;
    let was = null;
    const [a, b, c] = [R.range(0, 6), R.range(0, 6), R.range(0, 6)];
    for (let i = 0; i <= steps; i += 1) {
      /* from north by west to south east, round the middle of the track */
      const t = -1.75 + (4.4 * i) / steps;
      const r = far * (1 + 0.05 * Math.sin(t * 3 + a));
      const x = -500 - r * Math.cos(t);
      const z = -100 + r * Math.sin(t);
      const y = high + far * (0.016 * Math.sin(t * 5.3 + b) + 0.009 * Math.sin(t * 12.1 + c) + 0.0035 * Math.sin(t * 37 + a)) + R.range(-1, 1) * far * 0.0009;
      const q = [[x, y, z], [x * 0.93, y * 0.55 - 40, z * 0.93], [x * 0.84, -140, z * 0.84]];
      if (was) {
        for (let k = 0; k < 2; k += 1) {
          pos.push(...was[k], ...q[k + 1], ...was[k + 1], ...was[k], ...q[k], ...q[k + 1]);
        }
      }
      was = q;
    }
    /* near is measured to the box round the whole of it, and it is drawn from
     * wherever the track is: a pebble deep under the middle of it */
    for (const [x, z] of [[-1100, -700], [1100, 700]]) {
      pos.push(x, -140, z, x + 1, -140, z, x, -140, z + 1);
    }
    B.raws.push({ m, pos, chunk: `np-ridge${n}`, fine: false });
  });
}

/* A FACE OF ROCK straight down across the trail under the lip at s, laid in
 * courses like the rest of it. */
function step(B, K, s, high) {
  const { R } = K;
  const half = K.course.halfAt(s) + 0.5;
  const top = K.course.surf(s - 0.01);
  const n = 3;
  for (let k = 0; k < n; k += 1) {
    let d = -half;
    while (d < half) {
      const w = Math.min(half - d, R.range(0.9, 1.9));
      const p = K.at(s + 0.02 + k * 0.05 + R.range(0, 0.1), d + w / 2);
      const rise = K.course.riseAt(s, d + w / 2);
      B.slab(R.pick(STONE), p.x, top + rise - 0.03 - ((k + 1) * high) / n, p.z, left([p.hx, p.hz]), w + 0.03, high / n + 0.01 - 0.03 * (k % 2), 0.5, { name: 'step', solid: false });
      d += w;
    }
  }
}

/* THE WOOD THINNED where nobody rides. Nine thousand hardwoods were counted
 * here, and every one of them is a round crown: past the first rows a crown
 * stands behind three others, so some are left out and what is left is a little
 * bigger, the ground under them as much a wood's floor as it was. */
const LINE = [added(unpack(data.x, data.length + 1), 2), added(unpack(data.z, data.length + 1), 2)];
function thinned(t, roll) {
  let d2 = Infinity;
  for (let i = 0; i < LINE[0].length; i += 8) {
    const [dx, dz] = [t.x - LINE[0][i] / 100, t.z - LINE[1][i] / 100];
    d2 = Math.min(d2, dx * dx + dz * dz);
  }
  const keep = d2 < 16 * 16 ? 1 : (d2 < 34 * 34 ? 0.66 : 0.46);
  if ((roll * 7919) % 1 > keep) {
    return false;
  }
  t.share = 1 / keep;
  t.h *= 1 + (1 - keep) * 0.2;
  return true;
}

const GAPS = [
  /* two mounds of clay, one after the other, dug since it was measured */
  { s0: 96, s1: 107.6, lip: 0.1, ramp: 4, deep: 2.2, up: 0.5, land: 6, name: 'Twin mounds' },
  /* off the bank, over the whole of the road and on to the far bank */
  { s0: 203, s1: 220.2, lip: 0.5, ramp: 9, deep: 2.4, name: 'Over the lane' },
  { s0: 350, s1: 360.6, lip: 0.1, ramp: 4, deep: 1.3, up: 0.2, land: 5, name: 'Meadow leap' },
  /* the two ledges, each a step straight down */
  { s0: 995.6, s1: 998.9, deep: 1.5, name: 'Upper ledge' },
  { s0: 1006.6, s1: 1010.4, deep: 1.4, name: 'Lower ledge' },
  { s0: 1856, s1: 1865.4, lip: 0.1, ramp: 4, deep: 1.4, up: 0.2, land: 5, name: 'Last hop' },
];

/* The far bank as it was dug, metres off it at each metre from 218 on. */
const FAR_BANK = [0.3, 0.9, 1.3, 1.3, 1.28, 1.25, 1.2, 1.18, 1.2, 1.05, 0.87, 0.62, 0.4, 0.28, 0.2, 0.1];

export const SPEC = {
  id: 'dhhollow',
  name: 'Timber Hollow',
  doc: 'trk-945cc9c1',
  card: { eye: [566, 396, 290], at: [590, 394, 300] },
  data,
  place,
  /* a flight is written down from where the wheels left, a hand before the
   * lip, and the hole begins at the lip */
  flights: flights.map((f) => {
    const g = GAPS.find((q) => f[0] > q.s0 - 3 && f[0] < q.s0);
    return g ? [g.s0, f[1], f[2]] : f;
  }),
  seed: 67,
  finish: 1911,

  /* the berm above the road is built as high as a man: a bike leaned into it
   * keeps the speed that carries it over */
  ground: [
    { s0: -1, s1: 4, kind: 'wood', rough: 0.05 },
    { s0: 4, s1: 28, kind: 'grass', rough: 0.25 },
    { s0: 28, s1: 54, kind: 'hard', rough: 0.12 },
    { s0: 54, s1: 84, kind: 'grass', rough: 0.3 },
    { s0: 84, s1: 124, kind: 'hard', rough: 0.1 },
    { s0: 124, s1: 172, kind: 'grass', rough: 0.2 },
    { s0: 172, s1: 204, kind: 'hard', hold: 3, rough: 0.03 },
    { s0: 220, s1: 252, kind: 'hard', hold: 1.5, rough: 0.12 },
    { s0: 252, s1: 298, kind: 'dirt', rough: 0.4 },
    { s0: 298, s1: 338, kind: 'grass', rough: 0.25 },
    { s0: 338, s1: 372, kind: 'hard', rough: 0.1 },
    { s0: 372, s1: 438, kind: 'grass', rough: 0.3 },
    { s0: 438, s1: 484, kind: 'dirt', hold: 0.96, rough: 0.3 },
    { s0: 484, s1: 579, kind: 'loam', hold: 0.95, rough: 0.6 },
    { s0: 579, s1: 637, kind: 'dirt', rough: 0.35 },
    { s0: 637, s1: 668, kind: 'loam', hold: 0.95, rough: 0.75 },
    { s0: 668, s1: 782, kind: 'dirt', rough: 0.35 },
    { s0: 782, s1: 800, kind: 'hard', rough: 0.12 },
    { s0: 800, s1: 832, kind: 'dirt', rough: 0.35 },
    { s0: 832, s1: 976, kind: 'loam', hold: 0.93, rough: 0.8 },
    { s0: 976, s1: 985, kind: 'dirt', rough: 0.4 },
    { s0: 985, s1: 1052, kind: 'rock', hold: 0.93, rough: 0.8 },
    { s0: 1052, s1: 1072, kind: 'loam', hold: 0.95, rough: 0.6 },
    { s0: 1072, s1: 1128, kind: 'loam', hold: 0.93, rough: 0.8 },
    { s0: 1128, s1: 1140, kind: 'rock', hold: 0.94, rough: 0.7 },
    { s0: 1140, s1: 1246, kind: 'dirt', hold: 0.96, rough: 0.5 },
    { s0: 1246, s1: 1430, kind: 'rock', hold: 0.92, rough: 0.95 },
    { s0: 1430, s1: 1442, kind: 'grass', rough: 0.25 },
    { s0: 1442, s1: 1484, kind: 'rock', hold: 0.93, rough: 0.85 },
    { s0: 1484, s1: 1502, kind: 'dirt', rough: 0.4 },
    { s0: 1502, s1: 1596, kind: 'grass', rough: 0.25 },
    { s0: 1596, s1: 1614, kind: 'dirt', rough: 0.35 },
    { s0: 1614, s1: 1738, kind: 'loam', hold: 0.96, rough: 0.6 },
    { s0: 1738, s1: 1752, kind: 'hard', rough: 0.1 },
    { s0: 1752, s1: 1826, kind: 'loam', rough: 0.4 },
    { s0: 1826, s1: 1890, kind: 'hard', rough: 0.14 },
    { s0: 1890, s1: 1940, kind: 'hard', rough: 0.1 },
  ],
  gaps: GAPS,
  /* the far bank of the road, cut down to the way a bike comes in over it */
  lifts: FAR_BANK.map((up, i) => ({ s0: 217 + i, s1: 219 + i, up: -up, t0: 0.5, t1: 0.5 })),
  wide: [{ s0: 1164, s1: 1186, half: 1.55 }],
  decks: [{ s0: 0, s1: 4, flat: 0 }],
  zones: [
    { name: 'Twin mounds', s0: 88, s1: 118 },
    { name: 'Over the lane', s0: 196, s1: 232 },
    { name: 'Clay fan', s0: 438, s1: 498 },
    { name: 'Snake walls', s0: 579, s1: 637 },
    { name: 'Crooked roots', s0: 832, s1: 976 },
    { name: 'Twin ledges', s0: 992, s1: 1014 },
    { name: 'Ravine shelf', s0: 1055, s1: 1148 },
    { name: 'Tight elbows', s0: 1160, s1: 1246 },
    { name: 'Endless stones', s0: 1246, s1: 1484 },
    { name: 'Last hop', s0: 1850, s1: 1884 },
  ],

  /* red spruce along the ridge, then one tall wood of oak, birch and maple
   * all the way down, a dark hemlock here and there in it */
  woods: (t, roll) => {
    if (!thinned(t, roll)) {
      return null;
    }
    if (t.y > 392) {
      return roll < 0.52 ? 'spruce' : (roll < 0.66 ? 'birch' : (roll < 0.84 ? 'maple' : 'oak'));
    }
    if (roll < 0.05) {
      return 'spruce';
    }
    return roll < 0.38 ? 'oak' : (roll < 0.66 ? 'birch' : 'maple');
  },
  /* its October: oak gone to russet, birch to gold */
  leaves: {
    oak: [0xd89a4c, 0xa8602e, 0x7c4030, 0x4c2c34],
    birch: [0xf8dc72, 0xe0b040, 0xa87c38, 0x6a5040],
    maple: [0xf4a848, 0xcc6a30, 0x984030, 0x5a2e38],
  },
  /* eight in the morning, the sun just over the next ridge on the left */
  sky: {
    sun: { color: 0xffd6a0, intensity: 3.5, at: [-9, 26, 50] },
    fill: { color: 0x8c9ee0, intensity: 0.9, at: [30, 34, -44] },
    bounce: { color: 0xe0b890, intensity: 0.34 },
    hemi: { sky: 0xc8d2ea, ground: 0xb0a090, intensity: 1.75 },
    fog: { color: 0xa9c0e0, near: 1, far: 4.6 },
    sky: { top: 0x5c86bc, mid: 0xa4bcd6, haze: 0xffe0b4, cloud: 0xfff0dc, cloudOpacity: 0.5, cloudShade: 0xb4b0c4, cloudShadeOpacity: 0.4 },
    hills: { far: 0xa8b8d4, near: 0x7c90b4 },
    grade: { shadowTint: 0xb6b4de, lightTint: 0xfff0d6, saturation: 1.02, warmth: 0.02, vignette: 0.18 },
    air: 0xffdcae,
    mist: 0.85,
  },
  look: {
    grass: [0x96924a, 0xb2a04e], dry: 0xc89e54,
    floor: [0x9a5e34, 0xc08038], moss: 0x7e8a3e,
    rock: [0x9a8c7a, 0xb8a892], steep: 1.0,
    dirt: 0xb88458, loose: 0xcfa67c, worn: 0x8f6242, loam: 0x74503a,
    stone: 0xb4a084, slab: 0xb09a7c,
    gravel: 0xc8b89e, tar: 0x7c7880,
    water: [0x4c7a80, 0x9cbcb8],
    leaf: [0xa8643a, 0xd09a44, 0x6e4438],
    flower: [0xe8b43c, 0x9a7ad0], flowers: 0.35,
    fern: [0xb8803a, 0x9c7a34, 0xc89a48], blooms: [0xe8b43c, 0x9a7ad0, 0xf2e6d0, 0xc87a3a],
    pebbles: [0xa09078, 0xb4a48c, 0x86785e, 0x94806c],
    boulder: 'dhRockGrey', stones: 0.55,
    line: 1200, bare: 1600, snow: 2400,
  },
  stripes: [0xf07a2a, 0x2c3a5c],
  pads: 'dhOrange',
  dressed: { wall: 'dhRed', trim: 'dhWhite', post: 'dhTimberDark', roof: 'dhMetal', arch: 'dhOrange', band: 'dhWhite' },
  tower: [8, -9.5],
  houses: { wall: 'dhCedarDark', base: 'dhWallStone', roof: 'dhTileGrey', flat: 'dhTileGrey', shutter: 'dhShutter' },
  house: {
    1: { wall: 'dhCedar', roof: 'dhShutter' },
    3: { wall: 'dhRed', roof: 'dhMetal' },
    5: { none: true },
    6: { wall: 'dhCedar', roof: 'dhTileTerra' },
    7: { wall: 'dhCedar', roof: 'dhTileGrey' },
    8: { wall: 'dhCedarDark', roof: 'dhShutter' },
    11: { wall: 'dhCedar', roof: 'dhShutter' },
  },
  vinyl: [
    [6, 26, 1], [88, 95, 0], [184, 202, 0], [226, 244, 1], [340, 349, 0], [456, 480, 1],
    [782, 796, 0], [1846, 1855, 0], [1866, 1920, 0],
  ],
  crowd: [
    [4, 44, 0, 0.35, 1], [86, 122, 0, 0.45, 2], [176, 202, 0, 0.45, 1], [224, 252, 0, 0.6, 2], [336, 376, 0, 0.35, 1],
    [440, 500, 0, 0.35, 2], [576, 640, 0, 0.25, 1], [722, 760, 0, 0.2, 1], [780, 812, 0, 0.35, 1], [980, 1052, 0, 0.55, 2],
    [1054, 1074, 0, 0.35, 1], [1150, 1164, 0, 0.3, 1], [1212, 1248, 0, 0.4, 2], [1300, 1350, 0, 0.3, 1], [1426, 1446, 0, 0.35, 1],
    [1484, 1510, 0, 0.35, 1], [1820, 1866, 0, 0.45, 2], [1866, 1926, 0, 0.8, 3],
  ],
  /* the gravel it all ends on, the scrape of bare clay beside the ski run, and
   * what is round the station at the top */
  yards: [
    [0, -738, -384, -752, -380, -778, -374, -806, -372, -808, -392, -784, -404, -772, -424, -756, -420, -748, -402],
    [2, 414, 296, 414, 312, 382, 308, 380, 293],
    [0, 772, 398, 768, 412, 780, 428, 800, 432, 806, 416, 790, 404],
  ],

  dress(B, K, F) {
    const { ground } = K;
    ridges(B, K);

    /* THE TOP: the station of the chairs, tents, a rack of bales */
    station(B, K, F, 783, 419, unit(-0.894, -0.448));
    for (const [x, z, m] of [[776, 404, 'dhTent'], [779.6, 400.6, 'dhOrange'], [783.2, 397.2, 'dhTent']]) {
      F.tent(B, K, x, z, unit(1, -0.9), 3, 3, m, m === 'dhTent' ? 'dhOrange' : 'dhWhite');
    }
    diamonds(B, K, F, 9, 1, 1.4);

    /* THE ROAD: a bus and a pickup pulled in to watch, a rail fence */
    bus(B, K, 580.2, 321, unit(0.05, 1));
    pickup(B, K, 577.6, 279.5, unit(-0.16, -1), 'dhTeal');
    pickup(B, K, 584.2, 338, unit(0.12, 1), 'dhRed');
    snake(B, K, 238, 262, 1, 5.4);
    snake(B, K, 126, 172, -1, 4.6);

    /* THE SKI RUNS: guns, signs, hay that was cut in September, deer */
    for (const [s, side, out] of [[318, -1, 7], [392, -1, 7.5], [430, 1, 6], [1508, -1, 5.5], [1556, 1, 6], [1590, -1, 6]]) {
      gun(B, K, F, s, side, out);
    }
    diamonds(B, K, F, 300, -1, 1.6);
    diamonds(B, K, F, 1490, 1, 1.6);
    for (const [s, d, a, b] of [[326, 12, 1, 0.3], [336, 17, 0.4, 1], [384, -13, 1, -0.4], [402, 17, 0.6, 1], [414, -15, 1, 0.5], [448, 15, 0.3, 1], [1516, 11, 1, 0.6], [1534, -10, 0.5, 1], [1570, 10, 1, -0.2]]) {
      const p = K.at(s, d);
      bale(B, K, p.x, p.z, unit(a, b));
    }
    for (const [s, d, a, b, up] of [[1524, -12.5, 0.4, 1, true], [1528, -13.5, -1, 0.2, false], [1532, -15, 0.8, 0.5, false], [360, 24, -0.3, 1, true]]) {
      const p = K.at(s, d);
      deer(B, K, p.x, p.z, unit(a, b), up);
    }

    /* THE TWIN LEDGES: the drop laid in courses either side of the way down,
     * and the stone people sit on to look at it */
    for (const [s, side, out, len, high] of [[998, 1, 1.8, 5, 1.7], [998, -1, 1.9, 5, 1.9], [1009.5, 1, 2, 4, 1.4], [1009.5, -1, 1.8, 4.4, 1.6]]) {
      const p = K.at(s, side * (K.course.halfAt(s) + out + len / 2 - 0.6));
      ledge(B, K, p.x, p.z, left([p.hx, p.hz]), len, high, 1.8);
    }
    step(B, K, 995.6, 1.5);
    step(B, K, 1006.6, 1.35);
    plates(B, K, 990, 995, 2.2, [0.5, 0.95]);
    plates(B, K, 999.5, 1006.4, 2, [0.5, 0.95]);
    plates(B, K, 1011, 1052, 1.8, [0.4, 0.9]);
    blocks(B, K, 1012, 1052, 2, 1, [0.45, 1.0], { tall: [0.7, 1.15] });
    blocks(B, K, 1012, 1052, 2, -1, [0.45, 1.0], { tall: [0.7, 1.15] });

    /* THE CHUTE beside its break of rock, and THE SHELF over the ravine */
    ledge(B, K, -44, -36.6, unit(-0.95, -0.3), 18, 2.1, 2.2);
    blocks(B, K, 1055, 1072, 3, 1, [0.4, 0.8]);
    blocks(B, K, 1078, 1128, 7, 1, [0.4, 0.9]);
    plates(B, K, 1080, 1128, 0.5, [0.35, 0.7]);
    plates(B, K, 1128, 1141, 1.8, [0.45, 0.8]);
    blocks(B, K, 1127, 1142, 2.2, 1, [0.5, 0.9]);
    F.fence(B, K, 1076, 1126, -1, 0.7, { rails: 3, h: 1.2 });
    F.fence(B, K, 1216, 1227, 1, 0.75, { rails: 3, h: 1.2 });
    F.fence(B, K, 1229, 1244, -1, 0.75, { rails: 3, h: 1.2 });
    blocks(B, K, 1150, 1244, 8, 0, [0.4, 0.9], { out: [0.6, 2.4] });

    /* THE STONES: more than two hundred metres of them, slabs underfoot and
     * blocks to the knee and the shoulder close on both sides, and behind
     * them the ones as big as a van that the rest broke off */
    for (const [a, b] of [[1246, 1429], [1443, 1484]]) {
      plates(B, K, a, b, 1.9, [0.4, 0.95], 0.88);
      blocks(B, K, a, b, 2.4, 1, [0.4, 1.0], { tall: [0.65, 1.2] });
      blocks(B, K, a, b, 2.4, -1, [0.4, 1.0], { tall: [0.65, 1.2] });
      blocks(B, K, a, b, 8, 1, [1.1, 2.2], { tall: [0.7, 1.15], out: [2.2, 7], moss: 0.5 });
      blocks(B, K, a, b, 9, -1, [1.1, 2.0], { tall: [0.7, 1.15], out: [2.2, 7], moss: 0.5 });
    }

    /* THE LEAVES */
    leaves(B, K, 226, 300, 7);
    leaves(B, K, 484, 990, 11);
    leaves(B, K, 1012, 1246, 9);
    leaves(B, K, 1246, 1484, 6);
    leaves(B, K, 1597, 1850, 11);
    leaves(B, K, 124, 180, 4);

    /* THE FOOT: the other station, the rack its chairs spend the night on,
     * the long white shed, bales and pumpkins, a stand, tents, a screen */
    const up = unit(0.895, 0.445);
    station(B, K, F, -794, -384 + 0.6, up);
    const y = ground.land(-790, -368);
    for (const v of [0, 2.4, 4.8]) {
      const [a, b] = [spot(-792, -372, up, -9, -v - 3), spot(-792, -372, up, 9, -v - 3)];
      B.bar('dhMetal', [a[0], y + 3.4, a[1]], [b[0], y + 3.4, b[1]], 0.09, { name: 'chair rack' });
      for (const c of [a, b]) {
        B.post('dhMetal', c[0], c[1], ground.land(c[0], c[1]) - 0.5, y + 3.4, 0.1, { name: 'chair rack' });
      }
    }
    const shed = [-771, -416.5];
    const long = unit(0.985, 0.17);
    const sy = Math.max(ground.land(...shed), ground.land(...spot(...shed, long, 12, 0)), ground.land(...spot(...shed, long, -12, 0)));
    B.slab('dhWhite', shed[0], sy - 1.4, shed[1], long, 26, 4.6, 8, { name: 'shed' });
    gable(B, 'dhSignWhite', 'dhWhite', shed, long, 27, 9, sy + 3.25, 0.4, 0.2, 0.5);
    B.clearing(...shed, 14);

    /* where the ribbon of the trail stops and the gravel takes over: loose
     * stuff the wheels have dragged on to it, laid over the seam */
    const end = K.at(K.course.length, 0);
    const far = [[-0.6, 4.4], [1.6, 4.1], [3.6, 3], [4.9, 1.2], [5.2, -0.6], [4.4, -2.4], [2.6, -3.8], [-0.6, -4.4]]
      .map(([u, v]) => spot(end.x, end.z, [end.hx, end.hz], u, v));
    const seam = [];
    for (let i = 1; i + 1 < far.length; i += 1) {
      for (const [x, z] of [far[0], far[i + 1], far[i]]) {
        seam.push(x, ground.floor(x, z) + 0.05, z);
      }
    }
    B.raw('dhDirtLoose', seam);

    bales(B, K, 1826, 1845, -1, 0.75);
    for (const [s, side, out, r] of [[1886, 1, 3, 0.34], [1887, 1, 3.4, 0.26], [1885.4, 1, 3.6, 0.3], [1846.6, -1, 1, 0.32], [1847.3, -1, 1.3, 0.24], [3, -1, 1.2, 0.32], [3.8, -1, 1.5, 0.24]]) {
      const p = F.beside(K, s, side, out);
      pumpkin(B, K, p.x, p.z, r);
    }
    const seat = F.beside(K, 1896, -1, 3.6);
    F.stand(B, K, seat.x, seat.z, seat.way, 17, 5, 0.85);
    for (const [s, out, m] of [[1893, 5.6, 'dhTent'], [1897.4, 5.6, 'dhOrange'], [1901.8, 5.6, 'dhTent'], [1906.2, 5.6, 'dhNavy'], [1914, 7, 'dhTent'], [1918.4, 7, 'dhOrange']]) {
      const t = F.beside(K, s, 1, out);
      F.tent(B, K, t.x, t.z, t.way, 3, 3, m, m === 'dhTent' ? 'dhOrange' : 'dhWhite');
    }
    const big = F.beside(K, 1879, -1, 8.5);
    F.screen(B, K, big.x, big.z, big.way, 7);

    /* the cameras and the boards */
    for (const [s, side, out, h] of [[112, 1, 3.8, 3.8], [230, -1, 4, 4.2], [366, 1, 4, 3.6], [1016, -1, 4, 3.4], [1212, 1, 3.6, 3], [1338, 1, 3.6, 3], [1864, -1, 3.8, 4]]) {
      const q = F.beside(K, s, side, out);
      F.mast(B, K, q.x, q.z, side > 0 ? q.way : back(q.way), h);
    }
    for (const [s, side, out] of [[60, 1, 2.6], [182, 1, 2.8], [500, -1, 2.4], [622, 1, 2.4], [812, 1, 2.6], [1602, 1, 2.6], [1756, -1, 2.4]]) {
      F.board(B, K, s, side, out, 'word', 4);
    }
    F.fence(B, K, 936, 972, -1, 0.75, { rails: 3, h: 1.2 });
  },
};
