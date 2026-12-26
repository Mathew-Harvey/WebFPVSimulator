/*
 * make.js: a square of the world (./world.js) as what the card draws and
 * what a craft hits.
 *
 * Four sizes, each twice the last (LEAF and LEVELS there). A leaf has every
 * street, kerb and crossing, and its buildings and trees four times over:
 * whole, for the streets round the craft; flat, for a few streets on; the
 * fine work alone; and solid. The larger squares stand further off and are
 * the same place with less said: buildings as blocks in their own colours,
 * woods as a run of crowns, and the big roads.
 *
 * Pure, and with no THREE in it: a worker makes these (./builder.js).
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

import { layout, earsOf, lieOf, deckOf, roundOf, topside, wings, SOLID_KINDS } from './plan.js';
import { Sheet, Wall } from './facade.js';
import { bookFor, regionOf } from './books.js';
import { climateOf, fireAt, landOf } from './climate.js';
import { treesOf } from './trees.js';
import { wilds } from './wilds.js';
import { farm } from './farm.js';
import { beach } from './beach.js';
import { bands, terraces } from './terrace.js';
import { boats } from './boats.js';
import { docks } from './docks.js';
import { rockOf } from './rocks.js';
import { inRing, ribbon } from './live.js';
import { seeded } from './styles.js';
import { CELL, Patch } from './land.js';
import { BAY, LEAF, clipTo } from './world.js';
import { gardens } from './gardens.js';
import { Mason, buildLandmark, landmarksNear } from './landmarks.js';
import { spans } from './spans.js';
import { crown, forecourt } from './uses.js';
import { indexTops } from '../built/tops.js';
import { MATERIALS } from '../../props/earth.js';
import { AS_PLAN, drawnOn, wayOf } from './drawing.js';

const RAD = Math.PI / 180;
/* A leaf's buildings and trees are drawn in this many squares to a side. */
export const PARTS = 2;
/* Where a square is water is told in spots this wide, m, in the finest. */
export const SPOT = 0.5;
/* What each preset may spend: how far apart trees stand in a wood, how
 * small a building may be and still be seen from two squares off, how tall
 * one may be and still have windows cut into its walls and not laid on them
 * where a square is crowded (`flat`, past `crowd` triangles a part), how
 * many trees in a part make it a thick wood of plainer ones, and
 * the most triangles the buildings of a larger square may come to. `tree` is
 * `wood` where it is known which trees are there (./canopy.js). `spare`
 * is how much of the small wild things there is. */
const GFX = {
  low: { coarse: true, spare: 0.5, wood: 15, tree: 11, small: 90, flat: 16, crowd: 4000, thick: 7, most: [0, 4000, 5000, 4000] },
  medium: { spare: 0.8, wood: 12, tree: 9, small: 50, flat: 24, crowd: 11000, thick: 10, most: [0, 6500, 9000, 7000] },
  high: { spare: 1, wood: 10, tree: 7.5, small: 30, flat: 30, crowd: 22000, thick: 14, most: [0, 10000, 14000, 11000] },
};

const bytes = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];

/* A ball of 20 faces, and the same cut to 80. */
const [BALL20, BALL80] = (() => {
  const t = (1 + Math.sqrt(5)) / 2;
  const v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
  const f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const unit = (p) => p.map((x) => x / Math.hypot(...p));
  const mid = (a, b) => unit(a.map((x, i) => x + b[i]));
  const few = f.map((k) => k.map((i) => unit(v[i])));
  return [few, few.flatMap(([a, b, c]) => {
    const [d, e, g] = [mid(a, b), mid(b, c), mid(c, a)];
    return [[a, d, g], [d, b, e], [g, e, c], [d, e, g]];
  })];
})();
/* No bough is a balloon: each corner of a ball by its own number, so a lump
 * can push one out and pull the next in and come out ragged, still closed. */
const cornersOf = (ball) => {
  const known = new Map();
  return ball.map((tri) => tri.map((v) => {
    const key = v.map((q) => q.toFixed(3)).join();
    if (!known.has(key)) {
      known.set(key, known.size);
    }
    return known.get(key);
  }));
};
const [CORNER20, CORNER80] = [cornersOf(BALL20), cornersOf(BALL80)];

/* Bins of triangles by material, some with their own normals. */
class Bins {
  constructor() {
    this.map = new Map();
  }

  of(mat) {
    let b = this.map.get(mat);
    if (!b) {
      b = { mat, pos: [], nor: [] };
      this.map.set(mat, b);
    }
    return b;
  }

  put(mat, { pos, nor }) {
    const b = this.of(mat);
    for (let i = 0; i < pos.length; i += 1) {
      b.pos.push(pos[i]);
      b.nor.push(nor[i]);
    }
  }

  list() {
    return [...this.map.values()];
  }
}

/* How much of a bough's light is its own, and not its crown's. */
const OWN = 0.7;

/* The crowns, trunks and lamps, which plan.js leaves to the map's kit. */
function rounds(I, far) {
  const bins = new Bins();
  const ball = far ? BALL20 : BALL80;
  const corner = far ? CORNER20 : CORNER80;
  const out = new Float64Array(42);
  const put = (b, p, n) => {
    b.pos.push(...p);
    b.nor.push(...n);
  };
  /* the crowns, much the most of it: room for each paint's is made at once,
   * since a list grown a number at a time is half its cost again */
  const room = new Map();
  for (const o of I.balls) {
    room.set(o.m, (room.get(o.m) || 0) + ball.length);
  }
  for (const [m, n] of room) {
    Object.assign(bins.of(`${m}.`), { mat: m, pos: new Float64Array(n * 9), nor: new Float64Array(n * 9), code: new Uint8Array(n), at: 0 });
  }
  for (const o of I.balls) {
    const b = bins.of(`${o.m}.`);
    const { pos, nor } = b;
    const c = o.crown || [o.x, o.y, o.z];
    /* which tree it is, so the pen goes round the whole crown and leaves the
     * boughs inside it to the light and the leaves */
    b.code.fill(64 + Math.abs(Math.round(c[0] * 37 + c[1] * 53 + c[2] * 71)) % 128, b.at / 9, b.at / 9 + ball.length);
    const sy = o.crownSy || o.sy;
    const seed = o.x * 12.9 + o.y * 7.3 + o.z * 4.1;
    for (let i = 0; i < out.length; i += 1) {
      const u = Math.sin(seed + i * 78.233) * 43758.5453;
      out[i] = 0.86 + (u - Math.floor(u)) * 0.34;
    }
    let k = b.at;
    for (let f = 0; f < ball.length; f += 1) {
      for (let j = 0; j < 3; j += 1) {
        const v = ball[f][j];
        const e = out[corner[f][j]] * o.r;
        const x = o.x + v[0] * e;
        const y = o.y + v[1] * e * o.sy;
        const z = o.z + v[2] * e;
        /* a bough is lit as part of its crown, and a little as itself */
        const [nx, ny, nz] = [x - c[0], (y - c[1]) / (sy * sy), z - c[2]];
        const l = Math.hypot(nx, ny, nz) || 1;
        pos[k] = x;
        pos[k + 1] = y;
        pos[k + 2] = z;
        const [mx, my, mz] = [nx / l + v[0] * OWN, ny / l + v[1] * OWN, nz / l + v[2] * OWN];
        const m = Math.hypot(mx, my, mz) || 1;
        nor[k] = mx / m;
        nor[k + 1] = my / m;
        nor[k + 2] = mz / m;
        k += 3;
      }
    }
    b.at = k;
  }
  const tube = (mat, a, c, r0, r1, seg) => {
    const d = c.map((v, i) => v - a[i]);
    const l = Math.hypot(...d);
    if (!(l > 1e-6)) {
      return;
    }
    const w = d.map((v) => v / l);
    const h = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    const e = cross(h, w);
    const u = e.map((v) => v / Math.hypot(...e));
    const v = cross(w, u);
    const at = (k, r, o) => {
      const t = (k / seg) * Math.PI * 2;
      const n = u.map((x, i) => x * Math.cos(t) + v[i] * Math.sin(t));
      return [n.map((x, i) => o[i] + x * r), n];
    };
    const b = bins.of(mat);
    for (let k = 0; k < seg; k += 1) {
      const [p, np] = at(k, r0, a);
      const [q, nq] = at(k + 1, r0, a);
      const [s] = at(k + 1, r1, c);
      const [t] = at(k, r1, c);
      put(b, [...p, ...q, ...s, ...p, ...s, ...t], [...np, ...nq, ...nq, ...np, ...nq, ...np]);
      if (!far && r1 > 0.05) {
        put(b, [...t, ...s, ...c], [...w, ...w, ...w]);
      }
    }
  };
  for (const c of I.cyls) {
    tube(c.m, c.a, c.b, c.r, c.rTop ?? c.r, far ? 4 : c.seg || 8);
  }
  for (const p of I.P.list) {
    if (p.draw === false) {
      continue;
    }
    if (p.t === 'cap') {
      tube(p.m, p.a, p.b, p.r, p.r, far ? 4 : 8);
    } else if (p.t === 'box') {
      const [[a, b, c], [d, e, f]] = [p.lo, p.hi];
      const V = [[a, b, f], [d, b, f], [d, e, f], [a, e, f], [a, b, c], [d, b, c], [d, e, c], [a, e, c]];
      for (const [i, j, k, m, ...n] of [[0, 1, 2, 3, 0, 0, 1], [5, 4, 7, 6, 0, 0, -1], [1, 5, 6, 2, 1, 0, 0], [4, 0, 3, 7, -1, 0, 0], [3, 2, 6, 7, 0, 1, 0]]) {
        for (const q of [i, j, k, i, k, m]) {
          put(bins.of(p.m), V[q], n);
        }
      }
    }
  }
  return bins.list();
}

/* Bins as one run of vertices round an origin, [x, z]. Normals are bytes: a
 * wall has six ways to face and a slant a few more. */
export function pack(all, [ox, oz]) {
  /* what throws a shadow first, so a shadow pass can stop there */
  const bins = [...all.filter((b) => !b.shy), ...all.filter((b) => b.shy)];
  const n = bins.reduce((t, b) => t + b.pos.length / 3, 0);
  const cast = bins.reduce((t, b) => t + (b.shy ? 0 : b.pos.length / 3), 0);
  const pos = new Float32Array(n * 3);
  const normal = new Int8Array(n * 4);
  const color = new Uint8Array(n * 4);
  const tint = new Uint8Array(n * 4);
  let at = 0;
  for (const b of bins) {
    const m = MATERIALS[b.mat];
    const [r, g, l] = bytes(m.c);
    const [tr, tg, tl] = bytes(m.tint);
    const p = b.pos;
    const q = b.nor;
    for (let i = 0; i < p.length; i += 9) {
      const o3 = at * 3 + i;
      for (let j = 0; j < 9; j += 3) {
        pos[o3 + j] = p[i + j] - ox;
        pos[o3 + j + 1] = p[i + j + 1];
        pos[o3 + j + 2] = p[i + j + 2] - oz;
      }
      const [ux, uy, uz] = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]];
      const [vx, vy, vz] = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]];
      const x = uy * vz - uz * vy;
      const y = uz * vx - ux * vz;
      const z = ux * vy - uy * vx;
      const k = 127 / (Math.sqrt(x * x + y * y + z * z) || 1);
      /* the land itself, or a lump of leaves, for the pen (./anywhere.js) */
      const lump = b.land ? 0 : b.code ? b.code[i / 9] : 255;
      /* and what is drawn on it, and the way that is laid on (./drawing.js) */
      const mark = drawnOn(b.mat, y * k / 127, b.big) + (b.land ? AS_PLAN : q ? wayOf(x, y, z) : 0);
      for (let j = 0; j < 3; j += 1) {
        const o = (at + i / 3 + j) * 4;
        normal[o] = q ? q[i + j * 3] * 127 : x * k;
        normal[o + 1] = q ? q[i + j * 3 + 1] * 127 : y * k;
        normal[o + 2] = q ? q[i + j * 3 + 2] * 127 : z * k;
        color[o] = r;
        color[o + 1] = g;
        color[o + 2] = l;
        color[o + 3] = mark;
        tint[o] = tr;
        tint[o + 1] = tg;
        tint[o + 2] = tl;
        tint[o + 3] = lump;
      }
    }
    at += p.length / 3;
  }
  /* the box it stands in, so it is not drawn when that is out of sight */
  const box = n ? [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity] : [0, 0, 0, 0, 0, 0];
  for (let k = 0; k < 3; k += 1) {
    let [lo, hi] = [box[k], box[k + 3]];
    for (let i = k; i < pos.length; i += 3) {
      const v = pos[i];
      lo = v < lo ? v : lo;
      hi = v > hi ? v : hi;
    }
    box[k] = lo;
    box[k + 3] = hi;
  }
  return { n, cast, pos, normal, color, tint, box };
}

/* A quad in one piece, if no bend has folded it, and halved if one has. */
function whole(q) {
  if (q.length < 4) {
    return [q];
  }
  const turns = q.map((a, i) => {
    const [b, c] = [q[(i + 1) % 4], q[(i + 2) % 4]];
    return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
  });
  return turns.every((v) => v > 1e-6) || turns.every((v) => v < -1e-6) ? [q] : [[q[0], q[1], q[2]], [q[0], q[2], q[3]]];
}

/* A ring with the points `by` apart or more: far off, a wood's edge is a
 * line with a few bends in it. */
function thinned(ring, by) {
  if (!by) {
    return ring;
  }
  const out = [];
  for (const p of ring) {
    const q = out[out.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) >= by) {
      out.push(p);
    }
  }
  return out;
}

/* A line moved to its left. */
function offset(line, by) {
  return line.map((p, i) => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [p[0] - ((b[1] - a[1]) / l) * by, p[1] + ((b[0] - a[0]) / l) * by];
  });
}

/* The strokes a pen makes on open water: one here and there, two short
 * lines to each, all lying the one way. */
function ripples(world, box) {
  const out = [];
  const step = 34;
  const w = 0.42;
  for (let i = Math.floor(box[0] / step); i * step < box[2]; i += 1) {
    for (let j = Math.floor(box[1] / step); j * step < box[3]; j += 1) {
      const name = `r${i}.${j}`;
      const [x, y, k] = [(i + seeded(name, 1)) * step, (j + seeded(name, 2)) * step, seeded(name, 3)];
      if (k > 0.75 || x < box[0] || x >= box[2] - 12 || y < box[1] || y >= box[3] - 3 || !world.wet(x, y) || !world.wet(x + 12, y)) {
        continue;
      }
      const l = 4 + k * 7;
      out.push(...ribbon([[x, y], [x + l * 0.4, y + 0.7], [x + l, y]], w));
      if (k > 0.3) {
        out.push(...ribbon([[x + l * 0.7, y + 2], [x + l * 1.3, y + 2.4]], w));
      }
    }
  }
  return out;
}

/* A lake of lava: bright in the middle, with plates of crust afloat on it. */
function lava(world, { at, lake }, box) {
  const [u, v] = world.plan(...at);
  const pool = (x, y, r, n, name) => clipTo(Array.from({ length: n }, (_, k) => {
    const a = (k / n) * 2 * Math.PI;
    const l = r * (0.82 + 0.3 * seeded(`${name}${k}`, 5));
    return [x + Math.cos(a) * l, y + Math.sin(a) * l];
  }), box);
  const cut = (p) => (p.length > 2 ? earsOf(p, []) : []);
  const out = [['ewLava', cut(pool(u, v, lake, 22, 'lava'))], ['ewLavaHot', cut(pool(u, v, lake * 0.62, 18, 'hot'))]];
  const crust = Array.from({ length: 16 }, (_, k) => {
    const [a, d, s] = [6, 7, 8].map((q) => seeded(`crust${k}`, q));
    return pool(u + Math.cos(a * 6.2832) * lake * (0.2 + 0.66 * d), v + Math.sin(a * 6.2832) * lake * (0.2 + 0.66 * d), lake * (0.06 + 0.1 * s), 6, `plate${k}.`);
  });
  out.push(['ewCinder', crust.flatMap(cut)]);
  return out;
}

/* A field with holes, the part in the box, as convex pieces. */
export function pieces(f, box, by) {
  const outer = clipTo(thinned(f.rings[0], by), box);
  if (outer.length < 3) {
    return [];
  }
  const holes = f.rings.slice(1).map((r) => clipTo(thinned(r, by), box)).filter((r) => r.length > 2);
  if (!holes.length && outer.length === 4) {
    return whole(outer);
  }
  /* a canal that touches itself, or a hole cut off by the box, has no ears to
   * cut, and what came out was a lake a hundred metres wide lying on a farm */
  const ears = earsOf(outer, holes);
  const size = (r) => Math.abs(r.reduce((t, a, i) => t + a[0] * r[(i + 1) % r.length][1] - a[1] * r[(i + 1) % r.length][0], 0)) / 2;
  const all = size(outer) - holes.reduce((t, r) => t + size(r), 0);
  return Math.abs(ears.reduce((t, r) => t + size(r), 0) - all) < 2 + all * 0.01 ? ears : slices([outer, ...holes]);
}

/* What is inside some rings, cut across at every corner of them: more pieces
 * than there need be, and right whatever the rings do. */
function slices(rings) {
  const rows = [...new Set(rings.flat().map((p) => Math.round(p[1] * 100) / 100))].sort((a, b) => a - b);
  const out = [];
  for (let k = 0; k + 1 < rows.length; k += 1) {
    const [low, high] = [rows[k], rows[k + 1]];
    const mid = (low + high) / 2;
    const cut = [];
    for (const r of rings) {
      for (let i = 0; i < r.length; i += 1) {
        const [a, b] = [r[i], r[(i + 1) % r.length]];
        if ((a[1] > mid) !== (b[1] > mid)) {
          const at = (y) => a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
          cut.push([at(low), at(mid), at(high)]);
        }
      }
    }
    cut.sort((a, b) => a[1] - b[1]);
    for (let i = 0; i + 1 < cut.length; i += 2) {
      const [p, q] = [cut[i], cut[i + 1]];
      if (q[1] - p[1] > 0.05) {
        out.push([[p[0], low], [q[0], low], [q[2], high], [p[2], high]]);
      }
    }
  }
  return out;
}

/* The parts of a shore, water on the left, that are not the edge of a yard. */
function beaches(line, works) {
  const out = [];
  let run = null;
  for (let i = 0; i + 1 < line.length; i += 1) {
    const [a, b] = [line[i], line[i + 1]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [x, y] = [(a[0] + b[0]) / 2 + ((b[1] - a[1]) / l) * 12, (a[1] + b[1]) / 2 - ((b[0] - a[0]) / l) * 12];
    if (works.some((f) => x > f.box[0] && x < f.box[2] && y > f.box[1] && y < f.box[3] && inRing(f.rings[0], x, y))) {
      run = null;
    } else if (run) {
      run.push(b);
    } else {
      out.push(run = [a, b]);
    }
  }
  return out;
}

/*
 * WHERE A SQUARE IS WATER, a bit a spot, or null where none of it is, which is
 * most of them. It is what the ground is painted with, laid in the same order,
 * so a quad gets wet where the picture is: a road or a yard over a stream is
 * dry, and the shallows are not. Row by row from the south west.
 */
function soaked(layers, [x0, y0], spot) {
  if (!layers.some(([mat, list]) => mat === 'ewWater' && list.length)) {
    return null;
  }
  const n = LEAF / SPOT;
  const bits = new Uint8Array((n * n) / 8);
  let any = false;
  for (const [mat, list] of layers) {
    /* the white line where it breaks is on whatever it is on */
    if (mat === 'ewLine') {
      continue;
    }
    const wet = mat === 'ewWater' || mat === 'ewShoal';
    if (!wet && !any) {
      continue;
    }
    for (const p of list) {
      const ys = p.map((q) => (q[1] - y0) / spot);
      const last = Math.min(n - 1, Math.floor(Math.max(...ys) - 0.5));
      for (let r = Math.max(0, Math.ceil(Math.min(...ys) - 0.5)); r <= last; r += 1) {
        /* every piece is a convex one, so a row of it is from here to there */
        let [lo, hi] = [Infinity, -Infinity];
        for (let i = 0; i < p.length; i += 1) {
          const j = (i + 1) % p.length;
          const [a, b] = [ys[i] - r - 0.5, ys[j] - r - 0.5];
          if (a !== b && a * b <= 0) {
            const x = (p[i][0] + ((p[j][0] - p[i][0]) * a) / (a - b) - x0) / spot;
            lo = Math.min(lo, x);
            hi = Math.max(hi, x);
          }
        }
        for (let c = Math.max(0, Math.ceil(lo - 0.5)); c <= Math.min(n - 1, Math.floor(hi - 0.5)); c += 1) {
          const k = r * n + c;
          bits[k >> 3] = wet ? bits[k >> 3] | (1 << (k & 7)) : bits[k >> 3] & ~(1 << (k & 7));
          any = any || wet;
        }
      }
    }
  }
  return any ? bits : null;
}

/* THE GROUND of a square: green, water, paths, then the roads with a kerb
 * under them, and what grows there wherever nothing is mapped. */
function groundOf(world, level, x0, y0) {
  const cell = CELL * 2 ** level;
  const size = LEAF * 2 ** level;
  const box = [x0, y0, x0 + size, y0 + size];
  const wide = [x0 - 12, y0 - 12, x0 + size + 12, y0 + size + 12];
  const mid = [x0 + size / 2, y0 + size / 2];
  const at = world.where(...mid);
  const { wild, rock } = landOf(at);
  const patch = new Patch(world, x0, y0, LEAF / CELL, cell);
  const by = [0, 3, 12, 30][level];
  const layers = [];
  const of = { sand: 'ewSand', farm: 'ewMeadow', wood: wild === 'ewSnow' ? 'ewSnow' : 'ewGrass', ice: 'ewSnow', rock };
  const snow = world.snow(...mid);
  const top = (f) => ({ farm: 1, sand: 3, ice: 3, rock: 3 }[f.kind] ?? 2);
  /* cinders round a mountain's vent, and fire on the floor of it, whatever
   * bare ground the map has there */
  const fire = fireAt(at, size);
  layers.push(...(fire && fire.lake ? lava(world, fire, box) : []));
  const grown = world.find('green', box).filter((f) => !fire || !['rock', 'sand', 'ice'].includes(f.kind)).sort((a, b) => top(a) - top(b));
  const lawns = (list) => list.forEach((f) => layers.push([of[f.kind] || 'ewGrass', pieces(f, box, by)]));
  /* the farms, and their fields on them, but none on a mountain's side */
  lawns(grown.filter((f) => f.kind === 'farm'));
  const lies = (p) => {
    const c = [0, 1].map((k) => p.reduce((t, q) => t + q[k], 0) / p.length);
    return patch.up(...c)[1] > 0.95 && patch.at(...c) + world.sea < snow && !(fire && fireAt(world.where(...c)));
  };
  for (const f of world.fields(box).reverse()) {
    layers.push([f.crop, pieces(f, box, by).filter(lies)]);
  }
  /* a yard is hard ground, under whatever grows on it */
  layers.push(['ewPave', world.find('works', box).flatMap((f) => pieces(f, box, by))]);
  /* a square lies on its park, and the beds and lawns lie on the square */
  lawns(grown.filter((f) => f.park));
  /* paved under the houses in it too: each stands on its hole, and a hole cut
   * round every house is most of what a square would cost */
  const broad = world.find('squares', box).filter((f) => !level || (f.box[2] - f.box[0]) * (f.box[3] - f.box[1]) > 700 * level);
  layers.push(['ewPath', broad.flatMap((f) => pieces({ rings: [f.rings[0]] }, box, level ? by * 1.6 : 0.4))]);
  if (level === 0) {
    layers.push(['ewPave', bands(world, box).flatMap((l) => ribbon(l, 0.45)).flatMap(whole)]);
  }
  lawns(grown.filter((f) => !f.park && f.kind !== 'farm'));
  for (const f of world.find('water', box)) {
    layers.push(['ewWater', pieces(f, box, by / 2)]);
  }
  /* what aircraft use: concrete, with the strips on it */
  const strips = level < 3 ? world.find('strips', wide) : world.find('strips', wide).filter((w) => w.runway);
  layers.push(['ewPave', world.find('aprons', box).flatMap((f) => pieces(f, box, by))]);
  if (level < 3) {
    /* the shallows, and the white line where it breaks: a quay with a yard on
     * it has neither sand nor shallows, a ship lies there */
    const shores = world.find('shores', wide);
    const beside = (w) => shores.flatMap((f) => ribbon(offset(f.line, w / 2), w));
    const deep = world.find('works', wide);
    const broad = [11, 13, 18][level];
    layers.push(['ewShoal', shores.flatMap((f) => beaches(f.line, deep)).flatMap((l) => ribbon(offset(l, broad / 2), broad)).flatMap(whole)]);
    if (level < 2) {
      layers.push(['ewLine', beside([1.1, 1.8][level]).flatMap(whole)]);
    }
  }
  const ribbons = (list, more = 0) => list.flatMap((w) => ribbon(w.line, w.w + more)).flatMap(whole);
  layers.push(['ewAsphalt', ribbons(strips)]);
  const streams = world.find('streams', wide).filter((w) => w.w >= [0, 8, 14, 14][level]);
  layers.push(['ewWater', ribbons(streams)]);
  const ways = world.find('ways', wide).filter((w) => w.w >= [0, 3.6, 6, 11][level]);
  const houses = level < 2 ? world.built(...mid) : 0;
  const dirt = houses < 0.015 && ['desert', 'savanna', 'rain', 'red', 'steppe'].includes(climateOf(at)) && regionOf(at) !== 'south';
  const big = (w) => w.w >= 6 && w.cls !== 'track';
  if (level === 0) {
    const pools = world.blocksOf(box).flatMap((b) => b.pools);
    const rim = (q, k) => {
      const c = [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2];
      return q.map((p) => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k]);
    };
    layers.push(['ewPath', pools.map((q) => rim(q, 1.35))], ['ewWater', pools]);
    /* a path up a cliff is steps in it, and drawn as a path it was a white
     * scrawl down the face */
    /* a street for walking is paved from house to house */
    if (level < 2) {
      layers.push(['ewPave', ribbons(world.find('paths', wide).filter((w) => w.w > 5 && world.built(...w.line[w.line.length >> 1]) > 0.12).map((w) => ({ ...w, w: w.w + 6 })))]);
      /* and in a street of shops no grass grows between the footpath and
       * the wall */
      layers.push(['ewPave', ribbons(ways.filter((w) => w.w > 4.5 && !w.bays && !['track', 'motorway', 'trunk'].includes(w.cls) && world.built(...w.line[w.line.length >> 1]) > 0.2), 11)]);
    }
    layers.push(['ewPath', ribbons(world.find('paths', wide)).filter((q) => patch.up((q[0][0] + q[q.length - 1][0]) / 2, (q[0][1] + q[q.length - 1][1]) / 2)[1] > 0.7)]);
    layers.push(['ewPave', world.blocksOf(wide).flatMap((b) => b.lots.drives).filter((q) => q.some(([x, y]) => x > wide[0] && x < wide[2] && y > wide[1] && y < wide[3])).flatMap(whole)]);
  }
  if (level < 3) {
    layers.push(['ewBrown', ribbons(world.find('rails', wide))]);
  }
  if (level < 2 && houses > 0.03) {
    layers.push(['ewPath', ribbons(ways.filter((w) => big(w) && w.cls !== 'motorway' && w.cls !== 'trunk'), 3.4)]);
  }
  /* a car park, lane and bays */
  layers.push(['ewAsphalt', level < 3 ? ribbons(world.find('ways', wide).filter((w) => w.bays).map((w) => ({ ...w, w: BAY[1] * 2 }))) : []]);
  if (level === 0 && houses > 0.015) {
    layers.push(['ewKerb', ribbons(ways.filter((w) => !w.bays), 0.5)]);
  }
  const tar = (w) => !(w.cls === 'track' || (dirt && w.w < 10));
  layers.push(['ewPath', ribbons(ways.filter((w) => !tar(w)))]);
  /* a road is a line on the land from far off, and drawn a little wide, or
   * it is lost between two dots of the screen */
  layers.push(['ewAsphalt', ribbons(ways.filter(tar), [0, 0, 2, 6][level])]);

  const wet = soaked(layers, box, SPOT * 2 ** level);
  const bins = new Bins();
  for (const [mat, list] of layers.reverse()) {
    if (list.length) {
      patch.drape(list, mat);
    }
  }
  if (level === 0) {
    bins.put('ewLine', patch.drape(paintOf(world, ways, box, wide).flatMap(whole), 'ewLine', 0.04));
  }
  if (level === 0 && world.find('water', box).length) {
    bins.put('ewLine', patch.drape(ripples(world, box).flatMap(whole), 'ewLine', 0.02));
  }
  /* a dome of red rock is bare at half the slope a green hill is */
  const bare = rock === 'ewRock' ? 0.955 : 0.76;
  const dry = ['ewSand', 'ewScrub', 'ewTurf', 'ewEarth'].includes(wild);
  const town = (x, y) => {
    const yard = level < 2 ? world.yard(x, y) : '';
    return yard === 'paved' && (wild !== 'ewSand' || world.lush(x, y) !== null) ? 'ewPave' : yard === 'green' && dry ? 'ewGrass' : wild;
  };
  const burnt = (x, y, h) => {
    const f = fireAt(world.where(x, y));
    return f && (h + world.sea > snow ? 'ewSnow' : 'ewCinder');
  };
  const kind = (up, x, y, h) => (fire && burnt(x, y, h)) || (h + world.sea > snow ? 'ewSnow' : up < bare ? rock : up < 0.95 ? wild : town(x, y));
  for (const [mat, t] of patch.ground(kind, [0.1, 0.5, 2, 6][level])) {
    bins.put(mat, t);
  }
  for (const [mat, t] of patch.skirt([2, 6, 18, 50][level], kind)) {
    bins.put(mat, t);
  }
  /* a crag is drawn by its creases, and everything softer without */
  for (const b of bins.list()) {
    b.land = b.mat !== rock;
    b.big = true;
  }
  return { bins: bins.list(), nodes: patch.nodes(), wet };
}

/* Down the middle of the big roads, and where a footway crosses one. */
function paintOf(world, ways, box, wide) {
  const out = [];
  const mine = (x, y) => x >= box[0] && x < box[2] && y >= box[1] && y < box[3];
  /* none where the four pads and START are painted already */
  const pads = world.spawn;
  const clear = (x, y) => !pads || Math.hypot(pads.x - x, pads.y - y) > 7;
  for (const w of ways.filter((v) => v.w >= 8 && v.cls !== 'track')) {
    for (let i = 0; i + 1 < w.line.length; i += 1) {
      const [a, b] = [w.line[i], w.line[i + 1]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      for (let k = 1; k + 2 < l; k += 6) {
        const at = [a[0] + d[0] * (k + 1), a[1] + d[1] * (k + 1)];
        if (mine(...at) && clear(...at)) {
          out.push(...ribbon([[a[0] + d[0] * k, a[1] + d[1] * k], [a[0] + d[0] * (k + 2), a[1] + d[1] * (k + 2)]], 0.16));
        }
      }
    }
  }
  for (const b of world.bays(box)) {
    out.push(...ribbon([b.a, b.b], 0.12));
  }
  /* a runway's own middle line, and the bars at each end of it */
  for (const w of world.find('strips', wide).filter((v) => v.runway)) {
    const end = w.line.length - 1;
    for (let i = 0; i < end; i += 1) {
      const [a, b] = [w.line[i], w.line[i + 1]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      const dash = (s, t, long, wideBy) => {
        const o = [a[0] + d[0] * s - d[1] * t, a[1] + d[1] * s + d[0] * t];
        if (mine(...o)) {
          out.push(...ribbon([[o[0] - (d[0] * long) / 2, o[1] - (d[1] * long) / 2], [o[0] + (d[0] * long) / 2, o[1] + (d[1] * long) / 2]], wideBy));
        }
      };
      for (let k = 60; k + 30 < l; k += 50) {
        dash(k, 0, 30, 0.9);
      }
      for (let t = -19; t <= 19.1; t += 3.8) {
        if (Math.abs(t) > 1) {
          i || dash(22, t, 30, 1.8);
          i + 1 === end && dash(l - 22, t, 30, 1.8);
        }
      }
    }
  }
  const spots = [];
  const roads = ways.filter((w) => w.w >= 6.5 && w.cls !== 'motorway');
  for (const f of world.find('paths', wide)) {
    for (let i = 0; i + 1 < f.line.length; i += 1) {
      const [p, q] = [f.line[i], f.line[i + 1]];
      for (const w of roads) {
        for (let k = 0; k + 1 < w.line.length; k += 1) {
          const [a, b] = [w.line[k], w.line[k + 1]];
          const [ux, uy, vx, vy] = [q[0] - p[0], q[1] - p[1], b[0] - a[0], b[1] - a[1]];
          const det = ux * vy - uy * vx;
          const l = Math.hypot(vx, vy);
          if (!l || Math.abs(det) < Math.hypot(ux, uy) * l * 0.5) {
            continue;
          }
          const t = ((a[0] - p[0]) * vy - (a[1] - p[1]) * vx) / det;
          const v = ((a[0] - p[0]) * uy - (a[1] - p[1]) * ux) / det;
          const [x, y] = [p[0] + ux * t, p[1] + uy * t];
          if (t < 0 || t > 1 || v < 0 || v > 1 || !mine(x, y) || !clear(x, y) || spots.some((z) => Math.hypot(z[0] - x, z[1] - y) < 5)) {
            continue;
          }
          spots.push([x, y]);
          const [c, s] = [vx / l, vy / l];
          for (let m = -w.w / 2 + 0.5; m < w.w / 2 - 0.2; m += 0.95) {
            const o = [x - s * m, y + c * m];
            out.push(...ribbon([[o[0] - c * 1.8, o[1] - s * 1.8], [o[0] + c * 1.8, o[1] + s * 1.8]], 0.48));
          }
        }
      }
    }
  }
  return out;
}

/* BUILDINGS AS BLOCKS, for the squares further off: true outlines at their
 * true heights in the colours they have near to, with a dark band a storey
 * and a roof of the right kind. */
function blocks(world, S, box, level, gfx) {
  const books = bookFor({ at: world.where((box[0] + box[2]) / 2, (box[1] + box[3]) / 2) });
  const least = [0, 24, gfx.small, 700][level];
  /* a crowded square says less of each, and leaves the least of them out */
  const size = (b) => b.area * (b.h || 6);
  const all = world.buildings(box).filter((b) => b.area >= least || (b.h || 6) >= 30).sort((a, b) => size(b) - size(a));
  const walls = all.reduce((t, b) => t + b.p.length, 0);
  const most = gfx.most[level];
  /* a wall is two triangles, and four more to a band */
  const bandsMost = Math.max(0, Math.floor((most / Math.max(1, walls) - 4) / 4));
  let left = most;
  for (const b of all) {
    left -= b.p.length * 4;
    if (left < 0 && (b.h || 6) < 60) {
      continue;
    }
    const R = books(b, b.area);
    const H = R.floors.reduce((t, f) => t + f.h, 0);
    const G = b.p.map((p) => world.ground(...p));
    const y = b.low ? b.low + world.ground(...b.p[0]) : (Math.min(...G) + Math.max(...G)) / 2;
    const foot = b.low ? y : Math.min(...G) - 1;
    /* from far off its corners are few */
    const few = level > 1 && b.p.length > 4 ? thinned(b.p, level === 2 ? 5 : 11) : b.p;
    const p = few.length > 2 ? few : b.p;
    const holes = level > 1 ? [] : b.holes;
    const V = (q, h) => [q[0], h, -q[1]];
    /* a band a storey, or one to several where it is tall */
    const bands = R.work || R.belfry ? 0 : Math.min(bandsMost + (H > 50 ? 2 : 0), level === 1 ? Math.min(12, Math.max(1, Math.round(H / (H > 40 ? 7 : 3.4)))) : level === 2 && H > 14 ? Math.min(6, Math.round(H / 9)) : 0);
    const step = H / Math.max(1, bands);
    const upright = seeded(b.id, 77);
    const glass = H > 40 && upright < 0.3 ? ['ewBlue', 'ewGlass', 'ewSlate'][Math.floor(upright * 10)] ?? 'ewGlass' : R.frame === 'ewGrey' ? 'ewGlass' : 'ewShade';
    p.forEach((a, i) => {
      const c = p[(i + 1) % p.length];
      const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const wall = (m, h0, h1) => S.quad(m, V(a, h0), V(c, h0), V(c, h1), V(a, h1));
      if (!bands || l < 3.5) {
        wall(R.wall, foot, y + H);
        if (R.belfry && level < 3 && l > 3.5) {
          /* the openings where the bells hang, a hand proud of the wall */
          const o = [(0.06 * (c[1] - a[1])) / l, (0.06 * (a[0] - c[0])) / l];
          const at = (t) => [a[0] + (c[0] - a[0]) * t + o[0], a[1] + (c[1] - a[1]) * t + o[1]];
          const [low, high] = [y + H * (1 - 0.88 / R.floors.length), y + H * (1 - 0.2 / R.floors.length)];
          S.quad('ewShade', V(at(0.2), low), V(at(0.8), low), V(at(0.8), high), V(at(0.2), high));
        }
        return;
      }
      if (H > 40 && upright < 0.88) {
        /* a tower is ribs from the pavement up, or glass from edge to edge
         * with a rib at the corners: bands as tall as a house are a sock */
        const n = Math.max(1, Math.min(level === 1 ? 5 : level === 2 ? 3 : 2, Math.round(l / (upright < 0.3 ? 16 : 7)), bands));
        const lean = upright < 0.3 ? 0.84 : 0.52;
        const at = (t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
        const strip = (m, t0, t1, h0, h1) => S.quad(m, V(at(t0), h0), V(at(t1), h0), V(at(t1), h1), V(at(t0), h1));
        const [low, high] = [y + 5, y + H - 3];
        strip(R.wall, 0, 1, foot, low);
        strip(R.wall, 0, 1, high, y + H);
        for (let k = 0; k < n; k += 1) {
          const [t0, t1] = [(k + (1 - lean) / 2) / n, (k + (1 + lean) / 2) / n];
          strip(R.wall, k ? (k - (1 - lean) / 2) / n : 0, t0, low, high);
          strip(glass, t0, t1, low, high);
        }
        strip(R.wall, 1 - (1 - lean) / 2 / n, 1, low, high);
        return;
      }
      wall(R.wall, foot, y + step * 0.3);
      for (let k = 0; k < bands; k += 1) {
        wall(glass, y + step * (k + 0.3), y + step * (k + 0.72));
        wall(R.wall, y + step * (k + 0.72), y + step * (k + 1 + (k + 1 < bands ? 0.3 : 0)));
      }
    });
    const lid = y + H;
    if (R.stack) {
      const c = [(b.box[0] + b.box[2]) / 2, (b.box[1] + b.box[3]) / 2];
      const at = (k, r, h) => V([c[0] + Math.cos(k * 1.5708) * r, c[1] + Math.sin(k * 1.5708) * r], h);
      for (let k = 0; k < 4; k += 1) {
        const [r, h] = [R.stack.r * 1.2, R.stack.h];
        S.quad(R.stack.m, at(k, r, y), at(k + 1, r, y), at(k + 1, r * 0.7, y + h * 0.84), at(k, r * 0.7, y + h * 0.84));
        S.quad('ewSignRed', at(k, r * 0.7, y + h * 0.84), at(k + 1, r * 0.7, y + h * 0.84), at(k + 1, r * 0.66, y + h), at(k, r * 0.66, y + h));
      }
    }
    const { c, rad } = R.dome && b.p.length > 7 && level < 3 && !holes.length ? roundOf(b) : {};
    if (rad > 1.5) {
      /* a dome is what a town is known by from far off */
      const rise = R.rise ?? rad * 1.35;
      const n = level === 1 ? 10 : 6;
      const at = (k, [w, h]) => V([c[0] + Math.cos((k / n) * 6.28319) * rad * w, c[1] + Math.sin((k / n) * 6.28319) * rad * w], lid + rise * h);
      const rows = [[1, 0], [0.8, 0.62], [0.42, 0.92], [0.02, 1]];
      for (let j = 0; j < 3; j += 1) {
        for (let k = 0; k < n; k += 1) {
          S.quad(R.dome, at(k, rows[j]), at(k + 1, rows[j]), at(k + 1, rows[j + 1]), at(k, rows[j + 1]));
        }
      }
    }
    const each = R.roof !== 'flat' && !R.belfry && level === 1 && !holes.length ? wings(b, R.gabled) : null;
    if (each) {
      /* as it is close up, with no eaves */
      for (const W of each) {
        const Q = (x, h, y) => [W.c[0] + W.u[0] * x - W.u[1] * y, h, -(W.c[1] + W.u[1] * x + W.u[0] * y)];
        const top = lid + Math.min(6.5, W.b * (R.pitch ?? 0.5));
        const e = R.gabled ? 0 : Math.min(W.b, W.a * (W.joined ? 2 : 1));
        const cover = R.cover ?? 'ewIronRoof';
        const [r0, r1] = [Q(e - W.a, top, 0), Q(W.joined ? W.a : W.a - e, top, 0)];
        S.quad(cover, Q(-W.a, lid, -W.b), Q(W.a, lid, -W.b), r1, r0);
        S.quad(cover, Q(W.a, lid, W.b), Q(-W.a, lid, W.b), r0, r1);
        S.tri(R.gabled ? R.wall : cover, Q(-W.a, lid, W.b), Q(-W.a, lid, -W.b), r0);
        if (!W.joined) {
          S.tri(R.gabled ? R.wall : cover, Q(W.a, lid, -W.b), Q(W.a, lid, W.b), r1);
        }
      }
      continue;
    }
    if (R.roof !== 'flat' && b.area < 700 && !holes.length) {
      /* a ridge along the longer way of its longest wall */
      let u = [1, 0];
      let most = 0;
      p.forEach((a, i) => {
        const c = p[(i + 1) % p.length];
        const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
        if (l > most) {
          [most, u] = [l, [(c[0] - a[0]) / l, (c[1] - a[1]) / l]];
        }
      });
      const s = p.map(([x, z]) => x * u[0] + z * u[1]);
      const t = p.map(([x, z]) => z * u[0] - x * u[1]);
      const [s0, s1, t0, t1] = [Math.min(...s), Math.max(...s), Math.min(...t), Math.max(...t)];
      const Q = (a, c, h) => [a * u[0] - c * u[1], h, -(a * u[1] + c * u[0])];
      const m = (t0 + t1) / 2;
      const top = lid + Math.min(R.belfry ? 60 : 5, ((t1 - t0) / 2) * (R.pitch ?? 0.5));
      const e = R.gabled ? 0 : Math.min((s1 - s0) * 0.35, (t1 - t0) / 2);
      const end = R.gabled ? R.wall : R.cover ?? 'ewIronRoof';
      const cover = R.cover ?? 'ewIronRoof';
      S.quad(cover, Q(s0, t0, lid), Q(s1, t0, lid), Q(s1 - e, m, top), Q(s0 + e, m, top));
      S.quad(cover, Q(s1, t1, lid), Q(s0, t1, lid), Q(s0 + e, m, top), Q(s1 - e, m, top));
      S.tri(end, Q(s1, t0, lid), Q(s1, t1, lid), Q(s1 - e, m, top));
      S.tri(end, Q(s0, t1, lid), Q(s0, t0, lid), Q(s0 + e, m, top));
      continue;
    }
    if (R.roof === 'flat' && level === 1) {
      topside(S, null, b, R, lieOf(b.p, b.area), lid);
    }
    for (const [a, c, d] of earsOf(p, holes)) {
      S.tri(R.roof === 'flat' ? deckOf(R, b) : R.cover ?? 'ewIronRoof', V(a, lid), V(c, lid), V(d, lid));
    }
  }
}

/* What a crown is painted, by the kind of tree. */
const CROWN = { palm: ['ewLeaf'], green: ['ewLeaf', 'ewLeafDeep'], street: ['ewLeaf', 'ewLeafDeep', 'ewLeafGold'], blossom: ['ewBlossom'], gum: ['ewGum'], acacia: ['ewGum', 'ewLeaf'], stonepine: ['ewPine'], fir: ['ewPine'], smallfir: ['ewPine'], cypress: ['ewPine'] };
const dealt = (mix, k) => {
  let n = k * mix.reduce((t, m) => t + m[1], 0);
  return (mix.find((m) => {
    n -= m[1];
    return n <= 0;
  }) || mix[0])[0];
};

/* How much taller a tree grows in a wood than in a street. */
const TALL = { rain: 1.9, boreal: 1.5, temperate: 1.35 };

/* A wood from far off: crowns run together, six sides each. */
export function crowns(world, bins, box, level) {
  const step = [0, 24, 42, 80][level];
  const mid = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
  const mix = treesOf(world.where(...mid), world.ground(...mid) + world.sea);
  if (!mix.length) {
    return;
  }
  const tall = Math.max(1, (TALL[climateOf(world.where(box[0], box[1]))] || 1.2) * 0.8);
  for (const [x, y, k, high] of world.woods(box, step)) {
    const kind = dealt(mix, k);
    const pointed = /fir|cypress/.test(kind);
    const tone = CROWN[kind];
    const b = bins.of(tone[Math.floor(k * 97) % tone.length]);
    const r = step * (0.62 + (k * 7 % 1) * 0.2) * (pointed ? 0.8 : 1);
    const h = high ? Math.max(6, high * 1.1) : ((pointed ? 13 : 10) + (k * 13 % 1) * 5) * tall;
    const g = world.ground(x, y) - 1.5;
    /* its foot is on the ground all the way round: on the side of a valley a
     * level one hung in the air like a plate */
    const foot = Array.from({ length: 6 }, (_, i) => world.ground(x + Math.cos((i / 6) * 6.28319 + k * 9) * r, y + Math.sin((i / 6) * 6.28319 + k * 9) * r) - 1.5 - g);
    if (Math.max(...foot) - Math.min(...foot) > r * 2.8) {
      /* a cliff */
      continue;
    }
    const P = (i, o, up) => {
      const a = (i / 6) * 6.28319 + k * 9;
      /* no two sides alike, or a wood was a tray of cut stones */
      o *= pointed ? 1 : 0.8 + ((k * 31 + (i % 6) * 0.618 + up * 0.37) % 1) * 0.4;
      return [x + Math.cos(a) * r * o, g + foot[i % 6] * o + h * up, -(y + Math.sin(a) * r * o)];
    };
    const N = (a, up) => {
      const l = Math.hypot(1, up);
      return [Math.cos(a) / l, up / l, -Math.sin(a) / l];
    };
    const put = (...vs) => vs.forEach(([p, n]) => {
      b.pos.push(...p);
      b.nor.push(...n);
    });
    for (let i = 0; i < 6; i += 1) {
      const [a, c] = [(i / 6) * 6.28319 + k * 9, ((i + 1) / 6) * 6.28319 + k * 9];
      const [o, u] = pointed ? [0.5, 0.45] : [0.72, 0.8];
      const top = [[x, g + h, -y], [0, 1, 0]];
      put([P(i, 1, 0), N(a, 0.2)], [P(i + 1, 1, 0), N(c, 0.2)], [P(i + 1, o, u), N(c, 1)]);
      put([P(i, 1, 0), N(a, 0.2)], [P(i + 1, o, u), N(c, 1)], [P(i, o, u), N(a, 1)]);
      put([P(i, o, u), N(a, 1)], [P(i + 1, o, u), N(c, 1)], top);
    }
  }
}

/* A parked car: a body, a cabin of glass, and four wheels' worth of dark. */
const CARS = ['ewWhite', 'ewGrey', 'ewDark', 'ewSignRed', 'ewSignBlue', 'ewIvory', 'ewSlate', 'ewSignGreen'];
function car(S, I, x, y, deg, base, k) {
  const c = Math.cos(deg * RAD);
  const s = Math.sin(deg * RAD);
  const paint = CARS[Math.floor(k * CARS.length) % CARS.length];
  const box = (m, a0, a1, w0, h0, h1, in0 = 0, in1 = 0, inw = 0) => {
    const V = (a, w, h) => [x + a * c - w * s, base + h, -(y + a * s + w * c)];
    const lo = [V(a0, -w0, h0), V(a1, -w0, h0), V(a1, w0, h0), V(a0, w0, h0)];
    const hi = [V(a0 + in0, -w0 + inw, h1), V(a1 - in1, -w0 + inw, h1), V(a1 - in1, w0 - inw, h1), V(a0 + in0, w0 - inw, h1)];
    for (let i = 0; i < 4; i += 1) {
      const j = (i + 1) % 4;
      S.quad(m, lo[i], lo[j], hi[j], hi[i]);
    }
    return hi;
  };
  box('ewDark', -1.75, -1.1, 0.88, 0, 0.6);
  box('ewDark', 1.0, 1.65, 0.88, 0, 0.6);
  const deck = box(paint, -2.15, 2.15, 0.86, 0.22, 0.82, 0.05, 0.05, 0.04);
  S.quad(paint, ...deck);
  const roof = box('ewGlass', -1.75, 1.15, 0.78, 0.82, 1.42, 0.45, 0.8, 0.12);
  S.quad(paint, ...roof);
  const [ex, ey] = [Math.abs(c) * 2.15 + Math.abs(s) * 0.86, Math.abs(s) * 2.15 + Math.abs(c) * 0.86];
  if (Math.min(Math.abs(c), Math.abs(s)) < 0.2) {
    I.hidden(x - ex, base, -y - ey, x + ex, base + 0.82, -y + ey, 'obstacle', 'car');
    I.hidden(x - ex * 0.62, base, -y - ey * 0.62, x + ex * 0.62, base + 1.42, -y + ey * 0.62, 'obstacle', 'car');
  } else {
    for (const a of [-1.5, -0.5, 0.5, 1.5]) {
      I.hidden(x + a * c - 0.85, base, -(y + a * s) - 0.85, x + a * c + 0.85, base + (Math.abs(a) < 1 ? 1.42 : 0.82), -(y + a * s) + 0.85, 'obstacle', 'car');
    }
  }
}

/* What stands on its own: the famous things, the bridges and the jetties. */
function stand(world, S, I, inside, level, box) {
  /* the same from any way off: two squares cut unlike would leave a notch */
  const whole = new Mason(S, I, inside, 0);
  for (const m of landmarksNear(world, box)) {
    buildLandmark(whole, world, m);
  }
  for (const s of world.rocks(box)) {
    rockOf(whole, s, world.ground(...s.c) < 2 ? world.ground(...s.c) : -world.sea);
  }
  const M = new Mason(S, I, inside, level);
  spans(M, world, box);
  if (level < 3) {
    docks(M, world, box);
    boats(M, world, box);
    beach(M, world, box);
    terraces(M, world, box);
  }
  if (level < 3) {
    /* the spires a town is known by, and where it fills up */
    const books = bookFor({ at: world.where((box[0] + box[2]) / 2, (box[1] + box[3]) / 2) });
    for (const b of world.buildings(box, 40)) {
      if (['church', 'mosque', 'mandir'].includes(b.use)) {
        crown(M, books(b, b.area), lieOf(b.p, b.area), world.ground((b.box[0] + b.box[2]) / 2, (b.box[1] + b.box[3]) / 2));
      }
    }
    for (const f of world.forecourts([box[0] - 20, box[1] - 20, box[2] + 20, box[3] + 20])) {
      forecourt(M, f, world.ground(...f.c));
    }
  }
}

/* Does a line from a to b come into a box? Asked every half metre. */
function crosses([x0, y0, x1, y1], a, b) {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2) || 1;
  for (let i = 0; i <= n; i += 1) {
    const [x, y] = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n];
    if (x > x0 && x < x1 && y > y0 && y < y1) {
      return true;
    }
  }
  return false;
}

/* A part of a leaf: [whole, flat, fine, solid]. */
function part(world, box, gfx, flat = Infinity) {
  const mid = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
  const at = world.where(...mid);
  const wide = [box[0] - 60, box[1] - 60, box[2] + 60, box[3] + 60];
  const all = world.buildings(box, 60);
  const inside = (x, y) => x >= box[0] && x < box[2] && y >= box[1] && y < box[3];
  const blocksHere = world.blocksOf(box);
  const kerbs = world.kerbs(box);
  const clear = (l) => l.filter(([x, y]) => inside(x, y) && world.off(x, y));
  /* the trees that are there, or the ones a place like it would have */
  const real = world.planted(box, gfx.tree);
  const woods = real || world.woods(box, gfx.wood);
  const cars = [...kerbs.cars, ...blocksHere.flatMap((b) => b.cars)];
  const drives = real ? blocksHere.flatMap((b) => b.lots.drives) : [];
  /* Too much in it, and it is made again with the tall houses flat, and then
   * the less tall. Where none is taller that would be the same again. */
  const tops = Math.max(0, ...all.map((b) => b.h || 0));
  const first = tops > gfx.flat && flat === Infinity;
  const next = first ? gfx.flat : gfx.flat * 0.6;
  const most = (first || flat >= gfx.flat) && tops > next ? gfx.crowd * (first ? 1 : 2.5) : 0;
  const place = {
    coarse: gfx.coarse, most,
    live: true, at, high: world.ground(...mid) + world.sea, thick: woods.length > gfx.thick, tall: woods.length > gfx.thick ? TALL[climateOf(at)] || 1.2 : 1, buildings: all.map((b) => ({ ...b, far: b.h > flat, wide: b.h > flat ? 1.8 : 0 })), spawn: world.spawn, sea: world.sea, snow: world.snow(...mid),
    land: { at: (x, y) => world.ground(x, y) },
    /* what a house has its front to: a street, a square, and in an old town
     * a lane that nobody drives in */
    road: [
      ...[...world.find('ways', wide).filter((w) => w.w >= 5), ...world.find('paths', wide).filter((w) => w.w > 5 || world.built(...w.line[w.line.length >> 1]) > 0.3)].flatMap((w) => ribbon(w.line, w.w).map((q) => [q])),
      ...world.find('squares', wide).map((f) => [f.rings[0]]),
    ],
    trees: real ? clear(real).filter(([x, y]) => !cars.some((c) => Math.hypot(c.x - x, c.y - y) < 2.6) && !drives.some((q) => inRing(q, x, y))) : [...woods, ...clear(kerbs.trees), ...clear(blocksHere.flatMap((b) => b.trees))],
    lamps: clear(kerbs.lamps),
    fences: blocksHere.flatMap((b) => b.fences.filter((f) => inside(...f.a) && !world.kept.some((k) => crosses(k, f.a, f.b)))),
    sheds: blocksHere.flatMap((b) => b.sheds.filter((s) => inside(...s.p[0]) && !world.kept.some((k) => s.p.some(([x, y]) => x > k[0] && x < k[2] && y > k[1] && y < k[3])))),
    yards: Infinity,
    chunk: () => 'ew',
    fine: () => 'nn',
  };
  const made = layout(place, {}, (x, z) => inside(x, -z));
  if (!made) {
    return part(world, box, gfx, next);
  }
  const { S, I } = made;
  S.chunk = 'ew';
  S.lod = '';
  S.keep = false;
  for (const c of cars) {
    if (inside(c.x, c.y) && world.off(c.x, c.y)) {
      car(S, I, c.x, c.y, c.deg, world.ground(c.x, c.y), seeded(`${Math.round(c.x)}.${Math.round(c.y)}`, 9));
    }
  }
  const wild = climateOf(at);
  gardens({
    S, I, Wall, lots: blocksHere.map((b) => b.lots), poles: blocksHere.flatMap((b) => b.poles).filter((p) => world.off(p.x, p.y)), ground: (x, y) => world.ground(x, y), inside,
    leaf: wild === 'desert' ? 'ewScrub' : ['red', 'savanna', 'steppe'].includes(wild) ? 'ewGum' : 'ewLeafDeep', spare: gfx.spare,
  });
  stand(world, S, I, inside, 0, box);
  wilds(world, S, I, box, gfx.spare);
  farm(world, S, I, box, gfx.spare);
  const bins = [...S.bins.values()];
  /* Cairo: no house is tall, and there are forty to a part */
  if (most && S.laid() > most) {
    return part(world, box, gfx, next);
  }
  const base = bins.filter((b) => !b.fine && !b.far && b.chunk.startsWith('ew'));
  /* nine numbers a solid: its kind, box or not, two corners or ends, r */
  const kind = (p) => Math.max(0, SOLID_KINDS.indexOf(p.kind));
  /* one solid that is not a number would stop the whole flight */
  const sound = (p) => (p.t === 'box' ? [...p.lo, ...p.hi] : [...p.a, ...p.b, p.r]).every(Number.isFinite);
  const list = I.P.list.filter((p) => p.solid !== false && sound(p));
  const solids = new Float64Array(list.length * 9);
  list.forEach((p, i) => solids.set(p.t === 'box' ? [kind(p), 1, ...p.lo, ...p.hi, 0] : [kind(p), 0, ...p.a, ...p.b, p.r], i * 9));
  return {
    mm: [...base, ...rounds(I, false), ...bins.filter((b) => b.chunk.startsWith('mm'))],
    ff: [...base, ...rounds(I, true), ...bins.filter((b) => b.far)],
    nn: bins.filter((b) => b.fine),
    solids,
    tops: indexTops(list.filter((p) => p.t === 'box').map((p) => ({ box: [...p.lo, ...p.hi] }))),
  };
}

/* A square: level 0 to 3, and which one, counted from the start. */
export function make(world, level, i, j, preset) {
  const gfx = GFX[preset] || GFX.high;
  const size = LEAF * 2 ** level;
  const [x0, y0] = [i * size, j * size];
  const o = [x0, -y0];
  const box = [x0, y0, x0 + size, y0 + size];
  const g = groundOf(world, level, x0, y0);
  const out = { level, nodes: g.nodes, wet: g.wet, tiers: {}, solids: [], tops: [] };
  if (level) {
    const S = new Sheet();
    blocks(world, S, box, level, gfx);
    stand(world, S, null, (x, y) => x >= box[0] && x < box[2] && y >= box[1] && y < box[3], level, box);
    if (level === 1) {
      wilds(world, S, null, box);
    }
    const bins = new Bins();
    crowns(world, bins, box, level);
    for (const b of bins.list()) {
      b.big = true;
    }
    out.tiers.g = pack([...g.bins, ...S.bins.values(), ...bins.list()], o);
    return out;
  }
  out.tiers.g = pack(g.bins, o);
  const side = LEAF / PARTS;
  for (let b = 0; b < PARTS; b += 1) {
    for (let a = 0; a < PARTS; a += 1) {
      const q = [x0 + a * side, y0 + b * side, x0 + (a + 1) * side, y0 + (b + 1) * side];
      const p = part(world, q, gfx);
      const k = b * PARTS + a;
      for (const t of ['mm', 'ff', 'nn']) {
        out.tiers[`${t}${k}`] = pack(p[t], o);
      }
      out.solids.push(p.solids);
      out.tops.push(p.tops);
    }
  }
  return out;
}
