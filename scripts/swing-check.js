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

import { readFileSync } from 'node:fs';
import { CarModel, CAR_STEP } from '../src/car/carmodel.js';
import { DRIFT_CARS } from '../src/car/specs-drift.js';
import { at, find, room, wrapS } from '../src/game/drift/course.js';
import { Horn } from '../src/game/drift/horn.js';
import { Banter, SAID } from '../src/game/drift/banter.js';
import { GREETS, Rivalry } from '../src/game/drift/rivalry.js';
import { DriftBot, planOf } from '../src/game/drift/bot.js';
import { bodied, newHit } from '../src/game/drift/contact.js';
import { Donut } from '../src/game/drift/donut.js';
import { Felt } from '../src/game/drift/felt.js';
import { Help, eased } from '../src/game/drift/help.js';
import {
  RAINBOW, SMOKES, dyeOf, rivalDye, saidOf, toldOf,
} from '../src/game/drift/smokes.js';
import { Win } from '../src/game/drift/win.js';
import { Judge, seatMarks } from '../src/game/drift/judge.js';
import { circuitCourse, circuitWalls } from '../src/game/drift/stretches.js';
import { CIRCUITS } from '../src/maps/gtring/circuits.js';
import { pick } from '../src/maps/gtring/course.js';
import { TRACKS } from '../src/maps/tracks.js';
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

/*
 * A LAP BY SOMEBODY WHO ONLY TOUCHES THE KEY: a quarter of it, for each bend and
 * nothing more, on Assisted. How far round the car was in each bend, rad. With
 * `against`, halfway round a bend of any length they steer the other way for a
 * second and more, as everybody does who sees the nose point at the inside: how far round
 * it still is at the end of that, for each time.
 */
function leaning(C, id, against) {
  const car = new CarModel(DRIFT_CARS[id], { ground: tyreGround() });
  car.auto = true;
  if (car.world.ground.forget) {
    car.world.ground.forget();
  }
  car.reset(at(C, C.startS, 0, {}));
  const help = new Help(C);
  const on = { i: -1, s: 0, d: 0 };
  const got = new Map();
  const kept = [];
  const ask = {
    throttle: 1, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0,
  };
  let input = ask;
  let gone = 0;
  let other = 0;
  let last = null;
  for (let n = 0; n < 480 * 200 && gone < C.runLength - 10; n += 1) {
    if (n % 2 === 0) {
      const dt = CAR_STEP * 2;
      find(C, car.x, car.z, on);
      const c = C.corners.find((q) => wrapS(C, on.s - q.s0 + 12) < q.length + 12);
      let to = c ? 0.25 * c.dir : 0;
      if (c) {
        got.set(c, Math.max(got.get(c) || 0, -car.slip * c.dir));
        if (against && c !== last && c.length > 45 && wrapS(C, on.s - c.s0) < c.length && wrapS(C, on.s - c.s0) > c.length * 0.35 && -car.slip * c.dir > 0.4) {
          last = c;
          other = 1.3;
        }
      }
      if (other > 0) {
        other -= dt;
        to = -last.dir * 0.8;
        if (other <= 0) {
          kept.push(-car.slip * last.dir);
        }
      }
      ask.steer += clamp(to - ask.steer, -6 * dt, 6 * dt);
      input = help.step(dt, car, ask);
    }
    car.step(CAR_STEP, input);
    gone += car.speed * CAR_STEP;
  }
  return against ? kept : [...got.values()];
}

const leant = [];
const stood = [];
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
  leant.push(...leaning(C, 'r32', false));
  stood.push(...leaning(C, 'e82', true));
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
const mid = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] * 57.3;
say(mid(leant) > 28 && leant.filter((a) => a > 0.35).length > 0.75 * leant.length, `somebody who only touches the key is sideways in most bends: ${mid(leant).toFixed(0)} degrees in the middle one of ${leant.length}, ${Math.round((100 * leant.filter((a) => a > 0.35).length) / leant.length)} in a hundred past twenty`);
say(stood.length > 5 && stood.filter((a) => a > 0.2).length > 0.8 * stood.length, `and a second of the other way is not the end of a slide: ${stood.filter((a) => a > 0.2).length} of ${stood.length} still there`);

/* ROUND ON THE SPOT (../src/game/drift/donut.js): every car, both ways, from a
 * stop and rolling, with the lever let go again: three times round and more in
 * twelve seconds, and in no more room than a road has. And with its nose in a
 * wall it is given up. */
{
  let least = 99;
  let room1 = 0;
  for (const id of Object.keys(DRIFT_CARS)) {
    for (const way of [1, -1]) {
      for (const speed of [0, 6]) {
        const car = new CarModel(DRIFT_CARS[id], {});
        car.auto = true;
        car.reset({
          x: 0, y: 0, z: 0, hx: 0, hz: 1, speed,
        });
        const D = new Donut();
        const ask = { throttle: 1, brake: 0, steer: way, hand: 1 };
        const I = {
          throttle: 0, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0, most: 1,
        };
        for (let n = 0; n < 480 * 12; n += 1) {
          if (n % 2 === 0) {
            ask.hand = n < 240 ? 1 : 0;
            D.step(CAR_STEP * 2, car, ask, I);
          }
          car.step(CAR_STEP, I);
          room1 = Math.max(room1, Math.abs(car.x), Math.abs(car.z));
        }
        least = Math.min(least, D.on ? D.turned / (2 * Math.PI) : 0);
      }
    }
  }
  say(least > 2.7 && room1 < 8, `a donut in every car, either way: ${least.toFixed(1)} times round in twelve seconds at the least, never ${room1.toFixed(1)} m from where it began`);
  const D = new Donut();
  const held = { speed: 0.1, slip: 0, yawRate: 0 };
  const ask = { throttle: 1, brake: 0, steer: 1, hand: 1 };
  let t = 0;
  while (D.step(0.004, held, ask, {}) && t < 10) {
    t += 0.004;
  }
  say(t > 1 && t < 3 && !D.step(0.004, held, ask, {}), `and with its nose in a wall it is given up, after ${t.toFixed(1)} s, till the lever is pulled again`);
}

/* A BATTLE WON (../src/game/drift/win.js): on every road with the room for it,
 * in every car, the whole ten seconds are gone round and nobody is touched. A
 * mountain pass has no room, and there there is none. */
{
  const nil = () => {};
  const without = [];
  const bows = [];
  let least = 9;
  let near = 99;
  let all = true;
  for (const id of Object.keys(CIRCUITS).filter((k) => k.startsWith('dr'))) {
    const S = CIRCUITS[id];
    pick(id, S.real ? (await S.real()).default : null);
    const C = circuitCourse(id, S.name, 0);
    const walls = circuitWalls(C);
    room(C, walls);
    /* and one that won the Cup, which stops with its nose to the lens */
    for (const [kind, cup] of [...Object.keys(DRIFT_CARS).map((k) => [k, 0]), [Object.keys(DRIFT_CARS)[0], 2]]) {
      const w = new Win({
        C,
        prefs: { car: kind },
        them: { id: 'v8' },
        clock: 0,
        take: { thin: nil, hear: nil, plan: nil },
        cams: { cam: [] },
        drawn: { me: { put: nil }, them: { put: nil } },
        posts: { frame: nil },
        paper: { rain: nil, frame: nil },
        fx: {
          clear: nil, from: nil, frame: nil, leans: nil, fall: nil, add: nil,
        },
        crown: nil,
        cupWon: cup,
        floor: (x, z) => { const g = {}; tyreGround()(x, z, g); return g.y; },
        tell: nil,
        inside: nil,
        spare(as) {
          const car = new CarModel(DRIFT_CARS[as], { ground: tyreGround() });
          return {
            car,
            hit: newHit(),
            contact: bodied(car, walls),
            pose: [0, 0, 0],
            input: {
              throttle: 0, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0, most: 0,
            },
            posed() {
              this.pose = [car.x, car.y, car.z, car.hx, car.hz];
            },
            seat(s, d, speed = 0, where = null) {
              if (car.world.ground.forget) {
                car.world.ground.forget();
              }
              car.reset({ ...(where || at(C, s, d, {})), speed });
            },
          };
        },
      });
      if (!w.car) {
        without.push(id);
        break;
      }
      let t = 0;
      while (w.play(1000 / 30) && t < 20) {
        t += 1 / 30;
        near = Math.min(near, Math.hypot(w.car.car.x - w.other.car.x, w.car.car.z - w.other.car.z));
      }
      all = all && w.ok && t > 9.5;
      if (cup) {
        const [cx, , cz] = w.D.cams.cam;
        const { car } = w.car;
        const l = Math.hypot(cx - car.x, cz - car.z);
        bows.push([id, t > 16 && car.speed < 0.2, ((cx - car.x) * car.hx + (cz - car.z) * car.hz) / l, w.rockets.n]);
      }
      least = cup ? least : Math.min(least, w.donut.turned / (2 * Math.PI));
    }
  }
  say(all && least > 3 && near > 5 && without.join() === 'drtoge', `a battle won is ten seconds of donuts on every road with the room: ${least.toFixed(1)} times round at the least, never nearer than ${near.toFixed(1)} m to the rival's car`);
  say(bows.length > 5 && bows.every(([, stood, faces, n]) => stood && faces > 0.8 && n > 3), `and the Cup ends with the car stopped and its nose to the lens: ${bows.map(([id, , f, n]) => `${id.slice(2)} ${f.toFixed(2)} ${n}`).join(', ')}`);
}

/* the horn (../src/game/drift/horn.js): answered by who can hear it, once, and
 * then not again for a while */
{
  const said = [];
  for (const near of [8, 90, Infinity]) {
    const H = new Horn();
    const heard = [];
    let on = false;
    let refused = 0;
    for (let t = 0; t < 9000; t += 16) {
      if (t % 1008 === 0 || t === 160) {
        refused += H.toot(null) ? 0 : 1;
      }
      const now = H.frame(16, near, 'late');
      if (now && !on) {
        heard.push(t);
      }
      on = now;
    }
    said.push([heard, refused]);
  }
  const [[close, no], [far], [none]] = said;
  say(close[0] > 400 && close[0] < 700 && close.length === 2 && close[1] - close[0] > 4000 && no === 1 && !far.length && !none.length, `a horn is answered after ${close[0]} ms by a rival who can hear it, and not every time: ${JSON.stringify(said)}`);
}

/* what a rival says (../src/game/drift/banter.js): seldom, never twice, and
 * about what has happened */
{
  const B = new Banter('late');
  const heard = [];
  let was = '';
  const run1 = (ms, ...a) => {
    for (let t = 0; t < ms; t += 16) {
      const l = B.frame(16, ...a);
      if (l && l !== was) {
        heard.push(l);
      }
      was = l;
    }
  };
  run1(3000, true, 1, 1, 0);
  const early = heard.length;
  run1(20000, true, 0.9, 1, 0);
  run1(2000, true, 0.2, 9, 1);
  B.hear('yours');
  run1(9000, true, 0.2, 9, 1);
  run1(9000, true, 0, 40, 1);
  run1(9000, true, 0, 40, 1);
  run1(9000, false, 0, 40, 1);
  run1(9000, false, 0, 90, 1);
  say(early === 0 && heard.join() === 'Boo!,Too late, even for me.,I will get you in the next bend!,Where did you go?', `a rival talks, each thing once and with a rest between: ${heard.join(' ')}`);
  say(SAID.length === 28 && new Set(SAID).size === 28 && SAID.every((l) => l.length < 36), 'and every line is short enough to read at speed');
}

/* and remembers: what beat you is tried once more, what did not is dropped, and
 * it is said on the line (../src/game/drift/rivalry.js) */
{
  const R = new Rivalry(null);
  const first = R.greets(2);
  R.told(2, -8, 3);
  const beat = [R.manner(2, 4, 1), R.greets(2)];
  R.told(2, -8, 3);
  const twice = R.manner(2, 4, 3);
  R.told(2, 2.5, 1);
  const Q = new Rivalry(JSON.parse(JSON.stringify(R.kept)));
  const after = [Q.manner(2, 4, 1), Q.greets(2)];
  Q.told(2, 40, 0);
  const far = Q.greets(2);
  Q.told(2, 12, 0);
  const often = Q.greets(2);
  const others = [Q.of(0).won, Q.of(1).lost, Q.of(2).won, Q.of(2).lost];
  say(first === GREETS[0] && beat[0] === 3 && beat[1] === 'It worked last time. Watch.' && twice !== 3 && after[0] !== 1 && /So close/.test(after[1]) && /practising/.test(far) && /You again/.test(often)
    && others.join() === '0,0,3,2' && new Rivalry('x').of(1).won === 0 && GREETS.every((l) => l.length < 36), `a rival remembers the battles before: ${first} ${beat[1]} ${after[1]} ${often}`);
}

/* every track to drift on can be looked at before the first run (meet.js) */
{
  const T = TRACKS.drift.filter((t) => t.map.startsWith('dr') && CIRCUITS[t.map]);
  say(T.length === 8 && T.every((t) => CIRCUITS[t.map].lens && CIRCUITS[t.map].lens.eye.length === 3 && CIRCUITS[t.map].lens.at.length === 3), `there is somewhere to see all of them from: ${T.length}`);
}

/* a room is told the colour of the smoke in numbers it already passes on
 * (../src/game/drift/smokes.js), and a rival never has the driver's own */
{
  let same = true;
  for (let smoke = 0; smoke < SMOKES.length; smoke += 1) {
    for (const [best, last, part, aided] of [[71.4, 64, 0, false], [100, 3, 7, true], [-1, -1, 0, true]]) {
      const m = saidOf(best, last, part, aided, smoke);
      const t = toldOf(m);
      const ran = best >= 0;
      same = same && m.length <= 3 && m.every((q) => Number.isInteger(q) && q >= 0 && q <= 1000)
        && t.horn === 0 && t.smoke === smoke && t.best === (ran ? Math.round(best) : -1) && t.part === (ran ? part : -1) && t.aided === (ran && aided);
    }
  }
  /* and the horn beside it, which changes neither */
  for (const horn of [1, 2, 3, 4]) {
    for (const best of [-1, 0, 100]) {
      const m = saidOf(best, 40, 3, true, 5, horn);
      const t = toldOf(m);
      same = same && m.every((q) => Number.isInteger(q) && q >= 0 && q <= 1000) && t.horn === horn && t.smoke === 5 && t.best === best;
    }
  }
  const hues = [0, 650, 1300, 1950].map((t) => ({ ...dyeOf(RAINBOW, t) }));
  say(new Set(hues.map((h) => `${h.r.toFixed(1)} ${h.g.toFixed(1)} ${h.b.toFixed(1)}`)).size === 4 && hues.every((h) => Math.max(h.r, h.g, h.b) <= 1 && Math.min(h.r, h.g, h.b) > 0.3), 'rainbow smoke goes round the colours, and none of it is dark');
  const own = SMOKES.every((q, smoke) => [1, 2].every((k) => rivalDye(k, smoke) && rivalDye(k, smoke) !== q[2]));
  say(same && saidOf(-1, -1, 0, false, 0).length === 0 && toldOf(undefined).smoke === 0 && own, 'the colour of your smoke reaches the friends in a room, and no rival comes in it');
}

/* what a pad's shake says (../src/game/drift/felt.js): nothing while the tyres
 * have hold, a thump as the tail goes and as it comes back, more the deeper it
 * is, and most when it is on its way round */
{
  const car = { slip: 0, speed: 15, gear: 2, wheels: [true, true, false, false].map((front) => ({ front, slipR: 0.02, rough: 0 })) };
  const F = new Felt();
  const at0 = (slip, n = 1, paint = false) => {
    let f = null;
    let thumps = 0;
    for (let i = 0; i < n; i += 1) {
      car.slip = slip;
      f = F.step(0.05, car, 0.8, 0, paint);
      thumps += f.thump ? 1 : 0;
    }
    return { all: f.strong + f.weak + f.left + f.right, thumps };
  };
  const still = at0(0.06, 20);
  const go = at0(0.4, 10);
  const deep = at0(0.8, 10);
  const purr = at0(0.8, 10, true);
  let round = 0;
  for (let a = 0.8; a < 1.4; a += 0.12) {
    round = Math.max(round, at0(a).all);
  }
  at0(0.6, 5);
  const home = at0(0.05, 10);
  say(still.all === 0 && go.thumps === 1 && home.thumps === 1 && home.all === 0 && go.all > 0 && deep.all > go.all * 2 && purr.all > deep.all && round > purr.all * 2,
    `a pad says what changes: still ${still.all}, a slide ${go.all.toFixed(2)}, a deep one ${deep.all.toFixed(2)}, over the paint ${purr.all.toFixed(2)}, on its way round ${round.toFixed(2)}`);
}

/* THE PEN LEAVES SMOKE ALONE on every map there is one, and it finds its place
 * in the pen's own words (src/car/veil.js): were they changed, every puff on
 * the station, the dock and a player's own map would have a hard ring round it
 * again, and nothing would say so. */
{
  const text = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');
  const veil = text('car/veil.js');
  const word = (n) => (veil.match(new RegExp(`const ${n} = '(.*)';`)) || [])[1] || 'no such word';
  const missing = [['PLAIN', 'maps/city/vendored/core/post.js'], ['COL', 'maps/city/vendored/core/post.js'], ['CENTRE', 'render/comic.js'], ['SHADE', 'render/comic.js'], ['SHADED', 'render/shade.js'], ['TRACK', 'render/post.js']]
    .filter(([n, p]) => !text(p).includes(word(n)));
  say(missing.length === 0, `smoke finds its place in every map's pen${missing.length ? `: not ${missing.map((m) => m.join(' in ')).join(', ')}` : ''}`);
}
console.log(`\n${run - bad} passed, ${bad} failed`);
process.exitCode = bad ? 1 : 0;
