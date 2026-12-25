/*
 * learn.js: which control was moved, for setting up a wheel, a joystick or a
 * pad by moving it.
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

/* An axis past here is a direction pad nobody is pressing. */
const OFF_HAT = 1.05;

/*
 * WHAT MOVED. Told of every source once a frame, it finds the control that
 * went a long way from where it sat and came back, or the button that was
 * pressed. Where it came to rest is its nothing, because a browser says 0
 * for a pedal nobody has touched yet, whatever it will say afterwards.
 */
export class Learn {
  constructor({ press = false, not = [] } = {}) {
    this.press = press;
    this.not = not;
    this.seen = new Map();
    this.t = 0;
  }

  /* `way` which side of its rest it went: a lever whose other half is the
   * gas already may still be the brake, as it is on a joystick and on pedals
   * that share one axis. */
  taken(dev, kind, i, way = 0) {
    return this.not.some((b) => b && b.dev === dev && b[kind] === i
      && (kind === 'button' || !way || b.from === undefined || (b.to - b.from) * way > 0));
  }

  /* `dt` ms. Returns what to bind, once it is sure, or null. */
  look(list, dt) {
    this.t += dt;
    for (const s of list) {
      let m = this.seen.get(s.id);
      if (!m) {
        m = { a: [], b: [] };
        this.seen.set(s.id, m);
      }
      for (let i = 0; i < s.buttons.length; i += 1) {
        const q = s.buttons[i];
        const v = q === undefined ? 0 : (typeof q === 'number' ? q : (q.pressed ? 1 : q.value));
        const was = m.b[i];
        m.b[i] = v;
        /* down already when it was asked is not an answer */
        if (was !== undefined && was < 0.3 && v > 0.6 && !this.taken(s.id, 'button', i)) {
          return { dev: s.id, button: i };
        }
      }
      for (let i = 0; i < s.axes.length; i += 1) {
        const v = s.axes[i];
        if (typeof v !== 'number') {
          continue;
        }
        let q = m.a[i];
        if (!q) {
          q = {
            from: v, far: v, at: v, still: 0, hat: v > OFF_HAT,
          };
          m.a[i] = q;
          continue;
        }
        /* a direction pad is told as an axis that lies past the end of itself
         * until it is pressed: each way of it is a button */
        if (v > OFF_HAT) {
          q.hat = true;
          continue;
        }
        if (q.hat) {
          if (this.not.some((b) => b && b.dev === s.id && b.axis === i && b.hat !== undefined && Math.abs(b.hat - v) < 0.1)) {
            continue;
          }
          return { dev: s.id, axis: i, hat: Math.round(v * 1e3) / 1e3 };
        }
        /* on its way back it is still on the side it went to, and not on
         * neither */
        if (this.taken(s.id, 'axis', i, Math.abs(q.far - q.from) > 0.1 ? q.far - q.from : v - q.from)) {
          continue;
        }
        if (q.from === 0 && q.far === 0 && Math.abs(v) > 0.5) {
          /* its first word, and where it really was */
          q.from = v;
          q.far = v;
          q.leap = v;
        }
        if (q.leap && v === 0) {
          /* unless it goes straight back: a direction pad told as two axes, or
           * a switch told as one, which is nought when nobody is on it */
          return {
            dev: s.id, axis: i, from: 0, to: q.leap,
          };
        }
        if (q.leap && Math.abs(v - q.leap) > 0.02) {
          q.leap = 0;
        }
        if (Math.abs(v - q.from) > Math.abs(q.far - q.from)) {
          q.far = v;
        }
        if (this.press) {
          /* a paddle or a lever with no switch in it: most of the way is a
           * press, and there is no need to wait for it to come back */
          if (Math.abs(v - q.from) > 0.7) {
            return { dev: s.id, axis: i, from: q.from, to: v };
          }
          continue;
        }
        q.still = Math.abs(v - q.at) < 0.02 ? q.still + dt : 0;
        q.at = q.still ? q.at : v;
        /* let go: it went out a long way, came back and lies still. Held
         * down, or half way up, it has not come back. */
        const out = Math.abs(q.far - q.from);
        if (q.still > 260 && out > 0.3 && Math.abs(q.from - v) < out * 0.2) {
          const { far } = q;
          const d = far - v;
          return {
            dev: s.id, axis: i, from: v + d * 0.03, to: far - d * 0.02,
          };
        }
      }
    }
    return null;
  }
}

/*
 * HOW FAR ONE GOES, for setting an axis by hand: told of it once a frame, it
 * keeps both ends and where it was first. `end()` is the pedal it would make,
 * whichever way it is wired, and `mid()` the stick.
 */
export class LearnRange {
  constructor() {
    this.lo = Infinity;
    this.hi = -Infinity;
    this.rest = null;
  }

  look(v) {
    if (typeof v !== 'number' || !Number.isFinite(v)) {
      return;
    }
    if (this.rest === null || (this.rest === 0 && this.lo === 0 && this.hi === 0 && Math.abs(v) > 0.5)) {
      /* a browser says 0 for a pedal nobody has touched yet */
      this.rest = v;
      this.lo = v;
      this.hi = v;
    }
    this.lo = Math.min(this.lo, v);
    this.hi = Math.max(this.hi, v);
    this.at = v;
  }

  get wide() {
    return this.hi > this.lo ? this.hi - this.lo : 0;
  }

  end() {
    if (this.wide < 0.15) {
      return null;
    }
    const up = this.hi - this.rest >= this.rest - this.lo;
    const from = up ? this.lo : this.hi;
    const to = up ? this.hi : this.lo;
    const d = to - from;
    return { from: from + d * 0.03, to: to - d * 0.02 };
  }

  /* let go of in the middle when it is asked */
  mid() {
    return this.wide < 0.3 ? null : { lo: this.lo, mid: this.at, hi: this.hi };
  }
}

/* The wheel's own axis: what went furthest while it was turned, and what a
 * quarter turn is on it. */
export class LearnTurn {
  constructor() {
    this.seen = new Map();
    this.best = null;
  }

  look(list) {
    for (const s of list) {
      for (let i = 0; i < s.axes.length; i += 1) {
        const v = s.axes[i];
        if (typeof v !== 'number') {
          continue;
        }
        const k = `${s.id}|${i}`;
        const q = this.seen.get(k);
        if (!q) {
          this.seen.set(k, { from: v, at: v });
          continue;
        }
        if (q.from === 0 && q.at === 0 && Math.abs(v) > 0.4) {
          /* a pedal's first word, all of it at once: a browser says 0 for
           * everything until the first thing on it moves, and the first thing
           * is the wheel */
          q.from = v;
        }
        q.at = v;
        const d = v - q.from;
        q.d = d;
        if (Math.abs(d) > 0.05 && (!this.best || this.best.k === k || Math.abs(d) > Math.abs(this.best.d) * 1.15)) {
          this.best = {
            k, dev: s.id, axis: i, d, v,
          };
        }
      }
    }
    return this.best;
  }

  /* Every other axis that went with it: the same wheel told of twice, by
   * the browser's own list as well as by the base. */
  twins() {
    const out = [];
    for (const [k, q] of this.seen) {
      if (Math.abs(q.d || 0) > 0.05 && k !== this.best.k) {
        const at = k.lastIndexOf('|');
        out.push({ dev: k.slice(0, at), axis: Number(k.slice(at + 1)) });
      }
    }
    return out;
  }

  /* What a wheel turned a quarter right, from `from`, is set to: whole tens
   * of degrees, and one of the usual ones if it is near it. */
  range() {
    const b = this.best;
    if (!b || Math.abs(b.d) < 0.06) {
      return 0;
    }
    const r = 180 / Math.abs(b.d);
    for (const u of [270, 360, 540, 720, 900, 1080, 1440, 1800, 2520]) {
      if (Math.abs(r - u) < u * 0.09) {
        return u;
      }
    }
    return Math.round(r / 10) * 10;
  }
}
