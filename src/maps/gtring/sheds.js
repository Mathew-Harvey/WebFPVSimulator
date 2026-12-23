/*
 * sheds.js: what makes a big plain box a building somebody uses. A hall by a
 * race track is a hundred metres of sheet with nothing on it from the air,
 * and from the road it was the same: here all four of its walls get a foot,
 * a stripe, doors that roll up, doors for people with a lamp over them,
 * windows high up, vents, pipes down from the gutter, and beside it what is
 * always beside one: crates, pallets, drums, a van backed up to a door.
 *
 * Nothing here is one more thing to draw. It all goes into the fabric of the
 * square it stands in (./fabric.js), and what is small goes into what is
 * drawn near the camera and never on Low.
 *
 * It throws its own dice, one lot to a building from where it stands, so a
 * door more on one hall moves nobody on the bank at the next corner.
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

import { rng } from '../northpole/frame.js';
import { pointAt } from './course.js';
import { Frame } from './kit.js';
import {
  camper, clear, parkedCar, tent,
} from './places.js';

const WHITE = 0xf2eee6;
const STEEL = 0x9aa0ac;
const DARK = 0x33313d;
const HUES = [0xd9372f, 0x24407e, 0x1f8f86, 0xf4b92f, 0xf08a3c, 0x6d4bb0, 0x9cc43c];
const LONG = ['webfpv', 'ring', 'grid', 'one', 'two'];
const SMALL = ['tengu', 'shiden', 'raiko', 'okami', 'bolt', 'hoshi', 'kitsune', 'ringS'];

const mul = (c, k) => {
  const f = (s) => Math.max(0, Math.min(255, Math.round(((c >> s) & 255) * k)));
  return (f(16) << 16) | (f(8) << 8) | f(0);
};

/* Dice for a thing at a place: the same ones every time it is built. */
export function dice(x, z) {
  return rng(((Math.round(x * 4) * 73856093) ^ (Math.round(z * 4) * 19349663)) >>> 0);
}

/* A wall of a frame's box as a frame of its own: u along it, the wall at
 * v = 0 and whoever looks at it on the side where v is less. */
function side(F, L, v0, v1, n) {
  if (n === 'f') {
    return [F.to(0, v0), L];
  }
  if (n === 'b') {
    return [F.to(0, v1, 0, Math.PI), L];
  }
  return [F.to(n === 'r' ? L : -L, (v0 + v1) / 2, 0, n === 'r' ? Math.PI / 2 : -Math.PI / 2), (v1 - v0) / 2];
}

/* A door that rolls up, in a frame, with its number over it. */
function rolling(G, u, w, h, c, up) {
  G.box(DARK, u - w / 2 - 0.22, u + w / 2 + 0.22, -0.12, 0, 0, h + 0.24, { bare: 'b' });
  const foot = up ? h * 0.62 : 0.02;
  G.quad(c, [u + w / 2, foot, -0.14], [u - w / 2, foot, -0.14], [u - w / 2, h, -0.14], [u + w / 2, h, -0.14], 'shutter');
  if (up) {
    /* rolled part way: dark inside, with a crate and a shelf to see */
    G.quad(0x211f2b, [u + w / 2, 0.02, -0.13], [u - w / 2, 0.02, -0.13], [u - w / 2, foot, -0.13], [u + w / 2, foot, -0.13]);
    G.box(0xb98a56, u - w * 0.36, u - w * 0.1, -0.16, -0.13, 0.02, 0.85, { bare: 'b' });
    G.box(0x4f6f9e, u + w * 0.12, u + w * 0.3, -0.16, -0.13, 0.02, 1.25, { bare: 'b' });
  }
  G.dress(() => {
    G.box(0xf4b92f, u - w / 2 - 0.5, u - w / 2 - 0.32, -0.5, -0.32, 0, 0.95, {});
    G.box(0xf4b92f, u + w / 2 + 0.32, u + w / 2 + 0.5, -0.5, -0.32, 0, 0.95, {});
    G.box(WHITE, u - 0.45, u + 0.45, -0.16, -0.12, h + 0.34, h + 0.98, { bare: 'b' });
  });
}

/* A door for people: a step, a lamp, a little roof over it. */
function wicket(G, u, c) {
  G.box(WHITE, u - 0.62, u + 0.62, -0.07, 0, 0, 2.22, { bare: 'b' });
  G.quad(c, [u + 0.48, 0.05, -0.09], [u - 0.48, 0.05, -0.09], [u - 0.48, 2.1, -0.09], [u + 0.48, 2.1, -0.09], 'boards');
  G.box(mul(c, 0.8), u - 0.85, u + 0.85, -0.95, 0, 2.42, 2.52, { under: true, bare: 'b' });
  G.dress(() => {
    G.box(0xa9a5a6, u - 0.9, u + 0.9, -0.9, 0, -0.2, 0.05, { bare: 'b' });
    G.quad(0xffefc4, [u + 0.16, 2.62, -0.12], [u - 0.16, 2.62, -0.12], [u - 0.16, 2.86, -0.12], [u + 0.16, 2.86, -0.12], 'lamp');
    G.quad(0xb9d4e4, [u + 0.26, 1.35, -0.1], [u - 0.26, 1.35, -0.1], [u - 0.26, 1.9, -0.1], [u + 0.26, 1.9, -0.1]);
  });
}

/* A row of panes in a white frame, as wide as is asked. */
function lights(G, u, y, w, h) {
  G.box(WHITE, u - w / 2 - 0.12, u + w / 2 + 0.12, -0.07, 0, y - 0.14, y + h + 0.12, { bare: 'b' });
  G.quad(0x2f4a72, [u + w / 2, y, -0.09], [u - w / 2, y, -0.09], [u - w / 2, y + h, -0.09], [u + w / 2, y + h, -0.09]);
  const n = Math.max(1, Math.round(w / 1.3));
  /* the sky in the top of each, and the bars between them */
  G.quad(0x8fb6d6, [u + w / 2, y + h * 0.5, -0.1], [u - w / 2, y + h * 0.66, -0.1], [u - w / 2, y + h, -0.1], [u + w / 2, y + h, -0.1]);
  for (let i = 1; i < n; i += 1) {
    const a = u - w / 2 + (w * i) / n;
    G.quad(WHITE, [a + 0.05, y, -0.12], [a - 0.05, y, -0.12], [a - 0.05, y + h, -0.12], [a + 0.05, y + h, -0.12]);
  }
}

function louvre(G, u, y, w, h) {
  G.box(0x6a6f7c, u - w / 2, u + w / 2, -0.12, 0, y, y + h, { bare: 'b' });
  G.dress(() => {
    for (let q = 0.12; q < h - 0.1; q += 0.24) {
      G.quad(0x3a3e4a, [u + w / 2 - 0.1, y + q, -0.14], [u - w / 2 + 0.1, y + q, -0.14], [u - w / 2 + 0.1, y + q + 0.1, -0.14], [u + w / 2 - 0.1, y + q + 0.1, -0.14]);
    }
  });
}

/* ONE OF ITS WALLS. `n` which: f the front, b the back, l and r its ends. */
export function wallOf(Y, G, W, n, o, R, hue) {
  const { H } = o;
  const f = Math.min(o.f, 0);
  const near = Math.abs(o.near ?? 0) < 140;
  /* its foot, darker, as a wall gets; and a stripe right round it */
  G.box(mul(o.wall, 0.62), -W - 0.05, W + 0.05, -0.07, 0, f, 0.55, { bare: 'b' });
  const y = Math.min(H - 0.75, Math.max(3.3, Math.min(5.2, H * 0.6)));
  if (H > 3.6) {
    G.quad(hue, [W, y, -0.03], [-W, y, -0.03], [-W, y + Math.min(0.6, H * 0.09), -0.03], [W, y + Math.min(0.6, H * 0.09), -0.03]);
  }
  const high = H - y - 1.2;
  const bays = Math.max(1, Math.round((2 * W) / 6.6));
  const w = (2 * W) / bays;
  for (let k = 0; k < bays; k += 1) {
    const u = -W + (k + 0.5) * w;
    /* windows high up, over the stripe, where there is room */
    for (let q = y + 0.85; high > 0.9 && k % 4 !== 3 && q < Math.max(y + 1, H - 3); q += 2.9) {
      lights(G, u, q, w * 0.78, Math.min(1.5, high - 0.1));
    }
    if (k) {
      /* a rib or a pipe between the bays */
      G.box(mul(o.wall, k % 3 ? 0.86 : 0.5), u - w / 2 - 0.09, u - w / 2 + 0.09, -0.13, 0, f, H, { bare: 'bt' });
    }
    if (n === 'f' && o.glass) {
      G.quad(0xffffff, [u + w / 2 - 0.12, 0.25, -0.1], [u - w / 2 + 0.12, 0.25, -0.1], [u - w / 2 + 0.12, o.glass, -0.1], [u + w / 2 - 0.12, o.glass, -0.1], 'glass');
      continue;
    }
    const q = (k + (n === 'f' ? 1 : 0) + Math.floor(R.next() * 2)) % 5;
    const tall = Math.min(y - 0.5, 4.1);
    if (tall < 2.5) {
      if (k % 2 === 0 && H > 2.4) {
        lights(G, u, 1, w * 0.5, 0.95);
      }
    } else if (q === 0 || q === 3) {
      rolling(G, u, Math.min(w - 1.3, 4.6), tall, q ? hue : WHITE, R.chance(0.3));
    } else if (q === 1) {
      wicket(G, u - w * 0.22, hue);
      lights(G, u + w * 0.2, 1.05, w * 0.36, 1.2);
    } else if (q === 2) {
      lights(G, u, 1.05, w * 0.7, 1.25);
    } else {
      louvre(G, u - w * 0.2, 1.4, 1.5, 1.2);
      G.dress(() => crates(G, u + w * 0.12, -1.1, R));
    }
  }
  /* a board on a long one */
  if ((n === 'f' || n === 'b') && W > 14 && H > 5 && y > 3.4) {
    const bw = Math.min(13, W * 0.9);
    const bh = bw / 13;
    const by = H - bh / 2 - 0.35;
    G.box(0x24365f, -bw / 2 - 0.2, bw / 2 + 0.2, -0.2, 0, by - bh / 2 - 0.12, by + bh / 2 + 0.12, { bare: 'b' });
    Y.board(G, 0, by, -0.22, bw, bh, o.word || LONG[Math.floor(R.next() * LONG.length)]);
  } else if (W > 4 && H > 4.4 && near) {
    Y.board(G, W * 0.45, y - 0.55, -0.16, 3.4, 0.85, SMALL[Math.floor(R.next() * SMALL.length)]);
  }
}

/*
 * THE WALLS OF A HALL. `o`: L half its length, v0 v1 its front and back, f
 * how far down its walls go, H how high, wall its colour, hue the colour of
 * its stripe and its doors, `glass` a height of glass along the foot of the
 * front, `front` false leaves the front to whoever calls, `word` a print.
 */
export function works(Y, F, o) {
  const { L, v0, v1 } = o;
  const m = F.at(0, 0, (v0 + v1) / 2);
  const R = dice(m[0], m[2]);
  const hue = o.hue ?? HUES[Math.floor(R.next() * HUES.length)];
  for (const n of ['f', 'b', 'l', 'r']) {
    if (n === 'f' && o.front === false) {
      continue;
    }
    const [G, W] = side(F, L, v0, v1, n);
    if (W < 1.6) {
      continue;
    }
    wallOf(Y, G, W, n, o, R, hue);
  }
  /* on the roof of a flat one: air plant in a row and a pipe between */
  if (o.solar) {
    sunPanels(F, -L + 2, L - 2, v0 + 2, v1 - 2, o.flat || o.H);
  } else if (o.flat) {
    const n = Math.max(1, Math.round(L / 9));
    for (let i = 0; i < n; i += 1) {
      const u = -L + ((i + 0.5) * 2 * L) / n + R.range(-1, 1);
      const v = v0 + (v1 - v0) * (i % 2 ? 0.66 : 0.4);
      const y = o.flat;
      F.box(0xc3c7cd, u - 1.5, u + 1.5, v - 1, v + 1, y, y + 1.35, { k: 'sheet', topK: 'plain' });
      F.dress(() => {
        F.lathe([0x4a4f5c, 0x2c2f39], u, v, [[0.7, y + 1.35], [0.7, y + 1.55], [0, y + 1.5]], 10);
        F.box(STEEL, u + 1.5, u + (2 * L) / n - 1.5, v - 0.15, v + 0.15, y + 0.3, y + 0.6, {});
      });
    }
  }
  return R;
}

/* ROWS OF PANELS that make power of the sun, dark blue in white frames,
 * tilted, over an oblong of a roof or a bank: `up` how high the roof is, or
 * what says how high the ground is at a place. */
export function sunPanels(F, u0, u1, v0, v1, up) {
  const n = Math.max(1, Math.floor((v1 - v0) / 3.6));
  const m = Math.max(1, Math.round((u1 - u0) / 14));
  const e = (u1 - u0) / m;
  for (let j = 0; j < n; j += 1) {
    const v = v0 + ((v1 - v0) * (j + 0.2)) / n;
    for (let i = 0; i < m; i += 1) {
      const a = u0 + i * e + 0.5;
      const b = u0 + (i + 1) * e - 0.5;
      const y = typeof up === 'number' ? up : up((a + b) / 2, v);
      F.quad(0x2b4c86, [b, y + 0.35, v], [a, y + 0.35, v], [a, y + 1.25, v + 2], [b, y + 1.25, v + 2], 'glass');
      F.quad(0x5b6170, [a, y, v + 2.02], [b, y, v + 2.02], [b, y + 1.25, v + 2.02], [a, y + 1.25, v + 2.02], 'mesh');
    }
  }
}

/* CRATES, a pallet or two and drums, in a heap against a wall. */
export function crates(G, u, v, R) {
  const wood = [0xb98a56, 0xa87a4a, 0xc79a66];
  G.box(0x9a7a54, u - 1.3, u + 1.3, v - 0.6, v + 0.6, 0, 0.16, {});
  G.box(wood[Math.floor(R.next() * 3)], u - 1.2, u - 0.05, v - 0.55, v + 0.5, 0.16, 1.15, { k: 'boards' });
  G.box(wood[Math.floor(R.next() * 3)], u + 0.05, u + 1.1, v - 0.5, v + 0.5, 0.16, 0.95, { k: 'boards' });
  if (R.chance(0.5)) {
    G.box(HUES[Math.floor(R.next() * 7)], u - 0.7, u + 0.3, v - 0.45, v + 0.45, 1.15, 1.85, { k: 'boards' });
  }
  for (let q = 0; q < 2; q += 1) {
    const c = HUES[Math.floor(R.next() * 7)];
    G.lathe([c, WHITE, c, mul(c, 1.1)], u + 1.65 + q * 0.7, v + (q ? 0.2 : -0.1), [[0.3, 0], [0.31, 0.4], [0.31, 0.52], [0.3, 0.9], [0, 0.9]], 9);
  }
}

/* A VAN: its nose to +u, doors at its back. Solid. */
export function van(F, c) {
  F.box(c, -2.6, 1.7, -0.98, 0.98, 0.42, 2.35, {});
  F.box(c, 1.7, 2.7, -0.95, 0.95, 0.42, 1.35, {});
  F.quad(0x26304a, [2.35, 1.35, 0.9], [2.35, 1.35, -0.9], [1.7, 2.2, -0.9], [1.7, 2.2, 0.9]);
  for (const s of [-1, 1]) {
    const q = [[1.65, 1.35, s], [0.75, 1.35, s], [0.75, 2.05, s], [1.55, 2.05, s]];
    F.quad(0x26304a, ...(s < 0 ? q : [q[1], q[0], q[3], q[2]]));
  }
  F.box(DARK, -2.3, 2.45, -0.9, 0.9, 0.04, 0.42, { bare: 't' });
  F.rod('van', [-1.7, 1.35, 0], [1.6, 1.2, 0], 1.0);
}

/* A SHIPPING BOX, ribbed, end doors and all; `n` of them on top of each
 * other. */
export function container(F, c, R, n = 1) {
  for (let k = 0; k < n; k += 1) {
    const hue = k ? HUES[Math.floor(R.next() * 7)] : c;
    const y = k * 2.6;
    F.box(hue, -3.05, 3.05, -1.22, 1.22, y + 0.02, y + 2.58, { k: 'shutter', topK: 'sheet' });
    for (const u of [-3.07, 2.95]) {
      F.box(mul(hue, 0.7), u, u + 0.12, -1.25, 1.25, y, y + 2.6, { bare: 'tb' });
    }
  }
  F.solid(-3.05, 3.05, -1.22, 1.22, 0, n * 2.6, 'container');
}

/* ------------------------------------------------------------------ */
/* Houses with a country to them                                       */
/* ------------------------------------------------------------------ */

/*
 * TIMBER on a wall from y0 to y1: a sill and a head, posts, and a brace at
 * each end that leans in. `rise` carries it on up a gable. `G` is the wall's
 * own frame, W half its length.
 */
function timbers(G, W, y0, y1, rise, c) {
  const flat = (a, b, w) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const p = [(-(b[1] - a[1]) / l) * w * 0.5, ((b[0] - a[0]) / l) * w * 0.5];
    G.quad(c, [b[0] - p[0], b[1] - p[1], -0.06], [a[0] - p[0], a[1] - p[1], -0.06], [a[0] + p[0], a[1] + p[1], -0.06], [b[0] + p[0], b[1] + p[1], -0.06]);
  };
  flat([-W, y0 + 0.12], [W, y0 + 0.12], 0.26);
  flat([-W, y1 - 0.12], [W, y1 - 0.12], 0.26);
  const n = Math.max(2, Math.round((2 * W) / 1.9));
  for (let k = 0; k <= n; k += 1) {
    const u = -W + 0.12 + ((2 * W - 0.24) * k) / n;
    flat([u, y0], [u, y1], 0.2);
  }
  const e = (2 * W - 0.24) / n;
  for (const s of [-1, 1]) {
    flat([s * (W - 0.12), y0 + 0.2], [s * (W - 0.12 - e), y1 - 0.2], 0.18);
  }
  if (rise) {
    for (const h of [0.34, 0.68]) {
      const w = W * (1 - h);
      flat([-w, y1 + rise * h], [w, y1 + rise * h], 0.2);
    }
    flat([0, y1], [0, y1 + rise * 0.95], 0.2);
    for (const s of [-1, 1]) {
      flat([s * (W - 0.1), y1 + 0.06], [0, y1 + rise - 0.06], 0.26);
      flat([s * W * 0.5, y1], [s * W * 0.5, y1 + rise * 0.46], 0.18);
      flat([s * W * 0.62, y1 + 0.1], [s * W * 0.2, y1 + rise * 0.66], 0.16);
    }
  }
}

/*
 * A HOUSE OF THE HILLS: a ground floor in stone or plaster, one over it, a
 * steep roof of slate with little roofs let into it, a chimney, shutters in
 * a colour and flowers under the windows. `timber` puts the black beams on
 * it. Its gable is to the road when it was seen end on.
 */
export function lodge(Y, t, F, cut, o = {}) {
  const R = dice(t.x, t.z);
  const turned = t.across > t.along * 1.15;
  const wide = Math.min(cut[1] - cut[0], 26);
  const v = cut[0] + wide / 2;
  const S = turned ? F.to(0, v, 0, Math.PI / 2) : F.to(0, v);
  const L = Math.min(turned ? wide / 2 : t.along, 13);
  const D = Math.min(turned ? t.along : wide / 2, 6.4);
  const f = Math.min(-0.8, F.lo - 0.6);
  const wall = o.wall ?? [0xf6efe0, 0xf3e6cc, 0xf0ece4][Math.floor(R.next() * 3)];
  const beam = o.beam ?? 0x3b2c2a;
  const roof = o.roof ?? [0x4a4e5e, 0x565a68, 0x424656][Math.floor(R.next() * 3)];
  const hue = o.hue ?? [0x2f7f68, 0xb8392f, 0x2d5fa8, 0x7a4a3a][Math.floor(R.next() * 4)];
  const g = 2.9;
  const H = g + 2.7;
  const rise = D * (o.steep ?? 1.02);
  S.box(o.stone ? 0xb9ac98 : wall, -L, L, -D, D, f, g, { k: o.stone ? 'stone' : 'plain', bare: 't' });
  S.box(wall, -L - 0.18, L + 0.18, -D - 0.18, D + 0.18, g, H, { bare: 't', under: true, low: beam });
  S.solid(-L, L, -D, D, f, H, 'house');
  S.gable(roof, wall, -L - 0.18, L + 0.18, -D - 0.18, D + 0.18, H, rise, { k: 'tile', lip: 0.7, solid: 'house roof' });
  S.box(0xa99684, L * 0.4, L * 0.4 + 0.8, 0.5, 1.3, H + rise * 0.6, H + rise + 1, { k: 'stone' });
  for (const n of ['f', 'b', 'l', 'r']) {
    const [G, W] = side(S, L, -D, D, n);
    const U = side(S, L + 0.18, -D - 0.18, D + 0.18, n)[0];
    if (o.timber) {
      timbers(U, W + 0.18, g, H, n === 'l' || n === 'r' ? rise : 0, beam);
    }
    const m = Math.max(1, Math.round((2 * W) / 3.8));
    for (let k = 0; k < m; k += 1) {
      const u = -W + ((k + 0.5) * 2 * W) / m;
      for (const [Q, y] of [[G, 0.95], [U, g + 0.72]]) {
        if (Q === G && n === 'f' && k === Math.floor(m / 2)) {
          wicket(G, u, hue);
          continue;
        }
        Q.box(WHITE, u - 0.62, u + 0.62, -0.08, 0, y - 0.08, y + 1.36, { bare: 'b' });
        Y.pane(Q, u, y, -0.1, 1.05, 1.25, 'f', R.chance(0.3));
        for (const s of [-1, 1]) {
          Q.quad(hue, [u + s * 0.94 + 0.27, y - 0.04, -0.09], [u + s * 0.94 - 0.27, y - 0.04, -0.09], [u + s * 0.94 - 0.27, y + 1.3, -0.09], [u + s * 0.94 + 0.27, y + 1.3, -0.09], 'shutter');
        }
        if (Q === U) {
          Q.dress(() => {
            Q.box(0x7a4a3a, u - 0.6, u + 0.6, -0.34, -0.06, y - 0.3, y - 0.1, { bare: 'b' });
            for (let q = 0; q < 4; q += 1) {
              const a = u - 0.45 + q * 0.3;
              const c = [0xd6342c, 0xf08a9a, 0xf4b92f][Math.floor(R.next() * 3)];
              Q.box(c, a - 0.13, a + 0.13, -0.36, -0.1, y - 0.12, y + 0.08, { bare: 'b' });
            }
          });
        }
      }
    }
    /* a pane up in the gable */
    if (n === 'l' || n === 'r') {
      U.box(WHITE, -0.55, 0.55, -0.1, 0, H + rise * 0.22, H + rise * 0.22 + 1.2, { bare: 'b' });
      Y.pane(U, 0, H + rise * 0.22 + 0.1, -0.12, 0.9, 1, 'f', true);
    }
  }
  /* little roofs let into the big one, on both its sides */
  const m = Math.max(1, Math.round(L / 3.4));
  for (let k = 0; k < m; k += 1) {
    const u = -L + ((k + 0.5) * 2 * L) / m;
    for (const s of [0, Math.PI]) {
      const Q = S.to(s ? -u : u, 0, 0, s);
      const z = -D * 0.66;
      const y = H + rise * 0.3;
      Q.box(o.timber ? beam : wall, u - 0.75, u + 0.75, z, -D * 0.2, y, y + 1.25, { bare: 'bt' });
      Y.pane(Q, u, y + 0.2, z - 0.02, 1, 0.9, 'f', R.chance(0.4));
      Q.gable(roof, wall, u - 0.75, u + 0.75, z, -D * 0.1, y + 1.25, 0.7, { k: 'plain', across: true, lip: 0.22 });
    }
  }
  if (o.sign) {
    const [G, W] = side(S, L, -D, D, turned ? 'l' : 'f');
    G.box(beam, -Math.min(3.1, W * 0.7), Math.min(3.1, W * 0.7), -0.26, -0.18, g - 0.52, g + 0.42, {});
    Y.board(G, 0, g - 0.05, -0.28, Math.min(6, W * 1.3), Math.min(0.8, W * 0.2), o.sign);
  }
  return { S, L, D };
}

/*
 * A CHALET of dark boards: a stone foot, a wide low roof far out over a
 * balcony, shutters, tables under parasols before it. Its gable looks at the
 * road from where F stands.
 */
export function chalet(Y, F, k = 1) {
  const R = dice(F.x, F.z);
  const W = 4.6 * k;
  const D = 5 * k;
  const H = 5.2;
  const wood = [0x8a5a3a, 0x7a4c34, 0x9a6a42][Math.floor(R.next() * 3)];
  const dark = mul(wood, 0.62);
  const roof = [0x5a5f6e, 0x6e4a3e, 0x4f5a58][Math.floor(R.next() * 3)];
  F.box(0xc0b4a2, -W, W, -D, D, -2.2, 2.3, { k: 'stone', bare: 't' });
  F.box(wood, -W - 0.15, W + 0.15, -D - 0.15, D + 0.15, 2.3, H, { k: 'boards', bare: 't', under: true, low: dark });
  F.solid(-W, W, -D, D, -2.2, H, 'chalet');
  F.gable(roof, wood, -W - 0.15, W + 0.15, -D - 0.15, D + 0.15, H, W * 0.52, { k: 'sheet', across: true, lip: 1.5, wallK: 'boards', solid: 'chalet roof' });
  /* the balcony, the length of its front, with flowers on the rail */
  F.box(dark, -W - 0.3, W + 0.3, -D - 1.5, -D - 0.15, 2.35, 2.52, { under: true });
  F.box(mul(wood, 1.12), -W - 0.3, W + 0.3, -D - 1.55, -D - 1.42, 2.55, 3.4, { k: 'boards' });
  F.solid(-W - 0.3, W + 0.3, -D - 1.55, -D - 0.15, 2.3, 3.4, 'chalet balcony');
  for (const u of [-W, W]) {
    F.box(dark, u - 0.12, u + 0.12, -D - 1.5, -D - 1.26, -1.6, H + 0.2, { bare: 't' });
  }
  F.dress(() => {
    for (let u = -W; u < W; u += 0.5) {
      F.box([0xd6342c, 0xf08a9a, 0xf0ece4][Math.floor(R.next() * 3)], u, u + 0.42, -D - 1.72, -D - 1.5, 3.3, 3.56, {});
    }
  });
  for (const u of [-W * 0.55, W * 0.55]) {
    for (const [y, v] of [[0.75, -D], [3.2, -D - 0.15]]) {
      F.box(WHITE, u - 0.7, u + 0.7, v - 0.07, v, y - 0.08, y + 1.3, { bare: 'b' });
      Y.pane(F, u, y, v - 0.09, 1.2, 1.2, 'f', R.chance(0.5));
      for (const s of [-1, 1]) {
        F.quad(0xb8392f, [u + s * 1.02 + 0.28, y - 0.05, v - 0.06], [u + s * 1.02 - 0.28, y - 0.05, v - 0.06], [u + s * 1.02 - 0.28, y + 1.26, v - 0.06], [u + s * 1.02 + 0.28, y + 1.26, v - 0.06], 'shutter');
      }
    }
  }
  const G = F.to(0, -D);
  wicket(G, 0, 0xb8392f);
  for (const n of ['l', 'r', 'b']) {
    const [Q, w] = side(F, W + 0.15, -D - 0.15, D + 0.15, n);
    for (const u of [-w * 0.5, w * 0.5]) {
      Q.box(WHITE, u - 0.6, u + 0.6, -0.07, 0, 3.1, 4.4, { bare: 'b' });
      Y.pane(Q, u, 3.2, -0.09, 1, 1.1, 'f', false);
    }
  }
  /* tables out in front, and whoever is at them */
  for (const u of [-W * 0.7, W * 0.7]) {
    const p = F.at(u, 0, -D - 4);
    const T = F.to(u, -D - 4);
    T.y = Y.foot(p[0], p[2]);
    parasol(T, HUES[Math.floor(R.next() * 7)]);
    Y.person(T, -1.2, 0, 0.3, false);
    Y.person(T, 1.2, 0, -0.2, false);
  }
}

/* A table under a parasol. */
export function parasol(F, c) {
  F.lathe(0xd8c7a8, 0, 0, [[0.62, 0.72], [0.62, 0.78], [0, 0.78]], 8);
  F.box(DARK, -0.05, 0.05, -0.05, 0.05, 0, 2.5, { bare: 't' });
  F.lathe(c, 0, 0, [[1.45, 2.05], [0, 2.65]], 8, 'awning');
  F.lathe(mul(c, 0.6), 0, 0, [[0, 2.6], [1.45, 2.03]], 8);
  F.solid(-0.2, 0.2, -0.2, 0.2, 0, 2.5, 'parasol');
}

/*
 * A flat place behind the wall for a thing `r` across, `side` of the road at
 * s and no nearer than d: its frame, looking at the road, or null. It walks
 * out from the wall, and along it, until it finds one.
 */
export function plot(Y, s, sg, d, r, o = {}) {
  const { C } = Y;
  const p = {};
  for (let q = 0; q < 7; q += 1) {
    const e = s + (q % 2 ? -1 : 1) * Math.ceil(q / 2) * (o.step ?? 14);
    const i = Math.floor((((e % C.length) + C.length) % C.length) / C.step) % C.n;
    for (let k = 0; k < 6; k += 1) {
      const a = C.edge[sg < 0 ? 0 : 1][i] + d + r + k * 4;
      pointAt(e, sg * a, p);
      if (!Y.tools.free(p.x, p.z, r) || clear(C, p.x, p.z) < r + 1 || (!o.wood && Y.wooded(p.x, p.z))) {
        continue;
      }
      const h = [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].map(([x, z]) => Y.foot(p.x + x, p.z + z));
      const lo = Math.min(...h);
      const hi = Math.max(...h);
      if (hi - lo > (o.slope ?? 1.6)) {
        continue;
      }
      const F = new Frame(Y.B, p.x, p.z, p.hx * sg, p.hz * sg, o.high ? hi : (lo + hi) / 2);
      F.lo = lo - F.y;
      F.hi = hi - F.y;
      Y.B.plots.push({ x: p.x, z: p.z, hx: p.hx, hz: p.hz, a: r + 1, c: r + 1 });
      return F;
    }
  }
  return null;
}

/*
 * A CAMP of people who came to watch, `len` metres along a bank: tents and
 * vans in two rows with their awnings to the road, sheets hung on the rail
 * with a name painted on, flags on long poles, chairs, a crate or two, and
 * them. Only where the bank lets a tent stand; the wood is kept off it.
 */
export function encamp(Y, s, sg, len) {
  const { C } = Y;
  const p = {};
  const side = sg < 0 ? 0 : 1;
  const at = (e) => Math.floor((((e % C.length) + C.length) % C.length) / C.step) % C.n;
  pointAt(s, 0, p);
  const R = dice(p.x + sg, p.z);
  const place = (e, d) => {
    pointAt(e, sg * (C.edge[side][at(e)] + d), p);
    return Y.foot(p.x, p.z);
  };
  for (let u = -len / 2; u < len / 2; u += 6) {
    for (const d of [3, 9, 15, 21]) {
      place(s + u, d);
      Y.B.clear.push([p.x, p.z]);
    }
  }
  for (let row = 0; row < 3; row += 1) {
    for (let u = -len / 2 + 3; u < len / 2; u += row === 2 ? 7.6 : 6.4) {
      const e = s + u + R.range(-0.8, 0.8);
      const y = place(e, 6.4 + row * 6.6 + R.range(-0.5, 0.5));
      const [x, z] = [p.x, p.z];
      if (clear(C, x, z) < 4 || !Y.tools.free(x, z, 2.6) || Math.abs(Y.foot(x + 2, z) - y) > 1.1 || Math.abs(Y.foot(x, z + 2) - y) > 1.1) {
        continue;
      }
      const F = new Frame(Y.B, x, z, p.hx * sg, p.hz * sg, y);
      const G = F.to(0, 0, 0, R.range(-0.16, 0.16));
      const c = HUES[Math.floor(R.next() * 7)];
      const q = R.next();
      if (row === 2 ? q < 0.5 : q < 0.24) {
        camper(G, c, true);
      } else if (row === 2) {
        parkedCar(G, [0xd6342c, 0xf0ece4, 0x2d3f6e, 0x4a86c8, 0x2f7f68, 0xe8b23a][Math.floor(R.next() * 6)]);
      } else {
        tent(G, c, R.chance(0.5));
      }
      Y.B.plots.push({ x, z, hx: p.hx, hz: p.hz, a: 3, c: 2.4 });
      F.dress(() => {
        for (const o of [-1.4, 0.2]) {
          F.box(HUES[Math.floor(R.next() * 7)], o, o + 0.5, -3.3, -2.9, 0.2, 0.5, {});
          F.box(DARK, o, o + 0.5, -2.92, -2.86, 0.2, 0.95, {});
        }
        F.box(0x3f78b4, 0.9, 1.5, -3.2, -2.8, 0, 0.42, { top: WHITE });
      });
      Y.person(F, R.range(-1.6, 1.6), 0, -3.7, R.chance(0.3));
      if (row < 2 && R.chance(0.5)) {
        Y.person(F, R.range(-2, 2), 0, -4.3, R.chance(0.5));
      }
      if (R.chance(0.3)) {
        Y.flag(F, 2.4, 0, 1.4, 6.4, Y.tools.teams[Math.floor(R.next() * 8)]);
      }
    }
  }
  /* sheets on the fence, where the wall is a rail to hang one on */
  for (let u = -len / 2; u < len / 2; u += 11) {
    const e = (o) => C.edge[sg > 0 ? 1 : 0][Math.floor((((s + u + o) % C.length) + C.length) % C.length / C.step) % C.n];
    if (Math.abs(e(3) - e(-3)) > 1.2) {
      continue;
    }
    const y = place(s + u, 1.25);
    const F = new Frame(Y.B, p.x, p.z, p.hx * sg, p.hz * sg, y);
    const w = 1.7;
    F.box(WHITE, -w - 0.12, w + 0.12, -0.03, 0.03, 0.95, 2.05, {});
    for (const o of [-w, w]) {
      F.box(STEEL, o - 0.04, o + 0.04, 0.03, 0.11, -0.4, 2.2, {});
    }
    F.solid(-w, w, -0.05, 0.05, 0.9, 2.1, 'banner');
    Y.board(F, 0, 1.5, -0.05, 2 * w, 0.95, SMALL[Math.floor(R.next() * SMALL.length)]);
  }
}
