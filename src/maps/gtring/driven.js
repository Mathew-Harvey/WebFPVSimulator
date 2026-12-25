/*
 * driven.js: the filmed cars of a real circuit, driven here.
 *
 * The physics module drives a map's cars on roads of its own, sixteen
 * kilometres of them in all and eight at the most in one: five lines round
 * Ryusei Ring, and not one round the long lap. So on a real circuit a car's
 * place is worked out here the way the module does it (src/native/world.c
 * section 5): a table of speeds round each line, from the bend and from what
 * brakes and pulls away, the time to each point off it, and a pose that is a
 * function of the clock and of nothing else. The same clock is the same cars,
 * to the bit, on every machine: only + - * / and square roots here.
 *
 * The craft meets them as it meets a windmill's sails (pushSails in
 * src/main.js): the two nearest, three boxes each, seated every step.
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

/* The module's own two rates, m/s^2 (VEHICLE_ACCEL, VEHICLE_BRAKE). */
const PULL = 4;
const BRAKE = 8;

/* One line: how far, how fast and when at each of its points. */
function table(points, top, lateral, gone) {
  const n = points.length;
  const s = new Float64Array(n + 1);
  const v = new Float64Array(n + 1);
  const t = new Float64Array(n + 1);
  for (let i = 0; i < n; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % n];
    s[i + 1] = s[i] + Math.sqrt((b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y) + (b.z - a.z) * (b.z - a.z));
  }
  let slow = 0;
  for (let i = 0; i < n; i += 1) {
    const a = points[(i + n - 1) % n];
    const p = points[i];
    const b = points[(i + 1) % n];
    const ax = p.x - a.x;
    const az = p.z - a.z;
    const bx = b.x - p.x;
    const bz = b.z - p.z;
    const cx = b.x - a.x;
    const cz = b.z - a.z;
    const m = Math.sqrt((ax * ax + az * az) * (bx * bx + bz * bz) * (cx * cx + cz * cz));
    const k = m > 0 ? Math.abs(2 * (ax * bz - az * bx)) / m : 0;
    v[i] = k > 1e-9 ? Math.min(top, Math.sqrt(lateral / k)) : top;
    slow = v[i] < v[slow] ? i : slow;
  }
  for (let q = 1; q < n; q += 1) {
    const i = (slow + q) % n;
    const h = (i + n - 1) % n;
    v[i] = Math.min(v[i], Math.sqrt(v[h] * v[h] + 2 * PULL * (s[h + 1] - s[h])));
  }
  for (let q = 1; q < n; q += 1) {
    const i = (slow + n - q) % n;
    v[i] = Math.min(v[i], Math.sqrt(v[(i + 1) % n] * v[(i + 1) % n] + 2 * BRAKE * (s[i + 1] - s[i])));
  }
  /* where there is no road nobody sees them, and they are soon back */
  for (let i = 0; gone && i < n; i += 1) {
    v[i] = gone[i] ? 90 : v[i];
  }
  v[n] = v[0];
  for (let i = 0; i < n; i += 1) {
    t[i + 1] = t[i] + (2 * (s[i + 1] - s[i])) / (v[i] + v[i + 1]);
  }
  return { n, points, s, v, t, length: s[n], lap: t[n] };
}

/* A line driven after another, `by`, made point for point like it: the car on
 * it is where the leader was as long ago as `gap` metres and `more` seconds
 * take at the speed there. So a pair keeps its distance through the slow of a
 * bend and the fast of a straight, and a line that is shorter round one never
 * closes it. */
function following(l, by, { gap, more }) {
  const { n } = l;
  const g = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    /* (where there is no road a line goes by at 90) */
    g[i] = gap / Math.min(by.v[i], 34) + more;
  }
  /* a driver is not a rod: it is made up and lost over a car or two's length */
  const w = Math.max(1, Math.round((8 * n) / by.length));
  const late = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    for (let q = -w; q <= w; q += 1) {
      late[i] += g[(i + q + n) % n] / (2 * w + 1);
    }
  }
  const t = new Float64Array(n + 1);
  const v = new Float64Array(n + 1);
  for (let i = 0; i < n; i += 1) {
    t[i] = by.t[i] + late[i] - late[0];
  }
  t[n] = by.lap;
  for (let i = 0; i < n; i += 1) {
    const h = (i + n - 1) % n;
    v[i] = (l.s[h + 1] - l.s[h] + l.s[i + 1] - l.s[i]) / (t[h + 1] - t[h] + t[i + 1] - t[i]);
  }
  v[n] = v[0];
  return { ...l, v, t, lap: by.lap, by, late: late[0] };
}

/*
 * `traffic` is ./movers.js's. Returns
 *   poses(clock, out)        every car at `clock`, ms, into what
 *                            makeVehiclePoses of src/game/plantworld.js made
 *   seat(clock, x, y, z, B)  the boxes near x, y, z, as sailsOf's
 */
export function drivenOf(traffic, slots) {
  const lines = traffic.roads.map((r) => {
    const { topSpeed, lateral } = traffic.vehicles.find((v) => v.road === r.index) || traffic.vehicles[0];
    return Object.assign(table(r.points, topSpeed, lateral, r.gone), { slide: r.slide || null, gone: r.gone || null });
  });
  traffic.roads.forEach((r, i) => {
    if (r.after) {
      lines[i] = following(lines[i], lines[r.after.road], r.after);
    }
  });
  /* one lap time for them all, so a pack is a pack at midnight too */
  const lap = lines.reduce((a, l) => a + l.lap, 0) / lines.length;
  const when = (l, s) => {
    let lo = 0;
    let hi = l.n;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (l.s[m] <= s) {
        lo = m;
      } else {
        hi = m;
      }
    }
    return l.t[lo] + ((l.t[hi] - l.t[lo]) * (s - l.s[lo])) / (l.s[hi] - l.s[lo]);
  };
  const cars = traffic.vehicles.map((v) => {
    const l = lines[v.road];
    return { slot: v.slot, l, rate: l.lap / lap / 1000, from: l.by ? when(l.by, v.offset) - l.late : when(l, v.offset), hint: 0, length: v.length, width: v.width, height: v.height };
  });
  function pose(c, clock, o) {
    const { l } = c;
    const total = c.from + clock * c.rate;
    const laps = Math.floor(total / l.lap);
    const t = total - laps * l.lap;
    let i = c.hint;
    if (!(l.t[i] <= t && t < l.t[i + 1])) {
      let lo = 0;
      let hi = l.n;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (l.t[m] <= t) {
          lo = m;
        } else {
          hi = m;
        }
      }
      i = lo;
      c.hint = i;
    }
    const a = l.points[i];
    const b = l.points[(i + 1) % l.n];
    const e = l.points[(i + 2) % l.n];
    const d = l.points[(i + l.n - 1) % l.n];
    const dt = t - l.t[i];
    const g = (l.v[i + 1] - l.v[i]) / (l.t[i + 1] - l.t[i]);
    const ds = l.v[i] * dt + 0.5 * g * dt * dt;
    const len = l.s[i + 1] - l.s[i];
    const u = ds / (l.by ? 0.5 * (l.v[i] + l.v[i + 1]) * (l.t[i + 1] - l.t[i]) : len);
    const v = l.v[i] + g * dt;
    /* the way it is going turns from the bend at one point to the next's */
    let hx = (b.x - d.x) * (1 - u) + (e.x - a.x) * u;
    let hz = (b.z - d.z) * (1 - u) + (e.z - a.z) * u;
    const m = 1 / Math.sqrt(hx * hx + hz * hz);
    hx *= m;
    hz *= m;
    const speed = v * c.rate * 1000;
    o.on = !(l.gone && (l.gone[i] || l.gone[(i + 1) % l.n]));
    o.x = a.x + (b.x - a.x) * u;
    o.y = a.y + (b.y - a.y) * u;
    o.z = a.z + (b.z - a.z) * u;
    o.hx = hx;
    o.hz = hz;
    o.tx = hx;
    o.tz = hz;
    /* a turn about up, for a model built nose along -z */
    const cs = -hz;
    const w = Math.sqrt(Math.max(0, (1 + cs) / 2));
    const q = Math.sqrt(Math.max(0, (1 - cs) / 2));
    o.qx = 0;
    o.qy = hx > 0 ? -q : q;
    o.qz = 0;
    o.qw = w;
    o.vx = hx * speed;
    o.vy = ((b.y - a.y) / len) * speed;
    o.vz = hz * speed;
    o.speed = speed;
    o.distance = laps * l.length + l.s[i] + (l.by ? u * len : ds);
    const ax = b.x - a.x;
    const az = b.z - a.z;
    const bx = e.x - b.x;
    const bz = e.z - b.z;
    const k = (2 * (ax * bz - az * bx)) / Math.sqrt((ax * ax + az * az) * (bx * bx + bz * bz) * ((ax + bx) * (ax + bx) + (az + bz) * (az + bz)));
    o.curvature = -k;
    o.yawRate = -k * speed;
    o.slip = 0;
    if (l.slide) {
      /* a drift car: it looks as far round from the way it goes as ./sliders.js
       * says, and the tangent of half of that is how a pose carries it */
      const w = l.slide[i] + (l.slide[(i + 1) % l.n] - l.slide[i]) * u;
      const w2 = w * w;
      const sn = w * (1 - w2 / 6 + (w2 * w2) / 120);
      const cn = 1 - w2 / 2 + (w2 * w2) / 24;
      o.slip = sn / (1 + cn);
      o.hx = hx * cn + hz * sn;
      o.hz = hz * cn - hx * sn;
      const f = Math.sqrt(Math.max(0, (1 + o.hz) / 2));
      o.qy = o.hx > 0 ? -f : f;
      o.qw = Math.sqrt(Math.max(0, (1 - o.hz) / 2));
    }
    return o;
  }
  return {
    lap,
    poses(clock, out) {
      for (let m = 0; m < out.length; m += 1) {
        out[m].on = false;
      }
      for (const c of cars) {
        pose(c, clock, out[c.slot]);
      }
    },
    ...boxesOf(cars, pose, slots),
  };
}

/* How the craft meets cars that are placed by the clock, wherever `pose` has
 * them (./filmed.js has its own): the two nearest of them as three boxes each,
 * in the last of the module's slots. */
export function boxesOf(cars, pose, slots) {
  const at = {};
  const NEAR = 14;
  const PER = 3;
  return {
    count: cars.length,
    base: slots - 2 * PER,
    slots: 2 * PER,
    doubles: 9,
    /* the lens asks the cars themselves how near they are (map.carGap) */
    gapAt: () => Infinity,
    seat(clock, x, y, z, out) {
      let n = 0;
      for (let q = 0; q < cars.length && n < 2 * PER; q += 1) {
        const c = cars[q];
        pose(c, clock, at);
        if (!at.on) {
          continue;
        }
        const dx = at.x - x;
        const dz = at.z - z;
        const dy = at.y - y;
        if (dx * dx + dz * dz > NEAR * NEAR || dy < -NEAR || dy > NEAR) {
          continue;
        }
        const al = c.length / (2 * PER);
        const ahx = at.hx < 0 ? -at.hx : at.hx;
        const ahz = at.hz < 0 ? -at.hz : at.hz;
        for (let k = 0; k < PER; k += 1) {
          const f = (2 * k - PER + 1) * al;
          const o = n * 9;
          out[o] = at.x + at.hx * f;
          out[o + 1] = at.y + c.height * 0.5;
          out[o + 2] = at.z + at.hz * f;
          out[o + 3] = ahx * al + ahz * c.width * 0.5;
          out[o + 4] = c.height * 0.5;
          out[o + 5] = ahz * al + ahx * c.width * 0.5;
          out[o + 6] = at.vx;
          out[o + 7] = at.vy;
          out[o + 8] = at.vz;
          n += 1;
        }
      }
      return n;
    },
  };
}
