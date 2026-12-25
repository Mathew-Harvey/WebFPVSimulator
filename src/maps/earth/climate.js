/*
 * climate.js: what grows at a latitude and longitude, and what the bare
 * ground is. A dozen climates in boxes drawn by hand from an atlas, the
 * first that fits, over a rule by latitude. Coarse on purpose: it has to
 * keep palms out of Iceland and grass out of the Sahara, not draw a border.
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

/* [climate, south, north, west, east], the first that fits. */
const BOXES = [
  ['ice', -90, -62, -180, 180], ['ice', 60, 70, -58, -30], ['ice', 70, 84, -72, -18], ['ice', 76, 90, -100, 110],
  /* the South Seas, and the islands of the Indian Ocean */
  ['rain', -24, 24, -180, -120], ['rain', -21, 21, 155, 180], ['rain', -22, 8, 51.5, 74],
  /* the wet edges of dry countries */
  ['rain', -18, -10.5, 142.5, 147], ['savanna', -17.5, -10, 122, 142.5], ['savanna', -21, -14, 142, 149], ['temperate', -39.5, -24, 150, 154], ['temperate', -39.5, -34, 143, 151], ['temperate', -44, -39.5, 143, 149],
  ['dry', -36, -29.5, 114, 119.5], ['dry', -36, -33, 119.5, 124.5], ['dry', -39, -32.5, 134, 143],
  ['red', -33, -17.5, 113, 141.5], ['red', -31, -21, 141.5, 146], ['steppe', -34, -20, 141.5, 150],
  ['temperate', -48, -34, 166, 179],
  /* Africa */
  ['dry', 33.8, 37.6, -10, 11.5], ['dry', 30.5, 34, -10, -5], ['dry', 31, 33.2, 20, 24],
  ['desert', 16, 33.8, -17.5, 38], ['steppe', 12.6, 16, -17.5, 40], ['savanna', 6.5, 12.6, -17.5, 36], ['rain', 4, 6.5, -13, 9],
  ['rain', -5, 5, 8, 30], ['desert', 3, 12, 41, 52], ['steppe', -4.5, 5, 36.5, 42], ['savanna', -5, 12, 30, 41],
  ['dry', -35, -31, 17, 20.5], ['desert', -30, -15, 11, 17], ['steppe', -34, -21, 17, 26.5], ['savanna', -18, -5, 11, 41], ['temperate', -35, -25, 26.5, 33], ['savanna', -26, -14, 26, 41], ['rain', -26, -11, 47.5, 51], ['savanna', -26, -11, 43, 47.5],
  /* Arabia, Persia, India */
  ['dry', 31, 42.2, 26, 37], ['desert', 12, 33.5, 34.5, 60], ['steppe', 33.5, 41, 37, 48], ['desert', 25, 37.5, 48, 68], ['desert', 24, 30.5, 66, 74.5],
  ['savanna', 8, 24, 72.5, 90], ['rain', 8, 15, 74, 77.5], ['temperate', 24, 33.5, 74, 98], ['tundra', 28.5, 36.4, 78, 102], ['steppe', 28, 38, 77, 100], ['rain', 5, 10.5, 79, 82.5],
  /* the middle of Asia, China, Japan */
  ['desert', 37, 47.5, 51, 68], ['desert', 36.5, 42, 74, 105], ['steppe', 40, 51, 45, 120], ['boreal', 46, 52, 110, 143], ['rain', -11, 8, 95, 153], ['savanna', 8, 21.5, 92, 125], ['temperate', 21, 46, 98, 146],
  /* Europe */
  ['dry', 35, 41.8, -10, 0.8], ['dry', 35, 40.8, 0.8, 30], ['dry', 40.8, 43.9, 2.5, 10.5], ['dry', 40.8, 44.5, 10.5, 18.6], ['steppe', 44.5, 50, 40, 62],
  ['tundra', 62.8, 67, -25, -13], ['tundra', 69.5, 77, -10, 180], ['boreal', 59.5, 69.5, 9, 180], ['boreal', 56.5, 72, 40, 180], ['temperate', 40, 62, -11, 62],
  /* North America */
  ['dry', 32, 41, -124.5, -119], ['desert', 24, 37.5, -119, -108.5], ['desert', 24, 31.5, -108.5, -101], ['steppe', 31, 50, -120.5, -100], ['rain', 24, 26.3, -82.5, -79.5], ['temperate', 40, 60, -140, -120.5],
  ['temperate', 26, 46.5, -104, -65], ['temperate', 43, 47.5, -90, -52], ['tundra', 67, 84, -170, -55], ['tundra', 56, 67, -110, -61], ['boreal', 46, 70, -170, -52],
  ['steppe', 20, 26, -106, -98.5], ['savanna', 14.5, 24, -110, -86], ['savanna', 18, 24, -86, -68], ['rain', 7, 18, -92, -58],
  /* South America */
  ['desert', -18, -4, -82, -76.5], ['desert', -30, -15.5, -76.5, -68.5], ['steppe', -28, -14, -76, -65], ['dry', -38, -30, -74, -69.5], ['temperate', -56, -38, -76, -71], ['steppe', -55, -30, -71.5, -63.5], ['temperate', -41, -24, -63.5, -47.5],
  ['steppe', -13, -3.5, -43, -36.5], ['savanna', -24, -5, -61, -40], ['savanna', 5, 10, -72, -60], ['rain', -24, 9, -80, -34],
];

export function climateOf([lat, lon]) {
  for (const [name, a, b, c, d] of BOXES) {
    if (lat >= a && lat <= b && lon >= c && lon <= d) {
      return name;
    }
  }
  const l = Math.abs(lat);
  return l < 12 ? 'rain' : l < 24 ? 'savanna' : l < 56 ? 'temperate' : l < 65 ? 'boreal' : l < 75 ? 'tundra' : 'ice';
}

/*
 * The bare ground there: `wild` where nobody has built and `rock` where it
 * is steep, as materials, and the far land's four colours: lit, in shade,
 * and the same two for rock.
 */
const DRY = [0xd9b078, 0x9a6f68, 0xc98f62, 0x7f5560];
const LAND = {
  rain: ['ewGrass', 'ewCliff', [0x7fae4e, 0x3a6a50, 0xa3a080, 0x50586e]],
  savanna: ['ewScrub', 'ewCliff', [0xbdb167, 0x6f7050, 0xb99a78, 0x6a566c]],
  desert: ['ewSand', 'ewSandWall', DRY],
  red: ['ewEarth', 'ewRock', [0xc98a58, 0x7f5058, 0xc4674a, 0x70405a]],
  steppe: ['ewScrub', 'ewCliff', [0xbcab6c, 0x75705c, 0xb59a80, 0x665670]],
  dry: ['ewTurf', 'ewCliff', [0xa3a862, 0x58705a, 0xbba68c, 0x655a7c]],
  temperate: ['ewMeadow', 'ewCliff', [0x99b45f, 0x4d7560, 0xb3a08c, 0x5a5680]],
  boreal: ['ewGrass', 'ewCliff', [0x6f9a58, 0x35604f, 0xa79c90, 0x565680]],
  tundra: ['ewTurf', 'ewCliff', [0x9aa06a, 0x55685c, 0xa89e94, 0x585a80]],
  ice: ['ewSnow', 'ewCliff', [0xe6ecf4, 0x8c9cc8, 0xa89e94, 0x585a80]],
};
/* The Greek islands: whitewash and blue domes (./books.js), on straw. */
export const isles = ([lat, lon]) => lat > 34.7 && lat < 37.68 && lon > 23.5 && lon < 27.35;

/*
 * Mountains of fire, whose slopes are cinders and not grass or stone: where
 * the vent is, how far round it the cinders lie in metres, and how wide the
 * lake of lava in it is, where there is one that comes and goes.
 */
const FIRE = [
  [37.7550, 14.9968, 4500, 46], [38.7935, 15.2121, 700, 22], [40.8215, 14.4260, 900, 0], [19.4060, -155.2830, 1500, 210],
  [-1.5193, 29.2499, 1300, 95], [13.6070, 40.6622, 1500, 52], [11.9877, -86.1723, 1500, 55], [-39.4201, -71.9397, 900, 26],
  [-19.5294, 169.4478, 900, 42], [35.3625, 138.7310, 3500, 0], [-7.5410, 110.4460, 1200, 0], [-7.9420, 112.9500, 3000, 0],
  [56.0560, 160.6420, 3000, 0], [28.2720, -16.6420, 1500, 0], [14.4740, -90.8810, 1200, 0], [-0.6840, -78.4370, 1500, 0],
];
export function fireAt([lat, lon], by = 0) {
  for (const [a, b, wide, lake] of FIRE) {
    const d = Math.hypot((lat - a) * 111320, (lon - b) * 111320 * Math.cos((a * Math.PI) / 180));
    if (d < wide + by) {
      return { d, lake, at: [a, b] };
    }
  }
  return null;
}

export function landOf(at) {
  const [wild, rock, far] = LAND[isles(at) ? 'steppe' : climateOf(at)];
  return { wild: Math.abs(at[0]) > 72 ? 'ewSnow' : wild, rock, far };
}
