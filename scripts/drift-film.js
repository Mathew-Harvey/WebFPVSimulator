/*
 * drift-film.js: the pairs a pilot films at the drift places, driven once here
 * and kept: src/maps/gtring/film/ID.js.
 *
 *   node scripts/drift-film.js drkiri             looks for the best and writes it
 *   node scripts/drift-film.js drkiri --seeds=40  of so many
 *   node scripts/drift-film.js --all --look       what there is, and writes nothing
 *
 * WHY A RECORDING. A pair used to run on two lines round the lap, each car as
 * far round as the bend was tight and the second one so many metres after the
 * first, the same on every lap for ever: it was a train. What makes a tandem
 * worth filming is two people. So it is driven here by the game's own car and
 * the game's own rivals (src/game/drift/bot.js, wits.js), one behind the other:
 * the second one reads the first, closes up in the slide and gives room when
 * it has to, and both of them put a wheel wrong now and then and catch it. And
 * what is flown over is where they were, a function of the clock and of nothing
 * else (src/maps/gtring/filmed.js), the same on every page and for less than
 * the sums it was before.
 *
 * It goes round for ever: each pair is held to a clock, the one in front
 * waiting a little where it is early, so that they are all back where they
 * began a whole number of laps on, and what is still missing, a metre or so, is
 * made up over the last seconds. A road with two ends is driven from the one
 * to the other, and they are not there till it is their turn again.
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
import { writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CarModel, CAR_STEP } from '../src/car/carmodel.js';
import { DRIFT_CARS } from '../src/car/specs-drift.js';
import { at, find, room, wrapS } from '../src/game/drift/course.js';
import { bodied, carToCar, newHit } from '../src/game/drift/contact.js';
import {
  DriftBot, SKILLS, levelOf, planOf,
} from '../src/game/drift/bot.js';
import { MANNERS, Wits, mannered } from '../src/game/drift/wits.js';
import { circuitCourse, circuitWalls } from '../src/game/drift/stretches.js';
import { pick, ring } from '../src/maps/gtring/course.js';
import { tyreGround } from '../src/maps/gtring/ground.js';
import { encode, filmedOf } from '../src/maps/gtring/filmed.js';
import { VENUES } from '../src/maps/gtring/venues.js';
import { PAIRS, PAIR_CAR } from '../src/maps/gtring/pairs.js';
import { inOneAnother } from './gt-film.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || `=${d}`).split('=')[1];
const ids = process.argv.includes('--all') ? Object.keys(VENUES) : process.argv.slice(2).filter((a) => !a.startsWith('--'));

/* how often a place is kept, a second: a car goes from one lock to the other
 * in half of one */
const HERTZ = 10;
/* s of driving that is kept, at the least, before it comes round */
const LEAST = 95;
/* s the last of it is made up over */
const JOIN = 6;
/* s it is driven on past that, to look in for the moment at which they are
 * nearest to where they were a whole round before */
const SPARE = 16;

/* How much more of what the bend will bear they go into it with than a rival
 * does: they are here to be looked at, and the drive that ends in the wall is
 * not the one that is kept. */
const SHOWS = process.argv.some((a) => a.startsWith('--show=')) ? [Number(arg('show', 1))] : [1.22, 1.12, 1];
let show = SHOWS[0];

/* One pair, driven. `held` is the clock it is kept to, { at, T }: how long to
 * each metre of it, and how long for all of it. `bad` is where one of them was
 * lost on a drive before, { s, n }: whoever has spun at a bend goes into it
 * slower the next time. */
function drive(C, W, { from, laps, cast, seed, held = null, bad = [] }) {
  const [front, back] = cast;
  const make = (who, s, leads) => {
    const [skill, manner] = who.drives;
    const car = new CarModel(DRIFT_CARS[who.car], { ground: tyreGround() });
    car.auto = true;
    if (car.world.ground.forget) {
      car.world.ground.forget();
    }
    car.reset({ ...at(C, wrapS(C, s), 0, {}), speed: 12 });
    const S = { ...mannered(leads ? levelOf(C, skill) : SKILLS[skill], MANNERS.findIndex((m) => m.id === manner)) };
    S.pace *= show;
    const bot = new DriftBot(C, planOf(C, S), 3 + skill + seed * 7);
    bot.wits = new Wits(C, skill, MANNERS.findIndex((m) => m.id === manner), seed * 31 + (leads ? 1 : 2));
    return {
      car, bot, contact: bodied(car, W), hit: newHit(), on: { i: -1, s: 0, d: 0 }, went: 0, last: null, said: {}, log: [], hits: [],
    };
  };
  const s0 = C.closed ? from : 14;
  const a = make(front, s0, true);
  const b = make(back, s0 - 8, false);
  const tell = (e) => {
    const { car, on, said } = e;
    said.x = car.x;
    said.z = car.z;
    said.vx = car.vx;
    said.vz = car.vz;
    said.s = on.s;
    said.d = on.d;
    said.slip = car.slip;
  };
  /* a lap to get into it, and then what is kept */
  const begin = C.closed ? C.length : 0;
  const end = begin + (C.closed ? laps * C.length : C.length - 24);
  const clock = new Float64Array(Math.ceil(end - begin) + 2);
  const M = { gap: 0, door: 0, slides: 0, angle: 0, taps: 0, bangs: 0, walls: 0, lost: 0, copy: 0, n: 0, far: 0 };
  let t0 = -1;
  let m = 0;
  let quiet = 0;
  for (let n = 0; n < 480 * 900; n += 1) {
    const t = n * CAR_STEP;
    if (n % 8 === 0) {
      for (const e of [a, b]) {
        find(C, e.car.x, e.car.z, e.on);
        if (e.last !== null) {
          let d = e.on.s - e.last;
          d -= C.closed ? Math.round(d / C.length) * C.length : 0;
          e.went += Math.abs(d) < 5 ? d : 0;
        }
        e.last = e.on.s;
      }
      if (t0 < 0 && a.went >= begin) {
        t0 = t;
      }
      for (; t0 >= 0 && m < clock.length && begin + m <= a.went; m += 1) {
        clock[m] = t - t0;
      }
    }
    const on = t0 >= 0 ? t - t0 : -1;
    const over = held ? on >= held.T + SPARE : a.went >= end;
    if (on >= 0 && Math.abs(on * HERTZ - Math.round(on * HERTZ)) < 1e-6 && Math.round(on * HERTZ) === a.log.length) {
      for (const e of [a, b]) {
        e.log.push([e.car.x, e.car.z, e.car.hx, e.car.hz]);
      }
    }
    if (over) {
      return {
        ...M, T: on, clock, logs: [a.log, b.log], slips: a.bot.wits.slips + b.bot.wits.slips, sways: a.bot.wits.sways + b.bot.wits.sways, home: a.went >= end - 30,
      };
    }
    if (n % 2 === 0) {
      tell(a);
      tell(b);
      if (held && on >= 0) {
        const w = Math.max(0, Math.min(held.at.length - 2, a.went - begin));
        const i = Math.floor(w);
        const early = held.at[i] + (held.at[i + 1] - held.at[i]) * (w - i) - on;
        a.bot.wait = Math.max(0, Math.min(1, held.easy + early * 0.9));
      } else {
        a.bot.wait = held ? held.easy : 0;
      }
      /* and one who has lost the other waits for them, on a road this long */
      a.bot.wait = Math.min(1, a.bot.wait + Math.max(0, Math.min(1, (Math.hypot(a.car.x - b.car.x, a.car.z - b.car.z) - 11) / 9)) * 0.7);
      for (const e of [a, b]) {
        const had = bad.find((q) => {
          const d = wrapS(C, q.s + 25 - e.on.s);
          return d < 95;
        });
        e.bot.wait = Math.max(e === a ? a.bot.wait : 0, had ? Math.min(1, had.n * 0.3) : 0);
      }
      a.bot.drive(CAR_STEP * 2, a.car, null, b.said);
      b.bot.drive(CAR_STEP * 2, b.car, a.said);
    }
    for (const e of [a, b]) {
      e.car.step(CAR_STEP, e.bot.input);
      if (n % 2 === 0) {
        e.contact.car1(e.car, e.hit);
      }
      if (e.bot.lost || e.car.tumble.on) {
        M.lost += 1;
        M.at = e.on.s;
        return { ...M, T: on, clock, logs: [a.log, b.log], slips: 0, home: false };
      }
    }
    if (n % 2 === 0) {
      M.walls += a.hit.v > 0.6 || b.hit.v > 0.6 ? 1 : 0;
      a.hit.v = 0;
      b.hit.v = 0;
      if (carToCar(a.car, b.car, a.hit, b.hit) && a.hit.v > 0.4) {
        M.taps += quiet <= 0 && on >= 0 ? 1 : 0;
        M.bangs = Math.max(M.bangs, on >= 0 ? a.hit.v : 0);
        quiet = 0.8;
      }
      a.hit.v = 0;
      b.hit.v = 0;
      quiet -= CAR_STEP * 2;
    }
    if (n % 8 === 0 && on >= 0) {
      const g = Math.hypot(a.car.x - b.car.x, a.car.z - b.car.z) - 3.1;
      M.far = Math.max(M.far, g);
      if (Math.abs(a.car.slip) > 0.2) {
        M.slides += 1;
        M.gap += g;
        M.door += g < 3.9 ? 1 : 0;
        M.angle += Math.abs(a.car.slip);
        M.copy += Math.abs(a.car.slip - b.car.slip);
      }
      M.n += 1;
    }
  }
  return { ...M, T: 0, clock, logs: [[], []], slips: 0, home: false };
}

/* How far a car is, at a place, from where it is at another. */
const off = (a, e) => Math.hypot(a[0] - e[0], a[1] - e[1]) + Math.hypot(a[2] - e[2], a[3] - e[3]) * 6;

/* THE ROUND that is kept of what a pair drove: `n` places from the one they
 * come nearest to again, each at its own time of the round. */
function round1(logs, n) {
  let best = 0;
  let least = Infinity;
  for (let i = 0; i + n < logs[0].length; i += 1) {
    const d = Math.max(...logs.map((A) => off(A[i], A[i + n])));
    if (d < least) {
      least = d;
      best = i;
    }
  }
  const short = [];
  const out = logs.map((A) => {
    const B = A.slice(best, best + n + 1).map((q) => [...q]);
    short.push(join1(B));
    return Array.from({ length: n }, (_, i) => B[(i - (best % n) + n) % n]);
  });
  return [out, Math.max(...short), best];
}

/* WHAT EACH IS SHORT of where it began is added in, a little more of it each
 * step, along the way it is pointing and across it. */
function join1(A) {
  const a = A[0];
  const e = A.pop();
  const d = [a[0] - e[0], a[1] - e[1], a[2] - e[2], a[3] - e[3]];
  const along = d[0] * e[2] + d[1] * e[3];
  const across = d[1] * e[2] - d[0] * e[3];
  const m = Math.round(JOIN * HERTZ);
  for (let i = 0; i < m; i += 1) {
    const p = A[A.length - m + i];
    const u = i / m;
    const w = u * u * u * (u * (6 * u - 15) + 10);
    const [, , hx, hz] = p;
    p[0] += (hx * along - hz * across) * w;
    p[1] += (hz * along + hx * across) * w;
    p[2] += d[2] * w;
    p[3] += d[3] * w;
  }
  return Math.hypot(d[0], d[1]) + Math.hypot(d[2], d[3]) * 2;
}

const two = (v) => Math.round(v * 100) / 100;

/* Whether two cars are nowhere in one another, once they have been joined:
 * the drawn one is a hand wider than what they meet as, and a door that is
 * leaned on may go in by so much. */
function apart([A, B]) {
  const car = ([x, z, hx, hz]) => ({ x, z, hx, hz });
  for (let i = 0; i < A.length; i += 1) {
    if (Math.abs(A[i][0] - B[i][0]) < 6 && Math.abs(A[i][1] - B[i][1]) < 6 && inOneAnother(car(A[i]), car(B[i]), PAIR_CAR.length / 2, PAIR_CAR.width / 2 - 0.03) > 0.08) {
      return false;
    }
  }
  return true;
}

/* And on the road: a car that is brought along a few metres is brought along
 * straight, and the road may not be. */
function kept(C, logs, raw) {
  const on = { i: -1, s: 0, d: 0 };
  const wide = (A) => A.reduce((m, [x, z]) => {
    find(C, x, z, on);
    return Math.max(m, Math.abs(on.d));
  }, C.half);
  return logs.every((A, i) => wide(A) < wide(raw[i]) + 0.4);
}

const id0 = (o) => o.cast[0].name;

/* The best of `seeds` drives of one pair, and how good it is to look at. */
function bestOf(C, W, o, seeds, first, said) {
  let best = null;
  let good = 0;
  const { bad } = o;
  /* (and as many again as it takes, where half of them end in a wall) */
  for (let seed = first; good < seeds && seed < first + seeds * 6; seed += 1) {
    const r = drive(C, W, { ...o, seed });
    r.seed = seed;
    if (r.lost || !r.home) {
      if (process.argv.includes('--why')) {
        console.log(`${id0(o)} seed ${seed}: ${r.lost ? `lost at ${Math.round(r.at)} m` : 'not home'}`);
      }
      if (r.lost) {
        const had = bad.find((q) => Math.abs(q.s - r.at) < 30);
        if (had) {
          had.n += 1;
        } else {
          bad.push({ s: r.at, n: 1 });
        }
      }
      continue;
    }
    good += 1;
    r.short = 0;
    if (C.closed && o.held) {
      [r.joined, r.short, r.seam] = round1(r.logs, Math.round(o.held.T * HERTZ));
    }
    const s = Math.max(1, r.slides);
    const caught = Math.min(r.slips, 3 + r.T / 40);
    if (process.argv.includes('--why')) {
      console.log(`${id0(o)} seed ${seed}: ${two(r.far)} m apart at the most, short ${two(r.short)}, ${apart(r.joined || r.logs) ? '' : 'in one another'} ${kept(C, r.joined || r.logs, r.logs) ? '' : 'off the road'}`);
    }
    r.worth = (r.angle / s) * 14 - (r.gap / s) * 0.22 + (r.door / s) * 2.5 - (r.copy / s) * 2.5 + caught * 0.25 + Math.min(12, r.sways) * 0.12 - r.walls * 0.05 - Math.max(0, r.bangs - 1.2) * 1.5 - r.taps * 0.3 - Math.max(0, r.far - 16) * 0.12 - Math.max(0, r.short - 1.5) * 1.4;
    if ((!best || r.worth > best.worth) && (r.far < 21 || !o.held) && apart(r.joined || r.logs) && kept(C, r.joined || r.logs, r.logs)) {
      best = r;
    }
  }
  if (said && best) {
    const s = Math.max(1, best.slides);
    console.log(`${said} seed ${best.seed}: ${two(best.T)} s, ${two((best.angle / s) * 57.3)} deg for ${Math.round((100 * best.slides) / best.n)}% of it, gap ${two(best.gap / s)} m in the slides, ${two(best.far)} at the most, on the door ${Math.round((100 * best.door) / s)}%, ${two((best.copy / s) * 57.3)} deg between them, slips ${best.slips}, side to side ${best.sways}, taps ${best.taps} (${two(best.bangs)}), wall ${best.walls}, short ${two(best.short)}, worth ${two(best.worth)}`);
  }
  return best;
}

export async function film(id, seeds, first = 1) {
  const map = VENUES[id];
  pick(map, map.real ? (await map.real()).default : null);
  const R = ring();
  const C = circuitCourse(id, map.name, -1);
  const W = circuitWalls(C);
  room(C, W);
  const { pairs = 3, from = R.startS } = map.slide || {};
  const jobs = [];
  for (let g = 0; g < pairs; g += 1) {
    jobs.push({ from: (from + (g * C.length) / pairs) % C.length, cast: [PAIRS[g * 2], PAIRS[g * 2 + 1]], bad: [] });
  }
  /* as hard at it as makes the best of the place */
  const tryAt = (hard) => {
    show = hard;
    for (const j of jobs) {
      j.bad.length = 0;
    }
    /* how long they would take, and so how long they are all given */
    const free = jobs.map((j) => bestOf(C, W, { ...j, laps: 1 }, 4, 1));
    if (free.some((r) => !r)) {
      return null;
    }
    const lap = Math.max(...free.map((r) => r.T));
    const laps = C.closed ? Math.max(1, Math.round(LEAST / lap)) : 1;
    const T = C.closed ? Math.round(lap * 1.045 * laps * HERTZ) / HERTZ : 0;
    const all = jobs.map((j, g) => {
      if (!C.closed) {
        return bestOf(C, W, { ...j, laps: 1 }, seeds, first, `${id} at ${hard} pair ${g + 1}`);
      }
      /* the lap it does, over and over, at the pace all three keep */
      const one = free[g].clock;
      const L = Math.floor(C.length) - 1;
      const clock = new Float64Array(Math.ceil(C.length * (laps + 1)) + 2);
      for (let i = 0; i < clock.length; i += 1) {
        const q = Math.floor(i / L);
        clock[i] = ((q * one[L] + one[i - q * L]) * (T / laps)) / one[L];
      }
      return bestOf(C, W, { ...j, laps, held: { at: clock, T, easy: Math.min(0.5, (1 - (free[g].T * laps) / T) / 0.3) } }, seeds, first, `${id} at ${hard} pair ${g + 1}`);
    });
    return all.some((r) => !r) ? null : [all, laps];
  };
  let got = null;
  let most = -Infinity;
  for (const hard of SHOWS) {
    const g = tryAt(hard);
    const worth = g ? g[0].reduce((n, r) => n + r.worth, 0) : -Infinity;
    if (worth > most) {
      most = worth;
      got = g;
    }
  }
  if (!got) {
    throw new Error(`${id}: no drive that came home`);
  }
  const [out, laps] = got;
  let log;
  let on = null;
  if (C.closed) {
    log = out.flatMap((r) => r.joined);
  } else {
    /* one after another down the road, each gone a moment before it is at the
     * top again */
    const n = Math.max(...out.map((r) => r.logs[0].length)) + 2 * HERTZ;
    on = [];
    log = out.flatMap((r, g) => r.logs.map((l) => {
      const shift = Math.round((g * n) / pairs);
      const all = Array.from({ length: n }, (_, i) => l[Math.min(l.length - 1, (i - shift + n) % n)]);
      on.push([shift, (shift + l.length - 1) % n]);
      return all;
    }));
  }
  const data = { cars: log.length, hz: HERTZ, n: log[0].length, on, text: encode(log) };
  /* and what a page will play of it: that nobody is in anybody */
  const F = filmedOf(data, 16, PAIR_CAR);
  const P = Array.from({ length: 16 }, () => ({}));
  let deep = 0;
  for (let t = 0; t < F.loop; t += 25) {
    F.poses(t, P);
    for (let i = 0; i < log.length; i += 1) {
      for (let k = i + 1; k < log.length; k += 1) {
        if (P[i].on && P[k].on && Math.abs(P[i].x - P[k].x) < 6 && Math.abs(P[i].z - P[k].z) < 6 && Math.abs(P[i].y - P[k].y) < 2) {
          deep = Math.max(deep, inOneAnother(P[i], P[k], PAIR_CAR.length / 2, PAIR_CAR.width / 2 - 0.03));
        }
      }
    }
  }
  console.log(`${id}: ${laps} laps, ${two(data.n / HERTZ)} s, ${log.length} cars, ${Math.round(data.text.length / 1024)} KB, in one another ${two(deep)} m`);
  return data;
}

const HEAD = (id) => `/*
 * The pairs that are filmed at ${VENUES[id].name}: where everybody was, ten
 * times a second. Made by scripts/drift-film.js, not by hand; ../filmed.js
 * reads it.
 *
 * This file is part of WebFPVSimulator, GPLv3 or later: see LICENSE and
 * <https://www.gnu.org/licenses/>.
 */
`;

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (ids.length > 1) {
    const left = [...ids];
    await Promise.all(Array.from({ length: Math.min(left.length, availableParallelism()) }, async () => {
      while (left.length) {
        const id = left.shift();
        await new Promise((done) => {
          const child = spawn(process.execPath, [fileURLToPath(import.meta.url), id, ...process.argv.slice(2).filter((q) => q.startsWith('--') && q !== '--all')], { stdio: ['ignore', 'inherit', 'inherit'] });
          child.on('close', (c) => {
            process.exitCode = c ? 1 : process.exitCode;
            done();
          });
        });
      }
    }));
  } else {
    for (const id of ids) {
      const data = await film(id, Number(arg('seeds', 24)), Number(arg('from', 1)));
      if (!process.argv.includes('--look')) {
        await writeFile(join(root, 'src/maps/gtring/film', `${id}.js`), `${HEAD(id)}export default {\n  cars: ${data.cars},\n  hz: ${data.hz},\n  n: ${data.n},\n${data.on ? `  /* from which place to which each is on the road */\n  on: ${JSON.stringify(data.on)},\n` : ''}  text: '${data.text}',\n};\n`);
      }
    }
  }
}
