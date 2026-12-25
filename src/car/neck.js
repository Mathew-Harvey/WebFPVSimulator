/*
 * neck.js: a driver's head on its neck. Pure: no Three.js, nothing allocated
 * on a step.
 *
 * A weight on a spring with the car pulled about under it. All it is told is
 * how fast the car is going and which way it points, so what moves it is what
 * would: the brakes, a bend, a gear going in, a kerb, and whatever the car
 * hits, as hard as it hits it and to that side. Nothing here is played.
 *
 *   const n = new Neck();
 *   n.go(dt, vx, vy, vz, hx, hz)   the car's speed over the ground, m/s, and
 *                                  the way its nose points
 *   n.x, n.y, n.z                  where the head is from where it sits, m, in
 *                                  the car: ahead, up and to the right
 *   n.rest()                       sat still, for a car just put somewhere
 *   n.lean(ahead, right)           held there by so many g, for a page to show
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

const G = 9.81;
/* How stiff it is each way, 1/s2, from how far one steady g moves it: ahead
 * 22 mm, up 12, across 16. And how soon it is still again: a driver has the
 * belts and both feet against a car that brakes, and only a neck against one
 * that is hit from the side. */
const K = [G / 0.022, G / 0.012, G / 0.016];
const STILL = [0.95, 0.5, 0.45];
/* as far as the belts and the sides of the seat let it, m */
const MOST = [0.1, 0.035, 0.07];
/* a car whose speed is another by this much from one picture to the next was
 * put somewhere else, m/s */
const PUT = 40;

const {
  exp, sqrt, tanh, abs, min, ceil,
} = Math;

export class Neck {
  constructor() {
    this.q = [0, 0, 0];
    this.v = [0, 0, 0];
    this.was = [0, 0, 0];
    this.rest();
  }

  rest() {
    this.q.fill(0);
    this.v.fill(0);
    this.known = false;
    this.out();
  }

  go(dt, vx, vy, vz, hx, hz) {
    const { was, q, v } = this;
    if (dt <= 0) {
      return;
    }
    const dx = vx - was[0];
    const dy = vy - was[1];
    const dz = vz - was[2];
    was[0] = vx;
    was[1] = vy;
    was[2] = vz;
    if (!this.known || abs(dx) + abs(dy) + abs(dz) > PUT) {
      this.known = true;
      return;
    }
    /* the car leaves it behind by as much as its own speed changed */
    v[0] -= dx * hx + dz * hz;
    v[1] -= dy;
    v[2] -= dz * hx - dx * hz;
    const all = min(dt, 0.1);
    const n = ceil(all / 0.005);
    const h = all / n;
    for (let i = 0; i < 3; i += 1) {
      const slow = exp(-2 * STILL[i] * sqrt(K[i]) * h);
      for (let k = 0; k < n; k += 1) {
        v[i] = (v[i] - K[i] * q[i] * h) * slow;
        q[i] += v[i] * h;
      }
    }
    this.out();
  }

  lean(ahead, right) {
    this.v.fill(0);
    this.q[0] = -(ahead * G) / K[0];
    this.q[1] = 0;
    this.q[2] = -(right * G) / K[2];
    this.known = false;
    this.out();
  }

  out() {
    const { q } = this;
    this.x = MOST[0] * tanh(q[0] / MOST[0]);
    this.y = MOST[1] * tanh(q[1] / MOST[1]);
    this.z = MOST[2] * tanh(q[2] / MOST[2]);
  }
}
