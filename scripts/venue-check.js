/*
 * venue-check.js: the small drift places (src/maps/gtring/venues.js), proved
 * where they lie and what stands on them, in plain Node.
 *
 *   npm run check:venues               every one of them
 *   npm run check:venues -- drkiri     the ones named
 *
 * WHAT IT ASKS OF EACH, off its own survey (src/maps/gtring/real/) and the
 * very layout and meshes the map draws:
 *
 *   the line     the road as built against the way as OpenStreetMap has it and
 *                against the survey, the worst of each in metres
 *   the ground   the land and the road's ribbon laid out from above, a point
 *                every twenty centimetres: no place that neither covers, nor
 *                the sea where there is one, which
 *                on the screen is a white crack in the grass, and nowhere the
 *                land standing over the tar
 *   the road     nothing solid on it or over it lower than a car's smoke, and
 *                nobody standing on it
 *   the start    nothing within a quad's reach of where one takes off
 *   the gaps     the middle of every one that is named is open air
 *
 * How the cars drive there is `npm run check:drive`'s.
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

import { readFileSync, readdirSync } from 'node:fs';
import { registerHooks } from 'node:module';

/* The text of the files the paints are written down in. */
const PAINTS = () => ['maps/downhill', 'maps/gtring', 'props'].flatMap((d) => readdirSync(new URL(`../src/${d}/`, import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => readFileSync(new URL(`../src/${d}/${f}`, import.meta.url), 'utf8'))).join('\n');

/* As much of three.js as a mesh is made of: the page has it from a CDN, and
 * nothing here is drawn. */
const THREE = `
class V3 { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } }
export class BufferAttribute { constructor(a, n) { this.array = a; this.itemSize = n; this.count = a.length / n; } }
export class Float32BufferAttribute extends BufferAttribute { constructor(a, n) { super(Float32Array.from(a), n); } }
export class BufferGeometry {
  constructor() { this.attributes = {}; }
  setAttribute(k, v) { this.attributes[k] = v; return this; }
  setIndex(i) { this.index = i; }
  computeBoundingSphere() { this.boundingSphere = { center: new V3(), radius: 0 }; }
  computeVertexNormals() {}
}
export class Object3D { constructor(g, m) { this.geometry = g; this.material = m; this.children = []; } add(...a) { this.children.push(...a); } }
export { Object3D as Mesh, Object3D as LineSegments, Object3D as Group, Object3D as InstancedMesh, V3 as Vector3, V3 as Vector2, V3 as Vector4 };
export class Color {
  constructor(h = 0) { this.r = ((h >> 16) & 255) / 255; this.g = ((h >> 8) & 255) / 255; this.b = (h & 255) / 255; }
}
export class Material {}
export { Material as LineBasicMaterial, Material as MeshBasicMaterial, Material as ShaderMaterial };
export const DoubleSide = 2;
`;
registerHooks({
  resolve: (s, c, next) => (s === 'three' ? { url: 'three:', format: 'module', shortCircuit: true } : next(s, c)),
  load: (u, c, next) => (u === 'three:' ? { format: 'module', source: THREE, shortCircuit: true } : next(u, c)),
});

const { nearest, pick, ring } = await import('../src/maps/gtring/course.js');
const { VENUES } = await import('../src/maps/gtring/venues.js');
const { buildLayout } = await import('../src/maps/gtring/layout.js');
const { circuitGround } = await import('../src/maps/gtring/ground.js');
const KNOWN = [...readFileSync(new URL('../src/maps/gtring/woods.js', import.meta.url), 'utf8').matchAll(/^ {2}(\w+): \{ n: /gm)].map((m) => m[1]);
const { tideMesh, treeLine, venueLand, venueRoad } = await import('../src/maps/gtring/venuemesh.js');

let failed = 0;
let passed = 0;
function check(name, ok, detail = '') {
  if (ok) {
    passed += 1;
  } else {
    failed += 1;
  }
  console.log(`  ${ok ? 'pass' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`);
}
const at = { s: 0, d: 0, i: 0, j: 0, t: 0, at: 0 };

/* How far a point is from the nearest of a run of them, both [x, z, ...]. */
function off(x, z, P, closed) {
  let best = Infinity;
  const n = P.length / 2;
  for (let i = 0; i < n - (closed ? 0 : 1); i += 1) {
    const j = (i + 1) % n;
    const [ax, az, bx, bz] = [P[i * 2], P[i * 2 + 1], P[j * 2], P[j * 2 + 1]];
    const l = (bx - ax) ** 2 + (bz - az) ** 2;
    const t = l ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l)) : 0;
    best = Math.min(best, Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z));
  }
  return best;
}
const undo = (text, k) => {
  let v = 0;
  return text.split(' ').map((q) => {
    v += Number(q);
    return v / k;
  });
};

/* What the meshes cover, looked down on: the highest of each at every place. */
const CELL = 0.2;
function seen(meshes, F) {
  const top = new Float32Array(F.w * F.h).fill(-1e3);
  for (const m of meshes) {
    const p = m.geometry.attributes.position.array;
    const I = m.geometry.index;
    for (let k = 0; k < I.length; k += 3) {
      const [a, b, c] = [I[k] * 3, I[k + 1] * 3, I[k + 2] * 3];
      const den = (p[b + 2] - p[c + 2]) * (p[a] - p[c]) + (p[c] - p[b]) * (p[a + 2] - p[c + 2]);
      if (Math.abs(den) < 1e-9) {
        continue;
      }
      const lo = (o) => Math.min(p[a + o], p[b + o], p[c + o]);
      const hi = (o) => Math.max(p[a + o], p[b + o], p[c + o]);
      for (let j = Math.max(0, Math.floor((lo(2) - F.z) / CELL)); j <= Math.min(F.h - 1, Math.ceil((hi(2) - F.z) / CELL)); j += 1) {
        for (let i = Math.max(0, Math.floor((lo(0) - F.x) / CELL)); i <= Math.min(F.w - 1, Math.ceil((hi(0) - F.x) / CELL)); i += 1) {
          const x = F.x + i * CELL;
          const z = F.z + j * CELL;
          const u = ((p[b + 2] - p[c + 2]) * (x - p[c]) + (p[c] - p[b]) * (z - p[c + 2])) / den;
          const v = ((p[c + 2] - p[a + 2]) * (x - p[c]) + (p[a] - p[c]) * (z - p[c + 2])) / den;
          if (u >= -1e-4 && v >= -1e-4 && u + v <= 1 + 1e-4) {
            const y = u * p[a + 1] + v * p[b + 1] + (1 - u - v) * p[c + 1];
            top[j * F.w + i] = Math.max(top[j * F.w + i], y);
          }
        }
      }
    }
  }
  return top;
}

/* Points along the middle of a solid, close enough together to miss nothing
 * as wide as a road. */
function* along(p) {
  if (p.t === 'box') {
    const n = Math.max(1, Math.ceil((p.hi[0] - p.lo[0]) / 2));
    const m = Math.max(1, Math.ceil((p.hi[2] - p.lo[2]) / 2));
    for (let i = 0; i <= n; i += 1) {
      for (let j = 0; j <= m; j += 1) {
        yield [p.lo[0] + ((p.hi[0] - p.lo[0]) * i) / n, p.lo[1], p.lo[2] + ((p.hi[2] - p.lo[2]) * j) / m, 0, p.hi[1]];
      }
    }
    return;
  }
  const n = Math.max(1, Math.ceil(Math.hypot(p.b[0] - p.a[0], p.b[2] - p.a[2]) / 1.5));
  for (let i = 0; i <= n; i += 1) {
    const q = [0, 1, 2].map((c) => p.a[c] + ((p.b[c] - p.a[c]) * i) / n);
    yield [q[0], q[1] - p.r, q[2], p.r, q[1] + p.r];
  }
}

const only = process.argv.slice(2);
for (const [id, set] of Object.entries(VENUES)) {
  if (only.length && !only.includes(id)) {
    continue;
  }
  console.log(id);
  const data = (await set.real()).default;
  pick(id, data);
  const R = ring();
  const G = circuitGround();
  const L = buildLayout();
  const live = (i) => !R.gone || !R.gone[i];
  const line = [];
  for (let i = 0; i < R.n; i += 1) {
    if (live(i)) {
      line.push(R.x[i], R.z[i]);
    }
  }

  let worst = 0;
  let sum = 0;
  let n = 0;
  const { way, astray = [] } = data;
  /* where the map of the world itself is off the road, which the survey says
   * by hand after a look at the heights: said here, and not counted */
  let strayed = 0;
  for (let k = 0; k + 3 < way.length; k += 2) {
    const m = Math.max(1, Math.ceil(Math.hypot(way[k + 2] - way[k], way[k + 3] - way[k + 1])));
    for (let q = 0; q < m; q += 1) {
      const x = way[k] + ((way[k + 2] - way[k]) * q) / m;
      const z = way[k + 1] + ((way[k + 3] - way[k + 1]) * q) / m;
      const d = off(x, z, line, !data.open);
      if (astray.some(([ax, az, r]) => Math.hypot(x - ax, z - az) < r)) {
        strayed = Math.max(strayed, d);
        continue;
      }
      worst = Math.max(worst, d);
      sum += d;
      n += 1;
    }
  }
  const widest = Math.max(...R.half);
  check('the road lies where the map of the world has it', worst < widest && sum / n < 2, `${(R.gone ? R.end : R.length).toFixed(0)} m; ${worst.toFixed(1)} m from it at worst, ${(sum / n).toFixed(1)} on the whole, and the road ${(Math.min(...R.half) * 2).toFixed(1)} to ${(widest * 2).toFixed(1)} m wide${strayed ? `; and ${strayed.toFixed(1)} m where the map of the world goes another way (docs/venues-*.md says why)` : ''}`);
  const sx = undo(data.x, 100);
  const sz = undo(data.z, 100);
  worst = 0;
  for (let i = 0; i < sx.length; i += 1) {
    worst = Math.max(worst, off(sx[i], sz[i], line, !data.open));
  }
  /* the easing of a hairpin draws it in by as much as a photograph shows */
  check('and is the one that was measured', worst < 0.5, `${(worst * 100).toFixed(0)} cm from it at worst`);

  for (const low of [false, true]) {
    const F = { x: Math.min(...R.x) - 45, z: Math.min(...R.z) - 45 };
    F.w = Math.ceil((Math.max(...R.x) + 45 - F.x) / CELL);
    F.h = Math.ceil((Math.max(...R.z) + 45 - F.z) / CELL);
    /* the sea is what covers the land under it, where a place has one */
    const land = seen([...venueLand({}, low), ...(data.tide === undefined ? [] : [tideMesh({})])], F);
    const road = seen(venueRoad({}, low), F);
    let holes = 0;
    let over = 0;
    let where = '';
    for (let k = 0; k < land.length; k += 1) {
      if (land[k] < -900 && road[k] < -900) {
        holes += 1;
        where = where || `, the first at ${(F.x + (k % F.w) * CELL).toFixed(1)}, ${(F.z + Math.floor(k / F.w) * CELL).toFixed(1)}`;
      } else if (road[k] > -900 && land[k] > road[k] + 0.03) {
        const x = F.x + (k % F.w) * CELL;
        const z = F.z + Math.floor(k / F.w) * CELL;
        over += nearest(x, z, -1, at) && Math.abs(at.d) < R.half[at.i] ? 1 : 0;
      }
    }
    check(`the ground is whole${low ? ' on Low' : ''}`, holes === 0 && over === 0, `${(holes * CELL * CELL).toFixed(2)} m2 of nothing${where}, ${(over * CELL * CELL).toFixed(2)} m2 of land over tar`);
  }

  const bad = new Map();
  let nearestWall = 99;
  let what = '';
  const { spawn } = L;
  let reach = 99;
  const shut = new Set();
  for (const p of L.parts) {
    if (p.solid === false) {
      continue;
    }
    for (const [x, y, z, r, y1] of along(p)) {
      reach = Math.min(reach, y - spawn.y < 2 ? Math.hypot(x - spawn.x, z - spawn.z) - r : 99);
      for (const g of L.gaps) {
        const mid = g.h0 + (g.h1 - g.h0) / 2 + G.floor(g.x, g.z);
        if (Math.hypot(x - g.x, z - g.z) < r + 0.3 && y < mid && y1 > mid) {
          shut.add(g.name);
        }
      }
      if (!nearest(x, z, -1, at) || !live(at.i)) {
        continue;
      }
      const past = Math.abs(at.d) - r - R.half[at.i];
      if (y - G.floor(x, z) > 4.2) {
        continue;
      }
      if (past < nearestWall) {
        nearestWall = past;
        what = `${p.name}, ${at.s.toFixed(0)} m round`;
      }
      if (past < 0.3) {
        bad.set(p.name, `${p.name} at ${at.s.toFixed(0)} m, ${at.d.toFixed(1)} across`);
      }
    }
  }
  check('nothing solid stands on the road', bad.size === 0, bad.size ? [...bad.values()].join('; ') : `the nearest is ${nearestWall.toFixed(1)} m off its edge (${what})`);
  const walkers = L.B.people.filter((p) => nearest(p.x, p.z, -1, at) && live(at.i) && Math.abs(at.d) < R.half[at.i] + 0.8).length;
  check('nobody does', walkers === 0, `${L.B.people.length} people`);
  check('a quad has room to take off', reach > 1.5, `the nearest thing is ${reach.toFixed(1)} m away`);
  check('its gaps are open', shut.size === 0, shut.size ? [...shut].join(', ') : `${L.gaps.length} of them: ${L.gaps.map((g) => g.name).join(', ')}`);
  /* a paint nobody has mixed stops the page and not this file, so its name is
   * looked for where they are written down */
  const mixed = PAINTS();
  const bare = [...new Set([...(L.B.raws || new Map()).values()].map((q) => q.m))].filter((m) => !new RegExp(`\\b${m}\\s*:`).test(mixed));
  check('every paint it asks for is one there is', !bare.length, bare.join(', '));
  const odd = [...new Set(L.B.trees.map((t) => t.kind))].filter((k) => !KNOWN.includes(k));
  check('its trees are kinds the woods can draw far off', !odd.length, odd.join(', ') || [...new Set(L.B.trees.map((t) => t.kind))].join(', '));
  /* the skyline's trees are three triangles each: from beside one it is a slab */
  let by = Infinity;
  for (const low of [true, false]) {
    const tops = [];
    treeLine(null, low, tops);
    for (const t of tops) {
      for (let i = 0; i < R.n; i += 1) {
        by = Math.min(by, Math.hypot(R.x[i] - t.x, R.z[i] - t.z));
      }
    }
  }
  check('no tree of the skyline stands by the road', by > 80, Number.isFinite(by) ? `the nearest is ${by.toFixed(0)} m off` : 'it has none');
  console.log(`        ${L.parts.length} parts, ${L.B.trees.length} trees`);
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
