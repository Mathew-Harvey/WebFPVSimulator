/*
 * racers.js: the race cars themselves on a map a pilot made: the twelve the
 * circuits have (../../maps/gtring/cars.js), with none parked and none going
 * round by itself. One set for this page's own race and for its friends.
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

import { buildCars } from '../../maps/gtring/cars.js';

export function racersFor(kit) {
  const { dh, map } = kit;
  const tier = dh.quality;
  const cars = buildCars({
    movers: { riders: [], under() {} }, parked: [], low: tier === 'low', tier,
    /* the map's hour in their paint and, after dark, their lamps on */
    hour: kit.made.look ? kit.light : null,
  });
  map.scene.add(cars.group);
  return {
    cars,
    guestPut: cars.guestPut,
    guestSweep: cars.guestSweep,
    dispose() {
      cars.group.removeFromParent();
      cars.dispose();
    },
  };
}
