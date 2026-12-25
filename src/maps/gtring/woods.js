/*
 * woods.js: the trees of a real circuit, drawn. ./plant.js says where.
 *
 * TWO OF EACH TREE. Near the lens a tree is one of ./trees.js's, two shapes
 * of each kind, turned and sized and drawn many at a time; past NEAR it is
 * two dozen flat colours in the same outline, all of a square's in one mesh.
 * A square is one or the other, so nothing is worked out a tree at a time
 * and what a frame does is look at how far off some hundreds of squares are.
 * The second one is mostly not seen: what is drawn is the first one's own
 * picture (./crowns.js), and the flat colours are left to throw its shadow.
 * Only a drift place on Low still draws them.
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
import { paintCrowns } from './crowns.js';

const SQUARE = 96;
/* How many squares a side are drawn as one from far off. */
const GANG = 4;
/* Inside this the ones with every leaf on, outside it the same trees with
 * fewer: a square at a time, so it is one to four squares of them. */
const CLOSE = { low: 0, medium: 26, high: 36 };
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
  /* an oak of the dry hills is wider than it is tall, and no two sides of it
   * are alike: three crowns run together, flat over the top */
  oak: {
    n: 5,
    heads: [[0.13, 0.06, 0.3, 0.9, 0.39], [-0.27, 0.1, 0.34, 0.8, 0.31], [0.03, -0.28, 0.24, 0.7, 0.3]],
    paint: [0x243f38, 0x4f6d3a, 0x93a04c],
    stem: [0.3, 0.035, 0x5e4c44],
  },
  momiji: { n: 6, rings: [[0, 0.022, 0x5c464a], [0.26, 0.018, 0x5c464a], [0.26, 0.13, 0x6a2a3a], [0.46, 0.36, 0xb83a30], [0.72, 0.32, 0xe8622e], [0.98, 0.08, 0xffa84a]] },
  icho: { n: 6, rings: [[0, 0.022, 0x6e5a4c], [0.26, 0.018, 0x6e5a4c], [0.26, 0.12, 0x74503a], [0.44, 0.33, 0xcf942e], [0.7, 0.31, 0xf8c83c], [0.98, 0.09, 0xffee8c]] },
  /* a gum is not one crown but three or four heads at the ends of its arms,
   * and is told from all other trees by the sky between them */
  gum: {
    n: 4,
    heads: [[0, 0, 0.7, 0.95, 0.13], [0.17, 0.06, 0.5, 0.75, 0.13], [-0.13, 0.14, 0.58, 0.84, 0.115], [-0.05, -0.19, 0.54, 0.77, 0.12]],
    paint: [0x4c6a55, 0x7f9a68, 0xc3ca8c],
    stem: [0.32, 0.021, 0xa8978a],
  },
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
/* A far tree in several heads: each two cones foot to foot, bright on top, on
 * an arm of three sides from where the trunk parts. */
function headsInto(q, t, P, low) {
  const ca = Math.cos(t.spin);
  const sa = Math.sin(t.spin);
  const s = 0.9 + 0.2 * (((t.x * 7.3 + t.z * 3.1) % 1 + 1) % 1);
  const put = (x, y, z, nx, ny, nz, c) => {
    const [r, g, b] = shadeOf(c);
    q.pos.push(t.x + (x * ca - z * sa) * t.h, t.y + y * t.h, t.z + (x * sa + z * ca) * t.h);
    q.nor.push(nx * ca - nz * sa, ny, nx * sa + nz * ca);
    q.col.push(r * s, g * s, b * s);
    q.n += 1;
    return q.n - 1;
  };
  const arm = (x0, y0, z0, x1, y1, z1, r0, r1, c) => {
    const at = q.n;
    for (let i = 0; i < 3; i += 1) {
      const a = i * 2.0944;
      const [x, z] = [Math.cos(a), Math.sin(a)];
      put(x0 + x * r0, y0, z0 + z * r0, x, 0, z, c);
      put(x1 + x * r1, y1, z1 + z * r1, x, 0, z, c);
    }
    for (let i = 0; i < 3; i += 1) {
      const a = at + i * 2;
      const b = at + ((i + 1) % 3) * 2;
      q.idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  };
  const [fork, w, bark] = P.stem;
  arm(0, -0.02, 0, 0, low ? 0.62 : fork, 0, w, w * 0.8, bark);
  for (const [x, z, y0, y1, r] of P.heads) {
    if (!low) {
      arm(0, fork, 0, x, y0 + 0.06, z, w * 0.7, w * 0.35, bark);
    }
    const foot = put(x * 1.05, y0, z * 1.05, 0, -0.8, 0.6, P.paint[0]);
    const ring = q.n;
    for (let i = 0; i < P.n; i += 1) {
      const a = (i / P.n) * 6.28318 + x * 9;
      const m = r * (i % 2 ? 1.12 : 0.92);
      put(x + Math.cos(a) * m, y0 + (y1 - y0) * (i % 2 ? 0.38 : 0.52), z + Math.sin(a) * m, Math.cos(a), 0.2, Math.sin(a), P.paint[1]);
    }
    const top = put(x, y1, z, 0, 1, 0, P.paint[2]);
    for (let i = 0; i < P.n; i += 1) {
      const a = ring + i;
      const b = ring + ((i + 1) % P.n);
      q.idx.push(foot, a, b, a, top, b);
    }
  }
}
/* On Low a crown has five sides at the most and a trunk three, and nothing is
 * drawn between the two: a hillside of them is a third fewer. */
function plainInto(q, t, low) {
  const P = PLAIN[t.kind];
  if (P.heads) {
    headsInto(q, t, P, low);
    return;
  }
  /* one that stands in the open is seen to have a trunk */
  if (t.open && P.rings.length === 4 && !P.stood) {
    P.stood = [[0, 0.02, 0x5a463c], [P.rings[0][0], 0.018, 0x6d5448], ...P.rings];
  }
  const rings = (t.open && P.stood) || P.rings;
  const stem = rings.length - 4;
  const base = [];
  const sides = rings.map((o, k) => (low ? (k < stem ? 3 : Math.min(5, P.n)) : P.n));
  rings.forEach(([u, r, c], k) => {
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
  for (let k = 0; k + 1 < rings.length; k += 1) {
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
 * ONLY THE TREES WHOSE SHADE FALLS IN THE PICTURE are drawn into it. A square
 * of wood is one draw, so while a corner of it was by the road all of it was
 * drawn again for the sun, every leaf: two hundred thousand triangles a
 * frame at a drift park, for the shade of four trees. The ones that count
 * stand first in the list and no more than those are asked for. Which they
 * are changes every few metres, and the list goes to the card a frame later
 * than it is changed, so on that one frame it is all of them, as it was.
 */
const V4 = new THREE.Vector3();
function castFew(m, trees) {
  const n = trees.length;
  if (n < 2) {
    return;
  }
  const order = trees.map((t, i) => i);
  const past = new Float32Array(n);
  const A = new THREE.Matrix4();
  const from = new Float32Array(m.instanceMatrix.array);
  m.onBeforeShadow = (r, o, camera, sun) => {
    const E = sun.matrixWorldInverse;
    const wide = sun.right;
    const tall = sun.top;
    let need = 0;
    let of = 0;
    for (let i = 0; i < n; i += 1) {
      const t = trees[order[i]];
      V4.set(t.x, t.y + t.h * 0.5, t.z).applyMatrix4(E);
      const far = Math.max(Math.abs(V4.x) - wide, Math.abs(V4.y) - tall) - t.h * 0.68;
      past[order[i]] = far;
      if (far < 0) {
        need = i + 1;
        of += 1;
      }
    }
    if (need > of + 3) {
      order.sort((a, b) => past[a] - past[b]);
      for (let i = 0; i < n; i += 1) {
        m.setMatrixAt(i, A.fromArray(from, order[i] * 16));
      }
      m.instanceMatrix.needsUpdate = true;
      return;
    }
    m.count = need;
  };
  m.onAfterShadow = () => {
    m.count = n;
  };
}

/*
 * `list` is ./plant.js's. Returns { group, frame(camera position), dispose }.
 * `pictures` is a renderer, for a place whose far trees are pictures, and
 * `tops` more of them: { kind, x, y, z, h }, far off and always there.
 * `material` paints the ones near and `plain` the far, alike but not the same
 * one: a material on one drawn thing and on many at once is two programs, and
 * the renderer works out which from nothing twice a frame.
 */
export function woodMeshes(list, material, plain, { low, tier, square = SQUARE, close: closest = CLOSE[tier], near: nearer = NEAR[tier], far: furthest = FAR[tier], pictures = null, tops = [] }) {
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
  const crowns = pictures && Object.keys(shapes).length ? paintCrowns(pictures, Object.fromEntries(Object.entries(shapes).map(([kind, looks]) => [kind, looks.map((l) => l[0])])), { size: { low: 160, medium: 224 }[tier] ?? 320, tall: TALL, anisotropy: tier === 'high' ? 4 : 2 }) : null;
  if (crowns) {
    /* (wet leaves are dark ones, near and far) */
    crowns.material.color.copy(material.color);
  }
  const paged = () => ({ pos: [], card: [], col: [], idx: [], n: 0 });
  const pagesOf = (c) => ({
    position: new THREE.Float32BufferAttribute(c.pos, 3), aCard: new THREE.Float32BufferAttribute(c.card, 4), color: new THREE.Float32BufferAttribute(c.col, 3),
  });
  const indexOf = (b) => (b.n > 65535 ? new THREE.Uint32BufferAttribute(b.idx, 1) : new THREE.Uint16BufferAttribute(b.idx, 1));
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
  /* A GANG OF SQUARES IS ONE THING from far off. Their plain trees lie in one
   * set of buffers, a square's after a square's, so that all of them are
   * one draw when none is near and each still has a draw of its own when one
   * is. */
  const gangs = new Map();
  for (const [key, q] of squares) {
    turn += 1;
    const i4 = Math.floor(Math.floor((key + 32768) / 65536) / GANG);
    const j4 = Math.floor((key - Math.floor((key + 32768) / 65536) * 65536) / GANG);
    const k4 = i4 * 65536 + j4;
    let gang = gangs.get(k4);
    if (!gang) {
      gang = {
        b: { pos: [], nor: [], col: [], idx: [], n: 0 }, c: crowns ? paged() : null, parts: [], x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity, lo: Infinity, hi: -Infinity, is: -1,
      };
      gangs.set(k4, gang);
    }
    const far = gang.b;
    const from = far.idx.length;
    const from2 = crowns ? gang.c.idx.length : 0;
    const kinds = {};
    let lo = Infinity;
    let hi = -Infinity;
    for (const t of q.trees) {
      plainInto(far, t, low);
      if (crowns) {
        crowns.add(gang.c, t);
      }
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
      if (!low) {
        castFew(m, trees);
      }
      near.push(m);
      group.add(m);
    }
    const part = {
      x0: q.x0, x1: q.x1, z0: q.z0, z1: q.z1, near, far: null, is: -1, close: false,
      /* a draw for two or three trees is not worth it till they are by you */
      few: q.trees.length < 5 ? 0.3 : 1,
    };
    out.push(part);
    gang.parts.push({
      part, from, count: far.idx.length - from, ball, from2, count2: crowns ? gang.c.idx.length - from2 : 0,
    });
    gang.x0 = Math.min(gang.x0, q.x0);
    gang.x1 = Math.max(gang.x1, q.x1);
    gang.z0 = Math.min(gang.z0, q.z0);
    gang.z1 = Math.max(gang.z1, q.z1);
    gang.lo = Math.min(gang.lo, lo);
    gang.hi = Math.max(gang.hi, hi);
  }
  const whole = [...gangs.values()];
  /* never drawn to the eye: what throws a picture's shadow */
  const casts = [];
  for (const f of whole) {
    const lie = (at, index, coat, from, count, ball) => {
      const g = new THREE.BufferGeometry();
      for (const [nm, a] of Object.entries(at)) {
        g.setAttribute(nm, a);
      }
      g.setIndex(index);
      g.setDrawRange(from, count);
      g.boundingSphere = ball;
      const m = new THREE.Mesh(g, coat);
      m.name = 'trees far';
      m.receiveShadow = !low && !crowns;
      m.matrixAutoUpdate = false;
      m.visible = false;
      group.add(m);
      return m;
    };
    const at = {
      position: new THREE.Float32BufferAttribute(f.b.pos, 3), normal: new THREE.Float32BufferAttribute(f.b.nor, 3), color: new THREE.Float32BufferAttribute(f.b.col, 3),
    };
    const index = indexOf(f.b);
    const at2 = crowns ? pagesOf(f.c) : null;
    const index2 = crowns ? indexOf(f.c) : null;
    for (const p of f.parts) {
      const solid = lie(at, index, plain, p.from, p.count, p.ball);
      if (crowns) {
        casts.push(solid);
        p.part.far = lie(at2, index2, crowns.material, p.from2, p.count2, p.ball);
      } else {
        p.part.far = solid;
      }
    }
    const all = new THREE.Sphere(new THREE.Vector3((f.x0 + f.x1) / 2, (f.lo + f.hi) / 2, (f.z0 + f.z1) / 2), Math.hypot(f.x1 - f.x0 + 12, f.hi - f.lo, f.z1 - f.z0 + 12) / 2);
    f.far = f.parts.length > 1 ? (crowns ? lie(at2, index2, crowns.material, 0, f.c.idx.length, all) : lie(at, index, plain, 0, f.b.idx.length, all)) : null;
    f.c = null;
    f.b = null;
  }
  let skyline = null;
  if (crowns && tops.length) {
    const q = paged();
    tops.forEach((t) => crowns.add(q, shapes[t.kind] ? t : { ...t, kind: crowns.kinds[0] }));
    const g = new THREE.BufferGeometry();
    for (const [nm, a] of Object.entries(pagesOf(q))) {
      g.setAttribute(nm, a);
    }
    g.setIndex(indexOf(q));
    skyline = new THREE.Mesh(g, crowns.material);
    skyline.name = 'trees far';
    skyline.frustumCulled = false;
    skyline.matrixAutoUpdate = false;
    group.add(skyline);
  }
  const c2 = closest * closest;
  const n2 = nearer * nearer;
  const f2 = furthest * furthest;
  let lx = Infinity;
  let lz = Infinity;
  let lens = 1;
  return {
    group,
    squares: out,
    /* which of the two each square is: asked again every few metres. `reach`
     * is how much nearer the lens brings a thing: what is as large on the
     * screen as a tree by the road has its leaves, as far as twice that on
     * Low, and what is off the side of a long lens is not drawn at all. */
    frame(at, reach = 1) {
      const z = Math.min(low ? 2 : 2.5, reach);
      if (Math.abs(z - lens) < 0.2 && z !== 1 === (lens !== 1) && (at.x - lx) * (at.x - lx) + (at.z - lz) * (at.z - lz) < 36) {
        return;
      }
      lens = z;
      const near2 = n2 * z * z;
      lx = at.x;
      lz = at.z;
      for (let i = 0; i < out.length; i += 1) {
        const q = out[i];
        const dx = Math.max(q.x0 - lx, lx - q.x1, 0);
        const dz = Math.max(q.z0 - lz, lz - q.z1, 0);
        const d = dx * dx + dz * dz;
        const is = d < near2 * q.few ? 1 : (d < f2 ? 2 : 0);
        const close = d < c2;
        if (close !== q.close) {
          q.close = close;
          for (const m of q.near) {
            m.geometry = m.userData.looks[close ? 0 : 1];
          }
        }
        if (is !== q.is) {
          q.is = is;
          for (const m of q.near) {
            m.visible = is === 1;
          }
        }
      }
      for (let i = 0; i < whole.length; i += 1) {
        const f = whole[i];
        let n = 0;
        let near = 0;
        for (let k = 0; k < f.parts.length; k += 1) {
          const { is } = f.parts[k].part;
          n += is === 2 ? 1 : 0;
          near += is === 1 ? 1 : 0;
        }
        const all = f.far !== null && n > 1 && near === 0;
        if (f.far) {
          f.far.visible = all;
        }
        for (let k = 0; k < f.parts.length; k += 1) {
          const q = f.parts[k].part;
          q.far.visible = !all && q.is === 2;
        }
      }
    },
    dispose() {
      for (const l of Object.values(shapes)) {
        for (const g of l.flat()) {
          g.dispose();
        }
      }
      for (const f of whole) {
        if (f.far) {
          f.far.geometry.dispose();
        }
      }
      for (const m of casts) {
        m.geometry.dispose();
      }
      if (skyline) {
        skyline.geometry.dispose();
      }
      if (crowns) {
        crowns.dispose();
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
