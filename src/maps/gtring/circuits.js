/*
 * circuits.js: the circuits there are, and what sets each apart from the
 * others. ./course.js makes the road of the one that is picked, and
 * everything else in this directory reads it there.
 *
 * Ryusei Ring is drawn by hand: corners on a map (`nodes`) and heights
 * (`heights`). The others are roads that are there, on the owner's word of 22
 * and 23 December 2026 ("Ensure this works on some classic gt3 tracks", "make
 * them perfect copies of existing famous tracks"): each one's two edges, its
 * hills, its camber, its kerbs, run offs, walls and what stands by it are
 * measured off the public air photographs and laser surveys of its country
 * and lie in ./real/, turned so the start straight runs down the page as
 * Ryusei's does, or up it where the lap goes the other way about. They go by
 * names of our own: a circuit's name is its owner's mark, its shape is a road
 * on a map. So what is said of them here is only what no survey says.
 *
 *   room     how near the road's edge the middle of a car goes, the line
 *   swap     how quickly a car is thrown from one lock to the other, m/s3
 *   laps     what a race is when nobody has said
 *   seat     what is over the driver's head: 'forest', 'park'
 *   aprons   tarmac with a paddock on it that no survey of the road counts:
 *            [how far round the lap, how far right of it, half its length
 *            along, half its width across]
 *   stand    how far round the lap the car in the garage is shown
 *   walls    what most of its walls are, 'steel' or 'concrete'
 *   pair     how long a red and a white of its kerbs are together, metres
 *   woods    how much of the land is wood where no map says, how tall it is,
 *            how far apart the trees stand by the road, and which trees
 *            `wild`: how much of the country past seventy metres is wood
 *            that no map names; `loose`: trees in knots in the open, how
 *            many, how far out, how many to a knot; `wet`: what colour is
 *            laid over all of its leaves
 *   cork     lengths of a hairpin with a trough of concrete round the inside
 *            { a, b, bank, trough, wide, name }: the lean of the tar
 *            outside it, of the concrete, and how wide the concrete is
 *   castle   where one stands, when one does
 *   words    what is lettered on the boards
 *   lens     the picture on the map's card { eye, at }
 * and Ryusei's own, since nobody has measured it:
 *   run      how much grass there is before the wall { base, from, gain,
 *            most }: `base` everywhere, and more outside a bend sharper than
 *            `from` by `gain`, `most` at most
 *   land     the grid of heights { x0, z0, nx, nz, step, block }: metres to a
 *            square, and how many squares lie flat together far from the lap
 *   sea      whether there is one
 *   pads     ground laid level { name, x0, x1, z0, z1, h, soft }
 *   flat     from which x to which the walls stand square, for the pits
 *   pit      from which x to which the garages run; `trucks` { x, n } behind
 *   stands   [from x, to x] of each, with the word on its roof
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
    id: 'gtring', name: 'Ryusei Ring', sky: 'gtring', film: () => import('./film/gtring.js'), nodes: RYUSEI_NODES, heights: RYUSEI_HEIGHTS, half: 6.6, room: 1.15, laps: 3,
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
  /* A mile of straight as wide as a runway under one long folded roof, a
   * sweep that is one corner for half a kilometre, and a staircase of slow
   * ones back up. */
  gtreiho: {
    id: 'gtreiho', name: 'Reiho Speedway', sky: 'gtreiho', real: () => import('./real/reiho.js'), film: () => import('./film/gtreiho.js'), room: 0.95, laps: 4, seat: 'park', stand: 2620,
    walls: 'steel', pair: 4.8,
    aprons: [[4700, 103, 150, 24]],
    woods: { share: 0.3, tall: [11, 19], apart: 8.2, kinds: [['round', 0.52], ['sugi', 0.86], ['matsu', 1]], loose: { n: 420, reach: 420, knot: 9 }, wild: 0.66 },
    words: { ring: 'REIHO SPEEDWAY', short: 'REIHO', straight: 'HOME STRAIGHT', one: 'ICHIBAN', two: 'WHITE MOUNTAIN' },
    lens: { eye: [-60, 20, 200], at: [140, 16, 326] },
  },
  /* A public road over a mountain, shut for the weekend: up through a
   * cutting between white walls, along the top, and straight down again. */
  gtmount: {
    id: 'gtmount', name: 'Mount Banksia', sky: 'gtmount', real: () => import('./real/mount.js'), film: () => import('./film/gtmount.js'), room: 1.3, laps: 3, seat: 'forest', stand: 5200,
    walls: 'concrete', pair: 4,
    woods: { share: 0.34, tall: [9, 17], apart: 8.6, kinds: [['round', 0.8], ['matsu', 1]], loose: { n: 1000, reach: 640, knot: 7 } },
    words: { ring: 'MOUNT BANKSIA', short: 'BANKSIA', straight: 'BACK STRAIGHT', one: 'OVER THE TOP', two: 'KEEP OFF THE WALL' },
    lens: { eye: [96, 30, 170], at: [-40, 40, -300] },
  },
  /* Dry hills by the sea: a climb to a crest nobody sees over and a fall of
   * five storeys in two corners. */
  gtridge: {
    id: 'gtridge', name: 'Golden Ridge', sky: 'gtridge', real: () => import('./real/ridge.js'), film: () => import('./film/gtridge.js'), room: 0.95, laps: 5, seat: 'park', stand: 900,
    walls: 'steel', pair: 4,
    woods: { share: 0.2, tall: [7, 13], apart: 10, kinds: [['round', 0.92], ['matsu', 1]], loose: { n: 260, reach: 520, knot: 7 } },
    words: { ring: 'GOLDEN RIDGE', short: 'RIDGE', straight: 'LAKE STRAIGHT', one: 'OVER THE CREST', two: 'DRY HILLS' },
    lens: { eye: [-150, 26, 292], at: [-20, 8, 232] },
  },
  /* Half of it public road through the pines, a straight that had to be cut
   * in three, and the old walls at the end. Raced into the night. */
  gtnuit: {
    id: 'gtnuit', name: 'Grande Nuit', sky: 'gtnuit', real: () => import('./real/nuit.js'), film: () => import('./film/gtnuit.js'), room: 1, laps: 2, seat: 'forest', stand: 640,
    walls: 'steel', pair: 3.4,
    woods: { share: 0.6, tall: [13, 22], apart: 8.4, kinds: [['matsu', 0.62], ['round', 1]], loose: { n: 760, reach: 330, knot: 6 } },
    words: { ring: 'GRANDE NUIT', short: 'NUIT', straight: 'LA LONGUE', one: 'LE GRAND PIN', two: 'PHARES ALLUMES' },
    lens: { eye: [-150, 26, 210], at: [40, 12, 262] },
  },
  gteifel: {
    id: 'gteifel', name: 'Eifelwald', sky: 'gteifel', real: () => import('./real/eifel.js'), film: () => import('./film/gteifel.js'), room: 1.2, laps: 1, seat: 'forest', stand: 1520,
    /* where people have always gone to watch, metres round the lap */
    spots: [2700, 3870, 4235, 5251, 6779, 8043, 8927, 9447, 9779, 10375, 10853, 11885, 13776, 14510, 15006, 15954, 16706, 17150, 17348, 17670, 18242, 18646, 19476, 19886],
    walls: 'steel', pair: 4,
    woods: { share: 0.8, tall: [15, 25], apart: 8.4, kinds: [['sugi', 0.66], ['round', 1]] },
    /* where the survey has the concrete, and 8 m more at both ends for the
     * lean to come and go in, which is what the paint leaves bare */
    cork: [
      { a: 14903.5, b: 15070.5, bank: 0.135, trough: 0.32, wide: 3.6, name: 'The Teacup' },
      { a: 19863, b: 19933.5, bank: 0.11, trough: 0.285, wide: 3.3, name: 'The Saucer' },
    ],
    words: { ring: 'EIFELWALD', short: 'EIFEL', straight: 'FOREST STRAIGHT', one: 'KEEP LEFT', two: 'THE LONG LAP' },
    lens: { eye: [-96, 22, 262], at: [40, 8, 226] },
  },
  gtparco: {
    id: 'gtparco', name: 'Parco Veloce', sky: 'gtparco', real: () => import('./real/parco.js'), film: () => import('./film/gtparco.js'), room: 0.95, laps: 3, seat: 'park', stand: 4460,
    walls: 'steel', pair: 4,
    woods: { share: 0.74, tall: [12, 20], apart: 8.2, kinds: [['round', 0.86], ['matsu', 1]] },
    words: { ring: 'PARCO VELOCE', short: 'VELOCE', straight: 'IL VIALE', one: 'NEL PARCO', two: 'PRIMA CURVA' },
    lens: { eye: [-150, 26, 292], at: [-20, 8, 232] },
  },
  gtardennes: {
    id: 'gtardennes', name: 'Ardennes', sky: 'gtardennes', real: () => import('./real/ardennes.js'), film: () => import('./film/gtardennes.js'), room: 0.95, laps: 2, seat: 'forest', stand: 5750, wet: true,
    walls: 'steel', pair: 4,
    aprons: [[236, 74, 104, 19]],
    woods: { share: 0.76, tall: [15, 24], apart: 8, kinds: [['sugi', 0.72], ['round', 1]], wet: 0xa9cfc0 },
    words: { ring: 'ARDENNES', short: 'ARDENNES', straight: 'TIMBER ROAD', one: 'THE PLUNGE', two: 'FOREST ROAD' },
    lens: { eye: [-150, 26, 292], at: [-20, 8, 232] },
  },
  gteifelgp: {
    id: 'gteifelgp', name: 'Eifelwald Short', sky: 'gteifelgp', real: () => import('./real/eifelgp.js'), film: () => import('./film/gteifelgp.js'), room: 0.95, laps: 3, seat: 'forest', stand: 1025,
    walls: 'steel', pair: 4,
    aprons: [[5286, 74, 128, 22]],
    woods: { share: 0.42, tall: [13, 22], apart: 8.6, kinds: [['sugi', 0.55], ['round', 1]] },
    words: { ring: 'EIFELWALD', short: 'EIFEL', straight: 'SHORT CIRCUIT', one: 'THE BOWL', two: 'LAST CHANCE' },
    lens: { eye: [-150, 26, 292], at: [-20, 8, 232] },
  },
  ...VENUES,
};
