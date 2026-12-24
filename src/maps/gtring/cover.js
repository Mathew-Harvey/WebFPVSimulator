/*
 * cover.js: what lies on the ground of a measured place (./venues.js), a
 * hand's width at a time: tar, dust, dry grass, green. One picture of it is
 * made here from the survey's own (`data.cover`, two metres to a square, read
 * off a photograph by scripts/drift-venues.py) with the edges a driver sees
 * drawn over it by hand (`areas` in ./venues/), and three things read it: the
 * paint of the road's verge and of the land (./venuepaint.js), so there is
 * no seam between them, and the tyres (./venueground.js), so a car grips
 * where the ground looks as if it would.
 *
 * Pure and arithmetic only, as ./ground.js is.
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

import { circuit, perRing } from './course.js';

/* The letters of the survey: grass, wood, tar, dust or stones, water, grass
 * gone dry. */
function letters(cover) {
  const out = new Uint8Array(cover.nx * cover.nz);
  let at = 0;
  for (const m of cover.of.matchAll(/([.wtdag])(\d*)/g)) {
    const n = m[2] ? Number(m[2]) : 1;
    out.fill(m[1].charCodeAt(0), at, at + n);
    at += n;
  }
  return out;
}

const TAR = 't'.charCodeAt(0);
const DUST = 'd'.charCodeAt(0);
const DRY = 'g'.charCodeAt(0);
export const WOOD = 'w'.charCodeAt(0);
/* which of the picture's first three a letter is written in, 3 for none */
const SHARE = new Uint8Array(256).fill(3);
SHARE[TAR] = 0;
SHARE[DUST] = 1;
SHARE[DRY] = 2;

/* What each kind of area writes: tar, dust, dry, and tar newly laid. A null
 * leaves what is there. */
const KINDS = {
  tar: [255, 0, 0, 0], old: [255, 0, 0, 0], new: [255, 0, 0, 255], dust: [0, 255, 0, 0], dry: [0, 0, 255, 0], green: [0, 0, 0, 0], swept: [null, 70, null, null], dirty: [null, 170, null, null],
};

/* How much of each square of the picture an outline covers, handed to `put`
 * as (index, share): three lines of a square, each covered exactly. */
function fill(P, w, h, put) {
  let lo = Infinity;
  let hi = -Infinity;
  for (const [, y] of P) {
    lo = Math.min(lo, y);
    hi = Math.max(hi, y);
  }
  const row = new Float32Array(w);
  for (let y = Math.max(0, Math.floor(lo)); y <= Math.min(h - 1, Math.floor(hi)); y += 1) {
    row.fill(0);
    let x0 = w;
    let x1 = 0;
    for (let q = 0; q < 3; q += 1) {
      const v = y + (q + 0.5) / 3;
      const X = [];
      for (let k = 0; k < P.length; k += 1) {
        const [ax, ay] = P[k];
        const [bx, by] = P[(k + 1) % P.length];
        if ((ay <= v) !== (by <= v)) {
          X.push(ax + ((v - ay) / (by - ay)) * (bx - ax));
        }
      }
      X.sort((a, b) => a - b);
      for (let k = 0; k + 1 < X.length; k += 2) {
        const a = Math.max(0, Math.min(w, X[k]));
        const b = Math.max(0, Math.min(w, X[k + 1]));
        for (let x = Math.floor(a); x < Math.min(w, Math.ceil(b)); x += 1) {
          row[x] += Math.max(0, Math.min(b, x + 1) - Math.max(a, x)) / 3;
        }
        x0 = Math.min(x0, Math.floor(a));
        x1 = Math.max(x1, Math.ceil(b));
      }
    }
    for (let x = x0; x < Math.min(w, x1); x += 1) {
      if (row[x] > 0) {
        put(y * w + x, Math.min(1, row[x]));
      }
    }
  }
}

export const coverOf = perRing(() => {
  const { data } = circuit();
  const { cover } = data;
  const L = letters(cover);
  const { nx, nz, step } = cover;
  const wide = (nx - 1) * step;
  const deep = (nz - 1) * step;
  const most = data.dress.picture || 1024;
  const w = wide >= deep ? most : Math.round((most * wide) / deep / 4) * 4;
  const h = wide >= deep ? Math.round((most * deep) / wide / 4) * 4 : most;
  const D = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    const v = ((y + 0.5) / h) * (nz - 1);
    const j = Math.min(nz - 2, Math.floor(v));
    const fv = v - j;
    for (let x = 0; x < w; x += 1) {
      const u = ((x + 0.5) / w) * (nx - 1);
      const i = Math.min(nx - 2, Math.floor(u));
      const fu = u - i;
      const a = j * nx + i;
      const o = (y * w + x) * 4;
      /* the four round it, one after another and each let down to a whole
       * number as it goes in, with nothing made on the way: it is a million
       * places, and the wait for a track is partly this */
      const c0 = SHARE[L[a]];
      const c1 = SHARE[L[a + 1]];
      const c2 = SHARE[L[a + nx]];
      const c3 = SHARE[L[a + nx + 1]];
      if (c0 < 3) {
        D[o + c0] += 255 * ((1 - fu) * (1 - fv));
      }
      if (c1 < 3) {
        D[o + c1] += 255 * (fu * (1 - fv));
      }
      if (c2 < 3) {
        D[o + c2] += 255 * ((1 - fu) * fv);
      }
      if (c3 < 3) {
        D[o + c3] += 255 * (fu * fv);
      }
    }
  }
  for (const [kind, ...at] of data.dress.areas || []) {
    const to = KINDS[kind];
    const P = [];
    for (let k = 0; k < at.length; k += 2) {
      P.push([((at[k] - cover.x0) / wide) * w, ((at[k + 1] - cover.z0) / deep) * h]);
    }
    fill(P, w, h, (i, k) => {
      for (let c = 0; c < 4; c += 1) {
        if (to[c] !== null) {
          D[i * 4 + c] += (to[c] - D[i * 4 + c]) * k;
        }
      }
    });
  }
  /* how deep in a wood each of the survey's squares is, metres, nought out of
   * it: across, down, and back again */
  const wood = new Float32Array(nx * nz);
  for (let k = 0; k < wood.length; k += 1) {
    wood[k] = L[k] === WOOD ? 99 : 0;
  }
  const near = (k, q, d) => {
    wood[k] = Math.min(wood[k], wood[q] + d);
  };
  for (let j = 1; j < nz; j += 1) {
    for (let i = 1; i + 1 < nx; i += 1) {
      const k = j * nx + i;
      near(k, k - 1, step);
      near(k, k - nx, step);
      near(k, k - nx - 1, step * 1.41);
      near(k, k - nx + 1, step * 1.41);
    }
  }
  for (let j = nz - 2; j >= 0; j -= 1) {
    for (let i = nx - 2; i >= 1; i -= 1) {
      const k = j * nx + i;
      near(k, k + 1, step);
      near(k, k + nx, step);
      near(k, k + nx + 1, step * 1.41);
      near(k, k + nx - 1, step * 1.41);
    }
  }
  const read = (x, z, c) => {
    const i = Math.floor(((x - cover.x0) / wide) * w);
    const j = Math.floor(((z - cover.z0) / deep) * h);
    return i < 0 || j < 0 || i >= w || j >= h ? 0 : D[(j * w + i) * 4 + c];
  };
  return {
    data: D,
    w,
    h,
    x0: cover.x0,
    z0: cover.z0,
    wide,
    deep,
    tar: (x, z) => read(x, z, 0) > 127,
    dust: (x, z) => read(x, z, 1),
    /* metres into a wood */
    wood: (x, z) => {
      const i = Math.round((x - cover.x0) / step);
      const j = Math.round((z - cover.z0) / step);
      return i < 0 || j < 0 || i >= nx || j >= nz ? 99 : wood[j * nx + i];
    },
  };
});
