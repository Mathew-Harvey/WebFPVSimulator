/*
 * ride-fuzz.js: any hands at all on every car, bike and board there is, on
 * every road, hill and wave.
 *
 *   node scripts/ride-fuzz.js                      npm run check:anyhands
 *   node scripts/ride-fuzz.js --game=drift --seed=7
 *
 * WHY THIS EXISTS. The models' own checks ride them well, or badly in the
 * ways a beginner does. What a model does at the far end of what it can be
 * told is not on any of those: both pedals and the hand brake flat out in the
 * air, a flip begun on the step the wheel touches, full lock changed ten times
 * a second. A number that stops being one there is a frozen picture for the
 * player, and it stays one until the page is loaded again. The race cars had
 * this from the start (gt-check.js, "no way of holding it breaks it"); on
 * 2026-12-24 the others were given it, and every circuit.
 *
 * WHAT IT HOLDS THEM TO: every number there is stays a number, nothing goes
 * faster than anything of its kind can, nobody leaves the road through what
 * stands beside it, and a rider always gets on: no hold of the controls leaves
 * one somewhere for good.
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
import { fileURLToPath } from 'node:url';
import { CAR_STEP, CarModel } from '../src/car/carmodel.js';
import { DRIFT_CARS } from '../src/car/specs-drift.js';
import { GT3_ORDER } from '../src/car/specs-gt3.js';
import * as contact from '../src/game/drift/contact.js';
import { at, find } from '../src/game/drift/course.js';
import { STRETCHES, circuitCourse, circuitWalls } from '../src/game/drift/stretches.js';
import { Race } from '../src/game/gt/race.js';
import { RIDE_MODES, RIDE_STEP, RideModel } from '../src/game/ridemodel.js';
import { SURF_MODES, SURF_STEP, SurfModel, TOW_FROM } from '../src/game/surfmodel.js';
import { courseOf } from '../src/maps/downhill/course.js';
import { realCourse } from '../src/maps/downhill/real/course.js';
import { CIRCUITS } from '../src/maps/gtring/circuits.js';
import { pick, ring } from '../src/maps/gtring/course.js';
import { tyreGround } from '../src/maps/gtring/ground.js';
import { HILL_IDS } from '../src/maps/registry.js';
import { SPOTS } from '../src/maps/surf/spots.js';
import { SIZES, makeBreak } from '../src/maps/surf/wave.js';

const { carToCar, newHit } = contact;
/* a car given its outside, where a car can be put on its roof */
const outside = contact.bodied || ((car, W) => new contact.Contact(W));

const arg = (name, or) => (process.argv.find((a) => a.startsWith(`--${name}=`)) || `--${name}=${or}`).slice(name.length + 3);
const GAME = arg('game', '');
const SEED = Number(arg('seed', 1));

let failed = 0;
function check(name, ok, detail = '') {
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`);
  failed += ok ? 0 : 1;
}

/* one seed is one pair of hands */
function dice(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* The first number on a thing that is not one, a level down as well. A wheel
 * has some that are nothing until it has stood on something. */
const EMPTY = new Set(['gy', 'hub', 'vb']);
function broken(o, deep = 1) {
  for (const k of Object.keys(o)) {
    const v = o[k];
    if (typeof v === 'number') {
      if (v !== v && !EMPTY.has(k)) {
        return k;
      }
    } else if (deep && v && typeof v === 'object' && !ArrayBuffer.isView(v)) {
      const q = broken(v, deep - 1);
      if (q) {
        return `${k}.${q}`;
      }
    } else if (v instanceof Float64Array && v.length < 40 && v.some((x) => x !== x)) {
      return k;
    }
  }
  return '';
}

const two = (v) => (typeof v === 'number' ? v.toFixed(2) : String(v));

/* All or nothing far more often than a bit of it: a key is all of it. */
const pull = (rnd, often) => (rnd() < often ? (rnd() < 0.7 ? 1 : rnd()) : 0);
const lean = (rnd) => (rnd() < 0.6 ? Math.floor(rnd() * 3) - 1 : rnd() * 2 - 1);

function holdCar(I, rnd) {
  I.throttle = pull(rnd, 0.75);
  I.brake = pull(rnd, 0.2);
  I.steer = lean(rnd);
  I.hand = pull(rnd, 0.25);
  I.clutch = pull(rnd, 0.1);
}

async function circuit(id) {
  const S = CIRCUITS[id];
  pick(id, S.real ? (await S.real()).default : null);
  return S;
}

async function gt() {
  console.log('the race cars, on every circuit');
  for (const id of Object.keys(CIRCUITS)) {
    const S = await circuit(id);
    const R = ring();
    if (R.venue || R.gone) {
      continue;
    }
    const rnd = dice(SEED * 77 + id.length);
    let bad = '';
    const race = new Race({
      laps: 9, bots: 5, level: 8, seed: SEED, player: { car: GT3_ORDER[Math.floor(rnd() * GT3_ORDER.length)], slot: 0 },
    });
    const I = {
      throttle: 0, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0,
    };
    race.player.model.auto = rnd() < 0.5;
    let next = 0;
    for (let t = 0; t < 40 && !bad;) {
      const dt = [1 / 240, 1 / 60, 1 / 30, 0.1, 0.4][Math.floor(rnd() * 5)];
      t += dt;
      if (t > next) {
        next = t + rnd() * 0.9;
        holdCar(I, rnd);
      }
      I.shift = rnd() < 0.1 ? 1 : (rnd() < 0.1 ? -1 : 0);
      race.step(dt, I);
      race.events.length = 0;
      for (const c of race.cars) {
        const m = c.model;
        const w = Math.max(R.edge[0][c.at.i], R.edge[1][c.at.i]);
        const q = broken(m);
        if (q || !Number.isFinite(c.dist) || m.speed > 95 || Math.abs(c.d) > w + 1) {
          bad = `at ${two(t)} s ${c.name}: ${q || `${two(m.speed)} m/s, ${two(c.d)} m from the middle of a road ${two(w)} m to the wall`}`;
        }
      }
    }
    check(S.name, !bad, bad);
  }
}

async function drift() {
  console.log('the drift cars, on every stretch');
  for (const [id, list] of Object.entries(STRETCHES)) {
    const S = await circuit(id);
    for (let w = 0; w < list.length; w += 1) {
      const C = circuitCourse(id, S.name, w);
      const W = circuitWalls(C);
      const R = ring();
      const rnd = dice(SEED * 91 + w * 13 + id.length);
      const names = Object.keys(DRIFT_CARS);
      const cars = [0, 1].map((k) => {
        const car = new CarModel(DRIFT_CARS[names[Math.floor(rnd() * names.length)]], { ground: tyreGround() });
        car.auto = rnd() < 0.5;
        return {
          car, contact: outside(car, W), over: false, lay: 0, hit: newHit(), on: { i: -1, s: 0, d: 0 }, next: 0,
          I: {
            throttle: 0, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0,
          },
          p: at(C, C.startS + 14 - k * 9, 0, {}),
        };
      });
      for (const e of cars) {
        e.car.reset({ ...e.p, speed: 12 + rnd() * 28 });
      }
      let bad = '';
      let far = 0;
      let rolled = 0;
      for (let n = 0; n < 480 * 14 && !bad; n += 1) {
        const t = n * CAR_STEP;
        for (const e of cars) {
          if (n % 8 === 0) {
            e.I.shift = rnd() < 0.04 ? 1 : (rnd() < 0.04 ? -1 : 0);
            if (t > e.next) {
              e.next = t + rnd() * 0.9;
              holdCar(e.I, rnd);
            }
          }
          e.car.step(CAR_STEP, e.I);
          if (n % 2 === 0) {
            e.contact.car1(e.car, e.hit);
          }
        }
        if (n % 2 === 0) {
          carToCar(cars[0].car, cars[1].car, cars[0].hit, cars[1].hit);
        }
        if (n % 8) {
          continue;
        }
        for (const e of cars) {
          const q = broken(e.car);
          find(C, e.car.x, e.car.z, e.on);
          far = Math.max(far, e.car.speed);
          /* the walls are the circuit's own rails beside this much of it: past
           * its two ends the game itself puts a car back */
          const i = ((C.i0 + Math.round((e.on.s / C.length) * C.m)) % R.n + R.n) % R.n;
          let wide = Infinity;
          if (R.edge && !R.venue && e.on.s > 6 && e.on.s < C.length - 6) {
            /* where the run off opens out the rail is not square to the road */
            wide = 0;
            for (let k = -4; k <= 4; k += 1) {
              const j = (i + k + R.n) % R.n;
              wide = Math.max(wide, R.edge[0][j] + 1, R.edge[1][j] + 1);
            }
          }
          /* a car that is over may lie on the far side of a rail, and is put back
           * on the road from there once it lies still, as the game does it */
          const T = e.car.tumble;
          if (T && T.on) {
            rolled += e.over ? 0 : 1;
            e.over = true;
            e.lay = T.down ? e.lay + 1 : 0;
            if (e.lay > 60) {
              e.over = false;
              e.lay = 0;
              e.car.reset({ ...at(C, Math.max(4, Math.min(C.length - 8, e.on.s)), 0, {}), speed: 9 });
            }
          }
          if (q || e.car.speed > 95 || (!e.over && Math.abs(e.on.d) > wide)) {
            bad = `at ${two(t)} s: ${q || `${two(e.car.speed)} m/s, ${two(e.on.d)} m from the middle, ${two(wide)} m of room`}`;
          }
        }
      }
      check(`${C.name}`, !bad, bad || `up to ${far.toFixed(0)} m/s${rolled ? `, over ${rolled} times` : ''}`);
    }
  }
}

async function bike() {
  console.log('the bikes, on every hill');
  for (const id of HILL_IDS) {
    const c = id === 'dhsteps' || id === 'dhridge' ? courseOf(id) : realCourse((await import(`../src/maps/downhill/real/${id}.js`)).SPEC);
    for (const mode of RIDE_MODES) {
      const m = new RideModel(c, mode);
      const rnd = dice(SEED * 53 + id.length * 7 + mode.length);
      const st = {
        pedal: 0, brake: 0, steer: 0, whip: 0, hop: false, flip: 0, keys: false,
      };
      let next = 0;
      let bad = '';
      let t = 0;
      let best = 0;
      let when = 0;
      let falls = 0;
      let far = 0;
      const out = {};
      while (!bad && t < 420 && m.s < c.finishS) {
        if (t > next) {
          next = t + rnd() * 0.8;
          st.pedal = pull(rnd, 0.8);
          st.brake = pull(rnd, 0.12);
          st.steer = lean(rnd);
          st.whip = rnd() < 0.3 ? lean(rnd) : 0;
          st.hop = rnd() < 0.35;
          st.flip = rnd() < 0.15 ? (rnd() < 0.5 ? 1 : -1) : 0;
          st.keys = rnd() < 0.5;
        }
        m.step(st);
        t += RIDE_STEP;
        falls += m.event === 'crash' ? 1 : 0;
        far = Math.max(far, m.v);
        const q = broken(m);
        m.pose(out);
        const p = broken(out);
        if (q || p) {
          bad = `at ${two(t)} s, ${two(m.s)} m down: ${q || `pose ${p}`}`;
        } else if (m.v > 45 || m.v < -0.01) {
          bad = `${two(m.v)} m/s at ${two(m.s)} m`;
        }
        if (m.s > best + 1) {
          best = m.s;
          when = t;
        } else if (t - when > 60) {
          bad = `a minute with no way on from ${two(best)} m of ${two(c.finishS)}, ${falls} falls`;
        }
      }
      check(`${id}, ${mode}`, !bad, bad || `${best.toFixed(0)} of ${c.finishS.toFixed(0)} m in ${t.toFixed(0)} s, ${falls} falls, up to ${far.toFixed(0)} m/s`);
    }
  }
}

function surf() {
  console.log('the boards, on every wave');
  for (const [id, spot] of Object.entries(SPOTS)) {
    for (const size of Object.keys(SIZES)) {
      const brk = makeBreak(size, spot);
      for (const mode of SURF_MODES) {
        const rnd = dice(SEED * 37 + id.length * 5 + size.length + mode.length);
        const m = new SurfModel(brk, mode);
        const st = {
          steer: 0, drive: 0, stall: 0, pop: false,
        };
        let bad = '';
        let ends = '';
        let far = 0;
        for (let k = 0; k < 4 && !bad; k += 1) {
          let t = k * brk.period + brk.raw.lineAt(k, brk.towZ)[0] + TOW_FROM * brk.fall;
          m.reset(k, t);
          let next = t;
          let i = 0;
          /* past the end of the ride too: the page goes on drawing it */
          let over = 0;
          for (; i < 240 * 90 && over < 480 && !bad; i += 1) {
            if (t > next) {
              next = t + rnd() * 0.7;
              st.steer = lean(rnd);
              st.drive = pull(rnd, 0.5);
              st.stall = pull(rnd, 0.2);
              st.pop = rnd() < 0.3;
            }
            m.step(SURF_STEP, st, t);
            t += SURF_STEP;
            m.tricks.length = 0;
            far = Math.max(far, m.speed);
            const q = broken(m);
            if (q) {
              bad = `wave ${k}, ${two(i / 240)} s, ${m.state}: ${q}`;
            } else if (m.speed > 60) {
              bad = `wave ${k}: ${two(m.speed)} m/s, ${m.state}`;
            }
            over += m.state === 'down' || m.state === 'out' ? 1 : 0;
          }
          if (!bad && over < 480) {
            bad = `wave ${k} was never over: ${m.state}`;
          }
          ends += m.state === 'out' ? 'o' : 'd';
        }
        check(`${id}, ${size}, ${mode}`, !bad, bad || `${ends}, up to ${far.toFixed(0)} m/s`);
      }
    }
  }
}

const GAMES = {
  gt, drift, bike, surf,
};
if (GAME) {
  await GAMES[GAME]();
} else {
  /* each its own process: they share nothing, and it is a minute and not three */
  const runs = await Promise.all(Object.keys(GAMES).map((g) => new Promise((done) => {
    const p = spawn(process.execPath, [fileURLToPath(import.meta.url), `--game=${g}`, `--seed=${SEED}`]);
    let text = '';
    p.stdout.on('data', (d) => {
      text += d;
    });
    p.stderr.on('data', (d) => {
      text += d;
    });
    p.on('close', (code) => {
      console.log(text.trimEnd());
      done(code);
    });
  })));
  failed = runs.filter((c) => c !== 0).length;
}
console.log(failed ? `\n${failed} failed` : (GAME ? '' : '\nall passed'));
process.exit(failed ? 1 : 0);
