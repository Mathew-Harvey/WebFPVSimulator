/*
 * pilots.js: where the maps and tracks pilots published stand on the globe.
 *
 * The board holds no place for a pilot and never has: it counts countries a
 * day and keeps nobody's (its schema.sql). So nothing here guesses one, from
 * a name or from anything else. Until a pilot picks a place for their own
 * map, it stands on the Pilot Islands: made up land in the empty Pacific,
 * where no real street is. That is also what keeps them out of the way of
 * the places built from map data: no two can want the same ground.
 *
 * Filled in the order they were published, so a new map takes the next spot
 * and moves nobody.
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

import { ISLAND } from './homes.js';

/* [latitude, longitude, how many degrees across it is] */
export const ISLES = [
  [-5, -122], [-14, -119], [-20, -124], [-4, -112], [-13, -110], [-21, -114], [4, -117], [2, -127],
];
const EACH = 58;
const NAME = 'Pilot Islands';

/*
 * CLUBS whose field is public and whose owner of record here asked for
 * their courses to stand on it: the West Coast Multirotor Club flies at
 * Thomas Oval in Medina, by its own site and the City of Kwinana's. A
 * course is the club's by its name, or by id where the name does not say.
 */
export const CLUBS = [
  { at: [-32.2332, 115.7967], where: 'West Coast Multirotor Club, Medina, Western Australia', name: /\bwcmrc\b|west coast multirotor/i, ids: ['trk-5269c909'] },
];
const clubOf = (m) => CLUBS.find((c) => c.name.test(m.name) || c.ids.includes(m.id));

/* The coast of island k, as land.json writes a ring: [lon, lat, ...] x 100. */
export function coastOf([lat, lon], k, size = 2.9) {
  return Array.from({ length: 30 }, (_, i) => {
    const a = (i / 30) * Math.PI * 2;
    const r = size * (1 + 0.16 * Math.sin(a * 3 + k * 2.1) + 0.08 * Math.sin(a * 5 + k));
    return [Math.round((lon + Math.cos(a) * r * 1.15) * 100), Math.round((lat + Math.sin(a) * r) * 100)];
  }).flat();
}

/* Pins for the board's lists, { maps, tracks }, as homesOf gives them. */
export function pilotHomes({ maps = [], tracks = [] }, board = '') {
  const all = [...maps.map((m) => ({ ...m, kind: 'map' })), ...tracks.map((t) => ({ ...t, kind: 'track' }))]
    .filter((m) => m && m.id && m.name)
    .sort((a, b) => String(a.publishedUtc).localeCompare(String(b.publishedUtc)) || (a.id < b.id ? -1 : 1));
  /* where its pilot put it, and only a map can be put anywhere */
  const placed = (m) => m.kind === 'map' && m.place && Number.isFinite(m.place.lat) && Number.isFinite(m.place.lon);
  const pin = (m, lat, lon, where) => ({
    id: m.id,
    pilot: true,
    name: String(m.name),
    note: `Built by ${m.author || 'a pilot'}.`,
    /* its little picture, or the one a link to it shows */
    thumb: m.hasThumb || m.hasCard ? `${board}/api/${m.kind}s/${encodeURIComponent(m.id)}/${m.hasThumb ? 'thumb' : 'card'}?v=${encodeURIComponent((m.hasThumb ? m.thumbUtc : m.cardUtc) || '')}` : '',
    lat,
    lon,
    where,
    link: m.kind === 'map' ? { map: 'built', mapshare: m.id } : { map: 'custom', share: m.id },
  });
  /* a club's first course is on its field and the rest fan out inland */
  const club = CLUBS.flatMap((c) => all.filter((m) => !placed(m) && clubOf(m) === c).map((m, n) => {
    const r = 0.25 * Math.sqrt(n);
    const a = ((n * 0.618) % 1 - 0.5) * 2.6;
    return pin(m, c.at[0] + Math.sin(a) * r, c.at[1] + Math.cos(a) * r, c.where);
  }));
  const own = all.filter(placed).map((m) => ({ ...pin(m, m.place.lat, m.place.lon, String(m.place.name || '')), placed: true }));
  /* past what the islands hold they stand closer, and none is left out */
  const loose = all.filter((m) => !placed(m) && !clubOf(m));
  const each = Math.max(EACH, Math.ceil(loose.length / ISLES.length));
  const rest = loose.map((m, i) => {
    const [lat, lon] = ISLES[Math.floor(i / each)];
    const n = i % each;
    const r = 0.3 * Math.sqrt((n * EACH) / each);
    const a = n * 2.39996;
    return pin(m, lat + Math.sin(a) * r, lon + Math.cos(a) * r, NAME);
  });
  return [...own, ...club, ...rest];
}

/* Is a point on one of the islands that are ours? */
export const onIsles = (lat, lon) => [ISLAND.at, ...ISLES].some(([a, b]) => Math.hypot(lat - a, lon - b) < 5);
