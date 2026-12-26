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
import { HIT } from '../../car/carcontact.js';
import { RoadCars } from '../../car/roadcars.js';
import { veilInk } from '../../car/veil.js';
import { newHit } from '../drift/contact.js';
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
      this.traffic = RoadCars.of(made.carSet, made.traffic, {
        tyres: () => site.tyres(), walls: site.sides, floor: (x, z, y) => ground.under(x, z, y + 0.4),
      });
      this.struck = newHit();
      kit.seated(true);
    }

    /*
     * The map's own cars and vans, to be run into (../../car/roadcars.js). A
     * race with rivals has the road shut to them: a rival knows the line and
     * whoever is on it, and nothing of a van that comes the other way.
     */
    onRoad(dt) {
      const { race: R, traffic: T, log } = this;
      if (R !== this.roadOf) {
        this.roadOf = R;
        T.show(null);
        T.back(R.cars.some((c) => c.bot));
        R.road = (h) => this.meets(h);
      }
      if (log && !log.road) {
        /* and in the film of it, kept look by look with the rest */
        const { put, find } = log;
        log.road = [];
        log.put = (t, shot) => {
          put.call(log, t, shot);
          if (log.road.length < log.n) {
            log.road.push(T.save());
          }
        };
        log.find = (t, i) => {
          const k = find.call(log, t, i);
          const at = log.data[k * log.stride];
          const to = log.road[k + 1] ? log.data[(k + 1) * log.stride] : at;
          T.show(log.road[k], log.road[k + 1], to > at ? Math.min(1, Math.max(0, (t - at) / (to - at))) : 0);
          this.onFilm = true;
          return k;
        };
      }
      const all = this.abouts || (this.abouts = []);
      all.length = 0;
      all.push(this.player.model);
      for (const c of R.cars) {
        if (c.guest && c.on) {
          all.push(c);
        }
      }
      T.begin(dt, all);
    }

    /* once a tick of the race: they drive on, and whoever they meet is told */
    meets(h) {
      const { traffic: T, struck: H, player: c, race: R } = this;
      T.step(h);
      for (let i = 1; i < this.abouts.length; i += 1) {
        T.friend(this.abouts[i]);
      }
      if (c.free > 0) {
        /* just put back: whoever is there is driven out of, as a rival is */
        T.putDown();
        return;
      }
      H.v = 0;
      H.rub = 0;
      if (T.meet(c.model, H) && H.v > 0) {
        HIT.x = H.x;
        HIT.y = H.y;
        HIT.z = H.z;
        HIT.nx = H.nx;
        HIT.nz = H.nz;
        HIT.push = H.push;
        HIT.hard = H.v;
        HIT.scrape = H.rub;
        HIT.road = false;
        R.knock(c, null, H.v);
      }
    }

    frame(dtMs, ch, paused) {
      const { traffic } = this;
      this.onFilm = false;
      if (traffic && this.race && this.player && this.player.model) {
        this.onRoad(this.state === 'race' && !paused ? Math.min(0.1, dtMs / 1000) : 0);
      }
      super.frame(dtMs, ch, paused);
      if (traffic && !this.onFilm) {
        traffic.show(null);
      }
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
      if (this.traffic) {
        this.traffic.dispose();
      }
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
