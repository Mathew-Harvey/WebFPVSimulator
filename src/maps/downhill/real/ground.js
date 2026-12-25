/*
 * THE GROUND OF A REAL TRACK, which is the ground the plant is given: heights
 * a laser measured from the air, put back from ID.data.js. Pure, as
 * ../ground.js is, and arithmetic only. It answers the same questions:
 * near, floor, hill, trenches.
 *
 * FOUR FINENESSES, EACH DRAWN AS IT IS HIT:
 *
 *   the trail    a ribbon down the line, a metre along it and under a metre
 *                across, out past the edge of what is ridden. Its middle is
 *                the course's own surface, to the millimetre
 *   beside it    squares of TILE metres at a metre a node
 *   the hill     the same squares at MID metres, and at twice that where
 *                nobody rides within a hundred and fifty
 *   the valley   FAR metres a node, for as far as the haze lets anyone see
 *
 * Where a square meets a coarser one its edge nodes are put on the coarser
 * one's edge, so there is no crack to see through and none to fall through.
 * Under the ribbon the squares are pressed down out of its way, and the
 * ribbon's own edge comes down on to them.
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

import { added, planed, unpack } from './course.js';

/* How far past what is ridden the ribbon goes, the most and the least it is,
 * and over how much of its edge it comes to meet the hill, metres. */
const PAST = 1.8;
const WIDE = 5.7;
const SLIM = 1.3;
const MEET = 0.7;
/* How far a square is from the line before its nodes are twice as far apart,
 * and how much of the plot's edge is the valley's, metres. */
const COARSE = 150;
const RIM = 48;
/* A bridge stands clear of what is under it by this much, metres. */
const CLEAR = 0.8;

export const TILE = 16;

const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));

export function realGround(course) {
  const D = course.spec.data;
  const [x0, z0, w, h, MID] = D.grid;
  const x1 = x0 + (w - 1) * MID;
  const z1 = z0 + (h - 1) * MID;
  const P = course.points;
  const n = P.length;

  /* ---------------------------------------------------------------- */
  /* The numbers, put back                                             */
  /* ---------------------------------------------------------------- */

  const take = (v, k) => {
    const out = new Float32Array(v.length);
    for (let i = 0; i < v.length; i += 1) {
      out[i] = v[i] * k;
    }
    return out;
  };
  const mid = take(planed(unpack(D.mid, w * h), w, h), 0.05);
  const FW = Math.round((2 * D.farOut) / D.farStep) + 1;
  const far = take(planed(unpack(D.far, FW * FW), FW, FW), 1);
  const TW = Math.round((x1 - x0) / TILE);
  const TH = Math.round((z1 - z0) / TILE);
  const NN = TILE + 1;
  const tileOf = new Int32Array(TW * TH).fill(-1);
  const list = added(unpack(D.tiles));
  const packed = unpack(D.near, list.length * NN * NN);
  for (let k = 0; k < list.length; k += 1) {
    tileOf[list[k]] = k;
    planed(packed, NN, NN, k * NN * NN);
  }
  const near = take(packed, 0.05);

  /* ---------------------------------------------------------------- */
  /* The valley                                                        */
  /* ---------------------------------------------------------------- */

  /* A square's two triangles, either side of its (0, 0) to (1, 1) corner. */
  const flat = (a, b, c, d, u, v) => (u >= v ? a + (b - a) * u + (d - b) * v : a + (d - c) * u + (c - a) * v);
  function valley(x, z) {
    const u = clamp((x + D.farOut) / D.farStep, 0, FW - 1.0001);
    const v = clamp((z + D.farOut) / D.farStep, 0, FW - 1.0001);
    const i = Math.floor(u);
    const j = Math.floor(v);
    const k = j * FW + i;
    return flat(far[k], far[k + 1], far[k + FW], far[k + FW + 1], u - i, v - j);
  }

  /* The plot's own edge is the valley's, and comes away from it inward. */
  for (let j = 0; j < h; j += 1) {
    for (let i = 0; i < w; i += 1) {
      const e = Math.min(i, j, w - 1 - i, h - 1 - j) * MID;
      if (e < RIM) {
        const t = e / RIM;
        const s = t * t * (3 - 2 * t);
        const k = j * w + i;
        mid[k] = valley(x0 + i * MID, z0 + j * MID) * (1 - s) + mid[k] * s;
      }
    }
  }

  /* ---------------------------------------------------------------- */
  /* How fine each square is                                           */
  /* ---------------------------------------------------------------- */

  /* 0 a metre, 1 MID, 2 twice MID */
  const fine = new Int8Array(TW * TH);
  for (let j = 0; j < TH; j += 1) {
    for (let i = 0; i < TW; i += 1) {
      const k = j * TW + i;
      if (tileOf[k] >= 0) {
        continue;
      }
      const cx = x0 + (i + 0.5) * TILE;
      const cz = z0 + (j + 0.5) * TILE;
      let d2 = Infinity;
      for (let q = 0; q < n; q += 8) {
        const dx = P[q].x - cx;
        const dz = P[q].z - cz;
        d2 = Math.min(d2, dx * dx + dz * dz);
      }
      fine[k] = d2 > COARSE * COARSE ? 2 : 1;
    }
  }
  const level = (i, j) => (i < 0 || j < 0 || i >= TW || j >= TH ? 3 : fine[j * TW + i]);
  /* a middling square beside a coarse one: every other node of the edge they
   * share goes half way between its neighbours */
  const M = TILE / MID;
  for (let j = 0; j < TH; j += 1) {
    for (let i = 0; i < TW; i += 1) {
      if (level(i, j) !== 1) {
        continue;
      }
      const at = (j * M) * w + i * M;
      const side = (from, step) => {
        for (let q = 1; q < M; q += 2) {
          const k = from + q * step;
          mid[k] = (mid[k - step] + mid[k + step]) / 2;
        }
      };
      if (level(i, j - 1) === 2) side(at, 1);
      if (level(i, j + 1) === 2) side(at + M * w, 1);
      if (level(i - 1, j) === 2) side(at, w);
      if (level(i + 1, j) === 2) side(at + M, w);
    }
  }
  function middle(x, z, step) {
    const u = clamp((x - x0) / step, 0, (w - 1) * MID / step - 1e-6);
    const v = clamp((z - z0) / step, 0, (h - 1) * MID / step - 1e-6);
    const i = Math.floor(u);
    const j = Math.floor(v);
    const m = step / MID;
    const k = (j * w + i) * m;
    return flat(mid[k], mid[k + m], mid[k + m * w], mid[k + m * w + m], u - i, v - j);
  }
  /* a fine square's edge on a coarser one's */
  for (let q = 0; q < list.length; q += 1) {
    const i = list[q] % TW;
    const j = Math.floor(list[q] / TW);
    for (let b = 0; b < NN; b += 1) {
      for (let a = 0; a < NN; a += 1) {
        if (a > 0 && b > 0 && a < TILE && b < TILE) {
          continue;
        }
        let coarse = false;
        for (let dj = b === 0 ? -1 : 0; dj <= (b === TILE ? 1 : 0); dj += 1) {
          for (let di = a === 0 ? -1 : 0; di <= (a === TILE ? 1 : 0); di += 1) {
            coarse = coarse || level(i + di, j + dj) > 0;
          }
        }
        if (coarse) {
          near[(q * NN + b) * NN + a] = middle(x0 + i * TILE + a, z0 + j * TILE + b, MID);
        }
      }
    }
  }
  /* as it was measured, before the ribbon is pressed into it: what the hill
   * is lit and painted by */
  const raw = near.slice();

  function over(x, z, nodes) {
    if (x < x0 || z < z0 || x >= x1 || z >= z1) {
      return valley(x, z);
    }
    const i = Math.floor((x - x0) / TILE);
    const j = Math.floor((z - z0) / TILE);
    const q = tileOf[j * TW + i];
    if (q < 0) {
      return middle(x, z, fine[j * TW + i] === 2 ? MID * 2 : MID);
    }
    const u = x - x0 - i * TILE;
    const v = z - z0 - j * TILE;
    const a = Math.min(TILE - 1, Math.floor(u));
    const b = Math.min(TILE - 1, Math.floor(v));
    const k = (q * NN + b) * NN + a;
    return flat(nodes[k], nodes[k + 1], nodes[k + NN], nodes[k + NN + 1], u - a, v - b);
  }
  const hill = (x, z) => over(x, z, near);
  const land = (x, z) => over(x, z, raw);

  /* ---------------------------------------------------------------- */
  /* The ribbon                                                        */
  /* ---------------------------------------------------------------- */

  /* How wide it is on either hand at each metre: as far as the next leg of
   * the line lets it, and no further round the inside of a corner than the
   * corner's own middle. */
  const wide = [new Float32Array(n), new Float32Array(n)];
  for (let i = 0; i < n; i += 1) {
    let d2 = Infinity;
    for (let q = 0; q < n; q += 2) {
      if (q > i - 16 && q < i + 16) {
        continue;
      }
      const dx = P[q].x - P[i].x;
      const dz = P[q].z - P[i].z;
      d2 = Math.min(d2, dx * dx + dz * dz);
    }
    const most = clamp(Math.min(course.halfAt(i) + PAST, Math.sqrt(d2) / 2 - 0.25), SLIM, WIDE);
    let k = 0;
    for (let q = -2; q <= 2; q += 1) {
      const b = course.bendAt(i + q);
      k = Math.abs(b) > Math.abs(k) ? b : k;
    }
    const inner = clamp(0.78 / Math.max(1e-4, Math.abs(k)), SLIM, WIDE);
    /* a bend to the right has its middle on the right */
    wide[0][i] = k < 0 ? Math.min(most, inner) : most;
    wide[1][i] = k > 0 ? Math.min(most, inner) : most;
  }
  for (const v of wide) {
    const lo = v.slice();
    for (let i = 0; i < n; i += 1) {
      let m = lo[i];
      for (let q = Math.max(0, i - 3); q <= Math.min(n - 1, i + 3); q += 1) {
        m = Math.min(m, lo[q] + 0.35 * Math.abs(q - i));
      }
      v[i] = m;
    }
  }
  const wideAt = (s, d) => {
    const v = wide[d >= 0 ? 0 : 1];
    const t = clamp(s, 0, n - 1.0001);
    const i = Math.floor(t);
    return v[i] + (v[i + 1] - v[i]) * (t - i);
  };

  /* Squares of the plot, each with the stretches of line that pass through. */
  const CELL = 4;
  const cw = Math.ceil((x1 - x0) / CELL);
  const ch = Math.ceil((z1 - z0) / CELL);
  const cells = new Array(cw * ch);
  for (let k = 0; k + 1 < n; k += 1) {
    const a = P[k];
    const b = P[k + 1];
    const i0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - WIDE - x0) / CELL));
    const i1 = Math.min(cw - 1, Math.floor((Math.max(a.x, b.x) + WIDE - x0) / CELL));
    const j0 = Math.max(0, Math.floor((Math.min(a.z, b.z) - WIDE - z0) / CELL));
    const j1 = Math.min(ch - 1, Math.floor((Math.max(a.z, b.z) + WIDE - z0) / CELL));
    for (let j = j0; j <= j1; j += 1) {
      for (let i = i0; i <= i1; i += 1) {
        const q = j * cw + i;
        (cells[q] = cells[q] || []).push(k);
      }
    }
  }
  /*
   * Where a place is on the line, into out { s, d, half, leg, w }: true
   * within the ribbon.
   */
  function find(x, z, out) {
    if (!(x > x0 && z > z0 && x < x1 && z < z1)) {
      return false;
    }
    const c = cells[Math.floor((z - z0) / CELL) * cw + Math.floor((x - x0) / CELL)];
    if (!c) {
      return false;
    }
    let best = Infinity;
    /* past the last of it nothing is trail, whichever piece is nearest */
    const past = (x - P[n - 1].x) * P[n - 1].hx + (z - P[n - 1].z) * P[n - 1].hz > 0;
    for (let q = 0; q < c.length; q += 1) {
      const k = c[q];
      if (past && k > n - 12) {
        continue;
      }
      const a = P[k];
      const b = P[k + 1];
      const ex = b.x - a.x;
      const ez = b.z - a.z;
      const L2 = ex * ex + ez * ez;
      let t = ((x - a.x) * ex + (z - a.z) * ez) / L2;
      if (k === 0 && t < -0.5) {
        continue;
      }
      t = t < 0 ? 0 : (t > 1 ? 1 : t);
      const dx = x - a.x - ex * t;
      const dz = z - a.z - ez * t;
      const d2 = dx * dx + dz * dz;
      if (d2 >= best) {
        continue;
      }
      best = d2;
      out.s = k + t;
      const side = dx * ez - dz * ex;
      out.d = (side < 0 ? -1 : 1) * Math.sqrt(d2);
      out.leg = b.leg;
    }
    if (best === Infinity) {
      return false;
    }
    out.w = wideAt(out.s, out.d);
    out.half = course.halfAt(out.s);
    return out.d < out.w && out.d > -out.w;
  }
  const nr = { s: 0, d: 0, half: 0, leg: 0, w: 0 };

  /* Where the line is carried over the ground with nothing between. */
  const decks = (course.spec.decks || []).filter((q) => q.open);
  const bridged = (s) => {
    for (let i = 0; i < decks.length; i += 1) {
      if (s > decks[i].s0 && s < decks[i].s1) {
        return true;
      }
    }
    return false;
  };

  /* THE SQUARES PRESSED OUT OF ITS WAY. */
  for (let q = 0; q < list.length; q += 1) {
    const i = list[q] % TW;
    const j = Math.floor(list[q] / TW);
    for (let b = 0; b < NN; b += 1) {
      for (let a = 0; a < NN; a += 1) {
        const x = x0 + i * TILE + a;
        const z = z0 + j * TILE + b;
        if (find(x, z, nr) && !bridged(nr.s)) {
          const e = Math.min(nr.w - Math.abs(nr.d), n - 1 - nr.s);
          let own = Infinity;
          for (let u = -1; u <= 1; u += 1) {
            own = Math.min(own, course.surf(nr.s + u) + course.riseAt(nr.s + u, nr.d));
          }
          const k = (q * NN + b) * NN + a;
          near[k] = Math.min(near[k], own - 0.1 - 0.14 * Math.min(1, e / 1.2));
        }
      }
    }
  }

  /* The ribbon's height at s, d: its own in the middle, the hill's at its
   * edge, unless it is standing on something. */
  function ribbon(s, d, x, z) {
    const own = course.surf(s) + course.riseAt(s, d);
    /* its far end is an edge too, or it stops in a step across the way */
    const e = Math.min(wideAt(s, d) - (d < 0 ? -d : d), n - 1 - s);
    if (e >= MEET) {
      return own;
    }
    const under = hill(x, z) + 0.015;
    const off = own - under;
    if (off > CLEAR || off < -CLEAR) {
      return own;
    }
    const t = e <= 0 ? 0 : e / MEET;
    return under + off * t * t * (3 - 2 * t);
  }

  function floor(x, z) {
    if (find(x, z, nr) && !bridged(nr.s)) {
      return ribbon(nr.s, nr.d, x, z);
    }
    return hill(x, z);
  }

  /* what is ridden, and no more: for the rider's own questions */
  function onTrail(x, z, out) {
    return find(x, z, out) && out.d < out.half && out.d > -out.half;
  }

  return {
    course,
    style: { extent: Math.max(x1 - x0, z1 - z0) / 2 },
    near: onTrail,
    find,
    floor,
    hill,
    land,
    ribbon,
    wideAt,
    bridged,
    valley,
    trenches: [],
    plot: { x0, z0, x1, z1, TW, TH, fine },
    far: { H: far, n: FW, step: D.farStep, out: D.farOut },
  };
}
