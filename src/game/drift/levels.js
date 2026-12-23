/*
 * levels.js: three rivals a clear step apart on a road nobody has driven yet.
 * Pure: no Three.js, no DOM.
 *
 * The three of ./bot.js are a step apart by their own numbers on most roads,
 * and the roads that ship on which they are not have been driven by a check
 * and written down there (LEVELS). A road a pilot made cannot have been. So it
 * is driven here, when it is loaded: the three drive it, unseen, in the three
 * cars, and are marked as anybody is; and where the Legend does not beat the
 * Pro and the Pro the Rookie by enough, others are tried until they do.
 *
 * IT IS NEVER IN ANYBODY'S WAY. run(ms) does that much of it and comes back,
 * a few milliseconds a frame, and only while the garage is open. What was found
 * is for the caller to keep, and a road that is changed is another road.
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
 *
 *
 *   new Levels(C, seat)   `seat(car)` is a car of that name on the road, on
 *                         its own: { car, contact, hit, judge, on, went } with
 *                         seat(s, d) and place(), an Entry of ./drive.js
 *     run(ms)             that much of the work; true when there is no more
 *     found               null while it is at it, [] where the three are apart
 *                         as they stand, or what they drive by: [angle, pace,
 *                         line] for each
 *     tried, gaps         how many were tried, and how far apart it left them
 *   roadKey(C)            the road, by its shape
 */

import { CAR_STEP } from '../../car/carmodel.js';
import { DRIFT_CARS } from '../../car/specs-drift.js';
import { DriftBot, SKILLS, planOf } from './bot.js';

/* marks: how far apart is far enough, the most that is still a rival, and the
 * least a run is worth that can be shown to anybody */
const APART = 6;
const FAR = 13;
const LEAST = 34;
/* a Legend this good leaves room for the two under them */
const FINE = 70;
/* steps of the car between two looks at the clock: about a fifth of a ms */
const SLICE = 48;
const JUDGED = 8;

/* what each of the three is tried with, the likeliest first */
const TRIES = [
  [[0.42, 0.98, 0.3], [0.5, 0.95, 0.4], [0.48, 0.9, 0.2], [0.54, 0.88, 0.3], [0.58, 0.9, 0.3], [0.47, 1.05, 0.5], [0.54, 0.95, 0.6], [0.46, 0.82, 0.5], [0.42, 0.88, 0.1], [0.5, 0.8, 0.1]],
  [[0.6, 0.96, 0.5], [0.56, 1.05, 0.8], [0.7, 0.98, 0.8], [0.62, 0.98, 0.8], [0.66, 0.9, 0.7], [0.66, 0.98, 0.6], [0.6, 1.07, 0.2], [0.56, 0.94, 0.5], [0.6, 0.88, 0.6], [0.54, 0.86, 0.4]],
  [[0.8, 1.2, 0.8], [0.9, 1.13, 0.7], [0.84, 0.98, 0.8], [0.84, 1.1, 0.9], [0.7, 1.16, 1.3], [0.84, 1.01, 1], [0.78, 1.08, 1], [0.78, 0.96, 1], [0.9, 0.98, 1]],
];

export function roadKey(C) {
  let h = 2166136261;
  for (let i = 0; i < C.n; i += 3) {
    h = Math.imul(h ^ (Math.round(C.x[i] * 10) + Math.round(C.z[i] * 10) * 7919), 16777619);
  }
  return `${C.id} ${Math.round(C.length)} ${(h >>> 0).toString(36)}`;
}

export class Levels {
  constructor(C, seat, now = () => performance.now()) {
    this.C = C;
    this.seat = seat;
    this.now = now;
    this.found = null;
    this.tried = 0;
    this.gaps = [];
    this.cars = Object.keys(DRIFT_CARS);
    this.work = this.all();
  }

  run(ms) {
    const till = this.now() + ms;
    while (this.found === null && this.now() < till) {
      this.work.next();
    }
    return this.found !== null;
  }

  /* One of them round it in one car: the mark, or -1 for a run nobody would
   * call one. */
  * drive(id, plan) {
    const { C } = this;
    const e = this.seat(id);
    const { car } = e;
    car.auto = true;
    e.seat(C.startS, 0);
    e.judge.reset();
    const bot = new DriftBot(C, plan, 3);
    const most = (C.runLength / 7 + 12) / CAR_STEP;
    let hard = 0;
    for (let n = 0; n < most && e.went < C.runLength; n += 1) {
      if (n % 2 === 0) {
        bot.drive(CAR_STEP * 2, car);
      }
      car.step(CAR_STEP, bot.input);
      if (n % 2 === 0) {
        e.contact.car1(car, e.hit);
      }
      if (n % JUDGED === 0) {
        e.place();
        hard += e.hit.v > 2.5 ? 1 : 0;
        e.judge.step(CAR_STEP * JUDGED, car, e.on, e.hit, 9, null, e.went);
        e.judge.events.length = 0;
        e.hit.v = 0;
        e.hit.n = 0;
        e.hit.rub = 0;
        if (hard || bot.lost || e.judge.spins) {
          return -1;
        }
      }
      if (n % SLICE === 0) {
        yield;
      }
    }
    if (e.went < C.runLength) {
      return -1;
    }
    e.judge.bank();
    return e.judge.verdict(C.laps, 1).total;
  }

  /* The mean of the three cars, or null where one of them cannot. */
  * mark(T, skill) {
    this.tried += 1;
    const [angle, pace, line] = T;
    const plan = planOf(this.C, { ...SKILLS[skill], angle, pace, line });
    yield;
    let sum = 0;
    for (const id of this.cars) {
      const m = yield* this.drive(id, plan);
      if (m < LEAST) {
        return null;
      }
      sum += m / this.cars.length;
    }
    return { T, sum };
  }

  * all() {
    const own = [];
    for (let k = 0; k < 3; k += 1) {
      const S = SKILLS[k];
      own.push(yield* this.mark([S.angle, S.pace, S.line], k));
    }
    const apart = (a, b) => Boolean(a && b) && b.sum - a.sum >= APART;
    if (apart(own[0], own[1]) && apart(own[1], own[2])) {
      this.gaps = [own[1].sum - own[0].sum, own[2].sum - own[1].sum];
      this.found = [];
      return;
    }
    /* the best there is of the Legend, and then under them */
    const tops = own[2] ? [own[2]] : [];
    for (const T of TRIES[2]) {
      if (tops.some((q) => q.sum >= FINE)) {
        break;
      }
      const q = yield* this.mark(T, 2);
      if (q) {
        tops.push(q);
      }
    }
    const top = tops.sort((a, b) => b.sum - a.sum)[0];
    const lists = [own[0] ? [own[0]] : [], own[1] ? [own[1]] : []];
    let best = null;
    const look = () => {
      for (const m of lists[1]) {
        for (const l of lists[0]) {
          const up = top.sum - m.sum;
          const down = m.sum - l.sum;
          const v = Math.min(up, down, APART + 2) * 10 - Math.abs(up - 9) - Math.abs(down - 9);
          if (!best || v > best.v) {
            best = { v, m, l, up, down };
          }
        }
      }
      return Boolean(best) && best.up >= APART && best.down >= APART && best.up < FAR && best.down < FAR;
    };
    for (let i = 0; top && i < TRIES[0].length && !look(); i += 1) {
      for (const k of [1, 0]) {
        const q = yield* this.mark(TRIES[k][i], k);
        if (q) {
          lists[k].push(q);
        }
      }
    }
    if (top) {
      look();
    }
    this.gaps = best ? [best.down, best.up] : [];
    this.found = best ? [best.l.T, best.m.T, top.T] : [];
  }
}
