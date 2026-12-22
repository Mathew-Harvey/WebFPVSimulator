/*
 * DRIFT CARS ON THE CLASSIC CIRCUITS: the same cars, runs, battles and film as
 * on a map that was built for them (./drive.js), on the road of
 * ../../maps/gtring/.
 *
 * A circuit is five kilometres and the longest is twenty, and most of it is no
 * place to be sideways. So what is judged is a STRETCH of it: a few bends that
 * follow each other close enough to be one run, a run up before the first and
 * a line after the last. Free drive is the whole lap.
 *
 * The road is the ring's own, as ../../maps/gtring/course.js has it: where it
 * goes, how wide it is there, how high, and where its walls stand. The ground
 * under each tyre is what the race cars drive on.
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

import { tyreGround } from '../../maps/gtring/ground.js';
import { CarFx } from '../../car/fx.js';
import { Drive } from './drive.js';
import { STRETCHES, circuitCourse, circuitWalls } from './stretches.js';

/* A circuit's `map.downhill`, as the drift game asks for one. */
export function driftOf(dh, map) {
  const low = dh.quality === 'low';
  const { name } = map;
  return {
    kind: 'drift',
    id: dh.id,
    course: { name },
    map,
    quality: dh.quality,
    light: {
      sky: map.sky.mid, low: 0x5d5a74, sun: 0xfff0cf, cheap: low,
    },
    /* the race's own cars are out of the way while this one is out */
    carSet: { hide: (on) => dh.bikes.race(on, -1, []) },
    guests: { list: [], hold() {}, save: () => null },
    self: dh.self,
    clear: dh.clear,
    fxFor: (most) => {
      const fx = new CarFx({
        light: 0xf4efe6, shade: 0xaea4cc, ink: 0x2a2438, most, skids: true,
      });
      if (dh.veil) {
        dh.veil(fx);
      }
      return fx;
    },
    floor: (x, z) => dh.ground.floor(x, z),
    tyres: () => ({ ground: tyreGround() }),
    parts: STRETCHES[dh.id].map((s) => s[0]),
    courseFor: (which) => circuitCourse(dh.id, name, which),
    wallsFor: circuitWalls,
  };
}

/* The class src/main.js is given for a circuit's drift cars. */
export function circuitDrive(map) {
  return class extends Drive {
    constructor(dh, root, env) {
      super(driftOf(dh, map), root, env);
    }
  };
}
