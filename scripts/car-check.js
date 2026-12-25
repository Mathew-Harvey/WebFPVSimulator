/*
 * car-check.js: the drift cars, without a screen. Is the car a car, does a
 * held key hold a slide, is every road with drift cars on it a road that can
 * be drifted end to end between its own walls, do the bots do that at every
 * skill, does a wall stop a car, and does the judging tell a good run from a
 * bad one.
 *
 *   npm run check:drive
 *
 * It drives the game's own modules (src/car/, src/game/drift/) at the game's
 * own step over the maps' own solids. What a slide looks and sounds like is
 * for scripts/minigames-check.js --only=drive and for a person.
 *
 * There are some fifty roads, one of them twenty kilometres, and a dozen
 * drivers on each: forty minutes one after another. So all of them are shared
 * out between as many of this as the machine has cores (shared, below), and
 * what is asked of all of them together is asked at the end.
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

import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { trafficOf } from '../src/maps/built/traffic.js';
import { seatDocument } from '../src/maps/built/place.js';
import { addSolids, placeSolids } from '../src/props/solids.js';
import { normalize } from '../src/trackbuilder/model.js';
import { Colliders } from '../src/game/collide.js';
import { driftDocument } from '../src/maps/drift/yard.js';
import { circuitLayout } from '../src/maps/drift/circuit.js';
import { ekimaeDocument } from '../src/maps/ekimae/yard.js';
import { dockDocument } from '../src/maps/dock/doc.js';
import { starterMap } from '../src/maps/built/starter.js';
import { showpieceMap } from '../src/maps/built/showpiece.js';
import { CarModel, CAR_STEP } from '../src/car/carmodel.js';
import { DRIFT_CARS } from '../src/car/specs-drift.js';
import {
  Walls, at, driftCourse, find, fromStart, lastBend, room,
} from '../src/game/drift/course.js';
import { bodied, carToCar, newHit } from '../src/game/drift/contact.js';
import {
  DriftBot, LEVELS, SKILLS, chaseOf, levelKey, planOf,
} from '../src/game/drift/bot.js';
import { Help, eased } from '../src/game/drift/help.js';
import { Hold, MOST } from '../src/game/drift/hold.js';
import {
  Judge, gradeOf, nextGrade, seatMarks,
} from '../src/game/drift/judge.js';
import { STRETCHES, circuitCourse, circuitWalls } from '../src/game/drift/stretches.js';
import { CIRCUITS } from '../src/maps/gtring/circuits.js';
import { pick } from '../src/maps/gtring/course.js';
import { tyreGround } from '../src/maps/gtring/ground.js';
import { Levels } from '../src/game/drift/levels.js';
import { Person } from './lib/drift-hands.js';
import { newRoad } from './lib/new-road.js';

/* `--circuits` is the classic circuits and nothing else. */
const ALL = !process.argv.includes('--circuits');
/* `--novice` is somebody new on every road, with the help and without it. */
const NOVICE = process.argv.includes('--novice');
/* `--people` is the pretend people of ./lib/drift-hands.js: every hand there
 * is, on every amount of help, on every road, as a table. */
const PEOPLE = process.argv.includes('--people');
/* `--levels` finds what each rival should drive by on a road that has no line
 * of its own in LEVELS, or on all of them with `--levels=all`, and prints the
 * line: minutes, not seconds. */
const LEVELLING = process.argv.find((a) => a.startsWith('--levels'));
/* `--road=words` is the roads whose name has them. */
const ROAD = (process.argv.find((a) => a.startsWith('--road=')) || '').slice(7).toLowerCase();
const wanted = (name) => name.toLowerCase().includes(ROAD);
/* `--part=2/16` is the third part of sixteen of the roads, and says at the end
 * what it found in a line for whoever asked. */
const PART = (process.argv.find((a) => a.startsWith('--part=')) || '').slice(7).split('/').map(Number);
/* How many marks a level has to have over the one below it. */
const CLEAR = 5;

/* All of it, a part at a time and as many at once as there are cores. */
const PARTS = 24;
async function shared() {
  const parts = Array.from({ length: PARTS }, () => null);
  const run = (n) => new Promise((done) => {
    const said = [];
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2), `--part=${n}/${PARTS}`]);
    child.stdout.on('data', (d) => said.push(d));
    child.stderr.on('data', (d) => said.push(d));
    child.on('close', () => {
      const lines = Buffer.concat(said).toString().split('\n').filter(Boolean);
      const at = lines.findIndex((l) => l.startsWith('@@'));
      console.log(lines.filter((l, i) => i !== at).join('\n'));
      parts[n] = at < 0 ? null : JSON.parse(lines[at].slice(2));
      done();
    });
  });
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(PARTS, availableParallelism()) }, async () => {
    while (next < PARTS) {
      next += 1;
      await run(next - 1);
    }
  }));
  return parts;
}
const WHOLE = !ROAD && !PEOPLE && !LEVELLING && PART.length < 2;
const parts = WHOLE ? await shared() : null;

let failed = 0;
let passed = 0;
/* What is not about a road is said by the first part, and not by them all. */
let mute = WHOLE || PART[0] > 0;
/* Each road is a number, the same whichever part it is in and however few are
 * asked for: it says whose turn it is, and who the pretend people are. */
let road = -1;
const mine = () => {
  road += 1;
  return !WHOLE && (PART.length < 2 || road % PART[1] === PART[0]);
};
function check(name, ok, detail = '') {
  if (mute) {
    return;
  }
  if (ok) {
    passed += 1;
  } else {
    failed += 1;
  }
  console.log(`  ${ok ? 'pass' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`);
}
const deg = (r) => (r * 180) / Math.PI;
const CARS = Object.keys(DRIFT_CARS);
const hands = () => ({
  throttle: 0, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0,
});
const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));

/* ---- the car, on a flat road with nothing on it ---- */
if (!mute) {
  console.log('the car');
}
for (const id of CARS) {
  const car = new CarModel(DRIFT_CARS[id]);
  const I = hands();
  car.auto = true;
  car.reset({ x: 0, z: 0, hx: 1, hz: 0 });
  for (let n = 0; n < 480; n += 1) {
    car.step(CAR_STEP, I);
  }
  check(`${id} stands still when nobody touches it`, Math.hypot(car.x, car.z) < 0.02 && car.speed < 0.02, `${Math.hypot(car.x, car.z).toFixed(3)} m`);
  let t = 0;
  I.throttle = 1;
  while (car.speed < 100 / 3.6 && t < 20) {
    car.step(CAR_STEP, I);
    t += CAR_STEP;
  }
  check(`${id} is at 100 km/h in a drift car's time`, t > 3 && t < 7.5, `${t.toFixed(1)} s`);
  check(`${id} goes straight on the gas`, Math.abs(car.z) < 0.6, `${car.z.toFixed(2)} m aside`);
  const x = car.x;
  I.throttle = 0;
  I.brake = 1;
  t = 0;
  while (car.speed > 0.3 && t < 9) {
    car.step(CAR_STEP, I);
    t += CAR_STEP;
  }
  check(`${id} stops from it on good tyres`, car.x - x > 30 && car.x - x < 52, `${(car.x - x).toFixed(0)} m`);
}

/* A key, a stick and a thumb hold an angle (src/game/drift/hold.js): thrown in
 * and held, the tail comes out, settles and stays; how far the stick is over is
 * how far round it hangs; let go of everything and it is straight in a second
 * or two; and the other way swings it over. */
if (!mute) {
  console.log('a slide held by hand');
}
function slid(id, v, hands1, { whole = true, secs = 7 } = {}) {
  const car = new CarModel(DRIFT_CARS[id]);
  const H = new Hold();
  const I = { ...hands(), most: MOST };
  const A = {
    steer: 0, throttle: 0, brake: 0, hand: 0,
  };
  const out = [];
  car.auto = true;
  car.reset({
    x: 0, z: 0, hx: 1, hz: 0, speed: v,
  });
  for (let n = 0; n < 480 * secs; n += 1) {
    if (n % 2 === 0) {
      const [steer, throttle, hand] = hands1(n * CAR_STEP);
      A.steer = steer;
      A.throttle = throttle;
      A.hand = hand;
      I.throttle = throttle;
      I.hand = hand;
      I.steer = H.step(CAR_STEP * 2, car, A, whole);
    }
    car.step(CAR_STEP, I);
    if (n % 48 === 0) {
      out.push(deg(-car.slip));
    }
  }
  return out;
}
const mean = (A, a, b) => A.slice(a * 10, b * 10).reduce((x, y) => x + y, 0) / ((b - a) * 10);
for (const id of CARS) {
  for (const v of [13, 18, 24]) {
    const at1 = (t) => (t < 0.35 ? 1 : 0);
    const held = slid(id, v, (t) => [t < 4 ? 1 : 0, t < 4 ? 1 : 0, at1(t)]);
    const mid = held.slice(12, 40);
    const least = Math.min(...mid);
    const most = Math.max(...mid);
    check(`${id} at ${Math.round(v * 3.6)} km/h: thrown in and held, it holds`, least > 30 && most < 62, `${least.toFixed(0)} to ${most.toFixed(0)} degrees`);
    check(`${id} at ${Math.round(v * 3.6)} km/h: let go of all of it, it is straight in a second and a half`, Math.abs(held[55]) < 6, `${held[55].toFixed(0)} degrees`);
    const by = [0.2, 0.4, 0.6, 0.8, 1].map((x) => mean(slid(id, v, (t) => [x, 0.85, at1(t)], { whole: false, secs: 6 }), 3, 6));
    check(`${id} at ${Math.round(v * 3.6)} km/h: the further over the stick, the further round, in steps`, by.every((a, i) => !i || (a > by[i - 1] + 5 && a < by[i - 1] + 20)) && by[4] > 50, by.map((a) => a.toFixed(0)).join(', '));
    const [soft, hard] = [0.6, 1].map((g) => mean(slid(id, v, (t) => [0.5, g, at1(t)], { whole: false, secs: 6 }), 3, 6));
    check(`${id} at ${Math.round(v * 3.6)} km/h: more gas is a little more angle`, hard > soft + 2 && hard < soft + 14, `${soft.toFixed(0)} and ${hard.toFixed(0)}`);
    const tap = mean(slid(id, v, (t) => [t % 0.4 < 0.2 ? 1 : 0, 1, at1(t)], { secs: 6 }), 3, 6);
    check(`${id} at ${Math.round(v * 3.6)} km/h: a key tapped is about half of one held`, tap > 20 && tap < 42, `${tap.toFixed(0)} degrees`);
    const over = slid(id, v, (t) => [t < 2.5 ? 1 : -1, 1, at1(t)]);
    check(`${id} at ${Math.round(v * 3.6)} km/h: the other key swings it over`, over[24] > 30 && over[48] < -25 && Math.min(...over) > -65, `${over[24].toFixed(0)} to ${over[48].toFixed(0)}`);
  }
}

/* The same hands, the same car, twice. */
{
  const go = () => {
    const car = new CarModel(DRIFT_CARS.r32);
    const I = hands();
    car.reset({ x: 3, z: 4, hx: 0.6, hz: 0.8, speed: 15 });
    for (let n = 0; n < 480 * 8; n += 1) {
      I.throttle = 0.5 + 0.5 * Math.sin(n * 0.004);
      I.steer = Math.sin(n * 0.003);
      I.hand = n % 900 < 90 ? 1 : 0;
      car.step(CAR_STEP, I);
    }
    return [car.x, car.z, car.vx, car.vz, car.yawRate, car.rpm].join();
  };
  check('the same hands make the same drive', go() === go());
}

/* ---- the roads ---- */
const ROADS = {
  drift: [driftDocument, () => circuitLayout().parts, { grip: 0.62, rough: 1.6, drag: 1.6, kind: 'grass' }],
  ekimae: [ekimaeDocument, null, null],
  dock: [dockDocument, null, null],
  'the starter yard': [starterMap, null, null, 'm:trk-1b4a7d00'],
  'the showpiece': [showpieceMap, null, null, 'm:trk-1b4a7d7a'],
};
const PAVED = {
  grip: 0.94, rough: 0.2, drag: 0, kind: 'tarmac',
};

function world(C, off) {
  if (off === 'circuit') {
    return { ground: tyreGround() };
  }
  const probe = { i: -1, s: 0, d: 0 };
  return {
    ground: (x, z, out) => {
      find(C, x, z, probe);
      const o = Math.abs(probe.d) - C.half - 1.2;
      out.grip = o > 0 ? off.grip : 1;
      out.rough = o > 0 ? off.rough : 0;
      out.drag = o > 0 ? off.drag : 0;
      out.kind = o > 0 ? off.kind : 'tarmac';
    },
  };
}

/*
 * SOMEBODY NEW, on four keys. The gas is never let up. They look up the road,
 * see where the car's nose is against where it goes, and hold a key that way
 * until it looks right, a fifth of a second late with everything, 'slow' a
 * third. 'gas' only holds the gas, and 'tap' holds it and presses right for
 * 0.7 s in every three, whatever the road does. None of it knows how to catch a slide, which is the point.
 */
class Novice {
  constructor(C, help, kind = 'keys') {
    this.C = C;
    this.kind = kind;
    this.half = help === 'half';
    this.help = help ? new Help(C) : null;
    this.hold = new Hold();
    this.input = { ...hands(), most: this.help && !this.half ? 0 : MOST };
    this.on = { i: -1, s: 0, d: 0 };
    this.p = {};
    this.st = 0;
    this.t = 0;
    this.asked = [];
    this.lost = false;
    this.stuck = 0;
  }

  drive(dt, car, lead = null) {
    const { C, on, p, input: I } = this;
    car.aids.abs = 1;
    this.t += dt;
    find(C, car.x, car.z, on);
    const see = 9 + car.speed * 0.75;
    at(C, C.closed ? on.s + see : Math.min(C.length - 1, on.s + see), 0, p);
    const dx = p.x - car.x;
    const dz = p.z - car.z;
    const err = Math.atan2(-dx * car.hz + dz * car.hx, dx * car.hx + dz * car.hz);
    let key = 0;
    if (this.kind === 'tap') {
      key = this.t % 3 > 2.3 ? 1 : 0;
    } else if (this.kind !== 'gas') {
      this.asked.push(err > 0.13 ? 1 : (err < -0.13 ? -1 : 0));
      key = this.asked.length > (this.kind === 'slow' ? 0.34 : 0.2) / dt ? this.asked.shift() : 0;
    }
    const ask = {
      throttle: 1, brake: 0, steer: 0, hand: 0,
    };
    /* the key as src/game/drift/drive.js has it: a wheel turned out and back */
    const to = this.help && !this.half ? eased(car, key) : key;
    const rate = to === 0 || to * this.st < 0 ? 9 : 4.6;
    this.st += clamp(to - this.st, -rate * dt, rate * dt);
    ask.steer = this.st;
    if (this.help && !this.half) {
      Object.assign(I, this.help.step(dt, car, ask, lead));
    } else {
      if (this.half) {
        Object.assign(I, this.help.half(dt, car, ask, this.hold, true));
      } else {
        ask.steer = this.hold.step(dt, car, ask, true);
        Object.assign(I, ask);
      }
    }
    this.stuck = car.speed < 1.2 && this.t > 2 ? this.stuck + dt : 0;
    this.lost = this.stuck > 1.6 || car.hx * p.hx + car.hz * p.hz < -0.2 && car.speed < 4;
    return I;
  }
}

function seat(car, p) {
  if (car.world.ground.forget) {
    car.world.ground.forget();
  }
  car.reset(p);
}

/* One car and its bot round a road, or two of them, one behind the other. */
function drive(C, W, off, cars, seconds = Math.max(130, C.runLength / 5)) {
  /* two of them drive by their own numbers, the one ahead being whoever a
   * player is and not a rival who has been told how good to be (chaseOf) */
  const list = cars.map(({
    id, skill, novice, person, level: told = cars.length < 2,
  }, k) => {
    const own = person ? new Person(C, person) : (novice && new Novice(C, novice.help, novice.kind));
    const car = new CarModel(DRIFT_CARS[id], world(C, off));
    car.auto = true;
    seat(car, { ...at(C, C.startS - k * 9, 0, {}) });
    return {
      car, bot: own || new DriftBot(C, told ? planOf(C, skill) : chaseOf(C, skill), 3 + k), contact: bodied(car, W), hit: newHit(), judge: new Judge(C), on: { i: -1, s: 0, d: 0 }, went: 0, last: null, hard: 0, wide: 0, lost: 0,
    };
  });
  const sum = {
    t: 0, gap: 0, n: 0, over: 0,
  };
  const L = {};
  for (let n = 0; sum.t < seconds && list[0].went < C.runLength; n += 1) {
    for (let k = 0; k < list.length; k += 1) {
      const e = list[k];
      if (n % 2 === 0) {
        let lead = null;
        if (k) {
          const q = list[k - 1];
          Object.assign(L, {
            x: q.car.x, z: q.car.z, vx: q.car.vx, vz: q.car.vz, s: q.on.s, d: q.on.d, slip: q.car.slip,
          });
          lead = L;
        }
        e.bot.drive(CAR_STEP * 2, e.car, lead);
      }
      e.car.step(CAR_STEP, e.bot.input);
      if (n % 2 === 0) {
        e.contact.car1(e.car, e.hit);
      }
    }
    if (n % 2 === 0 && list[1]) {
      carToCar(list[0].car, list[1].car, list[0].hit, list[1].hit);
    }
    sum.t += CAR_STEP;
    if (n % 8) {
      continue;
    }
    for (const e of list) {
      find(C, e.car.x, e.car.z, e.on);
      if (e.last !== null) {
        let d = e.on.s - e.last;
        d -= C.closed ? Math.round(d / C.length) * C.length : 0;
        e.went += Math.abs(d) < 5 ? d : 0;
      }
      e.last = e.on.s;
      e.wide = Math.max(e.wide, Math.abs(e.on.d));
      if (e.hit.v > 2.5 && !e.hit.road) {
        e.hard += 1;
      }
      e.judge.step(CAR_STEP * 8, e.car, e.on, e.hit, 9, null, e.went);
      e.judge.events.length = 0;
      e.hit.v = 0;
      e.hit.n = 0;
      e.hit.rub = 0;
      /* on its roof, or leaning on something and going nowhere: the game puts
       * it back on the road after a look at it (./drive.js mind) */
      const T = e.car.tumble;
      e.lies = T.on && e.car.speed < 1.5 ? (e.lies || 0) + CAR_STEP * 8 : 0;
      e.over = T.on ? (e.over || 0) + CAR_STEP * 8 : 0;
      if (e.bot.lost || e.lies > 2.2 || e.over > 9) {
        e.lies = 0;
        e.over = 0;
        e.lost += 1;
        const s = e.on.s;
        /* a rival is sent on its way, and a player stands there (./drive.js) */
        const theirs = e.bot instanceof Person || e.bot instanceof Novice;
        seat(e.car, { ...at(C, theirs ? s : s + 2, 0, {}), speed: theirs ? 0 : 6 });
        e.bot.stuck = 0;
        e.bot.t = 0;
        if (theirs) {
          /* what they saw before is of another place */
          e.bot.now = null;
          e.bot.seen = [];
        }
      }
    }
    if (list[1]) {
      const g = Math.hypot(list[0].car.x - list[1].car.x, list[0].car.z - list[1].car.z);
      sum.gap += g;
      sum.n += 1;
      sum.over += g < 1.4 ? 1 : 0;
    }
  }
  for (const e of list) {
    e.judge.bank();
    e.v = e.judge.verdict(C.laps, e.went / C.runLength);
    e.angle = deg(e.judge.angleT / Math.max(0.1, e.judge.cornerT));
  }
  return { ...sum, list };
}

/*
 * A WHOLE BATTLE of somebody new, on Assisted, against a rival: they lead, then
 * they chase, scored as src/game/drift/drive.js scores it. The reviewer's
 * newcomer had nought for closeness: the help drove as if nobody was there.
 */
function battle(C, W, off, id, skill) {
  const sum = [0, 0];
  let gaps = 0;
  let looks = 0;
  for (const leading of [true, false]) {
    const make = (car1, back) => {
      const car = new CarModel(DRIFT_CARS[car1], world(C, off));
      seat(car, { ...at(C, C.startS - back, 0, {}) });
      return {
        car, contact: bodied(car, W), hit: newHit(), judge: new Judge(C), on: { i: -1, s: 0, d: 0 }, went: -back, last: null, said: {},
      };
    };
    const me = make(id, leading ? 0 : 9);
    const them = make(CARS[(CARS.indexOf(id) + 1) % CARS.length], leading ? 9 : 0);
    me.bot = new Novice(C, true);
    them.bot = new DriftBot(C, leading ? chaseOf(C, skill) : planOf(C, skill), 3 + skill);
    me.bot.help.chase(leading ? null : them.bot.plan);
    const told = (e) => Object.assign(e.said, {
      x: e.car.x, z: e.car.z, vx: e.car.vx, vz: e.car.vz, s: e.on.s, d: e.on.d, slip: e.car.slip,
    });
    for (let n = 0; n < 480 * 110 && me.went < C.runLength; n += 1) {
      const apart = Math.max(0, Math.hypot(them.car.x - me.car.x, them.car.z - me.car.z) - 3.1);
      if (n % 2 === 0) {
        told(me);
        told(them);
        if (!leading) {
          them.bot.waitFor(apart, skill);
        }
        me.bot.drive(CAR_STEP * 2, me.car, leading ? null : them.said);
        them.bot.drive(CAR_STEP * 2, them.car, leading ? me.said : null);
      }
      for (const e of [me, them]) {
        e.car.step(CAR_STEP, e.bot.input);
        if (n % 2 === 0) {
          e.contact.car1(e.car, e.hit);
        }
      }
      if (n % 2 === 0) {
        carToCar(me.car, them.car, me.hit, them.hit);
      }
      if (n % 8) {
        continue;
      }
      if (!leading) {
        gaps += apart;
        looks += 1;
      }
      for (const e of [me, them]) {
        find(C, e.car.x, e.car.z, e.on);
        if (e.last !== null) {
          let d = e.on.s - e.last;
          d -= C.closed ? Math.round(d / C.length) * C.length : 0;
          e.went += Math.abs(d) < 5 ? d : 0;
        }
        e.last = e.on.s;
        const other = e === me ? them : me;
        const chasing = (e === me) !== leading;
        const passed = (e.car.x - other.car.x) * e.on.hx + (e.car.z - other.car.z) * e.on.hz > 1.2;
        e.judge.step(CAR_STEP * 8, e.car, e.on, e.hit, 9, chasing ? { slip: other.car.slip, gap: apart, passed } : null, e.went);
        e.judge.events.length = 0;
        e.hit.v = 0;
        e.hit.n = 0;
        e.hit.rub = 0;
        if (e.bot.lost) {
          seat(e.car, { ...at(C, e.on.s + 2, 0, {}), speed: 6 });
          e.bot.stuck = 0;
          e.bot.t = 0;
          e.judge.lose('back');
        }
      }
    }
    [me, them].forEach((e, k) => {
      e.judge.bank();
      const share = Math.min(1, (e.went + 25) / C.runLength);
      sum[k] += ((e === me) === leading ? e.judge.verdict(C.laps, share) : e.judge.chaseVerdict(C.laps, share)).total;
    });
  }
  return [...sum, gaps / looks];
}

/*
 * EVERY PRETEND PERSON on this road, on every amount of help: the mean mark of
 * the three cars, and what went wrong beside it.
 */
const HANDS = [['keys', true], ['keys', 'half'], ['keys', false], ['pad', true], ['pad', 'half'], ['pad', false], ['mouse', true], ['mouse', 'half'], ['mouse', false], ['wheel', true], ['wheel', 'half'], ['wheel', false]];
const table = {};
function people(C, W, off) {
  for (const who of ['new', 'improver', 'good']) {
    const row = [];
    for (const [kind, help] of HANDS) {
      const q = {
        mark: 0, knocks: 0, spins: 0, back: 0, done: 0, n: 0, t: 0,
      };
      for (const id of CARS) {
        for (const seed of [1, 2]) {
          const R = drive(C, W, off, [{ id, skill: 0, person: { who, kind, help, seed } }], (C.runLength / 9) + 15);
          const [e] = R.list;
          q.mark += e.v.total;
          q.knocks += e.hard;
          q.spins += e.judge.spins;
          q.back += e.lost;
          q.done += e.went >= C.runLength ? 1 : 0;
          q.t += R.t;
          q.n += 1;
        }
      }
      const key = `${who} ${kind} ${help}`;
      const T = table[key] || (table[key] = []);
      T.push({ name: C.name || C.id, ...q });
      row.push(`${(q.mark / q.n).toFixed(0).padStart(3)} ${(q.knocks / q.n).toFixed(1)}k ${(q.spins / q.n).toFixed(1)}s ${(q.back / q.n).toFixed(1)}b${q.done < q.n ? '!' : ' '}`);
    }
    console.log(`  ${who.padEnd(9)}${row.join(' | ')}`);
  }
}
function peopleSay() {
  console.log(`mean over ${Object.values(table)[0].length} roads: mark, hard knocks, spins, put back, finished`);
  for (const [key, T] of Object.entries(table)) {
    const sum = (f) => T.reduce((a, q) => a + f(q) / q.n, 0) / T.length;
    console.log(`  ${key.padEnd(22)}${sum((q) => q.mark).toFixed(1).padStart(5)}  ${sum((q) => q.knocks).toFixed(2)}  ${sum((q) => q.spins).toFixed(2)}  ${sum((q) => q.back).toFixed(2)}  ${(100 * sum((q) => q.done)).toFixed(0)}%`);
  }
}

/*
 * THE FIRST THING ANYBODY DOES: the stick held over for three seconds and a tap
 * of the lever, on Assisted, both ways and wherever they happen to be. It was a
 * kick of eleven degrees in the middle and one place in nine was a slide; the
 * owner's own computer found it, for every robot here goes by the bends. It is
 * a big slide, and the help brings it home: straight again, off nothing.
 */
function flung(C, W, off) {
  const N = 12;
  let big = 0;
  const peaks = [];
  const bad = [];
  /* `dir` nought is the gas held and nothing else: what the road does to a car
   * that is put down in the middle of a hairpin is not the lever's doing */
  const go = (k, dir) => {
    const car = new CarModel(DRIFT_CARS[CARS[k % CARS.length]], world(C, off));
    car.auto = true;
    car.aids.abs = 1;
    seat(car, { ...at(C, C.closed ? (C.length * k) / N : 20 + ((C.length - 160) * k) / N, 0, {}), speed: 12 });
    const help = new Help(C);
    const contact = bodied(car, W);
    const hit = newHit();
    const I = { ...hands(), most: 0 };
    const ask = {
      throttle: 1, brake: 0, steer: 0, hand: 0,
    };
    let peak = 0;
    let knock = 0;
    let round = 0;
    for (let n = 0; n < 480 * 9; n += 1) {
      const t = n * CAR_STEP;
      if (n % 2 === 0) {
        const key = t >= 3 && t < 6 ? eased(car, dir) : 0;
        const rate = (key ? 4.6 : 9) * CAR_STEP * 2;
        ask.steer += clamp(key - ask.steer, -rate, rate);
        ask.hand = dir && t >= 3 && t < 3.25 ? 1 : 0;
        Object.assign(I, help.step(CAR_STEP * 2, car, ask));
      }
      car.step(CAR_STEP, I);
      if (n % 2 === 0) {
        contact.car1(car, hit);
        knock = hit.road ? knock : Math.max(knock, hit.v);
        hit.v = 0;
        hit.n = 0;
        hit.rub = 0;
      }
      if (t >= 3 && car.speed > 3) {
        const a = Math.abs(car.slip);
        round = Math.max(round, a);
        peak = t < 6.2 ? Math.max(peak, a) : peak;
      }
    }
    return { peak, bad: knock > 6 || round > 1.5 };
  };
  for (let k = 0; k < N; k += 1) {
    const alone = go(k, 0).bad;
    for (const dir of [1, -1]) {
      const g = go(k, dir);
      peaks.push(g.peak);
      big += g.peak > 0.52 ? 1 : 0;
      if (g.bad && !alone) {
        bad.push(`${k} of ${N} round, to the ${dir > 0 ? 'right' : 'left'}`);
      }
    }
  }
  peaks.sort((a, b) => a - b);
  /* a road six metres wide has not the room for one between its hairpins */
  check('a whole stick and a tap of the lever is a big slide nearly anywhere, with all of the help', big >= N * 2 * (C.half < 3.5 ? 0.4 : 0.6), `${big} of ${N * 2} came round thirty degrees, ${deg(peaks[N]).toFixed(0)} in the middle`);
  check('and the help brings it home', bad.length <= 3, bad.length ? `into something hard or round: ${bad.join(', ')}` : 'every one of them');
}

/*
 * THROWN AT IT. A car put down all round the road at any speed, any way
 * round, and left to hit what is there: nothing may be got through, nothing
 * may come out faster than it went in, and where it stops it lies still.
 * (Some of these hills are long, and it may be on its way down one yet.)
 */
function thrown(C, W, off) {
  /* what it has in it, going, turning and high, in shares of 30 m/s of it */
  const going = (c) => {
    const s = c.spec;
    const T = c.tumble.on ? c.tumble : null;
    const own = (i) => T.w[0] * T.r[i] + T.w[1] * T.r[i + 1] + T.w[2] * T.r[i + 2];
    const [a, b, d] = T ? [own(0), own(3), own(6)] : [c.vRoll, c.yawRate, c.vPitch];
    return (s.mass * (c.vx ** 2 + c.vz ** 2 + c.vHeave ** 2) + s.inertiaR * a * a + s.inertia * b * b + s.inertiaP * d * d + 2 * s.mass * 9.81 * (T ? T.c[1] : c.y)) / (s.mass * 900);
  };
  let seed = 11;
  const R = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const I = {
    ...hands(), clutch: 1,
  };
  const N = 90;
  let hits = 0;
  let over = 0;
  let lie = 0;
  let through = '';
  let bad = '';
  let most = 0;
  for (let k = 0; k < N; k += 1) {
    const car = new CarModel(DRIFT_CARS[CARS[k % CARS.length]], world(C, off));
    const contact = bodied(car, W);
    const hit = newHit();
    const p = at(C, (C.length * k) / N, (R() - 0.5) * C.half, {});
    const a = Math.atan2(p.hz, p.hx) + (R() - 0.5) * 6;
    seat(car, { ...p, hx: Math.cos(a), hz: Math.sin(a) });
    const v = 14 + R() * 30;
    const b = Math.atan2(p.hz, p.hx) + (R() - 0.5) * 2.4;
    car.vx = Math.cos(b) * v;
    car.vz = Math.sin(b) * v;
    car.yawRate = (R() - 0.5) * 5;
    const mid = () => (car.tumble.on ? [car.tumble.c[0], car.tumble.c[2], car.tumble.c[1]] : [car.x, car.z, car.y + 0.46]);
    let was = mid();
    let went = false;
    let quiet = 0;
    let from = was;
    let struck = false;
    for (let n = 0; n < 480 * 12; n += 1) {
      const had = going(car);
      car.step(CAR_STEP, I);
      if (n % 2 === 0) {
        hit.v = 0;
        contact.car1(car, hit);
        struck = struck || hit.v > 1;
      }
      most = Math.max(most, going(car) - had);
      went = went || Math.abs(car.roll) > 1.2;
      if (n % 24 === 0) {
        const [x, z] = was;
        const now = mid();
        /* not at rest, and not going anywhere either */
        if (!car.tumble.on || car.tumble.down || Math.hypot(now[0] - from[0], now[1] - from[1]) > 0.4) {
          quiet = 0;
          from = now;
        }
        quiet += 0.05;
        if (quiet > 3 && car.tumble.on) {
          bad = bad || `throw ${k} shakes where it lies`;
        }
        W.each(car.x, car.z, (i) => {
          const D = W.d;
          const q = i * 6;
          const side = (px, pz) => (px - D[q]) * (D[q + 3] - D[q + 1]) - (pz - D[q + 1]) * (D[q + 2] - D[q]);
          const cut = (px, pz) => (px - x) * (now[1] - z) - (pz - z) * (now[0] - x);
          if (side(x, z) * side(now[0], now[1]) < 0 && cut(D[q], D[q + 1]) * cut(D[q + 2], D[q + 3]) < 0 && !(car.tumble.on && now[2] > W.top(i) - 0.1)) {
            through = through || `throw ${k}, at ${car.x.toFixed(0)}, ${car.z.toFixed(0)}, a wall ${(W.top(i) - car.y).toFixed(1)} m high`;
          }
        });
        was = now;
      }
      if (!Number.isFinite(car.x + car.z + car.y + car.roll)) {
        bad = `throw ${k} is not a number`;
        break;
      }
    }
    hits += struck ? 1 : 0;
    over += went ? 1 : 0;
    lie += car.tumble.on ? 1 : 0;
  }
  check('thrown at everything beside it, a car gets through none of it, and lies still where it stops', !through && !bad && most < 0.05, `${hits} of ${N} hit something, ${over} went over, ${lie} ended that way${through ? `, through: ${through}` : ''}${bad ? `, ${bad}` : ''}, at most ${(most * 100).toFixed(1)}% gained in a step`);
}

function novices(C, W, off) {
  for (const id of CARS) {
    const say = (R) => `${R.t.toFixed(0)} s, ${R.list[0].v.total} points (${R.list[0].v.line} ${R.list[0].v.angle} ${R.list[0].v.style}), spins ${R.list[0].judge.spins}, hard knocks ${R.list[0].hard}, put back ${R.list[0].lost}, widest ${R.list[0].wide.toFixed(1)} m`;
    const go = (help, kind) => drive(C, W, off, [{ id, skill: 0, novice: { help, kind } }]);
    if (NOVICE) {
      console.log(`        ${id} on their own: ${say(go(false, 'keys'))}`);
      console.log(`        ${id} halfway: ${say(go('half', 'keys'))}`);
      for (const kind of ['gas', 'tap', 'slow']) {
        console.log(`        ${id} ${kind}: ${say(go(true, kind))}`);
      }
    }
    const R = go(true, 'keys');
    const e = R.list[0];
    check(`somebody new in ${id}, helped, drifts it to the line`, e.went >= C.runLength && e.judge.spins === 0 && e.hard <= 1 && e.lost <= 1 && e.v.total >= 20, say(R));
    /* and whoever steers into every bend, early and late, as they are told to:
     * by a real wheel too, on which Assisted once did nothing at all */
    for (const [kind, who] of [['keys', 'improver'], ['pad', 'improver'], ['wheel', 'improver'], ['wheel', 'new']]) {
      const T = drive(C, W, off, [{ id, skill: 0, person: { who, kind, help: true, seed: 2 } }], C.runLength / 9 + 15);
      const [q] = T.list;
      check(`helped, ${who === 'new' ? 'somebody new' : 'who asks for every bend'} in ${id} on ${kind === 'keys' ? kind : `a ${kind}`} meets no wall`, q.went >= C.runLength && q.judge.spins === 0 && q.hard === 0 && q.lost === 0, say(T));
    }
    /* On Halfway a real wheel was all the hands', and spun at bend after bend.
     * On a stretch: two minutes of a whole lap have a wall in them for a
     * learner still, once in a minute or so, where it was a spin as well. */
    if (C.runLength < 1200) {
      const H = drive(C, W, off, [{ id, skill: 0, person: { who: 'improver', kind: 'wheel', help: 'half', seed: 2 } }], C.runLength / 9 + 15);
      const [h] = H.list;
      check(`helped halfway, a learner in ${id} on a wheel holds the slides`, h.went >= C.runLength && h.judge.spins === 0 && h.hard === 0 && h.v.total >= 20, say(H));
    }
  }
}

/*
 * EACH RIVAL BEATS THE LAST, by CLEAR marks over the three cars, on every road
 * there is: the owner's reviewer had the Rookie beating the Legend on six.
 */
function levels(sums) {
  const M = sums.map((q) => q / CARS.length);
  check('each rival is a clear step over the last', M[1] >= M[0] + CLEAR && M[2] >= M[1] + CLEAR, M.map((q) => q.toFixed(1)).join(', '));
}

/* What the three should drive by on a road their own numbers do not part them
 * on: the Legend the best clean way round there is, and the others the ones
 * nearest to nine under and nine under that. */
function level(C, W, off) {
  const key = levelKey(C);
  if (LEVELS[key] && LEVELLING !== '--levels=all') {
    return;
  }
  const was = LEVELS[key];
  const go = (T, skill) => {
    LEVELS[key] = [T, T, T];
    let s = 0;
    let least = 99;
    for (const id of CARS) {
      const R = drive(C, W, off, [{ id, skill }]);
      const [e] = R.list;
      if (e.lost || e.hard || e.judge.spins || e.went < C.runLength) {
        return null;
      }
      s += e.v.total / CARS.length;
      least = Math.min(least, e.v.total);
    }
    return { T, s, least };
  };
  /* --fine: a closer look, for a road the short lists do not part them on */
  const fine = process.argv.includes('--fine');
  const grid = (as, ps, ls) => (fine ? as.flatMap((a) => ps.flatMap((q) => ls.map((l) => [a, q, l]))) : []);
  const all = (skill, list) => list.map((T) => go(T, skill)).filter((q) => q && q.least >= 34);
  const [top] = all(2, [[0.84, 1.01, 1], [0.84, 0.94, 1], [0.78, 1.01, 1], [0.78, 0.96, 1], [0.84, 0.98, 0.8], [0.9, 0.98, 1], [0.8, 1.2, 0.8], [0.84, 1.1, 0.9], [0.9, 1.13, 0.7], [0.7, 1.16, 1.3], [0.78, 1.08, 1], ...grid([0.76, 0.82, 0.88, 0.94], [1, 1.06, 1.14], [0.7, 0.9, 1.1])]).sort((a, b) => b.s - a.s);
  const mids = top ? all(1, [[0.7, 0.98, 0.8], [0.66, 0.98, 0.6], [0.62, 0.98, 0.8], [0.6, 0.96, 0.5], [0.66, 0.9, 0.7], [0.6, 0.88, 0.6], [0.56, 0.94, 0.5], [0.54, 0.86, 0.4], [0.56, 1.05, 0.8], [0.6, 1.07, 0.2], ...grid([0.58, 0.64, 0.7, 0.76], [0.92, 0.98, 1.04], [0.4, 0.6, 0.8])]) : [];
  const lows = mids.length ? all(0, [[0.54, 0.95, 0.6], [0.5, 0.95, 0.4], [0.54, 0.88, 0.3], [0.48, 0.9, 0.2], [0.46, 0.82, 0.5], [0.42, 0.88, 0.1], [0.5, 0.8, 0.1], [0.58, 0.9, 0.3], [0.47, 1.05, 0.5], [0.42, 0.98, 0.3], ...grid([0.46, 0.5, 0.54], [0.9, 0.95, 1], [0.35, 0.5, 0.65])]) : [];
  /* the two that leave each other and the Legend the most room, up to nine */
  let mid = null;
  let low = null;
  let best = -Infinity;
  for (const m of mids) {
    for (const l of lows) {
      const up = top.s - m.s;
      const down = m.s - l.s;
      const v = Math.min(up, down, 8.5) * 10 - Math.abs(up - 9) - Math.abs(down - 9) + Math.min(l.least, 42) * 0.5;
      if (v > best) {
        best = v;
        mid = m;
        low = l;
      }
    }
  }
  LEVELS[key] = was;
  console.log(low ? `  '${key}': [${[low, mid, top].map((q) => `[${q.T.join(', ')}]`).join(', ')}],   ${[low, mid, top].map((q) => q.s.toFixed(1)).join(', ')}` : `  ${key}: nothing found`);
}

/*
 * SOMETHING TO LEARN. Somebody good and somebody new, on each amount of help,
 * in one car on every road, by the pretend people of ./lib/drift-hands.js: a
 * run on Halfway is a run for somebody new too, and, on the eight places that
 * were built to be drifted, there is more to be had by driving it than by
 * having it driven. (A race circuit's own bends are wide and run one into the
 * next, and there the help is nearly as good as anybody.)
 */
const LADDER = [['new', 'keys', 'half'], ['new', 'pad', 'half'], ['good', 'keys', true], ['good', 'keys', 'half'], ['good', 'pad', 'half'], ['good', 'pad', false]];
const ladder = LADDER.map(() => []);
/* and the most there is to be had by hand: the last rival's marks, by road */
const tops = [];
function climb(C, W, off, built = false) {
  LADDER.forEach(([who, kind, help], k) => {
    /* The last step, Halfway to Manual, is held to ten marks, and one driver a
     * road cannot say it that finely: Manual is a car that is lost now and
     * then, so its marks go from nought to 85 and the mean of 38 of them is out
     * by two or three. Four drivers a road, in turn in each car, and it stands
     * still: 9.3 (four means of one a road were 10.4, 8.4, 9.6 and 8.8). */
    const all = [];
    for (let sd = 0; sd < (built && k > 3 ? 4 : 1); sd += 1) {
      const n = road + sd * 37;
      const R = drive(C, W, off, [{ id: CARS[n % CARS.length], skill: 0, person: { who, kind, help, seed: n + 1 } }], (C.runLength / 7) + 20);
      all.push({ mark: R.list[0].v.total, hard: R.list[0].hard, done: R.list[0].went >= C.runLength });
    }
    const mean = (f) => Math.round((all.reduce((a, e) => a + f(e), 0) / all.length) * 10) / 10;
    ladder[k].push({ built, mark: mean((e) => e.mark), hard: mean((e) => e.hard), done: all.every((e) => e.done) });
  });
  const said = LADDER.map(([who, kind, help], k) => `${who} ${kind} ${help === true ? 'assisted' : (help || 'manual')} ${ladder[k][ladder[k].length - 1].mark} (${ladder[k][ladder[k].length - 1].hard})`);
  const mine = ladder.slice(0, 2).map((q) => q[q.length - 1]);
  check('somebody new on Halfway gets to the line', mine.every((q) => q.done), said.join(', '));
}

const angles = [0, 0, 0];
let runs = 0;
for (const [name, [doc, parts, grass, id1]] of Object.entries(ALL ? ROADS : {})) {
  if (!mine() || !wanted(name)) {
    continue;
  }
  mute = false;
  console.log(name);
  const d = doc();
  const C = driftCourse(trafficOf(d), { id: id1 || name });
  check('it has a course', Boolean(C) && C.closed && C.corners.length >= 2, C && `${C.length.toFixed(0)} m, ${C.corners.length} bends, ${C.marks.length} marks, ${C.laps} laps`);
  const { placed } = seatDocument(normalize(d).doc);
  const K = new Colliders();
  if (parts) {
    placeSolids(parts(), 0, 0, 0, 0, 'quarter', placed.solids, placed.stats);
  }
  addSolids(K, placed.solids);
  K.build();
  const W = Walls.of(K, C);
  room(C, W);
  seatMarks(C, at);
  let tight = 99;
  for (let i = 0; i < C.n; i += 1) {
    tight = Math.min(tight, C.roomL[i], C.roomR[i]);
  }
  check('nothing solid stands in the road', tight > C.half - 1.4, `the nearest wall is ${tight.toFixed(1)} m from the middle, the road ${C.half.toFixed(1)} m wide each side`);
  check('its marks are on the road', C.marks.length > 0 && C.marks.every((m) => Math.abs(m.d) < C.half + 0.6));
  if (LEVELLING) {
    level(C, W, grass || PAVED);
    continue;
  }
  if (PEOPLE) {
    people(C, W, grass || PAVED);
    continue;
  }
  thrown(C, W, grass || PAVED);
  flung(C, W, grass || PAVED);
  novices(C, W, grass || PAVED);
  climb(C, W, grass || PAVED);
  if (NOVICE) {
    continue;
  }
  const sums = [0, 0, 0];
  for (let skill = 0; skill < 3; skill += 1) {
    for (const id of CARS) {
      const R = drive(C, W, grass || PAVED, [{ id, skill }]);
      const e = R.list[0];
      runs += 1;
      angles[skill] += e.angle;
      sums[skill] += e.v.total;
      check(`${SKILLS[skill].name} in ${id} drifts it to the line`, e.went >= C.runLength && e.lost === 0 && e.hard === 0 && e.v.total >= 34, `${R.t.toFixed(0)} s, ${e.v.total} points (${e.v.line} ${e.v.angle} ${e.v.style}), ${e.angle.toFixed(0)}% of full angle, widest ${e.wide.toFixed(1)} m, put back ${e.lost}, hard knocks ${e.hard}`);
    }
  }
  levels(sums);
  /* tandem: near enough to be one, and not by leaning on the car ahead */
  for (const [lead, chase] of [
    [{ id: 'r32', skill: 1 }, { id: 'e82', skill: 2 }],
    [{ id: 'e82', skill: 1 }, { id: 'r32', skill: 2 }],
    [{ id: 'e82', skill: 2 }, { id: 'e82', skill: 2 }],
    [{ id: 'r32', skill: 1 }, { id: 'r32', skill: 1 }],
  ]) {
    const R = drive(C, W, grass || PAVED, [lead, chase]);
    const q = R.list[1];
    check(`a ${SKILLS[chase.skill].name} in ${chase.id} chases a ${SKILLS[lead.skill].name} in ${lead.id}`, R.list[0].went >= C.runLength && q.went > C.runLength * 0.9 && R.gap / R.n < 16 && R.over === 0 && q.lost === 0 && q.hard <= 1, `${(R.gap / R.n).toFixed(1)} m between their middles, put back ${q.lost}, hard knocks ${q.hard}`);
  }
}
/* ---- the classic circuits, a stretch at a time ---- */
for (const [id, list] of Object.entries(STRETCHES)) {
  const S = CIRCUITS[id];
  if (WHOLE) {
    break;
  }
  const real = S.real ? (await S.real()).default : null;
  pick(id, real);
  for (let w = 0; w < list.length; w += 1) {
    if (!mine()) {
      continue;
    }
    const C = circuitCourse(id, S.name, w);
    if (!wanted(C.name)) {
      continue;
    }
    mute = false;
    console.log(C.name);
    const W = circuitWalls(C);
    room(C, W);
    seatMarks(C, at);
    check('it is a run', C.corners.length >= 1 && C.marks.length >= 1 && C.runLength > 200, `${C.length.toFixed(0)} m, bends ${C.corners.map((c) => `${c.apex.toFixed(0)}:${c.radius.toFixed(0)} m`).join(' ')}, ${C.marks.length} marks`);
    /* said at the first one of half the circuits: the corners are in the order
     * of the lap, and the line is anywhere on it */
    const end = C.marks[C.marks.length - 1];
    const met = (C.closed ? (C.laps - 1) * C.length : 0) + fromStart(C, end.s0 ?? end.s);
    check('"last bend" is said at the last', met - lastBend(C) < 300 && lastBend(C) < C.runLength, `${lastBend(C).toFixed(0)} m into ${C.runLength.toFixed(0)}, its marks from ${met.toFixed(0)}`);
    if (LEVELLING) {
      level(C, W, 'circuit');
      continue;
    }
    if (PEOPLE) {
      people(C, W, 'circuit');
      continue;
    }
    thrown(C, W, 'circuit');
    flung(C, W, 'circuit');
    novices(C, W, 'circuit');
    climb(C, W, 'circuit', id.startsWith('dr'));
    if (NOVICE) {
      continue;
    }
    const sums = [0, 0, 0];
    for (let skill = 0; skill < 3; skill += 1) {
      for (const car of CARS) {
        const R = drive(C, W, 'circuit', [{ id: car, skill }]);
        const e = R.list[0];
        sums[skill] += e.v.total;
        check(`${SKILLS[skill].name} in ${car} drifts it to the line`, e.went >= C.runLength && e.lost === 0 && e.hard === 0 && e.v.total >= 34, `${R.t.toFixed(0)} s, ${e.v.total} points (${e.v.line} ${e.v.angle} ${e.v.style}), ${e.angle.toFixed(0)}% of full angle, widest ${e.wide.toFixed(1)} m, put back ${e.lost}, hard knocks ${e.hard}`);
      }
    }
    if (id.startsWith('dr')) {
      tops.push(sums[2] / CARS.length);
    }
    levels(sums);
    const R = drive(C, W, 'circuit', [{ id: 'r32', skill: 1 }, { id: 'e82', skill: 2 }]);
    const q = R.list[1];
    check('and a pair of them does', R.list[0].went >= C.runLength && q.went > C.runLength * 0.85 && R.gap / R.n < 16 && R.over === 0 && q.lost === 0 && q.hard <= 1, `${(R.gap / R.n).toFixed(1)} m between their middles, put back ${q.lost}, hard knocks ${q.hard}`);
  }
  mute = PART[0] > 0;
  if (mute) {
    continue;
  }
  const L = circuitCourse(id, S.name, -1);
  /* or the whole road, where it is one with two ends and has no lap: it has to
   * be there from the one to the other and it does not close */
  check(`the whole ${real && real.open ? 'road' : 'lap'} of ${S.name}`, L.closed !== Boolean(real && real.open) && L.corners.length > 4, `${L.length.toFixed(0)} m, ${L.corners.length} bends`);
}

if (PEOPLE) {
  peopleSay();
}
if (LEVELLING || PEOPLE) {
  process.exit(0);
}
/* what every part found, together */
if (WHOLE) {
  mute = false;
  check('every part of it came to its end', parts.every(Boolean), parts.map((q, i) => (q ? '' : i)).filter((q) => q !== '').join(', '));
  for (const q of parts.filter(Boolean)) {
    passed += q.passed;
    failed += q.failed;
    runs += q.runs;
    q.ladder.forEach((l, k) => ladder[k].push(...l));
    tops.push(...q.tops);
    q.angles.forEach((a, k) => {
      angles[k] += a;
    });
  }
}
/* (of all of them together, for one road's hairpins are not a fair ask) */
if (ladder[0].some((e) => e.built) && ladder[0].length > 12 && PART.length < 2) {
  const of = (all) => {
    const mean = (f) => ladder.map((q) => q.filter((e) => all || e.built).reduce((a, e, i, l) => a + f(e) / l.length, 0));
    const M = mean((e) => e.mark);
    const K = mean((e) => e.hard);
    return { M, K, say: LADDER.map(([who, kind, help], k) => `${who} ${kind} ${help === true ? 'assisted' : (help || 'manual')} ${M[k].toFixed(1)} (${K[k].toFixed(1)} knocks)`).join(', ') };
  };
  const { M, K, say } = of(true);
  const B = of(false);
  check('somebody new on Halfway has a run worth having', M[0] > 25 && M[1] > 25 && K[0] < 2 && K[1] < 2, say);
  /* WHAT THERE IS TO LEAVE ASSISTED FOR. Until 2026-12-24 this asked that a
   * pretend somebody good, who is late and misjudges like a person, get more
   * on Halfway at once. Then Assisted was mended for people who are new (it let
   * go of them in a bend), and it carries such a driver as well as it carries
   * anybody. The two are kept on lists of their own, so nobody is ranked by it.
   * What has to be true is that Assisted has a top and that driving goes well
   * past it, and that the step down to learn that is a short one. */
  const top = tops.reduce((q, m) => q + m / tops.length, 0);
  check('where it was built for it, the car pays more by hand than Assisted ever gives', top > B.M[2] + 2 * CLEAR, `${top.toFixed(1)} by hand, ${B.M[2].toFixed(1)} the most with help`);
  /* From Assisted it is Halfway that is next, and from there Manual: each is a
   * step, and it is each that has to be short. Asked of Manual against Assisted
   * it was two steps held to the length of one, which a run of a stretch passed
   * and a run of whole laps, with three times the bends to go wrong in, did
   * not (45 against 57, with Halfway at 54 between them). */
  check('and somebody good who leaves Assisted is not far down for it', Math.min(B.M[3], B.M[4]) > B.M[2] - 2 * CLEAR, B.say);
  check('nor who goes on from Halfway to Manual', B.M[5] > B.M[4] - 2 * CLEAR, `${B.M[5].toFixed(1)} after ${B.M[4].toFixed(1)}`);
}
/* (over every road there is: with only a circuit asked for there are none) */
if (ALL && !NOVICE && runs && PART.length < 2) {
  check('the better the bot, the further round it hangs', angles[0] < angles[1] && angles[1] < angles[2], angles.map((a) => (a / (runs / 3)).toFixed(0)).join(', '));
}

/*
 * ROADS NOBODY HAS DRIVEN, a dozen of them laid by dice: the rivals are made a
 * step apart on each while it is looked at (src/game/drift/levels.js), and no
 * piece of that is long enough to be seen in a frame.
 */
if (mine() && wanted('new roads') && ALL) {
  mute = false;
  console.log('new roads');
  for (const n of [1, 4, 8, 9, 14, 15, 22, 32]) {
    const C = newRoad(n);
    const W = new Walls();
    room(C, W);
    seatMarks(C, at);
    const off = { grip: 0.62, rough: 1.6, drag: 1.6, kind: 'grass' };
    const L = new Levels(C, (id) => {
      const car = new CarModel(DRIFT_CARS[id], world(C, off));
      return {
        car, contact: bodied(car, W), hit: newHit(), judge: new Judge(C), on: { i: -1, s: 0, d: 0 }, went: 0,
        seat(s, d) {
          seat(car, at(C, s, d, {}));
          find(C, car.x, car.z, this.on, true);
          this.went = 0;
        },
        place() {
          const was = this.on.s;
          find(C, car.x, car.z, this.on);
          let d = this.on.s - was;
          d -= C.closed ? Math.round(d / C.length) * C.length : 0;
          this.went += Math.abs(d) < 5 ? d : 0;
        },
      };
    });
    let slices = 1;
    while (!L.run(3) && slices < 1e5) {
      slices += 1;
    }
    check(`the three are a step apart on ${C.name}`, L.gaps.length === 2 && Math.min(...L.gaps) >= CLEAR, `${C.length.toFixed(0)} m, ${L.gaps.map((g) => g.toFixed(1)).join(' and ')} apart after ${L.tried} tries, ${slices} frames, ${L.found.length ? JSON.stringify(L.found) : 'as they stand'}`);
  }
}

/* ---- walls and cars ---- */
mute = WHOLE || PART[0] > 0;
if (!mute) {
  console.log('contact');
}
{
  const W = new Walls();
  W.add(20, -30, 20, 30, 0.02);
  for (const a of [0, 0.5, 1.1]) {
    const car = new CarModel(DRIFT_CARS.r32);
    const c = bodied(car, W);
    const hit = newHit();
    car.reset({
      x: 12, z: -6, hx: Math.cos(a), hz: Math.sin(a), speed: 24,
    });
    let most = -9;
    let worst = 0;
    const I = hands();
    I.throttle = 1;
    for (let n = 0; n < 480 * 3 && Math.abs(car.z) < 26; n += 1) {
      car.step(CAR_STEP, I);
      if (n % 2 === 0) {
        c.car1(car, hit);
      }
      most = Math.max(most, car.x);
      worst = Math.max(worst, hit.v);
    }
    check(`a wall met at ${Math.round(deg(a))} degrees stops the car on this side of it`, most < 19.6 && worst > 1 && Number.isFinite(car.x), `its middle reached ${most.toFixed(1)} m of 20`);
  }
  const A = new CarModel(DRIFT_CARS.r32);
  const B = new CarModel(DRIFT_CARS.e82);
  A.reset({
    x: 0, z: 0, hx: 1, hz: 0, speed: 20,
  });
  B.reset({
    x: 5.5, z: 0.4, hx: 1, hz: 0, speed: 8,
  });
  const ha = newHit();
  const hb = newHit();
  const m0 = A.spec.mass * A.vx + B.spec.mass * B.vx;
  let touched = false;
  for (let n = 0; n < 240 && !touched; n += 1) {
    A.x += A.vx * CAR_STEP;
    B.x += B.vx * CAR_STEP;
    touched = carToCar(A, B, ha, hb) || ha.v > 0;
  }
  const m1 = A.spec.mass * A.vx + B.spec.mass * B.vx;
  check('one car into the back of another shoves it on', touched && B.vx > 8 && A.vx < 20 && Math.abs(m1 - m0) < m0 * 0.02, `${A.vx.toFixed(1)} and ${B.vx.toFixed(1)} m/s after, ${(100 * (m1 / m0 - 1)).toFixed(1)}% of the push made up`);
}

/* ---- the judging ---- */
if (!mute) {
  console.log('the judging');
}
{
  const C = seatMarks(driftCourse(trafficOf(driftDocument()), { id: 'drift' }), at);
  const car = new CarModel(DRIFT_CARS.r32);
  const J = new Judge(C);
  const on = { i: -1, s: 0, d: 0 };
  const hit = newHit();
  const put = (slip, v, s, d = 0) => {
    const p = at(C, s, d, {});
    const a = Math.atan2(p.hz, p.hx) + slip;
    car.reset({ x: p.x, z: p.z, hx: Math.cos(a), hz: Math.sin(a) });
    car.vx = p.hx * v;
    car.vz = p.hz * v;
    car.speed = v;
    car.slip = -slip;
    find(C, car.x, car.z, on);
  };
  const run = (slip, from = 0, lead = null) => {
    J.reset();
    for (let s = from; s < C.length; s += 0.3) {
      put(typeof slip === 'function' ? slip(s) : slip, 18, C.startS + s);
      J.step(1 / 60, car, on, hit, 9, lead);
    }
    J.bank();
    return J.verdict(1);
  };
  const straight = run(0);
  const small = run(0.35);
  const deep = run(0.75);
  check('straight down the middle is worth next to nothing', straight.points === 0 && straight.angle === 0 && straight.total < 20, `${straight.total}`);
  check('more angle is worth more', deep.points > small.points * 1.4 && deep.angle > small.angle, `${small.points} and ${deep.points}`);
  /* where the most is to be had is a bend that was driven by, counted from the
   * start, and one that was met is not it */
  const hugged = (keep) => {
    J.reset();
    C.marks.forEach((_, i) => {
      J.paid[i] = 0;
      J.sum[i] = i === keep ? 0.1 : 0.9;
    });
    return J.verdict(1).worst;
  };
  const told = C.marks.map((m, i) => ({ m, w: hugged(i) }));
  const bends = told.map((q) => q.w.bend);
  check('the verdict names the bend with the most left in it', told.every(({ m, w }) => w.kind === m.kind) && Math.min(...bends) === 1 && Math.max(...bends) === C.corners.length && bends.every((b, i) => i === 0 || b >= bends[i - 1]), bends.join(' '));
  J.reset();
  check('and none that was never reached', J.verdict(1).worst === null);
  check('the next grade is as far off as it is said to be', [0, 12.3, 37.9, 54, 79.9, 89.9].every((n) => {
    const up = nextGrade(n);
    return gradeOf(n + up.more) === up.grade && gradeOf(n + up.more - 0.2) === gradeOf(n);
  }) && nextGrade(94) === null);
  /* behind a friend's car in a room: on their door pays into the slide, and
   * the hundred, which is the road's, is what it would be with nobody there */
  const tandem = run(0.75, 0, { slip: -0.75, gap: 2 });
  const apart = run(0.75, 0, { slip: -0.75, gap: 12 });
  check('on a friend\'s door is worth more points and the same score', tandem.points > deep.points * 1.15 && tandem.total === deep.total && tandem.door > 5, `${deep.points} and ${tandem.points}, ${tandem.total}`);
  check('and twelve metres behind them is not on it', apart.points === deep.points && apart.door === 0);
  J.reset();
  for (let s = 0; s < 60; s += 0.3) {
    put(0.7, 18, C.startS + s);
    J.step(1 / 60, car, on, hit, 9, null);
  }
  const pot = J.pot;
  hit.v = 6;
  J.step(1 / 60, car, on, hit, 9, null);
  check('a wall takes what was not banked', pot > 300 && J.pot < 10 && J.points === 0 && J.hits === 1, `${pot.toFixed(0)} lost, ${J.pot} ${J.points} ${J.hits}`);
  J.reset();
  hit.v = 0;
  for (let s = 0; s < 60; s += 0.3) {
    put(s > 30 ? 2.4 : 0.7, 14, C.startS + s);
    J.step(1 / 60, car, on, hit, 9, null);
  }
  check('all the way round is a spin, once', J.spins === 1);

  /* the same car the wrong way round in reverse is a car backing up */
  J.reset();
  for (let s = 0; s < 30; s += 0.1) {
    put(Math.PI, 4, C.startS + s);
    car.gear = -1;
    car.u = -4;
    J.step(1 / 60, car, on, hit, 9, null, s);
  }
  check('backing up is not a spin, and pays nothing', J.spins === 0 && J.points === 0 && J.sum.every((v) => v === 0), `${J.spins} spins`);
  car.gear = 1;
  car.u = 18;

  /* a mark is paid once a lap: turned round in front of three times over, it is
   * worth what it was the first time, and the next lap pays again */
  const m = C.marks.findIndex((q) => q.kind === 'clip');
  const post = find(C, C.marks[m].x, C.marks[m].z, { i: -1, s: 0, d: 0 }).d;
  const pass = (went) => {
    for (let s = -10; s < 10; s += 0.3) {
      put(0.7, 18, C.marks[m].s + s, Math.sign(post) * (Math.abs(post) - 2));
      J.step(1 / 60, car, on, hit, 9, null, went + s);
    }
    return J.sum[m];
  };
  J.reset();
  const once = pass(100);
  const thrice = [pass(100), pass(100)][1];
  const lap2 = pass(100 + C.length);
  check('a mark pays once a lap', once > 0.1 && thrice === once && lap2 > once * 1.5, `${once.toFixed(2)}, ${thrice.toFixed(2)}, and with the next lap ${lap2.toFixed(2)}`);
  J.reset();
  check('and not before the line', pass(-40) === 0);

  /* a run is worth the share of it that was driven */
  J.reset();
  for (let s = 0; s < C.length * 0.3; s += 0.3) {
    put(0.75, 18, C.startS + s);
    J.step(1 / 60, car, on, hit, 9, null, s);
  }
  J.bank();
  const all1 = J.verdict(1, 1);
  const part = J.verdict(1, 0.3);
  check('a third of a run driven well is worth a third of the angle and the style', Math.abs(part.angle - all1.angle * 0.3) < 0.2 && Math.abs(part.style - all1.style * 0.3) < 0.2 && part.total < 40, `${all1.total} and ${part.total}`);
  check('marks are kept in tenths', [all1.total, all1.line, all1.angle, all1.style, part.total].every((v) => Math.abs(v * 10 - Math.round(v * 10)) < 1e-6));

  /* a chaser who has gone by is not close */
  const by = run(0.75, 0, { slip: -0.75, gap: 0.5, passed: true });
  check('past the car ahead is not close to it', by.door === 0 && J.closeT === 0 && J.leadT > 1);
}

/* ---- a battle, for somebody new with the help on ---- */
if (mine() && ALL && !NOVICE && !ROAD) {
  mute = false;
  console.log('a battle on Assisted');
  let won = 0;
  const said = [];
  const D = driftDocument();
  for (const [name, doc, parts, off] of [['drift', D, () => circuitLayout().parts, ROADS.drift[2]], ['ekimae', ekimaeDocument(), null, PAVED], ['dock', dockDocument(), null, PAVED]]) {
    const C = driftCourse(trafficOf(doc), { id: name });
    const { placed } = seatDocument(normalize(doc).doc);
    const K = new Colliders();
    if (parts) {
      placeSolids(parts(), 0, 0, 0, 0, 'quarter', placed.solids, placed.stats);
    }
    addSolids(K, placed.solids);
    K.build();
    const W = Walls.of(K, C);
    room(C, W);
    seatMarks(C, at);
    for (const id of CARS) {
      const [mine, theirs, gap] = battle(C, W, off, id, 0);
      won += mine > theirs ? 1 : 0;
      said.push(`${mine.toFixed(0)} to ${theirs.toFixed(0)}, ${gap.toFixed(1)} m back`);
    }
  }
  check('they beat the Rookie more often than not, and are near enough to chase', won >= 5, `${won} of 9: ${said.join('; ')}`);
}

if (PART.length > 1) {
  console.log(`@@${JSON.stringify({ passed, failed, runs, ladder, tops, angles })}`);
  process.exit(0);
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
