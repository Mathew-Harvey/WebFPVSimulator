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
    name: 'Rookie', angle: 0.55, pace: 0.8, top: 21, gap: 5.5, wander: 0.5,
  },
  {
    name: 'Pro', angle: 0.7, pace: 0.88, top: 25, gap: 2.8, wander: 0.25,
  },
  {
    name: 'Legend', angle: 0.84, pace: 0.93, top: 30, gap: 1.4, wander: 0.1,
  },
];

/* The driver in the other seat (./help.js): nobody's rival, so what a rival is
 * given to be beaten by is never taken from the help. */
export const HELPER = {
  name: '', angle: 0.55, pace: 0.8, top: 21, gap: 5.5, wander: 0.5,
};

/*
 * A HARDER RIVAL HAS TO BE HARDER, on every road there is, and more angle at
 * more pace is not that by itself: on a road that is all one tight bend the
 * Legend's own numbers ran wide of everything and the Rookie won. So what each
 * of the three drives by here was found by driving it, each a clear five marks
 * over the last (`node scripts/car-check.js --levels` finds them again, and
 * check:drive holds them). [angle, pace, line], line being how much of the way
 * to the marks they put the car. A road is known by its name and its length, so
 * one that is laid again is found again; and one that is not in it, a player's
 * own, is driven by the numbers above.
 */
export const LEVELS = {
  'drift 731': [[0.54, 0.95, 1], [0.74, 0.74, 1], [0.84, 0.9, 1]],
  'ekimae 1008': [[0.44, 0.8, 0.1], [0.64, 0.74, 1], [0.84, 0.9, 1]],
  'dock 759': [[0.64, 0.74, 1], [0.54, 0.95, 1], [0.74, 0.85, 1]],
  'm:trk-1b4a7d00 292': [[0.48, 0.62, 0.6], [0.54, 0.7, 0.9], [0.64, 0.78, 1]],
  'm:trk-1b4a7d7a 336': [[0.6, 0.62, 0.6], [0.74, 0.7, 0.6], [0.79, 0.98, 0.8]],
  'gtring:1690 921': [[0.54, 0.8, 1], [0.74, 0.74, 1], [0.84, 0.74, 1]],
  'gtring:1110 310': [[0.36, 0.8, 0.1], [0.54, 0.74, 0.1], [0.54, 0.95, 1]],
  'gtring:640 320': [[0.54, 0.74, 0.1], [0.74, 0.8, 1], [0.84, 0.74, 1]],
  'gteifel:14370 740': [[0.54, 0.74, 0.1], [0.74, 0.9, 1], [0.74, 0.85, 1]],
  'gteifel:3800 760': [[0.54, 0.95, 1], [0.74, 0.85, 1], [0.84, 0.95, 1]],
  'gteifel:10130 860': [[0.54, 0.85, 1], [0.74, 0.95, 1], [0.84, 0.9, 1]],
  'gteifel:8010 320': [[0.54, 0.8, 0.1], [0.74, 0.8, 1], [0.84, 0.9, 1]],
  'gtparco:2920 280': [[0.54, 0.8, 1], [0.7, 0.88, 0.6], [0.84, 0.8, 1]],
  'gtparco:2190 290': [[0.74, 0.85, 1], [0.84, 0.9, 1], [0.84, 0.8, 1]],
  'gtardennes:2470 1090': [[0.54, 0.85, 1], [0.74, 0.85, 1], [0.84, 0.95, 1]],
  'gtardennes:440 320': [[0.54, 0.74, 0.1], [0.7, 0.8, 0.3], [0.84, 0.8, 1]],
  'gtardennes:4980 280': [[0.54, 0.74, 1], [0.7, 0.8, 0.6], [0.84, 0.85, 1]],
  'gtardennes:6780 310': [[0.44, 0.74, 0.5], [0.84, 0.74, 1], [0.74, 0.95, 1]],
  'gteifelgp:730 830': [[0.54, 0.74, 1], [0.7, 0.88, 0.6], [0.74, 0.95, 1]],
  'gteifelgp:2500 710': [[0.44, 0.8, 0.5], [0.64, 0.8, 1], [0.74, 0.95, 1]],
  'gteifelgp:4640 620': [[0.54, 0.9, 1], [0.7, 0.88, 0.3], [0.84, 0.9, 1]],
  'gteifelgp:1960 280': [[0.54, 0.8, 1], [0.84, 0.85, 1], [0.74, 0.95, 1]],
  'gteifelgp:3540 450': [[0.64, 0.9, 1], [0.74, 0.9, 1], [0.84, 0.9, 1]],
  'drkiri:730 575': [[0.54, 0.74, 1], [0.54, 0.74, 0.1], [0.84, 0.95, 1]],
  'drkiri:48 281': [[0.54, 0.74, 1], [0.74, 0.85, 1], [0.74, 0.74, 1]],
  'drkiri:290 217': [[0.54, 0.8, 0.1], [0.64, 0.8, 1], [0.74, 0.95, 1]],
  'drkiri:730 287': [[0.54, 0.95, 1], [0.54, 0.8, 0.1], [0.84, 0.95, 1]],
  'drkiri:440 259': [[0.44, 0.8, 0.5], [0.54, 0.8, 0.1], [0.84, 0.95, 1]],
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
 * What a road with hills in it takes from that, and only such a road: the maps
 * whose roads are flat are driven by the numbers those were tuned on. DOWN is
 * how much of a bend's grip a hill going down takes, a share a rise of 1. CARE
 * is what is kept back everywhere, and KINK in a bend too gentle to slide in,
 * where a drift car's tail is only waiting to be asked. EASE is how much of
 * the gas is left alone while the tyres are already busy sideways.
 */
const DOWN = 2.2;
const CARE = 0.94;
const KINK = 0.8;
const EASE = 0.8;
/* A mountain road is narrower than any track, and a car hung across one has a
 * rail a metre from either end of it: from ROOMY down to a metre less, half
 * the road in metres, all of this comes in. It is driven at less angle and
 * less speed, with the brake sooner and the eye nearer, and it is slid in a
 * bend up to HAIRPIN round and no wider one, which leaves no room for it. The
 * numbers are the ones a search over the pass's three stretches came to, with
 * nobody put back on the road at any skill as the first thing asked of them. */
const ROOMY = 3.8;
const HAIRPIN = 45;
export const NARROW = {
  angle: 0.38, pace: 0.33, pin: 0.56, stop: 0.23, gas: 0.25, late: 0.8, look: 0.35, out: -0.28,
};

/*
 * How the line that is DRIVEN bends, a metre at a time: out, in and out again
 * is a wider bend than the road's own, and a middle that weaves in a wide road
 * is not driven at all. Over a car's length each way, as C.k is.
 */
function bends(C, place, out) {
  const { n, ds, wrap } = C;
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
}

/*
 * What a course asks for at each metre: the angle, right turning positive,
 * the place across the road and the speed. Worked out once a course and a
 * skill, and shared by every bot on it.
 */
export function planOf(C, skill) {
  const S = typeof skill === 'number' ? levelOf(C, skill) : skill;
  const { n, ds, wrap } = C;
  const want = new Float32Array(n);
  const place = new Float32Array(n);
  const speed = new Float32Array(n);
  const bent = new Float32Array(n);
  /* from one side of a lane as wide as an oval's to the other and back is more
   * than there is time for between two bends, so there is a most to it */
  const inside = Math.max(0.8, Math.min(C.roam || 99, C.half - 2.1)) * (S.line === undefined ? 1 : S.line);
  const narrow = C.rise ? clamp(ROOMY - C.half, 0, 1) : 0;
  const angle = S.angle * (1 - NARROW.angle * narrow);
  const put = (A, s, v, how) => {
    const i = wrap(Math.round(s / ds));
    if (how === 'max' ? Math.abs(v) > Math.abs(A[i]) : true) {
      A[i] = v;
    }
  };
  /* knots for the place across the road, then straight between them */
  const knots = [];
  const N = C.corners.length;
  /* the straight between two bends that go opposite ways, from the one's end to
   * the other's start: 99 where they do not, or where there is no other */
  const swap = (a, b) => (a && b && a !== b && a.dir !== b.dir ? (C.closed ? wrapS(C, b.s0 - a.s1) : b.s0 - a.s1) : 99);
  for (let q0 = 0; q0 < N; q0 += 1) {
    const c = C.corners[q0];
    const size = clamp(c.turn / 1.3, 0.7, 1);
    /* thrown in this far ahead of its bend, and not before the one before it,
     * which goes the other way, is done with: that was a car let go straight on
     * out of a hairpin with a third of it still to turn */
    const lead = clamp(swap(C.corners[(q0 + N - 1) % N], c) * HANDS.over, 1, 9);
    /* and there a bend that is not a hairpin is driven, not slid */
    for (let s = narrow > 0.1 && c.radius > HAIRPIN ? 1e9 : -lead; s <= c.length + 3; s += ds) {
      const ease = clamp((s + lead) / lead, 0, 1) * clamp((c.length + 3 - s) / 7, 0, 1);
      put(want, wrapS(C, c.s0 + s), c.dir * angle * size * ease, 'max');
    }
    const big = clamp(c.turn / 1.5, 0.3, 1);
    knots.push({ s: fromStart(C, wrapS(C, c.s0 - 6)), d: -c.dir * inside * 0.75 * big });
    knots.push({ s: fromStart(C, c.apex), d: c.dir * inside * 0.95 * Math.max(big, 0.8) });
    knots.push({ s: fromStart(C, wrapS(C, c.s1 + 5)), d: -c.dir * inside * (0.75 - NARROW.out * narrow) * big });
  }
  /* two bends the same way with a short straight between are one slide, held
   * shallower across the gap */
  for (let q = 0; q < N; q += 1) {
    const a = C.corners[q];
    const b = C.corners[(q + 1) % N];
    const gap = C.closed ? wrapS(C, b.s0 - a.s1) : b.s0 - a.s1;
    if (narrow < 0.1 && a !== b && a.dir === b.dir && gap > 0 && gap < 16) {
      for (let s = 0; s <= gap; s += ds) {
        put(want, wrapS(C, a.s1 + s), a.dir * angle * 0.55, 'max');
      }
    }
  }
  knots.sort((a, b) => a.s - b.s);
  /* two knots that ask for opposite things within a few metres meet midway */
  for (let q = 0; q + 1 < knots.length; q += 1) {
    if (knots[q + 1].s - knots[q].s < 9) {
      const s = (knots[q].s + knots[q + 1].s) / 2;
      const d = (knots[q].d + knots[q + 1].d) / 2;
      knots.splice(q, 2, { s, d });
      q -= 1;
    }
  }
  if (knots.length) {
    const L = C.length;
    const K = C.closed
      ? [{ s: knots[knots.length - 1].s - L, d: knots[knots.length - 1].d }, ...knots, { s: knots[0].s + L, d: knots[0].d }]
      : [{ s: -1, d: 0 }, ...knots, { s: L + 1, d: 0 }];
    let q = 0;
    for (let f = 0; f < L; f += ds) {
      while (q < K.length - 2 && K[q + 1].s < f) {
        q += 1;
      }
      const u = clamp((f - K[q].s) / Math.max(0.1, K[q + 1].s - K[q].s), 0, 1);
      const e = u * u * (3 - 2 * u);
      place[wrap(Math.round(wrapS(C, C.startS + f) / ds))] = K[q].d + (K[q + 1].d - K[q].d) * e;
    }
  }
  bends(C, place, bent);
  const line = bent.slice();
  /* what each bend is taken at, then what braking for the next one leaves */
  const lat = HANDS.lat * S.pace;
  const at1 = (i, q) => Math.abs(C.k[wrap(i + q)]) * (1 - HANDS.line) + Math.abs(bent[wrap(i + q)]) * HANDS.line;
  for (let i = 0; i < n; i += 1) {
    let k = 0;
    for (let q = -3; q <= 3; q += 1) {
      k = Math.max(k, at1(i, q));
    }
    let hold = lat;
    if (C.rise) {
      /* a bank gives, a hill going down takes */
      hold *= CARE * (1 - (k > 1 / 17 ? NARROW.pin : NARROW.pace) * narrow) * (want[i] ? 1 : KINK) * (1 + clamp(C.rise[i], -0.2, 0.05) * DOWN);
      hold += G * C.lean[i] * Math.sign(C.k[i]) * 0.7;
    }
    bent[i] = k;
    speed[i] = Math.min(S.top, Math.sqrt(Math.max(2, hold) / Math.max(k, 0.001)));
  }
  for (let pass = 0; pass < (C.closed ? 2 : 1); pass += 1) {
    for (let i = n - 1; i >= 0; i -= 1) {
      const j = wrap(i + 1);
      if (j !== i) {
        /* what the bend is already asking of the tyres is not there to stop
         * with, and a hill going down takes its share as well */
        const busy = speed[j] * speed[j] * bent[i];
        const all = Math.sqrt(Math.max(HANDS.least * HANDS.least, HANDS.brake * HANDS.brake - HANDS.busy * busy * busy));
        const slow = Math.max(1.5, (all + (C.rise ? G * Math.min(0.02, C.rise[i]) : 0)) * (1 - NARROW.stop * narrow));
        speed[i] = Math.min(speed[i], Math.sqrt(speed[j] * speed[j] + 2 * slow * ds));
      }
    }
  }
  /*
   * AND WHERE IT CAN BE SLID AT ALL. A car hung out sideways goes round
   * something: with the gas in it turns in as hard as five or six m/s2 and out
   * of it as ten, and never as hard as nothing. So the opening of a bend that
   * tightens, which is where the speed is lost for the tight of it, is driven
   * and braked for like any other car, and the slide begins where there is
   * enough of a bend at that speed to hang on.
   */
  for (let i = 0; i < n; i += 1) {
    if (want[i] !== 0) {
      let k = 0;
      for (let q = -3; q <= 3; q += 1) {
        k += Math.max(0, Math.sign(want[i]) * C.k[wrap(i + q + 2)]) / 7;
      }
      want[i] *= clamp((speed[i] * speed[i] * k / lat - HANDS.from) / Math.max(0.02, HANDS.full - HANDS.from), HANDS.floor, 1);
    }
  }
  return {
    want, place, speed, line, skill: S, narrow,
  };
}

/*
 * The hands, found by driving: some thousands of laps of five maps at small
 * changes to these, keeping what stayed on the line, at the angle, quickest.
 */
export const HANDS = {
  see: 5.038, seeV: 0.149, look: 1.104, early: 0.053, pace: 0.929, angle: 1.224, come: 2.448, hold: 0.002, turn: 0.855, near: 0.451, catch: 0.3,
  mix: 0.082, again: 0.29, rest: 0.067, gas: 1.156, feed: 0.323, slow: 0.116, lift: 1.362, late: 6.028, throw: 0.176, fast: 8.77, stop: 0.186, run: 0.955,
  lat: 8.6, brake: 5.5, busy: 0, least: 3, line: 0, over: 0.5, swing: 0.15, from: -2, full: -1, floor: 0, track: 0, quick: 1.2, damp: 0.9, tau: 0.25,
};

/* how much of its pace one that waits gives up (waitFor) */
const WAIT = 0.3;

/* and what it adds to them behind another car */
export const CH = { see: 0.45, hard: 0.8, late: 0.8 };

export class DriftBot {
  constructor(course, plan, seed = 1) {
    this.C = course;
    this.hands = HANDS;
    this.plan = plan;
    this.seed = seed;
    this.input = {
      throttle: 0, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0,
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
   * the rest of the road was driven at the back of nothing.
   */
  waitFor(gap, skill) {
    const from = [3, 9, 1e9][skill];
    this.wait = clamp((gap - from) / 8, 0, 1);
  }

  reset() {
    this.t = 0;
    this.wait = 0;
    this.on.i = -1;
    this.throwT = 0;
    this.rest = 0;
    this.stuck = 0;
    this.back = 0;
    this.chase = null;
    this.hold = false;
    /* all grip and no slide: for the help (./help.js) */
    this.grip = false;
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
   * d, slip } of the car ahead, s and d on this course.
   */
  drive(dt, car, lead = null) {
    const { C, plan, input, on } = this;
    const S = plan.skill;
    const H = this.hands;
    this.t += dt;
    find(C, car.x, car.z, on);
    const v = car.speed;
    const i0 = C.wrap(Math.round(on.s / C.ds));
    const iA = C.wrap(i0 + Math.round((H.see + v * H.seeV) / C.ds));
    let want = this.grip ? 0 : plan.want[iA];
    const calm = Math.abs(want) < 0.05;
    const iL = Math.round((3.2 + v * (calm ? 0.75 : H.look) * (1 - NARROW.look * plan.narrow)) / C.ds);
    const ahead = on.s + iL * C.ds;
    let d = plan.place[C.wrap(i0 + iL)] + Math.sin(this.t * 0.7 + this.seed * 2.1) * S.wander;
    const d0 = plan.place[i0] + d - plan.place[C.wrap(i0 + iL)];
    let pace = plan.speed[C.wrap(i0 + Math.round(v * H.early))] * H.pace;
    /* a heavier car is asked for less by those who ask for the most */
    if (car.spec.poise) {
      pace *= 1 - (1 - car.spec.poise) * (S.pace > 0.9 ? 1 : (S.pace > 0.85 ? 0.5 : 0));
    }
    pace *= 1 - WAIT * this.wait;
    /* how far too near the car ahead it is about to be, 0 to 1 */
    let close = 0;
    if (lead) {
      /* the chase: the lead's own line a little inside it, its angle, and
       * its speed with what is left of the gap closed */
      let gap = lead.s - on.s;
      if (C.closed) {
        gap = ((gap % C.length) + C.length * 1.5) % C.length - C.length / 2;
      }
      const near = clamp((26 - gap) / 18, 0, 1);
      const turn = Math.sign(want);
      d += (clamp(lead.d + turn * 0.9, -C.half + 1.6, C.half - 1.6) - d) * near * (C.rise ? 0.2 : 0.4);
      const room = gap - car.spec.length - S.gap;
      const lv = Math.sqrt(lead.vx * lead.vx + lead.vz * lead.vz);
      /* what it is gaining eats the gap before the gas can answer, so the
       * room is what will be left of it, not what there is */
      const gain = v - lv;
      const left = room - Math.max(0, gain) * CH.see;
      const follow = lv + clamp(left * (left < 0 ? CH.hard : 0.75), -7, 9);
      pace = Math.min(pace * (1.02 + (C.rise ? 0.05 : 0.1) * clamp((gap - 9) / 12, 0, 1)), Math.max(4, follow));
      this.chase = gap;
      close = clamp(-left / 3, 0, 1);
    }
    const half = C.half - 1.2;
    d = clamp(d, -half, half);
    const p = at(C, ahead, d, this.p);
    /* the bend that takes the way it is GOING to that point: a slide looks
     * one way and goes another */
    const gx = v > 1.5 ? car.vx / v : car.hx;
    const gz = v > 1.5 ? car.vz / v : car.hz;
    const dx = p.x - car.x;
    const dz = p.z - car.z;
    const L2 = dx * dx + dz * dz;
    let bend = (2 * (-dx * gz + dz * gx)) / Math.max(4, L2);
    if (H.track > 0 && v > 3) {
      const o = at(C, on.s, 0, this.w);
      const along = Math.max(1, car.vx * o.hx + car.vz * o.hz);
      const over = -car.vx * o.hz + car.vz * o.hx;
      const at0 = Math.round((on.s + along * H.tau) / C.ds);
      const p0 = plan.place[C.wrap(i0 + 3)] - plan.place[C.wrap(i0 - 3)];
      const e = on.d - (d0 + p0 * 0);
      const de = over - (along * p0) / (6 * C.ds);
      const pull = clamp(2 * H.damp * H.quick * de + H.quick * H.quick * e, -7, 7);
      bend += ((plan.line[C.wrap(at0)] * along * along * (1 / Math.max(0.4, 1 - o.k * on.d)) - pull) / (v * v) - bend) * H.track;
    }

    /* slip is the way it goes seen from the car: sliding a right hander the
     * car points right of its way, and that is a slip to the left, negative */
    const angle = -car.slip;
    const slide = Math.abs(want) > 0.12 && v > 6;
    const dir = Math.sign(want);
    const out = dir * angle;
    /* the front tyres are at their best near a third of the stick: more of
     * it on a straight is a slide nobody asked for */
    let steer = clamp(bend * 1.6 + (bend * v - car.yawRate) * 0.42 - angle * 0.7, -0.4, 0.4);
    /* tighter than its bend is asked for with more angle and less speed */
    const tight = dir * bend * v * v;
    const have = dir * car.held;
    const miss = clamp((tight - have) / 10, -1, 1);
    if (slide) {
      const ask = Math.abs(want) * clamp(1 + miss * H.angle, 0.5, 1.45);
      /* what the car would have to be turning at to come to that angle */
      const rate = have / Math.max(v, 4) + clamp(ask - out, -0.5, 0.5) * H.come;
      const held = dir * clamp(H.hold + (rate - dir * car.yawRate) * H.turn + (ask - out) * H.near, -1, 1);
      /* hardly sideways yet, it is still steered like a car, and so it is
       * when the slide is taking it away over the inside of the bend */
      const away = clamp(1 + (tight + 1) / 4, 0, 1);
      steer += (held - steer) * clamp(Math.abs(out) / H.mix, 0, 1) * away;
    }
    input.steer = steer;

    /* the start of a slide: turned in and thrown on the lever, held until the
     * tail has come round, where the weight of the car will not do it */
    this.rest -= dt;
    /* and never thrown at a speed the bend has no use for: in too fast, it
     * is stopped like any car first and thrown when there is time to */
    const full = Math.abs(want);
    /* nor while it is on its way to the outside of it, where a throw would
     * only take it there sooner */
    const w = at(C, on.s, 0, this.w);
    const run = on.d + (-car.vx * w.hz + car.vz * w.hx) * H.run;
    const hot = out < 0.3 && (v - pace > H.fast || (-dir * run > half + 0.5 && v > 9));
    if (slide && !hot && out > -H.swing && Math.abs(on.d) < half + 0.4 && this.throwT <= 0 && this.rest <= 0 && v > 8 && out < full * H.again) {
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
    input.hand = thrown ? 1 : 0;
    input.clutch = 0;

    const over = v - pace;
    let gas = clamp(0.42 - over * 0.3, 0, 1);
    let brake = clamp((over - 0.6) * 0.3, 0, 1);
    if (C.rise) {
      gas *= 1 - EASE * clamp((Math.max(Math.abs(car.held), Math.abs(bend) * v * v) - 5) / 3, 0, 1);
    }
    if (slide) {
      const short = Math.abs(want) - out;
      /* more gas for more angle, and off it when there is too much */
      const near = plan.narrow;
      gas = clamp(H.gas + short * H.feed - over * (H.slow + NARROW.gas * near) - miss * H.lift, 0, 1);
      brake = clamp((over - H.late * (1 - close * CH.late) * (1 - NARROW.late * near)) * 0.2, 0, 0.6);
      gas = Math.min(gas, 1 - 0.8 * clamp((over - H.fast) / 3, 0, 1));
      if (brake > 0) {
        gas = Math.min(gas, 0.3);
      }
    }
    if (slide && hot && !thrown) {
      gas = 0;
      brake = clamp(0.3 + over * H.stop, 0, 1);
      input.steer = clamp(bend * 1.6 + (bend * v - car.yawRate) * 0.42 - angle * 0.7, -0.45, 0.45);
    }
    if (thrown) {
      brake = 0;
      gas = 0.8;
      input.steer = dir * H.throw;
    }
    if (Math.abs(angle) > 1.15) {
      gas = 0;
    }
    input.throttle = this.hold ? 0 : gas;
    input.brake = this.hold ? 1 : brake;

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
