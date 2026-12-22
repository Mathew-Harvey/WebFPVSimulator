/*
 * cars-drift.js: the two drift cars as they are seen: a profile each for
 * ./body.js to loft, the drawing that goes on it for ./paint.js, and the
 * liveries. Their physics is ./specs-drift.js, by the same id; the axles
 * here are that file's, so a wheel stands where its tyre pushes.
 *
 * Two cars you can tell apart at eighty metres in smoke. THE SIX is a square
 * shouldered coupe of 1990, long flat bonnet, upright glass, four round
 * lamps, a wing on the boot. THE COUPE is short, round and fat at the hips,
 * with its glass set back and a big wing on two posts. Both are our own
 * drawings of a kind of car and carry nobody's badge.
 *
 * A LIVERY IS TWO FLATS AND ONE SHAPE, drawn big. It is read at speed,
 * sideways, through smoke: a shape a metre across is read and a decal is not.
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
import { DRIFT_CARS } from './specs-drift.js';

const INK = '#17131f';
const GLASS = '#1f2b49';
const GLASS_LIT = '#5f86b8';
const GLASS_SKY = '#a8cbe0';

const hex = (v) => shade(v, 0);

/* ------------------------------------------------------------------ *
 * THE SHAPES A LIVERY IS MADE OF
 * ------------------------------------------------------------------ */

/* A band across the car, leaning forward: x at the ground, width, lean. */
function slash(P, x, w, lean, colour, y0 = 0, y1 = 1.5) {
  P.fill([[x, y0], [x + w, y0], [x + w + lean * (y1 - y0), y1], [x + lean * (y1 - y0), y1]], colour);
}

/* A torn edge, as a brush leaves it: everything under or behind it. */
const TEAR = [0, 0.13, 0.02, 0.2, 0.05, 0.09, 0.24, 0.03, 0.15, 0.06, 0.28, 0.1, 0.02, 0.17, 0.05];
function tear(P, x0, x1, y, high, colour, down = -1) {
  const n = TEAR.length - 1;
  const A = [];
  for (let i = 0; i <= n; i += 1) {
    A.push([x0 + ((x1 - x0) * i) / n, y - down * TEAR[i] * high]);
  }
  P.fill([...A, [x1, y + down * 2], [x0, y + down * 2]], colour);
}

function petal(P, x, y, r, a, colour) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const at = (u, v) => [x + (u * c - v * s) * r, y + (u * s + v * c) * r];
  P.fill((g) => {
    g.moveTo(...at(-1, 0));
    g.quadraticCurveTo(...at(-0.4, 0.85), ...at(0.85, 0.42));
    g.lineTo(...at(0.62, 0));
    g.lineTo(...at(0.85, -0.42));
    g.quadraticCurveTo(...at(-0.4, -0.85), ...at(-1, 0));
  }, colour);
}

function blossom(P, x, y, r, colour, heart) {
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    petal(P, x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.52, a, colour);
  }
  P.disc(x, y, r * 0.17, heart);
}

/* Licks of flame running back from x, each a hook. */
function flames(P, x, y, w, h, colour, dir = -1, n = 4) {
  for (let i = 0; i < n; i += 1) {
    const yy = y + (h * i) / n;
    const l = w * (0.62 + 0.38 * TEAR[(i * 3 + 2) % TEAR.length] * 5);
    const t = h / n;
    P.fill((g) => {
      g.moveTo(x, yy - t * 0.2);
      g.quadraticCurveTo(x + dir * l * 0.5, yy - t * 0.5, x + dir * l, yy + t * 0.9);
      g.quadraticCurveTo(x + dir * l * 0.55, yy + t * 0.35, x + dir * l * 0.4, yy + t * 0.75);
      g.quadraticCurveTo(x + dir * l * 0.2, yy + t * 1.1, x, yy + t * 1.1);
    }, colour);
  }
}

/* The number on the door: a cream disc, ink round it. */
function roundel(P, x, y, r, num) {
  P.disc(x, y, r, '#f6f1e4');
  P.ring(x, y, r, 0.018);
  P.text(String(num), x, y - r * 0.04, r * 1.36, INK, { skew: -0.12 });
}

const sideName = (P, L, x, y, size, colour, ink = 0.012) => P.text('WEBFPV', x, y, size, colour, { ink });

/* ------------------------------------------------------------------ *
 * THE LIVERIES
 * ------------------------------------------------------------------ */

const SIX = [
  {
    name: 'Blossom', body: 0xf4efe6, accent: 0xef6f9a, trim: 0x2a2438, wheel: 0xefe9dd, smoke: 0xffffff, num: 7,
    side(P, B, L) {
      tear(P, 0.95, -2.5, 0.62, 0.55, hex(0xef6f9a));
      tear(P, 0.4, -2.5, 0.42, 0.42, hex(0x9a3f73));
      blossom(P, -1.62, 0.79, 0.19, '#fff3f2', '#e8a43c');
      blossom(P, -0.98, 0.6, 0.12, '#ffd3dd', '#e8a43c');
      petal(P, 0.62, 0.75, 0.06, 0.6, hex(0xef6f9a));
      petal(P, 0.86, 0.62, 0.05, 2, hex(0xef6f9a));
      petal(P, 1.62, 0.72, 0.045, 1.1, hex(0xef6f9a));
      roundel(P, -0.24, 0.66, 0.165, L.num);
      sideName(P, L, -0.1, 0.32, 0.13, '#fff3f2');
    },
    top(P) {
      P.fill([[2.4, -0.2], [0.3, 0.55], [0.3, 1.1], [2.4, 1.1]], hex(0xef6f9a));
      P.fill([[2.4, 0.25], [0.3, 0.78], [0.3, 1.1], [2.4, 1.1]], hex(0x9a3f73));
      blossom(P, 1.3, -0.24, 0.26, hex(0xef6f9a), '#e8a43c');
      petal(P, 0.95, -0.55, 0.08, 1, hex(0xef6f9a));
      petal(P, 1.7, -0.5, 0.07, 2.4, hex(0xef6f9a));
      P.fill([[-1.3, 0.2], [-2.5, -0.5], [-2.5, 1.1], [-1.3, 1.1]], hex(0xef6f9a));
      P.fill([[0.1, 0.12], [-1.05, -0.3], [-1.05, 1.1], [0.1, 1.1]], hex(0xef6f9a));
      blossom(P, -0.52, 0.28, 0.24, '#fff3f2', '#e8a43c');
    },
    front(P) { P.fill([[0.2, 0], [0.5, 1], [1.1, 1], [1.1, 0]], hex(0xef6f9a)); },
    rear(P) { P.rect(-1.1, 0, 1.1, 0.62, hex(0xef6f9a)); },
  },
  {
    name: 'Night fire', body: 0x2b3563, accent: 0xf2a33a, trim: 0x201c2c, wheel: 0xe0a02e, num: 86,
    side(P, B, L) {
      flames(P, 1.95, 0.24, 2.5, 0.5, hex(0xd8472f), -1, 4);
      flames(P, 1.95, 0.27, 1.9, 0.42, hex(0xf2a33a), -1, 4);
      flames(P, 1.95, 0.31, 1.15, 0.32, hex(0xffe08a), -1, 3);
      roundel(P, -0.36, 0.7, 0.165, L.num);
      sideName(P, L, -0.1, 0.31, 0.12, '#fff3d6');
    },
    top(P) {
      for (const s of [1, -1]) {
        for (const [w, c] of [[1.5, 0xd8472f], [1.1, 0xf2a33a], [0.62, 0xffe08a]]) {
          for (let i = 0; i < 4; i += 1) {
            const z = s * (0.09 + i * 0.2);
            const l = w * (0.7 + 0.3 * ((i * 7) % 3) / 2);
            P.fill((g) => {
              g.moveTo(2.4, z - 0.11);
              g.quadraticCurveTo(2.1 - l * 0.4, z - 0.15 * s, 2.1 - l, z + s * 0.05);
              g.quadraticCurveTo(2.1 - l * 0.4, z + 0.05 * s, 2.4, z + 0.11);
            }, hex(c));
          }
        }
      }
      P.text('86', -0.52, 0, 0.5, hex(0xf2a33a), { turn: Math.PI / 2, ink: 0.02 });
    },
    front(P) { P.rect(-1.1, 0, 1.1, 0.5, hex(0xd8472f)); },
  },
  {
    name: 'Mint', body: 0x7fd3b4, accent: 0xf4efe6, trim: 0x25333a, wheel: 0xf4efe6, num: 21,
    side(P, B, L) {
      P.rect(-2.5, 0, 2.5, 0.47, hex(0xf4efe6));
      slash(P, -1.15, 0.34, 0.55, hex(0x24505a));
      slash(P, -0.72, 0.12, 0.55, hex(0xef6f9a));
      slash(P, -1.9, 0.16, 0.55, hex(0xf4efe6));
      P.rect(-2.5, 0.465, 2.5, 0.49, INK, 'matte');
      roundel(P, 0.12, 0.72, 0.15, L.num);
      sideName(P, L, 0.3, 0.33, 0.14, hex(0x24505a), 0);
    },
    top(P) {
      P.rect(0.3, -0.42, 2.5, 0.42, hex(0xf4efe6));
      P.rect(0.3, -0.3, 2.5, 0.3, hex(0x24505a));
      P.rect(0.3, -0.05, 2.5, 0.05, hex(0xef6f9a));
      P.rect(-1.1, -0.3, 0.1, 0.3, hex(0x24505a));
      P.rect(-1.1, -0.05, 0.1, 0.05, hex(0xef6f9a));
      P.rect(-2.5, -0.3, -1.4, 0.3, hex(0x24505a));
    },
    front(P) { P.rect(-1.1, 0, 1.1, 0.47, hex(0xf4efe6)); },
    rear(P) { P.rect(-1.1, 0, 1.1, 0.47, hex(0xf4efe6)); },
  },
  {
    name: 'Gunmetal', body: 0x6d7284, accent: 0xe2473a, trim: 0x23202c, wheel: 0xd9dbe2, num: 33,
    side(P, B, L) {
      tear(P, 2.2, -2.5, 0.42, 0.3, hex(0x2c2b3a));
      slash(P, 0.62, 0.1, 0.5, hex(0xe2473a));
      slash(P, 0.45, 0.06, 0.5, hex(0xe2473a));
      slash(P, -2.05, 0.42, 0.5, hex(0xe2473a));
      roundel(P, -0.3, 0.7, 0.16, L.num);
      sideName(P, L, -0.2, 0.31, 0.12, '#f6f1e4');
    },
    top(P) {
      P.rect(0.3, -0.5, 2.5, -0.38, hex(0xe2473a));
      P.fill([[2.5, -0.3], [0.3, -0.3], [0.3, 0.3], [2.5, 0.3]], hex(0x2c2b3a));
      P.rect(-1.1, -0.5, 0.1, -0.38, hex(0xe2473a));
      P.rect(-2.5, -0.5, -1.4, -0.38, hex(0xe2473a));
    },
    front(P) { P.rect(-1.1, 0, 1.1, 0.42, hex(0x2c2b3a)); },
    rear(P) { P.rect(-1.1, 0, 1.1, 0.42, hex(0x2c2b3a)); },
  },
];

const COUPE = [
  {
    name: 'Kingfisher', body: 0x2f77d0, accent: 0xff8a2b, trim: 0x1f2234, wheel: 0xf3efe6, num: 11,
    side(P, B, L) {
      P.fill([[2.4, 0], [-2.5, 0], [-2.5, 0.98], [-1.7, 0.9], [-0.7, 0.42], [2.4, 0.36]], hex(0xff8a2b));
      P.fill([[2.4, 0], [-2.5, 0], [-2.5, 0.72], [-1.5, 0.66], [-0.55, 0.33], [2.4, 0.29]], hex(0x1c2b58));
      P.line([[2.4, 0.375], [-0.7, 0.435], [-1.7, 0.915], [-2.5, 0.995]], 0.02, '#f6f1e4', 'paint');
      roundel(P, -0.02, 0.68, 0.16, L.num);
      sideName(P, L, -0.12, 0.29, 0.12, '#fff');
    },
    top(P) {
      P.fill([[2.5, -1.1], [2.5, 1.1], [1.75, 0.3], [0.4, 0.12], [0.4, -0.12], [1.75, -0.3]], hex(0xff8a2b));
      P.rect(-1.2, -0.12, 0.2, 0.12, hex(0xff8a2b));
      P.fill([[-1.4, 0.12], [-1.4, -0.12], [-2.5, -0.8], [-2.5, 0.8]], hex(0xff8a2b));
    },
    front(P) { P.rect(-1.1, 0, 1.1, 1, hex(0xff8a2b)); },
    rear(P) { P.rect(-1.1, 0, 1.1, 0.6, hex(0x1c2b58)); },
  },
  {
    name: 'Hornet', body: 0xf5c022, accent: 0x231f2e, trim: 0x231f2e, wheel: 0x3a3646, num: 5,
    side(P, B, L) {
      tear(P, 1.7, -2.5, 0.38, 0.5, hex(0x231f2e));
      slash(P, -1.95, 0.24, 0.6, hex(0x231f2e));
      slash(P, -1.55, 0.14, 0.6, hex(0x231f2e));
      roundel(P, 0.05, 0.7, 0.16, L.num);
      sideName(P, L, -0.15, 0.31, 0.13, hex(0xf5c022), 0);
    },
    top(P) {
      for (let i = 0; i < 3; i += 1) {
        const x = 0.75 + i * 0.42;
        P.fill([[x, -1.1], [x + 0.2, -1.1], [x + 0.62, 0], [x + 0.2, 1.1], [x, 1.1], [x + 0.42, 0]], hex(0x231f2e));
      }
      P.rect(-1.2, -1.1, 0.1, 1.1, hex(0x231f2e));
      P.text('5', -0.5, 0, 0.62, hex(0xf5c022), { turn: Math.PI / 2 });
    },
    rear(P) { P.rect(-1.1, 0, 1.1, 0.5, hex(0x231f2e)); },
  },
  {
    name: 'Red sun', body: 0xf4efe6, accent: 0xdc3a35, trim: 0x2a2438, wheel: 0xdc3a35, num: 1,
    side(P, B, L) {
      P.disc(-1.38, 0.62, 0.78, hex(0xdc3a35));
      P.ring(-1.38, 0.62, 0.86, 0.045, hex(0xdc3a35), 'paint');
      P.rect(-2.5, 0, 2.5, 0.3, hex(0x2a2438));
      roundel(P, 0.1, 0.68, 0.16, L.num);
      sideName(P, L, -0.1, 0.25, 0.085, '#f6f1e4', 0);
    },
    top(P) {
      P.disc(1.25, 0, 0.56, hex(0xdc3a35));
      P.ring(1.25, 0, 0.66, 0.05, hex(0xdc3a35), 'paint');
      P.rect(-1.2, -0.5, 0.1, 0.5, hex(0xdc3a35));
    },
    rear(P) { P.rect(-1.1, 0, 1.1, 0.5, hex(0x2a2438)); },
  },
  {
    name: 'Violet storm', body: 0x5b3f9e, accent: 0x6fe3c0, trim: 0x221b34, wheel: 0x6fe3c0, num: 64,
    side(P, B, L) {
      const bolt = [[2.4, 0.62], [0.95, 0.5], [1.12, 0.66], [-0.7, 0.44], [-0.42, 0.68], [-2.5, 0.42], [-2.5, 0.56], [-0.62, 0.86], [-0.9, 0.62], [0.72, 0.8], [0.55, 0.62], [2.4, 0.7]];
      P.fill(bolt.map((q) => [q[0], q[1] - 0.03]), hex(0x2a1f52));
      P.fill(bolt, hex(0x6fe3c0));
      roundel(P, 0.02, 0.68, 0.16, L.num);
      sideName(P, L, -0.1, 0.3, 0.13, hex(0x6fe3c0), 0);
    },
    top(P) {
      P.fill([[2.5, 0.3], [1.5, -0.1], [1.7, 0.14], [0.3, -0.42], [0.3, -0.24], [1.4, 0.3], [1.2, 0.06], [2.5, 0.6]], hex(0x6fe3c0));
      P.rect(-1.2, -0.44, 0.1, -0.3, hex(0x6fe3c0));
      P.rect(-1.2, -0.24, 0.1, -0.18, hex(0x6fe3c0));
    },
    rear(P) { P.rect(-1.1, 0, 1.1, 0.46, hex(0x221b34)); },
  },
];

/* ------------------------------------------------------------------ *
 * WHAT BOTH CARS HAVE
 * ------------------------------------------------------------------ */

/* A pane: the glass, the sky's reflection leaning across it, the frame. */
function pane(P, Q, lines = []) {
  P.fill(Q, GLASS, 'glass');
  const g = P.c;
  g.save();
  P.path(g, Q, true);
  g.clip();
  for (const [A, c] of lines) {
    P.path(g, A, true);
    g.fillStyle = c;
    g.fill();
  }
  g.restore();
  P.line(Q, 0.034, INK, 'matte', true);
}

/* Who is driving: a helmet's shape behind the glass, no more. */
function helmet(P, x, y, r, turned) {
  P.disc(x, y, r, '#3a4870', null);
  P.rect(x - r * 0.8, y - r * 1.5, x + r * 0.8, y - r * 0.7, '#3a4870', null);
  if (turned) {
    P.rect(x + r * 0.15, y - r * 0.32, x + r * 0.98, y + r * 0.3, '#0f1526', null);
  } else {
    P.rect(x - r * 0.75, y - r * 0.35, x + r * 0.75, y + r * 0.28, '#0f1526', null);
  }
}

/* A round lamp seen face on. */
function roundLamp(P, x, y, r, colour, kind, rim = '#c9c6d0') {
  P.disc(x, y, r + 0.02, INK, 'matte');
  P.disc(x, y, r, rim);
  P.disc(x, y, r * 0.8, colour, kind);
  P.disc(x - r * 0.2, y + r * 0.22, r * 0.24, '#ffffff', kind);
}

const gap = (P, A, w = 0.017) => P.line(A, w);

/* A line laid along the flank at a share of its height. */
const along = (f, x0, x1, k, n = 12) => {
  const A = [];
  for (let i = 0; i <= n; i += 1) {
    const x = x0 + ((x1 - x0) * i) / n;
    A.push([x, f.sill(x) + (f.belt(x) - f.sill(x)) * k]);
  }
  return A;
};

function flankOf(P, B, L, f, o, W) {
  /* the flares, a shade down, and the pen round them */
  for (const w of [B.axleF, B.axleR]) {
    const r = B.archR;
    P.line((g) => g.arc(w, B.wheelY, r + 0.052, 0, Math.PI), 0.105, W.flare ?? o.dark, null);
    P.line((g) => g.arc(w, B.wheelY, r + 0.09, 0.05, Math.PI - 0.05), 0.012, o.light, null);
    P.ring(w, B.wheelY, r + 0.112, 0.016);
    P.ring(w, B.wheelY, r + 0.004, 0.024);
    /* the bolts that hold them */
    for (let i = 1; i < 7; i += 1) {
      const t = (i / 7) * Math.PI;
      P.disc(w + Math.cos(t) * (r + 0.078), B.wheelY + Math.sin(t) * (r + 0.078), 0.009, INK, 'matte');
    }
  }
  /* the shuts: door, wings, bumpers */
  const d = W.door;
  gap(P, [[d[0], f.belt(d[0]) - 0.01], [d[0] + 0.015, 0.46], [d[0] - 0.05, f.sill(0) + 0.09], [d[1] + 0.1, f.sill(0) + 0.09], [d[1], 0.44], [d[1] - 0.02, f.belt(d[1]) - 0.01]]);
  gap(P, [[W.bumperF, f.belt(W.bumperF) - 0.2], [W.bumperF - 0.02, 0.42]]);
  gap(P, [[W.bumperR, f.belt(W.bumperR) - 0.16], [W.bumperR + 0.02, 0.36]]);
  P.rect(d[1] + 0.05, 0.705, d[1] + 0.2, 0.74, INK, 'matte');
  P.rect(d[1] + 0.06, 0.72, d[1] + 0.19, 0.738, o.light);
  /* the sill's shadow and the road's dirt on it */
  P.line(along(f, B.axleR + B.archR + 0.05, B.axleF - B.archR - 0.05, 0.075), 0.02);
  gap(P, along(f, B.tail, B.nose, 1, 60), 0.024);
}

/* ------------------------------------------------------------------ *
 * THE SIX
 * ------------------------------------------------------------------ */
const six = DRIFT_CARS.r32;
const sixF = six.wheelbase * (1 - six.frontShare);
const sixR = -six.wheelbase * six.frontShare;

const SIX_BODY = {
  id: 'r32', nose: sixF + 0.86, tail: sixR - 0.94, axleF: sixF, axleR: sixR, wheelY: 0.32, archR: 0.372, floor: 0.17,
  half: [[-2.33, 0.735], [-2.26, 0.785], [-1.9, 0.838], [-1.38, 0.85], [-0.6, 0.838], [0.4, 0.835], [1.2, 0.84], [1.7, 0.822], [1.92, 0.795], [2.02, 0.76], [2.09, 0.7]],
  belt: [[-2.33, 0.885], [-2.1, 0.925], [-1.5, 0.94], [-0.5, 0.905], [0.5, 0.885], [1.2, 0.815], [1.8, 0.735], [2.09, 0.665]],
  crown: [[-2.33, 0.012], [-1.4, 0.022], [0.6, 0.05], [1.5, 0.05], [2.09, 0.022]],
  sill: [[-2.33, 0.27], [-1.9, 0.2], [0, 0.155], [1.6, 0.145], [2.09, 0.135]],
  cabin: [[-1.72, 0.7], [-1.2, 0.745], [0, 0.765], [0.66, 0.735]],
  roof: [[-1.72, 0.9], [-1.62, 0.955], [-1.05, 1.235], [-0.9, 1.275], [-0.4, 1.298], [-0.06, 1.285], [0.06, 1.25], [0.6, 0.905], [0.66, 0.87]],
  roofFront: 0, roofBack: -0.98, tumble: 0.42, bow: 0.1, crease: 0.7, swell: 0.032, flare: 0.09, flareW: 0.105,
  mirror: [0.38, 0.945, 0.8],
  wheel: { r: 0.318, width: 0.255, rim: 0.235, spokes: 6, dish: 0.075, spokeW: 0.036 },
  liveries: SIX,
  art: {
    side(P, B, L, f, dir, o) {
      const y0 = (x) => f.belt(x) + 0.034;
      const y1 = (x) => f.roof(x) - 0.048;
      const lines = [
        [[[0.3, 0.8], [0.02, 0.8], [-0.32, 1.4], [-0.04, 1.4]], GLASS_LIT],
        [[[-0.06, 0.8], [-0.12, 0.8], [-0.46, 1.4], [-0.4, 1.4]], GLASS_SKY],
        [[[-0.86, 0.8], [-1.1, 0.8], [-1.4, 1.4], [-1.16, 1.4]], GLASS_LIT],
      ];
      const front = [[0.44, y0(0.44)], [0.02, y1(-0.02)], [-0.3, y1(-0.3)], [-0.58, y1(-0.58)], [-0.64, y0(-0.64)]];
      const back = [[-0.76, y0(-0.76)], [-0.7, y1(-0.7)], [-0.9, y1(-0.9) - 0.01], [-1.04, y1(-1.04) - 0.03], [-1.26, y0(-1.26)]];
      pane(P, front, lines);
      helmet(P, -0.3, 1.075, 0.1, true);
      P.line(front, 0.034, INK, 'matte', true);
      pane(P, back, lines);
      flankOf(P, B, L, f, o, { door: [0.6, -0.66], bumperF: 1.72, bumperR: -1.95 });
      /* lamps turning the corners, the side repeater, the vent behind the wheel */
      P.rect(1.86, 0.545, 2.2, 0.655, INK, 'matte');
      P.rect(1.885, 0.562, 2.2, 0.64, '#fff1c8', 'lamp');
      P.rect(1.7, 0.555, 1.8, 0.6, INK, 'matte');
      P.rect(1.712, 0.565, 1.79, 0.59, '#ff9d2e', 'lamp');
      P.rect(-2.4, 0.64, -2.2, 0.8, INK, 'matte');
      P.rect(-2.4, 0.655, -2.22, 0.785, '#c9282a', 'tail');
      for (let i = 0; i < 3; i += 1) {
        P.fill([[0.79 - i * 0.055, 0.5], [0.765 - i * 0.055, 0.5], [0.72 - i * 0.055, 0.66], [0.745 - i * 0.055, 0.66]], INK, 'matte');
      }
      P.rect(-1.62, 0.77, -1.5, 0.88, INK, 'matte');
      P.rect(-1.606, 0.784, -1.514, 0.866, o.dark);
    },
    top(P, B, L, f, o) {
      /* the bonnet's shuts, its two ridges, its vents */
      gap(P, [[1.98, -0.7], [0.68, -0.72]]);
      gap(P, [[1.98, 0.7], [0.68, 0.72]]);
      gap(P, [[1.98, -0.72], [2.02, -0.3], [2.03, 0.3], [1.98, 0.72]]);
      for (const s of [1, -1]) {
        P.line([[1.95, s * 0.36], [0.75, s * 0.44]], 0.02, o.light, null);
        P.line([[1.95, s * 0.385], [0.75, s * 0.465]], 0.02, INK, null);
        for (let i = 0; i < 4; i += 1) {
          P.rect(1.3 - i * 0.075, s * 0.12, 1.265 - i * 0.075, s * 0.33, INK, 'matte');
        }
        P.disc(1.86, s * 0.56, 0.018, '#c9c6d0');
      }
      P.rect(0.6, -0.72, 0.7, 0.72, INK, 'matte');
      /* the windscreen and the back glass, with the pillars left in paint */
      const front = [[0.63, -0.66], [0.6, 0], [0.63, 0.66], [0.05, 0.545], [0.075, 0], [0.05, -0.545]];
      pane(P, front, [
        [[[0.7, -0.6], [0.7, -0.24], [0, -0.02], [0, -0.38]], GLASS_LIT],
        [[[0.7, -0.17], [0.7, -0.09], [0, 0.13], [0, 0.05]], GLASS_SKY],
      ]);
      P.disc(0.26, 0.34, 0.12, '#3a4870', null);
      P.rect(0.21, 0.26, 0.29, 0.42, '#0f1526', null);
      P.line(front, 0.034, INK, 'matte', true);
      P.rect(0.05, -0.56, 0.17, 0.56, INK, 'matte');
      P.text('WEBFPV', 0.108, 0, 0.082, '#f6f1e4', { turn: -Math.PI / 2, skew: 0, wide: 1.25 });
      const back = [[-1.6, -0.62], [-1.62, 0], [-1.6, 0.62], [-1.06, 0.53], [-1.04, 0], [-1.06, -0.53]];
      pane(P, back, [[[[-1.7, 0.5], [-1.7, 0.16], [-1, -0.04], [-1, 0.3]], GLASS_LIT]]);
      for (let i = 0; i < 4; i += 1) {
        P.line([[-1.17 - i * 0.1, -0.5], [-1.17 - i * 0.1, 0.5]], 0.006, '#0f1526', null);
      }
      gap(P, [[0.02, -0.53], [-1.02, -0.52]]);
      gap(P, [[0.02, 0.53], [-1.02, 0.52]]);
      /* a hatch in the roof, and the boot */
      gap(P, [[-0.12, -0.2], [-0.12, 0.2], [-0.3, 0.2], [-0.3, -0.2], [-0.12, -0.2]], 0.014);
      gap(P, [[-1.74, -0.68], [-1.74, 0.68], [-2.24, 0.66], [-2.24, -0.66], [-1.74, -0.68]]);
    },
    front(P, B, L, f, o) {
      P.rect(-1.1, 0.5, 1.1, 0.68, INK, 'matte');
      for (const s of [1, -1]) {
        P.rect(s * 0.33, 0.522, s * 0.735, 0.655, '#3b3747', 'matte');
        roundLamp(P, s * 0.62, 0.588, 0.056, '#fff4d2', 'lamp');
        roundLamp(P, s * 0.445, 0.588, 0.05, '#ffe9a8', 'lamp');
      }
      for (let i = 0; i < 3; i += 1) {
        P.rect(-0.3, 0.54 + i * 0.036, 0.3, 0.553 + i * 0.036, '#6a6577', 'paint');
      }
      gap(P, [[-0.8, 0.49], [0.8, 0.49]], 0.02);
      /* the mouth, with the intercooler in it, and the two ducts */
      const mouth = [[-0.42, 0.2], [0.42, 0.2], [0.5, 0.26], [0.46, 0.43], [-0.46, 0.43], [-0.5, 0.26]];
      P.fill(mouth, '#0f0c16', 'matte');
      P.rect(-0.4, 0.235, 0.4, 0.375, '#8f8c9b');
      for (let i = 0; i < 5; i += 1) {
        P.rect(-0.4, 0.248 + i * 0.027, 0.4, 0.256 + i * 0.027, '#3d3949', 'matte');
      }
      P.rect(-0.44, 0.235, -0.37, 0.375, '#c5c2cd');
      P.rect(0.37, 0.235, 0.44, 0.375, '#c5c2cd');
      P.line(mouth, 0.024, INK, 'matte', true);
      for (const s of [1, -1]) {
        const duct = [[s * 0.56, 0.24], [s * 0.74, 0.27], [s * 0.76, 0.4], [s * 0.56, 0.41]];
        P.fill(duct, '#0f0c16', 'matte');
        P.line(duct, 0.02, INK, 'matte', true);
        P.rect(s * 0.58, 0.355, s * 0.735, 0.385, '#ff9d2e', 'lamp');
      }
      P.rect(-1.1, 0.13, 1.1, 0.16, INK, 'matte');
    },
    rear(P, B, L, f, o) {
      P.rect(-0.76, 0.63, 0.76, 0.82, INK, 'matte');
      P.rect(-0.3, 0.645, 0.3, 0.805, o.dark);
      P.text('WEBFPV', 0, 0.725, 0.09, '#f6f1e4', { skew: -0.12 });
      for (const s of [1, -1]) {
        roundLamp(P, s * 0.62, 0.725, 0.072, '#d8302c', 'tail', '#5a1a22');
        roundLamp(P, s * 0.43, 0.725, 0.062, '#d8302c', 'tail', '#5a1a22');
      }
      gap(P, [[-0.8, 0.6], [0.8, 0.6]], 0.02);
      P.rect(-0.27, 0.45, 0.27, 0.57, INK, 'matte');
      P.rect(-0.255, 0.463, 0.255, 0.557, '#f6f1e4');
      P.text(String(L.num).padStart(2, '0'), 0, 0.508, 0.085, INK, { skew: 0 });
      P.fill([[-0.62, 0.2], [0.62, 0.2], [0.54, 0.37], [-0.54, 0.37]], '#1c1826', 'matte');
      for (let i = -3; i <= 3; i += 1) {
        P.line([[i * 0.15, 0.22], [i * 0.14, 0.36]], 0.016, INK);
      }
    },
  },
  extras(S, { f }) {
    const B = SIX_BODY;
    skirts(S, B, f);
    splitter(S, B, f, 0.09);
    mirrors(S, ...B.mirror);
    /* a wing on the boot: two feet and a blade bent down at its ends */
    const x = B.tail + 0.14;
    blade(S, x, 1.13, 0.79, 0.24, 0.035, 0.1);
    for (const s of [1, -1]) {
      S.box('trim', [x - 0.05, 0.9, s * 0.56 - 0.02], [x + 0.09, 1.13, s * 0.56 + 0.02]);
      plate(S, [[x - 0.17, 1.04], [x + 0.1, 1.02], [x + 0.17, 1.11], [x + 0.13, 1.175], [x - 0.17, 1.2]], s * 0.8);
    }
    /* the pipe: it stands well out of the bumper, and its inside is soot and
     * not the bumper's own black, or its end is a white ring in the air */
    S.tube('steel', [B.tail - 0.13, 0.285, 0.5], [B.tail + 0.2, 0.255, 0.5], 0.058, 12);
    S.tube('soot', [B.tail - 0.132, 0.285, 0.5], [B.tail - 0.125, 0.285, 0.5], 0.043, 12);
    canards(S, B, f);
    /* the strap they drag it out of the gravel by */
    S.box('red', [B.nose + 0.05, 0.2, -0.3], [B.nose + 0.15, 0.225, -0.24]);
  },
};

/* ------------------------------------------------------------------ *
 * THE COUPE
 * ------------------------------------------------------------------ */
const cpe = DRIFT_CARS.e82;
const cpeF = cpe.wheelbase * (1 - cpe.frontShare);
const cpeR = -cpe.wheelbase * cpe.frontShare;

const COUPE_BODY = {
  id: 'e82', nose: cpeF + 0.76, tail: cpeR - 0.84, axleF: cpeF, axleR: cpeR, wheelY: 0.32, archR: 0.374, floor: 0.17,
  half: [[-2.22, 0.72], [-2.15, 0.785], [-1.9, 0.855], [-1.38, 0.885], [-0.7, 0.85], [0, 0.835], [0.7, 0.845], [1.28, 0.865], [1.7, 0.83], [1.9, 0.785], [1.98, 0.74], [2.04, 0.67]],
  belt: [[-2.22, 0.9], [-2.05, 0.965], [-1.6, 1.0], [-0.9, 0.975], [0, 0.945], [0.7, 0.92], [1.28, 0.865], [1.75, 0.765], [2.04, 0.66]],
  crown: [[-2.22, 0.02], [-1.4, 0.04], [0.6, 0.06], [1.4, 0.07], [2.04, 0.03]],
  sill: [[-2.22, 0.29], [-1.85, 0.21], [0, 0.155], [1.6, 0.145], [2.04, 0.14]],
  cabin: [[-1.78, 0.62], [-1.3, 0.73], [-0.3, 0.77], [0.6, 0.735]],
  roof: [[-1.78, 0.95], [-1.65, 1.02], [-1.15, 1.25], [-0.85, 1.335], [-0.45, 1.375], [-0.12, 1.36], [0.02, 1.315], [0.5, 0.985], [0.6, 0.915]],
  roofFront: -0.05, roofBack: -1.0, tumble: 0.42, bow: 0.2, bowR: 0.08, crease: 0.66, swell: 0.05, flare: 0.075, flareW: 0.11, tuck: 0.07,
  mirror: [0.3, 1, 0.8],
  wheel: { r: 0.318, width: 0.26, rim: 0.24, spokes: 5, dish: 0.055, spokeW: 0.05 },
  liveries: COUPE,
  art: {
    side(P, B, L, f, dir, o) {
      const y0 = (x) => f.belt(x) + 0.03;
      const y1 = (x) => f.roof(x) - 0.052;
      const lines = [
        [[[0.24, 0.8], [-0.06, 0.8], [-0.42, 1.45], [-0.12, 1.45]], GLASS_LIT],
        [[[-0.14, 0.8], [-0.2, 0.8], [-0.56, 1.45], [-0.5, 1.45]], GLASS_SKY],
        [[[-0.92, 0.8], [-1.2, 0.8], [-1.5, 1.45], [-1.22, 1.45]], GLASS_LIT],
      ];
      const front = [[0.36, y0(0.36)], [-0.02, y1(-0.05)], [-0.3, y1(-0.3)], [-0.62, y1(-0.62)], [-0.7, y0(-0.7)]];
      const back = [[-0.81, y0(-0.81)], [-0.74, y1(-0.74)], [-0.98, y1(-0.98)], [-1.16, y1(-1.16) - 0.02], [-1.34, y0(-1.34) + 0.05], [-1.38, y0(-1.38)]];
      pane(P, front, lines);
      helmet(P, -0.34, 1.13, 0.1, true);
      P.line(front, 0.034, INK, 'matte', true);
      pane(P, back, lines);
      flankOf(P, B, L, f, o, { door: [0.56, -0.74], bumperF: 1.72, bumperR: -1.9 });
      /* the lamps sweep back along the wing */
      const lamp = [[2.1, 0.56], [1.82, 0.585], [1.7, 0.7], [2.1, 0.665]];
      P.fill(lamp, '#fff1c8', 'lamp');
      P.line(lamp, 0.024, INK, 'matte', true);
      const tail = [[-2.3, 0.7], [-2.03, 0.72], [-1.98, 0.84], [-2.3, 0.86]];
      P.fill(tail, '#c9282a', 'tail');
      P.line(tail, 0.022, INK, 'matte', true);
      const vent = [[0.8, 0.5], [0.7, 0.5], [0.62, 0.7], [0.76, 0.68]];
      P.fill(vent, INK, 'matte');
      P.line([[0.72, 0.54], [0.67, 0.66]], 0.014, o.light);
      P.line([[0.55, 0.42], [-0.7, 0.4]], 0.016, INK, null);
      P.disc(-1.6, 0.86, 0.066, INK, 'matte');
      P.disc(-1.6, 0.86, 0.054, o.dark);
    },
    top(P, B, L, f, o) {
      for (const s of [1, -1]) {
        gap(P, [[1.96, s * 0.38], [1.7, s * 0.66], [0.66, s * 0.74]]);
        P.line([[1.96, s * 0.16], [0.75, s * 0.42]], 0.022, o.light, null);
        P.line([[1.96, s * 0.19], [0.75, s * 0.45]], 0.022, INK, null);
        const lamp = [[2.16, s * 0.42], [1.98, s * 0.36], [1.7, s * 0.72], [1.78, s * 0.86], [2.1, s * 0.76]];
        P.fill(lamp, '#fff1c8', 'lamp');
        P.line(lamp, 0.024, INK, 'matte', true);
        P.disc(1.9, s * 0.28, 0.018, '#c9c6d0');
      }
      /* one big duct out of the middle of the bonnet */
      const duct = [[1.42, -0.3], [1.42, 0.3], [1.16, 0.24], [1.16, -0.24]];
      P.fill(duct, '#0f0c16', 'matte');
      P.line(duct, 0.022, INK, 'matte', true);
      P.line([[1.29, -0.24], [1.29, 0.24]], 0.02, '#5b5669');
      P.rect(0.55, -0.72, 0.65, 0.72, INK, 'matte');
      const front = [[0.56, -0.65], [0.53, 0], [0.56, 0.65], [0.0, 0.54], [0.03, 0], [0.0, -0.54]];
      pane(P, front, [
        [[[0.62, -0.6], [0.62, -0.24], [-0.06, -0.02], [-0.06, -0.38]], GLASS_LIT],
        [[[0.62, -0.17], [0.62, -0.09], [-0.06, 0.13], [-0.06, 0.05]], GLASS_SKY],
      ]);
      P.disc(0.2, 0.34, 0.12, '#3a4870', null);
      P.rect(0.15, 0.26, 0.23, 0.42, '#0f1526', null);
      P.line(front, 0.034, INK, 'matte', true);
      P.rect(0.0, -0.555, 0.12, 0.555, INK, 'matte');
      P.text('WEBFPV', 0.058, 0, 0.082, '#f6f1e4', { turn: -Math.PI / 2, skew: 0, wide: 1.25 });
      const back = [[-1.64, -0.55], [-1.68, 0], [-1.64, 0.55], [-1.1, 0.51], [-1.07, 0], [-1.1, -0.51]];
      pane(P, back, [[[[-1.7, 0.45], [-1.7, 0.12], [-1, -0.06], [-1, 0.26]], GLASS_LIT]]);
      gap(P, [[-0.05, -0.52], [-1.06, -0.51]]);
      gap(P, [[-0.05, 0.52], [-1.06, 0.51]]);
      gap(P, [[-1.8, -0.66], [-1.8, 0.66]]);
      gap(P, [[-1.8, -0.66], [-2.15, -0.68]]);
      gap(P, [[-1.8, 0.66], [-2.15, 0.68]]);
    },
    front(P, B, L, f, o) {
      for (const s of [1, -1]) {
        const lamp = [[s * 0.34, 0.545], [s * 0.36, 0.64], [s * 0.9, 0.68], [s * 0.9, 0.56], [s * 0.62, 0.53]];
        P.fill(lamp, '#fff1c8', 'lamp');
        P.disc(s * 0.46, 0.592, 0.042, '#ffffff', 'lamp');
        P.ring(s * 0.46, 0.592, 0.046, 0.013);
        P.disc(s * 0.6, 0.596, 0.042, '#ffffff', 'lamp');
        P.ring(s * 0.6, 0.596, 0.046, 0.013);
        P.line(lamp, 0.024, INK, 'matte', true);
        const duct = [[s * 0.52, 0.2], [s * 0.8, 0.25], [s * 0.78, 0.42], [s * 0.5, 0.36]];
        P.fill(duct, '#0f0c16', 'matte');
        P.line(duct, 0.022, INK, 'matte', true);
        P.disc(s * 0.65, 0.31, 0.045, '#ffe9a8', 'lamp');
        P.ring(s * 0.65, 0.31, 0.045, 0.014);
      }
      /* one slot from lamp to lamp, with three teeth */
      const slot = [[-0.27, 0.53], [0.27, 0.53], [0.3, 0.575], [0.24, 0.615], [-0.24, 0.615], [-0.3, 0.575]];
      P.fill(slot, '#0f0c16', 'matte');
      for (const x of [-0.12, 0, 0.12]) {
        P.line([[x - 0.02, 0.535], [x + 0.02, 0.61]], 0.018, '#d8d6dd', 'paint');
      }
      P.line(slot, 0.022, INK, 'matte', true);
      const mouth = [[-0.4, 0.19], [0.4, 0.19], [0.44, 0.33], [0.32, 0.44], [-0.32, 0.44], [-0.44, 0.33]];
      P.fill(mouth, '#0f0c16', 'matte');
      P.rect(-0.36, 0.22, 0.36, 0.37, '#8f8c9b');
      for (let i = 0; i < 5; i += 1) {
        P.rect(-0.36, 0.233 + i * 0.028, 0.36, 0.241 + i * 0.028, '#3d3949', 'matte');
      }
      P.line(mouth, 0.024, INK, 'matte', true);
      gap(P, [[-0.34, 0.49], [0.34, 0.49]], 0.014);
    },
    rear(P, B, L, f, o) {
      for (const s of [1, -1]) {
        const lamp = [[s * 0.42, 0.72], [s * 0.42, 0.83], [s * 0.9, 0.86], [s * 0.9, 0.68], [s * 0.6, 0.68]];
        P.fill(lamp, '#c9282a', 'tail');
        P.line([[s * 0.46, 0.755], [s * 0.62, 0.72], [s * 0.86, 0.72]], 0.02, '#ff8a6a', 'tail');
        P.line([[s * 0.46, 0.8], [s * 0.86, 0.815]], 0.02, '#ff8a6a', 'tail');
        P.line(lamp, 0.026, INK, 'matte', true);
      }
      P.text('WEBFPV', 0, 0.8, 0.085, '#f6f1e4', { ink: 0.012 });
      gap(P, [[-0.42, 0.7], [-0.36, 0.64], [0.36, 0.64], [0.42, 0.7]], 0.02);
      P.rect(-0.27, 0.5, 0.27, 0.62, INK, 'matte');
      P.rect(-0.255, 0.513, 0.255, 0.607, '#f6f1e4');
      P.text(String(L.num).padStart(2, '0'), 0, 0.558, 0.085, INK, { skew: 0 });
      P.fill([[-0.6, 0.22], [0.6, 0.22], [0.5, 0.4], [-0.5, 0.4]], '#1c1826', 'matte');
      for (let i = -3; i <= 3; i += 1) {
        P.line([[i * 0.145, 0.24], [i * 0.13, 0.39]], 0.016, INK);
      }
    },
  },
  extras(S, { f }) {
    const B = COUPE_BODY;
    skirts(S, B, f);
    splitter(S, B, f, 0.1);
    mirrors(S, ...B.mirror);
    /* the big wing, on two posts through the boot */
    const x = B.tail + 0.02;
    blade(S, x, 1.42, 0.84, 0.3, 0.04, 0);
    for (const s of [1, -1]) {
      const a = [x + 0.3, 0.98, s * 0.34];
      S.box('trim', [-0.03, 0, -0.012], [0.09, 1, 0.012], (q) => [a[0] + q[0] - 0.32 * q[1], a[1] + (1.41 - a[1]) * q[1], a[2] + q[2]]);
      plate(S, [[x - 0.2, 1.4], [x - 0.06, 1.33], [x + 0.14, 1.34], [x + 0.2, 1.42], [x + 0.14, 1.475], [x - 0.2, 1.515]], s * 0.85);
    }
    for (const z of [-0.32, -0.42]) {
      S.tube('steel', [B.tail - 0.12, 0.3, z], [B.tail + 0.2, 0.28, z], 0.045, 12);
      S.tube('soot', [B.tail - 0.122, 0.3, z], [B.tail - 0.115, 0.3, z], 0.033, 12);
    }
    canards(S, B, f);
    S.box('red', [B.nose + 0.13, 0.2, 0.24], [B.nose + 0.23, 0.225, 0.3]);
  },
};

/* ------------------------------------------------------------------ *
 * WHAT IS BOLTED ON
 * ------------------------------------------------------------------ */

function skirts(S, B, f) {
  const x0 = B.axleR + B.archR + 0.03;
  const x1 = B.axleF - B.archR - 0.03;
  for (const s of [1, -1]) {
    const y = f.sill(0);
    const z = f.half(0);
    S.box({ x: 'ink', y: 'trim', z: 'trim' }, [x0, y - 0.055, s > 0 ? z - 0.1 : -z - 0.05], [x1, y + 0.05, s > 0 ? z + 0.05 : -z + 0.1]);
    S.box({ x: 'accent', y: 'accent', z: 'accent' }, [x0, y - 0.07, s > 0 ? z - 0.1 : -z - 0.075], [x1, y - 0.055, s > 0 ? z + 0.075 : -z + 0.1]);
  }
}

/* A lip under the nose that follows its bow. */
function splitter(S, B, f, out) {
  const y = f.sill(B.nose) - 0.01;
  const n = 14;
  const A = [];
  const C = [];
  for (let i = 0; i <= n; i += 1) {
    const u = (i / n) * 2 - 1;
    const z = u * (f.half(B.nose) + 0.1);
    const x = B.nose + (B.chin ?? 0.05) + B.bow * (1 - u * u) * 0.55 + out * (1 - 0.35 * u * u);
    A.push([x, y, z]);
    C.push([B.nose - 0.42, y, z * 1.06]);
  }
  const low = (P) => P.map((q) => [q[0], q[1] - 0.022, q[2]]);
  S.sheet('carbon', [C, A], false);
  S.sheet('accent', [A, low(A)], false);
  S.sheet('ink', [low(A), low(C)], false);
}

function mirrors(S, x, y, z) {
  for (const s of [1, -1]) {
    S.box('ink', [x - 0.02, y - 0.02, s > 0 ? z - 0.06 : -z - 0.03], [x + 0.03, y + 0.015, s > 0 ? z + 0.03 : -z + 0.06]);
    S.box({ x: 'body', y: 'body', z: 'body' }, [-0.05, -0.055, -0.09], [0.06, 0.055, 0.09],
      (q) => [x + q[0] * (1 - 0.5 * Math.abs(q[1]) / 0.055 * (q[0] > 0 ? 1 : 0)), y + 0.05 + q[1], s * (z + 0.1) + q[2]]);
    S.quad('glass', [x - 0.052, y, s * (z + 0.1) - 0.078], [x - 0.052, y, s * (z + 0.1) + 0.078], [x - 0.052, y + 0.1, s * (z + 0.1) + 0.078], [x - 0.052, y + 0.1, s * (z + 0.1) - 0.078]);
  }
}

/* A thin plate standing along the car, by its outline as seen from the
 * right. */
function plate(S, O, z, t = 0.009, paint = 'accent') {
  const n = O.length;
  const at = (i, k) => [O[i % n][0], O[i % n][1], z + k * t];
  for (let i = 1; i + 1 < n; i += 1) {
    S.tri(paint, at(0, 1), at(i, 1), at(i + 1, 1));
    S.tri(paint, at(0, -1), at(i + 1, -1), at(i, -1));
  }
  for (let i = 0; i < n; i += 1) {
    S.quad('ink', at(i, 1), at(i, -1), at(i + 1, -1), at(i + 1, 1));
  }
}

/* A wing's blade: a cambered section from tip to tip, `drop` down at them. */
function blade(S, x, y, half, chord, thick, drop) {
  const n = 12;
  const sec = [[-0.5, 0.16], [-0.25, 0.09], [0.1, 0.02], [0.42, 0], [0.5, 0.012], [0.42, 0.05], [0.1, 0.11], [-0.25, 0.16], [-0.5, 0.19]];
  const G = [];
  for (let i = 0; i <= n; i += 1) {
    const u = (i / n) * 2 - 1;
    const d = drop * Math.abs(u) ** 6;
    G.push(sec.map((q) => [x + q[0] * chord, y - d + q[1] * chord * (thick / 0.035), u * half]));
  }
  const top = G.map((r) => r.slice(3));
  const low = G.map((r) => r.slice(0, 4));
  S.sheet('accent', top, true);
  S.sheet('carbon', low, true);
  S.sheet('ink', G.map((r) => [r[8], r[0]]), true);
}

function canards(S, B, f) {
  for (const s of [1, -1]) {
    for (const [y, l] of [[0.3, 0.34], [0.42, 0.24]]) {
      const x = B.nose - 0.05;
      const z = f.half(x) - 0.045;
      const a = [x + 0.03, y - 0.03, s * (z - 0.03)];
      const b = [x - 0.02, y - 0.025, s * (z + 0.09)];
      const c = [x - l, y + 0.05, s * (z + 0.13)];
      const d = [x - l, y + 0.05, s * z];
      const up = (q) => [q[0], q[1] + 0.012, q[2]];
      if (s > 0) {
        S.quad('carbon', up(a), up(d), up(c), up(b));
        S.quad('ink', a, b, c, d);
        S.quad('accent', b, up(b), up(c), c);
      } else {
        S.quad('carbon', up(b), up(c), up(d), up(a));
        S.quad('ink', d, c, b, a);
        S.quad('accent', c, up(c), up(b), b);
      }
    }
  }
}

export const DRIFT_BODIES = { r32: SIX_BODY, e82: COUPE_BODY };

/* The body and the livery for a car, by its physics' id. */
export function bodyFor(id, livery = 0) {
  const B = DRIFT_BODIES[id] || SIX_BODY;
  const n = B.liveries.length;
  return { body: B, livery: B.liveries[((Math.round(livery) % n) + n) % n] };
}

/* The brushes and the bolted on parts, for the other cars of ./cars-gt3.js. */
export {
  along, blade, blossom, flames, gap, helmet, pane, petal, plate, roundLamp, slash, splitter, tear,
};
