/*
 * padread.js: a game pad as a rider has it, read here and now: a trigger to
 * go, a trigger to stop, a stick to lean on and a button under the thumb.
 *
 * The cars' pads are the Controls page's (./rig.js), where a driver can put
 * anything on anything. A bike has two triggers and a stick and nothing to
 * set, so it reads the pad itself, as both did before there was that page.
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

import { standardPad } from '../ui/padkeys.js';

const dead = (v, d) => (Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d));
const NAMES = Object.freeze(['a', 'b', 'x', 'y', 'lb', 'rb']);

export class PadRead {
  constructor() {
    /* a trigger is believed once it has been seen at rest */
    this.rested = [false, false];
    this.was = NAMES.map(() => false);
    this.hits = [];
    this.out = {
      x: 0, gas: 0, stop: 0, hand: 0,
    };
  }

  pad() {
    return standardPad();
  }

  readPad(p) {
    const B = p.buttons;
    const v = (i) => (B[i] ? B[i].value : 0);
    this.rested[0] = this.rested[0] || v(6) < 0.05;
    this.rested[1] = this.rested[1] || v(7) < 0.05;
    for (let i = 0; i < NAMES.length; i += 1) {
      const on = v(i) > 0.5;
      if (on && !this.was[i]) {
        this.hits.push(NAMES[i]);
      }
      this.was[i] = on;
    }
    const o = this.out;
    o.x = dead(p.axes[0] || 0, 0.07);
    o.gas = this.rested[1] ? dead(v(7), 0.03) : 0;
    o.stop = this.rested[0] ? dead(v(6), 0.03) : 0;
    o.hand = v(0) > 0.5 ? 1 : 0;
    return o;
  }

  /* What has been pressed since this was last asked. */
  take() {
    const h = this.hits;
    this.hits = [];
    return h;
  }
}
