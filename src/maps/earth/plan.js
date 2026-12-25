/*
 * plan.js: a real place, from its map file (./places/) to a flyable one.
 *
 * Every building stands on its true footprint, metre for metre. A front is
 * drawn from the recipe written for that building (./looks/) or, for one
 * nobody has written up, from the region's art book (./styles.js). What is
 * solid comes out of the same numbers as what is drawn, and an arch you can
 * see through is one you can fly through.
 *
 * Pure: no Three.js and no page, so a check can build it in Node and a
 * worker can build a square of it in the background.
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
import { Sheet, Wall, front } from './facade.js';
import { westEnd, plain, seeded } from './styles.js';

const COMPASS = ['E', 'NE', 'N', 'NW', 'W', 'SW', 'S', 'SE'];

const areaOf = (p) => {
  let a = 0;
  for (let i = 0; i < p.length; i += 1) {
    const q = p[(i + 1) % p.length];
    a += p[i][0] * q[1] - q[0] * p[i][1];
  }
  return a / 2;
};

/* Is the plan point in the ring? */
export function within(ring, x, y) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      c = !c;
    }
  }
  return c;
}
const inArea = (rings, x, y) => within(rings[0], x, y) && !rings.slice(1).some((h) => within(h, x, y));

/*
 * A footprint as boxes on the axes, less the cuts [x0, y0, x1, y1]. A wall
 * on the axes is exact; a slanted one is stepped every STEP metres, and the
 * step's middle is on the wall.
 */
const STEP = 0.3;
export function boxesOf(ring, cuts = []) {
  const xs = new Set();
  for (let i = 0; i < ring.length; i += 1) {
    const [xa, ya] = ring[i];
    const [xb, yb] = ring[(i + 1) % ring.length];
    xs.add(xa);
    const run = Math.abs(xb - xa);
    /* a wall within 12 cm of straight is straight to a quad */
    if (Math.abs(yb - ya) > 0.12 && run > 0.12) {
      const n = Math.ceil(Math.min(run, Math.max(run / 4, Math.abs(yb - ya))) / STEP);
      for (let k = 1; k < n; k += 1) {
        xs.add(xa + ((xb - xa) * k) / n);
      }
    }
  }
  for (const c of cuts) {
    xs.add(c[0]);
    xs.add(c[2]);
  }
  const cols = [...xs].sort((a, b) => a - b);
  const out = [];
  let live = [];
  for (let i = 0; i + 1 < cols.length; i += 1) {
    const [x0, x1] = [cols[i], cols[i + 1]];
    if (x1 - x0 < 0.02) {
      continue;
    }
    const m = (x0 + x1) / 2;
    const ys = [];
    for (let k = 0; k < ring.length; k += 1) {
      const [xa, ya] = ring[k];
      const [xb, yb] = ring[(k + 1) % ring.length];
      if (xa > m !== xb > m) {
        ys.push(ya + ((yb - ya) * (m - xa)) / (xb - xa));
      }
    }
    ys.sort((a, b) => a - b);
    let runs = [];
    for (let k = 0; k + 1 < ys.length; k += 2) {
      runs.push([ys[k], ys[k + 1]]);
    }
    for (const c of cuts) {
      if (m > c[0] && m < c[2]) {
        runs = runs.flatMap(([a, b]) => [[a, Math.min(b, c[1])], [Math.max(a, c[3]), b]].filter(([p, q]) => q - p > 0.05));
      }
    }
    const next = [];
    for (const [a, b] of runs) {
      const was = live.find((r) => Math.abs(r[1] - a) < 0.06 && Math.abs(r[3] - b) < 0.06 && Math.abs(r[2] - x0) < 0.03);
      if (was) {
        was[2] = x1;
        next.push(was);
      } else {
        const r = [x0, a, x1, b];
        out.push(r);
        next.push(r);
      }
    }
    live = next;
  }
  return out;
}

/* A front drawn a second time, for far off, adds no solids. */
const NONE = { box() {}, cap() {} };

/* The kinds of solid a place has, by number, for the worker's arrays. The
 * names are src/game/collide.js's, which cannot be read in a worker. */
export const SOLID_KINDS = ['wall', 'tree', 'canopy', 'pole', 'obstacle'];

/* Where a wall's solids go: boxes on the axes, stepped along a slant. */
function solidsOf(I) {
  return {
    box(W, s0, s1, y0, y1, o0, o1) {
      /* long steps on a wall that is nearly straight, short on a slant: no
       * step's corner stands more than 0.3 m off the wall */
      const lean = Math.min(Math.abs(W.d[0]), Math.abs(W.d[1]));
      const n = lean < 0.03 ? 1 : Math.max(1, Math.ceil(((s1 - s0) * lean) / 0.42));
      for (let i = 0; i < n; i += 1) {
        const a = s0 + ((s1 - s0) * i) / n;
        const b = s0 + ((s1 - s0) * (i + 1)) / n;
        const P = [W.at(a, 0, o0), W.at(b, 0, o0), W.at(a, 0, o1), W.at(b, 0, o1)];
        const xs = P.map((p) => p[0]);
        const zs = P.map((p) => p[2]);
        I.hidden(Math.min(...xs), y0, Math.min(...zs), Math.max(...xs), y1, Math.max(...zs), 'wall', 'front');
      }
    },
    cap(a, b, r) {
      I.P.cap('ewIron', a, b, r, { draw: false, kind: 'pole', name: 'post' });
    },
  };
}

/* A hipped roof over a footprint that is near enough a rectangle. */
function roof(S, I, b, R, H) {
  const boxes = boxesOf(b.p);
  const lid = H - 0.3;
  const iron = R.roof === 'tile' ? 'ewTile' : ['ewIronRoof', 'ewIronRoof', 'ewRedRoof', 'ewGreenRoof'][Math.floor(seeded(b.id, 21) * 4)];
  for (const [x0, y0, x1, y1] of boxes) {
    S.quad(R.roof === 'flat' ? 'ewGrey' : 'ewShade', [x0, lid, -y0], [x1, lid, -y0], [x1, lid, -y1], [x0, lid, -y1]);
  }
  if (R.roof === 'flat') {
    return;
  }
  for (const [x0, y0, x1, y1] of boxes) {
    const w = x1 - x0;
    const d = y1 - y0;
    if (Math.min(w, d) < 5) {
      continue;
    }
    const e = 0.7;
    const [a, c, f, g] = [x0 + e, y0 + e, x1 - e, y1 - e];
    const half = Math.min(f - a, g - c) / 2;
    const h = Math.min(3.2, half * 0.42);
    const along = f - a > g - c;
    const p = along ? [[a + half, (c + g) / 2], [f - half, (c + g) / 2]] : [[(a + f) / 2, c + half], [(a + f) / 2, g - half]];
    const V = (x, y, z) => [x, y, -z];
    const t = lid + h;
    const q = [V(a, lid, c), V(f, lid, c), V(f, lid, g), V(a, lid, g)];
    const r0 = V(p[0][0], t, p[0][1]);
    const r1 = V(p[1][0], t, p[1][1]);
    if (along) {
      S.quad(iron, q[0], q[1], r1, r0);
      S.quad(iron, q[2], q[3], r0, r1);
      S.tri(iron, q[1], q[2], r1);
      S.tri(iron, q[3], q[0], r0);
    } else {
      S.quad(iron, q[1], q[2], r1, r0);
      S.quad(iron, q[3], q[0], r0, r1);
      S.tri(iron, q[0], q[1], r0);
      S.tri(iron, q[2], q[3], r1);
    }
    const steps = Math.max(1, Math.round(h / 0.6));
    for (let i = 0; i < steps; i += 1) {
      const k = (half * (i + 0.5)) / steps;
      I.hidden(a + k, lid + (h * i) / steps, -(g - k), f - k, lid + (h * (i + 1)) / steps, -(c + k), 'wall', 'roof');
    }
  }
}

/* A street tree: a mottled trunk that forks, and a full crown of many
 * lumps shaded as one round mass. */
function plane(I, x, z, h, r) {
  const tone = ['ewLeaf', 'ewLeafDeep', 'ewLeaf', 'ewLeafDeep', 'ewLeafGold'][r.int(0, 4)];
  const top = h * 0.34;
  const tr = 0.12 + h * 0.017;
  I.cyl('ewBark', [x, -0.1, z], [x, 0.7, z], tr * 1.6, 8, tr * 1.05);
  I.cyl('ewBark', [x, 0.7, z], [x, top + 0.2, z], tr * 1.05, 8, tr * 0.85);
  I.cap('ewBark', [x, -0.2, z], [x, top, z], tr, { kind: 'tree', name: 'trunk', draw: false });
  const R = h * 0.4;
  const Rv = h * 0.33;
  const cy = h * 0.66;
  const a0 = r.range(0, 6.28);
  for (let k = 0; k < 4; k += 1) {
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
  const n = 13;
  for (let k = 0; k < n; k += 1) {
    /* evenly over the crown, golden angle by golden angle, low skirt first */
    const el = Math.asin(-0.45 + (1.35 * (k + 0.5)) / n);
    const az = a0 + k * 2.39996;
    const lr = R * r.range(0.32, 0.42);
    lump(x + Math.cos(az) * Math.cos(el) * (R - lr * 0.45), cy + Math.sin(el) * (Rv - lr * 0.35), z + Math.sin(az) * Math.cos(el) * (R - lr * 0.45), lr, 0.88, 0.62);
  }
}

/* The heritage lamp the West End has at its corners. */
function lamp(S, I, x, z) {
  I.cap('ewIron', [x, 0, z], [x, 4.3, z], 0.09, { kind: 'pole', name: 'lamp' });
  I.cyl('ewIron', [x, 0, z], [x, 0.9, z], 0.2, 8, 0.12);
  I.ball('ewWhite', x, 4.65, z, 0.32, 1.2);
  I.cyl('ewIron', [x, 5, z], [x, 5.25, z], 0.16, 8, 0.03);
}

/* Which side of a building looks at a street: the first thing out from its
 * middle is road, within `reach`. Returns 'street', 'party' or 'back'. */
function facing(b, i, all, road) {
  const p = b.p[i];
  const q = b.p[(i + 1) % b.p.length];
  const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const n = [(q[1] - p[1]) / len, -(q[0] - p[0]) / len];
  let party = 0;
  let nb = 0;
  let street = 0;
  for (const t of [0.2, 0.5, 0.8]) {
    const m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    for (const d of [0.4, 1.2, 2.2, 3.2, 4.5, 6, 7.5, 9]) {
      const x = m[0] + n[0] * d;
      const y = m[1] + n[1] * d;
      const hit = all.find((o) => o !== b && x > o.box[0] && x < o.box[2] && y > o.box[1] && y < o.box[3] && within(o.p, x, y));
      if (hit) {
        if (d < 2.5) {
          party += 1;
          nb = Math.max(nb, hit.H);
        }
        break;
      }
      if (road.some((a) => inArea(a, x, y))) {
        street += 1;
        break;
      }
    }
  }
  return { len, dir: COMPASS[(Math.round(Math.atan2(n[1], n[0]) / (Math.PI / 4)) + 8) % 8], kind: party >= 2 ? 'party' : street >= 2 ? 'street' : 'back', nb };
}

/*
 * The place. `looks` is the district's recipes by building id. Returns the
 * drawing (sheet S), the builder's list (I) and what a check wants to know.
 * `only(x, z)` keeps the buildings, trees and lamps whose middle it says yes
 * to; the rest are still there to be looked at (facing).
 */
export function layout(place, looks, only = null) {
  const I = new Pole();
  const S = new Sheet();
  const solids = solidsOf(I);
  const all = place.buildings.map((b) => {
    const area = Math.abs(areaOf(b.p));
    const R = looks[b.id] ?? westEnd(b, area);
    const xs = b.p.map((p) => p[0]);
    const ys = b.p.map((p) => p[1]);
    return {
      ...b, area, R, known: Boolean(looks[b.id]), H: R.floors.reduce((t, f) => t + f.h, 0),
      box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
    };
  });
  for (const b of all) {
    const { R, H } = b;
    const cx = (b.box[0] + b.box[2]) / 2;
    const cz = -(b.box[1] + b.box[3]) / 2;
    if (only && !only(cx, cz)) {
      continue;
    }
    S.chunk = chunkName(cx, cz);
    const layers = [];
    b.p.forEach((p, i) => {
      const q = b.p[(i + 1) % b.p.length];
      const f = facing(b, i, all, place.road);
      if (f.len < 0.4) {
        return;
      }
      const W = new Wall(S, [p[0], -p[1]], [q[0], -q[1]]);
      S.near = nearName((p[0] + q[0]) / 2, -(p[1] + q[1]) / 2);
      if (f.kind === 'party') {
        if (f.nb < H - 0.05) {
          W.rect(R.wall, 0, f.len, Math.max(0, f.nb - 0.4), H);
        }
        W.block(R.trim, 0, f.len, H, H + 0.3, -0.3, 0);
        solids.box(W, 0, f.len, H - 0.32, H + 0.3, -0.3, 0);
        return;
      }
      let r = f.kind === 'street' ? { ...R, ...(R.faces?.[f.dir] ?? {}) } : plain(R);
      if (f.kind === 'street' && R.faces && !R.faces[f.dir]) {
        r = { ...r, gables: [], verandah: null };
      }
      if (f.len < 5) {
        /* a corner cut across, or a sliver: one bay, its first upstairs */
        const one = (st, k) => {
          const row = (st.bays ?? st.rep ?? []).filter((x) => !x.open);
          const bay = (k === 0 ? row.find((x) => (x.holes ?? [])[0]?.door) : null) ?? row[0];
          return { ...st, rep: null, quoins: false, bays: bay && f.len > 1.6 ? [bay] : [] };
        };
        r = b.box[2] - b.box[0] > 7 && f.len < 4 ? { ...r, floors: r.floors.map(one), verandah: null, gables: [] } : r;
        r.gables = (r.gables ?? []).filter((g) => (g.w ?? 4) < f.len + 0.4);
      }
      S.lod = 'ff';
      front(W, r, NONE);
      S.lod = 'mm';
      const cutsHere = front(W, r, solids);
      S.lod = '';
      for (const c of cutsHere) {
        const P = [W.at(c.s0, 0, 0.1), W.at(c.s1, 0, -c.d)];
        layers.push({ y0: c.y0, y1: c.y1 - 0.3, r: [Math.min(P[0][0], P[1][0]), Math.min(-P[0][2], -P[1][2]), Math.max(P[0][0], P[1][0]), Math.max(-P[0][2], -P[1][2])] });
        solids.box(W, c.s0, c.s1, c.y1 - 0.32, c.y1, -c.d, 0);
        solids.box(W, c.s0, c.s0 + 0.12, c.y0, c.y1, -c.d, 0);
        solids.box(W, c.s1 - 0.12, c.s1, c.y0, c.y1, -c.d, 0);
        /* the recess's floor, ceiling and ends */
        const lo = c.y0 + 0.02;
        const hi = c.y1 - 0.32;
        S.quad('ewStone', W.at(c.s0, lo, 0), W.at(c.s1, lo, 0), W.at(c.s1, lo, -c.d), W.at(c.s0, lo, -c.d));
        S.quad('ewShade', W.at(c.s1, hi, 0), W.at(c.s0, hi, 0), W.at(c.s0, hi, -c.d), W.at(c.s1, hi, -c.d));
        S.quad(R.wall, W.at(c.s0, lo, 0), W.at(c.s0, lo, -c.d), W.at(c.s0, hi, -c.d), W.at(c.s0, hi, 0));
        S.quad(R.wall, W.at(c.s1, lo, -c.d), W.at(c.s1, lo, 0), W.at(c.s1, hi, 0), W.at(c.s1, hi, -c.d));
      }
      if (R.temple && f.kind === 'street') {
        const t = R.temple;
        W.block('ewStone', t.from, t.to, t.y, t.y + t.h, -0.4, 0.7);
        solids.box(W, t.from, t.to, t.y, t.y + t.h, -0.4, 0.7);
        for (let k = 0; k < t.n; k += 1) {
          const c = W.at(t.from + 0.9 + ((t.to - t.from - 1.8) * k) / (t.n - 1), 0, 0.2);
          I.cap('ewWhite', [c[0], 0, c[2]], [c[0], t.y, c[2]], 0.42, { kind: 'wall', name: 'column', seg: 12 });
        }
      }
    });
    /* the body: one box set where nothing is cut, one a storey where it is */
    const ys = [...new Set([0, H - 0.3, ...layers.flatMap((l) => [l.y0, Math.min(l.y1, H - 0.3)])])].sort((x, y) => x - y);
    for (let k = 0; k + 1 < ys.length; k += 1) {
      const cuts = layers.filter((l) => l.y0 < ys[k + 1] - 0.01 && l.y1 > ys[k] + 0.01).map((l) => l.r);
      for (const [x0, y0, x1, y1] of boxesOf(b.p, cuts)) {
        I.hidden(x0, k ? ys[k] : -0.5, -y1, x1, ys[k + 1], -y0, 'wall', b.id);
      }
    }
    roof(S, I, b, R, H);
    if (R.drum) {
      const c = b.p[R.drum.corner];
      const x = c[0] + R.drum.r * 0.95;
      const z = -c[1] + R.drum.r * 0.95;
      const { r, h } = R.drum;
      I.cyl(R.drum.wall, [x, H, z], [x, H + h, z], r, 20);
      I.cyl(R.drum.trim, [x, H + h, z], [x, H + h + 0.3, z], r + 0.22, 20);
      I.cyl(R.drum.trim, [x, H + 0.9, z], [x, H + 1.1, z], r + 0.1, 20);
      for (const [a, w] of [[0.92, 0.38], [0.707, 0.707], [0.38, 0.92]]) {
        I.hidden(x - r * a, H, z - r * w, x + r * a, H + h + 0.3, z + r * w, 'wall', 'drum');
      }
    }
  }
  const r = rng(6160);
  const clear = (x, y) => !all.some((o) => x > o.box[0] - 0.8 && x < o.box[2] + 0.8 && y > o.box[1] - 0.8 && y < o.box[3] + 0.8 && within(o.p, x, y));
  for (const [x, y] of place.trees) {
    /* its size is drawn from the run of numbers either way */
    const size = clear(x, y) ? r.range(6.5, 10.5) : 0;
    if (size && (!only || only(x, -y))) {
      plane(I, x, -y, size, only ? rng(Math.round(x * 97 + y * 31) >>> 0) : r);
    }
  }
  for (const [x, y] of place.lamps) {
    if (clear(x, y) && (!only || only(x, -y))) {
      lamp(S, I, x, -y);
    }
  }
  return { S, I, buildings: all };
}

/* The cell a front's fine work is filed under: glazing bars, balusters,
 * lace. Drawn within a street or so of the camera and nowhere else, which
 * is what lets a whole district have it (nearCull, ../sqbando/draw.js). */
const NEAR = 44;
export function nearName(x, z) {
  return `nn${Math.floor((x + 660) / NEAR)}_${Math.floor((z + 660) / NEAR)}`;
}

/* Cells small enough to cull and few enough to batch. */
export function chunkName(x, z) {
  const c = (v) => Math.min(5, Math.max(0, Math.floor((v + 330) / 110)));
  return `ew${c(x)}${c(z)}`;
}
