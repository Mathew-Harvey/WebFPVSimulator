/*
 * track-plans.js: the outlines the track page draws (src/ui/trackpage.js) of
 * every track that is not a circuit, from the roads and the trails themselves.
 * The circuits have theirs already, src/game/gt/plans.js.
 *
 *   node scripts/track-plans.js > src/ui/trackplans.js
 *
 * A new track: one more line in DRAWN below, and run it again.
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
import { driftCourse } from '../src/game/drift/course.js';
import { courseOf } from '../src/maps/downhill/course.js';
import { realCourse } from '../src/maps/downhill/real/course.js';
import { HILL_IDS } from '../src/maps/registry.js';
import { trafficOf } from '../src/maps/built/traffic.js';
import { driftDocument } from '../src/maps/drift/yard.js';
import { ekimaeDocument } from '../src/maps/ekimae/yard.js';
import { dockDocument } from '../src/maps/dock/doc.js';
import { VENUES } from '../src/maps/gtring/venues.js';
import { planOf, thin } from './gt-plans.js';

/* A road of drift cars, begun where a run is. */
const road = (doc) => {
  const C = driftCourse(trafficOf(doc()), {});
  const from = Math.round((C.startS || 0) / C.ds);
  return {
    pts: Array.from({ length: C.n }, (q, i) => [C.x[(from + i) % C.n], C.z[(from + i) % C.n]]), closed: true, length: C.length, turns: C.corners.length,
  };
};
/* A trail down a hill, and what it falls. */
const trail = (C) => {
  const P = C.points;
  return {
    pts: P.map((p) => [p.x, p.z]), closed: false, length: C.finishS, turns: 0, drop: C.surf(0) - C.surf(C.finishS),
  };
};
const DRAWN = {
  drift: () => road(driftDocument),
  dock: () => road(dockDocument),
  ekimae: () => road(ekimaeDocument),
  dhsteps: () => trail(courseOf('dhsteps')),
  dhridge: () => trail(courseOf('dhridge')),
};

/* the hills measured from real ones, a file each */
for (const id of HILL_IDS.slice(2)) {
  const { SPEC } = await import(`../src/maps/downhill/real/${id}.js`);
  DRAWN[id] = () => trail(realCourse(SPEC));
}

const licence = readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(9, 25).join('\n');
const out = [];
for (const [id, of] of Object.entries(DRAWN)) {
  const { pts, closed, length, turns, drop } = of();
  const xs = pts.map((p) => p[0]);
  const zs = pts.map((p) => p[1]);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const k = Math.min(200 / (x1 - x0 || 1), 130 / (z1 - z0 || 1));
  const at = pts.map(([x, z]) => [(x - x0) * k, (z - z0) * k]);
  const P = thin(closed ? [...at, at[0]] : at, 0.35);
  const d = (closed ? P.slice(0, -1) : P).map((q) => q.map((v) => v.toFixed(1)).join(' ')).join('L');
  out.push(`  ${id}: {\n    m: ${Math.round(length)}, turns: ${turns},${drop ? ` drop: ${Math.round(drop)},` : ''} w: ${Math.round((x1 - x0) * k)}, h: ${Math.round((z1 - z0) * k)},\n    d: 'M${d}${closed ? 'Z' : ''}',\n  },`);
}
/* and the drift places, which are surveyed as the circuits are */
for (const id of Object.keys(VENUES)) {
  const p = await planOf(id);
  out.push(`  ${id}: {\n    m: ${Math.round(p.km * 1000)}, turns: ${p.turns}, from: ${p.from}, w: ${p.w}, h: ${p.h},\n    d: '${p.d}',\n  },`);
}
console.log(`/*\n * The tracks from above, for the page they are picked on: written by\n * scripts/track-plans.js from the roads themselves. Run it again and do not\n * edit it. \`m\` is how long one is, \`drop\` how far down it goes, metres.\n *\n${licence}\n\nexport const TRACK_PLANS = {\n${out.join('\n')}\n};`);
