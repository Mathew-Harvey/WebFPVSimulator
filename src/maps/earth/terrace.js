/*
 * terrace.js: the parasols and tables outside the cafes of a town square.
 *
 * A square is where a town sits down, and paving with nothing on it reads as
 * a car park. The map does not say whose tables stand where, so they are
 * dealt out along the fronts that face the square, a row or two to a front,
 * one cloth to a cafe, and the middle is left open as it is for a market.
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

import { inRing } from './live.js';
import { climateOf } from './climate.js';
import { seeded } from './styles.js';

const CLOTH = ['ewIvory', 'ewSignRed', 'ewWhite', 'ewSignGreen', 'ewYellow', 'ewCream', 'ewOrange'];
const EACH = 3.7;
const holds = (b, x, y) => x >= b[0] && x < b[2] && y >= b[1] && y < b[3];

/* How far a spot is from a line. */
function off(line, x, y) {
  let least = Infinity;
  for (let k = 0; k + 1 < line.length; k += 1) {
    const [[ax, ay], [bx, by]] = [line[k], line[k + 1]];
    const [dx, dy] = [bx - ax, by - ay];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    least = Math.min(least, Math.hypot(ax + dx * t - x, ay + dy * t - y));
  }
  return least;
}

/* The bands of stone a square is laid out in, as lines across the box, both
 * ways along its longest side: what tells an eye how big it is, and how
 * fast it is going over it. */
export function bands(world, box, step = 9) {
  const out = [];
  for (const f of world.find('squares', box)) {
    const r = f.rings[0];
    if ((f.box[2] - f.box[0]) * (f.box[3] - f.box[1]) < 700) {
      continue;
    }
    let u = [1, 0];
    let most = 0;
    r.forEach((a, i) => {
      const c = r[(i + 1) % r.length];
      const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (l > most) {
        [most, u] = [l, [(c[0] - a[0]) / l, (c[1] - a[1]) / l]];
      }
    });
    const c = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
    const reach = Math.hypot(box[2] - box[0], box[3] - box[1]) / 2;
    for (const [ux, uy] of [u, [-u[1], u[0]]]) {
      const across = (p) => p[1] * ux - p[0] * uy;
      const along = (p) => p[0] * ux + p[1] * uy;
      for (let k = Math.ceil((across(c) - reach) / step); k * step < across(c) + reach; k += 1) {
        const cuts = [];
        for (const ring of f.rings) {
          ring.forEach((a, i) => {
            const b = ring[(i + 1) % ring.length];
            const [p, q] = [across(a) - k * step, across(b) - k * step];
            if (p < 0 !== q < 0) {
              cuts.push(along(a) + ((along(b) - along(a)) * p) / (p - q));
            }
          });
        }
        cuts.sort((a, b) => a - b);
        for (let i = 0; i + 1 < cuts.length; i += 2) {
          const [s, t] = [Math.max(cuts[i], along(c) - reach), Math.min(cuts[i + 1], along(c) + reach)];
          if (t - s > 1) {
            out.push([s, t].map((v) => [ux * v - uy * k * step, uy * v + ux * k * step]));
          }
        }
      }
    }
  }
  return out;
}

/* The parasols in the box: { p, m, name }. */
export function parasols(world, box) {
  const squares = world.find('squares', box);
  if (!squares.length || ['ice', 'tundra'].includes(climateOf(world.where(box[0], box[1])))) {
    return [];
  }
  const wide = [box[0] - 14, box[1] - 14, box[2] + 14, box[3] + 14];
  const houses = world.buildings(wide, 10).filter((b) => !b.low);
  const ways = world.find('ways', wide);
  const inside = (b, x, y) => holds(b.box, x, y) && inRing(b.p, x, y);
  const out = [];
  for (const b of houses) {
    for (let k = 0; k < b.p.length; k += 1) {
      const [a, c] = [b.p[k], b.p[(k + 1) % b.p.length]];
      const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const cafe = `cafe.${b.id}.${k}`;
      if (l < 6 || b.work || ['church', 'mosque', 'mandir', 'temple', 'school'].includes(b.use) || seeded(cafe, 1) > 0.42) {
        continue;
      }
      const u = [(c[0] - a[0]) / l, (c[1] - a[1]) / l];
      const n = Math.min(5, Math.floor((l - 1.5) / EACH));
      const from = (l - (n - 1) * EACH) * (0.2 + seeded(cafe, 2) * 0.6);
      const m = CLOTH[Math.floor(seeded(cafe, 3) * CLOTH.length)];
      for (let i = 0; i < n * (seeded(cafe, 4) < 0.4 ? 2 : 1); i += 1) {
        const s = from + (i % n) * EACH;
        const d = 4.2 + Math.floor(i / n) * EACH;
        /* an outline runs with its house on the left */
        const p = [a[0] + u[0] * s + u[1] * d, a[1] + u[1] * s - u[0] * d];
        if (s > l || !holds(box, ...p) || !squares.some((f) => holds(f.box, ...p) && inRing(f.rings[0], ...p) && !f.rings.slice(1).some((r) => inRing(r, ...p)))
          || Math.hypot(p[0] - world.spawn.x, p[1] - world.spawn.y) < 14 || world.wet(...p)
          || houses.some((o) => inside(o, ...p)) || ways.some((w) => off(w.line, ...p) < w.w / 2 + 2)) {
          continue;
        }
        out.push({ p, m, name: `${cafe}.${i}` });
      }
    }
  }
  return out;
}

/* The parasols in the box and a table under each, put down by a Mason. */
export function terraces(M, world, box) {
  if (M.level) {
    /* from the next squares out each is a dot, and a town has thousands */
    return;
  }
  for (const { p, m, name } of parasols(world, box)) {
    const g = world.ground(...p);
    const turn = seeded(name, 1) * 1.57;
    const ring = (r) => [0, 1, 2, 3].map((k) => [p[0] + Math.cos(turn + k * 1.5708) * r, p[1] + Math.sin(turn + k * 1.5708) * r]);
    M.prism(m, ring(2), g + 2.25, g + 2.85, { into: ring(0.1), top: m, solid: 0.5 });
    M.beam('ewTimber', [...p, g - 0.2], [...p, g + 2.6], 0.07);
    M.prism('ewTimber', ring(0.62), g + 0.68, g + 0.76, { top: 'ewWhite', solid: 0.5 });
  }
}
