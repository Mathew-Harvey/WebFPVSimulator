/*
 * plant.js: where the trees of a real circuit stand: the first rows of its
 * woods, both sides of the road all the way round, and a few on their own
 * where the land is open. What is behind those rows is one crown and part of
 * the ground (woodAt in ./ground.js). Pure data; ./woods.js draws it.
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

import { pointAt } from './course.js';
import { woodAt } from './ground.js';

/* `B.trees` gets { kind, x, y, z, h, spin }, and each a solid: its trunk and
 * the thick of its crown are one upright capsule, so a quad goes between any
 * two and into neither. */
export function plant(B, C, set, R, G, { free, beyond }) {
  const { tall, apart, kinds } = set.woods;
  const cells = new Map();
  const key = (x, z) => Math.floor(x / apart) * 65536 + Math.floor(z / apart);
  const roomy = (x, z, r) => {
    for (let i = -1; i <= 1; i += 1) {
      for (let j = -1; j <= 1; j += 1) {
        for (const [a, b] of cells.get(key(x + i * apart, z + j * apart)) || []) {
          if ((a - x) * (a - x) + (b - z) * (b - z) < r * r) {
            return false;
          }
        }
      }
    }
    return true;
  };
  const kept = new Map();
  for (const [x, z] of B.clear) {
    const k = Math.floor(x / 8) * 65536 + Math.floor(z / 8);
    kept.set(k, true);
  }
  const clear = (x, z) => kept.has(Math.floor(x / 8) * 65536 + Math.floor(z / 8));
  const p = {};
  const rows = 4;
  for (let s = 0; s < C.length; s += apart * 0.82) {
    for (let side = 0; side < 2; side += 1) {
      const sg = side ? 1 : -1;
      const edge = C.edge[side][Math.floor(s / C.step) % C.n];
      for (let r = 0; r < rows; r += 1) {
        const out = 5.5 + r * apart + R.range(0, apart * 0.7);
        const along = s + R.range(-0.35, 0.35) * apart;
        const roll = R.next();
        const big = R.next();
        const pick = R.next();
        const turn = R.range(0, 6.283);
        pointAt(along, sg * (edge + out), p);
        const { x, z } = p;
        /* is there a wood behind here to be the edge of? */
        const wood = woodAt(set, x, z, 60);
        if (roll > (wood > 0.5 ? 0.93 : 0.07)) {
          continue;
        }
        if (beyond(x, z) < 4.2 || !free(x, z, 3) || clear(x, z) || !roomy(x, z, apart * 0.72)) {
          continue;
        }
        let kind = 0;
        while (kind < kinds.length - 1 && pick > kinds[kind][1]) {
          kind += 1;
        }
        const h = (tall[0] + (tall[1] - tall[0]) * big) * (r === 0 ? 0.78 : 1) * (kinds[kind][0] === 'round' ? 0.82 : 1);
        const y = G.land(x, z);
        const k = key(x, z);
        if (!cells.has(k)) {
          cells.set(k, []);
        }
        cells.get(k).push([x, z]);
        B.trees.push({ kind: kinds[kind][0], x, y, z, h, spin: turn });
        const rad = kinds[kind][0] === 'sugi' ? 0.055 * h : 0.05 * h;
        B.cap('dhPine', [x, y - 0.3 + rad, z], [x, y + h * 0.72, z], rad, { kind: 'tree', name: 'tree', draw: false });
      }
    }
  }
}
