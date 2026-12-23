/*
 * dhboreal.js: MONT BOREAL, what a person has to say about the track that
 * dhboreal.data.js measures and dhboreal.place.js furnishes: what each
 * stretch of it is made of, what was built on it, what stands beside it.
 *
 * A French Canadian one: from a red roofed chalet on a round granite top that
 * looks over a river as wide as a sea, along a foot path of a trail over bare
 * stone, down a trench cut through young fir, round the hairpins of a dark
 * wood and flat out down a ski run, under a red gondola, off a step of
 * bedrock, through a wood of maples on tilted slabs, and by a tall berm to
 * two last jumps at the foot of the lifts. The end of September: the maples
 * are red, the birches yellow, and the fir between them nearly black.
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
import { gable } from './gable.js';
import data from './dhboreal.data.js';
import place from './dhboreal.place.js';
import flights from './dhboreal.run.js';

const left = ([x, z]) => [z, -x];

/* PLATES OF BEDROCK that lie in the trail and lift a finger's breadth out of
 * it: each its own ragged shape, laid on the ground corner by corner. Too low
 * to hit, so only drawn; what they do to a wheel is the ground's `rough`. */
function plates(B, K, s0, s1, many, [r0, r1], tones, wide = 0.75) {
  const { R } = K;
  for (let s = s0; s < s1; s += 1 / many) {
    const r = R.range(r0, r1);
    const c = K.at(s + R.range(-0.3, 0.3), R.range(-1, 1) * K.course.halfAt(s) * wide);
    const n = 7;
    const turn = R.range(0, 6.283);
    const long = R.range(1, 1.7);
    const up = R.range(0.035, 0.075);
    const ring = [];
    for (let k = 0; k < n; k += 1) {
      const a = turn + ((k + R.range(-0.25, 0.25)) * 6.283) / n;
      const q = r * R.range(0.8, 1.1);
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
    B.raw(R.pick(tones), pos);
  }
}

/* BLOCKS that stand along its edges, a boot's length clear of it. */
function blocks(B, K, s0, s1, step, side, [r0, r1], { tall = [0.6, 1.1], out = [0.45, 1.1], m = ['dhRockGrey'] } = {}) {
  const { R } = K;
  for (let s = s0; s < s1; s += step * R.range(0.7, 1.3)) {
    const sd = side || (R.chance(0.5) ? 1 : -1);
    const r = R.range(r0, r1);
    const p = K.at(s, sd * (K.course.halfAt(s) + r + R.range(out[0], out[1])));
    if (K.ground.find(p.x, p.z, K.nr) && Math.abs(K.nr.d) - K.nr.half < r * 0.9 + 0.35) {
      continue;
    }
    rock(B, R, p.x, p.z, K.ground.hill(p.x, p.z), r, r * R.range(tall[0], tall[1]), R.pick(m));
    B.clearing(p.x, p.z, r);
  }
}

/* A HALL under a pitched roof, w along `way` by d, windows down both sides. */
function hall(B, K, x, z, way, w, d, h, { wall, base, roof, pitch = 0.5 }) {
  const across = left(way);
  const P = (u, v) => [x + way[0] * u + across[0] * v, z + way[1] * u + across[1] * v];
  const at = [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 0]].map(([u, v]) => K.ground.land(...P((u * w) / 2, (v * d) / 2)));
  const lo = Math.min(...at);
  const y = Math.max(...at);
  B.slab(base, x, lo - 0.8, z, way, w, y - lo + 1.7, d, { name: 'chalet' });
  B.slab(wall, x, y + 0.9, z, way, w - 0.2, h - 0.9, d - 0.2, { name: 'chalet' });
  gable(B, roof, wall, [x, z], way, w + 1.8, d + 1.8, y + h + 0.05, pitch, 0.24, 0.9);
  for (const v of [1, -1]) {
    const face = [across[0] * v, across[1] * v];
    const n = Math.floor(w / 3.2);
    for (let k = 0; k < n; k += 1) {
      const c = P(-w / 2 + ((k + 0.5) * w) / n, v * (d / 2 - 0.1));
      B.panes.push({ m: 'dhWindow', f: { face, c }, d: 0.05, u0: -0.8, u1: 0.8, y0: y + 1.3, y1: y + 2.6, bare: { trim: 'dhFrame', shutter: 'dhShutter', built: false } });
    }
  }
  B.clearing(x, z, Math.max(w, d) * 0.6);
  return y;
}

/* A SNOW GUN asleep beside a ski run: a fan in a drum on a post, a crash pad
 * round its foot. */
function gun(B, K, F, s, side, out) {
  const p = F.beside(K, s, side, out);
  const y = K.ground.land(p.x, p.z);
  B.post('dhMetal', p.x, p.z, y - 0.5, y + 3, 0.1, { name: 'snow gun' });
  B.cap('dhYellow', [p.x, y, p.z], [p.x, y + 1.5, p.z], 0.3, { name: 'snow gun' });
  const w = p.way;
  B.bar('dhWhite', [p.x - w[0] * 0.8, y + 3.1, p.z - w[1] * 0.8], [p.x + w[0] * 0.7, y + 3.6, p.z + w[1] * 0.7], 0.42, { name: 'snow gun' });
  B.dress(() => {
    B.cyl('dhNavy', [p.x + w[0] * 0.62, y + 3.57, p.z + w[1] * 0.62], [p.x + w[0] * 0.98, y + 3.68, p.z + w[1] * 0.98], 0.47, 14);
    B.cyl('dhIron', [p.x - w[0] * 1.02, y + 3.03, p.z - w[1] * 1.02], [p.x - w[0] * 0.74, y + 3.12, p.z - w[1] * 0.74], 0.46, 14);
  });
  B.clearing(p.x, p.z, 1.2);
}

/* THE SIGN AT THE TOP OF A RUN: a black diamond, or two, on a white board. */
function diamond(B, K, F, s, side, out, two = false) {
  const p = F.beside(K, s, side, out);
  const across = left(p.way);
  const w = two ? 1.7 : 1;
  B.slab('dhWhite', p.x, p.y + 1.35, p.z, across, w, 1, 0.07, { name: 'run sign' });
  for (const u of two ? [-0.4, 0.4] : [0]) {
    const [x, z] = [p.x + across[0] * u - p.way[0] * 0.045, p.z + across[1] * u - p.way[1] * 0.045];
    const [a, b, c, d] = [[0, 0.4], [0.36, 0], [0, -0.4], [-0.36, 0]].map(([i, j]) => [x + across[0] * i, p.y + 1.85 + j, z + across[1] * i]);
    B.raw('dhIron', [...a, ...b, ...c, ...a, ...c, ...d, ...a, ...c, ...b, ...a, ...d, ...c]);
  }
  for (const u of [w / 2 - 0.12, 0.12 - w / 2]) {
    B.post('dhTimber', p.x + across[0] * u + p.way[0] * 0.08, p.z + across[1] * u + p.way[1] * 0.08, p.y - 0.5, p.y + 2.45, 0.05, { name: 'run sign' });
  }
}

export const SPEC = {
  id: 'dhboreal',
  name: 'Mont Boréal',
  doc: 'trk-4c02ff11',
  card: { eye: [306, 141, 376], at: [262, 141.5, 351] },
  data,
  place,
  flights,
  seed: 41,
  finish: 2598,

  ground: [
    { s0: -1, s1: 4, kind: 'wood', rough: 0.05 },
    { s0: 4, s1: 43, kind: 'grass', rough: 0.25 },
    { s0: 43, s1: 58, kind: 'hard', rough: 0.2 },
    { s0: 58, s1: 194, kind: 'rock', hold: 0.95, rough: 0.8 },
    { s0: 194, s1: 290, kind: 'dirt', hold: 0.95, rough: 0.5 },
    { s0: 290, s1: 383, kind: 'dirt', rough: 0.4 },
    { s0: 383, s1: 410, kind: 'rock', hold: 0.95, rough: 0.75 },
    { s0: 410, s1: 483, kind: 'dirt', rough: 0.4 },
    { s0: 483, s1: 698, kind: 'hard', rough: 0.15 },
    { s0: 698, s1: 722, kind: 'grass', rough: 0.35 },
    { s0: 722, s1: 806, kind: 'loam', hold: 0.96, rough: 0.7 },
    { s0: 806, s1: 815, kind: 'rock', hold: 0.95, rough: 0.6 },
    { s0: 815, s1: 888, kind: 'loam', rough: 0.55 },
    { s0: 888, s1: 902, kind: 'rock', hold: 0.93, rough: 0.6 },
    { s0: 902, s1: 1008, kind: 'loam', rough: 0.6 },
    { s0: 1008, s1: 1036, kind: 'rock', rough: 0.5 },
    { s0: 1036, s1: 1050, kind: 'grass', rough: 0.35 },
    { s0: 1050, s1: 1134, kind: 'dirt', rough: 0.35 },
    { s0: 1134, s1: 1335, kind: 'dirt', rough: 0.35 },
    { s0: 1335, s1: 1440, kind: 'hard', rough: 0.2 },
    { s0: 1440, s1: 1600, kind: 'dirt', rough: 0.25 },
    { s0: 1600, s1: 1621, kind: 'rock', hold: 0.97, rough: 0.35 },
    { s0: 1621, s1: 1655, kind: 'dirt', rough: 0.3 },
    { s0: 1655, s1: 1690, kind: 'grass', rough: 0.25 },
    { s0: 1690, s1: 1796, kind: 'dirt', rough: 0.25 },
    { s0: 1796, s1: 1818, kind: 'grass', rough: 0.25 },
    { s0: 1818, s1: 1844, kind: 'hard', rough: 0.2 },
    { s0: 1844, s1: 1866, kind: 'grass', rough: 0.3 },
    { s0: 1866, s1: 1871, kind: 'wood', rough: 0.05 },
    { s0: 1871, s1: 1948, kind: 'dirt', hold: 0.93, rough: 0.5 },
    { s0: 1948, s1: 2079, kind: 'rock', hold: 0.93, rough: 0.9 },
    { s0: 2079, s1: 2133, kind: 'grass', rough: 0.25 },
    { s0: 2133, s1: 2221, kind: 'loam', hold: 0.95, rough: 0.65 },
    { s0: 2221, s1: 2338, kind: 'hard', rough: 0.2 },
    { s0: 2338, s1: 2432, kind: 'dirt', rough: 0.35 },
    { s0: 2432, s1: 2458, kind: 'rock', hold: 0.96, rough: 0.55 },
    { s0: 2458, s1: 2620, kind: 'hard', rough: 0.12 },
  ],
  /* the two leaps the survey is too coarse for: a fin of earth before the
   * long trench, and the double in the last wood */
  gaps: [
    { s0: 461, s1: 464.5, lip: 0.45, ramp: 5, deep: 0.45, name: 'Shelf hop' },
    { s0: 2172, s1: 2177, lip: 0.45, ramp: 5, deep: 1.4, name: 'Forest double' },
  ],
  /* and the water bar across the ski run, a dip the whole width of it */
  lifts: [{ s0: 1206, s1: 1216, up: -0.3 }],
  decks: [
    { s0: 0, s1: 4, flat: 0 },
    { s0: 1866, s1: 1871.5, flat: 0.2 },
  ],
  zones: [
    { name: 'Bare granite', s0: 58, s1: 194 },
    { name: 'Shelf hop', s0: 452, s1: 472 },
    { name: 'Long trench', s0: 483, s1: 690 },
    { name: 'Dark hairpins', s0: 722, s1: 1036 },
    { name: 'Tuck run', s0: 1036, s1: 1330 },
    { name: 'Cable bowl', s0: 1490, s1: 1564 },
    { name: 'Bedrock step', s0: 1600, s1: 1624 },
    { name: 'Tilted slabs', s0: 1948, s1: 2079 },
    { name: 'Tall wall', s0: 2340, s1: 2394 },
    { name: 'Last pair', s0: 2462, s1: 2520 },
  ],

  /* low wind bent fir on the top, birch among it half way, and maples, all
   * but a few, below the gondola's bowl */
  woods: (t, roll) => {
    if (t.y > 495) {
      return roll < 0.16 ? 'birch' : (roll < 0.66 ? 'fir' : 'spruce');
    }
    if (t.y > 262) {
      return roll < 0.24 ? 'birch' : (roll < 0.34 ? 'maple' : (roll < 0.7 ? 'fir' : 'spruce'));
    }
    return roll < 0.52 ? 'maple' : (roll < 0.7 ? 'birch' : (roll < 0.78 ? 'beech' : (roll < 0.9 ? 'fir' : 'spruce')));
  },
  /* early afternoon in cold clean air, the sun over the rider's right */
  sky: {
    sun: { color: 0xffe8c4, intensity: 3.5, at: [-26, 44, 50] },
    fill: { color: 0x86a6f4, at: [34, 34, -44] },
    fog: { color: 0xb4cbe6, near: 1.4, far: 30 },
    sky: { top: 0x1c5cc4, mid: 0x62a8ec, haze: 0xf2ecdc, cloud: 0xffffff, cloudOpacity: 0.8 },
    mist: 0.05,
    grade: { saturation: 1.12, warmth: 0.02 },
  },
  look: {
    grass: [0x8b9a4a, 0xb0a452], dry: 0xc9a65a,
    floor: [0x7c5234, 0xb06a34], moss: 0x74873e,
    rock: [0x8c8c92, 0xb6b0ae], steep: 1.0,
    dirt: 0xb0967a, loose: 0xcdb797, worn: 0x86705a, loam: 0x49382c,
    stone: 0xaeaaaa, slab: 0xa09ca0,
    gravel: 0xbcb0a0,
    leaf: [0x35604a, 0xcc6a38, 0x24463f],
    flower: [0xf0c84a, 0xa58ae0], flowers: 0.45,
    fern: [0xc08a3e, 0x9a8a42, 0xa8622e], blooms: [0xf0c84a, 0xa58ae0, 0xf6f0e6, 0xd8743a],
    pebbles: [0x9a989c, 0xb0a8a6, 0x7e7c82, 0xa89a94],
    boulder: 'dhRockGrey', stones: 0.6,
  },
  stripes: [0x2458b8, 0xf6f2ea],
  pads: 'dhRed',
  cabins: ['dhRed', 'dhRed'],
  dressed: { wall: 'dhWhite', trim: 'dhRed', roof: 'dhTileTerra', arch: 'dhRed', band: 'dhWhite' },
  houses: { wall: 'dhCedar', base: 'dhWallStone', roof: 'dhTileTerra', flat: 'dhConcreteDark' },
  house: {
    0: { none: true },
    1: { wall: 'dhMetal', base: 'dhConcrete', flat: 'dhIron' },
    4: { wall: 'dhMetal', base: 'dhConcrete', flat: 'dhIron' },
    5: { wall: 'dhWhite', base: 'dhWhite', roof: 'dhMetal', flat: 'dhMetal' },
    6: { wall: 'dhCedar', base: 'dhWallStone', flat: 'dhTileTerra' },
    9: { wall: 'dhRed', base: 'dhConcrete', flat: 'dhMetal' },
  },
  vinyl: [
    [6, 24, 0], [696, 724, 1], [1516, 1550, -1], [1626, 1640, 1], [1822, 1846, -1], [2344, 2380, 1],
    [2380, 2396, 0], [2460, 2474, 1], [2484, 2496, 0], [2520, 2594, 0], [2600, 2611, 0],
  ],
  crowd: [
    [4, 44, 0, 0.3, 1], [60, 200, 0, 0.1, 1], [318, 440, 0, 0.18, 1], [452, 474, 1, 0.4, 1], [690, 750, 0, 0.35, 1],
    [800, 850, 0, 0.2, 1], [884, 910, 0, 0.3, 1], [980, 1040, 0, 0.3, 2], [1490, 1570, 0, 0.6, 2], [1598, 1640, 0, 0.6, 2],
    [1816, 1850, 0, 0.35, 1], [1920, 1950, 0, 0.35, 1], [1950, 2080, 0, 0.35, 2], [2160, 2200, 0, 0.3, 1],
    [2340, 2400, 0, 0.45, 2], [2432, 2520, 0, 0.6, 2], [2520, 2612, 0, 0.75, 3],
  ],
  /* the gravel pad it all ends on */
  yards: [[0, 800, 527, 818, 530, 838, 548, 848, 566, 842, 580, 826, 584, 808, 570, 794, 552]],

  dress(B, K, F) {
    const { R, ground } = K;
    const back = (p) => [-p.way[0], -p.way[1]];

    /* THE RIVER, five kilometres off and as broad: the one thing seen from
     * the top that no wood hides. In one piece with a corner on the hill, so
     * it is drawn whenever the hill is. */
    const sea = [-900, 0, -500, -900, 0, -500, -900, 0, -500];
    const N = 10;
    for (let i = 0; i < N; i += 1) {
      for (let j = 0; j < N; j += 1) {
        const [x0, x1] = [-2600 + i * 1000, -1600 + i * 1000];
        const [z0, z1] = [900 + j * 640, 1540 + j * 640];
        sea.push(x0, -163, z0, x0, -163, z1, x1, -163, z1, x0, -163, z0, x1, -163, z1, x1, -163, z0);
      }
    }
    B.raw('dhLaundryBlue', sea);

    /* THE CHALET ON THE TOP: two wings under steep red roofs, a terrace */
    const wood = { wall: 'dhCedar', base: 'dhWallStone', roof: 'dhTileTerra', pitch: 0.62 };
    hall(B, K, -805, -562, [0.88, 0.475], 40, 13, 4.6, wood);
    const y = hall(B, K, -816.5, -541, [-0.536, 0.844], 27, 15, 4.6, wood);
    B.slab('dhTimber', -826.5, y + 0.1, -548, [-0.536, 0.844], 20, 0.25, 6, { name: 'terrace' });

    /* THE STONE OF THE TOP: plates across the trail, blocks along it */
    const grey = ['dhRockGrey', 'dhRockGrey', 'dhPole'];
    plates(B, K, 62, 192, 0.8, [0.4, 0.8], grey);
    blocks(B, K, 60, 194, 3.4, 0, [0.35, 0.8]);
    blocks(B, K, 200, 290, 7, -1, [0.4, 1.0], { out: [0.6, 3] });
    plates(B, K, 384, 410, 1, [0.35, 0.7], grey);
    blocks(B, K, 380, 412, 3, 0, [0.4, 0.8]);
    /* ledges in the dark wood, and the stone that holds up its last bend */
    plates(B, K, 804, 815, 1.6, [0.5, 0.9], grey);
    plates(B, K, 887, 902, 1.5, [0.5, 0.9], grey);
    blocks(B, K, 800, 822, 2.6, 0, [0.5, 1]);
    blocks(B, K, 884, 906, 2.6, 0, [0.5, 1.1]);
    blocks(B, K, 1006, 1038, 2.4, -1, [0.5, 1.1]);
    blocks(B, K, 740, 1000, 11, 0, [0.4, 0.9], { out: [0.6, 3] });

    /* THE BEDROCK STEP: the lip itself in plates, cheeks of rock beside it,
     * and a stone with a small brass plate where people leave flowers */
    plates(B, K, 1601, 1612, 2.4, [0.6, 1.0], grey, 0.7);
    plates(B, K, 1612, 1620, 1.6, [0.4, 0.8], grey);
    blocks(B, K, 1601, 1619, 1.7, 1, [0.6, 1.2], { tall: [0.7, 1.2], out: [0.45, 0.8] });
    blocks(B, K, 1603, 1619, 2.0, -1, [0.6, 1.2], { tall: [0.7, 1.1], out: [0.45, 0.9] });
    const q = F.beside(K, 1596, 1, 2.2);
    rock(B, R, q.x, q.z, ground.hill(q.x, q.z), 0.7, 1.3, 'dhRockGrey');
    B.slab('dhYellow', q.x - q.way[0] * 0.62, q.y + 0.55, q.z - q.way[1] * 0.62, left(q.way), 0.42, 0.3, 0.06, { name: 'plate' });

    /* THE TILTED SLABS: the trail is stone from edge to edge, blocks as big as
     * a man stand close on both sides, and more lie back among the maples */
    plates(B, K, 1949, 2078, 1.7, [0.5, 1.05], grey, 0.85);
    blocks(B, K, 1949, 2079, 1.9, 1, [0.45, 1.1], { tall: [0.7, 1.25] });
    blocks(B, K, 1949, 2079, 1.9, -1, [0.45, 1.1], { tall: [0.7, 1.25] });
    blocks(B, K, 1952, 2076, 5, 0, [0.9, 1.8], { tall: [0.7, 1.2], out: [2, 6] });
    /* the laid ones in sight of the finish, set by a digger */
    plates(B, K, 2433, 2458, 2.2, [0.55, 0.95], ['dhRockGrey', 'dhPole', 'dhRockGrey', 'dhRockGrey', 'dhRockWhite'], 0.8);
    blocks(B, K, 2431, 2459, 2.1, 1, [0.5, 0.9]);
    blocks(B, K, 2431, 2459, 2.1, -1, [0.5, 0.9]);
    /* the last wood's double */
    blocks(B, K, 2160, 2206, 4.5, 0, [0.4, 0.9]);

    /* THE SKI RUNS: guns that wait for November, and signs at their heads */
    for (const [s, side, out] of [[1062, 1, 2.6], [1128, -1, 2.6], [1190, 1, 2.6], [1256, -1, 2.6], [1318, 1, 2.6], [1690, -1, 5], [1752, -1, 5.5], [2108, 1, 4]]) {
      gun(B, K, F, s, side, out);
    }
    diamond(B, K, F, 200, 1, 1.6);
    diamond(B, K, F, 1044, -1, 1.5, true);
    diamond(B, K, F, 1660, 1, 2);
    diamond(B, K, F, 2084, -1, 1.8);

    /* THE POWER LINE over the end of it: a second pylon past the first, and
     * six wires between, hung well over the arch */
    const [px, pz] = [745.3, 726.2];
    const py = ground.valley(px, pz);
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      B.bar('dhMetal', [px + a * 3.2, py - 1, pz + b * 3.2], [px + a * 0.5, py + 55, pz + b * 0.5], 0.16, { name: 'pylon' });
    }
    const far = [930.4, ground.land(930.4, 468.5), 468.5];
    for (const f of [0.6, 0.76, 0.92]) {
      B.bar('dhMetal', [px - 7, py + 55 * f, pz], [px + 7, py + 55 * f, pz], 0.13, { name: 'pylon' });
      for (const u of [-6.8, 6.8]) {
        B.wire('dhWire', [px + u, py + 55 * f, pz], [far[0] + u, far[1] + 45.4 * f, far[2]], 4, 0.035);
        B.wire('dhWire', [far[0] + u, far[1] + 45.4 * f, far[2]], [1151.7 + u, ground.valley(1151, 161) + 46 * f, 161.4], 5, 0.035);
      }
    }
    B.dress(() => {
      for (let k = 0; k < 9; k += 1) {
        const [e, g] = [k / 9, (k + 1) / 9];
        const [i, j] = [3.2 - 2.7 * e, 3.2 - 2.7 * g];
        for (const [a, b, c, d] of [[1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1], [-1, 1, 1, 1]]) {
          B.cyl('dhMetal', [px + a * i, py + 55 * e, pz + b * i], [px + c * j, py + 55 * g, pz + d * j], 0.06, 4);
        }
      }
    });

    /* THE FINISH: a stand, tents, a screen, the seat the leader waits in */
    const seat = F.beside(K, 2580, -1, 3.6);
    F.stand(B, K, seat.x, seat.z, seat.way, 18, 5, 0.85);
    for (const [s, out, m] of [[2574, 5.4, 'dhTent'], [2578.4, 5.4, 'dhRed'], [2582.8, 5.4, 'dhTent'], [2587.2, 5.4, 'dhNavy'], [2602, 7, 'dhTent'], [2606.4, 7, 'dhRed']]) {
      const t = F.beside(K, s, 1, out);
      F.tent(B, K, t.x, t.z, t.way, 3, 3, m, m === 'dhTent' ? 'dhRed' : 'dhWhite');
    }
    const big = F.beside(K, 2560, -1, 9);
    F.screen(B, K, big.x, big.z, big.way, 8);
    for (const [s, side, out, h] of [[1529, 1, 5.5, 4], [1626, -1, 4, 3.4], [2016, 1, 4.5, 3.4], [2392, 1, 4, 3.6], [2508, 1, 3.8, 4]]) {
      const p = F.beside(K, s, side, out);
      F.mast(B, K, p.x, p.z, side > 0 ? p.way : back(p), h);
    }
    for (const [s, side, out] of [[338, 1, 2.4], [594, -1, 2.4], [1444, 1, 3], [1836, 1, 2.6], [2134, -1, 2.4]]) {
      F.board(B, K, s, side, out, 'word', 4);
    }
    F.fence(B, K, 1500, 1516, -1, 0.7, { net: true, h: 1.3, rails: 1 });
    F.fence(B, K, 1552, 1574, -1, 0.7, { net: true, h: 1.3, rails: 1 });
    F.fence(B, K, 1590, 1606, -1, 0.7, { net: true, h: 1.3, rails: 1 });
  },
};
