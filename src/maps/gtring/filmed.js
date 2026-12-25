/*
 * filmed.js: the race a pilot films at a GT circuit, and the pairs at a drift
 * place, played by the clock.
 *
 * It was raced: by the game's own cars, drivers and contacts, with nobody in a
 * hurry to be anywhere (scripts/gt-film.js), and film/ID.js is where everybody
 * was five times a second, for a whole number of laps with no join in it. So
 * two cars that meet here met, and leaned on one another, and nobody goes
 * through anybody. They used to run on five lines round the lap that crossed
 * each other, and one was inside another for half of it.
 *
 * What it is here is a curve through those places: a pose is a function of the
 * clock and of nothing else, the same on every machine to the bit, with + - * /
 * and square roots alone, and there is nothing to look up but where in the
 * race the clock is. The craft meets them as ./driven.js says.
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
import { roadHeight, nearest, ring } from './course.js';
import { boxesOf } from './driven.js';
import { CAR, FIELD } from './movers.js';

/* How often a place is kept, a second; a place is to the centimetre and a
 * heading to a two thousandth. */
export const HZ = 5;
const UNIT = [100, 100, 2000, 2000];
/* What a touch does to a car on its springs: it is rocked at the rate they
 * have, 1/s, so far for each m/s of the hit across it and along it, and is
 * still again by GONE, ms. */
const ROCK = 13;
const FADES = 3.2;
const SWAY = 0.022;
const NOD = 0.008;
const GONE = 1500;

/* `log` is a list of [x, z, hx, hz] for each car. What is kept is how far each
 * number is from where the two before it were taking it, which is nearly
 * always one byte. */
export function encode(log) {
  const out = [];
  for (const A of log) {
    for (let j = 0; j < 4; j += 1) {
      let a = 0;
      let b = 0;
      for (let i = 0; i < A.length; i += 1) {
        const v = Math.round(A[i][j] * UNIT[j]);
        const e = v - (i > 1 ? 2 * b - a : b);
        let u = e < 0 ? -2 * e - 1 : 2 * e;
        while (u > 127) {
          out.push((u % 128) + 128);
          u = Math.floor(u / 128);
        }
        out.push(u);
        a = b;
        b = v;
      }
    }
  }
  let s = '';
  for (const c of out) {
    s += String.fromCharCode(c);
  }
  return btoa(s);
}

/* Where everybody was: x, z, hx and hz of each car, `n` of each. */
export function placesOf(data) {
  const { n, text } = data;

  const s = atob(text);
  let at = 0;
  return Array.from({ length: data.cars || FIELD.length }, () => {
    const T = [];
    for (let j = 0; j < 4; j += 1) {
      const V = new Float64Array(n);
      let a = 0;
      let b = 0;
      for (let i = 0; i < n; i += 1) {
        let u = 0;
        let m = 1;
        let c = s.charCodeAt(at);
        at += 1;
        while (c > 127) {
          u += (c - 128) * m;
          m *= 128;
          c = s.charCodeAt(at);
          at += 1;
        }
        u += c * m;
        const v = (u % 2 ? -(u + 1) / 2 : u / 2) + (i > 1 ? 2 * b - a : b);
        V[i] = v / UNIT[j];
        a = b;
        b = v;
      }
      T.push(V);
    }
    return T;
  });
}

/*
 * `data` is film/ID.js's. What it returns is what ./driven.js does, for the
 * same callers, and `loop`, how long it is till it comes round, ms.
 *
 * A drift place's pairs (scripts/drift-film.js) say more: `cars` how many, `hz`
 * how often, and on a road that is no lap `on`, from which place to which each
 * is there to be seen. `size` is theirs, and the bend they are told by is that
 * of the way they go, since the way they look swings to and fro on it.
 */
export function filmedOf(data, slots, size = CAR) {
  const R = ring();
  const { n } = data;
  const HERTZ = data.hz || HZ;
  const SPAN = 1000 / HERTZ;
  const pairs = Boolean(data.hz);
  const loop = n * SPAN;
  const cars = placesOf(data).map(([x, z, hx, hz], slot) => {
    /* the road's height under it, and how far it has come */
    const y = new Float64Array(n);
    const gone = new Float64Array(n + 1);
    const h = { s: 0, d: 0, i: 0, j: 0, t: 0, at: -1 };
    for (let i = 0; i < n; i += 1) {
      if (nearest(x[i], z[i], h.at, h) || nearest(x[i], z[i], -1, h)) {
        y[i] = roadHeight(R, h.i, h.j, h.t, h.d);
      } else {
        y[i] = i ? y[i - 1] : 0;
      }
      const q = (i + 1) % n;
      gone[i + 1] = gone[i] + Math.sqrt((x[q] - x[i]) * (x[q] - x[i]) + (z[q] - z[i]) * (z[q] - z[i]));
    }
    return {
      slot, x, z, hx, hz, y, gone, on: data.on ? data.on[slot] : null, length: size.length, width: size.width, height: size.height,
    };
  });

  function pose(c, clock, o) {
    const laps = Math.floor(clock / loop);
    const f = (clock - laps * loop) / SPAN;
    const i = Math.min(n - 1, Math.floor(f));
    const u = f - i;
    const a = i ? i - 1 : n - 1;
    const b = i + 1 < n ? i + 1 : 0;
    const e = b + 1 < n ? b + 1 : 0;
    /* a curve that goes through every one of them, and how fast along it */
    const u2 = u * u;
    const u3 = u2 * u;
    const wa = (2 * u2 - u3 - u) * 0.5;
    const wi = (3 * u3 - 5 * u2 + 2) * 0.5;
    const wb = (4 * u2 - 3 * u3 + u) * 0.5;
    const we = (u3 - u2) * 0.5;
    const ga = (4 * u - 3 * u2 - 1) * 0.5 * HERTZ;
    const gi = (9 * u2 - 10 * u) * 0.5 * HERTZ;
    const gb = (8 * u - 9 * u2 + 1) * 0.5 * HERTZ;
    const ge = (3 * u2 - 2 * u) * 0.5 * HERTZ;
    const { x, z, y } = c;
    /* (inside of its two ends by one: the curve is drawn by four places) */
    o.on = !c.on || (c.on[0] < c.on[1] ? i > c.on[0] && i < c.on[1] - 1 : i > c.on[0] || i < c.on[1] - 1);
    o.x = x[a] * wa + x[i] * wi + x[b] * wb + x[e] * we;
    o.z = z[a] * wa + z[i] * wi + z[b] * wb + z[e] * we;
    o.y = y[i] + (y[b] - y[i]) * u;
    const vx = x[a] * ga + x[i] * gi + x[b] * gb + x[e] * ge;
    const vz = z[a] * ga + z[i] * gi + z[b] * gb + z[e] * ge;
    let hx = c.hx[a] * wa + c.hx[i] * wi + c.hx[b] * wb + c.hx[e] * we;
    let hz = c.hz[a] * wa + c.hz[i] * wi + c.hz[b] * wb + c.hz[e] * we;
    const m = 1 / Math.sqrt(hx * hx + hz * hz);
    hx *= m;
    hz *= m;
    const dx = c.hx[a] * ga + c.hx[i] * gi + c.hx[b] * gb + c.hx[e] * ge;
    const dz = c.hz[a] * ga + c.hz[i] * gi + c.hz[b] * gb + c.hz[e] * ge;
    const speed = Math.sqrt(vx * vx + vz * vz);
    o.hx = hx;
    o.hz = hz;
    const slow = speed < 1;
    o.tx = slow ? hx : vx / speed;
    o.tz = slow ? hz : vz / speed;
    /* a turn about up, for a model built nose along -z */
    const cs = -hz;
    const w = Math.sqrt(Math.max(0, (1 + cs) / 2));
    const q = Math.sqrt(Math.max(0, (1 - cs) / 2));
    o.qx = 0;
    o.qy = hx > 0 ? -q : q;
    o.qz = 0;
    o.qw = w;
    o.vx = vx;
    o.vy = (y[b] - y[i]) * HERTZ;
    o.vz = vz;
    o.speed = speed;
    o.distance = laps * c.gone[n] + c.gone[i] + (c.gone[i + 1] - c.gone[i]) * u;
    o.yawRate = (hz * dx - hx * dz) * m;
    if (pairs) {
      const la = 2 - 3 * u;
      const li = 9 * u - 5;
      const lb = 4 - 9 * u;
      const le = 3 * u - 1;
      const ax = (x[a] * la + x[i] * li + x[b] * lb + x[e] * le) * HERTZ * HERTZ;
      const az = (z[a] * la + z[i] * li + z[b] * lb + z[e] * le) * HERTZ * HERTZ;
      const V = speed > 4 ? speed : 4;
      o.curvature = (vz * ax - vx * az) / (V * V * V);
    } else {
      o.curvature = o.yawRate / (speed > 4 ? speed : 4);
    }
    /* how far round its tail is, as ./driven.js carries it */
    o.slip = (o.tz * hx - o.tx * hz) / (1 + o.tx * hx + o.tz * hz + 1e-9);
    return o;
  }

  /* THE TOUCHES in it, by who was in them: how far a car is rocked by the last
   * of its own, over to its right and nose up, radians, from the hit's own
   * speed and side. Read off the clock like the rest, so it is the same on
   * every page and costs a look at a list of three. `hard` is the hit's, while
   * it is new. */
  const mine = cars.map(({ slot }) => (data.hits || []).filter((h) => h[1] === slot || h[2] === slot)
    .map(([t, a, , hard, , , , nx, nz]) => ({ t, hard, nx: a === slot ? nx : -nx, nz: a === slot ? nz : -nz })));
  /* and where on the car each was, in its own metres, x ahead and z to its
   * right, and which way it was pushed: for its sparks and its scrapes. Two
   * cars take a hit between them, and a wall gives none of it back */
  const then = {};
  mine.forEach((L, slot) => {
    const from = (data.hits || []).filter((h) => h[1] === slot || h[2] === slot);
    L.forEach((h, i) => {
      const [t, , b, hard, x, , z] = from[i];
      const { x: cx, z: cz, hx, hz } = pose(cars[slot], t, then);
      h.spot = {
        x: Math.max(-2.2, Math.min(2.2, (x - cx) * hx + (z - cz) * hz)),
        z: Math.max(-0.98, Math.min(0.98, (z - cz) * hx - (x - cx) * hz)),
        nx: h.nx * hx + h.nz * hz,
        nz: h.nz * hx - h.nx * hz,
        hard: b < 0 ? hard : hard * 0.6,
        scrape: then.speed * 0.4,
      };
    });
  });
  const knock = { sway: 0, nod: 0, hard: 0, age: 0, since: -1, spot: null };
  function knocked(slot, clock, hx, hz) {
    knock.sway = 0;
    knock.nod = 0;
    knock.hard = 0;
    knock.since = -1;
    knock.spot = null;
    const L = mine[slot];
    if (L) {
      for (let i = 0; i < L.length; i += 1) {
        const h = L[i];
        let age = (clock - h.t) % loop;
        age = age < 0 ? age + loop : age;
        if (age < GONE) {
          if (!knock.spot || age < knock.since) {
            knock.since = age;
            knock.spot = h.spot;
          }
          const t = age / 1000;
          const w = h.hard * Math.exp(-FADES * t) * Math.sin(ROCK * t) * (1 - age / GONE);
          knock.sway += w * SWAY * (h.nz * hx - h.nx * hz);
          knock.nod += w * NOD * (h.nx * hx + h.nz * hz);
          if (age < 260 && h.hard > knock.hard) {
            knock.hard = h.hard;
            knock.age = age;
          }
        }
      }
    }
    return knock;
  }

  const boxes = boxesOf(cars, pose, slots);
  return {
    ...boxes,
    loop,
    hits: data.hits,
    knocked,
    /* everything that ever happens to one of them, for its bodywork */
    marks: (slot) => (mine[slot] || []).map((h) => h.spot),
    /* Put away, all of them, while somebody from the room is driving here:
     * their own page has none of these, so their car went through them. */
    away: false,
    poses(clock, out) {
      for (let m = 0; m < out.length; m += 1) {
        out[m].on = false;
      }
      if (this.away) {
        return;
      }
      for (const c of cars) {
        pose(c, clock, out[c.slot]);
      }
    },
    seat(clock, x, y, z, out) {
      return this.away ? 0 : boxes.seat(clock, x, y, z, out);
    },
  };
}
