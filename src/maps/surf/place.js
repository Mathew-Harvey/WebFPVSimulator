/*
 * place.js: Ryujin Point, everything on it that is not water. The wave runs in
 * from the sea (-x) and peels along +z toward the headland, so the headland
 * is where everybody stands: a long green cliff that bends round the end of
 * the wave, with a lighthouse on its point, a contest on its edge, and the
 * crowd along the rail. The beach and the town are where the wave dies, +x.
 *
 * The floor here is what is drawn (./index.js) and what a quad lands on. The
 * sea bed is deep and nobody sees it: a quad in the water is lost long before
 * it gets there (src/game/surf.js).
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

import { Pole, rng } from '../northpole/frame.js';
import { crowd } from '../downhill/build.js';
import { Shore, boulderSolid, roofSolid } from './shore.js';

export const BED = -14;

/* The headland's edge: the z of the cliff at x. */
export const POINT_X = -196;
export function cliffZ(x) {
  return 262 + 7 * Math.sin(x / 41 + 0.6) + 4 * Math.sin(x / 17 + 2) + Math.max(0, x - 60) * 0.12;
}
const smooth = (v, a, b) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/* The shore line's x at z. */
export function shoreX(z) {
  return 312 + 16 * Math.sin(z / 95) + 6 * Math.sin(z / 31 + 1);
}
const lump = (x, z, s, k) => Math.sin(x / s + k) * Math.sin(z / (s * 0.83) - k * 1.7);

/* THE FAR SIDE OF THE LAND. It stopped at the end of its grid, cut off square
 * with the sky under it, and the haze was put close to hide that. It is an
 * island, and goes down to the sea behind the hills as it does in front:
 * steep, with bays in it. */
function isle(x, z) {
  const e = Math.min(640 - x + 9 * Math.sin(z / 37 + 1), 476 - z + 8 * Math.sin(x / 33) + 4 * Math.sin(x / 13 + 2), z + 520 + 12 * Math.sin(x / 45));
  return smooth(e, 14, 74);
}

/* THE GROUND'S HEIGHT, before it is laid on its grid. */
function rise(x, z) {
  /* the headland: in from its edge, and in from its point */
  const back = 470 - z;
  const dz = z - cliffZ(x);
  const dx = x - POINT_X - 10 * Math.sin(z / 23);
  const d = Math.min(dz, dx * 0.8, back * 0.6 + 40);
  let h = BED;
  if (d > -9) {
    const rough = 1.4 * lump(x, z, 9, 0.7) + 0.7 * lump(x, z, 4.3, 2);
    const foot = smooth(d, -9, -2.2) * (BED * -1 - 0.4 + 0.8 * rough * 0.5);
    const face = smooth(d, -2.4 + 0.5 * rough, 3.2 + 0.4 * rough) * 15.5;
    const top = smooth(d, 3, 60) * 7 + smooth(d, 30, 150) * 14;
    const roll = d > 6 ? smooth(d, 6, 40) * (2.2 * lump(x, z, 38, 1.1) + 1.2 * lump(x, z, 21, 3)) : 0;
    h = BED + foot + face + top + roll;
  }
  /* the beach and the land behind it */
  const s = x - shoreX(z);
  if (s > -60) {
    const sand = s < 0 ? BED * smooth(-s, 0, 60) - 0.9 * smooth(-s, 0, 12) : 0.055 * s;
    const dune = smooth(s, 26, 60) * (3.4 + 1.3 * lump(x, z, 19, 0.4));
    const hill = smooth(s, 110, 300) * (52 + 24 * lump(x, z, 74, 1.9) + 10 * lump(x, z, 33, 0.2));
    h = Math.max(h, sand + dune + hill);
  }
  return BED + (h - BED) * isle(x, z);
}

/* A grid of heights over a box, and the floor off it: the same two triangles
 * a cell that are drawn. */
function grid(x0, x1, z0, z1, step) {
  const nx = Math.round((x1 - x0) / step) + 1;
  const nz = Math.round((z1 - z0) / step) + 1;
  const H = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      H[j * nx + i] = rise(x0 + i * step, z0 + j * step);
    }
  }
  return {
    x0, x1, z0, z1, step, nx, nz, H,
    at(x, z) {
      const u = (x - x0) / step;
      const v = (z - z0) / step;
      const i = Math.floor(u);
      const j = Math.floor(v);
      if (i < 0 || j < 0 || i >= nx - 1 || j >= nz - 1) {
        return BED;
      }
      const a = u - i;
      const b = v - j;
      const o = j * nx + i;
      const h00 = H[o];
      const h11 = H[o + nx + 1];
      return a > b
        ? h00 + (H[o + 1] - h00) * a + (h11 - H[o + 1]) * b
        : h00 + (h11 - H[o + nx]) * a + (H[o + nx] - h00) * b;
    },
  };
}

/* The contest stand, on the cliff over the end of the wave. */
export const STAND = { x: -18, z: 271, w: 15, d: 7 };
export const LIGHT = { x: -168, z: 292 };
export const TORII = { x: -118, z: 232 };
/* On the crest, where it stands beside the mountain from the wave. */
export const PAGODA = { x: -58, z: 326 };

export function buildPlace({ low = false } = {}) {
  const head = grid(-228, 300, 236, 476, 4);
  const shore = grid(248, 640, -520, 476, 8);
  const flats = [];
  const base = (x, z) => {
    const h = x < 292 || z > 236 ? head.at(x, z) : BED;
    return Math.max(h, shore.at(x, z));
  };
  /* LEVELLED PLACES: what is built stands on flat ground */
  const level = (x0, z0, x1, z1, y, soft = 5) => flats.push({ x0, z0, x1, z1, y, soft });
  const eased = (x, z, h) => {
    for (const f of flats) {
      const d = Math.max(f.x0 - x, x - f.x1, f.z0 - z, z - f.z1, 0);
      if (d < f.soft) {
        const k = 1 - smooth(d, 0, f.soft);
        h += (f.y - h) * k;
      }
    }
    return h;
  };
  const topY = 16.5;
  level(STAND.x - 14, STAND.z + 1, STAND.x + 14, STAND.z + 16, topY);
  level(LIGHT.x - 9, LIGHT.z - 9, LIGHT.x + 9, LIGHT.z + 9, 19.5, 9);
  const crest = Math.max(base(PAGODA.x, PAGODA.z), base(PAGODA.x, PAGODA.z - 9)) + 0.6;
  level(PAGODA.x - 8, PAGODA.z - 8, PAGODA.x + 8, PAGODA.z + 8, crest, 9);
  for (const g of [head, shore]) {
    for (let j = 0; j < g.nz; j += 1) {
      for (let i = 0; i < g.nx; i += 1) {
        const o = j * g.nx + i;
        g.H[o] = eased(g.x0 + i * g.step, g.z0 + j * g.step, g.H[o]);
      }
    }
  }
  const ground = {
    floor: base,
    grids: [head, shore],
    /* the way down at a place, and how steep: ./shore.js asks */
    down(x, z, r = 4) {
      const gx = (base(x + r, z) - base(x - r, z)) / (2 * r);
      const gz = (base(x, z + r) - base(x, z - r)) / (2 * r);
      const s = Math.sqrt(gx * gx + gz * gz);
      return s > 1e-5 ? [-gx / s, -gz / s, s] : [0, 0, 0];
    },
  };

  const B = new Pole();
  B.people = [];
  B.woods = [];
  B.rocks = [];
  B.panes = [];
  const R = rng(90210);
  /* what is drawn as a real coast's is: near one way, across the bay another */
  const S = new Shore(ground, B, { low, seed: 5150 });

  /* ---- the contest stand: a scaffold deck, a roof, the judges' box ---- */
  {
    const { x, z, w, d } = STAND;
    const y0 = topY;
    const deck = y0 + 5;
    const x0 = x - w / 2;
    const x1 = x + w / 2;
    const z0 = z - d / 2 + 3;
    const z1 = z + d / 2 + 3;
    for (let i = 0; i <= 5; i += 1) {
      for (const pz of [z0 + 0.2, z1 - 0.2]) {
        B.post('dhMetal', x0 + 0.2 + ((w - 0.4) * i) / 5, pz, y0 - 2, deck, 0.06);
      }
    }
    for (let i = 0; i < 5; i += 1) {
      const a = x0 + 0.2 + ((w - 0.4) * i) / 5;
      const b = x0 + 0.2 + ((w - 0.4) * (i + 1)) / 5;
      B.cyl('dhMetal', i % 2 ? [a, y0, z0 + 0.2] : [b, y0, z0 + 0.2], i % 2 ? [b, deck, z0 + 0.2] : [a, deck, z0 + 0.2], 0.04, 5);
      B.cyl('dhMetal', i % 2 ? [a, y0, z1 - 0.2] : [b, y0, z1 - 0.2], i % 2 ? [b, deck, z1 - 0.2] : [a, deck, z1 - 0.2], 0.04, 5);
    }
    B.box('dhTimber', x0 - 0.4, deck, z0 - 0.4, x1 + 0.4, deck + 0.18, z1 + 0.4);
    B.box('dhBanner', x0 - 0.45, deck - 1.1, z0 - 0.52, x1 + 0.45, deck + 0.1, z0 - 0.42);
    S.cloth.banner([x1 + 0.45, z0 - 0.55], [x0 - 0.45, z0 - 0.55], deck - 1.1, deck + 0.1);
    /* the rail */
    for (const [a, b] of [[[x0 - 0.3, z0 - 0.3], [x1 + 0.3, z0 - 0.3]], [[x0 - 0.3, z0 - 0.3], [x0 - 0.3, z1 + 0.3]], [[x1 + 0.3, z0 - 0.3], [x1 + 0.3, z1 + 0.3]]]) {
      B.cyl('dhMetal', [a[0], deck + 1.1, a[1]], [b[0], deck + 1.1, b[1]], 0.035, 5);
      B.cyl('dhMetal', [a[0], deck + 0.65, a[1]], [b[0], deck + 0.65, b[1]], 0.025, 4);
    }
    /* the judges' box, on the left half, open to the sea, under a roof */
    const jx = x0 + 5.4;
    const roof = deck + 3;
    for (const [px, pz] of [[x0, z0 + 0.4], [jx, z0 + 0.4], [x0, z1], [jx, z1]]) {
      B.post('dhTimberDark', px, pz, deck + 0.18, roof, 0.08);
    }
    B.box('dhPlasterBlue', x0, deck + 0.18, z1 - 0.12, jx, roof, z1);
    B.box('dhTentRed', x0 - 0.6, roof, z0 - 0.4, jx + 0.6, roof + 0.16, z1 + 0.5);
    B.box('dhTimber', x0 + 0.3, deck + 0.95, z0 + 0.6, jx - 0.3, deck + 1.03, z0 + 1.2);
    B.dress(() => {
      for (let i = 0; i < 4; i += 1) {
        B.people.push({ x: x0 + 1 + i * 1.2, y: deck + 0.18, z: z0 + 1.7, cheer: false });
      }
    });
    B.spawn = {
      x: x1 - 4.6, y: deck + 0.18, z: (z0 + z1) / 2, deg: 90,
    };
    /* a flight of steps up the back */
    for (let i = 0; i < 10; i += 1) {
      B.box('dhTimberDark', x1 - 1.6, y0 + (i * 5.18) / 10, z1 + 0.4 + (9 - i) * 0.42, x1, y0 + ((i + 1) * 5.18) / 10, z1 + 0.4 + (10 - i) * 0.42);
    }
  }

  /* ---- the crowd along the rail ---- */
  const edgeAt = (x) => {
    let z = cliffZ(x) + 2;
    while (ground.floor(x, z) < 13.5 && z < cliffZ(x) + 14) {
      z += 0.5;
    }
    return z + 1.6;
  };
  for (const [a, b, rows] of [[-96, -70, 2], [-66, -40, 3], [-36, -28, 2], [-8, 14, 3], [18, 40, 3], [44, 66, 2], [70, 92, 1]]) {
    const n = Math.max(1, Math.round((b - a) / 7));
    for (let i = 0; i < n; i += 1) {
      const xa = a + ((b - a) * i) / n;
      const xb = a + ((b - a) * (i + 1)) / n;
      const za = edgeAt(xa);
      const zb = edgeAt(xb);
      const l = Math.hypot(xb - xa, zb - za);
      crowd(B, R, ground, [xa, za], [xb, zb], rows, [-(zb - za) / l, (xb - xa) / l]);
    }
  }

  /* ---- tents, flags and boards behind them ---- */
  const TENTS = ['tentRed', 'tentTeal', 'tentSun', 'tentNavy'];
  for (let i = 0; i < 9; i += 1) {
    const x = -78 + i * 18 + R.range(-2, 2);
    if (Math.abs(x - STAND.x) < 17) {
      continue;
    }
    const z = edgeAt(x) + 9 + R.range(0, 4);
    S.tent(x, z, 4, 3.4, TENTS[i % TENTS.length]);
  }
  for (let i = 0; i < 24; i += 1) {
    const x = -110 + i * 9;
    if (Math.abs(x - STAND.x) < 11) {
      continue;
    }
    const z = edgeAt(x) + 4.6;
    const y = ground.floor(x, z);
    B.post('dhMetal', x, z, y - 0.3, y + 5.6, 0.035);
    S.cloth.feather(x, y, z, -0.2, 5.6, i);
  }

  /* ---- the lighthouse ---- */
  {
    const { x, z } = LIGHT;
    const y = ground.floor(x, z);
    B.cyl('dhStone', [x, y - 1, z], [x, y + 1.6, z], 5.2, low ? 12 : 28, 4.9);
    const bands = 5;
    for (let i = 0; i < bands; i += 1) {
      const a = y + 1.6 + i * 4;
      const ra = 3.3 - i * 0.22;
      B.cyl(i % 2 ? 'dhRed' : 'dhWhite', [x, a, z], [x, a + 4, z], ra, low ? 12 : 28, ra - 0.22);
    }
    const top = y + 21.6;
    B.cyl('dhWhite', [x, top, z], [x, top + 0.5, z], 3.1, low ? 12 : 28, 3.3);
    B.cyl('dhIron', [x, top + 0.5, z], [x, top + 0.7, z], 3.3, low ? 12 : 28, 3.3);
    B.cyl('dhWindowLit', [x, top + 0.7, z], [x, top + 3.1, z], 1.5, low ? 10 : 20, 1.5);
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      B.post('dhIron', x + Math.cos(a) * 1.56, z + Math.sin(a) * 1.56, top + 0.7, top + 3.1, 0.05);
      B.post('dhIron', x + Math.cos(a) * 3.1, z + Math.sin(a) * 3.1, top + 0.7, top + 1.8, 0.035);
      const b = ((i + 1) / 8) * Math.PI * 2;
      B.cyl('dhIron', [x + Math.cos(a) * 3.1, top + 1.8, z + Math.sin(a) * 3.1], [x + Math.cos(b) * 3.1, top + 1.8, z + Math.sin(b) * 3.1], 0.035, 5);
    }
    B.cone('dhRed', x, top + 3.1, z, 2.2, 1.9, low ? 10 : 20);
    B.ball('dhIron', x, top + 5.2, z, 0.28);
    B.hidden(x - 2.4, y, z - 2.4, x + 2.4, top + 0.7, z + 2.4);
    for (const [a, b] of [[4.7, 1.9], [3.5, 3.5], [1.9, 4.7]]) {
      B.hidden(x - a, y - 1, z - b, x + a, y + 1.6, z + b);
    }
    B.hidden(x - 3.2, top, z - 3.2, x + 3.2, top + 0.7, z + 3.2);
    B.hidden(x - 1.5, top + 0.7, z - 1.5, x + 1.5, top + 4.6, z + 1.5);
    /* the keeper's house */
    const hx = x + 13;
    const hz = z + 8;
    const hy = ground.floor(hx, hz);
    B.box('dhPlaster', hx - 4, hy - 1.5, hz - 3, hx + 4, hy + 3, hz + 3);
    B.prism('dhTileBlue', 'x', [[hz - 3.7, hy + 2.8], [hz, hy + 5], [hz + 3.7, hy + 2.8]], hx - 4.6, hx + 4.6);
    roofSolid(B, 'x', hz, 3.7, hy + 2.8, hy + 5, hx - 4.6, hx + 4.6);
    B.box('dhCedarDark', hx - 0.6, hy, hz - 3.08, hx + 0.6, hy + 2.1, hz - 3);
    B.box('dhWindow', hx - 3, hy + 1, hz - 3.06, hx - 1.6, hy + 2.1, hz - 3);
    B.box('dhWindow', hx + 1.6, hy + 1, hz - 3.06, hx + 3, hy + 2.1, hz - 3);
  }

  /* ---- the pagoda, five roofs of it, and the cherries round its foot ---- */
  {
    const { x, z } = PAGODA;
    const y0 = ground.floor(x, z);
    const T = S.turned(x, y0, z, 0.32);
    /* a square ring of four corners, `r` out and `y` up, and the four faces
     * between two of them */
    const ring = (r, y) => [[r, y, r], [r, y, -r], [-r, y, -r], [-r, y, r]];
    const between = (m, a, b) => {
      for (let i = 0; i < 4; i += 1) {
        const j = (i + 1) % 4;
        T.face(m, a[i], a[j], b[j], b[i]);
      }
    };
    between('dhStone', ring(5.4, -2.4), ring(5.2, 0.9));
    T.face('dhStone', ...ring(5.2, 0.9));
    const floors = 5;
    let y = 0.9;
    for (let k = 0; k < floors; k += 1) {
      const w = 3.3 - k * 0.36;
      const h = k ? 2 : 2.7;
      const out = 5.7 - k * 0.52;
      between('dhPlaster', ring(w, y), ring(w, y + h));
      for (const side of ['+v', '-v', '+u', '-u']) {
        for (const u of low ? [-w, w - 0.34] : [-w, -w / 3 - 0.14, w / 3 - 0.14, w - 0.28]) {
          T.pane('dhTorii', side, w, u, y, u + (low ? 0.34 : 0.28), y + h, 0.07);
        }
        T.pane(k % 2 ? 'dhWindowLit' : 'dhCedarDark', side, w, -w / 3 + 0.16, y + 0.1, w / 3 - 0.16, y + h - 0.5, 0.05);
        /* the rail round a floor, one band of it */
        if (k) {
          T.pane('dhTorii', side, w + 0.5, -w - 0.5, y + 0.45, w + 0.5, y + 0.62, 0);
        }
      }
      /* THE ROOF: out and down in two slopes, the lower the flatter, its
       * corners turned up, and red underneath where the evening gets */
      const lip = ring(out, y + h - 0.35);
      const turn = lip.map(([u, v, q]) => [u * 1.05, v + 0.42, q * 1.05]);
      const brow = ring(out * 0.66, y + h + 0.34);
      const neck = ring(k === floors - 1 ? 0.28 : w * 0.82, y + h + (k === floors - 1 ? 2 : 1.12));
      between('dhTileBlue', lip.map((p, i) => [turn[i][0], turn[i][1], turn[i][2]]), brow);
      between('dhTileBlue', brow, neck);
      between('dhTorii', ring(w, y + h - 0.1), turn.map(([u, v, q]) => [u, v - 0.2, q]));
      between('dhWhite', turn.map(([u, v, q]) => [u, v - 0.2, q]), turn);
      y += h + (k === floors - 1 ? 2 : 0.86);
    }
    /* the mast, and the rings on it */
    B.cyl('dhIron', [x, y0 + y - 0.3, z], [x, y0 + y + 5, z], 0.12, 6, 0.05);
    for (let i = 0; i < 5; i += 1) {
      const r = 0.55 - i * 0.07;
      B.cyl('dhLantern', [x, y0 + y + 0.7 + i * 0.62, z], [x, y0 + y + 0.86 + i * 0.62, z], r, low ? 6 : 12, r);
    }
    S.solid(x, z, 5.2, 5.2, 0.32, y0 - 2, y0 + 0.9, 'pagoda');
    S.solid(x, z, 3.3, 3.3, 0.32, y0 + 0.9, y0 + 9, 'pagoda');
    B.hidden(x - 2.6, y0 + 9, z - 2.6, x + 2.6, y0 + y - 1, z + 2.6, 'wall', 'pagoda');
    for (let k = 0; k < floors; k += 1) {
      const r = 5.7 - k * 0.52;
      const at = y0 + 0.9 + (k ? 2.7 + 0.86 + (k - 1) * 2.86 + 2 : 2.7);
      S.solid(x, z, r * 0.94, r * 0.94, 0.32, at - 0.35, at + 0.25, 'pagoda');
      S.solid(x, z, r * 0.6, r * 0.6, 0.32, at + 0.25, at + 1, 'pagoda');
    }
    B.hidden(x - 0.3, y0 + y - 1, z - 0.3, x + 0.3, y0 + y + 5, z + 0.3, 'wall', 'pagoda');
    const CHERRY = { leaf: ['dhSakura', 'dhSakura'], spread: 0.62, bare: 0.3, clumps: 7, flat: 0.62, lump: 0.42, out: 0.74 };
    for (const [dx, dz, h] of [[-11, -8, 6.4], [-14, 3, 7.2], [10, -10, 5.8], [13, 2, 7], [18, -7, 5.6], [-20, -5, 6], [24, 4, 6.6], [-3, 13, 7.4], [-27, 4, 5.4], [31, -4, 5.6]]) {
      S.tree(x + dx, z + dz, h, CHERRY, true);
    }
  }

  /* ---- the gate in the sea ---- */
  {
    const { x, z } = TORII;
    const y = 1.6;
    /* seen square from the line of the wave: its two legs across x */
    for (const s of [-1, 1]) {
      B.cyl('dhTorii', [x + s * 4.1, y - 3, z], [x + s * 3.7, y + 9.2, z], 0.52, low ? 8 : 16, 0.44);
      B.hidden(x + s * 3.9 - 0.45, -4, z - 0.45, x + s * 3.9 + 0.45, y + 9.2, z + 0.45);
      B.cyl('dhStoneDark', [x + s * 4.1, y - 4, z], [x + s * 4.1, y + 0.3, z], 0.95, low ? 8 : 14, 0.8);
    }
    B.box('dhTorii', x - 5, y + 6.6, z - 0.26, x + 5, y + 7.3, z + 0.26);
    B.box('dhTorii', x - 0.3, y + 7.3, z - 0.24, x + 0.3, y + 9, z + 0.24);
    B.box('dhTorii', x - 5.6, y + 9, z - 0.42, x + 5.6, y + 9.6, z + 0.42);
    B.box('dhIron', x - 6.3, y + 9.6, z - 0.56, x + 6.3, y + 10.1, z + 0.56);
    /* the rope across it, and its tassels */
    for (let i = 0; i < 8; i += 1) {
      const a = -3.6 + i * 0.9;
      const h = (v) => y + 5.7 + 0.055 * v * v;
      B.cyl('dhPlaster', [x + a, h(a), z], [x + a + 0.9, h(a + 0.9), z], 0.17, 7);
      if (i % 2) {
        B.box('dhWhite', x + a - 0.14, h(a) - 1.1, z - 0.02, x + a + 0.14, h(a) - 0.1, z + 0.02, { solid: false, cast: false });
      }
    }
  }

  /* ---- rocks: the foot of the cliff, the gate's reef, the far stacks ---- */
  const rock = (x, z, r, h, y = -1.4) => {
    B.rocks.push({ x, y, z, r, h, m: 'dhRockGrey', spin: R.range(0, 6.28) });
    boulderSolid(B, B.rocks[B.rocks.length - 1]);
  };
  for (let i = 0; i < (low ? 26 : 54); i += 1) {
    const x = -190 + R.range(0, 1) * 330;
    const z = cliffZ(x) - R.range(3, 15);
    rock(x, z, R.range(1.4, 4.6), R.range(1.6, 5));
  }
  for (const [dx, dz, r, h] of [[-9, 3, 4.6, 5.2], [8.5, 2.5, 3.8, 3.8], [0, 6, 6, 3], [-14, -1, 3, 2.6], [13, -2, 2.6, 2.4]]) {
    rock(TORII.x + dx, TORII.z + dz, r, h);
  }
  for (const [x, z, r, h] of [[-232, 262, 9, 17], [-246, 280, 7, 11], [-262, 268, 5, 7], [-150, -276, 13, 25], [-176, -262, 8, 12], [-122, -290, 9, 15], [40, -300, 11, 13]]) {
    rock(x, z, r, h, -3);
  }

  /* ---- pines on the headland and behind the beach ---- */
  const pines = low ? 90 : 230;
  const some = B.woods.length + pines;
  for (let i = 0; i < pines * 3 && B.woods.length < some; i += 1) {
    const shoreSide = R.chance(0.35);
    const x = shoreSide ? R.range(360, 520) : R.range(-150, 260);
    const z = shoreSide ? R.range(-300, 230) : R.range(290, 430);
    const y = ground.floor(x, z);
    if (y < 7 || Math.hypot(x - LIGHT.x, z - LIGHT.z) < 30 || Math.hypot(x - PAGODA.x, z - PAGODA.z) < 36 || (!shoreSide && z < edgeAt(x) + 24 && Math.abs(x) < 110)) {
      continue;
    }
    const h = R.range(6, 13);
    const r = h * R.range(0.28, 0.36);
    const pale = R.chance(0.4);
    /* one in eight has turned, in drifts and not one here and one there */
    const gold = Math.sin(x * 0.041 + 1.3) * Math.sin(z * 0.037 + 0.4) + R.range(-0.2, 0.2) > 0.72;
    B.woods.push({
      kind: gold ? 'goldpine' : (pale ? 'palepine' : 'pine'), x, y: y - 0.2, z, h: h * 1.12, r: r * 0.92, spin: (x * 1.7 + z) % 6.28318,
    });
    B.cap('dhBark', [x, y - 0.5, z], [x, y + h * 0.4, z], 0.2 + h * 0.012);
  }

  /* ---- the town on the bay, small and bright ---- */
  const WALLS = ['dhPlaster', 'dhPlasterOchre', 'dhPlasterPink', 'dhPlasterBlue', 'dhPlasterGreen', 'dhWhite'];
  const ROOFS = ['dhTileBlue', 'dhTileTerra', 'dhTileGrey', 'dhTileBlue'];
  for (let row = 0; row < 3; row += 1) {
    for (let i = 0; i < 17; i += 1) {
      const z = -236 + i * 24 + R.range(-3, 3) + row * 9;
      const x = shoreX(z) + 74 + row * 27 + R.range(-3, 3);
      if (R.chance(0.14) || z > 190) {
        continue;
      }
      const w = R.range(9, 14);
      const d = R.range(8, 12);
      const h = R.range(3.4, 7.4);
      const y = ground.floor(x, z);
      const m = R.pick(WALLS);
      const tiles = R.pick(ROOFS);
      const x0 = x - d / 2;
      const eave = y + h;
      B.box(m, x0, y - 3, z - w / 2, x + d / 2, eave, z + w / 2);
      B.prism(tiles, 'z', [[x0 - 0.9, eave - 0.25], [x, eave + d * 0.3], [x + d / 2 + 0.9, eave - 0.25]], z - w / 2 - 0.7, z + w / 2 + 0.7);
      roofSolid(B, 'z', x, d / 2 + 0.9, eave - 0.25, eave + d * 0.3, z - w / 2 - 0.7, z + w / 2 + 0.7);
      /* a second, lower house against the first: a street of plain blocks
       * is a street of toys */
      if (R.chance(0.45)) {
        const s = R.chance(0.5) ? 1 : -1;
        const ww = R.range(3.6, 5.2);
        const za = s > 0 ? z + w / 2 : z - w / 2 - ww;
        const wh = Math.min(h * 0.62, 3.2);
        B.box(m, x0 + 1.4, y - 3, za, x0 + 1.4 + d * 0.6, y + wh, za + ww);
        B.prism(tiles, 'x', [[za - 0.5, y + wh - 0.2], [za + ww / 2, y + wh + ww * 0.3], [za + ww + 0.5, y + wh - 0.2]], x0 + 0.8, x0 + 1.9 + d * 0.6);
        roofSolid(B, 'x', za + ww / 2, ww / 2 + 0.5, y + wh - 0.2, y + wh + ww * 0.3, x0 + 0.8, x0 + 1.9 + d * 0.6);
      }
      if (R.chance(0.55)) {
        const cz = z + R.range(-0.3, 0.3) * w;
        B.box('dhStone', x + d * 0.14, eave, cz - 0.45, x + d * 0.14 + 0.9, eave + d * 0.3 + 1.1, cz + 0.45);
      }
      /* the side to the sea: a door under a porch, windows in white frames
       * with their shutters back, a blind over one or two. The front row
       * keeps them on Low, where the rest are colour in the haze */
      const plain = row > 0;
      const n = Math.max(2, Math.floor(w / 3));
      const door = Math.floor(R.range(0, n));
      const shut = R.pick(['dhShutter', 'dhShutterBlue', 'dhCedar', 'dhWhite']);
      const front = (mat, za, ya, zb, yb, out, fine = plain) => B.box(mat, x0 - out, ya, za, x0, yb, zb, { solid: false, cast: false, fine });
      for (let f = 0; f < (h > 5.4 ? 2 : 1); f += 1) {
        for (let q = 0; q < n; q += 1) {
          const wz = z - w / 2 + ((q + 0.5) * w) / n;
          const wy = y + 1 + f * 2.8;
          if (f === 0 && q === door) {
            front('dhWhite', wz - 0.72, y - 0.2, wz + 0.72, y + 2.35, 0.06, true);
            front(shut === 'dhWhite' ? 'dhCedar' : shut, wz - 0.55, y - 0.2, wz + 0.55, y + 2.2, 0.1);
            B.prism(tiles, 'z', [[x0 - 1.4, y + 2.45], [x0 - 1.4, y + 2.6], [x0, y + 3.05], [x0, y + 2.45]], wz - 1.2, wz + 1.2, { solid: false });
            B.hidden(x0 - 1.3, y + 2.45, wz - 1.2, x0, y + 2.8, wz + 1.2, 'wall', 'porch');
            continue;
          }
          front('dhWhite', wz - 0.8, wy - 0.13, wz + 0.8, wy + 1.4, 0.06, true);
          front(R.chance(0.3) ? 'dhWindowLit' : 'dhWindow', wz - 0.65, wy, wz + 0.65, wy + 1.26, 0.1);
          front('dhWhite', wz - 0.04, wy, wz + 0.04, wy + 1.26, 0.13, true);
          for (const s of [-1, 1]) {
            front(shut, wz + s * 1.09 - 0.27, wy - 0.05, wz + s * 1.09 + 0.27, wy + 1.32, 0.09, true);
          }
          if (R.chance(0.16)) {
            B.prism(R.chance(0.5) ? 'dhAwning' : 'dhTentRed', 'z', [[x0 - 1.1, wy + 1.05], [x0 - 1.1, wy + 1.12], [x0, wy + 1.7], [x0, wy + 1.62]], wz - 1.1, wz + 1.1, { solid: false, fine: true });
          }
        }
      }
    }
  }
  /* poles along the front street, their wires slung between them */
  let last = null;
  for (let i = 0; i < 14; i += 1) {
    const z = -248 + i * 31;
    const x = shoreX(z) + 65.5;
    const y = ground.floor(x, z);
    B.post('dhTimberDark', x, z, y - 1, y + 8.6, 0.14);
    B.deco('dhTimberDark', x - 0.07, y + 7.7, z - 1.1, x + 0.07, y + 7.86, z + 1.1);
    if (last && !low) {
      for (const s of [-0.9, 0.9]) {
        B.wire('dhIron', [last[0], last[1] + 7.9, last[2] + s], [x, y + 7.9, z + s], 0.8, 0.025);
      }
    }
    last = [x, y, z];
  }
  /* boats drawn up on the sand, and boards stood in it */
  for (let i = 0; i < 7; i += 1) {
    const z = -190 + i * 52 + R.range(-9, 9);
    if (z > 170) {
      continue;
    }
    const x = shoreX(z) + R.range(24, 38);
    const y = ground.floor(x, z);
    const hull = R.pick(['dhTeal', 'dhWhite', 'dhTentRed', 'dhNavy', 'dhOrange']);
    B.prism(hull, 'z', [[x - 0.5, y - 0.1], [x - 1.15, y + 1], [x + 1.15, y + 1], [x + 0.5, y - 0.1]], z - 2.6, z + 2.2);
    B.prism(hull, 'z', [[x - 0.35, y + 0.15], [x - 0.75, y + 1.15], [x + 0.75, y + 1.15], [x + 0.35, y + 0.15]], z - 3.4, z - 2.6);
    B.hidden(x - 1, y - 0.1, z - 2.7, x + 1, y + 1.1, z + 2.2, 'wall', 'boat');
    B.hidden(x - 0.5, y + 0.1, z - 3.4, x + 0.5, y + 1.15, z - 2.7, 'wall', 'boat');
    B.deco('dhTimber', x - 1.0, y + 0.92, z - 2.4, x + 1.0, y + 1.04, z + 2.0);
    B.deco('dhWhite', x - 1.2, y + 0.9, z - 2.7, x - 1.06, y + 1.12, z + 2.25);
    B.deco('dhWhite', x + 1.06, y + 0.9, z - 2.7, x + 1.2, y + 1.12, z + 2.25);
  }
  /* the town come down to the sand to watch, in twos and threes */
  for (let i = 0; i < (low ? 26 : 54); i += 1) {
    const z = S.R.range(-190, 165);
    const x = shoreX(z) + 6 + 34 * S.R.range(0, 1) ** 1.4;
    const n = 1 + Math.floor(S.R.range(0, 2.6));
    const sat = x > shoreX(z) + 12 && S.R.chance(0.6);
    for (let k = 0; k < n; k += 1) {
      S.folk(x + S.R.range(-0.3, 0.3), z + k * 0.95, Math.PI + S.R.range(-0.4, 0.4), sat ? (S.R.chance(0.3) ? 'lean' : 'sit') : S.R.pick(['stand', 'look', 'stand', 'cheer']));
    }
  }
  /* a sea wall along the top of the sand */
  for (let z = -260; z < 180; z += 20) {
    const x = Math.max(shoreX(z), shoreX(z + 20)) + 60;
    const y = Math.max(ground.floor(x, z), ground.floor(x, z + 20));
    B.box('dhConcrete', x, y - 4, z, x + 1, y + 1, z + 20);
  }

  /*
   * WHAT IS UNDER THE WATER, for its paint (./sea.js): deep out where the swell
   * comes from, a shelf of rock along the foot of the headland, the reef that
   * stands the wave up, in fingers with channels between them, and sand coming
   * up to the beach. It is a picture of the bottom and not the ground's own
   * height, which is one level out there.
   */
  const bed = {
    x0: -640, z0: -640, size: 1280, n: 160, raw: new Uint8Array(160 * 160),
  };
  for (let j = 0; j < bed.n; j += 1) {
    for (let i = 0; i < bed.n; i += 1) {
      const x = bed.x0 + ((i + 0.5) * bed.size) / bed.n;
      const z = bed.z0 + ((j + 0.5) * bed.size) / bed.n;
      const wander = 0.6 * lump(x, z, 47, 0.8) + 0.4 * lump(x, z, 21, 2.3);
      let d = 26 - 8 * smooth(x, -420, 120) + 5 * wander;
      const off = Math.hypot((x + 20 - z * 0.12) / 150, (z - 20) / 215) + 0.2 * wander;
      const fingers = Math.sin(z / 17 + 1.6 * lump(x, z, 60, 1)) * 0.5 + 0.5;
      d -= (d - 8 - 9 * fingers) * (1 - smooth(off, 0.45, 1.05));
      const h = ground.floor(x, z);
      const beach = shoreX(z) - x;
      d = Math.min(d, 1.2 + Math.max(0, beach) * 0.055 + 1.2 * wander + (beach < 0 ? 0 : 0.4));
      if (x > POINT_X - 30 && z > 180) {
        d = Math.min(d, Math.max(0.6, 1 + (cliffZ(x) - z) * 0.17 + 1.6 * wander + Math.max(0, POINT_X - x) * 0.3));
      }
      if (h > -1) {
        d = 0;
      }
      bed.raw[j * bed.n + i] = Math.round(255 * Math.sqrt(Math.max(0, Math.min(40, d)) / 40));
    }
  }

  /* ---- who is out on the water: in the channel, where the wave ends ---- */
  const fleet = [
    { kind: 'wasen', x: -62, z: 214, yaw: -2.5, paint: 0 },
    { kind: 'wasen', x: -96, z: 206, yaw: -2.9, paint: 0 },
    { kind: 'wasen', x: 150, z: 196, yaw: -0.6, paint: 0, roam: { r: 34, speed: 1.6 } },
    { kind: 'launch', x: 34, z: 224, yaw: 2.9, paint: 0 },
    /* two on the way (./fleet.js CLOSE), lifted over the shoulder ahead of whoever is on it */
    { kind: 'mark', x: -262, z: -82, yaw: 0.6, close: true },
    { kind: 'mark', x: -6, z: 88, yaw: 0.6, close: true },
    { kind: 'mark', x: 54, z: 226, yaw: 0.3 },
    { kind: 'mark', x: -20, z: 218, yaw: 1.2 },
    { kind: 'mark', x: -128, z: 200, yaw: 0.8 },
    { kind: 'ski', x: 6, z: 212, yaw: 2.2, paint: 0 },
    { kind: 'ski', x: -150, z: 176, paint: 0, roam: { r: 24, speed: 6 } },
  ];
  for (let i = 0; i < 7; i += 1) {
    fleet.push({
      kind: 'sitter', x: -34 + i * 9 + R.range(-3, 3), z: 200 + (i % 3) * 5 + R.range(-2, 2), yaw: 3.1 + R.range(-0.6, 0.6), paint: 0,
    });
  }
  for (let i = 0; i < (low ? 5 : 10); i += 1) {
    const by = i % 2;
    fleet.push({
      kind: 'gull', x: (by ? LIGHT.x : TORII.x + 30) + R.range(-24, 24), z: (by ? LIGHT.z - 24 : TORII.z - 26) + R.range(-14, 14), yaw: 0, paint: 0, fly: (by ? 30 : 13) + ((i * 7) % 11) * 1.6, roam: { r: R.range(15, 30), speed: R.range(6, 9) },
    });
  }

  /* and the gallery on the cliff, for whoever is too far off to be shown it */
  fleet.push({ kind: 'folk', people: B.people, at: [-40, 140] });

  /* where the crowd looks: the end of the wave, along it */
  const watch = [];
  for (let z = 60; z < 220; z += 12) {
    watch.push({ x: -40, z, hx: 0, hz: 0 });
  }
  return {
    B, parts: B.P.list || B.P.parts || [], ground, spawn: B.spawn, watch, people: B.people, bed, fleet, draw: (kit) => S.draw(kit, low),
  };
}
