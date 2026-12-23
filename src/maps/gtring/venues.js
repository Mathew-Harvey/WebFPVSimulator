/*
 * venues.js: the small drift places, each a copy of the shape of a real one:
 * docs/drift-venues.md says which, what was measured, what was seen and what
 * is a guess, and how the next one is added. Spread into ./circuits.js, so
 * everything that takes a circuit's id takes one of these.
 *
 * What is here is what a page may ask before the place is chosen; what is
 * heavy (the survey, ./real/<id>.js, and what stands there, ./venues/<id>.js)
 * comes with `real` when it is.
 *
 *   venue    it is one: no pit lane, stands or gantry but its own
 *   sky      one of ../downhill/light.js SKIES, or a sky of its own
 *   woods    how tall its trees are, how far apart, and which
 *            `reach`: for each preset, how near a tree is drawn whole
 *            (`near`, `close`), how far off it is drawn at all (`far`), and
 *            the `square` they are drawn by
 *   wide     for a place kilometres long: how many times bigger than a small
 *            one's the squares are that it is drawn by
 *   tones    what its ground is painted with, over ./venuepaint.js TONES;
 *            `cut: false` where what is steep is not cut rock
 *   words    what is lettered on its boards: `ring` over the start, `short` on
 *            a small one, `straight`, `one` and `two` on long ones
 *   names    [metres round the lap, name] of its corners
 *   slide    { pairs, from }: how many pairs of drift cars a pilot films, and
 *            where on the lap the first is when the map opens
 *   lens     the picture on the map's card { eye, at }
 *   roam     the most a bot goes off the middle of its lane, metres, where the
 *            lane is as wide as an oval's
 *   hour     one of ./hours.js's, where it is only ever that hour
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

const surveyed = (survey, dress) => async () => {
  const [a, b] = await Promise.all([survey(), dress()]);
  return { default: { ...a.default, dress: b.default } };
};

export const VENUES = {
  drhoshi: {
    id: 'drhoshi',
    name: 'Hoshizaka Drift Park',
    venue: true,
    sky: 'gtring',
    real: surveyed(() => import('./real/drhoshi.js'), () => import('./venues/drhoshi.js')),
    room: 0.9,
    yard: [35, 5],
    laps: 3,
    pads: [],
    woods: { tall: [12, 18], apart: 6.6, kinds: [['sugi', 0.55], ['round', 0.94], ['sakura', 1]], reach: { high: { close: 4, near: 92 }, medium: { close: 3, near: 70 }, low: { near: 60 } } },
    tones: { grass: [0x6f9448, 0x8fae52], dry: [0xa8a860, 0x8f9a54], bare: 0x9a8468, dust: 0xbdb3a0 },
    words: {
      ring: 'HOSHIZAKA DRIFT PARK', short: 'HOSHIZAKA', straight: 'HOSHIZAKA', one: 'THE DROP', two: 'HOSHIZAKA DRIFT PARK',
    },
    names: [
      [20, 'The Drop'], [165, 'The Bowl'], [224, 'Stand Hairpin'], [292, 'The Dip'], [350, 'The Climb'], [466, 'Hilltop'], [524, 'Tower Bend'],
    ],
    slide: { pairs: 2, from: 480 },
    lens: { eye: [-34, 21, 22], at: [70, 0, 46] },
  },
  drkiri: {
    id: 'drkiri',
    name: 'Kirigaoka Circuit',
    venue: true,
    sky: 'gtring',
    real: surveyed(() => import('./real/drkiri.js'), () => import('./venues/drkiri.js')),
    room: 0.9,
    yard: [80, 10],
    laps: 3,
    pads: [],
    woods: { tall: [12, 19], apart: 6.6, kinds: [['sugi', 0.82], ['round', 1]] },
    tones: {
      grass: [0x687a50, 0x828c60], dry: [0xbfae88, 0xa8946e], bare: 0x9a8468, dust: 0xbdb3a0,
    },
    words: {
      ring: 'KIRIGAOKA CIRCUIT', short: 'KIRIGAOKA', straight: 'KIRIGAOKA', one: 'FIRST CORNER', two: 'KIRIGAOKA CIRCUIT',
    },
    names: [
      [118, 'First Corner'], [192, 'The Horseshoe'], [248, 'The Switch'], [296, 'Paddock Bend'], [366, 'Pylon Bend'], [536, 'The Long Right'], [636, 'Boundary'], [876, 'Quarry Bend'], [938, 'The Hook'], [984, 'Last Left'],
    ],
    slide: { pairs: 3, from: 60 },
    lens: { eye: [-34, 20, 62], at: [6, 0, 104] },
  },
  /* A road and not a lap: down the hill at night, from the lookout to the
   * lodge. The metres are from its top. */
  drtoge: {
    id: 'drtoge',
    name: 'Yamagiri Pass',
    venue: true,
    sky: 'gteifel',
    hour: 'night',
    real: surveyed(() => import('./real/drtoge.js'), () => import('./venues/drtoge.js')),
    room: 0.7,
    yard: [-20, 0],
    laps: 1,
    pads: [],
    woods: { tall: [13, 21], apart: 6.2, kinds: [['sugi', 0.62], ['round', 1]], reach: { high: { close: 14, near: 90 } } },
    tones: {
      grass: [0x5f7450, 0x77865a], dry: [0xa89a78, 0x948462], bare: 0x8a7a64, dust: 0xb0a896, kerb: [0x9a968c, 0x8c887e],
    },
    words: {
      ring: 'YAMAGIRI PASS', short: 'YAMAGIRI', straight: 'YAMAGIRI', one: 'LOOKOUT', two: 'YUNOSAWA  3 km',
    },
    names: [
      [333, 'The Lookout'], [471, 'Lookout Two'], [805, 'Cedar Bend'], [901, 'Fox Bend'], [1068, 'The Top Hairpin'], [1961, 'The Long Hairpin'], [2320, 'Bus Stop'], [2722, 'Hairpin One'], [2824, 'Hairpin Two'], [2945, 'Hairpin Three'], [3041, 'Hairpin Four'], [3315, 'Hairpin Five'], [3415, 'The Lodge'], [3644, 'Last Left'],
    ],
    slide: { pairs: 3, from: 200 },
    lens: { eye: [44, 104, -250], at: [-46, 52, -178] },
  },
  /* Two banked ovals and a lap over both of them: along the wall of the big
   * one, over the straight, along the wall of the small one, round the island
   * and back. */
  drbowl: {
    id: 'drbowl',
    name: 'Palmera Speedway',
    venue: true,
    sky: 'gtparco',
    hour: 'floodlit',
    roam: 2,
    real: surveyed(() => import('./real/drbowl.js'), () => import('./venues/drbowl.js')),
    room: 0.8,
    yard: [20, 0],
    laps: 3,
    pads: [],
    woods: { tall: [4, 7], apart: 7, kinds: [['round', 1]] },
    tones: {
      grass: [0x6f9446, 0x8aa65a], dry: [0xc9b083, 0xb89a6a], bare: 0xb09268, dust: 0xa39d98,
    },
    words: {
      ring: 'PALMERA SPEEDWAY', short: 'PALMERA', straight: 'PALMERA', one: 'DRIFT FINALS', two: 'PALMERA SPEEDWAY',
    },
    names: [
      [120, 'The Big Bank'], [220, 'The Wall'], [320, 'The Switch'], [460, 'The Small Bank'], [625, 'The Island'], [685, 'The Button Hook'],
    ],
    slide: { pairs: 3, from: 30 },
    lens: { eye: [-34, 34, 74], at: [58, 2, -52] },
  },
  /* Three kilometres of city streets by the sea, a wall and a fence on both
   * sides of nearly all of it, the way round it is raced. */
  drharbor: {
    id: 'drharbor',
    name: 'Port Calista',
    venue: true,
    sky: 'gtmount',
    real: surveyed(() => import('./real/drharbor.js'), () => import('./venues/drharbor.js')),
    room: 1,
    yard: [-20, 120],
    wide: 2,
    laps: 1,
    pads: [],
    woods: { tall: [5, 8], apart: 8, kinds: [['round', 1]] },
    tones: {
      cut: false, tar: 0x6a6e76, grass: [0x7a9c46, 0x96ae58], dry: [0xb9a878, 0xa8905f], bare: 0xb39a70, dust: 0xdccba6, yard: 0x999da4, fresh: 0x676b73, rock: [0xb4b0aa, 0xcac5bc], leaf: [0xb8aa9c, 0xc9bba6, 0x94899a],
    },
    words: {
      ring: 'PORT CALISTA', short: 'CALISTA', straight: 'PORT CALISTA', one: 'STREETS BY THE SEA', two: 'PORT CALISTA',
    },
    names: [
      [745, 'Ferry Left'], [945, 'The Fountain'], [1105, 'Palm Bend'], [1245, 'Arcade Corner'], [1670, 'Pier Street'], [1965, 'Hotel Corner'], [2590, 'Arena Right'], [2765, 'The Gate'], [2868, 'Beach Hairpin'],
    ],
    slide: { pairs: 3, from: 2440 },
    lens: { eye: [560, 26, 214], at: [470, 0, 100] },
  },
  /* Four kilometres over the red hills, the way round it is raced: down the
   * long back straight into a dip, left, right, and up under a bridge. */
  drclay: {
    id: 'drclay',
    name: 'Copper Hollow',
    venue: true,
    sky: 'gtparco',
    real: surveyed(() => import('./real/drclay.js'), () => import('./venues/drclay.js')),
    room: 1,
    yard: [-60, 60],
    wide: 2.4,
    laps: 1,
    pads: [],
    woods: { tall: [15, 24], apart: 9.4, kinds: [['sugi', 0.66], ['round', 1]], reach: { high: { square: 220, close: 3, near: 8, far: 780 }, medium: { square: 230, close: 2, near: 6, far: 560 }, low: { square: 180, near: 2, far: 300 } } },
    tones: {
      grass: [0x66904a, 0x86a854], dry: [0x9aa05a, 0xaf9a5c], bare: 0xb4623a, dust: 0xd2a07c, rock: [0xa9512e, 0xc9774c], yard: 0x9b958f, under: [0x5c6c3c, 0x80603c], leaf: [0x3a6c4c, 0x739a4c, 0x1f4640],
    },
    words: {
      ring: 'COPPER HOLLOW', short: 'COPPER', straight: 'COPPER HOLLOW', one: 'RED HILLS', two: 'COPPER HOLLOW RACEWAY',
    },
    names: [
      [476, 'Paddock Bend'], [810, 'Top Left'], [862, 'Top Right'], [994, 'Clay Bank'], [1204, 'Creek Right'], [1266, 'Creek Left'], [1444, 'Pine Corner'], [2050, 'Far Turn'], [2196, 'Last Pine'], [3554, 'The Dip'], [3610, 'The Climb'], [3774, 'Bridge Turn'], [3978, 'The Drop'],
    ],
    slide: { pairs: 3, from: 3380 },
    lens: { eye: [-330, 34, -250], at: [-255, 0, -400] },
  },
};
