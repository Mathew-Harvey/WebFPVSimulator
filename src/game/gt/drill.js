/*
 * ONE BEND, OVER AND OVER. The results say which bend the time is in (./coach.js),
 * and to try something in it was a whole lap each time: seven minutes of
 * Eifelwald for one go at one corner. Here the car is put on the racing line
 * short of the bend at the speed it would come there at, is timed from where
 * the brakes go on to where the bend is over, and is put back for another go.
 *
 * What is here is the going round and the clock; what is said about it, the
 * medals and the best run's car are gt.js's.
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

import { ring } from '../../maps/gtring/course.js';
import { racePath, speedsFor } from './line.js';
import { stretches } from './coach.js';

/* The run up, seconds of it: somewhere between these, where it is straightest. */
const SOONEST = 2.8;
const LATEST = 1.5;
/* A bend shorter than this, s, is hardly one to go round and round. */
const SHORT = 4;
/* Of the speed a perfect lap has there. */
const COMING = 0.95;
/* How long the car drives on past the end before it is put back, s, and how
 * many times over what it should take is long enough to have been lost. */
const PAUSE = 1.5;
const LOST = 3;

/* The bends of a circuit for a car, as they come: [{ name, from, low, end,
 * ideal, s, v }]. `s` is where on the ring a run begins and `v` how fast, and
 * `up` how far that is from `from`, metres. */
export function bendsOf(spec) {
  const R = ring();
  const P = racePath();
  const { v } = speedsFor(spec, 1);
  const { n } = P;
  const L = R.length;
  /* the two halves of a chicane have the one name, and are driven as one */
  const all = [];
  for (const c of stretches(spec)) {
    const was = all[all.length - 1];
    if (was && was.name === c.name) {
      was.ideal += was.rest + c.tIn + c.tEnd;
      was.end = c.end;
      was.rest = c.tOut - c.tEnd;
    } else {
      all.push({ ...c, ideal: c.tIn + c.tEnd, rest: c.tOut - c.tEnd });
    }
  }
  /* and one that is over in a moment goes on to the slowest of the next */
  all.forEach((c, i) => {
    const next = all[i + 1];
    if (c.ideal < SHORT && next && c.end === next.from) {
      c.ideal += next.tIn;
      c.end = next.low;
    }
  });
  return all.map((c) => {
    const at = Math.round((((c.from + R.startS) % L) + L) % L / R.step) % n;
    const near = Math.ceil((v[at] * LATEST) / R.step);
    const far = Math.ceil((v[at] * SOONEST) / R.step);
    let best = near;
    for (let k = near; k <= far; k += 1) {
      const bent = (q) => Math.abs(P.k[(at - q + 2 * n) % n]);
      best = bent(k) < bent(best) * 0.9 ? k : best;
    }
    const i = (at - best + 2 * n) % n;
    return {
      name: c.name, from: c.from, low: c.low, end: c.end, ideal: c.ideal, s: i * R.step, v: v[i] * COMING, up: best * R.step,
    };
  });
}

export class Drill {
  constructor(bend) {
    this.bend = bend;
    this.run = 0;
    this.long = bend.up + bend.end - bend.from;
  }

  /* The car of `race` at the start of another run. */
  put(race, c) {
    const P = racePath();
    const { bend } = this;
    const R = ring();
    const i = Math.round(bend.s / R.step) % P.n;
    race.outLap(c, bend.s, R.lineD[i], bend.v);
    c.model.reset({
      x: P.x[i], z: P.z[i], hx: P.hx[i], hz: P.hz[i], speed: bend.v,
    });
    race.read(c);
    this.run += 1;
    this.t0 = -1;
    this.time = 0;
    this.ok = true;
    this.over = 0;
    this.was = 0;
    this.began = race.clock;
  }

  /* How far into the run a car is, m. */
  into(c) {
    const L = ring().length;
    const u = (((c.s - this.bend.s) % L) + L) % L;
    return u > L - 200 ? u - L : u;
  }

  /*
   * Once a step of the page. Something to say when there is: 'go' where the
   * clock starts, 'done' where it stops, 'lost' for a car that will not get
   * there, and 'again' when it is time for another.
   */
  frame(race, c) {
    const t = race.clock;
    if (this.over) {
      return t >= this.over ? 'again' : '';
    }
    const u = this.into(c);
    const late = (at) => Math.min(0.1, Math.max(0, u - at) / Math.max(5, c.speed));
    this.ok = this.ok && !c.isOff;
    let said = '';
    if (this.t0 < 0 && u >= this.bend.up) {
      this.t0 = t - late(this.bend.up);
      said = 'go';
    }
    if (this.t0 >= 0) {
      this.time = t - this.t0;
    }
    /* (one that jumped there was put there, and did not drive it) */
    if (this.t0 >= 0 && u >= this.long && u - this.was < 40) {
      this.time = t - late(this.long) - this.t0;
      this.over = t + PAUSE;
      said = 'done';
    } else if (t - this.began > LOST * this.bend.ideal + 8) {
      this.ok = false;
      this.over = t;
      said = 'lost';
    }
    this.was = u;
    return said;
  }
}
