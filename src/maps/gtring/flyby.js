/*
 * flyby.js: the filmed race as the quad over it hears it: the nearest car's
 * engine, which is ../../car/passing.js, and the knock when two of them touch,
 * or one finds a wall. Nothing is made until one does, and it is looked for
 * no oftener than the engine is.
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
import { Flypast } from '../../car/passing.js';

/* as far off as one is heard, m, and ms before the same car may be again */
const HEARD = 60;
const AGAIN = 500;

export class Flyby extends Flypast {
  constructor(dh) {
    super(dh);
    this.since = AGAIN;
  }

  hear(audio, dtMs, camera, quiet) {
    super.hear(audio, dtMs, camera, quiet);
    this.since += dtMs;
    if (quiet || this.since < AGAIN || !this.car || !this.car.sound) {
      return;
    }
    const { bikes } = this.dh.bikes;
    const e = camera.matrixWorld.elements;
    for (let i = 0; i < bikes.length; i += 1) {
      const b = bikes[i];
      if (b.touch && b.on) {
        const x = b.x - e[12];
        const y = b.y - e[13];
        const z = b.z - e[14];
        const d = Math.sqrt(x * x + y * y + z * z);
        if (d < HEARD) {
          this.since = 0;
          this.car.sound.event('hit', Math.min(1, b.touch / 6) * (1 - d / HEARD));
          return;
        }
      }
    }
  }
}
