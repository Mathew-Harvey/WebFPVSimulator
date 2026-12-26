/*
 * spot.js: a picture of a real track's ground from above, two metres a
 * pixel, for ./paint.js to read and for whatever has to be put somewhere:
 * how far inside a road a place is, how much of a wood it is under, how far
 * inside water, and which kind of road.
 *
 * Distances are written down and not edges, so a road two pixels wide has an
 * edge as sharp as the screen is.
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

import * as THREE from 'three';

const STEP = 2;
/* The most a distance can say, metres. */
const REACH = 10;

const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));

/* How far x, z is from the piece of line a to b. */
function off(x, z, ax, az, bx, bz) {
  const ex = bx - ax;
  const ez = bz - az;
  const l = ex * ex + ez * ez || 1;
  const t = clamp(((x - ax) * ex + (z - az) * ez) / l, 0, 1);
  const dx = x - ax - ex * t;
  const dz = z - az - ez * t;
  return Math.sqrt(dx * dx + dz * dz);
}

/* Is x, z inside the ring of [x, z, x, z, ...]? */
export function inside(ring, x, z) {
  let on = false;
  const n = ring.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
    const zi = ring[i * 2 + 1];
    const zj = ring[j * 2 + 1];
    if ((zi > z) !== (zj > z) && x < ((ring[j * 2] - ring[i * 2]) * (z - zi)) / (zj - zi) + ring[i * 2]) {
      on = !on;
    }
  }
  return on;
}

/*
 * `lay` is { roads: [{ kind, half, pts: [x, z, ...] }], streams: [{ half,
 * pts }], lakes: [ring], yards: [ring] } and `trees` ./forest.js's list.
 * Returns { texture(anisotropy), box, road(x, z), wood(x, z), water(x, z) }.
 */
export function spotsOf(plot, lay, trees) {
  const w = Math.round((plot.x1 - plot.x0) / STEP) + 1;
  const h = Math.round((plot.z1 - plot.z0) / STEP) + 1;
  const road = new Float32Array(w * h).fill(-REACH);
  const kind = new Uint8Array(w * h);
  const water = new Float32Array(w * h).fill(-REACH);
  const wood = new Float32Array(w * h);
  const line = (to, pts, half, k) => {
    const r = half + REACH;
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const [ax, az, bx, bz] = [pts[i], pts[i + 1], pts[i + 2], pts[i + 3]];
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - r - plot.x0) / STEP));
      const i1 = Math.min(w - 1, Math.ceil((Math.max(ax, bx) + r - plot.x0) / STEP));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - r - plot.z0) / STEP));
      const j1 = Math.min(h - 1, Math.ceil((Math.max(az, bz) + r - plot.z0) / STEP));
      for (let j = j0; j <= j1; j += 1) {
        for (let q = i0; q <= i1; q += 1) {
          const d = half - off(plot.x0 + q * STEP, plot.z0 + j * STEP, ax, az, bx, bz);
          const at = j * w + q;
          if (d > to[at]) {
            to[at] = d;
            if (k !== undefined) {
              kind[at] = k;
            }
          }
        }
      }
    }
  };
  const area = (to, ring, k) => {
    line(to, ring.concat(ring[0], ring[1]), 0, k);
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    for (let i = 0; i < ring.length; i += 2) {
      x0 = Math.min(x0, ring[i]);
      x1 = Math.max(x1, ring[i]);
      z0 = Math.min(z0, ring[i + 1]);
      z1 = Math.max(z1, ring[i + 1]);
    }
    for (let j = Math.max(0, Math.floor((z0 - plot.z0) / STEP)); j <= Math.min(h - 1, Math.ceil((z1 - plot.z0) / STEP)); j += 1) {
      for (let q = Math.max(0, Math.floor((x0 - plot.x0) / STEP)); q <= Math.min(w - 1, Math.ceil((x1 - plot.x0) / STEP)); q += 1) {
        if (inside(ring, plot.x0 + q * STEP, plot.z0 + j * STEP)) {
          const at = j * w + q;
          let d = REACH;
          for (let i = 0; i < ring.length; i += 2) {
            const m = (i + 2) % ring.length;
            d = Math.min(d, off(plot.x0 + q * STEP, plot.z0 + j * STEP, ring[i], ring[i + 1], ring[m], ring[m + 1]));
          }
          to[at] = Math.max(to[at], d);
          if (k !== undefined) {
            kind[at] = k;
          }
        }
      }
    }
  };
  for (const r of lay.roads) {
    line(road, r.pts, r.half, r.kind);
  }
  for (const r of lay.yards || []) {
    area(road, r.ring, r.kind);
  }
  for (const r of lay.streams) {
    line(water, r.pts, r.half);
  }
  for (const r of lay.lakes) {
    area(water, r);
  }
  /* a wood is where crowns meet: each tree's, let go of over its own reach */
  for (const t of trees) {
    const r = 3 + t.h * 0.2;
    const i0 = Math.max(0, Math.floor((t.x - r - plot.x0) / STEP));
    const i1 = Math.min(w - 1, Math.ceil((t.x + r - plot.x0) / STEP));
    const j0 = Math.max(0, Math.floor((t.z - r - plot.z0) / STEP));
    const j1 = Math.min(h - 1, Math.ceil((t.z + r - plot.z0) / STEP));
    for (let j = j0; j <= j1; j += 1) {
      for (let q = i0; q <= i1; q += 1) {
        const dx = plot.x0 + q * STEP - t.x;
        const dz = plot.z0 + j * STEP - t.z;
        const f = 1 - (dx * dx + dz * dz) / (r * r);
        if (f > 0) {
          wood[j * w + q] += f * f * (t.share || 1) * 0.9;
        }
      }
    }
  }
  const read = (v, x, z) => {
    const a = clamp((x - plot.x0) / STEP, 0, w - 1.001);
    const b = clamp((z - plot.z0) / STEP, 0, h - 1.001);
    const i = Math.floor(a);
    const j = Math.floor(b);
    const f = a - i;
    const g = b - j;
    const k = j * w + i;
    return (v[k] * (1 - f) + v[k + 1] * f) * (1 - g) + (v[k + w] * (1 - f) + v[k + w + 1] * f) * g;
  };
  return {
    road: (x, z) => read(road, x, z),
    wood: (x, z) => Math.min(1, read(wood, x, z)),
    water: (x, z) => read(water, x, z),
    box: new THREE.Vector4(plot.x0 - STEP / 2, plot.z0 - STEP / 2, 1 / (w * STEP), 1 / (h * STEP)),
    texture(anisotropy = 1) {
      const px = new Uint8Array(w * h * 4);
      for (let k = 0; k < w * h; k += 1) {
        px[k * 4] = Math.round(((clamp(road[k], -REACH, REACH) / REACH) * 0.5 + 0.5) * 255);
        px[k * 4 + 1] = Math.round(Math.min(1, wood[k]) * 255);
        px[k * 4 + 2] = Math.round(((clamp(water[k], -REACH, REACH) / REACH) * 0.5 + 0.5) * 255);
        px[k * 4 + 3] = [128, 255, 0][kind[k]];
      }
      const t = new THREE.DataTexture(px, w, h, THREE.RGBAFormat);
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.generateMipmaps = true;
      t.anisotropy = anisotropy;
      t.needsUpdate = true;
      return t;
    },
  };
}
