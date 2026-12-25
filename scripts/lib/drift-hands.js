/*
 * drift-hands.js: pretend people for the drift cars. The bots of
 * src/game/drift/bot.js know the road by heart and answer it at once, so they
 * prove that a car can be driven and nothing about whether a person can. These
 * are as late as a person, see what a person sees and hold what a person
 * holds: four keys, a pad's thumb and triggers, or a steering wheel.
 *
 * WHAT ONE SEES, sixty times a second and `late` seconds after it was so: the
 * road where they look, half a second or so ahead, and how far aside of the
 * way they are going it is; the posts and boxes painted on the road as far as
 * they look; the tightest of the bends they can see and how far off it is,
 * judged with a mistake of their own; how far round the car hangs; the dial.
 * None of them has a plan of the road, a line round it or a speed for it.
 *
 * GOOD is somebody who has played for some evenings: brakes for a bend, throws
 * it in on the lever, holds a deep slide, looks where they are going. IMPROVER
 * is the same person in their first hour: later, judging worse, asking for
 * less and lifting late. NEW holds the gas and presses towards the road.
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

import { at, find } from '../../src/game/drift/course.js';
import { CABINET, Help, eased, rimAsks } from '../../src/game/drift/help.js';
import { Hold, MOST, foot } from '../../src/game/drift/hold.js';

const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));

/*
 * late    from seeing to doing, s
 * wrong   how far out a bend's speed and an angle are judged, a share
 * angle   how far round they want it, of what somebody good does
 * marks   how much of the way to the painted marks they aim
 * look    how far ahead they look, of what somebody good does
 * brakes  whether they brake for a bend at all
 */
export const PEOPLE = {
  good: {
    late: 0.2, wrong: 0.05, angle: 1, marks: 0.8, look: 1, brakes: true, dare: 0.98,
  },
  improver: {
    late: 0.28, wrong: 0.13, angle: 0.8, marks: 0.45, look: 0.85, brakes: true, dare: 0.92,
  },
  new: {
    late: 0.25, wrong: 0.2, angle: 0.8, marks: 0, look: 0.75, brakes: false, dare: 1,
  },
};

/*
 * How a pair of hands goes about it, found by practice: tried over a dozen
 * roads and the three cars until the marks stopped going up, once for each
 * thing there is to hold.
 */
export const WAYS = {
  keys: {
    lat: 10.322, stop: 5.877, l0: 3.882, lv: 0.261, miss: 0.556, gas: 0.498, soon: 0.209, more: 0.042, less: 0.045, back: 0.237, see: 3.485, clip: 0.529, zone: 0.733, lift: 0.24, brake: 1.566, thr: 0.329, over: 0.192, angle: 0.692, look: 1.04,
  },
  'keys alone': {
    lat: 6.565, stop: 8.889, l0: 3.181, lv: 1.063, miss: 0.453, gas: 0.512, soon: 0.123, more: 0.045, less: 0.093, back: 0.18, see: 5.662, clip: 1.586, zone: 1.362, lift: 0.304, brake: 0.969, thr: 0.237, over: 0.165, angle: 0.762, look: 1.1,
  },
  pad: {
    lat: 8.276, stop: 5.754, l0: 3.906, lv: 0.984, miss: 0.322, gas: 0.623, soon: 0.218, more: 0.045, less: 0.069, back: 0.262, see: 4.96, clip: 0.551, zone: 1.63, lift: 0.6, brake: 1.394, thr: 0.34, over: 0.286, angle: 0.587, look: 1.073,
  },
  'pad alone': {
    lat: 8.276, stop: 5.754, l0: 3.906, lv: 0.984, miss: 0.322, gas: 0.623, soon: 0.195, more: 0.045, less: 0.052, back: 0.262, see: 4.96, clip: 0.765, zone: 1.63, lift: 0.6, brake: 1.357, thr: 0.322, over: 0.286, angle: 0.587, look: 1.1,
  },
  wheel: {
    lat: 7.799, stop: 3.298, l0: 4.394, lv: 0.899, miss: 0.464, gas: 0.441, soon: 0.209, more: 0.528, less: 0.586, back: 0.837, see: 4.666, clip: 0.426, zone: 0.8, lift: 0.645, brake: 1.291, thr: 0.323, over: 0.091, angle: 0.816, look: 0.795,
  },
};

/* what comes up a rim and a seat is answered sooner than what is seen, s */
const FELT = 0.12;

export class Person {
  constructor(C, { who = 'good', kind = 'keys', help = false, seed = 1 } = {}) {
    this.C = C;
    const like = kind === 'mouse' ? 'pad' : kind;
    this.w = WAYS[help ? like : `${like} alone`] || WAYS[like];
    this.who = PEOPLE[who];
    this.kind = kind;
    this.mode = help;
    this.help = this.mode ? new Help(C) : null;
    this.hold = new Hold();
    this.input = {
      throttle: 0, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0, most: this.mode === true || kind === 'wheel' ? 0 : MOST,
    };
    this.on = { i: -1, s: 0, d: 0 };
    this.p = {};
    this.q = {};
    this.seen = [];
    this.felt = [];
    this.hand = null;
    this.dice = (seed * 7919 + 17) >>> 0;
    this.slow = [0, 0, 0];
    this.t = 0;
    this.lookT = 0;
    this.st = 0;
    this.gas = 0;
    this.stop = 0;
    this.throwT = 0;
    this.rest = 0;
    this.key = 0;
    this.stuck = 0;
    this.lost = false;
    this.act = {
      steer: 0, gas: 1, brake: 0, hand: 0,
    };
  }

  /* the same dice for the same seed, or no check could be run twice */
  roll() {
    this.dice = (Math.imul(this.dice, 1664525) + 1013904223) >>> 0;
    return this.dice / 2147483648 - 1;
  }

  /* What there is to see from this seat, now. */
  look(car) {
    const { C, on, p, q, who, w } = this;
    find(C, car.x, car.z, on);
    const v = car.speed;
    const end = (s) => (C.closed ? s : Math.min(C.length - 1, s));
    /* the bend: the tightest thing that can be seen, by what it asks now */
    const far = 14 + v * 2;
    let ask = 99;
    let bendAt = 99;
    let dir = 0;
    let turn = 0;
    for (let m = -2; m < far; m += 2) {
      if (!C.closed && on.s + m > C.length - 1) {
        break;
      }
      let k = 0;
      for (let g = -4; g <= 4; g += 4) {
        k += C.k[C.wrap(Math.round((on.s + m + g) / C.ds))] / 3;
      }
      const a = Math.abs(k);
      /* a long sweep is no bend to slide, but it has a speed of its own */
      if (a > 1 / 160) {
        /* a wall that leans in is seen to, and it takes more speed */
        const bank = C.lean ? Math.max(0, 9.81 * C.lean[C.wrap(Math.round((on.s + m) / C.ds))] * Math.sign(k)) * 0.8 : 0;
        const ok = Math.sqrt((w.lat + bank) / a);
        const now = Math.sqrt(ok * ok + 2 * w.stop * Math.max(0, m - 3));
        if (now < ask) {
          ask = now;
        }
        if (a > 1 / 70 && bendAt === 99) {
          bendAt = m;
          dir = Math.sign(k);
        }
        if (Math.sign(k) === dir && m < bendAt + 40) {
          turn += a * 2;
        }
      }
    }
    /* where they look, and what is painted there */
    const see = on.s + w.see + v * (this.w.look * who.look);
    let d = 0;
    let near = 22;
    for (const m of C.marks) {
      const s = m.kind === 'clip' ? m.s : m.s0 + m.len * 0.5;
      let t = s - see;
      if (C.closed) {
        t -= Math.round(t / C.length) * C.length;
      }
      if (Math.abs(t) < near) {
        near = Math.abs(t);
        d = m.d * who.marks * (1 - near / 22) * (m.kind === 'clip' ? w.clip : w.zone);
      }
    }
    at(C, end(see), d, p);
    const dx = p.x - car.x;
    const dz = p.z - car.z;
    const L = Math.sqrt(dx * dx + dz * dz) || 1;
    const sp = Math.max(1, v);
    /* aside of the way it is going, and of the way it points, right positive */
    const way = v > 2 ? Math.atan2(-dx * car.vz + dz * car.vx, dx * car.vx + dz * car.vz) : 0;
    const nose = Math.atan2(-dx * car.hz + dz * car.hx, dx * car.hx + dz * car.hz);
    at(C, on.s, 0, q);
    return {
      v, way, nose, L, d: on.d, across: (-car.vx * q.hz + car.vz * q.hx), out: Math.abs(on.d) > C.half + 0.8,
      angle: -car.slip, yaw: car.yawRate, turning: car.held / sp, ask, bendAt, dir, turn, need: 2 * Math.sin(clamp(way, -1.3, 1.3)) * v * v / L,
      facing: car.hx * q.hx + car.hz * q.hz,
    };
  }

  /* What they do about what they saw: the hands they mean. */
  decide(e) {
    const { who, act, w } = this;
    const [n0, n1, n2] = this.slow;
    const ask = e.ask * who.dare * (1 + n0 * who.wrong);
    const angle = e.angle + n1 * who.wrong * 0.6;
    let over = e.v - ask;
    /* a bend is here, or half a second off */
    const bend = e.bendAt < w.l0 + e.v * w.lv ? e.dir : 0;
    act.brake = 0;
    act.gas = 1;
    act.hand = 0;
    act.want = 0;
    if (who === PEOPLE.new) {
      /* gas, and towards the road: nothing else is known to them */
      const err = e.nose + n1 * 0.05;
      act.steer = this.kind === 'keys' ? (err > 0.13 ? 1 : (err < -0.13 ? -1 : 0)) : clamp(err * 2.2, -1, 1);
      return;
    }
    if (this.mode === true) {
      /* the help brakes, throws and holds: their part is when */
      act.steer = bend || (e.way > 0.12 ? 1 : (e.way < -0.12 ? -1 : 0));
      return;
    }
    /* what brakes for them is let do it */
    if (this.mode === 'half') {
      over = Math.min(over, 0.5);
    }
    if (over > w.lift) {
      act.gas = 0;
    }
    if (over > w.brake) {
      act.brake = clamp(over * w.over, 0.3, 1);
    }
    const slide = bend * angle;
    if (bend) {
      const size = clamp(e.turn / 1.2, 0.6, 1);
      /* going wide wants more angle and less gas, cutting in the other way */
      const miss = clamp((bend * (e.need - e.turning * e.v)) / 9, -1.2, 1.2);
      const want = clamp((this.w.angle * who.angle) * size + w.miss * miss, -0.35, 0.95);
      act.want = want * bend;
      if (slide < 0.24 && e.v > 7 && this.rest <= 0 && over < 3.5 && e.turn > 0.35 && miss > -0.35) {
        this.throwT = w.thr;
        this.rest = 1.1;
      }
      if (slide > 0.34) {
        this.throwT = 0;
      }
      if (slide > 0.15) {
        /* the gas holds it: feathered for the speed and the line */
        act.gas = over > 2.2 ? 0 : clamp(0.85 - miss * w.gas - Math.max(0, over) * 0.25 - Math.max(0, slide - want) * 0.8, 0, 1);
        if (over < 3 && act.brake < 0.6) {
          act.brake = 0;
        }
      }
    } else {
      act.gas = Math.min(act.gas, clamp(1 - (Math.abs(angle) - 0.12) * 3, 0.1, 1));
      this.throwT = 0;
    }
    if (this.throwT > 0) {
      act.hand = 1;
      act.gas = 0.8;
      act.brake = 0;
    }
    const held = bend && (slide > 0.12 || this.throwT > 0);
    if (this.kind === 'keys') {
      if (held) {
        /* what it will be by the time a finger has moved */
        const up = bend * act.want - bend * (angle + (e.yaw - e.turning) * w.soon);
        act.steer = up > (this.key === bend ? -w.less : w.more) ? bend : (up < -w.back ? -bend : 0);
      } else {
        const err = Math.abs(angle) > 0.2 ? e.way * 0.8 : e.nose * 0.6 + e.way * 0.4 + n1 * 0.02;
        /* tapped, and let go before it is where it was wanted */
        act.steer = Math.abs(err) > 0.05 ? Math.sign(err) * (Math.abs(err) > 0.16 || this.t % 0.3 < 0.1 ? 1 : 0) : 0;
      }
      this.key = act.steer;
      this.tap(act);
    } else if (this.kind === 'pad' || this.kind === 'mouse') {
      if (held) {
        const x = (Math.abs(act.want) - 0.26 - 0.26 * (act.gas - 0.6)) / 0.79;
        act.steer = Math.abs(act.want) < 0.14 ? 0 : Math.sign(act.want) * clamp(x + n2 * who.wrong, 0.05, 1);
      } else {
        act.steer = clamp((Math.abs(angle) > 0.2 ? e.way : e.nose) * 2 + n2 * 0.05, -1, 1);
      }
      if (this.kind === 'mouse') {
        /* the pedals are keys, whatever it is that steers */
        this.tap(act);
      }
    }
  }

  /* A key is tapped for as much of the time as there is pedal wanted. */
  tap(act) {
    const on = (this.t % 0.26) / 0.26;
    act.gas = act.gas > 0.9 ? 1 : (act.gas > 0.08 && on < act.gas ? 1 : 0);
    act.brake = act.brake > 0.85 ? 1 : (act.brake > 0.1 && on < act.brake ? 1 : 0);
  }

  /* What they do with what is in their hands, as the game reads it. */
  hands(dt, car) {
    const { who, act } = this;
    this.t += dt;
    this.lookT -= dt;
    this.throwT -= dt;
    this.rest -= dt;
    if (this.lookT <= 0) {
      this.lookT += 1 / 60;
      for (let i = 0; i < 3; i += 1) {
        /* a mistake is made for half a second or so, and not anew each look */
        this.slow[i] += (this.roll() * 5.5 - this.slow[i]) * 0.035;
      }
      this.seen.push(this.look(car));
      this.felt.push({ angle: -car.slip, yaw: car.yawRate - car.held / Math.max(1, car.speed) });
      if (this.felt.length > FELT * 60) {
        this.hand = this.felt.shift();
      }
      while (this.seen.length > who.late * 60) {
        this.now = this.seen.shift();
      }
      if (this.now) {
        this.decide(this.now);
      }
    }
    const ask = this.ask || (this.ask = {});
    ask.steer = 0;
    ask.throttle = act.gas;
    ask.brake = act.brake;
    ask.hand = act.hand;
    if (this.kind === 'keys' || this.kind === 'mouse') {
      this.gas = foot(this.gas, act.gas, dt, 'gas');
      this.stop = foot(this.stop, act.brake, dt, 'brake');
      ask.throttle = this.gas;
      ask.brake = this.stop;
    } else {
      /* a foot and a trigger take a tenth of a second from end to end */
      this.gas += clamp(act.gas - this.gas, -10 * dt, 10 * dt);
      this.stop += clamp(act.brake - this.stop, -10 * dt, 8 * dt);
      ask.throttle = this.gas;
      ask.brake = this.stop;
    }
    if (this.kind === 'wheel' && this.mode === true) {
      /* a rim that is only asked with, turned at two and a half turns a second */
      const at0 = this.wheelAt || 0;
      this.wheelAt = at0 + clamp(act.steer * CABINET - at0, -15 * dt, 15 * dt);
      ask.steer = rimAsks(this.wheelAt);
    } else if (this.kind === 'wheel') {
      this.rim(dt, car, ask);
    } else if (this.kind === 'keys') {
      const to = this.mode === true ? eased(car, act.steer) : act.steer;
      const rate = to === 0 || to * this.st < 0 ? 9 : 4.6;
      this.st += clamp(to - this.st, -rate * dt, rate * dt);
      ask.steer = this.st;
    } else {
      this.st += clamp(act.steer - this.st, -8 * dt, 8 * dt);
      ask.steer = this.st;
    }
    return ask;
  }

  /* And what the car is given for it, as src/game/drift/drive.js has it. `lead`
   * is the car it chases, for the help, which was told of it with chase(). */
  drive(dt, car, lead = null) {
    const { input: I } = this;
    const ask = this.hands(dt, car);
    const whole = this.kind === 'keys';
    car.aids.abs = this.kind === 'wheel' && !this.mode ? 0 : 1;
    if (this.kind === 'wheel' && !this.mode) {
      Object.assign(I, ask);
    } else if (this.mode === true) {
      Object.assign(I, this.help.step(dt, car, ask, lead));
    } else if (this.mode === 'half') {
      if (this.kind === 'wheel') {
        ask.steer = rimAsks(ask.rim);
      }
      Object.assign(I, this.help.half(dt, car, ask, this.hold, whole));
    } else {
      Object.assign(I, ask, { steer: this.hold.step(dt, car, ask, whole) });
    }
    this.stuck = car.speed < 1.2 && this.t > 2 ? this.stuck + dt : 0;
    this.lost = this.stuck > 1.6 || (this.now && this.now.facing < -0.2 && car.speed < 4);
    return I;
  }

  /*
   * A WHEEL. In a slide the rim runs through their hands to where the front
   * tyres are going, at once, as the wheel's own caster has it, and what they
   * put on top of that is late like everything else.
   */
  rim(dt, car, ask) {
    const { act } = this;
    const e = this.now;
    const f = this.hand;
    const lock = car.spec.lock;
    const rack = car.rack();
    let to = 0;
    if (e && f) {
      const go = Math.atan2(car.v + car.yawRate * car.a, Math.max(car.u, 1.5));
      const sliding = clamp((Math.abs(f.angle) - 0.08) / 0.14, 0, 1);
      const grip = clamp((e.nose * 0.6 + e.way * 0.4 + this.slow[2] * 0.01) * 0.4 - f.yaw * 0.12, -0.25, 0.25);
      const held = clamp(go * this.w.back, -lock, lock) + clamp(((act.want || 0) - f.angle) * this.w.more - f.yaw * this.w.less, -0.5, 0.5);
      to = clamp(grip + (held - grip) * sliding, -lock, lock) * rack;
    }
    const at0 = this.wheelAt || 0;
    this.wheelAt = at0 + clamp(to - at0, -15 * dt, 15 * dt);
    ask.rim = this.wheelAt;
    ask.steer = this.wheelAt / (rack * lock);
  }
}
