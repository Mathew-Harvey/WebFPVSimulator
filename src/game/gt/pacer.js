/*
 * THE CAR ON A MEDAL'S TIME. A best lap has its own ghost to chase, and
 * somebody who has none yet, or whose best is a second off the next medal, had
 * a number to beat and nothing to see. This is a car that does that time to
 * the tenth: down the racing line, as quick on the straights as the player's
 * and with less of the tyres used in the bends, which is where it is slower.
 *
 * It is a line of places by the clock, the same as a ghost that was driven
 * (gt.js keepGhost), worked out once as a practice begins.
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

/* How much of the tyres a time `share` of a perfect lap's is: near enough,
 * and what is left over is made up all the way round. */
const gripOf = (share) => Math.max(0.4, share ** -2.3);

/* `from` to `to` metres past the line in `time` seconds: { path, by }, where
 * it is every `ms` as gt.js keeps a ghost, and when it went by each `mark`
 * metres. */
export function pacer(spec, share, from, to, time, ms, mark = 100) {
  const R = ring();
  const P = racePath();
  const { v } = speedsFor(spec, gripOf(share));
  const { n } = P;
  const i0 = Math.round((((from + R.startS) % R.length) + R.length) % R.length / R.step) % n;
  const count = Math.max(1, Math.round((to - from) / R.step));
  const at = new Float64Array(count + 1);
  for (let k = 0; k < count; k += 1) {
    const i = (i0 + k) % n;
    at[k + 1] = at[k] + P.ds[i] / ((v[i] + v[(i + 1) % n]) / 2);
  }
  const scale = time / at[count];
  const path = [];
  const by = [];
  let k = 0;
  for (let t = 0; t <= time * 1000; t += ms) {
    const u = t / 1000 / scale;
    while (k < count - 1 && at[k + 1] < u) {
      k += 1;
    }
    const f = Math.min(1, (u - at[k]) / (at[k + 1] - at[k]));
    const a = (i0 + k) % n;
    const b = (a + 1) % n;
    const mix = (A) => A[a] + (A[b] - A[a]) * f;
    path.push(Math.round(mix(P.x) * 100), Math.round(mix(P.z) * 100), Math.round(mix(P.hx) * 1000), Math.round(mix(P.hz) * 1000));
  }
  for (let m = 0; m <= to - from; m += mark) {
    by.push(Math.round(at[Math.min(count, Math.round(m / R.step))] * scale * 1000) / 1000);
  }
  return { path, by };
}
