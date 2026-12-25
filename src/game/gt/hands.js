/*
 * WHOSE HANDS ARE ON THE WHEEL: a keyboard, a pad with triggers, the radio
 * a pilot flies with, or a phone, as what the car takes. One of them at a
 * time, whichever was touched last.
 *
 * A key is on or off and a wheel is not, so a key asks and this file turns:
 * quickly off centre, quicker back, and slower the more is on. The pedals
 * the same. The car's own help (carmodel.js hands) does the rest.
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

import { theRig } from '../../input/rig.js';

const clamp = (x, a, b) => (x < a ? a : (x > b ? b : x));

/*
 * WHAT A PAD SAYS OF THE CAR, for whoever has no rim to feel it by. The left of
 * it, the heavy one, is what is under the wheels and the back of the car going;
 * the right, the light one, is the front tyres at the most they have, so that
 * a bend taken too fast is felt before it is seen; and a pad that can shake
 * its triggers has the brakes at the point of locking in the one and the back
 * wheels at the point of spinning in the other. Nothing at all while the tyres
 * have some to spare: it used to go by how fast a tyre slid over the road,
 * which is a metre a second in any bend at speed, and buzzed through nine
 * tenths of a clean lap. `m` is the car, and what is answered is one object.
 */
const FELT = {
  strong: 0, weak: 0, left: 0, right: 0,
};

export function padFeel(m, brake, throttle) {
  const F = FELT;
  F.strong = 0;
  F.weak = 0;
  F.left = 0;
  F.right = 0;
  const v = m.speed;
  if (!(v > 6)) {
    return F;
  }
  let front = 0;
  let back = 0;
  let locks = 0;
  let spins = 0;
  let kerb = 0;
  let loose = 0;
  for (const w of m.wheels) {
    if (w.front) {
      front = Math.max(front, w.push);
    } else {
      /* (across the road and not along it: braking hard is not a slide) */
      back = Math.max(back, Math.abs(w.slipA) / m.spec.peakR);
      spins = Math.max(spins, w.slipR);
    }
    locks = Math.max(locks, -w.slipR);
    kerb = Math.max(kerb, w.kind === 'kerb' ? 1 : 0);
    loose = Math.max(loose, w.kind === 'gravel' ? 1 : (w.kind === 'grass' ? 0.7 : 0));
  }
  const quick = Math.min(1, v / 55);
  const under = Math.max(kerb * (0.25 + 0.35 * quick), loose * (0.3 + 0.4 * quick));
  F.strong = Math.max(under, clamp((back - 1) * 0.6, 0, 0.55));
  F.weak = Math.max(under * 0.4, clamp((front - 0.9) * 0.9, 0, 0.5));
  F.left = brake > 0.1 ? clamp((locks - 0.08) * 5, 0, 0.8) : 0;
  F.right = throttle > 0.1 ? clamp((spins - 0.055) * 8, 0, 0.8) : 0;
  return F;
}

const dead = (v, d) => (Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d));

export class Hands {
  constructor(rig = theRig()) {
    this.input = {
      throttle: 0, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0, rim: null, gear: null,
    };
    /* what each is on, and the pads and the joysticks: src/input/rig.js */
    this.rig = rig;
    this.who = 'keys';
    this.first = true;
    /* true for the one read that finds the pad or the wheel pulled out */
    this.gone = false;
    /* the steering wheel on the desk (src/input/wheel.js), if there is one,
     * and the car it is turning */
    this.device = null;
    this.car = null;
    this.rimAt = 0;
    this.wasWheel = {};
    this.back = false;
    this.steer = 0;
    this.gas = 0;
    this.stop = 0;
    this.touch = {
      steer: 0, gas: false, brake: false, up: false, down: false,
    };
    this.hits = [];
  }

  pad() {
    return this.rig.padNow();
  }

  /* What has been pressed since it was last asked, by its name in the rig. */
  take() {
    const h = this.hits.concat(this.rig.takeHits());
    this.hits.length = 0;
    return h;
  }

  /*
   * `keys` a Set of codes, `ch` the shell's channels, `keyboard` whether
   * those come off the same keys, dt seconds. Returns the input, one object
   * for good.
   */
  read(dt, keys, ch, keyboard, speed = 0) {
    const I = this.input;
    const { rig } = this;
    rig.game = 'gt';
    rig.read(keys);
    const K = rig.keys;
    const P = rig.pad;
    const T = this.touch;
    /* and a wheel, once a pedal of it is pressed or it is really turned */
    const W = this.device && this.device.ready ? this.device.read() : null;
    const grab = Boolean(W && W.on && (W.gas > 0.1 || W.brake > 0.1 || W.clutch > 0.2 || (this.who !== 'wheel' && Math.abs(W.angle - this.rimAt) > 0.5)));
    let who = rig.whose(this.first ? '' : this.who, W, grab) || 'keys';
    this.first = false;
    if (T.steer || T.gas || T.brake) {
      who = 'touch';
    } else if (who !== 'wheel' && ch && !keyboard && !P.on && !rig.stick.on && (Math.abs(ch.roll) > 0.2 || Math.abs(ch.pitch) > 0.2)) {
      who = 'radio';
    }
    this.who = who;
    this.gone = rig.gone(who, W, dt);
    if (W && who !== 'wheel') {
      this.rimAt = W.angle;
    }
    I.rim = null;
    I.gear = null;
    I.clutch = 0;
    this.back = K.back || (P.on && P.back) || (rig.stick.on && rig.stick.back) || Boolean(W && W.on && W.menu.back);
    let shift = 0;
    if (who === 'wheel') {
      const c = this.car;
      I.steer = W.steer;
      this.steer = W.steer;
      I.rim = c ? W.steer * c.rack() * c.spec.lock : null;
      I.throttle = W.gas;
      I.brake = W.brake;
      I.clutch = W.clutch;
      I.hand = W.hand;
      I.gear = W.gear;
      shift = (W.up ? 1 : 0) - (W.down ? 1 : 0);
      this.presses(W.menu);
    } else if (who === 'pad' || who === 'stick') {
      const S = who === 'pad' ? P : rig.stick;
      I.steer = S.x;
      this.steer = S.x;
      I.throttle = S.gas;
      I.brake = S.brake;
      I.hand = S.hand > 0.5 ? 1 : 0;
      shift = (S.up ? 1 : 0) - (S.down ? 1 : 0);
    } else if (who === 'radio' && ch) {
      const x = dead(ch.roll, 0.03);
      I.steer = clamp(x * (0.6 + 0.4 * Math.abs(x)), -1, 1);
      this.steer = I.steer;
      I.throttle = clamp(dead(-ch.pitch, 0.05) * 1.1, 0, 1);
      I.brake = clamp(dead(ch.pitch, 0.05) * 1.1, 0, 1);
      I.hand = 0;
      const y = ch.yaw;
      shift = y > 0.6 ? 1 : (y < -0.6 ? -1 : 0);
    } else if (who === 'touch') {
      this.steer += clamp(T.steer - this.steer, -dt * 14, dt * 14);
      I.steer = this.steer;
      this.pedals(dt, T.gas, T.brake, 7, 8, 12);
      I.hand = 0;
      shift = (T.up ? 1 : 0) - (T.down ? 1 : 0);
    } else {
      if (who === 'mouse' && !K.turns) {
        this.steer = rig.aim();
      } else {
        const to = K.x;
        /* back to the middle, or over to the other side, is quicker than out;
         * and at speed a hand does not throw a wheel */
        const calm = 1 - 0.45 * clamp((speed - 14) / 50, 0, 1);
        const rate = (to === 0 || to * this.steer < 0 ? 8.5 : 4.6 * calm + 0.8) * dt * rig.cfg.keys.speed;
        this.steer += clamp(to - this.steer, -rate, rate);
      }
      I.steer = this.steer;
      this.pedals(dt, K.gas, K.brake, 6.5, 7, 14);
      I.hand = K.hand;
      shift = (K.up ? 1 : 0) - (K.down ? 1 : 0);
    }
    I.shift = shift;
    return I;
  }

  /* A foot for a thing that is only on or off. */
  pedals(dt, gas, stop, on, slow, off) {
    this.gas += clamp((gas ? 1 : 0) - this.gas, -dt * off, dt * on);
    this.stop += clamp((stop ? 1 : 0) - this.stop, -dt * off, dt * slow);
    this.input.throttle = this.gas;
    this.input.brake = this.stop;
  }

  /* The buttons of a rim that are pressed and not held. */
  presses(menu) {
    const was = this.wasWheel;
    for (const k of Object.keys(menu)) {
      if (menu[k] && !was[k]) {
        this.hits.push(k);
      }
      was[k] = menu[k];
    }
  }

  /* A pad that can shake, does, and one that can shake its triggers too has
   * `left` and `right` in them. */
  rumble(strong, weak, ms, left = 0, right = 0) {
    const p = this.who === 'pad' ? this.pad() : null;
    const a = p && p.vibrationActuator;
    const k = this.rig.cfg.pad.shake;
    if (a && a.playEffect && k > 0) {
      const own = (left > 0 || right > 0) && a.effects && a.effects.includes('trigger-rumble');
      a.playEffect(own ? 'trigger-rumble' : 'dual-rumble', {
        startDelay: 0,
        duration: ms,
        weakMagnitude: clamp(weak * k, 0, 1),
        strongMagnitude: clamp(strong * k, 0, 1),
        ...(own ? { leftTrigger: clamp(left * k, 0, 1), rightTrigger: clamp(right * k, 0, 1) } : null),
      }).catch(() => {});
    }
  }
}
