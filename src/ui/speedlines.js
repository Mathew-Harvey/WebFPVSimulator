/*
 * speedlines.js: the lines that come in from the edge of the picture when it
 * goes fast, as a page of a manga has them. Drawn twice into two small
 * pictures as a game is made, and shown by turns.
 *
 * They were two sheets of conic gradient, each over twice the screen's longer
 * side, under a radial mask. The first of those a page paints makes the
 * browser build a shader for it, and that stood in the middle of the first
 * fast stretch: 380 to 485 ms of nothing on a good card (the owner's, 24
 * December 2026). A picture is only a picture, and it is a two hundredth of
 * the paint. Drawn in memory, away from the graphics card, for the same
 * reason, and with no gradient in it.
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

const W = 960;
const H = 540;
/* How a line comes up out of nothing: how far along it, and how lit. */
const FADE = [[0, 0.1], [0.22, 0.26], [0.42, 0.5], [0.62, 0.74], [0.8, 0.92]];

/* `k` is which of the two, and `mid` how far down the picture they meet. */
export function speedLines(k = 0, mid = 0.4) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  const x = W / 2;
  const y = H * mid;
  g.fillStyle = '#fffdf4';
  const n = 78;
  for (let i = 0; i < n; i += 1) {
    const q = i + k * 131;
    const a = ((i + k * 0.5 + 0.7 * Math.sin(q * 7.3)) / n) * Math.PI * 2;
    const w = 0.0022 + 0.0046 * (0.5 + 0.5 * Math.sin(q * 12.9 + 2));
    const lit = 0.62 + 0.36 * Math.sin(q * 3.1);
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    /* from an oval round the middle, where the way ahead is, to past the edge */
    const from = 330 + 80 * Math.sin(q * 4.7);
    const oval = Math.hypot(dx, dy / 0.62);
    const near = from / oval;
    const far = 760;
    for (let j = 0; j < FADE.length; j += 1) {
      const u = near + (far - near) * FADE[j][0] * 0.62;
      const v = j + 1 < FADE.length ? near + (far - near) * FADE[j + 1][0] * 0.62 : far;
      const wu = w * (0.35 + 0.65 * Math.min(1, FADE[j][0] / 0.5));
      const wv = w * (0.35 + 0.65 * Math.min(1, (j + 1 < FADE.length ? FADE[j + 1][0] : 1) / 0.5));
      g.globalAlpha = lit * FADE[j][1];
      g.beginPath();
      g.moveTo(x + (dx - dy * wu) * u, y + (dy + dx * wu) * u);
      g.lineTo(x + (dx - dy * wv) * v, y + (dy + dx * wv) * v);
      g.lineTo(x + (dx + dy * wv) * v, y + (dy - dx * wv) * v);
      g.lineTo(x + (dx + dy * wu) * u, y + (dy - dx * wu) * u);
      g.fill();
    }
  }
  return c;
}
