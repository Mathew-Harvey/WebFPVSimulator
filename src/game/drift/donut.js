/*
 * donut.js: round and round on the spot, in free drive, for anybody who holds
 * the gas and the steering and pulls the hand brake with the car nearly stopped.
 *
 * It was the first thing to try with a drift car on an empty road, and it could
 * not be done. A key held over is an angle (./hold.js), sixty degrees at the
 * most, and at that the car goes round a ring twenty five metres across: into
 * the wall of every road there is. The car itself can do it. Held at a right
 * angle to its own way with the back wheels alight it goes round once in three
 * seconds, in place, and what it takes is hands that wind the steering off as
 * the tail comes and on again as it slows, which no key can say. So those are
 * the hands here, on the same front wheels, the same pedals and the same tyres
 * as anybody's: the car is not turned, it is driven.
 *
 *   D = new Donut()
 *   D.step(dt, car, ask, out)   what the hands ask for, and what the car is to
 *                               have for it, written to `out` and true while
 *                               it lasts
 *   D.rounds                    how many times round, since it began
 *   D.on                        whether it is under way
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

const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));

/* begun no faster than this, m/s, with this much of the stick and the gas, and
 * let go of with less than this */
const SLOW = 8;
const HARD = 0.7;
const LETS = 0.3;
/* how far round it hangs, rad, how fast it goes round, rad/s, and past the
 * first by how much the gas is eased */
const WANT = 1;
const RATE = 2.4;
const PAST = 0.35;
/* KEPT SMALL. All of the gas had it eleven metres to the side of where it began
 * before it had come round once, and a road is ten wide: with the tail out it is
 * EASED above BRISK, m/s, and until it is half way round for the first time a
 * foot is on the brake as well, DRAG of it. Seven metres, and nothing after. */
const BRISK = 4;
const EASED = 0.35;
const DRAG = 0.25;
const CRAWL = 3;
/* the lever, to have the tail step out at all: when the car has got moving,
 * m/s, for how long, s, and not once it is round */
const MOVES = 1;
const PULL = 0.5;
const ROUND = 0.5;
/* its nose in a wall, and the back wheels turning for nothing: how long till it
 * is given up, s */
const GIVES = 1.6;

export class Donut {
  constructor() {
    this.reset();
  }

  reset() {
    this.on = false;
    this.dir = 0;
    this.pull = 0;
    this.turned = 0;
    this.rounds = 0;
    this.idle = false;
    this.stuck = 0;
  }

  step(dt, car, ask, out) {
    const way = Math.sign(ask.steer);
    const size = Math.abs(ask.steer);
    if (!this.on) {
      /* one pull is one of them: held on after it has been let go of, it is the
       * hand brake again */
      this.idle = this.idle && ask.hand > 0.5;
      if (this.idle || !(ask.hand > 0.5 && size > HARD && ask.throttle > HARD && car.speed < SLOW)) {
        return false;
      }
      this.on = true;
      this.dir = way;
      this.pull = PULL;
      this.turned = 0;
      this.rounds = 0;
      this.stuck = 0;
    } else if (this.stuck > GIVES || way !== this.dir || size < LETS || ask.throttle < LETS || ask.brake > 0.3) {
      this.on = false;
      this.idle = true;
      return false;
    }
    this.stuck = car.speed < 0.7 ? this.stuck + dt : 0;
    const hung = -car.slip * this.dir;
    const rate = car.yawRate * this.dir;
    this.turned += rate * dt;
    this.rounds = Math.max(this.rounds, Math.floor(this.turned / (2 * Math.PI)));
    const lever = this.pull > 0 && car.speed > MOVES && hung < ROUND;
    this.pull -= lever ? dt : 0;
    out.steer = this.dir * (this.turned < 0.6 && hung < 0.3 ? 1 : clamp(0.2 + (WANT - hung) * 1.8 - (rate - RATE) * 0.5, -1, 1));
    out.throttle = hung > WANT + PAST || (car.speed > BRISK && hung > 0.4) ? EASED : 1;
    out.hand = lever ? 1 : 0;
    out.brake = this.turned < Math.PI && car.speed > CRAWL ? DRAG : 0;
    return true;
  }
}
