/*
 * bulbs.js: the cameras in the stand going off as a car comes by sideways.
 *
 * A glint of four points where somebody holds one up, a tenth of a second
 * long, out of the batch the tyre smoke is drawn in (../../car/fx.js): a
 * handful of quads there and nothing else. They go for a slide and not for a
 * car, so a stand that lights up is one that has been given something to
 * look at, and after dark there are three for every one by day.
 *
 *   B = new Bulbs(fx, seats, 1)    x, y, z of everybody, one after another, and
 *                                  how many go off: a small batch is for smoke
 *   B.frame(s, p, show, dark, cam)  a car at `p`, `show` 0 to 1 how much of one
 *   B.pop(n)                       and all at once, for whatever was cheered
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

/* m: how far off a car is worth one, and how near the lens a glint is not
 * drawn: that close it is as large as the car */
const FAR = 85;
const NEAR = 9;
/* a second, of a full stand at a car that is right round, after dark */
const MOST = 26;
/* s: before the same camera goes off again */
const WINDS = 1.4;

export class Bulbs {
  constructor(fx, seats, part = 1) {
    this.fx = fx;
    this.part = part;
    this.seats = seats;
    this.n = seats ? seats.length / 3 : 0;
    this.went = new Float32Array(this.n).fill(-9);
    this.t = 0;
    this.owed = 0;
    this.all = 0;
    /* how many there have been: for a check */
    this.gone = 0;
  }

  pop(n) {
    this.all = Math.min(24, this.all + n);
  }

  /* `cam` is the lens, [x, y, z, lookX, lookY, lookZ]: only those that are in
   * the picture go off. */
  frame(dt, p, show, dark, cam) {
    if (!this.n) {
      return;
    }
    this.t += dt;
    this.owed += dt * MOST * this.part * Math.max(0, show - 0.2) * (dark ? 1 : 0.4);
    /* a cheer's go off over a third of a second, and not as one lamp */
    const now = Math.min(this.all, dt * 60);
    this.all -= now;
    this.owed = Math.min(6, this.owed + now * this.part * (dark ? 1 : 0.5));
    for (; this.owed >= 1; this.owed -= 1) {
      this.ask(p, cam);
    }
  }

  /* Somebody, anybody, who has the car before them and is before the lens. */
  ask(p, cam) {
    const S = this.seats;
    const fx = cam[3] - cam[0];
    const fz = cam[5] - cam[2];
    const f = Math.hypot(fx, fz) || 1;
    const from = Math.floor(Math.random() * this.n);
    for (let k = 0; k < this.n; k += 1) {
      const i = (from + k) % this.n;
      const x = S[i * 3] - cam[0];
      const z = S[i * 3 + 2] - cam[2];
      const on = (x * fx + z * fz) / f;
      if (on > NEAR && on < FAR && Math.abs(x * fz - z * fx) < on * f && this.t - this.went[i] > WINDS
        && Math.hypot(S[i * 3] - p[0], S[i * 3 + 2] - p[2]) < FAR) {
        this.went[i] = this.t;
        this.one(S[i * 3], S[i * 3 + 1], S[i * 3 + 2], x / Math.hypot(x, z), z / Math.hypot(x, z), on);
        return;
      }
    }
  }

  /* `ax` and `az` the way it is looked at, and from how far: held out in front
   * of whoever has it, and drawn larger the further off it is, as a light is
   * seen, or across the infield it is a speck. */
  one(x, y, z, ax, az, far) {
    const { fx } = this;
    const k = (0.8 + 0.5 * Math.random()) * (0.7 + far / 32);
    const life = 0.1 + 0.06 * Math.random();
    x -= ax * 0.7;
    z -= az * 0.7;
    /* two strokes, up and across, and what they cross on */
    fx.add(x, y - 0.15, z, 0, 3, 0, life, 0.1 * k, 0, 0, 1, 1, 1, 0.94);
    fx.add(x + az * 0.15, y, z - ax * 0.15, -az * 3, 0.5, ax * 3, life, 0.08 * k, 0, 0, 1, 1, 1, 0.94);
    fx.add(x, y - 0.12 * k, z, 0, 0, 0, life, 0.2 * k, 0.5, 0, 2, 1, 1, 0.94);
    this.gone += 1;
  }
}
