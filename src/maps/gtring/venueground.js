/*
 * venueground.js: the ground of a measured place (./venues.js), in the shape
 * ./ground.js gives a circuit's: the survey's own heights, a grid of them as
 * fine as they were kept, cut away where the road's ribbon lies and met by it
 * at `brim` (./course.js), and beyond the survey the hills it stands among.
 * Nothing is pressed into it and nothing smoothed: a bank is where the bank
 * is. Pure and arithmetic only.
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

import { measured, nearest, roadHeight } from './course.js';
import { hash2, noise } from './ground.js';
import { coverOf } from './cover.js';

const BLOCK = 2;
/* Within this of the road every square is drawn, m. */
const FINE = 120;
/* Trees are drawn one at a time this far into a wood, m; past it the wood's
 * own top is the ground (./ground.js woodAt says why). */
export const EDGE = 11;

const smooth = (t) => (t <= 0 ? 0 : (t >= 1 ? 1 : t * t * (3 - 2 * t)));

export function venueGround(R, C) {
  const { dem, far } = C.data;
  const { x0, z0, nx, nz, step } = dem;
  const over = coverOf();
  const rim = R.out;
  const H0 = measured(dem).H;
  const H = Float64Array.from(H0);
  const past = new Float64Array(nx * nz).fill(99);
  /* and which row of the road each of them is nearest */
  const whose = new Int32Array(nx * nz).fill(-1);
  const crown = new Float64Array(nx * nz);
  const near = { s: 0, d: 0, i: 0, j: 0, t: 0, at: 0 };
  /* A road with two ends is cut out of the land square across them: how far
   * past the end a place is, where that is further than it is past the side,
   * less what the road is laid over the land by at its sides. */
  const last = R.gone ? R.gone.indexOf(1) - 1 : 0;
  const ends = (x, z, was) => {
    for (const [i, way] of [[0, -1], [last, 1]]) {
      const dx = x - R.x[i];
      const dz = z - R.z[i];
      const on = way * (dx * R.hx[i] + dz * R.hz[i]);
      const d = dz * R.hx[i] - dx * R.hz[i];
      const side = Math.abs(d) - rim[d < 0 ? 0 : 1][i];
      if (on > -8 && on < 40 && side < 24) {
        return on > 0 ? Math.max(on, side) - 0.49 : Math.max(was, on - 0.49);
      }
    }
    return was;
  };
  for (let j = 0; j < nz; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const x = x0 + i * step;
      const z = z0 + j * step;
      const k = j * nx + i;
      if (nearest(x, z, -1, near)) {
        past[k] = Math.abs(near.d) - rim[near.d < 0 ? 0 : 1][near.i];
        whose[k] = near.i;
      }
      if (R.gone) {
        past[k] = ends(x, z, past[k]);
      }
      const deep = smooth((over.wood(x, z) - EDGE + 3) / 6) * (past[k] > 16 ? 1 : 0);
      /* a cut face has no wood on it, whatever the picture from over it said */
      const di = i > 0 && i < nx - 1 ? H0[k + 1] - H0[k - 1] : 0;
      const dj = j > 0 && j < nz - 1 ? H0[k + nx] - H0[k - nx] : 0;
      const face = 1 - smooth((Math.sqrt(di * di + dj * dj) / (2 * step) - 0.72) / 0.3);
      if (deep * face > 0) {
        const [lo, hi] = C.woods.tall;
        crown[k] = face * deep * (lo + (hi - lo) * noise(x, z, 90, 47)) * (0.62 + 0.24 * hash2(i, j, 49));
        H[k] += crown[k];
      }
    }
  }
  /* the squares a long way from the road, two and two together */
  const bx = (nx - 1) / BLOCK;
  const bz = (nz - 1) / BLOCK;
  const coarse = new Uint8Array(bx * bz);
  /* and at a long place (./venues.js `wide`) from half as far off, and nearer
   * those the road does not touch that are as good as level, a quay or a car
   * park, for two flats say it */
  const CLEAR = BLOCK * step * 0.71 + 15;
  const even = (i0, j0) => {
    const h = (i, j) => H[(j0 + j) * nx + i0 + i];
    const [p, q, r, s] = [h(0, 0), h(BLOCK, 0), h(0, BLOCK), h(BLOCK, BLOCK)];
    for (let j = 0; j <= BLOCK; j += 1) {
      for (let i = 0; i <= BLOCK; i += 1) {
        const u = i / BLOCK;
        const v = j / BLOCK;
        const flat = u >= v ? p + (q - p) * u + (s - q) * v : p + (s - r) * u + (r - p) * v;
        if (Math.abs(h(i, j) - flat) > 0.14) {
          return false;
        }
      }
    }
    return true;
  };
  for (let b = 0; b < bz; b += 1) {
    for (let a = 0; a < bx; a += 1) {
      const cx = x0 + (a + 0.5) * BLOCK * step;
      const cz = z0 + (b + 0.5) * BLOCK * step;
      let d2 = Infinity;
      for (let q = 0; q < R.n; q += 6) {
        if (!R.gone || !R.gone[q]) {
          d2 = Math.min(d2, (cx - R.x[q]) * (cx - R.x[q]) + (cz - R.z[q]) * (cz - R.z[q]));
        }
      }
      coarse[b * bx + a] = d2 > FINE * FINE || (C.wide && (d2 > FINE * FINE * 0.3 || (d2 > CLEAR * CLEAR && even(a * BLOCK, b * BLOCK)))) ? 1 : 0;
    }
  }
  const at = (i, j) => H[j * nx + i];
  for (let b = 0; b < bz; b += 1) {
    for (let a = 0; a < bx; a += 1) {
      if (!coarse[b * bx + a]) {
        continue;
      }
      const i0 = a * BLOCK;
      const j0 = b * BLOCK;
      const [p, q, r, s] = [at(i0, j0), at(i0 + BLOCK, j0), at(i0, j0 + BLOCK), at(i0 + BLOCK, j0 + BLOCK)];
      for (let j = 0; j <= BLOCK; j += 1) {
        for (let i = 0; i <= BLOCK; i += 1) {
          const fu = i / BLOCK;
          const fv = j / BLOCK;
          H[(j0 + j) * nx + i0 + i] = fu >= fv ? p + (q - p) * fu + (s - q) * fv : p + (s - r) * fu + (r - p) * fv;
        }
      }
    }
  }

  const x1 = x0 + (nx - 1) * step;
  const z1 = z0 + (nz - 1) * step;
  const hills = measured(far);
  /* the tops of the woods on the hills beyond, whose trees nobody can tell
   * one from the other */
  const beyond = (x, z) => hills(x, z) + C.woods.tall[1] * 0.6;
  function land(x, z) {
    if (x < x0 || x > x1 || z < z0 || z > z1) {
      return beyond(x, z);
    }
    const u = (x - x0) / step;
    const v = (z - z0) / step;
    const i = Math.min(nx - 2, Math.floor(u));
    const j = Math.min(nz - 2, Math.floor(v));
    const fu = u - i;
    const fv = v - j;
    const a = H[j * nx + i];
    const b = H[j * nx + i + 1];
    const c = H[(j + 1) * nx + i];
    const d = H[(j + 1) * nx + i + 1];
    return fu >= fv ? a + (b - a) * fu + (d - b) * fv : a + (d - c) * fu + (c - a) * fv;
  }

  function inside(x, z, hint, out) {
    return nearest(x, z, hint, out) && Math.abs(out.d) <= rim[out.d < 0 ? 0 : 1][out.i];
  }

  const scratch = { s: 0, d: 0, i: 0, j: 0, t: 0, at: 0 };
  function floor(x, z) {
    return inside(x, z, -1, scratch) ? roadHeight(R, scratch.i, scratch.j, scratch.t, scratch.d) : land(x, z);
  }

  return {
    R, rim, land, inside, floor, past, whose, coarse, crown, bx, bz, beyond, grid: { x0, z0, step, nx, nz, H }, name: R.name,
  };
}

/*
 * What a tyre stands on there: ./ground.js tyreGround's answer. Tar is tar
 * wherever it lies, a step slower off the road where nobody sweeps it, and a
 * car that has left the ribbon stands on the land.
 */
export function venueTyres(G) {
  const { R } = G;
  const over = coverOf();
  const at = { s: 0, d: 0, i: 0, j: 0, t: 0, at: -1 };
  let hint = -1;
  const E = 0.6;
  const ask = (x, z, o) => {
    const found = nearest(x, z, hint, at);
    hint = found ? at.at : -1;
    const a = at.d < 0 ? -at.d : at.d;
    const side = at.d < 0 ? 0 : 1;
    const on = found && a <= G.rim[side][at.i];
    let nx = 0;
    let nz = 0;
    if (on) {
      const { i, j, t, d } = at;
      o.y = roadHeight(R, i, j, t, d);
      const g = (R.y[j] - R.y[i]) / R.step;
      /* the fall across, off the section itself */
      const b = a <= R.half[i] ? R.bank[i] + (R.bank[j] - R.bank[i]) * t : (roadHeight(R, i, j, t, d - 0.2) - roadHeight(R, i, j, t, d + 0.2)) / 0.4;
      nx = -g * R.hx[i] - b * R.hz[i];
      nz = -g * R.hz[i] + b * R.hx[i];
    } else {
      o.y = G.land(x, z);
      nx = (G.land(x - E, z) - G.land(x + E, z)) / (2 * E);
      nz = (G.land(x, z - E) - G.land(x, z + E)) / (2 * E);
    }
    const l = 1 / Math.sqrt(1 + nx * nx + nz * nz);
    o.nx = nx * l;
    o.nz = nz * l;
    o.ny = l;
    if (on && a <= R.half[at.i]) {
      o.grip = 1.01;
      return;
    }
    if (on && R.cut[side][at.i] > 0 && R.kerb[side][at.i] > 0.3 && a < R.half[at.i] + R.kerb[side][at.i]) {
      o.grip = 0.96;
      o.rough = 0.34;
      o.kind = 'kerb';
      return;
    }
    if (over.tar(x, z)) {
      o.grip = 0.97 - 0.0006 * over.dust(x, z);
      return;
    }
    const dust = over.dust(x, z) > 127;
    o.grip = dust ? 0.64 : 0.58;
    o.rough = dust ? 0.45 : 0.4;
    o.drag = dust ? 1.4 : 1;
    o.kind = dust ? 'gravel' : 'grass';
  };
  ask.at = at;
  ask.forget = () => {
    hint = -1;
  };
  return ask;
}
