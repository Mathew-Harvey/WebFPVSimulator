/*
 * world-globe-check.js: the homes of the maps on the globe (src/world/homes.js).
 *
 * What it holds, in Node and in a moment: every map in the registry has a
 * home; a map of somebody's house or shop has no place of its own anywhere
 * and is on Pilot Island; a copy of a real circuit, hill or wave is at a
 * whole degree; no two pins share a point; and every pin has its picture.
 *
 *   npm run check:world-globe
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

import { existsSync } from 'node:fs';
import { MAPS } from '../src/maps/registry.js';
import { HOMES, COPIES, PRIVATE, ISLAND, homesOf } from '../src/world/homes.js';

let failed = 0;
const say = (what, bad) => {
  console.log(`  ${bad.length ? 'FAIL' : 'pass'}  ${what}${bad.length ? `: ${bad.join(', ')}` : ''}`);
  failed += bad.length ? 1 : 0;
};

/* the games' maps too, which are not in the registry on every branch */
/* the pilot's own two slots are not places */
const OURS = MAPS.filter((m) => m.id !== 'custom' && m.id !== 'built');
const all = [...OURS, ...Object.keys(COPIES).filter((id) => !MAPS.some((m) => m.id === id)).map((id) => ({ id, name: id }))];
const homes = homesOf(all);
const byId = new Map(homes.map((h) => [h.id, h]));

say('every map has a home', OURS.filter((m) => !byId.has(m.id)).map((m) => m.id));
say('no real person\'s house or shop has a place written down', PRIVATE.filter((id) => HOMES[id] || COPIES[id]));
say('they are all on Pilot Island, and nothing says otherwise', PRIVATE.map((id) => byId.get(id))
  .filter((h) => h && (h.where !== ISLAND.name || Math.hypot(h.lat - ISLAND.at[0], h.lon - ISLAND.at[1]) > 1.5)).map((h) => h.id));
say('nobody else\'s map is there', homes.filter((h) => h.where === ISLAND.name && !PRIVATE.includes(h.id)).map((h) => h.id));
say('a copy of a real place is at a whole degree', Object.entries(COPIES)
  .filter(([, c]) => !Number.isInteger(c[0]) || !Number.isInteger(c[1])).map(([id]) => id));
say('every place is on the globe and has a region', homes
  .filter((h) => !(Math.abs(h.lat) <= 90 && Math.abs(h.lon) <= 181 && h.where)).map((h) => h.id));
const seen = new Map();
const twins = [];
for (const h of homes) {
  const key = `${h.lat.toFixed(2)},${h.lon.toFixed(2)}`;
  if (seen.has(key)) {
    twins.push(`${h.id} on ${seen.get(key)}`);
  }
  seen.set(key, h.id);
}
say('no pin is on top of another', twins);
say('every pin has its picture', OURS.filter((m) => !m.thumb && !existsSync(new URL(`../assets/world/${m.id}.jpg`, import.meta.url))).map((m) => m.id));

console.log(failed ? `${failed} failed` : `all pass, ${homes.length} homes`);
process.exit(failed ? 1 : 0);
