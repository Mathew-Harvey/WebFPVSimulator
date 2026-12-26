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
 *   k.friend(c, dt, ms, vy)            a friend's car, once a frame, and how
 *                                      fast it is rising, m/s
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


import * as THREE from 'three';
import { crush } from '../../car/carcontact.js';
import { isOver, standOf } from '../../car/drawncar.js';

/* m/s2: three times what brakes and slicks can do. And the least it has to
 * have lost, m/s, to have been a crash and not the wire. */
const JOLT = 48;
const LOST = 2.5;
/* One that is on its way over comes down as well as stops, and that is less
 * of a jolt than a wall is. */
const JOLT_OVER = 24;
/* half a car's length, height and width, and how high its middle is, m */
const HALF = [2.3, 0.6, 1];
const MIDDLE = 0.6;
const Q = new THREE.Quaternion();
const V = new THREE.Vector3();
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
    const { mass, cg } = c.spec;
    const T = c.model && c.model.tumble;
    const nx = e.nx * way;
    const nz = e.nz * way;
    const by = e.push / mass;
    const h = {
      k: c.k,
      ms,
      x: dx * c.hx + dz * c.hz,
      y: 0.48,
      z: dz * c.hx - dx * c.hz,
      nx: nx * c.hx + nz * c.hz,
      ny: 0,
      nz: nz * c.hx - nx * c.hz,
      hard: crush(e.push, e.hard, mass, e.other ? 2 : 1),
      scrape: e.scrape || 0,
      /* what was bolted to it goes on as the car was going before that */
      vx: c.vx - nx * by,
      vz: c.vz - nz * by,
      w: c.model ? c.model.yawRate : 0,
    };
    if (T && T.on) {
      /* over: every way about, and it may be the road that hit it */
      const { r, c: q } = T;
      const ex = e.x - q[0];
      const ey = e.y - q[1];
      const ez = e.z - q[2];
      const up = e.road ? 1 : 0;
      const px = e.road ? 0 : nx;
      const pz = e.road ? 0 : nz;
      h.x = ex * r[0] + ey * r[1] + ez * r[2];
      h.y = ex * r[3] + ey * r[4] + ez * r[5] + cg;
      h.z = ex * r[6] + ey * r[7] + ez * r[8];
      h.nx = px * r[0] + up * r[1] + pz * r[2];
      h.ny = px * r[3] + up * r[4] + pz * r[5];
      h.nz = px * r[6] + up * r[7] + pz * r[8];
    }
    this.knock(h);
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

  friend(c, dt, ms, vy = 0) {
    const q = c.felt || (c.felt = {
      vx: c.vx, vy, vz: c.vz, dx: 0, dy: 0, dz: 0, back: c.seenBack, deaf: ms + 1000,
    });
    const b = this.cars.bikes[c.k];
    const over = b && isOver(b.pose);
    const ax = c.vx - q.vx;
    const ay = over ? vy - q.vy : 0;
    const az = c.vz - q.vz;
    q.vx = c.vx;
    q.vy = vy;
    q.vz = c.vz;
    if (q.back !== c.seenBack) {
      /* put back on the road, which is not a crash */
      q.back = c.seenBack;
      q.deaf = ms + 1000;
    }
    if (ms < q.deaf || !(dt > 0)) {
      q.dx = 0;
      q.dy = 0;
      q.dz = 0;
      return;
    }
    if (Math.sqrt(ax * ax + ay * ay + az * az) > (over ? JOLT_OVER : JOLT) * dt) {
      q.dx += ax;
      q.dy += ay;
      q.dz += az;
      return;
    }
    const l = Math.sqrt(q.dx * q.dx + q.dy * q.dy + q.dz * q.dz);
    if (l > LOST && ms - (this.last.get(c.k) || 0) > 400) {
      const h = {
        k: c.k, ms, x: 0, y: 0.48, z: 0, nx: (q.dx * c.hx + q.dz * c.hz) / l, ny: 0, nz: (q.dz * c.hx - q.dx * c.hz) / l, hard: l, scrape: c.speed, vx: c.vx - q.dx, vz: c.vz - q.dz, w: 0,
      };
      if (over) {
        V.set(q.dx / l, q.dy / l, q.dz / l).applyQuaternion(standOf(b.pose, Q).invert());
        h.nx = V.x;
        h.ny = V.y;
        h.nz = V.z;
      }
      /* out of its middle, the way it was pushed from, as far as its side */
      const m = Math.max(Math.abs(h.nx) / HALF[0], over ? Math.abs(h.ny) / HALF[1] : 0, Math.abs(h.nz) / HALF[2]);
      h.x = -h.nx / m;
      h.z = -h.nz / m;
      if (over) {
        h.y = MIDDLE - h.ny / m;
      }
      this.knock(h);
    }
    q.dx = 0;
    q.dy = 0;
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
