/*
 * wilds.js: what lies about where nobody has built: rocks, outcrops, low
 * bushes, grass and cactus, by the climate of the place.
 *
 * It is dealt like the trees, from grids over the Earth, so a rock is where
 * it was when a pilot comes back to it. An outcrop is big enough to fly
 * round and is drawn from the next squares too; the small things are drawn
 * near by only. A rock is solid where it is drawn.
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

import { seeded } from './styles.js';
import { climateOf } from './climate.js';

/* By climate: [how many outcrops, rocks, bushes and tufts there are, each
 * as a chance a spot of its grid has one], what a rock is made of, what a
 * bush is, and what a tuft is. */
const WILDS = {
  desert: [0.3, 0.16, 0.1, 0.03, 'ewMud', 'ewScrub', 'ewScrub'],
  red: [0.22, 0.12, 0.2, 0.3, 'ewRock', 'ewGum', 'ewScrub'],
  steppe: [0.14, 0.1, 0.14, 0.34, 'ewCliff', 'ewGum', 'ewMeadow'],
  savanna: [0.1, 0.07, 0.16, 0.34, 'ewCliff', 'ewGum', 'ewMeadow'],
  dry: [0.14, 0.1, 0.24, 0.2, 'ewCliff', 'ewLeafDeep', 'ewMeadow'],
  temperate: [0.03, 0.04, 0.1, 0.24, 'ewCliff', 'ewLeafDeep', 'ewLeaf'],
  boreal: [0.1, 0.1, 0.1, 0.2, 'ewCliff', 'ewPine', 'ewLeaf'],
  tundra: [0.18, 0.2, 0.06, 0.24, 'ewCliff', 'ewPine', 'ewMeadow'],
  rain: [0.03, 0.03, 0.4, 0.34, 'ewCliff', 'ewLeafDeep', 'ewLeaf'],
  ice: [0.12, 0.12, 0, 0, 'ewSnow', '', ''],
};

/* A lump of rock of twelve corners, none where a ball's would be. */
const T = (1 + Math.sqrt(5)) / 2;
const CORNERS = [[-1, T, 0], [1, T, 0], [-1, -T, 0], [1, -T, 0], [0, -1, T], [0, 1, T], [0, -1, -T], [0, 1, -T], [T, 0, -1], [T, 0, 1], [-T, 0, -1], [-T, 0, 1]].map((p) => p.map((v) => v / Math.hypot(1, T)));
const FACES = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];

/* One rock: r across the ground, h over it, a third as deep again under. */
function rock(S, I, mat, x, y, g, r, h, name) {
  const turn = seeded(name, 1) * 6.283;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const long = 0.75 + seeded(name, 2) * 0.5;
  const P = CORNERS.map((p, i) => {
    const k = 0.78 + seeded(name, 10 + i) * 0.4;
    const [a, b] = [p[0] * r * long * k, p[2] * (r / long) * k];
    /* a flat top more often than a point */
    return [x + a * c - b * s, g + Math.min(0.86, p[1] * k) * h, -(y + a * s + b * c)];
  });
  for (const [a, b, e] of FACES) {
    if (Math.max(P[a][1], P[b][1], P[e][1]) > g - h * 0.2) {
      S.tri(mat, P[a], P[e], P[b]);
    }
  }
  if (I) {
    /* a post up the middle and a wider one low down, inside what is drawn */
    const w = r * Math.min(long, 1 / long);
    I.P.cap(mat, [x, g - h * 0.3, -y], [x, Math.max(g, g + h * 0.84 - w * 0.6), -y], w * 0.6, { draw: false, kind: 'obstacle', name: 'rock' });
    if (long > 1.12 || long < 0.89) {
      const [u, v] = long > 1 ? [c, s] : [-s, c];
      const o = r * Math.max(long, 1 / long) - w * 0.8;
      const top = g + Math.max(0, h * 0.5 - w * 0.5);
      I.P.cap(mat, [x - u * o, top, -(y - v * o)], [x + u * o, top, -(y + v * o)], w * 0.5, { draw: false, kind: 'obstacle', name: 'rock' });
    }
  }
}

/* A crowd of rocks round one tall one. */
function outcrop(S, I, mat, x, y, world, name) {
  const big = 2.6 + seeded(name, 4) ** 2 * 6.5;
  const tall = big * (0.9 + seeded(name, 5) * 0.9);
  rock(S, I, mat, x, y, world.ground(x, y), big, tall, name);
  const n = 2 + Math.floor(seeded(name, 6) * 4);
  for (let i = 0; i < n; i += 1) {
    const a = seeded(name, 30 + i) * 6.283;
    const r = big * (0.3 + seeded(name, 40 + i) * 0.4);
    const [px, py] = [x + Math.cos(a) * (big + r * 0.3), y + Math.sin(a) * (big + r * 0.3)];
    rock(S, I, mat, px, py, world.ground(px, py), r, r * (0.7 + seeded(name, 50 + i) * 1.1), `${name}.${i}`);
  }
}

function cactus(I, x, y, g, name) {
  const h = 2.6 + seeded(name, 5) * 3;
  const post = (a, b, r) => {
    I.cyl('ewPine', a, b, r, 7, r * 0.86);
    I.ball('ewPine', b[0], b[1], b[2], r * 0.88, 0.8);
    I.cap('ewPine', a, b, r, { kind: 'pole', name: 'cactus', draw: false });
  };
  post([x, g - 0.3, -y], [x, g + h, -y], 0.28);
  const t = seeded(name, 6) * 6.283;
  for (const k of seeded(name, 7) < 0.7 ? [0, 1] : [0]) {
    const [dx, dz] = [Math.cos(t + k * 3), Math.sin(t + k * 3)];
    const low = g + h * (0.34 + k * 0.14);
    post([x, low, -y], [x + dx * 0.95, low + 0.12, -y + dz * 0.95], 0.17);
    post([x + dx * 0.95, low, -y + dz * 0.95], [x + dx * 0.95, low + h * 0.34, -y + dz * 0.95], 0.18);
  }
}

/* A few blades, wider than a real one's or the pen is all there is of it. */
function tuft(S, mat, x, y, g, name) {
  const n = 4;
  const h = 0.55 + seeded(name, 5) * 0.55;
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * 6.283 + seeded(name, 6) * 6;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const w = 0.16;
    const A = [x + c * 0.06 - s * w, g - 0.1, -(y + s * 0.06 + c * w)];
    const B = [x + c * 0.06 + s * w, g - 0.1, -(y + s * 0.06 - c * w)];
    const C = [x + c * h * 0.55, g + h * (0.75 + (i % 2) * 0.3), -(y + s * h * 0.55)];
    S.tri(mat, A, B, C);
    S.tri(mat, A, C, B);
  }
}

/*
 * All of it in the box. `I` is there for the squares round the craft; from
 * further off there are the outcrops only.
 */
export function wilds(world, S, I, box, spare = 1) {
  const at = world.where((box[0] + box[2]) / 2, (box[1] + box[3]) / 2);
  const land = WILDS[climateOf(at)];
  const [crags, rocks, bushes, tufts, stone, leaf, blade] = land;
  const steep = (x, y) => Math.hypot(world.ground(x + 3, y) - world.ground(x - 3, y), world.ground(x, y + 3) - world.ground(x, y - 3)) / 6;
  const white = (x, y) => world.ground(x, y) + world.sea > world.snow(x, y);
  for (const [x, y, k, name] of world.wild(box, 60, 'crag', 9, 0.6)) {
    if (k < crags + Math.min(0.4, steep(x, y) * 0.8)) {
      outcrop(S, I, stone, x, y, world, name);
    }
  }
  if (!I) {
    return;
  }
  for (const [x, y, k, name] of world.wild(box, 14, 'rock', 2, 0.6)) {
    if (k < (rocks + Math.min(0.3, steep(x, y) * 0.5)) * spare) {
      const r = 0.35 + seeded(name, 4) ** 3 * 1.9;
      rock(S, I, stone, x, y, world.ground(x, y), r, r * (0.7 + seeded(name, 5) * 0.8), name);
    }
  }
  /* the cactus of the films grows in the Americas and nowhere else */
  const prickly = climateOf(at) === 'desert' && at[1] < -60 && at[1] > -120;
  for (const [x, y, k, name] of world.wild(box, 9, 'bush', 1.5, 1)) {
    if (k > bushes * spare || white(x, y)) {
      continue;
    }
    const g = world.ground(x, y);
    if (prickly && seeded(name, 8) < 0.45) {
      cactus(I, x, y, g, name);
      continue;
    }
    const r = 0.5 + seeded(name, 4) * 0.6;
    for (const o of [0, 1]) {
      const a = seeded(name, 9) * 6.283 + o * 2.6;
      const q = r * (1 - o * 0.3);
      const c = [x + Math.cos(a) * r * 0.55, g + q * 0.35, -(y + Math.sin(a) * r * 0.55)];
      I.ball(leaf, ...c, q, 0.8);
      I.P.cap('ewLeaf', c, [c[0], c[1] + 0.05, c[2]], q * 0.6, { draw: false, kind: 'canopy', name: 'bush' });
    }
  }
  S.lod = 'mm';
  for (const [x, y, k, name] of world.wild(box, 4.5, 'tuft', 0.6, 1)) {
    if (k < tufts * spare && !white(x, y)) {
      tuft(S, blade, x, y, world.ground(x, y), name);
    }
  }
  S.lod = '';
}
