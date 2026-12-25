/*
 * gardens.js: what makes a row of houses a street somebody lives on. A drive
 * to each house with a garage at the end of it, a low wall or a hedge along
 * the front, a letterbox, the bins, a bush or two by the door, and the poles
 * and wires, each the way that part of the world has them. It goes round the
 * houses the map holds and the ones the game puts in alike, and it only ever
 * fills the ground between a house and its own street.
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

import { ribbon } from './live.js';
import { seeded } from './styles.js';
import { Taken } from './yards.js';

const pick = (list, r) => list[Math.floor(r * list.length) % list.length];

/* By way of building: the chance of a drive, of a garage on it and how wide
 * that is, of something along the front, what it is and how high, the
 * letterbox, the bins, and the wires overhead. */
const HOW = {
  south: { drive: 0.92, garage: 0.7, door: 4.6, front: 0.32, of: ['ewLeafDeep', 'ewRed', 'ewWhite', 'ewStone'], high: 0.8, post: 0.8, bins: 0.45, wires: 0.7 },
  america: { drive: 0.9, garage: 0.6, door: 4.6, front: 0.1, of: ['ewWhite', 'ewLeafDeep'], high: 0.9, post: 0.85, bins: 0.25, wires: 0.75 },
  britain: { drive: 0.45, garage: 0.15, door: 2.5, front: 0.75, of: ['ewRed', 'ewLeafDeep', 'ewStone', 'ewBrown'], high: 0.9, post: 0, bins: 0.5, wires: 0 },
  europe: { drive: 0.6, garage: 0.35, door: 2.7, front: 0.75, of: ['ewLeafDeep', 'ewLeafDeep', 'ewWhite', 'ewTimber'], high: 1.1, post: 0.4, bins: 0.3, wires: 0.1 },
  nordic: { drive: 0.8, garage: 0.25, door: 2.7, front: 0.35, of: ['ewWhite', 'ewLeafDeep'], high: 0.9, post: 0.7, bins: 0.2, wires: 0.25 },
  japan: { drive: 0.5, garage: 0, door: 2.6, front: 0.7, of: ['ewGrey', 'ewStone', 'ewLeafDeep'], high: 1.3, post: 0.3, bins: 0, wires: 1 },
  china: { drive: 0.2, garage: 0, door: 2.6, front: 0.4, of: ['ewGrey', 'ewStone'], high: 1.9, post: 0, bins: 0.1, wires: 0.5 },
  india: { drive: 0.35, garage: 0, door: 2.6, front: 0.7, of: ['ewCream', 'ewStone', 'ewBlush'], high: 1.5, post: 0, bins: 0, wires: 1 },
  latin: { drive: 0.45, garage: 0.4, door: 2.7, front: 0.6, of: ['ewCream', 'ewClay', 'ewWhite'], high: 1.9, post: 0, bins: 0.1, wires: 1 },
  africa: { drive: 0.55, garage: 0.1, door: 2.7, front: 0.7, of: ['ewMud', 'ewSandWall', 'ewStone', 'ewWhite'], high: 1.8, post: 0, bins: 0.05, wires: 0.6 },
  desert: { drive: 0.45, garage: 0.2, door: 2.7, front: 0.7, of: ['ewMud', 'ewSandWall', 'ewIvory'], high: 2, post: 0, bins: 0.1, wires: 0.6 },
  tropic: { drive: 0.45, garage: 0.15, door: 2.7, front: 0.6, of: ['ewLeafDeep', 'ewWhite', 'ewStone'], high: 1.3, post: 0.1, bins: 0.1, wires: 1 },
};
const DOORS = ['ewWhite', 'ewGrey', 'ewIvory', 'ewSlate', 'ewTimber', 'ewCream'];
const LIDS = ['ewSignRed', 'ewYellow', 'ewGreen', 'ewSignBlue'];

/* The nearest point of a line: how far, where, and which way it runs. */
function foot(line, x, y) {
  let best = null;
  for (let i = 0; i + 1 < line.length; i += 1) {
    const [a, b] = [line[i], line[i + 1]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 0.5) {
      continue;
    }
    const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const k = Math.max(0, Math.min(l, (x - a[0]) * u[0] + (y - a[1]) * u[1]));
    const o = [a[0] + u[0] * k, a[1] + u[1] * k];
    const d = Math.hypot(x - o[0], y - o[1]);
    if (!best || d < best.d) {
      best = { d, o, u };
    }
  }
  return best;
}

/*
 * The lots of a block: { drives, garages, posts, bins, bushes } and, put in
 * with the block's own, its fences, cars and trees. `taken` and `streets`
 * hold every house and road there (Taken, ./yards.js).
 */
export function lotsOf({ region, houses, made, ways, lived, inRing, taken, streets, out }) {
  const how = HOW[region] || HOW.tropic;
  const lots = { drives: [], garages: [], posts: [], bins: [], bushes: [] };
  const lanes = ways.filter((w) => ['minor', 'tertiary', 'secondary', 'service'].includes(w.cls) && w.w > 3 && !w.bays);
  const walls = new Taken();
  for (const b of houses) {
    const c = [(b.box[0] + b.box[2]) / 2, (b.box[1] + b.box[3]) / 2];
    if (!b.use && (b.low || b.work || b.area < 45 || b.area > 600 || b.h > 11 || (!made.has(b) && (lived.length ? !lived.some((r) => inRing(r, ...c)) : b.area > 300)))) {
      continue;
    }
    let near = null;
    for (const w of lanes) {
      if (c[0] < w.box[0] - 45 || c[0] > w.box[2] + 45 || c[1] < w.box[1] - 45 || c[1] > w.box[3] + 45) {
        continue;
      }
      const f = foot(w.line, ...c);
      if (f && (!near || f.d - w.w / 2 < near.d)) {
        near = { ...f, d: f.d - w.w / 2, w };
      }
    }
    if (b.use) {
      /* its front looks at its street from however far back */
      if (near && near.d < 45) {
        const s = near.u[0] * (c[1] - near.o[1]) - near.u[1] * (c[0] - near.o[0]) > 0 ? 1 : -1;
        b.front = [-near.u[1] * s, near.u[0] * s];
      }
      continue;
    }
    if (!near || near.d > 42) {
      /* a house with no street has its front on its longest open side */
      let most = 0;
      let step = null;
      b.p.forEach((p, i) => {
        const q = b.p[(i + 1) % b.p.length];
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const n = [(p[1] - q[1]) / l, (q[0] - p[0]) / l];
        const by = [p, q, [q[0] - n[0] * 3, q[1] - n[1] * 3], [p[0] - n[0] * 3, p[1] - n[1] * 3]];
        if (l > most && !taken.hits(by, b.p)) {
          most = l;
          b.home = n;
          step = by;
        }
      });
      /* and a swept yard along it */
      if (step) {
        lots.drives.push(step);
      }
      continue;
    }
    if (near.d < 3) {
      continue;
    }
    const { o, u } = near;
    const side = u[0] * (c[1] - o[1]) - u[1] * (c[0] - o[0]) > 0 ? 1 : -1;
    const v = [-u[1] * side, u[0] * side];
    const at = (s, t) => [o[0] + u[0] * s + v[0] * t, o[1] + u[1] * s + v[1] * t];
    const st = b.p.map(([x, y]) => [(x - o[0]) * u[0] + (y - o[1]) * u[1], (x - o[0]) * v[0] + (y - o[1]) * v[1]]);
    const [s0, s1] = [Math.min(...st.map((p) => p[0])), Math.max(...st.map((p) => p[0]))];
    const [front, back] = [Math.min(...st.map((p) => p[1])), Math.max(...st.map((p) => p[1]))];
    const kerb = near.w.w / 2 + 1.7;
    const r = (n) => seeded(b.id, n + 60);
    const clear = (q, slack = 0) => !taken.hits(q, b.p) && (slack || !streets.hits(q));
    if (front - kerb < (region === 'japan' ? 0.5 : 1.6) || front - kerb > 28 || s1 - s0 < 4) {
      continue;
    }
    /* back from its street with ground round it: a house, and no shop
     * (bookFor, ./books.js). Which way it lies from the street says which
     * wall is its front, however deep the garden */
    b.home = v;
    /* the wall a drive at s comes to: the edge first met from the street */
    const face = (s) => {
      let hit = null;
      st.forEach((p, i) => {
        const q = st[(i + 1) % st.length];
        if ((p[0] <= s) === (q[0] <= s)) {
          return;
        }
        const t = p[1] + ((q[1] - p[1]) * (s - p[0])) / (q[0] - p[0]);
        if (!hit || t < hit.t) {
          hit = { t, i, p, q };
        }
      });
      return hit;
    };
    const flip = r(1) < 0.5 ? 1 : -1;
    const wide = how.door > 4 && s1 - s0 > 11 && r(2) < 0.6 ? 4.8 : 2.8;
    const s = flip > 0 ? s1 - wide / 2 - 0.5 : s0 + wide / 2 + 0.5;
    const end = r(3) < how.drive ? face(s) : null;
    let gap = null;
    if (end) {
      const run = [at(s, near.w.w / 2 - 0.1), at(s, end.t)];
      const q = ribbon(run, wide)[0];
      if (clear(ribbon([at(s, kerb + 1.2), at(s, end.t - 0.3)], wide - 0.4)[0])) {
        lots.drives.push(q);
        gap = [s - wide / 2 - 0.3, s + wide / 2 + 0.3];
        const { p, q: q2, i } = end;
        const l = Math.hypot(q2[0] - p[0], q2[1] - p[1]);
        const k = Math.hypot(s - p[0], end.t - p[1]);
        if (r(4) < how.garage && Math.abs(q2[0] - p[0]) / l > 0.94 && k > wide / 2 && l - k > wide / 2) {
          lots.garages.push({ a: b.p[i], b: b.p[(i + 1) % b.p.length], k, w: wide - 0.4, m: pick(DOORS, r(5)) });
        }
        if (!made.has(b) && end.t - kerb > 5.4 && r(6) < 0.45) {
          const p2 = at(s, end.t - 3.1);
          out.cars.push({ x: p2[0], y: p2[1], deg: (Math.atan2(v[1], v[0]) * 180) / Math.PI + (r(7) < 0.3 ? 180 : 0) });
        }
      }
    }
    /* as far to each side as the neighbour leaves, half and half */
    const room = (d) => {
      for (const e of [1.2, 2.4, 4]) {
        const m = d > 0 ? s1 : s0;
        if (!clear(ribbon([at(m + d * 0.3, front + 1), at(m + d * e * 2, front + 1)], 1.5)[0], 1)) {
          return e / 2 - 0.1;
        }
      }
      return 2.2;
    };
    const [lo, hi] = [s0 - room(-1), s1 + room(1)];
    const wall = (sa, ta, sb, tb, m, h) => {
      const l = Math.hypot(sb - sa, tb - ta);
      if (l < 0.9) {
        return;
      }
      const f = [at(sa, ta), at(sb, tb)];
      const k = Math.min(0.3, 0.8 / l);
      const mid = ribbon([at(sa + (sb - sa) * k, ta + (tb - ta) * k), at(sb - (sb - sa) * k, tb - (tb - ta) * k)], 1.1)[0];
      if (clear(ribbon(f, 0.4)[0]) && !walls.hits(mid)) {
        out.fences.push({ a: f[0], b: f[1], h, m });
        return ribbon(f, 0.3)[0];
      }
    };
    const kept = [];
    if (r(8) < how.front && front - kerb > 2) {
      const m = pick(how.of, r(9));
      const h = how.high * (0.85 + r(10) * 0.3);
      const t = kerb + 0.35;
      for (const [a, d] of gap ? [[lo, Math.min(hi, gap[0])], [Math.max(lo, gap[1]), hi]] : [[lo, (lo + hi) / 2 - 0.8], [(lo + hi) / 2 + 0.8, hi]]) {
        kept.push(wall(a, t, d, t, m, h));
      }
    }
    if (!made.has(b)) {
      /* the back of it, which a house the game puts in has already */
      const m = pick(how.back || ['ewTimber', 'ewStone', 'ewLeafDeep'], r(11));
      const deep = Math.min(back + 8, back + 5 + r(12) * 4);
      const half = front + (back - front) * 0.6;
      kept.push(wall(hi, half, hi, deep, m, 1.7), wall(lo, half, lo, deep, m, 1.7), wall(lo, deep, hi, deep, m, 1.7));
      if (r(13) < 0.5) {
        const p = at(lo + (hi - lo) * (0.2 + r(14) * 0.6), deep - 2.6);
        if (clear(ribbon([[p[0] - 1, p[1]], [p[0] + 1, p[1]]], 2)[0])) {
          out.trees.push(p);
        }
      }
    }
    /* a house's own walls meet; two houses' do not run side by side */
    kept.filter(Boolean).forEach((q) => walls.add(q));
    const deg = Math.atan2(u[1], u[0]);
    const beside = gap ? (flip > 0 ? gap[0] - 0.5 : gap[1] + 0.5) : 0;
    if (r(15) < how.post) {
      const p = at(beside, kerb + 0.75);
      lots.posts.push({ x: p[0], y: p[1], a: deg, m: pick(['ewDark', 'ewWhite', 'ewSignRed', 'ewStone', 'ewSlate'], r(16)) });
    }
    if (gap && r(17) < how.bins) {
      const n = 1 + Math.round(r(18) * 1.4);
      for (let k = 0; k < n; k += 1) {
        const p = at(beside - flip * (0.4 + k * 0.85), front - 0.6);
        if (clear(ribbon([[p[0] - 0.4, p[1]], [p[0] + 0.4, p[1]]], 0.8)[0])) {
          lots.bins.push({ x: p[0], y: p[1], a: deg, lid: pick(LIDS, r(19 + k)) });
        }
      }
    }
    for (let k = 0; k < 3; k += 1) {
      const p = at(s0 + (s1 - s0) * r(24 + k), front - 0.9);
      if (r(28 + k) < 0.6 && (!gap || Math.abs((p[0] - o[0]) * u[0] + (p[1] - o[1]) * u[1] - s) > wide / 2 + 0.8)) {
        lots.bushes.push({ x: p[0], y: p[1], r: 0.45 + r(32 + k) * 0.4, k: r(36 + k) });
      }
    }
  }
  return lots;
}

/*
 * POLES along one side of the streets people live on, and what hangs
 * between them: [{ p, to }], each pole with the next one of its line. A
 * block has its wires overhead or has them buried, and all of it does.
 */
const SPAN = 36;
export function polesOf({ region, ways, name, free }) {
  const how = HOW[region] || HOW.tropic;
  const out = [];
  if (seeded(name, 71) >= how.wires) {
    return out;
  }
  for (const w of ways) {
    if (!['minor', 'tertiary', 'secondary'].includes(w.cls) || w.w < 5) {
      continue;
    }
    const at0 = `${Math.round(w.line[0][0])}.${Math.round(w.line[0][1])}`;
    const side = seeded(at0, 72) < 0.5 ? 1 : -1;
    let last = null;
    let run = 9;
    for (let k = 0; k + 1 < w.line.length; k += 1) {
      const [a, b] = [w.line[k], w.line[k + 1]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      for (; run < l; run += SPAN) {
        const q = side * (w.w / 2 + 1.1);
        const p = [a[0] + d[0] * run - d[1] * q, a[1] + d[1] * run + d[0] * q];
        if (!free(p, w) || out.some((o) => Math.abs(o.x - p[0]) < 7 && Math.abs(o.y - p[1]) < 7)) {
          last = null;
          continue;
        }
        const pole = { x: p[0], y: p[1], a: Math.atan2(d[1], d[0]), to: null, can: seeded(`${Math.round(p[0])}.${Math.round(p[1])}`, 73) < 0.22 };
        if (last && Math.hypot(last.x - pole.x, last.y - pole.y) > 14) {
          last.to = pole;
        }
        out.push(pole);
        last = pole;
      }
      run -= l;
    }
  }
  return out;
}

const HIGH = 8.6;

/* What is drawn of it in a square, and made solid. `inside` keeps to the
 * square, by where each thing stands. */
export function gardens({ S, I, Wall, lots, poles, ground, inside, leaf, spare }) {
  const box = (m, x, y, g, a, hx, hy, h0, h1) => {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const V = (p, q, h) => [x + p * c - q * s, g + h, -(y + p * s + q * c)];
    const r = [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]];
    r.forEach(([p, q], i) => {
      const [p2, q2] = r[(i + 1) % 4];
      S.quad(m, V(p, q, h0), V(p2, q2, h0), V(p2, q2, h1), V(p, q, h1));
    });
    S.quad(m, ...r.map(([p, q]) => V(p, q, h1)));
  };
  const solid = (x, y, g, a, hx, hy, h, name) => {
    const [c, s] = [Math.abs(Math.cos(a)), Math.abs(Math.sin(a))];
    const [ex, ey] = [hx * c + hy * s, hx * s + hy * c];
    I.hidden(x - ex * 0.9, g, -y - ey * 0.9, x + ex * 0.9, g + h, -y + ey * 0.9, 'obstacle', name);
  };
  for (const l of lots) {
    for (const d of l.garages) {
      if (inside(...d.a)) {
        const e = Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]);
        const m = [d.a[0] + ((d.b[0] - d.a[0]) * d.k) / e, d.a[1] + ((d.b[1] - d.a[1]) * d.k) / e];
        const W = new Wall(S, [d.a[0], -d.a[1]], [d.b[0], -d.b[1]]);
        const g = ground(...m);
        W.box('ewWhite', d.k - d.w / 2 - 0.12, d.k + d.w / 2 + 0.12, g - 0.3, g + 2.42, 0, 0.17);
        for (let k = 0; k < 4; k += 1) {
          /* leaves of the door, a line of shade between each two */
          W.rect('ewShade', d.k - d.w / 2, d.k + d.w / 2, g + 0.02 + k * 0.57, g + 0.08 + k * 0.57, 0.185);
          W.rect(d.m, d.k - d.w / 2, d.k + d.w / 2, g + 0.08 + k * 0.57, g + 0.59 + k * 0.57, 0.185);
        }
      }
    }
    for (const p of l.posts) {
      if (inside(p.x, p.y)) {
        const g = ground(p.x, p.y);
        box('ewTimber', p.x, p.y, g, p.a, 0.06, 0.06, -0.2, 0.95);
        box(p.m, p.x, p.y, g, p.a, 0.14, 0.24, 0.9, 1.2);
        solid(p.x, p.y, g, p.a, 0.14, 0.24, 1.2, 'letterbox');
      }
    }
    for (const p of l.bins) {
      if (inside(p.x, p.y)) {
        const g = ground(p.x, p.y);
        box('ewSlate', p.x, p.y, g, p.a, 0.27, 0.3, 0, 0.95);
        box(p.lid, p.x, p.y, g, p.a, 0.31, 0.34, 0.95, 1.06);
        solid(p.x, p.y, g, p.a, 0.3, 0.33, 1.06, 'bin');
      }
    }
    for (const p of l.bushes) {
      if (inside(p.x, p.y) && p.k < spare) {
        const g = ground(p.x, p.y);
        const c = [p.x, g + p.r * 0.45, -p.y];
        I.ball(leaf, ...c, p.r, 0.85);
        I.P.cap('ewLeaf', c, [c[0], c[1] + 0.05, c[2]], p.r * 0.6, { draw: false, kind: 'canopy', name: 'bush' });
      }
    }
  }
  const lodWas = S.lod;
  for (const p of poles) {
    if (!inside(p.x, p.y)) {
      continue;
    }
    const g = ground(p.x, p.y);
    I.cyl('ewBrown', [p.x, g - 0.5, -p.y], [p.x, g + HIGH, -p.y], 0.16, 7, 0.12);
    I.cap('ewBrown', [p.x, g, -p.y], [p.x, g + HIGH, -p.y], 0.16, { kind: 'pole', name: 'power pole', draw: false });
    box('ewBrown', p.x, p.y, g, p.a, 0.07, 1.05, HIGH - 0.75, HIGH - 0.6);
    const [c, s] = [Math.cos(p.a), Math.sin(p.a)];
    I.cap('ewBrown', [p.x + s * 1.05, g + HIGH - 0.67, -(p.y - c * 1.05)], [p.x - s * 1.05, g + HIGH - 0.67, -(p.y + c * 1.05)], 0.08, { kind: 'pole', name: 'power pole', draw: false });
    if (p.can) {
      box('ewGrey', p.x + c * 0.42, p.y + s * 0.42, g, p.a, 0.24, 0.24, HIGH - 2.4, HIGH - 1.35);
      solid(p.x + c * 0.42, p.y + s * 0.42, g + HIGH - 2.4, p.a, 0.24, 0.24, 1.05, 'transformer');
    }
    if (p.to) {
      const t = p.to;
      const g2 = ground(t.x, t.y);
      const [c2, s2] = [Math.cos(t.a), Math.sin(t.a)];
      S.lod = 'mm';
      for (const e of [-0.95, 0.95]) {
        const A = [p.x - s * e, g + HIGH - 0.55, -(p.y + c * e)];
        const B = [t.x - s2 * e, g2 + HIGH - 0.55, -(t.y + c2 * e)];
        const N = 4;
        const w = (k) => [0, 1, 2].map((q) => A[q] + ((B[q] - A[q]) * k) / N - (q === 1 ? 0.75 * (1 - ((2 * k) / N - 1) ** 2) : 0));
        for (let k = 0; k < N; k += 1) {
          const [a, b] = [w(k), w(k + 1)];
          const up = (q, h) => [q[0], q[1] + h, q[2]];
          S.quad('ewDark', a, b, up(b, 0.05), up(a, 0.05));
          S.quad('ewDark', b, a, up(a, 0.05), up(b, 0.05));
          I.P.cap('ewIron', a, b, 0.04, { draw: false, kind: 'pole', name: 'wire' });
        }
      }
      S.lod = lodWas;
    }
  }
}
