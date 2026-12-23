/*
 * driftcarhook.js: where the kit finds the drift cars, without importing
 * them. A parked drift car (the `driftCar` piece, street.js) is drawn by the
 * driving game's own model (src/car/drawncar.js), about 100 KB of code and a
 * painted livery, and every built map and the builder import the kit. So the
 * kit imports only this, a few lines, and the model arrives by ensureDriftCars()
 * from a map or a builder that holds a drift car, and from nobody else: a
 * map with none downloads nothing and pays nothing. Until it has arrived the
 * piece is its solids and the kit draws nothing for it.
 *
 * FOR THE LATENCY RULE: parked cars are folded into the map's batches like
 * the town's, so a flight pays draw calls and no per frame work; the one cost
 * is the livery's painting, once, before the map is shown.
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

let maker = null;

/* Called by ./driftcars.js when it loads. */
export function setDriftCarMaker(fn) {
  maker = fn;
}

export function driftCarsReady() {
  return maker !== null;
}

/* The car as a Group centred on its own middle, nose on +x, standing on y 0,
 * or null while the model has not arrived. */
export function driftCarObject(style, variant) {
  return maker ? maker(style, variant) : null;
}

/* Fetch the model, once. Never rejects: the caller carries on with solids. */
export async function ensureDriftCars() {
  if (maker) {
    return true;
  }
  try {
    await import('./driftcars.js');
  } catch (e) {
    console.error('drift cars: the model did not load, so parked ones are only their solids', e);
  }
  return maker !== null;
}
