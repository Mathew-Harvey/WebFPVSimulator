/*
 * venuelayout.js: what stands at a small drift place, for ./layout.js: its own
 * dress (./venues/<id>.js, drawn with ./venuekit.js), then every building of
 * the survey's that the dress did not, plain, and the woods' first rows. No
 * pit lane, stands or gantry but what the place itself has.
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
import { coverOf } from './cover.js';
import { EDGE } from './venueground.js';
import { VenueKit } from './venuekit.js';

/* Returns where a pilot starts: { x, y, z, deg }. */
export function venueLayout(B, C, set, R, G, tools) {
  Object.assign(B, {
    spans: [], names: [], chalk: [], clear: [], pennants: [],
  });
  const { dress } = set.data;
  const K = new VenueKit(B, C, G, set, R, { ...tools, pointAt });
  const spawn = dress.build(K);
  for (const h of set.data.houses) {
    if (!K.built.has(h.id)) {
      plain(K, h);
    }
  }
  woods(K, C, set, R, G);
  aside(B, spawn);
  return { x: spawn.x, y: G.floor(spawn.x, spawn.z) + 0.02, z: spawn.z, deg: spawn.deg };
}

/* A building nobody has drawn: walls, a door, a row of windows and a roof
 * of the kind its size has. */
const WALLS = ['dhPlaster', 'dhWhite', 'dhPlasterBlue', 'dhPlasterOchre', 'dhConcrete'];
const ROOFS = ['dhTileGrey', 'dhTileBlue', 'dhMetal', 'dhTileTerra'];
function plain(K, h) {
  const { F, L, W } = K.house(h.id);
  const small = L * W < 260;
  const tall = h.tall || (small ? 3.2 : 5.4);
  const n = Math.abs(Math.round(h.at[0] * 7 + h.at[1] * 3));
  const m = WALLS[n % WALLS.length];
  F.box(m, 0, -0.6, 0, L, tall, W, { top: 'dhConcreteDark' });
  if (small) {
    F.roof(n % 3 ? 'gable' : 'hip', ROOFS[n % ROOFS.length], 0, 0, L, W, tall, Math.min(2.2, W * 0.2), { side: m });
  } else {
    F.roof('shed', 'dhMetal', 0, 0, L, W, tall, Math.min(1.4, W * 0.06), { side: m, over: 0.3 });
  }
  for (const [wall, off, len] of [['v-', 0, L], ['v+', W, L], ['u-', 0, W], ['u+', L, W]]) {
    const bays = Math.floor(len / 3.4);
    for (let k = 0; k < bays; k += 1) {
      const s = ((k + 0.5) * len) / bays;
      if (k % 4 === 1) {
        F.door(wall, off, s, 0, 0.95, 2.05, 'dhShutterBlue');
      } else {
        F.window(wall, off, s, 1, 1.5, 1.05);
      }
    }
  }
}

/* Nobody stands where a quad starts, nor in the way it is pointing. */
function aside(B, { x, z, deg }) {
  const a = (deg * Math.PI) / 180;
  const ux = Math.cos(a);
  const uz = -Math.sin(a);
  B.people = B.people.filter((p) => {
    const u = (p.x - x) * ux + (p.z - z) * uz;
    const v = Math.abs((p.z - z) * ux - (p.x - x) * uz);
    return !(u > -4 && u < 26 && v < 1.4 + Math.max(0, u) * 0.12 + (u < 5 ? 2.4 : 0));
  });
}

/*
 * THE WOODS, as far in as a tree is seen by itself (`EDGE`); past that the
 * wood's own top is the land (./venueground.js). One tree to a square of
 * `apart` metres, pushed about in it, and the first of them a little low, as
 * the edge of a wood is. `dress.trees`: [kind, x, z, height] of what stands
 * alone.
 */
function woods(K, C, set, R, G) {
  const { B } = K;
  const { data } = set;
  const { tall, apart, kinds } = set.woods;
  const over = coverOf();
  const one = (kind, x, z, h) => {
    const y = G.land(x, z);
    B.trees.push({ kind, x, y, z, h, spin: R.range(0, 6.283) });
    const rad = (kind === 'sugi' ? 0.05 : 0.045) * h;
    B.cap('dhPine', [x, y - 0.3 + rad, z], [x, y + h * 0.7, z], rad, { kind: 'tree', name: 'tree', draw: false });
  };
  for (const [kind, x, z, h] of data.dress.trees || []) {
    one(kind, x, z, h);
  }
  const { x0, z0, wide, deep } = over;
  const no = data.dress.clear || [];
  for (let j = 1; j < deep / apart - 1; j += 1) {
    for (let i = 1; i < wide / apart - 1; i += 1) {
      const x = x0 + (i + R.range(0.12, 0.88)) * apart;
      const z = z0 + (j + R.range(0.12, 0.88)) * apart;
      const roll = R.next();
      const big = R.next();
      const pick = R.next();
      const w = over.wood(x, z);
      if (w < 1.2 || w > EDGE + 2 || !K.free(x, z, 2.2) || no.some(([a, b, r]) => (x - a) * (x - a) + (z - b) * (z - b) < r * r)) {
        continue;
      }
      if (K.beyond(x, z) < 3 || (w < 3 && roll > 0.82)) {
        continue;
      }
      let k = 0;
      while (k < kinds.length - 1 && pick > kinds[k][1]) {
        k += 1;
      }
      one(kinds[k][0], x, z, (tall[0] + (tall[1] - tall[0]) * big) * (w < 4 ? 0.72 : 0.94) * (kinds[k][0] === 'round' ? 0.8 : 1));
    }
  }
}
