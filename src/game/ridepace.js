/*
 * ridepace.js: the splits of a medal. A time trial is read against somebody
 * all the way down and not only at the line, so the time at every mark is
 * said against a run that finishes on the next medal's own time.
 *
 * It is a real run and not a guess at one: the ride's own model, ridden down
 * the whole hill off the clock by hands that ride like that medal. The
 * bronze holds the pedal and stays in the middle, the silver takes the
 * inside of the corners, the gold does that and flips the jumps. Its times
 * are then stretched, by a few parts in a hundred, to finish on the medal's
 * time to the millisecond.
 *
 * Nobody is drawn on it. There was a rider on that time beside the player
 * once; the owner, 2026-12-23: "one rider at a time only, its a time trial".
 *
 * One is a few tens of milliseconds of work and it is kept, so it is made
 * under the loading screen and at the gate and never on a run.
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

import { RideModel, RIDE_STEP, riderSticks } from './ridemodel.js';
import { medalTimes } from './ridegoals.js';
import { legAt } from '../maps/downhill/course.js';

/* Longer than anybody holding the pedal takes down the longest hill. */
const MOST_S = 360;
/* How a medal rides by hand: how late it brakes, and how far over to the
 * inside it goes, of the room there is. */
const BY_HAND = [[0.3, 0], [0.7, 0.2], [0.7, 0.6]];
const made = new Map();

function hands(m, mode, n, st) {
  const c = m.course;
  const turn = legAt(c, m.s + m.v * 0.5).turn || legAt(c, m.s).turn || 0;
  st.hop = false;
  st.flip = 0;
  if (mode === 'manual') {
    /* the line it follows is moved over, by telling it that it is not there */
    const half = legAt(c, m.s).half - 0.42;
    const d = m.d;
    m.d += Math.sign(turn) * BY_HAND[n][1] * half;
    riderSticks(m, BY_HAND[n][0], st);
    m.d = d;
  } else {
    st.pedal = 1;
    st.brake = 0;
    st.whip = 0;
    st.steer = n > 0 ? Math.sign(turn) * 0.9 : 0;
  }
  st.pop = false;
  st.keys = false;
  if (n === 2 && mode === 'assist') {
    const lip = m.lips.find((f) => f.s > m.s);
    const far = lip ? lip.s - m.s : Infinity;
    st.hop = !m.air && far < m.v * 0.45 && far > 1.2;
    st.flip = m.air && m.airMs > 30 && m.airLeft() > 0.72 ? 1 : 0;
  }
}

/*
 * The run of medal n (0 bronze to 2 gold) on `course`: { ms, rode, splits },
 * `splits` the time at each s of `marks`, and `rode` what those hands took
 * before it was stretched. Null where there is no such medal.
 */
export function paceOf(course, mode, n, marks) {
  const ms = medalTimes(course.id, mode)[n];
  if (!(ms > 0)) {
    return null;
  }
  const key = `${course.id} ${mode} ${n}`;
  if (made.has(key)) {
    return made.get(key);
  }
  const m = new RideModel(course, mode);
  const st = {};
  const splits = [];
  let t = 0;
  let go = false;
  for (let i = 0; i < MOST_S / RIDE_STEP && m.s < course.finishS; i += 1) {
    hands(m, mode, n, st);
    m.step(st);
    m.tricks.length = 0;
    go = go || m.v > 0.3;
    if (!go) {
      continue;
    }
    t += RIDE_STEP;
    while (splits.length < marks.length && m.s >= marks[splits.length].s) {
      splits.push(t * 1000);
    }
  }
  const k = ms / (t * 1000);
  const out = { ms, rode: Math.round(t * 1000), splits: splits.map((v) => Math.round(v * k)) };
  made.set(key, out);
  return out;
}
