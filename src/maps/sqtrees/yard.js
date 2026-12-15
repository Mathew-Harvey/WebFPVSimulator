/*
 * yard.js: the document Squadding Quads' tree field (MOCK UP) hands the built
 * map's pipeline: where the pilot starts and the named gaps. Everything
 * else is drawn by ./plan.js.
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

import { W, D, planOf } from '../northpole/frame.js';
import { spawnAt, treeGaps } from './plan.js';

export const SQTREES_DOC_ID = 'trk-5c7ee500';
export const SQTREES_NAME = 'Squadding Quads Tree Field';

const DEG = Math.PI / 180;

export function sqtreesDocument() {
  const s = spawnAt();
  const rows = [];
  const [sx, sy] = planOf(s.x, s.z);
  rows.push(['startPads', sx, sy, s.deg * DEG, { pads: 4, spacing: 1.5, padSize: 0.9 }, { z: s.y }]);
  for (const g of treeGaps()) {
    const [px, py] = planOf(g.x, g.z);
    rows.push(['gap', px, py, (g.along === 'x' ? 0 : 90) * DEG, { width: g.w, height: g.h1 - g.h0 }, { z: g.h0, name: g.name, points: g.points }]);
  }
  const elements = rows.map(([type, x, y, yaw, dims, extra = {}], i) => {
    const el = { id: `el-${i + 1}`, type, name: extra.name ?? '', position: { x, y, z: extra.z ?? 0 }, yaw, pitch: 0, yawOverridden: false, dims: { ...dims } };
    if (extra.points) {
      el.points = extra.points;
    }
    return el;
  });
  return {
    schemaVersion: 3, id: SQTREES_DOC_ID, name: SQTREES_NAME,
    createdUtc: '2026-12-15T00:00:00Z', modifiedUtc: '2026-12-15T00:00:00Z',
    trackClass: 'full', mode: 'freestyle', field: { width: W, depth: D, gridSize: 1 },
    settings: { tangentScale: 1.1, minCurveRadius: 2.5, samplesPerSegment: 48 },
    scene: { time: 'golden', ground: 'concrete' }, branding: { logos: [] }, credit: null, elements, sequence: [],
  };
}
