/*
 * A LAP TO QUALIFY. The grid was given: in the pack, at the back, or where a
 * lap done some other day would stand. Every race there is to compare this
 * with has it earned a minute before: one flying lap, alone on the road, with
 * what the others have done up on the board and this lap's own place among
 * them as it goes.
 *
 * What is here is the board: the others' laps, by the very sum that says where
 * a lap stands on a grid (gridOf, ./race.js), and what a lap that is not over
 * yet is on for. What is said about it is gt.js's.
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
import { racePath, speedsFor } from './line.js';
import { mulberry } from './driver.js';
import { gridLap } from './race.js';

/* Laps there are to do it in: a lap that does not count for the road's edge is
 * let go once. */
const GOES = 2;
/* How much of a lap has to be done before what it is on for is worth saying. */
const KNOWN = 0.12;

export class Quali {
  /* `rivals` as { name, k }, in the order they will stand in; `ideal` the lap
   * worked out for the car, `spec` the car. */
  constructor(rivals, { level, seed, ideal, spec }) {
    const rand = mulberry(seed * 31 + 7);
    const n = rivals.length;
    this.seed = seed;
    this.ideal = ideal;
    /* (evenly spaced to the hundredth they were no laps anybody had driven) */
    this.rivals = rivals.map((r, i) => {
      const at = gridLap(level, n, i);
      const next = gridLap(level, n, i + 1) - at;
      return { ...r, t: ideal * (at + next * 0.42 * (rand() - 0.5)) };
    });
    this.gone = 0;
    /* who there is to beat, and their lap to see: gt.js, toBeat */
    this.goal = null;
    this.lap = 0;
    this.place = 0;
    /* how much of the best lap there is has gone by at each place on the road */
    const { v, n: of } = { ...speedsFor(spec, 1), n: racePath().n };
    const { ds } = racePath();
    this.of = of;
    this.share = new Float32Array(of + 1);
    for (let i = 0; i < of; i += 1) {
      this.share[i + 1] = this.share[i] + ds[i] / v[i];
    }
  }

  /* What share of a lap from the line is done at `i`, with the line at `from`. */
  done(i, from) {
    const S = this.share;
    const all = S[this.of];
    return (((S[i] - S[from]) % all) + all) % all / all;
  }

  /* The place a lap of `t` would have, from 1. */
  placeOf(t) {
    return this.rivals.filter((r) => r.t <= t).length + 1;
  }

  /* On the lap: the time it is on for, or 0 while there is no telling. */
  onFor(t, i, from) {
    const q = this.done(i, from);
    return q > KNOWN && t > 5 ? t / q : 0;
  }

  /* A lap is over: true when that settles it. */
  over(t, ok) {
    this.gone += 1;
    if (ok) {
      this.lap = t;
      this.place = this.placeOf(t);
    } else if (this.gone >= GOES) {
      this.place = this.rivals.length + 1;
    }
    return this.place > 0;
  }
}
