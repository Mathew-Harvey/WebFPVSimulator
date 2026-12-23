/*
 * greens.js: where grass, ferns and flowers grow beside a real track, for
 * ../growth.js to draw: thick at the trail's edge where a wheel and a lens
 * go past them, less under trees, none on a road, in water or on a wall.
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

import { hash2 } from '../ground.js';
import { pointAt } from '../course.js';

/*
 * `K` is { course, ground, spots, keep(x, z), look } and `share` how many of
 * them a preset draws. Returns { grass, fern, bloom }, lists of
 * { x, y, z, s, spin, c }.
 */
export function greensOf({ course, ground, spots, kept, look }, share) {
  const out = { grass: [], fern: [], bloom: [] };
  const nr = {};
  const P = {};
  let salt = 0;
  const colours = { grass: [look.grass[0], look.grass[1], look.dry, look.grass[0]], fern: look.fern || [0x4f8a42, 0x629a48, 0x78a04a], bloom: look.blooms || [look.flower[0], look.flower[1], 0xf07ab0, 0x9a7ae8] };
  const put = (kind, x, y, z, s) => {
    const cs = colours[kind];
    out[kind].push({
      x, y: y - 0.03, z, s, spin: hash2(salt, 3, 83) * 6.283, c: cs[Math.floor(hash2(salt, 4, 83) * cs.length) % cs.length],
    });
  };
  const slope = (x, z) => {
    const gx = (ground.hill(x + 0.7, z) - ground.hill(x - 0.7, z)) / 1.4;
    const gz = (ground.hill(x, z + 0.7) - ground.hill(x, z - 0.7)) / 1.4;
    return gx * gx + gz * gz;
  };
  const steep = (look.steep || 0.95) - 0.1;
  const per = Math.round(24 * share);
  for (let s = 0; s < course.length - 1; s += 1) {
    for (const side of [1, -1]) {
      const half = course.halfAt(s);
      for (let k = 0; k < per; k += 1) {
        salt += 1;
        const along = s + hash2(salt, 1, 83);
        pointAt(course, along, P);
        const u = hash2(salt, 2, 83);
        /* one in four a short one in the turf over the edge, the rest most
         * of them within a couple of metres, and some a long way out */
        const lip = k % 4 === 0;
        const off = lip ? -0.42 + 0.6 * u : (k % 4 === 3 ? 6 + 30 * u : 0.05 + 8 * u * u);
        const x = P.x + P.hz * (half + off) * side;
        const z = P.z - P.hx * (half + off) * side;
        const on = ground.find(x, z, nr);
        const kind = on ? course.groundAt(nr.s) : '';
        const bed = on ? nr.half - Math.abs(nr.d) : -9;
        if (on && (kind === 'wood' || (kind === 'rock' && bed > -0.5) || ground.bridged(nr.s) || bed > (kind === 'grass' ? 0.9 : (lip ? 0.45 : 0.05)))) {
          continue;
        }
        const wood = spots.wood(x, z);
        const r = hash2(salt, 5, 83);
        /* a wood's floor is needles: a fern here and there, and grass only
         * where the light comes in along the trail */
        if (wood > 0.45 && r > (off < 1.2 ? 0.4 : 0.14)) {
          continue;
        }
        if (spots.road(x, z) > -0.15 || spots.water(x, z) > -0.2 || kept(x, z) || slope(x, z) > steep * steep) {
          continue;
        }
        const y = on ? ground.floor(x, z) : ground.hill(x, z);
        const q = hash2(salt, 6, 83);
        const drift = Math.sin(x * 0.21) + Math.sin(z * 0.17 + x * 0.05);
        if (wood > 0.45) {
          put(r < 0.09 && off > 0.6 ? 'fern' : 'grass', x, y, z, 0.6 + 0.6 * q);
        } else if (off > 0.4 && drift > 0.7 && r > 0.72) {
          put('bloom', x, y, z, 0.6 + 0.6 * q);
        } else {
          put('grass', x, y, z, lip ? 0.32 + 0.3 * q : (off > 6 ? 0.8 + 0.8 * q : 0.55 + 0.6 * q));
        }
      }
    }
  }
  return out;
}
