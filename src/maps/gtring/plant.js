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

/* What grows where, over what ./circuits.js says of the woods: a name and how
 * much of the wood is that or one before it. */
const GROWS = {
  gtreiho: [['straw', 0.46], ['round', 0.6], ['sugi', 0.88], ['matsu', 1]],
  gtmount: [['gum', 1]],
  gtridge: [['oak', 0.93], ['round', 1]],
  gtnuit: [['pine', 0.62], ['round', 1]],
};
/* A tree's height by its kind, against a cedar's in the same wood; how thick
 * what a quad flies into is, and how far up it goes. */
const FORM = {
  sugi: [1, 0.055, 0.72], matsu: [1, 0.05, 0.72], round: [0.82, 0.05, 0.72], straw: [0.8, 0.05, 0.72], gum: [1, 0.035, 0.6], oak: [0.76, 0.07, 0.62], pine: [1.12, 0.03, 0.74], plane: [0.8, 0.06, 0.74],
};
/* How far in from its first trunk a wood is trees, before it is one crown. */
const ROWS = 4;

/* `B.trees` gets { kind, x, y, z, h, spin }, and each a solid: its trunk and
 * the thick of its crown are one upright capsule, so a quad goes between any
 * two and into neither. Those that are there already are the ones somebody
 * counted (tree() in ./places.js): they want only that. */
export function plant(B, C, set, R, G, { free, beyond }) {
  const { tall, apart } = set.woods;
  const kinds = GROWS[set.id] || set.woods.kinds;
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
  const root = (kind, x, y, z, h) => {
    const k = key(x, z);
    if (!cells.has(k)) {
      cells.set(k, []);
    }
    cells.get(k).push([x, z]);
    const rad = FORM[kind][1] * h;
    B.cap('dhPine', [x, y - 0.3 + rad, z], [x, y + h * FORM[kind][2], z], rad, { kind: 'tree', name: 'tree', draw: false });
  };
  for (const t of B.trees) {
    root(t.kind, t.x, t.y, t.z, t.h);
  }
  const kept = new Map();
  for (const [x, z] of B.clear) {
    const k = Math.floor(x / 8) * 65536 + Math.floor(z / 8);
    kept.set(k, true);
  }
  const clear = (x, z) => kept.has(Math.floor(x / 8) * 65536 + Math.floor(z / 8));
  const p = {};
  for (let s = 0; s < C.length; s += apart * 0.82) {
    const at = Math.floor(s / C.step) % C.n;
    for (let side = 0; side < 2; side += 1) {
      const sg = side ? 1 : -1;
      /* where a surveyed one's first trunks are, off the pictures of it; and
       * nowhere is a trunk in the wall */
      const first = C.measured ? C.tree[side][at] : 0;
      if (first >= 200) {
        continue;
      }
      const from = C.measured ? Math.max(C.edge[side][at] + 2.6, C.half[at] + first) : C.edge[side][at] + 5.5;
      for (let r = 0; r < ROWS; r += 1) {
        const out = from + r * apart + R.range(0, apart * (C.measured && r === 0 ? 0.3 : 0.7));
        const along = s + R.range(-0.35, 0.35) * apart;
        const roll = R.next();
        const big = R.next();
        const pick = R.next();
        const turn = R.range(0, 6.283);
        pointAt(along, sg * out, p);
        const { x, z } = p;
        /* is there a wood behind here to be the edge of? */
        const wood = woodAt(set, x, z, 60);
        const most = wood > 0.5 ? 0.93 : (C.measured ? [0.86, 0.5, 0.1, 0][r] : 0.07);
        if (roll > most) {
          continue;
        }
        if (beyond(x, z) < (C.measured ? 1.9 : 4.2) || !free(x, z, 3) || clear(x, z) || !roomy(x, z, apart * 0.72)) {
          continue;
        }
        let kind = 0;
        while (kind < kinds.length - 1 && pick > kinds[kind][1]) {
          kind += 1;
        }
        const name = kinds[kind][0];
        const h = (tall[0] + (tall[1] - tall[0]) * big) * (r === 0 ? 0.78 : 1) * FORM[name][0];
        const y = G.floor(x, z);
        B.trees.push({ kind: name, x, y, z, h, spin: turn });
        root(name, x, y, z, h);
      }
    }
  }
  /* OPEN COUNTRY is not empty: trees in knots, by a fence or in a hollow,
   * `loose.n` of them within `loose.reach` of the lap, about `loose.knot` to
   * a knot and one kind to it */
  const { loose } = set.woods;
  let left = loose ? loose.n : 0;
  const land = G.grid;
  const wide = (land.nx - 3) * land.step;
  const deep = (land.nz - 3) * land.step;
  for (let k = 0; left > 0 && k < loose.n; k += 1) {
    const s = R.range(0, C.length);
    const out = 34 + (loose.reach - 34) * R.next() ** 1.4;
    pointAt(s, (R.chance(0.5) ? 1 : -1) * out, p);
    const { x: cx, z: cz } = p;
    const pick = R.next();
    let kind = 0;
    while (kind < kinds.length - 1 && pick > kinds[kind][1]) {
      kind += 1;
    }
    const name = kinds[kind][0];
    const n = Math.round(loose.knot * R.range(0.3, 1.7));
    const spread = 4 + n * 2.4;
    const way = R.range(0, 6.283);
    for (let i = 0; i < n && left > 0; i += 1) {
      /* longer than it is wide: most stand along something */
      const u = R.range(-1, 1) * spread;
      const v = R.range(-0.3, 0.3) * spread;
      const x = cx + Math.cos(way) * u - Math.sin(way) * v;
      const z = cz + Math.sin(way) * u + Math.cos(way) * v;
      const big = R.next();
      const turn = R.range(0, 6.283);
      if (x < land.x0 + 6 || z < land.z0 + 6 || x > land.x0 + wide || z > land.z0 + deep || beyond(x, z) < 12 || !free(x, z, 4) || clear(x, z) || !roomy(x, z, apart * 0.6) || woodAt(set, x, z, 60) > 0.02) {
        continue;
      }
      const h = (tall[0] + (tall[1] - tall[0]) * big) * FORM[name][0];
      const y = G.floor(x, z);
      B.trees.push({
        kind: name, x, y, z, h, spin: turn, open: true,
      });
      root(name, x, y, z, h);
      left -= 1;
    }
  }
}
