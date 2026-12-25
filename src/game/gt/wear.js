/*
 * wear.js: what a race uses up. The rubber on the tyres, the bite of the
 * brakes and the fuel, for whoever drives the race car as it is (Manual), and
 * for every rival in the same race: one set of rules a race. With any help on
 * at all none of it is there.
 *
 * WHAT IT IS FOR. A race here is a few laps and a set of slicks is good for an
 * hour, so worn as fast as real ones nobody would ever know. They go faster
 * than that, and faster the shorter the race, so a set is part of any race
 * and good for all of one: a tidy driver has a little less of them at the end
 * and hardly minds, and one who slides the car about, or leans on a front
 * tyre in every bend, has a car that will not turn in by the last lap. It is
 * the work done sliding that takes the rubber, the same number that warms it
 * (./tyres.js), so there is one way to look after both.
 *
 * THE BRAKES are iron, and each has the heat of what it stopped: the bite is
 * short of its best till they have been used once, holds to about six hundred
 * and fifty degrees, and goes from there, a longer pedal and a longer stop,
 * and it comes back down the next straight. Nothing is lost for good.
 *
 * THE FUEL is only weight: enough for the race and a lap, and gone as the
 * engine works. Nobody runs out. A car on its own on the track to do a time
 * has a few litres and keeps them, so the quickest lap there is to be had is
 * the same lap whenever it is driven.
 *
 *   wear = new Wear(model, tyres)
 *   wear.set(on, km)     whether there is any, and the race it is for, km; 0
 *                        for no race
 *   wear.step(dt)        after the tyres' own step, as often
 *   wear.tread(i)        what is left of a tyre, 1 new
 *   wear.hot(front)      0 cold, 1 right, 2 going off, of a pair of brakes
 *   wear.litres          of fuel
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

/* Joules of sliding that a slick is worn through by in a race of LONG
 * kilometres, or in no race at all; a shorter one takes it in fewer, to half as
 * many, and a longer in more, to four times. */
const RUBBER = 9e6;
const LONG = 24;
/* What of its grip a tyre has lost when there is none of that left. A little
 * more of it goes at the end than at the beginning. */
const LOST = 0.13;

/* Of the two iron discs of a pair: joules for a degree, each; the air's share
 * of the heat, watts for a degree standing and for each m/s; and what they
 * shine away, watts for a degree to the fourth. */
const IRON = 3600;
const STILL = 14;
const WIND = 1.05;
const SHINE = 9e-9;
const AIR = 22;
/* Degrees on the grid, after a lap round to it. */
const GRID = 260;
/* The bite: short of its best under WARM, all there to HOT, and LEAST of it
 * there at GONE. */
const COLD = 80;
const WARM = 240;
const HOT = 660;
const GONE = 900;
const LEAST = 0.62;

/* Fuel: kg for each joule out of the engine, a litre's weight, what a car on
 * its own has, and for a race each kilometre's and the lap's over. */
const BURN = 1 / (0.33 * 43e6);
const LITRE = 0.745;
/* and what an engine does flat out at the top of its revs, watts. */
const WORK = 400000;
const FEW = 4;
const EACH = 0.46;

export const biteOf = (t) => {
  if (t < WARM) {
    return 1 - 0.12 * Math.min(1, (WARM - t) / (WARM - COLD));
  }
  if (t > HOT) {
    const e = Math.min(1, (t - HOT) / (GONE - HOT));
    return 1 - (1 - LEAST) * e * e * (3 - 2 * e);
  }
  return 1;
};
export const leftOf = (used) => 1 - LOST * used * (0.7 + 0.3 * used);

export class Wear {
  constructor(model, tyres) {
    this.model = model;
    this.tyres = tyres;
    this.on = false;
    this.km = 0;
    this.used = new Float64Array(4);
    this.disc = new Float64Array(4);
    this.fuel = 0;
    /* the car's own numbers, and a copy of them for the weight of the fuel */
    this.own = model.spec;
    this.heavy = null;
    this.reset();
  }

  reset() {
    this.used.fill(0);
    this.disc.fill(GRID);
    this.fuel = this.km > 0 ? this.km * EACH : FEW;
    this.rate = Math.min(2, Math.max(0.25, this.km > 0 ? LONG / this.km : 1)) / RUBBER;
    this.lay();
  }

  set(on, km = 0) {
    if (on === this.on && km === this.km) {
      return;
    }
    const race = km !== this.km;
    this.on = on;
    this.km = km;
    if (race) {
      this.reset();
    } else {
      this.lay();
    }
  }

  get litres() {
    return this.fuel / LITRE;
  }

  /* The car as its driver has set it, `spec` its own numbers (winged in
   * ./help.js). */
  built(spec) {
    if (spec !== this.own) {
      this.own = spec;
      this.heavy = null;
      this.lay();
    }
  }

  /* All of it on the car, or none of it. */
  lay() {
    const { model } = this;
    const W = model.wheels;
    for (let i = 0; i < 4; i += 1) {
      W[i].bite = this.on ? biteOf(this.disc[i]) : 1;
    }
    if (this.on && !this.heavy) {
      this.heavy = { ...this.own };
    }
    if (this.on) {
      this.heavy.mass = this.own.mass + this.fuel;
      model.spec = this.heavy;
    } else {
      model.spec = this.own;
    }
  }

  step(dt) {
    if (!this.on) {
      return;
    }
    const { model } = this;
    const W = model.wheels;
    for (let i = 0; i < 4; i += 1) {
      const w = W[i];
      const work = Math.sqrt(w.fx * w.fx + w.fy * w.fy) * w.slide;
      this.used[i] = Math.min(1, this.used[i] + Math.min(60000, work) * dt * this.rate);
      w.warm *= leftOf(this.used[i]);
      /* what the pads took out of the wheel; it is the wheel's own sum
       * (../../car/carmodel.js), a drag for each radian a second */
      const t = this.disc[i];
      const k = t + 273;
      const took = Math.min(400000, w.brake * w.omega * w.omega);
      const away = (t - AIR) * (STILL + WIND * w.speed) + SHINE * k * k * k * k;
      this.disc[i] = Math.max(AIR, t + ((took - away) / IRON) * dt);
      w.bite = biteOf(this.disc[i]);
    }
    if (this.km > 0) {
      const pull = model.throttleAt * (model.rpm / this.own.redline) * WORK;
      this.fuel = Math.max(1.5, this.fuel - (pull * BURN + 0.0006) * dt);
      this.heavy.mass = this.own.mass + this.fuel;
    }
  }

  tread(i) {
    return 1 - this.used[i];
  }

  hot(front) {
    const t = front ? Math.max(this.disc[0], this.disc[1]) : Math.max(this.disc[2], this.disc[3]);
    return t < WARM - 60 ? 0 : (t > HOT + 30 ? 2 : 1);
  }
}
