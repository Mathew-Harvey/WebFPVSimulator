/*
 * nature.js: the hill, the pines and the rocks of the two downhill courses,
 * drawn the way a painted background is rather than the way a mesh is made.
 *
 * THE HILL is the ground grid's own triangles, to the millimetre what the
 * physics stands on, but its normals are the ground's own slope read
 * smoothly from node to node, so the light turns over a rise in one line
 * and not a facet at a time. What lies on it, meadow or scree, is painted a
 * pixel at a time by ./land.js.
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
import {
  hash2, noise, outOf, LEDGE_DEEP, ledgeTop,
} from './ground.js';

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

/* ------------------------------------------------------------------ */
/* The hill                                                            */
/* ------------------------------------------------------------------ */

/* A node and the eight round it, and how much each counts. */
const ROUND = [[0, 0, 0.25], [-1, 0, 0.125], [1, 0, 0.125], [0, -1, 0.125], [0, 1, 0.125], [-1, -1, 0.0625], [1, -1, 0.0625], [-1, 1, 0.0625], [1, 1, 0.0625]];

/*
 * `paint` is { fields(slope, h, x, z) -> [how steep, which floor], what the
 * hill's shader reads (./land.js), trench(kind) -> material }; `into` its
 * LandBins. `ends` are the course's two ends, each { x, z, hx, hz } looking
 * off the course.
 */
export function drawHill(kit, ground, paint, ends, into) {
  const { x0, step, n, H } = ground.grid;
  const bins = new Bins();
  const nr = { s: 0, d: 0, half: 0, leg: 0 };
  const trenchOf = (x, z, h) => {
    /* a cut ends at the foot of the wall round the plot (./ground.js) */
    if (ground.style.rim > 0 && outOf(ground.style, x, z) > ground.style.plot - 4) {
      return null;
    }
    for (const t of ground.trenches) {
      if (x > t.x0 && x < t.x1 && z > t.z0 && z < t.z1 && h < t.floor + 0.5 && h > t.floor - 0.6) {
        return t.water ? 'water' : (/road/.test(t.name) || ground.style.rim <= 0 ? 'road' : 'worn');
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
      nodes[j * n + i] = { p: [x, y, z], n: [-gx / l, 1 / l, -gz / l], a: f };
    }
  }
  /* under the course's own slab, which does not run on past its ends */
  const under = ({ p }) => ground.near(p[0], p[2], nr) && !ends.some((e) => (p[0] - e.x) * e.hx + (p[2] - e.z) * e.hz > 0);
  const tri = (a, b, c) => {
    if (under(a) && under(b) && under(c)) {
      return;
    }
    const mx = (a.p[0] + b.p[0] + c.p[0]) / 3;
    const mz = (a.p[2] + b.p[2] + c.p[2]) / 3;
    const t = trenchOf(mx, mz, (a.p[1] + b.p[1] + c.p[1]) / 3);
    /* faced up: seen from above, counter clockwise */
    if (t === 'worn') {
      /* under a jump with no road through it: the hill, trodden bare in
       * patches. A square of road colour lay there on the meadow */
      const bare = (v) => ({ p: v.p, n: v.n, a: [Math.min(0.3, v.a[0]), Math.max(0.42, v.a[1])] });
      into.tri(bare(a), bare(c), bare(b), mx, mz);
    } else if (t) {
      const q = bins.of(chunkOf(mx, mz), paint.trench(t));
      for (const v of [a, c, b]) {
        q.pos.push(...v.p);
        q.nor.push(...v.n);
      }
    } else {
      into.tri(a, c, b, mx, mz);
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
 * The surfers' coast stands these; the bikes' are ./real/forest.js's. `list`
 * is B.pines: { x, y, z, h, r, light, near } with y the foot of the
 * trunk and r the lowest boughs' reach. Six tiers with a ragged hem near
 * the line, five plainer ones past it, and on Low four of ten
 * sides near it and three of six past it.
 */
export function drawPines(kit, list, low) {
  const bins = new Bins();
  for (const t of list) {
    const near = t.near && !low;
    const tiers = near ? 6 : (low ? (t.near ? 4 : 3) : 5);
    const sides = near ? 26 : (low ? (t.near ? 10 : 6) : 14);
    /* how far up the last tier starts: high, or the top of every tree is one
     * plain cone */
    const climb = low ? (t.near ? 0.94 : 0.86) : 0.98;
    const chunk = t.chunk || chunkOf(t.x, t.z);
    const base = 1.25;
    const top = t.h;
    const seed = hash2(Math.round(t.x * 7), Math.round(t.z * 7), 19);
    /* one in eight has turned: larches go gold while the pines stay green,
     * in drifts and not one here and one there */
    const gold = noise(t.x, t.z, 26, 41) * 0.7 + seed * 0.3 > 0.68;
    const tone = gold ? ['dhLarch', 'dhLarchDeep'] : [t.light ? 'dhPineLight' : 'dhPine', t.light ? 'dhPine' : 'dhPineDeep'];
    /* the crown's middle, which every bough is shaded about */
    const cy = t.y + base + (top - base) * 0.34;
    /* `under` is how far up beneath the tier above a point is. It turns the
     * point's face to the ground, so every tier carries the shade of the one
     * over it in the light's own cut edge, and it costs a frame nothing. */
    const N = (b, x, y, z, under) => {
      let nx = x - t.x;
      let ny = (y - cy) * 0.32 + 0.16 * t.r;
      let nz = z - t.z;
      if (under) {
        const q = Math.sqrt(nx * nx + nz * nz) || 1;
        nx *= (0.4 * t.r) / q;
        nz *= (0.4 * t.r) / q;
        ny = -under * t.r;
      }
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
      const dark = low ? null : bins.of(chunk, gold ? 'dhLarchDeep' : 'dhPineDeep');
      const hem = [];
      const mid = [];
      for (let i = 0; i < sides; i += 1) {
        const a = spin + (i / sides) * 6.28318;
        const tip = i % 2 === 0;
        const jag = tip ? 1.02 + 0.14 * hash2(i, k, 5) : (low ? 0.8 : 0.84);
        const r = rk * jag;
        const y = y0 - (tip ? 0.1 * rk : -0.13 * rk);
        const c = Math.cos(a);
        const s = Math.sin(a);
        hem.push([t.x + c * r, y, t.z + s * r]);
        /* the bough's back, a little hollow, so a tier flares at its hem */
        mid.push([t.x + c * rk * 0.36, y0 + (y1 - y0) * 0.44, t.z + s * rk * 0.36]);
      }
      const apex = [t.x, y1, t.z];
      const shade = k === tiers - 1 ? 0 : 0.55;
      const put = (q, p0, p1, p2) => {
        for (const p of [p0, p1, p2]) {
          q.pos.push(p[0], p[1], p[2]);
          N(q, p[0], p[1], p[2], p === apex ? shade : 0);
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

/* How far out one of them comes along a unit way from its middle, before it is
 * stretched to its size: what it is drawn from, and what may stand in for it. */
export function rockShape(k) {
  const salt = Math.round(k.spin * 1000);
  return (x, y, z) => {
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
}

/* `list` is B.rocks: { x, y, z, r, h, m, spin }, y the ground there. */
export function drawRocks(kit, list, low, sized = null) {
  const balls = new Map();
  for (const k of list) {
    /* `sized` is how fine one of its size is cut, where there are hundreds */
    const fine = sized ? sized(k.r) : (low ? 1 : 3);
    if (!balls.has(fine)) {
      balls.set(fine, new THREE.IcosahedronGeometry(1, fine));
    }
    const src = balls.get(fine).attributes.position;
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(src.count * 3);
    const c = Math.cos(k.spin);
    const s = Math.sin(k.spin);
    const shape = rockShape(k);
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
    kit.begin(0, 0, 0, 0, k.chunk || chunkOf(k.x, k.z));
    kit.add(k.m, g);
  }
  balls.forEach((g) => g.dispose());
}

/*
 * THE LEDGES: the rock either side of a hole in the mountain (`B.ledges`, a
 * piece of wall each: { alongX, u0, u1, front, sd, y0, y1 }, `front` its face
 * to the hole and `sd` the way it goes back from it, 4.8 m). Its solid is a
 * box, and this is drawn inside the box and never far from it: a face broken
 * in courses that stand a hand or two behind each other, an edge that is worn
 * off and a top that is not level. Pieces side by side are one ledge, and it
 * steps down inside the higher one. Each block of it is lit as one plane, and
 * all of it is painted with the hill (`into`, its LandBins), so the top is the
 * meadow where the ground behind it is meadow, and rock where that is cliff.
 */
export function drawLedges(list, ground, paint, tier, into) {
  /* how many courses the face is broken in, and how long a block is */
  const [courses, long] = { low: [1, 4], medium: [2, 3] }[tier] || [3, 2];
  const runs = [];
  for (const q of [...list].sort((a, b) => a.alongX - b.alongX || a.sd - b.sd || a.front - b.front || a.u0 - b.u0)) {
    const last = runs[runs.length - 1];
    const p = last && last[last.length - 1];
    if (p && p.alongX === q.alongX && p.sd === q.sd && p.front === q.front && Math.abs(p.u1 - q.u0) < 0.01) {
      last.push(q);
    } else {
      runs.push([q]);
    }
  }
  for (const run of runs) {
    const { alongX, front, sd } = run[0];
    const from = run[0].u0;
    const to = run[run.length - 1].u1;
    const n = Math.max(1, Math.round((to - from) / long));
    const salt = Math.round(front * 7 + sd * 3 + (alongX ? 50 : 0));
    const topAt = (u, d) => run.reduce((y, q) => (u > q.u0 - 0.9 && u < q.u1 + 0.9 ? Math.min(y, ledgeTop(q, d)) : y), Infinity);
    const at = (u, d, y) => (alongX ? [u, y, front + sd * d] : [front + sd * d, y, u]);
    const cols = [];
    for (let i = 0; i <= n; i += 1) {
      const own = i === 0 || i === n;
      const u = from + ((to - from) * (i + (own ? 0 : (hash2(i, salt, 3) - 0.5) * 0.6))) / n;
      const top = topAt(u, 0);
      const crest = topAt(u, LEDGE_DEEP);
      const { y0 } = run[0];
      const r = (k) => hash2(i, salt + k, 11);
      const c = [at(u, 0.05, y0)];
      const worn = 0.3 + 0.5 * r(1);
      for (let k = 1; k < courses; k += 1) {
        c.push(at(u, 0.05 + 0.4 * r(k + 4), y0 + (top - worn - y0) * ((k + 0.7 * (r(k + 8) - 0.5)) / courses)));
      }
      c.push(at(u, 0.05 + 0.25 * r(2), top - worn));
      const set = 0.4 + 0.7 * r(3);
      c.push(at(u, set, topAt(u, set) - 0.04 - 0.2 * r(9)));
      c.push(at(u, LEDGE_DEEP - 0.05, crest - 0.04 - 0.3 * r(10)));
      c.push(at(u, LEDGE_DEEP - 0.05, Math.max(y0, crest - 3)));
      cols.push(c);
    }
    /* a flat block of it, turned to look the way `out` does */
    const block = (steep, pts, u, out) => {
      const [a, b, c] = pts;
      const d = pts[3] || a;
      const e = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const f = [d[0] - b[0], d[1] - b[1], d[2] - b[2]];
      const v = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      const l = (Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1) * (v[0] * out[0] + v[1] * out[1] + v[2] * out[2] < 0 ? -1 : 1);
      const w = v.map((k) => k / l);
      const mid = at(u, 2, 0);
      /* no meadow on a block that itself lies steep */
      const lie = Math.max(steep, Math.sqrt(w[0] * w[0] + w[2] * w[2]) / Math.max(0.2, w[1]));
      const q = pts.map((p) => ({ p, n: w, a: paint.fields(lie, p[1], p[0], p[2]) }));
      const tri = (x, y, z) => (l > 0 ? into.tri(x, y, z, mid[0], mid[2]) : into.tri(x, z, y, mid[0], mid[2]));
      tri(q[0], q[1], q[2]);
      if (q.length > 3) {
        tri(q[0], q[2], q[3]);
      }
    };
    /* how steep the hill is behind it */
    const behind = (u) => {
      const p = at(u, LEDGE_DEEP + 0.8, 0);
      const q = at(u, LEDGE_DEEP + 4.8, 0);
      return Math.abs(ground.hill(q[0], q[2]) - ground.hill(p[0], p[2])) / 4;
    };
    const w0 = at(0, 0, 0);
    const dir = (q) => [q[0] - w0[0], q[1] - w0[1], q[2] - w0[2]];
    const face = dir(at(0, -1, 0.2));
    const back = dir(at(0, 1, 0.2));
    for (let i = 0; i < n; i += 1) {
      const last = cols[i].length - 2;
      for (let k = 0; k <= last; k += 1) {
        const u = from + ((to - from) * (i + 0.5)) / n;
        block(k === last - 1 ? behind(u) : 3, [cols[i][k], cols[i + 1][k], cols[i + 1][k + 1], cols[i][k + 1]], u, k === last ? back : (k === last - 1 ? [0, 1, 0] : face));
      }
    }
    for (const [c, u] of [[cols[0], from], [cols[n], to]]) {
      for (let k = 1; k + 1 < c.length; k += 1) {
        block(3, [c[0], c[k], c[k + 1]], u, dir(at(u === from ? -1 : 1, 0, 0)));
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Lanterns, flowers and blossom                                       */
/* ------------------------------------------------------------------ */

/* The leaves of one crown: folded diamonds stood off it in a spiral, each
 * turned its own way and lit as the crown is where it stands. */
function leavesOf(b, n, salt) {
  const pos = [];
  const nor = [];
  for (let k = 0; k < n; k += 1) {
    const v = 1 - (1.86 * (k + 0.5)) / n;
    const q = Math.sqrt(1 - v * v);
    const a = k * 2.399963 + salt;
    const o = [q * Math.cos(a), v, q * Math.sin(a)];
    const r1 = hash2(k, salt, 1);
    const r2 = hash2(k, salt, 2);
    const at = 0.9 + 0.12 * r1;
    const c = [b.x + o[0] * at * b.r, b.y + o[1] * at * b.r * b.sy, b.z + o[2] * at * b.r];
    const size = Math.min(0.5, 0.17 * b.r) * (0.8 + 0.6 * r2);
    /* two ways across it, turned by its own roll */
    const t = r2 * 6.283;
    const e1 = [-Math.sin(a), 0, Math.cos(a)];
    const e2 = [-o[1] * Math.cos(a), q, -o[1] * Math.sin(a)];
    const u = [0, 1, 2].map((i) => e1[i] * Math.cos(t) + e2[i] * Math.sin(t));
    const w = [0, 1, 2].map((i) => e2[i] * Math.cos(t) - e1[i] * Math.sin(t));
    const P = (x, y, z) => [0, 1, 2].map((i) => c[i] + (u[i] * x + w[i] * y + o[i] * z) * size);
    const four = [P(-1, 0, 0.32), P(0, -0.62, -0.12), P(1, 0, 0.42), P(0, 0.62, -0.12)];
    for (const i of [0, 2, 1, 0, 3, 2]) {
      pos.push(...four[i]);
      nor.push(...o);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex([...Array(pos.length / 3).keys()]);
  return g;
}

/* WHAT GROWS IN A POT, a metre round: a small dark heap with leaves standing
 * out of it all over, each a flat point lying a little down. A ball with a
 * line round it is a ball. It is fewer triangles than the ball was. */
function heapOf(n, salt) {
  const core = new THREE.SphereGeometry(0.66, 6, 4);
  const pos = [...core.toNonIndexed().attributes.position.array];
  const nor = pos.map((v) => v / 0.66);
  core.dispose();
  for (let k = 0; k < n; k += 1) {
    const y = 0.96 - (1.7 * (k + 0.5)) / n;
    const q = Math.sqrt(1 - y * y);
    const a = k * 2.399 + salt;
    const d = [q * Math.cos(a), y, q * Math.sin(a)];
    const l = 1.02 + 0.3 * hash2(k, salt, 7);
    const w = 0.24 + 0.1 * hash2(k, salt, 8);
    /* across it, level with the ground */
    const t = [-Math.sin(a), 0, Math.cos(a)];
    const p = (r, s, dy) => [d[0] * r + t[0] * s, d[1] * r + dy, d[2] * r + t[2] * s];
    const [foot, left, tip, right] = [p(0.5, 0, 0.1), p(0.84, -w, 0.06), p(l, 0, -0.1), p(0.84, w, 0.06)];
    for (const v of [foot, tip, left, foot, right, tip]) {
      pos.push(...v);
      nor.push(d[0], d[1] + 0.3, d[2]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex([...Array(pos.length / 3).keys()]);
  return g;
}

/* A ROPE OF WISTERIA, two high and one to its side, drawn out long by who
 * hangs it: full at the shoulder, a point at its foot, and blossoms all round
 * it, each a folded petal that looks out and a little down, to whoever rides
 * under. Three smooth balls in a string were aubergines, and four times the
 * triangles. */
function ropeOf(n) {
  const wide = (t) => (t < 0.18 ? 0.55 + 2.5 * t : 1 - 0.92 * ((t - 0.18) / 0.82));
  const core = new THREE.CylinderGeometry(0.46, 0.04, 1.8, 5, 1).toNonIndexed();
  const pos = [...core.attributes.position.array];
  const nor = [...core.attributes.normal.array];
  core.dispose();
  for (let k = 0; k < n; k += 1) {
    /* closer together toward the foot, where there is less to go round */
    const t = ((k + 0.5) / n) ** 0.8;
    const a = k * 2.399963;
    const [c, q] = [Math.cos(a), Math.sin(a)];
    const out = wide(t) * (0.66 + 0.22 * hash2(k, 3, 7));
    const size = 0.2 + 0.26 * wide(t);
    const at = [c * out, 1 - 2 * t, q * out];
    /* drawn out to some two and a half times as long as wide, so a petal is
     * made that much shorter here */
    const P = (x, y, z) => [at[0] + (-q * x + c * z) * size, at[1] + (y - 0.3 * z) * size * 0.42, at[2] + (c * x + q * z) * size];
    const four = [P(-1, 0.25, 0.1), P(0, -0.95, 0.75), P(1, 0.25, 0.1), P(0, 0.8, 0.25)];
    for (const i of [0, 2, 1, 0, 3, 2]) {
      pos.push(...four[i]);
      nor.push(c * 0.9, 0.35 - 0.5 * t, q * 0.9);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex([...Array(pos.length / 3).keys()]);
  return g;
}

/*
 * `list` is B.balls: { m, x, y, z, r, sy, fine, near }. A small one is a
 * round ball. A big one, a tree's crown, is a clump: a ball of leaves with
 * lobes all over it, shaded as one round mass so the light falls on the tree
 * and not on each lobe. The leaves themselves are ./skin.js's.
 */
export function drawBalls(kit, list, low, cellOf) {
  const small = [new THREE.SphereGeometry(1, 8, 6), new THREE.SphereGeometry(1, 14, 10)];
  const heaps = low ? [heapOf(14, 1)] : [heapOf(30, 1), heapOf(30, 3)];
  /* a pot's leaves and flowers */
  const heaped = new Set(['dhPlant', 'dhPlantDark', 'dhBougain', 'dhRed', 'dhYellow']);
  const rope = ropeOf(low ? 22 : 44);
  const big = new THREE.SphereGeometry(1, low ? 10 : 16, low ? 7 : 11);
  /* A TREE'S CROWN HAS AN EDGE OF LEAVES: a round lump with a line round it is
   * a balloon on a stick. So many stand off each one, a hand of petals each. */
  const LEAVES = low ? 26 : 92;
  const m4 = new THREE.Matrix4();
  for (const b of list) {
    if (low && b.fine) {
      continue;
    }
    kit.begin(0, 0, 0, 0, cellOf(b, b.x, b.z));
    if (b.r < 1) {
      m4.makeScale(b.r, b.r * b.sy, b.r).setPosition(b.x, b.y, b.z);
      kit.add(b.m, b.m === 'dhWisteria' || b.m === 'dhWisteriaPale' ? rope : heaped.has(b.m) && b.r > 0.12 ? heaps[Math.floor(hash2(Math.round(b.x * 9), Math.round(b.z * 9), 6) * heaps.length)] : small[b.r < 0.17 || low ? 0 : 1], m4.clone());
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
    if (b.m === 'dhSakura') {
      kit.add(b.m, leavesOf(b, LEAVES, salt));
    }
  }
  small[0].dispose();
  small[1].dispose();
  heaps.forEach((g) => g.dispose());
  rope.dispose();
  big.dispose();
}
