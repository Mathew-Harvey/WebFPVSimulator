/*
 * car-rig.js: a car's parts, each measured on its own as a workshop would.
 *
 *   npm run check:carrig                    the race cars
 *   npm run check:carrig -- --cars=shiden   one of them
 *   npm run check:carrig -- --cars=drift    the drift cars: hand arithmetic only
 *   npm run check:carrig -- --json=FILE     and the numbers, for the page
 *
 * What a driver feels is all of a car at once, and a fault in one part can be
 * hidden under another's for months: a road that pushed the car up off a steep
 * hill passed for a tricky bend. So each part is taken alone, the way it is
 * done to a real one, and read against a number that is not ours:
 *
 *   M  measured: published for a real tyre, car or rule, or plain mechanics
 *      that anybody can work out with a pencil from the car's own weights
 *   J  judged: an estimate, because nobody prints that one. It is there so a
 *      change shows, and a miss says look, not wrong
 *
 * scripts/car-transient.js is its other half: what the whole car does when a
 * driver does something to it. docs/car-physics-rig.md is what they both found.
 *
 * WHERE THE NUMBERS COME FROM, by the names the rows use:
 *   pirelli   Pirelli's data sheets for 315/680 and 325/680-18 slicks: loaded
 *             radius at five weights
 *   hankook   Hankook's guide to its 320/710-18 slick: squash up and sideways
 *             at three weights each, 80 to 100 C best and not over 125
 *   optimum   OptimumG's technical tips: ride frequencies of 3 to 5 Hz for
 *             cars with this much wing, 10 to 20 in 100 between the axles,
 *             0.65 to 0.70 damping, 0.2 to 0.7 degrees of roll a g, the front
 *             taking about 5 points more of the roll than of the weight
 *   padova    a thesis at Padova that fitted a slick to track data: 1.55 of
 *             its load sideways, a slope of 30 for each radian
 *   delft     a thesis at Delft on a Formula 3 car: 1.80 at its rest weight
 *   tum       Munich's open lap time simulation: 5e-5 lost for each newton
 *   pacejka   Pacejka's Tyre and Vehicle Dynamics: the distance a tyre rolls
 *             before it holds is its cornering stiffness over how stiff it is
 *             sideways
 *   hpa       a track school's logged stops from 200: 96 m on road tyres,
 *             92.8 m for a light car on slicks with a racing ABS, 55 m for a
 *             Formula 1 car; and a tyre's best at 5 to 10 in 100 of slip
 *   brief     what GT3 cars on slicks are said to pull on the brakes, from the
 *             owner's own brief: 2 to 2.5 g fast, 1.5 to 1.7 slow
 *   nhtsa     the US road agency's ABS tests: 90 in 100 and more of what the
 *             tyre had, on dry asphalt
 *   makers    a GT3 maker's own sheet: 1250 kg, up to 565 hp, 280 to 290 km/h
 *   mechanics weight, arm and wheelbase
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

import { writeFileSync } from 'node:fs';
import { CarModel, CAR_STEP } from '../src/car/carmodel.js';
import { DRIFT_CARS } from '../src/car/specs-drift.js';
import { GT3_CARS, GT3_ORDER } from '../src/car/specs-gt3.js';
import { DRIVERS } from '../src/game/gt/driver.js';
import { pick } from '../src/maps/gtring/course.js';
import { Race } from '../src/game/gt/race.js';

const DT = CAR_STEP;
const G = 9.81;
const DEG = 180 / Math.PI;
const opt = (name) => {
  const a = process.argv.find((x) => x.startsWith(`--${name}=`));
  return a ? a.slice(name.length + 3) : '';
};

const out = {};
let bad = 0;
let rows = 0;
let car = '';
/* `from` and `to` null where there is no end to the band on that side. */
function row(name, value, unit, from, to, source, kind, places = 2) {
  const ok = Number.isFinite(value) && (from === null || value >= from) && (to === null || value <= to);
  rows += 1;
  bad += ok ? 0 : 1;
  (out[car] ??= []).push({
    name, value: Number(value.toFixed(places)), unit, from, to, source, kind, ok,
  });
  const band = from === null ? `under ${to}` : (to === null ? `over ${from}` : `${Number(from.toFixed(3))} to ${Number(to.toFixed(3))}`);
  console.log(`  ${ok ? 'ok  ' : 'OUT '} ${name.padEnd(48)}${value.toFixed(places).padStart(8)} ${unit.padEnd(6)} ${band.padEnd(14)} ${kind} ${source}`);
}
const input = () => ({
  throttle: 0, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0, rim: 0,
});
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const off = {
  abs: 0, tc: 0, esc: 0, steer: 0,
};
function make(spec, world, aids = off) {
  const m = new CarModel(spec, world);
  Object.assign(m.aids, aids);
  return m;
}

/* ------------------------------------------------------------------ tyres */

/* THE BELT. The car is held in a frame at a speed over a moving road, with a
 * front pair pressed on it by a weight that can be set, turned by an angle and
 * spun at a rate of our own choosing: what a tyre maker's drum does. */
class Belt {
  constructor(spec, u) {
    this.lift = 0;
    this.spec = {
      ...spec, ackermann: 0, wheelI: 1e9, rcF: spec.rcF && 0, rcR: spec.rcR && 0, antiDive: 0, antiLift: 0, antiSquat: 0,
    };
    this.m = make(this.spec);
    this.m.reset({ speed: u });
    this.u = u;
    this.in = input();
  }

  step(angle, slip) {
    const m = this.m;
    m.x = 0;
    m.z = 0;
    m.hx = 1;
    m.hz = 0;
    m.vx = this.u;
    m.vz = 0;
    m.y = this.lift;
    for (const k of ['yawRate', 'pitch', 'roll', 'vHeave', 'vPitch', 'vRoll']) {
      m[k] = 0;
    }
    for (const w of m.wheels) {
      w.omega = (this.u * (1 + (w.front ? slip : 0))) / this.spec.tyreR;
    }
    this.in.rim = angle * m.rack();
    m.step(DT, this.in);
  }

  /* press each front tyre on the road with `load` newtons */
  press(load) {
    for (let i = 0; i < 4000; i += 1) {
      this.step(0, 0);
      this.lift -= ((load - this.m.wheels[0].load) / this.spec.springF) * 0.02;
    }
    return this;
  }

  /* what the pair gives at once it has settled, over its load */
  read(angle, slip = 0) {
    for (let i = 0; i < 260; i += 1) {
      this.step(angle, slip);
    }
    const [a, b] = this.m.wheels;
    const n = a.load + b.load;
    return { y: (a.fy + b.fy) / n, x: (a.fx + b.fx) / n };
  }
}

function tyres(spec, real) {
  const rest = (spec.mass * G * spec.frontShare) / 2;
  const peak = (load) => {
    const b = new Belt(spec, 40).press(load);
    let best = 0;
    let at = 0;
    for (let a = 0.02; a < 0.2; a += 0.004) {
      const f = b.read(a).y;
      if (f > best) {
        best = f;
        at = a;
      }
    }
    return { best, at, slope: b.read(0.004).y / 0.004 };
  };
  const one = peak(3300);
  const two = peak(6600);
  row('a tyre pressed with 3.3 kN holds, sideways', one.best, 'x load', real ? 1.5 : 0.8, real ? 1.85 : 1.6, real ? 'padova, delft' : 'road tyres', real ? 'M' : 'J');
  if (real) {
    row('its best is at', one.at * DEG, 'deg', 4, 7, 'padova: 1.5 x grip over slope', 'M', 1);
    row('its slope from straight', one.slope, '/rad', 20, 33, 'padova', 'M', 1);
    row('lost for each newton more', ((one.best - two.best) / 3300) * 1e5, 'e-5', 3, 7, 'tum', 'M', 1);
    const b = new Belt(spec, 40).press(3300);
    let stop = 0;
    let stopAt = 0;
    let go = 0;
    for (let s = 0.02; s < 0.3; s += 0.01) {
      const f = -b.read(0, -s).x;
      if (f > stop) {
        stop = f;
        stopAt = s;
      }
      go = Math.max(go, b.read(0, s).x);
    }
    /* (both theses have it over what it does sideways, 1.75 and 2.2. With that
     * much a car stops harder from 250 than any is said to, so it is held
     * down till the whole car is right) */
    row('the same tyre holds, braked', stop, 'x load', 1.3, 2.2, 'held down by the brief', 'J');
    row('its best is at', stopAt * 100, '% slip', 5, 10, 'hpa', 'M', 0);
    row('and driven', go, 'x load', 1.5, 2.2, 'padova, delft', 'M');
    /* a bend and the brakes at once: the round of all it can give */
    let best = 0;
    for (let s = 0; s < 0.3; s += 0.005) {
      const f = b.read(one.at, -s);
      best = Math.max(best, Math.hypot(f.x / stop, f.y / one.best));
    }
    row('turned and braked at once, of its round', best, 'x', 0.9, 1.08, 'friction circle', 'M');
    const far = b.read(0.35).y / one.best;
    row('slid at 20 degrees, it still holds', far * 100, '%', 65, 92, 'no figure found', 'J', 0);
  }
  if (spec.tyreK) {
    /* how far it rolls before it holds: the wheel turned by a little at once */
    const r = new Belt(spec, 20).press(3300);
    const want = r.read(0.01).y;
    r.read(0);
    let m = 0;
    while (Math.abs(r.m.wheels[0].fy * 2) / (r.m.wheels[0].load * 2) < 0.632 * want && m < 5) {
      r.step(0.01, 0);
      m += 20 * DT;
    }
    /* what it should be, from its slope and the makers' sideways stiffness */
    const by = (one.slope * 3300) / 350000;
    row('rolls this far before it holds', m, 'm', by * 0.75, by * 1.35, 'pacejka, hankook', 'M');
    const L = new Belt(spec, 1).press(3000);
    const g0 = L.m.wheels[0].hub;
    const K = new Belt(spec, 1).press(6000);
    row('its own spring', 3000 / (g0 - K.m.wheels[0].hub) / 1000, 'N/mm', 310, 370, 'pirelli, hankook', 'M', 0);
  }
  return rest;
}

/* ------------------------------------------------------------- suspension */

function springs(spec, real) {
  /* THE PRESS: the body pushed down 5 mm, and what each axle pushes back */
  const read = (y, v) => {
    const m = make(spec);
    m.reset({});
    const I = input();
    let at = y - v * 0.1;
    for (let i = 0; i < 0.1 / DT + (v ? 0 : 400); i += 1) {
      m.y = at;
      m.pitch = 0;
      m.roll = 0;
      m.vPitch = 0;
      m.vRoll = 0;
      m.vHeave = v;
      m.step(DT, I);
      at += v * DT;
    }
    return m.wheels.map((w) => ({
      f: spec.tyreK ? w.sus : w.load, c: w.comp, v: w.vHub - v,
    }));
  };
  const a = read(0, 0);
  const b = read(-0.005, 0);
  const down = read(-0.005, -0.05);
  const up = read(-0.005, 0.05);
  const f = [];
  const z = [];
  for (const [i, share, hub] of [[0, spec.frontShare, spec.hubF || 0], [2, 1 - spec.frontShare, spec.hubR || 0]]) {
    const k = (b[i].f - a[i].f) / (b[i].c - a[i].c);
    const m = (spec.mass * share) / 2 - hub;
    /* (how it would bob is on the spring and the tyre both, which is how far
     * the body went down for what the road pushed back) */
    f.push(Math.sqrt((b[i].f - a[i].f) / 0.005 / m) / (2 * Math.PI));
    const slow = Math.min(spec.tyreK ? down[i].v : 0.05, 0.12);
    const c = ((down[i].f - k * (down[i].c - b[i].c)) - (up[i].f - k * (up[i].c - b[i].c))) / (2 * slow);
    z.push(c / (2 * Math.sqrt(k * m)));
  }
  row('on its springs and tyres the nose would bob', f[0], 'a s', real ? 3 : 1, real ? 5 : 3, 'optimum', real ? 'M' : 'J');
  row('and the tail', f[1], 'a s', real ? 2.7 : 1, real ? 5 : 3, 'optimum', real ? 'M' : 'J');
  if (real) {
    row('and those are apart by', 100 * Math.abs(f[0] / f[1] - 1), '%', 8, 22, 'optimum', 'M', 0);
    row('damped, the nose', z[0], 'x dead', 0.6, 0.8, 'optimum', 'M');
    row('damped, the tail', z[1], 'x dead', 0.6, 0.8, 'optimum', 'M');
  }
  if (spec.tyreK) {
    /* FOUR POSTS: the road under all four shaken by 1 mm at one rate after
     * another. What matters is how much the weight on the tyres comes and goes
     * for it, because that is grip that comes and goes: a tyre held still
     * against the car would change by its own spring and no more. */
    let most = 0;
    let at = 0;
    for (let hz = 1; hz <= 15; hz += 1) {
      let t = 0;
      const m = make(spec, {
        ground: (x, zz, o) => {
          o.y = 0.001 * Math.sin(2 * Math.PI * hz * t);
        },
      });
      m.reset({});
      const I = input();
      let lo = 1e9;
      let hi = 0;
      for (; t < 3; t += DT) {
        m.step(DT, I);
        if (t > 2) {
          const n = m.wheels.reduce((q, w) => q + w.load, 0) / 4;
          lo = Math.min(lo, n);
          hi = Math.max(hi, n);
        }
      }
      if (hi - lo > most) {
        most = hi - lo;
        at = hz;
      }
    }
    row('shaken on four posts, its weight comes and goes most at', at, 'a s', 3, 9, 'the car on its tyres', 'J', 0);
    row('and by, over what the tyre alone would', most / 2 / (spec.tyreK * 0.001), 'x', 0.8, 2.5, 'the car on its tyres', 'J');
  }
  /* DROPPED from 3 cm: how long the body moves for */
  const m = make(spec);
  m.reset({});
  m.y += 0.03;
  const I = input();
  let last = 0;
  for (let t = 0; t < 4; t += DT) {
    m.step(DT, I);
    if (Math.abs(m.heave) > 0.0015) {
      last = t;
    }
  }
  row('dropped 3 cm, still again in', last, 's', 0.1, real ? 0.6 : 1.4, 'its own frequency and damping', 'J');
}

/* ------------------------------------------------------------- the weight */

/* Round a ring at a speed and a side pull of our own choosing. */
function corner(spec, v, g, aids) {
  const m = make(spec, undefined, aids);
  m.reset({ speed: v });
  const I = input();
  const seen = [];
  let sum = 0;
  for (let t = 0; t < 14; t += DT) {
    const e = Math.min(g, g * t * 0.25) - m.accY / G;
    sum += e * DT;
    I.rim += e * 0.25 * DT + 0;
    I.throttle = Math.min(1, Math.max(0, (v - m.speed) * 1.2 + 0.15));
    m.step(DT, I);
    if (t > 12) {
      seen.push([m.accY, m.accX, m.roll, m.speed, m.yawRate, ...m.wheels.map((w) => w.load), m.steerAt]);
    }
  }
  return seen[0].map((_, i) => mean(seen.map((s) => s[i])));
}

function weight(spec, real) {
  const v = 32;
  const c = corner(spec, v, real ? 1 : 0.6);
  const [ay, , roll, , , fl, fr, rl, rr] = c;
  const moved = (Math.abs(fl - fr) * spec.trackF) / 2 + (Math.abs(rl - rr) * spec.trackR) / 2;
  row('in a bend, weight moved across, over by hand', moved / (spec.mass * Math.abs(ay) * spec.cg), 'x', 0.98, 1.02, 'mechanics', 'M', 3);
  row('side pull, over speed times turn rate', Math.abs(ay) / (c[3] * Math.abs(c[4])), 'x', 0.98, 1.03, 'mechanics', 'M', 3);
  if (real) {
    const front = (Math.abs(fl - fr) * spec.trackF) / (Math.abs(fl - fr) * spec.trackF + Math.abs(rl - rr) * spec.trackR);
    row('the front takes more of it than of the weight, by', 100 * (front - spec.frontShare), 'points', 2, 9, 'optimum', 'M', 1);
    row('it leans', (Math.abs(roll) * DEG) / (Math.abs(ay) / G), 'deg/g', 0.2, 0.7, 'optimum', 'M');
  }
  /* on the brakes, half of them, from 200 */
  const m = make(spec);
  m.reset({ speed: 55 });
  const I = input();
  let t = 0;
  for (; t < 0.5; t += DT) {
    I.brake = 0.45;
    m.step(DT, I);
  }
  const seen = [];
  for (; t < 0.9; t += DT) {
    m.step(DT, I);
    const q = 0.5 * 1.22 * m.speed * m.speed;
    const aero = (i) => (spec.aeroF === undefined ? 1 : 1 + (i ? spec.aeroR : spec.aeroF) * 0.5 * (m.wheels[i * 2].comp + m.wheels[i * 2 + 1].comp));
    const F = m.wheels[0].load + m.wheels[1].load;
    const R = m.wheels[2].load + m.wheels[3].load;
    const byHand = spec.mass * G * spec.frontShare + q * spec.downF * aero(0) - (spec.mass * m.accX * spec.cg) / spec.wheelbase;
    seen.push([F / byHand, (F + R) / (spec.mass * G + q * (spec.downF * aero(0) + spec.downR * aero(1)))]);
  }
  row('braked, weight on the front, over by hand', mean(seen.map((x) => x[0])), 'x', 0.97, 1.03, 'mechanics', 'M', 3);
  row('all four, over the weight and the wings', mean(seen.map((x) => x[1])), 'x', 0.98, 1.02, 'mechanics', 'M', 3);
}

/* --------------------------------------------------------------- the road */

/* A road drawn from the side: height and slope at x. */
function over(spec, v, height, slope, from, to) {
  const m = make(spec, {
    ground: (x, z, o) => {
      const s = slope(x);
      const l = Math.sqrt(1 + s * s);
      o.y = height(x);
      o.nx = -s / l;
      o.ny = 1 / l;
    },
  });
  m.reset({ speed: v });
  const I = input();
  const share = [];
  let air = 0;
  while (m.x < to) {
    I.throttle = Math.min(1, Math.max(0, (v - m.speed) * 1.5 + 0.1));
    I.brake = m.speed > v + 1 ? 0.1 : 0;
    m.step(DT, I);
    const q = 0.5 * 1.22 * m.speed * m.speed;
    if (m.x > from) {
      const s = slope(m.x);
      const c = 1 / Math.sqrt(1 + s * s);
      const h = 1;
      const bend = (slope(m.x + h) - slope(m.x - h)) / (2 * h);
      const wing = m.wheels.reduce((a, w, i) => a + (i < 2 ? spec.downF : spec.downR) * 0.5 * (1 + (spec.aeroF === undefined ? 0 : (i < 2 ? spec.aeroF : spec.aeroR) * w.comp)), 0);
      const want = spec.mass * (G + m.speed * m.speed * bend) * c + q * wing;
      share.push(m.wheels.reduce((a, w) => a + w.load, 0) / want);
      air += m.wheels.filter((w) => w.load <= 0).length * DT;
    }
  }
  return { share: mean(share), air };
}

function road(spec, real) {
  const hill = over(spec, 60, (x) => -0.17 * x, () => -0.17, 60, 260);
  row('down a hill of 17 in 100 at 216, its weight', hill.share, 'x', 0.98, 1.02, 'mechanics', 'M', 3);
  row('and the time its wheels are off it', hill.air, 's', 0, 0, 'mechanics', 'M', 3);
  const up = over(spec, 50, (x) => 0.12 * x, () => 0.12, 60, 220);
  row('up one of 12 in 100, its weight', up.share, 'x', 0.98, 1.02, 'mechanics', 'M', 3);
  const crest = over(spec, 45, (x) => -(x * x) / 900, (x) => (-2 * x) / 900, 45, 90);
  row('over a crest of 450 m at 162, its weight', crest.share, 'x', 0.95, 1.05, 'mechanics', 'M', 3);
  const dip = over(spec, 45, (x) => (x * x) / 900, (x) => (2 * x) / 900, 45, 90);
  row('through a dip of 450 m at 162, its weight', dip.share, 'x', 0.95, 1.05, 'mechanics', 'M', 3);
  if (!real) {
    return;
  }
  /* A KERB: four teeth of 45 mm under the right wheels */
  const m = make(spec, {
    ground: (x, z, o) => {
      o.y = z > 0.4 && x > 60 && x < 64 ? 0.045 * Math.sin(((x - 60) % 1) * Math.PI) : 0;
    },
  }, { ...off, abs: 1 });
  m.reset({ speed: 40 });
  const I = input();
  let most = 0;
  let air = 0;
  for (let t = 0; t < 2.6; t += DT) {
    I.throttle = Math.min(1, Math.max(0, (40 - m.speed) * 1.5 + 0.12));
    m.step(DT, I);
    most = Math.max(most, m.wheels[1].load);
    air += m.wheels[1].load <= 0 ? DT : 0;
  }
  row('a tall kerb at 144, the most a wheel takes', most / (spec.mass * G * 0.25), 'x rest', 2, 8, 'no figure found', 'J', 1);
  row('and it is off the road for', air * 1000, 'ms', 0, 140, 'no figure found', 'J', 0);
  row('and the car is turned by', Math.abs(Math.atan2(m.hz, m.hx)) * DEG, 'deg', 0, 1.5, 'no figure found', 'J');
}

/* -------------------------------------------------------------- the brakes */

function stop(spec, from, aids, pedal = 1) {
  const m = make(spec, undefined, aids);
  m.reset({ speed: from });
  const I = input();
  const x0 = m.x;
  let ideal = 0;
  let got = 0;
  let locked = '';
  const parts = [0, 0];
  let warm = 0;
  const at = {};
  for (let t = 0; m.speed > 0.4 && t < 20; t += DT) {
    I.brake = typeof pedal === 'function' ? pedal(t) : pedal;
    const v = m.speed;
    m.step(DT, I);
    if (v > 12) {
      /* what there was to be had: every tyre at its best, braked. (Not the
       * last of it: near a stop a step is a large share of the slip.) */
      ideal += m.wheels.reduce((a, w) => a + w.most * (spec.stopX || 1), 0) * DT;
      got -= m.wheels.reduce((a, w) => a + w.fx, 0) * DT;
    }
    for (const w of m.wheels) {
      parts[w.front ? 0 : 1] += Math.max(0, w.brake * w.omega * w.omega) * DT;
    }
    warm = t;
    for (const k of [250, 100]) {
      if (!at[k] && m.speed <= k / 3.6) {
        at[k] = -m.accX / G;
      }
    }
    if (!locked) {
      const F = Math.min(m.wheels[0].slipR, m.wheels[1].slipR);
      const R = Math.min(m.wheels[2].slipR, m.wheels[3].slipR);
      if (F < -0.4 || R < -0.4) {
        locked = F < R ? 'front' : 'back';
        locked = { which: locked, g: -m.accX / G, v };
        if (typeof pedal === 'function') {
          break;
        }
      }
    }
  }
  return {
    m: m.x - x0, eff: got / ideal, locked, at, share: parts[0] / (parts[0] + parts[1]), t: warm,
  };
}

function brakes(spec, real) {
  if (!real) {
    return;
  }
  const full = { ...off, abs: 1 };
  const a = { ...stop(spec, 200 / 3.6, full), fast: stop(spec, 78, full).at[250] };
  const b = { ...stop(spec, 100 / 3.6, full), slow: stop(spec, 78, full).at[100] };
  row('200 to nothing', a.m, 'm', 70, 92.8, 'hpa', 'M', 1);
  row('100 to nothing', b.m, 'm', 22, 32, 'the same, by speed squared', 'J', 1);
  row('at 250 it slows at', a.fast, 'g', 2, 2.5, 'brief', 'M');
  row('at 100', b.slow, 'g', 1.5, 1.7, 'brief', 'M');
  row('the ABS gets, of what the tyres have', 100 * a.eff, '%', 90, 100, 'nhtsa', 'M', 1);
  row('of the stop, the front brakes do', 100 * a.share, '%', 55, 78, 'no figure found', 'J', 0);
  /* no ABS and a foot that comes down slowly: which end lets go first */
  for (const kmh of [240, 100]) {
    const c = stop(spec, kmh / 3.6, off, (t) => t * 0.45);
    row(`without it, from ${kmh} the front lets go first`, c.locked && c.locked.which === 'front' ? 1 : 0, '', 1, 1, 'road car rules', 'M', 0);
  }
  /* what the pads can hold, against what the tyres can at 250 */
  const q = 0.5 * 1.22 * (250 / 3.6) ** 2;
  const load = spec.mass * G + q * (spec.downF + spec.downR);
  row('the pads hold, of what the tyres can at 250', (spec.brake / spec.tyreR) / (load * spec.gripF * (spec.stopX || 1)), 'x', 0.8, 1.5, 'the foot is never short', 'J');
}

/* ------------------------------------------------ the engine and the wind */

function drive(spec, real) {
  const m = make(spec);
  m.aids.tc = 1;
  m.reset({ speed: 0 });
  const I = input();
  I.throttle = 1;
  let given = 0;
  let took = 0;
  let hundred = 0;
  let two = 0;
  for (let t = 0; t < 70; t += DT) {
    m.step(DT, I);
    if (t > 5 && t < 25) {
      given += Math.max(0, m.driveT) * ((m.wheels[2].omega + m.wheels[3].omega) / 2) * DT;
      took += (m.wheels[2].fx + m.wheels[3].fx) * m.speed * DT;
    }
    hundred ||= m.speed > 100 / 3.6 ? t : 0;
    two ||= m.speed > 200 / 3.6 ? t : 0;
  }
  row('what the wheels push with, of what the shaft gave', took / given, 'x', 0.9, 1, 'nothing for nothing', 'M', 3);
  if (real) {
    const C = spec.torque;
    let hp = 0;
    for (let r = C[0][0]; r < spec.redline; r += 50) {
      const i = Math.max(1, C.findIndex((p) => p[0] >= r));
      const t = C[i - 1][1] + ((C[i][1] - C[i - 1][1]) * (r - C[i - 1][0])) / (C[i][0] - C[i - 1][0]);
      hp = Math.max(hp, (t * r) / 7127);
    }
    row('horsepower', hp, 'hp', 500, 570, 'makers', 'M', 0);
    row('0 to 100', hundred, 's', 2.8, 4, 'makers, by power and weight', 'J');
    row('0 to 200', two, 's', 8.4, 10.4, 'makers, by power and weight', 'J');
    row('flat out', m.speed * 3.6, 'km/h', 270, 295, 'makers', 'M', 0);
    const q = 0.5 * 1.22 * (250 / 3.6) ** 2;
    row('the wings hold it down at 250 with', (q * (spec.downF + spec.downR)) / G, 'kg', 800, 1300, 'no figure found', 'J', 0);
    row('and for each of drag there is, of that', (spec.downF + spec.downR) / spec.cda, 'x', 2.5, 4, 'no figure found', 'J', 1);
  }
}

/* Energy: a car thrown sideways with nothing driving it only slows. */
function nothing(spec) {
  let worst = -1;
  for (const [v, r, brake, hand] of [[30, 3, 0, 0], [45, -2, 0.3, 0], [18, 4, 0, 1], [60, 0.6, 1, 0]]) {
    const m = make(spec);
    m.reset({ speed: v });
    m.yawRate = r;
    const I = input();
    I.clutch = 1;
    I.brake = brake;
    I.hand = hand;
    const e = () => 0.5 * spec.mass * (m.vx ** 2 + m.vz ** 2) + 0.5 * spec.inertia * m.yawRate ** 2 + m.wheels.reduce((a, w) => a + 0.5 * spec.wheelI * w.omega ** 2, 0);
    const first = e();
    let was = first;
    for (let i = 0; m.speed > 0.5 && i < 480 * 12; i += 1) {
      m.step(DT, I);
      if (i % 48 === 47) {
        const now = e();
        worst = Math.max(worst, (now - was) / first);
        was = now;
      }
    }
  }
  row('thrown sideways, speed out of nothing', Math.max(0, worst) * 1000, '/1000', 0, 0.5, 'nothing for nothing', 'M', 3);
}

/* ------------------------------------------------------------------ heat */

/* Four laps on a set that starts cold, driven as well as the best rival can:
 * what the four treads are at once they are up to it, and when that was. */
function heat(id) {
  pick('gtring');
  const race = new Race({
    laps: 9, level: 0, bots: 1, seed: 5, field: [{ car: id, k: 0 }],
  });
  const c = race.cars[0];
  c.bot.pace = 1;
  c.bot.who = DRIVERS[0];
  c.bot.swing = 0;
  const at = [];
  const most = [];
  let ready = 0;
  while (c.lap < 4 && race.t < 330) {
    race.step(1 / 60);
    race.events.length = 0;
    const T = mean([...c.tyres.at]);
    if (!ready && c.model.wheels.every((w) => w.warm > 0.99)) {
      ready = race.t;
    }
    if (c.lap >= 3) {
      at.push(T);
      most.push(Math.max(...c.tyres.at));
    }
  }
  most.sort((a, b) => a - b);
  row('cold tyres are ready after', ready / c.best, 'laps', 0.6, 2.5, 'what drivers say', 'J', 1);
  row('and then the four treads are at', mean(at), 'C', 75, 100, 'hankook', 'M', 0);
  row('the hottest of them, nearly always under', most[Math.floor(most.length * 0.95)], 'C', 80, 125, 'hankook', 'M', 0);
}

const asked = opt('cars') || 'gt';
const list = asked === 'gt' ? GT3_ORDER : (asked === 'drift' ? Object.keys(DRIFT_CARS) : asked.split(','));
for (const id of list) {
  const spec = GT3_CARS[id] || DRIFT_CARS[id];
  const real = !!GT3_CARS[id];
  car = id;
  console.log(spec.name || id);
  tyres(spec, real);
  springs(spec, real);
  weight(spec, real);
  road(spec, real);
  brakes(spec, real);
  drive(spec, real);
  nothing(spec);
  if (real) {
    heat(id);
  }
}
if (opt('json')) {
  writeFileSync(opt('json'), JSON.stringify(out, null, 1));
}
console.log(`\n${rows - bad} of ${rows} in their bands`);
process.exit(bad ? 1 : 0);
