/*
 * THE DRAWING ON THE CABIN: every panel a drift car's driver looks at, on one
 * sheet, inked with the pens of ../../car/inkkit.js in the colours of the car's
 * own livery. The shapes it goes on are ./cabin.js's.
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

import { INK, Painter, shade } from '../../car/paint.js';
import {
  BASE, CREAM, EDGE, GLINT, INKS, LOW, MID, TOP, bend, bolt, button, coloursOf, dial, disc, luma, panel, rr, seam, stroke, under, within,
} from '../../car/inkkit.js';

/* The sheet, 2048 by 1024, and what each part of it measures: metres where a
 * thing has a size, and otherwise its own heights. */
const px = (x, y, w, h, u0, v0, u1, v1) => ({
  x: x / 2048, y: y / 1024, w: w / 2048, h: h / 1024, u0, v0, u1, v1,
});
export const ART = {
  /* the dash, as the driver sees it: across, and down from its lip */
  face: px(0, 0, 1360, 306, -0.8, -0.36, 0.8, 0),
  wheel: px(1360, 0, 344, 344, -0.17, -0.17, 0.17, 0.17),
  box: px(1704, 0, 344, 344, -0.14, -0.28, 0.14, 0),
  shelf: px(0, 306, 1360, 200, -0.8, 0, 0.8, 0.235),
  strip: px(0, 506, 1360, 100, -0.6, 0, 0.6, 0.0882),
  door: px(0, 606, 760, 230, 0, 0, 1.32, 0.4),
  seat: px(760, 606, 240, 340, -0.25, 0, 0.25, 0.708),
  pods: px(1360, 344, 240, 80, -0.12, -0.04, 0.12, 0.04),
  sleeve: px(1010, 606, 500, 250, 0, 0, 1, 0.5),
  glove: px(1600, 344, 448, 330, 0, 0, 1.3576, 1),
  finger: px(1600, 680, 448, 80, 0, 0, 5.6, 1),
  lever: px(1600, 766, 448, 90, 0, 0, 4.978, 1),
  grip: px(1010, 862, 948, 80, 0, 0, 11.85, 1),
  pillar: px(0, 836, 760, 64, 0, 0, 11.875, 1),
  tube: px(0, 900, 760, 44, 0, 0, 17.27, 1),
  flat: px(0, 964, 2048, 60, 0, 0, 1, 1),
};
export const PLAIN = ['ink', 'low', 'mid', 'base', 'top', 'edge', 'body', 'bodylo', 'accent', 'accentlo', 'cream', 'creamlo', 'red', 'yellow', 'mint', 'steel', 'steello', 'trim'];
/* What stands up off the box of switches, across and down from its head. */
export const SWITCHES = [-0.093, -0.031, 0.031, 0.093];

const SHADED = '#c3b3c2';

/* `size` is how wide the sheet is: 2048, or 1024 on Low. */
export function paintCabin(L, size = 2048) {
  const P = new Painter(size);
  const { a, b } = coloursOf(L);
  const A3 = [shade(a, 0), under(a), shade(a, 0.5)];
  const B3 = [shade(b, 0), under(b), shade(b, 0.4)];
  const onB = luma(b) > 0.45 ? INK : CREAM;
  const DARK = [MID, LOW, EDGE];
  const SOFT = [BASE, MID, EDGE];
  const num = String(L.num).padStart(2, '0');

  /* THE DASH'S FACE, the driver on the right of it */
  P.view(ART.face);
  P.rect(-0.8, -0.36, 0.8, 0, MID, 'matte');
  /* the lip's own shade falls on it, and the floor's comes up it */
  P.fill([[-0.8, 0], [0.8, 0], [0.8, -0.046], [0.6, -0.066], [0.35, -0.1], [0, -0.07], [-0.3, -0.044], [-0.8, -0.052]], LOW, null);
  P.fill([[-0.8, -0.36], [0.8, -0.36], [0.8, -0.28], [0.5, -0.255], [0.1, -0.295], [-0.32, -0.262], [-0.8, -0.285]], LOW, null);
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
  vent(0.7, -0.115, 0.036);
  /* the plate on the far side: whose it is, and its number */
  panel(P, -0.735, -0.2, -0.2, -0.062, 0.016, A3, 0.0042, 'paint', 0.1);
  within(P, rr(-0.735, -0.2, -0.2, -0.062, 0.016), () => {
    P.fill([[-0.4, -0.2], [-0.2, -0.2], [-0.2, -0.062], [-0.345, -0.062]], B3[0], null);
    P.fill([[-0.4, -0.2], [-0.2, -0.2], [-0.2, -0.165], [-0.386, -0.165]], B3[1], null);
    P.fill([[-0.435, -0.2], [-0.415, -0.2], [-0.36, -0.062], [-0.38, -0.062]], B3[0], null);
    P.line([[-0.735, -0.0665], [-0.2, -0.0665]], 0.004, A3[2], null);
  });
  P.text('WEBFPV', -0.572, -0.13, 0.062, CREAM, { ink: 0.0075, skew: -0.2, kind: 'paint' });
  P.text(num, -0.292, -0.13, 0.092, CREAM, { ink: 0.0095, skew: -0.16, kind: 'paint' });
  for (const [x, y] of [[-0.72, -0.078], [-0.72, -0.185], [-0.215, -0.185], [-0.215, -0.078]]) {
    bolt(P, x, y, 0.0055);
  }
  /* what every one of them has stuck under it */
  P.fill([[-0.71, -0.286], [-0.658, -0.286], [-0.684, -0.238]], INK, 'matte');
  P.fill([[-0.702, -0.281], [-0.666, -0.281], [-0.684, -0.247]], INKS.yellow[0], null);
  P.fill([[-0.681, -0.254], [-0.691, -0.268], [-0.684, -0.268], [-0.688, -0.279], [-0.676, -0.264], [-0.683, -0.264]], INK, null);
  panel(P, -0.63, -0.28, -0.47, -0.24, 0.006, [CREAM, '#cbbcc4', '#ffffff'], 0.003);
  P.text('SIDEWAYS', -0.55, -0.26, 0.026, INK, { skew: -0.16 });
  panel(P, -0.44, -0.28, -0.3, -0.24, 0.006, B3, 0.003);
  P.text('HANABI', -0.37, -0.26, 0.028, onB, { skew: -0.16 });
  /* either side of the column: the key, and a card with the order of the day */
  panel(P, 0.54, -0.262, 0.635, -0.19, 0.008, DARK, 0.0035);
  P.fill(disc(0.5875, -0.226, 0.021), '#8f879c', 'paint');
  P.ring(0.5875, -0.226, 0.021, 0.004, INK, null);
  P.line([[0.5875, -0.238], [0.5875, -0.214]], 0.006, INK, null);
  panel(P, 0.115, -0.262, 0.2, -0.17, 0.004, [CREAM, '#cbbcc4', '#ffffff'], 0.003);
  P.line([[0.128, -0.19], [0.187, -0.187]], 0.005, INKS.red[0], null);
  for (const y of [-0.206, -0.221, -0.236]) {
    P.line([[0.128, y], [0.183 - (y + 0.236) * 0.6, y + 0.002]], 0.0034, INK, null);
  }
  stroke(P, bend(0.5, -0.31, 0.79, -0.3, 0.012), 0.005);
  stroke(P, bend(-0.79, -0.314, -0.28, -0.306, -0.01), 0.005);

  /* THE TOP OF THE DASH, glass at the head of it and the lip at its foot */
  P.view(ART.shelf);
  P.rect(-0.8, 0, 0.8, 0.235, BASE, 'matte');
  P.fill([[-0.8, 0.05], [-0.4, 0.024], [-0.1, 0.045], [0.12, 0.03], [0.35, 0.05], [0.56, 0.028], [0.8, 0.07], [0.8, 0.15], [0.6, 0.18], [0.33, 0.14], [-0.05, 0.17], [-0.34, 0.13], [-0.8, 0.16]], TOP, null);
  P.fill([[-0.5, 0.05], [-0.43, 0.048], [-0.28, 0.136], [-0.36, 0.132]], '#8a809c', null);
  P.fill([[-0.41, 0.048], [-0.39, 0.047], [-0.24, 0.139], [-0.265, 0.137]], '#8a809c', null);
  P.rect(-0.8, 0.2, 0.8, 0.235, LOW, null);
  P.fill(rr(-0.62, 0.182, 0.62, 0.205, 0.01), INK, 'matte');
  for (let i = 0; i < 31; i += 1) {
    P.line([[-0.6 + i * 0.04, 0.187], [-0.588 + i * 0.04, 0.2]], 0.006, BASE, null);
  }
  seam(P, bend(-0.8, 0.03, 0.1, 0.026, 0.004), 0.0032, B3[0]);
  seam(P, bend(0.61, 0.026, 0.8, 0.03, -0.004), 0.0032, B3[0]);
  P.line([[-0.8, 0.006], [0.8, 0.006]], 0.007, EDGE, null);

  /* THE WHEEL'S MIDDLE: three arms of plate with holes through them, and what
   * the horn is pressed by, all as they stand with the wheel straight */
  P.view(ART.wheel);
  P.rect(-0.17, -0.17, 0.17, 0.17, '#a9a3b6', 'paint');
  P.fill([[-0.17, -0.17], [0.17, -0.17], [0.17, -0.03], [0.05, -0.014], [-0.06, -0.022], [-0.17, -0.012]], '#7e788c', null);
  P.line([[-0.17, 0.0165], [0.17, 0.0165]], 0.004, GLINT, null);
  const hole = (x, y, r) => {
    P.fill(disc(x, y, r), GLINT, null);
    P.fill(disc(x + r * 0.06, y + r * 0.12, r * 0.94), INK, 'matte');
  };
  for (const s of [1, -1]) {
    for (const [r, k] of [[0.077, 0.0092], [0.101, 0.0086], [0.124, 0.0078]]) {
      hole(s * r, 0, k);
    }
  }
  for (const [r, k] of [[0.077, 0.0092], [0.101, 0.0086], [0.124, 0.0078]]) {
    hole(0, -r, k);
  }
  P.fill(disc(0.001, -0.004, 0.0565), INK, 'matte');
  P.fill(disc(0, 0, 0.051), LOW, 'paint');
  within(P, disc(0, 0, 0.051), () => P.fill(disc(-0.005, 0.008, 0.05), BASE, null));
  for (let i = 0; i < 6; i += 1) {
    const t = (i + 0.5) * (Math.PI / 3);
    bolt(P, Math.cos(t) * 0.0425, Math.sin(t) * 0.0425, 0.0042);
  }
  P.fill(disc(0.0006, -0.0022, 0.0335), INK, 'matte');
  P.fill(disc(0, 0, 0.0305), B3[1], 'paint');
  within(P, disc(0, 0, 0.0305), () => {
    P.fill(disc(-0.003, 0.0065, 0.0295), B3[0], null);
    P.fill(disc(-0.0125, 0.0165, 0.0065), B3[2], null);
  });
  P.ring(0, 0, 0.0225, 0.0022, onB, null);
  P.text(num, 0, -0.0005, 0.024, onB, { skew: -0.14 });

  /* THREE SMALL DIALS on the dash: what is warm, what is pressed, what is blown */
  P.view(ART.pods);
  P.rect(-0.12, -0.04, 0.12, 0.04, INK, 'matte');
  [['OIL', 0.35], ['TEMP', -0.2], ['FUEL', -0.55]].forEach(([word, at], i) => {
    const x = (i - 1) * 0.08;
    P.fill(disc(x, 0, 0.0325), CREAM, 'lamp');
    P.line((g) => g.arc(x, 0, 0.026, -0.7, 0.35), 0.0075, INKS.red[0], null);
    for (let k = -4; k <= 4; k += 1) {
      const t = Math.PI / 2 - k * 0.52;
      const long = k % 2 ? 0.024 : 0.0215;
      P.line([[x + Math.cos(t) * long, Math.sin(t) * long], [x + Math.cos(t) * 0.0295, Math.sin(t) * 0.0295]], k % 2 ? 0.0016 : 0.0028, INK, null);
    }
    P.text(word, x, -0.0135, 0.0095, INK, { skew: -0.1 });
    const t = Math.PI / 2 - at;
    P.line([[x - Math.cos(t) * 0.006, -Math.sin(t) * 0.006], [x + Math.cos(t) * 0.0235, Math.sin(t) * 0.0235]], 0.0036, INKS.red[0], null);
    P.fill(disc(x, 0, 0.0055), INK, null);
    P.fill([[x - 0.024, 0.008], [x - 0.012, 0.0245], [x - 0.004, 0.0275], [x - 0.021, 0.002]], '#ffffff', null, 0.55);
  });

  /* THE STRIP ACROSS THE GLASS */
  P.view(ART.strip);
  P.rect(-0.6, 0, 0.6, 0.0882, A3[0], 'matte');
  P.rect(-0.6, 0.066, 0.6, 0.0882, A3[1], null);
  for (const s of [1, -1]) {
    P.fill([[s * 0.36, 0], [s * 0.41, 0], [s * 0.45, 0.0882], [s * 0.4, 0.0882]], B3[0], null);
    P.fill([[s * 0.43, 0], [s * 0.6, 0], [s * 0.6, 0.0882], [s * 0.47, 0.0882]], B3[0], null);
  }
  P.text('SIDEWAYS', 0.02, 0.036, 0.05, CREAM, { ink: 0.006, wide: 0.95, skew: -0.2 });
  P.text(num, -0.53, 0.036, 0.046, onB, { wide: 0.9 });
  P.text(num, 0.53, 0.036, 0.046, onB, { wide: 0.9 });
  P.rect(-0.6, 0, 0.6, 0.0055, INK, 'matte');

  /* THE DOOR, its foot at 0 and the car's nose to the right */
  P.view(ART.door);
  P.rect(0, 0, 1.32, 0.4, MID, 'matte');
  P.rect(0, 0.33, 1.32, 0.4, BASE, null);
  P.fill([[0, 0], [1.32, 0], [1.32, 0.09], [0.9, 0.13], [0.4, 0.06], [0, 0.1]], LOW, null);
  panel(P, 0.42, 0.12, 1.2, 0.315, 0.05, SOFT, 0.006);
  panel(P, 0.5, 0.155, 0.86, 0.275, 0.022, B3, 0.005, 'paint');
  P.text(num, 0.68, 0.216, 0.11, CREAM, { ink: 0.012 });
  panel(P, 0.94, 0.19, 1.13, 0.235, 0.02, INKS.red, 0.005);
  for (const [x, y] of [[0.45, 0.295], [1.17, 0.295], [0.45, 0.14], [1.17, 0.14]]) {
    bolt(P, x, y, 0.008);
  }
  P.line([[0, 0.334], [1.32, 0.334]], 0.007, INK, null);
  P.line([[0, 0.39], [1.32, 0.39]], 0.006, EDGE, null);

  /* THE BOX OF SWITCHES between the seats */
  P.view(ART.box);
  P.rect(-0.14, -0.28, 0.14, 0, MID, 'paint');
  P.fill([[-0.14, -0.28], [0.14, -0.28], [0.14, -0.14], [-0.14, -0.18]], LOW, null);
  P.line([[-0.136, -0.004], [0.136, -0.004]], 0.004, EDGE, null);
  P.line([[-0.136, -0.004], [-0.136, -0.276]], 0.003, EDGE, null);
  SWITCHES.forEach((x, i) => {
    panel(P, x - 0.024, -0.079, x + 0.024, -0.014, 0.006, [LOW, INK, BASE], 0.0026);
    const c = ['red', 'yellow', 'mint', 'cream'][i];
    P.fill(rr(x - 0.014, -0.066, x + 0.014, -0.026, 0.005), INKS[c][1], 'paint');
    P.fill(rr(x - 0.014, -0.052, x + 0.014, -0.026, 0.005), INKS[c][0], null);
    P.line([[x - 0.008, -0.031], [x + 0.006, -0.031]], 0.003, INKS[c][2], null);
    P.text(['PUMP', 'FAN', 'MIST', 'LAMP'][i], x, -0.094, 0.0125, CREAM, { skew: 0 });
  });
  panel(P, -0.118, -0.2, -0.022, -0.112, 0.008, INKS.yellow, 0.003);
  within(P, rr(-0.118, -0.2, -0.022, -0.112, 0.008), () => {
    for (let i = -2; i < 6; i += 1) {
      P.fill([[-0.118 + i * 0.03, -0.2], [-0.104 + i * 0.03, -0.2], [-0.06 + i * 0.03, -0.112], [-0.074 + i * 0.03, -0.112]], INK, null);
    }
  });
  button(P, -0.07, -0.155, 0.024, 'red');
  P.text('START', -0.07, -0.155, 0.0125, CREAM, { skew: 0 });
  dial(P, 0.055, -0.152, 0.024, 'cream', -0.7);
  P.text('BIAS', 0.055, -0.198, 0.0125, CREAM, { skew: 0 });
  panel(P, -0.12, -0.262, 0.12, -0.222, 0.005, B3, 0.003);
  P.text('WEBFPV', 0, -0.242, 0.029, onB, { skew: -0.18 });

  /* THE OTHER SEAT: a shell in the car's paint, cloth in it, and its belts */
  P.view(ART.seat);
  P.rect(-0.25, 0, 0.25, 0.708, MID, 'matte');
  P.fill([[-0.25, 0], [0.25, 0], [0.25, 0.1], [0, 0.07], [-0.25, 0.12]], LOW, null);
  for (const s of [1, -1]) {
    P.fill([[s * 0.17, 0], [s * 0.25, 0], [s * 0.25, 0.708], [s * 0.13, 0.708], [s * 0.15, 0.5], [s * 0.2, 0.42]], A3[0]);
    P.line([[s * 0.17, 0], [s * 0.2, 0.42], [s * 0.15, 0.5], [s * 0.13, 0.708]], 0.009, INK, null);
    P.fill([[s * 0.04, 0.1], [s * 0.085, 0.1], [s * 0.1, 0.56], [s * 0.055, 0.56]], INKS.red[0], null);
    P.line([[s * 0.04, 0.1], [s * 0.055, 0.56]], 0.006, INK, null);
    P.line([[s * 0.085, 0.1], [s * 0.1, 0.56]], 0.006, INK, null);
    P.fill(rr(s * 0.0775 - 0.034, 0.555, s * 0.0775 + 0.034, 0.6, 0.012), INK, null);
  }
  P.text('WEBFPV', 0, 0.655, 0.046, CREAM, { ink: 0.006 });

  /* A SLEEVE: the glove's cuff, the suit's, and the suit with its folds */
  P.view(ART.sleeve);
  P.rect(0, 0, 1, 0.5, A3[0], 'matte');
  P.fill([[0, 0.12], [0.3, 0.1], [0.36, 0.13], [0.6, 0.1], [0.68, 0.14], [1, 0.1], [1, 0.38], [0.7, 0.37], [0.62, 0.4], [0.34, 0.37], [0.28, 0.4], [0, 0.38]], A3[1], null);
  for (const [y0, y1] of [[0.02, 0.06], [0.44, 0.48]]) {
    P.rect(0, y0, 1, y1, B3[0], null);
    P.line([[0, y0], [1, y0]], 0.006, INK, null);
    P.line([[0, y1], [1, y1]], 0.006, INK, null);
  }
  for (const [x, by, w] of [[0.27, 0.03, 0.016], [0.33, -0.02, 0.011], [0.47, 0.035, 0.017], [0.53, 0.02, 0.01], [0.7, -0.03, 0.017], [0.77, -0.02, 0.011]]) {
    for (const [y0, y1] of [[-0.02, 0.17], [0.32, 0.53]]) {
      stroke(P, bend(x + 0.013, y0, x + 0.013, y1, by), w, A3[2]);
      stroke(P, bend(x, y0, x, y1, by), w);
    }
  }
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
  P.rect(0, 0, 1.3576, 0.24, SHADED, null);
  P.rect(0, 0.8, 1.3576, 1, SHADED, null);
  P.fill([[0.62, 0.2], [1.1, 0.14], [1.1, 0.86], [0.62, 0.8], [0.5, 0.5]], INK, null);
  P.fill([[0.645, 0.225], [1.08, 0.17], [1.08, 0.83], [0.645, 0.775], [0.535, 0.5]], B3[0], null);
  P.fill([[0.645, 0.225], [1.08, 0.17], [1.08, 0.36], [0.59, 0.36]], B3[1], null);
  for (const y of [0.33, 0.5, 0.67]) {
    stroke(P, [[0.72, y], [0.85, y], [1.0, y], [1.12, y]], 0.03);
  }
  for (const y of [0.42, 0.585, 0.745]) {
    P.line([[0.86, y + 0.03], [1.0, y + 0.03]], 0.026, B3[2], null);
  }
  stroke(P, bend(0.1, 0.36, 0.56, 0.42, 0.05), 0.026);
  stroke(P, bend(0.1, 0.64, 0.56, 0.58, -0.05), 0.026);
  P.rect(0, 0, 0.12, 1, B3[0], null);
  P.line([[0.12, 0], [0.12, 1]], 0.03, INK, null);

  /* A FINGER, from its knuckle to its tip; 0 is the outside of its bend */
  P.view(ART.finger);
  P.rect(0, 0, 5.6, 1, CREAM, 'matte');
  P.rect(0, 0.3, 5.6, 0.7, SHADED, null);
  P.rect(4.1, 0, 5.6, 1, B3[0], null);
  P.rect(4.1, 0.3, 5.6, 0.7, B3[1], null);
  P.line([[4.1, 0], [4.1, 1]], 0.13, INK, null);
  for (const x of [1.35, 2.7]) {
    P.line([[x, 0], [x, 0.3]], 0.1, INK, null);
    P.line([[x, 0.7], [x, 1]], 0.1, INK, null);
  }

  /* THE HAND BRAKE, its foot at 0: a steel arm, then what is pulled */
  P.view(ART.lever);
  P.rect(0, 0, 4.978, 1, '#b9b4c4', 'paint');
  P.rect(0, 0.3, 4.978, 0.72, '#7e788c', null);
  P.rect(0, 0.05, 4.978, 0.14, GLINT, null);
  P.rect(2.3, 0, 4.978, 1, B3[0], 'matte');
  P.rect(2.3, 0.3, 4.978, 0.72, B3[1], null);
  P.rect(2.3, 0.05, 4.978, 0.15, B3[2], null);
  P.line([[2.3, 0], [2.3, 1]], 0.13, INK, null);
  for (const x of [2.85, 3.25, 3.65, 4.05]) {
    P.line([[x, 0], [x, 1]], 0.075, INK, null);
  }
  P.rect(4.5, 0, 4.978, 1, LOW, null);
  P.line([[4.5, 0], [4.5, 1]], 0.12, INK, null);

  /* THE RIM, from the top of it round: hide that a glove has polished, a band
   * where the top is when the wheels are straight, and a seam inside */
  P.view(ART.grip);
  P.rect(0, 0, 11.85, 1, MID, 'matte');
  P.rect(0, 0.32, 11.85, 0.8, LOW, null);
  P.rect(0, 0.05, 11.85, 0.15, '#6d6380', null);
  seam(P, [[0.7, 0.62], [4, 0.62], [8, 0.62], [11.1, 0.62]], 0.055, B3[0]);
  for (const x of [2.05, 3.9, 7.95, 9.8]) {
    P.line([[x, 0], [x, 1]], 0.13, INK, null);
  }
  for (const [x0, x1] of [[0, 0.42], [11.43, 11.85]]) {
    P.rect(x0, 0, x1, 1, INKS.yellow[0], 'matte');
    P.rect(x0, 0.32, x1, 0.8, INKS.yellow[1], null);
    P.rect(x0, 0.05, x1, 0.16, INKS.yellow[2], null);
  }
  for (const x of [0.42, 11.43]) {
    P.line([[x, 0], [x, 1]], 0.13, INK, null);
  }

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
  P.rect(0, 0, 17.27, 1, B3[0], 'matte');
  P.rect(0, 0, 17.27, 0.26, B3[1], null);
  P.rect(0, 0.76, 17.27, 1, B3[1], null);
  P.rect(0, 0.56, 17.27, 0.64, B3[2], null);
  P.rect(5, 0, 12.2, 1, MID, 'matte');
  P.rect(5, 0, 12.2, 0.3, LOW, null);
  P.rect(5, 0.56, 12.2, 0.66, EDGE, null);
  for (const x of [5, 6.6, 8.6, 10.6, 12.2]) {
    P.line([[x, 0], [x, 1]], 0.26, INK, null);
  }

  const flat = {
    ink: INK, low: LOW, mid: MID, base: BASE, top: TOP, edge: EDGE,
    body: A3[0], bodylo: A3[1], accent: B3[0], accentlo: B3[1], cream: CREAM, creamlo: SHADED,
    red: INKS.red[0], yellow: INKS.yellow[0], mint: INKS.mint[0], steel: '#b9b4c4', steello: '#7e788c', trim: shade(L.trim ?? 0x2b2735, 0),
  };
  const lit = {
    steel: 'paint', body: 'paint', accent: 'paint', red: 'paint',
  };
  P.view(ART.flat);
  PLAIN.forEach((n, i) => P.rect(i / PLAIN.length, 0, (i + 1) / PLAIN.length + 0.002, 1, flat[n], lit[n] || 'matte'));
  return P.texture(8);
}
