/*
 * splits.js: how a drift run is going, against the best there has been here.
 *
 * A run is a minute and a half with one number at the end of it, and nobody
 * knew till then whether it was the one. So the marks a run would have if it
 * ended at each bend are kept with the best, and the next is held against them
 * bend by bend: up or down, while there is still a run to save.
 *
 *   new Splits(C)      a course (./course.js), closed or not
 *     start(best)      a run begins; `best` the marks of the best at each place,
 *                      or nothing
 *     pass(went, judge)  each frame: null, or as a place is passed { by, n },
 *                      by the marks up on the best there, null with none
 *     at               this run's own, to be kept if it is the best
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

/* a place is so far on from the end of a bend, and so far from the last, m */
const ON = 8;
const APART = 90;

export class Splits {
  constructor(C) {
    const { corners, laps, length, runLength, startS } = C;
    /* where they are, m driven: the line itself is not one, for the run says
     * how it went there by itself */
    this.places = [];
    const ends = corners.map((c) => {
      const s = c.s0 + c.length + ON - startS;
      return C.closed ? ((s % length) + length) % length : s;
    }).sort((a, b) => a - b);
    for (let lap = 0; lap < laps; lap += 1) {
      for (const s of ends) {
        const at = lap * length + s;
        const was = this.places.length ? this.places[this.places.length - 1] : 0;
        if (at - was >= APART && at < runLength - APART) {
          this.places.push(at);
        }
      }
    }
    this.C = C;
    this.laps = laps;
    this.long = runLength;
    this.start(null);
  }

  start(best) {
    this.best = Array.isArray(best) && best.length === this.places.length && best.every(Number.isFinite) ? best : null;
    this.at = [];
  }

  pass(went, judge) {
    const n = this.at.length;
    if (n >= this.places.length || went < this.places[n]) {
      return null;
    }
    const now = judge.verdict(this.laps, went / this.long).total;
    this.at.push(now);
    return { n, by: this.best ? Math.round((now - this.best[n]) * 10) / 10 : null };
  }
}
