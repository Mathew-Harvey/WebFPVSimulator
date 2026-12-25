/*
 * bikerider.js: somebody who can ride. The riders a pilot films are recordings
 * (src/maps/downhill/film/ID.js), and this is who was recorded: a driver of
 * the game's own ride model (src/game/ridemodel.js) by hand, with the sticks a
 * player has and nothing a player has not. It obeys the same tyres, the same
 * brakes and the same ground, and when it comes off it is because the model
 * threw it.
 *
 * WHAT IT DOES THAT A RAIL DOES NOT, which is what a person does:
 *
 *   It has walked the track. For every corner it has three ways round, cut in
 *   early, wait and cut in late, or stay up on the bank, and it takes the one
 *   it thinks is quicker for the ground that is there. What it thinks is not
 *   always so.
 *   It knows where it cannot brake, which is in the air and leaned right over,
 *   so it brakes before that and lets go of the brakes to turn.
 *   It loads the bike into a hollow and lets it go there, which is speed for
 *   nothing, and presses it into a lip to go high or leaves it be to stay low.
 *   Up to a lip with time over it, it swings out and turns back hard, which is
 *   what throws a whip, holds it, and brings it home for the ground.
 *   It misjudges. A corner is taken for quicker than it is by a little nearly
 *   always and by a lot now and then, and what comes of it is the tyres' to
 *   say: a slide it holds, a wheel in the grass, a moment, a fall. After one it
 *   rides within itself for a while.
 *
 * MANNERS are who they are, and a seed is which of their runs: the same seed is
 * the same run.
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

import { legAt, pointAt } from '../../src/maps/downhill/course.js';
import { UP_MS } from '../../src/maps/downhill/filmed.js';
import { RideModel, RIDE_STEP } from '../../src/game/ridemodel.js';

const G = 9.81;

/*
 * WHO THEY ARE, in the order of WHO in src/maps/downhill/riders.js.
 *   share   how much of what the tyres hold a corner is ridden at
 *   brake   how hard, of all there is, and ...
 *   turned  ... how far over it still is on them: 1 trails them to the apex
 *   width   how much of the trail it uses
 *   late, high   what it likes: seconds a corner it will give away for a late
 *           way in, and for staying up on the bank
 *   pop     how often it presses a lip to go high
 *   whip    how often it throws one, and how far
 *   pump    how many of the hollows it uses
 *   eye     how far out its judging of a corner is, a share, nearly always
 *   slip    how many times in a run it is late on the brakes for one, and by
 *           how long at the most, s
 *   wild    how often a run has something in it that should not have been tried
 */
export const MANNERS = [
  { name: 'Kaito', share: 0.95, brake: 0.92, turned: 0.55, width: 1, late: 0, high: 0.05, pop: 0.85, whip: 0.8, far: 1, pump: 0.6, eye: 0.026, slip: 2.4, big: 0.62, wild: 0.45 },
  { name: 'Rin', share: 0.9, brake: 0.84, turned: 0.2, width: 0.92, late: 0.02, high: 0, pop: 0.35, whip: 0.3, far: 0.55, pump: 0.95, eye: 0.012, slip: 0.6, big: 0.35, wild: 0.1 },
  { name: 'Sora', share: 0.93, brake: 1, turned: 0.85, width: 1, late: 0.12, high: 0, pop: 0.5, whip: 0.45, far: 0.8, pump: 0.5, eye: 0.024, slip: 2, big: 0.55, wild: 0.35 },
  { name: 'Haru', share: 0.89, brake: 0.88, turned: 0.35, width: 0.95, late: 0, high: 0.16, pop: 0.95, whip: 1, far: 1.1, pump: 0.8, eye: 0.02, slip: 1.4, big: 0.5, wild: 0.35 },
  { name: 'Mei', share: 0.93, brake: 0.95, turned: 0.45, width: 0.97, late: 0.01, high: 0.01, pop: 0.05, whip: 0.35, far: 0.7, pump: 0.9, eye: 0.016, slip: 1, big: 0.5, wild: 0.2 },
];

/* The same dice every time for a seed. */
export function dice(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const bell = (r) => (r() + r() + r() + r() - 2) * 1.73;
const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));

/* Another of a model, as it is now, to try something on. */
function twin(m) {
  const o = Object.assign(Object.create(RideModel.prototype), m);
  o.sent = new Set(m.sent);
  o.tricks = [];
  return o;
}

/*
 * THE TRACK AS SOMEBODY KNOWS IT WHO HAS WALKED IT: read once, for all of them.
 */
const walked = new WeakMap();
export function walk(course) {
  if (walked.has(course)) {
    return walked.get(course);
  }
  const n = Math.ceil(course.length) + 1;
  const m = new RideModel(course, 'manual');
  const W = {
    n, m, x: new Float64Array(n), z: new Float64Array(n), nx: new Float64Array(n), nz: new Float64Array(n), room: new Float64Array(n), bend: new Float64Array(n), slope: new Float64Array(n), air: new Uint8Array(n), corners: [], hollows: [],
  };
  const p = {};
  for (let i = 0; i < n; i += 1) {
    const s = Math.min(course.length, i);
    pointAt(course, s, p);
    W.x[i] = p.x;
    W.z[i] = p.z;
    W.nx[i] = p.hz;
    W.nz[i] = -p.hx;
    const leg = legAt(course, s);
    W.bend[i] = m.bendAt(s, leg);
    /* the bars' ends, and a hand: and by a wall a hand more */
    W.room[i] = Math.max(0, m.halfAt(s, leg) - 0.42 - (course.open ? 0.1 : 0.45)) * clamp((Math.min(s, course.finishS - s) - 6) / 16, 0, 1);
    const k = (course.rideH(Math.min(course.length, s + 2)) - course.rideH(Math.max(0, s - 2))) / 4;
    /* what of its own weight is along it, as the model has it */
    W.slope[i] = k / Math.sqrt(1 + k * k);
  }
  for (const f of course.flights) {
    for (let i = Math.max(0, Math.floor(f.a) - 1); i <= Math.min(n - 1, Math.ceil(f.b)); i += 1) {
      W.air[i] = f.b - f.a > 2.5 ? 1 : 0;
    }
  }
  /* its corners: where the middle of it turns one way for long enough */
  let c = null;
  for (let i = 0; i < n; i += 1) {
    const side = W.bend[i] > 1 / 30 ? 1 : (W.bend[i] < -1 / 30 ? -1 : 0);
    if (c && side !== c.side) {
      if (c.b - c.a >= 4) {
        W.corners.push(c);
      }
      c = null;
    }
    if (side && !c) {
      c = { a: i, b: i, side };
    }
    if (c) {
      c.b = i;
    }
  }
  /* and its hollows, the deepest place of each */
  for (let s = 12; s < course.finishS - 4; s += 0.25) {
    const h = m.hollow(s);
    if (h > 0.09 && !W.air[Math.floor(s)] && h >= m.hollow(s - 0.25) && h > m.hollow(s + 0.25) && (!W.hollows.length || s - W.hollows[W.hollows.length - 1] > 6)) {
      W.hollows.push(s);
    }
  }
  walked.set(course, W);
  return W;
}

/*
 * A WAY DOWN, d to the left of the middle at every metre: the one that bends
 * the least of those that fit between the edges it is given.
 */
function least(W, lo, hi, a = 0, b = W.n, d = new Float64Array(W.n)) {
  const { n, x, z, nx, nz } = W;
  const px = (i) => x[i] + nx[i] * d[i];
  const pz = (i) => z[i] + nz[i] * d[i];
  for (const [k, times] of [[8, 40], [5, 40], [3, 60], [2, 40]]) {
    for (let t = 0; t < times; t += 1) {
      for (let q = Math.max(a, 2 * k); q < Math.min(b, n - 2 * k); q += 1) {
        const i = t % 2 ? Math.max(a, 2 * k) + Math.min(b, n - 2 * k) - 1 - q : q;
        const tx = (4 * (px(i - k) + px(i + k)) - px(i - 2 * k) - px(i + 2 * k)) / 6;
        const tz = (4 * (pz(i - k) + pz(i + k)) - pz(i - 2 * k) - pz(i + 2 * k)) / 6;
        d[i] = clamp((tx - x[i]) * nx[i] + (tz - z[i]) * nz[i], lo[i], hi[i]);
      }
      /* straight over a jump: nobody turns up there */
      for (let i = a; i < b; i += 1) {
        if (W.air[i] && !W.air[i - 1]) {
          let e = i;
          while (e < n - 1 && W.air[e]) {
            e += 1;
          }
          for (let q = i; q < e; q += 1) {
            d[q] = d[i - 1] + ((d[e] - d[i - 1]) * (q - i + 1)) / (e - i + 1);
          }
        }
      }
    }
  }
  return d;
}

/* How it bends, right positive as the model has it, over a bike's length. */
function bends(W, d, a = 0, b = W.n, out = new Float64Array(W.n)) {
  const { n, x, z, nx, nz } = W;
  for (let i = Math.max(3, a); i < Math.min(n - 3, b); i += 1) {
    const X = (j) => x[j] + nx[j] * d[j];
    const Z = (j) => z[j] + nz[j] * d[j];
    const ax = X(i) - X(i - 3);
    const az = Z(i) - Z(i - 3);
    const bx = X(i + 3) - X(i);
    const bz = Z(i + 3) - Z(i);
    const cx = ax + bx;
    const cz = az + bz;
    const l = Math.sqrt((ax * ax + az * az) * (bx * bx + bz * bz) * (cx * cx + cz * cz));
    out[i] = l > 0 ? (2 * (ax * bz - az * bx)) / l : 0;
  }
  return out;
}

/*
 * WHERE EACH JUMP COMES DOWN BY HOW FAST IT IS TAKEN: tried on the model, as
 * needs() below is. `course.flights` are how far somebody flies who is flat
 * out, and nobody can brake in the air. Planned as if every run flew that far
 * and lost height all the way, they came to a jump with a corner after it at a
 * walk and stayed at one to the bottom: seven, twelve and fifteen seconds of a
 * run, on five of the real tracks.
 * [{ a, by: [[v, where it is down]] }], the quickest last.
 */
const LANDS = new WeakMap();
function landings(W) {
  if (LANDS.has(W)) {
    return LANDS.get(W);
  }
  const out = [];
  for (const f of W.m.course.flights) {
    if (f.b - f.a <= 2.5) {
      continue;
    }
    const by = [];
    for (let v = 3; v <= 17; v += 0.5) {
      const m = twin(W.m);
      m.reset(Math.max(0.5, f.a - 1.5));
      m.v = v;
      const st = { pedal: 0, brake: 0, steer: 0, whip: 0, hop: false, flip: 0, keys: false, pop: false };
      let up = false;
      for (let q = 0; q < 900 && !m.down && !(m.wobble > 0); q += 1) {
        m.step(st);
        up = up || m.air;
        if ((up && !m.air) || (!up && m.s > f.a + 2.5)) {
          break;
        }
      }
      if (!m.down && !(m.wobble > 0)) {
        by.push([v, Math.ceil(up ? m.s : f.a)]);
      }
    }
    out.push({ a: Math.floor(f.a), by });
  }
  LANDS.set(W, out);
  return out;
}

/*
 * HOW FAST DOWN IT, squared, at every metre: what the ground there holds round
 * the bend there, and before that no faster than can be braked off by then,
 * by somebody who cannot brake in the air and brakes little when leaned over.
 */
function paced(W, M, d, k, trust, a = 0, b = W.n, out = new Float64Array(W.n)) {
  const { m } = W;
  const c = m.course;
  for (let i = a; i < b; i += 1) {
    const bend = Math.abs(k[i]);
    const side = Math.sign(k[i]);
    const hold = c.open ? m.gripOn(i, d[i], side) : (side === Math.sign(legAt(c, i).turn || 0) || m.gripAt(i) < 9 ? m.gripAt(i) : 9.5);
    out[i] = bend > 1 / 200 ? (M.share * trust[i] * trust[i] * hold) / bend : 900;
  }
  const jumps = landings(W);
  let next = jumps.length - 1;
  while (next >= 0 && jumps[next].a > b - 2) {
    next -= 1;
  }
  for (let i = b - 2; i >= a; i -= 1) {
    const bend = Math.abs(k[i]);
    const hold = 9.5;
    const over = clamp((bend * out[i + 1]) / (hold * M.share), 0, 1);
    const free = Math.sqrt(1 - over * over);
    /* down something steep anybody is on all the brakes there are */
    const pull = -G * W.slope[i];
    const share = Math.max(M.brake, Math.min(1, pull / 7.4 + 0.12));
    const how = share * 7.4 * (free + (1 - free) * M.turned * 0.5);
    out[i] = Math.min(out[i], Math.max(4, out[i + 1] + 2 * Math.max(0.6, how + 0.14 - pull)));
    if (next >= 0 && jumps[next].a === i) {
      /* A JUMP: as fast as can still be braked from where that comes down */
      const { by } = jumps[next];
      next -= 1;
      let take = by[0];
      for (const q of by) {
        if (q[1] >= b - 1 || q[0] * q[0] * 0.93 <= out[q[1]]) {
          take = q;
        }
      }
      if (take) {
        for (let q = i; q < Math.min(b, take[1]); q += 1) {
          out[q] = take[0] * take[0];
        }
      }
    }
  }
  return out;
}

/* How long from a to b on that, off a run in at the speed it has there. */
function timed(W, V, a, b) {
  let v2 = Math.min(V[a], 196);
  let t = 0;
  for (let i = a; i < b; i += 1) {
    const v = Math.sqrt(v2);
    t += 1 / v;
    const pull = W.air[i] ? 0 : 4.4 * Math.max(0, 1 - v / 16);
    v2 = Math.max(4, Math.min(V[i + 1], v2 + 2 * (pull - 0.14 - 0.0056 * v2 - G * W.slope[i])));
  }
  /* and what it is worth further on to come out of there quick */
  return t - Math.sqrt(v2) * 0.11;
}

/*
 * THE LINE of one run: the least bend, and then corner by corner whichever of
 * three ways round it takes for the quickest, by its own likes and its own eye.
 */
function chosen(W, M, r) {
  const { n } = W;
  const lo = new Float64Array(n);
  const hi = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    /* the inside of a hairpin is no short cut */
    const inner = 0.16 / Math.max(0.01, Math.abs(W.bend[i]));
    const w = W.room[i] * M.width;
    hi[i] = W.bend[i] < 0 ? Math.min(w, inner) : w;
    lo[i] = -(W.bend[i] > 0 ? Math.min(w, inner) : w);
  }
  const d = least(W, lo, hi);
  const trust = new Float64Array(n).fill(1);
  const ways = [];
  for (const c of W.corners) {
    const a = Math.max(4, c.a - 14);
    const b = Math.min(n - 4, c.b + 14);
    const len = c.b - c.a;
    let best = null;
    for (const way of ['least', 'late', 'high']) {
      const l1 = lo.slice(a - 20 > 0 ? a - 20 : 0, b + 20);
      const h1 = hi.slice(a - 20 > 0 ? a - 20 : 0, b + 20);
      const at0 = a - 20 > 0 ? a - 20 : 0;
      /* `out` of the bend is to the left (d up) of one to the right */
      const keep = (i, x) => {
        const q = i - at0;
        if (c.side > 0) {
          l1[q] = Math.min(h1[q], Math.max(l1[q], x * h1[q]));
        } else {
          h1[q] = Math.max(l1[q], Math.min(h1[q], x * l1[q]));
        }
      };
      if (way === 'late') {
        for (let i = c.a - 5; i < c.a + len * 0.42; i += 1) {
          if (i >= at0) {
            keep(i, 0.62);
          }
        }
      } else if (way === 'high') {
        for (let i = c.a + Math.floor(len * 0.15); i < c.b - len * 0.1; i += 1) {
          keep(i, 0.5);
        }
      }
      const L = lo.slice();
      const H = hi.slice();
      L.set(l1, at0);
      H.set(h1, at0);
      const e = d.slice();
      if (way !== 'least') {
        least(W, L, H, a, b, e);
      }
      const k = bends(W, e, a, b);
      const V = paced(W, M, e, k, trust, a, b);
      const t = timed(W, V, a, b) * (1 + bell(r) * M.eye * 0.5) - (way === 'late' ? M.late : (way === 'high' ? M.high : 0));
      if (!best || t < best.t) {
        best = { t, e, way };
      }
    }
    d.set(best.e);
    ways.push(best.way);
  }
  return { d, ways };
}

/*
 * WHAT IT TAKES TO CLEAR EACH GAP, squared, at every metre of the run up to it:
 * tried on the model itself, as somebody does who has ridden it before.
 */
function needs(W) {
  if (W.need) {
    return W.need;
  }
  const c = W.m.course;
  W.need = new Float64Array(W.n);
  for (const g of W.m.holes) {
    let v = 5;
    for (; v < 17; v += 0.25) {
      const m = twin(W.m);
      m.reset(Math.max(0.5, g.a - 1.5));
      m.v = v;
      const st = { pedal: 0, brake: 0, steer: 0, whip: 0, hop: false, flip: 0, keys: false, pop: false };
      let up = false;
      let ok = false;
      for (let q = 0; q < 900 && !ok && !m.down; q += 1) {
        m.step(st);
        up = up || m.air;
        ok = up && !m.air && m.wobble <= 0 && m.s >= g.b - 0.3;
        if (m.wobble > 0) {
          break;
        }
      }
      if (ok) {
        break;
      }
    }
    for (let i = Math.max(0, Math.floor(g.a) - 9); i <= Math.ceil(g.a); i += 1) {
      W.need[i] = Math.max(W.need[i], (v + 0.7) * (v + 0.7));
    }
  }
  return W.need;
}

/* The hands, and what is in the head behind them. */
class Rider {
  constructor(course, who, seed, known = null, sharp = true) {
    const M = MANNERS[who];
    const r = dice(seed * 31 + who * 7 + 1);
    const W = walk(course);
    const { n } = W;
    Object.assign(this, { M, r, W, course, steer: 0, brake: 0, calm: 0, lip: null, tried: -1, pump: 0, t: 0 });
    const { d, ways } = chosen(W, M, r);
    /* nobody rides a line to the hand: it wanders about by a wheel or two */
    for (let q = 0; q < 3; q += 1) {
      const w = 0.05 + r() * 0.09;
      const f = r() * 9;
      const big = (0.05 + 0.07 * r()) * (M.eye / 0.02);
      for (let i = 0; i < n; i += 1) {
        d[i] = clamp(d[i] + big * Math.sin(i * w + f), -W.room[i] - 0.1, W.room[i] + 0.1);
      }
    }
    this.d = d;
    this.ways = ways;
    /* WHAT IT TAKES EACH CORNER FOR: out by a little, and where it came to grief
     * in practice (`known`), by less than it would like */
    const trust = new Float64Array(n);
    for (let i = 0; i < n; i += 1) {
      trust[i] = known ? known[i] : 1;
    }
    for (const c of W.corners) {
      const j = 1 + bell(r) * M.eye;
      for (let i = Math.max(0, c.a - 4); i <= c.b + 2; i += 1) {
        trust[i] *= j;
      }
    }
    this.V = paced(W, M, d, bends(W, d), trust);
    /* and now and then it looks at the wrong thing: on the brakes a moment too
     * late, and what the tyres have left has to do for the rest */
    this.mistakes = [];
    const wild = r() < M.wild;
    /* one of the third of them that have to be braked for the hardest: a bend
     * that can be taken flat out forgives everything */
    const drop = (c) => Math.max(...this.V.subarray(Math.max(0, c.a - 30), c.a + 1)) - Math.min(...this.V.subarray(c.a, c.b + 1));
    const tight = W.corners.map((c, i) => [drop(c), i]).sort((p, q) => q[0] - p[0]).slice(0, Math.ceil(W.corners.length / 3));
    const badly = wild && r() < 0.55 && tight.length ? tight[Math.floor(r() * tight.length)][1] : -1;
    /* where that one is, and what it comes to if the tyres are asked for too
     * much there: see gone() */
    let at = badly < 0 ? null : W.corners[badly];
    let worst = 0.4;
    for (const [q0, c] of W.corners.entries()) {
      const by = (q0 === badly ? 1.6 : 1) * M.big * (0.45 + 0.55 * r());
      if ((r() < M.slip / Math.max(8, W.corners.length) || q0 === badly) && sharp && c.a > 30) {
        const far = by * Math.sqrt(this.V[Math.max(0, c.a - 12)]);
        this.mistakes.push([c.a, by]);
        if (badly < 0 && by > worst) {
          /* a run with nothing wild in it has a worst moment all the same */
          worst = by;
          at = c;
        }
        for (let i = c.a + 3; i > c.a - 34 && i > 8; i -= 1) {
          const u = i - far;
          const q = Math.floor(u);
          if (q >= 0) {
            this.V[i] = Math.max(this.V[i], this.V[q] + (this.V[q + 1] - this.V[q]) * (u - q));
          }
        }
      }
    }
    this.edge = at && sharp ? { a: at.a, b: at.b, front: M.brake > 0.9, s: 0 } : null;
    const need = needs(W);
    for (let i = 0; i < n; i += 1) {
      this.V[i] = Math.max(this.V[i], need[i]);
    }
    this.pumps = W.hollows.filter(() => r() < M.pump);
    this.jumps = course.flights.filter((f) => f.b - f.a > 3).map((f) => ({
      a: f.a, b: f.b, pop: r() < M.pop, whip: r() < M.whip ? M.far * (0.75 + 0.5 * r()) : 0, side: r() < 0.5 ? -1 : 1, late: 0.3 + 0.16 * r(), over: false,
    }));
    if (wild && badly < 0 && sharp) {
      /* or it holds one for the crowd a moment too long */
      const big = this.jumps.filter((f) => f.b - f.a > 7);
      const f = big[Math.floor(r() * big.length)];
      if (f) {
        f.over = true;
        f.whip = 1.25;
        f.pop = true;
        this.mistakes.push([Math.round(f.a), 0]);
      }
    }
  }

  twin() {
    return Object.assign(Object.create(Rider.prototype), this);
  }

  /*
   * TOO MUCH. A pilot's bike slides wide where the tyres are asked for more
   * than they hold, and goes on, because it is a game. The riders who are
   * filmed fall off as people do, and every fall was a whip held too long. So
   * in the one corner a wild one comes into far too fast: hard on the front
   * brake down something steep it goes over the bars, and with the front wheel
   * pushing across the turn for longer than anybody saves it goes down on its
   * side. Says which, or nothing.
   */
  gone(m) {
    const e = this.edge;
    if (!e || m.air || m.down > 0 || m.wobble > 0 || m.s < e.a - 14 || m.s > e.b) {
      return '';
    }
    if (e.front && m.braking > 0.9 && m.slope < -0.2 && m.v > 6) {
      e.s += RIDE_STEP * 0.6;
      if (e.s > 0.2) {
        this.edge = null;
        return 'Over the bars';
      }
      return '';
    }
    e.s = m.slip > 0.12 && m.v > 5 ? e.s + RIDE_STEP : Math.max(0, e.s - RIDE_STEP);
    if (e.s > 0.2) {
      this.edge = null;
      return 'Washed out';
    }
    return '';
  }

  /* The sticks, now. */
  hands(m, st) {
    const { W, V, d, course } = this;
    const h = RIDE_STEP;
    const { n } = W;
    const s = m.s;
    const i = Math.min(n - 2, Math.floor(s));
    const over = s >= course.finishS;
    this.calm -= h;
    /* HOW FAST: a moment on, for a brake is pulled when it is wanted and not
     * once it is late */
    let want = Math.sqrt(V[Math.min(n - 1, i + Math.round(m.v * 0.06))]);
    if (this.calm > 0) {
      want = Math.max(Math.sqrt(W.need[i]), want * 0.9);
    }
    if (over) {
      /* sits up, and stops in the arena */
      want = Math.min(want, Math.sqrt(Math.max(0, 2 * 3.4 * (course.length - 3 - s))));
    }
    this.brake += (clamp((m.v - want) * 1.1, 0, 1) - this.brake) * Math.min(1, h * 26);
    st.brake = this.brake > 0.04 ? this.brake : 0;
    st.pedal = !m.air && st.brake === 0 && !over && m.v < want - 0.15 ? 1 : 0;
    st.hop = false;
    st.whip = 0;
    const L = this.lip;
    if (m.air) {
      /* A WHIP IS HELD, and brought home for the ground */
      if (L && L.throw && m.airLeft() > (L.over && !this.dream ? 0.09 : L.late)) {
        st.whip = L.throw * L.whip;
        this.steer = L.throw;
      } else {
        this.steer = clamp(-m.whip * 2 - m.whipV * 0.4, -1, 1);
      }
      st.steer = this.steer;
      return;
    }
    /* WHERE TO: a point ahead on its line, and the arc through it */
    const look = 2 + m.v * 0.24;
    let ahead = 0;
    let turned = 0;
    let x = 0;
    for (let q = 0; q < 6; q += 1) {
      const ds = look / 6;
      turned += m.bendAt(s + ahead, legAt(course, s + ahead)) * ds;
      x += Math.sin(turned) * ds;
      ahead += ds;
    }
    const e = Math.min(n - 1.001, s + look);
    const j = Math.floor(e);
    const right = x + m.d - (d[j] + (d[j + 1] - d[j]) * (e - j));
    const ask = (2 * (right * Math.cos(m.psi) - look * Math.sin(m.psi))) / (look * look);
    const top = Math.min(0.34, (1.35 * m.grip) / Math.max(4, m.v * m.v));
    const b = clamp(ask / top, -1, 1);
    let u = b;
    for (let q = 0; q < 3; q += 1) {
      u -= (0.5 * u + 0.5 * u * u * u - b) / (0.5 + 1.5 * u * u);
    }
    u = clamp(u, -1, 1);
    if (L) {
      /* UP TO A LIP: pressed into it to go high, and swung out and back for a
       * whip */
      const left = (L.a - s) / Math.max(3, m.v);
      if (left < -0.25) {
        this.lip = null;
      } else {
        st.hop = L.pop && left < 0.34;
        if (L.throw && left < L.out + L.back) {
          u = left > L.back ? -L.throw * L.swing : L.throw;
        }
      }
    }
    /* A HOLLOW: loaded into it, and let go in the bottom of it */
    while (this.pump < this.pumps.length && this.pumps[this.pump] < s - 0.6) {
      this.pump += 1;
    }
    if (!st.hop && this.pump < this.pumps.length) {
      const to = this.pumps[this.pump] - s;
      st.hop = to > -0.1 && to < m.v * 0.36;
      if (to <= -0.1 && m.load > 0 && m.hollow(s) <= 0.055) {
        /* missed it: held till there is one, or it is a hop */
        st.hop = to > -0.5;
      }
    }
    /* a hand, and not a switch */
    this.steer += (u - this.steer) * Math.min(1, h * 22);
    st.steer = this.steer;
  }

  /*
   * THE NEXT JUMP, made up its mind about half a second before it: what it
   * would like to do off it, and if in its mind's eye that does not come down
   * well, something less.
   */
  look(m) {
    if (m.air || this.lip) {
      return;
    }
    const f = this.jumps.find((q) => q.a > m.s && q.a - m.s < m.v * 0.62);
    if (!f || f.a === this.tried) {
      return;
    }
    this.tried = f.a;
    const tries = [];
    if (f.whip) {
      for (const side of [f.side, -f.side]) {
        for (const [out, back, swing] of [[0.24, 0.26, 0.9], [0.2, 0.2, 0.8], [0.12, 0.2, 0.6], [0, 0.16, 0]]) {
          tries.push({ ...f, throw: side, out, back, swing });
          tries.push({ ...f, throw: side, out, back, swing, pop: true });
        }
      }
    }
    tries.push({ ...f, throw: 0 });
    tries.push({ ...f, throw: 0, pop: !f.pop });
    let best = null;
    for (const q of tries) {
      const me = this.twin();
      const it = twin(m);
      const st = { pedal: 0, brake: 0, steer: 0, whip: 0, hop: false, flip: 0, keys: false, pop: false };
      me.lip = q;
      me.dream = true;
      let flew = 0;
      let bad = 0;
      let peak = 0;
      for (let i = 0; i < 700; i += 1) {
        me.hands(it, st);
        it.step(st);
        flew = it.air ? flew + RIDE_STEP : flew;
        peak = Math.max(peak, it.air ? it.whipPeak : 0);
        if (it.event === 'crash' || it.event === 'wobble') {
          bad = 9;
          break;
        }
        if (it.s > q.b + 5 && !it.air) {
          break;
        }
      }
      const e = Math.min(this.W.n - 1, Math.round(it.s));
      const wide = Math.max(0, Math.abs(it.d - this.d[e]) - 0.7);
      const fast = Math.max(0, it.v - Math.sqrt(this.V[e]) - 1);
      const worth = (q.throw ? Math.min(peak, q.whip) * 1.6 : 0) + (q.pop === f.pop ? 0.2 : 0) - wide * 0.8 - fast * 0.35 - bad;
      if (!best || worth > best.worth) {
        best = { worth, q };
      }
    }
    this.lip = best.q;
  }
}

/*
 * PRACTICE. Nobody comes to the start of a race not having ridden the track:
 * it goes down till it has been down once and stayed clean, and wherever it did
 * not it means to go a little slower the next time.
 */
const practised = new WeakMap();
function practice(course, who) {
  const all = practised.get(course) || [];
  practised.set(course, all);
  if (!all[who]) {
    const known = new Float64Array(walk(course).n).fill(1);
    let clean = 0;
    for (let go = 0; go < 24 && clean < 3; go += 1) {
      const o = down(course, who, 900 + go, known, false, null);
      clean = o.trouble.length ? 0 : clean + 1;
      for (const s of o.trouble) {
        for (let i = Math.max(0, Math.floor(s) - 16); i < s + 4 && i < known.length; i += 1) {
          known[i] *= 0.965;
        }
      }
    }
    all[who] = known;
  }
  return all[who];
}

/*
 * ONE RUN. `log(m, t, st, up)` is called after every step from the drop in
 * until it stands in the arena, and while it is getting up, with how many
 * seconds of that there are left. `lies` is where the bike comes to rest off a
 * fall, { s, d }, when that is known: it is ridden on from there. Returns what
 * happened in it.
 */
export function rideRun(course, who, seed, log = null, lies = null) {
  return down(course, who, seed, practice(course, who), true, log, lies);
}

function down(course, who, seed, known, sharp, log, lies = null) {
  const me = new Rider(course, who, seed, known, sharp);
  const m = new RideModel(course, 'manual');
  const st = { pedal: 0, brake: 0, steer: 0, whip: 0, hop: false, flip: 0, keys: false, pop: false };
  const out = {
    who, seed, ms: 0, ways: me.ways, mistakes: me.mistakes, falls: [], wobbles: [], pumps: 0, whips: 0, flights: 0, trouble: [], slip: 0, verge: 0, brakeBend: 0, brakeAll: 0, d: me.d,
  };
  let t = 0;
  let end = 0;
  let peak = 0;
  /* down, and up again: how long that takes is the model's, and then the
   * rider's, who stands the bike up and gets back on it where it lies */
  let up = 0;
  while (t < 420 && end < 6) {
    if (up > 0) {
      up -= RIDE_STEP;
      t += RIDE_STEP;
      if (log) {
        log(m, t, st, up);
      }
      continue;
    }
    if (m.down > 0 && m.down - RIDE_STEP * 1000 <= 0) {
      const { s, d, falls, fell } = m;
      const fellTo = m.fellTo;
      m.reset(lies ? lies.s : s);
      Object.assign(m, { d: lies ? lies.d : clamp(d, -1.2, 1.2), falls, fell, fellTo });
      up = UP_MS / 1000;
      me.steer = 0;
      me.brake = 0;
      me.tried = -1;
      continue;
    }
    me.look(m);
    me.hands(m, st);
    if (m.down > 0) {
      /* (the model has whoever pedals up again sooner, further back) */
      st.pedal = 0;
    }
    m.step(st);
    const why = m.event === 'crash' ? '' : me.gone(m);
    if (why) {
      m.crash(why);
      /* the wheel stops and the rest goes on */
      m.fell1.dug = why === 'Over the bars';
    }
    m.tricks.length = 0;
    t += RIDE_STEP;
    out.pumps += m.event === 'pump' ? 1 : 0;
    peak = m.air ? Math.max(peak, m.whipPeak) : peak;
    if (m.event === 'land') {
      out.flights += 1;
      out.whips += peak > 0.35 ? 1 : 0;
    }
    peak = m.air ? peak : 0;
    if (m.event === 'wobble' || m.event === 'crash') {
      (m.event === 'crash' ? out.falls : out.wobbles).push(`${m.s.toFixed(0)} ${m.why}`);
      out.trouble.push(m.s);
      /* and it rides within itself for a while */
      me.calm = m.event === 'crash' ? 7 : 3;
      me.lip = null;
    }
    const wide = Math.abs(m.d) > m.halfAt(m.s, legAt(course, m.s)) - 0.42 && !m.air;
    out.verge += wide ? RIDE_STEP : 0;
    out.slip += m.slip > 0.1 && !m.air ? RIDE_STEP : 0;
    if (m.braking > 0.15 && !m.air) {
      out.brakeAll += RIDE_STEP;
      out.brakeBend += Math.abs(m.turnRate * m.v) > 0.55 * m.grip ? RIDE_STEP : 0;
    }
    if (!out.ms && m.s >= course.finishS) {
      out.ms = Math.round(t * 1000);
    }
    end = out.ms && m.v < 0.3 ? end + 1 : 0;
    if (log) {
      log(m, t, st, 0);
    }
  }
  return out;
}
