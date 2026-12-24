/*
 * riders.js: the bot rider of a downhill course, as the physics module
 * takes them, and what they do over the ground. Pure: no Three.js, so the
 * Node check drives the same numbers the browser draws and the camera judge
 * reads (scripts/downhill-check.js).
 *
 * THE PHYSICS DRIVES THEM, as it drives Ridgeline MX's bikes and a built
 * map's cars (../moto/traffic.js, src/native/world.c section 5): a rider's
 * place on the line is a pure function of the lap clock worked out inside
 * the module, so the same flight meets the same riders on every run, and a
 * rider is solid to a quad. Nothing here is a new kind of mover: the
 * module is handed a box on a road.
 *
 * ONE RIDER AT A TIME, against the clock: the owner, 2026-12-23, "one rider
 * at a time only, its a time trial". So a rider stands at the gate, drops
 * in, and has the hill to themselves until they have crossed the line and
 * stopped, and only then does the next one roll up to the gate.
 *
 * ONE ROAD, A LOOP. A downhill course has a top and a bottom, and the
 * module drives a closed road lap after lap. So the road is the course from
 * the start gate to the end of the finish arena, then back to the gate deep
 * under the hill where nobody sees it, every point well under the ground
 * above it. There are two riders on it, half a lap of time apart, and the
 * way back is made as long as it has to be for that: the one is under the
 * hill for all of the other's run. The road has a knot in it just past the
 * arena and another just before the gate, tight enough that the module slows
 * a rider to a walk for each: so they brake to a stand after the line, and
 * leave the gate slowly.
 *
 * WHAT IS DRAWN AT THE TWO ENDS is a rider standing: at the gate from when
 * the one before has finished until their own turn, and in the arena once
 * they are down. Their box is in the rock for that, or a wheel's turn away.
 *
 * WHAT A RIDER DOES OVER THE GROUND is this file's, a pure function of how
 * far round the loop it is: its height (the course's ground, or the arc of
 * a flight off a lip or a drop), its nose up or down with the slope, its
 * lean through a turn, and, in the air, a style picked by a hash of its
 * slot, its lap and the flight, so the same on every page and different
 * every lap: a CLEAN one, a WHIP (the back wheel thrown out to one side), a
 * TABLE (the bike laid flat under the rider) or a NO HANDER's stand in, a
 * TUCK. On the stairs a rider chatters over the nosings.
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

import { courseOf, pointAt, sc } from './course.js';
import { groundOf } from './ground.js';
import { lineOf } from './line.js';

/* A rider's top speed, m/s (about 50 km/h), and the most it corners at,
 * m/s/s: a 10 m bend at 8.4 m/s. The module pulls away at its own fixed
 * 2.5 m/s/s, slow for a bike down a hill, so no bend on a course is
 * tighter than 6 m and the riders are rarely far under their top speed. */
export const TOP = 14;
export const LATERAL = 7;

/* A rider's solid, metres: wheel to wheel, bar to bar, ground to helmet. */
export const BIKE = { length: 1.8, width: 0.75, height: 1.7 };

/* How many of them the module drives, one of the two on the hill at once, and
 * who they are by turns: [name, bike frame, jersey]. */
export const RIDERS = 2;
export const WHO = [
  ['Kaito', 'dhOrange', 'dhNavy'], ['Rin', 'dhTeal', 'dhYellow'], ['Sora', 'dhRed', 'dhWhite'], ['Haru', 'dhLime', 'dhPurple'], ['Mei', 'dhWhite', 'dhRed'],
];
/* From the lap clock's nought to the first rider dropping in, seconds: time
 * for whoever is filming to be off the deck and beside the gate. And how long
 * the hill is empty between one rider stopping and the next dropping in. */
export const LEAD = 4;
export const REST = 7;
/* How long the take runs on after the line, seconds. */
const TAIL = 1.5;
/* The module's own pull and brake, m/s/s (VEHICLE_ACCEL and VEHICLE_BRAKE in
 * src/native/world.c), and the half chord it reads a bend across, metres
 * (ROAD_WINDOW). */
const PULL = 2.5;
const STOP = 4;
const WINDOW = 1.5;
/* The first metres off the gate are drawn from a stand and not at the speed
 * the module comes out of its knot at. */
export const ROLL = 8;

/* How deep under the hill the way back runs, metres. */
const UNDER = 30;

/* How far before a lip the turn that throws a whip begins, metres. */
const CARVE = 4.5;

/* A fixed integer hash to [0, 1). */
export function hash01(a, b, c) {
  let h = Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca77) ^ Math.imul(c | 0, 0xc2b2ae3d);
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export const STYLE_CLEAN = 0;
export const STYLE_WHIP = 1;
export const STYLE_TABLE = 2;
export const STYLE_TUCK = 3;
export const STYLE_NAMES = ['Clean', 'Whip', 'Table top', 'Tuck'];

/*
 * THE KNOT: a tight weave along a heading, `n` weaves of 3 m each, a point
 * every 0.3 m, starting at `from` and going `dir` along (hx, hz). What the
 * module makes of it is a bend a metre and a half across, which nobody takes
 * faster than a jog. No point of it turns past the module's 30 degrees.
 */
function knot(from, hx, hz, n, out, last) {
  const STEP = 0.3;
  const K = Math.round((3 * n) / STEP);
  for (let i = 1; i <= K; i += 1) {
    const u = i * STEP;
    /* in over four points at the end the course is at, and over a whole
     * weave at the other */
    const v = K * STEP - u;
    const t = last ? Math.min(1, u / 3, v / 1.2) : Math.min(1, u / 1.2, v / 3);
    const w = 0.4 * t * WEAVE[(i % 10 + 10) % 10];
    out.push({ x: from.x + hx * u - hz * w, z: from.z + hz * u + hx * w });
  }
}
/* sin(2 pi i / 10), as numbers: nothing here is left to an engine's sine. */
const WEAVE = [0, 0.5877852523, 0.9510565163, 0.9510565163, 0.5877852523, 0, -0.5877852523, -0.9510565163, -0.9510565163, -0.5877852523];

/*
 * THE WAY BACK UP A LONG HILL. The curve wayBack draws is pulled one way at
 * the finish and the same way at the gate, and where the way back is hardly
 * longer than the way down it folds on itself. So on an open course it is
 * the oldest road there is between two headings: round a circle `m` metres
 * across half, straight, and round another the same.
 */
function looped(from, a, to, b, m, out) {
  const c0 = { x: from.x + a.hz * m, z: from.z - a.hx * m };
  const c1 = { x: to.x + b.hz * m, z: to.z - b.hx * m };
  let dx = c1.x - c0.x;
  let dz = c1.z - c0.z;
  const l = Math.sqrt(dx * dx + dz * dz) || 1;
  dx /= l;
  dz /= l;
  /* a stride under two metres long, which the module cuts in two */
  const STRIDE = 1.85;
  const T = sc(STRIDE / m, {});
  const apart = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.z - q.z) * (p.z - q.z);
  /* round c from heading (hx, hz) until it is (tx, tz), a stride at a time */
  const round = (c, hx, hz, tx, tz) => {
    for (let k = 0; k < 7 * m; k += 1) {
      const nx = hx * T.c + hz * T.s;
      const nz = hz * T.c - hx * T.s;
      const was = hx * tz - hz * tx;
      const now = nx * tz - nz * tx;
      if (was <= 0 && now > 0 && nx * tx + nz * tz > 0) {
        return;
      }
      hx = nx;
      hz = nz;
      out.push({ x: c.x - hz * m, z: c.z + hx * m });
    }
  };
  round(c0, a.hx, a.hz, dx, dz);
  const s0 = { x: c0.x - dz * m, z: c0.z + dx * m };
  const n = Math.max(1, Math.round(l / STRIDE));
  for (let k = 1; k <= n; k += 1) {
    out.push({ x: s0.x + (dx * l * k) / n, z: s0.z + (dz * l * k) / n });
  }
  round(c1, dx, dz, b.hx, b.hz);
  /* the last of it within a stride of the gate's own knot */
  while (out.length > 1 && apart(out[out.length - 1], to) < 0.4) {
    out.pop();
  }
  out.push({ x: to.x, z: to.z });
}

/*
 * The way back, `m` how hard it pulls away: the knot past the arena, a
 * Hermite curve heading on from there and round to the gate, heading in, a
 * point a metre or so apart, and the knot before the gate, every point
 * UNDER metres under the lowest ground along it. The longer `m`, the longer
 * the way.
 */
function wayBack(course, ground, m) {
  const P = course.points;
  const a = P[P.length - 1];
  const b = P[0];
  const KNOT = 6;
  const out = [];
  knot(a, a.hx, a.hz, KNOT / 3, out, false);
  const from = out[out.length - 1];
  const to = { x: b.x - b.hx * (KNOT + 0.3), z: b.z - b.hz * (KNOT + 0.3) };
  const ax = a.hx * m;
  const az = a.hz * m;
  const bx = b.hx * m;
  const bz = b.hz * m;
  const K = course.open ? 0 : 3000;
  if (course.open) {
    looped(from, a, to, b, m, out);
  }
  let last = from;
  let acc = 0;
  for (let i = 1; i <= K; i += 1) {
    const t = i / K;
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    const p = {
      x: h00 * from.x + h10 * ax + h01 * to.x + h11 * bx,
      z: h00 * from.z + h10 * az + h01 * to.z + h11 * bz,
    };
    const ex = p.x - last.x;
    const ez = p.z - last.z;
    acc += Math.sqrt(ex * ex + ez * ez);
    last = p;
    const rx = to.x - p.x;
    const rz = to.z - p.z;
    if (i === K || (acc >= 1 && rx * rx + rz * rz > 0.4)) {
      out.push(p);
      acc = 0;
    }
  }
  knot(to, b.hx, b.hz, KNOT / 3, out, true);
  let low = Infinity;
  for (let i = 0; i < out.length; i += 4) {
    const h = ground.floor(out[i].x, out[i].z);
    if (h < low) {
      low = h;
    }
  }
  /* Down into the hill from the finish and up out of it into the gate, over
   * the knots and a few points more, so no segment of the road is a cliff. */
  let y = low - UNDER;
  const y0 = course.rideLine(course.length);
  const y1 = course.rideLine(0);
  const EASE = 50;
  const n = out.length;
  for (let i = 0; i < n; i += 1) {
    const p = out[i];
    if (course.open) {
      /* and on a long hill it follows the ground down there */
      y = ground.floor(p.x, p.z) - UNDER;
    }
    if (i < EASE) {
      const t = (i + 1) / EASE;
      p.y = y0 + (y - y0) * t;
    } else if (i >= n - EASE) {
      const t = (n - i) / (EASE + 1);
      p.y = y1 + (y - y1) * t;
    } else {
      p.y = y;
    }
  }
  return out;
}

/*
 * How the module will drive a closed road: metres round to each point (D),
 * and seconds (T), worked out as it does (src/native/world.c profile_for):
 * what the bend allows at each point, then no quicker up or down to it than
 * it can pull or brake, twice round because the road has no start. The
 * module's own table is what moves a rider; this is only for where to put
 * them down and how long a run is, and scripts/downhill-check.js holds the
 * one to the other.
 */
function timed(road) {
  /* the module cuts a segment longer than a metre into equal pieces, and a
   * bend is felt a piece either side: so are they here */
  const pts = [];
  const D0 = [0];
  const own = [];
  for (let i = 0; i < road.length; i += 1) {
    const p = road[i];
    const q = road[(i + 1) % road.length];
    const ex = q.x - p.x;
    const ey = q.y - p.y;
    const ez = q.z - p.z;
    const len = Math.sqrt(ex * ex + ey * ey + ez * ez);
    const k = Math.max(1, Math.ceil(len));
    own.push(pts.length);
    for (let j = 0; j < k; j += 1) {
      pts.push({ x: p.x + (ex * j) / k, z: p.z + (ez * j) / k });
      D0.push(D0[D0.length - 1] + len / k);
    }
  }
  own.push(pts.length);
  const N = pts.length;
  const D = Float64Array.from(D0);
  const loop = D[N];
  const bend = new Float64Array(N);
  const A = { x: 0, z: 0 };
  const C = { x: 0, z: 0 };
  /* the place WINDOW behind or ahead of point i, walked to from it */
  const walk = (i, way, out) => {
    let left = WINDOW;
    let k = i;
    for (let n = 0; n < 40; n += 1) {
      const seg = way > 0 ? k : (k + N - 1) % N;
      const len = D[seg + 1] - D[seg];
      const to = way > 0 ? (k + 1) % N : seg;
      if (len >= left) {
        const f = left / len;
        out.x = pts[k].x + (pts[to].x - pts[k].x) * f;
        out.z = pts[k].z + (pts[to].z - pts[k].z) * f;
        return;
      }
      left -= len;
      k = to;
    }
  };
  for (let i = 0; i < N; i += 1) {
    walk(i, -1, A);
    walk(i, 1, C);
    const abx = pts[i].x - A.x;
    const abz = pts[i].z - A.z;
    const bcx = C.x - pts[i].x;
    const bcz = C.z - pts[i].z;
    const cx = C.x - A.x;
    const cz = C.z - A.z;
    const den = Math.sqrt(abx * abx + abz * abz) * Math.sqrt(bcx * bcx + bcz * bcz) * Math.sqrt(cx * cx + cz * cz);
    const k = den > 0 ? (2 * Math.abs(abx * bcz - abz * bcx)) / den : 0;
    bend[i] = k > 2 ? 2 : k;
  }
  const v = new Float64Array(N);
  for (let i = 0; i < N; i += 1) {
    const k = Math.max(bend[i], bend[(i + 1) % N], bend[(i + N - 1) % N]);
    v[i] = k > 0 ? Math.min(TOP, Math.sqrt(LATERAL / k)) : TOP;
  }
  for (let n = 0; n < 2 * N; n += 1) {
    const i = n % N;
    const j = (i + 1) % N;
    v[j] = Math.min(v[j], Math.sqrt(v[i] * v[i] + 2 * PULL * (D[i + 1] - D[i])));
  }
  for (let n = 2 * N - 1; n >= 0; n -= 1) {
    const i = n % N;
    const j = (i + 1) % N;
    v[i] = Math.min(v[i], Math.sqrt(v[j] * v[j] + 2 * STOP * (D[i + 1] - D[i])));
  }
  const T = new Float64Array(N + 1);
  for (let i = 0; i < N; i += 1) {
    T[i + 1] = T[i] + (2 * (D[i + 1] - D[i])) / (v[i] + v[(i + 1) % N]);
  }
  return {
    D: Float64Array.from(own, (i) => D[i]), T: Float64Array.from(own, (i) => T[i]), loop, lap: T[N],
  };
}

/* Y at x on a table of two rising columns. */
function read(X, Y, x) {
  let lo = 0;
  let hi = X.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (X[mid] <= x) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  const span = X[hi] - X[lo];
  return Y[lo] + (Y[hi] - Y[lo]) * (span > 0 ? (x - X[lo]) / span : 0);
}

/*
 * A LONG COURSE FOR THE MODULE'S TABLE, which holds 8,192 points of one road
 * and cuts whatever is over a metre long in two. A metre in plan down a hill
 * is a little over one, so those are marked off along the fall instead: the
 * places on the course a metre of road apart.
 */
function marked(course) {
  const out = [];
  let s = 0;
  while (s < course.length - 0.4) {
    const p = pointAt(course, s, { s });
    out.push(p);
    const g = course.rideLine(s + 0.97) - course.rideLine(s);
    s += 0.98 / Math.sqrt(1 + (g * g) / 0.94);
  }
  out.push(pointAt(course, course.length, { s: course.length }));
  return out;
}

const RIDES = new Map();

/*
 * The riders of course `id`: {
 *   course, loop (the road's length), traffic (for ../built/traffic.js
 *   uploadTraffic), riders: [{ slot, number, name, livery, element }],
 *   rideOf(slot, pose, out), posed(poses), who(slot, lap),
 *   runMs (from the gate to the line), takeMs (from the lap clock's nought
 *   until the rider is over it), lapMs
 * }
 */
export function ridersOf(id) {
  if (RIDES.has(id)) {
    return RIDES.get(id);
  }
  const course = courseOf(id);
  const ground = groundOf(id);
  /* The road's points, in the world: the course a metre apart at the
   * riders' line, then the way back. */
  /* At a lip the line is the lip's top, not the hole's floor under it: the
   * nearer side of a sheer face. */
  const P = course.open ? marked(course) : course.points;
  /* and down the line a rider takes, not the middle of the trail (./line.js) */
  const L = lineOf(course);
  const line = P.map((p) => {
    const d = L.at(p.s);
    const up = course.riseAt ? course.riseAt(p.s, d) : 0;
    return { x: p.x + p.hz * d, y: Math.max(course.rideLine(p.s), course.rideLine(p.s - 1e-6)) + up, z: p.z - p.hx * d };
  });
  const NC = line.length;
  /*
   * As long a way back as it takes for one rider to be under the hill for all
   * of the other's run and REST besides. The time it takes rises with `m`,
   * so it is halved to, half a second near enough and never under.
   */
  let back;
  let W;
  let lo = course.open ? 9 : 100;
  let hi = course.open ? 600 : 6000;
  const enough = (m) => {
    back = wayBack(course, ground, m);
    W = timed(line.concat(back));
    return W.lap / 2 - W.T[NC - 1] - REST;
  };
  for (let n = 0; n < 14; n += 1) {
    const m = (lo + hi) / 2;
    const over = enough(m);
    if (over >= 0 && over < 0.5) {
      hi = m;
      break;
    }
    if (over < 0) {
      lo = m;
    } else {
      hi = m;
    }
  }
  enough(hi);
  const pts = line.concat(back);
  /* The module drives a road's length in three dimensions, so a rider's
   * `distance` is metres along the road with its fall in them. D[i] is that
   * at point i, and a course point's plan s is read back from it. */
  const { D, T, loop } = W;
  const courseEnd = D[NC - 1];
  /* plan s at a distance into the loop, or -1 on the way back */
  function sOf(dist) {
    if (dist > courseEnd) {
      return -1;
    }
    let a = 0;
    let b = NC - 1;
    while (b - a > 1) {
      const mid = (a + b) >> 1;
      if (D[mid] <= dist) {
        a = mid;
      } else {
        b = mid;
      }
    }
    const span = D[b] - D[a];
    const t = span > 0 ? (dist - D[a]) / span : 0;
    return P[a].s + (P[b].s - P[a].s) * t;
  }
  const road = {
    index: 0,
    points: pts,
    closed: true,
    element: `${id}-line`,
    lane: 0,
    reverse: false,
    length: loop,
    modulePoints: pts.length,
    line: null,
  };
  /* where a rider is `secs` before the gate; where on the way back one is
   * when the next drops in, and is no longer in the arena; and where when
   * that one is down, and this one is next at the gate */
  const before = (secs) => read(T, D, W.lap - secs);
  const gone = read(T, D, W.lap / 2);
  const swap = read(T, D, W.lap / 2 + T[NC - 1]);
  const overAt = (() => {
    let i = 0;
    while (i < NC - 1 && P[i].s < course.finishS) {
      i += 1;
    }
    return T[i];
  })();
  const riders = [];
  const vehicles = [];
  for (let k = 0; k < RIDERS; k += 1) {
    const element = `${id}-rider-${k}`;
    vehicles.push({
      slot: k,
      road: 0,
      offset: before(LEAD + (k * W.lap) / RIDERS),
      topSpeed: TOP,
      lateral: LATERAL,
      drift: 0,
      length: BIKE.length,
      width: BIKE.width,
      height: BIKE.height,
      clearance: 0,
      kind: 'train',
      style: 'dh',
      variant: 1 + k,
      seed: k + 1,
      element,
      name: WHO[k][0],
    });
    riders.push({
      slot: k, number: k + 1, name: WHO[k][0], livery: WHO[k].slice(1), element,
    });
  }
  /* Who is down on slot k's nth lap: the first turn off the gate is lap 1 of
   * slot 0, then of slot 1, then lap 2 of slot 0. */
  const who = (slot, lap) => {
    const n = (Math.max(1, lap) - 1) * RIDERS + slot;
    return n % WHO.length;
  };
  const traffic = {
    roads: [road], vehicles, problems: [], drawn: [], field: null,
  };

  /*
   * A rider's ride at a pose's distance round the loop, into `out`:
   *   on      drawn: on the course, or standing at one end of it
   *   s       how far down the course
   *   x, z, hx, hz   where that is and which way it goes, on the line
   *   y       the height of the bike's wheels' ground line
   *   pitch   nose up positive, rad
   *   roll    lean, left positive, rad
   *   yaw     tail out, left positive, rad: a whip
   *   air     0 on the ground, else how far through the flight, 0 to 1
   *   style   in the air, which (STYLE_*)
   *   lap     which time down
   *   still   standing: at the gate before a run, or in the arena after one
   */
  const flights = course.flights;
  const at = {};
  /* THE NOSE, by what is under the two wheels: a bike goes over an edge a
   * wheel at a time. And one that has landed lies as the landing does, however
   * steeply it came down to it. */
  function lieOf(s) {
    let from = -1e9;
    for (let i = 0; i < flights.length; i += 1) {
      if (flights[i].b <= s && s < flights[i].b + 1) {
        from = flights[i].b + 0.02;
      }
    }
    const a = Math.max(from, s - 0.75);
    const b = Math.max(from, s - 0.35);
    const up = course.rideH(s + 0.35) + course.rideH(s + 0.75) - course.rideH(a) - course.rideH(b);
    return Math.atan(up / (2 * s + 1.1 - a - b));
  }
  function rideAt(slot, distance, speed, curvature, out) {
    const lap = Math.floor(distance / loop);
    const into = distance - lap * loop;
    let s = sOf(into);
    out.lap = lap;
    out.still = s < 0;
    if (s < 0) {
      if (into >= swap) {
        s = 0;
        out.lap = lap + 1;
      } else if (into < gone && lap > 0) {
        s = course.length;
      } else {
        out.on = false;
        out.air = 0;
        out.s = -1;
        return out;
      }
      speed = 0;
      curvature = 0;
    } else if (s < ROLL) {
      const t = s / ROLL;
      s = ROLL * t * t * (2 - t);
    }
    out.s = s;
    pointAt(course, s, at);
    const d = L.at(s);
    out.d = d;
    out.x = at.x + at.hz * d;
    out.z = at.z - at.hx * d;
    out.hx = at.hx;
    out.hz = at.hz;
    out.on = true;
    const y = course.rideH(s);
    let yl = course.rideLine(s);
    if (yl > y + 0.01 && course.rideH(s) === course.surf(s)) {
      /* on a stair: the line over the nosings, with a chatter */
      const ch = hash01(Math.floor(s * 3), slot, lap);
      yl += (ch - 0.5) * 0.06;
      out.y = yl;
    } else {
      out.y = y;
    }
    out.pitch = lieOf(s);
    out.air = 0;
    out.style = STYLE_CLEAN;
    out.yaw = 0;
    /* THE LEAN, for the turn there is a moment on: a bike is leaned and then
     * it turns. It is the line's own bend that is asked, run over by the length
     * of a bike and a bit, for the module's is of three points and shivers. */
    const on = speed * 0.1;
    const wide1 = 1.2 + speed * 0.12;
    const turning = (L.bend(s + on - wide1) + 2 * L.bend(s + on) + L.bend(s + on + wide1)) / 4;
    let lean = Math.atan((speed * speed * turning) / 9.81);
    lean = lean > 0.8 ? 0.8 : (lean < -0.8 ? -0.8 : lean);
    out.roll = lean * 1.18;
    out.whip = 0;
    out.lay = 0;
    /* a leaned bike turns by itself: the bars go a little way in, and in the
     * air they are held to where it is going */
    let bars = Math.atan(1.1 * turning);
    bars = bars > 0.4 ? 0.4 : (bars < -0.4 ? -0.4 : bars);
    out.load = 0;
    if (course.riseAt) {
      out.y += course.riseAt(s, d);
    }
    for (let i = 0; i < flights.length; i += 1) {
      const f = flights[i];
      if (s <= f.a - CARVE || s >= f.b) {
        continue;
      }
      const pick = hash01(slot + 1, lap + 3, i + 7);
      const style = pick < 0.22 ? STYLE_CLEAN : (pick < 0.7 ? STYLE_WHIP : (pick < 0.88 ? STYLE_TABLE : STYLE_TUCK));
      /* thrown the way the trail goes next, if it goes anywhere */
      const next = L.bend(f.b + 9) + L.bend(f.b + 14);
      const side = next > 0.05 || next < -0.05 ? Math.sign(next) : (hash01(slot + 5, lap + 11, i + 13) < 0.5 ? -1 : 1);
      if (s <= f.a) {
        /* down on the bike up the face of it, and up off the lip */
        out.load = Math.min(1, Math.max(0, (CARVE - (f.a - s)) / 2.6)) * Math.min(1, (f.a - s) / 0.7);
      }
      /* a hop is no place for one, nor a lip with the last landing at its foot */
      const foot = i > 0 ? f.a - flights[i - 1].b : CARVE;
      const big = Math.min(1, Math.max(0, (f.b - f.a - 3.5) / 6)) * (foot < CARVE ? 0 : 1);
      if (s <= f.a) {
        /* carved up the lip, which is where a whip comes from */
        const c = 1 - (f.a - s) / CARVE;
        if (style === STYLE_WHIP || style === STYLE_TABLE) {
          out.roll += side * 0.32 * big * c * c * (3 - 2 * c);
        }
        break;
      }
      const t = (s - f.a) / (f.b - f.a);
      out.air = t;
      out.style = style;
      /* out on what it was thrown with, hung there, and home for the ground */
      const k = big * (t < 0.42 ? Math.sin((Math.PI / 2) * (t / 0.42)) : (t < 0.94 ? 0.5 + 0.5 * Math.cos((Math.PI * (t - 0.42)) / 0.52) : 0));
      const off = side * 0.32 * big * Math.max(0, 1 - t * 4);
      if (style === STYLE_WHIP) {
        const far = 0.8 + 0.45 * hash01(slot + 9, lap + 2, i + 3);
        out.whip = -side * far * k;
        out.yaw = side * far * k;
        out.lay = side * far * 0.72 * k;
        out.roll += out.lay + off;
      } else if (style === STYLE_TABLE) {
        out.whip = -side * 0.35 * k;
        out.yaw = side * 0.35 * k;
        out.lay = side * 1.15 * k;
        out.roll += out.lay + off;
      }
      /* the bars from the turn it left in to straight at the landing, and to
       * the turn it lands in */
      const hold = Math.min(1, t * 5, (1 - t) * 5);
      bars += (-out.yaw * 0.45 - bars) * hold * hold * (3 - 2 * hold);
      /* the nose follows the arc, a little behind it, and is brought to the
       * way the landing lies by the time it is there: both wheels at once */
      const da = course.rideH(s - 0.5);
      const db = course.rideH(s + 0.5);
      const arc = Math.atan(db - da) * 0.8 + (out.pitch - (style === STYLE_TUCK ? 0.6 * k : 0)) * 0.2;
      const down = lieOf(f.b);
      const m = t < 0.45 ? 0 : (t - 0.45) / 0.55;
      const to = arc + (down - 0.05 - arc) * m * m * (3 - 2 * m);
      out.pitch += (to - out.pitch) * Math.min(1, t * 6);
      break;
    }
    out.steer = bars;
    return out;
  }

  const ride = {
    on: false, lap: 0, s: 0, d: 0, x: 0, y: 0, z: 0, hx: 1, hz: 0, pitch: 0, roll: 0, yaw: 0, whip: 0, lay: 0, steer: 0, load: 0, air: 0, style: 0, still: false,
  };
  function rideOf(slot, pose, out) {
    if (!pose || !pose.on) {
      out.on = false;
      out.air = 0;
      return out;
    }
    return rideAt(slot, pose.distance, pose.speed || 0, pose.curvature || 0, out);
  }

  /* The poses where the riders are drawn, for the camera judge: up in the air
   * over a gap, and off (not to be filmed) while they stand. */
  const scratch = [];
  function posed(poses) {
    for (let m = 0; m < poses.length; m += 1) {
      const p = poses[m];
      let q = scratch[m];
      if (!q) {
        q = {
          on: false, x: 0, y: 0, z: 0, hx: 0, hz: 0, tx: 0, tz: 0, vx: 0, vy: 0, vz: 0, speed: 0, distance: 0, yawRate: 0, curvature: 0, slip: 0,
        };
        scratch[m] = q;
      }
      if (!p || !p.on || m >= RIDERS) {
        q.on = p ? p.on : false;
        if (p && p.on) {
          q.x = p.x;
          q.y = p.y;
          q.z = p.z;
          q.hx = p.hx;
          q.hz = p.hz;
          q.vx = p.vx;
          q.vy = p.vy;
          q.vz = p.vz;
          q.speed = p.speed;
          q.distance = p.distance;
        }
        continue;
      }
      rideOf(m, p, ride);
      q.on = ride.on && !(ride.still && ride.s > 0);
      const near = ride.still || ride.s < ROLL;
      q.x = near ? ride.x : p.x;
      q.y = ride.y;
      q.z = near ? ride.z : p.z;
      q.hx = near ? ride.hx : p.hx;
      q.hz = near ? ride.hz : p.hz;
      q.tx = p.tx;
      q.tz = p.tz;
      q.vx = p.vx;
      q.vy = p.vy;
      q.vz = p.vz;
      q.speed = p.speed;
      q.distance = p.distance;
      q.yawRate = p.yawRate;
      q.curvature = p.curvature;
      q.slip = ride.yaw;
    }
    return scratch;
  }

  const out = {
    course,
    ground,
    loop,
    traffic,
    riders,
    rideOf,
    rideAt,
    posed,
    back,
    sOf,
    who,
    runMs: Math.round(overAt * 1000),
    takeMs: Math.round((LEAD + overAt + TAIL) * 1000),
    lapMs: Math.round(W.lap * 1000),
  };
  RIDES.set(id, out);
  return out;
}
