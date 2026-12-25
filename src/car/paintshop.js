/*
 * A PLAYER'S OWN PAINT. Every race car comes in three, each drawn for its own
 * car (./cars-gt3.js), and all of them somebody else's. This is the fourth: two
 * colours, how the second is laid over the first, and the number on the door.
 * What comes out is a livery like those, so whatever is painted from one, the
 * car, its seat, a film of it or a page of manga, is painted from this.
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
import { COLOURS, PATTERNS } from './ownpaint.js';
import { mixed, shade } from './paint.js';
import { flames, slash, tear } from './cars-drift.js';
import { GT3_ENTRIES, OPEN, gt3Body, named, plaque, skirt } from './cars-gt3.js';

const CREAM = '#f6f1e4';
const INK = '#17131f';
const hex = (v) => shade(v, 0);

const both = (fn) => {
  fn(1);
  fn(-1);
};
/* how light a colour is to look at, 0 to 1 */
const light = (v) => (((v >> 16) & 255) * 0.3 + ((v >> 8) & 255) * 0.59 + (v & 255) * 0.11) / 255;
/* what is lettered on it */
const over = (v) => (light(v) > 0.55 ? INK : CREAM);

/* Where a number goes on the bonnet of each: clear of its vents. */
const BONNET = { shiden: [2.0, 0, 0.3, 0.23], tengu: [1.56, 0, 0.42, 0.32], raiko: [1.36, 0, 0.4, 0.3], okami: [1.5, 0, 0.42, 0.32] };
const DOOR = { shiden: [-0.02, 0.6, 0.4, 0.3], tengu: [-0.1, 0.63, 0.42, 0.32], raiko: [0, 0.61, 0.4, 0.3], okami: [-0.2, 0.66, 0.42, 0.32] };

/* How the second colour is laid on: `side` by the flank, `top` from above,
 * `front` and `rear` from each end. `b` is it, `c` a line that shows on both. */
const LAID = {
  Stripes: {
    side(P, b, c) {
      P.fill([[2.5, 0.27], [0.9, 0.31], [-0.6, 0.42], [-2.5, 0.8], [-2.5, 0.62], [-0.6, 0.27], [0.9, 0.17], [2.5, 0.13]], b);
      P.line([[2.5, 0.31], [0.9, 0.35], [-0.6, 0.46], [-2.5, 0.84]], 0.022, c, 'paint');
    },
    top(P, b, c) {
      both((s) => {
        P.rect(-2.5, s > 0 ? 0.07 : -0.33, 2.5, s > 0 ? 0.33 : -0.07, b);
        P.line([[-2.5, s * 0.375], [2.5, s * 0.375]], 0.022, c, 'paint');
      });
    },
    end(P, b, c, y) {
      both((s) => {
        P.rect(s > 0 ? 0.07 : -0.33, y, s > 0 ? 0.33 : -0.07, 1, b);
        P.line([[s * 0.375, y], [s * 0.375, 1]], 0.022, c, 'paint');
      });
    },
  },
  Torn: {
    side(P, b) { tear(P, 1.5, -2.5, 0.46, 0.55, b); P.rect(-2.5, 0, 2.5, 0.22, b); },
    top(P, b) {
      const E = [1.1, 0.72, 0.98, 0.5, 0.84, 0.62, 0.3, 0.74, 0.4, 0.9, 0.55, 0.7, 1.02];
      P.fill([[-2.5, -1.1], ...E.map((x, i) => [x - 1.3, -1.1 + (i * 2.2) / (E.length - 1)]), [-2.5, 1.1]], b);
      P.fill([[2.5, -1.1], ...E.map((x, i) => [2.75 - x * 0.45, -1.1 + (i * 2.2) / (E.length - 1)]), [2.5, 1.1]], b);
    },
    front(P, b) { P.rect(-1.1, 0, 1.1, 0.36, b); },
    rear(P, b) { P.rect(-1.1, OPEN, 1.1, 1, b); },
  },
  Bolt: {
    side(P, b, c) {
      const bolt = [[2.45, 0.42], [1.2, 0.36], [1.5, 0.5], [0.25, 0.4], [0.5, 0.6], [-1.1, 0.5], [-0.72, 0.76], [-2.45, 0.7], [-2.45, 0], [2.45, 0]];
      P.fill(bolt, b);
      P.line(bolt.slice(0, 8), 0.022, c, 'paint');
    },
    top(P, b, c) {
      both((s) => {
        const B = [[2.5, s * 0.16], [1.1, s * 0.5], [1.4, s * 0.56], [0.2, s * 0.62], [0.45, s * 0.7], [-1.2, s * 0.56], [-0.9, s * 0.72], [-2.5, s * 0.5], [-2.5, s * 0.86], [0.3, s * 0.98], [2.5, s * 0.62]];
        P.fill(B, b);
        P.line(B.slice(0, 8), 0.02, c, 'paint');
      });
    },
    front(P, b) { P.rect(-1.1, 0, 1.1, 0.34, b); },
  },
  Flames: {
    side(P, b, c, mid) {
      flames(P, 2.2, 0.2, 2.9, 0.52, b, -1, 4);
      flames(P, 2.2, 0.24, 2.0, 0.42, mid, -1, 4);
      flames(P, 2.2, 0.28, 1.1, 0.32, c, -1, 3);
      P.rect(-2.5, 0, 2.5, 0.23, b);
    },
    top(P, b, c, mid) {
      flames(P, 2.4, -0.98, 2.6, 1.96, b, -1, 6);
      flames(P, 2.4, -0.9, 1.6, 1.8, mid, -1, 6);
      flames(P, 2.4, -0.8, 0.8, 1.6, c, -1, 5);
    },
    front(P, b) { P.rect(-1.1, 0, 1.1, 1, b); },
  },
  Slant: {
    side(P, b) {
      P.fill([[-2.5, 0], [-2.5, 1.5], [-1.35, 1.5], [0.05, 0]], b);
      for (let i = 0; i < 4; i += 1) {
        slash(P, 0.13 + i * 0.16, 0.1 - i * 0.02, -0.93, b);
      }
      P.rect(-2.5, 0, 2.5, 0.23, b);
    },
    top(P, b) {
      P.rect(-2.5, -1.1, -1.05, 1.1, b);
      P.rect(1.95, -1.1, 2.5, 1.1, b);
      for (let i = 0; i < 4; i += 1) {
        P.rect(-0.97 + i * 0.16, -1.1, -0.87 + i * 0.14, 1.1, b);
      }
    },
    front(P, b) { P.rect(-1.1, 0, 1.1, 1, b); },
    rear(P, b) { P.rect(-1.1, OPEN, 1.1, 1, b); },
  },
  Sunburst: {
    side(P, b) {
      for (let i = 0; i < 11; i += 1) {
        const a = -0.1 + i * 0.3;
        P.fill([[-0.1, 0.3], [-0.1 + 4 * Math.cos(a), 0.3 + 4 * Math.sin(a)], [-0.1 + 4 * Math.cos(a + 0.15), 0.3 + 4 * Math.sin(a + 0.15)]], b);
      }
      P.rect(-2.5, 0, 2.5, 0.22, b);
    },
    top(P, b) {
      for (let i = 0; i < 16; i += 1) {
        const a = (i / 16) * Math.PI * 2 + 0.1;
        P.fill([[-0.4, 0], [-0.4 + 5 * Math.cos(a), 5 * Math.sin(a)], [-0.4 + 5 * Math.cos(a + 0.2), 5 * Math.sin(a + 0.2)]], b);
      }
      P.disc(-0.4, 0, 0.42, b);
    },
    front(P, b) { P.rect(-1.1, 0, 1.1, 0.34, b); },
  },
  Plain: {},
};
const mod = (v, n) => ((Math.round(v) % n) + n) % n;

/* A livery: `a` and `b` two of the COLOURS, `style` one of the PATTERNS (./ownpaint.js). */
export function ownLivery(id, { a, b, style }, num) {
  const A = COLOURS[mod(a, COLOURS.length)].hue;
  const B = COLOURS[mod(b, COLOURS.length)].hue;
  const how = LAID[PATTERNS[mod(style, PATTERNS.length)]];
  /* a line that shows on the both of them */
  const line = light(A) > 0.8 || light(B) > 0.8 ? INK : CREAM;
  const mid = mixed(B, 0xffffff, 0.45);
  const dark = light(B) < 0.3 ? B : 0x231d2b;
  const [door, bonnet] = [DOOR[id] || DOOR.shiden, BONNET[id] || BONNET.shiden];
  return {
    name: 'Your own', body: A, accent: B, trim: dark, wheel: B, num,
    side(P) {
      if (how.side) {
        how.side(P, hex(B), line, mid);
      }
      plaque(P, ...door, num);
      named(P, 'WEBFPV', 0, 0.13, over(how.side ? B : A));
    },
    top(P, body) {
      if (how.top) {
        how.top(P, hex(B), line, mid);
      }
      const [x, z, w, h] = bonnet;
      plaque(P, id === 'shiden' ? body.to(x) : x, z, w, h, num, -Math.PI / 2);
    },
    front(P) {
      if (how.front || how.end) {
        (how.front || how.end)(P, hex(B), line, 0);
      }
    },
    rear(P) {
      skirt(P, dark, how.side ? hex(B) : null);
      if (how.rear || how.end) {
        (how.rear || how.end)(P, hex(B), line, OPEN);
      }
    },
  };
}

/* What a car of this make is painted with, for `own` { a, b, style, num } of
 * the player's: null for one of its three as it comes. `num` 0 is the paint's
 * own number. */
export function paintOf(id, livery, own) {
  if (livery > 2) {
    return ownLivery(id, own, own.num || gt3Body(id, 0).livery.num);
  }
  const { livery: L } = gt3Body(id, livery);
  return own.num && own.num !== L.num ? { ...L, num: own.num } : null;
}

/* The numbers of every car on the grid but the `k`th, which is the player's. */
export const takenBut = (k) => new Set(GT3_ENTRIES.filter((e, i) => i !== k).map((e) => gt3Body(e.car, e.livery).livery.num));
