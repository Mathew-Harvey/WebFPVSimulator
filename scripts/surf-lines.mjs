/*
 * surf-lines.mjs: where each surf spot's heavy wave breaks, as [x, z] of the
 * map along the ride: what scripts/surf-spots.py lays over the real reef.
 *
 *   node scripts/surf-lines.mjs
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

import { makeBreak } from '../src/maps/surf/wave.js';
import { SPOTS } from '../src/maps/surf/spots.js';

const out = {};
for (const [id, spot] of Object.entries(SPOTS)) {
  const B = makeBreak('heavy', spot);
  const line = [];
  for (let i = 0; i <= 24; i += 1) {
    const z = B.zIn + ((B.zOut - B.zIn) * i) / 24;
    line.push([B.crestX(0, B.raw.lineAt(1, z)[0]) - B.raw.bow(z), z * B.dir].map((v) => Math.round(v * 10) / 10));
  }
  out[id] = line;
}
process.stdout.write(`${JSON.stringify(out)}\n`);
