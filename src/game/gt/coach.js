/*
 * WHERE THE TIME IS. A lap is a number, and somebody three seconds off the
 * next medal has no way of knowing which of fifteen bends the three seconds
 * are in. This does: the lap is cut into one stretch for every bend, each
 * from where the brakes ought to go on for it to where they ought to for the
 * next, and the time the driver took over each is laid against the same
 * stretch of a lap at the medal's own pace (speedsFor in ./line.js, which is
 * what the medals and the arrows on the road are made of). The bend with the
 * most in it is named, and whether it went on the way in, in the middle or on
 * the way out, which is three different things to do about it.
 *
 * WHAT IT COSTS. While the car is driven, two comparisons a frame: nothing is
 * looked up and nothing is made. The rest is done over the line.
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

/* A bend that takes less than this off the car's speed is not one that time
 * is lost in, of the speed on the way to it. */
const DIP = 0.07;
/* Less than this in a bend is not worth a word, seconds. */
const LEAST = 0.15;
/* And a bend driven by itself (./drill.js) is over this far past its slowest
 * place, m, where the straight after it goes on for longer. */
const AWAY = 320;
/* The words for what to do about it, by `do`. */
export const ADVICE = {
  early: 'Brake a little earlier',
  late: 'Brake later',
  middle: 'Carry more speed through it',
  power: 'On the power earlier',
};

/* The lap in stretches, for a car: `ends` and `slow` in metres from the line,
 * and what a perfect lap takes to the slowest point of each and away from it. */
export function stretches(spec) {
  const R = ring();
  const P = racePath();
  const { v } = speedsFor(spec, 1);
  const { n } = P;
  const L = R.length;
  const i0 = Math.round(R.startS / R.step) % n;
  const V = (k) => v[(i0 + k) % n];
  const at = (s) => Math.round((((s - R.startS) % L) + L) % L / R.step) % n;
  const bends = R.corners.filter((c) => c.name).map((c) => ({ name: c.name, a: at(c.s0), b: at(c.s1) })).filter((c) => c.b > c.a).sort((x, y) => x.a - y.a);
  const out = [];
  for (const c of bends) {
    /* the slowest of it, and the fastest between it and the one before */
    let low = c.a;
    for (let k = c.a; k <= c.b; k += 1) {
      low = V(k) < V(low) ? k : low;
    }
    const was = out[out.length - 1];
    let top = was ? was.low : 0;
    for (let k = top; k <= low; k += 1) {
      top = V(k) >= V(top) ? k : top;
    }
    if (V(low) > V(top) * (1 - DIP)) {
      continue;
    }
    if (was && V(was.low) > V(top) * (1 - DIP)) {
      /* the two of them are one bend: the slower of them is it */
      if (V(low) < V(was.low)) {
        was.low = low;
        was.name = c.name;
      }
      continue;
    }
    if (was) {
      was.to = top;
    }
    out.push({ name: c.name, from: was ? top : 0, low, to: n });
  }
  const time = (a, b) => {
    let t = 0;
    for (let k = a; k < b; k += 1) {
      t += P.ds[(i0 + k) % n] / ((V(k) + V(k + 1)) / 2);
    }
    return t;
  };
  return out.map((c) => {
    const end = Math.min(c.to, c.low + Math.round(AWAY / R.step));
    return {
      name: c.name, from: c.from * R.step, low: c.low * R.step, to: c.to === n ? L : c.to * R.step, tIn: time(c.from, c.low), tOut: time(c.low, c.to), v: V(c.low), end: end * R.step, tEnd: time(c.low, end),
    };
  });
}

export class Coach {
  constructor(spec) {
    this.S = stretches(spec);
    this.ideal = speedsFor(spec, 1).time;
    /* the places the clock is read at: in, slowest, in, slowest */
    this.marks = this.S.flatMap((c) => [c.from, c.low]);
    this.t = new Float64Array(this.marks.length);
    this.v = new Float64Array(this.S.length);
    /* the best lap there has been, and the last: { time, t, v, first } */
    this.best = null;
    this.last = null;
    this.next = -1;
  }

  /* Over the line, at `t` on the race's clock. */
  begin() {
    this.next = 0;
    this.v.fill(1e3);
  }

  /* Once a frame: `into` metres past the line at `t` on the race's clock. */
  frame(into, speed, t) {
    if (this.next < 0) {
      return;
    }
    while (this.next < this.marks.length && into >= this.marks[this.next]) {
      this.t[this.next] = t - Math.min(0.1, (into - this.marks[this.next]) / Math.max(5, speed));
      this.next += 1;
    }
    /* the least it went anywhere in the stretch it is in */
    const k = (this.next - 1) >> 1;
    if (k >= 0 && speed < this.v[k]) {
      this.v[k] = speed;
    }
  }

  /* Over the line again at `end`, `time` after the last. `ok` if it counts,
   * and `first` for a lap that was begun from the grid. */
  lap(time, end, ok, first) {
    this.last = this.next === this.marks.length ? {
      time, t: Float64Array.from(this.t, (q) => q - (end - time)), v: Float64Array.from(this.v), first,
    } : null;
    if (ok && this.last && (!this.best || time < this.best.time)) {
      this.best = this.last;
    }
    this.begin();
  }

  /* What there is to find in lap `b`, the most of it first, against a lap of
   * `aim` seconds: [{ name, s, do }]. `help` where the brakes were done for
   * the driver, who can do nothing about them. */
  say(aim, help = false, b = this.best) {
    if (!b) {
      return [];
    }
    const k = Math.max(1, Math.min(aim, b.time * 0.995) / this.ideal);
    const out = [];
    this.S.forEach((c, i) => {
      if (b.first && !i) {
        return;
      }
      const at = b.t[2 * i];
      const mid = b.t[2 * i + 1];
      const end = i + 1 < this.S.length ? b.t[2 * i + 2] : b.time;
      const into = mid - at - c.tIn * k;
      const away = end - mid - c.tOut * k;
      const s = into + away;
      if (s < LEAST) {
        return;
      }
      const slow = b.v[i] < (c.v / k) * 0.9;
      let what = away > into ? 'power' : 'late';
      if (into < -0.05 && slow) {
        what = 'early';
      } else if (slow && Math.min(into, away) > s * 0.25) {
        what = 'middle';
      }
      out.push({ name: c.name, s, do: help && what !== 'power' ? '' : what });
    });
    return out.sort((x, y) => y.s - x.s).slice(0, 2);
  }
}
