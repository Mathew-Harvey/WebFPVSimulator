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
import { P } from '../../car/drawncar.js';

const EARTH = { grass: new THREE.Color(0xb4a67a), gravel: new THREE.Color(0xd9bf94) };
const FAR = 150;

/* A race tyre is always working a little and it does not smoke for that:
 * what shows is one let go of, or locked. `w` a wheel of ../../car/
 * carmodel.js, whose slide is 1 where the tyre holds the most. */
export function smoking(w) {
  if (w.load < 400 || w.speed < 4 || w.kind === 'grass' || w.kind === 'gravel') {
    return 0;
  }
  return Math.max(0, Math.min(1, (w.slide - 1.9) / 4)) * Math.min(1, w.load / 3000);
}

const TINT = new THREE.Color();

export class TrackFx {
  constructor(scene, quality) {
    this.fx = new CarFx({
      light: 0xfff6e6, shade: 0xa9a2c8, ink: 0x3a3450, most: quality === 'low' ? 160 : (quality === 'medium' ? 280 : 420),
    });
    this.root = this.fx.group;
    if (scene) {
      scene.add(this.root);
    }
    this.dust = new Map();
    this.eye = null;
    this.clock = 1;
  }

  /* Smoke is lit by what everything else is: `k` of a day's light, in `c`. */
  lit(k, c) {
    const u = this.fx.material.uniforms;
    u.uFill.value.set(0xfff6e6).lerp(TINT.set(c), 1 - k).multiplyScalar(k);
    u.uShade.value.set(0xa9a2c8).multiplyScalar(k);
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
        const W = c && c.model && c.model.wheels;
        let off = 0;
        let kind = 'grass';
        if (W) {
          for (let i = 0; i < 4; i += 1) {
            if (W[i].kind === 'grass' || W[i].kind === 'gravel') {
              off += 1;
              kind = W[i].kind;
            }
          }
        }
        if (!off) {
          this.fx.from(b.k, p, b.car.body, dt);
        }
        if (off && p[P.speed] > 5) {
          let t = (this.dust.get(b.k) || 0) - dt;
          for (let i = 0; t <= 0 && i < 4; i += 1) {
            const side = Math.sin(this.clock * 370 + i * 2.1) * 0.8;
            const x = p[0] + p[3] * b.car.body.axleR - p[4] * side;
            const z = p[2] + p[4] * b.car.body.axleR + p[3] * side;
            this.fx.smoke(x, p[1] + 0.1, z, p[P.vx] * 0.7, p[P.vz] * 0.7, kind === 'gravel' ? 0.8 : 0.2, EARTH[kind]);
            t += kind === 'gravel' ? 0.04 : 0.1;
          }
          this.dust.set(b.k, Math.max(t, 0));
        }
      }
    }
    this.fx.frame(this.clock * 1000);
  }

  hit(e, b) {
    if (!b || !b.on) {
      return;
    }
    const n = Math.round(2 + Math.min(14, e.hard * 2));
    const p = b.pose;
    const side = Math.sin(e.t * 91) > 0 ? 1 : -1;
    this.fx.sparks(p[0] - p[4] * side * 0.95, p[1] + 0.35, p[2] + p[3] * side * 0.95, p[P.vx], p[P.vz], n);
  }

  clear() {
    this.fx.clear();
  }

  dispose() {
    this.root.removeFromParent();
    this.fx.dispose();
  }
}
