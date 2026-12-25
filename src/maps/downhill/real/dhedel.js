/*
 * dhedel.js: EDELWEISS PARK, what a person has to say about the track that
 * dhedel.data.js measures and dhedel.place.js furnishes: what each stretch
 * of it is made of, what was built on it after the survey, who stands where.
 *
 * An Austrian one, in June: off the top of a mown alp with a wall of pale
 * limestone across the valley, through two tunnels under the farm road, down
 * the root end of an old wood and out on to a wide built line of big jumps,
 * one of them over its own timber bridge. Under two more tunnels, round a
 * wall of boards into the steepest and blackest wood there is, over a stream
 * in one leap, off the last ledge and down pale clay to the lifts.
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

import data from './dhedel.data.js';
import place from './dhedel.place.js';
import flights from './dhedel.run.js';

/* The survey looked down on the roofs of the tunnels and read a bump at each
 * mouth, half floor and half road. So many metres more or less at each metre
 * from s on, and what is between runs smoothly from one to the next. */
const eased = (s, ups) => ups.map((up, i) => ({
  s0: s + i - 1, s1: s + i + 1, up, t0: 0.5, t1: 0.5,
}));

/* The four tunnels under the farm road. */
const TUNNELS = [[345, 359.5], [524, 536], [940, 953], [1403, 1417]];

export const SPEC = {
  id: 'dhedel',
  name: 'Edelweiss Park',
  doc: 'trk-944e4bc1',
  card: { eye: [-262, 246, -112], at: [-215, 232, -140] },
  data,
  /* the gully beside the steep wood was measured rim to rim: the water in it
   * is a step across */
  place: { ...place, streams: place.streams.map(([w, ...at]) => [w > 90 ? 20 : w, ...at]) },
  flights,
  seed: 47,
  finish: 2137,

  ground: [
    { s0: -1, s1: 3, kind: 'wood', rough: 0.05 },
    { s0: 3, s1: 34, kind: 'hard', rough: 0.2 },
    { s0: 34, s1: 48, kind: 'grass', hold: 0.95, rough: 0.35 },
    { s0: 48, s1: 86, kind: 'dirt', hold: 0.95, rough: 0.35 },
    { s0: 86, s1: 97, kind: 'hard', rough: 0.15 },
    { s0: 97, s1: 284, kind: 'dirt', rough: 0.28 },
    { s0: 284, s1: 322, kind: 'rock', hold: 0.9, rough: 0.95 },
    { s0: 322, s1: 605, kind: 'dirt', rough: 0.3 },
    { s0: 343, s1: 362, kind: 'hard', rough: 0.08 },
    { s0: 522, s1: 539, kind: 'hard', rough: 0.08 },
    { s0: 605, s1: 621, kind: 'rock', hold: 0.92, rough: 0.6 },
    { s0: 621, s1: 778, kind: 'loam', hold: 0.94, rough: 0.75 },
    { s0: 778, s1: 1576, kind: 'hard', rough: 0.14 },
    { s0: 1116, s1: 1129, kind: 'wood', rough: 0.05 },
    { s0: 1576, s1: 1700, kind: 'loam', rough: 0.45 },
    { s0: 1646, s1: 1661, kind: 'wood', hold: 1.05, rough: 0.1 },
    { s0: 1700, s1: 1857, kind: 'loam', hold: 0.9, rough: 0.8 },
    { s0: 1711, s1: 1720, kind: 'wood', rough: 0.15 },
    { s0: 1857, s1: 1866, kind: 'wood', rough: 0.05 },
    { s0: 1866, s1: 1893, kind: 'dirt', rough: 0.3 },
    { s0: 1893, s1: 1950, kind: 'hard', rough: 0.05 },
    { s0: 1950, s1: 1971, kind: 'dirt', rough: 0.35 },
    { s0: 1971, s1: 1977, kind: 'wood', rough: 0.06 },
    { s0: 1977, s1: 2095, kind: 'dirt', rough: 0.3 },
    { s0: 2095, s1: 2160, kind: 'hard', rough: 0.1 },
  ],
  lifts: [
    ...eased(341, [0, 0.02, -0.01, -0.2, -0.57, -0.75, -0.44, -0.05, 0.03, -0.04, -0.09, -0.11, -0.09, -0.08, -0.05, 0.08, 0.35, 0.56, 0.42, 0.01, -0.2, -0.23, -0.28, -0.27, -0.12]),
    ...eased(519, [0.02, 0.05, 0.03, -0.23, -0.72, -0.85, -0.46, -0.16, -0.12, -0.12, -0.1, -0.09, -0.1, -0.07, 0.1, 0.43, 0.66, 0.49, 0.16, -0.03, -0.08, -0.04]),
    ...eased(935, [0.03, 0.06, 0.04, -0.29, -0.84, -0.83, -0.34, -0.08, -0.03, -0.02, -0.01, -0.02, -0.01, -0.01, -0.02, 0.01, 0.31, 0.69, 0.63, 0.29, 0.11, 0.13, 0.09, -0.05, -0.13, -0.06]),
    /* the small gully of the built line, rolled and not hit */
    ...eased(1223, [0.02, 0.18, 0.43, 0.56, 0.46, 0.13, -0.09, -0.07, -0.04]),
    ...eased(1400, [-0.01, 0, 0.14, 0.44, 0.47, 0.08, -0.05, 0, 0.02, 0.03, 0.02, 0.02, 0.04, 0.08, 0.11, -0.2, -0.59, -0.38, 0.05, 0.14, 0.14, 0.12, 0.09, 0.06, 0.02, 0]),
    /* the leap over the stream: a last board that points down it, a metre of
     * stones in the bed, and a landing cut to the way a bike comes down */
    ...eased(1860, [0, -0.03, -0.08, -0.12, -0.22, -0.23, -0.44, -0.14, 0.16, 0.15, 0.44, 0.74, 0.83, 0.78, 0.56, 0.25, -0.1, -0.66, -1.34, -1.65, -1.47, -1.23, -1.01, -0.75, -0.51, -0.3, -0.15, -0.05, -0.01, 0]),
  ],
  decks: [
    { s0: 0, s1: 3, flat: 0 },
    { s0: 1112, s1: 1118, flat: 0.3 },
    { s0: 1118, s1: 1123, flat: 0.1, open: true },
    { s0: 1123, s1: 1129, flat: 0.1 },
    /* the wall ride: the boards bank up to the wall, whatever the hill does */
    { s0: 1647, s1: 1652, flat: 1.6 },
    { s0: 1654, s1: 1661, flat: -1 },
    { s0: 1661, s1: 1662, flat: -0.4 },
    { s0: 1662, s1: 1663, flat: 0.1 },
    { s0: 1663, s1: 1664, flat: 0.6 },
    { s0: 1711, s1: 1720, flat: 0.35 },
    { s0: 1857, s1: 1866, flat: 0.2 },
    { s0: 1971, s1: 1977, flat: 0.3 },
  ],
  zones: [
    { name: 'Daisy field', s0: 34, s1: 86 },
    { name: 'Pale stones', s0: 284, s1: 322 },
    { name: 'Dark door', s0: 340, s1: 362 },
    { name: 'Needle floor', s0: 621, s1: 700 },
    { name: 'Big tables', s0: 811, s1: 889 },
    { name: 'Plank hop', s0: 1108, s1: 1142 },
    { name: 'Board wall', s0: 1640, s1: 1662 },
    { name: 'Black wood', s0: 1734, s1: 1850 },
    { name: 'Stream leap', s0: 1857, s1: 1890 },
    { name: 'Last ledge', s0: 1970, s1: 2005 },
  ],

  /* old spruce, and green leaves only where a stream or a hedge is */
  woods: (t, roll) => (t.y < 232 && t.h < 18 && roll < 0.55 ? (roll < 0.34 ? 'beech' : 'oak') : (roll < 0.94 ? 'spruce' : 'fir')),
  /* a June evening after a shower: the sun over the pass to the west */
  sky: {
    sun: { color: 0xffe6b8, intensity: 3.6, at: [-56, 40, 14] },
    fill: { at: [44, 34, -30] },
    fog: { color: 0xc2d6ea },
    sky: { top: 0x1f6fd0, mid: 0x80c0f0, haze: 0xf4efdc, cloud: 0xffffff },
    hills: { far: 0xc6cbd8, near: 0x9fb0bc },
    grade: { shadowTint: 0xb0c2ea, lightTint: 0xfffaea, saturation: 1.05, warmth: 0.015 },
  },
  look: {
    grass: [0x629648, 0x84aa54], dry: 0x9cb45a, flower: [0xffffff, 0xf7dc4a], flowers: 1,
    floor: [0x5c4a34, 0x4f7236], moss: 0x7aa24a,
    rock: [0xb4b0ac, 0xd9d4ca], dirt: 0xc3b69c, loose: 0xd9cfba, worn: 0xa08f73, loam: 0x614b37,
    stone: 0xcac5ba, slab: 0xc0bbb0, gravel: 0xd2ccbe,
    leaf: [0x2f6a44, 0x5f9a48, 0x1f4a42],
    line: 560, bare: 640, snow: 1500, stones: 0.4,
    pebbles: [0xc9c4ba, 0xb6b0a8, 0xd8d3c8, 0xa29c96], boulder: 'dhRockWhite',
  },
  houses: { wall: 'dhCedar', base: 'dhPlaster', roof: 'dhTileGrey', shutter: 'dhShutter', pitch: 0.36 },
  house: {
    0: { none: true },
    5: { wall: 'dhMetal', base: 'dhConcrete', flat: 'dhTileGrey', level: true },
    7: { wall: 'dhCedarDark', base: 'dhWallStone', roof: 'dhTileTerra' },
    11: { wall: 'dhMetal', base: 'dhConcrete', level: true },
    12: { wall: 'dhCedar', base: 'dhConcrete', level: true },
    13: { wall: 'dhWhite', base: 'dhConcrete', level: true },
    14: { wall: 'dhMetal', base: 'dhConcrete', flat: 'dhTileGrey', level: true },
    15: { wall: 'dhWhite', base: 'dhConcrete', level: true },
    16: { wall: 'dhCedar', base: 'dhPlaster', level: true },
    17: { wall: 'dhCedar', base: 'dhPlaster', level: true },
    18: { wall: 'dhMetal', base: 'dhConcrete', flat: 'dhTileGrey', level: true },
    20: { none: true },
    21: { none: true },
  },
  stripes: [0x2468c0, 0xf8f5ee],
  cabins: ['dhWhite', 'dhTeal'],
  pads: 'dhTeal',
  stony: 0.7,
  tape: [[342, 362], [521, 539], [938, 956], [1401, 1419], [1866, 1879]],
  vinyl: [
    [8, 30, 1], [862, 886, 0], [1100, 1114, 0], [1130, 1142, 0], [1848, 1860, 1], [2040, 2068, 1], [2084, 2132, 0], [2141, 2150, 0],
  ],
  crowd: [
    [4, 34, 0, 0.35, 1], [60, 110, 0, 0.22, 1], [284, 326, 0, 0.45, 2], [436, 470, 0, 0.3, 1], [600, 622, 0, 0.3, 1],
    [731, 792, 0, 0.45, 2], [811, 890, 0, 0.3, 1], [1100, 1144, 0, 0.55, 2], [1350, 1384, 0, 0.25, 1], [1521, 1546, 0, 0.25, 1],
    [1626, 1643, 1, 0.45, 2], [1665, 1674, 0, 0.4, 1], [1740, 1760, 0, 0.25, 1], [1800, 1826, 0, 0.3, 1], [1872, 1896, 0, 0.5, 2], [1984, 2030, 0, 0.3, 1],
    [2044, 2070, 0, 0.45, 2], [2086, 2140, 0, 0.7, 3],
  ],
  /* the pale blocks the stone field is made of, and those of the gully */
  boulders: [
    [283, 3.4, 0.7, 0.7], [287, -3.5, 0.9, 0.8], [291, 3.7, 1.1, 1.0], [294, -3.9, 0.7, 0.6], [298, 3.6, 0.6, 0.6], [301, -3.7, 1.2, 1.1],
    [305, 4.0, 1.0, 0.9], [308, -3.3, 0.7, 0.7], [312, 3.6, 0.8, 0.8], [315, -3.2, 1.0, 0.9], [319, 3.3, 0.9, 0.8],
    [606, 3.2, 0.9, 0.8], [611, -3.6, 1.0, 0.9], [616, 3.6, 0.8, 0.7],
    [1868, 3.2, 0.9, 1.0], [1869.5, -3.3, 1.1, 1.1], [1871.5, 3.5, 1.2, 1.1], [1873, -3.4, 0.9, 0.9], [1874.5, 3.2, 0.7, 0.7],
  ],
  /* the field of the finish, and the smooth road out of the steep wood */
  yards: [
    [0, 362, -552, 384, -552, 394, -578, 398, -604, 392, -626, 366, -632, 346, -622, 344, -590, 350, -566],
  ],
  roads: [[1, 5.4, 256, -438.4, 264, -439.9, 274, -440.7, 284, -440.2, 294, -437, 303, -433.4, 311, -429.4]],

  bare: TUNNELS.map(([a, b]) => [a + 0.6, b, 5.6]),

  dress(B, K, F) {
    const back = (p) => [-p.way[0], -p.way[1]];

    TUNNELS.forEach(([a, b], nth) => {
      const h = 2.7;
      const thick = 0.4;
      F.tunnel(B, K, a, b, { h, thick, out: 0.45, wing: 2.6, m: 'dhConcreteDark', face: 'dhWallStone', art: ['send', 'hold', 'brakes', 'word'][nth] });
      /* the road over it, level, and what holds it up */
      const n = Math.round((b - a) / 2.5);
      const top = Math.max(K.course.surf(a), K.course.surf(a + 2)) + h + thick + 0.35;
      for (let k = 0; k < n; k += 1) {
        const [s0, s1] = [a + ((b - a) * k) / n, a + ((b - a) * (k + 1)) / n];
        const c = K.at((s0 + s1) / 2, 0);
        const y = Math.max(K.course.surf(s0), K.course.surf(s1)) + h + 0.05;
        B.slab('dhConcrete', c.x, y, c.z, [c.hx, c.hz], s1 - s0 + 0.2, top - y, 8.8, { name: 'tunnel' });
      }
      for (const s of [a, b]) {
        const e = K.at(s, 0);
        const way = [e.hz, -e.hx];
        const u = s === a ? 0.35 : -0.35;
        const at = (v, y) => [e.x + e.hx * u + way[0] * v, top + y, e.z + e.hz * u + way[1] * v];
        for (const v of [-4.2, -1.4, 1.4, 4.2]) {
          const p = at(v, 0);
          B.post('dhTimberDark', p[0], p[2], top - 0.1, top + 0.95, 0.07, { name: 'rail' });
        }
        for (const y of [0.45, 0.88]) {
          B.bar('dhTimber', at(-4.4, y), at(4.4, y), 0.055, { name: 'rail' });
        }
      }
      for (let s = a - 1; s <= b + 1; s += 2) {
        const p = K.at(s, 0);
        B.clearing(p.x, p.z, 4.6);
      }
    });

    /* THE WALL OF BOARDS, on the outside of the turn: it leans away as it
     * goes up, and stands on posts with a strut to each. */
    const wall = (s0, s1, side) => {
      const n = Math.round((s1 - s0) / 1.2);
      const rows = 9;
      const tall = [];
      for (let k = 0; k <= n; k += 1) {
        const s = s0 + ((s1 - s0) * k) / n;
        const t = k / n;
        const high = 0.7 + 2.3 * Math.min(1, t * 3.2, (1 - t) * 3.2);
        const foot = F.beside(K, s, side, 0.5);
        const y = Math.max(foot.y, K.course.surf(s) + K.course.riseAt(s, side * K.course.halfAt(s))) - 0.15;
        const P = (u) => {
          const up = u * high;
          const p = K.at(s, side * (K.course.halfAt(s) + 0.5 + 0.13 * up * up));
          return [p.x, y + up, p.z];
        };
        tall.push({ s, P, y, high });
      }
      for (let k = 0; k < n; k += 1) {
        const [a, b] = [tall[k], tall[k + 1]];
        for (let r = 0; r < rows; r += 1) {
          const [u0, u1] = [(r + 0.05) / rows, (r + 0.97) / rows];
          const [p, q, e, f] = [a.P(u0), b.P(u0), b.P(u1), a.P(u1)];
          const m = K.R.pick(['dhTimber', 'dhTimber', 'dhTimber', 'dhCedar', 'dhTimberDark']);
          B.raw(m, [...p, ...q, ...e, ...p, ...e, ...f, ...q, ...p, ...e, ...e, ...p, ...f]);
        }
        for (let r = 0; r < 4; r += 1) {
          const [p, q] = [a.P((r + 0.5) / 4), b.P((r + 0.5) / 4)];
          const l = Math.sqrt((q[0] - p[0]) * (q[0] - p[0]) + (q[2] - p[2]) * (q[2] - p[2])) || 1;
          B.slab(null, (p[0] + q[0]) / 2, a.P(r / 4)[1] - (r ? 0 : 0.4), (p[2] + q[2]) / 2, [(q[0] - p[0]) / l, (q[2] - p[2]) / l], l, a.high / 4 + (r ? 0 : 0.4), 0.16, { name: 'wall ride' });
        }
        B.bar('dhTimberDark', a.P(1), b.P(1), 0.07, { name: 'wall ride' });
      }
      for (let k = 0; k <= n; k += 2) {
        const q = tall[k];
        const top = q.P(0.96);
        const p = K.at(q.s, side * (K.course.halfAt(q.s) + 0.72 + 0.13 * q.high * q.high));
        B.post('dhTimberDark', p.x, p.z, K.ground.land(p.x, p.z) - 0.6, top[1], 0.09, { name: 'wall ride' });
        const e = K.at(q.s, side * (K.course.halfAt(q.s) + 2.2 + 0.13 * q.high * q.high));
        B.bar('dhTimberDark', [e.x, K.ground.land(e.x, e.z) - 0.3, e.z], [p.x, q.y + q.high * 0.66, p.z], 0.07, { name: 'wall ride' });
        B.clearing(p.x, p.z, 2);
      }
    };
    wall(1642, 1661, -1);

    /* the frame under the take off over the stream */
    for (const s of [1859, 1862, 1865.4]) {
      for (const d of [-1.7, 0, 1.7]) {
        const p = K.at(s, d);
        const y = K.course.surf(s) - 0.12;
        const g = K.ground.land(p.x, p.z);
        if (y - g > 0.3) {
          B.post('dhTimberDark', p.x, p.z, g - 0.4, y, 0.11, { name: 'take off' });
        }
      }
    }

    /* the stumps of the old wood, the winners' names on them */
    for (const [s, side, out] of [[733, 1, 0.9], [736, -1, 1.1], [740, 1, 1.4], [744, -1, 0.9], [748, 1, 1.0], [752, -1, 1.3], [756, 1, 0.9], [761, -1, 1.0], [765, 1, 1.2]]) {
      const p = F.beside(K, s, side, out);
      B.cap('dhBark', [p.x, p.y - 0.3, p.z], [p.x, p.y + 0.62, p.z], 0.34, { name: 'stump', seg: 9, rTop: 0.3 });
      B.cyl('dhTimber', [p.x, p.y + 0.6, p.z], [p.x, p.y + 0.66, p.z], 0.3, 9);
      B.slab('dhSignWhite', p.x - p.way[0] * 0.34, p.y + 0.22, p.z - p.way[1] * 0.34, [p.way[1], -p.way[0]], 0.42, 0.26, 0.05, { solid: false });
      B.clearing(p.x, p.z, 0.8);
    }

    /* the slat fences under the side slope, where a slide would go on down */
    F.fence(B, K, 1696, 1710, -1, 0.7, { rails: 4, h: 1.25, m: 'dhOrange' });
    F.fence(B, K, 1721, 1744, -1, 0.7, { rails: 4, h: 1.25, m: 'dhOrange' });
    F.fence(B, K, 1951, 1970, 1, 0.8, { rails: 4, h: 1.25, m: 'dhOrange' });

    /* another trail goes over this one before the finish */
    F.over(B, K, 2077, { h: 4, w: 2.2, len: 13 });

    /* THE COWS of the alp, on the grass over the first bends */
    const cow = (x, z, way, m) => {
      const y = K.ground.land(x, z);
      const at = (u, v, h) => [x + way[0] * u + way[1] * v, y + h, z + way[1] * u - way[0] * v];
      B.cap(m, at(-0.6, 0, 1.02), at(0.55, 0, 1.06), 0.38, { name: 'cow', seg: 9 });
      for (const [u, v] of [[-0.62, 0.2], [-0.62, -0.2], [0.56, 0.2], [0.56, -0.2]]) {
        const p = at(u, v, 0);
        B.post(m, p[0], p[2], y - 0.25, y + 0.9, 0.09, { name: 'cow' });
      }
      B.cap(m, at(0.72, 0, 1.2), at(1.2, 0, 1.28), 0.2, { name: 'cow', seg: 8 });
      B.dress(() => {
        B.cyl('dhPlasterPink', at(1.24, 0, 1.25), at(1.42, 0, 1.2), 0.15, 8);
        B.cyl('dhWhite', at(0.98, 0.16, 1.42), at(1.0, 0.36, 1.62), 0.035, 5);
        B.cyl('dhWhite', at(0.98, -0.16, 1.42), at(1.0, -0.36, 1.62), 0.035, 5);
        B.cyl('dhYellow', at(0.8, 0, 0.86), at(0.8, 0, 0.7), 0.11, 7);
        B.cyl('dhIron', at(-0.98, 0.02, 1.15), at(-1.08, 0.02, 0.45), 0.03, 4);
      });
      B.clearing(x, z, 1.5);
    };
    for (const [s, d, u, v, m] of [[172, -17, 0.8, 0.6, 'dhCedar'], [184, -20, -0.6, 0.8, 'dhPlaster'], [196, -15, 0.28, -0.96, 'dhCedarDark'], [214, -19, -0.96, -0.28, 'dhCedar'], [236, -16, 0.6, -0.8, 'dhCedar'], [66, -16, 0.96, 0.28, 'dhCedarDark'], [54, -21, -0.8, 0.6, 'dhCedar']]) {
      const p = K.at(s, d);
      cow(p.x, p.z, [u, v], m);
    }

    /* the snow guns of the winter, put by at the side of the built line */
    for (const [s, d] of [[838, 9], [1000, -11], [1186, 9], [1290, 11]]) {
      const p = K.at(s, d);
      const y = K.ground.land(p.x, p.z);
      const w = [p.hx, p.hz];
      B.post('dhMetal', p.x, p.z, y - 0.4, y + 2.6, 0.1, { name: 'snow gun' });
      B.cap('dhYellow', [p.x - w[0] * 0.5, y + 2.75, p.z - w[1] * 0.5], [p.x + w[0] * 0.5, y + 3.05, p.z + w[1] * 0.5], 0.46, { name: 'snow gun', seg: 12 });
      B.dress(() => B.cyl('dhIron', [p.x + w[0] * 0.8, y + 3.12, p.z + w[1] * 0.8], [p.x + w[0] * 1.0, y + 3.2, p.z + w[1] * 1.0], 0.4, 12));
      B.clearing(p.x, p.z, 1.6);
    }

    /* the steep ramps of the other line, in the clay beside the last chute */
    for (const [x, z, h] of [[371, -437, 2.6], [376, -431, 1.6]]) {
      const y = K.ground.land(x, z);
      B.slab('dhTimber', x, y + h - 0.16, z, [0.6, -0.8], 4.2, 0.16, 2, { name: 'drop ramp' });
      for (const [u, v] of [[1.9, 0.85], [1.9, -0.85], [-1.9, 0.85], [-1.9, -0.85]]) {
        const [px, pz] = [x + 0.6 * u - 0.8 * v, z - 0.8 * u - 0.6 * v];
        B.post('dhTimberDark', px, pz, K.ground.land(px, pz) - 0.6, y + h - 0.1, 0.1, { name: 'drop ramp' });
      }
      B.clearing(x, z, 3);
    }

    /* THE FINISH: stands either side of the last table, tents, a screen */
    const s1 = F.beside(K, 2120, -1, 4);
    F.stand(B, K, s1.x, s1.z, s1.way, 16, 5, 0.8);
    const s2 = F.beside(K, 2146, 1, 5);
    F.stand(B, K, s2.x, s2.z, back(s2), 9, 4, 0.8);
    for (const [s, side, out, m] of [[2098, 1, 6, 'dhTent'], [2102.5, 1, 6.2, 'dhTeal'], [2107, 1, 6.4, 'dhTent'], [2136, -1, 7, 'dhYellow'], [2141, -1, 7, 'dhTent']]) {
      const t = F.beside(K, s, side, out);
      F.tent(B, K, t.x, t.z, t.way, 3, 3, m, m === 'dhTent' ? 'dhTeal' : 'dhWhite');
    }
    const big = F.beside(K, 2112, 1, 13);
    F.screen(B, K, big.x, big.z, back(big), 8);

    /* the cameras */
    for (const [s, side, out, h] of [[78, 1, 3, 3.4], [884, 1, 3.6, 4], [1138, -1, 3.6, 4], [1884, -1, 3.4, 4.4], [1998, 1, 3.2, 4], [2126, 1, 3.4, 4]]) {
      const q = F.beside(K, s, side, out);
      F.mast(B, K, q.x, q.z, side > 0 ? q.way : back(q), h);
    }
    for (const [s, side, out] of [[106, 1, 2.4], [474, 1, 2.4], [984, 1, 3], [1500, 1, 2.6], [2040, -1, 2.6]]) {
      F.board(B, K, s, side, out, 'word', 4);
    }
    /* the farm road's fence, over the first tunnel's bank */
    F.fence(B, K, 368, 392, -1, 1.2, { rails: 2 });
  },
};
