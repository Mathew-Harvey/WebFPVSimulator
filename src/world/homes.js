/*
 * homes.js: where on the globe each map lives.
 *
 *   id: [latitude, longitude, the region as a pilot reads it]
 *
 * Two rules, both the owner's of 2026-12-25:
 *   "don't dox anyone": a map of somebody's home or shop is not near it. It
 *   is on Pilot Island, which is ours and in the open sea (ISLAND), unless
 *   its pilot says in public which state they are in. Then it is in the
 *   middle of that state (STATES), at a whole degree and nowhere near a
 *   town because of it: "put pilot tracks in basically the same state as
 *   they are in" (the owner, the same day). Never anything finer.
 *   "the mtb tracks waves and race tracks should be correctly located": a
 *   copy of a real circuit, hill or wave is in its true part of the world,
 *   under our own name. Those are WHOLE DEGREES (COPIES): a degree is a
 *   hundred kilometres, which is nothing on a globe and is not a pin on
 *   the gate of the place it is a copy of.
 * `npm run check:world-globe` holds both.
 *
 * A map of ours that is nowhere in particular was given a home that suits
 * it. A place that is a real one by name (High Street, Fremantle) says so
 * with its true position.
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

/* The island that is not on any chart. */
export const ISLAND = { at: [-12, -128], name: 'Pilot Island' };

/* Homes and shops that belong to real people. */
export const PRIVATE = ['house', 'heads', 'bardwell', 'warehouse', 'goats'];

/* The state or province a pilot gives in public, at its middle. Nick Burns
 * and Heads give none that could be found, so by the owner's word (2026-12-25,
 * "otherwise guess") they are in the middle of the country and it is all the
 * card says: a guessed state would be a claim about where they live. */
export const STATES = {
  bardwell: [36, -86, 'Tennessee'],
  warehouse: [50, -86, 'Ontario'],
  house: [41, -99, 'United States'],
  heads: [38, -97, 'United States'],
  goats: [38, -97, 'United States'],
};

export const HOMES = {
  earth: [-32.06, 115.74, 'Western Australia'],
  city: [35.2, 137.4, 'Japan'],
  sunny: [40, -89, 'United States'],
  drift: [35.7, 138.6, 'Japan'],
  ball: [51.9, 0, 'England'],
  school: [35, 135.8, 'Japan'],
  moto: [39, -106, 'United States'],
  ekimae: [35.7, 139.7, 'Japan'],
  dunes: [35.4, 134.2, 'Japan'],
  dock: [35.4, 140.3, 'Japan'],
  factory: [33.8, 130.9, 'Japan'],
  shiokaze: [26.5, 128, 'Japan'],
  alps: [36.4, 137.6, 'Japan'],
  towers: [34.6, 135.4, 'Japan'],
  dome: [33, -97, 'United States'],
  cedar: [33.2, 131.3, 'Japan'],
  office: [36, 138.8, 'Japan'],
  kaza: [43.1, 143.1, 'Japan'],
  sana: [36.8, 139.7, 'Japan'],
  rally: [34.6, 133.2, 'Japan'],
  fmx: [35.4, 136.8, 'Japan'],
  airfield: [39.2, 140.6, 'Japan'],
  hotaru: [33.4, 133.1, 'Japan'],
  touge: [37.4, 139, 'Japan'],
  fest: [38.3, 140.8, 'Japan'],
  arctic: [45.2, 141.2, 'Japan'],
  northpole: [89, 0, 'The North Pole'],
  sqbando: [53, -2, 'England'],
  sqtrees: [52, -2, 'England'],
  haikyo: [32.8, 130.6, 'Japan'],
  hayate: [34.9, 132.2, 'Japan'],
  park: [40.6, 140.7, 'Japan'],
  yume: [34.9, 138, 'Japan'],
  concert: [51, 4, 'Belgium'],
};

/* The games on the ground. Shown once the registry has their maps. */
export const COPIES = {
  gtring: [34, 137, 'Japan'],
  gteifel: [50, 7, 'Germany'],
  gteifelgp: [50, 7, 'Germany'],
  gtparco: [46, 9, 'Italy'],
  gtardennes: [50, 6, 'Belgium'],
  gtreiho: [35, 139, 'Japan'],
  gtmount: [-33, 150, 'Australia'],
  gtridge: [37, -122, 'United States'],
  gtnuit: [48, 0, 'France'],
  drhoshi: [38, 140, 'Japan'],
  drkiri: [37, 140, 'Japan'],
  drtoge: [36, 139, 'Japan'],
  drbowl: [34, -118, 'United States'],
  drfuta: [36, 140, 'Japan'],
  drmomi: [35, 136, 'Japan'],
  drharbor: [34, -118, 'United States'],
  drclay: [34, -84, 'United States'],
  surf: [30, 131, 'Japan'],
  surfmotu: [-18, -149, 'French Polynesia'],
  surfforte: [40, -9, 'Portugal'],
  surfniho: [21, -156, 'Hawaii'],
  surffog: [37, -123, 'United States'],
  surfstair: [-43, 148, 'Australia'],
  surfbank: [32, -119, 'United States'],
  surfcannon: [22, -158, 'Hawaii'],
  surfbanshee: [54, -8, 'Ireland'],
  dhsteps: [33, 130, 'Japan'],
  dhridge: [36, 138, 'Japan'],
  dhboreal: [47, -71, 'Canada'],
  dhkaiser: [47, 14, 'Austria'],
  dhedel: [47, 13, 'Austria'],
  dhloup: [46, 7, 'Switzerland'],
  dhstein: [47, 10, 'Switzerland'],
  dhours: [43, 0, 'France'],
  dhrenard: [46, 7, 'France'],
  dhhollow: [38, -80, 'United States'],
};

/*
 * Every map with a home, ready to pin: { id, name, note, thumb, lat, lon, where }.
 * Maps that share a degree stand in a ring round it, a third of a degree
 * out, so each has a pin of its own.
 */
export function homesOf(maps) {
  const out = [];
  const taken = new Map();
  for (const m of maps) {
    const home = PRIVATE.includes(m.id) ? STATES[m.id] || [...ISLAND.at, ISLAND.name] : HOMES[m.id] || COPIES[m.id];
    if (!home) {
      continue;
    }
    const key = `${home[0]},${home[1]}`;
    const n = taken.get(key) || 0;
    taken.set(key, n + 1);
    const a = n * 2.4;
    const r = n ? 0.35 + 0.2 * Math.sqrt(n) : 0;
    out.push({
      id: m.id, name: m.name, note: m.note || '', thumb: m.thumb || '', lat: home[0] + Math.sin(a) * r, lon: home[1] + (Math.cos(a) * r) / Math.max(0.2, Math.cos((home[0] * Math.PI) / 180)), where: home[2],
    });
  }
  return out;
}
