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
 *   copy of a real circuit, hill or wave (COPIES) is on the exact spot, his
 *   pick of the same day, "The exact spot". Each is the origin its own
 *   survey was cut from, or the top of the run. It still goes by our name
 *   and the region: the real name is not written here or on the card.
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

/* The games on the ground. Shown once the registry has their maps. The two
 * at whole degrees and the ring by the sea are made up places of ours. */
export const COPIES = {
  gtring: [34, 137, 'Japan'],
  gteifel: [50.3527, 6.9830, 'Germany'],
  gteifelgp: [50.3356, 6.9475, 'Germany'],
  gtparco: [45.6191, 9.2826, 'Italy'],
  gtardennes: [50.4369, 5.9701, 'Belgium'],
  gtreiho: [35.3715, 138.9316, 'Japan'],
  gtmount: [-33.4398, 149.5594, 'Australia'],
  gtridge: [36.5844, -121.7534, 'United States'],
  gtnuit: [47.9500, 0.2075, 'France'],
  drhoshi: [37.6424, 140.3711, 'Japan'],
  drkiri: [36.6625, 139.8622, 'Japan'],
  drtoge: [36.4963, 138.9051, 'Japan'],
  drbowl: [34.1095, -117.9879, 'United States'],
  drfuta: [36.1500, 139.9215, 'Japan'],
  drmomi: [34.8056, 136.4960, 'Japan'],
  drharbor: [33.7655, -118.1905, 'United States'],
  drclay: [34.1460, -83.8150, 'United States'],
  surf: [30, 131, 'Japan'],
  surfmotu: [-17.8687, -149.2517, 'French Polynesia'],
  surfforte: [39.6120, -9.0904, 'Portugal'],
  surfniho: [20.9479, -156.2994, 'Hawaii'],
  surffog: [37.4920, -122.5053, 'United States'],
  surfstair: [-43.2102, 147.7501, 'Australia'],
  surfbank: [32.4533, -119.1281, 'United States'],
  surfcannon: [21.6651, -158.0549, 'Hawaii'],
  surfbanshee: [54.4694, -8.4735, 'Ireland'],
  dhsteps: [33, 130, 'Japan'],
  dhridge: [36, 138, 'Japan'],
  dhboreal: [47.0866, -70.9307, 'Canada'],
  dhkaiser: [47.3822, 13.7074, 'Austria'],
  dhedel: [47.4280, 12.7122, 'Austria'],
  dhloup: [46.1665, 6.8465, 'Switzerland'],
  dhstein: [46.7427, 9.5727, 'Switzerland'],
  dhours: [43.0810, -0.0323, 'France'],
  dhrenard: [46.1677, 6.6506, 'France'],
  dhhollow: [38.4163, -79.9981, 'United States'],
};

/*
 * Every map with a home, ready to pin: { id, name, note, thumb, lat, lon, where }.
 * Maps that share a point (the middle of a country) stand in a ring round
 * it, a third of a degree out, so each has a pin of its own. Real places
 * are never moved: page.js steps their dots apart on the screen instead.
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
