/*
 * earth.js: the paint chart of the earth map (src/maps/earth/). A real
 * building's colours are matched to the nearest pot here, so a whole
 * district shares a handful of batches and a photo's exposure never ends
 * up on a wall.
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

const T = 0x6f6790;
const WARM = 0x6a4a6a;

export const MATERIALS = {
  /* render and limewash */
  ewWhite: { c: 0xf4f1e8, tint: 0x8a83a8 },
  ewIvory: { c: 0xeee2c4, tint: T },
  ewCream: { c: 0xe9d5a0, tint: T },
  ewYellow: { c: 0xecc873, tint: 0x7a5f7c },
  ewBuff: { c: 0xd9c095, tint: T },
  ewBlush: { c: 0xf0cdb8, tint: 0x80688e },
  ewPink: { c: 0xe9ac9c, tint: 0x7c5c84 },
  ewStone: { c: 0xd8c8a6, tint: T },
  ewGrey: { c: 0xb9bcc0, tint: 0x686a8a },
  ewBlue: { c: 0x9fb6c6, tint: 0x5b688c },
  ewMint: { c: 0xb9d8a8, tint: 0x60788a },
  ewOlive: { c: 0xb0aa88, tint: 0x605c74 },
  /* brick */
  ewRed: { c: 0xb2402f, tint: 0x54283e },
  ewOrange: { c: 0xcf6440, tint: 0x66344a },
  ewPlum: { c: 0x7c3644, tint: 0x401f3a },
  ewBrown: { c: 0x9a6248, tint: 0x4c3246 },
  ewClay: { c: 0xc4684a, tint: WARM },
  /* joinery, iron, glass */
  ewTimber: { c: 0xb8692c, tint: 0x5c3440 },
  ewDark: { c: 0x2c2a36, tint: 0x1a1826 },
  ewIron: { c: 0x2b3a5c, tint: 0x1a2140 },
  ewGreen: { c: 0x2f6a50, tint: 0x1d3a44 },
  ewGlass: { c: 0x3f5570, tint: 0x283452 },
  ewShine: { c: 0x8fb0c8, tint: 0x5a7092, noCast: true },
  ewShade: { c: 0x55485c, tint: 0x342c44 },
  /* roofs */
  ewIronRoof: { c: 0xa9b2b6, tint: 0x5c6484 },
  ewRedRoof: { c: 0xa8483a, tint: 0x52293e },
  ewGreenRoof: { c: 0x4f7c5e, tint: 0x2c4650 },
  ewTile: { c: 0xc06a44, tint: 0x5e364a },
  ewSlate: { c: 0x5d6680, tint: 0x343a58 },
  ewBlueTile: { c: 0x46618f, tint: 0x293858 },
  ewTurquoise: { c: 0x3aa0a8, tint: 0x24507a },
  /* signs, and the walls of dry places */
  ewSignRed: { c: 0xdc3f3a, tint: 0x6a2440 },
  ewSky: { c: 0x74a9dd, tint: 0x3d5590 },
  ewSignBlue: { c: 0x2f74c4, tint: 0x20406e },
  ewSignGreen: { c: 0x37a06a, tint: 0x20564e },
  ewMud: { c: 0xc99a6a, tint: 0x6a4a5a },
  ewSandWall: { c: 0xe0bf8c, tint: 0x7a5c6c },
  /* ground */
  ewPave: { c: 0xcfc4b4, tint: 0x7a7494, noCast: true },
  ewRoad: { c: 0x8f6258, tint: 0x4e3a50, noCast: true },
  ewKerb: { c: 0xe6dfd2, tint: 0x8a83a8, noCast: true },
  ewLine: { c: 0xf6f3ea, tint: 0x8a83a8, noCast: true },
  ewGrass: { c: 0x8fae58, tint: 0x4a6258, noCast: true },
  ewAsphalt: { c: 0x666a7c, tint: 0x3a3c56, noCast: true },
  ewPath: { c: 0xddd0b6, tint: 0x7a7494, noCast: true },
  ewWater: { c: 0x4fa3cf, tint: 0x336a9c, noCast: true },
  ewShoal: { c: 0x7ec6d6, tint: 0x4a86a8, noCast: true },
  ewSand: { c: 0xe6c98c, tint: 0x8a6c78, noCast: true },
  ewEarth: { c: 0xc4754a, tint: 0x6c4050, noCast: true },
  ewMeadow: { c: 0xa3b866, tint: 0x55695c, noCast: true },
  /* a farm's fields */
  ewSoil: { c: 0xb58a58, tint: 0x64483e, noCast: true },
  ewWheat: { c: 0xd9bf6e, tint: 0x7c645c, noCast: true },
  ewStubble: { c: 0xe6d6a4, tint: 0x847270, noCast: true },
  ewCropPale: { c: 0xbdcb74, tint: 0x5f7460, noCast: true },
  ewCrop: { c: 0x93b352, tint: 0x4a6652, noCast: true },
  ewCropDeep: { c: 0x74994a, tint: 0x3c5a4c, noCast: true },
  ewSnow: { c: 0xf2f5fa, tint: 0x8f9cc8, noCast: true },
  /* plane trees and pines */
  ewLeaf: { c: 0x7fa648, tint: 0x3a5a4c },
  ewLeafDeep: { c: 0x5c8a42, tint: 0x2c4a46 },
  ewLeafGold: { c: 0xc8a640, tint: 0x6c5040 },
  ewPine: { c: 0x3f6b4a, tint: 0x213a42 },
  ewGum: { c: 0x8a9c62, tint: 0x46585a },
  ewPale: { c: 0xd9cfbd, tint: 0x7a7088 },
  ewBlossom: { c: 0xf0b3c2, tint: 0x8a5c86 },
  /* a crater that is alight, and what has come out of it and set */
  ewLava: { c: 0xff7a2c, tint: 0xf0461e, noCast: true },
  ewLavaHot: { c: 0xffb83a, tint: 0xff7a24, noCast: true },
  ewCinder: { c: 0x6a5a62, tint: 0x363048, noCast: true },
  ewRock: { c: 0xc4674a, tint: 0x64384e },
  ewCliff: { c: 0xa79c8e, tint: 0x5c5670 },
  ewScrub: { c: 0xb9ab62, tint: 0x685c58 },
  ewTurf: { c: 0x8c9a58, tint: 0x4c5a56 },
  ewBark: { c: 0x9a8a76, tint: 0x564a5c },
};

/* Two bands, the maps' house rule: light, shade and the pen between. */
for (const s of Object.values(MATERIALS)) {
  s.bands = 2;
}
