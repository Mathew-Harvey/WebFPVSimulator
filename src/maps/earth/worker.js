/*
 * worker.js: one square of a real place, made off the main thread.
 *
 * It is told the place once, and then a square at a time. For each it runs
 * the same plan the loading screen runs (plan.js) and answers with arrays
 * ready for the card and for the plant: the fronts whole, the fronts from
 * far off, the fine work, and the solids. The arrays are handed over, not
 * copied. Nothing here touches Three or the page.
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

import { layout, SOLID_KINDS } from './plan.js';
import { LOOKS } from './looks/fremantle.js';
import { MATERIALS } from '../../props/earth.js';

let place = null;

const bytes = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];

/* A ball of 80 faces, unit size: triangles as nine numbers. */
const BALL = (() => {
  const t = (1 + Math.sqrt(5)) / 2;
  const v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
  const f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const unit = (p) => p.map((x) => x / Math.hypot(...p));
  const mid = (a, b) => unit(a.map((x, i) => x + b[i]));
  return f.flatMap(([i, j, k]) => {
    const [a, b, c] = [v[i], v[j], v[k]].map(unit);
    const [d, e, g] = [mid(a, b), mid(b, c), mid(c, a)];
    return [[a, d, g], [d, b, e], [g, e, c], [d, e, g]];
  });
})();

/* The trees, trunks, lamps and columns, which plan.js leaves to the kit
 * (drawIsle) when the place is built before take-off. */
function rounds(I) {
  const bins = new Map();
  const bin = (mat) => bins.get(mat) || bins.set(mat, { mat, pos: [], nor: [] }).get(mat);
  const put = (b, p, n) => {
    b.pos.push(...p);
    b.nor.push(...n);
  };
  for (const o of I.balls) {
    const b = bin(o.m);
    const c = o.crown || [o.x, o.y, o.z];
    const sy = o.crownSy || o.sy;
    for (const tri of BALL) {
      for (const [x, y, z] of tri) {
        const p = [o.x + x * o.r, o.y + y * o.r * o.sy, o.z + z * o.r];
        /* a lump is lit as part of its crown, as the kit's are */
        const n = [p[0] - c[0], (p[1] - c[1]) / (sy * sy), p[2] - c[2]];
        const l = Math.hypot(...n) || 1;
        put(b, p, n.map((v) => v / l));
      }
    }
  }
  const tube = (mat, a, c, r0, r1, seg) => {
    const d = c.map((v, i) => v - a[i]);
    const l = Math.hypot(...d);
    const w = d.map((v) => v / l);
    const h = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    const e = cross(h, w);
    const u = e.map((v) => v / Math.hypot(...e));
    const v = cross(w, u);
    const at = (k, r, o) => {
      const t = (k / seg) * Math.PI * 2;
      const n = u.map((x, i) => x * Math.cos(t) + v[i] * Math.sin(t));
      return [n.map((x, i) => o[i] + x * r), n];
    };
    const b = bin(mat);
    for (let k = 0; k < seg; k += 1) {
      const [p, np] = at(k, r0, a);
      const [q, nq] = at(k + 1, r0, a);
      const [s] = at(k + 1, r1, c);
      const [t] = at(k, r1, c);
      put(b, [...p, ...q, ...s, ...p, ...s, ...t], [...np, ...nq, ...nq, ...np, ...nq, ...np]);
      put(b, [...t, ...s, ...c], [...w, ...w, ...w]);
    }
  };
  for (const c of I.cyls) {
    tube(c.m, c.a, c.b, c.r, c.rTop ?? c.r, c.seg || 8);
  }
  for (const p of I.P.list) {
    if (p.t === 'cap' && p.draw !== false) {
      tube(p.m, p.a, p.b, p.r, p.r, 8);
    }
  }
  return [...bins.values()];
}

/* A tier's bins as one run of vertices. Normals are bytes: a wall has six
 * ways to face and a slant a few more. */
function pack(bins) {
  const n = bins.reduce((t, b) => t + b.pos.length / 3, 0);
  const pos = new Float32Array(n * 3);
  const normal = new Int8Array(n * 4);
  const color = new Uint8Array(n * 4);
  const tint = new Uint8Array(n * 4);
  let at = 0;
  for (const b of bins) {
    const m = MATERIALS[b.mat];
    const [c, t] = [bytes(m.c), bytes(m.tint)];
    const p = b.pos;
    pos.set(p, at * 3);
    for (let i = 0; i < p.length; i += 9) {
      const [ux, uy, uz] = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]];
      const [vx, vy, vz] = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]];
      const x = uy * vz - uz * vy;
      const y = uz * vx - ux * vz;
      const z = ux * vy - uy * vx;
      const k = 127 / (Math.hypot(x, y, z) || 1);
      for (let j = 0; j < 3; j += 1) {
        const o = (at + i / 3 + j) * 4;
        const q = b.nor;
        normal[o] = q ? q[i + j * 3] * 127 : x * k;
        normal[o + 1] = q ? q[i + j * 3 + 1] * 127 : y * k;
        normal[o + 2] = q ? q[i + j * 3 + 2] * 127 : z * k;
        color.set(c, o);
        tint.set(t, o);
      }
    }
    at += p.length / 3;
  }
  return { n, pos, normal, color, tint };
}

self.onmessage = ({ data }) => {
  if (data.place) {
    place = data.place;
    return;
  }
  const t0 = performance.now();
  const { key, x0, z0, size } = data;
  const { S, I } = layout(place, LOOKS, (x, z) => x >= x0 && x < x0 + size && z >= z0 && z < z0 + size);
  const bins = [...S.bins.values()];
  const base = bins.filter((b) => !b.fine && !b.far && b.chunk.startsWith('ew'));
  base.push(...rounds(I));
  const tiers = {
    mm: pack([...base, ...bins.filter((b) => b.chunk.startsWith('mm'))]),
    ff: pack([...base, ...bins.filter((b) => b.far)]),
    nn: pack(bins.filter((b) => b.fine)),
  };
  /* nine numbers a solid: its kind, box or not, two corners or ends, r */
  const kind = (p) => Math.max(0, SOLID_KINDS.indexOf(p.kind));
  const list = I.P.list.filter((p) => p.solid !== false);
  const solids = new Float64Array(list.length * 9);
  list.forEach((p, i) => solids.set(p.t === 'box' ? [kind(p), 1, ...p.lo, ...p.hi, 0] : [kind(p), 0, ...p.a, ...p.b, p.r], i * 9));
  const move = [solids.buffer, ...Object.values(tiers).flatMap((t) => [t.pos.buffer, t.normal.buffer, t.color.buffer, t.tint.buffer])];
  self.postMessage({ key, tiers, solids, ms: performance.now() - t0 }, move);
};
