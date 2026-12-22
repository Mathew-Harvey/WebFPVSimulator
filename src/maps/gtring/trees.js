/*
 * WHAT GROWS ROUND RYUSEI RING, drawn the way a brush draws it: the black
 * pine of the coast, crooked, its needles in flat clouds one over another;
 * the cedar of the mountain, a tall ragged column; the cherry, and the fresh
 * green round heads in among them. It is spring.
 *
 * A PAD is the one stroke all four are made of: a lens of leaves with a torn
 * hem, light on its crown, dark at its edge, dark under. A tree is a trunk
 * and seven or eight of them. Everything in a square of the map is one mesh
 * in one material, so a forest is a draw for each square of it in view.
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

const SQUARE = 235;
const PAINT = {
  matsu: [0x9fbb52, 0x568f47, 0x2d6146, 0x1d3c40],
  sugi: [0x7ea652, 0x40794a, 0x29594a, 0x1a3a3e],
  round: [0xc0d45c, 0x82b24c, 0x4a8547, 0x2a5545],
  sakura: [0xffe9ee, 0xffbfd3, 0xf093b6, 0xb0648f],
};
const TRUNK = { matsu: 0x8a5a48, sugi: 0x7c5646, round: 0x6d5448, sakura: 0x5a4148 };

const hash = (a, b, c) => {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647 - 58);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const colours = new Map();
const hue = (hex) => {
  if (!colours.has(hex)) {
    const c = new THREE.Color(hex);
    colours.set(hex, [c.r, c.g, c.b]);
  }
  return colours.get(hex);
};

class Leaves {
  constructor() {
    this.map = new Map();
  }

  of(x, z) {
    const key = `${Math.floor((x + 705) / SQUARE)},${Math.floor((z + 470) / SQUARE)}`;
    let q = this.map.get(key);
    if (!q) {
      q = { pos: [], nor: [], col: [], idx: [], n: 0 };
      this.map.set(key, q);
    }
    return q;
  }
}

function vert(q, x, y, z, nx, ny, nz, c, k) {
  const l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
  q.pos.push(x, y, z);
  q.nor.push(nx * l, ny * l, nz * l);
  q.col.push(c[0] * k, c[1] * k, c[2] * k);
  q.n += 1;
  return q.n - 1;
}

/* One pad: middle, reach, thickness; `o` { n, drop, spin, paint, k, seed,
 * under, hub: the middle of the whole crown, which it is shaded about }. */
function pad(q, x, y, z, r, h, o) {
  const { n, paint, k, hub } = o;
  const N = (px, py, pz) => [(px - x) / r * 0.7 + (px - hub[0]) * o.lean, (py - y) / h * 0.5 + 0.35 + (py - hub[1]) * o.lean * 0.6, (pz - z) / r * 0.7 + (pz - hub[2]) * o.lean];
  const top = vert(q, x, y + h, z, 0, 1, 0, hue(paint[0]), k);
  const mid = [];
  const rim = [];
  const low = [];
  for (let i = 0; i < n; i += 1) {
    const a = o.spin + (i / n) * 6.28318;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const w = hash(o.seed, i, 7);
    /* needles are torn at the hem; a round head is a ring of lobes */
    const lobe = o.lobes ? Math.abs(Math.sin((a - o.spin) * o.lobes * 0.5)) : 0;
    const tip = o.lobes ? lobe > 0.55 : i % 2 === 0;
    const rr = o.lobes ? r * (0.82 + 0.22 * lobe + 0.06 * w) : r * (tip ? 1 + 0.16 * w : 0.84 + 0.08 * w);
    const m = r * (o.lobes ? 0.6 + 0.1 * lobe : 0.52 + 0.08 * hash(o.seed, i, 3));
    let p = [x + c * m, y + h * (o.lobes ? 0.74 : 0.68), z + s * m];
    mid.push(vert(q, ...p, ...N(...p), hue(tip ? paint[0] : paint[1]), k));
    p = [x + c * rr, y - (tip ? h * o.drop : -h * 0.12), z + s * rr];
    rim.push(vert(q, ...p, ...N(...p), hue(tip ? paint[1] : paint[2]), k));
    if (o.under) {
      low.push(vert(q, ...p, c * 0.3, -1, s * 0.3, hue(paint[2]), k));
    }
  }
  const dark = o.under ? vert(q, x, y - h * o.belly, z, 0, -1, 0, hue(paint[3]), k) : 0;
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    q.idx.push(top, mid[j], mid[i], mid[i], mid[j], rim[i], mid[j], rim[j], rim[i]);
    if (o.under) {
      q.idx.push(dark, low[i], low[j]);
    }
  }
}

/* A length of trunk or branch. */
function limb(q, a, b, ra, rb, sides, hex, k) {
  const c = hue(hex);
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
  /* any two at right angles to it */
  let ux = -dz;
  let uz = dx;
  let m = Math.sqrt(ux * ux + uz * uz);
  if (m < 0.05 * l) {
    ux = 1;
    uz = 0;
    m = 1;
  }
  ux /= m;
  uz /= m;
  const vx = (dy * uz) / l;
  const vy = (dz * ux - dx * uz) / l;
  const vz = (-dy * ux) / l;
  const at = q.n;
  for (let i = 0; i < sides; i += 1) {
    const t = (i / sides) * 6.28318;
    const s = Math.sin(t);
    const e = Math.cos(t);
    const nx = ux * e + vx * s;
    const ny = vy * s;
    const nz = uz * e + vz * s;
    vert(q, a[0] + nx * ra, a[1] + ny * ra, a[2] + nz * ra, nx, ny, nz, c, k * 0.72);
    vert(q, b[0] + nx * rb, b[1] + ny * rb, b[2] + nz * rb, nx, ny, nz, c, k);
  }
  for (let i = 0; i < sides; i += 1) {
    const j = (i + 1) % sides;
    const A = at + i * 2;
    const B = at + j * 2;
    q.idx.push(A, A + 1, B, B, A + 1, B + 1);
  }
}

/*
 * list: { kind, x, y, z, h, near, seed }, y the ground. `low` for Low, where
 * a tree is a third of itself and nothing is drawn under it.
 */
export function treeMeshes(list, material, low) {
  const L = new Leaves();
  for (const t of list) {
    const q = L.of(t.x, t.z);
    const { x, y, z, h, seed } = t;
    const near = t.near && !low;
    const by = t.near && low;
    const R = (k) => hash(seed, k, 11);
    const paint = PAINT[t.kind];
    const k = 0.88 + 0.22 * R(1);
    const o = {
      n: low ? (by ? 10 : 7) : (near ? 16 : 10), paint, k, under: !low || t.kind !== 'sugi', lobes: 0, spin: R(2) * 6.28, seed, drop: 0.25, belly: -0.1, hub: [x, y + h * 0.6, z], lean: 0.5 / h,
    };
    const bark = TRUNK[t.kind];
    const S = low ? 4 : (near ? 7 : 5);
    if (t.kind === 'sugi') {
      const r = h * (0.15 + 0.045 * R(3));
      limb(q, [x, y - 0.5, z], [x, y + h * 0.5, z], h * 0.022 + 0.08, h * 0.012, S, bark, k);
      const tiers = low ? (by ? 7 : 5) : (near ? 9 : 6);
      const from = 0.13 + 0.07 * R(4);
      for (let i = 0; i < tiers; i += 1) {
        const u = i / tiers;
        const a = R(20 + i) * 6.28;
        const rr = r * ((1 - u) ** 0.72) * (0.86 + 0.3 * R(40 + i));
        const e = r * 0.2 * (1 - u);
        const th = (h * (1 - from)) / tiers;
        o.spin = a;
        o.seed = seed + i * 31;
        o.drop = 0.22;
        pad(q, x + Math.cos(a) * e, y + h * (from + (1 - from) * u) + th * 0.2, z + Math.sin(a) * e, rr, th * (i === tiers - 1 ? 0.95 : 1.65), o);
      }
      continue;
    }
    if (t.kind === 'matsu') {
      /* the trunk goes one way and comes back */
      const a = R(3) * 6.28;
      const e = h * (0.08 + 0.1 * R(4));
      const P = [[x, y - 0.5, z], [x + Math.cos(a) * e * 0.7, y + h * 0.3, z + Math.sin(a) * e * 0.7], [x + Math.cos(a) * e * 1.05, y + h * 0.6, z + Math.sin(a) * e * 1.05], [x + Math.cos(a) * e * 0.4, y + h * 0.88, z + Math.sin(a) * e * 0.4]];
      const w = h * 0.026 + 0.05;
      for (let i = 0; i < 3; i += 1) {
        limb(q, P[i], P[i + 1], w * (1 - i * 0.24), w * (0.76 - i * 0.24), S, bark, k);
      }
      const on = (u) => {
        const v = Math.min(2.999, ((u * h + 0.5) / (h * 0.88 + 0.5)) * 3);
        const i = Math.floor(v);
        return P[i].map((c, m) => c + (P[i + 1][m] - c) * (v - i));
      };
      const pads = low ? 5 : (near ? 8 : 6);
      for (let i = 0; i < pads; i += 1) {
        const u = 0.42 + 0.5 * (i / (pads - 1));
        const b = a + i * 2.4 + R(30 + i);
        const last = i === pads - 1;
        const out = last ? 0 : h * (0.27 - 0.17 * (u - 0.42) * 1.6) * (0.8 + 0.4 * R(50 + i));
        const c = on(Math.min(0.86, u));
        const px = c[0] + Math.cos(b) * out;
        const pz = c[2] + Math.sin(b) * out;
        const py = y + h * (last ? 0.9 : u + 0.02);
        const r = h * (last ? 0.17 : 0.205 - 0.05 * u) * (0.9 + 0.3 * R(60 + i));
        if (!low && !last) {
          limb(q, [c[0], c[1] - h * 0.05, c[2]], [px, py + 0.1, pz], w * 0.42, w * 0.2, 4, bark, k * 0.9);
        }
        o.spin = b;
        o.seed = seed + i * 31;
        o.drop = 0.3;
        pad(q, px, py, pz, r, r * 0.46, o);
      }
      continue;
    }
    /* the round heads: cherry and green */
    const fork = y + h * 0.36;
    const w = h * 0.03 + 0.06;
    limb(q, [x, y - 0.5, z], [x, fork, z], w, w * 0.72, S, bark, k);
    const pads = low ? 5 : (near ? 10 : 7);
    const wide = h * (t.kind === 'sakura' ? 0.35 : 0.3);
    o.belly = 0.42;
    o.n = low ? 8 : (near ? 20 : 10);
    o.lobes = low || !near ? 0 : 5;
    for (let i = 0; i < pads; i += 1) {
      const last = i >= pads - 2;
      const b = R(5) * 6.28 + i * 2.4;
      const out = last ? wide * 0.22 : wide * (0.6 + 0.24 * R(50 + i));
      const u = last ? 0.68 + 0.07 * (i - pads + 2) : 0.44 + 0.2 * (i / pads) + 0.06 * R(30 + i);
      const r = wide * (last ? 0.8 : 0.68 + 0.16 * R(60 + i));
      const px = x + Math.cos(b) * out;
      const pz = z + Math.sin(b) * out;
      if (!low && !last && i % 2 === 0) {
        limb(q, [x, fork - 0.2, z], [px, y + h * u, pz], w * 0.6, w * 0.25, 4, bark, k);
      }
      o.spin = b;
      o.seed = seed + i * 31;
      o.drop = 0.34;
      pad(q, px, y + h * u, pz, r, r * 0.8, o);
    }
  }
  const out = [];
  for (const q of L.map.values()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(q.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(q.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(q.col, 3));
    g.setIndex(q.idx);
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, material);
    m.name = 'trees';
    m.castShadow = true;
    m.receiveShadow = !low;
    m.matrixAutoUpdate = false;
    out.push(m);
  }
  return out;
}
