/*
 * felt.js: what a pad's shake says of a drift car, for whoever has no rim to
 * feel it by.
 *
 * It went by how fast the tyres slid over the road, which in a drift is always
 * a lot, so a slide was one hum from end to end and said nothing the eyes had
 * not. What hands on a rim are told is where it CHANGES: the tail letting go,
 * the grip coming back, and the last few degrees before it goes right round,
 * while there is still something to be done about it. So those are what shake,
 * and a slide that is going well is a tremble that grows with its angle.
 *
 *   F = new Felt()
 *   f = F.step(dt, car, gas, brake, paint)
 *                  one object for good: strong and weak, the two weights of a
 *                  pad, left and right, its triggers where it has them, 0 to 1,
 *                  and thump, true for the look on which the tail lets go or
 *                  comes back. `paint` is that the tail is over a zone's paint,
 *                  which purrs: it is behind the driver, where nobody can see it
 *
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

/* slower than this, m/s, nothing is said */
const MOVING = 4;
/* sliding from this angle, rad, and over again at less than that */
const GONE = 0.24;
const BACK = 0.1;
/* where a slide will be a third of a second from now, rad: this is getting far,
 * and this is as good as round */
const AHEAD = 0.33;
const FAR = 0.95;
const ROUND = 1.5;

export class Felt {
  constructor() {
    this.out = {
      strong: 0, weak: 0, left: 0, right: 0, thump: false,
    };
    this.reset();
  }

  reset() {
    this.was = 0;
    this.loose = false;
  }

  step(dt, car, gas, brake, paint = false) {
    const F = this.out;
    F.strong = 0;
    F.weak = 0;
    F.left = 0;
    F.right = 0;
    F.thump = false;
    const a = Math.abs(car.slip);
    const da = dt > 0 ? (a - this.was) / dt : 0;
    this.was = a;
    if (!(car.speed > MOVING) || car.gear < 0) {
      this.loose = false;
      return F;
    }
    if (a > GONE ? !this.loose : (a < BACK && this.loose)) {
      this.loose = !this.loose;
      F.thump = true;
      F.strong = this.loose ? 0.4 : 0.55;
      F.weak = 0.25;
      return F;
    }
    let locks = 0;
    let spins = 0;
    let under = 0;
    for (const w of car.wheels) {
      if (w.front) {
        locks = Math.max(locks, -w.slipR);
      } else {
        spins = Math.max(spins, w.slipR);
      }
      under = Math.max(under, w.rough);
    }
    /* on its way round and still going, not only a long way over */
    const far = this.loose ? clamp((a + clamp(da, 0, 4) * AHEAD - FAR) / (ROUND - FAR), 0, 1) : 0;
    F.strong = Math.max(clamp(under * 0.6, 0, 0.6), far * 0.75);
    F.weak = this.loose ? Math.max(clamp((a - 0.3) * 0.22, 0, 0.18) + (paint ? 0.17 : 0), far * 0.35) : 0;
    F.left = brake > 0.1 ? clamp((locks - 0.1) * 4, 0, 0.7) : 0;
    /* (a drift is made of spinning wheels: only more than one needs) */
    F.right = gas > 0.1 ? clamp((spins - 0.7) * 0.8, 0, 0.5) : 0;
    return F;
  }
}
