/*
 * A CAR GOING BY, for the film a pilot made of them (../game/reel.js): the
 * nearest one to the lens, in its own engine's voice, louder and to the
 * side it is on, its note up as it comes and down as it goes.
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
import { CarSound } from './carsound.js';

export class PassingCar {
  /* `who(k)`: { voice, redline } of the kth car. */
  constructor(audio, who) {
    this.audio = audio;
    this.who = who;
    this.sound = null;
    this.voice = '';
    this.d = 0;
    this.h = {
      rpm: 900, load: 0, v: 0, howl: 0, cut: 0, near: 0, side: 0, closing: 0,
    };
  }

  /* `near`: { k, d metres, v m/s, revs 0 to 1, throttle 0 to 1, side }. */
  frame(dtMs, near, quiet) {
    if (near.k < 0) {
      if (this.sound) {
        this.sound.frame(dtMs, this.h, true);
      }
      return;
    }
    const { voice, redline } = this.who(near.k);
    if (voice !== this.voice) {
      if (this.sound) {
        this.sound.dispose();
      }
      this.sound = new CarSound(this.audio, {
        voice, redline, lite: true, level: 0.95,
      });
      this.voice = voice;
      this.d = near.d;
    }
    const H = this.h;
    const to = dtMs > 0 ? ((this.d - near.d) * 1000) / dtMs : 0;
    this.d = near.d;
    H.closing += (Math.max(-60, Math.min(60, to)) - H.closing) * 0.2;
    H.rpm = near.revs * redline;
    H.load = near.throttle;
    H.v = near.v;
    H.near = 1 / (1 + (near.d / 16) ** 1.5);
    H.side = near.side || 0;
    this.sound.frame(dtMs, H, quiet || near.d > 220);
  }

  dispose() {
    if (this.sound) {
      this.sound.dispose();
      this.sound = null;
    }
  }
}
