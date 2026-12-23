/*
 * spots.js: the eight big wave spots beside Ryujin Point, as numbers. Each is
 * a real one, copied: where its reef lies, which way it faces, which way it
 * breaks, how long the ride is and what the wave does on the way, laid out
 * from open maps and surveys (./real/, scripts/surf-spots.py). The names are
 * ours. Pure, as ./wave.js is, so that the checks and the page have the one.
 *
 * WHAT MAKES ONE WAVE RIDE UNLIKE ANOTHER is in four places:
 *   sizes   how tall, how fast it comes and how fast it breaks
 *   mould   the shape of its slice: how deep the trough in front of it, how
 *           far the wall leans, how thick the lip and how far it is thrown,
 *           and how suddenly it all stands up
 *   set     where along the ride it barrels, stalls and races
 *   bow, step   how far the reef bends it, and the stair in its face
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

import { CRUMBLE, PITCH } from './wave.js';

const smooth = (v, a, b) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/*
 * A SLICE'S HANDLES, MOULDED. Everything is in wave heights and 0 leaves it
 * as Ryujin Point has it:
 *   sudden   how much of its height it is still short of on the shoulder: a
 *            slab stands up all at once
 *   dip      how much deeper the trough in front is, below the still sea
 *   reach    how much further out the foot is and the lip is thrown
 *   lean     how far the wall goes in under the lip
 *   lip      how much thicker the lip is
 *   steep    how much of the slope is taken out of the shoulder's face
 *   back     how much longer the back of it is
 */
export function mould(keys, {
  sudden = 0, dip = 0, reach = 0, lean = 0, lip = 0, steep = 0, back = 0,
}) {
  return keys.map(([ph, h, t, w, wa, a, aa, p, pa, k, b]) => {
    /* it comes on as the wave stands up and is gone once it is white water */
    const on = smooth(ph, -4.5, -0.6) * (1 - smooth(ph, 2, 3.4));
    const air = smooth(ph, -0.4, 1) * (1 - smooth(ph, 2, 3.4));
    const up = 1 - sudden * (1 - smooth(ph, -7, -0.9));
    const wall = steep * smooth(ph, -9, -5) * (1 - smooth(ph, -1.4, -0.2));
    return [
      ph,
      h * up,
      [t[0] + reach * on - wall, t[1] - dip * on],
      [w[0] - lean * on - wall * 0.7, w[1] * up - dip * 0.3 * on],
      wa - wall * 24,
      [a[0] - lean * 0.6 * on, a[1] * up - lip * on],
      aa,
      [p[0] + reach * air, p[1] * up - dip * 0.6 * smooth(ph, 0.7, 1) * air],
      pa,
      [k[0], k[1] * up],
      b * (1 + back),
    ];
  });
}

/* The lines of a set, written as parts of the ride (0 its start, 1 its end)
 * and laid along it. */
function lines(zIn, zOut, waves) {
  return waves.map(([name, line]) => ({ name, line: line.map(([u, ...q]) => [zIn + (zOut - zIn) * u, ...q]) }));
}

const size = (clean, heavy, giant) => Object.fromEntries([['clean', 'Clean', clean], ['heavy', 'Heavy', heavy], ['giant', 'Giant', giant]]
  .map(([id, name, [h, speed, peel]]) => [id, { id, name, h, speed, peel }]));

/*
 * MOTU MANA. A swell out of the deep south meets a coral reef that comes up
 * from the abyss like a wall. It does not so much break as fold: the trough
 * goes down below the sea, the lip is as thick as a car is tall, and the
 * whole ride is one barrel, over in a quarter of a minute, that spits into
 * the deep pass beside it. A left. In late and nobody gets out.
 */
const MOTU = {
  id: 'surfmotu',
  name: 'Motu Mana',
  dir: -1,
  sizes: size([5, 10, 9.3], [7, 11, 10], [9, 12.2, 10.8]),
  period: 15,
  zIn: -104,
  zOut: 100,
  last: 62,
  towIn: 24,
  xIn: -112,
  xDie: 128,
  xEnd: 330,
  bow: [17, 24],
  mould: {
    sudden: 0.3, dip: 0.17, reach: 0.12, lean: 0.12, lip: 0.075, back: 0.35,
  },
  waves: [
    ['The opener', [[0, 0.95, 0.88, 0.7], [0.3, 1, 0.92, 0.95], [0.75, 0.95, 0.9, 0.85], [1, 1.1, 0.5, 0.2]]],
    ['The blue room', [[0, 0.98, 1, 0.85], [0.25, 1.03, 1, 1], [0.8, 1, 0.98, 1], [1, 1.1, 0.5, 0.2]]],
    ['The west bowl', [[0, 0.96, 0.95, 0.6], [0.35, 0.95, 1, 0.8], [0.6, 1.1, 1.08, 1], [0.86, 1.06, 1, 1], [1, 1.1, 0.5, 0.2]]],
    ['The big one', [[0, 1, 1.12, 0.9], [0.4, 1.04, 1.18, 1], [0.8, 1, 1.05, 0.95], [1, 1.1, 0.5, 0.2]]],
    ['The racer', [[0, 1.02, 0.92, 0.8], [0.3, 1.12, 0.95, 1], [0.7, 1.08, 0.95, 0.95], [1, 1.1, 0.5, 0.2]]],
    ['The heavy water', [[0, 0.98, 1.08, 1], [0.5, 1, 1.12, 1], [0.85, 0.96, 1, 1], [1, 1.1, 0.5, 0.2]]],
  ],
};

/*
 * FORTE GRANDE. A canyon in the sea floor points at the beach like a gun
 * barrel and stacks one swell on another, and what comes in is the tallest
 * wave there is: a mountain with a long face, that crumbles from the top more
 * than it throws. A right, off a peak out in front of the beach, that runs
 * down to the rocks under the fort. What gets you is the white water, which
 * is as tall as a house and never tires.
 */
const FORTE = {
  id: 'surfforte',
  name: 'Forte Grande',
  dir: 1,
  sizes: size([15, 18, 14], [22, 20.5, 15.5], [29, 23.5, 17]),
  period: 17,
  zIn: -200,
  zOut: 200,
  last: 130,
  xIn: -270,
  xDie: 300,
  xEnd: 480,
  bow: [13, 60],
  mould: {
    sudden: -0.12, reach: 0.22, steep: -0.16, lean: -0.05, back: 0.1,
  },
  waves: [
    ['The opener', [[0, 0.94, 0.9, 0.15], [0.4, 0.95, 0.95, 0.05], [0.7, 1, 0.9, 0.3], [1, 1.1, 0.55, 0.1]]],
    ['The mountain', [[0, 0.95, 1, 0.2], [0.3, 1, 1.04, 0.1], [0.7, 0.98, 1, 0.12], [1, 1.1, 0.55, 0.1]]],
    ['The double up', [[0, 0.92, 0.95, 0.1], [0.35, 1.02, 1.1, 0.5], [0.55, 1.08, 1.05, 0.7], [0.75, 0.94, 0.95, 0.1], [1, 1.1, 0.55, 0.1]]],
    ['The big one', [[0, 0.98, 1.14, 0.3], [0.35, 1.02, 1.2, 0.2], [0.7, 1, 1.08, 0.2], [1, 1.1, 0.55, 0.1]]],
    ['The racer', [[0, 1, 0.94, 0.1], [0.3, 1.12, 1, 0.35], [0.65, 1.08, 0.98, 0.2], [1, 1.1, 0.55, 0.1]]],
    ['The avalanche', [[0, 1, 1.08, 0.5], [0.25, 1.05, 1.12, 0.1], [0.6, 1.04, 1.1, 0.5], [0.8, 0.96, 0.95, 0.1], [1, 1.1, 0.55, 0.1]]],
  ],
};

/*
 * NIHO NUI. A ridge of old lava runs out under the sea from the foot of the
 * cliffs, and a winter swell with nothing in its way for three thousand
 * kilometres trips over the end of it. A right, fast and tall, blown up the
 * face by the trade wind: in early, a long steep wall, and then the bowl on
 * the inside, where it goes square.
 */
const NIHO = {
  id: 'surfniho',
  name: 'Niho Nui',
  dir: 1,
  sizes: size([12, 15, 12.6], [17, 17.2, 14.2], [22, 19.4, 15.6]),
  period: 16,
  zIn: -172,
  zOut: 172,
  last: 104,
  xIn: -210,
  xDie: 250,
  xEnd: 400,
  bow: [9, 10],
  mould: {
    steep: 0.1, reach: 0.06, lean: 0.04, lip: 0.02,
  },
  waves: [
    ['The opener', [[0, 0.94, 0.9, 0.3], [0.45, 0.98, 0.95, 0.15], [0.66, 1.06, 0.95, 0.9], [0.86, 0.96, 0.85, 0.4], [1, 1.1, 0.55, 0.1]]],
    ['The west bowl', [[0, 0.95, 1, 0.4], [0.4, 0.98, 1, 0.2], [0.58, 1.1, 1.08, 1], [0.84, 1.04, 1, 0.95], [1, 1.1, 0.55, 0.1]]],
    ['The jaw', [[0, 1, 1, 0.9], [0.24, 1.04, 1.02, 0.6], [0.5, 1, 1, 0.3], [0.68, 1.1, 1.02, 1], [0.88, 0.98, 0.9, 0.5], [1, 1.1, 0.55, 0.1]]],
    ['The big one', [[0, 0.98, 1.12, 0.5], [0.4, 1.02, 1.18, 0.4], [0.62, 1.08, 1.12, 0.95], [0.86, 0.98, 0.95, 0.5], [1, 1.1, 0.55, 0.1]]],
    ['The racer', [[0, 1.06, 0.95, 0.4], [0.3, 1.16, 1, 0.5], [0.6, 1.12, 1, 0.8], [0.86, 1, 0.9, 0.3], [1, 1.1, 0.55, 0.1]]],
    ['The trade wind', [[0, 0.95, 1.06, 0.7], [0.3, 0.92, 1.02, 0.1], [0.55, 1.08, 1.06, 0.95], [0.8, 1, 0.95, 0.8], [1, 1.1, 0.55, 0.1]]],
  ],
};

/*
 * FOGHORN LEDGE. Cold water, a ledge a long way off a grey headland and a
 * deep hole beside it. The wave comes out of deep water on to the ledge and
 * all but falls over at the start: make the drop and there is a long slow
 * wall to breathe on, a second bowl, and then the rocks. A right.
 */
const FOG = {
  id: 'surffog',
  name: 'Foghorn Ledge',
  dir: 1,
  sizes: size([10, 14, 11], [15, 16.2, 12.2], [20, 18.4, 13.4]),
  period: 16,
  zIn: -180,
  zOut: 180,
  last: 108,
  xIn: -240,
  xDie: 260,
  xEnd: 420,
  bow: [8, 40],
  mould: {
    sudden: 0.16, dip: 0.05, lip: 0.04, lean: 0.03,
  },
  waves: [
    ['The opener', [[0, 1, 0.92, 0.9], [0.2, 0.92, 0.92, 0.1], [0.5, 0.86, 0.9, 0.05], [0.72, 1.02, 0.92, 0.7], [0.88, 0.94, 0.8, 0.2], [1, 1.1, 0.55, 0.1]]],
    ['The ledge', [[0, 1.04, 1.06, 1], [0.24, 0.94, 1, 0.3], [0.5, 0.86, 0.95, 0.05], [0.74, 1.06, 1, 0.9], [0.9, 0.96, 0.85, 0.3], [1, 1.1, 0.55, 0.1]]],
    ['The long grey', [[0, 0.98, 1, 0.8], [0.2, 0.9, 1, 0.05], [0.6, 0.88, 1, 0.1], [0.8, 1, 0.92, 0.6], [1, 1.1, 0.55, 0.1]]],
    ['The big one', [[0, 1.04, 1.16, 1], [0.26, 0.96, 1.16, 0.2], [0.55, 0.92, 1.1, 0.1], [0.74, 1.04, 1.06, 0.9], [0.9, 0.96, 0.9, 0.4], [1, 1.1, 0.55, 0.1]]],
    ['The second bowl', [[0, 1, 0.98, 0.8], [0.2, 0.92, 0.95, 0.1], [0.44, 0.94, 0.98, 0.2], [0.6, 1.1, 1.06, 1], [0.84, 1.02, 0.95, 0.9], [1, 1.1, 0.55, 0.1]]],
    ['The foghorn', [[0, 1.06, 1.1, 1], [0.3, 1, 1.08, 0.7], [0.5, 0.86, 1, 0.05], [0.72, 1.08, 1.04, 1], [0.9, 0.96, 0.9, 0.3], [1, 1.1, 0.55, 0.1]]],
  ],
};

/*
 * DEVIL'S STAIR. Black boulders at the foot of a black cliff at the bottom of
 * the world. The rock under the wave is a flight of steps, and so is the
 * wave: halfway down the face the water drops away and does it again, and
 * then it throws. A right. Take the step in the air and land in the barrel,
 * or do not land.
 */
const STAIR = {
  id: 'surfstair',
  name: 'Devil\u2019s Stair',
  dir: 1,
  sizes: size([6, 11, 9.6], [9, 12.7, 10.7], [12, 14.4, 11.7]),
  period: 15,
  zIn: -120,
  zOut: 120,
  last: 76,
  towIn: 28,
  xIn: -142,
  xDie: 150,
  xEnd: 270,
  bow: [13, 10],
  mould: {
    sudden: 0.24, dip: 0.12, reach: 0.06, lean: 0.07, lip: 0.055, back: 0.15,
  },
  step: {
    out: 0.16, deep: 0.13, at: 0.5, gap: -0.26, n: 2, fall: 0.05, from: -4.2, to: 0.9,
  },
  waves: [
    ['The opener', [[0, 0.95, 0.9, 0.5], [0.35, 0.98, 0.92, 0.7], [0.7, 0.98, 0.9, 0.8], [0.88, 0.94, 0.75, 0.2], [1, 1.1, 0.5, 0.1]]],
    ['The first step', [[0, 0.98, 1, 0.8], [0.4, 1.04, 1, 1], [0.75, 0.98, 0.95, 0.8], [1, 1.1, 0.5, 0.1]]],
    ['The trapdoor', [[0, 0.94, 1, 0.3], [0.3, 1.06, 1.06, 1], [0.6, 1.06, 1.04, 1], [0.84, 0.94, 0.9, 0.3], [1, 1.1, 0.5, 0.1]]],
    ['The big one', [[0, 1, 1.14, 0.9], [0.45, 1.05, 1.18, 1], [0.8, 0.98, 1, 0.7], [1, 1.1, 0.5, 0.1]]],
    ['The racer', [[0, 1.04, 0.94, 0.7], [0.35, 1.14, 0.98, 0.95], [0.72, 1.08, 0.95, 0.6], [1, 1.1, 0.5, 0.1]]],
    ['The cellar', [[0, 0.98, 1.08, 1], [0.35, 1, 1.1, 0.95], [0.65, 1.06, 1.08, 1], [0.88, 0.96, 0.85, 0.4], [1, 1.1, 0.5, 0.1]]],
  ],
};

/*
 * HUNDRED MILE BANK. The top of a drowned mountain, a day's run from any
 * shore, with a rock two metres under the surface. There is nothing to stand
 * on and nothing to look at but the sea. A right that goes on longer than any
 * other, clean and open, with nobody to hear you if it goes wrong.
 */
const BANK = {
  id: 'surfbank',
  name: 'Hundred Mile Bank',
  dir: 1,
  sizes: size([14, 17, 14.8], [19, 19, 16.4], [25, 21.4, 18]),
  period: 18,
  zIn: -300,
  zOut: 300,
  last: 210,
  xIn: -350,
  xDie: 420,
  xEnd: 700,
  bow: [6, 60],
  mould: { reach: 0.08, steep: 0.05, back: 0.15 },
  waves: [
    ['The opener', [[0, 0.95, 0.92, 0.4], [0.3, 0.95, 0.94, 0.1], [0.55, 1, 0.92, 0.7], [0.75, 0.94, 0.9, 0.1], [1, 1.1, 0.55, 0.1]]],
    ['The long haul', [[0, 0.94, 1, 0.3], [0.4, 0.92, 1, 0.1], [0.6, 1.02, 1, 0.6], [0.8, 0.94, 0.95, 0.15], [1, 1.1, 0.55, 0.1]]],
    ['The barrel', [[0, 0.98, 1, 0.8], [0.18, 1.02, 1, 0.95], [0.4, 0.94, 0.98, 0.2], [0.58, 1.06, 1.02, 1], [0.8, 0.96, 0.95, 0.4], [1, 1.1, 0.55, 0.1]]],
    ['The big one', [[0, 0.98, 1.14, 0.5], [0.4, 1, 1.18, 0.3], [0.65, 1.02, 1.12, 0.8], [0.84, 0.96, 0.95, 0.3], [1, 1.1, 0.55, 0.1]]],
    ['The racer', [[0, 1.02, 0.95, 0.2], [0.25, 1.14, 0.98, 0.5], [0.6, 1.1, 1, 0.4], [0.82, 1, 0.92, 0.6], [1, 1.1, 0.55, 0.1]]],
    ['The open sea', [[0, 1, 1.08, 0.9], [0.22, 0.94, 1.05, 0.1], [0.46, 1.04, 1.08, 0.9], [0.7, 0.98, 1.04, 0.2], [0.84, 1.02, 0.98, 0.8], [1, 1.1, 0.55, 0.1]]],
  ],
};

/*
 * CANNON REEF. The most famous barrel in the world, a stone's throw off a
 * beach full of people. A left: small beside the rest and quicker than any
 * of them, square, dry on the inside, and gone almost as soon as it starts.
 */
const CANNON = {
  id: 'surfcannon',
  name: 'Cannon Reef',
  dir: -1,
  sizes: size([4.4, 9.6, 8.8], [6.2, 10.6, 9.6], [8.4, 11.9, 10.5]),
  period: 14,
  zIn: -86,
  zOut: 86,
  last: 52,
  towIn: 20,
  xIn: -92,
  xDie: 96,
  xEnd: 175,
  bow: [15, 14],
  mould: {
    sudden: 0.2, dip: 0.07, reach: 0.16, lean: 0.06, lip: 0.01, back: 0.1,
  },
  waves: [
    ['The opener', [[0, 0.95, 0.9, 0.6], [0.4, 0.98, 0.94, 0.95], [0.75, 0.94, 0.85, 0.5], [1, 1.1, 0.5, 0.1]]],
    ['The first reef', [[0, 1, 1, 0.9], [0.3, 1.05, 1, 1], [0.7, 1, 0.96, 0.95], [1, 1.1, 0.5, 0.1]]],
    ['Two rooms', [[0, 1, 0.98, 0.95], [0.32, 1.04, 1, 1], [0.5, 0.88, 0.95, 0.2], [0.68, 1.08, 1, 1], [0.88, 1, 0.8, 0.6], [1, 1.1, 0.5, 0.1]]],
    ['The big one', [[0, 1, 1.14, 0.8], [0.45, 1.04, 1.16, 1], [0.8, 0.98, 1, 0.7], [1, 1.1, 0.5, 0.1]]],
    ['The ramp', [[0, 0.96, 0.98, 0.8], [0.3, 1, 1, 0.9], [0.55, 0.9, 1, 0.1], [0.85, 0.92, 0.95, 0.15], [1, 1.1, 0.5, 0.1]]],
    ['The cannon', [[0, 1.02, 1.06, 1], [0.5, 1.08, 1.08, 1], [0.85, 1.04, 0.98, 1], [1, 1.1, 0.5, 0.1]]],
  ],
};

/*
 * BANSHEE HEAD. A storm in the north Atlantic, a green headland with stone
 * walls to the very edge, and a slab of rock at the foot of it. A left that
 * trips on the ledge, doubles up on the one behind and stands up twice as
 * thick as it is high: a barrel to hide a van in, then a big open shoulder.
 */
const BANSHEE = {
  id: 'surfbanshee',
  name: 'Banshee Head',
  dir: -1,
  sizes: size([8, 12.3, 10.2], [12, 14, 11.3], [16, 16, 12.6]),
  period: 15,
  zIn: -140,
  zOut: 140,
  last: 84,
  towIn: 30,
  xIn: -176,
  xDie: 185,
  xEnd: 330,
  bow: [12, 0],
  mould: {
    sudden: 0.26, dip: 0.13, reach: 0.08, lean: 0.09, lip: 0.07, back: 0.3,
  },
  waves: [
    ['The opener', [[0, 0.96, 0.9, 0.6], [0.3, 1, 0.95, 0.95], [0.6, 0.92, 0.9, 0.2], [0.85, 0.92, 0.8, 0.1], [1, 1.1, 0.5, 0.1]]],
    ['The slab', [[0, 1, 1.02, 1], [0.35, 1.05, 1.04, 1], [0.6, 0.98, 0.98, 0.7], [0.82, 0.92, 0.9, 0.1], [1, 1.1, 0.5, 0.1]]],
    ['The double up', [[0, 0.94, 0.95, 0.4], [0.28, 1.06, 1.1, 1], [0.55, 1.08, 1.08, 1], [0.78, 0.92, 0.95, 0.15], [1, 1.1, 0.5, 0.1]]],
    ['The big one', [[0, 1, 1.12, 0.9], [0.4, 1.04, 1.18, 1], [0.68, 0.98, 1.08, 0.4], [0.86, 0.94, 0.9, 0.1], [1, 1.1, 0.5, 0.1]]],
    ['The squall', [[0, 1.06, 0.95, 0.5], [0.3, 1.14, 1, 0.9], [0.65, 1.08, 0.98, 0.6], [1, 1.1, 0.5, 0.1]]],
    ['The banshee', [[0, 1, 1.08, 1], [0.3, 1.04, 1.12, 1], [0.7, 1.04, 1.06, 1], [0.88, 0.96, 0.9, 0.3], [1, 1.1, 0.5, 0.1]]],
  ],
};

const made = (S) => Object.freeze({
  ...S,
  set: lines(S.zIn, S.zOut, S.waves),
  pitch: mould(PITCH, S.mould),
  crumble: mould(CRUMBLE, { ...S.mould, lean: 0, lip: 0 }),
});

export const SPOTS = Object.freeze(Object.fromEntries([MOTU, FORTE, NIHO, FOG, STAIR, BANK, CANNON, BANSHEE].map((S) => [S.id, made(S)])));
