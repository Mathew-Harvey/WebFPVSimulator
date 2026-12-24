/*
 * dhloup.js: PLAN DU LOUP, what a person has to say about the track that
 * dhloup.data.js measures and dhloup.place.js furnishes.
 *
 * Another Swiss one, and the steepest race track there is: off a gravel pad
 * where a chairlift turns, along a shelf cut in the side of a spruce wood,
 * and then over the edge of it, again and again, down stairs of roots and
 * clay with a hairpin on every landing. It is a day of rain, as it was on
 * the day everybody remembers: the clay shines, water runs in the ruts and
 * stands on the landings, and there is silver light behind the trunks.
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

import data from './dhloup.data.js';
import place from './dhloup.place.js';
import flights from './dhloup.run.js';

/* The lip of the last leap. A flight is written down from where the wheels
 * left, a bike's length before it, and the hole begins at the lip. */
const LEAP = 1618;

/* A place d to the left of s, on whatever is underfoot there. */
const under = (K, s, d, up = 0) => {
  const p = K.at(s, d);
  return [p.x, K.ground.floor(p.x, p.z) + up, p.z];
};

/* WATER STANDING, a puddle len long and wide across about s, d, no two
 * alike, and the sky lying in it. */
const ROUND = [];
for (let i = 0; i < 28; i += 1) {
  /* blunter than a round, or a long one ends in a point */
  const [u, v] = [Math.cos(i * 0.224399), Math.sin(i * 0.224399)];
  ROUND.push([Math.sign(u) * Math.abs(u) ** 0.7, Math.sign(v) * Math.abs(v) ** 0.7]);
}
function puddle(B, K, s, d, len, wide) {
  const { R } = K;
  const [a, b] = [R.range(0.08, 0.2), R.range(0, 6)];
  /* the wet earth round it, the water, and the light in a part of it: each
   * one shape, its edge in and out as a hand would draw it */
  for (const [m, k, up, ds, dd] of [['dhPuddleEdge', 1.16, 0.02, 0, 0], ['dhPuddle', 1, 0.028, 0, 0], ['dhPuddleLit', 0.46, 0.034, len * 0.22, wide * 0.18]]) {
    const c = under(K, s + ds, d + dd, up);
    const out = ROUND.map(([u, v], i) => {
      const t = i * 0.224399;
      const w = (1 + a * Math.sin(t * 3 + b) + 0.09 * Math.sin(t * 5 + b * 2) + (k === 1 ? 0 : 0.05 * Math.sin(t * 7 + b * 3))) * k;
      return under(K, s + ds + u * w * len, d + dd + v * w * wide, up);
    });
    const pos = [];
    for (let i = 0; i < out.length; i += 1) {
      pos.push(...c, ...out[i], ...out[(i + 1) % out.length]);
    }
    B.raw(m, pos);
  }
}

/* WATER RUNNING down a rut from s0 to s1: threads of it, a finger wide, that
 * part and meet and catch the light in places. */
function runs(B, K, s0, s1, d) {
  const { R } = K;
  const pos = [];
  let was = null;
  let off = d;
  const most = Math.max(0.2, K.course.halfAt((s0 + s1) / 2) - 0.5);
  for (let s = s0; s <= s1; s += 0.45) {
    off = Math.max(-most, Math.min(most, off + R.range(-0.07, 0.07)));
    const w = R.chance(0.22) ? 0.004 : R.range(0.012, 0.042);
    const q = [under(K, s, off + w, 0.026), under(K, s, off - w, 0.026)];
    if (was) {
      pos.push(...was[0], ...q[1], ...q[0], ...was[0], ...was[1], ...q[1]);
    }
    was = q;
  }
  B.raw('dhPuddle', pos);
}

/* AN UMBRELLA over somebody: eight ribs, two colours by turns, a stick. */
const EIGHT = [[1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071], [0, -1], [0.7071, -0.7071]];
const PAIRS = [['dhRed', 'dhRed'], ['dhYellow', 'dhWhite'], ['dhTeal', 'dhTeal'], ['dhNavy', 'dhWhite'], ['dhOrange', 'dhOrange'], ['dhRed', 'dhWhite'], ['dhWhite', 'dhWhite'], ['dhPurple', 'dhPurple']];
function umbrella(B, R, x, y, z) {
  const two = R.pick(PAIRS);
  const r = R.range(0.52, 0.62);
  const [tx, tz] = [R.range(-0.08, 0.08), R.range(-0.08, 0.08)];
  const h = y + R.range(1.98, 2.1);
  const top = [x + tx, h + 0.24, z + tz];
  EIGHT.forEach(([a, b], i) => {
    const [c, d] = EIGHT[(i + 1) % 8];
    const p = [x + a * r, h - (a * tx + b * tz) * 1.6, z + b * r];
    const q = [x + c * r, h - (c * tx + d * tz) * 1.6, z + d * r];
    B.raw(two[i % 2], [...top, ...q, ...p, ...top, ...p, ...q]);
  });
  B.dress(() => B.cyl('dhIron', [x + 0.14, y + 1.05, z + 0.08], top, 0.012, 4));
}

/* A PONCHO: a cape from the neck to the knee. */
const CAPES = ['dhYellow', 'dhTeal', 'dhRed', 'dhPlasterBlue', 'dhOrange', 'dhLime'];
function poncho(B, R, x, y, z) {
  const m = R.pick(CAPES);
  const pos = [];
  EIGHT.forEach(([a, b], i) => {
    const [c, d] = EIGHT[(i + 1) % 8];
    const at = (u, v, r, up) => [x + u * r, y + up, z + v * r];
    const [p0, q0] = [at(a, b, 0.13, 1.47), at(c, d, 0.13, 1.47)];
    const [p1, q1] = [at(a, b, 0.29, 1.3), at(c, d, 0.29, 1.3)];
    const [p2, q2] = [at(a, b, 0.37, 0.6), at(c, d, 0.37, 0.6)];
    pos.push(...p0, ...q1, ...p1, ...p0, ...q0, ...q1, ...p1, ...q2, ...p2, ...p1, ...q1, ...q2);
  });
  B.raw(m, pos);
}

export const SPEC = {
  id: 'dhloup',
  name: 'Plan du Loup',
  doc: 'trk-3d655f04',
  card: { eye: [-222.4, 429, -78.6], at: [-218.4, 411.4, -66.4] },
  data,
  place,
  flights: flights.map(([a, b, h]) => [a > LEAP - 3 && a < LEAP ? LEAP : a, b, h]),
  seed: 53,
  finish: 1660,

  /* wet clay everywhere, and what is hard is only wet */
  ground: [
    { s0: -1, s1: 2, kind: 'wood', hold: 0.95, rough: 0.05 },
    { s0: 2, s1: 38, kind: 'grass', hold: 0.97, rough: 0.12 },
    { s0: 38, s1: 180, kind: 'dirt', hold: 0.93, rough: 0.45 },
    { s0: 180, s1: 205, kind: 'loam', hold: 0.9, rough: 0.6 },
    { s0: 205, s1: 232, kind: 'rock', hold: 0.9, rough: 0.6 },
    { s0: 232, s1: 345, kind: 'loam', hold: 0.91, rough: 0.55 },
    { s0: 345, s1: 440, kind: 'loam', hold: 0.9, rough: 0.8 },
    { s0: 440, s1: 449, kind: 'dirt', hold: 0.93, rough: 0.4 },
    { s0: 449, s1: 462, kind: 'hard', hold: 0.97, rough: 0.12 },
    { s0: 462, s1: 660, kind: 'loam', hold: 0.92, rough: 0.55 },
    { s0: 660, s1: 706, kind: 'dirt', hold: 0.91, rough: 0.55 },
    { s0: 706, s1: 751, kind: 'hard', hold: 0.95, rough: 0.25 },
    { s0: 751, s1: 830, kind: 'loam', hold: 0.9, rough: 0.8 },
    { s0: 830, s1: 1046, kind: 'loam', hold: 0.92, rough: 0.5 },
    { s0: 1046, s1: 1123, kind: 'rock', hold: 0.89, rough: 0.9 },
    { s0: 1123, s1: 1142, kind: 'loam', hold: 0.92, rough: 0.5 },
    { s0: 1142, s1: 1160, kind: 'hard', hold: 0.97, rough: 0.1 },
    { s0: 1160, s1: 1250, kind: 'grass', hold: 0.96, rough: 0.2 },
    { s0: 1250, s1: 1334, kind: 'dirt', hold: 0.93, rough: 0.35 },
    { s0: 1334, s1: 1352, kind: 'dirt', hold: 0.92, rough: 0.5 },
    { s0: 1352, s1: 1393, kind: 'dirt', hold: 0.9, rough: 0.7 },
    { s0: 1393, s1: 1474, kind: 'loam', hold: 0.92, rough: 0.6 },
    { s0: 1474, s1: LEAP, kind: 'hard', hold: 0.97, rough: 0.18 },
    { s0: 1650, s1: 1690, kind: 'grass', hold: 0.98, rough: 0.12 },
    { s0: 762, s1: 779, kind: 'dirt', hold: 1.25, rough: 0.6 },
    { s0: 847, s1: 862, kind: 'dirt', hold: 1.25, rough: 0.6 },
    { s0: 578, s1: 590, kind: 'dirt', hold: 1.15, rough: 0.55 },
    { s0: 1626, s1: 1650, kind: 'hard', hold: 0.98, rough: 0.12 },
  ],
  /* the last leap: a lip of logs, the stream in its stone bed under it */
  gaps: [{ s0: LEAP, s1: 1626, lip: 0.8, ramp: 8, deep: 3, up: 1.3, land: 4, name: 'Stream gap' }],
  /* the lip of the long drop was rounded off for the race */
  lifts: [{ s0: 1508, s1: 1520, up: -0.55, t0: 0.45, t1: 0.55 }],
  /* two hairpins and two bends come straight off a pitch no brake holds a bike on: they
   * were dug out wide, with a bank of logs and clay to lean on */
  wide: [{ s0: 762, s1: 780, half: 2.7 }, { s0: 846, s1: 864, half: 2.7 }, { s0: 577, s1: 592, half: 2.3 }, { s0: 664, s1: 692, half: 2.7 }],
  berms: [{ s0: 664, s1: 682, side: 1, up: 1.5 }],
  zones: [
    { name: 'Over the edge', s0: 180, s1: 204 },
    { name: 'Grey crag', s0: 204, s1: 248 },
    { name: 'Root stairs', s0: 346, s1: 440 },
    { name: 'Slide scar', s0: 660, s1: 692 },
    { name: 'Dark stairs', s0: 764, s1: 828 },
    { name: 'Long slant', s0: 858, s1: 1010 },
    { name: 'Boulder walk', s0: 1062, s1: 1124 },
    { name: 'Hay field', s0: 1256, s1: 1326 },
    { name: 'The funnel', s0: 1348, s1: 1394 },
    { name: 'Stream leap', s0: 1606, s1: 1642 },
  ],

  /* spruce to the creek, and beech and maple with it below */
  woods: (t, roll) => {
    if (t.y > 215) {
      return roll < 0.88 ? 'spruce' : (roll < 0.985 ? 'fir' : 'maple');
    }
    return roll < 0.52 ? 'beech' : (roll < 0.57 ? 'maple' : (roll < 0.62 ? 'birch' : 'spruce'));
  },
  sky: {
    sun: { color: 0xf4f6f2, intensity: 2.7, at: [-34, 50, 46], soft: 1 },
    fill: { color: 0xa4b6d4, intensity: 1.0, at: [40, 34, -40] },
    bounce: { color: 0xb8c0b4, intensity: 0.3 },
    hemi: { sky: 0xc6d4e2, ground: 0x8e9890, intensity: 1.85 },
    fog: { color: 0xc2ced6, near: 1, far: 3.2 },
    sky: {
      top: 0x7f97ad, mid: 0xaabccb, haze: 0xf0f3ee, bands: 26,
      cloud: 0xf2f5f5, cloudOpacity: 0.98, cloudShade: 0x8d9fb4, cloudShadeOpacity: 0.85,
    },
    hills: { far: 0xb4c2cc, near: 0x8ea2b0 },
    grade: { shadowTint: 0xb4c4d8, lightTint: 0xf6faf8, saturation: 1.12, lift: 0.006, vignette: 0.2, warmth: 0 },
    air: 0xf2f7f6,
  },
  look: {
    line: 620, bare: 900, snow: 1500,
    grass: [0x5f9442, 0x86a84e], dry: 0xa09a58,
    floor: [0x54432f, 0x4f7238], moss: 0x7aa53e,
    rock: [0x8d9196, 0xb2b5b4],
    wet: true,
    dirt: 0x6e5740, loose: 0x8a735a, worn: 0x57432f, loam: 0x5a4635,
    stone: 0x8f9296, slab: 0x9a9fa2, gravel: 0xa7a89f, tar: 0x5c5e68,
    water: [0x4d7f86, 0x9fc0c4],
    leaf: [0x2f6048, 0x5f8a48, 0x1e403e],
    pebbles: [0x7a7f86, 0x8e9498, 0x666a72, 0x7c766c],
    fern: [0x4a9040, 0x64a848, 0x7cb552],
    stones: 0.55, ruts: 1.2, flowers: 0.35,
    boulder: 'dhStone',
  },
  houses: { wall: 'dhCedarDark', base: 'dhPlaster', roof: 'dhTileGrey', shutter: 'dhShutter' },
  house: {
    0: { wall: 'dhMetal', base: 'dhConcrete', roof: 'dhTileGrey' },
    3: { wall: 'dhConcreteDark', base: 'dhConcrete', level: true },
    4: { wall: 'dhMetal', base: 'dhConcreteDark', roof: 'dhTileBlue', pitch: 0.3 },
    7: { roof: 'dhTileTerra' },
    10: { roof: 'dhTileTerra' },
    11: { base: 'dhCedarDark' }, 13: { base: 'dhCedarDark' }, 16: { base: 'dhCedar', wall: 'dhCedar' },
  },
  dressed: { wall: 'dhNavy', trim: 'dhWhite', roof: 'dhTentRed', post: 'dhMetal', arch: 'dhRed', band: 'dhWhite' },
  stripes: [0xf4cc3a, 0x26346a],
  pads: 'dhYellow',
  stony: 1.1,
  vinyl: [[8, 30, 1], [450, 461, 1], [1480, 1508, 1], [1514, 1546, 0], [1598, 1617, 0], [1627, 1652, 0], [1652, 1672, -1]],
  crowd: [
    [4, 34, 0, 0.3, 1], [180, 246, 0, 0.35, 1], [346, 440, 0, 0.3, 1], [448, 464, 0, 0.4, 1], [664, 700, 0, 0.35, 1],
    [764, 826, 0, 0.3, 1], [1140, 1160, 0, 0.35, 1], [1256, 1330, 0, 0.3, 2], [1346, 1396, 0, 0.35, 1], [1476, 1600, 0, 0.4, 2],
    [1600, 1650, 0, 0.7, 3], [1650, 1676, 0, 0.8, 3],
  ],
  /* the stream that comes down the left of the arena and under the leap */
  streams: [[2.4, 336.8, 91.8, 349.8, 96.2, 362.6, 100.3, 372.2, 104.3, 380.3, 107.4, 389.7, 112.9, 400.6, 116.5, 411.5, 122.4, 424, 127.8, 428.9, 133.5, 438.2, 132.5, 446.4, 134.3, 451.1, 136.6, 456.2, 140, 463.6, 145.2, 471.4, 148.5, 480.9, 150]],
  /* what the ledge is picked between, and what has come down the ravine */
  boulders: [
    [1063, 3.3, 0.87, 1.3], [1065.5, 3.7, 0.96, 1.6], [1069.8, 3.8, 1.07, 1.4], [1074.3, 3.5, 0.79, 1.3], [1078.8, 3.3, 0.77, 1.0], [1083.0, 3.3, 0.68,
    1.0], [1086.6, 3.7, 0.82, 1.0], [1091.1, -3.6, 1.36, 1.5], [1095.3, 3.7, 1.36, 1.9], [1099.2, 3.2, 1.01, 1.3], [1103.6, 2.9, 0.64, 0.9], [1107.3, 3.8,
    1.23, 1.5], [1109.7, 3.3, 1.17, 1.6], [1113.1, -3.7, 0.89, 1.3], [1115.6, 3.7, 1.24, 1.6], [1120.2, 3.3, 0.9, 1.1], [1122.5, -2.9, 0.67, 1.1], [1353,
    -3.2, 0.61, 0.8], [1358, 3.8, 1.07, 1.4], [1364, 3.3, 0.78, 1.0], [1371, -3.4, 0.78, 1.0], [1377, 3.2, 0.8, 1.0], [1383, 3.6, 0.87, 1.1], [1390, -4.1,
    1.2, 1.6],
  ],
  yards: [
    /* the pad the lift turns over, and the car park it all ends on */
    [0, -516, -112, -508, -126, -484, -125, -452, -122, -446, -112, -462, -98, -486, -96, -508, -100],
    [0, 466, 108, 476, 96, 484, 78, 498, 66, 524, 66, 520, 96, 508, 118, 494, 132, 480, 126, 470, 119],
  ],

  dress(B, K, F) {
    const { R, course, ground } = K;
    const back = (p) => [-p.way[0], -p.way[1]];

    /* THE LAST LEAP: round logs one over another under the lip, blocks of
     * stone in front of the landing */
    {
      const lip = K.at(LEAP + 0.12, 0);
      const w = course.halfAt(1617.5) + 0.9;
      const [l, r] = [K.at(LEAP + 0.12, w), K.at(LEAP + 0.12, -w)];
      const top = course.surf(LEAP - 1e-4);
      for (let k = 0; k < 9; k += 1) {
        const y = top - 0.2 - k * 0.34;
        B.bar(k % 2 ? 'dhTimberDark' : 'dhTimber', [l.x, y, l.z], [r.x, y, r.z], 0.17, { name: 'log wall' });
      }
      for (const e of [l, r]) {
        B.post('dhTimberDark', e.x, e.z, ground.land(lip.x, lip.z) - 3.4, top + 0.1, 0.16, { name: 'log wall' });
      }
      const h = course.halfAt(1628) + 0.6;
      for (let v = -h; v <= h; v += 1.35) {
        const q = K.at(1625.6, v);
        const y = course.surf(1626 + 1e-4);
        B.slab('dhRockWhite', q.x, y - 3, q.z, [q.hz, -q.hx], 1.25, 2.86 - R.range(0, 0.12), 0.7, { name: 'stone block' });
      }
    }

    /* THE ARENA: a stand, a screen, tents along the gravel, cameras */
    const seat = F.beside(K, 1650, -1, 4.2);
    F.stand(B, K, seat.x, seat.z, seat.way, 15, 5, 0.9);
    const big = F.beside(K, 1633, -1, 10);
    F.screen(B, K, big.x, big.z, big.way, 7);
    for (const [x, z, m] of [[489, 82, 'dhRed'], [493, 78.5, 'dhWhite'], [497, 75, 'dhYellow'], [501, 71.5, 'dhWhite'], [510, 72, 'dhNavy'], [510, 77, 'dhWhite'], [509, 82, 'dhTeal']]) {
      F.tent(B, K, x, z, [0.755, -0.656], 3.4, 3.4, m, m === 'dhWhite' ? 'dhRed' : 'dhWhite');
    }
    for (const [s, side, out, h] of [[1640, 1, 3.4, 3.6], [1512, -1, 3.6, 4], [1352, -1, 2.8, 4], [456, 1, 3, 3.4], [203, 1, 3, 3.4]]) {
      const q = F.beside(K, s, side, out);
      F.mast(B, K, q.x, q.z, side > 0 ? q.way : back(q), h);
    }
    /* the terraces of logs under the wood, over the big bank */
    for (let k = 0; k < 4; k += 1) {
      F.wall(B, K, 1482 + k * 2, 1512 - k * 2, 1, 2.2 + k * 2.1, 0.75, 0.4, k % 2 ? 'dhTimberDark' : 'dhTimber');
    }

    /* THE WATER, where it would lie and where it would run */
    const slope = (s) => (course.surf(s - 1) - course.surf(s + 1)) / 2;
    for (let s = 8; s < 1650; s += R.range(3.5, 7)) {
      if ((s > 1612 && s < 1634) || course.groundAt(s) === 'wood') {
        continue;
      }
      const k = slope(s);
      if (k < 0.2 && k > -0.1 && course.groundAt(s) !== 'rock') {
        const h = course.halfAt(s);
        puddle(B, K, s, R.range(-0.6, 0.6) * h, R.range(0.6, 1.7), R.range(0.16, 0.4));
      } else if (k > 0.3) {
        const len = R.range(3.5, 8);
        for (const d of [-0.35, 0.2]) {
          runs(B, K, s + R.range(0, 2), Math.min(s + len, 1610), d + R.range(-0.2, 0.2));
        }
        s += len * 0.7;
      }
    }

    /* THE NETS and the boards */
    for (const [a, b, side] of [[186, 194, 1], [370, 380, 1], [421, 432, 1], [668, 676, 1], [765, 776, 1], [1337, 1346, 1], [1386, 1396, 1]]) {
      F.fence(B, K, a, b, side, 0.75, { net: true, h: 1.3, rails: 1 });
    }

    /* THE CROWD, in the rain: on everything flat enough to stand on, under
     * whatever they brought */
    const nr = {};
    const flat = (x, z, y) => [[0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]].every(([i, j]) => Math.abs(ground.floor(x + i, z + j) - y) < 0.42);
    for (const [s0, s1, share, rows] of [[12, 32, 0.3, 1], [182, 246, 0.45, 2], [348, 440, 0.36, 2], [450, 462, 0.5, 2], [664, 700, 0.45, 2], [765, 828, 0.36, 2], [1142, 1158, 0.4, 1], [1258, 1330, 0.28, 2], [1348, 1396, 0.5, 2], [1478, 1600, 0.34, 2], [1604, 1652, 0.5, 3]]) {
      for (let s = s0; s < s1; s += 1) {
        for (const side of [1, -1]) {
          for (let row = 0; row < rows; row += 1) {
            if (!R.chance(share)) {
              continue;
            }
            const p = K.at(s + R.range(-0.3, 0.3), side * (course.halfAt(s) + 1.2 + row * 0.95 + R.range(-0.1, 0.2)));
            const y = ground.floor(p.x, p.z);
            const close = B.people.some((q) => (q.x - p.x) * (q.x - p.x) + (q.z - p.z) * (q.z - p.z) < 0.6);
            if (close || !flat(p.x, p.z, y) || (ground.find(p.x, p.z, nr) && nr.half - Math.abs(nr.d) > -0.95)) {
              continue;
            }
            B.people.push({ x: p.x, y, z: p.z, cheer: false });
            B.cap('dhNavy', [p.x, y + 0.24, p.z], [p.x, y + 1.5, p.z], 0.22, { kind: 'wall', name: 'spectator', draw: false });
          }
        }
      }
    }
    B.people.forEach((q, i) => {
      if (i % 5 < 2) {
        umbrella(B, R, q.x, q.y, q.z);
      } else if (i % 5 < 4) {
        poncho(B, R, q.x, q.y, q.z);
      }
    });
  },
};
