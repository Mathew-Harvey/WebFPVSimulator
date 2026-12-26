/*
 * WebFPVSimulator: what comes off a car in a crash, on its way to the grass.
 *
 * A wing, a splitter or a mirror that ./dents.js let go of. It is the very
 * triangles the car was drawn with, a range of the same shape in the same
 * paint, so there is nothing to make, nothing to send and no shader that has
 * not been seen. It is thrown the way the car was going, turns over, bounces,
 * lies where it stops for a while and is gone. FOR LOOKS ONLY: it is driven
 * through, and no car, lens or judge knows it is there. The one thing it does
 * not go through is the car it came off, which is slower than it at once: a
 * wing goes over the roof and a mirror along the door.
 *
 *   const l = new Loose(scene, 6)      the most there can be; 0 is none ever
 *   l.toss(car, 'wing', hit, floor)    off a DrawnCar, where it is now
 *   l.frame(dt)                        s; a pause is 0. Nothing at all to do
 *                                      while there is none
 *   l.clear() l.dispose()
 *
 * `floor(x, z, y)` is how high the ground is there, y being where it was.
 * `l.walls` is whoever knows where the walls are, as ./carcontact.js has it,
 * walls(x, z, out) with out.d how far this side of one it is and out.nx, nz
 * the way off it; null and there are none. `l.eye` is where the picture is
 * taken from, [x, y, z], or null: what is as near to that as it is long is not
 * drawn, since from the seat of a car it is a black sheet over everything.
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
import { P, isOver } from './drawncar.js';

/* s it lies there, and how long it takes to go */
const LIES = 14;
const GOES = 0.35;
const G = 9.81;
/* how high a wall is, m: what is thrown higher goes over it */
const WALL = 1.2;
/* The car it came off, m: half as wide as it is, how high its bonnet and its
 * roof are, and how far behind the nose the glass begins. For this long, s. */
const HALF = 0.95;
const BONNET = 0.85;
const ROOF = 1.28;
const GLASS = 1.5;
const CLEARS = 2;
/* and how much nearer than its own length a thing may be to the eye, m */
const NEAR = 0.4;

const M = new THREE.Matrix4();
const V = new THREE.Vector3();
const S = new THREE.Vector3();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();

export class Loose {
  constructor(scene, most) {
    this.most = most;
    this.group = new THREE.Group();
    this.group.name = 'loose';
    this.bits = [];
    this.n = 0;
    this.walls = null;
    this.eye = null;
    this.at = { d: 0, nx: 0, nz: 0 };
    if (scene && most > 0) {
      scene.add(this.group);
    }
  }

  toss(car, name, hit, floor = null) {
    const part = this.most > 0 ? car.partOf(name) : null;
    if (!part) {
      return;
    }
    if (this.bits.length >= this.most) {
      this.drop(0);
    }
    this.n += 1;
    const r = (k) => {
      const s = Math.sin(this.n * 127.1 + k * 311.7) * 43758.5453;
      return s - Math.floor(s);
    };
    car.lean.updateWorldMatrix(true, false);
    M.copy(car.lean.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(part.at[0], part.at[1], part.at[2]));
    const mesh = new THREE.Mesh(part.geometry, car.material);
    mesh.name = `loose:${name}`;
    mesh.receiveShadow = true;
    const hold = new THREE.Group();
    M.decompose(hold.position, hold.quaternion, S);
    mesh.position.set(-part.at[0], -part.at[1], -part.at[2]);
    hold.add(mesh);
    this.group.add(hold);
    const p = car.pose;
    /* It goes on as that place on the car was going before the hit: `hit` has
     * the car's own speed then, vx and vz, and how fast it was coming round,
     * w. The car is what slowed down. */
    const [x, y, z] = part.at;
    const { w } = hit;
    const vx = hit.vx - w * (p[P.hz] * x + p[P.hx] * z);
    const vz = hit.vz + w * (p[P.hx] * x - p[P.hz] * z);
    /* what broke was the end of it the push was at, so the rest of it comes
     * round after, up over that; the higher it stood over the push the more */
    const free = Math.max(0, hit.hard - 1);
    const over = Math.min(1, Math.max(0.2, y - 0.3));
    const turn = (free * over) / Math.max(0.25, part.reach);
    this.bits.push({
      hold,
      car,
      reach: part.reach,
      thin: part.thin,
      floor,
      y0: p[P.y],
      vx,
      vy: free * (0.12 + 0.16 * over) + 0.6 * r(3),
      vz,
      wx: (hit.nz || 0) * turn * 1.4 + (r(4) - 0.5) * 1.5,
      wy: -w + (hit.nz || 0) * free * 0.4 + (r(5) - 0.5) * 2,
      wz: -(hit.nx || 0) * turn * 1.4 + (r(6) - 0.5) * 1.5,
      /* a wing is a sheet of carbon in the wind, a mirror is a stone */
      drag: part.reach > 0.4 ? 0.035 : 0.01,
      t: 0,
      still: false,
    });
  }

  /* Out of the car it came off, by the nearer of its top and its side. */
  off(b) {
    const { pose: p, body } = b.car;
    if (isOver(p)) {
      return;
    }
    const at = b.hold.position;
    const dx = at.x - p[P.x];
    const dz = at.z - p[P.z];
    const x = dx * p[P.hx] + dz * p[P.hz];
    const z = dz * p[P.hx] - dx * p[P.hz];
    const top = p[P.y] + (x > body.nose - GLASS ? BONNET : ROOF) - at.y;
    const side = HALF - Math.abs(z);
    if (x > body.nose || x < body.tail || side <= 0 || top <= 0) {
      return;
    }
    if (top < side) {
      at.y += top;
      b.vy = Math.max(b.vy, 0.5);
    } else {
      const s = z < 0 ? -side : side;
      at.x -= p[P.hz] * s;
      at.z += p[P.hx] * s;
    }
  }

  frame(dt) {
    if (!this.bits.length) {
      return;
    }
    this.fly(dt);
    const { eye } = this;
    for (const { hold, reach } of this.bits) {
      const at = hold.position;
      hold.visible = !eye || Math.hypot(at.x - eye[0], at.y - eye[1], at.z - eye[2]) > reach + NEAR;
    }
  }

  fly(dt) {
    if (!(dt > 0)) {
      return;
    }
    for (let i = this.bits.length - 1; i >= 0; i -= 1) {
      const b = this.bits[i];
      b.t += dt;
      if (b.t > LIES) {
        this.drop(i);
        continue;
      }
      if (b.t > LIES - GOES) {
        b.hold.scale.setScalar(Math.max(0.01, (LIES - b.t) / GOES));
      }
      if (b.still) {
        continue;
      }
      const at = b.hold.position;
      const thick = Math.exp(-b.drag * Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz) * dt);
      b.vx *= thick;
      b.vz *= thick;
      b.vy = (b.vy - G * dt) * thick;
      at.x += b.vx * dt;
      at.y += b.vy * dt;
      at.z += b.vz * dt;
      E.set(b.wx * dt, b.wy * dt, b.wz * dt);
      b.hold.quaternion.multiply(Q.setFromEuler(E));
      const w = this.at;
      if (this.walls && at.y < b.y0 + WALL && this.walls(at.x, at.z, w) && w.d < 0 && w.d > -4) {
        /* off the wall, most of it left there */
        const into = b.vx * w.nx + b.vz * w.nz;
        at.x -= w.nx * w.d;
        at.z -= w.nz * w.d;
        if (into < 0) {
          b.vx = (b.vx - into * w.nx * 1.3) * 0.75;
          b.vz = (b.vz - into * w.nz * 1.3) * 0.75;
          b.wy = -b.wy * 0.6;
        }
      }
      if (b.t < CLEARS) {
        this.off(b);
      }
      const y = (b.floor ? b.floor(at.x, at.z, b.y0) : b.y0) + b.thin;
      if (at.y < y) {
        at.y = y;
        const slow = Math.exp(-dt * 5);
        if (b.vy < -1.2) {
          b.vy *= -0.38;
          b.vx *= 0.66;
          b.vz *= 0.66;
          b.wx *= 0.55;
          b.wy *= 0.7;
          b.wz *= 0.55;
        } else {
          b.vy = 0;
          b.vx *= slow;
          b.vz *= slow;
          b.wy *= slow;
          b.wx = 0;
          b.wz = 0;
          /* and it falls flat, whichever way up it is nearest to */
          V.set(0, 1, 0).applyQuaternion(b.hold.quaternion);
          S.set(0, V.y < 0 ? -1 : 1, 0);
          Q.setFromUnitVectors(V, S).multiply(b.hold.quaternion);
          b.hold.quaternion.slerp(Q, 1 - Math.exp(-dt * 11));
          b.still = Math.abs(V.y) > 0.9995 && b.vx * b.vx + b.vz * b.vz < 0.01;
        }
      }
    }
  }

  drop(i) {
    this.bits[i].hold.removeFromParent();
    this.bits.splice(i, 1);
  }

  clear() {
    while (this.bits.length) {
      this.drop(this.bits.length - 1);
    }
  }

  dispose() {
    this.clear();
    this.group.removeFromParent();
  }
}
