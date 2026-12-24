/*
 * rubber.js: the marks on the tar of a small place (./venues.js), which are
 * what says that cars are thrown sideways here and not driven round. A
 * picture of the road unrolled, as long as the lap one way and the road the
 * other, with the tracks of some hundreds of slides drawn into it, each as the
 * two back tyres of one car would leave them: thrown wide on the way in,
 * across the inside at the apex, held out to the edge on the way out, the
 * back of the car as far out as it was sideways. ./venuepaint.js reads it.
 *
 * Two layers: red is rubber, green is where the tar has been laid again or
 * sealed. Made once, as the map is.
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
import { rng } from '../northpole/frame.js';
import { linesOf } from './sliders.js';

/* How wide a road the picture holds, m, and how many places it has across. */
export const ACROSS = 20;
const W = 512;

export const rubberOf = perRing((R) => {
  const { slides = [], patches = [], tracks = 1 } = circuit().data.dress;
  const H = Math.min(4096, Math.max(1024, Math.round(R.length / 0.25 / 256) * 256));
  const D = new Uint8Array(W * H * 2);
  const per = H / R.length;
  const wide = W / ACROSS;
  const rand = rng(8117);
  const at = (V, s) => {
    const u = (((s % R.length) + R.length) % R.length) / R.step;
    const i = Math.floor(u) % R.n;
    return V[i] + (V[(i + 1) % R.n] - V[i]) * (u - Math.floor(u));
  };
  /* a touch of dark, `r` places either way across, soft at its edges */
  const touch = (row, d, half, k) => {
    const c = (d + ACROSS / 2) * wide;
    const y = ((row % H) + H) % H;
    for (let x = Math.max(0, Math.floor(c - half - 1)); x <= Math.min(W - 1, Math.ceil(c + half + 1)); x += 1) {
      const e = Math.min(1, Math.max(0, half + 0.5 - Math.abs(x + 0.5 - c)));
      const o = (y * W + x) * 2;
      D[o] += (255 - D[o]) * k * e;
    }
  };
  /*
   * ONE SLIDE through `w`: [from, to, side it is thrown to, clip, how far
   * sideways], each metre of it. The car's middle goes from the outside in to
   * the clip and out again; its back is out by the sine of its angle.
   */
  const slide = ({
    from, to, dir, clip, angle = 0.62, deep = 1, wide: spread = 1.1,
  }) => {
    /* where this one goes in, how near it comes, and where it lets go: no two
     * the same, and the middle of the corner the place most of them agree on */
    const into = -(0.36 + 0.3 * rand.range(-1, 1) * spread);
    const near = 0.7 + 0.24 * (rand.next() + rand.next() - 1) * spread;
    const away = -(0.4 + 0.42 * rand.range(-1, 1) * spread);
    const a = angle * rand.range(0.66, 1.16);
    const s0 = from + rand.range(-12, 12);
    const s1 = to + rand.range(-14, 14);
    const mid = clip + rand.range(-7, 7) * spread;
    /* most of them leave a little, and one in six a black line */
    const black = rand.next() < 0.17;
    const k = (black ? rand.range(0.24, 0.62) : rand.range(0.02, 0.075)) * deep;
    const tyre = (black ? rand.range(0.07, 0.11) : rand.range(0.1, 0.16)) * wide;
    /* and where on its way it was on the power, which is where it is black */
    const hard = rand.range(0.15, 0.8);
    const long = rand.range(0.2, 0.6);
    const y0 = Math.floor(s0 * per);
    const y1 = Math.ceil(s1 * per);
    let gone = 0;
    for (let y = y0; y <= y1; y += 1) {
      const s = y / per;
      const room = at(R.half, s) - 1.3;
      const t = s < mid ? (s - s0) / (mid - s0) : 1 - (s - mid) / (s1 - mid);
      const e = t * t * (3 - 2 * t);
      const end = s < mid ? into : away;
      const d = dir * (end + (near - end) * e) * room;
      /* how far sideways: thrown quickly, let go slowly */
      const on = Math.min(1, (s - s0) / 7, (s1 - s) / 13);
      const b = a * Math.max(0, on) * dir;
      const sb = b - (b * b * b) / 6;
      const cb = 1 - (b * b) / 2;
      const back = -1.3 * sb;
      /* a tyre skips, and what it skipped is gone for a metre or two */
      if (rand.next() < 0.006) {
        gone = Math.floor(rand.range(2, 9));
      }
      gone -= 1;
      const way = Math.abs((s - s0) / (s1 - s0) - hard) / long;
      const power = black ? Math.max(0, 1 - way * way) : 1;
      const dark = k * power * Math.min(1, Math.max(0, on) * 1.6) * (gone > 0 ? 0.25 : 1);
      if (dark < 0.004) {
        continue;
      }
      touch(y, d + back - 0.76 * cb, tyre * (1 + 0.5 * Math.abs(sb)), dark);
      touch(y, d + back + 0.76 * cb, tyre * (1 + 0.5 * Math.abs(sb)), dark);
    }
  };
  for (const s of slides) {
    const n = Math.round((s.n || 60) * tracks);
    for (let q = 0; q < n; q += 1) {
      slide(s);
    }
  }
  /* and what the pairs that go round to be filmed (./sliders.js) leave under
   * their own back tyres. They run the same two lines every lap, so their
   * marks are drawn here with the rest and cost a frame nothing */
  const L = linesOf();
  for (const across of L.across) {
    for (let y = 0; y < H; y += 1) {
      const s = y / per;
      const slip = at(L.slide, s);
      const much = Math.min(1, Math.max(0, (Math.abs(slip) - 0.14) / 0.42));
      if (much === 0) {
        continue;
      }
      const d = at(across, s) + 1.3 * Math.sin(slip);
      const cb = 0.785 * Math.cos(slip);
      const k = (0.3 + 0.2 * Math.sin(s * 0.21) * Math.sin(s * 0.083)) * much;
      touch(y, d - cb, 0.11 * wide, k);
      touch(y, d + cb, 0.11 * wide, k);
    }
  }
  /* what everybody leaves, everywhere: a grey the width of a car where most
   * of them go */
  for (let y = 0; y < H; y += 1) {
    const s = y / per;
    const c = at(R.lineD, s);
    for (let x = 0; x < W; x += 1) {
      const d = (x + 0.5) / wide - ACROSS / 2 - c;
      const o = (y * W + x) * 2;
      D[o] += (255 - D[o]) * 0.12 * Math.max(0, 1 - (d * d) / 14);
    }
  }
  /* [from, to, left edge, right edge], new tar let into the old */
  for (const [a, b, l, r] of patches) {
    for (let y = Math.floor(a * per); y < b * per; y += 1) {
      for (let x = Math.max(0, Math.floor((l + ACROSS / 2) * wide)); x < Math.min(W, (r + ACROSS / 2) * wide); x += 1) {
        D[(((y % H) + H) % H * W + x) * 2 + 1] = 255;
      }
    }
  }
  return { data: D, w: W, h: H };
});
