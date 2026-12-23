/*
 * race.js: the race cars on a map a pilot made. The same cars, race, rivals,
 * help and film as on the circuits (../gt/gt.js), on the one lap of the map a
 * race car gets round (./ways.js), or alone against the clock where there is
 * no room to pass.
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

import { circuit, pick, ring } from '../../maps/gtring/course.js';
import { veilInk } from '../../car/veil.js';
import { GtGame } from '../gt/gt.js';
import { circuitHere } from './circuit.js';
import { Laid } from './laid.js';

export async function raceHere(kit) {
  const { cars } = await kit.racers();
  const { dh: at, map, site, made } = kit;
  const { ground } = site;
  const i = site.trialAt;
  const C = circuitHere(site, i);
  return class extends GtGame {
    constructor(dh, root, env) {
      site.pick(i);
      pick(C);
      const R = ring();
      const way = site.ways[i];
      const laid = way.kind === 'road' ? null : new Laid(site.course(i), (x, z) => ground.floor(x, z), { flat: !ground.land, grid: true });
      if (laid) {
        map.scene.add(laid.mesh);
      }
      const T = made.look && made.look.time;
      super({
        here: {
          name: way.name, race: C.race, why: C.race ? '' : site.why, laps: C.lapsOf, usual: C.laps, rivals: C.rivals, plan: C.plan(R),
        },
        id: C.id,
        bikes: cars,
        guests: cars.guests,
        ground: { floor: (x, z) => ground.floor(x, z) },
        quality: at.quality,
        clear: at.clear,
        self: at.self,
        sun: T && T.sun ? T.sun.at : [0.5, 0.7, 0.5],
        stand: (R.startS - 9 + R.length) % R.length,
        veil: made.race ? (fx) => veilInk(map.post, fx) : null,
        warm: env.warm,
      }, root, env);
      if (T && T.night) {
        /* a white cloud off a tyre is the brightest thing there is after dark */
        this.fx.lit(0.4, T.fog.color);
      }
      this.laid = laid;
      this.tipped = 0;
      this.dh.low = made.low || null;
      kit.seated(true);
    }

    frame(dtMs, ch, paused) {
      super.frame(dtMs, ch, paused);
      const m = this.state === 'race' && !paused && this.player && this.player.model;
      if (m) {
        /* off the map, or on its side and going nowhere: put back unasked */
        this.tipped = (Math.abs(m.roll) > 0.49 || Math.abs(m.pitch) > 0.59) && m.speed < 1.5 ? this.tipped + dtMs : 0;
        if (this.tipped > 1500 || site.gone(m.x, m.y, m.z) || ground.within(m.x, m.z, m.y)) {
          this.tipped = 0;
          this.rescue();
        }
      }
    }

    dispose() {
      super.dispose();
      kit.seated(false);
      if (this.laid) {
        this.laid.dispose();
      }
      if (circuit() === C) {
        cars.race(false);
      }
    }
  };
}
