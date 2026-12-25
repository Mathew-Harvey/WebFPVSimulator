/*
 * driftcars.js: the drift cars as a map or the builder draws them parked.
 * Loaded on demand by ./driftcarhook.js, never statically.
 *
 * The three cars of the driving game (src/car/cars-drift.js), painted and
 * lofted by the same code that draws the car a pilot drives, so a piece in
 * the builder is the car on the track page. Each paint of each car is made
 * once and shared by every piece that wears it. The variant picks the
 * livery, round the car's own list.
 *
/*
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

import * as THREE from 'three';
import { DrawnCar } from '../car/drawncar.js';
import { setDriftCarMaker } from './driftcarhook.js';

/* Which of the driving game's cars each style is. */
export const DRIFT_CAR_IDS = { six: 'r32', coupe: 'e82', eight: 'v8' };

const MADE = new Map();

function make(style, variant) {
  const id = DRIFT_CAR_IDS[style] || DRIFT_CAR_IDS.six;
  const livery = Math.max(0, Math.round(Number(variant) || 1) - 1);
  const car = new DrawnCar(id, livery, { size: 1024, shadow: true, cabin: true, beam: false });
  /* The blob under a driven car is its shade on the road; a parked one has
   * the map's own shadow. */
  car.shade.visible = false;
  const middle = (car.body.nose + car.body.tail) / 2;
  car.root.position.x -= middle;
  const group = new THREE.Group();
  group.add(car.root);
  return group;
}

setDriftCarMaker((style, variant) => {
  const id = DRIFT_CAR_IDS[style] || DRIFT_CAR_IDS.six;
  const key = `${id}:${Math.max(0, Math.round(Number(variant) || 1) - 1)}`;
  let g = MADE.get(key);
  if (!g) {
    g = make(style, variant);
    MADE.set(key, g);
  }
  return g;
});
