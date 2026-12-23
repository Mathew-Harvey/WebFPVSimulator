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

  step(dt, car, ask, whole, bend = 0, lane = 0) {
    const x = clamp(ask.steer, -1, 1);
    const size = Math.abs(x);
    const angle = -car.slip;
    const v = car.speed;
    /* a car that is not sliding is steered: less of the lock at speed */
    const grip = x * (1 - 0.3 * clamp((v - 14) / 26, 0, 1)) * (whole ? 1 - 0.6 * clamp((Math.sign(x) * angle - 0.5) / 0.4, 0, 1) : 1);
    if (v < 4 || car.gear < 0 || Math.abs(angle) > 1.7) {
      this.want = angle;
      return grip;
    }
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
