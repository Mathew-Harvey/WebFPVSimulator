/*
 * wheelhands.js: where a driver's hands are on the wheel. Pure: no Three.js,
 * nothing allocated on a turn.
 *
 * Both hands stay where they took hold and go round with the wheel, until an
 * arm is as far over as an arm goes. Then the one that came over the top lets
 * go and takes the rim again at its own side, and when the other is right
 * round it lets go too and takes the grip that has come round to it. One of
 * them is always on the wheel, and no hand ever slides on it.
 *
 *   const h = new Hold();
 *   h.turn(a, dt)   the wheel is at `a`, radians, right positive
 *   h.at[i]         how far round from its own side hand i is (0 right, 1 left)
 *   h.off[i]        0 on the wheel, 1 half way between two holds
 *   h.in[i]         how much nearer the middle the rim is there, m, negative
 *   h.pull(up)      a paddle, up or down, and h.tap[i] is 1 as it is pressed
 *   h.still         true while both are where they began and doing nothing
 *
 * AND HOW FAST THEY CAN BE. In a crash the front wheels of a car are where its
 * axle is going, and swap from one lock to the other in a tenth of a second,
 * eight times over: that is the sums, which no pair of arms and no rack does.
 *
 *   const a = new Arms();
 *   a.turn(x, dt, wild)  the wheel as it is drawn, for one that is at `x`:
 *                        there, while `wild` is 0, and as fast as arms go in a
 *                        crash at 1. a.at is the same again.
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

const {
  PI, abs, sign, min, max, sin,
} = Math;
/* The hand that goes over the top, and the one that goes under: how far round
 * the wheel is when it moves, and where on the rim it then holds, from where
 * it began. It goes back at LESS than it came by, so a wheel held just there
 * does not have it go to and fro. */
const OVER = [[1.3, 1.5], [2.9, PI], [4.4, 3.7]];
const UNDER = [[2.6, PI]];
const LESS = 0.45;
/* every hold each hand has, in the order it comes to them, the wheel right to
 * left: the right hand goes under when the wheel goes right */
const HOLDS = [
  [...OVER].reverse().map((h) => -h[1]).concat(0, UNDER.map((h) => h[1])),
  UNDER.map((h) => -h[1]).concat(0, OVER.map((h) => h[1])),
];
/* and how near one another two hands may be, radians */
const APART = 0.62;
/* s from one hold to the next, and for a paddle */
const MOVE = 0.21;
const TAP = 0.17;

const holdOf = (T, turned, now) => {
  let k = 0;
  for (const [from, at] of T) {
    if (turned > (now >= at - 0.01 ? from - LESS : from)) {
      k = at;
    }
  }
  return k;
};
/* a rim with a flat foot: down there it is nearer the middle */
const rimAt = (k) => -0.027 * max(0, 1 - abs(k - 1.5) / 0.75);

export class Hold {
  constructor() {
    this.at = [0, 0];
    this.off = [0, 0];
    this.in = [0, 0];
    this.tap = [0, 0];
    this.still = true;
    this.hands = [0, 1].map(() => ({
      from: 0, to: 0, t: 1, press: 0,
    }));
  }

  pull(up) {
    this.hands[up ? 0 : 1].press = TAP;
  }

  turn(a, dt) {
    const s = sign(a) || 1;
    const turned = abs(a);
    this.still = true;
    for (let i = 0; i < 2; i += 1) {
      const h = this.hands[i];
      const other = this.hands[1 - i];
      if (h.t < 1) {
        h.t = min(1, h.t + dt / MOVE);
      }
      /* turned right, the left hand is the one that comes over */
      const k = s * holdOf((s > 0) === (i === 1) ? OVER : UNDER, turned, s * h.to > 0 ? abs(h.to) : 0);
      if (k !== h.to && h.t >= 1 && other.t >= 1) {
        /* one hold at a time, and not to where the other hand is */
        const L = HOLDS[i];
        const to = L[L.indexOf(h.to) + sign(k - h.to)];
        const gap = abs(PI + other.to - to) % (2 * PI);
        if (min(gap, 2 * PI - gap) > APART) {
          h.from = h.to;
          h.to = to;
          h.t = 0;
        }
      }
      const u = h.t * h.t * (3 - 2 * h.t);
      this.at[i] = a - h.from - (h.to - h.from) * u;
      this.off[i] = h.t < 1 ? sin(PI * h.t) : 0;
      this.in[i] = rimAt(abs(h.from)) * (1 - u) + rimAt(abs(h.to)) * u;
      h.press = max(0, h.press - dt);
      this.tap[i] = h.press > 0 ? sin((PI * h.press) / TAP) : 0;
      if (h.to || h.t < 1 || h.press > 0) {
        this.still = false;
      }
    }
  }
}

/* the most a driver turns a wheel that is being torn about, rad/s, what it is
 * let go round from one way to the other at, rad/s each second, how eagerly it
 * is after where it should be, and how long after a crash that lasts, s */
const TOP = 8;
const TURN = 90;
const AFTER = 11;
const CALMS = 0.7;

export class Arms {
  constructor() {
    this.at = 0;
    this.v = 0;
    this.wild = 0;
  }

  turn(x, dt, wild) {
    if (!(dt > 0)) {
      return this.at;
    }
    this.wild = max(wild, this.wild - dt / CALMS);
    const w = this.wild;
    if (w <= 0) {
      /* the car's own, and not a frame behind it */
      this.v = (x - this.at) / dt;
      this.at = x;
      return x;
    }
    const top = TOP / w;
    const gap = x - this.at;
    const want = max(-top, min(top, gap * min(1 / dt, AFTER / w)));
    const most = (TURN * dt) / (w * w);
    /* (what it was doing before is what an arm could not have been) */
    this.v = max(-top, min(top, this.v));
    this.v += max(-most, min(most, want - this.v));
    this.at += this.v * dt;
    return this.at;
  }
}
