/*
 * THE CIRCUITS FROM ABOVE, written out for the garage's Track row:
 *
 *   node scripts/gt-plans.js > src/game/gt/plans.js
 *
 * The garage shows a circuit before it is loaded, and a circuit is half a
 * megabyte of survey. What it shows is the outline, how far round it is and
 * how many corners there are, so that is what is kept. Run again when a
 * circuit's road changes; scripts/gt-check.js says so when it is stale.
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

import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { CIRCUITS } from '../src/maps/gtring/circuits.js';
import { pick, ring } from '../src/maps/gtring/course.js';

/* The points left that say the shape to within `far`: Douglas and Peucker. */
export function thin(P, far) {
  const keep = new Uint8Array(P.length);
  keep[0] = 1;
  keep[P.length - 1] = 1;
  const go = [[0, P.length - 1]];
  while (go.length) {
    const [a, b] = go.pop();
    const dx = P[b][0] - P[a][0];
    const dy = P[b][1] - P[a][1];
    const l = Math.hypot(dx, dy);
    let most = 0;
    let at = -1;
    for (let i = a + 1; i < b; i += 1) {
      const ex = P[i][0] - P[a][0];
      const ey = P[i][1] - P[a][1];
      const d = l > 1e-6 ? Math.abs(ex * dy - ey * dx) / l : Math.hypot(ex, ey);
      if (d > most) {
        most = d;
        at = i;
      }
    }
    if (most > far) {
      keep[at] = 1;
      go.push([a, at], [at, b]);
    }
  }
  return P.filter((q, i) => keep[i]);
}

export async function planOf(id) {
  const C = CIRCUITS[id];
  pick(id, C.real ? (await C.real()).default : null);
  const R = ring();
  let x0 = Infinity;
  let x1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  /* an open road is a ring in the sums only: what is `gone` is not drawn */
  const n = R.gone ? R.gone.indexOf(1) : R.n;
  for (let i = 0; i < n; i += 1) {
    x0 = Math.min(x0, R.x[i]);
    x1 = Math.max(x1, R.x[i]);
    z0 = Math.min(z0, R.z[i]);
    z1 = Math.max(z1, R.z[i]);
  }
  const k = Math.min(200 / (x1 - x0), 130 / (z1 - z0));
  const at = (i) => [(R.x[i % R.n] - x0) * k, (R.z[i % R.n] - z0) * k];
  const s = R.gone ? 0 : Math.round(R.startS / R.step) % R.n;
  const P = thin(Array.from({ length: R.gone ? n : n + 1 }, (q, i) => at(s + i)), 0.35);
  return {
    name: C.name,
    km: Math.round((n * R.step) / 10) / 100,
    turns: R.corners.length,
    /* where on the lap the line is drawn from, metres: a stretch of it is
     * found by this (src/ui/trackpage.js) */
    from: R.gone ? 0 : Math.round(R.startS),
    w: Math.round((x1 - x0) * k),
    h: Math.round((z1 - z0) * k),
    d: `M${(R.gone ? P : P.slice(0, -1)).map((q) => q.map((v) => v.toFixed(1)).join(' ')).join('L')}${R.gone ? '' : 'Z'}`,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const licence = readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(10, 26).join('\n');
  const out = [];
  for (const id of ['gteifel', 'gtmount', 'gtnuit', 'gtardennes', 'gtridge', 'gteifelgp', 'gtparco', 'gtreiho', 'gtring'].filter((k) => CIRCUITS[k])) {
    const p = await planOf(id);
    out.push(`  ${id}: {\n    name: '${p.name}', km: ${p.km}, turns: ${p.turns}, from: ${p.from}, w: ${p.w}, h: ${p.h},\n    d: '${p.d}',\n  },`);
  }
  console.log(`/*\n * The circuits from above, for the garage: scripts/gt-plans.js writes this,\n * from the roads themselves. Run it again and do not edit it. The survey the\n * real ones are drawn from is OpenStreetMap's: see NOTICE.\n *\n${licence}\n\nexport const PLANS = {\n${out.join('\n')}\n};`);
}
