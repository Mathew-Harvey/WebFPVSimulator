/*
 * gable.js: a pitched roof at any angle, for ./build.js and ./furniture.js.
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
 * A GABLE roof over a box about c, `len` along `way` and `wide` across, its
 * eaves at y, rising `pitch` a metre in. `wall` closes its two ends.
 */
export function gable(B, m, wall, c, way, len, wide, y, pitch, thick = 0.2, over = 0.35) {
  const [ax, az] = way;
  const P = (u, v, h) => [c[0] + ax * u + az * v, h, c[1] + az * u - ax * v];
  const L = len / 2;
  const W = wide / 2;
  const top = y + W * pitch;
  const pos = [];
  const quad = (a, b, e, d) => pos.push(...a, ...b, ...e, ...a, ...e, ...d);
  for (const s of [1, -1]) {
    const e = [P(-L, s * W, y), P(L, s * W, y), P(L, 0, top), P(-L, 0, top)];
    const f = e.map(([x, h, z]) => [x, h - thick, z]);
    if (s > 0) {
      quad(e[1], e[0], e[3], e[2]);
      quad(f[0], f[1], f[2], f[3]);
      quad(e[0], e[1], f[1], f[0]);
      quad(e[3], e[0], f[0], f[3]);
      quad(e[1], e[2], f[2], f[1]);
    } else {
      quad(e[0], e[1], e[2], e[3]);
      quad(f[1], f[0], f[3], f[2]);
      quad(e[1], e[0], f[0], f[1]);
      quad(e[0], e[3], f[3], f[0]);
      quad(e[2], e[1], f[1], f[2]);
    }
  }
  /* which side of `way` is left decides which way round they came out */
  B.raw(m, pos);
  const ends = [];
  for (const s of [1, -1]) {
    const u = s * (L - over);
    const w = W - over;
    const t = [P(u, w, y - thick + 0.02), P(u, -w, y - thick + 0.02), P(u, 0, y - thick + w * pitch + over * pitch)];
    ends.push(...(s > 0 ? [t[0], t[1], t[2]] : [t[1], t[0], t[2]]).flat());
  }
  B.raw(wall, ends);
  /* solid in steps up to the ridge */
  const n = Math.max(2, Math.ceil(W / 1.2));
  for (let k = 0; k < n; k += 1) {
    const w = W * (1 - k / n);
    B.slab(null, c[0], y - thick + (top - y) * (k / n), c[1], way, len, (top - y) / n, w * 2 - 0.2, { name: 'roof' });
  }
}
