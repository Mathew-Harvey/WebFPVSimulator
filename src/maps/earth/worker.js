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

import { layout } from './plan.js';
import { LOOKS } from './looks/fremantle.js';
import { MATERIALS } from '../../props/earth.js';

let place = null;

const bytes = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];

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
        normal[o] = x * k;
        normal[o + 1] = y * k;
        normal[o + 2] = z * k;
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
  const tiers = {
    mm: pack([...base, ...bins.filter((b) => b.chunk.startsWith('mm'))]),
    ff: pack([...base, ...bins.filter((b) => b.far)]),
    nn: pack(bins.filter((b) => b.fine)),
  };
  const solids = new Float64Array(I.P.list.length * 8);
  I.P.list.forEach((p, i) => solids.set(p.t === 'box' ? [1, ...p.lo, ...p.hi] : [0, ...p.a, ...p.b, p.r], i * 8));
  const move = [solids.buffer, ...Object.values(tiers).flatMap((t) => [t.pos.buffer, t.normal.buffer, t.color.buffer, t.tint.buffer])];
  self.postMessage({ key, tiers, solids, ms: performance.now() - t0 }, move);
};
