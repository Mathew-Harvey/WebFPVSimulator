/*
 * help.js: Assisted, the help a drift car gives somebody new to it. A slide is
 * the hardest thing there is to learn in a car, and a key is all or nothing,
 * so on plain hands a first run is a wall or a spin.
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
 * The other seat has a driver in it: a Rookie of ./bot.js, who knows the road.
 * What the hands ask for is still what happens, and what they leave out is
 * filled in:
 *
 *   the gas held is the gas they would give, and the brake where a bend wants
 *   it; let go of, the car slows like any other;
 *   steering into a bend is the slide: thrown in, held and brought back by
 *   them for as long as it is asked for;
 *   steering nowhere follows the road, gripping, for few points;
 *   steering against the road is the driver's own, more of it the longer it
 *   is held: a doughnut on the straight is a thing to want.
 *
 * It asks for a Rookie's angle, about half of what the judges want, so the
 * Angle marks are for whoever turns it off. It never touches a real wheel.
 *
 * IN A CHASE the other seat has somebody to chase: it is given the car ahead
 * as a bot is (`lead` in ./bot.js), and drives up to that car's own pace, or
 * nobody on Assisted could have stayed with the slowest rival there is.
 *
 * HALFWAY, half(), is the step from all of that to none of it, which was a
 * fall from forty marks to nothing. The angle and the line are the driver's.
 * It brakes for a bend that is being gone into far too fast, and when the car
 * is on its way round it takes the gas off and winds the wheels against it.
 */

import { DriftBot, HELPER, planOf } from './bot.js';
import { at, find } from './course.js';

const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));

/* how far ahead a car running wide is seen, s, and how near the edge, m */
const RUN = 0.5;
const EDGE = 0.6;
/* how long a bend stays asked for after a key is let up, s: keys are tapped */
const LINGER = 0.55;
/* how long the other way is pressed in a slide before it is meant, s */
const OTHER = 0.5;
/* on a road that asks for nothing, what steering is worth beside the help's,
 * and what it takes off it */
const GIVE = 0.1;
const PULL = 0.2;
/* how long the other way is held before it is all the driver's, s */
const OWN = 3;
/* Halfway: how much too fast for the bend is left to the driver before the gas
 * is eased and before it is braked for, m/s; and the angle at which a slide
 * that is still going round is a spin, rad */
const EASY = 0.5;
const HOT = 1.5;
const GOING = 0.98;
/* of the other seat's own pace, and how far ahead a car running wide is seen, s */
const PACE = 1.05;
const SOON = 0.6;

/*
 * What a whole key, or a thumb on glass, means to a wheel with this beside it:
 * less at speed, and less the further round the tail already is. What the hands
 * ask for is asked for through this; a driver without the help holds an angle
 * instead (./hold.js).
 */
export function eased(car, ask) {
  const out = ask > 0 ? -car.slip : car.slip;
  return ask * (1 - 0.3 * clamp((car.speed - 14) / 26, 0, 1)) * (1 - 0.6 * clamp((out - 0.5) / 0.4, 0, 1));
}

export class Help {
  constructor(C) {
    this.C = C;
    this.w = {};
    this.plan = planOf(C, HELPER);
    this.bot = new DriftBot(C, this.plan, 1);
    this.behind = null;
    this.after = null;
    this.reset();
  }

  reset() {
    this.bot.reset();
    /* which way was asked for last, and how long ago */
    this.dir = 0;
    this.since = 9;
    this.other = 0;
    this.own = 0;
    /* what the car was last given, for the page and the checks */
    this.out = { throttle: 0, brake: 0, steer: 0, hand: 0 };
  }

  /* The car ahead is a rival of this plan: null for a run on its own. */
  chase(plan) {
    const H = this.bot.plan.skill;
    if (!plan) {
      this.bot.plan = this.plan;
    } else if (this.behind !== plan) {
      this.behind = plan;
      this.after = planOf(this.C, {
        ...H, angle: clamp(plan.skill.angle, HELPER.angle, 0.72), pace: Math.min(0.95, plan.skill.pace + 0.15), top: plan.skill.top + 7, gap: 1.6, wander: 0.2,
      });
    }
    if (plan) {
      this.bot.plan = this.after;
    }
  }

  half(dt, car, I) {
    const { bot, C, out } = this;
    const { plan, on } = bot;
    find(C, car.x, car.z, on);
    const v = car.speed;
    const ahead = C.wrap(Math.round((on.s + v * 0.35) / C.ds));
    const along = car.vx * bot.p.hx + car.vz * bot.p.hz;
    at(C, on.s, 0, bot.p);
    const over = along > 0 ? v - plan.speed[ahead] * PACE : 0;
    /* on its way off the road: less gas, and some brake, while there is road */
    const w = at(C, on.s, 0, this.w);
    const wide = clamp((Math.abs(on.d + (-car.vx * w.hz + car.vz * w.hx) * SOON) - C.half + 1.2) / 1.4, 0, 1) * (v > 7 ? 1 : 0);
    out.steer = I.steer;
    out.hand = I.hand;
    out.brake = Math.max(I.brake, clamp((over - HOT) * 0.22, 0, 0.7), wide * 0.35);
    out.throttle = out.brake > 0.2 && I.brake < 0.05 ? Math.min(I.throttle, 0.25) : I.throttle * (1 - 0.6 * clamp((over - EASY) / 2, 0, 1));
    /* further round than it can be held, or on its way there */
    const a = Math.abs(car.slip);
    const going = -car.slip * car.yawRate > 0 ? Math.abs(car.yawRate) - Math.abs(car.held) / Math.max(v, 4) : 0;
    const gone = clamp((a + Math.max(0, going) * 0.16 - GOING) / 0.2, 0, 1);
    if (gone > 0 && v > 4 && a < 2.2) {
      out.throttle *= 1 - gone;
      out.hand *= 1 - gone;
      out.steer += (Math.sign(car.slip) - out.steer) * gone;
    }
    return out;
  }

  /* `I` is what the hands ask for, written over with what the car is given,
   * and `lead`, in a chase, the car ahead as ./bot.js is told of it. */
  step(dt, car, I, lead = null) {
    const { bot, C, out } = this;
    const ask = I.steer;
    const way = ask > 0.15 ? 1 : (ask < -0.15 ? -1 : 0);
    const bend = bot.bendAt(car);
    /* asked for once, a slide is kept to the end of its bend: only the other
     * way, held and not tapped, or no gas, is the end of it */
    this.since = way || (bend !== 0 && bend === this.dir) ? 0 : this.since + dt;
    this.other = way && way !== this.dir ? this.other + dt : 0;
    if (way && (this.other > OTHER || bend === way || bend === 0)) {
      this.dir = way;
      this.other = 0;
    }
    const into = bend !== 0 && this.dir === bend && this.since < LINGER && I.throttle > 0.1;
    /* not sideways yet and already running in over the inside of it: that is
     * steered like a car, or the slide starts against the wall */
    const w = at(C, bot.on.s, 0, this.w);
    const run = bend * (bot.on.d + (-car.vx * w.hz + car.vz * w.hx) * RUN);
    const wide = into && -bend * car.slip < 0.3 && run > C.half - EDGE;
    bot.grip = !into || wide;
    const q = bot.drive(dt, car, lead);
    const off = Math.abs(bot.on.d) - C.half;
    /* facing back up the road, or off it, it is the driver's to sort out */
    const lost = car.hx * bot.p.hx + car.hz * bot.p.hz < -0.1 && Math.abs(car.slip) < 1.2;
    const against = way !== 0 && !into;
    this.own = clamp(this.own + (against ? dt / OWN : -dt / 0.4), 0, 1);
    const theirs = lost ? 1 : clamp((off - 2) / 3, this.own, 1);
    out.steer = into ? q.steer : q.steer * (1 - theirs) * (1 - PULL * Math.abs(ask)) + ask * (GIVE + (1 - GIVE) * theirs);
    out.hand = Math.max(I.hand, into && I.throttle > 0.1 ? q.hand : 0);
    out.brake = Math.max(I.brake, q.brake * (1 - theirs) * (I.throttle > 0.1 ? 1 : 0.5));
    let gas = I.throttle * (q.throttle + (1 - q.throttle) * theirs);
    /* past what a slide can be held at, less of what is turning it */
    gas *= 1 - 0.85 * clamp((Math.abs(car.slip) - 0.85) / 0.3, 0, 1);
    out.throttle = out.brake > 0.3 ? 0 : gas;
    return out;
  }
}
