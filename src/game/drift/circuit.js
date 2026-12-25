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

import { mapById } from '../../maps/registry.js';
import { tyreGround } from '../../maps/gtring/ground.js';
import { carsAt } from '../../maps/gtring/venue.js';
import { CIRCUITS } from '../../maps/gtring/circuits.js';
import { VENUES } from '../../maps/gtring/venues.js';
import { CarFx, rubber, smokeIn } from '../../car/fx.js';
import { driftersOf } from './attach.js';
import { Drive } from './drive.js';
import {
  STRETCHES, circuitCourse, circuitWalls, stretchId,
} from './stretches.js';

/* How high what stands along the road is, with a hand's width over it. */
const BOARD = 1.45;

/*
 * THE LIGHT IT IS DRIVEN IN, picked on the set up page: the hours a circuit
 * has (../../maps/gtring/hours.js), with a full moon for a night, which shows
 * a road to somebody who is alone on it. `list` is what there is here: a place
 * that is only flown after dark has that for its own, and not twice. `set`
 * turns the place to one and says what a car is lit by in it and what its
 * smoke is coloured.
 */
const HOURS = ['own', 'midday', 'overcast', 'dusk', 'moonlit'];
const SAME = { floodlit: 'dusk', moonlit: 'moonlit' };
const DUSK = { light: 0xf0cdb8, shade: 0x84709e, ink: 0x2a2438 };
function hoursFor(dh, own) {
  if (!dh.hours) {
    return null;
  }
  const home = (VENUES[dh.id] || {}).hour || 'own';
  return {
    list: HOURS.filter((h) => h !== SAME[home]),
    /* a race may have left it in its own */
    now: dh.hours.hour === home ? 'own' : '',
    set(hour) {
      this.now = hour;
      dh.hours.set(hour === 'own' ? home : hour);
      const T = dh.hours.sky;
      if (hour === 'own') {
        return { light: own, smoke: smokeIn(own.night) };
      }
      return {
        light: carsAt(T),
        smoke: hour === 'dusk' ? DUSK : smokeIn(T.coat ? 2.2 : 0),
      };
    },
  };
}

/* A circuit's `map.downhill`, as the drift game asks for one. */
export function driftOf(dh, map) {
  const low = dh.quality === 'low';
  const { name } = map;
  /* The map's own sight is of its trees and stands. A lens a step behind a
   * hoarding sees the back of the hoarding, so what stands along the road is
   * asked for as well: a line of sight goes over it or it is not one. */
  let walls = null;
  const overWalls = (a, b) => {
    const dx = b[0] - a[0];
    const dz = b[2] - a[2];
    const L = Math.sqrt(dx * dx + dz * dz);
    for (let went = 0, n = 0; walls && n < 4 && went < L; n += 1) {
      const x = a[0] + (dx * went) / L;
      const z = a[2] + (dz * went) / L;
      went += walls.ray(x, z, dx / L, dz / L, L - went);
      if (went >= L) {
        break;
      }
      const u = went / L;
      if (a[1] + (b[1] - a[1]) * u < dh.ground.floor(a[0] + dx * u, a[2] + dz * u) + BOARD) {
        return false;
      }
      went += 0.6;
    }
    return true;
  };
  const { tones = {}, behind, litter } = VENUES[dh.id] || {};
  const own = map.light || { sky: map.sky.mid, low: 0x5d5a74, sun: 0xfff0cf };
  return {
    kind: 'drift',
    /* what is round it, for the drawing in the driver's mirrors */
    land: { leaf: tones.leaf, turf: tones.grass && tones.grass[0], kind: behind },
    id: dh.id,
    course: { name },
    litter,
    view: (CIRCUITS[dh.id] || {}).lens,
    map,
    quality: dh.quality,
    light: { ...own, cheap: low },
    hours: hoursFor(dh, own),
    /* the race's own cars are out of the way while this one is out */
    carSet: { hide: (on) => dh.bikes.race(on, -1, []) },
    guests: driftersOf(dh, map).guests,
    self: dh.self,
    /* where the people are: in knots, to be heard, and one by one */
    crowds: dh.crowds,
    seats: dh.seats,
    clear: (a, b) => dh.clear(a, b) && overWalls(a, b),
    shadows: dh.shadows,
    fxFor: (most) => {
      const fx = new CarFx({
        ...smokeIn(own.night), most, skids: true, ribs: rubber(most),
      });
      if (dh.veil) {
        dh.veil(fx);
      }
      return fx;
    },
    floor: (x, z) => dh.ground.floor(x, z),
    tyres: () => ({ ground: tyreGround() }),
    /* every circuit there is, for the set up page's row: what it is called,
     * its stretches, and what the best on one is kept under */
    tracks: Object.keys(STRETCHES).filter((id) => mapById(id).id === id).map((id) => ({
      id,
      name: mapById(id).name,
      parts: STRETCHES[id].map((s) => s[0]),
      best: STRETCHES[id].map((s) => stretchId(id, s)),
    })),
    parts: STRETCHES[dh.id].map((s) => s[0]),
    /* a drift place has no race on it to go over to */
    only: Boolean(dh.only),
    courseFor: (which, from) => circuitCourse(dh.id, name, which, from),
    wallsFor: (C) => {
      walls = circuitWalls(C);
      return walls;
    },
  };
}

/* The class src/main.js is given for a circuit's drift cars. */
export function circuitDrive(map) {
  return class extends Drive {
    constructor(dh, root, env) {
      super(driftOf(dh, map), root, env);
      /* for the lamps of a place that is dark: whose they are */
      dh.wheel = this;
    }
  };
}
