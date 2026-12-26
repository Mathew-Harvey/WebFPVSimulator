/*
 * course.js: a map's own drift road, as a driver needs it. Pure: no Three.js,
 * no DOM, so scripts/car-check.js drives every map's road in Node.
 *
 * ANY MAP WITH A DRIFT CAR ON A ROAD HAS A COURSE, and nobody draws it: it is
 * the road that car already drives (src/maps/built/traffic.js), the way it
 * drives it, taken every metre, with what a judge would mark out on it worked
 * out from its shape. So a map made in the builder tonight, with a road and a
 * car set to drift on it, is a drift track with corners, clipping points and
 * zones, and its author did nothing for it.
 *
 * WHAT IS WORKED OUT.
 *   the line    x, z, heading and curvature every STEP metres, the whole
 *               road's middle, and `half`, half of its width
 *   corners     the runs of one bend: where each starts, is tightest and
 *               ends, which way it goes and through how much
 *   marks       what is judged: an INNER CLIP, a flexible post on the inside
 *               at the tightest, for the nose to brush, and an OUTER ZONE, a
 *               painted box along the outside, for the tail to fill
 *   the start   in the longest straight, so a run opens with the throttle
 *   the run     one lap, or as many as make a run worth judging of a small
 *               yard, or from end to end of a road that is not a loop
 *
 * WALLS are the map's own solids (src/game/collide.js), every one that stands
 * where a car's body is, as plan segments with a radius in a grid. What a
 * quad hits, a car hits.
 *
 * RIGHT IS POSITIVE, as everywhere in src/car: d is metres right of the line.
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

import { docToWorld } from '../../maps/built/place.js';

export const STEP = 1;
/* The bodies a drift car is drawn in: a rally hatch or a motocross rider is
 * set to slide too, and is not one of these. */
const DRIFT_STYLES = new Set(['r32', 'e82']);
/* A bend tighter than this, m, is a corner; it is over when it opens past
 * the second; and a corner turns through at least this, rad. */
const CORNER_R = 60;
const OPEN_R = 95;
const CORNER_TURN = 0.5;
/* AND A FAST ONE, on a road that says it has some (`fast`): wide enough that
 * nothing above calls it a bend, and far enough round that it is the best slide
 * of the lap. Futamine's last corner is one, 200 m of it before the straight,
 * and without it the last 900 m of a run had nothing to do in them. m, m,
 * and how far from any other bend. `fast` is how far round it has to go, rad. */
const FAST = { radius: 140, open: 230, clear: 25, over: 18 };
/* BOXES DOWN A LONG STRAIGHT, one side and then the other, to swing the car
 * through or only steer over: a street circuit has half a minute of straight in
 * a lap, and nothing in it to do. A straight is no tighter than `bend`, 1/m, and
 * at least `least` long, with none of them in its first `after` and last
 * `before` metres. They are `apart`, `some` in a row, and a rest between rows.
 * Their middles are `aside`: with all of the help a car is steered across a road
 * at a few metres a second, and one at the very edge was gone by before it was
 * reached. They pay points and are no part of the hundred: a rival is not made
 * to. */
const SWAYS = {
  bend: 0.0052, least: 300, after: 90, before: 100, apart: 62, some: 6, rest: 90, len: 20, wide: 2.6, aside: 2.1, room: 4,
};
/* A run is at least this long, m, and a loop is not run more than this. */
const RUN_MIN = 1500;
const LAPS_MAX = 5;

export const isDriftCar = (v) => v.drift > 0 && DRIFT_STYLES.has(v.style);

/* The one road of a map's traffic with the most drift cars on it, or -1. */
export function driftRoadOf(traffic) {
  const n = new Map();
  for (const v of (traffic && traffic.vehicles) || []) {
    if (isDriftCar(v)) {
      n.set(v.road, (n.get(v.road) || 0) + 1);
    }
  }
  let best = -1;
  let most = 0;
  for (const [road, k] of n) {
    const L = traffic.roads[road].length;
    if (k * 1000 + L > most) {
      most = k * 1000 + L;
      best = road;
    }
  }
  return best;
}

/*
 * The course of a map: its traffic, and { id, name }. Null when no drift car
 * drives there. `opts.grip` is the grip off the road, 1 for more paving.
 */
export function driftCourse(traffic, opts = {}) {
  const at = driftRoadOf(traffic);
  if (at < 0 || !traffic.field) {
    return null;
  }
  const lane = traffic.roads[at];
  const drawn = traffic.drawn.find((r) => r.element === lane.element);
  if (!drawn || drawn.line.points.length < 8) {
    return null;
  }
  let pts = drawn.line.points.map((p) => docToWorld(traffic.field.width, traffic.field.depth, p.x, p.y, 0));
  if (lane.reverse) {
    pts = pts.reverse();
  }
  return courseOf(pts, {
    ...opts, closed: Boolean(drawn.closed), half: drawn.width / 2, road: at,
  });
}

/* A course from any line of world points { x, z }. */
export function courseOf(pts, {
  id = '', name = '', closed = true, half = 6, road = -1, grip = 0.62, start = null, laps = 0, fast = 0,
} = {}) {
  const P = closed ? [...pts, pts[0]] : pts;
  const S = [0];
  for (let i = 1; i < P.length; i += 1) {
    const dx = P[i].x - P[i - 1].x;
    const dz = P[i].z - P[i - 1].z;
    S.push(S[i - 1] + Math.sqrt(dx * dx + dz * dz));
  }
  const length = S[S.length - 1];
  const n = Math.max(8, Math.round(length / STEP));
  const ds = length / n;
  const m = closed ? n : n + 1;
  const x = new Float64Array(m);
  const z = new Float64Array(m);
  let j = 0;
  for (let i = 0; i < m; i += 1) {
    const s = Math.min(length, i * ds);
    while (j < S.length - 2 && S[j + 1] < s) {
      j += 1;
    }
    const u = S[j + 1] > S[j] ? (s - S[j]) / (S[j + 1] - S[j]) : 0;
    x[i] = P[j].x + (P[j + 1].x - P[j].x) * u;
    z[i] = P[j].z + (P[j + 1].z - P[j].z) * u;
  }
  const C = {
    id, name, closed, half, road, grip, length, ds, n: m, x, z, tx: new Float64Array(m), tz: new Float64Array(m), k: new Float64Array(m),
  };
  const wrap = (i) => (closed ? ((i % m) + m) % m : (i < 0 ? 0 : (i >= m ? m - 1 : i)));
  C.wrap = wrap;
  for (let i = 0; i < m; i += 1) {
    const a = wrap(i - 1);
    const b = wrap(i + 1);
    const dx = x[b] - x[a];
    const dz = z[b] - z[a];
    const l = Math.sqrt(dx * dx + dz * dz) || 1;
    C.tx[i] = dx / l;
    C.tz[i] = dz / l;
  }
  /* The bend, right positive, over a car's length each way: the road's own
   * bends step from nothing to all at once, and nobody drives that. */
  const w = Math.max(2, Math.round(4 / ds));
  for (let i = 0; i < m; i += 1) {
    const a = wrap(i - w);
    const b = wrap(i + w);
    const cross = C.tx[a] * C.tz[b] - C.tz[a] * C.tx[b];
    const dot = C.tx[a] * C.tx[b] + C.tz[a] * C.tz[b];
    const span = closed ? 2 * w * ds : Math.max(ds, (b - a) * ds);
    C.k[i] = Math.atan2(cross, dot) / span;
  }
  C.corners = [];
  corners(C, CORNER_R, OPEN_R, CORNER_TURN);
  if (fast) {
    const tight = C.corners;
    C.corners = [];
    /* a surveyed road wavers by the metre, and a wide bend is lost in that */
    const over = Math.round(FAST.over / ds);
    const even = new Float64Array(m);
    for (let i = 0; i < m; i += 1) {
      for (let q = -over; q <= over; q += 1) {
        even[i] += C.k[wrap(i + q)] / (2 * over + 1);
      }
    }
    corners(C, FAST.radius, FAST.open, fast, even);
    const near = (a, b) => (closed
      ? wrapS(C, a.s0 - b.s1) < FAST.clear || wrapS(C, b.s0 - a.s1) < FAST.clear || wrapS(C, a.s0 - b.s0) < b.length || wrapS(C, b.s0 - a.s0) < a.length
      : a.s0 - b.s1 < FAST.clear && b.s0 - a.s1 < FAST.clear);
    for (const c of C.corners) {
      /* nor one that a piece of a lap stops in the middle of */
      if ((closed || (c.s0 > 5 && c.s1 < length - 5)) && !tight.some((t) => near(c, t))) {
        tight.push(Object.assign(c, { fast: true }));
      }
    }
    C.corners = tight;
    number(C);
  }
  C.startS = start === null ? startOf(C) : start;
  C.laps = closed ? (laps || Math.min(LAPS_MAX, Math.max(1, Math.ceil(RUN_MIN / length)))) : 1;
  C.runLength = closed ? C.laps * length : length - C.startS - 6;
  marks(C);
  C.sways = sways(C);
  return C;
}

function sways(C) {
  const { n, ds, closed, wrap, half } = C;
  const out = [];
  if (half < SWAYS.room) {
    return out;
  }
  /* gone round to where a bend is, so that no straight is cut in two */
  let first = 0;
  while (closed && first < n && Math.abs(C.k[first]) < SWAYS.bend) {
    first += 1;
  }
  const wide = Math.min(SWAYS.wide, half * 0.5);
  let from = -1;
  for (let i = 0; i <= n; i += 1) {
    const flat = i < n && Math.abs(C.k[wrap(first + i)]) < SWAYS.bend;
    if (flat && from < 0) {
      from = i;
    } else if (!flat && from >= 0) {
      const long = (i - from) * ds;
      const last = long < SWAYS.least ? -1 : long - SWAYS.before - SWAYS.len;
      for (let m = SWAYS.after; m <= last;) {
        const many = Math.min(SWAYS.some, 1 + Math.floor((last - m) / SWAYS.apart));
        /* one or two by themselves are not a row */
        for (let q = 0; many > 2 && q < many; q += 1) {
          const s0 = wrapS(C, (first + from) * ds + m + q * SWAYS.apart);
          const side = q % 2 ? 1 : -1;
          const past = fromStart(C, s0);
          /* not over the line, or its squares */
          if (past > 12 && past + SWAYS.len < C.length - 12) {
            out.push({
              i: out.length, s0, s: wrapS(C, s0 + SWAYS.len / 2), len: SWAYS.len, wide, side, d: side * Math.min(SWAYS.aside, half - wide / 2 - 0.3),
            });
          }
        }
        m += many * SWAYS.apart + SWAYS.rest;
      }
      from = -1;
    }
  }
  return out;
}

function corners(C, radius, open, turned, k = C.k) {
  const { n, ds, closed, wrap } = C;
  const inA = (i) => Math.abs(k[wrap(i)]) > 1 / open;
  /* begin where the road is straight, so no corner is cut in two */
  let first = 0;
  if (closed) {
    while (first < n && inA(first)) {
      first += 1;
    }
    if (first >= n) {
      first = 0;
    }
  }
  let i = 0;
  while (i < n) {
    const at = first + i;
    if (!inA(at)) {
      i += 1;
      continue;
    }
    const dir = Math.sign(k[wrap(at)]);
    let e = i;
    let turn = 0;
    let most = 0;
    let gap = 0;
    let last = i;
    /* a short straight between two bends the same way is one corner */
    while (e < n && gap * ds < 9) {
      const q = k[wrap(first + e)];
      if (inA(first + e) && Math.sign(q) === dir) {
        turn += Math.abs(q) * ds;
        most = Math.max(most, Math.abs(q));
        gap = 0;
        last = e;
      } else if (Math.sign(q) !== dir && inA(first + e)) {
        break;
      } else {
        gap += 1;
      }
      e += 1;
    }
    if (most > 1 / radius && turn > turned) {
      /* the tightest: the middle of what is as tight as it gets */
      let a = -1;
      let b = -1;
      for (let q = i; q <= last; q += 1) {
        if (Math.abs(k[wrap(first + q)]) > most * 0.93) {
          a = a < 0 ? q : a;
          b = q;
        }
      }
      const mid = Math.round((a + b) / 2);
      C.corners.push({
        i: C.corners.length,
        s0: wrap(first + i) * ds,
        s1: wrap(first + last) * ds,
        apex: wrap(first + mid) * ds,
        length: (last - i) * ds,
        dir,
        turn,
        radius: 1 / most,
      });
    }
    i = Math.max(last + 1, i + 1);
  }
  number(C);
}

function number(C) {
  C.corners.sort((a, b) => a.s0 - b.s0);
  C.corners.forEach((c, q) => {
    c.i = q;
    c.name = `Turn ${q + 1}`;
  });
}

/* The start: far enough back in the longest straight to arrive with speed. */
function startOf(C) {
  if (!C.closed || !C.corners.length) {
    return Math.min(8, C.length * 0.05);
  }
  let best = 0;
  let most = -1;
  const N = C.corners.length;
  for (let i = 0; i < N; i += 1) {
    const a = C.corners[i];
    const b = C.corners[(i + 1) % N];
    const gap = ((b.s0 - a.s1) % C.length + C.length) % C.length;
    if (gap > most) {
      most = gap;
      best = a.s1 + Math.max(4, Math.min(gap * 0.3, gap - 75));
    }
  }
  return best % C.length;
}

/* How far round from the start a place on the line is. */
export function fromStart(C, s) {
  const d = s - C.startS;
  return C.closed ? ((d % C.length) + C.length) % C.length : d;
}

/* How far into a run its last bend begins, m. The corners are in the order of
 * the lap, and a lap's line is anywhere on it: the last of the list was the
 * first one met on half the circuits. */
export function lastBend(C) {
  let far = 0;
  for (const c of C.corners) {
    far = Math.max(far, fromStart(C, c.s0));
  }
  return (C.closed ? (C.laps - 1) * C.length : 0) + far;
}

/* What is judged, in the order it is met. */
function marks(C) {
  C.marks = [];
  const { half } = C;
  for (const c of C.corners) {
    /* the inside, on the edge of the road, at the tightest: right for a
     * right hander */
    C.marks.push({
      kind: 'clip', corner: c.i, s: c.apex, d: c.dir * (half - 0.35), side: c.dir, reach: Math.min(3.6, half * 0.55),
    });
    /* the outside: a long corner is filled in its second half and on the way
     * out, where a car with the power down wants to go; a tight one before
     * it, where it is thrown in */
    const late = c.turn > 1.1;
    /* a kink has only its inside: from the outside of one to its post is
     * further across than the road is long */
    if (!late && c.length < 26) {
      continue;
    }
    const len = Math.max(12, Math.min(24, c.length * 0.5));
    const from = late ? c.s1 - len * 0.45 : c.s0 - len * 0.75;
    const wide = Math.min(3, half * 0.5);
    if (c.fast) {
      /* and where it is thrown in, which is what one this fast is about */
      C.marks.push({
        kind: 'zone', corner: c.i, s: wrapS(C, c.s0 + len * 0.7), s0: wrapS(C, c.s0 + len * 0.2), len, d: -c.dir * (half - wide / 2 - 0.25), side: -c.dir, wide,
      });
    }
    C.marks.push({
      kind: 'zone', corner: c.i, s: wrapS(C, from + len / 2), s0: wrapS(C, from), len, d: -c.dir * (half - wide / 2 - 0.25), side: -c.dir, wide,
    });
  }
  /* a zone over the next corner's own clip or across the start is left out */
  C.marks = C.marks.filter((m) => {
    const t = fromStart(C, m.s0 ?? m.s);
    return !(m.kind === 'zone' && (t + m.len > C.length || (!C.closed && t < 4)));
  });
  C.marks.sort((a, b) => fromStart(C, a.s0 ?? a.s) - fromStart(C, b.s0 ?? b.s));
  let clip = 0;
  let zone = 0;
  C.marks.forEach((m, i) => {
    m.i = i;
    m.name = m.kind === 'clip' ? `Clip ${clip += 1}` : `Zone ${zone += 1}`;
  });
}

export function wrapS(C, s) {
  if (!C.closed) {
    return s < 0 ? 0 : (s > C.length ? C.length : s);
  }
  const r = s % C.length;
  return r < 0 ? r + C.length : r;
}

/* The line at s, d metres to its right, into `out`: x, z, hx, hz, k. */
export function at(C, s, d, out) {
  const f = wrapS(C, s) / C.ds;
  let i = Math.floor(f);
  const u = f - i;
  i = C.wrap(i);
  const j = C.wrap(i + 1);
  let hx = C.tx[i] + (C.tx[j] - C.tx[i]) * u;
  let hz = C.tz[i] + (C.tz[j] - C.tz[i]) * u;
  const l = Math.sqrt(hx * hx + hz * hz) || 1;
  hx /= l;
  hz /= l;
  out.x = C.x[i] + (C.x[j] - C.x[i]) * u - hz * d;
  out.z = C.z[i] + (C.z[j] - C.z[i]) * u + hx * d;
  out.hx = hx;
  out.hz = hz;
  out.k = C.k[i] + (C.k[j] - C.k[i]) * u;
  return out;
}

/*
 * Where on the course a point is, into `out` { i, s, d, hx, hz }: from out.i, the
 * place it was at last, a few metres each way, and all of it when it is lost
 * or `far` is asked for.
 */
export function find(C, x, z, out, far = false) {
  const { n, wrap } = C;
  let best = Infinity;
  let bi = 0;
  const near = !far && out.i >= 0 && out.i < n;
  if (near) {
    for (let q = -14; q <= 14; q += 1) {
      const i = wrap(out.i + q);
      const dx = x - C.x[i];
      const dz = z - C.z[i];
      const m = dx * dx + dz * dz;
      if (m < best) {
        best = m;
        bi = i;
      }
    }
  }
  if (!near || best > (C.half + 14) * (C.half + 14)) {
    best = Infinity;
    for (let i = 0; i < n; i += 1) {
      const dx = x - C.x[i];
      const dz = z - C.z[i];
      const m = dx * dx + dz * dz;
      if (m < best) {
        best = m;
        bi = i;
      }
    }
  }
  const dx = x - C.x[bi];
  const dz = z - C.z[bi];
  const hx = C.tx[bi];
  const hz = C.tz[bi];
  out.i = bi;
  out.s = wrapS(C, bi * C.ds + dx * hx + dz * hz);
  out.d = -dx * hz + dz * hx;
  out.hx = hx;
  out.hz = hz;
  return out;
}

/* ------------------------------------------------------------------ *
 * The walls.
 * ------------------------------------------------------------------ */

const CELL = 6;
/* A solid is a wall to a car when it stands in this band over the road, m:
 * under the first it is a kerb, over the second it is a bridge. */
const LOW = 0.22;
const HIGH = 1.05;

export class Walls {
  constructor() {
    /* six numbers a wall: the two ends, the radius, and how it gives */
    this.d = [];
    /* and how high it stands, m in the world, where that is known */
    this.tops = [];
    this.cells = new Map();
    this.stamp = [];
    this.asked = 0;
  }

  get size() {
    return this.d.length / 6;
  }

  top(i) {
    return this.hi ? this.hi[i] : this.tops[i];
  }

  add(ax, az, bx, bz, r, soft = 0, top = Infinity) {
    const i = this.d.length / 6;
    this.d.push(ax, az, bx, bz, r, soft);
    this.tops.push(top);
    this.stamp.push(0);
    const L = Math.max(1, Math.ceil(Math.sqrt((bx - ax) ** 2 + (bz - az) ** 2) / (CELL * 0.5)));
    const seen = new Set();
    for (let q = 0; q <= L; q += 1) {
      const x = ax + ((bx - ax) * q) / L;
      const z = az + ((bz - az) * q) / L;
      for (let gx = Math.floor((x - r) / CELL); gx <= Math.floor((x + r) / CELL); gx += 1) {
        for (let gz = Math.floor((z - r) / CELL); gz <= Math.floor((z + r) / CELL); gz += 1) {
          const key = gx * 65536 + gz;
          if (!seen.has(key)) {
            seen.add(key);
            const c = this.cells.get(key);
            if (c) {
              c.push(i);
            } else {
              this.cells.set(key, [i]);
            }
          }
        }
      }
    }
  }

  /* Everything of `colliders` near the course, as walls. `y(x, z)` is the
   * ground there. */
  static of(colliders, C, y = () => 0, reach = 26) {
    const W = new Walls();
    if (!colliders) {
      return W;
    }
    /* a map's own, before or after it is built for flying in */
    const K = colliders.fr ? {
      ax: colliders.fax, ay: colliders.fay, az: colliders.faz, bx: colliders.fbx, by: colliders.fby, bz: colliders.fbz, r: colliders.fr, box: colliders.fbox,
    } : colliders;
    const probe = { i: -1 };
    const near = (x, z) => {
      find(C, x, z, probe, true);
      const i = probe.i;
      const dx = x - C.x[i];
      const dz = z - C.z[i];
      return dx * dx + dz * dz < (C.half + reach) * (C.half + reach);
    };
    const n = K.r.length;
    for (let i = 0; i < n; i += 1) {
      const ax = K.ax[i];
      const az = K.az[i];
      const bx = K.bx[i];
      const bz = K.bz[i];
      const mx = (ax + bx) / 2;
      const mz = (az + bz) / 2;
      const long = Math.max(Math.abs(bx - ax), Math.abs(bz - az));
      if (!near(mx, mz) && !(long > 20 && (near(ax, az) || near(bx, bz)))) {
        continue;
      }
      const g = y(mx, mz);
      const y0 = Math.min(K.ay[i], K.by[i]) - g;
      const y1 = Math.max(K.ay[i], K.by[i]) - g;
      if (K.box[i]) {
        if (y1 < LOW || y0 > HIGH) {
          continue;
        }
        const x0 = Math.min(ax, bx);
        const x1 = Math.max(ax, bx);
        const z0 = Math.min(az, bz);
        const z1 = Math.max(az, bz);
        const h = y1 + g;
        W.add(x0, z0, x1, z0, 0.02, 0, h);
        W.add(x1, z0, x1, z1, 0.02, 0, h);
        W.add(x1, z1, x0, z1, 0.02, 0, h);
        W.add(x0, z1, x0, z0, 0.02, 0, h);
      } else {
        const r = K.r[i];
        if (y1 + r < LOW || y0 - r > HIGH) {
          continue;
        }
        /* the part of a leaning one that stands in the band */
        let u0 = 0;
        let u1 = 1;
        const dy = K.by[i] - K.ay[i];
        if (Math.abs(dy) > 0.5) {
          const a = (HIGH + r + g - K.ay[i]) / dy;
          const b = (LOW - r + g - K.ay[i]) / dy;
          u0 = Math.max(0, Math.min(a, b));
          u1 = Math.min(1, Math.max(a, b));
          if (u0 >= u1) {
            continue;
          }
        }
        W.add(ax + (bx - ax) * u0, az + (bz - az) * u0, ax + (bx - ax) * u1, az + (bz - az) * u1, r, 0, y1 + g + r);
      }
    }
    return W;
  }

  /* Each wall within a cell of (x, z), once: visit(i). */
  each(x, z, visit) {
    this.asked += 1;
    const gx = Math.floor(x / CELL);
    const gz = Math.floor(z / CELL);
    for (let a = gx - 1; a <= gx + 1; a += 1) {
      for (let b = gz - 1; b <= gz + 1; b += 1) {
        const c = this.cells.get(a * 65536 + b);
        if (!c) {
          continue;
        }
        for (let q = 0; q < c.length; q += 1) {
          if (this.stamp[c[q]] !== this.asked) {
            this.stamp[c[q]] = this.asked;
            visit(c[q]);
          }
        }
      }
    }
  }

  /* How far to the nearest wall going (dx, dz) from (x, z), up to `most`. */
  ray(x, z, dx, dz, most) {
    let best = most;
    for (let t = 0; t <= most; t += CELL) {
      this.each(x + dx * t, z + dz * t, (i) => {
        const D = this.d;
        const o = i * 6;
        const r = D[o + 4];
        const ex = D[o + 2] - D[o];
        const ez = D[o + 3] - D[o + 1];
        const L = ex * ex + ez * ez;
        if (L < 1e-6 || r > 0.2) {
          /* a post, or a thick rail by its two ends and its middle */
          for (let q = 0; q <= (L < 1e-6 ? 0 : 2); q += 1) {
            const px = D[o] + ex * q * 0.5 - x;
            const pz = D[o + 1] + ez * q * 0.5 - z;
            const along = px * dx + pz * dz;
            const off = Math.abs(-px * dz + pz * dx);
            if (off < r && along > 0) {
              best = Math.min(best, along - Math.sqrt(r * r - off * off));
            }
          }
        }
        if (L >= 1e-6) {
          const den = dx * ez - dz * ex;
          if (Math.abs(den) > 1e-9) {
            const px = D[o] - x;
            const pz = D[o + 1] - z;
            const tt = (px * ez - pz * ex) / den;
            const u = (px * dz - pz * dx) / den;
            if (tt > 0 && u >= 0 && u <= 1) {
              best = Math.min(best, tt - r);
            }
          }
        }
      });
      if (best < t) {
        break;
      }
    }
    return Math.max(0, best);
  }
}

/* The room there is each side of the line before a wall, up to `most` m. */
export function room(C, W, most = 24) {
  C.roomL = new Float32Array(C.n);
  C.roomR = new Float32Array(C.n);
  for (let i = 0; i < C.n; i += 1) {
    if (W.level) {
      /* walls with a height, asked at the road's */
      W.at(W.level(C.x[i], C.z[i]));
    }
    C.roomR[i] = W.ray(C.x[i], C.z[i], -C.tz[i], C.tx[i], most);
    C.roomL[i] = W.ray(C.x[i], C.z[i], C.tz[i], -C.tx[i], most);
  }
  /* a mark no car could reach is moved in to where one can */
  for (const m of [...C.marks, ...C.sways]) {
    const i = C.wrap(Math.round(m.s / C.ds));
    const free = (m.side > 0 ? C.roomR[i] : C.roomL[i]) - (m.kind === 'clip' ? 0.5 : 0.3 + m.wide / 2);
    if (Math.abs(m.d) > free) {
      m.d = m.side * Math.max(1, free);
    }
  }
  return C;
}
