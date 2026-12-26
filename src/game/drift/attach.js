/*
 * attach.js: a drift car on any built map is a car the pilot can drive. This
 * is what a map carries for it: the look of its drift cars, a friend's car
 * when one is driven in a room, the film a pilot shoots of them all, and the
 * way in to the driving itself (./drive.js), which is fetched when somebody
 * gets in and not before.
 *
 * Fetched only by a map with a drift car on it. Nothing here runs on a
 * frame of flight: what it adds to one is what a friend at the wheel costs
 * to draw, while there is a friend at the wheel.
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

import * as THREE from 'three';
import { DrawnCar, POSE, P, isOver, lerpPose } from '../../car/drawncar.js';
import { DRIFT_KITS, kitCar } from '../../car/cars-drift.js';
import { DRIFT_CARS } from '../../car/specs-drift.js';
import { Flypast, PassingCar } from '../../car/passing.js';
import { CarFx, rubber, smokeIn } from '../../car/fx.js';
import { veilInk } from '../../car/veil.js';
import { feel } from './crashes.js';
import { isDriftCar, driftRoadOf } from './course.js';
import { dyeOf, toldOf } from './smokes.js';

/* m: how far a wheel drops with nothing under it */
const HANGS = -0.06;
const FRIENDS = 7;
/* A room holds more than there are bodies for, so the bodies are the nearest
 * ones': one is handed over when somebody without one is this share of the
 * distance off of whoever is furthest, and not again for this long, ms, or two
 * cars at one distance would flicker. */
const NEARER = 0.7;
const HAND_MS = 1500;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));

/* What the paint sees, from the map's time of day. */
export function lightFor(look, cheap = false) {
  const T = look && look.time;
  if (!T) {
    return { cheap };
  }
  const night = Boolean(T.night);
  return {
    /* after dark a car is given back more of the sky than there is: the ground
     * it is on is as dark as it is, and then there is no car */
    sky: night ? 0xb4b8f6 : T.sky.mid,
    low: T.hemi.ground,
    sun: night ? 0xffe3b0 : T.sun.color,
    night: night ? (T.lamps || 2.6) : (T.flats ? 0.45 : 0),
    cheap,
  };
}

export function smokeFor(look, most, skids) {
  const T = look && look.time;
  const c = new THREE.Color(0xf4efe6);
  const s = new THREE.Color(0xaea4cc);
  if (T && T.flats) {
    const f = T.flats.map((v) => Math.sqrt(v));
    c.setRGB(c.r * f[0], c.g * f[1], c.b * f[2]);
    s.setRGB(s.r * f[0], s.g * f[1], s.b * f[2]);
  }
  return new CarFx({
    light: c, shade: s, ink: T && T.ink != null ? T.ink : 0x2a2438, most, skids, ribs: rubber(most),
  });
}

/* What src/maps/built/cars.js is given to draw a map's drift cars with. `show`
 * is a map made to film them on; on a yard of the builder's, the starter's
 * among them, they go round with nobody in them, seen from across it, and have
 * a picture of half the width: every quad pilot there holds it. */
export function drawnFor(look, quality, show = true) {
  const low = quality === 'low';
  const light = lightFor(look, low);
  const size = (low ? 512 : 1024) / (show ? 1 : 2);
  return {
    drawn: (v) => (isDriftCar(v) ? new DrawnCar(v.style, Math.max(0, Math.round(v.variant || 1) - 1), { size, light }) : null),
    drawnFx: () => smokeFor(look, low ? 170 : 320, false),
  };
}

const Q = new THREE.Quaternion();
const E = new THREE.Euler();

/* A friend at the wheel, drawn from where the room says they are. */
class Guests {
  constructor(group, light) {
    this.group = group;
    this.light = light;
    this.list = [];
    this.fx = null;
    this.held = false;
    /* where they are looked at from, [x, y, z], once somebody drives here; and
     * whether that somebody is in the middle of a run, when a body that has
     * been handed over keeps the paint it has: another car's is painted when
     * there is time to */
    this.eye = null;
    this.busy = false;
    this.handed = 0;
  }

  /* Whose body goes to somebody at (x, z) who has none, or null. */
  spare(x, z, now) {
    const E = this.eye;
    if (!E || now - this.handed < HAND_MS) {
      return null;
    }
    let far = null;
    let most = ((x - E[0]) ** 2 + (z - E[2]) ** 2) / (NEARER * NEARER);
    for (const g of this.list) {
      const d = (g.x - E[0]) ** 2 + (g.z - E[2]) ** 2;
      if (d > most) {
        most = d;
        far = g;
      }
    }
    if (far) {
      this.handed = now;
      far.on = false;
    }
    return far;
  }

  /* `kit` is the car and the paint they said they are in (kitOf), or -1 for
   * nobody has said: one is made up for them until they do. Says whether they
   * have a body here: a name over nothing is a name in the way. */
  put(id, pose, name, now, fxOf, kit = -1) {
    if (this.held) {
      return true;
    }
    let g = this.list.find((q) => q.id === id) || this.list.find((q) => q.id < 0);
    if (!g && this.list.length >= FRIENDS) {
      g = this.spare(pose.px, pose.pz, now);
      if (!g) {
        return false;
      }
    }
    if (!g) {
      const n = this.list.length;
      const mine = kit >= 0 ? kit : (n * 5 + 5) % DRIFT_KITS;
      const car = this.build(mine);
      g = {
        id: -1, kit: mine, car, on: false, seen: 0, at: 0, x: 0, y: 0, z: 0, hx: 1, hz: 0, vx: 0, vz: 0, yaw: 0, yawRate: 0, dist: 0, still: 0, clear: false, moved: true, felt: null, steer: 0, name: '', body: car.body, spec: { length: 4.45, width: 1.8 }, said: undefined, smoke: 0, dye: null, horn: 0, honks: 0,
      };
      this.list.push(g);
    }
    if (kit >= 0 && kit !== g.kit && !this.busy) {
      /* they have changed cars, or somebody else has this place now */
      g.car.dispose();
      g.car = this.build(kit);
      g.kit = kit;
      g.body = g.car.body;
    }
    if (g.said !== pose.said) {
      const { smoke, horn } = toldOf(pose.said);
      /* what somebody's was when they came in was pressed for others */
      if (g.id === id && g.said && horn && horn !== g.horn) {
        g.honks += 1;
      }
      g.said = pose.said;
      g.smoke = smoke;
      g.horn = horn;
    }
    g.dye = dyeOf(g.smoke, now);
    const fresh = g.id !== id || !g.on;
    g.id = id;
    g.name = name || 'A friend';
    g.seen = now;
    g.on = true;
    g.car.visible = true;
    Q.set(pose.qx, pose.qy, pose.qz, pose.qw);
    E.setFromQuaternion(Q, 'YZX');
    const yaw = E.y;
    const hx = Math.cos(yaw);
    const hz = -Math.sin(yaw);
    const dt = (now - g.at) / 1000;
    if (fresh || pose.cut || !(dt > 0) || dt > 0.5) {
      g.vx = 0;
      g.vz = 0;
      g.yawRate = 0;
      g.still = 0;
      /* put down here, and not driven here: ./drive.js lets nobody be hit
       * until they have once been clear of the driver */
      g.clear = false;
      g.moved = true;
      g.car.mend();
    } else {
      const dx = pose.px - g.x;
      const dz = pose.pz - g.z;
      const went = Math.sqrt(dx * dx + dz * dz);
      if (went >= 6) {
        /* a wire that hung is a jump too, but not from standing still */
        if (g.vx * g.vx + g.vz * g.vz < 9) {
          g.car.mend();
        }
        g.clear = false;
        g.moved = true;
      } else {
        const a = 1 - Math.exp(-dt * 12);
        g.dist += went;
        g.vx += (dx / dt - g.vx) * a;
        g.vz += (dz / dt - g.vz) * a;
        let turn = yaw - g.yaw;
        turn -= Math.round(turn / TAU) * TAU;
        /* right is positive, and this yaw turns left */
        g.yawRate += (-turn / dt - g.yawRate) * a;
      }
    }
    g.x = pose.px;
    g.y = pose.py;
    g.z = pose.pz;
    g.yaw = yaw;
    g.hx = hx;
    g.hz = hz;
    g.at = now;
    const u = g.vx * hx + g.vz * hz;
    const v = -g.vx * hz + g.vz * hx;
    const speed = Math.sqrt(u * u + v * v);
    g.still = speed < 0.6 && dt < 0.5 ? g.still + Math.max(0, dt) : 0;
    const slip = speed > 2 ? Math.atan2(v, Math.max(u, 0.5)) : 0;
    const lit = Boolean(pose.ride & 0x40);
    const p = g.car.pose;
    p[P.x] = g.x;
    p[P.y] = g.y;
    p[P.z] = g.z;
    p[P.hx] = hx;
    p[P.hz] = hz;
    p[P.pitch] = E.z;
    p[P.roll] = E.x;
    p[P.steer] = clamp(slip + (speed > 3 ? (2.6 * g.yawRate) / speed : 0), -0.95, 0.95);
    /* a car that is over has its wheels hanging from it, and not on the road */
    const over = isOver(p);
    for (let i = 0; i < 4; i += 1) {
      const x = i < 2 ? g.body.axleF : g.body.axleR;
      p[8 + i] = over ? HANGS : -E.z * x + E.x * (i % 2 ? 0.78 : -0.78);
      p[12 + i] = ((g.dist / 0.318) * (i > 1 && lit ? 1.7 : 1)) % (100 * TAU);
    }
    p[P.brake] = pose.ride & 0x80 ? 0.7 : 0;
    p[P.throttle] = lit ? 0.9 : 0.4;
    p[P.revs] = clamp(speed / 30, 0.2, 1);
    p[P.slip] = slip;
    p[P.speed] = speed;
    p[P.smokeL] = lit ? clamp(Math.abs(slip) * 1.6, 0.25, 1) : 0;
    p[P.smokeR] = p[P.smokeL];
    p[P.vx] = g.vx;
    p[P.vz] = g.vz;
    g.car.put(p, 1);
    g.car.neon(this.light, g.dye);
    const hit = feel(g, dt, now);
    if (hit) {
      g.car.bump(hit);
    }
    if (!this.fx) {
      this.fx = fxOf();
    }
    this.fx.from(20 + this.list.indexOf(g), p, g.body, dt > 0 && dt < 0.2 ? dt : 0, g.dye);
    return true;
  }

  /* Another hour of the day: `light` is the paint's and `smoke` the smoke's. */
  lit(light, smoke) {
    this.light = { ...light };
    this.smoke = smoke;
    for (const g of this.list) {
      g.car.lit(light);
    }
    if (this.fx) {
      this.fx.hour(smoke);
    }
  }

  build(kit) {
    const car = new DrawnCar(...kitCar(kit), { light: this.light });
    /* ready to be dented now, while it is being made anyway */
    car.brace();
    this.group.add(car.root);
    return car;
  }

  sweep(now) {
    if (this.held) {
      return;
    }
    for (const g of this.list) {
      if (g.on && g.seen !== now) {
        g.on = false;
        g.id = -1;
        g.car.visible = false;
      }
    }
  }

  /* Who is here now, for the film of somebody's run: null for nobody. */
  save() {
    let out = null;
    for (let k = 0; k < this.list.length; k += 1) {
      const g = this.list[k];
      if (g.on) {
        out = out || [];
        out.push({ k, p: new Float32Array(g.car.pose) });
      }
    }
    return out;
  }

  /* A film has the cars: they stand where it says and nowhere else. */
  hold(on) {
    this.held = on;
    for (const g of this.list) {
      g.car.visible = !on && g.on;
    }
  }

  dispose() {
    for (const g of this.list) {
      g.car.dispose();
    }
  }
}

/* How many cars a film keeps, and the numbers a car takes: whether it is
 * there, and its pose. */
const FILM_MOST = 14;
const FILM_STRIDE = POSE + 1;

/*
 * THE FILM a pilot shot of the cars, in the shape src/game/reel.js asks
 * for: every drift car on the map and every friend's, as they were drawn.
 */
export class CarFilm {
  constructor(carSet, guests) {
    this.FILM_MOST = FILM_MOST;
    this.FILM_STRIDE = FILM_STRIDE;
    this.set = carSet;
    this.guests = guests;
    this.pose = new Float32Array(POSE);
    this.near = {
      d: 0, v: 0, air: false, k: -1, revs: 0, throttle: 0, side: 0,
    };
    this.t = 0;
  }

  slots() {
    const out = [];
    for (const c of this.set.drawn) {
      out.push({ on: c.on, car: c.drawn });
    }
    for (const g of this.guests.list) {
      out.push({ on: g.on, car: g.car });
    }
    return out.slice(0, FILM_MOST);
  }

  filmSave(D, o) {
    let k = 0;
    for (const c of this.set.drawn) {
      if (k < FILM_MOST) {
        D[o + k * FILM_STRIDE] = c.on ? 1 : 0;
        D.set(c.drawn.pose, o + k * FILM_STRIDE + 1);
        k += 1;
      }
    }
    for (const g of this.guests.list) {
      if (k < FILM_MOST) {
        D[o + k * FILM_STRIDE] = g.on ? 1 : 0;
        D.set(g.car.pose, o + k * FILM_STRIDE + 1);
        k += 1;
      }
    }
    for (; k < FILM_MOST; k += 1) {
      D[o + k * FILM_STRIDE] = 0;
    }
  }

  filmOn(on) {
    this.set.hold(on);
    this.guests.hold(on);
    this.fx = this.set.fx;
    if (this.fx) {
      this.fx.clear();
    }
    if (on) {
      this.all = this.slots();
    } else {
      this.all = null;
    }
  }

  filmCut() {
    if (this.fx) {
      this.fx.clear();
    }
  }

  /* The moment u of the way from a to b, `t` ms into the film. */
  filmShow(D, a, b, u, t, eye) {
    const N = this.near;
    N.d = 1e9;
    const dt = clamp((t - this.t) / 1000, 0, 0.1);
    this.t = t;
    if (this.fx) {
      this.fx.frame(t + 1e6);
    }
    for (let k = 0; k < this.all.length; k += 1) {
      const { car } = this.all[k];
      const oa = a + k * FILM_STRIDE;
      const ob = b + k * FILM_STRIDE;
      const on = D[oa] > 0;
      car.visible = on;
      if (!on) {
        continue;
      }
      const A = D.subarray(oa + 1, oa + FILM_STRIDE);
      const B = D[ob] > 0 ? D.subarray(ob + 1, ob + FILM_STRIDE) : A;
      const cut = Math.abs(B[0] - A[0]) + Math.abs(B[2] - A[2]) > 6;
      lerpPose(A, cut ? A : B, u, this.pose);
      car.put(this.pose, 1);
      if (this.fx) {
        this.fx.from(k, this.pose, car.body, dt);
      }
      const d = Math.hypot(this.pose[0] - eye[0], this.pose[1] - eye[1], this.pose[2] - eye[2]);
      if (d < N.d) {
        N.d = d;
        N.v = this.pose[P.speed];
        N.slide = Math.max(this.pose[P.smokeL], this.pose[P.smokeR]);
        /* and what it sounds like, for ../../car/passing.js */
        N.k = k;
        N.revs = this.pose[P.revs];
        N.throttle = this.pose[P.throttle];
        const lx = eye[3] - eye[0];
        const lz = eye[5] - eye[2];
        N.side = ((this.pose[2] - eye[2]) * lx - (this.pose[0] - eye[0]) * lz) / ((Math.hypot(lx, lz) || 1) * (d || 1));
      }
    }
    return N;
  }
}

/*
 * A built map's drift cars, for the shell: `map.downhill`, the shape
 * src/main.js asks a map with something to ride or drive for. Null on a map
 * whose drift cars have no road to be driven on.
 */
export function attachDrive(map, { traffic, look, carSet, doc, quality, low = null }) {
  const road = driftRoadOf(traffic);
  if (road < 0 || !carSet || !carSet.drawn.length) {
    return null;
  }
  const light = lightFor(look, quality === 'low');
  const guests = new Guests(carSet.group, light);
  const K = map.colliders;
  const fxOf = () => carSet.fx;
  const dh = {
    kind: 'drift',
    /* the map's own id comes after it is built (src/maps/drift/index.js) */
    get id() {
      return map.id;
    },
    course: { name: doc.name },
    words: 'Fly and film the drift cars, or press B to drive one\nand let your friends film you.',
    map,
    traffic,
    look,
    light,
    quality,
    carSet,
    guests,
    /* a camera close over the road: src/render/shade.js, null off High */
    low,
    bikes: new CarFilm(carSet, guests),
    /* where this page's own driver is, for the judge of a film round */
    self: {
      on: false, x: 0, y: 0, z: 0, hx: 1, hz: 0, vx: 0, vy: 0, vz: 0,
    },
    /* (the map's ink drew a hard line round every puff of the driver's own, and
     * round what was seen through them: a heap of soap bubbles) */
    fxFor: (most) => {
      const fx = smokeFor(look, most, true);
      veilInk(map.post, fx);
      return fx;
    },
    /* whether b can be seen from a, both [x, y, z] */
    clear: (a, b) => !K || !K.segmentCrossesAny(a[0], a[1], a[2], b[0], b[1], b[2]),
    guest: (id, pose, handle, now, kit) => guests.put(id, pose, handle, now, fxOf, kit),
    sweep: (now) => guests.sweep(now),
    play: () => Promise.all([import('./drive.js'), import('./trim.js')]).then(([m, t]) => t.dressed(m.Drive, map.id)),
    /* a film of them is heard as well as seen, and so is flying by them */
    passing: (audio, level) => new PassingCar(audio, (k) => {
      const c = carSet.drawn[k] ? carSet.drawn[k].drawn : guests.list[k - carSet.drawn.length].car;
      const s = DRIFT_CARS[c.body.id] || DRIFT_CARS.r32;
      return { voice: s.voice, redline: s.redline };
    }, level),
    past: null,
    /* `dh` and not `this`: src/game/anywhere/attach.js keeps this and calls it
     * by itself, and one that threw here left the whole map on the card. */
    dispose() {
      dh.past.dispose();
      guests.dispose();
    },
  };
  dh.past = new Flypast(dh);
  return dh;
}

/*
 * FRIENDS IN DRIFT CARS ON A MAP WHOSE OWN CARS ARE OTHERS, a circuit's
 * (src/maps/gtring/index.js). Made when the first of them turns up, so a map
 * nobody drifts on has nothing of it, and kept on the map's `downhill` for
 * whoever drives here: the cars they lean on and hear are these.
 */
export function driftersOf(dh, map) {
  if (!dh.drifters) {
    const group = new THREE.Group();
    group.name = 'drifters';
    map.scene.add(group);
    const guests = new Guests(group, map.light || {
      sky: map.sky.mid, low: 0x5d5a74, sun: 0xfff0cf, cheap: dh.quality === 'low',
    });
    let fx = null;
    const fxOf = () => {
      if (!fx) {
        fx = new CarFx({
          ...(guests.smoke || smokeIn(map.light && map.light.night)), most: dh.quality === 'low' ? 130 : 240, skids: false,
        });
        if (dh.veil) {
          dh.veil(fx);
        }
        group.add(fx.group);
      }
      return fx;
    };
    dh.drifters = {
      guests,
      group,
      put: (id, pose, handle, now, kit) => guests.put(id, pose, handle, now, fxOf, kit),
      sweep: (now) => guests.sweep(now),
      frame: (now) => {
        if (fx) {
          fx.frame(now);
        }
      },
      dispose: () => {
        guests.dispose();
        if (fx) {
          fx.dispose();
        }
      },
    };
  }
  return dh.drifters;
}
