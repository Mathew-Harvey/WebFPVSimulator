/*
 * cover.js: a cup that ended in one of the first three places, as the front
 * of a magazine: the car as it crossed the last line, the trophy, what was
 * won, and the five races with the place in each. It is drawn where the page
 * of one race is (./page.js, ../../ui/runpage.js), by the same press.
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

import { fontFor } from '../../i18n/i18n.js';
import {
  INK, INKS, PAPER, drawRuns, drawWord, wordWidth,
} from '../../ui/lettering.js';
import { PAGE_H, PAGE_W } from '../../ui/runpage.js';
import { drawTrophy } from './trophy.js';

const FONT = fontFor('system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif');
/* where the picture ends, on the left and on the right */
const [CUT_L, CUT_R] = [1000, 926];
const PLACES = ['#ffc21f', '#c3ced9', '#d08a4e'];

/* `words`: { place, title, line, races: [{ name, place, plan }] } */
export function drawCover(canvas, [pic], words, times = 1) {
  canvas.width = PAGE_W * times;
  canvas.height = PAGE_H * times;
  const ctx = canvas.getContext('2d');
  ctx.scale(times, times);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  /* the picture, over the whole of the top */
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(PAGE_W, 0);
  ctx.lineTo(PAGE_W, CUT_R);
  ctx.lineTo(0, CUT_L);
  ctx.closePath();
  ctx.fillStyle = '#c9d6df';
  ctx.fill();
  ctx.save();
  ctx.clip();
  if (pic) {
    const k = Math.max(PAGE_W / pic.width, CUT_L / pic.height);
    ctx.imageSmoothingQuality = 'high';
    /* the car to the left of the middle, clear of the trophy */
    const side = Math.min(95, (pic.width * k - PAGE_W) / 2);
    ctx.drawImage(pic, (PAGE_W - pic.width * k) / 2 - side, (CUT_L - pic.height * k) / 2, pic.width * k, pic.height * k);
  }
  ctx.restore();
  ctx.restore();
  ctx.lineWidth = 12;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.moveTo(-10, CUT_L);
  ctx.lineTo(PAGE_W + 10, CUT_R);
  ctx.stroke();
  /* whose magazine it is */
  const mark = [{ text: 'WEB', fill: INKS.cream }, { text: 'FPV', fill: INKS.sakura }];
  const big = (232 * (PAGE_W - 62)) / wordWidth(ctx, 'WEBFPV', 232);
  drawRuns(ctx, mark, 44, 36 + big * 0.86, big, { rim: true });
  drawTrophy(ctx, PAGE_W - 306, 640, 372, words.place);
  /* what was won, over the edge of the picture */
  let px = 118;
  const w = wordWidth(ctx, words.title, px);
  const room = PAGE_W - 360;
  px = w > room ? (px * room) / w : px;
  drawWord(ctx, words.title, 38, 1040, px, INKS.amber, { rim: true });
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  let size = 30;
  do {
    ctx.font = `italic 900 ${size}px ${FONT}`;
    size -= 2;
  } while (size > 16 && ctx.measureText(words.line).width > PAGE_W - 380);
  ctx.fillText(words.line, 42, 1092);
  /* the five of them */
  const n = words.races.length;
  const gap = 14;
  const wide = (PAGE_W - 84 - gap * (n - 1)) / n;
  words.races.forEach((r, i) => {
    const x = 42 + i * (wide + gap);
    const y = 1120;
    const tall = 176;
    ctx.fillStyle = INK;
    ctx.fillRect(x + 6, y + 7, wide, tall);
    ctx.fillStyle = PLACES[r.place - 1] || '#fffdf4';
    ctx.fillRect(x, y, wide, tall);
    ctx.lineWidth = 5;
    ctx.strokeStyle = INK;
    ctx.strokeRect(x, y, wide, tall);
    const p = r.plan;
    const k = Math.min((wide - 36) / p.w, 74 / p.h);
    ctx.save();
    ctx.translate(x + (wide - p.w * k) / 2, y + 14 + (74 - p.h * k) / 2);
    ctx.scale(k, k);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 6 / k;
    ctx.stroke(new Path2D(p.d));
    ctx.restore();
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.font = `italic 900 44px ${FONT}`;
    /* (a cup begun before places were kept has races without one) */
    ctx.fillText(r.place ? `P${r.place}` : '', x + wide / 2, y + 134);
    let s = 21;
    do {
      ctx.font = `800 ${s}px ${FONT}`;
      s -= 1;
    } while (s > 11 && ctx.measureText(r.name).width > wide - 14);
    ctx.fillText(r.name, x + wide / 2, y + 162);
  });
  ctx.font = `800 21px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText('webfpv.org', PAGE_W - 42, 1332);
  return canvas;
}
