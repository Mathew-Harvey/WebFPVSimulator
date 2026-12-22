/*
 * yard.js: the document each downhill course flies in, as
 * ../northpole/yard.js is: the start pads on the camera tower by the start
 * gate and the course's named gaps. Everything else is the map's own
 * structure (./index.js), which the document does not hold.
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

/*
 * The document. `spawn` is { x, y, z, deg }: the world point the pads sit
 * on and the plan heading they face; `gaps` the named gaps, each
 * { x, z, w, h0, h1, along, name } in the world.
 */
export function downhillDocument(docId, name, spawn, gaps = []) {
  const rows = [];
  const [sx, sy] = planOf(spawn.x, spawn.z);
  rows.push(['startPads', sx, sy, spawn.deg * (Math.PI / 180), { pads: 4, spacing: 1.5, padSize: 0.9 }, { z: spawn.y }]);
  for (const g of gaps) {
    const [px, py] = planOf(g.x, g.z);
    rows.push(['gap', px, py, (g.along === 'x' ? 0 : 90) * (Math.PI / 180), { width: g.w, height: g.h1 - g.h0 }, { z: g.h0, name: g.name }]);
  }
  const elements = rows.map(([type, x, y, yaw, dims, extra = {}], i) => ({
    id: `el-${i + 1}`,
    type,
    name: extra.name ?? '',
    position: { x, y, z: extra.z ?? 0 },
    yaw,
    pitch: 0,
    yawOverridden: false,
    dims: { ...dims },
  }));
  return {
    schemaVersion: 3,
    id: docId,
    name,
    createdUtc: '2026-12-22T00:00:00Z',
    modifiedUtc: '2026-12-22T00:00:00Z',
    trackClass: 'full',
    mode: 'freestyle',
    field: { width: W, depth: D, gridSize: 1 },
    settings: { tangentScale: 1.1, minCurveRadius: 2.5, samplesPerSegment: 48 },
    scene: { time: 'golden', ground: 'concrete' },
    branding: { logos: [] },
    credit: null,
    elements,
    sequence: [],
  };
}
