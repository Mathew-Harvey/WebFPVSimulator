/*
 * THE DRAWING ON THE COCKPIT: one sheet with every panel a driver looks at on
 * it, inked by hand the way a panel of a manga is, in the colours of the car's
 * own livery. The shapes it goes on are ./cockpit.js's.
 *
 * What makes it a drawing and not a model with flat paint: every thing has an
 * ink line round it that is heavier under it than over it, one hard edged
 * shade, one light edge, and a glint. No hatching anywhere. It is all in the
 * picture, so a cockpit on Low, which has no pen of its own, is as inked as
 * one on High, and none of it costs a frame anything.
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
import { GT3_ENTRIES, gt3Body } from '../../car/cars-gt3.js';
import { INK, Painter, shade } from '../../car/paint.js';

const CREAM = '#fbf3e2';
/* The inside of a race car, from what the light is on to what is under it. */
const TOP = '#6f6580';
const BASE = '#51495f';
const MID = '#3f384c';
const LOW = '#2d2738';
const EDGE = '#a79cb8';
const GLINT = '#e9e2f2';

/*
 * The sheet, 2048 by 1024, and what each part of it measures: u to the right
 * and v up, in metres where a thing has a size, and otherwise in its own
 * heights, so a circle drawn on any of them is one.
 */
const px = (x, y, w, h, u0, v0, u1, v1) => ({
  x: x / 2048, y: y / 1024, w: w / 2048, h: h / 1024, u0, v0, u1, v1,
});
export const ART = {
  /* the dash, as the driver sees it: across, and down from its lip */
  face: px(0, 0, 1360, 290, -0.8, -0.341, 0.8, 0),
  wheel: px(1360, 0, 688, 430, -0.16, -0.122, 0.16, 0.078),
  shelf: px(0, 290, 1360, 200, -0.8, 0, 0.8, 0.235),
  /* the strip across the head of the windscreen */
  strip: px(0, 490, 1360, 100, -0.6, 0, 0.6, 0.0882),
  door: px(0, 590, 760, 230, 0, 0, 1.32, 0.4),
  box: px(760, 590, 340, 340, -0.13, -0.26, 0.13, 0),
  /* along an arm from the wrist, and round it from the top */
  sleeve: px(1100, 590, 500, 250, 0, 0, 1, 0.5),
  /* from the wrist to the knuckles, and round from the back of the hand */
  glove: px(1600, 430, 448, 330, 0, 0, 1.3576, 1),
  finger: px(1600, 760, 448, 80, 0, 0, 5.6, 1),
  grip: px(1100, 840, 948, 80, 0, 0, 11.85, 1),
  pillar: px(0, 820, 760, 64, 0, 0, 11.875, 1),
  tube: px(0, 884, 760, 44, 0, 0, 17.27, 1),
  mirror: px(1360, 430, 240, 160, 0, 0, 1.5, 1),
  flat: px(0, 1006, 2048, 18, 0, 0, 1, 1),
};
/* A car coming up behind, from in front: one of these for each of the grid's
 * twelve, across in half widths of a car and up in the same. */
export const REAR = Array.from({ length: 12 }, (_, i) => px(i < 5 ? 1 + i * 136 : 1101 + (i - 5) * 135, 930, 134, 74, -1, 0, 1, 1.1));
REAR.forEach((V, i) => { ART[`rear${i}`] = V; });
export const PLAIN = ['ink', 'low', 'mid', 'base', 'top', 'edge', 'body', 'bodylo', 'accent', 'trim', 'cream', 'creamlo', 'red', 'yellow', 'mint', 'steel', 'steello', 'glow', 'warm', 'suit', 'suitlo', 'glove', 'glovelo'];

/* What is on the wheel's face, y and z from its middle and how big: the
 * drawing puts it there and ./cockpit.js raises it. */
export const BUTTONS = [
  [0.038, -0.083, 0.0098, 'red'], [0.038, 0.083, 0.0098, 'mint'],
  [0.007, -0.085, 0.0092, 'yellow'], [0.007, 0.085, 0.0092, 'cyan'],
  [-0.001, -0.055, 0.0084, 'cream'], [-0.001, 0.055, 0.0084, 'orange'],
  [-0.026, -0.08, 0.0084, 'cyan'], [-0.026, 0.08, 0.0084, 'cream'],
];
export const DIALS = [[-0.066, -0.064, 0.0145, 'red', 0.5], [-0.077, 0, 0.0125, 'yellow', -0.4], [-0.066, 0.064, 0.0145, 'mint', -0.9]];
/* And on the box of switches, across and down from the middle of its head. */
export const SWITCHES = [-0.087, -0.029, 0.029, 0.087];
const INKS = {
  red: ['#e8402f', '#a02030', '#ff9a86'],
  mint: ['#3fd19a', '#1d8a72', '#b4ffe0'],
  yellow: ['#ffc83d', '#c77f1c', '#fff0ae'],
  cyan: ['#4db8e8', '#2a6ea8', '#c4f0ff'],
  cream: [CREAM, '#b9aab6', '#ffffff'],
  orange: ['#ff8a2b', '#b8481f', '#ffd29a'],
};

/* A paint in the shade: not less of it, which is mud, but further round to the
 * violet everything here is shaded with. */
const under = (hex) => {
  const c = new THREE.Color(hex).convertLinearToSRGB();
  const k = 0.42 * Math.min(1, 0.1 + (c.r * 0.3 + c.g * 0.59 + c.b * 0.11) * 2);
  const to = [0.42, 0.16, 0.4];
  const f = (v, t) => Math.round(255 * (v * (1 - k) + t * k));
  return `rgb(${f(c.r, to[0])},${f(c.g, to[1])},${f(c.b, to[2])})`;
};

const luma = (hex) => {
  const c = new THREE.Color(hex).convertLinearToSRGB();
  return c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
};

/* What a mirror looks back over where nobody has said: grass, trees, tar. */
const LAND = { turf: 0x6aa84f, leaf: 0x3f7a5c, tar: 0x6b6478 };

/* The two colours a livery's cockpit is drawn in: the brighter of its own for
 * what should be seen, and the other beside it. */
export function coloursOf(L) {
  const [a, b] = luma(L.body) > 0.3 ? [L.body, L.accent] : [L.accent, L.body];
  const other = Math.abs(luma(a) - luma(b)) > 0.18 ? b : (luma(a) > 0.5 ? 0x231d2b : 0xf6efe0);
  return { a, b: other };
}

const rr = (x0, y0, x1, y1, r) => (g) => g.roundRect(x0, y0, x1 - x0, y1 - y0, r);
const disc = (x, y, r) => (g) => g.arc(x, y, r, 0, Math.PI * 2);

/* Whatever `draw` does, only inside a shape. */
function within(P, path, draw) {
  for (const g of [P.c, P.m]) {
    g.save();
    P.path(g, path, true);
    g.clip();
  }
  draw();
  P.c.restore();
  P.m.restore();
}

/* A pen's stroke: thick in the middle and nothing at its ends. */
function stroke(P, A, w, colour = INK, fat = 0.6) {
  const l = [];
  const r = [];
  const n = A.length - 1;
  A.forEach((p, i) => {
    const q = A[Math.min(n, i + 1)];
    const o = A[Math.max(0, i - 1)];
    const d = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1;
    const k = (w / 2) * Math.sin(Math.PI * (0.04 + (0.92 * i) / n)) ** fat;
    l.push([p[0] - ((q[1] - o[1]) / d) * k, p[1] + ((q[0] - o[0]) / d) * k]);
    r.unshift([p[0] + ((q[1] - o[1]) / d) * k, p[1] - ((q[0] - o[0]) / d) * k]);
  });
  P.fill([...l, ...r], colour, null);
}
const bend = (x0, y0, x1, y1, by, n = 14) => {
  const A = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const k = 4 * t * (1 - t) * by;
    const d = Math.hypot(x1 - x0, y1 - y0) || 1;
    A.push([x0 + (x1 - x0) * t - ((y1 - y0) / d) * k, y0 + (y1 - y0) * t + ((x1 - x0) / d) * k]);
  }
  return A;
};

/* A panel with a line round it that sits heavier under it, a shade along its
 * foot, a light edge along its head and a glint in the corner. */
function panel(P, x0, y0, x1, y1, r, [col, lo, hi], w, kind = 'matte', slant = 0.18) {
  P.fill(rr(x0 - w, y0 - w * 2.1, x1 + w * 1.5, y1 + w, r + w), INK, 'matte');
  P.fill(rr(x0, y0, x1, y1, r), col, kind);
  within(P, rr(x0, y0, x1, y1, r), () => {
    const h = y1 - y0;
    P.fill([[x0, y0], [x1, y0], [x1, y0 + h * (0.24 + slant)], [x0, y0 + h * 0.2]], lo, null);
    P.line([[x0 + r * 0.8, y1 - w * 0.9], [x1 - r * 1.4, y1 - w * 0.9]], w, hi, null);
    P.line([[x0 + w * 0.9, y0 + h * 0.3], [x0 + w * 0.9, y1 - r * 0.9]], w * 0.8, hi, null);
  });
}

/* A round button: its bezel, its colour, a crescent of shade, one of light. */
function button(P, x, y, r, name) {
  const [c, lo, hi] = INKS[name];
  P.fill(disc(x + r * 0.08, y - r * 0.16, r * 1.46), INK, 'matte');
  P.ring(x, y, r * 1.24, r * 0.14, EDGE, null);
  P.fill(disc(x, y, r * 1.06), INK, null);
  P.fill(disc(x, y, r * 0.96), lo, 'paint');
  within(P, disc(x, y, r * 0.96), () => {
    P.fill(disc(x - r * 0.12, y + r * 0.26, r * 0.94), c, null);
    P.fill(disc(x - r * 0.32, y + r * 0.42, r * 0.28), hi, null);
  });
}

function dial(P, x, y, r, name, at) {
  const [c] = INKS[name];
  P.fill(disc(x + r * 0.06, y - r * 0.14, r * 1.32), INK, 'matte');
  for (let i = -3; i <= 3; i += 1) {
    const a = Math.PI / 2 + i * 0.62;
    P.line([[x + Math.cos(a) * r * 1.4, y + Math.sin(a) * r * 1.4], [x + Math.cos(a) * r * 1.62, y + Math.sin(a) * r * 1.62]], r * 0.13, i === 3 ? INKS.red[0] : CREAM, null);
  }
  P.fill(disc(x, y, r * 1.02), LOW, 'paint');
  within(P, disc(x, y, r * 1.02), () => P.fill(disc(x - r * 0.16, y + r * 0.24, r), BASE, null));
  P.ring(x, y, r * 0.7, r * 0.1, INK, null);
  const a = Math.PI / 2 + at;
  P.line([[x, y], [x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86]], r * 0.34, INK, null);
  P.line([[x, y], [x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82]], r * 0.18, c, null);
  P.fill(disc(x - r * 0.4, y + r * 0.46, r * 0.12), GLINT, null);
}

function bolt(P, x, y, r) {
  P.fill(disc(x + r * 0.15, y - r * 0.3, r * 1.4), INK, 'matte');
  P.fill(disc(x, y, r), '#8f879c', 'paint');
  P.line([[x - r * 0.5, y - r * 0.4], [x + r * 0.5, y + r * 0.4]], r * 0.35, INK, null);
}

/* A row of stitches either side of a seam. */
function seam(P, A, w, thread) {
  stroke(P, A, w, INK, 0.25);
  const g = P.c;
  g.save();
  g.setLineDash([w * 3.4, w * 2.4]);
  for (const s of [1.7, -1.7]) {
    P.line(A.map(([x, y]) => [x, y + s * w]), w * 0.62, thread, null);
  }
  g.restore();
}

/* A hexagon to bolt a badge on. */
const hex = (x, y, r, k = 1) => [0, 1, 2, 3, 4, 5].map((i) => [x + Math.cos((i * Math.PI) / 3) * r * k, y + Math.sin((i * Math.PI) / 3) * r]);

/*
 * The whole sheet for a body and a livery. `size` is its width: 2048 for a
 * screen that shows every line of it, 1024 on Low.
 */
export function paintCockpit(B, L, size = 2048, land = LAND) {
  const P = new Painter(size);
  const { a, b } = coloursOf(L);
  const A3 = [shade(a, 0), under(a), shade(a, 0.5)];
  const B3 = [shade(b, 0), under(b), shade(b, 0.4)];
  const DARK = [MID, LOW, EDGE];
  const SOFT = [BASE, MID, EDGE];
  const name = B.id.toUpperCase();
  const num = String(L.num);

  /* THE DASH'S FACE */
  P.view(ART.face);
  P.rect(-0.8, -0.341, 0.8, 0, MID, 'matte');
  /* the lip's own shade falls on it, with the shape of the hood in it */
  P.fill([[-0.8, 0], [0.8, 0], [0.8, -0.052], [0.3, -0.044], [0, -0.07], [-0.33, -0.1], [-0.6, -0.066], [-0.8, -0.046]], LOW, null);
  P.fill([[-0.8, -0.341], [0.8, -0.341], [0.8, -0.27], [0.32, -0.25], [-0.1, -0.285], [-0.5, -0.255], [-0.8, -0.275]], LOW, null);
  /* a vent at the door, one at each side of the box */
  const vent = (x, y, r) => {
    P.fill(disc(x + r * 0.05, y - r * 0.12, r * 1.24), INK, 'matte');
    P.fill(disc(x, y, r * 1.08), A3[1], 'paint');
    within(P, disc(x, y, r * 1.08), () => P.fill(disc(x - r * 0.1, y + r * 0.16, r * 1.04), A3[0], null));
    P.fill(disc(x, y, r * 0.86), INK, 'matte');
    within(P, disc(x, y, r * 0.8), () => {
      for (let i = -2; i <= 2; i += 1) {
        P.line([[x - r, y + i * r * 0.36 - r * 0.1], [x + r, y + i * r * 0.36 + r * 0.1]], r * 0.17, i > 0 ? EDGE : BASE, null);
      }
    });
    P.fill(disc(x, y, r * 0.2), A3[0], null);
  };
  vent(-0.7, -0.115, 0.036);
  /* the plate the far side carries, in the car's own colours */
  panel(P, 0.17, -0.205, 0.735, -0.062, 0.016, A3, 0.0042, 'paint', 0.1);
  within(P, rr(0.17, -0.205, 0.735, -0.062, 0.016), () => {
    P.fill([[0.545, -0.205], [0.605, -0.205], [0.675, -0.062], [0.615, -0.062]], B3[0], null);
    P.fill([[0.625, -0.205], [0.645, -0.205], [0.715, -0.062], [0.695, -0.062]], B3[0], null);
    P.line([[0.17, -0.0665], [0.735, -0.0665]], 0.004, A3[2], null);
  });
  P.text(name, 0.4, -0.13, 0.082, CREAM, { ink: 0.0085, skew: -0.2, kind: 'paint' });
  for (const [x, y] of [[0.186, -0.078], [0.186, -0.19], [0.72, -0.19], [0.72, -0.078]]) {
    bolt(P, x, y, 0.0055);
  }
  /* what every one of them has stuck under it */
  P.fill([[0.2, -0.286], [0.252, -0.286], [0.226, -0.238]], INK, 'matte');
  P.fill([[0.208, -0.281], [0.244, -0.281], [0.226, -0.247]], INKS.yellow[0], null);
  P.fill([[0.229, -0.254], [0.219, -0.268], [0.226, -0.268], [0.222, -0.279], [0.234, -0.264], [0.227, -0.264]], INK, null);
  panel(P, 0.28, -0.28, 0.43, -0.24, 0.006, [CREAM, '#cbbcc4', '#ffffff'], 0.003);
  P.text('WEBFPV', 0.355, -0.26, 0.03, INK, { skew: -0.16 });
  panel(P, 0.46, -0.28, 0.6, -0.24, 0.006, B3, 0.003);
  P.text('HANABI', 0.53, -0.26, 0.028, luma(b) > 0.45 ? INK : CREAM, { skew: -0.16 });
  /* by the driver's left knee */
  panel(P, -0.66, -0.25, -0.55, -0.19, 0.008, DARK, 0.0035);
  P.text(num, -0.605, -0.22, 0.05, A3[0], { skew: -0.14 });
  stroke(P, bend(-0.79, -0.3, -0.5, -0.31, 0.012), 0.005);
  stroke(P, bend(0.28, -0.314, 0.79, -0.3, -0.01), 0.005);

  /* THE TOP OF THE DASH, glass at the head of it and the lip at its foot */
  P.view(ART.shelf);
  P.rect(-0.8, 0, 0.8, 0.235, BASE, 'matte');
  /* the day through the glass, in one shape with a hard edge */
  P.fill([[-0.8, 0.07], [-0.56, 0.05], [-0.36, 0.028], [-0.1, 0.045], [0.1, 0.024], [0.8, 0.05], [0.8, 0.16], [0.34, 0.13], [0.05, 0.17], [-0.33, 0.14], [-0.6, 0.18], [-0.8, 0.15]], TOP, null);
  P.fill([[0.2, 0.05], [0.27, 0.048], [0.42, 0.136], [0.34, 0.132]], '#8a809c', null);
  P.fill([[0.29, 0.048], [0.31, 0.047], [0.46, 0.139], [0.435, 0.137]], '#8a809c', null);
  P.rect(-0.8, 0.2, 0.8, 0.235, LOW, null);
  /* a vent for the screen, all along its foot */
  P.fill(rr(-0.62, 0.182, 0.62, 0.205, 0.01), INK, 'matte');
  for (let i = 0; i < 31; i += 1) {
    P.line([[-0.6 + i * 0.04, 0.187], [-0.588 + i * 0.04, 0.2]], 0.006, BASE, null);
  }
  seam(P, bend(-0.8, 0.03, -0.52, 0.026, 0.004), 0.0032, A3[0]);
  seam(P, bend(-0.14, 0.026, 0.8, 0.03, -0.004), 0.0032, A3[0]);
  P.line([[-0.8, 0.006], [0.8, 0.006]], 0.007, EDGE, null);

  /* THE WHEEL */
  P.view(ART.wheel);
  P.rect(-0.16, -0.122, 0.16, 0.078, MID, 'matte');
  P.fill([[-0.16, -0.122], [0.16, -0.122], [0.16, -0.05], [0.03, -0.062], [-0.05, -0.044], [-0.16, -0.06]], LOW, null);
  P.fill([[-0.075, 0.03], [-0.046, 0.03], [-0.082, -0.05], [-0.108, -0.05]], '#574e68', null);
  P.fill([[-0.04, 0.03], [-0.032, 0.03], [-0.067, -0.05], [-0.076, -0.05]], '#574e68', null);
  /* the horns in the car's colour, and a line round where they start */
  for (const s of [1, -1]) {
    P.fill([[s * 0.064, 0.078], [s * 0.066, 0.024], [s * 0.1, 0.019], [s * 0.13, 0.03], [s * 0.13, 0.078]], A3[0]);
    P.fill([[s * 0.064, 0.03], [s * 0.066, 0.022], [s * 0.1, 0.018], [s * 0.13, 0.03], [s * 0.13, 0.036], [s * 0.1, 0.0255]], A3[1], null);
    P.line([[s * 0.064, 0.078], [s * 0.066, 0.023], [s * 0.1, 0.018], [s * 0.13, 0.029]], 0.0026, INK, null);
    P.fill([[s * 0.13, -0.05], [s * 0.096, -0.046], [s * 0.09, -0.092], [s * 0.13, -0.1]], B3[0]);
    P.line([[s * 0.13, -0.05], [s * 0.096, -0.046], [s * 0.09, -0.092], [s * 0.12, -0.1]], 0.0026, INK, null);
  }
  for (const [y, x, r, c] of BUTTONS) {
    button(P, x, y, r, c);
  }
  for (const [y, x, r, c, at] of DIALS) {
    dial(P, x, y, r, c, at);
  }
  for (const [x, y, t] of [[-0.064, -0.0395, 'TC'], [0.064, -0.0395, 'ABS'], [0, -0.0985, 'MAP'], [-0.055, 0.0148, 'BOX'], [0.055, 0.0148, 'FLASH']]) {
    P.text(t, x, y, 0.0078, CREAM, { skew: -0.1 });
  }
  /* the badge in the middle: the car's number on it */
  P.fill(hex(0.001, -0.0225, 0.0315), INK, 'matte');
  P.fill(hex(0, -0.02, 0.0275), A3[1], 'matte');
  within(P, hex(0, -0.02, 0.0275), () => {
    P.fill([[-0.04, 0.02], [0.04, 0.02], [0.04, -0.018], [-0.04, -0.036]], A3[0], null);
    P.line([[-0.013, 0.0025], [0.013, 0.0025]], 0.0022, A3[2], null);
  });
  P.text(num, 0, -0.0205, 0.031, CREAM, { ink: 0.0042, skew: -0.14 });

  /* THE STRIP ACROSS THE GLASS */
  P.view(ART.strip);
  P.rect(-0.6, 0, 0.6, 0.0882, A3[0], 'matte');
  P.rect(-0.6, 0.066, 0.6, 0.0882, A3[1], null);
  for (const s of [1, -1]) {
    P.fill([[s * 0.4, 0], [s * 0.45, 0], [s * 0.49, 0.0882], [s * 0.44, 0.0882]], B3[0], null);
    P.fill([[s * 0.47, 0], [s * 0.6, 0], [s * 0.6, 0.0882], [s * 0.51, 0.0882]], B3[0], null);
  }
  P.text('WEBFPV', 0, 0.036, 0.05, CREAM, { ink: 0.006, wide: 0.95, skew: -0.18 });
  P.text(name, -0.28, 0.036, 0.042, B3[0], { wide: 0.85 });
  P.text(name, 0.28, 0.036, 0.042, B3[0], { wide: 0.85 });
  P.rect(-0.6, 0, 0.6, 0.0055, INK, 'matte');

  /* THE DOOR, its foot at 0 and the car's nose to the right */
  P.view(ART.door);
  P.rect(0, 0, 1.32, 0.4, MID, 'matte');
  P.rect(0, 0.33, 1.32, 0.4, BASE, null);
  P.fill([[0, 0], [1.32, 0], [1.32, 0.09], [0.9, 0.13], [0.4, 0.06], [0, 0.1]], LOW, null);
  panel(P, 0.42, 0.12, 1.2, 0.315, 0.05, SOFT, 0.006);
  panel(P, 0.5, 0.155, 0.86, 0.275, 0.022, A3, 0.005, 'paint');
  P.text(num, 0.68, 0.216, 0.11, CREAM, { ink: 0.012 });
  panel(P, 0.94, 0.19, 1.13, 0.235, 0.02, [INKS.red[0], INKS.red[1], INKS.red[2]], 0.005);
  for (const [x, y] of [[0.45, 0.295], [1.17, 0.295], [0.45, 0.14], [1.17, 0.14]]) {
    bolt(P, x, y, 0.008);
  }
  P.line([[0, 0.334], [1.32, 0.334]], 0.007, INK, null);
  P.line([[0, 0.39], [1.32, 0.39]], 0.006, EDGE, null);

  /* THE BOX OF SWITCHES */
  P.view(ART.box);
  P.rect(-0.13, -0.26, 0.13, 0, MID, 'paint');
  P.fill([[-0.13, -0.26], [0.13, -0.26], [0.13, -0.13], [-0.13, -0.17]], LOW, null);
  P.line([[-0.126, -0.004], [0.126, -0.004]], 0.004, EDGE, null);
  P.line([[-0.126, -0.004], [-0.126, -0.256]], 0.003, EDGE, null);
  SWITCHES.forEach((x, i) => {
    panel(P, x - 0.022, -0.079, x + 0.022, -0.014, 0.006, [LOW, INK, BASE], 0.0026);
    const c = ['red', 'cream', 'mint', 'yellow'][i];
    P.fill(rr(x - 0.013, -0.066, x + 0.013, -0.026, 0.005), INKS[c][1], 'paint');
    P.fill(rr(x - 0.013, -0.052, x + 0.013, -0.026, 0.005), INKS[c][0], null);
    P.line([[x - 0.008, -0.031], [x + 0.006, -0.031]], 0.003, INKS[c][2], null);
    P.text(['PUMP', 'FAN', 'RAIN', 'LAMP'][i], x, -0.094, 0.0125, CREAM, { skew: 0 });
  });
  /* the one that starts it, in its yellow and black */
  panel(P, -0.108, -0.2, -0.012, -0.112, 0.008, INKS.yellow, 0.003);
  within(P, rr(-0.108, -0.2, -0.012, -0.112, 0.008), () => {
    for (let i = -2; i < 6; i += 1) {
      P.fill([[-0.108 + i * 0.03, -0.2], [-0.094 + i * 0.03, -0.2], [-0.05 + i * 0.03, -0.112], [-0.064 + i * 0.03, -0.112]], INK, null);
    }
  });
  button(P, -0.06, -0.155, 0.024, 'red');
  P.text('START', -0.06, -0.155, 0.0125, CREAM, { skew: 0 });
  dial(P, 0.055, -0.152, 0.024, 'cream', -0.7);
  P.text('BIAS', 0.055, -0.196, 0.0125, CREAM, { skew: 0 });

  /* A SLEEVE: the glove's cuff, the suit's, and the suit */
  P.view(ART.sleeve);
  const suit = A3;
  P.rect(0, 0, 1, 0.5, suit[0], 'matte');
  /* 0 and 0.5 are the top of the arm, 0.25 is under it */
  P.fill([[0, 0.12], [0.3, 0.1], [0.36, 0.13], [0.6, 0.1], [0.68, 0.14], [1, 0.1], [1, 0.38], [0.7, 0.37], [0.62, 0.4], [0.34, 0.37], [0.28, 0.4], [0, 0.38]], suit[1], null);
  /* two stripes down the outside of it */
  for (const [y0, y1] of [[0.02, 0.06], [0.44, 0.48]]) {
    P.rect(0, y0, 1, y1, B3[0], null);
    P.line([[0, y0], [1, y0]], 0.006, INK, null);
    P.line([[0, y1], [1, y1]], 0.006, INK, null);
  }
  /* what a sleeve does where an arm is bent: a few folds, each a stroke of
   * the pen with a light along it */
  for (const [x, by, w] of [[0.27, 0.03, 0.016], [0.33, -0.02, 0.011], [0.47, 0.035, 0.017], [0.53, 0.02, 0.01], [0.7, -0.03, 0.017], [0.77, -0.02, 0.011]]) {
    for (const [y0, y1] of [[-0.02, 0.17], [0.32, 0.53]]) {
      stroke(P, bend(x + 0.013, y0, x + 0.013, y1, by), w, suit[2]);
      stroke(P, bend(x, y0, x, y1, by), w);
    }
  }
  /* the cuffs over it: knitted, then the glove's own with its strap */
  P.rect(0.145, 0, 0.2, 0.5, CREAM, null);
  P.rect(0.145, 0.13, 0.2, 0.37, '#c9b9c4', null);
  P.line([[0.202, 0], [0.202, 0.5]], 0.011, INK, null);
  P.rect(0, 0, 0.145, 0.5, CREAM, null);
  P.rect(0, 0.13, 0.145, 0.37, '#c9b9c4', null);
  P.rect(0.05, 0, 0.105, 0.5, B3[0], null);
  P.rect(0.05, 0.13, 0.105, 0.37, B3[1], null);
  for (const x of [0.05, 0.105]) {
    P.line([[x, 0], [x, 0.5]], 0.007, INK, null);
  }
  P.line([[0.145, 0], [0.145, 0.5]], 0.013, INK, null);

  /* THE BACK OF A GLOVE: 0 and 1 are the palm, 0.5 the back of the hand */
  P.view(ART.glove);
  P.rect(0, 0, 1.3576, 1, CREAM, 'matte');
  P.rect(0, 0, 1.3576, 0.24, '#c3b3c2', null);
  P.rect(0, 0.8, 1.3576, 1, '#c3b3c2', null);
  /* the pad over the knuckles, in the car's colour, in four */
  P.fill([[0.62, 0.2], [1.1, 0.14], [1.1, 0.86], [0.62, 0.8], [0.5, 0.5]], INK, null);
  P.fill([[0.645, 0.225], [1.08, 0.17], [1.08, 0.83], [0.645, 0.775], [0.535, 0.5]], A3[0], null);
  P.fill([[0.645, 0.225], [1.08, 0.17], [1.08, 0.36], [0.59, 0.36]], A3[1], null);
  for (const y of [0.33, 0.5, 0.67]) {
    stroke(P, [[0.72, y], [0.85, y], [1.0, y], [1.12, y]], 0.03);
  }
  for (const y of [0.42, 0.585, 0.745]) {
    P.line([[0.86, y + 0.03], [1.0, y + 0.03]], 0.026, A3[2], null);
  }
  /* seams from it to the wrist */
  stroke(P, bend(0.1, 0.36, 0.56, 0.42, 0.05), 0.026);
  stroke(P, bend(0.1, 0.64, 0.56, 0.58, -0.05), 0.026);
  P.rect(0, 0, 0.12, 1, B3[0], null);
  P.line([[0.12, 0], [0.12, 1]], 0.03, INK, null);
  P.rect(1.14, 0, 1.3576, 1, CREAM, null);

  /* A FINGER, from its knuckle to its tip; 0 is the outside of its bend */
  P.view(ART.finger);
  P.rect(0, 0, 5.6, 1, CREAM, 'matte');
  P.rect(0, 0.3, 5.6, 0.7, '#c3b3c2', null);
  P.rect(4.1, 0, 5.6, 1, A3[0], null);
  P.rect(4.1, 0.3, 5.6, 0.7, A3[1], null);
  P.line([[4.1, 0], [4.1, 1]], 0.13, INK, null);
  for (const x of [1.35, 2.7]) {
    P.line([[x, 0], [x, 0.3]], 0.1, INK, null);
    P.line([[x, 0.7], [x, 1]], 0.1, INK, null);
  }

  /* THE GRIP: leather, with a seam round the inside of it */
  P.view(ART.grip);
  P.rect(0, 0, 11.85, 1, MID, 'matte');
  P.rect(0, 0.32, 11.85, 0.8, LOW, null);
  P.rect(0, 0.05, 11.85, 0.15, '#6d6380', null);
  for (const x of [1.55, 4.3]) {
    P.line([[x, 0], [x, 1]], 0.14, INK, null);
  }
  P.rect(0, 0, 1.5, 1, A3[0], 'matte');
  P.rect(0, 0.32, 1.5, 0.8, A3[1], null);
  P.rect(0, 0.05, 1.5, 0.16, A3[2], null);
  P.line([[1.52, 0], [1.52, 1]], 0.15, INK, null);
  P.rect(10.6, 0, 11.85, 1, A3[0], null);
  P.rect(10.6, 0.32, 11.85, 0.8, A3[1], null);
  P.line([[10.6, 0], [10.6, 1]], 0.15, INK, null);
  seam(P, [[4.4, 0.62], [6, 0.62], [8, 0.62], [10.5, 0.62]], 0.055, A3[0]);

  /* A PILLAR, its foot at 0; the driver sees 0.5 of the way round it */
  P.view(ART.pillar);
  P.rect(0, 0, 11.875, 1, BASE, 'matte');
  P.rect(0, 0.3, 11.875, 0.56, TOP, null);
  P.rect(0, 0.56, 11.875, 0.62, EDGE, null);
  for (const x of [0.9, 10.9]) {
    P.line([[x, 0], [x, 1]], 0.12, INK, null);
  }

  /* THE CAGE: painted tube, with a pad laced on where a helmet would hit it */
  P.view(ART.tube);
  P.rect(0, 0, 17.27, 1, A3[0], 'matte');
  P.rect(0, 0, 17.27, 0.26, A3[1], null);
  P.rect(0, 0.76, 17.27, 1, A3[1], null);
  P.rect(0, 0.56, 17.27, 0.64, A3[2], null);
  P.rect(5, 0, 12.2, 1, MID, 'matte');
  P.rect(5, 0, 12.2, 0.3, LOW, null);
  P.rect(5, 0.56, 12.2, 0.66, EDGE, null);
  for (const x of [5, 6.6, 8.6, 10.6, 12.2]) {
    P.line([[x, 0], [x, 1]], 0.26, INK, null);
  }

  /* WHAT A MIRROR SHOWS: sky, a far line of trees, the road going away */
  P.view(ART.mirror);
  P.rect(0, 0, 1.5, 1, '#a9d3ec', 'paint');
  P.fill([[0, 0.72], [0.4, 0.8], [0.9, 0.7], [1.5, 0.84], [1.5, 1], [0, 1]], '#d9eef8', null);
  P.fill([[0, 0.62], [0.2, 0.68], [0.42, 0.58], [0.7, 0.6], [1, 0.57], [1.24, 0.66], [1.5, 0.6], [1.5, 0.4], [0, 0.4]], shade(land.leaf, 0), null);
  P.rect(0, 0, 1.5, 0.52, shade(land.turf, 0), null);
  P.fill([[0.68, 0.52], [0.8, 0.52], [1.5, 0.1], [1.5, 0], [0.1, 0]], shade(land.tar, -0.08), null);
  P.line([[0.68, 0.52], [0.1, 0]], 0.035, CREAM, null);
  P.fill([[0.1, 1], [0.3, 1], [0.02, 0.45], [0, 0.45], [0, 0.8]], '#ffffff', null, 0.35);
  P.line([[0, 0], [1.5, 0], [1.5, 1], [0, 1]], 0.13, INK, 'matte', true);
  /* and who is in it, laid over it by ./cockpit.js as they come: a dozen
   * faces, small, so a few big shapes and the eyes */
  REAR.forEach((V, i) => {
    const e = GT3_ENTRIES[i];
    const own = gt3Body(e.car, e.livery).livery;
    P.view(V);
    P.rect(-1, 0, 1, 1.1, shade(own.body, 0), 'paint');
    P.fill([[-0.74, 0.66], [0.74, 0.66], [0.56, 0.96], [-0.56, 0.96]], '#2c3450', null);
    P.fill([[-0.5, 0.68], [-0.2, 0.68], [0, 0.94], [-0.24, 0.94]], '#8fb4d8', null);
    P.fill([[-0.16, 0.3], [0.16, 0.3], [0.13, 0.64], [-0.13, 0.64]], shade(own.accent, 0), null);
    P.rect(-1, 0, 1, 0.13, INK, 'matte');
    P.rect(-0.5, 0.13, 0.5, 0.3, INK, 'matte');
    for (const q of [-1, 1]) {
      P.fill([[q * 0.92, 0.56], [q * 0.5, 0.42], [q * 0.56, 0.36], [q * 0.94, 0.4]], '#fffbe6', 'lamp');
    }
    P.line([[-0.93, 0], [0.93, 0], [1, 0.68], [0.66, 1.08], [-0.66, 1.08], [-1, 0.68]], 0.1, INK, null, true);
  });

  const flat = {
    ink: INK, low: LOW, mid: MID, base: BASE, top: TOP, edge: EDGE,
    body: A3[0], bodylo: A3[1], accent: B3[0], trim: shade(L.trim ?? 0x2b2735, 0),
    cream: CREAM, creamlo: '#c3b3c2', red: INKS.red[0], yellow: INKS.yellow[0], mint: INKS.mint[0],
    steel: '#b9b4c4', steello: '#7e788c', glow: '#54749c', warm: '#8a6248',
    suit: suit[0], suitlo: suit[1], glove: CREAM, glovelo: '#c3b3c2',
  };
  const lit = { glow: 'lamp', warm: 'lamp', steel: 'paint', body: 'paint', accent: 'paint', red: 'paint' };
  P.view(ART.flat);
  PLAIN.forEach((n, i) => P.rect(i / PLAIN.length, 0, (i + 1) / PLAIN.length + 0.002, 1, flat[n], lit[n] || 'matte'));
  return P.texture(8);
}
