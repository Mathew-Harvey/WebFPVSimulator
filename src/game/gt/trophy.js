/*
 * trophy.js: what the first three in a cup are given, in the pen's line and
 * three flat colours of its metal. The results stand it by the title and the
 * cover (./cover.js) has it at the car's side.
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

const METAL = [
  /* lit, itself, in the shade, and the glint */
  ['#ffe98a', '#ffc21f', '#c97a12', '#fffbe6'],
  ['#f2f6fa', '#b9c6d3', '#75859a', '#ffffff'],
  ['#f0b27a', '#c9793a', '#824420', '#ffe9d2'],
];
const K = '#17131f';

/* Two hundred wide and two hundred and sixty tall, its foot at the bottom. */
const BOWL = 'M42 14 H158 C158 74 150 122 116 138 L112 150 H88 L84 138 C50 122 42 74 42 14 Z';
const SHADE = 'M158 14 C158 74 150 122 116 138 L112 150 H100 C118 118 128 70 128 14 Z';
const LIT = 'M54 26 H72 C72 66 78 98 92 122 C66 106 55 72 54 26 Z';
const HANDLES = 'M44 32 C4 24 2 92 62 102 M156 32 C196 24 198 92 138 102';
const STEM = 'M88 150 H112 L117 182 H83 Z';
const FOOT = 'M66 182 H134 L142 204 H58 Z';
const BLOCK = 'M44 204 H156 L162 254 H38 Z';

/* The `place`'th's, 1 to 3, `h` tall with its top left corner at x, y. */
export function drawTrophy(ctx, x, y, h, place) {
  const [lit, own, dark, glint] = METAL[place - 1] || METAL[0];
  const pen = (d, w, fill) => {
    const p = new Path2D(d);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(p);
    }
    if (w) {
      ctx.lineWidth = w;
      ctx.stroke(p);
    }
  };
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(h / 260, h / 260);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = K;
  /* the handles are a line of metal inside a thicker one of ink */
  pen(HANDLES, 25);
  ctx.strokeStyle = own;
  pen(HANDLES, 12);
  ctx.strokeStyle = K;
  pen(STEM, 9, dark);
  pen(FOOT, 9, own);
  pen(BLOCK, 9, '#3a3350');
  pen(BOWL, 0, own);
  pen(SHADE, 0, dark);
  pen(LIT, 0, lit);
  pen('M60 32 H67 C67 56 69 70 73 84 C64 70 60 54 60 32 Z', 0, glint);
  pen(BOWL, 10);
  pen('M36 14 H164', 17);
  ctx.strokeStyle = lit;
  pen('M38 14 H162', 7);
  ctx.fillStyle = K;
  ctx.font = 'italic 900 62px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(String(place), 98, 92);
  /* the plate on the block, with nothing on it that has to be read */
  ctx.fillStyle = lit;
  ctx.fillRect(70, 220, 60, 18);
  ctx.restore();
}

/* One to stand in a page, `h` of its own dots tall. */
export function trophy(place, h = 260) {
  const c = document.createElement('canvas');
  c.className = 'gt-trophy';
  c.width = Math.round((h * 200) / 260);
  c.height = h;
  c.setAttribute('aria-hidden', 'true');
  drawTrophy(c.getContext('2d'), 0, h * 0.02, h * 0.97, place);
  return c;
}
