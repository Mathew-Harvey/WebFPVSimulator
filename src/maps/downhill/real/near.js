/*
 * near.js: what is too small to see from far off, and there is most of: the
 * stones in the trail and beside it, the roots across it, stumps and logs.
 *
 * A few shapes of each, drawn many at a time, and only those round the lens:
 * the lists are written again when it has gone STEP metres. What is under a
 * hand's height is drawn and not solid, as gravel is; ./build.js gives the
 * rest a solid of its own.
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

const STEP = 4;
const REACH = { low: 26, medium: 40, high: 58 };
const CELL = 16;

const hash = (a, b, c) => {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/* A ball planed flat in a few places, a metre across: a stone. It is lit by the
 * planes it was cut to and not by its triangles, so each face is one tone out
 * to its edge and the edges are worn round: lit triangle by triangle it is a
 * gem, or a stone out of a game from 1998. */
function stone(seed, fine) {
  const ball = new THREE.IcosahedronGeometry(1, fine ? 2 : 1);
  const p = ball.attributes.position;
  const cuts = [];
  for (let k = 0; k < 7; k += 1) {
    const a = hash(seed, k, 1) * 6.283;
    const e = hash(seed, k, 2) * 1.5 - 0.35;
    cuts.push([Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e), 0.62 + 0.3 * hash(seed, k, 3)]);
  }
  /* three makes it of loose triangles, with every corner there five times over */
  const at = new Map();
  const pos = [];
  const nor = [];
  const idx = [];
  for (let i = 0; i < p.count; i += 1) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const key = `${Math.round(x * 500)},${Math.round(y * 500)},${Math.round(z * 500)}`;
    if (!at.has(key)) {
      let r = 1;
      let on = [x, y, z];
      for (const [a, b, c, d] of cuts) {
        const t = x * a + y * b + z * c;
        if (t > 0.05 && d / t < r) {
          r = d / t;
          on = [a, b, c];
        }
      }
      at.set(key, pos.length / 3);
      pos.push(x * r, y * r, z * r);
      nor.push(...on);
    }
    idx.push(at.get(key));
  }
  ball.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

/* A root: it comes up out of the ground, over it and in again, forked. A
 * metre long along x. */
function root(seed, low) {
  const parts = [];
  const limb = (from, turn, len, r) => {
    const at = [];
    for (let k = 0; k <= 5; k += 1) {
      const t = k / 5;
      at.push(new THREE.Vector3(from[0] + Math.cos(turn) * len * t, 0.05 * Math.sin(t * Math.PI) - 0.028 + 0.012 * hash(seed, k, 5), from[1] + Math.sin(turn) * len * t + 0.09 * (hash(seed, k, 6) - 0.5) * (k % 5 ? 1 : 0)));
    }
    parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(at), low ? 5 : 9, r, low ? 4 : 6, false));
  };
  limb([-0.5, 0], 0, 1, 0.036);
  limb([-0.1, 0], 0.5 + 0.4 * hash(seed, 1, 7), 0.5, 0.024);
  limb([-0.3, 0], -0.6 - 0.3 * hash(seed, 2, 7), 0.4, 0.02);
  return joined(parts);
}

/* A log with its rings at the ends, a metre long along x, 0.2 thick. */
function log() {
  const g = new THREE.CylinderGeometry(0.1, 0.11, 1, 9, 1);
  g.rotateZ(Math.PI / 2);
  return g;
}

function stump() {
  const g = new THREE.CylinderGeometry(0.3, 0.42, 0.7, 10, 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    if (p.getY(i) < -0.2) {
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const k = 1 + 0.35 * Math.max(0, Math.sin(a * 4));
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k);
    }
  }
  g.translate(0, 0.25, 0);
  g.computeVertexNormals();
  return g;
}

function joined(list) {
  let nv = 0;
  let ni = 0;
  for (const g of list) {
    nv += g.attributes.position.count;
    ni += g.index.count;
  }
  const pos = new Float32Array(nv * 3);
  const nor = new Float32Array(nv * 3);
  const idx = new Uint16Array(ni);
  let a = 0;
  let b = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, a * 3);
    nor.set(g.attributes.normal.array, a * 3);
    for (let k = 0; k < g.index.count; k += 1) {
      idx[b + k] = a + g.index.array[k];
    }
    a += g.attributes.position.count;
    b += g.index.count;
    g.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

const SHAPES = {
  stone: (low) => [11, 23, 37, 51].map((s) => stone(s, !low)),
  root: (low) => [3, 7, 12].map((s) => root(s, low)),
  log: () => [log()],
  stump: () => [stump()],
};

/*
 * `list` is [{ kind, x, y, z, sx, sy, sz, spin, lean, tone }], a kind of
 * SHAPES, its size three ways, its turn, how far it leans and its colour.
 * Returns { group, material, frame(eye), stats(), dispose() }.
 */
export function nearMeshes(list, cel, { low, tier }) {
  const reach = REACH[tier];
  const material = cel({ color: 0xffffff, bands: 2, tint: 0x4e4a68, cache: false });
  material.name = 'dhLitter';
  const group = new THREE.Group();
  group.name = 'litter';
  const lots = [];
  const grid = new Map();
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const E = new THREE.Euler();
  const P = new THREE.Vector3();
  const S = new THREE.Vector3();
  const colour = new THREE.Color();
  const span = Math.ceil(reach / CELL);
  for (const kind of new Set(list.map((q) => q.kind))) {
    const shapes = SHAPES[kind](low || (kind === 'stone' && tier === 'medium'));
    shapes.forEach((g, shape) => {
      const mine = list.filter((q, i) => q.kind === kind && i % shapes.length === shape);
      const count = new Map();
      for (const q of mine) {
        const key = Math.floor(q.x / CELL) * 65536 + Math.floor(q.z / CELL);
        count.set(key, (count.get(key) || 0) + 1);
      }
      let most = 1;
      for (const key of count.keys()) {
        let n = 0;
        for (let i = -span; i <= span; i += 1) {
          for (let j = -span; j <= span; j += 1) {
            n += count.get(key + i * 65536 + j) || 0;
          }
        }
        most = Math.max(most, n);
      }
      const m = new THREE.InstancedMesh(g, material, most);
      m.name = `litter:${kind}`;
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(most * 3).fill(1), 3);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.instanceColor.setUsage(THREE.DynamicDrawUsage);
      m.count = 0;
      m.frustumCulled = false;
      m.castShadow = !low && kind !== 'root';
      m.receiveShadow = !low;
      m.matrixAutoUpdate = false;
      group.add(m);
      const lot = lots.push(m) - 1;
      for (const q of mine) {
        colour.set(q.tone);
        const key = Math.floor(q.x / CELL) * 65536 + Math.floor(q.z / CELL);
        let c = grid.get(key);
        if (!c) {
          c = [];
          grid.set(key, c);
        }
        c.push({
          lot,
          m: M.compose(P.set(q.x, q.y, q.z), Q.setFromEuler(E.set(q.leanX || 0, q.spin, q.lean || 0, 'YXZ')), S.set(q.sx, q.sy, q.sz)).toArray(new Float32Array(16)),
          c: [colour.r, colour.g, colour.b],
          x: q.x,
          z: q.z,
        });
      }
    });
  }
  let lx = Infinity;
  let lz = Infinity;
  return {
    group,
    material,
    frame(at) {
      if ((at.x - lx) * (at.x - lx) + (at.z - lz) * (at.z - lz) < STEP * STEP) {
        return;
      }
      lx = at.x;
      lz = at.z;
      for (let i = 0; i < lots.length; i += 1) {
        lots[i].count = 0;
      }
      const ci = Math.floor(lx / CELL);
      const cj = Math.floor(lz / CELL);
      for (let i = ci - span; i <= ci + span; i += 1) {
        for (let j = cj - span; j <= cj + span; j += 1) {
          const c = grid.get(i * 65536 + j);
          for (let k = 0; c && k < c.length; k += 1) {
            const q = c[k];
            const m = lots[q.lot];
            if ((q.x - lx) * (q.x - lx) + (q.z - lz) * (q.z - lz) < reach * reach && m.count < m.instanceMatrix.count) {
              m.instanceMatrix.array.set(q.m, m.count * 16);
              m.instanceColor.array.set(q.c, m.count * 3);
              m.count += 1;
            }
          }
        }
      }
      for (let i = 0; i < lots.length; i += 1) {
        const m = lots[i];
        m.visible = m.count > 0;
        for (const [a, n] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) {
          a.clearUpdateRanges();
          a.addUpdateRange(0, m.count * n);
          a.needsUpdate = m.count > 0;
        }
      }
    },
    stats: () => ({ things: list.length, near: lots.reduce((n, m) => n + m.count, 0) }),
    dispose() {
      for (const m of lots) {
        m.geometry.dispose();
        m.dispose();
      }
      material.dispose();
    },
  };
}
