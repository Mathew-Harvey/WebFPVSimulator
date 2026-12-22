/*
 * yard.js: the North Pole Workshop's document, the start, the named gaps
 * and the Santa chase, for the built map pipeline (src/maps/built/), as
 * Hyoura Island's yard.js is.
 *
 * THE SANTA CHASE is the builder's balloon chase piece, the same game, the
 * same round and the same score (src/game/balloons.js). What it draws is the
 * sleigh and the reindeer and the presents, because the map says so
 * (`chaseSkin` in ./index.js, read by src/render/balloons.js).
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

import { NORTHPOLE_DOC_ID } from '../registry.js';
import { W, D, planOf } from './frame.js';
import { SPAWN, poleGaps } from './plan.js';

export const NORTHPOLE_NAME = 'North Pole Workshop';

const DEG = Math.PI / 180;

function rows() {
  const out = [];
  const [sx, sy] = planOf(SPAWN.x, SPAWN.z);
  out.push(['startPads', sx, sy, SPAWN.deg * DEG, { pads: 4, spacing: 1.5, padSize: 0.9 }, { z: SPAWN.y }]);
  for (const g of poleGaps()) {
    const [px, py] = planOf(g.x, g.z);
    out.push(['gap', px, py, (g.along === 'x' ? 0 : 90) * DEG, { width: g.w, height: g.h1 - g.h0 }, { z: g.h0, name: g.name, points: g.points }]);
  }
  /* The Santa chase: over the whole village and the snowfield, kept clear
   * of the hall's ridge and the ice ridge by the game's own ceiling. */
  const [cx, cy] = planOf(0, 0);
  out.push(['balloonChase', cx, cy, 0, { radius: 170, height: 18, speed: 1 }]);
  return out;
}

export function northpoleDocument() {
  const elements = rows().map(([type, x, y, yaw, dims, extra = {}], i) => {
    const el = {
      id: `el-${i + 1}`,
      type,
      name: extra.name ?? '',
      position: { x, y, z: extra.z ?? 0 },
      yaw,
      pitch: 0,
      yawOverridden: false,
      dims: { ...dims },
    };
    if (extra.points) {
      el.points = extra.points;
    }
    return el;
  });
  return {
    schemaVersion: 3,
    id: NORTHPOLE_DOC_ID,
    name: NORTHPOLE_NAME,
    createdUtc: '2026-12-06T00:00:00Z',
    modifiedUtc: '2026-12-06T00:00:00Z',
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
