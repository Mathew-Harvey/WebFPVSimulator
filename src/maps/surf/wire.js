/*
 * wire.js: a surfer, as a room is told of them. A pose on the wire is a place
 * in the world (src/net/pose.js), and it is drawn a tenth of a second or more
 * after it was sent. A wave has gone a metre and a half by then, so a place in
 * the world would put every friend behind the face they are on. So what is
 * sent is a place ON A WAVE: x is how far off its crest, with which of the set
 * it is in the hundreds, and the page that hears it puts it back on that wave
 * wherever the wave has got to.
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

import { SET } from './wave.js';

const LANE = 180;
/* How far down whoever is not in the water is sent from, m: a page that has
 * its film or its set up on is a surfer nobody should see standing there. */
export const OFF_SEA = -60;
const N = SET.length;   /* every spot's set is as long */

/* `w` { px } from x in the world, on wave k at sea time t. */
export function toWire(brk, k, x, t) {
  const j = ((k % N) + N) % N;
  const off = Math.max(-85, Math.min(85, x - brk.crestX(k, t)));
  return off + (j - (N - 1) / 2) * LANE;
}

/*
 * AND WHOEVER IS SAT WAITING, who is as far as half way between two waves, and
 * that is twice as far from a crest as there is room to say. They are sent
 * nearer to the nearest one, by this much of it, and with the nose straight out
 * to sea, which nobody surfing has for more than a picture: that is how they are
 * known, and put back.
 */
const SAT = 0.45;
export function satWire(brk, k, x, t) {
  const near = k - Math.round((x - brk.crestX(k, t)) / (brk.period * brk.speed));
  const c = brk.crestX(near, t);
  return toWire(brk, near, c + (x - c) * SAT, t);
}
export const isSat = (nx, nz) => nx < -0.5 && Math.abs(nz) < 0.02;
export function satAt(pose, brk, t) {
  const c = brk.crestX(pose.wave, t);
  return c + (pose.px - c) / SAT;
}

/* A pose heard, put back in the sea in place: px, and `wave`, which one. */
export function unwire(pose, brk, t) {
  const j = Math.max(0, Math.min(N - 1, Math.round(pose.px / LANE + (N - 1) / 2)));
  const off = pose.px - (j - (N - 1) / 2) * LANE;
  /* the one of its kind that is in the bay now */
  const mid = (t - 24) / brk.period;
  const k = j + Math.round((mid - j) / N) * N;
  pose.px = brk.crestX(k, t) + off;
  pose.wave = k;
  return pose;
}
