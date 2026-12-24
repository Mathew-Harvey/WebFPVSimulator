/*
 * line.js: the way down a course that a rider takes. Nobody good rides the
 * middle of a trail: they go in wide, cut across the inside of the bend and run
 * out wide again, because that is the straightest way there is through it, and
 * the straightest is the fastest. A rider kept to the middle turns where the
 * trail turns, all at once, and looks like a tram.
 *
 * So the line is the one that bends the least of all those that fit between the
 * edges: every point of the course may go so far to either side, and each is
 * moved to where the points before and after it would have it, a long stride
 * first and then shorter ones, over and over until nothing much moves.
 *
 * The physics module drives a rider down it (./riders.js), so it is the same to
 * the last bit in every engine: plain sums and square roots and nothing else.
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

import { legAt, pointAt } from './course.js';

/* How near an edge the wheels go, metres: half a set of bars and a hand. And
 * on the made hills, which have walls and not a verge, a little more. */
const KEEP = 0.62;
const WALL = 1.2;
/* The most of a hill's width that is used: a wide one is still one trail. */
const MOST = 1.5;
/* How much of a bend's own radius may be cut off its inside. */
const INSIDE = 0.12;
/* Off the gate and at the line everybody is in the middle, metres. */
const CALM = 16;

const LINES = new WeakMap();

/*
 * The line of `course`: { at(s) how far to the left of the middle, bend(s) how
 * sharply it turns there, 1/m, left positive }.
 */
export function lineOf(course) {
  if (LINES.has(course)) {
    return LINES.get(course);
  }
  const n = Math.max(2, Math.ceil(course.length) + 1);
  const x = new Float64Array(n);
  const z = new Float64Array(n);
  const nx = new Float64Array(n);
  const nz = new Float64Array(n);
  /* how much room there is to the left of the middle, and to the right */
  const left = new Float64Array(n);
  const right = new Float64Array(n);
  const d = new Float64Array(n);
  const p = {};
  for (let i = 0; i < n; i += 1) {
    const s = Math.min(course.length, i);
    pointAt(course, s, p);
    x[i] = p.x;
    z[i] = p.z;
    nx[i] = p.hz;
    nz[i] = -p.hx;
    const half = course.open ? course.halfAt(s) - KEEP : legAt(course, s).half - WALL;
    const end = Math.min(1, Math.max(0, Math.min(s, course.finishS - s) - 6) / CALM);
    left[i] = Math.max(0, Math.min(MOST, half)) * end;
    right[i] = left[i];
  }
  /* The inside of a hairpin is no short cut: the tighter it is, the nearer the
   * middle a wheel has to stay to get round it at all. */
  for (let i = 2; i < n - 2; i += 1) {
    const turn = (nx[i - 2] * nz[i + 2] - nz[i - 2] * nx[i + 2]) / 4;
    const most = INSIDE / Math.max(0.01, turn < 0 ? -turn : turn);
    if (turn < 0) {
      left[i] = Math.min(left[i], most);
    } else {
      right[i] = Math.min(right[i], most);
    }
  }
  /* no room is lost or found in one stride */
  for (const W of [left, right]) {
    for (let i = 1; i < n; i += 1) {
      W[i] = Math.min(W[i], W[i - 1] + 0.12);
    }
    for (let i = n - 2; i >= 0; i -= 1) {
      W[i] = Math.min(W[i], W[i + 1] + 0.12);
    }
  }
  const px = (i) => x[i] + nx[i] * d[i];
  const pz = (i) => z[i] + nz[i] * d[i];
  for (const [k, times] of [[8, 60], [5, 60], [3, 80], [2, 60], [1, 40]]) {
    for (let t = 0; t < times; t += 1) {
      const on = t % 2 === 0;
      for (let q = 2 * k; q < n - 2 * k; q += 1) {
        const i = on ? q : n - 1 - q;
        const tx = (4 * (px(i - k) + px(i + k)) - px(i - 2 * k) - px(i + 2 * k)) / 6;
        const tz = (4 * (pz(i - k) + pz(i + k)) - pz(i - 2 * k) - pz(i + 2 * k)) / 6;
        const to = (tx - x[i]) * nx[i] + (tz - z[i]) * nz[i];
        d[i] = to > left[i] ? left[i] : (to < -right[i] ? -right[i] : to);
      }
    }
  }
  /* what it bends by, over the few metres a bike is long */
  const bend = new Float64Array(n);
  for (let i = 3; i < n - 3; i += 1) {
    const ax = px(i) - px(i - 3);
    const az = pz(i) - pz(i - 3);
    const bx = px(i + 3) - px(i);
    const bz = pz(i + 3) - pz(i);
    const cx = ax + bx;
    const cz = az + bz;
    const l = Math.sqrt((ax * ax + az * az) * (bx * bx + bz * bz) * (cx * cx + cz * cz));
    bend[i] = l > 0 ? (-2 * (ax * bz - az * bx)) / l : 0;
  }
  const read = (T, s) => {
    const u = s < 0 ? 0 : (s > n - 1 ? n - 1 : s);
    const i = Math.min(n - 2, Math.floor(u));
    return T[i] + (T[i + 1] - T[i]) * (u - i);
  };
  const out = { at: (s) => read(d, s), bend: (s) => read(bend, s) };
  LINES.set(course, out);
  return out;
}
