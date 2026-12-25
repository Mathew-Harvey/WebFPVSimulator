/*
 * sliders.js: the drift cars a pilot films at a small drift place
 * (./venues.js): where they go, how sideways they are there, and how they
 * are drawn. It answers what ./index.js asks of ./movers.js and ./cars.js.
 *
 * THEY RUN IN PAIRS, a leader and a chaser on its door, and they were driven:
 * by the game's own car and its own rivals, once, by scripts/drift-film.js,
 * and film/ID.js is where they were (./pairs.js says who they are). Where they
 * are at any moment is read off that by the clock (./filmed.js), so every page
 * in a room sees the same car in the same place, and what a quad hits is that.
 *
 * A place with no film of its own has them on two lines instead, `linesOf`:
 * in wide, clipped, out, and turned to it by as much as the bend is tight.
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
import { DrawnCar, P, showOf } from '../../car/drawncar.js';
import { kitCar, kitOf } from '../../car/cars-drift.js';
import { DRIFT_CARS } from '../../car/specs-drift.js';
import { CarFx, smokeIn } from '../../car/fx.js';
import { CarFilm } from '../../game/drift/attach.js';
import { circuit, nearest, perRing, roadHeight } from './course.js';
import { tyreGround } from './ground.js';
import { PAIRS, PAIR_CAR } from './pairs.js';

const TOP = 33;
const LATERAL = 8.8;
/* A bend wider than this is driven straight, and one tighter than that as far
 * round as anybody goes, metres. */
const WIDE = 78;
const TIGHT = 19;
const LEAST = 0.3;
const MOST = 0.8;
/* From nose to nose, m, with how much longer that is for every m/s; and how
 * much nearer the inside the chaser is. */
const GAP = 5.6;
const MORE = 0.06;
const DOOR = 0.75;
const TAU = Math.PI * 2;
/* m/s at which each gear is changed up out of, and at which it is at its last
 * turn, from second */
const CHANGE = [0, 0, 13, 20.5, 99];
const REACH = [0, 0, 19, 27, 36];

/* How far sideways a car is at each point of the ring, radians, positive for
 * a left hander: the way it goes is that far clockwise of the way it looks. */
function slideOf(R) {
  const { n, k, step } = R;
  const want = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    const a = Math.abs(k[i]);
    if (a > 1 / WIDE) {
      const u = Math.min(1, (a - 1 / WIDE) / (1 / TIGHT - 1 / WIDE));
      want[i] = (k[i] > 0 ? -1 : 1) * (LEAST + (MOST - LEAST) * Math.sqrt(u));
    }
  }
  /* thrown early and let go late: the most of what is asked for from a little
   * behind to a little ahead, then rounded off */
  const ahead = Math.round(9 / step);
  const behind = Math.round(4 / step);
  const held = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    let best = want[i];
    for (let q = -behind; q <= ahead && want[i] === 0; q += 1) {
      const w = want[(i + q + n) % n] * (1 - Math.abs(q) / (ahead + behind));
      best = Math.abs(w) > Math.abs(best) ? w : best;
    }
    held[i] = best;
  }
  const w = Math.max(1, Math.round(5 / step));
  let out = held;
  for (let pass = 0; pass < 2; pass += 1) {
    const from = out;
    out = new Float64Array(n);
    for (let i = 0; i < n; i += 1) {
      let s = 0;
      for (let q = -w; q <= w; q += 1) {
        s += from[(i + q + n) % n];
      }
      out[i] = s / (2 * w + 1);
    }
  }
  return out;
}

/* The two lines a pair runs, a car's middle on each, metres across from the
 * road's own middle: the chaser a door's width nearer the inside while they
 * slide. Theirs to drive, and ./rubber.js's to draw the marks of. */
export const linesOf = perRing((R) => {
  const slide = slideOf(R);
  const across = [0, 1].map((q) => {
    const D = new Float64Array(R.n);
    for (let i = 0; i < R.n; i += 1) {
      const most = R.half[i] - 1.15;
      const d = R.lineD[i] - (slide[i] / MOST) * DOOR * (q ? 1 : -0.4);
      D[i] = d > most ? most : (d < -most ? -most : d);
    }
    return D;
  });
  return { slide, across };
});

/* ./movers.js's answer for a drift place: `pairs` of them, spread round it,
 * the first coming at `from` when the map opens. */
export const slidersOf = perRing((R) => {
  const { slide, across } = linesOf();
  const { pairs = 3, from = R.startS } = circuit().slide || {};
  const roads = [];
  for (const q of [0, 1]) {
    const points = [];
    for (let i = 0; i < R.n; i += 1) {
      const d = across[q][i];
      points.push({ x: R.x[i] - R.hz[i] * d, y: roadHeight(R, i, (i + 1) % R.n, 0, d), z: R.z[i] + R.hx[i] * d });
    }
    let length = 0;
    for (let i = 0; i < points.length; i += 1) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      length += Math.sqrt((b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y) + (b.z - a.z) * (b.z - a.z));
    }
    roads.push({
      index: q, points, closed: true, element: `${R.id}-line-${q}`, lane: 0, reverse: false, length, modulePoints: points.length, line: null, slide, gone: R.gone || null, after: q ? { road: 0, gap: GAP, more: MORE } : null,
    });
  }
  const vehicles = [];
  const riders = [];
  const lap = R.gone ? R.end : R.length;
  for (let g = 0; g < pairs; g += 1) {
    for (const q of [0, 1]) {
      const k = g * 2 + q;
      const who = PAIRS[k % PAIRS.length];
      const kit = kitOf(who.car, who.paint);
      const at = (from + (g * lap) / pairs) / R.length;
      const element = `${R.id}-car-${k}`;
      vehicles.push({
        slot: k, road: q, offset: (at - Math.floor(at)) * roads[0].length, topSpeed: TOP, lateral: LATERAL, drift: 1, ...PAIR_CAR, clearance: 0, kind: 'train', style: kitCar(kit)[0], variant: 1 + kitCar(kit)[1], seed: k + 1, element, name: who.name,
      });
      riders.push({
        slot: k, group: g, number: k + 1, name: who.name, car: kitCar(kit)[0], livery: kitCar(kit)[1], kit, element,
      });
    }
  }
  const hints = riders.map(() => ({ s: 0, d: 0, i: 0, j: 0, t: 0, at: -1, x: Infinity, z: Infinity }));
  /* the road under one: how high, and how it falls along and across */
  function under(slot, x, z, out) {
    const h = hints[slot];
    /* one that has jumped (put away while somebody drove, then back) is looked
     * for afresh: from where it was, a pass finds its other leg, and the car
     * hangs in the air over this one */
    const far = Math.abs(x - h.x) + Math.abs(z - h.z) > 30;
    h.x = x;
    h.z = z;
    if ((far || !nearest(x, z, h.at, h)) && !nearest(x, z, -1, h)) {
      out.y = 0;
      out.nx = 0;
      out.ny = 1;
      out.nz = 0;
      return out;
    }
    out.y = roadHeight(R, h.i, h.j, h.t, h.d);
    const g = (R.y[h.j] - R.y[h.i]) / R.step;
    const b = R.bank[h.i];
    const nx = -g * R.hx[h.i] - b * R.hz[h.i];
    const nz = -g * R.hz[h.i] + b * R.hx[h.i];
    const l = 1 / Math.sqrt(1 + nx * nx + nz * nz);
    out.nx = nx * l;
    out.ny = l;
    out.nz = nz * l;
    return out;
  }
  return {
    traffic: {
      roads, vehicles, problems: [], drawn: [], field: null,
    },
    riders,
    under,
    R,
    groups: Array.from({ length: pairs }, (_, g) => ({ name: ['The first pair', 'The second pair', 'The third pair', 'The fourth pair'][g], size: 2 })),
  };
});

/*
 * THE CARS THEMSELVES: ./cars.js's answer, of drift cars. `guests()` is who is
 * driving here from the room, once somebody is (attach.js driftersOf).
 */
export function buildSliders({
  movers, low, tier, light, veil, guests,
}) {
  const group = new THREE.Group();
  group.name = 'cars';
  const bikes = movers.riders.map((r, k) => {
    const car = new DrawnCar(...kitCar(r.kit), { size: low ? 512 : 1024, light: { ...light, cheap: low } });
    car.root.name = `car:${k}`;
    car.shell.castShadow = !low;
    car.visible = false;
    /* (their shade is drawn with their marks) */
    car.shade.visible = false;
    group.add(car.root);
    return {
      k, slot: r.slot, name: r.name, car, drawn: car, body: car.body, mesh: car.root, on: false, guest: -1, x: 0, y: 0, z: 0, hx: 1, hz: 0, v: 0, accel: 0, lift: 0, at: 0, gear: 3, far: false, pose: car.pose, road: { y: 0, nx: 0, ny: 1, nz: 0 },
    };
  });
  const fx = new CarFx({
    ...smokeIn(light.night), most: low ? 170 : 320, skids: true, ribs: low ? 1500 : 3000, rib: 0.72, shades: bikes.length,
  });
  fx.roads = tyreGround;
  if (veil) {
    veil(fx);
  }
  group.add(fx.group);

  let held = false;
  let out = false;
  const hide = (b) => {
    b.on = false;
    b.car.visible = false;
  };
  let last = 0;
  function place(prev, curr, alpha, now) {
    if (held) {
      return;
    }
    const a = alpha > 0 ? (alpha < 1 ? alpha : 1) : 0;
    const c = 1 - a;
    const dt = now > last && now - last < 200 ? (now - last) / 1000 : 0;
    if (now < last) {
      fx.clear();
    }
    last = now;
    fx.frame(now);
    for (const b of bikes) {
      const q = curr[b.slot];
      if (out || !q || !q.on) {
        hide(b);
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
      const slip = 2 * Math.atan((p0.slip || 0) * c + (q.slip || 0) * a);
      const bend = q.curvature || 0;
      if (dt > 0) {
        b.accel += (Math.max(-12, Math.min(8, (v - b.v) / dt)) - b.accel) * Math.min(1, dt * 6);
      }
      const under = b.road;
      movers.under(b.slot, x, z, under);
      b.x = x;
      b.y = under.y;
      b.z = z;
      b.hx = hx;
      b.hz = hz;
      b.v = v;
      /* the road's own tilt, seen from the way it looks, and on that the
       * squat of a car under power and its lean out of the bend */
      const up = -(under.nx * hx + under.nz * hz) / under.ny;
      const over = -(under.nz * hx - under.nx * hz) / under.ny;
      const amount = Math.abs(slip);
      const squat = b.accel * 0.0022 + amount * 0.018;
      b.lift += (squat - b.lift) * Math.min(1, dt * 7);
      const lean = Math.max(-9, Math.min(9, bend * v * v)) * 0.0064;
      const B = b.body;
      p[P.x] = x;
      p[P.y] = under.y;
      p[P.z] = z;
      p[P.hx] = hx;
      p[P.hz] = hz;
      p[P.pitch] = up + b.lift;
      p[P.roll] = -over + lean;
      p[P.steer] = Math.max(-0.95, Math.min(0.95, slip - Math.atan(2.6 * bend)));
      const far = p0.distance * c + q.distance * a;
      const loose = Math.min(1, Math.max(0, (amount - 0.14) / 0.42));
      for (let i = 0; i < 4; i += 1) {
        const front = i < 2;
        p[P.comp + i] = -b.lift * (front ? B.axleF : B.axleR) + lean * (i % 2 ? 0.78 : -0.78);
        p[P.spin + i] = ((far / B.wheel.r) * (front ? 1 : 1.55)) % (100 * TAU);
      }
      p[P.brake] = b.accel < -3 && amount < 0.3 ? 0.6 : 0;
      p[P.throttle] = loose > 0.1 ? 0.85 : (b.accel > 0 ? 1 : 0.2);
      /* its back wheels go faster than the road by as much as they smoke, and
       * the engine with them: it howls through a slide and drops as it lets go */
      const g = b.gear;
      b.gear = v > CHANGE[g] + 1.2 && g < 4 ? g + 1 : (v < CHANGE[g - 1] - 1.2 && g > 2 ? g - 1 : g);
      p[P.gear] = b.gear;
      p[P.revs] = Math.max(0.42, Math.min(0.99, (v * (1 + 0.45 * loose)) / REACH[b.gear]));
      p[P.slip] = slip;
      b.show = showOf(b.v, slip);
      p[P.speed] = v;
      const much = v > 4 ? loose : 0;
      p[P.smokeL] = much;
      p[P.smokeR] = much;
      p[P.smokeF] = 0;
      p[P.flame] = 0;
      /* the way it goes is clockwise by the slip of the way it looks */
      const cs = Math.cos(slip);
      const sn = Math.sin(slip);
      p[P.vx] = (hx * cs - hz * sn) * v;
      p[P.vz] = (hz * cs + hx * sn) * v;
      b.on = true;
      /* one that is not to be seen (frame() below) is not posed, and is put
       * right in the frame it comes back in */
      b.car.visible = true;
      if (!b.far) {
        b.car.put(p, 1);
      }
      /* (none of them is the driver's own, which is 0) */
      fx.from(b.k + 1, p, B, dt);
    }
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
      const ea = Math.max(0, (along < 0 ? -along : along) - 2.2);
      const ec = Math.max(0, (across < 0 ? -across : across) - 0.92);
      const ey = py < b.y ? b.y - py : Math.max(0, py - (b.y + 1.28));
      best = Math.min(best, Math.sqrt(ea * ea + ec * ec + ey * ey));
    }
    return best;
  }

  /* what the judge of a film is shown: these, whoever drives here, and
   * their friends */
  const scratch = [];
  const blank = () => ({
    on: false, x: 0, y: 0, z: 0, hx: 1, hz: 0, tx: 1, tz: 0, vx: 0, vy: 0, vz: 0, speed: 0, distance: 0, yawRate: 0, curvature: 0, slip: 0,
  });
  const copy = (q, p) => {
    q.on = true;
    for (const w of ['x', 'y', 'z', 'hx', 'hz', 'vx', 'vz']) {
      q[w] = p[w] || 0;
    }
    q.vy = p.vy || 0;
    q.speed = Math.sqrt(q.vx * q.vx + q.vz * q.vz);
    q.tx = q.speed > 1 ? q.vx / q.speed : q.hx;
    q.tz = q.speed > 1 ? q.vz / q.speed : q.hz;
    q.slip = p.slip || 0;
  };
  function posed(poses, self, SELF) {
    const G = guests();
    const n = Math.max(poses.length, SELF + 1 + G.length);
    for (let m = 0; m < n; m += 1) {
      const q = scratch[m] || (scratch[m] = blank());
      const p = poses[m];
      q.on = false;
      if (m < bikes.length && p && p.on && !out) {
        copy(q, p);
        q.distance = p.distance;
        q.curvature = p.curvature;
        q.yawRate = p.yawRate;
        q.y = bikes[m].y;
      } else if (m === SELF && self.on) {
        copy(q, self);
      } else if (m > SELF && G[m - SELF - 1] && G[m - SELF - 1].on) {
        copy(q, G[m - SELF - 1]);
      }
    }
    return scratch;
  }

  /* A FILM OF THEM, the drift game's own (attach.js), and what `race` is to
   * ../../game/drift/circuit.js: these out of the way of somebody driving. */
  const film = new CarFilm({
    drawn: bikes,
    fx,
    hold(on) {
      held = on;
      for (const b of bikes) {
        hide(b);
      }
    },
  }, {
    get list() {
      return guests();
    },
    hold(on) {
      for (const g of guests()) {
        g.car.visible = !on && g.on;
      }
    },
  });
  film.race = (on) => {
    out = on;
    if (on) {
      for (const b of bikes) {
        hide(b);
      }
      fx.clear();
    }
  };

  const FAR = low ? 260 : 460;
  /* m to where a car's shade and its marks are gone */
  const NEAR = 130;
  const UP = { y: 0, nx: 0, ny: 1, nz: 0 };
  let show = 0;
  /* m behind the lens: past the length of a car's shadow at sundown */
  const BEHIND = 25;
  return {
    group,
    bikes,
    film,
    entries: bikes,
    guests: [],
    fx,
    place,
    emit() {},
    clear: () => fx.clear(),
    gapAt,
    posed,
    guestPut: () => -1,
    guestSweep() {},
    rideOf: () => null,
    race: film.race,
    /* what goes by, for ../../car/passing.js */
    voiceOf(k) {
      const s = DRIFT_CARS[movers.riders[Math.max(0, k) % movers.riders.length].car];
      return { voice: s.voice, redline: s.redline };
    },
    /* `ahead` is the way the lens looks. One that is well behind it, or
     * past where any is drawn, is not drawn and not posed. */
    frame(eye, reach, ahead) {
      let near = 0;
      for (const b of bikes) {
        if (!b.on) {
          fx.shade(b.k, 0, 0, 1, 0, UP, 0);
          continue;
        }
        const dx = b.x - eye.x;
        const dz = b.z - eye.z;
        const d2 = dx * dx + dz * dz;
        const front = dx * ahead.x + (b.y - eye.y) * ahead.y + dz * ahead.z;
        const far = d2 >= FAR * FAR || front < -BEHIND;
        if (b.far && !far) {
          b.car.put(b.pose, 1);
        }
        b.far = far;
        b.car.root.visible = !far;
        b.car.wheels.visible = d2 < 170 * 170;
        const k = far ? 0 : Math.min(1, Math.max(0, (NEAR - Math.sqrt(d2)) / 20));
        fx.shade(b.k, b.x, b.z, b.hx, b.hz, b.road, k);
        near = Math.max(near, k);
        b.car.shell.castShadow = !low && d2 < (tier === 'high' ? 80 * 80 : 50 * 50);
      }
      /* their fresh marks come with the nearest of them, and go with it a
       * moment later: what they left on other laps is the road's own
       * (./rubber.js), and is always there */
      show = near > show ? near : Math.max(near, show - 0.04);
      fx.shaded(show);
    },
    wear(L) {
      L.wear(group, 0.25, 0, 0);
    },
    relight(T) {
      for (const b of bikes) {
        const u = b.car.material.userData.car;
        u.uNight.value = T.night * (T.coat ? 2.2 : 1);
        u.uCarSky.value.set(T.coat || (T.night > 0.5 ? T.fog.color : T.sky.mid));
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
      for (const b of bikes) {
        b.car.dispose();
      }
      fx.dispose();
      group.clear();
    },
  };
}
