/*
 * index.js: Ryujin Point (surf), the big wave break, the owner's ask of 22
 * December 2026: "make a big wave surfing mini game, where i can chase and
 * film or surf".
 *
 * This is the made up one: its light, what stands on its horizon and how its
 * land (./place.js) is drawn. How a break is put together is ./build.js.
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
import { SURF_DOC_ID } from '../registry.js';
import { buildBreak } from './build.js';
import { buildPlace } from './place.js';

export const NAME = 'Ryujin Point';
export const CARD_LENS = { eye: [60, 7, 150], at: [-40, 9, 60] };

/*
 * THE LIGHT. The sun is low, out at sea and behind the wave, a little toward
 * the headland, so that a surfer has it through the lip, down the line and
 * on their shoulder, and the camera on the cliff has it across the water.
 */
const SKY = {
  sun: { color: 0xffd08c, intensity: 3.2, at: [-66, 25, 30], soft: 1 },
  fill: { color: 0x86a6f6, intensity: 0.95, at: [40, 34, -34] },
  bounce: { color: 0xf2bf9a, intensity: 0.42, at: [30, -16, 30] },
  hemi: { sky: 0xbcd2ff, ground: 0x7fa6b8, intensity: 1.4 },
  fog: { color: 0xa8c8e6, near: 2, far: 2.6 },
  sky: {
    top: 0x1f5fb8, mid: 0x6fb2e4, haze: 0xffd8a2, bands: 26,
    cloud: 0xfff1da, cloudOpacity: 0.9, cloudShade: 0xb3aed8, cloudShadeOpacity: 0.6,
  },
  hills: { far: 0x9dbbe0, near: 0x86a8d6 },
  grade: { shadowTint: 0xaab4e6, lightTint: 0xfff4de, saturation: 1.14, lift: 0.005, vignette: 0.18, warmth: 0.045 },
  air: 0xffcb86,
};

/* ------------------------------------------------------------------ */
/* The horizon                                                         */
/* ------------------------------------------------------------------ */

/*
 * WHAT STANDS PAST THE SEA: the great mountain over the bay and the islands
 * out in the haze, flat shapes in two tones each, as a print does them. They
 * ride with the lens, being further than anything here can go.
 */
function horizon(r) {
  const pos = [];
  const col = [];
  const c = new THREE.Color();
  const tri = (a, b, d, hex) => {
    c.set(hex);
    for (const p of [a, b, d]) {
      pos.push(...p);
      col.push(c.r, c.g, c.b);
    }
  };
  const at = (a, y, k = 1) => [Math.cos(a) * r * k, y, Math.sin(a) * r * k];
  /* a ridge from angle a0 to a1, h(u) its height, in `hex` with a lit side */
  const ridge = (a0, a1, n, h, hex, k) => {
    for (let i = 0; i < n; i += 1) {
      const u0 = i / n;
      const u1 = (i + 1) / n;
      const p0 = a0 + (a1 - a0) * u0;
      const p1 = a0 + (a1 - a0) * u1;
      tri(at(p0, -3, k), at(p0, h(u0), k), at(p1, h(u1), k), hex);
      tri(at(p0, -3, k), at(p1, h(u1), k), at(p1, -3, k), hex);
    }
  };
  const wob = (u, s) => Math.sin(u * 19 + s) * 0.5 + Math.sin(u * 43 + s * 2.1) * 0.28 + Math.sin(u * 7 + s * 0.7) * 0.6;
  /*
   * THE MOUNTAIN, over the headland's shoulder where a surfer looks. Laid in
   * level strips from the foot to the crater, so that everything on it can
   * run down it: its two sides sweep out as a volcano's do, the edge between
   * the sunny side and the shaded one wanders, gullies fan out from under the
   * top, and the snow comes down them in tongues.
   */
  const MID = 1.06;
  const WIDE = 0.5;
  const PEAK = r * 0.232;
  /* half its width at `v`, 0 at the foot and 1 at the top */
  const half = (v) => WIDE * (0.045 + 0.955 * (1 - v ** 0.52));
  const rag = (v, s) => Math.sin(v * 23 + s) * 0.5 + Math.sin(v * 57 + s * 1.7) * 0.3;
  const side = (v, s) => MID + s * half(v) * (1 + 0.035 * rag(v, 3 + s) * (1 - v));
  const place = (u, v, k) => at(side(v, -1) + (side(v, 1) - side(v, -1)) * u, v * PEAK - 3, k);
  /* what is between two lines u0(v) and u1(v), from v0 to v1. A wide one is
   * cut across as well: one flat sheet from side to side bows in towards the
   * eye, in front of everything laid on it */
  const run = (u0, u1, v0, v1, n, hex, k) => {
    const cuts = Math.ceil((u1(v0) - u0(v0) + 1e-4) / 0.07);
    for (let i = 0; i < n; i += 1) {
      const a = v0 + ((v1 - v0) * i) / n;
      const b = v0 + ((v1 - v0) * (i + 1)) / n;
      for (let q = 0; q < cuts; q += 1) {
        const ua = (v) => u0(v) + ((u1(v) - u0(v)) * q) / cuts;
        const ub = (v) => u0(v) + ((u1(v) - u0(v)) * (q + 1)) / cuts;
        tri(place(ua(a), a, k), place(ua(b), b, k), place(ub(b), b, k), hex);
        tri(place(ua(a), a, k), place(ub(b), b, k), place(ub(a), a, k), hex);
      }
    }
  };
  const ZERO = () => 0;
  const ONE = () => 1;
  /* where the shade stops: to the shaded side of the middle at the top, and
   * out along a spur as it comes down */
  const edge = (v) => 0.47 + 0.05 * rag(v * 0.8, 1) - 0.1 * (1 - v);
  run(ZERO, ONE, 0, 1, 40, 0x7a9ccb, 1.02);
  run(ZERO, edge, 0, 1, 40, 0x5479b4, 1.018);
  /* gullies: each a sliver from under the top, opening as it goes down */
  const gully = (u0, v0, v1, w, hex, k) => {
    const mid = (v) => 0.5 + (u0 - 0.5) * (1 + 0.1 * rag(v, u0 * 40));
    const wide = (v) => w * Math.sin(Math.PI * Math.min(1, Math.max(0, (v0 - v) / (v0 - v1)))) ** 0.8;
    run((v) => mid(v) - wide(v), (v) => mid(v) + wide(v), v1, v0, 14, hex, k);
  };
  for (const [u, v0, v1, w] of [[0.56, 0.8, 0.1, 0.012], [0.63, 0.7, 0.04, 0.016], [0.7, 0.86, 0.22, 0.013], [0.77, 0.6, 0.02, 0.014], [0.84, 0.74, 0.12, 0.012], [0.91, 0.5, 0.04, 0.01]]) {
    gully(u, v0, v1, w, 0x5f86bd, 1.014);
  }
  for (const [u, v0, v1, w] of [[0.1, 0.52, 0.06, 0.01], [0.18, 0.74, 0.1, 0.013], [0.27, 0.62, 0.02, 0.013], [0.35, 0.8, 0.2, 0.011]]) {
    gully(u, v0, v1, w, 0x4567a2, 1.014);
  }
  /* the snow: whole over the shoulders, and tongues of it down the ribs */
  const LINE = 0.64;
  run(ZERO, ONE, LINE, 1, 16, 0xfff3e2, 1.01);
  run(ZERO, edge, LINE, 1, 16, 0xbccbee, 1.008);
  const TONGUES = 13;
  for (let i = 0; i < TONGUES; i += 1) {
    const a = i / TONGUES;
    const b = (i + 1) / TONGUES;
    const mid = (a + b) / 2 + 0.012 * Math.sin(i * 5.1);
    const drop = 0.07 + 0.15 * Math.abs(Math.sin(i * 2.4 + 0.6)) * (1 - Math.abs(mid - 0.5));
    const hex = mid < edge(LINE) ? 0xbccbee : 0xfff3e2;
    const open = (v) => Math.max(0, (v - LINE + drop) / drop) ** 0.72;
    run((v) => mid + (a - mid) * open(v), (v) => mid + (b - mid) * open(v), LINE - drop, LINE + 0.002, 7, hex, 1.009);
    /* and rock showing through it between them */
    if (i > 0) {
      const up = 0.03 + 0.12 * Math.abs(Math.sin(i * 1.7));
      const rock = a < edge(LINE) ? 0x5479b4 : 0x7a9ccb;
      run((v) => a - 0.013 * (1 - (v - LINE) / up), (v) => a + 0.013 * (1 - (v - LINE) / up), LINE - 0.004, LINE + up, 5, rock, 1.004);
    }
  }
  /* the crater's far lip, seen over the near one */
  run((v) => 0.3 + (v - 0.985) * 6, (v) => 0.86 - (v - 0.985) * 5, 0.985, 1.012, 2, 0xa9bce6, 1.006);
  /* the hills round its foot, and the islands */
  ridge(0.3, 1.9, 90, (u) => (10 + 9 * wob(u * 1.4, 0.3)) * Math.min(1, 7 * u, 7 * (1 - u)) ** 0.7 + 14 * Math.sin(u * Math.PI), 0x86a8d6, 0.99);
  ridge(3.72, 4.02, 30, (u) => Math.sin(u * Math.PI) ** 0.6 * (17 + 5 * wob(u, 1)), 0x9dbbe0, 1);
  ridge(3.62, 3.86, 24, (u) => Math.sin(u * Math.PI) ** 0.7 * (9 + 3 * wob(u, 4)), 0x86a8d6, 0.99);
  ridge(4.36, 4.7, 30, (u) => Math.sin(u * Math.PI) ** 0.8 * (12 + 4 * wob(u, 2.2)), 0xa8c2e4, 1);
  ridge(2.18, 2.42, 24, (u) => Math.sin(u * Math.PI) ** 0.7 * (11 + 4 * wob(u, 3.1)), 0xb2c4de, 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'horizon';
  mesh.userData.rides = true;
  mesh.renderOrder = -7;
  mesh.frustumCulled = false;
  return mesh;
}

/* ------------------------------------------------------------------ */
/* The land                                                            */
/* ------------------------------------------------------------------ */

function drawLand(ground, into) {
  for (const g of ground.grids) {
    const { x0, z0, step, nx, nz } = g;
    /* one ground, whichever grid says it: the higher is what is there */
    const h = (i, j) => g.H[Math.max(0, Math.min(nz - 1, j)) * nx + Math.max(0, Math.min(nx - 1, i))];
    const node = (i, j) => {
      const gx = (h(i + 1, j) - h(i - 1, j)) / (2 * step);
      const gz = (h(i, j + 1) - h(i, j - 1)) / (2 * step);
      const l = Math.sqrt(gx * gx + gz * gz + 1);
      const x = x0 + i * step;
      const z = z0 + j * step;
      const y = h(i, j);
      return { p: [x, y, z], n: [-gx / l, 1 / l, -gz / l], a: [Math.sqrt(gx * gx + gz * gz), y] };
    };
    const other = ground.grids[g === ground.grids[0] ? 1 : 0];
    const tri = (a, b, c) => {
      if (Math.max(a.p[1], b.p[1], c.p[1]) < -5) {
        return;
      }
      const x = (a.p[0] + b.p[0] + c.p[0]) / 3;
      const z = (a.p[2] + b.p[2] + c.p[2]) / 3;
      const y = (a.p[1] + b.p[1] + c.p[1]) / 3;
      if (g !== ground.grids[0] && x > other.x0 && x < other.x1 && z > other.z0 + 8 && z < other.z1 && other.at(x, z) > y - 0.5) {
        return;
      }
      into.tri(a, c, b, x, z);
    };
    for (let j = 0; j + 1 < nz; j += 1) {
      for (let i = 0; i + 1 < nx; i += 1) {
        const a = node(i, j);
        const b = node(i + 1, j);
        const c = node(i, j + 1);
        const d = node(i + 1, j + 1);
        /* cut across between the two corners that face most alike, so the
         * edge of the light runs along the cuts. All one way, it came down
         * the cliff as the teeth of a saw */
        const like = (p, q) => p.n[0] * q.n[0] + p.n[1] * q.n[1] + p.n[2] * q.n[2];
        if (like(a, d) >= like(b, c)) {
          tri(a, b, d);
          tri(a, d, c);
        } else {
          tri(a, b, c);
          tri(b, d, c);
        }
      }
    }
  }
}

const RYUJIN = {
  id: 'surf',
  name: NAME,
  docId: SURF_DOC_ID,
  sky: SKY,
  place: buildPlace,
  drawLand,
  horizon,
  air: { near: 420, far: 3000 },
  /*
   * THE WATER OF A PRINT: Prussian blue and what it goes to when it is thinned,
   * and cream for the foam. What it gives back of the sky is the pale of it and
   * not the gold: gold laid over blue came out as sand. The gold on it is the
   * sun's own road, in leaves.
   */
  sea: {
    sky: { low: 0xc4dcf0, high: 0x3f82cc },
    ink: { deep: 0x0a2550, navy: 0x113f78, blue: 0x1a68a8, teal: 0x2a9ab4, green: 0x66cdb4, glow: 0xf2f0a4, foam: 0xffffff, foamShade: 0xa4c0e4, line: 0x0b1c3c },
    bed: { dye: 0.15, surge: 1.4, edge: 2.4, foam: 0.4, shoal: 0x2384b4, shoalLit: 0x62c8c4, coral: 0x2f6f86, floor: 0xb8dcc4 },
  },
  cardLens: CARD_LENS,
  light: {
    points: [-190, -130, -70, -10, 50, 110].map((x) => ({ x, y: 14, z: 290 })), low: -4, high: 26, mist: 0.12,
  },
};

export const buildMap = (shell, onProgress, options) => buildBreak(RYUJIN, shell, onProgress, options);
