/*
 * WebFPVSimulator: what a drift car looks like after what it hit.
 *
 * ./contact.js says where a car was touched, which way it was pushed and how
 * hard; the car that is drawn is dented, scraped and pulled apart there
 * (../../car/dents.js) and what comes off it is thrown (../../car/loose.js).
 * The written down list, the film that knocks them all again and the car put
 * back whole are the race cars' own (../gt/knocks.js). LOOKS ONLY: nothing
 * here is read back, so a run is the same run with it and without.
 *
 *   const k = new Crashes(cars, loose, floor)   cars: how to come by each one
 *   k.start([0, 1])                a run begins: they are whole, and ready
 *   k.struck(0, e, ms, film)       what ./drive.js knows of a touch
 *   k.play(ms)                     the film has got to here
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

import { crush } from '../../car/carcontact.js';
import { axesOf } from '../../car/tumble.js';
import { Knocks } from '../gt/knocks.js';

/* A flank rubbed along a wall leaves this much of a mark and no dent, m/s. */
const GRAZE = 0.6;
/* m/s along it, the least that scrapes paint off */
const SLID = 4;
/* A free drive goes on for as long as anybody likes: what a car hit before it
 * was last made whole is let go of past this many. */
const KEEP = 120;

export class Crashes extends Knocks {
  constructor(cars, loose, floor) {
    super({
      bikes: cars.map((car) => ({
        get car() {
          return car();
        },
        get on() {
          return car().visible;
        },
      })),
    }, {
      loose,
      toss: (car, name, h) => loose.toss(car, name, h, floor),
    });
    this.R = new Float64Array(9);
  }

  start(ks) {
    super.start();
    this.brace(ks);
  }

  mend() {
    for (const b of this.cars.bikes) {
      if (b.car) {
        b.car.mend();
      }
    }
    this.fx.loose.clear();
    this.at = 0;
    this.shown = 0;
  }

  /* `film` is whether this will be seen again. */
  struck(k, e, ms, film) {
    const { car, hit: h } = e;
    const slid = h.rub > SLID ? h.rub : 0;
    if (!h.n || (h.v < GRAZE && !slid)) {
      return;
    }
    const { mass } = car.spec;
    const r = axesOf(car, this.R);
    const dx = h.x - car.x;
    const dy = h.y - car.y;
    const dz = h.z - car.z;
    const by = h.push / mass;
    const K = {
      k,
      ms,
      x: dx * r[0] + dy * r[1] + dz * r[2],
      y: dx * r[3] + dy * r[4] + dz * r[5],
      z: dx * r[6] + dy * r[7] + dz * r[8],
      nx: h.nx * r[0] + h.ny * r[1] + h.nz * r[2],
      ny: h.nx * r[3] + h.ny * r[4] + h.nz * r[5],
      nz: h.nx * r[6] + h.ny * r[7] + h.nz * r[8],
      hard: Math.max(h.v < GRAZE ? GRAZE : 0, crush(h.push, h.v, mass, h.car ? 2 : 1)),
      scrape: h.rub,
      /* what was bolted to it goes on as the car was going before that */
      vx: car.vx - h.nx * by,
      vz: car.vz - h.nz * by,
      w: car.yawRate,
    };
    this.knock(K);
    if (!film && this.all[this.all.length - 1] === K) {
      this.all.pop();
    }
  }

  whole(k, ms) {
    super.whole(k, ms);
    const { all } = this;
    if (all.length > KEEP) {
      /* the film may still have the time before this one in it, but not the
       * time before the last */
      const last = all.findLastIndex((h, i) => h.whole && h.k === k && i < all.length - 1);
      this.all = all.filter((h, i) => h.k !== k || i >= last);
    }
  }
}
