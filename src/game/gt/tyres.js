/*
 * THE TYRES' HEAT. A racing slick holds in a window: cold on the grid and for
 * most of a lap after it, at its best from about seventy five degrees to a hundred and five,
 * and going off past it, which is why a driver who slides everywhere is
 * slower at the end of a lap than one who does not. The two ends are gentle
 * here and there is no wear: a race is a few laps.
 *
 * Each tyre is a tread, thin and quick, on a carcass that is neither. What
 * warms the tread is the work done where it slides on the road, and a little
 * from being rolled flat over and over under its load. The air cools it, the
 * faster the more, and the carcass takes the rest or gives it back.
 *
 *   heat = new Tyres(model)
 *   heat.step(dt)     sixty times a second is often enough; writes each
 *                     wheel's `warm`, which the model reads
 *   heat.at[i]        the tread's degrees, front left, front right, back
 *                     left, back right
 *   heat.steady       true, and they hold as they do at their best whatever
 *                     they are at: all the help's
 *   heat.state(i)     -1 cold, 0 right, 1 warm past its best, 2 far past it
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

/* What a set starts at, and the day's air. Nobody has an oven: a first lap is
 * a lap on cold tyres, for everybody in the race, and costs about what it
 * does a real one. */
const START = 50;
const AIR = 22;
/* Joules for a degree, of the tread and of what it is on. */
const TREAD = 5200;
const CARCASS = 24000;
/* Of the work of sliding, what stays in the rubber and not in the road. */
const KEPT = 0.95;
/* And the most that can be, watts: past it the rubber is left on the road
 * and in the air, hot, and what is under it is no warmer for it. */
const SMEAR = 24000;
/* From the rolling, for each newton carried and metre rolled. */
const FLEX = 0.016;
/* Watts for a degree over the air: standing, and for each m/s. */
const STILL = 26;
const WIND = 2.1;
/* Watts for a degree between the two. */
const THROUGH = 260;

/* The window, and what is left of the grip outside it. */
const COLD = 68;
const HOT = 106;
export function warmOf(t) {
  if (t < COLD) {
    const e = Math.min(1, (COLD - t) / 30);
    return 1 - 0.06 * e * e * (3 - 2 * e);
  }
  if (t > HOT) {
    const e = Math.min(1, (t - HOT) / 60);
    return 1 - 0.07 * e * (2 - e);
  }
  return 1;
}

export class Tyres {
  constructor(model) {
    this.model = model;
    this.at = new Float64Array(4);
    this.in = new Float64Array(4);
    this.steady = false;
    this.reset();
  }

  reset() {
    this.at.fill(START);
    this.in.fill(START);
    this.wear();
  }

  wear() {
    const W = this.model.wheels;
    for (let i = 0; i < 4; i += 1) {
      /* the road touches the tread, and the tread sits on the rest */
      W[i].warm = this.steady ? 1 : warmOf(this.at[i] * 0.75 + this.in[i] * 0.25);
    }
  }

  step(dt) {
    const W = this.model.wheels;
    for (let i = 0; i < 4; i += 1) {
      const w = W[i];
      const work = Math.min(SMEAR, Math.sqrt(w.fx * w.fx + w.fy * w.fy) * w.slide * KEPT) + w.load * w.speed * FLEX;
      const out = (this.at[i] - AIR) * (STILL + WIND * w.speed);
      const down = (this.at[i] - this.in[i]) * THROUGH;
      this.at[i] = Math.min(160, this.at[i] + ((work - out - down) / TREAD) * dt);
      this.in[i] += (down / CARCASS) * dt;
    }
    this.wear();
  }

  state(i) {
    const t = this.at[i] * 0.75 + this.in[i] * 0.25;
    return t < COLD - 4 ? -1 : (t <= HOT ? 0 : (t < HOT + 18 ? 1 : 2));
  }
}
