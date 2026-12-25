/*
 * dhstein.js: STEINBOCK, what a person has to say about the track that
 * dhstein.data.js measures and dhstein.place.js furnishes: what each stretch
 * of it is made of, what was built on it after the survey, who stands where.
 *
 * A Swiss one: off a shoulder of high pasture under a gondola, over stones
 * and round four hairpins, up on to a timber deck, into tall spruce, down the
 * wide built line to its big jump, and by a second set of hairpins and a
 * road gap to two bridges and a last drop in front of the valley station.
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

import data from './dhstein.data.js';
import place from './dhstein.place.js';
import flights from './dhstein.run.js';

export const SPEC = {
  id: 'dhstein',
  name: 'Steinbock',
  doc: 'trk-0bb8a6a0',
  card: { eye: [470, 398, -90], at: [420, 330, -140] },
  data,
  place,
  flights,
  seed: 31,
  finish: 1704,

  ground: [
    { s0: -1, s1: 10, kind: 'wood', rough: 0.05 },
    { s0: 10, s1: 44, kind: 'grass', rough: 0.25 },
    { s0: 44, s1: 76, kind: 'rock', hold: 0.92, rough: 0.95 },
    { s0: 76, s1: 113, kind: 'grass', rough: 0.3 },
    { s0: 125, s1: 134, kind: 'hard', rough: 0.15 },
    { s0: 134, s1: 178, kind: 'rock', hold: 0.88, rough: 0.8 },
    { s0: 178, s1: 452, kind: 'dirt', rough: 0.35 },
    { s0: 455, s1: 468, kind: 'wood', rough: 0.05 },
    { s0: 495, s1: 571, kind: 'loam', hold: 0.93, rough: 0.8 },
    { s0: 571, s1: 687, kind: 'hard', rough: 0.15 },
    { s0: 687, s1: 697, kind: 'wood', rough: 0.05 },
    { s0: 697, s1: 800, kind: 'hard', rough: 0.2 },
    { s0: 800, s1: 872, kind: 'loam', rough: 0.55 },
    { s0: 921, s1: 926, kind: 'hard', rough: 0.15 },
    { s0: 926, s1: 1040, kind: 'dirt', rough: 0.4 },
    { s0: 1040, s1: 1112, kind: 'loam', hold: 0.93, rough: 0.75 },
    { s0: 1112, s1: 1120, kind: 'wood', rough: 0.05 },
    { s0: 1241, s1: 1290, kind: 'dirt', rough: 0.5 },
    { s0: 1296, s1: 1340, kind: 'loam', rough: 0.7 },
    { s0: 1441, s1: 1454, kind: 'hard', rough: 0.08 },
    { s0: 1454, s1: 1468, kind: 'wood', rough: 0.06 },
    { s0: 1486, s1: 1534, kind: 'grass', rough: 0.25 },
    { s0: 1597, s1: 1642, kind: 'wood', rough: 0.06 },
    { s0: 1685, s1: 1691, kind: 'wood', rough: 0.05 },
    { s0: 1700, s1: 1740, kind: 'hard', rough: 0.1 },
  ],
  /* the ramp of the road gap went up after the survey: eight metres of
   * timber, and three metres down to the far bank */
  gaps: [{ s0: 1120, s1: 1126.6, lip: 1.2, ramp: 8, deep: 3, name: 'Road gap' }],
  decks: [
    { s0: 0, s1: 8, flat: 0 },
    { s0: 455, s1: 468, flat: 0.2 },
    { s0: 687, s1: 697, flat: 0.1 },
    { s0: 1112, s1: 1120.5, flat: 0 },
    { s0: 1454, s1: 1468, flat: 0, open: true, rail: true },
    { s0: 1601, s1: 1625, flat: 0, open: true, rail: true },
    { s0: 1625, s1: 1642, flat: 1 },
    { s0: 1685, s1: 1691, flat: 0 },
  ],
  zones: [
    { name: 'Stone field', s0: 44, s1: 76 },
    { name: 'Four corners', s0: 208, s1: 312 },
    { name: 'Step up', s0: 448, s1: 476 },
    { name: 'Root wood', s0: 495, s1: 571 },
    { name: 'Big table', s0: 676, s1: 712 },
    { name: 'Tunnel', s0: 800, s1: 872 },
    { name: 'Road gap', s0: 1112, s1: 1140 },
    { name: 'The edge', s0: 1340, s1: 1386 },
    { name: 'High bridge', s0: 1601, s1: 1625 },
    { name: 'Last drop', s0: 1684, s1: 1700 },
  ],

  woods: (t, roll) => (t.y > 330 && roll < 0.2 ? 'larch' : (t.h < 7 && roll < 0.2 ? 'birch' : (roll < 0.9 ? 'spruce' : 'fir'))),
  /* the afternoon of a September final: the sun over the valley */
  sky: { sun: { at: [-34, 48, 50] }, fill: { at: [40, 34, -44] } },
  /* the shared soil, said here because the dust off the wheels reads it too */
  look: { line: 640, bare: 1000, snow: 1300, dirt: 0xb08a5e, loose: 0xc9a678 },
  houses: { wall: 'dhCedar', base: 'dhPlaster', roof: 'dhTileGrey' },
  vinyl: [[14, 34, -1], [448, 474, 0], [672, 700, 0], [1106, 1119, 0], [1626, 1644, -1], [1646, 1684, 0], [1694, 1728, 0]],
  crowd: [
    [2, 36, 0, 0.35, 1], [44, 80, 0, 0.45, 2], [110, 128, 0, 0.4, 1], [205, 315, 0, 0.16, 1], [440, 490, 0, 0.5, 2],
    [560, 600, 0, 0.3, 1], [670, 716, 0, 0.6, 2], [870, 930, 0, 0.3, 1], [1100, 1145, 0, 0.6, 2], [1330, 1392, 0, 0.35, 1],
    [1430, 1475, 0, 0.45, 1], [1540, 1600, 0, 0.4, 2], [1644, 1684, 0, 0.8, 3], [1690, 1730, 0, 0.9, 4],
  ],
  /* the gravel in front of the valley station, where it all ends */
  yards: [
    [0, -570, 158, -578, 150, -590, 146, -604, 148, -612, 160, -610, 176, -600, 184, -586, 178, -572, 170],
  ],

  dress(B, K, F) {
    /* the finish: a stand on the right, tents on the car park, a screen */
    const back = (p) => [-p.way[0], -p.way[1]];
    const seat = F.beside(K, 1700, -1, 3.4);
    F.stand(B, K, seat.x, seat.z, seat.way, 14, 5, 0.85);
    for (const [s, out, m] of [[1692, 5.5, 'dhTent'], [1696, 5.8, 'dhNavy'], [1700.5, 6, 'dhTent'], [1705, 6, 'dhRed'], [1709, 5.6, 'dhTent']]) {
      const t = F.beside(K, s, 1, out);
      F.tent(B, K, t.x, t.z, t.way, 3, 3, m, m === 'dhTent' ? 'dhNavy' : 'dhWhite');
    }
    const big = F.beside(K, 1684, -1, 9);
    F.screen(B, K, big.x, big.z, big.way, 7);
    /* the cameras: at the last drop, the road gap, the table, the step up */
    for (const [s, side, out, h] of [[1674, 1, 3.6, 3.2], [1131, 1, 3.4, 4], [702, 1, 3.2, 4.2], [474, 1, 3.4, 4], [62, -1, 3.2, 3.4]]) {
      const q = F.beside(K, s, side, out);
      F.mast(B, K, q.x, q.z, side > 0 ? q.way : back(q), h);
    }
    /* white stones set round the inside of the berm */
    for (let s = 1386; s < 1409; s += 2.1) {
      const q = F.beside(K, s, 1, 0.75 + K.R.range(0, 0.25));
      B.slab('dhRockWhite', q.x, q.y - 0.35, q.z, q.way, K.R.range(1.1, 1.6), K.R.range(0.8, 1.05), K.R.range(0.65, 0.85), { name: 'stone block' });
    }
    /* boards at the turns, and the nets under the edge and the bridges */
    for (const [s, side, out] of [[118, 1, 2.4], [250, -1, 2.6], [664, -1, 2.2], [905, 1, 2.4], [1425, 1, 2.6], [1584, -1, 2.4]]) {
      F.board(B, K, s, side, out, 'word', 4);
    }
    /* a stag, that goes over the whole track now and then */
    B.stag();

    F.fence(B, K, 1344, 1384, -1, 0.7, { net: true, h: 1.3, rails: 1 });
    F.fence(B, K, 1470, 1486, 1, 0.8, { net: true, h: 1.3, rails: 1 });
  },
};
