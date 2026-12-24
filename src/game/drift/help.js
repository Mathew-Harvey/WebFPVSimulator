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
 *   steering where there is no slide to be had is where on the road the car
 *   goes, as far as its edge. It was the driver's own, all of it in three
 *   seconds, and whoever turned in early for a bend, as they are told to, was
 *   let go of and in the wall. A free drive has it so still (`free`): there a
 *   doughnut on the straight is a thing to want.
 *
 * It asks for a Rookie's angle, about half of what the judges want, so the
 * Angle marks are for whoever turns it off.
 *
 * ON A REAL WHEEL too, which it was picked for and did nothing on: somebody new
 * to one spun four times on a road the same hands got round on a pad. All the
 * help makes the rim an arcade cabinet's (CABINET): how far it is turned is what
 * is asked for, and the front wheels are the help's. Halfway leaves the rim
 * bolted to the front wheels, as Manual has it, and works the pedals beside the
 * driver's feet.
 *
 * IN A CHASE the other seat has somebody to chase: it is given the car ahead
 * as a bot is (`lead` in ./bot.js), and drives up to that car's own pace, or
 * nobody on Assisted could have stayed with the slowest rival there is.
 *
 * HALFWAY, half(), is the step from all of that to none of it, which was a
 * fall from forty marks to nothing. The angle and the line are the driver's.
 * It brakes for a bend that is being gone into far too fast, and when the car
 * is on its way round it takes the gas off and winds the wheels against it.
 * A car that is not sliding and is on its way off the road is steered back on.
 */

import { DriftBot, HELPER, planOf } from './bot.js';
import { at } from './course.js';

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
/* on a drive that nobody marks, how long the other way is held before it is
 * all the driver's, s */
const OWN = 3;
/* on one that is, steering is where on the road the car is: how near its edge
 * a whole stick puts it, m, and how quickly it is meant, m/s */
const KERB = 2;
const ASIDE = 6;
/* how much further round than a Rookie a whole stick hangs it out, a share, and
 * how much of the stick is only a slide */
const FULLER = 0.5;
const ASKS = 0.45;
/* Halfway: how much too fast for the bend is left to the driver before the gas
 * is eased and before it is braked for, m/s; and the angle at which a slide
 * that is still going round is a spin, rad */
const EASY = 0;
const HOT = 0.6;
const GOING = 0.98;
/* what a bend is slid at down the middle of the road, and what is braked for
 * it, m/s2: a judge pays for no more than the first, and who has no line yet
 * cannot use the room a quicker one needs */
const MIDDLE = 7;
const BRAKES = 5;
/* how far ahead a car running wide is seen, s, and further ahead on Halfway,
 * how much of the road's edge it is kept off, m, and how much further round
 * going wide hangs it out, and less cutting in, rad */
const SOON = 0.6;
const LATER = 1;
const ROOM = 2.6;
const MORE = 0.3;
const LESS = 0.35;
/* Halfway: how far round is not a slide yet, rad */
const GRIPS = 0.4;
/* with all of the help, how far inside the road's edge going over it is seen, m,
 * and how much brake that is worth */
const VERGE = 1.2;
const SAVES = 0.3;
/* how long a bend is asked for before it is thrown in for them, s, and how
 * long the lever is pulled */
const ASKED = 0.22;
const PULLED = 0.5;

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

/*
 * A real wheel asks for all there is this far round from straight, rad, with
 * help: half of what a cabinet's turns, lock to lock. A car's own two and a half
 * turns are for whoever has to find the angle themselves.
 */
export const CABINET = (135 * Math.PI) / 180;
export const rimAsks = (angle) => clamp(angle / CABINET, -1, 1);

/*
 * What such a rim gives back: home to the middle, more of it the faster the
 * road goes by and less with the tail out, N m, and `k` how that changes, N m
 * a radian. A third of what the car's own has at its heaviest: these hands are
 * asking and not holding. The front tyres are the help's to feel.
 */
const SPRING = [1.2, 1.6];
const SPRING_MOST = 3.2;
const pull = { nm: 0, k: 0 };
export function cabinetPull(angle, speed, slip) {
  const k = -(SPRING[0] + SPRING[1] * Math.min(1, speed / 22)) * (1 - 0.35 * clamp((Math.abs(slip) - 0.1) / 0.4, 0, 1));
  const nm = k * angle;
  pull.nm = clamp(nm, -SPRING_MOST, SPRING_MOST);
  pull.k = nm === pull.nm ? k : 0;
  return pull;
}

/* Where the rim's stop is, degrees from straight, on its way to where it should
 * be: help turned on in a bend, with the rim half a turn over, would have the
 * stop come up under the driver's hands all at once. `dt` in ms. */
export function stopAt(at, to, dt) {
  return at === undefined ? to : at + clamp(to - at, -0.4 * dt, 0.4 * dt);
}

export class Help {
  constructor(C) {
    this.C = C;
    this.w = {};
    this.plan = planOf(C, HELPER);
    this.bot = new DriftBot(C, this.plan, 1);
    this.behind = null;
    this.after = null;
    /* a drive that nobody marks */
    this.free = false;
    this.reset();
  }

  reset() {
    this.bot.reset();
    /* which way was asked for last, and how long ago */
    this.dir = 0;
    this.since = 9;
    this.other = 0;
    this.own = 0;
    /* Halfway: how long a bend has been asked for with nothing come of it, what
     * is left of a pull on the lever, and until the next */
    this.asked = 0;
    this.pulled = 0;
    this.rest = 0;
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

  /* The speed each metre of the road can be slid at down the middle of it. */
  safe() {
    if (!this.speeds) {
      const { C } = this;
      const { n, ds } = C;
      const w = Math.max(1, Math.round(5 / ds));
      const v = new Float32Array(n);
      for (let i = 0; i < n; i += 1) {
        let k = 0;
        for (let q = -w; q <= w; q += 1) {
          k += C.k[C.wrap(i + q)] / (2 * w + 1);
        }
        const bank = C.lean ? Math.max(0, 9.81 * C.lean[i] * Math.sign(k)) * 0.8 : 0;
        v[i] = Math.min(40, Math.sqrt((MIDDLE - clamp(4.5 - C.half, 0, 1) + bank) / Math.max(0.001, Math.abs(k))));
      }
      for (let q = (C.closed ? 2 : 1) * n - 2; q >= 0; q -= 1) {
        const i = q % n;
        const slow = Math.max(1.5, BRAKES + (C.rise ? 9.81 * C.rise[i] : 0));
        v[i] = Math.min(v[i], Math.sqrt(v[(i + 1) % n] ** 2 + 2 * slow * ds));
      }
      this.speeds = v;
    }
    return this.speeds;
  }

  /* `ask` is what the hands ask for, `hold` what holds an angle for them
   * (./hold.js) and `whole` that they are keys. */
  half(dt, car, ask, hold, whole) {
    const { bot, C, out } = this;
    const speed = this.safe();
    const bend = bot.bendAt(car);
    const { on } = bot;
    const v = car.speed;
    const ahead = C.wrap(Math.round((on.s + v * 0.35) / C.ds));
    const w = at(C, on.s, 0, this.w);
    const along = car.vx * w.hx + car.vz * w.hz;
    const over = along > 0 ? v - speed[ahead] : 0;
    const a = Math.abs(car.slip);
    const angle = -car.slip * bend;
    /* where it is going to be, how far past the last of the road */
    const to = on.d + (-car.vx * w.hz + car.vz * w.hx) * LATER;
    const past = clamp((Math.abs(to) - C.half + ROOM) / ROOM, 0, 1) * (v > 7 ? 1 : 0);
    const wide = -Math.sign(to) * bend > 0;
    const lane = bend && a > 0.15 ? bend * past * (wide ? MORE : -LESS) : 0;
    /* the other way, in a bend that goes on and is not being cut across, is
     * less of it and not the end of it (TRIM in ./hold.js) */
    const next = bot.plan.want[C.wrap(Math.round((on.s + 4 + v * 0.5) / C.ds))];
    const stays = bend !== 0 && next * bend > 0.1 && to * bend < C.half * 0.2;
    /* running wide, the other way would only send it wider: not listened to
     * until it is back on the road, for a nose that looks too far round is what
     * somebody new steers away from, and here it is what is saving them */
    const hands = wide && past > 0.3 && ask.steer * bend < 0 ? { ...ask, steer: 0 } : ask;
    const steer = hold.step(dt, car, hands, whole, stays ? bend : 0, lane);
    /* not sliding, and on its way off the road: it is steered back on. Slower
     * was not enough. Somebody new holds the key down until the nose looks
     * right, and by then it was in the wall, on a straight as often as not */
    const back = this.free ? 0 : past * clamp((GRIPS - a) / 0.2, 0, 1);
    out.steer = steer + (-Math.sign(to) - steer) * back;
    out.hand = ask.hand;
    /* HELD INTO A BEND AND NOT COMING ROUND, it is thrown in for them: a car
     * that is only steered at a bend this fast goes straight on */
    const into = ask.steer * bend > 0.4;
    this.asked = into && angle < 0.2 ? this.asked + dt : 0;
    this.rest -= dt;
    if (this.asked > ASKED && this.rest <= 0 && v > 8 && over < 4) {
      this.pulled = PULLED;
      this.rest = PULLED + 0.9;
    }
    this.pulled = into && angle < 0.34 ? this.pulled - dt : 0;
    const pull = this.pulled > 0;
    if (pull) {
      out.hand = 1;
    }
    /* on its way off the road: some brake, while there is road, but not where
     * hanging out further does it, or the wheels are asked for both */
    const stop = Math.max(clamp((over - HOT) * 0.22, 0, 0.7), past * (angle > 0.2 ? 0.1 : 0.6));
    out.brake = pull ? 0 : Math.max(ask.brake, stop);
    out.throttle = out.brake > 0.2 && ask.brake < 0.05 ? Math.min(ask.throttle, 0.25) : ask.throttle * (1 - 0.6 * Math.max(clamp((over - EASY) / 2, 0, 1), wide ? past : 0));
    /* further round than it can be held, or on its way there */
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
    /* where on the road, by the hands, when it is not a slide they ask for */
    const to = into || this.free ? 0 : ask * Math.max(0, C.half - KERB);
    bot.aside += clamp(to - bot.aside, -ASIDE * dt, ASIDE * dt);
    /* and how far round, by how hard they ask */
    bot.more = into ? FULLER * clamp((Math.abs(ask) - ASKS) / (1 - ASKS), 0, 1) : 0;
    const q = bot.drive(dt, car, lead);
    const off = Math.abs(bot.on.d) - C.half;
    /* facing back up the road, or off it, it is the driver's to sort out */
    const lost = car.hx * bot.p.hx + car.hz * bot.p.hz < -0.1 && Math.abs(car.slip) < 1.2;
    const against = way !== 0 && !into;
    this.own = clamp(this.own + (against ? dt / OWN : -dt / 0.4), 0, 1);
    const theirs = lost ? 1 : clamp((off - 2) / 3, this.free ? this.own : 0, 1);
    out.steer = into ? q.steer : q.steer * (1 - theirs) * (1 - PULL * Math.abs(ask)) + ask * (GIVE + (1 - GIVE) * theirs);
    out.hand = Math.max(I.hand, into && I.throttle > 0.1 ? q.hand : 0);
    out.brake = Math.max(I.brake, q.brake * (1 - theirs) * (I.throttle > 0.1 ? 1 : 0.5));
    let gas = I.throttle * (q.throttle + (1 - q.throttle) * theirs);
    /* thrown in late out of the bend before, it is on its way over the outside
     * of this one: off the gas and on the brake while there is road, or three
     * laps of asking for every bend is three walls at the one place */
    const past = into ? clamp((-bend * (bot.on.d + (-car.vx * w.hz + car.vz * w.hx) * SOON) - C.half + VERGE) / 2, 0, 1) * clamp((car.speed - this.safe()[C.wrap(Math.round((bot.on.s + car.speed * 0.35) / C.ds))]) / 1.5, 0, 1) : 0;
    gas *= 1 - past;
    out.brake = Math.max(out.brake, past * SAVES);
    /* past what a slide can be held at, less of what is turning it */
    gas *= 1 - 0.85 * clamp((Math.abs(car.slip) - 0.85) / 0.3, 0, 1);
    out.throttle = out.brake > 0.3 ? 0 : gas;
    return out;
  }
}
