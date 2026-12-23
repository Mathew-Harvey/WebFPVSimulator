/*
 * clear.js: the gaps of a surveyed circuit, cut to what is open.
 *
 * What stands on one is turned as the real one is, and a gap is a flat
 * window square to the world: whoever builds a stand says about where a quad
 * goes under its roof, and here that window is laid on what was really built
 * and trimmed to the biggest part of it with nothing in it. One that comes
 * out too small to fly is no gap and is not told to anybody.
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

/* What the window is asked in, how near a thing may be to a place that is
 * open (a quad, and what lies between two places asked), and the least a
 * window may be each way. */
const STEP = 0.4;
const ROOM = 0.62;
const LEAST = 2.4;

/* How far a point is outside a solid part. */
function outside(p, x, y, z) {
  if (p.t === 'box') {
    const dx = Math.max(p.lo[0] - x, 0, x - p.hi[0]);
    const dy = Math.max(p.lo[1] - y, 0, y - p.hi[1]);
    const dz = Math.max(p.lo[2] - z, 0, z - p.hi[2]);
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }
  const [ax, ay, az] = p.a;
  const bx = p.b[0] - ax;
  const by = p.b[1] - ay;
  const bz = p.b[2] - az;
  const l2 = bx * bx + by * by + bz * bz;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * bx + (y - ay) * by + (z - az) * bz) / l2)) : 0;
  const ex = x - ax - bx * t;
  const ey = y - ay - by * t;
  const ez = z - az - bz * t;
  return Math.sqrt(ex * ex + ey * ey + ez * ez) - p.r;
}

/* The biggest open window in g's own, looked at along one axis. */
function windowOf(g, along, solids) {
  const n = Math.max(1, Math.floor((g.w - 0.7) / STEP));
  const m = Math.max(1, Math.floor((g.h1 - g.h0 - 0.7) / STEP));
  const [cx, cz] = along === 'x' ? [1, 0] : [0, 1];
  const reach = g.w / 2 + 1;
  const near = solids.filter((p) => {
    const lo = (k) => (p.t === 'box' ? p.lo[k] : Math.min(p.a[k], p.b[k]) - p.r) - ROOM;
    const hi = (k) => (p.t === 'box' ? p.hi[k] : Math.max(p.a[k], p.b[k]) + p.r) + ROOM;
    return lo(0) < g.x + cx * reach && hi(0) > g.x - cx * reach && lo(2) < g.z + cz * reach && hi(2) > g.z - cz * reach && lo(1) < g.h1 && hi(1) > g.h0;
  });
  const u0 = -(n * STEP) / 2;
  const y0 = g.h0 + 0.35;
  /* how far up from each place it stays open, and the biggest box in that */
  const tall = new Int32Array(n + 1);
  let best = null;
  for (let j = m; j >= 0; j -= 1) {
    for (let i = 0; i <= n; i += 1) {
      const u = u0 + i * STEP;
      const [x, y, z] = [g.x + cx * u, y0 + j * STEP, g.z + cz * u];
      tall[i] = near.some((p) => outside(p, x, y, z) < ROOM) ? 0 : tall[i] + 1;
    }
    for (let i = 0; i <= n; i += 1) {
      let low = Infinity;
      for (let k = i; k <= n && tall[k] > 0; k += 1) {
        low = Math.min(low, tall[k]);
        const w = (k - i) * STEP + 0.7;
        const h = (low - 1) * STEP + 0.7;
        if (w >= LEAST && h >= LEAST && (!best || w * h > best.w * best.h)) {
          best = { w, h, u: u0 + ((i + k) / 2) * STEP, y: y0 + j * STEP - 0.35 };
        }
      }
    }
  }
  return best && {
    ...g, along, x: g.x + cx * best.u, z: g.z + cz * best.u, w: best.w, h0: best.y, h1: best.y + best.h,
  };
}

/* `gaps` is changed in place: each cut to what is open, the one way across
 * or the other, the ones that are not taken out, and no two of one name. */
export function openGaps(gaps, parts) {
  const solids = parts.filter((p) => p.solid);
  const size = (g) => (g ? g.w * (g.h1 - g.h0) : 0);
  const out = [];
  const names = new Map();
  for (const g of gaps) {
    let q = windowOf(g, g.along, solids);
    if (size(q) < size(g) * 0.4) {
      const other = windowOf(g, g.along === 'x' ? 'z' : 'x', solids);
      q = size(other) > size(q) * 1.3 ? other : q;
    }
    if (q) {
      const n = (names.get(q.name) || 0) + 1;
      names.set(q.name, n);
      out.push(n > 1 ? { ...q, name: `${q.name} ${n}` } : q);
    }
  }
  gaps.splice(0, gaps.length, ...out);
}
