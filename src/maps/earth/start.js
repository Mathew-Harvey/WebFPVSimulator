/*
 * WebFPVSimulator, the start of a real place as a document the kit can seat.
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

import { planOf, W as FIELD_W, D as FIELD_D } from '../northpole/frame.js';

const DOC_ID = 'trk-ea270001';
/* How high the raft of a start at sea stands. */
export const RAFT = 0.6;

/* `deg` is the way the quad looks, from east, against the clock: the pads'
 * own yaw as it is. It once had a quarter turn taken off here as well as in
 * the kit, and every pilot faced the side of the street. */
export function documentOf(name, start) {
  const [px, py] = planOf(start.x, start.z);
  const elements = [{
    id: 'el-1', type: 'startPads', name: '', position: { x: px, y: py, z: start.raft ? RAFT : 0 }, yaw: (start.deg * Math.PI) / 180, pitch: 0, yawOverridden: false, dims: { pads: 4, spacing: 1.5, padSize: 0.9 },
  }];
  return {
    schemaVersion: 3, id: DOC_ID, name,
    createdUtc: '2026-12-24T00:00:00Z', modifiedUtc: '2026-12-24T00:00:00Z',
    trackClass: 'full', mode: 'freestyle', field: { width: FIELD_W, depth: FIELD_D, gridSize: 1 },
    settings: { tangentScale: 1.1, minCurveRadius: 2.5, samplesPerSegment: 48 },
    scene: { time: 'noon', ground: 'concrete' }, branding: { logos: [] }, credit: null, elements, sequence: [],
  };
}
