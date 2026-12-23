/*
 * dhrenard.js: MONT RENARD, what a person has to say about the track that
 * dhrenard.data.js measures and dhrenard.place.js furnishes: what each stretch of it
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

import data from './dhrenard.data.js';
import place from './dhrenard.place.js';
import flights from './dhrenard.run.js';

export const SPEC = {
  id: 'dhrenard',
  name: 'Mont Renard',
  doc: 'trk-7769f98d',
  card: { eye: [0, 60, 0], at: [40, 0, 0] },
  data,
  place,
  flights,
  seed: 61,
  finish: 2314,
};
