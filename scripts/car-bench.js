/*
 * car-bench.js: the drift cars beside the real ones.
 *
 *   npm run bench:drift
 *
 * The check (npm run check:drive) says that the game can be played. This says
 * whether it is a car. Each row is a number a real drift car is known by, what
 * ours does, and the band the real ones are in; a row out of its band fails
 * the run. Where the bands come from:
 *
 *   a steady slide   Stanford's MARTY, a car that holds a drift by itself and
 *           was measured doing it: 40 degrees of slide between 25 and 45 km/h
 *           on circles of 7 to 20 metres (Goh, Goel and Gerdes, "Toward
 *           automated vehicle control beyond the stability limits"). A tyre
 *           that holds a g is good for a little more than that on the largest
 *           of them, so its band there is the root of what grip times radius
 *           comes to, for 0.75 to 1.05 of a g.
 *   the car Formula Drift's rules: 1225 kg on the widest tyre and less on a
 *           narrower one, tyres of 200 treadwear, which hold about a g and a
 *           bit. Its cars steer to between 55 and 75 degrees at the wheels.
 *   the rim a road or a race car's rack through a quick ratio: heaviest just
 *           before the tyre is, lighter past it, and with the caster of a
 *           drift car (5 to 12 degrees) it turns itself into the slide faster
 *           than hands can, which is why they let it run. How fast and how
 *           far has no table to look up: those two bands are a judgement,
 *           and a drift driver's hands on a real base outrank them.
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
import { Wheel } from '../src/input/wheel.js';
import { FakeBase, fakeNavigator } from './fakewheel.js';

const DEG = 180 / Math.PI;
const G = 9.81;
const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
let bad = 0;
let rows = 0;
function row(name, v, from, to, unit = '', places = 1) {
  const ok = v >= from && v <= to;
  rows += 1;
  bad += ok ? 0 : 1;
  console.log(`  ${ok ? 'ok  ' : 'OUT '} ${name.padEnd(50)} ${v.toFixed(places).padStart(8)} ${unit.padEnd(5)} ${from} to ${to}`);
}
const hands = () => ({
  throttle: 0, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0, rim: null, gear: null,
});

/* A slide held on a circle of R metres at `angle` degrees by somebody who can:
 * the rim to hold the angle, the gas to hold the circle. */
function steady(spec, R, angle) {
  const c = new CarModel(spec);
  c.aids.steer = 0;
  c.auto = false;
  const b = angle / DEG;
  let to = Math.sqrt(0.85 * G * R);
  c.reset({ speed: to, gear: 2 });
  c.vx = Math.cos(b) * to;
  c.vz = -Math.sin(b) * to;
  c.yawRate = to / R;
  for (const i of [2, 3]) {
    c.wheels[i].omega = (to * 1.6) / spec.tyreR;
  }
  c.wEngine = c.wheels[2].omega * c.ratio();
  const I = hands();
  I.rim = -b * 0.7 * c.rack();
  let trim = 0;
  let px = c.vx;
  let pz = c.vz;
  const sum = { n: 0, v: 0, r: 0, steer: 0, slip: 0, gas: 0 };
  for (let i = 0; i < 14 * 480; i += 1) {
    const slip = -c.slip;
    if (c.speed < 2 || slip > 1.6 || slip < -0.2) {
      return null;
    }
    trim = clamp(trim + (slip - b) * 0.002, -0.5, 0.5);
    const ask = -slip * 0.75 - (slip - b) * 1.3 - (c.yawRate - c.speed / R) * 0.45 - trim;
    const turn = 17 * CAR_STEP;
    I.rim += clamp(clamp(ask, -spec.lock, spec.lock) * c.rack() - I.rim, -turn, turn);
    I.throttle = clamp(0.55 + (to - c.speed) * 0.35, 0.05, 1);
    if (i % 48 === 0) {
      const V = c.speed;
      const k = (px * c.vz - pz * c.vx) / (V * V) / (48 * CAR_STEP) / V;
      px = c.vx;
      pz = c.vz;
      to = i > 480 ? clamp(to + (k * R - 1) * 0.25, 3, 60) : to;
    }
    c.step(CAR_STEP, I);
    if (i > 7 * 480) {
      sum.n += 1;
      sum.v += c.speed;
      sum.r += c.yawRate;
      sum.steer += c.steerAt;
      sum.slip += slip;
      sum.gas += I.throttle;
    }
  }
  const m = (k) => sum[k] / sum.n;
  return {
    kmh: m('v') * 3.6, R: m('v') / m('r'), steer: -m('steer') * DEG, slip: m('slip') * DEG, g: (m('v') * m('r')) / G, gas: m('gas'),
  };
}

for (const spec of Object.values(DRIFT_CARS)) {
  console.log(`\n${spec.name}`);
  const c = new CarModel(spec);
  c.aids.steer = 0;
  const I = hands();
  row('its weight with somebody in it', spec.mass, 1100, 1350, 'kg', 0);
  row('its engine', Math.max(...spec.torque.map(([rpm, nm]) => (nm * rpm * 2 * Math.PI) / 60)) / 745.7, 350, 600, 'hp', 0);
  row('how far its wheels steer', spec.lock * DEG, 55, 75, 'deg', 0);

  /* away, with a foot that feels for the tyre */
  c.auto = true;
  c.reset({});
  let t = 0;
  while (c.speed < 100 / 3.6 && t < 20) {
    const slip = Math.max(c.wheels[2].slipR, c.wheels[3].slipR);
    I.throttle = slip > 0.12 ? Math.max(0.2, 1 - (slip - 0.12) * 5) : 1;
    c.step(CAR_STEP, I);
    t += CAR_STEP;
  }
  row('100 km/h from a stand', t, 4.5, 7, 's');
  c.reset({ speed: 100 / 3.6 });
  c.aids.abs = 1;
  Object.assign(I, { throttle: 0, brake: 1 });
  let d = 0;
  while (c.speed > 0.5) {
    c.step(CAR_STEP, I);
    d += c.speed * CAR_STEP;
  }
  row('and to a stand from it, at the tyres\' best', d, 29, 38, 'm');
  c.aids.abs = 0;

  /* the rim wound on slowly at 80 */
  c.reset({ speed: 22 });
  I.brake = 0;
  let most = 0;
  let mostAt = 0;
  let g = 0;
  let gAt = 0;
  let after = 0;
  for (let deg = 0; deg <= 55 && g - c.accY / G < 0.05; deg += 0.05) {
    I.rim = deg / DEG;
    I.throttle = clamp((22 - c.speed) * 0.5, 0, 1);
    for (let k = 0; k < 4; k += 1) {
      c.step(CAR_STEP, I);
    }
    if (-c.rim > most) {
      most = -c.rim;
      mostAt = deg;
    }
    if (c.accY / G > g) {
      g = c.accY / G;
      gAt = deg;
      after = -c.rim;
    }
  }
  row('what it holds in a bend at 80 km/h', g, 1, 1.25, 'g', 2);
  row('the rim at its heaviest there', most, 7, 14, 'Nm');
  row('which comes before the grip runs out, by', gAt - mostAt, 2, 25, 'deg', 0);
  row('and it is lighter when it does, by', 100 * (1 - after / most), 8, 60, '%', 0);

  console.log('  a slide held on a circle');
  for (const [R, angle, lo, hi] of [[7, 40, 25, 33], [12, 40, 33, 42], [20, 40, 43, 52]]) {
    const s = steady(spec, R, angle);
    if (!s) {
      row(`${angle} degrees on ${R} m`, 0, lo, hi, 'km/h');
      continue;
    }
    row(`${angle} degrees on ${R} m, held to ${s.slip.toFixed(0)} on ${s.R.toFixed(1)}: its speed`, s.kmh, lo, hi, 'km/h');
    row('  steered the other way', s.steer, 15, 45, 'deg', 0);
    row('  on the gas, with some left', 100 * s.gas, 30, 85, '%', 0);
  }

  /* let go of the rim in the middle of a slide: 0.07 kg m2 of rim on its own */
  for (const slide of [30, 40]) {
    c.auto = false;
    c.reset({ speed: 20, gear: 3 });
    c.vx = Math.cos(slide / DEG) * 20;
    c.vz = -Math.sin(slide / DEG) * 20;
    c.yawRate = 0.5;
    let rim = 0;
    let w = 0;
    let quick = 0;
    let way = 0;
    for (let i = 0; i < 480 * 2.5; i += 1) {
      I.rim = rim;
      I.throttle = 0.3;
      c.step(CAR_STEP, I);
      w += ((c.rim - 0.25 * w - 0.25 * Math.tanh(w * 4)) / 0.07) * CAR_STEP;
      rim = clamp(rim + w * CAR_STEP, -spec.rim, spec.rim);
      quick = Math.max(quick, Math.abs(w));
      way = Math.min(way, rim);
    }
    row(`let go of at ${slide} degrees: the rim runs`, -way * DEG, 180, 450, 'deg', 0);
    row('  at up to', quick * DEG, 600, 1800, 'deg/s', 0);
    row('  and the slide has caught itself', Math.abs(c.slip * DEG), 0, 5, 'deg');
  }
}

/* A rim of a real base let go of at speed, straight on: a wheel and its game
 * are a loop, and a loop with a picture's delay in it can shake itself. */
console.log('\nlet go of at speed, on a 12 Nm Simagic base');
const BINDS = {
  steer: { dev: 'hid:3670:501', axis: 0, way: 1 },
  gas: { dev: 'hid:3670:501', axis: 1, from: 0.97, to: -0.97 },
  brake: { dev: 'hid:3670:501', axis: 2, from: 0.97, to: -0.97 },
};
for (const [kmh, most] of [[100, 1.5], [140, 5]]) {
  for (const fps of [30, 60, 144]) {
    const base = new FakeBase('simagic', { nm: 12 });
    const time = { t: 1000 };
    const wheel = new Wheel({ get: () => ({ binds: BINDS, strength: 1 }), set: () => {} }, { navigator: fakeNavigator([base], {}), now: () => time.t, page: null });
    await wheel.wake();
    const m = new CarModel(DRIFT_CARS.r32);
    m.auto = true;
    m.reset({ speed: kmh / 3.6 });
    const I = hands();
    base.hands = (b) => (4 / DEG - b.angle) * 60 - b.rate * 2;
    let next = 0;
    let lo = 9;
    let hi = -9;
    for (let t = 0; t < 4000; t += 1) {
      if (t === 800) {
        base.hands = null;
      }
      time.t += 1;
      base.tick();
      await null;
      await null;
      if (t >= next) {
        next += 1000 / fps;
        I.rim = wheel.read().steer * m.rack() * m.spec.lock;
        I.throttle = clamp(0.3 + (kmh / 3.6 - m.speed) * 0.4, 0, 1);
        for (let k = 0; k < Math.round(1 / fps / CAR_STEP); k += 1) {
          m.step(CAR_STEP, I);
        }
        wheel.setLock(m.rack() * m.spec.lock * DEG);
        wheel.push(m.rim, m.rimK);
        if (t > 2800) {
          lo = Math.min(lo, base.angle);
          hi = Math.max(hi, base.angle);
        }
      }
    }
    row(`${kmh} km/h, ${fps} pictures a second: the rim wanders`, (hi - lo) * DEG, 0, most, 'deg');
  }
}

console.log(`\n${rows - bad} of ${rows} in their band`);
process.exit(bad ? 1 : 0);
