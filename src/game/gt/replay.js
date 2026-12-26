/*
 * THE RACE ON FILM. What is kept is where every car was, twenty times a
 * second, and what a friend's lens saw if one was filming; it is played by
 * putting the cars back there and pointing a lens at them, so it is the race
 * that was driven and there is no video of it anywhere.
 *
 * THE BROADCAST cuts it as a circuit's own cameras do: one stood at every
 * corner on a long lens, handing over as the car leaves it, and between them
 * the ones that move, by turns: a quad behind the car, a helicopter, a
 * camera on the car's flank, one low at the back wheel and one looking back down
 * the road at who is coming.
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

import { nearest, perRing, pointAt, ring } from '../../maps/gtring/course.js';

const EVERY = 50;
const HEAD = 2;
const MOST_S = 900;

export class Log {
  constructor(cars, seconds) {
    this.cars = cars;
    this.stride = HEAD + cars.FILM_MOST * cars.FILM_STRIDE;
    this.room = Math.ceil((Math.min(MOST_S, seconds) * 1000) / EVERY);
    this.data = new Float32Array(this.room * this.stride);
    this.n = 0;
    this.shots = [];
    this.k = 0;
  }

  get ms() {
    return this.n > 1 ? this.data[(this.n - 1) * this.stride] : 0;
  }

  /* `shot` what a friend's lens has of it now, or null. */
  put(t, shot) {
    if (this.n >= this.room || (this.n && t - this.data[(this.n - 1) * this.stride] < EVERY - 1)) {
      return;
    }
    const o = this.n * this.stride;
    this.data[o] = t;
    this.data[o + 1] = -1;
    if (shot) {
      this.data[o + 1] = this.shots.length;
      this.shots.push(shot);
    }
    this.cars.filmSave(this.data, o + HEAD);
    this.n += 1;
  }

  find(t, i) {
    const w = this.stride;
    let k = i < this.n && this.data[i * w] <= t ? i : 0;
    while (k + 1 < this.n && this.data[(k + 1) * w] <= t) {
      k += 1;
    }
    return k;
  }
}

/*
 * Whether a line of sight goes over whatever stands along the road, and not
 * through it. The map's own sight is of its trees and stands: a lens a step
 * behind a hoarding, or one looking across the inside of a hairpin, sees the
 * back of a wall that knows nothing of.
 */
const WALL_TOP = 1.45;
const near = {};
const roadside = {};
export function overWalls(eye, to) {
  const R = ring();
  const L = Math.hypot(to[0] - eye[0], to[2] - eye[2]);
  const n = Math.ceil(L / 2);
  let out = null;
  for (let k = 0; k <= n; k += 1) {
    const u = k / n;
    const x = eye[0] + (to[0] - eye[0]) * u;
    const z = eye[2] + (to[2] - eye[2]) * u;
    const beyond = !nearest(x, z, -1, near) || Math.abs(near.d) > R.edge[near.d > 0 ? 1 : 0][near.at];
    if (out !== null && beyond !== out) {
      pointAt(near.s, near.d, roadside);
      if (eye[1] + (to[1] - eye[1]) * u < roadside.y + WALL_TOP) {
        return false;
      }
    }
    out = beyond;
  }
  return true;
}

/* The lap cut into who is watching it: at each corner a camera stood on the
 * outside, and what is left between them. */
/* where the car is asked to be in sight, from before the apex to after it, a
 * car's length at a time: the shot is as much of that as is all in sight, and
 * less than LEAST of it is no shot */
const FROM = -88;
const TO = 52;
const BY = 5;
const LEAST = 75;
/* Where one could stand, the best first: which side (1 the outside of the
 * corner), how far past the wall, how high, how far along from the apex. */
const STANDS = [
  [1, 2.4, 4.2, 26], [1, 3, 7.5, 34], [-1, 2, 3.4, 30], [-1, 2.6, 7.5, 20], [1, 2.4, 11, 0], [-1, 2.4, 11, 0],
  [1, 2.4, 4.2, 14], [1, 2.4, 5, 40], [-1, 2, 5, 12], [1, 1.6, 8.5, 18], [-1, 1.6, 9, 36], [1, 1.2, 13, 24], [-1, 1.2, 13, 24], [1, 1.2, 15, 46], [-1, 1.2, 15, 46],
];
const RIGS = perRing(() => ({ all: null, by: null }));
/* The lens on a pole follows the car's own middle; what is asked is whether
 * that is in sight, its roof and its sill. */
const HIGH = [0.6, 1.15];
function rigs(clear, lens) {
  const kept = RIGS();
  const by = lens || clear;
  if (kept.all && kept.by === by) {
    return kept.all;
  }
  const R = ring();
  const L = R.length;
  const p = {};
  const q = {};
  const out = [];
  const C = R.corners;
  const sees = lens ? lens.open : clear;
  const car = [0, 0, 0];
  for (let k = 0; k < C.length; k += 1) {
    const c = C[k];
    const i = Math.round(c.apex / R.step) % R.n;
    /* outside of the corner first, past the wall and up a pole */
    const outside = c.dir > 0 ? -1 : 1;
    let best = null;
    for (const [way, over, up, along] of STANDS) {
      const side = way * outside;
      const s = c.apex + along;
      const e = R.edge[side > 0 ? 1 : 0][Math.round((((s % L) + L) % L) / R.step) % R.n];
      pointAt(s, side * (e + over), p);
      pointAt(s, 0, q);
      const eye = [p.x, Math.max(p.y, q.y) + up, p.z];
      if (lens && !lens.room(eye)) {
        continue;
      }
      let run = -1;
      for (let b = FROM; b <= TO + BY; b += BY) {
        let all = b <= TO;
        if (all) {
          pointAt(c.apex + b, 0, q);
          car[0] = q.x;
          car[2] = q.z;
          for (const h of HIGH) {
            car[1] = q.y + h;
            all = all && overWalls(eye, car) && (!sees || sees(eye, car));
          }
        }
        if (all && run < 0) {
          run = b - FROM;
        } else if (!all && run >= 0) {
          const long = b - BY - FROM - run;
          if (!best || long > best.long) {
            best = { eye, from: FROM + run, to: b - BY, long };
          }
          run = -1;
        }
      }
      if (best && best.long === TO - FROM) {
        break;
      }
    }
    if (best && best.long >= LEAST) {
      out.push({
        from: c.apex + best.from, to: c.apex + best.to, kind: 'pole', eye: best.eye, name: c.name, i,
      });
    }
  }
  /* One hands over to the next: where they meet, half way. In the order they
   * are come to, which is not the order of the list where a bend's place on
   * the lap is past the line, and round the line too. */
  for (const r of out) {
    const over = Math.floor(r.from / L) * L;
    r.from -= over;
    r.to -= over;
  }
  out.sort((a, b) => a.from - b.from);
  for (let k = 0; k < out.length && out.length > 1; k += 1) {
    const next = out[(k + 1) % out.length];
    const lap = k + 1 < out.length ? 0 : L;
    if (out[k].to > next.from + lap) {
      const m = (out[k].to + next.from + lap) / 2;
      out[k].to = m;
      next.from = m - lap;
    }
  }
  kept.all = out;
  kept.by = by;
  return out;
}

const MOVING = ['quad', 'back', 'sky', 'flank', 'low'];
/* How much road one of them has at the most, or nearly, metres: a race car is
 * over it in five or six seconds, and one shot held for fifteen is a camera
 * somebody left running. */
const HELD = 300;
/* The one in the air: how far behind the car, over it and to its right. */
const SKY = [17, 15, 11];
/* How near a lens that rides along may come to another car's metal. */
const ROOM = 0.5;
/* The lenses that ride with the car, each along it from its middle, out to its
 * right, and up. */
export const RIDES = { flank: [-1.95, 2.1, 1.3], low: [-5.1, -2.1, 0.6], back: [6.6, 1.1, 1.25] };

/* In front of the pair of them, on the side of the one that is passing, along
 * the car from its middle, out to its right, and up. */
export function duelAt(p, q) {
  const dx = q[0] - p[0];
  const dz = q[2] - p[2];
  const along = dx * p[3] + dz * p[4];
  const across = -dx * p[4] + dz * p[3];
  return [Math.max(0, along) + 11.5, across > 0 ? -1.7 : 1.7, 1.5];
}

/* Whether x, z, at about `s` along, is in the wall there, or past it: where a
 * lens beside a car is when the car is along the wall. */
const kerbside = {};
function beyond(x, z, s) {
  const R = ring();
  const m = pointAt(s, 0, kerbside);
  const off = -(x - m.x) * m.hz + (z - m.z) * m.hx;
  return Math.abs(off) > R.edge[off > 0 ? 1 : 0][Math.round((((s % R.length) + R.length) % R.length) / R.step) % R.n] - 0.3;
}

export class Director {
  /* `clear` the map's sight of what is solid, `floor` its ground, `lens` a
   * function that makes its sight of what is drawn (../../maps/gtring/
   * lensline.js), asked for with the first film, `gap` how far the nearest
   * car's metal is from a place (../../maps/gtring/cars.js gapAt). */
  constructor(clear, floor, lens = null, gap = null) {
    this.gap = gap;
    this.shy = '';
    this.clear = clear;
    this.makeLens = lens;
    this.lens = null;
    this.ways = new Map();
    this.floor = floor;
    this.cam = [0, 0, 0, 0, 0, 1];
    this.fov = 50;
    this.at = null;
    this.key = '';
    this.t = 0;
  }

  /* Stood when the first film asks: a garage has no use for them. */
  get rigs() {
    if (this.makeLens) {
      this.lens = this.makeLens();
      this.makeLens = null;
    }
    return rigs(this.clear, this.lens);
  }

  /* The one from the air is over one side of the road, and in a wood that is
   * in the trees: it is only asked for where it has the car in sight all the
   * way along. */
  aloft(a, b) {
    const L = ring().length;
    const p = {};
    const long = (((b - a) % L) + L) % L;
    for (let s = 0; s <= long; s += 12) {
      pointAt(a + s, 0, p);
      const eye = [p.x - p.hx * SKY[0] - p.hz * SKY[2], p.y + SKY[1], p.z - p.hz * SKY[0] + p.hx * SKY[2]];
      const sees = this.lens ? this.lens.open : this.clear;
      if (sees && !sees(eye, [p.x, p.y + 1, p.z])) {
        return false;
      }
    }
    return true;
  }

  /* Which shot has `s` on lap `lap`: { kind, key, ... }. */
  shot(s, lap) {
    const L = ring().length;
    for (let k = 0; k < this.rigs.length; k += 1) {
      const r = this.rigs[k];
      const f = (((s - r.from) % L) + L) % L;
      if (f < r.to - r.from) {
        r.key = `p${k}`;
        return r;
      }
    }
    /* the stretch between two poles, by which it is and which lap */
    let k = 0;
    while (k < this.rigs.length && this.rigs[k].from < s) {
      k += 1;
    }
    /* and which share of it, for a long one is more than one shot */
    const n0 = this.rigs.length;
    let part = 0;
    if (n0) {
      const a = this.rigs[(k + n0 - 1) % n0].to;
      const long = (((this.rigs[k % n0].from - a) % L) + L) % L || L;
      const n = Math.max(1, Math.round(long / HELD));
      part = Math.min(n - 1, Math.floor((((((s - a) % L) + L) % L) / long) * n));
    }
    let kind = MOVING[(k + part + lap * 2) % MOVING.length];
    if (kind === 'sky') {
      let open = this.ways.get(k);
      if (open === undefined) {
        const n = this.rigs.length;
        open = !n || this.aloft(this.rigs[(k + n - 1) % n].to, this.rigs[k % n].from);
        this.ways.set(k, open);
      }
      kind = open ? kind : 'quad';
    }
    return { kind, key: `m${k}.${part}:${lap}` };
  }

  /* p: the car's pose, by drawncar.js's places. `q` the pose of whoever it is
   * passing, where `want` is 'duel': the two of them from the road in front. */
  frame(p, s, lap, dt, wanted = null, q = null) {
    /* (two who are not together are not to be had in one picture) */
    const want = wanted === 'duel' && !(q && (q[0] - p[0]) ** 2 + (q[2] - p[2]) ** 2 < 900) ? null : wanted;
    const S = want ? { kind: want, key: want } : this.shot(s, lap);
    /* A lens that rides beside the car is where a rival goes by, and the
     * picture was the inside of a door; and with the car along a wall it is the
     * wall's. Once one has come that near, the rest of that shot is the quad's,
     * which is over them all. */
    if (S.key !== this.shy) {
      this.shy = '';
      if (this.gap && (RIDES[S.kind] || (q && S.kind === 'duel'))) {
        const [u, o, h] = RIDES[S.kind] || duelAt(p, q);
        const ex = p[0] + p[3] * u - p[4] * o;
        const ez = p[2] + p[4] * u + p[3] * o;
        if (this.gap(ex, p[1] + h, ez, ROOM) < ROOM || (S.kind !== 'duel' && beyond(ex, ez, s + u))) {
          this.shy = S.key;
        }
      }
    }
    if (this.shy) {
      S.kind = 'quad';
      S.key += 'q';
    }
    /* from the quad to the quad is one shot, and not a cut */
    const cut = S.key !== this.key && !(this.was === 'quad' && S.kind === 'quad' && this.key);
    this.key = S.key;
    this.was = S.kind;
    this.t += dt;
    const cam = this.cam;
    const [x, y, z, hx, hz] = p;
    const v = p[21];
    const rx = -hz;
    const rz = hx;
    let to = null;
    let fov = 50;
    let rate = 9;
    const look = [x, y + 0.6, z];
    if (S.kind === 'pole') {
      to = S.eye;
      const d = Math.hypot(to[0] - x, to[1] - y, to[2] - z);
      fov = Math.max(9, Math.min(46, (2 * Math.atan(3.5 / d) * 180) / Math.PI));
      rate = 1e3;
      look[0] += hx * 1.2;
      look[2] += hz * 1.2;
    } else if (S.kind === 'sky') {
      to = [x - hx * SKY[0] + rx * SKY[2], y + SKY[1], z - hz * SKY[0] + rz * SKY[2]];
      fov = 34;
      rate = 3 + v * 0.09;
      look[0] += hx * 4;
      look[2] += hz * 4;
    } else if (S.kind === 'duel' && q) {
      /* it rides with them, and is let out and in and not thrown: left to come
       * after them as the quad does, it was run over at 200 km/h */
      const want3 = duelAt(p, q);
      const D = this.key === this.duelKey && this.duel ? this.duel : want3;
      const e = 1 - Math.exp(-dt * 2.5);
      this.duelKey = this.key;
      this.duel = D.map((v2, i) => v2 + (want3[i] - v2) * e);
      const [u, o, h] = this.duel;
      to = [x + hx * u + rx * o, y + h, z + hz * u + rz * o];
      /* and stays over the road: the one passing may have a wheel on the edge
       * of it, and beside that is a wall */
      const R = ring();
      const m = pointAt(s + u, 0, this.mid || (this.mid = {}));
      const off = -(to[0] - m.x) * m.hz + (to[2] - m.z) * m.hx;
      const half = R.half[Math.round((((s + u) % R.length) + R.length) % R.length / R.step) % R.n] - 1.2;
      const back = Math.max(-half, Math.min(half, off)) - off;
      to[0] -= m.hz * back;
      to[2] += m.hx * back;
      fov = 40;
      rate = 1e3;
      /* between the two of them, or there is only one in the picture */
      look[0] += (q[0] - x) * 0.5;
      look[1] += (q[1] - y) * 0.5;
      look[2] += (q[2] - z) * 0.5;
    } else if (S.kind === 'back') {
      const [u, o, h] = RIDES.back;
      to = [x + hx * u + rx * o, y + h, z + hz * u + rz * o];
      fov = 46;
      rate = 40;
      look[0] -= hx * 5;
      look[2] -= hz * 5;
      look[1] += 0.1;
    } else if (S.kind === 'flank') {
      /* bolted to the flank behind the door, looking up the road over the front
       * wheel. (It was on the nose, and a picture with no car in it is of an
       * empty road. And nearer than this half the picture was one colour of
       * paint, with the ink of the arch gone soft on it) */
      const [u, o, h] = RIDES.flank;
      to = [x + hx * u + rx * o, y + h + p[5] * u, z + hz * u + rz * o];
      fov = 66;
      rate = 1e3;
      look[0] = x + hx * 14 + rx * 0.2;
      look[1] = y + 0.75 + p[5] * 14;
      look[2] = z + hz * 14 + rz * 0.2;
    } else if (S.kind === 'low') {
      /* (it is over the road where it is and not where the car is: down a hill
       * the road behind is the higher, and this was under it for as long as
       * the shot was held) */
      const [u, o, h] = RIDES.low;
      to = [x + hx * u + rx * o, y + h + p[5] * u, z + hz * u + rz * o];
      if (this.floor) {
        to[1] = Math.max(to[1], this.floor(to[0], to[2]) + 0.4);
      }
      fov = 58;
      rate = 60;
      /* (seven metres on, and the picture was the grass with a wing at its
       * edge) */
      look[0] += hx * 2.6;
      look[2] += hz * 2.6;
    } else {
      to = [x - hx * 7.4, y + 2.7, z - hz * 7.4];
      /* (whoever is right behind comes by under it, up a hill or down) */
      if (this.gap && this.gap(to[0], to[1], to[2], 1.2) < 1.2) {
        to[1] += 1.2;
      }
      fov = 62 + v * 0.14;
      rate = 7 + v * 0.2;
      look[0] += hx * 3;
      look[2] += hz * 3;
      look[1] += 0.3;
    }
    if (cut || !this.at) {
      this.at = to.slice();
      this.fov = fov;
      this.eyes = look.slice();
    }
    const a = 1 - Math.exp(-dt * rate);
    for (let i = 0; i < 3; i += 1) {
      this.at[i] += (to[i] - this.at[i]) * a;
    }
    /* the operator's hands: a little behind, a little unsteady */
    const b = S.kind === 'pole' ? 1 - Math.exp(-dt * 13) : 1;
    for (let i = 0; i < 3; i += 1) {
      this.eyes[i] += (look[i] - this.eyes[i]) * b;
    }
    this.fov += (fov - this.fov) * (1 - Math.exp(-dt * 5));
    const wob = S.kind === 'pole' ? this.fov * 0.004 : (S.kind === 'flank' || S.kind === 'low' ? 0.006 * Math.min(1, v / 40) : 0);
    cam[0] = this.at[0];
    cam[1] = this.at[1] + wob * Math.sin(this.t * 31) * 0.6;
    cam[2] = this.at[2];
    if (this.floor && S.kind !== 'flank' && S.kind !== 'low') {
      cam[1] = Math.max(cam[1], this.floor(cam[0], cam[2]) + 0.6);
    }
    cam[3] = this.eyes[0] + wob * Math.sin(this.t * 2.3) * 3;
    cam[4] = this.eyes[1] + wob * Math.sin(this.t * 3.1 + 1) * 3;
    cam[5] = this.eyes[2];
    return cam;
  }
}

/* What the strip under a film marks: where the broadcast changes camera. */
export function cutsOf(log, k, director) {
  const D = log.data;
  const w = log.stride;
  const S = log.cars.FILM_STRIDE;
  const at = {};
  const R = ring();
  const out = [];
  let was = '';
  let lap = 0;
  let last = 0;
  let hint = 0;
  for (let i = 0; i < log.n; i += 4) {
    const o = i * w + HEAD + k * S + 1;
    if (!D[o - 1]) {
      continue;
    }
    hint = nearestS(R, D[o], D[o + 2], hint);
    at.s = hint * R.step;
    if (last > R.length * 0.8 && at.s < R.length * 0.2) {
      lap += 1;
    }
    last = at.s;
    const { key } = director.shot(at.s, lap);
    if (key !== was && was) {
      out.push(D[i * w]);
    }
    was = key;
  }
  return out;
}

/* The ring's own point nearest x, z, looked for from the last. */
export function nearestS(R, x, z, from) {
  const d2 = (i) => (R.x[i] - x) ** 2 + (R.z[i] - z) ** 2;
  let i = from;
  let best = d2(i);
  for (let step = 32; step; step >>= 1) {
    let moved = true;
    while (moved) {
      moved = false;
      for (const j of [(i + step) % R.n, (i - step + R.n) % R.n]) {
        const d = d2(j);
        if (d < best) {
          best = d;
          i = j;
          moved = true;
        }
      }
    }
  }
  if (best > 1600) {
    for (let j = 0; j < R.n; j += 1) {
      const d = d2(j);
      if (d < best) {
        best = d;
        i = j;
      }
    }
  }
  return i;
}

export { HEAD };
