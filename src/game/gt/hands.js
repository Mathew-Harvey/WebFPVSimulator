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

const RADIO = /radiomaster|edgetx|opentx|jumper|frsky|taranis|betafpv|flysky|tbs|tango|joystick/i;
const clamp = (x, a, b) => (x < a ? a : (x > b ? b : x));
const dead = (v, d) => (Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d));

export class Hands {
  constructor() {
    this.input = {
      throttle: 0, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0, rim: null, gear: null,
    };
    this.who = 'keys';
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
    /* what has been pressed on a pad since it was last asked, by name */
    this.hits = [];
    this.was = [];
    this.trigger = [false, false];
    this.wasYaw = 0;
  }

  /* The first pad with triggers that is not a radio in a pad's clothes. */
  pad() {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) {
      return null;
    }
    for (const p of navigator.getGamepads()) {
      if (p && p.connected && p.mapping === 'standard' && p.buttons.length >= 12 && !RADIO.test(p.id)) {
        return p;
      }
    }
    return null;
  }

  readPad(p) {
    const v = (i) => (p.buttons[i] ? p.buttons[i].value : 0);
    /* a trigger is believed once it has been seen at rest */
    this.trigger[0] = this.trigger[0] || v(6) < 0.05;
    this.trigger[1] = this.trigger[1] || v(7) < 0.05;
    const names = {
      0: 'a', 1: 'b', 2: 'x', 3: 'y', 4: 'lb', 5: 'rb', 12: 'up', 13: 'down', 14: 'left', 15: 'right',
    };
    for (const i of Object.keys(names)) {
      const on = v(i) > 0.5;
      if (on && !this.was[i]) {
        this.hits.push(names[i]);
        this.who = 'pad';
      }
      this.was[i] = on;
    }
    const x = dead(p.axes[0] || 0, 0.07);
    const gas = this.trigger[1] ? dead(v(7), 0.03) : 0;
    const stop = this.trigger[0] ? dead(v(6), 0.03) : 0;
    if (gas > 0.1 || stop > 0.1 || Math.abs(x) > 0.25) {
      this.who = 'pad';
    }
    return {
      x, gas, stop, hand: v(0) > 0.5 ? 1 : 0, back: v(2) > 0.5, up: v(5) > 0.5, down: v(4) > 0.5,
    };
  }

  take() {
    const h = this.hits;
    this.hits = [];
    return h;
  }

  /*
   * `keys` a Set of codes, `ch` the shell's channels, `keyboard` whether
   * those come off the same keys, dt seconds. Returns the input, one object
   * for good.
   */
  read(dt, keys, ch, keyboard, speed = 0) {
    const I = this.input;
    const has = (a, b) => Boolean(keys && (keys.has(a) || keys.has(b)));
    const up = has('KeyW', 'ArrowUp');
    const dn = has('KeyS', 'ArrowDown');
    const lf = has('KeyA', 'ArrowLeft');
    const rt = has('KeyD', 'ArrowRight');
    const hb = has('Space', 'Space');
    const more = has('KeyE', 'ShiftRight');
    const less = has('KeyQ', 'ControlRight');
    const lb = has('KeyC', 'KeyC');
    if (up || dn || lf || rt || hb || more || less) {
      this.who = 'keys';
    }
    const p = this.pad();
    const P = p ? this.readPad(p) : null;
    const T = this.touch;
    if (T.steer || T.gas || T.brake) {
      this.who = 'touch';
    }
    if (!P && this.who === 'pad') {
      this.who = 'keys';
    }
    if (ch && !keyboard && !P && (Math.abs(ch.roll) > 0.2 || Math.abs(ch.pitch) > 0.2)) {
      this.who = 'radio';
    }
    /* and a wheel, once a pedal of it is pressed or it is really turned */
    const W = this.device && this.device.ready ? this.device.read() : null;
    if (W && W.on && !(up || dn || lf || rt) && (W.gas > 0.1 || W.brake > 0.1 || W.clutch > 0.2 || (this.who !== 'wheel' && Math.abs(W.angle - this.rimAt) > 0.5))) {
      this.who = 'wheel';
    } else if (this.who === 'wheel' && !(W && W.on)) {
      /* unplugged: the car is anybody's */
      this.who = 'keys';
    }
    if (W && this.who !== 'wheel') {
      this.rimAt = W.angle;
    }
    I.rim = null;
    I.gear = null;
    this.back = lb || Boolean(P && P.back);
    let shift = 0;
    if (this.who === 'wheel') {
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
      const was = this.wasWheel;
      if (W.menu.view && !was.view) {
        this.hits.push('y');
      }
      if (W.menu.restart && !was.restart) {
        this.hits.push('reset');
      }
      was.view = W.menu.view;
      was.restart = W.menu.restart;
    } else if (this.who === 'pad') {
      /* finer round the middle, all of it at the end */
      const x = P.x;
      I.steer = x * (0.55 + 0.45 * Math.abs(x));
      this.steer = I.steer;
      I.throttle = P.gas;
      I.brake = P.stop;
      I.hand = P.hand;
      shift = (P.up ? 1 : 0) - (P.down ? 1 : 0);
    } else if (this.who === 'radio' && ch) {
      const x = dead(ch.roll, 0.03);
      I.steer = clamp(x * (0.6 + 0.4 * Math.abs(x)), -1, 1);
      this.steer = I.steer;
      I.throttle = clamp(dead(-ch.pitch, 0.05) * 1.1, 0, 1);
      I.brake = clamp(dead(ch.pitch, 0.05) * 1.1, 0, 1);
      I.hand = 0;
      const y = ch.yaw;
      shift = y > 0.6 ? 1 : (y < -0.6 ? -1 : 0);
    } else if (this.who === 'touch') {
      this.steer += clamp(T.steer - this.steer, -dt * 9, dt * 9);
      I.steer = this.steer;
      this.gas += clamp((T.gas ? 1 : 0) - this.gas, -dt * 12, dt * 7);
      this.stop += clamp((T.brake ? 1 : 0) - this.stop, -dt * 12, dt * 8);
      I.throttle = this.gas;
      I.brake = this.stop;
      I.hand = 0;
      shift = (T.up ? 1 : 0) - (T.down ? 1 : 0);
    } else {
      const to = (rt ? 1 : 0) - (lf ? 1 : 0);
      /* back to the middle, or over to the other side, is quicker than out;
       * and at speed a hand does not throw a wheel */
      const calm = 1 - 0.45 * clamp((speed - 14) / 50, 0, 1);
      const rate = (to === 0 || to * this.steer < 0 ? 8.5 : 4.6 * calm + 0.8) * dt;
      this.steer += clamp(to - this.steer, -rate, rate);
      I.steer = this.steer;
      this.gas += clamp((up ? 1 : 0) - this.gas, -dt * 14, dt * 6.5);
      this.stop += clamp((dn ? 1 : 0) - this.stop, -dt * 14, dt * 7);
      I.throttle = this.gas;
      I.brake = this.stop;
      I.hand = hb ? 1 : 0;
      shift = (more ? 1 : 0) - (less ? 1 : 0);
    }
    if (this.who !== 'wheel') {
      I.clutch = 0;
    }
    I.shift = shift;
    return I;
  }

  /* A pad that can shake, does. */
  rumble(strong, weak, ms) {
    const p = this.who === 'pad' ? this.pad() : null;
    const a = p && p.vibrationActuator;
    if (a && a.playEffect) {
      a.playEffect('dual-rumble', {
        startDelay: 0, duration: ms, weakMagnitude: clamp(weak, 0, 1), strongMagnitude: clamp(strong, 0, 1),
      }).catch(() => {});
    }
  }
}
