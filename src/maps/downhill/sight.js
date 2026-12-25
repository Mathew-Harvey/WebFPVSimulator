/*
 * sight.js: can one point on a downhill course see another? For the ride
 * mode's bot quad and its replay (src/game/ride.js), whose lens must never
 * be behind a wall or in a roof.
 *
 * The place's big boxes and its trunks, filed in eight metre squares, and
 * the ground. Barriers, people and pots are let through: a filmer shoots
 * over them. Asked a few times a frame at most, and only on a ride seen from
 * outside; the flying modes never ask.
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

const CELL = 8;
const THIN = 0.12;
const LEAVES = 1.55;
const FOLK = new Set(['spectator', 'crowd', 'barrier', 'barrier post']);
const LET = new Set(['spectator', 'crowd', 'barrier', 'barrier post', 'pot', 'crates', 'sign', 'sign bracket', 'lantern cap', '']);

export function sightOf(parts, ground) {
  const cells = new Map();
  /* what is let through and is still big enough to have somebody lie behind:
   * a gate's leg, crates, a pot. Only `clear.small` looks at it. */
  const small = new Map();
  for (const p of parts) {
    if (!p.solid || FOLK.has(p.name)) {
      continue;
    }
    const into = LET.has(p.name || '') ? small : cells;
    let b;
    if (p.t === 'box') {
      b = [p.lo[0], p.lo[1], p.lo[2], p.hi[0], p.hi[1], p.hi[2]];
    } else if (p.a && p.b) {
      /* and what it is in that box: a rail down a hillside is four
       * centimetres of wood in a box you could park a car in, and a round
       * crown leaves the corners of its box empty */
      b = [0, 1, 2].map((k) => Math.min(p.a[k], p.b[k]) - p.r).concat([0, 1, 2].map((k) => Math.max(p.a[k], p.b[k]) + p.r));
      b.rod = { a: [...p.a], b: [...p.b], r: p.r };
      if (p.kind === 'canopy') {
        /* a crown is solid to the thick of it, and is drawn to its leaves */
        const out = p.r * (LEAVES - 1);
        b.leaves = b.map((v, k) => v + (k < 3 ? -out : out));
        b.leaves.rod = { a: b.rod.a, b: b.rod.b, r: p.r * LEAVES };
      }
    } else {
      continue;
    }
    const wide = b.leaves || b;
    for (let i = Math.floor(wide[0] / CELL); i <= Math.floor(wide[3] / CELL); i += 1) {
      for (let j = Math.floor(wide[2] / CELL); j <= Math.floor(wide[5] / CELL); j += 1) {
        const k = i * 4096 + j;
        const c = into.get(k);
        if (c) {
          c.push(b);
        } else {
          into.set(k, [b]);
        }
      }
    }
  }
  const hits = (b, a, d) => {
    let t0 = 0;
    let t1 = 1;
    for (let k = 0; k < 3; k += 1) {
      if (Math.abs(d[k]) < 1e-9) {
        if (a[k] < b[k] || a[k] > b[k + 3]) {
          return false;
        }
        continue;
      }
      const u = (b[k] - a[k]) / d[k];
      const v = (b[k + 3] - a[k]) / d[k];
      t0 = Math.max(t0, Math.min(u, v));
      t1 = Math.min(t1, Math.max(u, v));
      if (t0 > t1) {
        return false;
      }
    }
    return true;
  };
  /* How near the line a + t d comes to a rod, less than its radius or not. */
  const meets = (R, a, d) => {
    let dd = 0;
    let ee = 0;
    let de = 0;
    let dw = 0;
    let ew = 0;
    for (let k = 0; k < 3; k += 1) {
      const e = R.b[k] - R.a[k];
      const w = a[k] - R.a[k];
      dd += d[k] * d[k];
      ee += e * e;
      de += d[k] * e;
      dw += d[k] * w;
      ew += e * w;
    }
    const n = dd * ee - de * de;
    let t = n > 1e-9 ? Math.max(0, Math.min(1, (de * ew - ee * dw) / n)) : 0;
    let u = ee > 1e-9 ? Math.max(0, Math.min(1, (de * t + ew) / ee)) : 0;
    t = dd > 1e-9 ? Math.max(0, Math.min(1, (de * u - dw) / dd)) : 0;
    u = ee > 1e-9 ? Math.max(0, Math.min(1, (de * t + ew) / ee)) : 0;
    let q = 0;
    for (let k = 0; k < 3; k += 1) {
      const g = a[k] + d[k] * t - R.a[k] - (R.b[k] - R.a[k]) * u;
      q += g * g;
    }
    return q < R.r * R.r;
  };
  const d = [0, 0, 0];
  /* a and b are [x, y, z]; `leaves` for a lens that is stood somewhere and
   * can be stood somewhere else, which has no leaf before it either */
  const through = (map, a, b, leaves, thin = THIN) => {
    for (let k = 0; k < 3; k += 1) {
      d[k] = b[k] - a[k];
    }
    const i0 = Math.floor(Math.min(a[0], b[0]) / CELL);
    const i1 = Math.floor(Math.max(a[0], b[0]) / CELL);
    const j0 = Math.floor(Math.min(a[2], b[2]) / CELL);
    const j1 = Math.floor(Math.max(a[2], b[2]) / CELL);
    for (let i = i0; i <= i1; i += 1) {
      for (let j = j0; j <= j1; j += 1) {
        const c = map.get(i * 4096 + j);
        if (c) {
          for (let k = 0; k < c.length; k += 1) {
            const w = leaves && c[k].leaves ? c[k].leaves : c[k];
            /* nothing is hidden by a rail */
            if (!(w.rod && w.rod.r < thin) && hits(w, a, d) && (!w.rod || meets(w.rod, a, d))) {
              return false;
            }
          }
        }
      }
    }
    return true;
  };
  const clear = (a, b, leaves) => {
    if (!through(cells, a, b, leaves)) {
      return false;
    }
    for (let q = 0; q <= 6; q += 1) {
      const t = q / 6;
      if (a[1] + d[1] * t < ground.floor(a[0] + d[0] * t, a[2] + d[2] * t) + 0.15) {
        return false;
      }
    }
    return true;
  };
  clear.small = (a, b) => through(small, a, b, false);
  /* nothing at all, down to a wire: for the hand's breadth in front of a lens,
   * where a pole is the whole picture */
  clear.nose = (a, b) => through(cells, a, b, false, 0) && through(small, a, b, false, 0);
  /*
   * The height that is clear of everything standing over the square from a to
   * b, `air` metres round and starting from y: a house is gone over, and a
   * wire well above is gone under.
   */
  clear.over = (a, b, y, air) => {
    const lo = [Math.min(a.x, b.x) - air, Math.min(a.z, b.z) - air];
    const hi = [Math.max(a.x, b.x) + air, Math.max(a.z, b.z) + air];
    const near = new Set();
    for (let i = Math.floor(lo[0] / CELL); i <= Math.floor(hi[0] / CELL); i += 1) {
      for (let j = Math.floor(lo[1] / CELL); j <= Math.floor(hi[1] / CELL); j += 1) {
        for (const q of cells.get(i * 4096 + j) || []) {
          if (q[0] < hi[0] && q[3] > lo[0] && q[2] < hi[1] && q[5] > lo[1]) {
            near.add(q);
          }
        }
      }
    }
    for (const q of [...near].sort((m, n) => m[1] - n[1])) {
      if (q[1] < y + air && q[4] > y - air) {
        y = q[4] + air;
      }
    }
    return y;
  };
  /* The solids whose boxes come within `reach` of a place, each once. */
  clear.around = (x, z, reach) => {
    const out = [];
    for (let i = Math.floor((x - reach) / CELL); i <= Math.floor((x + reach) / CELL); i += 1) {
      for (let j = Math.floor((z - reach) / CELL); j <= Math.floor((z + reach) / CELL); j += 1) {
        for (const b of cells.get(i * 4096 + j) || []) {
          if (b[0] < x + reach && b[3] > x - reach && b[2] < z + reach && b[5] > z - reach && !out.includes(b)) {
            out.push(b);
          }
        }
      }
    }
    return out;
  };
  return clear;
}

/*
 * A closed line of { x, y, z } for the title camera, lifted over whatever
 * stands in its way: five points early and five late, and the lift is then
 * evened out over as many, which can only leave it higher. `clear` is
 * sightOf's.
 */
export function liftOver(line, clear) {
  const N = line.length;
  const at = (i) => (i + N) % N;
  const NEAR = Array.from({ length: 11 }, (_, k) => k - 5);
  /* Again, because a line lifted over a house can come up under a tree. */
  for (let go = 0; go < 6; go += 1) {
    const lift = line.map((p, i) => Math.max(
      clear.over(line[at(i - 1)], p, p.y, 1.5), clear.over(p, line[at(i + 1)], p.y, 1.5),
    ) - p.y);
    if (!lift.some((v) => v > 0)) {
      break;
    }
    const wide = lift.map((v, i) => Math.max(...NEAR.map((k) => lift[at(i + k)])));
    line.forEach((p, i) => {
      p.y += NEAR.reduce((v, k) => v + wide[at(i + k)], 0) / NEAR.length;
    });
  }
  return line;
}
