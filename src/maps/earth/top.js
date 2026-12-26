/*
 * top.js: how high what is drawn stands at a point of the plan.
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

/*
 * Of the triangles of `pos` (x, y up, z, three corners at a time) that lie
 * over (x, z) and look up, the height of the one `cost` likes best, no
 * higher than `most`, or `best` when that is liked better or there is none.
 */
export function topAt(pos, x, z, most, cost, best = null) {
  let top = best;
  let least = best === null ? Infinity : cost(best);
  for (let k = 0; k < pos.length; k += 9) {
    const [ax, az, bx, bz, cx, cz] = [pos[k], pos[k + 2], pos[k + 3], pos[k + 5], pos[k + 6], pos[k + 8]];
    if ((ax > x && bx > x && cx > x) || (ax < x && bx < x && cx < x) || (az > z && bz > z && cz > z) || (az < z && bz < z && cz < z)) {
      continue;
    }
    const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
    /* one that looks down, or stands on its edge */
    if (area > -1e-6) {
      continue;
    }
    const u = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / area;
    const v = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / area;
    if (u < 0 || v < 0 || u + v > 1) {
      continue;
    }
    const h = pos[k + 1] + u * (pos[k + 4] - pos[k + 1]) + v * (pos[k + 7] - pos[k + 1]);
    const c = cost(h);
    if (h <= most && c < least) {
      least = c;
      top = h;
    }
  }
  return top;
}
