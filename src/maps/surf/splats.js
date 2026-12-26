/*
 * splats.js: four drawings of thrown water, on one small sheet, for
 * ./spray.js. Two crowns, which are what goes up where something hard meets
 * the sea: a body with claws out of it that thin, curl over and let go of a
 * drop; and two puffs, which are what hangs in the air after.
 *
 * Drawn once by the page as it loads, and not by the card for every pixel of
 * every puff of every frame: it was a loop of six balls or four arms a pixel,
 * and what it could draw was a glove, or popcorn. The sheet keeps how far each
 * point is from the edge and not a picture of it, so an edge is as sharp a
 * hand from the lens as across the bay, and a splash is worn away by asking
 * for less of it.
 *   r  how far in from the edge, a half on it, all of it REACH in
 *   g, b  which way the water faces there, for its light
 *   a  torn paper: what goes first as it goes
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

/* How far in from the edge the first number goes, where a drawing is two
 * across. */
export const REACH = 0.3;

/* Slopes at the corners of `n` squares to a side and the hills between them,
 * -1 to 1 and mostly well inside it: noise that tiles, with no grain to it. */
export function ways(n, rnd) {
  const g = new Float32Array(n * n * 2);
  for (let i = 0; i < n * n; i += 1) {
    const a = rnd() * 6.2832;
    g[i * 2] = Math.cos(a);
    g[i * 2 + 1] = Math.sin(a);
  }
  return (u, v) => {
    const x = (u - Math.floor(u)) * n;
    const y = (v - Math.floor(v)) * n;
    const i = Math.floor(x);
    const j = Math.floor(y);
    const fx = x - i;
    const fy = y - j;
    const i1 = i + 1 === n ? 0 : i + 1;
    const j1 = j + 1 === n ? 0 : j + 1;
    const a = (j * n + i) * 2;
    const b = (j * n + i1) * 2;
    const c = (j1 * n + i) * 2;
    const d = (j1 * n + i1) * 2;
    const s = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
    const t = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const p = (g[a] * fx + g[a + 1] * fy) * (1 - s) + (g[b] * (fx - 1) + g[b + 1] * fy) * s;
    const q = (g[c] * fx + g[c + 1] * (fy - 1)) * (1 - s) + (g[d] * (fx - 1) + g[d + 1] * (fy - 1)) * s;
    return p + (q - p) * t;
  };
}

/* A fold of it: swelled between two creases, nought in the crease. */
export function swell(v) {
  const k = 1 - Math.min(1, Math.abs(v) * 2.35);
  return 1 - k * k;
}

/* `T` texels to a drawing. */
export function splats(T) {
  const N = T * 2;
  const data = new Uint8Array(N * N * 4);
  let seed = 40503;
  const rnd = () => {
    seed = (Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x9e3779b9) >>> 0;
    return seed / 4294967296;
  };
  const deep = new Float32Array(T * T);
  const nx = new Float32Array(T * T);
  const ny = new Float32Array(T * T);
  const round = (x, y, r) => {
    const R = r + REACH;
    const px = (v) => ((v + 1) / 2) * T - 0.5;
    const i0 = Math.max(0, Math.ceil(px(x - R)));
    const i1 = Math.min(T - 1, Math.floor(px(x + R)));
    const j0 = Math.max(0, Math.ceil(px(y - R)));
    const j1 = Math.min(T - 1, Math.floor(px(y + R)));
    for (let j = j0; j <= j1; j += 1) {
      const dy = ((j + 0.5) / T) * 2 - 1 - y;
      for (let i = i0; i <= i1; i += 1) {
        const dx = ((i + 0.5) / T) * 2 - 1 - x;
        const l = Math.sqrt(dx * dx + dy * dy);
        const d = r - l;
        const o = j * T + i;
        if (d > deep[o]) {
          deep[o] = d;
          const k = 1 / Math.max(r, l);
          nx[o] = dx * k;
          ny[o] = dy * k;
        }
      }
    }
  };
  /* soft noise that tiles, `n` to a side */
  const soft = (n) => {
    const p = Float32Array.from({ length: n * n }, rnd);
    return (x, y) => {
      const u = (x - Math.floor(x)) * n;
      const v = (y - Math.floor(y)) * n;
      const i = Math.floor(u);
      const j = Math.floor(v);
      const fx = u - i;
      const fy = v - j;
      const at = (a, b) => p[((j + b) % n) * n + ((i + a) % n)];
      const s = fx * fx * (3 - 2 * fx);
      const t = fy * fy * (3 - 2 * fy);
      return (at(0, 0) * (1 - s) + at(1, 0) * s) * (1 - t) + (at(0, 1) * (1 - s) + at(1, 1) * s) * t;
    };
  };
  const tear = [soft(5), soft(11), soft(23)];
  /* a puff is no round thing: it is folds, the same as the white water it came
   * off, with a ragged end to them all round, blown out one way */
  const folds = [ways(3, rnd), ways(7, rnd), ways(15, rnd)];
  const blow = [ways(4, rnd), ways(4, rnd)];
  const puff = (wide, tall, lean) => {
    const at = (x, y) => {
      const u = x * 0.5 + 0.1 * blow[0](x * 0.5, y * 0.5) + lean;
      const v = y * 0.5 + 0.1 * blow[1](x * 0.5, y * 0.5);
      const h = 0.5 * swell(folds[0](u, v)) + 0.33 * swell(folds[1](u, v)) + 0.17 * swell(folds[2](u, v));
      const far = Math.hypot((x - lean * 0.6 * y) / wide, y / tall);
      return 0.5 * h + 0.08 - 0.46 * far ** 1.7;
    };
    for (let j = 0; j < T; j += 1) {
      for (let i = 0; i < T; i += 1) {
        const x = ((i + 0.5) / T) * 2 - 1;
        const y = ((j + 0.5) / T) * 2 - 1;
        const e = 1.5 / T;
        const o = j * T + i;
        const dx = (at(x + e, y) - at(x - e, y)) / e;
        const dy = (at(x, y + e) - at(x, y - e)) / e;
        const l = Math.sqrt(dx * dx + dy * dy + 0.5);
        deep[o] = Math.max(-REACH, at(x, y));
        nx[o] = -dx / l;
        ny[o] = -dy / l;
      }
    }
  };
  /* A CROWN is one sheet, thrown up out of its root and torn at the rim: folds
   * run out along it, the rim runs on into points where a fold carries it, it
   * is worn through in places just short of them, and the points let go of
   * drops. It was a hand of separate arms, and looked it. */
  const crown = (n, spread, tall, seedy) => {
    const rib = [ways(n, rnd), ways(n * 2, rnd), ways(n * 4, rnd)];
    const worn = ways(9, rnd);
    const sway = ways(4, rnd);
    const ROOT = 1.3;
    /* how far round from straight up, straightened: the sides of it fall away */
    const round_ = (x, y) => {
      const r = Math.hypot(x, y + ROOT);
      const a = Math.atan2(x, y + ROOT);
      return [a / (1 + 0.3 * r * r) + 0.16 * sway(a * 0.35 + 0.3, r * 0.42), r];
    };
    const rim = (a) => {
      const u = a / 3 + seedy;
      const peak = Math.max(0, 0.62 - Math.abs(rib[0](u, 0.31)) * 2.3) * 0.75 + Math.max(0, 0.6 - Math.abs(rib[1](u, 0.57)) * 2.2) * 0.5;
      const s = Math.abs(a) / spread;
      return tall * (1 - 0.5 * s ** 2.4) * (0.62 + 0.7 * peak);
    };
    const at = (x, y) => {
      const [a, r] = round_(x, y);
      const u = a / 3 + seedy;
      let f = rim(a) - r;
      const side = (spread * 1.08 - Math.abs(a)) * Math.max(0.2, r);
      f = Math.min(f, side, 0.93 - Math.abs(x) - 0.06 * Math.sin(y * 9), 0.95 - y);
      /* worn through, most of it out by the rim */
      const hole = worn(u * 2.2, r * 0.42 + 0.2) - 0.27 - 0.6 * Math.max(0, 0.8 - r / rim(a));
      return hole > -0.12 ? Math.min(f, -hole * 0.5) : f;
    };
    const S = T + 2;
    const far = new Float32Array(S * S);
    const high = new Float32Array(S * S);
    for (let j = 0; j < S; j += 1) {
      for (let i = 0; i < S; i += 1) {
        const x = ((i - 0.5) / T) * 2 - 1;
        const y = ((j - 0.5) / T) * 2 - 1;
        const [a, r] = round_(x, y);
        const u = a / 3 + seedy;
        const f = at(x, y);
        far[j * S + i] = f;
        high[j * S + i] = 0.24 * swell(rib[0](u, 0.31 + r * 0.05)) + 0.12 * swell(rib[1](u, 0.57 + r * 0.16)) + 0.13 * Math.min(1, Math.max(0, f * 5));
      }
    }
    const e = T / 4;
    for (let j = 0; j < T; j += 1) {
      for (let i = 0; i < T; i += 1) {
        const o = j * T + i;
        const c = (j + 1) * S + i + 1;
        /* how far off the edge is, and not how much shorter than the rim */
        const g = Math.hypot(far[c + 1] - far[c - 1], far[c + S] - far[c - S]) * e;
        deep[o] = Math.max(-REACH, Math.min(REACH, far[c] / Math.max(0.8, g)));
        const dx = (high[c + 1] - high[c - 1]) * e;
        const dy = (high[c + S] - high[c - S]) * e;
        const l = Math.sqrt(dx * dx + dy * dy + 0.35);
        nx[o] = -dx / l;
        ny[o] = -dy / l;
      }
    }
    /* what the points have let go of */
    for (let k = 0; k < 26; k += 1) {
      const a = (rnd() * 2 - 1) * spread;
      const [b] = round_(Math.sin(a), Math.cos(a) - ROOT);
      const r = rim(b) + 0.03 + 0.3 * rnd() ** 2;
      const big = 0.012 + 0.03 * rnd() ** 2;
      const x = Math.sin(a) * r;
      const y = Math.cos(a) * r - ROOT;
      if (Math.abs(x) > 0.95 || y > 0.95) continue;
      round(x, y, big);
      round(x - Math.sin(a) * big * 1.1, y - Math.cos(a) * big * 1.1, big * 0.6);
    }
  };
  const draw = [() => crown(11, 0.82, 1.62, 0.13), () => crown(15, 0.44, 1.95, 0.57), () => puff(0.9, 0.72, 0.3), () => puff(0.6, 0.9, 0.5)];
  draw.forEach((it, q) => {
    deep.fill(-REACH);
    nx.fill(0);
    ny.fill(0);
    it();
    for (let j = 0; j < T; j += 1) {
      for (let i = 0; i < T; i += 1) {
        const o = j * T + i;
        const p = ((j + (q >> 1) * T) * N + i + (q & 1) * T) * 4;
        const x = i / T;
        const y = j / T;
        data[p] = 255 * Math.min(1, Math.max(0, 0.5 + (deep[o] / REACH) * 0.5));
        data[p + 1] = 127.5 + 127 * nx[o];
        data[p + 2] = 127.5 + 127 * ny[o];
        /* a crown is torn along its arms, out from the root */
        const way = Math.atan2(x - 0.5, y + 0.1) / 2.6 + 0.5;
        const far = Math.hypot(x - 0.5, y + 0.1);
        data[p + 3] = 255 * (q < 2 ? 0.55 * tear[2](way, far * 0.16) + 0.45 * tear[1](way * 3, far * 0.4)
          : 0.5 * tear[0](x, y) + 0.3 * tear[1](x, y) + 0.2 * tear[2](x, y));
      }
    }
  });
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
