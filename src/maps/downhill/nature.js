/*
 * nature.js: the hill, the pines and the rocks of the two downhill courses,
 * drawn the way a painted background is rather than the way a mesh is made.
 *
 * THE HILL is the ground grid's own triangles, to the millimetre what the
 * physics stands on, but its normals are the ground's own slope read
 * smoothly from node to node, so the light turns over a rise in one line
 * and not a facet at a time; and where one kind of ground gives way to
 * another the triangle is CUT along the line between them, so the edge of
 * a scree is a curve across the hill and not a row of triangle corners.
 *
 * A PINE is tiers of boughs with a ragged, drooping hem, each shaded as part
 * of one tall round mass, dark underneath. A ROCK is a boulder: a ball
 * pushed about by noise, flat where it sits, its strata in the surface
 * (./skin.js) and not in the shape.
 *
 * Drawn only. The solids are the builder's (./build.js pine, rock), inside
 * what is drawn here.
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
import { chunkOf } from '../northpole/frame.js';
import { hash2 } from './ground.js';

/* Bins of triangles, one a chunk a material, handed to the kit at the end. */
class Bins {
  constructor() {
    this.map = new Map();
  }

  of(chunk, m) {
    const key = `${chunk}|${m}`;
    let b = this.map.get(key);
    if (!b) {
      b = { chunk, m, pos: [], nor: [] };
      this.map.set(key, b);
    }
    return b;
  }

  give(kit) {
    for (const b of this.map.values()) {
      if (!b.pos.length) {
        continue;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
      kit.begin(0, 0, 0, 0, b.chunk);
      kit.add(b.m, g);
    }
  }
}

/* Smooth value noise in the plane, 0 to 1. */
function noise(x, z, cell, salt) {
  const u = x / cell;
  const v = z / cell;
  const i = Math.floor(u);
  const j = Math.floor(v);
  const fu = u - i;
  const fv = v - j;
  const su = fu * fu * (3 - 2 * fu);
  const sv = fv * fv * (3 - 2 * fv);
  const a = hash2(i, j, salt);
  const b = hash2(i + 1, j, salt);
  const c = hash2(i, j + 1, salt);
  const d = hash2(i + 1, j + 1, salt);
  return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv;
}

/* ------------------------------------------------------------------ */
/* The hill                                                            */
/* ------------------------------------------------------------------ */

/* A polygon of vertices [x, y, z, nx, ny, nz, f0, f1] cut where its field
 * `k` crosses `t`: what is under it and what is over it. */
function cut(poly, k, t) {
  const under = [];
  const over = [];
  for (let i = 0; i < poly.length; i += 1) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const fa = a[k] - t;
    const fb = b[k] - t;
    (fa < 0 ? under : over).push(a);
    if ((fa < 0) !== (fb < 0)) {
      const u = fa / (fa - fb);
      const m = a.map((v, q) => v + (b[q] - v) * u);
      under.push(m);
      over.push(m);
    }
  }
  return [under, over];
}

/* A node and the eight round it, and how much each counts. */
const ROUND = [[0, 0, 0.25], [-1, 0, 0.125], [1, 0, 0.125], [0, -1, 0.125], [0, 1, 0.125], [-1, -1, 0.0625], [1, -1, 0.0625], [-1, 1, 0.0625], [1, 1, 0.0625]];

/*
 * `paint` is { fields(slope, h, x, z) -> [f0, f1], bands: [[limit,
 * material] ...] over f0 (the last limit Infinity; a material may be a pair
 * split by f1 at 0), trench(kind) }. `ends` are the course's two ends, each
 * { x, z, hx, hz } looking off the course.
 */
export function drawHill(kit, ground, paint, ends) {
  const { x0, step, n, H } = ground.grid;
  const bins = new Bins();
  const nr = { s: 0, d: 0, half: 0, leg: 0 };
  const trenchOf = (x, z, h) => {
    for (const t of ground.trenches) {
      if (x > t.x0 && x < t.x1 && z > t.z0 && z < t.z1 && h < t.floor + 0.5 && h > t.floor - 0.6) {
        return t.water ? 'water' : 'road';
      }
    }
    return null;
  };
  const at = (i, j) => H[(j < 0 ? 0 : (j > n - 1 ? n - 1 : j)) * n + (i < 0 ? 0 : (i > n - 1 ? n - 1 : i))];
  /* a node: where it is, which way the ground faces there, its fields */
  const nodes = new Array(n * n);
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const x = x0 + i * step;
      const z = x0 + j * step;
      const y = at(i, j);
      const gx = (at(i + 1, j) - at(i - 1, j)) / (2 * step);
      const gz = (at(i, j + 1) - at(i, j - 1)) / (2 * step);
      const l = Math.sqrt(gx * gx + gz * gz + 1);
      /* the paint goes by the slope of the ground round about, not of the
       * one cell: a single steep node paints a red triangle on a brown hill,
       * and that is a polygon and not a patch of scree */
      let slope = 0;
      for (const [a, b, w] of ROUND) {
        const sx = (at(i + a + 1, j + b) - at(i + a - 1, j + b)) / (2 * step);
        const sz = (at(i + a, j + b + 1) - at(i + a, j + b - 1)) / (2 * step);
        slope += w * Math.sqrt(sx * sx + sz * sz);
      }
      const f = paint.fields(slope, y, x, z);
      nodes[j * n + i] = [x, y, z, -gx / l, 1 / l, -gz / l, f[0], f[1]];
    }
  }
  const put = (poly, chunk, m) => {
    if (poly.length < 3) {
      return;
    }
    const b = bins.of(chunk, m);
    const a = poly[0];
    for (let k = 1; k + 1 < poly.length; k += 1) {
      for (const v of [a, poly[k], poly[k + 1]]) {
        b.pos.push(v[0], v[1], v[2]);
        b.nor.push(v[3], v[4], v[5]);
      }
    }
  };
  /* under the course's own slab, which does not run on past its ends */
  const under = (v) => ground.near(v[0], v[2], nr) && !ends.some((e) => (v[0] - e.x) * e.hx + (v[2] - e.z) * e.hz > 0);
  const tri = (a, b, c) => {
    if (under(a) && under(b) && under(c)) {
      return;
    }
    const mx = (a[0] + b[0] + c[0]) / 3;
    const mz = (a[2] + b[2] + c[2]) / 3;
    const chunk = chunkOf(mx, mz);
    /* faced up: seen from above, counter clockwise */
    let poly = [a, c, b];
    const t = trenchOf(mx, mz, (a[1] + b[1] + c[1]) / 3);
    if (t) {
      put(poly, chunk, paint.trench(t));
      return;
    }
    for (const [limit, m] of paint.bands) {
      let part = poly;
      if (limit < Infinity) {
        const [under, over] = cut(poly, 6, limit);
        part = under;
        poly = over;
      }
      if (Array.isArray(m)) {
        const [lo, hi] = cut(part, 7, 0);
        put(lo, chunk, m[0]);
        put(hi, chunk, m[1]);
      } else {
        put(part, chunk, m);
      }
      if (poly.length < 3) {
        break;
      }
    }
  };
  for (let j = 0; j + 1 < n; j += 1) {
    for (let i = 0; i + 1 < n; i += 1) {
      const a = nodes[j * n + i];
      const b = nodes[j * n + i + 1];
      const c = nodes[(j + 1) * n + i];
      const d = nodes[(j + 1) * n + i + 1];
      /* the cell's two triangles, either side of the (i, j) to (i + 1,
       * j + 1) diagonal, as ./ground.js hill() reads them */
      tri(a, b, d);
      tri(a, d, c);
    }
  }
  bins.give(kit);
}
export { noise as paintNoise };

/* ------------------------------------------------------------------ */
/* The pines                                                           */
/* ------------------------------------------------------------------ */

/*
 * `list` is B.pines: { x, y, z, h, r, light, near } with y the foot of the
 * trunk and r the lowest boughs' reach. Six tiers with a ragged hem near
 * the line, five plainer ones past it, and three of six sides on Low.
 */
export function drawPines(kit, list, low) {
  const bins = new Bins();
  for (const t of list) {
    const near = t.near && !low;
    const tiers = near ? 6 : (low ? 3 : 5);
    const sides = near ? 26 : (low ? 6 : 14);
    /* how far up the last tier starts: high, or the top of every tree is one
     * plain cone */
    const climb = low ? 0.86 : 0.98;
    const chunk = chunkOf(t.x, t.z);
    const base = 1.25;
    const top = t.h;
    const seed = hash2(Math.round(t.x * 7), Math.round(t.z * 7), 19);
    const tone = [t.light ? 'dhPineLight' : 'dhPine', t.light ? 'dhPine' : 'dhPineDeep'];
    /* the crown's middle, which every bough is shaded about */
    const cy = t.y + base + (top - base) * 0.34;
    const N = (b, x, y, z) => {
      let nx = x - t.x;
      let ny = (y - cy) * 0.32 + 0.16 * t.r;
      let nz = z - t.z;
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      nx /= l;
      ny /= l;
      nz /= l;
      b.nor.push(nx, ny, nz);
    };
    for (let k = 0; k < tiers; k += 1) {
      const u = k / tiers;
      const y0 = t.y + base + (top - base) * (u * climb);
      const y1 = k === tiers - 1 ? t.y + top : t.y + base + (top - base) * Math.min(0.97, u * climb + 0.44 - 0.12 * u);
      const rk = t.r * (1 - 0.8 * u) * (0.93 + 0.14 * hash2(k, Math.round(seed * 999), 3));
      const spin = seed * 6.28 + k * 1.1;
      const b = bins.of(chunk, tone[k % 2]);
      const dark = low ? null : bins.of(chunk, 'dhPineDeep');
      const hem = [];
      const mid = [];
      for (let i = 0; i < sides; i += 1) {
        const a = spin + (i / sides) * 6.28318;
        const tip = i % 2 === 0;
        const jag = low ? 1 : (tip ? 1.02 + 0.14 * hash2(i, k, 5) : 0.84);
        const r = rk * jag;
        const y = y0 - (low ? 0 : (tip ? 0.1 * rk : -0.13 * rk));
        const c = Math.cos(a);
        const s = Math.sin(a);
        hem.push([t.x + c * r, y, t.z + s * r]);
        /* the bough's back, a little hollow, so a tier flares at its hem */
        mid.push([t.x + c * rk * 0.36, y0 + (y1 - y0) * 0.44, t.z + s * rk * 0.36]);
      }
      const apex = [t.x, y1, t.z];
      const put = (q, p0, p1, p2) => {
        for (const p of [p0, p1, p2]) {
          q.pos.push(p[0], p[1], p[2]);
          N(q, p[0], p[1], p[2]);
        }
      };
      for (let i = 0; i < sides; i += 1) {
        const j = (i + 1) % sides;
        if (near) {
          put(b, hem[i], mid[i], hem[j]);
          put(b, hem[j], mid[i], mid[j]);
          put(b, mid[i], apex, mid[j]);
        } else {
          put(b, hem[i], apex, hem[j]);
        }
        if (dark && (near || k === 0)) {
          const under = [t.x, y0 + rk * 0.22, t.z];
          for (const p of [hem[j], under, hem[i]]) {
            dark.pos.push(p[0], p[1], p[2]);
            dark.nor.push(0, -1, 0);
          }
        }
      }
    }
  }
  bins.give(kit);
}

/* ------------------------------------------------------------------ */
/* The rocks                                                           */
/* ------------------------------------------------------------------ */

/* `list` is B.rocks: { x, y, z, r, h, m, spin }, y the ground there. */
export function drawRocks(kit, list, low) {
  const ball = new THREE.IcosahedronGeometry(1, low ? 1 : 3);
  const src = ball.attributes.position;
  for (const k of list) {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(src.count * 3);
    const salt = Math.round(k.spin * 1000);
    const c = Math.cos(k.spin);
    const s = Math.sin(k.spin);
    const shape = (x, y, z) => {
      /* pushed about by two waves of noise on the sphere, then planed: a
       * boulder has faces, a few big ones, with round edges between */
      const w = noise(x * 1.6 + 7, y * 1.6 + z * 1.1 + 3, 1, salt) - 0.5;
      const v = noise(x * 3.7 - z * 1.3 + 11, y * 3.7 + 5, 1, salt + 1) - 0.5;
      let r = 1 + 0.42 * w + 0.13 * v;
      for (let q = 0; q < 5; q += 1) {
        const a = hash2(q, salt, 31) * 6.283;
        const e = hash2(q, salt, 37) * 1.1 - 0.1;
        const ce = Math.cos(e);
        const d = x * Math.cos(a) * ce + y * Math.sin(e) + z * Math.sin(a) * ce;
        if (d > 0.1) {
          r = Math.min(r, 0.8 / d + 0.02);
        }
      }
      return r;
    };
    for (let i = 0; i < src.count; i += 1) {
      const x = src.getX(i);
      const y = src.getY(i);
      const z = src.getZ(i);
      const r = shape(x, y, z);
      const px = x * r * k.r * 1.12;
      const pz = z * r * k.r * 0.95;
      const py = y > 0 ? y * r * k.h : y * r * Math.min(k.h, 0.9);
      pos[i * 3] = k.x + px * c - pz * s;
      pos[i * 3 + 1] = k.y + py;
      pos[i * 3 + 2] = k.z + px * s + pz * c;
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    /* the icosahedron is not indexed: normals are met by place */
    g.computeVertexNormals();
    const nor = g.attributes.normal;
    const sum = new Map();
    const keyOf = (i) => `${Math.round(src.getX(i) * 500)},${Math.round(src.getY(i) * 500)},${Math.round(src.getZ(i) * 500)}`;
    for (let i = 0; i < src.count; i += 1) {
      const q = keyOf(i);
      const v = sum.get(q) || [0, 0, 0];
      v[0] += nor.getX(i);
      v[1] += nor.getY(i);
      v[2] += nor.getZ(i);
      sum.set(q, v);
    }
    for (let i = 0; i < src.count; i += 1) {
      const v = sum.get(keyOf(i));
      const l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1;
      nor.setXYZ(i, v[0] / l, v[1] / l, v[2] / l);
    }
    kit.begin(0, 0, 0, 0, chunkOf(k.x, k.z));
    kit.add(k.m, g);
  }
  ball.dispose();
}

/* ------------------------------------------------------------------ */
/* The glass                                                           */
/* ------------------------------------------------------------------ */

/* `list` is B.panes: { m, f, u0, y0, u1, y1, d }, a quad each, on face f. */
export function drawPanes(kit, list) {
  const bins = new Bins();
  for (const p of list) {
    const { f } = p;
    const at = f.at + f.sign * p.d;
    const q = (u, y) => (f.n === 'x' ? [at, y, u] : [u, y, at]);
    /* the reader's left to right runs one way on +z and -x and the other
     * on the other two */
    const flip = (f.n === 'z') === (f.sign > 0);
    const l = flip ? p.u0 : p.u1;
    const r = flip ? p.u1 : p.u0;
    const a = q(l, p.y0);
    const b = q(r, p.y0);
    const c = q(r, p.y1);
    const d = q(l, p.y1);
    const bin = bins.of(chunkOf(a[0], a[2]), p.m);
    const n = f.n === 'x' ? [f.sign, 0, 0] : [0, 0, f.sign];
    for (const v of [a, b, c, a, c, d]) {
      bin.pos.push(v[0], v[1], v[2]);
      bin.nor.push(n[0], n[1], n[2]);
    }
  }
  bins.give(kit);
}

/* ------------------------------------------------------------------ */
/* Lanterns, flowers and blossom                                       */
/* ------------------------------------------------------------------ */

/*
 * `list` is B.balls: { m, x, y, z, r, sy, fine, near }. A small one is a
 * round ball. A big one, a tree's crown, is a clump: a ball of leaves with
 * lobes all over it, shaded as one round mass so the light falls on the tree
 * and not on each lobe. The leaves themselves are ./skin.js's.
 */
export function drawBalls(kit, list, low, cellOf) {
  const small = [new THREE.SphereGeometry(1, 8, 6), new THREE.SphereGeometry(1, 14, 10)];
  const big = new THREE.SphereGeometry(1, low ? 10 : 26, low ? 7 : 18);
  const m4 = new THREE.Matrix4();
  for (const b of list) {
    if (low && b.fine) {
      continue;
    }
    kit.begin(0, 0, 0, 0, cellOf(b, b.x, b.z));
    if (b.r < 1) {
      m4.makeScale(b.r, b.r * b.sy, b.r).setPosition(b.x, b.y, b.z);
      kit.add(b.m, small[b.r < 0.17 || low ? 0 : 1], m4.clone());
      continue;
    }
    const g = big.clone();
    const p = g.attributes.position;
    const salt = Math.round(hash2(Math.round(b.x * 9), Math.round(b.z * 9), 4) * 900);
    for (let i = 0; i < p.count; i += 1) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      /* lobes: the nearest of a few dozen bumps, as clouds are drawn */
      let near = 9;
      for (let k = 0; k < 26; k += 1) {
        const v = 1 - (2 * (k + 0.5)) / 26;
        const q = Math.sqrt(1 - v * v);
        const a = k * 2.399 + salt;
        const dx = x - q * Math.cos(a);
        const dy = y - v;
        const dz = z - q * Math.sin(a);
        near = Math.min(near, dx * dx + dy * dy + dz * dz);
      }
      const s = 1.07 - 0.75 * Math.min(0.22, near);
      p.setXYZ(i, b.x + x * s * b.r, b.y + y * s * b.r * b.sy, b.z + z * s * b.r);
    }
    kit.add(b.m, g);
  }
  small[0].dispose();
  small[1].dispose();
  big.dispose();
}
