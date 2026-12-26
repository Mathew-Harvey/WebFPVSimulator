/*
 * beach.js: umbrellas and towels on the sand, where there is a town behind.
 *
 * A beach with nobody's things on it reads as a coast at the end of the
 * world, which a lonely one is: so a beach is as busy as its town is near,
 * and never where it is too cold to lie on one.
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

const STEP = 9;
const CLOTH = ['ewSignRed', 'ewYellow', 'ewSignBlue', 'ewWhite', 'ewOrange', 'ewSignGreen'];
const HEX = [[1, 0], [0.5, 0.866], [-0.5, 0.866], [-1, 0], [-0.5, -0.866], [0.5, -0.866]];
const cloth = (r) => CLOTH[Math.floor(r * CLOTH.length) % CLOTH.length];

/* The spots with a pitch on them in the box: { p, u, name }, u to the sea. */
export function pitches(world, box) {
  const holds = (b, x, y) => x >= b[0] && x < b[2] && y >= b[1] && y < b[3];
  const sand = world.find('green', box).filter((f) => f.kind === 'sand');
  if (!sand.length || ['ice', 'tundra', 'boreal'].includes(climateOf(world.where(box[0], box[1])))) {
    return [];
  }
  const out = [];
  const shores = world.find('shores', [box[0] - 45, box[1] - 45, box[2] + 45, box[3] + 45]);
  for (const { line } of shores) {
    for (let k = 0; k + 1 < line.length; k += 1) {
      const [a, b] = [line[k], line[k + 1]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const along = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      for (let s = STEP / 2; s < l; s += STEP) {
        for (const back of [12, 20, 28]) {
          const c = [a[0] + along[0] * s + along[1] * back, a[1] + along[1] * s - along[0] * back];
          const name = `pitch.${Math.round(c[0])}.${Math.round(c[1])}`;
          const p = [c[0] + (seeded(name, 1) - 0.5) * 5, c[1] + (seeded(name, 2) - 0.5) * 5];
          if (!holds(box, ...p) || !sand.some((f) => holds(f.box, ...p) && inRing(f.rings[0], ...p)) || world.wet(...p)) {
            continue;
          }
          /* the town is behind the dunes and the road */
          const town = Math.max(...[40, 100, 170].map((d) => world.built(p[0] + along[1] * d, p[1] - along[0] * d)));
          if (seeded(name, 3) < Math.min(0.4, town * 2.5)) {
            out.push({ p, u: [-along[1], along[0]], name });
          }
        }
      }
    }
  }
  return out;
}

/* The pitches in the box, put down by a Mason. */
export function beach(M, world, box) {
  if (M.level > 1) {
    return;
  }
  for (const { p, u, name } of pitches(world, box)) {
    const g = world.ground(...p);
    const P = (s, d) => [p[0] + u[0] * s - u[1] * d, p[1] + u[1] * s + u[0] * d];
    const lean = [(seeded(name, 4) - 0.5) * 0.5, (seeded(name, 5) - 0.5) * 0.5];
    const ring = (r, o = 0) => HEX.map(([c, s]) => P(c * r + lean[0] * o, s * r + lean[1] * o));
    if (seeded(name, 6) < 0.72) {
      const paint = cloth(seeded(name, 7));
      M.prism(paint, ring(1.25, 1), g + 1.85, g + 2.3, { into: ring(0.12, 1.2), top: paint, solid: 0.5 });
      if (!M.level) {
        M.beam('ewWhite', [...p, g - 0.2], [...P(...lean), g + 2.2], 0.06);
      }
    }
    if (!M.level) {
      for (const d of seeded(name, 8) < 0.5 ? [-0.9, 0.5] : [-0.4]) {
        const t = [P(-0.2, d), P(1.7, d), P(1.7, d + 0.75), P(-0.2, d + 0.75)];
        M.prism(cloth(seeded(name, 9 + d)), t, g - 0.2, g + 0.07, { top: cloth(seeded(name, 9 + d)), solid: 0 });
      }
    }
  }
}
