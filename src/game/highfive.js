/*
 * highfive.js: a hand out to the people at the tape. Ride past close enough
 * to somebody who stands there and your hand comes off the bars to meet
 * theirs, and a whole row of them if there is one. Nobody asks for it and
 * nothing depends on it: the line that is close enough is the outside of the
 * trail, which is where it costs something to be.
 *
 * It is drawn and heard and the bike knows nothing of it: the run is ridden
 * the same, to the bit, with a hand out or without.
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

/* As far as two arms reach to each other, m to the side; how much higher
 * somebody may stand, and how much lower, with an arm up; and how much slower
 * and quicker than this nobody takes a hand off, m/s. */
export const REACH = 1.75;
const ABOVE = 0.7;
const BELOW = 1.15;
const SLOW = 3;
const FAST = 15;
/* How long a hand is on its way out, and back, ms. */
const OUT = 190;
const BACK = 260;

/* Everybody in arm's reach of the trail, in the order they are come by:
 * [{ s, d, y }], d to the side as the ride has it. */
export function handsOf(people, course) {
  const out = [];
  for (const p of people) {
    let best = 36;
    let c = null;
    for (const q of course.points) {
      const d = (q.x - p.x) * (q.x - p.x) + (q.z - p.z) * (q.z - p.z);
      if (d < best) {
        best = d;
        c = q;
      }
    }
    if (c) {
      const along = (p.x - c.x) * c.hx + (p.z - c.z) * c.hz;
      const d = (p.x - c.x) * c.hz - (p.z - c.z) * c.hx;
      const s = c.s + along;
      const half = course.halfAt ? course.halfAt(s) : 1.6;
      if (Math.abs(d) < half + REACH && s > 20 && s < course.finishS) {
        out.push({ s, d, y: p.y });
      }
    }
  }
  return out.sort((a, b) => a.s - b.s);
}

export class HighFive {
  constructor(people, course) {
    this.hands = handsOf(people, course);
    this.fresh();
  }

  fresh() {
    this.at = 0;
    /* how far a hand is out, to which side, and how many it has met */
    this.out = 0;
    this.side = 0;
    this.met = 0;
    this.row = 0;
    this.last = -Infinity;
  }

  /*
   * One picture later: `m` is the ride's model, `y` how high the bike is, `ms`
   * what the picture took and `now` the run's clock. Returns true as a hand is
   * met; `value` is what the rider is drawn with, -1 to 1.
   */
  step(m, y, ms, now) {
    const H = this.hands;
    while (this.at > 0 && H[this.at - 1].s > m.s) {
      this.at -= 1;
    }
    let hit = false;
    let want = 0;
    const can = !m.air && !(m.down > 0) && m.v > SLOW && m.v < FAST;
    while (this.at < H.length && H[this.at].s < m.s) {
      /* gone by: met, if a hand was there */
      const h = H[this.at];
      this.at += 1;
      if (can && this.out > 0.6 && this.near(h, m, y) === this.side && m.s - h.s < 1.2) {
        hit = true;
      }
    }
    if (can) {
      for (let i = this.at; i < H.length && H[i].s - m.s < (m.v * OUT) / 1000 + 0.5; i += 1) {
        want = this.near(H[i], m, y);
        if (want) {
          break;
        }
      }
    }
    if (want && (this.out < 0.05 || want === this.side)) {
      this.side = want;
      this.out = Math.min(1, this.out + ms / OUT);
    } else {
      this.out = Math.max(0, this.out - ms / (m.down > 0 ? 60 : BACK));
    }
    if (hit) {
      this.row = now - this.last < 1500 ? this.row + 1 : 1;
      this.last = now;
      this.met += 1;
    }
    return hit;
  }

  /* Which side of the bike they are on if a hand gets to them, 1 for the way d
   * grows, or 0. */
  near(h, m, y) {
    const d = h.d - m.d;
    const far = Math.abs(d);
    return far > 0.35 && far < REACH && h.y - y < ABOVE && y - h.y < BELOW ? Math.sign(d) : 0;
  }

  get value() {
    return this.out * this.side;
  }
}
