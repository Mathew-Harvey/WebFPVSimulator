/*
 * hold.js: a slide held at an angle, for hands that have no wheel in them.
 *
 * On a key, a stick or a thumb on glass the angle used to be a switch: the
 * car's own help ran every slide out to the same forty odd degrees, a stick a
 * tenth over the same as one hard over, and letting go of everything took four
 * seconds to come straight. The marks for angle were out of the driver's
 * hands. Here how far the stick is over IS the angle: a touch of it a small
 * slide, all of it a deep one, the gas a few degrees more or less, and with
 * the gas shut the car comes straight in a second. A key is all or nothing,
 * so what it does is wind the angle out for as long as it is down, and it
 * runs back when it is let go: tapped, it stays where it is.
 *
 * It steers and nothing else. What starts a slide is still the lever, the gas
 * or the weight of the car, and what ends one badly is still too much of any.
 * A real wheel is the driver's own and never comes through here.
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
 *
 *
 *   new Hold()
 *     step(dt, car, ask, whole, bend, lane)
 *                                 the steering for this step, -1 to 1. `ask` is
 *                                 the hands' { steer, throttle, brake, hand },
 *                                 `whole` that steer is a key or a thumb that
 *                                 is only ever all of it. The last two are for
 *                                 a driver with some help (Halfway in
 *                                 ./help.js): `bend` which way the bend the car
 *                                 is in goes, 1, -1 or 0, and `lane` how much
 *                                 further round, rad, keeps it on the road
 *     reset()
 *     MOST                        for the car's input.most: how far out the
 *                                 car's own help lets this take it, rad
 */

import { gripOf } from '../../car/carmodel.js';

const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));

/* the least and the most angle a stick asks for, and what the gas adds from
 * shut to flat, rad: 15, 60 and 15 degrees */
const LEAST = 0.26;
const FULL = 1.05;
const GAS = 0.26;
/* a key: how fast the angle winds out under it and runs back without it, gas
 * on and gas shut, and against it, rad/s, and as far as it goes: a whole key
 * that went to the stick's sixty was a spin for anybody who leaned on it. The
 * further out it is the slower it winds and the quicker it runs back, so a key
 * down half of the time is half of the angle and not all of it */
const OUT = 2;
const EASE = 0.75;
const BACK = 0.5;
const MORE = 1.2;
const SHUT = 1.1;
const OVER = 3.4;
const LIFT = 1.4;
/* how long the gas takes to be felt in the angle, s */
const SETTLE = 0.2;
const KEY_MOST = 0.9;
/* With help, in a bend: the other way takes the angle off this fast, rad/s,
 * and leaves this much of it. The nose of a car in a slide points at the
 * inside of the bend, and what somebody new does about that is press the other
 * way: it threw the car across the road, gripping, and off the outside. */
const TRIM = 1.1;
const KEEP = 0.3;
/*
 * STEERED LIKE A CAR, a car answers at once: turned, the nose goes round and
 * the front wheels meet more and more of the road from the side they are
 * turned to, so what they were turned in with dies away as the turn builds.
 * The car's own help undoes that. It turns the wheels off the way they are
 * going, so a stick held still is the same bite for ever and the nose winds
 * up to its turn over half a second and more. Gripping, then, a stick or a key
 * is given at once what the wheels will have been turned to once the turn is
 * there, and the help's own damping, which is for a slide, is given back. How
 * much of each: QUICK. Measured by ../../../scripts/car-transient.js.
 */
const QUICK = 0.85;
/* less of it for a key, which is all of the stick whatever was meant */
const QUICK_KEY = 0.35;
const G = 9.81;
/* where the front axle will be going, off straight ahead, when a turn asked
 * for by `x` of the stick has come, rad, and how fast it is turning then */
const turn = { go: 0, rate: 0 };
function comes(s, x, reach, v) {
  const front = s.gripF * gripOf(Math.min(1, (Math.abs(x) * reach) / s.peakF), 1, 1);
  const share = Math.min(0.92, front / (s.gripR * 1.02));
  /* what the back tyres will be sliding at to hold that: gripOf turned round */
  let q = share / 1.5;
  for (let i = 0; i < 4; i += 1) {
    q = (share + 0.5 * q * q * q) / 1.5;
  }
  const side = share * s.gripR * 1.02 * G;
  turn.go = Math.sign(x) * ((side * s.wheelbase) / (v * v) - q * s.peakR);
  turn.rate = side / v;
  return turn;
}

/* from being steered like a car to being held in a slide, rad */
const FROM = 0.1;
const TO = 0.24;

export const MOST = 1.0;

/*
 * A PEDAL UNDER A KEY, or a thumb on glass: down is all of it and up is none,
 * and between the two a foot takes a moment. So a key that is tapped is a
 * pedal half way down, for whoever wants that, and one that is held is flat
 * before they have noticed. /s, on and off.
 */
const FOOT = { gas: [6, 8], brake: [4, 9] };
export function foot(at, to, dt, pedal) {
  const [on, off] = FOOT[pedal];
  return at + clamp(to - at, -off * dt, on * dt);
}

export class Hold {
  constructor() {
    this.reset();
  }

  reset() {
    this.want = 0;
    /* the gas as the angle takes it: a key is down or up, and the front wheels
     * went from side to side with every tap of it */
    this.gas = 0;
  }

  /* The stick with what is said over QUICK on top of it, `on` of it. */
  lead(car, x, hand, on, quick) {
    const s = car.spec;
    const v = car.speed;
    if (on <= 0 || v < 6) {
      return x;
    }
    const reach = s.steerSlow + (s.steerFast - s.steerSlow) * clamp((v - 5) / 25, 0, 1);
    const go = Math.atan2(car.v + car.yawRate * car.a, Math.max(car.u, 1.5));
    const more = x * car.yawRate > 0 ? 1 - 0.45 * Math.abs(x) : 1;
    const damp = (car.yawRate - car.held / v) * s.steerDamp * more * (1 - 0.8 * hand);
    const to = comes(s, x, reach, v);
    let add = (to.go - go) * s.caster + damp;
    if (add * x > 0) {
      /* once it is turning as fast as that, more of it is not the turn on its
       * way: it is the tail, and the help has that */
      add *= clamp((1.05 - (car.yawRate * Math.sign(x)) / Math.max(0.01, to.rate)) / 0.3, 0, 1);
    }
    return clamp(x + (quick * on * clamp((v - 6) / 4, 0, 1) * add) / reach, -1, 1);
  }

  step(dt, car, ask, whole, bend = 0, lane = 0) {
    const x = clamp(ask.steer, -1, 1);
    const size = Math.abs(x);
    const angle = -car.slip;
    const v = car.speed;
    /* a car that is not sliding is steered: less of the lock at speed */
    const plain = x * (1 - 0.3 * clamp((v - 14) / 26, 0, 1)) * (whole ? 1 - 0.6 * clamp((Math.sign(x) * angle - 0.5) / 0.4, 0, 1) : 1);
    if (v < 4 || car.gear < 0 || Math.abs(angle) > 1.7) {
      this.want = angle;
      return plain;
    }
    const grip = this.lead(car, plain, ask.hand || 0, 1 - clamp((Math.abs(angle) - 0.05) / 0.12, 0, 1), whole ? QUICK_KEY : QUICK);
    const gas = clamp(ask.throttle, 0, 1);
    this.gas += (gas - this.gas) * Math.min(1, dt / SETTLE);
    if (whole) {
      const trims = bend !== 0 && x * bend < -0.05 && angle * bend > 0.12;
      const to = trims ? bend * KEEP : (size > 0.05 ? Math.sign(x) * KEY_MOST : 0);
      const against = to * this.want < 0;
      const far = Math.min(1, Math.abs(this.want) / KEY_MOST);
      const rate = trims ? TRIM : against ? OVER : (to !== 0 ? OUT * (1 - EASE * far) : BACK + MORE * far + SHUT * (1 - clamp(gas / 0.4, 0, 1)));
      this.want += clamp(to - this.want, -rate * dt, rate * dt);
    } else {
      this.want = size > 0.04 ? Math.sign(x) * (LEAST + (FULL - LEAST) * size) : 0;
      if (bend !== 0 && x * bend < -0.04 && angle * bend > 0.12) {
        this.want = bend * KEEP * (1 - size * 0.5);
      }
    }
    const sliding = clamp((Math.abs(angle) - FROM) / (TO - FROM), 0, 1);
    if (sliding === 0) {
      if (whole) {
        /* the slide it goes into starts from where the car is */
        this.want = clamp(this.want, -0.35, 0.35);
      }
      return grip;
    }
    const want = (this.want === 0 ? 0 : this.want + Math.sign(this.want) * GAS * (this.gas - 0.6)) + lane;
    /* straighter is asked for faster with the gas shut */
    const in1 = Math.abs(want) < Math.abs(angle) || want * angle < 0;
    const come = in1 ? 2.6 + LIFT * (1 - clamp(gas / 0.4, 0, 1)) : 2.6;
    const miss = clamp(want - angle, -0.6, 0.6);
    const rate = car.held / Math.max(v, 4) + miss * come;
    const held = clamp((rate - car.yawRate) * 0.9 + (want - angle) * 0.45, -1, 1);
    return grip + (held - grip) * sliding;
  }
}
