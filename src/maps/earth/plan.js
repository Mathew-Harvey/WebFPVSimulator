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
import { bookFor } from './books.js';
import { grow, plane, treesOf } from './trees.js';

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
export function boxesOf(ring, cuts = [], step = STEP, holes = []) {
  const xs = new Set();
  const walls = [ring, ...holes].flatMap((r) => r.map((a, i) => [a, r[(i + 1) % r.length]]));
  for (const [[xa, ya], [xb, yb]] of walls) {
    xs.add(xa);
    const run = Math.abs(xb - xa);
    /* a wall within 12 cm of straight is straight to a quad */
    if (Math.abs(yb - ya) > 0.12 && run > 0.12) {
      const n = Math.ceil(Math.min(run, Math.max(run / 4, Math.abs(yb - ya))) / step);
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
  /* Where every wall crosses the middle of every strip. Each wall goes to
   * the strips it spans and no others: a shopping centre has hundreds of
   * both, and asking each strip of every wall took a second. */
  const over = Array.from({ length: Math.max(0, cols.length - 1) }, () => []);
  for (const [[xa, ya], [xb, yb]] of walls) {
    const [lo, hi] = xa < xb ? [xa, xb] : [xb, xa];
    let i = 0;
    for (let j = cols.length - 1; i < j;) {
      const k = (i + j) >> 1;
      if ((cols[k] + cols[k + 1]) / 2 < lo) {
        i = k + 1;
      } else {
        j = k;
      }
    }
    for (; i + 1 < cols.length; i += 1) {
      const m = (cols[i] + cols[i + 1]) / 2;
      if (m >= hi) {
        break;
      }
      if (xa > m !== xb > m) {
        over[i].push(ya + ((yb - ya) * (m - xa)) / (xb - xa));
      }
    }
  }
  const out = [];
  let live = [];
  for (let i = 0; i + 1 < cols.length; i += 1) {
    const [x0, x1] = [cols[i], cols[i + 1]];
    if (x1 - x0 < 0.02) {
      continue;
    }
    const m = (x0 + x1) / 2;
    const ys = over[i].sort((a, b) => a - b);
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
function solidsOf(I, grain = 0.42) {
  return {
    box(W, s0, s1, y0, y1, o0, o1) {
      /* long steps on a wall that is nearly straight, short on a slant: no
       * step's corner stands more than 0.3 m off the wall */
      const lean = Math.min(Math.abs(W.d[0]), Math.abs(W.d[1]));
      const n = lean < 0.03 ? 1 : Math.max(1, Math.ceil(((s1 - s0) * lean) / grain));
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

/* What a flat roof is covered with. A big one is not always grey. */
export const deckOf = (R, b) => R.deck ?? (b.area > 320 ? ['ewGrey', 'ewGrey', 'ewStone', 'ewIvory'][Math.floor(seeded(b.id, 44) * 4)] : 'ewGrey');

/* WHAT STANDS ON A BIG FLAT ROOF: cooling units with their fans, skylights
 * and runs of duct, in rows along the building and clear of its edge. `I`
 * null is the view from further off, which has their bodies alone. */
export function topside(S, I, b, R, L, lid) {
  if (!L || b.area < 320 || L.b < 6 || R.faith || R.ruin || b.work === 'tank') {
    return;
  }
  const step = Math.max(9, Math.sqrt(b.area / 26));
  const [n, m] = [Math.floor((2 * L.a - 4) / step), Math.max(1, Math.floor((2 * L.b - 4) / step))];
  const F = (x, y) => [L.c[0] + L.u[0] * x - L.u[1] * y, L.c[1] + L.u[1] * x + L.u[0] * y];
  /* a school is lit from above, a store is cooled */
  const glassy = seeded(b.id, 45) < 0.4;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < m; j += 1) {
      const k = seeded(`${b.id}.${i}.${j}`, 46);
      if (k > 0.62) {
        continue;
      }
      const what = k < 0.1 ? 'duct' : glassy && j % 2 === 0 ? 'light' : 'unit';
      const [w, d, h] = { duct: [step * 0.46, 0.4, 0.8], light: [1.9, 1, 0.45], unit: [1.2 + k, 0.95, 1.3 + k * 0.6] }[what];
      const [x, y] = [(i + 0.5 - n / 2) * step, (j + 0.5 - m / 2) * step];
      const q = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([s, t]) => F(x + s, y + t));
      const free = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => F(x + s * (w + 1.4), y + t * (d + 1.4)));
      if (free.some((c) => !within(b.p, ...c) || (b.holes || []).some((o) => within(o, ...c)))) {
        continue;
      }
      const V = (c, up) => [c[0], lid + up, -c[1]];
      const top = lid + h;
      const body = what === 'light' ? 'ewWhite' : R.deck === 'ewIvory' ? 'ewGrey' : 'ewIvory';
      q.forEach((a, e) => S.quad(body, V(a, 0), V(q[(e + 1) % 4], 0), V(q[(e + 1) % 4], h), V(a, h)));
      S.quad(what === 'light' ? 'ewGlass' : body, ...q.map((c) => V(c, h)));
      if (!I) {
        continue;
      }
      if (what === 'unit') {
        /* its fans, and the grille on its long sides */
        for (const s of w > 1.5 ? [-0.5, 0.5] : [0]) {
          const f = Array.from({ length: 8 }, (_, e) => F(x + s * w + Math.cos(e * 0.7854) * 0.55, y + Math.sin(e * 0.7854) * 0.55));
          for (let e = 1; e < 7; e += 1) {
            S.tri('ewDark', V(f[0], h + 0.02), V(f[e], h + 0.02), V(f[e + 1], h + 0.02));
          }
        }
        for (const s of [-1, 1]) {
          S.quad('ewShade', ...[[s, 0.3], [-s, 0.3], [-s, 0.85], [s, 0.85]].map(([t, up]) => V(F(x + t * w * 0.8, y + s * (d + 0.02)), h * up)));
        }
      } else if (what === 'duct') {
        for (const s of [-1, 1]) {
          const f = [[-0.6, -0.6], [0.6, -0.6], [0.6, 0.6], [-0.6, 0.6]].map(([t, u]) => F(x + s * w + t, y + u));
          f.forEach((a, e) => S.quad(body, V(a, 0), V(f[(e + 1) % 4], 0), V(f[(e + 1) % 4], 1.2), V(a, 1.2)));
          S.quad(body, ...f.map((c) => V(c, 1.2)));
        }
      }
      for (const [x0, y0, x1, y1] of boxesOf(q, [], 1.5)) {
        I.hidden(x0, lid, -y1, x1, what === 'duct' ? lid + 1 : top, -y0, 'wall', 'roof');
      }
    }
  }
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

const same = (a, b) => a[0] === b[0] && a[1] === b[1];

/* A ring and its courtyards as one line, each court joined on by a cut
 * there and back: the shortest that crosses no wall. */
function bridged(ring, holes) {
  let p = [...ring];
  const side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const meets = (a, b, c, d) => !same(a, c) && !same(a, d) && !same(b, c) && !same(b, d) && side(a, b, c) > 0 !== side(a, b, d) > 0 && side(c, d, a) > 0 !== side(c, d, b) > 0;
  const crossed = (r, a, b) => r.some((c, i) => meets(a, b, c, r[(i + 1) % r.length]));
  const inmost = (h) => Math.max(...h.map((q) => q[0]));
  const todo = [...holes].sort((a, b) => inmost(b) - inmost(a));
  todo.forEach((hole, n) => {
    /* the courts run the other way round from the walls */
    const h = areaOf(hole) > 0 ? [...hole].reverse() : hole;
    const pairs = h.flatMap((a, i) => p.map((b, k) => [Math.hypot(a[0] - b[0], a[1] - b[1]), i, k])).sort((a, b) => a[0] - b[0]);
    const cut = pairs.find(([, i, k]) => !crossed(p, h[i], p[k]) && !todo.slice(n).some((q) => crossed(q, h[i], p[k])));
    if (cut) {
      const [, i, k] = cut;
      p = [...p.slice(0, k + 1), ...h.slice(i), ...h.slice(0, i + 1), ...p.slice(k)];
    }
  });
  return p;
}

/* A footprint as triangles (ear clipping). A roof made of strips has a seam
 * at every step, and the pen finds each one. */
export function earsOf(ring, holes = []) {
  const p = bridged(ring, holes);
  const out = [];
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let guard = p.length * p.length; p.length > 3 && guard > 0; guard -= 1) {
    let cut = -1;
    for (let i = 0; i < p.length && cut < 0; i += 1) {
      const a = p[(i + p.length - 1) % p.length];
      const b = p[i];
      const c = p[(i + 1) % p.length];
      if (cross(a, b, c) > 1e-6 && !p.some((q) => !same(q, a) && !same(q, b) && !same(q, c) && cross(a, b, q) >= 0 && cross(b, c, q) >= 0 && cross(c, a, q) >= 0)) {
        cut = i;
        out.push([a, b, c]);
      }
    }
    if (cut < 0) {
      /* a line that crosses itself: drop the flattest corner and go on */
      cut = p.reduce((m, b, i) => (Math.abs(cross(p[(i + p.length - 1) % p.length], b, p[(i + 1) % p.length])) < Math.abs(cross(p[(m + p.length - 1) % p.length], p[m], p[(m + 1) % p.length])) ? i : m), 0);
    }
    p.splice(cut, 1);
  }
  if (p.length === 3) {
    out.push(p);
  }
  return out;
}

/* The smallest box round a footprint, on the lay of one of its own walls:
 * { c: middle, u: its long way, a, b: half sizes, fill: how much is house }. */
export function lieOf(p, area) {
  let best = null;
  for (let i = 0; i < p.length; i += 1) {
    const q = p[(i + 1) % p.length];
    const l = Math.hypot(q[0] - p[i][0], q[1] - p[i][1]);
    if (l < 1) {
      continue;
    }
    const u = [(q[0] - p[i][0]) / l, (q[1] - p[i][1]) / l];
    const s = p.map(([x, y]) => x * u[0] + y * u[1]);
    const t = p.map(([x, y]) => y * u[0] - x * u[1]);
    const [s0, s1, t0, t1] = [Math.min(...s), Math.max(...s), Math.min(...t), Math.max(...t)];
    const size = (s1 - s0) * (t1 - t0);
    if (!best || size < best.size) {
      const [ms, mt] = [(s0 + s1) / 2, (t0 + t1) / 2];
      best = { size, c: [ms * u[0] - mt * u[1], ms * u[1] + mt * u[0]], u, a: (s1 - s0) / 2, b: (t1 - t0) / 2 };
    }
  }
  if (!best) {
    return null;
  }
  if (best.b > best.a) {
    best = { ...best, u: [-best.u[1], best.u[0]], a: best.b, b: best.a };
  }
  best.fill = area / best.size;
  return best;
}

/*
 * A house as the wings it is built of, the largest first, each a box as
 * lieOf has it and with a roof of its own: one for a plain house, two for an
 * L. A wing runs away from the one it joins, and its far end (`joined`, the
 * end that u points to) is let in under that one's slope. Null for what has
 * no square corners.
 */
export function wings(b, gabled) {
  const L = lieOf(b.p, b.area);
  if (!L || L.fill > 0.86) {
    return L && [L];
  }
  if (b.p.length > 40 || b.area > 1600) {
    return null;
  }
  const q = b.p.map(([x, y]) => [(x - L.c[0]) * L.u[0] + (y - L.c[1]) * L.u[1], (y - L.c[1]) * L.u[0] - (x - L.c[0]) * L.u[1]]);
  /* a round one and a crooked one have no wings: three walls in four are square */
  let [square, round] = [0, 0];
  q.forEach(([x, y], i) => {
    const [x1, y1] = q[(i + 1) % q.length];
    const l = Math.hypot(x1 - x, y1 - y);
    round += l;
    square += Math.min(Math.abs(x1 - x), Math.abs(y1 - y)) < l * 0.2 ? l : 0;
  });
  if (square < round * 0.75) {
    return null;
  }
  /* where its walls stand, each way, and those that nearly line up as one */
  const [xs, ys] = [0, 1].map((k) => {
    const out = [];
    for (const v of q.map((r) => r[k]).sort((m, n) => m - n)) {
      const last = out[out.length - 1];
      if (last && v - last[0] < 0.8) {
        last.push(v);
      } else {
        out.push([v]);
      }
    }
    return out.map((l) => (l[0] + l[l.length - 1]) / 2);
  });
  const [n, m] = [xs.length - 1, ys.length - 1];
  if (n > 14 || m > 14) {
    return null;
  }
  const cells = xs.slice(1).map((x, i) => ys.slice(1).map((y, j) => ({ on: within(q, (x + xs[i]) / 2, (y + ys[j]) / 2), of: -1, size: (x - xs[i]) * (y - ys[j]) })));
  const out = [];
  let had = 0;
  while (out.length < 6) {
    let best = null;
    for (let i = 0; i < n; i += 1) {
      for (let j = 0; j < m; j += 1) {
        /* a box from here that has house in all of it and none taken */
        for (let e = m, i1 = i; i1 < n && e > j; i1 += 1) {
          let j1 = j;
          while (j1 < e && cells[i1][j1].on && cells[i1][j1].of < 0) {
            j1 += 1;
          }
          e = j1;
          const [w, d] = [xs[i1 + 1] - xs[i], e > j ? ys[e] - ys[j] : 0];
          if (Math.min(w, d) > 1.6 && (!best || w * d > best.size)) {
            best = { i, j, i1: i1 + 1, j1: e, size: w * d };
          }
        }
      }
    }
    if (!best || best.size < b.area * 0.04) {
      break;
    }
    const { i, j, i1, j1 } = best;
    const box = [xs[i], ys[j], xs[i1], ys[j1]];
    let way = box[2] - box[0] >= box[3] - box[1] ? 0 : 1;
    let sign = 1;
    let joined = false;
    /* the side it has most in common with one that is there already */
    let most = 1;
    for (let s = 0; s < 4; s += 1) {
      const [k, up] = [s >> 1, s & 1];
      const at = [up ? i1 : i - 1, up ? j1 : j - 1][k];
      const share = new Map();
      for (let t = k ? i : j; at >= 0 && at < (k ? m : n) && t < (k ? i1 : j1); t += 1) {
        const { of } = k ? cells[t][at] : cells[at][t];
        share.set(of, (share.get(of) || 0) + (k ? xs[t + 1] - xs[t] : ys[t + 1] - ys[t]));
      }
      for (const [of, long] of share) {
        if (of >= 0 && long > most) {
          [most, way, sign, joined] = [long, k, up ? 1 : -1, true];
          const o = out[of];
          const half = (box[(1 - k) + 2] - box[1 - k]) / 2;
          const into = o.way === k ? (gabled ? 0.1 : Math.min(half, o.half)) : Math.min(half, o.half) + 0.1;
          best.into = into;
        }
      }
    }
    if (joined) {
      box[sign > 0 ? way + 2 : way] += sign * best.into;
    }
    for (let x = i; x < i1; x += 1) {
      for (let y = j; y < j1; y += 1) {
        cells[x][y].of = out.length;
      }
    }
    had += best.size;
    const [x, y] = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
    const u = way ? [-L.u[1] * sign, L.u[0] * sign] : [L.u[0] * sign, L.u[1] * sign];
    const half = (box[(1 - way) + 2] - box[1 - way]) / 2;
    out.push({ c: [L.c[0] + x * L.u[0] - y * L.u[1], L.c[1] + x * L.u[1] + y * L.u[0]], u, a: (box[way + 2] - box[way]) / 2, b: half, way, half, joined });
  }
  /* a porch or a bay that no ridge covers has a lid at the eaves (anyRoof) */
  out.gaps = had < b.area * 0.97;
  return had > b.area * 0.8 && had < b.area * 1.08 ? out : null;
}

/* The middle and the reach of an outline that is a circle, or no reach. The
 * middle of its box, because a map puts more corners on one side of it. */
export function roundOf(b) {
  const c = [(b.box[0] + b.box[2]) / 2, (b.box[1] + b.box[3]) / 2];
  const rs = b.p.map((q) => Math.hypot(q[0] - c[0], q[1] - c[1]));
  const rad = Math.min(...rs);
  return { c, rad: b.p.length > 7 && Math.max(...rs) < rad * 1.2 ? rad : 0 };
}

/*
 * A roof for a footprint that lies any way it likes: hipped or gabled over
 * one built of boxes, a ridge to each wing, and for the rest a slope in from
 * every wall to a flat top. A flat one is a deck to land on.
 */
function anyRoof(S, I, b, R, H, step) {
  const lid = H - 0.3;
  const { holes = [] } = b;
  const ring = (p, y, m, courts = holes) => {
    for (const [q0, q1, q2] of earsOf(p, courts)) {
      S.tri(m, [q0[0], y, -q0[1]], [q1[0], y, -q1[1]], [q2[0], y, -q2[1]]);
    }
  };
  const cover = R.cover ?? 'ewIronRoof';
  /* a round tower wears a dome, taller than it is wide */
  if (b.p.length > 7 && R.dome && !holes.length) {
    const { c, rad } = roundOf(b);
    if (rad > 1.5) {
      const rise = R.rise ?? rad * 1.35;
      ring(b.p, lid, R.trim);
      const at = (k, j) => {
        const t = (j / 7) * 1.42;
        const a = (k / 16) * 6.28319;
        const o = rad * Math.cos(t) ** 0.8;
        return [c[0] + Math.cos(a) * o, lid + rise * Math.sin(t), -(c[1] + Math.sin(a) * o)];
      };
      for (let j = 0; j < 7; j += 1) {
        for (let k = 0; k < 16; k += 1) {
          S.quad(R.dome, at(k, j), at(k + 1, j), at(k + 1, j + 1), at(k, j + 1));
        }
        const t = ((j + 0.5) / 7) * 1.42;
        const o = rad * Math.cos(t) ** 0.8;
        for (const [w, d] of [[0.92, 0.38], [0.707, 0.707], [0.38, 0.92]]) {
          I.hidden(c[0] - o * w, at(0, j)[1], -c[1] - o * d, c[0] + o * w, at(0, j + 1)[1], -c[1] + o * d, 'wall', 'dome');
        }
      }
      const top = lid + rise * 0.98;
      const tip = Math.min(rad, 5);
      I.cyl(R.dome, [c[0], top, -c[1]], [c[0], top + tip * 0.5, -c[1]], tip * 0.16, 8, tip * 0.1);
      I.cap('ewIron', [c[0], top, -c[1]], [c[0], top + tip * 0.9, -c[1]], 0.08, { kind: 'pole', name: 'finial' });
      return;
    }
  }
  if (R.roof === 'flat') {
    ring(b.p, lid, deckOf(R, b));
    const L = lieOf(b.p, b.area);
    if (!b.far) {
      topside(S, I, b, R, L, lid);
    }
    /* the box the lift or the tank lives in */
    if (L && L.fill > 0.7 && L.b > 4 && H > 8 && !b.far && !holes.length) {
      const w = Math.min(2.6, L.b * 0.4);
      const k = seeded(b.id, 41) < 0.5 ? 0.4 : -0.4;
      const [x, y] = [L.c[0] + L.u[0] * L.a * k, L.c[1] + L.u[1] * L.a * k];
      I.box('ewGrey', x - w, lid, -y - w, x + w, lid + 2.5, -y + w);
    }
    return;
  }
  if (holes.length) {
    ring(b.p, lid, cover);
    return;
  }
  if (R.belfry) {
    /* a spire: every wall of the tower drawn in to one point */
    const c = [b.p.reduce((t, q) => t + q[0], 0) / b.p.length, b.p.reduce((t, q) => t + q[1], 0) / b.p.length];
    const h = (Math.sqrt(b.area) / 2) * R.pitch;
    const at = (q, k) => [c[0] + (q[0] - c[0]) * k, c[1] + (q[1] - c[1]) * k];
    b.p.forEach((q, i) => {
      const [u, v] = [at(q, 1.05), at(b.p[(i + 1) % b.p.length], 1.05)];
      S.tri(cover, [u[0], lid, -u[1]], [v[0], lid, -v[1]], [c[0], lid + h, -c[1]]);
    });
    ring(b.p.map((q) => at(q, 1.05)), lid, R.trim);
    const n = Math.max(2, Math.min(8, Math.round(h / 2)));
    for (let i = 0; i < n; i += 1) {
      const box = b.p.map((q) => at(q, (1 - (i + 0.5) / n) * 0.9));
      const [xs, ys] = [box.map((q) => q[0]), box.map((q) => q[1])];
      I.hidden(Math.min(...xs), lid + (h * i) / n, -Math.max(...ys), Math.max(...xs), lid + (h * (i + 1)) / n, -Math.min(...ys), 'wall', 'roof');
    }
    return;
  }
  const L = lieOf(b.p, b.area);
  const slope = R.pitch ?? 0.5;
  const e = R.eaves ?? 0.4;
  const V = (o, x, y, z) => [o.c[0] + o.u[0] * x - o.u[1] * z, y, -(o.c[1] + o.u[1] * x + o.u[0] * z)];
  const gabled = R.gabled ?? seeded(b.id, 43) < 0.45;
  const all = wings(b, gabled);
  if (all?.gaps) {
    ring(b.p, lid, cover);
  }
  for (const W of all || []) {
    const [A, B] = [W.a + e, W.b + e];
    /* a wing let in under another's slope has no eaves at that end */
    const A1 = W.joined ? W.a : A;
    const h = Math.min(6.5, B * slope);
    const top = lid + h;
    const inset = gabled ? 0 : Math.min(B, W.joined ? 2 * W.a : A);
    const y = lid - e * slope;
    const q = [V(W, -A, y, -B), V(W, A1, y, -B), V(W, A1, y, B), V(W, -A, y, B)];
    const [r0, r1] = [V(W, inset - A, top, 0), V(W, W.joined ? A1 : A - inset, top, 0)];
    S.quad(cover, q[0], q[1], r1, r0);
    S.quad(cover, q[2], q[3], r0, r1);
    const t = lid + W.b * (h / B);
    if (gabled) {
      S.tri(R.wall, V(W, -W.a, lid, W.b), V(W, -W.a, lid, -W.b), V(W, -W.a, t, 0));
    } else {
      S.tri(cover, q[3], q[0], r0);
    }
    if (W.joined || !gabled) {
      S.tri(cover, q[1], q[2], r1);
    } else {
      S.tri(R.wall, V(W, W.a, lid, -W.b), V(W, W.a, lid, W.b), V(W, W.a, t, 0));
    }
    /* its underside, which a quad under the eaves sees */
    S.quad('ewShade', q[3], q[2], q[1], q[0]);
    const n = Math.max(1, Math.round(h / 0.8));
    for (let i = 0; i < n; i += 1) {
      const k = 1 - (i + 0.5) / n;
      const x = gabled ? W.a : Math.min(W.a, A - inset * (1 - k));
      const x1 = W.joined ? W.a : x;
      const p = [[-x, -W.b * k], [x1, -W.b * k], [x1, W.b * k], [-x, W.b * k]].map(([s, z]) => {
        const v = V(W, s, 0, z);
        return [v[0], -v[2]];
      });
      for (const [x0, y0, x2, y1] of boxesOf(p, [], Math.max(step, 0.9))) {
        I.hidden(x0, lid + (h * i) / n, -y1, x2, lid + (h * (i + 1)) / n, -y0, 'wall', 'roof');
      }
    }
  }
  if (all) {
    return;
  }
  /* in from every wall, along the middle of each corner */
  const d = Math.min(3.2, (L ? L.b : 3) * 0.45);
  const p = b.p;
  const inner = p.map((v, i) => {
    const a = p[(i + p.length - 1) % p.length];
    const c = p[(i + 1) % p.length];
    const la = Math.hypot(v[0] - a[0], v[1] - a[1]) || 1;
    const lc = Math.hypot(c[0] - v[0], c[1] - v[1]) || 1;
    const na = [-(v[1] - a[1]) / la, (v[0] - a[0]) / la];
    const nc = [-(c[1] - v[1]) / lc, (c[0] - v[0]) / lc];
    const m = [na[0] + nc[0], na[1] + nc[1]];
    const k = d / Math.max(0.7, (m[0] * m[0] + m[1] * m[1]) / 2);
    return [v[0] + m[0] * k, v[1] + m[1] * k];
  });
  if (areaOf(inner) < b.area * 0.12 || inner.some((v) => !within(p, ...v))) {
    ring(p, lid, cover);
    return;
  }
  const h = d * slope;
  p.forEach((v, i) => {
    const j = (i + 1) % p.length;
    S.quad(cover, [v[0], lid, -v[1]], [p[j][0], lid, -p[j][1]], [inner[j][0], lid + h, -inner[j][1]], [inner[i][0], lid + h, -inner[i][1]]);
  });
  ring(inner, lid + h, cover, []);
  for (const [x0, y0, x1, y1] of boxesOf(inner, [], Math.max(step, 0.6))) {
    I.hidden(x0, lid, -y1, x1, lid + h, -y0, 'wall', 'roof');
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
const CELL = 24;
const cellAt = (x, y) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`;
/* What stands in each 24 m of a live place, so a wall asks its own streets
 * and not the town. */
function gridOf(list, boxOf) {
  const g = new Map();
  for (const o of list) {
    const [x0, y0, x1, y1] = boxOf(o);
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i += 1) {
      for (let j = Math.floor(y0 / CELL); j <= Math.floor(y1 / CELL); j += 1) {
        const k = `${i},${j}`;
        if (!g.has(k)) {
          g.set(k, []);
        }
        g.get(k).push(o);
      }
    }
  }
  return (x, y) => g.get(cellAt(x, y)) || NOBODY;
}
const NOBODY = [];
const boxOfRing = (p) => [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))];

/* A long wall in pieces, where a neighbour stands against some of it: the
 * ends of each, from 0 to 1. Asked of three points and called one thing, a
 * wall forty metres long was blank for a house against half of it. */
function piecesOf(b, p, q, near) {
  const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
  if (len < 9) {
    return WHOLE;
  }
  const n = [(q[1] - p[1]) / len, -(q[0] - p[0]) / len];
  const k = Math.min(16, Math.round(len / 2.5));
  const hid = Array.from({ length: k }, (_, i) => {
    const t = (i + 0.5) / k;
    return [0.4, 1.2, 2.2].some((d) => {
      const [x, y] = [p[0] + (q[0] - p[0]) * t + n[0] * d, p[1] + (q[1] - p[1]) * t + n[1] * d];
      return near(x, y).some((o) => o !== b && x > o.box[0] && x < o.box[2] && y > o.box[1] && y < o.box[3] && within(o.p, x, y) && o.y < b.y + 1 && o.y + o.H > b.y + 0.5);
    });
  });
  const cuts = [0];
  for (let i = 1; i < k; i += 1) {
    const at = i / k;
    /* a piece worth a window, and room for one on the rest of it */
    if (hid[i] !== hid[i - 1] && (at - cuts[cuts.length - 1]) * len > 4 && (1 - at) * len > 4) {
      cuts.push(at);
    }
  }
  return cuts.length > 1 ? cuts.map((t, i) => [t, cuts[i + 1] ?? 1]) : WHOLE;
}
const WHOLE = [[0, 1]];

function facing(b, p, q, near, roads, steps) {
  const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const n = [(q[1] - p[1]) / len, -(q[0] - p[0]) / len];
  let party = 0;
  let nb = 0;
  let street = 0;
  for (const t of [0.2, 0.5, 0.8]) {
    const m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    for (const d of steps) {
      const x = m[0] + n[0] * d;
      const y = m[1] + n[1] * d;
      const hit = near(x, y).find((o) => o !== b && x > o.box[0] && x < o.box[2] && y > o.box[1] && y < o.box[3] && within(o.p, x, y) && o.y < b.y + b.H - 0.5 && o.y + o.H > b.y + 0.5 && !(o.holes || []).some((h) => within(h, x, y)));
      if (hit) {
        /* a part that starts higher up covers nothing at the foot */
        if (d < 2.5 && hit.y < b.y + 1) {
          party += 1;
          nb = Math.max(nb, hit.H + hit.y - b.y);
        }
        break;
      }
      if (roads(x, y).some((a) => inArea(a, x, y))) {
        street += 1;
        break;
      }
    }
  }
  return { len, dir: COMPASS[(Math.round(Math.atan2(n[1], n[0]) / (Math.PI / 4)) + 8) % 8], kind: party >= 2 ? 'party' : street >= 2 ? 'street' : 'back', nb };
}

/* Everything fn draws and makes solid, raised by y: a building is laid out
 * on the level and stood where the ground is. */
function lifted(S, I, y, fn) {
  if (!y) {
    fn();
    return;
  }
  const had = new Map([...S.bins.values()].map((b) => [b, b.pos.length]));
  const [np, nc, nb] = [I.P.list.length, I.cyls.length, I.balls.length];
  fn();
  for (const b of S.bins.values()) {
    for (let k = (had.get(b) ?? 0) + 1; k < b.pos.length; k += 3) {
      b.pos[k] += y;
    }
  }
  for (const p of I.P.list.slice(np)) {
    for (const v of p.t === 'box' ? [p.lo, p.hi] : [p.a, p.b]) {
      v[1] += y;
    }
  }
  for (const c of I.cyls.slice(nc)) {
    c.a = [c.a[0], c.a[1] + y, c.a[2]];
    c.b = [c.b[0], c.b[1] + y, c.b[2]];
  }
  for (const b of I.balls.slice(nb)) {
    b.y += y;
    if (b.crown) {
      b.crown = [b.crown[0], b.crown[1] + y, b.crown[2]];
    }
  }
}

/*
 * Where a building's ground floor is on a slope: level with the street at
 * the middle of its longest street wall, no more than a knee under its
 * highest one, or a door there is half in the ground, and never more than
 * BURIED under the ground at its back. Under it, down to the lowest ground it touches
 * (`foot`, from the floor), it stands on a wall of stone.
 */
const BURIED = 3;
const KNEE = 0.6;
function footing(b, land, roads) {
  const G = b.p.map((p) => land.at(...p));
  let high = -Infinity;
  let [long, y] = [0, G.reduce((t, g) => t + g, 0) / G.length];
  b.p.forEach((p, i) => {
    const q = b.p[(i + 1) % b.p.length];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const n = [(q[1] - p[1]) / l, -(q[0] - p[0]) / l];
    if (l > 4 && [2, 4.5, 7.5, 11].some((d) => {
      const [x, z] = [m[0] + n[0] * d, m[1] + n[1] * d];
      return roads(x, z).some((a) => inArea(a, x, z));
    })) {
      high = Math.max(high, land.at(...m));
      if (l > long) {
        [long, y] = [l, land.at(...m)];
      }
    }
  });
  b.y = Math.max(y, high - KNEE, Math.max(...G) - BURIED);
  b.foot = Math.min(0, Math.min(...G) - b.y);
}

/* Where along a front this long a porch over part of it is. */
function partOf({ part = 1, left }, len) {
  const w = Math.max(3.4, len * part);
  return part === 1 || w > len * 0.85 ? {} : left ? { from: 0, to: w } : { from: len - w, to: len };
}

/*
 * The place. `looks` is the district's recipes by building id. Returns the
 * drawing (sheet S), the builder's list (I) and what a check wants to know.
 * `only(x, z)` keeps the buildings, trees and lamps whose middle it says yes
 * to; the rest are still there to be looked at (facing). Null where it has
 * more than `place.most` triangles in it.
 */
export function layout(place, looks, only = null) {
  const I = new Pole();
  const S = new Sheet();
  S.apart = Boolean(place.live);
  S.coarse = Boolean(place.coarse);
  const rough = place.rough ?? 1;
  /* a square of the streamed world files all it has under one name */
  const chunkName = place.chunk ?? chunkBy;
  const nearName = place.fine ?? nearBy;
  const solids = solidsOf(I, place.live ? 0.8 * rough : 0.42);
  const book = place.live ? bookFor(place) : westEnd;
  const mix = place.live ? treesOf(place.at, place.high) : null;
  const snowy = place.live && place.snow != null;
  const all = place.buildings.map((b) => {
    const area = Math.abs(areaOf(b.p));
    const R = looks[b.id] ?? book(b, area);
    if (b.wide) {
      /* in a crowded square a tower's windows are fewer and wider */
      R.floors = R.floors.map((f) => (f.rep ? { ...f, pil: null, rep: f.rep.map((x) => ({ ...x, w: (x.w ?? 3) * b.wide, holes: (x.holes ?? []).map((h) => (h.fill ? h : { ...h, w: h.w * b.wide, x: (h.x ?? 0) * b.wide })) })) } : f));
    }
    const xs = b.p.map((p) => p[0]);
    const ys = b.p.map((p) => p[1]);
    return {
      ...b, area, R, y: 0, foot: 0, known: Boolean(looks[b.id]), H: R.floors.reduce((t, f) => t + f.h, 0),
      box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
    };
  });
  const near = place.live ? gridOf(all, (o) => o.box) : () => all;
  const roads = place.live ? gridOf(place.road, (a) => boxOfRing(a[0])) : () => place.road;
  const steps = place.live ? [0.4, 1.2, 2.2, 3.2, 4.5, 6, 7.5, 9, 11, 13.5, 16] : [0.4, 1.2, 2.2, 3.2, 4.5, 6, 7.5, 9];
  const { land } = place;
  if (land) {
    all.forEach((b) => footing(b, land, roads));
  }
  /* the parts of a tower that begin above the ground: from the ground under
   * the middle, so they stay one on the other */
  for (const b of all) {
    if (b.low) {
      b.y = b.low + (land ? land.at((b.box[0] + b.box[2]) / 2, (b.box[1] + b.box[3]) / 2) : 0);
      b.foot = 0;
    }
  }
  for (const b of all) {
    lifted(S, I, b.y, () => build(b));
    /* more than there is room for already: it is to be made again, so the
     * rest of it is not made now */
    if (place.most && S.laid() > place.most) {
      return null;
    }
  }
  function build(b) {
    const { R, H } = b;
    const step = !place.live ? STEP : (b.far ? 1.2 : 0.5) * rough;
    const cx = (b.box[0] + b.box[2]) / 2;
    const cz = -(b.box[1] + b.box[3]) / 2;
    if (only && !only(cx, cz)) {
      return;
    }
    S.chunk = chunkName(cx, cz);
    const layers = [];
    const loops = [b.p, ...(b.holes || []).map((h) => (areaOf(h) > 0 ? [...h].reverse() : h))];
    const walls = loops.flatMap((loop) => loop.flatMap((p, i) => {
      const q = loop[(i + 1) % loop.length];
      const at = (t) => (t === 0 ? p : t === 1 ? q : [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      return place.live && !R.work && !R.asis ? piecesOf(b, p, q, near).map(([a, e]) => [at(a), at(e)]) : [[p, q]];
    }));
    walls.forEach(([p, q]) => {
      const f = facing(b, p, q, near, roads, steps);
      const from = b.home || b.front;
      if (from && f.kind !== 'party' && f.len > 0.4) {
        const out = ((p[1] - q[1]) * from[0] + (q[0] - p[0]) * from[1]) / f.len;
        /* a shop on a corner has a window on both its streets */
        f.kind = f.len > 2.5 && (out > 0.85 || (b.front && f.kind === 'street')) ? 'street' : 'side';
      }
      if (f.len < 0.4) {
        return;
      }
      const W = new Wall(S, [p[0], -p[1]], [q[0], -q[1]]);
      S.near = nearName((p[0] + q[0]) / 2, -(p[1] + q[1]) / 2);
      if (b.foot < -0.05) {
        const ends = [land.at(...p) - b.y, land.at(...q) - b.y];
        /* where the ground falls a storey or more away there are rooms
         * down there, and they have windows */
        const n = f.kind === 'party' || f.len < 2 ? 0 : Math.max(0, Math.floor((-0.4 - Math.max(...ends)) / 3));
        S.keep = true;
        W.rect('ewStone', 0, f.len, Math.min(...ends) - 0.6, n ? -3 * n : 0.01);
        S.keep = false;
        if (n) {
          const r = plain(R, true);
          const st = r.floors[Math.min(1, r.floors.length - 1)];
          const down = { ...r, from: -3 * n, parapet: null, floors: Array.from({ length: n }, () => ({ ...st, h: 3 })) };
          S.lod = 'ff';
          S.keep = Boolean(b.far);
          front(W, down, NONE);
          S.lod = 'mm';
          S.keep = false;
          if (!b.far) {
            front(W, down, NONE);
          }
          S.lod = '';
        }
      }
      if (f.kind === 'party') {
        /* a gate has its great door whatever leans on it (books.js, `iwan`) */
        const gate = R.proud && f.nb < H - 3;
        if (place.live && !gate) {
          /* a neighbour near enough to hide this wall need not touch it, or
           * stand along all of it: left out, a street could be seen through
           * the house. Two triangles, and unseen where they do touch. */
          W.rect(R.wall, 0, f.len, 0, Math.min(H, Math.max(0, f.nb - 0.4)));
        }
        if (place.live && f.nb < H - 3) {
          /* what stands clear of a lower neighbour has its windows too */
          let from = 0;
          let k = 0;
          while (!gate && k < R.floors.length - 1 && from + 0.5 < f.nb) {
            from += R.floors[k].h;
            k += 1;
          }
          const r = plain(R, place.live);
          if (!gate) {
            W.rect(R.wall, 0, f.len, Math.max(0, f.nb - 0.4), from);
          }
          const up = { ...r, from, floors: r.floors.slice(k), parapet: null };
          S.lod = 'ff';
          S.keep = b.far;
          front(W, up, NONE);
          S.lod = b.far ? '' : 'mm';
          S.keep = false;
          if (!b.far) {
            front(W, up, NONE);
          }
          S.lod = '';
        } else if (f.nb < H - 0.05) {
          W.rect(R.wall, 0, f.len, Math.max(0, f.nb - 0.4), H);
        }
        W.block(R.trim, 0, f.len, H, H + 0.3, -0.3, 0);
        solids.box(W, 0, f.len, H - 0.32, H + 0.3, -0.3, 0);
        return;
      }
      let r = f.kind === 'street' ? { ...R, ...(R.faces?.[f.dir] ?? {}) } : R.round ? { ...R, ...R.round } : plain(R, place.live);
      if (f.kind === 'street' && R.porch) {
        r = { ...r, verandah: f.len > 4.5 ? { ...R.porch, ...partOf(R.porch, f.len) } : null };
      }
      if (f.kind === 'street' && r.sign && f.len < 4) {
        r = { ...r, sign: null };
      }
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
      S.keep = Boolean(b.far);
      front(W, r, b.far && rough === 1 ? solids : NONE);
      S.keep = false;
      if (b.far) {
        S.lod = '';
        return;
      }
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
    if (b.low) {
      /* it stands clear of the ground, and is seen from under */
      for (const [q0, q1, q2] of earsOf(b.p, b.holes)) {
        S.tri(R.under ?? 'ewShade', [q0[0], 0, -q0[1]], [q2[0], 0, -q2[1]], [q1[0], 0, -q1[1]]);
      }
    }
    /* the body: one box set where nothing is cut, one a storey where it is */
    const ys = [...new Set([0, H - 0.3, ...layers.flatMap((l) => [l.y0, Math.min(l.y1, H - 0.3)])])].sort((x, y) => x - y);
    for (let k = 0; k + 1 < ys.length; k += 1) {
      const cuts = layers.filter((l) => l.y0 < ys[k + 1] - 0.01 && l.y1 > ys[k] + 0.01).map((l) => l.r);
      for (const [x0, y0, x1, y1] of boxesOf(b.p, cuts, step, b.holes)) {
        I.hidden(x0, k || b.low ? ys[k] : b.foot - 0.5, -y1, x1, ys[k + 1], -y0, 'wall', b.id);
      }
    }
    if (place.live) {
      anyRoof(S, I, b, R, H, step);
    } else {
      roof(S, I, b, R, H);
    }
    if (R.stack) {
      const [x, z] = [cx, cz];
      const { h, r, m } = R.stack;
      I.cyl(m, [x, 0, z], [x, h * 0.84, z], r * 1.2, 12, r * 0.84);
      I.cyl('ewSignRed', [x, h * 0.84, z], [x, h, z], r * 0.84, 12, r * 0.8);
      I.hidden(x - r * 0.8, H - 1, z - r * 0.8, x + r * 0.8, h, z + r * 0.8, 'wall', 'chimney');
    }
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
  yards();
  /* fences, sheds and pools, a street or two round the start */
  function yards() {
    const reach = place.yards ?? 0;
    const near2 = (x, y) => Math.hypot(x - (place.spawn?.x ?? 0), y - (place.spawn?.y ?? 0)) < reach;
    for (const f of place.fences ?? []) {
      const l = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
      if (!near2(...f.a)) {
        continue;
      }
      const n = land ? Math.ceil(l / 5) : 1;
      for (let i = 0; i < n; i += 1) {
        const at = (k) => [f.a[0] + ((f.b[0] - f.a[0]) * k) / n, f.a[1] + ((f.b[1] - f.a[1]) * k) / n];
        const [p, q] = [at(i), at(i + 1)];
        const y = land ? (land.at(...p) + land.at(...q)) / 2 : 0;
        const drop = land ? Math.abs(land.at(...p) - land.at(...q)) / 2 + 0.3 : 0;
        S.chunk = chunkName(p[0], -p[1]);
        lifted(S, I, y, () => {
          const W = new Wall(S, [p[0], -p[1]], [q[0], -q[1]]);
          const t = f.m === 'ewLeafDeep' ? 0.35 : 0.06;
          W.block(f.m, 0, l / n, -drop, f.h, -t, t);
          solids.box(W, 0, l / n, -drop, f.h, -t, t);
        });
      }
    }
    for (const s of place.sheds ?? []) {
      if (near2(...s.p[0])) {
        S.chunk = chunkName(s.p[0][0], -s.p[0][1]);
        const y = land ? Math.min(...s.p.map((p) => land.at(...p))) : 0;
        lifted(S, I, y, () => {
          s.p.forEach((p, i) => {
            const q = s.p[(i + 1) % 4];
            const W = new Wall(S, [p[0], -p[1]], [q[0], -q[1]]);
            W.rect(s.m, 0, W.len, 0, 2.3);
            if (i === 0) {
              W.rect('ewDark', W.len / 2 - 0.5, W.len / 2 + 0.5, 0.05, 1.9, 0.03);
            }
          });
          const V = (p, h) => [p[0], h, -p[1]];
          const [a, b, c, d] = s.p;
          S.quad('ewIronRoof', V(a, 2.25), V(b, 2.25), V(c, 2.6), V(d, 2.6));
          S.quad(s.m, V(c, 2.2), V(d, 2.2), V(d, 2.6), V(c, 2.6));
          for (const [x0, y0, x1, y1] of boxesOf(s.p, [], 0.6)) {
            I.hidden(x0, 0, -y1, x1, 2.4, -y0, 'wall', 'shed');
          }
        });
      }
    }
  }
  const r = rng(6160);
  const clear = (x, y) => !all.some((o) => x > o.box[0] - 0.8 && x < o.box[2] + 0.8 && y > o.box[1] - 0.8 && y < o.box[3] + 0.8 && within(o.p, x, y));
  if (place.live) {
    /* the last building's name is not the trees' when there is no building */
    S.chunk = chunkName(0, 0);
    S.lod = '';
  }
  for (const [x, y, , high] of place.trees) {
    /* its size is drawn from the run of numbers either way */
    const size = clear(x, y) ? (high ? Math.max(3.6, Math.min(34, high * 1.12)) : only && place.live ? (6.5 + 4 * seeded(`${Math.round(x * 9)}.${Math.round(y * 9)}`, 3)) * (place.tall ?? 1) : r.range(6.5, 10.5)) : 0;
    lifted(S, I, land ? land.at(x, y) : 0, () => {
      if (size && mix) {
        if (mix.length && (!only || only(x, -y))) {
          grow(S, I, x, -y, size, only ? rng(Math.round(x * 97 + y * 31) >>> 0) : r, mix, snowy && (land ? land.at(x, y) : 0) + place.sea > place.snow, place.thick);
        }
      } else if (size && (!only || only(x, -y))) {
        plane(I, x, -y, size, only ? rng(Math.round(x * 97 + y * 31) >>> 0) : r);
      }
    });
  }
  for (const [x, y] of place.lamps) {
    if (clear(x, y) && (!only || only(x, -y))) {
      lifted(S, I, land ? land.at(x, y) : 0, () => lamp(S, I, x, -y));
    }
  }
  return { S, I, buildings: all };
}

/* The cell a front's fine work is filed under: glazing bars, balusters,
 * lace. Drawn within a street or so of the camera and nowhere else, which
 * is what lets a whole district have it (nearCull, ../sqbando/draw.js). */
const NEAR = 44;
export function nearBy(x, z) {
  return `nn${Math.floor((x + 660) / NEAR)}_${Math.floor((z + 660) / NEAR)}`;
}

/* Cells small enough to cull and few enough to batch. */
export function chunkBy(x, z) {
  const c = (v) => Math.min(5, Math.max(0, Math.floor((v + 330) / 110)));
  return `ew${c(x)}${c(z)}`;
}
