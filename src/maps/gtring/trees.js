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
  /* and what grows by the surveyed ones: a gum's leaves hang and are more
   * grey than green, an oak of the dry hills is nearly black under, a pine of
   * the sands is all crown and no branch, a plane is clipped every winter,
   * and a wood at the foot of a white mountain is straw and rust in autumn,
   * and a valley of maples is on fire */
  gum: [0xd2d693, 0x9db074, 0x66855c, 0x3a5650],
  oak: [0xa3a850, 0x65803c, 0x3f5e38, 0x243f38],
  pine: [0xa9b455, 0x648f45, 0x376741, 0x1f463c],
  plane: [0xcdd66a, 0x93b64c, 0x5a8c48, 0x33604c],
  straw: [0xd9bd72, 0xb0905a, 0x7d6a4c, 0x50503f],
  momiji: [0xffa84a, 0xe8622e, 0xb83a30, 0x6a2a3a],
  icho: [0xffee8c, 0xf8c83c, 0xcf942e, 0x74503a],
};
const TRUNK = {
  matsu: 0x8a5a48, sugi: 0x7c5646, round: 0x6d5448, sakura: 0x5a4148, gum: 0xe2d8c8, oak: 0x5e4c44, pine: 0xa86c50, plane: 0xcfc6ae, straw: 0x6f5c50, momiji: 0x5c464a, icho: 0x6e5a4c,
};
/* Another place's trees: `form` is which of the ones above it is built as,
 * then its paint and its bark, and for a tall one how far up its boughs
 * start, how wide it is for its height and how thick its trunk
 * (../downhill/real/forest.js). */
const FORM = {};
export function addKind(kind, { form, paint, bark, from, wide, stem }) {
  PAINT[kind] = paint;
  TRUNK[kind] = bark;
  FORM[kind] = { form, from, wide, stem };
}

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

/* A ball of twelve corners, or of forty two: what a clump of leaves is cut
 * from. */
const BALLS = [0, 1].map((k) => {
  const g = new THREE.IcosahedronGeometry(1, k);
  const p = g.attributes.position;
  const at = [];
  const idx = [];
  const seen = new Map();
  for (let i = 0; i < p.count; i += 1) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)];
    const key = v.map((c) => Math.round(c * 1000)).join();
    if (!seen.has(key)) {
      seen.set(key, at.length);
      at.push(v);
    }
    idx.push(seen.get(key));
  }
  g.dispose();
  return { at, idx };
});

const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/* The four paints of a tree by how much sky a leaf sees, nought to one. */
const shade = (paint, u) => {
  const v = Math.max(0, Math.min(2.999, (1 - u) * 3));
  const i = Math.floor(v);
  return mix(hue(paint[i]), hue(paint[i + 1]), v - i);
};

/*
 * A CLUMP of leaves: a lump, flat underneath and soft on top, lit as part of
 * the whole crown and not as a thing of its own, with `tufts` sprays of leaf
 * standing out of it. The lump is the mass and the shadow in it; the sprays
 * are what break its edge against the sky, which is where the eye reads
 * leaves. `o` { ball, tufts, blades, size, paint, k, seed, hub, tall, flat },
 * and for leaves that hang, `hang` how much and `slim` how narrow they are.
 * `lie`: how far a leaf bends down onto the lump. Few and large, on a lump of
 * few sides, they stood clear of it, and a tree in shade was a broken pot.
 */
function clump(q, x, y, z, r, o) {
  const { ball, paint, k, hub, seed, hang = 0.18, slim = 0.42, lie = 0 } = o;
  const { at, idx } = BALLS[ball];
  const base = q.n;
  /* how high in the crown the middle of it is: the low ones are in shade */
  const high = Math.max(0, Math.min(1, (y - hub[1]) / o.tall * 0.5 + 0.5));
  const nor = (px, py, pz, dx, dy, dz) => [dx * 0.62 + ((px - hub[0]) / o.tall) * 0.9, dy * 0.55 + 0.22 + ((py - hub[1]) / o.tall) * 0.7, dz * 0.62 + ((pz - hub[2]) / o.tall) * 0.9];
  for (let i = 0; i < at.length; i += 1) {
    const [dx, dy, dz] = at[i];
    const m = r * (0.86 + 0.26 * hash(seed, i, 5));
    const px = x + dx * m;
    const py = y + (dy > 0 ? dy : dy * 0.75) * m * o.flat;
    const pz = z + dz * m;
    vert(q, px, py, pz, ...nor(px, py, pz, dx, dy, dz), shade(paint, 0.12 + 0.34 * high + 0.3 * (dy + 1) * 0.5), k);
  }
  for (const i of idx) {
    q.idx.push(base + i);
  }
  for (let i = 0; i < o.tufts; i += 1) {
    /* spread evenly from the top down to a little under the middle */
    const dy = 1 - ((i + 0.5) / o.tufts) * 1.5;
    const e = Math.sqrt(Math.max(0, 1 - dy * dy));
    const a = i * 2.39996 + seed;
    const dx = Math.cos(a) * e;
    const dz = Math.sin(a) * e;
    const w = hash(seed, i, 9);
    const px = x + dx * r * 0.95;
    const py = y + (dy > 0 ? dy : dy * 0.75) * r * 0.95 * o.flat;
    const pz = z + dz * r * 0.95;
    const n = nor(px, py, pz, dx, dy, dz);
    const lit = Math.max(0, Math.min(1, 0.3 + 0.38 * high + 0.32 * dy + 0.22 * (w - 0.5)));
    const c0 = shade(paint, lit - 0.12);
    const c1 = shade(paint, lit + 0.14);
    /* two directions across the lump: along it, and down it */
    const sx = -Math.sin(a);
    const sz = Math.cos(a);
    const ux = -dx * dy;
    const uy = e;
    const uz = -dz * dy;
    const s = o.size * r * (0.8 + 0.5 * hash(seed, i, 13));
    const turn = hash(seed, i, 17) * 6.28;
    for (let b = 0; b < o.blades; b += 1) {
      /* a leaf: root, two shoulders and a tip, lifted off the lump */
      const t = turn + (b / o.blades) * 6.28318 + 0.5 * (hash(seed + b, i, 19) - 0.5);
      const c = Math.cos(t);
      const v = Math.sin(t);
      const fx = sx * c + ux * v;
      const fy = uy * v - hang;
      const fz = sz * c + uz * v;
      const gx = -sx * v + ux * c;
      const gy = uy * c;
      const gz = -sz * v + uz * c;
      const P = (f, g, l) => [px + (fx * f + gx * g + dx * l) * s, py + (fy * f + gy * g + dy * l) * s, pz + (fz * f + gz * g + dz * l) * s];
      const j = vert(q, ...P(-0.1, 0, 0.1 - lie * 0.4), ...n, c0, k);
      vert(q, ...P(0.5, slim, 0.3 - lie * 0.6), ...n, c1, k);
      vert(q, ...P(1.12, 0, 0.2 - lie), ...n, c1, k * 1.04);
      vert(q, ...P(0.5, -slim, 0.3 - lie * 0.6), ...n, c1, k);
      q.idx.push(j, j + 1, j + 2, j, j + 2, j + 3);
    }
  }
}

/*
 * A SKIRT of boughs, for a cedar: `n` of them round the trunk at one height,
 * each a blade with a ridge, wide at the shoulder and hanging at the tip,
 * over a dark cone that closes the gaps.
 */
function skirt(q, x, y, z, r, h, o) {
  const { n, paint, k, seed, up } = o;
  const base = q.n;
  const m = o.core;
  vert(q, x, y + h * 0.9, z, 0, 1, 0, shade(paint, 0.3 + 0.3 * up), k);
  for (let i = 0; i < m; i += 1) {
    const a = o.spin + (i / m) * 6.28318;
    const c = Math.cos(a);
    const s = Math.sin(a);
    vert(q, x + c * r * 0.66, y - h * 0.06, z + s * r * 0.66, c, 0.35, s, shade(paint, 0.04 + 0.2 * up), k);
    q.idx.push(base, base + 1 + ((i + 1) % m), base + 1 + i);
  }
  for (let i = 0; i < n; i += 1) {
    const w = hash(seed, i, 7);
    const a = o.spin + ((i + 0.5 * (w - 0.5)) / n) * 6.28318;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const l = r * (0.84 + 0.34 * hash(seed, i, 3));
    const wide = (6.28318 * r * 0.62) / n;
    const drop = h * (0.3 + 0.3 * w);
    const lit = 0.34 + 0.34 * up + 0.2 * (hash(seed, i, 21) - 0.5);
    const P = (f, g, d) => [x + c * f - s * g, y + d, z + s * f + c * g];
    const j = vert(q, ...P(r * 0.1, 0, h * 0.72), c * 0.5, 0.9, s * 0.5, shade(paint, lit), k);
    vert(q, ...P(l * 0.6, wide, h * 0.02), c * 0.75 - s * 0.55, 0.4, s * 0.75 + c * 0.55, shade(paint, lit - 0.2), k);
    vert(q, ...P(l * 0.66, 0, h * 0.24), c * 0.8, 0.62, s * 0.8, shade(paint, lit + 0.12), k);
    vert(q, ...P(l * 0.6, -wide, h * 0.02), c * 0.75 + s * 0.55, 0.4, s * 0.75 - c * 0.55, shade(paint, lit - 0.2), k);
    vert(q, ...P(l * 1.06, 0, -drop), c * 0.95, 0.35, s * 0.95, shade(paint, lit + 0.26), k);
    q.idx.push(j, j + 1, j + 2, j, j + 2, j + 3, j + 1, j + 4, j + 2, j + 2, j + 4, j + 3);
  }
}

/* A length of trunk or branch. `strip` is a second colour, up some of its
 * sides: bark that comes away in ribbons. */
function limb(q, a, b, ra, rb, sides, hex, k, strip) {
  const bark = hue(hex);
  const peel = strip === undefined ? bark : hue(strip);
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
    const c = i % 3 === 1 ? peel : bark;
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
    const own = FORM[t.kind] || {};
    const form = own.form || t.kind;
    const k = 0.88 + 0.22 * R(1);
    const o = {
      paint, k, seed, spin: 0, hub: [x, y + h * 0.62, z], tall: h * 0.4, flat: 0.8, ball: near ? 1 : 0, lie: near ? 0 : (low ? 0.75 : 0.6), blades: near ? 3 : 2, tufts: near ? 21 : (low ? (by ? 7 : 3) : 9), size: near ? 0.36 : 0.46, n: 0, core: near ? 8 : 5, up: 0,
    };
    const bark = TRUNK[t.kind];
    const S = low ? 4 : (near ? 7 : 5);
    if (form === 'sugi') {
      const r = h * ((own.wide || 0.15) + 0.045 * R(3));
      const stem = own.stem || 0.022;
      limb(q, [x, y - 0.5, z], [x, y + h * 0.5, z], h * stem + 0.08, h * stem * 0.55, S, bark, k);
      const tiers = low ? (by ? 7 : 5) : (near ? 11 : 7);
      const from = (own.from || 0.12) + 0.07 * R(4);
      for (let i = 0; i < tiers; i += 1) {
        const u = i / tiers;
        const a = R(20 + i) * 6.28;
        const rr = r * ((1 - u) ** 0.8) * (0.88 + 0.26 * R(40 + i)) + h * 0.008;
        const e = r * 0.12 * (1 - u);
        const th = (h * (1 - from)) / tiers;
        o.spin = a;
        o.seed = seed + i * 31;
        o.up = u;
        o.n = Math.max(4, Math.round((low ? (by ? 6 : 4) : (near ? 12 : 7)) * (1 - 0.5 * u)));
        skirt(q, x + Math.cos(a) * e, y + h * (from + (1 - from) * u) + th * 0.2, z + Math.sin(a) * e, rr, th * (i === tiers - 1 ? 0.95 : 1.6), o);
      }
      continue;
    }
    if (form === 'matsu') {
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
        o.flat = 0.46;
        clump(q, px, py, pz, r, o);
      }
      continue;
    }
    if (t.kind === 'gum') {
      /* pale and bare to where it parts in four or five, each arm going its
       * own way up with an elbow in it, and leaves in ragged heads at the end
       * and hung along the last of it: no two at one height, and more sky
       * between them than there is leaf */
      const lean = R(3) * 6.28;
      const e = h * 0.07 * R(4);
      const w = h * 0.021 + 0.09;
      const fork = [x + Math.cos(lean) * e, y + h * (0.24 + 0.13 * R(6)), z + Math.sin(lean) * e];
      limb(q, [x, y - 0.5, z], fork, w * 1.12, w * 0.8, S, bark, k, 0xb08a70);
      const arms = low ? 4 : 5;
      o.ball = 0;
      o.hang = 0.62;
      o.slim = 0.25;
      o.tufts = near ? 19 : (low ? (by ? 6 : 3) : 7);
      o.size = near ? 0.42 : 0.62;
      for (let i = 0; i < arms; i += 1) {
        const a = lean + (i / arms) * 6.28 + 1.0 * (R(20 + i) - 0.5);
        const lone = i === 0;
        const out = h * (lone ? 0.04 : 0.13 + 0.13 * R(30 + i));
        const u = lone ? 0.84 : 0.52 + 0.27 * R(40 + i);
        const tip = [fork[0] + Math.cos(a) * out, y + h * u, fork[2] + Math.sin(a) * out];
        /* the elbow: out first, and then up */
        const f = 0.5 + 0.2 * R(70 + i);
        const elbow = [fork[0] + Math.cos(a + 0.3) * out * f * 1.15, fork[1] + (tip[1] - fork[1]) * f * 0.8, fork[2] + Math.sin(a + 0.3) * out * f * 1.15];
        const sides = low ? 3 : (near ? 5 : 4);
        limb(q, fork, elbow, w * 0.62, w * 0.42, sides, bark, k * 0.98);
        limb(q, elbow, tip, w * 0.42, w * 0.18, sides, bark, k * 0.96);
        const heads = low ? 1 : (near ? 3 : 2);
        for (let j = 0; j < heads; j += 1) {
          const v = R(50 + i * 3 + j);
          const b = a + (j === 1 ? 1.5 : -1.3) + v;
          const m = j ? h * (0.075 + 0.03 * v) : h * 0.012;
          o.seed = seed + i * 31 + j * 7;
          o.flat = 0.62 + 0.4 * R(80 + i * 3 + j);
          clump(q, tip[0] + Math.cos(b) * m, tip[1] + h * (j ? (j === 1 ? -0.055 : 0.05) - 0.03 * v : 0.035), tip[2] + Math.sin(b) * m, h * (low ? 0.125 : (j ? 0.062 : 0.088)) * (0.8 + 0.5 * v), o);
        }
      }
      continue;
    }
    if (t.kind === 'pine') {
      /* a mast of red bark, and a flat topped raft of needles on it */
      const a = R(3) * 6.28;
      const e = h * 0.05 * R(4);
      const w = h * 0.017 + 0.1;
      const knee = [x + Math.cos(a) * e, y + h * 0.42, z + Math.sin(a) * e];
      const head = [x + Math.cos(a) * e * 0.4, y + h * 0.8, z + Math.sin(a) * e * 0.4];
      limb(q, [x, y - 0.5, z], knee, w, w * 0.82, S, bark, k);
      limb(q, knee, head, w * 0.82, w * 0.5, S, bark, k);
      const pads = low ? 4 : (near ? 8 : 6);
      for (let i = 0; i < pads; i += 1) {
        const last = i === pads - 1;
        const b = a + i * 2.4 + R(30 + i) * 0.8;
        const u = last ? 0.93 : 0.71 + 0.15 * (i / pads) + 0.03 * R(35 + i);
        const out = last ? 0 : h * (0.19 - 0.09 * (i / pads)) * (0.8 + 0.4 * R(50 + i));
        const c = [head[0] + Math.cos(b) * out, y + h * u, head[2] + Math.sin(b) * out];
        if (!low && !last) {
          limb(q, [head[0], y + h * (u - 0.09), head[2]], [c[0], c[1] - 0.1, c[2]], w * 0.42, w * 0.18, 4, bark, k * 0.86);
        }
        o.seed = seed + i * 31;
        o.flat = 0.5;
        clump(q, c[0], c[1], c[2], h * (last ? 0.145 : 0.128) * (0.88 + 0.3 * R(60 + i)) * (low ? 1.2 : 1), o);
      }
      continue;
    }
    if (t.kind === 'plane') {
      /* a pale trunk, and a crown the shears have been round: straight up its
       * sides and flat across the top */
      const w = h * 0.024 + 0.1;
      limb(q, [x, y - 0.5, z], [x, y + h * 0.44, z], w, w * 0.8, S, bark, k);
      const tiers = low ? 2 : 3;
      const round = low ? 3 : (near ? 5 : 4);
      for (let i = 0; i < tiers; i += 1) {
        const u = low ? 0.5 + 0.27 * i : 0.42 + 0.19 * i;
        for (let j = 0; j < round; j += 1) {
          const a = seed + i * 0.7 + (j / round) * 6.28;
          o.seed = seed + i * 31 + j * 7;
          o.flat = 0.92;
          clump(q, x + Math.cos(a) * h * 0.135, y + h * u, z + Math.sin(a) * h * 0.135, h * (low ? 0.17 : 0.128), o);
        }
      }
      o.flat = 0.5;
      clump(q, x, y + h * 0.9, z, h * 0.2, o);
      continue;
    }
    if (t.kind === 'oak') {
      /* wider than it is high, and most of it is one dark mass on a trunk
       * that has hardly left the ground when it parts */
      const w = h * 0.045 + 0.08;
      const fork = y + h * 0.24;
      limb(q, [x, y - 0.5, z], [x, low ? y + h * 0.6 : fork, z], w, w * (low ? 0.45 : 0.8), S, bark, k);
      const pads = low ? 5 : (near ? 11 : 8);
      const wide = h * 0.5;
      for (let i = 0; i < pads; i += 1) {
        const last = i === pads - 1;
        const ring = i % 2;
        const b = R(5) * 6.28 + i * 2.4;
        const out = last ? 0 : wide * (ring ? 0.42 : 0.82) * (0.84 + 0.32 * R(50 + i));
        const u = last ? 0.76 : (ring ? 0.64 : 0.46) + 0.08 * (R(30 + i) - 0.5);
        const px = x + Math.cos(b) * out;
        const pz = z + Math.sin(b) * out;
        if (!low && !last && !ring) {
          limb(q, [x, fork - 0.2, z], [px, y + h * u - 0.1, pz], w * 0.56, w * 0.24, 4, bark, k);
        }
        o.seed = seed + i * 31;
        o.flat = 0.66;
        clump(q, px, y + h * u, pz, wide * (last ? 0.56 : 0.45) * (0.86 + 0.3 * R(60 + i)), o);
      }
      continue;
    }
    /* the round heads: cherry and green, and the straw ones */
    const fork = y + h * 0.36;
    const w = h * 0.03 + 0.06;
    /* on Low there are no boughs, and the trunk goes up into the crown, or
     * the crown hangs over it on nothing */
    limb(q, [x, y - 0.5, z], [x, low ? y + h * 0.68 : fork, z], w, w * (low ? 0.4 : 0.72), S, bark, k);
    /* A crown is a big clump on top and smaller ones hung round it, two
     * rings of them, so there are gaps to see branches and sky through. */
    const pads = low ? 5 : (near ? 11 : 7);
    const wide = h * (form === 'sakura' ? 0.35 : own.wide || 0.3);
    for (let i = 0; i < pads; i += 1) {
      const last = i === pads - 1;
      const ring = i % 2;
      const b = R(5) * 6.28 + i * 2.4;
      const out = last ? wide * 0.08 : wide * (ring ? 0.5 : 0.84) * (0.86 + 0.28 * R(50 + i));
      const u = last ? 0.79 : (ring ? 0.67 : 0.5) + 0.09 * (R(30 + i) - 0.5);
      const r = wide * (last ? 0.62 : (ring ? 0.56 : 0.5) * (0.84 + 0.36 * R(60 + i)));
      const px = x + Math.cos(b) * out;
      const pz = z + Math.sin(b) * out;
      if (!low && !last && !ring) {
        limb(q, [x, fork - 0.2, z], [px, y + h * u, pz], w * 0.6, w * 0.25, 4, bark, k);
      }
      o.seed = seed + i * 31;
      clump(q, px, y + h * u, pz, r, o);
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
