/*
 * tandem-check.js: how the drift game's rivals drive a battle, in numbers.
 *
 * A battle is two cars and what each does about the other, and every other
 * check of these drivers has them alone on a road, or behind one another with
 * nothing asked but that they come home. This one puts a rival behind, and in
 * front of, PRETEND PLAYERS who do what people do: hang it out less or more
 * than a rival would, drive slower, let go in the middle of a bend, brake
 * where nobody brakes, spin. And it measures what somebody in that car would
 * see:
 *
 *   BEHIND YOU   how near it is in the slides, whether its angle is YOURS (how
 *                much of a change in your angle there is in its own), how long
 *                after you it goes over the other way, and whether it hits you
 *   IN FRONT     what it is marked, whether it slows where nothing asks it to,
 *                how often it makes a mistake and whether it catches it
 *
 *   node scripts/tandem-check.js                    the check
 *   node scripts/tandem-check.js --table            the numbers and no verdict
 *   --old           the drivers without their wits (src/game/drift/wits.js)
 *   --road=drkiri   only the roads with that in their name (and no verdict),
 *   --kind=spins, --skill=2, --manner=0 the same of the rest
 *   --only=ahead    nothing but them in front, --only=behind them behind
 *   --seeds=3       how many of each, --from=5 the first of them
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
import { CarModel, CAR_STEP } from '../src/car/carmodel.js';
import { DRIFT_CARS } from '../src/car/specs-drift.js';
import { at, find, room, wrapS } from '../src/game/drift/course.js';
import { bodied, carToCar, newHit } from '../src/game/drift/contact.js';
import {
  DriftBot, SKILLS, chaseOf, levelOf, planOf,
} from '../src/game/drift/bot.js';
import { MANNERS, Wits, mannered } from '../src/game/drift/wits.js';
import { Judge, seatMarks } from '../src/game/drift/judge.js';
import { circuitCourse, circuitWalls } from '../src/game/drift/stretches.js';
import { CIRCUITS } from '../src/maps/gtring/circuits.js';
import { pick } from '../src/maps/gtring/course.js';
import { tyreGround } from '../src/maps/gtring/ground.js';
import { Person } from './lib/drift-hands.js';

const arg = (name, or) => {
  const a = process.argv.find((q) => q.startsWith(`--${name}=`));
  return a ? a.slice(name.length + 3) : or;
};
const OLD = process.argv.includes('--old');
const TABLE = process.argv.includes('--table') || OLD || ['road', 'kind', 'skill', 'manner', 'only'].some((k) => arg(k, ''));
/* the drivers were tuned on the first four and are held to others */
const SEEDS = Number(arg('seeds', 2));
const FROM = Number(arg('from', 5));
const PART = arg('part', '');
const ROADS = ['drhoshi', 'drkiri', 'drbowl', 'drfuta', 'drmomi', 'drtoge', 'drharbor', 'drclay'].filter((r) => r.includes(arg('road', '')));
const CARS = Object.keys(DRIFT_CARS);
/* metres from bumper to bumper that is on the door, as the judge has it, and
 * the longest a battle is watched for, s */
const LONGEST = 100;
const clamp = (x, a, b) => (x < a ? a : (x > b ? b : x));
const deg = (r) => (r * 180) / Math.PI;

/*
 * THE PRETEND PLAYERS. The first are steady, and differ in one thing each;
 * the rest do something nobody told the other car about, every so often by
 * their own dice. `person` are the hands of ./lib/drift-hands.js, which see
 * the road and are late and wrong, as people are.
 */
const PLAYERS = {
  steady: { angle: 0.66, pace: 0.98 },
  shallow: { angle: 0.36, pace: 1 },
  deep: { angle: 0.92, pace: 1.02 },
  slow: { angle: 0.55, pace: 0.7 },
  lifts: { angle: 0.66, pace: 0.98, does: 'lift' },
  straightens: { angle: 0.7, pace: 0.98, does: 'grip' },
  brakes: { angle: 0.66, pace: 0.98, does: 'brake' },
  spins: { angle: 0.7, pace: 1, does: 'spin' },
  helped: { person: { who: 'improver', kind: 'keys', help: true } },
  halfway: { person: { who: 'good', kind: 'pad', help: 'half' } },
};

class Player {
  constructor(C, kind, seed) {
    const P = PLAYERS[kind];
    this.P = P;
    this.dice = (seed * 48271 + 11) >>> 0;
    if (P.person) {
      this.hands = new Person(C, { ...P.person, seed });
    } else {
      this.hands = new DriftBot(C, planOf(C, {
        ...SKILLS[1], angle: P.angle, pace: P.pace, wander: 0.35, gap: 2,
      }), 11 + seed * 7);
    }
    this.next = 4 + 5 * this.roll();
    this.left = 0;
    this.t = 0;
    this.did = 0;
  }

  roll() {
    this.dice = (Math.imul(this.dice, 1664525) + 1013904223) >>> 0;
    return this.dice / 4294967296;
  }

  get input() {
    return this.hands.input;
  }

  get lost() {
    return this.hands.lost;
  }

  drive(dt, car, lead) {
    const { P, hands } = this;
    this.t += dt;
    if (P.person) {
      return hands.drive(dt, car, lead);
    }
    this.next -= dt;
    this.left -= dt;
    const bend = hands.plan.want[hands.on.i < 0 ? 0 : hands.C.wrap(Math.round(hands.on.s / hands.C.ds))] !== 0;
    if (P.does && this.next <= 0 && car.speed > 9 && (P.does === 'brake' ? !bend : bend)) {
      this.next = 6 + 6 * this.roll();
      this.left = { lift: 0.9, grip: 1.1, brake: 0.9, spin: 0.8 }[P.does];
      this.did += 1;
    }
    const on = this.left > 0;
    hands.grip = on && P.does === 'grip';
    const I = hands.drive(dt, car, lead);
    if (on && P.does === 'lift') {
      I.throttle = 0;
      I.brake = 0.15;
    } else if (on && P.does === 'brake') {
      I.throttle = 0;
      I.brake = 0.7;
    } else if (on && P.does === 'spin') {
      I.hand = 1;
      I.throttle = 0.6;
      I.steer = Math.sign(-car.slip || 1);
    }
    return I;
  }
}

/* A rival, as the game makes one (rival() in src/game/drift/drive.js). */
function rivalOf(C, skill, seed, leading, manner) {
  if (OLD) {
    return new DriftBot(C, leading ? planOf(C, skill) : chaseOf(C, skill), seed);
  }
  const bot = new DriftBot(C, planOf(C, mannered(leading ? levelOf(C, skill) : SKILLS[skill], manner)), 3 + skill);
  bot.wits = new Wits(C, skill, manner, seed);
  return bot;
}

/*
 * ONE HALF OF A BATTLE: `kind` of player and a rival, one behind the other,
 * looked at as src/game/drift/drive.js does.
 */
function half(C, W, {
  kind, skill, seed, leads, manner = 0,
}) {
  const make = (id, back, hands) => {
    const car = new CarModel(DRIFT_CARS[id], { ground: tyreGround() });
    car.auto = true;
    if (car.world.ground.forget) {
      car.world.ground.forget();
    }
    car.reset({ ...at(C, wrapS(C, C.startS - back), 0, {}) });
    return {
      car, hands, contact: bodied(car, W), hit: newHit(), judge: new Judge(C), on: { i: -1, s: 0, d: 0 }, went: -back, last: null, lost: 0, said: {}, was: 0,
    };
  };
  const you = make(CARS[seed % CARS.length], leads ? 0 : 9, new Player(C, kind, seed));
  const them = make(CARS[(seed + 1) % CARS.length], leads ? 9 : 0, rivalOf(C, skill, 3 + skill + seed * 5, !leads, manner));
  const [a, b] = leads ? [you, them] : [them, you];
  if (!leads && you.hands.hands.help) {
    you.hands.hands.help.chase(them.hands.plan);
  }
  const M = {
    t: 0, near: 0, slides: 0, gap: 0, pairs: [], swaps: [], taps: 0, bangs: 0, dips: 0, dipT: 0, over: 0, cpu: 0, steps: 0, best: 99, passed: 0, door: 0, off: 0, offT: 0, flicks: 0, saws: 0, turned: 0, wasSteer: 0, wasTurn: 0, gaps: [], hung: [], kicks: [], kickT: 0, far: 0, led: 0,
  };
  const tell = (e) => {
    const { car, on, said } = e;
    said.x = car.x;
    said.z = car.z;
    said.vx = car.vx;
    said.vz = car.vz;
    said.s = on.s;
    said.d = on.d;
    said.slip = car.slip;
    said.went = e.went;
  };
  let apart = 6;
  /* who went over which way last, and when */
  const side = [0, 0];
  const sideT = [0, 0];
  let quiet = 0;
  for (let n = 0; M.t < LONGEST && you.went < C.runLength && them.went < C.runLength + 30; n += 1) {
    if (n % 2 === 0) {
      tell(a);
      tell(b);
      if (!leads) {
        them.hands.waitFor(you.went > them.went ? 0 : apart, skill);
      }
      you.hands.drive(CAR_STEP * 2, you.car, leads ? null : them.said);
      const t0 = performance.now();
      them.hands.drive(CAR_STEP * 2, them.car, leads ? you.said : null, leads ? null : you.said);
      M.cpu += performance.now() - t0;
      M.steps += 1;
    }
    for (const e of [you, them]) {
      e.car.step(CAR_STEP, e.hands.input);
      if (n % 2 === 0) {
        e.contact.car1(e.car, e.hit);
      }
    }
    if (n % 2 === 0) {
      const was = you.hit.v;
      you.hit.v = 0;
      if (carToCar(you.car, them.car, you.hit, them.hit)) {
        if (quiet <= 0 && you.hit.v > 0.4 && M.t - (you.put || 0) > 1.5) {
          M.taps += 1;
          M.bangs += you.hit.v > 2.6 ? 1 : 0;
        }
        if (you.hit.v > 0.4) {
          quiet = 0.8;
        }
      }
      you.hit.v = Math.max(was, you.hit.v);
      quiet -= CAR_STEP * 2;
    }
    M.t += CAR_STEP;
    if (n % 8) {
      continue;
    }
    const dt = CAR_STEP * 8;
    apart = Math.max(0, Math.hypot(them.car.x - you.car.x, them.car.z - you.car.z) - 3.1);
    for (const e of [you, them]) {
      find(C, e.car.x, e.car.z, e.on);
      if (e.last !== null) {
        let d = e.on.s - e.last;
        d -= C.closed ? Math.round(d / C.length) * C.length : 0;
        e.went += Math.abs(d) < 5 ? d : 0;
      }
      e.last = e.on.s;
    }
    const passed = (b.car.x - a.car.x) * b.on.hx + (b.car.z - a.car.z) * b.on.hz > 1.2 && apart < 12;
    M.passed += passed ? dt : 0;
    for (const e of [a, b]) {
      e.judge.step(dt, e.car, e.on, e.hit, 9, e === b ? { slip: a.car.slip, gap: apart, passed } : null, e.went);
      e.judge.events.length = 0;
      e.hit.v = 0;
      e.hit.n = 0;
      e.hit.rub = 0;
      const T = e.car.tumble;
      e.lies = T.on && e.car.speed < 1.5 ? (e.lies || 0) + dt : 0;
      if (e.hands.lost || e.lies > 2.2) {
        e.lies = 0;
        e.lost += 1;
        e.car.reset({ ...at(C, wrapS(C, e.on.s + 2), 0, {}), speed: 6 });
        e.put = M.t;
        const h = e.hands.hands || e.hands;
        h.stuck = 0;
        h.t = 0;
        if (h.now) {
          h.now = null;
          h.seen = [];
        }
      }
    }
    /* what somebody watching would see */
    const sa = a.car.slip;
    const sb = b.car.slip;
    const good = a.went > 40 && a.car.speed > 7;
    if (good && Math.abs(sa) > 0.2) {
      M.slides += dt;
      M.gap += apart * dt;
      M.door += apart < 3.9 ? dt : 0;
      M.near += apart < 9 ? dt : 0;
      if (apart < 14 && n % 96 === 0 && Math.abs(sa) < 1.05) {
        M.pairs.push([-sa, -sb]);
      }
    }
    /* (not what they do down a straight for the fun of it) */
    for (const [k, e] of them.hands.wits && them.hands.wits.swing ? [] : [[0, a], [1, b]]) {
      const s = e.car.slip;
      const q = s > 0.2 ? 1 : (s < -0.2 ? -1 : 0);
      if (q && q !== side[k]) {
        side[k] = q;
        sideT[k] = M.t;
        const o = 1 - k;
        if (side[o] === q && apart < 14 && Math.abs(sideT[1] - sideT[0]) < 3) {
          M.swaps.push(sideT[1] - sideT[0]);
        }
      }
    }
    /* THE ONE IN FRONT losing speed where its own plan asks for none of it */
    if (!leads && good) {
      const h = them.hands;
      const i = C.wrap(Math.round(them.on.s / C.ds));
      let asks = 0;
      for (let q = 0; q < 12; q += 1) {
        asks = Math.min(asks, h.plan.gain[C.wrap(i + q)]);
      }
      const acc = (them.car.speed - them.was) / dt;
      const over = them.car.speed - h.plan.speed[i];
      /* and how it looks from behind: how far apart they are, how far it hangs
       * out, the wheel sawn at in a slide, a wheel off the edge of the road,
       * and thrown the other way before a bend */
      const st = them.hands.input.steer;
      if (n % 96 === 0) {
        M.gaps.push(you.went > them.went ? 0 : apart);
        M.led += you.went > them.went + 3 ? 1 : 0;
        if (Math.abs(sa) > 0.2) {
          M.hung.push(Math.abs(sa));
        }
      }
      if (Math.abs(sa) > 0.2) {
        const way = Math.sign(st - M.wasSteer);
        M.turned = way === M.wasTurn ? M.turned + Math.abs(st - M.wasSteer) : Math.abs(st - M.wasSteer);
        if (M.turned > 0.08 && M.said !== way) {
          M.saws += 1;
          M.said = way;
        }
        M.wasTurn = way;
      }
      M.wasSteer = st;
      const W = them.hands.wits;
      if (W && W.flickT > 0 && !M.kickT) {
        M.kicks.push(0);
        M.kickT = 0.7;
      }
      if (M.kickT) {
        /* how far its nose goes the other way, against the road */
        const nose = -W.flick * -Math.asin(clamp(them.on.hx * them.car.hz - them.on.hz * them.car.hx, -1, 1));
        M.kicks[M.kicks.length - 1] = Math.max(M.kicks[M.kicks.length - 1], nose);
        M.kickT = Math.max(0, M.kickT - dt);
      }
      const out = Math.abs(them.on.d) > C.half - 0.75;
      M.off += out && !M.offT ? 1 : 0;
      M.offT = out ? 0.6 : Math.max(0, M.offT - dt);
      M.dipT = acc < -5 && asks > -1 && over < 1 && apart < 9 ? M.dipT + dt : 0;
      if (M.dipT > 0.12 && M.dipT - dt <= 0.12) {
        M.dips += 1;
      }
    }
    them.was = them.car.speed;
  }
  for (const e of [a, b]) {
    e.judge.bank();
  }
  const share = (e) => clamp(e.went / C.runLength, 0, 1);
  const L = a.judge.verdict(C.laps, share(a));
  const B = b.judge.chaseVerdict(C.laps, share(b));
  return {
    ...M, lead: L, chase: B, lost: them.lost, youLost: you.lost, spins: them.judge.spins, hits: them.judge.hits, wits: them.hands.wits || null,
  };
}

/* the slope of y on x, and how much of y it is */
function slope(pairs) {
  const n = pairs.length;
  if (n < 9) {
    return [0, 0];
  }
  let mx = 0;
  let my = 0;
  for (const [x, y] of pairs) {
    mx += Math.abs(x) / n;
    my += (Math.sign(x) * y) / n;
  }
  let xy = 0;
  let xx = 0;
  let yy = 0;
  for (const [x, y] of pairs) {
    const u = Math.abs(x) - mx;
    const v = Math.sign(x) * y - my;
    xy += u * v;
    xx += u * u;
    yy += v * v;
  }
  return [xy / Math.max(1e-9, xx), xy / Math.sqrt(Math.max(1e-9, xx * yy))];
}
const middle = (l) => (l.length ? [...l].sort((x, y) => x - y)[Math.floor(l.length / 2)] : NaN);

async function road(id) {
  const S = CIRCUITS[id];
  pick(id, S.real ? (await S.real()).default : null);
  /* the judged lap, which is what a battle is on and what LEVELS is found on */
  const C = circuitCourse(id, S.name, 0);
  const W = circuitWalls(C);
  room(C, W);
  seatMarks(C, at);
  const out = [];
  for (let skill = 0; skill < 3; skill += 1) {
    if (arg('skill', '') && Number(arg('skill', '')) !== skill) {
      continue;
    }
    for (const kind of Object.keys(PLAYERS).filter((k) => k.includes(arg('kind', '')))) {
      for (let q = 0; q < SEEDS; q += 1) {
        const seed = FROM + q;
        /* all four manners at every level, over the ten players and the roads */
        const manner = Number(arg('manner', (seed * 5 + skill + Object.keys(PLAYERS).indexOf(kind) + ROADS.indexOf(id)) % 4));
        for (const leads of { ahead: [false], behind: [true] }[arg('only', '')] || [true, false]) {
          const R = half(C, W, {
            kind, skill, seed, leads, manner,
          });
          out.push({
            road: id, kind, skill, seed, manner, leads, t: R.t, slides: R.slides, gap: R.gap, door: R.door, near: R.near, pairs: R.pairs, swaps: R.swaps, taps: R.taps, bangs: R.bangs, dips: R.dips, lead: R.lead.total, chase: R.chase.total, close: R.chase.close, copy: R.chase.copy, lost: R.lost, youLost: R.youLost, spins: R.spins, gaps: R.gaps, led: R.led, hung: R.hung, kicks: R.kicks, saws: R.saws, off: R.off, flicks: R.wits ? R.wits.flicks || 0 : 0, sways: R.wits ? R.wits.sways || 0 : 0, passed: R.passed, cpu: R.cpu, steps: R.steps, slips: R.wits ? R.wits.slips : 0, caught: R.wits ? R.wits.caught : 0,
          });
        }
      }
    }
  }
  return out;
}

if (PART) {
  const said = `@@${JSON.stringify(await road(PART), (k, v) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v))}\n`;
  await new Promise((done) => {
    process.stdout.write(said, done);
  });
  process.exit(0);
}

const all = [];
let next = 0;
await Promise.all(Array.from({ length: Math.min(ROADS.length, availableParallelism()) }, async () => {
  while (next < ROADS.length) {
    const id = ROADS[next];
    next += 1;
    await new Promise((done) => {
      const said = [];
      const child = spawn(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2), `--part=${id}`]);
      child.stdout.on('data', (d) => said.push(d));
      child.stderr.on('data', (d) => process.stderr.write(d));
      child.on('close', () => {
        const line = Buffer.concat(said).toString().split('\n').find((l) => l.startsWith('@@'));
        if (line) {
          all.push(...JSON.parse(line.slice(2)));
        } else {
          console.log(`  FAIL  ${id} did not come to its end`);
          process.exitCode = 1;
        }
        done();
      });
    });
  }
}));

const total = (l, k) => l.reduce((a, q) => a + q[k], 0);
const f = (x, n = 1) => (Number.isFinite(x) ? x.toFixed(n) : '-').padStart(6);
function behind(l) {
  const pairs = l.flatMap((q) => q.pairs);
  const swaps = l.flatMap((q) => q.swaps);
  const [k, r] = slope(pairs);
  const off = pairs.reduce((a, [x, y]) => a + Math.abs(x - y), 0) / Math.max(1, pairs.length);
  const s = total(l, 'slides');
  const min = total(l, 't') / 60;
  return {
    gap: total(l, 'gap') / s, door: (100 * total(l, 'door')) / s, k, r, off: deg(off), swap: middle(swaps.map(Math.abs)), late: middle(swaps), taps: total(l, 'taps') / min, bangs: total(l, 'bangs') / min, close: total(l, 'close') / l.length, copy: total(l, 'copy') / l.length, mark: total(l, 'chase') / l.length, lost: total(l, 'lost') / min, spins: total(l, 'spins') / min, passed: (100 * total(l, 'passed')) / total(l, 't'),
  };
}
const part = (l, q) => (l.length ? [...l].sort((x, y) => x - y)[Math.min(l.length - 1, Math.floor(l.length * q))] : 0);
function ahead(l) {
  const min = total(l, 't') / 60;
  return {
    mark: total(l, 'lead') / l.length, dips: total(l, 'dips') / min, taps: total(l, 'taps') / min, bangs: total(l, 'bangs') / min, lost: total(l, 'lost') / min, spins: total(l, 'spins') / min, gap: total(l, 'gap') / total(l, 'slides'), door: (100 * total(l, 'door')) / total(l, 'slides'), slips: total(l, 'slips') / min, caught: (100 * total(l, 'caught')) / Math.max(1, total(l, 'slips')),
    led: (100 * total(l, 'led')) / Math.max(1, l.flatMap((q) => q.gaps).length), near: part(l.flatMap((q) => q.gaps), 0.1), far: part(l.flatMap((q) => q.gaps), 0.9), moves: total(l.map((q) => ({ m: part(q.gaps, 0.9) - part(q.gaps, 0.1) })), 'm') / l.length, hung: deg(part(l.flatMap((q) => q.hung), 0.5)), most: deg(part(l.flatMap((q) => q.hung), 0.9)), saws: total(l, 'saws') / total(l, 'slides'), off: total(l, 'off') / min, flicks: total(l, 'flicks') / min, sways: total(l, 'sways') / min, kick: deg(part(l.flatMap((q) => q.kicks), 0.5)),
  };
}
const row = (name, o) => console.log(`${name.padEnd(24)}${Object.values(o).map((v) => f(v, 2)).join(' ')}`);
const heads = (o) => console.log(`${''.padEnd(24)}${Object.keys(o).map((k) => k.padStart(6)).join(' ')}`);
const B = all.filter((q) => q.leads);
const A = all.filter((q) => !q.leads);
if (TABLE && all.length) {
  console.log(`THEY CHASE YOU, ${B.length} halves (k is how much of a change in your angle is in theirs, off the degrees between them, swap and late s, the rest a minute)`);
  heads(behind(B));
  for (let s = 0; s < 3; s += 1) {
    row(SKILLS[s].name, behind(B.filter((q) => q.skill === s)));
  }
  for (const k of Object.keys(PLAYERS)) {
    row(`  ${k}`, behind(B.filter((q) => q.kind === k)));
  }
  for (const k of ROADS) {
    row(`  ${k}`, behind(B.filter((q) => q.road === k)));
  }
  console.log(`THEY LEAD, ${A.length} halves`);
  heads(ahead(A));
  for (let s = 0; s < 3; s += 1) {
    row(SKILLS[s].name, ahead(A.filter((q) => q.skill === s)));
  }
  for (const k of Object.keys(PLAYERS)) {
    row(`  ${k}`, ahead(A.filter((q) => q.kind === k)));
  }
  MANNERS.forEach((M, m) => row(`  ${M.id}`, ahead(A.filter((q) => q.manner === m))));
  for (const k of ROADS) {
    row(`  ${k}`, ahead(A.filter((q) => q.road === k)));
  }
  console.log(`the driver's own share: ${((1000 * total(all, 'cpu')) / total(all, 'steps')).toFixed(2)} us a step of 240 a second`);
}

/*
 * AND THE VERDICT. What each was before its driver had any wits is in the
 * comment beside it, on the same seeds, which nothing was tuned on.
 */
if (!TABLE) {
  let bad = 0;
  const say = (ok, what) => {
    bad += ok ? 0 : 1;
    console.log(`  ${ok ? 'ok  ' : 'FAIL'}  ${what}`);
  };
  const level = [0, 1, 2].map((s) => behind(B.filter((q) => q.skill === s)));
  const led = [0, 1, 2].map((s) => ahead(A.filter((q) => q.skill === s)));
  const kind = (k) => behind(B.filter((q) => q.kind === k));
  const n = (x, d = 1) => x.toFixed(d);
  const three = (l, k, d) => l.map((q) => n(q[k], d)).join(', ');
  console.log(`${all.length} halves of a battle, ${n(total(all, 't') / 60, 0)} minutes, on ${ROADS.length} roads`);
  say(level[0].k > 0.35 && level[1].k > 0.48 && level[2].k > 0.48, `behind you they hang it out as YOU do: ${three(level, 'k', 2)} of a change in your angle is in theirs (was 0.23, 0.39, 0.63)`);
  say(kind('shallow').off < 9, `little angle in front of them is little behind: ${n(kind('shallow').off)} degrees between the two (was 12.3)`);
  say(level[2].door > 45 && level[2].door > level[1].door + 10 && level[1].door > level[0].door, `the better they are the more they are on your door in a slide: ${three(level, 'door', 0)} in a hundred (was 0, 15, 50)`);
  say(level[2].swap < 0.55 && level[1].swap < 0.8, `they go over when you do: ${three(level, 'swap', 2)} s apart`);
  say(kind('spins').taps < 1.15 && kind('spins').bangs < 0.6, `somebody who spins is hit ${n(kind('spins').taps, 2)} times a minute, hard ${n(kind('spins').bangs, 2)} (was 1.45 and 1.07)`);
  say(kind('brakes').bangs < 0.25 && kind('lifts').bangs < 0.25 && kind('straightens').bangs < 0.25, `and next to nobody who brakes, lifts or straightens up is: ${n(kind('brakes').bangs, 2)}, ${n(kind('lifts').bangs, 2)}, ${n(kind('straightens').bangs, 2)} hard ones a minute`);
  say(led[1].mark - led[0].mark > 5 && led[2].mark - led[1].mark > 5, `in front, a better one is marked higher: ${three(led, 'mark')}`);
  say(led.every((q) => q.dips < 0.5), `and none of them brakes for nothing with you on its door: ${three(led, 'dips', 2)} times a minute`);
  /* on a rope: what was seen on a screen on 2026-12-25, and what there was of
   * it then on these roads */
  const slow = [0, 1, 2].map((q) => ahead(A.filter((w) => w.skill === q && w.kind === 'slow')));
  say(slow[2].far > slow[1].far && slow[1].far > slow[0].far && slow[0].far > 16 && slow[0].far < 45, `somebody slow is left, and less by one who is easy: nine tenths of the way they are within ${three(slow, 'far', 0)} m (was 9, 13, 41)`);
  /* and people: with all of the help they are where a chase is, and with half
   * of it a Pro was 200 m away and there was no battle */
  const of = (k, q) => ahead(A.filter((w) => w.kind === k && w.skill === q));
  const near = [0, 1].map((q) => of('helped', q));
  const lone = of('halfway', 1);
  say(near.every((q) => q.far < 26 && q.led < 4) && lone.far < 125 && lone.mark > 24, `somebody new on Assisted is on them all the way, within ${three(near, 'far', 0)} m, and on Halfway a Pro strolls till they are back: ${n(lone.far, 0)} m (was 206), and is marked ${n(lone.mark, 0)} (was 35)`);
  say(led[0].kick > 7 && led[1].kick > 7 && led[0].flicks > 1, `they throw it away from a bend before they throw it in: ${three(led, 'flicks')} times a minute, ${three(led, 'kick', 0)} degrees (was never)`);
  say(led[0].slips > 0.7 && led[0].slips < 4 && led[0].slips > led[2].slips && led[1].slips > 0.3, `they get it wrong, less the better they are: ${three(led, 'slips', 2)} times a minute`);
  say(led.every((q) => q.caught > 90), `and catch it: ${three(led, 'caught', 0)} in a hundred`);
  say([...level, ...led].every((q) => q.lost < 0.25), `none of them is lost on the way: ${three([...level, ...led], 'lost', 2)} times a minute`);
  const apart = MANNERS.map((M, m) => behind(B.filter((q) => q.manner === m)));
  say(Math.max(...apart.map((q) => q.door)) > Math.min(...apart.map((q) => q.door)) + 4, `one manner is not another: on the door ${MANNERS.map((M, m) => `${M.id} ${n(apart[m].door, 0)}`).join(', ')} in a hundred`);
  console.log(bad ? `${bad} FAILED` : 'all as it should be');
  process.exitCode = bad ? 1 : process.exitCode;
}
