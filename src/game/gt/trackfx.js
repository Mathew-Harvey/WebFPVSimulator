/*
 * What the cars of a race throw up: the shared smoke, skids and sparks of
 * ../../car/fx.js, and on top of a tyre's own smoke, what a wheel off the
 * road digs out of it: gravel out of the traps and grass off the verge.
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
import { CarFx } from '../../car/fx.js';
import { tyreGround } from '../../maps/gtring/ground.js';
import { P, isOver } from '../../car/drawncar.js';
import { Loose } from '../../car/loose.js';
import { nearest, ring } from '../../maps/gtring/course.js';
import { landOf } from '../../maps/gtring/paint.js';

/* What hangs behind it: dust, and where it has rained the water out of it. */
const EARTH = { grass: new THREE.Color(0xb4a67a), gravel: new THREE.Color(0xe6cda0) };
const SPRAY = { road: new THREE.Color(0xb4c6d2), grass: new THREE.Color(0xb9c4c0), gravel: new THREE.Color(0xc9c4b6) };
const FAR = 150;
const isEarth = (w) => w.kind === 'grass' || w.kind === 'gravel';

/* A race tyre is always working a little and it does not smoke for that:
 * what shows is one let go of, or locked. `w` a wheel of ../../car/
 * carmodel.js, whose slide is 1 where the tyre holds the most. */
export function smoking(w) {
  if (w.load < 400 || w.speed < 4 || isEarth(w)) {
    return 0;
  }
  return Math.max(0, Math.min(1, (w.slide - 1.9) / 4)) * Math.min(1, w.load / 3000);
}

const TINT = new THREE.Color();
const AT = { s: 0, d: 0, i: 0, j: 0, t: 0, at: 0 };

export class TrackFx {
  constructor(scene, quality) {
    this.fx = new CarFx({
      light: 0xfff6e6, shade: 0xa9a2c8, ink: 0x3a3450, most: quality === 'low' ? 160 : (quality === 'medium' ? 280 : 420),
    });
    /* tyre lines and ruts on the road itself: on the plane of the car, one in
     * five of them at Mount Banksia had an edge under it */
    this.fx.roads = tyreGround;
    this.root = this.fx.group;
    /* bits a second off each back wheel, and which of the cars is one's own,
     * whose cloud is kept off it (../../car/fx.js) */
    this.bits = quality === 'low' ? 12 : 26;
    this.thin = quality === 'low' ? 1.8 : 1;
    this.own = -1;
    if (scene) {
      scene.add(this.root);
    }
    /* what comes off a car in a crash: none of it on Low, a piece at a time
     * on Medium */
    this.loose = new Loose(scene, { low: 0, medium: 2 }[quality] ?? 8);
    /* The bits that are thrown: turf and the earth under it, stones with the
     * light on them. They are the ground's own colours, or a car off the road
     * in gold grass throws dark green leaves about. */
    this.bitsOf = { grass: [new THREE.Color(), new THREE.Color()], gravel: [new THREE.Color(), new THREE.Color()] };
    this.dust = new Map();
    this.mist = new Map();
    this.drops = new THREE.Color();
    this.seen = { low: 0, medium: 40 }[quality] ?? 70;
    this.out = new Map();
    this.eye = null;
    this.turn = 0;
    this.stood = [0, 1, 2, 3].map(() => ({ kind: 'tarmac' }));
    this.clock = 1;
    this.dye(1);
  }

  /* What a wheel throws, off the ground it is on, in `k` of a day's light. */
  dye(k) {
    const { worn, sand, wet } = landOf();
    this.cloud = wet ? SPRAY : EARTH;
    /* how far off a car's spray is still drawn, m */
    this.wet = wet && this.seen;
    /* (and in lamplight, which is yellow, it was dust) */
    this.drops.copy(SPRAY.road).lerp(TINT.set(0x6f98e0), 1 - k);
    const { grass, gravel } = this.bitsOf;
    grass[0].set(worn).multiplyScalar(0.62 * k);
    grass[1].set(0x6b5640).multiplyScalar(k);
    gravel[0].set(sand).multiplyScalar(1.15 * k);
    gravel[1].set(sand).multiplyScalar(0.48 * k);
  }

  /* Smoke is lit by what everything else is: `k` of a day's light, in `c`. */
  lit(k, c) {
    const u = this.fx.material.uniforms;
    u.uFill.value.set(0xfff6e6).lerp(TINT.set(c), 1 - k).multiplyScalar(k);
    u.uShade.value.set(0xa9a2c8).multiplyScalar(k);
    this.dye(k);
  }

  /* bikes: the drawn cars; byK: the race's own cars by their number, whose
   * wheels know what they are on; null for a film, where it is read off how
   * far they are from the road. */
  frame(bikes, byK, dt) {
    /* its own clock, so a pause holds a cloud where it hangs */
    this.clock += dt;
    if (bikes && dt > 0) {
      for (const b of bikes) {
        if (!b.on || (this.eye && (b.x - this.eye[0]) ** 2 + (b.z - this.eye[2]) ** 2 > FAR * FAR)) {
          continue;
        }
        const p = b.pose;
        const c = byK && byK.get(b.k);
        const W = c ? c.model && c.model.wheels : (byK ? null : this.feet(p, b.car.body));
        const slot = b.k === this.own ? 0 : b.k + 1;
        let off = 0;
        let kind = 'grass';
        if (W) {
          for (let i = 0; i < 4; i += 1) {
            if (isEarth(W[i])) {
              off += 1;
              kind = W[i].kind;
            }
          }
        }
        if (isOver(p)) {
          /* no tyre of it is doing anything */
          for (let i = 0; i < 4; i += 1) {
            this.fx.lift(slot * 8 + i);
          }
        } else if (!off) {
          this.fx.from(slot, p, b.car.body, dt);
          this.locked(slot, p, b.car.body, dt);
          if (this.wet && (slot || !byK)) {
            this.spray(slot, b, p, dt);
          }
        } else {
          this.dig(slot, p, b.car.body, W, kind, dt);
        }
      }
    }
    this.fx.frame(this.clock * 1000);
    this.loose.frame(dt);
  }

  /* WHERE IT HAS RAINED a car at speed is a cloud with two lamps in it: what
   * its back tyres lift off the road hangs low behind it for the most of a
   * second. Only near ones, and none of it on Low. The driver's own is only in
   * the film: it is behind them, or from the chase camera a row of balls
   * coming at the lens. */
  spray(slot, b, p, dt) {
    const v = p[P.speed];
    if (v < 14 || (this.eye && (b.x - this.eye[0]) ** 2 + (b.z - this.eye[2]) ** 2 > this.wet * this.wet)) {
      return;
    }
    const { body } = b.car;
    const much = Math.min(1, (v - 14) / 40);
    let t = (this.mist.get(slot) || 0) - dt;
    for (let i = 0; t <= 0 && i < 3; i += 1) {
      this.turn = (this.turn + 1) % 6;
      const a = Math.sin(this.clock * 577 + i * 3.7 + slot);
      const c = Math.sin(this.clock * 811 + i * 1.9 + slot * 5);
      /* anywhere across the back of it, most of it by the tyres, and wide and
       * low: in two rows, each as tall as it was wide, it was cotton balls */
      const side = (this.turn % 2 ? 1 : -1) * body.track[1] * (1.12 - 0.75 * c * c);
      const back = body.axleR - 0.45 + 0.5 * a;
      const k = 0.36 + 0.12 * a;
      this.fx.add(p[P.x] + p[P.hx] * back - p[P.hz] * side + p[P.vx] * t, p[P.y] + 0.02, p[P.z] + p[P.hz] * back + p[P.hx] * side + p[P.vz] * t,
        p[P.vx] * k, 0.09 + 0.05 * Math.abs(a), p[P.vz] * k, 0.36 + 0.3 * much, 0.15 + 0.08 * much, 2.5 + 1.1 * much * Math.abs(a), a * 3, -1, this.drops.r, this.drops.g, this.drops.b);
      t += (this.wet > 50 ? 1.2 : 2) / v;
    }
    this.mist.set(slot, Math.max(t, 0));
  }

  /* A front wheel stood on till it stops smokes too, and it is how a mistake
   * at the end of a straight is seen from three cars back. A puff from either
   * side in turn, small ones, and never under the lens of who did it: from
   * their own seat it was two clouds in front of the bend they had just made
   * harder. */
  locked(slot, p, body, dt) {
    const much = p[P.smokeF];
    if (!slot || much < 0.4 || p[P.speed] < 9) {
      return;
    }
    let t = (this.dust.get(-slot) || 0) - dt;
    if (t <= 0) {
      this.turn += 1;
      const side = (this.turn % 2 ? 1 : -1) * body.track[0];
      const y = p[P.y] + p[P.pitch] * body.axleF - p[P.roll] * side + p[P.comp];
      this.fx.smoke(p[P.x] + p[P.hx] * body.axleF - p[P.hz] * side, y + 0.05, p[P.z] + p[P.hz] * body.axleF + p[P.hx] * side, p[P.vx], p[P.vz], 0.36 * much, null, true);
      t = 0.05;
    }
    this.dust.set(-slot, t);
  }

  toss(car, name, h) {
    this.loose.toss(car, name, h, this.floor);
  }

  /* What a car's wheels are on in a film, which keeps where it was and not
   * that: worked out from how far each is from the middle of the road. */
  feet(p, body) {
    const R = ring();
    const F = this.stood;
    for (let i = 0; i < 4; i += 1) {
      const a = i < 2 ? body.axleF : body.axleR;
      const s = (i % 2 ? 1 : -1) * body.track[i < 2 ? 0 : 1];
      const x = p[0] + p[3] * a - p[4] * s;
      const z = p[2] + p[4] * a + p[3] * s;
      F[i].kind = 'tarmac';
      if (nearest(x, z, -1, AT)) {
        const side = AT.d > 0 ? 1 : 0;
        const out = Math.abs(AT.d) - R.half[AT.at];
        const trap = R.trap[side][AT.at];
        const firm = Math.max(R.kerb[side][AT.at], R.pave ? R.pave[side][AT.at] : 0) + 0.3;
        F[i].kind = out < firm ? 'tarmac' : (trap > 0 && out > trap ? 'gravel' : 'grass');
      }
    }
    return F;
  }

  /* Off the road: a rut from each back wheel that is in it, what it throws
   * up behind it, and a cloud that is thick where the stones are. */
  dig(slot, p, body, W, kind, dt) {
    const v = p[P.speed];
    const hx = p[P.hx];
    const hz = p[P.hz];
    const x0 = p[P.x] + hx * body.axleR;
    const z0 = p[P.z] + hz * body.axleR;
    const T = body.track[1];
    const stones = kind === 'gravel';
    const wide = body.wheel.width;
    let t = (this.dust.get(slot) || 0) - dt;
    /* How long it has been off this time. A wheel dropped over the edge of
     * the kerb and brought back throws turf up and leaves a rut: the cloud is
     * for one that stays out there, or three puffs come out of it on their
     * own and lie on the road like boulders. */
    const o = this.out.get(slot) || this.out.set(slot, { at: 0, long: 0 }).get(slot);
    o.long = this.clock - o.at < 0.12 ? o.long + dt : 0;
    o.at = this.clock;
    let puffs = 0;
    for (let k = 0; k < 2; k += 1) {
      const w = W[2 + k];
      const key = slot * 8 + k;
      const side = (k ? 1 : -1) * T;
      const in1 = isEarth(w);
      const x = x0 - hz * side;
      const z = z0 + hx * side;
      const y = p[P.y] + p[P.pitch] * body.axleR - p[P.roll] * side + p[P.comp + 2 + k];
      if (!in1 || v < 1) {
        this.fx.lift(key);
        continue;
      }
      this.fx.mark(key, x, y + 0.03, z, -hz, hx, wide * 1.2, w.kind === 'gravel' ? 0.55 : 0.36);
      if (v < 4) {
        continue;
      }
      /* thrown up and back, higher the faster, and more under power */
      const much = Math.min(1, v / 28) * (0.55 + 0.45 * p[P.throttle]);
      const n = this.bits * much * dt + Math.abs(Math.sin(this.clock * 913 + k * 2.3));
      const C = this.bitsOf[kind];
      for (let i = 1; i <= n; i += 1) {
        const a = Math.sin(this.clock * 577 + i * 3.7 + k);
        const b = Math.sin(this.clock * 811 + i * 1.9 + k * 5);
        const c = C[a > 0 ? 0 : 1];
        this.fx.add(x - hx * 0.3 + a * 0.12, y + 0.1, z - hz * 0.3 + b * 0.12, p[P.vx] * 0.42 - hz * a * 1.8, 2.2 + 3.6 * much * Math.abs(b), p[P.vz] * 0.42 + hx * a * 1.8,
          0.42 + 0.3 * Math.abs(a), 0.022 + 0.018 * Math.abs(b), 0, 0, 1, c.r, c.g, c.b);
      }
      puffs += 1;
    }
    if (v < 4 || !puffs || o.long < (stones ? 0.08 : 0.3)) {
      this.dust.set(slot, Math.max(t, 0));
      return;
    }
    for (let i = this.turn; t <= 0 && i < this.turn + 5; i += 1) {
      /* off the wheels that are in it: two on the road raise nothing */
      const q = !isEarth(W[2 + (i % 2)]) ? (i + 1) % 2 : i % 2;
      const side = (q ? 1 : -1) * (T + 0.1);
      const back = Math.min(dt, -t);
      this.fx.smoke(x0 - hz * side - p[P.vx] * back - hx * 0.4, p[P.y] + 0.02, z0 + hx * side - p[P.vz] * back - hz * 0.4,
        p[P.vx] * 0.55, p[P.vz] * 0.55, stones ? (i % 3 ? 0.2 : 0.5 + 0.35 * Math.min(1, v / 30)) : 0.14, this.cloud[kind], slot > 0);
      /* close enough to stand in one another: further apart it is a row of
       * balls, and not a cloud */
      t += (stones ? 0.5 : (slot || this.thin > 1 ? 0.42 : 0.22)) / Math.max(10, v) * this.thin;
    }
    this.turn = (this.turn + 1) % 6;
    this.dust.set(slot, Math.max(t, 0));
  }

  hit(e, b) {
    if (!b || !b.on) {
      return;
    }
    const n = Math.round(2 + Math.min(14, e.hard * 2));
    const p = b.pose;
    const side = Math.sin(e.t * 91) > 0 ? 1 : -1;
    const there = e.x !== undefined;
    this.fx.sparks(there ? e.x : p[0] - p[4] * side * 0.95, there && e.y ? e.y : p[1] + 0.35, there ? e.z : p[2] + p[3] * side * 0.95, p[P.vx], p[P.vz], n);
  }

  clear() {
    this.fx.clear();
    this.loose.clear();
  }

  dispose() {
    this.root.removeFromParent();
    this.fx.dispose();
    this.loose.dispose();
  }
}
