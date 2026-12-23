/*
 * laid.js: a way that was not there, laid as a road while somebody drives it:
 * the lap round an empty field, the way round a track's gates. Up when they
 * get in and gone when they get out, so a map is never changed by it.
 *
 * It lies on whatever the map's ground is, so it is cut across as well as
 * along, and is one draw: the road, a white line inside each edge, and red
 * and white stones on the inside of what is bent hard enough to have them.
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
import { cel } from '../../maps/city/vendored/core/toon.js';
import { markGround } from '../../render/comic.js';
import { at } from '../drift/course.js';

const LIFT = 0.018;
const ROAD = new THREE.Color(0x6b6780);
const ROAD_2 = new THREE.Color(0x747089);
const LINE = new THREE.Color(0xf3efe6);
const RED = new THREE.Color(0xd9463c);
const DARK = new THREE.Color(0x2c2838);

export class Laid {
  /* `C` a course (../drift/course.js) and `floor(x, z)` the map's ground;
   * `flat` when that is the same everywhere, `grid` for the start's squares. */
  constructor(C, floor, { flat = false, grid = false } = {}) {
    const pos = [];
    const col = [];
    const p = {};
    const step = 1;
    const rows = Math.max(2, Math.round(C.length / step));
    const put = (s, d, up) => {
      at(C, s, d, p);
      return [p.x, floor(p.x, p.z) + LIFT + up, p.z];
    };
    const quad = (a, b, c, d, k) => {
      /* the right hand side is +d: wound so it is seen from above */
      pos.push(...a, ...b, ...c, ...b, ...d, ...c);
      for (let q = 0; q < 6; q += 1) {
        col.push(k.r, k.g, k.b);
      }
    };
    const strip = (d0, d1, up, colour, cut) => {
      const n = cut || 1;
      let was = null;
      for (let i = 0; i <= rows; i += 1) {
        const s = (i * C.length) / rows;
        const row = [];
        for (let q = 0; q <= n; q += 1) {
          row.push(put(s, d0 + ((d1 - d0) * q) / n, up));
        }
        if (was) {
          const k = colour(s - 0.5 * step);
          if (k) {
            for (let q = 0; q < n; q += 1) {
              quad(was[q], was[q + 1], row[q], row[q + 1], k);
            }
          }
        }
        was = row;
      }
    };
    const h = C.half;
    /* A lap that crosses itself is one piece of tar where it does: no line and
     * no kerb of the one way lies over the other, and both are the one colour,
     * or they would fight for it. */
    const other = (s, d, reach) => {
      at(C, s, d, p);
      for (let i = 0; i < C.n; i += 1) {
        const dx = C.x[i] - p.x;
        const dz = C.z[i] - p.z;
        if (dx * dx + dz * dz < reach * reach) {
          const gap = Math.abs(i * C.ds - s) % C.length;
          if (Math.min(gap, C.length - gap) > 3 * h) {
            return true;
          }
        }
      }
      return false;
    };
    /* here and there it was laid on another day */
    strip(-h - 0.2, h + 0.2, 0, (s) => (Math.sin(s * 0.031) + Math.sin(s * 0.083) > 0.5 && !other(s, 0, 2 * h) ? ROAD_2 : ROAD), flat ? 1 : Math.ceil(h * 1.6));
    for (const side of [-1, 1]) {
      const a = side * (h - 0.32);
      const b = side * (h - 0.18);
      strip(Math.min(a, b), Math.max(a, b), 0.006, (s) => (other(s, side * h, h + 0.3) ? null : LINE));
      const stone = (s) => {
        const i = C.wrap(Math.round(s / C.ds));
        let k = 0;
        for (let q = -4; q <= 4; q += 2) {
          k = Math.max(k, side * C.k[C.wrap(i + q)]);
        }
        return k > 0.028 && !other(s, side * h, h + 0.6) ? (Math.floor(s / 1.5) % 2 ? RED : LINE) : null;
      };
      strip(Math.min(side * (h - 0.05), side * (h + 0.55)), Math.max(side * (h - 0.05), side * (h + 0.55)), 0.012, stone);
    }
    if (grid) {
      const n = Math.max(4, Math.round(h * 2));
      for (let r = 0; r < 2; r += 1) {
        for (let q = 0; q < n; q += 1) {
          const s = C.startS + r * 0.8;
          const d0 = -h + (2 * h * q) / n;
          const d1 = d0 + (2 * h) / n;
          quad(put(s, d0, 0.01), put(s, d1, 0.01), put(s + 0.8, d0, 0.01), put(s + 0.8, d1, 0.01), (r + q) % 2 ? LINE : DARK);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const nor = new Float32Array(pos.length);
    for (let i = 1; i < nor.length; i += 3) {
      nor[i] = 1;
    }
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.computeBoundingSphere();
    this.mat = cel({
      color: 0xffffff, vertexColors: true, bands: 3, tint: 0x6a608f, cache: false,
    });
    this.mat.polygonOffset = true;
    this.mat.polygonOffsetFactor = -3;
    this.mat.polygonOffsetUnits = -6;
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.name = 'laidRoad';
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = -2;
    markGround(this.mesh);
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mat.dispose();
  }
}
