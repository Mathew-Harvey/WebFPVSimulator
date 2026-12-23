/*
 * dhrenard.js: MONT RENARD, what a person has to say about the track that
 * dhrenard.data.js measures and dhrenard.place.js furnishes: what each stretch
 * of it is made of, what was built on it after the survey, who stands where.
 *
 * A French one: out of high pasture with the white massif dead ahead, down
 * through spruce and over a forest road, a sprint along the rim of a lake,
 * then steeper and darker with every turn until a clearing and a leap over a
 * gully; and a last meadow, three tables and a berm into a bowl full of the
 * loudest people in the sport.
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
import data from './dhrenard.data.js';
import surveyed from './dhrenard.place.js';
import flights from './dhrenard.run.js';
import { gable } from './gable.js';

/* The maps' own list, put right in three places: the lake is drawn back off
 * the rim the track runs on, the water in the ravine is as wide as the water
 * is and not as the ravine, and the short chair lift stops far enough behind
 * the start for the start to stand there. */
const place = {
  ...surveyed,
  lakes: [[-2632, 1212, -2598, 1290, -2560, 1372, -2546, 1450, -2548, 1524, -2582, 1584, -2640, 1640, -2710, 1690, -2780, 1738, -2860, 1784, -2912, 1794, -2952, 1770, -2984, 1730, -3002, 1670, -3002, 1580, -2984, 1500, -2946, 1440, -2850, 1326, -2776, 1236, -2706, 1158, -2668, 1158]],
  streams: surveyed.streams.map((q) => (q[0] === 100 ? [18, 3210, 3090, 3300, 3240, 3388, 3440, 3452, 3590, 3528, 3810, 3560, 3990] : q)),
  lifts: surveyed.lifts.map((q, i) => (i === 0 ? [1, -7300, -4290, -7370, -4120, -7440, -3960, -7490, -3845] : q)),
};

/* `way` turned a quarter to the left, and a place u along it and v across. */
const left = ([x, z]) => [z, -x];
const back = ([x, z]) => [-x, -z];
const spot = (x, z, way, u, v) => [x + way[0] * u + way[1] * v, z + way[1] * u - way[0] * v];
const unit = (x, z) => {
  const l = Math.sqrt(x * x + z * z) || 1;
  return [x / l, z / l];
};

/* A FARM CHALET: a white storey with the beasts in it, a dark timber one over
 * it for the people, a roof far too big for both, and a balcony of flowers
 * across the end that looks down the hill, which is the way `way` points. */
function chalet(B, K, x, z, way, len = 13, wide = 11, { wall = 'dhCedarDark', roof = 'dhTileGrey', shutter = 'dhShutter', bloom = 'dhRed' } = {}) {
  let lo = Infinity;
  let hi = -Infinity;
  for (const [u, v] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 0]]) {
    const g = K.ground.land(...spot(x, z, way, (u * len) / 2, (v * wide) / 2));
    lo = Math.min(lo, g);
    hi = Math.max(hi, g);
  }
  const floor = Math.max(lo + 2.5, hi + 0.7);
  B.slab('dhWhite', x, lo - 0.8, z, way, len, floor - lo + 0.8, wide, { name: 'chalet' });
  B.slab(wall, x, floor, z, way, len + 0.3, 2.9, wide + 0.3, { name: 'chalet' });
  gable(B, roof, wall, [x, z], way, len + 3.2, wide + 3.4, floor + 2.75, 0.42, 0.26, 1.5);
  const c = spot(x, z, way, len * 0.12, wide * 0.18);
  B.slab('dhStone', c[0], floor + 2.9, c[1], way, 1, wide * 0.21 + 1.9, 0.8, { name: 'chimney' });
  /* the balcony, its boards and its boxes of geraniums */
  const across = left(way);
  const b = spot(x, z, way, len / 2 + 0.75, 0);
  B.slab('dhTimberDark', b[0], floor - 0.05, b[1], across, wide * 0.94, 0.15, 1.3, { name: 'balcony' });
  const r = spot(x, z, way, len / 2 + 1.34, 0);
  B.slab('dhCedar', r[0], floor + 0.1, r[1], across, wide * 0.94, 0.85, 0.08, { name: 'balcony' });
  B.dress(() => {
    const f = spot(x, z, way, len / 2 + 1.44, 0);
    B.slab(bloom, f[0], floor + 0.72, f[1], across, wide * 0.9, 0.34, 0.24);
    B.slab('dhPlant', f[0], floor + 0.56, f[1], across, wide * 0.9, 0.22, 0.2);
  });
  /* windows round it, and the barn's door */
  const pane = (face, cx, cz, y, trim = 'dhFrame') => B.panes.push({
    m: 'dhWindow', f: { face, c: [cx, cz] }, d: 0.06, u0: -0.48, u1: 0.48, y0: y, y1: y + 1.1, bare: { trim, shutter, built: false },
  });
  for (const e of [1, -1]) {
    for (let v = -wide / 2 + 1.7; v < wide / 2 - 1; v += 2.5) {
      const p = spot(x, z, way, e * (len / 2 + 0.15), v);
      pane(e > 0 ? way : back(way), p[0], p[1], floor + 1.05);
    }
    for (let u = -len / 2 + 1.8; u < len / 2 - 1; u += 3) {
      const p = spot(x, z, way, u, e * (wide / 2 + 0.15));
      pane(e > 0 ? across : back(across), p[0], p[1], floor + 1.05);
    }
  }
  const d = spot(x, z, way, len / 2 + 0.03, -wide * 0.2);
  B.slab('dhTimberDark', d[0], Math.min(K.ground.land(d[0], d[1]), lo + 0.6), d[1], across, 2.3, 2.1, 0.1, { name: 'door' });
  B.clearing(x, z, Math.max(len, wide) * 0.8);
}

/* A COW, brown and white, her nose the way `way` points, or in the grass. */
function cow(B, K, x, z, way, graze, m = 'dhCedar') {
  const y = K.ground.land(x, z);
  const P = (u, v, h) => {
    const [a, b] = spot(x, z, way, u, v);
    return [a, y + h, b];
  };
  B.cap(m, P(-0.62, 0, 1.0), P(0.55, 0, 1.06), 0.38, { name: 'cow' });
  B.cap('dhWhite', P(-0.3, 0, 0.86), P(0.3, 0, 0.86), 0.32, { name: 'cow' });
  const nose = graze ? P(1.36, 0, 0.24) : P(1.42, 0, 1.24);
  const poll = graze ? P(1.12, 0, 0.62) : P(1.05, 0, 1.46);
  B.cap(m, P(0.6, 0, 1.12), poll, 0.2, { name: 'cow' });
  B.cap('dhWhite', poll, nose, 0.15, { name: 'cow' });
  B.dress(() => {
    for (const [u, v] of [[0.48, 0.2], [0.48, -0.2], [-0.6, 0.2], [-0.6, -0.2]]) {
      const g = K.ground.land(P(u, v, 0)[0], P(u, v, 0)[2]) - y;
      B.cyl('dhWhite', P(u, v, g - 0.05), P(u, v, 0.85), 0.075, 6);
    }
    for (const v of [1, -1]) {
      B.cyl('dhFrame', [poll[0], poll[1] + 0.08, poll[2]], P(graze ? 1.1 : 1.02, v * 0.26, graze ? 0.86 : 1.76), 0.03, 5);
    }
    B.cyl('dhBannerYellow', P(0.86, 0, graze ? 0.6 : 0.98), P(0.86, 0, graze ? 0.42 : 0.8), 0.09, 8);
  });
}

/* A FLAG on a pole `h` tall, three upright bands of it, out on the wind. */
function flag(B, x, z, y, h, wind, bands, w = 1.8, tall = 1.2) {
  B.post('dhWhite', x, z, y - 0.3, y + h, 0.035, { name: 'flag' });
  const [ax, az] = wind;
  const n = bands.length * 2;
  const at = (k, up) => {
    const u = (w * k) / n;
    const v = [0, 0.1, 0.02, -0.1, -0.03, 0.09, 0.02][k % 7];
    return [x + ax * u + az * v, y + h - 0.08 - tall * (1 - up) - 0.05 * k * 0.6, z + az * u - ax * v];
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
const HOME = ['dhNavy', 'dhWhite', 'dhRed'];
const FLAGS = [HOME, ['dhRed', 'dhWhite', 'dhRed'], ['dhYellow', 'dhRed', 'dhYellow'], HOME, ['dhShutter', 'dhWhite', 'dhRed'], ['dhWhite', 'dhNavy', 'dhWhite'], HOME, ['dhIron', 'dhYellow', 'dhRed']];

/* ONE OF THE CROWD further back than the ones at the barrier: too far from
 * a wheel to need a face, so a few turned shapes, their arms up as often as
 * not, and next to nothing to draw. `to` is the way they look. */
const SHIRTS = ['dhOrange', 'dhNavy', 'dhTeal', 'dhYellow', 'dhWhite', 'dhRed', 'dhLime', 'dhRed', 'dhShutterBlue', 'dhWhite'];
const HATS = ['dhIron', 'dhBark', 'dhCedarDark', 'dhIron', 'dhBark', 'dhYellow', 'dhWhite', 'dhRed', 'dhCedar'];
function onlooker(B, R, x, y, z, to) {
  const m = R.pick(SHIRTS);
  B.dress(() => {
    B.cyl(R.chance(0.5) ? 'dhIron' : 'dhShutterBlue', [x, y - 0.05, z], [x, y + 0.86, z], 0.14, 5);
    B.cyl(m, [x, y + 0.8, z], [x, y + 1.44, z], 0.2, 6);
    B.cyl('dhSkin', [x, y + 1.42, z], [x, y + 1.66, z], 0.095, 6);
    B.cyl(R.pick(HATS), [x, y + 1.62, z], [x, y + 1.76, z], 0.112, 6);
    if (R.chance(0.45)) {
      const h = R.range(1.85, 2.05);
      for (const v of [0.2, -0.2]) {
        const [ax, az] = [x + to[1] * v, z - to[0] * v];
        B.cyl('dhSkin', [ax, y + 1.36, az], [ax + to[1] * v * 0.6, y + h, az - to[0] * v * 0.6], 0.045, 4);
      }
    }
  });
}

/* Them up a bank, from s0 to s1 on `side`, `from` metres out and `rows` rows
 * up. */
function terrace(B, K, s0, s1, side, from, rows, share, gap = 1.05) {
  const { R, ground, course } = K;
  for (let r = 0; r < rows; r += 1) {
    for (let s = s0 + (r % 2) * 0.4; s <= s1; s += 0.82) {
      if (!R.chance(share)) {
        continue;
      }
      const p = K.at(s + R.range(-0.2, 0.2), side * (course.halfAt(s) + from + r * gap + R.range(-0.22, 0.22)));
      if (ground.find(p.x, p.z, K.nr) || B.kept(p.x, p.z, 0.1) || K.wet(p.x, p.z) || K.spots.road(p.x, p.z) > -0.4) {
        continue;
      }
      const y = ground.land(p.x, p.z);
      onlooker(B, R, p.x, y, p.z, [-p.hz * side, p.hx * side]);
      B.cap('dhNavy', [p.x, y + 0.24, p.z], [p.x, y + 1.5, p.z], 0.22, { kind: 'wall', name: 'spectator', draw: false });
    }
  }
}

/* And on the benches of a stand, which looks to the left of `way`. */
function seated(B, K, F, x, z, way, len, rows, full) {
  const { R, ground } = K;
  F.stand(B, K, x, z, way, len, rows, 0);
  const y = Math.max(...[0, len / 2, -len / 2].map((u) => ground.land(...spot(x, z, way, u, 0))));
  for (let r = 0; r < rows; r += 1) {
    for (let u = -len / 2 + 0.5; u < len / 2 - 0.3; u += 0.74) {
      if (R.chance(full)) {
        const p = spot(x, z, way, u + R.range(-0.2, 0.2), -r * 0.85 + R.range(-0.16, 0.16));
        onlooker(B, R, p[0], y + 0.45 + r * 0.42 - R.pick([0, 0, 0.06, 0.12, 0.34]), p[1], left(way));
      }
    }
  }
}

/* THE WHITE MASSIF, dead ahead of the start and over the end of the valley:
 * the great round one with its shoulder to the right of it and the needles
 * to the left, stood nearer than it is and as much smaller, so it fills the
 * piece of sky it does in life. [along, how high of 1] from its left. */
const SKYLINE = [[-1.25, 0], [-1.12, 0.36], [-1.0, 0.52], [-0.93, 0.74], [-0.88, 0.67], [-0.82, 0.52], [-0.76, 0.64], [-0.72, 0.5], [-0.66, 0.62], [-0.61, 0.5], [-0.55, 0.68], [-0.5, 0.57], [-0.42, 0.71], [-0.36, 0.64], [-0.26, 0.83], [-0.19, 0.78], [-0.1, 0.91], [-0.04, 0.87], [0.08, 0.98], [0.16, 1.0], [0.25, 0.985], [0.38, 0.86], [0.46, 0.89], [0.54, 0.84], [0.66, 0.65], [0.73, 0.72], [0.82, 0.53], [0.95, 0.44], [1.1, 0.3], [1.25, 0]];
function massif(B, K) {
  const { R } = K;
  const eye = K.at(0, 0);
  const aim = unit(0.45, 0.89);
  const across = left(aim);
  const far = 5100;
  const c = [eye.x + aim[0] * far, eye.z + aim[1] * far];
  const span = 2300;
  const foot = -260;
  const top = 1140;
  const tall = (u) => {
    let k = 0;
    while (k + 2 < SKYLINE.length && SKYLINE[k + 1][0] < u) {
      k += 1;
    }
    const [a, b] = [SKYLINE[k], SKYLINE[k + 1]];
    return a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (u - a[0]) / (b[0] - a[0])));
  };
  const cols = 100;
  const rows = 9;
  const pts = [];
  for (let j = 0; j <= rows; j += 1) {
    const t = j / rows;
    const line = [];
    for (let i = 0; i <= cols; i += 1) {
      const u = -1.25 + (2.5 * i) / cols;
      const h = tall(u);
      /* ribs come down from it: every third column stands out */
      const rib = [0.09, -0.05, -0.02, 0.05, -0.08, 0.02][i % 6] * (1 - t) * (t > 0 ? 1 : 0.4);
      const up = Math.max(0, h * (t * 0.62 + t * t * 0.38) + (j < rows && j > 0 ? rib * h + R.range(-0.022, 0.022) : 0));
      const out = (1 - t) * (900 + 700 * h) + (j < rows && j > 0 ? rib * 900 : 0);
      const w = -(u * span) + (j < rows ? R.range(-9, 9) : 0);
      line.push([c[0] + across[0] * w - aim[0] * out, foot + (top - foot) * up, c[1] + across[1] * w - aim[1] * out, up]);
    }
    pts.push(line);
  }
  const lots = { dhWhite: [], dhStone: [], dhRail: [] };
  const face = (a, b, d) => {
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [vx, vy, vz] = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const lie = ny / Math.sqrt(nx * nx + ny * ny + nz * nz);
    const high = (a[3] + b[3] + d[3]) / 3;
    const snow = high * 1.15 + lie * 0.75 + R.range(-0.09, 0.09);
    lots[snow > 1.0 ? 'dhWhite' : (snow > 0.82 ? 'dhStone' : 'dhRail')].push(...a.slice(0, 3), ...b.slice(0, 3), ...d.slice(0, 3));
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
  /* what is not near enough is not drawn, and near is measured to the box
   * round the whole of it: a pebble deep under either end of the track */
  for (const [x, z] of [[-1100, -800], [1100, 800]]) {
    lots.dhRail.push(x, foot, z, x + 1, foot, z, x, foot, z + 1);
  }
  for (const [m, pos] of Object.entries(lots)) {
    B.raws.push({ m, pos, chunk: 'np-massif', fine: false });
  }
}

/* The near lip of the gully, down the line. */
const LIP = 1786;

export const SPEC = {
  id: 'dhrenard',
  name: 'Mont Renard',
  doc: 'trk-7769f98d',
  card: { eye: [742, 44, 196], at: [762, 14, 262] },
  data,
  place,
  /* the leap over the gully is written down as it was ridden, off a hand
   * before the lip; a hole starts where its leap does, so it is put on it */
  flights: flights.map((f) => (Math.abs(f[0] - LIP) < 1 ? [LIP, f[1], f[2]] : f)),
  seed: 61,
  finish: 2312,

  ground: [
    { s0: -1, s1: 5, kind: 'wood', rough: 0.05 },
    { s0: 5, s1: 76, kind: 'dirt', hold: 0.95, rough: 0.35 },
    { s0: 76, s1: 253, kind: 'grass', hold: 0.95, rough: 0.35 },
    { s0: 253, s1: 257, kind: 'hard', rough: 0.15 },
    { s0: 262, s1: 280, kind: 'grass', rough: 0.3 },
    { s0: 280, s1: 384, kind: 'dirt', rough: 0.35 },
    { s0: 384, s1: 388, kind: 'hard', rough: 0.15 },
    { s0: 412, s1: 640, kind: 'loam', hold: 0.94, rough: 0.7 },
    { s0: 640, s1: 684, kind: 'loam', rough: 0.35 },
    { s0: 684, s1: 691, kind: 'hard', rough: 0.08 },
    { s0: 699, s1: 705, kind: 'hard', rough: 0.12 },
    { s0: 716, s1: 764, kind: 'loam', rough: 0.65 },
    { s0: 764, s1: 850, kind: 'dirt', rough: 0.4 },
    { s0: 850, s1: 962, kind: 'hard', rough: 0.12 },
    { s0: 962, s1: 1125, kind: 'loam', hold: 0.93, rough: 0.7 },
    { s0: 1125, s1: 1158, kind: 'dirt', rough: 0.3 },
    { s0: 1158, s1: 1281, kind: 'loam', rough: 0.6 },
    { s0: 1281, s1: 1310, kind: 'hard', rough: 0.12 },
    { s0: 1310, s1: 1396, kind: 'dirt', hold: 0.95, rough: 0.45 },
    { s0: 1396, s1: 1462, kind: 'grass', hold: 0.88, rough: 0.35 },
    { s0: 1462, s1: 1482, kind: 'loam', rough: 0.5 },
    { s0: 1482, s1: 1493, kind: 'wood', rough: 0.06 },
    { s0: 1493, s1: 1745, kind: 'loam', hold: 0.92, rough: 0.8 },
    { s0: 1745, s1: 1781, kind: 'dirt', hold: 0.95, rough: 0.25 },
    { s0: 1781, s1: 1788, kind: 'hard', rough: 0.08 },
    { s0: 1798, s1: 1934, kind: 'grass', rough: 0.3 },
    { s0: 1934, s1: 1978, kind: 'dirt', rough: 0.3 },
    { s0: 1978, s1: 2230, kind: 'hard', rough: 0.12 },
    { s0: 2230, s1: 2300, kind: 'grass', rough: 0.25 },
    { s0: 2300, s1: 2340, kind: 'hard', rough: 0.1 },
  ],
  /* THE GULLY. Its two banks were measured and what is ridden between them
   * was drawn in after, a couple of metres out along a bend: it left a hump
   * in mid air that sent a bike off at the sky. What is there is a lip, ten
   * metres of nothing with the water down in it, and the far bank two metres
   * lower. */
  gaps: [{ s0: LIP, s1: 1796.6, lip: 1.15, ramp: 7.5, deep: 3, name: 'Gully leap' }],
  lifts: [
    /* wedges of packed earth that a survey in June came too early for: up to
     * their full height at the far end and gone behind it. Over the forest
     * road, and at the front of each of the tables */
    { s0: 680.5, s1: 690.6, up: 4.9, t0: 2, t1: 3 },
    { s0: 2102.5, s1: 2107.6, up: 1, t0: 2, t1: 3 },
    { s0: 2128, s1: 2133.1, up: 1, t0: 2, t1: 3 },
    { s0: 2157.5, s1: 2162.6, up: 1, t0: 2, t1: 3 },
    /* the hairpin's shelf dug down through the bank it was measured on */
    { s0: 1071.5, s1: 1087, up: -1.7, t0: 0.42, t1: 0.55 },
    { s0: 1075.5, s1: 1081, up: -0.45 },
    /* and the ditch in the ravine filled up to where its bridge lies */
    { s0: 1481, s1: 1493, up: 2.7, t0: 0.45, t1: 0.52 },
  ],
  decks: [
    { s0: 0, s1: 4.5, flat: 0 },
    { s0: 1482.5, s1: 1493, flat: 0, open: true, rail: true },
  ],
  zones: [
    { name: 'First plunge', s0: 6, s1: 76 },
    { name: 'Flower slope', s0: 96, s1: 252 },
    { name: 'Over the road', s0: 684, s1: 716 },
    { name: 'Lake dash', s0: 880, s1: 958 },
    { name: 'Elbow', s0: 1068, s1: 1098 },
    { name: 'Green tilt', s0: 1398, s1: 1460 },
    { name: 'Dark stairs', s0: 1560, s1: 1745 },
    { name: 'Gully leap', s0: 1780, s1: 1804 },
    { name: 'Three tables', s0: 2100, s1: 2190 },
    { name: 'The roar', s0: 2222, s1: 2312 },
  ],

  /* spruce and fir down to the clearing, beech and oak in the hedges and the
   * gardens under it */
  woods: (t, roll) => {
    if (t.y > 500) {
      return roll < 0.86 || t.h > 9 ? 'spruce' : 'fir';
    }
    if (t.y > 118) {
      return roll < 0.8 ? 'spruce' : 'fir';
    }
    return roll < 0.42 ? 'beech' : (roll < 0.56 ? 'oak' : (roll < 0.9 ? 'spruce' : 'fir'));
  },
  /* a clear July evening: the sun round in the north west, over a rider's
   * shoulder on the way into the valley, and full on the snow ahead */
  sky: {
    sun: { color: 0xffe0a6, intensity: 3.6, at: [-40, 42, -30] },
    fill: { color: 0x86a6f4, intensity: 0.9, at: [44, 30, 30] },
    hemi: { sky: 0xb8d4fa, ground: 0xa8b088, intensity: 1.4 },
    fog: { color: 0xb4d2f0, near: 1, far: 24 },
    sky: { top: 0x1a62c4, mid: 0x68b2ec, haze: 0xfff0d2, cloud: 0xfffaf0, cloudOpacity: 0.72 },
    grade: { shadowTint: 0xaebcec, lightTint: 0xfff6e0, saturation: 1.18, warmth: 0.03 },
    mist: 0.08,
  },
  look: {
    grass: [0x468a3e, 0x66a244], dry: 0x98b254,
    floor: [0x64503a, 0x557a3c], moss: 0x6f9c46,
    rock: [0x9a948c, 0xbcb4a6], steep: 1.05,
    dirt: 0xc8b290, loose: 0xe2d2b6, worn: 0xb29a78, loam: 0x856248,
    stone: 0xb4aca0, slab: 0xa8a298, gravel: 0xd0c6b2,
    water: [0x1c86a8, 0x52c0d0],
    flower: [0xf8d83a, 0xfaf6fc], flowers: 0.95,
    blooms: [0xf8d83a, 0xfcfaff, 0xe8589a, 0x7c6ae6, 0xf8d83a, 0xf0803a],
    leaf: [0x3c7a4a, 0x6ca44c, 0x2a5a48],
    pebbles: [0xc0b6a4, 0xaaa08e, 0xccc2b0, 0x968c7e],
    line: 700, bare: 1050, snow: 1700, open: 0.48, stones: 0.45,
  },
  stripes: [0x2c5cc0, 0xf8f4ec],
  cabins: ['dhYellow', 'dhWhite'],
  pads: 'dhRed',
  dressed: { wall: 'dhCedarDark', trim: 'dhTimber', arch: 'dhRed', band: 'dhWhite' },
  tower: [10, 9],

  houses: { wall: 'dhCedarDark', base: 'dhWhite', roof: 'dhTileGrey', pitch: 0.46, trim: 'dhFrame', shutter: 'dhShutter' },
  /* the stairs and porches the map cuts off a house and stands as towers of
   * their own are left out, and the station at the end has a flat roof */
  house: Object.fromEntries([
    ...[12, 13, 14, 15, 16, 17, 18, 20, 23, 24, 26, 27, 30, 32, 35, 37, 38, 40, 41, 42, 45, 50, 51, 52, 55, 56, 68].map((i) => [i, { none: true }]),
    ...[4, 8, 25, 29, 36, 46, 54, 60, 65].map((i) => [i, { roof: 'dhTimberDark', wall: 'dhCedar', shutter: 'dhRed' }]),
    ...[0, 73, 74, 75].map((i) => [i, { level: true, wall: 'dhCedarDark', base: 'dhWhite', flat: 'dhTileGrey' }]),
  ]),

  vinyl: [
    [8, 26, 1], [246, 254, 1], [676, 690, 0], [880, 916, 1], [1776, 1787, 0],
    [2098, 2198, 1], [2098, 2108, -1], [2124, 2134, -1], [2154, 2164, -1],
    [2200, 2250, 1], [2210, 2226, -1], [2250, 2322, 0],
  ],
  crowd: [
    [2, 40, 0, 0.35, 1], [44, 78, -1, 0.5, 2], [96, 250, -1, 0.1, 1], [246, 268, 0, 0.45, 1], [350, 400, 0, 0.25, 1],
    [560, 600, 0, 0.25, 1], [680, 722, 0, 0.55, 2], [820, 870, 0, 0.3, 1], [880, 962, 1, 0.4, 1], [1066, 1100, 0, 0.45, 2],
    [1284, 1312, 0, 0.35, 1], [1396, 1464, 1, 0.3, 1], [1560, 1580, 0, 0.35, 1], [1640, 1662, 0, 0.3, 1], [1712, 1786, 0, 0.45, 2],
    [1796, 1830, 0, 0.6, 2], [1830, 1934, 1, 0.22, 1], [1976, 1990, 0, 0.4, 1], [1990, 2096, 1, 0.3, 1],
    [2096, 2196, 1, 0.85, 3], [2100, 2196, -1, 0.5, 2], [2196, 2250, 1, 0.95, 4], [2200, 2246, -1, 0.7, 2],
    [2246, 2320, -1, 0.95, 4], [2250, 2320, 1, 0.9, 3],
  ],
  boulders: [
    [70, 6.6, 0.8, 0.9], [118, -8.5, 1.3, 1.2], [122, -10, 0.8, 0.8], [186, 9, 1.1, 0.9], [262, -7, 0.9, 0.9],
    [936, 6.6, 0.7, 0.6], [1236, 6, 1.1, 1.2], [1478, 5.4, 1.4, 1.5], [1498, -5.5, 1.2, 1.1],
    [1752, 6.8, 1.1, 1.0], [1757, -7.6, 0.9, 0.8], [1766, 7.4, 1.4, 1.2], [1774, -7.2, 1.2, 1.1], [1779, 8, 0.8, 0.7],
  ],
  /* the rim of the lake, the ground before the station, and where the lift
   * comes in behind the start */
  yards: [
    [0, 752, 304, 752, 326, 776, 327, 777, 304, 770, 299, 757, 299],
    [0, -766, -374, -758, -363, -752, -362, -742, -384, -748, -392, -758, -388],
  ],

  dress(B, K, F) {
    const { ground, R } = K;
    massif(B, K);

    /* THE TOP: the chair lift's own station, a tent, cows, a farm */
    const lift = { x: -749.4, z: -385.6 };
    const up = unit(-5, 11.5);
    F.shed(B, K, ...spot(lift.x, lift.z, up, 1, 5.2), up, 5, 3.6, 2.6, { wall: 'dhCedarDark', base: 'dhWhite' });
    const ly = ground.land(lift.x, lift.z);
    B.slab('dhNavy', lift.x, ly + 4.7, lift.z, up, 6.4, 1.3, 3.4, { name: 'lift station' });
    B.slab('dhWhite', lift.x, ly + 5.15, lift.z, up, 6.5, 0.3, 3.5, { name: 'lift station', solid: false });
    B.slab('dhConcrete', lift.x, ly - 1, lift.z, up, 2.2, 5.7, 1.1, { name: 'lift station' });
    for (const [s, side, out, m] of [[-9, 1, 5, 'dhTent'], [-9, 1, 8.4, 'dhRed']]) {
      const p = K.at(s, side * (3.2 + out));
      F.tent(B, K, p.x, p.z, [p.hx, p.hz], 3, 3, m, m === 'dhRed' ? 'dhWhite' : 'dhNavy');
    }
    for (const [s, d] of [[2, 6], [2, -6], [22, -6], [40, 6.4], [60, -6.6], [78, -6]]) {
      const p = K.at(s, d);
      flag(B, p.x, p.z, ground.floor(p.x, p.z), 4.6, unit(0.8, 0.5), HOME);
    }
    chalet(B, K, -708, -168, unit(0.9, 0.5), 15, 12);
    F.shed(B, K, -716, -184, unit(0.9, 0.5), 6, 4.5, 2.6);
    chalet(B, K, -702, -300, unit(0.95, 0.3), 12, 10, { roof: 'dhTimberDark', shutter: 'dhRed' });
    for (const [s, d, wx, wz, graze, m] of [[96, 15, 1, 0.3, 1], [104, 20, -0.4, 1, 0], [112, 13, 0.6, 1, 1, 'dhDirtDark'], [128, 24, 1, -0.6, 1], [150, 17, -1, 0.5, 1], [158, 22, 0.3, 1, 0, 'dhDirtDark'], [164, 14, 0.8, 0.6, 1], [196, 15, 0.2, -1, 1],
      [140, -14, 1, 0.8, 0], [172, -17, -0.3, 1, 1, 'dhDirtDark'], [214, -15, 1, 0.1, 1]]) {
      const p = K.at(s, d);
      cow(B, K, p.x, p.z, unit(wx, wz), graze, m);
    }
    F.fence(B, K, 92, 250, 1, 7.5, { rails: 2, h: 1.1 });

    /* THE LAKE: a jetty with a boat at it, the pump house, reeds of rail */
    const [jx, jz] = [-258.6, 138];
    const out = unit(-1, 0.12);
    const wy = ground.land(-275, 142);
    const j = spot(jx, jz, out, 3, 0);
    B.slab('dhTimber', j[0], wy + 0.42, j[1], out, 9, 0.12, 1.7, { name: 'jetty' });
    for (const u of [0.5, 3.5, 7]) {
      for (const v of [0.75, -0.75]) {
        const q = spot(jx, jz, out, u, v);
        B.post('dhTimberDark', q[0], q[1], wy - 0.8, wy + 0.9, 0.09, { name: 'jetty' });
      }
    }
    for (const [u, v, m] of [[5.4, 2.1, 'dhRed'], [2.6, -2.2, 'dhShutterBlue']]) {
      const b = spot(jx, jz, out, u, v);
      const way = unit(out[0], out[1] + 0.15);
      B.slab(m, b[0], wy - 0.05, b[1], way, 3.1, 0.42, 1.15, { name: 'boat' });
      B.slab('dhTimber', b[0], wy + 0.3, b[1], way, 2.7, 0.09, 0.86, { name: 'boat', solid: false });
      for (const e of [1, -1]) {
        const q = spot(b[0], b[1], way, e * 1.62, 0);
        B.slab(m, q[0], wy, q[1], way, 0.5, 0.42, 0.62, { name: 'boat' });
      }
    }
    F.shed(B, K, -302.5, 183.5, unit(0.8, 0.6), 7, 5, 2.8, { base: 'dhWhite' });
    for (const [s, d] of [[884, 5], [900, 5], [916, 6], [932, 6.4], [948, 6.6]]) {
      const p = K.at(s, d);
      flag(B, p.x, p.z, ground.floor(p.x, p.z), 4.4, unit(0.8, 0.5), R.pick(FLAGS));
    }

    /* THE WOODS: nets under the bench and the tilt, boards where it turns */
    F.fence(B, K, 1070, 1078, -1, 0.7, { net: true, h: 1.3, rails: 1 });
    F.fence(B, K, 1096, 1124, -1, 0.7, { net: true, h: 1.3, rails: 1 });
    F.fence(B, K, 1404, 1458, 1, 0.75, { net: true, h: 1.3, rails: 1 });
    F.fence(B, K, 1606, 1640, -1, 0.75, { net: true, h: 1.3, rails: 1 });
    F.fence(B, K, 1660, 1706, -1, 0.75, { net: true, h: 1.3, rails: 1 });
    for (const [s, side, o] of [[402, -1, 2.4], [592, 1, 2.4], [842, -1, 2.6], [1086, -1, 3], [1230, 1, 2.6], [1466, -1, 2.6], [1960, 1, 3]]) {
      F.board(B, K, s, side, o, 'word', 4);
    }
    /* the felled clearing: what came down in it, stacked */
    for (const [s, d, l] of [[1756, 11, 6], [1764, 11.5, 5], [1770, -11, 6]]) {
      const p = K.at(s, d);
      const way = [p.hx, p.hz];
      for (let r = 0; r < 3; r += 1) {
        for (let k = 0; k < 4 - r; k += 1) {
          const v = (k - (3 - r) / 2) * 0.62;
          const [a, b] = [spot(p.x, p.z, way, -l / 2, v), spot(p.x, p.z, way, l / 2, v)];
          B.cap('dhBark', [a[0], ground.land(...a) + 0.3 + r * 0.52, a[1]], [b[0], ground.land(...b) + 0.3 + r * 0.52, b[1]], 0.3, { name: 'logs' });
        }
      }
      B.clearing(p.x, p.z, l * 0.6);
    }

    /* the cameras */
    for (const [s, side, o, h] of [[66, 1, 4, 3.4], [716, 1, 3.6, 4], [966, -1, 3.4, 3.2], [1812, -1, 3.8, 3.6], [2146, -1, 4, 4], [2252, 1, 5.4, 5]]) {
      const q = F.beside(K, s, side, o);
      F.mast(B, K, q.x, q.z, side > 0 ? q.way : back(q.way), h);
    }

    /* THE MEADOW ABOVE THE ROOFS: a farm either side of the tables */
    chalet(B, K, 566, 292, unit(0.4, 0.9), 14, 12, { bloom: 'dhBougain' });
    chalet(B, K, 672, 206, unit(0.45, 0.9), 15, 12, { roof: 'dhTimberDark', shutter: 'dhRed' });

    /* THE BOWL. Two stands and the bank behind them, solid with people,
     * flags over their heads, the screen across from them, and the tents and
     * the winners' steps in front of the station */
    const s1 = F.beside(K, 2272, -1, 5.4);
    seated(B, K, F, s1.x, s1.z, s1.way, 18, 6, 0.9);
    const s2 = F.beside(K, 2298, -1, 5.4);
    seated(B, K, F, s2.x, s2.z, s2.way, 16, 6, 0.9);
    const big = F.beside(K, 2284, 1, 11);
    F.screen(B, K, big.x, big.z, back(big.way), 9);
    terrace(B, K, 2202, 2244, 1, 4.6, 9, 0.62);
    terrace(B, K, 2246, 2312, -1, 10.4, 8, 0.5);
    terrace(B, K, 2104, 2194, 1, 4.2, 5, 0.5);
    let n = 0;
    for (const [a, b, side, o, gap] of [[2100, 2196, 1, 5.6, 12], [2204, 2246, 1, 6.6, 7], [2250, 2312, -1, 11.6, 8], [2252, 2312, 1, 4.6, 12]]) {
      for (let s = a; s <= b; s += gap) {
        const p = K.at(s, side * (K.course.halfAt(s) + o + R.range(-0.7, 0.9)));
        if (!ground.find(p.x, p.z, K.nr)) {
          flag(B, p.x, p.z, ground.land(p.x, p.z), R.range(3.6, 5), unit(0.8, 0.5 + R.range(-0.25, 0.25)), FLAGS[n % FLAGS.length], 2.1, 1.35);
          n += 1;
        }
      }
    }
    for (const [x, z, m] of [[749, 306, 'dhTent'], [749, 310.5, 'dhRed'], [749, 315, 'dhTent'], [780, 309, 'dhNavy'], [780, 313.5, 'dhTent']]) {
      F.tent(B, K, x, z, [0, 1], 4, 4, m, m === 'dhTent' ? 'dhNavy' : 'dhWhite');
    }
    const st = [764.5, 319];
    const sy = Math.max(ground.land(...st), ground.land(st[0] - 4, st[1]), ground.land(st[0] + 4, st[1]));
    B.slab('dhNavy', st[0], sy - 0.6, st[1], [1, 0], 9, 1.2, 4, { name: 'stage' });
    for (const [u, h, m] of [[0, 1.0, 'dhYellow'], [-1.6, 0.7, 'dhWhite'], [1.6, 0.45, 'dhRed']]) {
      B.slab(m, st[0] + u, sy + 0.6, st[1], [1, 0], 1.5, h, 1.2, { name: 'winners steps' });
    }
    B.slab('dhBanner', st[0], sy + 0.6, st[1] + 1.8, [1, 0], 8.2, 2.9, 0.12, { name: 'backdrop' });
    B.prints.push({ c: [st[0], st[1] + 1.8], face: [0, -1], print: 'word', y: sy + 2.5, w: 7.6, h: 1.9, d: 0.09 });
    B.clearing(st[0], st[1], 5);
  },
};
