/*
 * squad.js: the colours of the two Squadding Quads maps (src/maps/sqbando/
 * and src/maps/sqtrees/), a MOCK UP for the owner's approval of 2026-12-15.
 * A family with no assets, as ./northpole.js is: every colour the kit draws
 * has to be in the kit's table, so this is the maps' share of it.
 *
 * The colliery is Staffordshire brick under a November sun: the brick red
 * and its soot, the asbestos sheet roofs gone grey and green, rust on the
 * headframes, the tarmac yard, and birch and sycamore gone gold in the
 * cutting. The tree field is an English summer in a dry year: straw grass,
 * mown tracks paler than it, oaks a deep green.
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
  /* the colliery's brick, its blue engineering brick and its soot */
  sqBrick: { c: 0xb0583e, tint: 0x5a3450 },
  sqBrickDark: { c: 0x84402e, tint: 0x46283e },
  sqBrickBlue: { c: 0x5a4a52, tint: 0x342a40 },
  sqSoot: { c: 0x3a3236, tint: 0x221e28 },
  sqStone: { c: 0xc8b89a, tint: T },
  sqConcrete: { c: 0xb4b0a6, tint: 0x6a6684 },
  /* sheet roofs: asbestos grey, with moss, and the dark felt */
  sqRoof: { c: 0x9c9a94, tint: 0x5c5a7c },
  sqRoofMoss: { c: 0x7e8a62, tint: 0x4a5266 },
  sqRoofDark: { c: 0x4c4a52, tint: 0x2c2a3a },
  sqWindow: { c: 0x2e3440, tint: 0x1c1e2c },
  sqFrame: { c: 0xe8e2d4, tint: 0x8a83a8 },
  /* the headframes' steel, red with rust, and the wheel */
  sqRust: { c: 0xb4542e, tint: 0x5e3044 },
  sqRustDark: { c: 0x7a3a26, tint: 0x40263a },
  sqSteel: { c: 0x6a6870, tint: 0x3c3a4c },
  /* ground: the yard's tarmac, its white line, the trackbed's cinder */
  sqTarmac: { c: 0x5c5a60, tint: 0x3a384c, noCast: true },
  sqLine: { c: 0xf2efe6, tint: 0x8a83a8, noCast: true },
  sqCinder: { c: 0x4a3a34, tint: 0x2e2434, noCast: true },
  sqRubble: { c: 0x8a6a5a, tint: 0x4a3a4a },
  sqSolar: { c: 0x26304a, tint: 0x181c30 },
  sqTeal: { c: 0x3e8a7e, tint: 0x264a5a },
  sqFence: { c: 0x3e6a48, tint: 0x24384a },
  sqBarrierRed: { c: 0xd23c3a, tint: 0x6a3456 },
  sqWhite: { c: 0xfbf9f4, tint: 0x8a83a8 },
  /* the colliery's grass in November, and the field's in a dry July */
  sqGrassAutumn: { c: 0x9aa25a, tint: 0x4e5a5a, noCast: true },
  sqGrassGreen: { c: 0x6aa24a, tint: 0x3a5a52, noCast: true },
  sqStraw: { c: 0xc4a874, tint: 0x8a6a62, noCast: true },
  sqStrawLong: { c: 0xa88a58, tint: 0x7a5a5a },
  sqMown: { c: 0xd2bd8a, tint: 0x9a8070, noCast: true },
  sqTrack: { c: 0xbca27a, tint: 0x7a6a6a, noCast: true },
  sqHedge: { c: 0x3e6a3a, tint: 0x26404a },
  /* trees: autumn birch and sycamore gold, oak green, bark */
  sqGold: { c: 0xe0a83a, tint: 0x80543e },
  sqOrange: { c: 0xd2782e, tint: 0x6e3a3a },
  sqOlive: { c: 0x8a8a3a, tint: 0x4a4a42 },
  sqOak: { c: 0x587e3e, tint: 0x2a4442 },
  sqOakDark: { c: 0x3a6232, tint: 0x22363e },
  sqOakLight: { c: 0x7a9a4c, tint: 0x3a5246 },
  sqDeadwood: { c: 0xb8b0a4, tint: 0x6a6478 },
  sqBark: { c: 0x7a6a5a, tint: 0x4a4050 },
  sqBirch: { c: 0xe8e2d8, tint: 0x8a83a8 },
  /* far houses and their roofs */
  sqHouse: { c: 0xb86a4e, tint: WARM },
  sqHouseRoof: { c: 0x5a4a52, tint: 0x342a40 },
  sqHouseCream: { c: 0xe8d8b8, tint: T },
  /* the detail pass of 2026-12-15: wild flowers in the long grass, the
   * heritage lamps' glass, a pylon's galvanised steel */
  sqFlowerY: { c: 0xf2cf3e, tint: 0x8a6a4a, noCast: true },
  sqFlowerW: { c: 0xf6f2e4, tint: 0x8a83a8, noCast: true },
  sqLamp: { c: 0xfff1c4, tint: 0xb89a6a },
  sqPylon: { c: 0x9aa0a6, tint: 0x4a5466 },
};

/* TWO BANDS, as the North Pole's (./northpole.js): light or shade and the
 * pen between. */
for (const spec of Object.values(MATERIALS)) {
  if (spec.c !== undefined) {
    spec.bands = 2;
  }
}
