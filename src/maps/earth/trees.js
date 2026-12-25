/*
 * trees.js: the trees of a real place, and which of them grow where. Each is
 * a trunk and a crown that can be flown round, and the crown's solids are
 * smaller than its leaves, so a brush with the outside is only a brush.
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

import { climateOf } from './climate.js';

/* A date palm: a leaning trunk and a burst of drooping fronds. */
export function palm(S, I, x, z, h, r) {
  const a0 = r.range(0, 6.28);
  const t = [x + Math.cos(a0) * h * 0.08, h, z + Math.sin(a0) * h * 0.08];
  I.cyl('ewBark', [x, -0.1, z], t, 0.26, 7, 0.17);
  I.cap('ewBark', [x, 0, z], t, 0.22, { kind: 'tree', name: 'trunk', draw: false });
  const n = 13;
  for (let k = 0; k < n; k += 1) {
    const a = a0 + (k * 6.2832) / n + r.range(-0.15, 0.15);
    const up = k % 2 ? 0.95 : 0.35;
    const l = h * 0.2 + 1.5;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const at = (o, y, w) => [t[0] + c * o - s * w, t[1] + y, t[2] + s * o + c * w];
    const m = k % 3 ? 'ewLeafDeep' : 'ewLeaf';
    const [p, q, e] = [at(0.1, 0, 0), l * 0.5, l];
    const [ml, mr, end] = [at(q, up, 0.42), at(q, up, -0.42), at(e, up - 1.5, 0)];
    for (const f of [[p, ml, mr], [ml, end, mr]]) {
      S.tri(m, ...f);
      S.tri(m, f[0], f[2], f[1]);
    }
  }
  I.P.cap('ewLeaf', [t[0], t[1] - 0.1, t[2]], [t[0], t[1] + 0.3, t[2]], 1.1, { draw: false, kind: 'canopy', name: 'crown' });
}

const STREET = ['ewLeaf', 'ewLeafDeep', 'ewLeaf', 'ewLeafDeep', 'ewLeafGold'];

/* A street tree: a mottled trunk that forks, and a full crown of many
 * lumps shaded as one round mass. In a `thick` wood, where one crown runs
 * into the next and no limb is seen, it is a trunk and a few big lumps. */
export function plane(I, x, z, h, r, tones = STREET, thick = false) {
  const tone = tones[r.int(0, tones.length - 1)];
  const top = h * 0.34;
  const tr = 0.12 + h * 0.017;
  I.cyl('ewBark', [x, -0.1, z], [x, 0.7, z], tr * 1.6, 8, tr * 1.05);
  I.cyl('ewBark', [x, 0.7, z], [x, top + 0.2, z], tr * 1.05, 8, tr * 0.85);
  I.cap('ewBark', [x, -0.2, z], [x, top, z], tr, { kind: 'tree', name: 'trunk', draw: false });
  const R = h * 0.4;
  const Rv = h * 0.33;
  const cy = h * 0.66;
  const a0 = r.range(0, 6.28);
  for (let k = 0; k < (thick ? 0 : 4); k += 1) {
    const a = a0 + k * 1.57;
    const e = [x + Math.cos(a) * R * 0.55, cy - Rv * 0.15, z + Math.sin(a) * R * 0.55];
    I.cyl('ewBark', [x, top - 0.1, z], e, tr * 0.62, 6, tr * 0.3);
    I.cap('ewBark', [x, top - 0.1, z], e, tr * 0.4, { kind: 'tree', name: 'limb', draw: false });
  }
  const lump = (lx, ly, lz, lr, sy, solid) => {
    I.ball(tone, lx, ly, lz, lr, sy);
    Object.assign(I.balls[I.balls.length - 1], { crown: [x, cy, z], crownSy: Rv / R });
    I.P.cap('ewLeaf', [lx, ly - 0.05, lz], [lx, ly + 0.05, lz], lr * solid, { draw: false, kind: 'canopy', name: 'crown' });
  };
  lump(x, cy, z, R * 0.74, Rv / R, 0.7);
  const n = thick ? 5 : 13;
  for (let k = 0; k < n; k += 1) {
    /* evenly over the crown, golden angle by golden angle, low skirt first */
    const el = Math.asin(-0.45 + (1.35 * (k + 0.5)) / n);
    const az = a0 + k * 2.39996;
    const lr = R * (thick ? r.range(0.5, 0.62) : r.range(0.32, 0.42));
    lump(x + Math.cos(az) * Math.cos(el) * (R - lr * 0.45), cy + Math.sin(el) * (Rv - lr * 0.35), z + Math.sin(az) * Math.cos(el) * (R - lr * 0.45), lr, 0.88, 0.62);
  }
}

/* A crown of a few flat clumps on bare limbs: a gum, an acacia, a stone
 * pine, by how high, how wide and how flat. */
function clumped(I, x, z, h, r, { tone, bark, wide, flat, from, lumps }, thick) {
  lumps = thick ? 4 : lumps;
  const lean = r.range(0, 6.28);
  const fork = [x + Math.cos(lean) * h * 0.05, h * from, z + Math.sin(lean) * h * 0.05];
  const tr = 0.1 + h * 0.013;
  I.cyl(bark, [x, -0.2, z], fork, tr * 1.3, 7, tr * 0.8);
  I.cap(bark, [x, -0.2, z], fork, tr, { kind: 'tree', name: 'trunk', draw: false });
  const cy = h * (from + (1 - from) * 0.62);
  for (let k = 0; k < lumps; k += 1) {
    const a = lean + (k * 6.2832) / (lumps - 1);
    const mid = k === lumps - 1;
    const R = h * wide * (mid ? 0.1 : r.range(0.5, 0.72));
    const c = [x + Math.cos(a) * R, cy + h * (mid ? 0.1 : r.range(-0.05, 0.05)), z + Math.sin(a) * R];
    const lr = h * wide * r.range(0.42, 0.56);
    I.cyl(bark, fork, [c[0], c[1] - lr * flat * 0.4, c[2]], tr * 0.55, 5, tr * 0.22);
    I.ball(tone, c[0], c[1], c[2], lr, flat);
    Object.assign(I.balls[I.balls.length - 1], { crown: [x, cy - h * 0.1, z], crownSy: 0.6 });
    I.P.cap('ewLeaf', [c[0], c[1] - 0.05, c[2]], [c[0], c[1] + 0.05, c[2]], lr * Math.min(0.7, flat), { draw: false, kind: 'canopy', name: 'crown' });
  }
}

/* A fir: skirts, one over the next, white where the snow lies. */
function fir(I, x, z, h, r, snow) {
  const tone = r.next() < 0.7 ? 'ewPine' : 'ewLeafDeep';
  I.cyl('ewBark', [x, -0.2, z], [x, h * 0.3, z], 0.1 + h * 0.014, 6, 0.08 + h * 0.01);
  I.cap('ewBark', [x, -0.2, z], [x, h * 0.9, z], 0.1 + h * 0.012, { kind: 'tree', name: 'trunk', draw: false });
  const n = 4;
  for (let k = 0; k < n; k += 1) {
    const y = h * (0.14 + k * 0.2);
    const w = h * (0.25 - k * 0.05);
    const top = y + h * (k === n - 1 ? 0.27 : 0.3);
    I.cyl(tone, [x, y, z], [x, top, z], w, 9, k === n - 1 ? 0.02 : w * 0.22);
    if (snow) {
      const f = 0.45;
      I.cyl('ewSnow', [x, y + (top - y) * f, z], [x, top + 0.06, z], w * (1 - f) + w * 0.22 * f + 0.07, 9, k === n - 1 ? 0.04 : w * 0.24);
    }
    I.P.cap('ewLeaf', [x, y + h * 0.07, z], [x, y + h * 0.12, z], w * 0.55, { draw: false, kind: 'canopy', name: 'crown' });
  }
}

/* A cypress: a dark flame. */
function cypress(I, x, z, h, r) {
  const w = h * r.range(0.09, 0.12);
  I.cyl('ewBark', [x, -0.2, z], [x, h * 0.1, z], 0.16, 6, 0.14);
  I.cyl('ewPine', [x, h * 0.06, z], [x, h * 0.4, z], w * 0.55, 9, w);
  I.cyl('ewPine', [x, h * 0.4, z], [x, h, z], w, 9, 0.03);
  I.cap('ewBark', [x, 0, z], [x, h * 0.8, z], w * 0.6, { kind: 'tree', name: 'trunk', draw: false });
}

const GREEN = ['ewLeaf', 'ewLeafDeep'];
const KINDS = {
  street: (S, I, x, z, h, r, thick) => plane(I, x, z, h, r, STREET, thick),
  green: (S, I, x, z, h, r, thick) => plane(I, x, z, h, r, GREEN, thick),
  blossom: (S, I, x, z, h, r, thick) => plane(I, x, z, h * 0.8, r, ['ewBlossom'], thick),
  palm,
  gum: (S, I, x, z, h, r, thick) => clumped(I, x, z, h * 1.25, r, { tone: 'ewGum', bark: 'ewPale', wide: 0.3, flat: 0.62, from: 0.45, lumps: 6 }, thick),
  acacia: (S, I, x, z, h, r, thick) => clumped(I, x, z, h * 0.85, r, { tone: r.next() < 0.5 ? 'ewGum' : 'ewLeaf', bark: 'ewBark', wide: 0.55, flat: 0.32, from: 0.42, lumps: 6 }, thick),
  stonepine: (S, I, x, z, h, r, thick) => clumped(I, x, z, h * 1.2, r, { tone: 'ewPine', bark: 'ewBrown', wide: 0.38, flat: 0.5, from: 0.55, lumps: 5 }, thick),
  fir: (S, I, x, z, h, r) => fir(I, x, z, h * 1.15, r, false),
  whitefir: (S, I, x, z, h, r) => fir(I, x, z, h, r, true),
  smallfir: (S, I, x, z, h, r) => fir(I, x, z, h * 0.55, r, false),
  cypress: (S, I, x, z, h, r) => cypress(I, x, z, h * 1.25, r),
};

/* What a place's trees are, by climate: [kind, how many in ten]. */
const GROW = {
  rain: [['palm', 5], ['green', 5]],
  savanna: [['acacia', 5], ['green', 3], ['palm', 2]],
  desert: [['palm', 9], ['acacia', 1]],
  red: [['gum', 10]],
  steppe: [['green', 5], ['acacia', 3], ['fir', 2]],
  dry: [['stonepine', 3], ['cypress', 3], ['green', 3], ['palm', 1]],
  temperate: [['street', 10]],
  boreal: [['fir', 7], ['street', 3]],
  tundra: [['smallfir', 10]],
  ice: [],
};
/* Up a mountain it is another country: `high` metres over the sea there are
 * no palms and then only what stands the snow. The rim of the Grand Canyon
 * was a grove of dates. */
export function treesOf([lat, lon], high = 0) {
  const mix = lowland([lat, lon]);
  const far = Math.abs(lat);
  const c = climateOf([lat, lon]);
  if (high < 700 || !mix.length || ['boreal', 'tundra', 'red'].includes(c) || mix[0][0] === 'gum') {
    return mix;
  }
  const cold = far < 30 ? 2900 : far < 40 ? 1800 : 1500;
  const south = lat < 0 && lon > 10 && lon < 50;
  if (high > cold && !south) {
    return [['fir', 8], ['green', 2]];
  }
  const cool = far >= 30 && high > cold - 700 && !south;
  if (cool) {
    return [['fir', 4], ['green', 4], ['street', 2]];
  }
  const kept = high > 1200 || far > 23 ? mix.filter(([kind]) => kind !== 'palm') : mix;
  return kept.some(([kind]) => kind !== 'acacia') ? kept : [...kept, ['green', 3]];
}

function lowland([lat, lon]) {
  const c = climateOf([lat, lon]);
  if (lat < -10 && lat > -44 && lon > 112 && lon < 154.5 && c !== 'rain') {
    return c === 'savanna' ? [['gum', 6], ['palm', 4]] : [['gum', 7], ['street', 3]];
  }
  if (c === 'temperate') {
    if (lat > 30 && lat < 46 && lon > 129 && lon < 146) {
      return [['street', 5], ['blossom', 3], ['fir', 2]];
    }
    if (lat < 30 && lat > -30) {
      return [['green', 7], ['palm', 3]];
    }
    if (Math.abs(lat) > 50) {
      return [['street', 8], ['fir', 2]];
    }
  }
  return GROW[c];
}

/* One tree of the place, chosen by where it stands. `white` is snow on the
 * ground there, `thick` a wood too full to draw every limb. */
export function grow(S, I, x, z, h, r, mix, white, thick) {
  let k = r.next() * mix.reduce((t, m) => t + m[1], 0);
  for (const [kind, n] of mix) {
    k -= n;
    if (k <= 0) {
      KINDS[white && /fir/.test(kind) ? 'whitefir' : kind](S, I, x, z, h, r, thick);
      return;
    }
  }
}
