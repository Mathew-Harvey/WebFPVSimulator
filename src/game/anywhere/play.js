/*
 * play.js: getting in, on a map a pilot made. Fetched when somebody does, or
 * when the first friend in a room turns up at the wheel.
 *
 * What is found of the map (./site.js) is found once and kept with it, and
 * both games are given the same: the drift cars (./drift.js) and the race cars
 * (./race.js). The friends' cars are drawn from here too.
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

import { lightFor } from '../drift/attach.js';
import { Site } from './site.js';

/* Half the shadow box while somebody drives, m. */
const NEAR = 46;

export class Kit {
  constructor(dh, map, made, own) {
    this.dh = dh;
    this.map = map;
    this.made = made;
    /* whether the map has drift cars of its own, and draws friends in them */
    this.own = own;
    this.site = null;
    this.cars = null;
    this.light = lightFor(made.look, dh.quality === 'low');
    this.wait = null;
  }

  /* The map as a car finds it, the first time it is asked for. */
  find() {
    if (!this.site) {
      const { map, made } = this;
      const { doc } = made;
      /* the ground of a track's paddock, which asks every length of its lap:
       * kept a metre apart (./world.js), and never the tables on it */
      let land = null;
      if (made.race) {
        land = (x, z) => {
          const h = map.height(x, z, -1e9);
          return map.height(x, z, h - 0.33);
        };
      }
      this.site = new Site({
        id: `m:${doc.id}`,
        name: doc.name,
        doc,
        colliders: map.colliders,
        spawn: map.spawn,
        groundId: made.race ? 'grass' : (made.look && made.look.groundId),
        traffic: made.traffic,
        race: made.race,
        land,
      });
    }
    return this.site;
  }

  play(wheels) {
    const site = this.find();
    if (!site.ok) {
      /* nowhere to put one down: said, and the quad is kept */
      this.dh.why = site.why;
      return null;
    }
    if (wheels === 'race' && site.raceable) {
      return import('./race.js').then((m) => m.raceHere(this));
    }
    /* asked for a race car where one has no lap: told why, in a drift car */
    this.refused = wheels === 'race';
    this.dh.wheels = '';
    return import('./drift.js').then((m) => m.driftHere(this));
  }

  /* The race cars, for whoever drives one here first: this page or a friend. */
  racers() {
    if (!this.cars) {
      this.wait = this.wait || import('./racers.js').then((m) => {
        this.cars = m.racersFor(this);
        return this.cars;
      });
    }
    return this.wait;
  }

  /* Somebody gets in, or out: what of the map is only one of theirs. */
  seated(on) {
    this.near(on);
    this.dh.cue(!on);
  }

  /*
   * THE SHADOWS OF A MAP ARE AS WIDE AS ITS VIEW, up to 160 m from edge to
   * edge, for somebody who sees it from the air. From the road that is a
   * blur under one's own car and a saw tooth under every balcony, so while
   * there is a driver the same picture is laid over the ground they can see
   * the shadows of. It holds fewer things, so it costs no more. The quad has
   * its own back when they get out.
   */
  near(on) {
    if (!this.box) {
      const sun = this.map.scene.children.find((o) => o.isDirectionalLight && o.castShadow);
      if (!sun) {
        return;
      }
      this.box = { lens: sun.shadow.camera, half: sun.shadow.camera.right };
    }
    const { lens, half } = this.box;
    const h = on ? Math.min(half, NEAR) : half;
    if (lens.right !== h) {
      lens.right = h;
      lens.top = h;
      lens.left = -h;
      lens.bottom = -h;
      lens.updateProjectionMatrix();
    }
  }

  /* Whether they are drawn: a name with no car under it is a name in the air. */
  guest(id, pose, handle, now, paint) {
    if (pose.spinning) {
      if (this.dh.drifters) {
        return this.dh.drifters.put(id, pose, handle, now, paint);
      }
      this.drifters();
      return false;
    }
    if (this.cars) {
      return this.cars.guestPut(id, pose, handle, now, ((pose.ride >> 6) & 1) | ((pose.ride >> 6) & 2)) >= 0;
    }
    this.racers().catch(() => {
      this.wait = null;
    });
    return false;
  }

  /* Friends in drift cars, on a map with none of its own. */
  drifters() {
    if (!this.dh.drifters && !this.asked) {
      this.asked = import('../drift/attach.js').then((m) => m.driftersOf(this.dh, { scene: this.map.scene, light: this.light }));
    }
    return this.asked || Promise.resolve(this.dh.drifters);
  }

  sweep(now) {
    if (this.cars) {
      this.cars.guestSweep(now);
    }
    if (!this.own && this.dh.drifters) {
      this.dh.drifters.sweep(now);
      this.dh.drifters.frame(now);
    }
  }

  dispose() {
    if (this.dh.drifters && !this.own) {
      this.dh.drifters.dispose();
    }
    if (this.cars) {
      this.cars.dispose();
    }
  }
}
