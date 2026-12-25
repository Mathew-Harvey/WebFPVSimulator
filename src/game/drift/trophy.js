/*
 * trophy.js: the cup, for whoever beats all three rivals one after another.
 *
 * It stands on the roof of the car that won it: through the donuts behind the
 * last results, and on that track's set up page from then on. Gold for
 * somebody who lost to none of them on the way, silver for anybody else. One
 * mesh in the paint of the marker posts, as the paper is (./paper.js), so
 * there is nothing for a card to build, and nobody drives with it on.
 *
 *   T = new Trophy(mat)            the posts' paint
 *   T.on(car, 2)                   a DrawnCar, and 2 gold, 1 silver, 0 none
 *   T.dispose()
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

/* how far round, and the metals: lit, plain, and the shaded inside */
const ROUND = 14;
const METALS = [['#e9edf6', '#b9c0d3', '#7d849c'], ['#ffe487', '#ffbf3a', '#b86f1e']];
const WOOD = '#3a2745';
/* the cup from the foot up: height and radius, m, and which colour */
const LINE = [
  [0.075, 0.1, 1], [0.1, 0.095, 0], [0.125, 0.04, 1], [0.19, 0.026, 1], [0.205, 0.045, 0], [0.225, 0.045, 1], [0.24, 0.03, 1],
  [0.27, 0.075, 1], [0.32, 0.125, 1], [0.39, 0.155, 1], [0.47, 0.166, 0], [0.485, 0.182, 0], [0.5, 0.182, 0], [0.5, 0.155, 2], [0.33, 0.1, 2], [0.29, 0.001, 2],
];

function cupGeometry(gold) {
  const pos = [];
  const nor = [];
  const col = [];
  const c = new THREE.Color();
  const tri = (a, b, d, n, hex) => {
    c.set(hex);
    for (const p of [a, b, d]) {
      pos.push(...p);
      nor.push(...(typeof n === 'function' ? n(p) : n));
      col.push(c.r, c.g, c.b);
    }
  };
  const quad = (a, b, d, e, n, hex) => {
    tri(a, b, d, n, hex);
    tri(a, d, e, n, hex);
  };
  const metal = METALS[gold ? 1 : 0];
  for (let i = 0; i + 1 < LINE.length; i += 1) {
    const [y0, r0] = LINE[i];
    const [y1, r1, k] = LINE[i + 1];
    const l = Math.hypot(y1 - y0, r1 - r0) || 1;
    const out = (y1 - y0) / l;
    const up = (r0 - r1) / l;
    const n = (p) => {
      const r = Math.hypot(p[0], p[2]) || 1;
      return [(p[0] / r) * out, up, (p[2] / r) * out];
    };
    for (let q = 0; q < ROUND; q += 1) {
      const a = (q / ROUND) * Math.PI * 2;
      const b = ((q + 1) / ROUND) * Math.PI * 2;
      quad(
        [Math.cos(a) * r0, y0, Math.sin(a) * r0],
        [Math.cos(a) * r1, y1, Math.sin(a) * r1],
        [Math.cos(b) * r1, y1, Math.sin(b) * r1],
        [Math.cos(b) * r0, y0, Math.sin(b) * r0],
        n,
        metal[k],
      );
    }
  }
  /* the block it stands on */
  const W = 0.115;
  const H = 0.08;
  const at = (x, y, z) => [x * W, y * H, z * W];
  for (const [x, z] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    const u = [-z, x];
    quad(at(x - u[0], 0, z - u[1]), at(x - u[0], 1, z - u[1]), at(x + u[0], 1, z + u[1]), at(x + u[0], 0, z + u[1]), [x, 0, z], WOOD);
    /* and its plate */
    const s = 1.02;
    const v = 0.55;
    quad(at(x * s - u[0] * v, 0.3, z * s - u[1] * v), at(x * s - u[0] * v, 0.75, z * s - u[1] * v), at(x * s + u[0] * v, 0.75, z * s + u[1] * v), at(x * s + u[0] * v, 0.3, z * s + u[1] * v), [x, 0, z], metal[0]);
  }
  quad(at(-1, 1, -1), at(-1, 1, 1), at(1, 1, 1), at(1, 1, -1), [0, 1, 0], WOOD);
  /* two ears, across the car: a square bar bent round */
  const T = 0.014;
  for (const side of [1, -1]) {
    let was = null;
    for (let q = 0; q <= 8; q += 1) {
      const a = -1.25 + (q / 8) * 2.9;
      const y = 0.385 + 0.085 * Math.sin(a);
      const z = 0.135 + 0.105 * Math.cos(a);
      const o = [Math.sin(a) * T, Math.cos(a) * T];
      const ring = [[-T, y + o[0], z + o[1]], [T, y + o[0], z + o[1]], [T, y - o[0], z - o[1]], [-T, y - o[0], z - o[1]]].map((p) => [p[0], p[1], p[2] * side]);
      if (was) {
        const faces = [[0, Math.sin(a), Math.cos(a) * side], [1, 0, 0], [0, -Math.sin(a), -Math.cos(a) * side], [-1, 0, 0]];
        for (let f = 0; f < 4; f += 1) {
          const g = (f + 1) % 4;
          quad(was[f], ring[f], ring[g], was[g], faces[f], metal[f === 2 ? 2 : f === 0 ? 0 : 1]);
          quad(was[g], ring[g], ring[f], was[f], faces[f], metal[f === 2 ? 2 : f === 0 ? 0 : 1]);
        }
      }
      was = ring;
    }
  }
  const G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  G.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return G;
}

/* The top of a car's roof, in its own metres: where, and how high. */
function roofOf(car) {
  const a = car.shapes.shell.attributes.position;
  let y = 0;
  let from = 0;
  let to = 0;
  for (let i = 0; i < a.count; i += 1) {
    if (Math.abs(a.getZ(i)) < 0.45 && Math.abs(a.getX(i)) < 1.2) {
      y = Math.max(y, a.getY(i));
    }
  }
  let n = 0;
  for (let i = 0; i < a.count; i += 1) {
    if (Math.abs(a.getZ(i)) < 0.45 && a.getY(i) > y - 0.03) {
      const x = a.getX(i);
      from = n ? Math.min(from, x) : x;
      to = n ? Math.max(to, x) : x;
      n += 1;
    }
  }
  return [(from + to) / 2, y];
}

export class Trophy {
  constructor(mat) {
    this.mat = mat;
    this.made = [null, null];
    this.mesh = null;
    this.car = null;
  }

  /* `night` as the light has it, 0 to 1: there it has a shine of its own, or it
   * is a brown thing on a roof under fireworks. */
  on(car, kind, night = 0) {
    if (!kind) {
      if (this.mesh) {
        this.mesh.visible = false;
      }
      return;
    }
    const k = kind - 1;
    if (!this.made[k]) {
      /* one of a kind, and instanced as the posts are: ./paper.js says why */
      const m = new THREE.InstancedMesh(cupGeometry(k === 1), this.mat, 1);
      m.setMatrixAt(0, new THREE.Matrix4());
      m.name = 'driftCup';
      m.frustumCulled = false;
      m.castShadow = true;
      this.made[k] = m;
    }
    if (this.mesh && this.mesh !== this.made[k]) {
      this.mesh.visible = false;
    }
    this.mesh = this.made[k];
    this.mesh.visible = true;
    const lit = 1 + 2 * Math.min(1, night);
    const had = this.mesh.userData.lit || 1;
    if (lit !== had) {
      this.mesh.userData.lit = lit;
      const { color } = this.mesh.geometry.attributes;
      for (let i = 0; i < color.array.length; i += 1) {
        color.array[i] *= lit / had;
      }
      color.needsUpdate = true;
    }
    if (this.car !== car || this.mesh.parent !== car.lean) {
      this.car = car;
      const [x, y] = roofOf(car);
      this.mesh.position.set(x, y - 0.012, 0);
      this.mesh.scale.setScalar(1.15);
      car.lean.add(this.mesh);
    }
  }

  dispose() {
    for (const m of this.made) {
      if (m) {
        m.removeFromParent();
        m.geometry.dispose();
        m.dispose();
      }
    }
  }
}
