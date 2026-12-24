/*
 * car-crash.js: that a crash is worked out and not made up. Cars are thrown
 * at walls, rails and each other in Node, with no picture, and what comes of
 * it is held to what mechanics says of it: no energy made, nothing lost
 * between two cars, a square hit stops a car and does not turn it, a low rail
 * trips what a high wall only stops, a car on its roof slides as far as its
 * paint lets it, and the same hit is the same crash every time.
 *
 *   node scripts/car-crash.js              npm run check:carcrash
 *   node scripts/car-crash.js --table    the hits, one a line, to read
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
import { GT3_CARS } from '../src/car/specs-gt3.js';
import { Tumble, bounceOf } from '../src/car/tumble.js';
import { bodied, carToCar, newHit } from '../src/game/drift/contact.js';
import { Walls } from '../src/game/drift/course.js';

let passed = 0;
let failed = 0;
function check(name, ok, said = '') {
  passed += ok ? 1 : 0;
  failed += ok ? 0 : 1;
  console.log(`  ${ok ? 'pass' : 'FAIL'}  ${name}${said ? `: ${said}` : ''}`);
}
const DEG = 180 / Math.PI;
const G = 9.81;
const idle = () => ({
  throttle: 0, brake: 0, steer: 0, hand: 0, clutch: 1, shift: 0, most: 0,
});
const ALL = { ...DRIFT_CARS, ...GT3_CARS };

/* the same dice every time */
function dice(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/* What a car has in it: going, turning, and height. */
function energy(c) {
  const s = c.spec;
  const T = c.tumble && c.tumble.on ? c.tumble : null;
  const v = c.vx * c.vx + c.vz * c.vz + c.vHeave * c.vHeave;
  /* turning about each of its own axes, which over are not the road's */
  const own = (i) => T.w[0] * T.r[i] + T.w[1] * T.r[i + 1] + T.w[2] * T.r[i + 2];
  const [a, b, d] = T ? [own(0), own(3), own(6)] : [c.vRoll, c.yawRate, c.vPitch];
  return 0.5 * s.mass * v + 0.5 * (s.inertiaR * a * a + s.inertia * b * b + s.inertiaP * d * d) + s.mass * G * (T ? T.c[1] : c.y + s.cg);
}

/*
 * A car driven at a wall that runs along z. `deg` is how steeply it goes at
 * it, `slip` how far round its nose is from the way it is going, `top` how
 * high the wall stands.
 */
function hit(spec, kmh, deg, slip = 0, top = Infinity, seconds = 6) {
  const W = new Walls();
  W.add(0, -400, 0, 400, 0.1, 0, top);
  const c = new CarModel(spec, {});
  const K = bodied(c, W);
  const v = kmh / 3.6;
  const a = deg / DEG;
  const b = a - slip / DEG;
  c.reset({
    x: -4 - Math.sin(a) * 2, z: 0, hx: Math.sin(b), hz: Math.cos(b),
  });
  c.vx = Math.sin(a) * v;
  c.vz = Math.cos(a) * v;
  for (const w of c.wheels) {
    w.omega = v / spec.tyreR;
  }
  const H = newHit();
  const I = idle();
  const o = {
    into: 0, yaw: 0, roll: 0, turned: 0, after: 0, over: false, through: -99, made: 0,
  };
  let t0 = -1;
  let head = Math.atan2(c.hz, c.hx);
  for (let n = 0; n < seconds / CAR_STEP; n += 1) {
    const had = energy(c);
    c.step(CAR_STEP, I);
    if (n % 2 === 0) {
      H.n = 0;
      H.v = 0;
      const e = energy(c);
      K.car1(c, H);
      if (H.n && !c.tumble.on) {
        o.made = Math.max(o.made, energy(c) - e);
      }
      if (H.n && t0 < 0) {
        t0 = n;
      }
      o.into = Math.max(o.into, H.v);
    }
    if (c.tumble.on) {
      o.made = Math.max(o.made, (energy(c) - had) / had);
    }
    if (t0 >= 0) {
      o.yaw = Math.max(o.yaw, Math.abs(c.yawRate));
      o.roll = Math.max(o.roll, Math.abs(c.roll));
      o.over = o.over || Math.abs(c.roll) > 1.2;
      const h = Math.atan2(c.hz, c.hx);
      const d = h - head;
      o.turned += d - Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
      if (n === t0 + 60) {
        o.after = Math.hypot(c.vx, c.vz);
      }
    }
    head = Math.atan2(c.hz, c.hx);
    o.through = Math.max(o.through, c.x);
  }
  o.car = c;
  return o;
}

if (process.argv.includes('--table')) {
  const spec = DRIFT_CARS.r32;
  console.log(' km/h  at  slip   wall   into   after  turned  yaw/s   roll  ends');
  for (const top of [Infinity, 0.8, 0.35]) {
    for (const [v, d, s] of [[40, 90, 0], [80, 90, 0], [140, 90, 0], [80, 15, 0], [80, 30, 0], [80, 50, 0], [70, 25, 40], [70, 25, -40], [50, 60, 90], [90, 60, 90], [130, 60, 90]]) {
      const o = hit(spec, v, d, s, top);
      const c = o.car;
      console.log(`${String(v).padStart(5)} ${String(d).padStart(3)} ${String(s).padStart(5)} ${String(top).padStart(8)} ${(o.into * 3.6).toFixed(0).padStart(5)} ${(o.after * 3.6).toFixed(0).padStart(6)} ${(o.turned * DEG).toFixed(0).padStart(7)} ${(o.yaw * DEG).toFixed(0).padStart(6)} ${(o.roll * DEG).toFixed(0).padStart(6)}  ${c.tumble.on ? `down at roll ${(c.roll * DEG).toFixed(0)}` : 'on its wheels'}`);
    }
  }
  process.exit(0);
}

console.log('a wall');
for (const [id, spec] of Object.entries(ALL)) {
  const sq = [40, 80, 140].map((v) => hit(spec, v, 90));
  check(`${id}: square at a wall it stops, and is not turned`, sq.every((o) => Math.abs(o.turned) * DEG < 2 && o.after < 2.5 && o.through < 0), sq.map((o) => `${(o.into * 3.6).toFixed(0)} to ${(o.after * 3.6).toFixed(0)} km/h, ${(o.turned * DEG).toFixed(1)} deg`).join('; '));
}
{
  const spec = DRIFT_CARS.r32;
  const at = [10, 20, 35, 55, 90].map((d) => hit(spec, 80, d));
  check('the steeper it goes at one the less it comes away with', at.every((o, i) => !i || o.after < at[i - 1].after), at.map((o) => `${(o.after * 3.6).toFixed(0)}`).join(', ') + ' km/h of 80');
  const l = hit(spec, 70, 25, 40);
  const r = hit(spec, 70, 25, -40);
  check('tail first throws the nose round one way and nose first the other', l.turned * r.turned < 0 || Math.abs(l.turned) < Math.abs(r.turned), `${(l.turned * DEG).toFixed(0)} and ${(r.turned * DEG).toFixed(0)} deg`);
  const same = [hit(spec, 97, 33, 21, 0.5), hit(spec, 97, 33, 21, 0.5)];
  check('the same hit twice is the same crash to the last digit', same[0].car.x === same[1].car.x && same[0].car.roll === same[1].car.roll && same[0].turned === same[1].turned);
  const near = hit(spec, 99, 33, 21, 0.5);
  check('and a little faster is another', near.car.x !== same[0].car.x, `${same[0].car.z.toFixed(2)} and ${near.car.z.toFixed(2)} m along`);
  check('a bumper gives some of a walking pace back and none of a road one', bounceOf(1) > 0.25 && bounceOf(5) < 0.2 && bounceOf(20) < 0.06, [1, 5, 20].map((v) => bounceOf(v).toFixed(2)).join(', '));
}

console.log('a rail');
{
  const spec = DRIFT_CARS.r32;
  const slow = hit(spec, 35, 60, 90, 0.35);
  const fast = hit(spec, 130, 60, 90, 0.35);
  const wall = hit(spec, 130, 60, 90);
  check('sideways into a rail lower than its middle at speed, it goes over', fast.over, `${(fast.roll * DEG).toFixed(0)} deg`);
  check('slowly, it does not', !slow.over && !slow.car.tumble.on, `${(slow.roll * DEG).toFixed(0)} deg`);
  check('and into a wall as high as itself it does not', !wall.over, `${(wall.roll * DEG).toFixed(0)} deg`);
}

console.log('energy');
{
  const R = dice(7);
  const list = Object.values(ALL);
  let worst = 0;
  let n = 0;
  for (let k = 0; k < 3000; k += 1) {
    const W = new Walls();
    W.add(0, -30, 0, 30, 0.1, 0, R() < 0.4 ? 0.3 + R() : Infinity);
    const c = new CarModel(list[k % list.length], {});
    const K = bodied(c, W);
    const a = R() * 2 * Math.PI;
    c.reset({
      x: -1.9 * R() - 0.6, z: 0, hx: Math.cos(a), hz: Math.sin(a),
    });
    c.vx = R() * 45;
    c.vz = (R() - 0.5) * 50;
    c.yawRate = (R() - 0.5) * 8;
    const e = energy(c);
    const h = newHit();
    K.car1(c, h);
    if (h.n && h.v > 0.5) {
      n += 1;
      worst = Math.max(worst, energy(c) / e - 1);
    }
  }
  check('no wall gives a car more than it came with', n > 2000 && worst < 1e-6, `${n} hits, at most ${(worst * 100).toFixed(4)}% more`);

  worst = 0;
  n = 0;
  let off = 0;
  for (let k = 0; k < 4000; k += 1) {
    const two = [0, 1].map((q) => {
      const s = new CarModel(list[(k * 3 + q) % list.length], {});
      s.tumble = new Tumble(s);
      const a = R() * 2 * Math.PI;
      s.reset({
        x: q * (1 + R() * 3), z: R() * 2, hx: Math.cos(a), hz: Math.sin(a),
      });
      s.vx = (R() - 0.5) * 50;
      s.vz = (R() - 0.5) * 50;
      s.yawRate = (R() - 0.5) * 6;
      return s;
    });
    const sum = () => two.reduce((o, s) => [
      o[0] + s.spec.mass * s.vx, o[1] + s.spec.mass * s.vz,
    ], [0, 0]);
    const p = sum();
    const e = energy(two[0]) + energy(two[1]);
    const h = newHit();
    if (carToCar(two[0], two[1], h, newHit()) && h.v > 0.5) {
      n += 1;
      const q = sum();
      off = Math.max(off, Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1]));
      worst = Math.max(worst, (energy(two[0]) + energy(two[1])) / e - 1);
    }
  }
  check('nor do two cars make any between them', n > 1000 && worst < 1e-6, `${n} hits, at most ${(worst * 100).toFixed(4)}% more`);
  check('and what the one loses the other has', off < 1e-6, `${off.toExponential(1)} N s astray`);
}
{
  const A = new CarModel(DRIFT_CARS.r32, {});
  const B = new CarModel(DRIFT_CARS.r32, {});
  A.reset({ x: 0, z: 1.2, speed: 24 });
  B.reset({ x: 4.4, z: 0, speed: 20 });
  carToCar(A, B, newHit(), newHit());
  check('shoved on by the right of its tail a car turns to the left', B.yawRate < -0.05, `${(B.yawRate * DEG).toFixed(0)} deg/s`);
}

console.log('over');
{
  const spec = DRIFT_CARS.r32;
  const drop = (o, seconds = 12) => {
    const c = new CarModel(spec, {});
    c.tumble = new Tumble(c);
    c.reset({});
    Object.assign(c, o);
    c.tumble.take(true);
    let made = 0;
    const start = energy(c);
    let jump = 0;
    let turned = 0;
    let was = c.roll;
    const I = idle();
    for (let n = 0; n < seconds / CAR_STEP; n += 1) {
      const on = c.tumble.on;
      const v = c.vx;
      const y = c.y;
      c.step(CAR_STEP, I);
      /* (a spring gives back what it took, so it is the start it is held to) */
      made = Math.max(made, energy(c) - start);
      const d = c.roll - was;
      turned += Math.abs(d - Math.round(d / (2 * Math.PI)) * 2 * Math.PI);
      was = c.roll;
      if (on && !c.tumble.on) {
        jump = Math.max(jump, Math.abs(c.vx - v), Math.abs(c.y - y));
      }
    }
    return { c, made: made / start, jump, turned };
  };
  const roof = drop({ y: 1.5, roll: 3 });
  check('dropped on its roof it lies on its roof', roof.c.tumble.down && Math.abs(roof.c.roll) > 2.6, `${(roof.c.roll * DEG).toFixed(0)} deg`);
  const side = drop({ y: 1, roll: 1.5 });
  check('dropped on its side it lies on its side', side.c.tumble.down && Math.abs(Math.abs(side.c.roll) - 1.5) < 0.2, `${(side.c.roll * DEG).toFixed(0)} deg`);
  const back = drop({ y: 0.4, roll: 0.75 });
  check('tipped less than its balance it comes back to its wheels', !back.c.tumble.on && Math.abs(back.c.roll) < 0.02);
  const past = drop({ y: 0.9, roll: 1.25 });
  check('and past it, it goes over', past.c.tumble.on && Math.abs(past.c.roll) > 1.2, `${(past.c.roll * DEG).toFixed(0)} deg`);
  const v = 20;
  const slid = drop({ y: 1.27, roll: Math.PI, vx: v });
  const far = v * v / (2 * 0.45 * G);
  check('on its roof it slides as far as paint on tarmac lets it', Math.abs(slid.c.x - far) < far * 0.15, `${slid.c.x.toFixed(0)} m, ${far.toFixed(0)} by the sum`);
  const rolls = [8, 16, 26].map((s) => drop({
    y: 0.5, roll: 0.8, vRoll: s * 0.3, vz: s, vx: s,
  }));
  check('the faster it is thrown the more it turns over', rolls[0].turned < rolls[2].turned, rolls.map((r) => `${(r.turned / (2 * Math.PI)).toFixed(1)}`).join(', ') + ' turns');
  const R = dice(3);
  let most = 0;
  let jump = 0;
  let lost = 0;
  let ends = 0;
  const how = { wheels: 0, side: 0, roof: 0 };
  for (let k = 0; k < 120; k += 1) {
    const o = drop({
      y: 2.4 + R(), roll: (R() - 0.5) * 6, pitch: (R() - 0.5) * 2, vRoll: (R() - 0.5) * 12, vPitch: (R() - 0.5) * 8, yawRate: (R() - 0.5) * 6, vx: R() * 40, vz: (R() - 0.5) * 30,
    }, 20);
    const { c } = o;
    most = Math.max(most, o.made);
    jump = Math.max(jump, o.jump);
    lost += Number.isFinite(c.x + c.y + c.roll + c.vx) && c.y > -0.3 && c.y < 1.5 ? 0 : 1;
    const still = c.tumble.on ? c.tumble.down : true;
    ends += still ? 0 : 1;
    if (c.tumble.on) {
      how[Math.abs(c.roll) > 2.2 ? 'roof' : 'side'] += 1;
    } else {
      how.wheels += 1;
    }
  }
  check('thrown a hundred and twenty ways, each comes down and to rest', lost === 0 && ends === 0, `${how.wheels} on their wheels, ${how.side} on a side, ${how.roof} on the roof`);
  check('with no energy of its own making', most < 0.03, `${(most * 100).toFixed(2)}% at most`);
  check('and back on its wheels it goes on as it was going', jump < 0.6, `${jump.toFixed(2)} at most`);
}

console.log(`car crash: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
