/*
 * site.js: a map somebody made, made ready to be driven on: its ground, its
 * walls, the ways round it and the way that is picked. Pure: no Three.js, no
 * DOM. It is built when somebody gets in and not before, and is what both car
 * games here are given (./drift.js, ./race.js).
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

import { courseOf } from '../drift/course.js';
import { Ground, Sides } from './world.js';
import { waysOf } from './ways.js';
import {
  Paved, boxOf, gatesOf, lieOf, lies, roadsOf,
} from './read.js';

export class Site {
  /*
   * `m`: { id, name, doc, colliders, spawn, groundId, traffic, race, land }.
   * `race` is a track from the track builder, whose field stands in a wider
   * paddock; `land(x, z)` its ground, null for flat.
   */
  constructor(m) {
    this.id = m.id;
    this.name = m.name || 'This map';
    this.doc = m.doc;
    this.race = Boolean(m.race);
    this.ground = new Ground(m.colliders, { land: m.land || null });
    this.sides = new Sides(this.ground, m.colliders);
    this.sides.level = (x, z) => this.ground.floor(x, z);
    const { gates, spawn } = gatesOf(m.doc);
    this.box = boxOf(m.doc.field, this.race);
    this.roads = this.race ? [] : roadsOf(m.doc, m.traffic);
    const found = waysOf({
      id: m.doc.id || m.id || '', ground: this.ground, sides: this.sides, box: this.box, spawn: m.spawn || spawn, roads: this.roads, gates,
    });
    this.start = found.start;
    this.found = found;
    this.off = lieOf(m.groundId);
    this.raceAt = found.race;
    this.trialAt = found.trial;
    this.ways = found.ways;
    if (this.race) {
      this.ways.forEach((w) => {
        w.name = w.kind === 'lap' ? 'Round the track' : w.name;
      });
    }
    this.at = -1;
    this.pick(0);
  }

  /* Whether a car can be put down here at all. */
  get ok() {
    return Boolean(this.start || this.ways.length);
  }

  /* Whether a race car has a lap here, with others or alone. */
  get raceable() {
    return this.trialAt >= 0;
  }

  get why() {
    return this.found.why;
  }

  /* What is paved while way `i` is the one that is driven: the map's own
   * roads, and that one if it had to be laid. */
  pick(i) {
    const w = this.ways[i] || null;
    if (this.at === i && this.paved) {
      return w;
    }
    this.at = i;
    const P = new Paved();
    for (const r of this.roads) {
      P.add(r.pts, r.closed, r.width / 2);
    }
    if (w && w.kind !== 'road') {
      P.add(w.pts, w.closed, w.half);
    }
    this.paved = P;
    this.lie = lies(P, this.off);
    return w;
  }

  /* What one car stands on. */
  tyres() {
    return { ground: this.ground.tyres((x, z, o) => this.lie(x, z, o)) };
  }

  /* What a best here is kept under: the map, and the line itself, so a map
   * that was edited since does not hold a new road to an old road's score. */
  key(i) {
    const w = this.ways[i];
    if (!w) {
      return this.id;
    }
    let h = 2166136261;
    for (const p of w.pts) {
      h = Math.imul(h ^ Math.round(p.x * 2), 16777619);
      h = Math.imul(h ^ Math.round(p.z * 2), 16777619);
    }
    return `${this.id}:${w.kind}-${(h >>> 0).toString(36)}`;
  }

  /* A way as the drift game's course, or the ground a car stands on where
   * there is none: a few metres to be put down on and nothing to judge. */
  course(i) {
    const w = this.pick(i);
    if (w) {
      const C = courseOf(w.pts, {
        id: this.key(i), name: this.name, closed: w.closed, half: w.half,
      });
      C.part = w.name;
      C.way = w;
      return C;
    }
    const s = this.start;
    const long = Math.max(8, Math.min(24, s.room - 3));
    const C = courseOf([{ x: s.x, z: s.z }, { x: s.x + s.hx * long, z: s.z + s.hz * long }], {
      id: this.id, name: this.name, closed: false, half: 2.4, start: 0,
    });
    C.part = 'Free drive';
    C.none = true;
    return C;
  }

  /* Whether a car has left the map: over the edge of what was built, or
   * under all of it. */
  gone(x, y, z) {
    const b = this.box;
    const past = this.race ? 260 : 60;
    return !(x > b.x0 - past && x < b.x1 + past && z > b.z0 - past && z < b.z1 + past) || y < this.ground.open(x, z) - 3;
  }
}

/*
 * THE LAST GOOD PLACE. A car is remembered every so often where it stands on
 * its wheels with nothing against it, and put back there when it is stuck, on
 * its side, or gone. Three are kept, so one that was good and led straight to
 * the trouble is not the only one.
 */
export class Back {
  constructor(site) {
    this.site = site;
    this.list = [];
    this.t = 0;
    this.last = 0;
  }

  clear() {
    this.list.length = 0;
    this.t = 0;
  }

  /* Once a look: `hit` whether it is touching anything. */
  see(dt, car, hit) {
    this.t += dt;
    if (this.t < 0.7 || hit || car.air || Math.abs(car.pitch) > 0.3 || Math.abs(car.roll) > 0.3 || Math.abs(car.heave) > 0.15) {
      return;
    }
    const L = this.list[this.list.length - 1];
    if (L && (L.x - car.x) ** 2 + (L.z - car.z) ** 2 < 36) {
      return;
    }
    /* with room all round, or it is no place to be put */
    const S = this.site.sides.at(car.y);
    for (let q = 0; q < 4; q += 1) {
      const ux = q < 2 ? car.hx : -car.hz;
      const uz = q < 2 ? car.hz : car.hx;
      const s = q % 2 ? -1 : 1;
      if (S.ray(car.x, car.z, ux * s, uz * s, 4) < (q < 2 ? 2.7 : 1.5)) {
        return;
      }
    }
    this.t = 0;
    this.list.push({
      x: car.x, z: car.z, y: car.y, hx: car.hx, hz: car.hz,
    });
    if (this.list.length > 4) {
      this.list.shift();
    }
  }

  /* The place to go back to from where the car is: the newest that is a few
   * metres off, or the start. */
  take(car, clock) {
    const again = clock - this.last < 6000;
    this.last = clock;
    for (;;) {
      const L = this.list.pop();
      if (!L) {
        return null;
      }
      const near = (L.x - car.x) ** 2 + (L.z - car.z) ** 2 < 9 && Math.abs(L.y - car.y) < 1;
      if (!near && !again) {
        this.list.push(L);
        return L;
      }
      if (again) {
        const M = this.list[this.list.length - 1];
        return M || L;
      }
    }
  }
}
