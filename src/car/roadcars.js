/*
 * roadcars.js: the ordinary cars and vans that drive a map's roads, to
 * somebody at the wheel. Shared by both car games.
 *
 * A map's traffic is the module's (src/maps/built/traffic.js): where each one
 * is comes from the clock and nothing else, so nothing a quad does moves it,
 * and that is how it stays. It also meant that a driven car went through them:
 * they are in no list of what is solid, because they are never in one place.
 *
 * While somebody drives, and no longer, each of them is one of three things.
 *
 *   on its lane     where the module says, and solid there.
 *   by itself       it had to brake for something, or has been hit and has
 *                   got its breath back: it drives its own lane from where it
 *                   stands, keeps off what is ahead of it and sounds its horn
 *                   at whoever is parked in its way.
 *   thrown          it has been hit. From then on it is a car like the
 *                   player's (./carmodel.js, ./tumble.js) of its own weight
 *                   and size, with somebody stood on the brake: it is shoved
 *                   up the road, spins, meets walls and goes over.
 *
 * It goes back to where the module has it when both places are far from
 * whoever drives, and all of them do when the driver gets out, so what a quad
 * meets there is to the last bit what it always was: the module is never told
 * of any of this, and src/maps/built/cars.js only asks here where to DRAW one.
 *
 * A PARKED one is not in here. It is part of the map, drawn and solid with it
 * (src/props/solids.js), and stands as firm as a wall.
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

import { bodied, carToCar, newHit } from '../game/drift/contact.js';
import { CAR_STEP, CarModel } from './carmodel.js';
import { DRIFT_CARS } from './specs-drift.js';

/* What each weighs, kg, and how high the middle of that is, m. */
const WEIGHT = {
  kei: [720, 0.52], keivan: [900, 0.62], hatch: [1080, 0.5], sedan: [1380, 0.5], wagon: [1460, 0.52], minivan: [1680, 0.62], van: [1780, 0.7], boxtruck: [2700, 0.85], minibus: [3100, 0.88], r32: [1430, 0.47], e82: [1400, 0.47],
};
const LANE = 0;
const OWN = 1;
const THROWN = 2;
/* m: it is nobody's business where one is that is further off than this, or
 * than this behind whoever drives */
const FAR = 55;
const BEHIND = 28;
/* how hard one brakes for something, and pulls away again, m/s/s */
const BRAKES = 5.5;
const PULLS = 2.4;
/* how long one stands after it was hit before it drives on, s */
const BREATH = 2.2;
/* how long somebody is in the way before they are told, s, and again after */
const PATIENT = 1.4;
const AGAIN = 5;
const TOOTS = 3;
const LOOKS = 0.1;
const TIGHT = 0.21;
const KEPT = 9;
const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));

/* One of them as the driven cars are described: its own weight and size on
 * springs that carry it. No engine to speak of; it is only ever braked. */
function specOf(c) {
  const [mass, cg] = WEIGHT[c.style] || WEIGHT.sedan;
  const B = DRIFT_CARS.r32;
  const k = mass / B.mass;
  const L = c.length;
  const W = c.width;
  const H = c.height;
  return {
    ...B,
    id: c.style,
    length: L,
    width: W,
    mass,
    cg,
    inertia: (mass * (L * L + W * W)) / 11,
    inertiaP: (mass * (L * L + H * H)) / 12,
    inertiaR: (mass * (W * W + H * H)) / 12,
    wheelbase: c.wheelbase,
    frontShare: 0.55,
    trackF: c.track,
    trackR: c.track,
    gripF: 1.02,
    gripR: 1,
    springF: B.springF * k,
    springR: B.springF * k * 0.9,
    dampF: B.dampF * k,
    dampR: B.dampF * k * 0.9,
    barF: B.barF * k,
    barR: B.barR * k,
    brake: B.brake * k,
    handbrake: B.handbrake * k,
  };
}

/* A road as it is driven: its points, how far along each is, whether it is a
 * loop. */
function laneOf(road) {
  const P = road.points;
  const n = P.length;
  const s = new Float64Array(n + 1);
  for (let i = 0; i < n; i += 1) {
    const b = P[(i + 1) % n];
    s[i + 1] = s[i] + Math.hypot(b.x - P[i].x, b.z - P[i].z);
  }
  return {
    P, n, s, closed: road.closed, length: road.closed ? s[n] : s[n - 1],
  };
}

/* One of them. It is what ../game/drift/contact.js calls a car. */
class RoadCar {
  constructor(c, v, lane) {
    this.c = c;
    this.v = v;
    this.lane = lane;
    this.spec = specOf(c);
    this.push = true;
    this.on = false;
    this.mode = LANE;
    this.clear = true;
    this.away = false;
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.hx = 1;
    this.hz = 0;
    this.vx = 0;
    this.vz = 0;
    this.vHeave = 0;
    this.vPitch = 0;
    this.vRoll = 0;
    this.yawRate = 0;
    this.speed = 0;
    this.pitch = 0;
    this.roll = 0;
    this.steer = 0;
    this.dist = 0;
    this.brakes = false;
    this.k = 0; // where on its lane it last was
    this.way = 1; // along it or against it, on a road with an end
    this.car = null;
    this.still = 0;
    this.room = 99; // how fast what is ahead of it lets it go
    this.fx = 1; // which way it pointed the frame before
    this.fz = 0;
    this.asleep = false;
    this.bumper = null;
    this.hit = null;
    this.waits = 0; // for whoever drives, stood in its way, s
    this.stuck = 0;
    this.backs = 0;
    this.tooted = -99;
    this.toots = 0;
  }
}

export class RoadCars {
  /*
   * `carSet` draws them (src/maps/built/cars.js), `traffic` is what they are
   * (src/maps/built/traffic.js). `tyres()` is what one car stands on, `walls`
   * what stops it, `floor(x, z, y)` the height of what is under a place at
   * about the height y. `toot(slot, far)` when one of them has had enough.
   */
  static of(carSet, traffic, o) {
    if (!carSet || !carSet.lead || !traffic || !traffic.vehicles) {
      return null;
    }
    const cars = carSet.cars.filter((c) => !c.drawn);
    return cars.length ? new RoadCars(carSet, cars, traffic, o) : null;
  }

  constructor(carSet, cars, traffic, { tyres, walls, floor, toot = null }) {
    this.set = carSet;
    this.tyres = tyres;
    this.walls = walls;
    this.floor = floor;
    this.toot = toot;
    const lanes = new Map();
    this.list = cars.map((c) => {
      const v = traffic.vehicles.find((q) => q.slot === c.slot);
      if (!lanes.has(v.road)) {
        lanes.set(v.road, laneOf(traffic.roads[v.road]));
      }
      return new RoadCar(c, v, lanes.get(v.road));
    });
    this.of = new Map(this.list.map((t) => [t.c, t]));
    this.hands = {
      throttle: 0, brake: 1, steer: 0, hand: 0, clutch: 1, shift: 0,
    };
    this.n = 0;
    this.t = 0;
    this.lookT = 0;
    this.film = null;
    this.theirs = newHit();
    this.pose = {
      x: 0, y: 0, z: 0, hx: 1, hz: 0, pitch: 0, roll: 0, steer: 0, dist: 0, brakes: false,
    };
    carSet.lead((c) => this.drawn(c));
  }

  dispose() {
    this.set.lead(null);
    this.list.length = 0;
  }

  /* Where one is drawn, for the map's own drawing of it: null for where the
   * module has it, false for not at all. */
  drawn(c) {
    const t = this.of.get(c);
    if (!t) {
      return null;
    }
    const { film, pose: o } = this;
    if (film) {
      const { a, b, u } = film;
      const i = this.list.indexOf(t) * KEPT;
      if (!a[i]) {
        return false;
      }
      const m = (q) => a[i + q] + (b[i + q] - a[i + q]) * u;
      const far = !b[i] || Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 3] - b[i + 3]) > 6;
      const w = far ? 0 : u;
      o.x = a[i + 1] + (b[i + 1] - a[i + 1]) * w;
      o.y = a[i + 2] + (b[i + 2] - a[i + 2]) * w;
      o.z = a[i + 3] + (b[i + 3] - a[i + 3]) * w;
      /* the short way round */
      let turn = b[i + 4] - a[i + 4];
      turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI;
      const h = a[i + 4] + turn * w;
      o.hx = Math.cos(h);
      o.hz = Math.sin(h);
      o.pitch = far ? a[i + 5] : m(5);
      o.roll = far || Math.abs(b[i + 6] - a[i + 6]) > 3 ? a[i + 6] : m(6);
      o.dist = far ? a[i + 7] : m(7);
      o.steer = 0;
      o.brakes = a[i + 8] > 0;
      return o;
    }
    if (t.away) {
      return false;
    }
    return t.mode === LANE ? null : t;
  }

  /* One look at all of them, for a film; null where there are none. */
  save() {
    const out = new Float32Array(this.list.length * KEPT);
    this.list.forEach((t, k) => {
      const i = k * KEPT;
      if (t.on && !t.away) {
        out[i] = 1;
        out[i + 1] = t.x;
        out[i + 2] = t.y;
        out[i + 3] = t.z;
        out[i + 4] = Math.atan2(t.hz, t.hx);
        out[i + 5] = t.pitch;
        out[i + 6] = t.roll;
        out[i + 7] = t.dist % 628;
        out[i + 8] = t.brakes ? 1 : 0;
      }
    });
    return out;
  }

  /* Whether one of them was within `most` of a place at one look of a film. */
  near(a, x, z, most) {
    for (let i = 0; i < a.length; i += KEPT) {
      if (a[i] && (a[i + 1] - x) ** 2 + (a[i + 3] - z) ** 2 < most * most) {
        return true;
      }
    }
    return false;
  }

  /* They stand where a film says, `u` of the way from one look to the next;
   * with nothing, where they are. */
  show(a, b, u) {
    this.film = a ? { a, b: b || a, u } : null;
  }

  /* Everybody back on their lane, and nobody solid to a car that has been put
   * down in the middle of them until it is out. `shut` keeps them off the road
   * for as long as it is raced on. */
  back(shut = false) {
    for (const t of this.list) {
      this.home(t);
      t.away = shut;
      t.clear = false;
    }
  }

  putDown() {
    for (const t of this.list) {
      t.clear = false;
    }
  }

  home(t) {
    t.mode = LANE;
    t.pitch = 0;
    t.roll = 0;
    t.vHeave = 0;
    t.vPitch = 0;
    t.vRoll = 0;
    t.brakes = false;
    t.still = 0;
    t.waits = 0;
    t.stuck = 0;
    t.backs = 0;
    t.on = false;
  }

  /* Before a stretch of steps: the ones on their lane stand where they were
   * drawn. `cars` is who else is about, the driver first. */
  begin(dt, cars) {
    this.t += dt;
    this.dt = dt;
    const me = cars[0];
    for (const t of this.list) {
      const { c } = t;
      if (t.mode === LANE) {
        this.follow(t, dt);
      } else if (c.on && me) {
        if (RoadCars.unseen(me, t.x, t.z) && RoadCars.unseen(me, c.x, c.z)) {
          this.home(t);
        }
      }
    }
    this.lookT -= dt;
    if (this.lookT <= 0) {
      this.lookT = LOOKS;
      for (const t of this.list) {
        if (t.on && !t.away && t.mode !== THROWN) {
          this.look(t, cars);
        }
      }
    }
  }

  static unseen(me, x, z) {
    const dx = x - me.x;
    const dz = z - me.z;
    return dx * dx + dz * dz > FAR * FAR || dx * me.hx + dz * me.hz < -BEHIND;
  }

  follow(t, dt) {
    const { c } = t;
    if (!c.on) {
      t.on = false;
      return;
    }
    const jump = !t.on || (c.x - t.x) ** 2 + (c.z - t.z) ** 2 > 9;
    if (jump && t.on) {
      t.clear = false;
    }
    t.yawRate = jump || dt <= 0 ? 0 : clamp((t.fx * c.hz - t.fz * c.hx) / dt, -2, 2);
    t.fx = c.hx;
    t.fz = c.hz;
    t.on = true;
    t.x = c.x;
    t.y = c.y;
    t.z = c.z;
    t.hx = c.hx;
    t.hz = c.hz;
    t.speed = c.speed;
    t.dist = c.dist;
    t.vx = c.hx * c.speed;
    t.vz = c.hz * c.speed;
  }

  /* What is in the way of one that drives, and how fast that lets it go. */
  look(t, cars) {
    let most = 99;
    let who = null;
    const nose = t.spec.length / 2;
    const bend = t.speed > 1 ? clamp(t.yawRate / t.speed, -0.2, 0.2) : 0;
    const sees = (b, mine) => {
      const dx = b.x - t.x;
      const dz = b.z - t.z;
      const f = dx * t.hx + dz * t.hz;
      if (f < 0 || f > 45) {
        return;
      }
      const r = -dx * t.hz + dz * t.hx - (bend * f * f) / 2;
      const ahead = Math.abs(b.hx * t.hx + b.hz * t.hz);
      const aside = Math.sqrt(Math.max(0, 1 - ahead * ahead));
      const bl = b.spec.length / 2;
      const bw = b.spec.width / 2;
      if (Math.abs(r) > t.spec.width / 2 + bl * aside + bw * ahead + 0.25) {
        return;
      }
      const gap = f - nose - (bl * ahead + bw * aside) - 1.6;
      const along = Math.max(0, b.vx * t.hx + b.vz * t.hz);
      const v = gap <= 0 ? Math.min(along, 0.5) - 0.5 : Math.sqrt(along * along + 2 * BRAKES * 0.8 * gap);
      if (v < most) {
        most = Math.max(0, v);
        who = mine ? b : null;
      }
    };
    for (let i = 0; i < cars.length; i += 1) {
      sees(cars[i], i === 0);
    }
    for (const o of this.list) {
      /* the module keeps the ones that are on their lanes apart */
      if (o !== t && o.on && !o.away && (o.mode !== LANE || t.mode !== LANE)) {
        sees(o, false);
      }
    }
    t.room = most;
    if (t.mode === LANE) {
      if (most < t.speed - 0.4 && t.clear) {
        this.takes(t);
      }
      return;
    }
    t.waits = who && t.speed < 0.6 ? t.waits + LOOKS : 0;
    t.toots = who ? t.toots : 0;
    if (t.waits > PATIENT && this.t - t.tooted > AGAIN && t.toots < TOOTS) {
      t.tooted = this.t;
      t.toots += 1;
      if (this.toot) {
        this.toot(t.c.slot, Math.hypot(who.x - t.x, who.z - t.z));
      }
    }
  }

  /* It drives for itself from here. */
  takes(t) {
    t.mode = OWN;
    t.still = 0;
    t.stuck = 0;
    t.backs = 0;
    this.find(t);
    const { P, n } = t.lane;
    const a = P[t.k];
    const b = P[(t.k + 1) % n];
    t.way = t.lane.closed || t.hx * (b.x - a.x) + t.hz * (b.z - a.z) >= 0 ? 1 : -1;
  }

  /* The point of its lane that is nearest it. */
  find(t) {
    const { P, n } = t.lane;
    let best = Infinity;
    for (let i = 0; i < n; i += 1) {
      const d = (P[i].x - t.x) ** 2 + (P[i].z - t.z) ** 2;
      if (d < best) {
        best = d;
        t.k = i;
      }
    }
  }

  /* On from that point, `m` metres along its way. */
  on(t, m, out) {
    const { P, n, s, closed } = t.lane;
    let i = t.k;
    let left = m;
    while (left > 0) {
      const j = i + t.way;
      if (!closed && (j < 0 || j >= n)) {
        break;
      }
      const w = (j + n) % n;
      left -= t.way > 0 ? s[i + 1] - s[i] : s[w + 1] - s[w];
      i = w;
    }
    out.x = P[i].x;
    out.y = P[i].y;
    out.z = P[i].z;
    out.end = !closed && (i === 0 || i === n - 1);
    return out;
  }

  /* How it would have to turn to go through (x, z), one over m. */
  static bend(t, p) {
    const dx = p.x - t.x;
    const dz = p.z - t.z;
    const f = dx * t.hx + dz * t.hz;
    const r = -dx * t.hz + dz * t.hx;
    const d = dx * dx + dz * dz;
    if (f < 0) {
      return r < 0 ? -TIGHT : TIGHT;
    }
    return d > 0.01 ? (2 * r) / d : 0;
  }

  /* One that drives for itself, on by h seconds. */
  drive(t, h) {
    const { lane } = t;
    /* the nearest point goes on with it */
    for (let q = 0; q < 12; q += 1) {
      const j = t.k + t.way;
      if (!lane.closed && (j < 0 || j >= lane.n)) {
        break;
      }
      const a = lane.P[t.k];
      const b = lane.P[(j + lane.n) % lane.n];
      if ((b.x - t.x) ** 2 + (b.z - t.z) ** 2 > (a.x - t.x) ** 2 + (a.z - t.z) ** 2) {
        break;
      }
      t.k = (j + lane.n) % lane.n;
    }
    const A = this.at || (this.at = {});
    const near = RoadCars.bend(t, this.on(t, 3.4 + t.speed * 0.55, A));
    const { end } = A;
    const later = RoadCars.bend(t, this.on(t, 6 + t.speed * 1.5, A));
    const sharp = Math.max(Math.abs(near), Math.abs(later), 1e-3);
    let to = Math.min(t.v.topSpeed, Math.sqrt(t.v.lateral / sharp), t.room);
    if (end) {
      /* a road that ends is as far as it goes until nobody is looking */
      to = 0;
    }
    let bend = clamp(near, -TIGHT, TIGHT);
    /* its nose to a wall, it backs off and tries again */
    if (t.backs > 0) {
      t.backs -= h;
      to = -1.6;
      bend = -bend;
    } else if (to > 0.5 && t.speed < 0.8) {
      const W = this.walls;
      if (W && W.size) {
        if (W.at) {
          W.at(t.y, 0.3, t.x, t.z);
        }
        if (W.ray(t.x, t.z, t.hx, t.hz, 9) < t.spec.length / 2 + 1.2) {
          to = 0;
          t.stuck += h;
          if (t.stuck > 0.7 && t.stuck < 9) {
            t.stuck += 1;
            const behind = W.ray(t.x, t.z, -t.hx, -t.hz, 12);
            t.backs = behind > t.spec.length / 2 + 3 ? 1.7 : 0;
          }
        }
      }
    }
    const was = t.speed;
    t.speed += clamp(to - was, -BRAKES * 1.3 * h, PULLS * h);
    t.brakes = t.speed >= 0 && (to < was - 0.05 || t.speed < 0.05);
    t.yawRate = t.speed * bend;
    const a = t.yawRate * h;
    const hx = t.hx - t.hz * a;
    const hz = t.hz + t.hx * a;
    const l = Math.sqrt(hx * hx + hz * hz);
    t.hx = hx / l;
    t.hz = hz / l;
    t.vx = t.hx * t.speed;
    t.vz = t.hz * t.speed;
    t.x += t.vx * h;
    t.z += t.vz * h;
    t.dist += t.speed * h;
    t.steer += clamp(-Math.atan(bend * t.c.wheelbase) - t.steer, -1.6 * h, 1.6 * h);
    const y = this.floor(t.x, t.z, t.y);
    t.y += clamp(y - t.y, -3 * h, 3 * h);
    const e = Math.exp(-6 * h);
    t.pitch *= e;
    t.roll *= e;
  }

  /* It has been hit: a body of its own weight from here on. */
  throws(t) {
    if (!t.car) {
      t.car = new CarModel(t.spec, this.tyres());
      t.car.auto = true;
      t.bumper = bodied(t.car, this.walls);
      t.hit = newHit();
    }
    const { car } = t;
    const { ground } = car.world;
    if (ground.forget) {
      ground.forget(t.y + 0.1);
    }
    car.reset({
      x: t.x, z: t.z, hx: t.hx, hz: t.hz, speed: 0,
    });
    /* (which put it down on its springs) */
    car.vx = t.vx;
    car.vz = t.vz;
    car.yawRate = t.yawRate;
    car.vPitch = t.vPitch;
    car.vRoll = t.vRoll;
    car.vHeave = t.vHeave;
    t.mode = THROWN;
    t.still = 0;
    t.asleep = false;
    this.told(t);
  }

  told(t) {
    const { car } = t;
    t.x = car.x;
    t.y = car.y;
    t.z = car.z;
    t.hx = car.hx;
    t.hz = car.hz;
    t.vx = car.vx;
    t.vz = car.vz;
    t.yawRate = car.yawRate;
    t.pitch = car.pitch;
    t.roll = car.roll;
    t.speed = car.speed;
    t.steer = 0;
    t.brakes = true;
  }

  /* CAR_STEP twice, h of it: everybody who moves by themselves, on. */
  step(h) {
    for (const t of this.list) {
      if (!t.on || t.away) {
        continue;
      }
      if (t.mode === LANE) {
        t.x += t.vx * h;
        t.z += t.vz * h;
      } else if (t.mode === OWN) {
        this.drive(t, h);
      } else {
        this.thrown(t, h);
      }
    }
    /* and among themselves, only where one of the two has been hit */
    for (let i = 0; i < this.list.length; i += 1) {
      const a = this.list[i];
      if (a.mode !== THROWN || a.asleep || !a.on || a.away) {
        continue;
      }
      for (let j = 0; j < this.list.length; j += 1) {
        const b = this.list[j];
        if (a !== b && b.on && !b.away && (b.mode !== THROWN || b.asleep || j > i)) {
          this.touch(b, a.car, a.hit, null);
        }
      }
    }
  }

  thrown(t, h) {
    const { car } = t;
    if (!t.asleep) {
      const n = Math.max(1, Math.round(h / CAR_STEP));
      for (let q = 0; q < n; q += 1) {
        car.step(h / n, this.hands);
      }
      t.bumper.car1(car, t.hit);
      t.hit.v = 0;
      t.hit.n = 0;
      t.dist += car.speed * h * 0.2;
      this.told(t);
    }
    const T = car.tumble;
    const quiet = T.on ? T.down : car.speed < 0.25 && Math.abs(car.yawRate) < 0.1;
    t.still = quiet ? t.still + h : 0;
    if (t.still > 1) {
      t.asleep = true;
    }
    if (t.still > BREATH && !T.on && !car.air) {
      /* nobody is hurt: on it goes */
      t.speed = 0;
      this.takes(t);
    }
  }

  /* `car` against one of them. Whether they touched. */
  touch(t, car, hit, hitB = null) {
    const dx = t.x - car.x;
    const dz = t.z - car.z;
    const far = (t.spec.length + car.spec.length) / 2 + 1;
    if (dx * dx + dz * dz > far * far) {
      return false;
    }
    if (t.mode === THROWN) {
      const got = carToCar(car, t.car, hit, hitB);
      if (got) {
        t.asleep = false;
        t.still = 0;
        this.told(t);
      }
      return got;
    }
    t.vHeave = 0;
    t.vPitch = 0;
    t.vRoll = 0;
    if (!carToCar(car, t, hit, hitB)) {
      return false;
    }
    this.throws(t);
    return true;
  }

  /* A driven car against all of them, once every two of its steps. */
  meet(car, hit) {
    let got = false;
    for (const t of this.list) {
      if (t.on && !t.away && this.solid(t, car)) {
        got = this.touch(t, car, hit) || got;
      }
    }
    return got;
  }

  /* A friend's car, which this page only sees: what it runs into gives, and it
   * does not. Their own page has them hit it too. */
  friend(g) {
    for (const t of this.list) {
      if (!t.on || t.away || !this.solid(t, g)) {
        continue;
      }
      const it = t.mode === THROWN ? t.car : t;
      if (carToCar(it, g, this.theirs)) {
        if (t.mode === THROWN) {
          t.asleep = false;
          t.still = 0;
          this.told(t);
        } else {
          this.throws(t);
        }
      }
    }
  }

  /* One that has been put down on top of a car, or a car on top of it, is
   * there to be hit once it has been clear of it. */
  solid(t, car) {
    if (!t.clear) {
      const dx = car.x - t.x;
      const dz = car.z - t.z;
      const r = (Math.hypot(t.spec.length, t.spec.width) + Math.hypot(car.spec.length, car.spec.width)) / 2;
      t.clear = dx * dx + dz * dz > r * r;
    }
    return t.clear;
  }
}
