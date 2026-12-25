/*
 * THE FOUR GT3 CARS AS THEY ARE DRAWN: a profile each for ./body.js, the art
 * that goes on every one of a make, and three liveries a make, so a full grid
 * of twelve has no two cars alike. The makes and every word on them are made
 * up. Their physics is ./specs-gt3.js, and the axles come from it.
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

import { shade } from './paint.js';
import { GT3_CARS } from './specs-gt3.js';
import {
  along, blade, blossom, flames, gap, pane, petal, plate, roundLamp, slash, splitter, tear,
} from './cars-drift.js';

const INK = '#17131f';
const HOLE = '#0f0c16';
const GLASS_LIT = '#5f86b8';
const GLASS_SKY = '#a8cbe0';
const CREAM = '#f6f1e4';
const hex = (v) => shade(v, 0);
/* How high the bodywork ends behind the back tyres. */
export const OPEN = 0.59;

/* ------------------------------------------------------------------ *
 * LIVERIES
 * ------------------------------------------------------------------ */

/* The board a number goes on: leaning, on the door and the bonnet. */
export function plaque(P, x, y, w, h, num, turn = 0) {
  if (turn) {
    P.rect(x - h / 2 - 0.012, y - w / 2 - 0.012, x + h / 2 + 0.012, y + w / 2 + 0.012, INK, 'matte');
    P.rect(x - h / 2, y - w / 2, x + h / 2, y + w / 2, CREAM);
  } else {
    const l = 0.05;
    P.fill([[x - w / 2 - 0.014, y - h / 2 - 0.012], [x + w / 2 + 0.014 - l, y - h / 2 - 0.012], [x + w / 2 + 0.014, y + h / 2 + 0.012], [x - w / 2 - 0.014 + l, y + h / 2 + 0.012]], INK, 'matte');
    P.fill([[x - w / 2, y - h / 2], [x + w / 2 - l, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2 + l, y + h / 2]], CREAM);
  }
  P.text(String(num), x, y - h * 0.03, h * 0.98, INK, { turn, skew: -0.1 });
}

/* A row of names along the car, the way a race car carries them. */
const word = (P, str, x, y, size, colour, o = {}) => P.text(str, x, y, size, colour, { skew: -0.16, ...o });

/* A name along the foot of the door. The flank turns under a hand over the
 * sill, and what was lettered lower than that was read as cut in half. */
const FOOT = 0.238;
export const named = (P, str, x, size, colour) => word(P, str, x, FOOT + size * 0.37, size, colour);

const wave = (y, a, l, at = 0, x0 = -2.5, x1 = 2.5) => {
  const A = [];
  for (let i = 0; i <= 40; i += 1) {
    const x = x0 + ((x1 - x0) * i) / 40;
    A.push([x, y + a * Math.sin((x / l + at) * Math.PI * 2)]);
  }
  return A;
};

/* A tail: the box between the tyres in one colour, and a hem in another along
 * the foot of the bodywork over them. The bodywork itself stays the car's own
 * colour: a tail that is all black is a slab, and it is what a race is spent
 * looking at. */
export function skirt(P, low, line = null) {
  P.rect(-1.1, 0, 1.1, OPEN, hex(low));
  if (line !== null) {
    P.rect(-1.1, OPEN, 1.1, OPEN + 0.032, typeof line === 'number' ? hex(line) : line);
  }
}

const LIVERIES = {
  shiden: [
    {
      name: 'Thunder', body: 0xf6c324, accent: 0x1f1c2b, trim: 0x1f1c2b, wheel: 0x33303d, num: 27,
      side(P, B, L) {
        const bolt = [[2.45, 0.42], [1.2, 0.36], [1.5, 0.5], [0.25, 0.4], [0.5, 0.6], [-1.1, 0.5], [-0.72, 0.76], [-2.45, 0.7], [-2.45, 0], [2.45, 0]];
        P.fill(bolt, hex(0x1f1c2b));
        P.line(bolt.slice(0, 8), 0.022, CREAM, 'paint');
        plaque(P, -0.02, 0.585, 0.4, 0.3, L.num);
        named(P, 'WEBFPV', 0.1, 0.15, hex(0xf6c324));
      },
      top(P, B, L) {
        P.fill([[2.5, -0.5], [1.5, -0.12], [1.72, 0], [0.7, -0.05], [0.7, 0.2], [1.95, 0.24], [1.7, 0.1], [2.5, 0]], hex(0x1f1c2b));
        P.rect(-1.0, -0.42, 0.3, 0.42, hex(0x1f1c2b));
        /* a bolt runs out over each haunch, and the deck between is dark */
        P.rect(-2.5, -0.4, -1.0, 0.4, hex(0x1f1c2b));
        for (const s of [1, -1]) {
          P.fill([[-0.9, s * 0.4], [-1.5, s * 0.62], [-1.42, s * 0.5], [-2.5, s * 0.72], [-2.5, s * 0.4]], hex(0x1f1c2b));
        }
        plaque(P, B.to(2.0), 0.335, 0.28, 0.21, L.num, -Math.PI / 2);
        P.text(String(L.num), -0.45, 0, 0.52, hex(0xf6c324), { turn: Math.PI / 2 });
      },
      rear(P) { skirt(P, 0x1f1c2b, CREAM); },
    },
    {
      name: 'Glacier', body: 0xf1f1ee, accent: 0x18a7b8, trim: 0x1d3550, wheel: 0xf1f1ee, num: 63,
      side(P, B, L) {
        P.fill([...wave(0.44, 0.06, 1.7, 0.2), [2.5, 0], [-2.5, 0]], hex(0x18a7b8));
        P.fill([...wave(0.32, 0.05, 1.7, 0.3), [2.5, 0], [-2.5, 0]], hex(0x1d3550));
        P.line(wave(0.475, 0.06, 1.7, 0.2), 0.016, hex(0x1d3550), 'paint');
        slash(P, -2.1, 0.3, 0.5, hex(0x18a7b8));
        slash(P, -1.72, 0.1, 0.5, hex(0x1d3550));
        plaque(P, -0.02, 0.6, 0.4, 0.3, L.num);
        named(P, 'WEBFPV', 0.1, 0.13, CREAM);
      },
      top(P, B, L) {
        P.fill([[2.5, -1.1], [2.5, -0.35], [0.7, -0.62], [0.7, -1.1]], hex(0x18a7b8));
        P.fill([[2.5, 1.1], [2.5, 0.35], [0.7, 0.62], [0.7, 1.1]], hex(0x18a7b8));
        P.fill([[2.5, -0.35], [2.5, -0.2], [0.7, -0.52], [0.7, -0.62]], hex(0x1d3550));
        P.fill([[2.5, 0.35], [2.5, 0.2], [0.7, 0.52], [0.7, 0.62]], hex(0x1d3550));
        P.rect(-1.2, -0.14, 0.3, 0.14, hex(0x18a7b8));
        P.rect(-2.5, -0.3, -1.2, 0.3, hex(0x1d3550));
        plaque(P, B.to(2.0), 0, 0.29, 0.22, L.num, -Math.PI / 2);
      },
      front(P) { P.rect(-1.1, 0, 1.1, 0.34, hex(0x1d3550)); },
      rear(P) { skirt(P, 0x18a7b8, 0x1d3550); },
    },
    {
      name: 'Ember', body: 0xf0682a, accent: 0x22305c, trim: 0x22305c, wheel: 0xf6c324, num: 8,
      side(P, B, L) {
        P.fill([[-2.5, 0], [-2.5, 1.2], [-1.5, 1.2], [0.6, 0.3], [2.5, 0.22], [2.5, 0]], hex(0x22305c));
        P.fill([[-2.5, 1.2], [-1.5, 1.2], [0.6, 0.3], [2.5, 0.22], [2.5, 0.27], [0.62, 0.36], [-1.32, 1.2]], hex(0x9ad1ea));
        plaque(P, 0.02, 0.6, 0.4, 0.3, L.num);
        named(P, 'WEBFPV', 0.06, 0.15, CREAM);
      },
      top(P, B, L) {
        P.rect(0.6, -0.22, 2.5, 0.22, hex(0x22305c));
        P.rect(0.6, -0.27, 2.5, -0.22, hex(0x9ad1ea));
        P.rect(0.6, 0.22, 2.5, 0.27, hex(0x9ad1ea));
        P.rect(-2.5, -1.1, -0.2, 1.1, hex(0x22305c));
        P.rect(-0.2, -1.1, -0.14, 1.1, hex(0x9ad1ea));
        plaque(P, B.to(2.0), 0, 0.29, 0.22, L.num, -Math.PI / 2);
      },
      rear(P) { skirt(P, 0x22305c, 0x9ad1ea); },
    },
  ],
  tengu: [
    {
      name: 'Vermilion', body: 0xd9342b, accent: 0xf6efe0, trim: 0x231d2b, wheel: 0xf6efe0, num: 1,
      side(P, B, L) {
        P.disc(-1.36, 0.62, 0.74, CREAM);
        P.ring(-1.36, 0.62, 0.82, 0.03, CREAM, 'paint');
        P.fill([[2.5, 0], [-2.5, 0], [-2.5, 0.36], [-0.6, 0.36], [0.4, 0.4], [2.5, 0.46]], hex(0x231d2b));
        P.line([[-2.5, 0.382], [-0.6, 0.382], [0.4, 0.422], [2.5, 0.482]], 0.022, CREAM, 'paint');
        plaque(P, -0.1, 0.64, 0.42, 0.32, L.num);
        named(P, 'TENGU', -0.2, 0.14, CREAM);
      },
      top(P, B, L) {
        P.disc(1.5, 0, 0.5, CREAM);
        P.ring(1.5, 0, 0.57, 0.03, CREAM, 'paint');
        P.text(String(L.num), 1.5, 0, 0.6, INK, { turn: -Math.PI / 2 });
        P.rect(-1.4, -0.5, 0.1, -0.36, CREAM);
        P.rect(-1.4, 0.36, 0.1, 0.5, CREAM);
      },
      front(P) { P.rect(-1.1, 0, 1.1, 0.4, hex(0x231d2b)); },
      rear(P) { skirt(P, 0x231d2b, CREAM); },
    },
    {
      name: 'Pine', body: 0x1f5a45, accent: 0xe3b04b, trim: 0x16241f, wheel: 0xe3b04b, num: 44,
      side(P, B, L) {
        P.fill([[2.5, 0.66], [0.8, 0.6], [-0.9, 0.74], [-2.5, 0.78], [-2.5, 0.7], [-0.9, 0.62], [0.8, 0.46], [2.5, 0.52]], hex(0xe3b04b));
        P.line([[2.5, 0.49], [0.8, 0.43], [-0.9, 0.59], [-2.5, 0.67]], 0.014, CREAM, 'paint');
        P.rect(-2.5, 0, 2.5, 0.24, hex(0x16241f));
        plaque(P, -0.1, 0.62, 0.42, 0.32, L.num);
        word(P, 'WEBFPV', -0.1, 0.32, 0.12, hex(0xe3b04b));
      },
      top(P, B, L) {
        P.rect(0.4, -0.3, 2.5, 0.3, hex(0xe3b04b));
        P.rect(0.4, -0.36, 2.5, -0.335, CREAM);
        P.rect(0.4, 0.335, 2.5, 0.36, CREAM);
        P.rect(-1.5, -0.3, 0.1, 0.3, hex(0xe3b04b));
        P.rect(-2.5, -0.3, -1.6, 0.3, hex(0xe3b04b));
        plaque(P, 1.56, 0, 0.42, 0.32, L.num, -Math.PI / 2);
      },
      rear(P) { skirt(P, 0x16241f, 0xe3b04b); },
    },
    {
      name: 'Slate storm', body: 0x646c7e, accent: 0xc6e23a, trim: 0x22242f, wheel: 0x22242f, num: 90,
      side(P, B, L) {
        tear(P, 2.4, -2.5, 0.4, 0.42, hex(0x22242f));
        slash(P, 0.68, 0.12, 0.5, hex(0xc6e23a));
        slash(P, 0.5, 0.05, 0.5, hex(0xc6e23a));
        slash(P, -2.1, 0.36, 0.5, hex(0xc6e23a));
        plaque(P, -0.14, 0.64, 0.42, 0.32, L.num);
        named(P, 'RYUSEI', -0.2, 0.14, hex(0xc6e23a));
      },
      top(P, B, L) {
        P.fill([[2.5, -1.1], [2.5, -0.2], [0.5, 0.25], [0.5, -1.1]], hex(0x22242f));
        P.fill([[2.5, -0.2], [2.5, -0.08], [0.5, 0.4], [0.5, 0.25]], hex(0xc6e23a));
        P.fill([[0.1, 0.35], [0.1, 0.5], [-1.5, 0.5], [-1.5, 0.35]], hex(0xc6e23a));
        plaque(P, 1.66, -0.165, 0.23, 0.18, L.num, -Math.PI / 2);
      },
      front(P) { P.rect(-1.1, 0, 1.1, 0.42, hex(0x22242f)); },
      rear(P) { skirt(P, 0x22242f, 0xc6e23a); },
    },
  ],
  raiko: [
    {
      name: 'Porcelain', body: 0xf5f0e6, accent: 0xd9342b, trim: 0x22305c, wheel: 0xf5f0e6, num: 12,
      side(P, B, L) {
        for (const [y, c] of [[0.3, 0xd9342b], [0.215, 0x22305c], [0.13, 0x57b2d6]]) {
          P.fill([[2.5, y - 0.02], [0.9, y], [-0.6, y + 0.1], [-2.5, y + 0.5], [-2.5, y + 0.41], [-0.6, y + 0.03], [0.9, y - 0.07], [2.5, y - 0.09]], hex(c));
        }
        plaque(P, 0.0, 0.62, 0.4, 0.3, L.num);
      },
      top(P, B, L) {
        for (const [z, c] of [[-0.15, 0xd9342b], [0, 0x22305c], [0.15, 0x57b2d6]]) {
          P.rect(-2.5, z - 0.06, 2.5, z + 0.06, hex(c));
        }
        plaque(P, 1.36, 0, 0.4, 0.3, L.num, -Math.PI / 2);
      },
      front(P) {
        for (const [z, c] of [[-0.15, 0xd9342b], [0, 0x22305c], [0.15, 0x57b2d6]]) {
          P.rect(z - 0.06, 0, z + 0.06, 1, hex(c));
        }
      },
      /* its three stripes come down over the tail, as they go over the roof */
      rear(P) {
        skirt(P, 0x22305c);
        for (const [z, c] of [[-0.15, 0xd9342b], [0, 0x22305c], [0.15, 0x57b2d6]]) {
          P.rect(z - 0.06, OPEN, z + 0.06, 1, hex(c));
        }
      },
    },
    {
      name: 'Blossom', body: 0xf08fae, accent: 0xf6efe0, trim: 0x3a2350, wheel: 0xf6efe0, num: 39,
      side(P, B, L) {
        tear(P, 1.5, -2.5, 0.5, 0.5, CREAM);
        P.rect(-2.5, 0, 2.5, 0.35, hex(0x3a2350));
        blossom(P, -1.86, 0.74, 0.17, hex(0xf08fae), '#e3b04b');
        blossom(P, -0.92, 0.66, 0.11, hex(0xc84f86), '#e3b04b');
        petal(P, 0.92, 0.66, 0.06, 0.5, CREAM);
        petal(P, 1.62, 0.72, 0.05, 1.7, CREAM);
        petal(P, 0.7, 0.82, 0.045, 2.6, CREAM);
        plaque(P, 0.0, 0.6, 0.4, 0.3, L.num);
        named(P, 'WEBFPV', 0, 0.11, CREAM);
      },
      top(P, B, L) {
        P.fill([[2.5, -0.3], [0.7, 0.35], [0.7, 1.1], [2.5, 1.1]], CREAM);
        blossom(P, 1.2, -0.4, 0.27, CREAM, '#e3b04b');
        petal(P, 1.72, -0.52, 0.08, 2, CREAM);
        blossom(P, -0.42, 0.1, 0.32, CREAM, '#e3b04b');
        P.rect(-2.5, -1.1, -1.7, 1.1, CREAM);
        plaque(P, 1.36, 0.36, 0.36, 0.28, L.num, -Math.PI / 2);
      },
      front(P) { P.rect(-1.1, 0, 1.1, 0.33, hex(0x3a2350)); },
      rear(P) {
        skirt(P, 0x3a2350, CREAM);
        petal(P, 0.3, 0.45, 0.05, 0.7, hex(0xf08fae));
        petal(P, -0.42, 0.4, 0.04, 2.1, hex(0xf08fae));
      },
    },
    {
      name: 'Kingfisher', body: 0x2467c4, accent: 0xff8a2b, trim: 0x182549, wheel: 0xff8a2b, num: 55,
      side(P, B, L) {
        P.fill([[2.5, 0], [-2.5, 0], [-2.5, 0.8], [-1.5, 0.72], [-0.5, 0.36], [2.5, 0.3]], hex(0xff8a2b));
        P.fill([[2.5, 0], [-2.5, 0], [-2.5, 0.56], [-1.3, 0.5], [-0.35, 0.27], [2.5, 0.22]], hex(0x182549));
        P.line([[2.5, 0.315], [-0.5, 0.375], [-1.5, 0.735], [-2.5, 0.815]], 0.02, CREAM, 'paint');
        plaque(P, 0.02, 0.61, 0.4, 0.3, L.num);
      },
      top(P, B, L) {
        P.fill([[2.5, -1.1], [2.5, 1.1], [1.6, 0.34], [0.7, 0.3], [0.7, -0.3], [1.6, -0.34]], hex(0xff8a2b));
        P.rect(-1.5, -0.3, 0.3, 0.3, hex(0xff8a2b));
        P.rect(-2.5, -1.1, -1.8, 1.1, hex(0x182549));
        plaque(P, 1.3, 0, 0.4, 0.3, L.num, -Math.PI / 2);
      },
      front(P) { P.rect(-1.1, 0, 1.1, 1, hex(0xff8a2b)); },
      rear(P) { skirt(P, 0x182549, 0xff8a2b); },
    },
  ],
  okami: [
    {
      name: 'Midnight', body: 0x2a3166, accent: 0x57d3e6, trim: 0x181a33, wheel: 0x57d3e6, num: 23,
      side(P, B, L) {
        flames(P, 2.1, 0.22, 2.6, 0.5, hex(0x3f5fc0), -1, 4);
        flames(P, 2.1, 0.25, 1.8, 0.42, hex(0x57d3e6), -1, 4);
        flames(P, 2.1, 0.29, 1.0, 0.32, hex(0xe6fbff), -1, 3);
        P.rect(-2.5, 0, 2.5, 0.2, hex(0x181a33));
        plaque(P, -0.26, 0.65, 0.42, 0.32, L.num);
      },
      top(P, B, L) {
        for (const s of [1, -1]) {
          P.fill([[2.5, s * 0.14], [0.8, s * 0.44], [0.8, s * 0.56], [2.5, s * 0.36]], hex(0x57d3e6));
          P.fill([[2.5, s * 0.44], [0.8, s * 0.64], [0.8, s * 0.7], [2.5, s * 0.56]], hex(0x3f5fc0));
          P.rect(-1.4, s * 0.36, 0.2, s * 0.46, hex(0x57d3e6));
        }
        P.text(String(L.num), -0.5, 0, 0.5, hex(0x57d3e6), { turn: Math.PI / 2 });
        plaque(P, 1.5, 0, 0.42, 0.32, L.num, -Math.PI / 2);
        for (const s of [1, -1]) {
          P.fill([[-1.5, s * 0.5], [-2.5, s * 0.36], [-2.5, s * 0.56]], hex(0x57d3e6));
        }
      },
      /* its two stripes go on down over the tail */
      rear(P) {
        skirt(P, 0x181a33, 0x57d3e6);
        both((s) => P.fill([[s * 0.35, 1], [s * 0.56, 1], [s * 0.5, OPEN + 0.032], [s * 0.4, OPEN + 0.032]], hex(0x57d3e6)));
      },
    },
    {
      name: 'Wasabi', body: 0x9bcf3f, accent: 0x1f2a24, trim: 0x1f2a24, wheel: 0x2a2f34, num: 71,
      side(P, B, L) {
        P.fill([[-2.5, 0], [-2.5, 1.3], [-1.9, 1.3], [-0.9, 0.4], [2.5, 0.34], [2.5, 0]], hex(0x1f2a24));
        for (let i = 0; i < 4; i += 1) {
          slash(P, -1.32 + i * 0.13, 0.055, -0.92, hex(0x1f2a24), 0.36, 1.3);
        }
        plaque(P, -0.18, 0.66, 0.42, 0.32, L.num);
        named(P, 'KUROSHIO', 0, 0.13, hex(0x9bcf3f));
      },
      top(P, B, L) {
        P.fill([[2.5, -0.62], [0.6, -0.5], [0.6, 0.5], [2.5, 0.62]], hex(0x1f2a24));
        P.rect(-1.5, -0.4, 0.2, 0.4, hex(0x1f2a24));
        P.rect(-2.5, -0.4, -1.5, 0.4, hex(0x1f2a24));
        for (let i = 0; i < 3; i += 1) {
          both((s) => P.fill([[-1.7 - i * 0.18, s * 0.42], [-1.78 - i * 0.18, s * 0.42], [-1.96 - i * 0.18, s * 1.1], [-1.88 - i * 0.18, s * 1.1]], hex(0x1f2a24)));
        }
        P.text(String(L.num), -0.55, 0, 0.5, hex(0x9bcf3f), { turn: Math.PI / 2 });
        plaque(P, 1.5, 0, 0.42, 0.32, L.num, -Math.PI / 2);
      },
      front(P) { P.rect(-1.1, 0, 1.1, 0.4, hex(0x1f2a24)); },
      rear(P) { skirt(P, 0x1f2a24, CREAM); },
    },
    {
      name: 'Wisteria', body: 0x6c4bb4, accent: 0xf3b33e, trim: 0x261a45, wheel: 0xf3b33e, num: 5,
      side(P, B, L) {
        P.fill([[2.5, 0], [2.5, 0.52], [0.9, 0.44], [-0.8, 0.34], [-2.5, 0.52], [-2.5, 0]], hex(0x261a45));
        P.fill([[2.5, 0.52], [0.9, 0.44], [-0.8, 0.34], [-2.5, 0.52], [-2.5, 0.6], [-0.8, 0.4], [0.9, 0.49], [2.5, 0.58]], hex(0xf3b33e));
        P.disc(-1.9, 0.78, 0.055, CREAM);
        P.disc(-1.74, 0.75, 0.036, CREAM);
        P.disc(-1.62, 0.78, 0.022, CREAM);
        plaque(P, -0.2, 0.66, 0.42, 0.32, L.num);
        named(P, 'TANUKI', -0.1, 0.13, hex(0xf3b33e));
      },
      top(P, B, L) {
        P.fill([[2.5, -0.16], [0.6, -0.4], [0.6, 0.4], [2.5, 0.16]], hex(0x261a45));
        P.line([[2.5, -0.17], [0.6, -0.42]], 0.04, hex(0xf3b33e), 'paint');
        P.line([[2.5, 0.17], [0.6, 0.42]], 0.04, hex(0xf3b33e), 'paint');
        P.disc(-0.5, 0, 0.34, hex(0xf3b33e));
        P.text(String(L.num), -0.5, 0, 0.44, INK, { turn: Math.PI / 2 });
        plaque(P, 1.36, 0, 0.42, 0.32, L.num, -Math.PI / 2);
      },
      rear(P) { skirt(P, 0x261a45, 0xf3b33e); },
    },
  ],
};

/* ------------------------------------------------------------------ *
 * WHAT EVERY ONE OF THEM HAS
 * ------------------------------------------------------------------ */

const poly = (P, A, colour, kind, w = 0.022) => {
  P.fill(A, colour, kind);
  if (w) {
    P.line(A, w, INK, 'matte', true);
  }
};
const both = (fn) => {
  fn(1);
  fn(-1);
};

/* Slats out of a panel: where the air of a wheel arch gets out. */
function louvres(P, x, y, n, step, w, h) {
  for (let i = 0; i < n; i += 1) {
    P.rect(x - i * step, y - h, x - i * step - w, y + h, INK, 'matte');
  }
}

function pins(P, A) {
  for (const [x, y] of A) {
    P.disc(x, y, 0.02, '#c9c6d0');
    P.disc(x, y, 0.009, INK, 'matte');
  }
}

/*
 * WHO IS DRIVING. It is all paint: somebody in a helmet, their belts and their
 * hands on the wheel, drawn on the glass with the sky's reflection over them,
 * so a car alongside has a driver in it and costs what it did. Their helmet is
 * the brighter of the car's own colours, which is how they are told apart.
 */
const SUIT = '#e9e2d2';
const DARK = '#10162a';
function helmetOf(L) {
  const lit = (v) => ((v >> 16) & 255) * 0.3 + ((v >> 8) & 255) * 0.59 + (v & 255) * 0.11;
  return hex([L.accent, L.body].find((v) => lit(v) > 78) || 0xf6f1e4);
}

/* A pane with `who` behind it and the light on it, as [shape, colour, share]. */
function through(P, Q, who, lights) {
  P.fill(Q, '#1f2b49', 'glass');
  const g = P.c;
  g.save();
  P.path(g, Q, true);
  g.clip();
  who();
  for (const [A, c, a] of lights) {
    P.fill(A, c, null, a);
  }
  g.restore();
  P.line(Q, 0.034, INK, 'matte', true);
}

/* A round thing in the frame `at` puts it in, which may be a leaning one. */
const oval = (at, x, y, rx, ry, n = 20) => Array.from({ length: n }, (_, i) => at(x + rx * Math.cos((i / n) * Math.PI * 2), y + ry * Math.sin((i / n) * Math.PI * 2)));

/* From in front: `at` is metres to the side of the driver's middle, and up. */
function faceOn(P, at, L) {
  const own = helmetOf(L);
  const box = (x0, y0, x1, y1, c) => P.fill([at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1)], c, null);
  /* the seat's wings, the shoulders and the belts over them */
  P.fill([at(-0.24, -0.06), at(-0.22, 0.2), at(-0.15, 0.3), at(0.15, 0.3), at(0.22, 0.2), at(0.24, -0.06)], DARK, null);
  P.fill([at(-0.25, -0.06), at(-0.23, 0.05), at(-0.1, 0.1), at(0.1, 0.1), at(0.23, 0.05), at(0.25, -0.06)], SUIT, null);
  box(-0.12, -0.06, -0.07, 0.1, '#d6382f');
  box(0.07, -0.06, 0.12, 0.1, '#d6382f');
  P.fill(oval(at, 0, 0.17, 0.128, 0.14), INK, null);
  P.fill(oval(at, 0, 0.17, 0.112, 0.124), own, null);
  P.fill(oval(at, 0, 0.165, 0.098, 0.044), DARK, null);
  P.fill([at(-0.08, 0.17), at(-0.03, 0.195), at(-0.01, 0.195), at(-0.06, 0.17)], GLASS_SKY, null);
  box(-0.02, 0.215, 0.02, 0.292, INK);
  /* and two hands, on the rim that is just over the dash */
  P.line([at(-0.19, -0.06), at(-0.15, 0.015), at(0, 0.035), at(0.15, 0.015), at(0.19, -0.06)], 0.03, INK, null);
  P.fill(oval(at, -0.165, 0, 0.042, 0.034), own, null);
  P.fill(oval(at, 0.165, 0, 0.042, 0.034), own, null);
}

/* And from the side, facing the nose, the middle of their helmet at x, y. */
function sideOn(P, x, y, L) {
  const own = helmetOf(L);
  const at = (u, h) => [x + u, y + h];
  P.fill([at(-0.24, -0.4), at(-0.2, 0.1), at(-0.12, 0.14), at(-0.08, -0.05), at(-0.06, -0.4)], DARK, null);
  P.fill([at(-0.15, -0.4), at(-0.13, -0.16), at(-0.03, -0.1), at(0.07, -0.14), at(0.34, -0.22), at(0.34, -0.3), at(0.1, -0.4)], SUIT, null);
  P.fill([at(-0.06, -0.4), at(-0.07, -0.13), at(-0.02, -0.12), at(0.01, -0.4)], '#d6382f', null);
  P.fill(oval(at, 0.36, -0.24, 0.045, 0.04), own, null);
  P.fill(oval(at, 0, 0, 0.138, 0.135), INK, null);
  P.fill(oval(at, 0, 0, 0.122, 0.119), own, null);
  P.fill([at(0.02, 0.045), at(0.12, 0.035), at(0.125, -0.035), at(0.03, -0.04), at(-0.005, 0.005)], DARK, null);
  P.fill([at(0.05, 0.035), at(0.075, 0.033), at(0.06, -0.01), at(0.04, -0.008)], GLASS_SKY, null);
  P.fill([at(-0.115, 0.03), at(-0.06, 0.1), at(-0.03, 0.112), at(-0.1, -0.03)], INK, null);
}

/* The side: W has where the screen, the pillar and the door are. */
function sideOf(P, B, L, f, dir, o, W) {
  const y0 = (x) => f.belt(x) + 0.028;
  const y1 = (x) => f.roof(x) - 0.05;
  const lines = [
    [[[W.a + 0.09, 0.6], [W.a - 0.19, 0.6], [W.a - 0.58, 1.4], [W.a - 0.3, 1.4]], GLASS_LIT, 0.5],
    [[[W.a - 0.28, 0.6], [W.a - 0.34, 0.6], [W.a - 0.73, 1.4], [W.a - 0.67, 1.4]], GLASS_SKY, 0.8],
    [[[W.b - 0.22, 0.6], [W.b - 0.4, 0.6], [W.b - 0.75, 1.4], [W.b - 0.57, 1.4]], GLASS_LIT, 1],
  ];
  /* the glass is walked along the roof's own line, a hand under it */
  const walk = (x0, x1, n) => {
    const A = [];
    for (let i = 0; i <= n; i += 1) {
      const x = x0 + ((x1 - x0) * i) / n;
      A.push([x, Math.max(y0(x) + 0.004, y1(x))]);
    }
    return A;
  };
  const front = [[W.a, y0(W.a)], ...walk(W.a - 0.05, W.b, 14), [W.b - 0.03, y0(W.b - 0.03)]];
  const back = W.c === undefined ? null : [[W.b - 0.12, y0(W.b - 0.12)], ...walk(W.b - 0.09, W.c, 10), [W.c, y0(W.c)]];
  through(P, front, () => {
    /* the cage behind them */
    P.line([[W.b + 0.06, y0(W.b)], [W.head[0] + 0.05, y1(W.head[0] + 0.05)]], 0.03, '#3a4870', null);
    sideOn(P, W.head[0], W.head[1] - 0.015, L);
  }, lines);
  /* the net's slot */
  P.rect(W.b + 0.07, y0(W.b + 0.07) + 0.03, W.b + 0.23, y0(W.b + 0.07) + 0.075, INK, null);
  if (back) {
    pane(P, back, lines);
  }
  for (const w of [B.axleF, B.axleR]) {
    const r = B.archR;
    P.line((g) => g.arc(w, B.wheelY, r + 0.045, 0, Math.PI), 0.07, o.dark, null);
    P.line((g) => g.arc(w, B.wheelY, r + 0.075, 0.05, Math.PI - 0.05), 0.012, o.light, null);
    P.ring(w, B.wheelY, r + 0.092, 0.014);
    P.ring(w, B.wheelY, r + 0.004, 0.024);
  }
  /* the shuts */
  const d = W.door;
  const s = f.sill(0);
  gap(P, [[d[0], f.belt(d[0]) - 0.012], [d[0] + 0.02, 0.44], [d[0] - 0.05, s + 0.1], [d[1] + 0.12, s + 0.1], [d[1], 0.46], [d[1] - 0.03, f.belt(d[1]) - 0.012]]);
  /* the handle, short and up under the glass: against the number's board it
   * was read as a figure of it, and car 12 was 712 */
  P.rect(d[1] + 0.04, f.belt(d[1]) - 0.076, d[1] + 0.14, f.belt(d[1]) - 0.048, INK, 'matte');
  const bf = B.axleF + B.archR + 0.12;
  const br = B.axleR - B.archR - 0.12;
  gap(P, [[bf, f.belt(bf) - 0.012], [bf - 0.01, 0.3]]);
  gap(P, [[br, f.belt(br) - 0.012], [br + 0.01, 0.34]]);
  P.line(along(f, B.axleR + B.archR + 0.05, B.axleF - B.archR - 0.05, 0.07), 0.02);
  gap(P, along(f, B.tail, B.nose, 1, 60), 0.022);
  /* the tow eye's arrow and the cut off's mark: a real one has both */
  P.fill([[bf + 0.1, 0.33], [bf + 0.16, 0.36], [bf + 0.1, 0.39]], '#d6382f');
  P.fill([[d[0] + 0.12, f.belt(d[0] + 0.1) - 0.12], [d[0] + 0.18, f.belt(d[0] + 0.1) - 0.12], [d[0] + 0.15, f.belt(d[0] + 0.1) - 0.06]], '#57b2d6');
}

/* A vent through the flank, slats in it. */
function sideVent(P, A, slats = 3) {
  P.fill(A, HOLE, 'matte');
  P.line(A, 0.02, INK, 'matte', true);
  const n = A.length;
  const [a, b, c, d] = [A[0], A[1], A[2 % n], A[3 % n]];
  for (let i = 1; i <= slats; i += 1) {
    const t = i / (slats + 1);
    P.line([[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], [d[0] + (c[0] - d[0]) * t, d[1] + (c[1] - d[1]) * t]], 0.016, '#6a6577', 'paint');
  }
}

/* From above: the screens, the sun strip, the roof's hatch. W: `s0` and `s1`
 * the windscreen's foot and head, `z0` and `z1` its half width there, and the
 * same for the back glass, if it has one. */
function topOf(P, B, L, W) {
  P.rect(W.s0 - 0.02, -W.z0 - 0.05, W.s0 + 0.09, W.z0 + 0.05, INK, 'matte');
  const front = [[W.s0, -W.z0], [W.s0 + 0.03, 0], [W.s0, W.z0], [W.s1, W.z1], [W.s1 + 0.02, 0], [W.s1, -W.z1]];
  const l = W.s0 - W.s1;
  /* the driver is on the left. The screen leans back twice as far as it is
   * high, and what is drawn on it as much longer */
  through(P, front, () => {
    P.line([[W.s1 + 0.12, -0.02], [W.s1 + l * 0.62, 0.5]], 0.028, '#3a4870', null);
    P.line([[W.s1 + 0.12, 0.5], [W.s1 + l * 0.62, 0.02]], 0.028, '#3a4870', null);
    faceOn(P, (u, h) => [W.s0 - 0.07 - h * l * 2.35, u - 0.3], L);
  }, [
    [[[W.s0 + 0.1, -W.z0 + 0.04], [W.s0 + 0.1, -W.z0 + 0.42], [W.s1, -W.z1 + 0.6], [W.s1, -W.z1 + 0.22]], GLASS_LIT, 0.3],
    [[[W.s0 + 0.1, -W.z0 + 0.5], [W.s0 + 0.1, -W.z0 + 0.58], [W.s1, -W.z1 + 0.76], [W.s1, -W.z1 + 0.68]], GLASS_SKY, 0.8],
  ]);
  P.line([[W.s0 - 0.06, 0.05], [W.s0 - l * 0.45, 0.1]], 0.022, INK, null);
  P.line(front, 0.034, INK, 'matte', true);
  P.rect(W.s1 - 0.01, -W.z1 - 0.012, W.s1 + 0.13, W.z1 + 0.012, hex(L.trim), 'paint');
  gap(P, [[W.s1 + 0.13, -W.z1 - 0.02], [W.s1 + 0.13, W.z1 + 0.02]]);
  P.text(W.strip || 'WEBFPV', W.s1 + 0.062, 0, 0.095, CREAM, { turn: -Math.PI / 2, skew: 0, wide: 1.3 });
  if (W.b0 !== undefined) {
    const back = [[W.b0, -W.y0], [W.b0 - 0.02, 0], [W.b0, W.y0], [W.b1, W.y1], [W.b1 + 0.02, 0], [W.b1, -W.y1]];
    pane(P, back, [[[[W.b0 - 0.1, 0.4], [W.b0 - 0.1, 0.1], [W.b1, -0.1], [W.b1, 0.2]], GLASS_LIT]]);
  }
  /* hatch, aerials */
  const r = W.s1 - 0.32;
  gap(P, [[r + 0.13, -0.18], [r + 0.13, 0.18], [r - 0.13, 0.18], [r - 0.13, -0.18], [r + 0.13, -0.18]], 0.014);
  P.disc(r - 0.24, 0.26, 0.025, INK, 'matte');
  P.disc(r - 0.24, -0.26, 0.025, INK, 'matte');
}

/*
 * WHAT EVERY BACK HAS, under the make's own lamps: the light along the edge of
 * the deck, the shade under the hem, the box between the tyres with its bolts,
 * the tunnels of the floor between their fins, the rain light.
 */
function tailArt(P, B, L, f, o) {
  const top = f.belt(B.tail);
  const mid = top + f.crown(B.tail);
  /* the light on the deck's edge, bowed as the edge is */
  const edge = (y) => (g) => {
    g.moveTo(-1.05, y - (mid - top));
    g.quadraticCurveTo(0, y + (mid - top), 1.05, y - (mid - top));
  };
  P.line(edge(mid - 0.012), 0.03, o.light, null);
  P.line(edge(mid - 0.036), 0.009, INK, null);
  /* the corners turn away from the light */
  both((s) => P.fill([[s * 0.8, OPEN], [s * 1.1, OPEN], [s * 1.1, 1], [s * 0.86, 1]], INK, null, 0.16));
  P.line([[-1.05, OPEN + 0.004], [1.05, OPEN + 0.004]], 0.016, INK);
  P.rect(-0.62, OPEN - 0.05, 0.62, OPEN, INK, null, 0.35);
  both((s) => {
    P.line([[s * 0.562, 0], [s * 0.562, OPEN]], 0.022, INK);
    P.disc(s * 0.51, 0.5, 0.013, '#c9c6d0');
    P.disc(s * 0.51, 0.34, 0.013, '#c9c6d0');
  });
  /* the tunnels */
  P.rect(-0.62, 0, 0.62, 0.3, '#1c1826', 'matte');
  P.line([[-0.6, 0.3], [0.6, 0.3]], 0.014, '#8f8a9e', 'paint');
  for (let i = -3; i <= 3; i += 1) {
    P.line([[i * 0.18, 0.05], [i * 0.17, 0.29]], 0.02, '#6d677c', 'paint');
  }
}

/* The rain light, over the middle of the floor. */
function rainLight(P, y = 0.36) {
  P.rect(-0.075, y - 0.055, 0.075, y + 0.055, INK, 'matte');
  for (let i = 0; i < 3; i += 1) {
    P.rect(-0.06 + i * 0.042, y - 0.038, -0.027 + i * 0.042, y + 0.038, '#ff4336', 'tail');
  }
}

/* A lamp: a dark housing with a line of light in it, its core paler. `A` the
 * housing, `line` what is lit, `w` how thick. */
function lampOf(P, A, line, w = 0.034) {
  P.fill(A, '#1a1420', 'matte');
  P.line(A, 0.018, INK, 'matte', true);
  P.line(line, w * 1.9, '#8e1a20', 'tail');
  P.line(line, w, '#ff4a3c', 'tail');
  P.line(line, w * 0.3, '#ffd2b8', 'tail');
}

/* A name plate, across the box between the tyres. */
function backPlate(P, str, y, half = 0.24, size = 0.085) {
  P.rect(-half - 0.014, y - 0.056, half + 0.014, y + 0.056, INK, 'matte');
  P.rect(-half, y - 0.043, half, y + 0.043, CREAM);
  P.text(str, 0, y - 0.004, size, INK, { skew: -0.08 });
}

/* A dark mouth with a mesh in it. */
function mouthOf(P, A, y0, y1, half) {
  P.fill(A, HOLE, 'matte');
  const g = P.c;
  g.save();
  P.path(g, A, true);
  g.clip();
  g.strokeStyle = '#4c475a';
  g.lineWidth = 0.007;
  for (let i = -30; i <= 30; i += 1) {
    g.beginPath();
    g.moveTo(i * 0.05, y0);
    g.lineTo(i * 0.05 + (y1 - y0) * 0.6, y1);
    g.moveTo(i * 0.05, y0);
    g.lineTo(i * 0.05 - (y1 - y0) * 0.6, y1);
    g.stroke();
  }
  g.restore();
  P.line(A, 0.026, INK, 'matte', true);
  return half;
}

/* ------------------------------------------------------------------ *
 * WHAT IS BOLTED ON
 * ------------------------------------------------------------------ */

/* The big wing: hung from two necks bent over its back, ends to it. */
function rearWing(S, B, f, y, { half = 0.93, chord = 0.33, x = B.tail + 0.08, foot = x + 0.42, lip = 'body' } = {}) {
  S.part('wing');
  blade(S, x, y, half, chord, 0.04, 0);
  /* a second lip stood on its trailing edge: from behind it is all there is
   * of the wing, so it is the colour the car is known by, with the light
   * along the top of it */
  S.box({ x: lip, y: 'white', z: 'ink' }, [x - chord / 2 - 0.035, y + 0.045, -half], [x - chord / 2 - 0.012, y + 0.112, half]);
  for (const s of [1, -1]) {
    const z = s * 0.36;
    const deck = Math.max(f.belt(foot) + f.crown(foot) * 0.6, 0.6) - 0.05;
    /* the neck: up from the deck and over the blade, as a flat plate */
    const O = [[foot + 0.02, deck], [foot - 0.02, y + 0.03], [foot - 0.12, y + 0.115], [x + 0.02, y + 0.095], [x + 0.02, y + 0.05], [foot - 0.15, y + 0.06], [foot - 0.1, y - 0.02], [foot - 0.12, deck]];
    const n = O.length;
    const at = (i, k) => [O[i % n][0], O[i % n][1], z + k * 0.014];
    for (const T of [[0, 1, 6], [0, 6, 7], [1, 2, 5], [1, 5, 6], [2, 3, 4], [2, 4, 5]]) {
      S.tri('trim', at(T[0], 1), at(T[1], 1), at(T[2], 1));
      S.tri('trim', at(T[0], -1), at(T[2], -1), at(T[1], -1));
    }
    for (let i = 0; i < n; i += 1) {
      S.quad('ink', at(i, 1), at(i, -1), at(i + 1, -1), at(i + 1, 1));
    }
    plate(S, [[x - 0.24, y - 0.09], [x + 0.12, y - 0.13], [x + 0.21, y - 0.02], [x + 0.21, y + 0.075], [x - 0.24, y + 0.12]], s * (half + 0.008), 0.009, 'accent');
  }
  S.part(null);
}

/* And from sixty metres: the blade, its lip, two ends and what holds it, and
 * the floor's edge out at the front. */
const farWing = (y, dx = 0.08) => (S, B, f) => {
  const x = B.tail + dx;
  S.part('wing');
  S.box({ x: 'body', y: 'accent', z: 'ink' }, [x - 0.2, y + 0.03, -0.93], [x + 0.16, y + 0.1, 0.93]);
  for (const s of [1, -1]) {
    S.box('accent', [x - 0.24, y - 0.1, s * 0.935 - 0.012], [x + 0.2, y + 0.1, s * 0.935 + 0.012]);
    S.box('ink', [x + 0.1, f.belt(B.tail), s * 0.36 - 0.02], [x + 0.2, y + 0.05, s * 0.36 + 0.02]);
  }
  S.part('splitter');
  S.box('accent', [B.nose - 0.3, 0.09, -0.82], [B.nose + 0.13, 0.12, 0.82]);
  S.part(null);
};

/* The floor at the back, its fins, and what comes out over it: between the
 * tyres, not across them. */
function diffuser(S, B) {
  const x = B.tail;
  const w = B.open.z - 0.045;
  /* the ramp up under the tail, dark, its lip, and the fins inside it */
  S.quad('dark', [x + 0.55, 0.09, -w], [x + 0.55, 0.09, w], [x + 0.01, 0.25, w], [x + 0.01, 0.25, -w]);
  S.box({ x: 'carbon', y: 'carbon', z: 'ink' }, [x - 0.055, 0.232, -w], [x + 0.04, 0.256, w]);
  for (let i = -3; i <= 3; i += 1) {
    const z = i * (w / 3);
    const out = Math.abs(i) === 3 ? 0.05 : 0.02;
    plate(S, [[x + 0.5, 0.085], [x - out, 0.145], [x - out, 0.236], [x + 0.1, 0.236]], z, 0.006, Math.abs(i) === 3 ? 'accent' : 'carbon');
  }
  /* the loop it is towed by, out at one side where a crane's hook finds it */
  S.box('red', [x - 0.115, 0.36, 0.4], [x + 0.03, 0.385, 0.425]);
  S.box('red', [x - 0.115, 0.36, 0.475], [x + 0.03, 0.385, 0.5]);
  S.box('red', [x - 0.135, 0.36, 0.4], [x - 0.11, 0.385, 0.5]);
}

/* Two little wings a side at the front, and the turned up edge of the arch
 * over them. */
function planes(S, B, f) {
  for (const s of [1, -1]) {
    for (const [y, l, up] of [[0.27, 0.36, 0.07], [0.42, 0.27, 0.06]]) {
      const x = B.nose - 0.12;
      const z = f.half(x) - 0.04;
      const zb = f.half(x - l) - 0.03;
      const a = [x, y, s * z];
      const b = [x - 0.05, y + 0.005, s * (z + 0.1)];
      const c = [x - l, y + up, s * (zb + 0.115)];
      const d = [x - l, y + up, s * zb];
      const h = (q) => [q[0], q[1] + 0.012, q[2]];
      if (s > 0) {
        S.quad('carbon', h(a), h(d), h(c), h(b));
        S.quad('ink', a, b, c, d);
        S.quad('accent', b, h(b), h(c), c);
      } else {
        S.quad('carbon', h(b), h(c), h(d), h(a));
        S.quad('ink', d, c, b, a);
        S.quad('accent', c, h(c), h(b), b);
      }
    }
  }
}

/* The floor's edge between the wheels, a plate stood on it at the back. */
function sills(S, B, f) {
  const x0 = B.axleR + B.archR + 0.02;
  const x1 = B.axleF - B.archR - 0.02;
  for (const s of [1, -1]) {
    const y = f.sill(0) - 0.02;
    const z = f.half(0);
    S.box({ x: 'ink', y: 'carbon', z: 'accent' }, [x0, y - 0.03, s > 0 ? z - 0.14 : -z - 0.085], [x1, y, s > 0 ? z + 0.085 : -z + 0.14]);
    plate(S, [[x0, y], [x0 + 0.26, y], [x0 + 0.1, y + 0.12], [x0, y + 0.14]], s * (z + 0.075), 0.007, 'trim');
  }
}

/* A mirror out on a stalk. */
function mirrors(S, x, y, z) {
  for (const s of [1, -1]) {
    S.part(s > 0 ? 'mirrorR' : 'mirrorL');
    S.tube('ink', [x, y - 0.03, s * z], [x + 0.03, y + 0.04, s * (z + 0.14)], 0.013, 6);
    const G = [[-0.05, 1], [0.01, 1], [0.05, 0.72], [0.075, 0.3]].map(([dx, k]) => {
      const row = [];
      for (let i = 0; i <= 10; i += 1) {
        const t = (i / 10) * Math.PI * 2;
        const c = Math.cos(t);
        const n = Math.sin(t);
        const m = 1 / Math.max(Math.abs(c), Math.abs(n)) ** 0.6;
        row.push([x + 0.03 + dx, y + 0.075 + n * 0.048 * k * m, s * (z + 0.19) + c * 0.08 * k * m]);
      }
      return row;
    });
    S.sheet('body', G, true);
    S.quad('glass', [x - 0.022, y + 0.032, s * (z + 0.19) - 0.074], [x - 0.022, y + 0.032, s * (z + 0.19) + 0.074], [x - 0.022, y + 0.122, s * (z + 0.19) + 0.074], [x - 0.022, y + 0.122, s * (z + 0.19) - 0.074]);
  }
  S.part(null);
}

function pipes(S, x, y, zs, r = 0.045) {
  for (const z of zs) {
    S.tube('steel', [x - 0.05, y, z], [x + 0.2, y, z], r, 12);
    S.tube('ink', [x - 0.053, y, z], [x - 0.046, y, z], r * 0.8, 12);
  }
}

function eyes(S, B) {
  S.box('red', [B.nose + 0.02, 0.21, -0.42], [B.nose + 0.13, 0.235, -0.36]);
}

/* The profile's curves are drawn with the axles at 1.33 and -1.33: moved to
 * where this one's are, what is between them stretched to fit. */
function profile(id, S) {
  const c = GT3_CARS[id];
  const F = c.wheelbase * (1 - c.frontShare);
  const R = -c.wheelbase * c.frontShare;
  const mid = (F + R) / 2;
  const k = c.wheelbase / 2.66;
  const to = (x) => (x > 1.33 ? F + (x - 1.33) * S.over : (x < -1.33 ? R + (x + 1.33) * S.over : mid + x * k));
  const move = (A) => A.map(([x, y]) => [to(x), y]);
  const at = (A, x) => {
    let i = 0;
    while (i < A.length - 2 && x > A[i + 1][0]) {
      i += 1;
    }
    const t = Math.min(1, Math.max(0, (x - A[i][0]) / (A[i + 1][0] - A[i][0])));
    return A[i][1] + (A[i + 1][1] - A[i][1]) * t;
  };
  const crown = S.deck.map(([x, y]) => [x, y - at(S.wing, x)]);
  return {
    id,
    nose: to(S.nose),
    tail: to(S.tail),
    axleF: F,
    axleR: R,
    wheelY: c.tyreR,
    archR: 0.392,
    floor: 0.09,
    half: move(S.half),
    belt: move(S.wing),
    crown: move(crown),
    sill: move([[S.tail, 0.24], [-1.8, 0.16], [-0.9, 0.12], [0.9, 0.11], [1.7, 0.115], [S.nose, 0.12]]),
    cabin: move(S.base),
    roof: move(S.roof),
    to,
    roofFront: to(S.roofFront),
    roofBack: to(S.roofBack),
    roofCrown: 0.03,
    tumble: S.tumble,
    bow: S.bow,
    bowR: S.bowR ?? 0.06,
    crease: S.crease ?? 0.66,
    swell: S.swell ?? 0.035,
    tuck: S.tuck ?? 0.075,
    lean: 0.035,
    chin: 0.06,
    flare: 0.05,
    flareW: 0.075,
    /* no bumper behind the back tyres: they are what a race car sits on */
    open: { y: OPEN, z: 0.57 },
    track: [c.trackF / 2 - 0.02, c.trackR / 2 - 0.015],
    wheel: { r: c.tyreR, width: 0.31, rim: 0.262, dish: 0.06, seg: 30, nut: 'red', tread: 'tread', blur: true, ...S.wheel },
    liveries: LIVERIES[id],
    art: S.art,
    extras: S.extras,
    far: farWing(...S.high),
    /* where a flame comes out: [x, y, z] of each pipe (./flecks.js) */
    pipes: S.pipes(to),
  };
}

/* ------------------------------------------------------------------ *
 * THE FOUR
 * ------------------------------------------------------------------ */
const BODIES = {};

/* Low, all wedge, the cabin run forward and a tail with an engine in it. */
BODIES.shiden = profile('shiden', {
  pipes: (to) => [[to(-2.2) - 0.07, 0.33, -0.09], [to(-2.2) - 0.07, 0.33, 0.09]],
  high: [1.17],
  nose: 2.26, tail: -2.2, over: 1,
  deck: [[-2.2, 0.84], [-1.6, 0.9], [-0.8, 0.94], [0.2, 0.9], [0.95, 0.76], [1.33, 0.67], [1.8, 0.57], [2.1, 0.47], [2.26, 0.39]],
  wing: [[-2.2, 0.88], [-1.75, 0.94], [-1.33, 0.95], [-0.8, 0.88], [-0.2, 0.78], [0.5, 0.71], [1.0, 0.74], [1.33, 0.76], [1.75, 0.67], [2.05, 0.52], [2.26, 0.41]],
  half: [[-2.2, 0.88], [-1.95, 0.94], [-1.33, 0.965], [-0.8, 0.94], [-0.1, 0.88], [0.7, 0.9], [1.33, 0.955], [1.8, 0.945], [2.08, 0.87], [2.26, 0.7]],
  base: [[-2.0, 0.34], [-1.3, 0.5], [-0.6, 0.7], [0.1, 0.76], [0.6, 0.72], [0.98, 0.6]],
  roof: [[-2.0, 0.88], [-1.5, 0.99], [-0.9, 1.11], [-0.35, 1.165], [0.02, 1.15], [0.45, 1.02], [0.98, 0.76]],
  roofFront: 0.12, roofBack: -0.95, tumble: 0.46, bow: 0.16, crease: 0.6,
  wheel: { spokes: 10, spokeW: 0.022, face: 'gold' },
  art: {
    side(P, B, L, f, dir, o) {
      sideOf(P, B, L, f, dir, o, {
        a: B.to(0.74), b: B.to(-0.42), head: [B.to(-0.14), 0.98], door: [B.to(0.62), B.to(-0.52)],
      });
      /* the engine breathes here */
      sideVent(P, [[B.to(-0.56), 0.5], [B.to(-0.86), 0.56], [B.to(-0.92), 0.82], [B.to(-0.6), 0.74]], 2);
      sideVent(P, [[B.to(0.84), 0.3], [B.to(0.68), 0.3], [B.to(0.6), 0.52], [B.to(0.8), 0.56]], 2);
      const lamp = [[B.nose + 0.1, 0.39], [B.nose - 0.36, 0.545], [B.nose - 0.46, 0.605], [B.nose - 0.3, 0.6], [B.nose + 0.1, 0.45]];
      poly(P, lamp, '#fff1c8', 'lamp');
      poly(P, [[B.tail - 0.1, 0.7], [B.tail + 0.2, 0.73], [B.tail + 0.14, 0.79], [B.tail - 0.1, 0.78]], '#c9282a', 'tail');
    },
    top(P, B, L, f) {
      topOf(P, B, L, { s0: B.to(0.9), s1: B.to(0.16), z0: 0.6, z1: 0.54 });
      both((s) => {
        /* two big outlets in the nose, the lamps, the louvres over the arch */
        const vent = [[B.to(1.74), s * 0.12], [B.to(1.7), s * 0.46], [B.to(1.32), s * 0.4], [B.to(1.36), s * 0.12]];
        poly(P, vent, HOLE, 'matte');
        P.line([[B.to(1.53), s * 0.14], [B.to(1.5), s * 0.42]], 0.022, '#6a6577', 'paint');
        poly(P, [[B.nose + 0.05, s * 0.5], [B.nose - 0.38, s * 0.64], [B.nose - 0.5, s * 0.82], [B.nose - 0.16, s * 0.84], [B.nose + 0.05, s * 0.74]], '#fff1c8', 'lamp');
        P.line([[B.nose - 0.02, s * 0.58], [B.nose - 0.36, s * 0.73]], 0.03, '#ffffff', 'lamp');
        for (let i = 0; i < 4; i += 1) {
          P.line([[B.axleF + 0.12 - i * 0.075, s * 0.72], [B.axleF + 0.09 - i * 0.075, s * 0.9]], 0.03, INK);
        }
        gap(P, [[B.nose - 0.1, s * 0.48], [B.to(1.1), s * 0.62]]);
        /* over the engine: the haunch's intake and the deck's slots */
        poly(P, [[B.to(-0.5), s * 0.66], [B.to(-0.98), s * 0.62], [B.to(-0.98), s * 0.78], [B.to(-0.6), s * 0.8]], HOLE, 'matte');
      });
      for (let i = 0; i < 6; i += 1) {
        const x = B.to(-1.02 - i * 0.13);
        const w = 0.42 - i * 0.035;
        P.line([[x, -w], [x - 0.03, 0], [x, w]], 0.045, INK);
        P.line([[x + 0.034, -w], [x + 0.004, 0], [x + 0.034, w]], 0.012, '#8f8c9b', 'paint');
      }
      pins(P, [[B.to(1.95), 0.3], [B.to(1.95), -0.3], [B.to(-1.86), 0.5], [B.to(-1.86), -0.5]]);
    },
    front(P, B, L) {
      mouthOf(P, [[-0.34, 0.15], [0.34, 0.15], [0.42, 0.24], [0.3, 0.32], [-0.3, 0.32], [-0.42, 0.24]], 0.14, 0.33);
      both((s) => {
        mouthOf(P, [[s * 0.5, 0.15], [s * 0.86, 0.17], [s * 0.82, 0.34], [s * 0.58, 0.36], [s * 0.46, 0.25]], 0.14, 0.37);
        P.line([[s * 0.52, 0.2], [s * 0.84, 0.23]], 0.02, L.accent ? hex(L.accent) : CREAM, 'paint');
      });
      P.text('S', 0, 0.36, 0.04, CREAM);
    },
    rear(P, B, L, f, o) {
      tailArt(P, B, L, f, o);
      /* the engine behind a grille the width of the deck, and a bolt of
       * light either side of it */
      mouthOf(P, [[-0.4, 0.63], [0.4, 0.63], [0.46, 0.79], [-0.46, 0.79]], 0.62, 0.8);
      P.line([[-0.42, 0.71], [0.42, 0.71]], 0.02, '#8f8a9e', 'paint');
      both((s) => {
        lampOf(P, [[s * 0.5, 0.64], [s * 0.66, 0.61], [s * 0.93, 0.62], [s * 0.93, 0.8], [s * 0.78, 0.8], [s * 0.54, 0.72]],
          [[s * 0.55, 0.68], [s * 0.7, 0.695], [s * 0.85, 0.765]]);
        P.line([[s * 0.7, 0.69], [s * 0.85, 0.65]], 0.03, '#ff4a3c', 'tail');
        louvres(P, s * 0.44 + 0.06, 0.41, 2, 0.06, 0.03, 0.05);
      });
      backPlate(P, 'SHIDEN', 0.475);
      P.disc(-0.09, 0.345, 0.075, INK, 'matte');
      P.disc(0.09, 0.345, 0.075, INK, 'matte');
    },
  },
  extras(S, { f }) {
    const B = BODIES.shiden;
    splitter(S, B, f, 0.09);
    planes(S, B, f);
    sills(S, B, f);
    mirrors(S, B.to(0.62), 0.77, 0.79);
    diffuser(S, B, f);
    rearWing(S, B, f, 1.17);
    pipes(S, B.tail - 0.02, 0.33, [-0.09, 0.09], 0.05);
    eyes(S, B);
    /* the scoop on the roof that feeds it */
    const x = B.to(-0.5);
    S.box({ x: 'ink', y: 'body', z: 'trim' }, [-0.5, -0.05, -1], [0.5, 0.1, 1], (q) => [x + q[0] * 0.62, 1.155 + (q[1] > 0 ? 0.075 - (q[0] < 0 ? 0.1 : 0) : -0.05) - (q[0] < 0 ? 0.03 : 0), q[2] * (q[1] > 0 ? 0.1 : 0.15)]);
  },
});

/* A long bonnet, a mouth, and the driver over the back wheels. */
BODIES.tengu = profile('tengu', {
  pipes: (to) => [[to(0.34), 0.17, -0.98], [to(0.34), 0.17, 0.98]],
  high: [1.22],
  nose: 2.28, tail: -2.24, over: 1,
  deck: [[-2.24, 0.94], [-1.7, 0.97], [-1.0, 0.95], [0, 0.92], [0.5, 0.89], [1.0, 0.86], [1.5, 0.79], [1.95, 0.69], [2.18, 0.6], [2.28, 0.52]],
  wing: [[-2.24, 0.92], [-1.7, 0.96], [-1.33, 0.97], [-0.8, 0.9], [-0.2, 0.83], [0.5, 0.82], [1.0, 0.84], [1.33, 0.85], [1.75, 0.79], [2.1, 0.67], [2.28, 0.53]],
  half: [[-2.24, 0.9], [-1.95, 0.95], [-1.33, 0.965], [-0.8, 0.93], [-0.1, 0.88], [0.7, 0.9], [1.33, 0.955], [1.8, 0.945], [2.1, 0.88], [2.28, 0.72]],
  base: [[-2.05, 0.5], [-1.5, 0.62], [-0.8, 0.72], [-0.2, 0.75], [0.47, 0.66]],
  roof: [[-2.05, 0.96], [-1.7, 1.02], [-1.25, 1.12], [-0.75, 1.205], [-0.4, 1.21], [-0.1, 1.145], [0.47, 0.88]],
  roofFront: -0.22, roofBack: -1.0, tumble: 0.44, bow: 0.15, crease: 0.64,
  wheel: { spokes: 5, spokeW: 0.05, face: 'gold' },
  art: {
    side(P, B, L, f, dir, o) {
      sideOf(P, B, L, f, dir, o, {
        a: B.to(0.26), b: B.to(-0.86), c: B.to(-1.5), head: [B.to(-0.6), 1.03], door: [B.to(0.4), B.to(-0.86)],
      });
      sideVent(P, [[B.to(0.84), 0.42], [B.to(0.58), 0.4], [B.to(0.5), 0.66], [B.to(0.78), 0.72]], 3);
      /* the pipes come out under the door */
      both((s) => {
        P.disc(B.to(0.34 + s * 0.09), 0.17, 0.05, INK, 'matte');
        P.disc(B.to(0.34 + s * 0.09), 0.17, 0.036, '#8f8c9b');
      });
      poly(P, [[B.nose + 0.1, 0.55], [B.nose - 0.24, 0.6], [B.nose - 0.4, 0.71], [B.nose - 0.16, 0.7], [B.nose + 0.1, 0.62]], '#fff1c8', 'lamp');
      poly(P, [[B.tail - 0.1, 0.74], [B.tail + 0.2, 0.76], [B.tail + 0.26, 0.85], [B.tail - 0.1, 0.85]], '#c9282a', 'tail');
    },
    top(P, B, L, f, o) {
      topOf(P, B, L, { s0: B.to(0.42), s1: B.to(-0.2), z0: 0.62, z1: 0.54, b0: B.to(-1.86), b1: B.to(-1.12), y0: 0.42, y1: 0.46 });
      both((s) => {
        gap(P, [[B.nose - 0.12, s * 0.5], [B.to(1.5), s * 0.66], [B.to(0.56), s * 0.68]]);
        P.line([[B.nose - 0.14, s * 0.26], [B.to(0.6), s * 0.46]], 0.022, o.light, null);
        P.line([[B.nose - 0.14, s * 0.285], [B.to(0.6), s * 0.485]], 0.02, INK, null);
        poly(P, [[B.to(1.16), s * 0.12], [B.to(1.12), s * 0.4], [B.to(0.78), s * 0.42], [B.to(0.82), s * 0.12]], HOLE, 'matte');
        for (let i = 1; i < 4; i += 1) {
          P.line([[B.to(1.16 - i * 0.085), s * 0.14], [B.to(1.12 - i * 0.085), s * 0.4]], 0.018, '#6a6577', 'paint');
        }
        poly(P, [[B.nose + 0.02, s * 0.56], [B.nose - 0.3, s * 0.66], [B.nose - 0.38, s * 0.86], [B.nose - 0.06, s * 0.82]], '#fff1c8', 'lamp');
        for (let i = 0; i < 5; i += 1) {
          P.line([[B.axleF + 0.16 - i * 0.075, s * 0.74], [B.axleF + 0.13 - i * 0.075, s * 0.9]], 0.03, INK);
        }
        gap(P, [[B.to(-1.9), s * 0.56], [B.tail + 0.05, s * 0.6]]);
      });
      gap(P, [[B.to(-1.92), -0.56], [B.to(-1.92), 0.56]]);
      pins(P, [[B.to(1.9), 0.36], [B.to(1.9), -0.36], [B.to(0.66), 0.56], [B.to(0.66), -0.56]]);
    },
    front(P, B, L) {
      /* one wide mouth, teeth across it */
      const m = [[-0.56, 0.16], [0.56, 0.16], [0.66, 0.3], [0.54, 0.5], [-0.54, 0.5], [-0.66, 0.3]];
      P.fill(m, HOLE, 'matte');
      for (let i = 0; i < 3; i += 1) {
        const y = 0.25 + i * 0.085;
        P.line([[-0.56, y], [0.56, y]], 0.022, '#8f8c9b', 'paint');
      }
      P.line(m, 0.03, INK, 'matte', true);
      P.disc(0, 0.335, 0.085, INK, 'matte');
      P.disc(0, 0.335, 0.07, hex(L.accent));
      P.fill([[0, 0.29], [0.045, 0.36], [0, 0.345], [-0.045, 0.36]], INK, 'matte');
      both((s) => {
        poly(P, [[s * 0.58, 0.55], [s * 0.62, 0.62], [s * 0.94, 0.7], [s * 0.94, 0.58], [s * 0.74, 0.53]], '#fff1c8', 'lamp');
        P.line([[s * 0.62, 0.575], [s * 0.78, 0.565], [s * 0.94, 0.61]], 0.02, '#ffffff', 'lamp');
        mouthOf(P, [[s * 0.72, 0.15], [s * 0.92, 0.18], [s * 0.88, 0.42], [s * 0.76, 0.4]], 0.14, 0.43);
        P.disc(s * 0.82, 0.47, 0.03, '#ffe9a8', 'lamp');
        P.ring(s * 0.82, 0.47, 0.032, 0.012);
      });
    },
    rear(P, B, L, f, o) {
      tailArt(P, B, L, f, o);
      /* three bars a side, as a mask's teeth */
      P.fill([[-0.92, 0.67], [0.92, 0.67], [0.92, 0.85], [-0.92, 0.85]], '#1a1420', 'matte');
      P.line([[-0.92, 0.67], [0.92, 0.67], [0.92, 0.85], [-0.92, 0.85]], 0.018, INK, 'matte', true);
      both((s) => {
        for (let i = 0; i < 3; i += 1) {
          const x = 0.4 + i * 0.165;
          P.fill([[s * x, 0.695], [s * (x + 0.125), 0.695], [s * (x + 0.165), 0.825], [s * (x + 0.04), 0.825]], '#9c1c20', 'tail');
          P.fill([[s * (x + 0.018), 0.712], [s * (x + 0.112), 0.712], [s * (x + 0.143), 0.808], [s * (x + 0.05), 0.808]], '#ff4a3c', 'tail');
          P.line([[s * (x + 0.045), 0.73], [s * (x + 0.075), 0.795]], 0.012, '#ffd2b8', 'tail');
        }
      });
      P.text('TENGU', 0, 0.76, 0.115, CREAM, { skew: -0.12 });
      both((s) => louvres(P, s * 0.43 + 0.1, 0.42, 3, 0.07, 0.035, 0.07));
      backPlate(P, String(L.num), 0.485, 0.17, 0.1);
      rainLight(P);
    },
  },
  extras(S, { f }) {
    const B = BODIES.tengu;
    splitter(S, B, f, 0.1);
    planes(S, B, f);
    sills(S, B, f);
    mirrors(S, B.to(0.2), 0.86, 0.79);
    diffuser(S, B, f);
    rearWing(S, B, f, 1.22);
    eyes(S, B);
  },
});

/* Round at both ends, the round lamps stood up in the wings, and wide hips
 * with the engine between them. */
BODIES.raiko = profile('raiko', {
  pipes: (to) => [[to(-2.32) - 0.06, 0.335, -0.075], [to(-2.32) - 0.06, 0.335, 0.075]],
  high: [1.24, 0.1],
  nose: 2.18, tail: -2.32, over: 1,
  deck: [[-2.32, 0.7], [-1.95, 0.85], [-1.4, 0.95], [-0.6, 0.94], [0.3, 0.88], [0.8, 0.8], [1.2, 0.7], [1.6, 0.63], [1.92, 0.55], [2.1, 0.47], [2.18, 0.42]],
  wing: [[-2.32, 0.74], [-1.95, 0.89], [-1.5, 0.97], [-1.2, 0.965], [-0.7, 0.86], [-0.1, 0.76], [0.6, 0.76], [1.0, 0.82], [1.4, 0.835], [1.75, 0.775], [1.98, 0.65], [2.18, 0.45]],
  half: [[-2.32, 0.82], [-2.0, 0.93], [-1.4, 0.975], [-0.85, 0.94], [-0.2, 0.86], [0.6, 0.88], [1.33, 0.945], [1.75, 0.925], [1.98, 0.85], [2.18, 0.66]],
  base: [[-2.1, 0.42], [-1.4, 0.58], [-0.7, 0.7], [0, 0.74], [0.5, 0.7], [0.84, 0.6]],
  roof: [[-2.1, 0.82], [-1.6, 0.99], [-1.05, 1.145], [-0.5, 1.235], [-0.15, 1.24], [0.15, 1.18], [0.5, 1.0], [0.84, 0.8]],
  roofFront: 0.02, roofBack: -0.7, tumble: 0.42, bow: 0.2, bowR: 0.12, crease: 0.62, swell: 0.045,
  wheel: { spokes: 5, spokeW: 0.036, face: 'gold', nut: 'accent' },
  art: {
    side(P, B, L, f, dir, o) {
      sideOf(P, B, L, f, dir, o, {
        a: B.to(0.56), b: B.to(-0.56), c: B.to(-1.24), head: [B.to(-0.28), 1.04], door: [B.to(0.5), B.to(-0.6)],
      });
      sideVent(P, [[B.to(-0.78), 0.62], [B.to(-0.98), 0.66], [B.to(-1.0), 0.86], [B.to(-0.8), 0.82]], 1);
      sideVent(P, [[B.to(0.86), 0.36], [B.to(0.72), 0.36], [B.to(0.64), 0.62], [B.to(0.8), 0.66]], 2);
      roundLamp(P, B.axleF + 0.6, 0.63, 0.07, '#fff4d2', 'lamp');
      poly(P, [[B.tail - 0.1, 0.66], [B.tail + 0.2, 0.7], [B.tail + 0.16, 0.76], [B.tail - 0.1, 0.735]], '#c9282a', 'tail');
    },
    top(P, B, L, f, o) {
      topOf(P, B, L, { s0: B.to(0.76), s1: B.to(0.06), z0: 0.62, z1: 0.53, b0: B.to(-1.5), b1: B.to(-0.84), y0: 0.44, y1: 0.46 });
      both((s) => {
        gap(P, [[B.nose - 0.06, s * 0.4], [B.to(1.6), s * 0.56], [B.to(0.9), s * 0.62]]);
        /* the lamp in its own bulge */
        roundLamp(P, B.axleF + 0.56, s * 0.7, 0.115, '#fff4d2', 'lamp');
        P.ring(B.axleF + 0.56, s * 0.7, 0.055, 0.014, '#e2dccb', 'lamp');
        for (let i = 0; i < 5; i += 1) {
          P.line([[B.axleF + 0.2 - i * 0.075, s * 0.72], [B.axleF + 0.18 - i * 0.075, s * 0.88]], 0.03, INK);
        }
        poly(P, [[B.to(-1.0), s * 0.62], [B.to(-1.42), s * 0.6], [B.to(-1.4), s * 0.7], [B.to(-1.05), s * 0.74]], HOLE, 'matte');
      });
      poly(P, [[B.to(1.72), -0.34], [B.to(1.72), 0.34], [B.to(1.52), 0.28], [B.to(1.52), -0.28]], HOLE, 'matte');
      P.line([[B.to(1.62), -0.29], [B.to(1.62), 0.29]], 0.02, '#6a6577', 'paint');
      for (let i = 0; i < 5; i += 1) {
        const x = B.to(-1.62 - i * 0.075);
        P.line([[x, -0.34], [x, 0.34]], 0.032, INK);
      }
      pins(P, [[B.to(1.86), 0.28], [B.to(1.86), -0.28]]);
    },
    front(P, B, L) {
      mouthOf(P, [[-0.36, 0.15], [0.36, 0.15], [0.4, 0.33], [-0.4, 0.33]], 0.14, 0.34);
      both((s) => {
        mouthOf(P, [[s * 0.48, 0.15], [s * 0.84, 0.18], [s * 0.82, 0.36], [s * 0.5, 0.35]], 0.14, 0.37);
        P.rect(s * 0.52, 0.385, s * 0.74, 0.41, '#ffffff', 'lamp');
        roundLamp(P, s * 0.72, 0.6, 0.11, '#fff4d2', 'lamp');
        P.disc(s * 0.72 - 0.03, 0.575, 0.03, '#ffffff', 'lamp');
      });
      P.text('RAIKO', 0, 0.38, 0.05, INK, { skew: 0 });
    },
    rear(P, B, L, f, o) {
      tailArt(P, B, L, f, o);
      /* one bar of light from hip to hip */
      const bar = [[-0.95, 0.63], [0.95, 0.63], [0.95, 0.715], [-0.95, 0.715]];
      P.fill(bar, '#1a1420', 'matte');
      P.line(bar, 0.016, INK, 'matte', true);
      P.rect(-0.88, 0.648, 0.88, 0.697, '#9c1c20', 'tail');
      P.rect(-0.86, 0.658, 0.86, 0.687, '#ff4a3c', 'tail');
      both((s) => {
        P.rect(s * 0.58, 0.648, s * 0.86, 0.697, '#ff5a48', 'tail');
        P.line([[s * 0.6, 0.673], [s * 0.84, 0.673]], 0.011, '#ffd2b8', 'tail');
        louvres(P, s * 0.42 + 0.1, 0.42, 3, 0.07, 0.035, 0.07);
      });
      backPlate(P, 'RAIKO', 0.49);
      P.disc(-0.075, 0.345, 0.075, INK, 'matte');
      P.disc(0.075, 0.345, 0.075, INK, 'matte');
    },
  },
  extras(S, { f }) {
    const B = BODIES.raiko;
    splitter(S, B, f, 0.1);
    planes(S, B, f);
    sills(S, B, f);
    mirrors(S, B.to(0.42), 0.8, 0.77);
    diffuser(S, B, f);
    rearWing(S, B, f, 1.24, { x: B.tail + 0.1, foot: B.tail + 0.56 });
    pipes(S, B.tail - 0.01, 0.335, [-0.075, 0.075], 0.052);
    eyes(S, B);
  },
});

/* A square shouldered thing with a jaw. */
BODIES.okami = profile('okami', {
  pipes: (to) => [[to(-2.24) - 0.07, 0.36, -0.28], [to(-2.24) - 0.07, 0.36, 0.28]],
  high: [1.27],
  nose: 2.18, tail: -2.24, over: 1,
  deck: [[-2.24, 0.97], [-1.8, 1.0], [-1.0, 0.98], [0, 0.95], [0.7, 0.91], [1.3, 0.87], [1.85, 0.8], [2.08, 0.73], [2.18, 0.63]],
  wing: [[-2.24, 0.96], [-1.8, 1.0], [-1.33, 1.01], [-0.8, 0.94], [-0.2, 0.87], [0.6, 0.87], [1.0, 0.88], [1.33, 0.89], [1.8, 0.84], [2.06, 0.76], [2.18, 0.65]],
  half: [[-2.24, 0.9], [-1.95, 0.955], [-1.33, 0.97], [-0.8, 0.94], [-0.1, 0.89], [0.7, 0.91], [1.33, 0.96], [1.8, 0.95], [2.06, 0.9], [2.18, 0.8]],
  base: [[-1.85, 0.6], [-1.2, 0.69], [-0.5, 0.74], [0.1, 0.75], [0.67, 0.68]],
  roof: [[-1.85, 1.01], [-1.5, 1.08], [-1.05, 1.2], [-0.55, 1.27], [-0.1, 1.26], [0.2, 1.17], [0.67, 0.91]],
  roofFront: 0.02, roofBack: -0.85, tumble: 0.42, bow: 0.1, crease: 0.68, tuck: 0.065,
  wheel: { spokes: 7, spokeW: 0.032, face: 'gold' },
  art: {
    side(P, B, L, f, dir, o) {
      sideOf(P, B, L, f, dir, o, {
        a: B.to(0.46), b: B.to(-0.62), c: B.to(-1.24), head: [B.to(-0.36), 1.08], door: [B.to(0.5), B.to(-0.68)],
      });
      sideVent(P, [[B.to(0.86), 0.46], [B.to(0.62), 0.46], [B.to(0.62), 0.72], [B.to(0.8), 0.76]], 4);
      P.line([[B.to(0.6), 0.68], [B.to(-0.95), 0.66]], 0.016, INK, null);
      poly(P, [[B.nose + 0.1, 0.62], [B.nose - 0.2, 0.655], [B.nose - 0.3, 0.72], [B.nose + 0.1, 0.7]], '#fff1c8', 'lamp');
      poly(P, [[B.tail - 0.1, 0.72], [B.tail + 0.16, 0.74], [B.tail + 0.16, 0.86], [B.tail - 0.1, 0.87]], '#c9282a', 'tail');
    },
    top(P, B, L, f, o) {
      topOf(P, B, L, { s0: B.to(0.6), s1: B.to(0.06), z0: 0.66, z1: 0.57, b0: B.to(-1.62), b1: B.to(-0.98), y0: 0.52, y1: 0.53 });
      both((s) => {
        gap(P, [[B.nose - 0.05, s * 0.62], [B.to(0.74), s * 0.72]]);
        P.line([[B.nose - 0.06, s * 0.2], [B.to(0.76), s * 0.5]], 0.024, o.light, null);
        P.line([[B.nose - 0.06, s * 0.228], [B.to(0.76), s * 0.528]], 0.022, INK, null);
        poly(P, [[B.to(1.32), s * 0.3], [B.to(1.26), s * 0.54], [B.to(0.98), s * 0.56], [B.to(1.04), s * 0.36]], HOLE, 'matte');
        P.line([[B.to(1.18), s * 0.34], [B.to(1.13), s * 0.54]], 0.018, '#6a6577', 'paint');
        poly(P, [[B.nose + 0.02, s * 0.56], [B.nose - 0.14, s * 0.6], [B.nose - 0.2, s * 0.9], [B.nose - 0.02, s * 0.86]], '#fff1c8', 'lamp');
        for (let i = 0; i < 5; i += 1) {
          P.line([[B.axleF + 0.16 - i * 0.075, s * 0.76], [B.axleF + 0.16 - i * 0.075, s * 0.9]], 0.032, INK);
        }
        gap(P, [[B.to(-1.7), s * 0.62], [B.tail + 0.05, s * 0.66]]);
      });
      gap(P, [[B.to(-1.7), -0.62], [B.to(-1.7), 0.62]]);
      pins(P, [[B.to(1.95), 0.44], [B.to(1.95), -0.44], [B.to(0.8), 0.6], [B.to(0.8), -0.6]]);
    },
    front(P, B, L) {
      /* a shield of a mouth, a tooth either side */
      const m = [[-0.3, 0.15], [0.3, 0.15], [0.48, 0.32], [0.4, 0.6], [-0.4, 0.6], [-0.48, 0.32]];
      mouthOf(P, m, 0.14, 0.62);
      P.line([[-0.42, 0.42], [0, 0.36], [0.42, 0.42]], 0.045, hex(L.body), 'paint');
      P.line([[-0.42, 0.448], [0, 0.388], [0.42, 0.448]], 0.012, INK);
      P.line(m, 0.03, INK, 'matte', true);
      both((s) => {
        poly(P, [[s * 0.5, 0.6], [s * 0.52, 0.665], [s * 0.94, 0.73], [s * 0.94, 0.63], [s * 0.7, 0.6]], '#fff1c8', 'lamp');
        P.disc(s * 0.62, 0.635, 0.028, '#ffffff', 'lamp');
        P.disc(s * 0.74, 0.65, 0.028, '#ffffff', 'lamp');
        mouthOf(P, [[s * 0.58, 0.16], [s * 0.92, 0.19], [s * 0.92, 0.44], [s * 0.66, 0.36]], 0.14, 0.45);
        P.fill([[s * 0.56, 0.2], [s * 0.64, 0.4], [s * 0.5, 0.36]], hex(L.accent), 'paint');
      });
    },
    rear(P, B, L, f, o) {
      tailArt(P, B, L, f, o);
      both((s) => {
        /* a claw round each corner */
        lampOf(P, [[s * 0.44, 0.69], [s * 0.42, 0.87], [s * 0.94, 0.89], [s * 0.94, 0.66], [s * 0.72, 0.65]],
          [[s * 0.5, 0.83], [s * 0.87, 0.845], [s * 0.86, 0.71], [s * 0.72, 0.7]], 0.036);
        P.line([[s * 0.52, 0.755], [s * 0.75, 0.77]], 0.026, '#ff4a3c', 'tail');
        louvres(P, s * 0.47 + 0.06, 0.45, 2, 0.06, 0.03, 0.06);
        P.disc(s * 0.28, 0.36, 0.085, INK, 'matte');
      });
      /* what the engine breathes out through, and the name over it */
      mouthOf(P, [[-0.31, 0.64], [0.31, 0.64], [0.36, 0.735], [-0.36, 0.735]], 0.63, 0.75);
      P.line([[-0.33, 0.688], [0.33, 0.688]], 0.014, '#8f8a9e', 'paint');
      P.text('OKAMI', 0, 0.815, 0.095, CREAM, { ink: 0.014 });
      backPlate(P, String(L.num), 0.5, 0.17, 0.1);
      rainLight(P, 0.375);
    },
  },
  extras(S, { f }) {
    const B = BODIES.okami;
    splitter(S, B, f, 0.09);
    planes(S, B, f);
    sills(S, B, f);
    mirrors(S, B.to(0.34), 0.92, 0.8);
    diffuser(S, B, f);
    rearWing(S, B, f, 1.27);
    pipes(S, B.tail - 0.02, 0.36, [-0.28, 0.28], 0.055);
    eyes(S, B);
  },
});

export const GT3_BODIES = BODIES;

/* The body and the livery of a make, for ./drawncar.js. */
export function gt3Body(id, livery = 0) {
  const B = BODIES[id] || BODIES.shiden;
  const n = B.liveries.length;
  return { body: B, livery: B.liveries[((Math.round(livery) % n) + n) % n] };
}

/* A grid's twelve, no two alike, in the order they are handed out. */
export const GT3_ENTRIES = [];
for (let v = 0; v < 3; v += 1) {
  for (const id of ['tengu', 'shiden', 'raiko', 'okami']) {
    GT3_ENTRIES.push({ car: id, livery: v });
  }
}
