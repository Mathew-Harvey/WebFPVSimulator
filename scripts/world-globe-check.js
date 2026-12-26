/*
 * world-globe-check.js: the homes of the maps on the globe (src/world/homes.js).
 *
 * What it holds, in Node and in a moment: every map in the registry has a
 * home; a map of somebody's house or shop is on Pilot Island, or at a
 * whole degree in the middle of the state its pilot gives in public; a copy of a real circuit, hill or wave is on
 * its exact spot and says only its region; no two pins share a point; and every pin has its picture.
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
import { readFileSync } from 'node:fs';
import { CLUBS, ISLES, pilotHomes } from '../src/world/pilots.js';
import { Towns } from '../src/world/towns.js';
import { MAPS } from '../src/maps/registry.js';
import { HOMES, COPIES, PRIVATE, STATES, ISLAND, homesOf } from '../src/world/homes.js';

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
say('a state is a whole degree, and only for a pilot\'s own map', Object.entries(STATES)
  .filter(([id, c]) => !PRIVATE.includes(id) || !Number.isInteger(c[0]) || !Number.isInteger(c[1])).map(([id]) => id));
say('the rest of them are on Pilot Island', PRIVATE.filter((id) => !STATES[id]).map((id) => byId.get(id))
  .filter((h) => h && (h.where !== ISLAND.name || Math.hypot(h.lat - ISLAND.at[0], h.lon - ISLAND.at[1]) > 1.5)).map((h) => h.id));
say('nobody else\'s map is there', homes.filter((h) => h.where === ISLAND.name && !PRIVATE.includes(h.id)).map((h) => h.id));
/* four of the games' maps are made up, and are nowhere to be exact about */
const MADE_UP = ['gtring', 'surf', 'dhsteps', 'dhridge'];
const fine = (n) => !Number.isInteger(n);
say('a copy of a real place is on its exact spot', Object.entries(COPIES)
  .filter(([id, c]) => !MADE_UP.includes(id) && !(fine(c[0]) && fine(c[1]) && byId.get(id).lat === c[0] && byId.get(id).lon === c[1])).map(([id]) => id));
const REGIONS = new Set(['Japan', 'Germany', 'Italy', 'Belgium', 'Australia', 'United States', 'France', 'French Polynesia', 'Portugal', 'Hawaii', 'Ireland', 'Canada', 'Austria', 'Switzerland']);
say('and its card names a region, never the place', Object.entries(COPIES).filter(([, c]) => !REGIONS.has(c[2])).map(([id]) => id));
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

/* the islands that are ours: open sea, and nobody else's ground */
const land = JSON.parse(readFileSync(new URL('../src/world/land.json', import.meta.url), 'utf8')).land;
const dry = (lat, lon) => land.some((ring) => {
  let c = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const [xi, yi, xj, yj] = [ring[i] / 100, ring[i + 1] / 100, ring[j] / 100, ring[j + 1] / 100];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
      c = !c;
    }
  }
  return c;
});
const isles = [ISLAND.at, ...ISLES];
say('no island of ours is on real land', isles.filter(([a, b]) => [-4, -2, 0, 2, 4].some((i) => [-4, -2, 0, 2, 4].some((j) => dry(a + i, b + j)))).map(String));
say('and they are clear of each other', isles.filter((p, i) => isles.some((q, j) => j > i && Math.hypot(p[0] - q[0], p[1] - q[1]) < 6.5)).map(String));
const made = Array.from({ length: 400 }, (_, i) => ({ id: `m${i}`, name: `Map ${i}`, author: 'a pilot', country: 'AU', publishedUtc: `2026-01-01T${String(i).padStart(6, '0')}` }));
const placed = pilotHomes({ maps: made.slice(0, 250), tracks: made.slice(250) });
say('a pilot\'s map with no place picked is on an island, never on real ground', placed.filter((h) => dry(h.lat, h.lon) || h.where !== 'Pilot Islands').map((h) => h.id));
const later = pilotHomes({ maps: made.slice(0, 249), tracks: made.slice(250) });
say('a new map moves nobody', later.slice(0, 249).filter((h, i) => h.lat !== placed[i].lat || h.lon !== placed[i].lon).map((h) => h.id));

const club = pilotHomes({ tracks: [...Array.from({ length: 12 }, (_, i) => ({ id: `w${i}`, name: `WCMRC Round ${i}`, publishedUtc: `2026-02-${10 + i}` })), { id: 'x', name: 'Another club', publishedUtc: '2026-01-01' }] });
say('a club\'s courses stand round its field, on land, and nobody else\'s do', club.filter((h) => (h.id === 'x') === (h.where === CLUBS[0].where) || (h.id !== 'x' && (!dry(h.lat, h.lon) || Math.hypot(h.lat - CLUBS[0].at[0], h.lon - CLUBS[0].at[1]) > 1))).map((h) => h.id));

/* and one its pilot put on Earth is there, exactly, and moves no other */
const put = pilotHomes({ maps: [...made.slice(0, 250), { id: 'here', name: 'My street', publishedUtc: '2020-01-01', place: { lat: 36.742, lon: -5.167, name: 'Ronda' } }], tracks: made.slice(250) });
const here = put.find((h) => h.id === 'here');
say('a map its pilot put on Earth is pinned at that very spot, and moves nobody', [
  ...(here.placed && here.lat === 36.742 && here.lon === -5.167 && here.where === 'Ronda' && here.link.mapshare === 'here' ? [] : ['here']),
  ...put.filter((h) => h.id !== 'here').filter((h, i) => h.lat !== placed[i].lat || h.lon !== placed[i].lon).map((h) => h.id)]);

/* the towns, read as the page reads them, from the disk */
globalThis.fetch = async (url) => (existsSync(url) ? { ok: true, json: async () => JSON.parse(readFileSync(url, 'utf8')) } : { ok: false, status: 404 });
const towns = new Towns();
await towns.world();
say('the largest towns are all large, and the squares are all on the disk', [
  ...(towns.big.length > 4000 && towns.big.every((t) => t.size >= 4) ? [] : ['big.json']),
  ...[...towns.known].filter((k) => !existsSync(new URL(`../assets/towns/${k}.json`, import.meta.url)))]);
const near = async (name, lat, lon) => {
  await towns.around(lat, lon, 1);
  const [t] = towns.nearest(lat, lon, 1);
  return t && t.away < 5 && t.name === name ? [] : [`${name}: ${t && t.name}`];
};
say('a click finds the town it is on, on every side of the world', [
  ...await near('Mandurah', -32.529, 115.723), ...await near('Reykjavík', 64.135, -21.895),
  ...await near('Ushuaia', -54.811, -68.316), ...await near('Quito', -0.23, -78.525)]);
say('a town is listed once', [...towns.here()].map((t) => `${t.name} ${t.lat} ${t.lon} ${t.where}`).filter((t, i, all) => i && t === all[i - 1]).slice(0, 5));
const typed = [];
for (const [q, name] of [['reykjav', 'Reykjavík'], ['sao pau', 'São Paulo'], ['mandurah, west', 'Mandurah'], ['rockingham, w', 'Rockingham'], ['ålesund', 'Ålesund']]) {
  const fresh = new Towns();
  await fresh.called(q);
  if ((fresh.find(q, 3)[0] || {}).name !== name) {
    typed.push(q);
  }
}
say('typing finds a town, large or small, without its accents, by its start, with its region', typed);

console.log(failed ? `${failed} failed` : `all pass, ${homes.length} homes`);
process.exit(failed ? 1 : 0);
