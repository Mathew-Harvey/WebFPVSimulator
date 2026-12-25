/*
 * filmed.js: the runs a pilot films on a downhill track, played by the clock.
 *
 * They were ridden: by the game's own bike, with the sticks a player has, by
 * riders who look where they are going (scripts/bike-film.js), and film/ID.js
 * is where each of them was ten times a second, and when they left the ground
 * and when they came off. They used to be one line and one speed round a loop
 * in the physics module, so every rider's every run was the same run: nobody
 * braked for a corner, pumped a roller, held a slide, got one wrong or fell.
 *
 * What it is here is a curve through those places. A pose is a function of the
 * clock and of nothing else, and where the bike is comes out of + - * / and
 * square roots alone, so it is the same on every machine to the bit and what
 * the craft hits is too. In the air the height is the throw's own sum.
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

import { packed, unpacked } from '../../share/ridetape.js';
import { pointAt, wheelGround } from './course.js';

/* How often a place is kept, a second. */
export const HZ = 10;
const SPAN = 1000 / HZ;
/* WHAT IS KEPT, and how many of a unit there are of each: down the course and
 * to the left of the middle, m; nose up, over to the left, tail out to the
 * right, the bars to the left and the whip, rad; and how far the legs are
 * loaded, 0 to 1. After them a number of the two hands and feet: twice how hard the
 * brakes are on, 0 to 4, and one more for turning the pedals. */
export const KEPT = ['s', 'd', 'pitch', 'roll', 'yaw', 'steer', 'whip', 'load'];
const UNIT = [100, 100, 100, 100, 100, 100, 100, 20];
/* How long somebody takes to get up, stand the bike up and get back on (./afoot.js),
 * ms. */
export const UP_MS = 4400;
const G = 9.81;
/* The turn of the track is taken over as much of it as is ridden from one row to
 * the next: over less, a corner that begins at once was a tenth of a second of
 * going two metres a second quicker. */
const TURN_M = 1.4;

/* The text of it is ../../share/ridetape.js's, `log` a row of KEPT and the hands
 * for every moment. */
const UNITS = [...UNIT, 1];
export const encode = (log) => packed(log, UNITS, 2);

/*
 * WHAT THEY DO FOR THE CAMERA, for every flight of a run: 1 with their hands
 * off, -1 with a foot off, or 0. The last big jump before the line is where
 * a rider lets go, every other run of it, and two of the five have a foot out
 * on the two jumps they whip the furthest. A long flight only, and nothing on
 * one that ends on the ground.
 */
const STUNT_V = 5.5;
const SHOWY = new Set([0, 3]);
function showsOf(r) {
  const W = r.T[KEPT.indexOf('whip')];
  const { air, over } = r;
  const whips = air.map(([t0, t1]) => (t1 - t0 < 950 || r.falls.some((f) => f[0] > t0 - 100 && f[0] < t1 + 900) ? -1 : Math.abs(W[Math.round((t0 + t1) / 2 / SPAN)] || 0)));
  const last = whips.findLastIndex((w, i) => w >= 0 && air[i][1] < over && over - air[i][1] < 13000);
  const feet = SHOWY.has(r.who) ? whips.map((w, i) => i).filter((i) => whips[i] > 0.35).sort((a, b) => whips[b] - whips[a] || b - a).slice(0, 2) : [];
  return whips.map((w, i) => (feet.includes(i) ? -1 : (i === last && w < 0.3 && r.nth % 2 === 0 ? 1 : 0)));
}

/*
 * `data` is film/ID.js's: a list of runs, { who, over, n, text, air: [[off, down, how high, how fast
 * up]], falls: [[when, v, vy, psi, ms, turn, spin over, dug]] }, times in ms from the drop
 * in. Returns
 *   runs             [{ who, over, len }]: when it is over the line, and when
 *                    it stands in the arena
 *   at(run, t, out)  a rider's ride at t ms into a run, into what
 *                    ./riders.js says a ride is
 */
export function playedOf(course, data) {
  const ground = wheelGround(course);
  /* up a bank with the wheels on it, over a bike's length */
  const rise = course.riseAt ? (s, d) => (course.riseAt(s, d) + course.riseAt(s - 0.5, d) + course.riseAt(s + 0.5, d)) / 3 : () => 0;
  const runs = data.map((r, nth) => ({
    nth, shows: null, who: r.who, over: r.over, len: (r.n - 1) * SPAN, n: r.n, text: r.text, T: null, air: r.air, falls: r.falls, fells: [], hint: 0,
  }));
  const p = {};
  function at(run, t, out) {
    const r = runs[run];
    /* read when its turn comes: they are ten, and one is on the hill */
    if (!r.T) {
      r.T = unpacked(r.n, r.text, UNITS, 2);
      r.shows = showsOf(r);
    }
    const { T, n } = r;
    const f = t <= 0 ? 0 : (t >= r.len ? n - 1 : t / SPAN);
    const i = Math.min(n - 2, Math.floor(f));
    const u = f - i;
    const a = i ? i - 1 : 0;
    const b = i + 1;
    const e = i + 2 < n ? i + 2 : n - 1;
    /* a curve that goes through every one of them, and how fast along it */
    const u2 = u * u;
    const u3 = u2 * u;
    const wa = (2 * u2 - u3 - u) * 0.5;
    const wi = (3 * u3 - 5 * u2 + 2) * 0.5;
    const wb = (4 * u2 - 3 * u3 + u) * 0.5;
    const we = (u3 - u2) * 0.5;
    const ga = (4 * u - 3 * u2 - 1) * 0.5 * HZ;
    const gi = (9 * u2 - 10 * u) * 0.5 * HZ;
    const gb = (8 * u - 9 * u2 + 1) * 0.5 * HZ;
    const ge = (3 * u2 - 2 * u) * 0.5 * HZ;
    for (let j = 0; j < KEPT.length; j += 1) {
      const V = T[j];
      out[KEPT[j]] = V[a] * wa + V[i] * wi + V[b] * wb + V[e] * we;
    }
    const S = T[0];
    const D = T[1];
    const went = t > 0 && t < r.len;
    const along = went ? S[a] * ga + S[i] * gi + S[b] * gb + S[e] * ge : 0;
    const across = went ? D[a] * ga + D[i] * gi + D[b] * gb + D[e] * ge : 0;
    const { s, d } = out;
    pointAt(course, s, p);
    out.on = true;
    out.still = !went;
    out.x = p.x + p.hz * d;
    out.z = p.z - p.hx * d;
    out.hx = p.hx;
    out.hz = p.hz;
    /* how fast over the ground: d is to the left, and a middle that turns
     * takes who is out to one side of it round quicker or slower */
    pointAt(course, s - TURN_M / 2, p);
    const bx = p.hx;
    const bz = p.hz;
    pointAt(course, s + TURN_M / 2, p);
    const wide = 1 + ((bx * p.hz - bz * p.hx) * d) / TURN_M;
    out.vx = out.hx * along * wide + out.hz * across;
    out.vz = out.hz * along * wide - out.hx * across;
    out.v = Math.sqrt(out.vx * out.vx + out.vz * out.vz);
    const hands = T[KEPT.length][u < 0.5 ? i : b];
    out.pedal = went && hands % 2 === 1;
    out.brake = Math.floor(hands / 2) / 4;
    /* OFF THE GROUND it goes by the throw, brought to meet the ground where
     * the recording has it landing */
    out.air = 0;
    out.stunt = 0;
    /* down it without a fall: an arm up, over the line */
    out.cheer = s > course.finishS && !r.falls.length ? Math.min(1, (s - course.finishS) / 4) : 0;
    out.down = 0;
    out.up = 0;
    out.fell = null;
    let y = ground(s) + rise(s, d);
    out.vy = 0;
    const A = r.air;
    let h = r.hint;
    if (h >= A.length || A[h][0] > t) {
      h = 0;
    }
    while (h < A.length && A[h][1] <= t) {
      h += 1;
    }
    r.hint = h;
    if (h < A.length && t > A[h][0]) {
      const [t0, t1, y0, vy, y1] = A[h];
      const q = (t - t0) / 1000;
      const all = (t1 - t0) / 1000;
      const end = y0 + vy * all - 0.5 * G * all * all;
      const arc = y0 + vy * q - 0.5 * G * q * q + ((y1 - end) * q) / all;
      y = arc > y - 0.05 ? arc : y;
      out.air = q / all;
      const most = Math.min(q - 0.16, all - q - 0.16) * STUNT_V;
      out.stunt = r.shows[h] && most > 0 ? r.shows[h] * Math.min(1, most) : 0;
      out.vy = vy - G * q;
    }
    out.y = y;
    out.lay = out.air > 0 ? -out.whip * 0.72 : 0;
    /* DOWN, and up again */
    for (let k = 0; k < r.falls.length; k += 1) {
      const F = r.falls[k];
      const since = t - F[0];
      if (since >= 0 && since < F[4] + UP_MS) {
        out.fell = fallOf(run, k);
        out.down = Math.max(0.01, F[4] - since);
        out.up = since > F[4] ? (since - F[4]) / UP_MS : 0;
      }
    }
    return out;
  }
  /* One fall, whole and always the same thing, as ./tumble.js wants it: how the
   * bike was stood when it began is the recording's a moment before. */
  function fallOf(run, k) {
    const r = runs[run];
    if (!r.fells[k]) {
      const [t, v, vy, psi, ms, turn, over, dug] = r.falls[k];
      const a = {};
      r.fells[k] = {
        v, vy, psi, ms, least: ms, turn, over, dug: Boolean(dug), at: a,
      };
      at(run, t - 1, a);
    }
    return r.fells[k];
  }
  return { runs, at };
}
