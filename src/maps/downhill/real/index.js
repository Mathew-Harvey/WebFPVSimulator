/*
 * index.js: a track copied from a real one, as a map. ../index.js puts the
 * place together, the riders, the crowd, the light and the pen; this gives
 * it what a real hill has that one laid out by hand has not: measured ground
 * in place of a hill made up round the line (./ground.js), a wood where the
 * wood is (./forest.js), the roads and the lifts off the map (./build.js)
 * and the mountains across the valley.
 *
 * A track is three files. ID.data.js is measured (scripts/downhill-tracks.py),
 * ID.place.js is off the map (scripts/downhill-place.py), and ID.js is what a
 * person has to say about it. Nobody loads one they did not choose.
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
import { cel } from '../../city/vendored/core/toon.js';
import { pointAt, takeCourse } from '../course.js';
import { takeGround } from '../ground.js';
import { buildDownhill } from '../index.js';
import { DIRT_CODE } from '../light.js';
import { realCourse } from './course.js';
import { buildReal } from './build.js';
import { fileAt } from './hill.js';
import { forestMeshes } from './forest.js';
import { greensOf } from './greens.js';
import { nearMeshes } from './near.js';
import { buildPuddles } from './puddles.js';
import { LOOK, realPaint } from './paint.js';
import { paintRange } from './peaks.js';
import { farMesh, hillMeshes, trailMeshes } from './terrain.js';

/* How far the props are drawn at all: a hut, a lift's towers. */
const SEEN = { low: 420, medium: 650, high: 900 };
/* How far from the lens the ground beside the track is in one metre squares,
 * and past it in two. */
const HALVED = { low: 32, medium: 130, high: 210 };
/* And how closely the trail is drawn: rows to the metre, and out to where. */
const TRAILS = {
  low: { tier: 'low', fine: 3, near: 16 }, medium: { tier: 'medium', fine: 3, near: 34 }, high: { tier: 'high', fine: 4, near: 60 },
};
/* How far round the lens the shadows of what stands still reach. */
export const SHADOWS = 280;

/* The clear air of a September morning in high hills: a track's own `sky` is
 * laid over it. `at` is where the sun stands, and it is picked for each so
 * the light comes across the line and not down it. */
const SKY = {
  sun: { color: 0xffdca4, intensity: 3.5, at: [50, 52, 40], soft: 1 },
  fill: { color: 0x8fa8f0, intensity: 0.86, at: [-46, 34, -34] },
  bounce: { color: 0xe8c298, intensity: 0.34, at: [8, -18, 30] },
  hemi: { sky: 0xbcd0f8, ground: 0xb0a288, intensity: 1.42 },
  fog: { color: 0xb0c8e8, near: 1, far: 15 },
  sky: {
    top: 0x2466c0, mid: 0x74b0e8, haze: 0xffe6c4, bands: 26,
    cloud: 0xfff6e8, cloudOpacity: 0.9, cloudShade: 0xa9b8dc, cloudShadeOpacity: 0.6,
  },
  hills: { far: 0xa4bfde, near: 0x7f9fc4 },
  grade: { shadowTint: 0xb4bce6, lightTint: 0xfff5e2, saturation: 1.14, lift: 0.006, vignette: 0.16, warmth: 0.04, open: 0.75 },
  air: 0xffdcaa,
};

const skyOf = (own) => {
  const out = { ...SKY };
  for (const [k, v] of Object.entries(own || {})) {
    out[k] = v && typeof v === 'object' ? { ...SKY[k], ...v } : v;
  }
  return out;
};

/* THE TAPE, striped, and the stakes it is on: a mesh to a square of the plot,
 * so both sides of the track and the next bend's are one. */
const TAPE_SQUARE = 192;
function tapeMeshes(tape, stripes, low) {
  const material = cel({
    color: 0xffffff, vertexColors: true, bands: 2, tint: 0x4e4a68, cache: false, side: THREE.DoubleSide,
  });
  material.name = 'dhTapeRun';
  const group = new THREE.Group();
  group.name = 'tape';
  const [A, B, W] = [...stripes, 0xd8c8a8].map((c) => new THREE.Color(c));
  const squares = new Map();
  let q = null;
  const drawn = () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(q.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(q.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(q.col, 3));
    g.setIndex(q.idx);
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, material);
    m.name = 'tape';
    m.matrixAutoUpdate = false;
    m.receiveShadow = true;
    group.add(m);
  };
  const quad = (a, b, c, d, n, k) => {
    const at = q.pos.length / 3;
    for (const p of [a, b, c, d]) {
      q.pos.push(...p);
      q.nor.push(...n);
      q.col.push(k.r, k.g, k.b);
    }
    q.idx.push(at, at + 1, at + 2, at, at + 2, at + 3);
  };
  for (const run of tape) {
    for (let k = 0; k < run.pts.length; k += 1) {
      const [x, y, z, stake] = run.pts[k];
      const key = `${Math.floor(x / TAPE_SQUARE)},${Math.floor(z / TAPE_SQUARE)}`;
      q = squares.get(key);
      if (!q) {
        q = { pos: [], nor: [], col: [], idx: [] };
        squares.set(key, q);
      }
      if (stake) {
        const r = 0.022;
        for (const [ax, az, bx, bz] of [[-r, -r, r, -r], [r, -r, r, r], [r, r, -r, r], [-r, r, -r, -r]]) {
          quad([x + ax, y - 0.3, z + az], [x + bx, y - 0.3, z + bz], [x + bx, y + 1.02, z + bz], [x + ax, y + 1.02, z + az], [(ax + bx) / (2 * r), 0, (az + bz) / (2 * r)], W);
        }
      }
      const to = run.pts[k + 1];
      if (!to) {
        continue;
      }
      const hung = (i) => 0.9 - 0.05 * [0, 0.64, 0.96, 0.96, 0.64][i % 5];
      const n = low ? 1 : 2;
      const l = Math.sqrt((to[0] - x) * (to[0] - x) + (to[2] - z) * (to[2] - z)) || 1;
      const N = [((to[2] - z) / l) * 0.96, 0.28, (-(to[0] - x) / l) * 0.96];
      for (let i = 0; i < n; i += 1) {
        const p = (t) => [x + (to[0] - x) * t, y + hung(k) + (to[1] + hung(k + 1) - y - hung(k)) * t, z + (to[2] - z) * t];
        const [a, b] = [p(i / n), p((i + 1) / n)];
        quad(a, b, [b[0], b[1] + 0.075, b[2]], [a[0], a[1] + 0.075, a[2]], N, (k * n + i) % 2 ? A : B);
      }
    }
  }
  for (q of squares.values()) {
    drawn();
  }
  return {
    group,
    dispose() {
      for (const m of group.children) {
        m.geometry.dispose();
      }
      material.dispose();
    },
  };
}

/*
 * THE HIGH RANGE at the end of the valley, a painted sheet (./peaks.js). `r`
 * is what a track's own file put in B.range: paintRange()'s own, and
 *   eye, aim    where it is looked at from, { x, z }, and which way, [x, z]
 *   far         how far off its crest stands     span   metres to one along
 *   foot, high  its heights                      lean   how far it lies back
 */
function rangeMesh(r, low, anisotropy) {
  const W = low ? 1024 : 2048;
  const H = W / 4;
  const { data, top } = paintRange(r, W, H);
  const map = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = Math.min(4, anisotropy || 1);
  map.needsUpdate = true;
  const n = low ? 170 : 340;
  const u0 = r.skyline[0][0];
  const u1 = r.skyline[r.skyline.length - 1][0];
  /* across it, to the right of somebody looking along `aim` */
  const [rx, rz] = [-r.aim[1], r.aim[0]];
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= n; i += 1) {
    const c = Math.round((i / n) * (W - 1));
    const w = (u0 + ((u1 - u0) * i) / n) * r.span;
    for (const t of [0, top[c]]) {
      const off = r.far - r.lean * (1 - t);
      pos.push(r.eye.x + r.aim[0] * off + rx * w, r.foot + (r.high - r.foot) * t, r.eye.z + r.aim[1] * off + rz * w);
      uv.push((c + 0.5) / W, Math.max(0.5 / H, t - 0.5 / H));
    }
    if (i) {
      const k = i * 2;
      idx.push(k - 2, k, k + 1, k - 2, k + 1, k - 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, fog: false }));
  mesh.name = 'range';
  mesh.matrixAutoUpdate = false;
  const group = new THREE.Group();
  group.name = 'range';
  group.add(mesh);
  return {
    group,
    dispose() {
      g.dispose();
      map.dispose();
      mesh.material.dispose();
    },
  };
}

/* What ./build.js lists that no other map has: boxes at an angle and
 * triangles as they come. */
function drawOwn(kit, I, low) {
  for (const p of I.turned) {
    if (low && p.fine) {
      continue;
    }
    const [ax, az] = p.way;
    /* the kit turns the way three.js does: its own x along `way` */
    kit.begin(p.x, p.y + p.h / 2, p.z, Math.atan2(-az, ax), p.chunk);
    kit.add(p.m, new THREE.BoxGeometry(p.w, p.h, p.d));
  }
  for (const p of I.raws) {
    if (low && p.fine) {
      continue;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p.pos, 3));
    g.computeVertexNormals();
    kit.begin(0, 0, 0, 0, p.chunk);
    kit.add(p.m, g);
  }
}

/* What ../index.js asks for in place of its own. */
function handOver(course, spec) {
  const look = { ...LOOK, ...(spec.look || {}) };
  const C = buildReal(course, look);
  const own = [];
  let paint = null;
  let woods = null;
  let litter = null;
  let tape = null;
  let range = null;
  let hill = null;
  let trail = null;
  return {
    C,
    look,
    sky: skyOf(spec.sky),
    follow: SHADOWS,
    seen: SEEN,
    doing: spec.doing || ['Raising the mountain', 'Digging the trail', 'Growing the wood'],
    chunkOf: (x, z, p) => fileAt(p, x, z),
    draw: (kit, low) => drawOwn(kit, C.I, low),
    bare: () => false,
    greens: (share) => greensOf({
      course, ground: C.ground, spots: C.spots, kept: (x, z) => C.I.kept(x, z, 0.1), look,
    }, share),
    /* the ground, the trail and the valley: { land, meshes } */
    earth({ low, qid, anisotropy, sky }) {
      paint = realPaint({
        id: course.id, low, anisotropy, sun: sky.sun.at, look: spec.look, spots: C.spots, dirt: DIRT_CODE,
      });
      const fine = qid === 'high' || qid === 'ultra';
      hill = hillMeshes(C.ground, paint.hill, HALVED[low ? 'low' : (fine ? 'high' : 'medium')]);
      trail = trailMeshes(C.ground, C.relief, paint.trail, { ...TRAILS[low ? 'low' : (fine ? 'high' : 'medium')], sun: sky.sun.at });
      const meshes = [...hill.meshes, farMesh(C.ground, paint.far),
        ...trail.meshes];
      return { land: paint, meshes };
    },
    /* and what stands on it: a group each */
    stands({ low, tier, anisotropy }) {
      woods = forestMeshes(C.trees, {
        low, tier, leaves: spec.leaves, near: spec.near,
      });
      litter = nearMeshes(C.I.litter, cel, { low, tier });
      tape = tapeMeshes(C.I.tape, spec.stripes || [0xe8453c, 0xf6f2ea], low);
      own.push(woods, litter, tape);
      const near = [litter.group];
      let pools = null;
      if (C.I.pools.length) {
        pools = buildPuddles(C.I.pools, (s, d) => {
          const q = pointAt(course, s, {});
          const [x, z] = [q.x + q.hz * d, q.z - q.hx * d];
          return { p: [x, C.ground.floor(x, z) + (C.ground.bridged(s) ? 0 : C.relief.drawn(s, d)) + 0.02, z], hx: q.hx, hz: q.hz };
        }, skyOf(spec.sky), low);
        near.push(pools.mesh);
        own.push(pools);
        pools = pools.mesh;
      }
      range = C.I.range ? rangeMesh(C.I.range, low, anisotropy) : null;
      if (range) {
        own.push(range);
      }
      return { still: [woods.group, tape.group], near: range ? [...near, range.group] : near, wear: woods.wear, trees: woods, range: range && range.group.children[0], pools };
    },
    frame(eye, now) {
      hill.frame(eye);
      trail.frame(eye);
      woods.frame(eye, now);
      litter.frame(eye);
      paint.time.value = (now / 1000) % 3600;
    },
    stats: () => ({ woods: woods.stats(), litter: litter.stats() }),
    dispose() {
      own.forEach((o) => o.dispose());
    },
  };
}

/* The whole of a track's own map file: `spec` is ID.js's. */
export function buildTrack(spec, shell, onProgress, options) {
  const course = realCourse(spec);
  const own = handOver(course, spec);
  takeCourse(course);
  takeGround(course.id, own.C.ground);
  return buildDownhill(spec.id, spec.name, spec.doc, spec.card, shell, onProgress, options, own);
}
