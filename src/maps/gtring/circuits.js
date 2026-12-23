/*
 * circuits.js: the circuits there are, and what sets each apart from the
 * others. ./course.js makes the road of the one that is picked, and
 * everything else in this directory reads it there.
 *
 * Ryusei Ring is drawn by hand: corners on a map (`nodes`) and heights
 * (`heights`). The classic ones are roads that are there, on the owner's
 * word of 22 December 2026 ("Ensure this works on some classic gt3
 * tracks"): the line, the widths and the hills of the real place out of
 * ./real/, turned so the start straight runs down the page as Ryusei's
 * does, because the pits and the stands are built square to it. They go by
 * names of our own: a circuit's name is its owner's mark, its shape is a
 * road on a map.
 *
 *   lead     metres from the first point to the line, on a real one
 *   room     how near the road's edge the middle of a car goes, the line
 *   run      how much grass there is before the wall { base, from, gain,
 *            most }: `base` everywhere, and more outside a bend sharper than
 *            `from` by `gain`, `most` at most
 *   cork     lengths laid steeper than their bend asks { a, b, bank }
 *   names    corners [metres, name]
 *   laps     what a race is when nobody has said
 *   land     the grid of heights { x0, z0, nx, nz, step, block }: metres to a
 *            square, and how many squares lie flat together far from the lap
 *   sea      whether there is one
 *   pads     ground laid level { name, x0, x1, z0, z1, h, soft }
 *   flat     from which x to which the walls stand square, for the pits
 *   pit      from which x to which the garages run; `trucks` { x, n } behind
 *   stands   [from x, to x] of each, with the word on its roof
 *   woods    on a real one: how much of the land is wood, how tall, which
 *            trees, and how thick by the road
 *   over     bridges across the road { at, wide, print, m }
 *   banks    corners people sit at: how many of them
 *   castle   where one stands, when one does
 *   words    what is lettered on the boards
 *   lens     the picture on the map's card { eye, at }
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

import { VENUES } from './venues.js';

/* [x, z, radius, name]: x east, z south. Clockwise seen from above. */
const RYUSEI_NODES = [
  [388, 232, 58, 'Minato'],
  [-352, 236, 40, 'Tobari'],
  [-330, 96, 74, 'Ishidan'],
  [-402, 6, 62, ''],
  [-332, -84, 62, ''],
  [-374, -226, 50, 'Torii'],
  [-196, -232, 190, ''],
  [-40, -262, 150, 'Mine'],
  [128, -236, 74, 'Taki'],
  [104, -62, 34, 'Suzume'],
  [262, -66, 90, ''],
  [318, -214, 24, 'Kabuto'],
  [402, -150, 60, ''],
  [402, 58, 26, 'Hatoba'],
  [452, 92, 24, ''],
];

/* Heights: [how far from corner a to corner b, as a + share, metres]. */
const RYUSEI_HEIGHTS = [
  [0.0, 6], [0.5, 6], [1.0, 7], [2.0, 13], [3.0, 20], [4.0, 27], [5.0, 34], [6.0, 37], [6.6, 35], [7.0, 38], [7.7, 39.5], [8.0, 37],
  [8.5, 24], [9.0, 16], [9.6, 17], [10.0, 21], [11.0, 30], [12.0, 28], [12.5, 19], [13.0, 11], [14.0, 7.5],
];

export const CIRCUITS = {
  gtring: {
    id: 'gtring', name: 'Ryusei Ring', sky: 'gtring', nodes: RYUSEI_NODES, heights: RYUSEI_HEIGHTS, half: 6.6, room: 1.15, laps: 3,
    run: { base: 5.2, from: 0.0035, gain: 1500, most: 17 }, longOut: 2480,
    land: {
      x0: -640, z0: -460, nx: 257, nz: 181, step: 5, block: 4,
    },
    sea: true,
    pads: [
      { name: 'paddock', x0: -270, x1: 330, z0: 128, z1: 226, h: 6.0, soft: 26 },
      { name: 'stands', x0: -290, x1: 350, z0: 246, z1: 312, h: 6.0, soft: 6 },
    ],
    flat: [-285, 330],
    pit: { x0: -196, x1: 204 },
    trucks: { x: -174, n: 10 },
    stands: [[-204, -84, 'ring'], [-66, 66, 'webfpv'], [84, 204, 'grid'],
    ],
    words: { ring: 'RYUSEI RING', short: 'RYUSEI', straight: 'HARBOUR STRAIGHT', one: 'TOBARI', two: 'MINE GALLERY' },
    lens: { eye: [-150, 26, 292], at: [-20, 8, 232] },
  },
  gteifel: {
    id: 'gteifel', name: 'Eifelwald', sky: 'gteifel', real: () => import('./real/eifel.js'), room: 1.1, laps: 1, seat: 'forest', stand: 1520,
    run: { base: 2.7, from: 0.004, gain: 420, most: 4.6 },
    land: {
      x0: -3688, z0: -4208, nx: 901, nz: 657, step: 8, block: 4,
    },
    pads: [
      { name: 'paddock', x0: -190, x1: 190, z0: 128, z1: 226, h: 6.0, soft: 30 },
      { name: 'stands', x0: -190, x1: 190, z0: 246, z1: 300, h: 6.0, soft: 24 },
    ],
    flat: [-70, 118],
    pit: { x0: -64, x1: 104 },
    trucks: { x: -52, n: 5 },
    stands: [[-66, 106, 'ring'],
    ],
    woods: { share: 0.8, tall: [15, 25], apart: 8.4, kinds: [['sugi', 0.66], ['round', 1]] },
    over: [
      { at: 1500, print: 'two' }, { at: 2060, print: 'webfpv' }, { at: 6060, print: 'one' }, { at: 9000, print: 'webfpv' }, { at: 13300, print: 'two' }, { at: 17450, print: 'webfpv' }, { at: 19200, print: 'one' },
    ],
    banks: 26, castle: { x: -1560, z: -240 },
    words: { ring: 'EIFELWALD', short: 'EIFEL', straight: 'FOREST STRAIGHT', one: 'KEEP LEFT', two: 'THE LONG LAP' },
    lens: { eye: [-96, 22, 262], at: [40, 8, 226] },
    /* the two hairpins with a trough of concrete laid round the inside */
    cork: [{ a: 14915, b: 15045, bank: 0.3, name: 'The Carousel' }, { a: 19835, b: 19920, bank: 0.2, name: 'Little Carousel' }],
    names: [
      [2160, 'Deer Park'], [2560, 'High Meadow'], [3110, 'First Bend'], [3420, 'Hunters Arc'], [3900, 'Hunters Brook'], [4500, 'High Oaks'], [5000, 'Quince Brook'], [5420, 'The Airfield'],
      [6480, 'Old Cross'], [6800, 'Eagle Hill'], [7500, 'Foxhole'], [8080, 'Dark Forest'], [8800, 'Butchers Field'], [9250, 'Bald Hill'], [9690, 'Mirror Bend'],
      [9950, 'Three Rights'], [10280, 'Weir Drop'], [10760, 'The Bridge'], [11150, 'Old Mill'], [11600, 'The Kink'], [12010, 'The Mine'], [12560, 'Left on Trust'], [13200, 'Little Kettle'], [13760, 'Courage'],
      [14180, 'Abbey Valley'], [14600, 'Steep Quarter'], [14960, 'The Carousel'], [15600, 'High Eight'], [16230, 'Chapel Rise'], [16500, 'The Seesaw'], [16840, 'Ash Brook'], [17280, 'Little Well'],
      [17620, 'Ice Bend'], [18050, 'Plant Garden'], [18620, 'Jump Hill'], [18960, 'The S'], [19420, 'Swallow Tail'], [19620, 'The Dip'], [19877, 'Little Carousel'], [20300, 'Gallows Head'],
    ],
  },
  gtparco: {
    id: 'gtparco', name: 'Parco Veloce', sky: 'gtparco', real: () => import('./real/parco.js'), room: 0.95, swap: 15, laps: 3, seat: 'park', stand: 4460,
    run: { base: 5.4, from: 0.003, gain: 1500, most: 17 },
    land: {
      x0: -2076, z0: -1296, nx: 517, nz: 337, step: 6, block: 4,
    },
    pads: [
      { name: 'paddock', x0: -270, x1: 300, z0: 128, z1: 226, h: 6.0, soft: 30 },
      { name: 'stands', x0: -270, x1: 300, z0: 246, z1: 300, h: 6.0, soft: 24 },
    ],
    flat: [-250, 215],
    pit: { x0: -196, x1: 204 },
    trucks: { x: -174, n: 10 },
    stands: [[-204, -84, 'ring'], [-66, 66, 'webfpv'], [84, 204, 'grid'],
    ],
    woods: { share: 0.74, tall: [12, 20], apart: 8.2, kinds: [['round', 0.86], ['matsu', 1]] },
    over: [{ at: 900, print: 'two' }, { at: 1960, print: 'one' }, { at: 3440, print: 'old', wide: 13 }, { at: 4760, print: 'webfpv' }],
    banks: 9,
    words: { ring: 'PARCO VELOCE', short: 'VELOCE', straight: 'RETTIFILO', one: 'NEL PARCO', two: 'PRIMA CURVA' },
    lens: { eye: [-150, 26, 292], at: [-20, 8, 232] },
    names: [
      [1122, 'First Chicane'], [1560, 'The Long Right'], [2340, 'Second Chicane'], [2778, 'Oak Bend'], [3063, 'Chestnut Bend'], [4129, 'Triple Kink'], [4290, 'Triple Kink'], [5409, 'The Last Sweep'],
    ],
  },
  gtardennes: {
    id: 'gtardennes', name: 'Ardennes', sky: 'gtardennes', real: () => import('./real/ardennes.js'), room: 0.95, laps: 2, seat: 'forest', stand: 5750,
    run: { base: 5.0, from: 0.003, gain: 1400, most: 16 },
    land: {
      x0: -768, z0: -456, nx: 497, nz: 369, step: 6, block: 4,
    },
    pads: [
      { name: 'paddock', x0: -150, x1: 170, z0: 128, z1: 226, h: 6.0, soft: 30 },
      { name: 'stands', x0: -150, x1: 170, z0: 246, z1: 300, h: 6.0, soft: 24 },
    ],
    flat: [-210, 170],
    pit: { x0: -146, x1: 154 },
    trucks: { x: -96, n: 6 },
    stands: [[-196, -76, 'ring'], [-58, 58, 'grid'],
    ],
    woods: { share: 0.76, tall: [15, 24], apart: 8, kinds: [['sugi', 0.72], ['round', 1]] },
    over: [{ at: 860, print: 'one' }, { at: 2300, print: 'webfpv' }, { at: 4500, print: 'two' }, { at: 6200, print: 'webfpv' }],
    banks: 12,
    words: { ring: 'ARDENNES', short: 'ARDENNES', straight: 'THE OLD PITS', one: 'RED WATER', two: 'FOREST ROAD' },
    lens: { eye: [-150, 26, 292], at: [-20, 8, 232] },
    names: [
      [572, 'Spring Hairpin'], [1222, 'Red Water'], [1302, 'The Climb'], [1460, 'The Crest'], [2598, 'Woodcutters'], [2694, 'Woodcutters'], [2850, 'Malt Mill'], [3178, 'Foresters'], [3454, 'Foresters'], [4062, 'The Long Left'], [4215, 'The Long Left'], [4722, 'Fir Chicane'], [4836, 'Fir Chicane'], [5126, 'Quarry Bend'], [5312, 'Quarry Bend'], [6345, 'White Stone'], [6923, 'Bus Halt'], [6969, 'Bus Halt'],
    ],
  },
  gteifelgp: {
    id: 'gteifelgp', name: 'Eifelwald Short', sky: 'gteifel', real: () => import('./real/eifelgp.js'), room: 0.95, swap: 15, laps: 3, seat: 'forest', stand: 1025,
    run: { base: 5.4, from: 0.003, gain: 1500, most: 17 },
    land: {
      x0: -1896, z0: -576, nx: 449, nz: 249, step: 6, block: 4,
    },
    pads: [
      { name: 'paddock', x0: -270, x1: 270, z0: 128, z1: 226, h: 6.0, soft: 30 },
      { name: 'stands', x0: -270, x1: 270, z0: 246, z1: 300, h: 6.0, soft: 24 },
    ],
    flat: [-240, 215],
    pit: { x0: -196, x1: 204 },
    trucks: { x: -174, n: 10 },
    stands: [[-204, -84, 'ring'], [-66, 66, 'webfpv'], [84, 204, 'grid'],
    ],
    woods: { share: 0.42, tall: [13, 22], apart: 8.6, kinds: [['sugi', 0.55], ['round', 1]] },
    over: [{ at: 1760, print: 'one' }, { at: 3420, print: 'webfpv' }, { at: 4560, print: 'two' }],
    banks: 10,
    words: { ring: 'EIFELWALD', short: 'EIFEL', straight: 'SHORT CIRCUIT', one: 'THE ARENA', two: 'LAST CHANCE' },
    lens: { eye: [-150, 26, 292], at: [-20, 8, 232] },
    names: [
      [856, 'First Hook'], [1084, 'The Arena'], [1344, 'The Arena'], [1410, 'The Arena'], [1874, 'Meadow Bend'], [2060, 'Millpond Bend'], [2652, 'The Hollow'], [3048, 'Hill S'], [3224, 'Hill S'], [3654, 'Castle Left'], [3814, 'Castle Right'], [4286, 'Flat Right'], [4767, 'Valley Chicane'], [4815, 'Valley Chicane'], [5029, 'Chapel Bend'],
    ],
  },
  ...VENUES,
};
