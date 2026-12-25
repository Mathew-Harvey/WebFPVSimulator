/*
 * riders.js: who is on the hill for a pilot to film, and when. Pure: no
 * Three.js, so the Node check reads the same numbers the browser draws and the
 * camera judge scores (scripts/downhill-check.js).
 *
 * WHAT THEY DO is in film/ID.js, ten runs a track that were ridden by the
 * game's own bike, and ./filmed.js plays them. This is the timetable.
 *
 * ONE RIDER AT A TIME, against the clock: the owner, 2026-12-23, "one rider
 * at a time only, its a time trial". So a rider stands at the gate, drops
 * in, and has the hill to themselves until they have crossed the line and
 * stopped, and only then does the next one roll up to the gate. There are two
 * bikes to draw that with, by turns.
 *
 * A TAKE IS A RUN, from the gate to the line and a moment after, so it is as
 * long as that rider takes over it. And the next take is the next rider's
 * (`turn`): it used to be the same one, on the same line, every time.
 *
 * WHERE A RIDER IS is a pure function of the lap clock, so the same flight
 * meets the same rider on every machine, and the craft meets them as boxes, as
 * it does a circuit's cars (../gtring/driven.js).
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

import { courseOf } from './course.js';
import { groundOf } from './ground.js';
import { playedOf } from './filmed.js';
import { boxesOf } from '../gtring/driven.js';

/* A rider's solid, metres: wheel to wheel, bar to bar, ground to helmet. */
export const BIKE = { length: 1.8, width: 0.75, height: 1.7 };

/* How many bikes there are to draw them with, and who they are: [name, bike
 * frame, jersey]. A run in film/ID.js says which of them rode it, and how each
 * of them rides is MANNERS in scripts/lib/bikerider.js. */
export const RIDERS = 2;
export const WHO = [
  ['Kaito', 'dhOrange', 'dhNavy'], ['Rin', 'dhTeal', 'dhYellow'], ['Sora', 'dhRed', 'dhWhite'], ['Haru', 'dhLime', 'dhPurple'], ['Mei', 'dhWhite', 'dhRed'],
];
/* and what is on their plates at a race day */
export const NUMBERS = ['3', '8', '14', '5', '11'];
/* From the lap clock's nought to the first rider dropping in, seconds: time
 * for whoever is filming to be off the deck and beside the gate. And how long
 * the hill is empty between one rider stopping and the next dropping in. */
export const LEAD = 4;
export const REST = 7;
/* How long the take runs on after the line, seconds. */
const TAIL = 1.5;

/* A fixed integer hash to [0, 1). */
export function hash01(a, b, c) {
  let h = Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca77) ^ Math.imul(c | 0, 0xc2b2ae3d);
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/*
 * The riders of course `id`, by `film`, its film/ID.js: {
 *   course, traffic (what the shell asks a map with cars for), riders: [{
 *   slot, number, name, livery, element }],
 *   driven    what the shell plays them by: { poses(clock, out), seat, ... }
 *   ride(pose, out)      a pose's rider, as below
 *   rideAt(run, t, out)  the same, t ms into a run
 *   posed(poses)         the poses as the camera judge has them
 *   turn(n), takeMs()    whose take is next, by the take, and how long it is
 *   longestMs            the longest of them
 *   runs, order          every run there is, and the timetable: [{ run, from }]
 * }
 *
 * A RIDE:
 *   on      there to be drawn
 *   s, d    how far down the course, and to the left of the middle
 *   x, y, z, hx, hz   where the wheels are and which way the course goes there
 *   vx, vy, vz, v     how fast it goes
 *   pitch, roll, yaw  nose up, lean to the left, and tail out to the right, rad
 *   air     0 on the ground, else how far through the flight, 0 to 1
 *   whip, lay, steer, load, brake, pedal   the rider's own, ./bikes.js
 *   down, fell, up    ms left of a fall, the fall, and how far up again, 0 to 1
 *   who, run          which of WHO, which run
 *   still   standing: at the gate before a run, or in the arena after one
 */
export function ridersOf(id, film, slots = 64) {
  const course = courseOf(id);
  const ground = groundOf(id);
  const { runs, at } = playedOf(course, film);
  const N = runs.length;
  let nth = 0;
  let from = [];
  let loop = 0;
  function turn(n) {
    nth = ((n % N) + N) % N;
    from = [LEAD * 1000];
    for (let k = 0; k < N; k += 1) {
      from.push(from[k] + runs[(nth + k) % N].len + REST * 1000);
    }
    loop = from[N] - from[0];
  }
  turn(0);

  /* WHO IS WHERE at `clock`: the one on the hill or next to be, by how many
   * before, and how far into that run it is, less than nought at the gate. */
  const now = { clock: -1, nth: -1, k: 0, t: 0 };
  function find(clock) {
    if (now.clock === clock && now.nth === nth) {
      return now;
    }
    now.clock = clock;
    now.nth = nth;
    const laps = clock < from[0] ? 0 : Math.floor((clock - from[0]) / loop);
    const t = clock - laps * loop;
    let k = 0;
    while (k < N - 1 && t >= from[k + 1]) {
      k += 1;
    }
    now.k = laps * N + k;
    now.t = t - from[k];
    return now;
  }
  const riders = [];
  for (let k = 0; k < RIDERS; k += 1) {
    riders.push({
      slot: k, number: k + 1, name: WHO[k][0], livery: WHO[k].slice(1), element: `${id}-rider-${k}`, length: BIKE.length, width: BIKE.width, height: BIKE.height,
    });
  }

  const R0 = {};
  /* slot's own at `clock`, into a pose of src/game/plantworld.js: which run it is
   * and how far in go with it, for `ride` to draw it by */
  function pose(c, clock, o) {
    const w = find(clock);
    let { k, t } = w;
    if (((k % RIDERS) + RIDERS) % RIDERS !== c.slot) {
      /* the other bike: next at the gate once this one is down, and until
       * then nowhere, or before anybody is down */
      k += 1;
      t = -1;
      if (w.t < runs[(nth + w.k) % N].len) {
        o.on = false;
        return o;
      }
    }
    o.run = (nth + k) % N;
    o.t = t;
    o.turn = k;
    const q = at(o.run, t, R0);
    o.on = true;
    o.x = q.x;
    o.y = q.y;
    o.z = q.z;
    const fast = Math.sqrt(q.vx * q.vx + q.vz * q.vz);
    const slow = fast < 1;
    o.hx = slow ? q.hx : q.vx / fast;
    o.hz = slow ? q.hz : q.vz / fast;
    o.tx = o.hx;
    o.tz = o.hz;
    /* a turn about up, for a model built nose along -z */
    const cs = -o.hz;
    o.qx = 0;
    o.qy = Math.sqrt(Math.max(0, (1 - cs) / 2)) * (o.hx > 0 ? -1 : 1);
    o.qz = 0;
    o.qw = Math.sqrt(Math.max(0, (1 + cs) / 2));
    o.vx = q.vx;
    o.vy = q.vy;
    o.vz = q.vz;
    o.speed = fast;
    o.distance = q.s;
    o.yawRate = 0;
    o.curvature = 0;
    o.slip = 0;
    return o;
  }

  function ride(p, out) {
    if (!p || !p.on || p.run === undefined) {
      out.on = false;
      out.air = 0;
      return out;
    }
    at(p.run, p.t, out);
    out.run = p.run;
    out.who = runs[p.run].who;
    return out;
  }

  const boxes = boxesOf(riders, pose, slots);
  const driven = {
    ...boxes,
    count: RIDERS,
    poses(clock, out) {
      for (let m = 0; m < out.length; m += 1) {
        out[m].on = false;
      }
      for (const r of riders) {
        pose(r, clock, out[r.slot]);
      }
    },
  };

  /* The poses where the riders are drawn, for the camera judge: off (not to
   * be filmed) while they stand in the arena. */
  const scratch = [];
  const seen = {};
  function posed(poses) {
    for (let m = 0; m < poses.length; m += 1) {
      const p = poses[m];
      let q = scratch[m];
      if (!q) {
        q = {
          on: false, x: 0, y: 0, z: 0, hx: 0, hz: 0, tx: 0, tz: 0, vx: 0, vy: 0, vz: 0, speed: 0, distance: 0, yawRate: 0, curvature: 0, slip: 0,
        };
        scratch[m] = q;
      }
      q.on = Boolean(p && p.on);
      if (!q.on) {
        continue;
      }
      Object.assign(q, p);
      if (m < RIDERS && p.run !== undefined) {
        ride(p, seen);
        q.on = !(seen.still && seen.s > course.finishS);
        q.slip = seen.yaw;
      }
    }
    return scratch;
  }

  const takeOf = (r) => Math.round(LEAD * 1000 + r.over + TAIL * 1000);
  return {
    course,
    ground,
    traffic: {
      roads: [], vehicles: [], problems: [], drawn: [], field: null,
    },
    riders,
    driven,
    ride,
    rideAt: at,
    posed,
    turn,
    takeMs: () => takeOf(runs[nth]),
    longestMs: runs.reduce((m, r) => Math.max(m, takeOf(r)), 0),
    runs,
    order: () => Array.from({ length: N }, (_, k) => ({ run: (nth + k) % N, from: from[k] })),
  };
}
