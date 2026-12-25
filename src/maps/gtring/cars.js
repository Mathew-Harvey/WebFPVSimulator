/*
 * THE TWELVE CARS OF RYUSEI RING, however they are being moved: round the
 * lap by the module for a pilot who has come to film them (./movers.js), by
 * the race while there is one (../../game/gt/), by the others in a room, or
 * by a film of any of those (../../game/reel.js). There are twelve drawn
 * cars and no more, each in a livery of its own, so whoever is on the track
 * is one of them, and the ones nobody has stand in the pits.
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
import {
  DrawnCar, P, POSE, isOver, lerpPose,
} from '../../car/drawncar.js';
import { Flecks } from '../../car/flecks.js';
import { paintCar } from '../../car/paint.js';
import { GT3_ENTRIES, gt3Body } from '../../car/cars-gt3.js';
import { GT3_ORDER } from '../../car/specs-gt3.js';
import { SKIES } from '../downhill/light.js';

export const ENTRIES = GT3_ENTRIES;
/* A room's other cars: one of the twelve is this page's own. */
export const GUESTS = 11;
/* And the most people a room holds (src/net/link.js STREAM_MAX): those there
 * is no car to draw are in the race all the same. */
const ROOM = 64;
/* A car that has just been put back and can be driven through: there and gone,
 * two and a half times a second, which is slow enough for anybody's eyes. */
export const blink = (now) => now % 400 < 260;

/* What a film keeps of a pose, by place: ../../car/drawncar.js P. */
const KEPT = [P.x, P.y, P.z, P.hx, P.hz, P.pitch, P.roll, P.steer, P.comp, P.comp + 1, P.comp + 2, P.comp + 3, P.spin, P.spin + 2, P.brake, P.throttle, P.revs, P.gear, P.smokeL, P.smokeR, P.smokeF, P.flame, P.speed];
const FILM_STRIDE = KEPT.length + 1;
/* Two poses of a film, the attitude of each and what is between them. */
const AT = [0, P.hx, P.hz, P.pitch, P.roll].map((i) => KEPT.indexOf(i));
const FA = new Float32Array(POSE);
const FB = new Float32Array(POSE);
const FO = new Float32Array(POSE);
function attitude(D, o, f) {
  f[P.hx] = D[o + AT[1]];
  f[P.hz] = D[o + AT[2]];
  f[P.pitch] = D[o + AT[3]];
  f[P.roll] = D[o + AT[4]];
  return f;
}
const over = (D, o) => isOver(attitude(D, o, FA));
function turnBetween(D, o, e, w, p) {
  lerpPose(attitude(D, o, FA), attitude(D, e, FB), w, FO);
  for (const i of [P.hx, P.hz, P.pitch, P.roll]) {
    p[i] = FO[i];
  }
}
const TAU = Math.PI * 2;
/* What a car's own shade leans to. One violet did for all of them, and yellow
 * under violet is olive and red is brown: a strong warm paint has a shade of
 * its own colour, deeper, and the rest keep the violet. */
const LAB = [new THREE.Color(), new THREE.Color()];
function shadeOf(paint, tint) {
  const [c, t] = LAB;
  c.set(paint);
  const most = Math.max(c.r, c.g, c.b);
  const warm = most > 0 ? Math.max(0, (c.r - c.b) / most) * Math.min(1, c.r * 2) : 0;
  return t.set(tint).lerp(c.setRGB(1, 0.32, 0.12), warm * 0.8).getHex();
}

/* The driver's top speed in each gear, for what a car on rails sounds like. */
const GEARS = [0, 21, 29, 38, 47, 57, 70];

/* `hour` is what a map that is not a circuit has over it, as carMaterial takes
 * it (src/game/anywhere/racers.js): a circuit's own cars are lit by relight. */
export function buildCars({
  movers, parked, low, tier, hour = null,
}) {
  const group = new THREE.Group();
  group.name = 'cars';
  const sky = SKIES.gtring;
  const light = {
    sky: sky.sky.mid, low: 0x5d5a74, sun: 0xfff0cf, tint: 0x565089, cheap: low, ...hour,
  };
  const SIZE = low ? 512 : 1024;

  /* A mover wears its own make's next livery; what is left is parked. */
  const taken = new Set();
  const seatOf = movers.riders.map((r) => {
    const e = ENTRIES.findIndex((q, i) => q.car === r.car && !taken.has(i));
    taken.add(e);
    return e;
  });
  const bikes = ENTRIES.map((e, k) => {
    const own = gt3Body(e.car, e.livery);
    const car = new DrawnCar(own, 0, { size: SIZE, light: { ...light, tint: shadeOf(own.livery.body, light.tint) }, beam: Boolean(hour) });
    car.root.name = `car:${k}`;
    car.shell.castShadow = tier !== 'low';
    /* its springs shown for a race car's: ../../car/drawncar.js put */
    car.race = true;
    car.farReady();
    car.visible = false;
    group.add(car.root);
    const m = seatOf.indexOf(k);
    const flecks = m < 0 ? null : new Flecks(car);
    return {
      k, entry: e, livery: own.livery, slot: m < 0 ? -1 : movers.riders[m].slot, name: m < 0 ? '' : movers.riders[m].name, number: own.livery.num, car, mesh: car.root, size: SIZE, on: false, still: false, x: 0, y: 0, z: 0, hx: 1, hz: 0, v: 0, accel: 0, at: 0, pose: new Float32Array(POSE), guest: -1, wears: k, hid: false, touch: 0, flecks, popped: -9999, gear: 0,
    };
  });

  function show(b) {
    const p = b.pose;
    b.on = true;
    b.still = false;
    b.hid = false;
    b.x = p[0];
    b.y = p[1];
    b.z = p[2];
    b.hx = p[3];
    b.hz = p[4];
    b.v = p[P.speed];
    b.car.put(p, 1);
    b.car.visible = true;
  }
  function hide(k) {
    const b = bikes[k];
    if (b.on || b.still) {
      b.on = false;
      b.still = false;
      b.car.visible = false;
    }
  }

  /* In the garages, nose out: whoever is not running. */
  function park() {
    let g = 0;
    for (const b of bikes) {
      if (b.on || !parked.length) {
        continue;
      }
      const at = parked[g % parked.length];
      g += 1;
      if (b.still && b.pose[0] === at.x && b.pose[2] === at.z) {
        continue;
      }
      const p = b.pose;
      p.fill(0);
      p[0] = at.x;
      p[1] = at.y;
      p[2] = at.z;
      p[3] = at.hx;
      p[4] = at.hz;
      b.x = at.x;
      b.y = at.y;
      b.z = at.z;
      b.still = true;
      b.car.put(p, 1);
      b.car.visible = true;
    }
  }

  /* THE MARKS OF THEIR RACE. What is filmed is one race that comes round again
   * (./filmed.js), so they wear all that ever happens in it from the start: put
   * on before the first picture, and nothing to do in the air. A race of the
   * page's own starts with every one of them straight. */
  let marks = null;
  let marked = false;
  function mark(on) {
    if (!marks || marked === on) {
      return;
    }
    marked = on;
    for (const b of bikes) {
      if (b.slot >= 0) {
        b.car.mend();
        b.flecks.rest();
        for (const h of on ? marks(b.slot) : []) {
          b.car.bump(h);
        }
      }
    }
  }

  /* Who moves them: 'film' the module, 'race' the page. */
  let mode = 'film';
  let filming = false;
  /* who has just been touched, and how it rocks (./filmed.js) */
  let touches = null;
  const under = {
    y: 0, nx: 0, ny: 1, nz: 0, s: 0, d: 0,
  };
  function place(prev, curr, alpha, now) {
    if (filming || mode !== 'film') {
      return;
    }
    const a = alpha > 0 ? (alpha < 1 ? alpha : 1) : 0;
    const c = 1 - a;
    let changed = false;
    for (const b of bikes) {
      if (b.slot < 0 || b.guest >= 0) {
        continue;
      }
      const q = curr[b.slot];
      const was = b.on;
      if (!q || !q.on) {
        hide(b.k);
        changed = changed || was;
        continue;
      }
      const p0 = prev[b.slot] && prev[b.slot].on ? prev[b.slot] : q;
      const p = b.pose;
      const x = p0.x * c + q.x * a;
      const z = p0.z * c + q.z * a;
      let hx = p0.hx * c + q.hx * a;
      let hz = p0.hz * c + q.hz * a;
      const l = Math.sqrt(hx * hx + hz * hz) || 1;
      hx /= l;
      hz /= l;
      const v = p0.speed * c + q.speed * a;
      const bend = (p0.curvature || 0) * c + (q.curvature || 0) * a;
      const dt = Math.min(0.2, (now - b.at) / 1000);
      if (dt > 0.001) {
        const k = 1 - Math.exp(-dt * 6);
        b.accel += (Math.max(-16, Math.min(9, (v - b.v) / dt)) - b.accel) * k;
      }
      b.at = now;
      movers.under(b.slot, x, z, under);
      p[0] = x;
      p[1] = under.y;
      p[2] = z;
      p[3] = hx;
      p[4] = hz;
      /* the road's tilt, and the body's on its springs, which the wheels
       * are given back */
      const up = -(under.nx * hx + under.nz * hz) / under.ny;
      const over = -(under.nz * hx - under.nx * hz) / under.ny;
      const knock = touches ? touches(b.slot, now, hx, hz) : null;
      b.touch = knock ? knock.hard : 0;
      const had = b.gear;
      const dive = b.accel * 0.0016 + (knock ? knock.nod : 0);
      const lean = v * v * bend * 0.0022 + (knock ? knock.sway : 0);
      p[5] = up + dive;
      p[6] = -over + lean;
      p[7] = -Math.atan(2.7 * bend);
      const B = b.car.body;
      const T = b.car.track;
      for (let i = 0; i < 4; i += 1) {
        const wx = i < 2 ? B.axleF : B.axleR;
        const wz = (i % 2 ? 1 : -1) * T[i < 2 ? 0 : 1];
        p[P.comp + i] = lean * wz - dive * wx;
        p[P.spin + i] = ((p0.distance * c + q.distance * a) / B.wheel.r) % (100 * TAU);
      }
      /* (and whoever is touched comes off it) */
      p[P.brake] = b.touch ? 0.6 : (b.accel < -2.5 ? Math.min(1, -b.accel / 9) : 0);
      p[P.throttle] = b.accel > -0.5 ? 1 : 0;
      p[P.speed] = v;
      revsOf(p, v);
      /* off the gas and down a gear: the pipe pops, most times */
      b.gear = p[P.gear];
      if (b.gear < had && b.accel < -2.5 && (b.gear * 7 + b.k * 3) % 4 > 0) {
        b.popped = now;
      }
      b.flecks.at(knock ? knock.since : -1, knock && knock.spot, v, now - b.popped);
      show(b);
      changed = changed || !was;
    }
    if (changed) {
      park();
    }
  }
  function revsOf(p, v) {
    let g = 1;
    while (g < 6 && v > GEARS[g]) {
      g += 1;
    }
    p[P.gear] = g;
    p[P.revs] = 0.42 + 0.56 * Math.min(1, v / GEARS[g]);
  }

  function gapAt(px, py, pz, reach) {
    let best = reach;
    for (const b of bikes) {
      if (!b.on) {
        continue;
      }
      const dx = px - b.x;
      const dz = pz - b.z;
      const along = dx * b.hx + dz * b.hz;
      const across = -dx * b.hz + dz * b.hx;
      const ea = Math.max(0, (along < 0 ? -along : along) - 2.25);
      const ec = Math.max(0, (across < 0 ? -across : across) - 1);
      const ey = py < b.y ? b.y - py : Math.max(0, py - (b.y + 1.3));
      const d = Math.sqrt(ea * ea + ec * ec + ey * ey);
      if (d < best) {
        best = d;
      }
    }
    return best;
  }

  /*
   * THE OTHERS IN A ROOM WHO ARE DRIVING (src/net/pose.js FLAG_RIDE): the
   * wire has where a car is and how it is turned, and the rest is read off
   * how it moves. `want` is which of the four cars it is, by GT3_ORDER.
   */
  const guests = [];
  const GE = new THREE.Euler();
  const GQ = new THREE.Quaternion();
  let own = -1;
  /* What is seen of another page is a tenth of a second and the wire old,
   * which is six metres at the end of the straight. Two cars side by side
   * would each see the other behind, so in a race it is drawn where it will
   * have got to. */
  const LEAD = 0.15;
  /* Theirs, of the three there are of each car: the one in the paint they
   * picked if it is standing about, and any of the three if not, which is
   * then given that paint. Nobody has said: the same on every page. */
  const freeFor = (id, want, paint) => {
    let some = null;
    let spare = null;
    for (let i = 0; i < bikes.length; i += 1) {
      const b = bikes[(i + id) % bikes.length];
      if (b.guest >= 0 || b.k === own || b.held) {
        continue;
      }
      if (b.entry.car !== GT3_ORDER[want]) {
        spare = spare && spare.slot < 0 ? spare : b;
      } else if (b.entry.livery === paint) {
        return b;
      } else {
        some = some || b;
      }
    }
    return some || spare;
  };
  /* A car in another of its own make's paints: that one's picture, on both,
   * so nothing is painted and nothing sent. */
  function dress(b, livery) {
    const to = b.entry.livery === livery ? b : bikes.find((q) => q.entry.car === b.entry.car && q.entry.livery === livery);
    if (!to || b.wears === to.k) {
      return;
    }
    b.wears = to.k;
    b.livery = gt3Body(to.entry.car, to.entry.livery).livery;
    b.car.material.map = to.asMade || to.car.map;
    b.car.rims.map = b.car.material.map;
  }
  /* Car `k` in a paint somebody mixed themselves, `L`, which `mark` tells
   * from any other; or as it was made, for no `L`. What it was made with is
   * kept beside it: another in the same car is dressed from that. It takes a
   * few hundredths of a second, so only where nobody is driving. */
  function paintAs(k, L = null, mark = '', size = SIZE) {
    const b = bikes[k];
    const to = L ? mark : '';
    if (!b || (b.mine || '') === to) {
      return;
    }
    const map = to ? paintCar(b.car.body, L, size) : b.asMade;
    if (b.asMade) {
      b.car.map.dispose();
    } else {
      b.asMade = b.car.map;
    }
    b.car.map = map;
    b.car.material.map = map;
    b.car.rims.map = map;
    b.livery = to ? L : gt3Body(b.entry.car, b.entry.livery).livery;
    b.car.livery = b.livery;
    b.number = b.livery.num;
    for (const m of [b.car.material, b.car.rims]) {
      if (m.userData.shadowTint) {
        m.userData.shadowTint.value.set(shadeOf(b.livery.body, light.tint));
      }
    }
    b.mine = to;
    if (!to) {
      b.asMade = null;
      b.wears = b.k;
    }
  }
  /* Back from a friend, in its own paint. */
  function release(g) {
    const b = bikes[g.k];
    b.guest = -1;
    paintAs(g.k);
    dress(b, b.entry.livery);
    if (g.k !== own && !b.held) {
      hide(g.k);
    }
    g.k = -1;
  }
  /* A room holds more people than there are cars to draw: the nearest have
   * them. `d2` is how far off the one asking is. */
  function takeFrom(d2) {
    let last = null;
    for (const h of guests) {
      if (h.on && h.k >= 0 && (!last || h.d2 > last.d2)) {
        last = h;
      }
    }
    if (last && last.d2 > d2 * 1.5 + 100) {
      release(last);
      return true;
    }
    return false;
  }
  /* `kit` is the car and the paint they say they picked, a number of the
   * twelve, or -1; `eye` where the lens is. The place in `guests` it has, whose
   * `k` is -1 when there is no car left to draw it as. */
  function guestPut(id, pose, name, now, want = -1, kit = -1, eye = null) {
    if (filming) {
      return -1;
    }
    let i = guests.findIndex((q) => q.id === id);
    if (i < 0) {
      i = guests.findIndex((q) => q.id < 0);
      if (i < 0) {
        if (guests.length >= ROOM) {
          return -1;
        }
        i = guests.length;
        guests.push({
          id: -1, k: -1, name: '', on: false, seen: 0, x: 0, y: 0, z: 0, hx: 1, hz: 0, vx: 0, vy: 0, vz: 0, at: 0, dist: 0, v: 0, accel: 0, steer: 0, yaw: 0, want: -1, paint: -1, d2: 0, back: 0, free: 0,
        });
      }
    }
    const g = guests[i];
    const fresh = g.id !== id || !g.on;
    const from = eye || (own >= 0 ? bikes[own] : g);
    g.d2 = (pose.px - from.x) * (pose.px - from.x) + (pose.pz - from.z) * (pose.pz - from.z);
    const paint = kit >= want * 3 && kit < want * 3 + 3 ? kit - want * 3 : -1;
    if (g.k >= 0 && (g.want !== want || g.k === own || bikes[g.k].held || (paint !== g.paint && bikes[g.k].entry.car !== GT3_ORDER[want]))) {
      release(g);
    }
    g.want = want;
    g.car = GT3_ORDER[want] || GT3_ORDER[0];
    g.paint = paint;
    if (g.k < 0) {
      let b = freeFor(id, want, paint);
      if (!b && takeFrom(g.d2)) {
        b = freeFor(id, want, paint);
      }
      if (b) {
        g.k = b.k;
        b.guest = i;
      }
    }
    const b = g.k < 0 ? null : bikes[g.k];
    if (b && paint >= 0 && b.entry.car === g.car) {
      dress(b, paint);
    }
    if (!fresh && pose.resets !== g.back) {
      g.free = now + 3000;
    }
    g.back = pose.resets;
    g.id = id;
    g.name = name;
    g.seen = now;
    g.on = true;
    GQ.set(pose.qx, pose.qy, pose.qz, pose.qw);
    GE.setFromQuaternion(GQ, 'YZX');
    const yaw = GE.y;
    const dt = (now - g.at) / 1000;
    if (fresh || pose.cut || !(dt > 0) || dt > 0.5) {
      g.vx = 0;
      g.vy = 0;
      g.vz = 0;
      g.v = 0;
      g.accel = 0;
    } else {
      const k = 1 - Math.exp(-dt * 12);
      g.vx += ((pose.px - g.x) / dt - g.vx) * k;
      g.vy += ((pose.py - g.y) / dt - g.vy) * k;
      g.vz += ((pose.pz - g.z) / dt - g.vz) * k;
      const v = g.vx * Math.cos(yaw) - g.vz * Math.sin(yaw);
      g.accel += ((v - g.v) / dt - g.accel) * (1 - Math.exp(-dt * 4));
      g.v = v;
      g.dist += v * dt;
      let turn = yaw - g.yaw;
      turn -= Math.round(turn / TAU) * TAU;
      const to = v > 2 ? Math.max(-0.4, Math.min(0.4, -Math.atan((2.7 * turn) / dt / v))) : 0;
      g.steer += (to - g.steer) * k;
    }
    g.x = pose.px;
    g.y = pose.py;
    g.z = pose.pz;
    g.yaw = yaw;
    g.hx = Math.cos(yaw);
    g.hz = -Math.sin(yaw);
    g.at = now;
    const lead = own >= 0 ? LEAD : 0;
    g.dx = g.x + g.vx * lead;
    g.dy = g.y + g.vy * lead;
    g.dz = g.z + g.vz * lead;
    if (!b) {
      return i;
    }
    b.name = name;
    const p = b.pose;
    p[0] = g.dx;
    p[1] = g.dy;
    p[2] = g.dz;
    p[3] = g.hx;
    p[4] = g.hz;
    p[5] = GE.z;
    p[6] = GE.x;
    p[7] = g.steer;
    p.fill(0, P.comp, P.comp + 4);
    p.fill((g.dist / b.car.body.wheel.r) % (100 * TAU), P.spin, P.spin + 4);
    p[P.brake] = g.accel < -3 ? Math.min(1, -g.accel / 10) : 0;
    p[P.throttle] = g.accel > 0 ? 1 : 0;
    p[P.speed] = g.v;
    revsOf(p, g.v);
    show(b);
    if (g.free > now) {
      b.hid = !blink(now);
    }
    return i;
  }
  function guestSweep(now) {
    if (filming) {
      return;
    }
    for (const g of guests) {
      if (g.on && g.seen !== now) {
        g.on = false;
        g.id = -1;
        if (g.k >= 0) {
          release(g);
        }
        park();
      }
    }
  }

  /* What the camera's judge is shown: the module's cars where they are
   * drawn, this page's own, and the room's. */
  const scratch = [];
  const blank = () => ({
    on: false, x: 0, y: 0, z: 0, hx: 1, hz: 0, tx: 1, tz: 0, vx: 0, vy: 0, vz: 0, speed: 0, distance: 0, yawRate: 0, curvature: 0, slip: 0,
  });
  const copy = (q, p) => {
    q.on = true;
    for (const w of ['x', 'y', 'z', 'hx', 'hz', 'vx', 'vy', 'vz']) {
      q[w] = p[w];
    }
    q.tx = p.hx;
    q.tz = p.hz;
    q.speed = Math.sqrt(p.vx * p.vx + p.vz * p.vz);
  };
  function posed(poses, self, SELF) {
    const n = Math.max(poses.length, SELF + 1 + GUESTS);
    for (let m = 0; m < n; m += 1) {
      const q = scratch[m] || (scratch[m] = blank());
      const p = poses[m];
      q.on = false;
      if (m < movers.riders.length && p && p.on && mode === 'film') {
        copy(q, p);
        q.distance = p.distance;
        q.curvature = p.curvature;
        q.yawRate = p.yawRate;
        movers.under(m, p.x, p.z, under);
        q.y = under.y;
      } else if (m === SELF && self.on) {
        copy(q, self);
      } else if (m > SELF && m <= SELF + GUESTS && guests[m - SELF - 1] && guests[m - SELF - 1].on && guests[m - SELF - 1].k >= 0) {
        copy(q, guests[m - SELF - 1]);
      }
    }
    return scratch;
  }

  /*
   * A FILM OF THEM: every car as it is drawn, as FILM_STRIDE numbers. While
   * one plays the cars are left where it puts them.
   */
  const FILM_MOST = bikes.length;
  const near = {
    d: 0, v: 0, air: false, revs: 0, throttle: 0, k: -1, side: 0,
  };
  function filmSave(out, at) {
    for (let k = 0; k < FILM_MOST; k += 1) {
      const o = at + k * FILM_STRIDE;
      const b = bikes[k];
      out[o] = b.on ? 1 : 0;
      if (b.on) {
        for (let j = 0; j < KEPT.length; j += 1) {
          out[o + 1 + j] = b.pose[KEPT[j]];
        }
      }
    }
  }
  function filmShow(D, a, c, u, t, eye) {
    near.d = 999;
    near.v = 0;
    for (let k = 0; k < FILM_MOST; k += 1) {
      const o = a + k * FILM_STRIDE + 1;
      const e = c + k * FILM_STRIDE + 1;
      const b = bikes[k];
      if (!D[o - 1]) {
        hide(k);
        continue;
      }
      const dx = D[e] - D[o];
      const dz = D[e + 2] - D[o + 2];
      const w = D[e - 1] && dx * dx + dz * dz < 49 ? u : 0;
      const p = b.pose;
      for (let j = 0; j < KEPT.length; j += 1) {
        const i = KEPT[j];
        const jump = D[e + j] - D[o + j];
        p[i] = D[o + j] + (i >= P.spin && i < P.spin + 4 && (jump > 300 || jump < -300) ? 0 : jump * w);
      }
      p[P.gear] = D[o + KEPT.indexOf(P.gear)];
      p[P.spin + 1] = p[P.spin];
      p[P.spin + 3] = p[P.spin + 2];
      const l = Math.sqrt(p[3] * p[3] + p[4] * p[4]) || 1;
      p[3] /= l;
      p[4] /= l;
      /* one that is over turns every way at once: the short way round */
      if (w > 0 && (over(D, o) || over(D, e))) {
        turnBetween(D, o, e, w, p);
      }
      /* the way it is going is not kept, it is read off where it went: what
       * its smoke and its dust leave with, and how far round its tail is */
      if (w > 0) {
        p[P.vx] = dx * 20;
        p[P.vz] = dz * 20;
        const go = Math.sqrt(dx * dx + dz * dz) * 20;
        p[P.slip] = go > 5 ? Math.max(-1, Math.min(1, ((p[4] * dx - p[3] * dz) * 20) / go)) : 0;
      }
      show(b);
      const ex = p[0] - eye[0];
      const ey = p[1] - eye[1];
      const ez = p[2] - eye[2];
      const d = Math.sqrt(ex * ex + ey * ey + ez * ez);
      if (d < near.d) {
        near.d = d;
        near.v = p[P.speed];
        near.revs = p[P.revs];
        near.throttle = p[P.throttle];
        near.k = k;
        /* to the right of the way the lens looks, or the left */
        const lx = eye[3] - eye[0];
        const lz = eye[5] - eye[2];
        near.side = (ez * -lx + ex * lz) / -((Math.sqrt(lx * lx + lz * lz) || 1) * (d || 1));
      }
    }
    return near;
  }

  /*
   * THE GHOST of a best lap (../../game/gt/gt.js): a car in one flat mint,
   * seen through. It was cut full of holes instead, and the pen drew round
   * every hole: on Medium and High it was a black net. So its nearest side is
   * put down first with no colour, and the mint goes on that once, however many
   * sides lie behind it, with the pen's line round the whole of it. Made
   * with the rest of what a race needs (gt.js make), and out of sight: made as
   * the first lap ended, its two programs were a late frame at the line.
   */
  let ghost = null;
  function ghostMake(k) {
    const shell = bikes[k].car.shapes.shell;
    if (!ghost) {
      const flat = new THREE.MeshBasicMaterial({ color: 0x5cf0b4, transparent: true, opacity: 0.46, depthWrite: false });
      flat.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vGhost;')
          .replace('#include <project_vertex>', '#include <project_vertex>\n  vGhost = 0.5 + 0.5 * normalize( normalMatrix * normal ).y;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGhost;')
          .replace('#include <color_fragment>', `#include <color_fragment>
  diffuseColor.rgb *= vGhost > 0.45 ? 1.0 : 0.55;`);
      };
      flat.customProgramCacheKey = () => 'gtGhost';
      const first = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true });
      const mesh = new THREE.Mesh(shell, flat);
      mesh.name = 'ghost';
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 5.6;
      const side = new THREE.Mesh(mesh.geometry, first);
      side.frustumCulled = false;
      side.renderOrder = 5.5;
      side.matrixAutoUpdate = false;
      mesh.add(side);
      group.add(mesh);
      ghost = { mesh, side, flat, first };
    }
    /* another car's, on the same two programs */
    ghost.mesh.geometry = shell;
    ghost.side.geometry = shell;
  }
  /* `tint`: mint for a lap of the player's own, a medal's colour for its car.
   * `there`, 0 to 1: how much of it is */
  function ghostPut(k, pose, tint = 0x5cf0b4, there = 1) {
    ghostMake(k);
    ghost.flat.color.set(tint);
    ghost.flat.opacity = 0.46 * there;
    const m = ghost.mesh;
    m.position.set(pose[0], pose[1], pose[2]);
    m.rotation.set(0, Math.atan2(-pose[4], pose[3]), 0);
    m.visible = true;
  }
  function ghostHide() {
    if (ghost) {
      ghost.mesh.visible = false;
    }
  }
  function ghostDrop() {
    if (ghost) {
      ghost.mesh.removeFromParent();
      ghost.flat.dispose();
      ghost.first.dispose();
      ghost = null;
    }
  }

  /* The one that is looked at closest gets a picture twice as fine. */
  let penned = null;
  function hero(k, size) {
    const b = bikes[k];
    /* Low has no pen, and the one car that is always near is where it is
     * missed: that one has its line drawn round it as a shape */
    if (low && penned !== b.car) {
      if (penned) {
        penned.outline(false);
      }
      penned = b.car;
      penned.outline(true);
    }
    if (b.size >= size || b.mine) {
      return;
    }
    const map = paintCar(b.car.body, b.livery, size);
    b.car.map.dispose();
    b.car.map = map;
    for (const q of bikes) {
      if (q.wears === b.k && !q.mine) {
        q.car.material.map = map;
        q.car.rims.map = map;
      }
    }
    b.size = size;
  }

  const FAR = low ? 260 : 520;
  const LIGHT = { low: 32, medium: 55, high: 70 }[tier];
  /* Once a frame, by the eye: a car past where it can be told apart is one
   * light shape with its wheels and its shade in it. `reach` is how much
   * nearer a long lens brings it: a film's pole is a hundred metres off and
   * the car fills its picture. */
  function frame(eye, reach = 1) {
    const light2 = LIGHT * LIGHT * reach * reach;
    for (const b of bikes) {
      if (!b.on && !b.still) {
        continue;
      }
      const dx = b.x - eye.x;
      const dz = b.z - eye.z;
      const d2 = dx * dx + dz * dz;
      const car = b.car;
      /* `hid` is one that can be driven through, on the off beat of it */
      car.root.visible = d2 < FAR * FAR * reach * reach && !b.hid;
      car.from(d2 > light2);
      car.shell.castShadow = tier !== 'low' && d2 < 80 * 80;
    }
  }

  park();
  return {
    group,
    bikes,
    guests,
    entries: ENTRIES,
    FILM_STRIDE,
    FILM_MOST,
    filmSave,
    filmShow,
    filmCut() {},
    filmOn(on) {
      filming = on;
      for (const b of bikes) {
        hide(b.k);
      }
      if (!on) {
        park();
      }
    },
    place,
    /* who is touched and when, and all that ever is */
    touching(f, all) {
      touches = f;
      marks = all;
      mark(true);
    },
    emit() {},
    clear() {},
    gapAt,
    guestPut,
    guestSweep,
    posed,
    rideOf: () => null,
    show,
    hide,
    park,
    hero,
    paintAs,
    ghostMake,
    ghostPut,
    ghostHide,
    frame,
    /* the page has them, not the module; `k` is its own car, `held` the
     * ones its own race has drivers in */
    race(on, k = -1, held = []) {
      mode = on ? 'race' : 'film';
      mark(!on);
      own = on ? k : -1;
      if (!on) {
        for (const b of bikes) {
          paintAs(b.k);
        }
      }
      for (const b of bikes) {
        b.held = held.includes(b.k);
        if (b.held || b.k === own) {
          dress(b, b.entry.livery);
        }
        if (b.guest < 0 || b.held || b.k === own) {
          hide(b.k);
        }
      }
      park();
    },
    wear(L) {
      L.wear(group, 0.25, 0, 0);
    },
    /* another hour (./hours.js): what the paint shows of the sky, and how
     * much its lamps are by themselves */
    relight(T) {
      for (const b of bikes) {
        const u = b.car.material.userData.car;
        u.uNight.value = T.night;
        u.uCarSky.value.set(T.night > 0.5 ? T.fog.color : T.sky.mid);
        u.uCarLow.value.set(light.low).multiplyScalar(1 - 0.8 * T.night);
        u.uCarSun.value.set(T.beam ? T.sun.color : light.sun);
      }
    },
    stats() {
      let triangles = 0;
      for (const b of bikes) {
        triangles += b.car.shapes.triangles;
      }
      return { cars: bikes.length, triangles };
    },
    dispose() {
      ghostDrop();
      for (const b of bikes) {
        b.car.dispose();
      }
      group.clear();
    },
  };
}
