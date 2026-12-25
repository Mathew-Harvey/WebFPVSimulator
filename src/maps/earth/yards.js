/*
 * yards.js: what stands round the houses of a real place, and the houses
 * themselves where nobody has mapped them. Half the world's towns are on
 * the map as streets with nothing on them; a street the map says people live
 * on gets houses, of the size and spacing they have in that part of the
 * world, and never on top of a building that IS mapped.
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

/* A lot by way of building: how wide, how far the house is from the kerb,
 * the house's front and depth, what is round the lot, and how high. */
const LOTS = {
  south: { lot: 18, set: 6.5, w: 13, d: 12, fence: ['ewOlive', 'ewIronRoof', 'ewBuff', 'ewTimber'], high: 1.8, pool: 0.28 },
  america: { lot: 19, set: 7.5, w: 12, d: 10.5, fence: ['ewTimber', 'ewBrown', 'ewWhite'], high: 1.7, pool: 0.16 },
  europe: { lot: 16, set: 4.5, w: 10, d: 10, fence: ['ewLeafDeep', 'ewStone', 'ewTimber'], high: 1.5, pool: 0.05 },
  britain: { lot: 9, set: 4, w: 9, d: 8, fence: ['ewTimber', 'ewLeafDeep', 'ewBrown'], high: 1.7, pool: 0 },
  nordic: { lot: 23, set: 6, w: 10.5, d: 8, fence: ['ewWhite', 'ewLeafDeep'], high: 0.95, pool: 0 },
  japan: { lot: 11, set: 1.8, w: 8.6, d: 9, fence: ['ewGrey', 'ewStone', 'ewLeafDeep'], high: 1.4, pool: 0 },
  china: { lot: 15, set: 2.5, w: 12, d: 10, fence: ['ewGrey', 'ewStone'], high: 1.9, pool: 0 },
  india: { lot: 11, set: 1.8, w: 9, d: 10.5, fence: ['ewCream', 'ewStone', 'ewBlush'], high: 1.5, pool: 0 },
  latin: { lot: 10.4, set: 1.2, w: 10.2, d: 12, fence: ['ewCream', 'ewClay', 'ewWhite'], high: 2, pool: 0.03 },
  africa: { lot: 19, set: 4, w: 11.5, d: 9, fence: ['ewMud', 'ewSandWall', 'ewStone'], high: 1.9, pool: 0 },
  desert: { lot: 14, set: 1.6, w: 13, d: 12.5, fence: ['ewMud', 'ewSandWall'], high: 2.1, pool: 0.03 },
  tropic: { lot: 15, set: 3.5, w: 9.5, d: 9, fence: ['ewLeafDeep', 'ewWhite', 'ewTimber'], high: 1.3, pool: 0.03 },
};
/* Wall to wall along the lane, as an old quarter is. */
const CLOSE = { lot: 10, set: 0.1, w: 10, d: 13, fence: ['ewMud'], high: 2, pool: 0 };
const SHED = { lot: 46, set: 9, w: 34, d: 25, fence: ['ewIronRoof'], high: 2, pool: 0 };

const pick = (list, r) => list[Math.floor(r * list.length) % list.length];

/* How far a lane speaks for the houses behind it, in metres. */
const NEAR = 30;

/* Things filed by the 20 m square they touch. */
const SQ = 20;
const around = (p) => {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of p) {
    x0 = x < x0 ? x : x0;
    x1 = x > x1 ? x : x1;
    y0 = y < y0 ? y : y0;
    y1 = y > y1 ? y : y1;
  }
  return [x0, y0, x1, y1];
};
export class Taken {
  constructor() {
    this.g = new Map();
  }

  /* a convex quad, or any ring by its hull's axes */
  add(p) {
    const box = around(p);
    const it = { p, box };
    for (let i = Math.floor(box[0] / SQ); i <= Math.floor(box[2] / SQ); i += 1) {
      for (let j = Math.floor(box[1] / SQ); j <= Math.floor(box[3] / SQ); j += 1) {
        const k = i * 1048576 + j;
        const l = this.g.get(k);
        if (l) {
          l.push(it);
        } else {
          this.g.set(k, [it]);
        }
      }
    }
  }

  /* does a convex quad touch any of them? (separating axes: a hollow in a
   * mapped outline counts as house, which errs on the empty side) */
  hits(p, but = null) {
    const [x0, y0, x1, y1] = around(p);
    for (let i = Math.floor(x0 / SQ); i <= Math.floor(x1 / SQ); i += 1) {
      for (let j = Math.floor(y0 / SQ); j <= Math.floor(y1 / SQ); j += 1) {
        for (const { p: o, box: b } of this.g.get(i * 1048576 + j) || []) {
          if (o !== but && b[0] < x1 && b[2] > x0 && b[1] < y1 && b[3] > y0 && !apart(p, o) && !apart(o, p)) {
            return true;
          }
        }
      }
    }
    return false;
  }
}
function apart(p, o) {
  for (let i = 0; i < p.length; i += 1) {
    const [a, b] = [p[i], p[i + 1 < p.length ? i + 1 : 0]];
    const [m, n] = [b[1] - a[1], a[0] - b[0]];
    let [p0, p1, o0, o1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (let k = 0; k < p.length; k += 1) {
      const v = p[k][0] * m + p[k][1] * n;
      p0 = v < p0 ? v : p0;
      p1 = v > p1 ? v : p1;
    }
    for (let k = 0; k < o.length; k += 1) {
      const v = o[k][0] * m + o[k][1] * n;
      o0 = v < o0 ? v : o0;
      o1 = v > o1 ? v : o1;
    }
    if (p1 <= o0 || o1 <= p0) {
      return true;
    }
  }
  return false;
}

const inRing = (ring, x, y) => {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [a, b] = [ring[i], ring[j]];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) {
      c = !c;
    }
  }
  return c;
};

/*
 * { houses, fences, sheds, pools, trees, cars }: `ribbon` is the street as
 * quads (./live.js), `lived` and `works` the rings the map calls homes and
 * industry, `most` how many houses there is room for, `reach` how far out.
 * `inside(p)` in place of `reach` keeps a block's houses inside the block,
 * and names each by where it stands: the same house whoever asks.
 * `close` is for an old quarter, and is the box it fills: houses side by side
 * and no yards.
 */
export function settle({ region, seed, ways, paths, rails, buildings, water, green, lived, works, reach, most, ribbon, inside = null, close = null }) {
  const taken = new Taken();
  const streets = new Taken();
  for (const b of buildings) {
    taken.add(b.p);
  }
  for (const w of [...ways, ...rails]) {
    ribbon(w.line, w.w + (close && w.w < 4 ? 0.8 : 2)).forEach((q) => streets.add(q));
  }
  for (const w of paths) {
    ribbon(w.line, w.w + (close ? 0.8 : 1)).forEach((q) => streets.add(q));
  }
  const wet = (x, y) => water.some((r) => inRing(r[0], x, y));
  const kept = green.filter((g) => ['grass', 'farm', 'sand', 'rock', 'ice'].includes(g.kind));
  const park = (x, y) => kept.some((g) => inRing(g.rings[0], x, y));
  const homes = (x, y) => close || lived.some((r) => inRing(r, x, y));
  const plants = (x, y) => works.some((r) => inRing(r, x, y));
  const out = { houses: [], fences: [], sheds: [], pools: [], trees: [], cars: [] };
  const quad = (o, u, v, s0, s1, t0, t1) => [[s0, t0], [s1, t0], [s1, t1], [s0, t1]].map(([s, t]) => [o[0] + u[0] * s + v[0] * t, o[1] + u[1] * s + v[1] * t]);
  const ccw = (p) => (p.reduce((t, a, i) => {
    const b = p[(i + 1) % p.length];
    return t + a[0] * b[1] - b[0] * a[1];
  }, 0) > 0 ? p : [...p].reverse());
  const round = (p) => p.map((q) => q.map((v) => Math.round(v * 100) / 100));
  /* the streets nearest the start first, so a full town is full round it */
  const lanes = [...ways, ...(close ? paths.map((w) => ({ ...w, cls: 'minor', w: 3.1 })) : [])].filter((w) => ['minor', 'tertiary', 'secondary', 'service'].includes(w.cls) && w.w > 3 && !w.bays).map((w, i) => ({ ...w, i }))
    .sort((a, b) => Math.min(...a.line.map((p) => Math.hypot(...p))) - Math.min(...b.line.map((p) => Math.hypot(...p))));
  for (const w of lanes) {
    for (const side of [1, -1]) {
      let run = close ? 4 : 6;
      for (let k = 0; k + 1 < w.line.length; k += 1) {
        const [a, b] = [w.line[k], w.line[k + 1]];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (!l) {
          continue;
        }
        const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
        const v = [-u[1] * side, u[0] * side];
        const L0 = close ? CLOSE : LOTS[region] || LOTS.tropic;
        let L = L0;
        for (; run + L.lot / 2 < l + 2; run += L.lot) {
          if (out.houses.length >= most) {
            return out;
          }
          const o = [a[0] + u[0] * run, a[1] + u[1] * run];
          if (inside ? !inside(o) : Math.hypot(...o) > reach) {
            continue;
          }
          const name = inside ? `${Math.round(o[0])}.${Math.round(o[1])}.${side}` : `${w.i}.${k}.${side}.${Math.round(run)}`;
          const r = (n) => seeded(`${seed}|${name}`, n);
          const kerb = w.w / 2 + (close && w.w < 4 ? 0.7 : 1.8);
          const m = [o[0] + v[0] * (kerb + 12), o[1] + v[1] * (kerb + 12)];
          const work = plants(...m);
          L = work ? SHED : L0;
          if ((!work && !homes(...m)) || r(1) < 0.05 || wet(...m) || park(...m)) {
            continue;
          }
          const jog = L.lot > 10.5 ? r(2) * 1.6 : 0;
          let hw = Math.min(L.lot, L.w * (L.lot > 10.5 ? 0.86 + r(3) * 0.24 : 1)) / 2;
          const front = kerb + L.set + jog;
          let deep = L.d * (0.85 + r(4) * 0.3);
          let box = null;
          /* between two lanes there may be room for half of one */
          for (const [part, slim] of close ? [[1, 1], [0.55, 1], [0.55, 0.6]] : [[1, 1]]) {
            const w2 = hw * slim;
            const q = quad(o, u, v, -w2, w2, front, front + deep * part);
            const clear = quad(o, u, v, -w2 + 0.2, w2 - 0.2, front - (close ? 0.6 : 1), front + deep * part + (close ? 0.2 : 1.5));
            if (!taken.hits(clear) && !streets.hits(clear) && !q.some((p) => wet(...p) || park(...p) || (inside && !inside(p)))) {
              box = q;
              deep *= part;
              hw = w2;
              break;
            }
          }
          if (!box) {
            continue;
          }
          let p = box;
          if (L.lot > 13 && !work && r(5) < 0.5) {
            /* an L: a wing out toward the street */
            const cut = r(6) < 0.5 ? 1 : -1;
            const x = hw * (0.05 + r(7) * 0.3) * cut;
            const wing = [[-hw, front + 2.4], [x, front + 2.4], [x, front], [hw, front], [hw, front + deep], [-hw, front + deep]];
            p = wing.map(([s, t]) => [o[0] + u[0] * s * cut + v[0] * t, o[1] + u[1] * s * cut + v[1] * t]);
          }
          taken.add(box);
          out.houses.push({ id: `g${name}`, p: round(ccw(p)), holes: [], h: work ? 6 + Math.round(r(8) * 4) : 0, low: 0, tint: '' });
          if (close && !work) {
            /* and behind it more, off a passage nobody drew */
            for (let t = front + deep + 0.3, n = 1; n < 3; n += 1) {
              const d = 8 + r(20 + n) * 5;
              const q = quad(o, u, v, -hw, hw, t, t + d);
              if (taken.hits(quad(o, u, v, -hw + 0.2, hw - 0.2, t + 0.1, t + d + 0.2)) || streets.hits(q) || q.some((e) => wet(...e) || park(...e) || (inside && !inside(e)))) {
                break;
              }
              taken.add(q);
              out.houses.push({ id: `g${name}.${n}`, p: round(ccw(q)), holes: [], h: 0, low: 0, tint: '' });
              t += d + 0.3;
            }
            continue;
          }
          /* the yard: fences down the sides and across the back */
          const back = front + deep + (work ? 6 : 9 + r(9) * 3);
          const e = L.lot / 2 - 0.05;
          const wall = pick(L.fence, r(10));
          const bit = (s0, t0, s1, t1) => {
            const f = [[o[0] + u[0] * s0 + v[0] * t0, o[1] + u[1] * s0 + v[1] * t0], [o[0] + u[0] * s1 + v[0] * t1, o[1] + u[1] * s1 + v[1] * t1]];
            const q = ribbon(f, 0.3)[0];
            if (!streets.hits(q) && !taken.hits(q)) {
              out.fences.push({ a: f[0], b: f[1], h: L.high, m: wall });
            }
          };
          bit(e, front + deep * 0.5, e, back);
          bit(-e, back, e, back);
          const at = (s, t) => [o[0] + u[0] * s + v[0] * t, o[1] + u[1] * s + v[1] * t];
          const deg = (Math.atan2(u[1], u[0]) * 180) / Math.PI;
          if (r(11) < L.pool) {
            const q = quad(o, u, v, -3.6, 3.6, front + deep + 2.6, front + deep + 6.4);
            if (!streets.hits(q) && !taken.hits(q)) {
              out.pools.push(q);
              taken.add(q);
            }
          } else if (r(12) < 0.4 && !work) {
            const s = (r(13) < 0.5 ? 1 : -1) * (e - 2.2);
            const q = quad(o, u, v, s - 1.5, s + 1.5, back - 3.2, back - 0.8);
            if (!streets.hits(q) && !taken.hits(q)) {
              out.sheds.push({ p: round(ccw(q)), m: pick(['ewIronRoof', 'ewGreenRoof', 'ewTimber', 'ewGrey'], r(14)) });
              taken.add(q);
            }
          }
          if (r(15) < 0.45) {
            out.trees.push(at((r(16) < 0.5 ? 1 : -1) * (e - 2.4), r(17) < 0.5 && L.set > 5 ? kerb + 2.4 : back - 3.4));
          }
          if (L.set > 5.4 && r(18) < 0.4) {
            out.cars.push({ x: at(-hw + 1.6, 0)[0] + v[0] * (front - 3), y: at(-hw + 1.6, 0)[1] + v[1] * (front - 3), deg: deg + 90 });
          }
        }
        run -= l;
      }
    }
  }
  /* What is left of an old quarter behind those and in the crooks of its
   * alleys, by the lie of the nearest one: the largest house that goes in. */
  const by = new Map();
  for (const w of close ? lanes : []) {
    for (let k = 0; k + 1 < w.line.length; k += 1) {
      const [a, b] = [w.line[k], w.line[k + 1]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let t = 0; l && t <= l; t += NEAR / 2) {
        const key = `${Math.floor((a[0] + ((b[0] - a[0]) * t) / l) / NEAR)},${Math.floor((a[1] + ((b[1] - a[1]) * t) / l) / NEAR)}`;
        by.has(key) || by.set(key, []);
        by.get(key).push([a, b, l]);
      }
    }
  }
  for (let x = close ? close[0] + 2 : 0; close && x < close[2]; x += 5) {
    for (let y = close[1] + 2; y < close[3]; y += 5) {
      const spot = [[x - 2, y - 2], [x + 2, y - 2], [x + 2, y + 2], [x - 2, y + 2]];
      const name = `f${Math.round(x)}.${Math.round(y)}`;
      if (taken.hits(spot) || streets.hits(spot) || seeded(`${seed}|${name}`, 1) < 0.12 || plants(x, y) || park(x, y) || wet(x, y)) {
        continue;
      }
      let [u, most] = [null, Infinity];
      for (let c = 0; c < 9; c += 1) {
        for (const [a, b, l] of by.get(`${Math.floor(x / NEAR) + (c % 3) - 1},${Math.floor(y / NEAR) + Math.floor(c / 3) - 1}`) || []) {
          const t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / (l * l)));
          const d = Math.hypot(a[0] + (b[0] - a[0]) * t - x, a[1] + (b[1] - a[1]) * t - y);
          if (d < most) {
            [most, u] = [d, [(b[0] - a[0]) / l, (b[1] - a[1]) / l]];
          }
        }
      }
      /* what no lane comes near is a field, or a square */
      for (const [w, d] of u ? [[5.5, 6.5], [4.5, 4.5], [3.2, 3.8]] : []) {
        const q = quad([x, y], u, [-u[1], u[0]], -w, w, -d, d);
        if (!streets.hits(q) && !taken.hits(q) && q.every((p) => inside(p) && !wet(...p) && !park(...p))) {
          taken.add(q);
          out.houses.push({ id: `g${name}`, p: round(ccw(quad([x, y], u, [-u[1], u[0]], -w + 0.15, w - 0.15, -d + 0.15, d - 0.15))), holes: [], h: 0, low: 0, tint: '' });
          break;
        }
      }
    }
  }
  return out;
}
