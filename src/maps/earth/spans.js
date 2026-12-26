/*
 * spans.js: what stands clear of the ground: road and rail bridges,
 * flyovers and footbridges, and the jetties and wharves over the water. The
 * map says where one runs and never how high, so that is worked out: down
 * on the ground at its own ends, up over whatever it crosses between.
 * Under every one is a gap to fly through.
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


import { boxesOf, earsOf } from './plan.js';

/* How high over the ground a bridge is where a tile's edge cuts it, and
 * where it meets another. The same number on both sides of the cut. */
const CUT = 8;
const LIFT = 6;

/* How high a bridge is along its line: { at(s), long }. */
function rise(world, b) {
  const run = [0];
  for (let i = 1; i < b.line.length; i += 1) {
    run.push(run[i - 1] + Math.hypot(b.line[i][0] - b.line[i - 1][0], b.line[i][1] - b.line[i - 1][1]));
  }
  const long = run[run.length - 1];
  const lift = LIFT * Math.max(1, b.over);
  const end = (p, kind) => (kind.deck ? kind.deck - world.sea : world.ground(...p) + (kind === 'cut' ? CUT : kind === 'join' ? lift : 0.12));
  const [h0, h1] = [end(b.line[0], b.ends[0]), end(b.line[b.line.length - 1], b.ends[1])];
  const spot = (s) => {
    let i = 1;
    while (i < run.length - 1 && run[i] < s) {
      i += 1;
    }
    const l = run[i] - run[i - 1] || 1;
    const t = (s - run[i - 1]) / l;
    const [p, q] = [b.line[i - 1], b.line[i]];
    return { p: [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], d: [(q[0] - p[0]) / l, (q[1] - p[1]) / l], i };
  };
  const ease = (t) => (t >= 1 ? 1 : t * t * (3 - 2 * t));
  const up = [b.ends[0] ? 0 : 1, b.ends[1] ? 0 : 1];
  const ramp = Math.min(70, long / 2);
  const most = lift * Math.min(1, long / 80);
  const at = (s) => {
    const base = h0 + ((h1 - h0) * s) / long;
    const hump = most * Math.min(up[0] ? ease(s / ramp) : 1, up[1] ? ease((long - s) / ramp) : 1);
    /* one that joins another high up is high already */
    const more = (up[0] ? 0 : (long - s) / long) + (up[1] ? 0 : s / long);
    return Math.max(base + hump * (1 - more), world.ground(...spot(s).p) + 0.12);
  };
  return { at, long, spot, run };
}

/* Is the point nearer the line than `far`? */
const by = (line, [x, y], far) => line.some(([ax, ay], i) => {
  const [bx, by2] = line[Math.min(i + 1, line.length - 1)];
  const [dx, dy] = [bx - ax, by2 - ay];
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(ax + dx * t - x, ay + dy * t - y) < far;
});

/* The bridges and jetties with a piece in the box, put down by a Mason. */
export function spans(M, world, box) {
  const wide = [box[0] - 30, box[1] - 30, box[2] + 30, box[3] + 30];
  const under = M.level < 2 ? world.find('ways', wide) : [];
  for (const b of world.find('bridges', wide)) {
    if (b.w < [0, 3, 6, 11][M.level]) {
      continue;
    }
    b.up = b.up || rise(world, b);
    const { at, long, spot, run } = b.up;
    const step = [10, 20, 40, 80][M.level];
    /* pieces end at the bends, so the deck follows its line */
    const cuts = [];
    for (let i = 1; i < run.length; i += 1) {
      const n = Math.max(1, Math.round((run[i] - run[i - 1]) / step));
      for (let k = 0; k < n; k += 1) {
        cuts.push(run[i - 1] + ((run[i] - run[i - 1]) * k) / n);
      }
    }
    cuts.push(long);
    const w = b.w / 2 + (b.rail ? 0.4 : b.w > 4 ? 0.6 : 0.2);
    const deep = b.w > 4 ? 1 : 0.4;
    const wall = b.w > 4 ? 0.9 : 1.1;
    const across = cuts.map((s, k) => {
      /* across the middle of a bend, and as wide */
      const { p, d } = spot(s);
      const e = spot(Math.min(long, s + 0.1)).d;
      const [mx, my] = [d[0] + e[0], d[1] + e[1]];
      const l = Math.hypot(mx, my) || 1;
      const cos = Math.max(0.5, (mx * d[0] + my * d[1]) / l);
      const n = [(-my / l / cos) * w, (mx / l / cos) * w];
      return { p, h: at(s), L: [p[0] + n[0], p[1] + n[1]], R: [p[0] - n[0], p[1] - n[1]], k };
    });
    const top = b.rail ? 'ewBrown' : b.w < 4 ? 'ewPath' : 'ewAsphalt';
    const side = b.rail ? 'ewSlate' : 'ewStone';
    let last = 0;
    for (let k = 0; k + 1 < across.length; k += 1) {
      const [a, c] = [across[k], across[k + 1]];
      const V = (p, h) => [p[0], p[1], h];
      M.quad(top, V(a.R, a.h), V(c.R, c.h), V(c.L, c.h), V(a.L, a.h));
      M.quad('ewShade', V(a.L, a.h - deep), V(c.L, c.h - deep), V(c.R, c.h - deep), V(a.R, a.h - deep));
      const rim = b.rail ? 0.15 : wall;
      M.quad(side, V(a.R, a.h - deep), V(c.R, c.h - deep), V(c.R, c.h + rim), V(a.R, a.h + rim));
      M.quad(side, V(c.L, c.h - deep), V(a.L, a.h - deep), V(a.L, a.h + rim), V(c.L, c.h + rim));
      if (M.level === 0) {
        M.quad(side, V(c.R, c.h), V(a.R, a.h), V(a.R, a.h + rim), V(c.R, c.h + rim));
        M.quad(side, V(a.L, a.h), V(c.L, c.h), V(c.L, c.h + rim), V(a.L, a.h + rim));
        const [lo, hi] = [Math.min(a.h, c.h), Math.max(a.h, c.h)];
        for (const [x0, y0, x1, y1] of boxesOf([a.R, c.R, c.L, a.L], [], 1.4)) {
          M.solid(x0, y0, lo - deep, x1, y1, (lo + hi) / 2);
        }
        if (rim > 0.5) {
          for (const [p, q] of [[a.R, c.R], [a.L, c.L]]) {
            M.beam(side, V(p, a.h + rim - 0.15), V(q, c.h + rim - 0.15), 0.15, { draw: false });
          }
        }
        if (b.w >= 8 && !b.rail) {
          const [p, q] = [V(a.p, a.h + 0.04), V(c.p, c.h + 0.04)];
          const d = spot((cuts[k] + cuts[k + 1]) / 2).d;
          const n = [-d[1] * 0.09, d[0] * 0.09];
          const m = p.map((v, i) => (v + q[i]) / 2);
          M.quad('ewLine', [p[0] - n[0], p[1] - n[1], p[2]], [m[0] - n[0], m[1] - n[1], m[2]], [m[0] + n[0], m[1] + n[1], m[2]], [p[0] + n[0], p[1] + n[1], p[2]]);
        }
      }
      /* a pier every so often, and never in a road */
      if (cuts[k] - last > 26 && long - cuts[k] > 14 && M.level < 3) {
        const g = world.ground(...a.p);
        const clear = !under.some((r) => by(r.line, a.p, r.w / 2 + 1.4));
        if (a.h - g > 2.6 && clear) {
          last = cuts[k];
          const { d } = spot(cuts[k]);
          const at2 = (s, t) => [a.p[0] + d[0] * s - d[1] * t, a.p[1] + d[1] * s + d[0] * t];
          const t = Math.max(0.5, w * 0.62);
          for (const o of b.w > 9 ? [-t, t] : [0]) {
            const r = b.w > 4 ? 0.65 : 0.3;
            M.prism(side, [at2(-r, o - r), at2(r, o - r), at2(r, o + r), at2(-r, o + r)], g - 3, a.h - deep - 0.7, { solid: 0.6 });
          }
          M.prism(side, [at2(-0.8, -w + 0.3), at2(0.8, -w + 0.3), at2(0.8, w - 0.3), at2(-0.8, w - 0.3)], a.h - deep - 0.8, a.h - deep, { solid: 1 });
        }
      }
    }
  }
  if (M.level > 2) {
    return;
  }
  for (const j of world.find('jetties', wide)) {
    const G = j.ring.map((p) => world.ground(...p));
    j.top = j.top ?? Math.min(...G) + (j.area > 900 ? 2.6 : 1.4);
    if (Math.max(...G) > j.top + 2) {
      continue;
    }
    const m = j.area > 900 ? 'ewPave' : 'ewTimber';
    M.prism(m === 'ewPave' ? 'ewStone' : 'ewBrown', j.ring, j.top - 0.5, j.top, { top: m, solid: 1.4 });
    if (M.level < 2) {
      for (const [a, b, c] of earsOf(j.ring)) {
        M.quad('ewShade', [...a, j.top - 0.5], [...c, j.top - 0.5], [...b, j.top - 0.5], [...b, j.top - 0.5]);
      }
      j.ring.forEach((p, i) => {
        const q = j.ring[(i + 1) % j.ring.length];
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const n = Math.max(1, Math.round(l / (j.area > 900 ? 9 : 5)));
        for (let k = 0; k < n; k += 1) {
          const s = [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n];
          M.beam('ewBrown', [...s, j.top - 4], [...s, j.top + (j.area > 900 ? -0.2 : 0.7)], j.area > 900 ? 0.35 : 0.14);
        }
      });
    }
  }
}
