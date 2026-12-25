/*
 * bot.js: a driver for a drift car. Pure: no Three.js, no DOM.
 *
 * IT DRIVES THE CAR THE PLAYER DRIVES (src/car/carmodel.js) with the same
 * four tyres and the same pedals, and it is not moved along a rail. So it can
 * be beaten for a reason, bumped off its line, and read: it brakes where a
 * driver would and throws the car in where a driver would. It is also the
 * proof that the car can be driven, because the check that every map's road
 * can be drifted from end to end is this bot doing it.
 *
 * HOW IT DRIVES. It looks down the road by what its speed needs, and wants
 * three things there: a place across the road (out before a corner, in at the
 * tightest, out again), an angle for the car to be at, and a speed. The
 * steering is asked for the angle and for the bend, the throttle holds the
 * speed and feeds the slide, the brake takes off what is too much, and the
 * hand brake starts a slide the weight of the car will not.
 *
 * SKILL is 0, 1 or 2: how much angle it dares, how near the limit it corners,
 * how close it chases, and how much its hands wander.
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

import { at, find, fromStart, wrapS } from './course.js';

const G = 9.81;
const clamp = (x, a, b) => (x < a ? a : (x > b ? b : x));

export const SKILLS = [
  {
    name: 'Rookie', angle: 0.47, pace: 0.95, top: 27, gap: 5.5, wander: 0.4, line: 0.35,
  },
  {
    name: 'Pro', angle: 0.6, pace: 0.96, top: 28.5, gap: 2.8, wander: 0.2, line: 0.55,
  },
  {
    name: 'Legend', angle: 0.84, pace: 1.05, top: 30, gap: 1.1, wander: 0.05, line: 0.95,
  },
];

/* The driver in the other seat (./help.js): nobody's rival, so what a rival is
 * given to be beaten by is never taken from the help. They hang it out less
 * than a judge wants and go a long way wide of the posts: somebody new gets as
 * much for it as with a better one there (40 of a hundred, the mean of nine
 * roads), and somebody who has learnt the game, who got 53 for holding a key
 * down, gets 43, and 50 and more for driving it themselves.
 *
 * THEY HUNG IT OUT TWENTY SIX DEGREES, and eighteen in a small bend, for that,
 * and it was only a drift for whoever held the key right over: somebody new taps
 * and looks, and went round Copper Hollow at fifteen with one second in a
 * hundred sideways. It is forty in every bend now, and holding the key over adds
 * a quarter where it was nine tenths (FULLER), so the most there is of it and
 * what the most is paid are as they were. */
export const HELPER = {
  name: '', angle: 0.7, least: 1, pace: 0.95, top: 28, gap: 5.5, wander: 0.3, line: 0.4, tipped: 3,
};

/*
 * A HARDER RIVAL HAS TO BE HARDER, on every road there is. On most of them, and
 * so on most a player builds, the three above are a clear five marks apart as
 * they stand. These are the roads where they are not, one bend and a wall for
 * the most part, with what each of the three drives by there instead, found by
 * driving it (`node scripts/car-check.js --levels --road=NAME` finds a road's
 * again, and check:drive holds all of them, these and the rest). [angle, pace,
 * line], line being how much of the way to the marks they put the car. A road
 * is known by its name and its length, so one that is laid again is asked for
 * again, and until then is driven by the numbers above.
 */
export const LEVELS = {
  /* the whole laps, which is what a run is */
  'drhoshi:lap 540': [[0.48, 0.9, 0.2], [0.6, 1.07, 0.2], [0.8, 1.2, 0.8]],
  'drkiri:lap 1019': [[0.48, 0.9, 0.2], [0.6, 1.07, 0.2], [0.9, 1.13, 0.7]],
  'drbowl:lap 708': [[0.48, 0.9, 0.2], [0.6, 0.88, 0.6], [0.84, 0.98, 0.8]],
  'drfuta:lap 2121': [[0.5, 0.95, 0.4], [0.66, 0.98, 0.6], [0.78, 1.08, 1]],
  'drmomi:lap 1757': [[0.42, 0.98, 0.3], [0.7, 0.98, 0.8], [0.84, 1.1, 0.9]],
  'drclay:lap 4087': [[0.58, 0.9, 0.3], [0.6, 0.96, 0.5], [0.9, 1.13, 0.7]],
  'drharbor:lap 3211': [[0.54, 0.88, 0.3], [0.6, 1.07, 0.2], [0.84, 0.98, 0.8]],
  'drtoge:lap 3790': [[0.54, 0.88, 0.3], [0.66, 0.9, 0.7], [0.78, 1.08, 1]],
  'gtring:lap 2574': [[0.5, 0.95, 0.4], [0.56, 0.94, 0.5], [0.84, 0.98, 0.8]],
  'gtparco:lap 5789': [[0.5, 0.95, 0.4], [0.6, 0.96, 0.5], [0.78, 0.96, 1]],
  'gtridge:lap 3596': [[0.5, 0.95, 0.4], [0.6, 0.96, 0.5], [0.84, 1.1, 0.9]],
  'gtreiho:lap 4555': [[0.5, 0.95, 0.4], [0.66, 0.98, 0.6], [0.7, 1.16, 1.3]],
  'gteifelgp:lap 5128': [[0.5, 0.95, 0.4], [0.6, 0.96, 0.5], [0.84, 0.98, 0.8]],
  'gtmount:lap 6188': [[0.58, 0.9, 0.3], [0.62, 0.98, 0.8], [0.84, 1.1, 0.9]],
  'gtardennes:lap 6993': [[0.5, 0.95, 0.4], [0.6, 0.96, 0.5], [0.78, 1.01, 1]],
  'gtnuit:lap 13619': [[0.5, 0.95, 0.4], [0.6, 0.96, 0.5], [0.84, 1.1, 0.9]],
  'gteifel:lap 20775': [[0.5, 0.95, 0.4], [0.56, 1.05, 0.8], [0.84, 1.01, 1]],
  'drift 731': [[0.42, 0.98, 0.3], [0.6, 1.07, 0.2], [0.9, 1.13, 0.7]],
  'dock 759': [[0.54, 0.88, 0.3], [0.6, 0.88, 0.6], [0.8, 1.2, 0.8]],
  'm:trk-1b4a7d00 292': [[0.5, 0.95, 0.4], [0.56, 0.94, 0.5], [0.8, 1.2, 0.8]],
  'gtring:1690-2612 921': [[0.47, 1.05, 0.5], [0.6, 0.88, 0.6], [0.7, 1.16, 1.3]],
  'gteifel:14370-15110 740': [[0.5, 0.95, 0.4], [0.7, 0.98, 0.8], [0.84, 1.1, 0.9]],
  'gteifel:3800-4560 760': [[0.47, 1.05, 0.5], [0.6, 0.88, 0.6], [0.78, 0.96, 1]],
  'gteifel:8010-8330 320': [[0.5, 0.95, 0.4], [0.6, 1.07, 0.2], [0.84, 0.98, 0.8]],
  'gteifelgp:3355-3830 474': [[0.5, 0.95, 0.4], [0.6, 0.96, 0.5], [0.84, 1.1, 0.9]],
  'gtridge:2540-3080 540': [[0.58, 0.9, 0.3], [0.6, 0.88, 0.6], [0.84, 1.1, 0.9]],
  'drhoshi:376-600 223': [[0.48, 0.9, 0.2], [0.6, 0.88, 0.6], [0.7, 1.16, 1.3]],
  'drhoshi:40-420 381': [[0.48, 0.9, 0.2], [0.6, 1.07, 0.2], [0.8, 1.2, 0.8]],
  'drhoshi:48-330 283': [[0.42, 0.98, 0.3], [0.62, 0.98, 0.8], [0.8, 1.2, 0.8]],
  'drkiri:290-508 217': [[0.46, 0.82, 0.5], [0.6, 1.07, 0.2], [0.78, 0.96, 1]],
  'drtoge:2620-3440 821': [[0.42, 0.88, 0.1], [0.54, 0.86, 0.4], [0.8, 1.2, 0.8]],
  'drbowl:640-1358 718': [[0.48, 0.9, 0.2], [0.6, 0.88, 0.6], [0.84, 0.98, 0.8]],
  'drbowl:296-592 295': [[0.42, 0.98, 0.3], [0.56, 0.94, 0.5], [0.84, 1.01, 1]],
  'drbowl:480-720 239': [[0.54, 0.88, 0.3], [0.6, 0.96, 0.5], [0.7, 1.16, 1.3]],
  'drbowl:640-1008 367': [[0.58, 0.9, 0.3], [0.66, 0.98, 0.6], [0.9, 1.13, 0.7]],
  'drharbor:2440-2960 520': [[0.54, 1, 0.5], [0.7, 0.92, 0.6], [0.94, 1, 0.7]],
  'drharbor:2440-2836 396': [[0.5, 0.95, 0.65], [0.64, 0.92, 0.4], [0.76, 1.06, 0.7]],
  'drharbor:1560-1790 230': [[0.54, 1, 0.65], [0.7, 0.98, 0.8], [0.88, 1.14, 0.9]],
  'drharbor:1120-1350 230': [[0.54, 1, 0.65], [0.76, 0.92, 0.8], [0.84, 1.1, 0.9]],
  'drmomi:270-700 429': [[0.47, 1.05, 0.5], [0.7, 0.98, 0.8], [0.8, 1.2, 0.8]],
  'drmomi:560-960 399': [[0.42, 0.98, 0.3], [0.6, 0.96, 0.5], [0.84, 1.1, 0.9]],
  'drmomi:1440-1700 260': [[0.47, 1.05, 0.5], [0.62, 0.98, 0.8], [0.8, 1.2, 0.8]],
  'drmomi:1140-1376 236': [[0.47, 1.05, 0.5], [0.7, 0.98, 0.8], [0.8, 1.2, 0.8]],
  'm:trk-1b4a7d7a 336': [[0.48, 0.9, 0.2], [0.6, 1.07, 0.2], [0.78, 0.96, 1]],
  'drfuta:110-760 650': [[0.58, 0.9, 0.3], [0.66, 0.98, 0.6], [0.78, 1.08, 1]],
  'drfuta:1150-1450 300': [[0.48, 0.9, 0.2], [0.6, 0.96, 0.5], [0.9, 0.98, 1]],
  'drfuta:760-1110 350': [[0.47, 1.05, 0.5], [0.66, 0.9, 0.7], [0.84, 1.1, 0.9]],
  'drtoge:220-710 489': [[0.54, 0.95, 0.6], [0.7, 0.98, 0.8], [0.9, 1.13, 0.7]],
  'drtoge:740-1236 495': [[0.5, 0.95, 0.4], [0.66, 0.98, 0.6], [0.78, 1.08, 1]],
  'drtoge:1840-2360 519': [[0.48, 0.9, 0.2], [0.6, 0.96, 0.5], [0.84, 1.01, 1]],
  'drtoge:1000-1236 236': [[0.48, 0.9, 0.2], [0.56, 0.94, 0.5], [0.84, 0.98, 0.8]],
  'drclay:3440-4070 630': [[0.5, 0.95, 0.4], [0.6, 0.96, 0.5], [0.9, 1.13, 0.7]],
  'drclay:1920-2340 420': [[0.5, 0.95, 0.4], [0.66, 0.9, 0.7], [0.9, 1.13, 0.7]],
  'gtardennes:6690-6975 286': [[0.5, 0.95, 0.4], [0.6, 0.96, 0.5], [0.84, 1.1, 0.9]],
  'gtreiho:1880-2140 260': [[0.58, 0.9, 0.3], [0.6, 0.96, 0.5], [0.78, 0.96, 1]],
  'drkiri:48-330 281': [[0.54, 0.88, 0.3], [0.6, 1.07, 0.2], [0.9, 1.13, 0.7]],
  'drkiri:730-1304 575': [[0.48, 0.9, 0.2], [0.6, 0.88, 0.6], [0.84, 1.1, 0.9]],
  'drkiri:730-1018 287': [[0.58, 0.9, 0.3], [0.62, 0.98, 0.8], [0.9, 1.13, 0.7]],
  'drkiri:440-700 259': [[0.54, 0.95, 0.6], [0.62, 0.98, 0.8], [0.9, 1.13, 0.7]],
  'gtardennes:350-600 250': [[0.54, 0.95, 0.6], [0.7, 0.98, 0.8], [0.7, 1.16, 1.3]],
  'gtparco:2010-2290 280': [[0.58, 0.9, 0.3], [0.6, 1.07, 0.2], [0.9, 0.98, 1]],
  'gtparco:2745-3000 256': [[0.47, 1.05, 0.5], [0.66, 0.98, 0.6], [0.9, 0.98, 1]],
  'gtreiho:2715-3260 546': [[0.5, 0.95, 0.4], [0.66, 0.9, 0.7], [0.7, 1.16, 1.3]],
};

export const levelKey = (C) => `${C.id} ${Math.round(C.length)}`;

export function levelOf(C, skill) {
  const S = SKILLS[skill];
  const L = LEVELS[levelKey(C)];
  const T = L && L[skill];
  return T ? {
    ...S, angle: T[0], pace: T[1], line: T[2],
  } : S;
}

/* Behind another car they drive by their own numbers, whatever the road: how
 * near they sit and how well they copy is the score there, and a Legend who has
 * been told to take it easy is in the back of a Pro who has not. */
export const chaseOf = (C, skill) => planOf(C, SKILLS[skill]);

/*
 * WHAT THE CAR GIVES, SIDEWAYS. Measured (a car held at an angle on a flat
 * field with the pedals still, for all three cars, which are within a few
 * hundredths of each other): what turns it is about ten m/s2 with the gas half
 * in or less, and falls to eight at thirty degrees and to five at none as the
 * gas goes flat; and what the gas does to its speed depends on how far round
 * it hangs, because a car hung out is its own brake. SHUT, HALF and FLAT are
 * m/s2 with the pedal there, at no angle and what each radian of it takes off.
 * So a bend has ONE speed it is slid at, near the root of nine times its
 * radius, and a car that comes to it faster has to be slowed before it, which
 * is what the plan below is for and what the pedals hold it to.
 */
const SHUT = [-3.2, 3];
const HALF = [2.5, 4.9];
const FLAT = [5.4, 6.8];
/* and what the foot brake does beside, m/s2 for all of it */
const STOP = 12;

/*
 * THE LINE, across the road, a metre at a time: the smoothest there is that
 * goes by what is asked for. How it bends is the road's own bend and how the
 * place across it changes on top, and the sum of the squares of that is made
 * least, with a pull to each of `pulls` ([metre, place, how hard]) and none of
 * it past `lo` and `hi`. That is out, in and out again by itself, as wide as
 * the room there is, and never a step across that no car could make. One pass
 * down five diagonals and one back, a few times over for the edges.
 */
function lineOf(C, pulls, lo, hi, rest) {
  const { n, ds, wrap, closed } = C;
  /* a lap has no ends: it is worked out with some of itself before and after */
  const pad = closed ? Math.min(n, Math.round(140 / ds)) : 0;
  const N = n + 2 * pad;
  const w = new Float64Array(N).fill(rest);
  const t = new Float64Array(N);
  const d = new Float64Array(N);
  const a = new Float64Array(N);
  const b = new Float64Array(N);
  const c = new Float64Array(N);
  const h2 = 1 / (ds * ds);
  for (const [s, to, hard] of pulls) {
    const m = Math.round(s / ds);
    for (let lap = -1; lap <= 1; lap += 1) {
      for (let q = -3; q <= 3; q += 1) {
        const i = m + q + pad + (closed ? lap * n : 0);
        if (i >= 0 && i < N && (closed || lap === 0)) {
          t[i] = (t[i] * w[i] + to * hard) / (w[i] + hard);
          w[i] += hard;
        }
      }
    }
  }
  const k = (i) => C.k[wrap(i - pad)];
  for (let pass = 0; pass < 7; pass += 1) {
    /* the sum's own slope is nought: five numbers a row, the same both ways */
    for (let i = 0; i < N; i += 1) {
      const A = i > 1 ? 1 : 0;
      const B = i > 0 && i < N - 1 ? 1 : 0;
      const D = i < N - 2 ? 1 : 0;
      a[i] = (A + 4 * B + D) * h2 * h2 + w[i];
      b[i] = (i < N - 1 ? (-2 * (B + (i < N - 2 ? 1 : 0))) : 0) * h2 * h2;
      c[i] = (D ? 1 : 0) * h2 * h2;
      d[i] = w[i] * t[i] - (A * k(i - 1) - 2 * B * k(i) + D * k(i + 1)) * h2;
    }
    for (let i = 0; i < N; i += 1) {
      if (i + 1 < N) {
        const f = b[i] / a[i];
        a[i + 1] -= f * b[i];
        if (i + 2 < N) {
          b[i + 1] -= f * c[i];
        }
        d[i + 1] -= f * d[i];
      }
      if (i + 2 < N) {
        const f = c[i] / a[i];
        a[i + 2] -= f * c[i];
        d[i + 2] -= f * d[i];
      }
    }
    let over = 0;
    for (let i = N - 1; i >= 0; i -= 1) {
      d[i] = (d[i] - (i + 1 < N ? b[i] * d[i + 1] : 0) - (i + 2 < N ? c[i] * d[i + 2] : 0)) / a[i];
    }
    for (let i = 0; i < N; i += 1) {
      const e = clamp(d[i], lo[wrap(i - pad)], hi[wrap(i - pad)]);
      if (Math.abs(e - d[i]) > 0.05) {
        over += 1;
        t[i] = e;
        w[i] = HANDS.bound;
      }
    }
    if (!over) {
      break;
    }
  }
  const out = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    out[i] = clamp(d[i + pad], lo[i], hi[i]);
  }
  return out;
}

/* How the line that is DRIVEN bends, a metre at a time, over a car's length
 * each way, as C.k is. */
function bends(C, place) {
  const { n, ds, wrap } = C;
  const out = new Float32Array(n);
  const w = Math.max(2, Math.round(4 / ds));
  const px = (i) => C.x[i] - C.tz[i] * place[i];
  const pz = (i) => C.z[i] + C.tx[i] * place[i];
  for (let i = 0; i < n; i += 1) {
    const a = wrap(i - w);
    const b = wrap(i + w);
    const ax = px(i) - px(a);
    const az = pz(i) - pz(a);
    const bx = px(b) - px(i);
    const bz = pz(b) - pz(i);
    const span = (Math.sqrt(ax * ax + az * az) + Math.sqrt(bx * bx + bz * bz)) / 2;
    out[i] = Math.atan2(ax * bz - az * bx, ax * bx + az * bz) / Math.max(1, span);
  }
  /* the two ends of a road that has them have nothing on one side to be bent
   * from, and take what is a car's length in */
  if (!C.closed) {
    out.fill(out[w], 0, w);
    out.fill(out[n - 1 - w], n - w);
  }
  /* A road made of straight pieces, as one laid by hand in the builder is,
   * bends in steps, hard and not at all by turns, and no car is driven so: it
   * is gone round as the one bend it looks like. */
  const m = Math.max(1, Math.round(HANDS.smooth / ds));
  for (let pass = 0; pass < 2; pass += 1) {
    const was = out.slice();
    for (let i = 0; i < n; i += 1) {
      let sum = 0;
      for (let q = -m; q <= m; q += 1) {
        sum += was[wrap(i + q)];
      }
      out[i] = sum / (2 * m + 1);
    }
  }
  return out;
}

/*
 * A STRAIGHT IS DRIVEN FLAT OUT. `top` is what they go into a bend at, and it was
 * what they went down a straight at as well: at Copper Hollow that is a kilometre
 * at a hundred with the gas half down, on Assisted, which drives by this. How
 * much more there is at each metre, m/s: none of it within AFTER of the last
 * slide or BEFORE of the next one, so a bend is come to as it always was.
 */
const LEGS = { after: 25, before: 75, each: 0.2, most: 16 };
function straights(C, want) {
  const { n, ds } = C;
  const more = new Float32Array(n);
  for (const way of [1, -1]) {
    let m = 0;
    /* twice round, for the straight the line is on */
    for (let k = 0; k < (C.closed ? 2 : 1) * n; k += 1) {
      const i = way > 0 ? k % n : n - 1 - (k % n);
      m = want[i] ? 0 : m + ds;
      const free = Math.max(0, m - (way > 0 ? LEGS.after : LEGS.before)) * LEGS.each;
      more[i] = way > 0 ? Math.min(LEGS.most, free) : Math.min(more[i], free);
    }
  }
  return more;
}

/*
 * What a course asks for at each metre: the angle, right turning positive,
 * the place across the road, how the line there bends, the speed, and how fast
 * that is changing. Worked out once a course and a skill, and shared by every
 * bot on it.
 */
export function planOf(C, skill) {
  const S = typeof skill === 'number' ? levelOf(C, skill) : skill;
  const { n, ds, wrap } = C;
  const H = HANDS;
  const want = new Float32Array(n);
  const speed = new Float32Array(n);
  const gain = new Float32Array(n);
  /* the room there is: to the edge of the road, and less where something
   * stands nearer than the tail of a car hung across it needs */
  const lo = new Float32Array(n);
  const hi = new Float32Array(n);
  const edge = Math.max(0.6, C.half - H.edge);
  for (let i = 0; i < n; i += 1) {
    hi[i] = C.roomR ? clamp(C.roomR[i] - H.wall, 0.2, edge) : edge;
    lo[i] = C.roomL ? -clamp(C.roomL[i] - H.wall, 0.2, edge) : -edge;
    /* and never far into the crook of a tight one, where a metre along the
     * road is nothing along the line */
    let k = 0;
    for (let q = -6; q <= 6; q += 1) {
      k += C.k[wrap(i + q)] / 13;
    }
    const crook = Math.max(0.5, H.crook / Math.max(0.001, Math.abs(k)));
    hi[i] = k > 0 ? Math.min(hi[i], crook) : hi[i];
    lo[i] = k < 0 ? Math.max(lo[i], -crook) : lo[i];
  }
  const inside = Math.max(0.8, Math.min(C.roam || 99, H.reach, edge)) * (S.line === undefined ? 1 : S.line);
  const pulls = [];
  for (const c of C.corners) {
    const big = clamp(c.turn / 1.5, 0.3, 1);
    pulls.push([wrapS(C, c.s0 - 6), -c.dir * inside * 0.75 * big, H.wide]);
    pulls.push([c.apex, c.dir * inside * Math.max(big, 0.8), H.clip]);
    pulls.push([wrapS(C, c.s1 + 5), -c.dir * inside * 0.75 * big, H.wide]);
  }
  if (!C.closed) {
    pulls.push([0, 0, H.clip], [C.length, 0, H.wide]);
  }
  const place = lineOf(C, pulls, lo, hi, H.rest0);
  const line = bends(C, place);

  /* where it is to be sideways, and how far round; and how much quicker than
   * into any other bend it is come to there, m/s */
  const up = new Float32Array(n);
  for (const c of C.corners) {
    const size = clamp(c.turn / 1.3, S.least || 0.7, 1);
    /* thrown in and brought home by the clock and not by the metre */
    const v = Math.min(S.top, Math.sqrt(H.lat * c.radius));
    /* a wide one is only slid at the speed that goes with it: slower, the car
     * hung out would be over the inside before the bend had come */
    let quick = 0;
    if (c.fast) {
      let bank = 0;
      for (let s = 0; s < c.length; s += ds) {
        bank += C.lean ? (c.dir * G * C.lean[wrap(Math.round(wrapS(C, c.s0 + s) / ds))] * ds) / c.length : 0;
      }
      quick = clamp(Math.sqrt((H.lat + Math.max(0, bank)) * (c.length / c.turn)) - S.top, 0, H.quicker);
    }
    for (let s = quick ? -LEGS.before : 1; s <= c.length; s += ds) {
      const i = wrap(Math.round(wrapS(C, c.s0 + s) / ds));
      up[i] = Math.max(up[i], quick);
    }
    const lead = Math.max(5, v * H.lead);
    const home = Math.max(6, v * H.end);
    for (let s = -lead; s <= c.length + 3; s += ds) {
      const ease = clamp((s + lead) / lead, 0, 1) * clamp((c.length + 3 - s) / home, 0, 1);
      const i = wrap(Math.round(wrapS(C, c.s0 + s) / ds));
      const a = c.dir * (c.fast ? Math.min(S.angle, H.widest) : S.angle * size) * ease;
      if (Math.abs(a) > Math.abs(want[i])) {
        want[i] = a;
      }
    }
  }
  /* two bends the same way with a short straight between are one slide, held
   * shallower across the gap */
  const N = C.corners.length;
  for (let q = 0; q < N; q += 1) {
    const a = C.corners[q];
    const b = C.corners[(q + 1) % N];
    const gap = C.closed ? wrapS(C, b.s0 - a.s1) : b.s0 - a.s1;
    if (a !== b && a.dir === b.dir && gap > 0 && gap < 16) {
      for (let s = 0; s <= gap; s += ds) {
        const i = wrap(Math.round(wrapS(C, a.s1 + s) / ds));
        if (Math.abs(want[i]) < S.angle * 0.55) {
          want[i] = a.dir * S.angle * 0.55;
        }
      }
    }
  }

  /* what each bend is taken at, a bank giving to it, then what braking for the
   * next one leaves: less of it where the car is already going round, less
   * again where it is sideways, and a hill going down takes its share */
  const lat = H.lat * S.pace;
  const legs = straights(C, want);
  const tight = new Float32Array(n);
  const banked = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    let k = 0;
    for (let q = -1; q <= 1; q += 1) {
      k = Math.max(k, Math.abs(line[wrap(i + q)]));
    }
    tight[i] = k;
    const bank = C.lean ? G * C.lean[i] * Math.sign(C.k[i]) * H.bank : 0;
    banked[i] = bank;
    speed[i] = Math.min(S.top + Math.max(legs[i], up[i]) + Math.max(0, bank) * 1.5, Math.sqrt(Math.max(3, lat + bank) / Math.max(k, 0.001)));
  }
  for (let pass = 0; pass < (C.closed ? 2 : 1); pass += 1) {
    for (let i = n - 1; i >= 0; i -= 1) {
      const j = wrap(i + 1);
      if (j !== i) {
        const busy = Math.max(0, speed[j] * speed[j] * tight[i] - banked[i]) / 11;
        const all = want[i] ? H.scrub : H.brake * Math.sqrt(Math.max(0.15, 1 - busy * busy));
        const slow = Math.max(1.5, all + (C.rise ? G * C.rise[i] : 0));
        speed[i] = Math.min(speed[i], Math.sqrt(speed[j] * speed[j] + 2 * slow * ds));
      }
    }
  }
  /* and what the gas can put on out of it: next to nothing while the tyres are
   * all taken with going round, and more as the bend opens */
  for (let pass = 0; pass < (C.closed ? 2 : 1); pass += 1) {
    for (let i = 0; i < n; i += 1) {
      const j = wrap(i + 1);
      if (j !== i) {
        const push = clamp((10.4 + banked[i] - speed[i] * speed[i] * tight[i]) * H.go, 0.1, 5) - (C.rise ? G * C.rise[i] : 0);
        speed[j] = Math.min(speed[j], Math.sqrt(speed[i] * speed[i] + 2 * Math.max(0.1, push) * ds));
      }
    }
  }
  /*
   * AND WHERE IT CAN BE SLID AT ALL. A car hung out goes round something: with
   * the gas flat it still turns in at five to eight m/s2, more the further
   * round it is. So the opening of a bend that tightens, where the speed is
   * lost for the tight of it, is slid no further round than the bend at that
   * speed will hold it, or it is over the inside before the bend has come.
   */
  for (let i = 0; i < n; i += 1) {
    const j = wrap(i + 1);
    gain[i] = clamp((speed[j] * speed[j] - speed[i] * speed[i]) / (2 * ds), -8, 3);
    if (want[i] !== 0) {
      let need = 0;
      for (let q = -4; q <= 4; q += 1) {
        const m = wrap(i + q + 3);
        need += (Math.sign(want[i]) * (line[m] * speed[m] * speed[m] - (C.lean ? G * C.lean[m] : 0))) / 9;
      }
      /* with the gas flat out of it, it hangs on less than when it is slowing */
      need += (H.out * clamp(gain[i], 0, 3)) / 3;
      /* the help hangs it out on a bank whatever: what it slides down it by is
       * towards the inside, and somebody new has come to go sideways on it */
      need += clamp(banked[i] / 1.5, 0, 1) * (S.tipped || 0);
      want[i] *= clamp((need - H.from) / (H.full - H.from), H.floor, 1);
    }
  }
  return {
    want, place, speed, line, gain, skill: S,
  };
}

/*
 * The hands. `hold`, `come`, `turn` and `near` keep the angle, `quick` and
 * `damp` the line, `keep` the speed, and `lift` is what the line has of the
 * gas. The rest is in the plan: how near the edge and a wall the middle of the
 * car goes, how hard the marks pull, what a bend is taken at and braked for.
 */
export const HANDS = {
  front: 0.016, mend: 0.07, yaw: 0.42, see: 3.341, seeV: 0.2, tau: 0.3058, quick: 1.2, damp: 1.186, angle: 1.2, dead: 0.15, drop: 1.8, low: 0.1906, share: 0.3235, most: 0.2, more: 0.16, least: 0.05348, come: 2.781, hold: 0.1, turn: 0.75, near: 0.5,
  mix: 0.134, again: 0.3, rest: 0.1, catch: 0.35, throw: 0.1538, swing: 0.1378, hot: 3.851, slow: 2.5, run: 0.642, keep: 1.6, go: 0.9951, lift: 0.1602, push: 0.32,
  reach: 4, crook: 0.35, edge: 1.9, wall: 2.4, wide: 0.0003, clip: 0.002775, rest0: 0.000002, bound: 0.004, smooth: 6.5, lead: 0.5, end: 0.5, home: 0.7,
  lat: 9.6, bank: 0.9, brake: 7.143, scrub: 4.2, from: 5.5, full: 8.8, out: 2, floor: 0.2, quicker: 9, widest: 0.66,
};

/* How much of its pace one that waits gives up (waitFor), by level; how far
 * back somebody has to be before it does, m, and over how much more. */
const WAIT = [0.2, 0.1, 0];
const FROM = [12, 28, 1e9];
const OVER = 24;
/* And once nobody is to be seen behind at all, somebody who hit a wall or was
 * lost for a bend: they stroll down the straights till there is, all but a
 * Legend. A hundred metres up there is no rope for anybody to see, only a
 * battle that was over at the first mistake. The bends they drive as ever, and
 * come to them at pace, or whoever fell back took their marks with them. m,
 * over how much more, how much of the pace is given up, and how long before a
 * bend it is all back, s. */
const ALONE = 50;
const FURTHER = 40;
const STROLL = [0.55, 0.5, 0];
const AGAIN = 2.4;

/* Behind another car: how far ahead it looks at what it is gaining, seconds,
 * how hard it gives way, and how much faster than on its own it drives, near
 * it, some way back, and a long way back; how much less it hangs out a long way
 * back; and how much slower than it means to be it may be, m/s, and still pull
 * the lever, which would only cost it the car ahead. */
export const CH = { see: 0.9, hard: 2.5, near: 1.1, mid: 0.06, far: 0.16, less: 0.75, slow: 0.8 };

export class DriftBot {
  constructor(course, plan, seed = 1) {
    this.C = course;
    this.hands = HANDS;
    this.plan = plan;
    this.seed = seed;
    this.input = {
      throttle: 0, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0,
    };
    /* what a rival makes of the other car (./wits.js); the help has none */
    this.wits = null;
    this.mind = {
      want: 0, pace: 0, gain: 0, d: 0, shy: 0, short: 0, loose: 0,
    };
    this.on = { i: -1, s: 0, d: 0 };
    this.p = {};
    this.w = {};
    this.reset();
  }

  /*
   * A ROOKIE WAITS for whoever is behind them, a Pro a little and a Legend for
   * nobody: `gap` is how far back the chaser is, m. Without it a chase was over
   * at the first bend for anybody who took it slower than the car ahead, and
   * the rest of the road was driven at the back of nothing. And no more than
   * that: it gave up a third of its pace within eleven metres once, which is a
   * rope, and was seen to be one. It looks back now and then, and not at a
   * tape: what it does about it comes on over a second or two.
   */
  waitFor(gap, skill) {
    const to = WAIT[skill] * clamp((gap - FROM[skill]) / OVER, 0, 1);
    this.stroll += clamp(STROLL[skill] * clamp((gap - ALONE) / FURTHER, 0, 1) - this.stroll, -0.002, 0.001);
    this.wait += clamp(to - this.wait, -0.0004, 0.0004);
  }

  /* Nothing to slide through from here on for as long as AGAIN. */
  open(i0, v) {
    const { C, plan } = this;
    const far = Math.round((Math.max(v, 12) * AGAIN) / C.ds);
    for (let k = 0; k <= far; k += 3) {
      const w = plan.want[C.wrap(i0 + k)];
      if (w > 0.1 || w < -0.1) {
        return false;
      }
    }
    return true;
  }

  reset() {
    this.t = 0;
    this.wait = 0;
    this.stroll = 0;
    this.on.i = -1;
    this.throwT = 0;
    this.lat = 0;
    this.rest = 0;
    this.stuck = 0;
    this.back = 0;
    this.chase = null;
    this.hold = false;
    /* all grip and no slide: for the help (./help.js) */
    this.grip = false;
    /* and its driver's say in it: how far to the right of the line, m, and how
     * much further round than the plan has it */
    this.aside = 0;
    this.more = 0;
    if (this.wits) {
      this.wits.reset();
    }
  }

  /* Which way the bend that is here, or about to be, goes: 0 on a straight. */
  bendAt(car) {
    const { C, plan, on } = this;
    find(C, car.x, car.z, on);
    const i = C.wrap(Math.round(on.s / C.ds));
    const far = Math.round((this.hands.see + car.speed * 0.45) / C.ds);
    for (let k = 0; k <= far; k += 1) {
      const w = plan.want[C.wrap(i + k)];
      if (w > 0.1 || w < -0.1) {
        return Math.sign(w);
      }
    }
    return 0;
  }

  /*
   * The pedals for this step. `lead`, when it chases, is { x, z, vx, vz, s,
   * d, slip } of the car ahead, s and d on this course; `back`, for one with
   * wits, is the same of the car behind.
   */
  drive(dt, car, lead = null, back = null) {
    const { C, plan, input, on } = this;
    const S = plan.skill;
    const H = this.hands;
    this.t += dt;
    find(C, car.x, car.z, on);
    const v = car.speed;
    const o = at(C, on.s, 0, this.p);
    /* how fast it is getting along the road, and across it to the right */
    const along = Math.max(0.5, car.vx * o.hx + car.vz * o.hz);
    const across = -car.vx * o.hz + car.vz * o.hx;
    const i0 = C.wrap(Math.round(on.s / C.ds));
    const iA = C.wrap(i0 + Math.round((H.see + v * H.seeV) / C.ds));
    const iT = C.wrap(i0 + Math.round((along * H.tau) / C.ds));
    let want = this.grip ? 0 : plan.want[iA] * (1 + this.more);
    let pace = plan.speed[iT];
    let gain = plan.gain[iT];
    /* a heavier car is asked for less by those who ask for the most */
    if (car.spec.poise) {
      pace *= 1 - (1 - car.spec.poise) * (S.pace > 0.9 ? 1 : (S.pace > 0.85 ? 0.5 : 0));
    }
    pace *= 1 - this.wait;
    if (this.stroll > 0.01 && this.open(i0, v)) {
      pace *= 1 - this.stroll;
    }
    /* 1 with a car close ahead and too near it: no gas for the line's sake */
    let shy = 0;
    let d = plan.place[i0] + Math.sin(this.t * 0.7 + this.seed * 2.1) * S.wander + this.aside;
    /* how far too near the car ahead it is about to be, 0 to 1 */
    if (this.wits) {
      const m = this.mind;
      m.want = want;
      m.pace = pace;
      m.gain = gain;
      m.d = d;
      m.shy = 0;
      m.loose = 0;
      m.short = -Math.min(0, (car.x - o.x) * o.hx + (car.z - o.z) * o.hz);
      if (lead) {
        this.chase = this.wits.chase(dt, car, on, lead, m, plan);
      } else {
        this.wits.front(dt, car, on, back, m, plan);
      }
      want = m.want;
      pace = m.pace;
      gain = m.gain;
      d = m.d;
      shy = m.shy;
    } else if (lead) {
      /* the chase: the lead's own line a little inside it, its angle, and
       * its speed with what is left of the gap closed */
      let gap = lead.s - on.s;
      if (C.closed) {
        gap = ((gap % C.length) + C.length * 1.5) % C.length - C.length / 2;
      }
      /* and what it is short of the first metre of an open road by, sat behind
       * it at the start */
      gap -= Math.min(0, (car.x - o.x) * o.hx + (car.z - o.z) * o.hz);
      const near = clamp((26 - gap) / 18, 0, 1);
      /* A long way back it hangs the car out less, which is how anybody closes
       * a gap: a car half way round is a slow one, and nobody is paid for an
       * angle that far behind. */
      /* Left further than that, by a wall or a spin, it drives the road by its
       * own plan again: hurried all the way down a pass, one wall was twenty
       * eight of them. */
      const sees = 1 - clamp((gap - 34) / 14, 0, 1);
      want *= 1 - CH.less * clamp((gap - 11) / 9, 0, 1) * sees;
      const turn = Math.sign(want);
      d += (clamp(lead.d + turn * 0.9, -C.half + 1.6, C.half - 1.6) - d) * near * 0.3;
      const room = gap - car.spec.length - S.gap;
      const lv = Math.sqrt(lead.vx * lead.vx + lead.vz * lead.vz);
      /* what it is gaining eats the gap before the gas can answer, so the
       * room is what will be left of it, not what there is */
      const left = room - Math.max(0, v - lv) * CH.see;
      const follow = Math.max(4, lv + clamp(left * (left < 0 ? CH.hard : 0.75), -7, 9));
      /* and hurried less where there is less road to be wrong on: a pass is six
       * metres wide, and its fast bends are not for catching up in; nor while it
       * is running wide of where it means to be */
      const keeps = clamp((C.half - 2.6) / 1.4, 0.3, 1) * (1 - clamp((-turn * (on.d - d) - 1) / 1.4, 0, 1));
      pace *= 1 + keeps * (CH.near - 1 + CH.mid * clamp((gap - 9) / 12, 0, 1) + CH.far * clamp((gap - 18) / 14, 0, 1)) * sees;
      if (follow < pace) {
        /* how the plan loses speed is nothing to a car that is under it: at the
         * start of a short road, braking for its bend, it sat where it was */
        gain = Math.min(gain, 0) * clamp(1 - (pace - follow) / 3, 0, 1);
        pace = follow;
        shy = clamp((v - follow) / 1.5, 0, 1) * near;
      }
      this.chase = gap;
    }
    const half = C.half - 1.2 + (this.wits ? this.mind.loose : 0);
    d = clamp(d, -half, half);

    /*
     * WHAT THE LINE NEEDS OF THE CAR, m/s2 to the right: what its bend is at
     * this speed a moment from now, and what brings the car back on to it from
     * where it is and where it is going.
     */
    const lean = (plan.place[C.wrap(i0 + 3)] - plan.place[C.wrap(i0 - 3)]) / (6 * C.ds);
    const off = on.d - d;
    const pull = clamp(2 * H.damp * H.quick * (across - along * lean) + H.quick * H.quick * off, -6, 6);
    /* less what a road that is tipped gives of it */
    const tip = C.lean ? G * C.lean[i0] : 0;
    const need = clamp(plan.line[iT] * v * v - pull - tip, -11, 11);
    const bend = (need + tip) / Math.max(9, v * v);

    /* slip is the way it goes seen from the car: sliding a right hander the
     * car points right of its way, and that is a slip to the left, negative */
    const angle = -car.slip;
    const slide = Math.abs(want) > 0.1 && v > 5.5;
    const dir = Math.sign(want);
    const out = dir * angle;
    const have = dir * car.held;
    /* how hard it is really going round, over a tenth of a second or so */
    this.lat += ((car.accY * car.u - car.accX * car.v) / Math.max(1, v) - this.lat) * Math.min(1, dt / 0.08);
    /* tighter than it is going is asked for with more angle and less gas */
    const miss = clamp((dir * (need + tip - this.lat)) / 10, -1, 1);
    /* Gripping, it is the front tyres' own answer: what they are turned past
     * the way they go for each m/s2, over what a whole stick turns them. They
     * are at their best near a third of it: more is a slide nobody asked for */
    const like = clamp(need * H.front + bend * 1.6 + (bend * v - car.yawRate) * H.yaw - angle * 0.7 + (need + tip - this.lat) * H.mend, -0.6, 0.6);
    let steer = like;
    if (slide) {
      /* no further round than what is needed of it will hold it: a slide turns
       * in whatever the hands say, less of it the less it hangs out. By the
       * bend and not by where the car is in it, or most of the way: a slide
       * that is let go for a metre is not there for the rest of the bend */
      const bear = dir * (plan.line[iT] * v * v - pull * H.share - tip);
      const most = clamp(H.most + (bear - 5) * H.more, H.least, 1);
      const ask = Math.min(most, Math.abs(want) * clamp(1 + (miss > 0 ? miss * H.angle : Math.min(0, miss + H.dead) * H.drop), H.low, 1.4));
      /* what the car would have to be turning at to come to that angle */
      const rate = have / Math.max(v, 4) + clamp(ask - out, -0.5, 0.5) * H.come;
      const held = dir * clamp(H.hold + (rate - dir * car.yawRate) * H.turn + (ask - out) * H.near, -1, 1);
      /* hardly sideways yet, it is still steered like a car, and so it is
       * when the slide is taking it away over the inside of the bend */
      const away = clamp(1 + (dir * need + 1) / 4, 0, 1);
      steer += (held - steer) * clamp(Math.abs(out) / H.mix, 0, 1) * away;
    }

    /* the start of a slide: turned in and thrown on the lever, held until the
     * tail has come round, where the weight of the car will not do it. Not in
     * too fast: that is stopped like any car first. Nor while it is on its way
     * to the outside of the bend, where a throw would only take it there
     * sooner, nor before the last one, the other way, is done with. Nor when
     * it is slow already: the lever takes what little there is. */
    this.rest -= dt;
    const over = v - pace;
    const full = Math.abs(want);
    const hot = out < 0.3 && (over > H.hot || (-dir * (on.d + across * H.run) > half + 0.5 && v > 9));
    if (slide && full > 0.22 && dir * need > 4 && !hot && over > -(lead ? CH.slow : H.slow) && out > -H.swing && this.throwT <= 0 && this.rest <= 0 && v > 7 && out < full * H.again) {
      this.throwT = 0.8;
      this.rest = 0.8 + H.rest;
    }
    if (this.throwT > 0) {
      this.throwT -= dt;
      if (!slide || out > full * H.catch) {
        this.throwT = 0;
      }
    }
    const thrown = this.throwT > 0;
    input.clutch = 0;
    input.most = 1;

    /*
     * THE PEDALS are what it takes to be gaining or losing speed as the plan
     * is, and what is missing of the plan's: turned round out of what the car
     * gives at the angle it is at (SHUT, HALF, FLAT).
     */
    const hill = C.rise ? G * C.rise[i0] : 0;
    const ask = clamp(gain - over * H.keep, -9, 5) + hill;
    let gas;
    let brake = 0;
    if (slide && Math.abs(angle) > 0.12) {
      const a = Math.min(0.9, Math.abs(angle));
      const shut = SHUT[0] - SHUT[1] * a;
      const mid = HALF[0] - HALF[1] * a;
      const flat = FLAT[0] - FLAT[1] * a;
      gas = ask < mid ? 0.5 * clamp((ask - shut) / (mid - shut), 0, 1) : 0.5 + 0.5 * clamp((ask - mid) / Math.max(0.5, flat - mid), 0, 1);
      brake = clamp((shut - ask) / STOP, 0, 0.4);
      /* turning in harder than it wants to, and only a little fast: a dab of
       * brake there turns it in harder still, and the gas pushes it out */
      brake *= 1 - clamp((-miss - 0.1) / 0.2, 0, 1) * clamp((3 - over) / 2, 0, 1);
      /* less gas is more in a low gear; and the line comes before the speed,
       * more so when it is the outside of the bend that is running out */
      gas *= clamp(0.3 + 0.035 * v, 0.55, 1.2);
      gas = clamp(gas - miss * 10 * (miss > 0 ? H.lift : H.push * (1 - shy)), 0, brake > 0.03 ? 0.15 : 1);
    } else {
      gas = clamp(0.12 + ask * 0.25, 0, 1);
      brake = clamp((-0.7 - ask) / STOP, 0, 0.8);
      /* the tyres are already busy sideways; and a tail still out after its
       * bend is let come home before the gas goes on, or it takes the car on
       * round and over the inside of the road */
      gas *= 1 - 0.8 * clamp((Math.abs(need) - 5) / 4, 0, 1);
      gas = Math.min(gas, 1 - H.home * clamp((Math.abs(angle) - 0.08) / 0.2, 0, 1));
    }
    if (thrown) {
      brake = 0;
      gas = 0.8;
      steer = dir * H.throw;
    }
    if (Math.abs(angle) > 1.15) {
      gas = 0;
    }
    input.steer = steer;
    input.hand = thrown ? 1 : 0;
    input.throttle = this.hold ? 0 : gas;
    input.brake = this.hold ? 1 : brake;

    if (this.wits) {
      this.wits.hands(input, v, car, on, o);
    }
    const p = o;
    /* against something, or facing the wrong way at a standstill */
    const facing = car.hx * p.hx + car.hz * p.hz;
    if (!this.hold && v < 1.2 && this.t > 2) {
      this.stuck += dt;
    } else {
      this.stuck = Math.max(0, this.stuck - dt * 2);
    }
    this.lost = this.stuck > 1.6 || (v < 4 && facing < -0.2);
    return input;
  }
}
