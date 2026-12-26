/*
 * build.js: everything that stands on a real track, as solids and as lists
 * of what to draw, from what was measured there (ID.data.js), what the maps
 * say (ID.place.js) and what somebody who has seen it says (ID.js).
 *
 * buildReal(course) gives what ../build.js buildCourse gives, and the hill's
 * own besides: its trees, its litter and the picture of its ground.
 *
 * What ID.js may say, besides the course's own (./course.js):
 *
 *   woods(t, roll)     which kind of tree one is
 *   start, arch        { hut: false }, { m, band } : their own colours
 *   tape               [[s0, s1], ...] where there is none
 *   vinyl              [[s0, s1, side, print], ...] printed barriers
 *   crowd              [[s0, s1, side, share, rows], ...]
 *   boulders           [[s, off, r, h], ...], off to the left
 *   houses             { wall, base, roof, flat } : what they are built of
 *   yards, lakes, roads, streams   more ground of a kind than the map has
 *   pads               the colour of the mattresses on trees, or false
 *   dress(B, K, F)     whatever only this place has, F being ./furniture.js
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

import { rng } from '../../northpole/frame.js';
import { pointAt } from '../course.js';
import { person, rock } from '../build.js';
import { Hill } from './hill.js';
import { realGround } from './ground.js';
import { reliefOf } from './relief.js';
import { spotsOf } from './spot.js';
import { overhangs, treeSolids, treesOf } from './forest.js';
import { gable } from './gable.js';
import * as FURNITURE from './furniture.js';

const TAU = 6.283185307179586;

/* ------------------------------------------------------------------ */
/* Along the line                                                      */
/* ------------------------------------------------------------------ */

/* The place d to the left of s, and the way down the line there. */
function placer(course) {
  const P = {};
  return (s, d, out = {}) => {
    if (s < 0) {
      pointAt(course, 0, P);
      P.x += P.hx * s;
      P.z += P.hz * s;
    } else {
      pointAt(course, Math.min(s, course.length), P);
    }
    out.x = P.x + P.hz * d;
    out.z = P.z - P.hx * d;
    out.hx = P.hx;
    out.hz = P.hz;
    return out;
  };
}

/* THE START HUT: a timber box on the shoulder with a gable over it, its back
 * open to whoever is waiting, and the ramp out of the front. */
function startHut(B, K) {
  const { at, course, look } = K;
  const y = course.surf(0);
  const half = course.halfAt(0) + 0.45;
  const p = at(0.4, 0);
  const way = [p.hx, p.hz];
  const len = 4.4;
  const c = at(-1.5, 0);
  B.slab(look.deck, c.x, y - 0.5, c.z, way, len, 0.5 - 0.02, half * 2, { name: 'start deck' });
  for (const sd of [1, -1]) {
    const w = at(-1.5, sd * half);
    B.slab(look.wall, w.x, y - 0.4, w.z, way, len, 1.5, 0.1, { name: 'start hut' });
    for (const s of [-3.6, 0.6]) {
      const q = at(s, sd * half);
      B.post(look.post, q.x, q.z, K.ground.land(q.x, q.z) - 0.6, y + 2.9, 0.09, { name: 'start hut' });
    }
    B.dress(() => {
      for (let k = 0; k < 9; k += 1) {
        const q = at(-3.6 + k * 0.52, sd * (half + 0.06));
        B.slab(look.trim, q.x, y - 0.38, q.z, way, 0.05, 1.42, 0.04);
      }
    });
  }
  gable(B, look.roof, look.wall, [c.x, c.z], way, len + 1.0, half * 2 + 0.9, y + 2.85, 0.42, 0.14);
  /* its boards: over the way out, and over the way in */
  const wide = Math.min(half * 2 - 0.2, 4);
  for (const [s, f] of [[0.72, 1], [-3.72, -1]]) {
    const q = at(s, 0);
    B.slab('dhBanner', q.x, y + 2.5, q.z, way, 0.08, wide / 4 + 0.06, wide + 0.06, { name: 'start board' });
    B.prints.push({ c: [q.x, q.z], face: [p.hx * f, p.hz * f], print: 'word', y: y + 2.53 + wide / 8, w: wide, h: wide / 4, d: 0.055 });
  }
  /* the wand the clock starts on, and its box */
  const g = at(0.1, half - 0.5);
  B.post('dhMetal', g.x, g.z, y, y + 0.75, 0.05, { name: 'start gate' });
  B.clearing(c.x, c.z, 6);
}

/* The box a ring fits best in: { c, way, len, wide, share }. */
function boxed(pts) {
  let best = null;
  let area = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[(i + 1) % pts.length];
    area += ax * bz - bx * az;
    const l = Math.sqrt((bx - ax) * (bx - ax) + (bz - az) * (bz - az));
    if (l < 1) {
      continue;
    }
    const ux = (bx - ax) / l;
    const uz = (bz - az) / l;
    let [u0, u1, v0, v1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const [x, z] of pts) {
      const u = x * ux + z * uz;
      const v = x * uz - z * ux;
      u0 = Math.min(u0, u);
      u1 = Math.max(u1, u);
      v0 = Math.min(v0, v);
      v1 = Math.max(v1, v);
    }
    const a = (u1 - u0) * (v1 - v0);
    if (!best || a < best.a - 0.01) {
      const u = (u0 + u1) / 2;
      const v = (v0 + v1) / 2;
      const long = u1 - u0 >= v1 - v0;
      best = {
        a, c: [ux * u + uz * v, uz * u - ux * v], way: long ? [ux, uz] : [uz, -ux], len: Math.max(u1 - u0, v1 - v0), wide: Math.min(u1 - u0, v1 - v0),
      };
    }
  }
  best.share = Math.abs(area) / 2 / best.a;
  return best;
}

/* A HOUSE off the map: its own footprint, as tall as it was measured, a
 * plinth, a storey of plaster and timber over it, windows down every wall,
 * and a gable when its plan is near enough a box. */
function house(B, K, q, i) {
  const { ground, R } = K;
  const h = q[0] / 10;
  const H = { wall: 'dhCedar', base: 'dhPlaster', roof: 'dhTileGrey', flat: 'dhConcrete', trim: 'dhFrame', shutter: 'dhShutter', pitch: 0.42, ...(K.spec.houses || {}), ...((K.spec.house || {})[i] || {}) };
  if (H.none) {
    return;
  }
  const pts = [];
  for (let k = 2; k + 1 < q.length; k += 2) {
    pts.push([q[k] / 10, q[k + 1] / 10]);
  }
  let lo = Infinity;
  let hi = -Infinity;
  for (const [x, z] of pts) {
    const g = ground.land(x, z);
    lo = Math.min(lo, g);
    hi = Math.max(hi, g);
  }
  const b = boxed(pts);
  B.clearing(b.c[0], b.c[1], Math.sqrt(b.len * b.len + b.wide * b.wide) / 2 * 0.8);
  const roofed = !H.level && b.share > 0.72 && b.wide < 24 && h > 2.4 && h < 19;
  const rise = roofed ? Math.min((b.wide / 2) * H.pitch, h * 0.42) : 0;
  const top = Math.max(hi + 2.3, lo + h - rise);
  const plan = roofed ? [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([u, v]) => [b.c[0] + b.way[0] * u * b.len / 2 + b.way[1] * v * b.wide / 2, b.c[1] + b.way[1] * u * b.len / 2 - b.way[0] * v * b.wide / 2]) : pts;
  const mid = Math.min(top - 0.6, hi + 2.7);
  B.ring(H.base, H.base, plan, lo - 1, mid, { name: 'house', cell: b.wide > 14 ? 3 : 1.5 });
  B.ring(H.wall, H.wall, plan.map(([x, z]) => [x + (x - b.c[0]) * 0.012, z + (z - b.c[1]) * 0.012]), mid, top, { name: 'house', cell: b.wide > 14 ? 3 : 1.5 });
  if (roofed) {
    gable(B, H.roof, H.wall, b.c, b.way, b.len + 1.7, b.wide + 1.7, top + 0.1, rise / (b.wide / 2), 0.24, 0.85);
    if (R.chance(0.7)) {
      const u = R.range(-0.25, 0.25) * b.len;
      const v = b.wide * 0.2;
      const x = b.c[0] + b.way[0] * u + b.way[1] * v;
      const z = b.c[1] + b.way[1] * u - b.way[0] * v;
      B.slab('dhStone', x, top, z, b.way, 0.9, rise + 0.9, 0.7, { name: 'chimney' });
      B.slab('dhStoneDark', x, top + rise + 0.9, z, b.way, 1.1, 0.14, 0.9, { solid: false });
    }
  } else {
    B.ring(H.flat, H.trim, plan.map(([x, z]) => [x + (x - b.c[0]) * 0.03, z + (z - b.c[1]) * 0.03]), top, top + 0.35, { name: 'roof', cell: 3 });
  }
  /* its windows, a row to a storey */
  const floors = Math.max(1, Math.floor((top - hi + 0.2) / 2.7));
  let turn = 0;
  for (let k = 0; k < plan.length; k += 1) {
    const [ax, az] = plan[k];
    const [bx, bz] = plan[(k + 1) % plan.length];
    turn += ax * bz - bx * az;
  }
  for (let k = 0; k < plan.length; k += 1) {
    const [ax, az] = plan[k];
    const [bx, bz] = plan[(k + 1) % plan.length];
    const l = Math.sqrt((bx - ax) * (bx - ax) + (bz - az) * (bz - az));
    if (l < 2.6) {
      continue;
    }
    const ux = (bx - ax) / l;
    const uz = (bz - az) / l;
    const face = turn > 0 ? [uz, -ux] : [-uz, ux];
    const n = Math.max(1, Math.floor(l / 2.9));
    /* the upper walls stand out by a share of how far they are out */
    const proud = Math.max(0, ((ax + bx) / 2 - b.c[0]) * face[0] + ((az + bz) / 2 - b.c[1]) * face[1]) * 0.012;
    for (let f = 0; f < floors; f += 1) {
      const y = hi + 0.95 + f * 2.7;
      if (y + 1.3 > top - 0.15) {
        continue;
      }
      for (let w = 0; w < n; w += 1) {
        const t = (w + 0.5) / n;
        const x = ax + (bx - ax) * t;
        const z = az + (bz - az) * t;
        if (y - ground.land(x + face[0], z + face[1]) < 0.5) {
          continue;
        }
        B.panes.push({
          m: 'dhWindow', f: { face, c: [x, z] }, d: y + 0.2 > mid ? 0.05 + proud : 0.05, u0: -0.5, u1: 0.5, y0: y, y1: y + 1.15, bare: { trim: H.trim, shutter: H.shutter, built: false },
        });
      }
      /* and a balcony along the long side that looks down the hill */
      if (f === 1 && roofed && l > 6 && ground.land((ax + bx) / 2 + face[0] * 8, (az + bz) / 2 + face[1] * 8) < lo + 0.5) {
        const [mx, mz] = [(ax + bx) / 2 + face[0] * 0.65, (az + bz) / 2 + face[1] * 0.65];
        B.slab(H.wall, mx, y - 1.05, mz, [ux, uz], l * 0.86, 0.14, 1.1, { name: 'balcony' });
        const [rx, rz] = [mx + face[0] * 0.52, mz + face[1] * 0.52];
        B.slab(H.wall, rx, y - 0.85, rz, [ux, uz], l * 0.86, 0.72, 0.06, { name: 'balcony' });
      }
    }
  }
}

/* A LIFT: its towers where they stand, its ropes hung between them, and the
 * cabins or the chairs on the ropes. */
function lift(B, K, q) {
  const { ground, place } = K;
  const sort = q[0];
  const pts = [];
  for (let k = 1; k + 1 < q.length; k += 2) {
    pts.push([q[k] / 10, q[k + 1] / 10]);
  }
  /* each tower of this line, by how far along it */
  let run = 0;
  const on = [];
  const along = (x, z) => {
    let best = null;
    let s = 0;
    for (let k = 0; k + 1 < pts.length; k += 1) {
      const [ax, az] = pts[k];
      const ex = pts[k + 1][0] - ax;
      const ez = pts[k + 1][1] - az;
      const l = Math.sqrt(ex * ex + ez * ez) || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (l * l)));
      const d = Math.sqrt((ax + ex * t - x) ** 2 + (az + ez * t - z) ** 2);
      if (!best || d < best.d) {
        best = { d, s: s + l * t, x: ax + ex * t, z: az + ez * t, way: [ex / l, ez / l] };
      }
      s += l;
    }
    run = s;
    return best;
  };
  const inPlot = (x, z) => x > K.plot.x0 && x < K.plot.x1 && z > K.plot.z0 && z < K.plot.z1;
  for (const t of place.towers) {
    const [x, z] = [t[2] / 10, t[3] / 10];
    const a = along(x, z);
    if (t[0] === 0 && a.d < 7) {
      on.push({ ...a, h: t[1] / 10 });
    }
  }
  const first = along(...pts[0]);
  const last = along(...pts[pts.length - 1]);
  if (on.length < 2) {
    const n = Math.max(1, Math.round(run / 95));
    for (let k = 1; k < n; k += 1) {
      let s = (run * k) / n;
      let j = 0;
      let l = 0;
      for (; j + 1 < pts.length; j += 1) {
        l = Math.sqrt((pts[j + 1][0] - pts[j][0]) ** 2 + (pts[j + 1][1] - pts[j][1]) ** 2);
        if (s <= l || j + 2 === pts.length) {
          break;
        }
        s -= l;
      }
      const t = s / l;
      const x = pts[j][0] + (pts[j + 1][0] - pts[j][0]) * t;
      const z = pts[j][1] + (pts[j + 1][1] - pts[j][1]) * t;
      const a = along(x, z);
      if (!on.some((o) => Math.abs(o.s - a.s) < 40)) {
        on.push({ ...a, h: sort === 2 ? 8 : 12 });
      }
    }
  }
  /* a tower the survey has in the trail stood beside it: along its own rope
   * to the first place clear of the riders */
  const nr = {};
  const inWay = (x, z) => ground.find(x, z, nr) && Math.abs(nr.d) - nr.half < 1;
  for (const t of on) {
    for (let k = 1; k < 24 && inWay(t.x, t.z); k += 1) {
      const by = Math.ceil(k / 2) * (k % 2 ? 0.5 : -0.5);
      const [x, z] = [t.x + t.way[0] * by, t.z + t.way[1] * by];
      if (!inWay(x, z)) {
        Object.assign(t, { x, z, s: t.s + by });
      }
    }
  }
  on.sort((a, b) => a.s - b.s);
  const all = [{ ...first, h: 5.5, end: true }, ...on, { ...last, h: 5.5, end: true }];
  const gauge = sort === 0 ? 2.6 : (sort === 1 ? 2.3 : 1);
  const y = (t) => ground.land(t.x, t.z) + t.h;
  for (const t of all) {
    if (!inPlot(t.x, t.z)) {
      continue;
    }
    const g = ground.land(t.x, t.z);
    if (t.end) {
      if (!t.housed) {
        B.post('dhMetal', t.x, t.z, g - 0.5, g + t.h + 0.6, 0.45, { name: 'lift station' });
      }
      continue;
    }
    B.cap('dhMetal', [t.x, g - 0.6, t.z], [t.x, g + t.h - 0.3, t.z], 0.36, { name: 'lift tower', rTop: 0.24, seg: 12 });
    B.cyl('dhConcrete', [t.x, g - 0.6, t.z], [t.x, g + 0.5, t.z], 0.75, 10);
    const [ax, az] = t.way;
    const P = (u, v, h) => [t.x + ax * u + az * v, g + h, t.z + az * u - ax * v];
    B.bar('dhMetal', P(0, -gauge - 0.3, t.h), P(0, gauge + 0.3, t.h), 0.17, { name: 'lift tower' });
    for (const s of [1, -1]) {
      B.bar('dhIron', P(-1.5, s * gauge, t.h + 0.32), P(1.5, s * gauge, t.h + 0.32), 0.13, { name: 'lift tower' });
      B.dress(() => {
        for (let k = -2; k <= 2; k += 1) {
          B.cyl('dhYellow', P(k * 0.6, s * gauge - 0.05, t.h + 0.38), P(k * 0.6, s * gauge + 0.05, t.h + 0.38), 0.2, 10);
        }
        B.cyl('dhMetal', P(0.42, 0, 0.4), P(0.42, 0, t.h - 0.5), 0.03, 4);
      });
    }
    B.clearing(t.x, t.z, 3);
  }
  for (let k = 0; k + 1 < all.length; k += 1) {
    const a = all[k];
    const b = all[k + 1];
    if (!inPlot(a.x, a.z) && !inPlot(b.x, b.z)) {
      continue;
    }
    const l = b.s - a.s;
    if (l < 2) {
      continue;
    }
    const sag = Math.min(l * 0.022, 4);
    for (const s of [1, -1]) {
      const p = [a.x + a.way[1] * gauge * s, y(a) + 0.5, a.z - a.way[0] * gauge * s];
      const r = [b.x + b.way[1] * gauge * s, y(b) + 0.5, b.z - b.way[0] * gauge * s];
      B.wire('dhWire', p, r, sag / 2, 0.028);
      /* what hangs on it */
      const every = sort === 0 ? 54 : (sort === 1 ? 24 : 16);
      for (let d = (every * (s > 0 ? 0.3 : 0.75) + every * 9 - (a.s % every)) % every; d < l - 2; d += every) {
        const t = d / l;
        const x = p[0] + (r[0] - p[0]) * t;
        const z = p[2] + (r[2] - p[2]) * t;
        const h = p[1] + (r[1] - p[1]) * t - sag * 2 * t * (1 - t);
        if (d > 3 && inPlot(x, z)) {
          hang(B, K, sort, x, h, z, a.way, Math.floor((a.s + d) / every));
        }
      }
    }
  }
}

function hang(B, K, sort, x, y, z, way, n) {
  if (sort === 2) {
    B.dress(() => B.cyl('dhIron', [x, y, z], [x, y - 3.2, z], 0.02, 4));
    return;
  }
  if (sort === 1) {
    /* a chair for four, its back up the hill */
    B.dress(() => B.cyl('dhMetal', [x, y, z], [x, y - 2.1, z], 0.035, 5));
    B.slab('dhNavy', x, y - 2.75, z, way, 0.5, 0.08, 1.9, { name: 'chair' });
    B.slab('dhNavy', x + way[0] * 0.26, y - 2.7, z + way[1] * 0.26, way, 0.07, 0.62, 1.9, { solid: false });
    B.dress(() => {
      for (const s of [1, -1]) {
        B.cyl('dhMetal', [x + way[1] * 0.95 * s, y - 2.7, z - way[0] * 0.95 * s], [x, y - 2.0, z], 0.03, 4);
      }
    });
    return;
  }
  const c = (K.spec.cabins || ['dhRed', 'dhWhite'])[((n % 2) + 2) % 2];
  B.dress(() => B.cyl('dhMetal', [x, y, z], [x, y - 1.7, z], 0.05, 6));
  const w = [2.1, 1.9];
  B.slab(c, x, y - 3.9, z, way, w[0], 0.85, w[1], { name: 'cabin' });
  B.slab('dhWindow', x, y - 3.05, z, way, w[0] - 0.08, 0.95, w[1] - 0.08, { name: 'cabin' });
  B.slab(c, x, y - 2.1, z, way, w[0], 0.35, w[1], { name: 'cabin' });
  B.dress(() => {
    for (const [u, v] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const px = x + way[0] * u * w[0] / 2 + way[1] * v * w[1] / 2;
      const pz = z + way[1] * u * w[0] / 2 - way[0] * v * w[1] / 2;
      B.cyl(c, [px, y - 3.1, pz], [px, y - 2.0, pz], 0.05, 5);
    }
  });
}

/* A pylon, a floodlight, a mast, a cross on a summit. */
function mast(B, K, t) {
  const [sort, h10, x10, z10] = t;
  const [x, z, h] = [x10 / 10, z10 / 10, h10 / 10];
  if (sort === 0 || !(x > K.plot.x0 && x < K.plot.x1 && z > K.plot.z0 && z < K.plot.z1)) {
    return;
  }
  const g = K.ground.land(x, z);
  B.clearing(x, z, 3);
  if (sort === 1) {
    const r = h > 25 ? 3.2 : 0;
    if (!r) {
      B.post('dhBark', x, z, g - 0.6, g + h, 0.17, { name: 'pole' });
      B.bar('dhBark', [x - 1.1, g + h - 0.6, z], [x + 1.1, g + h - 0.6, z], 0.08, { name: 'pole' });
      return;
    }
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      B.bar('dhMetal', [x + a * r, g - 0.6, z + b * r], [x + a * 0.5, g + h, z + b * 0.5], 0.14, { name: 'pylon' });
    }
    for (const f of [0.6, 0.76, 0.92]) {
      B.bar('dhMetal', [x - 7, g + h * f, z], [x + 7, g + h * f, z], 0.13, { name: 'pylon' });
    }
    B.dress(() => {
      const n = 9;
      for (let k = 0; k < n; k += 1) {
        const [e, f] = [k / n, (k + 1) / n];
        const [q, s] = [r + (0.5 - r) * e, r + (0.5 - r) * f];
        for (const [a, b, c, d] of [[1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1], [-1, 1, 1, 1]]) {
          B.cyl('dhMetal', [x + a * q, g + h * e, z + b * q], [x + c * s, g + h * f, z + d * s], 0.05, 4);
        }
      }
    });
  } else if (sort === 2) {
    B.post('dhMetal', x, z, g - 0.6, g + h, 0.16, { name: 'light mast' });
    for (const u of [-0.9, 0, 0.9]) {
      B.box('dhIron', x + u - 0.3, g + h - 0.2, z - 0.15, x + u + 0.3, g + h + 0.4, z + 0.15, { name: 'light mast' });
    }
  } else if (sort === 4) {
    B.box('dhStone', x - 1.2, g - 1, z - 1.2, x + 1.2, g + 0.8, z + 1.2, { name: 'cross' });
    B.box('dhMetal', x - 0.22, g + 0.8, z - 0.22, x + 0.22, g + h, z + 0.22, { name: 'cross' });
    B.box('dhMetal', x - h * 0.24, g + h * 0.66, z - 0.2, x + h * 0.24, g + h * 0.66 + 0.44, z + 0.2, { name: 'cross' });
  } else {
    B.post('dhMetal', x, z, g - 0.6, g + h, 0.24, { name: 'mast' });
    for (let k = 1; k < 5; k += 1) {
      B.cyl(k % 2 ? 'dhRed' : 'dhWhite', [x, g + h * k * 0.2, z], [x, g + h * (k + 0.5) * 0.2, z], 0.27, 8);
    }
  }
}

/* AN OPEN BRIDGE: beams under its edges, legs to the ground, a rail. The
 * boards on top are the trail's own (./terrain.js). */
function bridge(B, K, q) {
  const { at, course, ground } = K;
  const n = Math.max(2, Math.ceil((q.s1 - q.s0) / 1));
  const pos = [];
  const top = (s) => course.surf(Math.max(q.s0 + 1e-4, Math.min(q.s1 - 1e-4, s)));
  const half = (s) => ground.wideAt(s, 1);
  let was = null;
  for (let k = 0; k <= n; k += 1) {
    const s = q.s0 + ((q.s1 - q.s0) * k) / n;
    const w = half(s);
    const p = at(s, 0);
    const [l, r] = [at(s, w), at(s, -w)];
    const y = top(s);
    if (was) {
      const d = 0.16;
      /* the underside, and the boards' ends */
      pos.push(was.l.x, was.y - d, was.l.z, l.x, y - d, l.z, r.x, y - d, r.z, was.l.x, was.y - d, was.l.z, r.x, y - d, r.z, was.r.x, was.y - d, was.r.z);
      pos.push(was.l.x, was.y, was.l.z, l.x, y, l.z, l.x, y - d, l.z, was.l.x, was.y, was.l.z, l.x, y - d, l.z, was.l.x, was.y - d, was.l.z);
      pos.push(was.r.x, was.y, was.r.z, r.x, y - d, r.z, r.x, y, r.z, was.r.x, was.y, was.r.z, was.r.x, was.y - d, was.r.z, r.x, y - d, r.z);
      for (const e of [0.82, -0.82]) {
        const a = at(was.s, e * w);
        const b = at(s, e * w);
        B.bar('dhTimberDark', [a.x, was.y - 0.33, a.z], [b.x, y - 0.33, b.z], 0.15, { name: 'bridge' });
      }
      const c = at((was.s + s) / 2, 0);
      B.slab(null, c.x, (was.y + y) / 2 - 0.2, c.z, [p.hx, p.hz], s - was.s, 0.18, w * 2, { name: 'bridge' });
    }
    if (k % 3 === 0 || k === n) {
      for (const e of [0.82, -0.82]) {
        const c = at(s, e * w);
        const g = ground.hill(c.x, c.z);
        if (y - g > 0.7) {
          B.post('dhTimberDark', c.x, c.z, g - 0.4, y - 0.3, 0.12, { name: 'bridge' });
        }
      }
    }
    was = { s, l: { ...l }, r: { ...r }, y };
  }
  B.raw('dhTimberDark', pos);
  if (q.rail) {
    for (const sd of [1, -1]) {
      let last = null;
      for (let k = 0; k <= n; k += 2) {
        const s = q.s0 + ((q.s1 - q.s0) * k) / n;
        const c = at(s, sd * (half(s) + 0.05));
        const y = top(s);
        B.post('dhTimber', c.x, c.z, y - 0.3, y + 1.0, 0.05, { name: 'rail' });
        if (last) {
          B.bar('dhTimber', [last.x, last.y + 0.96, last.z], [c.x, y + 0.96, c.z], 0.045, { name: 'rail' });
          B.bar('dhTimber', [last.x, last.y + 0.5, last.z], [c.x, y + 0.5, c.z], 0.035, { name: 'rail' });
        }
        last = { x: c.x, y, z: c.z };
      }
    }
  }
}

/* THE FINISH ARCH, blown up, square across the line, and the line. */
function finish(B, K) {
  const { at, course, look } = K;
  const s = course.finishS;
  const half = Math.max(3.4, course.halfAt(s) + 1.2);
  const p = at(s, 0);
  const l = at(s, half);
  const r = at(s, -half);
  const y = course.surf(s);
  const g = [l, r].map((e) => K.ground.floor(e.x, e.z));
  const top = y + 4.6;
  B.cap(look.arch, [l.x, g[0] - 0.4, l.z], [l.x, top, l.z], 0.42, { name: 'finish arch' });
  B.cap(look.arch, [r.x, g[1] - 0.4, r.z], [r.x, top, r.z], 0.42, { name: 'finish arch' });
  B.cap(look.arch, [l.x, top, l.z], [r.x, top, r.z], 0.5, { name: 'finish arch' });
  for (const [k, e] of [l, r].entries()) {
    for (const h of [0.9, 2.1, 3.3]) {
      B.cyl(look.band, [e.x, g[k] + h, e.z], [e.x, g[k] + h + 0.36, e.z], 0.435, 14);
    }
    B.cyl('dhIron', [e.x, g[k] - 0.4, e.z], [e.x, g[k] + 0.22, e.z], 0.6, 14);
  }
  const n = Math.max(1, Math.floor((half * 2 - 1) / 4));
  const way = [p.hx, p.hz];
  B.slab('dhBanner', p.x, y + 3.44, p.z, way, 0.16, 1.02, n * 4 + 0.05, { name: 'finish board' });
  for (const f of [1, -1]) {
    for (let k = 0; k < n; k += 1) {
      const c = at(s, (k - (n - 1) / 2) * 4);
      B.prints.push({ c: [c.x, c.z], face: [p.hx * f, p.hz * f], print: n > 1 && k !== (n - 1) / 2 && n % 2 ? 'word2' : 'finish', y: y + 3.95, w: 4, h: 1, d: 0.1 });
    }
  }
  const tiles = Math.max(1, Math.floor(course.halfAt(s)));
  for (let k = 0; k < tiles; k += 1) {
    const c = at(s, (k - (tiles - 1) / 2) * 2);
    B.prints.push({ c: [c.x, c.z], face: [-p.hx, -p.hz], print: 'line', y: y + 0.03, w: 2, h: 0.75, d: 0, flat: true });
  }
  B.clearing(p.x, p.z, half + 2);
}

/* PRINTED BARRIERS from s0 to s1 on one side, on the ground they stand on. */
export function vinyl(B, K, s0, s1, side, print = null, out = 0.45) {
  const run = { pts: [], side, print, half: 0 };
  let last = null;
  for (let s = s0; s <= s1 + 0.01; s += 2) {
    const p = K.at(s, side * (K.course.halfAt(s) + out));
    const y = K.ground.floor(p.x, p.z);
    run.pts.push({ x: p.x, y, z: p.z });
    if (last) {
      for (const h of [0.32, 0.94]) {
        B.cap('dhMetal', [last.x, last.y + h, last.z], [p.x, y + h, p.z], h > 0.5 ? 0.045 : 0.06, { name: 'barrier', kind: 'wall' });
      }
    }
    if (run.pts.length % 2 === 1) {
      B.post('dhMetal', p.x + p.hz * 0.09 * side, p.z - p.hx * 0.09 * side, y - 0.4, y + 1.06, 0.045, { name: 'barrier post' });
    }
    last = { x: p.x, y, z: p.z };
  }
  if (run.pts.length > 1) {
    B.barriers.push(run);
  }
}

/* THE TAPE down both sides, on stakes, where nothing else is. */
function tape(B, K) {
  const { at, course, ground, spec } = K;
  const none = (s) => (spec.tape || []).some(([a, b]) => s >= a && s <= b)
    || (spec.vinyl || []).some(([a, b]) => s >= a - 1 && s <= b + 1)
    || course.gaps.some((g) => s > g.s0 - 0.5 && s < g.s1 + 0.5)
    || (spec.decks || []).some((q) => s > q.s0 - 1 && s < q.s1 + 1);
  for (const side of [1, -1]) {
    let run = null;
    for (let s = 2; s < course.finishS - 3; s += 1) {
      if (none(s)) {
        run = null;
        continue;
      }
      /* in the wide open they stand further back */
      const p = at(s, side * (course.halfAt(s) + 0.42));
      const y = ground.floor(p.x, p.z);
      if (!run) {
        run = { side, pts: [] };
        B.tape.push(run);
      }
      const stake = run.pts.length % 5 === 0;
      run.pts.push([p.x, y, p.z, stake ? 1 : 0]);
    }
  }
}

/*
 * A STEP BACK UP THE BANK. Off the trail's level a watcher at the tape is at a
 * rider's shoulder, but on the high side their boots are at the rider's eye:
 * from the helmet they were giants cut off at the waist by the picture's edge.
 * And where the trail is narrow they stood in the lens that follows the bike,
 * a face as big as the clock (Plan du Loup, 24 of them nearer than two metres):
 * nobody is nearer the middle of the trail than CLEAR if there is room.
 * p is where one stands and is moved out as far as the ground there lets it.
 */
const CLEAR = 3.4;
function stepBack(K, s, side, off, p) {
  const { at, course, ground } = K;
  const up = p.y - course.surf(s);
  const far = Math.max(up < 0.3 ? 0 : 1.5 * Math.min(1, up / 0.8), CLEAR - course.halfAt(s) - off);
  if (far < 0.1) {
    return;
  }
  for (const share of [1, 2 / 3, 1 / 3]) {
    const d = off + far * share;
    const q = at(s, side * (course.halfAt(s) + d));
    const y = ground.floor(q.x, q.z);
    const flat = [[0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]].every(([i, j]) => Math.abs(ground.floor(q.x + i, q.z + j) - y) <= 0.4);
    if (flat && !(ground.find(q.x, q.z, K.nr) && K.nr.half - Math.abs(K.nr.d) > -0.7) && !K.wet(q.x, q.z)
      && !K.beside(q.x, q.z).some((t) => (t.x - q.x) * (t.x - q.x) + (t.z - q.z) * (t.z - q.z) < 0.6)) {
      p.x = q.x;
      p.y = y;
      p.z = q.z;
      return;
    }
  }
}

/* THE PEOPLE: in knots down the line, thickest at what is worth seeing. */
function watchers(B, K) {
  const { at, course, ground, spec, R } = K;
  const said = spec.crowd || [];
  const put = (s, side, off, cheer) => {
    const p = at(s, side * (course.halfAt(s) + off));
    if (ground.find(p.x, p.z, K.nr) && K.nr.half - Math.abs(K.nr.d) > -0.7) {
      return;
    }
    if (B.kept(p.x, p.z, 0.2) || K.wet(p.x, p.z)) {
      return;
    }
    /* nor on the boards of a ramp, which run on past what is ridden */
    if (course.groundAt(s) === 'wood' && Math.abs(side * (course.halfAt(s) + off)) < ground.wideAt(s, side) + 0.3) {
      return;
    }
    const y = ground.floor(p.x, p.z);
    for (const [i, j] of [[0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]]) {
      if (Math.abs(ground.floor(p.x + i, p.z + j) - y) > 0.4) {
        return;
      }
    }
    /* by where each was asked to stand, before the step back below */
    for (const q of B.people) {
      const [x, z] = q.asked || [q.x, q.z];
      if ((x - p.x) * (x - p.x) + (z - p.z) * (z - p.z) < 0.34) {
        return;
      }
    }
    for (const t of K.beside(p.x, p.z)) {
      if ((t.x - p.x) * (t.x - p.x) + (t.z - p.z) * (t.z - p.z) < 0.6) {
        return;
      }
    }
    const q = { x: p.x, y, z: p.z };
    stepBack(K, s, side, off, q);
    if (B.kept(q.x, q.z, 0.2)) {
      Object.assign(q, { x: p.x, y, z: p.z });
    }
    person(B, R, q.x, q.y, q.z, cheer);
    B.people[B.people.length - 1].asked = [p.x, p.z];
    B.cap('dhNavy', [q.x, q.y + 0.24, q.z], [q.x, q.y + 1.5, q.z], 0.22, { kind: 'wall', name: 'spectator', draw: false });
  };
  for (let s = 6; s < course.finishS + 6; s += 0.72) {
    for (const side of [1, -1]) {
      let share = 0.012;
      let rows = 1;
      for (const c of said) {
        if (s >= c[0] && s <= c[1] && (!c[2] || c[2] === side)) {
          share = Math.max(share, c[3] || 0.6);
          rows = Math.max(rows, c[4] || 1);
        }
      }
      for (let row = 0; row < rows; row += 1) {
        if (R.chance(share * (row ? 0.7 : 1))) {
          put(s + R.range(-0.15, 0.15), side, 0.95 + row * 0.7 + R.range(-0.08, 0.12), R.chance(0.45));
        }
      }
    }
  }
}

/* STONES, ROOTS, STUMPS AND LOGS (./near.js). In the trail they are what the
 * ground's own kind says; beside it, what a wood or a scree would have. */
function litter(B, K) {
  const { at, course, ground, spec, R, spots, relief } = K;
  const T = K.tones;
  /* its own dice, so nothing solid moves for what is only drawn */
  const D = rng((spec.seed || 97) + 501);
  const nr = {};
  /* how far what is drawn at a place is over its floor */
  const over = (x, z) => (ground.find(x, z, nr) && !ground.bridged(nr.s) ? relief.drawn(nr.s, nr.d) : 0);
  const stoneAt = (x, z, r, tall, tone) => {
    const y = ground.floor(x, z);
    B.litter.push({
      kind: 'stone', x, y: y - r * 0.3 + over(x, z), z, sx: r * R.range(0.85, 1.25), sy: tall, sz: r * R.range(0.8, 1.1), spin: R.range(0, TAU), lean: R.range(-0.2, 0.2), leanX: R.range(-0.2, 0.2), tone,
    });
    if (tall - r * 0.3 > 0.22 && !(ground.find(x, z, K.nr) && Math.abs(K.nr.d) < K.nr.half + r * 0.75)) {
      B.cap('dhRock', [x, y, z], [x, y + tall - r * 0.3 - r * 0.5, z], r * 0.75, { kind: 'wall', name: 'stone', draw: false });
    }
  };
  const stood = (x, z, r, top) => {
    if (ground.find(x, z, nr)) {
      relief.stone(nr.s, nr.d, r, top);
    }
  };
  /* a stone in the trail: a hand high where a wheel may climb it, and down in
   * the ground by an edge */
  const bedded = (x, z, r, tall) => {
    const at0 = B.litter.length;
    stoneAt(x, z, r, tall, tone());
    const q = B.litter[at0];
    if (!ground.find(x, z, nr)) {
      return;
    }
    const top = Math.max(tall * 0.86 - r * 0.3, Math.min(0.11, r * D.range(0.16, 0.5)) * relief.clearAt(nr.s));
    q.sy = (top + r * 0.3) / 0.86;
    relief.stone(nr.s, nr.d, r, top * relief.clearAt(nr.s));
  };
  const tone = () => R.pick(T.pebbles || [0x8c857c, 0x9a9186, 0x76706a, 0x867a6e]);
  for (let s = 6; s < course.length - 2; s += 1) {
    const kind = course.groundAt(s);
    const half = course.halfAt(s);
    if (kind === 'wood' || ground.bridged(s) || course.gaps.some((g) => s > g.s0 - 2 && s < g.s1 + 2)) {
      continue;
    }
    const p = at(s, 0);
    const wood = spots.wood(p.x, p.z);
    /* bedded in the trail, nothing standing over a hand's breadth */
    const bed = kind === 'rock' ? 5.5 : (kind === 'grass' ? 0.1 : 0.7 * (spec.stony === undefined ? 1 : spec.stony));
    for (let k = R.range(0, 1) + bed; k >= 1; k -= 1) {
      const d = R.range(-1, 1) * (half - 0.1);
      const q = at(s + R.range(-0.5, 0.5), d);
      const r = kind === 'rock' ? R.range(0.09, 0.34) : R.range(0.05, 0.14);
      bedded(q.x, q.z, r, Math.min(r * 0.62, 0.05 + r * 0.3 + 0.03));
    }
    /* and in rough dirt a few the wheels have dug out, that stand up */
    if (kind !== 'rock' && kind !== 'grass' && D.chance(course.roughAt(s) * 0.42 * (spec.stony === undefined ? 1 : spec.stony))) {
      const q = at(s + D.range(-0.5, 0.5), D.range(-0.95, 0.95) * half);
      const r = D.range(0.12, 0.24);
      const lie = [r * D.range(0.9, 1.3), r * D.range(0.8, 1.1), D.range(0, TAU), D.range(-0.2, 0.2), D.range(-0.2, 0.2)];
      const top = Math.min(0.11, r * D.range(0.3, 0.52)) * relief.clearAt(s);
      if (top > 0.02) {
        B.litter.push({
          kind: 'stone', x: q.x, y: ground.floor(q.x, q.z) + over(q.x, q.z) - r * 0.3, z: q.z, sx: lie[0], sy: (top + r * 0.3) / 0.86, sz: lie[1], spin: lie[2], lean: lie[3], leanX: lie[4], tone: D.pick(T.pebbles || [0x8c857c, 0x9a9186, 0x76706a, 0x867a6e]),
        });
        stood(q.x, q.z, r, top);
      }
    }
    /* the roots of a wood */
    if (kind === 'loam' || (wood > 0.5 && kind === 'dirt')) {
      const many = kind === 'loam' ? 0.95 : 0.22;
      if (R.chance(many)) {
        const q = at(s, R.range(-0.7, 0.7) * half);
        const l = R.range(1, 2.6);
        const [k, turn, hue] = [R.range(0.8, 1.3), Math.atan2(-q.hx, -q.hz) + R.range(-0.7, 0.7), R.pick([0x7a5a42, 0x8a6a4c, 0x6a4c3a])];
        /* laid on what is under each end of it, not level over a hollow */
        const [ex, ez] = [Math.cos(turn) * l * 0.4, -Math.sin(turn) * l * 0.4];
        const y0 = ground.floor(q.x - ex, q.z - ez) + over(q.x - ex, q.z - ez);
        const y1 = ground.floor(q.x + ex, q.z + ez) + over(q.x + ex, q.z + ez);
        const ym = ground.floor(q.x, q.z) + over(q.x, q.z);
        const clear = relief.clearAt(s);
        const thick = k * (1 + 0.55 * clear);
        B.litter.push({
          kind: 'root', x: q.x, y: Math.max(ym - 0.02, (y0 + y1) / 2 - 0.01), z: q.z, sx: l, sy: thick, sz: l * 0.8, spin: turn, lean: Math.atan2(y1 - y0, l * 0.8), tone: hue,
        });
        const a = {};
        if (clear > 0.1 && ground.find(q.x - ex, q.z - ez, a) && ground.find(q.x + ex, q.z + ez, nr) && Math.abs(a.s - nr.s) < 2.4) {
          relief.root(a.s, a.d, nr.s, nr.d, 0.056 * thick * clear);
        }
      }
    }
    /* at its edges, kicked there by wheels, and up to a hand's height */
    for (const side of [1, -1]) {
      const n = kind === 'rock' ? 1.6 : (kind === 'grass' ? 0.08 : 0.5);
      for (let k = R.range(0, 1) + n; k >= 1; k -= 1) {
        const q = at(s + R.range(-0.5, 0.5), side * (half + R.range(0.1, 1.6)));
        const r = R.range(0.09, kind === 'rock' ? 0.5 : 0.26);
        if (!B.kept(q.x, q.z)) {
          stoneAt(q.x, q.z, r, r * R.range(0.55, 0.85), tone());
        }
      }
      /* what lies about in a wood */
      const off = half + R.range(1.2, 9);
      const q = at(s, side * off);
      if (spots.wood(q.x, q.z) > 0.6 && !ground.find(q.x, q.z, K.nr) && spots.road(q.x, q.z) < -1 && !B.kept(q.x, q.z)) {
        const y = ground.floor(q.x, q.z);
        if (R.chance(0.05)) {
          const k = R.range(0.6, 1.05);
          B.litter.push({ kind: 'stump', x: q.x, y, z: q.z, sx: k, sy: k, sz: k, spin: R.range(0, TAU), lean: 0, tone: 0x8a6a50 });
          B.cap('dhBark', [q.x, y - 0.1, q.z], [q.x, y + 0.3 * k, q.z], 0.3 * k, { kind: 'tree', name: 'stump', draw: false });
        } else if (R.chance(0.05)) {
          const l = R.range(3, 8);
          /* its way is a solid's too, so no sine: a point off a square */
          let ux = R.range(-1, 1);
          let uz = R.range(0.1, 1);
          const ul = Math.sqrt(ux * ux + uz * uz);
          ux /= ul;
          uz /= ul;
          const a = Math.atan2(-uz, ux);
          const [e, f] = [[q.x - ux * l / 2, q.z - uz * l / 2], [q.x + ux * l / 2, q.z + uz * l / 2]];
          if (ground.find(...e, K.nr) || ground.find(...f, K.nr)) {
            continue;
          }
          const [y0, y1] = [ground.hill(...e), ground.hill(...f)];
          const r = R.range(0.9, 1.8);
          B.litter.push({ kind: 'log', x: q.x, y: (y0 + y1) / 2 + 0.08 * r, z: q.z, sx: l, sy: r, sz: r, spin: a, lean: Math.atan2(y1 - y0, l), tone: 0x7a5c48 });
          B.cap('dhBark', [e[0], y0 + 0.08 * r, e[1]], [f[0], y1 + 0.08 * r, f[1]], 0.1 * r, { kind: 'tree', name: 'log', draw: false });
        } else if (R.chance(0.1)) {
          stoneAt(q.x, q.z, R.range(0.25, 0.8), R.range(0.2, 0.6), tone());
        }
      }
    }
  }
}

/* ------------------------------------------------------------------ */

/*
 * `tones` is ./paint.js's look for this place. Returns what
 * ../build.js buildCourse does, with { hill, trees, spots } besides.
 */
export function buildReal(course, tones) {
  const { spec } = course;
  const ground = realGround(course);
  const relief = reliefOf(course, ground);
  const { plot } = ground;
  const place = { roads: [], streams: [], lakes: [], lifts: [], towers: [], buildings: [], stones: [], ...spec.place };
  const B = new Hill();
  const R = rng(spec.seed || 97);
  const at = placer(course);
  const look = {
    deck: 'dhTimber', wall: 'dhCedar', post: 'dhTimberDark', trim: 'dhCedarDark', roof: 'dhTileGrey', arch: 'dhNavy', band: 'dhYellow', ...(spec.dressed || {}),
  };
  const K = {
    course, ground, relief, spec, place, plot, at, R, look, tones, nr: {},
  };

  const dm = (q, from) => q.slice(from).map((v) => v / 10);
  const lay = {
    roads: place.roads.map((q) => ({ kind: q[0], half: q[1] / 20, pts: dm(q, 2) })).concat((spec.roads || []).map((q) => ({ kind: q[0], half: q[1] / 2, pts: q.slice(2) })))
      /* `bare`: earth where nothing grows, by how far down the track, [from,
       * to, how wide]: under a tunnel's roof */
      .concat((spec.bare || []).map(([a, b, w]) => {
        const pts = [];
        for (let s = a; s <= b; s += 2) {
          const p = at(s, 0);
          pts.push(p.x, p.z);
        }
        return { kind: 2, half: w / 2, pts };
      })),
    streams: place.streams.map((q) => ({ half: q[0] / 20, pts: dm(q, 1) })).concat((spec.streams || []).map((q) => ({ half: q[0] / 2, pts: q.slice(1) }))),
    lakes: place.lakes.map((q) => dm(q, 0)).concat(spec.lakes || []),
    yards: (spec.yards || []).map((q) => ({ kind: q[0], ring: q.slice(1) })),
  };

  /* what stands, first, so nothing grows in it */
  if (!spec.start || spec.start.hut !== false) {
    startHut(B, K);
  }
  finish(B, K);
  place.buildings.forEach((q, i) => house(B, K, q, i));
  place.lifts.forEach((q) => lift(B, K, q));
  place.towers.forEach((t) => mast(B, K, t));
  for (const q of spec.decks || []) {
    if (q.open) {
      bridge(B, K, q);
    }
  }

  /* THE CAMERA TOWER, where the pilot starts: ../build.js's, to the left of
   * the first metres and over the start hut. */
  const tower = spec.tower || [7, 9];
  const t0 = at(tower[0], tower[1]);
  const floorAt = ground.floor(t0.x, t0.z);
  const deckY = Math.max(floorAt, course.surf(0)) + 3.2;
  B.box('dhTimberDark', t0.x - 2.2, deckY - 0.3, t0.z - 2.2, t0.x + 2.2, deckY, t0.z + 2.2, { name: 'camera deck' });
  for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) {
    B.post('dhTimber', t0.x + dx, t0.z + dz, ground.land(t0.x + dx, t0.z + dz) - 1, deckY - 0.3, 0.12);
  }
  B.dress(() => {
    for (const [ax, az, bx, bz] of [[-2.2, -2.2, 2.2, -2.2], [2.2, -2.2, 2.2, 2.2], [2.2, 2.2, -2.2, 2.2], [-2.2, 2.2, -2.2, -2.2]]) {
      B.cyl('dhTimber', [t0.x + ax, deckY + 1, t0.z + az], [t0.x + bx, deckY + 1, t0.z + bz], 0.05, 5);
    }
  });
  B.clearing(t0.x, t0.z, 9);
  const spawn = { x: t0.x, y: deckY, z: t0.z, deg: (Math.atan2(-t0.hz, t0.hx) * 180) / Math.PI };

  /* THE TREES, where they were found. */
  let trees = [];
  const cells = new Map();
  const beside = (x, z) => cells.get(Math.floor(x / 8) * 65536 + Math.floor(z / 8)) || [];
  K.beside = beside;
  K.stepBack = (s, side, off, p) => stepBack(K, s, side, off, p);
  const grow = () => {
    trees = treesOf(course, ground, spec.woods || (() => 'spruce')).filter((t) => !overhangs(course, ground, t));
  };
  grow();
  K.spots = spotsOf(plot, lay, trees);
  K.wet = (x, z) => K.spots.water(x, z) > -0.3;
  /* A lake is painted on the ground, so what a quad goes into is the ground
   * inside its shore (../../../game/water.js). */
  const lakes = lay.lakes.map((ring) => {
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    for (let k = 0; k < ring.length; k += 2) {
      box[0] = Math.min(box[0], ring[k]);
      box[1] = Math.min(box[1], ring[k + 1]);
      box[2] = Math.max(box[2], ring[k]);
      box[3] = Math.max(box[3], ring[k + 1]);
    }
    return { ring, box };
  });
  K.waterAt = !lakes.length ? null : (x, z) => {
    for (const { ring, box } of lakes) {
      if (x < box[0] || z < box[1] || x > box[2] || z > box[3]) {
        continue;
      }
      let odd = false;
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        if ((ring[i + 1] > z) !== (ring[j + 1] > z)
          && x < ((ring[j] - ring[i]) * (z - ring[i + 1])) / (ring[j + 1] - ring[i + 1]) + ring[i]) {
          odd = !odd;
        }
      }
      if (odd) {
        return ground.floor(x, z);
      }
    }
    return -Infinity;
  };
  if (spec.dress) {
    spec.dress(B, K, FURNITURE);
  }
  trees = trees.filter((t) => !B.kept(t.x, t.z, t.h * 0.1) && K.spots.road(t.x, t.z) < 0.3 && K.spots.water(t.x, t.z) < 0.2);
  for (const t of trees) {
    for (let i = -1; i <= 1; i += 1) {
      for (let j = -1; j <= 1; j += 1) {
        const k = (Math.floor(t.x / 8) + i) * 65536 + Math.floor(t.z / 8) + j;
        if (!cells.has(k)) {
          cells.set(k, []);
        }
        cells.get(k).push(t);
      }
    }
  }
  treeSolids(B, trees);
  /* and a mattress on the uphill side of each that a rider could hit */
  if (spec.pads !== false) {
    const P = {};
    for (const t of trees) {
      if (t.s > 4 && t.s < course.finishS && t.off < 1.5) {
        at(t.s, 0, P);
        const r0 = t.h * 0.014 + 0.3;
        FURNITURE.pad(B, K, t.x - P.hx * r0, t.z - P.hz * r0, [P.hx, P.hz], ground.floor(t.x - P.hx * r0, t.z - P.hz * r0), spec.pads || 'dhNavy');
      }
    }
  }

  /* THE STONES too big to be litter. */
  const big = [...place.stones.map(([x, z, h]) => ({ x: x / 10, z: z / 10, h: h / 10, r: Math.max(0.5, h / 10 * R.range(0.7, 1.05)) })),
    ...(spec.boulders || []).map(([s, d, r, h]) => ({ ...at(s, d), r, h }))];
  for (const q of big) {
    if (ground.find(q.x, q.z, K.nr) && Math.abs(K.nr.d) - K.nr.half < q.r + 0.2) {
      continue;
    }
    rock(B, R, q.x, q.z, ground.hill(q.x, q.z), q.r, q.h, tones.boulder || 'dhRockGrey');
    B.clearing(q.x, q.z, q.r);
  }

  for (const [a, b, side, print, out] of spec.vinyl || []) {
    for (const sd of side ? [side] : [1, -1]) {
      vinyl(B, K, a, b, sd, print || null, out);
    }
  }
  tape(B, K);
  watchers(B, K);
  litter(B, K);

  /* The named gaps, for the trick judge. */
  for (const fl of course.gaps) {
    if (!fl.name) {
      continue;
    }
    const m = at((fl.s0 + fl.s1) / 2, 0);
    const y = course.surf(fl.s0 - 1e-6);
    B.gaps.push({
      x: m.x, z: m.z, w: course.halfAt(fl.s0) * 2, h0: ground.floor(m.x, m.z), h1: y + 2.5, along: Math.abs(m.hx) > Math.abs(m.hz) ? 'z' : 'x', name: fl.name,
    });
  }
  B.file();
  return {
    parts: B.P.list, I: B, spawn, gaps: B.gaps, look, course, ground, relief, place, tower: { x: t0.x, z: t0.z, y: deckY }, hill: true, trees, spots: K.spots, waterAt: K.waterAt,
  };
}
