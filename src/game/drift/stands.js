/*
 * stands.js: the people beside a drift track, as whoever drives there hears
 * them. The owner, 2026-12-24: "sound effects for each sport should be on
 * point ... like a real race".
 *
 * They were a quarter of a hiss, the same from everywhere. Now each stand and
 * each knot of people at the fence is where it is drawn, and is real voices:
 * ../ridecrowd.js, the downhill's, whose recordings and sums they are, heard
 * from further off, since a stand is further from the road than a path is and
 * a car is louder than a bike. Nobody here has a cow bell; some have a horn.
 *
 * THEY LIKE WHAT YOU DO. A car that comes by straight gets a murmur; sideways,
 * the stand gets up, and more so with two of them on one door. What a judge
 * calls out they roar at, those who are near enough to have seen it.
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

import { Trackside, earOf } from '../ridecrowd.js';

/* What there is to shout about, 0 to 1: how far round a car hangs while it
 * goes, and another on its door. */
export function showOf(speed, slip, near) {
  const go = Math.min(1, speed / 11);
  const hang = Math.max(0, Math.min(1, (Math.abs(slip) - 0.12) / 0.4));
  return go * hang * (near < 9 ? 1 : 0.8);
}

/* a stand's voices beside a car's, and how near to where they are the ear is
 * taken to be: a stand at forty metres is heard as a group at sixteen is */
const LEVEL = 0.95;
const NEARER = 0.4;

export class Stands {
  constructor(audio, cells) {
    this.audio = audio;
    this.cells = cells || [];
    this.side = null;
    this.ear = { x: 0, z: 0, rx: 0, rz: 1 };
    this.was = 0;
  }

  get ready() {
    return Boolean(this.side && this.side.ready);
  }

  build() {
    const A = this.audio;
    if (!A || !A.ctx || !A.preMaster || !this.cells.length) {
      return;
    }
    this.out = A.ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(A.preMaster);
    this.side = new Trackside(A.ctx, this.out, this.cells.map((c) => ({ x: c.x * NEARER, z: c.z * NEARER, n: c.n })));
    this.side.horns = 0.5;
    for (const g of this.side.groups) {
      g.bells = 0;
      /* twenty are a wall of sound beside a path; a full stand is more */
      g.loud *= 1 + 0.6 * Math.min(1, g.n / 150);
    }
  }

  /* Once a frame: `cam` and `quat` as the game's lens has them, `show` 0 to 1 how much
   * there is to shout about, `down` nobody is driving. */
  frame(dtMs, cam, quat, show, down, quiet) {
    if (!this.side) {
      this.build();
      if (!this.side) {
        return;
      }
    }
    const A = this.audio;
    if (A.ctx.state !== 'running') {
      return;
    }
    const v = quiet || !A.enabled ? 0 : A.mix.effects * LEVEL;
    if (Math.abs(v - this.was) > 0.004) {
      this.was = v;
      this.out.gain.setTargetAtTime(v, A.ctx.currentTime, 0.05);
    }
    if (quiet) {
      return;
    }
    const e = earOf(this.ear, cam, quat);
    e.x *= NEARER;
    e.z *= NEARER;
    this.side.frame(dtMs, e, down, 0.35 + 0.65 * show);
  }

  /* False where nobody is there to do it. */
  roar(big, least = 0) {
    if (!this.ready) {
      return false;
    }
    this.side.roar(big, least);
    return true;
  }

  dispose() {
    if (this.side) {
      this.side.dispose();
      this.out.disconnect();
      this.side = null;
    }
  }
}
