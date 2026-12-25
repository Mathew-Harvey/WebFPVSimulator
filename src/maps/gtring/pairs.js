/*
 * pairs.js: who drives at a drift place to be filmed. Pure: ./sliders.js draws
 * them, and scripts/drift-film.js has them drive.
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

/* The box one is met as, m. */
export const PAIR_CAR = { length: 4.4, width: 1.84, height: 1.28 };

/* Two and two, the one in front first: which car and which of its four paints
 * (../../car/cars-drift.js), and how they drive, their level and
 * their manner (../../game/drift/wits.js). A pair is two people who are not
 * alike. */
export const PAIRS = [
  { name: 'Kaito', car: 'r32', paint: 0, drives: [2, 'tidy'] },
  { name: 'Sumi', car: 'e82', paint: 1, drives: [2, 'bold'] },
  { name: 'Rento', car: 'v8', paint: 1, drives: [2, 'late'] },
  { name: 'Noa', car: 'r32', paint: 2, drives: [2, 'cool'] },
  { name: 'Daichi', car: 'e82', paint: 3, drives: [2, 'bold'] },
  { name: 'Yui', car: 'v8', paint: 2, drives: [2, 'tidy'] },
  { name: 'Asahi', car: 'r32', paint: 3, drives: [2, 'cool'] },
  { name: 'Mei', car: 'e82', paint: 0, drives: [2, 'late'] },
];
