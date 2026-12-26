/*
 * peaks.js: the high range at the end of a valley, painted.
 *
 * It was four thousand flat triangles in three colours, and nothing in these
 * maps looked more like a model made of paper. It is a picture now: a range
 * is raised here as heights, ridges and gullies and all, looked at once from
 * the front with the sun of its own track on it, and drawn in five colours
 * and a pen, the way a page would have it. What is put up at the end of the
 * valley is that picture on a sheet cut to its skyline, leant back as the
 * range is, which is a quarter of the triangles and one plain colour to a
 * pixel where it was a lit one.
 *
 * There is no browser in here: ./index.js puts the sheet up. Nothing of it is
 * solid, or near enough for anybody to reach.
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

const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const hash = (x, y) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
function noise(x, y) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = x - i;
  const v = y - j;
  const a = u * u * (3 - 2 * u);
  const b = v * v * (3 - 2 * v);
  const p = hash(i, j);
  const q = hash(i, j + 1);
  return (p + (hash(i + 1, j) - p) * a) * (1 - b) + (q + (hash(i + 1, j + 1) - q) * a) * b;
}
/* Sharp at the top and round at the foot, as a spur between two gullies is. */
const spur = (x, y) => {
  const n = 2 * noise(x, y) - 1;
  return 1 - (n < 0 ? -n : n);
};

/*
 * A range, seen from the front, W by H:
 *   skyline   [[along, how high of 1]...] from its left
 *   sheer     0 a mountain that leans back to its top, 1 a wall over screes
 *   spurs     how many of them there are to one along
 *   deep      how far they stand out
 *   snow      how much of it is under snow, 0 to 1
 *   sun       which side the sun is on, -1 its left to 1 its right
 *   tones     { snow, snowDark, rock, rockDark, foot, ink, air } hex
 *   haze      how much air there is before the foot of it, and the top
 * Returns { data, top }: the picture's bytes from its foot up, and how high of
 * 1 its skyline is over each of its columns.
 */
export function paintRange(o, W, H) {
  const D = 150;
  const line = o.skyline;
  const u0 = line[0][0];
  const u1 = line[line.length - 1][0];
  const field = new Float32Array((D + 1) * W);
  const sheer = o.sheer || 0;
  for (let i = 0; i < W; i += 1) {
    const u = u0 + ((u1 - u0) * i) / (W - 1);
    let k = 0;
    while (k + 2 < line.length && line[k + 1][0] < u) {
      k += 1;
    }
    const f = clamp((u - line[k][0]) / (line[k + 1][0] - line[k][0]), 0, 1);
    const tall = line[k][1] + (line[k + 1][1] - line[k][1]) * f;
    for (let j = 0; j <= D; j += 1) {
      const d = j / D;
      /* the spurs run down out of the crest, and spread and wander as they
       * come; the smaller ones hang off the great ones' sides */
      const at = u * o.spurs * (0.7 + 0.3 * d) + (noise(u * 3, d * 2.4 + 9) - 0.5) * 1.7 * (1 - d);
      const big = spur(at, d * 0.9 + 3);
      const mid = spur(at * 2.7 + 11 + d * 0.8, d * 2.6);
      const small = spur(at * 7.3 - d * 2.3, d * 7.5 + 40);
      const tiny = noise(at * 21, d * 22) - 0.5;
      const lean = 0.1 + 0.9 * d * (0.55 + 0.45 * d);
      const wall = d < 0.5 ? 0.46 * smooth(0, 1, d * 1.7) + 0.04 : 0.39 + 0.61 * smooth(0.5, 0.66, d + 0.1 * (big - 0.5));
      const rise = lean + (wall - lean) * sheer;
      const open = (1 - d) * (0.35 + d * 1.6);
      const ribs = o.deep * (0.3 * (big - 0.62) + 0.17 * (mid - 0.6) + 0.05 * (small - 0.55) + 0.018 * tiny) * (open + 0.16);
      /* the crest is broken as well, by the same rock */
      const nick = (0.05 * (mid - 0.7) + 0.045 * (small - 0.6)) * smooth(0.8, 1, d);
      field[j * W + i] = Math.max(0, tall * (0.94 - 0.07 * sheer) * (rise + ribs + nick));
    }
  }
  const rgb = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
  const T = Object.fromEntries(Object.entries(o.tones).map(([k, h]) => [k, rgb(h)]));
  const data = new Uint8Array(W * H * 4);
  const top = new Float32Array(W);
  const sx = o.sun * 0.86;
  const [h0, h1] = o.haze;
  /* across to along, and along to up: how steep a step in the field is */
  const ax = (W - 1) / ((u1 - u0) * 2.1);
  const az = D / 1.5;
  /* light is read off the shape at the size a brush would paint it at, or the
   * faces come out in stripes */
  const wide = Math.round(W / 190);
  for (let i = 0; i < W; i += 1) {
    let seen = 0;
    let y = 0;
    let penned = 0;
    for (let j = 0; j <= D; j += 1) {
      const h = field[j * W + i];
      if (h <= seen) {
        continue;
      }
      const to = Math.min(H, Math.ceil(h * (H - 2)));
      if (to <= y) {
        seen = h;
        continue;
      }
      const d = j / D;
      const l = field[j * W + (i > wide ? i - wide : 0)];
      const r = field[j * W + (i < W - wide ? i + wide : W - 1)];
      const f = field[(j > 1 ? j - 2 : 0) * W + i];
      const b = field[(j < D - 1 ? j + 2 : D) * W + i];
      const gx = ((r - l) / (2 * wide)) * ax;
      const gz = ((b - f) / 4) * az;
      const n = 1 / Math.sqrt(gx * gx + gz * gz + 0.4);
      const light = (0.4 + gz * 0.18 - gx * sx) * n;
      const rough = noise(i * 0.045, j * 0.16 + 70) - 0.5;
      const lit = light + rough * 0.16;
      /* SNOW lies where it is high, and where it is not too steep to */
      const lie = o.snow * 1.6 - 1.05 + h * 0.95 - (gz + (gx < 0 ? -gx : gx) * 0.55) * 0.17 + rough * 0.34;
      const white = lie > 0;
      const sunny = lit > (white ? 0.2 : 0.3);
      let c = white ? (sunny ? T.snow : T.snowDark) : (sunny ? T.rock : T.rockDark);
      if (j < 3 || (!white && h < 0.3 + rough * 0.2 && gz < 1.6)) {
        c = T.foot;
      }
      /* THE PEN goes where one spur stands before another: the eye has
       * jumped back over a gully to get here */
      const jump = j - penned;
      const pen = jump > 5 && y > 0 ? Math.min(3, 1 + jump * 0.05) * (H / 420) : 0;
      penned = j;
      for (let q = y; q < to; q += 1) {
        const v = q / H;
        const inky = q - y < pen;
        const s = inky ? T.ink : c;
        const air = h0 + (h1 - h0) * smooth(0, 0.85, v);
        const at = (q * W + i) * 4;
        data[at] = s[0] + (T.air[0] - s[0]) * air;
        data[at + 1] = s[1] + (T.air[1] - s[1]) * air;
        data[at + 2] = s[2] + (T.air[2] - s[2]) * air;
        data[at + 3] = 255;
      }
      y = to;
      seen = h;
    }
    top[i] = y / H;
    /* what is over the skyline is its own colour, for the smaller pictures of
     * it that a far view is read from */
    const from = Math.max(0, y - 1);
    for (let q = y; q < H; q += 1) {
      for (let k = 0; k < 4; k += 1) {
        data[(q * W + i) * 4 + k] = data[(from * W + i) * 4 + k];
      }
    }
  }
  return { data, top };
}
