/*
 * fireworks.js: rockets over the track for whoever has won the Cup.
 *
 * Three battles is a long way to come for a sheet with a word on it. So while
 * the winner goes round and round with the trophy on the roof (./win.js) they
 * go up behind it: a streak, and then a ball, a ring or a willow of stars that
 * hang on the air and fall, in the colours of the cup that was won.
 *
 * They are drawn by what draws the smoke (../../car/fx.js, a spark with a drag
 * on it), so a sky full of them is no draw more, and there are none at any
 * other time.
 *
 *   F = new Fireworks(fx, sound, [r, g, b] list, part)
 *   F.frame(dt, at, cam)      `at` where the cars are, `cam` the lens, which
 *                             they are put in front of, high and well behind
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
/* m: how far behind the cars, and how high one opens */
const FAR = [52, 74];
const HIGH = [22, 34];
/* s: the way up, and what is between one and the next */
const RISE = 0.75;
const NEXT = [0.35, 0.85];
/* what a star's drag is: fx.js has the same */
const DRAG = 1.7;
const SOUND = 343;

const mix = (a, b, t) => a + (b - a) * t;
const between = ([a, b]) => mix(a, b, Math.random());

export class Fireworks {
  constructor(fx, sound, dyes, part = 1) {
    this.fx = fx;
    this.sound = sound;
    this.dyes = dyes;
    this.part = part;
    this.wait = 0.3;
    this.up = [];
    this.n = 0;
  }

  frame(dt, at, cam) {
    if (dt <= 0) {
      return;
    }
    this.wait -= dt;
    if (this.wait <= 0) {
      this.wait += between(NEXT);
      this.send(at, cam);
    }
    for (const r of this.up) {
      r.t -= dt;
      if (r.t <= 0) {
        this.open(r);
      }
    }
    this.up = this.up.filter((r) => r.t > 0);
  }

  /* One goes up, somewhere in the width of the picture. */
  send(at, cam) {
    const way = Math.atan2(cam[5] - cam[2], cam[3] - cam[0]) + (Math.random() - 0.5) * 0.8;
    const far = between(FAR);
    const x = at[0] + Math.cos(way) * far;
    const z = at[2] + Math.sin(way) * far;
    const high = between(HIGH);
    const run = (1 - Math.exp(-DRAG * RISE)) / DRAG;
    const c = this.dyes[0];
    this.fx.add(x, at[1], z, 0, high / run, 0, RISE, 0.26, 1, 0, 1, c[0], c[1], c[2]);
    this.up.push({
      x, y: at[1] + high - 0.8, z, t: RISE, far, hx: -Math.sin(way), hz: Math.cos(way),
    });
  }

  /* For a picture (take.js): four of them open at once over a car at `at`, the
   * lens looking `way`, two a little before the others. `wait(s)` lets time by. */
  still(at, way, wait) {
    const far = 62;
    [[-0.36, 21], [0.12, 27], [-0.14, 25], [0.37, 20]].forEach(([a, high], k) => {
      this.open({
        x: at[0] + Math.cos(way + a) * far, y: at[1] + high, z: at[2] + Math.sin(way + a) * far, far, hx: -Math.sin(way), hz: Math.cos(way),
      });
      if (k % 2) {
        wait(k === 1 ? 0.35 : 0.5);
      }
    });
  }

  open(r) {
    const { fx, dyes } = this;
    this.n += 1;
    const kind = this.n % 3;
    const dye = dyes[this.n % dyes.length];
    const pale = dyes[(this.n + 1) % dyes.length];
    const many = Math.round((kind === 2 ? 48 : 64) * this.part);
    const fast = 27 + 9 * Math.random();
    fx.add(r.x, r.y - 1.4, r.z, 0, 0, 0, 0.1, 2, 0.5, 0, 2, 1, 0.97, 0.86);
    for (let k = 0; k < many; k += 1) {
      /* even all over a ball, or the ball has a seam and a thin side */
      const up = 1 - (2 * (k + 0.5)) / many;
      const flat = Math.sqrt(1 - up * up);
      const a = k * 2.39996;
      let v = [Math.cos(a) * flat, up, Math.sin(a) * flat];
      let c = k % 4 ? dye : pale;
      let hard = fast * (0.93 + 0.14 * Math.random());
      let life = 1.25 + 0.4 * Math.random();
      if (kind === 1) {
        /* a ring, tipped, with a small ball in the middle of it */
        const ring = k < many * 0.66;
        const q = (k / (many * 0.66)) * Math.PI * 2;
        if (ring) {
          v = [r.hx * Math.cos(q), 0.92 * Math.sin(q), r.hz * Math.cos(q)];
        }
        c = ring ? dye : pale;
        hard *= ring ? 1 : 0.42;
      } else if (kind === 2) {
        /* a willow: gold, slow, and a long time coming down */
        c = k % 5 ? dyes[0] : dyes[1];
        hard *= 0.8;
        life = 1.9 + 0.6 * Math.random();
      }
      fx.add(r.x, r.y, r.z, v[0] * hard, v[1] * hard + 2, v[2] * hard, life, 0.3 + 0.12 * Math.random(), 1, 0, 1, c[0], c[1], c[2]);
    }
    if (this.sound) {
      /* as far off as it is, and quieter than an engine */
      const late = r.far / SOUND;
      this.sound.shot(120, 0.7, 0.75, 420, 'lowpass', late);
      this.sound.shot(900, 0.5, 0.12, 160, 'bandpass', late);
      if (kind === 2) {
        for (let k = 0; k < 7; k += 1) {
          this.sound.shot(2600 + 900 * Math.random(), 3, 0.06, 26, 'bandpass', late + 0.7 + 0.13 * k + 0.08 * Math.random());
        }
      }
    }
  }
}
