/*
 * paper.js: coloured paper in the air, for a battle won or a best beaten.
 *
 * Two tubes of it go off at the sides of the road as the car crosses the line,
 * and it comes down round the car and lies where it falls until the next run.
 * One mesh in one draw, in the paint of the marker posts, so there is nothing
 * for a card to build; there is nothing to draw either until it goes off, and
 * it never does while somebody is being timed.
 *
 *   W = new Paper(mat, floor)      the posts' paint, and how high the ground is
 *   W.burst(p, wide)              two tubes at a place, `wide` m to each side
 *   W.rain(x, y, z)                it is already in the air over there
 *   W.frame(s, eye)                s of it as seen from there, W.clear() sweeps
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

const MANY = 340;
/* the magazine's own colours: cream, sakura, amber, mint, red, sky */
const DYES = ['#fff6dc', '#f58bb2', '#ffc94a', '#6fe3b0', '#e8453c', '#7fc4ee'];
/* half its width and length, m: bigger than real, to be read at speed */
const WIDE = 0.055;
const LONG = 0.1;
/* it falls no faster than this, m/s, and the air stops the rest of it in so
 * much of a second */
const FALLS = 1.25;
const AIR = 0.55;
/* the tubes: m/s, up and in, and how much they differ */
const UP = 8.5;
const IN = 5;
const G = 9.8;
/* smaller than it is from nearer than this, m squared */
const NEAR = 3.5 * 3.5;

export class Paper {
  constructor(mat, floor = () => 0) {
    this.floor = floor;
    const n = MANY * 4;
    this.pos = new Float32Array(n * 3);
    this.nor = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const ix = new Uint16Array(MANY * 12);
    const c = new THREE.Color();
    for (let k = 0; k < MANY; k += 1) {
      c.set(DYES[(k >> 1) % DYES.length]);
      for (let i = 0; i < 4; i += 1) {
        c.toArray(col, (k * 4 + i) * 3);
      }
      const o = k * 4;
      ix.set([o, o + 1, o + 2, o, o + 2, o + 3, o + 2, o + 1, o, o + 3, o + 2, o], k * 12);
    }
    const g = new THREE.BufferGeometry();
    for (const [name, a] of [['position', this.pos], ['normal', this.nor]]) {
      const b = new THREE.BufferAttribute(a, 3);
      b.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, b);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(new THREE.BufferAttribute(ix, 1));
    /* one of a kind, and still an instanced mesh: that is what the posts are,
     * and a mesh that is not would want a program of its own */
    this.mesh = new THREE.InstancedMesh(g, mat, 1);
    this.mesh.setMatrixAt(0, new THREE.Matrix4());
    this.mesh.name = 'driftPaper';
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    /* where each is, how fast it goes, how it turns: x y z, vx vy vz, two
     * angles and how fast each goes round */
    this.at = new Float32Array(MANY * 10);
    this.down = new Uint8Array(MANY);
    this.live = false;
    this.base = 0;
    this.seed = 9;
  }

  roll() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  set(k, x, y, z, vx, vy, vz) {
    const o = k * 10;
    this.at.set([x, y, z, vx, vy, vz, this.roll() * 6.28, this.roll() * 6.28, (this.roll() - 0.5) * 9, 4 + this.roll() * 9], o);
    this.down[k] = 0;
  }

  /* `p` is where the road is and which way it goes, as ./course.js says it. */
  burst(p, wide) {
    const { hx, hz } = p;
    this.base = this.floor(p.x, p.z);
    for (let k = 0; k < MANY; k += 1) {
      const side = k % 2 ? 1 : -1;
      const v = 0.45 + 0.6 * this.roll();
      const in1 = -side * IN * (0.3 + 1.2 * this.roll());
      const on = (this.roll() - 0.5) * 22;
      this.set(
        k,
        p.x - hz * side * wide,
        this.base + 0.6,
        p.z + hx * side * wide,
        hx * on - hz * in1,
        UP * v,
        hz * on + hx * in1,
      );
    }
    this.live = true;
    this.mesh.visible = true;
  }

  rain(x, y, z) {
    this.base = y;
    for (let k = 0; k < MANY; k += 1) {
      const a = this.roll() * 6.28;
      const r = 9 * Math.sqrt(this.roll());
      this.set(k, x + r * Math.cos(a), y + 0.5 + 11 * this.roll(), z + r * Math.sin(a), 0, -FALLS, 0);
    }
    this.live = true;
    this.mesh.visible = true;
  }

  frame(s, eye) {
    if (!this.live || s <= 0) {
      return;
    }
    const { at, pos, nor, down } = this;
    const h = Math.min(0.05, s);
    const slows = Math.exp(-h / AIR);
    let going = false;
    for (let k = 0; k < MANY; k += 1) {
      const o = k * 10;
      if (down[k] === 2) {
        continue;
      }
      let y = at[o + 1];
      if (down[k] === 0) {
        going = true;
        at[o + 6] += at[o + 8] * h;
        at[o + 7] += at[o + 9] * h;
        /* thrown up it goes as anything does; once it falls it flutters */
        const lift = Math.sin(at[o + 7]) * 0.9;
        at[o + 3] = at[o + 3] * slows + Math.cos(at[o + 6]) * lift * h * 2;
        at[o + 5] = at[o + 5] * slows + Math.sin(at[o + 6]) * lift * h * 2;
        at[o + 4] = Math.max(-FALLS * (0.75 + 0.5 * Math.abs(lift)), at[o + 4] - G * h);
        at[o] += at[o + 3] * h;
        at[o + 2] += at[o + 5] * h;
        y += at[o + 4] * h;
        /* the ground is dear to ask after, and up there it does not matter */
        const low = y < this.base + 1 ? this.floor(at[o], at[o + 2]) + 0.03 : -1e9;
        if (y < low) {
          y = low;
          at[o + 7] = 0.12;
          down[k] = 1;
        }
        at[o + 1] = y;
      } else {
        down[k] = 2;
      }
      /* its long way lies level and its short way rolls about that */
      const ca = Math.cos(at[o + 6]);
      const sa = Math.sin(at[o + 6]);
      const cb = Math.cos(at[o + 7]);
      const sb = Math.sin(at[o + 7]);
      /* right before the lens one would be a yellow wall */
      const ex = at[o] - eye[0];
      const ey = y - eye[1];
      const ez = at[o + 2] - eye[2];
      const f = Math.min(1, (ex * ex + ey * ey + ez * ez) / NEAR);
      const l = LONG * f;
      const w = WIDE * f;
      const lx = ca * l;
      const lz = sa * l;
      const wx = -sa * cb * w;
      const wy = sb * w;
      const wz = ca * cb * w;
      const nx = sa * sb;
      const nz = -ca * sb;
      let q = k * 12;
      for (let i = 0; i < 4; i += 1) {
        const a = i === 0 || i === 3 ? -1 : 1;
        const b = i < 2 ? -1 : 1;
        pos[q] = at[o] + a * lx + b * wx;
        pos[q + 1] = y + b * wy;
        pos[q + 2] = at[o + 2] + a * lz + b * wz;
        nor[q] = nx;
        nor[q + 1] = Math.abs(cb);
        nor[q + 2] = nz;
        q += 3;
      }
    }
    const { attributes } = this.mesh.geometry;
    attributes.position.needsUpdate = true;
    attributes.normal.needsUpdate = true;
    this.live = going;
  }

  clear() {
    this.live = false;
    this.mesh.visible = false;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}
