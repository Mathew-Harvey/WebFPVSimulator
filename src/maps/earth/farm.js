/*
 * farm.js: what stands on the fields of a live place, close up.
 *
 * ./fields.js says where each field is and what colour. From low over one
 * there was nothing on it but its colour. A deep green one has its crop in
 * rows, vines where it is dry and maize where it is not, a cut one has bales
 * on it, and in the countries that fence their land a hedge or a rail runs
 * round it, with a gate left open at every corner.
 *
 * Copyright (C) 2026 The WebFPVSimulator Authors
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
import { regionOf } from './books.js';
import { inRing } from './live.js';

/* A row's pitch, and how high and how wide it is at the foot. */
const VINES = { pitch: 3.6, h: 1.45, w: 0.8, mat: 'ewLeafDeep', stem: 0.3 };
const MAIZE = { pitch: 4, h: 1.9, w: 1.5, mat: 'ewCrop', stem: 0 };
const STEP = 15;

/* The way the longest side of a field runs, as a unit vector. */
function layOf(ring) {
  let best = [1, 0];
  let long = 0;
  ring.forEach((a, k) => {
    const b = ring[(k + 1) % ring.length];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l > long) {
      long = l;
      best = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    }
  });
  return best;
}

/* The parts of a line, from s0 to s1 along u at t across it, in the rings. */
function within(rings, u, t, s0, s1) {
  const cut = [];
  for (const r of rings) {
    for (let k = 0; k < r.length; k += 1) {
      const [a, b] = [r[k], r[(k + 1) % r.length]];
      const ta = a[1] * u[0] - a[0] * u[1] - t;
      const tb = b[1] * u[0] - b[0] * u[1] - t;
      if ((ta > 0) !== (tb > 0)) {
        const f = ta / (ta - tb);
        cut.push((a[0] + (b[0] - a[0]) * f) * u[0] + (a[1] + (b[1] - a[1]) * f) * u[1]);
      }
    }
  }
  cut.sort((a, b) => a - b);
  const out = [];
  for (let k = 0; k + 1 < cut.length; k += 2) {
    const [a, b] = [Math.max(s0, cut[k]), Math.min(s1, cut[k + 1])];
    if (b > a) {
      out.push([a, b]);
    }
  }
  return out;
}

/* A bank of leaves from a to b in the plan, on the ground at both ends. */
export function bank(world, S, I, a, b, { h, w, mat, stem }, name) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (l < 1.5) {
    return;
  }
  const o = [(-(b[1] - a[1]) / l) * w * 0.5, ((b[0] - a[0]) / l) * w * 0.5];
  const [ga, gb] = [world.ground(...a), world.ground(...b)];
  const V = (p, g, side, up, k) => [p[0] + o[0] * side * k, g + up, -(p[1] + o[1] * side * k)];
  const low = stem || -0.2;
  /* two sides and a top, narrower than the foot */
  const at = (p, g) => [V(p, g, -1, low, 1), V(p, g, -1, h, 0.55), V(p, g, 1, h, 0.55), V(p, g, 1, low, 1)];
  const [P, Q] = [at(a, ga), at(b, gb)];
  for (let k = 0; k < 3; k += 1) {
    S.quad(mat, P[k], Q[k], Q[k + 1], P[k + 1]);
  }
  S.quad(mat, P[3], P[0], P[1], P[2]);
  S.quad(mat, Q[0], Q[3], Q[2], Q[1]);
  const r = w * 0.36;
  I.P.cap(mat, [a[0], ga + h - r, -a[1]], [b[0], gb + h - r, -b[1]], r, { draw: false, kind: 'canopy', name });
  if (h > 1.6) {
    I.P.cap(mat, [a[0], ga + h * 0.4, -a[1]], [b[0], gb + h * 0.4, -b[1]], r, { draw: false, kind: 'canopy', name });
  }
}

/* A rail fence from a to b: a post at the near end and two rails. */
function rail(world, S, I, a, b) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (l < 1.5) {
    return;
  }
  const o = [(-(b[1] - a[1]) / l) * 0.05, ((b[0] - a[0]) / l) * 0.05];
  const [ga, gb] = [world.ground(...a), world.ground(...b)];
  const V = (p, g, side, up) => [p[0] + o[0] * side, g + up, -(p[1] + o[1] * side)];
  for (const h of [0.55, 1.05]) {
    S.quad('ewTimber', V(a, ga, -1, h), V(b, gb, -1, h), V(b, gb, -1, h + 0.14), V(a, ga, -1, h + 0.14));
    S.quad('ewTimber', V(b, gb, 1, h), V(a, ga, 1, h), V(a, ga, 1, h + 0.14), V(b, gb, 1, h + 0.14));
    I.P.cap('ewTimber', [a[0], ga + h + 0.07, -a[1]], [b[0], gb + h + 0.07, -b[1]], 0.08, { draw: false, kind: 'pole', name: 'rail' });
  }
  for (const [p, g] of [[a, ga], [b, gb]]) {
    I.cap('ewTimber', [p[0], g - 0.2, -p[1]], [p[0], g + 1.25, -p[1]], 0.08, { kind: 'pole', name: 'post' });
  }
}

/* A bale on its side, as high as a man. */
export function bale(world, S, I, x, y, name) {
  const turn = seeded(name, 5) * 6.283;
  const [c, s] = [Math.cos(turn) * 0.7, Math.sin(turn) * 0.7];
  const r = 0.9;
  const g = world.ground(x, y) + r - 0.08;
  /* round the roll, with an end to it: a corner, at either end */
  const at = (k, end) => {
    const [u, v] = [Math.cos((k / 9) * 6.28319) * r, Math.sin((k / 9) * 6.28319) * r];
    return [x + c * end - (s / 0.7) * u, g + v, -(y + s * end + (c / 0.7) * u)];
  };
  for (let k = 0; k < 9; k += 1) {
    S.quad('ewScrub', at(k, -1), at(k + 1, -1), at(k + 1, 1), at(k, 1));
    S.tri('ewWheat', at(k + 1, 1), [x + c, g, -(y + s)], at(k, 1));
    S.tri('ewWheat', at(k, -1), [x - c, g, -(y - s)], at(k + 1, -1));
  }
  I.P.cap('ewScrub', [x - c * 0.3, g, -(y - s * 0.3)], [x + c * 0.3, g, -(y + s * 0.3)], 0.82, { draw: false, kind: 'obstacle', name: 'bale' });
}

/*
 * All of it in the box, which is a part of a square close to the craft.
 * `spare` under one is a slow computer, whose rows are wider apart.
 */
export function farm(world, S, I, box, spare = 1) {
  const fields = world.fields(box);
  if (!fields.length) {
    return;
  }
  const mid = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
  const at = world.where(...mid);
  const [climate, region] = [climateOf(at), regionOf(at)];
  const { wet, taken, homes } = world.open(box, 20);
  const flat = (x, y) => Math.hypot(world.ground(x + 4, y) - world.ground(x - 4, y), world.ground(x, y + 4) - world.ground(x, y - 4)) < 2.6;
  const holds = (x, y) => x >= box[0] && x < box[2] && y >= box[1] && y < box[3];
  const free = (x, y, room) => Math.hypot(x - world.spawn.x, y - world.spawn.y) > 14 && !taken(x, y, room) && !wet(x, y) && !homes(x, y) && flat(x, y);
  /* the first that has a spot is the one that is seen there */
  const inside = (f, x, y) => x > f.box[0] && x < f.box[2] && y > f.box[1] && y < f.box[3] && inRing(f.rings[0], x, y) && !f.rings.slice(1).some((r) => inRing(r, x, y));
  const owner = (x, y) => fields.findIndex((f) => inside(f, x, y));
  const rice = climate === 'rain' || (at[0] < 28 && at[0] > -11 && at[1] > 60);
  const hedged = ['britain', 'nordic'].includes(region) || (region === 'europe' && at[1] < 2 && at[0] > 46) || at[1] > 166;
  const railed = !hedged && ['america', 'south'].includes(region) && climate !== 'desert';

  fields.forEach((f, n) => {
    const name = `f${Math.round(f.box[0])}.${Math.round(f.box[1])}`;
    /* ROWS */
    const vines = climate === 'dry' && /^ewCrop/.test(f.crop) && seeded(name, 1) < 0.7;
    const maize = !vines && !rice && ['temperate', 'savanna', 'steppe'].includes(climate) && f.crop === 'ewCropDeep' && seeded(name, 1) < 0.6;
    if (vines || maize) {
      const row = vines ? VINES : MAIZE;
      const pitch = row.pitch * (spare < 1 ? 1.5 : 1);
      const u = layOf(f.rings[0]);
      const S0 = [[box[0], box[1]], [box[2], box[1]], [box[2], box[3]], [box[0], box[3]]].map(([x, y]) => [x * u[0] + y * u[1], y * u[0] - x * u[1]]);
      const [s0, s1] = [Math.min(...S0.map((p) => p[0])), Math.max(...S0.map((p) => p[0]))];
      const [t0, t1] = [Math.min(...S0.map((p) => p[1])), Math.max(...S0.map((p) => p[1]))];
      const spot = (s, t) => [s * u[0] - t * u[1], s * u[1] + t * u[0]];
      for (let k = Math.ceil(t0 / pitch); k * pitch < t1; k += 1) {
        const t = k * pitch;
        for (const [a, b] of within(f.rings, u, t, s0, s1)) {
          /* a length at a time off one measure, so two squares agree */
          for (let m = Math.floor(a / STEP); m * STEP < b; m += 1) {
            const [p, q] = [Math.max(a + 3, m * STEP), Math.min(b - 3, (m + 1) * STEP - (m % 5 ? 0 : 5))];
            const c = spot((m + 0.5) * STEP, t);
            if (q - p > 3 && holds(...c) && [p, (p + q) / 2, q].every((s) => free(...spot(s, t), 2) && owner(...spot(s, t)) === n)) {
              bank(world, S, I, spot(p, t), spot(q, t), row, vines ? 'vines' : 'maize');
            }
          }
        }
      }
    }
    /* THE EDGE, once for the two fields it lies between */
    if (hedged || railed) {
      for (const ring of f.rings) {
        ring.forEach((a, k) => {
          const b = ring[(k + 1) % ring.length];
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (l < 24 || Math.max(a[0], b[0]) < box[0] || Math.min(a[0], b[0]) > box[2] || Math.max(a[1], b[1]) < box[1] || Math.min(a[1], b[1]) > box[3]) {
            return;
          }
          const d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
          const count = Math.max(1, Math.round((l - 12) / 12));
          const long = (l - 12) / count;
          for (let m = 0; m < count; m += 1) {
            const [p, q] = [m, m + 1].map((v) => [a[0] + d[0] * (6 + v * long), a[1] + d[1] * (6 + v * long)]);
            const c = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
            const out = owner(c[0] + d[1] * 14, c[1] - d[0] * 14);
            if (holds(...c) && !(out >= 0 && out < n) && [p, c, q].every((v) => free(...v, 1.5))) {
              if (hedged) {
                bank(world, S, I, p, q, { h: 1.3 + seeded(name, 20 + m) * 0.7, w: 1.5, mat: 'ewLeafDeep', stem: 0 }, 'hedge');
              } else {
                const e = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
                rail(world, S, I, p, e);
                rail(world, S, I, e, q);
              }
            }
          }
        });
      }
    }
  });

  /* BALES, where the straw has been cut */
  const step = 30;
  for (let i = Math.floor(box[0] / step); i * step < box[2]; i += 1) {
    for (let j = Math.floor(box[1] / step); j * step < box[3]; j += 1) {
      const name = `bale${i}.${j}`;
      const [x, y] = [(i + 0.2 + seeded(name, 1) * 0.6) * step, (j + 0.2 + seeded(name, 2) * 0.6) * step];
      const n = seeded(name, 3) < 0.6 && holds(x, y) ? owner(x, y) : -1;
      if (n >= 0 && fields[n].crop === 'ewStubble' && !rice && free(x, y, 2) && [[4, 0], [-4, 0], [0, 4], [0, -4]].every(([u, v]) => owner(x + u, y + v) === n)) {
        bale(world, S, I, x, y, name);
      }
    }
  }
}
