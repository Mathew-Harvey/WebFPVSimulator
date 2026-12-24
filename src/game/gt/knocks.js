/*
 * WebFPVSimulator: who hit what in a GT race, for how the cars look after it.
 *
 * The race says where two things met and how hard (./race.js knock); the car
 * that is drawn is dented, scraped and pulled apart there (../../car/dents.js)
 * and what comes off it is thrown (../../car/loose.js). LOOKS ONLY: nothing
 * here is read back, so a race is the same race with it and without.
 *
 * Each one is written down with its time, and the film of the race mends
 * every car and knocks them again as it goes.
 *
 * A FRIEND'S CAR in a room is driven on their page, and all that comes over
 * the wire is where it is. It hit something if it lost more speed at once
 * than brakes and tyres can take off it, and what it hit is on the side that
 * it was pushed away from.
 *
 *   const k = new Knocks(cars, fx)     ../../maps/gtring/cars.js, ./trackfx.js
 *   k.start()                          a race begins: every car is whole
 *   k.brace(ks)                        and these are the ones in it
 *   k.hit(e, ms)                       a race's own 'hit'
 *   k.friend(c, dt, ms)                a friend's car, once a frame
 *   k.whole(n, ms)                     put back in practice: a new car
 *   k.play(ms)                         the film has got to here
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

/* m/s2: three times what brakes and slicks can do. And the least it has to
 * have lost, m/s, to have been a crash and not the wire. */
const JOLT = 48;
const LOST = 2.5;
/* A car leaning on a wall says so eight times a second. ms */
const RUB = 320;
/* A film that is wound on past a crash has it, but not the wing in the air. */
const JUST = 250;

export class Knocks {
  constructor(cars, fx) {
    this.cars = cars;
    this.fx = fx;
    this.all = [];
    this.last = new Map();
    this.at = 0;
    this.shown = 0;
  }

  start() {
    this.all = [];
    this.last.clear();
    this.mend();
  }

  brace(ks) {
    for (const k of ks) {
      this.cars.bikes[k].car.brace();
    }
  }

  mend() {
    for (const b of this.cars.bikes) {
      b.car.mend();
    }
    this.fx.loose.clear();
    this.at = 0;
    this.shown = 0;
  }

  hit(e, ms) {
    this.one(e.car, e, 1, ms);
    if (e.other) {
      this.one(e.other, e, -1, ms);
    }
  }

  /* `way` 1 for the one the push is written for, -1 for the other. */
  one(c, e, way, ms) {
    const dx = e.x - c.x;
    const dz = e.z - c.z;
    const { mass } = c.spec;
    const nx = e.nx * way;
    const nz = e.nz * way;
    const by = e.push / mass;
    this.knock({
      k: c.k,
      ms,
      x: dx * c.hx + dz * c.hz,
      z: dz * c.hx - dx * c.hz,
      nx: nx * c.hx + nz * c.hz,
      nz: nz * c.hx - nx * c.hz,
      hard: crush(e.push, e.hard, mass, e.other ? 2 : 1),
      scrape: e.scrape || 0,
      /* what was bolted to it goes on as the car was going before that */
      vx: c.vx - nx * by,
      vz: c.vz - nz * by,
      w: c.model ? c.model.yawRate : 0,
    });
  }

  knock(h) {
    const was = this.last.get(h.k) ?? -RUB;
    if (!this.cars.bikes[h.k] || (h.hard < 2 && h.ms - was < RUB)) {
      return;
    }
    this.last.set(h.k, h.ms);
    this.all.push(h);
    this.show(h, true);
  }

  show(h, now) {
    const b = this.cars.bikes[h.k];
    if (h.whole) {
      b.car.mend();
      return;
    }
    const gone = b.car.bump(h);
    if (now && b.on) {
      for (const name of gone) {
        this.fx.toss(b.car, name, h);
      }
    }
  }

  whole(k, ms) {
    this.all.push({ k, ms, whole: true });
    this.cars.bikes[k].car.mend();
  }

  friend(c, dt, ms) {
    const q = c.felt || (c.felt = {
      vx: c.vx, vz: c.vz, dx: 0, dz: 0, back: c.seenBack, deaf: ms + 1000,
    });
    const ax = c.vx - q.vx;
    const az = c.vz - q.vz;
    q.vx = c.vx;
    q.vz = c.vz;
    if (q.back !== c.seenBack) {
      /* put back on the road, which is not a crash */
      q.back = c.seenBack;
      q.deaf = ms + 1000;
    }
    if (ms < q.deaf || !(dt > 0)) {
      q.dx = 0;
      q.dz = 0;
      return;
    }
    if (Math.sqrt(ax * ax + az * az) > JOLT * dt) {
      q.dx += ax;
      q.dz += az;
      return;
    }
    const l = Math.sqrt(q.dx * q.dx + q.dz * q.dz);
    if (l > LOST && ms - (this.last.get(c.k) || 0) > 400) {
      const fx = (q.dx * c.hx + q.dz * c.hz) / l;
      const fz = (q.dz * c.hx - q.dx * c.hz) / l;
      const m = Math.max(Math.abs(fx) / 2.3, Math.abs(fz));
      this.knock({
        k: c.k, ms, x: -fx / m, z: -fz / m, nx: fx, nz: fz, hard: l, scrape: c.speed, vx: c.vx - q.dx, vz: c.vz - q.dz, w: 0,
      });
    }
    q.dx = 0;
    q.dz = 0;
  }

  play(ms) {
    if (ms < this.shown) {
      this.mend();
    }
    const { all } = this;
    while (this.at < all.length && all[this.at].ms <= ms) {
      const h = all[this.at];
      this.show(h, ms - h.ms < JUST);
      this.at += 1;
    }
    this.shown = ms;
  }
}
