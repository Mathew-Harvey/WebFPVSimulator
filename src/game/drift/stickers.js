/*
 * stickers.js: what a rival you have beaten leaves on your car. The Rookie the
 * green and yellow leaf every new driver in Japan has on theirs, the Pro a
 * bolt, the Legend a crown: on the tail, where you look at it all day, and up
 * the door, for whoever films you.
 *
 *   stick(car, id, won)   on to the paint of a ../../car/drawncar.js that is
 *                         one of ../../car/cars-drift.js, `won` a list, by
 *                         level, of who has been beaten. True when there was
 *                         one to put on
 *   badge(level)          the same one, as a picture for a page
 *
 * They are painted into the car's own picture, so a car with three of them is
 * drawn exactly as one with none.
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
import { ATLAS } from '../../car/body.js';

const INK = '#17131f';
const CREAM = '#fff6e0';
/* each in a box of 64: its ground, and what is on it */
const BADGES = [
  [
    ['#8fd8ff'],
    ['#ffcf3a', 'M32 24 L18 12 V42 L32 54 Z'],
    ['#2f9e55', 'M32 24 L46 12 V42 L32 54 Z'],
  ],
  [
    ['#6a45c9'],
    ['#ffcf3a', 'M37 9 L17 36 H29 L25 55 L47 27 H35 Z'],
  ],
  [
    ['#e0363c'],
    ['#ffcf3a', 'M13 45 L11 20 L22 30 L32 13 L42 30 L53 20 L51 45 Z'],
  ],
];
const LINE = 4.5;

/* Where they go, m. Behind: either side of the number plate, which is all the
 * room a tail has, and the crown over them, in the back window or, where that
 * is slats, over the round badge between the lamps. And up the door, in front
 * of its number. */
const TAIL = { r32: 0.505, e82: 0.56, v8: 0.49 };
const DOOR = { v8: 0.25 };
const CROWN = { v8: ['rear', 0, 0.767, 0.108, -0.08] };
const SPOTS = (id, k) => {
  const y = TAIL[id] || 0.5;
  const x = DOOR[id] || 0.44;
  const crown = CROWN[id] || ['top', -1.43, 0.3, 0.13, Math.PI / 2 + 0.1];
  return [
    k < 2 ? ['rear', k ? -0.36 : 0.36, y, 0.078, k ? 0.12 : -0.14] : crown,
    ['right', x, 0.42 + k * 0.182, 0.092, [0.1, -0.12, 0.08][k]],
    ['left', x, 0.42 + k * 0.182, 0.092, [-0.1, 0.12, -0.08][k]],
  ];
};

export function badge(level) {
  const [[ground], ...on] = BADGES[level];
  return `<svg viewBox="-2 -2 68 68" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="${CREAM}" stroke="${INK}" stroke-width="3"/><circle cx="32" cy="32" r="26.5" fill="${ground}"/><g stroke="${INK}" stroke-width="${LINE}" stroke-linejoin="round" paint-order="stroke">${on.map(([fill, d]) => `<path d="${d}" fill="${fill}"/>`).join('')}</g></svg>`;
}

function draw(g, level) {
  const [[ground], ...on] = BADGES[level];
  const round = (r, fill) => {
    g.fillStyle = fill;
    g.beginPath();
    g.arc(32, 32, r, 0, Math.PI * 2);
    g.fill();
  };
  round(33.5, INK);
  round(31, CREAM);
  round(26, ground);
  g.lineJoin = 'round';
  g.lineWidth = LINE * 1.3;
  g.strokeStyle = INK;
  for (const [, d] of on) {
    g.stroke(new Path2D(d));
  }
  for (const [fill, d] of on) {
    g.fillStyle = fill;
    g.fill(new Path2D(d));
  }
}

/* The car's picture is numbers in a list, its bottom row first, and each fourth
 * how much that place shines (../../car/paint.js), which is left as it was.
 * One that is on the screen already is not sent again whole: the pieces go up
 * one with each picture, by the way a scrape goes (../../car/dents.js), and
 * they go under what is scraped there too, or mending it would take them off. */
export function stick(car, id, won) {
  const { dents, map } = car;
  const { data, width, height } = map.image;
  let n = 0;
  won.forEach((beaten, level) => {
    if (!beaten || !BADGES[level]) {
      return;
    }
    for (const [view, u, v, r, turn] of SPOTS(id, level)) {
      const V = ATLAS[view];
      const px = (V.w * width) / Math.abs(V.u1 - V.u0);
      const py = (V.h * height) / Math.abs(V.v1 - V.v0);
      const cx = (V.x + (V.w * (u - V.u0)) / (V.u1 - V.u0)) * width;
      const cy = height - (V.y + V.h * (1 - (v - V.v0) / (V.v1 - V.v0))) * height;
      /* by eights, for the picture's small copies */
      const x0 = Math.floor((cx - r * px) / 8) * 8;
      const y0 = Math.floor((cy - r * py) / 8) * 8;
      const p = { x: x0, y: y0, w: Math.ceil((cx + r * px - x0) / 8) * 8, h: Math.ceil((cy + r * py - y0) / 8) * 8 };
      const c = document.createElement('canvas');
      [c.width, c.height] = [p.w, p.h];
      const g = c.getContext('2d', { willReadFrequently: true });
      g.setTransform((r * px) / 34, 0, 0, (r * py) / 34, cx - x0, p.h - (cy - y0));
      g.rotate(turn);
      g.translate(-32, -32);
      draw(g, level);
      const from = g.getImageData(0, 0, p.w, p.h).data;
      const lay = (to, w, x1, y1, h) => {
        for (let y = Math.max(y0, y1); y < Math.min(y0 + p.h, y1 + h); y += 1) {
          for (let x = Math.max(x0, x1); x < Math.min(x0 + p.w, x1 + w); x += 1) {
            const f = ((p.h - 1 - (y - y0)) * p.w + x - x0) * 4;
            const t = ((y - y1) * w + x - x1) * 4;
            const a = from[f + 3] / 255;
            for (let i = 0; a && i < 3; i += 1) {
              to[t + i] += (from[f + i] - to[t + i]) * a;
            }
          }
        }
      };
      lay(data, width, 0, 0, height);
      if (dents) {
        dents.patches.forEach((q) => lay(q.old, q.w, q.x, q.y, q.h));
        dents.post.push(p);
      }
      n += 1;
    }
  });
  if (n && dents) {
    dents.mail();
  } else if (n) {
    map.needsUpdate = true;
  }
  return n > 0;
}
