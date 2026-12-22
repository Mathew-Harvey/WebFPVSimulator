/*
 * riders.js: the bot riders of a downhill course, as the physics module
 * takes them, and what each does over the ground. Pure: no Three.js, so the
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
 * ONE ROAD, A LOOP. A downhill course has a top and a bottom, and the
 * module drives a closed road lap after lap. So the road is the course from
 * the start gate to the end of the finish arena, then back to the gate the
 * way a chairlift would take it, deep under the hill where nobody sees it:
 * a smooth curve from the finish round to the gate, every point well under
 * the ground above it. A rider on the way back is not drawn (`rideOf` says
 * `on: false`), and its box is in the rock. Every rider has the same top
 * speed and cornering, so they come down one after another at the same
 * spacing, lap after lap.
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

import { courseOf, legAt, sc } from './course.js';
import { groundOf } from './ground.js';

/* A rider's top speed, m/s (about 50 km/h), and the most it corners at,
 * m/s/s: a 10 m bend at 8.4 m/s. The module pulls away at its own fixed
 * 2.5 m/s/s, slow for a bike down a hill, so no bend on a course is
 * tighter than 6 m and the riders are rarely far under their top speed. */
export const TOP = 14;
export const LATERAL = 7;

/* A rider's solid, metres: wheel to wheel, bar to bar, ground to helmet. */
export const BIKE = { length: 1.8, width: 0.75, height: 1.7 };

/* How many riders a course has, and their kit: [bike frame, jersey]. */
export const RIDERS = 5;
export const LIVERIES = [
  ['dhOrange', 'dhNavy'], ['dhTeal', 'dhYellow'], ['dhRed', 'dhWhite'], ['dhLime', 'dhPurple'], ['dhWhite', 'dhRed'],
];
/* They come down in twos, and one on their own: a pair in one picture is worth
 * half again to a film, and over a gap or a drop it is the money shot
 * (src/game/film.js). PACKS is who rides with whom, spread evenly round the
 * loop. BEHIND is how long after the first the second comes by, seconds: the
 * module starts them so many metres apart and keeps them so many seconds
 * apart, so metres would be a different gap wherever a pair was put down. */
export const PACKS = [[0, 1], [2, 3], [4]];
const BEHIND = 0.8;
/* The module's own pull and brake, m/s/s (VEHICLE_ACCEL and VEHICLE_BRAKE in
 * src/native/world.c). */
const PULL = 2.5;
const STOP = 4;
const packOf = (slot) => PACKS.findIndex((p) => p.includes(slot));
export const RIDER_NAMES = ['Kaito', 'Rin', 'Sora', 'Haru', 'Mei'];

/* How deep under the hill the way back runs, metres. */
const UNDER = 30;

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
 * The way back: a Hermite curve from the end of the line, heading on, round
 * to the start gate, heading in, a point a metre or so apart, every point
 * UNDER metres under the lowest ground along it. Plan x, z and a height.
 */
function wayBack(course, ground) {
  const P = course.points;
  const a = P[P.length - 1];
  const b = P[0];
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const dist = Math.sqrt(dx * dx + dz * dz);
  const m = dist * 0.8 + 40;
  const ax = a.hx * m;
  const az = a.hz * m;
  const bx = b.hx * m;
  const bz = b.hz * m;
  const dense = [];
  const K = 4000;
  for (let i = 1; i < K; i += 1) {
    const t = i / K;
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    dense.push({
      x: h00 * a.x + h10 * ax + h01 * b.x + h11 * bx,
      z: h00 * a.z + h10 * az + h01 * b.z + h11 * bz,
    });
  }
  /* A point a metre or so apart along it, and none in the last half
   * metre before the gate. */
  const out = [];
  let last = { x: a.x, z: a.z };
  let acc = 0;
  for (const p of dense) {
    const ex = p.x - last.x;
    const ez = p.z - last.z;
    acc += Math.sqrt(ex * ex + ez * ez);
    last = p;
    if (acc >= 1) {
      out.push({ x: p.x, z: p.z });
      acc = 0;
    }
  }
  while (out.length) {
    const p = out[out.length - 1];
    const ex = p.x - b.x;
    const ez = p.z - b.z;
    if (Math.sqrt(ex * ex + ez * ez) >= 0.6) {
      break;
    }
    out.pop();
  }
  let low = Infinity;
  for (const p of out) {
    const h = ground.floor(p.x, p.z);
    if (h < low) {
      low = h;
    }
  }
  /* Down into the hill from the finish and up out of it into the gate
   * over EASE points each, so no segment of the road is a cliff. */
  const y = low - UNDER;
  const y0 = course.rideLine(course.length);
  const y1 = course.rideLine(0);
  const EASE = 40;
  const n = out.length;
  for (let i = 0; i < n; i += 1) {
    const p = out[i];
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

const RIDES = new Map();

/*
 * The riders of course `id`: {
 *   course, loop (the road's length), traffic (for ../built/traffic.js
 *   uploadTraffic), riders: [{ slot, number, name, livery, element }],
 *   rideOf(slot, pose, out), posed(poses)
 * }
 */
export function ridersOf(id) {
  if (RIDES.has(id)) {
    return RIDES.get(id);
  }
  const course = courseOf(id);
  const ground = groundOf(id);
  const back = wayBack(course, ground);
  /* The road's points, in the world: the course a metre apart at the
   * riders' line, then the way back. */
  /* At a lip the line is the lip's top, not the hole's floor under it: the
   * nearer side of a sheer face. */
  const pts = course.points.map((p) => ({ x: p.x, y: Math.max(course.rideLine(p.s), course.rideLine(p.s - 1e-6)), z: p.z }));
  for (const p of back) {
    pts.push({ x: p.x, y: p.y, z: p.z });
  }
  /* The module drives a road's length in three dimensions, so a rider's
   * `distance` is metres along the road with its fall in them. D[i] is that
   * at point i, and a course point's plan s is read back from it. */
  const D = new Float64Array(pts.length + 1);
  for (let i = 0; i < pts.length; i += 1) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    const ex = q.x - p.x;
    const ey = q.y - p.y;
    const ez = q.z - p.z;
    D[i + 1] = D[i] + Math.sqrt(ex * ex + ey * ey + ez * ez);
  }
  const loop = D[pts.length];
  const NC = course.points.length;
  const courseEnd = D[NC - 1];
  /* plan s at a distance into the loop, or -1 on the way back */
  function sOf(dist) {
    if (dist > courseEnd) {
      return -1;
    }
    let lo = 0;
    let hi = NC - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (D[mid] <= dist) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    const span = D[hi] - D[lo];
    const t = span > 0 ? (dist - D[lo]) / span : 0;
    const P = course.points;
    return P[lo].s + (P[hi].s - P[lo].s) * t;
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
  /* About how fast the module takes the road at each point: what the bend
   * allows, then no quicker up or down to it than it can pull or brake, twice
   * round because the road has no start. Only a pair's gap is read off it. */
  const N = pts.length;
  const pace = new Float64Array(N);
  for (let i = 0; i < N; i += 1) {
    const a = pts[(i + N - 3) % N];
    const b = pts[i];
    const q = pts[(i + 3) % N];
    const ax = b.x - a.x;
    const az = b.z - a.z;
    const bx = q.x - b.x;
    const bz = q.z - b.z;
    const la = Math.sqrt(ax * ax + az * az) || 1;
    const lb = Math.sqrt(bx * bx + bz * bz) || 1;
    const turn = Math.abs(ax * bz - az * bx) / (la * lb) / ((la + lb) / 2);
    pace[i] = turn > 1e-6 ? Math.min(TOP, Math.sqrt(LATERAL / turn)) : TOP;
  }
  for (let n = 0; n < 2 * N; n += 1) {
    const i = n % N;
    const j = (i + 1) % N;
    pace[j] = Math.min(pace[j], Math.sqrt(pace[i] * pace[i] + 2 * PULL * (D[i + 1] - D[i])));
    const q = N - 1 - i;
    pace[q] = Math.min(pace[q], Math.sqrt(pace[(q + 1) % N] * pace[(q + 1) % N] + 2 * STOP * (D[q + 1] - D[q])));
  }
  /* where a rider at `dist` is `secs` later */
  const ahead = (dist, secs) => {
    let i = 0;
    while (i < N - 1 && D[i + 1] <= dist) {
      i += 1;
    }
    let d = dist;
    for (let left = secs; left > 0; i = (i + 1) % N) {
      const step = D[i + 1] - (d % loop);
      const took = step / pace[i];
      if (took >= left) {
        return d + left * pace[i];
      }
      left -= took;
      d += step;
    }
    return d;
  };
  const riders = [];
  const vehicles = [];
  for (let k = 0; k < RIDERS; k += 1) {
    const element = `${id}-rider-${k}`;
    vehicles.push({
      slot: k,
      road: 0,
      /* the first of a pair is ahead */
      offset: ahead((packOf(k) * loop) / PACKS.length, (PACKS[packOf(k)].length - 1 - PACKS[packOf(k)].indexOf(k)) * BEHIND),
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
      name: RIDER_NAMES[k],
    });
    riders.push({
      slot: k, number: k + 1, name: RIDER_NAMES[k], livery: LIVERIES[k % LIVERIES.length], element, pack: packOf(k),
    });
  }
  const traffic = {
    roads: [road], vehicles, problems: [], drawn: [], field: null,
  };

  /*
   * A rider's ride at a pose's distance round the loop, into `out`:
   *   on      drawn (on the course, not on the way back)
   *   s       how far down the course
   *   y       the height of the bike's wheels' ground line
   *   pitch   nose up positive, rad
   *   roll    lean, left positive, rad
   *   yaw     tail out, left positive, rad: a whip
   *   air     0 on the ground, else how far through the flight, 0 to 1
   *   style   in the air, which (STYLE_*)
   *   lap     which time down
   */
  const SCR = { s: 0, c: 1 };
  const flights = course.flights;
  function rideAt(slot, distance, speed, curvature, out) {
    const lap = Math.floor(distance / loop);
    const s = sOf(distance - lap * loop);
    out.lap = lap;
    out.s = s;
    if (!(s >= 0 && s <= course.length)) {
      out.on = false;
      out.air = 0;
      return out;
    }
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
    const ya = course.rideH(s - 0.6);
    const yb = course.rideH(s + 0.6);
    out.pitch = Math.atan((yb - ya) / 1.2);
    out.air = 0;
    out.style = STYLE_CLEAN;
    out.yaw = 0;
    let lean = Math.atan((speed * speed * curvature) / 9.81);
    lean = lean > 0.8 ? 0.8 : (lean < -0.8 ? -0.8 : lean);
    out.roll = -lean;
    for (let i = 0; i < flights.length; i += 1) {
      const f = flights[i];
      if (s > f.a && s < f.b) {
        const t = (s - f.a) / (f.b - f.a);
        out.air = t;
        const pick = hash01(slot + 1, lap + 3, i + 7);
        const style = pick < 0.3 ? STYLE_CLEAN : (pick < 0.6 ? STYLE_WHIP : (pick < 0.85 ? STYLE_TABLE : STYLE_TUCK));
        out.style = style;
        const side = hash01(slot + 5, lap + 11, i + 13) < 0.5 ? -1 : 1;
        /* the trick swells to the middle of the flight and is put away for
         * the landing */
        const swell = t < 0.15 ? t / 0.15 : (t > 0.7 ? (1 - t) / 0.3 : 1);
        const k = swell * swell * (3 - 2 * swell);
        if (style === STYLE_WHIP) {
          out.yaw = side * 0.75 * k;
          out.roll += side * 0.35 * k;
        } else if (style === STYLE_TABLE) {
          out.roll += side * 1.05 * k;
          out.yaw = side * 0.2 * k;
        } else if (style === STYLE_TUCK) {
          out.pitch -= 0.15 * k;
        }
        /* the nose follows the arc, a little behind it */
        const da = course.rideH(s - 0.5);
        const db = course.rideH(s + 0.5);
        out.pitch = Math.atan(db - da) * 0.8 + out.pitch * 0.2;
        break;
      }
    }
    void sc;
    void SCR;
    return out;
  }

  const ride = {
    on: false, lap: 0, s: 0, y: 0, pitch: 0, roll: 0, yaw: 0, air: 0, style: 0,
  };
  function rideOf(slot, pose, out) {
    if (!pose || !pose.on) {
      out.on = false;
      out.air = 0;
      return out;
    }
    return rideAt(slot, pose.distance, pose.speed || 0, pose.curvature || 0, out);
  }

  /* The poses where the riders are drawn, for the camera judge: up in the
   * air over a gap, and off (not to be filmed) on the way back. */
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
      q.on = ride.on;
      q.x = p.x;
      q.y = ride.y;
      q.z = p.z;
      q.hx = p.hx;
      q.hz = p.hz;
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
    course, ground, loop, traffic, riders, rideOf, rideAt, posed, back, sOf,
  };
  RIDES.set(id, out);
  void legAt;
  return out;
}
