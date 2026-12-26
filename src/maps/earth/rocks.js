/*
 * rocks.js: the limestone islands of the warm seas, Ha Long and Phang Nga
 * and their like: small, sheer, and with a wood on top.
 *
 * The heights the world is made of are thirty metres apart, and a rock no
 * wider than that and as high again comes out of them as a lawn at the water's edge.
 * The map does have its outline, so it is stood up from that: how high is
 * a guess from how wide, in the seas where such rocks are, and nowhere else.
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

import { boxesOf } from './plan.js';
import { seeded } from './styles.js';

/* Where: a box of latitude and longitude, and how high a rock there stands
 * for how wide it is. */
const KARST = [
  /* Ha Long, Bai Tu Long and Lan Ha */
  [20.55, 21.2, 106.85, 107.75, 1],
  /* Phang Nga, Krabi, Phi Phi, Trang and Langkawi; Ang Thong */
  [6.1, 8.6, 98.2, 100, 1.1], [9.4, 9.8, 99.55, 99.8, 0.9],
  /* El Nido and Coron */
  [10.9, 12.2, 119.1, 120.4, 1],
  /* Raja Ampat, and the Rock Islands of Palau */
  [-2.4, 0.4, 129.4, 130.8, 0.55], [7, 7.45, 134.2, 134.65, 0.5],
];
const karst = ([lat, lon]) => KARST.find(([a, b, c, d]) => lat >= a && lat <= b && lon >= c && lon <= d)?.[4] || 0;

/* A bigger one is a hill, and the survey has it. */
const MOST = 60000;
const LEAST = 90;

/* The rocks of one tile: the holes in its sea with nobody on them.
 * `inside(ring, x, y)` and `area(ring)` are the caller's. */
export function rocksOf(T, at, inside, area) {
  const k = karst(at);
  if (!k) {
    return [];
  }
  const out = [];
  const lived = [...T.buildings.map((b) => b.p[0]), ...T.ways.flatMap((w) => w.line), ...T.paths.flatMap((w) => w.line)];
  for (const f of T.water) {
    for (const ring of f.rings.slice(1)) {
      const size = Math.abs(area(ring));
      if (size < LEAST || size > MOST || lived.some((p) => inside(ring, ...p))) {
        continue;
      }
      const c = [0, 1].map((i) => ring.reduce((t, p) => t + p[i], 0) / ring.length);
      const id = `rock.${Math.round(c[0] / 4)}.${Math.round(c[1] / 4)}`;
      const box = [0, 1].map((i) => Math.min(...ring.map((p) => p[i]))).concat([0, 1].map((i) => Math.max(...ring.map((p) => p[i]))));
      out.push({ ring: coarse(area(ring) < 0 ? [...ring].reverse() : ring, Math.sqrt(size) / 5), c, box, id, h: Math.max(9, Math.min(110, Math.sqrt(size) * k * (0.75 + seeded(id, 1) * 0.6))), slim: size < 1400 });
    }
  }
  return out;
}

/* No corner closer than `by` to the last: every corner is
 * walls all the way up. */
function coarse(ring, by) {
  const out = [];
  for (const p of ring) {
    const q = out[out.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > by) {
      out.push(p);
    }
  }
  const kept = out.length > 3 ? out : ring;
  /* and a long side is ribs too, in and out like the rest */
  return kept.flatMap((p, i) => {
    const q = kept[(i + 1) % kept.length];
    const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / (by * 1.7)));
    return Array.from({ length: n }, (_, k) => [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]);
  });
}

/* How wide it is, by how far up: worn in at the tide, sheer, and rounded on
 * top. A thin one is wider above than where the sea has been at it. */
const HILL = [[0, 1], [0.05, 0.92], [0.12, 1.03], [0.5, 0.92], [0.78, 0.66], [0.94, 0.36], [1, 0.12]];
const STACK = [[0, 0.7], [0.1, 0.6], [0.4, 0.86], [0.74, 0.98], [0.93, 0.74], [1, 0.3]];

/* One rock, drawn and solid. */
export function rockOf(M, s, base) {
  const steps = s.slim ? STACK : HILL;
  const last = steps.length - 1;
  const wide = Math.min(s.box[2] - s.box[0], s.box[3] - s.box[1]);
  /* its top is to one side of it */
  const lean = [seeded(s.id, 2) - 0.5, seeded(s.id, 3) - 0.5].map((v) => v * wide * 0.3);
  const rings = steps.map(([up, w], j) => s.ring.map((p, i) => {
    /* the same way in and out up a rib of it, and a little by the ledge */
    const k = w * (0.86 + seeded(s.id, 20 + i) * 0.17) * (0.95 + seeded(s.id, 200 + j * 40 + i) * 0.07);
    const h = j && j < last ? up + (seeded(s.id, 900 + j * 40 + i) - 0.5) * (j > 2 ? 0.14 : 0.04) : up;
    return [s.c[0] + (p[0] - s.c[0]) * k + lean[0] * up * up, s.c[1] + (p[1] - s.c[1]) * k + lean[1] * up * up, j ? base + h * s.h : base - 3];
  }));
  const n = s.ring.length;
  for (let j = 0; j < last; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const e = (i + 1) % n;
      /* rain runs down it in streaks, and what can hold on grows on top and
       * down the easier ribs */
      const wood = j >= last - 2 + (s.slim ? 1 : 0) || (j === last - 3 && seeded(s.id, 60 + i) < 0.45);
      const rock = j === 0 ? 'ewSlate' : seeded(s.id, 100 + i + (j > 2 ? 50 : 0)) < 0.2 ? 'ewStone' : 'ewCliff';
      M.quad(wood ? (seeded(s.id, 300 + i + j) < 0.4 ? 'ewLeaf' : 'ewLeafDeep') : rock, rings[j][i], rings[j][e], rings[j + 1][e], rings[j + 1][i]);
    }
    if (M.I) {
      /* no wider than the thin end of the piece, so what looks open is */
      const thin = steps[j][1] < steps[j + 1][1] ? rings[j] : rings[j + 1];
      const [h0, h1] = [j ? base + steps[j][0] * s.h : base - 3, base + steps[j + 1][0] * s.h];
      for (const [x0, y0, x1, y1] of boxesOf(thin.map((p) => [p[0], p[1]]), [], Math.max(1.2, wide / 16))) {
        const m = Math.max(1, Math.ceil((y1 - y0) / 30));
        for (let i = 0; i < m; i += 1) {
          M.solid(x0, y0 + ((y1 - y0) * i) / m, h0, x1, y0 + ((y1 - y0) * (i + 1)) / m, h1);
        }
      }
    }
  }
  /* the crowns of the wood on it, and the bushes over its edge */
  if (M.I) {
    const crown = (p, r) => {
      if (M.mine(p)) {
        M.I.ball('ewLeafDeep', p[0], p[2], -p[1], r, 0.8);
        M.I.P.cap('ewLeafDeep', [p[0], p[2] - r * 0.1, -p[1]], [p[0], p[2] + r * 0.1, -p[1]], r * 0.7, { draw: false, kind: 'obstacle', name: 'rock' });
      }
    };
    const r = Math.max(1.3, Math.min(6, wide * 0.09));
    for (const j of [last - 2, last - 1]) {
      for (let i = j % 2; i < n; i += 2) {
        crown(rings[j][i], r * (0.7 + seeded(s.id, 400 + j * 40 + i) * 0.7));
      }
    }
    crown([s.c[0] + lean[0], s.c[1] + lean[1], base + s.h], r * 1.1);
  }
}
