/*
 * car-transient.js: what a car does on the way from one thing to another.
 *
 *   node scripts/car-transient.js [--car=r32,e82,v8,tengu...] [--trace=flick]
 *                                 [--model: the measured cars too]
 *                                 [--set=peakR:0.12,diff.preload:300]
 *
 * scripts/car-bench.js asks what a car settles to. A driver does not feel
 * that. They feel how long the nose takes to come after the hands, whether
 * the weight goes over before the grip does, how a slide is thrown from one
 * side to the other and what the rim does in their hands on the way. Each row
 * here is one of those, and the band it should be in.
 *
 * WHERE THE BANDS COME FROM. FROM, below, names each. Some are measured: a car's
 * yaw answers a step of the wheel in a tenth to a quarter of a
 * second and its side force a little after (the ISO 7401 test, on sports
 * cars), the yaw's own frequency at 80 to 100 km/h is one to two and a half
 * a second, and a tyre rolls a third to half a metre before most of its side
 * force is there. The rest, marked J and est, are a judgement: what is seen and
 * timed in film of competition drifting, and what a driver says they feel. A
 * real driver on a real wheel outranks all of those.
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
import { Hold, MOST } from '../src/game/drift/hold.js';

const DEG = 180 / Math.PI;
const G = 9.81;
const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
const arg = (n) => (process.argv.find((a) => a.startsWith(`--${n}=`)) || '').split('=')[1];
const ALL = { ...DRIFT_CARS, ...GT3_CARS };
const WANT = arg('car') ? arg('car').split(',') : Object.keys(ALL);
const TRACE = arg('trace');
/* --set=peakR:0.12,diff.preload:300 tries a number without writing it down */
for (const q of (arg('set') || '').split(',').filter(Boolean)) {
  const [k, v] = q.split(':');
  const [one, two] = k.split('.');
  for (const id of WANT) {
    ALL[id] = two ? { ...ALL[id], [one]: { ...ALL[id][one], [two]: Number(v) } } : { ...ALL[id], [one]: Number(v) };
  }
}
let bad = 0;
let rows = 0;
/* where a row's band is from. The first four were measured by somebody; the
 * last is ours, and is marked as an estimate wherever it is printed */
const FROM = {
  I: 'ISO 7401 step and sine steer, the range printed for sports cars',
  S: 'Goh and Gerdes, AVEC 2018; stiffness from Righetti et al. 2024',
  E: 'Velenis et al., Control Engineering Practice 2011',
  T: 'tyre belt tests to 90 degrees, Transportation Research Board, 1976',
  A: 'arithmetic: what the weights, lengths and forces must come to',
  J: 'estimate: film of competition drifting, set ups on sale, what drivers say',
};
const used = new Set();
const tidy = (n) => String(Math.round(n * 1000) / 1000);
function row(name, v, from, to, unit = '', places = 1, why = 'J') {
  const ok = v >= from && v <= to;
  rows += 1;
  bad += ok ? 0 : 1;
  used.add(why);
  console.log(`  ${ok ? 'ok  ' : 'OUT '} ${why} ${why === 'J' ? 'est' : '   '} ${name.padEnd(62)} ${(Number.isFinite(v) ? v.toFixed(places) : 'never').padStart(8)} ${unit.padEnd(6)} ${tidy(from)} to ${tidy(to)}`);
}
const hands = () => ({
  throttle: 0, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0, rim: null, gear: null,
});
const bare = (spec, speed, gear = 0) => {
  const c = new CarModel(spec);
  Object.assign(c.aids, { steer: 0, abs: 0, tc: 0, esc: 0 });
  c.auto = false;
  c.reset({ speed, gear: gear || c.gearFor(speed) });
  return c;
};
/* the foot that holds a speed */
const cruise = (c, to) => clamp(0.12 + (to - c.speed) * 0.5, 0, 1);

/* ------------------------------------------------------------------ */
/* The hands of somebody on a wheel: a rim with its own weight, pushed by
 * what the car says and by arms that see 0.12 s late, are no stronger than
 * arms and can let it run. `ask(c)` is the angle of the front wheels wanted,
 * `grip` how tightly it is held, N m a radian. */
export class Arms {
  constructor(c) {
    this.rim = 0;
    this.w = 0;
    this.late = [];
    this.c = c;
    this.most = 0;
    this.worked = 0;
  }

  step(want, grip) {
    this.late.push([want, grip]);
    const [a, g] = this.late.length > 58 ? this.late.shift() : this.late[0];
    const c = this.c;
    const full = c.spec.rim || 7.85;
    const to = clamp(a * c.rack(), -full, full);
    let t = clamp((to - this.rim) * g - this.w * g * 0.09, -22, 22);
    this.worked += Math.abs(t) * CAR_STEP;
    t += c.rim - 0.25 * this.w - 0.25 * Math.tanh(this.w * 4);
    this.w += (t / 0.07) * CAR_STEP;
    this.rim += this.w * CAR_STEP;
    if (Math.abs(this.rim) > full) {
      this.rim = Math.sign(this.rim) * full;
      this.w *= -0.1;
    }
    this.most = Math.max(this.most, Math.abs(this.w));
    return this.rim;
  }
}

/* -------------------- the nose after the hands ---------------------- */
function step(spec, kmh, g) {
  const v = kmh / 3.6;
  /* the angle that gives `g`, found by winding on */
  let c = bare(spec, v);
  const I = hands();
  let rim = 0;
  while (c.accY / G < g && rim < 6) {
    rim += 0.0008;
    I.rim = rim;
    I.throttle = cruise(c, v);
    c.step(CAR_STEP, I);
    c.step(CAR_STEP, I);
  }
  c = bare(spec, v);
  I.rim = 0;
  for (let i = 0; i < 480; i += 1) {
    I.throttle = cruise(c, v);
    c.step(CAR_STEP, I);
  }
  const T = [];
  for (let i = 0; i < 480 * 2.5; i += 1) {
    /* the whole of it in a tenth of a second, as the test has it */
    I.rim = rim * Math.min(1, i / 48);
    I.throttle = cruise(c, v);
    c.step(CAR_STEP, I);
    T.push([i * CAR_STEP - 0.05, c.yawRate, c.accY / G, c.roll, (c.wheels[3].load - c.wheels[2].load), c.slip]);
  }
  const end = (k) => T.slice(-240).reduce((a, q) => a + q[k], 0) / 240;
  const at = (k, part) => {
    const e = end(k) * part;
    const q = T.find((p) => (e >= 0 ? p[k] >= e : p[k] <= e));
    return q ? q[0] : NaN;
  };
  const top = (k) => T.reduce((a, q) => Math.max(a, q[k]), -9) / end(k);
  return {
    yaw: at(1, 0.9), side: at(2, 0.9), roll: at(3, 0.9), load: at(4, 0.9), over: (top(1) - 1) * 100, end: end(2), rollMax: Math.abs(end(3)) * DEG,
  };
}

/* A THUMB, through what the game does for one (../src/game/drift/hold.js):
 * some of the stick at once for a second and a bit, and then let go. */
function thumb(spec, kmh, x) {
  const v = kmh / 3.6;
  const c = new CarModel(spec);
  c.auto = true;
  c.reset({ speed: v });
  const h = new Hold();
  const I = hands();
  I.most = MOST;
  const ask = { steer: 0, throttle: 0, brake: 0, hand: 0 };
  const T = [];
  for (let i = 0; i < 480 * 2.5; i += 1) {
    const to = i >= 240 && i < 816 ? x : 0;
    ask.steer += clamp(to - ask.steer, -8 * CAR_STEP, 8 * CAR_STEP);
    ask.throttle = cruise(c, v);
    I.throttle = ask.throttle;
    I.steer = h.step(CAR_STEP, c, ask, false);
    c.step(CAR_STEP, I);
    T.push(c.yawRate * DEG);
  }
  const end = T[800];
  return { yaw: (T.findIndex((q, i) => i > 240 && q >= end * 0.9) - 240) * CAR_STEP, left: Math.abs(T[816 + 240]) };
}

/* how much more of the wheel each g wants than the bend's own shape does, deg
 * at the front wheels for each g: over nought the car runs wide of its own
 * accord and is steady at any speed, under it there is a speed past which it
 * will not go straight by itself */
function gradient(spec) {
  const v = 100 / 3.6;
  const at = (g) => {
    const c = bare(spec, v);
    const I = hands();
    let rim = 0;
    let sum = 0;
    let kap = 0;
    for (let i = 0; i < 480 * 8; i += 1) {
      rim += clamp((g - c.accY / G) * 0.3 - (c.yawRate * c.speed - c.accY) * 0.01, -0.5, 0.5) * CAR_STEP;
      I.rim = rim;
      I.throttle = cruise(c, v);
      c.step(CAR_STEP, I);
      if (i > 480 * 6) {
        sum += c.steerAt / 960;
        kap += c.yawRate / c.speed / 960;
      }
    }
    return sum - kap * spec.wheelbase;
  };
  return ((at(0.4) - at(0.1)) / 0.3) * DEG;
}

/* a sine on the rim: how much later the yaw is, and how much of it is left */
function sine(spec, kmh, hz, amp) {
  const v = kmh / 3.6;
  const c = bare(spec, v);
  const I = hands();
  let s = 0;
  let k = 0;
  let sy = 0;
  let ky = 0;
  const n = Math.round(480 * (3 / hz));
  for (let i = 0; i < n + 960; i += 1) {
    const p = 2 * Math.PI * hz * i * CAR_STEP;
    I.rim = amp * Math.sin(p);
    I.throttle = cruise(c, v);
    c.step(CAR_STEP, I);
    if (i >= 960) {
      s += c.yawRate * Math.sin(p);
      k += c.yawRate * Math.cos(p);
      sy += c.accY * Math.sin(p);
      ky += c.accY * Math.cos(p);
    }
  }
  return { gain: (2 * Math.hypot(s, k)) / n / amp, late: -Math.atan2(k, s) * DEG, sideLate: -Math.atan2(ky, sy) * DEG };
}

/* a bend held at a share of the grip, and then the foot comes off, or the
 * brake goes on: how far the nose comes in and whether it goes round */
function inBend(spec, kmh, g, then) {
  const v = kmh / 3.6;
  const c = bare(spec, v);
  const I = hands();
  let rim = 0;
  for (let i = 0; i < 480 * 5; i += 1) {
    rim += clamp((g - c.accY / G) * 0.4, -0.6, 0.6) * CAR_STEP * 3;
    I.rim = rim;
    I.throttle = cruise(c, v);
    c.step(CAR_STEP, I);
  }
  const k0 = c.yawRate / c.speed;
  const s0 = c.slip;
  Object.assign(I, then);
  let most = 0;
  let tight = 0;
  for (let i = 0; i < 480 * 1.2; i += 1) {
    c.step(CAR_STEP, I);
    most = Math.max(most, Math.abs(c.slip - s0));
    tight = Math.max(tight, c.yawRate / Math.max(c.speed, 4) / k0);
  }
  return { slip: most * DEG, tight: (tight - 1) * 100 };
}

/*
 * A DRIVER THROWING IT FROM SIDE TO SIDE, on a wheel. They point the front
 * wheels down the road the car is going and lean on the difference: with the
 * slide where they want it they hold, on the way across they open their
 * hands. The gas goes down with the angle and lifts for the change.
 */
export const DRIVER = {
  kp: 1, lead: 0.5, into: 0.25, until: 0.4, grip: 14, open: 6, gas: 0.4, kg: 0.6,
};
export function flick(spec, kmh, angle, show, D = DRIVER) {
  const v = kmh / 3.6;
  const c = bare(spec, v, 3);
  const A = new Arms(c);
  const I = hands();
  const T = [];
  let side = 1;
  let held = 0;
  const change = [];
  let asked = 0;
  let t = 0;
  let spun = false;
  let thrown = false;
  let first = true;
  for (let i = 0; i < 480 * 14 && change.length < 5; i += 1) {
    t = i * CAR_STEP;
    const b = -c.slip * side;
    const to = angle / DEG;
    const since = t - asked;
    const go = c.speed > 3 ? Math.atan2(c.v + c.yawRate * c.a, Math.max(2, c.u)) : 0;
    const path = c.speed > 3 ? c.held / c.speed : 0;
    /* thrown in until it is plainly going, seen a quarter of a second
     * ahead as anybody who does this sees it, then held by the angle */
    const soon = b + (c.yawRate - path) * side * D.lead;
    if (since < 0.05) {
      thrown = false;
    } else if (soon > to * D.until || since > 0.6) {
      thrown = true;
    }
    let want;
    let grip = 14;
    if (!thrown) {
      want = go + side * D.into;
      grip = 9;
    } else {
      want = go + side * (to - soon) * D.kp;
      grip = b < to * 0.5 ? D.open : D.grip;
    }
    I.rim = A.step(clamp(want, -spec.lock, spec.lock), grip);
    I.throttle = since < 0.25 ? 0.05 : clamp(D.gas + clamp((to - soon) * D.kg, -0.3, 0.3) + (v - c.speed) * 0.12, 0.15, 1);
    I.clutch = first && since > 0.3 && since < 0.4 ? 1 : 0;
    c.step(CAR_STEP, I);
    if (Math.abs(c.slip) > 1.45) {
      spun = true;
      break;
    }
    held = b > to * 0.8 ? held + CAR_STEP : 0;
    if (held > 0.55 || (t - asked > 3.2)) {
      change.push({ t, took: 0 });
      side = -side;
      first = false;
      asked = t;
      held = 0;
    }
    if (i % 24 === 0) {
      T.push([t, -c.slip * DEG, c.yawRate * DEG, c.steerAt * DEG, A.w * DEG, c.roll * DEG, c.speed * 3.6, I.throttle, c.wheels[2].omega * spec.tyreR * 3.6, c.wheels[3].omega * spec.tyreR * 3.6]);
    }
  }
  if (show) {
    console.log('    t   slide    yaw  steer   rim/s  roll  km/h  gas  wheels');
    for (const q of T) {
      console.log(q.map((n, k) => n.toFixed([2, 0, 0, 0, 0, 1, 0, 2, 0, 0][k]).padStart(6)).join(' '));
    }
  }
  /* from four fifths of one angle to four fifths of the other */
  const took = [];
  for (let k = 1; k < change.length; k += 1) {
    const from = change[k - 1].t;
    const s0 = Math.sign((T.find((q) => q[0] >= from) || T[0])[1]);
    let last = from;
    let there = NaN;
    for (const q of T) {
      if (q[0] >= from && q[0] < change[k].t) {
        if (q[1] * s0 > angle * 0.8 && Number.isNaN(there)) {
          [last] = q;
        }
        if (Number.isNaN(there) && q[1] * s0 < -angle * 0.8) {
          [there] = q;
        }
      }
    }
    took.push(there - last);
  }
  const ok = took.filter(Number.isFinite);
  return {
    spun, n: ok.length, took: ok.reduce((a, q) => a + q, 0) / (ok.length || 1), yaw: Math.max(...T.map((q) => Math.abs(q[2]))), rim: A.most * DEG, over: Math.max(...T.map((q) => Math.abs(q[1]))) - angle, roll: Math.max(...T.map((q) => Math.abs(q[5]))),
  };
}

/* a bend at three quarters of the grip in third, the clutch in for a tenth
 * and out with the foot down: the back has to go, and at once */
function kick(spec, clutch) {
  const v = 70 / 3.6;
  const c = bare(spec, v, 3);
  const I = hands();
  let rim = 0;
  for (let i = 0; i < 480 * 4; i += 1) {
    rim += clamp((0.75 - c.accY / G) * 0.4, -0.6, 0.6) * CAR_STEP * 3;
    I.rim = rim;
    I.throttle = cruise(c, v);
    c.step(CAR_STEP, I);
  }
  let when = NaN;
  let spin = 0;
  const s0 = c.slip;
  for (let i = 0; i < 480 * 1.2; i += 1) {
    I.throttle = 1;
    I.clutch = clutch && i < 58 ? 1 : 0;
    c.step(CAR_STEP, I);
    spin = Math.max(spin, c.wheels[2].slide, c.wheels[3].slide);
    if (Number.isNaN(when) && Math.abs(c.slip - s0) > 10 / DEG) {
      when = i * CAR_STEP - (clutch ? 0.12 : 0);
    }
  }
  return { when, spin, slip: Math.abs(c.slip) * DEG };
}

/* the lever, on the way into a bend at 90: the wheel goes in, and the lever
 * comes up a quarter of a second behind it, which is how it is done. (It was
 * pulled with the car already settled in the bend, half way round before the
 * lever was touched.) */
function lever(spec) {
  const v = 25;
  const c = bare(spec, v, 3);
  const I = hands();
  let rim = 0;
  for (let i = 0; i < 480 * 0.25; i += 1) {
    rim = Math.min(1.4, rim + 5 * CAR_STEP);
    I.rim = rim;
    I.throttle = 0.1;
    c.step(CAR_STEP, I);
  }
  const was = c.speed;
  let when = NaN;
  let i = 0;
  let quick = 0;
  let lock = NaN;
  for (; i < 480 * 2; i += 1) {
    rim = Math.min(1.4, rim + 5 * CAR_STEP);
    I.rim = rim;
    I.throttle = 0;
    /* an arm takes a seventh of a second to pull one up */
    I.hand = i < 240 ? Math.min(1, i / 70) : 0;
    c.step(CAR_STEP, I);
    quick = Math.max(quick, Math.abs(c.yawRate));
    if (Number.isNaN(lock) && c.wheels[2].omega + c.wheels[3].omega < 2) {
      lock = i * CAR_STEP;
    }
    if (Math.abs(c.slip) > 30 / DEG) {
      when = i * CAR_STEP;
      break;
    }
  }
  return { when, lock, lost: (was - c.speed) * 3.6, quick: quick * DEG };
}

/* the lever alone, straight on at 60: what the back pair can do by itself */
function drag(spec) {
  const c = bare(spec, 60 / 3.6, 0);
  const I = hands();
  I.clutch = 1;
  I.hand = 1;
  for (let i = 0; i < 480; i += 1) {
    c.step(CAR_STEP, I);
  }
  return (60 / 3.6 - c.speed) / G;
}

/* THE FOOT BRAKE, from 100 with nothing else touched: how far it takes, how
 * hard at its best, which pair stops turning first when the pedal has no
 * help, and what the front pair gains in weight over what it must. */
function stop(spec) {
  const c = bare(spec, 100 / 3.6);
  c.aids.abs = 1;
  const I = hands();
  for (let i = 0; i < 240; i += 1) {
    I.throttle = cruise(c, 100 / 3.6);
    c.step(CAR_STEP, I);
  }
  const still = c.wheels[0].load + c.wheels[1].load;
  I.throttle = 0;
  I.brake = 0.45;
  let shift = 0;
  let hard = 0;
  let n = 0;
  for (let i = 0; i < 480; i += 1) {
    c.step(CAR_STEP, I);
    if (i > 240 && i < 440) {
      shift += c.wheels[0].load + c.wheels[1].load - still;
      hard += -c.accX;
      n += 1;
    }
  }
  /* what the air was pressing with goes with the speed, so it is taken off */
  const must = ((hard / n) * spec.mass * spec.cg) / spec.wheelbase;
  const d = bare(spec, 100 / 3.6);
  d.aids.abs = 1;
  I.brake = 1;
  let far = 0;
  let best = 0;
  let tenth = 0;
  while (d.speed > 0.3 && far < 200) {
    d.step(CAR_STEP, I);
    far += d.speed * CAR_STEP;
    /* over a tenth of a second, as an instrument in a car has it */
    tenth += (-d.accX / G - tenth) * CAR_STEP * 10;
    best = d.speed > 3 ? Math.max(best, tenth) : best;
  }
  const e = bare(spec, 100 / 3.6);
  let first = 0;
  let press = 0;
  for (let i = 0; i < 480 * 3 && !first; i += 1) {
    I.brake = Math.min(1, i / 700);
    press = I.brake * 100;
    e.step(CAR_STEP, I);
    first = e.wheels[0].omega < 1 ? 1 : (e.wheels[2].omega < 1 ? -1 : 0);
  }
  return { far, best, first, press, gain: (100 * shift) / n / must };
}

/* a bend held: what goes from the inside wheels to the outside ones, over what
 * the weight, its height and the track say has to */
function over(spec) {
  const c = bare(spec, 22);
  const I = hands();
  let rim = 0;
  let got = 0;
  let g = 0;
  for (let i = 0; i < 480 * 6; i += 1) {
    rim += clamp((0.7 - c.accY / G) * 0.3, -0.5, 0.5) * CAR_STEP * 3;
    I.rim = rim;
    I.throttle = cruise(c, 22);
    c.step(CAR_STEP, I);
    if (i > 480 * 5) {
      const W = c.wheels;
      got += ((W[0].load - W[1].load) * spec.trackF) / 2 + ((W[2].load - W[3].load) * spec.trackR) / 2;
      g += c.accY;
    }
  }
  return (100 * Math.abs(got)) / Math.abs(g * spec.mass * spec.cg);
}

/*
 * A TYRE A LONG WAY PAST ITS BEST, which is where a drift car lives. The car is
 * set down moving at an angle with its wheels turning as asked, given one step,
 * and the back tyre's force is read over the weight on it: what it would do on
 * a belt. `spin` is the tread's speed over the road's.
 */
function belt(spec, deg, spin = null, k = 2) {
  const v = 20;
  const c = bare(spec, v, 3);
  const b = deg / DEG;
  c.vx = Math.cos(b) * v;
  c.vz = Math.sin(b) * v;
  c.yawRate = 0;
  const w = c.wheels[k];
  for (let i = 0; i < 4; i += 1) {
    c.wheels[i].omega = ((spin === null ? Math.cos(b) : spin) * v) / spec.tyreR;
    c.wheels[i].lag = -Math.sin(b) / Math.max(Math.cos(b), spin || 0, 0.05);
  }
  c.step(1e-6, hands());
  return { side: Math.abs(w.fy) / w.load, along: w.fxNow / w.load };
}
function best(spec, k) {
  let top = { side: 0, deg: 0 };
  for (let d = 0.5; d < 40; d += 0.25) {
    const { side } = belt(spec, d, null, k);
    if (side > top.side) {
      top = { side, deg: d };
    }
  }
  return top;
}

/*
 * THE GAS IN A SLIDE. Held on a wheel at 35 degrees, then a fifth more or a
 * fifth less of the pedal with the hands kept where they are: more gas has to
 * open the angle and less has to close it, soon enough to feel and not so
 * soon that it is a switch.
 */
function pedal(spec, by) {
  const angle = 35 / DEG;
  const v = 16;
  const c = bare(spec, v, 2);
  c.vx = Math.cos(angle) * v;
  c.vz = -Math.sin(angle) * v;
  c.yawRate = 0.55;
  for (const k of [2, 3]) {
    c.wheels[k].omega = (v * 1.5) / spec.tyreR;
  }
  c.wEngine = c.wheels[2].omega * c.ratio();
  const I = hands();
  I.rim = -angle * 0.7 * c.rack();
  let trim = 0;
  let gas = 0.55;
  const drive = () => {
    const slip = -c.slip;
    const ask = -slip * 0.75 - (slip - angle) * 1.3 - (c.yawRate - (c.held || 8) / c.speed) * 0.35 - trim;
    trim = clamp(trim + (slip - angle) * 0.002, -0.5, 0.5);
    const turn = 14 * CAR_STEP;
    I.rim += clamp(clamp(ask, -spec.lock, spec.lock) * c.rack() - I.rim, -turn, turn);
  };
  for (let i = 0; i < 480 * 5; i += 1) {
    drive();
    gas = clamp(0.5 + (v - c.speed) * 0.2, 0.1, 1);
    I.throttle = gas;
    c.step(CAR_STEP, I);
  }
  if (Math.abs(-c.slip - angle) > 0.12) {
    return { at: -c.slip * DEG, half: NaN, one: NaN };
  }
  const s0 = -c.slip;
  const g0 = I.throttle;
  let half = NaN;
  for (let i = 0; i < 480; i += 1) {
    I.throttle = clamp(g0 + by, 0, 1);
    c.step(CAR_STEP, I);
    if (i === 240) {
      half = (-c.slip - s0) * DEG;
    }
  }
  return { at: s0 * DEG, gas: g0, half, one: (-c.slip - s0) * DEG };
}

/*
 * OUR MODEL GIVEN SOMEBODY ELSE'S CAR. Two research cars were driven in a
 * steady slide with instruments on them and their numbers printed. Put those
 * cars' weights, lengths and grip into the model, have it hold the same angle
 * on the same circle, and it should go as fast, turn as fast and be steered
 * as far as they were.
 *
 *   MARTY    Stanford's electric DeLorean: 1700 kg, 2385 kg m2, 1.392 and
 *            1.008 m, 0.45 m high, 1.6 m wide, 38 degrees of lock (Goh and
 *            Gerdes, "A Controller for Automated Drifting Along Complex
 *            Trajectories", AVEC 2018, table 1), its axles 75 and 275 kN a
 *            radian and their grip 0.95 and 0.85 (as Righetti et al. fitted
 *            them, 2024). Measured: 40 degrees at 25 km/h on 7 m and at 45
 *            on 20.
 *   ESCORT   a rally school's 1980 Ford Escort on dirt, an expert driving:
 *            850 kg, 1400 kg m2, 1.5 and 0.9 m, 0.5 m high (Velenis et al.,
 *            "Steady-state drifting stabilization of RWD vehicles", Control
 *            Engineering Practice 2011, tables 1 and 2). Measured on 13 m:
 *            8.1 m/s, 31.4 degrees, 35.7 degrees a second, 12.5 of steering.
 */
const OTHERS = {
  marty: {
    ...DRIFT_CARS.r32, name: 'MARTY', mass: 1700, inertia: 2385, wheelbase: 2.4, frontShare: 1.008 / 2.4, trackF: 1.6, trackR: 1.6, cg: 0.45, tyreR: 0.33, wheelI: 3, lock: 38 / DEG,
    gripF: 0.95, gripR: 0.85, peakF: (1.5 * 0.95 * 1700 * G * 0.42) / 75000, peakR: (1.5 * 0.85 * 1700 * G * 0.58) / 275000, peakX: 0.08, floor: 0.88, relax: undefined, stopX: undefined,
  },
  escort: {
    ...DRIFT_CARS.r32, name: 'Escort', mass: 850, inertia: 1400, inertiaP: 1401, inertiaR: 199, wheelbase: 2.4, frontShare: 0.9 / 2.4, trackF: 1.48, trackR: 1.48, cg: 0.5, tyreR: 0.311, wheelI: 0.6, lock: 30 / DEG,
    gripF: 0.6, gripR: 0.6, peakF: 0.45, peakR: 0.45, pumping: 60, peakX: 0.45, floor: 0.95, sensitivity: 0, relax: undefined, stopX: undefined, springF: 30000, springR: 30000, dampF: 2400, dampR: 2400,
  },
};
function holds(spec, R, angle) {
  const c = bare(spec, 8, 2);
  const b = angle / DEG;
  let to = Math.sqrt(0.75 * spec.gripR * G * R);
  c.vx = Math.cos(b) * to;
  c.vz = -Math.sin(b) * to;
  c.yawRate = to / R;
  for (const i of [2, 3]) {
    c.wheels[i].omega = (to * 1.5) / spec.tyreR;
  }
  c.wEngine = c.wheels[2].omega * c.ratio();
  const I = hands();
  I.rim = -b * 0.5 * c.rack();
  let trim = 0;
  const m = { n: 0, v: 0, r: 0, s: 0, b: 0 };
  for (let i = 0; i < 480 * 40; i += 1) {
    const slip = -c.slip;
    if (c.speed < 1.5 || slip > 1.6 || slip < -0.3) {
      return null;
    }
    trim = clamp(trim + (slip - b) * 0.001, -0.5, 0.5);
    const ask = -slip * 0.5 - (slip - b) * 1.6 - (c.yawRate - c.speed / R) * 0.55 - trim;
    const turn = 17 * CAR_STEP;
    I.rim += clamp(clamp(ask, -spec.lock, spec.lock) * c.rack() - I.rim, -turn, turn);
    I.throttle = clamp(0.4 + (to - c.speed) * 0.35, 0.02, 1);
    if (i % 48 === 0 && i > 960) {
      /* what bends the path is the side force over the speed */
      const cv = (c.accY * Math.cos(c.slip) - c.accX * Math.sin(c.slip)) / (c.speed * c.speed);
      to = clamp(to + (cv * R - 1) * 0.12, 2, 40);
    }
    c.step(CAR_STEP, I);
    if (i > 480 * 30) {
      m.n += 1;
      m.v += c.speed;
      m.r += c.yawRate;
      m.s += c.steerAt;
      m.b += slip;
    }
  }
  return {
    v: m.v / m.n, r: (m.r / m.n) * DEG, s: (-m.s / m.n) * DEG, b: (m.b / m.n) * DEG, R: m.v / m.r,
  };
}
if (!process.env.QUIET && (!arg('car') || process.argv.includes('--model'))) {
  console.log('\nour model with a measured car\'s numbers in it');
  for (const [R, kmh] of [[7, 25], [20, 45]]) {
    const q = holds(OTHERS.marty, R, 40) || {};
    row(`MARTY, 40 degrees on ${R} m (held ${(q.b || 0).toFixed(0)} on ${(q.R || 0).toFixed(1)}): its speed`, q.v * 3.6, kmh * 0.9, kmh * 1.1, 'km/h', 1, 'S');
  }
  const q = holds(OTHERS.escort, 13, 31.4) || {};
  row(`the Escort, 31.4 degrees on 13 m (held ${(q.b || 0).toFixed(0)} on ${(q.R || 0).toFixed(1)}): its speed`, q.v, 7.3, 8.9, 'm/s', 2, 'E');
  row('  turning at', q.r, 32, 39.5, 'deg/s', 1, 'E');
  row('  steered the other way by', q.s, 7.5, 17.5, 'deg', 1, 'E');
}

for (const id of process.env.QUIET ? [] : WANT) {
  const spec = ALL[id];
  const race = id in GT3_CARS;
  console.log(`\n${spec.name}`);
  row('it runs wide of its own accord, for each g', gradient(spec), race ? 0.1 : 0.2, race ? 2 : 3, 'deg', 2, 'I');
  const s = step(spec, 80, race ? 0.8 : 0.5);
  row('a step of the wheel at 80: the yaw is there in', s.yaw, race ? 0.05 : 0.08, race ? 0.2 : 0.28, 's', 3, 'I');
  row('  and the side force in', s.side, race ? 0.1 : 0.14, race ? 0.3 : 0.38, 's', 3, 'I');
  row('  after the yaw, by', s.side - s.yaw, 0.03, 0.2, 's', 3, 'I');
  row('  the weight on the back pair in', s.load, race ? 0.1 : 0.14, race ? 0.32 : 0.42, 's', 3, 'I');
  row('  the yaw goes past what it settles to by', s.over, 0, 25, '%', 0, 'I');
  row('  and the body leans, for each g', s.rollMax / s.end, race ? 0.5 : 1.2, race ? 1.4 : 3, 'deg', 2, 'I');
  const a = sine(spec, 80, 0.4, 0.25);
  const b = sine(spec, 80, 1, 0.25);
  const d = sine(spec, 80, 2.5, 0.25);
  row('a sine on the rim, one a second: the yaw is late by', b.late, 5, race ? 40 : 50, 'deg', 0, 'I');
  row('  and the side force by', b.sideLate, 15, 75, 'deg', 0, 'I');
  row('  two and a half a second: the yaw is late by', d.late, 30, race ? 85 : 100, 'deg', 0, 'I');
  row('  and is this much of what a slow one gives', (100 * d.gain) / a.gain, 25, 130, '%', 0, 'I');
  const lift = inBend(spec, 90, race ? 1.2 : 1.05, { throttle: 0 });
  row('the foot off in a bend near the limit: the nose comes in', lift.tight, 3, race ? 40 : 60, '%', 0, 'I');
  row('  and the back steps out by', lift.slip, race ? 0.1 : 0.5, race ? 12 : 35, 'deg', 1, 'J');
  const trail = inBend(spec, 90, race ? 1.0 : 0.75, { throttle: 0, brake: race ? 0.3 : 0.25 });
  row('a little brake in a bend: the nose comes in', trail.tight, 3, 80, '%', 0, 'J');
  if (race) {
    continue;
  }
  for (const kmh of [80, 110]) {
    const p = thumb(spec, kmh, 0.25);
    row(`a quarter of a stick at ${kmh}: the yaw is there in`, p.yaw, 0.08, 0.32, 's', 2, 'J');
    row('  let go of: still turning half a second later at', p.left, 0, 2, 'deg/s', 1, 'J');
  }
  const top = best(spec, 2);
  const nose = best(spec, 0);
  row('the back tyre is at its best at', top.deg, 4, 11, 'deg', 1, 'J');
  row('  and the front at', nose.deg, 5, 13, 'deg', 1, 'J');
  row('  stiffer behind than in front, for what each carries, by', belt(spec, 1, null, 2).side / belt(spec, 1, null, 0).side, 1.1, 2.6, 'times', 2, 'S');
  row('  at 35 degrees, rolling, it still holds this much of its best', (100 * belt(spec, 35).side) / top.side, 75, 100, '%', 0, 'T');
  row('  and right across the road', (100 * belt(spec, 89).side) / top.side, 72, 95, '%', 0, 'T');
  const smoke = belt(spec, 35, 1.6);
  row('  at 35 degrees and spinning 1.6 times the road: sideways', (100 * smoke.side) / top.side, 35, 80, '%', 0, 'J');
  row('  and pushing', (100 * smoke.along) / top.side, 35, 85, '%', 0, 'J');
  for (const [end, k, d, share, hub] of [['front', spec.springF, spec.dampF, spec.frontShare, spec.hubF], ['back', spec.springR, spec.dampR, 1 - spec.frontShare, spec.hubR]]) {
    const m = (spec.mass * share) / 2 - (hub || 0);
    row(`the ${end} on its springs, times a second`, Math.sqrt(k / m) / 2 / Math.PI, 1.7, 3, '', 2, 'J');
    row('  damped, of what would stop it dead', d / (2 * Math.sqrt(k * m)), 0.4, 0.95, '', 2, 'J');
  }
  row('the front wheels turn as far as', spec.lock * DEG, 52, 68, 'deg', 0, 'J');
  const b0 = stop(spec);
  row('the foot brake from 100, the pedal flat: stopped in', b0.far, 33, 42, 'm', 1, 'J');
  row('  at its hardest', b0.best, 0.9, 1.35, 'g', 2, 'J');
  row('  without help the front pair stops turning first (1) and not the back', b0.first, 1, 1, '', 0, 'J');
  row('  with the pedal this far down', b0.press, 60, 95, '%', 0, 'J');
  row('  the front pair gains, of what the arithmetic says it must', b0.gain, 90, 112, '%', 0, 'A');
  row('a bend held at 0.7 g: weight across, of what the arithmetic says', over(spec), 94, 106, '%', 0, 'A');
  row('the lever alone, straight on at 60, slows it at', drag(spec), 0.3, 0.6, 'g', 2, 'J');
  const f = flick(spec, 75, 35, TRACE === 'flick');
  row('thrown from side to side at 75, 35 degrees: times it did', f.spun ? 0 : f.n, 3, 9, '', 0, 'J');
  row('  from one side to the other', f.took, 0.65, 1.4, 's', 2, 'J');
  row('  the body turning at up to', f.yaw, 70, 160, 'deg/s', 0, 'J');
  row('  the rim running at up to', f.rim, 500, 1800, 'deg/s', 0, 'J');
  row('  past the angle asked for by', f.over, -2, 18, 'deg', 0, 'J');
  row('  and the body leaning up to', f.roll, 1.5, 5, 'deg', 1, 'J');
  const k0 = kick(spec, false);
  const k1 = kick(spec, true);
  row('a clutch kick in third at 70: ten degrees out in', k1.when, 0.15, 0.7, 's', 2, 'J');
  row('  sooner than with the foot alone by', (Number.isFinite(k0.when) ? k0.when : 1.2) - k1.when, 0.02, 1.2, 's', 2, 'J');
  const h = lever(spec);
  row('the lever at 90, turning in: thirty degrees out in', h.when, 0.35, 1.1, 's', 2, 'J');
  row('  the back pair stopped in', h.lock, 0.04, 0.3, 's', 2, 'J');
  row('  for this much speed', h.lost, 4, 25, 'km/h', 0, 'J');
  row('  the body turning at up to', h.quick, 45, 160, 'deg/s', 0, 'J');
  const up = pedal(spec, 0.2);
  const down = pedal(spec, -0.25);
  row('a fifth more gas in a slide, hands still: after half a second', up.half, 1, 14, 'deg', 1, 'J');
  row('  and after one', up.one, 3, 40, 'deg', 1, 'J');
  row('a quarter less: after half a second', down.half, -14, -1, 'deg', 1, 'J');
  row('  and after one', down.one, -45, -3, 'deg', 1, 'J');
}
if (!process.env.QUIET) {
  console.log('');
  for (const k of Object.keys(FROM)) {
    if (used.has(k)) {
      console.log(`  ${k}  ${FROM[k]}`);
    }
  }
  console.log(`\n${rows - bad} of ${rows} in their band`);
  process.exit(bad ? 1 : 0);
}
