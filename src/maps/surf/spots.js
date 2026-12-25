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
 *   hand    what Manual does for a hand on keys, where it is a slab: `foot`
 *           the least a held back foot leaves of their way in the turn at the
 *           foot of it and deep in a barrel, m/s; `save` how much of the rail
 *           is taken back for a roof they are going up to too fast; `tip` how
 *           steep the first turn up it goes, radians (../../game/surfmodel.js)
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
  .map(([id, name, [h, speed, peel, glide = 1, rope = 0]]) => [id, { id, name, h, speed, peel, glide, rope }]));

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
  sizes: size([4.6, 8.6, 8.6, 1.21, 9.2], [7, 9.7, 9.9, 1.21, 10.6], [9.5, 10.9, 10.7, 1.15, 11.9]),
  period: 900 / 55,
  zIn: -92,
  zOut: 88,
  last: 58,
  towIn: 34,
  xIn: -90,
  xDie: 128,
  xEnd: 330,
  bow: [17, 24],
  mould: {
    sudden: 0.3, dip: 0.17, reach: 0.12, lean: 0.12, lip: 0.075, back: 0.35,
  },
  panel: { tube: 1.08, drop: 1.3, air: 0.8, turn: 0.9, clean: { tube: 1.02 }, giant: { tube: 1.25 } },
  lift: 6,
  hand: { foot: 13, save: 0.85, clean: { foot: 11, save: 1 }, heavy: { push: 7.5 } },
  bots: { look: 24, end: 24, last: 40, jump: 0.12, deep: 0, slow: 0.86, lead: 0.55, clear: -0.35, late: 0.6, drop: 1.8, run: 0 },
  waves: [
    ['The opener', [[0, 1.08, 0.9, 0.85], [0.3, 1, 0.95, 1], [0.7, 0.96, 0.9, 0.9], [0.86, 0.88, 0.75, 0.22], [1, 0.72, 0.45, 0]]],
    ['The blue room', [[0, 1.1, 1, 1], [0.25, 1.02, 1.02, 1], [0.74, 0.98, 0.98, 0.9], [0.88, 0.88, 0.8, 0.22], [1, 0.72, 0.45, 0]]],
    ['The west bowl', [[0, 1.02, 0.95, 0.7], [0.3, 0.98, 1, 0.95], [0.58, 1.12, 1.1, 1], [0.78, 1.02, 1, 0.9], [0.9, 0.9, 0.8, 0.22], [1, 0.72, 0.45, 0]]],
    ['The big one', [[0, 1.1, 1.12, 1], [0.4, 1.04, 1.18, 1], [0.74, 1, 1.08, 0.9], [0.88, 0.9, 0.85, 0.22], [1, 0.72, 0.45, 0]]],
    ['The racer', [[0, 1.14, 0.92, 0.9], [0.3, 1.14, 0.96, 1], [0.68, 1.1, 0.95, 0.9], [0.86, 0.92, 0.8, 0.22], [1, 0.72, 0.45, 0]]],
    ['The heavy water', [[0, 1.06, 1.08, 1], [0.5, 1, 1.12, 1], [0.78, 0.96, 1.02, 0.9], [0.9, 0.88, 0.85, 0.22], [1, 0.72, 0.45, 0]]],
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
  sizes: size([14, 12.5, 9.4, 1.43, 13.7], [22, 14.7, 11.6, 1.33, 16], [29, 16.7, 12.5, 1.21, 18.2]),
  period: 900 / 44,
  zIn: -200,
  zOut: 200,
  last: 130,
  towIn: 140,
  xIn: -262,
  xDie: 290,
  xEnd: 480,
  bow: [13, 60],
  mould: {
    sudden: -0.12, reach: 0.22, steep: -0.16, lean: -0.05, back: 0.1,
  },
  panel: {
    drop: 1.12, run: 3.6, turn: 1.35, most: 0.78, tube: 1.2, air: 0.8,
    clean: { drop: 1.05, run: 10.5, turn: 0.95, most: 0.52 },
    giant: { drop: 0.66, run: 6.3, turn: 1.15, most: 0.6 },
  },
  lift: 5,
  bots: { look: 60, jump: 0, last: 0, turn: -2.4, slow: 0.97, drop: 3, deep: 0, lead: 0.55, clear: -0.35, late: 0.9, run: 0.85 },
  waves: [
    ['The opener', [[0, 0.92, 0.9, 0.15], [0.3, 0.9, 0.95, 0.05], [0.5, 1.04, 0.94, 0.1], [0.7, 0.82, 0.9, 0.1], [0.88, 0.86, 0.72, 0.05], [1, 0.9, 0.45, 0]]],
    ['The mountain', [[0, 0.94, 1, 0.2], [0.25, 1, 1.04, 0.1], [0.45, 1.08, 1.02, 0.1], [0.65, 0.82, 0.96, 0.15], [0.86, 0.88, 0.76, 0.05], [1, 0.9, 0.45, 0]]],
    ['The double up', [[0, 0.92, 0.95, 0.1], [0.3, 0.94, 1.08, 0.4], [0.48, 1.04, 1.08, 0.85], [0.6, 0.94, 1, 0.5], [0.72, 0.8, 0.94, 0.05], [0.88, 0.88, 0.76, 0.05], [1, 0.9, 0.45, 0]]],
    ['The big one', [[0, 0.96, 1.14, 0.3], [0.3, 1.02, 1.2, 0.2], [0.5, 1.06, 1.12, 0.15], [0.68, 0.82, 1.04, 0.2], [0.86, 0.88, 0.82, 0.05], [1, 0.9, 0.45, 0]]],
    ['The racer', [[0, 0.98, 0.94, 0.1], [0.28, 1.1, 1, 0.3], [0.5, 1.12, 1, 0.2], [0.68, 0.88, 0.94, 0.1], [0.86, 0.92, 0.76, 0.05], [1, 0.9, 0.45, 0]]],
    ['The avalanche', [[0, 0.98, 1.08, 0.5], [0.22, 1.04, 1.12, 0.1], [0.42, 1.1, 1.1, 0.05], [0.62, 0.82, 1.04, 0.1], [0.82, 0.88, 0.88, 0.05], [1, 0.9, 0.45, 0]]],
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
  sizes: size([11, 12.1, 10.1, 1.27, 13], [17, 14.3, 12.1, 1.2, 15.5], [22, 16.1, 13.4, 1.12, 17.6]),
  period: 900 / 48,
  zIn: -172,
  zOut: 172,
  last: 104,
  towIn: 74,
  xIn: -210,
  xDie: 250,
  xEnd: 400,
  bow: [9, 10],
  mould: {
    steep: 0.1, reach: 0.06, lean: 0.04, lip: 0.02,
  },
  panel: { air: 1.2, tube: 1, turn: 1.1, most: 0.8, clean: { drop: 0.8, most: 0.57 }, giant: { tube: 1.12 } },
  lift: 7.5,
  bots: { look: 40, jump: 0.45, slow: 0.8, drop: 3, deep: -0.1, lead: 0.55, clear: -0.35, late: 0.4, run: 0.2 },
  waves: [
    ['The opener', [[0, 0.94, 0.9, 0.3], [0.3, 1.02, 0.95, 0.1], [0.52, 1.06, 0.96, 0.3], [0.64, 1.06, 0.96, 0.95], [0.78, 0.94, 0.9, 0.9], [0.88, 0.84, 0.8, 0.4], [1, 1, 0.55, 0.1]]],
    ['The west bowl', [[0, 0.95, 1, 0.4], [0.35, 1.04, 1, 0.15], [0.54, 1.1, 1.08, 1], [0.76, 0.98, 1.02, 1], [0.88, 0.84, 0.88, 0.5], [1, 1, 0.55, 0.1]]],
    ['The jaw', [[0, 1, 1, 0.9], [0.2, 1, 1.02, 0.6], [0.42, 1.02, 1, 0.2], [0.62, 1.1, 1.02, 1], [0.78, 0.95, 0.96, 0.95], [0.89, 0.84, 0.85, 0.4], [1, 1, 0.55, 0.1]]],
    ['The big one', [[0, 0.98, 1.12, 0.5], [0.35, 1.04, 1.18, 0.3], [0.58, 1.08, 1.14, 1], [0.76, 0.97, 1.02, 1], [0.88, 0.85, 0.9, 0.5], [1, 1, 0.55, 0.1]]],
    ['The racer', [[0, 1.04, 0.95, 0.3], [0.28, 1.14, 1, 0.2], [0.52, 1.12, 1, 0.35], [0.7, 1.02, 0.98, 0.85], [0.86, 0.88, 0.88, 0.3], [1, 1, 0.55, 0.1]]],
    ['The trade wind', [[0, 0.95, 1.06, 0.7], [0.25, 0.94, 1.02, 0.1], [0.5, 1.06, 1.06, 1], [0.74, 0.98, 1, 1], [0.87, 0.84, 0.88, 0.4], [1, 1, 0.55, 0.1]]],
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
  sizes: size([10, 12.3, 9.7, 1.15, 13.2], [15, 14.3, 10.7, 1.15, 15.4], [20, 16.2, 12, 1.07, 17.6]),
  period: 900 / 50,
  zIn: -120,
  zOut: 122,
  last: 68,
  towIn: 56,
  xIn: -160,
  xDie: 260,
  xEnd: 420,
  bow: [8, 40],
  mould: {
    sudden: 0.16, dip: 0.05, lip: 0.04, lean: 0.03,
  },
  panel: { drop: 1.12, turn: 1.4, most: 0.72, tube: 2.3, run: 2, air: 0.6, clean: { tube: 2.1 }, giant: { tube: 2.5, drop: 0.98, turn: 1.9, most: 0.95 } },
  lift: 6,
  /* how hard the wall of its barrel lets go of a board for as much as it leans
   * out over it, m/s2 (../../game/surfmodel.js); a small one has no such wall */
  sheds: { heavy: 130, giant: 130 },
  bots: { look: 26, end: 34, jump: 0.05, last: 0, late: 1.2, slow: 0.68, drop: 3, deep: 0.15, lead: 0.72, clear: -0.35, run: 0.4 },
  waves: [
    ['The opener', [[0, 1.1, 0.92, 0.9], [0.22, 0.96, 0.92, 0.1], [0.4, 0.84, 0.9, 0.05], [0.58, 1.04, 0.96, 0.9], [0.8, 1, 0.92, 0.9], [0.92, 0.94, 0.8, 0.2], [1, 1.1, 0.55, 0.1]]],
    ['The ledge', [[0, 1.16, 1.06, 1], [0.24, 0.96, 1, 0.3], [0.48, 0.82, 0.92, 0.05], [0.72, 1.08, 1, 0.95], [0.9, 0.96, 0.85, 0.3], [1, 1.1, 0.55, 0.1]]],
    ['The long grey', [[0, 1.1, 1, 0.85], [0.2, 0.88, 0.98, 0.05], [0.48, 0.82, 0.95, 0.05], [0.64, 1.02, 0.98, 0.95], [0.84, 1, 0.94, 0.9], [0.94, 0.94, 0.8, 0.2], [1, 1.1, 0.55, 0.1]]],
    ['The big one', [[0, 1.14, 1.16, 1], [0.26, 0.96, 1.16, 0.2], [0.52, 0.88, 1.08, 0.1], [0.74, 1.06, 1.06, 0.95], [0.9, 0.96, 0.9, 0.4], [1, 1.1, 0.55, 0.1]]],
    ['The second bowl', [[0, 1.1, 0.98, 0.85], [0.2, 0.9, 0.95, 0.1], [0.42, 0.88, 0.95, 0.1], [0.58, 1.1, 1.06, 1], [0.84, 1.02, 0.95, 0.9], [1, 1.1, 0.55, 0.1]]],
    ['The foghorn', [[0, 1.18, 1.1, 1], [0.28, 1, 1.08, 0.6], [0.48, 0.82, 0.98, 0.05], [0.72, 1.08, 1.04, 1], [0.9, 0.96, 0.9, 0.3], [1, 1.1, 0.55, 0.1]]],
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
  sizes: size([5.8, 8.2, 7.3, 1.51, 8.7], [9, 9.7, 8.3, 1.43, 10.3], [12, 10.9, 9.1, 1.36, 11.8]),
  period: 900 / 48,
  zIn: -112,
  zOut: 100,
  last: 62,
  towIn: 58,
  xIn: -134,
  xDie: 150,
  xEnd: 270,
  bow: [13, 10],
  mould: {
    sudden: 0.24, dip: 0.12, reach: 0.06, lean: 0.07, lip: 0.055, back: 0.15,
  },
  step: {
    out: 0.16, deep: 0.16, at: 0.6, gap: -0.27, n: 2, fall: 0.05, from: -4.2, to: 0,
  },
  panel: { drop: 0.68, tube: 1.2, most: 0.75, clean: { tube: 1.35 }, giant: { tube: 1.8, drop: 0.78 } },
  lift: 6.5,
  hand: { foot: 15, save: 0.6, tip: 0.4, giant: { foot: 9, tip: 0.2 } },
  bots: { look: 26, end: 26, last: 42, jump: 0.2, deep: 0.1, slow: 0.66, lead: 0.55, clear: -0.35, late: 1.1, drop: 1.8, run: 0.2 },
  waves: [
    ['The opener', [[0, 0.95, 0.9, 0.5], [0.3, 1.02, 0.92, 0.9], [0.62, 1.04, 0.9, 0.9], [0.8, 0.94, 0.8, 0.3], [1, 0.9, 0.5, 0.05]]],
    ['The first step', [[0, 0.98, 1, 0.8], [0.35, 1.08, 1, 1], [0.68, 1.04, 0.96, 0.95], [0.84, 0.94, 0.8, 0.3], [1, 0.9, 0.5, 0.05]]],
    ['The trapdoor', [[0, 0.94, 1, 0.3], [0.3, 1.1, 1.06, 1], [0.6, 1.12, 1.04, 1], [0.82, 0.96, 0.9, 0.3], [1, 0.9, 0.5, 0.05]]],
    ['The big one', [[0, 1, 1.14, 0.9], [0.4, 1.07, 1.18, 1], [0.7, 1.04, 1.06, 0.95], [0.86, 0.94, 0.9, 0.3], [1, 0.9, 0.5, 0.05]]],
    ['The racer', [[0, 1.04, 0.94, 0.7], [0.32, 1.16, 0.98, 0.95], [0.66, 1.12, 0.95, 0.8], [0.84, 0.98, 0.8, 0.2], [1, 0.9, 0.5, 0.05]]],
    ['The cellar', [[0, 0.98, 1.08, 1], [0.35, 1.04, 1.1, 0.95], [0.65, 1.1, 1.08, 1], [0.84, 0.96, 0.9, 0.4], [1, 0.9, 0.5, 0.05]]],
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
  sizes: size([13, 11.8, 9.8, 1.48, 12.6], [19, 13.8, 11.1, 1.35, 14.8], [25, 15.5, 11.8, 1.23, 17]),
  period: 900 / 40,
  zIn: -250,
  zOut: 252,
  last: 174,
  towIn: 150,
  xIn: -300,
  xDie: 420,
  xEnd: 700,
  bow: [6, 60],
  mould: { reach: 0.08, steep: 0.05, back: 0.15 },
  panel: {
    drop: 0.85, turn: 1.12, most: 0.62, tube: 2, run: 4.2, air: 0.6,
    clean: { drop: 1.05, run: 5.7, turn: 0.97, most: 0.5 },
    giant: { drop: 0.7, run: 7.4, most: 0.52 },
  },
  lift: 6.5,
  bots: { look: 40, jump: 0.05, last: 0, turn: -2.2, slow: 0.97, drop: 2.8, deep: 0, lead: 0.55, clear: -0.35, late: 1, run: 0.7 },
  waves: [
    ['The opener', [[0, 0.94, 0.92, 0.3], [0.2, 0.84, 0.94, 0.1], [0.42, 1, 0.92, 0.1], [0.62, 0.8, 0.9, 0.15], [0.84, 0.88, 0.85, 0.1], [1, 1, 0.5, 0.05]]],
    ['The long haul', [[0, 0.94, 1, 0.2], [0.24, 0.84, 1, 0.05], [0.46, 1.02, 1, 0.15], [0.68, 0.8, 0.97, 0.1], [0.86, 0.9, 0.9, 0.1], [1, 1, 0.5, 0.05]]],
    ['The barrel', [[0, 0.96, 1, 0.6], [0.14, 0.93, 1, 0.3], [0.28, 0.84, 0.98, 0.1], [0.38, 1.04, 1.02, 0.95], [0.56, 1, 1.02, 0.95], [0.68, 0.8, 0.96, 0.2], [0.84, 0.9, 0.92, 0.1], [1, 1, 0.5, 0.05]]],
    ['The big one', [[0, 0.96, 1.14, 0.4], [0.28, 0.86, 1.18, 0.15], [0.5, 1, 1.14, 0.2], [0.72, 0.82, 1.06, 0.1], [0.88, 0.9, 0.94, 0.1], [1, 1, 0.55, 0.05]]],
    ['The racer', [[0, 0.98, 0.95, 0.2], [0.22, 1.02, 0.98, 0.1], [0.45, 1.06, 1, 0.1], [0.66, 0.84, 0.97, 0.1], [0.86, 0.92, 0.9, 0.1], [1, 1, 0.5, 0.05]]],
    ['The open sea', [[0, 0.98, 1.08, 0.5], [0.2, 0.84, 1.05, 0.1], [0.32, 1.02, 1.08, 0.95], [0.5, 0.98, 1.06, 0.9], [0.63, 0.8, 1.02, 0.2], [0.82, 0.92, 0.98, 0.1], [1, 1, 0.5, 0.05]]],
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
  sizes: size([4.2, 8.6, 8.5, 1.13, 9.2], [6.2, 9.8, 9.6, 1.13, 10.6], [8.4, 10.9, 10.5, 1.08, 12]),
  period: 900 / 60,
  zIn: -60,
  zOut: 56,
  last: 34,
  towIn: 14,
  xIn: -68,
  xDie: 96,
  xEnd: 175,
  bow: [15, 14],
  mould: {
    sudden: 0.2, dip: 0.07, reach: 0.16, lean: 0.06, lip: 0.01, back: 0.1,
  },
  panel: { tube: 2.35, drop: 1.2, turn: 1.1, clean: { tube: 1.8 }, giant: { tube: 2.35, drop: 0.85, turn: 1.4, most: 0.55, end: 1.5 } },
  lift: 7.5,
  hand: { foot: 13, save: 0.7, push: 18, clean: { foot: 15, save: 1, push: 6 }, giant: { foot: 0 } },
  bots: { look: 32, end: 20, last: 34, jump: 0.3, deep: 0.2, slow: 0.78, lead: 0.55, clear: -0.35, late: 1.4, drop: 0.95, run: 0.2 },
  waves: [
    ['The opener', [[0, 1.12, 0.96, 0.95], [0.2, 1.16, 0.98, 1], [0.64, 1, 0.96, 1], [0.78, 0.9, 0.88, 0.18], [1, 0.9, 0.5, 0.05]]],
    ['The first reef', [[0, 1.14, 1, 0.95], [0.2, 1.18, 1, 1], [0.7, 1.02, 0.98, 1], [0.84, 0.92, 0.85, 0.18], [1, 0.9, 0.5, 0.05]]],
    ['Two rooms', [[0, 1.36, 0.98, 1], [0.34, 1.32, 1, 1], [0.5, 1.08, 1, 0.9], [0.6, 0.8, 0.98, 0.2], [0.68, 0.92, 1.02, 0.9], [0.86, 1.04, 0.96, 0.95], [0.95, 0.9, 0.78, 0.3], [1, 0.9, 0.5, 0.05]]],
    ['The big one', [[0, 1.12, 1.14, 0.9], [0.25, 1.16, 1.16, 1], [0.72, 1.02, 1.08, 1], [0.86, 0.9, 0.9, 0.18], [1, 0.9, 0.5, 0.05]]],
    ['The ramp', [[0, 1.1, 0.98, 0.85], [0.22, 1.14, 1, 1], [0.66, 1, 1, 1], [0.76, 0.88, 1, 0.18], [0.88, 0.88, 0.95, 0.1], [1, 0.9, 0.5, 0.05]]],
    ['The cannon', [[0, 1.16, 1.06, 1], [0.3, 1.18, 1.08, 1], [0.78, 1.04, 1.02, 1], [0.9, 0.92, 0.9, 0.18], [1, 0.9, 0.5, 0.05]]],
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
  sizes: size([7.6, 10.1, 8.6, 1.3, 10.9], [12, 11.8, 9.7, 1.27, 12.6], [16, 13.4, 10.9, 1.2, 14.3]),
  period: 900 / 51,
  zIn: -140,
  zOut: 140,
  last: 84,
  towIn: 76,
  xIn: -176,
  xDie: 185,
  xEnd: 330,
  bow: [12, 0],
  mould: {
    sudden: 0.26, dip: 0.13, reach: 0.08, lean: 0.09, lip: 0.07, back: 0.3,
  },
  panel: { tube: 1.05, turn: 1.15, most: 0.7, run: 1.4, air: 0.7, drop: 0.8, clean: { tube: 1.02 }, giant: { tube: 1.4, drop: 0.7, turn: 1.5, most: 1 } },
  lift: 8,
  hand: { foot: 13, save: 0.7, tip: 0.6 },
  bots: { look: 34, end: 30, last: 0, jump: 0.08, deep: 0.1, slow: 0.66, lead: 0.55, clear: -0.35, late: 1.1, drop: 0.95, run: 0.3 },
  waves: [
    ['The opener', [[0, 1.08, 0.9, 0.7], [0.18, 1.16, 0.95, 1], [0.56, 1.02, 0.92, 1], [0.7, 0.9, 0.88, 0.3], [0.82, 0.82, 0.8, 0.02], [1, 0.82, 0.5, 0]]],
    ['The slab', [[0, 1.16, 1.02, 0.95], [0.2, 1.2, 1.04, 1], [0.58, 1.04, 1.02, 1], [0.72, 0.92, 0.95, 0.4], [0.84, 0.84, 0.86, 0.02], [1, 0.82, 0.5, 0]]],
    ['The double up', [[0, 1.06, 0.95, 0.6], [0.2, 1.14, 1.04, 1], [0.42, 1.12, 1.12, 1], [0.64, 1.04, 1.08, 1], [0.78, 0.88, 0.95, 0.1], [1, 0.82, 0.5, 0]]],
    ['The big one', [[0, 1.14, 1.12, 0.95], [0.26, 1.16, 1.18, 1], [0.58, 1.02, 1.12, 1], [0.72, 0.92, 1.04, 0.3], [0.84, 0.84, 0.92, 0.03], [1, 0.82, 0.5, 0]]],
    ['The squall', [[0, 1.14, 0.95, 0.7], [0.22, 1.22, 1, 1], [0.52, 1.1, 1, 0.95], [0.68, 0.96, 0.95, 0.3], [0.8, 0.86, 0.86, 0.03], [1, 0.82, 0.5, 0]]],
    ['The banshee', [[0, 1.14, 1.08, 1], [0.26, 1.2, 1.12, 1], [0.66, 1.04, 1.08, 1], [0.8, 0.9, 0.95, 0.1], [1, 0.82, 0.5, 0]]],
  ],
};

const made = (S) => Object.freeze({
  ...S,
  set: lines(S.zIn, S.zOut, S.waves),
  pitch: mould(PITCH, S.mould),
  crumble: mould(CRUMBLE, { ...S.mould, lean: 0, lip: 0 }),
});

export const SPOTS = Object.freeze(Object.fromEntries([MOTU, FORTE, NIHO, FOG, STAIR, BANK, CANNON, BANSHEE].map((S) => [S.id, made(S)])));
