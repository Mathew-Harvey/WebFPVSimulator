/*
 * dhhollow.js: TIMBER HOLLOW, what a person has to say about the track that
 * dhhollow.data.js measures and dhhollow.place.js furnishes: what each stretch of it
 * is made of, what was built on it after the survey, who stands where.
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

import data from './dhhollow.data.js';
import place from './dhhollow.place.js';
import flights from './dhhollow.run.js';

export const SPEC = {
  id: 'dhhollow',
  name: 'Timber Hollow',
  doc: 'trk-945cc9c1',
  card: { eye: [0, 60, 0], at: [40, 0, 0] },
  data,
  place,
  flights,
  seed: 67,
  finish: 1911,
};
