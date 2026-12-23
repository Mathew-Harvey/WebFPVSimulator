/*
 * woods.js: the trees of a real circuit, drawn. ./plant.js says where.
 *
 * TWO OF EACH TREE. Near the lens a tree is one of ./trees.js's, two shapes
 * of each kind, turned and sized and drawn many at a time; past NEAR it is
 * two dozen flat colours in the same outline, all of a square's in one mesh.
 * A square is one or the other, so nothing is worked out a tree at a time
 * and what a frame does is look at how far off some hundreds of squares are.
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
import { treeMeshes } from './trees.js';

const SQUARE = 96;
/* Inside this the ones with every leaf on, outside it the same trees with
 * fewer: a square at a time, so it is one to four squares of them. */
const CLOSE = { low: 0, medium: 26, high: 44 };
const NEAR = { low: 84, medium: 128, high: 190 };
const FAR = { low: 620, medium: 900, high: 1300 };
/* The height the near ones are modelled at. */
const TALL = 16;

const hue = (hex) => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};
/* The far ones: rings of [height, reach] from the hem up, with a colour. What
 * stands on a bare trunk has two rings of that first. A kind of tree that has
 * no line here stops the whole map, so scripts/venue-check.js reads them, a
 * line each. */
const PLAIN = {
  sugi: { n: 5, rings: [[0.1, 0.17, 0x1d4440], [0.42, 0.115, 0x38704a], [0.44, 0.145, 0x29594a], [0.98, 0.004, 0x7ea652]] },
  round: { n: 6, rings: [[0.26, 0.12, 0x2a5545], [0.46, 0.35, 0x4a8547], [0.72, 0.31, 0x82b24c], [0.98, 0.08, 0xc0d45c]] },
  matsu: { n: 6, rings: [[0.4, 0.1, 0x1d3c40], [0.62, 0.3, 0x2d6146], [0.84, 0.24, 0x568f47], [0.98, 0.05, 0x9fbb52]] },
  sakura: { n: 7, rings: [[0.3, 0.14, 0xb0648f], [0.48, 0.4, 0xe487ad], [0.72, 0.36, 0xffbfd3], [0.97, 0.1, 0xffe9ee]] },
  straw: { n: 6, rings: [[0.26, 0.12, 0x50503f], [0.46, 0.35, 0x7d6a4c], [0.72, 0.31, 0xb0905a], [0.98, 0.08, 0xd9bd72]] },
  momiji: { n: 6, rings: [[0, 0.022, 0x5c464a], [0.26, 0.018, 0x5c464a], [0.26, 0.13, 0x6a2a3a], [0.46, 0.36, 0xb83a30], [0.72, 0.32, 0xe8622e], [0.98, 0.08, 0xffa84a]] },
  icho: { n: 6, rings: [[0, 0.022, 0x6e5a4c], [0.26, 0.018, 0x6e5a4c], [0.26, 0.12, 0x74503a], [0.44, 0.33, 0xcf942e], [0.7, 0.31, 0xf8c83c], [0.98, 0.09, 0xffee8c]] },
  oak: { n: 6, rings: [[0.16, 0.2, 0x243f38], [0.4, 0.55, 0x3a5836], [0.66, 0.46, 0x65803c], [0.94, 0.12, 0xa3a850]] },
  gum: { n: 5, rings: [[0, 0.016, 0xc8beae], [0.5, 0.014, 0xe2d8c8], [0.5, 0.1, 0x3c5852], [0.66, 0.26, 0x64825f], [0.84, 0.2, 0x93a878], [0.98, 0.05, 0xc6cd98]] },
  pine: { n: 5, rings: [[0, 0.018, 0x8a5644], [0.66, 0.013, 0xa86c50], [0.66, 0.12, 0x1f463c], [0.77, 0.29, 0x376741], [0.9, 0.22, 0x648f45], [1.0, 0.07, 0xa9b455]] },
  plane: { n: 5, rings: [[0, 0.02, 0xcfc6ae], [0.32, 0.018, 0xcfc6ae], [0.32, 0.2, 0x33604c], [0.42, 0.26, 0x5a8c48], [0.86, 0.25, 0x93b64c], [0.98, 0.12, 0xcdd66a]] },
};

const shades = new Map();
const shadeOf = (hex) => {
  if (!shades.has(hex)) {
    shades.set(hex, hue(hex));
  }
  return shades.get(hex);
};
/* On Low a crown has five sides at the most and a trunk three, and nothing is
 * drawn between the two: a hillside of them is a third fewer. */
function plainInto(q, t, low) {
  const P = PLAIN[t.kind];
  const stem = P.rings.length - 4;
  const base = [];
  const sides = P.rings.map((o, k) => (low ? (k < stem ? 3 : Math.min(5, P.n)) : P.n));
  P.rings.forEach(([u, r, c], k) => {
    const [cr, cg, cb] = shadeOf(c);
    const n = sides[k];
    base.push(q.n);
    q.n += n;
    for (let i = 0; i < n; i += 1) {
      const a = t.spin + ((i + (k % 2) * 0.5) / n) * 6.28318;
      const x = Math.cos(a);
      const z = Math.sin(a);
      q.pos.push(t.x + x * r * t.h, t.y + u * t.h, t.z + z * r * t.h);
      const up = k < stem ? 0 : -0.5 + (k - stem) * 0.55;
      const l = 1 / Math.sqrt(1 + up * up);
      q.nor.push(x * l, up * l, z * l);
      const s = 0.9 + 0.2 * (((t.x * 7.3 + t.z * 3.1) % 1 + 1) % 1);
      q.col.push(cr * s, cg * s, cb * s);
    }
  });
  for (let k = 0; k + 1 < P.rings.length; k += 1) {
    const n = sides[k];
    for (let i = 0; i < n && sides[k + 1] === n; i += 1) {
      const j = (i + 1) % n;
      const a = base[k] + i;
      const b = base[k] + j;
      q.idx.push(a, a + n, b, b, a + n, b + n);
    }
  }
}

/*
 * `list` is ./plant.js's. Returns { group, frame(camera position), dispose }.
 * `material` paints the ones near and `plain` the far, alike but not the same
 * one: a material on one drawn thing and on many at once is two programs, and
 * the renderer works out which from nothing twice a frame.
 */
export function woodMeshes(list, material, plain, { low, tier, square = SQUARE, close: closest = CLOSE[tier], near: nearer = NEAR[tier], far: furthest = FAR[tier] }) {
  const group = new THREE.Group();
  group.name = 'woods';
  const shapes = {};
  for (const kind of Object.keys(PLAIN)) {
    if (list.some((t) => t.kind === kind)) {
      shapes[kind] = [101, 733].map((seed) => (low ? [true] : [true, false]).map((near) => treeMeshes([{
        kind, x: 0, y: 0, z: 0, h: TALL, near, seed,
      }], material, low)[0].geometry));
    }
  }
  const squares = new Map();
  for (const t of list) {
    const key = Math.floor(t.x / square) * 65536 + Math.floor(t.z / square);
    let q = squares.get(key);
    if (!q) {
      q = { trees: [], x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
      squares.set(key, q);
    }
    q.trees.push(t);
    q.x0 = Math.min(q.x0, t.x);
    q.x1 = Math.max(q.x1, t.x);
    q.z0 = Math.min(q.z0, t.z);
    q.z1 = Math.max(q.z1, t.z);
  }
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0);
  const P = new THREE.Vector3();
  const S = new THREE.Vector3();
  const out = [];
  let turn = 0;
  for (const q of squares.values()) {
    turn += 1;
    const far = { pos: [], nor: [], col: [], idx: [], n: 0 };
    const kinds = {};
    let lo = Infinity;
    let hi = -Infinity;
    for (const t of q.trees) {
      plainInto(far, t, low);
      (kinds[t.kind] = kinds[t.kind] || []).push(t);
      lo = Math.min(lo, t.y);
      hi = Math.max(hi, t.y + t.h);
    }
    const ball = new THREE.Sphere(new THREE.Vector3((q.x0 + q.x1) / 2, (lo + hi) / 2, (q.z0 + q.z1) / 2), Math.hypot(q.x1 - q.x0 + 12, hi - lo, q.z1 - q.z0 + 12) / 2);
    const near = [];
    for (const [kind, trees] of Object.entries(kinds)) {
      const looks = shapes[kind][turn % 2];
      const m = new THREE.InstancedMesh(looks[looks.length - 1], material, trees.length);
      m.userData.looks = looks;
      trees.forEach((t, i) => {
        const k = t.h / TALL;
        m.setMatrixAt(i, M.compose(P.set(t.x, t.y, t.z), Q.setFromAxisAngle(UP, t.spin), S.set(k, k, k)));
      });
      m.boundingSphere = ball;
      m.name = 'trees';
      m.castShadow = true;
      m.receiveShadow = !low;
      m.matrixAutoUpdate = false;
      m.visible = false;
      near.push(m);
      group.add(m);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(far.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(far.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(far.col, 3));
    g.setIndex(far.idx);
    g.boundingSphere = ball;
    const m = new THREE.Mesh(g, plain);
    m.name = 'trees far';
    m.receiveShadow = !low;
    m.matrixAutoUpdate = false;
    m.visible = false;
    group.add(m);
    out.push({ x0: q.x0, x1: q.x1, z0: q.z0, z1: q.z1, near, far: m, is: -1, close: false });
  }
  const c2 = closest * closest;
  const n2 = nearer * nearer;
  const f2 = furthest * furthest;
  let lx = Infinity;
  let lz = Infinity;
  return {
    group,
    squares: out,
    /* which of the two each square is: asked again every few metres */
    frame(at) {
      if ((at.x - lx) * (at.x - lx) + (at.z - lz) * (at.z - lz) < 36) {
        return;
      }
      lx = at.x;
      lz = at.z;
      for (let i = 0; i < out.length; i += 1) {
        const q = out[i];
        const dx = Math.max(q.x0 - lx, lx - q.x1, 0);
        const dz = Math.max(q.z0 - lz, lz - q.z1, 0);
        const d = dx * dx + dz * dz;
        const is = d < n2 ? 1 : (d < f2 ? 2 : 0);
        const close = d < c2;
        if (close !== q.close) {
          q.close = close;
          for (const m of q.near) {
            m.geometry = m.userData.looks[close ? 0 : 1];
          }
        }
        if (is !== q.is) {
          q.is = is;
          q.far.visible = is === 2;
          for (const m of q.near) {
            m.visible = is === 1;
          }
        }
      }
    },
    dispose() {
      for (const l of Object.values(shapes)) {
        for (const g of l.flat()) {
          g.dispose();
        }
      }
      for (const q of out) {
        q.far.geometry.dispose();
        for (const m of q.near) {
          m.dispose();
        }
      }
    },
  };
}
