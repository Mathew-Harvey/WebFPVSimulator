/*
 * forest.js: the trees of a real track, each where a laser found one and as
 * tall as it found it.
 *
 * NEAR THE LENS a tree is one of ../../gtring/trees.js's, two shapes of each
 * kind drawn many at a time, with every bough on it inside CLOSE and fewer
 * past that. The lists are written again when the lens has gone STEP metres.
 *
 * PAST NEAR it is two dozen flat colours in the same outline, all of a
 * square's in one mesh. A plain tree whose detailed one is standing folds to
 * nothing in the vertex shader: it knows where its own foot is, and where
 * the lens was when the lists were last written, so one of the two is always
 * drawn and never both.
 *
 * The far shadow map is drawn from the plain ones (../light.js followed),
 * which is every tree there is: that map knows nothing of the folding.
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
import { addKind, treeMeshes } from '../../gtring/trees.js';
import { added, unpack } from './course.js';

/* A square of plain trees to a mesh: a plot is cut in no more than so many. */
const SQUARE = 160;
const SQUARES = 26;
const CLOSE = { low: 16, medium: 24, high: 32 };
const NEAR = { low: 55, medium: 85, high: 130 };
const STEP = 5;
/* Past which the plain ones are plainer still. */
const FEW = 330;
/* The height the near ones are modelled at. */
const TALL = 20;

/* A forest's trees grow up to the light, bare to a third of their height; one
 * in the open has boughs to the ground. */
const KINDS = {
  spruce: { form: 'sugi', paint: [0x7fa653, 0x3f7a4c, 0x265648, 0x183a3c], bark: 0x7a5c4c, from: 0.3, wide: 0.105, stem: 0.012 },
  fir: { form: 'sugi', paint: [0x8db45a, 0x4a8650, 0x2b6049, 0x1a3f40], bark: 0x7a5c4c, from: 0.05, wide: 0.15, stem: 0.012 },
  larch: { form: 'sugi', paint: [0xf0c458, 0xd89c3a, 0xa8743a, 0x6a4c3c], bark: 0x84604c, from: 0.22, wide: 0.12, stem: 0.013 },
  beech: { form: 'round', paint: [0xb8d05a, 0x7aac4a, 0x44804a, 0x285448], bark: 0x7c746c, wide: 0.3 },
  maple: { form: 'round', paint: [0xf8b84a, 0xe07a34, 0xb0483a, 0x643444], bark: 0x6c5a50, wide: 0.3 },
  birch: { form: 'round', paint: [0xe6d862, 0xb8b84c, 0x7a9446, 0x465e44], bark: 0xd8d2c6, wide: 0.24 },
  oak: { form: 'round', paint: [0xa8b852, 0x6e8c44, 0x466640, 0x2c483e], bark: 0x64544a, wide: 0.36 },
};
for (const [k, v] of Object.entries(KINDS)) {
  addKind(k, v);
}

const hue = (hex) => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};
/* The plain ones: rings of [height, reach, which of its paints] from the hem
 * up, and one at the top for a tip. */
const PLAIN = {
  sugi: (from) => ({ n: 5, rings: [[from, 1.0, 3], [from + (1 - from) * 0.36, 0.62, 1], [from + (1 - from) * 0.38, 0.8, 2], [1, 0.02, 0]] }),
  round: () => ({ n: 6, rings: [[0.28, 0.42, 3], [0.46, 1.1, 2], [0.74, 0.98, 1], [0.98, 0.24, 0]] }),
};

/* On Low, one ring the fewer: a wood's outline is its tips. */
const PLAINER = {
  sugi: (from) => ({ n: 5, rings: [[from, 0.95, 3], [from + (1 - from) * 0.45, 0.62, 1], [1, 0.02, 0]] }),
  round: () => ({ n: 5, rings: [[0.32, 0.6, 3], [0.64, 1.1, 1], [0.98, 0.24, 0]] }),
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

function plainInto(q, t, low) {
  const k = KINDS[t.kind];
  const P = (low ? PLAINER : PLAIN)[k.form](Math.min(0.5, k.from || 0));
  const { n } = P;
  const base = q.n;
  const wide = t.h * k.wide * 1.12;
  const shade = 0.88 + 0.24 * hash(Math.round(t.x * 9), Math.round(t.z * 9));
  const tops = P.rings.length - 1;
  P.rings.forEach(([u, r, c], j) => {
    const tip = j === tops && k.form === 'sugi';
    const [cr, cg, cb] = k.rgb[c];
    const m = tip ? 1 : n;
    for (let i = 0; i < m; i += 1) {
      const a = t.spin + ((i + (j % 2) * 0.5) / n) * 6.28318;
      const cx = Math.cos(a);
      const cz = Math.sin(a);
      q.pos.push(t.x + (tip ? 0 : cx * r * wide), t.y + u * t.h, t.z + (tip ? 0 : cz * r * wide));
      const up = k.form === 'sugi' ? 0.35 + j * 0.1 : -0.5 + j * 0.6;
      const l = 127 / Math.sqrt(1 + up * up);
      q.nor.push(Math.round(cx * l), Math.round(up * l), Math.round(cz * l), 0);
      q.col.push(Math.min(255, cr * shade * 255), Math.min(255, cg * shade * 255), Math.min(255, cb * shade * 255), 255);
      q.foot.push(t.x, t.z);
    }
  });
  let at = base;
  for (let j = 0; j < tops; j += 1) {
    const tip = j + 1 === tops && k.form === 'sugi';
    for (let i = 0; i < n; i += 1) {
      const e = (i + 1) % n;
      if (tip) {
        q.idx.push(at + i, at + n, at + e);
        q.few.push(base + i, at + n, base + e);
      } else {
        q.idx.push(at + i, at + n + i, at + e, at + e, at + n + i, at + n + e);
        if (k.form !== 'sugi') {
          /* the widest ring to the top, and the hem to it */
          const [a, b] = j === 0 ? [0, 1] : [1, tops];
          if (j < 2) {
            const [u, v] = [base + a * n, base + b * n];
            q.few.push(u + i, v + i, u + e, u + e, v + i, v + e);
          }
        }
      }
    }
    at += n;
  }
  q.n = base + tops * n + (k.form === 'sugi' ? 1 : n);
}

/* `plain`, told to fold away where the detailed ones stand. */
function folding(m, u) {
  const was = m.onBeforeCompile;
  const user = was && 'comicUser' in was ? was.comicUser : was;
  m.onBeforeCompile = function dhFold(shader, r) {
    if (user) {
      user.call(this, shader, r);
    }
    shader.uniforms.uRlEye = u;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 dhFoot;\nuniform vec3 uRlEye;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  if ( distance( dhFoot, uRlEye.xy ) < uRlEye.z ) transformed = vec3( dhFoot.x, -900.0, dhFoot.y );`);
  };
  m.customProgramCacheKey = () => 'dhFold';
  return m;
}

/*
 * Returns { group, near (what throws a near shadow), frame(camera position),
 * stats(), dispose }. `cel` paints them; `tier` low, medium or high.
 */
export function forestMeshes(list, cel, { low, tier, leaves, near: part = 1 }) {
  const paint = () => cel({
    color: 0xffffff, vertexColors: true, bands: 2, tint: 0x40586e, cache: false,
  });
  const leaf = paint();
  leaf.name = 'dhLeaf';
  const eye = { value: new THREE.Vector3(1e6, 1e6, 0) };
  const flat = folding(paint(), eye);
  flat.name = 'dhLeafFar';
  const group = new THREE.Group();
  group.name = 'woods';
  /* the season is the place's own: `leaves` is { oak: [four paints], ... } */
  for (const [kind, k] of Object.entries(KINDS)) {
    const own = (leaves && leaves[kind]) || k.paint;
    k.rgb = own.map(hue);
    addKind(kind, { ...k, paint: own });
  }

  /* THE PLAIN ONES */
  const squares = new Map();
  let wide = SQUARE;
  const cut = (w) => new Set(list.map((t) => `${Math.floor(t.x / w)},${Math.floor(t.z / w)}`)).size;
  while (cut(wide) > SQUARES * (low ? 1 : 1.6)) {
    wide *= 1.2;
  }
  for (const t of list) {
    const key = `${Math.floor(t.x / wide)},${Math.floor(t.z / wide)}`;
    let q = squares.get(key);
    if (!q) {
      q = { pos: [], nor: [], col: [], foot: [], idx: [], few: [], n: 0 };
      squares.set(key, q);
    }
    plainInto(q, t, low);
  }
  const far = [];
  for (const q of squares.values()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(q.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(q.nor), 4, true));
    g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(q.col), 4, true));
    g.setAttribute('dhFoot', new THREE.Float32BufferAttribute(q.foot, 2));
    g.setIndex(q.n > 65535 ? new THREE.Uint32BufferAttribute(q.idx, 1) : new THREE.Uint16BufferAttribute(q.idx, 1));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, flat);
    m.name = 'trees far';
    m.receiveShadow = !low;
    m.castShadow = false;
    m.matrixAutoUpdate = false;
    group.add(m);
    /* a long way off, the same corners and a third of the faces */
    const f = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(g.attributes)) {
      f.setAttribute(k, a);
    }
    f.setIndex(q.n > 65535 ? new THREE.Uint32BufferAttribute(q.few, 1) : new THREE.Uint16BufferAttribute(q.few, 1));
    f.boundingSphere = g.boundingSphere;
    const e = m.clone();
    e.geometry = f;
    e.visible = false;
    group.add(e);
    const c = g.boundingSphere;
    far.push({ m, e, x: c.center.x, z: c.center.z, r: c.radius * 0.7 });
  }

  /* THE DETAILED ONES */
  const close = CLOSE[tier];
  /* a hill that is all woods brings its detailed ones in a little later */
  const near = NEAR[tier] * part;
  eye.value.z = near;
  const lots = [];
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
        const g = treeMeshes([{
          kind, x: 0, y: 0, z: 0, h: TALL, near: low ? true : fine, seed: [101, 733][shape],
        }], leaf, low)[0].geometry;
        const m = new THREE.InstancedMesh(g, leaf, fine ? Math.min(most, 400) : most);
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        m.count = 0;
        m.name = 'trees';
        m.frustumCulled = false;
        m.castShadow = !low;
        m.receiveShadow = !low;
        m.matrixAutoUpdate = false;
        m.visible = false;
        group.add(m);
        lots.push({ kind, shape, fine, m, tris: g.index.count / 3 });
      }
    }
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
    t.m = M.compose(P.set(t.x, t.y, t.z), Q.setFromAxisAngle(UP, t.spin), S.set(k, k, k)).toArray(new Float32Array(16));
    t.far = of(t, false);
    t.close = low ? t.far : of(t, true);
  }
  let lx = Infinity;
  let lz = Infinity;
  return {
    group,
    materials: [leaf, flat],
    frame(at) {
      if ((at.x - lx) * (at.x - lx) + (at.z - lz) * (at.z - lz) < STEP * STEP) {
        return;
      }
      lx = at.x;
      lz = at.z;
      for (let i = 0; i < far.length; i += 1) {
        const q = far[i];
        const off = Math.sqrt((q.x - lx) * (q.x - lx) + (q.z - lz) * (q.z - lz)) - q.r > FEW;
        q.m.visible = !off;
        q.e.visible = off;
      }
      for (let i = 0; i < lots.length; i += 1) {
        lots[i].m.count = 0;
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
              let m = d2 < close * close ? t.close : t.far;
              if (m.count >= m.instanceMatrix.count) {
                m = t.far;
              }
              m.instanceMatrix.array.set(t.m, m.count * 16);
              m.count += 1;
            }
          }
        }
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
      for (const q of lots) {
        q.m.geometry.dispose();
        q.m.dispose();
      }
      for (const q of far) {
        q.m.geometry.dispose();
        q.e.geometry.dispose();
      }
      leaf.dispose();
      flat.dispose();
    },
  };
}
