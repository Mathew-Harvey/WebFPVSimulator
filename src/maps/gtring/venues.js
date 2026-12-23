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
 *   tones    what its ground is painted with, over ./venuepaint.js TONES
 *   words    what is lettered on its boards: `ring` over the start, `short` on
 *            a small one, `straight`, `one` and `two` on long ones
 *   names    [metres round the lap, name] of its corners
 *   slide    { pairs, from }: how many pairs of drift cars a pilot films, and
 *            where on the lap the first is when the map opens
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
};
