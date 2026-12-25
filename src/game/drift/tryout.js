/*
 * tryout.js: a battle nobody sees, driven while the set up page is up.
 *
 * The browser makes a function quick by watching it run, and throws that away
 * the first time it meets something new: a wheel that slides, a bend, a car
 * alongside. All of that is new in the seconds after GO, which is when a late
 * picture is felt the most: the first battle on a page took three times what
 * the third did for its first ten seconds. So the first battle is this one, two
 * cars of nobody's on the road that is about to be driven, a few thousandths of
 * a second of it with each picture of the page. (The circuits do the same with
 * a race, ../gt/gt.js.)
 *
 *   T = new Tryout(D, plan)     the game, and how its bots mean to drive
 *   T.go(ms)                    that much of it, false once there is no more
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

import { CAR_STEP } from '../../car/carmodel.js';
import { DriftBot } from './bot.js';
import { carToCar } from './contact.js';
import { wrapS } from './course.js';
import { Help } from './help.js';

/* how much of it, steps, which is twenty five seconds */
const STEPS = 12000;
/* and where it is begun again, so that it is mostly bends */
const AGAIN = 4000;

export class Tryout {
  constructor(D, plan) {
    const { C } = D;
    this.C = C;
    this.n = 0;
    this.one = D.spare(D.prefs.car);
    this.two = D.spare(D.prefs.car === 'v8' ? 'r32' : 'v8');
    this.bot = new DriftBot(C, plan, 11);
    this.pal = new DriftBot(C, plan, 12);
    this.help = new Help(C);
    this.ask = {
      throttle: 1, brake: 0, steer: 0, hand: 0,
    };
    this.lead = {};
  }

  seat() {
    const s = this.C.startS + (this.n / STEPS) * this.C.length;
    this.one.seat(wrapS(this.C, s), 0, 14);
    this.two.seat(wrapS(this.C, s + 9), 0, 14);
    this.bot.reset();
    this.pal.reset();
  }

  go(ms) {
    const {
      C, one, two, ask, lead,
    } = this;
    const till = performance.now() + ms;
    while (this.n < STEPS) {
      if (this.n % AGAIN === 0) {
        this.seat();
      }
      this.n += 1;
      if (this.n % 2 === 0) {
        const a = two.car;
        lead.x = a.x;
        lead.z = a.z;
        lead.vx = a.vx;
        lead.vz = a.vz;
        lead.s = two.on.s;
        lead.d = two.on.d;
        lead.slip = a.slip;
        lead.gap = 9;
        lead.passed = false;
        /* a hand on the keys of one, by its bot and by the help in turn */
        const q = this.bot.drive(CAR_STEP * 2, one.car, lead, null);
        ask.throttle = q.throttle > 0.3 ? 1 : 0;
        ask.steer = Math.abs(q.steer) > 0.2 ? Math.sign(q.steer) : 0;
        ask.hand = q.hand > 0.5 ? 1 : 0;
        const o = this.n % AGAIN < AGAIN / 2 ? this.help.step(CAR_STEP * 2, one.car, ask, lead) : q;
        one.input.throttle = o.throttle;
        one.input.brake = o.brake;
        one.input.steer = o.steer;
        one.input.hand = o.hand;
        const p = this.pal.drive(CAR_STEP * 2, a, null, null);
        two.input.throttle = p.throttle;
        two.input.brake = p.brake;
        two.input.steer = p.steer;
        two.input.hand = p.hand;
        two.input.clutch = p.clutch;
      }
      one.car.step(CAR_STEP, one.input);
      two.car.step(CAR_STEP, two.input);
      if (this.n % 2 === 0) {
        one.contact.car1(one.car, one.hit);
        two.contact.car1(two.car, two.hit);
        carToCar(one.car, two.car, one.hit, two.hit);
      }
      if (this.n % 8 === 0) {
        one.place();
        two.place();
        one.judge.step(CAR_STEP * 8, one.car, one.on, null, 9, lead, one.went);
        two.judge.step(CAR_STEP * 8, two.car, two.on, null, 9, null, two.went);
        one.posed();
        two.posed();
        if (performance.now() > till) {
          return true;
        }
      }
    }
    return false;
  }
}
