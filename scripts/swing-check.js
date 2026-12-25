/*
 * swing-check.js: a straight driven sideways, side to side, on Assisted keys.
 *
 * The lever and the stick, then the stick the other way, and the other way
 * again: every pair of hands that tries it (../src/game/drift/help.js, `fling`)
 * should be swung over, and be on the road at the end of it. So 240 of them do,
 * as early and as late as people are, from anywhere across the road at any
 * speed, in all three cars, on the longest straight of four roads.
 *
 *   node scripts/swing-check.js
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

import { CarModel, CAR_STEP } from '../src/car/carmodel.js';
import { DRIFT_CARS } from '../src/car/specs-drift.js';
import { at, find, room, wrapS } from '../src/game/drift/course.js';
import { DriftBot, planOf } from '../src/game/drift/bot.js';
import { Help, eased } from '../src/game/drift/help.js';
import { Judge, seatMarks } from '../src/game/drift/judge.js';
import { circuitCourse, circuitWalls } from '../src/game/drift/stretches.js';
import { CIRCUITS } from '../src/maps/gtring/circuits.js';
import { pick } from '../src/maps/gtring/course.js';
import { tyreGround } from '../src/maps/gtring/ground.js';

const clamp = (x, a, b) => (x < a ? a : (x > b ? b : x));
let dice = 7;
const roll = () => {
  dice = (Math.imul(dice, 1664525) + 1013904223) >>> 0;
  return dice / 4294967296;
};

/* the longest of a road that is as good as straight: where it begins, m */
function straight(C) {
  let best = 0;
  let from = 0;
  let run = 0;
  for (let i = 0; i < 2 * C.n; i += 1) {
    run = Math.abs(C.k[i % C.n]) < 1 / 250 ? run + 1 : 0;
    if (run > best && run < C.n) {
      best = run;
      from = i - run;
    }
  }
  return from * C.ds;
}

/* One of them: seven seconds of it. */
function one(C, s0, id) {
  const car = new CarModel(DRIFT_CARS[id], { ground: tyreGround() });
  car.auto = true;
  if (car.world.ground.forget) {
    car.world.ground.forget();
  }
  car.reset({ ...at(C, wrapS(C, s0 + 15), (roll() - 0.5) * C.half, {}), speed: 14 + roll() * 18 });
  const help = new Help(C);
  const judge = new Judge(C);
  const on = { i: -1, s: 0, d: 0 };
  /* how long the first is held, how far across it is let come, and how late
   * they see it */
  const first = 0.6 + roll() * 0.9;
  const far = 1.5 + roll() * 2.5;
  const late = Math.round((0.15 + roll() * 0.2) / (CAR_STEP * 2));
  const seen = [];
  const ask = {
    throttle: 1, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0,
  };
  let input = ask;
  let side = roll() < 0.5 ? 1 : -1;
  let last = 0;
  let over = 0;
  let past = 0;
  let t = 0;
  for (let n = 0; n < 480 * 7; n += 1) {
    if (n % 2 === 0) {
      const dt = CAR_STEP * 2;
      find(C, car.x, car.z, on);
      seen.push([-car.vx * on.hz + car.vz * on.hx, on.d]);
      const o = seen[Math.max(0, seen.length - 1 - late)];
      if (over ? (side * o[0] > far - side * o[1] * 0.4 && t - last > 0.35) || t - last > 2 : t > first) {
        side = -side;
        last = t;
        over += 1;
      }
      const to = t > 0.25 ? eased(car, side) : 0;
      const rate = to === 0 || to * ask.steer < 0 ? 9 : 4.6;
      ask.steer += clamp(to - ask.steer, -rate * dt, rate * dt);
      ask.hand = t > 0.3 && t < 0.65 ? 1 : 0;
      input = help.step(dt, car, ask);
      past = Math.max(past, Math.abs(on.d) - C.half);
    }
    car.step(CAR_STEP, input);
    t += CAR_STEP;
    if (n % 8 === 7) {
      judge.step(CAR_STEP * 8, car, on, null, 9, null, n * 0.05);
    }
  }
  judge.bank();
  return { past, links: judge.links, spins: judge.spins, lies: car.tumble && car.tumble.on ? 1 : 0 };
}

/*
 * THE BOXES painted down a straight (`sways` in course.js), by somebody who only
 * steers for them on Assisted, a fifth of a second late: how many of a row they
 * get over, which is what they were moved in from the road's edge for.
 */
function boxed(C, m0, id) {
  const car = new CarModel(DRIFT_CARS[id], { ground: tyreGround() });
  car.auto = true;
  if (car.world.ground.forget) {
    car.world.ground.forget();
  }
  car.reset({ ...at(C, wrapS(C, C.sways[m0].s0 - 60), 0, {}), speed: 24 + roll() * 6 });
  const help = new Help(C);
  const judge = new Judge(C);
  const on = { i: -1, s: 0, d: 0 };
  const ask = {
    throttle: 1, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0,
  };
  const late = [];
  let input = ask;
  const row = C.sways.filter((m) => wrapS(C, m.s0 - C.sways[m0].s0) < 5.5 * 62).length;
  let met = 0;
  let gone = 0;
  for (let n = 0; n < 480 * 25 && gone < 60 + (row - 1) * 62 + 25; n += 1) {
    if (n % 2 === 0) {
      const dt = CAR_STEP * 2;
      find(C, car.x, car.z, on);
      let next = null;
      let far = 70;
      for (const m of C.sways) {
        const to = wrapS(C, m.s0 + 6 - on.s);
        if (to < far) {
          far = to;
          next = m;
        }
      }
      late.push(next && next.d * next.side > on.d * next.side ? next.side : 0);
      const key = late.length > 0.2 / dt ? late.shift() : 0;
      const to = eased(car, key);
      const rate = to === 0 || to * ask.steer < 0 ? 9 : 4.6;
      ask.steer += clamp(to - ask.steer, -rate * dt, rate * dt);
      input = help.step(dt, car, ask);
    }
    car.step(CAR_STEP, input);
    gone += car.speed * CAR_STEP;
    if (n % 8 === 7) {
      judge.step(CAR_STEP * 8, car, on, null, 9, null, gone);
      met += judge.events.filter((q) => q.kind === 'box').length;
      judge.events.length = 0;
    }
  }
  return met / row;
}

/* A rival round a whole lap: how far round it hung in each of the fast bends
 * (`fast` in course.js), rad, and how quick it was there, m/s. */
function round(C, id) {
  const car = new CarModel(DRIFT_CARS[id], { ground: tyreGround() });
  car.auto = true;
  if (car.world.ground.forget) {
    car.world.ground.forget();
  }
  car.reset(at(C, C.startS, 0, {}));
  const bot = new DriftBot(C, planOf(C, 1), 3);
  const on = { i: -1, s: 0, d: 0 };
  const got = new Map();
  let gone = 0;
  for (let n = 0; n < 480 * 260 && gone < C.runLength; n += 1) {
    if (n % 2 === 0) {
      bot.drive(CAR_STEP * 2, car, null);
    }
    car.step(CAR_STEP, bot.input);
    gone += car.speed * CAR_STEP;
    if (n % 16 === 0) {
      find(C, car.x, car.z, on);
      for (const c of C.corners) {
        if (c.fast && on.s > c.s0 && on.s < c.s1) {
          const w = got.get(c) || { a: 0, v: 0 };
          w.a = Math.max(w.a, Math.abs(car.slip));
          w.v = Math.max(w.v, car.speed);
          got.set(c, w);
        }
      }
    }
  }
  return C.corners.filter((c) => c.fast).map((c) => got.get(c) || { a: 0, v: 0 });
}

const all = [];
const boxes = [];
const fast = {};
let laid = true;
for (const id of ['drclay', 'drharbor', 'drfuta', 'drmomi', 'drtoge']) {
  const S = CIRCUITS[id];
  pick(id, S.real ? (await S.real()).default : null);
  const C = circuitCourse(id, S.name, 0);
  room(C, circuitWalls(C));
  seatMarks(C, at);
  fast[id] = C.corners.some((c) => c.fast) ? round(C, 'r32') : [];
  /* none in a bend, over a mark or over each other, and one side then the other */
  C.sways.forEach((m, k) => {
    const o = C.sways[k + 1];
    const clear = (s) => [...C.corners].every((c) => wrapS(C, s - c.s0) > c.length && wrapS(C, c.s0 - s) > 40);
    laid = laid && clear(m.s0) && clear(m.s0 + m.len) && Math.abs(m.d) + m.wide / 2 < C.half && (!o || wrapS(C, o.s0 - m.s0) > m.len + 20);
  });
  C.sways.forEach((m, k) => {
    /* the first of a row: nothing painted in the 80 m before it */
    if (C.sways.every((o) => o === m || wrapS(C, m.s0 - o.s0) > 80)) {
      boxes.push(boxed(C, k, Object.keys(DRIFT_CARS)[boxes.length % 3]));
    }
  });
  if (id === 'drtoge') {
    continue;
  }
  const s0 = straight(C);
  for (let q = 0; q < 60; q += 1) {
    all.push(one(C, s0, Object.keys(DRIFT_CARS)[q % 3]));
  }
}
let bad = 0;
let run = 0;
const say = (ok, what) => {
  run += 1;
  bad += ok ? 0 : 1;
  console.log(`  ${ok ? 'pass' : 'FAIL'}  ${what}`);
};
const mean = all.reduce((a, q) => a + q.links, 0) / all.length;
const none = all.filter((q) => !q.links).length / all.length;
const off = all.filter((q) => q.past > 1.1).length / all.length;
say(mean > 2.2, `side to side, ${all.length} pairs of hands: swung over ${mean.toFixed(1)} times in seven seconds, by the mean (0 before 2026-12-25)`);
say(none < 0.1, `next to nobody is not swung over at all: ${(100 * none).toFixed(0)} in a hundred`);
say(off < 0.06, `and next to nobody is off the road for it: ${(100 * off).toFixed(0)} in a hundred, the worst by ${Math.max(...all.map((q) => q.past)).toFixed(1)} m`);
say(all.every((q) => !q.spins && !q.lies), 'nobody spins, or rolls it');
say(laid && boxes.length > 3, 'the boxes down the straights are clear of the bends and of each other, and on the road');
const share = boxes.reduce((a, q) => a + q, 0) / boxes.length;
say(share > 0.7, `somebody who only steers for them on Assisted gets over ${(100 * share).toFixed(0)} in a hundred, a row at a time: ${boxes.map((q) => q.toFixed(1)).join(', ')}`);
for (const [id, want] of [['drclay', 4], ['drfuta', 1], ['drtoge', 3]]) {
  const F = fast[id];
  say(F.length >= want && F.every((q) => q.a > 0.2 && q.v > 23), `the fast bends of ${id} are bends, and a rival is sideways in each: ${F.map((q) => `${Math.round(q.a * 57.3)} degrees, up to ${Math.round(q.v * 3.6)} km/h`).join('; ')}`);
}
console.log(`\n${run - bad} passed, ${bad} failed`);
process.exitCode = bad ? 1 : 0;
