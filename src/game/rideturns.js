/*
 * rideturns.js: whose turn it is on a downhill course in a room. A time
 * trial has one rider on the track at a time (the owner, 2026-12-23), so
 * with friends the riders take turns: the gate is held while anybody else is
 * between it and the finish, and whoever has just been down lets somebody
 * who is waiting go first.
 *
 * NOTHING IS SENT FOR IT. Every page already hears where every bike is, and
 * a bike's place on the line says all there is to know: at the gate, on the
 * way down, or home. So every page works the turns out for itself, and there
 * is no host to ask and nothing to be lost when somebody leaves. What two
 * pages cannot agree on is a tie: both off the gate before either has heard
 * of the other. Then the one with the lower seat goes on and the other is
 * put back, which both pages work out the same way.
 *
 * Somebody who has got off, or stopped halfway for a phone call, does not
 * hold the room: a rider who has not moved for IDLE_MS is not on their way
 * down.
 *
 * PURE: no Three.js, no DOM, so scripts/ride-check.js runs two of them
 * against each other.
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

const LOOK_MS = 100;
/* Off the gate, metres down the line; and how far over the line is home. */
const GATE_S = 2.5;
const HOME_S = 2;
/* A tie is two riders this near the gate, metres. */
const TIE_S = 26;
const IDLE_MS = 12000;
/* How long somebody who has just been down waits for one who has not. */
const POLITE_MS = 15000;

export class Turns {
  constructor(course) {
    this.course = course;
    this.seen = new Map();
    this.clear();
  }

  clear() {
    /* who is on the way down, { g, name, s }, or null */
    this.out = null;
    /* who this gate is held for, by name, or '' */
    this.held = '';
    /* how far to one side to stand at the gate, -1 to 1 */
    this.beside = 0;
    /* who was away first, when this rider has to go back */
    this.yield = '';
    this.since = LOOK_MS;
    this.last = this.last || false;
    this.freeMs = 0;
    this.seen.clear();
  }

  /* This rider has dropped in: the next turn is somebody else's. */
  went() {
    this.last = true;
    this.freeMs = 0;
  }

  /* How far down the line a bike is: near where it last was, or anywhere. */
  place(g, was) {
    const P = this.course.points;
    const near = (from, to) => {
      let best = Infinity;
      let at = 0;
      for (let i = Math.max(0, from); i < Math.min(P.length, to); i += 1) {
        const p = P[i];
        const dx = p.x - g.x;
        const dz = p.z - g.z;
        const dy = this.course.rideH(p.s) - g.y;
        const d = dx * dx + dz * dz + dy * dy;
        if (d < best) {
          best = d;
          at = i;
        }
      }
      return [best, at];
    };
    if (was >= 0) {
      const [d, i] = near(was - 20, was + 40);
      if (d < 36) {
        return i;
      }
    }
    return near(0, P.length)[1];
  }

  /*
   * dtMs since the last call; `guests` the room's bikes ({ id, on, name, x,
   * y, z, hx, hz }); `you` this page's seat; `me` { wait, run, s }.
   */
  look(dtMs, guests, you, me) {
    if (this.freeMs !== null) {
      this.freeMs += dtMs;
    }
    this.since += dtMs;
    if (this.since < LOOK_MS) {
      return;
    }
    const dt = this.since;
    this.since = 0;
    let out = null;
    let waiting = null;
    let ahead = 0;
    let others = 0;
    for (const g of guests) {
      if (!g.on) {
        this.seen.delete(g.id);
        continue;
      }
      let q = this.seen.get(g.id);
      if (!q) {
        q = { i: -1, x: g.x, y: g.y, z: g.z, still: 0 };
        this.seen.set(g.id, q);
      }
      q.i = this.place(g, q.i);
      const moved = Math.abs(g.x - q.x) + Math.abs(g.y - q.y) + Math.abs(g.z - q.z) > 0.25;
      q.still = moved ? 0 : q.still + dt;
      if (moved) {
        q.x = g.x;
        q.y = g.y;
        q.z = g.z;
      }
      const s = this.course.points[q.i].s;
      if (s >= GATE_S && s < this.course.finishS + HOME_S) {
        if (q.still < IDLE_MS && (!out || s > out.s)) {
          out = { g, name: g.name || '', s, id: g.id };
        }
      } else if (s < GATE_S) {
        others += 1;
        if (g.id < you) {
          ahead += 1;
        }
        if (q.still < 60000) {
          waiting = waiting || g;
        }
      }
    }
    if (out) {
      this.freeMs = 0;
    }
    this.out = out;
    if (!waiting) {
      this.last = this.last && Boolean(out);
    }
    if (out && this.last && !me.run) {
      /* somebody else has had theirs since */
      this.last = false;
    }
    this.held = out ? out.name || '?' : (this.last && waiting && this.freeMs < POLITE_MS ? waiting.name || '?' : '');
    /* the middle for one, then left and right of it by seat */
    this.beside = others ? (ahead % 2 ? 1 : -1) * (this.held ? 1 : 0.6) * (ahead < 2 ? 1 : 0.5) : 0;
    if (me.run && out && me.s < TIE_S && out.s < TIE_S && out.id < you) {
      this.yield = out.name || '?';
    }
  }
}
