/*
 * forest.js: the trees of a real track, each where a laser found one and as
 * tall as it found it.
 *
 * NEAR THE LENS a tree is one of ../foliage.js's, two shapes of each kind
 * drawn many at a time, with every bough on it inside CLOSE and fewer past
 * that. The lists are written again when the lens has gone STEP metres.
 *
 * PAST NEAR it is one card that turns to the eye with a whole tree drawn on
 * it, all of a square's in one draw. A card whose detailed tree is standing
 * folds to nothing in the vertex shader: it knows where its own foot is, and
 * where the lens was when the lists were last written, so one of the two is
 * always drawn and never both.
 *
 * The far shadow map is drawn from plain outlines (../light.js followed),
 * one for every tree there is, and nothing else ever sees them.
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
import { cutOf, farCard, farHue, foliagePaint, shadeShape, treeShape } from '../foliage.js';
import { fleckMesh } from '../light.js';
import { added, unpack } from './course.js';

/* A square of plain trees to a mesh: a plot is cut in no more than so many. */
const SQUARE = 160;
const SQUARES = 26;
const CLOSE = { low: 16, medium: 20, high: 25 };
const NEAR = { low: 20, medium: 55, high: 72 };
const STEP = 5;
/* On Low, the trees of a square further off than this have no stems: they
 * stand in front of each other there, and each is painted. */
const BARE = 90;
/* How far off one still throws a shadow into the near map (../light.js). */
const SHADE = 54;
/* The height the near ones are modelled at. */
const TALL = 20;

/* A forest's trees grow up to the light, bare to a third of their height; one
 * in the open has boughs to the ground. */
export const KINDS = {
  spruce: { form: 'sugi', paint: [0x7fa653, 0x3f7a4c, 0x265648, 0x183a3c], bark: 0x7a5c4c, from: 0.3, wide: 0.105, stem: 0.012 },
  fir: { form: 'sugi', paint: [0x8db45a, 0x4a8650, 0x2b6049, 0x1a3f40], bark: 0x7a5c4c, from: 0.05, wide: 0.15, stem: 0.012 },
  larch: { form: 'sugi', paint: [0xf0c458, 0xd89c3a, 0xa8743a, 0x6a4c3c], bark: 0x84604c, from: 0.22, wide: 0.12, stem: 0.013 },
  beech: { form: 'round', paint: [0xb8d05a, 0x7aac4a, 0x44804a, 0x285448], bark: 0x7c746c, wide: 0.3 },
  maple: { form: 'round', paint: [0xf8b84a, 0xe07a34, 0xb0483a, 0x643444], bark: 0x6c5a50, wide: 0.3, maple: true },
  birch: { form: 'round', paint: [0xe6d862, 0xb8b84c, 0x7a9446, 0x465e44], bark: 0xd8d2c6, wide: 0.24 },
  pine: { form: 'sugi', paint: [0x86b45c, 0x3a7c52, 0x285c4a, 0x1a3c40], bark: 0x7a5240, from: 0.1, wide: 0.184, stem: 0.017 },
  palepine: { form: 'sugi', paint: [0xa6c864, 0x5c9456, 0x386c4a, 0x204640], bark: 0x7a5240, from: 0.1, wide: 0.184, stem: 0.017 },
  goldpine: { form: 'sugi', paint: [0xf6cc5c, 0xe0a03c, 0xb0743a, 0x6c4840], bark: 0x7a5240, from: 0.12, wide: 0.176, stem: 0.017 },
  blossom: { form: 'round', paint: [0xffe4ea, 0xf8b8cc, 0xd888a8, 0x8a5478], bark: 0x5c4038, wide: 0.29, maple: true },
  cane: { form: 'clump', paint: [0xb4cc62, 0x6ea04a, 0x447848, 0x285046], bark: 0x6a8a4a, wide: 0.5 },
  canepale: { form: 'clump', paint: [0xd2dc78, 0x9cbc56, 0x5e8c4a, 0x32584a], bark: 0x6a8a4a, wide: 0.5 },
  vine: { form: 'clump', paint: [0xa8c45e, 0x5e944c, 0x3c6c48, 0x264a44], bark: 0x64544a, wide: 1.2 },
  oak: { form: 'round', paint: [0xa8b852, 0x6e8c44, 0x466640, 0x2c483e], bark: 0x64544a, wide: 0.36 },
  /* and what grows by the sea, where the surfers are (../../surf/shore.js) */
  jungle: { form: 'round', paint: [0xa6d05c, 0x549e54, 0x2e704a, 0x18443e], bark: 0x7c6a58, wide: 0.36 },
  junglelit: { form: 'round', paint: [0xcce46c, 0x86bc58, 0x4a8a4c, 0x265646], bark: 0x8a745c, wide: 0.38 },
  jungledeep: { form: 'round', paint: [0x7cb254, 0x3a824e, 0x225846, 0x13383a], bark: 0x64544a, wide: 0.34 },
  ironwood: { form: 'sugi', paint: [0x86aa5a, 0x44744e, 0x2c5644, 0x1a3a3c], bark: 0x7a5c4c, from: 0.08, wide: 0.13, stem: 0.013 },
  stonepine: { form: 'round', paint: [0x90b45a, 0x4a7e4e, 0x2e5c48, 0x1c3e40], bark: 0x84543c, wide: 0.38 },
  gum: { form: 'round', paint: [0xb6c67c, 0x7a9660, 0x4e7052, 0x2e4a46], bark: 0xd8cdb8, wide: 0.3 },
  thorn: { form: 'round', paint: [0x88a45a, 0x54744a, 0x385642, 0x24403c], bark: 0x5c4c46, wide: 0.44 },
  bushjungle: { form: 'clump', paint: [0xb0d862, 0x5ea654, 0x32764a, 0x1c4a40], bark: 0x64544a, wide: 0.9 },
  bushgorse: { form: 'clump', paint: [0xf4cc3c, 0xb6a438, 0x56703c, 0x2c4638], bark: 0x64544a, wide: 0.9 },
  bushgum: { form: 'clump', paint: [0xa8bc6c, 0x6a8a58, 0x44664c, 0x2a4642], bark: 0x64544a, wide: 0.9 },
};

const hue = (hex) => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};
/* The outlines the far shadow is cast from: rings of [height, reach] from
 * the hem up, and one at the top for a tip. */
const PLAIN = {
  sugi: (from) => ({ n: 5, rings: [[from, 0.95], [from + (1 - from) * 0.45, 0.62], [1, 0.02]] }),
  clump: () => ({ n: 5, rings: [[0.02, 0.6], [0.5, 1], [0.96, 0.4]] }),
  round: () => ({ n: 5, rings: [[0.32, 0.6], [0.64, 1.1], [0.98, 0.24]] }),
};

/* The hash the trees are told apart by: not Math.sin, because where a trunk
 * is solid depends on it. */
const hash = (a, b) => {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/*
 * The trees of `course`, [{ kind, x, y, z, h, spin, share }]: as measured,
 * less what stands in the way of the bike. `woods(t, roll)` is the place's
 * own: which kind one is, or null for none.
 */
export function treesOf(course, ground, woods) {
  const D = course.spec.data;
  const x = added(unpack(D.treeX, D.trees));
  const z = added(unpack(D.treeZ, D.trees));
  const h = unpack(D.treeH, D.trees);
  const out = [];
  const nr = {};
  for (let i = 0; i < D.trees; i += 1) {
    const t = {
      kind: '', x: x[i] / 5, y: 0, z: z[i] / 5, h: h[i] / 5, spin: hash(i, 3) * 6.28318, share: 1, s: -1, off: 99,
    };
    if (ground.find(t.x, t.z, nr)) {
      t.s = nr.s;
      t.off = Math.abs(nr.d) - nr.half;
      if (t.off < 0.55) {
        continue;
      }
    }
    t.y = ground.land(t.x, t.z);
    t.kind = woods(t, hash(i, 7));
    if (t.kind) {
      out.push(t);
    }
  }
  return out;
}

/* A tree whose boughs hang in the riders' way: somewhere under its crown is
 * trail, with less than CLEAR between the two. */
const CLEAR = 2.75;
const ROUND = [[1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071], [0, -1], [0.7071, -0.7071]];
export function overhangs(course, ground, t) {
  const k = KINDS[t.kind];
  const sugi = k.form === 'sugi';
  const c = t.h * k.wide * (sugi ? 0.6 : 0.8) + 0.15;
  const mid = t.y + (sugi ? t.h * k.from + c : t.h * 0.42 + c * 0.6);
  const nr = {};
  for (let r = 0.25; r < 1; r += 0.12) {
    const low = mid - c * Math.sqrt(1 - r * r) - CLEAR;
    for (const [x, z] of ROUND) {
      if (ground.find(t.x + x * r * c, t.z + z * r * c, nr) && Math.abs(nr.d) < nr.half && low < course.rideH(nr.s)) {
        return true;
      }
    }
  }
  return false;
}

/* Each a solid: a trunk to where its boughs start, and the thick of its
 * crown. A quad goes between any two and into neither. */
export function treeSolids(B, trees) {
  for (const t of trees) {
    const k = KINDS[t.kind];
    const r = t.h * (k.stem || 0.014) + 0.1;
    if (k.form === 'sugi') {
      const c = t.h * k.wide * 0.6;
      const from = t.h * k.from;
      B.cap('dhBark', [t.x, t.y - 0.3, t.z], [t.x, t.y + Math.max(from + c, 1), t.z], r, { kind: 'tree', name: 'trunk', draw: false });
      B.cap('dhPine', [t.x, t.y + from + c, t.z], [t.x, t.y + t.h * 0.74, t.z], c, { kind: 'canopy', name: 'tree', draw: false });
    } else {
      const c = t.h * k.wide * 0.8;
      B.cap('dhBark', [t.x, t.y - 0.3, t.z], [t.x, t.y + t.h * 0.45, t.z], r, { kind: 'tree', name: 'trunk', draw: false });
      B.cap('dhPine', [t.x, t.y + t.h * 0.42 + c * 0.6, t.z], [t.x, t.y + t.h * 0.97 - c, t.z], c, { kind: 'canopy', name: 'tree', draw: false });
    }
  }
}

/* How much wider or thinner than its kind one is, where it says. */
const girth = (t) => (t.r ? t.r / (t.h * KINDS[t.kind].wide * 1.36) : 1);

function plainInto(q, t) {
  const k = KINDS[t.kind];
  const { n, rings } = PLAIN[k.form](Math.min(0.5, k.from || 0));
  const wide = t.h * k.wide * 1.12 * girth(t);
  const tops = rings.length - 1;
  rings.forEach(([u, r], j) => {
    const tip = j === tops && k.form === 'sugi';
    for (let i = 0; i < (tip ? 1 : n); i += 1) {
      const a = t.spin + ((i + (j % 2) * 0.5) / n) * 6.28318;
      q.pos.push(t.x + (tip ? 0 : Math.cos(a) * r * wide), t.y + u * t.h, t.z + (tip ? 0 : Math.sin(a) * r * wide));
    }
  });
  for (let j = 0; j < tops; j += 1) {
    const at = q.n + j * n;
    for (let i = 0; i < n; i += 1) {
      const e = (i + 1) % n;
      if (j + 1 === tops && k.form === 'sugi') {
        q.idx.push(at + i, at + n, at + e);
      } else {
        q.idx.push(at + i, at + n + i, at + e, at + e, at + n + i, at + n + e);
      }
    }
  }
  q.n += tops * n + (k.form === 'sugi' ? 1 : n);
}

/*
 * Returns { group, near (what throws a near shadow), frame(camera position),
 * stats(), dispose }. `tier` is low,
 * medium or high, and `wear` is told the light (../foliage.js) before any of
 * it is drawn.
 */
export function forestMeshes(list, { low, tier, leaves, near: part = 1 }) {
  const eye = { value: new THREE.Vector3(1e6, 1e6, 0) };
  const paint = foliagePaint({ low, eye });
  const leaf = paint.near;
  const group = new THREE.Group();
  group.name = 'woods';
  /* the season is the place's own: `leaves` is { oak: [four paints], ... } */
  const look = {};
  for (const [kind, k] of Object.entries(KINDS)) {
    look[kind] = { stem: 0.014, from: 0.3, ...k, rgb: ((leaves && leaves[kind]) || k.paint).map(hue), bark: hue(k.bark) };
  }

  /* THE FAR ONES */
  const squares = new Map();
  let wide = SQUARE;
  const cut = (w) => new Set(list.map((t) => `${Math.floor(t.x / w)},${Math.floor(t.z / w)}`)).size;
  while (cut(wide) > SQUARES * (low ? 1 : 1.6)) {
    wide *= 1.2;
  }
  for (const t of list) {
    const key = `${Math.floor(t.x / wide)},${Math.floor(t.z / wide)}`;
    if (!squares.has(key)) {
      squares.set(key, []);
    }
    squares.get(key).push(t);
  }
  const card = farCard(low);
  const far = [];
  const outline = new THREE.MeshBasicMaterial();
  outline.name = 'treeOutline';
  for (const some of squares.values()) {
    const put = new Float32Array(some.length * 12);
    const box = new THREE.Box3();
    const at = new THREE.Vector3();
    some.forEach((t, i) => {
      const k = look[t.kind];
      const roll = hash(Math.round(t.x * 9), Math.round(t.z * 9));
      /* a clump is the crown of a card whose foot is so far under it */
      const tall = k.form === 'clump' ? t.h / 0.62 : t.h;
      put.set([t.x, t.y - (k.form === 'clump' ? tall * 0.36 : 0.1), t.z, tall, ...farHue(k, hash(Math.round(t.x * 7), 5)), roll, ...cutOf(k, t.h, hash(i, 31), girth(t))], i * 12);
      box.expandByPoint(at.set(t.x - t.h * 0.3, t.y, t.z - t.h * 0.3));
      box.expandByPoint(at.set(t.x + t.h * 0.3, t.y + t.h, t.z + t.h * 0.3));
    });
    const g = new THREE.InstancedBufferGeometry();
    g.setIndex(card.index);
    for (const [k, a] of Object.entries(card.attributes)) {
      g.setAttribute(k, a);
    }
    const buf = new THREE.InstancedInterleavedBuffer(put, 12);
    g.setAttribute('dhPut', new THREE.InterleavedBufferAttribute(buf, 4, 0));
    g.setAttribute('dhHue', new THREE.InterleavedBufferAttribute(buf, 4, 4));
    g.setAttribute('dhCut', new THREE.InterleavedBufferAttribute(buf, 4, 8));
    g.instanceCount = some.length;
    g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(g, paint.far);
    /* `boards` is a name the far shadow passes over */
    m.name = 'trees boards';
    m.receiveShadow = !low;
    m.castShadow = false;
    m.matrixAutoUpdate = false;
    group.add(m);
    far.push({ m, x: g.boundingSphere.center.x, z: g.boundingSphere.center.z, r: g.boundingSphere.radius, d: 0 });
    const q = { pos: [], idx: [], n: 0 };
    some.forEach((t) => plainInto(q, t));
    const f = new THREE.BufferGeometry();
    f.setAttribute('position', new THREE.Float32BufferAttribute(q.pos, 3));
    f.setIndex(q.n > 65535 ? new THREE.Uint32BufferAttribute(q.idx, 1) : new THREE.Uint16BufferAttribute(q.idx, 1));
    f.computeBoundingSphere();
    const e = new THREE.Mesh(f, outline);
    e.name = 'trees outline';
    e.visible = false;
    e.matrixAutoUpdate = false;
    group.add(e);
  }

  /* THE DETAILED ONES */
  const close = CLOSE[tier];
  /* a hill that is all woods brings its detailed ones in a little later */
  const near = NEAR[tier] * part;
  eye.value.z = near;
  const lots = [];
  const shades = [];
  /* the most of a kind that ever stand round one place, by the square */
  const grid = new Map();
  const CELL = 32;
  for (const t of list) {
    const key = Math.floor(t.x / CELL) * 65536 + Math.floor(t.z / CELL);
    let c = grid.get(key);
    if (!c) {
      c = [];
      grid.set(key, c);
    }
    c.push(t);
  }
  const reach = Math.ceil(near / CELL);
  /* a kind there is plenty of comes in two shapes, and one there is little
   * of in one: each shape is a draw of its own, and two again up close */
  const plenty = {};
  for (const t of list) {
    plenty[t.kind] = (plenty[t.kind] || 0) + 1;
  }
  const shapeOf = (t) => (plenty[t.kind] > list.length * 0.22 ? t.spin * 100 & 1 : 0);
  for (const kind of Object.keys(plenty)) {
    for (let shape = 0; shape < 2; shape += 1) {
      const mine = list.filter((t) => t.kind === kind && shapeOf(t) === shape);
      if (!mine.length) {
        continue;
      }
      const count = new Map();
      for (const t of mine) {
        const key = Math.floor(t.x / CELL) * 65536 + Math.floor(t.z / CELL);
        count.set(key, (count.get(key) || 0) + 1);
      }
      let most = 0;
      for (const key of count.keys()) {
        let n = 0;
        for (let i = -reach; i <= reach; i += 1) {
          for (let j = -reach; j <= reach; j += 1) {
            n += count.get(key + i * 65536 + j) || 0;
          }
        }
        most = Math.max(most, n);
      }
      for (const fine of low ? [false] : [true, false]) {
        const g = treeShape({ ...look[kind], seed: [101, 733][shape] }, TALL, fine);
        const m = new THREE.InstancedMesh(g, leaf, fine ? Math.min(most, 400) : most);
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        m.count = 0;
        m.name = 'trees';
        m.renderOrder = fine ? 0.1 : 0.2;
        m.frustumCulled = false;
        m.castShadow = false;
        m.matrixAutoUpdate = false;
        m.visible = false;
        group.add(m);
        lots.push({ kind, shape, fine, m, tris: g.index.count / 3 });
      }
      if (paint.depth) {
        /* what throws its shadow, and is in no picture itself: there are none
         * of it but while the shadow is drawn */
        const g = shadeShape({ ...look[kind], seed: [101, 733][shape] }, TALL);
        const m = new THREE.InstancedMesh(g, leaf, Math.min(most, 400));
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        m.count = 0;
        m.name = 'tree shades boards';
        m.frustumCulled = false;
        m.castShadow = true;
        m.customDepthMaterial = paint.depth;
        m.matrixAutoUpdate = false;
        m.visible = false;
        const q = { kind, shape, m, n: 0 };
        m.onBeforeShadow = () => {
          m.count = q.n;
        };
        m.onAfterShadow = () => {
          m.count = 0;
        };
        group.add(m);
        shades.push(q);
      }
    }
  }
  /* and where the sun comes down between them, straight after them */
  const sunAt = { value: new THREE.Vector3(0, 1, 0) };
  const flecks = shades.length ? fleckMesh(sunAt, leaf) : null;
  if (flecks) {
    group.add(flecks);
  }
  const of = (t, fine) => {
    const shape = shapeOf(t);
    for (let i = 0; i < lots.length; i += 1) {
      const q = lots[i];
      if (q.kind === t.kind && q.shape === shape && q.fine === fine) {
        return q.m;
      }
    }
    return null;
  };
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0);
  const P = new THREE.Vector3();
  const S = new THREE.Vector3();
  for (const t of list) {
    const k = t.h / TALL;
    /* one that was given its reach is as wide as that */
    const w = girth(t);
    t.m = M.compose(P.set(t.x, t.y, t.z), Q.setFromAxisAngle(UP, t.spin), S.set(k * w, k, k * w)).toArray(new Float32Array(16));
    t.far = of(t, false);
    t.close = low ? t.far : of(t, true);
    t.shade = shades.find((q) => q.kind === t.kind && q.shape === shapeOf(t)) || null;
  }
  const round = [];
  const byD = (a, b) => a.d - b.d;
  let lx = Infinity;
  let lz = Infinity;
  return {
    group,
    wear(light, scene) {
      sunAt.value = light.uniforms.uDhSun.value;
      paint.wear(light, scene);
    },
    relight: paint.relight,
    frame(at, now = 0) {
      paint.time.value = (now / 1000) % 3600;
      if ((at.x - lx) * (at.x - lx) + (at.z - lz) * (at.z - lz) < STEP * STEP) {
        return;
      }
      lx = at.x;
      lz = at.z;
      for (let i = 0; i < lots.length; i += 1) {
        lots[i].m.count = 0;
      }
      for (let i = 0; i < shades.length; i += 1) {
        shades[i].n = 0;
      }
      const ci = Math.floor(lx / CELL);
      const cj = Math.floor(lz / CELL);
      for (let i = ci - reach; i <= ci + reach; i += 1) {
        for (let j = cj - reach; j <= cj + reach; j += 1) {
          const c = grid.get(i * 65536 + j);
          for (let k = 0; c && k < c.length; k += 1) {
            const t = c[k];
            const d2 = (t.x - lx) * (t.x - lx) + (t.z - lz) * (t.z - lz);
            if (d2 < near * near) {
              t.d = d2;
              round.push(t);
            }
          }
        }
      }
      /* THE NEAREST FIRST, in each lot and square by square: what is behind a
       * tree is then refused before it is painted. All of it after what the
       * track is built of, and before the ground. */
      round.sort(byD);
      for (let i = 0; i < round.length; i += 1) {
        const t = round[i];
        let m = t.d < close * close ? t.close : t.far;
        if (m.count >= m.instanceMatrix.count) {
          m = t.far;
        }
        m.instanceMatrix.array.set(t.m, m.count * 16);
        m.count += 1;
        const q = t.shade;
        if (q && t.d < SHADE * SHADE && q.n < q.m.instanceMatrix.count) {
          q.m.instanceMatrix.array.set(t.m, q.n * 16);
          q.n += 1;
        }
      }
      round.length = 0;
      let any = 0;
      for (let i = 0; i < shades.length; i += 1) {
        const { m, n } = shades[i];
        any += n;
        m.visible = n > 0;
        m.instanceMatrix.clearUpdateRanges();
        m.instanceMatrix.addUpdateRange(0, n * 16);
        m.instanceMatrix.needsUpdate = n > 0;
      }
      if (flecks) {
        flecks.visible = any > 0;
      }
      for (let i = 0; i < far.length; i += 1) {
        const q = far[i];
        q.d = (q.x - lx) * (q.x - lx) + (q.z - lz) * (q.z - lz);
      }
      far.sort(byD);
      for (let i = 0; low && i < far.length; i += 1) {
        const q = far[i];
        /* the stems are the first six corners of a card's list */
        q.m.geometry.setDrawRange(Math.sqrt(q.d) - q.r > BARE ? 6 : 0, Infinity);
      }
      for (let i = 0; i < far.length; i += 1) {
        far[i].m.renderOrder = 0.3 + i * 0.001;
      }
      for (let i = 0; i < lots.length; i += 1) {
        const { m } = lots[i];
        m.visible = m.count > 0;
        m.instanceMatrix.clearUpdateRanges();
        m.instanceMatrix.addUpdateRange(0, m.count * 16);
        m.instanceMatrix.needsUpdate = m.count > 0;
      }
      eye.value.x = lx;
      eye.value.y = lz;
    },
    stats: () => ({ trees: list.length, near: lots.reduce((n, q) => n + q.m.count, 0), triangles: lots.reduce((n, q) => n + q.m.count * q.tris, 0) }),
    dispose() {
      for (const q of [...lots, ...shades]) {
        q.m.geometry.dispose();
        q.m.dispose();
      }
      for (const m of group.children) {
        if (!m.isInstancedMesh) {
          m.geometry.dispose();
        }
      }
      if (flecks) {
        flecks.userData.dispose();
        flecks.dispose();
      }
      card.dispose();
      outline.dispose();
      paint.dispose();
    },
  };
}
