/*
 * THE LINE ON THE ROAD: chevrons laid along the racing line ahead of the
 * car, for whoever has not learnt the place yet. Each says one thing: green,
 * go; amber, there is a corner coming; red, brake now. It is worked out from
 * what the car would have to lose to be slow enough by there, so it is right
 * for the speed it is being driven at and not for some other lap.
 *
 * One batch of quads, moved only when the car has gone past one.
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
import { leanAt, pointAt, ring } from '../../maps/gtring/course.js';

const COUNT = 34;
const APART = 2;
const NEAR = 3;

export class DriveLine {
  constructor(scene, quality) {
    void quality;
    const g = new THREE.BufferGeometry();
    /* an arrow head, lying down, its point along x */
    const w = 0.52;
    const t = 0.42;
    const l = 0.5;
    g.setAttribute('position', new THREE.Float32BufferAttribute([
      -l - t, 0, -w, -l, 0, -w, l - t, 0, 0, l, 0, 0, -l - t, 0, w, -l, 0, w,
    ], 3));
    g.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5]);
    /* one pass: it lies flat, so its back is never behind its front, and in
     * two the renderer turns the side over and looks its program up again
     * each time, five times a picture */
    this.material = new THREE.MeshBasicMaterial({
      transparent: true, opacity: 0.86, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    });
    this.material.name = 'driveLine';
    this.mesh = new THREE.InstancedMesh(g, this.material, COUNT);
    this.mesh.name = 'driveLine';
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 3), 3);
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.visible = false;
    if (scene) {
      scene.add(this.mesh);
    }
    this.at = -1;
    this.m = new THREE.Matrix4();
    this.a = {};
    this.b = {};
    this.go = new THREE.Color(0x46e6a0);
    this.soon = new THREE.Color(0xffc23a);
    this.stop = new THREE.Color(0xff3b30);
    this.c = new THREE.Color();
    this.heat = 0;
  }

  show(on) {
    this.on = on;
    this.mesh.visible = false;
    this.at = -1;
  }

  /* c: the car on the road ({ at }), v its speed, speeds { v }. */
  frame(c, v, speeds, on, dt) {
    this.mesh.visible = Boolean(on && this.on);
    if (!this.mesh.visible) {
      return;
    }
    const R = ring();
    const first = Math.ceil((c.at.i + NEAR) / APART) * APART;
    const M = this.mesh.instanceMatrix.array;
    const C = this.mesh.instanceColor.array;
    const moved = first !== this.at;
    this.at = first;
    for (let k = 0; k < COUNT; k += 1) {
      const j = (first + k * APART) % R.n;
      if (moved) {
        const s = j * R.step;
        pointAt(s, R.lineD[j], this.a);
        const j2 = (j + 2) % R.n;
        pointAt(j2 * R.step, R.lineD[j2], this.b);
        let dx = this.b.x - this.a.x;
        let dy = this.b.y - this.a.y;
        let dz = this.b.z - this.a.z;
        const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
        dx /= l;
        dy /= l;
        dz /= l;
        /* across is level enough: the road's own lean is under two degrees */
        const q = Math.sqrt(dx * dx + dz * dz) || 1;
        const lean = leanAt(R, j, R.lineD[j]);
        const o = k * 16;
        M[o] = dx;
        M[o + 1] = dy;
        M[o + 2] = dz;
        M[o + 3] = 0;
        M[o + 4] = 0;
        M[o + 5] = 1;
        M[o + 6] = 0;
        M[o + 7] = 0;
        M[o + 8] = -dz / q;
        M[o + 9] = -lean;
        M[o + 10] = dx / q;
        M[o + 11] = 0;
        M[o + 12] = this.a.x;
        M[o + 13] = this.a.y + 0.035;
        M[o + 14] = this.a.z;
        M[o + 15] = 1;
      }
      /* what would have to be lost, metres a second each second, to be at
       * that chevron's own speed by the time it is reached */
      const d = Math.max(4, (first + k * APART - c.at.i) * R.step - v * 0.12);
      const to = speeds.v[j] * 0.985;
      const need = v > to ? (v * v - to * to) / (2 * d) : 0;
      if (need > 8.6) {
        this.c.copy(this.soon).lerp(this.stop, Math.min(1, (need - 8.6) / 2.6));
      } else {
        this.c.copy(this.go).lerp(this.soon, Math.min(1, Math.max(0, (need - 2.6) / 5)));
      }
      C[k * 3] = this.c.r;
      C[k * 3 + 1] = this.c.g;
      C[k * 3 + 2] = this.c.b;
    }
    if (moved) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
    this.mesh.instanceColor.needsUpdate = true;
    void dt;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.mesh.dispose();
  }
}
